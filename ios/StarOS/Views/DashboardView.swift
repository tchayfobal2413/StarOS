// Main screen: the ship in 3D on the left, status and controls on the right.

import SwiftUI
import StarTelemetry

struct DashboardView: View {
    @Environment(ShipStore.self) private var store
    @State private var tab: SideTab = .ship

    enum SideTab: String, CaseIterable, Identifiable {
        case ship, flight, pilot
        var id: String { rawValue }
        var label: String {
            switch self {
            case .ship: "Vaisseau"
            case .flight: "Vol"
            case .pilot: "Pilote"
            }
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            TopBar()
            if case .failed(let message, let retrying) = store.phase {
                StatusBanner(message: message, retrying: retrying)
            }
            HStack(spacing: 0) {
                ShipViewport()
                VStack(spacing: 0) {
                    Picker("Panneau", selection: $tab) {
                        ForEach(SideTab.allCases) { Text($0.label).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .padding([.horizontal, .top])
                    ScrollView {
                        VStack(spacing: 16) {
                            switch tab {
                            case .ship:
                                StatusCard()
                                PowerPanel()
                                ControlsPanel()
                                if store.availableActions.isEmpty && store.phase == .live {
                                    Text("Aucune action disponible : active « Game Telemetry Actions » dans le jeu pour utiliser les boutons.")
                                        .font(.footnote)
                                        .foregroundStyle(.orange)
                                }
                            case .flight:
                                QuantumPanel()
                                FlightPanel()
                                AssistsPanel()
                            case .pilot:
                                ContractPanel()
                                PilotPanel()
                                LocationPanel()
                            }
                        }
                        .padding()
                    }
                }
                .frame(width: 360)
                .background(.ultraThinMaterial)
            }
        }
        .background(
            LinearGradient(colors: [Color(red: 0.02, green: 0.04, blue: 0.08), Color(red: 0.05, green: 0.09, blue: 0.15)],
                           startPoint: .top, endPoint: .bottom)
            .ignoresSafeArea()
        )
        .overlay(alignment: .bottom) { FeedbackToast() }
    }
}

// MARK: - Top bar and banners

private struct TopBar: View {
    @Environment(ShipStore.self) private var store

    private var subtitle: String {
        if let location = store.snapshot?.pilot?.location, !location.isEmpty {
            return location.joined(separator: " › ")
        }
        return store.vehicle?.manufacturer ?? store.snapshot?.seatName ?? "En attente de la télémétrie"
    }

    var body: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(store.vehicle?.name ?? "Aucun vaisseau")
                    .font(.title2.bold())
                Text(subtitle)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            ConnectionPill(phase: store.phase)
            Button("Déconnecter", systemImage: "xmark.circle") { store.disconnect() }
                .labelStyle(.iconOnly)
                .font(.title2)
        }
        .padding(.horizontal)
        .padding(.vertical, 10)
    }
}

private struct ConnectionPill: View {
    let phase: ShipStore.Phase

    var body: some View {
        let (text, color): (String, Color) = switch phase {
        case .live: ("En direct", .green)
        case .demo: ("Démo", .purple)
        case .connecting: ("Connexion…", .yellow)
        case .failed(_, let retrying): (retrying ? "Reconnexion…" : "Erreur", .red)
        case .disconnected: ("Déconnecté", .gray)
        }
        Label(text, systemImage: "circle.fill")
            .font(.caption.bold())
            .foregroundStyle(color)
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(Capsule().fill(color.opacity(0.15)))
    }
}

private struct StatusBanner: View {
    @Environment(ShipStore.self) private var store
    let message: String
    let retrying: Bool

    var body: some View {
        HStack {
            Image(systemName: "exclamationmark.triangle.fill")
            Text(message).font(.callout)
            Spacer()
            if !retrying {
                Button("Paramètres") { store.disconnect() }
            }
        }
        .padding(10)
        .background(Color.red.opacity(0.2))
    }
}

// MARK: - 3D viewport

