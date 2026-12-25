// Original Crusader Intrepid, modelled by hand from the published plans (above, below, side, front, rear)
// and public views. No game asset is used; the maker's emblem and lettering are left out.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 23.2 × 20.3 × 5.3 m in flight.
// The cockpit stands on the port side, the gun on the starboard side. Named nodes for the app: "Stairs" and
// "Door" (port entry), "Gear_*" (stored folded, +90° about X), "Tip_R/L" (wing tips that rise on the ground).
// "EngineGlow" lights up with engine power.

import { bake } from '../asgard/detail.js';
import { crusader } from '../asgard/crusader.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

export function buildIntrepid(THREE) {
  const M = hullPaint(THREE, { hull: 0xd6d8da, shade: 0x4a4d50, dark: 0x292b2e, trim: 0x0f66b4 });
  M.glass.color.setHex(0x2a2622); M.glass.opacity = 0.55;
  M.cyan = new THREE.MeshStandardMaterial({ name: 'Cyan', color: 0x40d8f0, emissive: 0x30d0f0, emissiveIntensity: 1 });
  M.hot = new THREE.MeshStandardMaterial({ name: 'Hot', color: 0xd03020, emissive: 0xff3018, emissiveIntensity: 0.9 });
  const root = new THREE.Group();
  root.name = 'CrusaderIntrepid';
  const K = hullKit(THREE, root, M), C = crusader(THREE, K, M);
  const { body, patch, rect, stripe, plates, raise, blade, box, bar, both, side, mix, skin, slab, prism, lathe, cylinder, group } = K;
  const hub = (profile, x, y, z, s, material, n = 24) => { const m = lathe(profile, x * s, y, z, material, 'x', { segments: n, crease: 25 }); if (s < 0) m.rotation.z += Math.PI; return m; };
  /** Slot thruster: dark frame, pale louvre. */
  const port = (b, i, z0, z1, u0, u1, s) => { const c = (z0 - z1) * 0.18; patch(b, i, [[z0, (u0 + u1) / 2], [z0 - c, u0], [z1, u0], [z1, u1], [z0 - c, u1]], 0.05, M.dark, { s }); patch(b, i, rect(z0 - c * 1.6, z1 + c * 0.6, u0 + (u1 - u0) * 0.25, u1 - (u1 - u0) * 0.25), 0.09, M.steel, { s }); for (let k = 0; k < 5; k++) stripe(b, i, [[z0 - c * 2 - k * (z0 - z1) * 0.1, u0 + (u1 - u0) * 0.3], [z0 - c * 2 - k * (z0 - z1) * 0.1 - 0.01, u1 - (u1 - u0) * 0.3]], 0.03, M.black, { s, h: 0.1 }); };

  // MARK: Main hull: white upper shell, dark lifting body under it
  const main = body(M.hull, [
    [3.6, [3.0, 1.02], [3.35, 0.82], [3.62, 0.0], [4.32, -0.6], [4.32, -0.74]], [0, [3.0, 1.32], [3.45, 1.08], [3.85, 0.1], [5.5, -0.6], [5.5, -0.74]], [-1.95, [3.0, 1.48], [3.5, 1.2], [3.95, 0.25], [6.0, -0.6], [6.0, -0.74]],
    [-3.4, [3.0, 1.55], [3.5, 1.25], [4.2, 0.4], [8.1, -0.52], [8.1, -0.74]], [-4.1, [3.0, 1.55], [3.5, 1.25], [4.4, 0.4], [8.75, -0.5], [8.75, -0.74]], [-5.2, [3.0, 1.5], [3.5, 1.25], [4.6, 0.4], [9.05, -0.46], [9.05, -0.74]], [-8.4, [3.0, 1.3], [3.5, 1.1], [4.6, 0.3], [9.05, -0.46], [9.05, -0.74]],
  ], { sym: true });
  const under = body(M.dark, [
    [4.0, [4.45, -0.7], [4.62, -0.8], [4.62, -1.15], [3.6, -1.95], [0.3, -2.0]], [3.0, [4.8, -0.7], [4.98, -0.8], [4.98, -1.18], [3.95, -2.0], [0.3, -2.02]], [-1.2, [6.05, -0.7], [6.25, -0.8], [6.25, -1.22], [5.1, -2.0], [0.3, -2.02]],
    [-3.3, [8.8, -0.7], [9.0, -0.8], [9.0, -1.22], [6.6, -2.0], [0.3, -2.02]], [-4.3, [9.2, -0.7], [9.4, -0.8], [9.4, -1.22], [7.8, -2.0], [0.3, -2.02]], [-8.5, [9.2, -0.7], [9.4, -0.8], [9.4, -1.22], [7.8, -1.95], [0.3, -2.0]], [-9.6, [9.0, -0.7], [9.2, -0.8], [9.2, -1.1], [7.8, -1.5], [0.3, -1.6]],
  ], { sym: true });
  both((s) => {
    const prong = body(M.dark, [[7.1, [3.05, -0.95], [3.25, -1.0], [3.25, -1.1], [3.15, -1.15], [3.05, -1.15]], [5.4, [2.95, -0.72], [3.75, -0.85], [3.8, -1.12], [3.3, -1.7], [2.95, -1.75]], [3.9, [2.95, -0.7], [4.5, -0.75], [4.65, -1.15], [3.6, -1.95], [2.95, -2.0]]], { s });
    for (const q of [1, 2]) stripe(prong, q, [[6.8, 0.5], [4, 0.5]], 0.03, M.black, { s, h: 0.01 }); port(prong, 1, 5.7, 4.3, 0.1, 0.95, s);
    // Blue edge line and panel lines of the flank.
    stripe(main, 2, [[3.5, 0.965], [-1.95, 0.975], [-4.05, 0.98], [-5.1, 0.98]], 0.1, M.trim, { s, h: 0.02 }); patch(main, 2, [[-3.6, 0.9], [-4.6, 0.92], [-5.2, 1], [-3.9, 1]], 0.02, M.trim, { s }); stripe(main, 2, [[3.55, 0.3], [3.55, 0.97]], 0.09, M.trim, { s, h: 0.02 });
    plates(main, 2, 0.2, -3.2, { s, rows: [0.06, 0.5, 0.92], step: 1.7, chance: 0.8 }); plates(main, 1, 3.4, -3, { s, rows: [0.08, 0.92], step: 2, chance: 0.8 }); plates(main, 0, 3.2, -3, { s, rows: [0.05, 0.95], step: 2.2, chance: 0.7 });
    if (s < 0) plates(main, 2, 3.3, 0.4, { s, rows: [0.1, 0.9], step: 1.4, chance: 1 });
    // Neutral plate instead of the lettering.
    for (let k = 0; k < 6; k++) patch(main, 2, rect(-0.2 - k * 0.26, -0.36 - k * 0.26, 0.26, 0.4), 0.012, k === 1 ? M.trim : M.shade, { s });
    stripe(under, 1, [[3, 0.4], [-4, 0.4]], 0.05, M.black, { s, h: 0.02 }); stripe(under, 1, [[-2.2, 0.75], [-4.2, 0.75]], 0.05, M.steel, { s, h: 0.03 }); plates(under, 2, 2.8, -8, { s, rows: [0.05, 0.95], step: 2.2, chance: 0.8, material: M.dark }); plates(under, 1, 2.6, -8, { s, rows: [0.1, 0.9], step: 1.7, chance: 0.6, material: M.shade });
    patch(under, 1, [[-4.4, 1], [-5.4, 0], [-8.9, 0], [-9.2, 0.6], [-8.4, 1]], 0.04, M.shade, { s }); port(under, 1, -5.6, -7.2, 0.15, 0.85, s);
    for (const z of [2.5, 0.2]) patch(under, 1, rect(z, z - 0.1, 0, 1), 0.03, M.cyan, { s });
    // Belly: cargo lift plates with blue corners, fuel hatch, slot thrusters.
    const Y = -2.03; box(2.25, 0.07, 6.0, 4.6 * s, Y, -4.9, M.shade, { bevel: 0.03 }); box(1.7, 0.09, 5.6, 4.6 * s, Y, -4.9, M.dark, { bevel: 0.02 }); for (const z of [-2.0, -7.8]) box(1.9, 0.1, 0.06, 4.6 * s, Y - 0.01, z, M.trim); for (let k = 0; k < 5; k++) box(1.72, 0.1, 0.04, 4.6 * s, Y - 0.005, -2.9 - k, M.black);
    box(1.2, 0.08, 3.4, 6.7 * s, -2.0, -6.4, M.shade, { bevel: 0.02 }); for (let k = 0; k < 6; k++) box(0.08, 0.1, 2.0, (6.3 + k * 0.16) * s, -2.02, -6.8, M.black);
    bar([3.75 * s, -2.0, 2.9], [4.5 * s, -2.02, 0.4], 0.1, 0.04, M.trim); box(0.4, 0.06, 1.4, 3.2 * s, -2.0, 4.4 - 1.3, M.steel, { bevel: 0.03 });
  });
  // Front face between cockpit and gun, slanted back toward the gun.
  { const zf = (x) => 4.1 + (x + 1.25) * 1.05, X = [-1.25, 1.6], r = (f, y0, y1) => X.flatMap((x, i) => (i ? [[x, y1(x), f(x)], [x, y0(x), f(x)]] : [[x, y0(x), f(x)], [x, y1(x), f(x)]]));
    skin([[[-1.25, 1.02, 3.6], [1.6, 1.02, 3.6], [1.6, -0.5, 3.6], [-1.25, -0.5, 3.6], [-1.25, 1.02, 3.6]], [[-1.25, 0.95, 3.75], [1.6, 0.8, zf(1.6) - 1.3], [1.6, -0.5, zf(1.6)], [-1.25, -0.5, zf(-1.25)], [-1.25, 0.95, 3.75]]], M.hull, { crease: 15 });
    skin([[[-3.0, -0.5, 3.6], [1.6, -0.5, 3.6], [1.6, -2.0, 3.6], [-3.0, -2.0, 3.6], [-3.0, -0.5, 3.6]], [[-3.0, -0.52, 4.05], [1.6, -0.5, zf(1.6)], [1.6, -1.9, zf(1.6) - 0.9], [-3.0, -1.9, 3.7], [-3.0, -0.52, 4.05]]], M.dark, { crease: 15 });
    bar([-1.2, -0.55, 4.18], [1.55, -0.55, zf(1.55)], 0.06, 0.05, M.steel); void r;
    const w = [[-0.6, 0.42], [-0.3, 0.55], [0.75, 0.42], [0.75, 0.0], [-0.1, 0.05], [-0.35, 0.18]], q = (x, y) => { const t = (0.9 - y) / 1.4; return [x, y, 3.65 + (zf(x) - 3.65) * Math.min(1, t * 1.02 + 0.05)]; }; raise(w.map(([x, y]) => q(x, y)), [0, 0.6, 1], 0.05, M.dark); raise([[-0.05, 0.36], [0.5, 0.32], [0.5, 0.12], [-0.05, 0.16]].map(([x, y]) => q(x, y)), [0, 0.6, 1], 0.09, M.black); }

  // MARK: Cockpit nose, port side
  const cx = 2.15, N = (l) => l.map(([x, y]) => [cx + x, y]), W = [[11.62, 0.68, -0.28, -0.42, -0.62], [10.9, 0.82, -0.06, -0.55, -1.15], [8.7, 0.98, 0.62, -0.6, -1.65], [6, 1.15, 0.88, -0.66, -1.95], [3.5, 1.35, 1.05, -0.7, -2.0]];
  const ring = ([z, w, t, m]) => [z, ...N([[-w * 0.72, t], [w * 0.72, t], [w * 0.92, t - 0.2 * (t > 0 ? 1 : 0.3)], [w, (t + m) / 2 - 0.1], [w * 1.02, m], [-w * 1.02, m], [-w, (t + m) / 2 - 0.1], [-w * 0.92, t - 0.2 * (t > 0 ? 1 : 0.3)]])];
  const nose = body(M.hull, W.map(ring), { s: 1 });
  body(M.dark, W.map(([z, w, , m, b]) => [z, ...N([[-w * 1.02, m], [w * 1.02, m], [w * 0.98, m - 0.12], [w * 0.7, b], [-w * 0.7, b], [-w * 0.98, m - 0.12]])]), { s: 1 });
  // Glass: dark one-piece canopy lying in the slope, with swept corners.
  const gt = (z) => (z > 10.9 ? -0.06 + ((10.9 - z) / 0.72) * 0.22 : 0.62 + ((8.7 - z) / 2.2) * 0.68);
  raise([[-0.55, 11.35], [0.55, 11.35], [0.68, 8.75], [-0.68, 8.75]].map(([x, z]) => [cx + x, gt(z) + 0.02, z]), [0, 1, 0.3], 0.05, M.black);
  { const q = [[-0.5, 11.25], [0.5, 11.25], [0.62, 8.9], [-0.62, 8.9]].map(([x, z]) => [cx + x, gt(z) + 0.09, z]); raise(q, [0, 1, 0.3], 0.03, M.glass, { bevel: 0 }); box(0.42, 0.06, 0.8, cx, gt(10.2) + 0.1, 10.2, M.shade, { turn: [0.3, 0, 0], bevel: 0.02 }); box(0.36, 0.12, 0.4, cx, gt(9.25) + 0.12, 9.2, M.seat, { turn: [0.3, 0, 0], bevel: 0.05 }); for (const e of [-0.3, 0.3]) box(0.16, 0.05, 0.22, cx + e, gt(9.85) + 0.11, 9.85, M.screen, { turn: [0.3, 0, 0] }); }
  for (const e of [1, -1]) { raise([[0.72, 0.02, 10.4], [0.9, 0.36, 8.7], [0.93, 0.3, 7.75], [0.98, 0.12, 7.75], [0.97, -0.02, 8.6], [0.85, -0.2, 10.0]].map(([x, y, z]) => [cx + (x + 0.035) * e, y, z]), [e, 0.4, 0], 0.035, M.black); }
  raise([[-0.68, 8.72], [0.68, 8.72], [0.68, 6.2], [-0.68, 6.2]].map(([x, z]) => [cx + x, 0.62 + ((8.7 - z) / 2.7) * 0.26, z]), [0, 1, 0], 0.07, M.hull); raise([[-0.24, 6.3], [0.24, 6.3], [0.24, 3.3], [0, 3.05], [-0.24, 3.3]].map(([x, z]) => [cx + x, 0.88 + ((6 - z) / 2.5) * 0.17, z]), [0, 1, 0], 0.06, M.dark); raise([[-0.17, 6.1], [0.17, 6.1], [0.17, 5.3], [-0.17, 5.3]].map(([x, z]) => [cx + x, 0.94 + ((6 - z) / 2.5) * 0.15, z]), [0, 1, 0], 0.05, M.steel); box(0.2, 0.05, 1.0, cx, 1.09, 4.4, M.shade, { turn: [0.07, 0, 0] });
  plates(nose, 2, 8, 3.8, { s: 1, rows: [0.05, 0.95], step: 1.6, chance: 0.9 }); port(nose, 3, 5.4, 4.1, 0.2, 1.0, 1);
  raise([[-0.55, -0.6, 11.58], [0.55, -0.6, 11.58], [0.52, -1.1, 11.0], [-0.52, -1.1, 11.0]].map(([x, y, z]) => [cx + x, y, z]), [0, -0.4, 1], 0.03, M.shade); for (let k = 0; k < 9; k++) bar([cx - 0.42 + k * 0.105, -0.64, 11.6], [cx - 0.42 + k * 0.105, -1.06, 11.06], 0.03, 0.05, M.black); box(1.0, 0.03, 0.03, cx, -0.5, 11.66, M.cyan); box(1.0, 0.06, 1.5, cx, -1.88, 6.9, M.steel, { bevel: 0.03, turn: [-0.1, 0, 0] });

  // MARK: Gun, starboard side
  { const g = -1.95; prism([[g - 0.52, -0.55], [g - 0.52, 1.0], [g - 0.4, 1.12], [g + 0.4, 1.12], [g + 0.52, 1.0], [g + 0.52, -0.55]], 3.0, 5.85, M.dark, { bevel: 0.04 }); raise([[-0.56, 3.0], [0.56, 3.0], [0.42, 5.75], [-0.42, 5.75]].map(([x, z]) => [g + x, 1.36 - (z - 3) * 0.08, z]), [0, 1, 0.1], 0.06, M.shade); box(1.0, 0.3, 2.7, g, 1.16, 4.35, M.dark, { bevel: 0.05 });
    raise([[-0.66, 3.05], [0.66, 3.05], [0.6, -0.4], [0.3, -0.72], [-0.3, -0.72], [-0.6, -0.4]].map(([x, z]) => [g + x, 1.08 + (3 - z) * 0.085, z]), [0, 1, 0], 0.1, M.dark); for (const e of [-0.36, 0.36]) { box(0.14, 0.1, 2.0, g + e, 1.38, 1.5, M.steel, { turn: [0.085, 0, 0] }); for (let k = 0; k < 8; k++) box(0.1, 0.12, 0.05, g + e * 0.7, 1.33 + k * 0.021, 2.4 - k * 0.24, M.black); } box(0.1, 0.12, 1.9, g, 1.36, 1.5, M.steel, { turn: [0.085, 0, 0] });
    prism([[g - 1.3, -0.5], [g - 1.3, 0.75], [g - 1.15, 0.95], [g - 0.55, 1.05], [g - 0.55, -0.5]], 2.5, 5.2, M.dark, { bevel: 0.05 }); for (let k = 0; k < 10; k++) box(0.03, 0.06, 0.05, g - 0.9, 1.02, 4.9 - k * 0.14, M.steel); box(0.6, 1.0, 0.8, g - 0.9, -1.2, 5.6, M.shade, { bevel: 0.05 }); for (let k = 0; k < 4; k++) box(0.06, 0.9, 0.9, g - 1.1 + k * 0.14, -1.3, 5.7, M.dark);
    box(0.7, 0.8, 0.5, g, 0.28, 5.9, M.black, { bevel: 0.06 }); cylinder(0.2, 1.2, g, 0.28, 6.4, M.shade, 'z', { segments: 18 }); for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.52, x = g + Math.cos(a) * 0.13, y = 0.28 + Math.sin(a) * 0.13; cylinder(0.055, 3.2, x, y, 8.1, M.shade, 'z', { segments: 12 }); cylinder(0.075, 0.4, x, y, 9.6, M.dark, 'z', { segments: 12 }); bar([g + Math.cos(a) * 0.3, 0.28 + Math.sin(a) * 0.3, 6.0], [x, y, 7.1], 0.1, 0.1, M.steel); }
    for (const z of [7.2, 8.2, 9.3]) lathe([[0.2, -0.08], [0.24, -0.05], [0.24, 0.05], [0.2, 0.08]], g, 0.28, z, M.dark, 'z', { segments: 18 }); box(0.8, 0.12, 0.5, g, -0.3, 6.0, M.steel, { bevel: 0.04 }); box(0.6, 0.35, 1.4, g, -0.75, 5.2, M.dark, { bevel: 0.06 }); box(0.16, 0.05, 0.05, g, 1.14, 5.87, M.hot); }

  // MARK: Dorsal bay between the fins
  const deckY = (z) => (z > -1.95 ? 1.32 - (z / 1.95) * 0.16 : 1.55), deck = (l, h, m, b = 0) => raise(l.map(([x, z]) => [x, deckY(z) + b, z]), [0, 1, 0], h, m);
  deck([[-1.0, 0.35], [1.0, 0.35], [1.5, -1.6], [1.55, -3.3], [-1.55, -3.3], [-1.5, -1.6]], 0.07, M.dark); both((s) => { deck([[1.02 * s, 0.42], [1.12 * s, 0.42], [1.6 * s, -1.6], [1.5 * s, -1.6]], 0.09, M.trim); deck([[0.35 * s, 0.44], [1.1 * s, 0.44], [1.1 * s, 0.32], [0.35 * s, 0.32]], 0.09, M.trim); deck([[0.32 * s, -0.3], [0.95 * s, -0.3], [1.3 * s, -1.6], [1.3 * s, -3.3], [0.32 * s, -3.3]], 0.11, M.shade); });
  box(3.3, 0.7, 5.2, 0, 1.3, -5.9, M.dark, { bevel: 0.05 }); box(0.62, 0.26, 4.4, 0, 1.62, -2.7, M.shade, { bevel: 0.07 }); box(0.28, 0.08, 3.9, 0, 1.77, -2.7, M.dark); for (let k = 0; k < 18; k++) for (const e of [-0.22, 0.22]) box(0.1, 0.03, 0.04, e, 1.76, -1.3 - k * 0.14, M.hull, { turn: [0, 0.6, 0] }); raise([[-0.55, 1.72, -4.8], [0.55, 1.72, -4.8], [0.55, 1.72, -5.4], [0.3, 1.72, -5.4], [0.3, 1.72, -5.05], [-0.3, 1.72, -5.05], [-0.3, 1.72, -5.4], [-0.55, 1.72, -5.4]].slice(0, 4).concat([[-0.55, 1.72, -5.4]]), [0, 1, 0], 0.06, M.trim); box(0.3, 0.2, 0.5, 0, 1.6, -0.2, M.trim, { bevel: 0.03 }); box(0.2, 0.24, 0.4, 0, 1.6, -0.2, M.dark);
  both((s) => { for (const [x, r] of [[0.42, 0.13], [0.78, 0.11]]) { cylinder(r, 2.4, x * s, 1.72, -6.8, M.steel, 'z', { segments: 16 }); for (let k = 0; k < 7; k++) cylinder(r + 0.03, 0.08, x * s, 1.72, -5.9 - k * 0.32, M.dark, 'z', { segments: 16 }); } box(0.7, 0.06, 0.12, 0.62 * s, 1.68, -5.65, M.hot); for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) cylinder(0.06, 0.05, (1.0 + j * 0.16) * s, 1.67, -4.2 - k * 0.2, M.steel, 'y', { segments: 10 }); box(0.55, 0.2, 0.9, 1.2 * s, 1.5, -8.7, M.hot, { bevel: 0.03 }); for (let k = 0; k < 4; k++) box(0.05, 0.3, 1.9, (0.6 + k * 0.1) * s, 1.45, -8.9, M.steel); });
  box(0.62, 0.34, 2.6, 0, 1.68, -7.6, M.dark, { bevel: 0.1 }); box(0.3, 0.06, 0.9, 0, 1.87, -6.8, M.steel, { bevel: 0.02 });

  // MARK: Upper wing, its intakes and the raised tips
  const moving = ['Stairs', 'Door'];
  both((s) => {
    const R = [[1.55, -3.1, 1.2, 1.7, -8.4, 1.45, 0.8], [3.3, -3.1, 1.0, 1.74, -8.5, 1.4, 0.7], [5.0, -2.9, 0.75, 1.36, -8.4, 1.05, 0.35], [5.9, -3.4, 0.6, 1.18, -8.3, 0.95, 0.25], [7.45, -4.55, 0.35, 0.86, -8.3, 0.75, 0.05], [7.6, -4.65, 0.33, 0.83, -6.5, 0.72, 0.03], [9.9, -5.65, 0.05, 0.38, -6.5, 0.3, -0.25], [10.1, -5.8, 0.0, 0.2, -6.4, 0.18, -0.2]].map(([x, zf, ym, yt, zb, yt2, yb]) => [[zf, ym], [zf - 0.45, yt], [zb + 0.1, yt2 + 0.02], [zb, yt2 - 0.1], [zb, yb], [zf - 0.5, yb]].map(([z, y]) => [x * s, y, z]));
    skin(R.map((r) => [...r, r[0]]), M.hull, { crease: 22 });
    const at = (n, t, i, u) => { const p = mix(R[n][i], R[n + 1][i], t), q = mix(R[n][(i + 1) % 6], R[n + 1][(i + 1) % 6], t); return mix(p, q, u); }, out = [0, 1, 0];
    // Dark leading edge under the lip.
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6]]) { const p = R[a], q = R[b]; raise([p[0], q[0], q[5], p[5]], [s * 0.3, -0.3, 1], 0.03, M.dark, { bevel: 0 }); raise([p[0], q[0], mix(q[0], q[1], 0.22), mix(p[0], p[1], 0.22)], [s * 0.3, 0.5, 1], 0.025, M.dark, { bevel: 0 }); }
    const top = (l, h, m) => raise(l.map(([x, z]) => { let n = 0; while (n < R.length - 2 && x > Math.abs(R[n + 1][0][0])) n++; const x0 = Math.abs(R[n][0][0]), x1 = Math.abs(R[n + 1][0][0]), t = (x - x0) / (x1 - x0), p = mix(R[n][1], R[n + 1][1], t), q = mix(R[n][2], R[n + 1][2], t), u = (z - p[2]) / (q[2] - p[2]); return mix(p, q, u); }), out, h, m);
    // Service recess with its blue corner.
    top([[4.4, -5.9], [4.4, -6.5], [5.0, -7.1], [5.0, -8.2], [6.9, -8.2], [6.9, -5.95], [5.1, -5.3]], 0.05, M.dark); top([[5.05, -5.12], [7.4, -5.9], [7.4, -5.78], [5.05, -5.0]], 0.05, M.trim); top([[6.95, -5.9], [7.42, -5.95], [7.42, -8.2], [6.95, -8.2]], 0.06, M.trim); top([[5.5, -6.9], [6.9, -6.9], [6.9, -8.15], [5.5, -8.15]], 0.09, M.shade); for (const x of [5.65, 6.5]) for (let k = 0; k < 6; k++) top([[x, -7.0 - k * 0.19], [x + 0.25, -6.9 - k * 0.19], [x + 0.25, -7.0 - k * 0.19], [x, -7.1 - k * 0.19]], 0.12, M.hull); top([[6.02, -6.95], [6.32, -6.95], [6.32, -7.8], [6.02, -7.8]], 0.14, M.steel);
    top([[7.6, -6.05], [8.7, -6.3], [8.7, -6.42], [7.6, -6.42]], 0.05, M.trim);
    // Capsule intake in the leading edge.
    { const g = group('', 7.35 * s, 0.38, -4.35), k = hullKit(THREE, g, M), c = crusader(THREE, k, M); g.rotation.set(0, s * 0.4, 0); const a = [-0.8, 0.17 * s], b = [0.8, -0.17 * s]; c.capsule(a, b, [[-0.9, 0.34], [0.05, 0.38], [0.16, 0.34]], M.dark); c.intake(a, b, 0.34, 0.165, { parent: g }); }
    bar([9.75 * s, 0.25, -5.72], [10.05 * s, 0.08, -5.86], 0.16, 0.1, M.hot); box(0.12, 0.1, 0.3, 10.08 * s, 0.0, -6.2, s > 0 ? M.navRed : M.navGreen);
    for (let k = 0; k < 5; k++) bar([(3.95 + k * 0.16) * s, 0.95 - k * 0.05, -3.02], [(4.1 + k * 0.16) * s, 0.55 - k * 0.04, -3.1], 0.07, 0.12, M.dark);
    // Moving tip.
    const T = group(`Tip_${side(s)}`, 7.75 * s, 0.25, 0), t = hullKit(THREE, T, M), P = [[0.02, -6.62, 0.52, -0.12], [1.9, -6.62, 0.12, -0.38], [2.35, -7.0, -0.08, -0.4]], Z = [[-8.0, -9.7], [-9.95, -9.95], [-10.1, -10.1]]; moving.push(T.name);
    t.skin([[0.0, -6.6, 0.5, -0.1, -9.6], [1.9, -6.6, 0.13, -0.4, -10.0], [2.3, -6.75, -0.05, -0.42, -10.1]].map(([x, z0, y1, y0, z1]) => { const r = [[z0, y1 - 0.06], [z0 - 0.08, y1], [z1 + 0.1, y1], [z1, y1 - 0.1], [z1, y0 + 0.12], [z1 + 0.3, y0], [z0, y0]].map(([z, y]) => [x * s, y, z]); return [...r, r[0]]; }), M.hull, { crease: 20 }); void P; void Z;
    t.slab([[-6.9, -0.05], [-9.4, -0.05], [-9.5, -0.3], [-6.8, -0.3]], 2.12 * s, 2.4 * s, M.dark, { bevel: 0.04 }); for (let k = 0; k < 3; k++) t.box(0.05, 0.12, 0.7, 2.42 * s, -0.17, -7.3 - k * 0.8, M.steel, { bevel: 0.02 }); t.box(0.18, 0.4, 2.7, -0.04 * s, 0.15, -8.1, M.dark, { bevel: 0.04 }); for (const z of [-7.2, -8.0, -8.8]) t.box(0.3, 0.1, 0.16, -0.1 * s, 0.05, z, M.steel);
    t.raise([[0.4, 0.44, -7.0], [1.7, 0.18, -7.0], [1.7, 0.18, -9.6], [0.4, 0.44, -9.2]].map(([x, y, z]) => [x * s, y, z]), [0, 1, 0], 0.012, M.hull); t.raise([[0.3, -0.16, -7.0], [1.8, -0.37, -7.0], [1.8, -0.37, -9.5], [0.3, -0.16, -9.0]].map(([x, y, z]) => [x * s, y, z]), [0, -1, 0], 0.03, M.dark);
    for (let k = 0; k < 3; k++) box(0.9, 0.05, 0.12, 7.85 * s, -0.55, -9.0 - k * 0.0 - 0.3 * k, M.steel);

    // Fins.
    const F = [[-4.55, 0], [-5.6, 0.32], [-6.35, 1.18], [-7.6, 1.18], [-7.85, 0]].map(([z, h]) => [(1.92 - h * 0.92) * s, 1.62 + h * 0.86, z]); blade(F, 0.09, M.dark, 1);
    const f = (l) => l.map(([z, h]) => [(1.92 - h * 0.92) * s, 1.62 + h * 0.86, z]), o = [s, 0.9, 0], i = [-s, -0.9, 0]; for (const d of [o, i]) { raise(f([[-4.7, 0.04], [-5.65, 0.32], [-6.4, 1.15], [-6.62, 1.15], [-6.0, 0.35], [-5.4, 0.04]]), d, 0.06, M.trim, { base: 0 }); raise(f([[-6.12, 0.1], [-6.72, 1.1], [-7.52, 1.1], [-7.7, 0.1]]), d, 0.06, d === o ? M.hull : M.dark, { base: 0 }); } bar(...f([[-7.62, 1.1], [-7.84, 0.1]]), 0.06, 0.06, M.hot);
    top([[1.6, -8.0], [2.3, -8.0], [2.3, -8.4], [1.6, -8.4]], 0.05, M.shade);
  });

  // MARK: Aft: louvred apron, capsule engines, centre column
  both((s) => {
    const apron = body(M.dark, [[-8.3, [0.9, 1.35], [3.2, 1.3], [5.1, 0.85], [5.2, 0.4], [0.9, 0.5]], [-9.3, [0.9, 1.25], [3.4, 1.15], [4.8, 0.75], [4.9, 0.4], [0.9, 0.5]], [-9.9, [0.9, 1.1], [3.4, 0.95], [4.6, 0.6], [4.6, 0.42], [0.9, 0.5]]], { s }); for (let k = 0; k < 6; k++) stripe(apron, 0, [[-8.4 - k * 0.2, 0.1], [-8.75 - k * 0.2, 0.55], [-8.5 - k * 0.2, 0.95]], 0.07, M.shade, { s, h: 0.03 });
    const a = [1.88 * s, 0.1], b = [4.18 * s, -0.3]; C.capsule(a, b, [[-8.3, 0.66], [-9.3, 0.7], [-10.8, 0.69], [-11.3, 0.64], [-11.45, 0.62]], M.dark); C.nozzles(a, b, 0.62, -11.46, 3); for (const z of [-10.2, -10.32, -10.44, -10.56, -10.68]) C.capsule(a, b, [[z + 0.03, 0.72], [z - 0.03, 0.72]], M.shade); C.capsule(a, b, [[-9.95, 0.73], [-10.05, 0.73]], M.steel, { caps: [false, false] });
    // Lower aft blocks.
    body(M.dark, [[-8.3, [2.7, -0.6], [5.6, -0.6], [5.6, -1.95], [2.7, -1.95]], [-9.9, [2.7, -0.8], [5.2, -0.8], [5.2, -1.6], [2.7, -1.7]]], { s }); box(0.14, 0.14, 0.05, 3.8 * s, -1.4, -9.95, M.steel);
    const ap = body(M.shade, [[-8.0, [0.6, -0.7], [2.7, -0.9], [2.7, -2.2], [0.6, -2.55]], [-9.8, [0.6, -1.1], [2.7, -1.2], [2.7, -1.8], [0.6, -2.3]]], { s }); for (let k = 0; k < 5; k++) box(2.0, 0.05, 0.08, 1.6 * s, -1.25 - k * 0.17, -9.84, M.black, { turn: [0, 0, 0.18 * s] }); void ap;
    // Leg housings.
    box(1.15, 1.9, 1.5, 6.2 * s, -0.55, -8.9, M.dark, { bevel: 0.08 }); for (const e of [-0.62, 0.62]) box(0.12, 2.2, 2.0, (6.2 + e) * s, -0.6, -8.9, M.shade, { bevel: 0.05 }); box(0.6, 0.7, 0.1, 6.2 * s, -0.75, -9.68, M.steel, { bevel: 0.03 }); for (let k = 0; k < 4; k++) box(0.5, 0.05, 0.06, 6.2 * s, -0.55 - k * 0.13, -9.74, M.dark); box(0.7, 0.1, 0.12, 6.2 * s, 0.42, -9.6, M.trim); for (const e of [-0.45, 0.45]) box(0.14, 0.3, 0.1, (6.2 + e) * s, -1.5, -9.68, M.trim);
  });
  prism([[-0.34, 1.75], [-0.2, 1.88], [0.2, 1.88], [0.34, 1.75], [0.34, -2.45], [0.2, -2.6], [-0.2, -2.6], [-0.34, -2.45]], -9.9, -8.4, M.dark, { bevel: 0.05 }); box(0.42, 1.2, 0.1, 0, -0.2, -9.95, M.steel, { bevel: 0.03 }); for (const y of [0.75, -1.35]) for (const x of [-0.16, -0.08, 0, 0.08, 0.16]) box(0.045, 0.7, 0.1, x, y, -9.97, M.steel); for (const y of [1.15, 0.28, -0.98, -1.9]) box(0.5, 0.07, 0.1, 0, y, -9.96, M.trim); both((s) => { for (const y of [1.6, -2.35]) lathe([[0.16, 0.3], [0.17, 0], [0.1, 0], [0.09, 0.1], [0, 0.1]], 0.78 * s, y, -9.6, M.steel, 'z', { segments: 16 }).rotation.x = -Math.PI / 2; box(0.2, 2.6, 0.8, 0.55 * s, 0, -9.3, M.dark, { bevel: 0.05 }); bar([0.6 * s, 0.4, -9.6], [1.5 * s, 0.1, -9.6], 0.3, 0.1, M.hull); bar([0.6 * s, -0.9, -9.6], [1.6 * s, -0.5, -9.6], 0.25, 0.1, M.hull); });

  // MARK: Belly keel
  const keel = body(M.shade, [[4.0, [0.9, -1.95], [0.5, -2.05]], [2.4, [2.3, -1.95], [1.1, -2.42]], [-0.5, [2.4, -1.95], [1.3, -2.58]], [-3.5, [2.9, -1.95], [1.8, -2.6]], [-8.2, [3.0, -1.95], [1.9, -2.58]]], { sym: true });
  plates(keel, 0, 2, -8, { s: 1, rows: [0.1, 0.9], step: 1.4, chance: 1, material: M.dark }); plates(keel, 0, 2, -8, { s: -1, rows: [0.1, 0.9], step: 1.4, chance: 1, material: M.dark });
  raise([[-0.7, 2.6], [0.7, 2.6], [0.6, -1.2], [-0.6, -1.2]].map(([x, z]) => [x, z > 0 ? -2.42 : -2.59, z]), [0, -1, 0], 0.05, M.dark); box(0.9, 0.06, 0.25, 0, -2.62, -1.55, M.trim); raise([[-0.4, -2.6, -2.4], [0.4, -2.6, -2.4], [1.45, -2.6, -4.6], [1.45, -2.6, -8], [-1.45, -2.6, -8], [-1.45, -2.6, -4.6]], [0, -1, 0], 0.03, M.black); both((s) => { bar([0.3 * s, -2.63, -2.35], [1.5 * s, -2.63, -4.7], 0.1, 0.05, M.trim); for (const x of [0.35, 0.9]) cylinder(0.12, 2.6, x * s, -2.62, -6.4, M.steel, 'z', { segments: 14 }); box(0.12, 0.1, 1.6, 0.62 * s, -2.64, -5.6, M.hot); }); box(0.5, 0.2, 2.2, 0, -2.62, -7.4, M.dark, { bevel: 0.06 });

  // MARK: Port entry: door panel falling outward, folding stairs
  const GROUND = -3.5, phi = -0.279;
  patch(main, 2, [[2.62, 0.35], [2.4, 0.18], [0.9, 0.1], [0.62, 0.2], [0.42, 0.94], [2.85, 0.94]], 0.012, M.black, { s: 1 }); patch(main, 2, [[2.3, 0.3], [1.0, 0.24], [0.8, 0.84], [2.5, 0.84]], 0.02, M.shade, { s: 1 }); patch(main, 2, [[2.2, 0.36], [1.1, 0.3], [1.08, 0.36], [2.22, 0.42]], 0.03, M.lamp, { s: 1 });
  { const h0 = main.at(2, 0.42, 0.94, 1), h1 = main.at(2, 2.85, 0.94, 1), D = group('Door', ...h0), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(h1[0] - h0[0], h1[1] - h0[1], h1[2] - h0[2]).normalize()); D.quaternion.copy(q); const inv = q.clone().invert(), L = (z, u, d) => { const p = main.at(2, z, u, 1), v = new THREE.Vector3(p[0] - h0[0] + 0.45 * d, p[1] - h0[1] + 0.9 * d, p[2] - h0[2]).applyQuaternion(inv); return [v.x, v.y, v.z]; }, k = hullKit(THREE, D, M), o = new THREE.Vector3(0.45, 0.9, 0).applyQuaternion(inv).toArray(), l = [[2.62, 0.35], [2.4, 0.18], [0.9, 0.1], [0.62, 0.2], [0.42, 0.94], [2.85, 0.94]];
    k.raise(l.map(([z, u]) => L(z, u, 0.05)), o, 0.03, M.hull, { base: 0.01 }); k.raise(l.map(([z, u]) => L(z, u, 0.045)), o.map((v) => -v), 0.02, M.dark, { base: 0 }); for (const u of [0.8, 0.87]) k.box(0.05, 0.05, 0.2, ...L(0.7, u, 0.08), M.steel);
    const S = group('Stairs', 4.98, -1.02, 0.45), t = hullKit(THREE, S, M); S.rotation.y = phi; for (const x of [-0.95, -0.05]) t.box(0.09, 0.16, 3.5, x, 0, 1.75, M.dark, { bevel: 0.02 }); t.box(0.1, 0.05, 3.3, 0.0, 0.1, 1.75, M.trim); for (let n = 0; n < 7; n++) { t.box(0.8, 0.05, 0.3, -0.5, 0.06, 0.35 + n * 0.5, M.shade, { turn: [-0.72, 0, 0] }); t.box(0.3, 0.02, 0.04, -0.5, 0.0, 0.52 + n * 0.5, M.lamp); } }

  // MARK: Landing gear
  C.leg('Gear_F', 0, -1.85, 0.6, GROUND, 0.62); C.leg('Gear_R', 6.2, -1.15, -7.2, GROUND, 0.75); C.leg('Gear_L', -6.2, -1.15, -7.2, GROUND, 0.75); moving.push('Gear_F', 'Gear_R', 'Gear_L');

  return bake(THREE, root, { moving, share: { Gear_L: 'Gear_R' }, noShadow: ['Glass', 'Lamp', 'Hot', 'Cyan', 'Screen', 'Display', 'NavRed', 'NavGreen'], maxEdge: 1.6, uv: (material, p, n) => boxMap(p, n) });
}
