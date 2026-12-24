# Discord et guilde StarOS

> Un serveur, deux rôles : le **support du projet** et une **guilde ouverte à tous les joueurs**, utilisateurs de StarOS ou non.
> La guilde fait venir des joueurs, et StarOS se montre de lui-même dans les sorties (iPad en vocal, captures, démo en direct).
> Création du serveur : issue #8. Ce document en donne le plan, prêt à appliquer.

*Statut : proposition. Ni le serveur ni l'org n'existent encore.*

## 1. Pourquoi une guilde

- **Une guilde se recommande toute seule** : les joueurs invitent leurs amis pour remplir un équipage. Un outil seul se partage peu.
- **StarOS se montre en jeu** : à chaque sortie, quelqu'un a l'app sur l'iPad. C'est la meilleure démo possible, et elle ne coûte rien.
- **Pas de favoritisme** : l'app n'est pas obligatoire. On demande seulement d'être sympa.

**Le risque n° 1, c'est une guilde vide**, qui donne une image pire que pas de guilde du tout. Règle de départ : **au moins 1 sortie organisée par semaine pendant 8 semaines**, à jour et heure fixes (*hypothèse : vendredi ou samedi 21 h*). On ouvre au public seulement quand le planning tient.

## 2. Structure du serveur

Nom : **StarOS · Guilde & App**. Description : « Guilde Star Citizen ouverte à tous + support de l'app StarOS. Projet de fans, non affilié à Cloud Imperium Games. »
Pas de logo ni d'image du jeu : icône StarOS uniquement.

### Accueil
| Salon | Usage |
|---|---|
| `#bienvenue` | Message d'accueil, règlement, liens (site, GitHub, org RSI) |
| `#choisis-tes-rôles` | Rôles en libre-service (Discord : *Intégration › Questions*) |
| `#annonces` | Sorties prévues, nouvelles versions (lecture seule) |

### Guilde
| Salon | Usage |
|---|---|
| `#planning-sorties` | Un événement Discord par sortie (heure, activité, vaisseaux, places) |
| `#cherche-équipage` | LFG spontané : « 2 places sur une Prospector, minage Aaron Halo, maintenant » |
| `#minage` `#hathor-valakkar` `#cargo-commerce` `#combat-pvp` `#exploration` | Un salon par activité |
| `#captures` | Screens et clips (aussi la matière pour les réseaux) |
| `#discussion` | Libre |
| 🔊 `Briefing` `Flotte 1` `Flotte 2` `Bar de Port Olisar` (détente) | Vocal |

### StarOS (l'app)
| Salon | Usage |
|---|---|
| `#versions` | Webhook GitHub Releases : chaque build PROD y est annoncé automatiquement |
| `#aide-installation` | Support (forum Discord : un fil par problème) |
| `#bugs` | Forum ; on y renvoie vers « Signaler un bug » dans l'app |
| `#idées` | Forum avec réactions pour voter |
| `#testeurs` | Visible avec le rôle Testeur : builds en avance, retours |

### Langues
Pour démarrer : **FR principal + `#english`**. On ouvre `#deutsch`, `#español`, `#中文` quand au moins 5 membres actifs parlent la langue. Sinon on obtient des salons vides.

## 3. Rôles

| Rôle | Comment | Effet |
|---|---|---|
| **Fondateur** (Léo, Alexis) | Manuel | Admin |
| **Officier** | Manuel, membres fiables | Organise les sorties, modère |
| **Membre** | Automatique après le règlement | Accès normal |
| **Testeur** | Sur demande | `#testeurs`, builds en avance |
| **Mineur, Hathor, Cargo, Combat, Explorateur** | Libre-service | Mentionné pour les sorties de cette activité |
| **FR, EN, DE, ES, 中文** | Libre-service | Langues parlées |
| **Utilisateur StarOS** | Libre-service | Juste pour savoir qui a l'app (pas de privilège) |

## 4. Organisation RSI (côté jeu)

- **Nom** : StarOS · **Tag** : `STAROS` (à vérifier sur robertsspaceindustries.com, il doit être libre).
- **Type** : Organisation, ouverte au recrutement, pas d'exclusivité (les membres gardent leur org principale en affiliés).
- **Activités** : principale Social, secondaire Minage/Ressources.
- **Description** : « Guilde francophone et internationale ouverte à tous, sorties hebdomadaires en groupe. Née autour de StarOS, app gratuite de fans (non affiliée à CIG). Discord : lien »
- Rangs calqués sur Discord : Fondateur, Officier, Membre, Recrue.

## 5. Règlement (à coller dans `#bienvenue`)

> **Bienvenue sur StarOS !** Guilde Star Citizen ouverte à tous, et maison de l'app StarOS.
> 1. Respect, pas d'insultes ni de discriminations.
> 2. Pas de pub sans accord des fondateurs.
> 3. Pas de triche, d'exploit ni de vente de comptes ou d'objets contre de l'argent réel.
> 4. Le PvP, c'est dans les sorties PvP. On ne piège pas les membres de la guilde.
> 5. Les bugs de l'app vont dans `#bugs`, pas en MP.
> StarOS est un projet de fans gratuit, **non affilié à Cloud Imperium Games**. Star Citizen est une marque de Cloud Imperium Games.
> ✅ Réagis à ce message pour accepter et accéder au serveur.

## 6. Message d'annonce d'ouverture

**FR**
> 🚀 **La guilde StarOS ouvre ses portes !** Sorties en groupe chaque semaine (minage, Hathor, cargo, combat), équipages pour tous les niveaux, ambiance détente. Ouvert à tous les joueurs, pas besoin d'avoir l'app. Et si tu veux voir ton vaisseau en 3D sur iPad pendant la sortie, StarOS est gratuit. Discord : <lien> · Org RSI : STAROS

**EN**
> 🚀 **The StarOS guild is open!** Weekly group ops (mining, Hathor, cargo, combat), crews for every level, chill vibes. Open to every player, the app isn't required. And if you want your ship in 3D on your iPad during the op, StarOS is free. Discord: <link> · RSI org: STAROS

## 7. Lien avec l'app (plus tard, à décider)

- Bouton **« Rejoindre la guilde »** dans Réglages › Groupe et sur le site (`data-discord`).
- Idée : annoncer une sortie depuis l'iPad (module Groupe) vers `#planning-sorties` par webhook. Ça pose une question de sécurité : le webhook ne doit pas être dans le code public, il faudrait un petit service. À étudier, rien n'est lancé.

## 8. Lancement en 4 étapes

1. **Semaine 0** : créer le serveur et l'org RSI, appliquer ce plan, brancher le webhook GitHub Releases sur `#versions`.
2. **Semaines 1-2** : entre amis (10-20 personnes), 2 sorties tests, ajuster les salons.
3. **Semaine 3** : annonce publique en même temps que le post de lancement de l'app (voir `plan-marketing.md`, S2-S3).
4. **Ensuite** : 1 sortie par semaine minimum, captures des sorties sur `#captures`, puis partagées en clips.

**Mesure** : membres actifs par semaine (pas le total), participants par sortie (objectif *hypothèse* : 6+ à 8 semaines), nombre de membres qui installent StarOS (rôle Utilisateur StarOS).
