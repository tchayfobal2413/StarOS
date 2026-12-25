// Original Anvil Carrack and its Expedition variant, modelled by hand from the published plans (above,
// below, side, front, rear) and public views. No game asset is used; rooms behind the bridge and the
// vehicle bay are only suggested. The Expedition has the same shape with its white and red livery.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 126 × 74 × 28 m.
// Named nodes for the app: "Ramp" (the chin door, hinged at its aft edge: turning +X lowers its forward end)
// and "Gear_*" (stored folded, +90° about X deploys them; the aft pair stands under the lower fins).
// "EngineGlow" lights up with engine power.

import { bake } from '../asgard/detail.js';
import { pipes } from '../asgard/pipes.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

const LOOKS = {
  base: { hull: 0x85888b, shade: 0x43464a, dark: 0x292b2e, trim: 0xa81410, bold: false },
  expedition: { hull: 0xd4d6d8, shade: 0x4b5054, dark: 0x292b2e, trim: 0xb81812, bold: true },
};
export const buildCarrack = (THREE) => build(THREE, 'base');
export const buildCarrackExpedition = (THREE) => build(THREE, 'expedition');

function build(THREE, version) {
  const look = LOOKS[version], M = hullPaint(THREE, look);
  M.glass.color.setHex(0x2c5f86); M.glass.opacity = 0.4;
  M.hot = new THREE.MeshStandardMaterial({ name: 'Hot', color: 0xd01810, emissive: 0xff2010, emissiveIntensity: 0.9 });
  const root = new THREE.Group();
  root.name = version === 'base' ? 'AnvilCarrack' : 'AnvilCarrackExpedition';
  const K = hullKit(THREE, root, M);
  const { body, patch, rect, stripe, plates, raise, box, bar, both, side, mix, skin, slab, prism, lathe, cylinder, group } = K;
  const { pipe } = pipes(THREE, K, M);
  const hub = (profile, x, y, z, s, material, n = 32, kit = K) => { const m = kit.lathe(profile, x * s, y, z, material, 'x', { segments: n, crease: 25 }); if (s < 0) m.rotation.z += Math.PI; return m; };
  const nozzle = (profile, x, y, z, material, n = 40) => { const m = lathe(profile, x, y, z, material, 'z', { segments: n, crease: 22 }); m.rotation.x = -Math.PI / 2; return m; };
  const curve = (table) => (z) => { let i = 0; while (i < table.length - 2 && z < table[i + 1][0]) i++; const [a, b] = [table[i], table[i + 1]], t = (z - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; };
  /** Rounded slot window, two long points of a facet. */
  const slot = (b, i, z0, z1, u0, u1, s, h = 0.1) => { patch(b, i, [[z0, (u0 + u1) / 2], [z0 - 0.5, u0], [z1 + 0.5, u0], [z1, (u0 + u1) / 2], [z1 + 0.5, u1], [z0 - 0.5, u1]], h, M.steel, { s }); patch(b, i, [[z0 - 0.4, (u0 + u1) / 2], [z0 - 0.7, u0 + 0.05], [z1 + 0.7, u0 + 0.05], [z1 + 0.4, (u0 + u1) / 2], [z1 + 0.7, u1 - 0.05], [z0 - 0.7, u1 - 0.05]], h + 0.03, M.black, { s }); };

  // MARK: Forward hull
  const deckX = curve([[52, 4.7], [45, 5.6], [33, 7.2], [26, 9.6], [0, 9.9], [-12, 10]]), deckY = curve([[52, 4.6], [45, 5.2], [33, 5.9], [26, 6.3], [0, 7.4], [-12, 7.9]]);
  const nose = body(M.hull, [
    [52, [4.7, 4.6], [6.0, 3.3], [8.5, -1.1], [8.9, -3.0], [6.6, -3.2]], [45, [5.6, 5.2], [7.3, 3.9], [10.5, -0.9], [11.0, -3.4], [8.4, -3.6]],
    [33, [7.2, 5.9], [9.2, 4.3], [12.6, -0.5], [13.1, -3.9], [10.8, -4.1]], [26, [9.6, 6.3], [10.4, 4.9], [13.6, -0.2], [14.0, -4.2], [11.5, -4.4]],
    [14, [9.75, 6.85], [11, 5.2], [14.5, 0.2], [14.8, -4.6], [12.4, -4.8]], [0, [9.9, 7.4], [11.3, 5.6], [14.8, 0.9], [15.2, -5.0], [12.6, -5.2]], [-12.5, [10, 7.9], [11.7, 6.0], [15.6, 1.5], [16.0, -5.3], [12.9, -5.5]],
  ], { sym: true });
  // Dark walking deck, in a strip per station.
  { const zs = [48.6, 45, 33, 26, 12, 0, -12]; for (let i = 0; i + 1 < zs.length; i++) { const [a, b] = [zs[i], zs[i + 1]], q = (z, s) => [(deckX(z) - 0.25) * s, deckY(z), z]; raise([q(a, 1), q(a, -1), q(b, -1), q(b, 1)], [0, 1, 0], 0.12, M.shade, { base: 0.05 }); } }
  raise([[-4.4, 4.62, 51.9], [4.4, 4.62, 51.9], [5.0, 4.9, 48.9], [2.6, 5.15, 46.6], [-2.6, 5.15, 46.6], [-5.0, 4.9, 48.9]], [0, 1, 0], 0.2, M.hull);
  for (let i = 0; i < 5; i++) box(0.35, 0.06, 1.4, -2.4 + i * 1.2, 5.12, 49.6, M.shade, { turn: [-0.08, (i - 2) * 0.35, 0] });
  const onDeck = (list, h, material, base = 0.1) => raise(list.map(([x, z]) => [x, deckY(z) + base, z]), [0, 1, 0], h, material);
  // Bridge scoop, central spine, hangar doors.
  prism([[-4.7, 5.6], [-4.4, 7.4], [-3.4, 7.85], [3.4, 7.85], [4.4, 7.4], [4.7, 5.6]], 19.5, 33.4, M.shade, { bevel: 0.1 });
  raise([[-4.4, 6.0, 34.6], [4.4, 6.0, 34.6], [3.3, 7.95, 33.2], [-3.3, 7.95, 33.2]], [0, 0.6, 1], 0.12, M.dark); raise([[-3.6, 6.35, 34.55], [3.6, 6.35, 34.55], [2.9, 7.5, 33.75], [-2.9, 7.5, 33.75]], [0, 0.6, 1], 0.08, M.black); box(8.2, 0.35, 1.4, 0, 7.75, 33.2, M.shade, { bevel: 0.1 });
  box(5.0, 0.2, 10.5, 0, 7.95, 25.6, M.dark, { bevel: 0.05 }); box(2.2, 0.35, 8.6, 0, 8.02, 25, M.shade, { bevel: 0.08 }); for (const x of [-3.6, 3.6]) box(0.3, 0.12, 11, x, 7.88, 25.8, M.dark);
  prism([[-1.9, 6.4], [-1.5, 7.6], [1.5, 7.6], [1.9, 6.4]], 10.6, 19.6, M.dark, { bevel: 0.08 }); box(1.9, 0.2, 3.4, 0, 7.7, 12.8, M.steel, { bevel: 0.05 }); box(2.0, 0.3, 2.2, 0, 7.75, 17.4, M.shade, { bevel: 0.08 });
  onDeck([[-5.4, 10.4], [5.4, 10.4], [7.4, 8.4], [7.4, -9], [5.6, -11], [-5.6, -11], [-7.4, -9], [-7.4, 8.4]], 0.55, M.shade); onDeck([[-4.9, 9.7], [4.9, 9.7], [6.8, 7.8], [6.8, -8.6], [5.2, -10.3], [-5.2, -10.3], [-6.8, -8.6], [-6.8, 7.8]], 0.75, M.steel);
  onDeck([[-2.8, 2.2], [2.8, 2.2], [4.6, 0.2], [4.6, -8.6], [-4.6, -8.6], [-4.6, 0.2]], 1.0, M.shade); onDeck([[-2.6, 1.2], [2.6, 1.2], [3.6, 0], [3.6, -7.4], [-3.6, -7.4], [-3.6, 0]], 1.08, M.steel); onDeck([[-3.2, 7.4], [3.2, 7.4], [3.2, 5.0], [-3.2, 5.0]], 0.95, M.dark); for (const z of [-0.8, -6.2]) onDeck([[-1.2, z], [1.2, z], [1.2, z - 0.5], [-1.2, z - 0.5]], 1.15, M.dark); onDeck([[-0.06, 7.4], [0.06, 7.4], [0.06, -8.6], [-0.06, -8.6]], 1.12, M.black);
  both((s) => {
    // Hazard slats round the hangar, deck fittings, landing lamps.
    for (let i = 0; i < 9; i++) { const z = 18.6 - i * 1.05; onDeck([[2.9 * s, z - 1.6], [(5.9 + i * 0.09) * s, z + 0.6], [(5.9 + i * 0.09) * s, z], [2.9 * s, z - 2.2]].filter(([, q]) => q > 8.4), 0.05, M.black); }
    for (let i = 0; i < 4; i++) onDeck([[7.0 * s, -9.2 - i * 0.55], [8.6 * s, -8.4 - i * 0.55], [8.6 * s, -8.7 - i * 0.55], [7.0 * s, -9.5 - i * 0.55]], 0.05, M.black);
    for (let i = 0; i < 3; i++) onDeck([[2.9, 0.8], [3.9, 0.8], [4.3, 0.2], [3.9, -0.8], [2.9, -0.8]].map(([x, z]) => [x * s, 40 - i * 2.0 + z]), 0.08, M.dark);
    onDeck([[4.0, 0], [4.35, 1.6], [4.7, 1.8], [5.0, 1.6], [4.9, -1.5], [4.5, -1.8], [4.1, -1.5]].map(([x, z]) => [x * s, 45.6 + z]), 0.1, M.steel); onDeck([[4.25, 1.2], [4.65, 1.4], [4.6, -1.2], [4.3, -1.3]].map(([x, z]) => [x * s, 45.6 + z]), 0.14, M.black);
    for (const [x, z] of [[5.6, 30], [6.0, 26.5], [8.4, 14], [8.4, -7]]) onDeck([[x * s, z], [(x + 0.8) * s, z], [(x + 0.8) * s, z - 1.6], [x * s, z - 1.6]], 0.14, M.dark);
    stripe(nose, 0, [[45, 0.1], [33.2, 0.1], [26, 0.12], [-1, 0.12]], look.bold ? 0.45 : 0.42, M.trim, { s, h: 0.06 }); onDeck([[1.9 * s, 44], [2.05 * s, 44], [2.05 * s, 35.5], [1.9 * s, 35.5]], 0.05, M.trim); onDeck([[5.0 * s, 32], [5.15 * s, 32], [7.8 * s, 12], [7.65 * s, 12]], 0.05, M.trim);
    onDeck([[8.0 * s, 6], [9.2 * s, 6], [9.2 * s, -10], [8.0 * s, -10]], 0.25, M.shade); onDeck([[8.2 * s, 5.6], [8.7 * s, 5.6], [8.7 * s, -9.6], [8.2 * s, -9.6]], 0.3, M.steel);
    // Side: long stepped strakes and the two antenna slots.
    plates(nose, 1, 50, -11.5, { s, rows: [0.04, 0.35, 0.7, 0.98], step: 7, chance: 0.75 }); plates(nose, 2, 50, -11.5, { s, rows: [0.05, 0.95], step: 6, chance: 0.9 }); plates(nose, 0, 24, -11, { s, rows: [0.3, 0.95], step: 8, chance: 0.8 });
    const strake = (z0, z1, u0, u1, h) => patch(nose, 1, [[z0, u1], [z0 - 1.6, u0], [z1, u0 * 0.5], [z1, u1 * 0.72]], h, M.hull, { s });
    strake(47, -12, 0.42, 0.6, 0.5); strake(38, -12, 0.16, 0.34, 0.9); patch(nose, 1, [[36, 0.62], [34, 0.56], [-12, 0.42], [-12, 0.47]], 0.55, M.black, { s }); patch(nose, 1, [[29, 0.37], [27, 0.32], [-12, 0.26], [-12, 0.3]], 0.55, M.dark, { s });
    patch(nose, 1, [[31, 0.98], [27, 0.86], [-10, 0.55], [-12, 0.56], [-12, 0.66], [-9, 0.66]], 0.12, M.dark, { s }); patch(nose, 1, [[25, 0.98], [21, 0.9], [-9, 0.62], [-12, 0.66], [-12, 0.86]], 0.3, M.hull, { s });
    patch(nose, 1, rect(9, -9.5, 0.12, 0.17), 0.98, M.dark, { s }); patch(nose, 1, rect(7, -8, 0.13, 0.155), 1.02, M.steel, { s }); patch(nose, 0, rect(7, -8.5, 0.5, 0.75), 0.12, M.dark, { s }); patch(nose, 0, rect(5, -4, 0.58, 0.67), 0.18, M.steel, { s });
    stripe(nose, 1, [[45.5, 0.0], [47.6, 0.36]], 0.2, M.trim, { s, h: 0.07 }); stripe(nose, 1, [[40, 0.02], [41, 0.3], [42.5, 0.36]], 0.12, M.trim, { s, h: 0.07 }); stripe(nose, 1, [[11, 0.24], [9.4, 0.27], [5.5, 0.26]], 0.1, M.trim, { s, h: 0.62 });
    slot(nose, 2, 42.5, 38.6, 0.3, 0.7, s); patch(nose, 2, [[31, 0.3], [24.6, 0.24], [25.2, 0.62], [30.4, 0.66]], 0.06, M.steel, { s }); patch(nose, 2, [[30.6, 0.35], [25, 0.3], [25.4, 0.58], [30.2, 0.6]], 0.1, M.black, { s }); patch(nose, 1, [[34.5, 0.8], [30.5, 0.72], [30.8, 0.88], [33.4, 0.93]], 0.1, M.black, { s });
    patch(nose, 2, rect(6.5, -2, 0.12, 0.72), 0.08, M.steel, { s }); for (let i = 0; i < 6; i++) patch(nose, 2, rect(5.8 - i * 1.2, 5.0 - i * 1.2, 0.25 + (i % 2) * 0.22, 0.36 + (i % 2) * 0.22), 0.13, M.hull, { s });
    for (let i = 0; i < 7; i++) patch(nose, 2, [[9.4, 0.12 + i * 0.1], [8.4, 0.16 + i * 0.1], [8.4, 0.21 + i * 0.1], [9.4, 0.17 + i * 0.1]], 0.04, M.dark, { s }); for (const z of [-3.4, -7.4]) patch(nose, 2, [[z, 0.1], [z - 0.7, 0.1], [z - 2.4, 0.75], [z - 1.7, 0.75]], 0.08, M.shade, { s });
    for (const z of [22, 17]) patch(nose, 2, rect(z, z - 3, 0.62, 0.8), 0.05, M.hull, { s }); for (const z of [51.0, 50.3]) hub([[0.2, 0], [0.2, 0.08], [0, 0.08]], 8.75, -2.2, z, s, M.black, 14);
    // Pointed cheek plates beside the bridge.
    { const c = (o) => [[51.9, 5.9 + o, -3.15], [51.9, 8.85, -3.0], [51.9, 8.45, -1.1], [51.9, 5.9 + o, -0.6]], q = c(0.4).map(([z, x, y]) => [x * s, y, z]), tip = [[6.3, -3.1, 57.2], [8.0, -3.1, 57.0], [8.0, -2.75, 57.0], [6.3, -2.6, 57.2]].map(([x, y, z]) => [x * s, y, z]); skin([q, tip], M.hull, { crease: 20 }); raise([q[0], q[1], tip[1], tip[0]], [0, -1, 0], 0.05, M.shade); }
    // Under-shelf shadow gap and light strip.
    patch(nose, 3, rect(50, -11, 0.15, 0.85), 0.04, M.steel, { s }); plates(nose, 3, 49, -11, { s, rows: [0.18, 0.82], step: 4, chance: 0.8, material: M.shade });
  });

  // MARK: Bridge glass
  const G = [[52.1, [4.5, 4.55], [5.7, 1.4], [4.7, -1.9]], [57.4, [3.9, 3.0], [4.9, 0.5], [3.9, -1.85]], [63.2, [2.3, -0.1], [3.2, -0.75], [2.4, -1.5]]].map(([z, ...p]) => p.map(([x, y]) => [x, y, z]));
  const pane = (p, out) => raise(p, out, 0.02, M.glass, { base: 0.02, bevel: 0 }), f = (p, s) => [p[0] * s, p[1], p[2]];
  for (let i = 0; i < 2; i++) { const [a, b] = [G[i], G[i + 1]]; pane([f(a[0], 1), f(a[0], -1), f(b[0], -1), f(b[0], 1)], [0, 1, 0.2]); raise([f(a[2], 1), f(a[2], -1), f(b[2], -1), f(b[2], 1)], [0, -1, 0], 0.15, M.dark); both((s) => { pane([a[0], a[1], b[1], b[0]].map((p) => f(p, s)), [s, 0.5, 0]); pane([a[1], a[2], b[2], b[1]].map((p) => f(p, s)), [s, -0.4, 0]); }); }
  pane([G[2][0], G[2][1], G[2][2]].map((p) => f(p, 1)).concat([G[2][2], G[2][1], G[2][0]].map((p) => f(p, -1))), [0, 0, 1]);
  both((s) => { for (let k = 0; k < 3; k++) for (let i = 0; i < 2; i++) bar(f(G[i][k], s), f(G[i + 1][k], s), 0.28, 0.24, k === 1 ? M.hull : M.dark); for (let k = 0; k < 2; k++) { bar(f(G[1][k], s), f(G[1][k + 1], s), 0.22, 0.2, M.dark); bar(f(G[2][k], s), f(G[2][k + 1], s), 0.26, 0.26, M.dark); bar(f(G[0][k], s), f(G[0][k + 1], s), 0.4, 0.5, M.hull); } bar(f(G[0][1], s), f(G[1][2], s), 0.16, 0.16, M.hull); bar(f(G[1][0], s), f(mix(G[1][1], G[2][1], 0.5), s), 0.16, 0.16, M.dark); });
  for (const [i, k] of [[1, 0], [2, 0], [2, 2]]) bar(f(G[i][k], 1), f(G[i][k], -1), 0.24, 0.24, M.dark); bar(f(G[0][0], 1), f(G[0][0], -1), 0.4, 0.5, M.hull); raise([[-3.3, 4.6, 52], [3.3, 4.6, 52], [2.7, 3.8, 54.9], [-2.7, 3.8, 54.9]], [0, 1, 0.3], 0.12, M.shade);
  box(8.6, 0.12, 7, 0, -1.55, 54.2, M.dark); box(8.8, 6.0, 0.1, 0, 1.4, 52.15, M.black); box(2.0, 2.6, 0.06, 0, -0.2, 52.24, M.shade, { bevel: 0.03 }); box(5.6, 0.1, 0.06, 0, 3.6, 52.25, M.lamp); both((s) => { box(0.08, 3.2, 0.06, 2.6 * s, 0.4, 52.25, M.screen); box(1.6, 1.0, 0.06, 3.5 * s, 0.6, 52.25, M.display); });
  for (const [x, z] of [[0, 58.6], [-2.3, 56.4], [2.3, 56.4], [0, 54.6]]) { box(1.0, 0.25, 1.0, x, -0.75, z, M.seat, { bevel: 0.08 }); box(0.9, 1.5, 0.28, x, 0.05, z - 0.5, M.seat, { bevel: 0.1, turn: [-0.15, 0, 0] }); box(0.5, 0.7, 0.5, x, -1.15, z, M.dark); box(1.5, 0.7, 0.4, x, -0.95, z + 1.25, M.shade, { bevel: 0.08 }); box(1.2, 0.45, 0.05, x, -0.35, z + 1.15, M.screen, { turn: [-0.5, 0, 0] }); }

  // MARK: Lower hull; the chin is open between its cheeks, behind the door
  const zH = 32.6, yH = -11.7, zF = 51, yF = -4.6, chinY = (z) => yH + ((z - zH) / (zF - zH)) * (yF - yH);
  const low = body(M.shade, [[zH, [10.8, -4.0], [10.6, -7.4], [6.4, yH]], [14.6, [12.2, -4.6], [12.2, -8.4], [9.6, -11.7]], [14.4, [11.4, -4.6], [11.4, -8.9], [9.6, -9.2]], [-12.6, [11.9, -5.2], [11.9, -9.0], [9.6, -9.3]]], { sym: true });
  both((s) => {
    const ring = (z, w) => [[w[0], -3.0 - (52 - z) * 0.05], [w[1], (chinY(z) - 3.2) / 2 - 0.5], [w[2], chinY(z)]].map(([x, y]) => [x * s, y, z]);
    skin([ring(zH, [10.8, 10.6, 6.4]), ring(42, [9.4, 8.6, 5.9]), ring(zF, [6.8, 6.2, 5.2])], M.shade, { crease: 20 });
    raise([[5.2, yF], [6.2, chinY(zF) + 0.5], [6.8, -3.05]].map(([x, y]) => [x * s, y, zF]).concat([[5.2 * s, -3.05, zF]]), [0, 0, 1], 0.05, M.dark);
    // Inner cheeks of the vehicle bay.
    raise([[4.95, -3.05, zF], [4.95, yF, zF], [4.95, yH, zH], [4.95, -3.6, zH]].map(([x, y, z]) => [x * s, y, z]), [-s, 0, 0], 0.05, M.dark); bar([5.1 * s, yF, zF], [5.1 * s, yH, zH], 0.5, 0.25, M.steel);
    raise([[4.95, yF, zF], [5.3, yF, zF], [6.5, yH, zH], [4.95, yH, zH]].map(([x, y, z]) => [x * s, y - 0.02, z]), [0, -1, 0.3], 0.05, M.dark);
    for (const z of [36, 40, 44]) box(0.2, -3.6 - chinY(z) - 0.5, 0.4, 4.85 * s, (chinY(z) - 3.6) / 2 + 0.2, z, M.shade); box(0.1, 0.12, 14, 4.8 * s, -4.0, 41, M.lamp);
    raise([[6.9, -5.6, 45], [8.6, -6.9, 37], [8.9, -8.2, 34], [7.4, -7.8, 39]].map(([x, y, z]) => [(x + 0.1) * s, y, z]), [s, -0.7, 0.3], 0.05, M.dark);
    plates(low, 1, 31.5, 15.5, { s, rows: [0.05, 0.95], step: 4, chance: 0.9, material: M.shade }); plates(low, 0, 31.5, 15.5, { s, rows: [0.05, 0.95], step: 5, chance: 0.9, material: M.shade }); patch(low, 0, rect(31, 16.4, 0.12, 0.9), 0.05, M.steel, { s });
    patch(low, 1, rect(29.6, 23, 0.3, 0.55), 0.1, M.steel, { s }); for (let i = 0; i < 8; i++) stripe(low, 1, [[29.2, 0.33 + i * 0.027], [23.4, 0.33 + i * 0.027]], 0.05, M.black, { s, h: 0.13 });
    hub([[1.45, 0], [1.45, 0.3], [1.2, 0.36], [1.15, 0.2], [0.5, 0.2], [0.45, 0.32], [0, 0.32]], 11.95, -6.7, 18.6, s, M.steel, 36); for (let i = 0; i < 5; i++) { const a = i * 1.2566; box(0.1, 0.4, 0.4, 12.2 * s, -6.7 + Math.sin(a) * 0.82, 18.6 + Math.cos(a) * 0.82, M.black, { turn: [-a, 0, 0] }); }
    // Cargo bay ribs and containers.
    for (let i = 0; i < 6; i++) { const z = 13.8 - i * 5.2; box(0.8, 0.35, 0.7, 12.2 * s, -5.0 - (14 - z) * 0.02, z, M.steel, { bevel: 0.05 }); box(0.6, 4.4, 0.35, 12.0 * s, -7.0, z, M.steel, { bevel: 0.05 }); box(2.6, 0.35, 0.35, 10.7 * s, -9.25, z, M.steel, { bevel: 0.05 }); }
    pipe([[12.0 * s, -6.0, 14], [12.2 * s, -6.2, -12]], 0.13, M.steel); box(0.5, 0.35, 27, 11.9 * s, -8.9, 0.7, M.shade); for (let i = 0; i < 5; i++) { const z = 11.2 - i * 5.2; box(0.2, 2.6, 4.2, 11.75 * s, -7.1, z, M.hull, { bevel: 0.06 }); box(0.1, 0.08, 4.0, 11.9 * s, -6.6, z, M.dark); box(0.1, 0.08, 4.0, 11.9 * s, -7.6, z, M.dark); }
    for (let i = 0; i < 3; i++) { const z = 10.2 - i * 9.3; prism([[0.7, -9.2], [0.7, -12.9], [1.2, -13.2], [8.7, -13.2], [9.35, -12.6], [9.35, -9.2]].map(([x, y]) => [x * s, y]), z - 4.3, z + 4.3, M.steel, { bevel: 0.15 }); for (let k = 0; k < 6; k++) { box(0.12, 3.0, 0.2, 9.4 * s, -10.9, z - 3.5 + k * 1.4, M.shade); box(8.2, 0.12, 0.2, 5.0 * s, -13.22, z - 3.5 + k * 1.4, M.shade); } box(3.0, 0.14, 5.6, 5.0 * s, -13.25, z, M.hull, { bevel: 0.05 }); box(0.14, 0.25, 4.6, 9.42 * s, -12.5, z, M.lamp); }
  });
  box(1.0, 1.4, 27, 0, -10.2, 0.8, M.dark); for (let i = 0; i < 12; i++) box(1.4, 0.4, 0.5, 0, -11.2, 13 - i * 2.2, M.steel, { bevel: 0.05 });
  prism([[-6.2, -11.6], [6.2, -11.6], [5.7, -12.15], [-5.7, -12.15]], 14.8, 32.2, M.steel, { bevel: 0.08 }); box(8.2, 0.12, 13, 0, -12.2, 22.6, M.hull, { bevel: 0.05 }); for (const x of [-2.4, 2.4]) box(0.2, 0.12, 13.4, x, -12.3, 22.6, M.dark); for (let i = 0; i < 5; i++) box(4.4, 0.08, 0.16, 0, -12.28, 27.6 - i * 2.5, M.shade);
  // Vehicle bay behind the chin door.
  box(9.9, 0.1, 18.6, 0, -3.3, 41.8, M.dark); box(9.9, 8.2, 0.1, 0, -7.6, zH + 0.1, M.dark); box(6.4, 5.2, 0.12, 0, -8.6, zH + 0.2, M.steel, { bevel: 0.06 }); for (let i = 0; i < 5; i++) box(6.0, 0.08, 0.1, 0, -10.4 + i * 0.95, zH + 0.3, M.shade); box(6.6, 0.16, 0.12, 0, -5.8, zH + 0.25, M.lamp); prism([[-5.2, -1.9], [5.2, -1.9], [5.0, -4.5], [-5.0, -4.5]], 50.6, 52.4, M.shade, { bevel: 0.1 });
  { const P = hullKit(THREE, group('Ramp', 0, yH, zH), M), n = [0, -(zF - zH), yF - yH], len = Math.hypot(n[1], n[2]), o = [0, n[1] / len, n[2] / len], on = (l, d = 0) => l.map(([x, z]) => [x, chinY(z) - yH + o[1] * d, z - zH + o[2] * d]), slat = (l, h, m, d = 0) => P.raise(on(l, d), o, h, m);
    slat([[-4.85, 33], [4.85, 33], [4.85, 50.7], [-4.85, 50.7]], 0.22, M.shade, 0); P.raise(on([[-4.8, 33.1], [4.8, 33.1], [4.8, 50.6], [-4.8, 50.6]], -0.02), o.map((v) => -v), 0.06, M.steel);
    slat([[-2.5, 34], [2.5, 34], [2.1, 50], [-2.1, 50]], 0.34, M.dark); for (let i = 0; i < 6; i++) for (const s of [1, -1]) slat([[0, 45.2 - i * 1.5], [1.7 * s, 44.2 - i * 1.5], [1.7 * s, 43.5 - i * 1.5], [0, 44.5 - i * 1.5]], 0.4, M.shade); for (const s of [1, -1]) { slat([[3.0 * s, 35], [4.4 * s, 35], [4.0 * s, 48], [3.4 * s, 48]], 0.3, M.dark); slat([[2.75 * s, 34], [2.9 * s, 34], [2.5 * s, 50], [2.35 * s, 50]], 0.4, M.steel); slat([[3.2 * s, 49], [4.2 * s, 49], [4.2 * s, 49.6], [3.2 * s, 49.6]], 0.3, M.lamp); }
    for (let i = 0; i < 20; i++) P.bar(...on([[-3.6, 34.2 + i * 0.8], [3.6, 34.2 + i * 0.8]], -0.1), 0.14, 0.08, M.dark); for (const s of [1, -1]) P.bar(...on([[4.4 * s, 33.4], [4.4 * s, 50.2]], -0.1), 0.24, 0.12, M.hull); }

  // MARK: Aft hull
  const aft = body(M.shade, [
    [-12, [10, 7.9], [12, 6], [14.4, 1.4], [14.4, -2], [13, -7], [9.4, -11.7]], [-18, [10.2, 8.2], [13, 6.4], [16.2, 1.2], [16.2, -1.3], [13.4, -7.4], [8.6, -12]], [-30, [10.2, 8.2], [13.2, 6.6], [18.1, 1], [18.1, -1], [13.6, -7.5], [8, -12]],
    [-38, [10, 8], [13, 6.6], [17.6, 0.9], [17.6, -0.9], [13, -7.3], [7.5, -11.6]], [-50, [8, 7.6], [12.4, 6.4], [16.4, 0.8], [16.4, -0.8], [12.4, -6], [7.5, -8]], [-58, [6.5, 7.2], [11.5, 6.2], [15.4, 0.7], [15.4, -0.7], [11.5, -4.2], [7, -4.8]],
  ], { sym: true });
  prism([[-7.2, -11.7], [7.2, -11.7], [6.8, -12.5], [-6.8, -12.5]], -20, -12.8, M.steel, { bevel: 0.1 }); box(5.6, 0.16, 5, 0, -12.5, -16.4, M.hull, { bevel: 0.08 }); prism([[-6.4, -11.6], [6.4, -11.6], [5.8, -12.35], [-5.8, -12.35]], -38.2, -21, M.shade, { bevel: 0.1 }); box(5.6, 0.14, 2.8, 0, -12.4, -24.4, M.dark, { bevel: 0.05 }); for (const x of [-1.7, 1.7]) box(0.4, 0.2, 15, x, -12.4, -30, M.steel);
  raise([[-7.2, -9.6, -44.4], [7.2, -9.6, -44.4], [7.0, -7.35, -52], [-7.0, -7.35, -52]], [0, -1, -0.3], 0.2, M.steel); raise([[-3.6, -9.8, -44.8], [3.6, -9.8, -44.8], [3.6, -7.6, -51.8], [-3.6, -7.6, -51.8]], [0, -1, -0.3], 0.25, M.hull);
  both((s) => {
    for (const i of [1, 2, 4]) plates(aft, i, -19, -57, { s, rows: [0.04, 0.5, 0.96], step: 5, chance: 0.7, material: M.shade });
    // Pale shoulder panels toward the tail, with the slot windows and red lines.
    patch(aft, 0, [[-49.6, 0], [-41, 0.96], [-57.4, 0.96], [-57.4, 0]], 0.16, M.hull, { s }); patch(aft, 1, [[-34.6, 0.03], [-57.4, 0.03], [-57.4, 0.44], [-34.8, 0.4]], 0.18, M.hull, { s }); patch(aft, 1, [[-35.2, 0.52], [-52, 0.56], [-52, 0.62], [-35.2, 0.6]], 0.1, M.black, { s }); patch(aft, 1, [[-35.2, 0.66], [-57, 0.7], [-57, 0.94], [-35.2, 0.94]], 0.1, M.shade, { s });
    slot(aft, 1, -44, -48.2, 0.12, 0.3, s, 0.2); patch(aft, 1, [[-52.6, 0.0], [-54, 0.0], [-55.2, 0.44], [-53.8, 0.44]], 0.24, M.shade, { s }); if (look.bold) { patch(aft, 0, [[-49.5, 0.1], [-52.5, 0.1], [-53.6, 0.92], [-49, 0.92]], 0.2, M.trim, { s }); }
    stripe(aft, 1, [[-35.4, 0.35], [-42, 0.36], [-52, 0.06]], 0.12, M.trim, { s, h: 0.22 }); stripe(aft, 3, [[-31, 0.42], [-57, 0.62]], 0.14, M.trim, { s, h: 0.07 }); stripe(aft, 4, [[-20, 0.3], [-34, 0.4], [-44, 0.2]], 0.12, M.trim, { s, h: 0.07 }); for (const z of [-40.5, -43.6, -46.8, -50, -53.2, -56]) stripe(aft, 1, [[z, 0.68], [z - 1.2, 0.98]], 0.12, M.black, { s, h: 0.12 }); slot(aft, 3, -39, -43.4, 0.12, 0.28, s);
    patch(aft, 3, rect(-20.5, -28, 0.55, 0.78), 0.12, M.steel, { s }); for (let i = 0; i < 9; i++) stripe(aft, 3, [[-20.9 - i * 0.8, 0.57], [-21.3 - i * 0.8, 0.76]], 0.14, M.black, { s, h: 0.16 }); slot(aft, 4, -46, -49.6, 0.3, 0.55, s);
    // Rear collar and thruster housing: a louvred well with a slanted lip.
    const P = [[1.7, 6.5], [8.6, 6.5], [13.4, 4.0], [16.0, 0.8], [12.4, -3.2], [1.7, -3.2]], zE = (x) => -62.8 + (x - 1.7) * 0.22, c = [8.0, 1.6], ring = (k, d) => P.map(([x, y]) => { const X = c[0] + (x - c[0]) * k, Y = c[1] + (y - c[1]) * k; return [X * s, Y, zE(X) + d]; }), loop = (r) => [...r, r[0]];
    { const w = loop(P.map(([x, y]) => [x * s, y, -56])), e = loop(ring(1, 0)); for (let i = 0; i < P.length; i++) { const m = mix(e[i], e[i + 1], 0.5); raise([w[i], w[i + 1], e[i + 1], e[i]], [m[0] - c[0] * s, m[1] - c[1], 0], 0.02, i === P.length - 1 ? M.dark : M.hull, { bevel: 0 }); } }
    { const a = loop(ring(1, 0)), b = loop(ring(0.93, 0)), d = loop(ring(0.91, 2.6)), lining = []; for (let i = 0; i < P.length; i++) { raise([a[i], a[i + 1], b[i + 1], b[i]], [0, 0, -1], 0.06, M.steel, { bevel: 0 }); for (const q of [[b[i], b[i + 1], d[i + 1]], [b[i], d[i + 1], d[i]]]) { const n = K.cross(K.sub(q[1], q[0]), K.sub(q[2], q[0])), m = K.mean(q); lining.push(n[0] * (c[0] * s - m[0]) + n[1] * (c[1] - m[1]) < 0 ? [q[0], q[2], q[1]] : q); } }
      K.kit.soup(lining, M.shade, undefined, root, 20); raise(ring(0.92, 2.6), [0, 0, -1], 0.03, M.black); }
    for (let i = 0; i < 20; i++) { const y = -2.6 + i * 0.44, half = P.map((p, j) => [p, P[(j + 1) % P.length]]).slice(1, 4).reduce((m, [a, b]) => ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1] ? Math.max(m, a[0] + (b[0] - a[0]) * ((y - a[1]) / (b[1] - a[1]))) : m), 0); const x1 = Math.max(half * 0.94 + 0.3, 7.5); if (y > 6 || y < -2.8) continue; bar([2.1 * s, y, zE(2.1) + 1.6], [x1 * s, y, zE(x1) + 1.6], 0.13, 0.5, i % 2 ? M.steel : M.shade); }
    raise([[3.4, 5.7], [7.9, 5.7], [6.2, 4.7], [3.4, 4.7]].map(([x, y]) => [x * s, y, zE(x) + 1.2]), [0, 0, -1], 0.1, M.hull); raise([[8.6, 5.7], [12.2, 4.3], [12.2, 3.3], [9.6, 3.3]].map(([x, y]) => [x * s, y, zE(x) + 1.2]), [0, 0, -1], 0.1, M.dark);
    for (const [x, y, r] of [[6.2, 1.35, 2.75], [12.2, 0.6, 1.75]]) { const z = zE(x); nozzle([[r, -3.5], [r * 1.08, -0.6], [r * 1.08, 0.1], [r, 0.35], [r * 0.9, 0.35], [r * 0.84, -0.6]], x * s, y, z + 0.4, M.dark); nozzle([[r * 1.12, -0.9], [r * 1.12, -0.6]], x * s, y, z + 0.4, M.steel); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; box(r * 0.08, r * 0.1, 0.5, x * s + Math.cos(a) * r * 1.07, y + Math.sin(a) * r * 1.07, z + 0.5, i % 2 ? M.steel : M.black, { turn: [0, 0, a] }); } K.exhaust(x * s, y, z + 0.9, r * 0.84); }
    // Lower tail: heat vents.
    raise([[1.7, -3.4], [12.2, -3.4], [11.2, -4.4], [7, -4.95], [1.7, -4.95]].map(([x, y]) => [x * s, y, -58]), [0, 0, -1], 0.06, M.dark); box(3.6, 1.0, 1.6, 4.6 * s, -4.0, -58.5, M.shade, { bevel: 0.1 }); for (let i = 0; i < 5; i++) box(1.8, 0.06, 0.1, 4.2 * s, -4.35 + i * 0.17, -59.34, M.hot);
    box(0.2, 0.4, 3.4, 15.3 * s, 0, -59.4, M.shade, { bevel: 0.05 }); box(0.12, 0.25, 0.5, 16.45 * s, 0, -50, s > 0 ? M.navRed : M.navGreen);
  });
  // Tail spine between the housings.
  prism([[-1.5, 8.2], [1.5, 8.2], [1.6, -4.6], [-1.6, -4.6]], -61.6, -55, M.shade, { bevel: 0.12 }); box(1.9, 1.8, 0.3, 0, 6.6, -61.7, M.steel, { bevel: 0.06 }); box(2.2, 2.4, 0.3, 0, 4.0, -61.7, M.dark, { bevel: 0.06 }); for (let i = 0; i < 11; i++) box(1.2, 0.12, 0.2, 0, 2.2 - i * 0.34, -61.75, M.steel); box(2.3, 0.9, 0.3, 0, -2.6, -61.7, M.hull, { bevel: 0.06 }); box(1.0, 0.5, 1.2, 0, -4.4, -61, M.dark, { bevel: 0.08 });

  // MARK: Dorsal superstructure
  const top = body(M.shade, [[-12.4, [4.6, 9.9], [5.6, 9.6], [8.9, 7.7]], [-16, [4.8, 10.9], [5.9, 10.6], [9.6, 7.9]], [-24, [4.6, 11.6], [5.8, 11.3], [10, 7.9]], [-38, [5.4, 12], [6.9, 11.6], [10.2, 7.7]], [-44, [5, 11.7], [6.4, 11.2], [9.3, 7.5]], [-48.4, [3.4, 10.6], [4.8, 10], [7.2, 7.3]], [-50.8, [1.8, 9.2], [2.8, 8.9], [4.4, 7.2]]], { sym: true, radius: 0.2 });
  raise([[-4.9, 8.1, -11.6], [4.9, 8.1, -11.6], [4.4, 9.7, -12.4], [-4.4, 9.7, -12.4]], [0, 0.4, 1], 0.1, M.dark); raise([[0.4, 8.35, -11.65], [4.3, 8.35, -11.65], [3.9, 9.45, -12.2], [0.4, 9.45, -12.2]], [0, 0.4, 1], 0.16, M.black); raise([[-0.4, 8.35, -11.65], [-4.3, 8.35, -11.65], [-3.9, 9.45, -12.2], [-0.4, 9.45, -12.2]], [0, 0.4, 1], 0.16, M.black); box(9.6, 0.4, 1.8, 0, 9.85, -12.0, M.shade, { bevel: 0.1 }); box(7, 0.1, 0.1, 0, 9.62, -11.3, M.lamp);
  prism([[-2.0, 11.4], [-1.4, 12.9], [1.4, 12.9], [2.0, 11.4]], -45, -24.4, M.shade, { bevel: 0.12 }); raise([[-1.4, 12.88, -45], [1.4, 12.88, -45], [2.4, 9.6, -51.5], [-2.4, 9.6, -51.5]], [0, 1, -0.4], 0.1, M.shade); raise([[-1.9, 11.5, -24.3], [1.9, 11.5, -24.3], [1.3, 12.9, -25.4], [-1.3, 12.9, -25.4]], [0, 0.6, 1], 0.1, M.dark); prism([[-2.6, 7.4], [-2.2, 9.7], [2.2, 9.7], [2.6, 7.4]], -57.4, -50, M.shade, { bevel: 0.12 }); box(2.2, 0.6, 5, 0, 9.0, -58.5, M.dark, { bevel: 0.1 });
  for (const z of [-28, -34]) for (const x of [-0.55, 0.55]) box(0.3, 0.12, 4.6, x, 12.95, z, M.black); for (let i = 0; i < 12; i++) box(1.0, 0.12, 0.25, 0, 12.95, -38 - i * 0.55, M.dark);
  lathe([[6.4, 0], [6.4, 0.55], [6.0, 0.7], [5.5, 0.7], [5.4, 0.5], [0, 0.6]], 0, 11.6, -41, M.shade, 'y', { segments: 64, crease: 20 }); lathe([[5.95, 0.66], [5.95, 0.76], [5.6, 0.76], [5.6, 0.66]], 0, 11.6, -41, M.steel, 'y', { segments: 64 }); lathe([[4.5, 0.5], [4.5, 0.6], [4.3, 0.6], [4.3, 0.5]], 0, 11.6, -41, M.trim, 'y', { segments: 64 }); for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283; box(0.3, 0.2, 0.3, Math.cos(a) * 6.42, 11.95, -41 + Math.sin(a) * 6.42, M.black, { turn: [0, -a, 0] }); }
  both((s) => {
    for (let i = 0; i < 9; i++) stripe(top, 1, [[-14.6 - i * 1.0, 0.1], [-15.9 - i * 1.0, 0.42]], 0.4, M.black, { s, h: 0.05 }); stripe(top, 1, [[-13.6, 0.06], [-15, 0.5], [-30, 0.55], [-34, 0.1]], 0.1, M.trim, { s, h: 0.06 }); patch(top, 1, rect(-22.4, -28, 0.62, 0.9), 0.14, M.steel, { s }); patch(top, 1, rect(-22.8, -27.6, 0.67, 0.85), 0.18, M.black, { s });
    plates(top, 1, -29, -44, { s, rows: [0.1, 0.9], step: 4, chance: 1, material: M.shade }); box(1.2, 0.25, 2.0, 5.3 * s, 11.75, -31.5, M.dark, { bevel: 0.06 }); box(0.5, 1.0, 1.4, 8.0 * s, 8.6, -12.2, M.shade, { bevel: 0.12 });
    raise([[2.7, 8.2, -51.6], [6.6, 7.5, -51.6], [6.0, 7.3, -57.6], [2.7, 7.7, -57.6]].map(([x, y, z]) => [x * s, y, z]), [0, 1, 0], 0.16, M.shade); box(1.8, 1.7, 3, 2.6 * s, 8.3, -56.6, M.shade, { bevel: 0.1 }); for (let i = 0; i < 6; i++) box(1.3, 0.07, 0.1, 2.6 * s, 7.9 + i * 0.18, -58.12, M.hot);
  });
  /** Twin gun turret, on top or (flip) under the belly. */
  const turret = (y, z, flip) => { const T = group('', 0, y, z), k = hullKit(THREE, T, M); if (flip) T.rotation.z = Math.PI; k.lathe([[1.9, -0.4], [1.9, 0.2], [1.4, 0.45], [1.3, 0.8]], 0, 0, 0, M.dark, 'y', { segments: 32 }); k.box(2.2, 1.1, 3.0, 0, 1.0, -0.3, M.hull, { bevel: 0.3 }); k.box(1.2, 0.5, 1.4, 0, 1.6, -0.4, M.shade, { bevel: 0.15 }); k.box(0.9, 0.5, 0.2, 0, 1.0, 1.2, M.black, { bevel: 0.05 }); for (const s of [1, -1]) { k.box(0.8, 0.7, 2.2, 1.7 * s, 1.0, 0, M.shade, { bevel: 0.12 }); for (const d of [-0.18, 0.18]) k.cylinder(0.09, 3.2, (1.7 + d) * s, 1.0, 2.4, M.steel, 'z', { segments: 10 }); k.cylinder(0.24, 0.6, 1.7 * s, 1.0, 1.3, M.dark, 'z', { segments: 14 }); } };
  turret(11.3, -18.6, false); turret(-12.3, -32.5, true);

  // MARK: Wings, nacelles and fins
  both((s) => {
    const W = [[11, -8.4, 3.2, 7.6, -35, 1.5, -8], [15.4, -11.4, 2.2, 6.7, -34, 0.8, -7.4], [18, -15, 1.4, 5.9, -32.8, 0.4, -6.8], [26.4, -18.3, -0.3, 3.2, -28.2, -0.3, -3.7]].map(([x, zf, yf, yt, zb, ym, yb]) => [[zf, yf], [zf - 2.4, yt], [zb + 3.2, yt - 0.2], [zb, ym], [zb + 3, yb], [zf - 3, yb]].map(([z, y]) => [x * s, y, z]));
    skin(W.map((r) => [...r, r[0]]), M.hull, { crease: 22 });
    const at = (a, b, i, t, u, k = 0) => { const p = mix(W[a][i], W[b][i], t), q = mix(W[a][(i + 1) % 6], W[b][(i + 1) % 6], t), r = mix(p, q, u); return [r[0], r[1] + k, r[2]]; };
    // Dark (or red) inlay on the upper face, panel lines, leading vents.
    raise([at(1, 2, 1, 0, 0.12), at(1, 2, 1, 0, 0.98), at(1, 2, 1, 1, 0.98), at(1, 2, 1, 1, 0.12)], [0, 1, 0], 0.1, M.shade); raise([at(2, 3, 1, 0, 0.12), at(2, 3, 1, 0, 0.98), at(2, 3, 1, 0.5, 0.98), at(2, 3, 1, 0.68, 0.65), at(2, 3, 1, 0.42, 0.12)], [0, 1, 0], 0.1, M.shade); raise([at(0, 1, 1, 0.1, 0.2), at(0, 1, 1, 0.1, 0.98), at(0, 1, 1, 1, 0.98), at(0, 1, 1, 1, 0.12)], [0, 1, 0], 0.1, M.shade);
    if (look.bold) raise([at(2, 3, 1, 0.14, 0.14), at(2, 3, 1, 0.2, 0.5), at(2, 3, 1, 0.14, 0.97), at(2, 3, 1, 0.48, 0.97), at(2, 3, 1, 0.65, 0.65), at(2, 3, 1, 0.4, 0.14)], [0, 1, 0], 0.14, M.trim); else raise([at(2, 3, 1, 0.42, 0.14), at(2, 3, 1, 0.66, 0.65), at(2, 3, 1, 0.68, 0.64), at(2, 3, 1, 0.45, 0.13)], [0, 1, 0], 0.14, M.trim);
    raise([at(2, 3, 4, 0.02, 0.1), at(2, 3, 4, 0.02, 0.9), at(2, 3, 4, 0.98, 0.9), at(2, 3, 4, 0.98, 0.1)], [0, -1, 0], 0.08, M.shade); raise([at(2, 3, 4, 0.02, 0.42), at(2, 3, 4, 0.02, 0.62), at(2, 3, 4, 0.98, 0.7), at(2, 3, 4, 0.98, 0.35)], [0, -1, 0], 0.2, M.dark); raise([at(2, 3, 4, 0.05, 0.82), at(2, 3, 4, 0.05, 1), at(2, 3, 4, 1, 1), at(2, 3, 4, 1, 0.8)], [0, -1, 0], 0.16, M.steel);
    for (let i = 0; i < 6; i++) bar(at(2, 3, 5, 0.12 + i * 0.05, 0.25), at(2, 3, 5, 0.16 + i * 0.05, 0.6), 0.16, 0.12, M.dark); bar(at(2, 3, 0, 0.05, 0.4), at(2, 3, 0, 0.95, 0.4), 0.12, 0.1, M.dark); bar(at(2, 3, 0, 0.55, 0.75), at(2, 3, 0, 0.98, 0.75), 0.16, 0.1, M.lamp); bar(at(2, 3, 2, 0, 0.5), at(2, 3, 2, 1, 0.5), 0.3, 0.12, M.dark);
    // Nacelle body, ball turret and its guns.
    const zN = -22.6; hub([[2.6, 0], [3.0, 0.5], [3.0, 1.4], [3.7, 1.9], [3.8, 2.3], [3.8, 4.3], [3.5, 4.5], [3.5, 4.8], [3.9, 5.0], [3.9, 6.6], [3.4, 7.2], [2.75, 7.4], [2.7, 7.0]], 25.9, 0, zN, s, M.steel, 48); hub([[3.84, 2.7], [3.84, 2.9]], 25.9, 0, zN, s, M.black, 48); hub([[3.95, 5.4], [3.95, 5.6]], 25.9, 0, zN, s, M.dark, 48); hub([[4.15, 6.0], [4.15, 6.4], [3.9, 6.5]], 25.9, 0, zN, s, M.shade, 48);
    hub([[2.6, 6.6], [2.5, 7.7], [2.1, 8.6], [1.4, 9.3], [0.7, 9.6], [0, 9.7]], 25.9, 0, zN, s, M.dark, 32); hub([[1.2, 9.3], [1.2, 9.65], [0.6, 9.9], [0, 9.9]], 25.9, 0, zN, s, M.glass, 24); for (let i = 0; i < 6; i++) { const a = i * 1.047; bar([35.2 * s, Math.sin(a) * 1.1, zN + Math.cos(a) * 1.1], [33.4 * s, Math.sin(a) * 2.5, zN + Math.cos(a) * 2.5], 0.2, 0.2, M.steel); }
    for (const e of [1, -1]) { box(1.6, 0.9, 0.9, 34.2 * s, 0, zN + 2.7 * e, M.shade, { bevel: 0.15 }); for (const d of [-0.2, 0.2]) cylinder(0.09, 2.6, 36 * s, d, zN + 2.8 * e, M.dark, 'x', { segments: 10 }); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.4; box(0.8, 0.5, 0.9, 32.0 * s, Math.sin(a) * 3.75, zN + Math.cos(a) * 3.75, M.dark, { turn: [-a + Math.PI / 2, 0, 0], bevel: 0.06 }); }
    // Rear housing and its long tail gun.
    const rear = body(M.shade, [[-25, [28.6, 3.4], [32.6, 2.9], [33.4, 1.6], [33.4, -1.6], [32.6, -2.9], [28.6, -3.4], [27.2, -2], [27.2, 2]], [-31, [28.8, 3.0], [32.2, 2.5], [32.8, 1.4], [32.8, -1.4], [32.2, -2.5], [28.8, -3.0], [27.8, -1.8], [27.8, 1.8]], [-35.6, [29.8, 1.7], [31.8, 1.7], [32.2, 0.9], [32.2, -0.9], [31.8, -1.7], [29.8, -1.7], [29.2, -0.9], [29.2, 0.9]]], { s });
    patch(rear, 2, rect(-27, -34.6, 0.15, 0.85), 0.12, M.hull, { s }); patch(rear, 2, rect(-29, -32.4, 0.25, 0.75), 0.18, M.dark, { s }); patch(rear, 2, rect(-29.4, -32, 0.32, 0.68), 0.22, M.steel, { s }); body(M.hull, [[-35.4, [30.2, 1.15], [32, 1.15], [32.3, 0.7], [32.3, -0.7], [32, -1.15], [30.2, -1.15]], [-43.4, [30.7, 0.6], [31.5, 0.6], [31.7, 0.35], [31.7, -0.35], [31.5, -0.6], [30.7, -0.6]]], { s }); box(0.1, 0.4, 6.8, 32.0 * s, 0, -39.4, M.black, { turn: [0, -0.075 * s, 0] }); for (const d of [-0.22, 0.22]) cylinder(0.09, 7, 31.15 * s, d, -46.6, M.dark, 'z', { segments: 10 }); box(0.3, 0.25, 1.2, 31.15 * s, 0, -45.6, M.trim);
    for (const e of [1, -1]) {
      const F = group('', 33.4 * s, 1.4 * e, 0), k = hullKit(THREE, F, M), lean = 0.47; F.rotation.z = lean * s * e; const p = (l) => l.map(([z, y]) => [z, y * e]), out = s;
      const arc = [-1.12, -0.7, -0.3, 0.1, 0.5, 0.95].map((a) => [zN - Math.sin(a) * 5.0, Math.cos(a) * 5.0 - 1.2]);
      const plate = [[-10.6, 0.9], [-13.8, 5.2], [-23.8, 12.9], [-29.8, 12.9], [-37, 4.0], [-37, 1.2], [-31.6, 0.9], ...arc.slice().reverse(), [-14.6, 0.9]];
      k.slab(p(plate), -0.25, 0.25, M.hull, { bevel: 0.08 });
      const inner = p([[-14.2, 4.8], [-24, 12.3], [-29.3, 12.3], [-35.8, 4.4], [-28.6, 4.6], [-16.8, 4.6]]); k.slab(inner, -0.25 * out, -0.42 * out, M.dark, { bevel: 0.02 }); for (let i = 0; i < 10; i++) { const y = 5.0 + i * 0.72, a = -14.5 - (y - 5) * 1.3, b = -35 + (y - 5) * 0.8; k.box(0.08, 0.1, a - b, -0.46 * out, y * e, (a + b) / 2, M.black); } for (const z of [-20, -25.5, -30]) k.box(0.2, 5.4, 0.25, -0.5 * out, 7.2 * e, z, M.shade);
      const edge = (a, b, w, m) => k.bar([0.27 * out, a[1] * e, a[0]], [0.27 * out, b[1] * e, b[0]], 0.1, w, m);
      k.slab(p([[-18.5, 8.0], [-24, 12.2], [-29.4, 12.2], [-33.2, 7.6], [-27, 7.0], [-22.5, 7.0]]), 0.25 * out, 0.31 * out, version === 'base' ? M.hull : M.steel, { bevel: 0.02 }); k.bar([0, 12.95 * e, -23.6], [0, 12.95 * e, -30], 0.34, 0.6, M.shade); k.bar([0, 12.9 * e, -30], [0, 4 * e, -37.2], 0.34, 0.6, M.shade);
      edge([-12.2, 1.4], [-13.7, 4.4], look.bold ? 0.7 : 0.45, M.trim); edge([-31.6, 1.5], [-36.8, 1.7], 0.3, M.trim); for (let i = 1; i < arc.length; i++) edge([arc[i - 1][0], arc[i - 1][1] + 0.5], [arc[i][0], arc[i][1] + 0.5], 0.22, M.trim);
      for (const z of [-26.4, -27.5]) hub([[0.35, 0.25], [0.35, 0.36], [0, 0.36]], 0, 10.8 * e, z, s, M.black, 16, k); for (let i = 0; i < 7; i++) k.box(0.1, 0.45, 0.5, 0.28 * out, 2.2 * e, -32 - i * 0.65, M.dark);
    }
    box(0.3, 0.4, 0.8, 27.6 * s, 12.6, -26.8, s > 0 ? M.navRed : M.navGreen);
  });

  // MARK: Landing gear: two big feet behind the chin door, two under the fins
  const moving = ['Ramp'], GROUND = -15.6, share = {};
  for (const [name, x, y, z, w, twin] of [['Gear_FR', 6.9, -9.8, 19.4, 1.7, ''], ['Gear_FL', -6.9, -9.8, 19.4, 1.7, 'Gear_FR'], ['Gear_BR', 27.1, -10.8, -27.4, 0.9, ''], ['Gear_BL', -27.1, -10.8, -27.4, 0.9, 'Gear_BR']]) {
    moving.push(name); if (twin) share[name] = twin;
    const leg = group(name, x, y, z), l = y - GROUND, o = { parent: leg }; leg.rotation.x = -Math.PI / 2;
    cylinder(w * 0.26, w * 1.1, 0, 0, 0, M.dark, 'x', { ...o, segments: 16 }); bar([0, 0, 0], [0, -l + 0.9, 0], w * 0.42, w * 0.5, M.shade, o); for (const e of [-0.32, 0.32]) { cylinder(w * 0.09, l - 0.8, e * w, -l / 2, w * 0.2, M.steel, 'y', { ...o, segments: 12 }); bar([e * w, -0.6, -w * 0.2], [e * w, -l + 1.0, -w * 0.5], w * 0.12, w * 0.14, M.dark, o); }
    slab([[-w * 1.1, -l + 0.3], [-w * 0.95, -l], [w * 0.95, -l], [w * 1.1, -l + 0.3], [w * 0.5, -l + 0.95], [-w * 0.5, -l + 0.95]], -w * 0.6, w * 0.6, M.dark, { ...o, bevel: 0.08 }); box(w * 0.8, 0.1, 0.12, 0, -l + 0.75, w * 0.66, M.hot, o);
    if (w > 1) box(w * 1.6, 0.2, l, x, -11.75, z + l * 0.5, M.shade, { bevel: 0.05 }); else box(1.7, 2.3, 6.0, x + 0.1 * Math.sign(x), y, z + 2.4, M.shade, { bevel: 0.3 });
  }

  return bake(THREE, root, {
    moving, share,
    keep: (x, y, z) => (Math.abs(x) < 5.1 && z > 32.4 && z < 51 && y < -3 && y > -11.8) || (z < -57 && y > -3.6 && y < 6.6) || (Math.abs(x) < 6 && z > 51.9 && z < 63.4 && y > -2 && y < 4.8),
    noShadow: ['Glass', 'Lamp', 'Hot', 'Screen', 'Display', 'NavRed', 'NavGreen'],
    maxEdge: 6,
    uv: (material, p, n) => boxMap(p, n),
  });
}
