// Flight data: HUD over the 3D view, quantum travel, instruments, assists, pilot, contract, location.

import SwiftUI
import StarTelemetry

// MARK: - Overlays on the 3D view

/// Compact flight readout in the corner of the 3D view.
struct FlightHUD: View {
    let instruments: FlightInstruments

    var body: some View {
        VStack(alignment: .trailing, spacing: 4) {
            Text(FlightFormat.speed(instruments.speed))
                .font(.system(size: 28, weight: .semibold, design: .rounded).monospacedDigit())
            HStack(spacing: 10) {
                Label(FlightFormat.heading(instruments.heading), systemImage: "location.north.line")
                if let g = instruments.gForce {
                    Label(FlightFormat.gForce(g), systemImage: "gauge.with.needle")
                        .foregroundStyle(g > 5 ? Color.orange : Color.primary)
                }
            }
            .font(.caption.monospacedDigit())
            if let altitude = instruments.altitude {
                HStack(spacing: 10) {
                    Label(FlightFormat.distance(altitude), systemImage: "mountain.2")
                    Text(FlightFormat.verticalSpeed(instruments.verticalSpeed))
                }
                .font(.caption.monospacedDigit())
            }
            if instruments.boostEngaged || instruments.boostCritical {
                Text(instruments.boostCritical ? "BOOST CRITIQUE" : "BOOST")
                    .font(.caption2.bold())
                    .foregroundStyle(instruments.boostCritical ? .red : .cyan)
            }
        }
        .padding(10)
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 10))
    }
}

/// Banner shown while the quantum drive aligns or travels.
struct QuantumBanner: View {
    let quantum: QuantumSnapshot

    var body: some View {
        VStack(spacing: 6) {
            HStack(spacing: 8) {
                Image(systemName: "sparkles")
                Text(quantum.state == .traveling ? "SAUT QUANTIQUE" : "ALIGNEMENT QUANTIQUE")
                    .font(.caption.bold())
                if let destination = quantum.destination {
                    Text("→ \(destination)").font(.caption)
                }
            }
            if quantum.state == .traveling {
                HStack(spacing: 14) {
                    if let eta = quantum.etaSeconds {
                        Text(FlightFormat.duration(eta)).font(.title2.monospacedDigit().bold())
                    }
                    if let distance = quantum.remainingDistance {
                        Text(FlightFormat.distance(distance)).font(.callout.monospacedDigit())
                    }
                }
            } else {
                ProgressView(value: quantum.calibration)
                    .frame(width: 220)
                    .tint(.purple)
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(Capsule().fill(Color.purple.opacity(0.25)))
        .overlay(Capsule().stroke(Color.purple.opacity(0.6)))
    }
}

// MARK: - "Vol" tab

struct QuantumPanel: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        Panel(title: "Quantique") {
            if let quantum = store.vehicle?.quantum {
                InfoRow(label: "État", value: quantum.label)
                if let destination = quantum.destination {
                    InfoRow(label: "Destination", value: destination)
                }
                switch quantum.state {
                case .aligning:
                    LevelBar(label: "Spool", value: quantum.spool)
                    LevelBar(label: "Calibration", value: quantum.calibration)
                case .traveling:
                    if let eta = quantum.etaSeconds { InfoRow(label: "Arrivée dans", value: FlightFormat.duration(eta)) }
                    if let d = quantum.remainingDistance { InfoRow(label: "Distance restante", value: FlightFormat.distance(d)) }
                default:
                    EmptyView()
                }
                LevelBar(label: "Carburant quantique", value: store.vehicle?.quantumFuel)
            } else {
                Text("Pas de moteur quantique sur ce véhicule.").font(.callout).foregroundStyle(.secondary)
            }
        }
    }
}

struct FlightPanel: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        Panel(title: "Instruments") {
            if let i = store.vehicle?.instruments {
                InfoRow(label: "Vitesse", value: FlightFormat.speed(i.speed))
                InfoRow(label: "Cap", value: FlightFormat.heading(i.heading))
                if let altitude = i.altitude {
                    InfoRow(label: "Altitude", value: FlightFormat.distance(altitude))
                    InfoRow(label: "Hauteur sol", value: FlightFormat.distance(i.radarAltitude))
                    InfoRow(label: "Vitesse verticale", value: FlightFormat.verticalSpeed(i.verticalSpeed))
                    InfoRow(label: "Densité atmosphère", value: "\(i.atmosphericDensity.formatted(.number.precision(.fractionLength(2)))) kg/m³")
                } else {
                    InfoRow(label: "Altitude", value: "Espace")
                }
                if let g = i.gForce {
                    InfoRow(label: "Facteur de charge", value: "\(FlightFormat.gForce(g)) (max \(FlightFormat.gForce(i.gPeak ?? g)))")
                }
                LevelBar(label: i.boostCritical ? "Boost (critique)" : "Réserve de boost", value: i.boostReserves)
                LevelBar(label: "Hydrogène", value: store.vehicle?.hydrogenFuel)
            } else {
                NoVehicleText()
            }
        }
    }
}

