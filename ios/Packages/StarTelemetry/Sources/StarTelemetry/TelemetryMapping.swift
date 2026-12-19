// Conversion from the generated protobuf messages to the app models.
// This is the only file that has to change when the telemetry schema changes.

import Foundation
import StarTelemetryProto

typealias PB = Sc_Game_Telemetry_V1_TelemetryStreamResponse

/// Turns the stream of frames into snapshots, keeping what the game sends only once.
///
/// The tracked contract's details come once per revision: frames in between carry only the revision
/// number, so the decoder keeps the last details received. Use one decoder per stream.
public struct FrameDecoder: Sendable {
    private var contractRevision: UInt32?
    private var contract: ContractSnapshot?

    public init() {}

    public mutating func decode(_ frame: Sc_Game_Telemetry_V1_TelemetryStreamResponse) -> ShipSnapshot {
        var snapshot = ShipSnapshot(frame: frame)
        let state = frame.actor.state
        if frame.hasActor && state.hasTrackedContract {
            let tracked = state.trackedContract
            if tracked.hasDetails {
                contract = ContractSnapshot(tracked.details)
                contractRevision = tracked.revision
            }
            snapshot.contract = contract
        } else if frame.hasActor {
            // The player tracks no contract any more.
            contract = nil
            contractRevision = nil
        } else {
            snapshot.contract = contract
        }
        return snapshot
    }
}

extension ShipSnapshot {
    /// Snapshot of one frame alone. The contract is only set when this frame carries its details:
    /// use FrameDecoder on a stream.
    init(frame: Sc_Game_Telemetry_V1_TelemetryStreamResponse) {
        let actor: Sc_Game_Telemetry_V1_ActorFrame? = frame.hasActor ? frame.actor : nil
        let tracked = actor.flatMap { $0.state.hasTrackedContract ? $0.state.trackedContract : nil }
        self.init(
            sequence: frame.header.sequence,
            gameState: GameSessionState(frame.game.state),
            menuOpen: frame.game.menuOpen,
            vehicle: frame.hasVehicle && frame.vehicle.hasState ? VehicleSnapshot(frame.vehicle.state) : nil,
            seatName: actor.flatMap { $0.state.seatName.isEmpty ? nil : $0.state.seatName },
            pilot: actor.map(PilotSnapshot.init),
            contract: tracked.flatMap { $0.hasDetails ? ContractSnapshot($0.details) : nil }
        )
    }
}

extension PilotSnapshot {
    init(_ actor: Sc_Game_Telemetry_V1_ActorFrame) {
        let vitals = actor.vitals
        let state = actor.state
        let location = state.hasLocation ? state.location : nil
        self.init(
            playerName: state.playerName,
            health: actor.hasVitals && vitals.hasHealth ? Level(vitals.health) : nil,
            oxygen: actor.hasVitals && vitals.hasOxygen ? Level(vitals.oxygen) : nil,
            hunger: actor.hasVitals && vitals.hasHunger ? Level(vitals.hunger) : nil,
            thirst: actor.hasVitals && vitals.hasThirst ? Level(vitals.thirst) : nil,
            bodyTemperature: actor.hasVitals && vitals.hasBodyTemperature ? Double(vitals.bodyTemperature.current) : nil,
            heartRate: Double(vitals.heartRate),
            gravity: Double(vitals.gravity),
            externalTemperature: Double(actor.environment.externalTemperature),
            radiationRate: Double(actor.environment.ambientRadiationRate),
            breathableAtmosphere: actor.environment.breathableAtmosphere,
            location: location?.hierarchy.map { $0.displayName.isEmpty ? $0.id : $0.displayName } ?? [],
            jurisdiction: location.flatMap { $0.hasJurisdiction ? $0.jurisdiction.displayName : nil },
            armisticeZone: location?.armisticeZone ?? false,
            crimeStat: Int(state.crimeStat),
            uec: state.uecBalance
        )
    }
}

