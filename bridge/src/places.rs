//! Places the player added to the Star Map: quantum destinations the catalog did not know, each one
//! accepted by the player on arrival (see web/discover.js).
//!
//! Kept in `staros-places.json`, apart from the catalog, so downloading that one again loses nothing.
//! The game gives a stable id and a name, never coordinates: only the world it is around is known.

use serde::{Deserialize, Serialize};

use crate::catalog::{Catalog, Node, SHARED};

pub const PLACES_FILE: &str = "staros-places.json";
const MAX: usize = 500;
const KINDS: [&str; 3] = ["station", "outpost", "poi"];
pub const WORLDS: [&str; 3] = ["system", "planet", "moon"];

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Places {
    pub added: Vec<Added>,
    /// Names the game gives to places the catalog has under another one (spelling, language): they replace it.
    pub linked: Vec<Linked>,
    pub ignored: Vec<Ignored>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Added {
    /// The game's own id for it.
    pub game: String,
    pub name: String,
    pub kind: String,
    /// The world it is around: node id, and name in case the id changes.
    pub parent: String,
    pub parent_name: String,
    /// Offered to everyone (see online.rs).
    pub shared: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Linked {
    pub game: String,
    pub name: String,
    pub node: String,
    pub node_name: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Ignored {
    pub game: String,
    pub name: String,
}

/// What the web app asks for.
#[derive(Deserialize, Debug)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Edit {
    /// Adds a place, or changes the kind or the world of one already added.
    PlaceAdd { id: u64, game: String, name: String, kind: String, parent: String },
    PlaceLink { id: u64, game: String, name: String, node: String },
    PlaceIgnore { id: u64, game: String, name: String },
    /// Forgets what was decided: it will be asked again next time.
    PlaceForget { id: u64, game: String },
}

impl Edit {
    pub fn id(&self) -> u64 {
        match self {
            Edit::PlaceAdd { id, .. } | Edit::PlaceLink { id, .. } | Edit::PlaceIgnore { id, .. } | Edit::PlaceForget { id, .. } => *id,
        }
    }
}

fn clean(text: &str, max: usize) -> String {
    text.trim().chars().filter(|c| !c.is_control()).take(max).collect()
}

/// A catalog id like the others (letters then digits, see nav::is_node_id), always the same for a place:
/// favorites keep it. FNV-1a of the game's id, which can hold anything.
pub fn node_id(game: &str) -> String {
    let hash = game.bytes().fold(0xcbf2_9ce4_8422_2325_u64, |h, b| (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3));
    format!("me{}", hash % 1_000_000_000_000)
}

/// For comparing names, whatever the case and the punctuation.
pub fn compact(name: &str) -> String {
    name.to_lowercase().chars().filter(|c| c.is_alphanumeric()).collect()
}

impl Places {
    fn forget(&mut self, game: &str) {
        self.added.retain(|p| p.game != game);
        self.linked.retain(|p| p.game != game);
        self.ignored.retain(|p| p.game != game);
    }

    pub fn edit(&mut self, edit: Edit, catalog: &Catalog) -> Result<(), String> {
        let named = |game: &str, name: &str| -> Result<(String, String), String> {
            let (game, name) = (clean(game, 120), clean(name, 80));
            if game.is_empty() || compact(&name).len() < 2 { Err("Lieu sans nom".into()) } else { Ok((game, name)) }
        };
        if !matches!(edit, Edit::PlaceForget { .. }) && self.added.len() + self.linked.len() + self.ignored.len() >= MAX {
            return Err("Trop de lieux enregistrés : supprimes-en dans les Réglages".into());
        }
        match edit {
            Edit::PlaceAdd { game, name, kind, parent, .. } => {
                let (game, name) = named(&game, &name)?;
                if !KINDS.contains(&kind.as_str()) {
                    return Err("Type de lieu inconnu".into());
                }
                let world = catalog.find(&parent).filter(|n| WORLDS.contains(&n.kind.as_str())).ok_or("Planète ou système absent de la carte")?;
                let mut place = Added { game, name, kind, parent, parent_name: world.name.clone(), shared: false };
                match self.added.iter_mut().find(|p| p.game == place.game) {
                    Some(old) => {
                        place.shared = old.shared;
                        *old = place; // keeps its rank in the list
                    }
                    None => {
                        self.forget(&place.game);
                        self.added.push(place);
                    }
                }
            }
            Edit::PlaceLink { game, name, node, .. } => {
                let (game, name) = named(&game, &name)?;
                let target = catalog.find(&node).ok_or("Lieu absent de la carte")?;
                if target.mine && target.game == game {
                    return Err("C'est le même lieu".into());
                }
                let link = Linked { game, name, node, node_name: target.names.first().unwrap_or(&target.name).clone() };
                self.forget(&link.game);
                self.linked.push(link);
            }
            Edit::PlaceIgnore { game, name, .. } => {
                let (game, name) = named(&game, &name)?;
                self.forget(&game);
                self.ignored.push(Ignored { game, name });
            }
            Edit::PlaceForget { game, .. } => self.forget(&game),
        }
        Ok(())
    }

    /// Puts them on the map. A place the catalog has learnt about since is not there twice.
    pub fn apply(&self, catalog: &mut Catalog) {
        for place in &self.added {
            let parent = catalog.find(&place.parent)
                .or_else(|| catalog.nodes.iter().find(|n| WORLDS.contains(&n.kind.as_str()) && n.name == place.parent_name))
                .map(|n| n.id.clone());
            let Some(parent) = parent else { continue };
            let (system, name) = (catalog.system_of(&parent), compact(&place.name));
            let twin = catalog.nodes.iter()
                .position(|n| !n.mine && !WORLDS.contains(&n.kind.as_str()) && (compact(&n.name) == name || compact(&n.alias) == name) && catalog.system_of(&n.id) == system);
            // Shared by the players: it stays the player's own, with the id their favorites know.
            let twin = twin.filter(|&i| !catalog.nodes[i].id.starts_with(SHARED) || { catalog.nodes.remove(i); false });
            if let Some(i) = twin {
                catalog.nodes[i].game = place.game.clone();
                continue;
            }
            catalog.nodes.push(Node {
                id: node_id(&place.game),
                name: place.name.clone(),
                kind: place.kind.clone(),
                parent: Some(parent),
                detail: "Découvert".into(),
                game: place.game.clone(),
                mine: true,
                ..Node::default()
            });
        }
        for link in &self.linked {
            let index = catalog.nodes.iter().position(|n| n.id == link.node).or_else(|| catalog.nodes.iter().position(|n| n.name == link.node_name));
            if let Some(i) = index {
                let node = &mut catalog.nodes[i];
                // The game's own spelling is the one its search finds.
                let old = std::mem::replace(&mut node.name, link.name.clone());
                if old != node.name {
                    node.names.push(old);
                }
                node.search.clear();
                if node.game.is_empty() {
                    node.game = link.game.clone();
                }
            }
        }
    }
}
