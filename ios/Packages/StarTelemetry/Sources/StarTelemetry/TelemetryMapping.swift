// Conversion from the generated protobuf messages to the app models.
// This is the only file that has to change when the telemetry schema changes.

import Foundation
import StarTelemetryProto

typealias PB = Sc_Game_Telemetry_V1_TelemetryStreamResponse

extension ShipSnapshot {
    init(frame: Sc_Game_Telemetry_V1_TelemetryStreamResponse) {
        self.init(
            sequence: frame.header.sequence,
            gameState: GameSessionState(frame.game.state),
            menuOpen: frame.game.menuOpen,
            vehicle: frame.hasVehicle && frame.vehicle.hasState ? VehicleSnapshot(frame.vehicle.state) : nil,
            seatName: frame.hasActor && !frame.actor.state.seatName.isEmpty ? frame.actor.state.seatName : nil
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
            speed: Double(flight?.instruments.speed ?? 0),
            hydrogenFuel: Double(flight?.instruments.hydrogenFuel ?? 0),
            quantumFuel: (flight?.instruments.hasQuantumFuel ?? false) ? Double(flight!.instruments.quantumFuel) : nil,
            quantumState: s.hasQuantumTravel ? QuantumState(s.quantumTravel.state) : .unknown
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
