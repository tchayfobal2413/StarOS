//! Mining: what a rock's radar signature means.
//!
//! When the player pings, the HUD shows one number per cluster of rocks: the signature of the rock
//! type times the number of rocks (4 Iron rocks: 4 × 4270 = 17080). CIG's SDK sends nothing about
//! mining, so the numbers are read from the screen (see `ocr.rs`) and decoded here with a table of
//! the rock types: signature, cluster size, what is inside (minerals with their share, resistance,
//! instability) and where they are found.
//!
//! The table comes from the Star Citizen Wiki API (https://api.star-citizen.wiki, data extracted from
//! the game files, with the game version it was taken from). The signatures are only on its location
//! pages, the composition in its commodity data: both are read and joined by the rock's key
//! (`MineableRock_AsteroidLegendary_Quantainium`). A copy made at build time is embedded, and the
//! bridge downloads a new one at most once a day (kept in `staros-mining.json`).
//!
//! Where to sell or refine comes from the UEX API (community prices, see catalog.rs).

use std::{
    collections::{HashMap, HashSet},
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex, RwLock,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use futures_util::{stream, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::watch;

pub const MINING_FILE: &str = "staros-mining.json";
const WIKI: &str = "https://api.star-citizen.wiki/";
const UEX: &str = "https://api.uexcorp.space/2.0/";
/// The table as it was when the bridge was built (`STAROS_WIKI_TEST=1 STAROS_WIKI_WRITE=1 cargo test wiki_live`).
const EMBEDDED: &str = include_str!("../data/mining.json");
/// Download a new table when the saved one is older than this.
const MAX_AGE: Duration = Duration::from_secs(24 * 3600);

// MARK: - The table

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Mineral {
    /// As the game names it: "Quantainium (Raw)".
    pub name: String,
    /// Share of the rock, in percent.
    pub min_percent: f64,
    pub max_percent: f64,
    pub quality_min: u32,
    pub quality_max: u32,
    pub resistance: f64,
    pub instability: f64,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Deposit {
    /// Rock type, named after its main mineral: "Quantainium".
    pub name: String,
    /// Radar signature of one rock.
    pub signature: u32,
    /// ship, vehicle (ROC) or fps (hand mining).
    pub method: String,
    /// common, uncommon, rare, epic or legendary.
    pub rarity: String,
    /// asteroid and/or surface.
    pub terrains: Vec<String>,
    /// Rocks per cluster.
    pub cluster_min: u32,
    pub cluster_max: u32,
    /// Main mineral first.
    pub minerals: Vec<Mineral>,
    /// Some places where it is found, most likely first.
    pub places: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Table {
    pub source: String,
    /// Game version the wiki took the data from, e.g. "4.10.3-LIVE.13165946".
    pub game_version: String,
    /// Unix seconds of the download.
    pub updated_at: u64,
    pub deposits: Vec<Deposit>,
}

/// One way to read a signature: `count` rocks of `deposits[deposit]`.
#[derive(Serialize, Clone, Copy, Debug, PartialEq)]
pub struct Match {
    pub deposit: usize,
    pub count: u32,
}

impl Table {
    /// Every rock type and count that gives exactly this signature, the likeliest first
    /// (ship rocks, then fewer rocks).
    pub fn decode(&self, value: u32) -> Vec<Match> {
        let mut found: Vec<Match> = self
            .deposits
            .iter()
            .enumerate()
            .filter(|(_, d)| d.signature > 0 && value.is_multiple_of(d.signature))
            .map(|(i, d)| Match { deposit: i, count: value / d.signature })
            .filter(|m| m.count >= 1 && m.count <= self.deposits[m.deposit].cluster_max.max(1))
            .collect();
        let rank = |m: &Match| (u8::from(self.deposits[m.deposit].method != "ship"), m.count);
        found.sort_by_key(rank);
        found
    }
}

// MARK: - From the wiki

fn num(v: &Value, key: &str) -> f64 {
    match v.get(key) {
        Some(Value::Number(n)) => n.as_f64().unwrap_or(0.0),
        Some(Value::String(s)) => s.parse().unwrap_or(0.0),
        _ => 0.0,
    }
}

fn text<'a>(v: &'a Value, key: &str) -> &'a str {
    v.get(key).and_then(Value::as_str).unwrap_or_default()
}

/// `MineableRock_AsteroidLegendary_Quantainium` → ("asteroid", "legendary").
fn terrain_and_rarity(key: &str) -> (String, String) {
    let middle = key.split('_').nth(1).unwrap_or_default();
    for terrain in ["Asteroid", "Surface"] {
        if let Some(rarity) = middle.strip_prefix(terrain) {
            return (terrain.to_lowercase(), rarity.to_lowercase());
        }
    }
    (String::new(), String::new())
}

fn method(group: &str) -> &'static str {
    match group {
        "SpaceShip_Mineables" => "ship",
        "GroundVehicle_Mineables" => "vehicle",
        "FPS_Mineables" => "fps",
        _ => "",
    }
}

/// The signature of each rock key on a wiki location page, and the game version of the page.
/// The page shows `<span … title="MineableRock_…">Iron Deposit</span> <span …>Signature: 4270</span>`.
pub fn parse_location_page(html: &str) -> (HashMap<String, u32>, Option<String>) {
    let mut found = HashMap::new();
    let mut rest = html;
    while let Some(at) = rest.find("title=\"MineableRock_") {
        let after = &rest[at + 7..];
        let Some(end) = after.find('"') else { break };
        let key = &after[..end];
        let window = &after[end..after.len().min(end + 800)];
        if let Some(s) = window.find("Signature: ") {
            let digits: String = window[s + 11..].chars().take_while(char::is_ascii_digit).collect();
            if let Ok(value) = digits.parse::<u32>() {
                found.entry(key.to_owned()).or_insert(value);
            }
        }
        rest = &after[end..];
    }
    let version = html.find("changelog/").map(|at| {
        html[at + 10..].chars().take_while(|c| !matches!(c, '"' | '\'' | '<' | ' ')).collect::<String>()
    });
    (found, version.filter(|v| !v.is_empty()))
}

/// What one rock key holds, gathered over the commodities' locations.
#[derive(Default)]
struct Rock {
    label: String,
    method: String,
    cluster: (u32, u32),
    minerals: Vec<Mineral>,
    /// (probability, place) of the locations it spawns at.
    places: Vec<(f64, String)>,
    /// A location page that shows its signature.
    location: String,
}

/// Reads the rocks out of the commodity details (`/api/commodities/{uuid}`).
fn collect_rocks(details: &[Value]) -> HashMap<String, Rock> {
    let mut rocks: HashMap<String, Rock> = HashMap::new();
    for detail in details {
        let data = detail.get("data").unwrap_or(detail);
        for location in data.get("locations").and_then(Value::as_array).into_iter().flatten() {
            let place = [text(location, "display_name"), text(location, "name")].into_iter().find(|s| !s.is_empty()).unwrap_or_default();
            for resource in location.get("resources").and_then(Value::as_array).into_iter().flatten() {
                let key = text(resource, "key");
                let method = method(text(resource, "group_name"));
                if !key.starts_with("MineableRock_") || method.is_empty() {
                    continue;
                }
                let rock = rocks.entry(key.to_owned()).or_default();
                rock.label = text(resource, "label").to_owned();
                rock.method = method.to_owned();
                if rock.location.is_empty() {
                    rock.location = text(location, "uuid").to_owned();
                }
                if let Some(c) = resource.get("clustering") {
                    let (min, max) = (num(c, "min_size") as u32, num(c, "max_size") as u32);
                    rock.cluster = if rock.cluster == (0, 0) { (min, max) } else { (rock.cluster.0.min(min), rock.cluster.1.max(max)) };
                }
                if !place.is_empty() {
                    rock.places.push((num(resource, "relative_probability_max"), place.to_owned()));
                }
                for m in resource.get("materials").and_then(Value::as_array).into_iter().flatten() {
                    let mineral = Mineral {
                        name: text(m, "name").to_owned(),
                        min_percent: num(m, "min_percentage"),
                        max_percent: num(m, "max_percentage"),
                        quality_min: num(m, "quality_min") as u32,
                        quality_max: num(m, "quality_max") as u32,
                        resistance: num(m, "resistance"),
                        instability: num(m, "instability"),
                    };
                    merge(&mut rock.minerals, mineral);
                }
            }
        }
    }
    rocks
}

/// Adds a mineral to a list, widening the ranges when it is already there (the same mineral comes
/// in several quality bands and locations).
fn merge(list: &mut Vec<Mineral>, m: Mineral) {
    if m.name.is_empty() {
        return;
    }
    match list.iter_mut().find(|x| x.name == m.name) {
        Some(x) => {
            x.min_percent = x.min_percent.min(m.min_percent);
            x.max_percent = x.max_percent.max(m.max_percent);
            x.quality_min = x.quality_min.min(m.quality_min);
            x.quality_max = x.quality_max.max(m.quality_max);
        }
        None => list.push(m),
    }
}

/// Joins the rocks with their signatures: one deposit per rock type and signature (asteroid and
/// surface rocks of a type usually share both).
pub fn build(details: &[Value], signatures: &HashMap<String, u32>, game_version: &str, updated_at: u64) -> Table {
    let rocks = collect_rocks(details);
    let mut deposits: Vec<Deposit> = Vec::new();
    let mut keys: Vec<&String> = rocks.keys().collect();
    keys.sort();
    for key in keys {
        let rock = &rocks[key];
        let Some(&signature) = signatures.get(key) else { continue };
        let (terrain, rarity) = terrain_and_rarity(key);
        let index = deposits.iter().position(|d| d.name == rock.label && d.signature == signature && d.method == rock.method);
        let deposit = match index {
            Some(i) => &mut deposits[i],
            None => {
                deposits.push(Deposit {
                    name: rock.label.clone(),
                    signature,
                    method: rock.method.clone(),
                    rarity: rarity.clone(),
                    cluster_min: rock.cluster.0,
                    cluster_max: rock.cluster.1,
                    ..Deposit::default()
                });
                deposits.last_mut().unwrap()
            }
        };
        if !terrain.is_empty() && !deposit.terrains.contains(&terrain) {
            deposit.terrains.push(terrain);
        }
        if deposit.rarity.is_empty() {
            deposit.rarity = rarity;
        }
        deposit.cluster_min = deposit.cluster_min.min(rock.cluster.0);
        deposit.cluster_max = deposit.cluster_max.max(rock.cluster.1);
        for m in &rock.minerals {
            merge(&mut deposit.minerals, m.clone());
        }
        let mut places = rock.places.clone();
        places.sort_by(|a, b| b.0.total_cmp(&a.0));
        for (_, p) in places {
            if deposit.places.len() < 8 && !deposit.places.contains(&p) {
                deposit.places.push(p);
            }
        }
    }
    for d in &mut deposits {
        // The rock's own mineral first, then the richest.
        let own = d.name.to_lowercase();
        d.minerals.sort_by(|a, b| {
            let a_own = a.name.to_lowercase().contains(&own);
            let b_own = b.name.to_lowercase().contains(&own);
            b_own.cmp(&a_own).then(b.max_percent.total_cmp(&a.max_percent))
        });
    }
    deposits.sort_by(|a, b| a.method.cmp(&b.method).reverse().then(a.signature.cmp(&b.signature)));
    Table { source: "Star Citizen Wiki".into(), game_version: game_version.to_owned(), updated_at, deposits }
}

fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent(concat!("StarOS-bridge/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())
}

async fn get_json(client: &reqwest::Client, url: &str) -> Result<Value, String> {
    let response = client.get(url).header("Accept", "application/json").send().await.map_err(|e| e.to_string())?;
    if !response.status().is_success() {
        return Err(format!("HTTP {} ({url})", response.status()));
    }
    response.json().await.map_err(|e| e.to_string())
}

/// Downloads the table from the wiki: the commodities, the details of those mined, then the
/// fewest location pages that show every rock's signature.
async fn download() -> Result<Table, String> {
    let client = client()?;
    let mut mined: Vec<String> = Vec::new();
    for page in 1..=10u64 {
        let url = format!("{WIKI}api/commodities?page%5Bsize%5D=200&page%5Bnumber%5D={page}");
        let body = get_json(&client, &url).await?;
        for c in body.get("data").and_then(Value::as_array).into_iter().flatten() {
            if c.get("is_mineable").and_then(Value::as_bool) == Some(true) {
                let link = text(c, "link");
                if !link.is_empty() {
                    mined.push(link.to_owned());
                }
            }
        }
        let last = body.pointer("/meta/last_page").and_then(Value::as_u64).unwrap_or(1);
        if page >= last {
            break;
        }
    }
    let details: Vec<Value> = stream::iter(mined.into_iter().map(|link| {
        let client = client.clone();
        async move { get_json(&client, &link).await }
    }))
        .buffer_unordered(6)
        .collect::<Vec<_>>()
        .await
        .into_iter()
        .collect::<Result<_, _>>()?;

    // Fewest location pages that cover every rock.
    let rocks = collect_rocks(&details);
    let mut by_location: HashMap<String, HashSet<String>> = HashMap::new();
    for detail in &details {
        let data = detail.get("data").unwrap_or(detail);
        for location in data.get("locations").and_then(Value::as_array).into_iter().flatten() {
            for resource in location.get("resources").and_then(Value::as_array).into_iter().flatten() {
                if rocks.contains_key(text(resource, "key")) {
                    by_location.entry(text(location, "uuid").to_owned()).or_default().insert(text(resource, "key").to_owned());
                }
            }
        }
    }
    let mut left: HashSet<String> = rocks.keys().cloned().collect();
    let mut pages = Vec::new();
    while !left.is_empty() {
        let Some((best, covered)) = by_location
            .iter()
            .map(|(l, keys)| (l.clone(), keys.intersection(&left).count()))
            .max_by_key(|(_, n)| *n)
            .filter(|(_, n)| *n > 0)
        else {
            break;
        };
        let _ = covered;
        left.retain(|k| !by_location[&best].contains(k));
        pages.push(best);
    }
    let htmls: Vec<Result<String, String>> = stream::iter(pages.into_iter().map(|uuid| {
        let client = client.clone();
        let url = format!("{WIKI}locations/{uuid}");
        async move {
            let response = client.get(&url).send().await.map_err(|e| e.to_string())?;
            response.text().await.map_err(|e| e.to_string())
        }
    }))
    .buffer_unordered(4)
    .collect()
    .await;
    let mut signatures = HashMap::new();
    let mut version = String::new();
    for html in htmls {
        let (found, v) = parse_location_page(&html?);
        signatures.extend(found);
        if version.is_empty() {
            version = v.unwrap_or_default();
        }
    }
    let now = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs());
    let table = build(&details, &signatures, &version, now);
    if table.deposits.iter().filter(|d| d.method == "ship").count() < 5 {
        return Err("le wiki n'a pas renvoyé les signatures attendues".into());
    }
    Ok(table)
}

// MARK: - Where to sell and refine (UEX)

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    pub terminal: String,
    pub system: String,
    /// aUEC per SCU, or the refinery's yield bonus in percent.
    pub value: f64,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Market {
    pub mineral: String,
    /// The refined commodity's name at UEX, when there is one.
    pub refined: Option<String>,
    /// Best buyers of the refined commodity.
    pub sell: Vec<Offer>,
    /// Best buyers of the raw ore (some buy it unrefined).
    pub sell_raw: Vec<Offer>,
    /// Refineries with the best yield for this ore.
    pub refineries: Vec<Offer>,
}

/// "Quantainium (Raw)", "Raw Ice", "Hephaestanite (R)" → "quantainium", "ice", "hephaestanite".
fn base_name(name: &str) -> String {
    let lower = name.to_lowercase();
    let mut s = lower.as_str();
    for suffix in [" (raw)", " (ore)", " (r)"] {
        s = s.strip_suffix(suffix).unwrap_or(s);
    }
    s = s.strip_prefix("raw ").unwrap_or(s);
    s.trim().to_owned()
}

fn offers(list: &[Value], id: i64, key: &str, limit: usize) -> Vec<Offer> {
    let mut found: Vec<Offer> = list
        .iter()
        .filter(|v| v.get("id_commodity").and_then(Value::as_i64) == Some(id) && num(v, key) > 0.0)
        .map(|v| Offer { terminal: text(v, "terminal_name").to_owned(), system: text(v, "star_system_name").to_owned(), value: num(v, key) })
        .collect();
    found.sort_by(|a, b| b.value.total_cmp(&a.value));
    found.dedup_by(|a, b| a.terminal == b.terminal);
    found.truncate(limit);
    found
}

#[derive(Default)]
struct UexCache {
    commodities: Option<(Instant, Arc<Vec<Value>>)>,
    yields: Option<(Instant, Arc<Vec<Value>>)>,
    markets: HashMap<String, (Instant, Market)>,
}

const UEX_TTL: Duration = Duration::from_secs(30 * 60);

async fn uex_list(client: &reqwest::Client, endpoint: &str) -> Result<Arc<Vec<Value>>, String> {
    let body = get_json(client, &format!("{UEX}{endpoint}")).await?;
    Ok(Arc::new(body.get("data").and_then(Value::as_array).cloned().unwrap_or_default()))
}

// MARK: - Live state

/// When the screen is read: on the mining and scanning seats (auto), always, or never.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Mode {
    Auto,
    On,
    Off,
}

