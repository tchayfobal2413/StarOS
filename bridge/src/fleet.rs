//! The player's ships: which ones are theirs, where each was left and in what state.
//!
//! The game only tells about a ship while the player sits at its controls, and never whether it is
//! theirs: the web app asks the first time each ship is flown. What is known afterwards is the last
//! place and state seen, not what happened since (destroyed, towed, stored, flown by someone else).
//! Kept on the PC in `staros-fleet.json`; nothing is sent to the game or online.

use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tokio::sync::watch;

use crate::hub::TriggerReply;

pub const FLEET_FILE: &str = "staros-fleet.json";
const MAX: usize = 300;
/// While a ship is flown, what is known of it is sent and saved again this often.
const EVERY: Duration = Duration::from_secs(20);

/// Where and how a ship was last seen.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Seen {
    /// Unix ms.
    pub at: u64,
    /// Outermost first, like the game's location.
    pub place: Vec<String>,
    /// The place was given by the player.
    pub corrected: bool,
    pub health: Option<f64>,
    pub hydrogen: Option<f64>,
    pub quantum: Option<f64>,
    pub landed: Option<bool>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Ship {
    /// Class name in the game; for a ship added by hand and not flown yet, its name.
    pub id: String,
    pub name: String,
    pub manufacturer: String,
    pub nickname: String,
    pub added: u64,
    pub seen: Option<Seen>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Fleet {
    pub ships: Vec<Ship>,
    /// Flown, but not the player's: never asked again.
    pub ignored: Vec<Ship>,
}

/// What the web app asks for.
#[derive(Deserialize, Debug)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Edit {
    /// The ship flown is the player's, or one added by hand (`ship`: its name).
    ShipAdd { id: u64, ship: String, name: String, #[serde(default)] manufacturer: String },
    ShipIgnore { id: u64, ship: String, name: String },
    /// Neither owned nor ignored any more: asked again on the next flight.
    ShipForget { id: u64, ship: String },
    ShipRename { id: u64, ship: String, nickname: String },
    /// Where the player put it.
    ShipPlace { id: u64, ship: String, place: Vec<String> },
}

/// The parts of a snapshot message used here.
#[derive(Deserialize)]
struct Message { data: Option<Snapshot> }
#[derive(Deserialize)]
struct Snapshot { vehicle: Option<Vehicle>, pilot: Option<Pilot> }
#[derive(Deserialize)]
struct Pilot { #[serde(default)] location: Vec<String> }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Vehicle {
    name: String,
    #[serde(default)] class_name: String,
    #[serde(default)] manufacturer: String,
    health: Option<f64>,
    hydrogen_fuel: Option<f64>,
    quantum_fuel: Option<f64>,
    landed: Option<bool>,
    /// Nothing is known of its state then.
    #[serde(default)] from_seat: bool,
}

struct State {
    fleet: Fleet,
    /// At the controls now.
    flown: Option<Ship>,
    told: Option<Instant>,
}

pub struct Store {
    path: PathBuf,
    state: Mutex<State>,
    status: watch::Sender<Arc<str>>,
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

fn clean(text: &str, max: usize) -> String {
    text.trim().chars().filter(|c| !c.is_control()).take(max).collect::<String>().trim().to_owned()
}

fn compact(name: &str) -> String {
    name.to_lowercase().chars().filter(|c| c.is_alphanumeric()).collect()
}

impl Fleet {
    /// The ship flown among those known: by class, else one added by hand under its name.
    fn find(&mut self, flown: &Ship) -> Option<&mut Ship> {
        let by_id = self.ships.iter().position(|s| s.id == flown.id);
        let at = by_id.or_else(|| {
            let (name, full) = (compact(&flown.name), compact(&format!("{}{}", flown.manufacturer, flown.name)));
            self.ships.iter().position(|s| s.seen.is_none() && s.id == s.name && [&name, &full].contains(&&compact(&s.name)))
        })?;
        Some(&mut self.ships[at])
    }

    /// Notes what is seen of the ship flown. True when it is one of the player's.
    fn note(&mut self, flown: &Ship) -> bool {
        let Some(ship) = self.find(flown) else { return false };
        ship.id = flown.id.clone();
        ship.name = flown.name.clone();
        ship.manufacturer = flown.manufacturer.clone();
        let before = ship.seen.take().unwrap_or_default();
        let mut seen = flown.seen.clone().unwrap_or_default();
        if seen.place.is_empty() {
            seen.place = before.place;
            seen.corrected = before.corrected;
        }
        ship.seen = Some(seen);
        true
    }
}

impl Store {
    pub fn load(path: PathBuf) -> Arc<Self> {
        let fleet = std::fs::read_to_string(&path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        let store = Arc::new(Self { path, state: Mutex::new(State { fleet, flown: None, told: None }), status: watch::channel(Arc::from("")).0 });
        store.publish();
        store
    }

    /// The `{"type":"fleet","data":{ships,ignored,flown,known}}` message.
    pub fn subscribe(&self) -> watch::Receiver<Arc<str>> {
        self.status.subscribe()
    }

    fn publish(&self) {
        let message = {
            let state = self.state.lock().unwrap();
            let known = state.flown.as_ref().map(|f| {
                if state.fleet.ships.iter().any(|s| s.id == f.id) { "owned" }
                else if state.fleet.ignored.iter().any(|s| s.id == f.id) { "ignored" }
                else { "new" }
            });
            serde_json::json!({ "type": "fleet", "data": {
                "ships": state.fleet.ships, "ignored": state.fleet.ignored, "flown": state.flown, "known": known, "now": now_ms(),
            } })
        };
        self.status.send_replace(Arc::from(message.to_string()));
    }

    fn save(&self) -> Result<(), String> {
        let text = serde_json::to_string_pretty(&self.state.lock().unwrap().fleet).unwrap_or_default();
        std::fs::write(&self.path, text).map_err(|e| format!("Impossible d'enregistrer {} : {e}", self.path.display()))
    }

    /// Follows the ship flown: called with every snapshot message (None: no game).
    pub fn see(&self, snapshot: Option<&str>) {
        let data = snapshot.and_then(|t| serde_json::from_str::<Message>(t).ok()).and_then(|m| m.data);
        let location = data.as_ref().and_then(|d| d.pilot.as_ref()).map(|p| p.location.clone()).unwrap_or_default();
        let flown = data.and_then(|d| d.vehicle).and_then(|v| {
            let id = if v.class_name.trim().is_empty() { &v.name } else { &v.class_name }.trim().to_owned();
            (!id.is_empty()).then(|| Ship {
                id,
                name: v.name.trim().to_owned(),
                manufacturer: v.manufacturer.trim().to_owned(),
                seen: Some(Seen {
                    at: now_ms(), place: location, corrected: false,
                    health: v.health, hydrogen: v.hydrogen_fuel, quantum: v.quantum_fuel, landed: v.landed.filter(|_| !v.from_seat),
                }),
                ..Ship::default()
            })
        });
        let (tell, save) = {
            let mut state = self.state.lock().unwrap();
            let before = state.flown.take();
            let same = before.as_ref().map(|s| &s.id) == flown.as_ref().map(|s| &s.id);
            if flown.is_none() && before.is_none() {
                return;
            }
            // Out of the ship: what was last seen at its controls is what is kept.
            let left = if same { None } else { before.as_ref() };
            let mut save = left.is_some_and(|ship| state.fleet.note(ship));
            let due = !same || state.told.is_none_or(|t| t.elapsed() >= EVERY);
            if due {
                if let Some(ship) = &flown {
                    save |= state.fleet.note(ship);
                }
                state.told = Some(Instant::now());
            }
            state.flown = flown;
            (due, save)
        };
        if tell {
            self.publish();
        }
        if save {
            if let Err(error) = self.save() {
                tracing::warn!(%error, "flotte");
            }
        }
    }

    pub fn edit(&self, edit: Edit) -> (u64, TriggerReply) {
        let (id, result) = {
            let mut state = self.state.lock().unwrap();
            let State { fleet, flown, .. } = &mut *state;
            match edit {
                Edit::ShipAdd { id, ship, name, manufacturer } => (id, add(fleet, flown.as_ref(), &ship, &name, &manufacturer)),
                Edit::ShipIgnore { id, ship, name } => {
                    let (ship, name) = (clean(&ship, 120), clean(&name, 80));
                    (id, if ship.is_empty() || name.is_empty() {
                        Err("Vaisseau sans nom")
                    } else if fleet.ignored.len() >= MAX {
                        Err("Trop de vaisseaux enregistrés")
                    } else {
                        fleet.ships.retain(|s| s.id != ship);
                        fleet.ignored.retain(|s| s.id != ship);
                        fleet.ignored.push(Ship { id: ship, name, added: now_ms(), ..Ship::default() });
                        Ok(())
                    })
                }
                Edit::ShipForget { id, ship } => {
                    fleet.ships.retain(|s| s.id != ship);
                    fleet.ignored.retain(|s| s.id != ship);
                    (id, Ok(()))
                }
                Edit::ShipRename { id, ship, nickname } => (id, owned(fleet, &ship).map(|s| s.nickname = clean(&nickname, 40))),
                Edit::ShipPlace { id, ship, place } => {
                    let place: Vec<String> = place.iter().map(|p| clean(p, 80)).filter(|p| !p.is_empty()).take(8).collect();
                    (id, owned(fleet, &ship).map(|s| {
                        let seen = s.seen.get_or_insert_default();
                        (seen.place, seen.corrected, seen.at) = (place, true, now_ms());
                    }))
                }
            }
        };
        if let Err(message) = result {
            return (id, TriggerReply::new("notAllowed", message));
        }
        self.publish();
        (id, match self.save() {
            Ok(()) => TriggerReply::new("ok", ""),
            Err(message) => TriggerReply::new("error", message),
        })
    }
}

fn owned<'a>(fleet: &'a mut Fleet, id: &str) -> Result<&'a mut Ship, &'static str> {
    fleet.ships.iter_mut().find(|s| s.id == id).ok_or("Ce vaisseau n'est pas dans ta flotte")
}

fn add(fleet: &mut Fleet, flown: Option<&Ship>, ship: &str, name: &str, manufacturer: &str) -> Result<(), &'static str> {
    let (id, name) = (clean(ship, 120), clean(name, 80));
    if id.is_empty() || compact(&name).len() < 2 {
        return Err("Vaisseau sans nom");
    }
    if fleet.ships.iter().any(|s| s.id == id || compact(&s.name) == compact(&name)) {
        return Err("Ce vaisseau est déjà dans ta flotte");
    }
    if fleet.ships.len() >= MAX {
        return Err("Trop de vaisseaux enregistrés");
    }
    fleet.ignored.retain(|s| s.id != id);
    fleet.ships.push(Ship { id: id.clone(), name, manufacturer: clean(manufacturer, 60), added: now_ms(), ..Ship::default() });
    if let Some(flown) = flown.filter(|f| f.id == id) {
        fleet.note(flown);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn snapshot(class: &str, name: &str, place: &[&str], hydrogen: f64) -> String {
        serde_json::json!({ "type": "snapshot", "data": {
            "vehicle": { "name": name, "className": class, "manufacturer": "Anvil", "health": 0.8, "hydrogenFuel": hydrogen, "landed": true },
            "pilot": { "location": place },
        } }).to_string()
    }
    const ON_FOOT: &str = r#"{"type":"snapshot","data":{"vehicle":null,"pilot":{"location":["Stanton"]}}}"#;

    fn store(name: &str) -> Arc<Store> {
        let path = std::env::temp_dir().join(format!("staros-fleet-{name}-{}.json", std::process::id()));
        std::fs::remove_file(&path).ok();
        Store::load(path)
    }
    fn message(s: &Store) -> serde_json::Value {
        serde_json::from_str::<serde_json::Value>(&s.subscribe().borrow().clone()).unwrap()["data"].clone()
    }

    #[test]
    fn a_new_ship_is_asked_then_followed() {
        let s = store("follow");
        s.see(Some(&snapshot("ANVL_Asgard", "Asgard", &["Stanton", "Hurston"], 0.9)));
        assert_eq!(message(&s)["known"], "new");
        assert!(message(&s)["ships"].as_array().unwrap().is_empty(), "never added on its own");
        let (id, reply) = s.edit(Edit::ShipAdd { id: 7, ship: "ANVL_Asgard".into(), name: "Asgard".into(), manufacturer: "Anvil".into() });
        assert_eq!((id, reply.outcome), (7, "ok"));
        assert_eq!(message(&s)["known"], "owned");
        assert_eq!(message(&s)["ships"][0]["seen"]["place"][1], "Hurston", "known at once");
        // Moves, then the player gets out: the last state at the controls is kept, with the place of then.
        s.see(Some(&snapshot("ANVL_Asgard", "Asgard", &["Stanton", "Crusader"], 0.4)));
        s.see(Some(ON_FOOT));
        let m = message(&s);
        assert!(m["flown"].is_null());
        assert_eq!(m["ships"][0]["seen"]["place"][1], "Crusader");
        assert_eq!(m["ships"][0]["seen"]["hydrogen"], 0.4);
        // Kept for the next run.
        assert_eq!(Store::load(s.path.clone()).state.lock().unwrap().fleet, s.state.lock().unwrap().fleet);
        std::fs::remove_file(&s.path).ok();
    }

    #[test]
    fn someone_elses_ship_is_not_asked_again() {
        let s = store("ignore");
        s.see(Some(&snapshot("DRAK_Clipper", "Clipper", &["Pyro"], 1.0)));
        s.edit(Edit::ShipIgnore { id: 1, ship: "DRAK_Clipper".into(), name: "Clipper".into() });
        s.see(None);
        s.see(Some(&snapshot("DRAK_Clipper", "Clipper", &["Pyro"], 1.0)));
        assert_eq!(message(&s)["known"], "ignored");
        s.edit(Edit::ShipForget { id: 2, ship: "DRAK_Clipper".into() });
        assert_eq!(message(&s)["known"], "new");
        std::fs::remove_file(&s.path).ok();
    }

    #[test]
    fn a_ship_added_by_hand_is_recognised_when_flown() {
        let s = store("hand");
        s.edit(Edit::ShipAdd { id: 1, ship: "Anvil Asgard".into(), name: "Anvil Asgard".into(), manufacturer: String::new() });
        assert_eq!(s.edit(Edit::ShipAdd { id: 1, ship: "x".into(), name: "anvil asgard".into(), manufacturer: String::new() }).1.outcome, "notAllowed");
        s.see(Some(&snapshot("ANVL_Asgard", "Asgard", &[], 1.0)));
        let m = message(&s);
        assert_eq!((m["known"].as_str(), m["ships"].as_array().unwrap().len()), (Some("owned"), 1));
        // The place given by the player stays until the game gives one.
        s.edit(Edit::ShipPlace { id: 1, ship: "ANVL_Asgard".into(), place: vec!["Stanton".into(), " Area18 ".into()] });
        s.see(Some(ON_FOOT));
        let m = message(&s);
        assert_eq!((m["ships"][0]["seen"]["place"][1].as_str(), m["ships"][0]["seen"]["corrected"].as_bool()), (Some("Area18"), Some(true)));
        std::fs::remove_file(&s.path).ok();
    }
}
