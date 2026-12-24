# Site vitrine StarOS

Le site public de StarOS : une page en français (`index.html`) et sa version anglaise (`en/`), en HTML et CSS, sans étape de construction. Il tourne dans un petit conteneur nginx (environ 50 Mo, quelques Mo de mémoire), à côté du conteneur `server/` déjà en place.

## Déployer avec Portainer

1. **Stacks › Add stack**, nom `staros-site`, méthode **Repository**.
2. Dépôt `https://github.com/tchayfobal2413/StarOS` (public, sans identifiants), référence `refs/heads/PROD`, chemin du compose `site/docker-compose.yml`.
3. **Deploy the stack**. L'image est construite sur la machine en quelques secondes.
4. Vérifier sur le serveur : `curl http://127.0.0.1:8091/health` doit répondre `ok`.
5. Publier le site en HTTPS par le proxy de la machine, vers `http://127.0.0.1:8091`. Avec Apache, comme pour `server/` :

   ```apache
   <VirtualHost *:80>
       ServerName site.exemple.fr
       ProxyPreserveHost On
       ProxyPass        / http://127.0.0.1:8091/
       ProxyPassReverse / http://127.0.0.1:8091/
   </VirtualHost>
   ```

   puis `sudo certbot --apache -d site.exemple.fr`. Le domaine reste à choisir : `staros.dev-board.cloud` sert déjà l'API du serveur.

Si le port 8091 est pris, change le premier `8091` dans `docker-compose.yml` et dans le proxy.

**Mise à jour** : après un push sur PROD, *Pull and redeploy* dans la stack (ou active *GitOps updates* pour que Portainer le fasse tout seul). Le conteneur ne garde aucune donnée : rien à sauvegarder.

## Modifier le site

- Textes : `index.html` (FR) et `en/index.html` (EN). Les deux pages ont la même structure : une modification se fait dans les deux.
- Lien Discord : mettre l'invitation dans `data-discord=""` du bouton `#discord`, dans les deux pages. Le bouton devient alors « Rejoindre le Discord ».
- Captures : `img/*.webp`, 1600 × 1200, prises sur la démo du relais (`staros-bridge --demo`) avec un iPad 1366 × 1024.
- Le bouton *Télécharger* pointe vers `releases/latest/download/StarOS-Setup.exe`, publié par le build de PROD (`.github/workflows/bridge.yml`).

Essai en local : `docker compose up -d --build` dans ce dossier, puis http://127.0.0.1:8091.
