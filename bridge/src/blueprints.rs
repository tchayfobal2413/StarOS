//! The crafting blueprints the player has received.
//!
//! The game writes each notification in its text log: "Received Blueprint: …". This reads that log
//! (`Game.log`, and the older ones it keeps in `logbackups`), read-only: no game asset and no game
//! memory. A blueprint received before the oldest log kept is not found: the player can tick it.
//! The full list comes from the community's Star Citizen Wiki API and is cached on the PC; without
//! it, the blueprints received are still listed. Nothing about the player is sent.

use std::collections::{BTreeMap, BTreeSet};
use std::io::{BufRead, BufReader, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::watch;

use crate::config::{channel_folders, find_game_folder};
use crate::hub::TriggerReply;

pub const BLUEPRINTS_FILE: &str = "staros-blueprints.json";
pub const LIST_FILE: &str = "staros-blueprints-list.json";
const API: &str = "https://api.star-citizen.wiki/api/blueprints";
const PAGE: usize = 200;
const MAX_PAGES: usize = 60;
/// How often the running game's log is read further.
const EVERY: Duration = Duration::from_secs(5);
/// The list changes with the game's versions only.
const LIST_AGE: u64 = 3 * 24 * 3600;

// MARK: - The game's log

/// "Blueprint" in the languages of the game (without accents).
const NOUNS: [&str; 9] = ["blueprint", "schema", "bauplan", "blaupause", "plano", "esquema", "progetto", "schemat", "plan "];
const VERBS: [&str; 11] = ["receiv", "recu", "obten", "recib", "erhalt", "ricevut", "otrzyman", "acqui", "unlock", "debloqu", "aprend"];

fn fold(text: &str) -> String {
    text.to_lowercase()
        .chars()
        .map(|c| match c {
            'à' | 'â' | 'á' | 'ã' | 'ä' => 'a',
            'ç' => 'c',
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'í' | 'î' | 'ï' => 'i',
            'ó' | 'ô' | 'ö' | 'õ' => 'o',
            'ú' | 'û' | 'ü' | 'ù' => 'u',
            '\u{a0}' | '\u{202f}' => ' ',
            c => c,
        })
        .collect()
}

/// The blueprint a log line says was received, and when (Unix ms):
/// `<2026-03-26T17:15:41.684Z> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: Defiance Helmet: " [23] …`
/// Only the words before the colon depend on the game's language.
fn received(line: &str) -> Option<(String, u64)> {
    const START: &str = "Added notification \"";
    let from = line.find(START)? + START.len();
    let rest = &line[from..];
    // Item names can hold quotes: the text ends at the last one before the notification's number.
    let text = &rest[..rest.rfind("\" [")?];
    let (label, name) = text.split_once(':')?;
    let label = format!("{} ", fold(label).trim());
    let about = label.split_whitespace().count() <= 5 && NOUNS.iter().any(|n| label.contains(n)) && VERBS.iter().any(|v| label.contains(v));
    let name = name.trim().trim_end_matches(':').trim();
    if !about || name.is_empty() || name.len() > 160 || name.starts_with('@') {
        return None;
    }
    Some((name.to_owned(), line.strip_prefix('<').and_then(time).unwrap_or(0)))
}

/// Unix ms of "2026-03-26T17:15:41.684Z…".
fn time(text: &str) -> Option<u64> {
    let n = |from: usize, to: usize| text.get(from..to)?.parse::<i64>().ok();
    let (y, m, d) = (n(0, 4)?, n(5, 7)?, n(8, 10)?);
    // Days since 1970 in the proleptic Gregorian calendar, years starting in March.
    let (y, m) = if m <= 2 { (y - 1, m + 9) } else { (y, m - 3) };
    let days = y * 365 + y / 4 - y / 100 + y / 400 + (m * 153 + 2) / 5 + d - 1 - 719_468;
    u64::try_from(((days * 24 + n(11, 13)?) * 60 + n(14, 16)?) * 60_000 + n(17, 19)? * 1000).ok()
}

/// Reads a log from `from`, up to its last whole line. Gives where it stopped.
fn read(path: &Path, from: u64, mut found: impl FnMut(String, u64)) -> std::io::Result<u64> {
    let mut file = std::fs::File::open(path)?;
    file.seek(SeekFrom::Start(from))?;
    let mut reader = BufReader::with_capacity(1 << 18, file);
    let (mut at, mut line) = (from, Vec::new());
    loop {
        line.clear();
        let n = reader.read_until(b'\n', &mut line)?;
        if line.last() != Some(&b'\n') {
            return Ok(at); // the game is still writing it
        }
        at += n as u64;
        // Most lines are about something else: looked at as bytes first.
        if line.windows(18).any(|w| w == b"Added notification") {
            if let Some((name, when)) = received(&String::from_utf8_lossy(&line)) {
                found(name, when);
            }
        }
    }
}

// MARK: - What is kept

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
struct Channel {
    /// Name in the game → when received (Unix ms; 0: ticked by the player, or unknown).
    names: BTreeMap<String, u64>,
    /// Unticked by the player, and when: only a later notification brings it back.
    removed: BTreeMap<String, u64>,
    /// Older logs already read.
    read: BTreeSet<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
struct Saved {
    /// LIVE, PTU…: each has its own character.
    channels: BTreeMap<String, Channel>,
}

impl Channel {
    fn add(&mut self, name: String, at: u64) -> bool {
        if self.removed.get(&name).is_some_and(|r| at <= *r) {
            return false;
        }
        self.removed.remove(&name);
        match self.names.get_mut(&name) {
            Some(first) => {
                let earlier = at > 0 && (*first == 0 || at < *first);
                if earlier { *first = at; }
                earlier
            }
            None => { self.names.insert(name, at); true }
        }
    }
}

/// A blueprint of the full list.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Entry {
    pub id: String,
    pub name: String,
    /// "Char_Armor_Torso"…
    pub kind: String,
    pub seconds: Option<f64>,
    /// Everyone has it.
    #[serde(rename = "default")]
    pub given: bool,
    pub needs: Vec<Need>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Need {
    pub name: String,
    pub scu: Option<f64>,
    pub count: Option<f64>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
struct List {
    updated_at: u64,
    entries: Vec<Entry>,
}

/// One blueprint of the API, whatever is missing from it.
fn entry(value: &Value) -> Option<Entry> {
    let output = &value["output"];
    let text = |v: &Value| v.as_str().map(str::trim).filter(|s| !s.is_empty()).map(str::to_owned);
    let first = |list: &[&Value]| list.iter().find_map(|v| text(v));
    let name = first(&[&value["output_name"], &output["name"], &value["name"]]).filter(|n| !n.starts_with('@') && !n.contains("PLACEHOLDER"))?;
    let id = first(&[&value["uuid"], &value["key"], &value["output_class"]]).unwrap_or_else(|| name.clone());
    let needs = value["ingredients"].as_array().into_iter().flatten().filter_map(|i| {
        Some(Need {
            name: first(&[&i["name"], &i["item"]["name"], &i["resource"]["name"]])?,
            scu: i["quantity_scu"].as_f64(),
            count: i["quantity"].as_f64(),
        })
    });
    Some(Entry {
        id,
        name,
        kind: first(&[&output["type"], &value["output_type"], &value["type"], &output["class"], &value["output_class"]]).unwrap_or_default(),
        seconds: value["craft_time_seconds"].as_f64(),
        given: value["is_available_by_default"].as_bool().unwrap_or(false),
        needs: needs.collect(),
    })
}

async fn download() -> Result<List, String> {
    let client = reqwest::Client::builder()
        .user_agent(concat!("StarOS-bridge/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;
    let mut entries: Vec<Entry> = Vec::new();
    let mut seen = BTreeSet::new();
    for page in 1..=MAX_PAGES {
        let response = client
            .get(format!("{API}?page%5Bsize%5D={PAGE}&page%5Bnumber%5D={page}"))
            .header("Accept", "application/json")
            .send().await.map_err(|e| e.to_string())?;
        if !response.status().is_success() {
            return Err(format!("HTTP {}", response.status()));
        }
        let body: Value = response.json().await.map_err(|e| e.to_string())?;
        let data = body["data"].as_array().or(body.as_array()).ok_or("réponse inattendue")?;
        let before = seen.len();
        entries.extend(data.iter().filter_map(entry).filter(|e| seen.insert(e.id.clone())));
        // Without a page count, goes on until a page brings nothing new.
        let last = ["last_page", "lastPage"].iter().find_map(|k| body["meta"][k].as_u64()).unwrap_or(u64::MAX);
        if data.is_empty() || seen.len() == before || page as u64 >= last {
            break;
        }
    }
    if entries.is_empty() {
        return Err("liste vide".into());
    }
    entries.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(List { updated_at: now_ms() / 1000, entries })
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

// MARK: - Shared state

#[derive(Default)]
struct Live {
    /// The channel that ran last.
    channel: Option<String>,
    /// Where the reading of each Game.log stopped.
    at: BTreeMap<PathBuf, u64>,
    /// Older logs left to read, for the web app to say so.
    left: usize,
    folder: bool,
    scanned: bool,
    error: Option<String>,
}

pub struct Store {
    path: PathBuf,
    list_path: PathBuf,
    saved: Mutex<Saved>,
    live: Mutex<Live>,
    list: RwLock<List>,
    json: RwLock<Arc<str>>,
    revision: AtomicU64,
    refreshing: AtomicBool,
    status: watch::Sender<Arc<str>>,
}

/// What the web app asks for.
#[derive(Deserialize, Debug)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Edit {
    /// The player ticks or unticks blueprints (the names under which the game or the list knows one).
    BlueprintMark { id: u64, channel: String, names: Vec<String>, owned: bool },
    /// Reads all the logs again.
    BlueprintScan { id: u64 },
    BlueprintList { id: u64 },
}

impl Store {
    pub fn load(path: PathBuf) -> Arc<Self> {
        let saved = std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        let list_path = path.with_file_name(LIST_FILE);
        let list = std::fs::read_to_string(&list_path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        let store = Arc::new(Self {
            path, list_path,
            saved: Mutex::new(saved),
            live: Mutex::default(),
            list: RwLock::default(),
            json: RwLock::new(Arc::from("[]")),
            revision: AtomicU64::new(now_ms()),
            refreshing: AtomicBool::new(false),
            status: watch::channel(Arc::from("")).0,
        });
        store.set_list(list);
        store.publish();
        store
    }

    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    /// The full list, served at /blueprints.json.
    pub fn json(&self) -> Arc<str> {
        self.json.read().unwrap().clone()
    }

    fn set_list(&self, list: List) {
        *self.json.write().unwrap() = Arc::from(serde_json::to_string(&list.entries).unwrap_or_default());
        *self.list.write().unwrap() = list;
        self.revision.fetch_add(1, Ordering::SeqCst);
    }

    fn publish(&self) {
        let message = {
            let (saved, live, list) = (self.saved.lock().unwrap(), self.live.lock().unwrap(), self.list.read().unwrap());
            let channels: BTreeMap<_, _> = saved.channels.iter().map(|(c, s)| (c, &s.names)).collect();
            serde_json::json!({ "type": "blueprints", "data": {
                "channel": live.channel, "channels": channels,
                "folder": live.folder, "scanned": live.scanned, "left": live.left,
                "list": { "count": list.entries.len(), "updatedAt": list.updated_at, "revision": self.revision.load(Ordering::SeqCst),
                          "loading": self.refreshing.load(Ordering::SeqCst), "error": live.error },
            } })
        };
        self.status.send_replace(Arc::from(message.to_string()));
    }

    fn save(&self) -> Result<(), String> {
        let text = serde_json::to_string_pretty(&*self.saved.lock().unwrap()).unwrap_or_default();
        std::fs::write(&self.path, text).map_err(|e| format!("Impossible d'enregistrer {} : {e}", self.path.display()))
    }

    /// Reads what is new in the logs of every channel. Blocking.
    fn scan(&self, root: &Path) {
        let folders = channel_folders(root);
        let mut changed = {
            let mut live = self.live.lock().unwrap();
            let last = folders.first().map(|(name, _)| name.clone());
            let changed = live.channel != last || !live.folder;
            (live.channel, live.folder) = (last, true);
            changed
        };
        let mut fresh = false; // something to save
        let mut backups = Vec::new();
        for (channel, dir) in &folders {
            let log = dir.join("Game.log");
            let size = std::fs::metadata(&log).map_or(0, |m| m.len());
            let from = self.live.lock().unwrap().at.get(&log).copied().unwrap_or(0);
            // The game starts a new log at each run.
            let from = if size < from { 0 } else { from };
            if size > from {
                let mut names = Vec::new();
                if let Ok(at) = read(&log, from, |name, when| names.push((name, when))) {
                    self.live.lock().unwrap().at.insert(log, at);
                }
                fresh |= self.found(channel, names);
            }
            let known = self.saved.lock().unwrap().channels.get(channel).map(|c| c.read.clone()).unwrap_or_default();
            for file in std::fs::read_dir(dir.join("logbackups")).into_iter().flatten().flatten() {
                let name = file.file_name().to_string_lossy().into_owned();
                if name.to_lowercase().ends_with(".log") && !known.contains(&name) {
                    backups.push((channel, name, file.path()));
                }
            }
        }
        let total = backups.len();
        for (i, (channel, name, path)) in backups.into_iter().enumerate() {
            if i % 10 == 0 {
                self.live.lock().unwrap().left = total - i;
                self.publish();
            }
            let mut names = Vec::new();
            if read(&path, 0, |name, when| names.push((name, when))).is_ok() {
                self.found(channel, names);
                self.saved.lock().unwrap().channels.entry(channel.clone()).or_default().read.insert(name);
                fresh = true;
            }
        }
        {
            let mut live = self.live.lock().unwrap();
            changed |= !live.scanned || live.left > 0;
            (live.scanned, live.left) = (true, 0);
        }
        if fresh {
            if let Err(error) = self.save() {
                tracing::warn!(%error, "blueprints");
            }
        }
        if fresh || changed {
            self.publish();
        }
    }

    fn found(&self, channel: &str, names: Vec<(String, u64)>) -> bool {
        if names.is_empty() {
            return false;
        }
        let mut saved = self.saved.lock().unwrap();
        let kept = saved.channels.entry(channel.to_owned()).or_default();
        names.into_iter().fold(false, |changed, (name, at)| kept.add(name, at) || changed)
    }

    /// Follows the game's logs, and keeps the full list up to date.
    pub async fn run(self: Arc<Self>, folder: String) {
        let store = self.clone();
        tokio::spawn(async move {
            loop {
                if now_ms() / 1000 > store.list.read().unwrap().updated_at + LIST_AGE {
                    store.refresh().await;
                }
                tokio::time::sleep(Duration::from_secs(3600)).await;
            }
        });
        let mut root = None;
        loop {
            let (store, configured) = (self.clone(), folder.clone());
            root = tokio::task::spawn_blocking(move || {
                let root = root.or_else(|| find_game_folder(&configured));
                match &root {
                    Some(root) => store.scan(root),
                    None if !store.live.lock().unwrap().scanned => {
                        store.live.lock().unwrap().scanned = true;
                        store.publish();
                    }
                    None => {}
                }
                root
            }).await.unwrap_or(None);
            // Looking through the drives for the game is not worth doing as often.
            tokio::time::sleep(if root.is_some() { EVERY } else { EVERY * 12 }).await;
        }
    }

    async fn refresh(&self) {
        if self.refreshing.swap(true, Ordering::SeqCst) {
            return;
        }
        self.publish();
        let error = match download().await {
            Ok(list) => {
                tracing::info!(blueprints = list.entries.len(), "liste des blueprints téléchargée (Star Citizen Wiki)");
                if let Err(error) = std::fs::write(&self.list_path, serde_json::to_string(&list).unwrap_or_default()) {
                    tracing::warn!(%error, "impossible d'enregistrer {}", self.list_path.display());
                }
                self.set_list(list);
                None
            }
            Err(error) => {
                tracing::warn!(%error, "liste des blueprints injoignable");
                Some(error)
            }
        };
        self.live.lock().unwrap().error = error;
        self.refreshing.store(false, Ordering::SeqCst);
        self.publish();
    }

    pub fn edit(self: &Arc<Self>, edit: Edit) -> (u64, TriggerReply) {
        let ok = TriggerReply::new("ok", "");
        match edit {
            Edit::BlueprintMark { id, channel, names, owned } => {
                let names: Vec<String> = names.iter().map(|n| n.trim().to_owned()).filter(|n| !n.is_empty() && n.len() <= 160).take(20).collect();
                let known = ["LIVE", "PTU", "EPTU", "TECH-PREVIEW", "HOTFIX"].contains(&channel.as_str());
                if names.is_empty() || !known {
                    return (id, TriggerReply::new("notAllowed", "Blueprint inconnu"));
                }
                {
                    let mut saved = self.saved.lock().unwrap();
                    let kept = saved.channels.entry(channel).or_default();
                    for name in names {
                        if owned {
                            kept.removed.remove(&name);
                            kept.names.entry(name).or_insert(0);
                        } else {
                            kept.names.remove(&name);
                            kept.removed.insert(name, now_ms());
                        }
                    }
                }
                self.publish();
                (id, self.save().map_or_else(|m| TriggerReply::new("error", m), |()| ok))
            }
            Edit::BlueprintScan { id } => {
                for channel in self.saved.lock().unwrap().channels.values_mut() {
                    channel.read.clear();
                }
                let mut live = self.live.lock().unwrap();
                live.at.clear();
                live.scanned = false;
                drop(live);
                self.publish();
                (id, ok)
            }
            Edit::BlueprintList { id } => {
                let store = self.clone();
                tokio::spawn(async move { store.refresh().await });
                (id, ok)
            }
        }
    }

    /// Something to look at without the game (`--demo`): invented items, never saved over a real list.
    pub fn demo(&self) {
        let need = |name: &str, scu: f64| Need { name: name.into(), scu: Some(scu), count: None };
        let entries = [
            ("Essai Casque léger", "Char_Armor_Helmet", true), ("Essai Torse léger", "Char_Armor_Torso", false),
            ("Essai Helmet Arctic", "Char_Armor_Helmet", false), ("Essai Core Arctic", "Char_Armor_Torso", false),
            ("Essai Arms Arctic", "Char_Armor_Arms", false), ("Essai Legs Arctic", "Char_Armor_Legs", false),
            ("Essai \"Nuit\" Pistol", "WeaponPersonal", false), ("Essai Rifle", "WeaponPersonal", false),
            ("Essai Sniper Rifle", "WeaponPersonal", false), ("Essai Rifle Magazine", "WeaponAttachment", true),
            ("Essai Backpack", "Char_Armor_Backpack", false), ("Essai Cooler S1", "Cooler", false),
            ("Essai Shield S2", "Shield", false), ("Essai Quantum Drive S1", "QuantumDrive", false),
        ];
        let entries = entries.iter().enumerate().map(|(i, (name, kind, given))| Entry {
            id: format!("demo-{i}"), name: (*name).into(), kind: (*kind).into(), seconds: Some(120.0 * (i + 1) as f64), given: *given,
            needs: vec![need("Fer", 0.04 * (i + 1) as f64), need("Titane", 0.02)],
        });
        self.set_list(List { updated_at: now_ms() / 1000, entries: entries.collect() });
        let day = 86_400_000;
        let names = ["Essai Helmet Arctic", "Essai Fusil", "Essai \"Nuit\" Pistol", "Essai Objet hors liste"];
        self.saved.lock().unwrap().channels = BTreeMap::from([("LIVE".into(), Channel {
            names: names.iter().enumerate().map(|(i, n)| ((*n).to_owned(), now_ms() - day * i as u64)).collect(), ..Channel::default()
        })]);
        let mut live = self.live.lock().unwrap();
        (live.channel, live.folder, live.scanned) = (Some("LIVE".into()), true, true);
        drop(live);
        self.publish();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line(text: &str) -> String {
        format!("<2026-03-26T17:15:41.684Z> [Notice] <SHUDEvent_OnNotification> Added notification \"{text}\" [23] to queue. New queue size: 1, MissionId: [0]\r\n")
    }

    #[test]
    fn reads_the_notifications_whatever_the_language() {
        let at = 1_774_545_341_000;
        let name = |text: &str| received(&line(text));
        assert_eq!(name("Received Blueprint: Defiance Helmet Tactical: "), Some(("Defiance Helmet Tactical".into(), at)));
        assert_eq!(name("Received Blueprint: Yubarev \"Mirage\" Pistol: "), Some(("Yubarev \"Mirage\" Pistol".into(), at)));
        assert_eq!(name("Schéma reçu\u{a0}: Casque Defiance : "), Some(("Casque Defiance".into(), at)));
        assert_eq!(name("Bauplan erhalten: Defiance Helm: ").unwrap().0, "Defiance Helm");
        assert_eq!(name("New Objective: Go to the blueprint: "), None);
        assert_eq!(name("Contract Accepted: Blueprint hunt: "), None);
        assert_eq!(received("<2026-03-26T17:15:41.684Z> Next notification \"Received Blueprint: X: \" [23]"), None, "said again when shown");
        assert_eq!(time("1970-01-01T00:00:01.000Z"), Some(1000));
        assert_eq!(time("2024-02-29T12:00:00Z"), Some(1_709_208_000_000));
    }

    fn message(s: &Store) -> Value {
        serde_json::from_str::<Value>(&s.subscribe().borrow().clone()).unwrap()["data"].clone()
    }

    #[test]
    fn follows_the_logs_and_keeps_the_players_corrections() {
        let root = std::env::temp_dir().join(format!("staros-bp-{}", std::process::id()));
        std::fs::remove_dir_all(&root).ok();
        let live = root.join("LIVE");
        std::fs::create_dir_all(live.join("logbackups")).unwrap();
        std::fs::write(live.join("logbackups/Game Build(1) 01 Jan 26.log"), line("Received Blueprint: Old Core: ")).unwrap();
        let log = live.join("Game.log");
        std::fs::write(&log, format!("start\n{}{}", line("Received Blueprint: A Helmet: "), "<2026-03-26T17:15:42Z> Added notification \"Received Blue")).unwrap();
        let path = root.join(BLUEPRINTS_FILE);
        let store = Store::load(path.clone());
        store.scan(&root);
        let names = |s: &Store| message(s)["channels"]["LIVE"].as_object().unwrap().keys().cloned().collect::<Vec<_>>();
        assert_eq!(names(&store), ["A Helmet", "Old Core"]);
        assert_eq!(message(&store)["channel"], "LIVE");
        // The line cut in the middle is read once whole.
        let mut text = std::fs::read_to_string(&log).unwrap();
        text.push_str("print: B Legs: \" [24] to queue.\n");
        std::fs::write(&log, &text).unwrap();
        store.scan(&root);
        assert_eq!(names(&store), ["A Helmet", "B Legs", "Old Core"]);
        // Unticked: reading everything again doesn't bring it back; ticked: kept.
        store.edit(Edit::BlueprintMark { id: 1, channel: "LIVE".into(), names: vec!["A Helmet".into()], owned: false });
        store.edit(Edit::BlueprintMark { id: 1, channel: "LIVE".into(), names: vec!["By hand".into()], owned: true });
        for c in store.saved.lock().unwrap().channels.values_mut() { c.read.clear(); }
        store.live.lock().unwrap().at.clear();
        store.scan(&root);
        assert_eq!(names(&store), ["B Legs", "By hand", "Old Core"]);
        // A new run of the game: a shorter log.
        std::fs::write(&log, line("Received Blueprint: C Arms: ")).unwrap();
        store.scan(&root);
        let again = Store::load(path);
        assert_eq!(names(&again), ["B Legs", "By hand", "C Arms", "Old Core"], "kept between runs");
        assert_eq!(store.edit(Edit::BlueprintMark { id: 1, channel: "../x".into(), names: vec!["a".into()], owned: true }).1.outcome, "notAllowed");
        std::fs::remove_dir_all(root).ok();
    }

    #[test]
    fn reads_the_list_even_incomplete() {
        let full = serde_json::json!({ "uuid": "u1", "key": "BP_X", "output_name": "Defiance Helmet", "output": { "name": "x", "type": "Char_Armor_Helmet" },
            "craft_time_seconds": 90, "is_available_by_default": true,
            "ingredients": [{ "name": "Iron", "quantity_scu": 0.04 }, { "name": "Gem", "quantity": 2 }, {}] });
        let e = entry(&full).unwrap();
        assert_eq!((e.id.as_str(), e.name.as_str(), e.kind.as_str(), e.given, e.needs.len()), ("u1", "Defiance Helmet", "Char_Armor_Helmet", true, 2));
        assert_eq!(entry(&serde_json::json!({ "output": { "name": "Only" } })).unwrap().id, "Only");
        assert_eq!(entry(&serde_json::json!({ "key": "no name" })), None);
        assert_eq!(serde_json::to_value(&e).unwrap()["default"], true);
    }
}
