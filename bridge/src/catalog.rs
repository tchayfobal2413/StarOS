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
        atomic::{AtomicBool, Ordering},
        Arc, RwLock,
    },
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::watch;

pub const CATALOG_FILE: &str = "staros-catalog.json";
/// The documented host first, then the older one.
const BASES: [&str; 2] = ["https://api.uexcorp.uk/2.0/", "https://api.uexcorp.space/2.0/"];
const ENDPOINTS: [&str; 7] = ["star_systems", "planets", "moons", "space_stations", "cities", "outposts", "poi"];

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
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
        add(&mut nodes, &mut known, Node { id: format!("s{}", int(v, "id")), name: text(v, "name"), kind: "system".into(), parent: None, detail: String::new(), alias: String::new() });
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

    for v in list("planets") {
        if let Some(parent) = parent_of(&known, v, &[SYSTEM]) {
            add(&mut nodes, &mut known, Node { id: format!("p{}", int(v, "id")), name: text(v, "name"), kind: "planet".into(), parent: Some(parent), detail: String::new(), alias: String::new() });
        }
    }
    for v in list("moons") {
        if let Some(parent) = parent_of(&known, v, &[PLANET, SYSTEM]) {
            add(&mut nodes, &mut known, Node { id: format!("m{}", int(v, "id")), name: text(v, "name"), kind: "moon".into(), parent: Some(parent), detail: String::new(), alias: String::new() });
        }
    }
    let places = [("cities", "c", "city"), ("space_stations", "st", "station"), ("outposts", "o", "outpost")];
    for (endpoint, prefix, kind) in places {
        for v in list(endpoint) {
            if let Some(parent) = parent_of(&known, v, &[MOON, PLANET, SYSTEM]) {
                let detail = if int(v, "is_lagrange") == 1 { "Lagrange".to_owned() } else { String::new() };
                add(&mut nodes, &mut known, Node { id: format!("{prefix}{}", int(v, "id")), name: text(v, "name"), kind: kind.into(), parent: Some(parent), detail, alias: alias(v) });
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
        add(&mut nodes, &mut known, Node { id: format!("i{}", int(v, "id")), name, kind: "poi".into(), parent: Some(parent), detail, alias: alias(v) });
    }
    Catalog { source: "UEX".into(), updated_at, nodes }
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
        let catalog: Catalog = std::fs::read_to_string(&path)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default();
        let store = Arc::new(Self {
            path,
            json: RwLock::new(Arc::from(serde_json::to_string(&catalog).unwrap_or_default())),
            catalog: RwLock::new(Arc::new(catalog)),
            refreshing: AtomicBool::new(false),
            error: RwLock::new(None),
            status: watch::channel(Arc::from("")).0,
        });
        store.publish();
        store
    }

    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    pub fn json(&self) -> Arc<str> {
        self.json.read().unwrap().clone()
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
            }
        });
        self.status.send_replace(Arc::from(message.to_string()));
    }

    fn set(&self, catalog: Catalog) {
        let json = serde_json::to_string(&catalog).unwrap_or_default();
        if let Err(error) = std::fs::write(&self.path, &json) {
            tracing::warn!(%error, "impossible d'enregistrer {}", self.path.display());
        }
        *self.json.write().unwrap() = Arc::from(json);
        *self.catalog.write().unwrap() = Arc::new(catalog);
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
            json!({ "id": 116, "name": "Hurston", "id_star_system": 68, "is_available_live": 1, "is_visible": 1 }),
            json!({ "id": 2, "name": "Abyss", "id_star_system": 1, "is_available_live": 1, "is_visible": 1 }),
        ]);
        lists.insert("moons", vec![json!({ "id": 1, "name": "Aberdeen", "id_star_system": 68, "id_planet": 116,
                                            "is_available_live": 1, "is_visible": 1 })]);
        let mut lagrange = place(5, "HUR-L1 Green Glade Station", 68, 116, 0);
        lagrange["is_lagrange"] = json!(1);
        let mut gone = place(6, "Old Station", 68, 116, 0);
        gone["is_decommissioned"] = json!(1);
        let mut grim = place(10, "Green Imperial Housing Exchange", 68, 116, 0);
        grim["nickname"] = json!("Grim HEX");
        let mut everus = place(4, "Everus Harbor", 68, 116, 0);
        everus["nickname"] = json!("Everus");
        lists.insert("space_stations", vec![everus, lagrange, gone, grim]);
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
        assert_eq!(catalog.updated_at, 42);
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
}
