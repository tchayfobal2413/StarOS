// Stylized Anvil Asgard built from simple shapes, with the parts that show telemetry:
// shield quadrants, rear ramp, landing gear, engine glow, weapon tips and lights.
//
// It is an original, simplified shape, not a copy of the game's model (game assets are not licensed
// for reuse). To use your own model later, load a .usdz into `hullNode` and keep the indicator nodes.
//
// Axes: 1 unit = 1 m, nose toward +Z, up = +Y, right wing = +X.

import SceneKit
import simd
import UIKit
import StarTelemetry

@MainActor
final class AsgardModel {
    let root = SCNNode()

    private let hullNode = SCNNode()
    private let hullMaterial = SCNMaterial()
    private let rampHinge = SCNNode()
    private let rampMaterial = SCNMaterial()
    private var gearNodes: [SCNNode] = []
    private var engineGlows: [SCNMaterial] = []
    private var weaponTips: [SCNMaterial] = []
    private var shieldNodes: [ShieldQuadrant: SCNNode] = [:]
    private var shieldMaterials: [ShieldQuadrant: SCNMaterial] = [:]
    private let lightsNode = SCNNode()
    private var beaconMaterials: [SCNMaterial] = []

    // Last applied state, so animations only run on changes (frames come ~20 times a second).
    private var rampOpen: Bool?
    private var gearOut: Bool?

    init() {
        buildHull()
        buildRamp()
        buildGear()
        buildShields()
        buildLights()
        root.addChildNode(hullNode)
    }

    // MARK: - Update from telemetry

    func update(with vehicle: VehicleSnapshot?) {
        guard let vehicle else {
            setShieldsVisible(false)
            return
        }
        let power = vehicle.power
        let shipOn = power?.powerplants ?? true

        // Hull tint: turns red as health drops.
        let health = vehicle.health ?? 1
        let damage = CGFloat(max(0, 0.6 - health) * 1.2)
        hullMaterial.emission.contents = UIColor(red: damage, green: damage * 0.1, blue: damage * 0.05, alpha: 1)

        // Shields: one quadrant per face, colored by health; hidden when off.
        let shieldsOn = shipOn && (power?.shields ?? true)
        if let shields = vehicle.shields, shieldsOn {
            setShieldsVisible(true)
            for quadrant in ShieldQuadrant.allCases {
                let value = shields.value(for: quadrant)
                shieldMaterials[quadrant]?.emission.contents = Palette.health(value)
                shieldNodes[quadrant]?.opacity = CGFloat(0.15 + 0.55 * value)
            }
        } else {
            setShieldsVisible(false)
        }

        // Engines and weapons glow when powered.
        let enginesOn = shipOn && (power?.engines ?? false)
        engineGlows.forEach { $0.emission.contents = enginesOn ? Palette.engine : UIColor.black }
        let weaponsOn = shipOn && (power?.weapons ?? false)
        weaponTips.forEach { $0.emission.contents = weaponsOn ? Palette.weapon : UIColor.darkGray }

        // Rear ramp follows the door state; its edge shows the lock.
        if let isOpen = vehicle.doors?.isOpen, isOpen != rampOpen {
            rampOpen = isOpen
            rampHinge.removeAllActions()
            let action = SCNAction.rotateTo(x: isOpen ? -1.75 : 0, y: 0, z: 0, duration: 1.2, usesShortestUnitArc: true)
            action.timingMode = .easeInEaseOut
            rampHinge.runAction(action)
        }
        let locked = vehicle.doors?.isLocked
        rampMaterial.emission.contents = switch locked {
        case true?: Palette.locked
        case false?: Palette.unlocked
        case nil: UIColor.black
        }

        // Landing gear.
        let out = vehicle.gear.isOutOrDeploying
        if out != gearOut {
            gearOut = out
            for leg in gearNodes {
                leg.removeAllActions()
                leg.runAction(.group([
                    .fadeOpacity(to: out ? 1 : 0, duration: 0.8),
                    .scale(to: out ? 1 : 0.2, duration: 0.8),
                ]))
            }
        }

        // External lights.
        lightsNode.isHidden = !vehicle.lightsOn
        beaconMaterials.forEach { $0.emission.contents = vehicle.lightsOn ? Palette.beacon : UIColor.black }
    }

