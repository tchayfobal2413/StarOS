// Original Tumbril Storm, modelled by hand from public views (above, side, front, rear). No game asset is used;
// the inside, seldom shown, isn't modelled.
//
// Units: metres. Nose toward +Z, up = +Y, ground at y = 0, port = +X. About 10.3 × 7.6 × 3.5 m.
// Named nodes for the app: "Link" (one track link, repeated along the four paths of the .json), "Road_…" and
// "Idle_…" (wheels of the tracks, turning about X).
//
// buildStorm: sand paint, twin gun turret. buildStormAA: green paint, missile launcher.

import { bake } from '../asgard/detail.js';
import { drake } from '../asgard/drake.js';
import { ground } from '../asgard/ground.js';
import { pipes } from '../asgard/pipes.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

export const buildStorm = (T) => build(T, false);
export const buildStormAA = (T) => build(T, true);

function build(THREE, aa) {
  const M = hullPaint(THREE, aa ? { hull: 0x636d5d, shade: 0x3c4038, dark: 0x292c2b, trim: 0xc8361c } : { hull: 0xb5a98a, shade: 0x7d725f, dark: 0x2c2d2f, trim: 0xc8501c });
  const flat = (name, color, extra) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.25, roughness: 0.7, ...extra });
  M.tyre = flat('Tyre', 0x3c3d3e, { metalness: 0.6, roughness: 0.45 }); M.pad = flat('Pad', 0x2b2927); M.band = flat('Band', aa ? 0xa9ada8 : 0x9c9c99, { metalness: 0.35, roughness: 0.5 }); M.hot = flat('Ember', 0xff3a18, { emissive: 0xff2a10, emissiveIntensity: 1.2 });
  const root = new THREE.Group(); root.name = 'TumbrilStorm';
  const K = hullKit(THREE, root, M), { body, patch, rect, stripe, raise, box, bar, both, slab, prism, cylinder, skin } = K;
  const G = ground(THREE, K, M), { rod, turned: lathe } = G, C = drake(THREE, K, M), { hose } = pipes(THREE, K, M);
  const up = [0, 1, 0], thin = { bevel: 0.012 }, line = (p) => (z) => { for (let i = 0; i + 1 < p.length; i++) if (z <= p[i][0] && z >= p[i + 1][0]) return p[i][1] + ((z - p[i][0]) / (p[i + 1][0] - p[i][0])) * (p[i + 1][1] - p[i][1]); return z > p[0][0] ? p[0][1] : p.at(-1)[1]; };

  // MARK: Tracks
  G.link(0.45, 0.21, 0.09, { z: 6.4, pad: M.pad });
  const roads = [], idles = [];
  both((s) => {
    const x = 2.55 * s, q = s > 0 ? 'L' : 'R';
    [3.85, 3.05, 2.25, -1.9, -2.66, -3.42, -4.18].forEach((z, i) => { roads.push(`Road_${q}${i}`); G.roadWheel(roads.at(-1), x, 0.39, z, 0.27, 0.3, { rim: M.steel, tyre: M.black }); box(0.8, 0.12, 0.16, x, 0.72, z + 0.05, M.dark); });
    [[0.95, 4.72], [0.85, 1.7], [1.42, -4.72], [0.95, -1.15]].forEach(([y, z], i) => { idles.push(`Idle_${q}${i}`); G.roadWheel(idles.at(-1), x, y, z, 0.27, 0.27, { rim: M.shade, tyre: M.dark }); });
    for (const [z0, z1, y0, y1] of [[4.4, 1.9, 0.6, 1.3], [-1.3, -4.4, 0.6, 1.5]]) box(0.5, y1 - y0, z0 - z1, x, (y0 + y1) / 2, (z0 + z1) / 2, M.black);
  });

  // MARK: Track pods
  const F = { T: line([[4.95, 1.05], [4.75, 1.22], [4.2, 1.56], [3.0, 1.95], [1.5, 2.12], [0.2, 2.3]]), B: line([[4.95, 0.62], [4.7, 0.5], [3.75, 0.26], [2.4, 0.26], [1.95, 0.75], [1.5, 1.12], [0.2, 1.2]]), O: line([[4.95, 3.1], [4.1, 3.36], [2.2, 3.78], [1.9, 3.74], [1.5, 3.5], [0.2, 3.14]]), I: line([[4.95, 1.9], [3.9, 1.7], [2.7, 1.62], [1.5, 1.86], [0.2, 2.0]]), Z: [4.95, 4.7, 4.1, 3.75, 3.0, 2.4, 1.95, 1.5, 0.2] };
  const A = { T: line([[1.2, 2.12], [0, 2.38], [-1.9, 2.66], [-2.6, 2.44], [-3.4, 2.12], [-4.7, 1.72], [-4.98, 1.5]]), B: line([[1.2, 1.5], [0.2, 1.4], [-0.4, 1.0], [-2.15, 0.42], [-4.3, 0.42], [-4.98, 1.2]]), O: line([[1.2, 2.75], [0, 3.2], [-1.5, 3.56], [-2.1, 3.66], [-4.0, 3.55], [-4.3, 3.35], [-4.98, 3.06]]), I: line([[1.2, 2.1], [0, 1.66], [-1.2, 1.46], [-2.4, 1.66], [-3.9, 1.5], [-4.98, 1.88]]), Z: [1.2, 0.2, -0.4, -1.5, -1.9, -2.15, -2.6, -3.4, -4.0, -4.3, -4.7, -4.98] };
  const drop = 0.24, face = (Q, z, y, d = 0) => [Q.O(z) + d, y, z];
  both((s) => {
    const side = (p) => [p[0] * s, p[1], p[2]];
    for (const Q of [F, A]) {
      skin(Q.Z.map((z) => { const t = Q.T(z), b = Q.B(z), o = Math.max(Q.O(z), 3.06), h = t - b, a = Math.min(drop, h * 0.3), c = Math.min(0.32, h * 0.35); return [[3.02, t], [3.02 + (o - 3.02) * 0.5, t - 0.03], [o, t - a], [o + 0.02, (t - a + b + c) / 2], [o, b + c], [o - (o - 3.02) * 0.35, b], [3.02, b]].map((p) => side([p[0], p[1], z])); }), M.hull, { crease: 16 });
      skin(Q.Z.map((z) => { const t = Q.T(z), b = Q.B(z), i = Math.min(Q.I(z), 2.0), a = Math.min(0.3, (t - b) * 0.35); return [[2.08, t], [i + 0.18, t - 0.04], [i, t - a], [i, b + a], [i + 0.2, b], [2.08, b]].map((p) => side([p[0], p[1], z])); }), M.hull, { crease: 16 });
    }
    const over = (Q, z0, z1, h, m, n = 5) => skin(Array.from({ length: n + 1 }, (_, k) => { const z = z0 + ((z1 - z0) * k) / n, t = Q.T(z) + h; return [[2.02, t], [3.08, t], [3.08, t - 0.2 - h], [2.02, t - 0.2 - h]].map((p) => side([p[0], p[1], z])); }), m, { crease: 16 });
    over(F, 3.45, 0.2, 0.0, M.hull, 6); over(A, 1.2, -2.72, 0.0, M.hull, 8);
    // Dark housings over the ends of the tracks, their folded steps.
    over(F, 4.35, 3.4, 0.05, M.dark); over(A, -2.7, -3.75, 0.06, M.dark, 4); over(F, 3.4, 2.65, 0.04, M.hull, 2);
    for (const [Q, z0, z1] of [[F, 4.05, 3.65], [A, -2.95, -3.35]]) { const q = (x, z, d) => [x * s, Q.T(z) + d, z]; raise([q(2.3, z0, 0.06), q(2.8, z0, 0.06), q(2.8, z1, 0.06), q(2.3, z1, 0.06)], up, 0.05, M.shade); }
    { const g = G.at(null, 2.55 * s, F.T(3.7) + 0.18, 3.72, [-0.35, 0, 0]); box(0.6, 0.26, 0.06, 0, 0, 0, M.dark, { parent: g }); for (const x of [-0.2, 0, 0.2]) box(0.04, 0.2, 0.02, x, 0, 0.035, M.black, { parent: g }); for (const x of [-0.2, 0.2]) bar([x, -0.1, 0.02], [x, -0.18, 0.45], 0.03, 0.03, M.steel, { parent: g }); }
    { const g = G.at(null, 2.55 * s, A.T(-4.1) + 0.24, -4.05, [0.22, 0, 0]); box(0.6, 0.3, 0.06, 0, 0, 0, M.dark, { parent: g }); for (const x of [-0.22, -0.11, 0, 0.11, 0.22]) box(0.03, 0.22, 0.02, x, 0, -0.035, M.black, { parent: g }); for (const x of [-0.2, 0.2]) bar([x, -0.1, 0], [x, -0.2, 0.55], 0.03, 0.03, M.steel, { parent: g }); }
    box(0.3, 0.05, 0.05, 2.55 * s, A.T(-3.75) + 0.02, -3.78, M.hot);

    // Armour plates of the sides: dark joint, plate, its inner panel, pale bands.
    const plate = (Q, pts, m, h, d = 0, k = 1) => { const c = K.mean(pts.map(([z, y]) => [z, y, 0])); raise(pts.map(([z, y]) => { const Z = c[0] + (z - c[0]) * k, Y = c[1] + (y - c[1]) * k; return side(face(Q, Z, Y, d)); }), [s, 0, 0], h, m, { base: 0.16 }); };
    const P1 = [[4.55, 1.02], [4.1, 1.32], [3.0, 1.66], [2.3, 1.72], [2.02, 1.5], [2.02, 1.08], [2.6, 0.62], [3.9, 0.66], [4.5, 0.8]], P2 = [[-0.02, 1.98], [-1.85, 2.34], [-2.35, 2.16], [-4.08, 1.56], [-3.8, 0.82], [-2.3, 0.78], [-0.75, 1.2], [-0.02, 1.52]];
    plate(F, P1, M.dark, 0.03, 0, 1.03); plate(F, P1, M.shade, 0.07, 0, 0.95); plate(F, P1, M.shade, 0.1, 0, 0.8); raise([[3.05, 1.55], [2.99, 1.55], [2.99, 1.25], [3.6, 0.9], [3.6, 0.95], [3.05, 1.27]].map(([z, y]) => side(face(F, z, y, 0.1))), [s, 0, 0], 0.02, M.band, { bevel: 0 });
    plate(A, P2, M.dark, 0.03, 0.09, 1.03); plate(A, P2, M.shade, 0.07, 0.09, 0.95); plate(A, P2, M.shade, 0.1, 0.09, 0.86);
    const topOf = line([[0, 1.9], [-1.8, 2.2], [-2.3, 2.02], [-3.9, 1.5]]), low = line([[0, 1.55], [-0.8, 1.3], [-2.3, 0.92], [-3.75, 0.96]]);
    for (const [z, w, y] of [[-0.42, 0.34, 1.78], [-1.02, 0.42, 1.82], [-1.72, 0.42, 2.12], [-2.5, 0.42, 1.86], [-3.22, 0.36, 1.62]]) { const y0 = Math.min(y, topOf(z) - 0.02), z1 = z - (y0 - low(z - 0.4)) * 0.52, y1 = low(z1); raise([[z, y0], [z - w, Math.min(y0, topOf(z - w) - 0.02)], [z1 - w, Math.max(y1, low(z1 - w))], [z1, y1]].map(([a, b]) => side(face(A, a, b, 0.185))), [s, 0, 0], 0.014, M.band, { bevel: 0 }); }
    // Link panel between the pods, rams, shackles, vents.
    raise([[1.72, 2.02], [0.32, 2.12], [0.3, 1.3], [1.55, 1.28], [1.78, 1.5]].map(([z, y]) => side([F.O(z) + 0.0, y - 0.02, z])), [s, 0, 0], 0.05, M.hull); for (const [y, z] of [[1.88, 0.62], [1.52, 0.65]]) { rod(side([3.32, y, z + 0.22]), side([3.24, y + 0.05, z - 0.22]), 0.03, M.dark); rod(side([3.3, y + 0.02, z + 0.02]), side([3.22, y + 0.06, z - 0.26]), 0.018, M.steel); } raise([[1.5, 1.66], [1.32, 1.66], [1.32, 1.46], [1.5, 1.46]].map(([z, y]) => side([F.O(z) + 0.05, y, z])), [s, 0, 0], 0.02, M.shade, thin);
    for (let i = 0; i < 8; i++) { raise([[0.22, 1.98 - i * 0.055], [0.12, 1.99 - i * 0.055], [0.12, 1.965 - i * 0.055], [0.22, 1.955 - i * 0.055]].map(([z, y]) => side([3.2, y, z])), [s, 0, 0], 0.03, M.band, { bevel: 0 }); } for (const z of [1.55, 0.85]) lathe([[0.035, -0.015], [0.055, -0.015], [0.055, 0.015], [0.035, 0.015]], side([F.O(z) + 0.06, 0, 0])[0], 1.32, z, M.steel, 'x', { segments: 12 });
    // Top plates, joints, tubes, smoke launchers, mirrors.
    const lay = (Q, pts, h, m) => raise(pts.map(([x, z]) => side([x, Q.T(z), z])), up, h, m);
    lay(F, [[2.15, 2.6], [2.95, 2.6], [3.3, 2.0], [2.9, 1.0], [2.2, 1.7]], 0.04, M.hull); lay(A, [[2.1, 0.35], [2.65, 0.4], [3.0, -1.0], [2.95, -1.85], [2.1, -1.2]], 0.045, M.hull); lay(A, [[1.72, -0.4], [2.02, -0.2], [2.02, -1.6], [1.72, -1.5]], 0.05, M.hull); lay(A, [[2.3, 0.0], [2.4, 0.0], [2.4, -0.8], [2.3, -0.8]], 0.08, M.dark); C.louvre(2.25 * s, A.T(1.1) + 0.06, 1.05, 0.5, 0.26, 5, [0.2, 0, 0], M.shade);
    const tube = (Q, pts) => hose(pts.map(([x, z, d = 0.07]) => side([x, Q.T(z) + d, z])), 0.028, M.steel); tube(F, [[2.12, 2.3], [2.2, 2.62], [2.75, 2.75], [3.0, 2.6]]); tube(F, [[2.15, 2.25], [2.5, 1.9], [2.75, 1.35, 0.1]]); tube(A, [[2.2, 0.85], [2.5, 0.75], [2.3, 0.4], [1.9, -0.3]]); tube(A, [[2.9, -1.4], [3.2, -2.1], [3.15, -2.2]]); tube(A, [[2.1, -1.9], [1.75, -2.2], [1.72, -2.05]]);
    for (const [Q, x, z, a] of [[F, 2.95, 2.4, 0.35], [A, 2.6, -1.85, 0.3]]) { const g = G.at(null, x * s, Q.T(z) + 0.05, z, [0, -a * s, 0]), o = { parent: g }; box(0.36, 0.06, 0.34, 0, 0, 0, M.shade, o); for (const [i, k] of [[-0.08, 0.05], [0.08, 0.05], [-0.08, -0.12], [0.08, -0.12]]) { const c = cylinder(0.055, 0.26, i, 0.12, k, M.dark, 'z', { parent: g, segments: 14 }); c.rotation.x = Math.PI / 2 - 0.75; } }
    { const p = side([1.95, F.T(2.75) + 0.12, 2.72]); box(0.24, 0.22, 0.06, ...p, M.dark, { turn: [-0.5, -0.5 * s, 0] }); const q = side([2.85, F.T(1.3) + 0.12, 1.3]); box(0.16, 0.06, 0.42, ...q, M.dark, { turn: [0.3, 0.4 * s, 0] }); const r = side([2.1, A.T(-2.35) + 0.12, -2.35]); box(0.24, 0.22, 0.06, ...r, M.dark, { turn: [0.6, 0.4 * s, 0] }); }
    // Rear outer duct, inner flank with its red mark.
    hose([[3.5, -3.55, 1.95], [3.62, -3.75, 1.7], [3.58, -4.35, 1.62], [3.4, -4.72, 1.35], [3.34, -4.6, 0.95], [3.46, -4.2, 0.8]].map(([x, z, y]) => side([x, y, z])), 0.075, M.shade); for (const z of [-3.95, -4.25]) box(0.05, 0.24, 0.04, side([3.64, 0, 0])[0], 1.62, z, M.dark); raise([[A.I(-3.6) - 0.0, 1.62, -3.6], [A.I(-4.4), 1.4, -4.4], [A.I(-4.4), 1.33, -4.4], [A.I(-3.6), 1.55, -3.6]].map((p) => side(p)), [-s, 0, 0], 0.02, M.trim, { bevel: 0 });
    box(0.02, 0.12, 0.34, side([F.O(2.9) + 0.02, 0, 0])[0], 0.5, 3.0, M.band, thin); for (const z of [-1.2, -1.32]) box(0.02, 0.035, 0.45, side([A.O(z) + 0.02, 0, 0])[0], 0.92 + (z + 1.2) * 0.4, z, M.band, { turn: [-0.35, 0, 0] });
    // Arms to the hull.
    for (const z of [3.0, -3.0]) { bar([1.0 * s, 0.85, z], [1.85 * s, 0.85, z], 0.26, 0.4, M.dark); rod([1.05 * s, 1.1, z + 0.3], [1.8 * s, 0.9, z + 0.3], 0.07, M.steel); } bar([1.3 * s, 1.55, 1.3], [2.1 * s, 1.75, 1.3], 0.9, 0.3, M.shade); bar([1.2 * s, 1.5, -0.4], [1.9 * s, 1.75, -0.4], 1.0, 0.3, M.shade);
  });

  // MARK: Hull
  const hull = body(M.hull, [[4.45, [0.3, 1.36], [0.95, 1.32], [1.03, 1.16], [0.95, 0.62], [0.6, 0.5]], [3.4, [0.3, 1.74], [1.08, 1.68], [1.36, 1.48], [1.3, 0.55], [0.7, 0.24]], [1.9, [0.8, 2.12], [1.4, 2.0], [1.72, 1.78], [1.58, 0.75], [0.8, 0.24]], [0, [0.9, 2.32], [1.25, 2.14], [1.5, 1.95], [1.4, 0.8], [0.8, 0.28]], [-2.6, [0.88, 1.92], [1.12, 1.9], [1.26, 1.76], [1.2, 0.8], [0.7, 0.38]], [-3.3, [0.5, 1.66], [0.62, 1.62], [0.7, 1.5], [0.62, 0.95], [0.4, 0.62]]], { sym: true });
  const top = line([[4.45, 1.36], [3.4, 1.74], [1.9, 2.12], [0, 2.32], [-2.6, 1.92], [-3.3, 1.66]]);
  const cab = body(M.hull, [[3.15, [0.3, 1.9], [0.62, 1.84], [0.72, 1.7]], [1.75, [0.55, 2.44], [0.88, 2.34], [1.08, 1.95]], [-0.45, [0.6, 2.52], [0.92, 2.44], [1.1, 2.0]]], { sym: true });
  both((s) => {
    patch(hull, 0, [[4.2, 0.1], [3.45, 0.06], [3.45, 0.95], [4.2, 0.95]], 0.05, M.hull, { s }); raise([[0.42 * s, 1.44, 4.28], [0.88 * s, 1.41, 4.25], [1.0 * s, 1.66, 3.55], [0.5 * s, 1.72, 3.48]], up, 0.06, aa ? M.shade : M.band); patch(hull, 1, [[3.3, 0.1], [2.0, 0.1], [2.0, 0.9], [3.3, 0.9]], 0.04, M.hull, { s }); patch(hull, 2, [[3.3, 0.1], [0.3, 0.1], [0.3, 0.8], [3.3, 0.75]], 0.04, M.shade, { s }); patch(hull, 2, [[-0.3, 0.1], [-2.5, 0.1], [-2.5, 0.75], [-0.3, 0.8]], 0.04, M.dark, { s });
    patch(cab, 0, [[3.0, 0.1], [1.85, 0.05], [1.85, 0.9], [2.85, 0.9]], 0.04, M.hull, { s }); patch(cab, 1, rect(1.6, -0.35, 0.05, 0.95), 0.03, M.hull, { s }); stripe(cab, 0, [[1.6, 0.6], [1.0, 0.6]], 0.03, M.black, { s, h: 0.03 }); stripe(cab, 1, [[2.5, 0.3], [2.05, 0.3]], 0.04, M.black, { s, h: 0.05 }); box(0.12, 0.05, 0.2, 0.55 * s, 2.5, 1.25, M.dark); box(0.09, 0.09, 0.05, 0.2 * s, 2.42, 1.86, M.lamp);
    // Lamp housings front and rear.
    for (const [z, d, m, x] of [[4.5, 1, M.lamp, 0.7], [-3.15, -1, M.hot, 0.78]]) {
      const g = G.at(null, x * s, 0.93, z, [0, d < 0 ? Math.PI - 0.32 * s : 0.0, 0]), o = { parent: g }; box(0.62, 0.78, 0.22, 0, 0, 0, M.hull, { ...o, bevel: 0.05 }); box(0.44, 0.66, 0.12, 0, 0, 0.1, M.shade, { ...o, bevel: 0.03 }); for (const k of [-1, 1]) { box(0.26, 0.05, 0.04, 0, k * 0.26, 0.18, m, o); box(0.34, 0.12, 0.05, 0, k * 0.29, 0.14, M.dark, o); bar([k * 0.26, -0.3, 0.14], [k * 0.26, 0.3, 0.14], 0.05, 0.06, M.hull, o); } for (let i = 0; i < 4; i++) box(0.045, 0.14, 0.02, -0.12 + i * 0.08, 0.06, 0.17, i % 2 ? M.dark : M.band, { ...o, turn: [0, 0, 0.5] }); bar([-0.18, 0, 0.2], [0.18, 0, 0.2], 0.03, 0.03, M.steel, o);
    }
    // Lattice rails beside the rear deck, tubes along the edges.
    if (!aa) { for (let i = 0; i < 6; i++) { const z = -0.55 - i * 0.36, y = top(z) + 0.02; bar([1.02 * s, y, z], [1.3 * s, y - 0.08, z - 0.18], 0.05, 0.05, M.hull); bar([1.3 * s, y - 0.08, z - 0.18], [1.02 * s, y - 0.04, z - 0.36], 0.05, 0.05, M.hull); } bar([1.3 * s, top(-0.4), -0.4], [1.3 * s, top(-2.75) - 0.04, -2.75], 0.09, 0.08, M.hull); bar([1.3 * s, top(-2.75) - 0.04, -2.75], [0.66 * s, 1.68, -3.38], 0.12, 0.08, M.hull); }
    hose([[1.45, 2.95], [1.6, 2.1], [1.42, 1.0], [1.36, 0.6]].map(([x, z]) => [x * s, top(z) - 0.02, z]), 0.028, M.steel); box(0.1, 0.1, 0.46, 1.42 * s, 2.24, 0.95, M.dark); for (const z of [0.82, 1.1]) rod([1.36 * s, 2.24, z], [1.12 * s, 2.32, z], 0.025, M.steel);
  });
  raise([[-0.2, 1.42, 4.35], [0.2, 1.42, 4.35], [0.26, 1.72, 3.55], [-0.26, 1.72, 3.55]], up, 0.02, M.black); both((s) => bar([0.2 * s, 1.36, 4.5], [0.27 * s, 1.76, 3.5], 0.08, 0.1, M.hull)); for (let i = 0; i < 4; i++) box(0.3, 0.03, 0.05, 0, 1.52 + i * 0.05, 4.1 - i * 0.14, M.shade);
  raise([[-0.3, 1.24, 4.44], [0.3, 1.24, 4.44], [0.26, 0.6, 4.44], [-0.26, 0.6, 4.44]], [0, 0, 1], 0.07, M.shade); for (let i = 0; i < 4; i++) box(0.22, 0.015, 0.02, 0, 1.12 - i * 0.03, 4.52, M.black); box(0.3, 0.14, 0.03, 0, 0.7, 4.51, M.hull); raise([[-0.55, 0.5, 4.46], [0.55, 0.5, 4.46], [0.36, 0.26, 4.2], [-0.36, 0.26, 4.2]], [0, -0.4, 1], 0.06, M.shade);
  slab([[4.0, 0.3], [3.4, 0.2], [-1.6, 0.2], [-2.6, 0.45], [-2.6, 0.6], [4.0, 0.6]], -0.85, 0.85, M.shade); for (let i = 0; i < 9; i++) box(0.9 - Math.abs(i - 4) * 0.03, 0.03, 0.08, 0, 1.25 - i * 0.07, -3.28 + i * 0.02, i % 2 ? M.dark : M.shade); box(1.2, 0.07, 0.12, 0, 1.6, -3.32, M.hull);

  if (!aa) {
    // Ribbed rear deck and its two rails.
    raise([[0.8, 2.36, -0.42], [0.98, 2.12, -1.6], [0.72, 1.82, -2.85], [-0.72, 1.82, -2.85], [-0.98, 2.12, -1.6], [-0.8, 2.36, -0.42]], up, 0.03, M.dark, { base: 0.1 }); for (let i = 0; i < 7; i++) { const z = -0.55 - i * 0.3, y = top(z) + 0.09; both((s) => bar([0, y + 0.02, z - 0.14], [0.82 * s, y, z], 0.13, 0.05, i < 2 ? M.shade : M.dark)); }
    both((s) => { bar([0.44 * s, top(-1.15) + 0.2, -1.1], [0.5 * s, top(-1.6) + 0.2, -1.6], 0.09, 0.05, M.dark); bar([0.5 * s, top(-1.6) + 0.2, -1.6], [0.44 * s, top(-2.65) + 0.14, -2.65], 0.09, 0.05, M.dark); bar([0.5 * s, top(-1.6) + 0.235, -1.6], [0.46 * s, top(-2.4) + 0.19, -2.4], 0.025, 0.015, M.steel); box(0.3, 0.04, 0.3, 0.42 * s, top(-1.3) + 0.14, -1.28, M.shade); }); box(1.5, 0.05, 0.28, 0, 1.8, -2.98, M.dark);
    // Turret: ring, yoke, twin guns, drum to starboard, optics to port.
    lathe([[0, 0.1], [0.3, 0.1], [0.34, 0.06], [0.46, 0.05], [0.5, 0], [0, 0]], 0, 2.5, 0.5, M.hull, 'y', { segments: 36 }); cylinder(0.24, 0.24, 0, 2.62, 0.5, M.dark, 'y', { segments: 28 }); prism([[-0.4, 2.98], [-0.4, 2.84], [-0.2, 2.68], [0.2, 2.68], [0.4, 2.84], [0.4, 2.98], [0.32, 2.98], [0.32, 2.88], [0.16, 2.76], [-0.16, 2.76], [-0.32, 2.88], [-0.32, 2.98]], 0.34, 0.7, M.shade, { bevel: 0.02 }); both((s) => { slab([[0.72, 2.92], [0.62, 3.2], [0.36, 3.2], [0.28, 2.92]], 0.3 * s, 0.4 * s, M.shade, thin); cylinder(0.13, 0.14, 0.4 * s, 3.05, 0.5, M.steel, 'x', { segments: 24 }); });
    body(M.hull, [[1.55, [0.12, 3.16], [0.2, 3.1], [0.2, 2.96], [0.12, 2.9]], [1.2, [0.16, 3.24], [0.26, 3.16], [0.26, 2.9], [0.16, 2.84]], [0.2, [0.18, 3.28], [0.29, 3.2], [0.29, 2.9], [0.18, 2.82]], [-0.35, [0.18, 3.24], [0.27, 3.18], [0.27, 2.94], [0.16, 2.88]], [-0.7, [0.14, 3.2], [0.22, 3.18], [0.18, 3.12], [0.12, 3.08]]], { sym: true }); box(0.3, 0.05, 0.9, 0, 3.27, 0.75, M.shade); box(0.24, 0.07, 0.34, 0, 3.27, 0.0, M.dark); box(0.1, 0.03, 0.14, 0, 3.31, 0.0, M.display); box(0.34, 0.04, 0.4, 0, 3.225, -0.45, M.hull);
    both((s) => { const x = 0.14 * s; cylinder(0.105, 1.3, x, 3.05, 2.15, M.hull, 'z', { segments: 24 }); lathe([[0.075, -0.16], [0.115, -0.16], [0.12, -0.1], [0.1, 0.02], [0.075, 0.03]], x, 3.05, 2.85, M.dark, 'z', { segments: 24 }); cylinder(0.078, 0.02, x, 3.05, 2.84, M.black, 'z', { segments: 20 }); for (const [dx, dy] of [[0.09, 0.09], [0.12, -0.04], [0.0, 0.13], [0.06, -0.12]]) cylinder(0.024, 0.36, x + dx * s, 3.05 + dy, 1.62, M.dark, 'z', { segments: 10 }); cylinder(0.115, 0.16, x, 3.05, 1.5, M.dark, 'z', { segments: 20 }); });
    { const x = -0.68; cylinder(0.25, 0.72, x, 3.02, 0.66, M.hull, 'z', { segments: 32 }); for (const z of [0.28, 1.03]) lathe([[0, 0.03], [0.22, 0.03], [0.26, 0], [0.26, -0.04], [0, -0.04]].map(([r, h]) => [r, z > 0.5 ? h : -h]), x, 3.02, z, M.dark, 'z', { segments: 32 }); for (const z of [0.42, 0.66, 0.9]) lathe([[0.245, -0.02], [0.262, -0.02], [0.262, 0.02], [0.245, 0.02]], x, 3.02, z, M.shade, 'z', { segments: 32 }); box(0.2, 0.06, 0.3, x, 3.28, 0.62, M.dark); hose([[x - 0.05, 3.2, 0.25], [x, 3.3, 0.0], [x + 0.18, 3.18, -0.18], [-0.26, 3.05, -0.2]], 0.06, M.dark); }
    { const x = 0.62; box(0.22, 0.2, 0.62, x, 3.06, 0.62, M.hull, { bevel: 0.04 }); box(0.13, 0.12, 0.2, x + 0.17, 3.02, 0.55, M.shade, { bevel: 0.02 }); for (const k of [-0.05, 0.05]) cylinder(0.04, 0.04, x + k, 3.08, 0.94, M.black, 'z', { segments: 14 }); cylinder(0.05, 0.05, x + 0.17, 3.02, 0.66, M.steel, 'z', { segments: 14 }); box(0.1, 0.08, 0.2, x, 2.92, 0.75, M.dark); }
    for (let i = 0; i < 3; i++) box(0.012, 0.04, 0.12, 0.29, 3.05, 0.9 - i * 0.18, M.black);
  } else {
    // Launcher: a wedge, its front and rear tubes, open covers.
    const box8 = body(M.hull, [[0.42, [1.0, 3.3], [1.24, 3.2], [1.32, 2.95], [1.3, 2.5]], [-1.0, [1.0, 3.12], [1.26, 3.0], [1.34, 2.78], [1.3, 2.36]], [-2.2, [0.95, 2.76], [1.22, 2.66], [1.3, 2.5], [1.26, 2.08]], [-2.95, [0.8, 2.5], [1.1, 2.42], [1.2, 2.3], [1.16, 1.95]]], { sym: true }), roof = line([[0.42, 3.3], [-1.0, 3.12], [-2.2, 2.76], [-2.95, 2.5]]);
    const on = (pts, h, m) => raise(pts.map(([x, z]) => [x, roof(z), z]), up, h, m); on([[-0.62, 0.36], [0.62, 0.36], [0.8, -0.9], [-0.8, -0.9]], 0.05, M.hull); on([[-0.8, -0.95], [0.8, -0.95], [0.62, -2.15], [-0.62, -2.15]], 0.05, M.hull); on([[-0.7, -2.25], [0.7, -2.25], [0.6, -2.9], [-0.6, -2.9]], 0.04, M.hull); on([[-0.34, -0.65], [0.34, -0.65], [0.24, -1.0], [-0.24, -1.0]], 0.075, M.dark); on([[-0.28, -1.0], [0.28, -1.0], [0.2, -1.95], [-0.2, -1.95]], 0.08, M.steel); on([[-0.2, -1.05], [0.2, -1.05], [0.13, -1.85], [-0.13, -1.85]], 0.1, M.black); box(0.12, 0.12, 0.4, 0, roof(-1.4) + 0.1, -1.4, M.shade, { turn: [-0.29, 0, 0] });
    both((s) => {
      on([[0.86 * s, 0.1], [1.14 * s, 0.1], [1.14 * s, -0.95], [1.0 * s, -0.95]], 0.035, M.shade); on([[1.02 * s, -1.0], [1.14 * s, -1.0], [1.1 * s, -2.1], [0.8 * s, -2.1]], 0.035, M.shade); bar([0.68 * s, roof(0.2) + 0.06, 0.2], [0.84 * s, roof(-0.9) + 0.06, -0.9], 0.03, 0.02, M.trim); patch(box8, 2, [[0.2, 0.15], [-1.0, 0.15], [-1.0, 0.85], [0.1, 0.85]], 0.03, M.hull, { s }); for (let i = 0; i < 4; i++) { const z = -0.02 - i * 0.2, x = 1.335 + (0.42 - z) * 0.014; raise([[x * s, 2.8 - i * 0.03, z], [x * s, 2.8 - i * 0.03, z - 0.1], [(x - 0.01) * s, 2.58 - i * 0.03, z - 0.2], [(x - 0.01) * s, 2.58 - i * 0.03, z - 0.1]], [s, 0, 0], 0.03, M.band, { bevel: 0 }); }
      box(0.26, 0.3, 0.9, 1.05 * s, 2.3, -0.4, M.dark);
    });
    const tubes = (z, y, d) => { // d: 1 front, −1 rear
      const g = G.at(null, 0, y, z, [0, d > 0 ? 0 : Math.PI, 0]), h = G.at(g, 0, 0, 0, [d > 0 ? -0.1 : 0.3, 0, 0]), o = { parent: h }; box(2.5, 0.72, 0.3, 0, 0, -0.1, M.dark, { ...o, bevel: 0.03 });
      const tube = (x, v, r) => { lathe([[r * 0.8, 0], [r, 0], [r, 0.05], [r * 0.8, 0.05]], x, v, 0.05, M.steel, 'z', { parent: h, segments: 18 }); cylinder(r * 0.8, 0.02, x, v, 0.06, M.black, 'z', { parent: h, segments: 18 }); lathe([[0, 0.09], [r * 0.4, 0.02], [r * 0.4, 0], [0, 0]], x, v, 0.05, M.shade, 'z', { parent: h, segments: 12 }); };
      for (let i = 0; i < 4; i++) for (const v of [-0.16, 0.16]) tube((i - 1.5) * 0.33, v, 0.135); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) tube(s * (0.76 + i * 0.14), (k - 1.5) * 0.15, 0.056); for (const x of [-0.68, 0, 0.68]) box(0.025, 0.7, 0.04, x, 0, 0.07, M.shade, o);
      const c = d > 0 ? [[-0.98, 0.58], [-0.34, 0.6], [0.34, 0.6], [0.98, 0.58]] : [[-0.98, 0.58], [-0.34, 0.6], [0.34, 0.6], [0.98, 0.58]]; for (const [x, w] of c) { box(w, 0.04, 0.52, x, d > 0 ? -0.42 : 0.42, 0.34, M.dark, { ...o, turn: [d > 0 ? 0.05 : -0.1, 0, 0] }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.1, 0.02, 0.02, x + a * w * 0.36, (d > 0 ? -0.42 : 0.42) + 0.025, 0.34 + b * 0.18, M.black, { ...o, turn: [0, a * b * 0.7, 0] }); }
    };
    tubes(0.45, 2.92, 1); tubes(-2.95, 2.12, -1);
  }

  const share = {}; for (const n of roads.slice(1)) share[n] = roads[0]; for (const n of idles.slice(1)) share[n] = idles[0];
  return bake(THREE, root, { moving: ['Link', ...roads, ...idles], share, noShadow: ['Lamp', 'Ember', 'Display'], maxEdge: 1, uv: (material, p, n) => boxMap(p, n) });
}
