// Original Aegis Sabre, modelled by hand from public reference views (above, below, port, front, rear and
// landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 24.6 × 25 × 4.3 m in flight.
// Named nodes for the app: "Canopy" (hinged at its rear edge), "RampDoor" + "Ramp" + "Ramp_Top" (hatch on the
// port cheek and the two halves of the boarding ladder, stored across the nose), "Gear_F/R/L" and "GearDoor_*"
// (stored = as built). Materials named "EngineGlow" light up with engine power.

import { detailKit, bake, curve, rounded, clamp } from '../asgard/detail.js';
import { panelTexture } from '../asgard/asgard.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Measures: 2560 px wide views, corrected for the camera's distance (nose at z = 12.46, fin tips at −12.1).
// Above 54.4 px a metre at the axis; port 96.9; front 9968 / (97.8 − z). Every outline below is in metres.

// MARK: - Shared shapes

/** Outer wing: s runs along the leading edge from its root, c across it toward the tail. */
const WING = { x: 7.6, z: -1.9, dx: 0.627, dz: -0.779 };
const wingSC = (x, z) => { const a = x - WING.x, b = z - WING.z; return [a * WING.dx + b * WING.dz, a * WING.dz - b * WING.dx]; };
const wingXZ = (s, c) => [WING.x + s * WING.dx + c * WING.dz, WING.z + s * WING.dz - c * WING.dx];
const wingY = (x) => (x > 7.4 ? -0.47 - (x - 7.8) * 0.305 : -0.348 - (x - 7.4) * 0.05);

// MARK: - Markings: one drawn sheet: half the ship from above and from below, its side, the outer wing twice

const SHEET = 2048;
const K = 78; // pixels a metre
const KW = 98; // the same on the outer wing
const ROW = { top: 2, below: 676, side: 1350, wing: 1718 };
const FRONT_Z = 12.6, TOP_Y = 2.56;
const along = (z) => ((FRONT_Z - z) * K) / SHEET;
const sheetTop = (x, z) => [along(z), 1 - (ROW.top + Math.abs(x) * K) / SHEET];
const sheetBelow = (x, z) => [along(z), 1 - (ROW.below + Math.abs(x) * K) / SHEET];
const sheetSide = (y, z) => [along(z), 1 - (ROW.side + (TOP_Y - y) * K) / SHEET];
const sheetWing = (x, z, up) => { const [s, c] = wingSC(Math.abs(x), z); return [((up ? 0 : 950) + (s + 1.1) * KW) / SHEET, 1 - (ROW.wing + 2 + clamp(c, 0, 3.3) * KW) / SHEET]; };
const PLAIN = [0.988, 0.012], PLAIN_DARK = [0.956, 0.012];

