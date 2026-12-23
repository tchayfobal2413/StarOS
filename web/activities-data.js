// Activities with steps to tick and timers, as data: adding one is adding an entry here.
// The player ticks and starts everything; the state is kept on the PC (bridge/src/activities.rs).
//
// Source: Star Citizen Wiki, read on 23 December 2026:
//   https://starcitizen.tools/Guide:Executive_Hangars (17 November 2026, "v4.8.3 update")
//   https://starcitizen.tools/PYAM-EXHANG-0-1 (27 September 2026, 4.10.3)
//   https://starcitizen.tools/Contested_Zones (12 June 2026)
// Where these pages disagree, the text says so. No page gives steps or timers for hunting the Valakkar.

const MIN = 60000;

// MARK: - Timers

/** Five lights: red to green one by one (24 min each), then green to off (12 min each), then 5 min before all red. */
export const CYCLE = { charge: 24 * MIN, drain: 12 * MIN, rest: 5 * MIN, lights: 5 };
const OPENS = CYCLE.charge * CYCLE.lights;
const CLOSES = OPENS + CYCLE.drain * CYCLE.lights;
export const PERIOD = CLOSES + CYCLE.rest;

/** Where the executive hangar stands `since` ms after its five lights turned red. */
export function hangarAt(since) {
  const t = ((since % PERIOD) + PERIOD) % PERIOD;
  if (t < OPENS) {
    const green = Math.floor(t / CYCLE.charge);
    return { phase: 'charging', lights: Array.from({ length: 5 }, (_, i) => (i < green ? 'green' : 'red')), next: CYCLE.charge * (green + 1) - t, until: OPENS - t };
  }
  if (t < CLOSES) {
    const off = Math.floor((t - OPENS) / CYCLE.drain);
    return { phase: 'open', lights: Array.from({ length: 5 }, (_, i) => (i < 5 - off ? 'green' : 'off')), next: OPENS + CYCLE.drain * (off + 1) - t, until: CLOSES - t };
  }
  return { phase: 'rest', lights: Array(5).fill('off'), next: PERIOD - t, until: PERIOD - t + OPENS };
}

/** What the player has just seen change, and how far in the cycle that is. */
export const SIGHTS = [
  ['Les 5 viennent de passer au rouge', 0],
  ...[1, 2, 3, 4].map((n) => [`${n}${n === 1 ? 're' : 'e'} verte à l'instant`, CYCLE.charge * n]),
  ["5e verte : ça s'ouvre", OPENS],
  ...[4, 3, 2, 1].map((n) => [`Une s'éteint, il en reste ${n}`, OPENS + CYCLE.drain * (5 - n)]),
  ["La dernière s'éteint", CLOSES],
];

// MARK: - Activities

export const ACTIVITIES = [
  {
    id: 'exec', name: 'Hangar exécutif', icon: 'hangar', short: 'Réunis les 7 cartes et récupère un vaisseau « Executive ».', place: 'PYAM-EXHANG-0-1, au sud-ouest de Pyro',
    about: "Réunis les 7 cartes (comp-boards) des zones contestées, puis récupère un vaisseau « Executive » quand le hangar est alimenté.",
    data: 'Wiki du 17 novembre 2026, mis à jour pour la 4.8.3',
    source: 'https://starcitizen.tools/Guide:Executive_Hangars',
    timers: [
      { id: 'cycle', kind: 'hangar', chip: ['Hangar ouvre', 'Hangar ferme'], name: 'Cycle du hangar', note: "Une seule des trois bases est active à la fois. Va voir les 5 lumières dans la zone EVA et indique le changement que tu viens de voir : StarOS suit le cycle à partir de là." },
      { id: 'printer', kind: 'countdown', chip: ['Imprimante'], name: 'Imprimante de cartes', start: 'Carte imprimée', length: 30 * MIN, end: 'Imprimante de nouveau prête', note: '30 minutes entre deux cartes.' },
    ],
    groups: [
      ['Checkmate', [
        ['board-1', 'Carte 1', 'Derrière une porte à fusible puis une porte rouge'],
        ['board-2', 'Carte 2', 'Dans le hangar'],
        ['board-3', 'Carte 3', 'Dans le hangar'],
      ]],
      ['Orbituary', [
        ['board-4', 'Carte 4', 'Porte à fusible, porte rouge, puis une seconde porte à fusible'],
        ['board-7', 'Carte 7', 'Dans le hangar'],
      ]],
      ['Ruin Station', [
        ['board-5', 'Carte 5', 'Dans le Vault, derrière une porte dont la carte est dans la Crypte'],
        ['board-6', 'Carte 6', 'Dans le Vault'],
      ]],
      ["Au hangar", [
        ['power', 'Le hangar est alimenté', 'Au moins une lumière verte, aucune rouge'],
        ['insert', 'Les 7 cartes insérées', 'Dans les emplacements le long des tuyaux'],
        ['open', 'Porte du hangar ouverte', 'Les joueurs et vaisseaux dedans sont détruits à la fermeture'],
        ['claim', 'Vaisseau récupéré au terminal ASOP', 'Un seul joueur peut le prendre. Le guide parle de 10 minutes avant la fermeture'],
      ]],
    ],
    tips: [
      'Cartes rouges (Supervisor) : PYAM-SUPVISR-3-4 (Pyro III, L4) et 3-5 (Pyro III, L5).',
      'Cartes bleues : 4 imprimantes à Checkmate, 2 à Orbituary.',
      'Fusibles : dans les boîtiers rouges qui font des étincelles, aux murs. Ils réapparaissent en quelques minutes.',
      'Une porte à fusible reste ouverte 30 à 60 secondes.',
      'Zones de combat entre joueurs, sans surveillance.',
    ],
  },
  {
    id: 'ruin', name: 'Vault de Ruin Station', icon: 'vault', short: 'Trois cartes à trouver, puis la porte à minuterie.', place: 'Ruin Station, Ghost Arena',
    about: 'Les cartes de la Crypte, des Wastelands et de Last Resort, puis la porte à minuterie du Vault.',
    data: 'Wiki du 17 novembre 2026, mis à jour pour la 4.8.3',
    source: 'https://starcitizen.tools/Guide:Executive_Hangars',
    timers: [
      { id: 'vault', kind: 'vault', chip: ['Vault ouvre', 'Vault ferme'], name: 'Porte du Vault', start: "La porte vient de s'ouvrir", open: MIN, length: 20 * MIN, note: "Ouverte 1 minute, puis fermée 20 minutes. Le wiki dit aussi « toutes les 20 minutes » : sois devant dès la 19e minute." },
    ],
    groups: [
      ['Cartes de la Ghost Arena', [
        ['crypt', 'Carte de la Crypte', 'Un fusible'],
        ['wasteland', 'Carte des Wastelands', 'Un fusible'],
        ['last', 'Carte de Last Resort', 'Un fusible'],
      ]],
      ['Dans le Vault', [
        ['enter', 'Entrer dans le Vault', 'La seule porte à minuterie du jeu'],
        ['board-6', 'Carte 6', 'Dans le Vault'],
        ['board-5', 'Carte 5', 'Derrière la porte ouverte par la carte de la Crypte'],
      ]],
    ],
    tips: ['Prends des fusibles : il en faut un par carte.', 'Zone de combat entre joueurs, sans surveillance.'],
  },
];
