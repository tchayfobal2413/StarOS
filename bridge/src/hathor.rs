//! Hathor tracker: the player ticks the steps of a Hathor orbital laser site (the three PAF
//! antennas, the OLP, the control bunker, then the laser), and a timer runs from the laser shot.
//!
//! Kept on the PC, so the timer goes on when the iPad sleeps and every device shows the same one;
//! saved in `staros-hathor.json`, so it survives a restart of the bridge. Nothing is read from or
//! sent to the game: the player says what they did.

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

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

pub struct Hathor {
    path: PathBuf,
    state: Mutex<State>,
    status: watch::Sender<Arc<str>>,
}

impl Hathor {
    pub fn load(path: PathBuf) -> Arc<Self> {
        let state = std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        let hathor = Arc::new(Self { path, state: Mutex::new(state), status: watch::channel(Arc::from("")).0 });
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
        let state = self.state.lock().unwrap().clone();
        let message = serde_json::json!({ "type": "hathor", "data": { "state": state, "now": now_ms() } });
        self.status.send_replace(Arc::from(message.to_string()));
    }

    fn change(&self, edit: impl FnOnce(&mut State) -> Result<(), String>) -> TriggerReply {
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

    pub fn step(&self, step: usize, done: bool) -> TriggerReply {
        self.change(|s| {
            let slot = s.steps.get_mut(step).ok_or("Étape inconnue")?;
            *slot = done;
            Ok(())
        })
    }

    /// The laser was fired: the timer starts now (again if it already ran).
    pub fn fire(&self) -> TriggerReply {
        self.change(|s| {
            s.steps = [true; STEPS];
            s.fired_at = Some(now_ms());
            Ok(())
        })
    }

    /// Back to the start (keeps the site and the durations).
    pub fn reset(&self) -> TriggerReply {
        self.change(|s| {
            s.steps = [false; STEPS];
            s.fired_at = None;
            Ok(())
        })
    }

    pub fn settings(&self, site: String, duration_min: u32, respawn_min: u32, warn_min: u32) -> TriggerReply {
        let site: String = site.trim().chars().filter(|c| !c.is_control()).take(40).collect();
        self.change(|s| {
            s.site = site;
            s.duration_min = duration_min.clamp(5, 600);
            s.respawn_min = respawn_min.clamp(1, s.duration_min);
            s.warn_min = warn_min.clamp(1, s.duration_min);
            Ok(())
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn steps_fire_and_reset() {
        let path = std::env::temp_dir().join(format!("staros-hathor-test-{}.json", std::process::id()));
        let h = Hathor::load(path.clone());
        assert_eq!(h.step(0, true).outcome, "ok");
        assert_eq!(h.step(9, true).outcome, "notAllowed");
        assert_eq!(h.fire().outcome, "ok");
        assert!(h.state.lock().unwrap().fired_at.is_some());
        assert_eq!(h.settings("  Ruptura ".into(), 120, 500, 5).outcome, "ok");
        let saved: State = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(saved.site, "Ruptura");
        assert_eq!(saved.respawn_min, 120, "respawn within the duration");
        assert_eq!(h.reset().outcome, "ok");
        let again = Hathor::load(path.clone());
        let s = again.state.lock().unwrap().clone();
        assert_eq!((s.steps, s.fired_at, s.site.as_str()), ([false; STEPS], None, "Ruptura"));
        std::fs::remove_file(path).ok();
    }
}
