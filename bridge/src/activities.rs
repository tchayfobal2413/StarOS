//! What the player ticked and timed in the activities of the web app (web/activities-data.js): the
//! steps done and when each timer was started. Like the Hathor tracker, kept on the PC so every
//! device shows the same and a sleeping iPad loses nothing. The player says it all: nothing is read
//! from or sent to the game.

use std::collections::{BTreeMap, BTreeSet};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

use crate::hub::TriggerReply;

pub const ACTIVITIES_FILE: &str = "staros-activities.json";
const MAX: usize = 300;

/// Keys are "activity/step" and "activity/timer".
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(default)]
pub struct State {
    pub done: BTreeSet<String>,
    /// Unix ms.
    pub timers: BTreeMap<String, u64>,
}

impl State {
    /// Up to 0.2.57 the Vault of Ruin Station was an activity of its own ("ruin/…"); it is now part of
    /// the executive hangar. Its two tablets and its timer move there, its other steps are gone.
    fn join_vault(&mut self) {
        for step in ["board-5", "board-6"] {
            if self.done.contains(&format!("ruin/{step}")) { self.done.insert(format!("exec/{step}")); }
        }
        self.done.retain(|k| !k.starts_with("ruin/"));
        if let Some(started) = self.timers.remove("ruin/vault") { self.timers.insert("exec/vault".into(), started); }
    }
}

#[derive(Deserialize, Debug)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Edit {
    ActivityStep { id: u64, key: String, done: bool },
    /// Starts the timer as if `ago` ms had already passed; None stops it.
    ActivityTimer { id: u64, key: String, ago: Option<u64> },
    /// Unticks the steps of an activity; its timers go on.
    ActivityReset { id: u64, activity: String },
}

pub struct Store {
    path: PathBuf,
    state: Mutex<State>,
    status: watch::Sender<Arc<str>>,
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

fn valid(key: &str) -> bool {
    key.len() <= 60 && key.split_once('/').is_some_and(|(a, b)| {
        [a, b].iter().all(|p| !p.is_empty() && p.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-'))
    })
}

impl Store {
    pub fn load(path: PathBuf) -> Arc<Self> {
        let mut state: State = std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        state.join_vault();
        let store = Arc::new(Self { path, state: Mutex::new(state), status: watch::channel(Arc::from("")).0 });
        store.publish();
        store
    }

    /// The `{"type":"activities","data":{done,timers}}` message.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    fn publish(&self) {
        let message = serde_json::json!({ "type": "activities", "data": *self.state.lock().unwrap() });
        self.status.send_replace(Arc::from(message.to_string()));
    }

    pub fn edit(&self, edit: Edit) -> (u64, TriggerReply) {
        let (id, ok, text) = {
            let mut state = self.state.lock().unwrap();
            let room = state.done.len() + state.timers.len() < MAX;
            let (id, ok) = match edit {
                Edit::ActivityStep { id, key, done } => (id, valid(&key) && (!done || room) && {
                    if done { state.done.insert(key); } else { state.done.remove(&key); }
                    true
                }),
                Edit::ActivityTimer { id, key, ago } => (id, valid(&key) && (ago.is_none() || room) && {
                    match ago {
                        Some(ago) => { state.timers.insert(key, now_ms().saturating_sub(ago)); }
                        None => { state.timers.remove(&key); }
                    }
                    true
                }),
                Edit::ActivityReset { id, activity } => {
                    state.done.retain(|k| k.split_once('/').is_none_or(|(a, _)| a != activity));
                    (id, true)
                }
            };
            (id, ok, serde_json::to_string_pretty(&*state).unwrap_or_default())
        };
        if !ok {
            return (id, TriggerReply::new("notAllowed", "Étape ou minuteur inconnu"));
        }
        self.publish();
        (id, match std::fs::write(&self.path, text) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(e) => TriggerReply::new("error", format!("Impossible d'enregistrer {} : {e}", self.path.display())),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn steps_and_timers_are_kept() {
        let path = std::env::temp_dir().join(format!("staros-activities-{}.json", std::process::id()));
        let _ = std::fs::remove_file(&path);
        let store = Store::load(path.clone());
        let step = |key: &str, done| store.edit(Edit::ActivityStep { id: 1, key: key.into(), done }).1.outcome;
        assert_eq!((step("exec/board-1", true), step("other/a", true), step("bad", true), step("a/<b>", true)), ("ok", "ok", "notAllowed", "notAllowed"));
        assert_eq!(store.edit(Edit::ActivityTimer { id: 2, key: "exec/cycle".into(), ago: Some(60_000) }).1.outcome, "ok");
        store.edit(Edit::ActivityReset { id: 3, activity: "exec".into() });
        let again = Store::load(path.clone());
        let state = again.state.lock().unwrap().clone();
        assert_eq!(state.done.iter().collect::<Vec<_>>(), ["other/a"]);
        assert!((60_000..70_000).contains(&(now_ms() - state.timers["exec/cycle"])));
        std::fs::remove_file(path).ok();
    }

    #[test]
    fn the_vault_joins_the_hangar() {
        let path = std::env::temp_dir().join(format!("staros-vault-{}.json", std::process::id()));
        std::fs::write(&path, r#"{"done":["exec/board-1","ruin/board-5","ruin/crypt"],"timers":{"ruin/vault":42}}"#).unwrap();
        let state = Store::load(path.clone()).state.lock().unwrap().clone();
        assert_eq!(state.done.iter().collect::<Vec<_>>(), ["exec/board-1", "exec/board-5"]);
        assert_eq!(state.timers.iter().collect::<Vec<_>>(), [(&"exec/vault".to_string(), &42)]);
        std::fs::remove_file(path).ok();
    }
}