/// A signature read on screen.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Reading {
    pub value: u32,
    /// Unix milliseconds.
    pub first_seen: u64,
    pub last_seen: u64,
    /// Times it was read (a reading seen once may be a misread).
    pub hits: u32,
}

/// What the screen reader is doing, for the web app.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ReaderState {
    /// off, waiting (not in a mining/scan seat, or the game not in front), reading, unavailable, error.
    pub state: &'static str,
    pub message: Option<String>,
}

pub fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

const KEEP: usize = 30;

pub struct Mining {
    path: PathBuf,
    table: RwLock<Arc<Table>>,
    json: RwLock<Arc<str>>,
    refreshing: AtomicBool,
    error: RwLock<Option<String>>,
    mode: Mutex<Mode>,
    operator: Mutex<Option<String>>,
    reader: Mutex<ReaderState>,
    readings: Mutex<Vec<Reading>>,
    /// The `{"type":"mining",...}` message.
    status: watch::Sender<Arc<str>>,
    /// Whether the screen should be read now.
    active: watch::Sender<bool>,
    cache: tokio::sync::Mutex<UexCache>,
}

impl Mining {
    /// Loads the saved table, or the one embedded in the executable.
    pub fn load(path: PathBuf) -> Arc<Self> {
        let saved: Option<Table> = std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str(&t).ok());
        let embedded: Table = serde_json::from_str(EMBEDDED).unwrap_or_default();
        let table = match saved {
            Some(s) if s.updated_at >= embedded.updated_at && !s.deposits.is_empty() => s,
            _ => embedded,
        };
        let mining = Arc::new(Self {
            path,
            json: RwLock::new(Arc::from(serde_json::to_string(&table).unwrap_or_default())),
            table: RwLock::new(Arc::new(table)),
            refreshing: AtomicBool::new(false),
            error: RwLock::new(None),
            mode: Mutex::new(Mode::Auto),
            operator: Mutex::new(None),
            reader: Mutex::new(ReaderState { state: "off", message: None }),
            readings: Mutex::new(Vec::new()),
            status: watch::channel(Arc::from("")).0,
            active: watch::channel(false).0,
            cache: tokio::sync::Mutex::new(UexCache::default()),
        });
        mining.publish();
        mining
    }

    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    /// For the screen reader: whether to read now.
    pub fn active(&self) -> watch::Receiver<bool> {
        self.active.subscribe()
    }

    pub fn table(&self) -> Arc<Table> {
        self.table.read().unwrap().clone()
    }

    pub fn json(&self) -> Arc<str> {
        self.json.read().unwrap().clone()
    }

    fn publish(&self) {
        let table = self.table();
        let message = serde_json::json!({
            "type": "mining",
            "data": {
                "mode": *self.mode.lock().unwrap(),
                "operatorMode": *self.operator.lock().unwrap(),
                "active": *self.active.borrow(),
                "reader": *self.reader.lock().unwrap(),
                "readings": *self.readings.lock().unwrap(),
                "table": {
                    "state": if self.refreshing.load(Ordering::SeqCst) { "loading" } else if table.deposits.is_empty() { "empty" } else { "ready" },
                    "count": table.deposits.len(),
                    "gameVersion": table.game_version,
                    "updatedAt": table.updated_at,
                    "error": *self.error.read().unwrap(),
                },
            }
        });
        self.status.send_replace(Arc::from(message.to_string()));
    }

    fn update_active(&self) {
        let mode = *self.mode.lock().unwrap();
        let seat = matches!(self.operator.lock().unwrap().as_deref(), Some("mining" | "scanning"));
        let active = mode == Mode::On || (mode == Mode::Auto && seat);
        self.active.send_if_modified(|a| std::mem::replace(a, active) != active);
    }

    pub fn set_mode(&self, mode: Mode) {
        *self.mode.lock().unwrap() = mode;
        self.update_active();
        self.publish();
    }

    /// The seat's mode, from the telemetry (`mining`, `scanning`, …).
    pub fn set_operator(&self, mode: Option<String>) {
        {
            let mut current = self.operator.lock().unwrap();
            if *current == mode {
                return;
            }
            *current = mode;
        }
        self.update_active();
        self.publish();
    }

    pub fn set_reader(&self, state: &'static str, message: Option<String>) {
        let next = ReaderState { state, message };
        {
            let mut current = self.reader.lock().unwrap();
            if *current == next {
                return;
            }
            *current = next;
        }
        self.publish();
    }

    /// Numbers read on screen: keeps those that are signatures. Returns how many were.
    pub fn add_readings(&self, values: &[u32]) -> usize {
        let table = self.table();
        let now = now_ms();
        let mut kept = 0;
        {
            let mut readings = self.readings.lock().unwrap();
            for &value in values {
                if table.decode(value).is_empty() {
                    continue;
                }
                kept += 1;
                match readings.iter_mut().find(|r| r.value == value) {
                    Some(r) => {
                        r.last_seen = now;
                        r.hits += 1;
                    }
                    None => readings.push(Reading { value, first_seen: now, last_seen: now, hits: 1 }),
                }
            }
            readings.sort_by_key(|r| std::cmp::Reverse(r.last_seen));
            readings.truncate(KEEP);
        }
        if kept > 0 {
            self.publish();
        }
        kept
    }

    pub fn clear_readings(&self) {
        self.readings.lock().unwrap().clear();
        self.publish();
    }

    fn set_table(&self, table: Table) {
        let json = serde_json::to_string(&table).unwrap_or_default();
        if let Err(error) = std::fs::write(&self.path, &json) {
            tracing::warn!(%error, "impossible d'enregistrer {}", self.path.display());
        }
        *self.json.write().unwrap() = Arc::from(json);
        *self.table.write().unwrap() = Arc::new(table);
    }

    /// Downloads the table again when it is older than a day (or when `force`).
    pub async fn refresh(self: &Arc<Self>, force: bool) {
        let age = now_ms() / 1000 - self.table().updated_at.min(now_ms() / 1000);
        if !force && age < MAX_AGE.as_secs() {
            return;
        }
        if self.refreshing.swap(true, Ordering::SeqCst) {
            return;
        }
        self.publish();
        match download().await {
            Ok(table) => {
                tracing::info!(types = table.deposits.len(), version = %table.game_version, "signatures de minage téléchargées (wiki)");
                self.set_table(table);
                *self.error.write().unwrap() = None;
            }
            Err(error) => {
                tracing::warn!(%error, "signatures de minage indisponibles");
                *self.error.write().unwrap() = Some(format!("Wiki injoignable : {error}"));
            }
        }
        self.refreshing.store(false, Ordering::SeqCst);
        self.publish();
    }

    /// Where to sell and refine a mineral, from UEX (cached 30 min).
    pub async fn market(&self, mineral: &str) -> Result<Market, String> {
        let base = base_name(mineral);
        let mut cache = self.cache.lock().await;
        if let Some((at, market)) = cache.markets.get(&base) {
            if at.elapsed() < UEX_TTL {
                return Ok(market.clone());
            }
        }
        let client = client()?;
        let fresh = |slot: &Option<(Instant, Arc<Vec<Value>>)>| slot.as_ref().filter(|(at, _)| at.elapsed() < UEX_TTL).map(|(_, l)| l.clone());
        let commodities = match fresh(&cache.commodities) {
            Some(list) => list,
            None => {
                let list = uex_list(&client, "commodities").await?;
                cache.commodities = Some((Instant::now(), list.clone()));
                list
            }
        };
        let yields = match fresh(&cache.yields) {
            Some(list) => list,
            None => {
                let list = uex_list(&client, "refineries_yields").await?;
                cache.yields = Some((Instant::now(), list.clone()));
                list
            }
        };
        let find = |flag: &str| {
            commodities.iter().find(|c| base_name(text(c, "name")) == base && num(c, flag) == 1.0)
        };
        let raw = find("is_raw");
        let refined = find("is_refined");
        let id = |c: Option<&Value>| c.and_then(|c| c.get("id")).and_then(Value::as_i64);
        let mut market = Market { mineral: mineral.to_owned(), refined: refined.map(|c| text(c, "name").to_owned()), ..Market::default() };
        if let Some(id) = id(refined) {
            let prices = uex_list(&client, &format!("commodities_prices?id_commodity={id}")).await?;
            market.sell = offers(&prices, id, "price_sell", 5);
        }
        if let Some(id) = id(raw) {
            let prices = uex_list(&client, &format!("commodities_prices?id_commodity={id}")).await?;
            market.sell_raw = offers(&prices, id, "price_sell", 3);
            market.refineries = offers(&yields, id, "value", 5);
        }
        cache.markets.insert(base, (Instant::now(), market.clone()));
        Ok(market)
    }
}

