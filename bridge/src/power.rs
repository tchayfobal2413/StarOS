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
//! Going down uses the game's "Lower power" keys when the player bound them (none by default);
//! without one, the bridge resets and raises again up to the level asked.
//!
//! Ships differ in slots per system and in how the systems share power, so each ship the player
//! flies is configured once (from the iPad) and kept by its class name; a ship not configured yet
//! uses the defaults.
//!
//! Changing the power with the keyboard in game puts the estimate out of step: "Synchroniser"
//! (F8) brings both back to the same known state. Settings are saved in `staros-power.json`.

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

use crate::hub::TriggerReply;
use crate::nav::{chord, chord_step, normalize_chord, Nav, Step};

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
    /// Keys of "Lower power to" weapons, thrusters, shields; empty when not bound in the game.
    pub down_keys: [String; 3],
    pub reset_key: String,
    /// For a ship not configured yet.
    pub model: Model,
    /// Level of each system after a reset (at most its slots).
    pub base: u8,
    /// Slots of each system, for a ship not configured yet.
    pub max: u8,
    /// Pause between two key presses, in milliseconds.
    pub interval_ms: u64,
    /// Each configured ship, by the game's class name.
    pub ships: BTreeMap<String, ShipPower>,
    /// 0 for a file saved before the lower keys had the game's defaults (see `upgrade`).
    #[serde(default)]
    pub version: u8,
}

/// The game's default bindings for "Lower power": Left Alt + the raise key.
const DEFAULT_DOWN_KEYS: [&str; 3] = ["LALT+F5", "LALT+F6", "LALT+F7"];
const SETTINGS_VERSION: u8 = 1;

/// One ship's power layout, set once by the player.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ShipPower {
    /// The name shown in the app.
    pub name: String,
    /// Slots of weapons, thrusters, shields.
    pub max: [u8; 3],
    pub model: Model,
}

/// What the estimate works with: the ship's layout (or the defaults) and the base level.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Scale {
    pub max: [u8; 3],
    pub model: Model,
    pub base: u8,
}

impl Scale {
    pub fn base_levels(&self) -> Levels {
        [0, 1, 2].map(|i| self.base.min(self.max[i]))
    }
}

impl Settings {
    /// The layout of a ship, or the defaults when it isn't configured.
    pub fn scale(&self, ship: Option<&str>) -> Scale {
        match ship.and_then(|id| self.ships.get(id)) {
            Some(p) => Scale { max: p.max, model: p.model, base: self.base },
            None => Scale { max: [self.max; 3], model: self.model, base: self.base },
        }
    }
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            keys: ["F5".into(), "F6".into(), "F7".into()],
            down_keys: DEFAULT_DOWN_KEYS.map(String::from),
            reset_key: "F8".into(),
            model: Model::Triangle,
            base: 1,
            max: 3,
            interval_ms: 120,
            ships: BTreeMap::new(),
            version: SETTINGS_VERSION,
        }
    }
}

impl Settings {
    /// Files from 0.2.32 stored the lower keys empty (no combinations then): give them the game's.
    fn upgrade(mut self) -> Self {
        if self.version < 1 {
            for (key, default) in self.down_keys.iter_mut().zip(DEFAULT_DOWN_KEYS) {
                if key.trim().is_empty() {
                    *key = default.into();
                }
            }
        }
        self.version = SETTINGS_VERSION;
        self
    }
}

pub type Levels = [u8; 3];

