//! Power distribution (weapons / thrusters / shields), like the game's power MFD.
//!
//! Neither CIG's SDK nor the telemetry has anything for it: the game only takes its keys ("Raise
//! power to weapons" F5, thrusters F6, shields F7, "Reset power distribution" F8 by default), and
//! nothing reports the levels. So, like the tablet button boxes, the bridge presses those keys
//! (only when the player taps) and keeps its own estimate of the levels:
//! - when the ship powers on, and after a reset (F8), every system is at `base`;
//! - each raise adds one point to its system; in the `triangle` model the total stays the same
//!   and the point is taken from the fullest other system, in the `independent` model it isn't.
//!
//! Changing the power with the keyboard in game puts the estimate out of step: "Synchroniser"
//! (F8) brings both back to the same known state. Settings are saved in `staros-power.json`.

use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

use crate::hub::TriggerReply;
use crate::nav::{virtual_key, Nav, Step};

pub const POWER_FILE: &str = "staros-power.json";

/// Weapons, thrusters, shields.
pub const SYSTEMS: [&str; 3] = ["weapons", "thrusters", "shields"];

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Model {
    Triangle,
    Independent,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    /// Keys of "Raise power to" weapons, thrusters, shields.
    pub keys: [String; 3],
    pub reset_key: String,
    pub model: Model,
    /// Level of each system after a reset.
    pub base: u8,
    /// Highest level of one system.
    pub max: u8,
    /// Pause between two key presses, in milliseconds.
    pub interval_ms: u64,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            keys: ["F5".into(), "F6".into(), "F7".into()],
            reset_key: "F8".into(),
            model: Model::Triangle,
            base: 1,
            max: 3,
            interval_ms: 120,
        }
    }
}

pub type Levels = [u8; 3];

/// One raise of system `i`, as the game would do it in this model.
pub fn raise(levels: Levels, i: usize, s: &Settings) -> Levels {
    let mut next = levels;
    if next[i] >= s.max {
        return levels;
    }
    match s.model {
        Model::Independent => next[i] += 1,
        Model::Triangle => {
            // The fullest other system gives the point (the first one on a tie).
            let donor = (0..3).filter(|&j| j != i).max_by_key(|&j| (next[j], std::cmp::Reverse(j))).unwrap();
            if next[donor] == 0 {
                return levels;
            }
            next[donor] -= 1;
            next[i] += 1;
        }
    }
    next
}

/// A press to send: a raise of one system, or a reset.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Press {
    Raise(usize),
    Reset,
}

/// The presses that take system `i` to `level`, from `levels`, and the levels they lead to.
/// Raising is tried first; going down needs a reset, then raises.
pub fn plan_level(levels: Levels, i: usize, level: u8, s: &Settings) -> Option<(Vec<Press>, Levels)> {
    let level = level.min(s.max);
    let climb = |start: Levels, presses: &mut Vec<Press>| -> Levels {
        let mut now = start;
        // Up: raise the system itself. Down (below the base, triangle only): raise the others.
        for _ in 0..(3 * s.max as usize + 3) {
            if now[i] == level {
                break;
            }
            let pick = if now[i] < level {
                i
            } else {
                (0..3).filter(|&j| j != i).min_by_key(|&j| (now[j], j)).unwrap()
            };
            let next = raise(now, pick, s);
            if next == now {
                break;
            }
            presses.push(Press::Raise(pick));
            now = next;
        }
        now
    };
    if level >= levels[i] {
        let mut presses = Vec::new();
        let end = climb(levels, &mut presses);
        if end[i] == level {
            return Some((presses, end));
        }
    }
    let mut presses = vec![Press::Reset];
    let end = climb([s.base.min(s.max); 3], &mut presses);
    (end[i] == level).then_some((presses, end))
}

/// A preset: reset, then (when given) everything into one system.
pub fn plan_preset(system: Option<usize>, s: &Settings) -> (Vec<Press>, Levels) {
    let mut levels = [s.base.min(s.max); 3];
    let mut presses = vec![Press::Reset];
    if let Some(i) = system {
        loop {
            let next = raise(levels, i, s);
            if next == levels {
                break;
            }
            presses.push(Press::Raise(i));
            levels = next;
        }
    }
    (presses, levels)
}

