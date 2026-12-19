// State of the app: connection, latest frame from the game, and the actions the player sends.

import Foundation
import Observation
import StarTelemetry

@MainActor
@Observable
final class ShipStore {
    enum Phase: Equatable {
        case disconnected
        case connecting
        case live
        case demo
        /// Lost or refused connection. `retrying` is false when retrying is pointless (wrong passphrase).
        case failed(message: String, retrying: Bool)

        var isActive: Bool {
            switch self {
            case .live, .demo, .connecting: true
            case .failed(_, let retrying): retrying
            case .disconnected: false
            }
        }
    }

    // MARK: Connection settings

    var host: String { didSet { UserDefaults.standard.set(host, forKey: Keys.host) } }
    var port: Int { didSet { UserDefaults.standard.set(port, forKey: Keys.port) } }
    var passphrase: String { didSet { PassphraseStore.save(passphrase) } }

    // MARK: Live state

    private(set) var phase: Phase = .disconnected
    private(set) var snapshot: ShipSnapshot?
    /// Names of the actions the game accepts right now. Empty when "Game Telemetry Actions" is off.
    private(set) var availableActions: Set<String> = []
    /// Short feedback after an action, shown for a few seconds.
    private(set) var feedback: Feedback?

    struct Feedback: Equatable, Identifiable {
        let id = UUID()
        let text: String
        let isError: Bool
    }

    private var source: (any TelemetrySource)?
    private var runTask: Task<Void, Never>?
    private var feedbackTask: Task<Void, Never>?

    init() {
        let defaults = UserDefaults.standard
        host = defaults.string(forKey: Keys.host) ?? ""
        let savedPort = defaults.integer(forKey: Keys.port)
        port = savedPort == 0 ? ConnectionSettings.defaultPort : savedPort
        passphrase = PassphraseStore.load() ?? ""
    }

    var vehicle: VehicleSnapshot? { snapshot?.vehicle }

    var canConnect: Bool {
        !host.trimmingCharacters(in: .whitespaces).isEmpty && !passphrase.isEmpty && (1024...65535).contains(port)
    }

    // MARK: Connection

    func connect() {
        disconnect()
        let settings = ConnectionSettings(
            host: host.trimmingCharacters(in: .whitespaces),
            port: port,
            passphrase: passphrase.trimmingCharacters(in: .whitespaces)
        )
        do {
            start(try GameTelemetryClient(settings: settings), demo: false)
        } catch {
            phase = .failed(message: error.localizedDescription, retrying: false)
        }
    }

    /// Runs the app on the simulated Asgard, without the game.
    func startDemo() {
        disconnect()
        start(MockTelemetrySource(), demo: true)
    }

    func disconnect() {
        runTask?.cancel()
        runTask = nil
        if let source {
            Task { await source.close() }
        }
        source = nil
        snapshot = nil
        availableActions = []
        phase = .disconnected
    }

    private func start(_ source: any TelemetrySource, demo: Bool) {
        self.source = source
        phase = demo ? .demo : .connecting
        runTask = Task { [weak self] in
            while !Task.isCancelled {
                guard let self else { return }
                let keepGoing = await self.runOnce(source, demo: demo)
                if !keepGoing || Task.isCancelled { return }
                // The game may be loading or restarting: try again shortly.
                try? await Task.sleep(for: .seconds(2))
            }
        }
    }

    /// One connection attempt: action list, then the stream until it ends.
    /// Returns false when retrying makes no sense.
    private func runOnce(_ source: any TelemetrySource, demo: Bool) async -> Bool {
        do {
            // The list can be empty (actions off in the game): the stream still works.
            let actions = (try? await source.availableActions()) ?? []
            availableActions = Set(actions.map(\.name))
            for try await frame in source.snapshots() {
                snapshot = frame
                if phase != .live && phase != .demo { phase = demo ? .demo : .live }
            }
            // The stream ended without an error (game closing): retry.
            phase = .failed(message: "Flux terminé par le jeu.", retrying: true)
            return true
        } catch let error as TelemetryError {
            switch error {
            case .wrongPassphrase:
                phase = .failed(message: error.errorDescription ?? "", retrying: false)
                return false
            default:
                phase = .failed(message: error.errorDescription ?? "", retrying: true)
                return true
            }
        } catch {
            phase = .failed(message: error.localizedDescription, retrying: true)
            return true
        }
    }

    // MARK: Actions (only ever called from a button the player taps)

    func isAvailable(_ action: GameAction) -> Bool {
        availableActions.contains(action.name)
    }

    /// Sends one action. CIG's licence requires every action to come from a deliberate player input:
    /// never call this from telemetry updates or timers.
    func send(_ action: GameAction?) {
        guard let action, let source else {
            show("Action non disponible dans cette version du jeu", isError: true)
            return
        }
        Task {
            do {
                let result = try await source.trigger(action)
                show(result.outcome == .ok ? nil : result.outcome.explanation, isError: result.outcome != .ok)
            } catch {
                show(error.localizedDescription, isError: true)
            }
        }
    }

    /// Turns a power group on or off, with the explicit action when the game offers it.
    func setPower(_ group: PowerGroup, on: Bool) {
        send(resolveAction(wantOn: on, on: group.onAction, off: group.offAction, toggle: group.toggleAction, available: availableActions))
    }

    func canControl(_ group: PowerGroup) -> Bool {
        isAvailable(group.onAction) || isAvailable(group.toggleAction)
    }

    func setDoors(open: Bool) {
        send(resolveAction(wantOn: open, on: .openAllDoors, off: .closeAllDoors, toggle: .toggleAllDoors, available: availableActions))
    }

    func setDoorsLocked(_ locked: Bool) {
        send(resolveAction(wantOn: locked, on: .lockAllDoors, off: .unlockAllDoors, toggle: .toggleAllDoorLocks, available: availableActions))
    }

    func setGear(deployed: Bool) {
        send(resolveAction(wantOn: deployed, on: .deployGear, off: .retractGear, toggle: .toggleGear, available: availableActions))
    }

    func setLights(on: Bool) {
        send(resolveAction(wantOn: on, on: .lightsOn, off: .lightsOff, toggle: .lightsToggle, available: availableActions))
    }

    func setMasterMode(_ mode: MasterMode) {
        switch mode {
        case .navigation: send(isAvailable(.masterModeNav) ? .masterModeNav : nil)
        case .scm: send(isAvailable(.masterModeSCM) ? .masterModeSCM : nil)
        default: break
        }
    }

    private func show(_ text: String?, isError: Bool) {
        feedbackTask?.cancel()
        guard let text else {
            feedback = nil
            return
        }
        let item = Feedback(text: text, isError: isError)
        feedback = item
        feedbackTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(3))
            guard !Task.isCancelled, self?.feedback == item else { return }
            self?.feedback = nil
        }
    }

    private enum Keys {
        static let host = "telemetry.host"
        static let port = "telemetry.port"
    }
}
