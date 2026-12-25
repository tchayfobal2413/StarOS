// Original Drake Vulture, modelled by hand from the published plans (above, side, front, rear) and public
// views. No game asset is used; the inside of the hold and the undersides, seldom shown, are simplified.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 34 × 16.7 × 7.7 m, arms raised
// as in flight. Named nodes for the app: "Ramp" (the tail door, hinged at its lower edge: turning −X lowers
// it), "Pod_*" (−90° about X with VTOL) and "Gear_*" (stored folded, +90° about X deploys them). "EngineGlow" lights up with engine power.

import { bake } from '../asgard/detail.js';
import { pipes } from '../asgard/pipes.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

export function buildVulture(THREE) {
  const M = hullPaint(THREE, { hull: 0xc98a33, shade: 0x45474a, dark: 0x2b2d30, trim: 0xe9e7e0 });
  M.hull.metalness = 0.15; M.hull.roughness = 0.5;
  M.glass.color.setHex(0x3a4648); M.glass.opacity = 0.35;
  M.hazard = new THREE.MeshStandardMaterial({ name: 'Hazard', color: 0xd8a010, metalness: 0.1, roughness: 0.55 });
  M.hot = new THREE.MeshStandardMaterial({ name: 'Hot', color: 0xd01810, emissive: 0xff2010, emissiveIntensity: 1.0 });
  const root = new THREE.Group();
  root.name = 'DrakeVulture';
  const K = hullKit(THREE, root, M);
  const { body, patch, rect, stripe, plates, raise, blade, box, bar, both, side, mix, skin, slab, prism, lathe, cylinder, group } = K;
  const { pipe, hose, hazard } = pipes(THREE, K, M);
  const lerp = (a, b, t) => a + (b - a) * t;
  /** Turned part on the X axis, facing out on both sides. */
  const hub = (profile, x, y, z, s, material, n = 32) => { const m = lathe(profile, x * s, y, z, material, 'x', { segments: n, crease: 25 }); if (s < 0) m.rotation.z += Math.PI; return m; };
  const nozzle = (profile, x, y, z, material, n = 32) => { const m = lathe(profile, x, y, z, material, 'z', { segments: n, crease: 22 }); m.rotation.x = -Math.PI / 2; return m; };
  /** Manoeuvring thruster plate: on top (axis y) or on a side (axis x). */
  const jet = (x, y, z, out, w = 0.3) => { const [a, b, c] = out ? [0.05, w * 2, w * 2] : [w * 2, 0.05, w * 2]; box(a, b, c, x, y, z, M.dark, { bevel: 0.01 }); const [d, e, f] = out ? [0.08, w, w] : [w, 0.08, w]; box(d, e, f, x, y, z, M.black); lathe([[w * 0.3, 0], [w * 0.3, 0.06], [0, 0.06]], x + (out ? out * 0.0 : 0), y, z, M.glow, out ? 'x' : 'y', { segments: 12 }).rotation.z += out < 0 ? Math.PI : 0; };
  const rail = (points) => { pipe(points, 0.035, M.hull, K, 6); points.forEach(([x, y, z]) => bar([x, y - 0.24, z], [x, y, z], 0.05, 0.05, M.hull)); };

  // MARK: Salvage arms
  const D = 1.45; // raised as in flight
  const up = (p) => p.map(([x, y]) => [x, y + D]);
  both((s) => {
    const X = (p) => p.map(([x, y]) => [x * s, y + D]);
    const top = [[4.0, -1.15], [5.6, -1.15], [6.45, -1.75]];
    const arm = body(M.hull, [
      [13.9, ...up([...top, [6.45, -3.9], [5.5, -4.18], [4.0, -4.08]])], [12, ...up([...top, [6.45, -4.0], [5.5, -4.33], [4.0, -4.23]])],
      [0.6, ...up([...top, [6.45, -4.0], [5.5, -4.33], [4.0, -4.23]])], [-1.3, ...up([...top, [6.42, -3.6], [5.5, -3.85], [4.0, -3.8]])],
    ], { s, name: `Arm${side(s)}` });
    // Hooded head: an open shell with the cutter on its elbow inside.
    prism(X([...top, [6.45, -3.88], [5.5, -4.14], [3.6, -4.04], [3.6, -3.9], [5.46, -3.99], [6.31, -3.76], [6.31, -1.84], [5.53, -1.3], [4.0, -1.3]]), 13.8, 16.1, M.hull, { bevel: 0.03 });
    prism(X([[4.3, -1.15], [5.6, -1.15], [6.45, -1.75], [6.45, -3.0], [6.31, -3.0], [6.31, -1.84], [5.53, -1.3], [4.3, -1.3]]), 16.05, 16.75, M.hull, { bevel: 0.03 });
    prism(X([[4.1, -1.3], [5.5, -1.3], [6.3, -1.85], [6.3, -3.8], [5.45, -4.0], [4.1, -3.95]]), 13.86, 13.98, M.black, { bevel: 0.01 });
    hub([[0.62, -0.3], [0.74, -0.24], [0.74, 0.24], [0.62, 0.3], [0.45, 0.3], [0.42, 0.22], [0, 0.22]], 5.85, -2.75 + D, 15.75, s, M.steel); hub([[0.5, -0.36], [0.5, -0.3], [0, -0.3]], 5.85, -2.75 + D, 15.75, s, M.dark);
    hub([[0.78, -0.08], [0.78, 0.08]], 5.85, -2.75 + D, 15.75, s, M.black); box(0.9, 0.7, 0.9, 5.05 * s, -2.75 + D, 15.6, M.steel, { bevel: 0.12 }); box(0.5, 0.9, 0.6, 4.6 * s, -2.75 + D, 15.3, M.dark, { bevel: 0.08 }); cylinder(0.26, 0.9, 5.05 * s, -2.75 + D, 15.6, M.dark, 'y', { segments: 16 });
    lathe([[0.2, -0.9], [0.24, -0.3], [0.34, -0.2], [0.34, 0.1], [0.24, 0.2], [0.24, 0.45], [0.52, 0.95], [0.56, 0.95], [0.5, 0.85], [0.2, 0.4], [0, 0.4]], 4.15 * s, -2.75 + D, 14.9, M.dark, 'z', { segments: 24 }); cylinder(0.12, 0.1, 4.15 * s, -2.75 + D, 15.32, M.hot, 'z', { segments: 12 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; box(0.03, 0.1, 0.5, 4.15 * s + Math.cos(a) * 0.42, -2.75 + D + Math.sin(a) * 0.42, 15.55, M.black, { turn: [0, 0, a - Math.PI / 2] }); }
    hub([[0.3, 0], [0.3, 0.5], [0.2, 0.5]], 5.2, -3.6 + D, 14.6, s, M.dark, 20); cylinder(0.14, 0.4, 5.4 * s, -1.65 + D, 16.0, M.hot, 'x', { segments: 12 }); box(0.6, 0.3, 0.8, 5.0 * s, -1.55 + D, 15.0, M.dark, { bevel: 0.05 }); pipe([[4.4 * s, -1.5 + D, 15.9], [4.4 * s, -1.5 + D, 15.0], [4.4 * s, -2.3 + D, 14.7]], 0.05, M.steel);
    // Head lamp, thrusters.
    box(0.5, 0.32, 0.5, 5.15 * s, -0.95 + D, 15.55, M.dark, { bevel: 0.05 }); box(0.36, 0.18, 0.04, 5.15 * s, -0.92 + D, 15.82, M.lamp); bar([5.15 * s, -1.05 + D, 15.3], [4.9 * s, -1.05 + D, 14.8], 0.1, 0.08, M.dark);
    jet(4.75 * s, -1.12 + D, 14.45, 0, 0.3); jet(6.46 * s, -2.45 + D, 14.3, s, 0.32); hazard([6.47 * s, -2.93 + D, 14.65], [6.47 * s, -2.93 + D, 13.95], [0, 0.1, 0], [s, 0, 0], 6);
    for (let i = 0; i < 3; i++) box(0.02, 0.04, 0.6, 6.465 * s, -3.25 - i * 0.14 + D, 14.3, M.black);
    // Outer plating.
    plates(arm, 0, 13.7, 3.0, { s, rows: [0.05, 0.95], step: 4, chance: 1, material: M.hull }); plates(arm, 1, 13.7, 3.0, { s, rows: [0.05, 0.95], step: 4, chance: 1, material: M.hull });
    plates(arm, 2, 13.6, 3.0, { s, rows: [0.03, 0.5, 0.97], step: 4, chance: 0.8, material: M.hull });
    for (const i of [0, 1, 2]) { patch(arm, i, rect(2.95, 2.78, i ? 0 : 0.2, 1), 0.06, M.black, { s }); for (const z of [9, 5.4]) stripe(arm, i, [[z, 0.02], [z, 0.98]], 0.03, M.black, { s, h: 0.006 }); }
    patch(arm, 2, rect(6.4, 2.6, 0.78, 1), 0.07, M.hull, { s }); patch(arm, 2, rect(3.7, 3.15, 0.6, 0.74), 0.05, M.hull, { s });
    hazard([6.5 * s, -3.7 + D, 6.2], [6.5 * s, -3.7 + D, 4.4], [0, 0.13, 0], [s, 0, 0], 9); hazard([6.47 * s, -3.86 + D, 2.2], [6.47 * s, -3.86 + D, -0.2], [0, 0.12, 0], [s, 0, 0], 11);
    patch(arm, 1, rect(2.4, 0.2, 0.08, 0.92), 0.05, M.dark, { s }); for (let i = 0; i < 16; i++) stripe(arm, 1, [[2.3 - i * 0.13, 0.14], [2.3 - i * 0.13 - 0.001, 0.86]], 0.05, M.steel, { s, h: 0.09 });
    patch(arm, 0, rect(2.5, 0.1, 0.05, 0.92), 0.05, M.hull, { s }); for (const r of [0.25, 0.5, 0.75]) for (const z of [2.0, 1.2, 0.5]) stripe(arm, 0, [[z, r], [z - 0.45, r]], 0.09, M.black, { s, h: 0.06 });
    patch(arm, 1, rect(-0.35, -1.0, 0.2, 0.8), 0.05, M.dark, { s });
    lathe([[0.22, 0], [0.18, 0.12], [0, 0.18]], 6.46 * s, -1.95 + D, 1.4, M.lamp, 'x', { segments: 12 }).rotation.z += s < 0 ? Math.PI : 0;
    // Name plate drawn as plain bars (no maker's mark), ladder, side rail, foot board.
    box(0.02, 0.3, 1.7, 6.47 * s, -2.75 + D, 1.4, M.black); for (let i = 0; i < 9; i++) box(0.025, 0.2, 0.05, 6.48 * s, -2.75 + D, 0.7 + i * 0.17, M.hull);
    for (const z of [-0.75, -1.35]) pipe([[6.45 * s, -1.6 + D, z], [6.62 * s, -1.6 + D, z], [6.62 * s, -4.1 + D, z], [6.5 * s, -4.1 + D, z]], 0.035, M.hull, K, 6); for (let i = 0; i < 9; i++) bar([6.62 * s, -1.75 - i * 0.28 + D, -0.75], [6.62 * s, -1.75 - i * 0.28 + D, -1.35], 0.05, 0.05, M.hull);
    pipe([[6.52 * s, -4.02 + D, 13.4], [6.52 * s, -4.1 + D, 7]], 0.03, M.hull, K, 6); box(1.5, 0.12, 3.6, 5.6 * s, -4.36 + D, 4.4, M.hull, { bevel: 0.03 }); patch(arm, 3, rect(2.4, 0.9, 0.2, 0.8), 0.06, M.dark, { s });
    // Tail of the arm: two white bands, black exhaust vents.
    const end = body(M.hull, [[-1.25, ...up([[4.05, -1.18], [5.6, -1.18], [6.4, -1.75], [6.4, -2.6], [4.05, -2.6]])], [-2.95, ...up([[4.3, -1.4], [5.6, -1.4], [6.02, -1.8], [6.02, -2.5], [4.3, -2.5]])]], { s });
    for (const i of [0, 1, 2]) for (const z of [-1.55, -2.1]) patch(end, i, rect(z, z - 0.4, 0, 1), 0.02, M.trim, { s });
    for (let i = 0; i < 3; i++) box(1.9, 1.25, 0.42, 5.3 * s, -3.15 + D, -1.75 - i * 0.5, M.black, { bevel: 0.06 }); box(1.7, 1.1, 1.6, 5.25 * s, -3.1 + D, -2.1, M.dark);
    // Inner side: scraper tanks with their red gauges, hose, tool locker.
    box(0.6, 2.6, 10.2, 3.72 * s, -2.75 + D, 8.4, M.dark, { bevel: 0.08 }); box(0.35, 0.12, 13.4, 3.85 * s, -1.25 + D, 9.4, M.shade); box(0.5, 0.1, 13.2, 3.75 * s, -4.1 + D, 9.3, M.shade);
    for (let i = 0; i < 6; i++) { const z = 12.0 - i * 1.05; prism([[3.5, -1.75], [3.22, -1.95], [3.16, -3.7], [3.5, -3.95]].map(([x, y]) => [x * s, y + D]), z - 0.36, z + 0.36, M.dark, { bevel: 0.08 }); box(0.05, 1.6, 0.1, 3.15 * s, -2.8 + D, z + 0.14, M.hot); box(0.05, 1.7, 0.06, 3.17 * s, -2.8 + D, z - 0.16, M.shade); box(0.24, 0.1, 0.5, 3.3 * s, -1.85 + D, z, M.steel); }
    hose([[3.4 * s, -2.9 + D, 13.2], [3.4 * s, -1.7 + D, 13.2], [3.38 * s, -1.42 + D, 12.9], [3.38 * s, -1.42 + D, 5.6], [3.1 * s, -1.5 + D, 5.0], [3.1 * s, -1.5 + D, 3.9], [3.8 * s, -1.3 + D, 3.2]], 0.2, M.dark);
    for (const z of [11, 7.6]) cylinder(0.24, 0.5, 3.38 * s, -1.42 + D, z, M.steel, 'z', { segments: 14 });
    box(0.4, 1.6, 1.1, 3.4 * s, -2.7 + D, 5.2, M.shade, { bevel: 0.05 }); for (const y of [-2.2, -2.9]) { cylinder(0.2, 1.3, 3.4 * s, y + D, 3.7, M.dark, 'z', { segments: 14 }); cylinder(0.22, 0.12, 3.4 * s, y + D, 3.2, M.steel, 'z', { segments: 14 }); }
    for (let i = 0; i < 6; i++) box(0.03, 0.22, 0.1, 3.42 * s, -3.85 + D, 5.4 - i * 0.24, i % 2 ? M.hot : M.trim, { turn: [0.5, 0, 0] });
    // Outer feed hose, over the arm to the cab.
    hose([[6.62 * s, -2.62 + D, 12.7], [6.62 * s, -2.62 + D, 7.6], [6.62 * s, -2.35 + D, 6.7], [6.5 * s, -1.6 + D, 5.7], [5.6 * s, -1.0 + D, 4.9], [4.5 * s, -0.8 + D, 3.9], [3.55 * s, -0.68 + D, 3.1], [2.95 * s, -0.9 + D, 2.5], [2.8 * s, -1.7 + D, 2.1]], 0.19, M.dark);
    cylinder(0.24, 0.7, 6.62 * s, -2.62 + D, 7.9, M.steel, 'z', { segments: 14 }); cylinder(0.26, 0.3, 6.62 * s, -2.62 + D, 7.3, M.hull, 'z', { segments: 14 }); box(0.4, 0.4, 0.5, 6.6 * s, -2.62 + D, 13.0, M.dark, { bevel: 0.06 }); box(0.3, 0.2, 0.5, 6.6 * s, -2.62 + D, 13.45, M.hull, { bevel: 0.04 });
    pipe([[6.6 * s, -3.0 + D, 12.7], [6.6 * s, -3.05 + D, 7.6], [6.6 * s, -2.8 + D, 6.6], [6.5 * s, -2.0 + D, 5.4], [5.5 * s, -1.05 + D, 4.4]], 0.07, M.black);
    pipe([[4.2 * s, -1.0 + D, -0.4], [4.2 * s, 0.2 + D, -0.4], [4.2 * s, 0.2 + D, -1.3], [4.2 * s, -1.0 + D, -1.3]], 0.035, M.hull, K, 6);
    // Shoulder: the elbow plate and its bearing.
    slab([[-0.2, 0.1], [-2.6, 0.35], [-4.7, 0.25], [-6.1, -0.7], [-6.1, -2.3], [-4.4, -2.7], [-0.6, -2.4]], 3.0 * s, 4.35 * s, M.dark, { bevel: 0.1 }); slab([[-2.9, 0.1], [-4.8, 0.05], [-5.4, -0.6], [-5.2, -1.2], [-3.9, -2.2], [-3.0, -1.4]], 4.3 * s, 4.45 * s, M.shade, { bevel: 0.04 });
    hub([[0.62, 0], [0.62, 0.2], [0.5, 0.24], [0.46, 0.14], [0.34, 0.14], [0.3, 0.2], [0, 0.2]], 4.4, -0.6, -4.2, s, M.dark); hub([[0.52, 0.2], [0.52, 0.26], [0.46, 0.26]], 4.4, -0.6, -4.2, s, M.steel);
    bar([4.45 * s, -2.1, -4.0], [4.45 * s, -1.0, -5.3], 0.12, 0.3, M.black); pipe([[4.5 * s, -0.6, -2.9], [4.75 * s, -1.6, -3.4], [4.75 * s, -2.4, -4.4], [4.7 * s, -1.6, -5.4], [4.5 * s, -0.5, -5.5]], 0.05, M.amber);
  });

  // MARK: Base under the cab
  const base = body(M.dark, [
    [2.15, [2.6, 0.2], [2.75, 0.0], [2.75, -2.6], [2.5, -3.05]], [-1.4, [2.9, 0.2], [3.1, 0.0], [3.1, -2.7], [2.8, -3.1]], [-7.4, [2.9, 0.2], [3.1, 0.0], [3.1, -2.7], [2.8, -3.1]],
  ], { sym: true });
  box(5.0, 2.1, 0.12, 0, -1.7, 2.16, M.shade, { bevel: 0.03 }); for (const x of [-1.55, -0.5, 0.5, 1.55]) box(0.92, 1.8, 0.08, x, -1.72, 2.26, M.dark, { bevel: 0.03 }); box(4.4, 0.4, 0.1, 0, -0.35, 2.2, M.shade, { bevel: 0.03 });
  for (let i = 0; i < 10; i++) box(0.14, 0.24, 0.02, -1.5 + i * 0.33, -2.38, 2.31, i % 2 ? M.hot : M.trim, { turn: [0, 0, 0.5] });
  prism([[-2.7, -2.75], [2.7, -2.75], [2.5, -3.15], [-2.5, -3.15]], 1.4, 2.5, M.dark, { bevel: 0.06 });
  both((s) => { for (const x of [0.02, 1.02, 2.08]) bar([x * s, -0.7, 2.32], [x * s, -2.6, 2.32], 0.07, 0.06, M.steel); plates(base, 1, 1.8, -1.2, { s, rows: [0.1, 0.9], step: 1.2, chance: 1, material: M.shade }); plates(base, 3, 1, -7, { s, rows: [0.05, 0.95], step: 2, chance: 1, material: M.shade }); });
  // Walkway and its lamps.
  box(6.5, 0.16, 8.6, 0, 0.32, -2.4, M.dark, { bevel: 0.03 }); box(4.4, 0.22, 0.5, 0, 0.34, 2.2, M.shade, { bevel: 0.05 });
  both((s) => {
    box(1.2, 0.05, 1.2, 2.55 * s, 0.42, 1.4, M.shade); for (let i = 0; i < 5; i++) for (const x of [2.2, 2.6, 3.0]) box(0.26, 0.03, 0.07, x * s, 0.455, 1.8 - i * 0.2, M.black);
    box(0.75, 0.32, 0.4, 1.95 * s, 0.45, 2.45, M.dark, { bevel: 0.05 }); box(0.5, 0.16, 0.05, 1.95 * s, 0.45, 2.67, M.lamp);
    pipe([[1.55 * s, 0.5, 2.0], [1.55 * s, 0.75, 2.0], [1.55 * s, 0.75, -0.2]], 0.03, M.steel, K, 6);
    // Machinery between base and canopy: tanks, dampers, braces, ribbed hoses.
    cylinder(0.27, 1.7, 3.0 * s, 0.82, -2.5, M.steel, 'z', { segments: 18 }); for (const z of [-1.75, -3.3]) cylinder(0.3, 0.12, 3.0 * s, 0.82, z, M.dark, 'z', { segments: 18 }); hub([[0.2, -0.1], [0.2, 0.1], [0.1, 0.1]], 3.2, 0.75, -1.45, s, M.dark, 16);
    for (const y of [0.75, 1.15]) { cylinder(0.17, 1.2, 3.4 * s, y, -4.7, M.dark, 'z', { segments: 14 }); for (let i = 0; i < 4; i++) cylinder(0.19, 0.06, 3.4 * s, y, -4.3 - i * 0.26, M.steel, 'z', { segments: 14 }); }
    bar([3.35 * s, 1.6, -2.7], [3.35 * s, 0.4, -3.9], 0.2, 0.26, M.dark); bar([2.9 * s, 0.4, -0.4], [2.6 * s, 2.3, 0.0], 0.2, 0.3, M.dark);
    hose([[3.0 * s, 1.5, -2.6], [3.2 * s, 1.45, -5.6], [3.4 * s, 1.85, -6.8], [3.2 * s, 2.1, -8.6]], 0.16, M.dark); hose([[2.7 * s, 1.25, -3], [3.0 * s, 1.2, -5.8], [3.1 * s, 1.5, -7.2], [2.9 * s, 1.75, -8.8]], 0.12, M.dark); cylinder(0.19, 0.6, 3.3 * s, 2.02, -7.9, M.hull, 'z', { segments: 14 });
    // Big hinge drums.
    hub([[1.14, 3.85 - 3.85], [1.2, 0.1], [1.2, 0.85], [1.1, 1.0], [0.92, 1.0], [0.88, 0.8], [0.62, 0.78], [0.6, 0.9], [0.4, 0.92], [0.36, 0.8], [0, 0.8]], 3.85, 0.45, -6.65, s, M.dark, 40); hub([[0.98, 0.98], [0.98, 1.03], [0.92, 1.03]], 3.85, 0.45, -6.65, s, M.shade, 40);
    { const c = [0, 1, 2].map((i) => [4.72 * s, 0.45 + Math.sin(i * 2.094 + 1.57) * 0.36, -6.65 + Math.cos(i * 2.094 + 1.57) * 0.36]); for (let i = 0; i < 3; i++) bar(c[i], c[(i + 1) % 3], 0.1, 0.1, M.steel); }
  });
  body(M.dark, [[0.35, [1.7, 3.3], [1.9, 3.0], [1.9, 0.4]], [-7.6, [1.9, 3.3], [2.2, 3.0], [2.2, 0.3]]], { sym: true });
  body(M.dark, [[-7.0, [1.7, 3.5], [2.3, 3.1], [2.4, 0.9]], [-9.2, [1.7, 3.3], [2.2, 3.0], [2.4, 0.9]]], { sym: true });

  // MARK: Cockpit
  const T = [1.0, 2.85, 2.55], B = [0.62, 0.95, 2.12], C = [1.0, 1.6, 2.28], U = [1.42, 3.05, 0.95], V = [1.42, 2.0, 0.95], W = [1.2, 0.95, 0.95], f = (p, s) => [p[0] * s, p[1], p[2]];
  const pane = (p, out) => raise(p, out, 0.012, M.glass, { base: 0.012, bevel: 0 });
  pane([f(T, 1), f(C, 1), f(B, 1), f(B, -1), f(C, -1), f(T, -1)], [0, 0, 1]);
  bar(f(B, 1), f(B, -1), 0.12, 0.12, M.dark); bar(f(T, 1), f(T, -1), 0.12, 0.14, M.dark);
  both((s) => {
    const [t, b, c, u, v, w] = [T, B, C, U, V, W].map((p) => f(p, s));
    pane([t, u, v, c], [s, 0, 0.3]); pane([c, v, w, b], [s, -0.4, 0.3]);
    for (const [p, q, k] of [[t, c, 0.08], [c, b, 0.1], [c, v, 0.07], [t, u, 0.12], [u, v, 0.14], [v, w, 0.14], [b, w, 0.12]]) bar(p, q, k, 0.08, M.dark);
    raise([u, v, w, [1.7 * s, 0.6, -0.1], [1.8 * s, 3.2, -0.1]], [s, 0, 0.2], 0.05, M.dark); bar([1.5 * s, 2.6, 0.6], [1.5 * s, 1.0, 0.6], 0.05, 0.12, M.hazard);
    // Visor with its yellow edges.
    raise([[0, 3.02, 2.75], [1.02 * s, 3.02, 2.7], [1.45 * s, 3.28, 0.95], [1.4 * s, 3.45, 0.35], [0, 3.45, 0.35]], [0, 1, 0.1], 0.1, M.dark); bar([1.02 * s, 3.08, 2.7], [1.46 * s, 3.36, 0.95], 0.14, 0.12, M.hull); bar([1.46 * s, 3.36, 0.95], [1.4 * s, 3.54, 0.35], 0.14, 0.12, M.hull);
    pipe([[0.52 * s, 3.2, 2.7], [0.52 * s, 3.42, 1.5]], 0.03, M.steel, K, 6); box(0.5, 0.26, 0.03, 0.75 * s, 1.5, 1.7, M.display, { turn: [-0.4, 0.5 * s, 0] }); box(0.4, 0.4, 1.0, 1.05 * s, 1.2, 1.0, M.dark, { bevel: 0.04 }); bar([0.3 * s, 1.55, 1.7], [0.35 * s, 1.4, 1.1], 0.05, 0.05, M.steel);
  });
  bar([1.0, 3.06, 2.74], [-1.0, 3.06, 2.74], 0.12, 0.1, M.dark); box(2.4, 0.08, 1.9, 0, 0.92, 1.2, M.dark); box(3.0, 2.4, 0.08, 0, 2.1, 0.3, M.black); for (let i = 0; i < 7; i++) box(0.9, 0.04, 0.05, 0, 3.3 + i * 0.03, 1.9 - i * 0.14, M.black);
  box(0.62, 0.18, 0.62, 0, 1.45, 0.95, M.seat, { bevel: 0.05 }); box(0.58, 1.05, 0.18, 0, 1.95, 0.6, M.seat, { bevel: 0.06, turn: [-0.12, 0, 0] }); box(0.34, 0.26, 0.18, 0, 2.5, 0.53, M.seat, { bevel: 0.05 }); box(0.4, 0.5, 0.4, 0, 1.15, 0.9, M.dark);
  box(0.7, 0.16, 0.3, 0, 1.3, 1.8, M.dark, { bevel: 0.04 }); box(0.6, 0.28, 0.03, 0, 1.52, 1.75, M.screen, { turn: [-0.5, 0, 0] });

  // MARK: Canopy over the machinery
  const roof = body(M.hull, [
    [-0.35, [1.8, 3.78], [2.9, 3.72], [3.65, 3.35], [3.9, 3.0], [3.9, 2.5], [3.4, 2.35], [1.8, 2.35]],
    [-1.6, [1.9, 3.92], [3.2, 3.86], [4.2, 3.5], [4.5, 3.1], [4.5, 2.4], [3.6, 2.3], [1.9, 2.3]],
    [-2.7, [1.9, 3.92], [3.2, 3.86], [4.25, 3.5], [4.58, 3.1], [4.56, 2.3], [3.6, 2.2], [1.9, 2.2]],
    [-3.7, [1.9, 3.92], [3.2, 3.86], [4.25, 3.5], [4.6, 3.1], [4.55, 2.05], [3.5, 1.75], [1.9, 1.75]],
    [-5.4, [1.9, 3.88], [3.1, 3.82], [4.05, 3.48], [4.4, 3.1], [4.35, 2.05], [3.4, 1.75], [1.9, 1.75]],
    [-7.3, [1.8, 3.72], [2.8, 3.66], [3.5, 3.36], [3.85, 3.05], [3.8, 2.35], [3.2, 2.05], [1.8, 2.05]],
  ], { sym: true, radius: 0.12 });
  box(3.5, 0.14, 4.4, 0, 3.94, -2.0, M.dark, { bevel: 0.04 }); box(2.3, 0.08, 3.2, 0, 4.04, -1.9, M.shade, { bevel: 0.03 }); box(1.5, 0.05, 2.4, 0, 4.09, -1.9, M.dark); box(3.4, 0.1, 0.9, 0, 3.72, 0.0, M.dark);
  raise([[-0.95, 3.88, -4.4], [0.95, 3.88, -4.4], [1.5, 3.84, -5.1], [0.9, 3.76, -7.0], [-0.9, 3.76, -7.0], [-1.5, 3.84, -5.1]], [0, 1, 0], 0.1, M.hull); raise([[-0.42, 3.96, -5.1], [0.42, 3.96, -5.1], [0.3, 3.93, -6.0], [-0.3, 3.93, -6.0]], [0, 1, 0], 0.04, M.dark);
  both((s) => {
    for (let i = 0; i < 3; i++) box(0.14, 0.02, 0.34, (1.02 + i * 0.24) * s, 4.02, -3.95, M.trim, { turn: [0, 0.4 * s, 0] });
    for (const x of [0.42, 0.9]) box(0.06, 0.06, 3.0, x * s, 4.12, -1.8, M.steel);
    plates(roof, 0, -0.6, -7.1, { s, rows: [0.35, 0.96], step: 2.2, chance: 1 }); plates(roof, 1, -0.6, -7.1, { s, rows: [0.05, 0.95], step: 2.2, chance: 1 }); plates(roof, 3, -0.6, -7.1, { s, rows: [0.05, 0.95], step: 2.2, chance: 1 });
    for (const i of [0, 1, 2, 3]) { patch(roof, i, rect(-0.45, -0.6, i ? 0 : 0.5, 1), 0.06, M.black, { s }); }
    patch(roof, 1, rect(-2.2, -2.75, 0.05, 0.45), 0.05, M.black, { s }); stripe(roof, 1, [[-2.45, 0.45], [-2.45, 0.98]], 0.12, M.black, { s, h: 0.06 }); stripe(roof, 3, [[-2.45, 0.02], [-2.45, 0.35]], 0.1, M.black, { s, h: 0.05 });
    box(0.3, 0.12, 2.0, 2.5 * s, 3.92, -3.0, M.black, { bevel: 0.02 }); box(0.12, 0.05, 1.8, 2.5 * s, 4.0, -3.0, M.shade); raise([[2.0, -5.4], [2.75, -5.4], [2.7, -6.1], [2.0, -6.1]].map(([x, z]) => [x * s, 3.84, z]), [0, 1, 0], 0.05, M.dark);
    for (let i = 0; i < 7; i++) stripe(roof, 3, [[-5.5, 0.2 + i * 0.09], [-6.1, 0.2 + i * 0.09]], 0.05, M.black, { s, h: 0.035 }); for (let i = 0; i < 3; i++) stripe(roof, 3, [[-1.1, 0.35 + i * 0.12], [-1.5, 0.35 + i * 0.12]], 0.04, M.black, { s, h: 0.035 });
    rail([[3.55 * s, 4.0, -1.1], [4.15 * s, 3.85, -1.9], [4.2 * s, 3.85, -4.2], [3.95 * s, 3.8, -5.6]]); box(0.3, 0.26, 0.24, 2.35 * s, 4.0, -5.0, M.hull, { bevel: 0.04 });
    // Lamp pods beside the cockpit.
    const pod = body(M.hull, [[0.95, [2.0, 3.5], [3.0, 3.45], [3.6, 3.05], [3.55, 2.7], [3.2, 2.55], [2.0, 2.55]], [0.5, [1.95, 3.66], [3.05, 3.6], [3.8, 3.15], [3.8, 2.6], [3.3, 2.4], [1.95, 2.4]], [-0.4, [1.95, 3.74], [3.0, 3.68], [3.78, 3.25], [3.8, 2.6], [3.3, 2.4], [1.95, 2.4]]], { s });
    raise([[2.08, 3.38], [2.95, 3.34], [3.45, 3.0], [3.4, 2.75], [3.15, 2.64], [2.08, 2.64]].map(([x, y]) => [x * s, y, 0.95]), [0, 0, 1], 0.03, M.black); box(0.72, 0.34, 0.1, 2.5 * s, 3.1, 1.0, M.shade, { bevel: 0.02 }); box(0.5, 0.18, 0.05, 2.5 * s, 3.1, 1.08, M.lamp); hazard([2.15 * s, 2.86, 1.0], [2.95 * s, 2.86, 1.0], [0, -0.08, 0], [0, 0, 1], 6);
    patch(pod, 0, rect(0.4, -0.3, 0.1, 0.9), 0.03, M.hull, { s }); box(0.3, 0.7, 0.5, 1.75 * s, 3.35, 0.4, M.shade, { bevel: 0.05 }); box(0.16, 0.2, 0.04, 1.75 * s, 3.5, 0.67, M.lamp);
    // Rear edge of the canopy.
    raise([[2.0, 3.55], [2.8, 3.5], [3.4, 3.2], [3.6, 2.95], [3.55, 2.45], [3.1, 2.2], [2.0, 2.2]].map(([x, y]) => [x * s, y, -7.3]), [0, 0, -1], 0.04, M.dark); for (let i = 0; i < 5; i++) box(0.9, 0.05, 0.05, 2.9 * s, 2.45 + i * 0.18, -7.38, M.steel);
  });

  // MARK: Aerial with its two vanes
  box(0.9, 0.3, 1.7, 0, 3.75, -8.1, M.dark, { bevel: 0.06 }); lathe([[0.42, 0], [0.42, 0.14], [0.3, 0.2], [0.3, 0.45]], 0, 3.85, -8.2, M.dark, 'y', { segments: 24 }); box(0.8, 0.26, 1.5, 0, 4.25, -8.35, M.dark, { bevel: 0.07 });
  both((s) => { cylinder(0.15, 1.1, 0.5 * s, 4.36, -8.5, M.steel, 'z', { segments: 16 }); for (const z of [-8.0, -8.5, -9.0]) cylinder(0.17, 0.14, 0.5 * s, 4.36, z, z === -8.5 ? M.hull : M.dark, 'z', { segments: 16 }); blade([[0.65, 4.2, -8.15], [1.3, 4.22, -7.85], [3.95, 4.46, -8.1], [3.95, 4.46, -9.05], [1.2, 4.22, -9.2], [0.65, 4.2, -8.8]].map(([x, y, z]) => [x * s, y, z]), 0.09, M.hull, 1); box(0.05, 0.05, 0.3, 3.8 * s, 4.52, -8.6, s > 0 ? M.navRed : M.navGreen); });

  // MARK: Hump behind the canopy
  const hump = body(M.hull, [
    [-8.75, [1.6, 3.5], [2.3, 3.3], [2.75, 2.85], [2.8, 1.8]], [-9.4, [1.7, 3.64], [2.4, 3.42], [2.85, 2.9], [2.9, 1.78]], [-11.0, [1.5, 3.62], [2.1, 3.4], [2.55, 2.85], [2.6, 1.78]], [-12.2, [1.4, 3.3], [1.9, 3.12], [2.3, 2.7], [2.4, 1.85]], [-12.55, [1.3, 3.0], [1.8, 2.85], [2.15, 2.55], [2.25, 2.0]],
  ], { sym: true, radius: 0.14 });
  raise([[-1.0, 3.62, -9.5], [1.0, 3.62, -9.5], [1.0, 3.62, -10.8], [-1.0, 3.62, -10.8]], [0, 1, 0], 0.05, M.hull); box(2.9, 0.42, 0.06, 0, 2.3, -12.58, M.dark, { bevel: 0.02 }); for (let i = 0; i < 18; i++) box(0.05, 0.3, 0.05, -1.2 + i * 0.141, 2.3, -12.63, M.steel); box(2.2, 0.2, 0.05, 0, 2.72, -12.55, M.dark);
  both((s) => {
    patch(hump, 1, rect(-9.0, -9.6, 0.05, 0.95), 0.06, M.dark, { s }); patch(hump, 2, rect(-8.95, -9.6, 0.05, 0.5), 0.06, M.dark, { s }); for (let i = 0; i < 4; i++) stripe(hump, 2, [[-9.05, 0.1 + i * 0.09], [-9.5, 0.1 + i * 0.09]], 0.05, M.steel, { s, h: 0.08 });
    patch(hump, 2, rect(-9.0, -10.6, 0.62, 0.95), 0.12, M.hull, { s }); patch(hump, 2, rect(-9.9, -10.15, 0.68, 0.88), 0.14, M.black, { s }); plates(hump, 1, -9.7, -12.0, { s, rows: [0.05, 0.95], step: 1.4, chance: 1 }); plates(hump, 2, -10.7, -12.0, { s, rows: [0.05, 0.95], step: 1.4, chance: 1 });
    rail([[1.35 * s, 3.82, -9.7], [1.35 * s, 3.8, -11.0], [1.2 * s, 3.5, -12.0]]);
    // Fixtures on the deck: tractor gear and pistons.
    box(1.1, 0.5, 1.5, 3.4 * s, 1.5, -9.6, M.hull, { bevel: 0.08 }); hub([[0.28, 0], [0.28, 0.1], [0.12, 0.14]], 3.95, 1.55, -9.4, s, M.dark, 18); cylinder(0.2, 1.3, 3.35 * s, 1.5, -11.2, M.dark, 'z', { segments: 16 }); for (let i = 0; i < 4; i++) cylinder(0.23, 0.07, 3.35 * s, 1.5, -10.7 - i * 0.18, M.amber, 'z', { segments: 16 }); box(0.5, 0.3, 0.5, 3.35 * s, 1.4, -12.0, M.dark, { bevel: 0.05 });
  });

  // MARK: Aft hull: roof, side bodies and the hold between them
  const zEnd = (y) => -14.85 - (y + 3.0) * 0.47, narrow = (z) => (z > -12.2 ? 1 : lerp(1, 0.83, (-12.2 - z) / 4.5)), hem = (z) => (z > -11.8 ? -0.95 : lerp(-0.95, 0.1, (-11.8 - z) / 4.6));
  const upper = (z) => [[2.55, 1.4], [3.95, 1.18], [4.82, 0.7], [4.82, hem(z) + 0.1], [4.55, hem(z)], [2.55, hem(z)]], lower = (z) => [[2.55, hem(z)], [4.52, hem(z)], [4.4, -2.0], [4.2, -2.75], [3.9, -3.02], [2.55, -3.05]];
  const wall = (points, z0, material, s) => {
    const ts = [0, 0.17, 0.34, 0.5, 0.75, 1], ring = (t) => points(-9).map((_, i) => { let z = lerp(z0, -16, t); const y = points(z)[i][1]; z = lerp(z0, zEnd(y), t); const p = points(z)[i]; return [(i === 0 || i === points(-9).length - 1 ? p[0] : p[0] * narrow(z)) * s, p[1], z]; });
    skin(ts.map(ring), material, { crease: 20 });
    return { at: (i, z, u, sd = s) => { const [x, y] = mix(points(z)[i], points(z)[i + 1], u); return [Math.max(2.55, x * narrow(z)) * sd, y, z]; }, middle: () => [3.4, -0.6], cuts: [-9, -11.8, -12.2, -14] };
  };
  both((s) => {
    const a = wall(upper, -7.4, M.hull, s), b = wall(lower, -6.2, M.dark, s);
    plates(a, 1, -7.6, -14.4, { s, rows: [0.05, 0.95], step: 2, chance: 1 }); plates(a, 2, -7.6, -15.2, { s, rows: [0.04, 0.96], step: 2.4, chance: 0.9 }); plates(a, 0, -12.5, -16.0, { s, rows: [0.05, 0.95], step: 1.6, chance: 1 });
    patch(a, 1, rect(-7.7, -8.6, 0.1, 0.9), 0.06, M.steel, { s }); patch(a, 1, rect(-9.4, -10.5, 0, 1), 0.08, M.dark, { s }); patch(a, 2, rect(-9.4, -10.5, 0, 0.3), 0.08, M.dark, { s });
    patch(a, 1, rect(-14.7, -15.2, 0, 1), 0.07, M.dark, { s }); patch(a, 2, rect(-14.7, -15.2, 0, 0.6), 0.07, M.dark, { s }); { const p = a.at(1, -14.95, 0.55, s); lathe([[0.12, 0], [0.12, 0.12], [0, 0.12]], p[0], p[1], p[2], M.glow, 'y', { segments: 12 }); }
    patch(a, 1, rect(-12.9, -14.0, 0.45, 0.62), 0.05, M.black, { s });
    plates(b, 1, -6.6, -14.5, { s, rows: [0.05, 0.95], step: 2, chance: 0.8, material: M.shade }); plates(b, 2, -6.6, -14.4, { s, rows: [0.05, 0.95], step: 2.4, chance: 0.9, material: M.shade });
    patch(b, 2, [[-7.6, 0.1], [-9.6, 0.1], [-9.8, 0.7], [-7.4, 0.7]], 0.09, M.hot, { s }); patch(b, 2, [[-7.7, 0.16], [-9.5, 0.16], [-9.65, 0.62], [-7.55, 0.62]], 0.11, M.steel, { s });
    { const p = b.at(1, -14.4, 0.4, s); jet(p[0] + 0.03 * s, p[1], p[2], s, 0.24); }
    hub([[0.17, 0], [0.17, 0.08], [0.1, 0.08]], 4.42, -1.5, -10.4, s, M.steel, 14); hub([[0.17, 0], [0.17, 0.08], [0.1, 0.08]], 4.42, -1.5, -10.85, s, M.steel, 14);
    // Frame of the door opening, lamps.
    bar([2.62 * s, 1.0, zEnd(1.0) - 0.05], [2.62 * s, -2.9, zEnd(-2.9) - 0.05], 0.34, 0.24, M.shade); bar([2.95 * s, 0.9, zEnd(0.9) - 0.05], [3.1 * s, -2.3, zEnd(-2.3) - 0.05], 0.05, 0.1, M.black); box(0.14, 0.2, 0.06, 3.15 * s, 0.55, zEnd(0.55) - 0.05, M.lamp); box(0.5, 0.1, 0.5, 2.6 * s, -3.12, -14.6, M.steel, { bevel: 0.03 });
    rail([[2.75 * s, 1.65, -11.9], [2.75 * s, 1.65, -13.8], [2.5 * s, 1.65, -16.0]]);
  });
  prism([[-2.6, 1.42], [2.6, 1.42], [2.6, 0.95], [-2.6, 0.95]], -16.75, -7.4, M.hull, { bevel: 0.05 }); prism([[-2.55, -2.86], [2.55, -2.86], [2.55, -3.08], [-2.55, -3.08]], -14.7, -7.3, M.dark, { bevel: 0.03 });
  bar([-2.6, 1.1, -16.8], [2.6, 1.1, -16.8], 0.34, 0.24, M.shade); rail([[-2.5, 1.65, -16.1], [2.5, 1.65, -16.1]]);
  raise([[-1.5, -13.4], [1.5, -13.4], [1.5, -14.3], [-1.5, -14.3]].map(([x, z]) => [x, 1.42, z]), [0, 1, 0], 0.06, M.hull); box(2.6, 0.12, 0.9, 0, 1.5, -12.8, M.dark, { bevel: 0.03 }); for (let i = 0; i < 5; i++) box(2.3, 0.04, 0.06, 0, 1.58, -12.5 - i * 0.15, M.steel);
  both((s) => { box(0.09, 0.03, 1.2, 1.35 * s, 1.44, -15.2, M.black); box(0.5, 0.03, 1.3, 2.05 * s, 1.44, -15.4, M.dark); });
  // Belly.
  box(3.4, 0.12, 5.0, 0, -3.12, -10.5, M.shade, { bevel: 0.04 }); box(1.8, 0.1, 1.4, 0, -3.2, -9.6, M.dark, { bevel: 0.03 }); both((s) => { cylinder(0.3, 2.6, 3.55 * s, -2.95, -9.8, M.shade, 'z', { segments: 16 }); for (let i = 0; i < 6; i++) box(0.5, 0.08, 0.1, 1.9 * s, -3.12, -1 - i * 0.8, M.steel); });

  // Hold.
  box(5.1, 3.9, 0.12, 0, -0.95, -9.6, M.dark); box(1.4, 2.5, 0.06, 0, -1.6, -9.7, M.shade, { bevel: 0.03 }); box(5.0, 0.05, 5.0, 0, -2.84, -12.2, M.shade); box(1.8, 0.04, 4.6, 0, -2.8, -12.3, M.black); for (let i = 0; i < 14; i++) box(1.7, 0.03, 0.05, 0, -2.77, -10.2 - i * 0.32, M.steel);
  both((s) => { box(0.06, 3.7, 6.2, 2.5 * s, -0.95, -12.7, M.dark); for (const z of [-10.6, -12.2, -13.8]) box(0.14, 3.6, 0.2, 2.42 * s, -0.95, z, M.shade); box(0.05, 0.06, 4.4, 2.38 * s, 0.6, -12.6, M.lamp); box(0.05, 0.05, 4.4, 2.38 * s, -2.4, -12.4, M.hot); for (const [y, z] of [[-2.2, -10.4], [-1.0, -10.4], [-2.2, -11.8]]) { box(1.2, 1.15, 1.25, 1.75 * s, y, z, M.steel, { bevel: 0.06 }); box(1.22, 0.1, 1.27, 1.75 * s, y, z, M.hull); } });
  {
    const y0 = -2.88, z0 = zEnd(y0) - 0.02, ramp = group('Ramp', 0, y0, z0), P = hullKit(THREE, ramp, M), on = (l, d = 0) => l.map(([x, y]) => [x, y - y0 - d * 0.42, zEnd(y) - z0 - d * 0.9]), o = [0, -0.4, -1];
    const slat = (x0, x1, y1, y2, h, m) => P.raise(on([[x0, y1], [x1, y1], [x1, y2], [x0, y2]]), o, h, m);
    P.raise(on([[-2.42, -2.85], [2.42, -2.85], [2.42, 0.6], [2.05, 0.92], [-2.05, 0.92], [-2.42, 0.6]]), o, 0.08, M.dark, { base: 0.12 }); P.raise(on([[-2.4, -2.83], [2.4, -2.83], [2.4, 0.58], [2.03, 0.9], [-2.03, 0.9], [-2.4, 0.58]], -0.11), [0, 0.4, 1], 0.02, M.shade, { base: 0.02 });
    slat(-2.2, 2.2, -0.55, 0.35, 0.11, M.steel); slat(-2.1, 2.1, 0.12, 0.28, 0.125, M.dark); for (const [a, b] of [[-1.9, -1.1], [-1.1, -0.1], [0.1, 1.1], [1.1, 1.9]]) P.bar(on([[a, -0.48]], 0.14)[0], on([[b, a * b > 1.5 ? -0.1 : a < 0 ? -0.1 : -0.1]], 0.14)[0], 0.06, 0.04, M.dark);
    for (const x of [-1.55, -0.5, 0.5, 1.55]) slat(x - 0.46, x + 0.46, -2.5, -0.75, 0.1, M.shade); slat(-2.3, 2.3, -2.84, -2.66, 0.14, M.steel); for (const s of [1, -1]) { slat(2.2 * s - 0.06, 2.2 * s + 0.06, -2.6, -1.1, 0.16, M.steel); slat(0.3 * s - 0.12, 0.3 * s + 0.12, -2.62, -2.52, 0.15, M.hazard); }
    for (let i = 0; i < 12; i++) P.bar(...on([[-1.0, -2.6 + i * 0.28], [1.0, -2.6 + i * 0.28]], -0.15), 0.05, 0.04, M.steel); for (const s of [1, -1]) for (const x of [1.4, 2.0]) P.bar(...on([[x * s, -2.7], [x * s, 0.5]], -0.15), 0.1, 0.04, M.dark);
  }

  // MARK: Engine pods (they turn about their trunnion with VTOL)
  const moving = ['Ramp'];
  both((s) => {
    const first = root.children.length;
    const ring = (y1, y0, x0 = 5.5, x1 = 8.35) => { const c = Math.min(0.25, (y1 - y0) * 0.4); return [[x0, y1 - c * 0.5], [x0 + 0.22, y1], [x1 - 0.25, y1], [x1, y1 - c * 0.8], [x1, y0 + c], [x1 - 0.2, y0], [x0 + 0.2, y0], [x0, y0 + c]]; };
    const pod = body(M.hull, [[-7.45, ...ring(0.84, -0.42)], [-8.5, ...ring(0.86, -0.55)], [-9.4, ...ring(0.86, -1.05)], [-11.3, ...ring(0.84, -1.05, 5.55, 8.3)], [-12.1, ...ring(0.8, -0.5, 5.62, 8.2)], [-12.6, ...ring(0.77, 0.24, 5.66, 8.15)], [-13.9, ...ring(0.62, 0.36, 5.85, 7.9)]], { s, radius: 0.12, name: `Cowl${side(s)}` });
    const mouth = (k, z, m, h) => raise(ring(0.84, -0.42).map(([x, y]) => [(6.92 + (x - 6.92) * k) * s, 0.21 + (y - 0.21) * k, z]), [0, 0, 1], h, m); mouth(0.94, -7.45, M.steel, 0.05); mouth(0.84, -7.45, M.black, 0.09); for (let i = 0; i < 17; i++) box(0.04, 0.78, 0.06, (5.9 + i * 0.128) * s, 0.18, -7.34, M.dark); bar([5.9 * s, 0.05, -7.3], [7.95 * s, 0.05, -7.3], 0.07, 0.1, M.steel);
    patch(pod, 1, rect(-8.6, -11.0, 0.24, 0.76), 0.08, M.dark, { s }); patch(pod, 1, rect(-8.9, -10.0, 0.3, 0.7), 0.17, M.shade, { s }); patch(pod, 1, rect(-9.2, -9.8, 0.38, 0.62), 0.2, M.black, { s }); patch(pod, 1, rect(-11.0, -13.2, 0.33, 0.67), 0.04, M.hull, { s }); patch(pod, 1, rect(-7.7, -8.3, 0.36, 0.64), 0.04, M.dark, { s });
    for (const i of [1, 2, 3, 6, 7]) patch(pod, i, rect(-11.65, -11.8, 0, 1), 0.05, M.black, { s }); patch(pod, 3, rect(-11.2, -11.75, 0, 0.32), 0.12, M.dark, { s }); plates(pod, 3, -7.6, -11.0, { s, rows: [0.1, 0.9], step: 1.6, chance: 1 }); stripe(pod, 3, [[-8.05, 0.75], [-7.85, 0.5], [-8.05, 0.25]], 0.05, M.black, { s, h: 0.04 }); for (const z of [-9.6, -10.3]) for (const u of [0.25, 0.42]) patch(pod, 3, rect(z, z - 0.12, u, u + 0.05), 0.045, M.lamp, { s });
    pipe([[6.0 * s, 0.45, -13.8], [6.0 * s, 0.45, -14.25], [7.75 * s, 0.45, -14.25], [7.75 * s, 0.45, -13.8]], 0.07, M.hull, K, 8);
    const x = 6.85 * s, y = -0.78;
    nozzle([[0, -4.1], [0.7, -4.1], [0.86, -3.9], [0.9, -3.0], [0.98, -2.9], [0.98, -2.0], [0.92, -1.9], [0.95, -1.2], [1.02, -1.1], [1.04, -0.6], [1.1, -0.5], [1.08, 0.1], [0.92, 0.75], [0.86, 0.75], [0.9, 0.2]], x, y, -13.2, M.dark, 36);
    for (const [z, r] of [[-10.6, 0.93], [-11.4, 1.0], [-12.2, 0.95]]) nozzle([[r + 0.03, -0.05], [r + 0.03, 0.05]], x, y, z, M.steel, 36);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; box(0.2, 0.05, 0.55, x + Math.cos(a) * 1.08, y + Math.sin(a) * 1.08, -13.0, i % 2 ? M.steel : M.dark, { turn: [0, 0, a - Math.PI / 2] }); box(0.1, 0.06, 0.6, x + Math.cos(a) * 1.0, y + Math.sin(a) * 1.0, -13.62, M.black, { turn: [0, 0, a - Math.PI / 2] }); }
    nozzle([[0.9, 0], [0, 0]], x, y, -13.25, M.black); K.exhaust(x, y, -13.35, 0.72);
    for (const e of [1, -1]) { pipe([[x + 0.8 * e, -1.3, -10.2], [x + 1.0 * e, -1.65, -10.5], [x + 1.0 * e, -1.7, -11.6], [x + 0.85 * e, -1.4, -12.0]], 0.09, e > 0 ? M.amber : M.steel); }
    hub([[0.75, 0], [0.75, 0.16], [0.62, 0.2], [0.62, 0.42], [0.68, 0.44], [0.68, 0.7]], 4.8, -0.02, -10.0, s, M.dark, 32); for (const xx of [5.1, 5.25]) hub([[0.65, -0.03], [0.65, 0.03]], xx, -0.02, -10.0, s, M.steel, 32);
    box(0.06, 0.14, 0.3, 8.36 * s, 0.45, -10.9, s > 0 ? M.navRed : M.navGreen);
    const parts = root.children.slice(first), turning = group(`Pod_${side(s)}`, 5.3 * s, -0.02, -10.0);
    moving.push(turning.name);
    parts.forEach((part) => { part.position.x -= 5.3 * s; part.position.y += 0.02; part.position.z += 10.0; turning.add(part); });
  });

  // MARK: Landing gear, stored in the belly
  const GROUND = -4.5, share = {};
  for (const [name, x, z] of [['Gear_RF', 2.2, -1.2], ['Gear_LF', -2.2, -1.2], ['Gear_RB', 3.45, -13.4], ['Gear_LB', -3.45, -13.4]]) {
    moving.push(name); if (name !== 'Gear_RF') share[name] = 'Gear_RF';
    const leg = group(name, x, -2.55, z), l = -2.55 - GROUND; leg.rotation.x = -Math.PI / 2;
    cylinder(0.16, 0.8, 0, 0, 0, M.dark, 'x', { parent: leg, segments: 12 }); for (const e of [-0.2, 0.2]) { bar([e, 0, 0], [e, -l + 0.35, 0], 0.18, 0.24, M.dark, { parent: leg }); cylinder(0.07, l - 0.4, e, -l / 2, 0.18, M.steel, 'y', { parent: leg, segments: 10 }); }
    slab([[-0.55, -l + 0.14], [-0.45, -l], [0.45, -l], [0.55, -l + 0.14], [0.25, -l + 0.36], [-0.25, -l + 0.36]], -0.38, 0.38, M.black, { parent: leg, bevel: 0.05 }); box(0.5, 0.06, 0.1, 0, -l + 0.4, 0.2, M.hazard, { parent: leg });
  }

  return bake(THREE, root, {
    moving, share,
    keep: (x, y, z) => Math.abs(x) < 2.6 && z < -9.6 && z > -16.5 && y > -2.95 && y < 0.95,
    noShadow: ['Glass', 'Lamp', 'Hot', 'Screen', 'Display', 'NavRed', 'NavGreen'],
    maxEdge: 2,
    uv: (material, p, n) => boxMap(p, n),
  });
}
