//! Destination shortcuts: one tap on the iPad plots a Star Map route on the PC.
//!
//! CIG's telemetry SDK has no command to set a route (game actions take no argument), so the
//! bridge replays the inputs the player would make: open the Star Map, search the destination,
//! pick the first result, press the Set Route key (R). The two click positions are taught once by
//! the player (calibration), as fractions of the game window, so they survive a window move or
//! resize.
//!
//! Inputs only go to Star Citizen while it is the foreground window: the macro stops as soon as
//! another window takes the focus. It runs only when the player taps a shortcut.
//!
//! Cancelling the route works the same way: open the Star Map, click the game's own button (a third
//! position taught by the player, only needed for this), close the map.
//!
//! The same inputs give the view reset button: the game offers no action for it, so the bridge
//! presses the player's shortcut (F4 + numpad * by default), once per tap. So does the call to the
//! hangar (left Alt + N by default), which asks the control tower to land or take off.
//!
//! The player can also add their own shortcuts (a name and keys): each is a tile that presses its keys
//! once per tap, short or held a second. Keyboard only, so never the mouse buttons.
//!
//! The emergency heal is the one sequence with a click outside the Star Map: key 4 (the medpen), left click
//! (use it), key 1 (back to the weapon), once per tap. The click stays where the mouse is: moving it would turn
//! the player's view.
//!
//! The lists and the settings are kept in `staros-nav.json` next to the executable.

use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

use crate::hub::TriggerReply;

pub const NAV_FILE: &str = "staros-nav.json";
const MAX_DESTINATIONS: usize = 48;
const MAX_NAME: usize = 48;
const MAX_QUERY: usize = 64;
const MAX_SHORTCUTS: usize = 24;
/// How long a « long » shortcut holds its key: the game's holds need a little under a second.
const LONG_PRESS_MS: u64 = 1000;
/// Star Citizen's default view reset: hold F4, tap numpad *.
pub const DEFAULT_VIEW_KEY: &str = "F4+*";
/// The game's own shortcut that asks to land or take off: the hangar opens.
pub const DEFAULT_HANGAR_KEY: &str = "LALT+N";

// MARK: - Stored data

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Destination {
    pub id: String,
    /// Label on the button.
    pub name: String,
    /// Text typed in the Star Map search; empty = the name.
    #[serde(default)]
    pub query: String,
    /// The Star Map catalog entry this favorite points to (see catalog.rs), if any.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub node: String,
    /// A favorite folder (system, planet, moon...): opens it in the explorer instead of plotting.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub folder: bool,
    /// Size of its tile, one of layout::SIZES; none: it fits in with the others.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub size: Option<String>,
}

impl Destination {
    pub fn search_text(&self) -> &str {
        if self.query.trim().is_empty() { self.name.trim() } else { self.query.trim() }
    }
}

/// A shortcut the player added: a tile of the app that presses these keys.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Shortcut {
    /// Also the id of its tile (see layout.rs); chosen by the web app.
    pub id: String,
    pub name: String,
    /// Keys joined by "+", as in the other settings ("LALT+F5").
    pub key: String,
    /// Held for a second instead of tapped.
    #[serde(default)]
    pub long: bool,
}

/// A point in the game window, as fractions of its client area (0..1).
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
pub struct Point {
    pub x: f64,
    pub y: f64,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Points {
    /// The Star Map's search field.
    pub search: Option<Point>,
    /// The first search result.
    pub result: Option<Point>,
    /// The button that cancels the route, as the map shows it when it opens.
    pub cancel: Option<Point>,
}

/// How long the emergency heal waits between its steps: the animations are longer for some items, or on a slow PC.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum HealSpeed {
    Fast,
    #[default]
    Medium,
    Slow,
}