struct AssistsPanel: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        Panel(title: "Assistances de vol") {
            if let assists = store.vehicle?.assists {
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], alignment: .leading, spacing: 8) {
                    ForEach(assists.items) { item in
                        AssistBadge(label: item.label, state: item.state)
                    }
                }
                Text("Affichage seulement pour l'instant.")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            } else {
                NoVehicleText()
            }
        }
    }
}

private struct AssistBadge: View {
    let label: String
    let state: AssistState

    var body: some View {
        HStack(spacing: 6) {
            Circle()
                .fill(state.active ? Color.green : Color.gray.opacity(0.4))
                .frame(width: 8, height: 8)
            Text(label).font(.caption)
        }
        .opacity(state.available ? 1 : 0.35)
    }
}

// MARK: - "Pilote" tab

struct PilotPanel: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        Panel(title: "Pilote") {
            if let p = store.snapshot?.pilot {
                if !p.playerName.isEmpty { InfoRow(label: "Nom", value: p.playerName) }
                LevelBar(label: "Santé", value: p.health?.ratio)
                LevelBar(label: "Oxygène", value: p.oxygen?.ratio)
                LevelBar(label: "Faim", value: p.hunger?.ratio)
                LevelBar(label: "Soif", value: p.thirst?.ratio)
                InfoRow(label: "Rythme cardiaque", value: "\(Int(p.heartRate.rounded())) bpm")
                if let t = p.bodyTemperature { InfoRow(label: "Température corporelle", value: FlightFormat.temperature(t)) }
                InfoRow(label: "Température extérieure", value: FlightFormat.temperature(p.externalTemperature))
                InfoRow(label: "Gravité", value: FlightFormat.gForce(p.gravity))
                InfoRow(label: "Air respirable", value: p.breathableAtmosphere ? "Oui" : "Non")
                if p.radiationRate > 0 {
                    InfoRow(label: "Radiations", value: p.radiationRate.formatted(.number.precision(.fractionLength(2))))
                }
                InfoRow(label: "Solde", value: FlightFormat.uec(p.uec))
            } else {
                Text("Pas encore de données sur le personnage.").font(.callout).foregroundStyle(.secondary)
            }
        }
    }
}

struct LocationPanel: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        Panel(title: "Position et loi") {
            if let p = store.snapshot?.pilot {
                InfoRow(label: "Lieu", value: p.location.isEmpty ? "Inconnu" : p.location.joined(separator: " › "))
                InfoRow(label: "Juridiction", value: p.jurisdiction ?? "Aucune")
                InfoRow(label: "Zone d'armistice", value: p.armisticeZone ? "Oui" : "Non")
                HStack {
                    Text("CrimeStat").foregroundStyle(.secondary)
                    Spacer()
                    HStack(spacing: 3) {
                        ForEach(1...5, id: \.self) { level in
                            Image(systemName: level <= p.crimeStat ? "star.fill" : "star")
                                .foregroundStyle(level <= p.crimeStat ? Color.red : Color.secondary)
                        }
                    }
                    .font(.caption)
                }
                .font(.callout)
                Text("La télémétrie donne des noms de lieux, pas de coordonnées.")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            } else {
                Text("Position inconnue.").font(.callout).foregroundStyle(.secondary)
            }
        }
    }
}

struct ContractPanel: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        Panel(title: "Contrat suivi") {
            if let c = store.snapshot?.contract {
                Text(c.title).font(.headline)
                if let giver = c.giver { Text(giver).font(.caption).foregroundStyle(.secondary) }
                if let objective = c.objective {
                    Label(objective, systemImage: "scope").font(.callout)
                }
                if c.objectivesTotal > 0 {
                    ProgressView(value: c.progress) {
                        Text("Objectifs \(c.objectivesCompleted)/\(c.objectivesTotal)").font(.caption)
                    }
                }
                if let endsAt = c.endsAt {
                    // Updates on its own every second.
                    HStack {
                        Text("Temps restant").foregroundStyle(.secondary)
                        Spacer()
                        Text(timerInterval: Date()...max(Date(), endsAt), countsDown: true)
                            .monospacedDigit()
                    }
                    .font(.callout)
                }
            } else {
                Text("Aucun contrat suivi. Suis un contrat dans le mobiGlas pour l'afficher ici.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
        }
    }
}

// MARK: - Small building blocks

struct InfoRow: View {
    let label: String
    let value: String

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(label).foregroundStyle(.secondary)
            Spacer(minLength: 12)
            Text(value).monospacedDigit().multilineTextAlignment(.trailing)
        }
        .font(.callout)
    }
}

private struct NoVehicleText: View {
    var body: some View {
        Text("Installe-toi aux commandes d'un véhicule.").font(.callout).foregroundStyle(.secondary)
    }
}
