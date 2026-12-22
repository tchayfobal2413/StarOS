# Characters

- `antium.glb`: a soldier in Antium armour, modelled by hand for StarOS from public images
  (`node tools/antium/export.mjs`, sources in `tools/antium/`). No file, texture or logo of Star Citizen
  is used. The head under the helmet is drawn by hand too (`tools/antium/head.js`): a generic face,
  nobody's likeness. The helmet is a separate node on the head bone, so that the app can take it off.
- Wounds, breathing and gestures are computed over the clips by `web/character-pose.js`.
- Its skeleton and idle clips (idle, look around, breathe) are adapted from the **Microsoft Rocketbox**
  library (<https://github.com/microsoft/Microsoft-Rocketbox>), MIT License, Copyright (c) 2020
  Microsoft, see [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md). The originals are in
  `tools/antium/rocketbox/`: `military-male-03.glb` and `anims-male.glb`, converted to glTF by the
  rocketbox-threejs project (<https://github.com/ch-bas/rocketbox-threejs>, MIT).

Not affiliated with or endorsed by Microsoft or Cloud Imperium Games.