impl HealSpeed {
    /// Time to take the medpen in hand, then to use it (ms).
    fn waits(self) -> (u64, u64) {
        match self {
            HealSpeed::Fast => (600, 1200),
            HealSpeed::Medium => (1000, 2000),
            HealSpeed::Slow => (1600, 3200),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct MacroSettings {
    /// Key bound to the Star Map in the game (F2 by default).
    pub open_key: String,
    /// Key that sets the route to the selected place in the Star Map (R by default).
    pub route_key: String,
    /// Press the key again at the end to close the Star Map.
    pub close_after: bool,
    /// Multiplies every wait: raise it if the game is slow to open the map or show results.
    pub slowness: f64,
    /// The game window's title starts with this.
    pub window_title: String,
    /// Shortcut that resets the camera, keys joined by "+" (held in order, the last one tapped).
    pub view_key: String,
    /// Shortcut that asks to land or take off.
    pub hangar_key: String,
    pub heal_speed: HealSpeed,
    pub points: Points,
}

impl Default for MacroSettings {
    fn default() -> Self {
        Self {
            open_key: "F2".into(),
            route_key: "R".into(),
            close_after: true,
            slowness: 1.0,
            window_title: "Star Citizen".into(),
            view_key: DEFAULT_VIEW_KEY.into(),
            hangar_key: DEFAULT_HANGAR_KEY.into(),
            heal_speed: HealSpeed::default(),
            points: Points::default(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct NavFile {
    pub destinations: Vec<Destination>,
    pub shortcuts: Vec<Shortcut>,
    #[serde(rename = "macro")]
    pub settings: MacroSettings,
}

impl Default for NavFile {
    fn default() -> Self {
        // A few common Stanton stops to start with; the player edits the list on the iPad.
        let starters = [
            ("Everus Harbor", ""),
            ("Port Tressler", ""),
            ("Seraphim Station", ""),
            ("Baijini Point", ""),
            ("Area18", ""),
            ("Lorville", ""),
            ("New Babbage", ""),
            ("Orison", ""),
        ];
        Self {
            destinations: starters
                .iter()
                .enumerate()
                .map(|(i, (name, query))| Destination {
                    id: format!("d{}", i + 1),
                    name: (*name).into(),
                    query: (*query).into(),
                    node: String::new(),
                    folder: false,
                    size: None,
                })
                .collect(),
            shortcuts: Vec::new(),
            settings: MacroSettings::default(),
        }
    }
}

// MARK: - Validation of what the web app sends

#[derive(Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct DestinationIn {
    #[serde(default)]
    pub id: Option<String>,
    pub name: String,
    #[serde(default)]
    pub query: String,
    #[serde(default)]
    pub node: String,
    #[serde(default)]
    pub folder: bool,
    #[serde(default)]
    pub size: Option<String>,
}

/// A catalog id: kind letters then digits (s68, st1, i40).
pub fn is_node_id(id: &str) -> bool {
    let digits = id.trim_start_matches(|c: char| c.is_ascii_lowercase());
    id.len() <= 16 && digits.len() < id.len() && !digits.is_empty() && digits.bytes().all(|b| b.is_ascii_digit())
}

fn clean(text: &str, max: usize) -> Result<String, String> {
    let text = text.trim();
    if text.chars().count() > max {
        return Err(format!("Texte trop long ({max} caractères max.)"));
    }
    if text.chars().any(char::is_control) {
        return Err("Caractère non autorisé".into());
    }
    Ok(text.to_owned())
}

fn is_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 24 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

/// Checks the list from the web app and gives an id to new entries.
pub fn validate(list: Vec<DestinationIn>) -> Result<Vec<Destination>, String> {
    if list.len() > MAX_DESTINATIONS {
        return Err(format!("{MAX_DESTINATIONS} destinations au maximum"));
    }
    // Existing entries keep their id (the first one wins a duplicate); new ones get a free one.
    let mut taken = std::collections::HashSet::new();
    let kept: Vec<Option<String>> = list
        .iter()
        .map(|item| item.id.clone().filter(|id| is_id(id) && taken.insert(id.clone())))
        .collect();
    let mut next = 1;
    let mut out = Vec::with_capacity(list.len());
    for (item, id) in list.into_iter().zip(kept) {
        let name = clean(&item.name, MAX_NAME)?;
        if name.is_empty() {
            return Err("Une destination n'a pas de nom".into());
        }
        let query = clean(&item.query, MAX_QUERY)?;
        let node = item.node.trim().to_owned();
        if !node.is_empty() && !is_node_id(&node) {
            return Err("Lieu du catalogue invalide".into());
        }
        if item.folder && node.is_empty() {
            return Err("Un dossier favori doit venir du catalogue".into());
        }
        if item.size.as_deref().is_some_and(|s| !crate::layout::SIZES.contains(&s)) {
            return Err("Taille de tuile inconnue".into());
        }
        let id = id.unwrap_or_else(|| loop {
            let candidate = format!("d{next}");
            next += 1;
            if taken.insert(candidate.clone()) {
                break candidate;
            }
        });
        out.push(Destination { id, name, query, node, folder: item.folder, size: item.size });
    }
    Ok(out)
}

/// Checks the player's shortcuts from the web app.
pub fn validate_shortcuts(list: Vec<Shortcut>) -> Result<Vec<Shortcut>, String> {
    if list.len() > MAX_SHORTCUTS {
        return Err(format!("{MAX_SHORTCUTS} raccourcis au maximum"));
    }
    let mut taken = std::collections::HashSet::new();
    list.into_iter()
        .map(|item| {
            if !is_id(&item.id) || !taken.insert(item.id.clone()) {
                return Err("Identifiant de raccourci invalide".to_owned());
            }
            let name = clean(&item.name, MAX_NAME)?;
            if name.is_empty() {
                return Err("Donne un nom au raccourci".into());
            }
            let keys = chord(&item.key).ok_or_else(|| format!("Raccourci inconnu : « {} »", item.key))?;
            if leaves_the_game(&keys) {
                return Err(format!("« {} » est réservé à Windows : il fermerait ou quitterait le jeu", item.key));
            }
            Ok(Shortcut { name, key: normalize_chord(&item.key), ..item })
        })
        .collect()
}

// MARK: - Keys

/// Added to a character to stand for the key that bears it ("," or "ù"): which key that is depends on
/// the game's keyboard layout, known only when pressing.
pub(crate) const CHARACTER: u16 = 0x1000;
/// The numpad's Enter: same virtual key as the main one, told apart by the "extended" flag.
pub(crate) const NUM_ENTER: u16 = 0x010D;

/// A Windows virtual-key code for a key name such as "F2", "M" or "5".
pub fn virtual_key(name: &str) -> Option<u16> {
    let name = name.trim().to_ascii_uppercase();
    if let Some(n) = name.strip_prefix('F').and_then(|n| n.parse::<u16>().ok()) {
        return (1..=24).contains(&n).then_some(0x70 + n - 1);
    }
    match name.as_str() {
        "TAB" => Some(0x09),
        "ENTER" => Some(0x0D),
        "ESC" | "ESCAPE" => Some(0x1B),
        "SPACE" => Some(0x20),
        "BACKSPACE" => Some(0x08),
        "PGUP" => Some(0x21),
        "PGDN" => Some(0x22),
        "END" => Some(0x23),
        "HOME" => Some(0x24),
        "LEFT" => Some(0x25),
        "UP" => Some(0x26),
        "RIGHT" => Some(0x27),
        "DOWN" => Some(0x28),
        "INS" => Some(0x2D),
        "DEL" => Some(0x2E),
        // Modifiers, left and right ("ALT" alone is the left one, as in the game's "Alt Gauche").
        "LALT" | "ALT" => Some(0xA4),
        "RALT" | "ALTGR" => Some(0xA5),
        "LCTRL" | "CTRL" => Some(0xA2),
        "RCTRL" => Some(0xA3),
        "LSHIFT" | "SHIFT" => Some(0xA0),
        "RSHIFT" => Some(0xA1),
        // Numpad keys. "*" alone is the numpad's: the main keyboard has none on most layouts.
        "*" | "NUM*" | "MULTIPLY" => Some(0x6A),
        "NUMPLUS" => Some(0x6B), // "+" separates the keys
        "NUMENTER" => Some(NUM_ENTER),
        "NUM-" | "SUBTRACT" => Some(0x6D),
        "NUM." | "DECIMAL" => Some(0x6E),
        "NUM/" | "DIVIDE" => Some(0x6F),
        _ if name.len() == 4 && name.starts_with("NUM") && name.as_bytes()[3].is_ascii_digit() => {
            Some(0x60 + u16::from(name.as_bytes()[3] - b'0'))
        }
        _ => {
            let mut chars = name.chars();
            match (chars.next(), chars.next()) {
                (Some(c), None) if c.is_ascii_alphanumeric() => Some(c as u16),
                (Some(c), None) if !c.is_control() && !c.is_whitespace() && (c as u32) < u32::from(CHARACTER) => {
                    Some(CHARACTER + c as u16)
                }
                _ => None,
            }
        }
    }
}

/// Whether a virtual key is a modifier (Alt, Ctrl, Shift), held while the other key is tapped.
pub fn is_modifier(vk: u16) -> bool {
    (0xA0..=0xA5).contains(&vk)
}

/// The keys of a shortcut such as "F4+*" or "LALT+F5": up to 3 keys joined by "+", modifiers first
/// (the game shows "F5 + Alt Gauche": the order typed doesn't matter), and at least one key that
/// isn't a modifier, tapped last.
pub fn chord(name: &str) -> Option<Vec<u16>> {
    let keys: Vec<u16> = name.split('+').map(virtual_key).collect::<Option<_>>()?;
    if !(1..=3).contains(&keys.len()) || keys.iter().all(|&k| is_modifier(k)) {
        return None;
    }
    let mut seen = Vec::new();
    for k in &keys {
        if seen.contains(k) {
            return None;
        }
        seen.push(*k);
    }
    let (mut mods, rest): (Vec<u16>, Vec<u16>) = keys.into_iter().partition(|&k| is_modifier(k));
    mods.extend(rest);
    Some(mods)
}

/// Whether Windows takes these keys for itself and closes or leaves the game: Alt+F4, Alt+Tab, Ctrl+Esc…
fn leaves_the_game(keys: &[u16]) -> bool {
    let has = |list: &[u16]| keys.iter().any(|k| list.contains(k));
    (has(&[0xA4, 0xA5]) && has(&[0x73, 0x09, 0x1B, 0x20])) || (has(&[0xA2, 0xA3]) && has(&[0x1B]))
}

/// The step that presses a shortcut, or None if it isn't one.
pub fn chord_step(name: &str) -> Option<Step> {
    chord(name).map(Step::Chord)
}

/// A shortcut as stored and shown: upper case, no spaces, modifiers first under one name each.
pub fn normalize_chord(name: &str) -> String {
    let canonical = |k: &str| match k {
        "ALT" => "LALT".to_owned(),
        "ALTGR" => "RALT".to_owned(),
        "CTRL" => "LCTRL".to_owned(),
        "SHIFT" => "LSHIFT".to_owned(),
        "ESCAPE" => "ESC".to_owned(),
        "MULTIPLY" | "NUM*" => "*".to_owned(),
        other => other.to_owned(),
    };
    let keys: Vec<String> = name.split('+').map(|k| canonical(&k.trim().to_ascii_uppercase())).collect();
    let (mut mods, rest): (Vec<String>, Vec<String>) =
        keys.into_iter().partition(|k| virtual_key(k).is_some_and(is_modifier));
    mods.extend(rest);
    mods.join("+")
}

// MARK: - The macro

#[derive(Clone, Debug, PartialEq)]
pub enum Step {
    /// Holds every key but the last, taps the last, then lets go (F4 + *).
    Chord(Vec<u16>),
    /// The same, the last key held this long (ms).
    Hold(Vec<u16>, u64),
    Click(Point),
    /// Left click without moving the mouse.
    ClickHere,
    /// Ctrl+A, so the new search replaces any old text.
    SelectAll,
    Type(String),
    Wait(u64),
}

/// The inputs for one route, or why it can't run yet.
pub fn plan(settings: &MacroSettings, query: &str) -> Result<Vec<Step>, String> {
    let key = chord_step(&settings.open_key)
        .ok_or_else(|| format!("Touche Star Map inconnue : « {} »", settings.open_key))?;
    let route = chord_step(&settings.route_key)
        .ok_or_else(|| format!("Touche itinéraire inconnue : « {} »", settings.route_key))?;
    let (Some(search), Some(result)) = (settings.points.search, settings.points.result) else {
        return Err("Configure d'abord la macro (bouton « Configurer » de la page Carte)".into());
    };
    let slow = settings.slowness.clamp(0.5, 4.0);
    let wait = |ms: f64| Step::Wait((ms * slow).round() as u64);
    let mut steps = vec![
        key.clone(),
        wait(1500.0),
        Step::Click(search),
        wait(250.0),
        Step::SelectAll,
        Step::Wait(80),
        Step::Type(query.to_owned()),
        wait(1000.0),
        Step::Click(result),
        wait(1300.0),
        route,
    ];
    if settings.close_after {
        steps.extend([wait(600.0), key]);
    }
    Ok(steps)
}

/// The inputs that cancel the route, or why they can't be sent yet.
pub fn plan_cancel(settings: &MacroSettings) -> Result<Vec<Step>, String> {
    let key = chord_step(&settings.open_key)
        .ok_or_else(|| format!("Touche Star Map inconnue : « {} »", settings.open_key))?;
    let cancel = settings.points.cancel.ok_or("Configure d'abord le bouton « annuler la route » (assistant de navigation, étape 3)")?;
    let slow = settings.slowness.clamp(0.5, 4.0);
    let wait = |ms: f64| Step::Wait((ms * slow).round() as u64);
    let mut steps = vec![key.clone(), wait(1500.0), Step::Click(cancel)];
    if settings.close_after {
        steps.extend([wait(600.0), key]);
    }
    Ok(steps)
}

/// The emergency heal: medpen in hand (4), use it (left click), weapon back in hand (1).
pub fn plan_heal(speed: HealSpeed) -> Vec<Step> {
    let (take, inject) = speed.waits();
    let key = |c: u8| Step::Chord(vec![u16::from(c)]);
    vec![key(b'4'), Step::Wait(take), Step::ClickHere, Step::Wait(inject), key(b'1')]
}

/// Where the inputs go.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Driver {
    /// The real game, through Windows' input functions.
    System,
    /// `--demo`: nothing is sent, the steps are only timed and logged.
    Simulated,
}

impl Driver {
    pub fn for_mode(demo: bool) -> Self {
        if demo { Driver::Simulated } else { Driver::System }
    }

    fn label(self) -> &'static str {
        match self {
            Driver::Simulated => "demo",
            Driver::System if cfg!(windows) => "windows",
            Driver::System => "unavailable",
        }
    }

    fn run(self, steps: &[Step], window_title: &str) -> Result<(), String> {
        match self {
            Driver::Simulated => {
                for step in steps {
                    match step {
                        Step::Wait(ms) => std::thread::sleep(Duration::from_millis(*ms)),
                        other => tracing::info!(?other, "macro (démo)"),
                    }
                }
                Ok(())
            }
            Driver::System => system::run(steps, window_title),
        }
    }

    fn capture(self, window_title: &str) -> Result<Point, String> {
        match self {
            // Somewhere plausible, so the demo can be calibrated too.
            Driver::Simulated => Ok(Point { x: 0.5, y: 0.5 }),
            Driver::System => system::capture(window_title),
        }
    }
}

// MARK: - Shared state

pub struct Nav {
    path: PathBuf,
    data: Mutex<NavFile>,
    driver: Driver,
    running: AtomicBool,
    /// The emergency heal running now: the web app's soldier plays it.
    healing: Mutex<Option<HealSpeed>>,
    state: watch::Sender<Arc<str>>,
    /// The last destination the macro was run for (read by the demo).
    route: watch::Sender<Option<String>>,
    /// The route sent and not known to be over: the web app offers to cancel it.
    active: Mutex<Option<String>>,
    afk: Mutex<Afk>,
}

/// Anti-AFK: opens and closes the mobiGlas (the Star Map key) now and then, until `until` (Unix ms).
#[derive(Default, Clone)]
struct Afk {
    until: Option<u64>,
    last: Option<u64>,
    error: Option<String>,
}

/// Time between two anti-AFK presses.
const AFK_EVERY_MS: u64 = 120_000;

fn now_ms() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

impl Nav {
    /// Loads the file next to the settings, or starts with a few destinations.
    pub fn load(path: PathBuf, driver: Driver) -> Arc<Self> {
        let data = match std::fs::read_to_string(&path) {
            Ok(text) => serde_json::from_str(&text).unwrap_or_else(|error| {
                tracing::warn!(%error, "{} invalide, liste par défaut", path.display());
                NavFile::default()
            }),
            Err(_) => NavFile::default(),
        };
        let nav = Arc::new(Self {
            path,
            data: Mutex::new(data),
            driver,
            running: AtomicBool::new(false),
            healing: Mutex::new(None),
            state: watch::channel(Arc::from("")).0,
            route: watch::channel(None).0,
            active: Mutex::new(None),
            afk: Mutex::new(Afk::default()),
        });
        nav.publish();
        nav
    }

    /// The `{"type":"nav",...}` message, updated on every change.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.state.subscribe()
    }

    /// The favorites and the player's shortcuts, for the voice commands.
    pub fn lists(&self) -> (Vec<Destination>, Vec<Shortcut>) {
        let data = self.data.lock().unwrap();
        (data.destinations.clone(), data.shortcuts.clone())
    }

    pub fn route(&self) -> watch::Receiver<Option<String>> {
        self.route.subscribe()
    }

    fn publish(&self) {
        let data = self.data.lock().unwrap().clone();
        let p = &data.settings.points;
        let afk = self.afk.lock().unwrap().clone();
        let healing = *self.healing.lock().unwrap();
        let message = serde_json::json!({
            "type": "nav",
            "data": {
                "destinations": data.destinations,
                "shortcuts": data.shortcuts,
                "settings": {
                    "openKey": data.settings.open_key,
                    "routeKey": data.settings.route_key,
                    "viewKey": data.settings.view_key,
                    "hangarKey": data.settings.hangar_key,
                    "healSpeed": data.settings.heal_speed,
                    "closeAfter": data.settings.close_after,
                    "slowness": data.settings.slowness,
                },
                "calibrated": { "search": p.search.is_some(), "result": p.result.is_some(), "cancel": p.cancel.is_some() },
                "route": self.active.lock().unwrap().clone(),
                "driver": self.driver.label(),
                "healing": healing.map(|s| serde_json::json!({ "take": s.waits().0, "inject": s.waits().1 })),
                "running": self.running.load(Ordering::SeqCst),
                "afk": { "until": afk.until, "last": afk.last, "error": afk.error, "everyMs": AFK_EVERY_MS },
            }
        });
        self.state.send_replace(Arc::from(message.to_string()));
    }

    fn change(&self, edit: impl FnOnce(&mut NavFile)) -> Result<(), String> {
        let snapshot = {
            let mut data = self.data.lock().unwrap();
            edit(&mut data);
            data.clone()
        };
        let text = serde_json::to_string_pretty(&snapshot).map_err(|e| e.to_string())?;
        let saved = std::fs::write(&self.path, text)
            .map_err(|e| format!("Impossible d'enregistrer {} : {e}", self.path.display()));
        self.publish();
        saved
    }

    pub fn save_destinations(&self, list: Vec<DestinationIn>) -> TriggerReply {
        match validate(list).and_then(|list| self.change(|d| d.destinations = list)) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(message) => TriggerReply::new("notAllowed", message),
        }
    }

    pub fn save_shortcuts(&self, list: Vec<Shortcut>) -> TriggerReply {
        match validate_shortcuts(list).and_then(|list| self.change(|d| d.shortcuts = list)) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(message) => TriggerReply::new("notAllowed", message),
        }
    }

    pub fn save_settings(
        &self,
        open_key: String,
        route_key: String,
        close_after: bool,
        slowness: f64,
        view_key: Option<String>,
        hangar_key: Option<String>,
    ) -> TriggerReply {
        for key in [&open_key, &route_key] {
            if chord(key).is_none() {
                return TriggerReply::new("notAllowed", format!("Touche inconnue : « {key} » (ex. F2, R, LALT+F2)"));
            }
        }
        for key in [&view_key, &hangar_key].into_iter().flatten() {
            if chord(key).is_none() {
                return TriggerReply::new("notAllowed", format!("Raccourci inconnu : « {key} » (ex. F4+*)"));
            }
        }
        if !slowness.is_finite() {
            return TriggerReply::new("notAllowed", "Vitesse invalide");
        }
        let result = self.change(|d| {
            d.settings.open_key = normalize_chord(&open_key);
            d.settings.route_key = normalize_chord(&route_key);
            d.settings.close_after = close_after;
            d.settings.slowness = slowness.clamp(0.5, 4.0);
            if let Some(key) = &view_key {
                d.settings.view_key = normalize_chord(key);
            }
            if let Some(key) = &hangar_key {
                d.settings.hangar_key = normalize_chord(key);
            }
        });
        match result {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(message) => TriggerReply::new("error", message),
        }
    }

    /// Records the mouse position in the game window for one step of the macro.
    pub async fn calibrate(self: &Arc<Self>, point: &str) -> TriggerReply {
        if !matches!(point, "search" | "result" | "cancel") {
            return TriggerReply::new("notAllowed", "Point inconnu");
        }
        let title = self.data.lock().unwrap().settings.window_title.clone();
        let driver = self.driver;
        let captured = tokio::task::spawn_blocking(move || driver.capture(&title))
            .await
            .unwrap_or_else(|e| Err(e.to_string()));
        let point_name = point.to_owned();
        match captured.and_then(|p| {
            self.change(|d| {
                let slot = match point_name.as_str() {
                    "search" => &mut d.settings.points.search,
                    "cancel" => &mut d.settings.points.cancel,
                    _ => &mut d.settings.points.result,
                };
                *slot = Some(p);
            })
            .map(|()| p)
        }) {
            Ok(p) => {
                tracing::info!(point, x = p.x, y = p.y, "macro calibrée");
                TriggerReply::new("ok", format!("Position enregistrée ({:.0} %, {:.0} %)", p.x * 100.0, p.y * 100.0))
            }
            Err(message) => TriggerReply::new("failed", message),
        }
    }

    /// Presses game keys (power distribution…), with the same one-macro-at-a-time rule and
    /// foreground check as the Star Map macro.
    pub async fn press_keys(self: &Arc<Self>, steps: Vec<Step>) -> Result<(), String> {
        self.run_macro(steps, None).await
    }

    async fn run_macro(self: &Arc<Self>, steps: Vec<Step>, healing: Option<HealSpeed>) -> Result<(), String> {
        let title = self.data.lock().unwrap().settings.window_title.clone();
        if self.running.swap(true, Ordering::SeqCst) {
            return Err("Une macro est déjà en cours".into());
        }
        *self.healing.lock().unwrap() = healing;
        self.publish();
        let driver = self.driver;
        let result = tokio::task::spawn_blocking(move || driver.run(&steps, &title))
            .await
            .unwrap_or_else(|e| Err(e.to_string()));
        *self.healing.lock().unwrap() = None;
        self.running.store(false, Ordering::SeqCst);
        self.publish();
        result
    }

    /// Plots the route to one favorite. One macro at a time.
    pub async fn go(self: &Arc<Self>, id: &str) -> TriggerReply {
        let found = {
            let data = self.data.lock().unwrap();
            data.destinations.iter().find(|d| d.id == id).cloned()
        };
        match found {
            None => TriggerReply::new("notAllowed", "Destination inconnue"),
            Some(d) if d.folder => TriggerReply::new("notAllowed", "C'est un dossier : ouvre-le pour choisir un lieu"),
            Some(d) => self.go_to(&d.name, d.search_text()).await,
        }
    }

    /// Cancels the route in the game's Star Map. The telemetry doesn't confirm it.
    pub async fn cancel_route(self: &Arc<Self>) -> TriggerReply {
        let steps = match plan_cancel(&self.data.lock().unwrap().settings) {
            Ok(steps) => steps,
            Err(message) => return TriggerReply::new("notAllowed", message),
        };
        match self.press_keys(steps).await {
            Ok(()) => {
                self.route.send_replace(None);
                self.route_over();
                TriggerReply::new("ok", "Annulation envoyée au jeu")
            }
            Err(message) => TriggerReply::new("failed", message),
        }
    }

    /// The route is cancelled, or its quantum travel has ended: only the display follows.
    pub fn route_over(&self) {
        if self.active.lock().unwrap().take().is_some() {
            self.publish();
        }
    }

    /// Presses the view reset shortcut in the game, once.
    pub async fn view_reset(self: &Arc<Self>) -> TriggerReply {
        let key = self.data.lock().unwrap().settings.view_key.clone();
        self.press_once(&key, false, "Vue réinitialisée").await
    }

    /// Asks the control tower to land or take off (the game's shortcut), once.
    pub async fn hangar_call(self: &Arc<Self>) -> TriggerReply {
        let key = self.data.lock().unwrap().settings.hangar_key.clone();
        self.press_once(&key, false, "Demande envoyée à la tour").await
    }

    /// The emergency heal, once: stops midway if the game loses the focus.
    pub async fn heal(self: &Arc<Self>) -> TriggerReply {
        let speed = self.data.lock().unwrap().settings.heal_speed;
        match self.run_macro(plan_heal(speed), Some(speed)).await {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(message) => TriggerReply::new("failed", message),
        }
    }

    pub fn save_heal_speed(&self, speed: HealSpeed) -> TriggerReply {
        match self.change(|d| d.settings.heal_speed = speed) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(message) => TriggerReply::new("error", message),
        }
    }

