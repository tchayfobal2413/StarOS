//! Source that reads the real game through CIG's official client.

use std::{sync::Arc, time::Duration};

use sc_telemetry_client::{stream, trigger_game_action, ClientError, ConnectionStatus, Passphrase};
use sc_telemetry_proto::v1::TriggerGameActionStatus;

use crate::{
    hub::{ActionInfo, Command, Publisher, Status, TriggerReply},
    model::Snapshot,
};

/// Where to find the passphrase: fixed in the settings, or read again from the game's files when the
/// game refuses it (the player may have made a new one).
pub type PassphraseSource = Arc<dyn Fn() -> Option<String> + Send + Sync>;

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

/// Runs one game task until the game refuses the passphrase. Returns true then.
async fn session(addr: &str, passphrase: Option<Passphrase>, publisher: &mut Publisher) -> bool {
    let (senders, mut receivers) = stream::channels();
    let task = stream::spawn(
        stream::Dial { addr: addr.to_owned(), passphrase, after_rejection: false, fast_until: None },
        senders,
    );

    let result = loop {
        tokio::select! {
            changed = receivers.frames.changed() => {
                if changed.is_err() { break false; }
                let snapshot = {
                    let frame = receivers.frames.borrow_and_update();
                    let contract = receivers.contract.borrow();
                    frame.as_ref().map(|f| Snapshot::from_frame(f, contract.current()))
                };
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
