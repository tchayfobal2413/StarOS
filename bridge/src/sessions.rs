//! The player's own game sessions: how long, in which ships, where, which quantum jumps.
//!
//! A summary, never the raw telemetry: one small file per session in `sessions/`, next to the
//! settings. It stays on this PC (nothing online, nobody else's data); the player can stop the
//! recording or erase everything from the web app.

use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

use crate::hub::TriggerReply;

pub const SESSIONS_DIR: &str = "sessions";
const SETTINGS_FILE: &str = "settings.json";
/// Out of the game for longer than this, the next time is another session (a crash isn't).
const GAP: u64 = 10 * 60_000;
/// Shorter ones are not kept.
const MIN: u64 = 60_000;
const SAVE_EVERY: Duration = Duration::from_secs(60);
/// Longest time counted between two messages: beyond, the game or the PC was paused.
const MAX_STEP: Duration = Duration::from_secs(10);
/// Sessions sent to the web app, the newest ones; the files of older ones stay.
const SENT: usize = 300;
const MAX_ITEMS: usize = 80;

/// Time spent in a ship or at a place.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(default)]
pub struct Spent { pub name: String, pub ms: u64 }

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(default)]
pub struct Jump { pub at: u64, pub to: String }

/// aUEC received and spent, from the changes of the balance.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(default)]
pub struct Money { pub earned: u64, pub spent: u64 }

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Session {
    /// Unix ms; also the file's name.
    pub start: u64,
    /// Last time seen in the game.
    pub end: u64,
    /// In the game, menus and loadings left out.
    pub played: u64,
    pub ships: Vec<Spent>,
    /// Places, as "Stanton › Hurston › Lorville".
    pub places: Vec<Spent>,
    pub jumps: Vec<Jump>,
    /// Hathor lasers the player said they fired.
    pub hathor: u32,
    /// None: the balance was never seen (or the session is older than this).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub money: Option<Money>,
}

#[derive(Deserialize, Debug)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Edit {
    SessionsRecord { id: u64, on: bool },
    SessionsErase { id: u64 },
}

#[derive(Serialize, Deserialize)]
struct Settings { record: bool }

#[derive(Deserialize)]
struct Message { data: Option<Snapshot> }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Snapshot { game_state: String, vehicle: Option<Vehicle>, pilot: Option<Pilot> }
#[derive(Deserialize)]
struct Pilot { #[serde(default)] location: Vec<String>, #[serde(default)] uec: i64 }
#[derive(Deserialize)]
struct Vehicle { name: String, quantum: Option<Quantum> }
#[derive(Deserialize)]
struct Quantum { #[serde(default)] state: String, destination: Option<String> }

struct State {
    record: bool,
    /// Oldest first; the last one goes on while `end` is recent.
    list: Vec<Session>,
    last: Option<Instant>,
    traveling: bool,
    /// The player's aUEC. Not kept out of the game: the next balance may be another account's.
    balance: Option<i64>,
    saved: Option<Instant>,
}

pub struct Store {
    dir: PathBuf,
    state: Mutex<State>,
    status: watch::Sender<Arc<str>>,
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

fn spend(list: &mut Vec<Spent>, name: &str, ms: u64) {
    if name.trim().is_empty() {
        return;
    }
    match list.iter().position(|s| s.name == name) {
        Some(at) => list[at].ms += ms,
        None if list.len() < MAX_ITEMS => list.push(Spent { name: name.to_owned(), ms }),
        None => {}
    }
}

impl State {
    /// One message of the game, `step` ms after the one before. True when something new is worth showing at once.
    fn note(&mut self, snapshot: &Snapshot, now: u64, step: u64) -> bool {
        let mut news = false;
        if self.list.last().is_none_or(|s| now.saturating_sub(s.end) > GAP) {
            self.list.push(Session { start: now, end: now, ..Session::default() });
            self.traveling = false;
            self.balance = None;
            news = true;
        }
        let session = self.list.last_mut().expect("just pushed");
        session.end = now;
        session.played += step;
        if let Some(pilot) = &snapshot.pilot {
            spend(&mut session.places, &pilot.location.join(" › "), step);
            // Zero is also what the game says when it doesn't know yet.
            if pilot.uec > 0 {
                let money = session.money.get_or_insert_default();
                let change = pilot.uec - self.balance.unwrap_or(pilot.uec);
                *if change > 0 { &mut money.earned } else { &mut money.spent } += change.unsigned_abs();
                self.balance = Some(pilot.uec);
            }
        }
        let mut traveling = false;
        if let Some(vehicle) = &snapshot.vehicle {
            spend(&mut session.ships, vehicle.name.trim(), step);
            if let Some(quantum) = &vehicle.quantum {
                traveling = quantum.state == "traveling";
                if traveling && !self.traveling && session.jumps.len() < MAX_ITEMS {
                    session.jumps.push(Jump { at: now, to: quantum.destination.clone().unwrap_or_default() });
                    news = true;
                }
            }
        }
        self.traveling = traveling;
        news
    }
}

impl Store {
    pub fn load(dir: PathBuf) -> Arc<Self> {
        let record = std::fs::read_to_string(dir.join(SETTINGS_FILE)).ok()
            .and_then(|t| serde_json::from_str::<Settings>(&t).ok()).is_none_or(|s| s.record);
        let store = Self { dir, state: Mutex::new(State { record, list: vec![], last: None, traveling: false, balance: None, saved: None }), status: watch::channel(Arc::from("")).0 };
        let mut list: Vec<Session> = store.files().iter()
            .filter_map(|f| serde_json::from_str(&std::fs::read_to_string(f).ok()?).ok()).collect();
        list.sort_by_key(|s| s.start);
        store.state.lock().unwrap().list = list;
        store.publish();
        Arc::new(store)
    }

