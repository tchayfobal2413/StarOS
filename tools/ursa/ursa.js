// Original RSI Ursa, modelled by hand from public views (above, side, front, rear). No game asset is used, no brand
// lettering is drawn; the underside, seldom shown, is simplified.
//
// Units: metres. Nose toward +Z, up = +Y, ground at y = 0, port = +X. About 8.8 × 6.1 × 4.1 m, turret included.
// Named nodes for the app: "Ramp" (rear door, hinged at its lower edge: −112° about X lays it on the ground) and
// "Wheel_L0"… "Wheel_R2" (tyres turning about X, radius 1.05 m; their covers stay upright).
//
// buildUrsa: pale grey, repeaters, empty rear room. Fortuna: green and taupe, red bar, gatlings, amber light.
// Medivac: red, white cross and bed.

import { bake } from '../asgard/detail.js';
import { ground } from '../asgard/ground.js';
import { pipes } from '../asgard/pipes.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

const LOOKS = {
  base: { hull: 0x9b988f, shade: 0x45464a, trim: 0xc2501c, bar: 0xb0481c, room: 0x6c6f73, warm: 0xffd9a8, glass: 0x33291a },
  fortuna: { hull: 0x12573c, shade: 0x6a615c, trim: 0xc2501c, bar: 0xa3252c, room: 0x6b5138, warm: 0xffa040, glass: 0x4a2f12 },
  medivac: { hull: 0x86222b, shade: 0x3e3f43, trim: 0xc2501c, bar: 0x1f2022, room: 0xb9c4c6, warm: 0xb8f4f0, glass: 0x2c2a16 },
};

export const buildUrsa = (T) => build(T, 'base');
export const buildUrsaFortuna = (T) => build(T, 'fortuna');
export const buildUrsaMedivac = (T) => build(T, 'medivac');

