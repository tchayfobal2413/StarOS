//! Pictures of what the blueprints make, from the community's Star Citizen Wiki (starcitizen.tools).
//!
//! Which picture each item has is asked for the whole list, never for what the player owns. A picture
//! itself is downloaded the first time it is shown, then kept on the PC.

use std::collections::{BTreeMap, HashMap};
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

    /// Asks the wiki for the names not asked lately, `found` after each answer.
    pub async fn look(&self, names: Vec<String>, found: impl Fn()) -> Result<(), String> {
        let Some(client) = &self.client else { return Ok(()) };
        let wanted: Vec<String> = {
            let (known, now) = (self.known.lock().unwrap(), now());
            names.into_iter().filter(|n| askable(n) && known.get(n).is_none_or(|p| now > p.at + AGE)).collect()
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
            let text = {
                let mut known = self.known.lock().unwrap();
                known.extend(pictures.into_iter().map(|(name, url)| (name, Picture { url, at: now() })));
                serde_json::to_string(&*known).unwrap_or_default()
            };
            if let Err(error) = std::fs::write(&self.path, text) {
                tracing::warn!(%error, "impossible d'enregistrer {}", self.path.display());
            }
            found();
            tokio::time::sleep(Duration::from_millis(300)).await;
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
    fn only_pictures_are_served() {
        assert_eq!(kind(b"RIFF\0\0\0\0WEBPVP8 "), Some("image/webp"));
        assert_eq!(kind(b"<html>"), None);
    }
}
