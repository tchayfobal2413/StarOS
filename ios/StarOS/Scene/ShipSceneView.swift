// SwiftUI wrapper of the SceneKit view showing the ship. Drag to orbit, pinch to zoom.
//
// SceneKit is still supported but Apple now points new 3D work to RealityKit; moving to a
// RealityView later only means rewriting this file and AsgardModel.

import SceneKit
import SwiftUI
import StarTelemetry

struct ShipSceneView: UIViewRepresentable {
    let vehicle: VehicleSnapshot?

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> SCNView {
        let view = SCNView()
        view.scene = context.coordinator.scene
        view.pointOfView = context.coordinator.cameraNode
        view.allowsCameraControl = true
        view.defaultCameraController.interactionMode = .orbitTurntable
        view.defaultCameraController.target = SCNVector3(0, 0, 0)
        view.autoenablesDefaultLighting = false
        view.antialiasingMode = .multisampling4X
        view.backgroundColor = .clear
        view.rendersContinuously = false
        return view
    }

    func updateUIView(_ view: SCNView, context: Context) {
        context.coordinator.model.update(with: vehicle)
    }

    @MainActor
    final class Coordinator {
        let scene = SCNScene()
        let model = AsgardModel()
        let cameraNode = SCNNode()

        init() {
            scene.rootNode.addChildNode(model.root)

            let camera = SCNCamera()
            camera.fieldOfView = 45
            camera.zFar = 500
            camera.wantsHDR = true
            camera.bloomIntensity = 1.2
            camera.bloomThreshold = 0.6
            cameraNode.camera = camera
            cameraNode.position = SCNVector3(34, 20, 40)
            cameraNode.look(at: SCNVector3(0, 0, 0))
            scene.rootNode.addChildNode(cameraNode)

            let key = SCNNode()
            key.light = SCNLight()
            key.light?.type = .directional
            key.light?.intensity = 1200
            key.eulerAngles = SCNVector3(-0.9, 0.6, 0)
            scene.rootNode.addChildNode(key)

            let ambient = SCNNode()
            ambient.light = SCNLight()
            ambient.light?.type = .ambient
            ambient.light?.intensity = 350
            ambient.light?.color = UIColor(red: 0.6, green: 0.7, blue: 0.9, alpha: 1)
            scene.rootNode.addChildNode(ambient)

            // Reflections for the metallic hull.
            scene.lightingEnvironment.contents = UIColor(white: 0.35, alpha: 1)
            scene.lightingEnvironment.intensity = 1
        }
    }
}
