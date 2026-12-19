// Original low-poly Drake Cutlass Black, modelled by hand from public reference views (top, below,
// side, front, rear, isometric and landed renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 37.5 × 27 × 12 m.
// Named nodes for the app: "Ramp" (the sloped rear cargo ramp, hinged at its forward edge:
// turning −X drops its aft end to the ground) and "Gear_*" (folded = as stored; turning +90° about X
// deploys them). Materials named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildCutlassBlack(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 4, 1 / 4);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x6b7279, { map: panels, metalness: 0.45, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    dark: mat('Plate', 0x2c3035, { map: panels, metalness: 0.5, roughness: 0.55 }),
    white: mat('PodWhite', 0xc8cbce, { map: panels, metalness: 0.3, roughness: 0.45, clearcoat: 0.3 }),
    panel: mat('Panel', 0x1f2226, { map: panels, metalness: 0.55, roughness: 0.6 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0xa4aab2, { metalness: 0.9, roughness: 0.3 }),
    red: mat('Red', 0xb02020, { metalness: 0.3, roughness: 0.5 }),
    glass: mat('Glass', 0x1a1408, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x140c04 }),
    glow: mat('EngineGlow', 0xffd0d8, { emissive: 0xff5a6a, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'DrakeCutlassBlack';
  const { mesh, both, side, loft, plate, box, cylinder, bar } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();
  /** A vertical plate seen from the side: polygon of [z, y] points, `t` thick, centred on x. */
  const fin = (points, x, t, material, name, parent = root) => {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 });
    g.rotateY(-Math.PI / 2);
    g.translate(x + t / 2, 0, 0);
    return mesh(g, material, name, parent);
  };

  // MARK: Fuselage: the glazed nose, the spine over the cargo hold, then the tail over the ramp.
  loft([
    { z: 18.6, w: 1.1, top: 0.3, bottom: -1.5, a: 0.6, b: 0.6 },
    { z: 16.6, w: 1.9, top: 1.9, bottom: -2.6, a: 0.65, b: 0.65 },
    { z: 11.0, w: 2.3, top: 3.5, bottom: -3.1, a: 0.7, b: 0.7 },
    { z: 4.0, w: 2.6, top: 3.65, bottom: -3.2, a: 0.7, b: 0.7 },
    { z: -6.0, w: 2.6, top: 3.65, bottom: -3.0, a: 0.7, b: 0.7 },
    { z: -9.0, w: 2.5, top: 3.6, bottom: 0.3, a: 0.7, b: 0.8 },
    { z: -15.5, w: 2.0, top: 3.4, bottom: 0.9, a: 0.7, b: 0.8 },
    { z: -18.4, w: 0.9, top: 2.9, bottom: 1.7, a: 0.6, b: 0.6 },
  ], M.hull, 'Fuselage');
  // Canopy glazing over the nose, with its frame.
  loft([
    { z: 18.65, w: 1.0, top: 0.45, bottom: -1.1, a: 0.6, c: 0.4 },
    { z: 16.6, w: 1.85, top: 2.05, bottom: -0.2, a: 0.65, c: 0.4 },
    { z: 13.0, w: 2.1, top: 3.2, bottom: 1.2, a: 0.7, c: 0.35 },
  ], M.glass, 'Canopy');
  for (const z of [16.6, 14.8]) box(4.3, 0.15, 0.18, 0, z === 16.6 ? 1.9 : 2.75, z, M.steel);
  bar([0, 0.5, 18.65], [0, 2.1, 16.6], 0.14, M.steel);
  bar([0, 2.1, 16.6], [0, 3.25, 13.0], 0.14, M.steel);
  both((s) => {
    bar([0.95 * s, -0.2, 18.6], [1.85 * s, 1.0, 16.6], 0.14, M.steel);
    bar([1.85 * s, 1.0, 16.6], [2.15 * s, 2.0, 13.0], 0.14, M.steel);
  });
  // Dark bands across the spine.
  for (const z of [10.2, 2.6, -3.2]) box(3.8, 0.12, 1.4, 0, 3.66, z, M.dark);

  // Cargo body: the wide hold, its upper deck sloping down from the spine.
  loft([
    { z: 9.5, w: 3.6, top: 1.0, bottom: -3.2, a: 0.5, b: 0.8, c: 0.3, d: 0.1 },
    { z: 6.5, w: 5.0, top: 2.2, bottom: -3.5, a: 0.5, b: 0.85, c: 0.25, d: 0.1 },
    { z: -6.0, w: 5.5, top: 2.4, bottom: -3.5, a: 0.5, b: 0.85, c: 0.25, d: 0.1 },
    { z: -9.0, w: 4.6, top: 2.2, bottom: -3.5, a: 0.5, b: 0.85, c: 0.25, d: 0.1 },
  ], M.hull, 'CargoBody');
  both((s) => {
    plate(mirror([[2.8, 5.5], [4.4, 4.5], [4.6, -5.5], [2.8, -5.5]], s), 2.0, 2.45, M.dark, null, 0.05);
    box(0.12, 2.6, 6.0, 5.52 * s, -1.2, -1.2, M.dark);
    box(0.08, 0.15, 12.5, 5.55 * s, 1.0, -0.2, M.steel);
  });
  // Rear well: side walls of the sloped ramp bay and a dark bulkhead at its front.
  box(4.8, 3.8, 0.1, 0, -1.6, -9.05, M.black, 'RampBay');
  both((s) => fin([[-9.0, -3.5], [-9.0, 0.4], [-16.6, 0.4]], 2.3 * s, 0.3, M.dark));

  // MARK: Front wings: thick arms out from the cheeks, ending in tall vertical panels.
  both((s) => {
    plate(mirror([[1.8, 15.0], [9.4, 13.8], [9.4, 10.6], [1.8, 8.4]], s), -0.6, 1.1, M.hull, null, 0.25);
    plate(mirror([[4.0, 14.4], [7.2, 13.9], [7.2, 13.2], [4.0, 13.5]], s), 1.05, 1.15, M.dark, null, 0.02);
    fin([[17.0, 1.3], [7.2, 1.3], [12.9, -5.2], [17.0, -5.2]], 10.0 * s, 0.6, M.hull, `WingPanel${side(s)}`);
    fin([[16.9, -2.0], [10.0, -2.0], [11.9, -4.0], [16.9, -4.0]], 10.35 * s, 0.05, M.dark);
    // Wing gun on the arm (generic shape).
    box(0.5, 0.5, 2.4, 8.6 * s, 1.4, 12.6, M.gear);
    cylinder(0.08, 4.2, 8.6 * s, 1.4, 15.6, M.steel, 'z', null, root, 8);
    mesh(new THREE.SphereGeometry(0.15, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`)
      .position.set(10.4 * s, 1.4, 16.9);
  });
  // Nose guns (generic shapes) under the canopy.
  both((s) => {
    box(0.4, 0.4, 1.2, 1.3 * s, -2.2, 17.2, M.gear);
    cylinder(0.08, 1.6, 1.3 * s, -2.2, 18.4, M.steel, 'z', null, root, 8);
  });

  // MARK: Dorsal turret (generic shape).
  cylinder(1.2, 0.5, 0, 3.9, 4.2, M.dark, 'y', null, root, 20);
  loft([
    { z: 6.3, w: 0.9, top: 5.2, bottom: 4.1, a: 0.6, c: 0.4 },
    { z: 5.6, w: 1.1, top: 5.9, bottom: 4.1, a: 0.7, c: 0.2 },
    { z: 2.2, w: 1.1, top: 5.9, bottom: 4.1, a: 0.7, c: 0.2 },
  ], M.white, 'Turret');
  box(1.6, 0.9, 0.06, 0, 5.15, 6.0, M.glass);
  both((s) => cylinder(0.07, 2.4, 0.7 * s, 5.0, 7.0, M.steel, 'z', null, root, 8));

  // MARK: Engine pods on pylons either side of the rear hull.
  both((s) => {
    const x = 9.8 * s;
    box(3.6, 2.4, 7.0, 6.8 * s, 2.6, -8.8, M.hull, `Pylon${side(s)}`);
    box(3.7, 0.12, 6.6, 6.8 * s, 3.85, -8.8, M.dark);
    loft([
      { z: -3.0, w: 2.2, top: 4.6, bottom: 1.0, a: 0.5, b: 0.5, x },
      { z: -4.6, w: 3.6, top: 5.8, bottom: 0.0, a: 0.6, b: 0.55, x },
      { z: -10.5, w: 3.5, top: 5.7, bottom: 0.1, a: 0.6, b: 0.55, x },
      { z: -13.5, w: 2.6, top: 5.0, bottom: 0.8, a: 0.6, b: 0.55, x },
    ], M.white, `Pod${side(s)}`);
    box(2.4, 0.5, 0.06, x, 3.6, -3.0, M.black);
    box(0.4, 1.6, 0.06, x, 2.2, -3.0, M.red);
    cylinder(2.1, 2.6, x, 2.9, -14.7, M.steel, 'z', null, root, 22);
    cylinder(1.8, 0.4, x, 2.9, -15.8, M.black, 'z', null, root, 22);
    cylinder(1.3, 0.1, x, 2.9, -16.05, M.glow, 'z', 'Exhaust', root, 22);
    // Gear housing under the pod.
    box(2.2, 3.4, 3.0, 8.6 * s, -1.6, -7.1, M.dark);
  });
  mesh(new THREE.SphereGeometry(0.15, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 3.2, -18.3);

  // MARK: Sloped rear cargo ramp, hinged at its forward (lower) edge.
  const ramp = new THREE.Group();
  ramp.name = 'Ramp';
  ramp.position.set(0, -3.5, -9.0);
  root.add(ramp);
  const slab = box(4.3, 0.25, 8.7, 0, 1.95, -3.9, M.dark, 'RampDoor', ramp);
  slab.rotation.x = Math.atan2(3.9, 7.8);
  for (let i = 0; i < 6; i++) {
    const rib = box(3.6, 0.06, 0.14, 0, 0.5 + i * 0.6 - 0.11, -1.0 - i * 1.2, M.steel, null, ramp);
    rib.rotation.x = Math.atan2(3.9, 7.8);
  }

  // MARK: Landing gear: feet under the wing panels, legs under the pods.
  const ground = -6.4;
  for (const [x, z, top] of [[10.0, 15.2, -5.2], [-10.0, 15.2, -5.2], [8.6, -7.1, -3.3], [-8.6, -7.1, -3.3]]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = `Gear_${x > 0 ? 'R' : 'L'}${z > 0 ? 'F' : 'B'}`;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.25, length * 0.7, 0, -length * 0.35, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.16, length * 0.45, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(1.0, 0.2, 0.7, 0, -length + 0.1, 0, M.gear, null, leg);
  }

  return root;
}
