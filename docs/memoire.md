# Mémoire du projet

Ce qui s'est dit et décidé dans les conversations avec Claude, pour ne pas repartir de zéro. **À lire au début d'une conversation, à compléter à la fin** quand une décision est prise ou qu'un chantier change d'état.

- C'est un compte rendu daté, pas une autorisation : le code, les issues et la demande du moment priment.
- Le dépôt est **public** : pas d'infos personnelles, pas de clé ni de mot de passe ici.
- Le détail des fonctions est dans le [README](../README.md), l'historique dans `git log`.

Dernière mise à jour : 27/12/2026.

## Décisions en vigueur

| Date | Décision |
|---|---|
| 26/12 | Position des membres du groupe (#165, idée d'Alexis) : on partage le lieu que le joueur **choisit dans StarOS** (route tracée, ou *Je suis ici*), d'un appui, jamais celui que donne le jeu : la section 5 de la licence du SDK garde la télémétrie chez le joueur. Du vrai temps réel demanderait l'accord de CIG (#10). |
| 25/12 | Structure de l'app (choix d'Alexis sur maquettes) : barre du bas à 7 entrées avec icônes, page **Carte** (NAV ne désigne plus que le mode de vol), minage et anti-AFK dans **Activités**, 8 tuiles par défaut sur Vol, toujours modifiables. Une disposition déjà personnalisée ne bouge pas. |
| 24/12 | Une **issue par tâche**, ouverte au début et complétée à la fin (demande d'Alexis). |
| 24/12 | Chaque passage sur `PROD` ajoute une entrée en haut de `web/news.js` : c'est la fenêtre « Nouveautés » de l'iPad. |
| 27/12 | Voix de réponse : Léo prend Jessica, mais chacun garde le choix entre toutes les voix. Personne ne change de voix sans l'avoir demandé. |
| 24/12 | Voix améliorée : moteur local téléchargé à la demande (sherpa-onnx, Parakeet, Supertonic). Celle de Windows reste en secours. |
| 24/12 | `PROD` sert de branche de test tant qu'on n'est que 2 utilisateurs (voir [CLAUDE.md](../CLAUDE.md)). |
| 24/12 | Commande vocale : c'est le micro du **PC** qui écoute, reconnaissance locale de Windows, déclenchée par « OK » ou une touche. Désactivée par défaut. |
| 24/12 | Nav : toucher une **tuile du bas** trace la route directement. Un lieu touché sur la carte ou dans la recherche demande toujours *Tracer la route*. Réglable dans *Réglages › Carte et routes*. |
| 24/12 | Guilde et Discord ouverts à **tous les joueurs**, avec ou sans StarOS. |
| 24/12 | Place d'échange : d'abord 100 % Discord (#123), dans l'app seulement si elle est utilisée (#124). aUEC uniquement, jamais d'argent réel. |
| 24/12 | Langues : français, anglais, allemand, espagnol, chinois. Tout nouveau texte s'écrit en français et doit être traduit à chaque push sur `PROD`. |
| 24/12 | Les phrases à **dire** à la commande vocale restent en français dans toutes les langues : la reconnaissance n'écoute que le français. |
| 23/12 | Site vitrine dans un conteneur Docker, déployé avec Portainer. |
| 23/12 | Projet gratuit : pas de version payante, pas de publicité (la licence du SDK l'interdit, #9). |
| 23/12 | Les fonctions hors licence du SDK (macro Star Map, réinitialisation de la vue, anti-AFK) sont signalées clairement ; leur sort est à trancher avant de contacter CIG (#10). |
| 20/12 | Anti-AFK : ouvre et referme la mobiGlas, au lieu de bouger la souris. |
| 20/12 | Hathor : le joueur coche lui-même les étapes ; réapparition à 45 min, alerte 5 min avant, son sur l'iPad. |

## Les conversations

### « Analyse du projet GitHub » (19 → 24/12)
- **Nav** : macro qui cherche un lieu dans la Star Map et trace la route, assistant de configuration, catalogue de lieux, favoris et dossiers, Star Map 3D. Bug du « - » tapé « 6 » corrigé (disposition du clavier).
- **Énergie** : répartition inspirée de GameGlass.
- **Hathor** : suivi des étapes et minuteur, puis PAF et OLP en 3D refaits d'après photos, tir laser d'une minute, guide avec les minerais. Confirmé par Léo : « tout fonctionne ».
- **Minage** : lecture à l'écran de la signature de scan (demandé pour le MOLE, écran 2K en plein écran).
- **Blueprints** : comment obtenir ceux qu'on n'a pas (v0.2.67).
- **Tuiles du bas** : route directe (v0.2.68).

### « Star Citizen LIVE » (20 → 24/12)
- Dossier du jeu trouvé aussi dans `\Jeux\StarCitizen` et quand on donne le dossier `LIVE`.
- Issues #3 à #17 : idées, prompts prêts à copier et suivi dans GitHub Projects.
- Site vitrine FR/EN et [plan marketing](plan-marketing.md).
- App en 5 langues, puis fenêtre du PC et menu de l'icône (v0.2.66).
- Discord, guilde et place d'échange : plan et issues #122 à #124. **Rien n'est créé sur Discord ni chez RSI.**

### « Système Jean Bot Star Citizen » (24/12)
- Point de départ : le système d'un youtubeur appelé « Jean Bot » (nom dicté à l'oral). Recherche faite, rien trouvé.
- **Commande vocale** pour toutes les macros : « OK, lance la navigation vers Everus » (`bridge/src/voice.rs`, `web/voice.js`).
- Règle « PROD sert de test » écrite dans `CLAUDE.md`, et création de ce fichier.

## En attente

**À essayer en jeu**
- [ ] Voix Jessica et Pierre (choix de Léo, 27/12) : en plus des dix voix, dites par Piper (`bridge/src/piper.rs`), un programme à part, car sherpa-onnx 2 ne sait plus transformer un texte en sons pour ces voix. Installation et phrases essayées sur un Windows de GitHub ; jamais entendues en jeu. Si leur modèle change chez sherpa-onnx, relancer le test `jessica_and_pierre`.
- [ ] Nouvelle structure : essayée en démo seulement ; la connexion par étapes et l'ouverture du minage au poste sont à voir avec le vrai jeu.
- [ ] Tuile *Hangar · Appeler* et « OK, appelle le hangar » (Alt gauche + N) : essayées en démo seulement.
- [ ] Commande vocale : jamais essayée avec un vrai micro ni sous Windows. Point le plus incertain : les noms de lieux anglais prononcés à la française.
- [ ] Route directe depuis les tuiles du bas : essayée en mode démo seulement au moment de la livraison.
- [ ] Minage (#15) : Léo voulait l'essayer avant de le fusionner. Le code **est déjà dans `PROD`** ; aucun essai en jeu n'a été retrouvé.
- [ ] Ouverture automatique du Minage (#156, 25/12) : seulement assis, dans un vaisseau ou véhicule de minage (Prospector, MOLE, Golem, ROC) et si le mode dure 1,5 s. Publié le 25/12. Le mode « scan » existe dans les tourelles et sièges copilote de tous les vaisseaux. À confirmer en jeu.
- [ ] Véhicule absent des données du jeu (#158, 25/12) : assis au volant d'un Ursa, le jeu n'envoie aucun véhicule. StarOS le déduit du nom du siège (`RSI_URSA_ROVER_SCITEM_SEAT_PILOT_…`) après 1,5 s ; vitesse et état restent inconnus. Publié le 25/12. À confirmer en jeu, et à vérifier avec les autres véhicules terrestres.
- [ ] Soin d'urgence (#159, demande d'un joueur, 26/12) : tuile à pied, touche 4, clic gauche, touche 1, délai rapide / moyen / lent. Les durées (1,8 / 3 / 4,8 s en tout) sont estimées : à ajuster en jeu. Pas de phrase vocale, car un clic déclenché par erreur peut tirer. Le personnage 3D joue le soin (`web/character-heal.js`) tant que la suite tourne ; le jeu ne dit pas si le soin a vraiment eu lieu. Publié le 26/12 (0.2.79).
- [ ] Animation de tir (#160, Alexis, 26/12) : flammes et traînées aux canons du vaisseau 3D (`web/gunfire.js`). Le jeu n'envoie pas de tir, seulement le recul prévu pour les manettes à retour de force (`force_feedback.gunfire`, 0 à 1) : ni le canon, ni le nombre de tirs. À confirmer en jeu : est-il envoyé sans manette de ce type, et pour quelles armes (laser, balistique, missiles, tourelles) ? Le journal de StarOS écrit une ligne « tir » par rafale (vaisseau, durée, recul maximal). La place des canons est dans l'option `guns` de `web/models/*.json`, écrite par `tools/guns/pick.py` : la relancer après avoir changé un modèle. Aucun canon n'est dessiné sur la Vulture ni sur le Talon Shrike.
- [ ] Images des blueprints (#168, Alexis, 27/12) : `bridge/src/blueprint_images.rs`, par le nom de l'objet sur starcitizen.tools. Deuxième recherche plus souple (#169) quand le nom diffère : 151 noms sur 167 essayés ont une image ; le reste, surtout des composants, n'a pas été trouvé ou n'a pas de photo sur le wiki. On cherche toute la liste, jamais les seuls blueprints reçus, pour ne pas dire au wiki ce que le joueur possède. À confirmer en jeu.
- [ ] Fenêtre du PC traduite : vue dans un navigateur, pas sous Windows.
- [ ] Voix améliorée (#125, #126) : essayée avec des voix de synthèse et du bruit, jamais avec un vrai micro ni sous Windows. Le 25/12, sherpa-onnx a remplacé l'archive de reconnaissance sous la même adresse (poids à part, `encoder.int8.weights`) : StarOS la refusait. Corrigé le 26/12 ; si cela se reproduit, comparer à leur `checksum.txt`, relancer le test `says_and_hears`, puis changer taille et empreinte dans `speech.rs`. Héberger nos copies l'éviterait (à décider).

**À faire ou à décider**
- [ ] Modèles 3D par constructeur (choix d'Alexis, 25/12) : Crusader (#49 à #53), Drake (#54, #55, #57 à #61) et Esperia (#63 à #67) terminés sur `feature/alexis`, publiés le 25/12. Reste chez Drake : Dragonfly et MULE. Constructeur suivant dans la liste des issues : Gatac (#68 à #71).
- [ ] Véhicules terrestres en 3D (demande d'Alexis, 25/12) : Tumbril terminé sur `feature/alexis` (Cyclone #135, Nova #136, Storm #137), puis les RSI Ursa (#139 : Rover, Fortuna, Medivac), publiés le 25/12 (0.2.75). Famille Anvil (#138 : trois Ballista, Centurion, Spartan) publiée le 25/12. Suite : #140 à #152.
- [ ] Alertes du personnage (#153, Alexis, 25/12) : jouées par le personnage 3D à la place des encarts. Publié le 25/12 (0.2.75) ; à essayer en jeu (froid, chaleur, vide). Bras qui passaient dans le dos sur l'air irrespirable (#157) : corrigé, publié le 25/12.
- [x] iPad (25/12), publié (0.2.76) : bande vide en bas de l'écran (#155), confirmé sur un vrai iPad, et message à la place d'un écran noir au démarrage (#154).
- [ ] Structure de l'app (#132) : développée et publiée le 25/12 (navigation, Vol, connexion, tuiles, réglages, première ouverture). À essayer sur un vrai iPad et avec le jeu. La mention « projet non officiel » n'est plus sur chaque page : elle est sur l'écran de connexion, à la première ouverture et dans *Réglages › Aide et à propos* (choix proposé, pas encore confirmé).
- [ ] Cinq idées choisies par Alexis (26/12), développées sur `feature/alexis` : alertes de combat (#161), gains par session (#162), état du serveur du jeu (#163), aide après une mort (#164), rendez-vous de groupe (#120). S'y ajoute le lieu des membres sur la carte (#165). À essayer en jeu ; on ne sait pas encore quand le jeu allume MISL, HIT et PROX (le relais note chaque nouvel état dans son journal, « voyant »). Publié le 26/12 (0.2.81), serveur StarOS à jour. L'état du serveur du jeu demande l'option *Game Telemetry Debug Info*.
- Essais : en mode démo, le relais lit `demo-staros-online.json`, pas `staros-online.json`. Sans ce fichier, il parle au vrai serveur StarOS : toujours y mettre l'adresse d'un serveur local avant d'essayer le groupe.
- [ ] Traduction automatique : le secret GitHub `ANTHROPIC_API_KEY` (API payante) n'est pas renseigné. Sans lui, le build liste les textes manquants sans les traduire : il faut demander à Claude de les écrire. À jour au 24/12 (0 manquant).
- [ ] Discord : le plan (`docs/discord-guilde.md`) et le prompt de création (`docs/prompt-discord.md`) sont sur la branche `claude/funny-allen-3i4apq`, pas sur `PROD`. Il manque la date de la première sortie.
- [ ] Énergie complète comme GameGlass (toutes les colonnes, vrai nombre de crans par vaisseau) : attendait le fichier `.xml` de GameGlass et une capture de l'écran d'énergie du F7. À comparer d'abord avec ce qu'Alexis a fait depuis.
- [ ] Site vitrine : proxy qui le publie, question restée sans réponse.
- [ ] Contact avec CIG (#10) : rien d'envoyé.

## D'où vient ce récap

Écrit le 24/12/2026 à partir des résumés et des derniers échanges de ces conversations, de `git log` et des issues. Les échanges n'ont pas été relus mot à mot : un détail du début (19 au 23/12) peut manquer. Les conversations d'Alexis et celles hors de Claude Code n'y sont pas.
