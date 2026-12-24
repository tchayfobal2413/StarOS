//! Star Map catalog: every place the game currently has (systems, planets, moons, stations, cities,
//! outposts, points of interest), as a tree the web app browses to pick destinations.
//!
//! CIG's SDK only gives the player's current location, so the list comes from the community UEX
//! API (https://uexcorp.space/api/documentation/, "free to use in any project"). It is fetched at
//! start and on request, and kept in `staros-catalog.json` next to the executable so it still works
//! offline or when UEX is down. Crowdsourced data: names may lag behind a patch.

use std::{
    collections::{HashMap, HashSet},
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, RwLock,
    },
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::watch;

use crate::{
    hub::TriggerReply,
    places::{compact, Edit, Places, PLACES_FILE, WORLDS},
};

pub const CATALOG_FILE: &str = "staros-catalog.json";
/// Start of the ids of the places shared by the players.
pub const SHARED: &str = "cm";
/// The documented host first, then the older one.
const BASES: [&str; 2] = ["https://api.uexcorp.uk/2.0/", "https://api.uexcorp.space/2.0/"];
const ENDPOINTS: [&str; 7] = ["star_systems", "planets", "moons", "space_stations", "cities", "outposts", "poi"];

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Node {
    /// Kind letter and UEX id: s68, p4, m74, st1, c1, o1, i1.
    pub id: String,
    pub name: String,
    /// system, planet, moon, station, city, outpost or poi.
    pub kind: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub parent: Option<String>,
    /// Short type shown under the name (e.g. "UGF", "Lagrange").
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub detail: String,
    /// Short name players use (e.g. "Grim HEX", "ARC-L1"), for the search.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub alias: String,
    /// What to type in the game's search when the name won't do (the game may be in another language).
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub search: String,
    /// Rank from the star (planets: Stanton I = 1) or around the planet (moons: Stanton I a = 1), for the map.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub order: u8,
    /// Lagrange point (1 to 5) of a station, from its orbit.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub lagrange: u8,
    /// Latitude and longitude on the ground, in degrees (north and east), when known.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub at: Option<[i16; 2]>,
    /// For a jump point: the system it leads to.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub gateway: String,
    /// The game's own id, for a place the player added or linked (see places.rs).
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub game: String,
    /// Other names the game gives it, linked by the player.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub names: Vec<String>,
    /// Added by the player.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub mine: bool,
}

impl Node {
    /// What the macro types in the game's Star Map to find this place.
    pub fn query(&self) -> &str {
        if self.search.is_empty() { bare(&self.name) } else { &self.search }
    }
}

/// "Stanton Gateway (Nyx)" → "Stanton Gateway": UEX tells apart places of the same name that way, but the
/// game's search finds nothing with it.
pub fn bare(name: &str) -> &str {
    match name.rfind(" (") {
        Some(i) if i > 0 && name.ends_with(')') => name[..i].trim_end(),
        _ => name,
    }
}

fn is_zero(n: &u8) -> bool {
    *n == 0
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Catalog {
    pub source: String,
    /// Unix seconds of the download.
    pub updated_at: u64,
    pub nodes: Vec<Node>,
}

impl Catalog {
    pub fn find(&self, id: &str) -> Option<&Node> {
        self.nodes.iter().find(|n| n.id == id)
    }

    /// The system a place is in.
    pub fn system_of(&self, id: &str) -> Option<&str> {
        let mut node = self.find(id)?;
        for _ in 0..8 {
            match node.parent.as_deref().and_then(|p| self.find(p)) {
                Some(parent) => node = parent,
                None => break,
            }
        }
        Some(&node.id)
    }
}

// MARK: - Places shared by the players

/// A place of the StarOS server (see online.rs): the world and the system by name.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct SharedPlace {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub id: Option<u64>,
    pub name: String,
    pub kind: String,
    pub parent: String,
    pub system: String,
}

/// Puts them on the map, but for those it already has.
fn add_shared(catalog: &mut Catalog, places: &[SharedPlace]) {
    for place in places {
        let (Some(id), true) = (place.id, ["station", "outpost", "poi"].contains(&place.kind.as_str())) else { continue };
        let named = |n: &Node, name: &str| compact(&n.name) == compact(name) || (!n.alias.is_empty() && compact(&n.alias) == compact(name));
        let Some(system) = catalog.nodes.iter().find(|n| n.kind == "system" && named(n, &place.system)).map(|n| n.id.clone()) else { continue };
        let inside = |n: &&Node| catalog.system_of(&n.id) == Some(&system);
        let world = catalog.nodes.iter().filter(|n| WORLDS.contains(&n.kind.as_str())).find(|n| named(n, &place.parent) && inside(n)).map(|n| n.id.clone());
        let known = catalog.nodes.iter().filter(|n| !WORLDS.contains(&n.kind.as_str())).any(|n| named(n, &place.name) && inside(&n));
        if known { continue; }
        catalog.nodes.push(Node {
            id: format!("{SHARED}{id}"), name: place.name.chars().take(80).collect(), kind: place.kind.clone(),
            parent: Some(world.unwrap_or(system)), detail: "Communauté".into(), ..Node::default()
        });
    }
}

// MARK: - From UEX's lists to the tree

fn int(v: &Value, key: &str) -> i64 {
    match v.get(key) {
        Some(Value::Number(n)) => n.as_i64().unwrap_or(0),
        Some(Value::String(s)) => s.parse().unwrap_or(0),
        Some(Value::Bool(b)) => i64::from(*b),
        _ => 0,
    }
}

