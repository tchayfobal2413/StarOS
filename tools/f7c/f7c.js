// Original low-poly Anvil F7C Hornet Mk II, modelled by hand from public reference views (top, side,
// front, rear and isometric renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 22.5 × 21 × 6 m.
// Named nodes for the app: "Canopy" (hinged at its aft edge: turning −X lifts it open) and "Gear_*"
// (folded = as stored; turning +90° about X deploys them). Materials named "EngineGlow" light up
// with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildF7C(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 2.5, 1 / 2.5); // panels at a fighter's scale
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x7f8790, { map: panels, metalness: 0.3, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    light: mat('HullLight', 0xb4bac1, { map: panels, metalness: 0.3, roughness: 0.45, clearcoat: 0.3 }),
    plate: mat('Plate', 0x5c636b, { map: panels, metalness: 0.4, roughness: 0.55 }),
    panel: mat('Panel', 0x2a2e33, { map: panels, metalness: 0.55, roughness: 0.6 }),
    black: mat('Black', 0x141619, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0x9aa0a8, { metalness: 0.9, roughness: 0.35 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'AnvilF7CHornetMkII';
  const { mesh, both, side, loft, plate, plates, box, cylinder, bar } = shipKit(THREE, root);
  const mirror = (points, s) => points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse']();

  // MARK: Fuselage: a narrow nose with a dark tip, widening into the dorsal hump, then the engine.
  loft([
    { z: 11.3, w: 0.38, top: 0.15, bottom: -0.5, a: 0.6, b: 0.6 },
    { z: 10.35, w: 0.88, top: 0.58, bottom: -0.9, a: 0.6, b: 0.6 },
  ], M.black, 'NoseTip');
  loft([
    { z: 10.4, w: 0.85, top: 0.55, bottom: -0.87, a: 0.6, b: 0.6 },
    { z: 8.5, w: 1.22, top: 1.0, bottom: -1.0, a: 0.6, b: 0.65 },
    { z: 6.0, w: 1.45, top: 1.75, bottom: -1.05, a: 0.6, b: 0.7 },
    { z: 3.0, w: 1.6, top: 2.35, bottom: -1.15, a: 0.6, b: 0.7 },
    { z: -1.5, w: 1.8, top: 2.4, bottom: -1.3, a: 0.6, b: 0.7 },
    { z: -4.0, w: 2.4, top: 1.8, bottom: -1.6, a: 0.6, b: 0.6 },
    { z: -7.3, w: 2.3, top: 1.5, bottom: -1.6, a: 0.55, b: 0.6 },
  ], M.hull, 'Fuselage');

  // Wide central body around the dorsal ring, with the side shoulders the wings plug into.
  loft([
    { z: 6.8, w: 1.6, top: 1.0, bottom: -0.9 },
    { z: 5.0, w: 3.1, top: 1.6, bottom: -1.0, a: 0.6 },
    { z: 3.0, w: 4.0, top: 2.0, bottom: -1.0, a: 0.7 },
    { z: 0.5, w: 4.3, top: 2.2, bottom: -1.0, a: 0.75 },
    { z: -1.6, w: 4.1, top: 2.15, bottom: -1.0, a: 0.75 },
    { z: -3.2, w: 3.0, top: 1.8, bottom: -1.3, a: 0.7 },
    { z: -4.5, w: 2.5, top: 1.5, bottom: -1.5, a: 0.6 },
  ], M.hull, 'Body');
  // Belly band.
  loft([
    { z: 9.0, w: 0.8, top: -0.8, bottom: -1.1, a: 1, b: 0.8 },
    { z: 3.0, w: 1.3, top: -1.0, bottom: -1.35, a: 1, b: 0.8 },
    { z: -6.8, w: 1.6, top: -1.4, bottom: -1.8, a: 1, b: 0.8 },
  ], M.plate, 'Keel');

  // Dorsal ring (the big round hatch behind the cockpit) and the four small domes around it.
  cylinder(2.45, 0.3, 0, 2.3, 0.9, M.plate, 'y', 'DorsalRing', root, 32);
  cylinder(2.05, 0.3, 0, 2.42, 0.9, M.panel, 'y', null, root, 32);
  cylinder(1.3, 0.2, 0, 2.6, 0.9, M.black, 'y', null, root, 24);
  box(2.2, 0.12, 0.35, 0, 2.72, 0.9, M.steel);
  for (const [x, z] of [[2.15, 3.3], [-2.15, 3.3], [2.15, -1.5], [-2.15, -1.5]]) {
    cylinder(0.45, 0.35, x, 2.1, z, M.black, 'y', null, root, 14);
    cylinder(0.22, 0.2, x, 2.35, z, M.steel, 'y', null, root, 10);
  }
  // Dark fairing over the engine, aft of the ring.
  loft([
    { z: -1.4, w: 1.1, top: 2.65, bottom: 1.8, a: 0.6 },
    { z: -4.0, w: 1.35, top: 2.4, bottom: 1.4, a: 0.6 },
    { z: -7.1, w: 1.0, top: 1.9, bottom: 1.0, a: 0.6 },
  ], M.panel, 'EngineFairing');
  both((s) => box(0.25, 0.5, 2.2, 1.25 * s, 1.9, -4.2, M.black));

  // MARK: Air intakes on both cheeks, ahead of the body, with light grey chines on top.
  plates([[1.35, 6.9], [2.5, 6.5], [3.2, 5.5], [3.3, 3.4], [1.35, 3.4]], -0.95, 0.9, M.plate, 'Intake', 0.15);
  plates([[1.4, 6.7], [2.45, 6.35], [3.1, 5.45], [3.15, 4.2], [1.4, 4.4]], 0.9, 1.1, M.light, null, 0.08);
  both((s) => {
    const mouth = box(1.6, 1.55, 0.25, 2.2 * s, -0.05, 6.55, M.black, `IntakeMouth${side(s)}`);
    mouth.rotation.y = 0.45 * s;
    for (let i = 0; i < 4; i++) box(1.45, 0.06, 0.1, 2.24 * s, -0.6 + i * 0.37, 6.62, M.steel).rotation.y = 0.45 * s;
  });

  // MARK: Wings: swept, with anhedral, a downturned tip and a cannon slung under each tip.
  both((s) => {
    const wing = new THREE.Group();
    wing.name = `Wing${side(s)}`;
    wing.position.set(3.0 * s, 0.45, 0);
    wing.rotation.z = -0.15 * s;
    root.add(wing);
    plate(mirror([[0, 2.9], [7.5, -0.6], [7.75, -0.9], [7.75, -1.6], [0, -1.7]], s), -0.18, 0.18, M.hull, null, 0.08, wing);
    // Light trailing-edge flap and leading-edge band.
    plate(mirror([[0.8, -1.15], [7.5, -1.0], [7.5, -1.62], [0.8, -1.72]], s), 0.12, 0.24, M.light, null, 0.05, wing);
    bar([0.2 * s, 0.02, 2.75], [7.45 * s, 0.02, -0.62], 0.14, M.steel, null, wing);
    // Downturned tip and its inward foot.
    box(0.16, 1.05, 1.25, 7.75 * s, -0.5, -1.05, M.hull, null, wing);
    box(1.4, 0.14, 1.25, 7.1 * s, -1.0, -1.05, M.hull, null, wing);
    box(0.06, 1.1, 1.3, 7.85 * s, -0.5, -1.05, M.black, null, wing);
    mesh(new THREE.SphereGeometry(0.1, 8, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`, wing)
      .position.set(7.86 * s, 0, -0.45);
    // Tip cannon (an original generic shape): mount, receiver and barrel.
    box(0.4, 0.5, 1.2, 5.0 * s, -0.42, 0.2, M.gear, null, wing);
    box(0.55, 0.55, 2.2, 5.0 * s, -0.85, 0.8, M.panel, null, wing);
    cylinder(0.13, 2.8, 5.0 * s, -0.85, 3.2, M.black, 'z', null, wing, 10);
    cylinder(0.2, 0.5, 5.0 * s, -0.85, 4.5, M.gear, 'z', null, wing, 10);
  });
  // Small aft wing above each main wing root.
  both((s) => {
    const fin = new THREE.Group();
    fin.name = `AftWing${side(s)}`;
    fin.position.set(3.4 * s, 1.15, 0);
    fin.rotation.z = -0.1 * s;
    root.add(fin);
    plate(mirror([[0, -0.1], [3.2, -2.1], [3.3, -2.8], [0, -2.4]], s), -0.1, 0.1, M.hull, null, 0.05, fin);
    plate(mirror([[0.5, -0.4], [3.0, -2.0], [3.05, -2.3], [0.5, -0.9]], s), 0.06, 0.14, M.light, null, 0.03, fin);
  });

  // MARK: Tail: two booms rising aft from the body, joined by a crossbar, on canted struts.
  both((s) => {
    loft([
      { z: -0.6, x: 3.55 * s, w: 0.55, top: 1.95, bottom: 1.25, a: 0.7, b: 0.7 },
      { z: -4.5, x: 3.75 * s, w: 0.5, top: 2.65, bottom: 2.05, a: 0.7, b: 0.7 },
      { z: -11.25, x: 3.95 * s, w: 0.42, top: 3.65, bottom: 3.2, a: 0.7, b: 0.7 },
    ], M.hull, `Boom${side(s)}`);
    // Light grey upper face.
    bar([3.6 * s, 1.98, -1.2], [3.95 * s, 3.68, -11.1], 0.35, M.light);
    // Canted fin from the hull up through the boom, its tip standing above it.
    const fin = new THREE.Group();
    fin.name = `TailFin${side(s)}`;
    fin.position.set(2.15 * s, 0.6, 0);
    fin.rotation.z = 0.95 * s;
    root.add(fin);
    plate(mirror([[0, -5.6], [4.2, -9.4], [4.25, -10.9], [0, -9.9]], s), -0.12, 0.12, M.hull, null, 0.04, fin);
    plate(mirror([[0.4, -6.4], [3.2, -8.9], [3.2, -9.6], [0.4, -7.4]], s), 0.1, 0.16, M.light, null, 0.02, fin);
  });
  // Crossbar near the end of the booms, slightly arched.
  for (const s of [1, -1]) bar([3.9 * s, 3.3, -9.1], [0, 3.55, -9.1], 0.45, M.hull);
  plate([[-3.7, -8.75], [3.7, -8.75], [3.7, -9.45], [-3.7, -9.45]], 3.0, 3.18, M.panel, 'Crossbar', 0.04);
  mesh(new THREE.SphereGeometry(0.1, 8, 6), M.navWhite, 'NavLightTail').position.set(0, 3.82, -9.1);

  // MARK: Engine: round exhaust at the stern.
  cylinder(1.55, 0.7, 0, 0, -7.55, M.panel, 'z', 'EngineRing', root, 28);
  cylinder(1.3, 0.2, 0, 0, -7.95, M.black, 'z', null, root, 28);
  cylinder(1.1, 0.1, 0, 0, -8.05, M.glow, 'z', 'Exhaust', root, 28);
  cylinder(0.35, 0.3, 0, 0, -8.1, M.steel, 'z', null, root, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bar([0.4 * Math.cos(a), 0.4 * Math.sin(a), -8.12], [1.15 * Math.cos(a), 1.15 * Math.sin(a), -8.12], 0.08, M.black);
  }
  // Manoeuvring thruster blocks on the engine flanks.
  both((s) => {
    box(0.7, 1.3, 1.6, 2.3 * s, -0.4, -6.6, M.black);
    box(0.5, 0.7, 0.2, 2.3 * s, -0.4, -7.45, M.glow);
  });

  // MARK: Canopy, hinged at its aft edge.
  const hinge = new THREE.Vector3(0, 2.15, 4.7);
  const canopy = new THREE.Group();
  canopy.name = 'Canopy';
  canopy.position.copy(hinge);
  root.add(canopy);
  const glazing = new THREE.Group();
  glazing.position.copy(hinge).negate();
  canopy.add(glazing);
  loft([
    { z: 9.35, w: 0.7, top: 0.98, bottom: 0.72, a: 0.5 },
    { z: 7.5, w: 1.12, top: 1.78, bottom: 1.0, a: 0.55 },
    { z: 5.6, w: 1.18, top: 2.12, bottom: 1.5, a: 0.55 },
    { z: 4.75, w: 0.95, top: 2.18, bottom: 1.9, a: 0.55 },
  ], M.glass, 'CanopyGlass', glazing);
  // Frame: centre and side bars, and two hoops.
  bar([0, 0.98, 9.35], [0, 1.8, 7.5], 0.12, M.black, null, glazing);
  bar([0, 1.8, 7.5], [0, 2.15, 5.6], 0.12, M.black, null, glazing);
  both((s) => {
    bar([0.68 * s, 0.8, 9.3], [1.14 * s, 1.15, 7.5], 0.12, M.black, null, glazing);
    bar([1.14 * s, 1.15, 7.5], [1.2 * s, 1.6, 5.6], 0.12, M.black, null, glazing);
  });
  box(2.3, 0.14, 0.14, 0, 1.72, 7.5, M.black, null, glazing);
  box(2.4, 0.14, 0.14, 0, 2.1, 5.6, M.black, null, glazing);

  // MARK: Landing gear: nose leg under the cockpit, mains under the wing roots.
  const ground = -2.8;
  for (const [x, z, top] of [[0, 7.6, -0.95], [2.7, -1.8, -1.0], [-2.7, -1.8, -1.0]]) {
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = `Gear_${x === 0 ? 'F' : x > 0 ? 'R' : 'L'}`;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.16, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 10);
    cylinder(0.1, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 8);
    box(0.7, 0.14, 0.9, 0, -length + 0.07, 0, M.gear, null, leg);
  }
  // Gear doors.
  box(0.6, 0.06, 1.6, 0, -1.12, 7.6, M.panel);
  both((s) => box(0.8, 0.06, 1.8, 2.7 * s, -1.03, -1.8, M.panel));

  return root;
}
