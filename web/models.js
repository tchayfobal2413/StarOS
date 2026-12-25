// Picks a 3D model from the bridge's models/ folder for the current vehicle.
//
// Put a .glb (or .gltf) file in the "models" folder next to staros-bridge.exe, named after the ship:
// "anvil-asgard.glb" or just "asgard.glb". An optional file with the same name and .json sets its
// orientation and moving parts (see ShipScene.useModel).

let listing = null;

const slug = (text) =>
  (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const MAKERS = new Set(['aegis', 'aegs', 'anvil', 'anvl', 'aopoa', 'argo', 'banu', 'cnou', 'consolidated', 'outland', 'crusader', 'crus', 'drake', 'drak', 'esperia', 'espr', 'gatac', 'gama', 'greycat', 'grin', 'kruger', 'krig', 'mirai', 'mrai', 'misc', 'origin', 'orig', 'rsi', 'tumbril', 'tmbl', 'vanduul', 'vncl', 'xian', 'xnaa']);

/** "Corsair PYAM Exec" → "Corsair": a special edition is the same ship in another paint. */
export const baseShip = (name) =>
  (name ?? '').replace(/[\s_]+(pyam|exec|executive|wikelo|bis\d*|best in show|pirate|((carbon|talus|solstice|liberator) )?edition)(?![a-z0-9]).*$/i, '') || (name ?? '');

/** The words that tell a ship, in any order and without its maker: the game leaves it out of some
 * names ("Drake Corsair", but "Corsair PYAM Exec"). */
export const shipWords = (name) => wordsOf(baseShip(name));

function wordsOf(name) {
  const all = slug(name).replace(/\bmk-?(ii|2)\b/, 'mk2').replace(/\bmk-?(iv|4)\b/, 'mk4').replace(/\bmk-?(i|1)\b/, 'mk1')
    .replace(/\bf7c([rsm])\b/, 'f7c-$1')
    // Crusader's class names say the type, not the ship.
    .replace(/\bstarlifter\b/, 'hercules').replace(/\bstarfighter\b/, 'ares').replace(/\bstar-runner\b/, 'mercury').split('-').filter(Boolean);
  const words = all.filter((w) => !MAKERS.has(w));
  return words.length ? words : all;
}

async function files() {
  listing ??= fetch('models/index.json')
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []);
  return listing;
}

/** Forgets the listing so a model added while the app is open is found. */
export function refreshModels() {
  listing = null;
}

/** {url, options} for the best model for this vehicle, or null. */
export async function modelFor(vehicle) {
  if (!vehicle) return null;
  const all = await files();
  const name = slug(vehicle.name);
  const className = slug(vehicle.className);
  const names = [vehicle.name, vehicle.className].filter(Boolean).map(shipWords);
  // With the edition kept, for the liveries that have their own model (Caterpillar Pirate).
  const full = [vehicle.name, vehicle.className].filter(Boolean).map(wordsOf);
  const models = all.filter((f) => /\.(glb|gltf)$/i.test(f));
  const score = (file) => {
    const base = slug(file.replace(/\.(glb|gltf)$/i, ''));
    if (base === name || base === className) return 100;
    // The model that says the most about the ship: C8R Pisces before Pisces.
    const words = shipWords(base);
    if (names.some((n) => words.every((w) => n.includes(w)))) return 1 + words.length;
    if (full.some((n, i) => words.every((w) => n.includes(w)) && words.includes(names[i][0]))) return 1 + words.length;
    return base.length >= 4 && (name.includes(base) || className.includes(base)) ? 1 : 0;
  };
  const best = models.map((f) => [score(f), f]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0])[0]?.[1];
  if (!best) return null;
  const sidecar = best.replace(/\.(glb|gltf)$/i, '.json');
  let options = {};
  if (all.includes(sidecar)) {
    options = await fetch(`models/${encodeURIComponent(sidecar)}`).then((r) => r.json()).catch(() => ({}));
  }
  return { url: `models/${encodeURIComponent(best)}`, file: best, options };
}