    /// Presses one of the player's own shortcuts, once.
    pub async fn shortcut(self: &Arc<Self>, id: &str) -> TriggerReply {
        let found = self.data.lock().unwrap().shortcuts.iter().find(|s| s.id == id).cloned();
        match found {
            Some(s) => self.press_once(&s.key, s.long, "").await,
            None => TriggerReply::new("notAllowed", "Raccourci supprimé"),
        }
    }

    /// Presses a shortcut in the game, once; `done` is what to tell the player.
    async fn press_once(self: &Arc<Self>, shortcut: &str, long: bool, done: &str) -> TriggerReply {
        let title = self.data.lock().unwrap().settings.window_title.clone();
        let Some(keys) = chord(shortcut) else {
            return TriggerReply::new("notAllowed", format!("Raccourci inconnu : « {shortcut} »"));
        };
        if self.running.swap(true, Ordering::SeqCst) {
            return TriggerReply::new("rateLimited", "Une macro est déjà en cours");
        }
        let driver = self.driver;
        let steps = [if long { Step::Hold(keys, LONG_PRESS_MS) } else { Step::Chord(keys) }];
        let result = tokio::task::spawn_blocking(move || driver.run(&steps, &title))
            .await
            .unwrap_or_else(|e| Err(e.to_string()));
        self.running.store(false, Ordering::SeqCst);
        match result {
            Ok(()) => {
                tracing::info!(shortcut, long, "raccourci pressé");
                TriggerReply::new("ok", done)
            }
            Err(message) => TriggerReply::new("failed", message),
        }
    }

