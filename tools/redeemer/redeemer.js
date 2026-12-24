// Original Aegis Redeemer, modelled by hand from public reference views (above, below, port, front, rear, landed and
// work-in-progress pictures on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 51 × 23 × 13.5 m in flight.
// Named nodes for the app: "Ramp" (belly ramp, hinged at its front edge, closed = as built, turning −X lowers it),
// "Gear_RF/LF/RB/LB" (stored = as built, ±90° about X lowers them), "GearDoor_*" (turn about Z), "Arm_RU/LU/RD/LD"
// (the engine arms, two on each hub, turning about X: the lower pair swings down for vertical flight),
// "TurretTop", "TurretBottom", "TurretNose", "TurretTail".
// Materials named "EngineGlow" light up with engine power.

import { detailKit, bake, curve, clamp } from '../asgard/detail.js';

/** Deterministic random numbers, so the texture is the same at every export. */
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Measures were taken in pixels of 2560 px wide views centred on (1280, 720): 48 px a metre from above, below and the
// side for what stands on the axis, about 4 % more for the engine arms, which are nearer to the camera.
const HUB = [9.8, -1.1, 4.2]; // axis of the engine arms
const GROUND = -7.75;

// MARK: - Markings: one drawn sheet with the hull from above, below and the side, an engine arm and a tail fin

const SHEET = 2048;
const K = 40; // pixels a metre
const FRONT = 25.55;
const ROW = { top: 2, below: 282, side: 562, arm: 1106, armTop: 1466, fin: 1668 };
const HEIGHT = 7.4;
const KA = 80, ARM_Z = 8.0; // engine arm
const KF = 72, FIN = { z: -16.2, x: 2.0 };
const uvAt = (x, y) => [x / SHEET, 1 - y / SHEET];
const sheetTop = (x, z) => uvAt((FRONT - z) * K, ROW.top + Math.min(6.9, Math.abs(x)) * K);
const sheetBelow = (x, z) => uvAt((FRONT - z) * K, ROW.below + Math.min(6.9, Math.abs(x)) * K);
const sheetSide = (y, z) => uvAt((FRONT - z) * K, ROW.side + (HEIGHT - y) * K);
const sheetArm = (d, z) => uvAt((ARM_Z - z) * KA, ROW.arm + clamp(d, 0, 4.45) * KA);
const sheetArmTop = (x, z) => uvAt((ARM_Z - z) * KA, ROW.armTop + clamp(x + 1.2, 0, 2.4) * KA);
const sheetFin = (x, z) => uvAt((FIN.z - z) * KF, ROW.fin + clamp(x - FIN.x, 0, 5.2) * KF);

const BASE = '#6d6b69', LIGHT = '#807e7b', DARK = '#53514f', COAL = '#454443', RED = '#8c2e27', CREAM = '#cfc8ae';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(23);
  g.fillStyle = BASE;
  g.fillRect(0, 0, SHEET, SHEET);
  // Everything below is drawn in metres: [z, x], [z, y] or [z, distance to the hub's axis].
  const path = (p, close) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); if (close) g.closePath(); };
  const fill = (color, ...p) => { path(p, true); g.fillStyle = color; g.fill(); };
  const line = (color, width, ...p) => { path(p, false); g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.stroke(); };
  let fine = 0.035;
  const seam = (...p) => { line('rgba(22,22,21,0.78)', fine, ...p); g.save(); g.translate(-fine * 0.7, fine * 0.7); line('rgba(205,203,198,0.22)', fine * 0.5, ...p); g.restore(); };
  const loop = (...p) => seam(...p, p[0]);
  const cream = (...p) => line(CREAM, 0.055, ...p);
  const hatch = (z, x, l, w) => loop([z, x], [z - l, x], [z - l, x + w], [z, x + w]);
  const vent = (z, x, n, l, w, step) => { for (let i = 0; i < n; i++) fill('#1b1b1a', [z - i * step, x], [z - i * step - l, x], [z - i * step - l, x + w], [z - i * step, x + w]); };
  const dot = (z, x, r = 0.03, c = 'rgba(22,22,21,0.6)') => { g.fillStyle = c; g.beginPath(); g.arc(z, x, r, 0, 7); g.fill(); };
  const ring = (z, x, r) => { g.strokeStyle = 'rgba(22,22,21,0.75)'; g.lineWidth = fine; g.beginPath(); g.arc(z, x, r, 0, 7); g.stroke(); };
  const rivets = (a, b, step = 0.3) => { const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / step); for (let i = 0; i <= n; i++) dot(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 0.02); };
  const wear = (z0, z1, x0, x1, n) => {
    for (let i = 0; i < n; i++) {
      const l = 0.4 + rnd() * 2.6, w = 0.2 + rnd() * 1.0, z = z0 - rnd() * (z0 - z1), x = x0 + rnd() * (x1 - x0);
      g.fillStyle = rnd() < 0.5 ? `rgba(18,18,17,${0.02 + rnd() * 0.04})` : `rgba(218,216,210,${0.01 + rnd() * 0.03})`;
      g.fillRect(z - l, x, l, w);
    }
    for (let i = 0; i < n * 3; i++) {
      const z = z0 - rnd() * (z0 - z1), x = x0 + rnd() * (x1 - x0);
      line(`rgba(218,216,210,${0.05 + rnd() * 0.13})`, 0.016, [z, x], [z - 0.1 - rnd() * 0.7, x + (rnd() - 0.5) * 0.08]);
    }
  };
  const view = (clip, m, draw) => { g.save(); g.beginPath(); g.rect(...clip); g.clip(); g.setTransform(...m); draw(); g.restore(); };

  // From above.
  view([0, ROW.top - 2, SHEET, 280], [-K, 0, 0, K, FRONT * K, ROW.top], () => {
    // Darker band round the shield emitters.
    fill(DARK, [18.1, 1.0], [18.6, 2.0], [19.6, 2.7], [19, 3.6], [10.4, 3.6], [10.4, 3.05], [9.7, 2.1], [9.7, 1.05]);
    wear(25, -21, 0, 6.6, 190);
    // Nose, hood behind the canopy.
    seam([24.4, 0.2], [23.7, 0.85], [21.7, 1.35], [21.3, 1.2], [19.9, 0.6], [19.6, 0.55]); seam([21.3, 1.2], [21.3, 2.3]); seam([20.0, 0], [20.0, 0.6]); seam([19.6, 0.55], [18.1, 0.95]); seam([18.1, 0.95], [18.6, 2.0], [19.6, 2.7]);
    loop([19.35, -0.35], [19.35, 0.35], [18, 0.45], [16.5, 0.35], [16.5, -0.35]); hatch(19.1, -0.3, 0.7, 0.55); vent(17.2, -0.3, 5, 0.03, 0.55, 0.05); vent(18.9, 2.15, 5, 0.04, 0.12, 0.09);
    line('rgba(22,22,21,0.8)', 0.05, [18.1, 0.98], [12.3, 1.05]); for (const z of [16.8, 16.1, 14.9, 14.0]) { hatch(z, 0.86, 0.12, 0.2); } seam([16, 0], [16, 0.95]); seam([14.2, 0], [14.2, 0.98]);
    rivets([18, 1.12], [12.3, 1.2]); seam([12.3, 0], [12.3, 1.05]);
    // Hatch with louvres.
    loop([13.3, -0.1], [13.3, 0.7], [10.75, 0.78], [10.65, 0.7], [10.65, -0.1]); vent(13.0, 0, 8, 0.045, 0.58, 0.075); fill(DARK, [12.2, -0.1], [12.2, 0.55], [10.9, 0.55], [10.9, -0.1]); loop([12.2, -0.1], [12.2, 0.55], [10.9, 0.55], [10.9, -0.1]);
    vent(9.8, 0, 6, 0.03, 0.55, 0.045); hatch(9.4, -0.1, 0.8, 0.68); seam([9.7, 0], [9.7, 0.95], [9.75, 1.05], [9.7, 2.1], [10.4, 3.05], [9.6, 3.9]);
    for (const z of [11.8, 11.3]) seam([z, 1.5], [z - 0.9, 1.5]); hatch(11.4, 2.05, 0.2, 0.1); vent(10.75, 3.6, 7, 0.03, 0.28, 0.07);
    // Plain chevrons where the maker's emblem stands on the real ship.
    for (const o of [0, 0.24]) line(CREAM, 0.09, [9.75 - o, 2.45], [9.3 - o, 2.85], [8.85 - o, 2.45]);
    // Wing: panels outlined in cream.
    seam([9.7, 3.85], [8.35, 5.6], [7.8, 6.4]); seam([11.8, 3.9], [9.2, 6.25]);
    cream([9.7, 3.65], [9.55, 3.6], [9.2, 3.6], [7.1, 5.7], [6.9, 5.72], [7.05, 6.1], [7.45, 6.13], [9.72, 3.72]);
    cream([6.75, 5.7], [3.2, 5.7], [3.02, 6.1], [6.8, 6.1], [6.75, 5.7]); cream([2.75, 5.95], [2.6, 5.65], [1.25, 5.65], [1.05, 5.5], [-0.3, 5.5], [-0.1, 6.1], [2.7, 6.1], [2.75, 5.95]);
    seam([8.3, 3.7], [6.8, 5.55], [5.1, 5.55], [5.1, 5.25], [1.0, 5.45]); hatch(6.6, 4.85, 1.3, 0.6); ring(7.1, 5.4, 0.08); ring(4.9, 4.95, 0.06); seam([2.4, 5.5], [2.0, 5.5]); ring(8.55, 6.1, 0.1); seam([4.9, 6.15], [4.9, 6.6]);
    seam([8.0, 3.85], [6.0, 4.35], [2, 5.1], [0.9, 5.3]);
    // Nacelle.
    seam([1.75, 3.5], [0.9, 5.2]); seam([0.4, 3.5], [-0.6, 5.1]); hatch(-0.9, 3.05, 1.8, 0.3); seam([-2.6, 3.1], [-2.6, 5.2]); seam([-5.4, 5.0], [-6.7, 3.4]); vent(-5.6, 3.55, 6, 0.4, 0.025, 0); for (const x of [3.55, 3.61, 3.67, 3.73, 3.79]) vent(-5.6, x, 1, 0.4, 0.025, 1);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) fill(CREAM, [-2.85 - i * 0.33, 5.0], [-3.05 - i * 0.33, 5.0], [-3.2 - i * 0.33, 5.0 + s * 0.13], [-3.0 - i * 0.33, 5.0 + s * 0.13]);
    rivets([0, 3.2], [-5, 3.15]); rivets([1, 5.05], [-4, 4.95], 0.5);
    // Rear spine: red bands.
    fill(RED, [-4.5, 2.85], [-5.3, 2.92], [-6.2, 2.12], [-9, 1.9], [-14, 1.45], [-18.6, 1.18], [-18.9, 0.95], [-14, 1.25], [-9, 1.72], [-5.4, 1.95]);
    seam([-4.5, 2.85], [-5.3, 2.92], [-6.2, 2.12], [-9, 1.9], [-14, 1.45], [-18.6, 1.18]); seam([-4.5, 2.85], [-5.4, 1.95], [-9, 1.72], [-14, 1.25], [-18.9, 0.95]);
    seam([-4.7, 0], [-4.7, 1.2]); seam([-6.2, 1.24], [-9.8, 1.16], [-12.4, 1.06]); seam([-9.8, 0], [-9.8, 1.16]); vent(-5.2, 1.28, 1, 0.7, 0.07, 1); vent(-6.0, 0.9, 1, 0.22, 0.05, 1); vent(-6.0, 1.0, 1, 0.22, 0.05, 1); vent(-6.6, 1.26, 1, 0.6, 0.05, 1); vent(-8.9, 1.18, 1, 0.6, 0.05, 1);
    loop([-12.45, 0.9], [-12.45, 1.28], [-15, 1.12], [-17.2, 1.0], [-17.4, 0.7], [-17.2, 0.6]); seam([-13.5, 0], [-13.5, 0.85]); vent(-13.5, -0.2, 1, 0.08, 0.65, 1); hatch(-15.5, -0.1, 1.75, 0.62); fill(LIGHT, [-15.5, -0.1], [-15.5, 0.52], [-15.8, 0.52], [-15.8, -0.1]);
    line(RED, 0.12, [-18.9, 1.0], [-17.95, 0.85], [-17.82, 0.7], [-17.82, 0]); seam([-17.7, 0], [-17.7, 0.8], [-18.7, 1.05]);
    fill('#d9d8d2', [-17.35, 1.5], [-17.55, 1.5], [-18.0, 1.86], [-17.8, 1.86]); fill('#d9d8d2', [-17.65, 1.5], [-17.75, 1.5], [-18.2, 1.86], [-18.1, 1.86]); hatch(-18.3, 1.6, 0.4, 0.12); seam([-16, 1.95], [-21.2, 1.95]); seam([-15, 1.35], [-21, 1.35]);
  });

  // From below.
  view([0, ROW.below - 2, SHEET, 280], [-K, 0, 0, K, FRONT * K, ROW.below], () => {
    fill('#8a8885', [26, -1], [26, 8], [-22, 8], [-22, -1]); // paler: little light reaches it
    wear(25, -21, 0, 6.6, 170);
    seam([20.3, 0.2], [20.3, 1.2], [20.0, 2.4]); seam([20.3, 0.95], [18.9, 0.55]); seam([18, 0], [18, 1.6]); seam([20.2, 1.0], [18, 1.45]); vent(18.15, 1.0, 1, 0.14, 0.12, 1); vent(18.15, 1.2, 1, 0.14, 0.12, 1);
    // Belly.
    line('rgba(22,22,21,0.8)', 0.05, [11.8, 0], [11.8, 2.3]); hatch(11.1, 0.18, 1.7, 1.85); fill('#939189', [11.05, 0.22], [9.45, 0.22], [9.45, 2.0], [11.05, 2.0]);
    line('#dcdad2', 0.06, [11.1, 2.05], [10.8, 2.3], [9.8, 2.35], [9.4, 2.3]); seam([9.3, 0], [9.3, 3.1]); line('#cfcdc6', 0.08, [8.0, 1.55], [8.45, 1.62], [8.45, 0]); seam([8.45, 1.85], [5.3, 1.85]);
    for (const x of [0.55, 0.82, 1.38, 1.62]) { line('#232322', 0.09, [8.1, x], [5.3, x]); } for (const x of [0, 1.0]) fill('#dedbd0', [5.75, x], [5.55, x], [5.55, x + 0.45], [5.75, x + 0.45]);
    cream([-7.4, 0], [-7.4, 1.5], [-7.25, 1.63], [1.9, 1.65], [3.6, 1.65], [4.35, 1.45], [4.9, 0.95], [5.1, 0.3], [5.1, 0]); ring(3.5, 0, 0.65);
    loop([1.8, -0.1], [1.8, 0.75], [0, 0.75], [0, -0.1]); for (const o of [0, 0.3]) line(CREAM, 0.08, [1.35 - o, 0], [0.75 - o, 0.5]); for (let i = 0; i < 5; i++) fill('#dedbd0', [0.68 - i * 0.14, 1.0], [0.58 - i * 0.14, 1.0], [0.58 - i * 0.14, 1.2], [0.68 - i * 0.14, 1.2]); vent(0.62, 1.32, 4, 0.05, 0.16, 0.09); dot(0.0, 1.4, 0.09, '#2b2b2a');
    seam([-0.15, 0], [-0.15, 1.6]); seam([2, 2.4], [0, 2.4], [-0.3, 2.0], [-0.5, 2.0]); seam([1.8, 2.8], [1.8, 4.4]); for (const z of [7.9, 3.2, -1.4]) vent(z, 1.95, 1, 0.4, 0.09, 1);
    seam([9.5, 3.1], [9.5, 2.4]); seam([11.5, 2.4], [8, 2.5], [2, 2.75]);
    // Nacelle and wing.
    seam([0, 4.35], [-3.6, 4.2], [-4.2, 3.6], [-4.4, 2.6]); seam([-4.6, 2.0], [-4.4, 4.4]); vent(-4.2, 2.9, 1, 0.24, 0.05, 1); vent(-4.2, 3.0, 1, 0.24, 0.05, 1); line('#e8e6de', 0.05, [-1.9, 5.05], [-4.5, 5.0]);
    seam([10, 4.05], [1, 4.02]); seam([7.6, 4.4], [7.2, 6.0]); seam([5.05, 4.05], [5.05, 6.2]); seam([3.7, 5.6], [-0.4, 5.6]); seam([3.7, 5.6], [3.7, 6.5]); seam([0, 6.4], [-0.9, 4.8]); ring(-0.35, 4.95, 0.18); hatch(1.7, 5.4, 0.3, 0.12);
    for (const x of [4.05, 6.05]) for (let i = 0; i < 4; i++) fill('#dedbd0', [4.92 - i * 0.18, x], [4.78 - i * 0.18, x], [4.78 - i * 0.18, x + 0.25], [4.92 - i * 0.18, x + 0.25]); for (let i = 0; i < 16; i++) fill('#2b2b2a', [4.9, 4.4 + i * 0.1], [4.35, 4.4 + i * 0.1], [4.35, 4.45 + i * 0.1], [4.9, 4.45 + i * 0.1]);
    cream([10.05, 4.4], [9.9, 4.2], [9.7, 4.35], [8.3, 5.95], [8.3, 6.15], [7.7, 6.15], [7.65, 6.05]); cream([7.5, 6.1], [5.1, 6.1], [5.1, 6.25], [7.5, 6.25], [7.5, 6.1]);
    // Under the tail.
    seam([-8.1, 0], [-8.1, 1.3], [-10.8, 1.3], [-10.8, 0]); for (let i = 0; i < 9; i++) fill('#a08a3c', [-8.2, i * 0.16], [-8.3, i * 0.16 - 0.08], [-8.3, i * 0.16], [-8.2, i * 0.16 + 0.08]); vent(-10.9, 1.5, 1, 0.2, 0.04, 1); vent(-10.9, 1.6, 1, 0.2, 0.04, 1); vent(-10.9, 1.7, 1, 0.2, 0.04, 1); seam([-11.1, 1.3], [-14.6, 1.25], [-14.8, 1.1], [-20, 1.0]); seam([-8, 1.9], [-15, 1.65], [-21, 1.5]); rivets([-11, 1.5], [-20, 1.3], 0.5);
  });

  // From the side.
  view([0, ROW.side - 2, SHEET, 544], [-K, 0, 0, -K, FRONT * K, ROW.side + HEIGHT * K], () => {
    // Dark band of the shield emitters, dark lower hull and boom.
    fill(DARK, [18.7, 0.2], [17.7, 1.95], [9.2, 3.4], [9.2, 2.8], [10.4, 0.3], [13, 0.2], [16, 0.0], [17.5, 0.1], [19.6, -0.05]);
    wear(25, -21, -5.9, 5.2, 260);
    seam([25.2, -1.62], [21.4, -1.68], [14, -1.7], [13.5, -2.0]); line('#d8d6cf', 0.07, [25.0, -1.75], [24, -1.9], [21.2, -2.75], [20.1, -2.85]); seam([25.1, -0.95], [23.6, -0.85], [20.7, 0.75], [18.3, 1.05]); seam([23.7, -0.35], [22, 0.6], [21.4, 0.65]);
    seam([22.8, -0.75], [21.9, -0.35], [21.5, -0.4], [21.4, -0.5], [21.9, -0.85], [22.5, -0.8], [22.8, -0.75]); fill('#a23a26', [24.15, -0.64], [24.0, -0.57], [24.0, -0.62], [24.15, -0.69]);
    seam([19.6, -0.08], [17.6, 0.45], [16.9, 0.55]); seam([19.6, -0.08], [20.4, -1.0], [20.5, -1.6]); seam([18.7, 0.2], [17.7, 1.95]); for (let i = 0; i < 5; i++) line('#242423', 0.035, [19 - i * 0.08, 0.32], [18.92 - i * 0.08, 0.48]); for (const y of [-0.62, -1.22]) seam([18.6, y], [18.45, y]); seam([18.55, -0.4], [18.55, -1.5]);
    ring(16.9, -0.95, 0.2); line('rgba(22,22,21,0.8)', 0.05, [16.0, 0.05], [16.35, -0.1], [16.45, -0.4], [16.45, -1.55]); loop([15.9, -0.45], [15.9, -1.3], [13.45, -1.3], [13.45, -0.45]); line('#cbc9c2', 0.05, [16, 0.03], [13, 0.2], [9, 0.45], [8, 0.55]); seam([20, -1.75], [19.8, -2.9]);
    seam([11.7, 2.9], [12.1, 1.6], [12.2, 0.3]); hatch(11.4, 2.25, 0.18, 0.14); vent(10.2, 2.18, 1, 0.3, 0.04, 1); seam([9.25, 3.2], [9.3, 2.5], [10.1, 0.9], [10.2, 0.4]); seam([9.15, 3.2], [9.2, 2.5], [10.0, 0.9], [10.1, 0.4]);
    vent(17.2, -2.58, 1, 0.5, 0.03, 1); vent(19.7, -2.4, 1, 0.12, 0.04, 1); vent(16.4, -2.8, 1, 0.08, 0.16, 1); rivets([19.4, -2.0], [14, -2.0], 0.5);
    // Belly.
    seam([13.9, -1.75], [11.4, -5.6]); line('rgba(22,22,21,0.6)', 0.04, [13.7, -1.75], [11.2, -5.6]); loop([11.6, -4.5], [9.35, -4.5], [9.25, -4.65], [9.25, -5.75], [11.2, -5.75]); vent(11.0, -4.34, 1, 0.9, 0.035, 1); vent(8.95, -4.34, 1, 1.0, 0.035, 1); seam([9.5, -2.5], [9.5, -3.9]); seam([13, -2.55], [6, -2.75]); line('#d3d1ca', 0.06, [7.4, -2.5], [4.0, -2.5]); loop([7.35, -2.65], [7.35, -5.3], [4.05, -5.3], [4.05, -2.65]); loop([1.4, -2.8], [1.4, -5.0], [-2.5, -5.0], [-2.5, -2.8]); vent(1.0, -2.55, 1, 0.8, 0.03, 1); seam([3, -2.4], [3, -5.8]);
    // Nacelle flank.
    seam([-1.4, 2.8], [-1.4, 0.2]); seam([-3.0, 2.9], [-3.0, -1.2]); seam([0.9, 2.6], [0.9, 0.2]); hatch(-1.7, 2.0, 0.5, 0.3); vent(-3.9, 1.0, 1, 0.55, 0.05, 1); for (const y of [0.6, 0.72, 0.84]) vent(-2.9, y, 1, 0.55, 0.05, 1); loop([-2.0, -0.85], [-2.0, -1.2], [-4.6, -1.2], [-4.6, -0.85]); for (const z of [1.45, 0.85]) dot(z, 3.2, 0.17, '#4a4948');
    // Tail boom.
    fill(RED, [-4.9, 3.6], [-5.6, 4.35], [-7, 4.62], [-10, 4.9], [-10, 4.8], [-6.6, 4.42], [-5.65, 3.6]); seam([-7.7, 3.4], [-8.1, 3.75], [-14, 4.55], [-15.8, 4.1], [-16.7, 3.45]); seam([-7.6, 2.4], [-7.6, 3.2]); seam([-9, 1.6], [-20, 3.35]); fill(LIGHT, [-9.4, 1.8], [-9.6, 2.9], [-10.0, 3.15], [-16.1, 3.75], [-16.4, 3.3], [-12, 2.0]); loop([-9.4, 1.8], [-9.6, 2.9], [-10.0, 3.15], [-16.1, 3.75], [-16.4, 3.3], [-12, 2.0]);
    for (let i = 0; i < 10; i++) vent(-10.1 - i * 0.6, 3.0 + i * 0.058, 1, 0.26, 0.045, 1); ring(-9.85, 2.7, 0.2); seam([-14.45, 3.5], [-14.6, 2.8]); seam([-14.9, 4.9], [-20, 4.95], [-21.2, 4.7]); seam([-16, 4.75], [-15.9, 4.2]); seam([-16.9, 4.7], [-17.0, 3.9], [-20.1, 4.05], [-20.55, 4.4], [-20.6, 4.75]); hatch(-19.3, 4.1, 0.12, 0.32); vent(-17.5, 3.9, 1, 1.0, 0.05, 1); seam([-19.5, 3.95], [-19.6, 3.75]); seam([-20.3, 3.4], [-21.2, 4.05]);
  });

  // An engine arm from the side: distance to the hub's axis upward on the sheet's column.
  fine = 0.022;
  view([0, ROW.arm - 2, SHEET, 358], [-KA, 0, 0, KA, ARM_Z * KA, ROW.arm], () => {
    fill(LIGHT, [8, 0], [8, 5], [-13, 5], [-13, 0]);
    // Sweeping dark band, darker flank edge.
    fill(DARK, [6.9, 1.1], [6.2, 2.2], [5.3, 2.8], [4.0, 3.05], [2.6, 3.0], [-10.2, 3.02], [-10.2, 2.72], [2.4, 2.8], [4.2, 2.85], [5.2, 2.6], [6.2, 1.8], [6.5, 1.1]);
    wear(7.8, -12, 0, 4.4, 150);
    line(RED, 0.16, [6.55, 1.25], [7.05, 1.4], [6.85, 2.6], [6.45, 4.25]); line(RED, 0.16, [3.35, 4.1], [2.7, 3.2]);
    seam([-9.95, 1.0], [-10.3, 3.0]); line(RED, 0.05, [-7.5, 1.72], [-11.6, 2.0]); fill(RED, [-11.6, 1.95], [-11.9, 1.95], [-11.9, 2.8], [-11.6, 2.8]);
    // Bright rail along the gap, with its lights and vents.
    seam([0.95, 0.45], [0.95, 1.0], [-0.1, 1.15], [-1.2, 1.6], [-7.0, 1.9], [-7.9, 1.6], [-11.2, 1.75], [-11.6, 1.4]); seam([-1.3, 0.85], [-2.4, 0.95], [-4.9, 0.95]);
    for (let i = 0; i < 5; i++) { hatch(0.7 - i * 0.36, 0.5, 0.29, 0.2); hatch(-2.9 - i * 0.36, 0.72, 0.29, 0.2); }
    for (const z of [-1.5, -2.25]) { ring(z, 1.08, 0.22); dot(z, 1.08, 0.12, '#dbd9d2'); } ring(-6.25, 1.78, 0.14); fill('#e9e7df', [-7.9, 0.95], [-8.3, 1.1], [-8.9, 1.1], [-8.5, 0.92]); fill('#2a2a29', [-1.75, 1.75], [-1.95, 1.75], [-1.95, 2.15], [-1.75, 2.15]);
    for (let i = 0; i < 4; i++) for (const o of [0, 0.09]) dot(-1.8 - o, 1.8 + i * 0.1, 0.022, '#cfcdc6'); for (let i = 0; i < 4; i++) line('#30302f', 0.03, [-6.75 - i * 0.09, 1.7], [-6.95 - i * 0.09, 1.86]);
    seam([-1.85, 2.2], [-1.85, 2.7]); seam([-5.0, 1.9], [-5.0, 3.4]); seam([2.4, 1.6], [2.4, 2.8]); seam([-0.9, 1.9], [-0.2, 1.75]); loop([2.95, 2.3], [2.3, 2.5], [1.75, 2.2], [2.2, 1.2]); for (const z of [1.5, -1.4, -2.3, -6.6, -9.4]) { hatch(z, 2.52, 0.13, 0.1); hatch(z - 0.2, 2.52, 0.13, 0.1); } seam([4.2, 3.1], [4.2, 3.35]);
    // Triangles near the tip.
    for (let i = 0; i < 6; i++) { const z = -7.0 - i * 0.36, u = i % 2; loop([z, u ? 2.78 : 3.0], [z - 0.32, u ? 2.78 : 3.0], [z - 0.16, u ? 3.0 : 2.78]); }
    rivets([1.5, 2.65], [-9.8, 2.6], 0.6); vent(-10.1, 2.05, 3, 0.03, 0.12, 0.05);
  });
  // The same from above (its far face): x around the arm's own axis.
  view([0, ROW.armTop - 2, SHEET, 198], [-KA, 0, 0, KA, ARM_Z * KA, ROW.armTop + 1.2 * KA], () => {
    wear(7.8, -12, -1.1, 1.1, 90);
    for (const s of [1, -1]) {
      fill(RED, [6.7, 0.5 * s], [6.75, 1.2 * s], [6.85, 1.2 * s], [6.85, 0.45 * s], [3.75, 0.5 * s], [3.0, 1.05 * s], [2.9, 0.95 * s], [3.6, 0.42 * s], [4.0, 0.42 * s], [4.6, 0.3 * s], [6.7, 0.3 * s]);
      seam([2.8, 0.45 * s], [-6.5, 0.5 * s], [-6.7, 0.75 * s], [-9.8, 0.8 * s]); seam([-5.9, 0.95 * s], [-6.4, 0.72 * s]);
      for (const z of [0.55, -4.95]) seam([z, 0.24 * s], [z, 0.38 * s]);
      hatch(-8.3, 0.4 * s, 0.22, 0.08); hatch(-10.6, 0.25 * s, 0.15, 0.06);
    }
    cream([1.65, -0.12], [1.45, -0.25], [1.25, -0.25], [1.25, 0.25], [1.45, 0.25], [1.65, 0.12], [1.65, -0.12]); cream([0.8, -0.28], [-5.6, -0.28], [-5.6, 0.28], [0.8, 0.28], [0.8, -0.28]); cream([-5.75, -0.25], [-5.95, -0.25], [-6.15, -0.1], [-6.15, 0.1], [-5.95, 0.25], [-5.75, 0.25], [-5.75, -0.25]);
    hatch(-6.6, -0.75, 1.6, 1.5); for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) { const z = -6.85 - i * 0.145, x = -0.4 + k * 0.16; loop([z, x], [z - 0.1, x + 0.05], [z, x + 0.1]); }
    cream([-9.3, -0.45], [-10.0, -0.45], [-10.4, -0.22], [-10.4, 0.22], [-10.0, 0.45], [-9.3, 0.45], [-9.3, -0.45]); fill(RED, [-11.0, -1.2], [-11.15, -1.2], [-11.15, 1.2], [-11.0, 1.2]);
  });

  // A tail fin.
  view([0, ROW.fin - 2, 700, 380], [-KF, 0, 0, KF, -FIN.z * -KF, ROW.fin - FIN.x * KF], () => {});
  view([0, ROW.fin - 2, 700, 380], [-KF, 0, 0, KF, FIN.z * KF, ROW.fin - FIN.x * KF], () => {
    wear(-16.3, -25.4, 2, 7.2, 50);
    fill('#b9b7b0', [-16.4, 1.9], [-17.05, 1.9], [-21.7, 6.75], [-21.7, 7.2], [-21, 7.2]); fill(DARK, [-17.1, 2.1], [-18.2, 2.1], [-20.2, 4.4], [-22.1, 6.6], [-21.8, 6.75]);
    line('#1a1a19', 0.035, [-17.05, 1.9], [-21.7, 6.75]); for (const x of [2.45, 5.0]) seam([-16.5, x], [-17.1 - (x - 2.4), x + 0.05]); seam([-18.2, 2.1], [-20.2, 4.4], [-22.1, 6.6]); loop([-17.0, 2.45], [-19.3, 2.45], [-22.0, 5.6], [-22.4, 6.5]);
    // Rudder: red trailing edge.
    fill(RED, [-19.6, 2.32], [-21.2, 2.32], [-21.65, 2.6], [-24.4, 6.3], [-24.2, 6.55], [-23.95, 6.55], [-21.3, 2.75], [-21.1, 2.45], [-19.7, 2.45]);
    line('#1a1a19', 0.05, [-19.7, 2.4], [-22.6, 6.5]); seam([-22.6, 6.55], [-24.2, 6.55]); for (const [z, x] of [[-20.4, 3.2], [-21.0, 4.1], [-21.7, 5.1], [-22.4, 6.05]]) seam([z + 0.9, x + 0.5], [z - 0.35, x - 0.2]);
    // Plain stripes where the maker's name stands on the real ship.
    for (let i = 0; i < 3; i++) fill(CREAM, [-21.2 - i * 0.42, 3.55 + i * 0.55], [-21.55 - i * 0.42, 3.4 + i * 0.55], [-21.85 - i * 0.42, 3.8 + i * 0.55], [-21.5 - i * 0.42, 3.95 + i * 0.55]);
    vent(-17.4, 2.2, 1, 0.5, 0.05, 1); vent(-17.6, 2.3, 1, 0.5, 0.05, 1); rivets([-19, 2.25], [-21, 2.25], 0.2);
  });

  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.mimeType = 'image/jpeg';
  return t;
}

