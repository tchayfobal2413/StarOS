# StarOS : consignes pour Claude

## PROD sert de branche de test

Décision de Léo (24/12/2026) : le projet n'a que 2 utilisateurs, donc on teste directement en PROD.

- Un changement demandé et vérifié est poussé sur `PROD`, sans build de test ni installeur en zip à part. Les deux utilisateurs le reçoivent par la mise à jour intégrée de StarOS.
- Avant de pousser : `cargo test` dans `bridge/`, et `cargo check --target x86_64-pc-windows-gnu` si du code propre à Windows a changé (il faut `protobuf-compiler` et `gcc-mingw-w64-x86-64`).
- Un push sur `PROD` qui touche `bridge/`, `web/`, `installer/` ou `tools/i18n/` publie une nouvelle version. Suivre le build jusqu'à la release, et dire ce qui n'a pas pu être essayé (micro, jeu, Windows).
- Jamais de push forcé sur `PROD`.
- À revoir quand il y aura plus d'utilisateurs : Léo veut alors des branches de test.

## Mémoire du projet

- Lire `docs/memoire.md` au début d'une conversation : décisions prises, conversations passées, chantiers en attente.
- Le compléter quand une décision est prise ou qu'un chantier change d'état. Dépôt public : aucune info personnelle, aucun secret.
