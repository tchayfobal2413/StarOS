// Original RSI Constellation Mk V Centaurus, modelled by hand from public pictures and the published plan
// (above, sides, front, rear). No game asset is used. The hold and the undersides, hardly shown, are partly invented.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 82.5 × 46.5 m.
// Named nodes for the app: "Ramp" (the aft belly floor, hinged at its front edge: turning −X lowers its
// aft end) and "Gear_*" (four legs under each low engine pod; folded = as stored, turning +90° about X
// deploys them). Materials named "EngineGlow" light up with engine power.

import { bake } from '../asgard/detail.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

export function buildCentaurus(THREE) {
  const M = hullPaint(THREE, { hull: 0x75787b, shade: 0x54575b, dark: 0x2f3134, trim: 0x8c2a1c });
  M.deck = new THREE.MeshStandardMaterial({ name: 'Deck', color: 0x44474b, map: M.hull.map, metalness: 0.45, roughness: 0.45 });
  const root = new THREE.Group();
  root.name = 'RSIConstellationCentaurus';
  const { body, patch, rect, stripe, vent, plates, write, mount, twin, exhaust, raise, sub, unit, mean, blade, box, bar, both, side, mix, skin, slab, prism, lathe, cylinder, group, kit } = hullKit(THREE, root, M);
  const { shell } = kit;
  const lerp = (a, b, t) => a + (b - a) * t;
  /** Ring scaled about its centre. */
  const about = (ring, k, dx = 0, dy = 0) => {
    const c = ring.reduce((m, p) => [m[0] + p[0] / ring.length, m[1] + p[1] / ring.length], [0, 0]);
    return ring.map(([x, y]) => [c[0] + (x - c[0]) * k + dx, c[1] + (y - c[1]) * k + dy]);
  };

  // MARK: Core hull, hidden for the most part
  const core = body(M.dark, [
    [24, [3, 3.2], [6, 2.2], [6.4, 0], [4.4, -1.6], [2, -1.8]],
    [18.5, [4, 3.8], [8, 2.0], [8.4, 0], [6.2, -2.2], [3, -2.6]],
    [14.6, [5, 4.0], [10, 2.0], [10.4, 0], [7.4, -3.9], [3.6, -4.9]],
    [0, [6, 4.4], [13.4, 2.0], [13.8, 0], [9, -3.7], [5, -5.1]],
    [-8, [6, 4.4], [13, 1.8], [13.4, -0.3], [9, -3.7], [5, -5.2]],
    [-13.8, [5, 4.4], [10.5, 2.4], [11, -0.6], [8.4, -3.5], [5, -5.2]],
  ], { sym: true });
  both((s) => {
    plates(core, 2, 17, 5.5, { s, rows: [0.08, 0.5, 0.94], step: 3.4, chance: 0.85, material: M.shade });
    plates(core, 2, 4.8, -13, { s, rows: [0.08, 0.5, 0.94], step: 3.4, chance: 0.85, material: M.dark });
    plates(core, 2, 23.5, 19, { s, rows: [0.1, 0.9], chance: 1, material: M.shade });
    plates(core, 3, 14, -3, { s, rows: [0.1, 0.9], chance: 0.8, step: 3, material: M.shade });
    patch(core, 2, [[13.6, 0.12], [9.5, 0.12], [7.2, 0.9], [13.6, 0.9]], 0.12, M.shade, { s });
    stripe(core, 1, [[17, 0.7], [-12, 0.7]], 0.12, M.steel, { s });
    for (let i = 0; i < 6; i++) stripe(core, 1, [[3.6 - i * 0.5, 0.35], [3.35 - i * 0.5, 0.35]], 0.5, M.lamp, { s });
    // Lit uprights at the shoulders of the belly.
    prism([[5.7, -2.4], [6.4, -2.4], [6.7, -6.6], [5.9, -6.9], [5.5, -5.4]].map(([x, y]) => [x * s, y]), 3.4, 4.6, M.hull, { bevel: 0.12 });
    for (let i = 0; i < 7; i++) box(0.5, 0.14, 0.1, 6.1 * s, -3.2 - i * 0.5, 4.64, i % 3 ? M.black : M.lamp);
  });
  // Belly module, down to the floor of the hold.
  const belly = body(M.shade, [
    [4.4, [3.4, -4.7], [4.6, -4.9], [4.8, -5.2], [4.0, -5.5]],
    [1.2, [3.4, -4.6], [5.3, -4.6], [5.6, -5.2], [5.2, -6.3]],
    [-19, [3.4, -4.6], [5.3, -4.6], [5.6, -5.2], [5.2, -6.3]],
  ], { sym: true });
  both((s) => {
    plates(belly, 2, 1.0, -18.5, { s, rows: [0.1, 0.9], chance: 0.9, step: 2.8, material: M.hull });
    for (let i = 0; i < 4; i++) raise([[0.3, 0.4 - i * 4.7], [4.6, 0.4 - i * 4.7], [4.6, -3.8 - i * 4.7], [0.3, -3.8 - i * 4.7]].map(([x, z]) => [x * s, -6.3, z]), [0, -1, 0], 0.07, i % 2 ? M.dark : M.shade);
    bar([4.9 * s, -6.35, 0.8], [4.9 * s, -6.35, -18.6], 0.16, 0.14, M.steel);
  });

  // MARK: Bow: the glazed bridge under its overhanging brow
  const rim = [[2.8, 2.05, 41.2], [5.0, 2.45, 37.0], [5.15, 2.75, 34.6]], sill = [[2.5, 0.2, 39.7], [4.5, 0.3, 36.6], [4.9, 0.4, 34.6]], brow = [[1.75, 3.0, 38.6], [2.85, 3.45, 35.6], [3.1, 3.55, 34.6]];
  const flip = (p, s) => [p[0] * s, p[1], p[2]];
  const pane = (points, out) => raise(points, out, 0.012, M.glass, { base: 0.012, bevel: 0 });
  pane([flip(rim[0], 1), flip(rim[0], -1), flip(sill[0], -1), flip(sill[0], 1)], [0, -0.4, 1]);
  pane([flip(rim[0], 1), flip(rim[0], -1), flip(brow[0], -1), flip(brow[0], 1)], [0, 1, 0.4]);
  for (const x of [-1, 1]) bar([1.0 * x, 2.98, 38.7], [1.35 * x, 2.1, 41.1], 0.12, 0.12, M.dark);
  bar(flip(rim[0], 1), flip(rim[0], -1), 0.34, 0.24, M.hull); bar(flip(sill[0], 1), flip(sill[0], -1), 0.4, 0.3, M.dark);
  bar([2.4, 2.18, 41.05], [-2.4, 2.18, 41.05], 0.1, 0.08, M.steel);
  both((s) => {
    const [r, l, b] = [rim, sill, brow].map((q) => q.map((p) => flip(p, s)));
    for (const i of [0, 1]) {
      pane([r[i], r[i + 1], l[i + 1], l[i]], [s, 0, 0.2]); pane([b[i], b[i + 1], r[i + 1], r[i]], [0, 1, 0]);
      bar(r[i], r[i + 1], 0.34, 0.24, i ? M.hull : M.dark); bar(l[i], l[i + 1], 0.4, 0.3, M.dark); bar(b[i], b[i + 1], 0.2, 0.16, M.dark);
      bar(mix(l[i], r[i], 0.35), mix(l[i + 1], r[i + 1], 0.35), 0.08, 0.08, M.steel);
    }
    for (const i of [0, 1]) { bar(r[i], l[i], 0.24, 0.24, M.dark); bar(b[i], r[i], 0.18, 0.14, M.dark); }
    bar(r[1], l[2], 0.16, 0.14, M.dark);
    // Consoles, seats and lamps inside.
    box(1.5, 0.7, 0.8, 3.1 * s, 0.75, 36.4, M.dark, { turn: [0, -0.5 * s, 0], bevel: 0.08 });
    box(1.2, 0.5, 0.05, 3.0 * s, 1.35, 36.9, M.display, { turn: [-0.4, 0.5 * s, 0] });
    box(0.08, 1.7, 0.08, 2.1 * s, 1.5, 34.75, M.lamp);
    for (const [x, z] of [[1.6, 36.6], [3.4, 35.3]]) {
      box(0.75, 0.2, 0.8, x * s, 0.95, z, M.seat, { bevel: 0.06 }); box(0.72, 1.2, 0.2, x * s, 1.5, z - 0.45, M.seat, { bevel: 0.07, turn: [-0.16, 0, 0] }); box(0.3, 0.6, 0.4, x * s, 0.6, z, M.dark);
    }
    box(1.5, 0.45, 0.05, 1.55 * s, 1.0, 38.2, M.display, { turn: [-0.5, 0, 0] });
  });
  box(5.4, 0.5, 1.0, 0, 0.6, 38.4, M.dark, { bevel: 0.12 });
  box(9.6, 0.12, 5.0, 0, 0.3, 36.6, M.black); box(9.4, 2.1, 0.2, 0, 1.35, 34.4, M.black); box(6.4, 1.1, 0.2, 0, 2.9, 34.4, M.black); box(1.8, 2.0, 0.1, 0, 1.4, 34.55, M.shade, { bevel: 0.03 });
  const chin = body(M.shade, [
    [39.9, [1.4, 0.3], [2.6, 0.28], [2.6, 0.05], [1.4, 0.0]],
    [36.7, [2.4, 0.3], [4.6, 0.3], [4.6, -0.3], [2.6, -1.05]],
    [34.7, [2.6, 0.4], [5.0, 0.4], [5.2, -0.5], [3.2, -1.65]],
    [30.7, [3.6, 0.6], [7.3, 0.5], [6.7, -0.9], [3.6, -1.7]],
    [22, [3.6, 0.6], [7.2, 0.2], [6.6, -1.0], [3.6, -1.8]],
  ], { sym: true });
  both((s) => {
    patch(chin, 2, [[38.9, 0.15], [35.2, 0.2], [35.2, 0.9], [38.4, 0.85]], 0.06, M.hull, { s });
    for (let i = 0; i < 8; i++) stripe(chin, 2, [[34.2 - i * 0.42, 0.25], [34.0 - i * 0.42, 0.7]], 0.12, M.black, { s });
    plates(chin, 2, 30.5, 22.4, { s, rows: [0.06, 0.94], step: 2.6, chance: 1, material: M.shade });
    plates(chin, 3, 34.4, 22.4, { s, rows: [0.1, 0.9], step: 2.6, chance: 0.9, material: M.dark });
    bar([2.5 * s, 0.05, 39.8], [5.05 * s, -0.45, 34.8], 0.12, 0.14, M.steel);
    raise([[1.2, 28.6], [2.6, 28.0], [2.6, 24.8], [1.2, 24.2]].map(([x, z]) => [x * s, -1.75, z]), [0, -1, 0], 0.7, M.dark, { bevel: 0.3 });
    box(0.5, 0.06, 1.6, 1.9 * s, -2.5, 26.4, M.trim);
  });
  // Hood over the bridge deck and the ridge behind it.
  const hood = body(M.hull, [
    [38.4, [1.2, 3.12], [1.75, 3.05], [1.8, 2.9]],
    [35.4, [1.8, 3.95], [2.8, 3.6], [3.05, 3.2]],
    [33.0, [2.0, 4.2], [2.95, 3.9], [3.2, 3.2]],
    [26.0, [2.2, 4.7], [3.0, 4.35], [3.25, 3.3]],
    [19.0, [2.1, 5.2], [2.9, 4.9], [3.2, 3.6]],
  ], { sym: true });
  const onHood = (x, z) => [x, z > 33 ? lerp(4.2, 3.95, (z - 33) / 2.4) : lerp(5.2, 4.2, (z - 19) / 14), z];
  const deckPlate = (pts, h, m, base = 0) => both((s) => raise(pts.map(([x, z]) => { const p = onHood(x * s, z); return [p[0], p[1] + base, p[2]]; }), [0, 1, 0], h, m));
  deckPlate([[0, 35.2], [0.9, 35.2], [1.5, 34.4], [1.5, 33.6], [0, 33.6]], 0.06, M.shade);
  deckPlate([[0, 32.9], [1.2, 32.9], [1.5, 32.2], [1.5, 27.6], [1.1, 26.8], [0, 26.8]], 0.42, M.shade);
  deckPlate([[0, 32.4], [0.85, 32.4], [0.85, 28.6], [0, 28.6]], 0.08, M.hull, 0.42);
  for (let i = 0; i < 9; i++) box(1.5, 0.08, 0.12, 0, onHood(0, 32 - i * 0.4)[1] + 0.54, 32 - i * 0.4, M.black);
  both((s) => {
    bar([1.62 * s, 4.62, 32.6], [1.62 * s, 4.92, 27.4], 0.14, 0.2, M.trim);
    patch(hood, 1, rect(32.8, 26.6, 0.1, 0.85, 0.3), 0.06, M.hull, { s });
    patch(hood, 1, rect(25.4, 20.0, 0.1, 0.85, 0.3), 0.06, M.hull, { s });
    patch(hood, 0, [[37.8, 0.3], [35.7, 0.3], [35.7, 0.9], [37.4, 0.85]], 0.05, M.hull, { s });
  });
  deckPlate([[0, 25.6], [1.3, 25.6], [1.8, 25.0], [1.8, 21.6], [1.3, 21.0], [0, 21.0]], 0.14, M.shade);
  deckPlate([[0, 24.9], [1.0, 24.9], [1.2, 24.5], [1.2, 22.1], [1.0, 21.7], [0, 21.7]], 0.12, M.hull, 0.14);
  for (const z of [24.2, 23.6, 23.0, 22.4]) box(1.5, 0.06, 0.16, 0, onHood(0, z)[1] + 0.28, z, M.black);
  box(1.3, 0.3, 1.0, 0, 5.3, 19.6, M.steel, { bevel: 0.08 });
  both((s) => {
    // Cheeks beside the hood, with the red channel between.
    box(0.7, 0.5, 14.8, 3.55 * s, 3.3, 25.9, M.black);
    bar([3.55 * s, 3.62, 33.4], [3.55 * s, 3.75, 24.5], 0.18, 0.1, M.trim); bar([3.8 * s, 3.7, 32.6], [3.8 * s, 3.95, 20.5], 0.12, 0.16, M.steel);
    const cheek = body(M.hull, [
      [34.75, [3.7, 3.5], [4.9, 2.95], [5.2, 2.6], [5.1, 0.6], [3.7, 0.5]],
      [32.6, [3.8, 4.05], [5.6, 3.6], [6.6, 2.1], [6.2, 0.4], [3.8, 0.2]],
      [30.6, [3.9, 4.2], [6.2, 3.75], [7.8, 1.7], [7.2, 0.3], [3.8, 0.0]],
      [24, [3.9, 4.3], [6.4, 3.9], [7.9, 1.7], [7.3, 0.2], [3.8, -0.2]],
      [18.4, [3.8, 4.5], [5.9, 4.1], [7.6, 1.8], [7.1, 0.1], [3.8, -0.3]],
    ], { s });
    patch(cheek, 0, [[30.2, 0.15], [25.0, 0.12], [24.4, 0.5], [25.4, 0.92], [29.4, 0.92], [30.6, 0.55]], 0.08, M.hull, { s });
    patch(cheek, 0, [[29.3, 0.3], [26.4, 0.28], [26.4, 0.75], [28.8, 0.78]], 0.1, M.black, { s });
    for (let i = 0; i < 6; i++) stripe(cheek, 0, [[29.0 - i * 0.42, 0.34], [28.9 - i * 0.42, 0.72]], 0.1, M.steel, { s, h: 0.13 });
    patch(cheek, 0, rect(24.0, 22.6, 0.4, 0.75), 0.06, M.dark, { s }); patch(cheek, 0, rect(23.8, 22.8, 0.48, 0.67), 0.09, M.black, { s });
    patch(cheek, 1, [[32.2, 0.1], [30.8, 0.08], [30.8, 0.9], [31.8, 0.9]], 0.05, M.hull, { s });
    patch(cheek, 1, rect(30.2, 24.4, 0.08, 0.9, 0.3), 0.06, M.hull, { s });
    patch(cheek, 1, rect(24.0, 19.0, 0.08, 0.9), 0.06, M.shade, { s });
    patch(cheek, 1, rect(27.5, 26.2, 0.35, 0.65), 0.09, M.black, { s });
    patch(cheek, 2, [[34.2, 0.1], [30.9, 0.1], [29.8, 0.85], [34.0, 0.85]], 0.05, M.shade, { s });
    patch(cheek, 2, rect(29.4, 19.0, 0.1, 0.9), 0.05, M.shade, { s });
    { const p = cheek.at(2, 32.4, 0.3, s); bar([p[0] + 0.1 * s, p[1] + 0.2, p[2] + 0.7], [p[0] + 0.55 * s, p[1] + 0.1, p[2] - 0.4], 0.14, 0.3, M.lamp); }
    twin(7.35 * s, 0.95, 21.2, [s, -0.35], 0.8);
  });

  // MARK: Side armour: the pale sloping plates, their rim and the hanging name plates
  const armour = (x, z) => lerp(4.55, 2.85, (Math.abs(x) - 5) / 11) - Math.max(0, z - 18) * 0.03;
  both((s) => {
    const on = (points) => points.map(([z, x]) => [x * s, z]);
    const tile = (points, h, m, options = {}) => shell(on(points), (x, z) => armour(x, z) + h, (x, z) => armour(x, z) - 0.05, m, { cell: 1.4, round: 0.05, ...options });
    shell(on([[22.6, 6.9], [15, 10.2], [10, 12.6], [-0.4, 16.0], [-6.6, 10.4], [-6.6, 8], [0, 5], [18, 5]]), armour, (x, z) => armour(x, z) - 1.0, M.shade, { cell: 1.4, round: 0.12 });
    tile([[21.6, 6.9], [15.4, 9.6], [14.4, 9.0], [16.4, 6.6], [19.6, 6.2]], 0.1, M.hull);
    tile([[14.8, 9.9], [10.6, 11.9], [8.6, 10.6], [11.4, 8.2], [13.8, 9.1]], 0.1, M.hull);
    tile([[10.0, 12.1], [8.8, 12.4], [5.8, 10.2], [8.2, 10.8]], 0.14, M.hull);
    tile([[8.2, 12.5], [2.6, 14.6], [4.4, 11.8], [3.0, 10.0], [5.2, 10.3]], 0.1, M.hull);
    tile([[2.2, 14.5], [-0.9, 15.3], [-1.3, 14.8], [-1.3, 10.4], [2.6, 10.4], [3.8, 11.8]], 0.12, M.hull);
    tile([[1.7, 13.9], [-0.7, 14.4], [-0.7, 11.0], [2.1, 11.0], [2.9, 11.9]], 0.18, M.hull);
    tile([[-1.7, 14.4], [-2.4, 14.2], [-5.9, 10.8], [-5.2, 10.4], [-1.7, 10.4]], 0.1, M.shade);
    tile([[-2.2, 13.6], [-5.0, 10.9], [-4.6, 10.7], [-2.2, 12.8]], 0.14, M.steel, { round: 0.02 });
    for (const [z, x] of [[12.4, 10.2], [6.4, 11.6], [18.2, 7.6]]) tile([[z + 0.6, x], [z - 0.6, x + 0.5], [z - 0.6, x + 0.75], [z + 0.6, x + 0.25]], 0.17, M.black, { round: 0 });
    // Rim: thick outer band with a weapon bay, down to the flank.
    const band = body(M.shade, [
      [15.2, [9.6, 2.9], [11.4, 2.7], [12.2, 1.6], [11.8, 0.2], [9.6, 0.0]],
      [10.4, [10.8, 2.9], [13.2, 2.75], [14.0, 1.6], [13.5, 0.1], [10.8, -0.2]],
      [-0.6, [12, 2.95], [16.8, 2.85], [17.7, 1.6], [17.1, 0.1], [12, -0.5]],
      [-6.4, [10, 2.8], [15.8, 2.4], [16.9, 1.2], [16.3, 0.0], [10, -0.5]],
      [-11, [9, 2.4], [14.2, 2.0], [15.4, 1.0], [14.8, 0.0], [9, -0.5]],
    ], { s });
    patch(band, 1, rect(14.6, 10.8, 0.1, 0.9), 0.05, M.hull, { s });
    patch(band, 1, rect(9.4, 0.0, 0.1, 0.9), 0.05, M.dark, { s });
    patch(band, 1, rect(5.6, 4.0, 0.35, 0.65), 0.08, M.black, { s });
    patch(band, 2, [[10.2, 0.05], [0.4, 0.05], [-1.2, 0.95], [9.0, 0.95]], 0.04, M.shade, { s });
    patch(band, 2, [[9.0, 0.18], [1.6, 0.18], [2.6, 0.8], [8.4, 0.8]], 0.07, M.black, { s });
    for (let i = 0; i < 8; i++) stripe(band, 2, [[8.0 - i * 0.72, 0.24], [8.0 - i * 0.72 - 0.05, 0.74]], 0.12, M.dark, { s, h: 0.12 });
    stripe(band, 2, [[8.6, 0.5], [2.4, 0.5]], 0.1, M.steel, { s, h: 0.14 });
    patch(band, 2, [[-1.6, 0.1], [-6.0, 0.1], [-6.0, 0.6], [-3.4, 0.9], [-2.6, 0.9]], 0.06, M.hull, { s });
    patch(band, 2, [[-6.8, 0.1], [-10.4, 0.1], [-10.4, 0.85], [-7.8, 0.85]], 0.05, M.black, { s });
    plates(band, 1, -1.2, -10.4, { s, rows: [0.1, 0.9], step: 2.6, chance: 1, material: M.shade });
    // Name plate ahead of the band.
    const plate = body(M.hull, [
      [26.2, [8.1, 1.65], [8.35, 1.6], [8.5, 1.45], [8.1, 1.35]],
      [23.4, [7.4, 2.9], [8.7, 2.75], [9.7, 1.4], [7.6, 1.2]],
      [16.2, [9.4, 3.0], [11.0, 2.85], [12.4, 1.4], [9.8, 1.1]],
      [13.8, [10.2, 2.9], [11.6, 2.75], [12.9, 1.4], [10.4, 1.1]],
    ], { s });
    patch(plate, 1, [[24.4, 0.15], [16.6, 0.12], [15.4, 0.9], [23.6, 0.9]], 0.06, M.shade, { s });
    { const a = plate.at(1, 18.6, 0.72, s), b = plate.at(1, 18.6, 0.2, s), c = plate.at(1, 21.6, 0.72, s), z = s > 0 ? c : a; write('MK5', [z[0] + 0.09 * s, z[1] + 0.09, z[2]], unit(s > 0 ? sub(a, c) : sub(c, a)), unit(sub(b, a)), 0.95, M.steel); }
    prism([[12.0, 2.0], [13.3, 1.9], [13.7, 0.9], [12.4, 0.8]].map(([x, y]) => [x * s, y]), 13.0, 14.6, M.black, { bevel: 0.1 });
  });

  // MARK: Upper deck: the broad dark shield, its well and its hatches
  const shieldY = (z) => (z > 17 ? lerp(5.95, 5.35, (z - 17) / 4.6) : z > 6 ? lerp(6.35, 5.95, (z - 6) / 11) : z > -5 ? 6.35 : lerp(6.35, 6.1, (-5 - z) / 5));
  const shield = (x, z) => shieldY(z) - 0.1 * Math.max(0, Math.abs(x) - 2.5);
  both((s) => {
    const on = (points) => points.map(([z, x]) => [x * s, z]);
    const tile = (points, h, m, options = {}) => shell(on(points), (x, z) => shield(x, z) + h, (x, z) => shield(x, z) - 0.05, m, { cell: 1.4, round: 0.05, ...options });
    shell(on([[21.6, 0], [21.6, 4.3], [17, 6.0], [5, 9.7], [-1.0, 11.8], [-2.8, 11.9], [-9.8, 5.3], [-9.2, 3.2], [-7.8, 2.2], [-7.8, 0]]), shield, (x, z) => shield(x, z) - 1.15, M.deck, { cell: 1.5, round: 0.16 });
    // Sloped edge: a pale line all round.
    const edge = [[21.4, 4.3], [17, 5.95], [5, 9.65], [-1.0, 11.75], [-2.8, 11.85], [-9.7, 5.3]];
    for (let i = 1; i < edge.length; i++) bar([edge[i - 1][1] * s, shield(edge[i - 1][1], edge[i - 1][0]) - 0.32, edge[i - 1][0]], [edge[i][1] * s, shield(edge[i][1], edge[i][0]) - 0.32, edge[i][0]], 0.1, 0.12, M.steel);
    tile([[-0.6, 10.9], [-2.7, 11.0], [-8.6, 5.6], [-7.2, 5.0], [-4.0, 5.8]], 0.09, M.shade);
    tile([[-3.2, 9.9], [-6.9, 6.4], [-6.3, 6.0], [-2.9, 9.2]], 0.16, M.hull);
    tile([[-1.0, 9.9], [-2.0, 9.7], [-5.2, 6.4], [-4.4, 6.2]], 0.14, M.dark);
    tile([[4.4, 9.2], [0.2, 10.3], [-3.2, 6.6], [3.4, 6.2], [8.4, 7.0]], 0.07, M.deck);
    tile([[16.4, 5.5], [9.4, 7.8], [8.6, 6.8], [10.4, 5.4], [15.2, 4.4]], 0.07, M.deck);
    tile([[20.8, 3.9], [17.6, 5.0], [16.6, 3.9], [18.4, 2.8], [20.8, 2.8]], 0.08, M.shade);
    tile([[7.6, 5.2], [-2.0, 5.2], [-2.0, 3.6], [6.8, 3.6]], 0.06, M.shade);
    for (let i = 0; i < 9; i++) tile([[9.0 - i * 0.28, 5.9], [8.86 - i * 0.28, 5.9], [8.76 - i * 0.28, 5.66], [8.9 - i * 0.28, 5.66]], 0.11, M.steel, { round: 0 });
    tile([[13.4, 6.4], [10.0, 6.7], [10.0, 6.58], [13.4, 6.28]], 0.1, M.amber, { round: 0 });
    tile([[-0.2, 6.6], [-0.4, 6.7], [-2.0, 5.95], [-0.8, 5.95]], 0.1, M.black, { round: 0 });
    // Round lifting points at the back corners.
    lathe([[0.62, 0], [0.62, 0.16], [0.4, 0.2], [0, 0.2]], 5.2 * s, shield(5.2, -5.4), -5.4, M.steel, 'y', { segments: 20 });
    // Side hatches forward, standing over the cheeks.
    body(M.hull, [
      [23.0, [4.4, 4.6], [5.0, 4.5], [5.4, 4.1], [4.4, 4.0]],
      [20.6, [4.3, 5.3], [5.6, 5.0], [6.4, 4.2], [4.3, 4.0]],
      [17.0, [4.3, 5.2], [6.2, 4.9], [7.0, 4.0], [4.3, 3.8]],
    ], { s });
  });
  // Centre module: raised lid behind the turret well.
  const lid = body(M.dark, [
    [8.6, [1.5, 6.5], [2.4, 6.4], [2.8, 6.1]],
    [7.4, [1.6, 6.95], [2.5, 6.75], [2.95, 6.1]],
    [-0.4, [1.6, 6.95], [2.5, 6.75], [2.95, 6.1]],
    [-2.4, [1.4, 6.6], [1.9, 6.5], [2.2, 6.1]],
  ], { sym: true });
  raise([[-1.2, 7.0], [1.2, 7.0], [1.2, 1.4], [-1.2, 1.4]].map(([x, z]) => [x, 6.95, z]), [0, 1, 0], 0.08, M.deck);
  raise([[-1.2, 1.0], [1.2, 1.0], [1.2, -0.3], [-1.2, -0.3]].map(([x, z]) => [x, 6.95, z]), [0, 1, 0], 0.08, M.shade);
  raise([[-3.4, -2.9], [3.4, -2.9], [4.2, -3.7], [4.2, -6.4], [3.4, -7.2], [-3.4, -7.2], [-4.2, -6.4], [-4.2, -3.7]].map(([x, z]) => [x, 6.3, z]), [0, 1, 0], 0.14, M.shade);
  raise([[-3.0, -3.6], [3.0, -3.6], [3.0, -6.6], [-3.0, -6.6]].map(([x, z]) => [x, 6.42, z]), [0, 1, 0], 0.08, M.deck);
  both((s) => {
    box(0.1, 0.06, 3.0, 0.85 * s, 7.06, 4.8, M.steel); patch(lid, 0, rect(7.0, -0.2, 0.2, 0.8), 0.04, M.shade, { s });
    for (let i = 0; i < 4; i++) box(0.3, 0.05, 0.14, 2.0 * s, 6.98, 0.3 + i * 0.3, M.steel);
    box(0.12, 0.08, 1.8, 3.2 * s, 6.52, -3.6, M.steel);
  });
  raise([[-2.4, 17.2], [2.4, 17.2], [2.9, 15.8], [2.9, 9.0], [-2.9, 9.0], [-2.9, 15.8]].map(([x, z]) => [x, 6.12, z]), [0, 1, 0], 0.2, M.black, { bevel: 0.06 });
  both((s) => { bar([1.6 * s, 6.4, 17.0], [2.6 * s, 6.4, 15.6], 0.2, 0.2, M.hull); bar([2.6 * s, 6.4, 15.6], [2.6 * s, 6.4, 13.4], 0.2, 0.2, M.hull); slab([[10.4, 6.3], [8.4, 6.3], [8.8, 7.1], [9.7, 7.1]], 1.1 * s, 1.5 * s, M.dark); });
  bar([-1.6, 6.4, 17.0], [1.6, 6.4, 17.0], 0.2, 0.2, M.hull);
  /** Remote turret, four guns: up = 1 on the deck, −1 hanging. */
  const turret = (y, z, up, name) => {
    const g = group(name, 0, y, z);
    if (up < 0) g.rotation.z = Math.PI;
    lathe([[1.5, 0], [1.5, 0.2], [1.2, 0.34], [0.8, 0.4], [0.8, 0.8], [0, 0.8]], 0, 0, 0, M.dark, 'y', { parent: g, segments: 28 });
    slab([[1.5, 0.7], [-1.3, 0.7], [-1.6, 1.3], [-0.8, 2.0], [0.5, 1.9], [1.9, 1.1]], -0.75, 0.75, M.hull, { parent: g, bevel: 0.14 });
    box(0.5, 0.2, 1.0, 0, 1.95, -0.2, M.steel, { parent: g }); box(0.8, 0.16, 0.1, 0, 1.2, 1.75, M.screen, { parent: g, turn: [-0.5, 0, 0] });
    both((e) => {
      box(0.9, 0.36, 0.7, 1.1 * e, 1.25, 0, M.dark, { parent: g, bevel: 0.08 }); box(0.34, 2.3, 1.1, 1.65 * e, 1.55, -0.1, M.hull, { parent: g, bevel: 0.1 });
      for (const h of [0.75, 2.35]) {
        box(0.5, 0.44, 2.2, 2.1 * e, h, 0.1, M.dark, { parent: g, bevel: 0.08 }); cylinder(0.11, 2.4, 2.1 * e, h, 2.1, M.steel, 'z', { parent: g, segments: 10 });
        cylinder(0.17, 0.5, 2.1 * e, h, 3.1, M.black, 'z', { parent: g, segments: 10 }); box(0.6, 0.12, 0.8, 2.1 * e, h + 0.26, -0.3, M.shade, { parent: g });
      }
    });
    return g;
  };
  turret(6.3, 12.2, 1, 'TurretTop');
  lathe([[2.0, -5.0], [1.9, -5.35], [0, -5.35]], 0, 0, 12.6, M.dark, 'y', { segments: 28 });
  turret(-5.3, 12.6, -1, 'TurretBottom');
  /** Fixed gun along the hull, on its arm. */
  const gun = (x, y, z, ax, ay) => {
    bar([x, y, z - 1.4], [ax, ay, z - 2.0], 0.5, 0.4, M.dark); box(0.6, 0.6, 3.0, x, y, z - 1.2, M.dark, { bevel: 0.1 }); box(0.7, 0.2, 1.8, x, y + 0.32, z - 1.4, M.hull, { bevel: 0.05 });
    cylinder(0.15, 3.4, x, y, z + 1.8, M.steel, 'z', { segments: 10 }); cylinder(0.24, 0.9, x, y, z + 3.2, M.black, 'z', { segments: 10 }); cylinder(0.22, 0.4, x, y, z + 1.0, M.dark, 'z', { segments: 10 });
  };
  both((s) => { gun(8.5 * s, -0.55, 24.2, 6.8 * s, 0.0); gun(16.0 * s, -0.95, 3.6, 14.6 * s, 0.2); });

  // MARK: Aft deck, between the pods
  const aft = body(M.shade, [
    [-7.4, [3.0, 5.2], [7.4, 4.8], [8.6, 3.6], [8.8, 2.0]],
    [-19, [3.0, 5.5], [7.5, 4.9], [8.6, 3.4], [8.8, 1.6]],
    [-25, [3.2, 5.1], [5.0, 4.6], [7.6, 3.0], [7.8, 0.8]],
    [-29.2, [3.0, 4.6], [4.2, 4.2], [6.6, 2.6], [6.8, 0.6]],
  ], { sym: true });
  const spine = body(M.deck, [
    [-7.6, [1.7, 6.2], [2.8, 5.8], [3.4, 5.0]],
    [-14, [1.4, 6.5], [2.9, 5.9], [4.0, 5.1]],
    [-20, [0.8, 6.0], [2.0, 5.6], [2.8, 5.0]],
    [-24.6, [0.4, 5.3], [0.9, 5.2], [1.3, 4.8]],
  ], { sym: true });
  body(M.hull, [
    [-24.6, [2.2, 5.5], [2.9, 5.2], [3.1, 4.6]],
    [-28.6, [2.0, 5.3], [2.7, 5.0], [2.9, 4.4]],
    [-29.6, [1.6, 4.8], [2.4, 4.6], [2.6, 4.2]],
  ], { sym: true });
  raise([[-1.6, -25.2], [1.6, -25.2], [2.1, -25.8], [2.1, -27.4], [1.6, -28], [-1.6, -28], [-2.1, -27.4], [-2.1, -25.8]].map(([x, z]) => [x, 5.45 - (-25 - z) * 0.05, z]), [0, 1, 0], 0.09, M.shade);
  both((s) => {
    bar([2.2 * s, 6.25, -7.7], [1.1 * s, 6.5, -11.2], 0.16, 0.16, M.hull); box(0.5, 0.2, 1.0, 1.8 * s, 6.3, -8.3, M.steel);
    patch(spine, 1, rect(-10, -19, 0.15, 0.8), 0.05, M.dark, { s });
    patch(aft, 0, [[-10.6, 0.98], [-18.4, 0.98], [-20.4, 0.05], [-16.0, 0.2]], 0.16, M.hull, { s });
    patch(aft, 0, [[-19.4, 0.98], [-23.4, 0.95], [-25.0, 0.1], [-21.4, 0.05]], 0.16, M.hull, { s });
    patch(aft, 1, rect(-11, -18.6, 0.1, 0.9), 0.06, M.dark, { s });
    patch(aft, 1, [[-19.4, 0.1], [-24.6, 0.1], [-28.6, 0.3], [-28.6, 0.9], [-19.6, 0.9]], 0.08, M.shade, { s });
    patch(aft, 0, rect(-26, -28.8, 0.15, 0.85), 0.06, M.hull, { s });
    for (const z of [-20.4, -23.4]) stripe(aft, 0, [[z, 0.9], [z, 0.2]], 0.14, M.steel, { s, h: 0.2 });
    bar([4.4 * s, 4.7, -26.4], [6.2 * s, 3.4, -25.0], 0.16, 0.12, M.lamp);
    // Hull side below the pods' roots, and the walls of the hold.
    const wall = body(M.dark, [
      [-13.4, [5.0, 3.4], [10.2, 2.4], [10.8, -0.6], [8.2, -3.5], [5.2, -5.2], [4.9, -5.2]],
      [-20, [5.0, 3.4], [9.2, 2.2], [9.6, -0.8], [7.8, -3.4], [5.2, -5.2], [4.9, -5.2]],
      [-28.6, [5.0, 3.2], [7.6, 1.8], [7.8, -0.8], [6.6, -2.6], [5.2, -4.6], [4.9, -4.6]],
    ], { s });
    plates(wall, 1, -13.8, -28, { s, rows: [0.1, 0.9], step: 2.6, chance: 0.9, material: M.shade });
    plates(wall, 2, -13.8, -28, { s, rows: [0.1, 0.9], step: 2.6, chance: 0.8, material: M.shade });
    // Stern beams out to the fins.
    body(M.shade, [[-28, [5.6, 1.4], [6.8, 1.0], [7.0, 0.0], [6.6, -1.6], [5.6, -1.8]], [-34, [5.7, 0.9], [6.4, 0.7], [6.6, 0.0], [6.3, -0.8], [5.7, -0.9]], [-36.8, [5.8, 0.5], [6.1, 0.4], [6.3, 0.0], [6.1, -0.5], [5.8, -0.6]]], { s });
    bar([6.95 * s, 0.35, -28.6], [6.6 * s, 0.3, -33.8], 0.08, 0.2, M.steel);
    const X = (p) => p.map(([x, ...r]) => [x * s, ...r]);
    for (const v of [1, -1]) {
      const y = v > 0 ? 0 : -0.3, tip = v > 0 ? 4.2 : -4.8;
      const fin = [[6.0, y + 0.2 * v, -33.4], [7.0, y + 0.9 * v, -34.6], [9.0, tip * 0.45, -36.4], [12.2, tip, -39.6], [11.6, tip * 1.02, -41.0], [8.6, tip * 0.42, -39.6], [6.6, y + 0.4 * v, -37.0]];
      blade(X(fin), 0.26, M.shade, 1);
      bar([fin[1][0] * s, fin[1][1] + 0.12, fin[1][2]], [fin[2][0] * s, fin[2][1] + 0.12, fin[2][2]], 0.2, 0.14, M.hull); bar([fin[2][0] * s, fin[2][1] + 0.12, fin[2][2]], [fin[3][0] * s, fin[3][1] + 0.12, fin[3][2]], 0.24, 0.14, v > 0 ? M.lamp : M.hull);
      for (let i = 0; i < 6; i++) { const t = i / 6; bar(X([[8.0 + t * 3.2, lerp(tip * 0.36, tip * 0.9, t) + 0.16, -36.6 - t * 3.0]])[0], X([[7.7 + t * 3.2, lerp(tip * 0.32, tip * 0.88, t) + 0.16, -38.2 - t * 2.4]])[0], 0.12, 0.06, M.black); }
    }
  });
  // Main heat exchanger in the stern, and the dark hatch below it.
  box(7.0, 4.4, 3.0, 0, 2.9, -29.6, M.black, { bevel: 0.1 });
  for (let i = 0; i < 8; i++) { const x = -3.08 + i * 0.88; box(0.42, 3.9, 1.0, x, 2.9, -31.6, M.dark, { bevel: 0.1 }); box(0.34, 0.24, 0.3, x, 4.7, -32.2, M.steel); box(0.2, 2.6, 0.06, x + 0.44, 2.7, -31.14, M.glow); }
  bar([-3.7, 5.0, -31.0], [3.7, 5.0, -31.0], 0.5, 0.3, M.hull);
  both((s) => { box(1.8, 3.2, 2.6, 4.6 * s, 3.4, -30.4, M.dark, { bevel: 0.14 }); box(1.4, 0.5, 0.1, 4.6 * s, 4.6, -31.74, M.steel); for (let i = 0; i < 5; i++) box(1.4, 0.12, 0.1, 4.6 * s, 3.9 - i * 0.36, -31.74, M.black); box(1.0, 0.3, 0.08, 4.6 * s, 1.5, -31.7, M.lamp); });

  // MARK: Hold: lit room over the ramp
  box(10.2, 0.2, 15.2, 0, -0.85, -21.2, M.shade); box(10.2, 4.6, 0.2, 0, -3.0, -13.9, M.dark);
  box(2.2, 3.0, 0.12, 0, -3.6, -14.05, M.steel, { bevel: 0.04 }); box(10.0, 0.2, 5.4, 0, -5.55, -16.4, M.shade);
  for (const z of [-15.4, -18.4, -21.4, -24.4, -27.2]) { box(9.9, 0.24, 0.3, 0, -1.0, z, M.steel, { bevel: 0.05 }); both((s) => { box(0.22, 4.0, 0.34, 4.86 * s, -3.0, z, M.steel, { bevel: 0.05 }); box(2.4, 0.06, 0.2, 2.2 * s, -1.0, z - 1.4, M.lamp); box(0.08, 1.2, 2.0, 4.86 * s, -2.8, z - 1.5, M.dark); }); }
  both((s) => { for (const [x, z, h] of [[3.4, -15.6, 1.2], [3.4, -17.4, 2.2], [1.9, -15.6, 1.2]]) { box(1.2, h, 1.4, x * s, -5.4 + h / 2, z, M.shade, { bevel: 0.07 }); box(1.24, 0.1, 1.44, x * s, -5.4 + h * 0.6, z, M.amber); } });
  prism([[-4.6, -0.8], [4.6, -0.8], [3.0, -3.3], [-3.0, -3.3]], -28.9, -28.4, M.shade, { bevel: 0.1 });
  prism([[-1.8, -0.9], [1.8, -0.9], [1.4, -1.4], [-1.4, -1.4]], -29.0, -28.8, M.steel, { bevel: 0.05 });
  both((s) => { bar([4.8 * s, -0.9, -28.6], [3.2 * s, -3.3, -28.6], 0.24, 0.3, M.steel); bar([4.9 * s, -3.4, -28.5], [3.0 * s, -3.4, -28.5], 0.3, 0.36, M.lamp); });
  {
    const ramp = group('Ramp', 0, -5.9, -19.1), L = 9.5;
    box(10.0, 0.36, L, 0, 0, -L / 2, M.shade, { parent: ramp, bevel: 0.08 });
    box(9.2, 0.05, L - 0.6, 0, 0.2, -L / 2, M.dark, { parent: ramp });
    for (let i = 0; i < 14; i++) box(8.6, 0.05, 0.1, 0, 0.24, -0.6 - i * 0.62, M.steel, { parent: ramp });
    both((s) => { box(0.16, 0.2, L - 0.4, 4.7 * s, 0.26, -L / 2, M.steel, { parent: ramp }); box(3.6, 0.1, 3.8, 2.3 * s, -0.2, -2.5, M.dark, { parent: ramp, bevel: 0.03 }); box(3.6, 0.1, 3.8, 2.3 * s, -0.2, -6.9, M.hull, { parent: ramp, bevel: 0.03 }); for (let i = 0; i < 5; i++) box(0.5, 0.06, 0.24, (0.6 + i * 0.9) * s, 0.2, -L + 0.2, M.amber, { parent: ramp }); });
  }

  // MARK: High engine pods
  both((s) => {
    const X = (p) => p.map(([x, ...r]) => [x * s, ...r]);
    const ring = [[8.2, 7.6], [15.4, 6.9], [16.5, 5.9], [15.6, 4.1], [8.9, 4.2], [7.7, 6.0]];
    const pod = body(M.shade, [
      [-7.9, [12.0, 6.7], [14.0, 6.55], [14.7, 5.9], [14.2, 4.9], [12.2, 4.95], [11.6, 5.8]],
      [-10.4, [10.2, 7.3], [14.9, 6.85], [15.8, 5.9], [15.0, 4.4], [10.6, 4.5], [9.7, 5.9]],
      [-14.0, ...ring], [-23.6, ...ring],
      [-26.8, [8.4, 7.3], [14.4, 6.8], [15.4, 5.95], [14.6, 4.5], [9.1, 4.5], [8.1, 6.0]],
    ], { s, name: `PodTop${side(s)}` });
    const tail = body(M.dark, [
      [-26.0, [8.6, 7.1], [14.2, 6.6], [15.1, 5.9], [14.4, 4.6], [9.2, 4.6], [8.3, 5.9]],
      [-31, [8.6, 7.0], [14.0, 6.5], [14.8, 5.9], [14.1, 4.7], [9.2, 4.7], [8.2, 5.9]],
      [-34.4, [9.0, 6.6], [12.6, 6.4], [13.2, 5.9], [12.8, 5.0], [9.5, 5.0], [8.7, 5.8]],
    ], { s });
    // Outer cover, folded over the edge, with its name.
    patch(pod, 0, [[-10.8, 0.62], [-12.4, 0.96], [-21.8, 0.96], [-25.9, 0.6], [-26.2, 0.38], [-15.0, 0.38]], 0.16, M.hull, { s });
    for (let i = 0; i < 9; i++) stripe(pod, 0, [[-11.4 - i * 0.42, 0.6 - i * 0.035], [-11.9 - i * 0.42, 0.6 - i * 0.035]], 0.14, M.steel, { s, h: 0.19 });
    patch(pod, 0, rect(-15.2, -16.4, 0.72, 0.8), 0.2, M.black, { s }); patch(pod, 0, rect(-19.4, -21.0, 0.88, 0.95), 0.2, M.black, { s });
    patch(pod, 0, [[-17.0, 0.05], [-26.4, 0.05], [-26.4, 0.22], [-16.4, 0.22]], 0.12, M.hull, { s });
    { const a = pod.at(0, -16, 0.74, s), b = pod.at(0, -16, 0.6, s), l = 13 * 5.6 * (0.42 / 6); write('CONSTELLATION', [a[0], a[1] + 0.19, -17 + (s * l) / 2], [0, 0, -s], unit(sub(b, a)), 0.42); }
    patch(pod, 1, rect(-12.2, -22.8, 0.1, 0.9), 0.07, M.hull, { s }); patch(pod, 1, rect(-10.8, -11.8, 0.1, 0.9), 0.06, M.shade, { s });
    patch(pod, 2, [[-14.4, 0.12], [-21.0, 0.12], [-20.4, 0.75], [-15.2, 0.75]], 0.05, M.black, { s });
    for (let i = 0; i < 7; i++) stripe(pod, 2, [[-15.2 - i * 0.8, 0.16], [-15.2 - i * 0.8 - 0.05, 0.7]], 0.14, M.dark, { s, h: 0.12 });
    plates(pod, 3, -14, -26, { s, rows: [0.08, 0.5, 0.92], step: 2.8, chance: 0.8, material: M.dark });
    // Long dark lamp slot and the fin beside it.
    patch(pod, 0, rect(-16.2, -25.0, 0.27, 0.34), 0.2, M.black, { s });
    blade(X([[10.6, 7.3, -14.6], [10.4, 8.7, -17.2], [10.4, 8.7, -22.0], [10.6, 7.3, -24.4]]), 0.5, M.hull);
    raise(X([[10.72, 7.7, -16.4], [10.68, 8.35, -17.6], [10.68, 8.35, -21.6], [10.72, 7.7, -22.8]]), [s, 0, 0], 0.03, M.black);
    // Intakes on the slanted front.
    const front = (a, b, y0, y1, m, h) => raise([[a[0] * s, y1, a[1]], [b[0] * s, y1 - 0.25, b[1]], [b[0] * s, y0 + 0.15, b[1]], [a[0] * s, y0, a[1]]], [-s * 0.6, 0, 1], h, m, { bevel: 0.05 });
    front([7.9, -13.4], [11.8, -7.75], 4.9, 7.0, M.steel, 0.12); front([8.2, -12.9], [11.6, -7.95], 5.1, 6.8, M.black, 0.16);
    for (let i = 0; i < 6; i++) { const y = 5.35 + i * 0.25; bar([8.05 * s, y, -12.75], [11.35 * s, y - 0.03, -7.95], 0.08, 0.12, M.dark); }
    raise([[12.1 * s, 6.5, -7.9], [13.9 * s, 6.35, -7.9], [14.4 * s, 5.85, -7.9], [14.0 * s, 5.1, -7.9], [12.4 * s, 5.15, -7.9]], [0, 0, 1], 0.06, M.black); box(1.4, 0.14, 0.06, 13.1 * s, 5.45, -7.8, M.screen);
    // Tail: louvres, blades, nozzles.
    plates(tail, 0, -26.4, -33.6, { s, rows: [0.08, 0.5, 0.92], step: 1.8, chance: 0.8, material: M.shade });
    for (let i = 0; i < 4; i++) stripe(tail, 0, [[-27.0 - i * 0.5, 0.75], [-27.5 - i * 0.5, 0.95]], 0.2, M.steel, { s, h: 0.14 });
    body(M.dark, [[-24.4, [14.6, 6.2], [15.6, 5.9], [15.7, 5.0], [14.8, 4.6]], [-30.8, [14.0, 6.0], [15.2, 5.7], [15.3, 5.1], [14.2, 4.8]]], { s });
    exhaust(10.5 * s, 5.8, -34.5, 0.85); exhaust(12.3 * s, 5.75, -34.45, 0.45); exhaust(14.7 * s, 5.4, -30.9, 0.42);
    blade(X([[8.4, 6.3, -30], [8.7, 6.5, -35.4], [9.9, 6.6, -36.2], [10.6, 6.7, -34.0], [9.6, 6.9, -30]]), 0.24, M.dark, 1);
    { const p = pod.at(1, -23.2, 0.4, s); box(0.16, 0.16, 0.5, p[0], p[1], p[2], s > 0 ? M.navRed : M.navGreen); }
    twin(9.7 * s, 6.98, -28.6, [0.1 * s, 1], 0.95);
    // Root of the pod, its pistons and hoses.
    body(M.dark, [[-13.6, [6.4, 5.2], [8.6, 6.4], [9.0, 5.2], [6.6, 3.4]], [-24.4, [6.4, 5.0], [8.6, 6.2], [9.0, 5.0], [6.6, 3.2]]], { s });
    for (const z of [-15, -18.5, -22]) { bar([6.8 * s, 4.9, z], [8.2 * s, 6.5, z], 0.7, 0.2, M.steel); cylinder(0.3, 1.2, 7.4 * s, 5.7, z - 1.3, M.dark, 'z', { segments: 12 }); }
    for (let i = 0; i < 5; i++) bar([(6.4 + i * 0.5) * s, 4.6, -8.0 - i * 0.3], [(8.0 + i * 0.3) * s, 5.4, -12.6], 0.16, 0.16, i % 2 ? M.steel : M.dark);

    // Swept wing under the pod, thin at its tip.
    const wing = (x) => 3.7 - (Math.abs(x) - 9) * 0.18;
    const on = (points) => points.map(([z, x]) => [x * s, z]);
    shell(on([[-7.2, 9.4], [-7.2, 12.6], [-9.2, 15.8], [-15.0, 18.4], [-19.6, 18.2], [-20.6, 13.6], [-20.6, 9.4]]), wing, (x) => wing(x) - 0.7, M.shade, { cell: 1.6, round: 0.14 });
    shell(on([[-8.0, 12.4], [-9.8, 15.4], [-14.8, 17.8], [-16.8, 17.6], [-13.4, 13.6]]), (x) => wing(x) + 0.09, (x) => wing(x) - 0.05, M.hull, { cell: 1.6, round: 0.05 });
    shell(on([[-13.6, 17.9], [-15.3, 21.0], [-15.7, 22.2], [-18.8, 22.2], [-19.4, 18.2]]), (x) => wing(x) - 0.2 + 0.04 * Math.max(0, Math.abs(x) - 21), (x) => wing(x) - 0.45, M.shade, { cell: 1.6, round: 0.06 });
    shell(on([[-15.5, 21.2], [-15.8, 22.4], [-18.9, 22.4], [-18.9, 21.2]]), (x) => wing(x) + 0.02, (x) => wing(x) - 0.42, M.hull, { cell: 1.2, round: 0.06 });
    bar([18.3 * s, wing(18.3) - 0.3, -15.2], [18.1 * s, wing(18.1) - 0.3, -19.4], 0.3, 0.6, M.steel);
  });

  // MARK: Low engine pods, leaning out from the belly
  both((s) => {
    const X = (p) => p.map(([x, ...r]) => [x * s, ...r]);
    const ring = [[7.2, -5.2], [13.4, -3.3], [15.2, -4.6], [14.4, -6.4], [9.4, -8.8], [6.9, -8.5], [6.1, -6.8]];
    const pod = body(M.dark, [
      [2.6, ...about(ring, 0.55, -1.4, -0.5)], [-0.4, ...about(ring, 0.9, -0.3, -0.05)], [-3.4, ...ring], [-23, ...ring], [-26.4, ...about(ring, 0.84)],
    ], { s, name: `PodBottom${side(s)}` });
    plates(pod, 0, -3.8, -22.6, { s, rows: [0.06, 0.5, 0.94], step: 3, chance: 0.85, material: M.shade });
    plates(pod, 3, -3.6, -22.6, { s, rows: [0.06, 0.35, 0.65, 0.94], step: 3, chance: 0.7, material: M.shade });
    for (const u of [0.35, 0.65]) stripe(pod, 5, [[-1.0, u], [-24, u]], 0.14, M.steel, { s, h: 0.07 });
    plates(pod, 5, -3.6, -23, { s, rows: [0.06, 0.94], step: 3.6, chance: 0.9, material: M.shade });
    patch(pod, 6, rect(-3.6, -22, 0.15, 0.85), 0.05, M.shade, { s });
    // Mouth and its light.
    const mouth = about(ring, 0.46, -1.4, -0.5).map(([x, y]) => [x * s, y, 2.62]);
    raise(mouth, [0, 0, 1], 0.05, M.black); { const c = mean(mouth); for (let i = 0; i < 4; i++) bar([c[0] - 1.3 * s, c[1] - 1.0 + i * 0.42, 2.72], [c[0] + 1.3 * s, c[1] - 0.2 + i * 0.42, 2.72], 0.1, 0.1, i === 1 ? M.screen : M.dark); }
    // Pale outer cowl.
    const outer = [[14.6, -2.7], [18.4, -1.9], [20.4, -3.1], [19.8, -4.8], [15.8, -6.5], [14.2, -5.2]];
    const cowl = body(M.hull, [
      [-5.6, ...about(outer, 0.6, 0.6, -0.6)], [-7.6, ...about(outer, 0.9, 0.1, -0.1)], [-10, ...outer], [-16.6, ...outer], [-17.2, ...about(outer, 1.05)], [-18.8, ...about(outer, 1.05)], [-20.2, ...about(outer, 0.86)],
    ], { s });
    const lip = about(outer, 0.5, 0.6, -0.6).map(([x, y]) => [x * s, y, -5.58]);
    raise(lip, [0, 0, 1], 0.05, M.black); { const c = mean(lip); for (let i = 0; i < 7; i++) box(0.09, 1.3, 0.12, c[0] + (i - 3) * 0.36 * s, c[1] + (i - 3) * 0.12, -5.5, M.steel, { turn: [0, 0, 0.3 * s] }); }
    patch(cowl, 0, rect(-10.4, -16.2, 0.1, 0.9, 0.3), 0.07, M.hull, { s }); patch(cowl, 1, rect(-8.2, -16.2, 0.1, 0.9), 0.06, M.shade, { s });
    patch(cowl, 2, [[-8.4, 0.15], [-16.2, 0.15], [-15.4, 0.8], [-9.4, 0.8]], 0.06, M.black, { s });
    for (let i = 0; i < 10; i++) stripe(cowl, 2, [[-9.4 - i * 0.62, 0.2], [-9.45 - i * 0.62, 0.75]], 0.12, M.steel, { s, h: 0.1 });
    patch(cowl, 3, rect(-8.6, -16.2, 0.1, 0.9), 0.06, M.shade, { s });
    { const p = cowl.at(2, -18, 0.3, s); box(0.18, 0.18, 0.5, p[0], p[1], p[2], s > 0 ? M.navRed : M.navGreen); }
    const back = body(M.dark, [[-19.8, ...about(outer, 0.88)], [-24.4, ...about(outer, 0.72, -0.6)], [-26, ...about(outer, 0.5, -0.8)]], { s });
    plates(back, 0, -20.2, -24.2, { s, rows: [0.1, 0.9], step: 1.6, chance: 1, material: M.shade }); plates(back, 1, -20.2, -24.2, { s, rows: [0.1, 0.9], step: 1.6, chance: 1, material: M.shade });
    // Tall fin rising from the cowl.
    const fin = [[18.6, -2.0, -9.4], [20.4, -1.4, -12.6], [22.8, -0.7, -15.4], [23.2, -0.5, -16.2], [23.2, -0.6, -19.0], [21.6, -1.2, -20.6], [18.8, -2.2, -22.0]];
    blade(X(fin), 0.5, M.shade, 1); blade(X([[22.4, -0.68, -15.2], [23.4, -0.4, -16.1], [23.4, -0.4, -19.1], [22.4, -0.7, -19.6]]), 0.62, M.hull, 1);
    bar([18.9 * s, -1.68, -9.8], [22.4 * s, -0.5, -15.2], 0.2, 0.12, M.hull);
    // Link between pod and cowl, nozzles, tail blades.
    body(M.shade, [[-7, [13.4, -3.4], [15.4, -2.9], [15.8, -5.8], [13.6, -6.2]], [-23, [13.4, -3.4], [15.4, -3.1], [15.8, -5.8], [13.6, -6.2]]], { s });
    exhaust(10.2 * s, -6.5, -26.5, 1.5); exhaust(12.9 * s, -5.3, -26.5, 0.62); exhaust(16.6 * s, -4.2, -26.1, 0.7);
    blade(X([[7.6, -5.1, -22.4], [7.8, -5.2, -31.0], [8.8, -5.1, -32.2], [11.6, -4.4, -30.2], [12.2, -3.9, -22.4]]), 0.3, M.dark, 1);
    blade(X([[8.4, -8.6, -23], [8.6, -8.0, -29.2], [9.6, -7.8, -29.6], [10.8, -8.0, -23]]), 0.3, M.shade, 1);
    twin(15.0 * s, -6.35, -21.0, [0.4 * s, -1], 0.9);
    // Roots into the hull.
    body(M.shade, [
      [-4.6, [6.4, -2.6], [9.6, -1.6], [11.6, -3.4], [10.4, -4.8], [6.4, -5.6]],
      [-7, [6.2, -1.6], [11, -0.8], [13.4, -3.0], [12, -4.8], [6.2, -6.0]],
      [-21, [6.0, -1.6], [10, -0.8], [12.6, -3.0], [11.6, -4.6], [6.0, -5.8]],
      [-25, [6.0, -2.4], [8.4, -1.8], [10.4, -3.6], [9.8, -4.6], [6.0, -5.2]],
    ], { s });
    for (const z of [-9, -13.5, -18]) { bar([10.4 * s, -1.5, z], [14.6 * s, -3.1, z], 0.9, 0.36, M.dark); box(0.6, 0.1, 0.24, 11.4 * s, -1.66, z + 0.3, M.amber); }
    bar([13.6 * s, -0.5, -8.2], [18.0 * s, -0.6, -8.2], 1.1, 0.24, M.hull); bar([17.4 * s, -0.8, -8.6], [17.4 * s, -2.2, -9.4], 0.36, 0.36, M.steel);
  });

  // MARK: Landing gear: four legs in a row under each low pod
  const HINGE = -7.6, GROUND = -11.4, NAMES = ['A', 'B', 'C', 'D'];
  const moving = ['Ramp'], share = {};
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
    const name = `Gear_${side(s)}${NAMES[i]}`, l = HINGE - GROUND;
    moving.push(name); if (name !== 'Gear_RA') share[name] = 'Gear_RA';
    const leg = group(name, 8.7 * s, HINGE, [-4.6, -10.2, -15.8, -21.4][i]);
    leg.rotation.x = -Math.PI / 2;
    cylinder(0.3, 1.6, 0, 0, 0, M.dark, 'x', { parent: leg, segments: 12 });
    for (const e of [-0.4, 0.4]) { cylinder(0.24, 1.9, e, -0.95, 0, M.dark, 'y', { parent: leg, segments: 12 }); cylinder(0.16, 1.8, e, -2.4, 0, M.steel, 'y', { parent: leg, segments: 12 }); bar([e * 1.5, -0.3, 0.2], [e * 1.5, -l + 0.6, 0.5], 0.14, 0.2, M.steel, { parent: leg }); }
    box(1.3, 1.1, 0.24, 0, -1.4, 0.42, M.hull, { parent: leg, bevel: 0.08 });
    slab([[-0.7, -l + 0.14], [-0.55, -l], [1.1, -l], [1.35, -l + 0.16], [1.1, -l + 0.4], [0.4, -l + 0.6], [-0.4, -l + 0.6]], -0.85, 0.85, M.black, { parent: leg, bevel: 0.07 });
    for (let k = 0; k < 4; k++) box(1.8, 0.18, 0.26, 0, -l + 0.18, -0.4 + k * 0.44, M.dark, { parent: leg, bevel: 0.05 });
  }

  return bake(THREE, root, {
    moving, share,
    keep: (x, y, z) => Math.abs(x) < 5 && z < -13.8 && z > -28.7 && y > -5.8 && y < -0.8,
    noShadow: ['Glass', 'Lamp', 'Screen', 'Display', 'Duct', 'NavRed', 'NavGreen'],
    maxEdge: 3,
    uv: (material, p, n) => boxMap(p, n),
  });
}
