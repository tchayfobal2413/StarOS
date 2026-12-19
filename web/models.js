// Picks a 3D model from the bridge's models/ folder for the current vehicle.
//
// Put a .glb (or .gltf) file in the "models" folder next to staros-bridge.exe, named after the ship:
// "anvil-asgard.glb" or just "asgard.glb". An optional file with the same name and .json sets its
// orientation and moving parts (see ShipScene.useModel).

let listing = null;

const slug = (text) =>
  (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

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
  const models = all.filter((f) => /\.(glb|gltf)$/i.test(f));
  const score = (file) => {
    const base = slug(file.replace(/\.(glb|gltf)$/i, ''));
    if (base === name || base === className) return 3;
    if (base.length >= 4 && (name.includes(base) || className.includes(base))) return 2;
    return 0;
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