fn text(v: &Value, key: &str) -> String {
    v.get(key).and_then(Value::as_str).unwrap_or_default().trim().to_owned()
}

/// The nickname, when it adds something to the name.
fn alias(v: &Value) -> String {
    let (name, nick) = (text(v, "name"), text(v, "nickname"));
    if nick.is_empty() || name.to_lowercase().contains(&nick.to_lowercase()) { String::new() } else { nick }
}

/// In the game now: live, shown, not decommissioned.
fn live(v: &Value) -> bool {
    int(v, "is_available_live") == 1 && int(v, "is_visible") == 1 && int(v, "is_decommissioned") == 0
}

/// "Stanton III" → 3: rank of a planet from its catalogue name.
fn planet_order(v: &Value) -> u8 {
    let origin = text(v, "name_origin");
    let last = origin.rsplit(' ').next().unwrap_or_default();
    let mut total = 0i32;
    let mut previous = 0;
    for c in last.chars().rev() {
        let value = match c {
            'I' => 1,
            'V' => 5,
            'X' => 10,
            _ => return 0,
        };
        total += if value < previous { -value } else { value };
        previous = previous.max(value);
    }
    u8::try_from(total).unwrap_or(0)
}

/// "Stanton I b" → 2: rank of a moon around its planet.
fn moon_order(v: &Value) -> u8 {
    let origin = text(v, "name_origin");
    match origin.rsplit(' ').next().map(|s| s.as_bytes()) {
        Some([c @ b'a'..=b'z']) if origin.contains(' ') => c - b'a' + 1,
        _ => 0,
    }
}

/// "ArcCorp Lagrange Point 4" → 4.
fn lagrange(v: &Value) -> u8 {
    let orbit = text(v, "orbit_name");
    let Some((_, rest)) = orbit.split_once("Lagrange Point ") else { return 0 };
    rest.trim().parse().ok().filter(|n| (1..=5).contains(n)).unwrap_or(0)
}

/// "Pyro Gateway (Stanton)" → "Pyro": where a jump point leads.
fn gateway(v: &Value) -> String {
    if int(v, "is_jump_point") != 1 {
        return String::new();
    }
    text(v, "name").split_once(" Gateway").map(|(target, _)| target.trim().to_owned()).unwrap_or_default()
}

/// Builds the tree from UEX's lists, keyed by endpoint name. Each place hangs under the most precise
/// parent the catalog has: its station/city/outpost (points of interest), moon, planet, then system.
pub fn build(lists: &HashMap<&str, Vec<Value>>, updated_at: u64) -> Catalog {
    let empty = Vec::new();
    let list = |name: &str| lists.get(name).unwrap_or(&empty).iter().filter(|v| live(v));
    let mut nodes: Vec<Node> = Vec::new();
    let mut known: HashSet<String> = HashSet::new();
    let add = |nodes: &mut Vec<Node>, known: &mut HashSet<String>, node: Node| {
        if !node.name.is_empty() && known.insert(node.id.clone()) {
            nodes.push(node);
        }
    };

    for v in list("star_systems") {
        add(&mut nodes, &mut known, Node { id: format!("s{}", int(v, "id")), name: text(v, "name"), kind: "system".into(), ..Node::default() });
    }
    // The first existing ancestor among these, most precise first.
    let parent_of = |known: &HashSet<String>, v: &Value, keys: &[(&str, &str)]| -> Option<String> {
        keys.iter()
            .filter_map(|(key, prefix)| {
                let id = int(v, key);
                (id > 0).then(|| format!("{prefix}{id}"))
            })
            .find(|id| known.contains(id))
    };
    const SYSTEM: (&str, &str) = ("id_star_system", "s");
    const PLANET: (&str, &str) = ("id_planet", "p");
    const MOON: (&str, &str) = ("id_moon", "m");

    // UEX may still mark Nyx I as not in the game: its own entry keeps the places it hangs under it.
    for v in lists.get("planets").unwrap_or(&empty).iter().filter(|v| live(v) || is_nyx_one(&text(v, "name"))) {
        if let Some(parent) = parent_of(&known, v, &[SYSTEM]) {
            add(&mut nodes, &mut known, Node { id: format!("p{}", int(v, "id")), name: text(v, "name"), kind: "planet".into(), parent: Some(parent), order: planet_order(v), ..Node::default() });
        }
    }
    for v in list("moons") {
        if let Some(parent) = parent_of(&known, v, &[PLANET, SYSTEM]) {
            add(&mut nodes, &mut known, Node { id: format!("m{}", int(v, "id")), name: text(v, "name"), kind: "moon".into(), parent: Some(parent), order: moon_order(v), ..Node::default() });
        }
    }
    let places = [("cities", "c", "city"), ("space_stations", "st", "station"), ("outposts", "o", "outpost")];
    for (endpoint, prefix, kind) in places {
        for v in list(endpoint) {
            if let Some(parent) = parent_of(&known, v, &[MOON, PLANET, SYSTEM]) {
                let (point, gateway) = (lagrange(v), gateway(v));
                let detail = if !gateway.is_empty() {
                    "Portail".to_owned()
                } else if point > 0 || int(v, "is_lagrange") == 1 {
                    "Lagrange".to_owned()
                } else {
                    String::new()
                };
                add(&mut nodes, &mut known, Node { id: format!("{prefix}{}", int(v, "id")), name: text(v, "name"), kind: kind.into(), parent: Some(parent), detail, alias: alias(v), lagrange: point, gateway, ..Node::default() });
            }
        }
    }
    // Points of interest often repeat a place listed above under the same parent: keep one.
    let mut seen: HashSet<(Option<String>, String)> = nodes.iter().map(|n| (n.parent.clone(), n.name.to_lowercase())).collect();
    for v in list("poi") {
        let keys = [("id_outpost", "o"), ("id_space_station", "st"), ("id_city", "c"), MOON, PLANET, SYSTEM];
        let Some(parent) = parent_of(&known, v, &keys) else { continue };
        let name = text(v, "name");
        if !seen.insert((Some(parent.clone()), name.to_lowercase())) {
            continue;
        }
        let detail = match (text(v, "type"), text(v, "subtype")) {
            (t, s) if !s.is_empty() && s != t => s,
            (t, _) => t,
        };
        add(&mut nodes, &mut known, Node { id: format!("i{}", int(v, "id")), name, kind: "poi".into(), parent: Some(parent), detail, alias: alias(v), ..Node::default() });
    }
    Catalog { source: "UEX".into(), updated_at, nodes }
}

