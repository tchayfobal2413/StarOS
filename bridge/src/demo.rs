//! Simulated Anvil Asgard, to try the web app without the game (`--demo`).
//! Actions change the simulated state; raising the gear with the engines on takes off, and a
//! quantum jump runs every minute in flight.

use std::{collections::BTreeMap, sync::Arc, time::Duration};

use tokio::sync::watch;

use crate::{
    hub::{ActionInfo, Publisher, Status, TriggerReply},
    model::*,
};

pub const ACTIONS: [&str; 33] = [
    "v_power_set_on", "v_power_set_off", "v_power_toggle",
    "v_power_set_weapons_on", "v_power_set_weapons_off", "v_power_toggle_weapons",
    "v_power_set_shields_on", "v_power_set_shields_off", "v_power_toggle_shields",
    "v_power_set_thrusters_on", "v_power_set_thrusters_off", "v_power_toggle_thrusters",
    "v_flightready",
    "v_open_all_doors", "v_close_all_doors", "v_toggle_all_doors",
    "v_lock_all_doors", "v_unlock_all_doors", "v_toggle_all_doorlocks",
    "v_deploy_landing_system", "v_retract_landing_system", "v_toggle_landing_system",
    "v_master_mode_set_nav", "v_master_mode_set_scm", "v_master_mode_cycle",
    "v_lights_on", "v_lights_off", "v_lights",
    // VTOL: demo name only, the web app looks for any action with "vtol" in its name.
    "v_vtol_toggle",
    // Weapon actions: demo names only. The web app takes the real ones from the game's list.
    "v_weapon_preset_next", "v_weapon_gimbal_lock_toggle",
    "v_weapon_countermeasure_decoy_launch", "v_weapon_countermeasure_noise_launch",
];

/// Demo weapon groups: name and the guns (by index) that fire in it.
/// Character actions the player reported from the game (equipment), plus one more for the list.
pub const CHARACTER_ACTIONS: [&str; 6] =
    ["mobiglas", "toggleEquipHelmet", "visor_wipe", "toggle_flashlight", "pc_pit_inventory", "emote_wave"];

const PRESETS: [(&str, &[usize]); 4] = [
    ("Combinées", &[0, 1, 2, 3, 4, 5]),
    ("Nez", &[0, 1]),
    ("Ailes", &[2, 3, 4, 5]),
    ("Avant", &[0, 1, 2, 3]),
];
const GUNS: [&str; 6] = [
    "Canon de nez G", "Canon de nez D", "Canon d'aile G1", "Canon d'aile D1", "Canon d'aile G2", "Canon d'aile D2",
];

pub struct Demo {
    pub vehicle: Vehicle,
    pub pilot: Pilot,
    pub contract: Contract,
    sequence: u64,
    airborne_ticks: u64,
    pub weapons: Weapons,
    /// Character out of the ship (`--demo-on-foot`): no vehicle or weapons frame.
    pub on_foot: bool,
    /// Destination plotted with a Star Map shortcut; the simulated jumps go there.
    pub route: Option<String>,
    /// Where the last jump ended: outermost first, like the game's location.
    place: Vec<String>,
    /// The missile on its way was fooled by a countermeasure.
    evaded: bool,
    /// Where the pilot died (`demo_death`).
    death: Option<crate::life::Death>,
}

impl Default for Demo {
    fn default() -> Self {
        Self::new()
    }
}

fn on(available: bool, active: bool) -> Assist {
    Assist { available, active }
}

