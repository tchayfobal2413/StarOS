// Original Tumbril Cyclone, modelled by hand from public views (above, side, front, rear). No game asset is used;
// the underside, seldom shown, is simplified.
//
// Units: metres. Nose toward +Z, up = +Y, ground at y = 0, port = +X. About 8.7 × 6 × 3.4 m.
// Named nodes for the app: "Wheel_FR", "Wheel_FL", "Wheel_RR", "Wheel_RL": tyres turning about X, radius 1.12 m.
//
// buildCyclone: open bed. TR: crewed turret. RN: radar disc. RC: racing body. AA: missile racks and pulse disc.
// MT: crewed turret with missile pods.

import { bake } from '../asgard/detail.js';
import { drake } from '../asgard/drake.js';
import { ground } from '../asgard/ground.js';
import { pipes } from '../asgard/pipes.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

const LOOKS = {
  base: { hull: 0xc9bfa2, shade: 0x3c3c3f, trim: 0xd97a18 },
  tr: { hull: 0x8a8a35, shade: 0x35363a, trim: 0xd97a18 },
  rn: { hull: 0x77797b, shade: 0x313235, trim: 0xc87018 },
  rc: { hull: 0xb80f16, shade: 0x26272a, trim: 0xb06a22 },
  aa: { hull: 0x7c8076, shade: 0x2c2e31, trim: 0xb0691f },
  mt: { hull: 0x3f5b38, shade: 0x2c2e31, trim: 0x9a6a2c },
};

export const buildCyclone = (T) => build(T, 'base');
export const buildCycloneTR = (T) => build(T, 'tr');
export const buildCycloneRN = (T) => build(T, 'rn');
export const buildCycloneRC = (T) => build(T, 'rc');
export const buildCycloneAA = (T) => build(T, 'aa');
export const buildCycloneMT = (T) => build(T, 'mt');

