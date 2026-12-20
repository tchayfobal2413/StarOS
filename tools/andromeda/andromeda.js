// Original low-poly RSI Constellation Andromeda, modelled by hand from public reference views (top,
// side, front, rear and isometric renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 61 × 26 × 14 m.
// Named nodes for the app: "Ramp" (the belly cargo ramp, hinged at its aft edge: turning +X lowers
// its front end) and "Gear_*" (folded = as stored; turning +90° about X deploys them). Materials
// named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildAndromeda(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 4, 1 / 4);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0xe4e7ea, { map: panels, metalness: 0.25, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    grey: mat('Grey', 0x9eabb8, { map: panels, metalness: 0.4, roughness: 0.45 }),
    dark: mat('Dark', 0x2c3036, { map: panels, metalness: 0.55, roughness: 0.5 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0xa0a6ad, { metalness: 0.9, roughness: 0.3 }),
    blue: mat('Accent', 0x4da8ff, { emissive: 0x2a84ff, emissiveIntensity: 1.0, metalness: 0.2, roughness: 0.4 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0x9fd4ff, { emissive: 0x2a8cff, emissiveIntensity: 1.8 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'RSIConstellationAndromeda';
  const { mesh, both, side, loft, plate, box, cylinder, prism, coffin, bar } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();

  // MARK: Hull: the bridge at the nose, a narrower neck, the wide main body, then the tail.
  loft([
    { z: 26.0, w: 3.2, top: 1.6, bottom: -2.2, a: 0.6, b: 0.6 },
    { z: 24.5, w: 4.4, top: 2.8, bottom: -2.9, a: 0.6, b: 0.65 },
    { z: 19.0, w: 4.6, top: 3.0, bottom: -3.0, a: 0.6, b: 0.7 },
    { z: 16.5, w: 4.0, top: 2.8, bottom: -2.8, a: 0.6, b: 0.7 },
    { z: 7.0, w: 4.1, top: 2.9, bottom: -3.0, a: 0.6, b: 0.7 },
    { z: 5.0, w: 5.6, top: 3.3, bottom: -3.6, a: 0.6, b: 0.72 },
    { z: -12.0, w: 6.1, top: 3.4, bottom: -3.8, a: 0.62, b: 0.75 },
    { z: -14.0, w: 4.4, top: 3.0, bottom: -3.4, a: 0.62, b: 0.75 },
    { z: -26.0, w: 4.3, top: 2.6, bottom: -3.0, a: 0.62, b: 0.75 },
    { z: -28.0, w: 3.4, top: 1.8, bottom: -2.2, a: 0.62, b: 0.75 },
  ], M.hull, 'Hull');
  // Grey belly band and the cargo bay under the main body.
  loft([
    { z: 5.0, w: 4.0, top: -3.4, bottom: -4.2, a: 1, b: 0.85 },
    { z: -22.0, w: 4.0, top: -3.2, bottom: -4.2, a: 1, b: 0.85 },
    { z: -23.5, w: 3.4, top: -3.0, bottom: -3.6, a: 1, b: 0.85 },
  ], M.grey, 'CargoBay');
  // Raised spine over the main body, with hatches.
  loft([
    { z: 6.0, w: 2.6, top: 3.6, bottom: 2.8, a: 0.7, b: 1 },
    { z: -11.0, w: 3.0, top: 4.0, bottom: 3.0, a: 0.7, b: 1 },
    { z: -13.5, w: 2.0, top: 3.5, bottom: 2.8, a: 0.7, b: 1 },
  ], M.hull, 'Spine');
  both((s) => {
    plate(mirror([[1.2, 2.5], [3.6, 2.5], [3.6, -2.5], [1.2, -2.5]], s), 3.55, 3.85, M.dark, null, 0.06);
    plate(mirror([[4.0, 1.0], [5.6, 1.0], [5.8, -8.0], [4.2, -8.0]], s), 3.05, 3.3, M.grey, null, 0.06);
    box(0.1, 0.12, 14, 5.9 * s, 0.4, -4.0, M.blue);
    box(0.1, 0.12, 8, 4.15 * s, 0.6, 12.0, M.blue);
  });

  // MARK: Bridge: wraparound glazing in a dark cage at the nose.
  loft([
    { z: 30.0, w: 1.4, top: 0.4, bottom: -1.2, a: 0.5, b: 0.5 },
    { z: 28.0, w: 2.8, top: 1.4, bottom: -1.9, a: 0.55, b: 0.6 },
    { z: 26.0, w: 3.25, top: 1.65, bottom: -2.25, a: 0.6, b: 0.6 },
  ], M.glass, 'Bridge');
  const cage = [[30.1, 0.5, 1.5], [28.0, 1.5, 2.9], [26.0, 1.75, 3.35]];
  both((s) => {
    for (let i = 0; i + 1 < cage.length; i++) {
      const [z0, y0, w0] = cage[i], [z1, y1, w1] = cage[i + 1];
      bar([w0 * 0.55 * s, y0, z0], [w1 * 0.6 * s, y1, z1], 0.18, M.black);
      bar([w0 * s, y0 - 0.9, z0], [w1 * s, y1 - 1.1, z1], 0.18, M.black);
      bar([w0 * 0.6 * s, -1.3 - i * 0.4, z0], [w1 * 0.6 * s, -1.7 - i * 0.4, z1], 0.18, M.black);
    }
  });
  for (const [z, y, w] of cage) box(w * 2, 0.18, 0.18, 0, y, z, M.black);
  // Roof of the bridge section and its blue-lit side pods.
  loft([
    { z: 25.5, w: 3.0, top: 3.4, bottom: 2.6, a: 0.65, b: 1 },
    { z: 17.0, w: 3.2, top: 3.6, bottom: 2.8, a: 0.65, b: 1 },
    { z: 16.0, w: 2.4, top: 3.2, bottom: 2.6, a: 0.65, b: 1 },
  ], M.hull, 'BridgeRoof');
  both((s) => {
    box(1.4, 1.2, 6.0, 4.8 * s, 0.2, 20.5, M.grey);
    box(0.08, 0.3, 2.2, 5.52 * s, 0.4, 20.5, M.blue);
  });

  // MARK: Forward wings beside the bridge, with the missile racks on top.
  both((s) => {
    const g = new THREE.Group();
    g.name = `Wing${side(s)}`;
    root.add(g);
    plate(mirror([[4.4, 21.2], [9.3, 19.6], [9.7, 13.5], [6.2, 6.3], [4.4, 7.5]], s), -0.6, 0.6, M.hull, null, 0.2, g);
    plate(mirror([[9.3, 19.6], [9.7, 13.5], [9.3, 13.5], [8.9, 19.4]], s), -0.65, 0.65, M.grey, null, 0.05, g);
    for (const z of [17.8, 15.5]) {
      box(2.3, 0.7, 2.0, 7.0 * s, 0.9, z, M.dark, null, g);
      box(2.0, 0.08, 1.7, 7.0 * s, 1.27, z, M.grey, null, g);
    }
    mesh(new THREE.SphereGeometry(0.2, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, g).position.set(9.6 * s, 0, 16.0);
  });

  // MARK: Turrets: one dorsal ahead of the main body, one under the belly.
  cylinder(1.6, 0.5, 0, 3.15, 13.8, M.dark, 'y', 'TurretTop', root, 20);
  box(1.8, 0.9, 2.0, 0, 3.8, 13.8, M.hull);
  both((s) => cylinder(0.12, 3.2, 0.5 * s, 3.9, 15.8, M.steel, 'z', null, root, 6));
  cylinder(1.4, 0.5, 0, -4.45, -3.0, M.dark, 'y', 'TurretBelly', root, 20);
  box(1.6, 0.8, 1.8, 0, -5.0, -3.0, M.hull);
  both((s) => cylinder(0.12, 3.0, 0.45 * s, -5.1, -1.2, M.steel, 'z', null, root, 6));

  // MARK: Engine pods: two high and two low at the back, on pylons, with big round exhausts.
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const upper = sy > 0;
    const g = new THREE.Group();
    g.name = `Pod${upper ? 'Top' : 'Bottom'}${side(sx)}`;
    g.position.set((upper ? 8.0 : 9.6) * sx, upper ? 4.4 : -5.0, 0);
    root.add(g);
    const fore = upper ? -5.5 : 1.0, aft = upper ? -30.0 : -26.5;
    prism(coffin(5.6, 3.4), aft, fore, M.grey, null, 0.3, g);
    prism(coffin(5.7, 1.4).map(([x, y]) => [x, y + 1.1]), aft + 1, fore - 1.5, M.hull, null, 0.1, g);
    box(0.12, 0.5, (fore - aft) * 0.45, 2.82 * sx, -0.6, aft + (fore - aft) * 0.4, M.black, null, g);
    box(2.6, 0.1, (fore - aft) * 0.3, -0.4 * sx, 1.86, aft + (fore - aft) * 0.55, M.dark, null, g);
    // Swept nose of the pod and its blue-grey flank.
    plate(mirror([[0.2, fore + 3.5], [2.8, fore], [2.8, fore - 1], [0.2, fore - 1]], sx), -0.9, 0.9, M.grey, null, 0.15, g);
    box(0.1, 0.25, (fore - aft) * 0.6, 2.85 * sx, 0, (fore + aft) / 2, M.blue, null, g);
    box(3.4, 0.5, 1.2, 0, upper ? -1.9 : 1.9, aft + 6, M.dark, null, g);
    // Exhausts: a large one and a small one.
    cylinder(1.3, 0.5, -0.6 * sx, 0, aft - 0.1, M.dark, 'z', null, g, 20);
    cylinder(1.05, 0.1, -0.6 * sx, 0, aft - 0.38, M.glow, 'z', 'Exhaust', g, 20);
    cylinder(0.55, 0.4, 1.8 * sx, upper ? -0.3 : 0.3, aft - 0.05, M.dark, 'z', null, g, 14);
    cylinder(0.42, 0.1, 1.8 * sx, upper ? -0.3 : 0.3, aft - 0.28, M.glow, 'z', 'Exhaust', g, 14);
    // Pylon back to the hull.
    bar([-2.0 * sx, upper ? -1.2 : 1.2, aft + 9], [(upper ? -4.6 : -5.6) * sx, upper ? -3.0 : 3.6, aft + 9], 1.4, M.grey, null, g);
    bar([-2.0 * sx, upper ? -1.2 : 1.2, aft + 15], [(upper ? -4.6 : -5.6) * sx, upper ? -3.0 : 3.6, aft + 13], 1.0, M.grey, null, g);
  }
  // Tail: the main body's own twin exhausts.
  both((s) => {
    cylinder(0.75, 0.6, 1.0 * s, -0.6, -28.2, M.steel, 'z', null, root, 16);
    cylinder(0.55, 0.1, 1.0 * s, -0.6, -28.55, M.glow, 'z', 'Exhaust', root, 16);
  });
  box(5.0, 1.4, 0.3, 0, 1.0, -28.1, M.grey);
  mesh(new THREE.SphereGeometry(0.2, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 2.2, -27.8);

  // MARK: Belly cargo ramp under the main body, hinged at its aft edge.
  const ramp = new THREE.Group();
  ramp.name = 'Ramp';
  ramp.position.set(0, -4.25, -20.0);
  root.add(ramp);
  box(4.4, 0.3, 7.0, 0, 0, 3.5, M.grey, 'RampDoor', ramp);
  for (let i = 0; i < 5; i++) box(3.8, 0.08, 0.3, 0, -0.18, 0.8 + i * 1.3, M.dark, null, ramp);
  box(4.6, 0.1, 7.2, 0, -4.15, -16.5, M.black, 'RampWell');

  // MARK: Landing gear: two legs under the bridge, two under the low engine pods.
  const ground = -7.4;
  for (const [x, z, top, name] of [[2.6, 17.5, -3.0, 'Gear_RF'], [-2.6, 17.5, -3.0, 'Gear_LF'], [9.6, -16.0, -6.7, 'Gear_RB'], [-9.6, -16.0, -6.7, 'Gear_LB']]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.3, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.2, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(1.4, 0.22, 1.6, 0, -length + 0.11, 0, M.gear, null, leg);
  }

  return root;
}
