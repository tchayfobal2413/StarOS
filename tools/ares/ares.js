// Original Crusader Ares Star Fighter, modelled by hand from the published plans (above, below, side, front,
// rear) and public views. No game asset is used; the maker's emblem and lettering are left out.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 27 × 29.8 × 5.8 m in flight.
// Two versions on one hull: Ion (white, laser cannon) and Inferno (dark, tiled, rotary cannon and missile
// racks). The gun stands on the starboard side. Named nodes for the app: "Canopy",
// "Gear_*" (stored folded, +90° about X). "EngineGlow" lights up with engine power.

import { bake } from '../asgard/detail.js';
import { crusader } from '../asgard/crusader.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

function build(THREE, inferno) {
  const M = hullPaint(THREE, inferno ? { hull: 0x505256, shade: 0x3a3c3f, dark: 0x242629, trim: 0xa81c1c } : { hull: 0xd4d5d6, shade: 0x55585b, dark: 0x303235, trim: 0x8c1f22 });
  M.glass.color.setHex(0x24201e); M.glass.opacity = 0.5;
  M.hot = new THREE.MeshStandardMaterial({ name: 'Hot', color: 0xd04030, emissive: 0xff4028, emissiveIntensity: 0.9 });
  M.pale = new THREE.MeshStandardMaterial({ name: 'Pale', color: 0xd4d5d6, metalness: 0.2, roughness: 0.5 });
  const root = new THREE.Group();
  root.name = inferno ? 'CrusaderAresInferno' : 'CrusaderAresIon';
  const K = hullKit(THREE, root, M), C = crusader(THREE, K, M);
  const { body, patch, rect, stripe, plates, raise, blade, box, bar, both, side, mix, skin, slab, prism, lathe, cylinder, group } = K;
  const { line, sheet, lay, tiles } = C, S = [1, -1];
  /** Slot thruster lying on a surface: frame, pale louvre. */
  const slot = (x, y, z, w, l, turn = [0, 0, 0], parent) => { const g = group('', x, y, z); g.rotation.set(...turn); if (parent) parent.add(g); const o = { parent: g }; box(w * 1.5, 0.05, l * 1.35, 0, 0, 0, M.dark, { ...o, bevel: 0.02 }); box(w, 0.09, l, 0, 0.01, 0, M.steel, { ...o, bevel: 0.03 }); box(w * 0.5, 0.11, l * 0.7, 0, 0.01, 0, M.black, o); return g; };

  // MARK: Fuselage
  const hull = body(M.hull, [
    [12.5, [0.55, 0.42], [0.86, 0.36], [0.92, 0.2], [0.8, -0.1], [0.5, -0.2]], [11.2, [0.58, 0.72], [0.98, 0.56], [1.06, 0.3], [1.0, -0.5], [0.72, -0.75]], [10.1, [0.62, 1.2], [1.0, 0.78], [1.12, 0.4], [1.12, -0.75], [0.8, -1.05]],
    [9.0, [0.7, 1.72], [0.98, 1.2], [1.45, 0.72], [1.4, -1.0], [0.95, -1.45]], [7.0, [0.72, 2.24], [0.98, 1.85], [2.18, 0.9], [2.0, -1.2], [1.05, -1.95]], [5.0, [0.72, 2.68], [0.98, 2.3], [2.2, 1.02], [2.1, -1.5], [1.1, -2.3]], [2.5, [0.76, 2.72], [1.0, 2.45], [2.2, 1.1], [2.1, -2.0], [1.1, -2.45]],
    [-2.7, [0.76, 2.72], [1.0, 2.45], [2.1, 1.1], [2.1, -2.1], [1.1, -2.5]], [-4.5, [0.72, 2.94], [1.0, 2.6], [2.0, 1.1], [2.0, -1.9], [1.05, -2.5]], [-6.3, [0.7, 2.72], [1.0, 2.4], [1.95, 1.0], [1.7, -1.4], [1.0, -2.4]], [-8.2, [0.62, 2.35], [0.9, 2.0], [1.7, 0.9], [1.5, -1.0], [0.95, -2.2]],
  ], { sym: true });
  // Collar panels and deck bays.
  for (const [z, w] of [[6.55, 0.2], [4.65, 0.12], [-0.62, 0.12], [-3.0, 0.12]]) for (const s of S) { for (const i of [0]) stripe(hull, i, [[z, 0], [z, 1]], w, M.dark, { s, h: 0.03 }); stripe(hull, 1, [[z, 0], [z, z > 6 ? 0.45 : 0.06]], w, M.dark, { s, h: 0.03 }); }
  const spine = (z) => line([[12.5, 0.42], [11.2, 0.72], [10.1, 1.2], [9, 1.72], [7, 2.24], [5, 2.68], [2.5, 2.72], [-2.7, 2.72], [-4.5, 2.94], [-6.3, 2.72], [-8.2, 2.35]])(z);
  const deck = (x0, x1, z0, z1, h, m) => sheet([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], (x, z) => spine(z) + h, (x, z) => spine(z) - 0.05, m, { folds: [9, 7, 5, 2.5, -2.7, -4.5, -6.3] });
  deck(-0.08, 0.08, 8.1, 6.7, 0.02, M.dark); deck(-0.08, 0.08, 4.5, 2.5, 0.02, M.dark); for (const [a, b] of [[-0.8, -2.7], [-5.5, -7.8]]) { deck(-0.55, 0.55, a, b, 0.04, M.dark); deck(-0.36, 0.36, a - 0.15, b + 0.15, 0.06, M.shade); for (let k = 0; k < 9; k++) deck(-0.3, 0.3, a - 0.25 - k * 0.15, a - 0.32 - k * 0.15, 0.09, M.steel); }
  for (const s of S) {
    plates(hull, 0, 8.6, -8, { s, rows: [0.15, 0.95], step: 1.9, chance: 0.6 }); plates(hull, 1, 8.8, -7.5, { s, rows: [0.08, 0.92], step: 2.1, chance: 0.9 }); plates(hull, 2, 6.5, -6, { s, rows: [0.05, 0.95], step: 2.4, chance: 0.6 }); plates(hull, 3, 11.5, -7, { s, rows: [0.05, 0.95], step: 1.8, chance: 0.8 });
    // Swept dark shoulder of the canopy, side hatch, hinges, dimpled panel.
    patch(hull, 1, [[6.5, 0], [6.5, 0.36], [6.1, 0.5], [4.7, 0.3], [4.0, 0.04], [4.6, 0]], 0.05, M.dark, { s }); patch(hull, 1, [[6.1, 0.06], [6.1, 0.4], [5.7, 0.42], [4.7, 0.24], [4.7, 0.06]], 0.08, M.shade, { s }); patch(hull, 1, [[0.85, 0.35], [0.85, 0.95], [-1.0, 0.95], [-1.0, 0.35]], 0.03, M.hull, { s }); for (const l of [[[0.85, 0.35], [0.85, 0.95]], [[0.85, 0.35], [-1.0, 0.35]], [[-1.0, 0.35], [-1.0, 0.95]]]) stripe(hull, 1, l, 0.03, M.black, { s, h: 0.02 }); for (const u of [0.45, 0.85]) patch(hull, 1, rect(-1.0, -1.35, u - 0.06, u + 0.06), 0.06, M.dark, { s }); stripe(hull, 1, [[-1.2, 0.35], [-1.2, 0.95]], 0.09, M.dark, { s, h: 0.03 });
    for (let k = 0; k < 5; k++) for (let j = 0; j < 2; j++) { const p = hull.at(1, -2.6 - k * 0.22, 0.72 + j * 0.14, s); cylinder(0.075, 0.05, ...p, M.black, 'x', { segments: 10 }); }
    { const p = hull.at(1, 5.35, 0.78, s); slot(p[0], p[1] + 0.02, p[2], 0.18, 0.55, [0.05, 0, -0.75 * s]); }
    patch(hull, 1, rect(7.55, 7.2, 0.8, 0.95), 0.03, s > 0 ? M.trim : M.dark, { s });
    // Dark chine running along the shoulder.
    sheet([[1.1, 11.4], [1.45, 9.2], [2.15, 7], [2.15, -2.6], [2.66, -2.6], [2.66, 6.2], [2.62, 8.4]], line([[1, 0.55], [1.5, 0.72], [2.1, 0.95], [2.7, 0.85]]), () => 0.35, M.dark, { s, cuts: [1.5, 2.1] }); for (const z of [1.9, -1]) { box(0.35, 0.1, 0.55, 2.4 * s, 0.97, z, M.steel, { bevel: 0.03 }); box(0.2, 0.12, 0.35, 2.4 * s, 0.97, z, M.black); }
    // Nose cheeks.
    raise([[0.62, 0.78, 10.95], [1.0, 0.62, 11.3], [1.04, 0.92, 9.95], [0.99, 1.3, 8.75], [0.76, 1.46, 9.5]].map(([x, y, z]) => [(x + 0.03) * s, y, z]), [s, 0.9, 0.1], 0.04, M.black); bar([0.62 * s, 0.5, 12.3], [0.9 * s, 1.3, 9.2], 0.1, 0.06, M.dark);
  }
  // Canopy: windscreen slab, cockpit behind it.
  const moving = ['Canopy'];
  raise([[-0.5, 0.52, 12.2], [0.5, 0.52, 12.2], [0.6, 1.24, 10.12], [-0.6, 1.24, 10.12]], [0, 1, 0.35], 0.03, M.black); box(0.72, 0.1, 0.7, 0, 0.86, 11.35, M.shade, { turn: [0.33, 0, 0], bevel: 0.03 }); for (const x of [-0.2, 0.2]) box(0.28, 0.12, 0.16, x, 0.96, 11.05, M.screen, { turn: [0.5, 0, 0] }); box(0.46, 0.2, 0.4, 0, 1.13, 10.45, M.seat, { turn: [0.35, 0, 0], bevel: 0.06 });
  { const g = group('Canopy', 0, 1.25, 10.05), k = hullKit(THREE, g, M), at = (l) => l.map(([x, y, z]) => [x, y - 1.25, z - 10.05]); k.raise(at([[-0.52, 0.66, 12.1], [0.52, 0.66, 12.1], [0.62, 1.34, 10.15], [-0.62, 1.34, 10.15]]), [0, 1, 0.35], 0.03, M.glass, { bevel: 0 }); for (const s of S) k.bar(...at([[0.53 * s, 0.68, 12.12], [0.62 * s, 1.36, 10.12]]), 0.06, 0.05, M.dark); k.bar(...at([[-0.5, 0.68, 12.12], [0.5, 0.68, 12.12]]), 0.06, 0.05, M.dark); k.bar(...at([[-0.62, 1.36, 10.12], [0.62, 1.36, 10.12]]), 0.07, 0.06, M.dark); }
  for (let k = 0; k < 5; k++) box(0.05, 0.05, 0.4, -0.3 + k * 0.15, 0.48, 12.35, M.black, { turn: [0.2, 0, 0] });
  // Belly channel and struts.
  { const Y = line([[12, -0.3], [10, -1.08], [9, -1.46], [7, -1.96], [5, -2.31], [2.5, -2.46], [-2.7, -2.51], [-4.5, -2.51], [-6.3, -2.41], [-8.2, -2.2]]), F = [10, 9, 7, 5, 2.5, -2.7, -4.5, -6.3], f = (x, z) => Y(z), u = (x0, x1, z0, z1, h, m) => lay([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], f, h, m, { up: -1, folds: F }); u(-0.55, 0.55, 0.2, -6.6, 0.05, M.dark); u(-0.3, 0.3, -0.5, -2.1, 0.09, M.black); u(-0.5, 0.5, -4.4, -6.4, 0.1, M.shade); for (let k = 0; k < 4; k++) u(-0.4 + k * 0.22, -0.28 + k * 0.22, -4.6, -6.3, 0.13, M.black); u(-0.32, 0.32, 9.9, 9.2, 0.06, M.shade); u(-0.32, 0.32, 8.9, 8.6, 0.05, M.dark); u(-0.65, 0.65, 7.4, 3.4, 0.03, M.hull);
    both((s) => { u(...(s > 0 ? [0.45, 0.68] : [-0.68, -0.45]), 3.4, 0.7, 0.03, M.dark); for (let k = 0; k < 4; k++) bar([0.46 * s, -2.5, 3.3 - k * 0.65], [0.66 * s, -2.5, 2.8 - k * 0.65], 0.08, 0.05, M.hull); { const p = hull.at(3, 4.2, 0.25, s); slot(p[0] + 0.02 * s, p[1], p[2], 0.2, 0.6, [0, 0, -1.6 * s]); } }); }

  // MARK: Wings
  const zPost = (x) => Math.min(6, x);
  const up = line([[2.6, 0.75], [4.2, 0.48], [6, 0.12], [8.2, -0.35], [14.2, -1.95], [15, -2.12]]), low = line([[2.5, -2.38], [4, -2.42], [8, -2.36], [13.4, -2.2], [15, -2.24]]); void zPost;
  both((s) => {
    const cuts = [4.2, 6, 8.2, 14.2], o = { s, cuts };
    // Upper skin with its dark leading band.
    const edge = [[2.62, 8.5], [5.3, 2.85], [6.1, 1.6], [8.2, 0.1], [14.3, -2.85], [14.85, -3.4], [14.85, -5.3]], main = [...edge, [13.9, -6.2], [8.0, -7.7], [2.62, -7.7]];
    sheet(main, (x) => up(x), (x) => up(x) - 0.42 + Math.max(0, x - 8.2) * 0.045, M.hull, { ...o, rim: M.dark, under: M.shade });
    lay([[2.62, 8.5], [5.3, 2.85], [6.1, 1.6], [8.2, 0.1], [14.3, -2.85], [14.85, -3.4], [14.85, -5.3], [13.9, -6.2], [14.0, -3.9], [13.4, -3.75], [7.9, -0.75], [5.5, 0.9], [4.6, 2.5], [2.62, 5.8]], (x) => up(x), 0.03, M.dark, o);
    if (s > 0) lay([[2.64, -2.6], [2.8, -2.6], [2.8, 4.25], [3.12, 4.75], [3.12, 6.2], [2.96, 6.3], [2.96, 4.75], [2.64, 4.3]], (x) => up(x), 0.05, M.trim, o); else lay([[2.64, -2.6], [5.3, -2.6], [5.3, 1.9], [2.64, 5.9]], (x) => up(x), 0.02, M.dark, o);
    const field = s > 0 ? [[3.0, -2.6], [3.0, 4.2], [4.4, 2.4], [5.3, 0.8], [7.8, -0.9], [7.8, -7.6], [6.7, -7.6], [6.7, -2.6]] : [[5.4, -2.6], [5.4, 0.7], [7.8, -0.9], [7.8, -7.6], [6.7, -7.6], [6.7, -2.6]];
    if (inferno) tiles(field, (x) => up(x), 0.42, 0.035, M.hull, o); else for (const [a, b, c, d] of [[3.2, 2, 4.4, 0.4], [4.8, 1, 5.6, -1.2], [6.2, -0.6, 7.6, -2], [6.9, -2.4, 7.7, -4.4], [3.2, -0.2, 4.2, -1.8]]) if (s > 0 || a > 5.5) { lay([[a, b], [c, b - 0.2], [c, d], [a, d]], (x) => up(x), 0.012, M.hull, o); }
    { const p = [6.85, up(6.85) + 0.03, 0.3]; cylinder(0.12, 0.06, p[0] * s, p[1], p[2], M.steel, 'y', { segments: 16 }); cylinder(0.08, 0.08, p[0] * s, p[1], p[2], M.lamp, 'y', { segments: 14 }); }
    // Lower skin: pale box with the big scoops left dark.
    sheet([[2.45, 3.0], [3.4, 2.7], [5.1, -0.4], [8.0, -2.6], [11.0, -4.9], [14.0, -5.6], [13.9, -6.0], [12.7, -7.65], [7.5, -7.65], [7.3, -6.9], [6.7, -6.0], [5.5, -5.6], [4.4, -5.8], [1.5, -10.0], [1.5, -5.0]], (x) => low(x) + 0.32 - Math.max(0, x - 9) * 0.03, (x) => low(x), M.hull, { s, cuts: [2.5, 4, 8, 13.4] });
    prism([[2.4 * s, -0.4], [2.4 * s, -2.4], [3.9 * s, -2.4], [4.4 * s, -1.2], [4.3 * s, -0.1]], -5.6, 2.2, M.hull, { bevel: 0.05 });
    skin([[[2.3, -0.4, 2.2], [4.3, -0.2, 2.2], [3.9, -2.4, 2.2], [2.3, -2.4, 2.2], [2.3, -0.4, 2.2]], [[2.4, -0.9, 3.1], [3.9, -0.9, 2.5], [3.6, -2.3, 2.5], [2.4, -2.3, 3.1], [2.4, -0.9, 3.1]]].map((r) => r.map(([x, y, z]) => [x * s, y, z])), M.hull, { crease: 20 }); for (const [x, y] of [[3.0, -1.2], [3.5, -1.2], [2.95, -1.7], [3.42, -1.7]]) { lathe([[0.22, -0.1], [0.24, 0.1], [0.17, 0.12], [0.15, -0.05], [0, -0.05]], x * s, y, 3.0 - (x - 2.4) * 0.35, M.steel, 'z', { segments: 18 }).rotation.x = Math.PI / 2; cylinder(0.14, 0.05, x * s, y, 3.08 - (x - 2.4) * 0.35, M.black, 'z', { segments: 16 }); }
    slab([[-3.2, up(7.6) - 0.3], [-7.6, up(7.6) - 0.3], [-7.6, -2.3], [-3.6, -2.3]], 6.9 * s, 7.8 * s, M.hull, { bevel: 0.05 }); slab([[-4.8, up(10) - 0.2], [-7.5, up(10) - 0.2], [-7.5, -2.2], [-5.4, -2.2]], 9.2 * s, 9.5 * s, M.hull); slab([[-5.3, up(12) - 0.1], [-7.2, up(12) - 0.1], [-7.0, -2.2], [-5.6, -2.2]], 11.6 * s, 13.2 * s, M.hull);
    slab([[-1.0, 0.0], [-5.2, 0.0], [-5.2, -2.2], [-1.4, -2.2]], 4.2 * s, 7.0 * s, M.black, { bevel: 0.1 }); for (let k = 0; k < 5; k++) box(0.06, 1.7, 0.5, (4.7 + k * 0.5) * s, -1.2, -0.95, M.shade);
    // Belly markings and leg bay, thruster slots.
    for (const [x0, x1] of [[2.95, 3.0], [3.75, 3.8]]) lay([[x0, 0.8], [x1, 0.8], [x1, -4.3], [x0, -4.3]], (x) => low(x), 0.08, M.dark, { s, up: -1 }); lay([[3.05, -2.0], [3.7, -2.0], [3.7, -4.2], [3.05, -4.2]], (x) => low(x), 0.04, M.steel, { s, up: -1 }); lay([[7.7, -3.7], [9.0, -4.0], [9.0, -7.4], [7.7, -7.4]], (x) => low(x), 0.03, M.hull, { s, up: -1, cuts: [8] }); slot(3.4 * s, low(3.4) - 0.02, -5.95, 0.22, 0.6, [0, 0.35 * s, 0]); slot(13 * s, low(13) - 0.02, -6.4, 0.24, 0.6);

    // Canard plate under the intake.
    const cy = line([[2.2, -0.62], [5.4, -0.68], [10.4, -1.98], [11.2, -2.0]]), can = [[2.2, 11.0], [5.4, 6.85], [9.9, 2.6], [10.35, 1.9], [10.35, -1.0], [11.0, -1.7], [11.0, -3.9], [5.0, 0.3], [2.6, 3.2], [2.2, 7.8], [1.4, 8.1]];
    sheet(can, (x) => cy(x), (x) => cy(x) - 0.24, M.shade, { s, cuts: [2.2, 5.4, 10.4], rim: M.dark, under: M.shade }); lay([[2.2, 11.0], [5.4, 6.85], [9.9, 2.6], [10.35, 1.9], [9.9, 1.5], [5.4, 5.6], [2.7, 8.9], [2.2, 9.4]], (x) => cy(x), 0.03, M.dark, { s, cuts: [5.4] }); lay([[2.2, 11.0], [2.2, 9.4], [2.32, 9.25], [2.32, 10.85]], (x) => cy(x), 0.05, M.trim, { s });
    for (const [x, z] of [[3.3, 6.6], [4.7, 5.1]]) { lay([[x - 0.6, z + 1.2], [x + 0.6, z + 0.4], [x + 0.6, z - 1.4], [x - 0.6, z - 1.4]], (q) => cy(q), 0.03, M.dark, { s }); for (let k = 0; k < 6; k++) lay([[x - 0.45, z + 0.7 - k * 0.2], [x + 0.45, z + 0.1 - k * 0.2], [x + 0.45, z + 0.02 - k * 0.2], [x - 0.45, z + 0.62 - k * 0.2]], (q) => cy(q), 0.06, M.black, { s }); box(0.08, 0.04, 0.3, (x - 0.5) * s, cy(x) + 0.05, z + 1.25, M.hot); }
    const cu = (x) => cy(x) - 0.24; for (const [x0, x1, z0, z1] of [[2.7, 3.8, 6.6, 3.7], [4.2, 5.3, 5.2, 2]]) { lay([[x0, z0 + 0.9], [x1, z0], [x1, z1], [x0, z1]], cu, 0.03, M.dark, { s, up: -1 }); bar([(x0 + 0.2) * s, cu(x0) - 0.04, z1 + 0.3], [(x0 + 0.55) * s, cu(x0) - 0.04, z1 + 0.85], 0.08, 0.03, M.hull); bar([(x1 - 0.2) * s, cu(x0) - 0.04, z1 + 0.3], [(x0 + 0.55) * s, cu(x0) - 0.04, z1 + 0.85], 0.08, 0.03, M.hull); }
    for (const [x, z] of [[6.7, 1.5], [8.3, 0.2]]) for (let k = 0; k < 6; k++) lay([[x, z - k * 0.4], [x + 0.18, z - 0.1 - k * 0.4], [x + 0.18, z - 0.3 - k * 0.4], [x, z - 0.24 - k * 0.4]], cu, 0.04, M.black, { s, up: -1, cuts: [] });
    prism([[1.8 * s, 0.4], [1.8 * s, -0.75], [2.6 * s, -0.75], [2.7 * s, 0.4]], 3.0, 9.0, M.dark, { bevel: 0.05 }); prism([[2.6 * s, 0.35], [2.6 * s, -0.7], [5.0 * s, -0.7], [5.4 * s, 0.05]], 0.5, 3.4, M.black, { bevel: 0.05 });

    // Raised outer panel, held off the wing.
    const rise = (x, z) => { const t = (14.4 - x) / 5.4, k = Math.min(1, Math.max(0, (-3 - z) / 9)); return -1.95 + t * (2.3 + k * 0.75); }, panel = [[13.6, -4.4], [13.9, -6.1], [11.1, -10.2], [9.95, -10.9], [9.0, -12.15], [8.1, -12.15], [8.1, -8.45], [9.3, -7.7], [9.3, -3.35]];
    sheet(panel, rise, (x, z) => rise(x, z) - 0.2, M.hull, { s, cuts: [9.3, 11], folds: [-6, -8.45, -10.4], under: M.hull, rim: M.dark });
    lay([[13.9, -6.1], [11.1, -10.2], [9.95, -10.9], [9.0, -12.15], [8.1, -12.15], [8.1, -10.55], [10.9, -10.05], [13.3, -6.5]], rise, 0.03, M.dark, { s, cuts: [9.3, 11], folds: [-8.45, -10.4] });
    // Folded inner edge, red winglet strip.
    { const q = (x, z, y) => [x * s, y, z], e = [[-3.35, rise(9.3, -3.35)], [-7.7, rise(9.3, -7.7)]]; blade([q(9.3, -3.35, e[0][1] - 0.02), q(9.3, -7.7, e[1][1] - 0.02), q(8.75, -7.75, e[1][1] + 0.1), q(8.75, -3.35, e[0][1] + 0.05)], 0.12, M.hull, 1); blade([q(8.72, -3.2, e[0][1] - 0.1), q(8.72, -7.7, e[1][1] - 0.1), q(8.5, -7.7, e[1][1] - 0.75), q(8.5, -3.2, e[0][1] - 0.75)], 0.1, inferno ? M.shade : M.hull, 0);
      lay([[9.32, -3.4], [8.8, -3.4], [8.8, -7.6], [9.32, -7.6]], (x, z) => rise(9.3, z) + 0.08, 0.05, M.trim, { s }); lay([[9.32, -7.6], [8.8, -7.6], [8.08, -8.4], [8.08, -12.1], [8.2, -12.1], [8.25, -8.5]], (x, z) => rise(x, z), 0.05, M.trim, { s, folds: [-8.45, -10.4], cuts: [9.3] }); }
    if (inferno) { tiles([[9.5, -3.6], [13.2, -5.0], [13.2, -6.4], [10.8, -9.9], [8.3, -10.3], [8.3, -8.6], [9.5, -7.7]], rise, 0.42, 0.035, M.hull, { s }); } else for (const l of [[[9.6, -4], [11.2, -4.4], [11.2, -6.6], [9.6, -6.6]], [[11.4, -4.6], [13, -5], [13, -6.4], [11.4, -8.6]], [[8.4, -8.8], [10.6, -8.8], [10.6, -9.9], [8.4, -10.2]]]) lay(l, rise, 0.012, M.hull, { s, cuts: [9.3], folds: [-8.45] });
    for (const z of [-3.9, -5.4, -7.1]) bar([8.6 * s, rise(9.3, z) - 0.5, z], [8.6 * s, up(8.6) - 0.1, z - 0.3], 0.16, 0.2, M.steel); for (const [x, z] of [[9.6, -3.2], [11.4, -4.1]]) { box(0.5, 0.35, 0.4, x * s, up(x) + 0.2, z + 0.6, M.dark, { bevel: 0.04 }); box(0.3, 0.1, 0.3, x * s, up(x) + 0.42, z + 0.6, M.lamp); bar([x * s, up(x) + 0.2, z + 0.4], [(x + 0.2) * s, rise(x, z) - 0.15, z - 0.7], 0.12, 0.12, M.steel); }
    slot(12.7 * s, rise(12.7, -5.5) + 0.03, -5.5, 0.24, 0.62, [0, 0, -0.42 * s]); box(0.1, 0.12, 0.5, 14.88 * s, -2.2, -4.4, s > 0 ? M.navRed : M.navGreen);
    // Rods between wing and nacelle.
    slab([[-1.1, up(8.05) + 0.1], [-1.5, up(8.05) + 0.42], [-8.3, up(8.05) + 0.42], [-8.3, up(8.05) - 0.05], [-1.3, up(8.05) - 0.05]], 7.85 * s, 8.35 * s, M.dark, { bevel: 0.05 }); slab([[-4.8, 0.12], [-5.4, 0.3], [-11.0, 0.3], [-11.0, -0.0], [-5, -0.05]], 7.05 * s, 7.28 * s, M.dark, { bevel: 0.04 }); for (let k = 0; k < 8; k++) box(0.24, 0.03, 0.1, 7.17 * s, 0.31, -5.5 - k * 0.27, k % 2 ? M.amber : M.black);
  });

  // MARK: Nacelles
  both((s) => {
    const zf = inferno || s < 0 ? -1.8 : -2.7, X = (l) => l.map(([x, y]) => [x, y]);
    const pod = body(M.dark, [[zf, ...X([[2.5, 1.25], [3.0, 1.4], [5.2, 0.75], [5.9, 0.35], [5.9, -0.1], [2.5, -0.1]])], [zf - 1.15, ...X([[2.2, 1.85], [3.2, 1.95], [5.3, 1.05], [6.6, 0.0], [6.6, -0.35], [2.4, -0.3]])], [-5.3, ...X([[2.0, 2.5], [3.35, 2.62], [5.3, 1.4], [6.65, 0.0], [6.65, -0.5], [2.4, -0.4]])], [-9.6, ...X([[2.0, 2.5], [3.35, 2.62], [5.3, 1.4], [6.65, 0.0], [6.65, -0.5], [2.4, -0.4]])], [-11.6, ...X([[2.0, 2.45], [3.35, 2.55], [5.2, 1.35], [5.9, 0.4], [5.9, -0.4], [2.4, -0.4]])]], { s });
    // Cap plate, red line, ribs, equipment recess.
    sheet([[1.85, zf - 2.6], [2.3, zf - 1.4], [3.4, zf - 1.4], [3.4, -11.6], [2.1, -11.6], [1.85, -11.2]], (x, z) => Math.min(2.74, 2.74 + (z + 5.3) * -0.0 - Math.max(0, z + 5.3) * 0.21), (x, z) => Math.min(2.6, 2.6 - Math.max(0, z + 5.3) * 0.21), M.shade, { s, folds: [-5.3] }); bar([1.88 * s, 2.72, -5.3], [1.88 * s, 2.72, -11.2], 0.05, 0.05, M.trim); for (let k = 0; k < 10; k++) box(0.16, 0.12, 0.16, 3.4 * s, 2.6, -6.6 - k * 0.42, M.black);
    patch(pod, 1, [[-7.9, 0.2], [-7.9, 0.85], [-11.4, 0.85], [-11.4, 0.2]], 0.03, M.black, { s }); patch(pod, 1, [[-8.05, 0.3], [-8.05, 0.75], [-9.0, 0.75], [-9.0, 0.3]], 0.12, M.shade, { s }); patch(pod, 1, [[-8.15, 0.4], [-8.15, 0.65], [-8.6, 0.65], [-8.6, 0.4]], 0.16, M.black, { s }); patch(pod, 1, [[-9.2, 0.15], [-9.2, 0.8], [-9.4, 0.8], [-9.4, 0.15]], 0.15, M.trim, { s }); patch(pod, 1, [[-9.6, 0.25], [-9.6, 0.8], [-11.2, 0.8], [-11.2, 0.25]], 0.12, M.shade, { s }); patch(pod, 1, rect(-9.8, -11.0, 0.42, 0.6), 0.16, M.dark, { s });
    patch(pod, 2, [[-3.9, 0.15], [-3.9, 0.75], [-4.8, 0.95], [-4.8, 0.15]], 0.03, M.black, { s }); for (let k = 0; k < 7; k++) stripe(pod, 2, [[-3.98 - k * 0.12, 0.2], [-3.98 - k * 0.12, 0.8]], 0.04, M.shade, { s, h: 0.07 }); plates(pod, 1, -3.2, -7.6, { s, rows: [0.05, 0.95], step: 1.6, chance: 0.5, material: M.dark });
    if (inferno) for (let k = 0; k < 5; k++) for (const [a, b] of [[0.08, 0.47], [0.53, 0.92]]) { const z = -2.75 - k * 0.86; patch(pod, 1, rect(z, z - 0.74, a, b), 0.08, M.shade, { s }); patch(pod, 1, rect(z - 0.12, z - 0.5, a + 0.08, b - 0.08), 0.13, M.dark, { s }); patch(pod, 1, rect(z - 0.66, z - 0.72, a, b), 0.12, M.trim, { s }); }
    else if (s < 0) { patch(pod, 1, rect(-2.9, -6.7, 0.1, 0.9), 0.02, M.black, { s }); for (const u of [0.3, 0.68]) { const a = pod.at(1, -3.0, u, s), b = pod.at(1, -5.6, u, s); bar([a[0], a[1] + 0.05, a[2]], [b[0], b[1] + 0.05, b[2]], 0.5, 0.3, M.shade); for (let k = 0; k < 16; k++) { const p = mix(a, b, k / 15); box(0.62, 0.42, 0.07, p[0], p[1] + 0.08, p[2], k % 3 ? M.steel : M.dark, { turn: [0, 0, -0.55 * s], bevel: 0.02 }); } } }
    for (let k = 0; k < 6; k++) box(0.5, 0.05, 0.1, 2.85 * s, 1.3 + k * 0.1, zf - 0.1 - k * 0.17, M.steel);
    // Pale side armour, launcher muzzles.
    raise([[7.05, 0.02, -4.9], [5.4, 1.42, -7.5], [5.4, 1.42, -11.75], [6.1, 0.8, -11.75], [7.1, 0.02, -9.7]].map(([x, y, z]) => [x * s, y, z]), [s * 0.7, 0.72, 0], 0.1, M.hull, { base: 0.12, bevel: 0.03 }); slab([[-5, 0.05], [-9.7, 0.05], [-9.6, -0.45], [-5.6, -0.45]], 6.9 * s, 7.12 * s, M.hull, { bevel: 0.03 }); slot(6.3 * s, 0.75, -8.7, 0.22, 0.6, [0, 0, -0.72 * s]); for (let k = 0; k < 7; k++) cylinder(0.09, 0.08, (6.0 + (k % 4) * 0.17 + (k > 3 ? 0.08 : 0)) * s, k > 3 ? -0.02 : 0.15, -11.0, M.hot, 'z', { segments: 12 }); box(0.95, 0.75, 1.4, 6.25 * s, 0.02, -10.35, M.dark, { bevel: 0.05 });
    // Twin exhaust.
    const a = [3.28 * s, 1.72], b = [4.32 * s, 1.0]; C.capsule(a, b, [[-11.4, 1.12], [-12.0, 1.2], [-12.9, 1.2], [-13.35, 1.14], [-13.5, 1.05]], M.dark); C.nozzles(a, b, 1.05, -13.51, 2, { depth: 0.6 }); for (const z of [-11.75, -12.7]) C.capsule(a, b, [[z, 1.2], [z - 0.02, 1.25], [z - 0.12, 1.25], [z - 0.14, 1.2]], M.shade); for (const z of [-11.95, -12.3]) bar([4.9 * s, 1.75, z], [4.9 * s, 1.75, z - 0.2], 0.12, 0.3, M.steel);
    // Underside machinery.
    box(2.4, 0.25, 3.6, 4.4 * s, -0.55, -9.6, M.dark, { bevel: 0.05 }); for (const [x, w, l, z] of [[3.4, 0.36, 3.4, -9.9], [4.7, 0.36, 1.8, -10.6]]) { box(w * 1.6, 0.2, l * 1.08, x * s, -0.72, z, M.steel, { bevel: 0.04 }); box(w * 0.7, 0.22, l * 0.9, x * s, -0.74, z, M.lamp); } box(1.5, 0.16, 1.3, 4.9 * s, -0.7, -7.6, M.shade, { bevel: 0.05 }); for (let k = 0; k < 5; k++) box(0.42, 0.2, 0.36, 5.8 * s, -0.7, -6.6 - k * 0.55, M.steel, { bevel: 0.03 });
  });

  // MARK: Aft block
  box(3.8, 2.0, 4.2, 0, 0.75, -10.1, M.dark, { bevel: 0.08 }); box(1.9, 1.9, 4.0, 0, -0.95, -9.4, M.dark, { bevel: 0.1 });
  both((s) => { for (const x of [0.45, 1.75]) box(0.22, 2.5, 4.3, x * s, 0.7, -10.2, M.shade, { bevel: 0.04 }); box(0.75, 0.12, 3.6, 1.1 * s, 1.86, -9.9, M.steel, { bevel: 0.03 }); for (let k = 0; k < 3; k++) box(0.55, 0.12, 0.7, 1.1 * s, 1.93, -8.6 - k * 1.3, k === 1 ? M.black : M.shade, { bevel: 0.03 }); for (let k = 0; k < 4; k++) box(0.6, 0.1, 0.1, 1.1 * s, 1.6 - k * 0.22, -12.3, M.steel); cylinder(0.2, 0.5, 1.1 * s, 0.3, -12.2, M.steel, 'x', { segments: 16 }); box(0.4, 1.0, 0.3, 1.1 * s, 0.2, -12.15, M.steel, { bevel: 0.04 }); box(0.6, 0.55, 2.2, 1.85 * s, 1.0, -11, M.steel, { bevel: 0.05 }); });
  box(4.0, 0.22, 0.3, 0, 1.6, -12.3, M.hull, { bevel: 0.05 }); box(0.8, 0.3, 0.1, 0, 1.25, -12.25, M.lamp); box(0.8, 0.35, 0.1, 0, 0.75, -12.25, M.steel); for (let k = 0; k < 4; k++) box(0.09, 0.1, 3.6, -0.24 + k * 0.16, 1.86, -10, k % 2 ? M.steel : M.black); box(1.1, 0.9, 0.12, 0, -1.0, -11.42, M.shade, { bevel: 0.03 }); for (let k = 0; k < 3; k++) box(0.9, 0.05, 0.05, 0, -0.75 - k * 0.22, -11.5, M.steel); box(0.5, 0.1, 3, 0, -1.95, -9.4, M.steel, { bevel: 0.03 }); for (const x of [-0.45, 0.45]) box(0.2, 0.12, 3, x, -1.93, -9.4, M.lamp);

  // MARK: Gun, starboard
  { const g = -4.1, y = 0.72;
    box(1.7, 0.7, 5.2, g, 0.35, 0.8, M.dark, { bevel: 0.08 }); for (const z of [2.6, -0.8]) box(2.1, 0.5, 0.7, g, 0.15, z, M.shade, { bevel: 0.06 });
    if (inferno) {
      prism([[g - 0.7, 0.35], [g - 0.75, 0.95], [g - 0.35, 1.3], [g + 0.35, 1.3], [g + 0.75, 0.95], [g + 0.7, 0.35]], -0.9, 6.3, M.shade, { bevel: 0.06 }); raise([[-0.45, -0.4], [-0.75, 1.2], [-0.62, 6.0], [0.62, 6.0], [0.75, 1.2], [0.45, -0.4]].map(([x, z]) => [g + x, 1.3, z]), [0, 1, 0], 0.08, M.hull); for (const [e, z] of [[-0.72, 5.8], [0.72, 2.8]]) bar([g + e, 1.0, z], [g + e, 1.0, z - 2.4], 0.06, 0.2, e < 0 ? M.trim : M.dark); cylinder(0.62, 1.1, g, 0.95, -0.2, M.pale, 'x', { segments: 28 }); cylinder(0.64, 0.1, g, 0.95, -0.2, M.steel, 'x', { segments: 28 }); bar([g - 0.1, 0.9, -0.7], [g - 0.6, 1.3, -2.0], 0.4, 0.3, M.steel);
      for (const [z, l, r, m] of [[6.7, 0.5, 0.74, M.dark], [7.15, 0.3, 0.8, M.steel], [7.6, 0.5, 0.7, M.dark], [8.0, 0.25, 0.76, M.steel]]) cylinder(r, l, g, y, z, m, 'z', { segments: 30 }); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3, x = g + Math.cos(a) * 0.42, v = y + Math.sin(a) * 0.42; cylinder(0.17, 5.4, x, v, 10.6, k % 2 ? M.shade : M.dark, 'z', { segments: 14 }); cylinder(0.11, 0.06, x, v, 13.31, M.black, 'z', { segments: 12 }); box(0.3, 0.1, 0.6, x, v, 12.6, M.steel, { turn: [0, 0, a + Math.PI / 2], bevel: 0.02 }); } cylinder(0.24, 5, g, y, 10.4, M.black, 'z', { segments: 12 }); for (const z of [9.4, 11.2]) cylinder(0.56, 0.16, g, y, z, M.dark, 'z', { segments: 24 });
    } else {
      const oct = (w, h, z) => [[w * 0.55, h], [w, h * 0.55], [w, -h * 0.55], [w * 0.55, -h], [-w * 0.55, -h], [-w, -h * 0.55], [-w, h * 0.55], [-w * 0.55, h]].map(([a, b]) => [g + a, y + b, z]); skin([oct(0.72, 0.62, -1.4), oct(0.8, 0.7, 0), oct(0.78, 0.66, 5), oct(0.66, 0.5, 9), oct(0.48, 0.36, 13.1), oct(0.4, 0.3, 13.45)].map((r) => [...r, r[0]]), M.dark, { crease: 15 });
      for (const e of [-1, 1]) { bar([g + 0.3 * e, y + 0.62, 5.2], [g + 0.2 * e, y + 0.36, 13.0], 0.28, 0.12, M.shade); for (let k = 0; k < 20; k++) { const t = k / 20; box(0.1, 0.5 - t * 0.2, 0.12, g + (0.76 - t * 0.28) * e, y, 5.4 + k * 0.36, M.black, { turn: [0, -0.04 * e, 0] }); } box(0.06, 0.07, 0.4, g + 0.53 * e, y - 0.05, 12.0, M.hot); bar([g + 0.6 * e, y - 0.4, 4], [g + 0.42 * e, y - 0.28, 12.8], 0.12, 0.14, M.shade); } bar([g, y + 0.6, 5.1], [g, y + 0.4, 12.0], 0.06, 0.06, M.hot); box(0.5, 0.36, 0.1, g, y, 13.46, M.black);
      const sh = (l, h, m) => raise(l.map(([x, z]) => [g + x, y + 0.7, z]), [0, 1, 0], h, m); sh([[0.75, 5.7], [0.9, 5.4], [0.9, -0.9], [0.5, -1.45], [-0.3, -1.1], [-0.6, -0.3], [-0.6, 3.2], [0.0, 4.4], [0.35, 5.0]], 0.12, M.hull); sh([[-0.6, 2.7], [-0.6, 0.3], [-0.85, 0.5], [-0.85, 2.5]], 0.1, M.hull); sh([[0.0, 4.7], [0.35, 5.2], [-0.3, 4.4], [-0.55, 3.6]], 0.08, M.hull); sh([[0.1, 0.3], [0.1, -0.8], [-0.3, -0.7], [-0.4, 0.3]], 0.15, M.dark); sh([[0.45, 4.4], [0.15, 4.3], [-0.2, 3.8], [0.45, 3.6]], 0.15, M.dark); for (const z of [1.3, 0.9]) cylinder(0.07, 0.06, g - 0.2, y + 0.84, z, M.black, 'y', { segments: 12 }); box(0.1, 0.4, 4.6, g + 0.88, y + 0.45, 2.4, M.hull, { bevel: 0.03 }); for (let k = 0; k < 3; k++) box(0.4, 0.2, 0.3, g - 0.95, y + 0.5, 1.2 - k * 0.55, M.dark, { turn: [0, 0.3, 0.3] }); lathe([[0.12, -0.03], [0.17, 0], [0.12, 0.03], [0.09, 0]], g + 0.98, y + 0.3, 2.0, M.steel, 'x', { segments: 16 });
    } }

  // MARK: Landing gear
  const GROUND = -3.75; C.leg('Gear_F', 0, -1.25, 6.0, GROUND, 0.62, { pale: M.shade }); C.leg('Gear_R', 3.4, -1.5, -3.0, GROUND, 0.75, { pale: M.shade }); C.leg('Gear_L', -3.4, -1.5, -3.0, GROUND, 0.75, { pale: M.shade }); moving.push('Gear_F', 'Gear_R', 'Gear_L');

  return bake(THREE, root, { moving, share: { Gear_L: 'Gear_R' }, noShadow: ['Glass', 'Lamp', 'Hot', 'Screen', 'Display', 'NavRed', 'NavGreen'], maxEdge: 2, uv: (material, p, n) => boxMap(p, n) });
}

export const buildAresIon = (THREE) => build(THREE, false);
export const buildAresInferno = (THREE) => build(THREE, true);
