// Original low-poly Aegis Avenger Titan, modelled by hand from public reference views (top, side,
// front, rear and isometric renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 20 × 15 × 6.5 m.
// Named nodes for the app: "Ramp" (the cargo door under the tail, hinged at its bottom edge:
// turning −X lowers it) and "Gear_*" (folded = as stored; turning +90° about X deploys them).
// Materials named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildAvengerTitan(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 3, 1 / 3);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0xd9dcdf, { map: panels, metalness: 0.25, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    plate: mat('Plate', 0xc3c7cb, { map: panels, metalness: 0.3, roughness: 0.5 }),
    dark: mat('Dark', 0x2b2e33, { map: panels, metalness: 0.55, roughness: 0.5 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0x9aa0a8, { metalness: 0.9, roughness: 0.35 }),
    blue: mat('Accent', 0x6fd0ff, { emissive: 0x3ab0ff, emissiveIntensity: 0.8, metalness: 0.2, roughness: 0.4 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'AegisAvengerTitan';
  const { mesh, both, side, loft, plate, box, cylinder } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();
  const fin = (points, x, t, material, name, parent = root) => {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
    g.rotateY(-Math.PI / 2);
    g.translate(x + t / 2, 0, 0);
    return mesh(g, material, name, parent);
  };

  // MARK: Fuselage: a pointed nose under the canopy, widening into the cargo body at the back.
  loft([
    { z: 10.0, w: 0.35, top: -0.45, bottom: -1.0, a: 0.6, b: 0.6 },
    { z: 8.6, w: 1.25, top: 0.55, bottom: -1.6, a: 0.55, b: 0.6 },
    { z: 6.0, w: 1.9, top: 1.5, bottom: -1.9, a: 0.55, b: 0.65 },
    { z: 2.0, w: 2.4, top: 2.0, bottom: -2.0, a: 0.6, b: 0.7 },
    { z: -3.0, w: 2.9, top: 2.15, bottom: -1.9, a: 0.7, b: 0.75 },
    { z: -8.0, w: 2.9, top: 2.0, bottom: -1.6, a: 0.7, b: 0.75 },
    { z: -9.5, w: 2.4, top: 1.5, bottom: -1.2, a: 0.7, b: 0.75 },
  ], M.hull, 'Fuselage');
  // Dark keel under the nose and the belly.
  loft([
    { z: 9.6, w: 0.3, top: -0.9, bottom: -1.15, a: 1, b: 0.6 },
    { z: 6.0, w: 1.3, top: -1.7, bottom: -2.1, a: 1, b: 0.7 },
    { z: -6.0, w: 1.8, top: -1.8, bottom: -2.15, a: 1, b: 0.7 },
    { z: -8.8, w: 1.6, top: -1.4, bottom: -1.7, a: 1, b: 0.7 },
  ], M.dark, 'Keel');

  // Canopy over the nose, then the dark spine running back over the body.
  loft([
    { z: 8.7, w: 0.35, top: 0.7, bottom: 0.3, a: 0.5, b: 1 },
    { z: 7.4, w: 1.0, top: 1.75, bottom: 0.9, a: 0.55, b: 1 },
    { z: 5.4, w: 1.05, top: 2.25, bottom: 1.3, a: 0.55, b: 1 },
    { z: 4.4, w: 0.85, top: 2.35, bottom: 1.6, a: 0.55, b: 1 },
  ], M.glass, 'Canopy');
  loft([
    { z: 4.6, w: 0.9, top: 2.45, bottom: 1.5, a: 0.6, b: 1 },
    { z: 0.5, w: 0.95, top: 2.6, bottom: 1.8, a: 0.6, b: 1 },
    { z: -3.5, w: 0.85, top: 2.6, bottom: 1.9, a: 0.6, b: 1 },
    { z: -6.2, w: 0.25, top: 2.3, bottom: 2.0, a: 0.6, b: 1 },
  ], M.dark, 'Spine');
  // Canopy frame and the vents on the spine.
  box(1.9, 0.12, 0.15, 0, 2.3, 4.5, M.black);
  for (let i = 0; i < 4; i++) box(1.0, 0.06, 0.12, 0, 2.66, 0.2 - i * 0.35, M.steel);
  cylinder(0.3, 0.1, 0, 2.66, -1.3, M.steel, 'y', 'SpineSensor', root, 16);

  // MARK: Delta wings, drooping slightly, with a dark leading edge and thicker roots.
  const wing = [[0.8, 9.0], [2.1, 6.7], [3.9, 2.5], [6.85, -3.7], [7.25, -6.3], [7.1, -7.4], [5.8, -7.4], [2.4, -8.1], [1.6, -6]];
  both((s) => {
    const g = new THREE.Group();
    g.name = `Wing${side(s)}`;
    g.rotation.z = -0.06 * s;
    root.add(g);
    plate(mirror(wing, s), -0.55, -0.15, M.plate, null, 0.12, g);
    plate(mirror([[1.0, 7.6], [3.0, 3.0], [5.4, -2.6], [5.6, -6.6], [1.4, -7.4]], s), -0.85, 0.35, M.hull, null, 0.3, g);
    // Leading edge band and the dark aileron at the trailing tip.
    plate(mirror([[0.9, 9.05], [2.15, 6.75], [3.95, 2.55], [6.9, -3.65], [7.3, -6.3], [7.0, -6.3], [6.55, -3.6], [3.7, 2.4], [1.95, 6.5], [0.8, 8.6]], s), -0.5, -0.2, M.dark, null, 0.08, g);
    plate(mirror([[6.0, -6.4], [7.05, -6.5], [7.0, -7.35], [5.9, -7.35]], s), -0.58, -0.12, M.dark, null, 0.06, g);
    box(0.08, 0.06, 4.0, 6.3 * s, -0.33, -4.6, M.blue, null, g).rotation.y = -0.1 * s;
    mesh(new THREE.SphereGeometry(0.1, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, g).position.set(7.2 * s, -0.35, -6.9);
    // Gun pods under the wing roots.
    cylinder(0.09, 1.4, 3.0 * s, -1.0, 1.0, M.black, 'z', null, g, 8);
    box(0.5, 0.4, 1.6, 3.0 * s, -0.95, -0.2, M.dark, null, g);
  });
  // Dark slanted intakes on either side of the spine, as seen from above.
  both((s) => {
    plate(mirror([[1.0, 2.6], [2.9, 1.3], [2.9, 0.2], [1.0, 1.6]], s), 2.0, 2.25, M.dark, null, 0.06);
    plate(mirror([[1.2, -3.6], [2.9, -2.2], [2.9, -3.2], [1.3, -4.6]], s), 1.95, 2.2, M.dark, null, 0.06);
    box(0.55, 0.05, 0.3, 2.2 * s, 2.22, -0.8, M.black);
  });

  // MARK: Tail: two canted fins and the engine block between them.
  both((s) => {
    const g = new THREE.Group();
    g.name = `Fin${side(s)}`;
    g.position.set(2.15 * s, 0, 0);
    g.rotation.z = -0.16 * s;
    root.add(g);
    fin([[-5.0, 1.9], [-8.2, 3.3], [-9.3, 3.35], [-9.1, 1.6]], 0, 0.28, M.hull, null, g);
    fin([[-8.2, 3.3], [-9.3, 3.35], [-9.3, 3.05], [-8.4, 3.0]], 0, 0.32, M.dark, null, g);
    box(0.34, 0.5, 0.5, 0, 2.6, -8.0, M.dark, null, g);
  });
  box(3.8, 1.5, 1.0, 0, 0.55, -9.7, M.dark, 'EngineBlock');
  box(3.2, 1.0, 0.1, 0, 0.55, -10.22, M.glow, 'Exhaust');
  for (let i = 0; i < 3; i++) box(3.4, 0.08, 0.15, 0, 0.2 + i * 0.35, -10.3, M.black);
  both((s) => {
    box(1.1, 0.6, 1.4, 4.0 * s, -0.4, -7.6, M.dark);
    box(0.9, 0.4, 0.08, 4.0 * s, -0.4, -8.32, M.glow, 'Exhaust');
  });
  mesh(new THREE.SphereGeometry(0.1, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 1.4, -9.6);

  // MARK: Nose gun and chin sensor.
  box(0.7, 0.45, 1.2, 0, -1.25, 9.2, M.dark, 'Chin');
  cylinder(0.08, 1.3, 0, -1.25, 10.3, M.steel, 'z', 'NoseGun', root, 8);
  both((s) => box(0.25, 0.05, 0.6, 0.55 * s, -0.55, 9.5, M.navRed));

  // MARK: Cargo door under the tail, hinged at its bottom edge.
  const door = new THREE.Group();
  door.name = 'Ramp';
  door.position.set(0, -1.25, -9.45);
  root.add(door);
  box(2.4, 1.05, 0.12, 0, 0.525, -0.06, M.plate, 'RampDoor', door);
  box(2.0, 0.08, 0.04, 0, 0.8, -0.13, M.dark, null, door);
  box(2.5, 1.15, 0.04, 0, -0.7, -9.44, M.black, 'RampFrame');

  // MARK: Landing gear: one leg under the nose, two under the body.
  const ground = -3.1;
  for (const [x, z, top, name] of [[0, 6.2, -1.9, 'Gear_F'], [2.2, -5.0, -1.9, 'Gear_R'], [-2.2, -5.0, -1.9, 'Gear_L']]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.12, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.08, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(0.5, 0.12, 0.6, 0, -length + 0.06, 0, M.gear, null, leg);
  }

  return root;
}
