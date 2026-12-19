// Simulated Anvil Asgard, to develop the app in the simulator and in SwiftUI previews without the game.
// Actions change the simulated state, so the buttons can be tried end to end.

import Foundation

public actor MockTelemetrySource: TelemetrySource {
    private var state: VehicleSnapshot
    private var sequence: UInt64 = 0
    private var pilot = MockTelemetrySource.demoPilot
    /// Ticks since takeoff, to run a demo quantum jump.
    private var airborneTicks = 0
    private let interval: Duration
    private let streams = TaskBag()

    public init(interval: Duration = .milliseconds(50)) {
        self.interval = interval
        self.state = Self.initialAsgard
    }

    public static let initialAsgard = VehicleSnapshot(
        name: "Anvil Asgard",
        className: "ANVL_Asgard",
        manufacturer: "Anvil Aerospace",
        health: 0.92,
        shields: ShieldSnapshot(level: 0.85, faces: [0.9, 0.7, 0.85, 0.95]),
        power: PowerSnapshot(
            powerplants: true, engines: true, weapons: true, coolers: true, lifeSupport: true,
            gravityGenerators: true, sensors: true, shieldGenerators: true, shieldEmitters: true
        ),
        doors: DoorSnapshot(isOpen: false, isLocked: true),
        gear: .deployed,
        isLanded: true,
        masterMode: .navigation,
        masterModeSpooled: true,
        lightsOn: false,
        annunciators: Dictionary(uniqueKeysWithValues: Annunciator.allCases.map { ($0, AnnunciatorLight(level: .nominal)) }),
        instruments: FlightInstruments(altitude: 1250, radarAltitude: 0, heading: 312, gForce: 1, gPeak: 1.4,
                                       boostReserves: 1, atmosphericDensity: 1.05),
        assists: FlightAssists(
            coupled: AssistState(available: true, active: true), esp: AssistState(available: true, active: true),
            gravityCompensation: AssistState(available: true, active: true),
            gSafe: AssistState(available: true, active: true), cruise: AssistState(available: true, active: false),
            speedLimiter: AssistState(available: true, active: false),
            proximityAssist: AssistState(available: true, active: true),
            stability: AssistState(available: true, active: true), core: AssistState(available: true, active: true)
        ),
        hydrogenFuel: 0.78,
        quantumFuel: 0.64,
        quantum: QuantumSnapshot(state: .idle)
    )

    public static let demoPilot = PilotSnapshot(
        playerName: "Pilote démo",
        health: Level(current: 92, max: 100), oxygen: Level(current: 100, max: 100),
        hunger: Level(current: 64, max: 100), thirst: Level(current: 48, max: 100),
        bodyTemperature: 36.8, heartRate: 74, gravity: 1, externalTemperature: 31,
        radiationRate: 0, breathableAtmosphere: true,
        location: ["Stanton", "Hurston", "Lorville"], jurisdiction: "Hurston Dynamics",
        armisticeZone: true, crimeStat: 0, uec: 1_284_500
    )

    public static let demoContract = ContractSnapshot(
        title: "Transport de troupes", giver: "Bureau de sécurité de Lorville",
        objective: "Déposer l'escouade au point de rendez-vous",
        objectivesCompleted: 1, objectivesTotal: 3, endsAt: Date().addingTimeInterval(45 * 60)
    )

    /// Every action the mock understands, as the game would list them.
    public static let supportedActions: [GameAction] = [
        .powerOn, .powerOff, .powerToggle, .weaponsOn, .weaponsOff, .weaponsToggle,
        .shieldsOn, .shieldsOff, .shieldsToggle, .thrustersOn, .thrustersOff, .thrustersToggle, .flightReady,
        .openAllDoors, .closeAllDoors, .toggleAllDoors, .lockAllDoors, .unlockAllDoors, .toggleAllDoorLocks,
        .deployGear, .retractGear, .toggleGear, .masterModeNav, .masterModeSCM, .masterModeCycle,
        .lightsOn, .lightsOff, .lightsToggle,
    ]

    public nonisolated func snapshots() -> AsyncThrowingStream<ShipSnapshot, any Error> {
        AsyncThrowingStream { [streams, interval] continuation in
            let task = streams.run {
                while !Task.isCancelled {
                    continuation.yield(await self.tick())
                    try? await Task.sleep(for: interval)
                }
                continuation.finish()
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }

    public func availableActions() async throws -> [AvailableAction] {
        Self.supportedActions.map { AvailableAction(name: $0.name, category: "mock", holdable: false) }
    }

    public func trigger(_ action: GameAction, holdMs: UInt32?) async throws -> TriggerResult {
        guard apply(action) else { return TriggerResult(outcome: .unknownAction, message: action.name) }
        return TriggerResult(outcome: .ok)
    }

    public func close() async {
        streams.cancelAll()
    }

    /// Current simulated state, for tests.
    public var vehicle: VehicleSnapshot { state }

    // MARK: - Simulation

    private func tick() -> ShipSnapshot {
        sequence += 1
        simulate()
        return ShipSnapshot(sequence: sequence, gameState: .inGame, vehicle: state, seatName: "Pilote",
                            pilot: pilot, contract: Self.demoContract)
    }

    private func simulate() {
        let powered = state.power?.powerplants ?? false
        simulateFlight(powered: powered)
        // Shields: regenerate when powered, decay when off.
        if var shields = state.shields {
            let shieldsOn = powered && (state.power?.shields ?? false)
            shields.faces = shields.faces.map { face in
                min(1, max(0, face + (shieldsOn ? 0.002 : -0.01)))
            }
            shields.level = shields.faces.reduce(0, +) / Double(max(shields.faces.count, 1))
            state.shields = shields
        }
        // Master mode spool: the real game takes a few seconds.
        if !state.masterModeSpooled, sequence % 40 == 0 { state.masterModeSpooled = true }
        // Gear animation.
        if state.gear == .deploying, sequence % 30 == 0 { state.gear = .deployed }
        if state.gear == .retracting, sequence % 30 == 0 { state.gear = .retracted }
        // Annunciators follow the power groups.
        if let power = state.power {
            state.annunciators[.pwr] = AnnunciatorLight(level: power.powerplants ? .nominal : .off)
            state.annunciators[.wpn] = AnnunciatorLight(level: power.weapons && powered ? .nominal : .off)
            state.annunciators[.thr] = AnnunciatorLight(level: power.engines && powered ? .nominal : .off)
            let shieldLow = (state.shields?.level ?? 1) < 0.25
            state.annunciators[.shld] = power.shields && powered
                ? AnnunciatorLight(level: shieldLow ? .minor : .nominal, flashing: shieldLow)
                : AnnunciatorLight(level: .off)
        }
    }

    /// Flies when the gear is up and the engines are on, and runs a quantum jump every minute.
    private func simulateFlight(powered: Bool) {
        let t = Double(sequence) / 20
        var i = state.instruments
        let flying = powered && (state.power?.engines ?? false) && state.gear == .retracted
        state.isLanded = !flying && state.gear != .retracted
        pilot.heartRate = 72 + 6 * sin(t / 3) + (flying ? 12 : 0)

        guard flying else {
            airborneTicks = 0
            i.speed = max(0, i.speed - 8)
            i.verticalSpeed = 0
            i.gForce = 1
            state.instruments = i
            state.quantum = QuantumSnapshot(state: powered ? .idle : .off)
            return
        }
        airborneTicks += 1

        // Quantum cycle (60 s): idle 10 s, aligning 5 s, traveling 20 s, cooldown 5 s, idle.
        let phase = airborneTicks % 1200
        switch phase {
        case 200..<300:
            let p = Double(phase - 200) / 100
            state.quantum = QuantumSnapshot(state: .aligning, spool: min(1, p * 1.5), calibration: p,
                                            destination: "ArcCorp")
        case 300..<700:
            let left = Double(700 - phase) / 20
            state.quantum = QuantumSnapshot(state: .traveling, spool: 1, calibration: 1, destination: "ArcCorp",
                                            etaSeconds: left, remainingDistance: left * 1.4e9)
            state.quantumFuel = max(0, (state.quantumFuel ?? 0) - 0.0002)
        case 700..<800:
            state.quantum = QuantumSnapshot(state: .cooldown, spool: Double(800 - phase) / 100)
        default:
            state.quantum = QuantumSnapshot(state: .idle)
        }

        let traveling = state.quantum?.state == .traveling
        let targetSpeed = traveling ? 60_000_000.0 : (state.masterMode == .scm ? 190 : 900)
        i.speed += (targetSpeed - i.speed) * (traveling ? 0.2 : 0.03)
        i.heading = (i.heading + 0.15).truncatingRemainder(dividingBy: 360)
        i.verticalSpeed = 12 * sin(t / 5)
        i.altitude = traveling ? nil : max(0, (i.altitude ?? 1250) + i.verticalSpeed / 20)
        i.radarAltitude = i.altitude.map { max(0, $0 - 1100) } ?? 0
        i.atmosphericDensity = i.altitude.map { max(0, 1.2 * exp(-$0 / 8000)) } ?? 0
        i.gForce = 1 + 0.6 * abs(sin(t / 2))
        i.gPeak = max(i.gPeak ?? 1, i.gForce ?? 1)
        state.instruments = i
        state.hydrogenFuel = max(0, state.hydrogenFuel - 0.00002)
        pilot.location = traveling ? ["Stanton"] : ["Stanton", "Hurston"]
        pilot.armisticeZone = false
    }

    // swiftlint:disable:next cyclomatic_complexity
    private func apply(_ action: GameAction) -> Bool {
        var power = state.power ?? PowerSnapshot()
        switch action {
        case .powerOn: power.powerplants = true
        case .powerOff: power.powerplants = false
        case .powerToggle: power.powerplants.toggle()
        case .flightReady: power.powerplants = true; power.engines = true
        case .weaponsOn: power.weapons = true
        case .weaponsOff: power.weapons = false
        case .weaponsToggle: power.weapons.toggle()
        case .shieldsOn: power.shieldGenerators = true; power.shieldEmitters = true
        case .shieldsOff: power.shieldGenerators = false; power.shieldEmitters = false
        case .shieldsToggle:
            let on = !power.shields
            power.shieldGenerators = on
            power.shieldEmitters = on
        case .thrustersOn: power.engines = true
        case .thrustersOff: power.engines = false
        case .thrustersToggle: power.engines.toggle()
        case .openAllDoors: state.doors?.isOpen = true
        case .closeAllDoors: state.doors?.isOpen = false
        case .toggleAllDoors: state.doors?.isOpen = !(state.doors?.isOpen ?? false)
        case .lockAllDoors: state.doors?.isLocked = true
        case .unlockAllDoors: state.doors?.isLocked = false
        case .toggleAllDoorLocks: state.doors?.isLocked = !(state.doors?.isLocked ?? false)
        case .deployGear: state.gear = .deploying
        case .retractGear: state.gear = .retracting
        case .toggleGear: state.gear = state.gear.isOutOrDeploying ? .retracting : .deploying
        case .masterModeNav: setMasterMode(.navigation)
        case .masterModeSCM: setMasterMode(.scm)
        case .masterModeCycle: setMasterMode(state.masterMode == .navigation ? .scm : .navigation)
        case .lightsOn: state.lightsOn = true
        case .lightsOff: state.lightsOn = false
        case .lightsToggle: state.lightsOn.toggle()
        default: return false
        }
        state.power = power
        return true
    }

    private func setMasterMode(_ mode: MasterMode) {
        guard state.masterMode != mode else { return }
        state.masterMode = mode
        state.masterModeSpooled = false
    }
}