// MARK: - Places UEX lacks

/// The Hathor laser sites (since Alpha 4.1): site, moon. Each has an orbital laser platform (OLP) and three
/// alignment facilities (PAF) on the ground. From https://starcitizen.tools/Hathor_Group.
const HATHOR_SITES: [(&str, &str); 4] = [("Attritus", "Daymar"), ("Lamina", "Daymar"), ("Ruptura", "Aberdeen"), ("Vivere", "Aberdeen")];

/// Stations of Nyx as the game's Star Map lists them (Alpha 5.0): words that tell one, name, name in the
/// French game, text to search in the game (empty: the name), type. The search text is a word common to both
/// languages when there is one. All are out in the system, but the one below.
const NYX_STATIONS: [(&str, &str, &str, &str, &str); 12] = [
    ("people service station alpha", "People's Service Station Alpha", "Station-service Alpha de l'Alliance du Peuple", "Station-service Alpha", "Station-service"),
    ("people service station delta", "People's Service Station Delta", "Station-service Delta de la People's", "Delta", "Station-service"),
    ("people service station theta", "People's Service Station Theta", "Station-service Theta de la People's", "Theta", "Station-service"),
    ("people service station lambda", "People's Service Station Lambda", "Station-service Lambda de la People's", "Lambda", "Station-service"),
    ("glaciem alpha", "Point de transit Glaciem Alpha", "", "Glaciem Alpha", "Point de transit"),
    ("glaciem bravo", "Point de transit Glaciem Bravo", "", "Glaciem Bravo", "Point de transit"),
    ("glaciem charlie", "Point de transit Glaciem Charlie", "", "Glaciem Charlie", "Point de transit"),
    ("brk 127", "QV Breaker Station BRK-127", "", "BRK-127", "QV Breaker"),
    ("brk 204", "QV Breaker Station BRK-204", "", "BRK-204", "QV Breaker"),
    ("brk 320", "QV Breaker Station BRK-320", "", "BRK-320", "QV Breaker"),
    ("brk 425", "QV Breaker Station BRK-425", "", "BRK-425", "QV Breaker"),
    ("brk 546", "QV Breaker Station BRK-546", "", "BRK-546", "QV Breaker"),
];

/// The only one in orbit around Nyx I.
const NYX_ONE_STATION: &str = "people service station delta";

/// Sites of Nyx I on the game's Star Map (Alpha 5.0, French game): name, the part that tells one in any
/// language (also what to search in the game), latitude, longitude. The positions were worked out from
/// screenshots of the map, to a few degrees; longitude 0 is arbitrary.
const NYX_ONE_SITES: [(&str, &str, i16, i16); 25] = [
    ("Dohm's Complexe", "Dohm", 5, 0),
    ("Burchard's Site principal", "Burchard", 2, 10),
    ("Covalex Complexe U3QN17", "U3QN17", -3, 1),
    ("Les phrases de Spooner Opérations", "Spooner", -4, 2),
    ("Shubin Point d'échange MGB-229", "MGB-229", -32, -33),
    ("Covalex Point d'échange G7DD04", "G7DD04", -39, -27),
    ("Rayari Fakier Complexe", "Fakier", -37, -16),
    ("Covalex Centre W9IG05", "W9IG05", -45, -19),
    ("Covalex Site principal I2EE57", "I2EE57", -42, 10),
    ("Covalex Central N0UY29", "N0UY29", -46, 18),
    ("Covalex Point d'échange T4UC27", "T4UC27", -47, 15),
    ("Shubin Complexe FOE-759", "FOE-759", 25, -62),
    ("Shubin Point d'échange EBN-082", "EBN-082", 30, -59),
    ("Shubin Opérations SIO-397", "SIO-397", 36, -64),
    ("Nam's Point d'échange", "Nam", 56, 27),
    ("Martucci's Site principal", "Martucci", 49, 36),
    ("Drury's Capital", "Drury", -41, -122),
    ("Covalex Complexe L2EO13", "L2EO13", -46, -128),
    ("Devera's Carré", "Devera", -48, -137),
    ("Shubin Centre FTK-723", "FTK-723", -55, -144),
    ("Covalex Centre R1YW67", "R1YW67", 44, -173),
    ("Barraclough's Site principal", "Barraclough", 41, 175),
    ("Covalex Site principal J6IT41", "J6IT41", 39, 127),
    ("Baltz's Site principal", "Baltz", 34, 142),
    ("Rayari Embleton Point d'échange", "Embleton", 29, 132),
];

