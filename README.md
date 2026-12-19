# StarOS

Web app pour iPad (ou tout navigateur) qui affiche ton vaisseau Star Citizen en 3D et déclenche des actions (portes, énergie, train, lumières, mode NAV/SCM) via le SDK de télémétrie officiel de CIG.

> Projet non officiel et indépendant, gratuit et non commercial. Non affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.

## Architecture

- `bridge/` : relais Rust (un seul `.exe`) qui tourne sur le PC de jeu. Il se connecte au service de télémétrie du jeu (`127.0.0.1:2942`) avec le client officiel `sc-telemetry-client`, et sert la web app + un WebSocket sur le réseau local.
- `web/` : la web app (Preact + Three.js, sans étape de build), embarquée dans l'exe.

## Utilisation

1. Dans le jeu : active *Game Telemetry* et *Game Telemetry Actions* (l'accès aux services locaux peut rester sur *Local Only*).
2. Lance `staros-bridge.exe` sur le PC. Il retrouve tout seul la passphrase dans les réglages du jeu (lecture seule) et affiche une adresse + un QR code.
3. Sur l'iPad (même Wi-Fi) : scanne le QR code, puis *Partager › Sur l'écran d'accueil*.

Options : `--demo` (vaisseau simulé, sans le jeu), `--port`, `--passphrase`, `--game`, `--new-code`. Les réglages sont dans `staros-bridge.toml` à côté de l'exe.

## Modèles 3D

L'Asgard est fourni : un modèle low-poly original (`web/models/anvil-asgard.glb`, environ 700 Ko, texture de panneaux incluse), modélisé à partir des vues publiques du wiki Star Citizen par `tools/asgard/asgard.js` (`node tools/asgard/export.mjs` pour le régénérer). Rampe, train et réacteurs sont animés. Pour les autres vaisseaux, la web app affiche une forme stylisée. Pour un vrai modèle, pose un fichier `.glb` (ou `.gltf`) dans le dossier `models` à côté de l'exe, nommé d'après le vaisseau : `anvil-asgard.glb`, `asgard.glb`, `aegis-gladius.glb`… Il s'affiche quand tu es aux commandes de ce vaisseau.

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
cargo run -- --demo      # protoc doit être installé
cargo test
```

## Limites

- L'énergie se pilote en marche/arrêt par système : le jeu n'expose pas la répartition fine.
- Une seule commande pour toutes les portes.
- Position : noms de lieux seulement, pas de coordonnées.
- Le modèle 3D est une forme stylisée originale (les assets du jeu ne peuvent pas être réutilisés).

Chaque action part d'un appui volontaire du joueur ; rien n'est automatisé. La télémétrie reste sur ton réseau local.