private struct ShipViewport: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        ZStack {
            ShipSceneView(vehicle: store.vehicle)
            if store.vehicle == nil {
                VStack(spacing: 8) {
                    Image(systemName: "airplane.departure").font(.largeTitle)
                    Text("Installe-toi aux commandes de ton vaisseau")
                }
                .foregroundStyle(.secondary)
                .padding()
                .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 12))
            } else if store.vehicle?.isAsgard == false {
                Text("Modèle 3D générique (Asgard) : \(store.vehicle?.name ?? "")")
                    .font(.caption)
                    .padding(8)
                    .background(.ultraThinMaterial, in: Capsule())
                    .frame(maxHeight: .infinity, alignment: .top)
                    .padding(.top)
            }
        }
        .overlay(alignment: .bottom) {
            if let vehicle = store.vehicle {
                AnnunciatorStrip(lights: vehicle.annunciators).padding()
            }
        }
        .overlay(alignment: .topLeading) {
            if let shields = store.vehicle?.shields {
                ShieldReadout(shields: shields).padding()
            }
        }
        .overlay(alignment: .topTrailing) {
            if let vehicle = store.vehicle {
                FlightHUD(instruments: vehicle.instruments).padding()
            }
        }
        .overlay(alignment: .top) {
            if let quantum = store.vehicle?.quantum, quantum.isBusy {
                QuantumBanner(quantum: quantum).padding(.top, 60)
            }
        }
    }
}

private struct ShieldReadout: View {
    let shields: ShieldSnapshot

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("BOUCLIERS").font(.caption2.bold()).foregroundStyle(.secondary)
            Grid(horizontalSpacing: 10, verticalSpacing: 2) {
                GridRow {
                    Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                    value(.front)
                    Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                }
                GridRow { value(.left); Image(systemName: "airplane").rotationEffect(.degrees(-90)); value(.right) }
                GridRow {
                    Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                    value(.back)
                    Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                }
            }
        }
        .padding(10)
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 10))
    }

    private func value(_ quadrant: ShieldQuadrant) -> some View {
        let v = shields.value(for: quadrant)
        return Text("\(Int((v * 100).rounded()))%")
            .font(.caption.monospacedDigit().bold())
            .foregroundStyle(Color(uiColor: Palette.health(v)))
    }
}

private struct AnnunciatorStrip: View {
    let lights: [Annunciator: AnnunciatorLight]

    var body: some View {
        HStack(spacing: 6) {
            ForEach(Annunciator.allCases, id: \.self) { item in
                AnnunciatorLamp(name: item.rawValue, light: lights[item])
            }
        }
        .padding(8)
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 10))
    }
}

private struct AnnunciatorLamp: View {
    let name: String
    let light: AnnunciatorLight?
    @State private var blink = false

    var body: some View {
        let color: Color = switch light?.level {
        case .major?: .red
        case .minor?: .orange
        case .nominal?: .green
        default: .gray
        }
        Text(name)
            .font(.system(size: 11, weight: .bold, design: .monospaced))
            .padding(.horizontal, 6)
            .padding(.vertical, 4)
            .foregroundStyle(light?.level == .off || light == nil ? Color.secondary : color)
            .background(RoundedRectangle(cornerRadius: 4).fill(color.opacity(light?.level == .off ? 0.05 : 0.2)))
            .opacity(light?.flashing == true && blink ? 0.3 : 1)
            .onAppear {
                withAnimation(.easeInOut(duration: 0.4).repeatForever()) { blink = true }
            }
    }
}

// MARK: - Side panels

private struct StatusCard: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        Panel(title: "État") {
            let v = store.vehicle
            LevelBar(label: "Coque", value: v?.health)
            LevelBar(label: "Boucliers", value: v?.shields?.level)
            LevelBar(label: "Hydrogène", value: v?.hydrogenFuel)
            LevelBar(label: "Quantum", value: v?.quantumFuel)
            HStack {
                Text("Vitesse").foregroundStyle(.secondary)
                Spacer()
                Text(FlightFormat.speed(v?.speed ?? 0)).monospacedDigit()
            }
            .font(.callout)
        }
    }
}

struct LevelBar: View {
    let label: String
    let value: Double?

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack {
                Text(label).foregroundStyle(.secondary)
                Spacer()
                Text(value.map { "\(Int(($0 * 100).rounded()))%" } ?? "—").monospacedDigit()
            }
            .font(.callout)
            ProgressView(value: min(1, max(0, value ?? 0)))
                .tint(Color(uiColor: Palette.health(value ?? 0)))
        }
    }
}

