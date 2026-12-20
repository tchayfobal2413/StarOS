// Original low-poly MISC Freelancer, modelled by hand from public reference views (top, side, front,
// rear and isometric renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 38 × 23.5 × 9.5 m.
// Named nodes for the app: "Ramp" (the rear cargo ramp, hinged at its bottom edge: turning −X
// lowers it) and "Gear_*" (folded = as stored; turning +90° about X deploys them). Materials named
// "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildFreelancer(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 4, 1 / 4);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x9a9ea3, { map: panels, metalness: 0.6, roughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    plate: mat('Plate', 0x6b7076, { map: panels, metalness: 0.55, roughness: 0.45 }),
    dark: mat('Dark', 0x3a3e43, { map: panels, metalness: 0.55, roughness: 0.5 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0xa8adb3, { metalness: 0.9, roughness: 0.3 }),
    orange: mat('Orange', 0xd8892c, { emissive: 0x3a1e00, metalness: 0.3, roughness: 0.5 }),
    blue: mat('Accent', 0x4d8dff, { emissive: 0x2a64ff, emissiveIntensity: 1.0, metalness: 0.2, roughness: 0.4 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'MISCFreelancer';
  const { mesh, both, side, loft, plate, box, cylinder, prism, coffin, bar } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();

  // MARK: Fuselage: a rounded nose with the cockpit, then the long body to the square stern.
  loft([
    { z: 19.0, w: 1.4, top: 0.7, bottom: -0.8, a: 0.6, b: 0.6, c: 0.4, d: 0.35 },
    { z: 18.0, w: 2.3, top: 1.9, bottom: -1.7, a: 0.6, b: 0.65 },
    { z: 15.0, w: 2.6, top: 3.0, bottom: -2.3, a: 0.6, b: 0.7 },
    { z: 11.0, w: 2.7, top: 3.4, bottom: -2.6, a: 0.6, b: 0.7 },
    { z: 7.0, w: 3.1, top: 3.2, bottom: -2.9, a: 0.6, b: 0.7 },
    { z: 3.0, w: 3.6, top: 3.0, bottom: -3.0, a: 0.6, b: 0.72 },
    { z: -2.0, w: 3.85, top: 3.0, bottom: -3.1, a: 0.62, b: 0.75 },
    { z: -11.0, w: 3.85, top: 3.0, bottom: -3.1, a: 0.62, b: 0.75 },
    { z: -12.0, w: 3.6, top: 3.2, bottom: -2.9, a: 0.62, b: 0.75 },
    { z: -18.0, w: 3.75, top: 3.0, bottom: -2.4, a: 0.62, b: 0.75 },
    { z: -19.0, w: 3.5, top: 2.6, bottom: -2.1, a: 0.62, b: 0.75 },
  ], M.hull, 'Fuselage');
  // Cockpit glazing: the oval roof window and the slanted front windows.
  loft([
    { z: 18.5, w: 0.7, top: 1.75, bottom: 1.2, a: 0.6, b: 1 },
    { z: 17.4, w: 1.15, top: 2.6, bottom: 1.9, a: 0.6, b: 1 },
    { z: 16.0, w: 1.0, top: 3.05, bottom: 2.5, a: 0.6, b: 1 },
    { z: 15.2, w: 0.6, top: 3.15, bottom: 2.7, a: 0.6, b: 1 },
  ], M.glass, 'RoofWindow');
  both((s) => {
    const w = plate(mirror([[1.2, 18.7], [2.3, 17.8], [2.6, 15.2], [2.5, 14.6], [1.6, 17.0]], s), 0.6, 1.5, M.glass, 'Window', 0.05);
    w.position.x = 0.05 * s;
    box(0.1, 0.18, 9.0, 2.62 * s, -0.2, 13.5, M.dark);
    box(0.08, 0.06, 6.0, 3.0 * s, 1.0, 5.0, M.blue);
  });
  // Dark roof panel from the cockpit to the turret.
  loft([
    { z: 15.0, w: 1.6, top: 3.05, bottom: 2.7, a: 0.7, b: 1 },
    { z: 7.5, w: 1.9, top: 3.3, bottom: 2.9, a: 0.7, b: 1 },
    { z: 6.2, w: 1.3, top: 3.2, bottom: 2.9, a: 0.7, b: 1 },
  ], M.plate, 'Roof');

  // MARK: Dorsal turret behind the cockpit, and the side gun mounts.
  cylinder(1.6, 0.5, 0, 3.25, 4.1, M.dark, 'y', 'TurretRing', root, 20);
  const dome = mesh(new THREE.SphereGeometry(1.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.glass, 'TurretDome');
  dome.position.set(0, 3.45, 4.1);
  both((s) => {
    // The round housing on each flank.
    cylinder(2.2, 0.5, 3.55 * s, 0, 3.0, M.plate, 'x', null, root, 24);
    cylinder(1.5, 0.55, 3.6 * s, 0, 3.0, M.dark, 'x', null, root, 20);
    box(0.7, 0.8, 2.4, 4.2 * s, 0, 3.0, M.steel);
    for (const dy of [0.2, -0.2]) cylinder(0.08, 3.0, 4.5 * s, dy, 5.2, M.steel, 'z', null, root, 6);
    // Side gun pylon ahead of the housing.
    bar([3.0 * s, 1.6, 7.6], [5.4 * s, 1.9, 7.6], 0.5, M.plate);
    cylinder(0.12, 3.2, 5.4 * s, 1.9, 8.4, M.steel, 'z', null, root, 6);
    // Orange-framed side door.
    box(0.08, 2.0, 1.2, 3.12 * s, 0.2, 7.9, M.dark);
    box(0.06, 2.15, 1.35, 3.1 * s, 0.2, 7.9, M.orange);
  });

  // MARK: Cargo hump over the hold, and the rear turret on the stern.
  loft([
    { z: -3.8, w: 3.0, top: 3.1, bottom: 2.5, a: 0.7, b: 1 },
    { z: -5.0, w: 3.35, top: 4.4, bottom: 2.6, a: 0.75, b: 1 },
    { z: -11.0, w: 3.35, top: 4.6, bottom: 2.6, a: 0.75, b: 1 },
    { z: -11.8, w: 2.8, top: 3.6, bottom: 2.6, a: 0.75, b: 1 },
  ], M.plate, 'CargoHump');
  for (let i = 0; i < 3; i++) box(5.4, 0.05, 0.12, 0, 4.47 + i * 0.05, -6.0 - i * 2.2, M.dark);
  cylinder(1.0, 0.5, 0, 3.4, -14.5, M.dark, 'y', 'RearTurretRing', root, 16);
  box(1.6, 0.9, 1.6, 0, 4.1, -14.5, M.steel, 'RearTurret');
  both((s) => cylinder(0.08, 2.2, 0.45 * s, 4.2, -13.3, M.steel, 'z', null, root, 6));
  both((s) => box(0.7, 0.5, 0.5, 2.6 * s, 3.1, -17.6, M.dark));
  // Belly cargo pod.
  loft([
    { z: -2.4, w: 2.6, top: -2.8, bottom: -3.4, a: 1, b: 0.9 },
    { z: -3.4, w: 3.0, top: -2.9, bottom: -3.9, a: 1, b: 0.9 },
    { z: -11.6, w: 3.0, top: -2.9, bottom: -3.9, a: 1, b: 0.9 },
    { z: -12.4, w: 2.6, top: -2.8, bottom: -3.3, a: 1, b: 0.9 },
  ], M.plate, 'BellyPod');

  // MARK: Engine nacelles on pylons, each carrying a wide wing outboard.
  both((s) => {
    const g = new THREE.Group();
    g.name = `Nacelle${side(s)}`;
    g.position.set(6.35 * s, 1.1, 0);
    root.add(g);
    prism(coffin(2.9, 2.7), -15.4, -0.2, M.hull, null, 0.3, g);
    prism(coffin(2.95, 0.8).map(([x, y]) => [x, y + 1.0]), -13.0, -1.0, M.plate, null, 0.08, g);
    box(2.2, 1.5, 0.12, 0, -0.1, -0.15, M.black, null, g);
    cylinder(1.15, 1.4, 0, 0, -16.0, M.steel, 'z', null, g, 18);
    for (let i = 0; i < 3; i++) cylinder(1.22, 0.12, 0, 0, -15.6 - i * 0.4, M.dark, 'z', null, g, 18);
    cylinder(0.9, 0.1, 0, 0, -16.75, M.glow, 'z', 'Exhaust', g, 18);
    box(0.08, 0.06, 4.0, -1.45 * s, -0.4, -7.0, M.blue, null, g);
    // Pylon to the body.
    box(2.2, 1.2, 3.0, -2.4 * s, -0.2, -6.3, M.plate, null, g);
    // Wing: flat, outboard of the nacelle, below its centre line.
    plate(mirror([[1.2, -5.6], [5.1, -9.6], [5.1, -18.9], [2.2, -19.0], [2.2, -16.4], [1.2, -14.0]], s), -1.35, -0.9, M.plate, null, 0.15, g);
    box(0.1, 0.06, 6.0, 5.0 * s, -1.1, -14.0, M.blue, null, g);
    mesh(new THREE.SphereGeometry(0.15, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, g).position.set(5.15 * s, -1.1, -18.6);
  });

  // MARK: Rear: the cargo ramp in the square stern, hinged at its bottom edge.
  box(5.2, 4.2, 0.1, 0, 0.2, -19.0, M.black, 'RampFrame');
  const ramp = new THREE.Group();
  ramp.name = 'Ramp';
  ramp.position.set(0, -1.9, -19.06);
  root.add(ramp);
  box(4.6, 3.8, 0.18, 0, 1.9, -0.09, M.plate, 'RampDoor', ramp);
  for (let i = 0; i < 4; i++) box(4.0, 0.12, 0.06, 0, 0.6 + i * 0.85, -0.2, M.dark, null, ramp);
  mesh(new THREE.SphereGeometry(0.15, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 2.8, -18.9);

  // MARK: Landing gear: one leg under the nose, two under the hold.
  const ground = -4.6;
  for (const [x, z, top, name] of [[0, 13.0, -2.5, 'Gear_F'], [2.6, -13.5, -2.6, 'Gear_R'], [-2.6, -13.5, -2.6, 'Gear_L']]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.22, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.14, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(1.0, 0.18, 1.2, 0, -length + 0.09, 0, M.gear, null, leg);
  }

  return root;
}
