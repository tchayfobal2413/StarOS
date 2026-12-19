// App-facing models of one telemetry frame.
// They hide the generated protobuf types, so the UI never depends on the schema directly:
// when CIG changes the schema, only TelemetryMapping.swift has to follow.

import Foundation

/// Coarse game session state.
public enum GameSessionState: String, Sendable, Equatable {
    case unknown, frontEnd, loading, inGame
}

/// Deployment state of a mechanical component (landing gear, VTOL...).
public enum DeploymentState: String, Sendable, Equatable {
    case unknown, retracted, deploying, deployed, retracting

    /// True when the component is out or moving out.
    public var isOutOrDeploying: Bool { self == .deployed || self == .deploying }
}

/// Ship master mode.
public enum MasterMode: String, Sendable, Equatable {
    case unknown, navigation, scm, stealth

    public var label: String {
        switch self {
        case .navigation: "NAV"
        case .scm: "SCM"
        case .stealth: "STEALTH"
        case .unknown: "—"
        }
    }
}

/// State of a warning light on the ship's annunciator panel.
public enum AnnunciatorLevel: Int, Sendable, Equatable, Comparable {
    case unknown = 0, off, nominal, minor, major

    public static func < (lhs: Self, rhs: Self) -> Bool { lhs.rawValue < rhs.rawValue }
}

/// The ten annunciator lights the game sends.
public enum Annunciator: String, Sendable, CaseIterable, Hashable {
    case pwr = "PWR", wpn = "WPN", thr = "THR", shld = "SHLD", cool = "COOL"
    case qdrv = "QDRV", radr = "RADR", prox = "PROX", hit = "HIT", misl = "MISL"
}

/// Quantum drive state, as the HUD shows it.
public enum QuantumState: String, Sendable, Equatable {
    case unknown, off, idle, aligning, traveling, cooldown
}

/// One annunciator light with its blinking flag.
public struct AnnunciatorLight: Sendable, Equatable {
    public var level: AnnunciatorLevel
    public var flashing: Bool

    public init(level: AnnunciatorLevel, flashing: Bool = false) {
        self.level = level
        self.flashing = flashing
    }
}

/// Power toggle of each system group. These are on/off states: the API exposes no power levels.
public struct PowerSnapshot: Sendable, Equatable {
    public var powerplants: Bool
    public var engines: Bool
    public var weapons: Bool
    public var coolers: Bool
    public var lifeSupport: Bool
    public var gravityGenerators: Bool
    public var sensors: Bool
    public var shieldGenerators: Bool
    public var shieldEmitters: Bool

    /// Shields count as powered when both generators and emitters are on.
    public var shields: Bool { shieldGenerators && shieldEmitters }

    public init(
        powerplants: Bool = false, engines: Bool = false, weapons: Bool = false,
        coolers: Bool = false, lifeSupport: Bool = false, gravityGenerators: Bool = false,
        sensors: Bool = false, shieldGenerators: Bool = false, shieldEmitters: Bool = false
    ) {
        self.powerplants = powerplants
        self.engines = engines
        self.weapons = weapons
        self.coolers = coolers
        self.lifeSupport = lifeSupport
        self.gravityGenerators = gravityGenerators
        self.sensors = sensors
        self.shieldGenerators = shieldGenerators
        self.shieldEmitters = shieldEmitters
    }
}

/// Shield level and the health of each face.
public struct ShieldSnapshot: Sendable, Equatable {
    /// Overall level, 0...1.
    public var level: Double
    /// Health of each face, 0...1, in the game's order: front, back, left, right.
    /// 1 value = bubble, 2 = front/back, 4 = quadrants.
    public var faces: [Double]

    public init(level: Double, faces: [Double]) {
        self.level = level
        self.faces = faces
    }

    /// Health of a quadrant, whatever the ship's shield layout.
    public func value(for quadrant: ShieldQuadrant) -> Double {
        switch faces.count {
        case 0: return level
        case 1: return faces[0]
        case 2, 3: return (quadrant == .back) ? faces[1] : faces[0]
        default:
            switch quadrant {
            case .front: return faces[0]
            case .back: return faces[1]
            case .left: return faces[2]
            case .right: return faces[3]
            }
        }
    }
}