const GREY = '#8b8c87', LIGHT = '#9d9e98', DARK = '#4a4845', COAL = '#33322f', RED = '#b02a26', WHITE = '#dcdacf', METAL = '#a9a9a4';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(11);
  g.fillStyle = GREY;
  g.fillRect(0, 0, SHEET, SHEET);
  const path = (p, close = true) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); if (close) g.closePath(); };
  const fill = (color, ...p) => { path(p); g.fillStyle = color; g.fill(); };
  const line = (color, w, ...p) => { path(p, false); g.lineWidth = w; g.strokeStyle = color; g.lineJoin = 'round'; g.stroke(); };
  const seam = (...p) => { line('rgba(18,18,16,0.7)', 0.018, ...p); g.save(); g.translate(-0.012, 0.012); line('rgba(230,230,220,0.28)', 0.009, ...p); g.restore(); };
  const loop = (...p) => seam(...p, p[0]);
  const rim = (color, w, ...p) => line(color, w, ...p, p[0]);
  const rect = (color, a0, a1, b0, b1) => fill(color, [a0, b0], [a1, b0], [a1, b1], [a0, b1]);
  const hatch = (a0, a1, b0, b1) => loop([a0, b0], [a1, b0], [a1, b1], [a0, b1]);
  const tri = (a, b, s = 0.07) => fill(WHITE, [a + s, b], [a - s, b - s], [a - s, b + s]);
  const slot = (a, b, l = 0.3) => { rect('#1d1c1a', a, a - l, b, b + 0.04); };
  const wear = (a0, a1, b0, b1, n) => {
    for (let i = 0; i < n; i++) {
      const w = 0.25 + rnd() * 1.5, h = 0.12 + rnd() * 0.6;
      g.fillStyle = rnd() < 0.5 ? `rgba(20,20,18,${0.02 + rnd() * 0.05})` : `rgba(235,235,225,${0.015 + rnd() * 0.045})`;
      g.fillRect(a1 + rnd() * (a0 - a1) - w / 2, b0 + rnd() * (b1 - b0), w, h);
    }
    for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(240,240,230,0.25)'; g.fillRect(a1 + rnd() * (a0 - a1), b0 + rnd() * (b1 - b0), 0.02 + rnd() * 0.09, 0.012); }
  };
  /** Draws in [z, second axis] metres, clipped to one row of the sheet. */
  const view = (y, height, flip, draw) => {
    g.save();
    g.beginPath(); g.rect(0, y, SHEET, height); g.clip();
    g.setTransform(-K, 0, 0, flip ? -K : K, FRONT_Z * K, flip ? y + TOP_Y * K : y);
    draw();
    g.restore();
  };

  // Seen from above: [z, x].
  view(ROW.top, 672, false, () => {
    // Dark back from the nose to the sensor bay.
    fill(DARK, [12.6, 0], [12.6, 0.8], [11, 1], [9, 1.22], [8.2, 1.1], [7, 0.98], [4, 0.9], [2.6, 0.86], [1.7, 0.98], [0.7, 1.2], [-1.8, 1.3], [-9, 1.3], [-9, 0]);
    seam([9.0, 0], [9.0, 0.45], [8.2, 0.52], [7.9, 0.3], [7.9, 0]); seam([8.95, 0.5], [8.9, 1.1]); seam([7.1, 0], [7.1, 0.9]); seam([9.6, 0.4], [9.3, 0.9], [7.1, 0.75]); seam([3.55, 0], [3.55, 0.85]);
    rect('#2e2d2a', 5.6, 3.6, 0, 0.3); hatch(5.6, 3.6, 0, 0.3); fill('#2e2d2a', [3.0, 0], [3.0, 0.27], [1.7, 0.4], [1.7, 0]); rect('#5a5855', 3.55, 3.0, 0, 0.42);
    rect('#24231f', 8.55, 8.3, 0.03, 0.14); 
    // Shoulders: red mouth, thruster marks, hatches.
    fill(RED, [8.5, 1.24], [8.5, 1.9], [6.6, 2.4], [6.75, 2.05], [7.08, 1.95], [7.08, 1.02]);
    for (const [a, b] of [[6.42, 6.28], [5.42, 5.56]]) rim(WHITE, 0.022, [a, 1.22], [a, 1.48], [b, 1.4], [b, 1.3]);
    seam([4.18, 0.9], [4.18, 2.3]); seam([5.15, 1.05], [4.9, 1.6], [3.6, 1.6], [3.6, 1.05]); hatch(4.5, 4.2, 1.08, 1.55); rect(LIGHT, 4.5, 4.2, 1.12, 1.5);
    for (const [z, x] of [[6.75, 1.1], [6.4, 1.1], [6.75, 1.55], [6.4, 1.55], [4.7, 1.1], [4.7, 1.55]]) slot(z, x, 0.1);
    seam([2.66, 1.05], [2.6, 1.3], [1.0, 1.62], [0.4, 1.4]); seam([2.7, 2.1], [0.9, 2.6], [0.1, 2.62], [-2.1, 1.62], [-5, 1.55]);
    // Engine cover.
    fill(METAL, [2.2, 2.5], [2.2, 4.62], [1.76, 4.62], [1.76, 2.5]); fill('#2a2927', [2.72, 2.2], [2.72, 4.7], [2.2, 4.7], [2.2, 2.2]);
    rim(WHITE, 0.022, [2.62, 3.88], [2.62, 4.42], [2.25, 4.42], [2.25, 3.88]); tri(2.1, 3.9); tri(2.1, 4.4);
    hatch(1.7, 1.3, 3.0, 3.95); seam([0.93, 2.7], [0.93, 3.85], [0.75, 3.95], [0, 3.95], [-2.2, 3.1], [-5.6, 3.05]); seam([-2.72, 1.4], [-2.72, 3.4]);
    // Wing glove: dark panel, its white outlines, vortex marks; red lines.
    fill(DARK, [0.0, 4.5], [-1.9, 5.98], [-3.4, 5.98], [-6, 5.5], [-10, 5], [-10, 3.42], [-5.7, 3.55], [-2.6, 3.72], [-2.1, 3.8]);
    rim('#c9c7bc', 0.024, [-0.95, 4.38], [-1.5, 4.85], [-1.8, 4.9], [-2.85, 4.9], [-2.88, 4.5], [-4.12, 4.05], [-4.12, 3.74], [-2.3, 3.85], [-0.95, 4.28]);
    line('#c9c7bc', 0.03, [-0.45, 4.4], [-1.1, 4.95], [-1.4, 5.05], [-2.8, 5.08], [-3.5, 5.5]); tri(-0.6, 4.42); tri(-0.95, 4.7); tri(-2.3, 5.85);
    for (let i = 0; i < 9; i++) { const t = i / 8; line('#15140f', 0.035, [-0.18 - t * 1.75, 4.5 + t * 1.32], [-0.3 - t * 1.75, 4.42 + t * 1.32]); }
    line(RED, 0.085, [-2.72, 1.3], [-2.72, 3.38], [0.42, 4.5], [0.5, 4.66], [0.4, 4.82], [-1.2, 6.02], [-1.5, 6.12], [-3.4, 6.12]);
    seam([-5.7, 3.0], [-5.7, 3.5]); slot(-3.65, 3.55, 1.0);
    // Glove skin: lit facet, outlines, dark leading edge.
    fill(LIGHT, [3.3, 5.7], [2.6, 5.7], [0.3, 7.3], [-1.9, 7.3], [-1.1, 8.4], [-0.2, 8.4]);
    fill(DARK, [3.4, 5.75], [2.95, 5.95], [-0.15, 8.1], [-0.55, 8.1], [-1.6, 7.6], [-1.1, 8.5], [-0.1, 8.5]);
    line('#c9c7bc', 0.02, [2.0, 4.78], [0.2, 6.2], [-0.9, 6.95], [-1.7, 6.95], [-1.95, 6.78], [-1, 6.75], [-0.6, 6.6]); line(WHITE, 0.045, [0.85, 5.68], [-0.25, 6.52]); rect(WHITE, 1.8, 1.3, 4.68, 4.72);
    rim('#c9c7bc', 0.024, [0.55, 5.55], [-0.4, 6.28], [-0.56, 6.1], [0.2, 5.25]); line(WHITE, 0.045, [0.2, 5.25], [-0.45, 5.95]);
    // Canard plate.
    fill(LIGHT, [5.55, 3.0], [5.55, 3.45], [5.35, 3.4], [5.35, 3.05]); rim(WHITE, 0.022, [5.6, 2.95], [5.6, 3.42], [5.43, 3.32], [5.43, 3.0]); seam([7.3, 2.25], [6.1, 2.9], [6.05, 3.2], [3.6, 4.95]); seam([6.4, 2.1], [6.3, 2.35], [5.4, 2.7], [3.85, 2.2]); slot(5.35, 3.72, 0.02); tri(5.4, 2.45, 0.05);
    for (const [a, b] of [[7.1, 2.42], [5.2, 3.82], [4.3, 4.45]]) line('#1d1c1a', 0.03, [a, b], [a - 0.32, b + (b < 3 ? 0.13 : 0.24)]);
    // Fins and booms.
    seam([-9.65, 1], [-9.65, 3.7]); wear(12, -12, 0, 8.4, 190);
  });

  // Seen from below: [z, x].
  view(ROW.below, 672, false, () => {
    fill(DARK, [12.6, 0], [12.6, 0.8], [11, 1.05], [7, 1.1], [5, 1.42], [2.6, 1.65], [2.9, 2.05], [-3.8, 2.1], [-5, 2.0], [-9, 1.9], [-9, 0]);
    // Nose gear door with its three bands, access panels.
    for (let i = 0; i < 3; i++) for (const [a, b] of [[0.03, 0.28], [0.3, 0.56]]) rect(WHITE, 8.3 - i * 0.12, 8.22 - i * 0.12, a, b);
    line(WHITE, 0.03, [5.25, 0.12], [5.08, 0.12], [5.08, 0.36]); seam([7.3, 0.6], [7.3, 0]); hatch(4.75, 2.4, 0, 0.94); seam([3.28, 0], [3.28, 0.75], [2.4, 0.75]); rect(WHITE, 4.7, 4.24, 0.56, 0.69); line('#c9c7bc', 0.025, [4.15, 0], [4.05, 0.12], [3.9, 0.1], [3.4, -0.4]);
    // Belly: stripes, ribs, arrows, long white outline.
    line('#c9c7bc', 0.03, [1.75, 1.02], [1.9, 1.02], [1.9, 0.72], [1.76, 0.72], [1.76, 0]);
    for (const x of [0.32, 0.72]) for (let i = 0; i < 3; i++) rect('#1c1b19', 1.62 - i * 0.1, 1.58 - i * 0.1, x, x + 0.32);
    for (const [a, n] of [[0.42, 3], [-2.12, 8]]) for (let i = 0; i < n; i++) rect(WHITE, a - i * 0.125, a - 0.08 - i * 0.125, n > 3 ? 0.1 : 0.6, n > 3 ? 0.55 : 0.92);
    for (const z of [0.62, -0.68, -1.98]) { fill(WHITE, [z + 0.05, 1.03], [z - 0.05, 1.03], [z, 0.96]); fill(WHITE, [z + 0.05, 0.86], [z - 0.05, 0.86], [z, 0.93]); }
    seam([0.72, 0.55], [-3.1, 0.55]); seam([0.72, 0.03], [-3.1, 0.03]); seam([0.6, 0.92], [-2.1, 0.92], [-2.5, 0.66], [-3.1, 0.66]);
    line(WHITE, 0.035, [2.0, 1.98], [2.2, 1.9], [2.0, 1.55], [1.7, 1.52], [1.35, 1.8], [-2.7, 1.83], [-3.05, 1.5], [-3.3, 1.5], [-3.45, 1.95]); rect(WHITE, -0.05, -0.15, 1.65, 1.73); rect(WHITE, -0.21, -0.31, 1.65, 1.73); rect(WHITE, -0.37, -0.47, 1.65, 1.73);
    seam([-3.1, 0], [-3.1, 1.3]);
    // Canard plate and outer glove.
    rim(WHITE, 0.024, [5.55, 2.95], [5.55, 3.42], [5.38, 3.34], [5.38, 3.02]); seam([7, 2.4], [6, 2.9], [3.6, 4.95]); seam([6.35, 1.4], [6.35, 2.4], [5.4, 2.7], [4, 2.1]); tri(5.35, 2.5, 0.05); rim('#c9c7bc', 0.022, [4.5, 1.88], [4.5, 1.8], [4.36, 1.74], [4.36, 1.96]);
    fill(DARK, [3.4, 5.75], [2.95, 5.95], [-0.15, 8.1], [-0.55, 8.1], [-1.6, 7.6], [-1.1, 8.5], [-0.1, 8.5]);
    line(WHITE, 0.045, [2.1, 6.1], [-0.15, 7.75], [-0.4, 7.85], [-0.6, 7.75], [-0.65, 7.5], [-1.0, 7.4], [-1.02, 6.75], [-0.8, 6.65], [0.2, 6.62], [1.85, 5.92], [2.15, 5.95], [2.1, 6.1]);
    for (const [a, b, n] of [[-0.28, 7.45, 2], [-1.08, 6.63, 3]]) for (let i = 0; i < n; i++) rect(WHITE, a - i * 0.13, a - 0.09 - i * 0.13, b, b + (n > 2 ? 0.45 : 0.36));
    // Gear boxes.
    fill(GREY, [0.95, 4.6], [0.95, 6.2], [0.3, 6.5], [-3.6, 6.5], [-4.5, 5.2], [-4.5, 4.6]);
    line('#c9c7bc', 0.03, [-3.5, 6.28], [-4.15, 5.25], [-3.55, 4.75], [-3.55, 4.5]);
    // Engine pods and booms.
    fill(DARK, [2.9, 2.1], [2.9, 4.6], [-5, 4.45], [-5, 2.2]); rect(METAL, 2.2, 1.95, 2.1, 4.7); rect(GREY, 1.95, 0.5, 2.65, 4.1); tri(1.9, 3.0); tri(1.9, 3.8); rim('#c9c7bc', 0.022, [0.65, 2.95], [0.65, 3.85], [0.2, 3.85], [0.2, 2.95]); rect(METAL, -4.4, -4.95, 2, 4.7);
    for (const z of [-0.5, -1.6]) for (const [b, d] of [[3.92, 0.12], [2.9, -0.12]]) fill('#8c8b86', [z + 0.09, b], [z - 0.09, b], [z, b - d]); rect(WHITE, -1.9, -2.1, 3.1, 3.65);
    fill(DARK, [-4.9, 1.9], [-4.9, 4.6], [-7, 4.3], [-10, 3.8], [-10, 1]); fill(GREY, [-5.6, 3.28], [-9.5, 2.5], [-9.5, 1.85], [-8.2, 1.9], [-8, 2.1], [-5.3, 2.35]); seam([-5, 3.75], [-9.5, 2.9]); seam([-7, 3.6], [-8.2, 3.35], [-8.3, 3.25], [-7, 3.45]);
    wear(12, -10, 0, 8.4, 170); rect('rgba(255,252,240,0.13)', 12.6, -13, 0, 8.6);
  });

  // Seen from the side: [z, y].
  view(ROW.side, 364, true, () => {
    fill(DARK, [12.6, -2.1], [12.6, 1.8], [6.9, 1.8], [8.3, 0.95], [8.4, 0.6], [6.6, -0.15], [4, -0.2], [4, -2.1]);
    rect(DARK, 7, -3, 1.28, 1.8);
    seam([12.3, -1.5], [12.3, -0.95]); seam([11.6, -1.45], [9.0, -1.42], [7.5, -1.0]); seam([11.95, -1.5], [11.95, -0.85], [11.6, -0.55]); seam([11.18, -0.9], [11.18, -1.4]); fill('#8c8b86', [8.6, -1.3], [7, -1.02], [5.2, -0.95], [7, -1.25]);
    rect(COAL, 10.78, 9.98, -0.92, -1.46); hatch(10.78, 9.98, -0.92, -1.46); for (const [a, e] of [[10.82, -1], [9.94, 1]]) { line(WHITE, 0.035, [a + e * 0.1, -0.88], [a, -0.88], [a, -1.08]); rect(WHITE, a + 0.02, a - 0.02, -1.33, -1.42); tri(a - e * 0.07, -1.37, 0.035); }
    // Shoulder.
    fill(RED, [8.4, 0.72], [8.3, 1.3], [7.05, 1.3], [6.9, 0.95], [6.45, 0.6], [5.4, -0.15], [6.6, -0.15], [7.3, 0.02], [7.85, 0.35], [8.2, 0.66]); seam([6.9, 1.05], [6.6, 0.88], [6, 0.86], [4.2, 1.0]); fill(WHITE, [5.92, 1.13], [5.85, 1.05], [5.99, 1.05]); seam([5.7, 0.02], [5.35, 0.06], [4.2, 0.06]); hatch(5.3, 4.3, 0.0, 0.06); seam([4.15, 1.4], [4.0, 0.95]); wear(6, 4, 0, 0.85, 30);
    // Engine pod, gear box, glove.
    rect(METAL, 2.2, 1.95, -1.8, 0.9); fill(GREY, [1.95, -1.8], [0.3, -1.8], [0.3, -0.5], [1.95, -0.5]); fill('#7b7b77', [0.3, -0.5], [0.3, -1.3], [-3, -1.12], [-5, -0.8], [-5, -0.3]); fill(DARK, [0.3, -1.3], [0.3, -2], [-5, -2], [-5, -0.85], [-3, -1.12]);
    rect(WHITE, 1.52, 1.32, -0.57, -0.6); rect(WHITE, 0.75, 0.55, -1.13, -1.16); rect('#c9c7bc', -0.1, -0.35, -1.33, -1.36);
    fill(DARK, [-3, 0.8], [-10, 0.75], [-10, -0.9], [-5, -0.3], [-3.5, 0.3]); fill(GREY, [-4, 0.78], [-9.7, 0.7], [-9.7, 1.3], [0, 1.3], [0, 0.95]); seam([-9.62, 1], [-9.62, -0.3]); hatch(-3.8, -4.8, 0.8, 0.84);
    // Fins: red edge, dark front, grey skin.
    fill(GREY, [-3, 1.02], [-3, 2.56], [-12.4, 2.56], [-12.4, 1.02]);
    fill(DARK, [-1.5, 1.2], [-1.5, 2.56], [-12.6, 2.56], [-12.2, 1.8], [-11.6, 1.82], [-7.4, 2.09], [-7.3, 2.08], [-6, 1.42], [-3, 1.2]);
    fill(RED, [-1.5, 1.24], [-2.6, 1.27], [-4.6, 1.45], [-5, 1.56], [-7.1, 2.42], [-8.1, 2.34], [-8.45, 2.12], [-11.6, 1.93], [-11.6, 2.56], [-1.5, 2.56]);
    line('#c9c7bc', 0.02, [-7.7, 2.0], [-11, 1.78]); seam([-3, 1.05], [-7, 1.22], [-8.8, 1.38], [-11.7, 1.22]); seam([-11.4, 1.8], [-11.85, 1.4], [-11.75, 1.1]);
    for (const [z, y] of [[-4.15, 1.15], [-5.95, 1.32], [-7.4, 2.0], [-8.7, 1.28]]) line('#1a1917', 0.04, [z + 0.05, y + 0.05], [z - 0.07, y - 0.06]); line('#1a1917', 0.04, [-11.2, 1.07], [-11.35, 1.14]);
    wear(12, -12, -1.8, 2.5, 130);
  });

  // Outer wing, above then below: [s, c].
  for (const up of [true, false]) {
    g.save();
    const x0 = up ? 0 : 950;
    g.beginPath(); g.rect(x0, ROW.wing, 940, 330); g.clip();
    g.setTransform(KW, 0, 0, KW, x0 + 1.1 * KW, ROW.wing + 2);
    rect(DARK, -1.1, 8.5, -0.1, 3.4);
    // Grey skin between the dark leading edge and the red line.
    const hinge = (s) => 2.2 - (s - 1.4) * 0.183;
    if (up) {
      fill(GREY, [-1.1, 0.75], [0.3, 0.62], [6.85, 0.42], [6.95, hinge(6.95) - 0.02], [1.5, hinge(1.5) - 0.08], [0.75, 1.55], [-1.1, 1.75]);
      line(RED, 0.09, [-1.1, 1.8], [0.3, 1.66], [0.75, 1.58], [1.55, hinge(1.55) - 0.06], [6.9, hinge(6.9) - 0.05]);
      fill('#5d5b57', [0.8, 2.36], [7.9, 1.05], [8.4, 1.4], [8.4, 3.3], [0.8, 3.3]);
      line('#1a1917', 0.05, [0.7, 2.36], [8.0, 1.02]); line(WHITE, 0.05, [0.5, 0.62], [1.7, 0.57], [1.75, 0.72]);
      for (let i = 0; i < 4; i++) seam([1.35 + i * 1.55, hinge(1.35 + i * 1.55)], [1.5 + i * 1.55, 3.3]);
    } else {
      fill(GREY, [-1.1, 0.7], [6.85, 0.5], [6.95, 1.18], [0.9, 1.75], [-1.1, 1.9]);
      line('#1a1917', 0.04, [0.7, 2.36], [8.0, 1.02]); line(WHITE, 0.05, [0.5, 0.62], [1.7, 0.57], [1.75, 0.72]);
      for (let i = 0; i < 4; i++) seam([1.35 + i * 1.55, hinge(1.35 + i * 1.55)], [1.5 + i * 1.55, 3.3]);
      loop([0.6, 0.85], [1.6, 0.85], [1.6, 1.5], [0.6, 1.55]);
    }
    seam([0.3, 0.36], [6.9, 0.3]); seam([7.0, 0], [7.15, 1.2]); for (let i = 0; i < 6; i++) line('#1d1c1a', 0.03, [1.6 + i * 0.95, 0.62 - i * 0.02], [1.95 + i * 0.95, 0.62 - i * 0.02]);
    for (let i = 0; i < 70; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(20,20,18,0.06)' : 'rgba(235,235,225,0.05)'; g.fillRect(rnd() * 8 - 1, rnd() * 3, 0.3 + rnd() * 1.3, 0.1 + rnd() * 0.4); }
    g.restore();
  }
  // Plain corner, for faces across the ship.
  g.fillStyle = COAL; g.fillRect(1990, 1990, 58, 58); g.fillStyle = DARK; g.fillRect(1930, 1990, 58, 58);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Small stencils: [text, x, y, width and height in the atlas]. */
const STENCILS = { number: ['42', 0, 0, 128, 96], step: ['NO STEP', 0, 96, 256, 40], code: ['74AA-07', 0, 136, 256, 48], serial: ['75301', 128, 0, 128, 48], caution: ['CAUTION', 0, 184, 256, 40] };
function stencilSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = 'rgba(214,212,200,0.004)';
  g.fillRect(0, 0, 256, 256);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [text, x, y, w, h] of Object.values(STENCILS)) {
    g.save();
    g.fillStyle = 'rgb(214,212,200)';
    g.font = `700 ${h * 0.95}px "Arial Narrow", Arial, sans-serif`;
    g.translate(x + w / 2, y + h * 0.54);
    g.scale(Math.min(1.25, (w * 0.94) / g.measureText(text).width), 1);
    g.fillText(text, 0, 0);
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// MARK: - The ship

export function buildSabre(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  const sheet = hullSheet(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.25, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x9a9a9a, { map: sheet, metalness: 0.2, roughness: 0.55 }),
    wing: mat('Wing', 0x9a9a9a, { map: sheet, metalness: 0.2, roughness: 0.55 }), // its own part of the sheet
    fin: mat('Fin', 0x9a9a9a, { map: sheet, metalness: 0.2, roughness: 0.55 }), // always from the side
    paint: mat('Paint', 0x4d4e4b, { map: panels, metalness: 0.2, roughness: 0.55 }),
    dark: mat('Dark', 0x2a2927, { map: panels, metalness: 0.35, roughness: 0.5 }),
    black: mat('Black', 0x101010, { metalness: 0.4, roughness: 0.6 }),
    steel: mat('Steel', 0x8d8e8e, { metalness: 0.85, roughness: 0.36 }),
    metal: mat('Metal', 0x6a6a67, { map: panels, metalness: 0.75, roughness: 0.42 }),
    red: mat('Trim', 0x7e1512, { metalness: 0.2, roughness: 0.5 }),
    pale: mat('Pale', 0xa39d90, { metalness: 0.1, roughness: 0.6 }),
    seat: mat('Seat', 0x1f2023, { metalness: 0.05, roughness: 0.85 }),
    orange: mat('Orange', 0xc8690f, { roughness: 0.5 }),
    glass: mat('Glass', 0x5a0d0a, { metalness: 0.25, roughness: 0.05, transparent: true, opacity: 0.36, side: THREE.DoubleSide }),
    screen: mat('Screen', 0x2f9d70, { emissive: 0x1fb877, emissiveIntensity: 0.9 }),
    ember: mat('Accent', 0xd02018, { emissive: 0xd00808, emissiveIntensity: 0.9 }),
    lamp: mat('NavWhite', 0xcfeeff, { emissive: 0x7fc8ff, emissiveIntensity: 1.7 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x3a9cff, emissiveIntensity: 1.6 }),
    decal: mat('Decal', 0xffffff, { map: stencilSheet(THREE), transparent: true, alphaTest: 0.25, roughness: 0.6 }),
  };
  const root = new THREE.Group();
  root.name = 'AegisSabre';
  const kit = detailKit(THREE, root);
  const { shell, skin, box, slab, prism, lathe, cylinder, bar, group, soup } = kit;
  const both = (build, parent = root) => {
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      g.scale.x = s;
      parent.add(g);
      build(g, s);
    }
  };
  const loft = (sections, material, options = {}) => kit.loft(sections, material, { radius: 0.07, steps: 2, crease: 28, ...options });
  const whole = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])];
  /** [z, x] pairs → [x, z]. */
  const zx = (...p) => p.map(([z, x, r]) => (r === undefined ? [x, z] : [x, z, r]));

  const decals = [];
  const decal = (name, centre, right, up, width) => {
    const [, x, y, w, h] = STENCILS[name];
    const c = new THREE.Vector3(...centre), r = new THREE.Vector3(...right).normalize();
    const n = new THREE.Vector3().crossVectors(r, new THREE.Vector3(...up)).normalize();
    const u = new THREE.Vector3().crossVectors(n, r);
    const W = width / 2, H = (W * h) / w;
    const p = (a, b) => c.clone().addScaledVector(r, a * W).addScaledVector(u, b * H).toArray();
    const [a, b, d, e] = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
    soup([[a, b, d], [a, d, e]], M.decal);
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

  // MARK: Nose and back, one skin: hollow at the cockpit, open above at the sensor bay.
  const FLOOR = -0.86, BACK = 8.95;
  const rimX = curve([[11.62, 0.28], [11.25, 0.42], [10.5, 0.62], [9.9, 0.76], [9.4, 0.84], [8.9, 0.9]]);
  const rimY = curve([[11.62, -0.37], [11.25, -0.42], [10.5, -0.2], [9.9, 0], [9.4, 0.12], [8.9, 0.22]]);
  const crown = curve([[11.62, -0.33], [11.25, -0.07], [11, 0.09], [10.5, 0.38], [10, 0.62], [9.7, 0.76], [9.3, 0.9], [8.9, 1.02]]);
  const flatX = curve([[11.62, 0.25], [9.8, 0.49], [8.9, 0.48]]); // edges of the windscreen
  const sideX = curve([[12, 0.5], [11.62, 0.66], [11, 0.84], [10, 1.0], [8.95, 1.1]]);
  const low = (z) => { const b = curve([[12, -1.6], [11, -1.71], [10, -1.72], [9.2, -1.58], [8.6, -1.42]])(z), x = sideX(z); return [[x, curve([[12, -1.1], [10, -0.85], [8.95, -0.65]])(z)], [x * 0.93, curve([[12, -1.36], [10, -1.46], [8.95, -1.24]])(z)], [curve([[12, 0.36], [11, 0.44], [8.6, 0.62]])(z), b + 0.02], [0, b]]; };
  const rings = [];
  const push = (z, half) => rings.push(whole(half.map(([x, y]) => [x, y, z])));
  push(12.46, [[0, -0.95], [0.1, -0.95], [0.2, -0.95], [0.28, -1.0], [0.32, -1.13], [0.32, -1.3], [0.26, -1.4], [0, -1.4]]);
  push(12.38, [[0, -0.86], [0.1, -0.86], [0.23, -0.87], [0.33, -0.96], [0.38, -1.12], [0.38, -1.33], [0.3, -1.48], [0, -1.49]]);
  push(12.0, [[0, -0.58], [0.12, -0.58], [0.26, -0.6], [0.37, -0.76], ...low(12)]);
  push(11.66, [[0, -0.34], [0.12, -0.34], [0.27, -0.35], [0.42, -0.5], ...low(11.66)]);
  const open = (z) => push(z, [[0, FLOOR], [rimX(z) * 0.86, FLOOR], [rimX(z), rimY(z)], [rimX(z) + 0.09, rimY(z) - 0.05], ...low(z)]);
  for (const z of [11.62, 11.45, 11.25, 10.9, 10.5, 10.2, 9.9, 9.4, BACK + 0.004]) open(z);
  const back = (z, top, a, [x1, y1], [x2, y2], [x3, y3], [x4, y4], [x5, y5]) => push(z, [[0, top], [a, top], [x1, y1], [x2, y2], [x3, y3], [x4, y4], [x5, y5], [0, y5 - 0.01]]);
  back(BACK, 1.02, 0.47, [0.86, 0.72], [1.1, 0.22], [1.12, -0.62], [1.03, -1.24], [0.6, -1.5]);
  back(8.0, 1.31, 0.45, [0.88, 1.03], [1.12, 0.4], [1.17, -0.55], [1.08, -1.05], [0.62, -1.33]);
  back(7.1, 1.51, 0.45, [0.88, 1.24], [1.1, 0.55], [1.17, -0.5], [1.14, -0.88], [0.62, -1.18]);
  back(7.05, 1.54, 0.45, [0.9, 1.26], [1.1, 0.55], [1.17, -0.5], [1.14, -0.88], [0.62, -1.17]);
  back(6.6, 1.61, 0.44, [0.9, 1.34], [1.08, 0.6], [1.18, -0.45], [1.2, -0.86], [0.62, -1.12]);
  back(5.0, 1.62, 0.42, [0.88, 1.37], [1.05, 0.7], [1.3, -0.4], [1.42, -0.8], [0.64, -0.99]);
  back(3.0, 1.61, 0.42, [0.86, 1.4], [1.05, 0.7], [1.3, -0.35], [1.5, -0.75], [0.66, -0.96]);
  back(2.7, 1.63, 0.42, [0.87, 1.4], [1.05, 0.7], [1.3, -0.35], [1.5, -0.75], [0.66, -0.96]);
  back(1.5, 1.68, 0.38, [0.97, 1.36], [1.12, 0.7], [1.2, -0.35], [1.2, -0.5], [0.8, -0.6]);
  const bay = curve([[1.44, 0.2], [1.1, 0.48], [0.6, 0.66], [0, 0.76], [-3, 0.83], [-8.7, 0.86]]), brim = curve([[1.5, 1.62], [1.0, 1.46], [0.4, 1.38], [-1, 1.32], [-3, 1.2], [-5, 1.08], [-8.7, 0.92]]);
  for (const z of [1.44, 1.1, 0.6, 0, -1.5, -3, -5, -7, -8.68]) push(z, [[0, 0.72], [bay(z), 0.72], [bay(z) + 0.02, brim(z)], [Math.min(1.2, bay(z) + 0.42), brim(z) - 0.06], [1.2, 0.3], [1.15, -0.35], [0.8, -0.5], [0, -0.5]]);
  skin(rings, M.hull, { name: 'Back', crease: 26 });

  // Nose tip: twin prongs, steel cap, inset lamp frame on top.
  for (const x of [-0.2, 0.2]) slab([[12.34, -0.9], [12.47, -0.99], [12.5, -1.1], [12.5, -1.28], [12.44, -1.4], [12.34, -1.44]], x - 0.09, x + 0.09, M.paint, { bevel: 0.035 });
  box(0.22, 0.4, 0.02, 0, -1.17, 12.465, M.black);
  slab([[12.42, -0.88], [12.05, -0.6], [12.02, -0.63], [12.4, -0.95]], -0.24, 0.24, M.metal, { bevel: 0.02 });
  slab([[12.0, -0.565], [11.72, -0.365], [11.72, -0.4], [12.0, -0.6]], -0.09, 0.09, M.steel, { bevel: 0.01 });
  for (const e of [1, -1]) { bar([0.2 * e, -0.555, 11.99], [0.2 * e, -0.36, 11.72], 0.02, 0.02, M.pale); bar([0.2 * e, -0.555, 11.99], [0.1 * e, -0.74, 12.2], 0.02, 0.02, M.pale); }
  slab([[12.3, -1.42], [12.0, -1.64], [10.4, -1.77], [9.6, -1.71], [9.0, -1.52], [11.9, -1.45]], -0.24, 0.24, M.dark, { bevel: 0.07 }); // keel
  slab([[9.62, -1.68], [9.55, -1.745], [9.2, -1.61], [9.15, -1.55]], -0.12, 0.12, M.steel, { bevel: 0.02 });

  both((g) => {
    const o = { parent: g };
    // Strake along the nose, swelling into the gun mount.
    const y = (z) => -0.94 + (11.85 - z) * 0.155;
    shell(zx([11.86, 0.62], [11.82, 0.8], [10.5, 1.27], [8.2, 1.3], [7.9, 1.0], [8.4, 0.7]), (x, z) => y(z), (x, z) => y(z) - 0.06 - (11.86 - z) * 0.075 * clamp((x - 0.4) / 0.9), M.metal, { ...o, name: 'Strake', cell: 0.6, round: 0.03 });
    box(0.05, 0.09, 0.22, 1.31, -0.72, 8.9, M.lamp, { ...o, turn: [0.6, 0, 0] });
    // Cheek plate behind the cockpit.
    skin([[9.42, 0.14, 0.72, 0.84], [9.05, -0.03, 0.96, 1.05], [8.4, 0.5, 1.14, 1.0]].map(([z, lo, hi, x]) => [[x - 0.12, lo, z], [x + 0.06, lo, z], [x + 0.03, (lo + hi) / 2, z], [x - 0.2, hi, z], [x - 0.34, hi - 0.04, z]]), M.dark, { ...o, name: 'Cheek', crease: 30 });
    // Louvres and small plates on the back.
    slab([[2.75, 1.6], [2.7, 1.64], [1.45, 1.73], [1.42, 1.6]], 0, 0.4, M.dark, { ...o, bevel: 0.02 }); for (let i = 0; i < 3; i++) box(0.03, 0.02, 0.7, 0.1 + i * 0.1, 1.71, 1.95, M.black, { ...o, turn: [0.07, 0, 0] });
    box(0.4, 0.05, 0.36, 0.2, 1.45, 7.42, M.black, { ...o, turn: [0.21, 0, 0] });
    slab([[8.9, 1.05], [7.95, 1.33], [7.7, 1.39], [7.7, 1.34], [8.9, 1.0]], 0, 0.42, M.dark, { ...o, bevel: 0.02 });
  });

  // MARK: Shoulders: long nacelles with a red mouth.
  const mouth = [[8.2, 0], [7.35, 0]];
  both((g) => {
    const o = { parent: g };
    /** Ring: inner foot, inner top, outer top edge, outer flank, outer foot. dz shifts the points for the slanted mouth. */
    const sec = (z, top, xt, xo, foot, dz = [0, 0, 0, 0, 0, 0]) => rounded([[0.86, foot], [0.86, top], [xt, top], [(xt + xo) / 2 + 0.12, top - (xo - xt) * 0.42], [xo, top - (xo - xt) * 0.95 - 0.12], [xo + 0.04, foot]], 0, 1).map(([x, y], i) => [x, y, z + dz[i]]);
    const slant = [-1.35, 0, 0, -0.35, -0.7, -1.55];
    const inset = (k, z) => { // the mouth's ring moved inward by k
      const r = sec(z, 0.82, 1.7, 2.12, -0.1, slant), c = [1.5, 0.35];
      return r.map(([x, y, zz]) => [x + (c[0] - x) * k, y + (c[1] - y) * k, zz]);
    };
    skin([inset(0.34, 7.1), inset(0.24, 7.75), inset(0.06, 8.14), inset(0, 8.2), inset(0, 8.1), sec(7.05, 1.12, 1.72, 2.16, -0.1, [0, 0, 0, 0, 0, 0].map((_, i) => slant[i] * 0.3)), sec(5.4, 1.27, 1.7, 2.19, -0.12), sec(4.18, 1.32, 1.68, 2.2, -0.12),
      sec(4.12, 1.36, 1.68, 2.22, -0.12), sec(3.3, 1.4, 1.7, 2.22, -0.1), sec(2.6, 1.4, 1.74, 2.28, 0.4), sec(1.8, 1.28, 1.9, 2.45, 0.6), sec(0.9, 1.17, 2.12, 2.66, 0.7), sec(0, 1.12, 2.2, 2.68, 0.7), sec(-1.1, 1.1, 1.8, 2.18, 0.7), sec(-2.1, 1.08, 1.46, 1.7, 0.7), sec(-5.6, 1.03, 1.44, 1.62, 0.7)],
    M.hull, { ...o, name: 'Shoulder', crease: 30, caps: [false, true] });
    // Steel lip under the mouth, slats in it.
    const lip = [[1.78, 0.82, 8.2], [1.95, 0.72, 8.02], [2.07, 0.54, 7.74], [2.13, 0.3, 7.44], [2.16, 0.08, 7.1], [2.18, -0.1, 6.6]];
    skin(lip.map(([x, y, z], i) => { const w = 0.05 + 0.17 * Math.sin(((i + 0.4) / 6) * Math.PI); return [[x + 0.03, y + 0.02, z], [x + 0.03, y - w * 0.5, z + w], [x - 0.05, y - w * 0.5, z + w], [x - 0.05, y, z]]; }), M.steel, { ...o, crease: 50 });
    soup([[[0.95, -0.1, 6.95], [1.95, -0.1, 6.95], [1.95, 0.75, 7.3]], [[0.95, -0.1, 6.95], [1.95, 0.75, 7.3], [0.95, 0.75, 7.3]]], M.black, null, g);
    for (const x of [1.25, 1.42, 1.59, 1.76]) slab([[7.6, 0.62], [7.2, 0.62], [6.95, 0], [7.25, 0]], x - 0.025, x + 0.025, M.metal, { ...o, bevel: 0.01 });
    // Straps and slots standing on the skin.
    for (const [z, x] of [[2.45, 1.3], [1.35, 1.55]]) box(0.03, 0.03, 0.12, x, 1.4 - (2.45 - z) * 0.14, z, M.black, o);
    thruster(g, [1.35, 1.235, 5.97], [0.02, 0, -0.02], 0.31);
    thruster(g, [1.87, -0.565, 4.92], [Math.PI, 0, 0], 0.29);
  });
  /** Round thruster: bezel, cone of thin fins, throat. */
  function thruster(parent, [x, y, z], turn, r) {
    const g = group('', x, y, z, parent);
    g.rotation.set(...turn);
    lathe([[r * 1.1, -0.05], [r * 1.05, 0.05], [r * 0.92, 0.07], [r * 0.88, 0.05]], 0, 0, 0, M.dark, 'y', { parent: g, segments: 24 });
    lathe([[r * 0.86, 0.0], [r * 0.74, 0.17], [r * 0.6, 0.19], [r * 0.45, 0.17], [r * 0.38, 0.04], [0, 0.03]], 0, 0, 0, M.metal, 'y', { parent: g, segments: 24 });
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; box(0.014, 0.02, r * 0.3, Math.sin(a) * r * 0.57, 0.183, Math.cos(a) * r * 0.55, M.black, { parent: g, turn: [0, a, 0] }); }
    cylinder(r * 0.16, 0.08, 0, 0.07, 0, M.steel, 'y', { parent: g, segments: 10 });
  }

  // MARK: Engine intakes: a round barrel, petals, fan; the pod behind it.
  const EX = 3.42, EY = -0.23;
  both((g) => {
    const o = { parent: g };
    const e = group('', EX, EY, 0, g), p = { parent: e };
    lathe([[1.13, 2.0], [1.13, 2.2], [1.15, 2.22], [1.15, 2.6], [1.19, 2.62], [1.2, 3.35], [1.185, 3.36]], 0, 0, 0, M.steel, 'z', { ...p, segments: 48 });
    lathe([[1.185, 3.34], [1.165, 3.6], [1.1, 3.88], [0.99, 4.12], [0.965, 4.15], [0.93, 4.14], [0.9, 4.0], [0.9, 3.2], [0.82, 2.7]], 0, 0, 0, M.metal, 'z', { ...p, segments: 48 });
    lathe([[0.985, 4.1], [1.0, 4.13], [0.965, 4.17], [0.91, 4.16], [0.89, 4.1]], 0, 0, 0, M.dark, 'z', { ...p, segments: 48 });
    for (const z of [2.24, 2.3, 2.36, 2.42, 2.48, 2.54]) lathe([[1.15, -0.012], [1.165, -0.012], [1.165, 0.012], [1.15, 0.012]], 0, 0, z, M.dark, 'z', { ...p, segments: 32 });
    lathe([[1.195, -0.012], [1.21, -0.012], [1.21, 0.012], [1.195, 0.012]], 0, 0, 2.63, M.dark, 'z', { ...p, segments: 48 });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2, at = (r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
      bar(at(1.188, 3.36), at(1.168, 3.62), 0.018, 0.014, M.pale, p); bar(at(1.168, 3.62), at(1.1, 3.9), 0.018, 0.014, M.pale, p);
      const b = a + 0.1, bt = (r, z) => [Math.cos(b) * r, Math.sin(b) * r, z]; bar(bt(1.075, 3.94), bt(1.0, 4.1), 0.018, 0.014, M.pale, p); bar(at(1.1, 3.9), bt(1.075, 3.94), 0.018, 0.014, M.pale, p);
      for (const q of [a, a + 0.157]) box(0.035, 0.05, 0.03, Math.cos(q) * 0.95, Math.sin(q) * 0.95, 4.165, M.steel, { ...p, turn: [0, 0, q] });
    }
    for (const a of [0.5, 2.1, 3.6, 5.2]) bar([Math.cos(a) * 1.2, Math.sin(a) * 1.2, 2.64], [Math.cos(a) * 1.2, Math.sin(a) * 1.2, 3.34], 0.015, 0.012, M.black, p);
    // Throat, guide vanes, fan, spinner.
    lathe([[0.84, 2.7], [0.7, 2.72], [0.66, 2.85], [0.62, 2.72], [0.3, 2.5], [0, 2.5]], 0, 0, 0, M.dark, 'z', { ...p, segments: 36 });
    lathe([[0.67, 2.86], [0.3, 2.68]], 0, 0, 0, M.steel, 'z', { ...p, segments: 36 });
    lathe([[0.34, 2.5], [0.33, 2.72], [0.28, 2.7], [0.2, 2.72], [0, 2.86]], 0, 0, 0, M.metal, 'z', { ...p, segments: 24 });
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const f = new THREE.Group(); f.rotation.z = a; e.add(f); bar([0.33, 0, 2.7], [0.655, 0, 2.86], 0.012, 0.016, M.black, { parent: f }); }
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; bar([Math.cos(a) * 0.895, Math.sin(a) * 0.895, 4.0], [Math.cos(a) * 0.895, Math.sin(a) * 0.895, 3.25], 0.012, 0.018, M.black, p); }

    // Cover around the barrel's tail: steel lip, then the deck.
    const hood = (z, d) => ({ z, p: [[2.25, -0.4], [2.25, 0.62], [2.65, 0.98 + d], [4.05, 0.98 + d], [4.48 + d, 0.68], [4.64 + d, 0.1], [4.64 + d, -0.4]] });
    loft([hood(2.2, -0.06), hood(2.16, 0), hood(1.78, 0), hood(1.74, -0.02)], M.steel, { ...o, radius: 0.1 });
    const deck = (z, y, x1, x2, y2, x3, y3) => ({ z, p: [[1.05, y - 0.7], [1.05, y], [x1, y], [x2, y2], [x3, y3], [x3 - 0.05, y - 0.72]] });
    loft([deck(1.78, 0.96, 4.05, 4.46, 0.68, 4.6, 0.15), deck(0.4, 0.97, 4.0, 4.4, 0.78, 4.6, 0.3), deck(-1, 0.97, 3.75, 4.0, 0.86, 4.3, 0.3), deck(-2.7, 0.97, 3.45, 3.7, 0.86, 4.1, 0.3), deck(-4.4, 0.97, 3.35, 3.6, 0.82, 3.72, 0.3), deck(-5.7, 0.97, 3.32, 3.56, 0.8, 3.64, 0.3)], M.hull, { ...o, name: 'Deck' });
    // Boom to the nozzle; its top steps down for the thruster rail.
    const boom = (z, y, k = 0) => ({ z, p: [[1.18 + k, 0.1], [1.18 + k, y], [3.28 - k, y], [3.55 - k, y - 0.2], [3.62 - k, 0.55], [3.58 - k, 0.12], [3.15 - k, -0.12], [1.7 + k, -0.32], [1.3 + k, -0.2]] });
    loft([boom(-4.6, 0.9), boom(-5.7, 0.9), boom(-8.3, 0.9), boom(-8.5, 0.96), boom(-9.62, 0.96, 0.04), boom(-9.66, 0.93, 0.08)], M.hull, { ...o, name: 'Boom' });
    slab([[-5.7, 0.86], [-5.7, 0.97], [-9.6, 0.965], [-9.6, 0.86]], 3.2, 3.36, M.paint, { ...o, bevel: 0.03 });
    slab([[-5.7, 0.86], [-5.7, 0.97], [-9.6, 0.965], [-9.6, 0.86]], 1.25, 2.45, M.dark, { ...o, bevel: 0.03 });
    // Side slot of the boom.
    box(0.05, 0.38, 3.1, 3.63, 0.36, -7.9, M.metal, { ...o, bevel: 0.02 }); box(0.05, 0.27, 2.75, 3.65, 0.36, -8.0, M.black, { ...o }); box(0.05, 0.12, 2.45, 3.665, 0.37, -7.85, M.steel, o);
    // Rail and pale thruster pod.
    cylinder(0.13, 2.6, 2.84, 0.95, -7.05, M.metal, 'z', { ...o, segments: 16 }); cylinder(0.145, 0.14, 2.84, 0.95, -5.85, M.dark, 'z', { ...o, segments: 16 });
    box(0.5, 0.26, 1.05, 2.86, 1.0, -7.12, M.pale, { ...o, bevel: 0.07 });
    skin([[0, 0.38, 0.17], [0.13, 0.36, 0.16], [0.21, 0.29, 0.1]].map(([h, l, w]) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [2.86 + Math.sign(c) * Math.abs(c) ** 0.6 * w, 1.13 + h, -7.12 + Math.sign(s) * Math.abs(s) ** 0.6 * l]; })), M.metal, o);
    for (let i = 0; i < 9; i++) box(0.17, 0.015, 0.022, 2.86, 1.342, -6.9 - i * 0.055, M.black, o);
    for (const z of [-6.93, -7.31]) cylinder(0.04, 0.03, 3.115, 1.03, z, M.steel, 'x', { ...o, segments: 10 });
    for (let i = 0; i < 12; i++) box(0.06, 0.02, 0.05, 3.1, 0.91, -5.8 - i * 0.2, M.metal, { ...o, turn: [0, 0.7, 0] });
    // Radiator of small triangles.
    const tris = [];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 19; c++) {
      const x = 1.84 + r * 0.185, z = -2.92 - c * 0.117, up = c % 2 ? 1 : -1, y = 0.975, h = 0.035;
      const a = [x - 0.075 * up, y, z + 0.055], b = [x - 0.075 * up, y, z - 0.095], d = [x + 0.075 * up, y, z - 0.02], t = [x - 0.02 * up, y + h, z - 0.02];
      for (const f of [[a, b, t], [b, d, t], [d, a, t]]) { const n = (f[1][2] - f[0][2]) * (f[2][0] - f[0][0]) - (f[1][0] - f[0][0]) * (f[2][2] - f[0][2]); tris.push(n > 0 ? f : [f[0], f[2], f[1]]); }
    }
    soup(tris, M.metal, 'Radiator', g, 10);
    box(1.22, 0.012, 2.36, 2.3, 0.972, -4.0, M.paint, o);

    // Pod under the deck.
    const pod = (z, a, b, y, k = 0) => ({ z, p: [[a + 0.15, 0.3], [a, -0.45], [a + 0.04, y + 0.62], [a + 0.55 + k, y], [b - 0.55 - k, y], [b, y + 0.62], [b + 0.04, -0.45], [b - 0.1, 0.3]] });
    loft([pod(2.2, 2.12, 4.58, -1.5), pod(2.0, 2.08, 4.62, -1.58), pod(1.0, 2.05, 4.64, -1.62), pod(0.3, 2.05, 4.64, -1.63), pod(-1.2, 2.1, 4.6, -1.53), pod(-3, 2.2, 4.5, -1.36), pod(-4.3, 2.28, 4.4, -1.22)], M.hull, { ...o, name: 'Pod', radius: 0.16, steps: 3, crease: 34 });
    loft([pod(-4.28, 2.25, 4.43, -1.24), pod(-4.4, 2.22, 4.46, -1.26), pod(-4.88, 2.25, 4.42, -1.18), pod(-4.92, 2.3, 4.37, -1.13)], M.steel, { ...o, radius: 0.16, steps: 3 });
    prism(rounded([[2.45, -0.42], [4.2, -0.42], [4.2, -0.94], [2.45, -0.94]], 0.24, 4), -4.95, -4.9, M.steel, { ...o, bevel: 0.01 });
    prism(rounded([[2.49, -0.46], [4.16, -0.46], [4.16, -0.9], [2.49, -0.9]], 0.2, 4), -4.97, -4.9, M.black, { ...o, bevel: 0.01 });
    box(1.2, 0.03, 0.03, 3.33, -0.57, -4.975, M.steel, o); box(1.3, 0.12, 0.03, 3.33, -0.75, -4.97, M.metal, o); box(1.0, 0.05, 0.03, 3.33, -1.04, -4.93, M.steel, o);
    // Shrouds either side of the intake.
    for (const x of [2.12, 4.58]) {
      slab([[2.92, -0.62], [1.45, -0.5], [0.45, -0.98], [0.32, -1.12], [0.34, -1.25], [1.1, -1.12]], x - 0.09, x + 0.09, M.dark, { ...o, bevel: 0.05 });
      for (const [a, b] of [[[1.45, -0.5], [0.45, -0.98]], [[0.45, -0.98], [0.32, -1.14]], [[0.32, -1.12], [0.34, -1.24]]]) bar([x, a[1], a[0]], [x, b[1], b[0]], 0.21, 0.05, M.steel, o);
      box(0.2, 0.025, 0.2, x, -0.84, 1.3, M.pale, o);
    }
    // Under the pod: oval thruster, red-framed scoop.
    const tray = (z) => -1.6 + (0.3 - z) * 0.085;
    slab([[0.05, tray(0.05)], [-3.9, tray(-3.9)], [-3.9, tray(-3.9) - 0.06], [0.05, tray(0.05) - 0.06]], 2.95, 3.85, M.dark, { ...o, bevel: 0.03 });
    const oval = (l, w, y, z) => Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [3.4 + c * w, y, z + s * w + Math.sign(Math.round(s * 1e6)) * (l - w)]; });
    skin([oval(0.52, 0.24, -1.52, -1.05), oval(0.5, 0.23, -1.68, -1.05), oval(0.46, 0.19, -1.72, -1.05)], M.pale, o);
    skin([oval(0.4, 0.15, -1.7, -1.05), oval(0.37, 0.13, -1.85, -1.05), oval(0.32, 0.09, -1.86, -1.05)], M.metal, o);
    for (let i = 0; i < 8; i++) box(0.16, 0.015, 0.025, 3.4, -1.865, -0.82 - i * 0.065, M.black, o);
    box(0.36, 0.1, 0.12, 3.4, -1.6, -1.66, M.red, o); box(0.1, 0.04, 0.3, 3.4, -1.63, -1.72, M.ember, o);
    slab([[-2.45, tray(-2.45) - 0.02], [-2.5, tray(-2.5) - 0.13], [-3.65, tray(-3.65) - 0.1], [-3.8, tray(-3.8)]], 3.0, 3.8, M.red, { ...o, bevel: 0.03 });
    slab([[-2.72, tray(-2.72) - 0.1], [-2.8, tray(-2.8) - 0.17], [-4.3, tray(-4.3) - 0.1], [-4.3, tray(-4.3)]], 3.12, 3.68, M.metal, { ...o, bevel: 0.03 });
    box(0.4, 0.03, 0.75, 3.4, tray(-3.2) - 0.155, -3.2, M.black, { ...o, turn: [-0.05, 0, 0] }); box(0.2, 0.05, 0.4, 3.4, tray(-3.25) - 0.165, -3.25, M.pale, { ...o, turn: [-0.05, 0, 0] });
  });

  // MARK: Canard plate: runs from the shoulder round the front of the intake.
  both((g) => {
    const o = { parent: g };
    const line = rounded(zx([8.26, 2.3, 0.05], [6.88, 2.86, 0.1], [6.92, 3.25, 0.12], [4.52, 4.96, 0.06], [1.5, 4.96, 0], [1.5, 4.62, 0], [3.8, 4.62, 0.1], [5.0, 3.86, 0.2], [5.15, 3.6, 0.15], [5.15, 3.0, 0.15], [4.95, 2.78, 0.15], [3.8, 2.24, 0.1], [2.4, 2.2, 0], [2.4, 1.2, 0], [6.85, 1.1, 0], [6.85, 2.08, 0.12], [7.05, 2.24, 0.1]), 0, 2);
    // The rim is bevelled: thin at the front edge, full a third of a metre behind it.
    const lead = curve([[1.1, 8.6], [2.3, 8.26], [2.86, 6.88], [3.25, 6.9], [4.96, 4.52], [5, 4.4]]);
    const t = (x, z) => 0.1 + 0.06 * clamp((lead(x) - z) / 0.6);
    shell(line, (x, z) => -0.37 + t(x, z), (x, z) => -0.37 - t(x, z), M.hull, { ...o, name: 'Canard', cell: 0.4, round: 0.03, crease: 24 });
    // Gun shelf between nose and plate, side fairing below the shoulder.
    slab([[8.75, -0.35], [7.1, -0.3], [6.5, -0.55], [7.0, -0.92], [8.75, -0.98], [9.0, -0.78]], 1.05, 1.36, M.metal, { ...o, bevel: 0.05 });
    cylinder(0.17, 0.08, 1.37, -0.78, 7.12, M.steel, 'x', { ...o, segments: 18 }); bar([1.37, -0.72, 8.7], [1.37, -0.72, 7.2], 0.03, 0.03, M.black, o); bar([1.37, -0.8, 8.5], [1.37, -0.8, 7.2], 0.03, 0.03, M.black, o);
    box(0.8, 0.4, 0.06, 1.75, -0.45, 7.0, M.metal, o);
    for (let i = 0; i < 4; i++) bar([1.42 + i * 0.13, -0.42, 8.1], [1.42 + i * 0.13, -0.42, 7.0], 0.035, 0.035, i % 2 ? M.steel : M.black, o);
  });

  // MARK: Wing glove: root strut, gun bay, sloping skin, blade edge.
  const edgeX = curve([[2.2, 4.4], [0.4, 4.35], [-2.7, 3.6], [-9.6, 3.35]]);
  const gloveTop = (x, z) => {
    const d = Math.max(0, x - edgeX(z)), blade = -0.27 - 0.06 * (x - 6);
    const e = (3.2 + (5.9 - x) * 1.388 - z) * 0.585;
    return Math.max(blade, Math.min(0.87 - 0.275 * d, -0.1 - (x - 7.35) * 0.65, -0.3 + Math.max(0, e - 0.28) * 0.98 - 0.02 * x));
  };
  const gloveLow = (x, z) => Math.min(gloveTop(x, z) - 0.05, Math.max(-0.47, gloveTop(x, z) - 0.62 + clamp((-1.2 - z) / 1.5) * 0.42));
  both((g) => {
    const o = { parent: g };
    shell(rounded(zx([1.7, 4.38, 0], [2.2, 4.66, 0], [3.65, 4.64, 0], [3.55, 4.97, 0], [2.1, 4.97, 0.08], [0.98, 5.8, 0.1], [0.98, 5.88, 0], [3.24, 5.9, 0.03], [-0.15, 8.36, 0.06], [-1.12, 8.36, 0.05], [-1.88, 7.38, 0.05], [-3.2, 5.95, 0.1], [-3.95, 5.5, 0.1], [-4.45, 5.42, 0.1], [-5.05, 4.55, 0.5], [-5.5, 4.28, 0.4], [-6.6, 4.08, 0.4], [-8.5, 3.72, 0.2], [-9.55, 3.45, 0], [-9.55, 3.3, 0], [-2.7, 3.4, 0]), 0, 3), gloveTop, gloveLow, M.hull, { ...o, name: 'Glove', cell: 0.22, round: 0.025, crease: 40 });
    // Walls of the gun bay.
    box(0.05, 0.7, 1.3, 4.95, 0.0, 1.55, M.metal, o); box(0.9, 0.75, 0.05, 5.42, -0.15, 0.93, M.metal, o); box(0.86, 0.04, 1.4, 5.42, -0.55, 1.55, M.dark, o); box(0.05, 0.22, 2.1, 5.9, -0.37, 2.0, M.dark, o);
    // Box of the main gear.
    const b = (z, x1, x2, y) => ({ z, p: [[4.3, -0.3], [4.4, y], [x1, y], [x2, -0.46], [x2, -0.3]] });
    loft([b(0.95, 5.9, 6.05, -0.8), b(0.8, 6.0, 6.25, -0.9), b(0.3, 6.1, 6.5, -0.96), b(-3.5, 6.05, 6.45, -0.96), b(-4.3, 5.1, 5.35, -0.9), b(-4.55, 4.8, 4.95, -0.75)], M.hull, { ...o, name: 'GearBox' });
    bar([6.32, -0.75, 0.1], [6.32, -0.75, -3.4], 0.03, 0.05, M.steel, o);
    // Lamps of the blade, latches.
    box(0.06, 0.16, 0.42, 8.36, -0.44, -0.75, M.lamp, o); box(0.12, 0.03, 0.4, 7.3, gloveTop(7.3, -0.75) + 0.01, -0.75, M.lamp, o);
    for (let i = 0; i < 9; i++) { const x = 4.5 + i * 0.165, z = -0.28 - i * 0.218; box(0.1, 0.05, 0.03, x, gloveTop(x, z) + 0.02, z, M.black, { ...o, turn: [0, 0.6, -0.3] }); }
    // Rail thruster showing behind the glove.
    cylinder(0.12, 1.2, 3.86, 0.42, -4.95, M.steel, 'z', { ...o, segments: 14 }); cylinder(0.14, 0.4, 3.82, 0.42, -5.6, M.dark, 'z', { ...o, segments: 14 }); box(0.2, 0.4, 2.2, 3.7, 0.38, -5.2, M.dark, { ...o, bevel: 0.03 });
  });

  // MARK: Outer wing.
  const wingLine = [[-1.05, 0.0], [7.82, 0], [8.05, 0.12], [8.32, 1.02], [8.2, 1.35], [8.02, 1.6], [2.15, 3.05], [1.55, 3.0], [1.3, 2.95], [0.75, 3.1], [-0.6, 2.9]];
  const wingT = (x, z) => { const [s, c] = wingSC(x, z); const back = 3.1 - Math.max(0, s - 1.9) * 0.24; return (0.17 - s * 0.007) * Math.min(1, 0.42 + clamp(c / 0.55) * 0.58, 0.14 + clamp((back - c) / 1.5) * 0.86); };
  const hinge = (s) => 2.32 - (s - 0.9) * 0.183;
  both((g) => {
    const o = { parent: g };
    shell(wingLine.map(([s, c]) => wingXZ(s, c)), (x, z) => wingY(x) + wingT(x, z), (x, z) => wingY(x) - wingT(x, z), M.wing, { ...o, name: 'OuterWing', cell: 0.35, round: 0.03, crease: 20 });
    const on = (s, c, h) => { const [x, z] = wingXZ(s, c); return [x, wingY(x) + h * 1 + Math.sign(h) * wingT(x, z), z]; };
    // Groove of the flaps, then the four fairings over their hinges.
    for (const u of [0.006, -0.006]) for (let i = 0; i < 8; i++) bar(on(0.85 + i * 0.89, hinge(0.85 + i * 0.89), u), on(0.85 + (i + 1) * 0.89, hinge(0.85 + (i + 1) * 0.89), u), 0.045, 0.014, M.black, o);
    for (let i = 0; i < 4; i++) {
      const s = 2.55 + i * 1.42, h = hinge(s), k = 0.4, st = [[-1.25, 0.004, 0.015], [-0.7, 0.05, 0.035], [-0.25, 0.12, 0.045], [0.0, 0.13, 0.045], [0.16, 0.05, 0.035], [0.22, 0.0, 0.02]];
      const ring = ([c, up, w]) => { const q = [on(s + c * k - w, h + c, 0.001), on(s + c * k - w * 0.6, h + c, 0.001), on(s + c * k + w * 0.6, h + c, 0.001), on(s + c * k + w, h + c, 0.001)]; q[0][1] -= 0.04; q[3][1] -= 0.04; q[1][1] += up; q[2][1] += up; return q; };
      skin(st.map(([c, u, w]) => ring([c, u, w * 1.35])), M.paint, { ...o, crease: 50 });
      for (const u of [1, -1]) bar(on(s + 0.08, h + 0.2, 0.004 * u), on(s + 0.25, h + 0.62, 0.004 * u), 0.09, 0.012, M.black, o);
      bar(on(s, h - 0.25, -0.02), on(s, h + 0.15, -0.02), 0.07, 0.05, M.metal, o);
    }
    // Tip: lamp at the front corner, rib.
    { const [x, z] = wingXZ(7.95, 0.12); box(0.14, 0.14, 0.2, x, wingY(x), z, M.lamp, { ...o, turn: [0, -0.68, -0.3] }); }
    bar(on(7.0, 0.1, 0.004), on(7.15, 1.2, 0.004), 0.03, 0.01, M.black, o);
  });

  // MARK: Tail: canted fins, small lower fins.
  const LEAN = 0.815;
  both((g) => {
    const f = group('', 1.2, 0.8, 0, g), p = { parent: f };
    f.rotation.z = -LEAN;
    const o = (z, y) => [z, (y - 0.8) / Math.cos(LEAN)];
    slab([o(-1.9, 1.18), o(-1.9, 1.24), o(-3, 1.36), o(-4.6, 1.47), o(-5, 1.6), o(-7.1, 2.47), o(-11.15, 2.2), o(-11.8, 1.72), o(-12.12, 1.38), o(-11.95, 1.1), o(-10.2, 0.86), o(-9, 0.7), o(-3, 0.75)], -0.06, 0.06, M.fin, { ...p, bevel: 0.05, crease: 20 });
    slab([o(-3.5, 0.7), o(-4.5, 1.02), o(-8.5, 1.05), o(-9.6, 0.86), o(-9, 0.7)], -0.11, 0.11, M.paint, { ...p, bevel: 0.07 });
    const l = (z, y) => o(z, y);
    for (const e of [-0.062, 0.062]) bar([e, l(-7.75, 1.98)[1], -7.75], [e, l(-11, 1.77)[1], -11], 0.012, 0.03, M.steel, p);
    slab([o(-10.5, 2.27), o(-10.6, 2.17), o(-11.05, 2.14), o(-11.2, 2.22)], -0.07, 0.07, M.ember, { ...p, bevel: 0.02 });
    // Lower fins.
    const y = (x) => 0.08 - (x - 3.6) * 0.85;
    const line = zx([-6.3, 3.4], [-6.65, 4.04], [-8.05, 4.88], [-8.82, 4.72], [-9.25, 3.66], [-9.0, 3.3]);
    shell(line, (x) => y(x) + 0.05, (x) => y(x) - 0.05, M.paint, { ...{ parent: g }, name: 'LowerFin', cell: 0.6, round: 0.04 });
    shell(zx([-8.62, 4.79], [-8.83, 4.73], [-9.27, 3.66], [-9.08, 3.6], [-8.95, 3.75]), (x) => y(x) + 0.058, (x) => y(x) - 0.058, M.red, { parent: g, cell: 0.6, round: 0.015 });
    shell(zx([-7.95, 4.8], [-8.08, 4.9], [-8.72, 4.76], [-8.7, 4.62]), (x) => y(x) + 0.055, (x) => y(x) - 0.055, M.dark, { parent: g, cell: 0.6, round: 0.01 });
    bar([4.02, y(4.02) + 0.052, -7.0], [4.72, y(4.72) + 0.052, -8.15], 0.02, 0.01, M.black, { parent: g });
  });

  // MARK: Nozzles: a skewed frame round a lit slot with teeth.
  both((g) => {
    const o = { parent: g };
    const frame = (k, z) => [[1.5, 0.95], [3.0, 0.95], [3.34, 0.72], [3.36, 0.08], [2.95, -0.12], [1.62, -0.3], [1.24, 0.0], [1.22, 0.62]].map(([x, y]) => [2.3 + (x - 2.3) * (1 - k), 0.35 + (y - 0.35) * (1 - k * 1.7), z]);
    // The rear edge: a long upper lip, a shorter lower one, the sides cut back between them.
    const end = (k, dz) => [[1.62, 0.7, -10.9], [2.95, 0.7, -10.9], [3.2, 0.56, -10.3], [3.22, 0.14, -10.16], [2.92, 0.02, -10.4], [1.62, -0.08, -10.46], [1.34, 0.1, -10.18], [1.32, 0.56, -10.3]].map(([x, y, z]) => [2.3 + (x - 2.3) * (1 - k), 0.33 + (y - 0.33) * (1 - k * 2), z + dz]);
    skin([frame(0, -9.6), frame(-0.02, -9.66), frame(-0.02, -9.95), frame(0.02, -10.0)], M.steel, { ...o, crease: 25, caps: [false, false] });
    skin([frame(0, -9.96), frame(0.01, -10.02), end(0, 0), end(0.03, -0.01), end(0.07, 0.03), frame(0.2, -9.95), frame(0.22, -9.86)], M.dark, { ...o, name: 'Nozzle', crease: 25, caps: [false, true] });
    prism(rounded([[1.52, 0.1], [3.08, 0.12], [3.08, 0.58], [1.52, 0.58]], 0.14, 3), -9.96, -9.9, M.glow, { ...o, bevel: 0.01, name: 'Exhaust' });
    for (let i = 0; i < 12; i++) { const x = 1.62 + i * 0.125; box(0.045, 0.17, 0.36, x, 0.56, -10.08, M.steel, { ...o, turn: [0.12, 0, 0] }); box(0.045, 0.16, 0.36, x, 0.13, -10.08, M.steel, { ...o, turn: [-0.12, 0, 0] }); }
        box(0.1, 0.5, 0.5, 3.4, 0.36, -9.8, M.dark, { ...o, bevel: 0.03 });
  });

  // MARK: Belly and the tail tray.
  const half = (z, h) => ({ z, p: [...h, [0, h.at(-1)[1], 0], ...[...h].reverse().map(([x, y]) => [-x, y])] });
  loft([half(2.75, [[1.5, -0.35], [1.62, -0.7], [1.3, -0.92]]), half(2.3, [[1.9, -0.35], [1.98, -0.9], [1.2, -1.3]]), half(1.9, [[1.95, -0.35], [2.04, -0.95], [1.25, -1.46]]), half(-2.8, [[1.95, -0.35], [2.04, -0.98], [1.2, -1.52]]), half(-3.4, [[1.95, -0.35], [2.0, -0.95], [1.1, -1.46]]), half(-4.95, [[1.95, -0.35], [1.92, -0.9], [1.05, -1.34]]), half(-5.1, [[1.9, -0.35], [1.86, -0.86], [1.02, -1.26]])], M.hull, { name: 'Belly', radius: 0.1, steps: 2 });
  loft([half(-5.0, [[1.2, -0.3], [1.05, -0.9]]), half(-8.5, [[1.05, -0.3], [0.85, -0.62]]), half(-8.7, [[1.0, -0.3], [0.8, -0.55]])], M.dark, { radius: 0.05 });
  box(1.2, 0.18, 0.05, 0, -1.0, -5.12, M.steel); for (let i = 0; i < 4; i++) box(1.1, 0.015, 0.03, 0, -1.06 + i * 0.045, -5.15, M.black);
  box(1.4, 0.05, 0.05, 0, -1.2, -5.1, M.steel); box(1.1, 0.03, 0.05, 0, -0.78, -5.12, M.steel);
  box(2.1, 0.06, 0.5, 0, 0.36, -8.75, M.steel, { bevel: 0.02 }); box(0.28, 0.1, 0.06, 0, 0.5, -8.78, M.pale); box(0.9, 0.18, 0.3, 0, 0.18, -8.6, M.dark, { bevel: 0.04 });
  // Panels standing on the belly.
  for (const x of [-0.3, 0.3]) box(0.52, 0.035, 2.35, x, -1.505, -0.6, M.dark, { bevel: 0.01 });
  slab([[-3.75, -1.44], [-3.8, -1.5], [-4.85, -1.38], [-4.85, -1.32]], -0.7, 0.7, M.dark, { bevel: 0.03 });
  both((g) => {
    const o = { parent: g };
    // Side vents of the tray.
    loft([[-5.0, 1.25, 1.9, -0.95], [-6.4, 1.15, 1.72, -0.98], [-7.2, 1.1, 1.7, -0.96], [-8.95, 1.05, 1.65, -0.9]].map(([z, a, b, y]) => ({ z, p: [[a, -0.25], [a, y], [b, y], [b + 0.12, -0.25]] })), M.paint, { ...o, radius: 0.08 });
    box(0.46, 0.5, 0.05, 1.38, -0.6, -8.97, M.black, o); for (let i = 0; i < 4; i++) box(0.035, 0.5, 0.1, 1.2 + i * 0.12, -0.6, -8.98, M.steel, { ...o, turn: [0, 0, 0.12] });
    box(0.44, 0.04, 1.15, 1.36, -0.96, -8.05, M.black, { ...o, turn: [-0.03, 0, 0] }); for (let i = 0; i < 3; i++) box(0.03, 0.05, 1.0, 1.24 + i * 0.12, -0.965, -8.05, M.steel, { ...o, turn: [-0.03, 0, 0] });
    bar([0.62, -0.72, -5.4], [0.5, -0.58, -8.3], 0.03, 0.02, M.pale, o);
    // Arms from the tray to the booms.
    slab([[-7.6, 0.6], [-7.6, 0.2], [-8.85, 0.25], [-8.85, 0.5]], 0.85, 1.25, M.metal, { ...o, bevel: 0.04 });
    slab([[-8.6, 0.55], [-9.05, 0.42], [-9.05, 0.3], [-8.6, 0.2]], 0.75, 1.15, M.steel, { ...o, bevel: 0.03 }); cylinder(0.05, 0.05, 0.92, 0.56, -8.95, M.black, 'z', { ...o, segments: 10 });
  });

  // MARK: Sensor bay on the back: red eye, ridged cover, three plates, hoses.
  {
    const p = {};
    slab([[1.3, 0.8], [1.25, 1.02], [0.7, 1.34], [0.2, 1.42], [0.1, 1.3], [0.1, 0.8]], -0.24, 0.24, M.metal, { bevel: 0.07 });
    lathe([[0.16, 0], [0.15, 0.05], [0.11, 0.06], [0.1, 0.03], [0, 0.03]], 0, 1.385, 0.42, M.dark, 'y', { segments: 18 }); cylinder(0.09, 0.03, 0, 1.42, 0.42, M.ember, 'y', { segments: 14 });
    box(0.3, 0.02, 0.3, 0, 1.27, 0.88, M.ember, { turn: [0.53, 0, 0] });
    for (const e of [1, -1]) {
      bar([0.1 * e, 1.02, 1.28], [0.3 * e, 1.32, 0.7], 0.07, 0.07, M.steel); bar([0.3 * e, 1.32, 0.7], [0.62 * e, 1.3, 0.3], 0.07, 0.07, M.steel);
      box(0.05, 0.05, 0.4, 0.45 * e, 1.16, 0.75, M.ember, { turn: [0, -0.5 * e, 0] });
    }
    // Ridged cover.
    loft([half(0.12, [[0.36, 1.36], [0.62, 1.2], [0.7, 0.75]]), half(-0.2, [[0.45, 1.42], [0.68, 1.3], [0.76, 0.75]]), half(-3.0, [[0.45, 1.4], [0.68, 1.26], [0.78, 0.75]]), half(-3.7, [[0.42, 1.26], [0.66, 1.14], [0.78, 0.75]])], M.dark, { radius: 0.03 });
    for (let i = -2; i <= 2; i++) { bar([i * 0.13, 1.45, -0.1], [i * 0.13, 1.43, -3.0], 0.05, 0.08, M.metal); bar([i * 0.13, 1.43, -3.0], [i * 0.13, 1.28, -3.85], 0.05, 0.08, M.metal); }
    for (const e of [1, -1]) { box(0.1, 0.04, 1.6, 0.56 * e, 1.37, -1.4, M.black, { turn: [0, 0, -0.55 * e] }); for (const z of [-0.8, -2.0]) box(0.12, 0.02, 0.24, 0.5 * e, 1.41, z, M.pale, { turn: [0, 0, -0.5 * e] }); }
    // Plates stepping down aft.
    [[-3.85, 1.2], [-5.4, 1.1], [-6.95, 1.02]].forEach(([z, y], i) => {
      const last = i === 2, end = z - (last ? 1.7 : 1.45);
      loft([half(z, [[0.42, y], [0.55, y - 0.08], [0.6, 0.7]]), half(z - 0.35, [[0.46, y + 0.03], [0.6, y - 0.05], [0.66, 0.7]]), half(z - 0.45, [[0.3, y - 0.05], [0.5, y - 0.12], [0.62, 0.7]]), half(end, [[0.28, y - 0.12], [0.42, y - 0.2], [0.56, 0.7]])], M.metal, { radius: 0.02 });
      if (!last) for (let k = -1.5; k <= 1.5; k++) bar([k * 0.12, y - 0.03, z - 0.5], [k * 0.12, y - 0.09, end], 0.045, 0.06, M.black);
      else { box(0.32, 0.05, 1.1, 0, y - 0.08, z - 1.0, M.black, { turn: [-0.05, 0, 0] }); box(0.18, 0.06, 0.9, 0, y - 0.07, z - 1.1, M.steel, { turn: [-0.05, 0, 0] }); }
      for (const e of [1, -1]) box(0.05, 0.015, 0.09, 0.38 * e, y + 0.03, z - 0.2, M.pale);
    });
    // Corrugated hoses each side.
    both((g) => {
      const hose = (pts) => {
        const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, 'catmullrom', 0.3);
        const n = Math.round(c.getLength() / 0.09), r = [];
        for (let i = 0; i <= n; i++) {
          const q = c.getPointAt(i / n), t = c.getTangentAt(i / n), a = new THREE.Vector3(0, 1, 0).cross(t).normalize(), b = t.clone().cross(a), w = i % 2 ? 0.05 : 0.038;
          r.push([0, 1, 2, 3, 4, 5].map((k) => { const f = (k * Math.PI) / 3; return q.clone().addScaledVector(a, Math.cos(f) * w).addScaledVector(b, Math.sin(f) * w).toArray(); }));
        }
        skin(r, M.steel, { parent: g, crease: 60 });
      };
      hose([[0.55, 1.2, -2.85], [0.78, 1.18, -2.95], [0.8, 1.12, -3.7], [0.72, 1.1, -4.6], [0.52, 1.06, -5.0]]);
      hose([[0.72, 1.08, -4.7], [0.74, 1.02, -5.9], [0.7, 1.0, -6.3], [0.5, 0.96, -6.8]]);
      hose([[0.7, 1.0, -6.4], [0.7, 0.95, -7.6], [0.5, 0.86, -8.2], [0.42, 0.84, -8.75]]);
    });
  }

  // MARK: Four guns.
  const gun = (parent, x, y, z) => { // z: muzzle
    const g = group('', x, y, z, parent), p = { parent: g };
    for (const [dx, dy, r, l] of [[-0.05, 0.0, 0.055, 2.05], [0.075, 0.02, 0.04, 2.0]]) {
      lathe([[0, -l], [r, -l], [r, -0.14], [r * 1.25, -0.13], [r * 1.25, 0], [r * 0.7, 0], [r * 0.6, -0.12], [0, -0.12]], dx, dy, 0, M.metal, 'z', { ...p, segments: 12 });
      box(r * 1.5, 0.02, 1.0, dx, dy + r, -0.7, M.dark, p);
    }
    for (const q of [-0.5, -1.0, -1.45]) box(0.24, 0.13, 0.05, 0.01, 0.01, q, M.dark, p);
    slab([[-1.8, 0.1], [-1.75, -0.08], [-2.1, -0.15], [-3.0, -0.14], [-3.15, -0.05], [-3.12, 0.12], [-2.9, 0.16], [-2.2, 0.15]], -0.11, 0.11, M.dark, { ...p, bevel: 0.035 });
    slab([[-1.0, 0.16], [-1.05, 0.08], [-2.0, 0.08], [-2.9, 0.1], [-2.95, 0.2], [-2.1, 0.22]], 0.1, 0.24, M.metal, { ...p, bevel: 0.025 });
    slab([[-1.85, -0.05], [-1.9, -0.14], [-2.9, -0.16], [-3.0, -0.05]], -0.21, -0.1, M.metal, { ...p, bevel: 0.025 });
    cylinder(0.1, 0.24, 0, 0.09, -2.45, M.red, 'z', { ...p, segments: 14 }); for (const q of [-2.27, -2.64]) cylinder(0.115, 0.09, 0, 0.09, q, M.steel, 'z', { ...p, segments: 14 });
    for (let i = 0; i < 5; i++) { box(0.06, 0.035, 0.12, 0.17, 0.225, -1.25 - i * 0.2, i % 2 ? M.black : M.steel, p); box(0.03, 0.05, 0.1, 0.25, 0.14, -1.3 - i * 0.24, M.steel, p); }
    for (const [dy, l] of [[0.13, 0.9], [-0.12, 0.8]]) box(0.03, 0.03, l, -0.13, dy, -2.2, M.steel, p);
    for (let i = 0; i < 3; i++) box(0.006, 0.05, 0.02, 0.119, 0.03, -0.75 - i * 0.05, M.orange, { ...p, turn: [0.5, 0, 0] });
    slab([[-3.0, 0.2], [-3.05, -0.18], [-3.28, -0.18], [-3.3, 0.2]], -0.16, 0.22, M.dark, { ...p, bevel: 0.03 }); for (let i = 0; i < 5; i++) box(0.4, 0.015, 0.25, 0.03, -0.14 + i * 0.075, -3.17, M.steel, p);
    return g;
  };
  both((g) => {
    gun(g, 1.74, -0.48, 11.42);
    box(0.4, 0.14, 0.5, 1.5, -0.5, 8.5, M.metal, { parent: g, bevel: 0.03 });
    gun(g, 5.44, -0.12, 4.25);
    box(0.12, 0.3, 0.5, 5.02, -0.2, 1.5, M.metal, { parent: g });
  });

  // MARK: Cockpit
  {
    const tub = group('Cockpit', 0, 0, 0), p = { parent: tub };
    both((g) => {
      const wall = [11.6, 11.25, 10.9, 10.5, 9.9, 9.4, 8.98], tris = [];
      for (let i = 0; i + 1 < wall.length; i++) {
        const q = (z, k) => [k ? rimX(z) - 0.03 : rimX(z) * 0.86 - 0.04, k ? rimY(z) - 0.015 : FLOOR + 0.02, z];
        const [a, b, c, d] = [q(wall[i], 0), q(wall[i + 1], 0), q(wall[i + 1], 1), q(wall[i], 1)];
        tris.push([a, c, b], [a, d, c]);
      }
      soup(tris.map(([a, b, c]) => { const n = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]); return n > 0 ? [a, c, b] : [a, b, c]; }), M.dark, 'Lining', g, 40);
      box(0.2, 0.42, 1.3, 0.5, -0.58, 10.0, M.dark, { parent: g, bevel: 0.03 }); box(0.16, 0.02, 1.15, 0.5, -0.36, 10.0, M.black, { parent: g });
      for (let i = 0; i < 9; i++) for (const x of [0.45, 0.5, 0.55]) if ((i * 7 + x * 100) % 5 > 1) box(0.022, 0.022, 0.04, x, -0.345, 9.55 + i * 0.1, i % 4 === 1 ? M.red : i % 3 ? M.steel : M.orange, { parent: g });
      box(0.05, 0.12, 0.2, 0.47, -0.27, 10.35, M.black, { parent: g }); cylinder(0.03, 0.16, 0.47, -0.22, 10.35, M.steel, 'y', { parent: g, segments: 8 });
      // Racks with round gauges behind the seat.
      cylinder(0.09, 0.05, 0.42, 0.36, 9.12, M.steel, 'z', { parent: g, segments: 16 }); cylinder(0.055, 0.06, 0.42, 0.36, 9.13, M.ember, 'z', { parent: g, segments: 12 });
      box(0.05, 1.1, 0.08, 0.3, 0.0, 9.1, M.steel, { parent: g }); cylinder(0.06, 0.7, 0.55, -0.2, 9.1, M.metal, 'y', { parent: g, segments: 12 });
      box(0.13, 0.2, 0.05, 0.16, -0.62, 11.0, M.steel, { parent: g, turn: [-0.5, 0, 0] });
    }, tub);
    box(1.1, 0.04, 2.5, 0, FLOOR + 0.03, 10.15, M.black, p); box(1.4, 1.6, 0.05, 0, -0.05, 9.0, M.dark, p);
    // Ejection seat.
    box(0.5, 0.16, 0.5, 0, -0.62, 9.75, M.black, { ...p, bevel: 0.03 }); box(0.48, 0.12, 0.58, 0, -0.48, 9.8, M.seat, { ...p, bevel: 0.05, turn: [-0.12, 0, 0] });
    const seat = group('', 0, -0.42, 9.45, tub); seat.rotation.x = -0.3;
    box(0.52, 0.86, 0.12, 0, 0.42, -0.02, M.black, { parent: seat, bevel: 0.04 });
    for (let i = 0; i < 4; i++) box(0.32, 0.17, 0.07, 0, 0.14 + i * 0.19, 0.07, M.seat, { parent: seat, bevel: 0.03 });
    for (const x of [-0.24, 0.24]) { box(0.1, 0.72, 0.17, x, 0.4, 0.07, M.seat, { parent: seat, bevel: 0.03 }); box(0.12, 0.22, 0.14, x, 0.7, 0.1, M.red, { parent: seat, bevel: 0.03 }); }
    box(0.3, 0.2, 0.13, 0, 0.93, 0.03, M.seat, { parent: seat, bevel: 0.05 }); for (const x of [-0.1, 0.1]) box(0.045, 0.6, 0.015, x, 0.5, 0.12, M.red, { parent: seat });
    // Dashboard: two screens, blue globe on its stand, hood.
    prism([[-0.42, -0.72], [0.42, -0.72], [0.5, -0.36], [0.4, -0.28], [-0.4, -0.28], [-0.5, -0.36]], 10.72, 11.15, M.seat, { ...p, bevel: 0.04 });
    for (const x of [-0.27, 0.27]) {
      box(0.3, 0.22, 0.03, x, -0.44, 10.69, M.black, { ...p, turn: [0.3, -x * 0.9, 0] });
      const s = group('', x, -0.44, 10.67, tub); s.rotation.set(0.3, -x * 0.9, 0);
      for (let i = 0; i < 6; i++) box(0.04 + ((i * 37) % 5) * 0.014, 0.006, 0.004, -0.08, 0.06 - i * 0.022, 0, M.screen, { parent: s });
      lathe([[0.05, 0.002], [0.05, -0.002], [0.044, -0.002]], 0.06, 0.01, 0, M.screen, 'z', { parent: s, segments: 14 });
      box(0.2, 0.06, 0.04, x * 1.35, -0.24, 10.74, M.black, p); for (let i = 0; i < 3; i++) box(0.04, 0.02, 0.01, x * 1.35 - 0.06 + i * 0.06, -0.24, 10.716, M.screen, p);
    }
    box(0.2, 0.3, 0.12, 0, -0.5, 10.66, M.dark, { ...p, bevel: 0.02 }); cylinder(0.06, 0.02, 0, -0.33, 10.68, M.glass, 'y', { ...p, segments: 16 });
  }

  // MARK: Canopy, hinged at its rear edge.
  const HINGE = [0, 0.98, 8.98];
  const canopy = group('Canopy', ...HINGE);
  {
    const inside = new THREE.Group(); inside.position.set(...HINGE.map((v) => -v)); canopy.add(inside);
    const p = { parent: inside };
    const zs = [11.62, 11.3, 10.9, 10.5, 10.1, 9.78, 9.55, 9.3, 9.0];
    // Sections: sill, bulge of the side window, edge of the windscreen.
    const A = (z, k = 0) => [rimX(z) + 0.02 + k, rimY(z) + 0.02, z];
    const B = (z, k = 0) => [rimX(z) + 0.035 + k - 0.03 * clamp((11.3 - z)), rimY(z) + (crown(z) - rimY(z)) * 0.5, z];
    const C = (z, k = 0) => [flatX(z) + k * 0.5, crown(z) + k * 0.7, z];
    const quadStrip = (f, h, list, material, parent) => { const t = []; for (let i = 0; i + 1 < list.length; i++) { const [a, b, c, d] = [f(list[i]), h(list[i]), h(list[i + 1]), f(list[i + 1])]; t.push([a, c, b], [a, d, c]); } return soup(t, material, null, parent, 30); };
    const front = zs.slice(0, 6), frame = (pts, w, h, parent, m = M.metal) => pts.slice(1).forEach((q, i) => bar(pts[i], q, w, h, m, { parent }));
    quadStrip((z) => C(z), (z) => [-C(z)[0], C(z)[1], z], front, M.glass, inside);
    both((g) => {
      quadStrip(A, B, front, M.glass, g); quadStrip(B, C, front, M.glass, g);
      const mid = zs.slice(5, 7); quadStrip(A, B, mid, M.glass, g); quadStrip(B, C, mid, M.glass, g);
      frame(zs.map((z) => A(z)), 0.05, 0.07, g); frame(front.map((z) => C(z)), 0.055, 0.05, g); frame(zs.slice(5).map((z) => C(z)), 0.06, 0.05, g);
      for (const z of [9.78, 9.55]) { bar(A(z), B(z), 0.09, 0.04, M.metal, { parent: g }); bar(B(z), C(z), 0.09, 0.04, M.metal, { parent: g }); }
      bar(B(9.78), B(9.55), 0.05, 0.05, M.metal, { parent: g });
      // Solid rear of the canopy.
      quadStrip((z) => A(z, 0.01), (z) => B(z, 0.01), zs.slice(6), M.dark, g); quadStrip((z) => B(z, 0.01), (z) => C(z, 0.02), zs.slice(6), M.dark, g);
      quadStrip((z) => B(z, -0.03), (z) => A(z, -0.03), zs.slice(6), M.dark, g); quadStrip((z) => C(z, -0.03), (z) => B(z, -0.03), zs.slice(6), M.dark, g);
      box(0.14, 0.05, 0.35, 0.36, crown(9.55) + 0.05, 9.6, M.steel, { parent: g, turn: [0.38, 0, 0] });
    }, inside);
    frame([C(11.62), [-C(11.62)[0], C(11.62)[1], 11.62]], 0.05, 0.05, inside);
    slab([[9.86, crown(9.86) - 0.03], [9.86, crown(9.86) + 0.03], [9.0, 1.02], [9.0, 0.95]], -0.47, 0.47, M.dark, { ...p, bevel: 0.02 });
  }

  // MARK: Hatch and ladder on the port cheek, stored across the nose under the cockpit floor.
  const HX = 0.99, HZ = 10.38, OUT = 0.34;
  box(0.05, 0.5, 0.76, 0.84, -1.19, HZ, M.black); // the recess behind the door
  const door = group('RampDoor', 0.97, -1.45, HZ);
  { const i = new THREE.Group(); i.rotation.z = 0.05; door.add(i); box(0.035, 0.54, 0.78, 0.0, 0.27, 0, M.dark, { parent: i }); box(0.02, 0.4, 0.6, -0.02, 0.27, 0, M.metal, { parent: i }); }
  const ladder = (name, dir, length, hook, y0) => {
    const n = group(name, HX, y0, HZ), p = { parent: n };
    // Drawn hanging (deployed); stored by a quarter turn after the light is baked.
    for (const z of [-0.23, 0.23]) {
      box(0.045, length, 0.05, OUT, (dir * length) / 2, z, M.steel, p);
      if (hook) { box(0.045, 0.2, 0.05, OUT - 0.04, dir * length + 0.07, z, M.steel, { ...p, turn: [0, 0, 0.5] }); box(OUT + 0.12, 0.045, 0.05, OUT / 2 - 0.14, dir * length + 0.15, z, M.steel, p); }
      else box(OUT, 0.04, 0.05, OUT / 2, -0.03, z, M.steel, p);
    }
    for (let y = hook ? 0.42 : 0.14; y < length; y += 0.29) box(0.05, 0.035, 0.46, OUT, dir * y, 0, M.steel, p);
    return n;
  };
  const low1 = ladder('Ramp', -1, 1.25, false, -1.0), top1 = ladder('Ramp_Top', 1, 1.1, true, -1.42);

  // MARK: Landing gear, drawn deployed, folded after the light is baked.
  const GROUND = -2.98;
  /** Leg leaning aft from the hinge to the foot: two side beams, piston, broad two-toed foot. */
  const leg = (name, [x, y, z], reach, mirror = 1) => {
    const n = group(name, x, y, z); n.scale.x = mirror;
    const p = { parent: n }, L = y - GROUND, at = (t, dx = 0, dz = 0) => [dx, -(L - 0.24) * t, -reach * t + dz];
    cylinder(0.09, 0.56, 0, 0, 0, M.steel, 'x', { ...p, segments: 14 });
    for (const e of [-0.19, 0.19]) {
      bar(at(0, e), at(0.62, e), 0.11, 0.26, M.dark, { ...p, bevel: 0.03 }); bar(at(0.08, e * 1.32, 0.02), at(0.5, e * 1.32, 0.02), 0.02, 0.12, M.pale, p);
      bar(at(0.55, e), at(0.98, e), 0.09, 0.2, M.metal, { ...p, bevel: 0.03 }); bar(at(0.6, e * 1.3), at(0.9, e * 1.3), 0.03, 0.08, M.black, p);
      cylinder(0.15, 0.1, e, at(1)[1], at(1)[2], M.steel, 'x', { ...p, segments: 6 }); cylinder(0.07, 0.13, e, at(1)[1], at(1)[2], M.black, 'x', { ...p, segments: 6 });
    }
    bar(at(0.1), at(0.75), 0.13, 0.13, M.steel, { ...p, bevel: 0.04 }); bar(at(0.62), at(0.68), 0.3, 0.3, M.dark, { ...p, bevel: 0.03 });
    bar([0, -0.05, reach < 1.5 ? -0.12 : -0.55], at(0.6, 0, -0.1), 0.07, 0.07, M.steel, p);
    // Foot.
    const fz = -reach;
    box(0.46, 0.09, 0.34, 0, -L + 0.17, fz, M.metal, { ...p, bevel: 0.03 });
    for (const e of [1, -1]) {
      slab([[0.05, 0.2], [0.42, 0.1], [0.52, 0.04], [0.5, 0], [0.05, 0]].map(([a, b]) => [fz + a * e, b - L]), -0.28, 0.28, M.black, { ...p, bevel: 0.025 });
      for (const q of [-0.18, 0, 0.18]) box(0.1, 0.03, 0.26, q, -L + 0.14, fz + 0.27 * e, M.steel, { ...p, turn: [0.27 * e, 0, 0] });
      box(0.62, 0.05, 0.1, 0, -L + 0.06, fz + 0.36 * e, M.dark, p);
    }
    return n;
  };
  const nose = leg('Gear_F', [0, -0.96, 6.45], 1.3);
  const main = leg('Gear_R', [5.42, -0.58, -1.35], 1.55), twin = leg('Gear_L', [-5.42, -0.58, -1.35], 1.55, -1);
  // Wells (dark plates on the skin) and the doors over them.
  const wellY = (z) => curve([[8.6, -1.435], [7.05, -1.19], [6.6, -1.135], [5, -1.005]])(z);
  slab([[8.55, wellY(8.55)], [7.05, wellY(7.05)], [5.05, wellY(5.05)], [5.05, wellY(5.05) - 0.012], [7.05, wellY(7.05) - 0.012], [8.55, wellY(8.55) - 0.012]].reverse(), -0.56, 0.56, M.black, { bevel: 0.002 });
  const doorF = group('GearDoor_F', 0.6, -1.2, 6.8);
  slab([[8.6, -0.02], [7.05, -0.02], [5.0, -0.02], [5.0, -0.06], [7.05, -0.06], [8.6, -0.06]].map(([z, e]) => [z - 6.8, wellY(z) + e + 1.2]), -1.2, 0, M.hull, { parent: doorF, bevel: 0.012 });
  slab([[8.4, 0], [7.05, 0], [5.2, 0], [5.2, -0.03], [7.05, -0.03], [8.4, -0.03]].map(([z, e]) => [z - 6.8, wellY(z) + e + 1.2]), -1.05, -0.15, M.dark, { parent: doorF, bevel: 0.005 });
  both((g, s) => {
    box(1.0, 0.015, 3.4, 5.42, -0.97, -1.75, M.black, { parent: g });
    const d = group(s > 0 ? 'GearDoor_R' : 'GearDoor_L', 4.88 * s, -0.99, -1.75);
    d.scale.x = s;
    box(1.08, 0.035, 3.5, 0.54, -0.01, 0, M.paint, { parent: d }); box(0.9, 0.03, 3.2, 0.54, 0.012, 0, M.dark, { parent: d });
    bar([0.1, -0.03, 1.6], [0.1, -0.03, -1.6], 0.03, 0.015, M.pale, { parent: d }); bar([1.0, -0.03, -0.2], [1.0, -0.03, -1.6], 0.03, 0.015, M.pale, { parent: d });
  });

  // MARK: Stencils
  for (const m of [1, -1]) {
    const flat = (s, c, up) => { const [x, z] = wingXZ(s, c); return [x * m, wingY(x) + (wingT(x, z) + 0.02) * up, z]; };
    const tilt = -0.305;
    const a = [WING.dx * m, tilt * WING.dx, WING.dz], b = [-WING.dz * m, -tilt * WING.dz, WING.dx]; // along the span, toward the leading edge
    const neg = (v) => v.map((q) => -q);
    decal('number', flat(5.85, 0.95, 1), m > 0 ? neg(a) : a, b, 0.72);
    decal('number', flat(6.2, 0.84, -1), m > 0 ? a : neg(a), b, 0.5);
    decal('code', flat(4.95, 1.2, -1), m > 0 ? a : neg(a), b, 0.7);
    decal('step', flat(4.2, 0.2, 1), m > 0 ? neg(a) : a, b, 0.4);
    decal('step', [3.9 * m, -0.195, 5.9], [-0.58, 0, 0.81 * m], [0.81 * m, 0, 0.58], 0.34);
  }
  decal('number', [0, -1.443, -4.35], [1, 0, 0], [0, -0.114, 1], 1.05);
  decal('serial', [0.36, -0.992, 4.5], [-1, 0, 0], [0, 0, -1], 0.4);

  const boxMap = (p, n) => { const [x, y, z] = n.map(Math.abs); return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 3.2); };
  low1.rotation.z = top1.rotation.z = door.rotation.z = 0;
  bake(THREE, root, {
    moving: ['Canopy', 'Ramp', 'Ramp_Top', 'RampDoor', 'Gear_F', 'Gear_R', 'Gear_L', 'GearDoor_F', 'GearDoor_R', 'GearDoor_L'],
    share: { Gear_L: 'Gear_R', GearDoor_L: 'GearDoor_R' },
    keep: (x, y, z) => (Math.abs(x) < 0.9 && y > -0.95 && z > 8.9 && z < 11.7) || (z > 5 && z < 8.6 && y < -0.98 && Math.abs(x) < 0.6) || (Math.abs(Math.abs(x) - 5.42) < 0.52 && y < -0.93 && y > -0.99 && z < 0 && z > -3.5) || (x > 0.75 && x < 0.95 && z > 9.9 && z < 10.8 && y < -0.9),
    noShadow: ['Glass', 'Accent', 'Screen', 'Decal', 'NavWhite', 'EngineGlow'],
    maxEdge: 1.3,
    uv: (material, p, n) => {
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      if (material.name === 'Decal') return decalUV(p);
      if (material.name === 'Fin') return sheetSide(p[1], p[2]);
      if (material.name === 'Wing') return sheetWing(p[0], p[2], up > 0);
      if (material.name !== 'Hull') return boxMap(p, n);
      if (p[1] < -0.12 && p[2] > 5.5 && p[2] < 8.6 && Math.abs(p[0]) > 1.5 && up > 0.4) return PLAIN; // foreplane: no red from the shoulder above
      if (up > 0.4) return sheetTop(p[0], p[2]);
      if (up < -0.45) return sheetBelow(p[0], p[2]);
      if (Math.abs(n[2] / l) > 0.8) return PLAIN;
      if (Math.abs(p[0]) < 1.24 && p[2] < 8.6 && p[2] > 1 && p[1] > -0.6) return PLAIN_DARK; // the back, beside the shoulders
      return sheetSide(p[1], p[2]);
    },
  });
  // Back to flight: legs folded (nose leg forward, main legs aft), ladder across the nose, everything shut.
  nose.rotation.x = STOW.nose; main.rotation.x = twin.rotation.x = STOW.main;
  low1.rotation.z = -Math.PI / 2; top1.rotation.z = Math.PI / 2;
  return root;
}
/** Turns that fold the legs; the .json gives the opposite ones. */
const STOW = { nose: (-121 * Math.PI) / 180, main: (54 * Math.PI) / 180 };
