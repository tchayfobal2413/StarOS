// Original low-poly Drake Corsair, modelled by hand from public reference views (top, side, front
// and rear line drawings and renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 55 × 56 m, in flight
// configuration: one long wing to starboard, two wings in a V to port. The parts are built with the
// long wing on +X, then the whole ship is mirrored (scale x −1) to put it on the starboard side.
// Named nodes for the app: "Ramp" (the rear cargo door, hinged at its bottom edge: turning −X lowers
// it backward) and "Gear_*" (folded = as stored; turning +90° about X deploys them). Materials
// named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildCorsair(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 4, 1 / 4); // 4 m panels
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x4b5058, { map: panels, metalness: 0.4, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    plate: mat('Plate', 0x70757c, { map: panels, metalness: 0.4, roughness: 0.55 }),
    panel: mat('Panel', 0x26292e, { map: panels, metalness: 0.55, roughness: 0.6 }),
    black: mat('Black', 0x141619, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0x9aa0a8, { metalness: 0.9, roughness: 0.35 }),
    teal: mat('Accent', 0x1fc8bd, { emissive: 0x10a89e, emissiveIntensity: 0.7, metalness: 0.2, roughness: 0.4 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'DrakeCorsair';
  const { mesh, both, side, loft, plate, box, cylinder, bar } = shipKit(THREE, root);

  // MARK: Hull: a long boxy wedge from the cockpit to the wide mid section, then a narrower
  // section between the engines and the rear cargo block.
  loft([
    { z: 27.5, w: 1.9, top: 1.5, bottom: -1.9, a: 0.7, b: 0.7 },
    { z: 25.0, w: 3.4, top: 2.6, bottom: -2.6, a: 0.7, b: 0.7 },
    { z: 20.0, w: 4.6, top: 3.3, bottom: -3.1, a: 0.75, b: 0.75 },
    { z: 12.0, w: 7.0, top: 4.0, bottom: -3.6, a: 0.8, b: 0.75, c: 0.2 },
    { z: 4.0, w: 8.2, top: 4.3, bottom: -3.8, a: 0.82, b: 0.78, c: 0.18 },
    { z: -2.4, w: 8.3, top: 4.4, bottom: -3.8, a: 0.82, b: 0.78, c: 0.18 },
    { z: -3.6, w: 5.7, top: 4.4, bottom: -3.6, a: 0.8, b: 0.75, c: 0.18 },
    { z: -19.0, w: 5.6, top: 4.4, bottom: -3.3, a: 0.8, b: 0.75, c: 0.18 },
    { z: -27.4, w: 5.4, top: 4.3, bottom: -3.0, a: 0.8, b: 0.75, c: 0.18 },
  ], M.hull, 'Hull');

  // Teal bands around the hull, as on the renders.
  for (const [z, w, top, bottom] of [[5.2, 8.12, 4.36, -3.86], [-19.6, 5.66, 4.46, -3.36]]) {
    loft([
      { z: z + 0.35, w, top, bottom, a: 0.82, b: 0.78, c: 0.18 },
      { z: z - 0.35, w, top, bottom, a: 0.82, b: 0.78, c: 0.18 },
    ], M.teal, null);
  }
  // Dark band just behind the cockpit.
  loft([
    { z: 21.2, w: 4.42, top: 3.34, bottom: -3.14, a: 0.75, b: 0.75 },
    { z: 20.4, w: 4.62, top: 3.42, bottom: -3.24, a: 0.75, b: 0.75 },
  ], M.black, null);

  // Dorsal spine with its row of grey hatches, and side cargo panels.
  loft([
    { z: 18.0, w: 1.6, top: 3.9, bottom: 3.0, a: 0.6 },
    { z: 4.0, w: 2.8, top: 5.0, bottom: 4.0, a: 0.7 },
    { z: -24.0, w: 2.8, top: 5.0, bottom: 4.0, a: 0.7 },
    { z: -26.5, w: 2.2, top: 4.6, bottom: 4.0, a: 0.6 },
  ], M.plate, 'Spine');
  for (let i = 0; i < 6; i++) box(4.4, 0.35, 3.4, 0, 5.05, 1.6 - i * 4.1, M.panel);
  both((s) => {
    for (let i = 0; i < 3; i++) box(0.25, 2.6, 3.6, 8.25 * s, 1.0, 10.5 - i * 4.4, M.plate);
    box(0.2, 0.4, 20, 5.66 * s, 2.6, -11.5, M.plate);
  });

  // MARK: Cockpit: faceted glazing over the blunt nose, and its frame.
  loft([
    { z: 27.7, w: 1.55, top: 1.9, bottom: 0.2, a: 0.6 },
    { z: 25.2, w: 3.0, top: 3.0, bottom: 0.6, a: 0.6 },
    { z: 22.6, w: 3.2, top: 3.45, bottom: 1.6, a: 0.6 },
  ], M.glass, 'Canopy');
  bar([0, 1.95, 27.7], [0, 3.05, 25.2], 0.16, M.black);
  bar([0, 3.05, 25.2], [0, 3.5, 22.6], 0.16, M.black);
  both((s) => {
    bar([1.0 * s, 1.95, 27.7], [1.9 * s, 3.05, 25.2], 0.16, M.black);
    bar([1.9 * s, 3.05, 25.2], [2.0 * s, 3.5, 22.6], 0.16, M.black);
    bar([1.55 * s, 1.2, 27.7], [3.0 * s, 2.2, 25.2], 0.16, M.black);
  });
  box(6.2, 0.18, 0.18, 0, 3.05, 25.2, M.black);
  // Chin block and the four forward guns (generic shapes) around the nose.
  box(3.0, 1.2, 2.6, 0, -2.4, 25.8, M.panel, 'Chin');
  for (const [x, y] of [[3.3, 0.9], [-3.3, 0.9], [2.6, -2.4], [-2.6, -2.4]]) {
    box(0.8, 0.8, 2.4, x, y, 25.0, M.gear);
    cylinder(0.14, 5, x, y, 28.4, M.steel, 'z', null, root, 8);
  }

  // MARK: Side gun turrets: a ball in a ring on each flank of the forward hull.
  both((s) => {
    const g = new THREE.Group();
    g.name = `TurretSide${side(s)}`;
    g.position.set(7.3 * s, 0.4, 12.4);
    root.add(g);
    cylinder(2.5, 1.0, 0, 0, 0, M.plate, 'x', null, g, 24);
    mesh(new THREE.SphereGeometry(1.9, 18, 12), M.panel, null, g).position.x = 0.6 * s;
    box(1.2, 0.9, 1.2, 1.9 * s, 0, 0.2, M.glass, null, g);
    for (const y of [0.45, -0.45]) cylinder(0.12, 4, 1.8 * s, y, 2.4, M.black, 'z', null, g, 8);
  });
  // Remote turret on top of the rear block.
  cylinder(1.4, 0.5, 0, 5.25, -21.5, M.black, 'y', 'TurretTop', root, 20);
  box(1.8, 1.0, 2.0, 0, 6.0, -21.5, M.plate);
  both((s) => cylinder(0.12, 3.6, 0.5 * s, 6.1, -19.4, M.black, 'z', null, root, 8));

  // MARK: Engines: a nacelle on each side on a big rotating ring, small thrusters below.
  both((s) => {
    const g = new THREE.Group();
    g.name = `Engine${side(s)}`;
    g.position.set(10.6 * s, 1.0, 0);
    root.add(g);
    loft([
      { z: -2.6, w: 2.0, top: 2.0, bottom: -2.0, a: 0.5, b: 0.5, c: 0.3, d: 0.3 },
      { z: -4.2, w: 2.7, top: 2.7, bottom: -2.7, a: 0.5, b: 0.5, c: 0.3, d: 0.3 },
      { z: -16.0, w: 2.7, top: 2.7, bottom: -2.7, a: 0.5, b: 0.5, c: 0.3, d: 0.3 },
      { z: -18.6, w: 2.3, top: 2.3, bottom: -2.3, a: 0.5, b: 0.5, c: 0.3, d: 0.3 },
    ], M.hull, null, g);
    box(2.6, 2.4, 0.3, 0, 0.1, -2.5, M.black, 'Intake', g);
    for (let i = 0; i < 5; i++) box(2.4, 0.08, 0.1, 0, -0.9 + i * 0.5, -2.32, M.steel, null, g);
    cylinder(1.9, 0.3, 0, 0, -18.75, M.black, 'z', null, g, 20);
    cylinder(1.55, 0.2, 0, 0, -18.9, M.glow, 'z', 'Exhaust', g, 20);
    box(0.25, 0.3, 11, 2.72 * s, 1.2, -10, M.teal, null, g);
    // Ring linking the nacelle to the hull.
    cylinder(4.0, 2.6, -3.7 * s, 0, -11, M.plate, 'x', `EngineRing${side(s)}`, g, 28);
    cylinder(3.3, 2.8, -3.7 * s, 0, -11, M.panel, 'x', null, g, 24);
    // Lower thrusters.
    cylinder(1.2, 7, -0.6 * s, -3.6, -14.5, M.plate, 'z', null, g, 14);
    cylinder(0.85, 0.2, -0.6 * s, -3.6, -18.05, M.glow, 'z', 'Exhaust', g, 14);
  });

  // MARK: Wings. Starboard: one long swept wing, level. Port: two wings in a V on hinges.
  {
    const wing = new THREE.Group();
    wing.name = 'WingR';
    wing.position.set(13.0, 1.0, 0);
    root.add(wing);
    plate([[0, -3.8], [22.6, -15.0], [22.6, -19.2], [0, -18.8]], -0.45, 0.45, M.hull, null, 0.15, wing);
    plate([[6, -9.2], [20.2, -16.2], [20.2, -18.4], [6, -17.8]], 0.4, 0.6, M.plate, null, 0.06, wing);
    bar([0.2, 0, -3.9], [22.5, 0, -15.1], 0.3, M.steel, null, wing);
    // Tip pod with its gun, and gun mounts under the wing.
    box(1.6, 1.4, 6.0, 23.0, 0, -17.2, M.panel, 'WingTipPod', wing);
    cylinder(0.14, 4.5, 23.0, 0.1, -12.0, M.steel, 'z', null, wing, 8);
    mesh(new THREE.SphereGeometry(0.22, 8, 6), M.navGreen, 'NavLightR', wing).position.set(23.85, 0, -18);
    for (let i = 0; i < 4; i++) {
      const x = 4 + i * 3.2;
      box(0.6, 0.8, 1.6, x, -0.8, -6 - i * 1.6, M.gear, null, wing);
      cylinder(0.11, 3.2, x, -0.9, -3.8 - i * 1.6, M.steel, 'z', null, wing, 8);
    }
  }
  for (const [name, y, angle] of [['WingLUpper', 3.6, Math.PI - 0.93], ['WingLLower', -1.8, -(Math.PI - 0.93)]]) {
    const wing = new THREE.Group();
    wing.name = name;
    wing.position.set(-12.2, y, 0);
    wing.rotation.z = angle;
    root.add(wing);
    cylinder(0.9, 3.0, 0, 0, -6.0, M.steel, 'z', null, wing, 12);
    plate([[0, -4.8], [14.2, -16.6], [14.2, -18.9], [0, -18.0]], -0.35, 0.35, M.hull, null, 0.12, wing);
    plate([[3, -8.0], [12.6, -15.9], [12.6, -17.6], [3, -17.0]], 0.3, 0.48, M.plate, null, 0.05, wing);
    bar([0.2, 0, -4.9], [14.1, 0, -16.7], 0.26, M.steel, null, wing);
    mesh(new THREE.SphereGeometry(0.2, 8, 6), M.navRed, null, wing).position.set(14.3, 0, -18.4);
  }

  // MARK: Rear cargo door, hinged at its bottom edge; closed it stands upright.
  box(10.2, 7.0, 0.4, 0, 0.8, -27.35, M.panel, 'CargoBay');
  const ramp = new THREE.Group();
  ramp.name = 'Ramp';
  ramp.position.set(0, -2.6, -27.6);
  root.add(ramp);
  box(8.4, 6.4, 0.4, 0, 3.2, 0, M.plate, 'RampDoor', ramp);
  for (let i = 0; i < 9; i++) box(7.4, 0.12, 0.15, 0, 0.8 + i * 0.6, -0.25, M.black, null, ramp);
  bar([-3.6, 0.6, -0.3], [3.6, 5.8, -0.3], 0.2, M.steel, null, ramp);
  bar([3.6, 0.6, -0.3], [-3.6, 5.8, -0.3], 0.2, M.steel, null, ramp);
  mesh(new THREE.SphereGeometry(0.22, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 4.6, -27.5);

  // MARK: Landing gear: two legs under the nose, two under the engine rings.
  const ground = -7.0;
  for (const [x, z, top] of [[1.3, 19, -3.0], [-1.3, 19, -3.0], [7.0, -11, -3.2], [-7.0, -11, -3.2]]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = `Gear_${x > 0 ? 'R' : 'L'}${z > 0 ? 'F' : 'B'}`;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.4, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.25, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(1.6, 0.35, 2.0, 0, -length + 0.18, 0, M.gear, null, leg);
  }

  root.scale.x = -1; // built mirrored: long wing to starboard (−X), V wings to port (+X)
  return root;
}
