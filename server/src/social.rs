//! Players, friends and groups, and what a group ticks together.
//!
//! A player is a name and a key made here: no password, no RSI account, no address. Only a
//! fingerprint of the key is kept. A group shares what its members tick and time in StarOS (the
//! Hathor tracker and the executive hangar), and the ship each one picked by hand for the others to
//! see: it never holds anything read from the game.

use std::{
    collections::{BTreeMap, BTreeSet},
    time::{SystemTime, UNIX_EPOCH},
};

use rand::Rng;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::store::{clean, fits, Refusal, Store};

pub const TABLES: &str = "
    CREATE TABLE IF NOT EXISTS groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE,
        owner INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 1, state TEXT NOT NULL, last TEXT);
    CREATE TABLE IF NOT EXISTS players (
        id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL UNIQUE, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE,
        seen INTEGER NOT NULL, team INTEGER REFERENCES groups(id) ON DELETE SET NULL, joined INTEGER NOT NULL DEFAULT 0,
        aboard TEXT, place TEXT);
    CREATE TABLE IF NOT EXISTS friends (
        asker INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        asked INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        accepted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (asker, asked));
    CREATE TABLE IF NOT EXISTS invites (
        team INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
        player INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
        sender TEXT NOT NULL, PRIMARY KEY (team, player));";

const MAX_FRIENDS: i64 = 200;
const MAX_MEMBERS: i64 = 24;
/// A player not seen for a year is forgotten.
const FORGET_DAYS: i64 = 365;
/// Without the letters read for others.
const LETTERS: &[u8] = b"ABCDEFGHJKMNPQRSTVWXYZ23456789";

type Done<T = ()> = Result<T, Refusal>;

pub fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64)
}
fn today() -> i64 {
    now_ms() / 86_400_000
}

/// "ABCD-EFGH": groups of four.
fn code(groups: usize) -> String {
    let mut rng = rand::rng();
    (0..groups).map(|_| (0..4).map(|_| LETTERS[rng.random_range(0..LETTERS.len())] as char).collect::<String>()).collect::<Vec<_>>().join("-")
}
/// As typed by a player: whatever the case, the spaces and the dashes.
fn plain(code: &str) -> String {
    let letters: Vec<char> = code.chars().filter(char::is_ascii_alphanumeric).map(|c| c.to_ascii_uppercase()).take(64).collect();
    letters.chunks(4).map(|c| c.iter().collect::<String>()).collect::<Vec<_>>().join("-")
}
fn fingerprint(key: &str) -> String {
    Sha256::digest(plain(key)).iter().map(|b| format!("{b:02x}")).collect()
}

fn named(name: &str) -> Done<String> {
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
    let fits = (2..=24).contains(&name.chars().count()) && !name.chars().any(|c| c.is_control() || "<>{}\\".contains(c)) && name.chars().any(char::is_alphanumeric);
    if fits { Ok(name) } else { Err(Refusal::Invalid("Le nom doit faire de 2 à 24 caractères")) }
}

