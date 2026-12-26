//! The shared places, in one SQLite file. Nothing here says who sent what.
//! Players and groups are in the same file: see social.rs.

use std::path::Path;

use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};

const KINDS: [&str; 3] = ["station", "outpost", "poi"];
/// Beyond this, players can't add any more: far above what the game has.
const MAX_PLACES: i64 = 5000;

/// What a player shares, and what the map shows: all of it typed or confirmed by hand.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Place {
    pub name: String,
    /// station, outpost or poi.
    pub kind: String,
    /// The world it is around, by name: the ids of the map differ between sources.
    pub parent: String,
    pub system: String,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Entry {
    pub id: i64,
    #[serde(flatten)]
    pub place: Place,
    /// approved (on the map) or rejected (taken off by the administrator).
    pub status: String,
    /// How many times it was shared.
    pub votes: i64,
}

#[derive(Debug, PartialEq)]
pub enum Refusal {
    Invalid(&'static str),
    Full,
    Exists,
    Unknown,
    /// Something the player may not do, or not now.
    Not(&'static str),
    /// Too many requests at once.
    Busy,
    Broken(String),
}
impl From<rusqlite::Error> for Refusal {
    fn from(error: rusqlite::Error) -> Self {
        Refusal::Broken(error.to_string())
    }
}

/// For comparing names, whatever the case and the punctuation.
fn compact(text: &str) -> String {
    text.to_lowercase().chars().filter(|c| c.is_alphanumeric()).collect()
}

pub fn clean(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}
/// Reads like the name of a place.
pub fn fits(text: &str) -> bool {
    (2..=80).contains(&text.chars().count()) && !text.contains("://") && !text.chars().any(|c| c.is_control() || "<>{}\\".contains(c)) && compact(text).len() >= 2
}

impl Place {
    fn checked(self) -> Result<Self, Refusal> {
        let place = Place { name: clean(&self.name), kind: self.kind, parent: clean(&self.parent), system: clean(&self.system) };
        if !fits(&place.name) {
            return Err(Refusal::Invalid("Nom de lieu invalide"));
        }
        if !fits(&place.parent) || !fits(&place.system) {
            return Err(Refusal::Invalid("Planète ou système invalide"));
        }
        if !KINDS.contains(&place.kind.as_str()) {
            return Err(Refusal::Invalid("Type de lieu inconnu"));
        }
        Ok(place)
    }

    /// Two places of the same name in the same system are the same place.
    fn key(&self) -> String {
        format!("{}/{}", compact(&self.system), compact(&self.name))
    }
}

pub struct Store(pub(crate) Connection);

const COLUMNS: &str = "id, name, kind, parent, system, status, votes";
fn entry(row: &Row) -> rusqlite::Result<Entry> {
    Ok(Entry { id: row.get(0)?, place: Place { name: row.get(1)?, kind: row.get(2)?, parent: row.get(3)?, system: row.get(4)? }, status: row.get(5)?, votes: row.get(6)? })
}

impl Store {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        let db = Connection::open(path)?;
        db.pragma_update(None, "journal_mode", "WAL")?;
        db.pragma_update(None, "foreign_keys", "ON")?;
        db.execute_batch(crate::social::TABLES)?;
        // Added after the first version: the databases made before don't have it.
        if db.prepare("SELECT aboard FROM players").is_err() { db.execute("ALTER TABLE players ADD COLUMN aboard TEXT", [])?; }
        if db.prepare("SELECT place FROM players").is_err() { db.execute("ALTER TABLE players ADD COLUMN place TEXT", [])?; }
        db.execute_batch(
            "CREATE TABLE IF NOT EXISTS places (
                id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL, kind TEXT NOT NULL, parent TEXT NOT NULL, system TEXT NOT NULL,
                status TEXT NOT NULL, votes INTEGER NOT NULL DEFAULT 1);
             CREATE TABLE IF NOT EXISTS meta (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
             INSERT OR IGNORE INTO meta VALUES ('revision', 1);",
        )?;
        Ok(Self(db))
    }

    /// A whole copy, even while the server runs.
    pub fn backup(&self, to: &str) -> rusqlite::Result<()> {
        self.0.execute("VACUUM INTO ?1", [to]).map(|_| ())
    }

    /// Goes up each time the public map changes.
    pub fn revision(&self) -> rusqlite::Result<i64> {
        self.0.query_row("SELECT value FROM meta WHERE name = 'revision'", [], |r| r.get(0))
    }

    /// The places everyone gets, or all of them with their status.
    pub fn list(&self, all: bool) -> rusqlite::Result<Vec<Entry>> {
        let filter = if all { "" } else { "WHERE status = 'approved'" };
        let mut query = self.0.prepare(&format!("SELECT {COLUMNS} FROM places {filter} ORDER BY id"))?;
        let rows = query.query_map([], entry)?;
        rows.collect()
    }

    /// A player shares a place: it is on everyone's map at once. One already known only counts one more: one taken off stays off.
    pub fn share(&mut self, place: Place) -> Result<(), Refusal> {
        let place = place.checked()?;
        if self.0.execute("UPDATE places SET votes = votes + 1 WHERE key = ?1", [place.key()])? > 0 {
            return Ok(());
        }
        let count: i64 = self.0.query_row("SELECT COUNT(*) FROM places", [], |r| r.get(0))?;
        if count >= MAX_PLACES {
            return Err(Refusal::Full);
        }
        self.insert(&place, "approved")?;
        self.changed()
    }

    fn insert(&self, place: &Place, status: &str) -> Result<(), Refusal> {
        self.0.execute(
            "INSERT INTO places (key, name, kind, parent, system, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![place.key(), place.name, place.kind, place.parent, place.system, status],
        )?;
        Ok(())
    }

    /// The administrator puts a place on the map.
    pub fn add(&mut self, place: Place) -> Result<(), Refusal> {
        let place = place.checked()?;
        if self.taken(&place, 0)? {
            return Err(Refusal::Exists);
        }
        self.insert(&place, "approved")?;
        self.changed()
    }

    fn taken(&self, place: &Place, but: i64) -> rusqlite::Result<bool> {
        Ok(self.0.query_row("SELECT 1 FROM places WHERE key = ?1 AND id <> ?2", params![place.key(), but], |_| Ok(())).optional()?.is_some())
    }

    /// The administrator corrects a place, takes it off the map or puts it back.
    pub fn decide(&mut self, id: i64, place: Place, status: &str) -> Result<(), Refusal> {
        let place = place.checked()?;
        if !["approved", "rejected"].contains(&status) {
            return Err(Refusal::Invalid("Statut inconnu"));
        }
        if self.taken(&place, id)? {
            return Err(Refusal::Exists);
        }
        let changed = self.0.execute(
            "UPDATE places SET key = ?2, name = ?3, kind = ?4, parent = ?5, system = ?6, status = ?7 WHERE id = ?1",
            params![id, place.key(), place.name, place.kind, place.parent, place.system, status],
        )?;
        if changed == 0 { Err(Refusal::Unknown) } else { self.changed() }
    }

    pub fn delete(&mut self, id: i64) -> Result<(), Refusal> {
        if self.0.execute("DELETE FROM places WHERE id = ?1", [id])? == 0 { Err(Refusal::Unknown) } else { self.changed() }
    }

    fn changed(&self) -> Result<(), Refusal> {
        self.0.execute("UPDATE meta SET value = value + 1 WHERE name = 'revision'", [])?;
        Ok(())
    }
}