private struct PowerPanel: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        Panel(title: "Énergie") {
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                ForEach(PowerGroup.allCases) { group in
                    let isOn = store.vehicle?.power.map(group.isOn(in:))
                    SystemButton(title: group.label, systemImage: icon(group), isOn: isOn,
                                 enabled: store.canControl(group) && isOn != nil) {
                        store.setPower(group, on: !(isOn ?? false))
                    }
                }
            }
            if store.isAvailable(.flightReady) {
                Button {
                    store.send(.flightReady)
                } label: {
                    Label("Flight Ready", systemImage: "bolt.circle").frame(maxWidth: .infinity)
                }
                .buttonStyle(.bordered)
            }
            Text("Le jeu n'expose que l'allumage et l'extinction par système, pas la répartition fine de l'énergie.")
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
    }

    private func icon(_ group: PowerGroup) -> String {
        switch group {
        case .ship: "power"
        case .weapons: "scope"
        case .shields: "shield.lefthalf.filled"
        case .thrusters: "flame"
        }
    }
}

private struct ControlsPanel: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        let v = store.vehicle
        Panel(title: "Commandes") {
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                let open = v?.doors?.isOpen
                SystemButton(title: open == true ? "Fermer portes" : "Ouvrir portes",
                             systemImage: open == true ? "door.left.hand.open" : "door.left.hand.closed",
                             isOn: open,
                             enabled: v?.doors != nil && (store.isAvailable(.openAllDoors) || store.isAvailable(.toggleAllDoors))) {
                    store.setDoors(open: !(open ?? false))
                }
                let locked = v?.doors?.isLocked
                SystemButton(title: locked == true ? "Déverrouiller" : "Verrouiller",
                             systemImage: locked == true ? "lock.fill" : "lock.open",
                             isOn: locked,
                             enabled: v?.doors != nil && (store.isAvailable(.lockAllDoors) || store.isAvailable(.toggleAllDoorLocks))) {
                    store.setDoorsLocked(!(locked ?? false))
                }
                let gearOut = v.map { $0.gear.isOutOrDeploying }
                SystemButton(title: "Train", systemImage: "arrow.down.to.line", isOn: gearOut,
                             enabled: v != nil && (store.isAvailable(.deployGear) || store.isAvailable(.toggleGear))) {
                    store.setGear(deployed: !(gearOut ?? false))
                }
                SystemButton(title: "Lumières", systemImage: "lightbulb", isOn: v?.lightsOn,
                             enabled: v != nil && (store.isAvailable(.lightsOn) || store.isAvailable(.lightsToggle))) {
                    store.setLights(on: !(v?.lightsOn ?? false))
                }
            }
            HStack {
                Text("Mode").foregroundStyle(.secondary)
                Spacer()
                ForEach([MasterMode.navigation, .scm], id: \.self) { mode in
                    let current = v?.masterMode == mode
                    Button {
                        store.setMasterMode(mode)
                    } label: {
                        Text(mode.label + (current && v?.masterModeSpooled == false ? "…" : ""))
                            .frame(minWidth: 60)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(current ? Color.accentColor : Color.gray.opacity(0.4))
                    .disabled(v == nil || current)
                }
            }
        }
    }
}

// MARK: - Building blocks

struct Panel<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title.uppercased()).font(.caption.bold()).foregroundStyle(.secondary)
            content
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 14).fill(Color.white.opacity(0.05)))
    }
}

/// A two-state button: lit when the system is on. `isOn` nil = state unknown.
private struct SystemButton: View {
    let title: String
    let systemImage: String
    let isOn: Bool?
    let enabled: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 6) {
                Image(systemName: systemImage).font(.title2)
                Text(title).font(.caption.bold()).lineLimit(1).minimumScaleFactor(0.7)
            }
            .frame(maxWidth: .infinity, minHeight: 64)
            .foregroundStyle(isOn == true ? Color.black : Color.primary)
            .background(
                RoundedRectangle(cornerRadius: 12)
                    .fill(isOn == true ? Color.cyan : Color.white.opacity(0.08))
            )
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.cyan.opacity(isOn == nil ? 0.1 : 0.5)))
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .opacity(enabled ? 1 : 0.4)
        .sensoryFeedback(.impact, trigger: isOn)
    }
}

private struct FeedbackToast: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        if let feedback = store.feedback {
            Label(feedback.text, systemImage: feedback.isError ? "exclamationmark.circle" : "checkmark.circle")
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
                .background(Capsule().fill(feedback.isError ? Color.red.opacity(0.85) : Color.green.opacity(0.85)))
                .padding(.bottom, 24)
                .transition(.move(edge: .bottom).combined(with: .opacity))
                .id(feedback.id)
        }
    }
}

#Preview(traits: .landscapeLeft) {
    let store = ShipStore()
    store.startDemo()
    return DashboardView().environment(store)
}
