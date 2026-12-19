// App-facing models for flight data, quantum travel, the pilot and the tracked contract.

import Foundation

/// A flight assist the pilot can switch: `available` = the pilot can toggle it, `active` = it is in effect.
public struct AssistState: Sendable, Equatable {
    public var available: Bool
    public var active: Bool

    public init(available: Bool, active: Bool) {
        self.available = available
        self.active = active
    }
}

/// Pilot-configurable flight assists. Nil when the frame has no flight settings.
public struct FlightAssists: Sendable, Equatable {
    public var coupled: AssistState
    public var esp: AssistState
    public var gravityCompensation: AssistState
    public var gSafe: AssistState
    public var cruise: AssistState
    public var speedLimiter: AssistState
    public var proximityAssist: AssistState
    public var stability: AssistState
    public var core: AssistState

    public init(
        coupled: AssistState, esp: AssistState, gravityCompensation: AssistState, gSafe: AssistState,
        cruise: AssistState, speedLimiter: AssistState, proximityAssist: AssistState,
        stability: AssistState, core: AssistState
    ) {
        self.coupled = coupled
        self.esp = esp
        self.gravityCompensation = gravityCompensation
        self.gSafe = gSafe
        self.cruise = cruise
        self.speedLimiter = speedLimiter
        self.proximityAssist = proximityAssist
        self.stability = stability
        self.core = core
    }

    /// The assists in display order, with French labels.
    public var items: [AssistItem] {
        [
            AssistItem(label: "Couplé", state: coupled), AssistItem(label: "G-Safe", state: gSafe),
            AssistItem(label: "ESP", state: esp), AssistItem(label: "Compensation G", state: gravityCompensation),
            AssistItem(label: "Croisière", state: cruise), AssistItem(label: "Limiteur", state: speedLimiter),
            AssistItem(label: "Anticollision", state: proximityAssist), AssistItem(label: "Stabilité", state: stability),
            AssistItem(label: "IFCS", state: core),
        ]
    }
}

/// One labeled assist, for lists.
public struct AssistItem: Sendable, Equatable, Identifiable {
    public var label: String
    public var state: AssistState
    public var id: String { label }
}

/// Flight instrument readings.
public struct FlightInstruments: Sendable, Equatable {
    /// m/s
    public var speed: Double
    /// Altitude above sea level in m, only near a planet.
    public var altitude: Double?
    /// Height above the terrain below, in m.
    public var radarAltitude: Double
    /// Climb (+) or descent (-) rate, m/s.
    public var verticalSpeed: Double
    /// Compass heading, 0...360°.
    public var heading: Double
    /// Current and peak G-force.
    public var gForce: Double?
    public var gPeak: Double?
    public var boostEngaged: Bool
    /// Boost reserves, 0...1.
    public var boostReserves: Double
    public var boostCritical: Bool
    /// kg/m³, 0 in space.
    public var atmosphericDensity: Double

    public init(
        speed: Double = 0, altitude: Double? = nil, radarAltitude: Double = 0, verticalSpeed: Double = 0,
        heading: Double = 0, gForce: Double? = nil, gPeak: Double? = nil, boostEngaged: Bool = false,
        boostReserves: Double = 0, boostCritical: Bool = false, atmosphericDensity: Double = 0
    ) {
        self.speed = speed
        self.altitude = altitude
        self.radarAltitude = radarAltitude
        self.verticalSpeed = verticalSpeed
        self.heading = heading
        self.gForce = gForce
        self.gPeak = gPeak
        self.boostEngaged = boostEngaged
        self.boostReserves = boostReserves
        self.boostCritical = boostCritical
        self.atmosphericDensity = atmosphericDensity
    }

    /// True near a planet (the game sends an altitude only there).
    public var isInAtmosphereZone: Bool { altitude != nil }
}

