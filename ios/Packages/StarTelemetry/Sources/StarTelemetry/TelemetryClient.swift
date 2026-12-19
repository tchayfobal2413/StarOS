// Client of the game's GameTelemetryService over plaintext HTTP/2 gRPC.
//
// The game listens on 127.0.0.1:2942 by default. To reach it from the iPad, set
// "Local Services Access" to "External" in the game options (console variable
// grpc.client.server.external = 1): the game then listens on all network interfaces.
// The connection isn't encrypted: use it only on a home network you trust.

import Foundation
import GRPCCore
import GRPCNIOTransportHTTP2
import StarTelemetryProto

/// Where and how to reach the game.
public struct ConnectionSettings: Sendable, Equatable, Codable {
    public static let defaultPort = 2942

    /// IP address or host name of the gaming PC on the local network.
    public var host: String
    public var port: Int
    /// The "Game Telemetry Passphrase" from Options > Comms, FOIP, VR & Head Tracking.
    public var passphrase: String

    public init(host: String, port: Int = Self.defaultPort, passphrase: String) {
        self.host = host
        self.port = port
        self.passphrase = passphrase
    }
}

/// An action the game currently accepts, from ListTriggerableActions.
public struct AvailableAction: Sendable, Equatable, Hashable {
    public var name: String
    public var category: String
    public var holdable: Bool

    public init(name: String, category: String, holdable: Bool) {
        self.name = name
        self.category = category
        self.holdable = holdable
    }
}

/// Result of a TriggerGameAction call.
public enum TriggerOutcome: String, Sendable, Equatable {
    case ok, unknownAction, mapInactive, rateLimited, failed, holdNotAllowed, filtered, unspecified

    /// Short French explanation for the UI.
    public var explanation: String {
        switch self {
        case .ok: "Action envoyée"
        case .unknownAction: "Action inconnue de cette version du jeu"
        case .mapInactive: "Action indisponible dans la situation actuelle (siège, mode…)"
        case .rateLimited: "Trop rapide : réessaie dans un instant"
        case .failed: "Le jeu n'a pas pu exécuter l'action"
        case .holdNotAllowed: "Cette action ne peut pas être maintenue"
        case .filtered: "Le jeu bloque cette action en ce moment (menu, cinématique…)"
        case .unspecified: "Réponse inattendue du jeu"
        }
    }
}

public struct TriggerResult: Sendable, Equatable {
    public var outcome: TriggerOutcome
    public var message: String

    public init(outcome: TriggerOutcome, message: String = "") {
        self.outcome = outcome
        self.message = message
    }
}

/// Errors, translated from gRPC status codes.
public enum TelemetryError: Error, Sendable, Equatable, LocalizedError {
    /// Missing or wrong passphrase, or the player made a new one.
    case wrongPassphrase
    /// Too many wrong passphrases: the game refuses every call for up to one second.
    case tooManyAttempts
    /// The game isn't reachable, telemetry is off, or the game has no passphrase yet.
    case unavailable(String)
    case other(String)

    public var errorDescription: String? {
        switch self {
        case .wrongPassphrase:
            "Passphrase refusée. Copie-la depuis Options > Comms, FOIP, VR & Head Tracking."
        case .tooManyAttempts:
            "Trop de tentatives : le jeu bloque les appels une seconde."
        case .unavailable(let detail):
            "Jeu injoignable (télémétrie désactivée, accès local uniquement, ou mauvaise adresse). \(detail)"
        case .other(let detail):
            detail
        }
    }

    init(_ error: any Error) {
        if let error = error as? TelemetryError {
            self = error
            return
        }
        guard let rpc = error as? RPCError else {
            self = .other(String(describing: error))
            return
        }
        switch rpc.code {
        case .unauthenticated: self = .wrongPassphrase
        case .resourceExhausted: self = .tooManyAttempts
        case .unavailable, .deadlineExceeded: self = .unavailable(rpc.message)
        default: self = .other("\(rpc.code): \(rpc.message)")
        }
    }
}

