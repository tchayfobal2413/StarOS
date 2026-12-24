// Original Aegis Vanguard (Warden), modelled by hand from public reference views (above, below, port, front,
// rear, landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 42.2 × 39.9 × 8.2 m in flight.
// Named nodes for the app: "Ramp" (belly stairs, hinged at their front edge, closed = as built, turning −X opens
// them), "Gear_F", "Gear_R", "Gear_L" (stored = as built, turning −90° about X lowers them), "GearDoor_*" (turn
// about Z) and "Wing_R", "Wing_L" (outer wings, folded back along the engines once landed, about their own Y).
// Materials named "EngineGlow" light up with engine power.

import { detailKit, bake, curve, clamp, smooth } from '../asgard/detail.js';

/** Deterministic random numbers, so the texture is the same at every export. */
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Measures were taken in pixels of 2560 px wide views centred on (1280, 720): 34.47 px a metre from above and
// below (40 m across the wings), 56 px a metre from the side on the axis, a little more for the near engine.

// MARK: - Markings: one drawn sheet with the ship from above, below and the side, an outer wing and a tail fin

const SHEET = 2048;
const K = 49; // pixels a metre
const FRONT = 20.2; // z of the sheet's left edge
const ROW = { top: 2, below: 526, side: 1050 };
const HEIGHT = 4.2; // y of the side view's top
const WING = { x: 2, y: 1466, k: 82, z: 4.9, from: 9.4 }; // outer wing: span along the sheet, chord down it
const FIN = { x: 900, y: 1466, k: 82, z: -7.9 };
const uvAt = (x, y) => [x / SHEET, 1 - y / SHEET];
const sheetTop = (x, z) => uvAt((FRONT - z) * K, ROW.top + Math.min(10.5, Math.abs(x)) * K);
const sheetBelow = (x, z) => uvAt((FRONT - z) * K, ROW.below + Math.min(10.5, Math.abs(x)) * K);
const sheetSide = (y, z) => uvAt((FRONT - z) * K, ROW.side + (HEIGHT - y) * K);
const sheetWing = (x, z) => uvAt(WING.x + (Math.abs(x) - WING.from) * WING.k, WING.y + (WING.z - z) * WING.k);
const sheetFin = (u, z) => uvAt(FIN.x + (FIN.z - z) * FIN.k, FIN.y + u * FIN.k);

const BASE = '#6a6b67', LIGHT = '#7b7c78', DARK = '#53544f', COAL = '#4b4c48', RED = '#6f2420', CREAM = '#cfc8ae';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(11);
  g.fillStyle = BASE;
  g.fillRect(0, 0, SHEET, SHEET);
  // Everything below is drawn in metres, [z, x] or [z, y].
  const path = (p, close) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); if (close) g.closePath(); };
  const fill = (color, ...p) => { path(p, true); g.fillStyle = color; g.fill(); };
  const line = (color, width, ...p) => { path(p, false); g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.stroke(); };
  const seam = (...p) => { line('rgba(22,23,20,0.75)', 0.032, ...p); g.save(); g.translate(-0.022, 0.022); line('rgba(200,200,190,0.22)', 0.016, ...p); g.restore(); };
  const loop = (...p) => seam(...p, p[0]);
  const cream = (...p) => line(CREAM, 0.05, ...p);
  const red = (...p) => line(RED, 0.09, ...p);
  const hatch = (z, x, l, w) => loop([z, x], [z - l, x], [z - l, x + w], [z, x + w]);
  const vent = (z, x, n, l, w, step) => { for (let i = 0; i < n; i++) fill('#1b1c1a', [z - i * step, x], [z - i * step - l, x], [z - i * step - l, x + w], [z - i * step, x + w]); };
  const dot = (z, x, r = 0.03, c = 'rgba(22,23,20,0.6)') => { g.fillStyle = c; g.beginPath(); g.arc(z, x, r, 0, 7); g.fill(); };
  const rivets = (a, b, step = 0.28) => { const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / step); for (let i = 0; i <= n; i++) dot(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 0.018); };
  const cross = (z, x) => { g.strokeStyle = 'rgba(22,23,20,0.7)'; g.lineWidth = 0.03; g.beginPath(); g.arc(z, x, 0.1, 0, 7); g.stroke(); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line('rgba(22,23,20,0.7)', 0.03, [z + a * 0.1, x + b * 0.1], [z + a * 0.2, x + b * 0.2]); };
  const mark = (z, x, s = 0.07) => fill(CREAM, [z, x - s], [z - s * 1.5, x], [z, x + s]);
  const wear = (z0, z1, x0, x1, n) => {
    for (let i = 0; i < n; i++) {
      const l = 0.4 + rnd() * 2.2, w = 0.2 + rnd() * 0.9, z = z0 - rnd() * (z0 - z1), x = x0 + rnd() * (x1 - x0);
      g.fillStyle = rnd() < 0.5 ? `rgba(20,21,18,${0.02 + rnd() * 0.035})` : `rgba(215,216,205,${0.01 + rnd() * 0.025})`;
      g.fillRect(z - l, x, l, w);
    }
    for (let i = 0; i < n * 3; i++) {
      const z = z0 - rnd() * (z0 - z1), x = x0 + rnd() * (x1 - x0);
      line(`rgba(215,216,205,${0.06 + rnd() * 0.14})`, 0.014, [z, x], [z - 0.1 - rnd() * 0.7, x + (rnd() - 0.5) * 0.08]);
    }
  };
  const view = (clip, m, draw) => { g.save(); g.beginPath(); g.rect(...clip); g.clip(); g.setTransform(...m); draw(); g.restore(); };

  // From above.
  view([0, ROW.top - 2, SHEET, 522], [-K, 0, 0, K, FRONT * K, ROW.top], () => {
    wear(20, -19, 0, 10, 150);
    // Nose and spine.
    seam([19.1, 0], [19.1, 0.6]); seam([18.1, 0], [18.1, 1]); fill(DARK, [15.7, 0], [15.7, 0.8], [14.1, 0.4], [14.1, 0]); seam([15.7, 0.8], [14.1, 0.45], [14.1, 0]);
    seam([15.6, 1.0], [13.1, 1.55], [12.7, 1.1], [12.7, 0]); seam([13.1, 1.55], [12.9, 1.9]); fill('#262725', [13.8, 0], [13.8, 0.5], [13.05, 0.62], [13.05, 0]); vent(13.65, 0.05, 4, 0.05, 0.4, 0.16);
    loop([12.1, 0.3], [11.4, 0.6], [10.6, 0.6], [9.6, 0.16], [9.6, -0.1]); seam([12.6, 0.95], [8.8, 0.95]); seam([9.1, 0.95], [9.1, 0]); vent(12.3, 1.3, 3, 0.05, 0.22, 0.12); cross(11.0, 1.35);
    // Shoulder and wing box, hatches outlined in cream.
    fill(RED, [14.35, 1.95], [14.35, 2.6], [14.2, 2.6], [14.2, 1.95]); cream([12.7, 2.05], [12.3, 2.4], [12.3, 2.05], [12.7, 2.05]); hatch(12.1, 2.05, 0.55, 0.45); vent(11.4, 2.1, 1, 1.7, 0.05, 1); vent(11.4, 2.22, 1, 1.7, 0.05, 1); vent(11.4, 2.34, 1, 1.7, 0.05, 1);
    cream([12.4, 3.1], [11.6, 3.7], [11.4, 3.7], [11.2, 3.4], [10.2, 3.35], [10.1, 3.05], [12.4, 3.1]); fill('#1d1e1c', [9.75, 2.95], [9.75, 4.5], [8.6, 4.5], [8.6, 2.95]); vent(8.5, 3.2, 4, 0.05, 0.22, 0.09);
    cream([7.9, 3.2], [7.1, 3.35], [6.1, 4.15], [5.1, 4.15], [6.2, 3.65], [7.6, 3.2], [7.9, 3.2]);
    cream([6.8, 2.55], [6.2, 2.85], [5.0, 3.0], [4.6, 3.2], [4.2, 3.2], [3.4, 2.85], [1.4, 2.5], [0.2, 2.05], [3.0, 2.15], [6.5, 2.3], [6.8, 2.55]);
    dot(4.3, 2.95, 0.16, 'rgba(35,36,33,0.7)'); cross(2.9, 2.5); seam([7.3, 2.2], [7.1, 3.1], [5, 3.55], [3, 3.2], [0.8, 2.6]); seam([5.9, 2.65], [5.9, 3.2]); seam([3.2, 2.2], [3.2, 2.95]); seam([10, 4.7], [2.5, 4.7]);
    // Rear spine.
    cream([-0.1, 0.95], [-0.25, 1.5], [-1.2, 1.3], [-1.2, 1.15], [-0.1, 0.95]); hatch(-1.7, 0.95, 4.0, 0.35); seam([-0.1, 0.8], [-0.1, 0], [-0.1, 0.8], [-5.4, 0.72], [-5.8, 0.5], [-9, 0.5]); seam([-1.9, 0], [-1.9, 0.75]); seam([-5.4, 0], [-5.4, 0.72]);
    for (let i = 0; i < 4; i++) fill(CREAM, [-5.85 - i * 0.28, 0.85], [-6.0 - i * 0.28, 0.85], [-6.2 - i * 0.28, 1.2], [-6.05 - i * 0.28, 1.2]);
    // Engine bodies: red-edged scoop, scales, big hexagonal hatch.
    red([11.75, 7.4], [11.7, 6.95], [9.75, 6.9], [9.65, 6.7], [9.65, 5.95], [9.8, 5.75], [11.7, 5.65], [11.75, 4.7]);
    fill('#1e1f1d', [11.6, 6.8], [9.8, 6.75], [9.8, 5.95], [11.6, 5.8]); cross(9.2, 6.85); hatch(8.7, 7.2, 0.4, 0.12);
    loop([6.1, 7.0], [5.4, 7.3], [3.7, 7.35], [1.0, 6.6], [1.0, 6.15], [3.7, 5.5], [5.4, 5.6], [6.1, 5.9]); fill(DARK, [5.8, 6.7], [4.7, 7.2], [3.6, 7.2], [1.1, 6.5], [1.1, 6.2], [3.6, 5.7], [4.7, 5.75], [5.8, 6.2]);
    cream([3.7, 6.8], [3.6, 6.95], [1.75, 6.55], [1.75, 6.25], [3.6, 6.05], [3.7, 6.2], [3.7, 6.8]);
    vent(-1.0, 6.9, 5, 0.05, 0.45, 0.1); vent(-0.85, 6.2, 1, 0.06, 0.5, 1); seam([-2.5, 5.2], [-2.5, 7.5]); seam([6, 4.95], [2.4, 4.95], [-2.5, 5.4], [-6.1, 5.95], [-6.6, 5.55], [-12.8, 5.4], [-13.1, 5.2]); cream([-2.7, 5.5], [-6.1, 5.95], [-6.6, 5.55], [-12.8, 5.4]);
    loop([-3.4, 5.2], [-3.8, 5.5], [-5.1, 5.65], [-4.9, 5.25]); loop([-5.1, 5.25], [-5.5, 5.65], [-6.2, 5.7], [-6.55, 5.3]); cross(-6.8, 5.85); dot(-5.2, 6.5, 0.14, '#2a2b29');
    fill(CREAM, [-8.45, 6.25], [-9.1, 6.55], [-9.5, 6.55], [-8.85, 6.25], [-9.5, 5.92], [-9.1, 5.92]); fill(BASE, [-8.7, 6.36], [-9.6, 6.36], [-9.6, 6.14], [-8.7, 6.14]);
    cream([-11.0, 6.75], [-11.8, 6.6], [-12.1, 6.35], [-12.9, 6.35]); cream([-9, 6.95], [-12.8, 6.75]); seam([-13.35, 5.2], [-13.35, 6.95]); seam([-13.9, 4], [-13.9, 7]); vent(-14.05, 5.55, 3, 0.07, 1.2, 0.12); dot(-15, 5.9, 0.17, '#2a2b29');
    fill(COAL, [-15.1, 7.2], [-15.55, 6.6], [-15.55, 5.6], [-15.1, 5.0], [-19, 4.4], [-19, 7.2]); line(RED, 0.05, [-15.05, 7.1], [-15.5, 6.6], [-15.5, 5.6], [-15.05, 4.95]);
    rivets([12, 5.2], [-13, 5.1]); rivets([10, 7.4], [-8, 7.1]); for (const z of [8.5, 5, 2, -3, -7]) seam([z, 7.0], [z, 7.6]);
    // Wing pods.
    cream([5.1, 9.65], [4.8, 9.95], [4.1, 9.95], [3.9, 9.85], [1.8, 9.7], [1.7, 9.45], [4.6, 9.7], [5.1, 9.65]); seam([6.0, 7.7], [4.9, 9.6]); seam([5.9, 8.55], [2.1, 8.55], [1.4, 9.3]); seam([6.6, 8.75], [6.0, 9.5]); hatch(4.4, 8.7, 1.8, 0.75); for (const z of [4, 3.5, 2.9]) { mark(z, 8.72, 0.03); mark(z, 9.42, 0.03); }
  });

  // From below.
  view([0, ROW.below - 2, SHEET, 522], [-K, 0, 0, K, FRONT * K, ROW.below], () => {
    fill('#8b8c87', [21, -1], [21, 11], [-22, 11], [-22, -1]); // paler: little light reaches it
    wear(20, -19, 0, 10, 130);
    seam([15.1, 0], [15.1, 0.95], [10.5, 1.0], [10.5, 0]); loop([14.2, 0], [14.1, 0.6], [11.1, 0.7], [11.0, 0]); seam([10.2, 0.8], [10.2, 0], [10.2, 0.8], [9.0, 0.8]);
    line('#8d9088', 0.05, [9.0, 1.3], [9.0, 3.1], [8.7, 3.35], [1.4, 3.35], [1.0, 3.0], [1.0, 1.3]); line('#8d9088', 0.05, [9.9, 1.9], [9.1, 2.3], [9.1, 1.9], [9.9, 1.9]); seam([8.9, 1.85], [7.1, 1.85], [6.1, 2.2], [3.8, 2.2], [3.0, 1.85], [1.1, 1.85]);
    seam([9, 1.4], [1, 1.4]); vent(11.0, 2.4, 10, 0.05, 0.6, 0.14); for (const z of [7.1, 5.1, 3.1]) hatch(z, 2.5, 0.35, 0.9);
    line('#8d9088', 0.05, [0.7, 1.6], [-4.0, 1.4], [-4.3, 1.1], [-4.3, 0]); fill('#8a241c', [-5.7, 0.75], [-6.05, 0.75], [-6.05, 1.15], [-5.7, 1.15]); dot(-4.9, 1.3, 0.07, '#ffb35a');
    red([10.25, 4.4], [10.25, 7.4]); line(RED, 0.2, [11.3, 4.4], [11.3, 7.4]); seam([8.7, 4.6], [8.7, 5.4], [9.3, 6.9], [9.9, 7.3]); fill('#191a18', [6.6, 5.4], [6.6, 6.4], [1.3, 6.4], [1.3, 5.4]); fill(LIGHT, [2.2, 5.5], [2.2, 6.3], [1.35, 6.3], [1.35, 5.5]);
    seam([4.5, 4.6], [4.5, 7.5]); seam([0.85, 4.5], [0.85, 7.7]); seam([0.7, 5.0], [0.7, 6.9], [-4.8, 6.9], [-4.8, 5.0], [0.7, 5.0]); seam([-5.0, 5.0], [-6.2, 5.8], [-6.8, 5.85], [-6.8, 6.4], [-9, 6.4]);
    for (const x of [4.8, 7.1]) rivets([9, x], [-6, x]); cream([-5.0, 5.0], [-5.9, 5.65], [-6.7, 5.75]);
    fill(CREAM, [-7.7, 5.35], [-8.35, 5.65], [-8.7, 5.65], [-8.05, 5.35], [-8.7, 5.0], [-8.35, 5.0]); seam([-11, 6], [-14.3, 6.6]); seam([-11, 4.7], [-14.3, 4.5]); seam([-14.3, 4.4], [-14.3, 7.2]); vent(-14.4, 5.4, 3, 0.07, 0.6, 0.12);
    fill(COAL, [-15.1, 7.2], [-15.8, 6.3], [-15.8, 5.3], [-15.1, 4.5], [-19, 4.4], [-19, 7.2]); line(CREAM, 0.03, [-15.0, 7.0], [-15.7, 6.3], [-15.7, 5.3], [-15.0, 4.6]);
    seam([6, 7.7], [5, 9.1], [1.6, 8.7], [1.6, 7.9]); fill(LIGHT, [7.3, 8.05], [6.3, 9.1], [5.6, 8.8], [6.1, 8.0]);
  });

  // From the side.
  view([0, ROW.side - 2, SHEET, 412], [-K, 0, 0, -K, FRONT * K, ROW.side + HEIGHT * K], () => {
    fill(LIGHT, [20, -2.15], [16, -2.2], [13, -2.2], [11, -2.6], [11, -4], [20, -4]);
    wear(20, -18, -3.6, 2.6, 170);
    // Nose, cheek and chin.
    seam([19.6, -2.15], [18.6, -2.1], [16.6, -2.25], [13.6, -2.25], [11.6, -2.7]); loop([18.8, -1.2], [18.2, -0.8], [18, -0.8], [17.95, -1.85], [18.8, -2.0]); fill('#d8d6c8', [18.05, -0.85], [17.98, -0.85], [17.95, -1.8], [18.02, -1.8]); seam([17.7, -0.75], [17.65, -2.0]); vent(19.05, -1.45, 1, 0.16, 0.04, 1);
    for (const y of [-1.45, -1.55, -1.65, -1.75]) vent(19.05, y, 1, 0.18, 0.04, 1);
    seam([18.1, -0.65], [16.2, -0.5], [15.4, 0.2], [14.5, 0.75], [12, 1.55]); seam([16.2, -0.5], [15.6, -1.5], [15.4, -1.7], [13.9, -1.7]); seam([17.6, -1.75], [16.4, -1.85], [13.5, -1.85]); seam([16.9, -1.15], [16.0, -1.12]); line('rgba(22,23,20,0.7)', 0.03, [16.25, -0.7], [16.1, -0.95]); fill('#a33b22', [17.45, -0.58], [17.2, -0.56], [17.2, -0.62], [17.45, -0.64]);
    dot(16.05, -1.35, 0.13, 'rgba(30,31,28,0.4)'); for (const y of [-2.45, -2.55, -2.65]) vent(14.2, y, 1, 0.38, 0.04, 1); fill('#b7a23c', [13.65, -3.28], [13.45, -3.28], [13.45, -3.38], [13.65, -3.38]); seam([15.5, -2.75], [15.4, -2.9], [12.2, -3.15], [12.1, -3.4]);
    cross(12.8, 0.9); for (const y of [2.12, 2.2, 2.28]) vent(12.35, y, 1, 0.28, 0.035, 1);
    // Engine body.
    red([12.05, 0.4], [12.05, -0.4], [11.35, -0.85], [11.25, -2.4]); line(RED, 0.2, [11.95, 0.35], [11.95, -0.4], [11.25, -0.85], [11.2, -2.4]); cross(11.6, 0.15); for (const y of [-0.45, -0.53, -0.61, -0.69]) vent(9.7, y, 1, 0.3, 0.04, 1); seam([11.0, -0.75], [9.4, -0.75]);
    seam([10.9, -1.85], [5, -1.85], [-5.8, -1.85]); seam([10.9, -1.85], [10, -2.5], [9.6, -3.0]); hatch(8.1, -3.0, 2.8, 0.6); hatch(4.3, -3.05, 2.6, 0.6); seam([5.3, -1.85], [5.3, -3.3]); seam([1.6, -2.2], [1.6, -3.3]); seam([-4.2, -1.85], [-4.2, -2.8]);
    for (const z of [9.1, 6.6, 4.4, 2.8, -3.3]) { fill('#23241f', [z + 0.2, -1.95], [z - 0.2, -1.95], [z - 0.2, -2.1], [z + 0.2, -2.1]); mark(z + 0.2, -1.72, 0.05); mark(z - 0.2, -1.72, 0.05); }
    cross(9.3, -2.6); cross(-0.3, 0.6); loop([6.2, 0.3], [5.9, 0.7], [0.4, 0.68], [0.1, 0.3]); fill(LIGHT, [-3, 0.85], [-7.7, 0.58], [-7.8, 0.32], [-3, 0.32]); seam([-3, 0.85], [-7.7, 0.58], [-7.8, 0.32], [-3, 0.32], [-3, 0.85]); seam([-1.4, 1], [-1.4, 0.35]);
    seam([-13.6, 0], [-13.6, -1.6]); seam([-14.3, -0.1], [-14.3, -1.55]); vent(-11.2, -1.8, 1, 0.07, 1.0, 1); for (const y of [-0.95, -1.05, -1.15, -1.25]) dot(-14.15, y, 0.035);
  });

  // An outer wing: x along the sheet is the span, y the chord (drawn as [z, x]).
  view([0, WING.y - 2, 890, 586], [0, -WING.k, WING.k, 0, WING.x - WING.from * WING.k, WING.y + WING.z * WING.k], () => {
    fill(LIGHT, [5, 10], [5, 20], [-3, 20], [-3, 10]); fill(BASE, [5, 11], [3.8, 11], [-0.3, 18.6], [-0.3, 20], [2, 20]);
    wear(4.7, -1.6, 10, 19.8, 60);
    const flap = [[1.85, 11.05], [-1.25, 19.75]];
    const at = (x) => flap[0][0] + ((x - flap[0][1]) / 8.7) * (flap[1][0] - flap[0][0]);
    fill(BASE, [at(11.1), 11.05], [at(19.7), 19.7], [-2, 19.7], [-2, 11.05]);
    const te = (x) => 0.15 - (x - 11.2) * 0.215;
    fill(RED, [te(11.2) - 0.4, 11.05], [1.85, 11.02], [1.75, 11.3], [1.15, 11.25], [0.8, 11.5], [te(13) + 0.62, 13], [te(19.6) + 0.22, 19.6], [-2, 19.9]);
    line('#1a1b19', 0.07, [at(11.0), 11.0], [at(19.75), 19.75]); line('#1a1b19', 0.05, [1.9, 11.03], [0.4, 10.9]);
    seam([4.2, 11], [0.2, 18.8]); seam([0.8, 18.75], [-0.8, 18.7]); seam([4.0, 11.2], [2.3, 11.05], [2.0, 11.2], [1.7, 12.3], [1.75, 12.9], [0.8, 15.2], [1.1, 15.7], [1.5, 15.8]); loop([3.3, 12.1], [2.5, 12.05], [2.75, 11.2], [3.6, 11.25]);
    cream([3.85, 11.8], [3.2, 13.0], [3.0, 13.0]); cream([1.7, 10.7], [1.25, 10.0]); vent(1.75, 12.45, 1, 0.3, 0.04, 1); vent(1.7, 12.55, 1, 0.3, 0.04, 1); vent(1.65, 12.65, 1, 0.3, 0.04, 1);
  });

  // A tail fin: z along the sheet, height above the root down it.
  view([898, FIN.y - 2, 1150, 586], [-FIN.k, 0, 0, FIN.k, FIN.x + FIN.z * FIN.k, FIN.y], () => {
    wear(-8, -21, 0, 6, 70);
    fill(RED, [-19.2, 6.4], [-20.35, 2.35], [-21.6, 2.2], [-21.8, 6.4]);
    line(RED, 0.06, [-10.1, 0.6], [-10.2, 0.4], [-12.3, 0.45], [-13.3, 0.9], [-15.2, 2.2], [-15.9, 2.4], [-20.4, 2.45]); seam([-12.7, 2.4], [-18, 6.0]); seam([-12.8, 2.2], [-15.0, 2.2]); seam([-16.4, 3.9], [-20.0, 3.75]); hatch(-16.8, 0.15, 0.7, 0.2);
    // Plain stripes where the maker's emblem stands on the real ship.
    for (let i = 0; i < 3; i++) fill(CREAM, [-17.3 - i * 0.55, 4.2], [-17.6 - i * 0.55, 4.2], [-18.2 - i * 0.4, 5.6], [-17.9 - i * 0.4, 5.6]);
  });

  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.mimeType = 'image/jpeg';
  return t;
}