impl Demo {
    pub fn new() -> Self {
        let annunciators = ["PWR", "WPN", "THR", "SHLD", "COOL", "QDRV", "RADR", "PROX", "HIT", "MISL"]
            .into_iter()
            .map(|k| (k, Light::new(LightLevel::Nominal)))
            .collect::<BTreeMap<_, _>>();
        let now_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |d| d.as_millis() as i64);
        Self {
            vehicle: Vehicle {
                name: "Anvil Asgard".into(),
                class_name: "ANVL_Asgard".into(),
                from_seat: false,
                manufacturer: "Anvil Aerospace".into(),
                health: Some(0.92),
                shields: Some(Shields { level: 0.85, faces: vec![0.9, 0.7, 0.85, 0.95] }),
                power: Some(Power {
                    powerplants: true,
                    engines: true,
                    weapons: true,
                    coolers: true,
                    life_support: true,
                    gravity_generators: true,
                    sensors: true,
                    shield_generators: true,
                    shield_emitters: true,
                }),
                doors: Some(Doors { open: Some(false), locked: Some(true) }),
                gear: Deployment::Deployed,
                vtol: Deployment::Retracted,
                landed: true,
                master_mode: MasterMode::Navigation,
                master_mode_spooled: true,
                lights_on: false,
                annunciators,
                instruments: Instruments {
                    altitude: Some(1250.0),
                    heading: 312.0,
                    g_force: Some(1.0),
                    g_peak: Some(1.4),
                    boost_reserves: 1.0,
                    atmospheric_density: 1.05,
                    ..Default::default()
                },
                assists: Some(Assists {
                    coupled: on(true, true),
                    esp: on(true, true),
                    gravity_compensation: on(true, true),
                    g_safe: on(true, true),
                    cruise: on(true, false),
                    speed_limiter: on(true, false),
                    proximity_assist: on(true, true),
                    stability: on(true, true),
                    core: on(true, true),
                }),
                hydrogen_fuel: Some(0.78),
                quantum_fuel: Some(0.64),
                quantum: Some(Quantum { state: QuantumState::Idle, ..Default::default() }),
            },
            pilot: Pilot {
                player_name: "Pilote démo".into(),
                health: Some(Level { current: 92.0, max: 100.0 }),
                oxygen: Some(Level { current: 100.0, max: 100.0 }),
                hunger: Some(Level { current: 64.0, max: 100.0 }),
                thirst: Some(Level { current: 48.0, max: 100.0 }),
                body_temperature: Some(36.8),
                heart_rate: 74.0,
                gravity: 1.0,
                external_temperature: 31.0,
                breathable_atmosphere: true,
                pressure: 101.3,
                radiation_rate: 0.02,
                location: vec!["Stanton".into(), "Hurston".into(), "Lorville".into()],
                jurisdiction: Some("Hurston Dynamics".into()),
                armistice_zone: true,
                uec: 1_284_500,
                ..Default::default()
            },
            contract: Contract {
                title: "Transport de troupes".into(),
                giver: Some("Bureau de sécurité de Lorville".into()),
                objective: Some("Déposer l'escouade au point de rendez-vous".into()),
                objectives_completed: 1,
                objectives_total: 3,
                ends_at_ms: Some(now_ms + 45 * 60 * 1000),
            },
            sequence: 0,
            airborne_ticks: 0,
            on_foot: false,
            weapons: Weapons { preset_index: 1, decoys: Some(24), noise: Some(12), ..Weapons::default() },
            route: None,
            place: vec!["Stanton".into(), "Hurston".into()],
            evaded: false,
            death: None,
        }
    }

    pub fn snapshot(&self) -> Snapshot {
        Snapshot {
            sequence: self.sequence,
            game_state: GameState::InGame,
            menu_open: false,
            vehicle: (!self.on_foot).then(|| self.vehicle.clone()),
            seat_name: (!self.on_foot).then(|| "Pilote".into()),
            locomotion: if self.on_foot { Locomotion::OnFoot } else { Locomotion::Seated },
            crew_role: if self.on_foot { CrewRole::Unknown } else { CrewRole::Pilot },
            operator_mode: (!self.on_foot).then(|| "flight".into()),
            pilot: Some(self.pilot.clone()),
            contract: Some(self.contract.clone()),
            weapons: (!self.on_foot).then(|| self.weapons.clone()),
            gunfire: self.gunfire(),
            server: Some(self.server()),
            death: self.death.clone(),
        }
    }

    /// Recoil: in flight with the guns ready, a burst of 1.5 s every 6 s.
    fn gunfire(&self) -> f64 {
        let ready = self.weapons.list.iter().any(|w| w.ready && w.in_preset);
        let traveling = self.vehicle.quantum.as_ref().is_some_and(|q| q.state == QuantumState::Traveling);
        if self.on_foot || !ready || traveling || self.airborne_ticks % 120 < 90 {
            return 0.0;
        }
        if self.sequence % 3 == 0 { 0.6 } else { 0.35 }
    }

    /// The server slows down for 15 s every minute.
    fn server(&self) -> Server {
        let second = self.sequence / 20;
        let wave = (second as f64 * 0.7).sin();
        let slow = second % 60 >= 45;
        Server {
            pc_fps: Some((74.0 + 4.0 * wave).round()),
            fps: Some(if slow { 7.0 + wave.round() } else { 27.0 + 2.0 * wave.round() }),
            worst_ms: Some(if slow { 310.0 } else { 48.0 }),
            ping: Some((42.0 + 6.0 * wave).round()),
            loss: Some(0.0),
            shard: Some("eu1b-demo-010".into()),
        }
    }

    /// In combat: a missile that hits after 4 s unless a countermeasure is launched, then something close by.
    fn fight(&mut self) {
        let phase = self.airborne_ticks % 1200;
        let combat = self.airborne_ticks > 0 && self.vehicle.master_mode == MasterMode::Scm;
        let start = if phase >= 800 { 900 } else { 100 };
        let since = phase.checked_sub(start).filter(|_| combat);
        if since == Some(0) { self.evaded = false; }
        let coming = since.is_some_and(|t| t < 80) && !self.evaded;
        let hit = since.is_some_and(|t| (80..100).contains(&t)) && !self.evaded;
        if since == Some(80) && hit {
            self.vehicle.health = self.vehicle.health.map(|h| if h < 0.4 { 0.92 } else { h - 0.06 });
        }
        let close = combat && (1080..1130).contains(&phase);
        let light = |on: bool| if on { Light { level: LightLevel::Major, flashing: true } } else { Light::new(LightLevel::Nominal) };
        let lights = &mut self.vehicle.annunciators;
        lights.insert("MISL", light(coming));
        lights.insert("HIT", light(hit));
        lights.insert("PROX", light(close));
    }

    /// Advances the simulation by one frame (50 ms).
    pub fn tick(&mut self) {
        self.sequence += 1;
        self.update_weapons();
        let powered = self.vehicle.power.as_ref().is_some_and(|p| p.powerplants);
        self.fly(powered);
        self.fight();
        let v = &mut self.vehicle;
        let shields_on = powered && v.power.as_ref().is_some_and(Power::shields);
        if let Some(shields) = v.shields.as_mut() {
            for face in &mut shields.faces {
                *face = (*face + if shields_on { 0.002 } else { -0.01 }).clamp(0.0, 1.0);
            }
            shields.level = shields.faces.iter().sum::<f64>() / shields.faces.len().max(1) as f64;
        }
        if !v.master_mode_spooled && self.sequence % 40 == 0 {
            v.master_mode_spooled = true;
        }
        if self.sequence % 30 == 0 {
            let settle = |d: Deployment| match d {
                Deployment::Deploying => Deployment::Deployed,
                Deployment::Retracting => Deployment::Retracted,
                other => other,
            };
            v.gear = settle(v.gear);
            v.vtol = settle(v.vtol);
        }
        if let Some(power) = v.power.clone() {
            let level = |on: bool| Light::new(if on && powered { LightLevel::Nominal } else { LightLevel::Off });
            v.annunciators.insert("PWR", Light::new(if power.powerplants { LightLevel::Nominal } else { LightLevel::Off }));
            v.annunciators.insert("WPN", level(power.weapons));
            v.annunciators.insert("THR", level(power.engines));
            let low = v.shields.as_ref().is_some_and(|s| s.level < 0.25);
            v.annunciators.insert(
                "SHLD",
                if power.shields() && powered {
                    Light { level: if low { LightLevel::Minor } else { LightLevel::Nominal }, flashing: low }
                } else {
                    Light::new(LightLevel::Off)
                },
            );
        }
    }

    fn fly(&mut self, powered: bool) {
        let t = self.sequence as f64 / 20.0;
        let v = &mut self.vehicle;
        let flying = powered && v.power.as_ref().is_some_and(|p| p.engines) && v.gear == Deployment::Retracted;
        v.landed = !flying && v.gear != Deployment::Retracted;
        self.pilot.heart_rate = 72.0 + 6.0 * (t / 3.0).sin() + if flying { 12.0 } else { 0.0 };
        let i = &mut v.instruments;
        if !flying {
            self.airborne_ticks = 0;
            i.speed = (i.speed - 8.0).max(0.0);
            i.vertical_speed = 0.0;
            i.g_force = Some(1.0);
            v.quantum = Some(Quantum { state: if powered { QuantumState::Idle } else { QuantumState::Off }, ..Default::default() });
            return;
        }
        self.airborne_ticks += 1;
        let phase = self.airborne_ticks % 1200;
        let last = self.place.last().cloned().unwrap_or_default();
        let other = if last == "ArcCorp" { "Hurston" } else { "ArcCorp" };
        let target = self.route.clone().filter(|r| *r != last).unwrap_or_else(|| other.to_owned());
        if phase == 700 {
            self.place = vec!["Stanton".into(), target.clone()];
        }
        let target = Some(target);
        v.quantum = Some(match phase {
            200..300 => {
                let p = (phase - 200) as f64 / 100.0;
                Quantum { state: QuantumState::Aligning, spool: (p * 1.5).min(1.0), calibration: p, destination: target, ..Default::default() }
            }
            300..700 => {
                let left = (700 - phase) as f64 / 20.0;
                v.quantum_fuel = v.quantum_fuel.map(|f| (f - 0.0002).max(0.0));
                Quantum {
                    state: QuantumState::Traveling,
                    spool: 1.0,
                    calibration: 1.0,
                    destination: target,
                    destination_id: None,
                    eta_seconds: Some(left),
                    remaining_distance: Some(left * 1.4e9),
                }
            }
            700..800 => Quantum { state: QuantumState::Cooldown, spool: (800 - phase) as f64 / 100.0, ..Default::default() },
            _ => Quantum { state: QuantumState::Idle, ..Default::default() },
        });
        let traveling = v.quantum.as_ref().is_some_and(|q| q.state == QuantumState::Traveling);
        let target = if traveling { 60_000_000.0 } else if v.master_mode == MasterMode::Scm { 190.0 } else { 900.0 };
        i.speed += (target - i.speed) * if traveling { 0.2 } else { 0.03 };
        i.heading = (i.heading + 0.15) % 360.0;
        i.vertical_speed = 12.0 * (t / 5.0).sin();
        i.altitude = if traveling { None } else { Some((i.altitude.unwrap_or(1250.0) + i.vertical_speed / 20.0).max(0.0)) };
        i.radar_altitude = i.altitude.map_or(0.0, |a| (a - 1100.0).max(0.0));
        i.atmospheric_density = i.altitude.map_or(0.0, |a| (1.2 * (-a / 8000.0).exp()).max(0.0));
        let g = 1.0 + 0.6 * (t / 2.0).sin().abs();
        i.g_force = Some(g);
        i.g_peak = Some(i.g_peak.unwrap_or(1.0).max(g));
        v.hydrogen_fuel = v.hydrogen_fuel.map(|h| (h - 0.00002).max(0.0));
        self.pilot.location = if traveling { vec!["Stanton".into()] } else { self.place.clone() };
        self.pilot.armistice_zone = false;
    }

    /// Weapons follow ship power; they are ready to fire in SCM once spooled.
    fn update_weapons(&mut self) {
        let v = &self.vehicle;
        let powered = v.power.as_ref().is_some_and(|p| p.powerplants && p.weapons);
        let ready = powered && v.master_mode == MasterMode::Scm && v.master_mode_spooled;
        let w = &mut self.weapons;
        let (name, guns) = PRESETS[(w.preset_index.max(1) as usize - 1) % PRESETS.len()];
        w.preset_name = name.into();
        w.list = GUNS
            .iter()
            .enumerate()
            .map(|(i, gun)| Weapon { name: (*gun).into(), powered, ready, in_preset: guns.contains(&i) })
            .collect();
    }

    fn apply_weapons(&mut self, action: &str) -> Option<bool> {
        if action.contains("countermeasure") { self.evaded = true; }
        let w = &mut self.weapons;
        let launch = |left: &mut Option<u32>| left.as_mut().map(|n| *n = n.saturating_sub(1)).is_some();
        let done = match action {
            "v_weapon_preset_next" => {
                w.preset_index = w.preset_index % PRESETS.len() as u32 + 1;
                true
            }
            "v_weapon_gimbal_lock_toggle" => {
                w.gimbals_locked = !w.gimbals_locked;
                true
            }
            "v_weapon_countermeasure_decoy_launch" => launch(&mut w.decoys),
            "v_weapon_countermeasure_noise_launch" => launch(&mut w.noise),
            _ => return None,
        };
        self.update_weapons();
        Some(done)
    }

    /// Applies an action like the game would. Returns false for an unknown action.
    pub fn apply(&mut self, action: &str) -> bool {
        // The web app's « Vaisseau / Personnage » button, shown in the demo only.
        if let "demo_on_foot" | "demo_aboard" = action {
            self.on_foot = action == "demo_on_foot";
            return true;
        }
        // For trying things only: the web app has no button for it.
        if action == "demo_death" {
            self.death = Some(crate::life::Death { at: crate::hathor::now_ms(), place: vec!["Stanton".into(), "Crusader".into(), "Daymar".into()], ship: Some(self.vehicle.name.clone()) });
            return true;
        }
        if CHARACTER_ACTIONS.contains(&action) {
            return true; // nothing to show for them in the demo
        }
        if let Some(done) = self.apply_weapons(action) {
            return done;
        }
        let v = &mut self.vehicle;
        let mut power = v.power.clone().unwrap_or_default();
        let set_mode = |v: &mut Vehicle, mode: MasterMode| {
            if v.master_mode != mode {
                v.master_mode = mode;
                v.master_mode_spooled = false;
            }
        };
        match action {
            "v_power_set_on" => power.powerplants = true,
            "v_power_set_off" => power.powerplants = false,
            "v_power_toggle" => power.powerplants = !power.powerplants,
            "v_flightready" => {
                power.powerplants = true;
                power.engines = true;
            }
            "v_power_set_weapons_on" => power.weapons = true,
            "v_power_set_weapons_off" => power.weapons = false,
            "v_power_toggle_weapons" => power.weapons = !power.weapons,
            "v_power_set_shields_on" | "v_power_set_shields_off" | "v_power_toggle_shields" => {
                let on = match action {
                    "v_power_set_shields_on" => true,
                    "v_power_set_shields_off" => false,
                    _ => !power.shields(),
                };
                power.shield_generators = on;
                power.shield_emitters = on;
            }
            "v_power_set_thrusters_on" => power.engines = true,
            "v_power_set_thrusters_off" => power.engines = false,
            "v_power_toggle_thrusters" => power.engines = !power.engines,
            "v_open_all_doors" => set_door(v, Some(true), None),
            "v_close_all_doors" => set_door(v, Some(false), None),
            "v_toggle_all_doors" => {
                let open = v.doors.as_ref().and_then(|d| d.open).unwrap_or(false);
                set_door(v, Some(!open), None);
            }
            "v_lock_all_doors" => set_door(v, None, Some(true)),
            "v_unlock_all_doors" => set_door(v, None, Some(false)),
            "v_toggle_all_doorlocks" => {
                let locked = v.doors.as_ref().and_then(|d| d.locked).unwrap_or(false);
                set_door(v, None, Some(!locked));
            }
            "v_deploy_landing_system" => v.gear = Deployment::Deploying,
            "v_retract_landing_system" => v.gear = Deployment::Retracting,
            "v_toggle_landing_system" => {
                v.gear = if v.gear.is_out_or_deploying() { Deployment::Retracting } else { Deployment::Deploying };
            }
            "v_vtol_toggle" => {
                v.vtol = if v.vtol.is_out_or_deploying() { Deployment::Retracting } else { Deployment::Deploying };
            }
            "v_master_mode_set_nav" => set_mode(v, MasterMode::Navigation),
            "v_master_mode_set_scm" => set_mode(v, MasterMode::Scm),
            "v_master_mode_cycle" => {
                let next = if v.master_mode == MasterMode::Navigation { MasterMode::Scm } else { MasterMode::Navigation };
                set_mode(v, next);
            }
            "v_lights_on" => v.lights_on = true,
            "v_lights_off" => v.lights_on = false,
            "v_lights" => v.lights_on = !v.lights_on,
            _ => return false,
        }
        v.power = Some(power);
        true
    }
}

