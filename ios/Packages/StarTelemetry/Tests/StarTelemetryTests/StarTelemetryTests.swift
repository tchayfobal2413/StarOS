import Foundation
import Testing
@testable import StarTelemetry
import StarTelemetryProto

@Suite("Mapping from protobuf frames")
struct MappingTests {
    @Test func mapsAFullVehicleFrame() {
        var frame = Sc_Game_Telemetry_V1_TelemetryStreamResponse()
        frame.header.sequence = 42
        frame.game.state = .inGame
        var vehicle = Sc_Game_Telemetry_V1_VehicleState()
        vehicle.name = "Anvil Asgard"
        vehicle.className = "ANVL_Asgard"
        vehicle.health = 0.5
        vehicle.shields.level = 0.75
        vehicle.shields.faces = [1, 0.5, 0.25, 0]
        vehicle.power.powerplants = true
        vehicle.power.weapons = true
        vehicle.power.shieldGenerators = true
        vehicle.power.shieldEmitters = false
        vehicle.doors.openState = .opened
        vehicle.doors.lockState = .unlocked
        vehicle.masterMode.mode = .scm
        vehicle.masterMode.spooled = false
        vehicle.flight.state.gear = .deploying
        vehicle.flight.instruments.speed = 120
        vehicle.annunciators.misl = .majorFlashing
        frame.vehicle.state = vehicle
        frame.actor.state.seatName = "Pilot"

        let s = ShipSnapshot(frame: frame)
        #expect(s.sequence == 42)
        #expect(s.gameState == .inGame)
        #expect(s.seatName == "Pilot")
        let v = try! #require(s.vehicle)
        #expect(v.isAsgard)
        #expect(v.health == 0.5)
        #expect(v.shields?.faces == [1, 0.5, 0.25, 0])
        #expect(v.power?.weapons == true)
        #expect(v.power?.shields == false, "shields need generators and emitters")
        #expect(v.doors == DoorSnapshot(isOpen: true, isLocked: false))
        #expect(v.masterMode == .scm)
        #expect(v.masterModeSpooled == false)
        #expect(v.gear == .deploying)
        #expect(v.speed == 120)
        #expect(v.annunciators[.misl] == AnnunciatorLight(level: .major, flashing: true))
    }

    @Test func optionalFieldsStayNil() {
        var frame = Sc_Game_Telemetry_V1_TelemetryStreamResponse()
        frame.vehicle.state.className = "RSI_Aurora_MR"
        let v = try! #require(ShipSnapshot(frame: frame).vehicle)
        #expect(v.name == "RSI_Aurora_MR", "falls back to class name")
        #expect(v.health == nil)
        #expect(v.shields == nil)
        #expect(v.power == nil)
        #expect(v.doors == nil)
        #expect(v.quantumFuel == nil)
        #expect(v.gear == .unknown)
    }

    @Test func noVehicleWhenOnFoot() {
        var frame = Sc_Game_Telemetry_V1_TelemetryStreamResponse()
        frame.game.state = .inGame
        #expect(ShipSnapshot(frame: frame).vehicle == nil)
    }
}

@Suite("Flight, pilot and contract")
struct FlightTests {
    @Test func mapsInstrumentsAssistsAndQuantum() {
        var frame = Sc_Game_Telemetry_V1_TelemetryStreamResponse()
        var i = Sc_Game_Telemetry_V1_VehicleFlightInstruments()
        i.speed = 210
        i.altitude = 1500
        i.heading = 90
        i.gMeter.current = 2.5
        i.gMeter.max = 4
        i.boost.reserves = 0.4
        i.boost.critical = true
        frame.vehicle.state.flight.instruments = i
        frame.vehicle.state.flight.settings.ifcsCoupled.enabled = true
        frame.vehicle.state.flight.settings.ifcsCoupled.active = false
        frame.vehicle.state.quantumTravel.state = .traveling
        frame.vehicle.state.quantumTravel.destination.displayName = "ArcCorp"
        frame.vehicle.state.quantumTravel.etaSeconds = 12
        frame.vehicle.state.quantumTravel.remainingDistanceM = 3e9

        let v = try! #require(ShipSnapshot(frame: frame).vehicle)
        #expect(v.speed == 210)
        #expect(v.instruments.altitude == 1500)
        #expect(v.instruments.gForce == 2.5)
        #expect(v.instruments.gPeak == 4)
        #expect(abs(v.instruments.boostReserves - 0.4) < 1e-6)
        #expect(v.instruments.boostCritical)
        #expect(v.assists?.coupled == AssistState(available: true, active: false))
        #expect(v.quantum?.state == .traveling)
        #expect(v.quantum?.destination == "ArcCorp")
        #expect(v.quantum?.etaSeconds == 12)
        #expect(v.quantum?.remainingDistance == 3e9)
        #expect(v.quantum?.isBusy == true)
    }

