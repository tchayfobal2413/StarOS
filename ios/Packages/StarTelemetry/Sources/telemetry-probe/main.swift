// telemetry-probe: tests the connection to the game from a Mac (or any computer with Swift),
// before trying the iPad app.
//
//   swift run telemetry-probe --host 192.168.1.20 stream 5
//   swift run telemetry-probe --host 192.168.1.20 actions
//   swift run telemetry-probe --host 192.168.1.20 trigger v_lights
//   swift run telemetry-probe --mock stream 3
//
// The passphrase is read from the SC_TELEMETRY_PASSPHRASE environment variable,
// or asked for on the terminal (it is never printed).

import Foundation
import StarTelemetry

/// Prints a line without buffering, so output shows at once even through a pipe.
func say(_ line: String) {
    FileHandle.standardOutput.write(Data((line + "\n").utf8))
}

func usage() -> Never {
    print("""
    Usage: telemetry-probe [--host HOST] [--port PORT] [--mock] <command>
      stream [N]        print N frames (default 5)
      actions           list the actions the game accepts
      trigger ACTION    send one action, e.g. v_lights
    Passphrase: SC_TELEMETRY_PASSPHRASE, or typed at the prompt.
    """)
    exit(2)
}

var args = Array(CommandLine.arguments.dropFirst())
var host = "127.0.0.1"
var port = ConnectionSettings.defaultPort
var useMock = false

@MainActor func nextValue() -> String {
    if args.isEmpty { usage() }
    return args.removeFirst()
}

while let first = args.first, first.hasPrefix("--") {
    args.removeFirst()
    switch first {
    case "--host": host = nextValue()
    case "--port":
        guard let value = Int(nextValue()) else { usage() }
        port = value
    case "--mock": useMock = true
    default: usage()
    }
}
guard let command = args.first else { usage() }

func readPassphrase() -> String {
    if let env = ProcessInfo.processInfo.environment["SC_TELEMETRY_PASSPHRASE"], !env.isEmpty { return env }
    guard let typed = getpass("Game Telemetry Passphrase: ") else { return "" }
    return String(cString: typed)
}

func describe(_ s: ShipSnapshot) -> String {
    guard let v = s.vehicle else {
        return "#\(s.sequence) game=\(s.gameState.rawValue) (pas dans un véhicule)"
    }
    let shields = v.shields.map { "boucliers=\(Int($0.level * 100))% faces=\($0.faces.map { Int($0 * 100) })" } ?? "boucliers=n/a"
    let power = v.power.map { "énergie[vaisseau=\($0.powerplants) armes=\($0.weapons) boucliers=\($0.shields) moteurs=\($0.engines)]" } ?? ""
    let doors = v.doors.map { "portes[ouvertes=\($0.isOpen.map(String.init) ?? "?") verrouillées=\($0.isLocked.map(String.init) ?? "?")]" } ?? ""
    return "#\(s.sequence) \(v.name) coque=\(v.health.map { "\(Int($0 * 100))%" } ?? "n/a") \(shields) \(power) \(doors) mode=\(v.masterMode.label) train=\(v.gear.rawValue)"
}

let source: any TelemetrySource
if useMock {
    source = MockTelemetrySource()
} else {
    source = try GameTelemetryClient(settings: ConnectionSettings(host: host, port: port, passphrase: readPassphrase()))
}

do {
    switch command {
    case "stream":
        let count = args.count > 1 ? Int(args[1]) ?? 5 : 5
        var seen = 0
        for try await snapshot in source.snapshots() {
            say(describe(snapshot))
            seen += 1
            if seen >= count { break }
        }
    case "actions":
        let actions = try await source.availableActions()
        if actions.isEmpty { say("Aucune action : active « Game Telemetry Actions » dans le jeu.") }
        for a in actions.sorted(by: { ($0.category, $0.name) < ($1.category, $1.name) }) {
            say("\(a.category)\t\(a.name)\(a.holdable ? "\t(maintenable)" : "")")
        }
    case "trigger":
        guard args.count > 1 else { usage() }
        let result = try await source.trigger(GameAction(args[1]))
        say("\(result.outcome.rawValue): \(result.outcome.explanation) \(result.message)")
    default:
        usage()
    }
} catch {
    say("Erreur : \((error as? LocalizedError)?.errorDescription ?? String(describing: error))")
    await source.close()
    exit(1)
}
await source.close()
