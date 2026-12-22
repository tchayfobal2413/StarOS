# StarOS

Web app pour iPad (ou tout navigateur) qui affiche ton vaisseau Star Citizen en 3D et déclenche des actions (portes, énergie, train, lumières, mode NAV/SCM) via le SDK de télémétrie officiel de CIG.

> Projet non officiel et indépendant, gratuit et non commercial. Non affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.

## Architecture

- `bridge/` : relais Rust qui tourne sur le PC de jeu. Sous Windows c'est une appli de bureau : icône dans la zone de notification et fenêtre d'état (WebView2), sans terminal. Il se connecte au service de télémétrie du jeu (`127.0.0.1:2942`) avec le client officiel `sc-telemetry-client`, et sert la web app + un WebSocket sur le réseau local.
- `web/` : la web app (Preact + Three.js, sans étape de build), embarquée dans l'exe.
- `installer/` : installeur Windows (Inno Setup), construit par GitHub Actions avec l'exe.

## Utilisation

1. Dans le jeu : active *Game Telemetry* et *Game Telemetry Actions* (l'accès aux services locaux peut rester sur *Local Only*).
2. Installe StarOS avec `StarOS-Setup-x.y.z.exe` (artefact *StarOS-Setup* du build). Il s'installe dans Programmes, ajoute StarOS au menu Démarrer, peut démarrer avec Windows, et autorise StarOS dans le pare-feu (réseaux privés). Une option, cochée par défaut, passe le réseau de la box en réseau privé s'il est en « Public » (souvent le cas en Ethernet) : sinon Windows bloque l'iPad. Seule la connexion vers le réseau local change, pas les VPN.
3. StarOS tourne dans la zone de notification (icône près de l'horloge). Clic sur l'icône : la fenêtre d'état avec l'état du jeu, le QR code, le code d'accès, les réglages et l'option *Démarrer avec Windows*. Fermer la fenêtre laisse StarOS actif ; *Quitter StarOS* l'arrête. Il retrouve tout seul la passphrase dans les réglages du jeu (lecture seule).
4. Sur l'iPad (même Wi-Fi) : scanne le QR code, puis *Partager › Sur l'écran d'accueil*.
5. Mises à jour : chaque build de PROD est publié comme *Release* GitHub (version `0.2.<numéro du build>`, avec le setup). Au démarrage, StarOS cherche la dernière version et l'affiche dans sa fenêtre (cadre *Mises à jour*) ; *Mettre à jour* télécharge le setup et l'installe en silence (Windows demande l'autorisation administrateur), puis StarOS redémarre avec les mêmes options. Rien à configurer (dépôt public). Seule la demande de la dernière version part vers GitHub, rien sur le jeu.

Version portable : `staros-bridge.exe` (artefact *staros-bridge-windows*) fonctionne aussi sans installation. Options : `--console` (version terminal), `--background` (démarre sans ouvrir la fenêtre), `--demo` (vaisseau simulé), `--port`, `--passphrase`, `--game`, `--new-code`. Les réglages (`staros-bridge.toml`), le journal, `staros-actions.txt` et le dossier `models` sont dans `%APPDATA%\StarOS`, ou à côté de l'exe si un `staros-bridge.toml` s'y trouve déjà. La fenêtre a besoin de Microsoft Edge WebView2, déjà présent sur Windows 10 et 11 à jour.

## Écrans et couleurs

Une barre en bas de l'écran donne les trois pages, **Vol**, **Énergie** et **Nav**, et le sélecteur **SCM / NAV** du vaisseau (un appui demande l'autre mode au jeu). Toute l'interface prend la couleur du contexte : rouge en SCM, cyan en NAV, vert à pied, ambre pour le suivi Hathor ; quand la télémétrie signale un changement de mode, une onde de la nouvelle couleur part du sélecteur. Chaque écran suit la même mise en page : une grande valeur à gauche sur la vue 3D, l'essentiel à droite en lignes, et les actions en grandes tuiles en bas. La page Vol affiche la vitesse, le cap, l'altitude et la force G ; à droite les boucliers, la coque, la répartition d'énergie (un appui ouvre l'onglet Énergie), l'hydrogène et le quantum ; en bas les tuiles d'alimentation, d'énergie, de mode, de vue, des portes, du train, du VTOL et des lumières. La barre du bas rappelle aussi l'état du train et des portes. À pied, la santé passe en grand avec l'oxygène, la faim et la soif, le contrat suivi est à droite et l'équipement en tuiles.

Les animations confirment chaque appui : une onde au point touché, puis « Envoi… », « ✓ OK » ou « ✕ Refusé » sur le bouton selon la réponse du jeu. Un trait balaie l'écran au changement de page, les chiffres défilent jusqu'à leur nouvelle valeur et l'action principale du moment (allumer le vaisseau, *Synchroniser*, configurer la navigation) pulse doucement. Si l'iPad est réglé sur « Réduire les animations », elles sont coupées. Ce sont des effets d'affichage : aucun n'envoie quoi que ce soit au jeu.

## Raccourcis de destination (page Nav)

Un appui sur une destination (Everus Harbor, Port Tressler…) trace la route dans la Star Map du jeu. Le SDK de CIG n'a pas de commande pour ça : le relais rejoue donc tes propres gestes sur le PC (touche Star Map, recherche, premier résultat, touche R) via les entrées clavier/souris de Windows.

- **Star Map** : un explorateur Système › Planète › Lune › Lieu (villes, stations, avant-postes, points d'intérêt) avec recherche, alimenté par l'[API UEX](https://uexcorp.space/api/documentation/) (données communautaires, libres d'usage). Le relais télécharge le catalogue au démarrage (bouton ⟳ pour l'actualiser) et le garde dans `staros-catalog.json` pour fonctionner hors ligne. Le PC doit pouvoir joindre `api.uexcorp.uk` ou `api.uexcorp.space`.
- **Carte 3D animée** : sur la page Nav, la vue 3D du vaisseau laisse place à une Star Map originale (pas celle du jeu), synchronisée avec l'explorateur : l'univers et ses voies de saut, puis chaque système (étoile, planètes sur leurs orbites, stations aux points de Lagrange L1–L5, portails, ceinture d'Aaron Halo), puis chaque planète ou lune (surface qui tourne, lunes, stations en orbite, villes, avant-postes et points d'intérêt). Toucher une planète zoome dedans, toucher un lieu ouvre sa fiche (route, favori) et le surligne dans la liste ; « Vous êtes ici » et la destination quantum sont marqués, avec la route entre les deux. Chaque monde connu de Stanton, Pyro et Nyx a son apparence (couleurs, mers, nuages, relief, anneaux, lumières des villes côté nuit), peinte par le GPU de l'iPad (`web/worlds.js`), et chaque famille de stations a sa silhouette (`web/stations.js`) : dessins originaux faits d'après des images publiques, sans image ni modèle du jeu. Toucher une station rapproche la caméra, qui la suit sur son orbite. Le rendu est celui d'un hologramme : liseré et méridiens sur les mondes, orbites qui se tracent et planètes projetées à l'ouverture d'un niveau, viseur autour du lieu choisi, route quantum en ruban fléché. Le passage d'un niveau à l'autre est un seul mouvement ; les textures sont peintes par petits morceaux à chaque image, et la définition baisse d'elle-même si l'iPad ne suit pas. UEX ne donne pas de coordonnées : orbites, textures et emplacements sont **schématiques** (seuls la hiérarchie et l'ordre depuis l'étoile sont réels). Un doigt fait tourner la vue, deux doigts zooment (pincer) et la déplacent (glisser) ; zoomer sur une planète y entre, dézoomer jusqu'au bout en sort ; ❚❚ fige les orbites, ⌖ recentre.
- **Favoris** : l'étoile d'un lieu le place en haut de la page Nav (un appui trace la route) ; l'étoile d'un dossier (planète, lune…) en fait un raccourci qui l'ouvre dans l'explorateur. Les favoris se renomment, se réordonnent et se suppriment depuis l'iPad ; ils sont enregistrés dans `staros-nav.json`, dans le dossier des réglages. Le champ « Recherche » d'un favori est le texte tapé dans la Star Map (vide = le nom).
- Configuration guidée : à la première ouverture de la page Nav, un assistant en 2 étapes demande de placer la souris sur le champ de recherche de la Star Map, puis sur le premier résultat (*Capturer la position* sur l'iPad). L'itinéraire est ensuite lancé par la touche *Set Route* du jeu (R par défaut). Les positions sont relatives à la fenêtre du jeu ; l'assistant se relance depuis les *Réglages* (engrenage).
- Star Citizen doit être au premier plan : la macro s'arrête dès qu'une autre fenêtre prend le focus. Si un clic tombe à côté, recalibre ou passe la vitesse en « Lente ».
- Les touches Star Map (F2) et itinéraire (R), la vitesse et la fermeture de la carte à la fin se règlent dans les *Réglages* (engrenage en haut de l'écran).

## Réglages

Tous les réglages sont regroupés derrière l'engrenage en haut de l'écran, en vue vaisseau comme à pied (ils s'ouvrent dans la colonne de droite ; *‹ Retour* ou l'engrenage ramène où l'on était) : les raccourcis clavier du jeu que StarOS presse (Star Map, itinéraire, réinitialisation de la vue, énergie), la macro Star Map (assistant, vitesse, fermeture de la carte), le comportement de la répartition d'énergie, l'Anti-AFK et la version du relais. Les pages Vol et Nav ne gardent que les commandes.

**Tuiles affichées** : chacun choisit les tuiles du bas de l'écran pour la page Vol, à pied et les presets de la page Énergie. Chaque tuile se masque ou s'affiche, et se déplace avec ↑ ↓ ; les tuiles restantes s'agrandissent pour remplir la rangée (6 au plus par rangée). Le réglage est gardé sur le PC (`staros-layout.json`), le même pour tous les iPad et tous les vaisseaux ; une action qu'un vaisseau ne propose pas reste grisée. *Rétablir l'ordre par défaut* remet la rangée d'origine. Ce n'est que de l'affichage : rien n'est envoyé au jeu.

Chaque raccourci se change d'un appui : une fenêtre propose les touches à maintenir (Alt, Ctrl, Maj, gauche ou droite) puis la touche (F1–F24, lettre, chiffre, pavé numérique), comme dans Options › Contrôles du jeu. Avec un clavier branché sur l'iPad, appuyer sur la touche la saisit.

## Bouton « Réinit. vue »

Le jeu ne propose pas d'action pour réinitialiser la caméra : un appui sur « Réinit. vue » (vue vaisseau et vue personnage) fait presser au relais le raccourci du jeu, F4 + `*` du pavé numérique, avec les mêmes entrées clavier que la macro Star Map. Star Citizen doit être au premier plan. Si tu as changé ce raccourci dans le jeu, règle-le dans les *Réglages*.

⚠️ Cette macro sort du cadre de la licence du SDK (commandes non documentées, entrées simulées). Elle reste déclenchée uniquement par un appui volontaire, mais à utiliser en connaissance de cause.

## Répartition d'énergie (onglet Énergie)

L'onglet Énergie remplace la vue 3D par trois grandes jauges armes / moteurs / boucliers : − et + par système, appui direct sur un niveau. La colonne de droite garde les presets (Attaque, Fuite, Défense, Équilibré) et *Synchroniser*. La page Vol affiche un résumé des trois niveaux ; un appui dessus ouvre l'onglet. Le SDK de CIG ne permet ni de répartir l'énergie ni de lire les niveaux : comme les button boxes pour tablette, le relais appuie sur les touches du jeu (par défaut F5 / F6 / F7 pour monter armes / moteurs / boucliers, Alt Gauche + F5 / F6 / F7 pour les baisser, F8 pour réinitialiser) et **estime** les niveaux. À l'allumage du vaisseau et après *Synchroniser* (F8), chaque système est au niveau de base ; chaque appui est ensuite compté. Si tu changes l'énergie au clavier dans le jeu, appuie sur *Synchroniser*. Comme le jeu, StarOS garde une répartition pour le mode SCM et une pour le mode NAV : quand la télémétrie signale un changement de mode, les jauges passent à celle du nouveau mode (sans presser de touche), et *Synchroniser* ne remet à la base que celle du mode en cours. Chaque système a un bouton − et un bouton + : − utilise la touche « diminuer » du jeu ; si tu la mets à *Aucune* dans les Réglages, StarOS réinitialise puis remonte jusqu'au niveau voulu.

La première fois que tu pilotes un vaisseau, une fenêtre te demande son nombre de slots d'énergie pour les armes, les moteurs et les boucliers, et son comportement (« prend aux autres » ou « indépendant ») ; c'est enregistré pour ce vaisseau (*Plus tard* la masque jusqu'à la réouverture de l'app). Dans les Réglages (engrenage), la section Énergie permet de modifier ou d'oublier chaque vaisseau configuré, et de régler les touches, le niveau de base et les valeurs par défaut des vaisseaux non configurés. Tout est enregistré dans `staros-power.json`. Comme la macro Star Map, ce sont des entrées simulées, hors du cadre de la licence du SDK, envoyées seulement sur un appui.

## Anti-AFK

L'Anti-AFK se lance depuis les *Réglages* (15 min, 30 min, 1 h ou 2 h) ; tant qu'il tourne, une pastille en haut de l'écran donne le temps restant. Il ouvre puis referme la mobiGlas toutes les 2 minutes (touche Star Map des réglages, F2 par défaut, 2 s ouverte), pour que le jeu ne te considère pas absent. Il s'arrête tout seul à la fin du temps choisi, ou avec *Arrêter*. Star Citizen doit rester au premier plan sur le PC : sinon il se met en pause et reprend quand le jeu revient devant. ⚠️ C'est un automatisme, hors des règles de CIG et de la licence du SDK : à utiliser à tes risques.

## Suivi Hathor

Le bouton *Hathor* en haut de l'écran ouvre le suivi d'un site laser Hathor (Ruptura, Attritus, Lamina, Vivere…) : coche PAF-I, PAF-II, PAF-III, l'OLP puis le bunker de contrôle, et appuie sur *Laser tiré* au moment du tir. Un minuteur de 2 h démarre (le bouton du haut affiche le temps restant), avec une alerte et un bip sur l'iPad quand les premiers cailloux réapparaissent (45 min) et 5 min avant la fin. Touche l'écran une fois pour que Safari autorise le son. Le suivi est gardé par le relais : il survit à un rechargement de la page. Les durées (2 h, 45 min, 5 min) sont réglables : ce sont des valeurs de joueurs, pas des chiffres officiels.

À gauche, une scène animée originale dessinée d'après les vues publiques des sites (pas d'images du jeu) : l'OLP en orbite (anneau à rayons, aiguille d'émission), les trois tours PAF dont la parabole pivote vers l'OLP quand l'étape est cochée, le bunker, sous une géante gazeuse. Une fois le bunker coché, l'émetteur de l'OLP se charge ; à *Laser tiré*, le rayon descend jusqu'au sol (impact, onde de choc, débris, poussière), puis le champ de roches reste incandescent pendant le minuteur.

## Modèles 3D

L'Asgard est fourni : un modèle original très détaillé (`web/models/anvil-asgard.glb`, environ 6 Mo), modélisé à la main d'après les vues et plans publics du wiki Star Citizen par `tools/asgard/asgard.js` (`node tools/asgard/export.mjs` pour le régénérer ; formes courbes et ombres de contact dans `tools/asgard/detail.js`). La rampe arrière s'ouvre sur la soute avec les portes ; le train sort et les quatre nacelles de réacteurs se dressent à la verticale à l'atterrissage. Le RSI Polaris aussi (`web/models/rsi-polaris.glb`, environ 4 Mo, en haute définition, modélisé de la même façon d'après les vues et plans publics du wiki par `tools/polaris/polaris.js` ; `node tools/asgard/export.mjs polaris` pour le régénérer), avec sa rampe ventrale, son train et ses trappes, ses portes latérales qui se déplient jusqu'au sol et la porte du hangar dorsal qui s'ouvre en deux battants sur l'intérieur, toutes avec l'ouverture des portes. Et l'Anvil F7C Hornet Mk II (`web/models/f7c-hornet-mk-ii.glb`, environ 2,7 Mo, par `tools/f7c/f7c.js` ; `node tools/asgard/export.mjs f7c`), en haute définition, avec sa verrière qui s'ouvre sur le cockpit et sa trappe de soute dorsale avec les portes, son train et ses trappes, et ses ailes qui se replient vers l'arrière quand le train sort. Et le Drake Corsair (`web/models/drake-corsair.glb`, environ 3,7 Mo, par `tools/corsair/corsair.js` ; `node tools/asgard/export.mjs corsair`), en haute définition, avec sa porte cargo arrière qui s'ouvre sur la soute, son train, et ses ailes qui se replient vers le haut quand le train sort. Et le RSI Perseus (`web/models/rsi-perseus.glb`, environ 3,3 Mo, par `tools/perseus/perseus.js` ; `node tools/asgard/export.mjs perseus`), en haute définition, avec sa rampe ventrale qui s'ouvre sur la soute, son train et ses trappes, et ses bouts d'aile et ailerons qui se replient quand le train sort. Et le RSI Aurora Mk II (`web/models/aurora-mk-ii.glb`, environ 1,4 Mo, par `tools/aurora2/aurora2.js` ; `node tools/asgard/export.mjs aurora2`), en haute définition, avec sa porte ronde latérale, son train et ses ailes qui se replient vers l'arrière au sol. Et l'Anvil C8 Pisces (`web/models/c8-pisces.glb`, environ 2,5 Mo, par `tools/pisces/pisces.js` ; `node tools/asgard/export.mjs pisces`), en haute définition, avec sa rampe arrière, son train, ses trappes et ses bouts d'ailes repliables. Sa version de secours, le C8R Pisces Rescue (`web/models/c8r-pisces.glb`, même fichier source ; `node tools/asgard/export.mjs c8r`), en livrée rouge et blanche, avec les mêmes parties mobiles. Et le Drake Clipper (`web/models/drake-clipper.glb`, environ 3,1 Mo, par `tools/clipper/clipper.js` ; `node tools/asgard/export.mjs clipper`), en haute définition, asymétrique, avec sa rampe ventrale, son train, et ses ailes qui se replient à la verticale quand le train sort. Et le Drake Cutlass Black (`web/models/drake-cutlass-black.glb`, environ 4 Mo, par `tools/cutlass/cutlass.js` ; `node tools/asgard/export.mjs cutlass`), en haute définition, avec sa rampe arrière qui s'ouvre sur la soute et son train repliable. Et l'Aegis Avenger Titan (`web/models/avenger-titan.glb`, environ 1,8 Mo, par `tools/titan/titan.js` ; `node tools/asgard/export.mjs titan`), en haute définition, avec sa porte cargo sous la queue qui s'ouvre sur la soute et son train à roues. Et l'Aegis Gladius (`web/models/aegis-gladius.glb`, environ 2,4 Mo, par `tools/gladius/gladius.js` ; `node tools/asgard/export.mjs gladius`), en haute définition, avec sa verrière qui s'ouvre avec les portes sur un cockpit détaillé, son train et ses trappes de train. Et le MISC Prospector (`web/models/misc-prospector.glb`, environ 3,4 Mo, par `tools/prospector/prospector.js` ; `node tools/asgard/export.mjs prospector`), en haute définition, avec sa porte latérale, son train et ses trappes, et ses nacelles qui pivotent à la verticale quand le train sort. Et le MISC Freelancer (`web/models/misc-freelancer.glb`, environ 2,3 Mo, par `tools/freelancer/freelancer.js` ; `node tools/asgard/export.mjs freelancer`), en haute définition, avec sa rampe arrière ouvrant sur la soute et son train. Et le RSI Constellation Andromeda (`web/models/constellation-andromeda.glb`, environ 3,8 Mo, par `tools/andromeda/andromeda.js` ; `node tools/asgard/export.mjs andromeda`), en haute définition, avec sa rampe ventrale et son train. Et l'Argo MOLE (`web/models/argo-mole.glb`, environ 3,8 Mo, par `tools/mole/mole.js` ; `node tools/asgard/export.mjs mole`), en haute définition, avec ses trois bras de minage, son ascenseur ventral qui descend jusqu'au sol, son train, ses quatre nacelles en X qui se couchent et ses quatre moteurs latéraux qui se dressent quand le train sort. Et le Grey's Market Shiv (`web/models/shiv.glb`, environ 5,1 Mo, par `tools/shiv/shiv.js` ; `node tools/asgard/export.mjs shiv`), en haute définition, avec sa porte cargo arrière qui descend jusqu'au sol sur la soute et son train, avant replié sous le nez et arrière rangé dans les carénages latéraux. Pour les autres vaisseaux, la web app affiche une forme stylisée. Pour un vrai modèle, pose un fichier `.glb` (ou `.gltf`) dans le dossier `models` des réglages (bouton *Dossier des réglages* de la fenêtre), nommé d'après le vaisseau : `anvil-asgard.glb`, `asgard.glb`, `aegis-gladius.glb`… Il s'affiche quand tu es aux commandes de ce vaisseau.

À pied, la web app montre un soldat en armure Antium (`web/characters/antium.glb`, environ 5,3 Mo), modélisé à la main d'après des images publiques par `tools/antium/antium.js` (`node tools/antium/export.mjs`). Son squelette et ses animations viennent de Microsoft Rocketbox (licence MIT, voir `web/characters/README.md`).

Un fichier `.json` du même nom (facultatif) règle l'orientation et les pièces mobiles :

```json
{ "rotateY": 180,
  "ramp": { "node": "Ramp", "axis": "x", "angle": -100 },
  "gear": { "clip": "LandingGear" } }
```

`ramp` et `gear` acceptent aussi une liste, pour bouger plusieurs pièces chacune à sa façon (voir `web/models/drake-corsair.json` : jambes du train et ailes repliées).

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
- Catalogue UEX : communautaire, un lieu récent peut manquer ou porter un autre nom que dans la Star Map (modifie alors la « Recherche » du favori).
- Macro Star Map : dépend de l'interface du jeu, à recalibrer si un patch la modifie. Windows uniquement.
- Position : noms de lieux seulement, pas de coordonnées.
- Le modèle 3D est une forme stylisée originale (les assets du jeu ne peuvent pas être réutilisés).

Chaque action part d'un appui volontaire du joueur ; seul l'anti-AFK, quand tu l'actives, répète l'ouverture de la mobiGlas. La télémétrie reste sur ton réseau local.