    /// Starts the anti-AFK for `minutes` (from a tap on the iPad).
    pub fn afk_start(&self, minutes: u32) -> TriggerReply {
        let minutes = minutes.clamp(1, 8 * 60);
        *self.afk.lock().unwrap() = Afk { until: Some(now_ms() + u64::from(minutes) * 60_000), last: None, error: None };
        tracing::info!(minutes, "anti-AFK activé");
        self.publish();
        TriggerReply::new("ok", format!("Anti-AFK actif pendant {minutes} min"))
    }

    pub fn afk_stop(&self) -> TriggerReply {
        *self.afk.lock().unwrap() = Afk::default();
        tracing::info!("anti-AFK arrêté");
        self.publish();
        TriggerReply::new("ok", "Anti-AFK arrêté")
    }

    /// Runs for the whole session: when the anti-AFK is on and it is due, presses the Star Map key
    /// (opens the mobiGlas), waits, and presses it again (closes it).
    pub async fn afk_loop(self: Arc<Self>) {
        loop {
            tokio::time::sleep(Duration::from_secs(5)).await;
            let now = now_ms();
            let afk = self.afk.lock().unwrap().clone();
            let Some(until) = afk.until else { continue };
            if now >= until {
                self.afk_stop();
                continue;
            }
            if afk.last.is_some_and(|last| now < last + AFK_EVERY_MS) {
                continue;
            }
            // Never in the middle of another macro.
            if self.running.swap(true, Ordering::SeqCst) {
                continue;
            }
            let (driver, title, key) = {
                let data = self.data.lock().unwrap();
                (self.driver, data.settings.window_title.clone(), chord_step(&data.settings.open_key))
            };
            let Some(key) = key else {
                self.running.store(false, Ordering::SeqCst);
                self.afk.lock().unwrap().error = Some("Touche Star Map inconnue (réglages de la macro)".into());
                self.publish();
                continue;
            };
            let steps = [key.clone(), Step::Wait(2000), key];
            let result = tokio::task::spawn_blocking(move || driver.run(&steps, &title))
                .await
                .unwrap_or_else(|e| Err(e.to_string()));
            self.running.store(false, Ordering::SeqCst);
            {
                let mut state = self.afk.lock().unwrap();
                if state.until.is_none() {
                    continue;
                }
                match result {
                    Ok(()) => {
                        state.last = Some(now);
                        state.error = None;
                    }
                    // Retried at the next tick (the game window may come back to the front).
                    Err(message) => state.error = Some(message.replace("Macro interrompue : ", "")),
                }
            }
            self.publish();
        }
    }