    private func setShieldsVisible(_ visible: Bool) {
        shieldNodes.values.forEach { $0.isHidden = !visible }
    }

    // MARK: - Construction

    private func buildHull() {
        hullMaterial.diffuse.contents = UIColor(white: 0.55, alpha: 1)
        hullMaterial.metalness.contents = 0.6
        hullMaterial.roughness.contents = 0.45
        hullMaterial.lightingModel = .physicallyBased

        let dark = SCNMaterial()
        dark.diffuse.contents = UIColor(white: 0.25, alpha: 1)
        dark.lightingModel = .physicallyBased
        dark.metalness.contents = 0.8
        dark.roughness.contents = 0.5

        let glass = SCNMaterial()
        glass.diffuse.contents = UIColor(red: 0.1, green: 0.25, blue: 0.35, alpha: 1)
        glass.emission.contents = UIColor(red: 0.05, green: 0.2, blue: 0.3, alpha: 1)
        glass.lightingModel = .physicallyBased
        glass.metalness.contents = 0.1
        glass.roughness.contents = 0.05

        // Main fuselage (troop bay) and cockpit section.
        add(box(7, 5, 22, chamfer: 0.8, hullMaterial), at: SCNVector3(0, 0, -1))
        add(box(5.4, 3.8, 7, chamfer: 1.2, hullMaterial), at: SCNVector3(0, 0.4, 12))
        add(box(4.2, 2.4, 3, chamfer: 1, hullMaterial), at: SCNVector3(0, 0, 16.5))
        let canopy = add(box(4, 0.4, 4.5, chamfer: 0.2, glass), at: SCNVector3(0, 2.3, 12.8))
        canopy.eulerAngles.x = 0.32
        // Dorsal spine.
        add(box(2.4, 1.2, 16, chamfer: 0.5, dark), at: SCNVector3(0, 3, -2))

        // Wings, swept slightly back, with nacelles at the tips.
        for side: Float in [-1, 1] {
            let wing = add(box(10, 0.8, 7, chamfer: 0.3, hullMaterial), at: SCNVector3(side * 8, -0.6, -3))
            wing.eulerAngles.y = side * 0.18
            let nacelle = add(cylinder(radius: 1.5, height: 8, dark), at: SCNVector3(side * 13, -0.6, -4))
            nacelle.eulerAngles.x = .pi / 2
            addGlow(at: SCNVector3(side * 13, -0.6, -8.1), radius: 1.2)
            // Wing-tip weapon.
            let gun = add(cylinder(radius: 0.25, height: 3, dark), at: SCNVector3(side * 13, -0.6, 1.3))
            gun.eulerAngles.x = .pi / 2
            addWeaponTip(at: SCNVector3(side * 13, -0.6, 2.9))
            // Chin weapon.
            let chin = add(cylinder(radius: 0.22, height: 2.2, dark), at: SCNVector3(side * 1.6, -1.5, 17.5))
            chin.eulerAngles.x = .pi / 2
            addWeaponTip(at: SCNVector3(side * 1.6, -1.5, 18.7))
            // Main engines at the back of the fuselage.
            let engine = add(cylinder(radius: 1.1, height: 2.5, dark), at: SCNVector3(side * 2.4, 1.6, -12.8))
            engine.eulerAngles.x = .pi / 2
            addGlow(at: SCNVector3(side * 2.4, 1.6, -14.1), radius: 0.9)
        }
    }

