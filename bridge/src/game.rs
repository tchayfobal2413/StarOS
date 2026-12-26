//! Source that reads the real game through CIG's official client.

use std::{
    collections::HashSet,
    sync::Arc,
    time::{Duration, Instant},
};

use sc_telemetry_client::{stream, stream::LifeEvent, trigger_game_action, ClientError, ConnectionStatus, Passphrase};
use sc_telemetry_proto::v1::TriggerGameActionStatus;

use crate::{
    hub::{ActionInfo, Command, Publisher, Status, TriggerReply},
    life::{Event, Life},
    model::{LightLevel, Locomotion, Snapshot, Vehicle},
};

/// Where to find the passphrase: fixed in the settings, or read again from the game's files when the
/// game refuses it (the player may have made a new one).
pub type PassphraseSource = Arc<dyn Fn() -> Option<String> + Send + Sync>;

/// Time the game has to send the vehicle once the player is at its controls: past it, the seat's name tells which
/// one it is. Long enough that a ship that comes a little late, or goes just before the player gets up, isn't guessed.
const VEHICLE_WAIT: Duration = Duration::from_millis(1500);

/// Fills in the vehicle the game leaves out. `since`: when it was first missing on this seat.
fn fill_vehicle(snapshot: &mut Snapshot, since: &mut Option<Instant>, now: Instant) {
    let guess = (snapshot.vehicle.is_none() && snapshot.locomotion == Locomotion::Seated)
        .then(|| snapshot.seat_name.as_deref().and_then(Vehicle::from_seat))
        .flatten();
    if guess.is_none() {
        *since = None;
    } else if now.duration_since(*since.get_or_insert(now)) >= VEHICLE_WAIT {
        snapshot.vehicle = guess;
    }
}

pub async fn run(addr: String, passphrase: PassphraseSource, mut publisher: Publisher) {
    let mut current = passphrase();
    loop {
        let parsed = match current.as_deref().map(Passphrase::parse).transpose() {
            Ok(p) => p.flatten(),
            Err(error) => {
                tracing::warn!(%error, "passphrase invalide");
                None
            }
        };
        if parsed.is_none() {
            tracing::warn!("aucune passphrase : le jeu refusera la connexion");
        }
        let refused = session(&addr, parsed, &mut publisher).await;
        if !refused {
            return;
        }
        // Wait for a different passphrase (new one in the game's settings), then dial again.
        loop {
            tokio::time::sleep(Duration::from_secs(3)).await;
            let next = passphrase();
            if next != current {
                tracing::info!("nouvelle passphrase trouvée, reconnexion");
                current = next;
                break;
            }
        }
    }
}

/// Measures the recoil the game reports, one log line per burst: nothing says when it is sent (every
/// weapon? without a force-feedback stick?), so the log tells it.
#[derive(Default)]
struct Burst {
    since: Option<Instant>,
    last: Option<Instant>,
    peak: f64,
    frames: u32,
}

impl Burst {
    /// Silence that ends a burst.
    const GAP: Duration = Duration::from_millis(500);

    /// Takes a frame; gives the burst that just ended: duration, strongest recoil, frames with some.
    fn add(&mut self, recoil: f64, now: Instant) -> Option<(Duration, f64, u32)> {
        if recoil > 0.0 {
            self.since.get_or_insert(now);
            self.last = Some(now);
            self.peak = self.peak.max(recoil);
            self.frames += 1;
            return None;
        }
        let (since, last) = (self.since?, self.last?);
        if now.duration_since(last) < Self::GAP {
            return None;
        }
        let ended = std::mem::take(self);
        Some((last - since, ended.peak, ended.frames))
    }

    fn log(&mut self, snapshot: &Snapshot, now: Instant) {
        let Some((lasted, peak, frames)) = self.add(snapshot.gunfire, now) else { return };
        let vehicle = snapshot.vehicle.as_ref().map_or("aucun", |v| v.name.as_str());
        let guns = snapshot.weapons.as_ref().map_or(0, |w| w.list.iter().filter(|w| w.in_preset).count());
        tracing::info!(vehicle, mode = snapshot.operator_mode.as_deref().unwrap_or("?"), guns, ms = lasted.as_millis() as u64, peak, frames, "tir");
    }
}

