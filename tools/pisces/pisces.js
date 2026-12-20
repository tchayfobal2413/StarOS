// Original low-poly Anvil C8 Pisces and C8R Pisces Rescue, modelled by hand from public reference
// views (top, side, front, rear and isometric renders on the Star Citizen Wiki). No game asset is
// used. The C8R has the same hull: only its livery changes here (red, with white rescue bands).
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 13 × 10.3 × 3.2 m.
// Named nodes for the app: "Ramp" (the rear door, hinged at its bottom edge: turning −X lowers it)
// and "Gear_*" (folded = as stored; turning +90° about X deploys them). Materials named
// "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

/** The C8R Pisces Rescue: the same ship in its rescue livery. */
export const buildC8RPisces = (THREE) => buildC8Pisces(THREE, { rescue: true });

export function buildC8Pisces(THREE, { rescue = false } = {}) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 2.5, 1 / 2.5);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', rescue ? 0xb3262a : 0xa9b0b4, { map: panels, metalness: 0.35, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    lower: mat('Lower', 0x585e64, { map: panels, metalness: 0.5, roughness: 0.5 }),
    panel: mat('Panel', 0x2a2f34, { map: panels, metalness: 0.55, roughness: 0.6 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0x9aa0a8, { metalness: 0.9, roughness: 0.35 }),
    stripe: rescue ? mat('Stripe', 0xe8eaec, { metalness: 0.3, roughness: 0.45 }) : mat('Stripe', 0xc89a3a, { metalness: 0.6, roughness: 0.4 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = rescue ? 'AnvilC8RPiscesRescue' : 'AnvilC8Pisces';
  const { mesh, both, side, loft, plate, box, cylinder, bar } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();

  // MARK: Hull: a wide wedge, light upper shell over a dark lower body, stepped in behind the wings.
  const seam = -0.15;
  loft([
    { z: 5.6, w: 1.8, top: 0.2, bottom: seam, a: 0.55, b: 1, c: 0.4, d: 0.02 },
    { z: 4.6, w: 2.3, top: 0.75, bottom: seam, a: 0.55, b: 1, c: 0.6, d: 0.02 },
    { z: 2.6, w: 2.75, top: 1.15, bottom: seam, a: 0.58, b: 1, c: 0.62, d: 0.02 },
    { z: -2.0, w: 2.85, top: 1.25, bottom: seam, a: 0.58, b: 1, c: 0.62, d: 0.02 },
    { z: -2.25, w: 2.7, top: 1.3, bottom: seam, a: 0.6, b: 1, c: 0.62, d: 0.02 },
    { z: -6.3, w: 2.7, top: 1.35, bottom: seam, a: 0.6, b: 1, c: 0.62, d: 0.02 },
    { z: -6.6, w: 2.6, top: 1.2, bottom: seam, a: 0.6, b: 1, c: 0.62, d: 0.02 },
  ], M.hull, 'Hull');
  loft([
    { z: 5.6, w: 1.8, top: seam, bottom: -0.4, a: 1, b: 0.8, c: 0.02, d: 0.3 },
    { z: 5.0, w: 2.1, top: seam, bottom: -0.5, a: 1, b: 0.8, c: 0.02, d: 0.3 },
    { z: 3.3, w: 2.7, top: seam, bottom: -0.9, a: 1, b: 0.82, c: 0.02, d: 0.25 },
    { z: 1.5, w: 2.8, top: seam, bottom: -1.38, a: 1, b: 0.84, c: 0.02, d: 0.2 },
    { z: -2.0, w: 2.85, top: seam, bottom: -1.38, a: 1, b: 0.84, c: 0.02, d: 0.2 },
    { z: -2.25, w: 2.7, top: seam, bottom: -1.38, a: 1, b: 0.84, c: 0.02, d: 0.2 },
    { z: -5.8, w: 2.7, top: seam, bottom: -1.38, a: 1, b: 0.84, c: 0.02, d: 0.2 },
    { z: -6.6, w: 2.6, top: seam, bottom: -1.05, a: 1, b: 0.84, c: 0.02, d: 0.2 },
  ], M.lower, 'LowerHull');

  // Dorsal spine running back from the cockpit, with the round top airlock across it.
  loft([
    { z: 2.5, w: 0.55, top: 1.2, bottom: 1.0, a: 0.6 },
    { z: 0.6, w: 0.75, top: 1.47, bottom: 1.1, a: 0.6 },
    { z: -6.3, w: 0.75, top: 1.57, bottom: 1.2, a: 0.6 },
    { z: -6.65, w: 0.7, top: 1.42, bottom: 1.1, a: 0.6 },
  ], M.hull, 'Spine');
  cylinder(1.3, 0.08, 0, 1.33, -1.9, M.black, 'y', 'AirlockRing', root, 28);
  cylinder(1.15, 0.1, 0, 1.36, -1.9, M.panel, 'y', 'Airlock', root, 28);
  box(0.5, 0.12, 3.6, 0, 1.6, -4.3, M.panel);
  box(0.16, 0.18, 2.4, 0.45, 1.6, -4.4, M.steel);
  box(0.16, 0.18, 2.4, -0.45, 1.6, -4.4, M.steel);
  // Dark strakes along the top shoulders, and the grey panels beside the wing roots.
  both((s) => {
    bar([1.3 * s, 1.13, 2.4], [1.55 * s, 1.27, -2.0], 0.12, M.panel);
    bar([1.55 * s, 1.31, -2.4], [1.55 * s, 1.36, -6.1], 0.12, M.panel);
    plate(mirror([[1.65, -2.5], [2.05, -2.5], [2.05, -6.1], [1.65, -6.1]], s), 1.18, 1.26, rescue ? M.stripe : M.panel, null, 0.02);
  });
  // C8R: white rescue bands down the sloping shoulders, from the cockpit to the wing step.
  if (rescue) {
    both((s) => {
      const band = box(0.95, 0.05, 4.4, 2.24 * s, 0.8, 0.2, M.stripe, `RescueBand${side(s)}`);
      band.rotation.z = -0.64 * s;
      const fore = box(0.7, 0.05, 1.6, 1.95 * s, 0.62, 3.4, M.stripe);
      fore.rotation.z = -0.64 * s;
      fore.rotation.y = 0.18 * s;
    });
  }

  // MARK: Cockpit: a wide glazed canopy sunk into the nose, with its frame.
  loft([
    { z: 5.55, w: 0.95, top: 0.38, bottom: 0.0, a: 0.75, c: 0.5 },
    { z: 4.0, w: 1.2, top: 1.02, bottom: 0.3, a: 0.75, c: 0.45 },
    { z: 2.7, w: 1.3, top: 1.32, bottom: 0.65, a: 0.75, c: 0.4 },
  ], M.glass, 'Canopy');
  bar([0, 0.4, 5.55], [0, 1.05, 4.0], 0.08, M.black);
  bar([0, 1.05, 4.0], [0, 1.35, 2.7], 0.08, M.black);
  both((s) => {
    bar([0.72 * s, 0.4, 5.55], [0.92 * s, 1.04, 4.0], 0.1, M.black);
    bar([0.92 * s, 1.04, 4.0], [1.0 * s, 1.34, 2.7], 0.1, M.black);
    bar([0.98 * s, 0.15, 5.6], [1.3 * s, 0.8, 2.7], 0.14, M.black);
  });
  box(2.0, 0.1, 0.1, 0, 1.03, 4.0, M.black);

  // Chin intakes and the two nose guns (generic shapes).
  both((s) => {
    const intake = box(0.85, 0.7, 0.08, 1.35 * s, -0.42, 4.75, M.black);
    intake.rotation.x = 0.85;
    box(0.3, 0.3, 0.8, 0.8 * s, 0.05, 5.4, M.gear);
    cylinder(0.06, 1.3, 0.8 * s, 0.05, 6.1, M.steel, 'z', null, root, 8);
  });

  // MARK: Wings: short swept wings drooping down from the step, braced by an arm from the belly.
  both((s) => {
    const wing = new THREE.Group();
    wing.name = `Wing${side(s)}`;
    wing.position.set(2.55 * s, 0.25, 0);
    wing.rotation.z = -0.22 * s;
    root.add(wing);
    plate(mirror([[0, -1.5], [2.65, -3.7], [2.75, -4.95], [2.45, -5.1], [0, -5.4]], s), -0.1, 0.1, M.hull, null, 0.04, wing);
    plate(mirror([[0.35, -1.95], [2.45, -3.7], [2.45, -3.95], [0.35, -2.2]], s), 0.08, 0.13, M.stripe, null, 0.02, wing);
    bar([0, 0, -1.5], [2.65 * s, 0, -3.7], 0.08, M.steel, null, wing);
    mesh(new THREE.SphereGeometry(0.1, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, wing)
      .position.set(2.8 * s, 0, -4.95);
    // Brace arm from the lower hull to the wing underside.
    bar([2.6 * s, -0.75, -4.1], [3.9 * s, -0.45, -4.1], 0.3, M.lower);
    bar([3.9 * s, -0.45, -4.1], [3.95 * s, -0.12, -4.1], 0.3, M.lower);
  });

  // MARK: Rear face: two engine glows high in the corners, the cargo door in the middle.
  both((s) => {
    box(0.95, 0.62, 0.05, 1.95 * s, 0.5, -6.62, M.black);
    box(0.75, 0.45, 0.06, 1.95 * s, 0.5, -6.64, M.glow, 'Exhaust');
  });
  box(1.6, 0.12, 0.05, 0, 1.0, -6.63, M.panel);
  mesh(new THREE.SphereGeometry(0.1, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 1.6, -6.6);

  const door = new THREE.Group();
  door.name = 'Ramp';
  door.position.set(0, -1.0, -6.62);
  root.add(door);
  box(2.5, 1.75, 0.12, 0, 0.875, -0.06, M.panel, 'RampDoor', door);
  box(0.9, 0.7, 0.04, 0, 1.0, -0.14, M.lower, null, door);
  box(2.7, 1.9, 0.04, 0, -0.1, -6.615, M.black, 'RampFrame');

  // MARK: Landing gear: one leg under the nose, two under the rear body.
  const ground = -2.3;
  for (const [x, z, top, name] of [[0, 3.4, -0.9, 'Gear_F'], [2.0, -3.9, -1.38, 'Gear_R'], [-2.0, -3.9, -1.38, 'Gear_L']]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.13, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.08, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(0.5, 0.12, 0.55, 0, -length + 0.06, 0, M.gear, null, leg);
  }

  return root;
}
