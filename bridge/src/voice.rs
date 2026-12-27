//! Voice commands: the player says « OK, lance la navigation vers Everus » into the PC's microphone and
//! the bridge runs the same macro as the tile or the button of the app.
//!
//! The PC listens, not the iPad: browsers only give the microphone to HTTPS pages, and the app is
//! served over HTTP on the home network. The recognition is the one built into Windows (SAPI): it runs
//! on this PC, nothing is recorded and nothing leaves it.
//!
//! Every phrase is known in advance (see `Vocab`), so the recognizer only has to tell them apart: it
//! never writes down free speech. Two ways to be heard, so that a talk on Discord launches nothing: a
//! word before each command (« OK » by default), or a key held while speaking. Off until the player
//! turns it on, and each phrase runs one command, once.
//!
//! The settings and the player's own phrases are kept in `staros-voice.json`.

use std::{
    collections::{BTreeMap, HashMap, HashSet},
    path::PathBuf,
    sync::{Arc, Mutex},
};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::{oneshot, watch};

use crate::{
    catalog::{self, bare, Catalog, Node},
    hub::{Command, Hub, TriggerReply},
    nav::{chord, normalize_chord, Destination, Nav, Shortcut},
    places::compact,
    power::Power,
    sounds::{Index, Said},
    speech,
};

pub const VOICE_FILE: &str = "staros-voice.json";
const MAX_PHRASES: usize = 8;
const MAX_PHRASE: usize = 60;
#[cfg_attr(not(windows), allow(dead_code))]
/// Below this, it was probably not said to StarOS: not even shown.
const NOISE: f32 = 0.25;

// MARK: - Settings

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Trigger {
    /// The word comes before each command.
    Word,
    /// The key is held while speaking.
    Key,
}

/// How sure the recognizer must be.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Strictness {
    Loose,
    Normal,
    Strict,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    pub enabled: bool,
    pub trigger: Trigger,
    pub word: String,
    pub key: String,
    pub strictness: Strictness,
    /// The PC says what it understood.
    pub speak: bool,
    /// Which of the better voice's voices: ten, then Jessica and Pierre.
    pub voice: u8,
}

impl Default for Settings {
    fn default() -> Self {
        Self { enabled: false, trigger: Trigger::Word, word: "OK".into(), key: "NUM0".into(), strictness: Strictness::Normal, speak: true, voice: 0 }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default, rename_all = "camelCase")]
struct VoiceFile {
    settings: Settings,
    /// Command id → the player's phrases instead of the default ones; an empty list turns it off.
    phrases: BTreeMap<String, Vec<String>>,
}

// MARK: - The commands

/// A state the ship has two of, with the game's actions for each (the names of web/actions.js).
#[derive(Debug)]
struct Switch {
    on: &'static str,
    off: &'static str,
    toggle: &'static str,
    /// What the telemetry says now.
    now: fn(&Value) -> Option<bool>,
}