/// Quantum drive state and travel.
public struct QuantumSnapshot: Sendable, Equatable {
    public var state: QuantumState
    /// 0...1
    public var spool: Double
    /// 0...1
    public var calibration: Double
    public var destination: String?
    public var etaSeconds: Double?
    /// Distance left, in m.
    public var remainingDistance: Double?

    public init(
        state: QuantumState, spool: Double = 0, calibration: Double = 0, destination: String? = nil,
        etaSeconds: Double? = nil, remainingDistance: Double? = nil
    ) {
        self.state = state
        self.spool = spool
        self.calibration = calibration
        self.destination = destination
        self.etaSeconds = etaSeconds
        self.remainingDistance = remainingDistance
    }

    public var label: String {
        switch state {
        case .off: "Éteint"
        case .idle: "Prêt"
        case .aligning: "Alignement"
        case .traveling: "En saut"
        case .cooldown: "Refroidissement"
        case .unknown: "—"
        }
    }

    /// True while aligning or traveling: worth a prominent display.
    public var isBusy: Bool { state == .aligning || state == .traveling }
}

/// A gauge with current and max values.
public struct Level: Sendable, Equatable {
    public var current: Double
    public var max: Double

    public init(current: Double, max: Double) {
        self.current = current
        self.max = max
    }

    /// current / max, 0...1 (0 when max is 0).
    public var ratio: Double { max > 0 ? Swift.min(1, Swift.max(0, current / max)) : 0 }
}

/// The player character: vitals, environment, location and law.
public struct PilotSnapshot: Sendable, Equatable {
    public var playerName: String
    public var health: Level?
    public var oxygen: Level?
    public var hunger: Level?
    public var thirst: Level?
    /// °C
    public var bodyTemperature: Double?
    public var heartRate: Double
    /// In G (1 = Earth).
    public var gravity: Double
    /// °C outside the suit.
    public var externalTemperature: Double
    public var radiationRate: Double
    public var breathableAtmosphere: Bool
    /// Outermost first: system, planet, moon, place.
    public var location: [String]
    public var jurisdiction: String?
    public var armisticeZone: Bool
    public var crimeStat: Int
    public var uec: Int64

    public init(
        playerName: String = "", health: Level? = nil, oxygen: Level? = nil, hunger: Level? = nil,
        thirst: Level? = nil, bodyTemperature: Double? = nil, heartRate: Double = 0, gravity: Double = 0,
        externalTemperature: Double = 0, radiationRate: Double = 0, breathableAtmosphere: Bool = false,
        location: [String] = [], jurisdiction: String? = nil, armisticeZone: Bool = false,
        crimeStat: Int = 0, uec: Int64 = 0
    ) {
        self.playerName = playerName
        self.health = health
        self.oxygen = oxygen
        self.hunger = hunger
        self.thirst = thirst
        self.bodyTemperature = bodyTemperature
        self.heartRate = heartRate
        self.gravity = gravity
        self.externalTemperature = externalTemperature
        self.radiationRate = radiationRate
        self.breathableAtmosphere = breathableAtmosphere
        self.location = location
        self.jurisdiction = jurisdiction
        self.armisticeZone = armisticeZone
        self.crimeStat = crimeStat
        self.uec = uec
    }
}

/// The contract the player tracks.
public struct ContractSnapshot: Sendable, Equatable {
    public var title: String
    public var giver: String?
    public var objective: String?
    public var objectivesCompleted: Int
    public var objectivesTotal: Int
    public var endsAt: Date?

    public init(
        title: String, giver: String? = nil, objective: String? = nil,
        objectivesCompleted: Int = 0, objectivesTotal: Int = 0, endsAt: Date? = nil
    ) {
        self.title = title
        self.giver = giver
        self.objective = objective
        self.objectivesCompleted = objectivesCompleted
        self.objectivesTotal = objectivesTotal
        self.endsAt = endsAt
    }

    public var progress: Double {
        objectivesTotal > 0 ? Double(objectivesCompleted) / Double(objectivesTotal) : 0
    }
}
