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

## Raccourcis de destination (page Nav)

Un appui sur une destination (Everus Harbor, Port Tressler…) trace la route dans la Star Map du jeu. Le SDK de CIG n'a pas de commande pour ça : le relais rejoue donc tes propres gestes sur le PC (touche Star Map, recherche, premier résultat, touche R) via les entrées clavier/souris de Windows.

- **Star Map** : un explorateur Système › Planète › Lune › Lieu (villes, stations, avant-postes, points d'intérêt) avec recherche, alimenté par l'[API UEX](https://uexcorp.space/api/documentation/) (données communautaires, libres d'usage). Le relais télécharge le catalogue au démarrage (bouton ⟳ pour l'actualiser) et le garde dans `staros-catalog.json` pour fonctionner hors ligne. Le PC doit pouvoir joindre `api.uexcorp.uk` ou `api.uexcorp.space`.
- **Carte 3D animée** : sur la page Nav, la vue 3D du vaisseau laisse place à une Star Map originale (pas celle du jeu), synchronisée avec l'explorateur : l'univers et ses voies de saut, puis chaque système (étoile, planètes sur leurs orbites, stations aux points de Lagrange L1–L5, portails, ceinture d'Aaron Halo), puis chaque planète ou lune (surface qui tourne, lunes, stations en orbite, villes, avant-postes et points d'intérêt). Toucher une planète zoome dedans, toucher un lieu ouvre sa fiche (route, favori) et le surligne dans la liste ; « Vous êtes ici » et la destination quantum sont marqués, avec la route entre les deux. UEX ne donne pas de coordonnées : orbites, textures et emplacements sont **schématiques** (seuls la hiérarchie et l'ordre depuis l'étoile sont réels). ❚❚ fige les orbites, ⌖ recentre.
- **Favoris** : l'étoile d'un lieu le place en haut de la page Nav (un appui trace la route) ; l'étoile d'un dossier (planète, lune…) en fait un raccourci qui l'ouvre dans l'explorateur. Les favoris se renomment, se réordonnent et se suppriment depuis l'iPad ; ils sont enregistrés dans `staros-nav.json`. Le champ « Recherche » d'un favori est le texte tapé dans la Star Map (vide = le nom).
- Configuration guidée : à la première ouverture de la page Nav, un assistant en 2 étapes demande de placer la souris sur le champ de recherche de la Star Map, puis sur le premier résultat (*Capturer la position* sur l'iPad). L'itinéraire est ensuite lancé par la touche *Set Route* du jeu (R par défaut). Les positions sont relatives à la fenêtre du jeu ; l'assistant se relance depuis les réglages.
- Star Citizen doit être au premier plan : la macro s'arrête dès qu'une autre fenêtre prend le focus. Si un clic tombe à côté, recalibre ou passe la vitesse en « Lente ».
- Les touches Star Map (F2) et itinéraire (R), la vitesse et la fermeture de la carte à la fin se règlent dans *Réglages de la macro Star Map*.

⚠️ Cette macro sort du cadre de la licence du SDK (commandes non documentées, entrées simulées). Elle reste déclenchée uniquement par un appui volontaire, mais à utiliser en connaissance de cause.

## Répartition d'énergie (page Vaisseau)

Un MFD armes / moteurs / boucliers : + par système, presets (Attaque, Fuite, Défense, Équilibré), appui direct sur un niveau, et *Synchroniser*. Le SDK de CIG ne permet ni de répartir l'énergie ni de lire les niveaux : comme les button boxes pour tablette, le relais appuie sur les touches du jeu (par défaut F5 armes, F6 moteurs, F7 boucliers, F8 réinitialiser) et **estime** les niveaux. À l'allumage du vaisseau et après *Synchroniser* (F8), chaque système est au niveau de base ; chaque appui est ensuite compté. Si tu changes l'énergie au clavier dans le jeu, appuie sur *Synchroniser*. Touches, niveau de base, niveau max et comportement (« prend aux autres » ou « indépendant ») se règlent sur la page et sont enregistrés dans `staros-power.json`. Comme la macro Star Map, ce sont des entrées simulées, hors du cadre de la licence du SDK, envoyées seulement sur un appui.

## Minage (page Minage)

Pour savoir ce qu'on scanne sans rien taper : au poste de minage, le HUD affiche la signature du groupe de rochers (signature d'un rocher × nombre de rochers, ex. 4 × 4 270 = **17 080** → 4 rochers de Fer). Le relais lit ce nombre sur l'écran du PC et l'iPad affiche aussitôt le type de roche, le nombre de rochers, la composition possible (fourchettes min–max, qualité), la résistance, l'instabilité, quelques lieux où on la trouve, les meilleures raffineries et où vendre (raffiné et brut).

- **Ouverture automatique** : la page s'ouvre quand tu passes en mode minage ou scan (le seul renseignement minage que donne le SDK de CIG). En *Auto*, l'écran n'est lu que dans ces modes ; *Toujours* lit dès que Star Citizen est au premier plan ; *Arrêt* coupe la lecture (la saisie manuelle reste possible).
- **Lecture de l'écran** : capture Windows Graphics Capture de l'écran du jeu, puis OCR intégré à Windows (`Windows.Media.Ocr`), environ 2 fois par seconde, seulement quand Star Citizen est au premier plan. Seuls les nombres qui correspondent à une signature connue sont gardés (30 derniers). Rien n'est envoyé au jeu, rien n'est lu en mémoire : c'est de la lecture d'écran, comme les overlays communautaires.
- **Plein écran** : si la capture reste noire en plein écran exclusif, passe le jeu en *Fenêtré sans bordure* (même rendu en 2560×1440).
- **Données** : signatures et compositions viennent du [Star Citizen Wiki](https://api.star-citizen.wiki/) (données extraites du jeu, version indiquée sur la page). Une table est intégrée à l'exe ; le relais la retélécharge au plus une fois par jour (bouton ⟳) et la garde dans `staros-mining.json`. Prix et raffineries : [UEX](https://uexcorp.space/) (communautaire, mis en cache 30 min).
- Le PC doit pouvoir joindre `api.star-citizen.wiki` et `api.uexcorp.space`.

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
- Catalogue UEX : communautaire, un lieu récent peut manquer ou porter un autre nom que dans la Star Map (modifie alors la « Recherche » du favori).
- Macro Star Map : dépend de l'interface du jeu, à recalibrer si un patch la modifie. Windows uniquement.
- Position : noms de lieux seulement, pas de coordonnées.
- Minage : la lecture de l'écran dépend du HUD du jeu (police, position) et n'existe que sous Windows ; un patch peut changer les signatures avant la mise à jour du wiki. La saisie manuelle et la table de référence restent disponibles.
- Le modèle 3D est une forme stylisée originale (les assets du jeu ne peuvent pas être réutilisés).

Chaque action part d'un appui volontaire du joueur ; rien n'est automatisé. La télémétrie reste sur ton réseau local.
