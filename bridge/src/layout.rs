//! Tiles shown on screen: for each row of tiles (flight, on foot, power presets), the order the
//! player chose and the tiles they hid. Only what the iPad shows changes: no key is pressed.
//!
//! Kept on the PC, so every iPad shows the same tiles, and the same for every ship; saved in
//! `staros-layout.json`. The web app knows the tiles: it adds the ones missing from a list (a tile
//! added in a newer version) at the end, shown, and ignores ids it does not know.

use std::collections::{BTreeMap, HashSet};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

use crate::hub::TriggerReply;

pub const LAYOUT_FILE: &str = "staros-layout.json";

/// The rows of tiles that can be set: Vol, À pied, Énergie presets.
pub const DECKS: [&str; 3] = ["ship", "foot", "power"];
const MAX_TILES: usize = 40;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Tile {
    pub id: String,
    #[serde(default = "shown")]
    pub shown: bool,
}

fn shown() -> bool {
    true
}

/// Deck name → its tiles in order. A deck missing here shows its default tiles.
pub type Layout = BTreeMap<String, Vec<Tile>>;

fn is_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 32 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

/// Keeps the known decks, valid ids once each; an empty list means the default tiles.
fn clean(layout: Layout) -> Result<Layout, String> {
    let mut out = Layout::new();
    for (deck, tiles) in layout {
        if !DECKS.contains(&deck.as_str()) {
            return Err(format!("Rangée de tuiles inconnue : {deck}"));
        }
        if tiles.len() > MAX_TILES {
            return Err("Trop de tuiles".into());
        }
        let mut seen = HashSet::new();
        let mut kept = Vec::new();
        for tile in tiles {
            if !is_id(&tile.id) {
                return Err("Identifiant de tuile invalide".into());
            }
            if seen.insert(tile.id.clone()) {
                kept.push(tile);
            }
        }
        if !kept.is_empty() {
            out.insert(deck, kept);
        }
    }
    Ok(out)
}

pub struct Layouts {
    path: PathBuf,
    layout: Mutex<Layout>,
    status: watch::Sender<Arc<str>>,
}

impl Layouts {
    pub fn load(path: PathBuf) -> Arc<Self> {
        let layout = std::fs::read_to_string(&path)
            .ok()
            .and_then(|t| serde_json::from_str(&t).ok())
            .and_then(|l| clean(l).ok())
            .unwrap_or_default();
        let layouts = Arc::new(Self { path, layout: Mutex::new(layout), status: watch::channel(Arc::from("")).0 });
        layouts.publish();
        layouts
    }

    /// The `{"type":"layout","data":{deck:[{id,shown}]}}` message.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    fn publish(&self) {
        let layout = self.layout.lock().unwrap().clone();
        let message = serde_json::json!({ "type": "layout", "data": layout });
        self.status.send_replace(Arc::from(message.to_string()));
    }

    /// Replaces the decks given (the others stay as they are); an empty list goes back to the default.
    pub fn save(&self, decks: Layout) -> TriggerReply {
        let saved = {
            let mut layout = self.layout.lock().unwrap();
            let given: Vec<String> = decks.keys().cloned().collect();
            let decks = match clean(decks) {
                Ok(decks) => decks,
                Err(message) => return TriggerReply::new("notAllowed", message),
            };
            for deck in given {
                match decks.get(&deck) {
                    Some(tiles) => layout.insert(deck, tiles.clone()),
                    None => layout.remove(&deck),
                };
            }
            serde_json::to_string_pretty(&*layout).unwrap_or_default()
        };
        self.publish();
        match std::fs::write(&self.path, saved) {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(e) => TriggerReply::new("error", format!("Impossible d'enregistrer {} : {e}", self.path.display())),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tiles(list: &[(&str, bool)]) -> Vec<Tile> {
        list.iter().map(|(id, shown)| Tile { id: (*id).into(), shown: *shown }).collect()
    }

    #[test]
    fn save_reload_and_reset() {
        let path = std::env::temp_dir().join(format!("staros-layout-test-{}.json", std::process::id()));
        let l = Layouts::load(path.clone());
        let mut decks = Layout::new();
        decks.insert("ship".into(), tiles(&[("gear", true), ("doors", false), ("gear", false)]));
        decks.insert("power".into(), tiles(&[("even", true)]));
        assert_eq!(l.save(decks).outcome, "ok");
        assert!(l.subscribe().borrow().contains("\"doors\""));

        let again = Layouts::load(path.clone());
        let saved = again.layout.lock().unwrap().clone();
        assert_eq!(saved["ship"], tiles(&[("gear", true), ("doors", false)]), "duplicates dropped");

        // Only the decks given change; an empty list is the default again.
        let mut reset = Layout::new();
        reset.insert("ship".into(), vec![]);
        assert_eq!(again.save(reset).outcome, "ok");
        let now = again.layout.lock().unwrap().clone();
        assert!(!now.contains_key("ship"));
        assert!(now.contains_key("power"));

        let mut bad = Layout::new();
        bad.insert("weapons".into(), tiles(&[("fire", true)]));
        assert_eq!(again.save(bad).outcome, "notAllowed");
        let mut bad = Layout::new();
        bad.insert("foot".into(), tiles(&[("a b", true)]));
        assert_eq!(again.save(bad).outcome, "notAllowed");
        std::fs::remove_file(path).ok();
    }
}