public enum ShieldQuadrant: String, Sendable, CaseIterable {
    case front, back, left, right
}

/// Open and lock state of the ship's doors (the API gives one state for all doors).
public struct DoorSnapshot: Sendable, Equatable {
    public var isOpen: Bool?
    public var isLocked: Bool?

    public init(isOpen: Bool?, isLocked: Bool?) {
        self.isOpen = isOpen
        self.isLocked = isLocked
    }
}

/// State of the vehicle the player is controlling.
public struct VehicleSnapshot: Sendable, Equatable {
    public var name: String
    public var className: String
    public var manufacturer: String
    /// Overall hull health, 0...1. Nil when the game has no health source for the vehicle.
    public var health: Double?
    public var shields: ShieldSnapshot?
    public var power: PowerSnapshot?
    public var doors: DoorSnapshot?
    public var gear: DeploymentState
    public var isLanded: Bool
    public var masterMode: MasterMode
    public var masterModeSpooled: Bool
    public var lightsOn: Bool
    public var annunciators: [Annunciator: AnnunciatorLight]
    public var instruments: FlightInstruments
    /// Nil when the frame has no flight settings.
    public var assists: FlightAssists?
    /// Hydrogen fuel, 0...1.
    public var hydrogenFuel: Double
    /// Quantum fuel, 0...1. Nil when the vehicle has no quantum fuel.
    public var quantumFuel: Double?
    /// Nil when the vehicle has no quantum drive.
    public var quantum: QuantumSnapshot?

    /// Speed in m/s.
    public var speed: Double { instruments.speed }
    public var quantumState: QuantumState { quantum?.state ?? .unknown }

    public init(
        name: String, className: String = "", manufacturer: String = "",
        health: Double? = nil, shields: ShieldSnapshot? = nil, power: PowerSnapshot? = nil,
        doors: DoorSnapshot? = nil, gear: DeploymentState = .unknown, isLanded: Bool = false,
        masterMode: MasterMode = .unknown, masterModeSpooled: Bool = true, lightsOn: Bool = false,
        annunciators: [Annunciator: AnnunciatorLight] = [:], instruments: FlightInstruments = FlightInstruments(),
        assists: FlightAssists? = nil, hydrogenFuel: Double = 0, quantumFuel: Double? = nil,
        quantum: QuantumSnapshot? = nil
    ) {
        self.name = name
        self.className = className
        self.manufacturer = manufacturer
        self.health = health
        self.shields = shields
        self.power = power
        self.doors = doors
        self.gear = gear
        self.isLanded = isLanded
        self.masterMode = masterMode
        self.masterModeSpooled = masterModeSpooled
        self.lightsOn = lightsOn
        self.annunciators = annunciators
        self.instruments = instruments
        self.assists = assists
        self.hydrogenFuel = hydrogenFuel
        self.quantumFuel = quantumFuel
        self.quantum = quantum
    }

    /// True for any variant of the Anvil Asgard (the first ship with a dedicated 3D model).
    public var isAsgard: Bool {
        name.localizedCaseInsensitiveContains("asgard") || className.localizedCaseInsensitiveContains("asgard")
    }
}

/// One telemetry frame, reduced to what the app shows.
public struct ShipSnapshot: Sendable, Equatable {
    public var sequence: UInt64
    public var gameState: GameSessionState
    public var menuOpen: Bool
    /// Present while the player controls a vehicle.
    public var vehicle: VehicleSnapshot?
    /// Name of the seat the player occupies, when seated.
    public var seatName: String?
    /// Present while a local player exists.
    public var pilot: PilotSnapshot?
    /// The tracked contract, kept across frames (the game sends its details once per change).
    public var contract: ContractSnapshot?

    public init(
        sequence: UInt64 = 0, gameState: GameSessionState = .unknown, menuOpen: Bool = false,
        vehicle: VehicleSnapshot? = nil, seatName: String? = nil, pilot: PilotSnapshot? = nil,
        contract: ContractSnapshot? = nil
    ) {
        self.sequence = sequence
        self.gameState = gameState
        self.menuOpen = menuOpen
        self.vehicle = vehicle
        self.seatName = seatName
        self.pilot = pilot
        self.contract = contract
    }
}