    /// Plots the route to a place by name (a favorite, or a place picked in the catalog).
    pub async fn go_to(self: &Arc<Self>, name: &str, query: &str) -> TriggerReply {
        let name = name.to_owned();
        let (steps, title) = {
            let data = self.data.lock().unwrap();
            match plan(&data.settings, query) {
                Ok(steps) => (steps, data.settings.window_title.clone()),
                Err(message) => return TriggerReply::new("notAllowed", message),
            }
        };
        if self.running.swap(true, Ordering::SeqCst) {
            return TriggerReply::new("rateLimited", "Une macro est déjà en cours");
        }
        self.publish();
        let driver = self.driver;
        let result = tokio::task::spawn_blocking(move || driver.run(&steps, &title))
            .await
            .unwrap_or_else(|e| Err(e.to_string()));
        self.running.store(false, Ordering::SeqCst);
        if result.is_ok() {
            *self.active.lock().unwrap() = Some(name.clone());
        }
        self.publish();
        match result {
            Ok(()) => {
                tracing::info!(destination = %name, "route envoyée à la Star Map");
                self.route.send_replace(Some(name.clone()));
                TriggerReply::new("ok", format!("Route vers {name} envoyée"))
            }
            Err(message) => {
                tracing::warn!(destination = %name, %message, "macro interrompue");
                TriggerReply::new("failed", message)
            }
        }
    }
}

// MARK: - Windows input

#[cfg(windows)]
mod system {
    use std::{mem::size_of, thread::sleep, time::Duration};

    use windows_sys::Win32::{
        Foundation::{HWND, POINT, RECT},
        Graphics::Gdi::ClientToScreen,
        UI::{
            Input::KeyboardAndMouse::{
                GetKeyState, GetKeyboardLayout, MapVirtualKeyExW, SendInput, VkKeyScanExW, HKL, INPUT, INPUT_0,
                INPUT_KEYBOARD, INPUT_MOUSE, KEYBDINPUT, KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, KEYEVENTF_SCANCODE,
                KEYEVENTF_UNICODE, MAPVK_VK_TO_VSC,
                MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP, MOUSEEVENTF_MOVE, MOUSEINPUT, VK_CAPITAL, VK_CONTROL, VK_MENU,
                VK_SHIFT, VK_SUBTRACT,
            },
            WindowsAndMessaging::{
                GetClientRect, GetCursorPos, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId, SetCursorPos,
            },
        },
    };

    use super::{Point, Step, CHARACTER, NUM_ENTER};

    /// The foreground window, if its title starts with `title`.
    fn game_window(title: &str) -> Result<HWND, String> {
        let not_front = || format!("{title} doit être au premier plan sur le PC");
        let hwnd = unsafe { GetForegroundWindow() };
        if hwnd.is_null() {
            return Err(not_front());
        }
        let mut buffer = [0u16; 256];
        let len = unsafe { GetWindowTextW(hwnd, buffer.as_mut_ptr(), buffer.len() as i32) };
        let text = String::from_utf16_lossy(&buffer[..len.max(0) as usize]);
        if text.trim_start().starts_with(title) { Ok(hwnd) } else { Err(not_front()) }
    }

    /// The client area in screen pixels: left, top, width, height.
    fn client_area(hwnd: HWND) -> Result<(i32, i32, i32, i32), String> {
        let mut rect = RECT { left: 0, top: 0, right: 0, bottom: 0 };
        let mut origin = POINT { x: 0, y: 0 };
        let ok = unsafe { GetClientRect(hwnd, &mut rect) != 0 && ClientToScreen(hwnd, &mut origin) != 0 };
        let (w, h) = (rect.right - rect.left, rect.bottom - rect.top);
        if !ok || w <= 0 || h <= 0 {
            return Err("Fenêtre du jeu introuvable".into());
        }
        Ok((origin.x, origin.y, w, h))
    }