function build(THREE, version) {
  const look = LOOKS[version], fortuna = version === 'fortuna', medivac = version === 'medivac';
  const M = hullPaint(THREE, { ...look, dark: 0x303236 });
  const flat = (name, color, extra) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.25, roughness: 0.7, ...extra });
  M.tyre = flat('Tyre', 0x2b2b2c, { metalness: 0.05, roughness: 0.92 }); M.cover = flat('Cover', 0x4b4c4f, { metalness: 0.4, roughness: 0.55 }); M.pale = flat('Pale', 0xa8a9a8, { metalness: 0.5, roughness: 0.45 });
  M.bar = flat('Bar', look.bar, { metalness: 0.2, roughness: 0.5 }); M.white = flat('White', 0xdedfdc, { roughness: 0.6 }); M.room = flat('Room', look.room, { roughness: 0.75, emissive: look.room, emissiveIntensity: 0.32 }); M.floor = flat('Floor', medivac ? 0x7d8688 : 0x3a3b3e, { roughness: 0.85 });
  M.warm = flat('Warm', 0xffffff, { emissive: look.warm, emissiveIntensity: 1.4 }); M.pane = flat('Pane', look.glass, { metalness: 0.5, roughness: 0.08 });
  M.glass.color.setHex(look.glass); M.glass.opacity = 0.42;
  const root = new THREE.Group(); root.name = 'RSIUrsa';
  const K = hullKit(THREE, root, M), { box, bar, both, cylinder, skin } = K, G = ground(THREE, K, M), { rod, turned: lathe } = G, { hose, pipe } = pipes(THREE, K, M);
  const up = [0, 1, 0], thin = { bevel: 0.012 }, line = (p) => (z) => { for (let i = 0; i + 1 < p.length; i++) if (z <= p[i][0] && z >= p[i + 1][0]) return p[i][1] + ((z - p[i][0]) / (p[i + 1][0] - p[i][0])) * (p[i + 1][1] - p[i][1]); return z > p[0][0] ? p[0][1] : p.at(-1)[1]; };
  /** Raised plate, whichever way its points run. */
  const plate = (pts, out, h, m, o = {}) => { let n = [0, 0, 0]; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; n = n.map((e, k) => e + K.cross(p, q)[k]); }); return K.raise(K.dot(n, out) < 0 ? [...pts].reverse() : pts, out, h, m, o); };
  const mir = (p, s) => p.map(([x, y, z]) => [x * s, y, z]);

  // MARK: Wheels
  const R = 1.05, W = 0.37, X = 2.66, axles = [2.53, -0.94, -3.27], wheels = [];
  const wheel = (name, s, z) => {
    const g = G.at(null, X * s, R, z, [0, 0, 0], name), o = { parent: g, segments: 44, crease: 30 };
    lathe([[R * 0.7, -W * 0.86], [R * 0.86, -W], [R * 0.95, -W * 0.9], [R * 0.975, -W * 0.6], [R * 0.975, W * 0.6], [R * 0.95, W * 0.9], [R * 0.86, W], [R * 0.7, W * 0.86]], 0, 0, 0, M.tyre, 'x', o);
    // Tread: slanted blocks, three rows.
    for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, c = G.at(g, 0, R * 0.985 * Math.cos(a), R * 0.985 * Math.sin(a), [a, 0, 0]); for (const [x, w, t] of [[-0.24, 0.2, 0.55], [0, 0.2, -0.55], [0.24, 0.2, 0.55]]) box(w, 0.034, 0.105, x, 0, (x === 0 ? 0.09 : 0), M.tyre, { parent: c, turn: [0, t, 0] }); for (const k of [-1, 1]) box(0.05, 0.09, 0.09, k * (W - 0.02), -0.05, 0.04, M.tyre, { parent: c, turn: [0, 0, k * 0.5] }); }
    // Rim ring with its clamps, on both faces.
    for (const k of [-1, 1]) { lathe([[R * 0.52, k * W * 0.55], [R * 0.7, k * W * 0.98], [R * 0.76, k * W * 1.0], [R * 0.76, k * W * 0.7], [R * 0.52, k * W * 0.35]], 0, 0, 0, M.cover, 'x', o); lathe([[R * 0.62, k * W * 0.86], [R * 0.665, k * W * 0.99], [R * 0.64, k * W * 0.6]], 0, 0, 0, M.shade, 'x', o); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, c = G.at(g, s * W * 1.0, R * 0.75 * Math.cos(a), R * 0.75 * Math.sin(a), [a, 0, 0]); box(0.075, 0.2, 0.17, 0, 0, 0, M.pale, { parent: c }); box(0.03, 0.1, 0.12, s * 0.045, -0.02, 0, M.cover, { parent: c }); for (const e of [-0.045, 0.045]) cylinder(0.014, 0.02, s * 0.045, 0.07, e, M.steel, 'x', { parent: c, segments: 6 }); const d = a + 0.39; box(0.03, 0.03, 0.13, s * W * 0.93, R * 0.68 * Math.cos(d), R * 0.68 * Math.sin(d), M.black, { parent: g, turn: [d, 0, 0] }); }
  };
  axles.forEach((z, i) => both((s) => {
    const name = `Wheel_${s > 0 ? 'L' : 'R'}${i}`, f = i ? -1 : 1; wheels.push(name); wheel(name, s, z);
    // Cover, upright: dark door, pale quarter with slots and hatched panel.
    const g = G.at(null, (X + W * 0.86) * s, R, z), o = { parent: g }, disc = (r, h, m, a0 = 0, a1 = Math.PI * 2, x = 0) => { const p = []; for (let k = 0; k <= 36; k++) { const a = a0 + ((a1 - a0) * k) / 36; if (k === 36 && a1 - a0 > 6) break; p.push([x * s, r * Math.sin(a), r * Math.cos(a)]); } return plate(p, [s, 0, 0], h, m, { ...o, bevel: 0.015 }); };
    disc(R * 0.54, 0.02, M.black); const cut = (pts, h, m, x = 0) => plate(pts.map(([u, v]) => [x * s, v * R, u * R * f]), [s, 0, 0], h, m, { ...o, bevel: 0.012 });
    cut([[-0.42, 0.3], [-0.42, -0.36], [-0.26, -0.5], [0.24, -0.5], [0.36, -0.36], [0.5, 0.0], [0.36, 0.34], [0.2, 0.5], [-0.24, 0.5]], 0.06, M.cover, 0.0); cut([[-0.05, -0.51], [-0.05, 0.0], [0.27, 0.36], [0.4, 0.33], [0.5, 0.05], [0.47, -0.2], [0.33, -0.4], [0.16, -0.5]], 0.09, M.pale, 0.0); cut([[0.22, 0.26], [0.22, -0.14], [0.47, -0.14], [0.49, 0.06], [0.42, 0.26], [0.33, 0.33]], 0.1, M.black, 0.0);
    for (let k = 0; k < 6; k++) { const v = -0.1 + k * 0.062; cut([[0.235, v - 0.02], [0.235, v + 0.012], [0.42, v + 0.1], [0.45, v + 0.068]], 0.106, M.white, 0.0); } for (let k = 0; k < 5; k++) cut([[0.0 + k * 0.075, -0.2], [0.03 + k * 0.075, -0.2], [0.03 + k * 0.075, -0.38], [k * 0.075, -0.38]], 0.096, M.black, 0.0);
    cut([[-0.2, 0.4], [-0.1, 0.4], [-0.1, 0.365], [-0.2, 0.365]], 0.07, M.lamp, 0.0); for (const v of [0.2, -0.05, -0.3]) cut([[-0.3, v], [-0.16, v], [-0.16, v - 0.01], [-0.3, v - 0.01]], 0.068, M.black, 0.0);
    // Inner motor, arms, shock, plate on the hull.
    const x = X * s; cylinder(R * 0.5, 0.18, (X - W * 0.78) * s, R, z, M.cover, 'x', { segments: 28 }); cylinder(R * 0.24, 0.24, (X - W) * s, R, z, M.dark, 'x', { segments: 20 }); box(0.14, 1.0, 0.24, 2.24 * s, 1.35, z, M.shade); const hx = i ? 1.62 : 1.66;
    bar([hx * s, 0.98, z - 0.1], [2.24 * s, 0.82, z - 0.1], 0.12, 0.13, M.pale); bar([hx * s, 1.02, z + 0.12], [2.24 * s, 0.86, z + 0.12], 0.08, 0.1, M.pale); for (const [a, b] of [[hx + 0.08, 1.0], [2.2, 0.82]]) cylinder(0.075, 0.3, a * s, b, z, M.steel, 'z', { segments: 14 });
    rod([(hx + 0.1) * s, 2.28, z + 0.05], [(hx + 0.27) * s, 1.86, z + 0.05], 0.095, M.dark); rod([(hx + 0.25) * s, 1.9, z + 0.05], [2.22 * s, 1.3, z + 0.05], 0.058, M.steel); cylinder(0.08, 0.2, 2.22 * s, 1.3, z + 0.05, M.shade, 'z', { segments: 14 });
    box(0.12, 1.45, 0.42, hx * s, 1.72, z, M.dark); box(0.2, 0.36, 0.24, (hx + 0.06) * s, 2.24, z + 0.02, M.shade); cylinder(0.035, 0.03, (hx + 0.165) * s, 2.32, z + 0.02, M.steel, 'x', { segments: 12 }); box(0.02, 0.07, 0.09, (hx + 0.07) * s, 1.95, z, M.trim); for (const y of [1.1, 1.3, 1.5, 1.7]) cylinder(0.018, 0.02, (hx + 0.065) * s, y, z + 0.14, M.steel, 'x', { segments: 6 });
    // Mudguard: a slab sloping outwards, its pale tail, strut and cap.
    const U = [0.01, 0.07, 0.1, 0.1, 0.07, 0.01], Z = [0.76, 0.52, 0.24, -0.38, -0.64, -0.88], T = [2.31, 2.44, 2.56, 2.56, 2.42, 2.2], O = [2.66, 2.9, 3.06, 3.06, 2.96, 2.86]; const rings = Z.map((e, k) => [[2.24, T[k]], [2.4, T[k] + 0.02], [O[k] - 0.1, T[k] - 0.13], [O[k], T[k] - 0.2], [O[k] - 0.03, T[k] - 0.23 - U[k]], [2.24, T[k] - 0.03 - U[k]]].map(([a, b]) => [a * s, b, z + e]));
    skin(rings.slice(0, 5), M.cover, { crease: 18 }); skin(rings.slice(4).map((r) => r), M.pale, { crease: 18 }); const lay = (pts, h, m) => plate(pts.map(([a, e]) => { const t = line(Z.map((q, k) => [q, T[k]]))(e), w = line(Z.map((q, k) => [q, O[k]]))(e); return [a * s, a < 2.4 ? t + 0.02 : t + 0.02 - ((a - 2.4) / (w - 0.1 - 2.4)) * 0.15, z + e]; }), up, h, m, thin);
    lay([[2.34, 0.02], [2.9, 0.02], [2.9, -0.34], [2.34, -0.34]], 0.02, M.dark); lay([[2.42, -0.41], [2.86, -0.41], [2.82, -0.6], [2.42, -0.6]], 0.025, M.pale); lay([[2.3, 0.2], [2.42, 0.24], [2.8, 0.2], [2.8, 0.08], [2.3, 0.08]], 0.025, M.cover); const edge = (e0, e1, m, d) => { const at = (e, q) => [(line(Z.map((v, k) => [v, O[k]]))(e) - 0.02 + 0.0) * s, line(Z.map((v, k) => [v, T[k]]))(e) - q, z + e]; plate([at(e0, 0.205), at(e1, 0.205), at(e1, 0.26), at(e0, 0.26)], [s, 0.2, 0], d, m, { bevel: 0, base: 0.02 }); }; edge(0.45, 0.22, M.trim, 0.035); edge(0.22, -0.16, M.trim, 0.035);
    slabTab(s, z); rod([2.3 * s, 2.5, z - 0.06], [2.24 * s, 1.75, z - 0.06], 0.055, M.steel); bar([2.3 * s, 2.45, z - 0.06], [2.23 * s, 1.85, z - 0.06], 0.1, 0.06, M.shade);
  }));
  function slabTab(s, z) {
    skin([[0.06, 0], [0, 0.03]].map(([d, k]) => [[2.2, 2.6 + d], [2.52, 2.56 + d], [2.68, 2.5 + d]].flatMap(([a, b], n) => [[(a - (n ? k : -k)) * s, b, z + (0.14 - n * 0.02 - k)]]).concat([[2.68, 2.5 + d], [2.52, 2.56 + d], [2.2, 2.6 + d]].map(([a, b]) => [(a - (a > 2.3 ? k : -k)) * s, b, z - 0.2 + k]))).reverse(), M.pale, { crease: 15 });
    lathe([[0, 0.09], [0.04, 0.09], [0.05, 0.06], [0.095, 0.06], [0.11, 0.0], [0, 0]], 2.3 * s, 2.66, z - 0.03, M.pale, 'y', { segments: 24 }); lathe([[0.055, 0.062], [0.085, 0.075], [0.085, 0.05]], 2.3 * s, 2.66, z - 0.03, M.black, 'y', { segments: 20 }); for (let k = 0; k < 3; k++) box(0.03, 0.02, 0.14, (2.48 + k * 0.055) * s, 2.61 - k * 0.026, z - 0.03, k % 2 ? M.white : M.black, { turn: [0, 0, -0.45 * s] });
  }

  // MARK: Body
  const roof = line([[3.42, 3.3], [1.72, 3.62], [-0.1, 3.68], [-2.1, 3.7], [-3.63, 3.38], [-4.0, 3.26]]), edgeS = line([[1.72, 0.12], [-0.1, 0.1], [-0.9, -0.34], [-1.3, -0.5], [-1.7, -0.86], [-3.4, -0.86], [-4.0, -0.7]]), low = (z) => Math.min(3.46, roof(z) - 0.12);
  const across = (z, side) => { const a = edgeS(z), t = roof(z), l = low(z); return [[side[0], side[1]], ...side.slice(2, 4), [1.52, Math.min(3.32, t - 0.06)], [1.16, t], [a, t], [a - 0.14, l], [-1.06, l], [-1.5, Math.min(3.3, t - 0.08)]]; };
  const ring = (z, w, y0, foot) => { const t = Math.min(3.3, roof(z) - 0.08), a = edgeS(z), T = roof(z), l = low(z); return [[foot, y0], [w, y0 + 0.4], [w, t - 0.38], [1.56, t], [1.16, T], [a, T], [a - 0.14, l], [Math.min(-1.06, a - 0.16), l], [-1.56, t], [-w, t - 0.38], [-w, y0 + 0.4], [-foot, y0]].map(([x, y]) => [x, y, z]); };
  // Middle, where the doors are, then the narrower room behind, open at the rear.
  const inner = (list, m) => G.faces(list, m, { crease: 20 });
  skin([1.72, 0.8, -0.12].map((z) => ring(z, 1.93, 0.95, 1.6)), M.hull, { crease: 18 });
  skin([-0.12, -0.5, -0.9, -1.3, -1.7, -2.1, -2.8, -3.42, -3.86].map((z) => ring(z, 1.62, 0.92, 1.45)), M.hull, { crease: 18, caps: [true, false] });
  both((s) => {
    // Side walls of the room: dark, ribbed under the wing.
    const wall = (pts, h, m) => plate(pts.map(([z, y]) => [1.62 * s, y, z]), [s, 0, 0], h, m, thin); wall([[-0.2, 1.35], [-3.4, 1.35], [-3.4, 2.75], [-0.2, 2.75]], 0.015, M.dark); for (let i = 0; i < 9; i++) wall([[-0.35 - i * 0.34, 2.72], [-0.42 - i * 0.34, 2.72], [-0.58 - i * 0.34, 2.45], [-0.51 - i * 0.34, 2.45]], 0.05, M.shade); wall([[-0.2, 2.42], [-3.4, 2.42], [-3.4, 2.34], [-0.2, 2.34]], 0.05, M.shade); wall([[-1.95, 2.25], [-2.3, 2.25], [-2.3, 1.4], [-1.95, 1.4]], 0.06, M.hull);
    // Wing over the wheels.
    const wz = [-0.14, -0.6, -1.9, -2.75, -3.3, -3.68], wi = [1.9, 1.9, 1.98, 2.06, 2.0, 1.86], wo = [2.08, 2.12, 2.36, 2.46, 2.36, 2.02];
    skin(wz.map((z, i) => { const t = [3.3, 3.32, 3.34, 3.34, 3.32, 3.24][i], b = [2.84, 2.8, 2.8, 2.8, 2.84, 2.95][i]; return [[1.55, t + 0.02], [wi[i], t], [wo[i], b + 0.08], [wo[i] - 0.04, b], [1.6, b - 0.02]].map(([x, y]) => [x * s, y, z]); }), M.hull, { crease: 15 });
    const wing = (z, u, d = 0) => { const a = line(wz.map((q, i) => [q, wi[i]]))(z), b = line(wz.map((q, i) => [q, wo[i]]))(z), t = line(wz.map((q, i) => [q, [3.3, 3.32, 3.34, 3.34, 3.32, 3.24][i]]))(z), e = line(wz.map((q, i) => [q, [2.92, 2.88, 2.88, 2.88, 2.92, 3.03][i]]))(z); return [(a + (b - a) * u + d) * s, t + (e - t) * u, z]; };
    const out = [s, 0.8, 0]; plate([wing(-0.62, 0.95), wing(-1.4, 0.22), wing(-1.9, 0.08), wing(-1.9, 0.95)], out, 0.018, M.shade, thin); plate([wing(-1.9, 0.08), wing(-2.75, 0.08), wing(-2.75, 0.95), wing(-1.9, 0.95)], out, 0.018, M.shade, thin); plate([wing(-2.75, 0.08), wing(-3.0, 0.1), wing(-3.2, 0.9), wing(-2.75, 0.95)], out, 0.018, M.shade, thin);
    for (let i = 0; i < 3; i++) plate([wing(-0.24, 0.6 + i * 0.12), wing(-0.46, 0.6 + i * 0.12), wing(-0.46, 0.65 + i * 0.12), wing(-0.24, 0.65 + i * 0.12)], out, 0.02, M.black, { bevel: 0 }); if (medivac) { plate([wing(-1.35, 0.4), wing(-1.9, 0.34), wing(-1.9, 0.76), wing(-1.35, 0.8)], out, 0.028, M.white, { bevel: 0 }); plate([wing(-1.9, 0.34), wing(-2.62, 0.34), wing(-2.62, 0.76), wing(-1.9, 0.76)], out, 0.028, M.white, { bevel: 0 }); for (let i = 0; i < 7; i++) { const z = -1.45 - i * 0.16; plate([wing(z, 0.48), wing(z - 0.1, 0.48), wing(z - 0.1, 0.68), wing(z, 0.68)], out, 0.034, M.shade, { bevel: 0 }); } }
    // Rear lamps, lifting eyes.
    for (const [x, y] of [[1.74, 3.2], [1.92, 3.02]]) { cylinder(0.095, 0.5, x * s, y, -3.72, M.hull, 'z', { segments: 24 }); lathe([[0.06, 0.02], [0.105, 0.02], [0.105, -0.06], [0.085, -0.06]], x * s, y, -3.97, M.shade, 'z', { segments: 24 }); lathe([[0, -0.05], [0.05, -0.04], [0.085, -0.01], [0.085, 0.03], [0, 0.03]], x * s, y, -3.985, M.navRed, 'z', { segments: 24 }); }
    for (const z of [-0.66, -3.38]) { const e = 1.74 * s; box(0.1, 0.16, 0.19, e, 3.42, z, M.hull); box(0.06, 0.12, 0.17, e, 3.53, z, M.hull); for (let i = 0; i < 3; i++) box(0.012, 0.03, 0.17, e + 0.053 * s, 3.37 + i * 0.05, z, M.trim, { turn: [0.6, 0, 0] }); lathe([[0.05, -0.03], [0.1, -0.03], [0.1, 0.03], [0.05, 0.03]], e, 3.66, z, M.hull, 'x', { segments: 22 }); }
    // Posts of the rear frame, leaning back toward the top.
    skin([[0.92, -3.42, -3.72], [2.0, -3.42, -4.18], [2.95, -3.42, -4.36], [3.24, -3.5, -4.36]].map(([y, a, b]) => [[1.32 * s, y, a], [1.62 * s, y, a], [1.7 * s, y, (a + b) / 2], [1.6 * s, y, b], [1.32 * s, y, b]]), M.hull, { crease: 15 }); plate([[1.655, 1.3, -3.72], [1.665, 2.0, -3.95], [1.67, 2.7, -4.08], [1.68, 2.7, -3.75], [1.68, 1.5, -3.62]].map(([x, y, z]) => [x * s, y, z]), [s, 0, -0.2], 0.03, M.shade, thin);
    plate([[1.05, 3.3, -3.86], [1.6, 3.27, -3.86], [1.62, 3.12, -4.36], [1.02, 3.14, -4.36]].map(([x, y, z]) => [x * s, y, z]), up, 0.05, M.hull, { base: 0.2 }); plate([[1.52, 3.2, -4.1], [1.57, 3.2, -4.1], [1.57, 3.13, -4.32], [1.52, 3.13, -4.32]].map(([x, y, z]) => [x * s, y + 0.04, z]), up, 0.012, M.trim, { bevel: 0 }); plate([[1.1, 3.15, -4.27], [1.57, 3.14, -4.27], [1.57, 3.13, -4.33], [1.1, 3.14, -4.33]].map(([x, y, z]) => [x * s, y + 0.045, z]), up, 0.012, M.trim, { bevel: 0 }); for (const z of [-4.02, -4.16]) cylinder(0.035, 0.03, 1.3 * s, 3.27, z, M.steel, 'y', { segments: 12 });
    // Corner blocks joining the lintel to the posts.
    skin([[-3.86, 3.0], [-4.3, 2.94]].map(([z, y]) => [[0.72, y + 0.28], [1.4, y + 0.26], [1.4, y - 0.05], [1.02, y - 0.02], [0.72, y + 0.14]].map(([x, h]) => [x * s, h, z])), M.hull, { crease: 15 }); lathe([[0, 0.05], [0.09, 0.05], [0.13, 0.02], [0.13, -0.02], [0, -0.02]], 1.4 * s, 0.85, 1.5, M.steel, 'y', { segments: 20 }); lathe([[0, 0.05], [0.09, 0.05], [0.13, 0.02], [0.13, -0.02], [0, -0.02]], 1.4 * s, 0.85, -3.3, M.steel, 'y', { segments: 20 }); box(0.3, 0.1, 0.2, 1.4 * s, 0.93, 1.5, M.dark); box(0.3, 0.1, 0.2, 1.4 * s, 0.93, -3.3, M.dark);
  });
  box(1.6, 0.24, 0.36, 0, 3.15, -3.98, M.hull); for (const x of [-0.35, 0.35]) { box(0.42, 0.07, 0.03, x, 3.16, -4.165, M.shade); for (const y of [3.145, 3.175]) box(0.38, 0.008, 0.02, x, y, -4.18, M.black); }
  box(2.9, 0.12, 5.3, 0, 0.93, -0.95, M.dark); for (const z of [1.2, 0.2, -0.8, -1.8, -2.8]) box(2.5, 0.08, 0.16, 0, 0.85, z, M.shade);

  // MARK: Rear room
  const rz = [-3.72, -0.14], wy = [1.0, 2.98];
  inner([[[[-1.3, wy[0], rz[0]], [1.3, wy[0], rz[0]], [1.3, wy[0], rz[1]], [-1.3, wy[0], rz[1]]], up], [[[-1.3, wy[1], rz[0]], [1.3, wy[1], rz[0]], [1.3, wy[1], rz[1]], [-1.3, wy[1], rz[1]]], [0, -1, 0]], [[[-1.3, wy[0], rz[1]], [1.3, wy[0], rz[1]], [1.3, wy[1], rz[1]], [-1.3, wy[1], rz[1]]], [0, 0, -1]]], M.room); both((s) => inner([[[[1.3 * s, wy[0], rz[0]], [1.3 * s, wy[0], rz[1]], [1.3 * s, wy[1], rz[1]], [1.3 * s, wy[1], rz[0]]], [-s, 0, 0]]], M.room));
  both((s) => { for (const z of [-3.5, -2.55, -1.6, -0.65, -0.22]) { box(0.08, 1.9, 0.12, 1.26 * s, 1.98, z, M.shade); bar([1.2 * s, 2.75, z], [0.95 * s, 2.94, z], 0.1, 0.08, M.shade); } box(0.05, 0.05, 3.6, 1.02 * s, 2.93, -1.65, M.warm); box(0.04, 0.05, 3.6, 1.27 * s, 1.08, -1.65, M.warm); });
  box(1.0, 1.75, 0.06, 0, 1.9, -0.17, M.shade); box(0.06, 1.7, 0.05, 0, 1.9, -0.21, M.trim); for (const x of [-0.25, 0.25]) box(0.34, 0.5, 0.03, x, 2.25, -0.21, M.dark);
  if (medivac) {
    // Bed with its scanner arch, cabinets, screens; a red line on the units.
    box(0.72, 0.5, 1.9, 0.88, 1.27, -1.9, M.white, { bevel: 0.05 }); box(0.62, 0.1, 1.8, 0.88, 1.57, -1.9, M.seat, { bevel: 0.03 }); box(0.4, 0.08, 0.3, 0.88, 1.65, -1.15, M.white); box(0.02, 0.05, 1.8, 0.52, 1.4, -1.9, M.trim); for (const z of [-1.35, -2.3]) { box(0.08, 1.1, 0.14, 1.22, 2.1, z, M.white); bar([1.22, 2.6, z], [0.72, 2.62, z], 0.12, 0.08, M.white); } box(0.12, 0.05, 1.05, 0.74, 2.56, -1.83, M.warm); box(0.05, 0.36, 0.5, 1.2, 2.2, -1.85, M.display);
    for (const z of [-0.5, -1.3, -2.1, -2.9]) { box(0.4, 0.8, 0.72, -1.08, 1.42, z, M.white, { bevel: 0.03 }); box(0.02, 0.03, 0.64, -0.87, 1.7, z, M.navRed); for (const y of [1.25, 1.5]) box(0.02, 0.02, 0.24, -0.87, y, z, M.steel); box(0.24, 0.6, 0.7, -1.17, 2.5, z, M.white, { bevel: 0.03 }); box(0.02, 0.24, 0.34, -1.04, 2.5, z, z < -1 && z > -2.5 ? M.display : M.duct); } box(0.38, 0.03, 3.2, -1.08, 1.85, -1.7, M.steel);
  } else {
    // Folding seats along the walls, lockers, cargo rails.
    both((s) => { for (const z of [-0.45, -1.2, -1.95, -2.7]) { box(0.42, 0.1, 0.56, 1.05 * s, 1.45, z, M.seat, { bevel: 0.03 }); box(0.12, 0.75, 0.54, 1.22 * s, 1.92, z, M.seat, { bevel: 0.03 }); box(0.13, 0.22, 0.3, 1.2 * s, 2.42, z, M.seat, { bevel: 0.03 }); for (const k of [-0.13, 0.13]) box(0.02, 0.62, 0.05, 1.15 * s, 1.92, z + k, M.trim); bar([1.24 * s, 1.1, z], [0.94 * s, 1.4, z], 0.05, 0.05, M.steel); } box(0.05, 0.02, 3.5, 0.5 * s, 1.01, -1.7, M.steel); });
  }

  // MARK: Rear door, a ramp
  {
    const g = G.at(null, 0, 1.0, -3.76, [0, 0, 0], 'Ramp'), lean = G.at(g, 0, 0, 0, [-0.12, 0, 0]), o = { parent: lean }, face = (pts, h, m, b = 0.012) => plate(pts.map(([x, y]) => [x, y, -0.05]), [0, 0, -1], h, m, { ...o, bevel: b });
    box(2.6, 1.96, 0.1, 0, 0.98, 0, M.hull, o); box(2.4, 1.8, 0.03, 0, 0.98, 0.06, medivac ? M.white : M.shade, o); for (let i = 0; i < 6; i++) box(2.1, 0.025, 0.05, 0, 0.3 + i * 0.27, 0.08, M.floor, o); both((s) => { box(0.1, 1.75, 0.04, 1.12 * s, 0.98, 0.08, M.steel, o); for (let i = 0; i < 5; i++) box(0.5, 0.02, 0.05, 0.7 * s, 0.4 + i * 0.3, 0.085, M.dark, { ...o, turn: [0, 0, 0.5 * s] }); });
    face([[-0.52, 1.72], [0.52, 1.72], [0.52, 1.24], [-0.52, 1.24]], 0.05, M.hull); both((s) => { face([[0.6 * s, 1.72], [0.72 * s, 1.72], [1.02 * s, 1.3], [1.02 * s, 1.24], [0.6 * s, 1.24]], 0.04, M.hull); face([[0.64 * s, 1.55], [0.7 * s, 1.6], [0.8 * s, 1.34], [0.64 * s, 1.34]], 0.045, M.shade); box(0.03, 0.09, 0.02, 0.48 * s, 1.62, -0.11, M.dark, o); box(0.03, 0.09, 0.02, 0.48 * s, 1.36, -0.11, M.dark, o); for (const y of [1.78, 1.92]) cylinder(0.035, 0.02, 1.2 * s, y, -0.06, M.steel, 'z', { parent: lean, segments: 12 }); });
    face([[-1.28, 1.2], [-0.7, 1.2], [-0.62, 1.22], [0.62, 1.22], [0.7, 1.2], [1.28, 1.2], [1.28, 1.08], [-1.28, 1.08]], 0.09, M.hull); for (let i = 0; i < 9; i++) cylinder(0.016, 0.02, -1.2 + i * 0.3, 1.14, -0.145, M.steel, 'z', { parent: lean, segments: 8 }); face([[-1.28, 1.04], [1.28, 1.04], [1.28, 0.88], [-1.28, 0.88]], 0.05, M.hull); both((s) => { for (let i = 0; i < 6; i++) { const x = 0.48 + i * 0.13; face([[x * s, 1.02], [(x + 0.075) * s, 1.02], [(x + 0.135) * s, 0.9], [(x + 0.06) * s, 0.9]], 0.056, medivac ? M.white : M.trim, 0); } });
    face([[-0.85, 0.82], [0.85, 0.82], [0.72, 0.5], [0.72, 0.08], [-0.72, 0.08], [-0.72, 0.5]], 0.05, M.hull); for (let i = 0; i < 12; i++) face([[-0.72 + i * 0.12, 0.855], [-0.66 + i * 0.12, 0.855], [-0.69 + i * 0.12, 0.83]], 0.05, M.black, 0); both((s) => { for (const x of [0.17, 0.5]) box(0.2, 0.025, 0.02, x * s, 0.17, -0.105, M.black, o); face([[0.86 * s, 0.56], [1.05 * s, 0.6], [1.28 * s, 0.6], [1.28 * s, 0.1], [0.8 * s, 0.1], [0.8 * s, 0.42]], 0.035, M.hull); box(0.14, 0.3, 0.09, 1.16 * s, 0.32, -0.1, M.shade, o); box(0.11, 0.12, 0.03, 1.16 * s, 0.39, -0.15, M.dark, o); for (const y of [0.16, 0.3]) cylinder(0.035, 0.02, 0.98 * s, y, -0.09, M.steel, 'z', { parent: lean, segments: 12 }); box(0.09, 0.36, 0.09, 0.86 * s, 0.13, -0.12, M.hull, o); cylinder(0.055, 0.16, 0.86 * s, -0.03, -0.1, M.steel, 'x', { parent: lean, segments: 14 }); });
  }
  box(0.11, 0.11, 0.03, -1.43, 2.22, -4.23, M.white); box(0.05, 0.05, 0.02, -1.41, 2.24, -4.25, M.navRed);

  // MARK: Roof
  const on = (pts, h, m, o = thin) => plate(pts.map(([x, z]) => [x, (x > edgeS(z) - 0.02 ? roof(z) : low(z)), z]), up, h, m, o), hill = line([[-2.1, 3.7], [-3.63, 3.38], [-4.0, 3.26]]);
  on([[0.3, 1.5], [0.3, 1.28], [0.62, 1.0], [0.68, 0.74], [0.68, 0.32], [1.06, -0.12]].concat([[1.12, -0.12], [1.12, 1.5]]), 0.02, M.shade); on([[0.16, 1.62], [1.13, 1.62], [1.13, 1.56], [0.16, 1.56]], 0.02, M.black);
  on([[0.3, -0.06], [0.76, -0.2], [0.76, -0.5], [0.3, -0.36]], 0.02, M.hull); on([[0.5, -0.88], [1.08, -0.88], [1.08, -1.95], [0.5, -1.95]], 0.03, M.hull); for (const x of [0.68, 0.9]) { on([[x - 0.05, -1.02], [x + 0.05, -1.02], [x + 0.05, -1.85], [x - 0.05, -1.85]], 0.05, M.hull); for (const k of [-0.02, 0.02]) box(0.008, 0.01, 0.78, x + k, roof(-1.4) + 0.05, -1.43, M.black); } for (const z of [-1.7, -1.88]) cylinder(0.03, 0.03, 1.02, roof(z) + 0.03, z, M.steel, 'y', { segments: 12 });
  on([[-0.42, -1.4], [-0.02, -1.4], [-0.02, -2.08], [-0.42, -2.08]], 0.03, M.white); for (let i = 0; i < 6; i++) on([[-0.36, -1.5 - i * 0.07], [-0.12, -1.5 - i * 0.07], [-0.12, -1.525 - i * 0.07], [-0.36, -1.525 - i * 0.07]], 0.034, M.pale, { bevel: 0 }); on([[-0.42, -2.0], [-0.02, -2.0], [-0.02, -2.06], [-0.42, -2.06]], 0.036, M.trim, { bevel: 0 });
  box(0.62, 0.16, 0.28, -0.34, 3.66, -1.13, M.dark, { bevel: 0.03 }); for (let i = 0; i < 4; i++) box(0.1, 0.05, 0.2, -0.56 + i * 0.13, 3.75, -1.13, i % 2 ? M.shade : M.black); on([[-0.3, -2.3], [0.55, -2.3], [0.55, -2.08], [0.95, -2.09], [1.1, -2.09], [1.1, -2.09]].slice(0, 0).concat([[0.02, -2.2], [1.05, -2.6], [1.1, -3.5], [-0.6, -3.5], [-0.7, -2.9], [-0.4, -2.55]]), 0.02, M.shade);
  if (medivac) for (const [w, l] of [[0.62, 0.17], [0.17, 0.62]]) on([[0.2 - w / 2, -2.98 + l / 2], [0.2 + w / 2, -2.98 + l / 2], [0.2 + w / 2, -2.98 - l / 2], [0.2 - w / 2, -2.98 - l / 2]], 0.028, M.white, { bevel: 0 });
  // Port light rail; starboard power cells and cooler.
  box(0.2, 0.12, 2.15, 1.72, 3.38, -1.95, M.shade, { turn: [0, 0, -0.2] }); for (let i = 0; i < 3; i++) { box(0.13, 0.07, 0.62, 1.7, 3.455, -1.27 - i * 0.67, M.pale, { turn: [0, 0, -0.2] }); for (const k of [-0.14, 0.14]) box(0.08, 0.02, 0.2, 1.7, 3.495, -1.27 - i * 0.67 + k, M.dark, { turn: [0, 0, -0.2] }); }
  const sh = (z) => low(z) + 0.0; for (let i = 0; i < 6; i++) { const z = -0.84 - i * 0.28, y = Math.min(sh(z), 3.44); box(0.6, 0.13, 0.21, -1.36, y - 0.02, z, M.pale); box(0.17, 0.03, 0.15, -1.53, y + 0.055, z, M.lamp); box(0.3, 0.03, 0.15, -1.24, y + 0.05, z, M.dark); for (const x of [-1.34, -1.22, -1.12]) box(0.05, 0.03, 0.1, x, y + 0.065, z, M.shade); }
  { const g = G.at(null, -1.42, 3.36, -2.94, [0.12, 0, 0]), o = { parent: g }; box(0.84, 0.16, 0.8, 0, 0, 0, M.pale, { ...o, bevel: 0.05 }); for (let i = 0; i < 9; i++) box(0.74, 0.04, 0.03, 0, 0.09, 0.34 - i * 0.045, M.dark, o); for (const x of [-0.05, 0.14]) lathe([[0, 0.02], [0.05, 0.02], [0.06, 0.05], [0.085, 0.05], [0.085, 0], [0, 0]], x + 0.16, 0.08, -0.26, M.shade, 'y', { parent: g, segments: 20 }); box(0.3, 0.05, 0.24, -0.2, 0.09, -0.22, M.cover, o); }
  // Channel of the turret and its rail.
  const chan = (pts, h, m) => plate(pts.map(([x, z]) => [x, low(z), z]), up, h, m, thin); chan([[-0.06, 1.7], [-1.04, 1.7], [-1.04, -0.2], [-0.06, -0.2]], 0.025, M.shade); chan([[-0.46, -0.9], [-0.98, -0.9], [-0.98, -2.1], [-0.98, -3.3], [-1.02, -3.3]].slice(0, 0).concat([[-0.5, -1.35], [-1.04, -0.3], [-1.04, -1.7], [-0.99, -1.7]]), 0.02, M.shade); chan([[-0.16, 1.62], [-0.98, 1.62], [-0.98, 1.46], [-0.16, 1.46]], 0.05, M.dark); for (let i = 0; i < 13; i++) box(0.03, 0.02, 0.12, -0.24 - i * 0.055, low(1.5) + 0.055, 1.54, M.pale); chan([[-0.36, 0.4], [-0.86, 0.4], [-0.86, -0.12], [-0.8, -0.55], [-0.42, -0.55], [-0.36, -0.12]], 0.06, M.pale); for (const x of [-0.5, -0.72]) for (let i = 0; i < 4; i++) box(0.09, 0.02, 0.08, x, low(0) + 0.065, 0.2 - i * 0.17, M.dark);

  // MARK: Turret
  {
    const g = G.at(null, -0.61, 3.5, 0.95), o = { parent: g }, c = (r, h, x, y, z, m, a) => cylinder(r, h, x, y, z, m, a, { parent: g, segments: 24 });
    lathe([[0, 0.05], [0.3, 0.05], [0.34, 0], [0, 0]], 0, 0, 0, M.dark, 'y', { parent: g, segments: 30 }); box(0.36, 0.18, 0.44, 0, 0.12, 0, M.dark, { ...o, bevel: 0.04 }); both((s) => box(0.05, 0.22, 0.3, 0.17 * s, 0.2, 0, M.shade, o));
    skin([[0.62, 0.34, 0.5, 0.09], [0.42, 0.25, 0.62, 0.14], [-0.2, 0.25, 0.66, 0.15], [-0.62, 0.3, 0.62, 0.14]].map(([z, a, b, w]) => [[w, a, z], [w, b - 0.06, z], [w - 0.05, b, z], [-w + 0.05, b, z], [-w, b - 0.06, z], [-w, a, z]]), M.shade, { parent: g, crease: 15 }); box(0.2, 0.05, 0.4, 0, 0.66, -0.35, M.pale, o); box(0.18, 0.04, 0.3, 0, 0.67, 0.12, M.cover, o); lathe([[0.03, 0], [0.055, 0], [0.055, 0.04], [0.03, 0.04]], 0, 0.45, 0.61, M.steel, 'z', { parent: g, segments: 18 }); c(0.032, 0.04, 0, 0.45, 0.62, M.black, 'z'); box(0.03, 0.05, 0.02, 0, 0.375, 0.625, M.trim, o); c(0.1, 0.22, 0, 0.26, 0.42, M.steel, 'x');
    both((s) => {
      const x = 0.35 * s; c(0.09, 0.24, 0.2 * s, 0.45, 0.02, M.dark, 'x'); box(0.2, 0.26, 0.74, x, 0.45, -0.12, M.cover, { ...o, bevel: 0.05 }); box(0.12, 0.06, 0.5, x, 0.6, -0.12, M.shade, o); c(0.05, 0.03, x, 0.63, 0.12, M.steel, 'y'); for (let i = 0; i < 4; i++) box(0.212, 0.03, 0.05, x, 0.42, -0.36 + i * 0.12, M.black, o);
      if (fortuna) {
        c(0.1, 0.24, x, 0.45, 0.34, M.dark, 'z'); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c(0.018, 0.72, x + 0.055 * Math.cos(a), 0.45 + 0.055 * Math.sin(a), 0.68, M.steel, 'z'); } for (const z of [0.62, 0.92]) c(0.085, 0.035, x, 0.45, z, M.shade, 'z');
        pipe([[x, 0.6, -0.2], [x + 0.07 * s, 0.64, -0.1], [x + 0.17 * s, 0.56, -0.02], [x + 0.19 * s, 0.4, 0.02], [x + 0.12 * s, 0.3, 0.05], [x, 0.31, 0.06]].map((p) => [p[0] - 0.61, p[1] + 3.5, p[2] + 0.95]), 0.055, M.pale);
      } else { box(0.13, 0.15, 0.5, x, 0.45, 0.42, M.dark, { ...o, bevel: 0.03 }); for (const y of [0.5, 0.41]) { c(0.026, 1.0, x, y, 0.95, M.steel, 'z'); for (let i = 0; i < 5; i++) c(0.036, 0.03, x, y, 0.62 + i * 0.1, M.dark, 'z'); } box(0.08, 0.17, 0.12, x, 0.455, 1.34, M.dark, { ...o, bevel: 0.02 }); box(0.05, 0.05, 0.6, x + 0.09 * s, 0.5, 0.5, M.pale, o); }
    });
    // Two ribbed ducts from the turret over the starboard side.
    for (const z of [0.98, 0.82]) hose([[-1.0, 3.52, z], [-1.3, 3.5, z], [-1.62, 3.36, z], [-1.86, 3.14, z], [-1.98, 2.86, z], [-1.98, 2.5, z]], 0.055, M.black); box(0.12, 0.2, 0.44, -1.96, 2.44, 0.9, M.dark);
  }

  // MARK: Doors
  both((s) => {
    const z0 = 1.42, z1 = 0.14, zm = 0.78, q = (z, y) => [1.93 * s, y, z], d = (pts, h, m, o = thin) => plate(pts.map(([z, y]) => q(z, y)), [s, 0, 0], h, m, { base: 0.1, ...o });
    skin([[1.9, 0], [2.06, 0.05]].map(([x, k]) => [[z0 + 0.1 - k, 0.86 + k], [z0 + 0.1 - k, 3.0 - k], [z0 - k, 3.18 - k], [z1 + k, 3.18 - k], [z1 - 0.06 + k, 3.0 - k], [z1 - 0.06 + k, 0.86 + k]].map(([z, y]) => [x * s, y, z])).map((r) => (s > 0 ? r : r)), M.hull, { crease: 15 });
    d([[z0, 0.92], [z0, 2.95], [z0 - 0.08, 3.05], [z1 + 0.08, 3.05], [z1, 2.95], [z1, 0.92]], 0.145, M.dark); d([[z0 - 0.12, 2.68], [z1 + 0.18, 2.68], [z1 + 0.12, 2.6], [z1 + 0.12, 1.22], [z0 - 0.12, 1.22]], 0.16, M.shade); d([[z0 - 0.14, 2.42], [z0 - 0.24, 2.46], [z1 + 0.24, 2.46], [z1 + 0.2, 2.42], [z1 + 0.2, 2.08], [z0 - 0.14, 2.08]], 0.185, M.hull); d([[z0 - 0.14, 1.96], [z1 + 0.2, 1.96], [z1 + 0.2, 1.42], [z1 + 0.3, 1.34], [z0 - 0.14, 1.34]], 0.185, M.hull);
    for (let i = 0; i < 14; i++) { const z = z0 - 0.16 - i * 0.066; d([[z, 2.045], [z - 0.035, 2.045], [z - 0.06, 1.995], [z - 0.025, 1.995]], 0.176, M.trim, { bevel: 0 }); } for (let i = 0; i < 8; i++) { const z = z0 - 0.08 - i * 0.14; d([[z, 1.12], [z - 0.07, 1.12], [z - 0.13, 1.0], [z - 0.06, 1.0]], 0.16, M.trim, { bevel: 0 }); }
    d([[z0 - 0.12, 2.9], [z1 + 0.14, 2.9], [z1 + 0.14, 2.79], [z0 - 0.12, 2.79]], 0.2, M.steel); for (let i = 0; i < 20; i++) box(0.01, 0.08, 0.012, 2.135 * s, 2.845, z0 - 0.17 - i * 0.05, M.dark); for (const z of [z0 - 0.02, z1 + 0.1]) { box(0.12, 0.3, 0.11, 2.08 * s, 3.1, z, M.shade); box(0.26, 0.06, 0.11, 1.96 * s, 3.26, z, M.shade); box(0.13, 0.2, 0.1, 2.07 * s, 0.86, z, M.shade); } box(0.14, 0.26, 0.42, 2.08 * s, 3.06, zm, M.shade, { bevel: 0.03 }); box(0.05, 0.05, 0.3, 2.17 * s, 3.1, zm, M.dark); for (const z of [zm - 0.02, zm - 0.12]) cylinder(0.03, 0.02, 2.11 * s, 2.54, z - 0.18, M.steel, 'x', { segments: 12 });
    box(0.2, 0.05, 0.95, 2.0 * s, 0.8, zm, M.pale); box(0.05, 0.2, 0.12, 1.95 * s, 1.72, -0.02, M.dark); box(0.02, 0.11, 0.08, 1.985 * s, 1.75, -0.02, M.display); box(0.02, 0.03, 0.03, 1.985 * s, 1.66, -0.02, M.navRed); for (const z of [1.62, 1.55]) box(0.03, 0.03, 0.03, 1.94 * s, 1.5 + z * 0.1, z, M.steel);
  });

  // MARK: Cockpit
  const N1 = [1.42, 2.32, 4.32], N0 = [1.42, 2.04, 4.36], W0 = [1.14, 2.38, 4.27], T0 = [0.96, 3.2, 3.44], W1 = [1.5, 2.68, 2.55], W2 = [1.58, 2.98, 2.0], T2 = [1.36, 3.2, 2.16], S1 = [1.68, 2.62, 2.55], S2 = [1.93, 2.92, 1.72], Q2 = [1.56, 3.3, 1.72], R0 = [0.9, 3.3, 3.52], R1 = [1.16, 3.62, 1.72], L1 = [1.72, 1.9, 2.6], L2 = [1.93, 1.9, 1.72], B0 = [1.28, 1.05, 3.95], B1 = [1.56, 0.95, 2.6], B2 = [1.6, 0.95, 1.72], c0 = [1.0, 2.02, 4.3], c1 = [1.0, 1.24, 4.02];
  const neg = ([x, y, z]) => [-x, y, z], shell = [];
  both((s) => { const e = (...p) => mir(p, s), add = (p, o) => shell.push([e(...p), [o[0] * s, o[1], o[2]]]);
    add([W0, N1, S1, W1], [0.4, 1, 0.3]); add([W1, S1, S2, W2], [0.6, 1, 0]); add([W2, S2, Q2, T2], [1, 1, 0]); add([N1, N0, L1, S1], [1, 0.1, 0]); add([S1, L1, L2, S2], [1, 0, 0]); add([N0, B0, B1, L1], [1, -0.1, 0]); add([L1, B1, B2, L2], [1, 0, 0]); add([N0, c0, c1, B0], [0, 0, 1]); add([T0, R0, R1, Q2, T2], [1, 1, 0]); });
  shell.push([[W0, N1, neg(N1), neg(W0)], [0, 1, 0.2]], [[N1, N0, neg(N0), neg(N1)], [0, 0, 1]], [[T0, R0, neg(R0), neg(T0)], [0, 0, 1]], [[R0, R1, neg(R1), neg(R0)], up], [[c1, B0, neg(B0), neg(c1)], [0, -0.2, 1]], [[B0, B1, neg(B1), neg(B0)], [0, -1, 0]], [[B1, B2, neg(B2), neg(B1)], [0, -1, 0]]);
  G.faces(shell, M.hull, { crease: 12 }); inner(shell.map(([p, o]) => [p.map(([x, y, z]) => [x * 0.985, y - 0.012 * Math.sign(o[1]), z - 0.02]), o.map((e) => -e)]), M.room);
  const glazed = [[[W0, T0, neg(T0), neg(W0)], [0, 1, 1]], [[c0, c1, neg(c1), neg(c0)], [0, 0, 1]]]; both((s) => { glazed.push([mir([W0, W1, T0], s), [s, 0.6, 0.4]], [mir([W1, T2, T0], s), [s, 0.6, 0.4]], [mir([W1, W2, T2], s), [s, 0.6, 0.4]]); }); G.faces(glazed, M.glass, { crease: 40 });
  // White line round the glass, dark quarter behind it.
  const loop = [W0, W1, W2, T2, T0]; both((s) => { for (let i = 0; i < 4; i++) bar(mir([loop[i]], s)[0], mir([loop[i + 1]], s)[0], 0.035, 0.035, M.white); bar(mir([W0], s)[0], mir([T0], s)[0], 0.035, 0.03, M.dark); plate(mir([K.mix(W1, W2, 0.35), W2, T2, K.mix(T2, W1, 0.45)], s), [s, 0.5, 0], 0.015, M.black, { bevel: 0 }); }); bar(W0, neg(W0), 0.04, 0.04, M.white); bar(T0, neg(T0), 0.04, 0.04, M.white); box(0.42, 0.03, 0.06, 0, 3.235, 3.46, M.shade);
  // Roof windows and their frames.
  const top = (x, z) => { const t = (z - 1.72) / (3.52 - 1.72); return [x, 3.62 + (3.3 - 3.62) * t, z]; }, sky = (pts) => { plate(pts.map(([x, z]) => top(x, z)), up, 0.03, M.black, { bevel: 0.02 }); const c = K.mean(pts.map(([x, z]) => [x, z, 0])); plate(pts.map(([x, z]) => top(c[0] + (x - c[0]) * 0.92, c[1] + (z - c[1]) * 0.92)), up, 0.04, M.pane, { bevel: 0 }); };
  sky([[-0.68, 3.4], [0.68, 3.4], [0.16, 2.84], [-0.16, 2.84]]); sky([[0.82, 3.2], [1.0, 2.02], [0.24, 2.02], [0.24, 2.6]]); sky([[-0.82, 3.2], [-1.0, 1.96], [-0.14, 1.96], [-0.14, 2.68]]); both((s) => plate([top(0.76 * s, 3.42), top(0.88 * s, 3.42), top(0.3 * s, 2.72), top(0.19 * s, 2.8)], up, 0.06, M.hull)); plate([[0.35, 1.94], [0.95, 1.94], [0.95, 1.84], [0.35, 1.84]].map(([x, z]) => top(x, z)), up, 0.04, M.pale, thin); both((s) => { for (const z of [2.1, 1.95]) cylinder(0.035, 0.03, 1.45 * s, 3.2 + (2.1 - z) * 0.4, z, M.steel, 'x', { segments: 12 }); });
  // Headlights: bracket of light, short bar below.
  both((s) => { box(0.34, 0.24, 0.05, 1.25 * s, 2.17, 4.35, M.black); box(0.045, 0.19, 0.05, 1.39 * s, 2.17, 4.375, M.lamp); box(0.24, 0.04, 0.05, 1.28 * s, 2.09, 4.375, M.lamp); box(0.12, 0.04, 0.05, 1.32 * s, 2.255, 4.375, M.lamp); box(0.18, 0.03, 0.04, 1.2 * s, 1.93, 4.33, M.lamp); plate(mir([K.mix(N0, L1, 0.16), K.mix(N0, L1, 0.55), [1.5, 1.36, 3.1], [1.36, 1.4, 3.95]], s).map((p, i) => (i < 2 ? [p[0], p[1] - 0.12, p[2]] : p)), [s, -0.1, 0], 0.02, M.pane, { bevel: 0 }); });
  // Inside: floor, dash, console, two seats, screens, the doors behind.
  inner([[[[-1.25, 1.12, 3.95], [1.25, 1.12, 3.95], [1.55, 1.12, 1.74], [-1.55, 1.12, 1.74]], up], [[[-1.6, 1.1, 1.76], [1.6, 1.1, 1.76], [1.5, 3.3, 1.76], [-1.5, 3.3, 1.76]], [0, 0, 1]]], M.floor); box(1.0, 1.9, 0.06, 0, 2.15, 1.8, M.room); box(0.07, 1.9, 0.05, 0.02, 2.15, 1.85, M.trim); for (const x of [-0.27, 0.3]) { box(0.38, 0.66, 0.04, x, 2.55, 1.84, M.shade); box(0.38, 0.6, 0.04, x, 1.75, 1.84, M.shade); } both((s) => { G.seat(0.74 * s, 1.75, 2.55, { lean: 0.18, k: 0.8, pad: M.seat, shell: M.black }); cylinder(0.12, 0.5, 0.74 * s, 1.45, 2.55, M.dark, 'y', { segments: 18 }); box(0.62, 0.05, 0.28, 0.72 * s, 2.1, 3.35, M.dark, { turn: [-0.5, 0, 0] }); box(0.5, 0.02, 0.2, 0.72 * s, 2.14, 3.35, M.display, { turn: [-0.5, 0, 0] }); bar([0.72 * s, 1.2, 3.6], [0.72 * s, 2.08, 3.38], 0.1, 0.1, M.dark); box(0.2, 0.12, 0.05, 0.74 * s, 2.3, 3.1, M.black); box(0.05, 0.05, 1.4, 1.12 * s, 3.1, 2.6, M.warm); });
  skin([[4.0, 0.12, 1.2, 1.55], [3.75, 0.2, 1.15, 1.85], [3.4, 0.28, 1.12, 1.95], [3.1, 0.2, 1.12, 1.6]].map(([z, w, a, b]) => [[w, a], [w, b - 0.1], [w * 0.5, b], [-w * 0.5, b], [-w, b - 0.1], [-w, a]].map(([x, y]) => [x, y, z])), M.shade, { crease: 15 }); box(0.05, 0.05, 0.05, 0, 1.8, 3.92, M.lamp);

  // MARK: Bumper, lamps, tubes
  skin([[3.7, 0.0], [4.12, 0.0], [4.2, 0.05]].map(([z, k]) => [[-1.62 + k, 1.24], [-1.1, 1.24 - k], [1.1, 1.24 - k], [1.62 - k, 1.24], [1.62 - k, 1.02], [1.05, 0.84 + k], [-1.05, 0.84 + k], [-1.62 + k, 1.02]].map(([x, y]) => [x, y, z])), M.pale, { crease: 15 }); box(0.68, 0.07, 0.04, 0, 0.92, 4.2, M.shade); box(0.56, 0.02, 0.05, 0, 0.92, 4.22, M.black);
  box(1.05, 0.17, 0.1, 0, 1.26, 4.2, M.black); for (let i = 0; i < 9; i++) { box(0.008, 0.08, 0.02, -0.43 + i * 0.108, 1.26, 4.255, M.lamp); if (i < 8) cylinder(0.028, 0.02, -0.376 + i * 0.108, 1.26, 4.25, M.dark, 'z', { segments: 10 }); } box(0.54, 0.22, 0.2, -0.85, 1.32, 4.16, M.dark, { bevel: 0.03 }); for (const x of [-0.98, -0.72]) { box(0.22, 0.14, 0.03, x, 1.31, 4.27, M.black); for (let i = 0; i < 4; i++) box(0.2, 0.012, 0.02, x, 1.27 + i * 0.028, 4.285, M.pale); }
  cylinder(0.25, 0.16, 0.87, 1.26, 4.22, M.dark, 'z', { segments: 36 }); lathe([[0.2, 0], [0.25, 0], [0.25, 0.03], [0.2, 0.03]], 0.87, 1.26, 4.3, M.shade, 'z', { segments: 36 }); box(0.09, 0.03, 0.02, 0.87, 1.17, 4.31, M.lamp); pipe([[-0.86, 1.04, 4.22], [-0.72, 0.92, 4.24], [-0.5, 0.83, 4.24], [-0.24, 0.84, 4.24], [-0.16, 0.92, 4.23]], 0.012, M.white); box(0.2, 0.05, 0.05, -0.85, 1.06, 4.23, M.navRed);
  const tube = (pts, r = 0.045) => pipe(pts, r, M.bar); tube([[-1.7, 1.2, 3.35], [-1.72, 1.25, 3.7], [-1.7, 1.45, 4.05], [-1.52, 1.55, 4.28], [-1.1, 1.53, 4.36], [-0.65, 1.4, 4.4], [0.65, 1.4, 4.4], [1.1, 1.53, 4.36], [1.52, 1.55, 4.28], [1.7, 1.45, 4.05], [1.72, 1.25, 3.7], [1.7, 1.2, 3.35]], 0.05); tube([[-0.45, 1.4, 4.4], [-0.45, 0.97, 4.36], [0.45, 0.97, 4.36], [0.45, 1.4, 4.4]]); both((s) => { tube([[1.44 * s, 1.55, 4.31], [1.42 * s, 1.25, 4.35], [1.25 * s, 1.0, 4.26]]); tube([[1.7 * s, 1.42, 4.02], [1.66 * s, 1.1, 4.1], [1.25 * s, 1.0, 4.26]]); box(0.08, 0.16, 0.3, 1.68 * s, 1.2, 3.35, M.pale); bar([1.5 * s, 1.1, 3.95], [1.55 * s, 1.75, 4.05], 0.05, 0.1, M.pale); });
  // Rivets along the roof edges.
  for (let i = 0; i < 16; i++) { const z = 1.5 - i * 0.32; cylinder(0.012, 0.012, 1.13, roof(z) + 0.004, z, M.steel, 'y', { segments: 6 }); cylinder(0.012, 0.012, edgeS(z) + 0.05, roof(z) + 0.004, z, M.steel, 'y', { segments: 6 }); }

  const share = {}; for (const n of wheels) if (!/0$/.test(n)) share[n] = `Wheel_${n[6]}0`;
  return bake(THREE, root, { moving: ['Ramp', ...wheels], share, keep: (x, y, z) => Math.abs(x) < 1.55 && y > 0.98 && y < 3.28 && z > -3.86 && z < 4.2, noShadow: ['Lamp', 'Warm', 'Display', 'NavRed', 'Duct', 'Glass'], maxEdge: 1, uv: (material, p, n) => boxMap(p, n) });
}
