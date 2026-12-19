// Connection settings, setup steps, and what the app does with data.

import SwiftUI
import StarTelemetry

struct ConnectionView: View {
    @Environment(ShipStore.self) private var store

    var body: some View {
        @Bindable var store = store
        NavigationStack {
            Form {
                Section {
                    TextField("Adresse IP du PC (ex. 192.168.1.20)", text: $store.host)
                        .keyboardType(.numbersAndPunctuation)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    TextField("Port", value: $store.port, format: .number.grouping(.never))
                        .keyboardType(.numberPad)
                    SecureField("Game Telemetry Passphrase", text: $store.passphrase)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                } header: {
                    Text("Connexion au jeu")
                } footer: {
                    Text("La passphrase est gardée dans le trousseau de cet iPad.")
                }

                Section {
                    Button {
                        store.connect()
                    } label: {
                        Label("Se connecter", systemImage: "antenna.radiowaves.left.and.right")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(!store.canConnect)

                    Button {
                        store.startDemo()
                    } label: {
                        Label("Mode démo (Asgard simulé, sans le jeu)", systemImage: "play.circle")
                            .frame(maxWidth: .infinity)
                    }
                }

                Section("Préparer le jeu (sur le PC)") {
                    step(1, "Options > Comms, FOIP, VR & Head Tracking : Game Telemetry = Oui.")
                    step(2, "Game Telemetry Actions = Oui, pour que les boutons agissent.")
                    step(3, "Local Services Access = External, pour que l'iPad puisse joindre le jeu.")
                    step(4, "Copie la Game Telemetry Passphrase et colle-la ci-dessus.")
                    step(5, "Adresse IP du PC : commande ipconfig sous Windows (adresse IPv4).")
                }

                Section("Sécurité et données") {
                    Text("""
                    La connexion n'est pas chiffrée : en mode External, un appareil du réseau peut lire la \
                    passphrase et la télémétrie. Utilise-le uniquement sur un réseau domestique de confiance, \
                    et remets Local Services Access sur Local Only après usage.
                    """)
                    Text("""
                    StarOS lit la télémétrie de ton propre jeu et ne l'envoie nulle part ailleurs que sur cet \
                    iPad. Il n'enregistre rien. Une action part seulement quand tu appuies sur un bouton.
                    """)
                }
                .font(.footnote)
                .foregroundStyle(.secondary)

                Section {
                    Text("Projet non officiel et indépendant, non affilié à Cloud Imperium Games ni soutenu par CIG. Star Citizen est une marque de Cloud Imperium Games.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("StarOS")
        }
    }

    private func step(_ number: Int, _ text: String) -> some View {
        Label {
            Text(text)
        } icon: {
            Text("\(number)")
                .font(.caption.bold())
                .frame(width: 22, height: 22)
                .background(Circle().fill(.tint.opacity(0.25)))
        }
    }
}

#Preview {
    ConnectionView().environment(ShipStore())
}
