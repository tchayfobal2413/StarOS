// Original low-poly Aegis Gladius, modelled by hand from public reference views (top, side, front,
// rear and isometric renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 20 × 17 × 5.5 m.
// Named nodes for the app: "Canopy" (hinged at its rear edge: turning −X lifts it) and "Gear_*"
// (folded = as stored; turning +90° about X deploys them). Materials named "EngineGlow" light up
// with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildGladius(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 3, 1 / 3);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x7f8b72, { map: panels, metalness: 0.3, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.5 }),
    light: mat('Light', 0x9aa58c, { map: panels, metalness: 0.3, roughness: 0.55 }),
    dark: mat('Dark', 0x3c4239, { map: panels, metalness: 0.5, roughness: 0.55 }),
    black: mat('Black', 0x131518, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0x9aa0a8, { metalness: 0.9, roughness: 0.35 }),
    stripe: mat('Stripe', 0xc8932f, { metalness: 0.3, roughness: 0.5 }),
    blue: mat('Accent', 0x6fd0ff, { emissive: 0x3ab0ff, emissiveIntensity: 0.8, metalness: 0.2, roughness: 0.4 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'AegisGladius';
  const { mesh, both, side, loft, plate, box, cylinder, prism, coffin } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();
  const fin = (points, x, t, material, name, parent = root) => {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
    g.rotateY(-Math.PI / 2);
    g.translate(x + t / 2, 0, 0);
    return mesh(g, material, name, parent);
  };

  // MARK: Fuselage: a faceted nose with the cockpit, a narrow waist, then the body between the engines.
  loft([
    { z: 10.0, w: 0.3, top: -0.15, bottom: -0.6, a: 0.5, b: 0.5 },
    { z: 8.6, w: 1.15, top: 0.55, bottom: -0.95, a: 0.5, b: 0.55 },
    { z: 6.4, w: 2.25, top: 0.95, bottom: -1.15, a: 0.5, b: 0.6 },
    { z: 5.2, w: 2.2, top: 1.05, bottom: -1.2, a: 0.5, b: 0.6 },
    { z: 4.4, w: 1.6, top: 1.05, bottom: -1.2, a: 0.6, b: 0.6 },
    { z: 1.5, w: 1.7, top: 1.15, bottom: -1.3, a: 0.6, b: 0.6 },
    { z: -3.0, w: 1.5, top: 1.1, bottom: -1.0, a: 0.6, b: 0.6 },
    { z: -8.6, w: 0.9, top: 0.85, bottom: -0.55, a: 0.6, b: 0.6 },
  ], M.hull, 'Fuselage');
  // The yellow chevrons on the nose, and the dark intakes behind the cockpit.
  both((s) => {
    plate(mirror([[0.9, 8.6], [2.15, 6.6], [2.15, 6.2], [0.7, 8.3]], s), 0.5, 0.75, M.stripe, null, 0.05);
    plate(mirror([[1.45, 4.3], [2.0, 3.8], [2.0, 1.2], [1.5, 1.6]], s), 0.25, 0.8, M.dark, null, 0.08);
    box(0.45, 0.4, 0.06, 1.75 * s, 0.52, 4.15, M.black);
    // Canards ahead of the waist.
    plate(mirror([[2.1, 6.9], [3.6, 6.2], [3.6, 5.5], [2.1, 5.6]], s), -0.2, 0.0, M.hull, null, 0.06);
  });
  // Spine between the engines.
  loft([
    { z: 3.2, w: 0.6, top: 1.25, bottom: 0.8, a: 0.7, b: 1 },
    { z: -2.0, w: 0.6, top: 1.3, bottom: 0.8, a: 0.7, b: 1 },
    { z: -8.8, w: 0.55, top: 1.05, bottom: 0.6, a: 0.7, b: 1 },
  ], M.light, 'Spine');
  box(1.25, 0.04, 0.3, 0, 1.2, 2.1, M.stripe);

  // MARK: Canopy, hinged at its rear edge.
  const canopy = new THREE.Group();
  canopy.name = 'Canopy';
  canopy.position.set(0, 0.9, 4.6);
  root.add(canopy);
  const glazing = loft([
    { z: 3.8, w: 0.3, top: -0.15, bottom: -0.45, a: 0.5, b: 1 },
    { z: 2.6, w: 0.75, top: 0.4, bottom: -0.3, a: 0.5, b: 1 },
    { z: 0.8, w: 0.8, top: 0.55, bottom: -0.25, a: 0.5, b: 1 },
    { z: 0.0, w: 0.75, top: 0.45, bottom: -0.2, a: 0.5, b: 1 },
  ], M.glass, 'Glazing', canopy);
  glazing.position.y = 0.05;
  box(1.55, 0.1, 0.12, 0, 0.5, 0.75, M.dark, null, canopy);
  box(0.06, 0.05, 2.8, 0, 0.5, 1.9, M.dark, null, canopy).rotation.x = 0.1;

  // MARK: Engines: two nacelles along the body with round nozzles.
  both((s) => {
    const g = new THREE.Group();
    g.name = `Nacelle${side(s)}`;
    g.position.set(1.35 * s, 0.1, 0);
    root.add(g);
    prism(coffin(1.7, 1.55), -9.0, 1.4, M.light, null, 0.2, g);
    prism(coffin(1.75, 0.5).map(([x, y]) => [x, y + 0.6]), -6.5, 0.4, M.hull, null, 0.08, g);
    box(0.06, 0.06, 2.4, 0.8 * s, 0.25, -3.5, M.stripe, null, g);
    box(0.55, 0.04, 0.8, 0.1 * s, 0.81, -4.0, M.dark, null, g);
    box(0.55, 0.04, 0.8, 0.1 * s, 0.81, -5.2, M.dark, null, g);
    cylinder(0.72, 1.0, 0, 0, -9.4, M.steel, 'z', null, g, 16);
    cylinder(0.55, 0.1, 0, 0, -9.95, M.glow, 'z', 'Exhaust', g, 16);
  });

  // MARK: Wings: swept, with a slight anhedral, weapon rails and missile rails at the tips.
  both((s) => {
    const g = new THREE.Group();
    g.name = `Wing${side(s)}`;
    g.position.set(1.6 * s, -0.2, 0);
    g.rotation.z = -0.15 * s;
    root.add(g);
    const at = (points) => mirror(points.map(([x, z]) => [x - 1.6, z]), s);
    plate(at([[1.8, 2.2], [8.1, -1.3], [8.4, -2.3], [7.6, -3.0], [5.4, -5.0], [1.8, -5.6]]), -0.25, 0.1, M.hull, null, 0.08, g);
    plate(at([[1.8, 1.4], [4.5, 0.0], [4.5, -4.2], [1.8, -4.8]]), -0.4, 0.3, M.light, null, 0.15, g);
    // Yellow bands and the dark panel near the tip.
    for (const z of [-1.2, -1.75]) plate(at([[6.2, z + 0.6], [7.7, z - 0.25], [7.7, z - 0.5], [6.2, z + 0.35]]), 0.08, 0.14, M.stripe, null, 0.02, g);
    plate(at([[5.6, -2.4], [7.4, -3.0], [5.8, -4.4], [4.9, -4.4]]), 0.08, 0.14, M.dark, null, 0.02, g);
    box(0.08, 0.06, 1.8, (8.25 - 1.6) * s, -0.1, -2.2, M.blue, null, g);
    // Weapon rail along the wing and the missile rail at the tip.
    cylinder(0.16, 6.2, (3.85 - 1.6) * s, -0.45, -4.2, M.light, 'z', null, g, 10);
    box(0.5, 0.35, 0.8, (3.85 - 1.6) * s, -0.45, -2.4, M.dark, null, g);
    cylinder(0.12, 3.2, (8.55 - 1.6) * s, -0.15, -0.8, M.light, 'z', null, g, 10);
    cylinder(0.05, 1.0, (8.55 - 1.6) * s, -0.15, 1.2, M.steel, 'z', null, g, 6);
    plate(at([[8.4, 0.2], [8.9, -0.5], [8.9, -1.6], [8.4, -1.8]]), -0.2, -0.1, M.hull, null, 0.03, g);
    mesh(new THREE.SphereGeometry(0.1, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, g).position.set((8.5 - 1.6) * s, 0.05, -2.6);
    // Ventral fin below the wing root.
    fin([[-2.0, -0.4], [-4.6, -0.4], [-5.0, -1.6], [-4.2, -1.6]], (2.6 - 1.6) * s, 0.12, M.hull, null, g);
  });

  // MARK: Tail: canted fins over the engines and the horizontal stabilizers.
  both((s) => {
    const g = new THREE.Group();
    g.name = `Fin${side(s)}`;
    g.position.set(1.55 * s, 0.85, 0);
    g.rotation.z = -0.28 * s;
    root.add(g);
    fin([[-5.4, 0], [-7.9, 2.35], [-8.9, 2.35], [-8.9, 0]], 0, 0.18, M.hull, null, g);
    fin([[-7.4, 1.6], [-7.9, 2.35], [-8.9, 2.35], [-8.9, 1.6]], 0, 0.22, M.dark, null, g);
    box(0.05, 0.6, 0.12, 0.13 * s, 0.6, -6.6, M.stripe, null, g).rotation.x = -0.75;
    plate(mirror([[0.8, -6.2], [2.6, -7.0], [3.8, -8.8], [3.6, -9.7], [0.8, -9.0]], s), -0.85, -0.7, M.hull, null, 0.05, g);
  });
  mesh(new THREE.SphereGeometry(0.1, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 1.0, -8.9);

  // MARK: Nose gun under the chin.
  box(0.6, 0.45, 1.0, 0, -0.95, 9.0, M.dark, 'Chin');
  for (const [x, y] of [[0.1, 0.06], [-0.1, 0.06], [0, -0.1]]) cylinder(0.05, 1.6, x, -0.95 + y, 10.2, M.steel, 'z', null, root, 6);

  // MARK: Landing gear: one leg under the nose, two under the engines.
  const ground = -2.3;
  for (const [x, z, top, name] of [[0, 6.6, -1.15, 'Gear_F'], [1.35, -3.6, -0.7, 'Gear_R'], [-1.35, -3.6, -0.7, 'Gear_L']]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.11, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.07, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(0.45, 0.1, 0.55, 0, -length + 0.05, 0, M.gear, null, leg);
  }

  return root;
}
