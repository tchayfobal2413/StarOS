# StarOS

Web app pour iPad (ou tout navigateur) qui affiche ton vaisseau Star Citizen en 3D et déclenche des actions (portes, énergie, train, lumières, mode NAV/SCM) via le SDK de télémétrie officiel de CIG.

> Projet non officiel et indépendant, gratuit et non commercial. Non affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.

## Architecture

- `bridge/` : relais Rust qui tourne sur le PC de jeu. Sous Windows c'est une appli de bureau : icône dans la zone de notification et fenêtre d'état (WebView2), sans terminal. Il se connecte au service de télémétrie du jeu (`127.0.0.1:2942`) avec le client officiel `sc-telemetry-client`, et sert la web app + un WebSocket sur le réseau local.
- `web/` : la web app (Preact + Three.js, sans étape de build), embarquée dans l'exe.
- `installer/` : installeur Windows (Inno Setup), construit par GitHub Actions avec l'exe.

## Utilisation

1. Dans le jeu : active *Game Telemetry* et *Game Telemetry Actions* (l'accès aux services locaux peut rester sur *Local Only*).
2. Installe StarOS avec `StarOS-Setup-x.y.z.exe` (artefact *StarOS-Setup* du build). Il s'installe dans Programmes, ajoute StarOS au menu Démarrer, peut démarrer avec Windows, et autorise StarOS dans le pare-feu (réseaux privés).
3. StarOS tourne dans la zone de notification (icône près de l'horloge). Clic sur l'icône : la fenêtre d'état avec l'état du jeu, le QR code, le code d'accès, les réglages et l'option *Démarrer avec Windows*. Fermer la fenêtre laisse StarOS actif ; *Quitter StarOS* l'arrête. Il retrouve tout seul la passphrase dans les réglages du jeu (lecture seule).
4. Sur l'iPad (même Wi-Fi) : scanne le QR code, puis *Partager › Sur l'écran d'accueil*.

Version portable : `staros-bridge.exe` (artefact *staros-bridge-windows*) fonctionne aussi sans installation. Options : `--console` (version terminal), `--background` (démarre sans ouvrir la fenêtre), `--demo` (vaisseau simulé), `--port`, `--passphrase`, `--game`, `--new-code`. Les réglages (`staros-bridge.toml`), le journal, `staros-actions.txt` et le dossier `models` sont dans `%APPDATA%\StarOS`, ou à côté de l'exe si un `staros-bridge.toml` s'y trouve déjà. La fenêtre a besoin de Microsoft Edge WebView2, déjà présent sur Windows 10 et 11 à jour.

## Modèles 3D

L'Asgard est fourni : un modèle low-poly original (`web/models/anvil-asgard.glb`, environ 700 Ko, texture de panneaux incluse), modélisé à partir des vues publiques du wiki Star Citizen par `tools/asgard/asgard.js` (`node tools/asgard/export.mjs` pour le régénérer). Rampe, train et réacteurs sont animés. Pour les autres vaisseaux, la web app affiche une forme stylisée. Pour un vrai modèle, pose un fichier `.glb` (ou `.gltf`) dans le dossier `models` des réglages (bouton *Dossier des réglages* de la fenêtre), nommé d'après le vaisseau : `anvil-asgard.glb`, `asgard.glb`, `aegis-gladius.glb`… Il s'affiche quand tu es aux commandes de ce vaisseau.

Un fichier `.json` du même nom (facultatif) règle l'orientation et les pièces mobiles :

```json
{ "rotateY": 180,
  "ramp": { "node": "Ramp", "axis": "x", "angle": -100 },
  "gear": { "clip": "LandingGear" } }
```

N'utilise que des modèles que tu as le droit d'utiliser (pas d'assets extraits du jeu).

## Développement

```sh
cd bridge
cargo run -- --demo --console   # protoc doit être installé
cargo test
```

## Limites

- L'énergie se pilote en marche/arrêt par système : le jeu n'expose pas la répartition fine.
- Une seule commande pour toutes les portes.
- Position : noms de lieux seulement, pas de coordonnées.
- Le modèle 3D est une forme stylisée originale (les assets du jeu ne peuvent pas être réutilisés).

Chaque action part d'un appui volontaire du joueur ; rien n'est automatisé. La télémétrie reste sur ton réseau local.
