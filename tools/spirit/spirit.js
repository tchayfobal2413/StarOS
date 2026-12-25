// Original Crusader Spirit, modelled by hand from the published plans (above, below, side, front, rear) and
// public views. No game asset is used; the maker's emblem and lettering are left out.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 47.5 × 45 × 8.5 m in flight.
// Two versions on one hull: A1 (dark, bomb bay hump on the back, nose and dorsal guns) and C1 (white, plain
// back, tractor beam on top). Named nodes for the app: "Ramp" (rear door, hinged at its forward lower edge),
// "Gear_*" (stored folded, +90° about X), "Flap_R/L" (wing thrusters that swing up on the ground).
// "EngineGlow" lights up with engine power.

import { bake } from '../asgard/detail.js';
import { crusader } from '../asgard/crusader.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

function build(THREE, cargo) {
  const M = hullPaint(THREE, cargo ? { hull: 0xd4d5d6, shade: 0x4c4f52, dark: 0x2a2c2f, trim: 0x6e1a1c } : { hull: 0x505357, shade: 0x3c3f42, dark: 0x232528, trim: 0x9a9da0 });
  M.glass.color.setHex(0x2c2014); M.glass.opacity = 0.5;
  M.hot = new THREE.MeshStandardMaterial({ name: 'Hot', color: 0xd04030, emissive: 0xff4028, emissiveIntensity: 0.9 });
  M.cyan = new THREE.MeshStandardMaterial({ name: 'Cyan', color: 0x40d8d0, emissive: 0x30d0d0, emissiveIntensity: 1 });
  M.pale = new THREE.MeshStandardMaterial({ name: 'Pale', color: 0xc8cacc, metalness: 0.2, roughness: 0.5 });
  const root = new THREE.Group();
  root.name = cargo ? 'CrusaderSpiritC1' : 'CrusaderSpiritA1';
  const K = hullKit(THREE, root, M), C = crusader(THREE, K, M);
  const { body, patch, rect, stripe, plates, raise, blade, box, bar, both, side, mix, slab, prism, lathe, cylinder, group } = K;
  const { line, sheet, lay, slot, gun } = C;
  const moving = [];

  // MARK: Fuselage
  const TOP = line([[23.5, 0.32], [20.1, 1.35], [18, 1.9], [14, 2.45], [10, 2.8], [5, 3.15], [0, 3.4], [-5, 3.5], [-10, 3.5]]);
  // Upper shell, from behind the canopy to the split tails.
  const upper = body(M.hull, [[20.15, 1.55, 2.5, 1.0], [18, 1.75, 2.72, 1.05], [14, 1.95, 3.0, 1.2], [8, 2.1, 3.25, 1.35], [2, 2.25, 3.7, 1.4], [-4, 2.35, 4.2, 1.4], [-10.6, 2.35, 4.35, 1.5]].map(([z, a, b, y]) => [z, [a, TOP(z)], [b - 0.35, (TOP(z) + y) / 2 + 0.1], [b, y + 0.12], [b - 0.05, y]]), { sym: true, crease: 26 });
  const lower = body(M.shade, [
    [23.5, [1.95, 0.25], [2.0, 0.1], [1.7, -0.62], [0.9, -0.7]], [20.2, [2.55, 0.98], [3.0, 0.2], [2.5, -1.2], [1.5, -1.6]], [18, [2.8, 1.05], [3.55, 0.3], [3.0, -1.6], [1.7, -2.15]], [14, [3.1, 1.2], [4.55, 0.25], [3.7, -1.7], [1.9, -2.75]], [8, [3.35, 1.35], [5.45, 0.25], [4.4, -1.6], [2.1, -3.15]],
    [4, [3.6, 1.38], [6.1, 0.2], [4.6, -1.7], [2.2, -3.4]], [-1, [3.95, 1.4], [6.0, 0.1], [4.5, -2.4], [2.4, -3.45]], [-8.5, [4.35, 1.45], [5.4, 0.2], [4.6, -2.6], [3.2, -3.5]],
  ], { sym: true, crease: 26 });
  for (const s of [1, -1]) {
    plates(upper, 0, 19.5, -10, { s, rows: [0.08, 0.92], step: 3.2, chance: 0.8 }); plates(upper, 1, 19, -10, { s, rows: [0.05, 0.95], step: 2.6, chance: 0.6 }); plates(lower, 0, 22, -4, { s, rows: [0.1, 0.9], step: 2.2, chance: 0.7, material: M.shade }); plates(lower, 1, 22, -8, { s, rows: [0.05, 0.95], step: 2.4, chance: 0.7, material: M.shade }); plates(lower, 2, 22, -8, { s, rows: [0.1, 0.9], step: 2.4, chance: 0.7, material: M.dark });
    // Waist band: dark stripe that widens where the name stands (plain plate here).
    stripe(lower, 0, [[22.5, 0.04], [14.2, 0.06], [-8.4, 0.06]], 0.16, M.trim, { s, h: 0.04 }); patch(lower, 0, [[15.5, 0.08], [8.2, 0.08], [7.6, 0.08], [0.2, 0.08], [-0.4, 0.4], [6.8, 0.36], [7.6, 0.22], [15.5, 0.18]], 0.03, cargo ? M.trim : M.black, { s }); for (let k = 0; k < 6; k++) patch(lower, 0, rect(5.9 - k * 0.55, 5.55 - k * 0.55, 0.16, 0.31), 0.045, M.pale, { s });
    patch(lower, 0, [[-0.6, 0.06], [-2.8, 0.06], [-2.8, 0.42], [-1.0, 0.42]], 0.05, M.dark, { s }); for (let k = 0; k < 8; k++) { const p = lower.at(0, -1.25 - (k % 4) * 0.38, 0.17 + (k > 3 ? 0.14 : 0), s); cylinder(0.14, 0.12, ...p, M.black, 'x', { segments: 12 }); lathe([[0.14, -0.07], [0.18, 0], [0.14, 0.07]], ...p, M.steel, 'x', { segments: 14 }); }
    // Nose flank: vent, slots, sensors.
    patch(lower, 1, [[19.2, 0.12], [17.6, 0.12], [17.0, 0.35], [19.0, 0.35]], 0.04, M.dark, { s }); for (const u of [0.18, 0.28]) stripe(lower, 1, [[19, u], [17.4, u]], 0.08, M.black, { s, h: 0.07 }); patch(lower, 0, [[15.6, 0.62], [13.6, 0.55], [13.6, 0.92]], 0.05, M.steel, { s }); for (let k = 0; k < 4; k++) stripe(lower, 0, [[15.2 - k * 0.42, 0.66], [15.0 - k * 0.42, 0.86]], 0.06, M.black, { s, h: 0.08 }); stripe(lower, 0, [[13.6, 0.5], [12.4, 0.5]], 0.1, M.hot, { s, h: 0.06 });
    for (const [z0, z1, i, u0, u1] of [[11.3, 9.1, 0, 0.72, 0.98], [10.6, 8.4, 0, 0.28, 0.5], [13.8, 9.0, 1, 0.18, 0.46]]) { patch(lower, i, [[z0, (u0 + u1) / 2], [z0 - 0.35, u0], [z1 + 0.35, u0], [z1, (u0 + u1) / 2], [z1 + 0.35, u1], [z0 - 0.35, u1]], 0.07, M.dark, { s }); const m = (u1 - u0) * 0.28, n = i ? 3 : 1, w = (z0 - z1 - 1) / n; for (let k = 0; k < n; k++) { patch(lower, i, rect(z0 - 0.5 - k * w, z0 - 0.4 - (k + 1) * w + 0.12, u0 + m, u1 - m), 0.14, M.steel, { s }); patch(lower, i, rect(z0 - 0.65 - k * w, z0 - 0.5 - (k + 1) * w + 0.3, u0 + m * 1.5, u1 - m * 1.5), 0.17, M.black, { s }); } }
  }
  // Canopy: one long glass lying in the slope, over the cockpit.
  { const y = line([[23.4, 0.3], [20.1, 1.32]]), g = [[-1.72, 23.25], [1.72, 23.25], [1.92, 20.2], [-1.92, 20.2]]; raise(g.map(([x, z]) => [x, y(z) - 0.02, z]), [0, 1, 0.3], 0.04, M.black); raise([[-1.2, 22.9], [1.2, 22.9], [0.75, 21.4], [-0.75, 21.4]].map(([x, z]) => [x, y(z) + 0.02, z]), [0, 1, 0.3], 0.05, M.seat); for (const x of [-0.6, 0.6]) { box(0.7, 0.06, 0.3, x, y(21.5) + 0.06, 21.5, M.screen, { turn: [0.3, 0, 0] }); box(0.62, 0.12, 0.6, x * 1.15, y(20.75) + 0.05, 20.75, M.seat, { turn: [0.3, 0, 0], bevel: 0.06 }); } raise(g.map(([x, z]) => [x, y(z) + 0.14, z]), [0, 1, 0.3], 0.04, M.glass, { bevel: 0 }); both((s) => { bar([1.75 * s, y(23.25) + 0.08, 23.3], [2.0 * s, y(20.1) + 0.12, 20.1], 0.14, 0.18, M.dark); const p = [[1.98, 0.62, 21.8], [2.42, 1.15, 20.1], [2.68, 1.3, 17.9], [2.5, 1.62, 18.2], [2.1, 1.42, 20.0]].map(([a, b, c]) => [a * s, b + 0.05, c]); raise(p, [s * 0.7, 0.8, 0.1], 0.05, M.black); }); }
  box(3.7, 0.08, 0.1, 0, 0.12, 23.55, M.cyan); box(3.3, 0.35, 0.12, 0, -0.32, 23.5, M.dark, { bevel: 0.03 }); for (const x of [-1.4, 1.4]) box(0.6, 0.2, 0.14, x, -0.3, 23.53, M.lamp);
  // Collar, spine details.
  const deck = (x0, x1, z0, z1, h, m) => sheet([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], (x, z) => TOP(z) + h, (x, z) => TOP(z) - 0.06, m, { folds: [18, 14, 10, 5, 0, -5] });
  for (const s of [1, -1]) for (const i of [0, 1]) stripe(upper, i, [[13.7, 0], [13.7, 1]], 0.14, M.dark, { s, h: 0.05 });
  deck(-0.75, 0.75, 14.3, 12.8, 0.09, M.dark); deck(-0.58, 0.58, 14.1, 13.0, 0.13, M.steel); deck(-0.8, 0.8, 12.7, cargo ? -5 : 5.6, 0.04, cargo ? M.dark : M.hull); for (const z of [19.4]) for (const x of [-1.2, 1.2]) box(0.12, 0.05, 0.12, x, TOP(z) + 0.02, z, M.amber);
  if (!cargo) { // Bomb bay hump with its round lid.
    const h = (z) => TOP(z) + line([[5.6, 0.1], [2, 0.42], [-3.4, 0.5], [-5.6, 0.18]])(z); sheet([[-2.0, 5.5], [2.0, 5.5], [2.9, 0.6], [3.05, -3.2], [2.3, -4.3], [0.8, -5.5], [-0.8, -5.5], [-2.3, -4.3], [-3.05, -3.2], [-2.9, 0.6]], (x, z) => h(z), (x, z) => TOP(z) - 0.75, M.hull, { folds: [2, 0, -3.4, -5], rim: M.dark }); for (const e of [-1.35, 1.35]) box(0.5, 0.25, 0.5, e, TOP(5.6) + 0.12, 5.7, M.dark, { bevel: 0.05 });
    { const y = h(-2) - 0.02; cylinder(2.05, 0.16, 0, y + 0.03, -2, M.dark, 'y', { segments: 48 }); for (const [r, w, m] of [[1.92, 0.05, M.pale], [1.4, 0.04, M.steel], [0.9, 0.05, M.pale]]) lathe([[r - w, 0], [r - w, 0.05], [r + w, 0.05], [r + w, 0]], 0, y + 0.1, -2, m, 'y', { segments: 48 }); cylinder(1.25, 0.12, 0, y + 0.08, -2, M.shade, 'y', { segments: 40 }); box(0.36, 0.04, 0.6, 0.25, y + 0.16, -2, M.pale); box(0.2, 0.04, 0.6, -0.35, y + 0.16, -2, M.hot); }
  } else for (const z of [8, 2, -3]) for (const s of [1, -1]) box(0.1, 0.05, 0.9, 1.6 * s, TOP(z) + 0.02, z, M.dark);

  // MARK: Tails and the machinery between them
  both((s) => {
    const t = body(M.hull, [[-10.4, [1.45, 3.5], [2.35, 3.5], [4.0, 2.5], [4.35, 1.62], [4.3, 1.5], [1.45, 1.5]], [-18, [1.5, 3.5], [2.2, 3.5], [3.6, 2.65], [3.85, 1.95], [3.8, 1.82], [1.5, 1.7]], [-20.4, [1.55, 3.48], [2.1, 3.48], [3.4, 2.75], [3.65, 2.15], [3.6, 2.0], [1.55, 2.0]]], { s }); body(cargo ? M.trim : M.pale, [[-20.55, [1.55, 3.48], [2.1, 3.48], [3.4, 2.75], [3.65, 2.17], [3.6, 2.02], [1.55, 2.02]], [-22.3, [1.4, 3.46], [2.0, 3.46], [3.3, 2.8], [3.55, 2.4], [3.45, 2.25], [1.4, 2.3]], [-23.5, [0.95, 3.44], [1.95, 3.44], [3.2, 2.85], [3.4, 2.55], [3.3, 2.42], [0.95, 2.9]]], { s }); prism([[1.5 * s, 3.52], [2.2 * s, 3.52], [3.5 * s, 2.8], [3.7 * s, 2.1], [1.5 * s, 2.0]], -20.6, -20.35, M.dark);
    plates(t, 1, -11, -19.5, { s, rows: [0.06, 0.94], step: 2.6, chance: 0.9 }); stripe(t, 3, [[-10.5, 0.5], [-20.3, 0.5]], 0.16, M.dark, { s, h: 0.04 }); for (const [a, b] of [[[1.0, 3.42], [1.95, 3.42]], [[1.95, 3.42], [3.2, 2.84]], [[3.2, 2.84], [3.38, 2.6]]]) bar([a[0] * s, a[1], -23.5], [b[0] * s, b[1], -23.5], 0.1, 0.1, M.hot); box(1.0, 0.3, 0.08, 1.9 * s, 2.85, -23.42, M.dark); box(0.9, 0.06, 5, 2.4 * s, 1.72, -19, M.shade); box(0.6, 0.06, 1.6, 2.4 * s, 1.72, -18.3, M.hot);
    for (let k = 0; k < 4; k++) { box(0.5, 0.45, 0.5, 1.15 * s, 3.35, -12.2 - k * 0.85, M.steel, { bevel: 0.06 }); cylinder(0.13, 0.6, 1.15 * s, 3.62, -12.2 - k * 0.85, M.dark, 'z', { segments: 12 }); } bar([0.75 * s, 3.4, -11.5], [0.6 * s, 3.0, -19.3], 0.12, 0.2, M.steel); box(0.35, 0.08, 0.14, 1.1 * s, 3.62, -11.2, M.hot);
  });
  box(3.1, 1.9, 7.2, 0, 2.3, -13.6, M.dark, { bevel: 0.1 }); slab([[-11.2, 3.3], [-12, 3.7], [-18, 3.45], [-19.7, 3.0], [-19.7, 2.3], [-11.2, 2.3]], -0.42, 0.42, M.shade, { bevel: 0.08 }); for (let k = 0; k < 18; k++) both((s) => box(0.1, 0.04, 0.16, 0.36 * s, 3.72 - k * 0.013, -12.3 - k * 0.3, k % 2 ? M.pale : M.black));
  box(2.2, 0.25, 4.4, 0, 3.58, -8.5, M.dark, { bevel: 0.08 }); box(1.4, 0.12, 1.5, 0, 3.75, -7.6, M.steel, { bevel: 0.03 }); both((s) => { for (let k = 0; k < 4; k++) cylinder(0.13, 0.5, 0.95 * s, 3.76, -7.0 - k * 0.32, M.steel, 'x', { segments: 12 }); });
  if (cargo) { cylinder(0.4, 0.5, 0, 3.95, -9.9, M.dark, 'y', { segments: 20 }); box(0.7, 0.55, 0.9, 0, 4.25, -9.9, M.pale, { bevel: 0.1 }); cylinder(0.2, 0.3, 0, 4.25, -9.4, M.black, 'z', { segments: 18 }); } else gun(0, 4.3, -9.8, 1.25);
  // Nose turret.
  gun(0, -2.0, 20.4, 1.45, -1); box(1.4, 0.5, 1.8, 0, -1.55, 19.6, M.dark, { bevel: 0.1 }); both((s) => box(0.8, 0.35, 2.2, 1.3 * s, -1.75, 19.4, M.shade, { bevel: 0.08 }));

  // MARK: Belly
  const louvre = (x, y, z, l = 5) => { prism([[x - 0.95, y + 0.1], [x + 0.95, y + 0.1], [x + 0.7, y - 0.1], [x - 0.7, y - 0.1]], z - l / 2, z + l / 2, M.dark, { bevel: 0.03 }); for (let k = 0; k < 5; k++) box(0.13, 0.08, l * 0.7, x - 0.46 + k * 0.23, y - 0.1, z, k % 2 ? M.black : M.shade); for (let k = 0; k < 5; k++) box(0.13, 0.1, 0.5, x - 0.46 + k * 0.23, y - 0.1, z + l * 0.42, M.steel); };
  louvre(0, -3.02, 10.2); both((s) => { box(1.3, 0.1, 10, 2.2 * s, -3.48, -2.2, M.dark, { bevel: 0.03 }); box(0.12, 0.14, 8.8, 2.2 * s, -3.5, -2.2, M.steel); slot(3.9 * s, -3.15, -11, 0.7, 2.6); }); prism([[-1.1, -3.4], [1.1, -3.4], [0.7, -3.85], [-0.7, -3.85]], -13, -6.5, M.shade, { bevel: 0.05 }); box(0.7, 0.2, 1.8, 0, -3.88, -10, M.steel, { bevel: 0.05 }); both((s) => box(0.7, 0.3, 1.4, 0.55 * s, -3.4, 4.2, M.steel, { bevel: 0.05 }));

  // MARK: Hold and rear door
  box(8.6, 2.3, 8.9, 0, 0.45, -12.9, M.shade, { bevel: 0.12 }); both((s) => { box(1.5, 2.9, 8.7, 3.85 * s, -2.1, -12.95, M.shade, { bevel: 0.12 }); slot(4.72 * s, 0.6, -15.4, 0.7, 1.9, [0, 0, -1.4 * s]); bar([3.05 * s, 1.3, -17.4], [3.4 * s, 0.4, -17.4], 0.2, 0.1, M.pale); bar([3.4 * s, 0.4, -17.4], [3.4 * s, -1.2, -17.4], 0.2, 0.1, M.pale); bar([1.0 * s, 1.55, -17.38], [3.05 * s, 1.3, -17.4], 0.16, 0.1, M.pale); });
  box(6.4, 0.25, 4.9, 0, -3.42, -10.8, M.shade, { bevel: 0.05 }); box(6.1, 2.8, 0.2, 0, -2.0, -8.5, M.steel); box(2.6, 2.3, 0.1, 0, -2.1, -8.65, M.shade, { bevel: 0.03 }); for (const x of [-2.6, 2.6]) for (let k = 0; k < 3; k++) box(0.12, 0.08, 1.8, x, -0.78, -10 - k * 2.4, M.lamp); for (let k = 0; k < 5; k++) both((s) => box(0.14, 2.5, 0.2, 3.05 * s, -2.05, -9.6 - k * 1.6, M.dark)); box(5.2, 0.7, 0.1, 0, 0.25, -17.4, M.steel, { bevel: 0.04 }); box(2.3, 0.35, 0.14, 0, 0.1, -17.45, M.dark, { bevel: 0.04 });
  { const R = group('Ramp', 0, -3.42, -13.2), k = hullKit(THREE, R, M); moving.push('Ramp'); k.slab([[0, -0.12], [0, 0.12], [-4.15, 2.72], [-4.25, 2.55]], -3.0, 3.0, M.shade, { bevel: 0.04 }); k.box(5.7, 0.08, 0.12, 0, -0.08, -0.12, M.cyan); for (const x of [-1.5, 0, 1.5]) k.bar([x, 0.1, -0.9], [x, 2.2, -4.15], 1.2, 0.04, M.dark); for (let n = 0; n < 9; n++) k.box(5.6, 0.05, 0.07, 0, 0.36 + n * 0.26, -0.45 - n * 0.415, M.steel); for (const x of [-2.6, 2.6]) k.box(0.2, 0.2, 0.3, x, 2.5, -4.1, M.amber); }

  // MARK: Wings
  both((s) => {
    // Shoulder between body and engine, with gun bay and raised vane.
    const sh = line([[3.8, 1.35], [4.6, 1.12], [6.2, 0.78], [9.6, -0.32]]), shoulder = [[3.95, 6], [5.7, 6.1], [6.4, 4], [8.6, -3.2], [9.5, -5], [9.5, -9.3], [8.2, -11.4], [6.4, -14.1], [4.2, -14.1]];
    sheet(shoulder, (x) => sh(x), (x) => sh(x) - 0.35, M.hull, { s, cuts: [4.6, 6.2], rim: M.dark, under: M.dark }); lay([[4.75, 3.6], [5.7, 1.6], [6.75, 0.5], [6.85, -2.9], [5.2, -2.9]], (x) => sh(x), 0.04, M.black, { s, cuts: [6.2] }); for (let k = 0; k < 7; k++) lay([[5.0, 2.0 - k * 0.7], [6.7, 0.2 - k * 0.45], [6.7, 0.1 - k * 0.45], [5.0, 1.85 - k * 0.7]].map(([x, z]) => [x, Math.max(z, -2.85)]), (x) => sh(x), 0.08, M.shade, { s, cuts: [6.2] });
    { const y = sh(5.95) + 0.5; box(0.45, 0.45, 1.9, 5.95 * s, y, -1.6, M.pale, { bevel: 0.08 }); cylinder(0.09, 2.4, 5.95 * s, y, 0.5, M.steel, 'z', { segments: 12 }); box(0.2, 0.2, 1.1, 5.95 * s, y + 0.05, 0.0, M.pale, { bevel: 0.03 }); cylinder(0.35, 0.5, 5.95 * s, y - 0.4, -1.8, M.dark, 'y', { segments: 16 }); }
    lay([[6.2, -3.1], [8.8, -5.6], [8.8, -6.4], [6.2, -4.1]], (x) => sh(x), 0.16, M.dark, { s }); lay([[6.1, -4.3], [8.7, -6.5], [8.6, -9.0], [6.1, -8.9]], (x) => sh(x), 0.09, M.hull, { s, cuts: [6.2] }); lay([[4.95, -2.6], [5.35, -2.6], [5.3, -6.4], [4.95, -6.4]], (x) => sh(x), 0.08, M.dark, { s }); for (let k = 0; k < 7; k++) lay([[6.6 + k * 0.28, -4.9 - k * 0.24], [6.72 + k * 0.28, -5.0 - k * 0.24], [6.72 + k * 0.28, -5.5 - k * 0.24], [6.6 + k * 0.28, -5.4 - k * 0.24]], (x) => sh(x), 0.13, M.black, { s }); if (cargo) lay([[4.0, 5.9], [5.6, 6], [6.3, 3.9], [8.5, -3.2], [8.2, -3.2], [6.0, 3.6], [5.4, 5.7], [4.0, 5.6]], (x) => sh(x), 0.03, M.dark, { s, cuts: [4.6, 6.2] });
    // Lower wing.
    const ly = line([[3.5, -2.75], [7.7, -2.9], [11.8, -3.55], [18.6, -3.45]]), low = [[3.6, -0.2], [4.2, 0.6], [7.0, 6.9], [7.7, 7.35], [8.5, 6.6], [18.3, -2.9], [18.6, -3.4], [18.6, -8.6], [18.0, -9.1], [7.5, -9.1], [4.2, -7.6]];
    sheet(low, (x) => ly(x), (x) => ly(x) - 0.42, M.shade, { s, cuts: [7.7, 11.8], rim: M.dark }); lay([[7.7, 7.35], [8.5, 6.6], [18.3, -2.9], [18.6, -3.4], [17.0, -3.4], [8.2, 4.9], [7.0, 5.3], [4.6, 0.4], [4.2, 0.6], [7.0, 6.9]], (x) => ly(x) - 0.42, 0.05, M.dark, { s, up: -1, cuts: [7.7, 11.8] }); lay([[18.6, -3.4], [18.6, -8.6], [18.45, -8.6], [18.45, -3.4]], (x) => ly(x), 0.04, M.trim, { s }); sheet([[12.6, -13.1], [18.3, -13.1], [18.3, -16.3], [12.6, -17.2]], (x) => ly(x) + 0.05, (x) => ly(x) - 0.38, M.shade, { s, rim: M.dark });
    cylinder(0.09, 3.6, 7.7 * s, -3.05, 9.0, M.steel, 'z', { segments: 12 }); cylinder(0.14, 1.5, 7.7 * s, -3.05, 7.6, M.dark, 'z', { segments: 12 }); bar([7.7 * s, ly(7.7) - 0.44, 6.6], [7.7 * s, ly(7.7) - 0.44, -9], 0.12, 0.06, M.steel); lay([[7.1, 0.9], [7.6, 1.7], [7.6, -3.2], [6.9, -4.0], [6.7, -0.3]], (x) => ly(x) - 0.42, 0.06, M.steel, { s, up: -1 }); louvre(13.9 * s, ly(13.9) - 0.46, -5.2, 4.4); box(2.0, 0.3, 0.6, 13.9 * s, ly(13.9) - 0.32, -8.7, M.pale, { bevel: 0.05 }); { slot(10 * s, ly(10) - 0.45, -7.4, 0.7, 1.7); }
    // Boom across the wing, struts and slanted vanes.
    for (const z of [-9.7, -12.6]) bar([4.6 * s, -2.2, z], [14.6 * s, -2.6, z], 0.5, 0.6, M.shade); box(9.6, 0.5, 2.6, 9.6 * s, -2.55, -11.15, M.dark, { turn: [0, 0, -0.04 * s], bevel: 0.05 }); for (let k = 0; k < 5; k++) cylinder(0.3, 1.5, (6.6 + k * 1.75) * s, -2.75 - k * 0.07, -11.1, M.steel, 'x', { segments: 16 }); for (let k = 0; k < 6; k++) for (const z of [-10.2, -12.1]) bar([(5.8 + k * 1.4) * s, -2.78, z - 0.4], [(6.6 + k * 1.4) * s, -2.85, z + 0.4], 0.12, 0.1, M.pale);
    for (let k = 0; k < 3; k++) for (const [p, q] of [[[2.2, -3.4], [1.0, -2.2]], [[1.0, -2.2], [2.2, -1.1]]]) bar([(12.4 + k * 0.95) * s, p[1], p[0] - k * 1.1 - 1.6], [(12.4 + k * 0.95) * s, q[1], q[0] - k * 1.1 - 1.6], 0.22, 0.6, cargo ? M.steel : M.pale); box(6.6, 1.6, 3.6, 14.8 * s, -2.3, -5.2, M.dark, { bevel: 0.15 }); box(4.6, 1.7, 2.6, 14.6 * s, -2.4, -14.9, M.dark, { bevel: 0.15 }); for (const z of [-6.3, -14.1]) { bar([17.8 * s, -2.6, z], [20.3 * s, -2.0, z], 0.4, 0.4, cargo ? M.amber : M.steel); cylinder(0.35, 0.6, 20.3 * s, -2.0, z, M.dark, 'z', { segments: 18 }); }
    // Upper wing.
    const uy = line([[9.8, -0.5], [11.4, -0.86], [22.5, -2.02]]), front = [[9.8, 3.7], [11.2, 3.15], [14.3, 0.1], [18, -3.4], [22.5, -5.05], [22.5, -6.9], [14.4, -7.1], [14.4, -12.95], [21.5, -13.2], [21.5, -14.8], [13.3, -16.8], [12.3, -17.7], [11.4, -17.7], [11.4, -4.4], [9.95, -0.8]];
    sheet(front, (x) => uy(x), (x) => uy(x) - 0.4 + Math.max(0, x - 11.4) * 0.012, M.hull, { s, cuts: [11.4], rim: M.dark, under: M.shade }); lay([[11.2, 3.15], [14.3, 0.1], [18, -3.4], [22.5, -5.05], [22.5, -5.9], [18.2, -4.2], [14.6, -0.9], [11.4, 2.2]], (x) => uy(x), 0.04, M.dark, { s, cuts: [11.4] }); lay([[21.4, -13.6], [13.2, -15.3], [12.2, -16.4], [11.45, -16.4], [11.45, -16.6], [12.3, -16.6], [13.3, -15.5], [21.4, -13.8]], (x) => uy(x), 0.05, cargo ? M.trim : M.pale, { s }); if (cargo) lay([[21.4, -13.85], [21.4, -14.75], [13.3, -16.7], [12.3, -17.6], [11.5, -17.6], [11.5, -16.7], [12.35, -16.7], [13.35, -15.6]], (x) => uy(x), 0.03, M.dark, { s });

    for (const [x0, z0, x1, z1] of [[11.8, 0.6, 14, -2.4], [11.8, -2.8, 14, -6.6], [11.8, -7, 14.1, -10.4], [11.8, -10.8, 14.1, -14.6], [14.6, -2.2, 17.2, -4.6], [14.6, -5, 18.2, -6.8], [14.8, -13.4, 17.8, -14.6]]) lay([[x0, z0], [x1 - 0.4, z0], [x1, z0 - 0.4], [x1, z1], [x0, z1]], (x) => uy(x), 0.014, M.hull, { s });
    // Inner edge truss and upturned fin.
    for (let k = 0; k < 9; k++) { const z = 3.0 - k * 0.8, x = z > -0.8 ? 9.85 : 9.95 + ((-0.8 - z) / 3.6) * 1.45; bar([x * s, uy(x) - 0.05, z], [(x - 0.15) * s, uy(x) - 0.75, z - (k % 2 ? 0.8 : -0.1)], 0.1, 0.14, M.steel); } blade([[11.45 * s, -0.87, -9.4], [11.45 * s, -0.87, -17.7], [10.4 * s, 0.1, -17.7], [9.5 * s, 1.45, -16.0], [9.5 * s, 1.45, -12.6], [10.6 * s, 0.0, -10.6]], 0.3, M.hull, 1); bar([9.5 * s, 1.5, -12.7], [9.75 * s, 1.15, -11.9], 0.16, 0.1, M.cyan); bar([11.6 * s, -0.83, -9.4], [11.6 * s, -0.83, -4.4], 0.12, 0.1, M.dark);
    box(0.5, 0.2, 0.7, 22.4 * s, -2.12, -5.6, s > 0 ? M.navRed : M.navGreen); box(0.4, 0.16, 0.6, 21.4 * s, -2.0, -14.4, M.hot);

    // Wing thruster that swings up on the ground.
    const F = group(`Flap_${side(s)}`, 14.6 * s, -1.35, 0), f = hullKit(THREE, F, M), g = crusader(THREE, f, M), fy = (x) => uy(x + 14.6) + 1.35, fo = { s, parent: F }; moving.push(F.name);
    g.sheet([[-0.1, -7.2], [6.4, -7.0], [6.4, -12.85], [-0.1, -12.85]], fy, (x) => fy(x) - 0.3, M.hull, { ...fo, rim: M.dark, under: M.dark }); g.lay([[0.8, -7.7], [2.2, -8.0], [2.0, -10.2], [0.6, -12.4], [0.0, -12.4], [0.0, -11.2]], fy, 0.05, M.dark, fo); g.lay([[2.4, -7.7], [4.3, -7.6], [4.3, -12.5], [1.2, -12.5], [2.4, -10.4]], fy, 0.03, M.hull, fo); g.lay([[4.6, -8.2], [6.3, -8.2], [6.3, -12.6], [4.6, -12.6]], fy, 0.05, cargo ? M.dark : M.shade, fo); for (let k = 0; k < 9; k++) if (k !== 4) g.lay([[5.95, -8.3 - k * 0.47], [6.3, -8.5 - k * 0.47], [6.3, -8.75 - k * 0.47], [5.95, -8.55 - k * 0.47]], fy, 0.08, M.pale, fo);
    f.box(4.6, 1.2, 4.4, 3.9 * s, -1.5, -10, M.dark, { bevel: 0.12 }); f.box(0.6, 1.35, 5.8, 6.35 * s, -1.6, -10, M.shade, { bevel: 0.2 }); f.box(0.2, 0.95, 5.0, 6.62 * s, -1.6, -10, M.steel, { bevel: 0.12 }); f.box(0.16, 0.6, 4.6, 6.7 * s, -1.6, -10, M.black, { bevel: 0.05 }); for (let k = 0; k < 14; k++) f.box(0.1, 0.55, 0.08, 6.77 * s, -1.6, -8.0 - k * 0.31, M.steel); for (const z of [-8.6, -11.4]) { f.cylinder(0.22, 4.4, 3.6 * s, -2.12, z, M.steel, 'x', { segments: 14 }); f.box(1.0, 0.3, 0.5, 5.4 * s, -2.1, z, M.hot, { bevel: 0.03 }); } for (let k = 0; k < 6; k++) f.box(0.5, 0.25, 1.6, (2.2 + k * 0.62) * s, -2.12, -10, k % 2 ? M.steel : M.shade, { bevel: 0.04 });

    // Engine between shoulder and wing: capsule intake forward, four exhausts aft.
    const a = [7.05 * s, -1.6], b = [11.6 * s, -2.55]; C.capsule(a, b, [[-0.9, 0.95], [-0.2, 1.02], [0.85, 1.02], [1.1, 0.9]], M.dark, { caps: [false, false] }); { const c = [8.1 * s, -1.6], d = [11.0 * s, -2.15]; C.capsule(c, d, [[-13.6, 0.95], [1.1, 0.95], [1.35, 0.88]], M.dark); C.intake(c, d, 0.88, 1.36, { lip: M.pale }); }
    box(3.6, 0.6, 12.5, 9.2 * s, -1.1, -7.2, M.dark, { bevel: 0.1, turn: [0, 0, -0.2 * s] }); for (let k = 0; k < 6; k++) box(2.3, 0.1, 0.12, 9.4 * s, -0.62, 0.7 - k * 0.3, k % 2 ? M.steel : M.black, { turn: [0, 0, -0.2 * s] }); box(0.7, 0.3, 1.4, 10.5 * s, -0.85, -8.6, M.steel, { bevel: 0.05 }); box(0.6, 0.3, 1.3, 10.4 * s, -0.8, -6.6, M.dark, { bevel: 0.05 }); box(0.4, 0.1, 0.8, 10.4 * s, -0.62, -6.6, M.cyan); for (let k = 0; k < 6; k++) { box(0.24, 0.35, 2.2, (8.0 + k * 0.4) * s, -0.72 - k * 0.08, -13.3, k % 2 ? M.dark : M.shade, { bevel: 0.03 }); if (k % 2) box(0.12, 0.05, 0.12, (8.0 + k * 0.4) * s, -0.52 - k * 0.08, -13.6, M.amber); }
    C.capsule(a, b, [[-13.4, 0.9], [-14.6, 1.16], [-15.2, 1.24], [-15.35, 1.1], [-16.1, 1.1], [-16.25, 1.28], [-17.7, 1.28], [-18.3, 1.18], [-18.4, 1.08]], M.dark); C.nozzles(a, b, 1.08, -18.42, 4, { depth: 0.8 }); for (const z of [-15.25, -16.3, -17.4]) C.capsule(a, b, [[z + 0.05, 1.29], [z - 0.05, 1.29]], M.steel); C.capsule(a, b, [[-17.9, 1.27], [-18.05, 1.25]], M.trim); { const n = [-(b[1] - a[1]), (b[0] - a[0])], l = Math.hypot(...n), u = [(n[0] / l) * s, (n[1] / l) * s]; for (let k = 0; k < 5; k++) { const p = mix(a, b, 0.08 + k * 0.21); box(0.7, 0.2, 0.55, p[0] + u[0] * 1.18, p[1] + u[1] * 1.18, -15.72, k % 2 ? M.pale : M.steel, { turn: [0, 0, -0.205 * s], bevel: 0.04 }); } }
    for (let k = 0; k < 3; k++) box(0.1, 0.25, 2.4, (13.2 + k * 0.9) * s, -3.2, -16.6, M.pale, { bevel: 0.03 });
  });

  // MARK: Landing gear
  const GROUND = -5.7; C.leg('Gear_F', 0, -2.15, 9.2, GROUND, 1.0, { pale: M.shade }); C.leg('Gear_R', 13.9, -2.8, -6.2, GROUND, 1.05, { pale: M.shade }); C.leg('Gear_L', -13.9, -2.8, -6.2, GROUND, 1.05, { pale: M.shade }); moving.push('Gear_F', 'Gear_R', 'Gear_L');


  return bake(THREE, root, { moving, share: { Gear_L: 'Gear_R' }, noShadow: ['Glass', 'Lamp', 'Hot', 'Cyan', 'Screen', 'Display', 'NavRed', 'NavGreen'], keep: (x, y, z) => Math.abs(x) < 3.2 && y > -3.6 && y < -0.5 && z < -8.3 && z > -17.6, maxEdge: 2.6, uv: (material, p, n) => boxMap(p, n) });
}

export const buildSpiritA1 = (THREE) => build(THREE, false);
export const buildSpiritC1 = (THREE) => build(THREE, true);