fn words(name: &str) -> HashSet<String> {
    // "Dohm's" counts as "dohm".
    let name = name.to_lowercase().replace('’', "'").replace("'s", "");
    name.split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).map(Into::into).collect()
}

/// Nyx I opened with Alpha 5.0.
fn is_nyx_one(name: &str) -> bool {
    ["nyx i", "nyx 1"].contains(&name.trim().to_lowercase().as_str())
}

impl Catalog {
    /// The place whose name has all these words (under `parent` when given), added under this name if there
    /// is none.
    fn place(&mut self, wanted: &str, name: &str, parent: Option<&str>) -> &mut Node {
        let wanted = words(wanted);
        let index = self.nodes.iter().position(|n| (parent.is_none() || n.parent.as_deref() == parent) && wanted.is_subset(&words(&n.name))).unwrap_or_else(|| {
            let id = format!("hx-{}", name.to_lowercase().replace(' ', "-").replace('\'', "").replace('é', "e"));
            self.nodes.push(Node { id, name: name.into(), parent: parent.map(Into::into), ..Node::default() });
            self.nodes.len() - 1
        });
        &mut self.nodes[index]
    }
}

/// UEX lags behind the game: adds the places known to be missing, and tidies up those it has.
fn complete(catalog: &mut Catalog) {
    // Named as in the game: the system it is in already tells which one.
    for gate in catalog.nodes.iter_mut().filter(|n| !n.gateway.is_empty()) {
        gate.name = bare(&gate.name).to_owned();
    }
    for (site, moon) in HATHOR_SITES {
        let Some(parent) = catalog.nodes.iter().find(|n| n.kind == "moon" && n.name == moon).map(|n| n.id.clone()) else { continue };
        for (part, kind) in [("PAF-I", "outpost"), ("PAF-II", "outpost"), ("PAF-III", "outpost"), ("OLP", "station")] {
            let name = format!("{site} {part}");
            let node = catalog.place(&name, &name, None);
            (node.kind, node.parent, node.detail) = (kind.into(), Some(parent.clone()), "Hathor".into());
        }
    }
    let Some(nyx) = catalog.nodes.iter().find(|n| n.kind == "system" && n.name == "Nyx").map(|n| n.id.clone()) else { return };
    let planet = match catalog.nodes.iter_mut().find(|n| n.kind == "planet" && is_nyx_one(&n.name)) {
        Some(planet) => {
            planet.order = 1;
            planet.id.clone()
        }
        None => {
            catalog.nodes.push(Node { id: "hx-nyx-i".into(), name: "Nyx I".into(), kind: "planet".into(), parent: Some(nyx.clone()), order: 1, ..Node::default() });
            "hx-nyx-i".into()
        }
    };
    for (name, search, lat, lon) in NYX_ONE_SITES {
        let node = catalog.place(search, name, Some(&planet));
        node.kind = "outpost".into();
        node.search = search.into();
        node.at = Some([lat, lon]);
        if node.detail.is_empty() {
            node.detail = ["Covalex", "Shubin", "Rayari"].into_iter().find(|c| name.starts_with(c)).unwrap_or("Implantation").into();
        }
    }
    for (wanted, name, french, search, detail) in NYX_STATIONS {
        let node = catalog.place(wanted, name, None);
        node.kind = "station".into();
        if wanted == NYX_ONE_STATION {
            node.parent = Some(planet.clone());
        } else {
            node.parent.get_or_insert_with(|| nyx.clone());
        }
        node.search = search.into();
        if node.detail.is_empty() {
            node.detail = detail.into();
        }
        if !french.is_empty() {
            node.alias = french.into();
        }
    }
}

// MARK: - Download

async fn fetch_list(client: &reqwest::Client, base: &str, endpoint: &str) -> Result<Vec<Value>, String> {
    let url = format!("{base}{endpoint}");
    let response = client.get(&url).send().await.map_err(|e| format!("{endpoint} : {e}"))?;
    if !response.status().is_success() {
        return Err(format!("{endpoint} : HTTP {}", response.status()));
    }
    let body: Value = response.json().await.map_err(|e| format!("{endpoint} : {e}"))?;
    if body.get("status").and_then(Value::as_str) != Some("ok") {
        return Err(format!("{endpoint} : réponse {}", body.get("status").unwrap_or(&Value::Null)));
    }
    Ok(body.get("data").and_then(Value::as_array).cloned().unwrap_or_default())
}