    /// The sessions' files: those named by their start, nothing else that could be in the folder.
    fn files(&self) -> Vec<PathBuf> {
        std::fs::read_dir(&self.dir).into_iter().flatten().flatten().map(|e| e.path())
            .filter(|p| p.extension().is_some_and(|e| e == "json")
                && p.file_stem().and_then(|s| s.to_str()).is_some_and(|s| s.len() > 9 && s.bytes().all(|b| b.is_ascii_digit())))
            .collect()
    }

    /// The `{"type":"sessions","data":{record,list,now}}` message, oldest session first.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    fn publish(&self) {
        let message = {
            let state = self.state.lock().unwrap();
            let kept: Vec<&Session> = state.list.iter().filter(|s| s.played >= MIN).collect();
            let list = &kept[kept.len().saturating_sub(SENT)..];
            serde_json::json!({ "type": "sessions", "data": { "record": state.record, "list": list, "now": now_ms() } })
        };
        self.status.send_replace(Arc::from(message.to_string()));
    }

    /// Writes the session going on.
    fn save(&self) {
        let last = self.state.lock().unwrap().list.last().filter(|s| s.played >= MIN).cloned();
        let Some(session) = last else { return };
        let result = std::fs::create_dir_all(&self.dir)
            .and_then(|()| std::fs::write(self.dir.join(format!("{}.json", session.start)), serde_json::to_string_pretty(&session).unwrap_or_default()));
        if let Err(error) = result {
            tracing::warn!(%error, "sessions");
        }
    }

    /// Follows the game: called with every snapshot message (None: no game).
    pub fn see(&self, snapshot: Option<&str>) {
        let due = {
            let mut state = self.state.lock().unwrap();
            if !state.record {
                return;
            }
            let data = snapshot.and_then(|t| serde_json::from_str::<Message>(t).ok()).and_then(|m| m.data).filter(|d| d.game_state == "inGame");
            let step = state.last.map_or(Duration::ZERO, |t| t.elapsed().min(MAX_STEP));
            match data {
                Some(data) => {
                    state.last = Some(Instant::now());
                    let news = state.note(&data, now_ms(), step.as_millis() as u64);
                    let due = news || state.saved.is_none_or(|t| t.elapsed() >= SAVE_EVERY);
                    if due { state.saved = Some(Instant::now()); }
                    due
                }
                // Left the game: saved once.
                None => { state.traveling = false; state.balance = None; state.last.take().is_some() }
            }
        };
        if due {
            self.save();
            self.publish();
        }
    }

    /// The player says the Hathor laser was fired.
    pub fn hathor_fired(&self) {
        {
            let mut state = self.state.lock().unwrap();
            if !state.record || state.last.is_none() {
                return;
            }
            let Some(session) = state.list.last_mut() else { return };
            session.hathor += 1;
        }
        self.save();
        self.publish();
    }

    pub fn edit(&self, edit: Edit) -> (u64, TriggerReply) {
        let (id, result) = match edit {
            Edit::SessionsRecord { id, on } => {
                {
                    let mut state = self.state.lock().unwrap();
                    (state.record, state.last, state.balance) = (on, None, None);
                }
                let text = serde_json::to_string_pretty(&Settings { record: on }).unwrap_or_default();
                (id, std::fs::create_dir_all(&self.dir).and_then(|()| std::fs::write(self.dir.join(SETTINGS_FILE), text)))
            }
            Edit::SessionsErase { id } => {
                let mut state = self.state.lock().unwrap();
                state.list.clear();
                (state.last, state.saved) = (None, None);
                (id, self.files().iter().try_for_each(std::fs::remove_file))
            }
        };
        self.publish();
        (id, match result {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(error) => TriggerReply::new("error", format!("{} : {error}", self.dir.display())),
        })
    }

