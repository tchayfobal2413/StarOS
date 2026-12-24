//! Hathor tracker: the player ticks the steps of a Hathor orbital laser site (the three PAF
//! antennas, the OLP, the control bunker, then the laser), and a timer runs from the laser shot.
//!
//! Kept on the PC, so the timer goes on when the iPad sleeps and every device shows the same one;
//! saved in `staros-hathor.json`, so it survives a restart of the bridge. Nothing is read from or
//! sent to the game: the player says what they did. In a group (online.rs), the group's site is shown instead of
//! this one, which waits here.

use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

use crate::hub::TriggerReply;

pub const HATHOR_FILE: &str = "staros-hathor.json";

/// PAF-I, PAF-II, PAF-III, OLP, bunker.
pub const STEPS: usize = 5;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct State {
    /// The site's name ("Attritus", "Ruptura"…), free text.
    pub site: String,
    pub steps: [bool; STEPS],
    /// When the laser was fired (Unix ms).
    pub fired_at: Option<u64>,
    /// How long the site stays open after the shot.
    pub duration_min: u32,
    /// When the first rocks mined come back.
    pub respawn_min: u32,
    /// Warning before the end.
    pub warn_min: u32,
}

impl Default for State {
    fn default() -> Self {
        Self { site: String::new(), steps: [false; STEPS], fired_at: None, duration_min: 120, respawn_min: 45, warn_min: 5 }
    }
}

impl State {
    pub fn step(&mut self, step: usize, done: bool) -> Result<(), String> {
        *self.steps.get_mut(step).ok_or("Étape inconnue")? = done;
        Ok(())
    }

    /// The laser was fired: the timer runs from then (again if it already ran).
    pub fn fire(&mut self, at: u64) {
        self.steps = [true; STEPS];
        self.fired_at = Some(at);
    }

    /// Back to the start (keeps the site and the durations).
    pub fn reset(&mut self) {
        self.steps = [false; STEPS];
        self.fired_at = None;
    }

    pub fn settings(&mut self, site: &str, duration_min: u32, respawn_min: u32, warn_min: u32) {
        self.site = site.trim().chars().filter(|c| !c.is_control()).take(40).collect();
        self.duration_min = duration_min.clamp(5, 600);
        self.respawn_min = respawn_min.clamp(1, self.duration_min);
        self.warn_min = warn_min.clamp(1, self.duration_min);
    }
}

pub fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

pub struct Hathor {
    path: PathBuf,
    state: Mutex<State>,
    /// The group's, shown instead.
    shared: Mutex<Option<State>>,
    status: watch::Sender<Arc<str>>,
}

impl Hathor {
    pub fn load(path: PathBuf) -> Arc<Self> {
        let state = std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        let hathor = Arc::new(Self { path, state: Mutex::new(state), shared: Mutex::default(), status: watch::channel(Arc::from("")).0 });
        hathor.publish();
        hathor
    }

    /// The `{"type":"hathor",...}` message. `now` is the PC's clock, so the iPad can correct its own.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    /// Sends the state again with the time it is now: a device that connects would otherwise get the
    /// time of the last change, and count from there.
    pub fn publish(&self) {
        let state = self.shared.lock().unwrap().clone().unwrap_or_else(|| self.own());
        let message = serde_json::json!({ "type": "hathor", "data": { "state": state, "now": now_ms() } });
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
        let saved = {
            let mut state = self.state.lock().unwrap();
            let mut next = state.clone();
            if let Err(message) = edit(&mut next) {
                return TriggerReply::new("notAllowed", message);
            }
            *state = next;
            serde_json::to_string_pretty(&*state).unwrap_or_default()
        };
        self.publish();
        match std::fs::write(&self.path, saved) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(e) => TriggerReply::new("error", format!("Impossible d'enregistrer {} : {e}", self.path.display())),
        }
    }

}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn steps_fire_and_reset() {
        let path = std::env::temp_dir().join(format!("staros-hathor-test-{}.json", std::process::id()));
        let h = Hathor::load(path.clone());
        assert_eq!(h.change(|s| s.step(0, true)).outcome, "ok");
        assert_eq!(h.change(|s| s.step(9, true)).outcome, "notAllowed");
        assert_eq!(h.change(|s| { s.fire(now_ms()); Ok(()) }).outcome, "ok");
        assert!(h.state.lock().unwrap().fired_at.is_some());
        assert_eq!(h.change(|s| { s.settings("  Ruptura ", 120, 500, 5); Ok(()) }).outcome, "ok");
        let saved: State = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(saved.site, "Ruptura");
        assert_eq!(saved.respawn_min, 120, "respawn within the duration");
        assert_eq!(h.change(|s| { s.reset(); Ok(()) }).outcome, "ok");
        let again = Hathor::load(path.clone());
        let s = again.state.lock().unwrap().clone();
        assert_eq!((s.steps, s.fired_at, s.site.as_str()), ([false; STEPS], None, "Ruptura"));
        // A group's site is shown, and this one comes back after.
        again.share(Some(State { site: "Lamina".into(), ..State::default() }));
        assert!(again.status.borrow().contains("Lamina"));
        again.share(None);
        assert!(again.status.borrow().contains("Ruptura"));
        std::fs::remove_file(path).ok();
    }
}
