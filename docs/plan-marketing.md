# Plan marketing StarOS

> Objectif : **faire installer StarOS par un maximum de joueurs**, gratuitement, en dépensant le moins possible (idéalement 0 €), et en restant en règle avec CIG.
> Rédigé le 23/12/2026. Les chiffres marqués *(hypothèse)* sont des ordres de grandeur, pas des promesses.

---

## 1. En une page

| | |
|---|---|
| **Message** | « Ton cockpit Star Citizen sur ton iPad. Gratuit, open source, basé sur le SDK officiel. » |
| **Cible n°1** | Joueurs francophones qui ont un iPad ou une tablette (pilotes, mineurs, joueurs de Pyro et de Hathor) |
| **Cible n°2** | Communauté internationale, en anglais, **une fois l'app traduite** |
| **Base** | Site (fait, `site/`) + Discord (#8) + une vidéo de démo de 60 à 90 s |
| **Canaux** | Reddit, Spectrum, Discords de la communauté, créateurs de contenu, clips courts |
| **Budget** | 0 €. En option : nom de domaine (~10 €/an) |
| **À ne pas faire** | Publicité **dans** l'app ou sur le site, sponsor, contenu payant : interdits par la licence du SDK (voir #9) |
| **Mesure** | Téléchargements des Releases GitHub, membres Discord, étoiles GitHub |

---

## 2. Positionnement

**Ce qui rend StarOS unique** (à répéter partout) :
1. **Gratuit pour toujours**, sans compte. Les apps de « button box » sur tablette sont souvent payantes.
2. **Basé sur le SDK de télémétrie officiel de CIG** : l'app *voit* le jeu (vitesse, boucliers, carburant, mode SCM/NAV) au lieu d'être une simple télécommande de touches.
3. **Le vaisseau en 3D qui vit** : portes, train, bouclier hexagonal, caméra qui suit. C'est l'image qui accroche.
4. **Des outils de joueurs** : Star Map 3D avec route en un appui, suivi Hathor, hangar, minage (bientôt).
5. **Transparent et open source** : on dit clairement ce qui est officiel et ce qui ne l'est pas.

**Phrase d'accroche courte** : « Ton iPad devient le cockpit de ton vaisseau. »
**Version anglaise** : "Turn your iPad into your ship's cockpit."

---

## 3. Avant de communiquer (semaines 0 et 1) : la checklist

On n'a qu'une seule première impression. Un joueur qui installe, galère et désinstalle ne revient pas, et le dit sur Reddit.

| # | Tâche | Qui | Statut |
|---|---|---|---|
| 1 | **Version stable en PROD**, testée sur au moins 2 PC différents (le tien + celui d'Alexis ou d'un ami) | Léo + Alexis | à faire |
| 2 | **Site en ligne** : fusionner `site/` dans PROD, puis *Settings › Pages › Source : GitHub Actions* | Léo | prêt, à activer |
| 3 | **Discord créé** (plan : [discord-guilde.md](discord-guilde.md)), lien mis dans le site (`data-discord` dans `site/index.html` et `site/en/index.html`) | Alexis | #8 |
| 4 | **Vidéo de démo** de 60 à 90 s : iPad à côté de l'écran, en jeu (voir §6) | Léo | à faire |
| 5 | **Décision sur les fonctions hors licence** (macros, anti-AFK) avant la sortie publique. Elles sont signalées sur le site, mais à décider si on les garde dans la version publique | Léo + Alexis | #10 |
| 6 | **Adresse de contact du projet** (support + vie privée), exigée par la licence du SDK. Une adresse dédiée, pas une adresse perso | Léo | à faire |
| 7 | **Avertissement Windows SmartScreen** : l'installeur n'est pas signé, Windows affichera « Windows a protégé votre ordinateur ». À expliquer sur le site, et à régler à terme (signature de code gratuite pour l'open source, par exemple via SignPath Foundation : à vérifier) | Léo | à faire |
| 8 | **Bouton « Signaler un bug »** (#11), pour que les retours arrivent au bon endroit | Alexis | #11 |
| 9 | **Lien de téléchargement direct** : le workflow publie maintenant aussi `StarOS-Setup.exe` (nom fixe), utilisé par le bouton du site. À vérifier au prochain build de PROD | Léo | fait, à vérifier |

---

## 4. Le calendrier (8 semaines)

### Phase 1 : lancement francophone (semaines 1 à 3)
**Objectif :** 100 premiers utilisateurs FR et 50 membres Discord *(hypothèse)*. Surtout : récolter les bugs et les retours.

| Semaine | Action |
|---|---|
| S1 | Discord ouvert à 10-20 amis et membres d'orgs : bêta fermée, on corrige |
| S2 | **Post de lancement** sur r/starcitizen_fr et dans les Discords FR de la communauté (avec l'accord de leurs modérateurs), plus un post sur Spectrum (section française) |
| S2 | Vidéo de démo sur YouTube, plus 2 ou 3 clips courts (TikTok, YouTube Shorts) |
| S3 | Contacter **5 à 10 créateurs FR** (YouTube, Twitch) avec un message personnalisé (§7) |
| S3 | Premier **journal des nouveautés** sur Discord : montrer que le projet bouge |

### Phase 2 : international (semaines 4 à 8)
**Prérequis : l'app en anglais.** Aujourd'hui l'interface est en français : un joueur anglophone qui l'installe repart. Le site est déjà bilingue, l'app non. → **nouvelle issue à créer : « Traduire l'app en anglais (i18n) »**.

| Semaine | Action |
|---|---|
| S4-S5 | Traduction de l'app (FR/EN au choix dans les Réglages) |
| S6 | **Post de lancement sur r/starcitizen** (le plus gros canal) : vidéo d'abord, texte court, pas de ton publicitaire. Vérifier les règles de la barre latérale avant de poster |
| S6 | Post Spectrum (section anglaise), demande d'ajout à la liste des outils communautaires du wiki (starcitizen.tools, page « Star Citizen resources megalist ») |
| S7 | Contacter des créateurs EN orientés guides ou outils |
| S8 | Bilan : chiffres, retours, ce qui a marché. On ajuste |

### Ensuite : le rythme continu
- **Une mise à jour visible toutes les 2 à 3 semaines**, annoncée avec un GIF ou un clip.
- **Coller aux temps forts du jeu** : sorties de patch, événements Free Fly (beaucoup de nouveaux joueurs), nouvelles activités. Un patch qui ajoute un contenu, c'est l'occasion d'un module StarOS (#16) et d'un post.
- **Événements communautaires** : le speedrun Hathor (#6) est un prétexte naturel pour faire parler de StarOS.

---

## 5. Les canaux, par ordre de priorité

| Canal | Pourquoi | Format qui marche | Attention |
|---|---|---|---|
| **Reddit** r/starcitizen (EN), r/starcitizen_fr (FR) | Là où les joueurs découvrent les outils | Vidéo ou GIF en premier, titre factuel (« J'ai fait une app gratuite qui met ton vaisseau en 3D sur iPad »), réponses à tous les commentaires | Règles d'autopromotion à lire avant. Un seul post de lancement, puis des posts seulement pour de vraies nouveautés |
| **Spectrum** (forum officiel RSI) | Public engagé, CIG lit | Post détaillé avec captures et lien | Rester factuel, pas de promesse |
| **Discords de la communauté** (orgs FR, serveurs de joueurs) | Bouche-à-oreille, joueurs qui jouent en groupe | Demander aux admins avant de poster, proposer une démo en vocal | Ne jamais spammer |
| **Créateurs de contenu** | Une vidéo d'un créateur vaut plus que 10 posts | Message perso, build prêt à tester, aide à l'installation en direct | Ne rien payer, ne rien promettre en échange (licence : pas de sponsor) |
| **Clips courts** (TikTok, Shorts, Reels) | Le vaisseau 3D qui bouge en même temps que le jeu, c'est très visuel | 15 à 30 s, écran partagé jeu + iPad, sans voix-off obligatoire | Un clip par fonction |
| **Notre Discord** | Garder les utilisateurs et les transformer en ambassadeurs | Annonces, #captures, #idées | C'est là que se fait la fidélité |
| **GitHub** | Crédibilité (open source), retours techniques | README clair, Releases avec notes | Les issues sont publiques : rien de confidentiel |

---

## 6. Contenus à produire

### La vidéo de démo (60 à 90 s), plan par plan
1. **0-5 s** : plan large, iPad posé à côté du clavier, le vaisseau 3D tourne. Texte : « Ton cockpit Star Citizen sur iPad ».
2. **5-20 s** : on monte à bord, la caméra de l'iPad vole jusqu'au vaisseau. Appui sur *Allumer* : le vaisseau s'allume dans le jeu ET sur l'iPad.
3. **20-35 s** : portes, train, lumières depuis l'iPad, en écran partagé avec le jeu.
4. **35-50 s** : Star Map 3D, on choisit une destination, *Tracer la route*, le quantum se lance, le vaisseau avance sur la carte.
5. **50-65 s** : énergie (presets), puis Hathor (le site en 3D et le minuteur).
6. **65-80 s** : « Gratuit. Open source. » + adresse du site + Discord.

Capture en 1080p minimum, iPad filmé ou capturé (enregistrement d'écran de l'iPad + capture du jeu, montés côte à côte).

### Les clips courts (un par semaine)
« Le bouclier qui prend les coups du bon côté », « Tracer une route en un appui », « Mon hangar se souvient où j'ai laissé mon vaisseau », « Hathor : le minuteur qui te dit quand les cailloux reviennent », « Le scan de minage décodé » (quand le minage sera en PROD).

### Les captures
Déjà faites pour le site (`site/img/`). À refaire en vrai jeu (pas en démo) pour les posts : plus crédible.

---

## 7. Textes prêts à poster

### Post Reddit / Spectrum (FR)
> **J'ai créé une app gratuite qui transforme ton iPad en cockpit pour Star Citizen**
>
> Salut ! Avec un ami, on développe StarOS sur notre temps libre : une app compagnon qui affiche ton vaisseau en 3D sur ton iPad et le commande d'un doigt (portes, train, lumières, SCM/NAV, énergie). Elle utilise le SDK de télémétrie officiel de CIG, donc elle suit le jeu en direct : vitesse, boucliers, carburant, mode de vol.
>
> Il y a aussi une Star Map 3D (route en un appui), un suivi Hathor avec minuteur, un hangar qui retient où tu as laissé tes vaisseaux, et une vue à pied.
>
> C'est gratuit, sans compte, open source, et tout reste sur ton réseau local. Certaines fonctions (route, énergie) simulent des touches clavier : c'est indiqué clairement sur le site.
>
> 🔗 Site : <lien> · Discord : <lien>
> On cherche des retours, des bugs et des idées !

### Post Reddit / Spectrum (EN)
> **I made a free app that turns your iPad into a cockpit for Star Citizen**
>
> Hi! A friend and I build StarOS in our spare time: a companion app that shows your ship in 3D on your iPad and controls it with one finger (doors, gear, lights, SCM/NAV, power). It uses CIG's official telemetry SDK, so it follows the game live: speed, shields, fuel, flight mode.
>
> There's also a 3D Star Map (one-tap route), a Hathor tracker with timer, a hangar that remembers where you left your ships, and an on-foot view.
>
> Free, no account, open source, and everything stays on your local network. Some features (route, power) simulate key presses: that's clearly stated on the site.
>
> 🔗 Website: <link> · Discord: <link>
> Feedback, bugs and ideas welcome!

### Message à un créateur de contenu (FR)
> Salut <nom>, je suis Léo, je développe avec un ami StarOS, une app gratuite et open source qui affiche ton vaisseau Star Citizen en 3D sur iPad et le commande (SDK de télémétrie officiel). Je pense que ça pourrait plaire à ta communauté, surtout <fonction qui colle à sa chaîne : Hathor, minage, exploration…>. Si tu veux tester, je peux t'aider à l'installer en 10 min sur Discord. Aucune obligation, et rien à payer : c'est un projet de fans. Voici une vidéo de 1 min : <lien>.

### Annonce Discord (modèle de mise à jour)
> 🚀 **StarOS 0.2.xx**
> • <nouveauté 1 avec GIF>
> • <nouveauté 2>
> • Corrigé : <bug>
> La mise à jour se fait depuis la fenêtre StarOS (cadre *Mises à jour*). Merci à <pseudo> pour le signalement !

---

## 8. Mesurer (gratuit)

| Indicateur | Où le lire | Objectif à 8 semaines *(hypothèse)* |
|---|---|---|
| Téléchargements | API GitHub : `download_count` de chaque fichier des Releases | 500 |
| Membres Discord | Discord | 200 |
| Étoiles GitHub | Dépôt | 100 |
| Visites du site | GitHub Pages n'a pas de statistiques. Option : un compteur respectueux de la vie privée et gratuit pour les projets non commerciaux (GoatCounter par exemple, à vérifier) | à suivre |
| Retours | Issues GitHub, #bugs, #idées | — |

Le bilan se fait toutes les 2 semaines, dans un commentaire de l'issue #9.

---

## 9. Budget

| Poste | Coût |
|---|---|
| Site (GitHub Pages), Discord, GitHub, Reddit, Spectrum, clips | **0 €** |
| Nom de domaine (optionnel, ex. `staros.fr` si libre) | ~10 €/an |
| Signature de code Windows | 0 € si programme open source accepté, sinon plusieurs centaines d'euros par an : pas maintenant |
| Publicité payante (Reddit Ads, etc.) | **Pas recommandé** : ça coûte, et le bouche-à-oreille dans cette communauté marche mieux. Si un jour : petit test, et seulement pour promouvoir l'outil gratuit, jamais de pub dans l'app |

---

## 10. Risques et parades

| Risque | Parade |
|---|---|
| Joueurs inquiets d'un ban à cause des macros | Transparence (page du site), décision claire sur l'anti-AFK et les macros (#10), mettre en avant ce qui passe par le SDK officiel |
| CIG demande de retirer quelque chose | Contact ouvert avant la promo internationale (#10). Réagir vite et poliment |
| Trop de demandes de support pour 2 personnes | FAQ sur le site, salon #installation avec épinglés, modèle de bug, priorités |
| Mauvaise première impression (bug à l'installation, SmartScreen) | Checklist du §3, bêta fermée en S1 |
| Un patch casse une fonction | Annoncer vite sur Discord, corriger, et en faire un message positif (« corrigé en 24 h ») |
| Essoufflement | Rythme réaliste (1 mise à jour visible toutes les 2-3 semaines), les idées de la communauté guident la suite |

---

## 11. Qui fait quoi (proposition)

| Léo | Alexis |
|---|---|
| Site, vidéo, posts Reddit/Spectrum, contact CIG | Discord (création, modération), bouton bug, journal des nouveautés |
| Créateurs FR | Créateurs EN, traduction de l'app |

À ajuster ensemble.
