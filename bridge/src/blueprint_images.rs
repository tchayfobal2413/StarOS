//! Pictures of what the blueprints make, from the community's Star Citizen Wiki (starcitizen.tools).
//!
//! Which picture each item has is asked for the whole list, never for what the player owns. A picture
//! itself is downloaded the first time it is shown, then kept on the PC.

use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use tokio::sync::Semaphore;

pub const IMAGES_FILE: &str = "staros-blueprints-images.json";
const FOLDER: &str = "staros-blueprints-images";
const API: &str = "https://starcitizen.tools/api.php";
const MEDIA: &str = "https://media.starcitizen.tools/";
/// Titles per question: the most the wiki takes.
const TITLES: usize = 50;
/// Pictures are asked again after a while: the wiki gets new ones.
const AGE: u64 = 14 * 24 * 3600;
const LARGEST: usize = 2_000_000;

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
struct Picture {
    /// None: the wiki has none.
    url: Option<String>,
    /// When it was asked (Unix seconds).
    at: u64,
    /// Not the thing itself: the same model in other colors, or its whole set.
    near: bool,
    /// Without a page of that exact name, it was searched for too.
    searched: bool,
}

pub struct Images {
    path: PathBuf,
    known: Mutex<BTreeMap<String, Picture>>,
    client: Option<reqwest::Client>,
    downloads: Semaphore,
}

/// What a page of the wiki can be called.
fn askable(name: &str) -> bool {
    !name.is_empty() && name.len() <= 200 && !name.contains(['|', '#', '<', '>', '[', ']', '{', '}', '\n'])
}

/// The picture of each name in an answer of the wiki, through its spellings and redirects.
fn pictures(answer: &Value, names: &[String]) -> Option<Vec<(String, Option<String>)>> {
    let query = answer.get("query")?;
    let each = |key: &str| query[key].as_array().cloned().unwrap_or_default();
    let mut to: HashMap<String, String> = HashMap::new();
    for step in ["normalized", "redirects"].iter().flat_map(|k| each(k)) {
        if let (Some(a), Some(b)) = (step["from"].as_str(), step["to"].as_str()) {
            to.insert(a.to_owned(), b.to_owned());
        }
    }
    let pages: HashMap<String, String> = each("pages").iter().filter_map(|p| {
        let url = p["thumbnail"]["source"].as_str().filter(|u| u.starts_with(MEDIA))?;
        Some((p["title"].as_str()?.to_owned(), url.to_owned()))
    }).collect();
    Some(names.iter().map(|name| {
        let mut title = name;
        for _ in 0..4 {
            match to.get(title) { Some(next) => title = next, None => break }
        }
        (name.clone(), pages.get(title).cloned())
    }).collect())
}

/// Words that say which piece of a model it is: never to be mixed up.
const PIECES: [&str; 17] = ["helmet", "core", "arms", "legs", "backpack", "undersuit", "magazine", "battery", "rifle", "smg", "lmg", "pistol", "shotgun", "sniper", "cannon", "repeater", "launcher"];
/// The pieces a set of armor is made of.
const ARMOR: [&str; 6] = ["helmet", "core", "arms", "legs", "backpack", "undersuit"];
/// Words the game or the wiki leaves out.
const LEFT_OUT: [&str; 10] = ["armor", "base", "rifle", "smg", "lmg", "pistol", "shotgun", "sniper", "energy", "laser"];

/// "Tarantula GT-870 Mark 3 Cannon" → {tarantula, gt, 870, mk3, cannon}.
fn words(name: &str) -> BTreeSet<String> {
    let text = name.to_lowercase().replace("mark ", "mk");
    text.split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).map(str::to_owned).collect()
}