fn set_door(v: &mut Vehicle, open: Option<bool>, locked: Option<bool>) {
    let doors = v.doors.get_or_insert_with(Doors::default);
    if open.is_some() {
        doors.open = open;
    }
    if locked.is_some() {
        doors.locked = locked;
    }
}

pub async fn run(mut publisher: Publisher, on_foot: bool, mut route: watch::Receiver<Option<String>>) {
    let mut demo = Demo { on_foot, ..Demo::new() };
    publisher.status.send_replace(Status::Demo);
    publisher.actions.send_replace(Arc::new(
        ACTIONS
            .iter()
            .map(|a| ActionInfo { name: (*a).into(), category: "demo".into(), holdable: false })
            .chain(CHARACTER_ACTIONS.iter().map(|a| ActionInfo { name: (*a).into(), category: "player".into(), holdable: false }))
            .collect(),
    ));
    let mut ticker = tokio::time::interval(Duration::from_millis(50));
    loop {
        tokio::select! {
            _ = ticker.tick() => {
                demo.route = route.borrow_and_update().clone();
                demo.tick();
                publisher.publish(Some(&demo.snapshot()));
            }
            command = publisher.commands.recv() => {
                let Some(command) = command else { return };
                let reply = if demo.apply(&command.action) {
                    TriggerReply::new("ok", "")
                } else {
                    TriggerReply::new("unknownAction", command.action.clone())
                };
                let _ = command.reply.send(reply);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn applies_actions() {
        let mut demo = Demo::new();
        assert!(demo.apply("v_power_set_shields_off"));
        assert!(!demo.vehicle.power.as_ref().unwrap().shields());
        assert!(demo.apply("v_open_all_doors"));
        assert_eq!(demo.vehicle.doors.as_ref().unwrap().open, Some(true));
        assert!(demo.apply("v_master_mode_set_scm"));
        assert_eq!(demo.vehicle.master_mode, MasterMode::Scm);
        assert!(!demo.vehicle.master_mode_spooled);
        assert!(!demo.apply("v_self_destruct"));
    }

    #[test]
    fn fires_in_flight_only() {
        let mut demo = Demo::new();
        let fired = |demo: &mut Demo| (0..200).filter(|_| { demo.tick(); demo.snapshot().gunfire > 0.0 }).count();
        demo.apply("v_master_mode_set_scm");
        demo.apply("v_deploy_landing_system");
        assert_eq!(fired(&mut demo), 0, "on the ground");
        for action in ["v_power_set_on", "v_power_set_thrusters_on", "v_power_set_weapons_on", "v_retract_landing_system"] {
            demo.apply(action);
        }
        assert!(fired(&mut demo) > 20);
        demo.apply("v_power_set_weapons_off");
        assert_eq!(fired(&mut demo), 0, "weapons off");
    }

    #[test]
    fn on_foot_hides_the_ship() {
        let snapshot = Demo { on_foot: true, ..Demo::new() }.snapshot();
        assert!(snapshot.vehicle.is_none() && snapshot.weapons.is_none());
        assert_eq!(snapshot.locomotion, Locomotion::OnFoot);
        let mut demo = Demo::new();
        assert_eq!(demo.snapshot().locomotion, Locomotion::Seated);
        assert!(demo.apply("demo_on_foot"));
        assert!(demo.snapshot().vehicle.is_none());
        assert!(demo.apply("demo_aboard"));
        assert!(demo.snapshot().vehicle.is_some());
    }

    #[test]
    fn weapons_follow_power_and_mode() {
        let mut demo = Demo::new();
        demo.tick();
        assert_eq!(demo.weapons.list.len(), 6);
        assert!(demo.apply("v_weapon_preset_next"));
        assert_eq!(demo.weapons.list.iter().filter(|w| w.in_preset).count(), 2);
        demo.apply("v_weapon_countermeasure_decoy_launch");
        assert_eq!(demo.weapons.decoys, Some(23));
        demo.apply("v_power_set_weapons_off");
        demo.tick();
        assert!(demo.weapons.list.iter().all(|w| !w.powered && !w.ready));
    }

    #[test]
    fn takes_off_and_jumps() {
        let mut demo = Demo::new();
        demo.apply("v_retract_landing_system");
        let (mut flew, mut jumped) = (false, false);
        for _ in 0..2000 {
            demo.tick();
            flew |= demo.vehicle.instruments.speed > 100.0;
            jumped |= demo.vehicle.quantum.as_ref().is_some_and(|q| q.state == QuantumState::Traveling);
        }
        assert!(flew && jumped);
        assert!(!demo.vehicle.landed);
    }

    #[test]
    fn every_listed_action_is_handled() {
        for action in ACTIONS {
            assert!(Demo::new().apply(action), "{action}");
        }
    }

    #[test]
    fn a_countermeasure_fools_the_missile() {
        let flown = |launch: bool| {
            let mut demo = Demo::new();
            demo.apply("v_master_mode_set_scm");
            demo.apply("v_retract_landing_system");
            let (mut warned, mut hit) = (false, false);
            for _ in 0..260 {
                demo.tick();
                let lit = |name: &str| demo.vehicle.annunciators[name].level == LightLevel::Major;
                (warned, hit) = (warned || lit("MISL"), hit || lit("HIT"));
                if launch && lit("MISL") { demo.apply("v_weapon_countermeasure_decoy_launch"); }
            }
            (warned, hit, demo.vehicle.health == Some(0.92))
        };
        assert_eq!(flown(false), (true, true, false));
        assert_eq!(flown(true), (true, false, true));
    }
}