extension Level {
    init(_ gauge: Sc_Game_Telemetry_V1_Gauge) {
        self.init(current: Double(gauge.current), max: Double(gauge.max))
    }
}

extension ContractSnapshot {
    init(_ d: Sc_Game_Telemetry_V1_ContractDetails) {
        self.init(
            title: d.title,
            giver: d.giverName.isEmpty ? nil : d.giverName,
            objective: d.hasCurrentObjective ? d.currentObjective.text : nil,
            objectivesCompleted: Int(d.objectivesCompleted),
            objectivesTotal: Int(d.objectivesTotal),
            endsAt: d.hasEndsAtUnixMs ? Date(timeIntervalSince1970: Double(d.endsAtUnixMs) / 1000) : nil
        )
    }
}

extension VehicleSnapshot {
    init(_ s: Sc_Game_Telemetry_V1_VehicleState) {
        let flight: Sc_Game_Telemetry_V1_VehicleFlight? = s.hasFlight ? s.flight : nil
        self.init(
            name: s.name.isEmpty ? s.className : s.name,
            className: s.className,
            manufacturer: s.manufacturer,
            health: s.hasHealth ? Double(s.health) : nil,
            shields: s.hasShields ? ShieldSnapshot(level: Double(s.shields.level), faces: s.shields.faces.map(Double.init)) : nil,
            power: s.hasPower ? PowerSnapshot(s.power) : nil,
            doors: s.hasDoors ? DoorSnapshot(s.doors) : nil,
            gear: flight.map { $0.state.hasGear ? DeploymentState($0.state.gear) : .unknown } ?? .unknown,
            isLanded: flight?.state.isLanded ?? false,
            masterMode: s.hasMasterMode ? MasterMode(s.masterMode.mode) : .unknown,
            masterModeSpooled: s.hasMasterMode ? s.masterMode.spooled : true,
            lightsOn: s.lightsEnabled,
            annunciators: s.hasAnnunciators ? Self.lights(s.annunciators) : [:],
            instruments: flight.map { FlightInstruments($0.instruments) } ?? FlightInstruments(),
            assists: flight.flatMap { $0.hasSettings ? FlightAssists($0.settings) : nil },
            hydrogenFuel: Double(flight?.instruments.hydrogenFuel ?? 0),
            quantumFuel: (flight?.instruments.hasQuantumFuel ?? false) ? Double(flight!.instruments.quantumFuel) : nil,
            quantum: s.hasQuantumTravel ? QuantumSnapshot(s.quantumTravel) : nil
        )
    }

    private static func lights(_ a: Sc_Game_Telemetry_V1_VehicleAnnunciator) -> [Annunciator: AnnunciatorLight] {
        [
            .pwr: AnnunciatorLight(a.pwr), .wpn: AnnunciatorLight(a.wpn), .thr: AnnunciatorLight(a.thr),
            .shld: AnnunciatorLight(a.shld), .cool: AnnunciatorLight(a.cool), .qdrv: AnnunciatorLight(a.qdrv),
            .radr: AnnunciatorLight(a.radr), .prox: AnnunciatorLight(a.prox), .hit: AnnunciatorLight(a.hit),
            .misl: AnnunciatorLight(a.misl),
        ]
    }
}

extension FlightInstruments {
    init(_ i: Sc_Game_Telemetry_V1_VehicleFlightInstruments) {
        self.init(
            speed: Double(i.speed),
            altitude: i.hasAltitude ? Double(i.altitude) : nil,
            radarAltitude: Double(i.radarAltitude),
            verticalSpeed: Double(i.verticalSpeedIndicator),
            heading: Double(i.heading),
            gForce: i.hasGMeter ? Double(i.gMeter.current) : nil,
            gPeak: i.hasGMeter ? Double(i.gMeter.max) : nil,
            boostEngaged: i.boost.engaged,
            boostReserves: Double(i.boost.reserves),
            boostCritical: i.boost.critical,
            atmosphericDensity: Double(i.atmosphericDensity)
        )
    }
}

