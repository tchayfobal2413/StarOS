//! The crafting blueprints the player has received.
//!
//! The game writes each notification in its text log: "Received Blueprint: …". This reads that log
//! (`Game.log`, and the older ones it keeps in `logbackups`), read-only: no game asset and no game
//! memory. A blueprint received before the oldest log kept is not found: the player can tick it.
//! The full list comes from the community's Star Citizen Wiki API and is cached on the PC; without
//! it, the blueprints received are still listed. The same API says which missions give each one: the
//! missions are cached with the list, and their details asked for when the player looks at a blueprint.
//! Nothing about the player is sent.

use std::collections::{BTreeMap, BTreeSet};
use std::io::{BufRead, BufReader, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use futures_util::{stream, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::watch;

use crate::blueprint_images::{Images, IMAGES_FILE};
use crate::config::{channel_folders, find_game_folder};
use crate::hub::TriggerReply;

pub const BLUEPRINTS_FILE: &str = "staros-blueprints.json";
pub const LIST_FILE: &str = "staros-blueprints-list.json";
const API: &str = "https://api.star-citizen.wiki/api/blueprints";
const MISSIONS: &str = "https://api.star-citizen.wiki/api/missions";
const PAGE: usize = 200;
const MAX_PAGES: usize = 60;
/// How often the running game's log is read further.
const EVERY: Duration = Duration::from_secs(5);
/// How many missions of a blueprint are looked at in detail.
const DETAILED: usize = 12;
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
    /// How many missions give it, of those in the game now (none: the list was saved before StarOS knew).
    pub missions: Option<usize>,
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
    /// The missions that give blueprints.
    missions: Vec<Mission>,
}

/// A mission that gives blueprints.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Mission {
    pub id: String,
    /// Without what the game fills in ("[TargetName]"): "…" instead.
    pub title: String,
    pub giver: Option<String>,
    pub illegal: bool,
    /// Can be offered in this version of the game.
    pub active: bool,
    pub once: bool,
    pub systems: Vec<String>,
    /// Reputation asked by the giver: the rank's name and its points.
    pub rank: Option<String>,
    pub points: f64,
    /// "Mercenary", "Hauling"…
    pub kind: Option<String>,
    /// Ids of the blueprints it can give.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub gives: Vec<String>,
}

/// What only the page of a mission says.
#[derive(Serialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
struct Details {
    /// The pools of blueprints: (chance from 0 to 1, ids).
    #[serde(skip)]
    pools: Vec<(f64, Vec<String>)>,
    kind: Option<String>,
    #[serde(skip)]
    standing: Option<(String, f64)>,
    /// Missions to do first: one of each group.
    before: Vec<Vec<String>>,
    bring: Vec<Need>,
}

fn text(value: &Value) -> Option<String> {
    value.as_str().map(str::trim).filter(|s| !s.is_empty() && !s.contains("PLACEHOLDER") && !s.contains("UNINITIALIZED")).map(str::to_owned)
}

/// A mission's title, without the parts the game fills in; empty when nothing else is left.
fn title(value: &Value) -> String {
    let raw = text(value).unwrap_or_default();
    let (mut out, mut rest) = (String::new(), raw.as_str());
    while let Some(from) = rest.find('[') {
        let Some(to) = rest[from..].find(']') else { break };
        out.push_str(&rest[..from]);
        out.push('…');
        rest = &rest[from + to + 1..];
    }
    out.push_str(rest);
    if out.chars().any(char::is_alphanumeric) { out } else { String::new() }
}

fn standing(value: &Value) -> Option<(String, f64)> {
    Some((text(&value["name"])?, value["min_reputation"].as_f64().unwrap_or(0.0)))
}

/// The id at the end of a link of the API.
fn link_id(value: &Value) -> Option<String> {
    value.as_str()?.rsplit('/').next().filter(|s| !s.is_empty()).map(str::to_owned)
}

fn items(value: &Value) -> impl Iterator<Item = &Value> {
    value.as_array().into_iter().flatten()
}

