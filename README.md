# StarOS

Application iPad compagnon pour **Star Citizen**. Elle affiche ton vaisseau en 3D avec son état en direct
(boucliers par face, coque, portes, train, énergie, voyants) et permet d'envoyer des commandes
(énergie des systèmes, portes, train, NAV/SCM, lumières) grâce à l'API de télémétrie locale du jeu
(Alpha 5.0, [Star Citizen SDK](https://github.com/cig-oss/starcitizen-sdk)).

> Projet non officiel et indépendant, non affilié à Cloud Imperium Games ni soutenu par CIG.
> Star Citizen est une marque de Cloud Imperium Games.

Premier vaisseau pris en charge : **Anvil Asgard** (modèle 3D stylisé, fait de formes simples).

## Contenu

```
ios/
├── project.yml                  description XcodeGen du projet
├── StarOS.xcodeproj             projet Xcode généré (à ouvrir directement)
├── StarOS/                      app SwiftUI (iPad, iPadOS 18+)
│   ├── App/StarOSApp.swift      point d'entrée
│   ├── Store/ShipStore.swift    connexion, état en direct, envoi des actions
│   ├── Store/PassphraseStore    passphrase dans le trousseau iOS
│   ├── Scene/AsgardModel.swift  Asgard 3D stylisé (SceneKit) + indicateurs
│   ├── Scene/ShipSceneView      vue 3D (glisser pour tourner, pincer pour zoomer)
│   └── Views/                   écran de connexion, tableau de bord
├── Packages/StarTelemetry/      package Swift (réseau et données, sans UI)
│   ├── proto/                   schémas officiels CIG (.proto) + licence
│   ├── Sources/StarTelemetryProto  code généré (gRPC Swift 2 + SwiftProtobuf)
│   ├── Sources/StarTelemetry    client gRPC, modèles, catalogue d'actions, simulateur
│   ├── Sources/telemetry-probe  outil en ligne de commande pour tester la connexion
│   └── Tests/                   tests unitaires
└── scripts/generate-proto.sh    régénère le code après un patch du jeu
```

## Mise en route

### 1. Dans Star Citizen (PC)

Dans **Options > Comms, FOIP, VR & Head Tracking** :

| Option | Valeur |
|---|---|
| Game Telemetry | Oui |
| Game Telemetry Actions | Oui (sinon l'app affiche seulement l'état) |
| Local Services Access | **External** (pour que l'iPad puisse joindre le PC) |
| Game Telemetry Passphrase | à copier dans l'app |

Le jeu écoute alors sur le port **2942** de toutes les interfaces réseau. Repère l'adresse IPv4 du PC
avec `ipconfig`. Si le pare-feu Windows demande l'autorisation pour Star Citizen, autorise les
**réseaux privés** uniquement.

> ⚠️ La connexion n'est pas chiffrée. En mode External, un appareil du réseau peut lire la passphrase
> et la télémétrie et, avec les actions activées, piloter ces actions. Utilise-le seulement sur ton
> réseau domestique, et remets **Local Only** quand tu n'utilises pas l'app.

### 2. Tester la connexion depuis le Mac (optionnel)

```bash
cd ios/Packages/StarTelemetry
swift run telemetry-probe --mock stream 3                      # sans le jeu
SC_TELEMETRY_PASSPHRASE='…' swift run telemetry-probe --host 192.168.1.20 stream 5
SC_TELEMETRY_PASSPHRASE='…' swift run telemetry-probe --host 192.168.1.20 actions
```

La commande `actions` liste les actions que ta version du jeu accepte : c'est la référence pour
les noms d'actions.

### 3. Compiler l'app sur l'iPad

1. Ouvre `ios/StarOS.xcodeproj` dans Xcode (16 ou plus récent ; Swift 6.2 conseillé).
2. Cible **StarOS** > *Signing & Capabilities* : choisis ton équipe et remplace
   `com.example.staros` par ton propre identifiant.
3. Branche l'iPad, sélectionne-le, puis lance (⌘R). Au premier lancement, iPadOS demande l'accès au
   réseau local : accepte.
4. Saisis l'adresse IP du PC et la passphrase, ou essaie d'abord le **mode démo** (Asgard simulé).

Si tu ajoutes ou déplaces des fichiers, régénère le projet avec `brew install xcodegen && cd ios && xcodegen`.

## Ce que fait l'app

- **Vue 3D** : boucliers avant, arrière, gauche et droite colorés selon leur santé, rampe arrière
  ouverte ou fermée selon les portes (liseré rouge = verrouillé, vert = déverrouillé), train
  d'atterrissage, réacteurs allumés quand les moteurs sont alimentés, pointes d'armes allumées quand
  les armes le sont, phares, coque qui rougit avec les dégâts.
- **État** : coque, boucliers, hydrogène, carburant quantique, vitesse, les 10 voyants d'alerte.
- **Énergie** : allumer ou éteindre le vaisseau, les armes, les boucliers et les moteurs, plus Flight Ready.
- **Commandes** : ouvrir ou fermer et verrouiller les portes, train, lumières, modes NAV / SCM.
- **Vol** (onglet *Vol* et affichage en surimpression sur la 3D) : vitesse (en m/s, km/s ou fraction
  de c en saut), cap, facteur de charge (G) et son maximum, altitude, hauteur sol, vitesse verticale,
  densité de l'atmosphère, réserve de boost, hydrogène, état des assistances (couplé, G-Safe, ESP,
  limiteur…).
- **Quantique** : état du moteur, destination, spool et calibration pendant l'alignement, temps et
  distance restants pendant le saut, avec un bandeau sur la vue 3D.
- **Pilote** (onglet *Pilote*) : santé, oxygène, faim, soif, rythme cardiaque, températures, gravité,
  solde en aUEC, position (système › planète › lieu), juridiction, zone d'armistice, CrimeStat, et
  contrat suivi (objectif en cours, progression, compte à rebours).
- **Mode démo** : en rentrant le train (moteurs allumés), l'Asgard simulé décolle et fait un saut
  quantique fictif toutes les minutes, pour voir tous les affichages.
- Un bouton n'est actif que si le jeu propose l'action correspondante (liste demandée au jeu à chaque connexion).

## Limites connues

- **Pas de répartition fine de l'énergie** : l'API expose seulement l'allumage et l'extinction par
  groupe de systèmes (armes, boucliers, moteurs…). Il n'y a pas d'action pour augmenter ou réduire
  la puissance d'un système.
- **Pas de modèle 3D venant du jeu** : la télémétrie donne le nom du vaisseau, pas sa géométrie.
  L'Asgard est une forme originale simplifiée. Les ressources graphiques du jeu ne sont pas sous licence
  pour être réutilisées : n'extrais pas les modèles des fichiers du jeu.
- **Une seule information « portes »** : l'API donne un état global pour toutes les portes.
- **Noms d'actions** : ils viennent de la liste renvoyée par le jeu (vue en 5.0.205), pas de la
  documentation de CIG. Ils peuvent changer avec un patch.
- **SceneKit** : il fonctionne toujours, mais Apple oriente la nouvelle 3D vers RealityKit. Une
  migration ne toucherait que `Scene/`.
- **Pas encore compilée par Xcode** : le package `StarTelemetry` est compilé et testé (tests unitaires,
  plus des essais contre le serveur simulé officiel du SDK). L'interface (SwiftUI, SceneKit) a été écrite
  sans pouvoir être compilée, faute de Mac : de petites corrections peuvent être nécessaires à la
  première compilation.

## Règles de la licence CIG à respecter

Le SDK est sous la *Star Citizen Developer Terms and Licence* (copie dans
`ios/Packages/StarTelemetry/proto/`). En résumé (ce n'est pas la licence) :

- projets Star Citizen **gratuits et non commerciaux** uniquement ; avoir 18 ans ou plus ;
- présenter le projet comme **non officiel et indépendant**, sous un autre nom que celui de CIG ;
- **chaque action doit venir d'un geste volontaire du joueur** : une mise à jour de l'affichage ne doit
  jamais déclencher d'action, et pas d'automatisation ni de macro ;
- la télémétrie reste sur l'appareil du joueur et ses périphériques locaux : rien n'est envoyé ailleurs ;
- expliquer avant installation ce que fait l'outil, ses limites et l'usage des données, et donner un
  contact pour le support et la vie privée.

## Après un patch du jeu

1. Récupère la version du SDK qui correspond au jeu.
2. Lance `ios/scripts/generate-proto.sh <dossier-du-sdk>`
   (outils : `brew install protobuf swift-protobuf protoc-gen-grpc-swift`).
3. Si des champs ont changé, adapte `TelemetryMapping.swift`, puis lance `swift test` dans le package.

## Pistes pour la suite

- Remplacer l'Asgard stylisé par un modèle `.usdz` que tu as le droit d'utiliser.
- Ajouter d'autres vaisseaux (choix du modèle selon `VehicleSnapshot.className`).
- Rendre les assistances de vol cliquables (découplé, G-Safe, limiteur…).
- Lancer l'app au démarrage du jeu grâce à la découverte réseau (Bonjour) plutôt qu'avec une IP saisie.