/// The seat's mode in a snapshot message (`"operatorMode":"mining"`), without parsing it all.
pub fn operator_mode(snapshot: &str) -> Option<String> {
    let at = snapshot.find("\"operatorMode\":\"")? + 16;
    let end = snapshot[at..].find('"')?;
    Some(snapshot[at..at + end].to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn detail() -> Value {
        json!({ "data": { "name": "Quantainium (Raw)", "locations": [
            { "display_name": "Aberdeen", "uuid": "loc-a", "resources": [{
                "key": "MineableRock_SurfaceLegendary_Quantainium", "label": "Quantainium", "group_name": "SpaceShip_Mineables",
                "relative_probability_max": 0.02,
                "clustering": { "min_size": 2, "max_size": 2 },
                "materials": [
                    { "name": "Inert Materials", "min_percentage": 40, "max_percentage": 80, "quality_min": 0, "quality_max": 0, "resistance": 0, "instability": 0 },
                    { "name": "Quantainium (Raw)", "min_percentage": 10, "max_percentage": 20, "quality_min": 300, "quality_max": 600, "resistance": 0.3, "instability": 250 },
                    { "name": "Quantainium (Raw)", "min_percentage": 1, "max_percentage": 5, "quality_min": 600, "quality_max": 1000, "resistance": 0.3, "instability": 250 }
                ]
            }]},
            { "display_name": "Yela", "uuid": "loc-b", "resources": [
                { "key": "MineableRock_AsteroidCommon_Iron", "label": "Iron", "group_name": "SpaceShip_Mineables",
                  "relative_probability_max": 0.3, "clustering": { "min_size": 4, "max_size": 6 },
                  "materials": [{ "name": "Iron (Ore)", "min_percentage": 30, "max_percentage": 80 }] },
                { "key": "MineableRock_FPS_Hadanite", "label": "Hadanite", "group_name": "FPS_Mineables",
                  "clustering": { "min_size": 10, "max_size": 25 }, "materials": [{ "name": "Hadanite", "min_percentage": 100, "max_percentage": 100 }] }
            ]}
        ]}})
    }

    fn table() -> Table {
        let signatures = HashMap::from([
            ("MineableRock_SurfaceLegendary_Quantainium".to_owned(), 3170),
            ("MineableRock_AsteroidCommon_Iron".to_owned(), 4270),
            ("MineableRock_FPS_Hadanite".to_owned(), 3000),
        ]);
        build(&[detail()], &signatures, "4.10.3-LIVE", 9)
    }

    #[test]
    fn reads_a_location_page() {
        let html = r#"<a href="https://api.star-citizen.wiki/changelog/4.10.3-LIVE.13165946">v</a>
            <span class="text-sm font-semibold" title="MineableRock_AsteroidCommon_Iron">
                Iron
                                Deposit
                    </span>

                    <span class="badge badge-soft badge-sm">Signature: 4270</span>
            <span title="MineableRock_FPS_Hadanite">Hadanite Deposit</span><span>Signature: 3000</span>"#;
        let (found, version) = parse_location_page(html);
        assert_eq!(found["MineableRock_AsteroidCommon_Iron"], 4270);
        assert_eq!(found["MineableRock_FPS_Hadanite"], 3000);
        assert_eq!(version.as_deref(), Some("4.10.3-LIVE.13165946"));
    }

    #[test]
    fn builds_the_table() {
        let t = table();
        assert_eq!(t.deposits.len(), 3);
        let q = t.deposits.iter().find(|d| d.name == "Quantainium").unwrap();
        assert_eq!((q.signature, q.method.as_str(), q.rarity.as_str()), (3170, "ship", "legendary"));
        assert_eq!((q.cluster_min, q.cluster_max), (2, 2));
        assert_eq!(q.terrains, ["surface"]);
        assert_eq!(q.minerals[0].name, "Quantainium (Raw)", "own mineral first");
        assert_eq!((q.minerals[0].min_percent, q.minerals[0].max_percent), (1.0, 20.0), "quality bands merged");
        assert_eq!((q.minerals[0].quality_min, q.minerals[0].quality_max), (300, 1000));
        assert_eq!(q.places, ["Aberdeen"]);
        assert_eq!(t.deposits.last().unwrap().method, "fps", "ship rocks first");
    }

    #[test]
    fn decodes_signatures() {
        let t = table();
        let name = |m: &Match| t.deposits[m.deposit].name.clone();
        let iron = t.decode(17080);
        assert_eq!((name(&iron[0]), iron[0].count), ("Iron".to_owned(), 4));
        assert_eq!(t.decode(6340).iter().map(|m| (name(m), m.count)).collect::<Vec<_>>(), [("Quantainium".to_owned(), 2)]);
        assert!(t.decode(9510).is_empty(), "3 Quantainium rocks: more than its cluster");
        assert!(t.decode(4271).is_empty());
        // 12 000 = 4 Hadanite (hand mining); ship rocks would come first.
        assert_eq!(t.decode(12000).len(), 1);
    }

    #[test]
    fn keeps_only_signatures() {
        let path = std::env::temp_dir().join(format!("staros-mining-{}.json", std::process::id()));
        let mining = Mining::load(path.clone());
        mining.set_table(table());
        assert_eq!(mining.add_readings(&[17080, 1234, 17080, 6340]), 3);
        let readings = mining.readings.lock().unwrap().clone();
        assert_eq!(readings.len(), 2);
        assert_eq!(readings.iter().find(|r| r.value == 17080).unwrap().hits, 2);
        assert!(mining.subscribe().borrow().contains("\"value\":17080"));
        std::fs::remove_file(path).ok();
    }

    #[test]
    fn follows_the_seat() {
        let mining = Mining::load(std::env::temp_dir().join("staros-mining-seat.json"));
        let active = mining.active();
        assert!(!*active.borrow());
        mining.set_operator(Some("scanning".into()));
        assert!(*active.borrow());
        mining.set_operator(Some("flight".into()));
        assert!(!*active.borrow());
        mining.set_mode(Mode::On);
        assert!(*active.borrow());
        mining.set_mode(Mode::Off);
        mining.set_operator(Some("mining".into()));
        assert!(!*active.borrow());
        assert_eq!(operator_mode(r#"{"type":"snapshot","data":{"operatorMode":"mining","x":1}}"#).as_deref(), Some("mining"));
    }

    #[test]
    fn names_for_uex() {
        assert_eq!(base_name("Quantainium (Raw)"), "quantainium");
        assert_eq!(base_name("Raw Ice"), "ice");
        assert_eq!(base_name("Hephaestanite (R)"), "hephaestanite");
        assert_eq!(base_name("Iron (Ore)"), "iron");
    }

    /// Real download: `STAROS_WIKI_TEST=1 cargo test wiki_live -- --nocapture`; with
    /// `STAROS_WIKI_WRITE=1` it also refreshes the copy embedded in the executable (data/mining.json).
    #[tokio::test]
    async fn wiki_live() {
        if std::env::var("STAROS_WIKI_TEST").is_err() {
            return;
        }
        let table = download().await.expect("wiki reachable");
        println!("{} types de roches, jeu {}", table.deposits.len(), table.game_version);
        for d in &table.deposits {
            let main = d.minerals.first().map(|m| format!("{} {:.0}-{:.0}%", m.name, m.min_percent, m.max_percent)).unwrap_or_default();
            println!("  {:>5} {:<8} {:<10} {:<14} x{}-{} {:?} | {} | {}", d.signature, d.method, d.rarity, d.name, d.cluster_min, d.cluster_max, d.terrains, main, d.places.join(", "));
        }
        if std::env::var("STAROS_WIKI_WRITE").is_ok() {
            std::fs::write(concat!(env!("CARGO_MANIFEST_DIR"), "/data/mining.json"), serde_json::to_string_pretty(&table).unwrap()).unwrap();
        }
    }
}