pub fn system_index(name: &str) -> Option<usize> {
    SYSTEMS.iter().position(|s| *s == name)
}

struct State {
    settings: Settings,
    levels: Levels,
    /// False until a reset or a power-on gave a known state.
    synced: bool,
}

pub struct Power {
    path: PathBuf,
    nav: Arc<Nav>,
    state: Mutex<State>,
    status: watch::Sender<Arc<str>>,
}

impl Power {
    pub fn load(path: PathBuf, nav: Arc<Nav>) -> Arc<Self> {
        let settings: Settings =
            std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        let levels = [settings.base.min(settings.max); 3];
        let power = Arc::new(Self {
            path,
            nav,
            state: Mutex::new(State { settings, levels, synced: false }),
            status: watch::channel(Arc::from("")).0,
        });
        power.publish();
        power
    }

    /// The `{"type":"power",...}` message.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    fn publish(&self) {
        let state = self.state.lock().unwrap();
        let message = serde_json::json!({
            "type": "power",
            "data": {
                "levels": state.levels,
                "synced": state.synced,
                "settings": state.settings,
            }
        });
        self.status.send_replace(Arc::from(message.to_string()));
    }

    /// The ship was just powered on: every system starts at the base level.
    pub fn powered_on(&self) {
        {
            let mut state = self.state.lock().unwrap();
            state.levels = [state.settings.base.min(state.settings.max); 3];
            state.synced = true;
        }
        self.publish();
    }

    async fn send(self: &Arc<Self>, presses: Vec<Press>, levels: Levels) -> TriggerReply {
        if presses.is_empty() {
            return TriggerReply::new("ok", "");
        }
        let (steps, reset) = {
            let state = self.state.lock().unwrap();
            let s = &state.settings;
            let key = |name: &str| virtual_key(name).ok_or_else(|| format!("Touche inconnue : « {name} »"));
            let mut steps = Vec::new();
            for (n, press) in presses.iter().enumerate() {
                if n > 0 {
                    steps.push(Step::Wait(s.interval_ms.clamp(40, 1000)));
                }
                let vk = match press {
                    Press::Raise(i) => key(&s.keys[*i]),
                    Press::Reset => key(&s.reset_key),
                };
                match vk {
                    Ok(vk) => steps.push(Step::Key(vk)),
                    Err(message) => return TriggerReply::new("notAllowed", message),
                }
            }
            (steps, presses.contains(&Press::Reset))
        };
        match self.nav.press_keys(steps).await {
            Ok(()) => {
                {
                    let mut state = self.state.lock().unwrap();
                    state.levels = levels;
                    state.synced |= reset;
                }
                self.publish();
                TriggerReply::new("ok", "")
            }
            Err(message) => TriggerReply::new("failed", message),
        }
    }

    pub async fn raise(self: &Arc<Self>, system: &str) -> TriggerReply {
        let Some(i) = system_index(system) else { return TriggerReply::new("notAllowed", "Système inconnu") };
        let (presses, levels) = {
            let state = self.state.lock().unwrap();
            let next = raise(state.levels, i, &state.settings);
            // Pressed anyway when the estimate says it's full: the game decides.
            (vec![Press::Raise(i)], next)
        };
        self.send(presses, levels).await
    }

    pub async fn reset(self: &Arc<Self>) -> TriggerReply {
        let levels = {
            let state = self.state.lock().unwrap();
            [state.settings.base.min(state.settings.max); 3]
        };
        self.send(vec![Press::Reset], levels).await
    }

    pub async fn set_level(self: &Arc<Self>, system: &str, level: u8) -> TriggerReply {
        let Some(i) = system_index(system) else { return TriggerReply::new("notAllowed", "Système inconnu") };
        let planned = {
            let state = self.state.lock().unwrap();
            plan_level(state.levels, i, level, &state.settings)
        };
        match planned {
            Some((presses, levels)) => self.send(presses, levels).await,
            None => TriggerReply::new("notAllowed", "Ce niveau n'est pas atteignable avec les touches du jeu"),
        }
    }

    pub async fn preset(self: &Arc<Self>, system: Option<&str>) -> TriggerReply {
        let i = match system {
            None => None,
            Some(name) => match system_index(name) {
                Some(i) => Some(i),
                None => return TriggerReply::new("notAllowed", "Système inconnu"),
            },
        };
        let (presses, levels) = {
            let state = self.state.lock().unwrap();
            plan_preset(i, &state.settings)
        };
        self.send(presses, levels).await
    }

    pub fn save_settings(&self, settings: Settings) -> TriggerReply {
        for key in settings.keys.iter().chain([&settings.reset_key]) {
            if virtual_key(key).is_none() {
                return TriggerReply::new("notAllowed", format!("Touche inconnue : « {key} » (ex. F5)"));
            }
        }
        let mut settings = settings;
        for key in settings.keys.iter_mut().chain([&mut settings.reset_key]) {
            *key = key.trim().to_ascii_uppercase();
        }
        settings.max = settings.max.clamp(1, 10);
        settings.base = settings.base.min(settings.max);
        settings.interval_ms = settings.interval_ms.clamp(40, 1000);
        let text = serde_json::to_string_pretty(&settings).unwrap_or_default();
        {
            let mut state = self.state.lock().unwrap();
            let changed_scale = state.settings.base != settings.base || state.settings.max != settings.max;
            state.settings = settings;
            if changed_scale {
                state.levels = [state.settings.base; 3];
                state.synced = false;
            }
        }
        self.publish();
        match std::fs::write(&self.path, text) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(e) => TriggerReply::new("error", format!("Impossible d'enregistrer {} : {e}", self.path.display())),
        }
    }
}