/// The page among those found that shows this item: itself under another spelling (false), else the
/// same model in other colors or its whole set (true). None rather than something else.
fn same<'a>(name: &str, titles: &[&'a str]) -> Option<(&'a str, bool)> {
    let wanted = words(name);
    let has = |list: &[&str], word: &str| list.contains(&word);
    let pieces = |w: &BTreeSet<String>| w.iter().filter(|w| has(&PIECES, w)).cloned().collect::<BTreeSet<_>>();
    let found: Vec<(&str, BTreeSet<String>)> = titles.iter().map(|t| (*t, words(t))).collect();
    let extra = |a: &BTreeSet<String>, b: &BTreeSet<String>| a.difference(b).cloned().collect::<Vec<_>>();
    for (title, w) in &found {
        let (more, less) = (extra(w, &wanted), extra(&wanted, w));
        if (more.is_empty() || less.is_empty()) && more.iter().chain(&less).all(|w| has(&LEFT_OUT, w)) {
            return Some((title, false));
        }
    }
    // A piece is needed to be sure: "Snowfall" alone is a cooler, and also a rangefinder.
    if pieces(&wanted).is_empty() {
        return None;
    }
    // A number is another size or another model, not another color.
    let color = |words: &[String]| words.iter().all(|w| !w.contains(|c: char| c.is_ascii_digit()) && !w.chars().all(|c| "ivx".contains(c)));
    let model = name.to_lowercase().split_whitespace().next().map(words).unwrap_or_default();
    let other = found.iter().filter(|(_, w)| pieces(w) == pieces(&wanted) && model.is_subset(w)).filter(|(_, w)| {
        let (more, less) = (extra(w, &wanted), extra(&wanted, w));
        color(&more) && color(&less) && (more.iter().all(|w| has(&LEFT_OUT, w)) || less.iter().all(|w| has(&LEFT_OUT, w)))
    }).min_by_key(|(_, w)| w.symmetric_difference(&wanted).count());
    if let Some((title, _)) = other {
        return Some((title, true));
    }
    // The page of the set, when other pieces of it are known too.
    let set: BTreeSet<String> = wanted.iter().filter(|w| !has(&ARMOR, w) && !has(&LEFT_OUT, w)).cloned().collect();
    let armor = pieces(&wanted).iter().all(|p| has(&ARMOR, p));
    let known = found.iter().any(|(_, w)| w.is_superset(&set) && pieces(w).iter().any(|p| has(&ARMOR, p)));
    found.iter().find(|(_, w)| armor && known && !set.is_empty() && *w == set).map(|(title, _)| (*title, true))
}

fn now() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

/// The type of a picture by its first bytes; None for anything else.
pub fn kind(bytes: &[u8]) -> Option<&'static str> {
    match bytes {
        [0x89, b'P', b'N', b'G', ..] => Some("image/png"),
        [0xff, 0xd8, 0xff, ..] => Some("image/jpeg"),
        [b'R', b'I', b'F', b'F', _, _, _, _, b'W', b'E', b'B', b'P', ..] => Some("image/webp"),
        _ => None,
    }
}

impl Images {
    pub fn load(path: PathBuf) -> Self {
        let known = std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        let client = reqwest::Client::builder()
            .user_agent(concat!("StarOS-bridge/", env!("CARGO_PKG_VERSION")))
            .timeout(Duration::from_secs(30))
            .build().ok();
        Self { path, known: Mutex::new(known), client, downloads: Semaphore::new(6) }
    }

    /// How many names have a picture.
    pub fn count(&self) -> usize {
        self.known.lock().unwrap().values().filter(|p| p.url.is_some()).count()
    }

    /// Those whose picture shows the same model in other colors, or its whole set.
    pub fn near(&self) -> Vec<String> {
        self.known.lock().unwrap().iter().filter(|(_, p)| p.near && p.url.is_some()).map(|(n, _)| n.clone()).collect()
    }

    fn save(&self) {
        let text = serde_json::to_string(&*self.known.lock().unwrap()).unwrap_or_default();
        if let Err(error) = std::fs::write(&self.path, text) {
            tracing::warn!(%error, "impossible d'enregistrer {}", self.path.display());
        }
    }