    @Test func noAltitudeInSpace() {
        var frame = Sc_Game_Telemetry_V1_TelemetryStreamResponse()
        frame.vehicle.state.flight.instruments.speed = 1
        let v = try! #require(ShipSnapshot(frame: frame).vehicle)
        #expect(v.instruments.altitude == nil)
        #expect(v.instruments.gForce == nil)
        #expect(v.quantum == nil)
    }

    @Test func mapsPilot() {
        var frame = Sc_Game_Telemetry_V1_TelemetryStreamResponse()
        frame.actor.vitals.health.current = 50
        frame.actor.vitals.health.max = 100
        frame.actor.vitals.heartRate = 90
        frame.actor.state.crimeStat = 2
        frame.actor.state.uecBalance = 1000
        var place = Sc_Game_Telemetry_V1_LocationName()
        place.id = "Stanton"
        place.displayName = "Stanton"
        var hidden = Sc_Game_Telemetry_V1_LocationName()
        hidden.id = "stanton1"
        frame.actor.state.location.hierarchy = [place, hidden]
        frame.actor.state.location.jurisdiction.displayName = "UEE"
        frame.actor.state.location.armisticeZone = true

        let p = try! #require(ShipSnapshot(frame: frame).pilot)
        #expect(p.health?.ratio == 0.5)
        #expect(p.oxygen == nil)
        #expect(p.heartRate == 90)
        #expect(p.crimeStat == 2)
        #expect(p.uec == 1000)
        #expect(p.location == ["Stanton", "stanton1"], "falls back to id")
        #expect(p.jurisdiction == "UEE")
        #expect(p.armisticeZone)
    }

    @Test func decoderKeepsContractBetweenRevisions() {
        var decoder = FrameDecoder()
        var withDetails = Sc_Game_Telemetry_V1_TelemetryStreamResponse()
        withDetails.actor.state.trackedContract.revision = 1
        withDetails.actor.state.trackedContract.details.title = "Livraison"
        withDetails.actor.state.trackedContract.details.objectivesCompleted = 1
        withDetails.actor.state.trackedContract.details.objectivesTotal = 4
        withDetails.actor.state.trackedContract.details.currentObjective.text = "Aller à Area18"
        withDetails.actor.state.trackedContract.details.endsAtUnixMs = 1_000_000

        let first = decoder.decode(withDetails).contract
        #expect(first?.title == "Livraison")
        #expect(first?.objective == "Aller à Area18")
        #expect(first?.progress == 0.25)
        #expect(first?.endsAt == Date(timeIntervalSince1970: 1000))

        var revisionOnly = Sc_Game_Telemetry_V1_TelemetryStreamResponse()
        revisionOnly.actor.state.trackedContract.revision = 1
        #expect(decoder.decode(revisionOnly).contract == first, "kept from the earlier frame")
        #expect(ShipSnapshot(frame: revisionOnly).contract == nil, "a lone frame has no details")

        var untracked = Sc_Game_Telemetry_V1_TelemetryStreamResponse()
        untracked.actor.state.crimeStat = 0
        untracked.actor.vitals.heartRate = 70
        #expect(decoder.decode(untracked).contract == nil, "player stopped tracking")
        #expect(decoder.decode(revisionOnly).contract == nil, "no details since")
    }

    @Test func mockFliesAndJumps() async throws {
        let mock = MockTelemetrySource(interval: .zero)
        _ = try await mock.trigger(.retractGear)
        var sawFlight = false
        var sawJump = false
        var frames = 0
        for try await s in mock.snapshots() {
            frames += 1
            if (s.vehicle?.speed ?? 0) > 100 { sawFlight = true }
            if s.vehicle?.quantum?.state == .traveling { sawJump = true }
            if (sawFlight && sawJump) || frames > 2000 { break }
        }
        await mock.close()
        #expect(sawFlight)
        #expect(sawJump)
    }
}