    pub fn capture(title: &str) -> Result<Point, String> {
        let hwnd = game_window(title)?;
        let (left, top, w, h) = client_area(hwnd)?;
        let mut cursor = POINT { x: 0, y: 0 };
        if unsafe { GetCursorPos(&mut cursor) } == 0 {
            return Err("Position de la souris illisible".into());
        }
        let x = f64::from(cursor.x - left) / f64::from(w);
        let y = f64::from(cursor.y - top) / f64::from(h);
        if !(0.0..=1.0).contains(&x) || !(0.0..=1.0).contains(&y) {
            return Err("La souris n'est pas dans la fenêtre du jeu".into());
        }
        Ok(Point { x, y })
    }

    fn send(inputs: &[INPUT]) -> Result<(), String> {
        let sent = unsafe { SendInput(inputs.len() as u32, inputs.as_ptr(), size_of::<INPUT>() as i32) };
        if sent as usize == inputs.len() { Ok(()) } else { Err("Windows a refusé les entrées clavier/souris".into()) }
    }

    fn key_input(scan: u16, unicode: bool, up: bool) -> INPUT {
        let mut flags = if unicode { KEYEVENTF_UNICODE } else { KEYEVENTF_SCANCODE };
        if up {
            flags |= KEYEVENTF_KEYUP;
        }
        INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: 0, wScan: scan, dwFlags: flags, time: 0, dwExtraInfo: 0 } },
        }
    }

    fn mouse_input(flags: u32) -> INPUT {
        INPUT {
            r#type: INPUT_MOUSE,
            Anonymous: INPUT_0 { mi: MOUSEINPUT { dx: 0, dy: 0, mouseData: 0, dwFlags: flags, time: 0, dwExtraInfo: 0 } },
        }
    }

    /// The keyboard layout the game window uses. Windows keeps one per thread: with two layouts
    /// installed (French and English…), the bridge may be on AZERTY while the game is on QWERTY.
    /// Keys must be worked out in the game's layout, or « - » (the 6 key on AZERTY) comes out as « 6 ».
    fn game_layout(hwnd: HWND) -> HKL {
        unsafe { GetKeyboardLayout(GetWindowThreadProcessId(hwnd, std::ptr::null_mut())) }
    }

    /// Finds the key bearing a character on the game's keyboard; the others stay as they are.
    fn resolve(key: u16, layout: HKL) -> Result<u16, String> {
        if key < CHARACTER {
            return Ok(key);
        }
        let c = char::from_u32(u32::from(key - CHARACTER)).unwrap_or('?');
        match unsafe { VkKeyScanExW(key - CHARACTER, layout) } {
            -1 => Err(format!("La touche « {c} » n'existe pas sur le clavier utilisé par le jeu")),
            found => Ok((found & 0xFF) as u16),
        }
    }

    /// Scan code of a virtual key in the game's keyboard layout (AZERTY included).
    fn scan(vk: u16, layout: HKL) -> u16 {
        let vk = if vk == NUM_ENTER { 0x0D } else { vk };
        unsafe { MapVirtualKeyExW(u32::from(vk), MAPVK_VK_TO_VSC, layout) as u16 }
    }

    /// Games read scan codes, so keys go as physical presses with a short hold.
    /// A key by its scan code; right Alt/Ctrl, the arrows and the keys above them, the numpad's / and Enter
    /// are "extended" keys, which share their scan code with another one.
    fn key_event(vk: u16, up: bool, layout: HKL) -> INPUT {
        let mut input = key_input(scan(vk, layout), false, up);
        if matches!(vk, 0xA3 | 0xA5 | 0x6F | 0x21..=0x28 | 0x2D | 0x2E | NUM_ENTER) {
            unsafe { input.Anonymous.ki.dwFlags |= KEYEVENTF_EXTENDEDKEY };
        }
        input
    }

    fn press(vk: u16, modifiers: &[u16], layout: HKL) -> Result<(), String> {
        hold(vk, modifiers, 40, layout)
    }

    fn hold(vk: u16, modifiers: &[u16], ms: u64, layout: HKL) -> Result<(), String> {
        for m in modifiers {
            send(&[key_event(*m, false, layout)])?;
        }
        if !modifiers.is_empty() {
            // A frame or two, so the game sees the held keys before the last one.
            sleep(Duration::from_millis(30));
        }
        send(&[key_event(vk, false, layout)])?;
        sleep(Duration::from_millis(ms));
        send(&[key_event(vk, true, layout)])?;
        for m in modifiers.iter().rev() {
            send(&[key_event(*m, true, layout)])?;
        }
        Ok(())
    }

    fn type_char(c: char, layout: HKL) -> Result<(), String> {
        // The numpad's minus is a dash on every keyboard, whatever Shift, Caps Lock or the layout: the main
        // one is the 6 key on AZERTY, and came out as « 6 ».
        if c == '-' {
            return press(VK_SUBTRACT, &[], layout);
        }
        let mut units = [0u16; 2];
        let encoded = c.encode_utf16(&mut units);
        if encoded.len() == 1 {
            let found = unsafe { VkKeyScanExW(encoded[0], layout) };
            if found != -1 {
                let vk = (found & 0xFF) as u16;
                let state = (found >> 8) & 0xFF;
                let mut modifiers = Vec::new();
                if state & 1 != 0 {
                    modifiers.push(VK_SHIFT);
                }
                if state & 2 != 0 {
                    modifiers.push(VK_CONTROL);
                }
                if state & 4 != 0 {
                    modifiers.push(VK_MENU);
                }
                return press(vk, &modifiers, layout);
            }
        }
        // Not on the keyboard layout: send it as a character.
        for unit in encoded.iter() {
            send(&[key_input(*unit, true, false), key_input(*unit, true, true)])?;
        }
        Ok(())
    }

    /// Whether Caps Lock is on now. Windows keeps a copy of the keys for each thread, refreshed only by
    /// window messages, which these worker threads never get: a new thread starts with the current state.
    fn caps_lock() -> bool {
        std::thread::spawn(|| unsafe { GetKeyState(i32::from(VK_CAPITAL)) } & 1 != 0).join().unwrap_or(false)
    }

    /// Types the text with Caps Lock off, then puts it back as it was. With Caps Lock on, an AZERTY
    /// keyboard gives the digit row: "HDMS-Anderson" would come out as "HDMS6Anderson".
    fn type_text(text: &str, layout: HKL) -> Result<(), String> {
        let caps = caps_lock();
        if caps {
            press(VK_CAPITAL, &[], layout)?;
            sleep(Duration::from_millis(40));
        }
        let result = text.chars().try_for_each(|c| {
            type_char(c, layout)?;
            sleep(Duration::from_millis(25));
            Ok(())
        });
        if caps {
            sleep(Duration::from_millis(40));
            press(VK_CAPITAL, &[], layout)?;
        }
        result
    }

    fn click(hwnd: HWND, p: Point) -> Result<(), String> {
        let (left, top, w, h) = client_area(hwnd)?;
        let x = left + (p.x * f64::from(w)).round() as i32;
        let y = top + (p.y * f64::from(h)).round() as i32;
        unsafe { SetCursorPos(x, y) };
        sleep(Duration::from_millis(40));
        // A small real move, so the game's UI notices the cursor before the click.
        send(&[mouse_input(MOUSEEVENTF_MOVE)])?;
        sleep(Duration::from_millis(40));
        click_here()
    }

    fn click_here() -> Result<(), String> {
        send(&[mouse_input(MOUSEEVENTF_LEFTDOWN)])?;
        sleep(Duration::from_millis(60));
        send(&[mouse_input(MOUSEEVENTF_LEFTUP)])
    }

    fn chord(keys: &[u16], ms: u64, layout: HKL) -> Result<(), String> {
        let keys = keys.iter().map(|&k| resolve(k, layout)).collect::<Result<Vec<_>, _>>()?;
        let (last, held) = keys.split_last().ok_or("Raccourci vide")?;
        hold(*last, held, ms, layout)
    }

    pub fn run(steps: &[Step], title: &str) -> Result<(), String> {
        for step in steps {
            // Stop at once if the player switched to another window.
            let hwnd = game_window(title).map_err(|e| format!("Macro interrompue : {e}"))?;
            let layout = game_layout(hwnd);
            match step {
                Step::Chord(keys) => chord(keys, 40, layout)?,
                Step::Hold(keys, ms) => chord(keys, *ms, layout)?,
                Step::Click(p) => click(hwnd, *p)?,
                Step::ClickHere => click_here()?,
                Step::SelectAll => press(u16::from(b'A'), &[VK_CONTROL], layout)?,
                Step::Type(text) => type_text(text, layout)?,
                Step::Wait(ms) => sleep(Duration::from_millis(*ms)),
            }
        }
        Ok(())
    }
}