    private func buildRamp() {
        // Hinge at the bottom of the rear opening; closed = vertical wall, open = lowered to the back.
        rampHinge.position = SCNVector3(0, -2.5, -12.1)
        rampMaterial.diffuse.contents = UIColor(white: 0.45, alpha: 1)
        rampMaterial.lightingModel = .physicallyBased
        rampMaterial.metalness.contents = 0.5
        let plate = SCNNode(geometry: box(5.2, 4.6, 0.35, chamfer: 0.1, rampMaterial))
        plate.position = SCNVector3(0, 2.3, 0)
        rampHinge.addChildNode(plate)
        hullNode.addChildNode(rampHinge)
    }

    private func buildGear() {
        let material = SCNMaterial()
        material.diffuse.contents = UIColor(white: 0.3, alpha: 1)
        let positions = [
            SCNVector3(-2.6, -3.7, 8), SCNVector3(2.6, -3.7, 8),
            SCNVector3(-2.6, -3.7, -8), SCNVector3(2.6, -3.7, -8),
        ]
        for position in positions {
            let leg = SCNNode(geometry: cylinder(radius: 0.3, height: 2.4, material))
            let foot = SCNNode(geometry: box(1.4, 0.3, 1.8, chamfer: 0.1, material))
            foot.position = SCNVector3(0, -1.2, 0)
            leg.addChildNode(foot)
            leg.position = position
            leg.opacity = 0
            leg.scale = SCNVector3(0.2, 0.2, 0.2)
            hullNode.addChildNode(leg)
            gearNodes.append(leg)
        }
    }

    private func buildShields() {
        let radii = SIMD3<Float>(17, 7.5, 21)
        let ranges: [(ShieldQuadrant, Float, Float)] = [
            (.front, -.pi / 4, .pi / 4),
            (.right, .pi / 4, 3 * .pi / 4),
            (.back, 3 * .pi / 4, 5 * .pi / 4),
            (.left, 5 * .pi / 4, 7 * .pi / 4),
        ]
        for (quadrant, from, to) in ranges {
            let material = SCNMaterial()
            material.lightingModel = .constant
            material.diffuse.contents = UIColor.black
            material.emission.contents = Palette.health(1)
            material.isDoubleSided = true
            material.blendMode = .add
            material.writesToDepthBuffer = false
            let geometry = Self.ellipsoidPatch(radii: radii, azimuthFrom: from + 0.02, to: to - 0.02)
            geometry.materials = [material]
            let node = SCNNode(geometry: geometry)
            node.position = SCNVector3(0, 0.3, 0)
            node.renderingOrder = 10
            root.addChildNode(node)
            shieldNodes[quadrant] = node
            shieldMaterials[quadrant] = material
        }
    }

    private func buildLights() {
        let spot = SCNLight()
        spot.type = .spot
        spot.intensity = 2500
        spot.spotInnerAngle = 25
        spot.spotOuterAngle = 55
        spot.color = UIColor(white: 1, alpha: 1)
        let spotNode = SCNNode()
        spotNode.light = spot
        spotNode.position = SCNVector3(0, -1.2, 18)
        spotNode.look(at: SCNVector3(0, -6, 40))
        lightsNode.addChildNode(spotNode)
        lightsNode.isHidden = true
        hullNode.addChildNode(lightsNode)

        for position in [SCNVector3(-18, -0.6, -3), SCNVector3(18, -0.6, -3), SCNVector3(0, 3.7, -9)] {
            let material = SCNMaterial()
            material.lightingModel = .constant
            material.diffuse.contents = UIColor.darkGray
            material.emission.contents = UIColor.black
            let bulb = SCNNode(geometry: SCNSphere(radius: 0.35))
            bulb.geometry?.materials = [material]
            bulb.position = position
            hullNode.addChildNode(bulb)
            beaconMaterials.append(material)
        }
    }

    // MARK: - Helpers

    @discardableResult
    private func add(_ geometry: SCNGeometry, at position: SCNVector3) -> SCNNode {
        let node = SCNNode(geometry: geometry)
        node.position = position
        hullNode.addChildNode(node)
        return node
    }

