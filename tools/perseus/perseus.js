// Original low-poly RSI Perseus, modelled by hand from public reference views (top, side, front and
// rear line drawings and renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 100 × 50 × 25 m.
// Named nodes for the app: "Ramp" (the belly ramp, hinged at its aft edge: turning +X lowers its
// front end) and "Gear_*" (folded = as stored; turning +90° about X deploys them). Materials named
// "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildPerseus(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 6, 1 / 6); // 6 m panels
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x464a50, { map: panels, metalness: 0.4, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    plate: mat('Plate', 0x5f646b, { map: panels, metalness: 0.4, roughness: 0.55 }),
    light: mat('HullLight', 0xaeb3b9, { map: panels, metalness: 0.35, roughness: 0.5 }),
    panel: mat('Panel', 0x25282c, { map: panels, metalness: 0.55, roughness: 0.6 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0x9aa0a8, { metalness: 0.9, roughness: 0.35 }),
    red: mat('Accent', 0xff3a2a, { emissive: 0xff2010, emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.4 }),
    glass: mat('Glass', 0x2a1e0e, { metalness: 0.6, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x1a1006 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'RSIPerseus';
  const { mesh, both, side, loft, plate, plates, box, cylinder, prism, coffin, bar } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();

  // MARK: Main hull: a long flat blade, sharp at the nose, widest amidships.
  loft([
    { z: 50.0, w: 0.4, top: 0.4, bottom: -0.3, a: 0.5, b: 0.5 },
    { z: 46.0, w: 1.8, top: 1.0, bottom: -1.2, a: 0.5, b: 0.5 },
    { z: 40.0, w: 3.8, top: 1.7, bottom: -2.5, a: 0.55, b: 0.55 },
    { z: 27.0, w: 8.2, top: 2.9, bottom: -4.4, a: 0.6, b: 0.6, c: 0.35 },
    { z: 10.0, w: 12.8, top: 4.4, bottom: -5.1, a: 0.6, b: 0.6, c: 0.35 },
    { z: -10.0, w: 12.6, top: 4.8, bottom: -4.6, a: 0.6, b: 0.6, c: 0.35 },
    { z: -24.0, w: 10.0, top: 4.2, bottom: -3.9, a: 0.6, b: 0.6, c: 0.35 },
    { z: -32.0, w: 8.0, top: 3.6, bottom: -3.4, a: 0.6, b: 0.6, c: 0.35 },
  ], M.hull, 'Hull');
  // Light grey skin over the nose, as on the renders.
  loft([
    { z: 46.2, w: 1.96, top: 1.08, bottom: -1.3, a: 0.5, b: 0.5 },
    { z: 40.0, w: 3.87, top: 1.77, bottom: -2.57, a: 0.55, b: 0.55 },
    { z: 34.0, w: 5.9, top: 2.33, bottom: -3.5, a: 0.58, b: 0.58, c: 0.33 },
  ], M.light, 'NoseSkin');
  both((s) => {
    for (let i = 0; i < 6; i++) box(0.25, 0.5, 1.4, (11.6 - i * 0.05) * s, -0.6 - i * 0.15, 7 - i * 4, M.red);
  });
  // Keel.
  loft([
    { z: 38, w: 1.5, top: -2.2, bottom: -3.2, a: 1, b: 0.8 },
    { z: 20, w: 5.5, top: -4.6, bottom: -5.6, a: 1, b: 0.8 },
    { z: -22, w: 6.0, top: -3.9, bottom: -5.0, a: 1, b: 0.8 },
  ], M.plate, 'Keel');

  // Side ledges and the gun bays along the flanks.
  plates([[8.4, 27.5], [12.4, 22], [14.8, 10], [14.8, -6], [13, -9], [8.5, -9]], -2.6, 0.6, M.plate, 'Ledge', 0.3);
  both((s) => {
    for (const z of [7, -6]) {
      const g = new THREE.Group();
      g.name = `SideTurret${side(s)}${z > 0 ? 'F' : 'B'}`;
      g.position.set(14.9 * s, -1.8, z);
      root.add(g);
      box(1.8, 3.0, 4.4, 0.6 * s, -0.2, 0, M.panel, null, g);
      cylinder(1.1, 1.4, 1.4 * s, -0.4, 0.3, M.black, 'x', null, g, 14);
      both((t) => cylinder(0.12, 3.4, 1.8 * s, -0.4 + 0.35 * t, 2.4, M.steel, 'z', null, g, 8));
    }
    box(1.2, 2.6, 7.2, 15.2 * s, -1.8, 0.5, M.plate);
    box(0.25, 0.35, 12, 15.85 * s, -0.4, 0.5, M.black);
  });

  // MARK: Dorsal superstructure with the bridge glazing at its front.
  loft([
    { z: 3.0, w: 2.6, top: 5.2, bottom: 4.0, a: 0.6 },
    { z: -3.0, w: 5.0, top: 8.0, bottom: 4.2, a: 0.7, c: 0.25 },
    { z: -8.0, w: 5.4, top: 8.8, bottom: 4.4, a: 0.75, c: 0.2 },
    { z: -29.0, w: 5.4, top: 8.8, bottom: 4.0, a: 0.75, c: 0.2 },
    { z: -33.5, w: 4.2, top: 7.6, bottom: 3.4, a: 0.7 },
  ], M.plate, 'Superstructure');
  loft([
    { z: 2.2, w: 2.2, top: 5.6, bottom: 4.6, a: 0.55 },
    { z: -1.6, w: 3.9, top: 7.7, bottom: 5.6, a: 0.6 },
    { z: -3.6, w: 4.0, top: 8.25, bottom: 6.8, a: 0.6 },
  ], M.glass, 'Bridge');
  bar([0, 5.6, 2.2], [0, 7.75, -1.6], 0.18, M.black);
  both((s) => bar([1.3 * s, 5.5, 2.1], [2.4 * s, 7.6, -1.6], 0.18, M.black));
  // Hatches and a raised block on top, and the side intake grilles of the superstructure.
  for (let i = 0; i < 4; i++) box(6.4, 0.3, 3.6, 0, 8.9, -11 - i * 4.4, M.panel);
  box(4.4, 1.4, 6, 0, 9.5, -27, M.hull);
  both((s) => {
    box(0.3, 1.6, 14, 5.45 * s, 6.2, -17, M.black);
    for (let i = 0; i < 10; i++) box(0.35, 1.3, 0.2, 5.5 * s, 6.2, -11 - i * 1.3, M.steel);
  });

  // MARK: Delta wings with their light leading panels.
  both((s) => {
    const wing = new THREE.Group();
    wing.name = `Wing${side(s)}`;
    wing.position.set(0, 1.2, 0);
    wing.rotation.z = -0.06 * s;
    root.add(wing);
    plate(mirror([[6, 2], [23.6, -19.8], [24.6, -20.6], [24.8, -24.6], [14, -26.4], [6, -26.4]], s), -0.7, 0.7, M.hull, null, 0.25, wing);
    plate(mirror([[9, -2], [21.8, -18.4], [21.6, -20.2], [11, -10]], s), 0.6, 0.9, M.light, null, 0.08, wing);
    plate(mirror([[14, -12], [20, -20], [20, -24], [14, -24]], s), 0.6, 0.95, M.panel, null, 0.08, wing);
    box(0.5, 2.6, 4.2, 24.6 * s, 1.0, -22.6, M.plate, null, wing);
    mesh(new THREE.SphereGeometry(0.35, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, wing)
      .position.set(24.9 * s, 2.4, -22.6);
  });

  // MARK: Engines: four nacelles in an X at the stern, each with a fin and long antennas.
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const g = new THREE.Group();
    g.name = `Engine${sy > 0 ? 'Top' : 'Bottom'}${side(sx)}`;
    g.position.set(13.2 * sx, sy > 0 ? 3.0 : -3.4, 0);
    root.add(g);
    const h = sy > 0 ? 6.4 : 3.6;
    prism(coffin(7.2, h), -48.5, -26.5, M.plate, null, 0.35, g);
    prism(coffin(7.6, h * 0.45).map(([x, y]) => [x, y + h * 0.1]), -45, -30, M.panel, null, 0.1, g);
    prism(coffin(6.0, h - 1), -49.4, -48.4, M.black, null, 0.1, g);
    box(5.0, h - 1.8, 0.3, 0, 0, -49.5, M.glow, 'Exhaust', g);
    box(5.4, 0.25, 0.4, 0, 0, -49.7, M.black, null, g);
    // Swept tip extending forward on the outboard side.
    plate(mirror([[2.2, -26.5], [3.6, -20], [3.6, -30]], sx), -h * 0.3, h * 0.3, M.hull, null, 0.15, g);
    // Fin above the top nacelles, below the bottom ones, canted outward.
    const fin = new THREE.Group();
    fin.position.set(1.6 * sx, (h / 2) * sy, 0);
    fin.rotation.z = (sy > 0 ? -0.35 : 0.5) * sx;
    g.add(fin);
    prism([[-0.3, 0], [0.3, 0], [0.3, 4.6 * sy], [-0.3, 4.6 * sy]], -44, -36, M.hull, null, 0.1, fin);
    // Antennas.
    bar([3.4 * sx, 0.5 * sy, -32], [12.5 * sx, 3.5 * sy, -38], 0.22, M.steel, null, g);
  }
  // Stern block between the nacelles.
  loft([
    { z: -31, w: 6.6, top: 3.2, bottom: -3.2, a: 0.6, b: 0.6 },
    { z: -44, w: 5.0, top: 2.6, bottom: -2.4, a: 0.6, b: 0.6 },
  ], M.panel, 'Stern');
  box(5.6, 3.0, 0.4, 0, 0, -44.1, M.glow, 'Exhaust');
  box(3.2, 4.4, 10, 0, 6.4, -36, M.plate, 'TailBlock');
  mesh(new THREE.SphereGeometry(0.35, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 8.8, -40.5);

  // MARK: Turrets: the big forward turret with its long guns, a dorsal one and a ventral one.
  {
    const g = new THREE.Group();
    g.name = 'TurretForward';
    g.position.set(0, 2.6, 29);
    root.add(g);
    cylinder(2.8, 0.6, 0, 0.3, 0, M.black, 'y', null, g, 24);
    box(4.8, 2.6, 8.4, 0, 1.8, -0.5, M.plate, null, g);
    box(2.8, 1.2, 2.6, 0, 3.4, 1.4, M.glass, null, g);
    both((s) => {
      box(1.0, 1.0, 5, 2.1 * s, 1.7, 5.5, M.gear, null, g);
      cylinder(0.28, 12, 2.1 * s, 1.7, 13.5, M.steel, 'z', null, g, 10);
      cylinder(0.42, 1.4, 2.1 * s, 1.7, 19.2, M.gear, 'z', null, g, 10);
    });
  }
  const turret = (name, x, y, z, flip = 1) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    if (flip < 0) g.rotation.z = Math.PI;
    root.add(g);
    cylinder(1.8, 0.5, 0, 0.2, 0, M.black, 'y', null, g, 20);
    box(2.8, 1.4, 3.0, 0, 1.0, 0, M.plate, null, g);
    both((s) => cylinder(0.15, 4.5, 0.7 * s, 1.0, 3.6, M.black, 'z', null, g, 8));
  };
  turret('TurretTop', 0, 10.2, -19);
  turret('TurretBelly', 0, -5.0, -16, -1);

  // MARK: Belly ramp, hinged at its aft edge; closed it lies flush with the belly.
  const ramp = new THREE.Group();
  ramp.name = 'Ramp';
  ramp.position.set(0, -5.15, 0);
  root.add(ramp);
  box(4.6, 0.4, 10, 0, 0, 5, M.panel, 'RampDoor', ramp);
  for (let i = 0; i < 5; i++) box(4.0, 0.12, 0.35, 0, -0.25, 1.2 + i * 2, M.black, null, ramp);

  // MARK: Landing gear: four legs folded into the belly.
  const ground = -10.5;
  for (const [x, z, top] of [[5.6, 20, -5.2], [-5.6, 20, -5.2], [7.2, -18, -4.4], [-7.2, -18, -4.4]]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = `Gear_${x > 0 ? 'R' : 'L'}${z > 0 ? 'F' : 'B'}`;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.6, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 12);
    cylinder(0.38, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 10);
    box(2.6, 0.5, 2.4, 0, -length + 0.25, 0, M.gear, null, leg);
  }

  return root;
}