/// What the app needs from a telemetry source: the real game or the mock.
public protocol TelemetrySource: Sendable {
    /// Frames from the game, about 20 a second. Finishes with a TelemetryError when the stream ends.
    func snapshots() -> AsyncThrowingStream<ShipSnapshot, any Error>
    /// Actions the game accepts. Empty when "Game Telemetry Actions" is off in the game.
    func availableActions() async throws -> [AvailableAction]
    /// Sends one action. Call it only from a deliberate player input (CIG licence, section 4).
    func trigger(_ action: GameAction, holdMs: UInt32?) async throws -> TriggerResult
    /// Closes the connection.
    func close() async
}

extension TelemetrySource {
    public func trigger(_ action: GameAction) async throws -> TriggerResult {
        try await trigger(action, holdMs: nil)
    }
}

/// Connection to the real game.
public final class GameTelemetryClient: TelemetrySource {
    private typealias Service = Sc_Game_Telemetry_V1_GameTelemetryService

    private let client: GRPCClient<HTTP2ClientTransport.Posix>
    private let metadata: Metadata
    private let connectionTask: Task<Void, Never>
    private let streams = TaskBag()

    /// Opens the connection. Calls fail until the game answers; the first call tells you if it does.
    public init(settings: ConnectionSettings) throws {
        let transport = try HTTP2ClientTransport.Posix(
            target: .dns(host: settings.host, port: settings.port),
            transportSecurity: .plaintext
        )
        let client = GRPCClient(transport: transport)
        self.client = client
        var metadata = Metadata()
        // The game expects exactly "Bearer <passphrase>" ("Bearer " is case-sensitive).
        metadata.addString("Bearer \(settings.passphrase)", forKey: "authorization")
        self.metadata = metadata
        self.connectionTask = Task {
            try? await client.runConnections()
        }
    }

    deinit {
        streams.cancelAll()
        client.beginGracefulShutdown()
    }

    private var service: Service.Client<HTTP2ClientTransport.Posix> {
        Service.Client(wrapping: client)
    }

    public func snapshots() -> AsyncThrowingStream<ShipSnapshot, any Error> {
        let service = self.service
        let metadata = self.metadata
        let streams = self.streams
        return AsyncThrowingStream { continuation in
            let task = streams.run {
                do {
                    let request = ClientRequest(message: Sc_Game_Telemetry_V1_TelemetryStreamRequest(), metadata: metadata)
                    try await service.telemetryStream(request: request) { response in
                        var decoder = FrameDecoder()
                        for try await frame in response.messages {
                            continuation.yield(decoder.decode(frame))
                        }
                    }
                    continuation.finish()
                } catch is CancellationError {
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: TelemetryError(error))
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }

    public func availableActions() async throws -> [AvailableAction] {
        do {
            let request = ClientRequest(message: Sc_Game_Telemetry_V1_ListTriggerableActionsRequest(), metadata: metadata)
            let response = try await service.listTriggerableActions(request: request)
            return response.actions.map {
                AvailableAction(name: $0.actionName, category: $0.category, holdable: $0.holdable)
            }
        } catch {
            throw TelemetryError(error)
        }
    }

    public func trigger(_ action: GameAction, holdMs: UInt32?) async throws -> TriggerResult {
        var message = Sc_Game_Telemetry_V1_TriggerGameActionRequest()
        message.actionName = action.name
        if let holdMs, holdMs > 0 { message.holdMs = holdMs }
        do {
            let response = try await service.triggerGameAction(request: ClientRequest(message: message, metadata: metadata))
            return TriggerResult(outcome: TriggerOutcome(response.status), message: response.message)
        } catch {
            throw TelemetryError(error)
        }
    }

    public func close() async {
        streams.cancelAll()
        client.beginGracefulShutdown()
        await connectionTask.value
    }
}

extension TriggerOutcome {
    init(_ status: Sc_Game_Telemetry_V1_TriggerGameActionStatus) {
        switch status {
        case .ok: self = .ok
        case .unknownAction: self = .unknownAction
        case .mapInactive: self = .mapInactive
        case .rateLimited: self = .rateLimited
        case .failed: self = .failed
        case .holdNotAllowed: self = .holdNotAllowed
        case .filtered: self = .filtered
        default: self = .unspecified
        }
    }
}