// MARK: - What a group shares

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Hathor {
    pub site: String,
    pub steps: [bool; 5],
    pub fired_at: Option<i64>,
    pub duration_min: u32,
    pub respawn_min: u32,
    pub warn_min: u32,
}
impl Default for Hathor {
    fn default() -> Self {
        Self { site: String::new(), steps: [false; 5], fired_at: None, duration_min: 120, respawn_min: 45, warn_min: 5 }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Shared {
    /// "exec/board-1"…
    pub done: BTreeSet<String>,
    /// When each timer started (Unix ms, this server's clock).
    pub timers: BTreeMap<String, i64>,
    pub hathor: Hathor,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub meet: Option<Meeting>,
}

/// A place of the map, by its names.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Spot { pub name: String, pub parent: String, pub system: String }

/// Where the group meets: picked on the map by a member, never read from the game.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Meeting {
    pub name: String,
    pub parent: String,
    pub system: String,
    pub by: String,
    pub at: i64,
}

/// One tap of a member. Times are given as "ms ago": the clocks of the players differ.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(tag = "op", rename_all = "camelCase", rename_all_fields = "camelCase", deny_unknown_fields)]
pub enum Op {
    Step { key: String, done: bool },
    Timer { key: String, ago: Option<i64> },
    Reset { activity: String },
    HathorStep { step: usize, done: bool },
    HathorFire { ago: i64 },
    HathorReset,
    HathorSettings { site: String, duration_min: u32, respawn_min: u32, warn_min: u32 },
    /// None calls it off.
    Meet { place: Option<Spot> },
}

fn valid(key: &str) -> bool {
    key.len() <= 60 && key.split_once('/').is_some_and(|(a, b)| [a, b].iter().all(|p| !p.is_empty() && p.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')))
}

impl Shared {
    fn apply(&mut self, op: &Op) -> Done {
        const WRONG: Refusal = Refusal::Invalid("Étape ou minuteur inconnu");
        let since = |ago: i64| now_ms() - ago.clamp(0, 30 * 86_400_000);
        let room = self.done.len() + self.timers.len() < 300;
        match op {
            Op::Step { key, done: false } => { self.done.remove(key); }
            Op::Step { key, .. } if valid(key) && room => { self.done.insert(key.clone()); }
            Op::Timer { key, ago: None } => { self.timers.remove(key); }
            Op::Timer { key, ago: Some(ago) } if valid(key) && room => { self.timers.insert(key.clone(), since(*ago)); }
            Op::Step { .. } | Op::Timer { .. } => return Err(WRONG),
            Op::Reset { activity } => self.done.retain(|k| k.split_once('/').is_none_or(|(a, _)| a != activity)),
            Op::HathorStep { step, done } => *self.hathor.steps.get_mut(*step).ok_or(WRONG)? = *done,
            Op::HathorFire { ago } => { self.hathor.steps = [true; 5]; self.hathor.fired_at = Some(since(*ago)); }
            Op::Meet { place: None } => self.meet = None,
            Op::Meet { place: Some(spot) } => {
                let [name, parent, system] = [&spot.name, &spot.parent, &spot.system].map(|t| clean(t));
                if ![&name, &parent, &system].iter().all(|t| fits(t)) { return Err(Refusal::Invalid("Nom de lieu invalide")); }
                self.meet = Some(Meeting { name, parent, system, by: String::new(), at: now_ms() });
            }
            Op::HathorReset => { self.hathor.steps = [false; 5]; self.hathor.fired_at = None; }
            Op::HathorSettings { site, duration_min, respawn_min, warn_min } => {
                let h = &mut self.hathor;
                h.site = site.trim().chars().filter(|c| !c.is_control()).take(40).collect();
                h.duration_min = (*duration_min).clamp(5, 600);
                h.respawn_min = (*respawn_min).clamp(1, h.duration_min);
                h.warn_min = (*warn_min).clamp(1, h.duration_min);
            }
        }
        Ok(())
    }
}

// MARK: - What a player sees

/// Where a member says they are, for the squadron: picked by hand, never read from the game.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(tag = "in", rename_all = "camelCase", deny_unknown_fields)]
pub enum Aboard {
    /// At the controls of this ship.
    Ship { name: String },
    /// In the ship of this other member.
    Crew { player: i64 },
    Foot,
}

/// Where a member says they are, or go: picked in StarOS, never read from the game.
#[derive(Deserialize, Debug)]
#[serde(deny_unknown_fields)]
pub struct Whereabouts { pub name: String, pub parent: String, pub system: String, pub going: bool }

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Standing {
    pub name: String,
    pub parent: String,
    pub system: String,
    pub going: bool,
    pub at: i64,
}
/// Then it is no longer shown.
const STANDING_MS: i64 = 2 * 3_600_000;

/// The crew of someone who has no ship any more is nowhere.
fn settle(members: &mut [Person]) {
    let pilots: BTreeSet<i64> = members.iter().filter(|m| matches!(m.aboard, Some(Aboard::Ship { .. }))).map(|m| m.id).collect();
    for m in members {
        if matches!(m.aboard, Some(Aboard::Crew { player }) if !pilots.contains(&player)) { m.aboard = None; }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Person {
    pub id: i64,
    pub name: String,
    /// StarOS is open there.
    #[serde(default)]
    pub online: bool,
    /// In the player's group only.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub aboard: Option<Aboard>,
    /// The same.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub place: Option<Standing>,
}
#[derive(Serialize, Debug)]
pub struct Me {
    pub id: i64,
    pub name: String,
    pub code: String,
}
#[derive(Serialize, Debug)]
pub struct Invite {
    pub team: i64,
    pub name: String,
    pub by: String,
}
#[derive(Serialize, Debug)]
pub struct Team {
    pub id: i64,
    pub name: String,
    pub code: String,
    pub owner: i64,
    pub members: Vec<Person>,
    pub revision: i64,
    pub state: Shared,
    /// The last tap: { by, name, op }.
    pub last: Option<serde_json::Value>,
}
#[derive(Serialize, Debug)]
pub struct View {
    /// This server's clock, to read the times of `state`.
    pub now: i64,
    pub me: Me,
    pub friends: Vec<Person>,
    /// Waiting for this player's answer.
    pub asks: Vec<Person>,
    /// Waiting for the other's.
    pub sent: Vec<Person>,
    pub invites: Vec<Invite>,
    pub group: Option<Team>,
}

fn people(db: &Connection, sql: &str, id: i64) -> rusqlite::Result<Vec<Person>> {
    let mut query = db.prepare(sql)?;
    let rows = query.query_map([id], |r| Ok(Person { id: r.get(0)?, name: r.get(1)?, online: false, aboard: None, place: None }))?;
    rows.collect()
}
const FRIENDS: &str = "SELECT p.id, p.name FROM friends f JOIN players p ON p.id = CASE f.asker WHEN ?1 THEN f.asked ELSE f.asker END
                       WHERE f.accepted = 1 AND ?1 IN (f.asker, f.asked) ORDER BY p.name COLLATE NOCASE";

fn members(db: &Connection, team: i64) -> rusqlite::Result<Vec<Person>> {
    let mut query = db.prepare("SELECT id, name, aboard, place FROM players WHERE team = ?1 ORDER BY joined, id")?;
    let rows = query.query_map([team], |r| {
        let aboard = r.get::<_, Option<String>>(2)?.and_then(|t| serde_json::from_str(&t).ok());
        let place = r.get::<_, Option<String>>(3)?.and_then(|t| serde_json::from_str::<Standing>(&t).ok()).filter(|p| now_ms() - p.at < STANDING_MS);
        Ok(Person { id: r.get(0)?, name: r.get(1)?, online: false, aboard, place })
    })?;
    let mut list = rows.collect::<rusqlite::Result<Vec<_>>>()?;
    settle(&mut list);
    Ok(list)
}

impl Store {
    /// Gives the key of the new player, shown once: only its fingerprint stays here.
    pub fn register(&mut self, name: &str) -> Done<(String, i64)> {
        let (name, key) = (named(name)?, code(6));
        self.0.execute("INSERT INTO players (key, name, code, seen) VALUES (?1, ?2, ?3, ?4)", params![fingerprint(&key), name, code(2), today()])?;
        Ok((key, self.0.last_insert_rowid()))
    }

    pub fn player(&self, key: &str) -> rusqlite::Result<Option<i64>> {
        let id = self.0.query_row("SELECT id FROM players WHERE key = ?1", [fingerprint(key)], |r| r.get(0)).optional()?;
        if let Some(id) = id {
            self.0.execute("UPDATE players SET seen = ?2 WHERE id = ?1 AND seen <> ?2", params![id, today()])?;
        }
        Ok(id)
    }

    pub fn view(&self, id: i64, online: impl Fn(i64) -> bool) -> Done<View> {
        let db = &self.0;
        let (me, team) = db.query_row("SELECT name, code, team FROM players WHERE id = ?1", [id], |r| Ok((Me { id, name: r.get(0)?, code: r.get(1)? }, r.get::<_, Option<i64>>(2)?)))
            .optional()?.ok_or(Refusal::Unknown)?;
        let lit = |mut list: Vec<Person>| { for p in &mut list { p.online = online(p.id); } list };
        let group = team.map(|team| -> Done<Team> {
            let members = lit(members(db, team)?);
            Ok(db.query_row("SELECT name, code, owner, revision, state, last FROM groups WHERE id = ?1", [team], |r| {
                Ok(Team {
                    id: team, name: r.get(0)?, code: r.get(1)?, owner: r.get(2)?, revision: r.get(3)?, members,
                    state: serde_json::from_str(&r.get::<_, String>(4)?).unwrap_or_default(),
                    last: r.get::<_, Option<String>>(5)?.and_then(|t| serde_json::from_str(&t).ok()),
                })
            })?)
        }).transpose()?;
        let mut invites = db.prepare("SELECT i.team, g.name, i.sender FROM invites i JOIN groups g ON g.id = i.team WHERE i.player = ?1")?;
        let invites = invites.query_map([id], |r| Ok(Invite { team: r.get(0)?, name: r.get(1)?, by: r.get(2)? }))?.collect::<Result<_, _>>()?;
        Ok(View {
            now: now_ms(), me, group, invites,
            friends: lit(people(db, FRIENDS, id)?),
            asks: people(db, "SELECT p.id, p.name FROM friends f JOIN players p ON p.id = f.asker WHERE f.asked = ?1 AND f.accepted = 0", id)?,
            sent: people(db, "SELECT p.id, p.name FROM friends f JOIN players p ON p.id = f.asked WHERE f.asker = ?1 AND f.accepted = 0", id)?,
        })
    }

    /// Those whose view shows this player: to tell when something changes.
    pub fn around(&self, id: i64) -> rusqlite::Result<BTreeSet<i64>> {
        let mut query = self.0.prepare(
            "SELECT asked FROM friends WHERE asker = ?1 UNION SELECT asker FROM friends WHERE asked = ?1
             UNION SELECT id FROM players WHERE team = (SELECT team FROM players WHERE id = ?1)
             UNION SELECT player FROM invites WHERE team = (SELECT team FROM players WHERE id = ?1) UNION SELECT ?1")?;
        let rows = query.query_map([id], |r| r.get(0))?;
        rows.collect()
    }

    pub fn rename(&mut self, id: i64, name: &str) -> Done {
        self.0.execute("UPDATE players SET name = ?2 WHERE id = ?1", params![id, named(name)?])?;
        Ok(())
    }

    /// Forgets the player: name, key, friends, invitations, and the group if it was the last one in it.
    pub fn forget(&mut self, id: i64) -> Done {
        if self.team(id)?.is_some() { self.leave(id)?; }
        self.0.execute("DELETE FROM players WHERE id = ?1", [id])?;
        Ok(())
    }

    pub fn forget_old(&mut self) -> Done<usize> {
        let old: Vec<i64> = {
            let mut query = self.0.prepare("SELECT id FROM players WHERE seen < ?1")?;
            let rows = query.query_map([today() - FORGET_DAYS], |r| r.get(0))?;
            rows.collect::<Result<_, _>>()?
        };
        for id in &old { self.forget(*id)?; }
        Ok(old.len())
    }

    // MARK: Friends

    fn count(&self, sql: &str, id: i64) -> rusqlite::Result<i64> {
        self.0.query_row(sql, [id], |r| r.get(0))
    }

    /// Asks the player who has this code. If that one had asked already, they are friends.
    pub fn ask(&mut self, id: i64, code: &str) -> Done {
        let other: i64 = self.0.query_row("SELECT id FROM players WHERE code = ?1", [plain(code)], |r| r.get(0)).optional()?.ok_or(Refusal::Not("Aucun joueur n'a ce code ami"))?;
        if other == id { return Err(Refusal::Not("C'est ton propre code")); }
        for who in [id, other] {
            if self.count("SELECT COUNT(*) FROM friends WHERE ?1 IN (asker, asked)", who)? >= MAX_FRIENDS { return Err(Refusal::Not("Liste d'amis pleine")); }
        }
        if self.0.execute("UPDATE friends SET accepted = 1 WHERE asker = ?1 AND asked = ?2", params![other, id])? == 0 {
            self.0.execute("INSERT OR IGNORE INTO friends (asker, asked) VALUES (?1, ?2)", params![id, other])?;
        }
        Ok(())
    }

    pub fn accept(&mut self, id: i64, other: i64) -> Done {
        let n = self.0.execute("UPDATE friends SET accepted = 1 WHERE asker = ?1 AND asked = ?2", params![other, id])?;
        if n == 0 { Err(Refusal::Unknown) } else { Ok(()) }
    }

    /// Removes a friend, refuses one, or takes a question back.
    pub fn unfriend(&mut self, id: i64, other: i64) -> Done {
        self.0.execute("DELETE FROM friends WHERE (asker = ?1 AND asked = ?2) OR (asker = ?2 AND asked = ?1)", params![id, other])?;
        Ok(())
    }

    // MARK: Groups

    fn team(&self, id: i64) -> rusqlite::Result<Option<i64>> {
        self.0.query_row("SELECT team FROM players WHERE id = ?1", [id], |r| r.get(0)).optional().map(Option::flatten)
    }
    fn my_team(&self, id: i64) -> Done<i64> {
        self.team(id)?.ok_or(Refusal::Not("Tu n'es dans aucun groupe"))
    }

    /// `ops`: what the founder has already ticked, for the group to start from.
    pub fn found(&mut self, id: i64, name: &str, ops: &[Op]) -> Done {
        let name = named(name)?;
        if self.team(id)?.is_some() { return Err(Refusal::Not("Quitte d'abord ton groupe")); }
        let mut state = Shared::default();
        for op in ops.iter().take(400) { state.apply(op)?; }
        self.0.execute("INSERT INTO groups (name, code, owner, state) VALUES (?1, ?2, ?3, ?4)", params![name, code(2), id, serde_json::to_string(&state).unwrap_or_default()])?;
        self.enter(id, self.0.last_insert_rowid())
    }

    fn enter(&self, id: i64, team: i64) -> Done {
        self.0.execute("UPDATE players SET team = ?2, aboard = NULL, place = NULL, joined = (SELECT COALESCE(MAX(joined), 0) + 1 FROM players WHERE team = ?2) WHERE id = ?1", params![id, team])?;
        self.0.execute("DELETE FROM invites WHERE team = ?1 AND player = ?2", params![team, id])?;
        Ok(())
    }

    /// What the player shows the group; None shows nothing.
    pub fn board(&mut self, id: i64, aboard: Option<Aboard>) -> Done {
        let team = self.my_team(id)?;
        let aboard = match aboard {
            Some(Aboard::Ship { name }) => {
                let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
                let fits = (2..=60).contains(&name.chars().count()) && !name.chars().any(|c| c.is_control() || "<>{}\\".contains(c)) && name.chars().any(char::is_alphanumeric);
                if !fits { return Err(Refusal::Invalid("Nom de vaisseau invalide")); }
                Some(Aboard::Ship { name })
            }
            Some(Aboard::Crew { player }) => {
                let pilot = player != id && members(&self.0, team)?.iter().any(|m| m.id == player && matches!(m.aboard, Some(Aboard::Ship { .. })));
                if !pilot { return Err(Refusal::Not("Ce joueur n'a pas de vaisseau")); }
                Some(Aboard::Crew { player })
            }
            other => other,
        };
        self.0.execute("UPDATE players SET aboard = ?2 WHERE id = ?1", params![id, aboard.and_then(|a| serde_json::to_string(&a).ok())])?;
        Ok(())
    }

    /// Where the player says they are; None shows nothing.
    pub fn stand(&mut self, id: i64, place: Option<Whereabouts>) -> Done {
        self.my_team(id)?;
        let place = place.map(|p| {
            let [name, parent, system] = [&p.name, &p.parent, &p.system].map(|t| clean(t));
            if [&name, &parent, &system].iter().all(|t| fits(t)) { Ok(Standing { name, parent, system, going: p.going, at: now_ms() }) } else { Err(Refusal::Invalid("Nom de lieu invalide")) }
        }).transpose()?;
        self.0.execute("UPDATE players SET place = ?2 WHERE id = ?1", params![id, place.and_then(|p| serde_json::to_string(&p).ok())])?;
        Ok(())
    }

    /// Those no longer shown are forgotten, not only hidden.
    pub fn forget_places(&mut self) -> Done {
        self.0.execute("UPDATE players SET place = NULL WHERE place IS NOT NULL AND json_extract(place, '$.at') < ?1", [now_ms() - STANDING_MS])?;
        Ok(())
    }

    fn join(&mut self, id: i64, team: i64) -> Done {
        if self.team(id)?.is_some() { return Err(Refusal::Not("Quitte d'abord ton groupe")); }
        if self.count("SELECT COUNT(*) FROM players WHERE team = ?1", team)? >= MAX_MEMBERS { return Err(Refusal::Not("Ce groupe est complet")); }
        self.enter(id, team)
    }
    pub fn join_code(&mut self, id: i64, code: &str) -> Done {
        let team = self.0.query_row("SELECT id FROM groups WHERE code = ?1", [plain(code)], |r| r.get(0)).optional()?.ok_or(Refusal::Not("Aucun groupe n'a ce code"))?;
        self.join(id, team)
    }
    pub fn join_invite(&mut self, id: i64, team: i64) -> Done {
        self.0.query_row("SELECT 1 FROM invites WHERE team = ?1 AND player = ?2", params![team, id], |_| Ok(())).optional()?.ok_or(Refusal::Not("Cette invitation n'est plus valable"))?;
        self.join(id, team)
    }

    pub fn invite(&mut self, id: i64, friend: i64) -> Done {
        let team = self.my_team(id)?;
        if !people(&self.0, FRIENDS, id)?.iter().any(|p| p.id == friend) { return Err(Refusal::Not("Tu ne peux inviter que tes amis")); }
        if self.team(friend)? == Some(team) { return Ok(()); }
        self.0.execute("INSERT OR IGNORE INTO invites (team, player, sender) SELECT ?1, ?2, name FROM players WHERE id = ?3", params![team, friend, id])?;
        Ok(())
    }
    pub fn decline(&mut self, id: i64, team: i64) -> Done {
        self.0.execute("DELETE FROM invites WHERE team = ?1 AND player = ?2", params![team, id])?;
        Ok(())
    }

    /// The group goes to the member who has been there longest, or away with the last one.
    pub fn leave(&mut self, id: i64) -> Done {
        let team = self.my_team(id)?;
        self.0.execute("UPDATE players SET team = NULL, aboard = NULL, place = NULL WHERE id = ?1", [id])?;
        match members(&self.0, team)?.first() {
            None => { self.0.execute("DELETE FROM groups WHERE id = ?1", [team])?; }
            Some(next) => { self.0.execute("UPDATE groups SET owner = ?3 WHERE id = ?1 AND owner = ?2", params![team, id, next.id])?; }
        }
        Ok(())
    }

    pub fn remove(&mut self, id: i64, member: i64) -> Done {
        let team = self.my_team(id)?;
        let owner: i64 = self.0.query_row("SELECT owner FROM groups WHERE id = ?1", [team], |r| r.get(0))?;
        if owner != id || member == id || self.team(member)? != Some(team) { return Err(Refusal::Not("Seul le chef du groupe peut retirer un membre")); }
        // The one removed knows the code: the group takes another.
        self.0.execute("UPDATE groups SET code = ?2 WHERE id = ?1", params![team, code(2)])?;
        self.leave(member)
    }

    /// A member taps something: it counts for all. `team`: the group it was meant for.
    pub fn tap(&mut self, id: i64, team: i64, op: &Op) -> Done {
        if self.team(id)? != Some(team) { return Err(Refusal::Not("Tu n'es plus dans ce groupe")); }
        let (state, name): (String, String) = self.0.query_row("SELECT g.state, p.name FROM groups g, players p WHERE g.id = ?1 AND p.id = ?2", params![team, id], |r| Ok((r.get(0)?, r.get(1)?)))?;
        let mut state: Shared = serde_json::from_str(&state).unwrap_or_default();
        state.apply(op)?;
        if let (Op::Meet { .. }, Some(meet)) = (op, state.meet.as_mut()) { meet.by.clone_from(&name); }
        let last = serde_json::json!({ "by": id, "name": name, "op": op });
        self.0.execute("UPDATE groups SET state = ?2, last = ?3, revision = revision + 1 WHERE id = ?1", params![team, serde_json::to_string(&state).unwrap_or_default(), last.to_string()])?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_place_is_shown_for_two_hours() {
        let mut store = Store::open(std::path::Path::new(":memory:")).unwrap();
        let (_, id) = store.register("Ada").unwrap();
        store.found(id, "Escadre", &[]).unwrap();
        let shown = |s: &Store| s.view(id, |_| true).unwrap().group.unwrap().members[0].place.clone();
        store.stand(id, Some(Whereabouts { name: "Lorville".into(), parent: "Hurston".into(), system: "Stanton".into(), going: false })).unwrap();
        store.forget_places().unwrap();
        assert_eq!(shown(&store).unwrap().name, "Lorville");
        store.0.execute("UPDATE players SET place = json_set(place, '$.at', ?1)", [now_ms() - STANDING_MS - 1]).unwrap();
        assert_eq!(shown(&store), None, "hidden at once");
        store.forget_places().unwrap();
        assert_eq!(store.count("SELECT COUNT(*) FROM players WHERE id = ?1 AND place IS NOT NULL", id).unwrap(), 0, "then forgotten");
    }
}