/// Whether the ship's power plants are on, in a snapshot message, without parsing it all.
pub fn powerplants(snapshot: &str) -> Option<bool> {
    let at = snapshot.find("\"powerplants\":")? + 14;
    let rest = &snapshot[at..];
    if rest.starts_with("true") {
        Some(true)
    } else if rest.starts_with("false") {
        Some(false)
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tri() -> Settings {
        Settings::default()
    }

    fn ind() -> Settings {
        Settings { model: Model::Independent, ..Settings::default() }
    }

    #[test]
    fn triangle_keeps_the_total() {
        let s = tri();
        let a = raise([1, 1, 1], 0, &s);
        assert_eq!(a, [2, 0, 1]);
        let b = raise(a, 0, &s);
        assert_eq!(b, [3, 0, 0]);
        assert_eq!(raise(b, 0, &s), b, "full");
        assert_eq!(raise(b, 1, &s), [2, 1, 0]);
    }

    #[test]
    fn independent_only_adds() {
        let s = ind();
        assert_eq!(raise([1, 1, 1], 2, &s), [1, 1, 2]);
        assert_eq!(raise([1, 1, 3], 2, &s), [1, 1, 3]);
    }

    #[test]
    fn plans_levels() {
        let s = tri();
        // Up from the current state: raises only.
        let (p, end) = plan_level([1, 1, 1], 0, 3, &s).unwrap();
        assert_eq!(p, vec![Press::Raise(0), Press::Raise(0)]);
        assert_eq!(end, [3, 0, 0]);
        // Down: reset, then the others take the points.
        let (p, end) = plan_level([3, 0, 0], 0, 0, &s).unwrap();
        assert_eq!(p[0], Press::Reset);
        assert_eq!(end[0], 0);
        // Independent: below the base is out of reach.
        assert!(plan_level([1, 1, 1], 1, 0, &ind()).is_none());
        let (p, end) = plan_level([1, 3, 1], 1, 2, &ind()).unwrap();
        assert_eq!(p, vec![Press::Reset, Press::Raise(1)]);
        assert_eq!(end, [1, 2, 1]);
    }

    #[test]
    fn presets() {
        let (p, end) = plan_preset(Some(2), &tri());
        assert_eq!(p, vec![Press::Reset, Press::Raise(2), Press::Raise(2)]);
        assert_eq!(end, [0, 0, 3]);
        assert_eq!(plan_preset(None, &tri()), (vec![Press::Reset], [1, 1, 1]));
    }

    #[test]
    fn reads_powerplants() {
        assert_eq!(powerplants(r#"{"power":{"powerplants":true,"weapons":false}}"#), Some(true));
        assert_eq!(powerplants(r#"{"power":{"powerplants":false}}"#), Some(false));
        assert_eq!(powerplants(r#"{"vehicle":null}"#), None);
    }
}