// MARK: - The ship

export function buildRedeemer(THREE) {
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const paint = { map: hullSheet(THREE), metalness: 0.25, roughness: 0.5 };
  const M = {
    hull: mat('Hull', 0xa6a39f, paint),
    arm: mat('Arm', 0xa6a39f, paint),
    fin: mat('Fin', 0xa6a39f, paint),
    plain: mat('Plain', 0x353433),
    grey: mat('Grey', 0x232222),
    pale: mat('Pale', 0x666461, { metalness: 0.5, roughness: 0.42 }),
    dark: mat('Dark', 0x191919, { metalness: 0.4 }),
    black: mat('Black', 0x0a0a0a, { metalness: 0.3, roughness: 0.75 }),
    steel: mat('Steel', 0x8b8a88, { metalness: 0.85, roughness: 0.33 }),
    casing: mat('Casing', 0x4a4846, { metalness: 0.35, roughness: 0.5 }),
    red: mat('Red', 0x7a211a),
    cream: mat('Cream', 0xa39b80),
    rubber: mat('Rubber', 0x101010, { metalness: 0, roughness: 0.9 }),
    seat: mat('Seat', 0x23272a, { metalness: 0.05, roughness: 0.8 }),
    room: mat('Interior', 0x4a4f50, { metalness: 0.2, roughness: 0.6 }),
    glass: mat('Glass', 0x1b2b35, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.32 }),
    screen: mat('Screen', 0x39a7c4, { emissive: 0x1f8fb0, emissiveIntensity: 1 }),
    lamp: mat('Lamp', 0xf4f8ff, { emissive: 0xdfeaff, emissiveIntensity: 1.4 }),
    amber: mat('IntakeGlow', 0xff8a4a, { emissive: 0xff5a1c, emissiveIntensity: 0.9 }),
    glow: mat('EngineGlow', 0x7fcaff, { emissive: 0x2a98ff, emissiveIntensity: 1.7 }),
  };
  const root = new THREE.Group();
  root.name = 'AegisRedeemer';
  const { soup, shell, skin, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);

  /** Builds the port side, then the same mirrored to starboard. */
  const both = (build, parent = root) => { for (const s of [1, -1]) { const g = new THREE.Group(); g.scale.x = s; parent.add(g); build(g, s); } };
  const table = (rows) => { const n = rows[0].length - 1; const c = Array.from({ length: n }, (_, k) => curve(rows.map((r) => [r[0], r[k + 1]]))); return (z) => c.map((f) => f(z)); };
  /** Closed ring at z from corners [x, y, r]: always the same number of points, so hollows can open and close. */
  const ring = (z, corners, cuts = 0) => {
    const n = corners.length, out = [];
    corners.forEach((p, i) => {
      const a = corners[(i + n - 1) % n], b = corners[(i + 1) % n];
      const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), r = Math.min(p[2] ?? 0.07, da * 0.4, db * 0.4);
      const s = da > 1e-6 ? [p[0] + ((a[0] - p[0]) * r) / da, p[1] + ((a[1] - p[1]) * r) / da] : [p[0], p[1]];
      const e = db > 1e-6 ? [p[0] + ((b[0] - p[0]) * r) / db, p[1] + ((b[1] - p[1]) * r) / db] : [p[0], p[1]];
      out.push([s[0], s[1], z], [(s[0] + e[0] + 2 * p[0]) / 4, (s[1] + e[1] + 2 * p[1]) / 4, z], [e[0], e[1], z]);
      for (let k = 1; k <= cuts; k++) out.push([e[0] + ((b[0] - e[0]) * k) / (cuts + 1), e[1] + ((b[1] - e[1]) * k) / (cuts + 1), z]);
    });
    return out;
  };
  const mirror = (half) => [...half, ...half.map((p) => [-p[0], ...p.slice(1)]).reverse()];

  const V3 = (a) => new THREE.Vector3(...a);
  /** Flat polygon in space, raised by h along its normal, turned toward `out`. Concave outlines are fine. */
  const plane = (pts, out) => {
    const o = V3(pts[0]), n = new THREE.Vector3();
    pts.forEach((p, i) => { const a = V3(p).sub(o), b = V3(pts[(i + 1) % pts.length]).sub(o); n.add(a.cross(b)); });
    n.normalize();
    if (n.dot(V3(out)) < 0) n.negate();
    const u = V3(pts[1]).sub(o).normalize(), v = new THREE.Vector3().crossVectors(n, u);
    const flat = pts.map((p) => { const d = V3(p).sub(o); return [d.dot(u), d.dot(v)]; });
    if (flat.reduce((s, [x, y], i) => { const [a, b] = flat[(i + 1) % flat.length]; return s + x * b - a * y; }, 0) < 0) flat.reverse();
    return { flat, at: ([a, b], h) => o.clone().addScaledVector(u, a).addScaledVector(v, b).addScaledVector(n, h).toArray() };
  };
  const shrink = (flat, d) => flat.map((p, i) => {
    const n = flat.length, a = flat[(i + n - 1) % n], b = flat[(i + 1) % n];
    const e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const m = [-e1[1] / l1 - e2[1] / l2, e1[0] / l1 + e2[0] / l2], k = d / Math.max(0.35, (m[0] * m[0] + m[1] * m[1]) / 2);
    return [p[0] + m[0] * k, p[1] + m[1] * k];
  });
  const tile = (pts, out, h, material, parent = root, { bevel = 0, deep = 0.03 } = {}) => {
    const { flat, at } = plane(pts, out), tris = [], n = flat.length;
    const inner = bevel ? shrink(flat, bevel) : flat, rows = bevel ? [[flat, -deep], [flat, h - bevel * 0.6], [inner, h]] : [[flat, -deep], [flat, h]];
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, [A, a] = rows[r], [B, b] = rows[r + 1]; tris.push([at(A[i], a), at(A[j], a), at(B[j], b)], [at(A[i], a), at(B[j], b), at(B[i], b)]); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(inner.map((p) => new THREE.Vector2(...p)), [])) {
      const t = [inner[a], inner[b], inner[c]]; if ((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) < 0) t.reverse();
      tris.push(t.map((p) => at(p, h)));
    }
    return soup(tris, material, undefined, parent, 25);
  };
  /** Raised frame along the inside of a flat polygon. */
  const frame = (pts, out, w, h, material, parent = root) => {
    const { flat, at } = plane(pts, out), tris = [], n = flat.length, inner = shrink(flat, w);
    const rows = [[flat, -0.03], [flat, h], [inner, h], [inner, -0.03]];
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, [A, a] = rows[r], [B, b] = rows[r + 1]; tris.push([at(A[i], a), at(A[j], a), at(B[j], b)], [at(A[i], a), at(B[j], b), at(B[i], b)]); }
    return soup(tris, material, undefined, parent, 25);
  };
  /** Turned part along any direction: [[radius, height]…] from `at` toward `dir`. */
  const turned = (profile, at, dir, material, parent = root, segments = 24) => {
    // The kit expects heights going up; hanging parts are listed from their base down.
    const m = lathe(profile.at(-1)[1] < profile[0][1] ? [...profile].reverse() : profile, ...at, material, 'y', { parent, segments });
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V3(dir).normalize());
    return m;
  };
  /** Upright capsule outline (hx wide, hy high, halves) at z. */
  const capsule = (cx, cy, hx, hy, z, n = 9) => {
    const out = [];
    for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI + (s > 0 ? 0 : Math.PI); out.push([cx + Math.cos(a) * hx, cy + s * (hy - hx) + Math.sin(a) * hx, z]); }
    return out;
  };

  // MARK: Fuselage: one skin from the nose to the tail, hollow at the cockpit and in the tail's rear box.
  // z | floor of the hollow x, y | edge x, y | shoulder x, y | widest x, y | side x, y | low x, y | bottom half width, y
  const ROWS = [
    [25.45, 0.05, -1.05, 0.12, -1.05, 0.26, -1.12, 0.32, -1.25, 0.32, -1.5, 0.22, -1.62, 0.1, -1.65],
    [24.95, 0.12, -0.9, 0.28, -0.9, 0.46, -1.0, 0.6, -1.15, 0.62, -1.6, 0.5, -1.76, 0.25, -1.8],
    [24.3, 0.15, -0.5, 0.36, -0.5, 0.66, -0.78, 0.85, -1.05, 0.9, -1.64, 0.72, -1.9, 0.35, -1.98],
    [24.25, 0.28, -1.2, 0.38, -0.47, 0.7, -0.72, 0.88, -1.03, 0.93, -1.64, 0.75, -1.93, 0.36, -2.0],
    [23.8, 0.42, -1.3, 0.52, -0.4, 0.85, -0.6, 1.02, -0.98, 1.07, -1.64, 0.85, -2.05, 0.42, -2.12],
    [22.9, 0.7, -1.4, 0.8, -0.38, 1.15, -0.42, 1.38, -0.88, 1.42, -1.62, 1.1, -2.28, 0.55, -2.42],
    [22, 0.9, -1.4, 1.0, -0.08, 1.38, -0.02, 1.76, -0.72, 1.8, -1.6, 1.35, -2.52, 0.65, -2.78],
    [21.6, 0.92, -1.4, 1.02, 0.1, 1.45, 0.22, 1.93, -0.62, 1.97, -1.6, 1.48, -2.58, 0.7, -2.86],
    [21.55, 0.35, 0.9, 0.78, 0.86, 1.46, 0.25, 1.95, -0.6, 1.99, -1.6, 1.5, -2.58, 0.7, -2.87],
    [20.5, 0.3, 1.15, 0.72, 1.1, 1.6, 0.6, 2.28, -0.35, 2.32, -1.6, 1.72, -2.65, 0.8, -2.95],
    [19.5, 0.3, 1.32, 0.68, 1.3, 1.72, 0.88, 2.55, -0.18, 2.6, -1.6, 1.95, -2.75, 0.9, -3.05],
    [18, 0.3, 1.75, 0.95, 1.72, 1.92, 1.2, 2.88, 0.0, 2.95, -1.6, 2.2, -2.9, 1.2, -3.28],
    [16, 0.3, 2.15, 1.0, 2.12, 2.05, 1.65, 3.0, 0.1, 3.08, -1.6, 2.5, -3.0, 1.4, -3.34],
    [14, 0.3, 2.45, 1.02, 2.42, 2.12, 1.98, 3.05, 0.25, 3.15, -1.6, 2.6, -3.0, 1.4, -3.34],
    [12.32, 0.3, 2.72, 1.04, 2.69, 2.16, 2.24, 3.07, 0.33, 3.2, -1.6, 2.7, -2.9, 1.4, -3.2],
    [12.22, 0.3, 2.86, 1.06, 2.83, 2.2, 2.34, 3.07, 0.34, 3.2, -1.6, 2.7, -2.9, 1.4, -3.2],
    [10, 0.3, 3.05, 1.08, 3.02, 2.25, 2.58, 3.1, 0.45, 3.25, -1.5, 2.7, -2.6, 1.4, -2.8],
    [8, 0.3, 3.22, 1.2, 3.2, 2.4, 2.72, 3.15, 0.55, 3.25, -1.4, 2.6, -1.9, 1.4, -2.0],
    [5, 0.3, 3.3, 1.6, 3.27, 2.65, 2.78, 3.2, 0.8, 3.2, -1.2, 2.5, -1.4, 1.4, -1.42],
    [1, 0.3, 3.4, 1.95, 3.36, 2.82, 2.86, 3.3, 1.1, 3.2, -1.0, 2.5, -1.4, 1.4, -1.42],
    [-3.55, 0.3, 3.55, 2.1, 3.5, 2.9, 3.0, 3.25, 1.4, 3.1, -0.7, 2.5, -1.4, 1.4, -1.42],
    [-3.72, 0.4, 4.2, 1.7, 4.15, 2.92, 3.15, 3.22, 1.5, 3.1, -0.7, 2.5, -1.4, 1.4, -1.42],
    [-4.6, 0.4, 4.78, 1.38, 4.72, 2.85, 3.75, 2.98, 2.7, 3.0, -0.6, 2.4, -1.4, 1.4, -1.45],
    [-6.2, 0.4, 4.9, 1.3, 4.85, 2.4, 4.2, 2.75, 3.1, 2.8, 0.4, 2.2, -1.4, 1.35, -1.6],
    [-7.5, 0.4, 4.98, 1.25, 4.93, 2.12, 4.42, 2.45, 3.35, 2.5, 1.4, 2.05, -1.2, 1.3, -1.72],
    [-8.2, 0.4, 5.02, 1.23, 4.97, 2.06, 4.48, 2.38, 3.42, 2.42, 1.7, 1.98, -0.7, 1.3, -1.1],
    [-9.5, 0.4, 5.08, 1.2, 5.03, 1.98, 4.55, 2.28, 3.5, 2.28, 2.0, 1.9, 0.6, 1.25, 0.25],
    [-11, 0.4, 5.14, 1.15, 5.09, 1.9, 4.62, 2.2, 3.55, 2.16, 2.3, 1.8, 1.65, 1.2, 1.5],
    [-12.5, 0.4, 5.2, 1.1, 5.15, 1.82, 4.72, 2.1, 3.65, 2.05, 2.55, 1.7, 2.05, 1.1, 1.92],
    [-15, 0.4, 5.27, 1.05, 5.23, 1.76, 4.86, 1.97, 3.9, 1.93, 3.0, 1.6, 2.55, 1.05, 2.42],
    [-16.5, 0.4, 5.28, 1.02, 5.25, 1.95, 5.02, 2.1, 4.2, 1.88, 3.35, 1.58, 2.86, 1.05, 2.72],
    [-18.25, 0.45, 5.24, 0.85, 5.23, 2.08, 5.08, 2.2, 4.3, 1.88, 3.55, 1.58, 3.12, 1.05, 3.02],
    [-18.3, 0.5, 4.75, 0.82, 5.22, 2.08, 5.08, 2.2, 4.3, 1.88, 3.55, 1.58, 3.13, 1.05, 3.03],
    [-20, 0.78, 4.55, 1.1, 5.17, 2.15, 5.08, 2.22, 4.4, 1.9, 3.78, 1.58, 3.42, 1.05, 3.35],
    [-21.0, 0.98, 4.45, 1.28, 5.12, 2.15, 5.05, 2.18, 4.6, 1.92, 4.15, 1.6, 3.98, 1.05, 3.9],
    [-21.02, 0.6, 5.08, 1.28, 5.1, 2.15, 5.04, 2.18, 4.6, 1.92, 4.16, 1.6, 3.99, 1.05, 3.92],
    [-21.3, 0.6, 5.0, 1.28, 5.02, 2.08, 4.98, 2.12, 4.6, 1.88, 4.3, 1.6, 4.15, 1.05, 4.08],
  ];
  const body = table(ROWS);
  const sections = (rows, step) => { const z = rows.map((r) => r[0]), out = []; z.forEach((a, i) => { out.push(a); const b = z[i + 1]; if (b === undefined) return; const n = Math.ceil((a - b) / step); for (let k = 1; k < n; k++) out.push(a + ((b - a) * k) / n); }); return out; };
  skin(sections(ROWS, 1.8).map((z) => {
    const b = body(z), half = []; for (let k = 0; k < 14; k += 2) half.push([b[k], b[k + 1], k === 0 ? 0.02 : k === 2 ? 0.05 : k === 6 || k === 8 ? 0.22 : 0.18]);
    return ring(z, mirror(half));
  }), M.hull, { crease: 34 });
  /** Height of the hull's top at (x, z), from its own sections. */
  const topAt = (x, z) => { const b = body(z), X = Math.abs(x); return curve([[0, b[1]], [b[2], b[3]], [b[4], b[5]], [b[6], b[7]]])(X); };
  const sideAt = (y, z) => { const b = body(z); return curve([[b[3], b[2]], [b[5], b[4]], [b[7], b[6]], [b[9], b[8]], [b[11], b[10]], [b[13], b[12]]])(y); };
  /** Strip laid on the hull's top through [x, z] points: a raised band w wide. */
  const strip = (pts, w, h, material, parent = root) => { for (let i = 0; i + 1 < pts.length; i++) { const [x, z] = pts[i], [u, v] = pts[i + 1]; bar([x, topAt(x, z) + h / 2, z], [u, topAt(u, v) + h / 2, v], w, h, material, { parent, bevel: 0.01 }); } };

  // MARK: Cockpit and canopy.
  // Panes between the sill and the roof line; z | sill x, y | roof x, y
  const GLASS = table([[24.28, 0.34, -0.46, 0.1, -0.42], [23.85, 0.5, -0.38, 0.24, -0.1], [22.9, 0.8, -0.36, 0.36, 0.36], [22, 1.0, -0.06, 0.42, 0.75], [21.58, 1.02, 0.12, 0.45, 0.88]]);
  const paneRing = [24.28, 23.85, 23.4, 22.9, 22.45, 22, 21.58];
  both((g) => {
    for (let i = 0; i + 1 < paneRing.length; i++) {
      const [a, b] = [paneRing[i], paneRing[i + 1]], A = GLASS(a), B = GLASS(b), mid = (P, z) => [(P[0] + P[2]) / 2 + 0.07, (P[1] + P[3]) / 2 + 0.05, z];
      const q = [[A[0], A[1], a], mid(A, a), [A[2], A[3], a]], r = [[B[0], B[1], b], mid(B, b), [B[2], B[3], b]], tris = [];
      for (let k = 0; k < 2; k++) tris.push([q[k], q[k + 1], r[k + 1]], [q[k], r[k + 1], r[k]]);
      for (const t of tris) { const n = V3(t[1]).sub(V3(t[0])).cross(V3(t[2]).sub(V3(t[0]))); if (n.x + n.y < 0) t.reverse(); }
      soup(tris, M.glass, undefined, g, 60);
      bar([A[0] + 0.03, A[1] + 0.03, a], [B[0] + 0.03, B[1] + 0.03, b], 0.1, 0.08, M.plain, { parent: g }); bar([A[2], A[3] + 0.02, a], [B[2], B[3] + 0.02, b], 0.08, 0.07, M.plain, { parent: g });
    }
    for (const z of [23.4, 22.0]) { const a = GLASS(z), b = GLASS(z - 0.35); bar([a[0], a[1], z], [b[2], b[3], z - 0.35], 0.06, 0.07, M.plain, { parent: g }); }
    { const a = GLASS(21.58); bar([a[0], a[1], 21.58], [a[2], a[3], 21.58], 0.14, 0.1, M.plain, { parent: g }); }
    // Seats, consoles.
    box(0.44, 0.12, 0.5, 0.42, -0.98, 22.15, M.seat, { parent: g }); box(0.44, 0.85, 0.14, 0.42, -0.55, 21.85, M.seat, { parent: g, turn: [-0.15, 0, 0] }); box(0.24, 0.2, 0.12, 0.42, -0.03, 21.78, M.seat, { parent: g });
    box(0.12, 0.3, 1.2, 0.76, -0.95, 22.5, M.dark, { parent: g }); box(0.3, 0.2, 0.02, 0.33, -0.5, 23.02, M.screen, { parent: g, turn: [-0.4, 0.2, 0] });
    // Little fins and the cheek hollow beside the canopy.
    const cheek = (q, d) => q.map(([z, y]) => [sideAt(y, z) + d, y, z]), hole = [[22.55, -0.68], [21.95, -0.32], [21.62, -0.3], [21.45, -0.45], [21.95, -0.84]];
    tile(cheek(hole, 0.0), [1, 0.5, 0.2], 0.03, M.dark, g, { deep: 0.12 }); frame(cheek([[22.72, -0.7], [21.98, -0.24], [21.55, -0.22], [21.32, -0.45], [21.93, -0.92]], 0.0), [1, 0.5, 0.2], 0.08, 0.07, M.plain, g);
    slab([[21.65, 0.95], [21.45, 1.2], [21.3, 1.2], [21.2, 0.95]], 0.55, 0.6, M.pale, { parent: g });
  });
  box(0.7, 0.35, 0.4, 0, -0.75, 23.25, M.dark); box(0.3, 0.16, 0.02, 0, -0.5, 23.03, M.screen, { turn: [-0.4, 0, 0] }); box(1.3, 0.06, 2.5, 0, -1.38, 22.85, M.dark); box(1.5, 1.4, 0.05, 0, -0.55, 21.62, M.room);
  for (const [a, b] of [[24.28, 23.85], [23.85, 23.4], [23.4, 22.95]]) { const A = GLASS(a), B = GLASS(b); soup([[[-A[2], A[3], a], [A[2], A[3], a], [B[2], B[3], b]], [[-A[2], A[3], a], [B[2], B[3], b], [-B[2], B[3], b]]], M.glass); }
  shell([[-0.36, 24.55], [0.36, 24.55], [0.3, 24.1], [0.1, 23.75], [-0.1, 23.75], [-0.3, 24.1]], (x, z) => (z > 24.3 ? topAt(x, z) + 0.04 : -0.44 + (24.3 - z) * 0.3), () => -0.9, M.grey, { cell: 0.4, round: 0.03 });
  // Roof of the canopy: dark hood, then the pale wedge behind.
  shell([[-0.2, 23.1], [0.2, 23.1], [0.42, 22.4], [0.46, 21.55], [-0.46, 21.55], [-0.42, 22.4]], (x, z) => GLASS(z)[3] + 0.1 - Math.abs(x) * 0.12, (x, z) => GLASS(z)[3] - 0.02, M.grey, { cell: 0.4, round: 0.03 });
  shell([[-0.7, 21.6], [0.7, 21.6], [0.62, 21.0], [0.2, 20.35], [-0.2, 20.35], [-0.62, 21.0]], (x, z) => topAt(x, z) + 0.08, (x, z) => topAt(x, z) - 0.1, M.plain, { cell: 0.4, round: 0.04 });
  shell([[-0.32, 21.55], [0.32, 21.55], [0.18, 20.75], [-0.18, 20.75]], (x, z) => topAt(x, z) + 0.13, (x, z) => topAt(x, z), M.pale, { cell: 0.4, round: 0.03 });
  // Long tapered fairing, lamp bar, step of the upper hull with its row of lights.
  shell([[-0.38, 19.35], [0.38, 19.35], [0.5, 17.95], [0.36, 16.5], [-0.36, 16.5], [-0.5, 17.95]], (x, z) => topAt(x, z) + 0.05 + 0.1 * clamp((19.4 - z) / 1.4) - Math.abs(x) * 0.1, (x, z) => topAt(x, z) - 0.05, M.hull, { cell: 0.4, round: 0.04 });
  box(0.62, 0.05, 0.1, 0, topAt(0, 16.5) + 0.1, 16.45, M.lamp); box(0.7, 0.06, 0.06, 0, topAt(0, 18) + 0.16, 18.0, M.pale);
  shell([[-0.75, 13.35], [0.75, 13.35], [0.82, 12.6], [0.82, 10.75], [0.7, 10.62], [-0.7, 10.62], [-0.82, 10.75], [-0.82, 12.6]], (x, z) => topAt(x, z) + (z > 12.2 ? 0.12 : 0.07), (x, z) => topAt(x, z) - 0.05, M.hull, { cell: 0.3, round: 0.03 });
  for (let i = 0; i < 9; i++) box(1.15, 0.05, 0.04, 0, topAt(0, 12.98 - i * 0.075) + 0.13, 12.98 - i * 0.075, M.dark, { turn: [0.4, 0, 0] });
  shell([[-0.55, 12.15], [0.55, 12.15], [0.55, 10.9], [-0.55, 10.9]], (x, z) => topAt(x, z) + 0.1, (x, z) => topAt(x, z), M.plain, { cell: 0.6, round: 0.02 });
  for (let i = 0; i < 8; i++) box(0.07, 0.09, 0.03, -0.46 + i * 0.131, 2.86, 12.36, M.lamp);
  bar([-0.62, 2.78, 12.35], [0.62, 2.78, 12.35], 0.05, 0.05, M.pale); bar([-0.62, 2.94, 12.33], [0.62, 2.94, 12.33], 0.06, 0.05, M.pale);
  shell([[-0.9, 9.85], [0.9, 9.85], [0.66, 9.6], [0.66, 9.42], [-0.66, 9.42], [-0.66, 9.6]], (x, z) => topAt(x, z) + 0.05, (x, z) => topAt(x, z) - 0.02, M.dark, { cell: 0.5, round: 0.02 });
  both((g) => {
    bar([0.68, 2.8, 12.35], [1.1, 2.72, 12.35], 0.04, 0.05, M.pale, { parent: g }); bar([1.1, 2.72, 12.35], [2.15, 2.24, 12.35], 0.04, 0.05, M.pale, { parent: g });
    slab([[11.0, 2.7], [10.7, 3.2], [10.4, 3.2], [10.42, 2.65]], 1.55, 1.61, M.plain, { parent: g });
    // Band where the grey and the dark plating meet.
    strip([[1.08, 9.72], [2.2, 9.72], [3.0, 10.35]], 0.09, 0.05, M.dark, g);
    strip([[1.0, 18.05], [1.86, 18.5]], 0.06, 0.04, M.dark, g);
    for (const [z, x] of [[16.8, 0.98], [16.1, 1.0], [14.9, 1.0], [14.0, 1.02]]) box(0.2, 0.06, 0.11, x, topAt(x, z) + 0.01, z, M.pale, { parent: g });

    // MARK: Shield emitters, two domes a side.
    for (const [z, y] of [[16.4, 1.08], [13.62, 1.42]]) {
      const at = [2.42, y, z], n = [0.83, 0.54, 0.06];
      turned([[0.85, -0.55], [1.12, -0.25], [1.14, -0.02], [1.08, 0.08], [0.98, 0.1], [0.95, 0.02]], at, n, M.hull, g, 26);
      turned([[0.96, 0.0], [0.95, 0.16], [0.86, 0.28], [0.72, 0.32], [0.7, 0.27], [0.62, 0.27], [0.6, 0.35], [0.47, 0.4], [0.45, 0.35], [0.4, 0.35], [0.37, 0.41], [0, 0.43]], at, n, M.grey, g, 28);
      turned([[0.88, 0.262], [0.9, 0.262], [0.875, 0.3], [0.845, 0.3], [0.85, 0.27]], at, n, M.pale, g, 28);
      const N = V3(n).normalize(), U = new THREE.Vector3(0, 0, 1).addScaledVector(N, -N.z).normalize(), W = new THREE.Vector3().crossVectors(N, U);
      for (const a of [0.55, 2.6]) { const p = V3(at).addScaledVector(U, Math.cos(a) * 1.13).addScaledVector(W, Math.sin(a) * 1.13).addScaledVector(N, 0.0); const m = box(0.24, 0.16, 0.2, 0, 0, 0, M.pale, { parent: g }); m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), N); }
      const lamp = V3(at).addScaledVector(N, 0.45); const m = box(0.05, 0.02, 0.2, 0, 0, 0, M.cream, { parent: g }); m.position.copy(lamp); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), N);
    }
  });

  // MARK: Manoeuvring thrusters, lamps on the flanks.
  const jet = (at, n, r, g, lit = true) => {
    turned([[r * 1.5, -0.2], [r * 1.42, 0.0], [r * 1.18, 0.06], [r * 1.05, 0.05]], at, n, M.hull, g, 16); turned([[r * 1.06, 0], [r * 1.0, 0.1], [r * 0.8, 0.13], [r * 0.7, 0.06], [r * 0.55, 0.06], [r * 0.5, 0.12], [r * 0.36, 0.12], [r * 0.3, 0.05]], at, n, M.steel, g, 16);
    turned([[r * 0.7, 0.062], [r * 0.55, 0.064]], at, n, lit ? M.screen : M.dark, g, 24); turned([[r * 0.31, 0.06], [0, 0.07]], at, n, lit ? M.screen : M.black, g, 16);
  };
  both((g) => {
    jet([2.18, 0.0, 20.35], [0.85, 0.5, 0.18], 0.3, g); jet([1.55, -2.42, 20.95], [0.62, -0.76, 0.12], 0.3, g); jet([1.2, -1.3, 23.2], [0.93, 0.05, 0.35], 0.24, g, false);
    jet([4.92, 1.95, -4.6], [0.72, 0.69, 0], 0.27, g); jet([4.85, -0.85, -3.4], [0.62, -0.78, 0], 0.32, g);
    // Square lamp in its recess on the cheek.
    box(0.1, 0.34, 0.62, 2.14, -1.3, 21.1, M.dark, { parent: g, turn: [0, 0.44, 0] }); box(0.1, 0.24, 0.3, 2.19, -1.3, 20.97, M.screen, { parent: g, turn: [0, 0.44, 0] });
    // Hinges and long flank panel.
    for (const y of [-0.6, -1.32]) box(0.08, 0.09, 0.44, sideAt(y, 16.35) + 0.02, y, 16.35, M.pale, { parent: g });
    slab([[16.0, 0.02], [16.32, -0.1], [16.42, -0.35], [16.42, -1.52], [16.32, -1.52], [16.32, -0.38], [16.22, -0.2], [15.95, -0.06]], 2.98, 3.13, M.dark, { parent: g, bevel: 0.02 });
    tile([[3.1, -0.45, 15.85], [3.1, -1.28, 15.85], [3.17, -1.28, 13.5], [3.17, -0.45, 13.5]], [1, 0, 0], 0.03, M.hull, g, { bevel: 0.02 });
    // Bright blade under the nose.
    for (const [a, b] of [[24.6, 23.2], [23.2, 21.8], [21.8, 20.2]]) { const A = body(a), B = body(b); bar([A[10], A[11] - 0.02, a], [B[10], B[11] - 0.02, b], 0.09, 0.05, M.pale, { parent: g }); }
  });
  // Nose tip: sensor slot, chin window.
  box(0.13, 0.42, 0.06, 0, -1.33, 25.46, M.grey); box(0.06, 0.26, 0.05, 0, -1.33, 25.49, M.dark);
  for (const s of [1, -1]) box(0.05, 0.02, 0.24, 0.2 * s, -0.55, 24.38, M.dark, { turn: [0.55, 0, 0] });
  tile([[0.12, -1.86, 24.75], [0.32, -2.2, 23.65], [-0.32, -2.2, 23.65], [-0.12, -1.86, 24.75]], [0, -1, 0.3], 0.015, M.screen, root, { deep: 0.1 });
  frame([[0.17, -1.83, 24.9], [0.42, -2.24, 23.55], [-0.42, -2.24, 23.55], [-0.17, -1.83, 24.9]], [0, -1, 0.3], 0.07, 0.05, M.plain);
  shell([[-0.55, 20.3], [0.55, 20.3], [0.62, 19.2], [0.42, 18.7], [-0.42, 18.7], [-0.62, 19.2]], (x, z) => body(z)[13] + 0.05, (x, z) => body(z)[13] - 0.06, M.plain, { cell: 0.5, round: 0.03 }); box(0.7, 0.1, 0.4, 0, body(18.9)[13] - 0.08, 18.95, M.pale);

  // MARK: Wing stubs, swept, with the big intake on the leading face.
  const WING = [[2.6, 13.6], [3.42, 12.9], [3.9, 11.85], [6.0, 9.5], [6.38, 8.95], [6.55, 8.35], [6.55, 0.2], [6.35, -0.35], [5.6, -0.95], [4.6, -1.2], [2.6, -1.2]];
  const wingTop = (x, z) => 0.62 - (x - 3) * 0.29 - clamp((z - 9.5) / 4) * 0.12 - clamp((1.5 - z) / 2.7) * 0.25;
  const wingLow = (x, z) => -2.12 + (x - 3) * 0.06 + clamp((1 - z) / 2.2) * 0.3;
  both((g) => {
    shell(WING, wingTop, wingLow, M.hull, { parent: g, cell: 1.5, round: 0.16 });
    // Points on the leading face: u metres along it from its inner end, y, d metres out.
    const A = [3.9, 11.85], L = Math.hypot(2.1, 2.35), e = [2.1 / L, -2.35 / L], F = (u, y, d = 0) => [A[0] + e[0] * u - e[1] * d, y, A[1] + e[1] * u + e[0] * d], out = [-e[1], 0, e[0]];
    const mouth = [F(0.25, -0.38), F(2.9, -0.92), F(2.98, -1.02), F(2.98, -1.5), F(2.9, -1.6), F(0.25, -1.78), F(0.12, -1.66), F(0.12, -0.5)];
    tile(mouth, out, 0.02, M.black, g); frame(mouth, out, 0.09, 0.13, M.cream, g); frame([F(0.12, -0.24), F(2.98, -0.8), F(3.13, -0.98), F(3.13, -1.55), F(2.98, -1.72), F(0.12, -1.92), F(-0.02, -1.78), F(-0.02, -0.38)], out, 0.13, 0.06, M.plain, g);
    for (let i = 0; i < 16; i++) { const u = 0.36 + i * 0.165, t = -0.42 - u * 0.2, b = -1.72 + u * 0.05, m = (t + b) / 2; for (const [p, q] of [[t, m + 0.1], [b, m - 0.12]]) bar(F(u, p, 0.06), F(u + 0.02, q, 0.03), 0.05, 0.06, M.pale, { parent: g }); }
    bar(F(0.2, -1.08, 0.05), F(2.95, -1.28, 0.05), 0.1, 0.12, M.dark, { parent: g }); for (const u of [0.75, 1.6, 2.45]) bar(F(u, -1.12 - u * 0.05, 0.12), F(u + 0.16, -1.13 - u * 0.05, 0.12), 0.08, 0.12, M.pale, { parent: g });
    // Louvres between the fuselage and the intake.
    const G = (u, y, d = 0) => { const a = [3.42, 12.9], l = Math.hypot(0.48, 1.05), k = [0.48 / l, -1.05 / l]; return [a[0] + k[0] * u - k[1] * d, y, a[1] + k[1] * u + k[0] * d]; };
    for (let i = 0; i < 9; i++) bar(G(0.12, -0.3 - i * 0.165, 0.0), G(1.02, -0.32 - i * 0.165, 0.0), 0.05, 0.06, M.black, { parent: g });
    frame([G(0.03, -0.18), G(1.1, -0.2), G(1.1, -1.78), G(0.03, -1.78)], [0.9, 0, 0.4], 0.05, 0.03, M.plain, g);
    // Raised panels on top, bright trailing flap, amber lamps below.
    shell([[4.0, 9.05], [5.65, 7.15], [6.05, 7.4], [6.0, 7.8], [4.02, 9.95], [3.72, 9.75]], (x, z) => wingTop(x, z) + 0.03, (x, z) => wingTop(x, z) - 0.05, M.hull, { parent: g, cell: 0.8, round: 0.02 });
    shell([[5.62, 6.85], [6.18, 6.95], [6.18, 2.95], [5.62, 3.1]], (x, z) => wingTop(x, z) + 0.03, (x, z) => wingTop(x, z) - 0.05, M.hull, { parent: g, cell: 0.9, round: 0.02 });
    shell([[5.58, 2.65], [6.18, 2.8], [6.18, -0.2], [5.45, -0.4], [5.45, 1.1]], (x, z) => wingTop(x, z) + 0.03, (x, z) => wingTop(x, z) - 0.05, M.hull, { parent: g, cell: 0.9, round: 0.02 });
    slab([[-0.9, -0.55], [-1.35, -0.75], [-1.35, -1.2], [-0.8, -1.4]], 5.1, 5.85, M.pale, { parent: g }); bar([5.0, -1.3, -1.85], [5.9, -1.3, -1.05], 0.1, 0.4, M.pale, { parent: g });
    for (const x of [4.25, 5.95]) box(0.12, 0.05, 0.3, x, wingLow(x, 5) - 0.02, 4.85, M.amber, { parent: g });
    for (const z of [7.8, 6.5, 2, 0.8]) box(0.24, 0.05, 0.12, 6.3, wingTop(6.3, z) + 0.01, z, M.plain, { parent: g });

    // MARK: Neck carrying the engine arms: pale collar cut round the hub.
    const NECK = [[6.4, 8.2], [6.9, 8.25], [7.35, 7.75], [7.62, 7.0], [7.75, 6.2], [7.75, 2.2], [7.55, 1.7], [6.95, 1.0], [6.4, 1.0]];
    shell(NECK, (x) => -0.42 - (x - 6.5) * 0.06, () => -1.72, M.pale, { parent: g, cell: 1.5, round: 0.12 });
    turned([[0, 0], [0.7, 0.06], [1.2, 0.22], [1.55, 0.46], [1.75, 0.8], [1.78, 1.3]], [6.95, HUB[1], HUB[2]], [1, 0, 0], M.dark, g, 40); turned([[1.34, 0.2], [1.5, 0.32], [1.62, 0.42], [1.56, 0.5]], [6.95, HUB[1], HUB[2]], [1, 0, 0], M.steel, g, 40);
    for (const z of [7.6, 1.55]) turned([[0.1, 0], [0.1, 0.05], [0.05, 0.05], [0, 0.03]], [7.2, -0.47, z], [0, 1, 0], M.dark, g, 12);
    for (const [x, y] of [[6.72, -1.08], [7.12, -1.08]]) turned([[0.13, -0.1], [0.13, 0.14], [0.09, 0.15], [0.08, 0.05], [0, 0.05]], [x, y, 8.2 - Math.max(0, x - 6.9) * 1.0], [0.35, 0, 0.94], M.steel, g, 14);
    for (const y of [-0.9, -1.25]) turned([[0.13, -0.1], [0.13, 0.12], [0.09, 0.13], [0.08, 0.04], [0, 0.04]], [6.95, y, 1.0], [0.2, 0, -1], M.steel, g, 14);
    box(0.85, 0.46, 0.1, 6.93, -1.08, 8.1, M.dark, { parent: g, turn: [0, 0.38, 0] }); box(0.4, 0.7, 0.08, 6.95, -1.08, 1.02, M.dark, { parent: g });
    turned([[2.05, -0.02], [2.05, 0.16], [1.96, 0.2], [1.8, 0.2]], [7.58, HUB[1], HUB[2]], [1, 0, 0], M.plain, g, 40);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.4; box(0.16, 0.12, 0.3, 7.62, HUB[1] + Math.sin(a) * 1.92, HUB[2] + Math.cos(a) * 1.92, M.pale, { parent: g, turn: [-a, 0, 0] }); }
    turned([[1.62, 0], [1.62, 0.55], [1.9, 0.62], [1.95, 0.72], [2.35, 0.78], [2.42, 0.86], [2.42, 0.94], [2.62, 0.99], [2.68, 1.06], [2.68, 1.18], [2.6, 1.24], [2.3, 1.26]], [7.45, HUB[1], HUB[2]], [1, 0, 0], M.grey, g, 36);
    turned([[2.44, 0.88], [2.5, 0.88], [2.5, 0.96], [2.44, 0.96]], [7.45, HUB[1], HUB[2]], [1, 0, 0], M.pale, g, 36); box(0.05, 0.14, 0.4, 8.42, HUB[1] + 2.5, HUB[2] + 0.4, M.amber, { parent: g });

    // Hub: drum with its chains between the two arms, then the big outer cap.
    turned([[1.75, 0], [1.75, 2.3]], [8.65, HUB[1], HUB[2]], [1, 0, 0], M.dark, g, 40);
    for (const x of [9.1, 9.55, 10.05, 10.5]) { turned([[1.76, -0.14], [1.86, -0.14], [1.86, 0.14], [1.76, 0.14]], [x, HUB[1], HUB[2]], [1, 0, 0], M.pale, g, 40); for (let i = 0; i < 12; i++) { const a = -0.6 + (i / 11) * 1.2; box(0.2, 0.07, 0.06, x, HUB[1] + Math.sin(a) * 1.9, HUB[2] + Math.cos(a) * 1.9, i % 2 ? M.cream : M.steel, { parent: g, turn: [-a, 0, 0] }); } }
    for (const x of [9.32, 10.28]) for (let i = 0; i < 5; i++) { const a = -0.58 + i * 0.29; box(0.13, 0.5, 0.24, x, HUB[1] + Math.sin(a) * 2.02, HUB[2] + Math.cos(a) * 2.02, M.steel, { parent: g, turn: [-a, 0, 0] }); }
    for (const a of [Math.PI - 0.12, Math.PI + 0.12]) for (const x of [9.2, 9.8, 10.4]) box(0.4, 0.08, 0.3, x, HUB[1] + Math.sin(a) * 1.85, HUB[2] + Math.cos(a) * 1.85, M.pale, { parent: g, turn: [-a, 0, 0] });
    const CAP = [10.88, HUB[1], HUB[2]], X = [1, 0, 0];
    turned([[2.24, -0.1], [2.24, 0.02], [2.16, 0.1], [1.9, 0.14], [1.84, 0.12]], CAP, X, M.plain, g, 36); turned([[1.86, 0.1], [1.8, 0.2], [1.5, 0.26], [1.46, 0.2]], CAP, X, M.pale, g, 36); turned([[1.47, 0.18], [1.42, 0.3], [1.36, 0.3], [1.34, 0.22]], CAP, X, M.steel, g, 36); turned([[1.36, 0.23], [0, 0.23]], CAP, X, M.dark, g, 40); turned([[1.12, 0.22], [1.08, 0.32], [1.0, 0.36], [0, 0.36]], CAP, X, M.plain, g, 40);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; box(0.05, 0.2, 0.07, 11.0, HUB[1] + Math.sin(a) * 2.02, HUB[2] + Math.cos(a) * 2.02, M.black, { parent: g, turn: [-a - Math.PI / 2, 0, 0] }); }
    box(0.2, 0.44, 2.5, 11.27, HUB[1], HUB[2], M.pale, { parent: g }); for (const s of [1, -1]) { box(0.16, 0.13, 2.3, 11.26, HUB[1] + 0.36 * s, HUB[2], M.pale, { parent: g }); box(0.1, 0.08, 2.4, 11.23, HUB[1] + 0.255 * s, HUB[2], M.black, { parent: g }); box(0.12, 0.2, 0.55, 11.24, HUB[1] + 0.92 * s, HUB[2], M.pale, { parent: g }); box(0.1, 0.05, 1.5, 11.25, HUB[1] + 0.52 * s, HUB[2], M.steel, { parent: g }); }
  });

  // MARK: Engine arms. Drawn once for the upper one, in metres of the side view, mirrored for the lower one.
  const S = 0.963;
  const buildArm = (node, lower) => {
    const g = new THREE.Group(); g.scale.y = lower ? -1 : 1; node.add(g);
    const p = { parent: g }, Z = (z) => (z - 4.35) * S, Y = (y) => (y + 1.15) * S;
    const oct = (z, y0, y1, w, c, d = c, lean = 0) => { const R = [[-w, y0 + d], [-w + d * 0.8, y0], [w - d * 0.8, y0], [w, y0 + d], [w, y1 - c], [w - c * 0.9, y1], [-w + c * 0.9, y1], [-w, y1 - c]].map(([x, y]) => [x, Y(y), 0.07]); return ring(0, R, 1).map(([x, y]) => [x, y, Z(z - lean * (y / S - 1.15))]); };
    // Body of the arm, then the thicker head with its sloped face.
    skin([oct(4.6, 0.1, 3.0, 1.0, 0.62, 0.1), oct(2.1, 0.05, 2.98, 1.04, 0.62, 0.1), oct(1.9, -0.75, 2.97, 1.04, 0.62, 0.28), oct(1.0, -0.72, 2.9, 1.04, 0.62, 0.3), oct(-1.4, -0.5, 2.76, 1.05, 0.62, 0.32), oct(-3, -0.42, 2.65, 1.05, 0.62, 0.32), oct(-5, -0.26, 2.42, 1.04, 0.6, 0.32), oct(-8, -0.08, 2.26, 1.0, 0.58, 0.32), oct(-10.4, 0.1, 2.12, 0.98, 0.56, 0.3), oct(-11.5, 0.22, 1.86, 0.86, 0.48, 0.28), oct(-12.25, 0.5, 1.68, 0.74, 0.4, 0.26)], M.arm, { ...p, crease: 28 });
    skin([oct(7.72, 0.12, 2.5, 0.95, 0.5, 0.12, 0.2), oct(7.55, 0.0, 2.75, 1.08, 0.58, 0.14, 0.2), oct(6.75, -0.05, 3.1, 1.12, 0.62, 0.14, 0.12), oct(5, 0.0, 3.32, 1.13, 0.62, 0.12), oct(3.9, 0.0, 3.32, 1.13, 0.62, 0.12, -0.1), oct(3.0, 0.0, 3.2, 1.12, 0.62, 0.12, -0.32)], M.arm, { ...p, crease: 28 });
    // Red edge round the face, grille running over the top, side vents, service plate, two lamps.
    const FZ = (y, d = 0) => Z(7.72 - 0.2 * (y - 0) + d), face = (pts) => pts.map(([x, y]) => [x, Y(y), FZ(y)]), fwd = [0, 0.2, 1];
    frame(face([[-0.97, 0.2], [0.97, 0.2], [0.97, 1.95], [0.52, 2.46], [-0.52, 2.46], [-0.97, 1.95]]), fwd, 0.08, 0.05, M.red, g);
    tile(face([[-0.68, 1.02], [0.68, 1.02], [0.72, 1.2], [0.72, 1.8], [0.42, 2.18], [-0.42, 2.18], [-0.72, 1.8], [-0.72, 1.2]]), fwd, 0.02, M.black, g); frame(face([[-0.75, 0.95], [0.75, 0.95], [0.82, 1.15], [0.82, 1.85], [0.46, 2.28], [-0.46, 2.28], [-0.82, 1.85], [-0.82, 1.15]]), fwd, 0.08, 0.07, M.pale, g);
    for (const s of [1, -1]) { const v = [[0.46 * s, 1.32], [0.64 * s, 1.32], [0.72 * s, 1.42], [0.72 * s, 1.82], [0.6 * s, 1.98], [0.46 * s, 1.98]]; tile(face(v), fwd, 0.05, M.plain, g); frame(face(v), fwd, 0.035, 0.08, M.steel, g); }
    for (let i = 0; i < 7; i++) { const x = -0.375 + i * 0.125; slab([[7.52, 1.0], [7.62, 1.05], [7.45, 2.2], [7.2, 2.72], [6.75, 3.12], [6.2, 3.3], [6.2, 3.1], [6.7, 2.9], [7.1, 2.5], [7.3, 2.1]].map(([z, y]) => [Z(z + 0.1), Y(y + 0.05)]), x - 0.03, x + 0.03, M.dark, { ...p, bevel: 0.012 }); }
    const plate = [[-0.44, 0.24], [0.44, 0.24], [0.44, 0.85], [-0.44, 0.85]]; tile(face(plate), fwd, 0.06, M.pale, g, { bevel: 0.04 }); for (const x of [-0.3, 0.3]) turned([[0.045, 0], [0.04, 0.03], [0, 0.03]], [x, Y(0.72), FZ(0.72) + 0.05], fwd, M.dark, g, 10);
    for (const x of [-0.65, 0.65]) { tile(face([[x - 0.045, 0.2], [x + 0.045, 0.2], [x + 0.045, 0.5], [x - 0.045, 0.5]]), fwd, 0.08, M.lamp, g); }
    // Top of the head: pale fairing, three slots, three little masts.
    slab([[6.3, 3.05], [6.2, 3.36], [5.0, 3.42], [2.3, 3.14], [2.0, 2.9]].map(([z, y]) => [Z(z), Y(y)]), -0.42, 0.42, M.pale, { ...p, bevel: 0.05 }); for (const x of [-0.24, 0, 0.24]) box(0.11, 0.05, 0.85 * S, x, Y(3.4), Z(4.45), M.black, { ...p, turn: [0.03, 0, 0] });
    for (const x of [-0.23, 0, 0.23]) slab([[4.6, 3.3], [4.35, 3.72], [4.15, 3.72], [4.05, 3.3]].map(([z, y]) => [Z(z), Y(y)]), x - 0.02, x + 0.02, M.pale, { ...p, bevel: 0.008 });
    slab([[3.5, 3.1], [3.4, 3.32], [2.4, 3.2], [1.9, 2.95]].map(([z, y]) => [Z(z), Y(y)]), -0.2, 0.2, M.plain, { ...p, bevel: 0.03 });
    // Long panels of the far face, honeycomb plate; the lower arms have their open burner there.
    const top = curve([[4.6, 3.0], [1.9, 2.97], [1, 2.9], [-1.4, 2.76], [-3, 2.65], [-5, 2.42], [-8, 2.26], [-10.4, 2.12], [-11.5, 1.86]]);
    const deck = (z0, z1, w, h, m) => slab([[z0, top(z0) - 0.05], [z0, top(z0) + h], ...[0.33, 0.66].map((t) => z0 + (z1 - z0) * t).map((z) => [z, top(z) + h]), [z1, top(z1) + h], [z1, top(z1) - 0.05]].map(([z, y]) => [Z(z), Y(y)]), -w, w, m, { ...p, bevel: 0.025 });
    if (lower) {
      deck(0.55, -6.9, 0.36, 0.015, M.black); for (const s of [1, -1]) { bar([0.4 * s, Y(top(0.7) + 0.03), Z(0.7)], [0.4 * s, Y(top(-7.0) + 0.03), Z(-7.0)], 0.07, 0.1, M.plain, p); }
      deck(0.5, -0.4, 0.2, 0.09, M.steel); deck(-6.0, -6.8, 0.2, 0.09, M.steel); deck(-0.75, -5.6, 0.15, 0.06, M.plain); deck(-1.0, -5.3, 0.07, 0.085, M.glow); for (let i = 0; i < 7; i++) deck(-1.1 - i * 0.66, -1.2 - i * 0.66, 0.13, 0.1, M.steel); for (const z of [-0.8, -5.45]) deck(z, z - 0.2, 0.13, 0.1, M.red);
      deck(1.35, 0.85, 0.24, 0.05, M.pale);
    } else { deck(1.6, 1.15, 0.24, 0.05, M.pale); deck(0.8, -5.9, 0.33, 0.05, M.arm); deck(-6.05, -6.5, 0.26, 0.05, M.pale); }
    deck(-6.95, -8.75, 0.56, 0.04, M.plain); deck(-9.7, -11.0, 0.34, 0.05, M.arm);
    for (const s of [1, -1]) {
      // Flank: row of slots along the upper edge, bright rail along the gap with two round lamps, hub claw.
      bar([1.0 * s, Y(2.3), Z(-0.05)], [1.0 * s, Y(2.02), Z(-4.45)], 0.1, 0.3, M.plain, p); for (let i = 0; i < 8; i++) { const z = -0.45 - i * 0.54; box(0.05, 0.22, 0.4, 1.05 * s, Y(2.28 - (i + 0.5) * 0.034), Z(z), M.dark, p); }
      slab([[1.05, -0.62], [1.05, -0.05], [-0.1, 0.02], [-1.3, 0.42], [-5.7, 0.68], [-7.0, 0.72], [-7.9, 0.42], [-11.0, 0.62], [-11.9, 0.45], [-11.7, 0.2], [-9.5, 0.02], [-5, -0.25], [-1.4, -0.5]].map(([z, y]) => [Z(z), Y(y)]), 0.98 * s, 1.09 * s, M.arm, { ...p, bevel: 0.03 });
      for (const z of [-1.58, -2.36]) { turned([[0.23, 0], [0.23, 0.05], [0.19, 0.07], [0.17, 0.03]], [1.07 * s, Y(-0.13 + (z + 1.58) * -0.04), Z(z)], [s, 0, 0], M.dark, g, 18); turned([[0.17, 0], [0.16, 0.06], [0.07, 0.07], [0.06, 0.04], [0, 0.04]], [1.07 * s, Y(-0.13 + (z + 1.58) * -0.04), Z(z)], [s, 0, 0], M.steel, g, 18); }
      for (let i = 0; i < 5; i++) { box(0.04, 0.16, 0.28, 1.09 * s, Y(-0.6 + i * 0.02), Z(0.65 - i * 0.37), M.dark, { ...p, turn: [0.05, 0, 0] }); box(0.04, 0.16, 0.28, 1.09 * s, Y(-0.38 + i * 0.022), Z(-3.05 - i * 0.37), M.dark, { ...p, turn: [0.05, 0, 0] }); }
      tile([[1.09 * s, Y(-0.18), Z(-8.2)], [1.09 * s, Y(0.03), Z(-8.6)], [1.09 * s, Y(0.06), Z(-9.3)], [1.09 * s, Y(-0.12), Z(-9.0)]], [s, 0, 0], 0.03, M.lamp, g);
      slab([[2.9, 0.95], [2.4, 1.35], [1.95, 1.42], [1.65, 1.0], [2.15, -0.05], [2.6, 0.1]].map(([z, y]) => [Z(z), Y(y)]), 1.0 * s, 1.1 * s, M.plain, { ...p, bevel: 0.04 }); tile([[1.1 * s, Y(1.25), Z(2.25)], [1.1 * s, Y(1.0), Z(1.8)], [1.1 * s, Y(0.92), Z(2.0)], [1.1 * s, Y(1.12), Z(2.4)]], [s, 0, 0], 0.02, M.steel, g);
      box(0.06, 0.46, 0.26, 1.06 * s, Y(0.75), Z(-1.88), M.pale, p); for (const z of [1.5, -1.45, -2.3, -6.7, -9.7]) box(0.05, 0.12, 0.3, 1.05 * s, Y(1.72), Z(z), M.pale, p);
      for (let i = 0; i < 4; i++) { const z = -7.2 - i * 0.62; tile([[0.985 * s, Y(1.72 - i * 0.02), Z(z)], [0.985 * s, Y(1.72 - i * 0.02), Z(z - 0.44)], [0.985 * s, Y(2.0 - i * 0.02) - 0.02, Z(z - 0.22)]], [s, 0.05, 0], 0.03, M.dark, g); }
    }
    // Face of the gap: burner strip under slats, then the end nozzle.
    const low = curve([[1.9, -0.75], [1, -0.72], [-1.4, -0.5], [-3, -0.42], [-5, -0.26], [-8, -0.08], [-10.4, 0.1], [-11.5, 0.22]]);
    const under = (z0, z1, w, h, m) => slab([[z0, low(z0) + 0.05], [z0, low(z0) - h], [z1, low(z1) - h], [z1, low(z1) + 0.05]].map(([z, y]) => [Z(z), Y(y)]), -w, w, m, { ...p, bevel: 0.02 });
    under(0.9, -8.6, 0.46, 0.02, M.black); under(0.6, -4, 0.3, 0.035, M.glow); under(-4, -8.3, 0.3, 0.035, M.glow); for (let i = 0; i < 13; i++) under(0.5 - i * 0.7, 0.32 - i * 0.7, 0.44, 0.08, M.steel); for (const s of [1, -1]) bar([0.5 * s, Y(low(0.9) - 0.04), Z(0.9)], [0.5 * s, Y(low(-8.7) - 0.04), Z(-8.7)], 0.1, 0.12, M.plain, p);
    under(-9.0, -10.8, 0.5, 0.05, M.plain); for (let i = 0; i < 8; i++) under(-9.25 - i * 0.18, -9.33 - i * 0.18, 0.4, 0.08, M.dark);
    const no = (z, w, h, c, y = 1.05) => [[-w, h - c], [-w + c, h], [w - c, h], [w, h - c], [w, -h + c], [w - c, -h], [-w + c, -h], [-w, -h + c]].map(([a, b]) => [a, Y(y) + b, Z(z)]);
    skin([no(-12.15, 0.68, 0.46, 0.18), no(-12.3, 0.66, 0.44, 0.18), no(-12.34, 0.6, 0.38, 0.15)], M.red, { ...p, crease: 25 }); skin([no(-12.3, 0.62, 0.4, 0.15), no(-12.62, 0.6, 0.38, 0.15), no(-12.64, 0.5, 0.26, 0.09), no(-12.45, 0.47, 0.22, 0.08)], M.steel, { ...p, crease: 25 }); skin([no(-12.44, 0.48, 0.23, 0.07), no(-12.46, 0.46, 0.21, 0.07)], M.glow, p); skin([no(-12.46, 0.36, 0.09, 0.04), no(-12.56, 0.34, 0.07, 0.03)], M.lamp, p);
  };
  const arms = [];
  for (const [name, s, lower] of [['Arm_RU', 1, false], ['Arm_LU', -1, false], ['Arm_RD', 1, true], ['Arm_LD', -1, true]]) { const n = group(name, HUB[0] * s, HUB[1], HUB[2]); buildArm(n, lower); arms.push(n); }

  // MARK: Wing guns, hung below the necks.
  both((g) => {
    const p = { parent: g }, x = 7.1, y = -3.15;
    turned([[0.55, 0], [0.55, -0.12], [0.42, -0.24], [0, -0.24]], [x, -1.98, 4.1], [0, 1, 0], M.plain, g, 24); box(0.62, 0.3, 1.0, x, -1.82, 4.1, M.pale, p); box(0.36, 0.7, 0.5, x, -2.45, 4.1, M.pale, p); for (const d of [-0.22, 0.22]) bar([x + d, -2.1, 4.35], [x + d, -2.75, 4.2], 0.07, 0.1, M.steel, p);
    box(0.4, 0.46, 1.9, x, y + 0.05, 3.65, M.pale, { ...p, bevel: 0.1 }); box(0.32, 0.34, 2.4, x, y, 5.1, M.steel, { ...p, bevel: 0.09 }); box(0.46, 0.2, 0.9, x, y + 0.12, 4.9, M.plain, p); box(0.5, 0.5, 0.9, x, y, 2.35, M.plain, { ...p, bevel: 0.08 }); for (const z of [2.6, 2.3, 2.0]) box(0.54, 0.4, 0.09, x, y, z, M.dark, p);
    lathe([[0, 6.2], [0.15, 6.2], [0.15, 7.2], [0.12, 7.25], [0.12, 7.6], [0.19, 7.65], [0.19, 8.5], [0.13, 8.52], [0.11, 8.0], [0, 8.0]], x, y, 0, M.plain, 'z', { ...p, segments: 14 }); for (const z of [7.8, 8.05, 8.3]) lathe([[0.19, z], [0.21, z + 0.02], [0.21, z + 0.08], [0.19, z + 0.1]], x, y, 0, M.dark, 'z', { ...p, segments: 14 });
  });

  // MARK: Nacelles on the hull's sides, with a scoop, a long window and the twin main burner.
  // z | inner top y | outer edge x, y | widest x, y | low x, y | inner low y
  const NAC = [
    [8.5, 0.66, 3.32, 0.6, 3.4, 0.45, 3.4, 0.0, -0.3], [8.0, 0.95, 3.5, 0.72, 3.66, 0.5, 3.7, 0.0, -0.3], [6, 1.85, 4.0, 1.25, 4.35, 0.9, 4.45, -0.3, -0.6], [4, 2.4, 4.3, 1.75, 4.82, 1.15, 4.95, -0.5, -0.9], [2, 2.82, 4.45, 2.15, 5.1, 1.35, 5.25, -0.5, -1.4], [0.8, 3.0, 4.5, 2.36, 5.18, 1.45, 5.34, -0.5, -1.55],
    [-2, 3.08, 4.5, 2.42, 5.14, 1.45, 5.24, -0.4, -1.6], [-4.4, 3.0, 4.42, 2.38, 5.04, 1.45, 5.12, -0.3, -1.45], [-5.5, 2.85, 4.32, 2.36, 4.88, 1.45, 4.95, -0.1, -1.25], [-6.5, 2.68, 4.1, 2.44, 4.62, 1.6, 4.66, -0.05, -1.12],
  ];
  const nac = table(NAC);
  const nacTop = (x, z) => { const n = nac(z); return curve([[2.9, n[0]], [n[1], n[2]], [n[3], n[4]]])(x); };
  both((g) => {
    const sec = sections(NAC, 1.8).map((z) => { const n = nac(z), out = clamp((z + 7) / 2.5) * 0; return ring(z, [[2.7 + out, n[0], 0.3], [n[1] + 0.12, n[2] + 0.02, 0.14], [n[3], n[4], 0.12], [n[5], n[6], 0.5], [n[5] - 0.75, n[7] + 0.1, 0.5], [2.75, n[7], 0.3]], 1); });
    skin(sec, M.hull, { parent: g, crease: 40 });
    // Scoop: dark opening under a lip, with upright slats.
    const quad = (z0, z1, x0, x1, X0, X1, h) => [[x0, nacTop(x0, z0) + h, z0], [x1, nacTop(x1, z0) + h, z0], [X1, nacTop(X1, z1) + h, z1], [X0, nacTop(X0, z1) + h, z1]];
    tile(quad(8.05, 6.05, 3.16, 3.52, 3.2, 4.05, 0.02), [0.3, 1, 0.3], 0.03, M.black, g); frame(quad(8.3, 5.9, 3.08, 3.6, 3.08, 4.22, 0.0), [0.3, 1, 0.3], 0.1, 0.12, M.plain, g);
    for (let i = 0; i < 8; i++) { const t = i / 7, a = 3.2 + t * 0.3, b = 3.24 + t * 0.76; bar([a, nacTop(a, 8.0) + 0.05, 8.0 - t * 0.1], [b, nacTop(b, 6.1) + 0.05, 6.1], 0.035, 0.08, M.steel, { parent: g }); }
    // Long pointed window with its warhead-like fairing.
    const eye = [[5.3, 3.42], [4.7, 3.8], [3.4, 4.16], [1.95, 4.36], [1.8, 4.3], [2.35, 3.42], [4.3, 3.3], [4.95, 3.3]].map(([z, x]) => [x, z]);
    shell(eye, (x, z) => nacTop(x, z) + 0.03, (x, z) => nacTop(x, z) - 0.2, M.black, { parent: g, cell: 0.3, round: 0 });
    for (let i = 0; i < eye.length; i++) { const [a, b] = eye[i], [c, d] = eye[(i + 1) % eye.length], n = Math.ceil(Math.hypot(a - c, b - d) / 0.7); for (let k = 0; k < n; k++) { const q = (t) => { const x = a + (c - a) * t, z = b + (d - b) * t; return [x, nacTop(x, z) + 0.05, z]; }; bar(q(k / n), q((k + 1) / n), 0.09, 0.1, M.plain, { parent: g }); } }
    { const a = [3.62, nacTop(3.62, 4.95), 4.95], b = [3.72, nacTop(3.72, 2.35), 2.35], d = V3(a).sub(V3(b)), l = d.length(); turned([[0, 0], [0.24, 0], [0.26, 0.6], [0.24, 1.4], [0.16, 2.1], [0.12, 2.12], [0.11, l - 0.05], [0, l]].map(([r, h]) => [r, h]), b, d.toArray(), M.steel, g, 18); }
    for (const [z, x] of [[2.6, 4.0], [2.35, 4.05], [2.1, 4.1]]) bar([x - 0.35, nacTop(x - 0.35, z) + 0.07, z + 0.3], [x + 0.15, nacTop(x + 0.15, z) + 0.07, z], 0.05, 0.07, M.plain, { parent: g });
    // Burner: grey housing, stepped rings, two glowing slots.
    const C = [3.55, 0.72], loop = (z, w, h) => capsule(...C, w, h, z);
    skin([loop(-5.9, 1.08, 1.92), loop(-6.6, 1.06, 1.88), loop(-7.2, 0.98, 1.78)], M.plain, { parent: g, crease: 35 });
    skin([loop(-7.1, 0.92, 1.7), loop(-7.45, 0.89, 1.66), loop(-7.46, 0.85, 1.62), loop(-7.75, 0.82, 1.58), loop(-7.76, 0.78, 1.54), loop(-8.02, 0.75, 1.5), loop(-8.04, 0.71, 1.46), loop(-8.6, 0.64, 1.38), loop(-8.62, 0.58, 1.32), loop(-8.2, 0.52, 1.24)], M.grey, { parent: g, crease: 30 });
    skin([loop(-7.15, 0.98, 1.77), loop(-7.3, 0.98, 1.77), loop(-7.33, 0.92, 1.7)], M.steel, { parent: g, crease: 30 });
    skin([loop(-8.05, 0.735, 1.485), loop(-8.12, 0.74, 1.49), loop(-8.14, 0.7, 1.45)], M.steel, { parent: g, crease: 30 });
    for (let i = 0; i < 22; i++) { const q = capsule(...C, 0.7, 1.43, -8.32, 10)[i], r = capsule(...C, 0.67, 1.4, -8.55, 10)[i]; bar(q, r, 0.05, 0.03, M.steel, { parent: g }); }
    skin([loop(-8.2, 0.54, 1.26), loop(-8.22, 0.52, 1.24)], M.dark, { parent: g });
    for (const s of [1, -1]) { const at = (z, w, h) => capsule(C[0], C[1] + s * 0.6, w, h, z, 7); skin([at(-8.2, 0.37, 0.56), at(-8.25, 0.36, 0.55)], M.glow, { parent: g }); skin([at(-8.24, 0.21, 0.42), at(-8.4, 0.18, 0.38)], M.steel, { parent: g }); skin([at(-8.39, 0.07, 0.28), at(-8.43, 0.06, 0.27)], M.lamp, { parent: g }); }
    box(0.9, 0.13, 0.2, C[0], C[1], -8.36, M.steel, { parent: g });
    // Plate over the flank by the burner and the step round the wing root.
    slab([[-3.9, 1.6], [-5.9, 1.55], [-6.1, 1.3], [-6.1, 0.1], [-5.8, -0.1], [-3.9, -0.1]], 4.88, 5.08, M.plain, { parent: g, bevel: 0.06 }); for (const y of [0.45, 0.75, 1.05]) box(0.06, 0.14, 1.3, 5.09, y, -4.9, M.dark, { parent: g });
  });

  // MARK: Dorsal deck: a leaf-shaped hollow round the turret.
  const leaf = (k, z0, z1, w) => { const out = []; for (let i = 0; i <= 14; i++) { const t = i / 14; out.push([w * Math.pow(Math.sin((t * Math.PI) / 2), 0.62), z0 - (z0 - 0.2) * Math.pow(t, 1.15)]); } out.push([w, z1 + 0.4], [w - 0.4, z1]); return [...out, ...out.slice(1).map(([x, z]) => [-x, z]).reverse()]; };
  shell(leaf(1, 8.05, -3.6, 2.5), (x, z) => topAt(x, z) + 0.06 + 0.12 * clamp((z + 3) / 4), (x, z) => topAt(x, z) - 0.15, M.hull, { cell: 0.8, round: 0.07 });
  shell(leaf(1, 7.45, -3.55, 2.2), (x, z) => topAt(x, z) + 0.2 + 0.05 * clamp((z + 3) / 4), (x, z) => topAt(x, z) - 0.05, M.grey, { cell: 0.8, round: 0.03 });
  const inner = leaf(1, 5.85, -3.5, 1.55);
  shell(inner, (x, z) => topAt(x, z) + 0.33, (x, z) => topAt(x, z), M.pale, { cell: 0.8, round: 0.05 });
  shell(leaf(1, 5.55, -3.45, 1.4), (x, z) => topAt(x, z) + 0.36, (x, z) => topAt(x, z), M.plain, { cell: 0.8, round: 0.03 });
  for (let i = 0; i < 8; i++) box(0.72, 0.04, 0.035, 0, topAt(0, 5.2) + 0.38, 5.5 - i * 0.045, M.black); box(0.4, 0.05, 0.12, 0, topAt(0, 4.95) + 0.38, 4.95, M.pale); shell([[-0.35, 4.1], [0.35, 4.1], [0.62, 2.9], [-0.62, 2.9]], (x, z) => topAt(x, z) + 0.41, (x, z) => topAt(x, z), M.pale, { cell: 0.6, round: 0.03 });
  both((g) => { bar([2.35, 3.62, -0.9], [2.5, 3.72, -3.4], 0.12, 0.07, M.pale, { parent: g }); for (const z of [2.3, -2.0]) box(0.3, 0.04, 0.07, 1.65, 3.68, z, M.dark, { parent: g }); });
  // Back wall of the deck, vents along its edge.
  for (let i = 0; i < 9; i++) box(0.12, 0.06, 0.14, -0.64 + i * 0.16, topAt(0, -3.95) + 0.01, -3.95, M.dark, { turn: [-0.6, 0, 0] });
  both((g) => { bar([1.35, 3.85, -3.45], [1.95, 3.7, -3.0], 0.1, 0.3, M.pale, { parent: g }); bar([0, 4.1, -3.66], [1.4, 4.05, -3.66], 0.08, 0.1, M.pale, { parent: g }); slab([[-5.6, 4.8], [-5.95, 5.2], [-6.25, 5.2], [-6.15, 4.8]], 1.2, 1.26, M.pale, { parent: g }); });

  // MARK: Manned turret, built for the top; the belly one is the same turned over.
  const TURRET = [0, 3.72, -0.35];
  const buildTurret = (node) => {
    const p = { parent: node }, OY = 4.95 - TURRET[1], Q = (z) => z - TURRET[2];
    turned([[1.95, -0.1], [1.95, 0.05], [1.8, 0.12], [1.66, 0.12], [1.62, 0.02]], [0, 0.0, 0], [0, 1, 0], M.pale, node, 36); turned([[1.64, 0.05], [1.5, 0.14], [1.3, 0.3], [0, 0.3]], [0, 0, 0], [0, 1, 0], M.dark, node, 40);
    // Teardrop: z | low half width, y | belt half width, low y | belt half width, high y | top half width, y
    const T = [[2.35, 0.3, 4.32, 0.42, 4.45, 0.42, 4.58, 0.3, 4.62], [2.0, 0.42, 4.1, 0.6, 4.35, 0.6, 4.7, 0.4, 4.78], [1.35, 0.55, 3.95, 0.92, 4.3, 0.94, 4.85, 0.55, 4.95], [0.6, 0.72, 3.88, 1.12, 4.3, 1.14, 5.4, 0.68, 5.95], [0.2, 0.8, 3.86, 1.2, 4.3, 1.2, 5.45, 0.7, 6.02], [-0.6, 0.8, 3.86, 1.22, 4.32, 1.2, 5.5, 0.68, 5.98], [-1.6, 0.66, 3.95, 1.0, 4.4, 0.98, 5.45, 0.55, 5.8], [-2.7, 0.35, 4.12, 0.6, 4.5, 0.6, 5.2, 0.38, 5.5], [-3.6, 0.12, 4.28, 0.24, 4.5, 0.26, 5.05, 0.16, 5.28]];
    const tt = table(T), Y = (y) => y - TURRET[1];
    // The front is glass between ribs: the shell starts behind it, the lower lip runs all along.
    skin(T.filter((r) => r[0] <= 0.2).map((r) => ring(Q(r[0]), mirror([[r[7], Y(r[8]), 0.12], [r[5], Y(r[6]), 0.16], [r[3], Y(r[4]), 0.16], [r[1], Y(r[2]), 0.1]]))), M.casing, { ...p, crease: 40 });
    skin(T.filter((r) => r[0] >= 0.15).map((r) => ring(Q(r[0]), mirror([[r[3] - 0.1, Y(r[4] + 0.12), 0.03], [r[3], Y(r[4] + 0.1), 0.04], [r[3], Y(r[4]), 0.12], [r[1], Y(r[2]), 0.1]]))), M.casing, { ...p, crease: 40 });
    const zs = [2.35, 2.0, 1.35, 0.95, 0.6, 0.2], glass = zs.map((z) => { const r = tt(z); return [Q(z), [r[4 - 2], Y(r[3] + 0.1)], [r[4], Y(r[5])], [r[6], Y(r[7])]]; });
    for (const s of [1, -1]) for (let i = 0; i + 1 < glass.length; i++) { const [a, ...A] = glass[i], [b, ...B] = glass[i + 1]; for (let k = 0; k < 2; k++) { const q = [[A[k][0] * s, A[k][1], a], [A[k + 1][0] * s, A[k + 1][1], a], [B[k + 1][0] * s, B[k + 1][1], b], [B[k][0] * s, B[k][1], b]], t = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]; if (s < 0) for (const x of t) x.reverse(); soup(t, M.glass, undefined, node, 50); } if (A[2]) { const r = tt(zs[i]), v = tt(zs[i + 1]); bar([A[2][0] * s, A[2][1], a], [B[2][0] * s, B[2][1], b], 0.08, 0.09, M.plain, p); void r; void v; } bar([A[1][0] * s, A[1][1], a], [B[1][0] * s, B[1][1], b], 0.06, 0.07, M.plain, p); }
    for (let i = 0; i + 1 < glass.length; i++) { const [a, , , A] = glass[i], [b, , , B] = glass[i + 1]; soup([[[A[0], A[1], a], [-A[0], A[1], a], [-B[0], B[1], b]], [[A[0], A[1], a], [-B[0], B[1], b], [B[0], B[1], b]]].map((t) => { const n = V3(t[1]).sub(V3(t[0])).cross(V3(t[2]).sub(V3(t[0]))); return n.y + n.z < 0 ? [...t].reverse() : t; }), M.glass, undefined, node, 50); }
    { const r = glass[4]; bar([-r[3][0], r[3][1] + 0.02, r[0]], [r[3][0], r[3][1] + 0.02, r[0]], 0.1, 0.08, M.pale, p); const f = glass[0]; bar([-0.3, f[3][1], f[0]], [0.3, f[3][1], f[0]], 0.08, 0.1, M.plain, p); }
    // Gunner's place.
    box(0.5, 0.12, 0.55, 0, Y(4.45), Q(0.35), M.seat, p); box(0.5, 0.8, 0.14, 0, Y(4.9), Q(0.05), M.seat, { ...p, turn: [-0.15, 0, 0] }); box(0.16, 0.7, 0.05, 0, Y(5.15), Q(0.2), M.screen, { ...p, turn: [-0.15, 0, 0] }); for (const s of [1, -1]) { box(0.14, 0.24, 0.6, 0.42 * s, Y(4.55), Q(0.7), M.dark, p); box(0.24, 0.18, 0.03, 0.3 * s, Y(4.75), Q(1.2), M.screen, { ...p, turn: [-0.4, -0.3 * s, 0] }); }
    box(1.7, 1.2, 0.05, 0, Y(4.95), Q(0.12), M.dark, p); box(0.3, 0.06, 0.12, 0, Y(5.75), Q(0.3), M.lamp, p);
    // Red edges, roof details, tail.
    for (const s of [1, -1]) { for (const [a, b] of [[1.0, 0.2], [0.2, -0.6], [-0.6, -1.6], [-1.6, -2.7], [-2.7, -3.55]]) { const A = tt(a), B = tt(b), m = (r) => [((r[6] * 0.35 + r[4] * 0.65)) * s, Y(r[7] * 0.35 + r[5] * 0.65) + 0.05]; if (a <= 0.2) bar([...m(A), Q(a)], [...m(B), Q(b)], 0.17, 0.05, M.red, p); }
      box(0.05, 0.16, 0.75, 1.02 * s, Y(4.85), Q(-1.7) , M.dark, { ...p, turn: [0, 0.28 * s, 0] }); }
    turned([[0.32, -0.05], [0.32, 0.06], [0.27, 0.09], [0.22, 0.05], [0, 0.05]], [0, Y(5.78), Q(-1.6)], [0, 1, -0.2], M.pale, node, 20); box(0.36, 0.05, 0.4, 0, Y(5.62), Q(-2.3), M.dark, { ...p, turn: [-0.27, 0, 0] }); box(0.3, 0.45, 0.06, 0, Y(4.78), Q(-3.6), M.dark, p); for (const s of [1, -1]) box(0.09, 0.05, 0.14, 0.13 * s, Y(6.02), Q(-0.65), M.lamp, p);
    // Round shoulders and the two rotary cannons.
    for (const s of [1, -1]) {
      const X = [s, 0, 0], O = [1.12 * s, Y(4.95), Q(-0.3)];
      turned([[1.0, -0.3], [0.98, 0.0], [0.9, 0.1], [0.78, 0.13], [0.74, 0.08]], O, X, M.casing, node, 36); turned([[0.76, 0.05], [0.74, 0.18], [0.66, 0.2], [0.64, 0.12]], O, X, M.steel, node, 36); turned([[0.65, 0.1], [0.62, 0.22], [0.3, 0.26], [0.26, 0.5], [0, 0.5]], O, X, M.dark, node, 28); for (const a of [Math.PI / 2, -Math.PI / 2]) box(0.1, 0.16, 0.5, 1.36 * s, Y(4.95) + Math.sin(a) * 0.52, Q(-0.3), M.pale, p);
      const x = 2.5 * s, y = Y(4.85);
      box(0.5, 0.34, 0.5, 1.85 * s, y, Q(-0.25), M.dark, p); cylinder(0.16, 0.9, 1.75 * s, y, Q(-0.25), M.steel, 'x', p);
      box(0.52, 0.56, 2.3, x - 0.08 * s, y, Q(1.15), M.pale, { ...p, bevel: 0.1 }); slab([[2.2, y - 0.3], [1.9, y + 0.33], [0.3, y + 0.33], [-0.1, y + 0.1], [-0.1, y - 0.3]].map(([z, h]) => [Q(z), h]), x + 0.18 * s, x + 0.55 * s, M.pale, { ...p, bevel: 0.07 }); slab([[1.7, y - 0.18], [1.5, y + 0.2], [0.4, y + 0.2], [0.2, y - 0.18]].map(([z, h]) => [Q(z), h]), x + 0.52 * s, x + 0.6 * s, M.plain, p);
      box(0.4, 0.62, 0.36, x, y, Q(2.42), M.plain, { ...p, bevel: 0.08 }); box(0.62, 0.22, 0.3, x, y, Q(2.15), M.dark, p); lathe([[0, -1.1], [0.2, -1.1], [0.26, -1.0], [0.3, -0.5], [0.3, 0.1], [0, 0.1]], x, y, Q(0) , M.dark, 'z', { ...p, segments: 18 }); for (const z of [-0.2, -0.5, -0.8]) lathe([[0.27, z], [0.33, z + 0.02], [0.33, z + 0.1], [0.27, z + 0.12]], x, y, Q(0), M.plain, 'z', { ...p, segments: 18 });
      bar([x - 0.4 * s, y, Q(-0.45)], [x + 0.05 * s, y, Q(-1.15)], 0.16, 0.42, M.pale, p); box(0.2, 0.08, 0.9, x - 0.1 * s, y + 0.33, Q(1.2), M.dark, p);
      // Three square barrels round a core.
      for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / 3, u = x + Math.cos(a) * 0.2, v = y + Math.sin(a) * 0.2; const t = [0, 0, a]; box(0.15, 0.2, 3.35, u, v, Q(4.2), M.dark, { ...p, bevel: 0.03, turn: t }); box(0.19, 0.24, 0.4, u, v, Q(5.72), M.grey, { ...p, bevel: 0.03, turn: t }); for (const z of [5.65, 5.8]) box(0.21, 0.13, 0.07, u, v, Q(z), M.black, { ...p, turn: t }); box(0.09, 0.12, 0.03, u, v, Q(5.93), M.black, { ...p, turn: t }); }
      cylinder(0.09, 3.0, x, y, Q(4.1), M.black, 'z', { ...p, segments: 10 }); for (const z of [3.2, 4.6]) cylinder(0.3, 0.08, x, y, Q(z), M.plain, 'z', { ...p, segments: 14 });
    }
  };
  const turretTop = group('TurretTop', ...TURRET); buildTurret(turretTop);
  const turretBottom = group('TurretBottom', 0, -3.18, 15.35); turretBottom.rotation.z = Math.PI; buildTurret(turretBottom);
  // Seat of the belly turret, faired into the hull.
  turned([[2.5, 0.35], [2.35, 0.0], [2.1, -0.08], [1.9, -0.02]], [0, -3.24, 15.35], [0, 1, 0], M.plain, root, 36);
  shell([[-1.6, 13.0], [-2.2, 14.2], [-1.2, 13.9], [1.2, 13.9], [2.2, 14.2], [1.6, 13.0], [0.9, 12.3], [-0.9, 12.3]], () => -3.0, () => -3.42, M.pale, { cell: 0.7, round: 0.05 });

  // MARK: Remote turrets under the nose and the tail (the second one looks aft).
  const buildRemote = (node) => {
    const p = { parent: node };
    turned([[0.95, 0.3], [0.92, 0.05], [0.7, 0.0], [0.62, -0.08], [0.6, -0.25], [0, -0.25]], [0, 0, 0], [0, 1, 0], M.pale, node, 36); turned([[0.8, -0.01], [0.8, -0.06], [0.72, -0.08]], [0, 0, 0], [0, 1, 0], M.dark, node, 36);
    const T = [[1.05, 0.22, -0.42, 0.34, -0.6, 0.22, -0.85], [0.75, 0.3, -0.24, 0.45, -0.55, 0.3, -1.05], [0.1, 0.34, -0.14, 0.52, -0.55, 0.36, -1.2], [-0.6, 0.34, -0.14, 0.5, -0.55, 0.34, -1.12], [-1.2, 0.22, -0.3, 0.32, -0.58, 0.2, -0.88]];
    skin(T.map((r) => ring(r[0], mirror([[r[1], r[2], 0.08], [r[3], r[4], 0.14], [r[5], r[6], 0.1]]))), M.pale, { ...p, crease: 35 });
    box(0.3, 0.2, 0.08, 0, -0.66, 1.04, M.lamp, p); box(0.24, 0.22, 0.1, 0, -0.95, 0.88, M.dark, p); box(0.34, 0.08, 0.7, 0, -1.2, 0.15, M.plain, p); for (const x of [-0.12, 0.12]) box(0.06, 0.06, 0.6, x, -1.24, 0.1, M.dark, p);
    for (const s of [1, -1]) {
      bar([0.4 * s, -0.95, 0.72], [0.5 * s, -1.0, 0.1], 0.05, 0.08, M.red, p); bar([0.5 * s, -1.0, 0.1], [0.42 * s, -0.86, -0.7], 0.05, 0.08, M.red, p);
      turned([[0.36, 0], [0.34, 0.08], [0.28, 0.1], [0.12, 0.12], [0.12, 0.5], [0, 0.5]], [0.48 * s, -0.55, 0], [s, 0, 0], M.dark, node, 24); for (const z of [0.2, -0.2]) box(0.3, 0.12, 0.12, 0.72 * s, -0.55, z, M.steel, p);
      const x = 1.1 * s, y = -0.55; box(0.24, 0.3, 1.35, x, y, 0.15, M.steel, { ...p, bevel: 0.06 }); box(0.16, 0.18, 1.0, x, y, 1.1, M.steel, { ...p, bevel: 0.05 }); box(0.26, 0.12, 0.5, x, y, 0.95, M.dark, p); box(0.3, 0.2, 0.4, x - 0.03 * s, y, -0.3, M.plain, p);
      for (const [dy, l] of [[0.05, 2.0], [-0.07, 1.75]]) { lathe([[0, 1.5], [0.055, 1.5], [0.05, 1.5 + l - 0.2], [0.025, 1.5 + l - 0.18], [0.02, 1.5 + l], [0, 1.5 + l]], x, y + dy, 0, M.steel, 'z', { ...p, segments: 8 }); for (let i = 0; i < 6; i++) cylinder(0.07, 0.05, x, y + dy, 1.62 + i * 0.27, M.plain, 'z', { ...p, segments: 8 }); }
    }
  };
  const turretNose = group('TurretNose', 0, -2.95, 21.6); buildRemote(turretNose);
  const turretTail = group('TurretTail', 0, 2.78, -19.1); turretTail.rotation.y = Math.PI; buildRemote(turretTail);
  turned([[1.25, 0.7], [1.22, 0.3], [1.12, 0.22], [0.9, 0.2]], [0, 2.7, -19.1], [0, 1, 0], M.plain, root, 40); turned([[1.05, 0.4], [1.0, 0.1], [0.9, 0.05]], [0, -2.95, 21.6], [0, 1, 0], M.plain, root, 40);

  // MARK: Tail boom: ribbed recess on the flanks, blue-lit slot, track under the boom, open box at the back.
  both((g) => {
    const X = (y, z) => sideAt(y, z), P = (z, y, d = 0) => [X(y, z) + d, y, z];
    const hi = curve([[-7.9, 3.78], [-14, 4.5], [-15.9, 4.15]]), lo = curve([[-7.9, 3.42], [-14, 3.98], [-15.9, 4.1]]);
    for (const [a, b] of [[-8.0, -9.5], [-9.5, -11], [-11, -12.5], [-12.5, -14], [-14, -15.6]]) tile([P(a, lo(a)), P(b, lo(b)), P(b, hi(b)), P(a, hi(a))], [1, 0.3, 0], 0.015, M.dark, g, { deep: 0.1 });
    for (const [a, b, f] of [[-7.9, -14, hi], [-14, -16, hi], [-7.9, -14, lo], [-14, -16, lo]]) bar(P(a, f(a), 0.02), P(b, f(b), 0.02), 0.12, 0.12, M.plain, { parent: g });
    for (let i = 0; i < 6; i++) { const z = -9.1 - i * 1.05; bar(P(z, lo(z), 0.03), P(z - 0.55, hi(z - 0.55), 0.03), 0.09, 0.13, M.plain, { parent: g }); }
    // Inset panel with its lights, hinge plate in front.
    slab([[-7.6, 1.9], [-7.6, 3.25], [-7.85, 3.35], [-7.85, 1.85]], 2.38, 2.5, M.pale, { parent: g }); for (const [z, y] of [[-9.95, 2.3], [-15.2, 3.35]]) box(0.06, 0.3, 0.14, X(y, z) + 0.02, y, z, M.lamp, { parent: g });
    for (let i = 0; i < 9; i++) { const z = -10.2 - i * 0.62, y = 3.05 + i * 0.058; box(0.05, 0.05, 0.26, X(y, z) + 0.01, y, z, M.dark, { parent: g }); }
    const slot = [[2.2, 4.42, -17.25], [2.2, 4.42, -19.05], [2.14, 4.12, -19.1], [2.14, 4.12, -17.2]]; frame([[2.24, 4.52, -17.1], [2.24, 4.52, -19.2], [2.12, 4.0, -19.2], [2.12, 4.0, -17.1]], [1, 0, 0], 0.1, 0.1, M.pale, g); tile(slot, [1, 0, 0], 0.03, M.dark, g); box(0.08, 0.13, 1.6, 2.2, 4.27, -18.15, M.glow, { parent: g });
    slab([[-15.9, 4.2], [-16.7, 3.45], [-16.5, 3.4], [-15.6, 4.15]], 1.9, 2.15, M.plain, { parent: g, bevel: 0.03 });
    // Fin root fairing, ending in the squared lugs at the stern.
    skin([ring(-14.9, [[1.7, 4.95], [1.78, 4.98], [1.86, 4.85], [1.8, 4.75]]), ring(-16.2, [[1.6, 5.2], [2.1, 5.3], [2.3, 5.12], [2.0, 4.75]]), ring(-19.5, [[1.6, 5.15], [2.12, 5.35], [2.45, 5.2], [2.1, 4.8]]), ring(-21.35, [[1.55, 5.0], [2.05, 5.3], [2.42, 5.15], [2.05, 4.65]])], M.hull, { parent: g, crease: 30 });
    bar([1.62, 5.2, -15.2], [2.12, 5.32, -16.2], 0.14, 0.05, M.pale, { parent: g });
    slab([[-20.9, 5.05], [-21.5, 4.95], [-21.5, 3.3], [-21.1, 3.1], [-20.5, 3.5]], 1.28, 1.78, M.pale, { parent: g, bevel: 0.07 }); box(0.24, 0.28, 0.06, 1.53, 3.75, -21.52, M.pale, { parent: g }); box(0.17, 0.2, 0.05, 1.53, 3.75, -21.54, M.amber, { parent: g }); for (let i = 0; i < 4; i++) box(0.05, 0.14, 0.05, 1.38 + i * 0.1, 3.2, -21.3, M.black, { parent: g });
    for (const y of [2.0]) bar([1.75, y - 0.35, -8.0], [1.75, y + 0.02 - 0.35, -8.02], 0.1, 0.1, M.lamp, { parent: g }); 
    // Rails and pale wall under the boom.
    bar([1.0, body(-11.2)[13] - 0.05, -11.2], [0.95, body(-14.8)[13] - 0.05, -14.8], 0.16, 0.12, M.plain, { parent: g }); bar([0.95, body(-14.8)[13] - 0.05, -14.8], [0.92, body(-18)[13] - 0.05, -18], 0.16, 0.12, M.plain, { parent: g });
    for (const [a, b] of [[-11.8, -14.9], [-14.9, -18.0]]) bar([0.5, body(a)[13] - 0.06, a], [0.5, body(b)[13] - 0.06, b], 0.07, 0.07, M.steel, { parent: g });
    bar([1.78, body(-8.2)[11] - 0.1, -8.0], [1.74, body(-8.6)[11] - 0.1, -8.6], 0.12, 0.08, M.lamp, { parent: g });
  });
  for (let i = 0; i < 7; i++) { const z = -12.35 - i * 0.85, s = (body(z - 0.3)[13] - body(z + 0.3)[13]) / 0.6; box(0.72, 0.08, 0.66, 0, body(z)[13] - 0.02, z, M.plain, { turn: [Math.atan(s), 0, 0], bevel: 0.03 }); box(0.6, 0.05, 0.54, 0, body(z)[13] - 0.05, z, M.pale, { turn: [Math.atan(s), 0, 0] }); }
  for (const s of [1, -1]) for (let i = 0; i < 12; i++) { const z = -11.95 - i * 0.5; box(0.05, 0.03, 0.08, 0.6 * s, body(z)[13] - 0.02, z, M.steel); }
  { const y = (z) => body(z)[13]; tile([[1.2, y(-8.3), -8.3], [-1.2, y(-8.3), -8.3], [-1.12, y(-10.75), -10.75], [1.12, y(-10.75), -10.75]], [0, -1, -0.8], 0.06, M.plain, root, { bevel: 0.05 }); for (const x of [-0.75, 0.75]) box(0.1, 0.12, 0.24, x, y(-9.9) - 0.08, -9.9, M.dark, { turn: [0.8, 0, 0] }); }
  // Stern box: bright slats in the hollow, grille facing aft.
  for (let i = 0; i < 6; i++) { const z = -19.0 - i * 0.34, w = body(z)[0] * 1.9; box(w, 0.06, 0.24, 0, body(z)[1] + 0.14, z, M.steel, { turn: [0.18, 0, 0] }); }
  for (let i = 0; i < 6; i++) box(0.95, 0.05, 0.05, 0, 4.82, -18.32 - i * 0.09, M.plain);
  box(2.3, 0.52, 0.1, 0, 4.62, -21.32, M.dark, { bevel: 0.05 }); frame([[-1.15, 4.36, -21.36], [1.15, 4.36, -21.36], [1.22, 4.44, -21.36], [1.22, 4.82, -21.36], [1.15, 4.9, -21.36], [-1.15, 4.9, -21.36], [-1.22, 4.82, -21.36], [-1.22, 4.44, -21.36]], [0, 0, -1], 0.07, 0.08, M.pale);
  for (const y of [4.52, 4.63, 4.74]) { box(1.3, 0.035, 0.05, 0, y - 0.03, -21.42, M.steel); for (const s of [1, -1]) box(0.36, 0.035, 0.05, 0.86 * s, y + 0.03, -21.42, M.steel); } for (let i = 0; i < 6; i++) box(0.24, 0.12, 0.05, -0.85 + i * 0.34, 4.24, -21.3, M.steel);
  turned([[1.12, 0.6], [1.15, 0.2], [1.08, 0.05], [1.08, -0.3]], [0, 3.6, -20.1], [0, 1, 0], M.plain, root, 36);

  // MARK: Tail fins, in the plane of the fin: metres along the span, z.
  const RISE = Math.atan2(2.12, 4.95), ROOT = [2.15, 5.18];
  const fins = [];
  both((g) => {
    const f = new THREE.Group(); f.position.set(ROOT[0], ROOT[1], 0); f.rotation.z = RISE; g.add(f); fins.push(f);
    const U = (x) => (x - ROOT[0]) / Math.cos(RISE), O = (...q) => q.map(([x, z]) => [U(x), z]), p = { parent: f };
    const thick = (u, z) => 0.13 - (u / 5.4) * 0.05;
    shell(O([2.1, -16.55], [2.5, -16.9], [6.85, -21.3], [7.02, -21.7], [7.02, -24.0], [6.6, -23.9], [6.5, -22.7], [2.45, -19.85], [2.4, -21.1], [2.1, -21.1]), thick, (u, z) => -thick(u, z), M.fin, { ...p, cell: 0.9, round: 0.08 });
    shell(O([2.5, -19.75], [2.52, -21.15], [2.75, -21.55], [6.25, -24.25], [6.48, -24.1], [6.48, -22.75]), (u, z) => thick(u, z) - 0.03, (u, z) => -thick(u, z) + 0.03, M.fin, { ...p, cell: 0.9, round: 0.05 });
    // Hinge tube, its actuators, tip rail with a lamp.
    for (const h of [0.1, -0.1]) { const a = O([2.6, -19.95])[0], b = O([6.45, -22.72])[0]; bar([a[0], h, a[1]], [b[0], h, b[1]], 0.14, 0.1, M.plain, p); }
    for (const x of [3.2, 4.1, 5.1, 6.05]) { const z = -20.38 - (x - 3.2) * 0.72, u = U(x); bar([u + 0.35, 0.13, z + 0.7], [u - 0.12, 0.13, z - 0.3], 0.1, 0.09, M.plain, p); cylinder(0.1, 0.3, u, 0.1, z, M.pale, 'z', { ...p, segments: 10 }); bar([u + 0.35, -0.13, z + 0.7], [u - 0.12, -0.13, z - 0.3], 0.08, 0.07, M.plain, p); }
    const tip = U(7.05); slab([[-21.55, -0.12], [-21.9, 0.12], [-25.1, 0.12], [-25.4, 0.04], [-25.4, -0.06], [-25.1, -0.12], [-23.8, -0.16]], tip - 0.06, tip + 0.16, M.pale, { ...p, bevel: 0.05 }); bar([tip + 0.02, 0.02, -21.5], [tip + 0.13, 0.02, -22.2], 0.12, 0.1, M.lamp, p); box(0.04, 0.05, 1.8, tip + 0.16, 0.05, -23.2, M.dark, p);
  });

  // MARK: Belly: the troop hull, hollow behind the ramp.
  const bottom = curve([[13.9, -2.2], [11.25, -5.7], [11.0, -5.82], [-1.4, -5.9], [-7.55, -1.86]]);
  const slope = Math.atan2(-1.86 + 5.9, 7.55 - 1.4), HINGE = [-5.9, -1.4], DOOR = 1.36, ROOMTOP = -2.05;
  const flank = curve([[-1.4, 3.1], [-2.2, 4.05], [-5.3, 3.1], [-5.9, 2.8]]); // half width against y, amidships
  const wide = curve([[13.9, 0.72], [12, 0.8], [9, 0.92], [5, 0.94], [2, 1.02], [-2, 1.04], [-5, 0.93], [-7.55, 0.7]]);
  const bellyZ = [13.9, 13, 12.1, 11.25, 11.0, 10, 9.02, 9.0, 7.5, 6, 4, 2, 0, -1.4, -2.5, -4, -5.5, -6.8, -7.5];
  skin(bellyZ.map((z) => {
    const w = wide(z), b = bottom(z), open = z <= 9.0, side = Math.max(b + 0.55, -5.3), roof = open ? Math.max(ROOMTOP, b + 0.1) : b;
    return ring(z, mirror([[1.2, -1.35, 0.02], [3.05 * w, -1.38, 0.1], [flank(Math.max(-2.2, b + 0.8)) * w, Math.max(-2.2, b + 0.75), 0.25], [Math.max(1.75, flank(side) * w), side, 0.25], [Math.max(1.6, flank(side) * w - 0.8), b, 0.2], [DOOR + 0.05, b, 0.01], [DOOR, open ? roof : b, 0.01]].map((q) => q)));
  }), M.hull, { crease: 30 });
  // Floor plate under the room.
  shell([[-DOOR - 0.1, 9.05], [DOOR + 0.1, 9.05], [DOOR + 0.1, HINGE[1]], [-DOOR - 0.1, HINGE[1]]], (x, z) => bottom(z) + 0.22, (x, z) => bottom(z) - 0.01, M.hull, { cell: 0.9, round: 0 });
  // Under the belly: grooved plate, round hatch, square hatch, frame of the ramp, feet and lamps.
  for (const x of [-1.5, -0.69, 0.69, 1.5]) { box(0.36, 0.07, 3.2, x, bottom(6.7) - 0.03, 6.75, M.pale); for (const d of [-0.1, 0.1]) box(0.07, 0.05, 2.7, x + d, bottom(6.6) - 0.06, 6.7, M.black); }
  turned([[1.5, 0], [1.48, 0.05], [1.34, 0.08], [1.26, 0.05], [1.22, 0.1], [1.1, 0.12], [0.75, 0.12], [0.72, 0.18], [0.62, 0.2], [0.55, 0.14], [0.35, 0.16], [0.16, 0.24], [0, 0.25]], [0, bottom(3.5), 3.5], [0, -1, 0], M.pale, root, 36); turned([[1.345, 0.082], [1.255, 0.082]], [0, bottom(3.5), 3.5], [0, -1, 0], M.black, root, 36);
  tile([[-0.78, bottom(1.8), 1.8], [0.78, bottom(1.8), 1.8], [0.78, bottom(0), 0.0], [-0.78, bottom(0), 0.0]], [0, -1, 0], 0.05, M.plain, root, { bevel: 0.03 }); tile([[-0.66, bottom(1.6), 1.6], [0.66, bottom(1.6), 1.6], [0.66, bottom(0.2), 0.2], [-0.66, bottom(0.2), 0.2]], [0, -1, 0], 0.08, M.pale, root, { bevel: 0.03 });
  both((g) => {
    const y = bottom;
    bar([1.63, y(4) - 0.01, 4.0], [1.63, y(-1.4) - 0.01, -1.4], 0.06, 0.04, M.cream, { parent: g }); bar([1.55, y(-1.4) - 0.01, -1.4], [1.55, y(-7.3) - 0.01, -7.3], 0.06, 0.05, M.cream, { parent: g });
    shell([[0.2, 11.0], [2.0, 11.0], [2.0, 9.45], [0.2, 9.45]], () => -5.7, (x, z) => y(z) - 0.035, M.pale, { parent: g, cell: 1, round: 0.03 }); for (const z of [7.7, 3.0, -1.0]) box(0.12, 0.07, 0.42, 1.98, y(z) - 0.02, z, M.dark, { parent: g }); box(0.12, 0.06, 0.45, 2.05, y(-2.1) - 0.02, -2.1, M.lamp, { parent: g, turn: [slope, 0, 0] });
    // Skid rail at the rear corner, slanted cheek fairings with their light bars.
    const rail = [2.0, -1.3, -2.6, -4.2].map((z) => [2.28 * wide(z), y(z) - 0.02, z]); for (let i = 0; i + 1 < rail.length; i++) bar(rail[i], rail[i + 1], 0.12, 0.1, M.plain, { parent: g });
    slab([[12.9, -1.9], [12.5, -2.5], [11.9, -2.72], [8.5, -2.75], [8.2, -1.9]], 3.15, 3.46, M.hull, { parent: g, bevel: 0.09 }); bar([3.45, -2.32, 12.1], [3.5, -2.35, 10.4], 0.05, 0.12, M.pale, { parent: g }); bar([3.5, -2.35, 10.4], [3.62, -2.6, 8.2], 0.05, 0.1, M.pale, { parent: g }); bar([3.3, -2.5, 12.45], [3.16, -4.7, 11.65], 0.06, 0.06, M.lamp, { parent: g }); box(0.16, 0.24, 0.12, 3.35, -2.1, 12.65, M.amber, { parent: g });
  });
  frame([[-1.75, bottom(8.4), 8.45], [1.75, bottom(8.4), 8.45], [1.75, bottom(5.2), 5.2], [-1.75, bottom(5.2), 5.2]], [0, -1, 0], 0.08, 0.04, M.pale);
  bar([-1.55, bottom(-7.35) - 0.01, -7.35], [1.55, bottom(-7.35) - 0.01, -7.35], 0.06, 0.05, M.cream);
  both((g) => { slab([[-7.4, -1.9], [-7.7, -1.7], [-8.4, -0.9], [-8.2, -0.6], [-7.2, -1.5]], 1.3, 1.75, M.plain, { parent: g, bevel: 0.05 }); });

  // MARK: Ramp and the room behind it.
  const ramp = group('Ramp', 0, HINGE[0], HINGE[1]);
  {
    const L = 7.2, r = new THREE.Group(); r.rotation.x = slope; ramp.add(r); // −Z runs up along the slope
    const p = { parent: r }, w = DOOR - 0.02;
    box(w * 2, 0.14, L, 0, 0.05, -L / 2 - 0.02, M.plain, { ...p, bevel: 0.03 }); box(w * 1.6, 0.05, L - 0.6, 0, 0.13, -L / 2, M.pale, p); for (let i = 0; i < 20; i++) box(w * 1.5, 0.03, 0.06, 0, 0.165, -0.45 - i * 0.33, M.dark, p);
    for (const [a, b] of [[0.75, 2.05], [2.2, 4.1], [4.25, 5.4]]) box(1.75, 0.05, b - a, 0, -0.03, -(a + b) / 2, M.plain, { ...p, bevel: 0.02 }); for (const z of [2.12, 4.17, 5.48]) box(1.8, 0.05, 0.06, 0, -0.045, -z, M.steel, p);
    for (const s of [1, -1]) { box(0.13, 0.08, 1.6, 1.18 * s, -0.04, -2.6, M.black, p); for (const z of [1.65, 3.55]) box(0.08, 0.05, 0.16, 1.18 * s, -0.04, -z, M.amber, p); box(0.1, 0.2, L - 0.3, (w - 0.07) * s, 0.2, -L / 2, M.dark, p); turned([[0.1, 0], [0.08, 0.03], [0, 0.03]], [1.15 * s, -0.02, -0.25], [0, -1, 0], M.dark, r, 12); tile([[0.62 * s, -0.02, -0.9], [0.8 * s, -0.02, -1.15], [0.44 * s, -0.02, -1.15]], [0, -1, 0], 0.02, M.lamp, r); }
    box(1.2, 0.05, 0.12, 0, -0.03, -6.6, M.pale, p); bar([-w, 0.06, -L], [w, 0.06, -L], 0.1, 0.1, M.steel, p); cylinder(0.09, w * 2, 0, 0.05, 0, M.steel, 'x', p);
  }
  // Room: floor grating, walls with bunks and lockers, inner door, lamps.
  box(2.66, 0.04, 10.2, 0, -5.66, 3.8, M.dark); for (let i = 0; i < 12; i++) box(2.3, 0.025, 0.07, 0, -5.63, 8.4 - i * 0.85, M.pale);
  box(2.64, 3.4, 0.08, 0, -3.85, 8.9, M.room); box(1.05, 2.3, 0.1, 0, -4.5, 8.83, M.plain, { bevel: 0.04 }); box(0.8, 2.0, 0.06, 0, -4.55, 8.77, M.pale, { bevel: 0.03 }); box(0.5, 0.07, 0.05, 0, -3.25, 8.76, M.lamp); box(2.64, 0.08, 16, 0, ROOMTOP - 0.06, 1.2, M.room);
  both((g) => {
    box(0.06, 3.5, 10.3, DOOR - 0.05, -3.85, 3.75, M.room, { parent: g });
    for (let i = 0; i < 6; i++) { const z = 8.3 - i * 1.75; box(0.14, 3.4, 0.14, DOOR - 0.12, -3.85, z, M.plain, { parent: g }); box(0.05, 0.05, 1.0, DOOR - 0.16, -2.25, z - 0.87, M.lamp, { parent: g }); }
    for (const z of [6.55, 4.8]) { for (const y of [-5.0, -3.7]) { box(0.3, 0.1, 1.5, DOOR - 0.22, y, z - 0.87 + 0.87, M.seat, { parent: g }); } } for (const z of [3.05, 1.3]) for (const d of [-0.36, 0.36]) box(0.12, 2.4, 0.66, DOOR - 0.13, -4.3, z + d, M.pale, { parent: g, bevel: 0.03 });
    bar([DOOR - 0.2, -2.5, 8.6], [DOOR - 0.2, -2.5, -1.2], 0.08, 0.08, M.steel, { parent: g }); box(0.06, 0.4, 0.3, DOOR - 0.12, -4.2, -0.9, M.screen, { parent: g }); box(0.1, 0.1, 0.4, DOOR - 0.1, -2.4, -2.6, M.lamp, { parent: g });
  });

  // MARK: Landing gear: four splayed legs folding along the ship, and their doors.
  const gears = [], doors = [];
  const wheel = (parent, x, y, z, r, w) => { lathe([[0, -w / 2], [r * 0.55, -w / 2], [r * 0.6, -w * 0.4], [r * 0.9, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.9, w / 2], [r * 0.6, w * 0.4], [r * 0.55, w / 2], [0, w / 2]], x, y, z, M.rubber, 'x', { parent, segments: 22 }); cylinder(r * 0.5, w * 1.06, x, y, z, M.pale, 'x', { parent, segments: 14 }); };
  const SPLAY = 0.3, LEG = [[2.35, -4.25, 7.0], [2.6, -4.1, -1.9]];
  LEG.forEach(([x, y, z], k) => {
    for (const s of [1, -1]) {
      const leg = group(`Gear_${s > 0 ? 'R' : 'L'}${k ? 'B' : 'F'}`, x * s, y, z), p = { parent: leg }, r = k ? 0.3 : 0.42;
      leg.userData.splay = SPLAY * s; leg.rotation.z = leg.userData.splay;
      // Straight down in the leg's axes; the wheels stand upright once splayed.
      const L = (y - GROUND - r) / Math.cos(SPLAY), foot = new THREE.Group(); foot.position.set(0, -L, 0); foot.rotation.z = -leg.userData.splay; leg.add(foot);
      const q = { parent: foot };
      cylinder(0.15, 0.75, 0, 0, 0, M.steel, 'x', p); box(0.42, 0.5, 0.42, 0, -0.12, 0, M.pale, { ...p, bevel: 0.08 }); cylinder(0.19, L * 0.6, 0, -L * 0.36, 0, M.pale, 'y', { ...p, segments: 18 }); cylinder(0.12, L * 0.5, 0, -L * 0.72, 0, M.steel, 'y', { ...p, segments: 16 }); cylinder(0.23, 0.12, 0, -L * 0.62, 0, M.dark, 'y', { ...p, segments: 18 });
      for (const d of [0.26, -0.26]) bar([d, -0.15, 0.05], [d * 0.45, -L * 0.6, 0.12], 0.08, 0.12, M.plain, p); bar([0, -L * 0.5, 0.18], [0, -L * 0.72, 0.4], 0.14, 0.07, M.dark, p); bar([0, -L * 0.72, 0.4], [0, -L * 0.94, 0.16], 0.14, 0.07, M.dark, p); box(0.22, 0.1, 0.08, 0, -L * 0.3, 0.2, M.lamp, p);
      if (k) { box(0.24, 0.26, 1.0, 0, 0.02, 0, M.pale, { ...q, bevel: 0.06 }); for (const e of [0.42, -0.42]) { cylinder(0.05, 0.75, 0, 0, e, M.steel, 'x', { ...q, segments: 10 }); for (const d of [1, -1]) wheel(foot, 0.29 * d, 0, e, r, 0.24); } } else { for (const d of [1, -1]) box(0.08, 0.62, 0.28, 0.26 * d, 0.16, 0, M.pale, { ...q, bevel: 0.03 }); box(0.6, 0.12, 0.3, 0, 0.5, 0, M.pale, q); cylinder(0.07, 0.62, 0, 0, 0, M.steel, 'x', { ...q, segments: 10 }); wheel(foot, 0, 0, 0, r, 0.36); }
      gears.push([leg, k]);
    }
  });
  // Doors on the slanted flank, hinged along their upper edge; a dark bay shows behind once open.
  for (const [k, z0, z1] of [[0, 7.35, 3.95], [1, 1.45, -2.35]]) {
    const near = Math.max(wide(z0), wide(z1), wide((z0 + z1) / 2)), top = [flank(-2.75) * near, -2.75], end = [flank(-5.2) * near, -5.2], w = Math.hypot(top[0] - end[0], top[1] - end[1]), tilt = Math.atan2(top[0] - end[0], top[1] - end[1]);
    for (const s of [1, -1]) {
      const m = new THREE.Group(); m.scale.x = s; root.add(m);
      const d = 0.04; tile([[top[0] + d * 0.4, top[1] - 0.1, z0 - 0.08], [end[0] + d * 0.4, end[1] + 0.1, z0 - 0.08], [end[0] + d * 0.4, end[1] + 0.1, z1 + 0.08], [top[0] + d * 0.4, top[1] - 0.1, z1 + 0.08]], [1, -0.3, 0], 0.01, M.black, m, { deep: 0 });
      const node = group(`GearDoor_${s > 0 ? 'R' : 'L'}${k ? 'B' : 'F'}`, (top[0] + 0.06) * s, top[1], (z0 + z1) / 2), h = new THREE.Group(); h.rotation.z = -tilt * s; node.add(h);
      box(0.07, w, z0 - z1, 0.02 * s, -w / 2, 0, M.hull, { parent: h, bevel: 0.025 }); box(0.05, w * 0.75, (z0 - z1) * 0.85, -0.03 * s, -w / 2, 0, M.dark, { parent: h }); for (const e of [-1.2, 0, 1.2]) box(0.12, 0.12, 0.26, 0, -0.03, e, M.pale, { parent: h });
      doors.push([node, 62 * s]);
    }
  }

  // Baked with the ramp and doors open and the legs down, so that the light gets in.
  const reach = 7.2, drop = HINGE[0] - GROUND, OPEN = -((slope * 180) / Math.PI + (Math.asin(drop / reach) * 180) / Math.PI);
  ramp.rotation.x = (OPEN * Math.PI) / 180;
  for (const [d, turn] of doors) d.rotation.z = (turn * Math.PI) / 180;
  console.log(`angles : Ramp ${OPEN.toFixed(1)}`);
  const remote = [turretNose, turretTail];
  bake(THREE, root, {
    moving: ['Ramp', ...arms.map((n) => n.name), turretTop.name, turretBottom.name, ...remote.map((n) => n.name), ...gears.map(([n]) => n.name), ...doors.map(([n]) => n.name)],
    share: { Arm_LU: 'Arm_RU', Arm_LD: 'Arm_RD', TurretBottom: 'TurretTop', TurretTail: 'TurretNose' },
    keep: (x, y, z) => (Math.abs(x) < DOOR + 0.1 && z < 9.1 && z > -7.5 && y < -1.9 && y > bottom(z) + 0.05) || (Math.abs(x) < 1.05 && z > 21.5 && z < 24.3 && y > -1.45),
    noShadow: ['Glass', 'Lamp', 'Screen', 'EngineGlow', 'IntakeGlow'],
    maxEdge: 2.4,
    uv: (material, p, n) => {
      const l = Math.hypot(...n) || 1, up = n[1] / l, ax = Math.abs(p[0]), blank = uvAt(1980, 1580);
      if (material.name === 'Fin') return sheetFin(ax, p[2]);
      if (material.name === 'Arm') {
        const d = p[1] - HUB[1], out = up * Math.sign(d);
        if (Math.abs(n[2] / l) > 0.8) return blank;
        return out > 0.75 ? sheetArmTop(ax - HUB[0], p[2]) : out < -0.6 ? blank : sheetArm(Math.abs(d), p[2]);
      }
      if (material.name !== 'Hull') return [0, 0];
      if (Math.abs(n[2] / l) > 0.88) return blank; // faces across the ship: plain paint
      if (p[2] < -5.2 && p[2] > -7.3 && ax > 3 && p[1] < 2.8) return blank; // round shoulder of the nacelle
      if (up > 0.55 || (up > 0.2 && p[2] < -3.5 && p[1] > 3.3 && ax < 3)) return sheetTop(p[0], p[2]);
      if (up < -0.6) return sheetBelow(p[0], p[2]);
      return sheetSide(p[1], p[2]);
    },
  });
  // Back to flight: legs folded (front ones aft, rear ones forward), doors and ramp shut.
  for (const [leg, k] of gears) leg.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), leg.userData.splay).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), ((k ? -1 : 1) * Math.PI) / 2));
  for (const [d] of doors) d.rotation.z = 0;
  ramp.rotation.x = 0;
  for (const o of [...arms, ...gears.map(([n]) => n)]) o.userData = {};
  return root;
}