#[derive(Clone, Copy, Debug)]
enum Act {
    Set(&'static Switch, bool),
    /// Flight Ready when the game offers it, else plain power on.
    PowerUp,
    /// VTOL: its actions are found in the game's list, as in web/actions.js.
    Vtol(bool),
    Mode(&'static str),
    /// On foot: the usual name, else the first action whose name contains the text.
    Foot(&'static str, &'static str),
    ViewReset,
    HangarCall,
    Raise(&'static str),
    Lower(&'static str),
    Preset(Option<&'static str>),
    PowerSync,
    RouteCancel,
    AfkStart(u32),
    AfkStop,
}

struct Spec {
    id: &'static str,
    group: &'static str,
    label: &'static str,
    phrases: &'static [&'static str],
    act: Act,
    /// A mistake would cost dearly (engines cut in flight, doors open in space): asks for more certainty.
    risky: bool,
}

const fn spec(id: &'static str, group: &'static str, label: &'static str, act: Act, phrases: &'static [&'static str]) -> Spec {
    Spec { id, group, label, phrases, act, risky: false }
}

const fn risky(s: Spec) -> Spec {
    Spec { risky: true, ..s }
}

fn vehicle(s: &Value) -> &Value {
    &s["data"]["vehicle"]
}

static POWER: Switch = Switch {
    on: "v_power_set_on", off: "v_power_set_off", toggle: "v_power_toggle",
    now: |s| vehicle(s)["power"]["powerplants"].as_bool(),
};
static WEAPONS: Switch = Switch {
    on: "v_power_set_weapons_on", off: "v_power_set_weapons_off", toggle: "v_power_toggle_weapons",
    now: |s| vehicle(s)["power"]["weapons"].as_bool(),
};
static SHIELDS: Switch = Switch {
    on: "v_power_set_shields_on", off: "v_power_set_shields_off", toggle: "v_power_toggle_shields",
    now: |s| {
        let p = &vehicle(s)["power"];
        Some(p["shieldGenerators"].as_bool()? && p["shieldEmitters"].as_bool()?)
    },
};
static THRUSTERS: Switch = Switch {
    on: "v_power_set_thrusters_on", off: "v_power_set_thrusters_off", toggle: "v_power_toggle_thrusters",
    now: |s| vehicle(s)["power"]["engines"].as_bool(),
};
static DOORS: Switch = Switch {
    on: "v_open_all_doors", off: "v_close_all_doors", toggle: "v_toggle_all_doors",
    now: |s| vehicle(s)["doors"]["open"].as_bool(),
};
static LOCKS: Switch = Switch {
    on: "v_lock_all_doors", off: "v_unlock_all_doors", toggle: "v_toggle_all_doorlocks",
    now: |s| vehicle(s)["doors"]["locked"].as_bool(),
};
static GEAR: Switch = Switch {
    on: "v_deploy_landing_system", off: "v_retract_landing_system", toggle: "v_toggle_landing_system",
    now: |s| deployed(&vehicle(s)["gear"]),
};
static LIGHTS: Switch = Switch {
    on: "v_lights_on", off: "v_lights_off", toggle: "v_lights",
    now: |s| vehicle(s)["lightsOn"].as_bool(),
};

fn deployed(state: &Value) -> Option<bool> {
    match state.as_str()? {
        "deployed" | "deploying" => Some(true),
        "retracted" | "retracting" => Some(false),
        _ => None,
    }
}

const SHIP: &str = "Vaisseau";
const ENERGY: &str = "Énergie";
const NAVIGATION: &str = "Navigation";
const FOOT: &str = "À pied";
const AFK: &str = "Anti-AFK";
const OWN: &str = "Mes raccourcis";
const FAVORITES: &str = "Favoris";

/// The buttons of the app that send something to the game.
static COMMANDS: [Spec; 42] = [
    spec("powerOn", SHIP, "Allumer le vaisseau", Act::PowerUp, &["allume le vaisseau", "démarre le vaisseau", "prépare le décollage"]),
    risky(spec("powerOff", SHIP, "Éteindre le vaisseau", Act::Set(&POWER, false), &["éteins le vaisseau", "coupe le vaisseau"])),
    spec("weaponsOn", SHIP, "Allumer les armes", Act::Set(&WEAPONS, true), &["allume les armes", "active les armes"]),
    spec("weaponsOff", SHIP, "Couper les armes", Act::Set(&WEAPONS, false), &["coupe les armes", "éteins les armes", "désactive les armes"]),
    spec("shieldsOn", SHIP, "Allumer les boucliers", Act::Set(&SHIELDS, true), &["allume les boucliers", "active les boucliers", "lève les boucliers"]),
    risky(spec("shieldsOff", SHIP, "Couper les boucliers", Act::Set(&SHIELDS, false), &["coupe les boucliers", "éteins les boucliers", "désactive les boucliers"])),
    spec("thrustersOn", SHIP, "Allumer les moteurs", Act::Set(&THRUSTERS, true), &["allume les moteurs", "démarre les moteurs", "active les moteurs"]),
    risky(spec("thrustersOff", SHIP, "Couper les moteurs", Act::Set(&THRUSTERS, false), &["coupe les moteurs", "éteins les moteurs", "désactive les moteurs"])),
    spec("scm", SHIP, "Passer en SCM", Act::Mode("v_master_mode_set_scm"), &["mode combat", "passe en mode combat", "passe en combat", "mode S C M", "passe en S C M"]),
    spec("nav", SHIP, "Passer en NAV", Act::Mode("v_master_mode_set_nav"), &["mode navigation", "passe en mode navigation", "mode nav", "passe en nav", "mode croisière"]),
    spec("gearDown", SHIP, "Sortir le train", Act::Set(&GEAR, true), &["sors le train", "train sorti", "sors le train d'atterrissage", "prépare l'atterrissage"]),
    spec("gearUp", SHIP, "Rentrer le train", Act::Set(&GEAR, false), &["rentre le train", "train rentré", "rentre le train d'atterrissage"]),
    risky(spec("doorsOpen", SHIP, "Ouvrir les portes", Act::Set(&DOORS, true), &["ouvre les portes", "ouvre la rampe", "ouvre le vaisseau"])),
    spec("doorsClose", SHIP, "Fermer les portes", Act::Set(&DOORS, false), &["ferme les portes", "ferme la rampe", "ferme le vaisseau"]),
    spec("lock", SHIP, "Verrouiller les portes", Act::Set(&LOCKS, true), &["verrouille les portes", "verrouille le vaisseau"]),
    spec("unlock", SHIP, "Déverrouiller les portes", Act::Set(&LOCKS, false), &["déverrouille les portes", "déverrouille le vaisseau"]),
    spec("lightsOn", SHIP, "Allumer les lumières", Act::Set(&LIGHTS, true), &["allume les lumières", "allume les phares"]),
    spec("lightsOff", SHIP, "Éteindre les lumières", Act::Set(&LIGHTS, false), &["éteins les lumières", "éteins les phares", "coupe les lumières"]),
    spec("vtolOn", SHIP, "Activer le VTOL", Act::Vtol(true), &["active le V TOL", "mode vertical", "passe en vol vertical"]),
    spec("vtolOff", SHIP, "Désactiver le VTOL", Act::Vtol(false), &["désactive le V TOL", "coupe le V TOL", "mode horizontal"]),
    spec("hangar", SHIP, "Appeler le hangar", Act::HangarCall, &["appelle le hangar", "ouvre le hangar", "appelle la tour", "demande l'atterrissage", "demande à atterrir", "demande le décollage", "demande à décoller"]),
    spec("view", SHIP, "Réinitialiser la vue", Act::ViewReset, &["réinitialise la vue", "recentre la vue", "recentre la caméra"]),
    spec("attack", ENERGY, "Preset Attaque", Act::Preset(Some("weapons")), &["énergie aux armes", "toute l'énergie aux armes", "mode attaque", "armes au maximum"]),
    spec("escape", ENERGY, "Preset Fuite", Act::Preset(Some("thrusters")), &["énergie aux moteurs", "toute l'énergie aux moteurs", "mode fuite", "moteurs au maximum"]),
    spec("defend", ENERGY, "Preset Défense", Act::Preset(Some("shields")), &["énergie aux boucliers", "toute l'énergie aux boucliers", "mode défense", "boucliers au maximum"]),
    spec("even", ENERGY, "Preset Équilibré", Act::Preset(None), &["équilibre l'énergie", "énergie équilibrée", "mode équilibré"]),
    spec("weaponsUp", ENERGY, "Armes : un cran de plus", Act::Raise("weapons"), &["augmente les armes", "plus d'énergie aux armes"]),
    spec("weaponsDown", ENERGY, "Armes : un cran de moins", Act::Lower("weapons"), &["baisse les armes", "moins d'énergie aux armes"]),
    spec("thrustersUp", ENERGY, "Moteurs : un cran de plus", Act::Raise("thrusters"), &["augmente les moteurs", "plus d'énergie aux moteurs"]),
    spec("thrustersDown", ENERGY, "Moteurs : un cran de moins", Act::Lower("thrusters"), &["baisse les moteurs", "moins d'énergie aux moteurs"]),
    spec("shieldsUp", ENERGY, "Boucliers : un cran de plus", Act::Raise("shields"), &["augmente les boucliers", "plus d'énergie aux boucliers"]),
    spec("shieldsDown", ENERGY, "Boucliers : un cran de moins", Act::Lower("shields"), &["baisse les boucliers", "moins d'énergie aux boucliers"]),
    spec("sync", ENERGY, "Synchroniser l'énergie", Act::PowerSync, &["synchronise l'énergie", "réinitialise l'énergie"]),
    spec("routeCancel", NAVIGATION, "Annuler la route", Act::RouteCancel, &["annule la route", "annule la navigation", "arrête la navigation", "annule l'itinéraire"]),
    spec("mobiglas", FOOT, "mobiGlas", Act::Foot("mobiglas", "glas"), &["ouvre le mobi glass", "ferme le mobi glass", "mobi glass"]),
    spec("helmet", FOOT, "Casque", Act::Foot("toggleEquipHelmet", "helmet"), &["mets le casque", "enlève le casque", "retire le casque", "casque"]),
    spec("visor", FOOT, "Essuyer la visière", Act::Foot("visor_wipe", "wipe"), &["essuie la visière", "nettoie la visière"]),
    spec("flashlight", FOOT, "Lampe torche", Act::Foot("toggle_flashlight", "flashlight"), &["allume la lampe", "éteins la lampe", "lampe torche"]),
    spec("inventory", FOOT, "Inventaire", Act::Foot("pc_pit_inventory", "inventory"), &["ouvre l'inventaire", "ferme l'inventaire", "inventaire"]),
    spec("afk30", AFK, "Anti-AFK 30 min", Act::AfkStart(30), &["active l'anti A F K", "anti A F K trente minutes"]),
    spec("afk60", AFK, "Anti-AFK 1 h", Act::AfkStart(60), &["anti A F K une heure"]),
    spec("afkStop", AFK, "Arrêter l'anti-AFK", Act::AfkStop, &["arrête l'anti A F K", "désactive l'anti A F K"]),
];

/// What comes before the name of a place.
const ROUTE_VERBS: [&str; 20] = [
    "lance la navigation vers", "lance la navigation sur", "lance la navigation pour", "navigation vers", "navigue vers", // i18n: off
    "trace la route vers", "trace une route vers", "trace la route pour", "lance la route vers", "route vers", // i18n: off
    "trace l'itinéraire vers", "lance l'itinéraire vers", "itinéraire vers", "mets le cap sur", "cap sur", // i18n: off
    "direction", "emmène-moi à", "emmène-moi vers", "va à", "va vers", // i18n: off
];

// MARK: - Words

const UNITS: [&str; 20] = [
    "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize",
    "quatorze", "quinze", "seize", "dix sept", "dix huit", "dix neuf",
];
const TENS: [&str; 10] = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre vingt", "quatre vingt"];

/// A number as it is said: whole up to 99, digit by digit beyond (and with a leading zero: « 04 »).
fn number(digits: &str) -> String {
    let n: usize = digits.parse().unwrap_or(usize::MAX);
    if n > 99 || (digits.len() > 1 && digits.starts_with('0')) {
        return digits.bytes().map(|b| UNITS[usize::from(b - b'0')]).collect::<Vec<_>>().join(" ");
    }
    if n < 20 {
        return UNITS[n].into();
    }
    let (ten, mut rest) = (n / 10, n % 10);
    if ten == 7 || ten == 9 {
        rest += 10;
    }
    match rest {
        0 => TENS[ten].into(),
        1 | 11 if ten < 8 => format!("{} et {}", TENS[ten], UNITS[rest]),
        _ => format!("{} {}", TENS[ten], UNITS[rest]),
    }
}

/// A text as the recognizer takes it and gives it back: lower-case words, numbers in full, no
/// punctuation but the apostrophe inside a word. « Area18 » → « area dix huit ».
pub fn spoken(text: &str) -> String {
    let mut out = String::new();
    let mut digits = String::new();
    let mut chars = text.chars().peekable();
    while let Some(c) = chars.next() {
        if c.is_ascii_digit() {
            digits.push(c);
            if chars.peek().is_some_and(char::is_ascii_digit) {
                continue;
            }
            out.push(' ');
            out.push_str(&number(&digits));
            out.push(' ');
            digits.clear();
        } else if c.is_alphabetic() {
            out.extend(c.to_lowercase());
        } else if matches!(c, '\'' | '’') && out.ends_with(char::is_alphabetic) && chars.peek().is_some_and(|n| n.is_alphabetic()) {
            out.push('\'');
        } else {
            out.push(' ');
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The names a player may use for a place, the full one first: « Everus Harbor », « Everus ».
fn names(node: &Node, catalog: &Catalog) -> Vec<String> {
    let name = bare(&node.name);
    let mut out = vec![name.to_owned()];
    if !node.gateway.is_empty() {
        out.extend(["portail", "portail de", "portail vers"].map(|p| format!("{p} {}", node.gateway))); // i18n: off
        return out;
    }
    out.extend(node.names.iter().cloned());
    if !node.alias.is_empty() {
        out.push(node.alias.clone());
    }
    // « HUR-L1 Green Glade Station »: its code, « Hurston L 1 », and its own name.
    if node.lagrange > 0 {
        if let Some((code, own)) = name.split_once(' ').filter(|(code, _)| code.contains("-L")) {
            out.push(code.replace("-L", " L "));
            out.push(short(own));
        }
        let mut parent = node.parent.as_deref();
        while let Some(world) = parent.and_then(|p| catalog.find(p)) {
            if world.kind == "planet" {
                out.push(format!("{} L {}", world.name, node.lagrange));
                break;
            }
            parent = world.parent.as_deref();
        }
    }
    out.push(short(name));
    out
}

/// The name without the word for what it is: « Everus Harbor » → « Everus », « Port Tressler » → « Tressler ».
fn short(name: &str) -> String {
    const LAST: [&str; 5] = ["Harbor", "Station", "Point", "Harbour", "Outpost"];
    let words: Vec<&str> = name.split_whitespace().collect();
    match words.as_slice() {
        [rest @ .., last] if !rest.is_empty() && LAST.contains(last) => rest.join(" "),
        ["Port", rest @ ..] if !rest.is_empty() => rest.join(" "),
        _ => name.to_owned(),
    }
}

// MARK: - What can be said

/// What a phrase runs.
#[derive(Clone, Debug, PartialEq)]
pub enum Target {
    /// One of COMMANDS, by its place in the list.
    Command(usize),
    /// One of the player's shortcuts, by id.
    Shortcut(String),
    /// A favorite that isn't in the catalog, by id.
    Favorite(String),
    /// A place of the catalog, by id.
    Place(String),
}

/// Every phrase the recognizer listens for.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Vocab {
    /// Said before each command; none when a key is held instead.
    pub word: Option<String>,
    /// Phrases (see `spoken`) and what they run; each one is there once.
    pub commands: Vec<(String, Target)>,
    /// Said before one of the places.
    pub verbs: Vec<String>,
    pub places: Vec<(String, Target)>,
}

impl Vocab {
    /// The same phrases, by their sounds.
    pub fn index(&self) -> Index<Target> {
        Index::new(self.word.as_deref(), &self.commands, &self.verbs, &self.places)
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    /// What a whole phrase asks for.
    pub fn understand(&self, text: &str) -> Option<Target> {
        let text = spoken(text);
        let text = match &self.word {
            Some(word) => text.strip_prefix(word.as_str())?.strip_prefix(' ')?,
            None => &text,
        };
        let find = |list: &[(String, Target)], text: &str| list.iter().find(|(p, _)| p == text).map(|(_, t)| t.clone());
        find(&self.commands, text).or_else(|| {
            self.verbs.iter().find_map(|verb| find(&self.places, text.strip_prefix(verb.as_str())?.strip_prefix(' ')?))
        })
    }
}

/// Whether a phrase found by its sounds can be run: close enough, and clearly closer than the next one.
fn sure(target: &Target, score: f32, ahead: f32, strictness: Strictness) -> bool {
    let (mut least, margin) = match strictness {
        Strictness::Loose => (0.5, 0.03),
        Strictness::Normal => (0.62, 0.045),
        Strictness::Strict => (0.75, 0.1),
    };
    if matches!(target, Target::Command(i) if COMMANDS[*i].risky) {
        least += 0.12;
    }
    score >= least && ahead >= margin
}

/// Whether the first reading of a sound is enough: a phrase almost word for word. A second reading
/// helps otherwise, even when the word wasn't there: it may have been taken for English.
fn clear(said: &Said<Target>) -> bool {
    matches!(said, Said::Phrase(_, score, ahead) if *score >= 0.92 && *ahead >= 0.12)
}

/// What the PC says for a command: « Sortir le train » becomes « Je sors le train ». i18n: off
fn aloud(label: &str) -> String {
    const VERBS: [(&str, &str); 18] = [
        ("Allumer", "J'allume"), ("Éteindre", "J'éteins"), ("Couper", "Je coupe"), ("Passer", "Je passe"), ("Sortir", "Je sors"), // i18n: off
        ("Rentrer", "Je rentre"), ("Ouvrir", "J'ouvre"), ("Fermer", "Je ferme"), ("Verrouiller", "Je verrouille"), // i18n: off
        ("Déverrouiller", "Je déverrouille"), ("Activer", "J'active"), ("Désactiver", "Je désactive"), ("Appeler", "J'appelle"), // i18n: off
        ("Réinitialiser", "Je réinitialise"), ("Synchroniser", "Je synchronise"), ("Annuler", "J'annule"), ("Essuyer", "J'essuie"), // i18n: off
        ("Arrêter", "J'arrête"), // i18n: off
    ];
    let known = label.split_once(' ').and_then(|(verb, rest)| VERBS.iter().find(|(v, _)| *v == verb).map(|(_, said)| format!("{said} {rest}")));
    known.unwrap_or_else(|| label.to_owned())
}

/// Adds a phrase unless it is empty or already taken: the first one wins.
fn add(list: &mut Vec<(String, Target)>, seen: &mut HashSet<String>, phrase: &str, target: Target) {
    let phrase = spoken(phrase);
    if !phrase.is_empty() && seen.insert(phrase.clone()) {
        list.push((phrase, target));
    }
}

fn build(file: &VoiceFile, destinations: &[Destination], shortcuts: &[Shortcut], catalog: &Catalog, system: Option<&str>) -> Vocab {
    let own = |id: &str| file.phrases.get(id);
    let mut vocab = Vocab {
        word: (file.settings.trigger == Trigger::Word).then(|| spoken(&file.settings.word)),
        verbs: ROUTE_VERBS.map(spoken).to_vec(),
        ..Vocab::default()
    };
    let mut seen = HashSet::new();
    // The player's phrases come first: they win over a default one.
    for (i, c) in COMMANDS.iter().enumerate() {
        own(c.id).into_iter().flatten().for_each(|p| add(&mut vocab.commands, &mut seen, p, Target::Command(i)));
    }
    for s in shortcuts {
        match own(&s.id) {
            Some(list) => list.iter().for_each(|p| add(&mut vocab.commands, &mut seen, p, Target::Shortcut(s.id.clone()))),
            None => add(&mut vocab.commands, &mut seen, &s.name, Target::Shortcut(s.id.clone())),
        }
    }
    for (i, c) in COMMANDS.iter().enumerate().filter(|(_, c)| own(c.id).is_none()) {
        c.phrases.iter().for_each(|p| add(&mut vocab.commands, &mut seen, p, Target::Command(i)));
    }

    let mut seen = HashSet::new();
    for d in destinations {
        let node = catalog.find(&d.node).filter(|n| n.kind != "system");
        if d.folder && node.is_none() {
            continue;
        }
        let target = node.map_or_else(|| Target::Favorite(d.id.clone()), |n| Target::Place(n.id.clone()));
        match own(&d.id) {
            Some(list) => list.iter().for_each(|p| add(&mut vocab.places, &mut seen, p, target.clone())),
            None => [d.name.clone(), short(&d.name)].iter().for_each(|p| add(&mut vocab.places, &mut seen, p, target.clone())),
        }
    }
    // The catalog: all of the player's system, but only the main stops of the others, since too many
    // names make the recognizer mix them up.
    const KINDS: [&str; 6] = ["city", "station", "planet", "moon", "outpost", "poi"];
    let mut places: Vec<(bool, usize, &Node)> = catalog
        .nodes
        .iter()
        .filter_map(|n| {
            let kind = KINDS.iter().position(|k| *k == n.kind)?;
            let elsewhere = system.is_some() && catalog.system_of(&n.id) != system;
            (kind < 4 || !elsewhere).then_some((elsewhere, kind, n))
        })
        .collect();
    places.sort_by_key(|(elsewhere, kind, _)| (*elsewhere, *kind));
    let said: Vec<(Vec<String>, &Node)> = places.iter().map(|(_, _, n)| (names(n, catalog), *n)).collect();
    // Full names first, so a short one never hides another place's.
    for (list, n) in &said {
        add(&mut vocab.places, &mut seen, &list[0], Target::Place(n.id.clone()));
    }
    for (list, n) in &said {
        list[1..].iter().for_each(|p| add(&mut vocab.places, &mut seen, p, Target::Place(n.id.clone())));
    }
    vocab
}

/// The first jump point to take from a system to another.
fn gate<'a>(catalog: &'a Catalog, from: &str, to: &str) -> Option<&'a Node> {
    let systems: HashMap<String, &str> = catalog.nodes.iter().filter(|n| n.kind == "system").map(|n| (compact(&n.name), n.id.as_str())).collect();
    let mut seen = HashSet::from([from.to_owned()]);
    let mut queue = std::collections::VecDeque::from([(from.to_owned(), None)]);
    while let Some((at, first)) = queue.pop_front() {
        for g in catalog.nodes.iter().filter(|n| !n.gateway.is_empty() && catalog.system_of(&n.id) == Some(at.as_str())) {
            let Some(next) = systems.get(&compact(&g.gateway)) else { continue };
            let first = first.or(Some(g));
            if *next == to {
                return first;
            }
            if seen.insert((*next).to_owned()) {
                queue.push_back(((*next).to_owned(), first));
            }
        }
    }
    None
}

/// The system the player is in, by its catalog id.
fn current_system(catalog: &Catalog, snapshot: Option<&str>) -> Option<String> {
    let snapshot: Value = serde_json::from_str(snapshot?).ok()?;
    let place = snapshot["data"]["pilot"]["location"][0].as_str().map(compact)?;
    catalog.nodes.iter().find(|n| n.kind == "system" && compact(&n.name) == place).map(|n| n.id.clone())
}

// MARK: - Running a command

/// What to send for a state wanted: an action, or nothing when it is already so.
fn choose(on: Option<&str>, off: Option<&str>, toggle: Option<&str>, want: bool, now: Option<bool>) -> Result<Option<String>, String> {
    if let Some(action) = if want { on } else { off } {
        return Ok(Some(action.to_owned()));
    }
    match (toggle, now) {
        // Only a toggle: pressed blindly, it could do the opposite.
        (Some(_), Some(now)) if now == want => Ok(None),
        (Some(action), Some(_)) => Ok(Some(action.to_owned())),
        (Some(_), None) => Err("Le jeu ne donne pas l'état actuel : utilise la tuile".into()),
        (None, _) => Err("Action indisponible dans la situation actuelle (siège, mode…)".into()),
    }
}

/// The VTOL actions of the game's list, found as in web/actions.js: on, off, toggle.
fn vtol(actions: &[String]) -> [Option<&str>; 3] {
    let names: Vec<&str> = actions.iter().map(String::as_str).filter(|n| n.to_lowercase().contains("vtol")).collect();
    let find = |words: [&str; 4]| names.iter().copied().find(|n| n.split('_').any(|w| words.contains(&w)));
    let on = find(["on", "enable", "deploy", "activate"]);
    let off = find(["off", "disable", "retract", "deactivate"]);
    let toggle = names.iter().copied().find(|n| n.contains("toggle")).or_else(|| names.iter().copied().find(|n| Some(*n) != on && Some(*n) != off));
    [on, off, toggle]
}

/// The game action a command sends; None when there is nothing to do. For the commands that are not
/// actions of the game's list (keys, routes), see `Voice::act`.
fn game_action(act: Act, actions: &[String], snapshot: &Value) -> Result<Option<String>, String> {
    let has = |name: &'static str| actions.iter().any(|a| a == name).then_some(name);
    match act {
        Act::Set(s, want) => choose(has(s.on), has(s.off), has(s.toggle), want, (s.now)(snapshot)),
        Act::PowerUp => match has("v_flightready") {
            Some(action) => Ok(Some(action.into())),
            None => game_action(Act::Set(&POWER, true), actions, snapshot),
        },
        Act::Vtol(want) => {
            let now = deployed(&vehicle(snapshot)["vtol"]);
            if now.is_none() {
                return Err("Ce vaisseau n'a pas de VTOL".into());
            }
            let [on, off, toggle] = vtol(actions);
            choose(on, off, toggle, want, now)
        }
        Act::Mode(name) => choose(has(name), None, None, true, None),
        Act::Foot(name, part) => {
            let found = has(name).or_else(|| actions.iter().map(String::as_str).find(|n| !n.starts_with("v_") && n.to_lowercase().contains(part)));
            choose(found, None, None, true, None)
        }
        _ => Err("Commande inconnue".into()),
    }
}

/// Why the game refused, as web/actions.js says it.
fn explain(reply: &TriggerReply) -> String {
    match reply.outcome {
        "unknownAction" => "Action inconnue de cette version du jeu",
        "mapInactive" => "Action indisponible dans la situation actuelle (siège, mode…)",
        "rateLimited" if reply.message.is_empty() => "Trop rapide : réessaie dans un instant",
        "filtered" => "Le jeu bloque cette action en ce moment (menu, cinématique…)",
        "notConnected" => "Le jeu n'est pas connecté",
        _ if reply.message.is_empty() => "Le jeu n'a pas pu exécuter l'action",
        _ => return reply.message.clone(),
    }
    .into()
}

// MARK: - Shared state

/// The last phrase heard, shown on the iPad.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Heard {
    /// Goes up with each phrase, and stays the same when its outcome arrives.
    pub n: u64,
    pub text: String,
    /// What it runs, or None.
    pub label: Option<String>,
    /// running, ok, failed, or unsure (not run).
    pub outcome: &'static str,
    pub message: String,
    pub confidence: u8,
}

/// What the recognizer's thread needs; `generation` changes with the rest.
#[derive(Clone, Default)]
pub struct Listening {
    pub generation: u64,
    /// None: closed microphone.
    pub vocab: Option<Arc<Vocab>>,
    /// The same phrases by their sounds, for the better voice.
    index: Option<Arc<Index<Target>>>,
    /// Virtual keys to hold while speaking; empty with a word.
    pub keys: Vec<u16>,
}

/// The better voice (speech.rs): absent, downloading, installing, ready, or failed (Windows' instead).
#[derive(Serialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
struct Better {
    state: &'static str,
    /// Percent downloaded.
    progress: u8,
    error: Option<String>,
}

impl Better {
    fn new(state: &'static str) -> Self {
        Self { state, ..Self::default() }
    }
}

pub struct Voice {
    better: Mutex<Better>,
    /// Jessica and Pierre, downloaded apart: absent, downloading or ready.
    more: Mutex<Better>,
    path: PathBuf,
    demo: bool,
    hub: Hub,
    nav: Arc<Nav>,
    power: Arc<Power>,
    catalog: Arc<catalog::Store>,
    file: Mutex<VoiceFile>,
    listening: Mutex<Listening>,
    /// off, starting, listening, error, unavailable or demo; and why.
    engine: Mutex<(&'static str, Option<String>)>,
    heard: Mutex<Option<Heard>>,
    /// What the PC has to say aloud.
    to_say: Mutex<Vec<String>>,
    state: watch::Sender<Arc<str>>,
}

impl Voice {
    /// Loads the settings, then listens when they say so.
    pub fn start(path: PathBuf, demo: bool, hub: Hub, nav: Arc<Nav>, power: Arc<Power>, catalog: Arc<catalog::Store>) -> Arc<Self> {
        let voice = Self::load(path, demo, hub, nav, power, catalog);
        #[cfg(windows)]
        if !demo {
            let (voice, runtime) = (voice.clone(), tokio::runtime::Handle::current());
            std::thread::Builder::new().name("voix".into()).spawn(move || sapi::run(&voice, &runtime)).expect("thread voix");
        }
        // The phrases follow the favorites, the shortcuts, the catalog and the system the player is in.
        let watching = voice.clone();
        tokio::spawn(async move {
            let (mut nav, mut catalog, mut snapshots) = (watching.nav.subscribe(), watching.catalog.subscribe(), watching.hub.snapshot.clone());
            let mut place = None;
            loop {
                tokio::select! {
                    changed = nav.changed() => if changed.is_err() { return },
                    changed = catalog.changed() => if changed.is_err() { return },
                    changed = snapshots.changed() => {
                        if changed.is_err() { return }
                        let now = current_system(&watching.catalog.catalog(), snapshots.borrow_and_update().as_deref());
                        // Unknown for a moment (loading, no telemetry): the last one holds.
                        if now.is_none() || now == place {
                            // The telemetry comes many times a second; the system hardly ever changes.
                            tokio::time::sleep(std::time::Duration::from_secs(1)).await;
                            continue;
                        }
                        place = now;
                    }
                }
                watching.rebuild(place.as_deref());
            }
        });
        #[cfg(windows)]
        if !demo {
            let (voice, runtime) = (voice.clone(), tokio::runtime::Handle::current());
            std::thread::Builder::new().name("voix améliorée".into()).spawn(move || speech::run(&voice, &runtime)).expect("thread voix");
        }
        voice
    }

    fn load(path: PathBuf, demo: bool, hub: Hub, nav: Arc<Nav>, power: Arc<Power>, catalog: Arc<catalog::Store>) -> Arc<Self> {
        let file = std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        let engine = if demo { "demo" } else if cfg!(windows) { "off" } else { "unavailable" };
        let better = if !demo && speech::installed(&speech::folder(&path)) { "ready" } else { "absent" };
        let more = if !demo && speech::more_installed(&speech::folder(&path)) { "ready" } else { "absent" };
        let voice = Arc::new(Self {
            better: Mutex::new(Better::new(better)),
            more: Mutex::new(Better::new(more)),
            path, demo, hub, nav, power, catalog,
            file: Mutex::new(file),
            listening: Mutex::default(),
            engine: Mutex::new((engine, None)),
            heard: Mutex::default(),
            to_say: Mutex::default(),
            state: watch::channel(Arc::from("")).0,
        });
        voice.rebuild(None);
        voice
    }

    /// The `{"type":"voice","data":...}` message, updated on every change.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.state.subscribe()
    }

    fn system(&self) -> Option<String> {
        current_system(&self.catalog.catalog(), self.hub.snapshot.borrow().as_deref())
    }

    /// Works the phrases out again. The recognizer is only told when they changed.
    fn rebuild(&self, system: Option<&str>) {
        let file = self.file.lock().unwrap().clone();
        let (destinations, shortcuts) = self.nav.lists();
        let vocab = file.settings.enabled.then(|| Arc::new(build(&file, &destinations, &shortcuts, &self.catalog.catalog(), system)));
        let keys = if file.settings.trigger == Trigger::Key { chord(&file.settings.key).unwrap_or_default() } else { Vec::new() };
        {
            let mut listening = self.listening.lock().unwrap();
            if listening.vocab != vocab || listening.keys != keys {
                let index = vocab.as_ref().map(|v| Arc::new(v.index()));
                *listening = Listening { generation: listening.generation + 1, vocab, index, keys };
            }
        }
        self.publish();
    }

    fn publish(&self) {
        let file = self.file.lock().unwrap().clone();
        let (destinations, shortcuts) = self.nav.lists();
        let row = |id: &str, group: &str, label: &str, default: Vec<String>| {
            let own = file.phrases.get(id);
            serde_json::json!({ "id": id, "group": group, "label": label, "phrases": own.unwrap_or(&default), "custom": own.is_some() })
        };
        let mut commands: Vec<Value> = COMMANDS.iter().map(|c| row(c.id, c.group, c.label, c.phrases.iter().map(|p| (*p).to_owned()).collect())).collect();
        commands.extend(shortcuts.iter().map(|s| row(&s.id, OWN, &s.name, vec![s.name.clone()])));
        commands.extend(destinations.iter().map(|d| {
            let mut said = vec![d.name.clone(), short(&d.name)];
            said.dedup();
            row(&d.id, FAVORITES, &d.name, said)
        }));
        let (state, error) = self.engine.lock().unwrap().clone();
        let places = self.listening.lock().unwrap().vocab.as_ref().map_or(0, |v| v.places.len());
        let message = serde_json::json!({
            "type": "voice",
            "data": {
                "settings": file.settings, "state": state, "error": error, "commands": commands,
                "places": places, "heard": *self.heard.lock().unwrap(),
                "better": *self.better.lock().unwrap(), "betterSize": speech::size() / 1_000_000, "voices": speech::VOICES,
                "more": *self.more.lock().unwrap(), "moreSize": speech::more_size() / 1_000_000, "moreVoices": speech::MORE_VOICES,
            }
        });
        let message: Arc<str> = Arc::from(message.to_string());
        self.state.send_if_modified(|now| {
            let changed = **now != *message;
            *now = message;
            changed
        });
    }

    fn change(&self, edit: impl FnOnce(&mut VoiceFile)) -> TriggerReply {
        let text = {
            let mut file = self.file.lock().unwrap();
            edit(&mut file);
            serde_json::to_string_pretty(&*file).unwrap_or_default()
        };
        self.rebuild(self.system().as_deref());
        match std::fs::write(&self.path, text) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(e) => TriggerReply::new("error", format!("Impossible d'enregistrer {} : {e}", self.path.display())),
        }
    }

    pub fn save_settings(&self, mut settings: Settings) -> TriggerReply {
        settings.word = settings.word.trim().chars().take(MAX_PHRASE).collect();
        if spoken(&settings.word).is_empty() {
            return TriggerReply::new("notAllowed", "Donne un mot d'appel (ex. OK)");
        }
        if chord(&settings.key).is_none() {
            return TriggerReply::new("notAllowed", format!("Touche inconnue : « {} »", settings.key));
        }
        settings.key = normalize_chord(&settings.key);
        self.change(|f| f.settings = settings)
    }

    /// The player's phrases for a command; None goes back to the default ones.
    pub fn save_phrases(&self, id: &str, phrases: Option<Vec<String>>) -> TriggerReply {
        let (destinations, shortcuts) = self.nav.lists();
        let known = COMMANDS.iter().any(|c| c.id == id) || shortcuts.iter().any(|s| s.id == id) || destinations.iter().any(|d| d.id == id);
        if !known {
            return TriggerReply::new("notAllowed", "Commande inconnue");
        }
        let phrases = phrases.map(|list| list.iter().map(|p| p.trim().to_owned()).filter(|p| !spoken(p).is_empty()).collect::<Vec<_>>());
        if phrases.iter().flatten().any(|p| p.chars().count() > MAX_PHRASE) || phrases.as_ref().is_some_and(|l| l.len() > MAX_PHRASES) {
            return TriggerReply::new("notAllowed", format!("{MAX_PHRASES} phrases de {MAX_PHRASE} caractères au maximum"));
        }
        self.change(|f| {
            match phrases {
                Some(list) => f.phrases.insert(id.to_owned(), list),
                None => f.phrases.remove(id),
            };
        })
    }

    /// `--demo` has no microphone: a phrase typed on the iPad stands for the one said.
    pub async fn simulate(self: &Arc<Self>, text: &str) -> TriggerReply {
        if !self.demo {
            return TriggerReply::new("notAllowed", "Réservé à la démo");
        }
        self.hear_freely(&[text.to_owned()], false).await;
        TriggerReply::new("ok", "")
    }

    // MARK: - The better voice

    fn set_better(&self, better: Better) {
        *self.better.lock().unwrap() = better;
        self.publish();
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    /// Whether it does the listening and the talking, instead of Windows.
    pub fn better(&self) -> bool {
        self.better.lock().unwrap().state == "ready"
    }

    pub fn better_dir(&self) -> PathBuf {
        speech::folder(&self.path)
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    /// It is there but doesn't work on this PC: Windows' takes over until the next start.
    pub fn give_up_better(&self, error: String) {
        self.set_better(Better { error: Some(error), ..Better::new("failed") });
    }

    /// Downloads it, then uses it at once.
    pub fn install_better(self: &Arc<Self>) -> TriggerReply {
        self.download(|v| &v.better, |_| {})
    }

    /// Downloads Jessica and Pierre, then takes that one.
    pub fn install_more(self: &Arc<Self>, n: u8) -> TriggerReply {
        if !(speech::VOICES..speech::VOICES + speech::MORE_VOICES.len() as u8).contains(&n) {
            return TriggerReply::new("notAllowed", "Voix inconnue");
        }
        self.download(|v| &v.more, move |v| {
            v.change(|f| f.settings.voice = n);
        })
    }

    /// Downloads one of the two parts, shown as it goes; `then` runs once it is there.
    fn download(self: &Arc<Self>, part: fn(&Self) -> &Mutex<Better>, then: impl FnOnce(&Self) + Send + 'static) -> TriggerReply {
        if !cfg!(windows) && !self.demo {
            return TriggerReply::new("notAllowed", "StarOS doit tourner sur le PC Windows du jeu.");
        }
        {
            let mut better = part(self).lock().unwrap();
            if better.state == "downloading" || better.state == "ready" {
                return TriggerReply::new("ok", "");
            }
            *better = Better::new("downloading");
        }
        self.publish();
        let voice = self.clone();
        tokio::spawn(async move {
            let set = |better: Better| {
                *part(&voice).lock().unwrap() = better;
                voice.publish();
            };
            let progress = |percent: u8| {
                if part(&voice).lock().unwrap().progress != percent {
                    set(Better { progress: percent, ..Better::new("downloading") });
                }
            };
            let more = std::ptr::eq(part(&voice), &voice.more);
            let done = if voice.demo {
                for percent in 0..=100 {
                    progress(percent); // nothing to download in the demo: only shown
                    tokio::time::sleep(std::time::Duration::from_millis(30)).await;
                }
                Ok(())
            } else if more {
                speech::install_more(&voice.better_dir(), |bytes| progress((bytes * 100 / speech::more_size()) as u8)).await
            } else {
                speech::install(&voice.better_dir(), |bytes| progress((bytes * 100 / speech::size()) as u8)).await
            };
            match done {
                Ok(()) => {
                    set(Better::new("ready"));
                    then(&voice);
                }
                Err(error) => {
                    tracing::warn!(%error, "voix améliorée");
                    set(Better { error: Some(format!("Téléchargement interrompu : {error}")), ..Better::new("absent") });
                }
            }
        });
        TriggerReply::new("ok", "")
    }

    /// Says a sentence on the PC, to choose the voice.
    pub fn try_voice(&self) -> TriggerReply {
        if !self.demo && !self.file.lock().unwrap().settings.enabled {
            return TriggerReply::new("notAllowed", "Active d'abord la commande vocale");
        }
        if !self.demo {
            self.to_say.lock().unwrap().push("Je sors le train. Route vers Everus Harbor.".into()); // i18n: off
        }
        TriggerReply::new("ok", "")
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    pub fn listening(&self) -> Listening {
        self.listening.lock().unwrap().clone()
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    pub fn take_said(&self) -> Vec<String> {
        std::mem::take(&mut *self.to_say.lock().unwrap())
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    pub fn speaker(&self) -> u8 {
        self.file.lock().unwrap().settings.voice
    }

    /// Whether these keys are down now.
    #[cfg_attr(not(windows), allow(dead_code))]
    pub fn held(&self, _keys: &[u16]) -> bool {
        #[cfg(windows)]
        return sapi::held(_keys);
        #[cfg(not(windows))]
        false
    }

    /// Only the word to say first, alone: the command follows.
    #[cfg_attr(not(windows), allow(dead_code))]
    pub fn is_call(&self, text: &str) -> bool {
        self.listening.lock().unwrap().index.as_ref().is_some_and(|i| i.is_word(text))
    }

    /// Whether the first reading of a sound is worth a second one.
    #[cfg_attr(not(windows), allow(dead_code))]
    pub fn doubtful(&self, text: &str, called: bool) -> bool {
        self.listening.lock().unwrap().index.as_ref().is_some_and(|i| !clear(&i.find(&[text], called)))
    }

    /// Runs what the readings of a sentence ask for, if they are close enough to a known phrase.
    /// `called`: the word to say first came just before.
    pub async fn hear_freely(self: &Arc<Self>, texts: &[String], called: bool) {
        let Some(index) = self.listening.lock().unwrap().index.clone() else { return };
        let Said::Phrase(target, score, ahead) = index.find(texts, called) else { return };
        // A sentence said to someone else, that only began with the word.
        if score < 0.61 {
            return;
        }
        let strictness = self.file.lock().unwrap().settings.strictness;
        let run = sure(&target, score, ahead, strictness);
        // The reading that has the most to say.
        let text = texts.iter().max_by_key(|t| t.len()).map_or("", String::as_str);
        self.answer(text, score, Some(target), run).await;
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    pub fn set_engine(&self, state: &'static str, error: Option<String>) {
        *self.engine.lock().unwrap() = (state, error);
        self.publish();
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    /// How sure the recognizer must be to run a command, 0 to 1.
    fn threshold(&self, target: &Target) -> f32 {
        let base = match self.file.lock().unwrap().settings.strictness {
            Strictness::Loose => 0.4,
            Strictness::Normal => 0.6,
            Strictness::Strict => 0.8,
        };
        if matches!(target, Target::Command(i) if COMMANDS[*i].risky) { base + 0.15 } else { base }
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    /// Runs what a phrase asks for, once.
    pub async fn hear(self: &Arc<Self>, text: &str, confidence: f32) {
        let Some(vocab) = self.listening.lock().unwrap().vocab.clone() else { return };
        if confidence < NOISE {
            return;
        }
        let target = vocab.understand(text);
        let run = target.as_ref().is_some_and(|t| confidence >= self.threshold(t));
        self.answer(text, confidence, target, run).await;
    }

    async fn answer(self: &Arc<Self>, text: &str, confidence: f32, target: Option<Target>, run: bool) {
        let mut heard = Heard {
            n: self.heard.lock().unwrap().as_ref().map_or(1, |h| h.n + 1),
            text: text.trim().to_owned(),
            label: target.as_ref().map(|t| self.label(t)),
            outcome: "running",
            message: String::new(),
            confidence: (confidence.clamp(0.0, 1.0) * 100.0).round() as u8,
        };
        let target = match target {
            Some(target) if run => target,
            other => {
                heard.outcome = "unsure";
                heard.message = if other.is_some() { "Pas assez sûr : répète la phrase" } else { "Phrase inconnue" }.into();
                self.show(heard);
                return;
            }
        };
        tracing::info!(phrase = %heard.text, confidence = heard.confidence, "commande vocale");
        self.say(&aloud(heard.label.as_deref().unwrap_or_default()));
        self.show(heard.clone());
        let reply = self.act(&target).await;
        heard.outcome = if reply.outcome == "ok" { "ok" } else { "failed" };
        heard.message = if reply.outcome == "ok" { reply.message.clone() } else { explain(&reply) };
        if heard.outcome == "failed" {
            self.say(&heard.message);
        }
        self.show(heard);
    }

    /// Shows it, unless a newer phrase came meanwhile.
    fn show(&self, heard: Heard) {
        {
            let mut last = self.heard.lock().unwrap();
            if last.as_ref().is_some_and(|l| l.n > heard.n) {
                return;
            }
            *last = Some(heard);
        }
        self.publish();
    }

    fn say(&self, text: &str) {
        if cfg!(windows) && !self.demo && self.file.lock().unwrap().settings.speak {
            self.to_say.lock().unwrap().push(text.to_owned());
        }
    }

    fn label(&self, target: &Target) -> String {
        let (destinations, shortcuts) = self.nav.lists();
        match target {
            Target::Command(i) => COMMANDS[*i].label.into(),
            Target::Shortcut(id) => shortcuts.into_iter().find(|s| s.id == *id).map(|s| s.name).unwrap_or_default(),
            Target::Favorite(id) => format!("Route vers {}", destinations.into_iter().find(|d| d.id == *id).map(|d| d.name).unwrap_or_default()),
            Target::Place(id) => match self.route_to(id) {
                Some((place, Some(gate))) => format!("Route vers {}, puis {}", gate.name, place.name),
                Some((place, None)) => format!("Route vers {}", place.name),
                None => "Lieu inconnu".into(),
            },
        }
    }

    /// The place, and the jump point to take first when it is in another system: the game plots no
    /// route out of the player's.
    fn route_to(&self, id: &str) -> Option<(Node, Option<Node>)> {
        let catalog = self.catalog.catalog();
        let node = catalog.find(id)?.clone();
        let (here, there) = (self.system(), catalog.system_of(id));
        let gate = match (here.as_deref(), there) {
            (Some(here), Some(there)) if here != there => gate(&catalog, here, there).cloned(),
            _ => None,
        };
        Some((node, gate))
    }

    async fn act(self: &Arc<Self>, target: &Target) -> TriggerReply {
        let act = match target {
            Target::Shortcut(id) => return self.nav.shortcut(id).await,
            Target::Favorite(id) => return self.nav.go(id).await,
            Target::Place(id) => {
                return match self.route_to(id) {
                    Some((place, gate)) => {
                        let to = gate.unwrap_or(place);
                        self.nav.go_to(&to.name, to.query()).await
                    }
                    None => TriggerReply::new("notAllowed", "Lieu absent du catalogue"),
                }
            }
            Target::Command(i) => COMMANDS[*i].act,
        };
        match act {
            Act::ViewReset => self.nav.view_reset().await,
            Act::HangarCall => self.nav.hangar_call().await,
            Act::RouteCancel => self.nav.cancel_route().await,
            Act::AfkStart(minutes) => self.nav.afk_start(minutes),
            Act::AfkStop => self.nav.afk_stop(),
            Act::Raise(system) => self.power.raise(system).await,
            Act::Lower(system) => self.power.lower(system).await,
            Act::Preset(system) => self.power.preset(system).await,
            Act::PowerSync => self.power.reset().await,
            _ => {
                let actions: Vec<String> = self.hub.actions.borrow().iter().map(|a| a.name.clone()).collect();
                let snapshot = self.hub.snapshot.borrow().as_deref().and_then(|s| serde_json::from_str(s).ok()).unwrap_or(Value::Null);
                match game_action(act, &actions, &snapshot) {
                    Ok(Some(action)) => self.trigger(action).await,
                    Ok(None) => TriggerReply::new("ok", "Déjà fait"),
                    Err(message) => TriggerReply::new("notAllowed", message),
                }
            }
        }
    }

    async fn trigger(&self, action: String) -> TriggerReply {
        let (reply, answer) = oneshot::channel();
        if self.hub.commands.send(Command { action, hold_ms: None, reply }).await.is_err() {
            return TriggerReply::new("notConnected", "Relais arrêté");
        }
        answer.await.unwrap_or_else(|_| TriggerReply::new("error", "Pas de réponse"))
    }
}

/// Speech recognition and voice of Windows (SAPI 5), on a thread of its own.
#[cfg(windows)]
mod sapi {
    use std::{
        sync::Arc,
        time::{Duration, Instant},
    };

    use windows::{
        core::{Interface, Result, HSTRING, PCWSTR, PWSTR},
        Win32::{
            Foundation::{HANDLE, WAIT_OBJECT_0},
            Media::Speech::*,
            System::{
                Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_ALL, COINIT_MULTITHREADED},
                Threading::WaitForSingleObject,
            },
        },
    };
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VkKeyScanW};

    use super::{Listening, Vocab, Voice};

    /// French (France).
    const FRENCH: u16 = 0x040C;
    const RULE: PCWSTR = windows::core::w!("staros");
    /// A phrase ends a little after the key is let go.
    const AFTER_KEY: Duration = Duration::from_millis(1500);
    const RETRY: Duration = Duration::from_secs(10);

    struct Engine {
        recognizer: ISpRecognizer,
        context: ISpRecoContext,
        grammar: ISpRecoGrammar,
        notify: HANDLE,
    }

    pub fn run(voice: &Arc<Voice>, runtime: &tokio::runtime::Handle) {
        // SAFETY: COM is set up for this thread only, which never ends; every object stays on it.
        let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
        let mut engine: Option<Engine> = None;
        let mut speaker: Option<ISpVoice> = None;
        let mut current = Listening::default();
        let mut retry_at: Option<Instant> = None;
        let mut key_seen: Option<Instant> = None;
        loop {
            if voice.better() {
                // The better voice does it all; the microphone is left to it.
                engine = None;
                current = Listening { generation: u64::MAX, ..Listening::default() };
                std::thread::sleep(Duration::from_millis(200));
                continue;
            }
            let wanted = voice.listening();
            if wanted.generation != current.generation || retry_at.is_some_and(|at| Instant::now() >= at) {
                retry_at = None;
                current = wanted;
                match &current.vocab {
                    None => {
                        engine = None; // closes the microphone
                        voice.set_engine("off", None);
                    }
                    Some(vocab) => match listen(&mut engine, vocab) {
                        Ok(()) => voice.set_engine("listening", None),
                        Err(message) => {
                            tracing::warn!(%message, "commande vocale");
                            engine = None;
                            retry_at = Some(Instant::now() + RETRY); // a microphone plugged in later
                            voice.set_engine("error", Some(message));
                        }
                    },
                }
            }
            if !current.keys.is_empty() && held(&current.keys) {
                key_seen = Some(Instant::now());
            }
            for text in voice.take_said() {
                if let Err(error) = say(&mut speaker, &text) {
                    tracing::warn!(%error, "voix de Windows");
                }
            }
            let Some(e) = &engine else {
                std::thread::sleep(Duration::from_millis(50));
                continue;
            };
            // SAFETY: the handle belongs to `context`, alive here.
            if unsafe { WaitForSingleObject(e.notify, 50) } != WAIT_OBJECT_0 {
                continue;
            }
            for (text, confidence) in phrases(&e.context) {
                if !current.keys.is_empty() && key_seen.is_none_or(|at| at.elapsed() > AFTER_KEY) {
                    continue; // not said to StarOS
                }
                let voice = voice.clone();
                runtime.spawn(async move { voice.hear(&text, confidence).await });
            }
        }
    }

    /// Every key of the shortcut is down.
    pub fn held(keys: &[u16]) -> bool {
        keys.iter().all(|&key| {
            let vk = match key {
                crate::nav::NUM_ENTER => 0x0D,
                // A character: the key that bears it.
                // SAFETY: plain Win32 calls without pointers.
                k if k >= crate::nav::CHARACTER => match unsafe { VkKeyScanW(k - crate::nav::CHARACTER) } {
                    -1 => return false,
                    found => (found & 0xFF) as u16,
                },
                k => k,
            };
            unsafe { GetAsyncKeyState(i32::from(vk)) < 0 }
        })
    }

    /// Opens the microphone if needed, and listens for these phrases.
    fn listen(engine: &mut Option<Engine>, vocab: &Vocab) -> std::result::Result<(), String> {
        if engine.is_none() {
            *engine = Some(open()?);
        }
        let e = engine.as_ref().expect("just opened");
        teach(e, vocab).map_err(|error| format!("Reconnaissance vocale de Windows : {error}"))
    }

    fn open() -> std::result::Result<Engine, String> {
        let failed = |error: windows::core::Error| format!("Reconnaissance vocale de Windows : {error}");
        // SAFETY: COM calls on objects of this thread; the pointers given are to live local variables.
        unsafe {
            let recognizer: ISpRecognizer = CoCreateInstance(&SpInprocRecognizer, None, CLSCTX_ALL).map_err(failed)?;
            let french = french().map_err(failed)?.ok_or(
                "La reconnaissance vocale française n'est pas installée : Paramètres de Windows › Heure et langue › Langue et région › Français › Options linguistiques › Reconnaissance vocale",
            )?;
            recognizer.SetRecognizer(&french).map_err(failed)?;
            let no_microphone = |error: windows::core::Error| {
                format!("Micro inaccessible : choisis un micro par défaut dans Windows et autorise les applications de bureau à l'utiliser (Confidentialité › Microphone). {error}")
            };
            recognizer.SetInput(&microphone().map_err(no_microphone)?, true).map_err(no_microphone)?;
            let context = recognizer.CreateRecoContext().map_err(failed)?;
            context.SetNotifyWin32Event().map_err(failed)?;
            let notify = context.GetNotifyEventHandle();
            // SPFEI(SPEI_RECOGNITION): the event's bit and the two check bits.
            let interest = (1u64 << SPEI_RECOGNITION.0) | (1 << 30) | (1 << 33);
            context.SetInterest(interest, interest).map_err(failed)?;
            let grammar = context.CreateGrammar(1).map_err(failed)?;
            grammar.ResetGrammar(FRENCH).map_err(failed)?;
            // A pause in the middle of a phrase (« lance la navigation vers… Everus »). Best effort.
            let _ = recognizer.SetPropertyNum(windows::core::w!("ComplexResponseSpeed"), 900);
            recognizer.SetRecoState(SPRST_ACTIVE).map_err(no_microphone)?;
            Ok(Engine { recognizer, context, grammar, notify })
        }
    }

    unsafe fn french() -> Result<Option<ISpObjectToken>> {
        let category: ISpObjectTokenCategory = CoCreateInstance(&SpObjectTokenCategory, None, CLSCTX_ALL)?;
        category.SetId(SPCAT_RECOGNIZERS, false)?;
        let list = category.EnumTokens(windows::core::w!("Language=40C"), PCWSTR::null())?;
        let mut token = None;
        // S_FALSE with nothing in `token` when the list is empty.
        list.Next(1, &mut token, None)?;
        Ok(token)
    }

    /// Windows' default microphone.
    unsafe fn microphone() -> Result<ISpObjectToken> {
        let category: ISpObjectTokenCategory = CoCreateInstance(&SpObjectTokenCategory, None, CLSCTX_ALL)?;
        category.SetId(SPCAT_AUDIOIN, false)?;
        let id = category.GetDefaultTokenId()?;
        let token: ISpObjectToken = CoCreateInstance(&SpObjectToken, None, CLSCTX_ALL)?;
        let set = token.SetId(PCWSTR::null(), PCWSTR(id.0), false);
        CoTaskMemFree(Some(id.0 as *const _));
        set.map(|()| token)
    }

    /// Writes the grammar: [word] then a command, or a route verb and a place.
    fn teach(e: &Engine, vocab: &Vocab) -> Result<()> {
        // SAFETY: COM calls on objects of this thread; the pointers given are to live local variables.
        unsafe {
            let g: ISpGrammarBuilder = e.grammar.cast()?;
            // The recognizer must stand still while the rule changes.
            e.recognizer.SetRecoState(SPRST_INACTIVE)?;
            let mut start = SPSTATEHANDLE::default();
            g.GetRule(RULE, 0, (SPRAF_TopLevel.0 | SPRAF_Active.0 | SPRAF_Dynamic.0) as u32, true, &mut start)?;
            g.ClearRule(start)?;
            let end = SPSTATEHANDLE::default();
            let link = |from: SPSTATEHANDLE, to: SPSTATEHANDLE, words: &str| {
                g.AddWordTransition(from, to, &HSTRING::from(words), windows::core::w!(" "), SPWT_LEXICAL, 1.0, std::ptr::null())
            };
            let mut ready = start;
            if let Some(word) = &vocab.word {
                g.CreateNewState(start, &mut ready)?;
                link(start, ready, word)?;
            }
            let mut place = SPSTATEHANDLE::default();
            g.CreateNewState(start, &mut place)?;
            for verb in &vocab.verbs {
                link(ready, place, verb)?;
            }
            let (mut taught, mut last_error) = (0, None);
            let all = vocab.commands.iter().map(|(p, _)| (ready, p)).chain(vocab.places.iter().map(|(p, _)| (place, p)));
            for (from, phrase) in all {
                // One name the recognizer can't take must not silence the others.
                match link(from, end, phrase) {
                    Ok(()) => taught += 1,
                    Err(error) => {
                        tracing::warn!(%phrase, %error, "phrase refusée par la reconnaissance vocale");
                        last_error = Some(error);
                    }
                }
            }
            if let (0, Some(error)) = (taught, last_error) {
                return Err(error);
            }
            g.Commit(0)?;
            e.grammar.SetRuleState(RULE, std::ptr::null_mut(), SPRS_ACTIVE)?;
            e.recognizer.SetRecoState(SPRST_ACTIVE)?;
            tracing::info!(phrases = taught, "commande vocale à l'écoute");
            Ok(())
        }
    }

    /// The phrases recognized since the last call, with the recognizer's confidence (0 to 1).
    fn phrases(context: &ISpRecoContext) -> Vec<(String, f32)> {
        let mut out = Vec::new();
        loop {
            let mut event = SPEVENT::default();
            let mut count = 0;
            // SAFETY: room for one event; a recognition event owns the result in lParam, taken over (and
            // released) by `from_raw`; the phrase and the text are freed after they are read.
            unsafe {
                if context.GetEvents(1, &mut event, &mut count).is_err() || count == 0 {
                    return out;
                }
                let (id, kind) = (event._bitfield & 0xFFFF, event._bitfield >> 16);
                if kind != SPET_LPARAM_IS_OBJECT.0 || event.lParam.0 == 0 {
                    continue;
                }
                let object = windows::core::IUnknown::from_raw(event.lParam.0 as *mut _);
                if id != SPEI_RECOGNITION.0 {
                    continue;
                }
                let Ok(result) = object.cast::<ISpRecoResult>() else { continue };
                let mut text = PWSTR::null();
                // The whole phrase (SP_GETWHOLEPHRASE), as its words were given.
                if result.GetText(u32::MAX, u32::MAX, false, &mut text, None).is_err() || text.is_null() {
                    continue;
                }
                let words = text.to_string().unwrap_or_default();
                CoTaskMemFree(Some(text.0 as *const _));
                let confidence = match result.cast::<ISpPhrase>().and_then(|p| p.GetPhrase()) {
                    Ok(phrase) if !phrase.is_null() => {
                        let confidence = (*phrase).Base.Rule.SREngineConfidence;
                        CoTaskMemFree(Some(phrase as *const _));
                        confidence
                    }
                    _ => 0.0,
                };
                out.push((words, confidence));
            }
        }
    }

    /// Says it with Windows' voice, without waiting; a newer text cuts the one before.
    fn say(speaker: &mut Option<ISpVoice>, text: &str) -> Result<()> {
        // SAFETY: COM calls on an object of this thread; the text outlives the call, which copies it.
        unsafe {
            if speaker.is_none() {
                *speaker = Some(CoCreateInstance(&SpVoice, None, CLSCTX_ALL)?);
            }
            // Never read as XML: a place's name may hold any character.
            let flags = SPF_ASYNC.0 | SPF_PURGEBEFORESPEAK.0 | SPF_IS_NOT_XML.0;
            speaker.as_ref().expect("just made").Speak(&HSTRING::from(text), flags as u32, None)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{demo, hub, nav::Driver};

    fn node(id: &str, name: &str, kind: &str, parent: Option<&str>) -> Node {
        Node { id: id.into(), name: name.into(), kind: kind.into(), parent: parent.map(Into::into), ..Node::default() }
    }

    fn catalog() -> Catalog {
        let gateway = |id: &str, name: &str, parent: &str, to: &str| Node { gateway: to.into(), ..node(id, name, "station", Some(parent)) };
        Catalog {
            nodes: vec![
                node("s1", "Stanton", "system", None),
                node("s2", "Pyro", "system", None),
                node("s3", "Nyx", "system", None),
                node("p1", "Hurston", "planet", Some("s1")),
                node("c1", "Area18", "city", Some("s1")),
                node("st1", "Everus Harbor", "station", Some("p1")),
                Node { lagrange: 1, ..node("st2", "HUR-L1 Green Glade Station", "station", Some("p1")) },
                Node { alias: "Grim HEX".into(), ..node("st3", "Green Imperial Housing Exchange", "station", Some("s1")) },
                gateway("st4", "Pyro Gateway (Stanton)", "s1", "Pyro"),
                gateway("st5", "Nyx Gateway (Pyro)", "s2", "Nyx"),
                node("st6", "Ruin Station", "station", Some("s2")),
                node("st7", "Levski", "city", Some("s3")),
                node("o1", "Rustville", "outpost", Some("s2")),
            ],
            ..Catalog::default()
        }
    }

    fn vocab(file: &VoiceFile, system: Option<&str>) -> Vocab {
        build(file, &[], &[], &catalog(), system)
    }

    fn command(id: &str) -> Option<Target> {
        COMMANDS.iter().position(|c| c.id == id).map(Target::Command)
    }

    /// Measures the matching on what the engine wrote for known phrases: STAROS_HEARD is a folder with
    /// catalog.json and *.tsv files (expected phrase, or nothing, then the text heard).
    #[test]
    #[ignore = "needs recordings"]
    fn measure() {
        let dir = PathBuf::from(std::env::var("STAROS_HEARD").unwrap());
        let catalog: Catalog = serde_json::from_str(&std::fs::read_to_string(dir.join("catalog.json")).unwrap()).unwrap();
        let system = catalog.nodes.iter().find(|n| n.name == "Stanton").map(|n| n.id.clone());
        let vocab = build(&VoiceFile::default(), &[], &[], &catalog, system.as_deref());
        println!("{} commandes, {} lieux", vocab.commands.len(), vocab.places.len());
        let index = vocab.index();
        // STAROS_SETS="a b+c": files to measure; joined by +, readings of the same sounds, the next one only in doubt.
        let mut second = 0;
        let read = |name: &str| -> Vec<(String, String)> {
            std::fs::read_to_string(dir.join(format!("{name}.tsv"))).unwrap().lines().map(|l| {
                let mut c = l.split('\t').map(str::to_owned);
                (c.next().unwrap(), c.next().unwrap_or_default())
            }).collect()
        };
        for set in std::env::var("STAROS_SETS").unwrap().split(' ') {
            let takes: Vec<_> = set.split('+').map(read).collect();
            let (mut right, mut refused, mut wrong, mut quiet) = (0, 0, 0, 0);
            for i in 0..takes[0].len() {
                let mut texts: Vec<&str> = vec![&takes[0][i].1];
                if takes.len() > 1 && !clear(&index.find(&texts, false)) {
                    texts.push(&takes[1][i].1);
                    second += 1;
                }
                let want = vocab.understand(&takes[0][i].0);
                match index.find(&texts, false) {
                    Said::Phrase(got, score, ahead) if sure(&got, score, ahead, Strictness::Normal) => {
                        if want.as_ref() == Some(&got) { right += 1 } else { wrong += 1; println!("  FAUX {score:.2} {ahead:.2} {texts:?} -> {got:?} au lieu de {want:?}") }
                    }
                    said if want.is_some() => { refused += 1; println!("  refus {texts:?} : {said:?}") }
                    _ => quiet += 1,
                }
            }
            println!("SET {set} : {right} juste, {refused} à répéter, {wrong} faux, {quiet} ignorées à raison, {second} relues");
            second = 0;
        }
    }

    #[test]
    fn words() {
        assert_eq!(spoken("Area18"), "area dix huit");
        assert_eq!(spoken("OK, lance  la navigation vers… Everus !"), "ok lance la navigation vers everus");
        assert_eq!(spoken("Rod’s Fuel 'N Supplies"), "rod's fuel n supplies");
        for (n, said) in [("0", "zéro"), ("21", "vingt et un"), ("71", "soixante et onze"), ("80", "quatre vingt"), ("81", "quatre vingt un"), ("97", "quatre vingt dix sept"), ("04", "zéro quatre"), ("320", "trois deux zéro")] {
            assert_eq!(number(n), said);
        }
    }

    #[test]
    fn understands_routes() {
        let v = vocab(&VoiceFile::default(), Some("s1"));
        for (said, id) in [
            ("OK, lance la navigation vers Everus", "st1"),
            ("ok lance la navigation vers Everus Harbor", "st1"),
            ("ok route vers area 18", "c1"),
            ("ok cap sur hurston L 1", "st2"),
            ("ok cap sur green glade", "st2"),
            ("ok direction grim hex", "st3"),
            ("ok direction portail de pyro", "st4"),
            ("ok direction ruin station", "st6"),
        ] {
            assert_eq!(v.understand(said), Some(Target::Place(id.into())), "{said}");
        }
        assert_eq!(v.understand("lance la navigation vers Everus"), None, "without the word");
        assert_eq!(v.understand("ok everus"), None, "a place alone");
        assert_eq!(v.understand("ok route vers rustville"), None, "an outpost of another system");
        assert!(vocab(&VoiceFile::default(), Some("s2")).understand("ok route vers rustville").is_some());
    }

    #[test]
    fn understands_commands_and_own_phrases() {
        let mut file = VoiceFile::default();
        assert_eq!(vocab(&file, None).understand("OK sors le train"), command("gearDown"));
        file.settings.trigger = Trigger::Key;
        file.phrases.insert("gearDown".into(), vec!["Pattes dehors".into()]);
        file.phrases.insert("lock".into(), vec![]);
        let v = vocab(&file, None);
        assert_eq!(v.understand("pattes dehors"), command("gearDown"));
        assert_eq!(v.understand("sors le train"), None, "replaced");
        assert_eq!(v.understand("verrouille les portes"), None, "turned off");
    }

    #[test]
    fn default_phrases_are_distinct() {
        let mut seen = HashMap::new();
        for c in &COMMANDS {
            for p in c.phrases {
                assert_eq!(seen.insert(spoken(p), c.id), None, "« {p} » is used twice");
            }
        }
        assert_eq!(COMMANDS.iter().map(|c| c.id).collect::<HashSet<_>>().len(), COMMANDS.len());
    }

    #[test]
    fn says_what_it_does() {
        assert_eq!(aloud("Sortir le train"), "Je sors le train");
        assert_eq!(aloud("Route vers Everus Harbor"), "Route vers Everus Harbor");
        // Every label that begins with a verb is known.
        for c in &COMMANDS {
            let first = c.label.split(' ').next().unwrap();
            assert!(!(first.ends_with("er") || first.ends_with("ir") || first.ends_with("dre")) || aloud(c.label) != c.label, "{}", c.label);
        }
    }

    #[test]
    fn jump_points() {
        let c = catalog();
        assert_eq!(gate(&c, "s1", "s3").map(|n| n.id.as_str()), Some("st4"), "by way of Pyro");
        assert_eq!(gate(&c, "s2", "s3").map(|n| n.id.as_str()), Some("st5"));
        assert_eq!(gate(&c, "s3", "s1"), None);
    }

    #[test]
    fn a_toggle_never_does_the_opposite() {
        let toggle = ["v_toggle_landing_system".to_owned()];
        let state = |gear: &str| serde_json::json!({ "data": { "vehicle": { "gear": gear } } });
        let down = Act::Set(&GEAR, true);
        assert_eq!(game_action(down, &toggle, &state("retracted")), Ok(Some(toggle[0].clone())));
        assert_eq!(game_action(down, &toggle, &state("deployed")), Ok(None));
        assert!(game_action(down, &toggle, &Value::Null).is_err());
        assert!(game_action(down, &[], &state("retracted")).is_err());
        let both = ["v_deploy_landing_system".to_owned(), toggle[0].clone()];
        assert_eq!(game_action(down, &both, &Value::Null), Ok(Some(both[0].clone())));
        assert!(game_action(Act::Vtol(true), &["v_vtol_toggle".to_owned()], &Value::Null).is_err());
    }

    /// Every command of the list, said out loud to the demo, reaches the game or the macros.
    #[tokio::test]
    async fn runs_every_command() {
        let dir = std::env::temp_dir().join(format!("staros-voice-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("nav.json"), r#"{"destinations":[],"shortcuts":[{"id":"k1","name":"Scanner","key":"V"}],
            "macro":{"slowness":0.5,"points":{"search":{"x":0.1,"y":0.1},"result":{"x":0.1,"y":0.2},"cancel":{"x":0.1,"y":0.3}}}}"#).unwrap();
        std::fs::write(dir.join("catalog.json"), serde_json::to_string(&catalog()).unwrap()).unwrap();
        let (publisher, hub) = hub::channel();
        let nav = Nav::load(dir.join("nav.json"), Driver::Simulated);
        let power = Power::load(dir.join("power.json"), nav.clone(), Some(hub.clone()));
        let places = catalog::Store::load(dir.join("catalog.json"));
        tokio::spawn(demo::run(publisher, false, nav.route()));
        let mut snapshots = hub.snapshot.clone();
        while snapshots.borrow_and_update().is_none() {
            snapshots.changed().await.unwrap();
        }
        let voice = Voice::load(dir.join("voice.json"), true, hub, nav.clone(), power, places);
        let last = || voice.heard.lock().unwrap().clone();

        voice.hear("ok sors le train", 1.0).await;
        assert_eq!(last(), None, "off by default");
        assert_eq!(voice.save_settings(Settings { enabled: true, ..Settings::default() }).outcome, "ok");
        for c in &COMMANDS {
            voice.hear(&format!("OK, {}", c.phrases[0]), 1.0).await;
            let heard = last().unwrap();
            assert_eq!((heard.outcome, heard.label.as_deref()), ("ok", Some(c.label)), "{} : {}", c.id, heard.message);
        }
        voice.hear("OK scanner", 1.0).await;
        assert_eq!(last().unwrap().outcome, "ok");
        voice.hear("OK, lance la navigation vers Everus", 1.0).await;
        assert_eq!(last().unwrap().label.as_deref(), Some("Route vers Everus Harbor"));
        assert_eq!(nav.route().borrow().as_deref(), Some("Everus Harbor"));

        // Cutting the engines asks for more certainty than the lights.
        voice.hear("ok allume les lumières", 0.65).await;
        assert_eq!(last().unwrap().outcome, "ok");
        voice.hear("ok coupe les moteurs", 0.65).await;
        assert_eq!(last().unwrap().outcome, "unsure");

        assert_eq!(voice.save_phrases("nope", None).outcome, "notAllowed");
        assert_eq!(voice.save_phrases("k1", Some(vec!["Balaye la zone".into()])).outcome, "ok");
        voice.hear("ok balaye la zone", 1.0).await;
        assert_eq!(last().unwrap().label.as_deref(), Some("Scanner"));
        std::fs::remove_dir_all(dir).ok();
    }
}
