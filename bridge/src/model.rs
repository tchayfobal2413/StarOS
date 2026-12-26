//! The JSON state sent to the web app, and its conversion from the game's protobuf frames.
//!
//! The web app never sees the protobuf schema: when CIG changes it, only this file follows.

use std::collections::BTreeMap;

use sc_telemetry_client::TrackedContract;
use sc_telemetry_proto::v1 as pb;
use serde::Serialize;

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum GameState {
    #[default]
    Unknown,
    FrontEnd,
    Loading,
    InGame,
}

/// What the player's character is doing: the web app shows the ship when seated in one, the
/// character otherwise.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum Locomotion {
    #[default]
    Unknown,
    OnFoot,
    Eva,
    Seated,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum CrewRole {
    #[default]
    Unknown,
    Pilot,
    Gunner,
    Crew,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum Deployment {
    #[default]
    Unknown,
    Retracted,
    Deploying,
    Deployed,
    Retracting,
}

impl Deployment {
    pub fn is_out_or_deploying(self) -> bool {
        matches!(self, Self::Deployed | Self::Deploying)
    }
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum MasterMode {
    #[default]
    Unknown,
    Navigation,
    Scm,
    Stealth,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq, Hash, Default)]
#[serde(rename_all = "camelCase")]
pub enum LightLevel {
    #[default]
    Unknown,
    Off,
    Nominal,
    Minor,
    Major,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum QuantumState {
    #[default]
    Unknown,
    Off,
    Idle,
    Aligning,
    Traveling,
    Cooldown,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
pub struct Light {
    pub level: LightLevel,
    pub flashing: bool,
}

impl Light {
    pub fn new(level: LightLevel) -> Self {
        Self { level, flashing: false }
    }
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Power {
    pub powerplants: bool,
    pub engines: bool,
    pub weapons: bool,
    pub coolers: bool,
    pub life_support: bool,
    pub gravity_generators: bool,
    pub sensors: bool,
    pub shield_generators: bool,
    pub shield_emitters: bool,
}

impl Power {
    /// Shields count as powered when generators and emitters are both on.
    pub fn shields(&self) -> bool {
        self.shield_generators && self.shield_emitters
    }
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
pub struct Shields {
    /// Overall level, 0..1.
    pub level: f64,
    /// Health of each face, 0..1, in the game's order: front, back, left, right.
    /// 1 value = bubble, 2 = front/back, 4 = quadrants.
    pub faces: Vec<f64>,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
pub struct Doors {
    pub open: Option<bool>,
    pub locked: Option<bool>,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Default)]
pub struct Assist {
    /// The pilot can toggle it.
    pub available: bool,
    /// It is in effect.
    pub active: bool,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Assists {
    pub coupled: Assist,
    pub esp: Assist,
    pub gravity_compensation: Assist,
    pub g_safe: Assist,
    pub cruise: Assist,
    pub speed_limiter: Assist,
    pub proximity_assist: Assist,
    pub stability: Assist,
    pub core: Assist,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Instruments {
    /// m/s
    pub speed: f64,
    /// m above sea level, only near a planet.
    pub altitude: Option<f64>,
    pub radar_altitude: f64,
    pub vertical_speed: f64,
    /// 0..360
    pub heading: f64,
    pub g_force: Option<f64>,
    pub g_peak: Option<f64>,
    pub boost_engaged: bool,
    pub boost_reserves: f64,
    pub boost_critical: bool,
    /// kg/m³
    pub atmospheric_density: f64,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Quantum {
    pub state: QuantumState,
    pub spool: f64,
    pub calibration: f64,
    pub destination: Option<String>,
    /// The game's stable name for it, the same in every language.
    pub destination_id: Option<String>,
    pub eta_seconds: Option<f64>,
    /// m
    pub remaining_distance: Option<f64>,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Vehicle {
    pub name: String,
    pub class_name: String,
    pub manufacturer: String,
    /// Known only by the name of the seat (see `from_seat`): the game sends nothing else about it.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub from_seat: bool,
    /// 0..1, absent when the game has no health source for the vehicle.
    pub health: Option<f64>,
    pub shields: Option<Shields>,
    pub power: Option<Power>,
    pub doors: Option<Doors>,
    pub gear: Deployment,
    /// VTOL mode, for ships that have one; `Unknown` otherwise.
    pub vtol: Deployment,
    pub landed: bool,
    pub master_mode: MasterMode,
    pub master_mode_spooled: bool,
    pub lights_on: bool,
    /// Keys: PWR, WPN, THR, SHLD, COOL, QDRV, RADR, PROX, HIT, MISL.
    pub annunciators: BTreeMap<&'static str, Light>,
    pub instruments: Instruments,
    pub assists: Option<Assists>,
    /// 0..1, absent without instruments.
    pub hydrogen_fuel: Option<f64>,
    /// 0..1, absent without quantum fuel.
    pub quantum_fuel: Option<f64>,
    pub quantum: Option<Quantum>,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Default)]
pub struct Level {
    pub current: f64,
    pub max: f64,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Pilot {
    pub player_name: String,
    pub health: Option<Level>,
    pub oxygen: Option<Level>,
    pub hunger: Option<Level>,
    pub thirst: Option<Level>,
    pub body_temperature: Option<f64>,
    pub heart_rate: f64,
    pub gravity: f64,
    pub external_temperature: f64,
    pub radiation_rate: f64,
    pub breathable_atmosphere: bool,
    pub pressure: f64,
    pub intoxication: i32,
    /// Outermost first: system, planet, moon, place.
    pub location: Vec<String>,
    pub jurisdiction: Option<String>,
    pub armistice_zone: bool,
    pub crime_stat: u32,
    pub uec: i64,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Contract {
    pub title: String,
    pub giver: Option<String>,
    pub objective: Option<String>,
    pub objectives_completed: u32,
    pub objectives_total: u32,
    /// UTC milliseconds since the Unix epoch.
    pub ends_at_ms: Option<i64>,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Weapon {
    pub name: String,
    pub powered: bool,
    pub ready: bool,
    /// Part of the selected preset (the weapon group that fires).
    pub in_preset: bool,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Weapons {
    /// Selected group, numbered from 1 as in the game's MFD.
    pub preset_index: u32,
    pub preset_name: String,
    pub gimbals_locked: bool,
    pub staggered_fire: bool,
    pub list: Vec<Weapon>,
    /// Countermeasures left, `None` when the ship carries none of that kind.
    pub decoys: Option<u32>,
    pub noise: Option<u32>,
}

/// One frame, reduced to what the web app shows.
#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub sequence: u64,
    pub game_state: GameState,
    pub menu_open: bool,
    pub vehicle: Option<Vehicle>,
    pub seat_name: Option<String>,
    pub locomotion: Locomotion,
    pub crew_role: CrewRole,
    /// What the seat is doing: flight, combat, turret, missile, scanning, mining, salvage, … (see mining.rs).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub operator_mode: Option<String>,
    pub pilot: Option<Pilot>,
    pub contract: Option<Contract>,
    pub weapons: Option<Weapons>,
    /// Recoil of the guns, 0..1, meant for force-feedback sticks: the only sign of firing the game gives.
    #[serde(skip_serializing_if = "is_zero")]
    pub gunfire: f64,
    /// Only when the player asked the game for it (« Game Telemetry Debug Info »).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub server: Option<Server>,
    /// Where the player died, while it is worth going back (see life.rs).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub death: Option<crate::life::Death>,
}

/// How the game runs, here and on its server. What the game does not say is left out.
#[derive(Serialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Server {
    /// Frames per second of the player's PC.
    pub pc_fps: Option<f64>,
    /// Frames per second of the game server.
    pub fps: Option<f64>,
    /// Longest frame of the game server, in ms.
    pub worst_ms: Option<f64>,
    /// Round trip to the server, in ms.
    pub ping: Option<f64>,
    /// Packets lost, in percent.
    pub loss: Option<f64>,
    pub shard: Option<String>,
}

impl Server {
    fn from_pb(d: &pb::GameDebugInfo) -> Self {
        let known = |v: f32| (v.is_finite() && v >= 0.0).then(|| (f64::from(v) * 10.0).round() / 10.0);
        let some = |v: f32| known(v).filter(|v| *v > 0.0);
        let text = |v: &Option<String>| v.clone().filter(|v| !v.trim().is_empty());
        Self {
            pc_fps: some(d.fps),
            fps: d.server.as_ref().and_then(|s| some(s.fps)),
            worst_ms: d.server.as_ref().and_then(|s| some(s.max_frame_time_ms)),
            ping: d.network.as_ref().and_then(|n| some(n.ping_ms)),
            loss: d.network.as_ref().and_then(|n| known(n.packet_loss_percent)),
            shard: text(&d.shard_name).or_else(|| text(&d.shard_id)),
        }
    }
}

fn is_zero(value: &f64) -> bool {
    *value == 0.0
}

// MARK: - Conversion from protobuf

impl Snapshot {
    /// Converts one frame. `contract` is the tracked contract the official client keeps across
    /// frames (the game sends its details once per revision).
    pub fn from_frame(frame: &pb::TelemetryStreamResponse, contract: Option<&TrackedContract>) -> Self {
        let actor = frame.actor.as_ref();
        let state = actor.and_then(|a| a.state.as_ref());
        Self {
            sequence: frame.header.as_ref().map_or(0, |h| h.sequence),
            game_state: frame.game.as_ref().map_or(GameState::Unknown, |g| game_state(g.state())),
            menu_open: frame.game.as_ref().is_some_and(|g| g.menu_open),
            vehicle: frame.vehicle.as_ref().and_then(|v| v.state.as_ref()).map(Vehicle::from_pb),
            seat_name: state.map(|s| s.seat_name.clone()).filter(|s| !s.is_empty()),
            locomotion: state.map_or(Locomotion::Unknown, |s| match s.locomotion() {
                pb::ActorLocomotionState::OnFoot => Locomotion::OnFoot,
                pb::ActorLocomotionState::Eva => Locomotion::Eva,
                pb::ActorLocomotionState::Seated => Locomotion::Seated,
                pb::ActorLocomotionState::Unspecified => Locomotion::Unknown,
            }),
            crew_role: state.map_or(CrewRole::Unknown, |s| match s.crew_role() {
                pb::ActorCrewRole::Pilot => CrewRole::Pilot,
                pb::ActorCrewRole::Gunner => CrewRole::Gunner,
                pb::ActorCrewRole::Crew => CrewRole::Crew,
                pb::ActorCrewRole::Unspecified => CrewRole::Unknown,
            }),
            // Only means something in a seat: a mode left over after getting up is dropped.
            operator_mode: state
                .filter(|s| !matches!(s.locomotion(), pb::ActorLocomotionState::OnFoot | pb::ActorLocomotionState::Eva))
                .and_then(|s| s.operator_mode)
                .and_then(operator_mode),
            pilot: actor.map(Pilot::from_pb),
            contract: contract.and_then(|c| c.details.as_deref()).map(Contract::from_pb),
            weapons: frame.weapons.as_ref().map(Weapons::from_pb),
            // Rounded: it goes to every screen 20 times a second.
            gunfire: frame.force_feedback.as_ref().map_or(0.0, |f| if f.gunfire.is_finite() { (f64::from(f.gunfire).clamp(0.0, 1.0) * 100.0).round() / 100.0 } else { 0.0 }),
            server: frame.game.as_ref().and_then(|g| g.debug.as_ref()).map(Server::from_pb),
            death: None,
        }
    }
}

fn operator_mode(value: i32) -> Option<String> {
    use pb::ActorOperatorMode as M;
    let name = match M::try_from(value).ok()? {
        M::Unspecified => return None,
        M::Inactive => "inactive",
        M::Flight => "flight",
        M::Combat => "combat",
        M::Turret => "turret",
        M::Missile => "missile",
        M::Scanning => "scanning",
        M::Mining => "mining",
        M::QuantumNavigation => "quantum",
        M::Refuel => "refuel",
        M::Salvage => "salvage",
        #[allow(unreachable_patterns)]
        _ => "other",
    };
    Some(name.to_owned())
}

fn game_state(s: pb::GameState) -> GameState {
    match s {
        pb::GameState::FrontEnd => GameState::FrontEnd,
        pb::GameState::Loading => GameState::Loading,
        pb::GameState::InGame => GameState::InGame,
        _ => GameState::Unknown,
    }
}

fn deployment(s: pb::VehicleComponentDeploymentState) -> Deployment {
    use pb::VehicleComponentDeploymentState as D;
    match s {
        D::Retracted => Deployment::Retracted,
        D::Deploying => Deployment::Deploying,
        D::Deployed => Deployment::Deployed,
        D::Retracting => Deployment::Retracting,
        _ => Deployment::Unknown,
    }
}

fn light(s: pb::vehicle_annunciator::AnnunciatorState) -> Light {
    use pb::vehicle_annunciator::AnnunciatorState as A;
    let (level, flashing) = match s {
        A::Nominal => (LightLevel::Nominal, false),
        A::Off => (LightLevel::Off, false),
        A::MinorOn => (LightLevel::Minor, false),
        A::MinorFlashing => (LightLevel::Minor, true),
        A::MajorOn => (LightLevel::Major, false),
        A::MajorFlashing => (LightLevel::Major, true),
        _ => (LightLevel::Unknown, false),
    };
    Light { level, flashing }
}

fn assist(a: Option<&pb::Availability>) -> Assist {
    a.map_or_else(Assist::default, |a| Assist { available: a.enabled, active: a.active })
}

fn location_name(l: &pb::LocationName) -> String {
    if l.display_name.is_empty() { l.id.clone() } else { l.display_name.clone() }
}

fn level(g: Option<&pb::Gauge>) -> Option<Level> {
    g.map(|g| Level { current: f64::from(g.current), max: f64::from(g.max) })
}

/// Makers as the game's class names write them.
const MAKERS: [(&str, &str); 19] = [
    ("AEGS", "Aegis"), ("ANVL", "Anvil"), ("ARGO", "Argo"), ("BANU", "Banu"), ("CNOU", "Consolidated Outland"), ("CRUS", "Crusader"),
    ("DRAK", "Drake"), ("ESPR", "Esperia"), ("GAMA", "Gatac"), ("GLSN", "Grey's Market"), ("GRIN", "Greycat"), ("KRIG", "Kruger"),
    ("MISC", "MISC"), ("MRAI", "Mirai"), ("ORIG", "Origin"), ("RSI", "RSI"), ("TMBL", "Tumbril"), ("VNCL", "Vanduul"), ("XNAA", "Aopoa"),
];

impl Vehicle {
    /// The vehicle whose controls the player holds, from the name of the seat. The game sends no vehicle at all for
    /// some of them (seen with the Ursa, December 2026), but the seat says which one it is:
    /// `RSI_URSA_ROVER_SCITEM_SEAT_PILOT_1026899798166`.
    pub fn from_seat(seat: &str) -> Option<Self> {
        if !seat.is_ascii() {
            return None;
        }
        let parts: Vec<&str> = seat.split('_').filter(|p| !p.is_empty()).collect();
        let is = |part: &str, names: &[&str]| names.iter().any(|n| part.eq_ignore_ascii_case(n));
        let end = parts.iter().position(|p| is(p, &["SCITEM", "SEAT"]))?;
        // The co-pilot's seat says COPILOT: another word.
        if end < 2 || !parts[end..].iter().any(|p| is(p, &["PILOT", "DRIVER"])) {
            return None;
        }
        let maker = MAKERS.iter().find(|(code, _)| is(parts[0], &[code]))?.1;
        let word = |p: &&str| {
            // AA, ROC, Mk II, X1: written as they are.
            if p.len() <= 3 || p.contains(|c: char| c.is_ascii_digit()) { p.to_uppercase() }
            else { p[..1].to_uppercase() + &p[1..].to_lowercase() }
        };
        let name: Vec<String> = parts[1..end].iter().map(word).collect();
        Some(Self {
            name: format!("{maker} {}", name.join(" ")),
            class_name: parts[..end].join("_"),
            manufacturer: maker.to_owned(),
            from_seat: true,
            master_mode_spooled: true,
            ..Self::default()
        })
    }

    fn from_pb(s: &pb::VehicleState) -> Self {
        let flight = s.flight.as_ref();
        let instruments = flight.and_then(|f| f.instruments.as_ref());
        Self {
            name: if s.name.is_empty() { s.class_name.clone() } else { s.name.clone() },
            class_name: s.class_name.clone(),
            manufacturer: s.manufacturer.clone(),
            from_seat: false,
            health: s.health.map(f64::from),
            shields: s.shields.as_ref().map(|sh| Shields {
                level: f64::from(sh.level),
                faces: sh.faces.iter().copied().map(f64::from).collect(),
            }),
            power: s.power.as_ref().map(|p| Power {
                powerplants: p.powerplants,
                engines: p.engines,
                weapons: p.weapons,
                coolers: p.coolers,
                life_support: p.life_support,
                gravity_generators: p.gravity_generators,
                sensors: p.sensors,
                shield_generators: p.shield_generators,
                shield_emitters: p.shield_emitters,
            }),
            doors: s.doors.as_ref().map(|d| Doors {
                open: match d.open_state() {
                    pb::vehicle_door_state::DoorOpenState::Opened => Some(true),
                    pb::vehicle_door_state::DoorOpenState::Closed => Some(false),
                    _ => None,
                },
                locked: match d.lock_state() {
                    pb::vehicle_door_state::DoorLockState::Locked => Some(true),
                    pb::vehicle_door_state::DoorLockState::Unlocked => Some(false),
                    _ => None,
                },
            }),
            gear: flight
                .and_then(|f| f.state.as_ref())
                .filter(|st| st.gear.is_some())
                .map_or(Deployment::Unknown, |st| deployment(st.gear())),
            vtol: flight
                .and_then(|f| f.state.as_ref())
                .filter(|st| st.vtol.is_some())
                .map_or(Deployment::Unknown, |st| deployment(st.vtol())),
            landed: flight.and_then(|f| f.state.as_ref()).is_some_and(|st| st.is_landed),
            master_mode: s.master_mode.as_ref().map_or(MasterMode::Unknown, |m| match m.mode() {
                pb::VehicleMasterMode::Navigation => MasterMode::Navigation,
                pb::VehicleMasterMode::Scm => MasterMode::Scm,
                pb::VehicleMasterMode::Stealth => MasterMode::Stealth,
                _ => MasterMode::Unknown,
            }),
            master_mode_spooled: s.master_mode.as_ref().is_none_or(|m| m.spooled),
            lights_on: s.lights_enabled,
            annunciators: s.annunciators.as_ref().map_or_else(BTreeMap::new, |a| {
                BTreeMap::from([
                    ("PWR", light(a.pwr())),
                    ("WPN", light(a.wpn())),
                    ("THR", light(a.thr())),
                    ("SHLD", light(a.shld())),
                    ("COOL", light(a.cool())),
                    ("QDRV", light(a.qdrv())),
                    ("RADR", light(a.radr())),
                    ("PROX", light(a.prox())),
                    ("HIT", light(a.hit())),
                    ("MISL", light(a.misl())),
                ])
            }),
            instruments: instruments.map_or_else(Instruments::default, |i| Instruments {
                speed: f64::from(i.speed),
                altitude: i.altitude.map(f64::from),
                radar_altitude: f64::from(i.radar_altitude),
                vertical_speed: f64::from(i.vertical_speed_indicator),
                heading: f64::from(i.heading),
                g_force: i.g_meter.as_ref().map(|g| f64::from(g.current)),
                g_peak: i.g_meter.as_ref().map(|g| f64::from(g.max)),
                boost_engaged: i.boost.as_ref().is_some_and(|b| b.engaged),
                boost_reserves: i.boost.as_ref().map_or(0.0, |b| f64::from(b.reserves)),
                boost_critical: i.boost.as_ref().is_some_and(|b| b.critical),
                atmospheric_density: f64::from(i.atmospheric_density),
            }),
            assists: flight.and_then(|f| f.settings.as_ref()).map(|f| Assists {
                coupled: assist(f.ifcs_coupled.as_ref()),
                esp: assist(f.ifcs_esp.as_ref()),
                gravity_compensation: assist(f.ifcs_gravity_compensation.as_ref()),
                g_safe: assist(f.ifcs_g_safe.as_ref()),
                cruise: assist(f.ifcs_cruise_mode.as_ref()),
                speed_limiter: assist(f.ifcs_speed_limiter.as_ref()),
                proximity_assist: assist(f.ifcs_proximity_assist.as_ref()),
                stability: assist(f.ifcs_stability.as_ref()),
                core: assist(f.ifcs_core.as_ref()),
            }),
            hydrogen_fuel: instruments.map(|i| f64::from(i.hydrogen_fuel)),
            quantum_fuel: instruments.and_then(|i| i.quantum_fuel).map(f64::from),
            quantum: s.quantum_travel.as_ref().map(|q| Quantum {
                state: match q.state() {
                    pb::QuantumTravelState::Off => QuantumState::Off,
                    pb::QuantumTravelState::Idle => QuantumState::Idle,
                    pb::QuantumTravelState::Aligning => QuantumState::Aligning,
                    pb::QuantumTravelState::Traveling => QuantumState::Traveling,
                    pb::QuantumTravelState::Cooldown => QuantumState::Cooldown,
                    _ => QuantumState::Unknown,
                },
                spool: f64::from(q.spool_ratio),
                calibration: f64::from(q.calibration_ratio),
                destination: q.destination.as_ref().map(location_name),
                destination_id: q.destination.as_ref().filter(|d| !d.id.is_empty()).map(|d| d.id.clone()),
                eta_seconds: q.eta_seconds.map(f64::from),
                remaining_distance: q.remaining_distance_m,
            }),
        }
    }
}

impl Pilot {
    fn from_pb(a: &pb::ActorFrame) -> Self {
        let vitals = a.vitals.as_ref();
        let state = a.state.as_ref();
        let env = a.environment.as_ref();
        let location = state.and_then(|s| s.location.as_ref());
        Self {
            player_name: state.map(|s| s.player_name.clone()).unwrap_or_default(),
            health: level(vitals.and_then(|v| v.health.as_ref())),
            oxygen: level(vitals.and_then(|v| v.oxygen.as_ref())),
            hunger: level(vitals.and_then(|v| v.hunger.as_ref())),
            thirst: level(vitals.and_then(|v| v.thirst.as_ref())),
            body_temperature: vitals.and_then(|v| v.body_temperature.as_ref()).map(|g| f64::from(g.current)),
            heart_rate: vitals.map_or(0.0, |v| f64::from(v.heart_rate)),
            gravity: vitals.map_or(0.0, |v| f64::from(v.gravity)),
            external_temperature: env.map_or(0.0, |e| f64::from(e.external_temperature)),
            radiation_rate: env.map_or(0.0, |e| f64::from(e.ambient_radiation_rate)),
            breathable_atmosphere: env.is_some_and(|e| e.breathable_atmosphere),
            pressure: vitals.map_or(0.0, |v| f64::from(v.pressure)),
            intoxication: vitals.map_or(0, |v| v.intoxication_level),
            location: location.map(|l| l.hierarchy.iter().map(location_name).collect()).unwrap_or_default(),
            jurisdiction: location.and_then(|l| l.jurisdiction.as_ref()).map(location_name),
            armistice_zone: location.is_some_and(|l| l.armistice_zone),
            crime_stat: state.map_or(0, |s| s.crime_stat),
            uec: state.map_or(0, |s| s.uec_balance),
        }
    }
}

impl Weapons {
    fn from_pb(w: &pb::WeaponsFrame) -> Self {
        use pb::countermeasures::CountermeasureType;
        let count = |kind: CountermeasureType| {
            w.countermeasures.iter().filter(|c| c.r#type() == kind).map(|c| c.amount).reduce(|a, b| a + b)
        };
        let settings = w.settings.as_ref();
        Self {
            preset_index: w.preset_index,
            preset_name: w.preset_name.clone(),
            gimbals_locked: settings.is_some_and(|s| s.gimbals_locked),
            staggered_fire: settings.is_some_and(|s| s.staggered_fire),
            list: w
                .weapons
                .iter()
                .map(|x| Weapon {
                    name: x.name.clone(),
                    powered: x.is_powered,
                    ready: x.ready_to_fire,
                    in_preset: x.contained_in_preset,
                })
                .collect(),
            decoys: count(CountermeasureType::Decoy),
            noise: count(CountermeasureType::Noise),
        }
    }
}

impl Contract {
    fn from_pb(d: &pb::ContractDetails) -> Self {
        Self {
            title: d.title.clone(),
            giver: Some(d.giver_name.clone()).filter(|g| !g.is_empty()),
            objective: d.current_objective.as_ref().map(|o| o.text.clone()),
            objectives_completed: d.objectives_completed,
            objectives_total: d.objectives_total,
            ends_at_ms: d.ends_at_unix_ms,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sc_telemetry_client::ContractLatch;

    #[test]
    fn the_server_is_told_when_the_game_says_so() {
        let with = |debug| pb::TelemetryStreamResponse { game: Some(pb::GameFrame { debug, ..Default::default() }), ..Default::default() };
        assert_eq!(Snapshot::from_frame(&with(None), None).server, None);
        let debug = pb::GameDebugInfo {
            fps: 71.26,
            network: Some(pb::NetworkStats { ping_ms: 48.0, packet_loss_percent: 0.0, ..Default::default() }),
            server: Some(pb::ServerPerformance { fps: 17.84, max_frame_time_ms: f32::NAN, ..Default::default() }),
            shard_id: Some("eu_1".into()), shard_name: Some(" ".into()),
            ..Default::default()
        };
        let server = Snapshot::from_frame(&with(Some(debug)), None).server.unwrap();
        assert_eq!(server, Server { pc_fps: Some(71.3), fps: Some(17.8), worst_ms: None, ping: Some(48.0), loss: Some(0.0), shard: Some("eu_1".into()) });
    }

    #[test]
    fn recoil_is_sent_only_while_firing() {
        let with = |gunfire| pb::TelemetryStreamResponse { force_feedback: Some(pb::ForceFeedbackFrame { gunfire, ..Default::default() }), ..Default::default() };
        let json = |gunfire| serde_json::to_value(Snapshot::from_frame(&with(gunfire), None)).unwrap();
        assert!(json(0.0).get("gunfire").is_none() && json(f32::NAN).get("gunfire").is_none());
        assert_eq!(json(0.456)["gunfire"], 0.46);
        assert_eq!(json(3.0)["gunfire"], 1.0);
    }

    fn vehicle_frame() -> pb::TelemetryStreamResponse {
        pb::TelemetryStreamResponse {
            header: Some(pb::FrameHeader { sequence: 42, game_time_unix_ms: 0 }),
            game: Some(pb::GameFrame { state: pb::GameState::InGame as i32, ..Default::default() }),
            vehicle: Some(pb::VehicleFrame {
                state: Some(pb::VehicleState {
                    name: "Anvil Asgard".into(),
                    class_name: "ANVL_Asgard".into(),
                    health: Some(0.5),
                    shields: Some(pb::VehicleShields { level: 0.75, faces: vec![1.0, 0.5, 0.25, 0.0] }),
                    power: Some(pb::VehiclePowerState {
                        powerplants: true,
                        weapons: true,
                        shield_generators: true,
                        ..Default::default()
                    }),
                    doors: Some(pb::VehicleDoorState {
                        open_state: pb::vehicle_door_state::DoorOpenState::Opened as i32,
                        lock_state: pb::vehicle_door_state::DoorLockState::Unlocked as i32,
                    }),
                    master_mode: Some(pb::VehicleMasterModeState { mode: pb::VehicleMasterMode::Scm as i32, spooled: false }),
                    flight: Some(pb::VehicleFlight {
                        state: Some(pb::VehicleFlightState {
                            gear: Some(pb::VehicleComponentDeploymentState::Deploying as i32),
                            ..Default::default()
                        }),
                        settings: Some(pb::VehicleFlightSettings {
                            ifcs_coupled: Some(pb::Availability { enabled: true, active: false }),
                            ..Default::default()
                        }),
                        instruments: Some(pb::VehicleFlightInstruments {
                            speed: 120.0,
                            altitude: Some(1500.0),
                            g_meter: Some(pb::Gauge { current: 2.5, max: 4.0 }),
                            quantum_fuel: Some(0.5),
                            ..Default::default()
                        }),
                    }),
                    annunciators: Some(pb::VehicleAnnunciator {
                        misl: pb::vehicle_annunciator::AnnunciatorState::MajorFlashing as i32,
                        ..Default::default()
                    }),
                    quantum_travel: Some(pb::VehicleQuantumTravel {
                        state: pb::QuantumTravelState::Traveling as i32,
                        destination: Some(pb::LocationName { id: "arccorp".into(), display_name: "ArcCorp".into() }),
                        eta_seconds: Some(12.0),
                        remaining_distance_m: Some(3e9),
                        ..Default::default()
                    }),
                    ..Default::default()
                }),
            }),
            ..Default::default()
        }
    }

    #[test]
    fn maps_a_vehicle_frame() {
        let s = Snapshot::from_frame(&vehicle_frame(), None);
        assert_eq!(s.sequence, 42);
        assert_eq!(s.game_state, GameState::InGame);
        let v = s.vehicle.expect("vehicle");
        assert_eq!(v.name, "Anvil Asgard");
        assert_eq!(v.health, Some(0.5));
        assert_eq!(v.shields.unwrap().faces, vec![1.0, 0.5, 0.25, 0.0]);
        let power = v.power.unwrap();
        assert!(power.weapons);
        assert!(!power.shields(), "shields need generators and emitters");
        assert_eq!(v.doors, Some(Doors { open: Some(true), locked: Some(false) }));
        assert_eq!(v.master_mode, MasterMode::Scm);
        assert!(!v.master_mode_spooled);
        assert_eq!(v.gear, Deployment::Deploying);
        assert_eq!(v.instruments.speed, 120.0);
        assert_eq!(v.instruments.altitude, Some(1500.0));
        assert_eq!(v.instruments.g_peak, Some(4.0));
        assert_eq!(v.assists.unwrap().coupled, Assist { available: true, active: false });
        assert_eq!(v.quantum_fuel, Some(0.5));
        assert_eq!(v.annunciators["MISL"], Light { level: LightLevel::Major, flashing: true });
        let q = v.quantum.unwrap();
        assert_eq!(q.state, QuantumState::Traveling);
        assert_eq!(q.destination.as_deref(), Some("ArcCorp"));
        assert_eq!(q.destination_id.as_deref(), Some("arccorp"));
        assert_eq!(q.remaining_distance, Some(3e9));
    }

    #[test]
    fn names_the_vehicle_from_the_seat() {
        let v = Vehicle::from_seat("RSI_URSA_ROVER_SCITEM_SEAT_PILOT_1026899798166").expect("vehicle");
        assert_eq!((v.name.as_str(), v.class_name.as_str(), v.manufacturer.as_str()), ("RSI Ursa Rover", "RSI_URSA_ROVER", "RSI"));
        assert!(v.from_seat);
        assert_eq!((v.health, v.hydrogen_fuel), (None, None));
        assert_eq!(Vehicle::from_seat("GRIN_ROC_SCItem_Seat_Driver_12").unwrap().name, "Greycat ROC");
        for seat in ["", "Pilote", "RSI_URSA_ROVER_SCITEM_SEAT_PASSENGER_1", "ANVL_Asgard_SCItem_Seat_CoPilot_1", "SCITEM_SEAT_PILOT_1", "HANGAR_CHAIR_SEAT_PILOT_1", "RSI_éa_SEAT_PILOT_1"] {
            assert_eq!(Vehicle::from_seat(seat), None, "{seat}");
        }
    }

    #[test]
    fn optional_fields_stay_empty() {
        let frame = pb::TelemetryStreamResponse {
            vehicle: Some(pb::VehicleFrame {
                state: Some(pb::VehicleState { class_name: "RSI_Aurora_MR".into(), ..Default::default() }),
            }),
            ..Default::default()
        };
        let v = Snapshot::from_frame(&frame, None).vehicle.unwrap();
        assert_eq!(v.name, "RSI_Aurora_MR");
        assert_eq!(v.health, None);
        assert_eq!(v.shields, None);
        assert_eq!(v.gear, Deployment::Unknown);
        assert_eq!(v.vtol, Deployment::Unknown);
        assert_eq!(v.instruments.altitude, None);
        assert_eq!(v.quantum, None);
    }

    #[test]
    fn maps_pilot_and_contract_through_the_official_latch() {
        let frame = pb::TelemetryStreamResponse {
            actor: Some(pb::ActorFrame {
                vitals: Some(pb::ActorVitals {
                    health: Some(pb::Gauge { current: 50.0, max: 100.0 }),
                    heart_rate: 90.0,
                    ..Default::default()
                }),
                state: Some(pb::ActorState {
                    crime_stat: 2,
                    uec_balance: 1000,
                    location: Some(pb::ActorLocation {
                        hierarchy: vec![
                            pb::LocationName { id: "stanton".into(), display_name: "Stanton".into() },
                            pb::LocationName { id: "stanton1".into(), display_name: String::new() },
                        ],
                        jurisdiction: Some(pb::LocationName { id: "uee".into(), display_name: "UEE".into() }),
                        armistice_zone: true,
                    }),
                    tracked_contract: Some(pb::ActorContract {
                        revision: 1,
                        details: Some(pb::ContractDetails {
                            title: "Livraison".into(),
                            objectives_completed: 1,
                            objectives_total: 4,
                            current_objective: Some(pb::ContractObjective { text: "Aller à Area18".into() }),
                            ends_at_unix_ms: Some(1_000_000),
                            ..Default::default()
                        }),
                    }),
                    ..Default::default()
                }),
                ..Default::default()
            }),
            ..Default::default()
        };
        let mut latch = ContractLatch::default();
        latch.absorb(&frame);
        let s = Snapshot::from_frame(&frame, latch.current());
        let p = s.pilot.unwrap();
        assert_eq!(p.health, Some(Level { current: 50.0, max: 100.0 }));
        assert_eq!(p.oxygen, None);
        assert_eq!(p.location, vec!["Stanton", "stanton1"]);
        assert_eq!(p.jurisdiction.as_deref(), Some("UEE"));
        assert!(p.armistice_zone);
        assert_eq!(p.crime_stat, 2);
        let c = s.contract.unwrap();
        assert_eq!(c.title, "Livraison");
        assert_eq!(c.objective.as_deref(), Some("Aller à Area18"));
        assert_eq!(c.ends_at_ms, Some(1_000_000));
    }

    #[test]
    fn maps_weapons_and_countermeasures() {
        let frame = pb::TelemetryStreamResponse {
            weapons: Some(pb::WeaponsFrame {
                settings: Some(pb::WeaponsSettings { gimbals_locked: true, ..Default::default() }),
                preset_index: 1,
                preset_name: "Group 2".into(),
                weapons: vec![pb::WeaponState {
                    name: "Gun".into(),
                    is_powered: true,
                    ready_to_fire: false,
                    contained_in_preset: true,
                }],
                countermeasures: vec![pb::Countermeasures {
                    r#type: pb::countermeasures::CountermeasureType::Decoy as i32,
                    amount: 12,
                }],
            }),
            ..Default::default()
        };
        let w = Snapshot::from_frame(&frame, None).weapons.unwrap();
        assert!(w.gimbals_locked && !w.staggered_fire);
        assert_eq!((w.preset_index, w.preset_name.as_str()), (1, "Group 2"));
        assert_eq!(w.list, vec![Weapon { name: "Gun".into(), powered: true, ready: false, in_preset: true }]);
        assert_eq!((w.decoys, w.noise), (Some(12), None));
        assert!(Snapshot::from_frame(&pb::TelemetryStreamResponse::default(), None).weapons.is_none());
    }

    #[test]
    fn serializes_in_camel_case() {
        let json = serde_json::to_value(Snapshot::from_frame(&vehicle_frame(), None)).unwrap();
        assert_eq!(json["gameState"], "inGame");
        assert_eq!(json["vehicle"]["masterMode"], "scm");
        assert_eq!(json["vehicle"]["instruments"]["gPeak"], 4.0);
        assert_eq!(json["vehicle"]["annunciators"]["MISL"]["level"], "major");
        assert_eq!(json["vehicle"]["quantum"]["etaSeconds"], 12.0);
    }
}
