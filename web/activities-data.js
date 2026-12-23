// The executive hangar activity as data: steps to tick and timers.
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

// MARK: - The executive hangar

/** One loop, part by part: the red cards, the tablets of the three contested zones (zones-data.js), then the hangar. */
export const EXEC = {
  id: 'exec', name: 'Hangar exécutif', icon: 'hangar',
  short: 'Les 7 tablettes de Checkmate, Orbituary et Ruin Station, puis le vaisseau à PYAM.',
  source: 'https://starcitizen.tools/Guide:Executive_Hangars', data: 'Wiki du 17 novembre 2026, mis à jour pour la 4.8.3',
};
const redPrinter = (id, base, at) => ({
  id, kind: 'countdown', chip: ['Carte rouge'], name: base, start: 'Carte imprimée', length: 30 * MIN, end: 'Imprimante de nouveau prête', note: `${at}. 30 minutes entre deux cartes.`,
});
export const PARTS = [
  {
    id: 'red', name: 'Cartes rouges',
    timers: [redPrinter('printer', 'PYAM-SUPVISR-3-4', 'Pyro III (Bloom), point L4'), redPrinter('printer-5', 'PYAM-SUPVISR-3-5', 'Pyro III (Bloom), point L5')],
    steps: [
      ['red-checkmate', 'Carte rouge pour Checkmate', 'Ouvre la porte rouge vers la tablette 1'],
      ['red-orbituary', 'Carte rouge pour Orbituary', 'Ouvre la porte rouge vers les tablettes 4 et 7'],
    ],
    tips: [
      'Commence par là : aucune des trois stations ne donne de carte rouge.',
      "Les deux bases n'apparaissent pas dans la recherche de la Starmap : cherche-les à la main sur la carte, à L4 et L5 de Pyro III.",
      "L'imprimante est dans une pièce fermée : grimpe sur les caisses à côté et passe par le conduit du plafond.",
      'Pour ressortir : la porte de côté ou le vide sanitaire.',
      'Ruin Station ne demande pas de carte rouge.',
    ],
  },
  { id: 'checkmate', name: 'Checkmate' },
  { id: 'orbituary', name: 'Orbituary' },
  { id: 'ruin', name: 'Ruin Station',
    timers: [{ id: 'vault', kind: 'vault', chip: ['Vault ouvre', 'Vault ferme'], name: 'Porte du Vault', start: "La porte vient de s'ouvrir", open: MIN, length: 20 * MIN }] },
  {
    id: 'pyam', name: 'Hangar PYAM',
    timers: [{ id: 'cycle', kind: 'hangar', chip: ['Hangar ouvre', 'Hangar ferme'], name: 'Cycle du hangar', note: "Une seule des trois bases est active à la fois. Va voir les 5 lumières dans la zone EVA et indique le changement que tu viens de voir : StarOS suit le cycle à partir de là." }],
    steps: [
      ['power', 'Le hangar est alimenté', 'Au moins une lumière verte, aucune rouge'],
      ['insert', 'Les 7 tablettes insérées', 'Dans les emplacements le long des tuyaux'],
      ['open', 'Porte du hangar ouverte', 'Les joueurs et vaisseaux dedans sont détruits à la fermeture'],
      ['claim', 'Vaisseau récupéré au terminal ASOP', 'Un seul joueur peut le prendre. Le guide parle de 10 minutes avant la fermeture'],
    ],
    tips: [
      'PYAM-EXHANG-0-1, au sud-ouest de Pyro.',
      'Les 7 tablettes ouvrent le hangar quand il est alimenté : un vaisseau « Executive » au hasard, des armes et des composants.',
      'Viens avec un vaisseau cargo : tout ne tiendra pas dans celui que tu gagnes.',
    ],
  },
];