    /// Searches the wiki for an item that has no page of its exact name, or a page without a picture.
    async fn search(client: &reqwest::Client, name: &str) -> Result<Option<(String, bool)>, String> {
        let plain: Vec<&str> = name.split(|c: char| !c.is_alphanumeric() && c != '-').filter(|w| w.chars().any(char::is_alphanumeric)).collect();
        let mut best = None;
        // Without the last word then: the wiki wants them all, and a color may be unknown to it.
        for text in [plain.join(" "), plain[..plain.len().saturating_sub(1)].join(" ")] {
            if text.len() < 3 {
                continue;
            }
            let url = reqwest::Url::parse_with_params(API, [
                ("action", "query"), ("format", "json"), ("formatversion", "2"), ("generator", "search"), ("gsrsearch", &text), ("gsrlimit", "20"),
                ("prop", "pageimages"), ("piprop", "thumbnail"), ("pithumbsize", "200"), ("pilimit", "20"),
            ]).map_err(|e| e.to_string())?;
            let answer = client.get(url).send().await.and_then(|r| r.error_for_status()).map_err(|e| e.without_url().to_string())?;
            let answer: Value = answer.json().await.map_err(|e| e.without_url().to_string())?;
            tokio::time::sleep(Duration::from_millis(300)).await;
            if answer.get("error").is_some() {
                return Err("réponse inattendue".into());
            }
            let pages: Vec<(&str, &str)> = answer["query"]["pages"].as_array().into_iter().flatten().filter_map(|p| {
                Some((p["title"].as_str()?, p["thumbnail"]["source"].as_str().filter(|u| u.starts_with(MEDIA))?))
            }).collect();
            let titles: Vec<&str> = pages.iter().map(|p| p.0).collect();
            if let Some((title, near)) = same(name, &titles) {
                let url = pages.iter().find(|p| p.0 == title).map(|p| p.1.to_owned()).unwrap_or_default();
                if !near {
                    return Ok(Some((url, false)));
                }
                best = best.or(Some((url, true)));
            }
        }
        Ok(best)
    }

    /// Asks the wiki for the names not asked lately, `found` as the answers come.
    pub async fn look(&self, names: Vec<String>, found: impl Fn()) -> Result<(), String> {
        let Some(client) = &self.client else { return Ok(()) };
        let wanted: Vec<String> = {
            let (known, now) = (self.known.lock().unwrap(), now());
            names.iter().filter(|n| askable(n) && known.get(*n).is_none_or(|p| now > p.at + AGE)).cloned().collect()
        };
        for names in wanted.chunks(TITLES) {
            let titles = names.join("|");
            let url = reqwest::Url::parse_with_params(API, [
                ("action", "query"), ("format", "json"), ("formatversion", "2"), ("redirects", "1"),
                ("prop", "pageimages"), ("piprop", "thumbnail"), ("pithumbsize", "200"), ("pilimit", "50"), ("titles", &titles),
            ]).map_err(|e| e.to_string())?;
            let answer = client.get(url).send().await.and_then(|r| r.error_for_status()).map_err(|e| e.without_url().to_string())?;
            let answer: Value = answer.json().await.map_err(|e| e.without_url().to_string())?;
            let pictures = pictures(&answer, names).ok_or("réponse inattendue")?;
            self.known.lock().unwrap().extend(pictures.into_iter().map(|(name, url)| (name, Picture { url, at: now(), ..Picture::default() })));
            self.save();
            found();
            tokio::time::sleep(Duration::from_millis(300)).await;
        }
        // Those left without one.
        let left: Vec<String> = {
            let known = self.known.lock().unwrap();
            names.into_iter().filter(|n| known.get(n).is_some_and(|p| p.url.is_none() && !p.searched)).collect()
        };
        for some in left.chunks(10) {
            for name in some {
                let hit = Self::search(client, name).await?;
                let (url, near) = hit.map_or((None, false), |(url, near)| (Some(url), near));
                self.known.lock().unwrap().insert(name.clone(), Picture { url, near, at: now(), searched: true });
            }
            self.save();
            found();
        }
        Ok(())
    }

