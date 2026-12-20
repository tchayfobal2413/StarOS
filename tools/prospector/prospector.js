// Original low-poly MISC Prospector, modelled by hand from public reference views (top, side, front,
// rear and isometric renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 26 × 16 × 7 m.
// Named nodes for the app: "Ramp" (the side airlock door on the port side, hinged at its front
// edge: turning −Y swings it open) and "Gear_*" (folded = as stored; turning +90° about X deploys
// them). Materials named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildProspector(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 3, 1 / 3);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0xa7abb0, { map: panels, metalness: 0.75, roughness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    steel: mat('Steel', 0x8a9097, { map: panels, metalness: 0.85, roughness: 0.35 }),
    blue: mat('Blue', 0x3c4d6e, { map: panels, metalness: 0.4, roughness: 0.5 }),
    dark: mat('Dark', 0x2a2d31, { map: panels, metalness: 0.55, roughness: 0.55 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    white: mat('White', 0xd8dadc, { metalness: 0.3, roughness: 0.5 }),
    orange: mat('Orange', 0xe0782a, { emissive: 0x4a1e00, metalness: 0.3, roughness: 0.5 }),
    rim: mat('Accent', 0x6fa8ff, { emissive: 0x3a7cff, emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.4 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'MISCProspector';
  const { mesh, both, side, loft, plate, box, cylinder, prism, coffin, bar } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();

  // MARK: Cockpit pod: a rounded capsule with a wraparound window and a blue band on its flanks.
  loft([
    { z: 13.0, w: 1.6, top: 0.6, bottom: -1.3, a: 0.6, b: 0.6, c: 0.35, d: 0.35 },
    { z: 12.2, w: 2.4, top: 1.9, bottom: -2.0, a: 0.6, b: 0.65 },
    { z: 10.0, w: 2.75, top: 2.8, bottom: -2.3, a: 0.6, b: 0.7 },
    { z: 5.0, w: 2.75, top: 3.1, bottom: -2.3, a: 0.6, b: 0.7 },
    { z: 3.0, w: 2.4, top: 2.8, bottom: -2.0, a: 0.6, b: 0.7 },
  ], M.hull, 'CockpitPod');
  // Window: wraps round the nose and down the sides.
  loft([
    { z: 13.05, w: 1.5, top: 0.4, bottom: -0.9, a: 0.6, b: 0.6, c: 0.35, d: 0.35 },
    { z: 12.25, w: 2.42, top: 1.4, bottom: -1.3, a: 0.6, b: 0.65 },
    { z: 10.6, w: 2.72, top: 1.6, bottom: -1.3, a: 0.6, b: 0.7 },
    { z: 9.6, w: 2.72, top: 1.0, bottom: -0.9, a: 0.6, b: 0.7 },
  ], M.glass, 'Window');
  both((s) => {
    box(0.08, 1.4, 7.5, 2.72 * s, -0.3, 6.6, M.blue);
    box(0.06, 0.08, 7.5, 2.78 * s, 0.45, 6.6, M.orange);
    // Small canard with its round elbow.
    plate(mirror([[2.6, 7.6], [4.9, 6.4], [4.9, 5.2], [2.6, 5.2]], s), 0.9, 1.25, M.hull, null, 0.1);
    cylinder(0.55, 1.0, 3.3 * s, 1.05, 6.6, M.steel, 'x', null, root, 14);
  });
  // Dark roof panel and the blue rim lights round the nose.
  loft([
    { z: 11.0, w: 1.2, top: 2.75, bottom: 2.4, a: 0.7, b: 1 },
    { z: 4.6, w: 1.4, top: 3.25, bottom: 2.9, a: 0.7, b: 1 },
    { z: 3.4, w: 1.1, top: 3.0, bottom: 2.6, a: 0.7, b: 1 },
  ], M.dark, 'Roof');
  for (const [y, z] of [[1.4, 12.6], [0.2, 13.1], [-1.0, 12.7]]) both((s) => cylinder(0.22, 0.25, 1.0 * s, y, z, M.rim, 'z', null, root, 12));

  // Port airlock door on the side of the cockpit pod, hinged at its front edge.
  const door = new THREE.Group();
  door.name = 'Ramp';
  door.position.set(2.82, -0.6, 7.7);
  root.add(door);
  box(0.12, 2.3, 1.4, 0.0, 0.3, -0.7, M.blue, 'AirlockDoor', door);
  box(0.04, 1.9, 1.0, 0.07, 0.3, -0.7, M.dark, null, door);
  box(0.06, 2.5, 1.6, 2.78, -0.3, 7.0, M.black, 'AirlockFrame');

  // MARK: Middle section: the truss under the boom, with four cargo pods for the ore.
  loft([
    { z: 3.2, w: 1.9, top: 2.2, bottom: -1.6, a: 0.6, b: 0.7 },
    { z: -3.8, w: 1.9, top: 2.2, bottom: -1.6, a: 0.6, b: 0.7 },
  ], M.dark, 'Core');
  both((s) => {
    bar([1.55 * s, 2.5, 3.0], [1.4 * s, 2.5, -4.0], 0.35, M.steel);
    for (let i = 0; i < 6; i++) bar([1.55 * s, 2.5, 3.0 - i * 1.2], [0.2 * s, 2.35, 2.4 - i * 1.2], 0.15, M.steel);
  });
  box(1.0, 0.25, 7.0, 0, 2.5, -0.4, M.black, 'Boom');
  for (const z of [1.8, -1.2]) {
    both((s) => {
      const g = new THREE.Group();
      g.name = `OrePod${side(s)}${z > 0 ? 'F' : 'B'}`;
      g.position.set(3.85 * s, 0, z);
      root.add(g);
      const oct = coffin(2.9, 2.9).map(([x, y]) => [x, y]);
      const shape = new THREE.Shape(oct.map(([x, zz]) => new THREE.Vector2(x, zz)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.0, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1 });
      geo.rotateX(Math.PI / 2);
      geo.translate(0, 1.4, 0);
      mesh(geo, M.dark, null, g);
      for (const y of [0.95, -1.05]) plate(coffin(3.06, 3.06), y, y + 0.12, M.white, null, 0.02, g);
      cylinder(0.7, 0.4, 0, 1.6, 0, M.steel, 'y', null, g, 12);
      box(0.25, 0.8, 0.25, 0, 2.0, 0, M.blue, null, g);
      bar([-1.4 * s, 0.2, 0], [-2.0 * s, 0.2, 0], 0.4, M.steel, null, g);
    });
  }

  // MARK: Rear body: wide and rounded, with a blue stripe on top and the main engines behind.
  loft([
    { z: -3.4, w: 2.4, top: 2.4, bottom: -1.2, a: 0.6, b: 0.7 },
    { z: -4.8, w: 3.9, top: 3.0, bottom: -1.3, a: 0.6, b: 0.7 },
    { z: -9.0, w: 4.0, top: 3.0, bottom: -1.3, a: 0.6, b: 0.75 },
    { z: -12.0, w: 3.5, top: 2.4, bottom: -1.0, a: 0.6, b: 0.75 },
    { z: -12.8, w: 3.0, top: 1.8, bottom: -0.7, a: 0.6, b: 0.75 },
  ], M.hull, 'RearBody');
  box(2.4, 0.08, 8.2, 0, 3.02, -8.2, M.blue);
  both((s) => {
    box(0.4, 0.08, 1.2, 1.6 * s, 3.04, -5.0, M.orange);
    // The long ridges on the back.
    bar([1.3 * s, 3.05, -5.5], [0.5 * s, 3.0, -12.0], 0.4, M.steel);
  });
  // Main engines and the keel fin underneath.
  both((s) => {
    cylinder(0.9, 1.0, 1.7 * s, 0.6, -13.0, M.steel, 'z', null, root, 16);
    cylinder(0.7, 0.1, 1.7 * s, 0.6, -13.55, M.glow, 'z', 'Exhaust', root, 16);
  });
  plate([[0.3, -6.5], [0.3, -12.0], [-0.3, -12.0], [-0.3, -6.5]], -2.6, -1.2, M.steel, 'Keel', 0.1);
  box(4.4, 0.6, 3.5, 0, -1.5, -9.8, M.steel, 'Skid');
  mesh(new THREE.SphereGeometry(0.12, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 2.5, -12.4);

  // MARK: Side nacelles on short pylons, with blue rings at their front.
  both((s) => {
    const g = new THREE.Group();
    g.name = `Nacelle${side(s)}`;
    g.position.set(6.0 * s, 0.2, 0);
    root.add(g);
    prism(coffin(3.6, 3.4), -9.4, -4.0, M.hull, null, 0.25, g);
    prism(coffin(3.7, 1.0).map(([x, y]) => [x, y + 1.3]), -8.8, -4.4, M.dark, null, 0.08, g);
    cylinder(1.25, 0.3, 0, 0, -3.95, M.rim, 'z', null, g, 20);
    cylinder(1.05, 0.32, 0, 0, -3.94, M.black, 'z', null, g, 20);
    cylinder(1.2, 0.1, 0, 0, -9.5, M.glow, 'z', 'Exhaust', g, 20);
    box(1.5, 1.4, 2.4, -2.4 * s, 0, -6.4, M.steel, null, g);
    box(0.3, 0.2, 0.6, 1.2 * s, 1.75, -5.0, M.orange, null, g);
    mesh(new THREE.SphereGeometry(0.12, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, g).position.set(1.9 * s, 0, -7.0);
  });

  // MARK: Mining arm under the nose, with the laser head.
  bar([0, -2.1, 10.5], [0, -2.5, 13.0], 0.5, M.steel, 'MiningArm');
  cylinder(0.45, 0.9, 0, -2.5, 13.4, M.dark, 'z', 'MiningHead', root, 14);
  cylinder(0.2, 0.4, 0, -2.5, 14.0, M.orange, 'z', null, root, 10);
  for (const a of [0, 2.1, 4.2]) bar([0, -2.5, 13.7], [0.55 * Math.cos(a), -2.5 + 0.55 * Math.sin(a), 14.2], 0.1, M.steel);

  // MARK: Landing gear: two legs under the cockpit pod, two under the rear body.
  const ground = -4.0;
  for (const [x, z, top, name] of [[1.6, 8.5, -2.3, 'Gear_RF'], [-1.6, 8.5, -2.3, 'Gear_LF'], [3.0, -7.5, -1.3, 'Gear_RB'], [-3.0, -7.5, -1.3, 'Gear_LB']]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.16, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.1, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(0.8, 0.14, 0.9, 0, -length + 0.07, 0, M.gear, null, leg);
  }

  return root;
}
