# Overlay LoL

Les stats des joueurs par-dessus League of Legends, à la manière de Porofessor. Projet séparé de StarOS, pour usage personnel.

- **Tableau des 10 joueurs** : rang, forme récente, résultats sur le champion joué, séries. Il s'ouvre seul au début de la partie et se ferme à 1 min 30. `Ctrl+F9` l'affiche ou le masque.
- **Barre de tes stats** : KDA, CS par minute, participation aux kills, vision. Visible toute la partie.

## Lancer

1. Installer [Python](https://www.python.org/downloads/) 3.11 ou plus.
2. Dans LoL, *Options › Vidéo* : mode **Sans bordure**. En plein écran exclusif, aucune fenêtre ne peut passer devant le jeu.
3. Double-cliquer sur `lancer.bat`. Le premier lancement télécharge PyQt6.

`lancer.bat --demo` montre l'overlay avec une fausse partie. Le carré jaune près de l'horloge sert à déplacer les fenêtres ou à quitter.

Si le client LoL n'est pas trouvé : `lancer.bat --dossier "D:\Riot Games\League of Legends"` (retenu ensuite).

## D'où viennent les données

Des deux API locales de Riot, en lecture seule : la partie en cours (port 2999) et le client LoL. Pas de clé, pas de lecture de la mémoire du jeu, rien d'envoyé sur Internet par l'overlay.

- L'API du client LoL n'est **pas officiellement prise en charge** par Riot pour les applications tierces : une mise à jour peut la casser. Riot demande d'enregistrer les produits qui s'en servent sur son [portail développeur](https://developer.riotgames.com/docs/lol).
- Un pseudo masqué par le jeu reste masqué, et les délais des sorts ennemis ne sont pas suivis : les [règles de Riot](https://support-developer.riotgames.com/hc/en-us/articles/22698698001939-League-of-Legends) l'interdisent.

## Tests

`python -m pytest` (demande `pytest` et `openssl`).
