//! What the player ticked and timed in the activities of the web app (web/activities-data.js): the
//! steps done and when each timer was started. Like the Hathor tracker, kept on the PC so every
//! device shows the same and a sleeping iPad loses nothing. The player says it all: nothing is read
//! from or sent to the game. In a group (online.rs), the group's are shown and these wait here.

use std::collections::{BTreeMap, BTreeSet};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

use crate::hub::TriggerReply;

pub const ACTIVITIES_FILE: &str = "staros-activities.json";
const MAX: usize = 300;
const UNKNOWN: &str = "Étape ou minuteur inconnu";

/// Keys are "activity/step" and "activity/timer".
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(default)]
pub struct State {
    pub done: BTreeSet<String>,
    /// Unix ms.
    pub timers: BTreeMap<String, u64>,
}

impl State {
    fn room(&self) -> bool {
        self.done.len() + self.timers.len() < MAX
    }

    pub fn step(&mut self, key: &str, done: bool) -> Result<(), String> {
        if !valid(key) || (done && !self.room()) { return Err(UNKNOWN.into()); }
        if done { self.done.insert(key.into()); } else { self.done.remove(key); }
        Ok(())
    }

    /// `started` (Unix ms); None stops it.
    pub fn timer(&mut self, key: &str, started: Option<u64>) -> Result<(), String> {
        if !valid(key) || (started.is_some() && !self.room()) { return Err(UNKNOWN.into()); }
        match started {
            Some(at) => { self.timers.insert(key.into(), at); }
            None => { self.timers.remove(key); }
        }
        Ok(())
    }

    /// Unticks the steps of an activity; its timers go on.
    pub fn reset(&mut self, activity: &str) {
        self.done.retain(|k| k.split_once('/').is_none_or(|(a, _)| a != activity));
    }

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

pub struct Store {
    path: PathBuf,
    state: Mutex<State>,
    /// The group's, shown instead.
    shared: Mutex<Option<State>>,
    status: watch::Sender<Arc<str>>,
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
        let store = Arc::new(Self { path, state: Mutex::new(state), shared: Mutex::default(), status: watch::channel(Arc::from("")).0 });
        store.publish();
        store
    }

    /// The `{"type":"activities","data":{done,timers}}` message.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    fn publish(&self) {
        let message = serde_json::json!({ "type": "activities", "data": self.shared.lock().unwrap().clone().unwrap_or_else(|| self.own()) });
        self.status.send_replace(Arc::from(message.to_string()));
    }

    /// This PC's own, in a group or not.
    pub fn own(&self) -> State {
        self.state.lock().unwrap().clone()
    }

    pub fn share(&self, state: Option<State>) {
        let changed = { let mut shared = self.shared.lock().unwrap(); let changed = *shared != state; *shared = state; changed };
        if changed { self.publish(); }
    }

    pub fn change(&self, edit: impl FnOnce(&mut State) -> Result<(), String>) -> TriggerReply {
        let text = {
            let mut state = self.state.lock().unwrap();
            if let Err(message) = edit(&mut state) { return TriggerReply::new("notAllowed", message); }
            serde_json::to_string_pretty(&*state).unwrap_or_default()
        };
        self.publish();
        match std::fs::write(&self.path, text) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(e) => TriggerReply::new("error", format!("Impossible d'enregistrer {} : {e}", self.path.display())),
        }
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
        let step = |key: &str, done| store.change(|s| s.step(key, done)).outcome;
        assert_eq!((step("exec/board-1", true), step("other/a", true), step("bad", true), step("a/<b>", true)), ("ok", "ok", "notAllowed", "notAllowed"));
        assert_eq!(store.change(|s| s.timer("exec/cycle", Some(60_000))).outcome, "ok");
        store.change(|s| { s.reset("exec"); Ok(()) });
        let again = Store::load(path.clone());
        let state = again.state.lock().unwrap().clone();
        assert_eq!(state.done.iter().collect::<Vec<_>>(), ["other/a"]);
        assert_eq!(state.timers["exec/cycle"], 60_000);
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
