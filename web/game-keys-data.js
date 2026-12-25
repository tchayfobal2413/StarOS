// The game's default keyboard shortcuts, for the player to look up.
// Source: Star Citizen Wiki, https://starcitizen.tools/Guide:Controls (page of 13 July 2026, no game
// version given). Labels translated. `null`: no key by default. A key starting with "~" is held.
// "Fire" entries are left out on purpose: StarOS never offers weapons.

export const DEFAULT_KEYS = [
  ['À pied', [
    ['Avancer / reculer', 'W / S'], ['Pas à gauche / à droite', 'A / D'], ['Sauter', 'SPACE'], ['Courir', 'LSHIFT'],
    ['Se pencher à gauche / à droite', 'Q / E'], ["S'accroupir", 'LCTRL'], ["S'allonger", 'X'], ['Interagir', 'F'],
    ['Arme de poing', '1'], ['Arme principale', '2'], ['Arme secondaire', '3'], ['Gadget', '4'], ['Arme de mêlée', '5'], ['Mains nues', '0'],
    ['Recharger', 'R'], ["Ranger l'arme ou l'outil", '~R'], ['Prendre une grenade', 'G'], ['Prendre le medpen', 'C'],
    ['Essuyer la visière', 'LALT+X'], ['Lampe de la combinaison', 'T'],
  ]],
  ['En apesanteur', [['Avancer / reculer', 'W / S'], ['Pas à gauche / à droite', 'A / D'], ['Rouler à gauche / à droite', 'Q / E']]],
  ['mobiGlas', [['mobiGlas', 'F1'], ['Star Map', 'F2'], ['Contacts', 'F11']]],
  ['Caméra', [
    ['Changer de caméra', 'F4'], ['Regarder autour', 'Z'], ['Déplacer la caméra', '~F4+LEFT / RIGHT / UP / DOWN'],
    ['Monter / descendre la caméra', '~F4+PGUP / PGDN'], ['Enregistrer une position', '~F4 + maintenir 1 à 9 du pavé'],
    ['Rappeler une position', '~F4 + 1 à 9 du pavé'], ['Réinitialiser la caméra', '~F4+*'],
  ]],
  ['Pilotage', [
    ['Accélérer / ralentir', 'W / S'], ['Boost', 'LSHIFT'], ['Frein spatial', 'X'], ['Glisser à gauche / à droite', 'A / D'],
    ['Rouler à gauche / à droite', 'Q / E'], ['Vaisseau prêt au vol', 'R'], ['Régulateur de vitesse', 'C'], ['Mode quantique', 'B'],
    ['Lancer le saut quantique', '~B'], ['Quitter le siège', '~Y'], ["Mode d'atterrissage", 'N'], ['Demander à décoller / atterrir', 'LALT+N'],
    ['Atterrissage automatique', '~LCTRL'], ['Mode couplé / découplé', 'LALT+C'], ['Limiteur de vitesse', 'Molette'], ['Bloquer tangage et lacet', 'RSHIFT'],
  ]],
  ['Énergie', [
    ['Tout allumer / éteindre', 'U'], ['Moteurs', 'I'], ['Boucliers', 'O'], ['Armes', 'P'],
    ["Plus d'énergie aux armes", 'F5'], ["Plus d'énergie aux moteurs", 'F6'], ["Plus d'énergie aux boucliers", 'F7'], ['Répartition par défaut', 'F8'],
  ]],
  ['Boucliers et contre-mesures', [
    ['Contre-mesure bruit', 'J'], ['Contre-mesure leurre', '~H'], ["Renforcer l'avant", 'NUM8'], ["Renforcer l'arrière", 'NUM2'],
    ['Renforcer la gauche', 'NUM4'], ['Renforcer la droite', 'NUM6'], ['Renforcer le dessus', 'NUM7'], ['Renforcer le dessous', 'NUM1'], ['Réinitialiser les faces', 'NUM5'],
  ]],
  ['Ciblage', [
    ['Verrouiller une cible épinglée', '1 / 2 / 3'], ['Épingler la cible', 'LALT+1 / 2 / 3'],
    ['Attaquant suivant', '4'], ['Hostile suivant', '5'], ['Allié suivant', '6'],
  ]],
  ['Minage', [
    ['Mode minage', 'M'], ['Puissance du laser', 'LALT + molette'], ['Cardan du laser', 'G'],
    ['Consommable 1 / 2 / 3', 'LALT+1 / 2 / 3'], ['Larguer la cargaison', 'LALT+J'],
  ]],
  ['Récupération', [
    ['Mode récupération', 'M'], ['Cardan', 'G'], ['Module suivant', 'Clic droit'], ['Écart des faisceaux', 'LALT + molette'],
    ["Changer l'axe des faisceaux", 'LALT + clic droit'],
  ]],
  ['Scan', [['Mode scan', 'V'], ['Ping', '~V'], ["Angle du scan", 'Molette'], ["Angle du ping", null]]],
  ['Véhicules au sol', [['Avancer / reculer', 'W / S'], ['Tourner à gauche / à droite', 'A / D'], ['Freiner', 'X'], ['Boost', 'LSHIFT'], ['Quitter le siège', '~Y']]],
];

/**
 * Keys StarOS presses, and how to recognise the game's action among the player's own shortcuts. The
 * game's internal names change between versions: words are looked for, and the player confirms.
 */
const has = (...words) => (name) => words.every((w) => name.includes(w));
export const USED = [
  { id: 'openKey', label: 'Star Map', test: (n) => /(^|_)starmap$/.test(n) },
  { id: 'hangarKey', label: "Demander l'accès au hangar", test: (n) => /(^|_)atc(_|$)/.test(n) && n.includes('request') && !/loading|cargo/.test(n) },
  { id: 'viewKey', label: 'Réinitialiser la vue', test: has('view', 'reset', 'saved') },
  ...[['weapon', 'Armes'], ['engine', 'Moteurs'], ['shield', 'Boucliers']].flatMap(([word, label], i) => {
    const words = (n) => n.includes('assignment') && (n.includes(word) || (word === 'engine' && n.includes('thruster')));
    // "engineering" holds "engine": taken out before looking.
    const test = (way) => (n) => { const name = n.replace('engineering', ''); return words(name) && name.includes(way); };
    return [
      { id: 'keys', index: i, label: `${label} : augmenter`, test: test('increase') },
      { id: 'downKeys', index: i, label: `${label} : diminuer`, test: test('decrease') },
    ];
  }),
  { id: 'resetKey', label: "Réinitialiser l'énergie", test: (n) => n.includes('assignment') && n.endsWith('reset') },
];

/** What StarOS uses for one of USED. */
export const current = (use, nav, power) => {
  const value = (nav[use.id] !== undefined ? nav : power)?.[use.id];
  return use.index == null ? value : value?.[use.index];
};

/** Shortcuts recognised whose keys differ from StarOS's. */
export function differences(binds, nav, power) {
  return USED.flatMap((use) => {
    const found = binds.filter((b) => use.test(b.action.toLowerCase()));
    // Two actions for one use: which one isn't known, so nothing is offered.
    if (found.length !== 1 || !found[0].keys) return [];
    const now = current(use, nav, power);
    return now === undefined || now === found[0].keys ? [] : [{ ...use, now, keys: found[0].keys }];
  });
}

/** "v_view_reset_saved" → "View reset saved". */
export const readable = (action) => {
  const text = action.replace(/^v_/, '').replaceAll('_', ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
