//! Where the player died, so that they can go back for their equipment: the last place known before,
//! sent to the web app once they are alive again somewhere else. Kept in memory only, on this PC.

use std::time::{Duration, Instant};

use serde::Serialize;

use crate::model::{GameState, Snapshot};

/// The equipment is long gone after that.
const KEPT: Duration = Duration::from_secs(2 * 3600);
/// Health at zero for that long is a death, should the game send no event.
const ZERO: Duration = Duration::from_secs(1);
/// The health may take a moment to follow the event.
const SETTLE: Duration = Duration::from_secs(2);
/// Alive again and still there after that: revived on the spot, nothing to go back to.
const ON_THE_SPOT: Duration = Duration::from_secs(120);

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Death {
    /// Unix ms: also what the web app forgets it by.
    pub at: u64,
    /// Outermost first, like the game's location.
    pub place: Vec<String>,
    /// The ship at whose controls it happened.
    pub ship: Option<String>,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Event { Died, Revived }

#[derive(Default)]
pub struct Life {
    /// Last seen alive there.
    place: Vec<String>,
    ship: Option<String>,
    zero: Option<Instant>,
    death: Option<(Death, Instant)>,
    /// Set from the death until the player is alive again.
    dead: bool,
    revived: Option<Instant>,
    /// The player has been somewhere else since.
    away: bool,
}

impl Life {
    /// Takes a frame, and what the game said just before it; fills `snapshot.death`.
    pub fn follow(&mut self, snapshot: &mut Snapshot, event: Option<Event>, now: Instant, unix_ms: u64) {
        if snapshot.game_state != GameState::InGame {
            self.zero = None;
            return;
        }
        let Some(pilot) = &snapshot.pilot else { return };
        let health = pilot.health.filter(|h| h.max > 0.0).map(|h| h.current > 0.0);
        self.zero = if health == Some(false) { self.zero.or(Some(now)) } else { None };
        let since = |at: Option<Instant>, wait| at.is_some_and(|at| now.duration_since(at) >= wait);

        if !self.dead && (event == Some(Event::Died) || since(self.zero, ZERO)) {
            tracing::info!(event = event.is_some(), place = !self.place.is_empty(), "mort");
            (self.dead, self.revived, self.away) = (true, None, false);
            let death = Death { at: unix_ms, place: self.place.clone(), ship: self.ship.clone() };
            self.death = (!death.place.is_empty()).then_some((death, now));
            self.zero = None;
        } else if self.dead {
            let died = self.death.as_ref().map(|d| d.1);
            if event == Some(Event::Revived) || (health == Some(true) && died.is_none_or(|at| now.duration_since(at) >= SETTLE)) {
                (self.dead, self.revived) = (false, Some(now));
            }
        }
        if self.dead || health == Some(false) {
            return;
        }
        if !pilot.location.is_empty() {
            self.place.clone_from(&pilot.location);
        }
        self.ship = snapshot.vehicle.as_ref().map(|v| v.name.clone());

        let Some((death, at)) = &self.death else { return };
        let there = self.place.starts_with(&death.place);
        self.away |= !there;
        if now.duration_since(*at) >= KEPT || (there && (self.away || since(self.revived, ON_THE_SPOT))) {
            self.death = None;
        } else if !there {
            snapshot.death = Some(death.clone());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{Level, Pilot, Vehicle};

    struct Game { life: Life, start: Instant }
    impl Game {
        fn new() -> Self { Self { life: Life::default(), start: Instant::now() } }
        fn at(&mut self, seconds: u64, health: f64, place: &[&str], event: Option<Event>) -> Option<Death> {
            let pilot = Pilot { health: Some(Level { current: health, max: 100.0 }), location: place.iter().map(|p| (*p).to_owned()).collect(), ..Pilot::default() };
            let vehicle = Some(Vehicle { name: "Gladius".into(), ..Vehicle::default() });
            let mut snapshot = Snapshot { game_state: GameState::InGame, pilot: Some(pilot), vehicle, ..Snapshot::default() };
            self.life.follow(&mut snapshot, event, self.start + Duration::from_secs(seconds), seconds * 1000);
            snapshot.death
        }
    }
    const MINE: &[&str] = &["Stanton", "Hurston", "HDMS-Edmond"];
    const CLINIC: &[&str] = &["Stanton", "Hurston", "Lorville"];

    #[test]
    fn a_death_is_told_once_alive_elsewhere_until_the_player_is_back() {
        let mut game = Game::new();
        assert_eq!(game.at(0, 80.0, MINE, None), None);
        assert_eq!(game.at(10, 80.0, MINE, Some(Event::Died)), None);
        assert_eq!(game.at(11, 0.0, CLINIC, None), None, "not alive yet");
        let death = game.at(20, 100.0, CLINIC, Some(Event::Revived)).expect("told");
        assert_eq!((death.at, death.place, death.ship.as_deref()), (10_000, MINE.iter().map(|p| (*p).to_owned()).collect(), Some("Gladius")));
        assert!(game.at(600, 100.0, CLINIC, None).is_some());
        assert_eq!(game.at(900, 100.0, MINE, None), None);
        assert_eq!(game.at(901, 100.0, CLINIC, None), None, "over once back");
    }

    #[test]
    fn a_death_without_event_shows_in_the_health() {
        let mut game = Game::new();
        game.at(0, 80.0, MINE, None);
        for s in 5..9 { assert_eq!(game.at(s, 0.0, MINE, None), None); }
        assert!(game.at(30, 100.0, CLINIC, None).is_some());
        assert_eq!(game.at(30 + KEPT.as_secs(), 100.0, CLINIC, None), None, "too old");
    }

    #[test]
    fn revived_on_the_spot_there_is_nothing_to_go_back_to() {
        let mut game = Game::new();
        game.at(0, 80.0, MINE, None);
        game.at(5, 0.0, MINE, Some(Event::Died));
        for s in [10, 60, 200] { assert_eq!(game.at(s, 50.0, MINE, None), None); }
        assert_eq!(game.at(300, 50.0, CLINIC, None), None);
        // Never seen alive anywhere: no place to give.
        let mut game = Game::new();
        game.at(0, 0.0, &[], Some(Event::Died));
        assert_eq!(game.at(9, 100.0, CLINIC, None), None);
    }
}
