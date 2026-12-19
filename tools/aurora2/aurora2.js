// Original low-poly RSI Aurora Mk II, modelled by hand from public reference views (top, side,
// front, rear and isometric renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 24 × 29 × 7.5 m (gear deployed).
// Named nodes for the app: "Ramp" (the round side hatch on the port flank, hinged at its forward
// edge: turning −Y swings it open) and "Gear_*" (folded = as stored; turning +90° about X deploys
// them). Materials named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildAuroraMk2(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 2.5, 1 / 2.5);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x4f6b7b, { map: panels, metalness: 0.35, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    plate: mat('Plate', 0x3b4c57, { map: panels, metalness: 0.4, roughness: 0.55 }),
    grey: mat('PanelGrey', 0x6f767c, { map: panels, metalness: 0.45, roughness: 0.55 }),
    panel: mat('Panel', 0x24292e, { map: panels, metalness: 0.55, roughness: 0.6 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0x9aa0a8, { metalness: 0.9, roughness: 0.35 }),
    yellow: mat('Yellow', 0xd8a820, { metalness: 0.3, roughness: 0.5 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'RSIAuroraMkII';
  const { mesh, both, side, loft, plate, plates, box, cylinder, bar } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();

  // MARK: Fuselage: a long glazed beak, the cabin, then the narrower tail.
  loft([
    { z: 12.0, w: 0.8, top: 0.15, bottom: -0.75, a: 0.6, b: 0.6 },
    { z: 10.0, w: 1.6, top: 0.7, bottom: -1.3, a: 0.6, b: 0.6 },
    { z: 7.0, w: 2.5, top: 1.4, bottom: -1.6, a: 0.6, b: 0.65 },
    { z: 3.0, w: 3.0, top: 1.9, bottom: -1.8, a: 0.6, b: 0.65 },
    { z: -2.0, w: 2.8, top: 1.9, bottom: -1.8, a: 0.6, b: 0.65 },
    { z: -6.0, w: 2.4, top: 1.6, bottom: -1.6, a: 0.6, b: 0.65 },
    { z: -9.0, w: 2.3, top: 1.4, bottom: -1.4, a: 0.6, b: 0.65 },
  ], M.hull, 'Fuselage');
  // Yellow belly strip and dark keel.
  loft([
    { z: 9.0, w: 0.9, top: -1.3, bottom: -1.55, a: 1, b: 0.8 },
    { z: 0.0, w: 1.6, top: -1.75, bottom: -2.0, a: 1, b: 0.8 },
  ], M.yellow, 'Belly');
  loft([
    { z: 0.0, w: 1.6, top: -1.75, bottom: -2.0, a: 1, b: 0.8 },
    { z: -8.6, w: 1.4, top: -1.35, bottom: -1.6, a: 1, b: 0.8 },
  ], M.plate, null);
  // Dorsal hump with grey hatches, the cabin roof.
  loft([
    { z: 7.5, w: 0.9, top: 1.5, bottom: 1.1, a: 0.6 },
    { z: 3.5, w: 1.8, top: 2.35, bottom: 1.6, a: 0.7 },
    { z: -5.5, w: 1.8, top: 2.3, bottom: 1.5, a: 0.7 },
    { z: -7.5, w: 1.2, top: 1.9, bottom: 1.3, a: 0.6 },
  ], M.plate, 'Spine');
  for (let i = 0; i < 4; i++) box(2.2, 0.15, 1.8, 0, 2.4, 2.4 - i * 2.1, M.grey);

  // Glazed beak and its frame.
  loft([
    { z: 12.1, w: 0.7, top: 0.3, bottom: -0.1, a: 0.5 },
    { z: 9.8, w: 1.55, top: 1.05, bottom: 0.2, a: 0.55 },
    { z: 7.2, w: 2.2, top: 1.65, bottom: 0.6, a: 0.55 },
  ], M.glass, 'Canopy');
  bar([0, 0.32, 12.1], [0, 1.08, 9.8], 0.1, M.black);
  bar([0, 1.08, 9.8], [0, 1.68, 7.2], 0.1, M.black);
  both((s) => {
    bar([0.68 * s, 0.1, 12.1], [1.55 * s, 0.55, 9.8], 0.1, M.black);
    bar([1.55 * s, 0.55, 9.8], [2.2 * s, 1.0, 7.2], 0.1, M.black);
    bar([0.6 * s, -0.4, 12.0], [2.0 * s, -0.9, 8.0], 0.12, M.steel);
  });
  box(3.2, 0.1, 0.1, 0, 1.05, 9.8, M.black);

  // MARK: Forward cheeks with the nose guns (generic shapes), and grey side panels.
  plates([[2.6, 4.9], [3.9, 4.5], [5.2, 3.4], [5.2, 0.8], [2.6, 0.8]], -1.2, 1.0, M.hull, 'Cheek', 0.15);
  plates([[2.8, 4.6], [3.9, 4.3], [4.9, 3.3], [4.9, 1.6], [2.8, 1.6]], 1.0, 1.2, M.grey, null, 0.06);
  both((s) => {
    box(0.5, 0.5, 1.6, 5.4 * s, -0.6, 2.6, M.gear);
    cylinder(0.08, 2.2, 5.4 * s, -0.6, 4.4, M.steel, 'z', null, root, 8);
    box(0.08, 0.4, 2.4, 5.25 * s, 0.4, 2.4, M.black);
  });

  // MARK: Outboard pods carrying the upper wings, with their engines at the back.
  both((s) => {
    const pod = new THREE.Group();
    pod.name = `Pod${side(s)}`;
    pod.position.set(4.6 * s, 1.0, 0);
    pod.rotation.z = -0.32 * s;
    root.add(pod);
    loft([
      { z: 3.2, w: 0.6, top: 0.5, bottom: -0.6 },
      { z: 2.2, w: 1.3, top: 1.1, bottom: -1.2 },
      { z: -3.0, w: 1.3, top: 1.1, bottom: -1.2 },
      { z: -3.8, w: 1.1, top: 0.9, bottom: -1.0 },
    ], M.hull, null, pod);
    box(1.8, 1.2, 0.15, 0, -0.1, -3.85, M.glow, 'Exhaust', pod);
    box(0.08, 1.4, 3.0, 1.32 * s, -0.1, 0, M.black, null, pod);
    for (let i = 0; i < 4; i++) box(0.1, 1.2, 0.08, 1.33 * s, -0.1, 1.0 - i * 0.7, M.steel, null, pod);
  });
  // Rear frame: arms from the pods to a crossbar behind the tail.
  both((s) => {
    bar([3.5 * s, 1.7, -3.4], [2.5 * s, 1.9, -9.3], 0.35, M.hull);
    bar([3.2 * s, 0.2, -3.4], [2.5 * s, 0.4, -8.8], 0.3, M.plate);
  });
  bar([2.6, 1.95, -9.4], [-2.6, 1.95, -9.4], 0.4, M.hull);
  box(3.6, 2.2, 0.3, 0, 0, -9.1, M.grey, 'TailPlate');
  box(1.2, 0.9, 0.1, 0, 0.1, -9.28, M.black);
  both((s) => box(0.9, 0.5, 0.15, 1.3 * s, -0.9, -9.2, M.glow, 'Exhaust'));
  mesh(new THREE.SphereGeometry(0.12, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 2.2, -9.4);

  // MARK: Wings. Upper pair swept back from the pods with a little dihedral; lower pair from the
  // belly, level.
  both((s) => {
    const wing = new THREE.Group();
    wing.name = `WingUpper${side(s)}`;
    wing.position.set(5.0 * s, 2.0, 0);
    wing.rotation.z = 0.27 * s;
    root.add(wing);
    plate(mirror([[0, 1.4], [9.6, -10.2], [9.8, -11.7], [8.9, -11.7], [3.6, -6.0], [3.3, -7.8], [0.6, -7.8], [0, -4.0]], s), -0.14, 0.14, M.hull, null, 0.05, wing);
    plate(mirror([[3.6, -3.0], [5.6, -5.4], [5.2, -6.0], [3.2, -3.6]], s), 0.12, 0.2, M.yellow, null, 0.02, wing);
    plate(mirror([[5.9, -5.8], [7.0, -7.1], [6.6, -7.6], [5.5, -6.3]], s), 0.12, 0.2, M.yellow, null, 0.02, wing);
    bar([0.1 * s, 0, 1.3], [9.6 * s, 0, -10.1], 0.12, M.steel, null, wing);
    box(0.25, 0.25, 1.6, 9.8 * s, 0.15, -11.2, M.steel, null, wing);
    mesh(new THREE.SphereGeometry(0.12, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, wing)
      .position.set(9.9 * s, 0.1, -11.8);
  });
  both((s) => {
    const wing = new THREE.Group();
    wing.name = `WingLower${side(s)}`;
    wing.position.set(2.4 * s, -0.4, 0);
    wing.rotation.z = -0.03 * s;
    root.add(wing);
    plate(mirror([[0, 0.6], [8.4, -6.8], [8.4, -9.3], [0, -6.4]], s), -0.13, 0.13, M.hull, null, 0.05, wing);
    plate(mirror([[6.6, -6.6], [7.4, -7.2], [7.4, -7.7], [6.6, -7.1]], s), 0.12, 0.18, M.yellow, null, 0.02, wing);
    bar([0.1 * s, 0, 0.5], [8.3 * s, 0, -6.8], 0.1, M.steel, null, wing);
    // Wing gun (generic shape) slung under the wing.
    box(0.35, 0.5, 1.4, 6.0 * s, -0.4, -4.4, M.gear, null, wing);
    cylinder(0.07, 2.0, 6.0 * s, -0.55, -2.8, M.steel, 'z', null, wing, 8);
    mesh(new THREE.SphereGeometry(0.1, 8, 6), s > 0 ? M.navRed : M.navGreen, null, wing).position.set(8.5 * s, 0, -9.2);
  });

  // MARK: Round side hatch on the port flank, hinged at its forward edge.
  const hatch = new THREE.Group();
  hatch.name = 'Ramp';
  hatch.position.set(2.8, -0.2, 7.0);
  root.add(hatch);
  cylinder(0.95, 0.2, 0.05, 0, -0.95, M.plate, 'x', 'HatchDoor', hatch, 20);
  cylinder(0.7, 0.22, 0.06, 0, -0.95, M.panel, 'x', null, hatch, 20);
  cylinder(1.06, 0.12, 2.72, -0.2, 6.05, M.black, 'x', 'HatchFrame', root, 20);

  // MARK: Landing gear: two legs under the nose, two under the tail.
  const ground = -3.0;
  for (const [x, z, top] of [[0.8, 6.5, -1.5], [-0.8, 6.5, -1.5], [2.0, -5.0, -1.5], [-2.0, -5.0, -1.5]]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = `Gear_${x > 0 ? 'R' : 'L'}${z > 0 ? 'F' : 'B'}`;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.14, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.09, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(0.6, 0.12, 0.8, 0, -length + 0.06, 0, M.gear, null, leg);
  }

  return root;
}
