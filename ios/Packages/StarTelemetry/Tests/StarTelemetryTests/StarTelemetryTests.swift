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