/// Logs, once per run each, what nothing documents: the states the combat lights take, and whether the
/// game sends its server's figures.
#[derive(Default)]
struct Firsts(HashSet<(&'static str, LightLevel, bool)>);

impl Firsts {
    fn log(&mut self, snapshot: &Snapshot) {
        for name in ["MISL", "HIT", "PROX"] {
            let Some(light) = snapshot.vehicle.as_ref().and_then(|v| v.annunciators.get(name)) else { continue };
            if light.level != LightLevel::Unknown && self.0.insert((name, light.level, light.flashing)) {
                tracing::info!(name, level = ?light.level, flashing = light.flashing, "voyant");
            }
        }
        if snapshot.server.is_some() && self.0.insert(("server", LightLevel::Unknown, false)) {
            tracing::info!("état du serveur reçu");
        }
    }
}

/// Runs one game task until the game refuses the passphrase. Returns true then.
async fn session(addr: &str, passphrase: Option<Passphrase>, publisher: &mut Publisher) -> bool {
    let (senders, mut receivers) = stream::channels();
    let task = stream::spawn(
        stream::Dial { addr: addr.to_owned(), passphrase, after_rejection: false, fast_until: None },
        senders,
    );

    let mut missing = None;
    let mut burst = Burst::default();
    let mut firsts = Firsts::default();
    let mut life = Life::default();
    let mut lives = receivers.life.borrow().seq;
    let result = loop {
        tokio::select! {
            changed = receivers.frames.changed() => {
                if changed.is_err() { break false; }
                let mut snapshot = {
                    let frame = receivers.frames.borrow_and_update();
                    let contract = receivers.contract.borrow();
                    frame.as_ref().map(|f| Snapshot::from_frame(f, contract.current()))
                };
                if let Some(snapshot) = &mut snapshot {
                    let now = Instant::now();
                    fill_vehicle(snapshot, &mut missing, now);
                    burst.log(snapshot, now);
                    firsts.log(snapshot);
                    let latest = *receivers.life.borrow();
                    let event = latest.last.filter(|_| latest.seq != lives).map(|e| if e == LifeEvent::Died { Event::Died } else { Event::Revived });
                    lives = latest.seq;
                    life.follow(snapshot, event, now, crate::hathor::now_ms());
                }
                publisher.publish(snapshot.as_ref());
            }
            changed = receivers.status.changed() => {
                if changed.is_err() { break false; }
                let status = receivers.status.borrow_and_update().clone();
                let refused = status == ConnectionStatus::Unauthenticated;
                publisher.status.send_replace(match status {
                    ConnectionStatus::Connected => Status::Connected,
                    ConnectionStatus::Connecting => Status::Connecting,
                    ConnectionStatus::Unauthenticated => Status::WrongPassphrase,
                    ConnectionStatus::Disconnected { last_error } => Status::Disconnected { error: last_error },
                    ConnectionStatus::Stale => Status::Connecting,
                });
                if refused { break true; }
            }
            changed = receivers.actions.changed() => {
                if changed.is_err() { break false; }
                let actions = receivers.actions.borrow_and_update().as_ref().map(|list| {
                    list.iter()
                        .map(|a| ActionInfo { name: a.action_name.clone(), category: a.category.clone(), holdable: a.holdable })
                        .collect::<Vec<_>>()
                }).unwrap_or_default();
                publisher.actions.send_replace(Arc::new(actions));
            }
            command = publisher.commands.recv() => {
                let Some(command) = command else { break false; };
                let link = receivers.channel.borrow().clone();
                tokio::spawn(trigger(link, command));
            }
        }
    };
    task.abort();
    publisher.publish(None);
    result
}

async fn trigger(link: Option<sc_telemetry_client::Link>, command: Command) {
    let reply = match link {
        None => TriggerReply::new("notConnected", "Le jeu n'est pas connecté"),
        Some(link) => match trigger_game_action(&link, &command.action, command.hold_ms).await {
            Ok(status) => TriggerReply::new(outcome(status), ""),
            Err(ClientError::Unauthenticated) => TriggerReply::new("error", "Passphrase refusée"),
            Err(error) => TriggerReply::new("error", error.to_string()),
        },
    };
    tracing::info!(action = %command.action, outcome = reply.outcome, "action");
    let _ = command.reply.send(reply);
}

fn outcome(status: TriggerGameActionStatus) -> &'static str {
    use TriggerGameActionStatus as S;
    match status {
        S::Ok => "ok",
        S::UnknownAction => "unknownAction",
        S::MapInactive => "mapInactive",
        S::RateLimited => "rateLimited",
        S::Failed => "failed",
        S::HoldNotAllowed => "holdNotAllowed",
        S::Filtered => "filtered",
        S::Unspecified => "unspecified",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::hub;
    use sc_telemetry_mock::{sample_frames, MockServer};
    use tokio::sync::oneshot;

    async fn wait_for<T: Clone>(rx: &mut tokio::sync::watch::Receiver<T>, ok: impl Fn(&T) -> bool) -> T {
        tokio::time::timeout(Duration::from_secs(10), async {
            loop {
                if ok(&rx.borrow_and_update()) {
                    return rx.borrow().clone();
                }
                rx.changed().await.expect("source alive");
            }
        })
        .await
        .expect("in time")
    }

    #[test]
    fn a_burst_ends_after_a_silence() {
        let (start, mut burst) = (Instant::now(), Burst::default());
        let mut at = |recoil, ms| burst.add(recoil, start + Duration::from_millis(ms));
        assert_eq!(at(0.0, 0), None);
        for (recoil, ms) in [(0.3, 50), (0.0, 100), (0.8, 150), (0.0, 200), (0.4, 250), (0.0, 700)] {
            assert_eq!(at(recoil, ms), None);
        }
        assert_eq!(at(0.0, 760), Some((Duration::from_millis(200), 0.8, 3)));
        assert_eq!(at(0.0, 2000), None);
    }

    #[test]
    fn a_vehicle_the_game_leaves_out_comes_from_the_seat() {
        let seated = |locomotion| Snapshot { locomotion, seat_name: Some("RSI_URSA_ROVER_SCITEM_SEAT_PILOT_1".into()), ..Snapshot::default() };
        let (start, mut since) = (Instant::now(), None);
        let mut at = |mut s: Snapshot, ms| { fill_vehicle(&mut s, &mut since, start + Duration::from_millis(ms)); s.vehicle.map(|v| v.name) };
        assert_eq!(at(seated(Locomotion::Seated), 0), None);
        assert_eq!(at(seated(Locomotion::Seated), 1600).as_deref(), Some("RSI Ursa Rover"));
        // What the game sends always wins, and the wait starts again after it.
        let real = Snapshot { vehicle: Some(Vehicle { name: "Ursa".into(), ..Vehicle::default() }), ..seated(Locomotion::Seated) };
        assert_eq!(at(real, 1700).as_deref(), Some("Ursa"));
        assert_eq!(at(seated(Locomotion::Seated), 1800), None);
        assert_eq!(at(seated(Locomotion::OnFoot), 9000), None);
    }

    #[tokio::test]
    async fn streams_and_triggers_through_the_official_client() {
        let mock = MockServer::builder()
            .frames(sample_frames(1000))
            .interval(Duration::from_millis(20))
            .passphrase("secret")
            .actions([("v_lights", "lights_controller")])
            .start()
            .await;
        let (publisher, mut hub) = hub::channel();
        tokio::spawn(run(mock.addr().to_string(), Arc::new(|| Some("secret".into())), publisher));

        wait_for(&mut hub.status, |s| *s == Status::Connected).await;
        let actions = wait_for(&mut hub.actions, |a| !a.is_empty()).await;
        assert_eq!(actions[0].name, "v_lights");
        let json = wait_for(&mut hub.snapshot, |s| s.is_some()).await.unwrap();
        assert!(json.contains("\"type\":\"snapshot\""));

        let (tx, rx) = oneshot::channel();
        hub.commands.send(Command { action: "v_lights".into(), hold_ms: None, reply: tx }).await.unwrap();
        assert_eq!(rx.await.unwrap().outcome, "ok");
        assert_eq!(mock.wait_for_trigger_calls(1, Duration::from_secs(5)).await, vec!["v_lights".to_owned()]);
    }

    #[tokio::test]
    async fn reports_a_wrong_passphrase() {
        let mock = MockServer::builder().frames(sample_frames(10)).passphrase("secret").start().await;
        let (publisher, mut hub) = hub::channel();
        tokio::spawn(run(mock.addr().to_string(), Arc::new(|| Some("wrong".into())), publisher));
        wait_for(&mut hub.status, |s| *s == Status::WrongPassphrase).await;
    }
}