/** Small stencils: [text, colour, x, y, width, height in the atlas]. */
const STENCILS = { number: ['42', '#cfc8ae', 0, 0, 160, 128], code: ['74A4-07', '#1b1c1a', 0, 128, 256, 48] };
function stencilSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [text, color, x, y, w, h] of Object.values(STENCILS)) {
    g.globalAlpha = 0.004; g.fillStyle = color; g.fillRect(x, y, w, h); g.globalAlpha = 1;
    g.save();
    g.font = `700 ${h * 0.92}px "Arial Narrow", Arial, sans-serif`;
    g.translate(x + w / 2, y + h * 0.54);
    g.scale(Math.min(1.2, (w * 0.92) / g.measureText(text).width), 1);
    g.fillText(text, 0, 0);
    g.restore();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// MARK: - The ship

export function buildVanguard(THREE) {
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const sheet = hullSheet(THREE);
  const paint = { map: sheet, metalness: 0.22, roughness: 0.52 };
  const M = {
    hull: mat('Hull', 0x92918b, paint),
    wing: mat('Wing', 0x92918b, paint),
    fin: mat('Fin', 0x92918b, paint),
    grey: mat('Grey', 0x2e2f2d),
    pale: mat('Pale', 0x555651, { metalness: 0.45, roughness: 0.45 }),
    dark: mat('Dark', 0x1f201f, { metalness: 0.4 }),
    black: mat('Black', 0x0b0b0c, { metalness: 0.3, roughness: 0.75 }),
    steel: mat('Steel', 0x8b8c8c, { metalness: 0.85, roughness: 0.33 }),
    red: mat('Red', 0x5c1713),
    cream: mat('Cream', 0xa39b80),
    rubber: mat('Rubber', 0x101112, { metalness: 0, roughness: 0.9 }),
    seat: mat('Seat', 0x4a1512, { metalness: 0.05, roughness: 0.8 }),
    room: mat('Interior', 0x3f5254, { metalness: 0.2, roughness: 0.6 }),
    glass: mat('Glass', 0x1c2c34, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.3 }),
    screen: mat('Screen', 0x39a7c4, { emissive: 0x1f8fb0, emissiveIntensity: 1 }),
    lamp: mat('Lamp', 0xfff1d8, { emissive: 0xffe3b8, emissiveIntensity: 1.5 }),
    warm: mat('IntakeGlow', 0xffc98a, { emissive: 0xffa64d, emissiveIntensity: 0.9 }),
    ember: mat('FanGlow', 0xc98a4a, { emissive: 0xff9a3c, emissiveIntensity: 0.55 }),
    glow: mat('EngineGlow', 0x9fd8ff, { emissive: 0x3aa0ff, emissiveIntensity: 1.7 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    decal: mat('Decal', 0xffffff, { map: stencilSheet(THREE), transparent: true, alphaTest: 0.25, roughness: 0.6 }),
  };
  const root = new THREE.Group();
  root.name = 'AegisVanguard';
  const { soup, shell, skin, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);

  /** Builds the port side, then the same mirrored to starboard. */
  const both = (build, parent = root) => { for (const s of [1, -1]) { const g = new THREE.Group(); g.scale.x = s; parent.add(g); build(g, s); } };
  /** Moving node on each side, with a plain matrix: only what it holds is mirrored. */
  const bothNodes = (name, x, y, z, build) => [1, -1].map((s) => {
    const node = group(`${name}_${s > 0 ? 'R' : 'L'}`, x * s, y, z);
    const g = new THREE.Group(); g.scale.x = s; node.add(g);
    build(g, s, node);
    return node;
  });
  /** Closed ring at z from corners [x, y, r]: always the same number of points, so hollows can open and close. */
  const ring = (z, corners, cuts = 0) => {
    const n = corners.length, out = [];
    corners.forEach((p, i) => {
      const a = corners[(i + n - 1) % n], b = corners[(i + 1) % n];
      const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), r = Math.min(p[2] ?? 0.06, da * 0.4, db * 0.4);
      const s = da > 1e-6 ? [p[0] + ((a[0] - p[0]) * r) / da, p[1] + ((a[1] - p[1]) * r) / da] : [p[0], p[1]];
      const e = db > 1e-6 ? [p[0] + ((b[0] - p[0]) * r) / db, p[1] + ((b[1] - p[1]) * r) / db] : [p[0], p[1]];
      out.push([s[0], s[1], z], [(s[0] + e[0] + 2 * p[0]) / 4, (s[1] + e[1] + 2 * p[1]) / 4, z], [e[0], e[1], z]);
      const rb = Math.min(b[2] ?? 0.06, db * 0.4, Math.hypot(corners[(i + 2) % n][0] - b[0], corners[(i + 2) % n][1] - b[1]) * 0.4);
      const q = db > 1e-6 ? [b[0] + ((p[0] - b[0]) * rb) / db, b[1] + ((p[1] - b[1]) * rb) / db] : e;
      for (let k = 1; k <= cuts; k++) out.push([e[0] + ((q[0] - e[0]) * k) / (cuts + 1), e[1] + ((q[1] - e[1]) * k) / (cuts + 1), z]);
    });
    return out;
  };
  const table = (rows) => { const n = rows[0].length - 1; const c = Array.from({ length: n }, (_, k) => curve(rows.map((r) => [r[0], r[k + 1]]))); return (z) => c.map((f) => f(z)); };

  const decals = [];
  const decal = (name, centre, right, up, width, parent = root) => {
    const [, , x, y, w, h] = STENCILS[name];
    const c = new THREE.Vector3(...centre), r = new THREE.Vector3(...right).normalize();
    const n = new THREE.Vector3().crossVectors(r, new THREE.Vector3(...up)).normalize(), u = new THREE.Vector3().crossVectors(n, r);
    const W = width / 2, H = (W * h) / w, p = (a, b) => c.clone().addScaledVector(r, a * W).addScaledVector(u, b * H).toArray();
    const m = soup([[p(-1, -1), p(1, -1), p(1, 1)], [p(-1, -1), p(1, 1), p(-1, 1)]], M.decal);
    root.updateMatrixWorld(true);
    parent.attach(m); // stays where it is, but follows its part
    decals.push({ c, r, u, n, W, H, x, y, w, h });
  };
  const decalUV = (p) => {
    const v = new THREE.Vector3();
    let best = [0, 0], off = Infinity;
    for (const d of decals) {
      v.set(...p).sub(d.c);
      const a = v.dot(d.r) / d.W, b = v.dot(d.u) / d.H, o = Math.abs(v.dot(d.n));
      if (Math.abs(a) > 1.01 || Math.abs(b) > 1.01 || o > off) continue;
      off = o;
      best = [(d.x + ((a + 1) / 2) * d.w) / 256, 1 - (d.y + ((1 - b) / 2) * d.h) / 256];
    }
    return best;
  };

  // MARK: Fuselage, one skin from the nose to the tail, hollow at the cockpit, the nose gear bay and the stairs.
  // z | top y, half width of the flat | shoulder x, y | widest x, y | side x, y | low side x, y | corner x, y | bottom half width, y
  const body = table([
    [19.65, -1.45, 0.3, 0.42, -1.5, 0.5, -1.62, 0.52, -1.85, 0.48, -2.05, 0.4, -2.18, 0.3, -2.2],
    [19.0, -1.0, 0.35, 0.5, -1.06, 0.62, -1.35, 0.68, -1.75, 0.62, -2.15, 0.5, -2.35, 0.4, -2.38],
    [18.1, -0.5, 0.4, 0.62, -0.58, 0.95, -0.95, 1.02, -1.7, 0.95, -2.2, 0.75, -2.5, 0.55, -2.55],
    [17, 0.3, 0.5, 0.72, -0.12, 1.25, -0.62, 1.35, -1.5, 1.2, -2.3, 0.85, -2.72, 0.6, -2.76],
    [16.1, 0.75, 0.5, 0.82, 0.1, 1.48, -0.5, 1.6, -1.5, 1.45, -2.3, 0.95, -2.82, 0.7, -2.87],
    [15.75, 0.92, 0.5, 0.84, 0.55, 1.55, -0.15, 1.66, -1.5, 1.52, -2.32, 1.0, -2.88, 0.75, -2.93],
    [15, 1.28, 0.55, 1.0, 0.98, 1.65, 0.35, 1.74, -1.4, 1.62, -2.35, 1.1, -2.98, 0.8, -3.05],
    [14, 1.68, 0.7, 1.2, 1.42, 1.78, 0.8, 1.85, -1.3, 1.78, -2.45, 1.2, -3.14, 0.9, -3.24],
    [13, 2.0, 0.8, 1.35, 1.75, 1.88, 1.1, 1.9, -1.2, 1.85, -2.5, 1.25, -3.3, 0.95, -3.4],
    [12.6, 2.24, 0.85, 1.4, 1.98, 1.9, 1.35, 1.92, -1.2, 1.86, -2.52, 1.3, -3.38, 1.0, -3.47],
    [11, 2.6, 0.9, 1.45, 2.36, 1.95, 1.72, 1.98, -1.2, 1.9, -2.6, 1.35, -3.48, 1.05, -3.57],
    [9, 2.93, 1.0, 1.5, 2.7, 2.0, 2.1, 2.02, -1.2, 1.95, -2.6, 1.4, -3.48, 1.1, -3.57],
    [7, 2.8, 1.1, 1.65, 2.6, 2.12, 2.05, 2.15, -1.2, 2.0, -2.6, 1.4, -3.48, 1.1, -3.57],
    [4, 2.6, 1.0, 1.6, 2.4, 2.12, 1.92, 2.2, -1.2, 2.0, -2.6, 1.4, -3.48, 1.1, -3.57],
    [1.4, 2.4, 0.9, 1.4, 2.18, 2.25, 1.62, 2.7, 0.7, 2.7, -2.3, 2.2, -3.4, 1.7, -3.55],
    [0.8, 2.3, 0.9, 1.32, 2.1, 2.3, 1.5, 2.95, 0.5, 2.95, -2.25, 2.45, -3.25, 1.95, -3.47],
    [0, 2.15, 0.85, 1.3, 1.95, 2.2, 1.4, 2.75, 0.4, 2.75, -2.1, 2.3, -3.0, 1.85, -3.24],
    [-2, 1.72, 0.8, 1.3, 1.55, 2.0, 1.12, 2.42, 0.3, 2.38, -1.65, 2.0, -2.38, 1.65, -2.57],
    [-4.4, 1.2, 0.75, 1.25, 1.1, 1.75, 0.82, 2.08, 0.2, 1.98, -1.1, 1.72, -1.62, 1.45, -1.76],
    [-6.2, 0.98, 0.7, 1.15, 0.9, 1.55, 0.7, 1.8, 0.25, 1.7, -0.5, 1.5, -0.9, 1.3, -1.0],
  ]);
  const RAMP = { front: 0.1, back: -3.75, w: 1.02, ceil: 0.35 };
  const BAY = { front: 14.75, back: 11.15, w: 0.62, ceil: -1.1 };
  const COCKPIT = { front: 17.95, back: 15.8, floor: -1.2 };
  const rimX = curve([[18, 0.3], [17.7, 0.48], [17, 0.68], [16.3, 0.79], [15.7, 0.82]]);
  const rimY = curve([[18, -0.45], [17.5, -0.26], [17, -0.12], [16.3, 0.04], [15.7, 0.16]]);
  {
    const rings = [];
    const at = (z, open = null) => {
      const [t, a, bx, by, cx, cy, dx, dy, ex, ey, fx, fy, g, b] = body(z);
      const cavity = open === 'ramp' ? RAMP : open === 'bay' ? BAY : null;
      const w = cavity ? cavity.w : g * 0.5, up = cavity ? cavity.ceil : b;
      const top = open === 'cockpit' ? [[0, COCKPIT.floor], [rimX(z) * 0.85, COCKPIT.floor, 0], [rimX(z), rimY(z), 0]] : [[0, t], [a, t, 0.08], [bx, by, 0.1]];
      const k = clamp((19.2 - z) / 1.2) * clamp((z - 1.2) / 1.5); // overhanging edge of the upper shell
      const half = [...top, [cx, cy, 0.05], [cx - 0.01 * k, cy - 0.07 * k, 0], [cx - 0.09 * k, cy - 0.1 * k, 0], [dx, dy, 0.12], [ex, ey, 0.1], [fx, fy, 0.12], [g, b, 0.08], [w, b, 0], [w, up, 0], [0, up]];
      rings.push(ring(z, [...half, ...half.slice(1, -1).reverse().map(([x, y, r]) => [-x, y, r])]));
    };
    const cut = (z, a, b) => { at(z, a); at(z, b); };
    for (const z of [19.65, 19.5, 19, 18.5, 18.1]) at(z);
    cut(COCKPIT.front, null, 'cockpit');
    for (const z of [17.7, 17.35, 17, 16.6, 16.1]) at(z, 'cockpit');
    cut(COCKPIT.back, 'cockpit', null);
    at(15.75); at(15.4); at(15);
    cut(BAY.front, null, 'bay');
    for (const z of [14, 13.4, 13, 12.6, 12]) at(z, 'bay');
    cut(BAY.back, 'bay', null);
    for (const z of [11, 10, 9, 8, 7, 5.5, 4, 2.6, 1.4, 0.8]) at(z);
    cut(RAMP.front, null, 'ramp');
    for (const z of [-0.6, -1.3, -2, -2.8, -3.4]) at(z, 'ramp');
    cut(RAMP.back, 'ramp', null);
    for (const z of [-4.4, -5.3, -6.2]) at(z);
    skin(rings, M.hull, { name: 'Fuselage', crease: 21 });
  }

  // MARK: Wing box between fuselage and engines: a gull-shaped plate that dives to the intakes in front.
  const lead = curve([[1.8, 13.1], [2.6, 12.9], [4.4, 11.05], [5.3, 10.4]]);
  const crown = curve([[0.8, 1.45], [3, 1.85], [7, 2.02], [9, 2.02], [11, 1.65], [13, 1.1]]);
  const gull = (x, z) => {
    x = Math.abs(x);
    const c = crown(z), h = x < 2 ? c : x < 3.2 ? c - (x - 2) * 0.24 : c - 0.29 - (x - 3.2) * (0.3 + 0.12 * clamp((c - 1.4) / 0.6));
    const s = clamp((lead(x) - z) / 4.2);
    return h - (h + 0.35) * Math.pow(1 - s, 2.1);
  };
  const plate = [[1.75, 13.1], [2.6, 12.9], [4.4, 11.05], [5.3, 10.4], [5.3, 1.9], [4.4, 2.2], [3.0, 0.95]];
  const mirrored = (half) => [...half, ...half.map(([x, z]) => [-x, z]).reverse()];
  shell(mirrored(plate), gull, (x) => -2.3 + clamp(Math.abs(x) - 3, 0, 2) * 0.12, M.hull, { name: 'WingBox', cell: 0.45, round: 0.1, crease: 30 });
  // Belly and the round-cornered module under it.
  const belly = [[1.3, 11.2], [3.35, 9.05], [3.35, 1.7], [2.85, 0.95]];
  const keel = (x) => -3.57 + Math.max(0, Math.abs(x) - 2.65) * 0.75;
  shell(mirrored(belly), -2.0, keel, M.hull, { name: 'Belly', cell: 0.7, round: 0.14 });
  shell(mirrored([[1.2, 8.8], [2.55, 8.8], [2.8, 8.5], [2.8, 1.75], [2.5, 1.4], [1.2, 1.4]]), -3.3, (x) => keel(x) - 0.06, M.hull, { cell: 0.9, round: 0.05 });
  shell([[0.75, 8.3], [0.95, 8.0], [0.95, 1.95], [0.75, 1.7], [-0.75, 1.7], [-0.95, 1.95], [-0.95, 8.0], [-0.75, 8.3]], -3.5, -3.68, M.hull, { cell: 1, round: 0.04 });
  box(1.3, 0.03, 0.25, 0, -3.69, 2.0, M.pale);
  both((g) => {
    for (const z of [6.9, 5.0, 3.05]) { box(0.16, 0.05, 0.6, 2.35, -3.65, z, M.steel, { parent: g }); box(0.3, 0.05, 0.22, 2.0, -3.65, z + 0.5, M.dark, { parent: g }); }
    slab([[7.2, -3.62], [6.2, -3.62], [6.0, -3.74], [4.0, -3.74], [3.8, -3.62], [3.0, -3.62]], 1.5, 1.66, M.grey, { parent: g });
    box(0.3, 0.12, 0.3, 3.55, -2.35, 0.5, M.grey, { parent: g });
  });

  // MARK: Intakes: upright ones on the shoulders, slanted ones along the wing box, low ones on the belly's front.
  both((g) => {
    const p = { parent: g };
    slab([[14.45, 0.72], [14.2, 0.95], [12.6, 1.5], [10, 2.0], [8, 1.7], [8, -1.6], [12, -2.0], [13.75, -1.75]], 1.72, 2.58, M.hull, { ...p, bevel: 0.08 });
    // Grille: slats between two pale jambs, on the plane of the slanted face.
    const f = (t) => [14.42 - 0.66 * t, 0.6 - 2.25 * t];
    const face = (x, t, out = 0.05) => { const [z, y] = f(t); return [x, y, z + out]; };
    prismFace(g, [[1.9, 0.06], [2.3, 0.06], [2.5, 0.42], [2.5, 0.62], [2.25, 0.95], [1.9, 0.95]].map(([x, t]) => face(x, t, 0.035)), M.black);
    for (let i = 0; i < 14; i++) {
      const t = 0.1 + i * 0.062, w = t < 0.42 ? 2.3 + ((t - 0.06) / 0.36) * 0.2 : t < 0.62 ? 2.5 : 2.5 - ((t - 0.62) / 0.33) * 0.25;
      bar(face(1.92, t), face(w - 0.02, t), 0.05, 0.05, M.warm, p);
    }
    for (const [a, b] of [[[1.84, 0.02], [1.84, 0.98]], [[1.84, 0.02], [2.33, 0.02]], [[2.33, 0.02], [2.56, 0.41]], [[2.56, 0.41], [2.56, 0.63]], [[2.56, 0.63], [2.28, 0.98]], [[1.84, 0.98], [2.28, 0.98]]]) bar(face(...a, 0.06), face(...b, 0.06), 0.07, 0.1, M.pale, p);
    bar([1.78, 0.86, 14.36], [2.56, 0.86, 14.36], 0.12, 0.07, M.red, p); bar([2.6, 0.86, 14.2], [2.6, -0.12, 12.98], 0.05, 0.16, M.red, p);
    // Cheek frame seen from the side: a pale bent strut in front of a dark hollow.
    bar([2.62, 0.55, 14.35], [2.62, -0.35, 13.35], 0.05, 0.16, M.pale, p); bar([2.62, -0.35, 13.35], [2.62, -1.4, 13.2], 0.05, 0.16, M.pale, p); bar([2.62, 0.35, 14.3], [2.62, -1.4, 13.75], 0.05, 0.1, M.pale, p);
    // Slanted intake along the leading edge.
    const L = (t, y, out = 0) => { const x = 2.72 + 1.72 * t, z = lead(x); return [x + out * 0.7, y, z + out * 0.7]; };
    prismFace(g, [L(0, -0.62, 0.02), L(1, -0.55, 0.02), L(1, -1.62, 0.02), L(0, -1.78, 0.02)], M.black);
    for (let i = 0; i < 13; i++) { const t = (i + 0.6) / 13.4; bar(L(t + 0.03, -0.62, 0.05), L(t - 0.03, -1.65, 0.05), 0.05, 0.07, M.warm, p); }
    bar(L(0, -1.18, 0.07), L(1, -1.05, 0.07), 0.05, 0.06, M.warm, p); bar(L(0, -0.55, 0.05), L(1, -0.48, 0.05), 0.1, 0.09, M.grey, p); bar(L(0, -1.82, 0.05), L(1, -1.68, 0.05), 0.12, 0.12, M.grey, p);
    // Low intake.
    const B = (t, y, out = 0) => [1.55 + 1.65 * t + out * 0.7, y, 10.95 - 1.74 * t + out * 0.7];
    prismFace(g, [B(0, -2.45, 0.04), B(1, -2.35, 0.04), B(1, -2.92, 0.04), B(0, -3.3, 0.04)], M.black);
    for (let i = 0; i < 11; i++) { const t = (i + 0.6) / 11.4; bar(B(t, -2.45, 0.06), B(t, -3.24 + 0.34 * t, 0.06), 0.06, 0.05, M.pale, p); }
    // Slots on top of the shoulders.
    for (const x of [2.12, 2.24, 2.36]) bar([x, 1.86, 11.25], [x, 2.03, 9.7], 0.05, 0.05, M.dark, p);
    box(0.14, 0.16, 0.3, 2.2, 1.45, 13.0, M.steel, { ...p, turn: [0.3, 0, 0] });
  });
  /** Flat polygon facing the way its corners turn, both faces drawn. */
  function prismFace(parent, pts, material) {
    const tris = [];
    for (let i = 1; i + 1 < pts.length; i++) tris.push([pts[0], pts[i], pts[i + 1]], [pts[0], pts[i + 1], pts[i]]);
    return soup(tris, material, undefined, parent, 1);
  }

  // MARK: Missile hatch on each wing box: open lid, four noses.
  both((g) => {
    const p = { parent: g };
    const y = (x, z) => gull(x, z);
    shell([[2.95, 9.75], [4.55, 9.75], [4.6, 8.4], [3.0, 8.4]], (x, z) => y(x, z) + 0.02, (x, z) => y(x, z) - 0.1, M.black, { ...p, cell: 0.5, round: 0 });
    shell([[3.0, 8.95], [4.75, 8.95], [4.95, 7.5], [3.35, 7.5]], (x, z) => y(x, z) + 0.08 + (z - 7.5) * 0.36, (x, z) => y(x, z) + (z - 7.5) * 0.36, M.hull, { ...p, cell: 0.5, round: 0.03 });
    for (let i = 0; i < 4; i++) {
      const x = 3.2 + i * 0.38, h = y(x, 9.2) + 0.17;
      lathe([[0, 0.45], [0.05, 0.36], [0.115, 0], [0.12, -0.55], [0, -0.55]], x, h, 9.28, M.steel, 'z', { ...p, segments: 12 }).rotation.x += 0.12;
    }
    for (const x of [3.05, 4.7]) bar([x, y(x, 8.9), 8.9], [x, y(x, 8.9) + 0.48, 8.8], 0.05, 0.05, M.steel, p);
  });

  // MARK: Nose: guns, chin turret, details.
  prism([[-0.44, -1.52], [0.44, -1.52], [0.5, -1.75], [0.42, -2.18], [-0.42, -2.18], [-0.5, -1.75]], 19.6, 19.78, M.dark);
  box(0.3, 0.6, 0.1, 0, -1.85, 19.8, M.grey); cylinder(0.09, 0.08, 0, -1.8, 19.86, M.steel); cylinder(0.07, 0.08, 0, -2.0, 19.86, M.steel);
  both((g) => {
    for (const y of [-1.66, -2.02]) {
      cylinder(0.13, 0.2, 0.3, y, 19.86, M.dark, 'z', { parent: g, segments: 12 });
      cylinder(0.055, 0.55, 0.3, y, 20.15, M.steel, 'z', { parent: g, segments: 10 }); cylinder(0.035, 0.85, 0.3, y, 20.3, M.dark, 'z', { parent: g, segments: 8 }); cylinder(0.05, 0.12, 0.3, y, 20.68, M.steel, 'z', { parent: g, segments: 8 });
    }
    // Side vents of the nose and pale jambs.
    prismFace(g, [[1.02, -0.95, 18.15], [0.72, -1.0, 18.85], [0.75, -1.95, 18.85], [1.04, -2.0, 18.15]].map(([x, y, z]) => [x + 0.025, y, z]), M.black);
    for (let i = 0; i < 8; i++) { const h = -1.05 - i * 0.12; bar([1.06, h, 18.18], [0.79, h, 18.8], 0.05, 0.05, M.grey, { parent: g }); }
    bar([1.08, -0.92, 18.08], [1.09, -1.95, 18.06], 0.05, 0.06, M.pale, { parent: g });
  });
  box(0.3, 0.05, 0.3, 0, -0.95, 18.98, M.pale, { turn: [0.5, 0, 0] }); box(0.34, 0.12, 0.6, 0, -0.62, 18.42, M.grey, { turn: [0.48, 0, 0] }); for (const x of [-0.09, 0.09]) box(0.05, 0.05, 0.2, x, -0.55, 18.5, M.steel, { turn: [0.48, 0, 0] });
  // Big gun under the chin: pylon, body, revolving barrels.
  slab([[18.6, -2.4], [18.45, -2.78], [16.6, -2.86], [15.9, -2.72], [15.9, -2.5]], -0.42, 0.42, M.grey, { bevel: 0.07 });
  slab([[18.1, -2.7], [17.95, -3.05], [17.05, -3.05], [16.9, -2.7]], -0.16, 0.16, M.dark);
  {
    const y = -3.42;
    prism([[-0.3, -0.12], [-0.22, -0.32], [0.22, -0.32], [0.3, -0.12], [0.3, 0.14], [0.18, 0.32], [-0.18, 0.32], [-0.3, 0.14]].map(([a, b]) => [a, b + y]), 16.95, 18.25, M.dark, { bevel: 0.06 });
    cylinder(0.26, 0.2, 0, y, 16.9, M.steel); cylinder(0.2, 0.08, 0, y, 16.78, M.black);
    cylinder(0.24, 0.35, 0, y, 18.42, M.steel); cylinder(0.27, 0.1, 0, y, 18.72, M.dark); cylinder(0.2, 0.7, 0, y, 19.0, M.grey);
    for (const s of [1, -1]) {
      slab([[19.3, 0.34], [18.3, 0.36], [18.2, 0.46], [16.95, 0.42], [16.9, 0.3], [18.2, 0.24], [19.3, 0.24]].map(([z, h]) => [z, h * s + y]), -0.13, 0.13, M.pale, { bevel: 0.03 });
      box(0.06, 0.2, 1.0, 0.31 * s, y + 0.02, 17.6, M.steel); box(0.05, 0.1, 0.7, 0.24 * s, y, 18.95, M.steel); cylinder(0.05, 0.5, 0.26 * s, y - 0.28, 17.4, M.steel, 'z', { segments: 8 });
    }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI; cylinder(0.04, 1.75, Math.cos(a) * 0.12, y + Math.sin(a) * 0.12, 20.25, M.dark, 'z', { segments: 8 }); }
    for (const z of [19.5, 20.1, 20.75]) cylinder(0.185, 0.07, 0, y, z, M.steel, 'z', { segments: 14 });
  }
  // Nose gear bay lights and lower blue lamps.
  both((g) => { for (const [x, y, z] of [[1.42, -2.9, 14.2], [1.62, -3.0, 12.5]]) box(0.05, 0.08, 0.28, x, y, z, M.glow, { parent: g }); });

  // MARK: Canopy and cockpit.
  {
    // Glass: arches over the rim, from the windscreen's foot to the rear hoop.
    const topY = curve([[18, -0.42], [17.6, 0.0], [17, 0.36], [16.4, 0.64], [15.72, 0.93]]);
    const arch = (z, k = 1) => { const w = rimX(z) * k + 0.01, y0 = rimY(z), h = topY(z) - y0; return [[w, 0], [w * 0.98, h * 0.42], [w * 0.68, h * 0.9], [w * 0.4, h], [-w * 0.4, h], [-w * 0.68, h * 0.9], [-w * 0.98, h * 0.42], [-w, 0]].map(([x, y]) => [x, y + y0, z]); };
    const zs = [17.94, 17.6, 17.2, 16.8, 16.4, 16.0, 15.72], tris = [];
    for (let i = 0; i + 1 < zs.length; i++) { const a = arch(zs[i]), b = arch(zs[i + 1]); for (let j = 0; j < 7; j++) tris.push([a[j], b[j], b[j + 1]], [a[j], b[j + 1], a[j + 1]]); }
    soup(tris, M.glass, 'Canopy', root, 30);
    // Frame: sill, two long bars, hoops.
    for (const j of [0, 2, 5, 7]) for (let i = 0; i + 1 < zs.length; i++) bar(arch(zs[i])[j], arch(zs[i + 1])[j], 0.07, 0.07, j % 7 ? M.grey : M.hull);
    for (const z of [17.94, 16.05, 15.72]) { const a = arch(z); for (let j = 0; j < 7; j++) bar(a[j], a[j + 1], z > 17 ? 0.06 : 0.09, 0.08, M.grey); }
    // Floor, seat, consoles, dash and stick.
    const F = COCKPIT.floor;
    box(1.1, 0.04, 1.9, 0, F + 0.03, 16.75, M.dark);
    box(0.52, 0.16, 0.56, 0, F + 0.36, 16.35, M.seat, { bevel: 0.05 }); box(0.5, 0.9, 0.16, 0, F + 0.82, 16.02, M.seat, { bevel: 0.05, turn: [-0.18, 0, 0] }); box(0.3, 0.24, 0.14, 0, F + 1.36, 15.94, M.seat, { bevel: 0.05 }); box(0.42, 0.3, 0.5, 0, F + 0.15, 16.33, M.dark);
    for (const s of [1, -1]) { box(0.09, 0.8, 0.1, 0.29 * s, F + 0.8, 16.0, M.dark, { turn: [-0.18, 0, 0] }); box(0.16, 0.14, 0.85, 0.46 * s, F + 0.62, 16.62, M.grey); box(0.12, 0.02, 0.4, 0.46 * s, F + 0.7, 16.75, M.screen); cylinder(0.022, 0.22, 0.4 * s, F + 0.78, 16.9, M.black, 'y', { segments: 8 }); box(0.05, 0.12, 0.1, 0.2 * s, F + 0.15, 17.25, M.steel); }
    box(0.95, 0.24, 0.3, 0, F + 0.72, 17.42, M.dark, { turn: [0.35, 0, 0] }); for (const x of [-0.28, 0, 0.28]) box(0.25, 0.18, 0.02, x, F + 0.82, 17.24, M.screen, { turn: [-0.3, 0, 0] });
  }
  // Frame across the head where the spine starts, louvres beside the windscreen, cheek plates.
  {
    const z = 12.95, q = [[1.93, 1.0], [1.4, 1.77], [0.8, 2.04]];
    for (const s of [1, -1]) {
      for (let i = 0; i < 2; i++) bar([q[i][0] * s, q[i][1], z], [q[i + 1][0] * s, q[i + 1][1], z - 0.12 * i], 0.34, 0.12, M.hull);
      box(0.12, 0.34, 0.62, 1.16 * s, 0.5, 15.72, M.hull, { bevel: 0.04, turn: [0.45, 0, 0.55 * s] }); for (let i = 0; i < 3; i++) box(0.05, 0.24, 0.05, 1.22 * s, 0.53, 15.55 + i * 0.16, M.black, { turn: [0.45, 0, 0.55 * s] });
    }
    bar([-0.8, 2.04, z - 0.12], [0.8, 2.04, z - 0.12], 0.34, 0.12, M.hull);
  }
  // Raised hatches of the spine.
  shell([[0.42, 13.75], [0.5, 13.1], [-0.5, 13.1], [-0.42, 13.75]], (x, z) => 1.76 + (13.75 - z) * 0.32, 1.4, M.dark, { round: 0.02, cell: 1 });
  for (let i = 0; i < 4; i++) box(0.75, 0.05, 0.06, 0, 1.86 + i * 0.045, 13.6 - i * 0.14, M.pale);
  shell([[0.12, 12.15], [0.56, 11.35], [0.56, 10.6], [0.16, 9.65], [-0.16, 9.65], [-0.56, 10.6], [-0.56, 11.35], [-0.12, 12.15]], (x, z) => body(z)[0] + 0.07 - Math.max(0, z - 11.3) * 0.05, 2, M.hull, { cell: 0.6, round: 0.04 });
  box(0.9, 0.03, 0.36, 0, 2.69, 11.0, M.pale, { turn: [0.2, 0, 0] }); box(0.26, 0.04, 0.16, 0, 2.38, 12.35, M.lamp, { turn: [0.25, 0, 0] });
  // Seams of the head in relief: a dark collar behind the cockpit fairing.
  slab([[15.75, 0.6], [15.75, 1.02], [14.1, 1.74], [14.1, 1.35]], -0.42, 0.42, M.hull, { bevel: 0.1 });

  // MARK: Manned turret and the trough behind it.
  {
    const c = [0, 7.0];
    lathe([[1.42, -0.2], [1.42, 0.1], [1.36, 0.18], [1.2, 0.2]], c[0], 2.78, c[1], M.pale, 'y', { segments: 36 });
    lathe([[1.28, 0], [1.28, 0.16], [1.18, 0.24], [0.5, 0.26]], 0, 2.94, 7.0, M.grey, 'y', { segments: 32 });
    // Dome: glass in front, metal shell behind.
    const dome = [], metal = [];
    const P = (a, b) => { const q = Math.cos(b) ** 0.55, sq = (v) => Math.sign(v) * Math.abs(v) ** 0.75, w = sq(Math.sin(a)) * 0.84 * q, l = sq(Math.cos(a)) * (Math.cos(a) > 0 ? 1.12 : 0.92) * q; return [w, 3.18 + Math.sin(b) ** 0.8 * 1.14, 7.0 + l - Math.sin(b) * 0.15]; };
    const NA = 20, NB = 6;
    for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) {
      const a0 = (i / NA) * 2 * Math.PI, a1 = ((i + 1) / NA) * 2 * Math.PI, b0 = (j / NB) * (Math.PI / 2), b1 = ((j + 1) / NB) * (Math.PI / 2);
      const q = [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], mid = Math.cos((a0 + a1) / 2);
      (mid > 0.25 && j > 0 ? dome : metal).push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    }
    soup(dome, M.glass, 'TurretGlass', root, 40); soup(metal, M.pale, 'TurretShell', root, 40);
    for (const s of [1, -1]) {
      for (let j = 1; j < NB; j++) { bar(P(s * 0.42, (j / NB) * (Math.PI / 2)), P(s * 0.42, ((j + 1) / NB) * (Math.PI / 2)), 0.06, 0.06, M.grey); bar(P(s * 1.31, (j / NB) * (Math.PI / 2)), P(s * 1.31, ((j + 1) / NB) * (Math.PI / 2)), 0.09, 0.09, M.steel); }
      // Twin guns.
      const x = 1.2 * s, y = 3.86;
      cylinder(0.17, 0.5, 0.95 * s, y, 6.55, M.steel, 'x', { segments: 14 });
      box(0.24, 0.3, 1.5, x, y, 6.65, M.steel, { bevel: 0.06 }); box(0.3, 0.16, 0.6, x, y + 0.02, 6.4, M.dark, { bevel: 0.04 }); box(0.16, 0.2, 0.35, x, y, 5.75, M.dark); cylinder(0.12, 0.34, x, y, 7.55, M.dark, 'z', { segments: 12 });
      for (const o of [-0.065, 0.065]) { cylinder(0.03, 1.35, x + o, y + o * 0.5, 8.2, M.dark, 'z', { segments: 8 }); cylinder(0.042, 0.14, x + o, y + o * 0.5, 8.85, M.steel, 'z', { segments: 8 }); }
    }
    // Gunner's seat.
    box(0.5, 0.15, 0.5, 0, 3.32, 7.05, M.seat); box(0.48, 0.65, 0.14, 0, 3.68, 6.72, M.seat, { turn: [-0.15, 0, 0] }); box(0.5, 0.2, 0.1, 0, 3.5, 7.55, M.screen, { turn: [-0.4, 0, 0] });
    // Trough: raised rim, floor, pipes.
    const top = (z) => body(z)[0], loopOf = (d) => {
      const arc = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * (Math.PI / 2); return [Math.sin(a) * (1.52 + d), 7.0 + Math.cos(a) * (1.52 + d)]; });
      return [...arc, [1.56 + d, 5.5], [1.52 + d, 4.2], [1.36 + d, 3.2], [1.02 + d, 2.35], [0.62 + d * 0.8, 1.9 - d * 0.6], [0, 1.78 - d]];
    };
    const full = (d) => { const h = loopOf(d); return [...h, ...h.slice(1, -1).reverse().map(([x, z]) => [-x, z])]; };
    const low = (x, z) => { const [t, a, bx, by] = body(z); x = Math.abs(x); return x < a ? t : t + ((by - t) * (x - a)) / (bx - a); };
    // Profile of the rim: from the hull, over a rounded lip, down to the floor.
    const steps = [[0.36, (x, z) => low(x, z) - 0.12], [0.16, (x, z) => top(z) + 0.1], [0.06, (x, z) => top(z) + 0.15], [0.0, (x, z) => top(z) + 0.12], [-0.03, (x, z) => top(z) - 0.12]];
    const lines = steps.map(([d, y]) => full(d).map(([x, z]) => [x, y(x, z), z])), tris = [];
    for (let i = 0; i + 1 < lines.length; i++) for (let j = 0; j < lines[0].length; j++) { const k = (j + 1) % lines[0].length, [a, b, c, d] = [lines[i][j], lines[i][k], lines[i + 1][k], lines[i + 1][j]]; tris.push([a, b, c], [a, c, d]); }
    // Seen from above, the outside slope must face up.
    const [q0, q1, q2] = tris[0]; if ((q1[2] - q0[2]) * (q2[0] - q0[0]) - (q1[0] - q0[0]) * (q2[2] - q0[2]) < 0) for (const t of tris) t.reverse();
    soup(tris, M.hull, 'TurretRim', root, 32);
    shell(full(-0.02), (x, z) => top(z) + 0.02, 2.0, M.dark, { cell: 0.7, round: 0, name: 'TurretTrough' });
    for (const s of [1, -1]) {
      const pipe = (pts, r, m) => { for (let i = 0; i + 1 < pts.length; i++) bar(pts[i].map((v, k) => (k ? v : v * s)), pts[i + 1].map((v, k) => (k ? v : v * s)), r, r, m, { bevel: r * 0.3 }); };
      pipe([[1.3, 2.86, 5.6], [1.18, 2.78, 3.3], [1.05, 2.76, 3.05], [1.05, 2.62, 3.0]], 0.09, M.steel); pipe([[0.6, 2.84, 4.75], [0.62, 2.78, 2.85], [0.18, 2.66, 2.05], [0.1, 2.64, 1.75]], 0.1, M.steel);
      box(0.34, 0.2, 0.35, 0.68, 2.82, 5.4, M.cream).position.x *= s; box(0.34, 0.12, 1.4, 1.0 * s, 2.72, 4.4, M.grey);
    }
    for (const x of [-0.24, -0.08, 0.08, 0.24]) cylinder(0.045, 1.7, x, 2.8, 3.8, M.pale, 'z', { segments: 8 }); box(0.55, 0.14, 0.5, 0, 2.72, 2.65, M.grey); cylinder(0.1, 0.3, 0, 2.84, 3.2, M.red, 'z', { segments: 12 });
    box(0.9, 0.05, 0.18, 0, 2.62, 1.75, M.steel);
  }
  // Rear dorsal plate, from the hump behind the trough to the tail.
  slab([[1.6, 2.35], [1.5, 2.62], [0.6, 2.42], [-1, 2.0], [-3, 1.52], [-5.5, 1.14], [-9.0, 0.95], [-9.25, 0.8], [-9.25, 0.45], [-7, 0.4], [-4, 0.7]], -0.68, 0.68, M.hull, { bevel: 0.14, name: 'DorsalPlate' });
  both((g) => {
    const p = { parent: g };
    const y = (z) => body(z)[3];
    // Lamps, latches, prongs.
    bar([1.0, y(0.4) + 0.12, 0.35], [1.75, y(0.4) - 0.12, 0.6], 0.12, 0.1, M.lamp, p); box(0.75, 0.05, 0.12, 1.36, y(0.4) + 0.12, 0.62, M.pale, { ...p, turn: [0, -0.3, -0.3] });
    for (const z of [-2.75, -5.0]) { box(0.3, 0.12, 0.62, 1.05, y(z) + 0.06, z, M.pale, { ...p, turn: [-0.2, 0, -0.1] }); box(0.16, 0.06, 0.5, 1.05, y(z) + 0.14, z, M.dark, { ...p, turn: [-0.2, 0, -0.1] }); }
    slab([[-5, 1.0], [-7.6, 0.72], [-8.75, 0.6], [-8.85, 0.35], [-8.8, 0.02], [-6, -0.15], [-5, -0.1]], 0.5, 1.5, M.hull, { ...p, bevel: 0.12 });
    box(0.5, 0.1, 0.06, 0.95, 0.3, -8.86, M.lamp, p); box(0.75, 0.22, 0.04, 0.95, 0.3, -8.84, M.dark, p);
    slab([[-4.4, -1.6], [-6.95, -0.98], [-7.05, -0.8], [-7.0, -0.55], [-5, -0.5]], 0.42, 1.55, M.hull, { ...p, bevel: 0.1 });
    box(0.42, 0.14, 0.05, 0.85, -0.76, -7.06, M.lamp, p); cylinder(0.05, 0.06, 1.25, -0.76, -7.06, M.glow, 'z', { ...p, segments: 10 });
  });
  slab([[-5, -1.3], [-6.5, -0.85], [-8.0, -0.2], [-8.0, 0.2], [-5, 0.2]], -0.36, 0.36, M.dark);
  for (let i = 0; i < 12; i++) { const t = i / 11; box(0.56, 0.05, 0.07, 0, -1.0 + t * 0.78, -6.2 - t * 1.75, M.grey, { turn: [-0.42, 0, 0] }); }
  box(0.3, 0.36, 0.3, 0, 0.5, -9.2, M.dark); box(0.1, 0.2, 0.1, 0, 0.5, -9.38, M.lamp); cylinder(0.08, 0.2, 0, -0.05, -8.1, M.glow, 'z', { segments: 12 });

  // MARK: Engine bodies.
  // z | inner x, outer x | crown y (inner), outer shoulder y | bottom y | inner bottom x, outer bottom x
  const pod = table([
    [12.1, 4.72, 7.05, 0.35, 0.3, -2.2, 5.1, 6.7],
    [10.2, 4.72, 7.15, 0.95, 0.6, -2.95, 5.0, 6.8],
    [8.5, 4.7, 7.5, 1.32, 0.88, -3.18, 5.0, 6.85],
    [5, 4.7, 7.68, 1.6, 1.05, -3.25, 4.95, 6.9],
    [1, 4.75, 7.62, 1.52, 1.05, -3.25, 4.95, 6.9],
    [-1.5, 4.85, 7.5, 1.4, 1.0, -3.08, 5.0, 6.85],
    [-4.8, 5.0, 7.36, 1.2, 0.9, -2.78, 5.05, 6.8],
    [-7, 4.95, 7.25, 1.15, 0.85, -2.6, 5.0, 6.7],
    [-8.5, 4.2, 7.22, 1.2, 0.82, -2.6, 4.7, 6.7],
    [-10.8, 3.62, 7.2, 1.28, 0.74, -2.4, 4.6, 6.7],
    [-13.6, 4.0, 7.15, 1.36, 0.5, -1.95, 4.6, 6.6],
    [-15.2, 4.35, 7.1, 1.34, 0.3, -1.6, 4.8, 6.5],
    [-16.2, 4.7, 7.0, 1.28, 0.18, -1.3, 5.0, 6.4],
  ]);
  const AXIS = [5.88, -0.95];
  const SLOT = { front: 1.3, back: -8.5, top: 0.22, low: -0.95, x: 6.36 };
  const WELL = { front: 0.75, back: -4.55, x0: 5.25, x1: 6.32, ceil: -1.0 };
  both((g) => {
    const p = { parent: g };
    const rings = [];
    const at = (z, slot, well) => {
      const [xi, xo, yc, yo, yb, bi, bo] = pod(z);
      const sx = slot ? SLOT.x : xo, wy = well ? WELL.ceil : yb, w0 = well ? WELL.x0 : bi + 0.3, w1 = well ? WELL.x1 : bo - 0.3;
      let c = [[xi + 0.55, yc, 0.25], [xo - 0.42, yo + (yc - yo) * 0.12, 0.3], [xo, yo - 0.45, 0.22], [xo, SLOT.top, 0.03], [sx, SLOT.top, 0], [sx, SLOT.low, 0], [xo, SLOT.low, 0.03], [xo, Math.max(yb + 0.75, -1.9), 0.25],
        [bo, yb, 0.2], [w1, yb, 0], [w1, wy, 0], [w0, wy, 0], [w0, yb, 0], [bi, yb, 0.2], [xi, Math.max(yb + 1.1, -1.7), 0.25], [xi - 0.02, yc - 0.65, 0.3]];
      const round = clamp((z - 10.1) / 1.7);
      const out = ring(z, c, 2);
      if (round) for (const q of out) {
        const dx = q[0] - AXIS[0], dy = q[1] - AXIS[1], l = Math.hypot(dx, dy), k = round ** 1.3;
        q[0] = AXIS[0] + dx * (1 - k + (k * 1.3) / l); q[1] = AXIS[1] + dy * (1 - k + (k * 1.3) / l);
      }
      rings.push(out);
    };
    for (const z of [11.5, 11.1, 10.6, 10.1, 9.3, 8.5, 7.3, 6, 5, 3.5, 2.2]) at(z);
    at(SLOT.front); at(SLOT.front, true); at(WELL.front, true); at(WELL.front, true, true);
    for (const z of [0, -1.5, -3.2]) at(z, true, true);
    at(WELL.back, true, true); at(WELL.back, true);
    for (const z of [-5.8, -7]) at(z, true);
    at(SLOT.back, true); at(SLOT.back);
    for (const z of [-9.0, -9.6, -10.8, -12.2, -13.6, -14.6, -15.2, -16.2]) at(z);
    skin(rings, M.hull, { ...p, name: 'EngineBody', crease: 30 });

    // Front: dark collar, polished lip, fan. The core shows amber, as the intakes do.
    const [ax, ay] = AXIS, z0 = 11.9;
    const turn = (profile, m, z, seg = 40, cr = 38) => lathe(profile, ax, ay, z, m, 'z', { ...p, segments: seg, crease: cr });
    turn([[1.29, -0.5], [1.34, -0.3], [1.35, 0], [1.31, 0.14], [1.2, 0.2], [1.0, 0.18]], M.dark, z0);
    turn([[1.06, 0.1], [1.06, 0.45], [1.03, 0.62], [0.98, 0.65], [0.94, 0.6], [0.92, 0.1], [0.92, -0.3]], M.steel, z0);
    turn([[1.345, -0.12], [1.375, -0.1], [1.375, -0.05], [1.35, -0.03]], M.grey, z0);
    turn([[0.97, 0], [0, 0]], M.black, z0 - 0.35, 28);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * Math.PI; bar([ax + Math.cos(a) * 1.05, ay + Math.sin(a) * 1.05, z0 + 0.18], [ax + Math.cos(a) * 1.04, ay + Math.sin(a) * 1.04, z0 + 0.6], 0.03, 0.03, M.dark, p); }
    turn([[0.9, 0], [0.2, 0]], M.ember, z0 - 0.3, 28);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = (r, o, z) => [ax + c * r - s * o, ay + s * r + c * o, z];
      const f = [q(0.3, -0.07, z0 + 0.12), q(0.92, -0.02, z0 + 0.1), q(0.92, 0.2, z0 - 0.08), q(0.3, 0.09, z0 - 0.1)];
      soup([[f[0], f[1], f[2]], [f[0], f[2], f[3]], [f[0], f[2], f[1]], [f[0], f[3], f[2]]], M.steel, undefined, g, 5);
    }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * Math.PI + 0.2; bar([ax + Math.cos(a) * 0.2, ay + Math.sin(a) * 0.2, z0 + 0.2], [ax + Math.cos(a) * 0.52, ay + Math.sin(a) * 0.52, z0 + 0.14], 0.09, 0.04, M.dark, p); }
    turn([[0.56, -0.02], [0.58, 0.05], [0.54, 0.07], [0.52, 0]], M.steel, z0 + 0.1, 28); turn([[0.27, -0.2], [0.26, 0.12], [0.16, 0.26], [0.08, 0.28], [0, 0.24]], M.pale, z0 + 0.05, 20);

    // Red-edged scoop on top, just behind the collar.
    const top = (x, z) => { const [xi, xo, yc, yo] = pod(z), a = xi + 0.55, b = xo - 0.42, r = clamp((z - 10.1) / 1.7) ** 1.3; const h = yc + ((yo + (yc - yo) * 0.12 - yc) * (x - a)) / (b - a); return h * (1 - r) + r * (AXIS[1] + Math.sqrt(Math.max(0.1, 1.69 - (x - AXIS[0]) ** 2))); };
    shell([[5.65, 11.7], [6.65, 11.7], [6.65, 9.85], [5.7, 9.85]], (x, z) => top(x, z) + 0.05, (x, z) => top(x, z) - 0.05, M.pale, { ...p, cell: 0.4, round: 0.02 });
    for (const [a, b] of [[[5.58, 11.75], [5.62, 9.9]], [[5.62, 9.9], [5.75, 9.72]], [[5.75, 9.72], [6.6, 9.72]], [[6.6, 9.72], [6.74, 9.9]], [[6.74, 9.9], [6.74, 11.75]]]) bar([a[0], top(...a) + 0.04, a[1]], [b[0], top(...b) + 0.04, b[1]], 0.09, 0.12, M.red, p);
    for (const x of [6.0, 6.35]) box(0.07, 0.14, 0.35, x, top(x, 10.05) + 0.1, 10.1, M.black, p);
    slab([[10.3, 0], [9.72, 0], [9.72, 0.2]].map(([z, h]) => [z, h + top(6.1, 9.9)]), 5.72, 6.62, M.hull, { ...p, bevel: 0.03 });
    // Three scales, then the hexagonal hatch standing proud.
    for (const x of [5.75, 6.32, 6.9]) soup([[[x - 0.02, top(x, 8.15) + 0.01, 8.15], [x + 0.16, top(x, 7.15), 7.15], [x, top(x, 7.15) + 0.2, 7.12]], [[x - 0.02, top(x, 8.15) + 0.01, 8.15], [x, top(x, 7.15) + 0.2, 7.12], [x - 0.18, top(x, 7.15), 7.15]], [[x - 0.18, top(x, 7.15), 7.15], [x, top(x, 7.15) + 0.2, 7.12], [x + 0.16, top(x, 7.15), 7.15]]], M.grey, undefined, g, 5);
    const hex = [[5.85, 6.05], [5.45, 5.4], [5.4, 3.7], [6.05, 1.0], [6.45, 1.0], [7.15, 3.7], [7.12, 5.4], [6.85, 6.05]];
    const hc = [6.27, 3.9], shrink = (k) => hex.map(([x, z]) => [hc[0] + (x - hc[0]) * k, hc[1] + (z - hc[1]) * k]);
    shell(hex, (x, z) => top(x, z) + 0.09, (x, z) => top(x, z) - 0.2, M.hull, { ...p, cell: 0.6, round: 0.07 });
    shell(shrink(0.8), (x, z) => top(x, z) + 0.26, (x, z) => top(x, z), M.hull, { ...p, cell: 0.6, round: 0.14 });
    box(0.75, 0.06, 0.18, 6.32, top(6.32, 6.15) + 0.06, 6.14, M.pale, { ...p, turn: [0.1, 0, -0.18] });
    // Ridge along the inner edge and the pale one outside, above the slot.
    shell([[7.0, 1.2], [8.5, 1.2], [8.3, 0.4], [8.0, -1.8], [7.62, -7.9], [7.4, -8.5], [7.0, -8.5]], (x, z) => 0.5 - (x - 7) * 0.12, 0.2, M.hull, { ...p, cell: 0.8, round: 0.07 });
    slab([[1.0, -0.92], [-1.2, -0.72], [-7.9, -0.72], [-7.9, -1.0], [-1.2, -1.0], [0.6, -1.3]], 7.1, 7.62, M.hull, { ...p, bevel: 0.05 });
    for (const [y, m] of [[0.08, M.dark], [-0.12, M.pale], [-0.62, M.steel]]) box(0.08, 0.09, 8.8, 6.42, y, -3.4, m, p);
    for (let i = 0; i < 7; i++) box(0.12, 1.05, 0.1, 6.4, -0.36, 0.4 - i * 1.25, M.grey, p);
    // Thrusters let into the skin: long lens-shaped slots.
    const slot = (x, y, z, l, turnZ = 0, glow = false) => {
      const s = new THREE.Group(); s.position.set(x, y, z); s.rotation.z = turnZ; g.add(s);
      lathe([[0, -l / 2], [0.1, -l * 0.3], [0.1, l * 0.3], [0, l / 2]], 0, 0, 0, M.grey, 'z', { parent: s, segments: 10 }); box(0.12, 0.1, l * 0.5, 0, 0.07, 0, M.black, { parent: s }); if (glow) lathe([[0, -0.12], [0.07, 0], [0, 0.12]], 0, 0.05, -l * 0.33, M.glow, 'z', { parent: s, segments: 8 });
    };
    slot(6.25, top(6.25, -10.2) + 0.02, -10.2, 2.3, -0.2, true); slot(5.35, -2.5, -9.3, 2.2, Math.PI, true);

    // Side air brake box: pale frame, louvres open to the rear.
    skin([[-8.6, 7.75, -0.3, -2.35], [-9.4, 8.05, -0.42, -2.4], [-10.6, 8.2, -0.6, -2.15], [-10.95, 8.2, -0.7, -2.05]].map(([z, x, t, b]) => ring(z, [[7.0, t, 0], [x - 0.12, t, 0.08], [x, t - 0.2, 0.08], [x, b + 0.35, 0.08], [x - 0.3, b, 0.08], [7.0, b, 0]])), M.hull, { ...p, crease: 24 });
    skin([[-10.75, 0.06], [-11.0, 0.08], [-11.15, 0.02]].map(([z, d]) => ring(z, [[7.0, -0.62 + d, 0], [8.1 + d, -0.62 + d, 0.08], [8.2 + d, -0.85 + d, 0.08], [8.2 + d, -1.75 - d, 0.08], [7.92 + d, -2.08 - d, 0.08], [7.0, -2.08 - d, 0]])), M.pale, { ...p, crease: 24 });
    for (let i = 0; i < 6; i++) bar([8.12 + i * 0.012, -0.85, -9.35 - i * 0.2], [8.12 + i * 0.012, -1.75, -9.35 - i * 0.2], 0.09, 0.09, M.dark, p);
    box(0.95, 1.15, 0.05, 7.6, -1.35, -11.14, M.black, p); for (let i = 0; i < 5; i++) box(0.95, 0.04, 0.08, 7.6, -0.95 - i * 0.2, -11.17, M.grey, p);
    // Inner armour where the struts land.
    shell([[4.6, -8.35], [4.25, -8.4], [3.5, -9.7], [3.45, -10.9], [3.75, -12.4], [4.05, -13.75], [4.6, -13.75]], (x, z) => 0.62 + (x - 3.45) * 0.55, (x) => 0.2 - (x - 3.45) * 0.3, M.hull, { ...p, cell: 0.6, round: 0.1, crease: 26 });
    bar([4.2, 0.95, -8.6], [3.62, 0.72, -9.9], 0.1, 0.1, M.pale, p); bar([3.58, 0.72, -10.2], [4.05, 0.9, -13.6], 0.05, 0.12, M.pale, p);
    slab([[-7.0, 0.4], [-8.4, 0.5], [-8.4, -0.8], [-7.4, -0.8]], 4.25, 5.1, M.grey, { ...p, bevel: 0.1 });
    // Bands round the tail.
    for (const z of [-13.9, -14.25]) box(0.05, 0.2, 0.18, 7.17, -0.55, z, M.dark, p);
    for (const x of [5.05, 6.25]) { cylinder(0.16, 1.3, x, -1.92, -13.7, M.dark, 'z', { ...p, segments: 14 }); lathe([[0.15, 0], [0, 0.7]], x, -1.92, -13.05, M.dark, 'z', { ...p, segments: 14 }); lathe([[0.11, 0], [0.13, -0.16], [0.09, -0.16], [0.06, 0]], x, -1.92, -14.3, M.steel, 'z', { ...p, segments: 14 }); cylinder(0.08, 0.05, x, -1.92, -14.38, M.glow, 'z', { ...p, segments: 12 }); }
  });

  // MARK: Main nozzles: a flat hood leaning outward, a waisted slot of light, two round thrusters below.
  both((g) => {
    const n = new THREE.Group(); n.position.set(5.88, 0.32, -16.2); n.rotation.z = -0.25; g.add(n);
    const p = { parent: n };
    // Hood (longer above), sides, jaw.
    const hood = [[1.08, 0.9], [1.08, -0.45], [0.5, -1.68], [-0.5, -1.68], [-1.08, -0.45], [-1.08, 0.9]];
    shell(hood, (x, z) => 0.8 - Math.max(0, -z) ** 1.5 * 0.18, (x, z) => 0.42 - Math.max(0, -z - 0.6) * 0.12, M.hull, { ...p, cell: 0.5, round: 0.06 });
    for (const x of [-0.62, 0.62]) bar([x, 0.8, 0.5], [x * 1.2, 0.74, -0.6], 0.05, 0.05, M.dark, p);
    shell([[1.1, 0.7], [1.1, -0.35], [0.6, -1.15], [-0.6, -1.15], [-1.1, -0.35], [-1.1, 0.7]], -0.42, (x, z) => -1.0 + clamp(-z) * 0.42, M.hull, { ...p, cell: 0.6, round: 0.06 });
    for (const s of [1, -1]) slab([[0.8, 0.72], [-0.45, 0.68], [-0.95, 0.42], [-0.55, 0.0], [-0.85, -0.36], [-0.4, -0.6], [0.8, -0.7]], 0.92 * s, 1.24 * s, M.hull, { ...p, bevel: 0.07 });
    box(2.0, 0.9, 0.1, 0, 0.0, 0.05, M.black, p);
    const bow = (k, h) => [[-0.86, -h], [-0.52, -h], [-0.24, -h * 0.42], [0.24, -h * 0.42], [0.52, -h], [0.86, -h], [0.94, -h * 0.6], [0.94, h * 0.6], [0.86, h], [0.52, h], [0.24, h * 0.42], [-0.24, h * 0.42], [-0.52, h], [-0.86, h], [-0.94, h * 0.6], [-0.94, -h * 0.6]].map(([x, y]) => [x * k, y]);
    prism(bow(1, 0.38), -0.42, 0.0, M.steel, { ...p, bevel: 0.04 }); prism(bow(0.95, 0.32), -0.45, -0.38, M.dark, { ...p, bevel: 0.01 }); prism(bow(0.9, 0.27), -0.49, -0.42, M.glow, { ...p, bevel: 0.02 });
    for (let i = 0; i < 4; i++) { box(0.05, 0.14, 1.0, -0.2 + i * 0.13, 0.76, -0.6, M.dark, { ...p, turn: [-0.12, 0, 0] }); box(0.05, 0.16, 0.2, -0.2 + i * 0.13, 0.28, -0.5, M.steel, p); }
    for (const [x, y] of [[-0.35, -0.82], [0.42, -0.82]]) {
      lathe([[0.2, 0.3], [0.22, -0.2], [0.19, -0.3], [0.13, -0.3], [0.1, -0.1]], x, y - 0.12, -0.45, M.steel, 'z', { ...p, segments: 18 }); cylinder(0.12, 0.05, x, y - 0.12, -0.6, M.glow, 'z', { ...p, segments: 14 });
      box(0.08, 0.5, 0.08, x, y - 0.55, 0.05, M.dark, { ...p, turn: [-0.35, 0, 0] });
    }
    slab([[0.4, -0.7], [0.0, -0.75], [0.25, -1.55], [1.0, -1.7]], -0.75, 0.85, M.grey, { ...p, bevel: 0.05 });
  });

  // MARK: Struts between the fuselage and the engines, tie rods, inner thrusters.
  both((g) => {
    const p = { parent: g };
    const a = [2.15, -0.75, -2.9], b = [4.15, 0.35, -8.7], at = (t, o = [0, 0, 0]) => a.map((v, i) => v + (b[i] - v) * t + o[i]);
    const tube = (t0, t1, r, m, o, seg = 18) => {
      const s = new THREE.Vector3(...at(t0, o)), e = new THREE.Vector3(...at(t1, o)), l = s.distanceTo(e);
      const c = cylinder(r, l, 0, 0, 0, m, 'y', { ...p, segments: seg }); c.position.copy(s).add(e).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.sub(s).normalize());
    };
    tube(-0.05, 0.42, 0.42, M.grey); tube(0.38, 1, 0.3, M.pale); for (const t of [0.13, 0.17]) tube(t, t + 0.025, 0.46, M.red); tube(0.42, 0.46, 0.38, M.dark); tube(0.72, 0.745, 0.33, M.red); tube(0.88, 0.98, 0.38, M.grey);
    tube(0.15, 0.7, 0.13, M.steel, [-0.05, 0.42, 0], 10); tube(0.2, 0.9, 0.09, M.dark, [0.35, 0.2, 0], 8);
    bar([3.0, 0.9, 0.2], [4.75, 0.55, -7.8], 0.06, 0.06, M.steel, p); bar([3.0, 0.9, 0.2], [3.35, 0.83, -1.4], 0.12, 0.12, M.pale, p);
    bar([1.75, 0.35, -6.9], [3.75, 0.55, -8.9], 0.055, 0.055, M.steel, p); bar([2.7, 0.44, -7.85], [3.4, 0.52, -8.55], 0.12, 0.12, M.pale, p);
    // Thruster block behind the wing box.
    slab([[2.8, 1.15], [0.1, 0.85], [-0.05, 0.7], [-0.05, -0.7], [0.3, -1.0], [2.8, -1.5]], 3.15, 4.75, M.hull, { ...p, bevel: 0.15 });
    lathe([[0.36, 0.3], [0.38, -0.5], [0.3, -0.9], [0.16, -1.0], [0.14, -1.4], [0.05, -1.55], [0, -1.5]], 3.9, 0.1, -0.1, M.pale, 'z', { ...p, segments: 20 }); lathe([[0.4, -0.02], [0.4, 0.05]], 3.9, 0.1, -0.4, M.dark, 'z', { ...p, segments: 20 });
    box(0.05, 0.3, 0.6, 2.55, 0.2, -2.2, M.glow, { ...p, turn: [0, 0.18, 0] });
  });

  // MARK: Wing pods, outside the engines.
  const podTop = curve([[7, 0.62], [8, 0.42], [9.2, 0.1], [10.3, -0.12]]), podLow = curve([[7, -1.75], [8.5, -1.6], [10.3, -1.2]]);
  const podLead = curve([[7, 8.7], [7.5, 8.3], [9.9, 6.1], [10.3, 5.3]]);
  const podDrop = (x, z) => Math.pow(1 - clamp((podLead(x) - z) / 2.6), 2);
  const podFace = (x, z) => podTop(x) - podDrop(x, z) * (podTop(x) + 0.62);
  both((g) => {
    const p = { parent: g };
    shell([[7, 8.75], [7.55, 8.25], [9.75, 6.2], [10.05, 5.9], [10.25, 5.2], [10.05, 1.95], [9.7, 1.6], [8.6, 0.95], [8.2, 0.6], [7.0, 0.5]], podFace, (x, z) => podLow(x) + podDrop(x, z) * (-0.75 - podLow(x)), M.hull, { ...p, cell: 0.4, round: 0.14, name: 'WingPod', crease: 32 });
    const s = new THREE.Group(); s.position.set(9.05, podTop(9.05) + 0.02, 3.4); s.rotation.z = -0.26; g.add(s);
    lathe([[0, -1.5], [0.14, -0.85], [0.14, 0.85], [0, 1.5]], 0, 0, 0, M.grey, 'z', { parent: s, segments: 10 }); box(0.16, 0.1, 1.5, 0, 0.1, 0, M.black, { parent: s }); cylinder(0.045, 1.3, 0, 0.13, 0, M.steel, 'z', { parent: s, segments: 8 });
    const u = new THREE.Group(); u.position.set(8.35, podLow(8.35), 3.4); u.rotation.z = Math.PI + 0.1; g.add(u);
    lathe([[0, -1.5], [0.12, -0.85], [0.12, 0.85], [0, 1.5]], 0, 0, 0, M.grey, 'z', { parent: u, segments: 10 }); box(0.14, 0.08, 1.4, 0, 0.09, 0, M.black, { parent: u });
    // Hinge of the folding wing, bright metal behind the pod.
    lathe([[0, -0.32], [0.5, -0.32], [0.55, -0.2], [0.55, 0.2], [0.5, 0.32], [0, 0.32]], 9.2, -0.55, 1.75, M.steel, 'y', { ...p, segments: 20 }); box(0.7, 0.3, 0.7, 8.6, -0.5, 1.0, M.pale, { ...p, turn: [0, 0.6, 0] }); bar([8.3, -0.3, 0.5], [9.3, -0.45, 1.5], 0.12, 0.14, M.steel, p);
  });

  // MARK: Outer wings: they fold back into the slot of the engine bodies once landed.
  const DROOP = 0.195, HINGE = [9.32, -0.6, 3.05];
  const te = (x) => 0.12 - (x - 11.15) * 0.213, le = (x) => 4.72 - (x - 11.1) * 0.522;
  const wings = bothNodes('Wing', ...HINGE, (g, s, node) => {
    node.rotation.z = -DROOP * s;
    const p = { parent: g }, u = (x) => (x - HINGE[0]) / Math.cos(DROOP), w = (z) => z - HINGE[2];
    const outline = [[9.0, 3.6], [10.3, 4.35], [10.85, 4.42], [11.1, 4.72], [19.85, 0.18], [19.88, -0.02], [19.72, -1.35], [19.5, -1.68], [19.3, -1.62], [11.3, 0.1], [10.85, 0.68], [10.1, 0.86], [9.6, 1.35], [9.0, 1.9]].map(([x, z]) => [u(x), w(z)]);
    const half = (a, z) => { const x = a * Math.cos(DROOP) + HINGE[0], k = clamp((le(Math.max(11, x)) - z - HINGE[2]) / Math.max(0.6, le(x) - te(x))); return (0.19 - 0.012 * Math.max(0, x - 11)) * Math.min(1, 0.25 + k * 4.5, 0.12 + (1 - k) * 1.5); };
    shell(outline, half, (a, z) => -half(a, z), M.wing, { ...p, cell: 0.5, round: 0.03, crease: 24, name: 'OuterWing' });
    for (const x of [12.85, 14.55, 16.25, 17.95]) { const z1 = te(x) + 0.55, z0 = z1 + 1.9 - (x - 12.8) * 0.12; for (const f of [1, -1]) bar([u(x), f * half(u(x), w(z0)), w(z0)], [u(x) - 0.12, f * (half(u(x), w(z1)) + 0.05), w(z1)], 0.07, 0.07, M.dark, p); }
    box(0.09, 0.14, 1.5, u(19.86), 0, w(-0.6), M.pale, p); box(0.12, 0.1, 0.2, u(19.86), 0, w(0.2), s > 0 ? M.navRed : M.navGreen, p);
  });

  // MARK: Tail fins, above leaning out, below spread.
  const fin = (g, x, y, angle, outline, thick, name) => {
    const f = new THREE.Group(); f.position.set(x, y, 0); f.rotation.z = angle; g.add(f);
    const zs = outline.map((q) => q[1]), front = Math.max(...zs), back = Math.min(...zs);
    const h = (u, z) => thick * (0.35 + 0.65 * clamp(Math.min((front - z) / 3, (z - back) / 2.5, 1)) * (1 - u * 0.08));
    shell(outline, h, (u, z) => -h(u, z), M.fin, { parent: f, cell: 0.7, round: 0.03, crease: 24, name });
    return f;
  };
  both((g) => {
    const t = fin(g, 7.05, 0.45, 0.63, [[-0.15, -8.4], [0.5, -10.2], [1.0, -11.4], [1.9, -12.75], [6.0, -17.75], [6.02, -19.2], [2.95, -21.05], [2.55, -20.9], [2.35, -20.5], [1.35, -18.15], [1.0, -19.2], [0.35, -18.0], [-0.15, -17.7]], 0.12, 'TailFin');
    lathe([[0, 1.9], [0.09, 0], [0.05, -1.4], [0, -2.0]], 0.95, 0, -18.4, M.pale, 'z', { parent: t, segments: 10 });
    box(0.05, 0.1, 0.3, 6.0, 0, -18.0, M.lamp, { parent: t });
    fin(g, 6.9, -1.45, -0.76, [[0, -11.0], [0.3, -11.1], [0.65, -13.0], [2.9, -15.45], [2.95, -16.35], [0.95, -16.5], [0.2, -15.6], [0, -13.0]], 0.1, 'LowerFin');
  });
  // Red tips of the lower fins (their own sheet place has none).
  both((g) => { const f = new THREE.Group(); f.position.set(6.9, -1.45, 0); f.rotation.z = -0.76; g.add(f); shell([[2.96, -15.95], [2.97, -16.37], [0.94, -16.52], [0.22, -15.62], [0.5, -15.45], [1.2, -15.85]], 0.085, -0.085, M.red, { parent: f, cell: 0.9, round: 0.02 }); });

  // MARK: Missiles hanging under the engines.
  both((g) => {
    const p = { parent: g };
    box(0.12, 0.3, 2.6, 5.88, -3.4, 4.3, M.grey, p); box(0.9, 0.04, 5.2, 5.88, -3.27, 3.95, M.black, p); for (const x of [5.6, 6.16]) box(0.08, 0.08, 5.0, x, -3.3, 3.95, M.pale, p);
    for (const x of [5.62, 6.14]) {
      lathe([[0, 1.6], [0.06, 1.35], [0.145, 0.85], [0.145, -1.35], [0.11, -1.55], [0, -1.55]], x, -3.66, 4.65, M.steel, 'z', { ...p, segments: 14 }); for (const z of [5.3, 4.2, 3.6]) cylinder(0.152, 0.08, x, -3.66, z, M.dark, 'z', { ...p, segments: 14 });
      for (const a of [0.785, -0.785]) { box(0.5, 0.02, 0.35, x, -3.66, 3.4, M.pale, { ...p, turn: [0, 0, a] }); box(0.46, 0.02, 0.6, x, -3.66, 4.4, M.pale, { ...p, turn: [0, 0, a] }); }
    }
  });

  // MARK: Stairs under the belly and the room above them.
  const under = (z) => body(z)[13];
  const slope = Math.atan2(under(RAMP.back) - under(RAMP.front), RAMP.front - RAMP.back);
  const LENGTH = Math.hypot(under(RAMP.back) - under(RAMP.front), RAMP.front - RAMP.back);
  const ramp = group('Ramp', 0, under(RAMP.front), RAMP.front);
  {
    // Built flat along −z, tilted to lie in the hull's slope.
    const t = new THREE.Group(); t.rotation.x = slope; ramp.add(t);
    const p = { parent: t }, L = LENGTH - 0.03, W = RAMP.w - 0.02;
    const skinOf = box(W * 2, 0.06, L, 0, 0, -L / 2 - 0.015, M.hull, { ...p, bevel: 0.02 }); skinOf.userData.crease = 20;
    box(W * 1.5, 0.03, L * 0.62, 0, -0.04, -L * 0.6, M.grey, p); for (let i = 0; i < 9; i++) box(0.62, 0.04, 0.12, 0, -0.06, -L * 0.36 - i * 0.2, M.dark, p); for (const x of [-0.55, 0.55]) box(0.06, 0.04, L * 0.6, x, -0.06, -L * 0.6, M.dark, p);
    // Steps: level once the stairs are down.
    for (let i = 0; i < 10; i++) { box(1.25, 0.035, 0.28, 0, 0.17, -0.3 - i * 0.36, M.pale, { ...p, turn: [0.62, 0, 0] }); box(1.25, 0.03, 0.05, 0, 0.25, -0.2 - i * 0.36, M.cream, p); }
    for (const s of [1, -1]) { box(0.08, 0.26, L - 0.2, 0.68 * s, 0.16, -L / 2, M.dark, p); bar([0.8 * s, 0.05, -0.35], [0.8 * s, 0.55, -0.6], 0.045, 0.045, M.steel, p); bar([0.8 * s, 0.55, -0.6], [0.8 * s, 0.55, -L + 0.5], 0.045, 0.045, M.steel, p); bar([0.8 * s, 0.55, -L + 0.5], [0.8 * s, 0.05, -L + 0.3], 0.045, 0.045, M.steel, p); }
  }
  {
    const { front: f, back: b, w, ceil: c } = RAMP, mid = (f + b) / 2, len = f - b;
    box(w * 2, 0.05, len, 0, c - 0.03, mid, M.dark); for (const z of [-0.8, -2.0, -3.1]) { box(1.1, 0.05, 0.16, 0, c - 0.08, z, M.lamp); box(1.3, 0.04, 0.3, 0, c - 0.06, z, M.grey); }
    for (const s of [1, -1]) {
      const x = (w - 0.03) * s;
      for (let i = 0; i < 3; i++) {
        const z = f - 0.65 - i * 1.25, low = under(z - 0.55) + 0.16, h = c - 0.2 - low;
        box(0.05, h, 1.12, x, low + h / 2, z, M.room, { bevel: 0.02 }); box(0.05, h * 0.42, 0.75, x - 0.03 * s, low + h * 0.68, z, i === 1 ? M.dark : M.grey); if (i === 1) box(0.02, 0.35, 0.5, x - 0.06 * s, low + h * 0.74, z, M.screen);
        for (let k = 0; k < 4; k++) box(0.03, 0.03, 0.7, x - 0.03 * s, low + 0.2 + k * 0.09, z, M.dark);
        box(0.09, c - under(z) - 0.1, 0.07, x - 0.03 * s, (c + under(z)) / 2, z - 0.625, M.red);
      }
      bar([x - 0.12 * s, -1.1, f - 0.2], [x - 0.12 * s, -0.9, b + 0.5], 0.05, 0.05, M.steel);
    }
    // Door to the forward cabin, wall behind the stairs.
    const h = c - under(f);
    box(w * 2, h, 0.05, 0, c - h / 2, f - 0.03, M.room); prism([[-0.5, -2.95], [0.5, -2.95], [0.62, -2.7], [0.62, -1.2], [0.42, -0.85], [-0.42, -0.85], [-0.62, -1.2], [-0.62, -2.7]], f - 0.12, f - 0.05, M.pale); prism([[-0.4, -2.85], [0.4, -2.85], [0.5, -2.65], [0.5, -1.25], [0.34, -0.97], [-0.34, -0.97], [-0.5, -1.25], [-0.5, -2.65]], f - 0.16, f - 0.1, M.dark); box(0.3, 0.4, 0.02, 0, -1.4, f - 0.17, M.screen); box(0.7, 0.1, 0.05, 0, -0.62, f - 0.1, M.lamp);
    const k = c - under(b); box(w * 2, k, 0.05, 0, c - k / 2, b + 0.03, M.room); box(1.4, 1.2, 0.05, 0, -0.65, b + 0.07, M.grey); for (let i = 0; i < 6; i++) box(1.2, 0.05, 0.04, 0, -0.2 - i * 0.17, b + 0.11, M.pale);
    // Rim of the opening.
    for (const s of [1, -1]) bar([(w + 0.05) * s, under(f) - 0.02, f], [(w + 0.05) * s, under(b) - 0.02, b], 0.07, 0.05, M.dark);
  }

  // MARK: Landing gear, built lowered; folded back once the light is baked.
  const GROUND = -5.35;
  const wheel = (parent, x, y, z, r, w) => {
    lathe([[r * 0.6, -w / 2], [r * 0.92, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.92, w / 2], [r * 0.6, w / 2]], x, y, z, M.rubber, 'x', { parent, segments: 22 });
    lathe([[0, -w * 0.38], [r * 0.3, -w * 0.42], [r * 0.6, -w * 0.4], [r * 0.6, w * 0.4], [r * 0.3, w * 0.42], [0, w * 0.38]], x, y, z, M.steel, 'x', { parent, segments: 16 });
  };
  const gears = [];
  {
    const leg = group('Gear_F', 0, -2.15, 14.38), p = { parent: leg }, L = leg.position.y - GROUND - 0.43;
    cylinder(0.11, 1.1, 0, 0, 0, M.steel, 'x', p); cylinder(0.17, L * 0.55, 0, -L * 0.28, 0, M.pale, 'y', { ...p, segments: 18 }); cylinder(0.2, 0.1, 0, -L * 0.55, 0, M.dark, 'y', { ...p, segments: 18 }); cylinder(0.11, L * 0.5, 0, -L * 0.72, 0, M.steel, 'y', { ...p, segments: 16 });
    bar([0, -L * 0.62, -0.1], [0, -L * 0.8, -0.35], 0.16, 0.07, M.dark, p); bar([0, -L * 0.8, -0.35], [0, -L, -0.12], 0.16, 0.07, M.dark, p); for (const s of [1, -1]) bar([0.36 * s, -0.1, 0], [0.1 * s, -L * 0.52, 0.02], 0.08, 0.1, M.grey, p);
    box(0.3, 0.26, 1.15, 0, -L, -0.1, M.pale, { ...p, bevel: 0.07 }); box(0.26, 0.12, 0.08, 0, -L * 0.42, 0.18, M.lamp, p);
    for (const z of [0.36, -0.56]) { cylinder(0.07, 0.8, 0, -L, z, M.steel, 'x', { ...p, segments: 10 }); for (const s of [1, -1]) wheel(leg, 0.32 * s, -L, z, 0.43, 0.26); }
    gears.push(leg);
  }
  for (const leg of [1, -1].map((s) => group(s > 0 ? 'Gear_R' : 'Gear_L', 5.79 * s, -1.75, 0.42))) {
    const p = { parent: leg }, L = leg.position.y - GROUND - 0.36, o = -0.55; // the bogie trails, to lie high in the bay
    cylinder(0.12, 1.0, 0, 0, 0, M.steel, 'x', p); cylinder(0.19, L * 0.55, 0, -L * 0.28, 0, M.pale, 'y', { ...p, segments: 18 }); cylinder(0.22, 0.12, 0, -L * 0.55, 0, M.dark, 'y', { ...p, segments: 18 }); bar([0, -L * 0.5, 0], [0, -L + 0.12, o * 0.7], 0.22, 0.22, M.steel, { ...p, bevel: 0.06 });
    for (const s of [1, -1]) { bar([0.38 * s, -0.08, 0], [0.13 * s, -L * 0.5, 0], 0.08, 0.1, M.grey, p); }
    bar([0, -0.3, -0.35], [0, -L * 0.75, o * 0.9], 0.1, 0.1, M.dark, p);
    box(0.26, 0.28, 1.75, 0, -L, o, M.pale, { ...p, bevel: 0.07 });
    for (const z of [0.72, 0, -0.72]) { cylinder(0.06, 0.8, 0, -L, z + o, M.steel, 'x', { ...p, segments: 10 }); for (const s of [1, -1]) wheel(leg, 0.32 * s, -L, z + o, 0.355, 0.27); }
    gears.push(leg);
  }
  // Doors: pairs hinged along the edges of the bays, following the slope of the skin.
  const doors = [];
  const door = (name, x, z0, z1, y, width, turn, m = M.hull) => {
    const d = group(name, x, (y(z0) + y(z1)) / 2, (z0 + z1) / 2), t = new THREE.Group(), l = Math.hypot(z0 - z1, y(z0) - y(z1)) - 0.03;
    t.rotation.x = -Math.atan2(y(z0) - y(z1), z0 - z1); d.add(t);
    box(Math.abs(width) - 0.02, 0.05, l, width / 2, 0, 0, m, { parent: t, bevel: 0.015 }); box(Math.abs(width) * 0.7, 0.03, l * 0.85, width / 2, 0.035, 0, M.dark, { parent: t });
    for (const e of [-0.36, 0, 0.36]) box(0.08, 0.08, 0.16, Math.sign(width) * 0.05, 0.05, e * l, M.steel, { parent: t });
    doors.push([d, turn]);
  };
  for (const s of [1, -1]) {
    const e = s > 0 ? 'R' : 'L';
    door(`GearDoor_F${e}`, BAY.w * s, BAY.front, BAY.back, under, -BAY.w * s, 100 * s);
    door(`GearDoor_${e}O`, WELL.x1 * s, WELL.front, WELL.back, (z) => pod(z)[4], -0.535 * s, 105 * s); door(`GearDoor_${e}I`, WELL.x0 * s, WELL.front, WELL.back, (z) => pod(z)[4], 0.535 * s, -105 * s);
  }

  // MARK: Stencils.
  root.updateMatrixWorld(true);
  const tilt = Math.tan(DROOP);
  wings.forEach((w, i) => {
    const s = i ? -1 : 1, x = 17.35, y = HINGE[1] - (x - HINGE[0]) * tilt;
    decal('number', [x * s, y + 0.155, 0.12], [0, 0, s], [s, -tilt, 0], 0.95, w);
  });
  for (const s of [1, -1]) {
    const c = Math.cos(0.63), n = Math.sin(0.63), at = (u, h, z) => [(7.05 + u * c - h * n) * s, 0.45 + u * n + h * c, z];
    decal('code', at(3.75, -0.13, -17.6), [0, 0, -s], [c * s, n, 0], 1.3);
  }

  // Baked with the stairs and doors open, so that the light gets in.
  const OPEN = { ramp: -(slope * 180) / Math.PI - 29.8 };
  ramp.rotation.x = (OPEN.ramp * Math.PI) / 180;
  for (const [d, turn] of doors) d.rotation.z = (turn * Math.PI) / 180;
  console.log(`angles : Ramp ${OPEN.ramp.toFixed(1)}`);

  const names = ['Ramp', ...gears.map((n) => n.name), ...doors.map(([d]) => d.name), ...wings.map((n) => n.name)];
  bake(THREE, root, {
    moving: names,
    share: { Gear_L: 'Gear_R' },
    keep: (x, y, z) => (Math.abs(x) < 1.1 && z < 0.2 && z > -3.85 && y < 0.4) || (Math.abs(x) < 0.85 && z > 15.7 && z < 18 && y > -1.3) || (Math.abs(x) < 0.7 && z > 11.2 && z < 14.8 && y < -1.4) || (Math.abs(x) > 5.3 && Math.abs(x) < 6.6 && z < 0.8 && z > -4.6 && y < -0.95) || (Math.abs(x) > 6 && z < 1.4 && z > -8.1 && y > -1 && y < 0.25),
    noShadow: ['Glass', 'Lamp', 'Screen', 'Decal', 'NavRed', 'NavGreen', 'EngineGlow', 'IntakeGlow', 'FanGlow'],
    maxEdge: 1.1,
    uv: (material, p, n) => {
      if (material.name === 'Decal') return decalUV(p);
      if (material.name === 'Wing') return sheetWing(p[0], p[2]);
      if (material.name === 'Fin') { const x = Math.abs(p[0]); return p[1] > 0.2 ? sheetFin(Math.max(0, (x - 7.05) * Math.cos(0.63) + (p[1] - 0.45) * Math.sin(0.63)), p[2]) : sheetBelow(9.6, p[2]); }
      if (material.name !== 'Hull') return [0, 0];
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      if (Math.abs(n[2] / l) > 0.85) return uvAt(2040, 1040); // faces across the ship: plain paint
      if (up > 0.5) return sheetTop(p[0], p[2]);
      if (up < -0.6) return sheetBelow(p[0], p[2]);
      return sheetSide(p[1], p[2]);
    },
  });
  // Back to flight: legs folded, doors and stairs shut.
  for (const leg of gears) leg.rotation.x = Math.PI / 2;
  for (const [d] of doors) d.rotation.z = 0;
  ramp.rotation.x = 0;
  return root;
}