@Suite("Shields and actions")
struct LogicTests {
    @Test func shieldQuadrantsForEachLayout() {
        #expect(ShieldSnapshot(level: 0.3, faces: []).value(for: .left) == 0.3)
        #expect(ShieldSnapshot(level: 0, faces: [0.8]).value(for: .back) == 0.8)
        let two = ShieldSnapshot(level: 0, faces: [0.9, 0.1])
        #expect(two.value(for: .front) == 0.9)
        #expect(two.value(for: .left) == 0.9)
        #expect(two.value(for: .back) == 0.1)
        let four = ShieldSnapshot(level: 0, faces: [0.1, 0.2, 0.3, 0.4])
        #expect(ShieldQuadrant.allCases.map(four.value(for:)) == [0.1, 0.2, 0.3, 0.4])
    }

    @Test func prefersExplicitActionThenToggle() {
        let all: Set = [GameAction.weaponsOn.name, GameAction.weaponsOff.name, GameAction.weaponsToggle.name]
        #expect(resolveAction(wantOn: false, on: .weaponsOn, off: .weaponsOff, toggle: .weaponsToggle, available: all) == .weaponsOff)
        let toggleOnly: Set = [GameAction.weaponsToggle.name]
        #expect(resolveAction(wantOn: true, on: .weaponsOn, off: .weaponsOff, toggle: .weaponsToggle, available: toggleOnly) == .weaponsToggle)
        #expect(resolveAction(wantOn: true, on: .weaponsOn, off: .weaponsOff, toggle: nil, available: []) == nil)
    }

    @Test func mockAppliesActions() async throws {
        let mock = MockTelemetrySource()
        #expect(try await mock.trigger(.shieldsOff).outcome == .ok)
        #expect(await mock.vehicle.power?.shields == false)
        _ = try await mock.trigger(.openAllDoors)
        #expect(await mock.vehicle.doors?.isOpen == true)
        _ = try await mock.trigger(.masterModeSCM)
        #expect(await mock.vehicle.masterMode == .scm)
        #expect(try await mock.trigger(GameAction("v_self_destruct")).outcome == .unknownAction)
    }

    @Test func mockStreamsFrames() async throws {
        let mock = MockTelemetrySource(interval: .milliseconds(1))
        var count = 0
        for try await s in mock.snapshots() {
            #expect(s.vehicle?.isAsgard == true)
            count += 1
            if count == 3 { break }
        }
        #expect(count == 3)
    }
}

@Suite("Formatting")
struct FormatTests {
    /// French formatting uses non-breaking spaces and a decimal comma: compare without spaces.
    private func plain(_ s: String) -> String {
        s.replacingOccurrences(of: "\u{202F}", with: "").replacingOccurrences(of: "\u{00A0}", with: "")
            .replacingOccurrences(of: " ", with: "")
    }

    @Test func speeds() {
        #expect(plain(FlightFormat.speed(212.4)) == "212m/s")
        #expect(plain(FlightFormat.speed(45_000)) == "45,0km/s")
        #expect(plain(FlightFormat.speed(0.2 * FlightFormat.speedOfLight)) == "0,20c")
    }

    @Test func distances() {
        #expect(plain(FlightFormat.distance(850)) == "850m")
        #expect(plain(FlightFormat.distance(25_000)) == "25,0km")
        #expect(plain(FlightFormat.distance(3.2e6)) == "3,2Mm")
        #expect(plain(FlightFormat.distance(1.4e10)) == "14,00Gm")
    }

    @Test func durationsAndHeadings() {
        #expect(FlightFormat.duration(42) == "0:42")
        #expect(FlightFormat.duration(247) == "4:07")
        #expect(FlightFormat.duration(3909) == "1:05:09")
        #expect(FlightFormat.duration(-5) == "0:00")
        #expect(FlightFormat.heading(312) == "312° NO")
        #expect(FlightFormat.heading(359.8) == "0° N")
        #expect(FlightFormat.heading(-90) == "270° O")
        #expect(plain(FlightFormat.verticalSpeed(-3.2)) == "−3m/s")
    }
}
