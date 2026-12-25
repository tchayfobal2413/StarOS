// Original Tumbril Nova, modelled by hand from public pictures (front, rear, side at an angle: there is no plan view,
// so the proportions are estimated from them and the announced size). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, ground at y = 0, port = +X. About 16 × 7 × 5 m, gun included.
// Named nodes for the app: "Ramp" (rear door, hinged at its lower edge: −90° about X lowers it), "Link" (one track
// link, repeated along the path of the .json) and "Road_…" (the wheels that carry the tracks, turning about X).

import { bake } from '../asgard/detail.js';
import { drake } from '../asgard/drake.js';
import { camouflage, ground } from '../asgard/ground.js';
import { pipes } from '../asgard/pipes.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

export function buildNova(THREE) {
  const M = hullPaint(THREE, { hull: 0xffffff, shade: 0x35373a, dark: 0x292b2e, trim: 0xd8930c });
  M.hull.map = camouflage(THREE, [0x2f5734, 0x2a302d, 0x9c8a68]); M.hull.metalness = 0.1; M.hull.roughness = 0.72;
  const flat = (name, color, extra) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.25, roughness: 0.7, ...extra });
  M.tyre = flat('Tyre', 0x6d6450, { metalness: 0.45, roughness: 0.55 }); M.pad = flat('Pad', 0x5b524b); M.sand = flat('Sand', 0x9b8b6e); M.eye = flat('Eye', 0xcfe6ff, { emissive: 0x4a9cff, emissiveIntensity: 1.4 }); M.warm = flat('Warm', 0xffc070, { emissive: 0xffa040, emissiveIntensity: 0.9 });
  const root = new THREE.Group(); root.name = 'TumbrilNova';
  const K = hullKit(THREE, root, M), { body, patch, rect, stripe, raise, box, bar, both, slab, prism, cylinder, skin } = K;
  const G = ground(THREE, K, M), { rod, turned: lathe } = G, C = drake(THREE, K, M), { hose } = pipes(THREE, K, M);
  const up = [0, 1, 0], thin = { bevel: 0.012 }, line = (p) => (z) => { for (let i = 0; i + 1 < p.length; i++) if (z <= p[i][0] && z >= p[i + 1][0]) return p[i][1] + ((z - p[i][0]) / (p[i + 1][0] - p[i][0])) * (p[i + 1][1] - p[i][1]); return z > p[0][0] ? p[0][1] : p.at(-1)[1]; };

  // MARK: Tracks
  G.link(0.6, 0.27, 0.12, { z: 9.4, pad: M.pad });
  const roads = [];
  both((s) => {
    const x = 2.68 * s, side = s > 0 ? 'L' : 'R'; [4.05, 2.6, 1.15, -0.3, -1.75, -3.2, -4.65].forEach((z, i) => { roads.push(`Road_${side}${i}`); G.roadWheel(roads.at(-1), x, 0.6, z, 0.46, 0.34, { rim: M.dark, tyre: M.steel }); box(0.2, 0.5, 0.24, (2.2 + 0.05) * s, 0.85, z + 0.1, M.dark, { turn: [0.5, 0, 0] }); });
    roads.push(`Road_${side}8`); G.roadWheel(roads.at(-1), x, 1.0, 5.22, 0.37, 0.3, { rim: M.dark, tyre: M.shade }); roads.push(`Road_${side}9`); G.roadWheel(roads.at(-1), x, 1.75, -6.55, 0.38, 0.3, { rim: M.dark, tyre: M.shade });
    for (const z of [2.9, -0.2, -3.2]) cylinder(0.16, 0.7, x, 1.62 + (2.9 - z) * 0.06, z, M.dark, 'x', { segments: 16 });
    // Guard rail along the wheels, inner hull side.
    slab([[5.55, 1.2], [5.5, 0.82], [4.9, 0.62], [-3.9, 0.62], [-4.3, 0.8], [-4.3, 1.2], [4.6, 1.3], [5.35, 1.35]], 3.34 * s, 3.46 * s, M.dark, { bevel: 0.05 }); slab([[5.3, 1.1], [4.9, 0.78], [3.0, 0.78], [2.8, 1.02], [4.6, 1.18]], 3.45 * s, 3.49 * s, M.shade, thin);
    for (let i = 0; i < 9; i++) cylinder(0.035, 0.03, 3.475 * s, 0.74, 3.9 - i * 0.95, M.steel, 'x', { segments: 8 }); slab([[5.4, 1.35], [5.2, 0.75], [4.2, 0.5], [2.8, 0.5], [2.8, 1.5]], 1.9 * s, 2.04 * s, M.dark);
  });

  // MARK: Track covers
  const T = line([[5.15, 1.6], [-3.2, 2.98], [-7.05, 2.98], [-7.5, 2.25]]), B = line([[5.15, 1.36], [4.4, 1.06], [-3.9, 1.06], [-4.25, 0.72], [-6.35, 0.72], [-7.5, 2.1]]);
  both((s) => {
    const thick = (z) => (z > 4 ? 0.1 : 0.3), Z = [5.15, 4.4, 1.5, -3.2, -3.9, -4.25, -6.35, -7.05, -7.5];
    const ring = (z) => { const t = T(z), b = B(z), d = Math.min(thick(z), (t - b) * 0.4), e = Math.max(b + 0.06, t - 0.48), k = Math.max(b + 0.1, t - d); return [[1.96, t], [2.98, t], [3.46, Math.min(t - 0.03, e + 0.02)], [3.5, b], [3.38, b], [3.36, Math.min(k, e)], [2.96, k], [1.96, k]].map(([x, y]) => [x * s, y, z]); };
    skin(Z.map(ring), M.hull, { crease: 18 });
    // Plates of the side: joints, lockers, the chamfered edge and its hinges.
    const P = (z, v, d = 0) => { const e = Math.max(B(z) + 0.06, T(z) - 0.46); return [(3.46 + 0.04 * v + d) * s, e + (B(z) - e) * v, z]; };
    const seam = (a, b) => bar(a, b, 0.045, 0.045, M.black); seam(P(-2.6, 0.02, 0.005), P(-3.95, 0.98, 0.005)); seam(P(4.0, 0.0, 0.005), P(3.2, 0.95, 0.005)); seam([3.51 * s, 2.32, -5.75], [3.515 * s, 0.8, -5.0]); for (const [a, b] of [[3.6, -2.4]]) { seam([3.5 * s, 1.3 + 0.0, a], [3.5 * s, 1.32, b]); }
    for (let i = 0; i < 3; i++) { const z = 3.3 - i * 2.0, e = T(z) - 0.46; raise([[3.47 * s, T(z - 0.1) - 0.52, z - 0.1], [3.47 * s, T(z - 1.75) - 0.52, z - 1.75], [3.49 * s, T(z - 1.75) - 0.9 - i * 0.2, z - 1.75], [3.49 * s, T(z - 0.1) - 0.62 - i * 0.2, z - 0.1]].map((p) => p), [s, 0, 0], 0.035, M.hull, thin); void e; }
    for (const z of [4.35, 2.2, 0.1, -1.9, -2.75, -6.4, -6.75]) { const t = T(z); for (const d of [0, 0.16]) { bar([2.94 * s, t + 0.02, z - d], [3.2 * s, t - 0.12, z - d], 0.07, 0.07, M.sand); bar([3.2 * s, t - 0.12, z - d], [3.47 * s, t - 0.42, z - d], 0.06, 0.06, M.sand); } cylinder(0.05, 0.3, 3.0 * s, t + 0.03, z - 0.08, M.dark, 'z', { segments: 10 }); }
    for (const [a, b] of [[4.2, 2.35], [2.05, 0.25], [-0.05, -1.75]]) raise([[3.04 * s, T(a) - 0.03, a], [3.04 * s, T(b) - 0.03, b], [3.4 * s, T(b) - 0.4, b], [3.4 * s, T(a) - 0.4, a]], [s, 1, 0], 0.045, M.hull);
    for (const [a, b, m] of [[3.5, 1.6, M.hull], [1.45, -0.6, M.hull], [-0.75, -2.5, M.hull]]) raise([[2.1 * s, T(a), a], [2.86 * s, T(a), a], [2.86 * s, T(b), b], [2.1 * s, T(b), b]], up, 0.035, m); raise([[2.15 * s, 2.98, -4.9], [2.85 * s, 2.98, -4.9], [2.85 * s, 2.98, -6.9], [2.15 * s, 2.98, -6.9]], up, 0.04, M.hull);
    // Big side grille near the rear.
    skin([[[2.8, 3.02], [3.08, 3.02], [3.53, 2.5], [3.53, 2.16], [3.3, 2.2]], [[2.8, 3.02], [3.08, 3.02], [3.53, 2.5], [3.53, 2.16], [3.3, 2.2]]].map((r, i) => r.map(([x, y]) => [x * s, y, i ? -5.5 : -3.25])), M.dark, { crease: 15 }); for (let i = 0; i < 6; i++) { const y = 2.88 - i * 0.075, x = 3.16 + i * 0.066; box(0.09, 0.03, 1.9, x * s + 0.02 * s, y, -4.38, M.black); box(0.07, 0.02, 1.85, (x + 0.05) * s, y - 0.03, -4.38, M.steel); }
    // Front: lamp box; rear: lamps and flap.
    skin([[[2.15, 1.66], [3.1, 1.66], [3.1, 1.5], [2.15, 1.5]], [[2.1, 1.92], [3.15, 1.92], [3.15, 1.6], [2.1, 1.6]], [[2.15, 2.0], [3.1, 2.0], [3.1, 1.9], [2.15, 1.9]]].map((r, i) => r.map(([x, y]) => [x * s, y, [4.62, 4.35, 3.6][i]])), M.hull, { crease: 15 }); raise([[2.22 * s, 1.7, 4.6], [3.04 * s, 1.7, 4.6], [3.04 * s, 1.86, 4.42], [2.22 * s, 1.86, 4.42]], [0, 0.4, 1], 0.03, M.dark, thin); for (let i = 0; i < 3; i++) raise([0, 1, 2, 3].map((k) => [(2.28 + i * 0.25 + (k === 1 || k === 2 ? 0.21 : 0)) * s, k > 1 ? 1.83 : 1.73, k > 1 ? 4.47 : 4.58]), [0, 0.4, 1], 0.05, M.lamp, { bevel: 0 });
    raise([[2.05 * s, 2.92, -7.1], [2.95 * s, 2.92, -7.1], [2.95 * s, 2.35, -7.46], [2.05 * s, 2.35, -7.46]], [0, 0.5, -1], 0.05, M.hull); for (const x of [2.3, 2.7]) bar([x * s, 2.86, -7.2], [x * s, 2.42, -7.48], 0.05, 0.04, M.hull); box(1.1, 0.16, 0.24, 2.5 * s, 2.14, -7.52, M.dark); box(1.15, 0.05, 0.35, 2.5 * s, 2.0, -7.55, M.hull, { turn: [-0.35, 0, 0] }); for (let i = 0; i < 6; i++) box(0.1, 0.06, 0.02, (2.12 + i * 0.15) * s, 2.15, -7.65, i > 4 || i < 1 ? M.navRed : M.lamp);
  });

  // MARK: Hull between the tracks
  const hull = body(M.hull, [[4.95, [1.5, 1.12], [1.86, 1.02], [1.86, 0.9], [1.5, 0.74]], [4.4, [1.6, 1.38], [1.96, 1.3], [1.96, 0.75], [1.4, 0.5]], [0.2, [1.6, 2.36], [1.98, 2.24], [1.98, 0.62], [1.4, 0.42]], [-1.4, [1.6, 2.8], [1.98, 2.72], [1.98, 0.62], [1.4, 0.42]], [-4.4, [1.6, 2.86], [1.98, 2.8], [1.98, 0.62], [1.4, 0.42]]], { sym: true }), top = line([[4.95, 1.12], [4.4, 1.38], [0.2, 2.36], [-1.4, 2.8], [-7, 2.86]]);
  for (let i = 0; i < 4; i++) box(2.9 - i * 0.05, 0.05, 0.1, 0, 0.84 + i * 0.1, 4.97 - i * 0.01, i % 2 ? M.hull : M.sand); both((s) => { box(0.1, 0.14, 0.16, 1.6 * s, 1.14, 4.9, M.dark); box(0.05, 0.06, 0.02, 1.6 * s, 1.15, 4.99, M.lamp); lathe([[0.05, -0.02], [0.08, -0.02], [0.08, 0.02], [0.05, 0.02]], 1.2 * s, 0.68, 4.86, M.steel, 'z', { segments: 14 }); });
  const deck = (pts, h, m, out = up) => raise(pts.map(([x, z]) => [x, top(z), z]), out, h, m), seamT = (a, b) => bar([a[0], top(a[1]) + 0.01, a[1]], [b[0], top(b[1]) + 0.01, b[1]], 0.05, 0.04, M.black);
  deck([[-1.35, 4.2], [1.35, 4.2], [1.5, 2.1], [1.2, 1.85], [-1.2, 1.85], [-1.5, 2.1]], 0.04, M.hull); deck([[-1.2, 1.7], [1.2, 1.7], [1.5, 1.3], [1.5, 0.3], [-1.5, 0.3], [-1.5, 1.3]], 0.04, M.hull); seamT([-1.25, 1.78], [1.25, 1.78]); both((s) => { seamT([1.25 * s, 1.78], [1.56 * s, 1.35]); seamT([1.56 * s, 1.35], [1.56 * s, 0.25]); C.louvre(0.95 * s, top(0.75) + 0.05, 0.75, 0.62, 0.42, 9, [0.229, 0, 0], M.shade); hose([[1.72 * s, top(3.9) + 0.04, 3.9], [1.74 * s, top(2) + 0.04, 2], [1.74 * s, top(0.3) + 0.04, 0.3]], 0.03, M.black); });
  box(0.16, 0.05, 0.2, 1.35, top(1.6) + 0.06, 1.55, M.trim); for (const x of [-0.75, 0.75]) deck([[x - 0.5, -0.1], [x + 0.5, -0.1], [x + 0.5, -1.2], [x - 0.5, -1.2]], 0.05, M.hull);

  // MARK: Rear, cabin and its door
  box(3.96, 0.32, 2.7, 0, 2.72, -5.7, M.hull); box(2.3, 0.2, 1.9, 0, 0.55, -5.35, M.dark);
  both((s) => { skin([-4.35, -6.1, -7.0].map((z, i) => { const b = [0.45, 0.6, 2.3][i]; return [[0.95, 2.6], [1.98, 2.6], [1.98, b], [i < 2 ? 1.35 : 1.35, b], [0.95, b]].map(([x, y]) => [x * s, y, z]); }), M.hull, { crease: 15 }); raise([[1.05 * s, 2.72, -7.06], [1.9 * s, 2.72, -7.06], [1.9 * s, 2.3, -7.04], [1.05 * s, 2.3, -7.04]], [0, 0, -1], 0.05, M.hull); raise([[1.0 * s, 2.2, -6.96], [1.9 * s, 2.2, -6.96], [1.75 * s, 0.75, -6.2], [1.0 * s, 0.75, -6.2]], [0, -0.4, -1], 0.05, M.hull); lathe([[0.05, -0.02], [0.08, -0.02], [0.08, 0.02], [0.05, 0.02]], 1.4 * s, 0.78, -6.26, M.steel, 'z', { segments: 14 }); G.seat(0.55 * s, 0.95, -4.9, { lean: 0.15, k: 0.8, pad: M.shade }); box(0.04, 1.2, 1.4, 0.93 * s, 1.7, -5.2, M.sand); box(0.05, 0.4, 0.5, 0.9 * s, 1.9, -5.3, M.display); });
  box(1.86, 2.0, 0.06, 0, 1.6, -4.42, M.shade); box(1.2, 0.05, 0.1, 0, 2.5, -5.6, M.warm); raise([[-0.7, 2.58, -7.07], [0.7, 2.58, -7.07], [0.7, 2.66, -7.07], [-0.7, 2.66, -7.07]], [0, 0, -1], 0.03, M.dark, thin);
  { const g = G.at(null, 0, 0.62, -6.34, [0, 0, 0], 'Ramp'), a = Math.atan2(0.62, 1.86), h = G.at(g, 0, 0, 0, [-a, 0, 0]), o = { parent: h }; box(1.84, 1.95, 0.12, 0, 0.98, 0, M.hull, o); box(1.6, 1.7, 0.04, 0, 0.98, 0.08, M.shade, o); for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) box(0.12, 0.2, 0.08, s * 0.72, 0.5 + i * 0.9, 0.1, M.steel, o); box(0.05, 1.6, 0.03, s * 0.3, 0.98, 0.11, M.black, o); } box(1.0, 0.7, 0.04, 0, 1.1, -0.08, M.hull, o); box(0.3, 0.06, 0.06, 0, 1.6, -0.1, M.steel, o); }

  // MARK: Turret
  const Z0 = -3.0; cylinder(1.75, 0.36, 0, 3.0, Z0, M.dark, 'y', { segments: 48 }); lathe([[1.5, -0.1], [1.95, -0.1], [2.0, 0], [1.95, 0.1], [1.5, 0.1]], 0, 2.94, Z0, M.shade, 'y', { segments: 48 });
  const sec = (z, a, b, c, d) => [z, a, b, c, d];
  const shell = body(M.hull, [sec(-0.4, [1.2, 4.22], [1.9, 3.95], [2.0, 3.4], [1.5, 3.2]), sec(-1.6, [1.5, 4.46], [2.25, 4.0], [2.3, 3.4], [1.9, 3.15]), sec(-4.6, [1.55, 4.5], [2.45, 3.95], [2.45, 3.35], [2.0, 3.12]), sec(-5.4, [1.5, 4.32], [2.4, 3.86], [2.4, 3.32], [2.0, 3.12]), sec(-6.95, [1.25, 3.62], [1.95, 3.5], [2.0, 3.3], [1.7, 3.14])], { sym: true });
  // Gun housing: a wedge from the roof to the barrel.
  const wedge = body(M.hull, [[2.9, [0.36, 3.98], [0.5, 3.82], [0.46, 3.52], [0.3, 3.44]], [1.4, [0.52, 4.2], [0.92, 3.9], [0.86, 3.4], [0.5, 3.24]], [-0.9, [0.8, 4.56], [1.25, 4.1], [1.2, 3.4], [0.8, 3.2]], [-2.6, [0.75, 4.6], [1.2, 4.3], [1.2, 3.5], [0.8, 3.3]]], { sym: true });
  skin([[2.96, 4.0, 0.34], [1.4, 4.225, 0.42], [-0.9, 4.585, 0.5], [-2.2, 4.62, 0.42]].map(([z, y, w]) => [[-w, y + 0.03, z], [w, y + 0.03, z], [w, y - 0.1, z], [-w, y - 0.1, z]]), M.dark, { crease: 15 }); both((s) => { stripe(wedge, 1, [[2.5, 0.5], [-0.6, 0.5]], 0.035, M.black, { s, h: 0.04 }); patch(wedge, 1, [[2.3, 0.1], [-0.4, 0.1], [-0.4, 0.9], [1.6, 0.9]], 0.04, M.hull, { s }); patch(wedge, 2, [[2.2, 0.12], [0.2, 0.12], [-0.2, 0.85], [1.4, 0.85]], 0.04, M.hull, { s }); });
  // Barrel: flat faceted sleeve, muzzle frame.
  const sleeve = (z0, z1, w, h, m, y = 3.72) => skin([z0, z1].map((z) => [[-w, y + h * 0.35], [-w * 0.6, y + h], [w * 0.6, y + h], [w, y + h * 0.35], [w, y - h * 0.35], [w * 0.6, y - h], [-w * 0.6, y - h], [-w, y - h * 0.35]].map(([x, q]) => [x, q, z])), m, { crease: 15 });
  sleeve(5.2, 2.6, 0.48, 0.28, M.shade); sleeve(5.35, 5.1, 0.5, 0.295, M.dark); sleeve(7.4, 5.2, 0.42, 0.245, M.shade); cylinder(0.15, 0.95, 0, 3.72, 7.55, M.black, 'z', { segments: 24 }); lathe([[0.1, -0.02], [0.17, -0.02], [0.17, 0.05], [0.1, 0.05]], 0, 3.72, 8.05, M.steel, 'z', { segments: 24 }); cylinder(0.105, 0.03, 0, 3.72, 8.03, M.black, 'z', { segments: 20 });
  both((s) => { slab([[8.15, 3.6], [8.15, 3.86], [7.3, 3.86], [7.0, 3.76], [7.0, 3.62], [7.3, 3.56]], 0.3 * s, 0.42 * s, M.dark, { bevel: 0.03 }); box(0.05, 0.05, 0.02, 0.36 * s, 3.74, 8.16, s > 0 ? M.warm : M.navRed); for (const y of [-1, 1]) bar([0.36 * s, 3.72 + y * 0.12, 8.1], [0.12 * s, 3.72 + y * 0.24, 8.1], 0.08, 0.1, M.dark); box(0.05, 0.06, 0.5, 0.41 * s, 3.72, 6.4, M.black); for (let i = 0; i < 6; i++) box(0.03, 0.12, 0.04, 0.43 * s, 3.72, 3.5 + i * 0.08, M.black); });
  for (const y of [-1, 1]) box(0.3, 0.06, 0.85, 0, 3.72 + y * 0.25, 7.7, M.dark); box(0.36, 0.09, 2.2, 0, 3.44, 3.6, M.dark); box(0.5, 0.16, 1.3, 0, 3.3, 2.4, M.shade);
  // Lamp and sensor under the housing.
  box(0.36, 0.26, 0.4, 0.72, 3.08, 1.3, M.dark, { bevel: 0.04 }); lathe([[0, 0], [0.13, 0], [0.15, 0.04], [0.15, -0.2], [0, -0.2]], 0.72, 3.06, 1.54, M.steel, 'z', { segments: 20 }); cylinder(0.11, 0.03, 0.72, 3.06, 1.56, M.eye, 'z', { segments: 20 });
  // Starboard box, port wing.
  body(M.hull, [[0.95, [-1.15, 4.2], [-2.3, 4.12], [-2.5, 3.85], [-2.35, 3.38], [-1.15, 3.34]], [0.6, [-1.15, 4.42], [-2.35, 4.38], [-2.62, 4.0], [-2.45, 3.3], [-1.15, 3.24]], [-1.6, [-1.15, 4.52], [-2.35, 4.48], [-2.66, 4.05], [-2.5, 3.28], [-1.15, 3.22]], [-3.4, [-1.15, 4.5], [-2.2, 4.46], [-2.6, 4.02], [-2.5, 3.28], [-1.15, 3.22]]]); raise([[-1.3, 4.44, 0.35], [-2.2, 4.42, 0.35], [-2.2, 4.5, -1.5], [-1.3, 4.53, -1.5]], up, 0.06, M.hull); C.louvre(-1.75, 4.53, -0.4, 0.7, 0.4, 7, [0.04, 0, 0], M.shade); box(0.12, 0.16, 0.16, -2.55, 4.1, 0.75, M.dark); box(0.5, 0.22, 0.2, -1.6, 3.8, 0.98, M.dark, { bevel: 0.04 }); box(0.3, 0.1, 0.04, -1.6, 3.8, 1.09, M.display);
  body(M.hull, [[1.0, [1.0, 3.98], [1.06, 3.94], [1.08, 3.6], [1.0, 3.5]], [-0.9, [1.1, 4.4], [2.2, 4.2], [2.34, 3.75], [1.9, 3.35]], [-2.3, [1.1, 4.5], [2.35, 4.34], [2.62, 3.85], [2.3, 3.26]], [-3.6, [1.1, 4.5], [2.3, 4.36], [2.6, 3.85], [2.4, 3.24]]]); raise([[1.3, 4.44, -1.0], [2.1, 4.28, -1.0], [2.24, 4.4, -2.4], [1.3, 4.54, -2.4]], [0.1, 1, 0], 0.04, M.hull);
  both((s) => {
    // Round hub, smoke tubes, rear side panel, blind edge.
    const x = 2.62 * s, o = { segments: 36, crease: 25 }; lathe([[0, 0.2], [0.44, 0.2], [0.47, 0.17], [0.52, 0.17], [0.56, 0.12], [0.56, -0.25], [0, -0.25]].map(([r, h]) => [r, h * s]), x, 3.86, -3.95, M.hull, 'x', o); lathe([[0.36, 0.2], [0.4, 0.23], [0.42, 0.2]].map(([r, h]) => [r, h * s]), x, 3.86, -3.95, M.dark, 'x', o); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; box(0.05, 0.08, 0.08, x + 0.16 * s, 3.86 + Math.cos(a) * 0.5, -3.95 + Math.sin(a) * 0.5, M.dark, { turn: [a, 0, 0] }); } for (const k of [-1, 1]) box(0.05, 0.26, 0.06, x + 0.22 * s, 3.86, -3.95 + k * 0.14, M.dark); box(0.2, 0.3, 0.5, 2.55 * s, 3.86, -3.45, M.sand);
    for (let i = 0; i < 3; i++) { const z = -2.7 - i * 0.16; rod([2.0 * s, 4.5, z], [2.25 * s, 4.72, z + 0.2], 0.07, i === 1 ? M.sand : M.dark, 14); } box(0.4, 0.08, 0.6, 2.02 * s, 4.46, -2.9, M.hull);
    raise([[2.45 * s, 3.82, -4.8], [2.43 * s, 3.8, -5.5], [2.15 * s, 3.52, -6.4], [2.22 * s, 3.36, -6.4], [2.44 * s, 3.5, -5.5], [2.45 * s, 3.5, -4.8]], [s, 0, -0.1], 0.02, M.dark, thin); lathe([[0.1, -0.02], [0.13, -0.02], [0.13, 0.02], [0.1, 0.02]].map(([r, h]) => [r, h * s]), 2.06 * s, 3.36, -6.68, M.navRed, 'x', { segments: 20 }); patch(shell, 1, [[-4.7, 0.05], [-6.5, 0.05], [-6.5, 0.9], [-4.7, 0.9]], 0.04, M.hull, { s }); box(0.09, 0.05, 0.09, 1.3 * s, 4.44, -5.3, M.trim);
    for (const z of [-0.6, -1.4]) box(0.05, 0.14, 0.04, 2.45 * s, 3.8, z, M.steel);
  });
  patch(shell, 0, rect(-5.55, -6.8, 0.0, 0.95), 0.05, M.hull); raise([[-1.6, 3.5, -6.98], [1.6, 3.5, -6.98], [1.6, 3.24, -6.98], [-1.6, 3.24, -6.98]], [0, 0, -1], 0.04, M.hull);
  // Hatch, roof gun.
  lathe([[0, 0.08], [0.3, 0.08], [0.36, 0.04], [0.46, 0.04], [0.48, 0], [0, 0]], -0.55, 4.52, -4.35, M.hull, 'y', { segments: 28 }); box(0.3, 0.06, 0.1, -0.55, 4.62, -4.05, M.steel); body(M.hull, [[-2.1, [0.5, 4.78], [0.62, 4.6], [0.6, 4.4]], [-3.2, [0.5, 4.78], [0.62, 4.6], [0.6, 4.4]]], { sym: true });
  { const g = G.at(null, -0.05, 4.78, -2.6), o = { parent: g }; cylinder(0.3, 0.1, 0, 0.03, 0, M.dark, 'y', { parent: g, segments: 24 }); box(0.36, 0.26, 0.3, 0, 0.18, 0, M.shade, { ...o, bevel: 0.04 }); for (const s of [-1, 1]) { C.gun(s * 0.17, 0.34, 0.75, 1.5, 0.8, g); box(0.16, 0.24, 0.6, s * 0.17, 0.36, -0.3, M.dark, { ...o, bevel: 0.03 }); cylinder(0.06, 0.06, s * 0.17, 0.36, -0.62, M.steel, 'z', { parent: g, segments: 14 }); box(0.14, 0.2, 0.05, s * 0.17, 0.56, -0.5, M.dark, { ...o, turn: [0.3, 0, 0] }); } }
  // Two missile boxes at the rear, port side.
  for (const x of [1.0, 1.72]) { const g = G.at(null, x, 4.55, -5.35, [-0.62, 0, 0]), o = { parent: g }; box(0.66, 0.66, 1.9, 0, 0, 0, M.shade, { ...o, bevel: 0.05 }); box(0.7, 0.7, 0.12, 0, 0, 0.55, M.dark, o); box(0.7, 0.7, 0.12, 0, 0, -0.55, M.dark, o); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { lathe([[0.11, 0], [0.145, 0], [0.145, 0.04], [0.11, 0.04]], a * 0.155, b * 0.155, 0.94, M.steel, 'z', { parent: g, segments: 20 }); cylinder(0.12, 0.02, a * 0.155, b * 0.155, 0.96, M.black, 'z', { parent: g, segments: 20 }); lathe([[0, 0.09], [0.05, 0], [0, 0]], a * 0.155, b * 0.155, 0.96, M.steel, 'z', { parent: g, segments: 14 }); } }
  slab([[-4.6, 4.3], [-4.6, 4.75], [-5.0, 4.8], [-6.4, 4.0], [-6.2, 3.7]], 0.68, 2.05, M.dark);

  const spread = 0.95, share = Object.fromEntries(roads.slice(1).map((n) => [n, roads[0]])); for (const n of ['Road_L8', 'Road_L9', 'Road_R9']) share[n] = undefined; share.Road_R8 = 'Road_L8'; share.Road_R9 = 'Road_L9'; delete share.Road_L8; delete share.Road_L9;
  return bake(THREE, root, { moving: ['Ramp', 'Link', ...roads], share, keep: (x, y, z) => Math.abs(x) < 1.02 && y > 0.6 && y < 2.68 && z < -4.36 && z > -6.9, noShadow: ['Lamp', 'Eye', 'Warm', 'Display', 'NavRed'], maxEdge: 1.2, uv: (material, p, n) => { const [u, v] = boxMap(p, n); return material.name === 'Hull' ? [u * spread, v * spread] : [u, v]; } });
}
