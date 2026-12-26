# Serveur StarOS

Le petit serveur commun aux joueurs qui utilisent StarOS : la carte partagée, les amis et les groupes. Il est facultatif, StarOS marche sans lui. Une API en Rust, une base SQLite, un conteneur Docker (environ 120 Mo, quelques Mo de mémoire).

## Ce qu'il reçoit

- Un lieu, quand un joueur appuie pour l'ajouter : nom (celui que donne le jeu), type, planète et système.
- Un pseudo, des amis et un groupe, si le joueur crée un profil. Pas de mot de passe, pas de compte RSI ; seule l'empreinte de la clé du profil est gardée.
- Dans un groupe, les étapes cochées et les minuteurs lancés dans StarOS (Hathor et hangar exécutif), et si StarOS est ouvert.
- Dans un groupe, le lieu où un joueur dit être ou aller, choisi par lui dans StarOS, effacé après 2 heures.
- Dans un groupe, un lieu de rendez-vous choisi à la main sur la carte (son nom, qui l'a proposé et quand).

Rien d'autre de la télémétrie du jeu : ni position lue dans le jeu, ni vaisseau, ni identifiant du jeu. Les adresses IP servent à limiter les abus, une heure au plus et en mémoire. La page `/privacy` l'explique aux joueurs.

## Installation avec Cavalier

Il faut le sous-domaine `staros.dev-board.cloud` (celui que StarOS utilise par défaut, `DEFAULT_SERVER` dans `bridge/src/online.rs`) qui pointe vers le VPS : un enregistrement DNS `A` avec son adresse IP.

1. **Déployer une stack**, dépôt `https://github.com/tchayfobal2413/StarOS` (public, sans jeton), branche `feature/alexis` (`PROD` une fois le serveur passé en production). Le fichier trouvé est `server/docker-compose.yml`.
2. **Variables** : `ADMIN_TOKEN`, la clé de la page d'administration, cochée **Secret** (bouton **Générer**, à copier tout de suite : elle n'est plus réaffichée), et `CONTACT`, une adresse mail visible des joueurs.
3. **Déployer**. L'image est construite sur le VPS : la première fois prend quelques minutes.
4. Sur le serveur, onglet **Sites**, **Ajouter un site** : domaine `staros.dev-board.cloud`, cible `http://127.0.0.1:8090`, HTTPS **Let's Encrypt** avec la redirection. Puis **Obtenir un certificat**.
5. Vérifier `https://staros.dev-board.cloud/privacy`, puis *Réglages › Groupe* dans StarOS : la carte partagée doit afficher un nombre de lieux.

Mise à jour : **Redéployer** ; la base est gardée. À la suppression de la stack, garder les volumes pour ne pas la perdre. Le `.cavalierignore` à la racine du dépôt évite d'envoyer au VPS autre chose que ce dossier.

## Installation à la main, derrière Apache

Il faut Docker, Apache et le même enregistrement DNS.

1. Récupérer le dossier `server` :

   ```sh
   git clone --depth 1 --filter=blob:none --sparse -b feature/alexis https://github.com/tchayfobal2413/StarOS.git
   cd StarOS && git sparse-checkout set server && cd server
   ```

   (`-b PROD` une fois le serveur passé en production.)

2. Créer les réglages, puis renseigner `CONTACT` dans `.env` (une adresse mail visible des joueurs, pas forcément la tienne) :

   ```sh
   cp .env.example .env && chmod 600 .env
   sed -i "s/^ADMIN_TOKEN=.*/ADMIN_TOKEN=$(openssl rand -hex 32)/" .env
   nano .env
   ```

   `ADMIN_TOKEN` est la clé de la page d'administration : garde-la pour toi.

3. Démarrer (la première construction prend quelques minutes) :

   ```sh
   docker compose up -d --build
   curl http://127.0.0.1:8090/health
   ```

   La réponse doit être `ok`. Si le port 8090 est déjà pris, change le premier `8090` dans `docker-compose.yml` et dans l'hôte Apache.

4. Déclarer le site dans Apache, dans `/etc/apache2/sites-available/staros.conf` :

   ```apache
   <VirtualHost *:80>
       ServerName staros.dev-board.cloud
       ProxyPreserveHost On
       ProxyPass        / http://127.0.0.1:8090/ flushpackets=on timeout=120
       ProxyPassReverse / http://127.0.0.1:8090/
   </VirtualHost>
   ```

   ```sh
   sudo a2enmod proxy proxy_http && sudo a2ensite staros
   sudo apache2ctl configtest && sudo systemctl reload apache2
   ```

5. Certificat HTTPS (StarOS refuse une adresse sans `https`) :

   ```sh
   sudo certbot --apache -d staros.dev-board.cloud
   ```

   Accepte la redirection vers HTTPS. Certbot renouvelle ensuite le certificat tout seul.

6. Vérifier `https://staros.dev-board.cloud/privacy`, puis *Réglages › Groupe* dans StarOS : la carte partagée doit afficher un nombre de lieux. Pour un autre serveur, change l'adresse au même endroit.

Si un autre proxy (Cloudflare, par exemple) se trouve devant Apache, les limites par adresse porteront sur ce proxy : active `mod_remoteip` dans Apache.

## Corriger les lieux

`https://staros.dev-board.cloud/admin`, avec la clé `ADMIN_TOKEN`. Un lieu ajouté par un joueur est aussitôt sur la carte de tous, les plus récents en haut de la page ; tu peux corriger son nom, son type ou sa planète, ou le retirer. Un lieu retiré le reste, même si un joueur l'ajoute de nouveau ; *Supprimer* l'oublie. StarOS relit la carte toutes les 2 minutes.

## Entretien à la main

```sh
# Mise à jour
git pull && docker compose up -d --build
# Sauvegarde (à copier ailleurs que sur le VPS)
docker compose exec staros staros-server --backup /data/sauvegarde.db
docker compose cp staros:/data/sauvegarde.db "./staros-$(date +%F).db"
# Journal
docker compose logs -f
```

Ne garde pas les sauvegardes indéfiniment : elles contiennent les profils supprimés depuis. `docker compose down` arrête le serveur sans perdre la base ; `docker compose down -v` l'efface.

Un profil inutilisé depuis un an est effacé, et un groupe disparaît avec son dernier membre.

## Développement

```sh
cargo test
ADMIN_TOKEN=$(openssl rand -hex 32) CONTACT=moi@exemple.fr cargo run
```

`src/store.rs` : les lieux. `src/social.rs` : joueurs, amis, groupes. `src/live.rs` : les requêtes des joueurs et `GET /v1/events`, qui leur envoie chaque changement. StarOS accepte `http://127.0.0.1:8090` pour les essais sur la même machine. Côté PC, tout passe par `bridge/src/online.rs`.