    /// The picture of an item, from the PC when it was already shown once.
    pub async fn get(&self, name: &str) -> Option<Vec<u8>> {
        let url = self.known.lock().unwrap().get(name)?.url.clone().filter(|u| u.starts_with(MEDIA))?;
        let hash: String = Sha256::digest(url.as_bytes()).iter().take(16).map(|b| format!("{b:02x}")).collect();
        let folder = self.path.with_file_name(self.path.file_name()?.to_str()?.replace(IMAGES_FILE, FOLDER));
        let file = folder.join(hash);
        if let Ok(bytes) = tokio::fs::read(&file).await {
            if kind(&bytes).is_some() {
                return Some(bytes);
            }
        }
        let _turn = self.downloads.acquire().await.ok()?;
        let mut answer = self.client.as_ref()?.get(url).send().await.ok()?.error_for_status().ok()?;
        let mut bytes = Vec::new();
        while let Some(chunk) = answer.chunk().await.ok()? {
            bytes.extend_from_slice(&chunk);
            if bytes.len() > LARGEST {
                return None;
            }
        }
        kind(&bytes)?;
        let _ = tokio::fs::create_dir_all(&folder).await;
        if let Err(error) = tokio::fs::write(&file, &bytes).await {
            tracing::warn!(%error, "image d'un blueprint non gardée");
        }
        Some(bytes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn follows_the_spellings_of_the_wiki() {
        let answer = serde_json::json!({ "query": {
            "normalized": [{ "from": "defiance_Helmet", "to": "Defiance Helmet" }],
            "redirects": [{ "from": "Defiance Helmet", "to": "Defiance Helmet Tactical" }],
            "pages": [
                { "title": "Defiance Helmet Tactical", "thumbnail": { "source": "https://media.starcitizen.tools/a.webp" } },
                { "title": "Elsewhere", "thumbnail": { "source": "https://example.com/a.webp" } },
                { "title": "Yeager" }, { "title": "Nothing", "missing": true },
            ],
        } });
        let names = ["defiance_Helmet", "Elsewhere", "Yeager", "Nothing"].map(String::from);
        let found = pictures(&answer, &names).unwrap();
        assert_eq!(found[0].1.as_deref(), Some("https://media.starcitizen.tools/a.webp"));
        assert!(found[1..].iter().all(|(_, url)| url.is_none()), "only the wiki's own pictures");
        assert!(pictures(&serde_json::json!({ "error": {} }), &names).is_none(), "an error isn't « no picture »");
        assert!(!askable("A|B") && askable("Karna \"Valor\" Rifle"));
    }

    #[test]
    fn finds_another_spelling_but_never_another_thing() {
        let itself = |name, titles: &[&'static str]| same(name, titles);
        assert_eq!(itself("P4-AR Rifle Magazine (40 cap)", &["P4-AR Rifle", "P4-AR Magazine (40 cap)"]), Some(("P4-AR Magazine (40 cap)", false)));
        assert_eq!(itself("Tarantula GT-870 Mk3 Cannon", &["Tarantula GT-870 Mark 2 Cannon", "Tarantula GT-870 Mark 3 Cannon"]), Some(("Tarantula GT-870 Mark 3 Cannon", false)));
        assert_eq!(itself("Antium Core Jet", &["Antium", "Antium Armor Legs Jet", "Antium Armor Core Jet"]), Some(("Antium Armor Core Jet", false)));
        // The same piece in other colors, else the set.
        assert_eq!(itself("Corbel Helmet", &["Corbel", "Corbel Helmet Mire"]), Some(("Corbel Helmet Mire", true)));
        assert_eq!(itself("P4-AR \"Star Kitten\" Rifle", &["P4-AR \"Nightstalker\" Rifle", "P4-AR Rifle"]), Some(("P4-AR Rifle", true)));
        assert_eq!(itself("Inquisitor Helmet", &["Morningstar Helmet Base", "Inquisitor", "Inquisitor Core"]), Some(("Inquisitor", true)));
        // Nothing rather than something else.
        assert_eq!(itself("Snowfall", &["XDL \"Snowfall\" Monocular Rangefinder", "Snowpack"]), None);
        assert_eq!(itself("P4-AR Rifle Magazine (40 cap)", &["P4-AR Rifle", "P4-AR Magazine (60 cap)"]), None);
        assert_eq!(itself("Polar Helmet", &["Polar"]), None);
        assert_eq!(itself("FS-9 LMG", &["FS-9 Magazine (75 cap)"]), None);
        assert_eq!(itself("Omnisky IX Cannon", &["Omnisky VI Cannon"]), None);
    }

    /// `STAROS_NAMES="A|B" cargo test finds_pictures -- --ignored --nocapture`
    #[tokio::test]
    #[ignore = "asks the wiki"]
    async fn finds_pictures() {
        let images = Images::load(std::env::temp_dir().join(format!("staros-images-{}.json", std::process::id())));
        images.look(std::env::var("STAROS_NAMES").unwrap().split('|').map(String::from).collect(), || ()).await.unwrap();
        let known = images.known.lock().unwrap();
        for (name, p) in known.iter() {
            println!("{} {name} -> {}", if p.url.is_none() { "--" } else if p.near { "~~" } else if p.searched { "++" } else { "OK" }, p.url.as_deref().unwrap_or("").rsplit('/').next().unwrap());
        }
        let _ = std::fs::remove_file(&images.path);
    }

    #[test]
    fn only_pictures_are_served() {
        assert_eq!(kind(b"RIFF\0\0\0\0WEBPVP8 "), Some("image/webp"));
        assert_eq!(kind(b"<html>"), None);
    }
}
