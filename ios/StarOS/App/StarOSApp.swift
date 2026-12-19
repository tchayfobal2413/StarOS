// StarOS: iPad companion for Star Citizen, using the game's local telemetry API.
// Unofficial and independent: not affiliated with, endorsed or supported by Cloud Imperium Games.

import SwiftUI

@main
struct StarOSApp: App {
    @State private var store = ShipStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
                .preferredColorScheme(.dark)
        }
    }
}

struct RootView: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        if store.phase == .disconnected {
            ConnectionView()
        } else {
            DashboardView()
        }
    }
}