/// One mission of the API's list, if it gives blueprints.
fn mission(value: &Value) -> Option<Mission> {
    let gives: Vec<String> = items(&value["blueprints"]).filter_map(|b| link_id(&b["link"])).collect();
    if gives.is_empty() {
        return None;
    }
    let flag = |k: &str| value[k].as_bool().unwrap_or(false);
    let (rank, points) = standing(&value["min_standing"]).map_or((None, 0.0), |(n, p)| (Some(n), p));
    Some(Mission {
        id: text(&value["uuid"])?,
        title: title(&value["title"]),
        giver: text(&value["faction"]["name"]).or_else(|| text(&value["mission_giver"])),
        illegal: flag("illegal"),
        active: value["released"].as_bool().unwrap_or(true) && !flag("not_for_release"),
        once: flag("once_only"),
        systems: items(&value["star_systems"]).filter_map(text).collect(),
        rank, points,
        kind: text(&value["reward_scope"]).filter(|k| k != "Other"),
        gives,
    })
}

fn details(value: &Value) -> Details {
    Details {
        pools: items(&value["blueprints"]).map(|p| {
            (p["drop_chance"].as_f64().unwrap_or(1.0), items(&p["items"]).filter_map(|i| link_id(&i["blueprint_link"])).collect())
        }).collect(),
        kind: text(&value["mission_type"]),
        standing: standing(&value["reputation_prerequisite"]["min_standing"]),
        before: items(&value["prerequisite_groups"]).map(|g| {
            let mut titles: Vec<String> = items(&g["missions"]).map(|m| title(&m["title"])).filter(|t| !t.is_empty()).collect();
            titles.sort();
            titles.dedup();
            titles
        }).filter(|g| !g.is_empty()).collect(),
        bring: items(&value["hauling_orders"]).filter_map(|o| {
            let amount = |a: &str, b: &str| o[a].as_f64().or(o[b].as_f64()).filter(|n| *n > 0.0);
            Some(Need { name: text(&o["name"])?, scu: amount("min_scu", "max_scu"), count: amount("min_amount", "max_amount") })
        }).collect(),
    }
}

/// The missions that give a blueprint: those in the game first, then the least reputation asked.
fn missions_for<'a>(missions: &'a [Mission], id: &str) -> Vec<&'a Mission> {
    let mut found: Vec<&Mission> = missions.iter().filter(|m| m.gives.iter().any(|g| g == id)).collect();
    found.sort_by(|a, b| b.active.cmp(&a.active).then(a.points.total_cmp(&b.points)).then_with(|| a.title.cmp(&b.title)));
    found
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
        missions: None,
    })
}

fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent(concat!("StarOS-bridge/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())
}

async fn get(client: &reqwest::Client, url: String) -> Result<Value, String> {
    let response = client.get(url).header("Accept", "application/json").send().await.map_err(|e| e.to_string())?;
    if !response.status().is_success() {
        return Err(format!("HTTP {}", response.status()));
    }
    response.json().await.map_err(|e| e.to_string())
}

async fn download() -> Result<List, String> {
    let client = client()?;
    let mut entries: Vec<Entry> = Vec::new();
    let mut seen = BTreeSet::new();
    for page in 1..=MAX_PAGES {
        let body = get(&client, format!("{API}?page%5Bsize%5D={PAGE}&page%5Bnumber%5D={page}")).await?;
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
    Ok(List { updated_at: now_ms() / 1000, entries, missions: Vec::new() })
}

async fn download_missions() -> Result<Vec<Mission>, String> {
    let client = client()?;
    let mut missions = Vec::new();
    for page in 1..=MAX_PAGES {
        let body = get(&client, format!("{MISSIONS}?page%5Bsize%5D={PAGE}&page%5Bnumber%5D={page}")).await?;
        let data = body["data"].as_array().ok_or("réponse inattendue")?;
        missions.extend(data.iter().filter_map(mission));
        if data.is_empty() || page as u64 >= body["meta"]["last_page"].as_u64().unwrap_or(0) {
            break;
        }
    }
    if missions.is_empty() { Err("aucune mission".into()) } else { Ok(missions) }
}

/// A mission as shown for one blueprint.
fn how(mut mission: Mission, id: &str, details: Option<&Details>) -> Value {
    mission.gives.clear();
    if let Some((name, points)) = details.and_then(|d| d.standing.clone()) {
        (mission.rank, mission.points) = (Some(name), points);
    }
    let mut value = serde_json::to_value(&mission).unwrap_or_default();
    if let Some(d) = details {
        // The best pool that holds it.
        let pool = d.pools.iter().filter(|(_, ids)| ids.iter().any(|i| i == id)).max_by(|a, b| (a.0 / a.1.len() as f64).total_cmp(&(b.0 / b.1.len() as f64)));
        value["detailed"] = true.into();
        value["chance"] = pool.map(|p| p.0).into();
        value["among"] = pool.map(|p| p.1.len()).into();
        // Several contracts share a title: one that only asks for "itself" says nothing.
        value["before"] = d.before.iter().filter(|g| !g.contains(&mission.title)).map(|g| serde_json::json!(g)).collect();
        value["bring"] = serde_json::json!(d.bring);
        if d.kind.is_some() { value["kind"] = serde_json::json!(d.kind); }
    }
    value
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
    /// Missions already looked at, by id.
    details: Mutex<BTreeMap<String, Details>>,
    json: RwLock<Arc<str>>,
    revision: AtomicU64,
    refreshing: AtomicBool,
    status: watch::Sender<Arc<str>>,
    images: Images,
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
        // "demo-staros-blueprints.json" → "demo-staros-blueprints-images.json".
        let own = path.file_name().and_then(|n| n.to_str()).unwrap_or(BLUEPRINTS_FILE).replace(BLUEPRINTS_FILE, IMAGES_FILE);
        let images = Images::load(path.with_file_name(own));
        let store = Arc::new(Self {
            images,
            path, list_path,
            saved: Mutex::new(saved),
            live: Mutex::default(),
            list: RwLock::default(),
            details: Mutex::default(),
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

    fn set_list(&self, mut list: List) {
        if !list.missions.is_empty() {
            let mut counts: BTreeMap<&str, usize> = BTreeMap::new();
            for id in list.missions.iter().filter(|m| m.active).flat_map(|m| &m.gives) {
                *counts.entry(id).or_default() += 1;
            }
            for entry in &mut list.entries {
                entry.missions = Some(counts.get(entry.id.as_str()).copied().unwrap_or(0));
            }
        }
        self.details.lock().unwrap().clear();
        *self.json.write().unwrap() = Arc::from(serde_json::to_string(&list.entries).unwrap_or_default());
        *self.list.write().unwrap() = list;
        self.revision.fetch_add(1, Ordering::SeqCst);
    }

    /// How to get a blueprint: the missions that give it, served at /blueprint-how/{id}. The first ones
    /// come with what their own page says (`detailed`), when the wiki answers.
    pub async fn how(&self, id: &str) -> Value {
        let missions: Vec<Mission> = missions_for(&self.list.read().unwrap().missions, id).into_iter().cloned().collect();
        let unknown: Vec<String> = {
            let known = self.details.lock().unwrap();
            missions.iter().take(DETAILED).map(|m| m.id.clone()).filter(|m| !known.contains_key(m)).collect()
        };
        if let (false, Ok(client)) = (unknown.is_empty(), client()) {
            let found: Vec<_> = stream::iter(unknown).map(|mission| {
                let client = client.clone();
                async move { (get(&client, format!("{MISSIONS}/{mission}")).await, mission) }
            }).buffer_unordered(4).collect().await;
            let mut known = self.details.lock().unwrap();
            for (answer, mission) in found {
                match answer {
                    Ok(body) => { known.insert(mission, details(&body["data"])); }
                    Err(error) => tracing::warn!(%error, mission, "mission injoignable (Star Citizen Wiki)"),
                }
            }
        }
        let known = self.details.lock().unwrap();
        let mut shown: Vec<Value> = missions.into_iter().map(|m| { let details = known.get(&m.id); how(m, id, details) }).collect();
        // Their own page may ask for more reputation than the list says.
        let rank = |v: &Value| (v["active"] != true, v["points"].as_f64().unwrap_or(0.0));
        shown.sort_by(|a, b| { let (a, b) = (rank(a), rank(b)); a.0.cmp(&b.0).then(a.1.total_cmp(&b.1)) });
        Value::Array(shown)
    }

    fn publish(&self) {
        let message = {
            let (saved, live, list) = (self.saved.lock().unwrap(), self.live.lock().unwrap(), self.list.read().unwrap());
            let channels: BTreeMap<_, _> = saved.channels.iter().map(|(c, s)| (c, &s.names)).collect();
            serde_json::json!({ "type": "blueprints", "data": {
                "channel": live.channel, "channels": channels,
                "folder": live.folder, "scanned": live.scanned, "left": live.left, "images": self.images.count(), "near": self.images.near(),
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
                let old = {
                    let list = store.list.read().unwrap();
                    // A list saved before StarOS knew the missions is downloaded again.
                    now_ms() / 1000 > list.updated_at + LIST_AGE || list.missions.is_empty()
                };
                if old {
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

    /// Looks for the pictures of the whole list, whatever the player owns.
    pub async fn run_images(self: Arc<Self>) {
        loop {
            let names = self.list.read().unwrap().entries.iter().map(|e| e.name.clone()).collect();
            let wait = match self.images.look(names, || self.publish()).await {
                Ok(()) => 20,
                Err(error) => {
                    tracing::warn!(%error, "images des blueprints injoignables (Star Citizen Wiki)");
                    600
                }
            };
            tokio::time::sleep(Duration::from_secs(wait)).await;
        }
    }

    /// The picture of an item of the list, served at /blueprint-image?name=….
    pub async fn image(&self, name: &str) -> Option<Vec<u8>> {
        self.images.get(name).await
    }

    async fn refresh(&self) {
        if self.refreshing.swap(true, Ordering::SeqCst) {
            return;
        }
        self.publish();
        let error = match download().await {
            Ok(mut list) => {
                list.missions = download_missions().await.unwrap_or_else(|error| {
                    tracing::warn!(%error, "missions des blueprints injoignables : les anciennes sont gardées");
                    self.list.read().unwrap().missions.clone()
                });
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
            missions: None,
        });
        // Real names, for their pictures; nothing else is said of them.
        let real = [
            ("ADP-mk4 Core Woodland", "Char_Armor_Torso"), ("Karna Rifle", "WeaponPersonal"), ("Defiance Helmet", "Char_Armor_Helmet"),
            ("JS-300", "PowerPlant"), ("Arclight Pistol", "WeaponPersonal"), ("Morozov-SH Helmet Thule", "Char_Armor_Helmet"),
            ("Gallant Rifle Battery (45 cap)", "WeaponAttachment"), ("CF-337 Panther Repeater", "WeaponGun"),
            ("P4-AR Rifle Magazine (40 cap)", "WeaponAttachment"), ("Corbel Helmet", "Char_Armor_Helmet"), ("Snowfall", "Cooler"),
        ].map(|(name, kind)| Entry { id: format!("demo-{name}"), name: name.into(), kind: kind.into(), ..Entry::default() });
        let entries = entries.chain(real);
        let mission = |id: &str, title: &str, rank: Option<(&str, f64)>, gives: &[usize]| Mission {
            id: id.into(), title: title.into(), giver: Some("Essai Sécurité".into()), active: true, systems: vec!["Stanton".into(), "Pyro".into()],
            rank: rank.map(|r| r.0.into()), points: rank.map_or(0.0, |r| r.1), kind: Some("Mercenary".into()),
            gives: gives.iter().map(|i| format!("demo-{i}")).collect(), ..Mission::default()
        };
        let missions = vec![
            mission("demo-m1", "Essai Defend …", Some(("Contractor", 2200.0)), &[1, 3, 4, 5]),
            mission("demo-m2", "Essai Wikelo", None, &[7]),
            Mission { active: false, ..mission("demo-m3", "Essai Retired", None, &[1, 8]) },
        ];
        self.set_list(List { updated_at: now_ms() / 1000, entries: entries.collect(), missions });
        *self.details.lock().unwrap() = BTreeMap::from([
            ("demo-m1".into(), Details { pools: vec![(0.75, [1, 3, 4, 5].map(|i| format!("demo-{i}")).into())], before: vec![vec!["Essai Intro".into()]], ..Details::default() }),
            ("demo-m2".into(), Details { pools: vec![(1.0, vec!["demo-7".into()])], bring: vec![Need { name: "Essai Metal".into(), scu: None, count: Some(5.0) }], ..Details::default() }),
            ("demo-m3".into(), Details::default()),
        ]);
        let day = 86_400_000;
        let names = ["Karna Rifle", "ADP-mk4 Core Woodland", "Essai Helmet Arctic", "JS-300", "Defiance Helmet", "Essai Fusil", "Essai \"Nuit\" Pistol", "Essai Objet hors liste"];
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

    #[test]
    fn says_which_missions_give_a_blueprint() {
        let api = |id: &str, title: &str, points: f64, released: bool| serde_json::json!({ "uuid": id, "title": title, "faction": { "name": "Foxwell" },
            "released": released, "star_systems": ["Nyx"], "min_standing": { "name": "Contractor", "min_reputation": points },
            "reward_scope": "Other", "blueprints": [{ "name": "X", "uuid": "item", "link": "https://x/api/blueprints/b1" }] });
        assert_eq!(mission(&serde_json::json!({ "uuid": "m", "title": "Nothing" })), None);
        let missions: Vec<Mission> = [api("m1", "Defend [Location] from [TargetName|Last]", 2200.0, true), api("m2", "[Contractor|RecoverItemTitle]", 0.0, true), api("m3", "<= UNINITIALIZED =>", 0.0, false)]
            .iter().filter_map(mission).collect();
        assert_eq!(missions.iter().map(|m| m.title.as_str()).collect::<Vec<_>>(), ["Defend … from …", "", ""]);
        assert_eq!(missions_for(&missions, "b1").iter().map(|m| m.id.as_str()).collect::<Vec<_>>(), ["m2", "m1", "m3"]);
        assert!(missions_for(&missions, "b2").is_empty());
        let page = details(&serde_json::json!({ "mission_type": "Mercenary",
            "reputation_prerequisite": { "min_standing": { "name": "Sr. Contractor", "min_reputation": 5800 } },
            "blueprints": [{ "drop_chance": 1, "items": [{ "blueprint_link": "https://x/api/blueprints/b2" }] },
                           { "drop_chance": 0.75, "items": [{ "blueprint_link": "https://x/api/blueprints/b1" }, { "blueprint_link": "https://x/api/blueprints/b2" }] }],
            "prerequisite_groups": [{ "missions": [{ "title": "Intro" }, { "title": "Intro" }] }, { "missions": [] }],
            "hauling_orders": [{ "name": "Vanduul Metal", "min_amount": 5, "max_amount": 5 }, { "name": null, "max_amount": 1 }] }));
        let shown = how(missions[0].clone(), "b1", Some(&page));
        assert_eq!((shown["chance"].as_f64(), shown["among"].as_u64(), shown["rank"].as_str()), (Some(0.75), Some(2), Some("Sr. Contractor")));
        assert_eq!(shown["before"], serde_json::json!([["Intro"]]));
        assert_eq!((shown["bring"].as_array().unwrap().len(), shown["bring"][0]["count"].as_f64()), (1, Some(5.0)));
        assert_eq!(how(missions[0].clone(), "b1", None).get("detailed"), None, "the wiki didn't answer");
    }
}