async fn download() -> Result<Catalog, String> {
    let client = reqwest::Client::builder()
        .user_agent(concat!("StarOS-bridge/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;
    let mut last_error = String::new();
    for base in BASES {
        let mut lists = HashMap::new();
        let mut failed = None;
        for endpoint in ENDPOINTS {
            match fetch_list(&client, base, endpoint).await {
                Ok(list) => {
                    lists.insert(endpoint, list);
                }
                Err(error) => {
                    failed = Some(error);
                    break;
                }
            }
        }
        match failed {
            None => {
                let now = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs());
                let catalog = build(&lists, now);
                if catalog.nodes.is_empty() {
                    return Err("UEX n'a renvoyé aucun lieu".into());
                }
                return Ok(catalog);
            }
            Some(error) => {
                tracing::warn!(base, %error, "catalogue UEX indisponible");
                last_error = error;
            }
        }
    }
    Err(last_error)
}

// MARK: - Shared state

pub struct Store {
    path: PathBuf,
    /// As downloaded, without the player's places.
    base: RwLock<Catalog>,
    shared: RwLock<Vec<SharedPlace>>,
    places: RwLock<Places>,
    places_path: PathBuf,
    /// Goes up at each change, so the web app loads the catalog again.
    revision: AtomicU64,
    /// With the player's places.
    catalog: RwLock<Arc<Catalog>>,
    /// The catalog serialized once, served at /catalog.json.
    json: RwLock<Arc<str>>,
    refreshing: AtomicBool,
    error: RwLock<Option<String>>,
    /// The `{"type":"catalog",...}` status message for the web app.
    status: watch::Sender<Arc<str>>,
}

impl Store {
    /// Loads the copy saved by an earlier run, if any.
    pub fn load(path: PathBuf) -> Arc<Self> {
        let mut catalog: Catalog = std::fs::read_to_string(&path)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default();
        complete(&mut catalog); // saved by an earlier version
        let places_path = path.with_file_name(PLACES_FILE);
        let places = std::fs::read_to_string(&places_path).ok().and_then(|text| serde_json::from_str(&text).ok()).unwrap_or_default();
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs());
        let store = Arc::new(Self {
            path,
            base: RwLock::new(catalog),
            shared: RwLock::default(),
            places: RwLock::new(places),
            places_path,
            revision: AtomicU64::new(now),
            json: RwLock::new(Arc::from("")),
            catalog: RwLock::default(),
            refreshing: AtomicBool::new(false),
            error: RwLock::new(None),
            status: watch::channel(Arc::from("")).0,
        });
        store.rebuild();
        store.publish();
        store
    }

    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    pub fn json(&self) -> Arc<str> {
        self.json.read().unwrap().clone()
    }

    pub fn catalog(&self) -> Arc<Catalog> {
        self.catalog.read().unwrap().clone()
    }

    pub fn find(&self, id: &str) -> Option<Node> {
        self.catalog.read().unwrap().find(id).cloned()
    }

    fn publish(&self) {
        let catalog = self.catalog.read().unwrap().clone();
        let state = if self.refreshing.load(Ordering::SeqCst) {
            "loading"
        } else if catalog.nodes.is_empty() {
            "empty"
        } else {
            "ready"
        };
        let message = serde_json::json!({
            "type": "catalog",
            "data": {
                "state": state,
                "count": catalog.nodes.len(),
                "updatedAt": catalog.updated_at,
                "source": catalog.source,
                "error": *self.error.read().unwrap(),
                "revision": self.revision.load(Ordering::SeqCst),
                "places": *self.places.read().unwrap(),
            }
        });
        self.status.send_replace(Arc::from(message.to_string()));
    }

    fn set(&self, mut catalog: Catalog) {
        complete(&mut catalog);
        let json = serde_json::to_string(&catalog).unwrap_or_default();
        if let Err(error) = std::fs::write(&self.path, &json) {
            tracing::warn!(%error, "impossible d'enregistrer {}", self.path.display());
        }
        *self.base.write().unwrap() = catalog;
        self.rebuild();
    }

    /// The catalog with everyone's places and the player's on it.
    fn rebuild(&self) {
        let mut catalog = self.base.read().unwrap().clone();
        add_shared(&mut catalog, &self.shared.read().unwrap());
        self.places.read().unwrap().apply(&mut catalog);
        *self.json.write().unwrap() = Arc::from(serde_json::to_string(&catalog).unwrap_or_default());
        *self.catalog.write().unwrap() = Arc::new(catalog);
        self.revision.fetch_add(1, Ordering::SeqCst);
    }

    /// The places of the StarOS server.
    pub fn share(&self, places: Vec<SharedPlace>) {
        if std::mem::replace(&mut *self.shared.write().unwrap(), places.clone()) != places {
            self.rebuild();
            self.publish();
        }
    }

    /// A place the player added, as it is sent: without the game's id.
    pub fn to_share(&self, game: &str) -> Option<SharedPlace> {
        let place = self.places.read().unwrap().added.iter().find(|p| p.game == game)?.clone();
        let catalog = self.catalog.read().unwrap().clone();
        let world = catalog.find(&place.parent).or_else(|| catalog.nodes.iter().find(|n| WORLDS.contains(&n.kind.as_str()) && n.name == place.parent_name))?;
        let system = catalog.find(catalog.system_of(&world.id)?)?.name.clone();
        Some(SharedPlace { id: None, name: place.name, kind: place.kind, parent: world.name.clone(), system })
    }

    pub fn was_shared(&self, game: &str) {
        let saved = {
            let mut places = self.places.write().unwrap();
            if let Some(place) = places.added.iter_mut().find(|p| p.game == game) { place.shared = true; }
            serde_json::to_string_pretty(&*places).unwrap_or_default()
        };
        let _ = std::fs::write(&self.places_path, saved);
        self.publish();
    }

    /// The player adds, links, ignores or forgets a place.
    pub fn edit(&self, edit: Edit) -> TriggerReply {
        let saved = {
            let catalog = self.catalog.read().unwrap().clone();
            let mut places = self.places.write().unwrap();
            let mut next = places.clone();
            if let Err(message) = next.edit(edit, &catalog) {
                return TriggerReply::new("notAllowed", message);
            }
            *places = next;
            serde_json::to_string_pretty(&*places).unwrap_or_default()
        };
        self.rebuild();
        self.publish();
        match std::fs::write(&self.places_path, saved) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(e) => TriggerReply::new("error", format!("Impossible d'enregistrer {} : {e}", self.places_path.display())),
        }
    }

    /// Downloads the catalog again; keeps the saved copy if UEX can't be reached.
    pub async fn refresh(self: &Arc<Self>) {
        if self.refreshing.swap(true, Ordering::SeqCst) {
            return;
        }
        self.publish();
        let result = download().await;
        match result {
            Ok(catalog) => {
                tracing::info!(lieux = catalog.nodes.len(), "catalogue Star Map téléchargé (UEX)");
                self.set(catalog);
                *self.error.write().unwrap() = None;
            }
            Err(error) => {
                *self.error.write().unwrap() = Some(format!("Catalogue UEX injoignable : {error}"));
            }
        }
        self.refreshing.store(false, Ordering::SeqCst);
        self.publish();
    }

    #[cfg(test)]
    fn replace(&self, catalog: Catalog) {
        self.set(catalog);
        self.publish();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn place(id: i64, name: &str, system: i64, planet: i64, moon: i64) -> Value {
        json!({ "id": id, "name": name, "id_star_system": system, "id_planet": planet, "id_moon": moon,
                "is_available_live": 1, "is_visible": 1, "is_decommissioned": 0 })
    }

    fn sample() -> HashMap<&'static str, Vec<Value>> {
        let mut lists = HashMap::new();
        lists.insert("star_systems", vec![
            json!({ "id": 68, "name": "Stanton", "is_available_live": 1, "is_visible": 1 }),
            json!({ "id": 1, "name": "78 Leonis", "is_available_live": 0, "is_visible": 0 }),
        ]);
        lists.insert("planets", vec![
            json!({ "id": 116, "name": "Hurston", "name_origin": "Stanton I", "id_star_system": 68, "is_available_live": 1, "is_visible": 1 }),
            json!({ "id": 190, "name": "MicroTech", "name_origin": "Stanton IV", "id_star_system": 68, "is_available_live": 1, "is_visible": 1 }),
            json!({ "id": 2, "name": "Abyss", "id_star_system": 1, "is_available_live": 1, "is_visible": 1 }),
        ]);
        lists.insert("moons", vec![json!({ "id": 1, "name": "Aberdeen", "name_origin": "Stanton I b", "id_star_system": 68, "id_planet": 116,
                                            "is_available_live": 1, "is_visible": 1 })]);
        let mut lagrange = place(5, "HUR-L1 Green Glade Station", 68, 116, 0);
        lagrange["is_lagrange"] = json!(1);
        lagrange["orbit_name"] = json!("Hurston Lagrange Point 1");
        let mut gate = place(11, "Pyro Gateway (Stanton)", 68, 0, 0);
        gate["is_jump_point"] = json!(1);
        let mut gone = place(6, "Old Station", 68, 116, 0);
        gone["is_decommissioned"] = json!(1);
        let mut grim = place(10, "Green Imperial Housing Exchange", 68, 116, 0);
        grim["nickname"] = json!("Grim HEX");
        let mut everus = place(4, "Everus Harbor", 68, 116, 0);
        everus["nickname"] = json!("Everus");
        lists.insert("space_stations", vec![everus, lagrange, gone, grim, gate]);
        lists.insert("cities", vec![place(2, "Lorville", 68, 116, 0)]);
        lists.insert("outposts", vec![place(9, "HDMS-Bezdek", 68, 116, 1)]);
        let mut ugf = place(3, "Kluger's Drop", 68, 116, 1);
        ugf["type"] = json!("Outpost");
        ugf["subtype"] = json!("UGF");
        let mut copy = place(7, "HDMS-Bezdek", 68, 116, 1);
        copy["type"] = json!("Outpost");
        lists.insert("poi", vec![ugf, copy, place(8, "Deep space", 68, 0, 0)]);
        lists
    }

    #[test]
    fn builds_the_tree() {
        let catalog = build(&sample(), 42);
        let parent = |id: &str| catalog.find(id).and_then(|n| n.parent.clone());
        assert_eq!(catalog.find("s68").unwrap().name, "Stanton");
        assert!(catalog.find("s1").is_none(), "systems not in the game are left out");
        assert!(catalog.find("p2").is_none(), "nor their planets");
        assert_eq!(parent("p116").as_deref(), Some("s68"));
        assert_eq!(parent("m1").as_deref(), Some("p116"));
        assert_eq!(parent("st4").as_deref(), Some("p116"));
        assert_eq!(catalog.find("st5").unwrap().detail, "Lagrange");
        assert!(catalog.find("st6").is_none(), "decommissioned");
        assert_eq!(parent("c2").as_deref(), Some("p116"));
        assert_eq!(parent("o9").as_deref(), Some("m1"), "outposts under their moon");
        assert_eq!(catalog.find("i3").unwrap().detail, "UGF");
        assert!(catalog.find("i7").is_none(), "duplicate of the outpost");
        assert_eq!(parent("i8").as_deref(), Some("s68"), "no planet: under the system");
        assert_eq!(catalog.find("st10").unwrap().alias, "Grim HEX");
        assert_eq!(catalog.find("st4").unwrap().alias, "", "nickname already in the name");
        assert_eq!(catalog.find("p116").unwrap().order, 1);
        assert_eq!(catalog.find("p190").unwrap().order, 4);
        assert_eq!(catalog.find("m1").unwrap().order, 2);
        assert_eq!(catalog.find("st5").unwrap().lagrange, 1);
        assert_eq!(catalog.find("st4").unwrap().lagrange, 0);
        let gate = catalog.find("st11").unwrap();
        assert_eq!((gate.gateway.as_str(), gate.detail.as_str(), gate.parent.as_deref()), ("Pyro", "Portail", Some("s68")));
        assert_eq!(catalog.updated_at, 42);
    }

    #[test]
    fn hathor_sites_are_on_their_moon() {
        let mut lists = sample();
        // One that UEX has, under the planet instead of the moon, and written its own way.
        lists.get_mut("poi").unwrap().push(place(50, "PAF-II Ruptura", 68, 116, 0));
        let mut catalog = build(&lists, 1);
        complete(&mut catalog);
        let sites = |c: &Catalog| c.nodes.iter().filter(|n| n.detail == "Hathor").map(|n| (n.id.clone(), n.parent.clone(), n.kind.clone())).collect::<Vec<_>>();
        let found = sites(&catalog);
        assert_eq!(found.len(), 8, "Aberdeen's two sites; Daymar isn't in this catalog");
        assert!(found.iter().all(|(_, parent, _)| parent.as_deref() == Some("m1")));
        assert!(found.contains(&("i50".into(), Some("m1".into()), "outpost".into())), "not twice");
        assert!(found.contains(&("hx-ruptura-olp".into(), Some("m1".into()), "station".into())));
        complete(&mut catalog);
        assert_eq!(sites(&catalog), found, "same again");
    }

    #[test]
    fn nyx_is_as_in_the_game() {
        let mut lists = sample();
        lists.get_mut("star_systems").unwrap().push(json!({ "id": 55, "name": "Nyx", "is_available_live": 1, "is_visible": 1 }));
        lists.get_mut("space_stations").unwrap().push(place(70, "People's Service Station Lambda", 55, 0, 0));
        // Not in UEX at all: added.
        let mut catalog = build(&lists, 1);
        complete(&mut catalog);
        let planet = catalog.find("hx-nyx-i").unwrap();
        assert_eq!((planet.parent.as_deref(), planet.order), (Some("s55"), 1));
        assert_eq!(catalog.find("st70").unwrap().query(), "Lambda");
        assert_eq!(catalog.nodes.iter().filter(|n| n.parent.as_deref() == Some("s55")).count(), 12, "the planet and 11 stations, none twice");
        let delta = |c: &Catalog| c.nodes.iter().filter(|n| n.name.ends_with("Station Delta")).map(|n| n.parent.clone()).collect::<Vec<_>>();
        assert_eq!(delta(&catalog), [Some("hx-nyx-i".into())], "in orbit around Nyx I");
        assert_eq!(catalog.find("p116").unwrap().query(), "Hurston");
        let sites = |c: &Catalog, planet: &str| c.nodes.iter().filter(|n| n.parent.as_deref() == Some(planet) && n.at.is_some()).count();
        assert_eq!(sites(&catalog, "hx-nyx-i"), 25);
        let before = catalog.nodes.clone();
        complete(&mut catalog);
        assert_eq!(catalog.nodes, before, "same again");
        // Saved by an earlier version, which had it out in the system: moved.
        catalog.nodes.iter_mut().find(|n| n.name.ends_with("Station Delta")).unwrap().parent = Some("s55".into());
        complete(&mut catalog);
        assert_eq!(catalog.nodes, before, "back in orbit");
        // In UEX but not marked live yet: kept, with its places.
        lists.get_mut("planets").unwrap().push(json!({ "id": 300, "name": "Nyx I", "id_star_system": 55, "is_available_live": 0, "is_visible": 1 }));
        lists.get_mut("outposts").unwrap().push(place(71, "Dohm's Complex", 55, 300, 0));
        let mut catalog = build(&lists, 1);
        complete(&mut catalog);
        assert!(catalog.find("hx-nyx-i").is_none());
        let dohm = catalog.find("o71").unwrap();
        assert_eq!((dohm.parent.as_deref(), dohm.at), (Some("p300"), Some([5, 0])));
        assert_eq!(sites(&catalog, "p300"), 25, "UEX's own entry isn't doubled");
    }

    #[test]
    fn saves_and_reloads() {
        let path = std::env::temp_dir().join(format!("staros-catalog-{}.json", std::process::id()));
        std::fs::remove_file(&path).ok();
        let store = Store::load(path.clone());
        assert!(store.subscribe().borrow().contains("\"state\":\"empty\""));
        store.replace(build(&sample(), 7));
        assert!(store.subscribe().borrow().contains("\"state\":\"ready\""));
        assert_eq!(store.find("st4").unwrap().name, "Everus Harbor");
        let again = Store::load(path.clone());
        assert_eq!(again.find("c2").unwrap().name, "Lorville");
        assert!(again.json().contains("\"updatedAt\":7"));
        std::fs::remove_file(path).ok();
    }

    /// Real download, only when asked: `STAROS_UEX_TEST=1 cargo test uex -- --nocapture`.
    #[tokio::test]
    async fn uex_live() {
        if std::env::var("STAROS_UEX_TEST").is_err() {
            return;
        }
        let catalog = download().await.expect("UEX reachable");
        let count = |kind: &str| catalog.nodes.iter().filter(|n| n.kind == kind).count();
        println!(
            "{} lieux : {} systèmes, {} planètes, {} lunes, {} stations, {} villes, {} avant-postes, {} POI",
            catalog.nodes.len(), count("system"), count("planet"), count("moon"), count("station"),
            count("city"), count("outpost"), count("poi")
        );
        let everus = catalog.nodes.iter().find(|n| n.name == "Everus Harbor").expect("Everus Harbor");
        let hurston = catalog.find(everus.parent.as_deref().unwrap()).unwrap();
        println!("Everus Harbor › {} › {}", hurston.name, catalog.find(hurston.parent.as_deref().unwrap()).unwrap().name);
        assert!(catalog.nodes.iter().all(|n| n.parent.as_ref().is_none_or(|p| catalog.find(p).is_some())));
    }

    #[test]
    fn the_player_adds_places() {
        let dir = std::env::temp_dir().join(format!("staros-places-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join(CATALOG_FILE);
        let store = Store::load(path.clone());
        store.replace(build(&sample(), 1));
        let add = |game: &str, name: &str, kind: &str, parent: &str| {
            store.edit(Edit::PlaceAdd { id: 1, game: game.into(), name: name.into(), kind: kind.into(), parent: parent.into() }).outcome
        };
        let id = crate::places::node_id("g1");
        assert!(crate::nav::is_node_id(&id), "can be a favorite");
        assert_eq!(add("g1", " Comptoir perdu ", "poi", "m1"), "ok");
        assert_eq!(add("g2", "Autre", "poi", "o9"), "notAllowed", "not a world");
        assert_eq!(add("g2", "Autre", "planet", "m1"), "notAllowed");
        assert_eq!(add("", "Autre", "poi", "m1"), "notAllowed");
        let place = store.find(&id).unwrap();
        assert_eq!((place.name.as_str(), place.parent.as_deref(), place.mine), ("Comptoir perdu", Some("m1"), true));
        // Changed, not doubled.
        assert_eq!(add("g1", "Comptoir perdu", "station", "p116"), "ok");
        assert_eq!(store.find(&id).unwrap().kind, "station");
        assert_eq!(store.places.read().unwrap().added.len(), 1);
        // Linked to a place known under another name.
        assert_eq!(store.edit(Edit::PlaceLink { id: 1, game: "g3".into(), name: "Port Everus".into(), node: "st4".into() }).outcome, "ok");
        let everus = store.find("st4").unwrap();
        // The game's name is the one shown and typed; the old one still finds it.
        assert_eq!((everus.game.as_str(), everus.name.as_str(), everus.query()), ("g3", "Port Everus", "Port Everus"));
        assert_eq!(everus.names, vec!["Everus Harbor".to_owned()]);
        assert_eq!(bare("Stanton Gateway (Nyx)"), "Stanton Gateway");
        assert_eq!(bare("(Nyx)"), "(Nyx)");
        assert_eq!(store.edit(Edit::PlaceIgnore { id: 1, game: "g4".into(), name: "Épave".into() }).outcome, "ok");
        // Kept after a restart and a download, and the catalog's file stays as downloaded.
        assert!(!std::fs::read_to_string(&path).unwrap().contains("Comptoir"));
        let again = Store::load(path.clone());
        assert!(again.find(&id).is_some());
        // The catalog learns about it: once only.
        let mut lists = sample();
        lists.get_mut("poi").unwrap().push(place_json(77, "Comptoir Perdu"));
        again.replace(build(&lists, 2));
        assert!(again.find(&id).is_none());
        assert_eq!(again.find("i77").unwrap().game, "g1");
        assert_eq!(store.edit(Edit::PlaceForget { id: 1, game: "g1".into() }).outcome, "ok");
        assert!(store.find(&id).is_none());
        std::fs::remove_dir_all(dir).ok();
    }

    fn place_json(id: i64, name: &str) -> Value {
        place(id, name, 68, 116, 0)
    }

    #[test]
    fn shared_places_join_the_map() {
        let path = std::env::temp_dir().join(format!("staros-shared-{}", std::process::id())).join(CATALOG_FILE);
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        let store = Store::load(path.clone());
        store.replace(build(&sample(), 1));
        let shared = |id, name: &str, parent: &str, system: &str| SharedPlace { id: Some(id), name: name.into(), kind: "outpost".into(), parent: parent.into(), system: system.into() };
        store.share(vec![shared(1, "Old Camp", "Aberdeen", "Stanton"), shared(2, "everus harbor", "Hurston", "Stanton"), shared(3, "Lost", "Nowhere", "Stanton"), shared(4, "Far", "X", "Odin")]);
        assert_eq!((store.find("cm1").unwrap().parent.as_deref(), store.find("cm3").unwrap().parent.as_deref()), (Some("m1"), Some("s68")));
        assert!(store.find("cm2").is_none() && store.find("cm4").is_none(), "already there, or in a system the map lacks");
        // The player's own of the same name stays theirs, and is sent without the game's id.
        store.edit(Edit::PlaceAdd { id: 1, game: "g-1".into(), name: "Old Camp".into(), kind: "poi".into(), parent: "m1".into() });
        assert!(store.find("cm1").is_none() && store.find(&crate::places::node_id("g-1")).unwrap().mine);
        let sent = serde_json::to_value(store.to_share("g-1").unwrap()).unwrap();
        assert_eq!(sent, json!({ "name": "Old Camp", "kind": "poi", "parent": "Aberdeen", "system": "Stanton" }));
        store.was_shared("g-1");
        assert!(Store::load(path.clone()).places.read().unwrap().added[0].shared);
        std::fs::remove_dir_all(path.parent().unwrap()).ok();
    }
}