#[cfg(not(windows))]
mod system {
    use super::{Point, Step};

    const ONLY_WINDOWS: &str = "La macro Star Map ne fonctionne que sur le PC Windows du jeu";

    pub fn capture(_title: &str) -> Result<Point, String> {
        Err(ONLY_WINDOWS.into())
    }

    pub fn run(_steps: &[Step], _title: &str) -> Result<(), String> {
        Err(ONLY_WINDOWS.into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(id: Option<&str>, name: &str) -> DestinationIn {
        DestinationIn { id: id.map(Into::into), name: name.into(), query: String::new(), node: String::new(), folder: false, size: None }
    }

    #[test]
    fn favorites_from_the_catalog() {
        assert!(is_node_id("st12") && is_node_id("s68") && is_node_id("i3"));
        assert!(!is_node_id("12") && !is_node_id("st") && !is_node_id("../x") && !is_node_id("S1"));
        let folder = DestinationIn { folder: true, node: "p116".into(), ..input(None, "Hurston") };
        let list = validate(vec![folder]).unwrap();
        assert!(list[0].folder && list[0].node == "p116");
        assert!(validate(vec![DestinationIn { folder: true, ..input(None, "X") }]).is_err(), "folder needs a node");
        assert!(validate(vec![DestinationIn { node: "x/1".into(), ..input(None, "X") }]).is_err());
        let sized = |size: &str| validate(vec![DestinationIn { size: Some(size.into()), ..input(None, "X") }]);
        assert_eq!(sized("wide").unwrap()[0].size.as_deref(), Some("wide"));
        assert!(sized("huge").is_err());
    }

    #[test]
    fn keys() {
        assert_eq!(virtual_key("F2"), Some(0x71));
        assert_eq!(virtual_key("f12"), Some(0x7B));
        assert_eq!(virtual_key("m"), Some(u16::from(b'M')));
        assert_eq!(virtual_key("5"), Some(u16::from(b'5')));
        assert_eq!(virtual_key("F0"), None);
        assert_eq!(virtual_key("*"), Some(0x6A));
        assert_eq!(virtual_key("num7"), Some(0x67));
        assert_eq!(chord("F4+*"), Some(vec![0x73, 0x6A]));
        assert_eq!(chord(" f4 + * "), Some(vec![0x73, 0x6A]));
        assert_eq!(chord("F4"), Some(vec![0x73]));
        assert_eq!(chord("F4+"), None);
        assert_eq!(chord("A+B+C+D"), None);
        assert_eq!(normalize_chord(" f4 + * "), "F4+*");
        assert_eq!(virtual_key("ctrl"), Some(0xA2));
        assert_eq!(chord("F5+LALT"), Some(vec![0xA4, 0x74]), "modifiers first, whatever the order");
        assert_eq!(chord("alt+f6"), Some(vec![0xA4, 0x75]));
        assert_eq!(chord("LALT"), None, "a modifier alone isn't a shortcut");
        assert_eq!(chord("F5+F5"), None);
        assert_eq!(normalize_chord("f5 + alt"), "LALT+F5");
        assert_eq!(normalize_chord("shift+ctrl+m"), "LSHIFT+LCTRL+M");
        assert_eq!(virtual_key("meta"), None);
        assert_eq!(virtual_key(""), None);
    }

    #[test]
    fn validates_the_list() {
        let list = validate(vec![input(Some("d1"), " Everus Harbor "), input(None, "Lorville"), input(Some("d1"), "Area18")]).unwrap();
        assert_eq!(list[0], Destination { id: "d1".into(), name: "Everus Harbor".into(), query: String::new(), node: String::new(), folder: false, size: None });
        let ids: Vec<_> = list.iter().map(|d| d.id.as_str()).collect();
        assert_eq!(ids.len(), 3);
        assert!(ids[1] != ids[0] && ids[2] != ids[0] && ids[2] != ids[1], "unique ids: {ids:?}");
        assert!(validate(vec![input(None, "  ")]).is_err());
        assert!(validate(vec![input(None, "a\nb")]).is_err());
        assert!(validate(vec![input(None, &"x".repeat(80))]).is_err());
        assert!(validate((0..60).map(|i| input(None, &format!("D{i}"))).collect()).is_err());
        assert!(validate(vec![input(Some("../x"), "A")]).unwrap()[0].id.starts_with('d'));
    }

    #[tokio::test]
    async fn the_players_shortcuts() {
        let key = |id: &str, name: &str, key: &str| Shortcut { id: id.into(), name: name.into(), key: key.into(), long: false };
        let ok = validate_shortcuts(vec![key("k1", " Scan ", "tab"), key("k2", "Freins", "x + lalt"), key("k3", "Virgule", ",")]).unwrap();
        assert_eq!(ok.iter().map(|s| s.key.as_str()).collect::<Vec<_>>(), ["TAB", "LALT+X", ","]);
        assert_eq!(ok[0].name, "Scan");
        for bad in ["", "LALT", "nope", "F4+LALT", "ALT+TAB", "CTRL+ESC", "A+B+C+D"] {
            assert!(validate_shortcuts(vec![key("k1", "X", bad)]).is_err(), "{bad}");
        }
        assert!(validate_shortcuts(vec![key("k1", " ", "A")]).is_err(), "no name");
        assert!(validate_shortcuts(vec![key("k1", "A", "A"), key("k1", "B", "B")]).is_err(), "same id");
        assert!(validate_shortcuts((0..30).map(|i| key(&format!("k{i}"), "X", "A")).collect()).is_err());

        let path = std::env::temp_dir().join(format!("staros-shortcuts-{}.json", std::process::id()));
        std::fs::remove_file(&path).ok();
        let nav = Nav::load(path.clone(), Driver::Simulated);
        assert_eq!(nav.save_shortcuts(ok.clone()).outcome, "ok");
        assert_eq!(nav.shortcut("k2").await.outcome, "ok");
        assert_eq!(nav.shortcut("k9").await.outcome, "notAllowed");
        assert_eq!(Nav::load(path.clone(), Driver::Simulated).data.lock().unwrap().shortcuts, ok, "kept between runs");
        std::fs::remove_file(path).ok();
    }

    #[test]
    fn a_new_entry_never_takes_an_existing_id() {
        // The new entry (no id) comes first and would get d1, which the next entry already has.
        let list = validate(vec![input(None, "New"), input(Some("d1"), "Old")]).unwrap();
        assert_eq!(list[1].id, "d1");
        assert_ne!(list[0].id, "d1");
    }

    #[test]
    fn plans_the_inputs() {
        let mut settings = MacroSettings::default();
        assert!(plan(&settings, "Everus").unwrap_err().contains("Configure"));
        let p = Point { x: 0.1, y: 0.2 };
        settings.points = Points { search: Some(p), result: Some(p), cancel: None };
        assert!(plan_cancel(&settings).unwrap_err().contains("étape 3"));
        let steps = plan(&settings, "Everus Harbor").unwrap();
        assert_eq!(steps.first(), Some(&Step::Chord(vec![0x71])));
        assert!(steps.contains(&Step::Type("Everus Harbor".into())));
        assert_eq!(steps.iter().filter(|s| matches!(s, Step::Click(_))).count(), 2);
        assert!(steps.contains(&Step::Chord(vec![u16::from(b'R')])), "sets the route with R");
        assert_eq!(steps.last(), Some(&Step::Chord(vec![0x71])), "closes the map");

        let c = Point { x: 0.7, y: 0.8 };
        settings.points.cancel = Some(c);
        let map = Step::Chord(vec![0x71]);
        assert_eq!(plan_cancel(&settings).unwrap(), vec![map.clone(), Step::Wait(1500), Step::Click(c), Step::Wait(600), map]);

        settings.close_after = false;
        settings.slowness = 2.0;
        let steps = plan(&settings, "X").unwrap();
        assert_eq!(steps.last(), Some(&Step::Chord(vec![u16::from(b'R')])));
        assert_eq!(steps[1], Step::Wait(3000));

        settings.route_key = "nope".into();
        assert!(plan(&settings, "X").is_err());
        settings.route_key = "R".into();
        settings.open_key = "nope".into();
        assert!(plan(&settings, "X").is_err());
    }

    #[tokio::test]
    async fn the_emergency_heal() {
        let four = Step::Chord(vec![0x34]);
        let one = Step::Chord(vec![0x31]);
        assert_eq!(plan_heal(HealSpeed::Medium), [four, Step::Wait(1000), Step::ClickHere, Step::Wait(2000), one]);
        let total = |s: HealSpeed| s.waits().0 + s.waits().1;
        assert!(total(HealSpeed::Fast) < total(HealSpeed::Medium) && total(HealSpeed::Medium) < total(HealSpeed::Slow));

        let path = std::env::temp_dir().join(format!("staros-heal-{}.json", std::process::id()));
        std::fs::remove_file(&path).ok();
        let nav = Nav::load(path.clone(), Driver::Simulated);
        assert!(nav.subscribe().borrow().contains("\"healSpeed\":\"medium\""));
        assert_eq!(nav.save_heal_speed(HealSpeed::Fast).outcome, "ok");
        let mut state = nav.subscribe();
        let shown = async {
            tokio::time::sleep(Duration::from_millis(300)).await;
            state.borrow_and_update().contains(r#""healing":{"inject":1200,"take":600}"#)
        };
        let (first, second, shown) = tokio::join!(nav.heal(), nav.heal(), shown);
        assert!(shown, "the web app knows while it runs, a refused tap changes nothing");
        assert!(nav.subscribe().borrow().contains("\"healing\":null"));
        assert_eq!((first.outcome, second.outcome), ("ok", "failed"), "a double tap heals once");
        assert_eq!(Nav::load(path.clone(), Driver::Simulated).data.lock().unwrap().settings.heal_speed, HealSpeed::Fast, "kept between runs");
        std::fs::remove_file(path).ok();
    }

    #[test]
    fn reads_a_file_from_the_first_version() {
        // Saved before the route key: a "route" point, no routeKey.
        let old = r#"{"destinations":[{"id":"d1","name":"Everus Harbor","query":""}],
            "macro":{"openKey":"F2","closeAfter":true,"slowness":1.0,"windowTitle":"Star Citizen",
            "points":{"search":{"x":0.1,"y":0.1},"result":{"x":0.2,"y":0.3},"route":{"x":0.8,"y":0.9}}}}"#;
        let file: NavFile = serde_json::from_str(old).unwrap();
        assert_eq!(file.settings.route_key, "R");
        assert_eq!(file.settings.heal_speed, HealSpeed::Medium);
        assert_eq!(file.settings.points.result, Some(Point { x: 0.2, y: 0.3 }));
    }

    #[test]
    fn search_text_defaults_to_the_name() {
        let d = Destination { id: "d1".into(), name: "Everus Harbor".into(), query: " ".into(), node: String::new(), folder: false, size: None };
        assert_eq!(d.search_text(), "Everus Harbor");
        let d = Destination { query: "Everus".into(), ..d };
        assert_eq!(d.search_text(), "Everus");
    }

    #[tokio::test]
    async fn runs_in_the_demo_and_saves_the_file() {
        let path = std::env::temp_dir().join(format!("staros-nav-{}.json", std::process::id()));
        std::fs::remove_file(&path).ok();
        let nav = Nav::load(path.clone(), Driver::Simulated);
        let first = nav.data.lock().unwrap().destinations[0].id.clone();
        assert_eq!(nav.go(&first).await.outcome, "notAllowed", "not calibrated yet");
        assert_eq!(nav.calibrate("route").await.outcome, "notAllowed", "not a point any more");
        for point in ["search", "result"] {
            assert_eq!(nav.calibrate(point).await.outcome, "ok");
        }
        assert_eq!(nav.save_settings("f2".into(), "x!".into(), false, 0.5, None, None).outcome, "notAllowed");
        assert_eq!(nav.save_settings("f2".into(), "t".into(), false, 0.5, None, Some("LALT+".into())).outcome, "notAllowed");
        assert_eq!(nav.save_settings("f2".into(), "t".into(), false, 0.5, Some("F4+".into()), None).outcome, "notAllowed");
        assert_eq!(nav.save_settings("f2".into(), "t".into(), false, 0.5, Some(" f4 + num* ".into()), Some("n + lalt".into())).outcome, "ok");
        assert_eq!(nav.data.lock().unwrap().settings.view_key, "F4+*");
        assert_eq!(nav.save_settings("f2".into(), "t".into(), false, 0.5, None, None).outcome, "ok");
        assert_eq!(nav.data.lock().unwrap().settings.hangar_key, "LALT+N", "kept when not sent");
        assert_eq!(nav.data.lock().unwrap().settings.view_key, "F4+*", "kept when not sent");
        let mut route = nav.route();
        assert_eq!(nav.go(&first).await.outcome, "ok");
        assert_eq!(route.borrow_and_update().as_deref(), Some("Everus Harbor"));
        assert!(nav.subscribe().borrow().contains("\"route\":\"Everus Harbor\""));
        assert_eq!(nav.cancel_route().await.outcome, "notAllowed", "its button isn't calibrated yet");
        assert_eq!(nav.calibrate("cancel").await.outcome, "ok");
        assert_eq!(nav.cancel_route().await.outcome, "ok");
        assert_eq!(route.borrow_and_update().as_deref(), None);
        assert!(nav.subscribe().borrow().contains("\"route\":null"));
        assert_eq!(nav.go("nope").await.outcome, "notAllowed");
        assert_eq!(nav.view_reset().await.outcome, "ok");
        assert_eq!(nav.hangar_call().await.outcome, "ok");

        let saved: NavFile = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        assert!(saved.settings.points.result.is_some());
        assert_eq!(saved.settings.open_key, "F2");
        assert_eq!(saved.settings.route_key, "T");
        let again = Nav::load(path.clone(), Driver::Simulated);
        assert_eq!(*again.data.lock().unwrap(), saved, "kept between runs");
        assert!(nav.subscribe().borrow().contains("\"calibrated\":{\"cancel\":true,\"result\":true,\"search\":true}"));
        std::fs::remove_file(path).ok();
    }
}