extension AssistState {
    init(_ a: Sc_Game_Telemetry_V1_Availability) {
        self.init(available: a.enabled, active: a.active)
    }
}

extension FlightAssists {
    init(_ f: Sc_Game_Telemetry_V1_VehicleFlightSettings) {
        self.init(
            coupled: AssistState(f.ifcsCoupled), esp: AssistState(f.ifcsEsp),
            gravityCompensation: AssistState(f.ifcsGravityCompensation), gSafe: AssistState(f.ifcsGSafe),
            cruise: AssistState(f.ifcsCruiseMode), speedLimiter: AssistState(f.ifcsSpeedLimiter),
            proximityAssist: AssistState(f.ifcsProximityAssist), stability: AssistState(f.ifcsStability),
            core: AssistState(f.ifcsCore)
        )
    }
}

extension QuantumSnapshot {
    init(_ q: Sc_Game_Telemetry_V1_VehicleQuantumTravel) {
        self.init(
            state: QuantumState(q.state),
            spool: Double(q.spoolRatio),
            calibration: Double(q.calibrationRatio),
            destination: q.hasDestination ? (q.destination.displayName.isEmpty ? q.destination.id : q.destination.displayName) : nil,
            etaSeconds: q.hasEtaSeconds ? Double(q.etaSeconds) : nil,
            remainingDistance: q.hasRemainingDistanceM ? q.remainingDistanceM : nil
        )
    }
}

extension PowerSnapshot {
    init(_ p: Sc_Game_Telemetry_V1_VehiclePowerState) {
        self.init(
            powerplants: p.powerplants, engines: p.engines, weapons: p.weapons, coolers: p.coolers,
            lifeSupport: p.lifeSupport, gravityGenerators: p.gravityGenerators, sensors: p.sensors,
            shieldGenerators: p.shieldGenerators, shieldEmitters: p.shieldEmitters
        )
    }
}

extension DoorSnapshot {
    init(_ d: Sc_Game_Telemetry_V1_VehicleDoorState) {
        let open: Bool? = switch d.openState {
        case .opened: true
        case .closed: false
        default: nil
        }
        let locked: Bool? = switch d.lockState {
        case .locked: true
        case .unlocked: false
        default: nil
        }
        self.init(isOpen: open, isLocked: locked)
    }
}

extension AnnunciatorLight {
    init(_ s: Sc_Game_Telemetry_V1_VehicleAnnunciator.AnnunciatorState) {
        switch s {
        case .nominal: self.init(level: .nominal)
        case .off: self.init(level: .off)
        case .minorOn: self.init(level: .minor)
        case .minorFlashing: self.init(level: .minor, flashing: true)
        case .majorOn: self.init(level: .major)
        case .majorFlashing: self.init(level: .major, flashing: true)
        default: self.init(level: .unknown)
        }
    }
}

extension GameSessionState {
    init(_ s: Sc_Game_Telemetry_V1_GameState) {
        switch s {
        case .frontEnd: self = .frontEnd
        case .loading: self = .loading
        case .inGame: self = .inGame
        default: self = .unknown
        }
    }
}

extension DeploymentState {
    init(_ s: Sc_Game_Telemetry_V1_VehicleComponentDeploymentState) {
        switch s {
        case .retracted: self = .retracted
        case .deploying: self = .deploying
        case .deployed: self = .deployed
        case .retracting: self = .retracting
        default: self = .unknown
        }
    }
}

extension MasterMode {
    init(_ m: Sc_Game_Telemetry_V1_VehicleMasterMode) {
        switch m {
        case .navigation: self = .navigation
        case .scm: self = .scm
        case .stealth: self = .stealth
        default: self = .unknown
        }
    }
}

extension QuantumState {
    init(_ q: Sc_Game_Telemetry_V1_QuantumTravelState) {
        switch q {
        case .off: self = .off
        case .idle: self = .idle
        case .aligning: self = .aligning
        case .traveling: self = .traveling
        case .cooldown: self = .cooldown
        default: self = .unknown
        }
    }
}