/// One raise of system `i`, as the game would do it in this model.
pub fn raise(levels: Levels, i: usize, s: &Scale) -> Levels {
    let mut next = levels;
    if next[i] >= s.max[i] {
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

/// One "lower" of system `i`. In the `triangle` model the point goes to the emptiest other
/// system that has room (the total stays the same); in the `independent` model it is freed.
pub fn lower(levels: Levels, i: usize, s: &Scale) -> Levels {
    let mut next = levels;
    if next[i] == 0 {
        return levels;
    }
    next[i] -= 1;
    if s.model == Model::Triangle {
        if let Some(j) = (0..3).filter(|&j| j != i && next[j] < s.max[j]).min_by_key(|&j| (next[j], j)) {
            next[j] += 1;
        }
    }
    next
}

/// A press to send: a raise or a lower of one system, or a reset.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Press {
    Raise(usize),
    Lower(usize),
    Reset,
}

/// The presses that take system `i` to `level`, from `levels`, and the levels they lead to.
/// Up: raises. Down: the lower key when the game has one bound (`can_lower`), else a reset, then
/// raises.
pub fn plan_level(levels: Levels, i: usize, level: u8, s: &Scale, can_lower: bool) -> Option<(Vec<Press>, Levels)> {
    let level = level.min(s.max[i]);
    if level < levels[i] && can_lower {
        let mut now = levels;
        let mut presses = Vec::new();
        while now[i] > level {
            now = lower(now, i, s);
            presses.push(Press::Lower(i));
        }
        return Some((presses, now));
    }
    let climb = |start: Levels, presses: &mut Vec<Press>| -> Levels {
        let mut now = start;
        // Up: raise the system itself. Down (below the base, triangle only): raise the others.
        for _ in 0..(s.max.iter().map(|&m| m as usize).sum::<usize>() + 3) {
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
    let end = climb(s.base_levels(), &mut presses);
    (end[i] == level).then_some((presses, end))
}

/// A preset: reset, then (when given) everything into one system.
pub fn plan_preset(system: Option<usize>, s: &Scale) -> (Vec<Press>, Levels) {
    let mut levels = s.base_levels();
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

/// The game keeps one power distribution per master mode: switching SCM ↔ NAV brings back the one
/// that mode had.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum Mode {
    #[default]
    Scm,
    Nav,
}

struct State {
    settings: Settings,
    levels: Levels,
    /// False until a reset or a power-on gave a known state.
    synced: bool,
    /// The ship the player flies: class name and name shown.
    ship: Option<(String, String)>,
    /// The current master mode, and the other mode's distribution (None: not known yet).
    mode: Mode,
    other: Option<(Levels, bool)>,
}

impl State {
    fn scale(&self) -> Scale {
        self.settings.scale(self.ship.as_ref().map(|(id, _)| id.as_str()))
    }

    /// Back to the base level in the current mode, the other mode unknown.
    fn restart(&mut self, synced: bool) {
        self.levels = self.scale().base_levels();
        self.synced = synced;
        self.other = None;
    }

    /// The game switched master mode: its distribution for the new mode comes back.
    fn switch(&mut self, mode: Mode) -> bool {
        if mode == self.mode {
            return false;
        }
        let left = (self.levels, self.synced);
        (self.levels, self.synced) = self.other.unwrap_or((self.scale().base_levels(), false));
        self.other = Some(left);
        self.mode = mode;
        true
    }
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
            std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str::<Settings>(&t).ok()).unwrap_or_default().upgrade();
        let levels = settings.scale(None).base_levels();
        let power = Arc::new(Self {
            path,
            nav,
            state: Mutex::new(State { settings, levels, synced: false, ship: None, mode: Mode::Scm, other: None }),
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
        let scale = state.scale();
        let ship = state.ship.as_ref().map(|(id, name)| serde_json::json!({
            "id": id,
            "name": name,
            "configured": state.settings.ships.contains_key(id),
        }));
        let message = serde_json::json!({
            "type": "power",
            "data": {
                "levels": state.levels,
                "synced": state.synced,
                "mode": state.mode,
                "max": scale.max,
                "model": scale.model,
                "ship": ship,
                "settings": state.settings,
            }
        });
        self.status.send_replace(Arc::from(message.to_string()));
    }

    /// The ship was just powered on: every system starts at the base level.
    pub fn powered_on(&self) {
        {
            self.state.lock().unwrap().restart(true);
        }
        self.publish();
    }

    /// The ship's master mode (SCM or NAV), from the telemetry.
    pub fn set_mode(&self, mode: Mode) {
        if self.state.lock().unwrap().switch(mode) {
            self.publish();
        }
    }

    /// The ship the player flies changed (None: out of the pilot seat).
    pub fn set_ship(&self, ship: Option<(String, String)>) {
        {
            let mut state = self.state.lock().unwrap();
            if state.ship.as_ref().map(|s| &s.0) == ship.as_ref().map(|s| &s.0) {
                return;
            }
            state.ship = ship;
            state.restart(false);
        }
        self.publish();
    }

    /// Saves the layout of one ship (from the setup dialog or the settings).
    pub fn save_ship(&self, id: &str, name: &str, max: [u8; 3], model: Model) -> TriggerReply {
        let id = id.trim();
        if id.is_empty() || id.len() > 96 || name.chars().count() > 64 {
            return TriggerReply::new("notAllowed", "Vaisseau inconnu");
        }
        let max = max.map(|m| m.clamp(1, 10));
        self.change(|state| {
            state.settings.ships.insert(id.to_owned(), ShipPower { name: name.trim().to_owned(), max, model });
        })
    }

    pub fn forget_ship(&self, id: &str) -> TriggerReply {
        self.change(|state| {
            state.settings.ships.remove(id);
        })
    }

    /// Applies a change to the settings, restarts the estimate if the current layout changed, saves.
    fn change(&self, edit: impl FnOnce(&mut State)) -> TriggerReply {
        let text = {
            let mut state = self.state.lock().unwrap();
            let before = state.scale();
            edit(&mut state);
            if state.scale() != before {
                state.restart(false);
            }
            serde_json::to_string_pretty(&state.settings).unwrap_or_default()
        };
        self.publish();
        match std::fs::write(&self.path, text) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(e) => TriggerReply::new("error", format!("Impossible d'enregistrer {} : {e}", self.path.display())),
        }
    }

    async fn send(self: &Arc<Self>, presses: Vec<Press>, levels: Levels) -> TriggerReply {
        if presses.is_empty() {
            return TriggerReply::new("ok", "");
        }
        let (steps, reset) = {
            let state = self.state.lock().unwrap();
            let s = &state.settings;
            let key = |name: &str| chord_step(name).ok_or_else(|| format!("Touche inconnue : « {name} »"));
            let mut steps = Vec::new();
            for (n, press) in presses.iter().enumerate() {
                if n > 0 {
                    steps.push(Step::Wait(s.interval_ms.clamp(40, 1000)));
                }
                let vk = match press {
                    Press::Raise(i) => key(&s.keys[*i]),
                    Press::Lower(i) => key(&s.down_keys[*i]),
                    Press::Reset => key(&s.reset_key),
                };
                match vk {
                    Ok(step) => steps.push(step),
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
            let next = raise(state.levels, i, &state.scale());
            // Pressed anyway when the estimate says it's full: the game decides.
            (vec![Press::Raise(i)], next)
        };
        self.send(presses, levels).await
    }

    /// One point less: the game's lower key, or a reset and raises without one.
    pub async fn lower(self: &Arc<Self>, system: &str) -> TriggerReply {
        let Some(i) = system_index(system) else { return TriggerReply::new("notAllowed", "Système inconnu") };
        let planned = {
            let state = self.state.lock().unwrap();
            let scale = state.scale();
            if !state.settings.down_keys[i].trim().is_empty() {
                // Pressed anyway when the estimate says it's empty: the game decides.
                Some((vec![Press::Lower(i)], lower(state.levels, i, &scale)))
            } else if state.levels[i] == 0 {
                None
            } else {
                plan_level(state.levels, i, state.levels[i] - 1, &scale, false)
            }
        };
        match planned {
            Some((presses, levels)) => self.send(presses, levels).await,
            None => TriggerReply::new("notAllowed", "Ce niveau n'est pas atteignable : renseigne la touche « diminuer » dans les réglages"),
        }
    }

    pub async fn reset(self: &Arc<Self>) -> TriggerReply {
        let levels = {
            let state = self.state.lock().unwrap();
            state.scale().base_levels()
        };
        self.send(vec![Press::Reset], levels).await
    }

    pub async fn set_level(self: &Arc<Self>, system: &str, level: u8) -> TriggerReply {
        let Some(i) = system_index(system) else { return TriggerReply::new("notAllowed", "Système inconnu") };
        let planned = {
            let state = self.state.lock().unwrap();
            let can_lower = !state.settings.down_keys[i].trim().is_empty();
            plan_level(state.levels, i, level, &state.scale(), can_lower)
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
            plan_preset(i, &state.scale())
        };
        self.send(presses, levels).await
    }

    /// Saves the keys and defaults from the settings page. The ships are kept as they are (they
    /// change through `save_ship` and `forget_ship`).
    pub fn save_settings(&self, settings: Settings) -> TriggerReply {
        for key in settings.keys.iter().chain([&settings.reset_key]) {
            if chord(key).is_none() {
                return TriggerReply::new("notAllowed", format!("Touche inconnue : « {key} » (ex. F5, LALT+F5)"));
            }
        }
        for key in &settings.down_keys {
            if !key.trim().is_empty() && chord(key).is_none() {
                return TriggerReply::new("notAllowed", format!("Touche inconnue : « {key} » (ex. F5, ou vide)"));
            }
        }
        let mut settings = settings;
        for key in settings.keys.iter_mut().chain(settings.down_keys.iter_mut()).chain([&mut settings.reset_key]) {
            *key = if key.trim().is_empty() { String::new() } else { normalize_chord(key) };
        }
        settings.max = settings.max.clamp(1, 10);
        settings.base = settings.base.min(10);
        settings.interval_ms = settings.interval_ms.clamp(40, 1000);
        self.change(|state| {
            settings.ships = std::mem::take(&mut state.settings.ships);
            settings.version = SETTINGS_VERSION;
            state.settings = settings;
        })
    }
}

/// The ship at the player's controls in a snapshot message: class name (or name) and name.
/// The game sends the vehicle only while the player sits at its controls.
pub fn piloted_ship(snapshot: &str) -> Option<(String, String)> {
    let value: serde_json::Value = serde_json::from_str(snapshot).ok()?;
    // The hub's message wraps the snapshot in {"type":"snapshot","data":...}.
    let vehicle = value.get("data").unwrap_or(&value).get("vehicle")?;
    let name = vehicle.get("name")?.as_str()?.trim().to_owned();
    let class = vehicle.get("className").and_then(|c| c.as_str()).unwrap_or_default().trim().to_owned();
    let id = if class.is_empty() { name.clone() } else { class };
    (!id.is_empty()).then_some((id, name))
}

/// The piloted ship's master mode in a snapshot message (None: no vehicle, or a mode without its
/// own distribution, such as stealth or unknown).
pub fn master_mode(snapshot: &str) -> Option<Mode> {
    let value: serde_json::Value = serde_json::from_str(snapshot).ok()?;
    let vehicle = value.get("data").unwrap_or(&value).get("vehicle")?;
    match vehicle.get("masterMode")?.as_str()? {
        "scm" => Some(Mode::Scm),
        "navigation" => Some(Mode::Nav),
        _ => None,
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

    fn tri() -> Scale {
        Settings::default().scale(None)
    }

    fn ind() -> Scale {
        Scale { model: Model::Independent, ..tri() }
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
    fn each_system_has_its_slots() {
        let s = Scale { max: [4, 3, 2], model: Model::Independent, base: 1 };
        assert_eq!(raise([3, 1, 1], 0, &s), [4, 1, 1]);
        assert_eq!(raise([4, 1, 2], 2, &s), [4, 1, 2], "shields full at 2");
        assert_eq!(Scale { base: 3, ..s }.base_levels(), [3, 3, 2]);
    }

    #[test]
    fn lowers() {
        assert_eq!(lower([1, 1, 1], 1, &ind()), [1, 0, 1]);
        assert_eq!(lower([1, 0, 1], 1, &ind()), [1, 0, 1], "already empty");
        // Triangle: the point goes to the emptiest other system.
        assert_eq!(lower([3, 0, 0], 0, &tri()), [2, 1, 0]);
        // With a lower key: presses of it only.
        let (p, end) = plan_level([3, 0, 0], 0, 1, &ind(), true).unwrap();
        assert_eq!(p, vec![Press::Lower(0), Press::Lower(0)]);
        assert_eq!(end, [1, 0, 0]);
    }

    #[test]
    fn plans_levels() {
        let s = tri();
        // Up from the current state: raises only.
        let (p, end) = plan_level([1, 1, 1], 0, 3, &s, false).unwrap();
        assert_eq!(p, vec![Press::Raise(0), Press::Raise(0)]);
        assert_eq!(end, [3, 0, 0]);
        // Down without a lower key: reset, then the others take the points.
        let (p, end) = plan_level([3, 0, 0], 0, 0, &s, false).unwrap();
        assert_eq!(p[0], Press::Reset);
        assert_eq!(end[0], 0);
        // Independent: below the base is out of reach without a lower key.
        assert!(plan_level([1, 1, 1], 1, 0, &ind(), false).is_none());
        let (p, end) = plan_level([1, 3, 1], 1, 2, &ind(), false).unwrap();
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
    fn each_mode_keeps_its_distribution() {
        let mut state = State {
            settings: Settings::default(),
            levels: [3, 0, 0],
            synced: true,
            ship: None,
            mode: Mode::Scm,
            other: None,
        };
        assert!(!state.switch(Mode::Scm));
        assert!(state.switch(Mode::Nav));
        assert_eq!((state.levels, state.synced), ([1, 1, 1], false), "NAV not known yet");
        state.levels = [0, 3, 0];
        state.synced = true;
        assert!(state.switch(Mode::Scm));
        assert_eq!((state.levels, state.synced), ([3, 0, 0], true), "SCM comes back");
        assert!(state.switch(Mode::Nav));
        assert_eq!(state.levels, [0, 3, 0], "and NAV too");
        state.restart(true);
        assert!(state.switch(Mode::Scm));
        assert!(!state.synced, "after a restart the other mode is unknown");
        let snapshot = r#"{"type":"snapshot","data":{"vehicle":{"name":"Gladius","masterMode":"navigation"}}}"#;
        assert_eq!(master_mode(snapshot), Some(Mode::Nav));
        assert_eq!(master_mode(r#"{"data":{"vehicle":{"masterMode":"stealth"}}}"#), None);
    }

    #[test]
    fn old_files_get_the_games_lower_keys() {
        let old: Settings = serde_json::from_str(r#"{"keys":["F5","F6","F7"],"downKeys":["","","F9"]}"#).unwrap();
        assert_eq!(old.version, 0);
        let new = old.upgrade();
        assert_eq!(new.down_keys, ["LALT+F5", "LALT+F6", "F9"].map(String::from));
        // Once saved with the new version, an empty key stays empty (the player cleared it).
        let mut cleared = new.clone();
        cleared.down_keys[0].clear();
        let again: Settings = serde_json::from_str(&serde_json::to_string(&cleared).unwrap()).unwrap();
        assert_eq!(again.upgrade().down_keys[0], "");
        assert!(chord_step(&Settings::default().down_keys[1]).is_some());
    }

    #[test]
    fn ships_keep_their_layout() {
        let dir = std::env::temp_dir().join(format!("staros-power-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join(POWER_FILE);
        let nav = Nav::load(dir.join("nav.json"), crate::nav::Driver::Simulated);
        let power = Power::load(path.clone(), nav);
        power.set_ship(Some(("ANVL_Asgard".into(), "Anvil Asgard".into())));
        assert!(power.subscribe().borrow().contains(r#""configured":false"#));
        assert_eq!(power.save_ship("ANVL_Asgard", "Anvil Asgard", [4, 3, 2], Model::Independent).outcome, "ok");
        let text = power.subscribe().borrow().to_string();
        assert!(text.contains(r#""configured":true"#) && text.contains(r#""max":[4,3,2]"#), "{text}");
        // The settings page doesn't touch the ships.
        assert_eq!(power.save_settings(Settings { max: 5, ..Settings::default() }).outcome, "ok");
        let saved: Settings = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(saved.ships["ANVL_Asgard"].max, [4, 3, 2]);
        assert_eq!(saved.max, 5);
        power.set_ship(Some(("AEGS_Gladius".into(), "Aegis Gladius".into())));
        assert!(power.subscribe().borrow().contains(r#""max":[5,5,5]"#));
        assert_eq!(power.forget_ship("ANVL_Asgard").outcome, "ok");
        std::fs::remove_dir_all(dir).ok();
    }

    #[test]
    fn finds_the_piloted_ship() {
        let ship = piloted_ship(r#"{"vehicle":{"name":"Anvil Asgard","className":"ANVL_Asgard"}}"#);
        assert_eq!(ship, Some(("ANVL_Asgard".into(), "Anvil Asgard".into())));
        assert_eq!(piloted_ship(r#"{"vehicle":null,"pilot":{}}"#), None);
        let wrapped = r#"{"type":"snapshot","data":{"vehicle":{"name":"Anvil Asgard","className":"ANVL_Asgard"}}}"#;
        assert_eq!(piloted_ship(wrapped).unwrap().0, "ANVL_Asgard");
        assert_eq!(piloted_ship(r#"{"vehicle":{"name":"Gladius","className":""}}"#), Some(("Gladius".into(), "Gladius".into())));
    }

    #[test]
    fn reads_powerplants() {
        assert_eq!(powerplants(r#"{"power":{"powerplants":true,"weapons":false}}"#), Some(true));
        assert_eq!(powerplants(r#"{"power":{"powerplants":false}}"#), Some(false));
        assert_eq!(powerplants(r#"{"vehicle":null}"#), None);
    }
}
