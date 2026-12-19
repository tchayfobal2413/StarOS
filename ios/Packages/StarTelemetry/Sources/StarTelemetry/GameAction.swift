// Catalog of the game actions the app uses.
//
// The names come from the list the game returns with ListTriggerableActions (seen in 5.0.205),
// not from CIG's documentation, which doesn't list them. They can change with a patch:
// the app asks the game for its list at connection and only enables the buttons it finds.

import Foundation

/// A game action the player can trigger, identified by its engine action id.
public struct GameAction: Hashable, Sendable, CustomStringConvertible {
    public let name: String

    public init(_ name: String) { self.name = name }

    public var description: String { name }

    // Ship power (on/off per group: the API has no power levels).
    public static let powerOn = GameAction("v_power_set_on")
    public static let powerOff = GameAction("v_power_set_off")
    public static let powerToggle = GameAction("v_power_toggle")
    public static let weaponsOn = GameAction("v_power_set_weapons_on")
    public static let weaponsOff = GameAction("v_power_set_weapons_off")
    public static let weaponsToggle = GameAction("v_power_toggle_weapons")
    public static let shieldsOn = GameAction("v_power_set_shields_on")
    public static let shieldsOff = GameAction("v_power_set_shields_off")
    public static let shieldsToggle = GameAction("v_power_toggle_shields")
    public static let thrustersOn = GameAction("v_power_set_thrusters_on")
    public static let thrustersOff = GameAction("v_power_set_thrusters_off")
    public static let thrustersToggle = GameAction("v_power_toggle_thrusters")
    public static let flightReady = GameAction("v_flightready")

    // Doors.
    public static let openAllDoors = GameAction("v_open_all_doors")
    public static let closeAllDoors = GameAction("v_close_all_doors")
    public static let toggleAllDoors = GameAction("v_toggle_all_doors")
    public static let lockAllDoors = GameAction("v_lock_all_doors")
    public static let unlockAllDoors = GameAction("v_unlock_all_doors")
    public static let toggleAllDoorLocks = GameAction("v_toggle_all_doorlocks")

    // Landing gear.
    public static let deployGear = GameAction("v_deploy_landing_system")
    public static let retractGear = GameAction("v_retract_landing_system")
    public static let toggleGear = GameAction("v_toggle_landing_system")

    // Master modes.
    public static let masterModeNav = GameAction("v_master_mode_set_nav")
    public static let masterModeSCM = GameAction("v_master_mode_set_scm")
    public static let masterModeCycle = GameAction("v_master_mode_cycle")

    // Lights.
    public static let lightsOn = GameAction("v_lights_on")
    public static let lightsOff = GameAction("v_lights_off")
    public static let lightsToggle = GameAction("v_lights")
}

/// A ship system group with an on/off power switch.
public enum PowerGroup: String, CaseIterable, Sendable, Identifiable {
    case ship, weapons, shields, thrusters

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .ship: "Vaisseau"
        case .weapons: "Armes"
        case .shields: "Boucliers"
        case .thrusters: "Moteurs"
        }
    }

    public var onAction: GameAction {
        switch self {
        case .ship: .powerOn
        case .weapons: .weaponsOn
        case .shields: .shieldsOn
        case .thrusters: .thrustersOn
        }
    }

    public var offAction: GameAction {
        switch self {
        case .ship: .powerOff
        case .weapons: .weaponsOff
        case .shields: .shieldsOff
        case .thrusters: .thrustersOff
        }
    }

    public var toggleAction: GameAction {
        switch self {
        case .ship: .powerToggle
        case .weapons: .weaponsToggle
        case .shields: .shieldsToggle
        case .thrusters: .thrustersToggle
        }
    }

    /// Current state of the group in a power snapshot.
    public func isOn(in power: PowerSnapshot) -> Bool {
        switch self {
        case .ship: power.powerplants
        case .weapons: power.weapons
        case .shields: power.shields
        case .thrusters: power.engines
        }
    }
}

/// Picks the action to send for a two-state control.
///
/// It prefers the explicit on/off action that matches the wanted state, so a tap does what the button
/// shows even if the state shown is a frame late, and falls back to the toggle when the game doesn't
/// offer the explicit action.
public func resolveAction(
    wantOn: Bool, on: GameAction, off: GameAction, toggle: GameAction?, available: Set<String>
) -> GameAction? {
    let explicit = wantOn ? on : off
    if available.contains(explicit.name) { return explicit }
    if let toggle, available.contains(toggle.name) { return toggle }
    return nil
}