    /// Invented sessions, for the demo.
    pub fn demo(&self) {
        let hour = 3_600_000;
        let now = now_ms();
        let ships = ["Anvil Asgard", "MISC Prospector", "Drake Clipper", "Aegis Gladius"];
        let places = ["Stanton › Hurston › Lorville", "Stanton › microTech › New Babbage", "Stanton › Hurston › Aberdeen", "Pyro › Ruin Station"];
        let list = (0..22u64).filter(|i| i % 5 != 3).map(|i| {
            let played = hour / 2 + (i * 7 % 11) * hour / 4;
            let start = now - (i * 31 + 20) * hour;
            let (a, b) = (i as usize % 4, (i as usize + 1) % 4);
            Session {
                start, end: start + played + hour / 6, played,
                ships: vec![Spent { name: ships[a].into(), ms: played / 2 }, Spent { name: ships[b].into(), ms: played / 5 }],
                places: vec![Spent { name: places[a].into(), ms: played * 2 / 3 }, Spent { name: places[b].into(), ms: played / 4 }],
                jumps: (0..i % 4).map(|j| Jump { at: start + (j + 1) * played / 5, to: ["Port Tressler", "Lorville", "Everus Harbor"][j as usize].into() }).collect(),
                hathor: u32::from(i % 6 == 2),
                money: (i < 18).then(|| Money { earned: (i * 13 % 7) * 48_500 + 12_300, spent: (i * 5 % 4) * 31_200 + 4_100 }),
            }
        }).collect::<Vec<_>>().into_iter().rev().collect();
        self.state.lock().unwrap().list = list;
        self.publish();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn snap(ship: Option<&str>, state: &str, place: &str) -> Snapshot {
        serde_json::from_value(serde_json::json!({
            "gameState": "inGame", "pilot": { "location": ["Stanton", place] },
            "vehicle": ship.map(|s| serde_json::json!({ "name": s, "quantum": { "state": state, "destination": "Lorville" } })),
        })).unwrap()
    }
    fn empty() -> State {
        State { record: true, list: vec![], last: None, traveling: false, balance: None, saved: None }
    }

    #[test]
    fn a_session_sums_up_ships_places_and_jumps() {
        let mut s = empty();
        s.note(&snap(None, "", "Hurston"), 1000, 0);
        s.note(&snap(Some("Titan"), "idle", "Hurston"), 6000, 5000);
        assert!(s.note(&snap(Some("Titan"), "traveling", "Hurston"), 11_000, 5000));
        assert!(!s.note(&snap(Some("Titan"), "traveling", "Crusader"), 16_000, 5000));
        assert_eq!(s.list.len(), 1);
        let one = &s.list[0];
        assert_eq!((one.played, one.ships[0].ms, one.jumps.len()), (15_000, 15_000, 1));
        assert_eq!(one.places, [Spent { name: "Stanton › Hurston".into(), ms: 10_000 }, Spent { name: "Stanton › Crusader".into(), ms: 5000 }]);
        // Back within ten minutes: the same session. Later: another one.
        s.note(&snap(None, "", "Crusader"), 16_000 + GAP, 0);
        assert_eq!(s.list.len(), 1);
        s.note(&snap(None, "", "Crusader"), 16_001 + GAP * 2, 0);
        assert_eq!(s.list.len(), 2);
    }

    #[test]
    fn the_balance_tells_what_was_earned_and_spent() {
        let mut s = empty();
        let mut now = 1000;
        for uec in [0, 5000, 5000, 7500, 0, 7000, 9000] {
            now += 1000;
            s.note(&serde_json::from_value(serde_json::json!({ "gameState": "inGame", "pilot": { "uec": uec } })).unwrap(), now, 1000);
        }
        assert_eq!(s.list[0].money, Some(Money { earned: 4500, spent: 500 }));
        // Another session starts from the balance it finds.
        s.note(&serde_json::from_value(serde_json::json!({ "gameState": "inGame", "pilot": { "uec": 90_000 } })).unwrap(), now + GAP * 2, 0);
        assert_eq!(s.list[1].money, Some(Money::default()));
        assert_eq!(serde_json::from_str::<Session>("{}").unwrap().money, None);
    }

    #[test]
    fn saved_reloaded_stopped_and_erased() {
        let dir = std::env::temp_dir().join(format!("staros-sessions-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let store = Store::load(dir.clone());
        let start = now_ms() - 2 * MIN;
        store.state.lock().unwrap().list.push(Session { start, end: now_ms(), played: 2 * MIN, ..Session::default() });
        store.save();
        std::fs::write(dir.join("notes.json"), "{}").unwrap();
        let again = Store::load(dir.clone());
        assert_eq!(again.state.lock().unwrap().list.len(), 1);
        assert_eq!(again.edit(Edit::SessionsRecord { id: 1, on: false }).1.outcome, "ok");
        again.see(Some(r#"{"data":{"gameState":"inGame"}}"#));
        assert!(again.state.lock().unwrap().last.is_none());
        assert!(!Store::load(dir.clone()).state.lock().unwrap().record);
        assert_eq!(again.edit(Edit::SessionsErase { id: 2 }).1.outcome, "ok");
        assert!(again.files().is_empty() && dir.join("notes.json").exists());
        std::fs::remove_dir_all(dir).ok();
    }
}