    private func addGlow(at position: SCNVector3, radius: CGFloat) {
        let material = SCNMaterial()
        material.lightingModel = .constant
        material.diffuse.contents = UIColor.black
        material.emission.contents = UIColor.black
        engineGlows.append(material)
        let node = add(cylinder(radius: radius, height: 0.25, material), at: position)
        node.eulerAngles.x = .pi / 2
    }

    private func addWeaponTip(at position: SCNVector3) {
        let material = SCNMaterial()
        material.lightingModel = .constant
        material.diffuse.contents = UIColor.black
        material.emission.contents = UIColor.darkGray
        weaponTips.append(material)
        let tip = SCNNode(geometry: SCNSphere(radius: 0.35))
        tip.geometry?.materials = [material]
        tip.position = position
        hullNode.addChildNode(tip)
    }

    private func box(_ w: CGFloat, _ h: CGFloat, _ l: CGFloat, chamfer: CGFloat, _ material: SCNMaterial) -> SCNBox {
        let box = SCNBox(width: w, height: h, length: l, chamferRadius: chamfer)
        box.materials = [material]
        return box
    }

    private func cylinder(radius: CGFloat, height: CGFloat, _ material: SCNMaterial) -> SCNCylinder {
        let cylinder = SCNCylinder(radius: radius, height: height)
        cylinder.materials = [material]
        return cylinder
    }

    /// Part of an ellipsoid between two azimuths (0 = +Z/front, π/2 = +X/right), pole to pole.
    static func ellipsoidPatch(radii: SIMD3<Float>, azimuthFrom a0: Float, to a1: Float,
                               segments: Int = 24, rings: Int = 18) -> SCNGeometry {
        var vertices: [SCNVector3] = []
        var normals: [SCNVector3] = []
        var indices: [Int32] = []
        for ring in 0...rings {
            let phi = Float.pi * Float(ring) / Float(rings)
            for segment in 0...segments {
                let theta = a0 + (a1 - a0) * Float(segment) / Float(segments)
                let unit = SIMD3<Float>(sin(phi) * sin(theta), cos(phi), sin(phi) * cos(theta))
                let point = unit * radii
                let normal = simd_normalize(unit / radii)
                vertices.append(SCNVector3(point.x, point.y, point.z))
                normals.append(SCNVector3(normal.x, normal.y, normal.z))
            }
        }
        let stride = Int32(segments + 1)
        for ring in 0..<Int32(rings) {
            for segment in 0..<Int32(segments) {
                let i = ring * stride + segment
                let j = i + stride
                indices += [i, j, i + 1, i + 1, j, j + 1]
            }
        }
        return SCNGeometry(
            sources: [SCNGeometrySource(vertices: vertices), SCNGeometrySource(normals: normals)],
            elements: [SCNGeometryElement(indices: indices, primitiveType: .triangles)]
        )
    }
}

enum Palette {
    static let engine = UIColor(red: 0.35, green: 0.7, blue: 1, alpha: 1)
    static let weapon = UIColor(red: 1, green: 0.45, blue: 0.1, alpha: 1)
    static let locked = UIColor(red: 0.9, green: 0.15, blue: 0.1, alpha: 1)
    static let unlocked = UIColor(red: 0.2, green: 0.85, blue: 0.4, alpha: 1)
    static let beacon = UIColor(red: 1, green: 0.95, blue: 0.8, alpha: 1)

    /// Green (full) → yellow → red (empty).
    static func health(_ value: Double) -> UIColor {
        let v = CGFloat(min(1, max(0, value)))
        return v > 0.5
            ? UIColor(red: (1 - v) * 2 * 0.9, green: 0.8, blue: 0.3 * v, alpha: 1)
            : UIColor(red: 0.9, green: v * 2 * 0.8, blue: 0.05, alpha: 1)
    }
}
