// Original low-poly Drake Clipper, modelled by hand from public reference views (top, below, side,
// front, rear, isometric and landed renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 26.5 × 46 × 13 m.
// The ship is asymmetric: one big engine pod and the long wing on starboard, two small stacked pods
// and the short wing on port.
// Named nodes for the app: "Ramp" (the belly ramp, hinged at its aft edge: turning +X lowers its
// front), "Gear_*" (folded = as stored; turning +90° about X deploys them), "WingR" / "WingL" (the
// port / starboard wings, which fold up about Z when landed). Materials named "EngineGlow" light up
// with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildClipper(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 4, 1 / 4);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x50545a, { map: panels, metalness: 0.4, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    light: mat('PanelGrey', 0x8d9298, { map: panels, metalness: 0.45, roughness: 0.5 }),
    panel: mat('Panel', 0x2a2d31, { map: panels, metalness: 0.55, roughness: 0.6 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0x9aa0a8, { metalness: 0.9, roughness: 0.35 }),
    yellow: mat('Yellow', 0xe0b020, { metalness: 0.3, roughness: 0.5 }),
    glass: mat('Glass', 0x3a2808, { metalness: 0.6, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x2a1a04 }),
    glow: mat('EngineGlow', 0xffc890, { emissive: 0xff7a30, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'DrakeClipper';
  const { mesh, both, side, loft, plate, box, cylinder, bar } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();

  // MARK: Hull: a tall narrow box, its roof stepping up behind the cockpit.
  const ring = (z, w, top, bottom) => ({ z, w, top, bottom, a: 0.8, b: 0.62, c: 0.08, d: 0.08 });
  loft([
    ring(13.3, 2.6, 2.6, -3.4),
    ring(12.0, 2.9, 3.6, -5.9),
    ring(11.2, 3.0, 4.3, -6.4),
    ring(3.8, 3.4, 5.1, -6.5),
    ring(1.5, 3.5, 5.3, -6.5),
    ring(-4.3, 3.6, 6.6, -6.5),
    ring(-7.9, 3.6, 6.6, -6.3),
    ring(-8.8, 3.3, 5.3, -5.6),
    ring(-10.0, 2.9, 4.6, -4.6),
  ], M.hull, 'Hull');
  // Lighter roof plating and a dorsal box at the back of the roof.
  loft([
    { z: 11.0, w: 2.3, top: 4.45, bottom: 4.1, a: 0.9 },
    { z: 1.5, w: 2.7, top: 5.45, bottom: 5.0, a: 0.9 },
    { z: -4.3, w: 2.8, top: 6.75, bottom: 6.3, a: 0.9 },
    { z: -7.7, w: 2.8, top: 6.75, bottom: 6.3, a: 0.9 },
  ], M.light, 'Roof');
  box(1.6, 0.4, 2.2, 0, 7.0, -6.2, M.panel);
  box(0.9, 0.5, 0.9, -1.6, 7.0, -8.0, M.yellow);
  // Side bands with the yellow stripe low on the flanks, and a dark belt below the roof line.
  both((s) => {
    bar([2.93 * s, -3.4, 11.0], [3.28 * s, -3.4, 3.8], 0.35, M.yellow);
    bar([3.28 * s, -3.4, 3.8], [3.42 * s, -3.4, -1.0], 0.35, M.yellow);
    bar([2.85 * s, 3.2, 11.4], [3.35 * s, 3.4, 1.5], 0.2, M.panel);
    bar([3.35 * s, 3.4, 1.5], [3.5 * s, 4.4, -4.3], 0.2, M.panel);
  });

  // MARK: Cockpit: glazing over the sloped top of the nose and down the front face.
  box(3.0, 1.9, 0.08, 0, 1.65, 13.33, M.glass, 'Canopy');
  const slope = box(3.0, 0.08, 2.7, 0, 3.5, 12.25, M.glass);
  slope.rotation.x = 0.68;
  for (const x of [-1.55, 0, 1.55]) {
    box(0.12, 1.95, 0.12, x, 1.65, 13.35, M.black);
    const rib = box(0.12, 0.12, 2.75, x, 3.53, 12.25, M.black);
    rib.rotation.x = 0.68;
  }
  box(3.2, 0.14, 0.14, 0, 2.62, 13.35, M.black);
  // Front grille below the glazing and the chin.
  box(3.6, 3.3, 0.1, 0, -1.4, 13.32, M.panel, 'Grille');
  for (let i = 0; i < 6; i++) box(3.2, 0.08, 0.06, 0, -0.2 - i * 0.5, 13.38, M.steel);
  // Nose guns (generic shapes) under the chin corners.
  both((s) => {
    box(0.4, 0.4, 1.2, 2.2 * s, -5.6, 12.4, M.gear);
    cylinder(0.08, 1.6, 2.2 * s, -5.6, 13.6, M.steel, 'z', null, root, 8);
  });

  // MARK: Main engines: two big nacelles stacked at the back of the hull.
  for (const y of [2.2, -1.3]) {
    cylinder(1.55, 3.6, 0, y, -10.4, M.hull, 'z', null, root, 20);
    cylinder(1.3, 1.4, 0, y, -12.9, M.panel, 'z', null, root, 20);
    cylinder(1.05, 0.1, 0, y, -13.62, M.glow, 'z', 'Exhaust', root, 20);
    cylinder(1.62, 0.4, 0, y, -11.8, M.yellow, 'z', null, root, 20);
  }

  // MARK: Side pods: one big engine on starboard, two small stacked ones on port.
  const pod = (x, y, r, z0, z1) => {
    const len = z0 - z1, mid = (z0 + z1) / 2;
    cylinder(r, len * 0.75, x, y, mid + len * 0.1, M.hull, 'z', null, root, 18);
    cylinder(r * 0.85, len * 0.25, x, y, z1 + len * 0.13, M.panel, 'z', null, root, 18);
    cylinder(r * 0.8, 0.1, x, y, z0 - 0.02, M.black, 'z', null, root, 18);
    cylinder(r * 0.6, 0.12, x, y, z0 + 0.02, M.steel, 'z', null, root, 12);
    cylinder(r * 0.65, 0.1, x, y, z1 - 0.02, M.glow, 'z', 'Exhaust', root, 18);
    cylinder(r * 1.04, 0.3, x, y, z0 - 0.5, M.yellow, 'z', null, root, 18);
  };
  pod(-6.8, -0.3, 1.75, 5.0, -9.0);
  box(3.4, 1.6, 5.0, -4.9, -0.6, -2.5, M.light, 'PylonL');
  pod(5.6, 0.6, 0.95, 3.4, -8.3);
  pod(5.6, -1.5, 0.95, 3.4, -8.3);
  box(2.6, 2.6, 4.2, 4.6, -0.4, -2.2, M.light, 'PylonR');

  // MARK: Wings: thick, straight leading edge, the trailing edge swept toward the tip. They hang
  // under the pods and fold straight up when landed.
  const wing = (s, x, length, rootChord, tipChord) => {
    const g = new THREE.Group();
    g.name = `Wing${side(s)}`;
    g.position.set(x, -2.3, 0);
    root.add(g);
    plate(mirror([[0, 2.0], [length, 2.0], [length, 2.0 - tipChord], [0, 2.0 - rootChord]], s), -0.35, 0.35, M.hull, null, 0.1, g);
    plate(mirror([[0.5, 1.6], [length * 0.55, 1.6], [length * 0.55, 0.9], [0.5, 0.9]], s), 0.33, 0.42, M.yellow, null, 0.03, g);
    for (let i = 1; i < 5; i++) {
      const at = (length * i) / 5;
      box(0.25, 0.1, rootChord - (rootChord - tipChord) * (at / length) - 0.6, at * s, 0.38, 2.0 - (rootChord - (rootChord - tipChord) * (at / length)) / 2, M.panel, null, g);
    }
    // Fairing up to the pod, the wingtip block and its guns (generic shapes).
    box(1.6, 1.4, rootChord - 1.0, 0.6 * s, 0.7, 2.0 - rootChord / 2, M.light, null, g);
    box(0.6, 0.8, tipChord + 1.0, (length + 0.2) * s, 0.1, 2.0 - tipChord / 2, M.gear, null, g);
    for (const f of [0.45, 1]) {
      cylinder(0.07, 2.2, length * f * s, -0.45, 3.1, M.steel, 'z', null, g, 8);
    }
    mesh(new THREE.SphereGeometry(0.14, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, g)
      .position.set((length + 0.55) * s, 0.1, 2.0 - tipChord / 2);
  };
  wing(1, 5.6, 13.0, 7.1, 1.6);
  wing(-1, -6.8, 19.5, 8.8, 1.9);
  mesh(new THREE.SphereGeometry(0.15, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 7.3, -7.0);

  // MARK: Belly ramp, hinged at its aft edge, under the forward hull.
  const ramp = new THREE.Group();
  ramp.name = 'Ramp';
  ramp.position.set(0, -6.5, 5.9);
  root.add(ramp);
  box(2.6, 0.2, 4.6, 0, -0.1, 2.3, M.panel, 'RampDoor', ramp);
  for (let i = 0; i < 5; i++) box(2.2, 0.05, 0.12, 0, 0.02, 0.6 + i * 0.85, M.steel, null, ramp);
  box(2.8, 0.06, 4.8, 0, -6.47, 8.2, M.black, 'RampFrame');

  // MARK: Landing gear: two legs under the nose, two under the rear hull.
  const ground = -7.8;
  for (const [x, z] of [[2.3, 10.6], [-2.3, 10.6], [2.6, -6.4], [-2.6, -6.4]]) {
    const top = -6.4;
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = `Gear_${x > 0 ? 'R' : 'L'}${z > 0 ? 'F' : 'B'}`;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.22, length * 0.7, 0, -length * 0.35, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.14, length * 0.45, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(1.0, 0.2, 0.7, 0, -length + 0.1, 0, M.gear, null, leg);
  }

  return root;
}