function build(THREE, version) {
  const is = (...v) => v.includes(version), look = LOOKS[version];
  const M = hullPaint(THREE, { ...look, dark: 0x2b2c2f });
  const flat = (name, color, extra) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.25, roughness: 0.7, ...extra });
  M.tyre = flat('Tyre', 0x4a433d, { metalness: 0.35, roughness: 0.62 }); M.mesh = flat('Mesh', 0xa8a29a, { metalness: 0.6, roughness: 0.4 });
  M.pale = is('rc') ? M.hull : flat('Pale', is('base', 'tr') ? 0xb9b093 : 0x8b8d88, { metalness: 0.35, roughness: 0.5 });
  M.white = flat('White', 0xc9c9c4);
  const root = new THREE.Group(); root.name = 'TumbrilCyclone';
  const K = hullKit(THREE, root, M), { raise, box, bar, both, slab, cylinder, skin } = K;
  const G = ground(THREE, K, M), { beam, rod, turned: lathe } = G, C = drake(THREE, K, M), { hose, hazard } = pipes(THREE, K, M);
  const up = [0, 1, 0], thin = { bevel: 0.012 };

  // MARK: Wheels and suspension
  const R = 1.12;
  for (const [z, f] of [[3.17, 'F'], [-3.2, 'R']]) both((s) => {
    G.scaleWheel(`Wheel_${f}${s > 0 ? 'L' : 'R'}`, 2.36 * s, R, z, { r: R }); G.hub(2.36 * s, R, z, s, { r: R });
    bar([1.7 * s, 0.8, z], [2.3 * s, 0.86, z], 0.3, 0.3, M.dark);
  });
  both((s) => {
    // Front: wishbone and shock.
    for (const z of [3.5, 2.85]) { bar([0.7 * s, 1.03, z - 0.2], [1.78 * s, 0.76, 3.17 + (z - 3.17) * 0.4], 0.12, 0.17, M.pale); bar([0.86 * s, 1.05, z - 0.2], [1.5 * s, 0.9, 3.17 + (z - 3.17) * 0.55], 0.05, 0.05, M.steel); }
    G.shock([1.28 * s, 1.95, 3.0], [1.55 * s, 0.85, 3.17], 0.13); bar([1.62 * s, 0.7, 3.17], [1.68 * s, 1.35, 3.17], 0.14, 0.24, M.pale); bar([0.7 * s, 1.75, 3.1], [1.68 * s, 1.35, 3.17], 0.09, 0.09, M.dark);
    // Rear: trailing arm with its case and lamp, shock.
    slab([[-1.4, 1.02], [-1.55, 0.82], [-2.6, 0.55], [-3.5, 0.5], [-3.72, 0.7], [-3.72, 1.15], [-3.3, 1.62], [-2.9, 1.62], [-2.5, 1.15]], 1.2 * s, 1.5 * s, M.pale, { bevel: 0.04 }); slab([[-1.7, 0.96], [-2.6, 0.72], [-3.2, 0.7], [-3.2, 1.3], [-2.7, 1.05]], 1.48 * s, 1.54 * s, M.dark, { bevel: 0.015 });
    box(0.05, 0.26, 0.03, 1.35 * s, 0.93, -3.73, M.navRed); box(0.1, 0.32, 0.02, 1.35 * s, 0.93, -3.72, M.dark); cylinder(0.34, 0.12, 1.14 * s, 0.85, -3.2, M.dark, 'x', { segments: 24 });
    G.shock([1.15 * s, 1.72, -1.3], [1.35 * s, 1.5, -2.6], 0.14); box(0.22, 0.24, 0.3, 1.35 * s, 1.52, -2.72, M.pale);
  });

  // MARK: Chassis
  slab([[-1.6, 1.05], [-1.2, 0.86], [1.9, 0.82], [2.5, 0.95], [2.5, 1.5], [-1.6, 1.5]], -0.78, 0.78, M.dark); slab([[-3.45, 1.7], [-3.3, 0.78], [-2.95, 0.74], [-2.5, 1.0], [-1.5, 1.0], [-1.5, 1.75]], 0.42, 0.86, M.dark); slab([[-3.45, 1.7], [-3.3, 0.78], [-2.95, 0.74], [-2.5, 1.0], [-1.5, 1.0], [-1.5, 1.75]], -0.86, -0.42, M.dark);
  both((s) => {
    box(0.12, 0.2, 0.05, 0.64 * s, 0.98, -3.38, M.steel); box(0.24, 0.18, 0.03, 0.66 * s, 1.5, -3.44, M.shade); cylinder(0.05, 0.05, 0.66 * s, 1.5, -3.46, M.steel, 'z', { segments: 12 });
    // Cage under the doors, step, rods and hoses.
    for (const [a, b] of [[[1.3, 1.72, -1.0], [1.45, 0.96, -0.5]], [[1.45, 0.96, -0.55], [1.45, 0.92, 0.95]], [[1.45, 0.92, 0.9], [1.5, 1.35, 1.55]], [[1.5, 1.3, 1.55], [1.5, 1.75, 1.55]], [[1.3, 1.4, -0.75], [1.45, 0.98, -0.2]], [[1.5, 1.38, 0.95], [1.45, 0.95, 0.75]]]) bar([a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], 0.12, 0.13, M.dark);
    for (const y of [1.16, 1.28]) bar([1.42 * s, y, -0.3], [1.42 * s, y, 1.0], 0.05, 0.06, M.shade); box(0.4, 0.07, 1.12, 1.95 * s, 0.82, 0.36, M.dark); for (let i = 0; i < 5; i++) box(0.03, 0.02, 0.95, (1.82 + i * 0.065) * s, 0.86, 0.36, M.shade); for (const z of [0.05, 0.65]) bar([1.4 * s, 0.86, z], [1.85 * s, 0.8, z], 0.1, 0.06, M.steel);
    rod([1.2 * s, 1.2, -1.9], [1.2 * s, 1.2, -0.95], 0.045, M.steel); rod([1.2 * s, 1.06, -1.6], [1.2 * s, 1.06, -0.9], 0.05, M.trim); hose([[1.22 * s, 1.42, -1.95], [1.28 * s, 1.35, -1.5], [1.2 * s, 1.5, -1.0]], 0.03, M.black); slab([[-1.95, 1.62], [-1.9, 1.4], [-1.0, 1.32], [-0.8, 1.72]], 1.05 * s, 1.12 * s, M.pale, thin);
  });

  // MARK: Pale frame
  both((s) => {
    const wide = (z0, z1, x0, x1, y) => [[x0 * s, y, z0], [x1 * s, y, z0], [x1 * s, y, z1], [x0 * s, y, z1]];
    slab([[0.0, 1.92], [-0.52, 1.92], [-0.4, 1.68], [-0.14, 1.38], [1.0, 1.42], [1.16, 1.52], [1.16, 1.92]], 1.62 * s, 1.84 * s, M.hull, { bevel: 0.035 });
    skin([wide(0.0, -0.52, 1.62, 1.84, 1.9), wide(-0.5, -1.08, 1.6, 1.84, 2.95), wide(-0.66, -1.24, 1.28, 1.5, 3.34)], M.hull, { crease: 15 });
    beam([[1.14, 1.84, 1.5, 1.92, 0.22], [2.05, 1.44, 2.14, 2.53, 0.17], [2.75, 1.22, 2.32, 2.5, 0.13], [3.9, 0.84, 2.0, 2.1, 0.1]], M.hull, s);
    // Beam that runs over the seats to the front bar.
    skin([[[1.5 * s, 3.36, -1.22], [1.24 * s, 3.36, -1.22], [1.24 * s, 3.16, -1.16], [1.6 * s, 3.16, -1.16]], [[1.6 * s, 3.3, -0.66], [1.18 * s, 3.36, -0.86], [1.18 * s, 3.14, -0.86], [1.66 * s, 3.1, -0.62]], [[0.64 * s, 3.17, 0.8], [0.62 * s, 3.34, 0.22], [0.62 * s, 3.12, 0.22], [0.66 * s, 3.05, 0.84]]], M.hull, { crease: 15 });
    raise([[1.66 * s, 3.3, -0.98], [1.76 * s, 3.14, -0.98], [1.76 * s, 3.14, -0.72], [1.66 * s, 3.28, -0.76]], [s, 1, 0], 0.03, M.lamp, thin);
    for (const [y, z] of [[2.75, -0.78], [2.2, -0.42], [2.05, -0.35]]) raise([[1.85 * s, y + 0.07, z - 0.02], [1.85 * s, y - 0.06, z + 0.06], [1.85 * s, y - 0.06, z - 0.1]], [s, 0, 0], 0.015, M.black, { bevel: 0 });
    slab([[-0.62, 2.62], [-0.98, 2.62], [-0.86, 2.48], [-0.56, 2.48]], 1.83 * s, 1.87 * s, M.dark, thin); box(0.03, 0.05, 0.1, 1.86 * s, 1.47, 0.5, M.trim); box(0.03, 0.34, 0.07, 1.86 * s, 2.25, -0.06, M.pale, { turn: [0.45, 0, 0] }); hazard([1.86 * s, 1.98, -0.42], [1.86 * s, 2.2, -0.54], [0, 0.02, 0.06], [s, 0, 0], 5);
    // Plain raised band on the sill, hinges.
    slab([[0.0, 1.72], [0.0, 1.55], [0.98, 1.55], [0.98, 1.72]], 1.83 * s, 1.865 * s, M.hull, thin); for (let i = 0; i < 7; i++) box(0.012, 0.09, 0.07, 1.868 * s, 1.635, 0.1 + i * 0.13, M.pale); for (const z of [0.1, 0.9]) box(0.05, 0.1, 0.16, 1.83 * s, 1.4, z, M.dark);
    bar([1.62 * s, 2.9, -0.52], [1.36 * s, 3.1, -0.3], 0.07, 0.1, M.shade); for (const z of [1.35, 1.8]) box(0.03, 0.05, 0.16, (1.84 - (z - 1.14) * 0.44) * s, 1.72 + (z - 1.14) * 0.68, z, M.dark, { turn: [-0.6, -0.42 * s, 0] });
  });
  skin([[[0.63, 3.17, 0.8], [0.63, 3.34, 0.22], [-0.63, 3.34, 0.22], [-0.63, 3.17, 0.8]], [[0.63, 3.05, 0.84], [0.63, 3.12, 0.2], [-0.63, 3.12, 0.2], [-0.63, 3.05, 0.84]]], M.hull, { crease: 15 });
  box(1.0, 0.07, 0.04, 0, 3.11, 0.835, M.lamp); both((s) => box(0.05, 0.12, 0.06, 0.56 * s, 3.12, 0.83, M.lamp)); for (const [x, z] of [[0, 0.5], [0.15, 0.36], [-0.15, 0.36]]) raise([[x, 3.31 - (z - 0.3) * 0.28, z + 0.09], [x + 0.09, 3.345 - (z - 0.3) * 0.28, z - 0.06], [x - 0.09, 3.345 - (z - 0.3) * 0.28, z - 0.06]], up, 0.012, M.dark, { bevel: 0 });
  both((s) => { box(0.1, 0.05, 0.12, 0.36 * s, 3.32, 0.4, M.dark); });
  raise([[1.24, 3.3, -1.16], [1.2, 3.31, -0.86], [0.62, 3.31, 0.22], [-0.62, 3.31, 0.22], [-1.2, 3.31, -0.86], [-1.24, 3.3, -1.16]], up, 0.02, M.shade); raise([[1.2, 3.14, -1.16], [0.62, 3.14, 0.22], [-0.62, 3.14, 0.22], [-1.2, 3.14, -1.16]], [0, -1, 0], 0.02, M.dark); box(0.64, 0.24, 0.05, 0, 2.98, 0.2, M.trim); box(0.3, 0.05, 0.03, 0, 3.07, 0.235, M.dark);

  // MARK: Rear side boxes
  const T = (z) => (z > -1.6 ? 3.34 : z > -3.3 ? 3.34 - (-1.6 - z) * 0.235 : 2.94 - (-3.3 - z) * 0.7), B = (z) => (z > -1.72 ? 1.86 : z > -2.3 ? 1.86 + (-1.72 - z) * 0.9 : Math.min(2.52, 2.38 + (-2.3 - z) * 0.4));
  both((s) => {
    const ring = (z) => { const t = T(z), b = B(z), m = t - 0.62, low = Math.min(b, m - 0.08); return [[0.95, t - 0.02], [1.32, t], [1.5, t - 0.03], [1.74, m], [1.66, (m + low) / 2], [1.3, low + 0.02], [0.98, low]].map(([x, y]) => [x * s, y, z]); };
    skin([-1.1, -1.6, -1.72, -2.3, -2.7, -3.3, -3.6].map(ring), M.shade, { crease: 15 });
    skin([-1.0, -1.72, -0.55].slice(0, 2).map((z) => [[1.5, 2.1], [1.72, 2.1], [1.72, 1.8], [1.5, 1.8]].map(([x, y]) => [x * s, y, z])), M.shade); slab([[-0.56, 1.9], [-1.62, 1.9], [-1.72, 1.8], [-1.62, 1.73], [-0.48, 1.73]], 1.5 * s, 1.76 * s, M.dark, { bevel: 0.02 }); bar([1.75 * s, 1.9, -0.6], [1.75 * s, 1.9, -1.6], 0.04, 0.04, M.hull);
    slab([[-0.52, 1.92], [-1.04, 2.9], [-1.24, 3.2], [-1.24, 2.0], [-1.6, 1.92]], 1.52 * s, 1.76 * s, M.shade, thin); beam([[-1.06, 1.795, 2.72, 2.8, 0.05], [-1.0, 1.795, 2.55, 2.62, 0.05]], M.hull, s);
    // Pale rail on top, handles, tail lamp, end plate.
    beam([[-1.16, 1.54, 3.3, 3.375, 0.2], [-1.6, 1.54, 3.3, 3.375, 0.2], [-3.3, 1.54, 2.9, 2.975, 0.2], [-3.6, 1.54, 2.68, 2.76, 0.2]], M.hull, s); for (const z of [-1.35, -2.6]) box(0.12, 0.04, 0.14, 1.45 * s, T(z) + 0.045, z, M.dark); box(0.09, 0.05, 0.26, 1.45 * s, T(-3.1) + 0.05, -3.1, M.steel, { turn: [-0.23, 0, 0] });
    skin([[[1.38, 2.78], [1.55, 2.76], [1.6, 2.4], [1.42, 2.4]].map(([x, y]) => [x * s, y, -3.55]), [[1.38, 2.72], [1.55, 2.7], [1.59, 2.42], [1.43, 2.42]].map(([x, y]) => [x * s, y, -3.72])], M.pale); raise([[1.41 * s, 2.7, -3.72], [1.53 * s, 2.68, -3.72], [1.56 * s, 2.46, -3.72], [1.45 * s, 2.46, -3.72]], [0, 0, -1], 0.02, M.navRed, thin); box(0.14, 0.02, 0.14, 1.47 * s, 2.775, -3.6, M.navRed);
    const e = ring(-3.6), c = K.mean(e); raise(e.map((p) => K.mix(p, c, 0.2)), [0, 0, -1], 0.03, M.dark); raise(e.map((p) => K.mix(p, c, 0.36)), [0, 0, -1], 0.05, M.shade); slab([[-1.3, 3.2], [-3.2, 2.76], [-3.2, 2.4], [-1.3, 2.4]], 0.93 * s, 0.96 * s, M.dark, thin);
    // Mudguard over the rear wheel.
    const guard = [[-3.68, 2.6], [-2.6, 2.62], [-2.28, 2.42], [-1.78, 1.86]]; for (let i = 0; i < 3; i++) { const [a, b] = [guard[i], guard[i + 1]]; raise([[1.62 * s, a[1], a[0]], [(i ? 2.0 : 1.84) * s, a[1] + 0.06, a[0]], [2.0 * s, b[1] + 0.06, b[0]], [1.62 * s, b[1], b[0]]], up, 0.06, M.dark); }
    raise([[1.74 * s, 2.72, -2.95], [1.98 * s, 2.76, -2.95], [1.98 * s, 2.76, -2.62], [1.74 * s, 2.72, -2.62]], up, 0.02, M.shade); for (const z of [-3.2, -1.6]) raise([[1.755 * s, 2.52, z], [1.755 * s, 2.45, z - 0.05], [1.755 * s, 2.45, z + 0.05]], [s, 0, 0], 0.01, M.trim, { bevel: 0 });
  });

  // MARK: Hood and nose
  raise([[0.62, 2.5, 2.3], [0.6, 2.28, 3.75], [-0.6, 2.28, 3.75], [-0.62, 2.5, 2.3]], up, 0.05, M.shade, { base: 0.5 }); raise([[0.56, 2.5, 2.35], [0.55, 2.4, 3.0], [-0.55, 2.4, 3.0], [-0.56, 2.5, 2.35]], up, 0.09, M.shade); C.louvre(0, 2.4, 3.42, 0.6, 0.5, 8, [0.152, 0, 0], M.shade);
  both((s) => {
    for (const z of [3.15, 3.65]) box(0.16, 0.05, 0.05, 0.42 * s, 2.37 - (z - 3.2) * 0.15, z, M.steel);
    for (let i = 0; i < 8; i++) { const t = i / 8, a = K.mix([0.64, 2.46, 2.35], [1.2, 2.48, 2.35], t), b = K.mix([0.62, 2.2, 3.85], [0.86, 2.14, 3.85], t); bar([a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], 0.035, 0.05, M.dark); } raise([[0.6 * s, 2.44, 2.25], [1.3 * s, 2.46, 2.25], [0.82 * s, 2.08, 3.9], [0.6 * s, 2.14, 3.9]], up, 0.02, M.shade, { base: 0.25 });
    // Raised wings over the front wheels, lamps on their tips.
    raise([[1.42 * s, 2.5, 1.85], [1.78 * s, 2.74, 1.8], [1.74 * s, 2.74, 2.72], [1.3 * s, 2.5, 2.8]], [-0.4 * s, 1, 0], 0.05, M.dark); raise([[1.3 * s, 2.5, 2.76], [1.74 * s, 2.74, 2.7], [1.08 * s, 2.24, 3.86], [0.84 * s, 2.16, 3.72]], [-0.2 * s, 1, 0.3], 0.05, M.dark); raise([[1.5 * s, 2.69, 2.66], [1.64 * s, 2.755, 2.66], [1.56 * s, 2.705, 2.8]], [-0.3 * s, 1, 0], 0.06, M.trim, { bevel: 0 });
    skin([[[0.7, 2.28, 3.55], [1.12, 2.3, 3.5], [1.12, 2.02, 3.5], [0.7, 2.0, 3.55]], [[0.7, 2.24, 4.0], [1.04, 2.2, 3.92], [1.04, 2.04, 3.92], [0.7, 2.04, 4.0]]].map((q) => q.map(([x, y, z]) => [x * s, y, z])), M.dark); raise([[0.74 * s, 2.13, 4.0], [1.02 * s, 2.13, 3.94], [1.02 * s, 2.07, 3.94], [0.74 * s, 2.07, 4.0]], [0, 0, 1], 0.03, M.lamp, thin); bar([1.06 * s, 2.12, 3.9], [1.24 * s, 2.24, 3.74], 0.04, 0.06, M.lamp); box(0.14, 0.05, 0.14, 0.92 * s, 2.3, 3.75, M.steel);
    box(0.05, 0.17, 0.04, 0.43 * s, 2.1, 4.03, M.lamp); box(0.05, 0.15, 0.04, 0.6 * s, 1.2, 3.63, M.lamp); lathe([[0.05, -0.02], [0.075, -0.02], [0.075, 0.02], [0.05, 0.02], [0.05, -0.02]], 0.38 * s, 1.24, 3.62, M.steel, 'z', { segments: 14 });
    slab([[2.2, 2.3], [3.6, 2.0], [3.45, 1.0], [2.2, 0.9]], 0.5 * s, 0.82 * s, M.dark); box(0.16, 0.3, 0.2, 0.92 * s, 1.72, 3.2, M.shade, { turn: [0, 0, 0.15 * s] });
  });
  box(1.16, 0.34, 0.5, 0, 2.12, 3.76, M.dark, { bevel: 0.05 }); box(0.6, 0.24, 0.1, 0, 2.18, 4.02, M.shade); box(0.24, 0.06, 0.06, 0, 2.27, 4.08, M.steel); hazard([-0.1, 2.17, 4.08], [0.1, 2.17, 4.08], up.map((e) => e * 0.03), [0, 0, 1], 6);
  raise([[-0.54, 1.95, 3.62], [0.54, 1.95, 3.62], [0.54, 1.02, 3.55], [-0.54, 1.02, 3.55]], [0, 0, 1], 0.06, M.shade, { base: 1 }); box(0.28, 0.07, 0.05, 0, 1.14, 3.64, M.steel); for (const s of [-1, 1]) box(0.34, 0.05, 0.4, 0.45 * s, 0.86, 3.2, M.dark);

  // MARK: Cabin
  box(3.1, 0.1, 2.4, 0, 1.42, 0.5, M.dark); raise([[1.5, 1.45, 1.4], [1.3, 2.4, 2.2], [-1.3, 2.4, 2.2], [-1.5, 1.45, 1.4]], [0, 0, -1], 0.03, M.dark); raise([[1.38, 2.48, 1.98], [1.24, 2.5, 2.3], [-1.24, 2.5, 2.3], [-1.38, 2.48, 1.98]], up, 0.03, M.trim); bar([1.3, 2.5, 2.3], [-1.3, 2.5, 2.3], 0.12, 0.1, M.hull);
  both((s) => {
    // Dashboard blocks, a wheel to port, seats with belts, door sills.
    const p = (z, y) => [z, y]; slab([p(1.98, 2.52), p(1.52, 2.62), p(1.36, 2.5), p(1.3, 2.28), p(1.55, 2.1), p(1.98, 2.2)], 0.28 * s, 1.18 * s, M.trim, { bevel: 0.05 }); for (const x of [0.4, 1.06]) slab([p(1.8, 2.6), p(1.46, 2.68), p(1.3, 2.52), p(1.4, 2.4), p(1.8, 2.46)], (x - 0.1) * s, (x + 0.1) * s, M.trim, { bevel: 0.03 }); raise([[0.52 * s, 2.5, 1.33], [0.94 * s, 2.5, 1.33], [0.94 * s, 2.3, 1.28], [0.52 * s, 2.3, 1.28]], [0, 0.2, -1], 0.02, M.display, thin);
    G.seat(0.72 * s, 1.72, 0.38, { lean: 0.42, k: 1.12 }); box(0.4, 0.06, 0.6, 1.4 * s, 1.9, 0.6, M.trim, { turn: [0, 0.1 * s, 0] }); bar([1.52 * s, 1.95, 0.1], [1.4 * s, 1.95, 1.3], 0.18, 0.08, M.trim); bar([1.4 * s, 1.95, 1.3], [1.24 * s, 2.45, 2.0], 0.12, 0.08, M.trim);
    for (const x of [0.42, 1.02]) { bar([x * s, 1.9, -0.2], [(0.72 + (x - 0.72) * 0.75) * s, 3.05, -0.52], 0.05, 0.05, M.black); } bar([0.5 * s, 3.05, -0.52], [0.95 * s, 3.05, -0.52], 0.05, 0.05, M.black);
  });
  slab([[1.6, 2.35], [1.35, 2.2], [0.3, 1.86], [-0.2, 1.8], [-0.2, 1.45], [1.6, 1.45]], -0.22, 0.22, M.trim); for (let i = 0; i < 6; i++) cylinder(0.025, 0.04, -0.1 + (i % 2) * 0.2, 1.93 + Math.floor(i / 2) * 0.05, 0.5 + Math.floor(i / 2) * 0.15, M.steel, 'y', { segments: 8 }); box(0.1, 0.06, 0.2, 0, 2.15, 1.05, M.steel);
  { const g = G.at(null, 0.72, 2.28, 1.06, [-0.5, 0, 0]), o = { parent: g, segments: 28 }; lathe([[0.17, -0.02], [0.205, -0.02], [0.205, 0.02], [0.17, 0.02], [0.17, -0.02]], 0, 0, 0, M.black, 'z', o); box(0.34, 0.06, 0.03, 0, 0, 0, M.dark, { parent: g }); cylinder(0.05, 0.3, 0, 0, 0.14, M.trim, 'z', { parent: g, segments: 12 }); }

  // MARK: Bed
  const tail = () => { box(2.0, 0.24, 0.42, 0, 1.84, -3.22, M.shade, { bevel: 0.05 }); both((s) => { C.louvre(0.72 * s, 1.84, -3.44, 0.34, 0.16, 4, C.FACE.back, M.steel); }); box(0.5, 0.05, 0.02, 0, 1.86, -3.44, M.dark); };
  tail(); box(1.95, 0.08, 1.45, 0, 1.75, -1.85, M.dark); for (let i = 0; i < 9; i++) box(0.1, 0.04, 1.35, -0.8 + i * 0.2, 1.81, -1.85, M.shade); box(0.56, 0.08, 0.3, 0, 1.4, -2.72, M.shade); raise([[-0.45, 1.68, -2.55], [0.45, 1.68, -2.55], [0.45, 1.2, -2.85], [-0.45, 1.2, -2.85]], [0, 0.4, -1], 0.04, M.steel); both((s) => { cylinder(0.13, 0.36, 0.7 * s, 1.86, -2.78, M.dark, 'z', { segments: 16 }); });
  if (is('base', 'tr', 'mt')) { box(2.3, 0.3, 0.12, 0, 3.12, -1.12, M.shade); box(1.3, 0.16, 0.03, 0, 3.1, -1.19, M.dark); both((s) => box(0.16, 0.1, 0.03, 0.86 * s, 3.1, -1.19, M.black)); raise([[-1.6, 2.0, -0.62], [1.6, 2.0, -0.62], [1.5, 1.5, -0.4], [-1.5, 1.5, -0.4]], [0, 0, -1], 0.03, M.dark); }
  if (is('rn', 'rc', 'aa')) {
    // Closed body between the side boxes.
    const deck = is('rc') ? M.hull : M.shade, S = [-1.1, -1.6, -3.3, -3.62]; skin(S.map((z) => { const t = T(z) + 0.02; return [[-1.36, t], [1.36, t], [1.0, t - 0.7], [-1.0, t - 0.7]].map(([x, y]) => [x, y, z]); }), deck, { crease: 15 }); raise([[-1.1, 2.62, -3.6], [1.1, 2.62, -3.6], [0.9, 1.95, -3.42], [-0.9, 1.95, -3.42]], [0, 0, -1], 0.05, M.dark); raise([[-0.8, 2.5, -3.6], [0.8, 2.5, -3.6], [0.7, 2.1, -3.49], [-0.7, 2.1, -3.49]], [0, 0, -1], 0.08, M.shade); box(0.4, 0.05, 0.05, 0, 2.3, -3.63, M.steel);
  }
  const deckAt = (x, z, d = 0) => [x, T(z) + 0.02 + d, z], tilt = 0.231;
  if (is('rn')) {
    const g = G.at(null, 0, 3.4, -1.45, [0.1 - tilt, 0, 0]), o = { parent: g, segments: 56, crease: 25 }; lathe([[0, 0.14], [0.2, 0.14], [0.24, 0.17], [0.3, 0.17], [0.32, 0.13], [0.6, 0.13], [0.62, 0.1], [0.96, 0.08], [1.02, 0.02], [1.02, -0.3], [0, -0.3]], 0, 0, 0, M.shade, 'y', o);
    for (const [a, b, h, m] of [[0.42, 0.46, 0.145, M.steel], [0.9, 0.93, 0.095, M.dark], [0.22, 0.25, 0.185, M.steel]]) lathe([[a, h - 0.03], [b, h - 0.03], [b, h], [a, h], [a, h - 0.03]], 0, 0, 0, m, 'y', o); cylinder(0.18, 0.03, 0, 0.15, 0, M.display, 'y', { parent: g, segments: 32 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; box(0.05, 0.02, 0.05, Math.cos(a) * 0.77, 0.115, Math.sin(a) * 0.77, M.dark, { parent: g, turn: [0, -a, 0] }); }
    both((s) => { C.louvre(0.36 * s, T(-3.0) + 0.04, -3.0, 0.5, 0.72, 7, [-tilt, 0, 0], M.dark); raise([deckAt(1.2 * s, -1.2, 0), deckAt(1.32 * s, -1.2, 0), deckAt(1.26 * s, -1.32, 0)], up, 0.02, M.trim, { bevel: 0 }); }); bar([0.5, 3.3, -2.4], [0.5, 3.45, -2.4], 0.04, 0.04, M.steel);
  }
  if (is('rc')) {
    raise([deckAt(0.52, -0.75, 0.01), deckAt(0.64, -1.62), deckAt(0.64, -3.35), deckAt(-0.64, -3.35), deckAt(-0.64, -1.62), deckAt(-0.52, -0.75, 0.01)].map(([x, y, z], i) => [x, i % 5 === 0 ? 3.36 : y, z]), up, 0.08, M.hull); box(0.34, 0.07, 0.3, 0, 3.4, -0.72, M.dark); box(0.2, 0.02, 0.2, 0, 3.44, -0.72, M.black);
    for (let i = 0; i < 4; i++) { const z = -2.1 - i * 0.36; for (const s of [-1, 1]) bar([0, T(z) + 0.14, z], [0.95 * s, T(z) + 0.1, z - 0.06], 0.15, 0.06, M.dark); both((s) => bar([0.95 * s, T(z) + 0.1, z - 0.06], [1.0 * s, T(z) + 0.02, z - 0.06], 0.15, 0.08, M.dark)); }
    both((s) => { raise([deckAt(0.86 * s, -2.55), deckAt(1.2 * s, -2.55), deckAt(1.2 * s, -3.35), deckAt(0.86 * s, -3.35)], up, 0.05, M.dark); raise([deckAt(0.95 * s, -2.65, 0.05), deckAt(1.12 * s, -2.65, 0.05), deckAt(1.12 * s, -3.25, 0.05), deckAt(0.95 * s, -3.25, 0.05)], up, 0.02, M.lamp, thin); box(0.06, 0.03, 0.14, 0.68 * s, 3.42, -1.4, M.dark); });
  }
  if (is('aa')) {
    const g = G.at(null, 0, 3.4, -1.0), o = { parent: g, segments: 56, crease: 25 }; lathe([[0, 0.1], [0.12, 0.1], [0.14, 0.13], [0.3, 0.13], [0.34, 0.09], [0.5, 0.09], [0.54, 0.12], [0.72, 0.1], [0.76, 0.03], [0.76, -0.2], [0, -0.2]], 0, 0, 0, M.dark, 'y', o); cylinder(0.1, 0.03, 0, 0.11, 0, M.screen, 'y', { parent: g, segments: 24 }); for (const [r, n] of [[0.24, 10], [0.42, 16]]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; box(0.03, 0.02, 0.05, Math.cos(a) * r, r > 0.3 ? 0.1 : 0.14, Math.sin(a) * r, M.display, { parent: g, turn: [0, -a, 0] }); }
    for (let i = 0; i < 6; i++) { const x = ((i % 3) - 1) * 0.32, z = -2.1 - Math.floor(i / 3) * 0.42, h = G.at(null, x * 1.0, T(z) + 0.03, z, [-tilt, 0, 0]); lathe([[0, 0.05], [0.09, 0.05], [0.1, 0.03], [0.13, 0.03], [0.14, 0.07], [0.16, 0.07], [0.17, 0], [0, 0]], 0, 0, 0, M.shade, 'y', { parent: h, segments: 20 }); cylinder(0.05, 0.03, 0, 0.05, 0, M.steel, 'y', { parent: h, segments: 12 }); }
    both((s) => { // Rack lifted at the rear side, its two missiles.
      const r = G.at(null, 0.98 * s, 3.3, -2.2, [-0.12, 0, 0]), q = { parent: r }; box(0.5, 0.1, 2.1, 0, 0, 0, M.dark, q); box(0.46, 0.26, 1.35, 0, 0.18, -0.3, M.shade, { ...q, bevel: 0.05 }); for (const x of [-0.11, 0.11]) { lathe([[0, 0.72], [0.03, 0.66], [0.08, 0.42], [0.09, 0.3], [0.09, -0.1], [0, -0.1]], x, 0.2, 0.5, M.white, 'z', { parent: r, segments: 16 }); lathe([[0, 0.725], [0.02, 0.69], [0.034, 0.64]], x, 0.2, 0.5, M.steel, 'z', { parent: r, segments: 16 }); }
      for (const z of [-0.85, 0.0]) box(0.52, 0.3, 0.1, 0, 0.18, z, M.dark, q); box(0.3, 0.03, 0.7, 0, 0.33, -0.4, M.dark, q); box(0.16, 0.06, 0.16, 0.5 * s - 0.5 * s, 0.34, -0.9, M.navRed, q); box(0.5, 0.05, 0.6, 0.06 * s, 0.42, 0.62, M.shade, { parent: r, turn: [-0.35, 0, 0] });
    });
  }
  if (is('tr', 'mt')) {
    const g = G.at(null, 0, 3.05, -2.0), o = { parent: g, segments: 48, crease: 25 }; lathe([[0.7, -0.12], [0.84, -0.12], [0.88, -0.04], [0.88, 0.06], [0.8, 0.12], [0.7, 0.1], [0.7, -0.12]], 0, 0, 0, M.shade, 'y', o); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; box(0.05, 0.05, 0.06, Math.cos(a) * 0.88, 0, Math.sin(a) * 0.88, M.steel, { parent: g, turn: [0, -a, 0] }); }
    cylinder(0.66, 0.08, 0, -0.95, 0, M.dark, 'y', { parent: g, segments: 32 }); for (let i = 0; i < 6; i++) box(1.0, 0.02, 0.08, 0, -0.9, -0.4 + i * 0.16, M.shade, { parent: g }); both((s) => { bar([0.72 * s, -0.95, 0.1], [0.78 * s, 0, 0.1], 0.08, 0.1, M.dark, { parent: g }); bar([0.95 * s, -0.1, -0.75], [0.62 * s, 0, -0.6], 0.12, 0.1, M.dark, { parent: g }); bar([1.0 * s, 0.1, 0.4], [0.75 * s, 0, 0.4], 0.12, 0.12, M.dark, { parent: g }); });
    // Mount, gun and its shields.
    box(0.5, 0.22, 0.4, 0, 0.18, 0.78, M.dark, { parent: g, bevel: 0.04 }); box(0.3, 0.26, 0.62, 0, 0.4, 0.95, M.shade, { parent: g, bevel: 0.05 }); C.gun(0, 0.42, 1.55, 1.9, 0.9, g); both((s) => { bar([0.12 * s, 0.35, 0.6], [0.22 * s, 0.36, 0.2], 0.05, 0.06, M.black, { parent: g }); const w = G.at(g, 0.5 * s, 0.24, 0.72, [0, 0, 0]); slab([[0.32, -0.12], [0.18, 0.22], [-0.3, 0.26], [-0.4, 0.1], [-0.3, -0.12]], -0.04, 0.04, is('mt') ? M.hull : M.white, { parent: w, bevel: 0.02 }); bar([-0.3 * s, 0, 0], [0, 0, 0], 0.06, 0.08, M.dark, { parent: w }); });
    bar([0.6, 0.1, -0.6], [0.7, 1.1, -0.9], 0.012, 0.012, M.black, { parent: g });
    if (is('mt')) both((s) => { const p = G.at(g, 1.02 * s, 0.42, 0.1, [-0.08, 0, 0]), q = { parent: p }; bar([-0.4 * s, -0.2, 0.1], [0, 0, 0.1], 0.14, 0.16, M.dark, q); skin([[0.42, 0.24, 0.2], [0.35, 0.28, 0.24], [-0.6, 0.3, 0.26], [-0.8, 0.2, 0.16]].map(([z, a, b]) => [[a, b * 0.6], [a * 0.6, b], [-a * 0.6, b], [-a, b * 0.6], [-a, -b * 0.6], [-a * 0.6, -b], [a * 0.6, -b], [a, -b * 0.6]].map(([x, y]) => [x, y, z])), M.dark, { parent: p, crease: 15 }); for (const [x, y] of [[0.11, 0.09], [-0.11, 0.09], [0.11, -0.1], [-0.11, -0.1]]) { lathe([[0, 0.5], [0.025, 0.44], [0.075, 0.2], [0.085, 0], [0, 0]], x, y, 0.35, M.white, 'z', { parent: p, segments: 16 }); } box(0.5, 0.05, 0.6, 0, 0.27, -0.1, M.hull, q); });
  }

  return bake(THREE, root, { moving: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], share: { Wheel_FR: 'Wheel_FL', Wheel_RL: 'Wheel_FL', Wheel_RR: 'Wheel_FL' }, noShadow: ['Lamp', 'Screen', 'Display', 'NavRed'], maxEdge: 0.9, uv: (material, p, n) => boxMap(p, n) });
}
