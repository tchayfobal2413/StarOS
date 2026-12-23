// Original Anvil Arrow, modelled by hand from public reference views (above, below, port, front, rear and
// landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 17.25 × 11.6 m, 3.9 m high on its legs.
// Named nodes for the app: "Canopy" (hinged at its rear edge), "Wing_R/L" (outer wings with their missiles, folded
// upward on the ground), "Fin_R/L" (the tail fins, folded upright on the ground), "Gear_F/R/L" (stored = as built). Materials named "EngineGlow" light up with engine power.

import { detailKit, bake, curve, rounded, clamp } from '../asgard/detail.js';
import { panelTexture } from '../asgard/asgard.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Measures: 2560 px wide views, pitot tip at z = 8.62, fin tips at −8.63. Above 114.7 px a metre, below 113.3,
// port 135.6, front and rear about 190 at the wing tips. Every outline below is in metres.

// MARK: - Shared shapes

/** Fold line of the outer wing. */
const HINGE = { x: 3.08, z: 1.15, slope: 0.0975, y: 0.31 };
const hingeX = (z) => HINGE.x + (z - HINGE.z) * HINGE.slope;
const wingTop = (x) => 0.375 - (x - 2.7) * 0.272;
const wingLow = (x) => -0.29 - (x - 2.2) * 0.092;
const wingLE = curve([[3.08, 1.15], [5.35, -3.72], [5.76, -4.78]]);
const wingTE = curve([[2.5, -4.6], [4.0, -4.06], [5.8, -5.95]]);

/**
 * Half sections of the body: centre top, flat edge, rim, mid slope, upper crease, lower edge of the pale band,
 * intake top, intake bottom, three belly corners, centre bottom.
 */
const T = (z, top, rim, S, L1, L2, L3, L4, C3, C2, C1) => ({ z, p: [[0, top[1]], top, rim, S, L1, L2, L3, L4, C3, C2, C1, [0, C1[1]]] });
const SECTIONS = [
  T(4.62, [0.33, 0.93], [0.4, 0.9], [0.64, 0.6], [1.26, 0.37], [1.32, 0.2], [1.34, 0.0], [0.8, -0.56], [0.68, -0.64], [0.52, -0.83], [0.42, -0.87]),
  T(4.0, [0.34, 1.0], [0.4, 0.98], [0.56, 0.84], [1.6, 0.5], [1.65, 0.28], [1.66, 0.04], [1.08, -0.43], [0.9, -0.55], [0.6, -0.8], [0.48, -0.83]),
  T(3.5, [0.35, 1.05], [0.41, 1.035], [0.52, 0.98], [1.86, 0.57], [1.93, 0.33], [1.94, 0.06], [1.32, -0.34], [1.08, -0.52], [0.66, -0.81], [0.53, -0.84]),
  T(2.95, [0.36, 1.09], [0.42, 1.08], [0.9, 0.93], [2.13, 0.52], [2.2, 0.29], [2.2, 0.03], [1.62, -0.27], [1.2, -0.54], [0.7, -0.85], [0.55, -0.88]),
  T(2.0, [0.4, 1.1], [0.46, 1.09], [1.2, 0.84], [2.58, 0.43], [2.66, 0.22], [2.66, -0.05], [2.08, -0.29], [1.36, -0.62], [0.74, -0.98], [0.55, -1.01]),
  T(1.38, [0.44, 1.1], [0.5, 1.09], [1.45, 0.77], [2.88, 0.37], [2.95, 0.2], [2.96, -0.12], [2.2, -0.32], [1.42, -0.66], [0.76, -1.07], [0.55, -1.1]),
  T(1.36, [0.38, 0.86], [0.42, 1.08], [1.45, 0.77], [2.89, 0.37], [2.96, 0.2], [2.97, -0.12], [2.2, -0.32], [1.42, -0.66], [0.76, -1.075], [0.55, -1.105]),
  T(1.15, [0.52, 0.86], [0.56, 1.06], [1.47, 0.77], [2.98, 0.355], [3.07, 0.2], [3.07, -0.3], [2.2, -0.33], [1.43, -0.67], [0.78, -1.1], [0.55, -1.13]),
  T(0.8, [0.72, 0.86], [0.76, 1.0], [1.5, 0.76], [2.96, 0.35], [3.03, 0.2], [3.03, -0.3], [2.18, -0.33], [1.46, -0.67], [0.84, -1.14], [0.55, -1.18]),
  T(0.25, [0.9, 0.86], [0.94, 0.94], [1.6, 0.73], [2.9, 0.355], [2.97, 0.2], [2.97, -0.3], [2.14, -0.33], [1.5, -0.67], [0.95, -1.14], [0.55, -1.25]),
  T(-0.12, [0.88, 0.86], [0.92, 0.95], [1.66, 0.71], [2.87, 0.36], [2.94, 0.2], [2.94, -0.3], [2.1, -0.33], [1.53, -0.65], [1.02, -1.1], [0.55, -1.22]),
  T(-0.62, [0.52, 0.86], [0.56, 1.03], [1.7, 0.67], [2.82, 0.365], [2.89, 0.2], [2.89, -0.3], [2.08, -0.33], [1.55, -0.63], [1.05, -1.05], [0.55, -1.19]),
  T(-0.66, [0.38, 1.05], [0.42, 1.03], [1.7, 0.67], [2.82, 0.365], [2.89, 0.2], [2.89, -0.3], [2.08, -0.33], [1.55, -0.63], [1.05, -1.04], [0.55, -1.185]),
  T(-1.5, [0.44, 1.06], [0.5, 1.045], [1.74, 0.64], [2.74, 0.37], [2.81, 0.2], [2.81, -0.29], [2.08, -0.32], [1.57, -0.59], [1.12, -0.96], [0.55, -1.12]),
  T(-2.65, [0.44, 1.05], [0.5, 1.03], [1.76, 0.63], [2.62, 0.375], [2.7, 0.22], [2.7, -0.27], [2.1, -0.3], [1.6, -0.52], [1.2, -0.84], [0.58, -1.0]),
];
/** The two rear bodies, each side of the engine: inner top … inner bottom. */
const A = (z, ...p) => ({ z, p });
const REAR = [
  A(-2.65, [0.5, 1.03], [1.12, 0.84], [1.76, 0.63], [2.62, 0.375], [2.7, 0.22], [2.7, -0.27], [2.1, -0.3], [1.6, -0.52], [1.2, -0.84], [0.58, -1.0]),
  A(-3.4, [1.16, 0.83], [1.4, 0.75], [1.78, 0.63], [2.56, 0.385], [2.63, 0.25], [2.63, -0.13], [2.1, -0.22], [1.65, -0.42], [1.35, -0.62], [1.02, -0.76]),
  A(-4.05, [1.7, 0.66], [1.73, 0.65], [1.8, 0.63], [2.49, 0.4], [2.57, 0.3], [2.56, 0.02], [2.12, -0.1], [1.75, -0.24], [1.55, -0.34], [1.42, -0.36]),
  A(-4.7, [1.69, 0.66], [1.74, 0.65], [1.84, 0.63], [2.42, 0.43], [2.5, 0.35], [2.42, 0.12], [2.15, 0.0], [1.95, 0.0], [1.78, 0.1], [1.66, 0.36]),
  A(-5.25, [1.68, 0.65], [1.74, 0.645], [1.9, 0.61], [2.26, 0.49], [2.34, 0.42], [2.26, 0.2], [2.1, 0.09], [1.95, 0.09], [1.78, 0.2], [1.66, 0.42]),
  A(-6.84, [1.67, 0.62], [1.72, 0.61], [1.8, 0.59], [1.97, 0.53], [2.02, 0.49], [2.0, 0.43], [1.93, 0.4], [1.86, 0.41], [1.75, 0.45], [1.66, 0.52]),
];
const between = (list, z, i) => {
  if (z >= list[0].z) return list[0].p[i];
  for (let k = 1; k < list.length; k++) {
    if (z >= list[k].z) {
      const t = (list[k - 1].z - z) / (list[k - 1].z - list[k].z), a = list[k - 1].p[i], b = list[k].p[i];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
  }
  return list.at(-1).p[i];
};
const heightAt = (points, x) => curve(points)(x);
/** Height of the skin above (x, z), and of the belly below it. */
const topAt = (x, z) => heightAt(z > -2.65 ? [2, 3, 4].map((i) => between(SECTIONS, z, i)).concat([[0, between(SECTIONS, z, 2)[1]]]) : [0, 1, 2, 3].map((i) => between(REAR, z, i)), Math.abs(x));
const lowAt = (x, z) => heightAt(z > -2.65 ? [6, 7, 8, 9, 10].map((i) => between(SECTIONS, z, i)) : [5, 6, 7, 8, 9].map((i) => between(REAR, z, i)), Math.abs(x));

// MARK: - Markings: one drawn sheet: half the ship from above, from below, and its side

const SHEET = 2048;
const K = 119; // pixels a metre
const ROW = { top: 2, below: 712, side: 1424 };
const FRONT_Z = 8.4, TOP_Y = 1.9;
const along = (z) => ((FRONT_Z - z) * K) / SHEET;
const sheetTop = (x, z) => [along(z), 1 - (ROW.top + Math.abs(x) * K) / SHEET];
const sheetBelow = (x, z) => [along(z), 1 - (ROW.below + Math.abs(x) * K) / SHEET];
const sheetSide = (y, z) => [along(z), 1 - (ROW.side + (TOP_Y - y) * K) / SHEET];
const PLAIN = [0.988, 0.012];

const GREY = '#6b6b6b', DARK = '#4b4b4c', COAL = '#2b2b2c', WHITE = '#d2d2cf', LIGHT = '#a3a3a1', RED = '#b5302c', LINE = '#dcdcd8';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(5);
  g.fillStyle = GREY;
  g.fillRect(0, 0, SHEET, SHEET);
  const path = (p, close = true) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); if (close) g.closePath(); };
  const fill = (color, ...p) => { path(p); g.fillStyle = color; g.fill(); };
  const line = (color, w, ...p) => { path(p, false); g.lineWidth = w; g.strokeStyle = color; g.lineJoin = 'round'; g.stroke(); };
  const seam = (...p) => { line('rgba(14,14,14,0.75)', 0.014, ...p); g.save(); g.translate(-0.009, 0.009); line('rgba(235,235,230,0.22)', 0.007, ...p); g.restore(); };
  const loop = (...p) => seam(...p, p[0]);
  const rect = (color, a0, a1, b0, b1) => fill(color, [a0, b0], [a1, b0], [a1, b1], [a0, b1]);
  const hatch = (a0, a1, b0, b1) => loop([a0, b0], [a1, b0], [a1, b1], [a0, b1]);
  /** Row of rivets along a path. */
  const rivets = (step, ...p) => {
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = [p[i], p[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = 0; k < n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n, y = a[1] + ((b[1] - a[1]) * k) / n;
        g.fillStyle = 'rgba(12,12,12,0.55)'; g.fillRect(x - 0.012, y - 0.012, 0.024, 0.024);
        g.fillStyle = 'rgba(250,250,245,0.4)'; g.fillRect(x - 0.004, y - 0.012, 0.012, 0.012);
      }
    }
  };
  const ring = (a, b, r, color = 'rgba(14,14,14,0.75)', w = 0.014) => { g.beginPath(); g.arc(a, b, r, 0, 7); g.lineWidth = w; g.strokeStyle = color; g.stroke(); };
  const tri = (a, b, s) => { line(RED, 0.022, [a, b - s], [a, b + s], [a - s * 1.5, b], [a, b - s], [a, b + s]); };
  const louvre = (a, b, n, l, step = 0.07) => { for (let i = 0; i < n; i++) line('#161616', 0.026, [a - i * step, b], [a - i * step - l * 0.35, b + l]); };
  const wear = (a0, a1, b0, b1, n) => {
    for (let i = 0; i < n; i++) {
      const w = 0.12 + rnd() * 0.9, h = 0.06 + rnd() * 0.4;
      g.fillStyle = rnd() < 0.55 ? `rgba(15,15,15,${0.008 + rnd() * 0.022})` : `rgba(240,240,235,${0.006 + rnd() * 0.02})`;
      g.fillRect(a1 + rnd() * (a0 - a1) - w / 2, b0 + rnd() * (b1 - b0), w, h);
    }
    for (let i = 0; i < n; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(245,245,240,0.22)' : 'rgba(10,10,10,0.25)'; g.fillRect(a1 + rnd() * (a0 - a1), b0 + rnd() * (b1 - b0), 0.02 + rnd() * 0.07, 0.009); }
  };
  /** Draws in [z, second axis] metres, clipped to one row of the sheet. */
  const view = (y, height, flip, draw) => {
    g.save();
    g.beginPath(); g.rect(0, y, SHEET, height); g.clip();
    g.setTransform(-K, 0, 0, flip ? -K : K, FRONT_Z * K, flip ? y + TOP_Y * K : y);
    draw();
    g.restore();
  };
  const HZ = (z, d = 0) => [z, hingeX(z) + d];

  // Seen from above: [z, x].
  view(ROW.top, 708, false, () => {
    // Nose.
    rect(DARK, 8.4, 5.4, 0, 1.4);
    seam([7.6, 0], [7.6, 0.46]); seam([7.35, 0], [7.35, 0.4]);
    for (let i = 0; i < 6; i++) rect('#1b1b1b', 7.72 - i * 0.035, 7.705 - i * 0.035, 0, 0.09);
    // Pale band from the canopy to the boom.
    const band = [[5.52, 0.6], [4.75, 0.7], [4.6, 0.76], [3.2, 1.24], [1.3, 1.86], [0.42, 2.22], [0.2, 2.28], [0.0, 2.26], [-1.15, 1.85], [-1.65, 2.34], [-3.95, 2.2], [-4.62, 2.12], [-5.15, 1.75], [-6.7, 1.71]];
    fill(WHITE, ...band, [-6.9, 1.94], [-5.2, 2.09], [-4.75, 2.5], [-4.7, 2.6], [1.7, 3.2], [1.7, 2.78], [3.4, 1.98], [5.4, 0.97]);
    line('#3d3d3d', 0.012, ...band);
    rivets(0.09, ...band.slice(2, 7).map(([a, b]) => [a, b - 0.05]));
    line('rgba(60,60,60,0.5)', 0.18, [3.2, 1.13], [1.3, 1.75], [0.4, 2.12], [0.0, 2.15], [-1.1, 1.75], [-1.3, 1.78]);
    // Panels of the pale band.
    seam([3.05, 1.0], [3.4, 1.88], [3.45, 2.0]); rivets(0.08, [3.0, 1.0], [3.35, 1.88]);
    hatch(4.46, 4.25, 0.94, 1.12); hatch(4.2, 3.3, 1.02, 1.14); ring(4.88, 0.85, 0.045);
    seam([2.4, 2.4], [0.75, 2.26]); seam([1.72, 2.34], [0.4, 2.97]); seam([-0.7, 2.02], [-1.4, 2.78]); seam([2.0, 1.66], [1.92, 1.8], [0.3, 2.36], [-0.1, 2.38], [-1.0, 2.05]);
    rivets(0.09, [2.4, 2.42], [1.9, 2.62], [1.7, 2.78]); rivets(0.09, [-1.7, 2.58], [-4.4, 2.34]); rect(COAL, -0.95, -1.22, 2.05, 2.1); rect(COAL, -0.95, -1.22, 2.12, 2.17);
    fill(DARK, [1.7, 2.8], [0.9, 2.74], [0.4, 2.97], [0.6, 3.3], [1.4, 3.3]);
    tri(2.88, 1.72, 0.09); tri(-4.42, 2.2, 0.07);
    // Grey back.
    line('rgba(0,0,0,0.12)', 0.2, [2.75, 0.34], [2.1, 0.62], [0.4, 1.2], [0, 1.1], [-1.15, 0.6], [-2.6, 0.6]);
    seam([4.55, 0.45], [4.55, 0]); seam([5.3, 0.62], [2.8, 0.42], [2.8, 0]); seam([2.8, 0.42], [2.1, 0.64], [1.42, 0.5]); rivets(0.09, [4.0, 0.36], [2.85, 0.36], [2.1, 0.58], [1.45, 0.42], [1.45, 0]);
    seam([2.1, 0.64], [3.05, 1.0]); seam([2.05, 0.7], [0.7, 1.2]); seam([0.6, 1.2], [1.12, 1.7], [1.16, 1.98]); hatch(3.93, 3.15, 0.15, 0.26);
    louvre(3.32, 0.78, 5, 0.13); line('#1c1c1c', 0.035, [2.82, 1.07], [1.32, 1.62]); hatch(2.75, 2.35, 0.98, 1.1);
    line(DARK, 0.05, [2.0, 0.78], [0.75, 1.18]); line(DARK, 0.05, [1.95, 0.7], [0.7, 1.1]);
    ring(1.05, 1.82, 0.06, '#1a1a1a', 0.03); ring(0.87, 1.88, 0.06, '#1a1a1a', 0.03);
    // Dark frame of the turret well, running aft beside the spine.
    fill(DARK, [1.62, 0], [1.62, 0.42], [1.3, 0.72], [0.4, 1.14], [0.05, 1.14], [-1.15, 0.7], [-2.55, 0.7], [-2.35, 0.48], [-1.2, 0.44], [-0.6, 0.55], [0, 0.9], [0.4, 0.9], [1.1, 0.5], [1.36, 0.36], [1.36, 0]);
    seam([1.62, 0], [1.62, 0.42], [1.3, 0.72], [0.4, 1.14], [0.05, 1.14], [-1.15, 0.7], [-2.6, 0.7]); rivets(0.09, [1.3, 0.76], [0.4, 1.18], [0.05, 1.18], [-1.15, 0.74], [-2.6, 0.74]);
    rect(COAL, 1.34, -0.62, 0, 0.98); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI; line('rgba(150,150,150,0.35)', 0.012, [0.3 + Math.cos(a) * 0.72, Math.sin(a) * 0.72], [0.3 + Math.cos(a) * 0.82, Math.sin(a) * 0.82]); } ring(0.3, 0, 0.84, 'rgba(150,150,150,0.4)', 0.012); ring(0.3, 0, 0.7, 'rgba(150,150,150,0.4)', 0.012);
    seam([-0.35, 1.05], [-1.3, 1.94]); seam([-0.05, 1.68], [-0.8, 1.6], [-1.15, 1.5], [-3.65, 1.52]); seam([-1.15, 1.72], [-3.95, 1.78], [-4.05, 1.68], [-6.8, 1.68]); rivets(0.09, [-1.2, 1.76], [-3.9, 1.82]); hatch(-1.2, -1.9, 1.28, 1.48);
    fill('#3a3a3a', [-1.2, 1.88], [-1.75, 1.88], [-3.05, 1.97], [-2.1, 2.05], [-1.45, 2.05]); fill('#9b9b99', [-1.65, 1.9], [-1.85, 1.9], [-2.06, 1.99], [-1.9, 2.04]); louvre(-1.3, 1.9, 6, 0.13);
    seam([-1.7, 2.3], [-3.7, 2.17]); rivets(0.09, [-1.72, 2.27], [-3.7, 2.14]); hatch(-2.55, -2.65, 0.78, 0.84);
    fill(RED, [-2.38, 0.5], [-2.52, 0.5], [-2.74, 0.72], [-2.56, 0.72]);
    hatch(-5.85, -6.2, 1.83, 1.92); rivets(0.08, [-5.2, 1.76], [-6.75, 1.72]);
    // Fins.
    fill('#707070', [-4.7, 2.54], [-5.2, 2.1], [-6.95, 1.95], [-8.8, 4.3], [-7.5, 4.3]);
    seam([-6.1, 2.05], [-5.55, 2.45], [-7.55, 4.0], [-7.6, 4.2]); rivets(0.08, [-5.65, 2.5], [-7.1, 2.32]); seam([-6.05, 2.4], [-7.75, 3.98]); seam([-6.8, 2.48], [-8.1, 4.0]); seam([-7.55, 3.98], [-8.45, 4.0]); ring(-5.68, 2.5, 0.05, '#111', 0.04); ring(-6.85, 2.7, 0.045); ring(-7.8, 3.78, 0.045); hatch(-7.45, -7.62, 3.62, 3.78);
    fill('#2a2a2a', [-6.0, 2.78], [-6.35, 2.72], [-6.25, 2.8]); fill('#2a2a2a', [-6.85, 3.52], [-7.15, 3.46], [-7.05, 3.54]); rect('#222', -7.05, -7.22, 2.68, 2.71); rect('#222', -7.95, -8.05, 3.73, 3.76);
    fill(RED, [-7.12, 2.42], [-7.24, 2.42], [-8.56, 4.02], [-8.36, 4.02]);
    // Outer wing: dark leading edge, pale field, grey flap behind its red line.
    const LEt = (z, d) => [z, 3.08 + (1.15 - z) * 0.454 - d];
    fill('#5a5a5a', HZ(1.3), HZ(-4.8), [-6.2, 5.95], [-4.8, 5.95]);
    fill(WHITE, HZ(-0.4, 0.06), HZ(-2.12, 0.06), [-3.12, 3.8], [-3.22, 3.88], [-3.8, 3.98], [-4.1, 4.02], [-5.55, 5.42], [-5.5, 5.56], LEt(-4.62, 0.12), LEt(-1.4, 0.27), [-1.22, 3.75], [-1.2, 3.55], [-1.05, 3.42]);
    line('rgba(20,20,20,0.6)', 0.012, HZ(-0.4, 0.06), [-1.05, 3.42], [-1.2, 3.55], [-1.22, 3.75], LEt(-1.4, 0.27), LEt(-4.62, 0.12)); hatch(-0.12, -0.38, 3.17, 3.28);
    fill(GREY, HZ(-2.2, 0.05), HZ(-4.8, 0.02), [-4.0, 4.0], [-3.3, 3.78]);
    line(RED, 0.09, HZ(-2.14, 0.06), [-3.1, 3.72], [-3.25, 3.82], [-3.82, 3.92]); seam([-2.4, 2.72], [-3.25, 3.65], [-3.9, 3.74]); line('#444', 0.02, [-2.62, 2.84], [-4.1, 2.7]); ring(-2.62, 2.84, 0.05);
    fill('#2d2d2d', [-3.98, 2.8], [-4.12, 2.78], [-3.7, 3.72], [-3.56, 3.72]); fill('#2d2d2d', [-3.8, 3.04], [-3.88, 3.03], [-3.72, 3.42], [-3.62, 3.43]); line(LINE, 0.022, [-4.32, 2.78], [-3.88, 3.75]); seam([-4.45, 2.58], [-3.9, 3.78]);
    line(LINE, 0.022, LEt(0.72, 0.1), LEt(0.15, 0.1)); line(LINE, 0.022, LEt(-0.05, 0.1), LEt(-1.9, 0.1)); line(LINE, 0.022, LEt(-2.25, 0.1), LEt(-4.1, 0.1));
    rivets(0.09, LEt(0.4, 0.22), LEt(-4.5, 0.2)); rivets(0.09, HZ(0.6, 0.06), HZ(-2.0, 0.06)); seam(LEt(-1.4, 0.3), LEt(-1.8, 0)); rivets(0.09, [-0.6, 3.1], [-2.3, 3.05]);
    seam([-0.5, 3.05], [-1.5, 3.52], [-2.75, 3.68]); rivets(0.09, [-1.55, 3.56], [-2.8, 3.73]); fill('#8a8a88', [-1.75, 3.5], [-2.68, 3.65], [-2.75, 3.68], [-1.8, 3.55]); ring(-1.33, 3.6, 0.06); loop([-1.48, 3.75], [-2.05, 4.03], [-1.98, 4.18], [-1.4, 3.9]); hatch(-4.72, -4.88, 5.35, 5.52);
    line('#444', 0.02, [-3.92, 4.24], [-5.25, 5.42]); line('#555', 0.02, [-4.15, 4.62], [-4.7, 5.12]); line('#555', 0.02, [-4.25, 4.62], [-4.78, 5.12]); rivets(0.08, [-4.15, 4.2], [-5.5, 5.4]);
    seam([-3.9, 4.02], [-5.75, 5.72]); hatch(-1.35, -1.9, 0, 0); wear(8, -8.6, 0, 5.8, 420);
  });

  // Seen from below: [z, x].
  view(ROW.below, 708, false, () => {
    fill(GREY, [8.4, 0], [8.4, 1.4], [4.8, 1.3], [3, 1.9], [-4, 1.6], [-4, 0]);
    // Nose panels.
    seam([6.7, 0], [6.7, 0.28], [7.4, 0.3]); hatch(6.45, 5.62, 0, 0.18); seam([5.05, 0], [5.05, 0.75]); hatch(4.85, 4.57, 0, 0.16); fill('#d8d8d5', [4.5, 0.02], [4.5, 0.16], [4.28, 0.13], [4.28, 0.05]); rect('#1a1a1a', 5.0, 4.93, 0, 0.17); hatch(5.23, 5.1, 0.02, 0.18);
    line(LINE, 0.012, [3.5, 0.02], [3.5, 0.2], [3.45, 0.23], [1.55, 0.23], [1.5, 0.2], [1.5, 0.02], [3.5, 0.02]); rect('#565656', 3.46, 1.54, 0.04, 0.2);
    seam([7.2, 0.35], [4.5, 0.3], [3.4, 0.33], [3.3, 0.45]); fill('#262626', [5.9, 0.55], [5.75, 0.58], [5.6, 0.55]);
    // Belly keel strips, light flanks.
    seam([4.4, 0.55], [-0.1, 0.55], [-0.35, 0.62]); rivets(0.08, [4.3, 0.55], [0, 0.55]);
    fill(DARK, [4.4, 0.56], [0, 0.56], [-1.1, 1.05], [-4, 1.35], [-4, 1.52], [-0.9, 1.28], [0, 0.76], [4.1, 0.8]); rivets(0.08, [3.9, 0.76], [0, 0.76], [-0.85, 1.24], [-3.9, 1.46]);
    fill('#8b8b8a', [4.0, 0.82], [0.0, 0.77], [-0.75, 1.22], [0.95, 1.8], [2.0, 1.25], [3.4, 1.18]);
    fill(LIGHT, [4.3, 0.75], [3.3, 1.18], [1.95, 1.22], [1.0, 1.75], [1.0, 1.95], [1.55, 2.12], [0.4, 2.8], [2.0, 2.2], [2.7, 1.9]); line('rgba(20,20,20,0.6)', 0.012, [4.0, 0.85], [3.3, 1.18], [1.95, 1.22], [1.0, 1.75], [1.0, 1.95]); rivets(0.08, [3.2, 1.15], [1.95, 1.19], [1.0, 1.71]);
    louvre(3.45, 0.92, 5, 0.18, 0.1); line('#3f3f3f', 0.016, [2.6, 0.84], [0.15, 0.84], [0.15, 0.94], [2.6, 0.94], [2.6, 0.84]); line('#4d4d4d', 0.02, [2.5, 0.89], [0.2, 0.89]); ring(1.02, 1.55, 0.09, '#333', 0.02); ring(1.02, 1.55, 0.055, '#333', 0.02); tri(2.5, 1.65, 0.1);
    // Leg bays with their doors.
    fill(DARK, [0.95, 1.82], [-0.7, 1.24], [-4, 1.48], [-5.0, 1.75], [-4.9, 2.2], [-2.2, 2.35], [-0.8, 2.1], [0.9, 2.05]);
    line(LINE, 0.012, [0.6, 1.88], [-0.4, 1.53], [-1.2, 1.53], [-1.2, 1.9], [0.6, 1.9]); line(LINE, 0.012, [-1.28, 1.53], [-2.2, 1.53], [-2.9, 1.63], [-2.92, 1.9], [-1.28, 1.9], [-1.28, 1.53]); rivets(0.08, [0.8, 1.98], [-3.9, 1.98]);
    fill('#2c2c2c', [-3.05, 1.65], [-4.0, 1.85], [-3.05, 1.92]);
    seam([-3.0, 0], [-3.0, 0.6]); hatch(-0.35, -2.8, 0, 0.5); for (const x of [0.1, 0.3]) line('#2a2a2a', 0.025, [-0.9, x], [-2.35, x]); line('#3f3f3f', 0.016, [-0.75, 0.7], [-2.9, 0.74], [-2.9, 0.82], [-0.75, 0.78], [-0.75, 0.7]); line(RED, 0.1, [-2.78, 0], [-2.78, 0.5], [-2.95, 0.66]); hatch(-3.05, -3.3, 1.18, 1.26);
    // Gun channel and boom.
    fill(LIGHT, [1.5, 2.15], [-0.8, 2.16], [-2.2, 2.34], [-4.9, 2.14], [-5.2, 1.88], [-7, 1.7], [-7, 2.05], [-5.4, 2.2], [-4.95, 2.52], HZ(0.9, -0.05), [0.6, 2.75]); rivets(0.09, HZ(0.5, -0.1), HZ(-4.6, -0.1)); line('#5a5a5a', 0.04, [-1.3, 2.6], [-2.1, 2.6]);
    // Fins.
    fill('#707070', [-4.7, 2.54], [-5.4, 2.2], [-6.95, 1.98], [-8.8, 4.3], [-7.5, 4.3]);
    seam([-6.1, 2.05], [-5.55, 2.45], [-7.55, 4.0], [-7.6, 4.2]); rivets(0.08, [-5.65, 2.5], [-7.1, 2.32]); seam([-6.05, 2.4], [-7.75, 3.98]); seam([-6.8, 2.48], [-8.1, 4.0]); ring(-5.68, 2.5, 0.05, '#111', 0.04); ring(-6.85, 2.7, 0.045);
    fill(RED, [-7.12, 2.42], [-7.24, 2.42], [-8.56, 4.02], [-8.36, 4.02]);
    // Outer wing.
    const LEb = (z, d) => [z, 3.08 + (1.15 - z) * 0.454 - d];
    fill(GREY, HZ(1.3), HZ(-4.8), [-6.2, 5.95], [-4.8, 5.95]);
    fill(LIGHT, HZ(0.0, 0.05), HZ(-2.2, 0.05), [-3.2, 3.8], [-3.95, 3.98], [-4.5, 4.4], [-5.0, 4.95], [-4.15, 4.95], LEb(-3.1, 0.35), LEb(-1.7, 0.33), LEb(-0.6, 0.45));
    fill('#5e5e5e', HZ(-2.3, 0.05), HZ(-4.75, 0.02), [-4.05, 4.0], [-3.4, 3.8]); line(RED, 0.09, HZ(-2.24, 0.06), [-3.2, 3.74], [-3.35, 3.86], [-3.95, 3.95]); line(RED, 0.02, HZ(0.9, 0.02), HZ(-2.1, 0.02));
    fill('#d0d0cd', [-4.1, 2.7], [-4.7, 2.56], [-4.0, 3.95], [-3.75, 3.8]); fill('#2d2d2d', [-4.2, 2.8], [-4.34, 2.8], [-3.95, 3.7], [-3.8, 3.72]); fill('#3a3a3a', [-4.0, 3.1], [-4.06, 3.1], [-3.9, 3.5], [-3.82, 3.5]);
    seam([-0.4, 3.2], [-3.0, 3.24]); ring(-0.55, 3.12, 0.06); rivets(0.09, LEb(0.2, 0.4), LEb(-3.6, 0.36)); seam(LEb(-1.6, 0.05), [-2.2, 4.25]); loop([-3.72, 4.7], [-4.2, 4.95], [-4.15, 5.05], [-3.65, 4.85]); hatch(-2.05, -2.45, 3.95, 4.08); seam([-4.2, 4.3], [-5.1, 5.0]);
    wear(8, -8.6, 0, 5.8, 420); rect('rgba(255,255,250,0.14)', 8.4, -9, 0, 6);
  });

  // Seen from the side: [z, y].
  view(ROW.side, 420, true, () => {
    rect(DARK, 8.4, 5.3, -1.4, 1.9);
    // Pale stripe of the nose, then the band under the crease.
    fill(WHITE, [7.22, -0.297], [6.0, 0.0], [5.5, 0.2], [4.6, 0.6], [1.2, 0.6], [1.2, 0.3], [1.92, 0.36], [2.05, 0.2], [2.95, 0.29], [3.5, 0.33], [4.0, 0.28], [4.62, 0.2], [5.5, 0.03], [6.0, -0.09], [7.16, -0.375]);
    fill(RED, [4.78, 0.3], [4.12, 0.43], [4.0, 0.36], [4.9, 0.19]);
    rect('#77777a', 1.25, 1.95, -0.1, 0.33);
    fill('#5d5d5d', [5.4, 0.02], [4.62, 0.19], [3.5, 0.32], [2.05, 0.19], [1.9, 0.33], [1.2, 0.33], [1.2, -0.35], [5.4, -0.35]);
    seam([7.6, -0.6], [6.3, -0.48], [5.4, -0.42]); rivets(0.09, [7.5, -0.56], [6.3, -0.45], [5.5, -0.4]); seam([6.0, 0.02], [5.85, -0.25], [5.85, -0.42]); rect(LIGHT, 6.4, 6.37, 0.0, -0.45); loop([7.46, -0.2], [7.36, -0.18], [7.34, -0.28], [7.43, -0.32]); rect('#111', 7.43, 7.37, -0.21, -0.29);
    fill('#2a2a2a', [6.55, -0.53], [6.2, -0.5], [6.05, -0.55], [6.5, -0.58]); seam([5.9, -0.45], [5.4, -0.75], [5.35, -1.0]); ring(5.4, -0.5, 0.06, '#1c1c1c', 0.025);
    seam([3.55, 0.6], [3.7, 0.5], [3.45, 0.1]); seam([2.1, 0.1], [1.4, 0.0]); rect(COAL, 1.82, 1.55, 0.21, 0.25); rect(COAL, 1.82, 1.55, 0.15, 0.19); rivets(0.09, [3.4, 0.05], [1.5, -0.1]);
    // Fold wall and wing edge.
    fill('#666', [1.2, 0.4], [1.2, -0.6], [-6.3, -1.2], [-6.3, 0.2], [-4, 0.45]); line(LINE, 0.02, [1.4, 0.0], [0.9, -0.3], [0.7, -0.33]); seam([-1.0, 0.0], [-1.1, -0.2], [-1.45, -0.45]);
    fill(GREY, [1.0, 0.7], [-4.7, 0.7], [-4.7, 0.36], [1.0, 0.36]);
    fill(DARK, [-2.6, 1.2], [-7, 0.8], [-7, 0.0], [-2.6, -1.1]);
    wear(8.2, -8.4, -1.1, 1.6, 260);
  });
  g.fillStyle = DARK; g.fillRect(1990, 1990, 58, 58);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Small stencils: [text, x, y, width and height in the atlas]. */
const STENCILS = { danger: ['DANGER', 0, 0, 160, 40], step: ['NO STEP', 0, 44, 200, 40], rescue: ['RESCUE', 0, 88, 128, 28], serial: ['AR-07', 128, 88, 120, 40] };
function stencilSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = 'rgba(222,222,216,0.004)';
  g.fillRect(0, 0, 256, 256);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [text, x, y, w, h] of Object.values(STENCILS)) {
    g.save();
    g.fillStyle = 'rgb(222,222,216)';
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

/** Turns that store the legs; the .json gives the opposite ones. */
const STOW = { nose: (98 * Math.PI) / 180, main: (-104 * Math.PI) / 180 };
const GROUND = -2.25;

// MARK: - The ship

export function buildArrow(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.25, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x9a9a9a, { map: hullSheet(THREE), metalness: 0.2, roughness: 0.5 }),
    paint: mat('Paint', 0x4a4a4b, { map: panels, metalness: 0.25, roughness: 0.5 }),
    dark: mat('Dark', 0x262627, { map: panels, metalness: 0.35, roughness: 0.5 }),
    black: mat('Black', 0x0e0e0f, { metalness: 0.4, roughness: 0.6 }),
    steel: mat('Steel', 0x9a9b9b, { metalness: 0.85, roughness: 0.33 }),
    metal: mat('Metal', 0x5f6061, { map: panels, metalness: 0.7, roughness: 0.42 }),
    leg: mat('Leg', 0x8b8c8b, { metalness: 0.3, roughness: 0.5 }),
    red: mat('Trim', 0x8a1c18, { metalness: 0.2, roughness: 0.5 }),
    pale: mat('Pale', 0xa8a8a5, { metalness: 0.15, roughness: 0.55 }),
    blue: mat('Blue', 0x5b7f9c, { metalness: 0.2, roughness: 0.5 }),
    seat: mat('Seat', 0x1b1c1e, { metalness: 0.05, roughness: 0.85 }),
    orange: mat('Orange', 0xa83a12, { roughness: 0.55 }),
    glass: mat('Glass', 0x1c2226, { metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.2, side: THREE.DoubleSide }),
    screen: mat('Screen', 0x2f9d70, { emissive: 0x1fb877, emissiveIntensity: 0.9 }),
    ember: mat('Accent', 0xd02018, { emissive: 0xd01808, emissiveIntensity: 1.0 }),
    lamp: mat('NavWhite', 0xeaf4ff, { emissive: 0xd8ecff, emissiveIntensity: 1.5 }),
    glow: mat('EngineGlow', 0xa8d0ff, { emissive: 0x3a86ff, emissiveIntensity: 1.6 }),
    decal: mat('Decal', 0xffffff, { map: stencilSheet(THREE), transparent: true, alphaTest: 0.25, roughness: 0.6 }),
  };
  const root = new THREE.Group();
  root.name = 'AnvilArrow';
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
  const whole = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])];
  const zx = (...p) => p.map(([z, x]) => [x, z]);
  /** Thin plate lying on the skin, outline in [z, x]. */
  const pad = (points, h, material, options = {}) => shell(zx(...points), (x, z) => topAt(x, z) + h, (x, z) => topAt(x, z) - 0.03, material, { cell: 0.45, round: Math.min(0.02, h * 0.8), ...options });
  const padLow = (points, h, material, options = {}) => shell(zx(...points), (x, z) => lowAt(x, z) + 0.03, (x, z) => lowAt(x, z) - h, material, { cell: 0.45, round: Math.min(0.02, h * 0.8), ...options });

  const decals = [];
  const decal = (name, centre, right, up, width) => {
    const [, x, y, w, h] = STENCILS[name];
    const c = new THREE.Vector3(...centre), r = new THREE.Vector3(...right).normalize();
    const n = new THREE.Vector3().crossVectors(r, new THREE.Vector3(...up)).normalize();
    const u = new THREE.Vector3().crossVectors(n, r);
    const W = width / 2, H = (W * h) / w;
    const p = (a, b) => c.clone().addScaledVector(r, a * W).addScaledVector(u, b * H).toArray();
    const [a, b, d, e] = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
    decals.push({ c, r, u, n, W, H, x, y, w, h });
    return [[a, b, d], [a, d, e]];
  };
  const decalUV = (p) => {
    const v = new THREE.Vector3();
    let best = [0, 0], off = Infinity;
    for (const d of decals) {
      v.set(...p).sub(d.c);
      const a = v.dot(d.r) / d.W, b = v.dot(d.u) / d.H, o = Math.abs(v.dot(d.n));
      if (Math.abs(a) > 1.02 || Math.abs(b) > 1.02 || o > off) continue;
      off = o;
      best = [(d.x + ((a + 1) / 2) * d.w) / 256, 1 - (d.y + ((1 - b) / 2) * d.h) / 256];
    }
    return best;
  };

  // MARK: Body, one skin from the nose frame to the engine: hollow at the cockpit and at the turret.
  const FLOOR = -0.52;
  const rings = [];
  const push = (z, half) => rings.push(whole(half.map(([x, y, zz]) => [x, y, zz ?? z])));
  /** The nose is cut on a slant: its face leans back in two planes. */
  const faceZ = curve([[-0.47, 7.95], [-0.72, 7.76], [-1.05, 7.1]]);
  const NOSE = [[0, -0.47], [0.2, -0.47], [0.32, -0.475], [0.36, -0.49], [0.41, -0.54], [0.44, -0.59], [0.465, -0.65], [0.465, -0.72], [0.43, -0.86], [0.39, -0.99], [0.33, -1.045], [0, -1.05]];
  const face = (d, back, f = 1) => NOSE.map(([x, y]) => { const cy = -0.76, k = 1 - d / 0.3; const yy = cy + (y - cy) * k; return [x * (1 - d / 0.47) * f, yy, faceZ(yy) - back]; });
  push(0, face(0.075, 0.3, 0.94));
  push(0, face(0.075, 0.012));
  push(0, face(0.02, -0.004));
  push(0, face(0, 0.02));
  const slant = (z, zl, p) => { const y0 = p[0][1], y1 = p.at(-1)[1]; push(0, p.map(([x, y]) => [x, y, z + ((zl - z) * (y0 - y)) / (y0 - y1)])); };
  slant(7.5, 6.95, [[0, -0.17], [0.22, -0.17], [0.34, -0.18], [0.41, -0.25], [0.485, -0.36], [0.51, -0.45], [0.53, -0.58], [0.525, -0.68], [0.48, -0.86], [0.41, -1.0], [0.34, -1.05], [0, -1.05]]);
  slant(7.14, 6.75, [[0, 0.0], [0.25, 0.0], [0.38, -0.015], [0.47, -0.13], [0.555, -0.27], [0.585, -0.37], [0.6, -0.56], [0.59, -0.66], [0.52, -0.87], [0.42, -1.0], [0.34, -1.04], [0, -1.04]]);
  const open = (z, zl, rim, S, ...rest) => slant(z, zl, [[0, FLOOR], [rim[0] - 0.05, FLOOR], rim, S, ...rest, [0, rest.at(-1)[1]]]);
  open(7.1, 6.72, [0.37, -0.01], [0.48, -0.12], [0.56, -0.26], [0.59, -0.36], [0.6, -0.56], [0.59, -0.66], [0.52, -0.87], [0.42, -1.0], [0.34, -1.04]);
  open(6.4, 6.3, [0.54, 0.15], [0.62, 0.06], [0.7, -0.09], [0.745, -0.19], [0.76, -0.46], [0.74, -0.58], [0.6, -0.82], [0.44, -0.98], [0.34, -1.01]);
  open(5.9, 5.9, [0.64, 0.25], [0.72, 0.18], [0.79, 0.04], [0.85, -0.06], [0.875, -0.36], [0.84, -0.52], [0.65, -0.77], [0.46, -0.94], [0.34, -0.97]);
  open(5.48, 5.48, [0.71, 0.33], [0.79, 0.31], [0.87, 0.2], [0.96, 0.04], [1.0, -0.12], [0.88, -0.48], [0.68, -0.72], [0.48, -0.9], [0.36, -0.93]);
  open(5.1, 5.1, [0.56, 0.6], [0.72, 0.44], [1.04, 0.29], [1.12, 0.1], [1.14, -0.05], [0.72, -0.55], [0.66, -0.69], [0.5, -0.87], [0.38, -0.9]);
  open(4.72, 4.72, [0.38, 0.88], [0.66, 0.57], [1.2, 0.35], [1.27, 0.18], [1.29, -0.01], [0.78, -0.57], [0.68, -0.66], [0.52, -0.84], [0.41, -0.88]);
  for (const s of SECTIONS) push(s.z, s.p);
  skin(rings, M.hull, { name: 'Body', crease: 22, caps: [true, true] });
  both((g) => skin(REAR.map(({ z, p }) => p.map(([x, y]) => [x, y, z])), M.hull, { parent: g, crease: 22 }));

  // Nose bay: lamps, red rails, pitot.
  const on = (x, y, back) => [x, y, faceZ(y) - back];
  for (const x of [-0.29, -0.17, 0.17, 0.29]) {
    const y = Math.abs(x) > 0.2 ? -0.68 : -0.7;
    const l = lathe([[0, 0], [0.052, 0], [0.058, 0.05], [0.042, 0.06], [0.036, 0.03], [0, 0.03]], ...on(x, y, 0.2), M.steel, 'z', { segments: 12 });
    l.rotation.x = Math.PI / 2 - 0.15;
    const lit = cylinder(0.034, 0.02, ...on(x, y, 0.155), M.lamp, 'z', { segments: 10 }); lit.rotation.x = Math.PI / 2 - 0.15;
  }
  for (const x of [-0.05, 0.05]) { bar(on(x, -0.52, 0.12), on(x, -0.72, 0.12), 0.022, 0.03, M.pale); bar(on(x, -0.72, 0.12), on(x, -0.9, 0.12), 0.022, 0.03, M.pale); }
  for (const x of [-0.14, 0.14]) bar(on(x, -0.53, 0.26), on(x, -0.72, 0.26), 0.03, 0.03, M.ember);
  bar(on(-0.14, -0.91, 0.16), on(0.14, -0.91, 0.16), 0.05, 0.05, M.red); box(0.18, 0.05, 0.1, 0, -0.97, faceZ(-0.97) - 0.2, M.metal);
  for (const e of [-1, 1]) { bar(on(0.36 * e, -0.62, 0.2), on(0.36 * e, -0.72, 0.2), 0.02, 0.03, M.ember); bar(on(0.35 * e, -0.74, 0.2), on(0.26 * e, -0.98, 0.2), 0.02, 0.03, M.ember); bar(on(0.1 * e, -0.54, 0.28), on(0.1 * e, -0.95, 0.28), 0.05, 0.06, M.metal); box(0.12, 0.1, 0.08, 0.25 * e, -0.86, faceZ(-0.86) - 0.25, M.metal); }
  lathe([[0, -0.55], [0.03, -0.55], [0.034, -0.1], [0.028, -0.05], [0.028, 0.12], [0.036, 0.14], [0.036, 0.22], [0.022, 0.25], [0.018, 0.5], [0.021, 0.53], [0.014, 0.6], [0.002, 0.86], [0, 0.86]], -0.25, -0.72, 7.76, M.steel, 'z', { segments: 10 });
  cylinder(0.04, 0.16, -0.25, -0.72, 7.95, M.red, 'z', { segments: 10 });
  for (const e of [-1, 1]) slab([[7.9, -0.43], [7.56, -0.17], [7.54, -0.2], [7.86, -0.46]], 0.2 * e - 0.055, 0.2 * e + 0.055, M.metal, { bevel: 0.01 });
  shell([[-0.1, 7.42], [0.1, 7.42], [0.1, 7.66], [-0.1, 7.66]], (x, z) => -0.17 - (z - 7.5) * 0.69 + 0.016, () => -0.4, M.dark, { round: 0.01 });

  // MARK: Spine
  slab([[3.95, 0.98], [3.78, 1.19], [3.68, 1.2], [3.58, 1.04]], -0.025, 0.025, M.pale, { bevel: 0.01 });
  slab([[1.82, 1.09], [1.72, 1.135], [1.55, 1.14], [1.5, 1.09]], -0.035, 0.035, M.pale, { bevel: 0.012 });
  slab([[2.62, 1.09], [2.48, 1.125], [2.45, 1.09]], -0.1, 0.1, M.pale, { bevel: 0.012 });
  box(0.34, 0.012, 0.5, 0, 1.096, 2.2, M.black);
  for (const e of [-1, 1]) { cylinder(0.07, 0.42, 0.08 * e, 0.925, 4.3, M.steel, 'z', { segments: 14 }); box(0.09, 0.03, 0.22, 0.27 * e, 0.965, 4.22, M.red); }
  slab([[4.56, 0.95], [4.03, 1.005], [4.03, 0.98], [4.56, 0.92]], -0.32, 0.32, M.black, { bevel: 0.005 });
  // Back of the turret: raised box, handles, cooler.
  shell(zx([-0.68, 0.33], [-2.9, 0.33], [-2.98, 0.27], [-2.98, -0.27], [-2.9, -0.33], [-0.68, -0.33]), curve([[0, 1.06], [1, 1.06]]) && ((x, z) => 1.09 - Math.max(0, -z - 2.6) * 0.18), () => 0.85, M.paint, { round: 0.03, cell: 0.6 });
  cylinder(0.075, 0.36, 0.075, 1.07, -0.84, M.steel, 'z', { segments: 14 }); cylinder(0.075, 0.36, -0.075, 1.07, -0.84, M.steel, 'z', { segments: 14 });
  box(0.24, 0.03, 0.58, 0, 1.095, -1.9, M.dark); box(0.08, 0.03, 0.48, 0, 1.115, -1.9, M.metal); box(0.5, 0.02, 0.02, 0, 1.092, -1.25, M.black); box(0.42, 0.025, 0.42, 0, 1.085, -2.52, M.dark); box(0.5, 0.05, 0.05, 0, 1.06, -2.86, M.steel);
  both((g) => {
    for (let i = 0; i < 2; i++) box(0.05, 0.03, 0.34, 0.12 + i * 0.09, 1.093, -1.9, M.black, { parent: g });
    slab([[-0.66, 0.95], [-0.7, 1.08], [-1.5, 1.08], [-1.62, 1.0], [-2.6, 1.0], [-2.62, 0.9]], 0.36, 0.42, M.dark, { parent: g, bevel: 0.015 });
  });

  // MARK: Turret, twin guns on the back
  const TZ = 0.28;
  lathe([[0.94, 0], [0.94, 0.07], [0.9, 0.09], [0.84, 0.03], [0.62, 0.03], [0.58, 0.13], [0.5, 0.17], [0, 0.17]], 0, 0.85, TZ, M.metal, 'y', { segments: 40, crease: 30 });
  lathe([[0.4, 0.16], [0.4, 0.25], [0.34, 0.27], [0, 0.27]], 0, 0.85, TZ, M.dark, 'y', { segments: 28 });
  const head = new THREE.Group(); head.position.z = -0.13; root.add(head);
  skin([[1.12, 0.24, 1.12, 1.27], [1.04, 0.29, 1.1, 1.36], [0.45, 0.32, 1.1, 1.42], [0.05, 0.32, 1.1, 1.42], [-0.12, 0.26, 1.1, 1.36]].map(([z, w, a, b]) => [[-w, a, z], [w, a, z], [w + 0.03, (a + b) / 2, z], [w - 0.06, b, z], [-w + 0.06, b, z], [-w - 0.03, (a + b) / 2, z]]), M.dark, { crease: 25, parent: head });
  for (let i = 0; i < 7; i++) box(0.17, 0.02, 0.022, 0, 1.43, 0.72 - i * 0.045, M.pale, { parent: head });
  box(0.36, 0.04, 0.22, 0, 1.435, 0.2, M.metal, { parent: head }); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) box(0.045, 0.012, 0.03, 0.22 * e, 1.4, 0.95 - i * 0.06, i % 2 ? M.black : M.pale, { parent: head });
  slab([[-0.08, 1.12], [-0.08, 1.3], [-0.5, 1.2], [-0.52, 1.08]], -0.13, 0.13, M.metal, { bevel: 0.02, parent: head });
  both((g) => {
    const o = { parent: g };
    slab([[1.18, 1.13], [1.18, 1.22], [0.98, 1.24], [0.94, 1.4], [0.2, 1.47], [-0.38, 1.25], [-0.38, 1.12], [-0.28, 1.11], [-0.27, 1.21], [0.18, 1.37], [0.6, 1.34], [0.6, 1.17], [1.1, 1.13]], 0.34, 0.385, M.pale, { ...o, bevel: 0.012 });
    slab([[1.1, 1.15], [0.95, 1.32], [0.2, 1.38], [-0.24, 1.22], [-0.2, 1.13]], 0.31, 0.35, M.black, { ...o, bevel: 0.01 });
    cylinder(0.09, 0.18, 0.44, 1.31, 0.42, M.metal, 'x', { ...o, segments: 12 });
    // Gun: receiver, shroud, two barrels.
    slab([[0.98, 1.27], [0.98, 1.37], [0.72, 1.4], [0.15, 1.4], [0.02, 1.35], [0.02, 1.27], [0.3, 1.24], [0.7, 1.24]], 0.52, 0.66, M.dark, { ...o, bevel: 0.02 });
    box(0.05, 0.05, 0.72, 0.5, 1.29, 0.62, M.metal, o); box(0.05, 0.04, 0.6, 0.69, 1.3, 0.45, M.metal, o); box(0.1, 0.05, 0.2, 0.59, 1.41, 0.5, M.metal, o); cylinder(0.035, 0.16, 0.59, 1.425, 0.3, M.red, 'z', { ...o, segments: 8 });
    for (let i = 0; i < 5; i++) box(0.17, 0.09, 0.018, 0.59, 1.32, 0.9 - i * 0.09, M.metal, o);
    slab([[1.3, 1.29], [1.3, 1.36], [0.95, 1.37], [0.95, 1.27]], 0.555, 0.625, M.metal, { ...o, bevel: 0.012 });
    cylinder(0.026, 0.55, 0.59, 1.34, 1.42, M.dark, 'z', { ...o, segments: 10 }); cylinder(0.02, 0.4, 0.59, 1.295, 1.36, M.dark, 'z', { ...o, segments: 8 }); lathe([[0.02, 0], [0.036, 0], [0.036, 0.1], [0.02, 0.1], [0.012, 0.02]], 0.59, 1.34, 1.66, M.black, 'z', { ...o, segments: 10 });
  }, head);
  shell(zx([1.62, 0.44], [1.4, 0.5], [1.4, -0.5], [1.62, -0.44]), () => 1.122, () => 1.05, M.paint, { round: 0.02 });
  slab([[1.38, 0.86], [1.4, 1.1], [1.36, 1.12], [1.33, 0.86]], -0.3, 0.3, M.steel, { bevel: 0.01 });
  for (const x of [-0.36, 0.36]) bar([x, 0.95, 1.3], [x, 0.95, 0.7], 0.04, 0.04, M.dark);

  // MARK: Details of the back and the belly, both sides
  const thruster = (g, x, z, y, up, tilt) => {
    const t = new THREE.Group();
    t.position.set(x, y, z);
    t.rotation.set(0, 0, tilt);
    if (!up) t.rotation.x = Math.PI;
    g.add(t);
    const o = { parent: t };
    lathe([[0.265, -0.05], [0.265, 0.018], [0.245, 0.024], [0.225, 0.0], [0, 0.0]], 0, 0, 0, M.black, 'y', { ...o, segments: 28 });
    lathe([[0.225, 0.004], [0.225, 0.02], [0.2, 0.02], [0.2, 0.004]], 0, 0, 0, M.red, 'y', { ...o, segments: 28 });
    slab([[0.13, 0.0], [0.1, 0.085], [-0.03, 0.1], [-0.14, 0.05], [-0.15, 0.0]].map(([a, b]) => [a, b]), -0.1, 0.1, M.dark, { ...o, bevel: 0.025 });
    for (const e of [-1, 1]) { box(0.02, 0.05, 0.2, 0.06 * e, 0.075, -0.02, M.metal, o); box(0.055, 0.03, 0.02, 0.04 * e, 0.06, 0.118, M.glow, o); }
  };
  both((g) => {
    const o = { parent: g };
    thruster(g, 1.87, 2.4, topAt(1.87, 2.4) + 0.012, true, -0.29);
    thruster(g, 2.2, -4.1, topAt(2.2, -4.1) + 0.012, true, -0.32);
    thruster(g, 1.68, 2.2, lowAt(1.68, 2.2) - 0.035, false, -0.44);
    thruster(g, 1.98, -4.3, lowAt(1.98, -4.3) - 0.035, false, -0.2);
    // Raised frame of the turret well.
    pad([[1.4, 0.5], [1.15, 0.6], [0.8, 0.8], [0.25, 0.97], [-0.12, 0.95], [-0.64, 0.58], [-0.72, 0.52], [-1.2, 0.52], [-1.15, 0.7], [0.05, 1.13], [0.4, 1.13], [1.3, 0.72], [1.62, 0.44]], 0.026, M.paint, { ...o, cell: 0.3 });
    for (let i = 0; i < 9; i++) { const z = 0.9 - i * 0.22, x = z > 0.3 ? 1.03 - (z - 0.3) * 0.38 : z > 0 ? 1.05 : 1.05 + z * 0.36; cylinder(0.012, 0.012, x, topAt(x, z) + 0.03, z, M.steel, 'y', { ...o, segments: 6 }); }
    // Rails of the shoulder panels.
    for (const [a, b] of [[[2.0, 0.78], [0.75, 1.18]], [[-1.2, 1.56], [-3.5, 1.58]]]) { const p = ([z, x]) => [x, topAt(x, z) + 0.008, z]; bar(p(a), p(b), 0.045, 0.02, M.paint, o); }
    // Air scoop with its red teeth, behind the turret.
    pad([[-0.08, 1.2], [-0.36, 1.13], [-0.45, 1.15], [-0.76, 1.58], [-0.24, 1.68]], 0.018, M.black, o);
    for (let i = 0; i < 6; i++) { const t = i / 5; const z = -0.14 - t * 0.09, x = 1.25 + t * 0.35; box(0.05, 0.03, 0.05, x, topAt(x, z) + 0.02, z, M.red, o); }
    for (let i = 0; i < 4; i++) { const x = 1.24 + i * 0.1; bar([x, topAt(x, -0.24) + 0.025, -0.24], [x + 0.03, topAt(x + 0.03, -0.46 - i * 0.07) + 0.035, -0.46 - i * 0.07], 0.018, 0.03, M.metal, o); }
    // Louvres near the engine, little intake, slots.
    pad([[-2.44, 1.27], [-3.0, 1.26], [-3.28, 1.44], [-2.66, 1.43]], 0.012, M.dark, o);
    for (let i = 0; i < 5; i++) { const x = 1.29 + i * 0.032, a = -2.52 - i * 0.045; bar([x, topAt(x, a) + 0.02, a], [x, topAt(x, a - 0.52) + 0.02, a - 0.52], 0.014, 0.02, M.pale, o); }
    slab([[-2.44, topAt(1, -2.4)], [-2.46, topAt(1, -2.4) + 0.075], [-2.6, topAt(1, -2.4) + 0.08], [-2.64, topAt(1, -2.4)]], 0.94, 1.06, M.pale, { ...o, bevel: 0.015 });
    // Bright bevel along the rear edge.
    bar([0.56, 1.0, -2.66], [1.72, 0.66, -4.03], 0.07, 0.03, M.steel, { ...o, bevel: 0.01 });
    bar([0.64, 0.95, -2.8], [1.74, 0.62, -4.1], 0.1, 0.06, M.dark, { ...o, bevel: 0.02 });
    // Lamps in the leading edge, between the intake and the fold.
    for (let i = 0; i < 4; i++) {
      const z = 2.58 - i * 0.22, x = between(SECTIONS, z, 5)[0] - 0.012, y = 0.1 - i * 0.02;
      const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.y = 1.144; g.add(f);
      box(0.13, 0.12, 0.03, 0, 0, 0.02, M.black, { parent: f }); box(0.09, 0.075, 0.03, 0, 0, 0.03, M.steel, { parent: f }); box(0.05, 0.04, 0.03, 0, 0, 0.036, M.lamp, { parent: f });
    }
    bar([between(SECTIONS, 3.25, 5)[0] + 0.0, 0.16, 3.25], [between(SECTIONS, 2.7, 5)[0] + 0.0, 0.13, 2.7], 0.05, 0.08, M.steel, o);

    // Intake: frame on the lower flank, dark throat, bright lip, blue lines inside.
    const flank = (z, t, out = 0) => {
      const a = z > 4.62 ? [[1.29, -0.01], [0.78, -0.57]] : [between(SECTIONS, z, 6), between(SECTIONS, z, 7)];
      const p = [a[0][0] + (a[1][0] - a[0][0]) * t, a[0][1] + (a[1][1] - a[0][1]) * t], l = Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]);
      const n = [-(a[1][1] - a[0][1]) / l, (a[1][0] - a[0][0]) / l];
      return [p[0] + n[0] * out, p[1] + n[1] * out, z];
    };
    const mouth = [[4.62, 0.12], [4.62, 0.3], [4.3, 0.9], [3.95, 0.92], [2.78, 0.9], [2.62, 0.6], [2.72, 0.2], [3.4, 0.1]];
    const wide = [[4.86, 0.06], [4.8, 0.3], [4.42, 1.04], [3.95, 1.05], [2.72, 1.04], [2.48, 0.6], [2.6, 0.08], [3.4, 0.0]];
    const tris = [], quad = (a, b, c, d) => tris.push([a, b, c], [a, c, d]);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8, W = (k, h) => flank(...wide[k], h), I = (k, h) => flank(...mouth[k], h);
      quad(W(i, -0.03), W(j, -0.03), W(j, 0.035), W(i, 0.035)); quad(W(i, 0.035), W(j, 0.035), I(j, 0.08), I(i, 0.08)); quad(I(i, 0.08), I(j, 0.08), I(j, 0.003), I(i, 0.003));
    }
    soup(tris, M.paint, undefined, g, 25);
    const throat = []; for (let i = 1; i < 7; i++) throat.push([flank(...mouth[0], 0.022), flank(...mouth[i], 0.022), flank(...mouth[i + 1], 0.022)]);
    soup(throat, M.black, undefined, g);
    const lip = [flank(4.55, 0.32, 0.04), flank(4.28, 0.86, 0.04), flank(2.85, 0.86, 0.04), flank(2.72, 0.62, 0.04), flank(2.9, 0.6, 0.04), flank(4.12, 0.55, 0.04)];
    soup([[lip[0], lip[1], lip[5]], [lip[1], lip[2], lip[5]], [lip[5], lip[2], lip[4]], [lip[4], lip[2], lip[3]]], M.steel, undefined, g);
    for (const t of [0.22, 0.32, 0.42]) bar(flank(3.7, t, 0.032), flank(2.85, t + 0.02, 0.032), 0.012, 0.012, M.glow, o);
  });
  // Belly: main cooler with its red teeth, antenna, engine cover ribs.
  shell(zx([0.98, 0.26], [0.9, 0.36], [0.02, 0.36], [0.02, -0.36], [0.9, -0.36], [0.98, -0.26]), () => -1.0, (x, z) => lowAt(0, z) - 0.02, M.black, { round: 0.015 });
  for (let i = 0; i < 8; i++) box(0.045, 0.03, 0.03, -0.28 + i * 0.08, lowAt(0, 0.94) - 0.02, 0.94, M.red);
  for (let i = 0; i < 5; i++) { const x = -0.28 + i * 0.14; bar([x, lowAt(0, 0.86) - 0.02, 0.86], [x, lowAt(0, 0.08) - 0.05, 0.08], 0.05, 0.05, M.metal); }
  slab([[1.45, -1.08], [1.4, -1.18], [1.2, -1.19], [1.14, -1.1]], -0.02, 0.02, M.pale, { bevel: 0.008 });
  shell(zx([-0.35, 0.5], [-2.72, 0.5], [-2.95, 0.42], [-2.95, -0.42], [-2.72, -0.5], [-0.35, -0.5]), () => -0.9, (x, z) => lowAt(0, z) - 0.025, M.paint, { round: 0.02 });
  for (const x of [-0.32, -0.11, 0.11, 0.32]) bar([x, lowAt(0, -0.9) - 0.032, -0.9], [x, lowAt(0, -2.35) - 0.032, -2.35], 0.035, 0.02, M.dark);
  shell(zx([-2.72, 0.5], [-2.84, 0.5], [-2.84, -0.5], [-2.72, -0.5]), () => -0.95, (x, z) => lowAt(0, z) - 0.034, M.red, { round: 0 });
  both((g) => {
    const o = { parent: g };
    padLow([[-2.42, 0.82], [-3.0, 0.86], [-3.18, 1.0], [-2.66, 0.99]], 0.012, M.dark, o);
    for (let i = 0; i < 4; i++) { const x = 0.855 + i * 0.035, a = -2.52 - i * 0.05; bar([x, lowAt(x, a) - 0.02, a], [x, lowAt(x, a - 0.5) - 0.02, a - 0.5], 0.014, 0.02, M.pale, o); }
    slab([[-2.5, -0.85], [-2.55, -1.12], [-2.7, -1.12], [-2.72, -0.85]], 1.02, 1.05, M.pale, { ...o, bevel: 0.008 });
    box(0.05, 0.03, 0.05, 1.5, lowAt(1.5, 0.3) - 0.01, 0.3, M.metal, o);
  });

  // MARK: Engine
  const EY = -0.02;
  const oct = (r, k = 0.6) => [[r, r * k], [r * k, r], [-r * k, r], [-r, r * k], [-r, -r * k], [-r * k, -r], [r * k, -r], [r, -r * k]].map(([x, y]) => [x, y + EY]);
  skin([[-2.5, 0.98], [-2.98, 0.98], [-3.06, 0.94], [-3.06, 0.86], [-2.8, 0.82]].map(([z, r]) => oct(r).map(([x, y]) => [x, y, z])), M.paint, { crease: 25, caps: [false, true] });
  skin([[-3.02, 0.955], [-3.085, 0.93], [-3.085, 0.88], [-3.02, 0.86]].map(([z, r]) => oct(r).map(([x, y]) => [x, y, z])), M.steel, { crease: 25, caps: [false, false] });
  // lathe axis 'z': height runs toward +z.
  lathe([[0.7, -0.75], [0.78, -0.72], [0.8, -0.35], [0.76, -0.2], [0.76, 0.1]], 0, EY, -2.95, M.steel, 'z', { segments: 40, crease: 20 });
  lathe([[0.74, -1.0], [0.815, -0.98], [0.815, -0.74], [0.74, -0.72]], 0, EY, -2.95, M.dark, 'z', { segments: 48, crease: 20 });
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; box(0.016, 0.02, 0.2, Math.cos(a) * 0.82, EY + Math.sin(a) * 0.82, -3.81, M.metal, { turn: [0, 0, a + Math.PI / 2] }); }
  lathe([[0.62, -1.6], [0.665, -1.62], [0.7, -1.62], [0.735, -1.4], [0.775, -1.0], [0.775, -0.95]], 0, EY, -2.95, M.steel, 'z', { segments: 48, crease: 20 });
  // Petals: thin joints and pointed teeth at the lip.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    bar([c * 0.782, EY + s * 0.782, -3.98], [c * 0.706, EY + s * 0.706, -4.56], 0.014, 0.014, M.metal);
    if (i % 2) box(0.035, 0.02, 0.1, c * 0.69, EY + s * 0.69, -4.57, M.dark, { turn: [0, 0, a + Math.PI / 2] });
    if (i % 3 === 0) box(0.1, 0.03, 0.34, c * 0.79, EY + s * 0.79, -3.42, M.metal, { turn: [0, 0, a + Math.PI / 2] });
  }
  for (const a of [0.75, 2.39, 3.89, 5.53]) bar([Math.cos(a) * 0.86, EY + Math.sin(a) * 0.86, -3.0], [Math.cos(a) * 0.85, EY + Math.sin(a) * 0.85, -3.86], 0.03, 0.03, M.red);
  // Inside: ribbed wall, blue rings, hub.
  const inside = (profile, material, segments = 48) => lathe([...profile].reverse(), 0, EY, -2.95, material, 'z', { segments, crease: 25 });
  inside([[0.62, -1.6], [0.6, -1.2], [0.56, -0.75]], M.metal);
  inside([[0.56, -0.75], [0.0, -0.72]], M.black);
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); bar([c * 0.6, EY + s * 0.6, -4.45], [c * 0.5, EY + s * 0.5, -3.78], 0.035, 0.02, i % 2 ? M.steel : M.metal); }
  inside([[0.47, -0.78], [0.47, -0.83], [0.36, -0.86], [0.36, -0.78]], M.glow, 40);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; box(0.12, 0.05, 0.05, Math.cos(a) * 0.42, EY + Math.sin(a) * 0.42, -3.82, M.black, { turn: [0, 0, a] }); }
  inside([[0.35, -0.78], [0.33, -0.93], [0.24, -0.98], [0.22, -0.9]], M.steel, 32);
  inside([[0.22, -0.88], [0.0, -0.88]], M.glow, 24);
  inside([[0.13, -0.88], [0.12, -1.0], [0.07, -1.03], [0, -1.03]], M.metal, 20);
  // Grilles each side of the engine, on the slanted rear walls.
  both((g) => {
    const o = { parent: g };
    const wall = (t, y, out = 0) => { // t: 0 at the engine, 1 at the boom
      const zf = -2.65 - t * 1.4, a = between(REAR, zf, 0), b = between(REAR, zf, 9), yy = b[1] + (a[1] - b[1]) * y, x = b[0] + (a[0] - b[0]) * y;
      return [x - out * 0.74, yy, zf - out * 0.67];
    };
    const outline = [[0.32, 0.86], [0.9, 0.84], [0.84, 0.5], [0.62, 0.3], [0.5, 0.1], [0.24, 0.06], [0.3, 0.45]];
    const mid = wall(0.5, 0.5, 0.012), dark = outline.map((p, i) => [mid, wall(...p, 0.012), wall(...outline[(i + 1) % 7], 0.012)]);
    soup(dark, M.black, undefined, g);
    outline.forEach((p, i) => bar(wall(...p, 0.02), wall(...outline[(i + 1) % 7], 0.02), 0.035, 0.05, M.glow, o));
    outline.forEach((p, i) => { const q = outline[(i + 1) % 7], k = (v) => [0.5 + (v[0] - 0.5) * 1.17, 0.5 + (v[1] - 0.5) * 1.12]; bar(wall(...k(p), 0.02), wall(...k(q), 0.02), 0.04, 0.06, M.metal, o); });
    const left = curve([[0.06, 0.24], [0.45, 0.3], [0.86, 0.32]]), right = curve([[0.06, 0.45], [0.1, 0.5], [0.3, 0.62], [0.5, 0.84], [0.84, 0.9]]);
    for (let i = 0; i < 13; i++) { const v = 0.11 + i * 0.058; bar(wall(left(v) + 0.02, v, 0.035), wall(right(v) - 0.02, v, 0.035), 0.05, 0.02, M.steel, o); }
    slab([[-6.8, 0.52], [-6.87, 0.54], [-6.87, 0.6], [-6.8, 0.61]], 1.72, 1.92, M.metal, { ...o, bevel: 0.01 });
  });

  // MARK: Fins, one skin from the boom to the tip
  /** Group turning about a slanted fold line; returns it with a holder in the ship's axes, mirrored for starboard. */
  const folding = (name, e, x, y, z, slope) => {
    const g = group(name, e * x, y, z);
    g.rotation.y = e * Math.atan(slope);
    g.updateMatrixWorld(true);
    const ship = new THREE.Group();
    ship.applyMatrix4(g.matrixWorld.clone().invert());
    g.add(ship);
    const half = new THREE.Group(); half.scale.x = e; ship.add(half);
    return { ship, half };
  };
  const finRoot = (g) => skin([[-4.68, 0.42, 0.02], [-5.0, 0.45, 0.16], [-6.0, 0.47, 0.14], [-6.95, 0.48, 0.05]].map(([z, y, t]) => { const x = 2.36 - Math.max(0, -4.68 - z) * 0.17; return [[x - 0.35, y + 0.06, z], [x + 0.02, y + t * 0.5, z], [x + 0.03, y - t * 0.3, z], [x - 0.3, y - t, z]]; }), M.hull, { parent: g, crease: 30 });
  both(finRoot);
  for (const e of [1, -1]) {
    const g = folding(e > 0 ? 'Fin_R' : 'Fin_L', e, 2.2, 0.46, -6, 0.17).half;
    const o = { parent: g };
    const at = (x) => 0.43 + (x - 2.12) * 0.592;
    const fin = [[2.06, at(2.06) , -4.9, -6.97, 0.12], [2.3, at(2.3), -4.98, -7.13, 0.15], [2.6, at(2.6), -5.1, -7.38, 0.13], [3.4, at(3.4), -6.36, -8.02, 0.095], [4.06, at(4.06), -7.42, -8.55, 0.06], [4.18, at(4.18), -7.68, -8.64, 0.045]];
    const n = [-0.509, 0.861];
    skin(fin.map(([x, y, a, b, t]) => {
      const p = (z, h) => [x + n[0] * h, y + n[1] * h, z];
      const c = a - b;
      return [p(a, 0), p(a - Math.min(0.22, c * 0.2), t / 2), p(b + Math.min(0.5, c * 0.35), t / 2), p(b, t * 0.22), p(b, -t * 0.22), p(b + Math.min(0.5, c * 0.35), -t / 2), p(a - Math.min(0.22, c * 0.2), -t / 2)];
    }), M.hull, { parent: g, crease: 18 });
    box(0.05, 0.03, 0.1, 4.0, at(4.0) + 0.05, -7.6, M.lamp, o); box(0.08, 0.05, 0.16, 2.75, at(2.75) - 0.09, -7.0, M.metal, o);
    for (const z of [-5.4, -6.0, -6.6]) cylinder(0.035, 0.24, 2.2 - (-6 - z) * 0.17, 0.47, z, M.metal, 'z', { ...o, segments: 8 });
  }

  // MARK: Outer wings: they fold upward with their missiles
  const missile = (parent, x, y, z, dark, length = 2.0) => {
    const o = { parent, segments: 16 };
    const [a, b, c] = dark ? [M.dark, M.dark, M.metal] : [M.blue, M.pale, M.blue], k = length / 2;
    const part = (profile, m) => lathe(profile, x, y, z, m, 'z', o);
    part([[0.001, k], [0.02, k * 0.95], [0.07, k * 0.72], [0.096, k * 0.5], [0.1, k * 0.42]].reverse(), dark ? M.metal : M.pale);
    part([[0.1, k * 0.42], [0.104, k * 0.4], [0.104, k * 0.2], [0.1, k * 0.18]].reverse(), a);
    part([[0.1, k * 0.18], [0.1, -k * 0.3]].reverse(), b);
    part([[0.1, -k * 0.3], [0.106, -k * 0.32], [0.106, -k * 0.74], [0.09, -k * 0.8], [0.09, -k * 0.86], [0.1, -k * 0.88], [0.085, -k], [0.05, -k], [0.03, -k * 0.9], [0, -k * 0.9]].reverse(), c);
    for (const zz of [0.36, 0.22, -0.34]) part([[0.107, zz * k], [0.107, zz * k - 0.05]].reverse(), dark ? M.pale : M.metal);
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Group(); s.position.set(x, y, z); s.rotation.z = Math.PI / 4 + (i * Math.PI) / 2; parent.add(s);
      slab([[-k * 0.62, 0.09], [-k * 0.74, 0.17], [-k * 0.92, 0.17], [-k * 0.92, 0.085]], -0.008, 0.008, dark ? M.metal : M.pale, { parent: s, bevel: 0.003 });
      slab([[-k * 0.32, 0.1], [-k * 0.42, 0.135], [-k * 0.7, 0.135], [-k * 0.72, 0.1]], -0.007, 0.007, c, { parent: s, bevel: 0.003 });
    }
  };
  const rootZ = [1.15, 0.65, 0.05, -4.2, -4.6];
  const wing = (e) => {
    const { ship: w, half: side } = folding(e > 0 ? 'Wing_R' : 'Wing_L', e, hingeX(-1.5), HINGE.y, -1.5, HINGE.slope);
    const o = { parent: side };
    const ring = (x, zs) => {
      const a = wingLE(x), b = wingTE(x), c = a - b, top = wingTop(x), low = wingLow(x), t = 0.26 - (x - 2.5) * 0.045, m = Math.min(1, c / 1.8);
      const q = [[b, top - 0.05], [b + 0.3 * m, top], [a - 0.42 * m, top + 0.0], [a - 0.13, top - 0.05], [a, top - 0.15], [a - 0.02, low + 0.13], [a - 0.26 * m, low], [b + 0.75 * m, low + 0.02], [b, top - 0.05 - t]];
      return q.map(([z, y]) => [zs ? Math.max(x, hingeX(z) + 0.012) : x, y, z]);
    };
    // First ring follows the slanted fold line.
    const r0 = ring(3.08).map(([, y, z], i) => { const zz = i === 0 || i === 8 ? -4.58 : i === 1 ? -4.25 : i === 7 ? -3.8 : z, x = hingeX(zz) + 0.012; return [x, i < 4 ? y + (3.08 - x) * 0.272 : i > 6 ? y + (3.08 - x) * (i === 8 ? 0.31 : 0.09) : y, zz]; });
    skin([r0, ring(3.3), ring(3.7), ring(3.99), ring(4.03), ring(4.6), ring(5.2), ring(5.55), ring(5.73)], M.hull, { parent: side, crease: 24 });
    // Tip bent down and inward.
    skin([[5.5, -0.5, -4.55, -5.62, 0.16, 0], [5.73, -0.53, -4.72, -5.88, 0.2, 0.5], [5.77, -0.6, -4.78, -5.93, 0.16, 1], [5.6, -0.78, -4.55, -5.72, 0.12, 1], [5.38, -0.98, -4.2, -5.42, 0.11, 1.5], [5.2, -1.01, -4.02, -5.2, 0.08, 2], [4.99, -0.97, -3.8, -4.9, 0.03, 2]].map(([x, y, a, b, t, k]) => {
      const n = k < 0.3 ? [0, 1] : k < 0.8 ? [0.5, 0.86] : k < 1.2 ? [-0.7, 0.71] : k < 1.8 ? [-0.38, 0.92] : [-0.1, 0.99], c = a - b;
      const p = (z, h) => [x + n[0] * h, y + n[1] * h, z];
      return [p(a, 0), p(a - c * 0.15, t / 2), p(b + c * 0.2, t / 2), p(b, t * 0.2), p(b, -t * 0.2), p(b + c * 0.2, -t / 2), p(a - c * 0.15, -t / 2)];
    }), M.paint, { parent: side, crease: 30 });
    // Red plate with the navigation light.
    const plate = (x, y, z) => [x + 0.058, y - 0.052, z];
    const P = [plate(5.71, -0.65, -4.98), plate(5.42, -0.92, -4.62), plate(5.42, -0.92, -5.3), plate(5.71, -0.65, -5.72)];
    soup([[P[0], P[1], P[2]], [P[0], P[2], P[3]]], M.red, undefined, side);
    box(0.05, 0.05, 0.26, 5.68, -0.86, -5.12, M.ember, { ...o, turn: [0, 0, 0.8] });
    for (let i = 0; i < 2; i++) bar(plate(5.5 - i * 0.05, -0.845 - i * 0.045, -4.84), plate(5.5 - i * 0.05, -0.845 - i * 0.045, -5.3), 0.012, 0.012, M.pale, o);
    // Trailing edge fittings of the flap.
    bar([2.85, wingTop(2.85) - 0.12, wingTE(2.85) - 0.012], [3.75, wingTop(3.75) - 0.12, wingTE(3.75) - 0.012], 0.03, 0.05, M.pale, o);
    bar([4.2, wingTop(4.2) - 0.1, wingTE(4.2) - 0.01], [5.4, wingTop(5.4) - 0.1, wingTE(5.4) - 0.01], 0.03, 0.05, M.metal, o);
    for (const [z0, x0, z1, x1] of [[-3.98, 2.85, -3.62, 3.68]]) bar([x0, wingTop(x0) + 0.012, z0], [x1, wingTop(x1) + 0.012, z1], 0.06, 0.03, M.dark, o);
    for (const x of [3.75, 4.55, 5.3]) {
      const z = wingLE(x), y = wingTop(x);
      soup(decal('step', [e * (x - 0.045), y - 0.018, z - 0.045 - 0.05], [0.42, -0.114 * e, -0.9 * e], [-0.9 * e, 0.4, -0.42], 0.3), M.decal, undefined, w);
    }
    // Hinge knuckles.
    for (const z of [0.4, -0.7, -1.8, -2.9, -3.9]) { const k = cylinder(0.05, 0.3, hingeX(z) + 0.03, HINGE.y - 0.03, z, M.metal, 'z', { ...o, segments: 10 }); k.rotation.y = 0; }
    // Missile pylons: a pair inboard, one outboard. Colours swap from side to side, as on the references.
    const darkPair = e < 0;
    slab([[-0.9, wingLow(3.7) + 0.06], [-1.05, -0.55], [-2.3, -0.55], [-2.6, wingLow(3.7) + 0.06]], 3.66, 3.76, M.pale, { ...o, bevel: 0.015 });
    box(0.1, 0.12, 1.45, 3.71, -0.6, -1.7, M.metal, o); for (const z of [-1.3, -2.1]) box(0.34, 0.05, 0.12, 3.71, -0.61, z, M.dark, o);
    missile(side, 3.55, -0.66, -1.78, darkPair); missile(side, 3.87, -0.66, -1.78, darkPair);
    slab([[-1.8, wingLow(4.3) + 0.06], [-1.95, -0.62], [-3.1, -0.62], [-3.4, wingLow(4.3) + 0.06]], 4.26, 4.34, M.pale, { ...o, bevel: 0.015 });
    box(0.09, 0.14, 1.4, 4.3, -0.68, -2.6, M.metal, o);
    missile(side, 4.3, -0.84, -2.68, !darkPair);
  };
  wing(1); wing(-1);
  // Fold walls left on the body.
  both((g) => {
    const o = { parent: g };
    for (let i = 0; i < 9; i++) { const z = 0.75 - i * 0.55; box(0.02, 0.3, 0.05, hingeX(z) - 0.012, 0.0, z, M.metal, o); }
  });

  // MARK: Wing guns
  both((g) => {
    const o = { parent: g }, x = 2.6, y = -0.86;
    slab([[0.35, -0.27], [0.25, -0.56], [-0.2, -0.56], [-0.35, -0.27]], x - 0.09, x + 0.09, M.pale, { ...o, bevel: 0.02 });
    cylinder(0.2, 0.16, x, -0.6, -0.02, M.metal, 'y', { ...o, segments: 20 });
    slab([[0.5, -0.74], [0.5, -0.96], [0.3, -1.03], [-0.5, -1.0], [-0.66, -0.9], [-0.66, -0.72], [-0.3, -0.66], [0.3, -0.66]], x - 0.15, x + 0.15, M.dark, { ...o, bevel: 0.03 });
    for (const e of [-1, 1]) { bar([x + 0.17 * e, -0.74, 0.4], [x + 0.17 * e, -0.74, -0.6], 0.04, 0.06, M.metal, o); bar([x + 0.17 * e, -0.95, 0.3], [x + 0.17 * e, -0.95, -0.45], 0.035, 0.05, M.metal, o); cylinder(0.075, 0.05, x + 0.17 * e, -0.84, 0.28, M.steel, 'x', { ...o, segments: 14 }); cylinder(0.045, 0.3, x + 0.11 * e, -1.0, 0.25, M.metal, 'z', { ...o, segments: 10 }); }
    lathe([[0, 0.24], [0.1, 0.24], [0.13, 0.16], [0.14, 0], [0, 0]].reverse(), x, y, 0.46, M.metal, 'z', { ...o, segments: 18 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; cylinder(0.021, 1.0, x + Math.cos(a) * 0.065, y + Math.sin(a) * 0.065, 1.05, M.dark, 'z', { ...o, segments: 8 }); }
    for (const z of [0.85, 1.24, 1.5]) cylinder(z > 1.4 ? 0.09 : 0.105, 0.05, x, y, z, M.metal, 'z', { ...o, segments: 16 });
    // Kidney-shaped ammunition drum.
    const drum = [];
    for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; drum.push([x + Math.cos(a) * 0.31, -0.96 + Math.sin(a) * 0.28]); }
    prism([...drum, [x + 0.29, -0.78], [x + 0.17, -0.74], [x + 0.15, -0.92], [x - 0.15, -0.92], [x - 0.17, -0.74], [x - 0.29, -0.78]], -0.36, -0.1, M.metal, { ...o, bevel: 0.05 });
    for (let i = 0; i < 9; i++) { const a = Math.PI + ((i + 0.5) / 9) * Math.PI; for (const zz of [-0.09, -0.37]) cylinder(0.014, 0.02, x + Math.cos(a) * 0.24, -0.96 + Math.sin(a) * 0.21, zz, M.black, 'z', { ...o, segments: 6 }); }
    box(0.2, 0.18, 0.22, x, -0.83, -0.72, M.metal, o); box(0.09, 0.08, 0.03, x, -0.83, -0.84, M.dark, o);
    bar([x, -0.33, -1.2], [x, -0.33, -2.1], 0.1, 0.03, M.pale, o);
  });

  // MARK: Cockpit
  box(1.0, 0.03, 2.3, 0, FLOOR + 0.015, 5.9, M.black);
  slab([[5.55, -0.42], [5.5, -0.18], [5.05, -0.22], [4.86, -0.42]], -0.25, 0.25, M.seat, { bevel: 0.05 });
  slab([[5.2, -0.25], [5.06, 0.45], [4.96, 0.5], [4.86, 0.45], [4.98, -0.25]], -0.24, 0.24, M.orange, { bevel: 0.05 });
  slab([[5.24, -0.2], [5.12, 0.35], [5.05, 0.35], [5.12, -0.22]], -0.17, 0.17, M.seat, { bevel: 0.03 });
  slab([[5.14, 0.45], [5.1, 0.66], [4.96, 0.68], [4.92, 0.45]], -0.13, 0.13, M.seat, { bevel: 0.03 });
  for (const e of [-1, 1]) {
    bar([0.2 * e, 0.42, 5.12], [0.12 * e, -0.15, 5.32], 0.04, 0.02, M.ember);
    slab([[6.2, -0.45], [6.1, -0.05], [5.1, 0.02], [5.0, -0.45]], 0.36 * e - 0.07, 0.36 * e + 0.07, M.dark, { bevel: 0.03 });
    box(0.1, 0.02, 0.3, 0.36 * e, 0.0, 5.75, M.metal); cylinder(0.02, 0.14, 0.34 * e, 0.06, 5.88, M.black, 'y', { segments: 8 }); box(0.05, 0.01, 0.1, 0.36 * e, 0.012, 5.5, e > 0 ? M.ember : M.screen);
    bar([0.36 * e, 0.0, 4.85], [0.3 * e, 0.8, 4.78], 0.05, 0.05, M.metal); box(0.2, 0.18, 0.05, 0.16 * e, 0.64, 4.8, M.metal);
  }
  box(0.66, 0.9, 0.05, 0, 0.2, 4.76, M.dark);
  slab([[7.05, -0.12], [6.55, 0.08], [6.3, 0.14], [6.22, 0.05], [6.3, -0.45], [6.9, -0.45]], -0.3, 0.3, M.dark, { bevel: 0.03 });
  slab([[6.98, -0.06], [6.62, 0.115], [6.6, 0.1], [6.96, -0.08]], -0.17, 0.17, M.black, { bevel: 0.005 });
  box(0.24, 0.17, 0.02, 0, 0.08, 6.2, M.screen, { turn: [-0.35, 0, 0] }); for (const e of [-1, 1]) box(0.13, 0.12, 0.02, 0.21 * e, 0.05, 6.21, M.screen, { turn: [-0.35, -0.2 * e, 0] });
  cylinder(0.018, 0.3, 0, -0.25, 5.75, M.black, 'y', { segments: 8 });

  const canopy = group('Canopy', 0, 0.93, 4.66);
  {
    const c = new THREE.Group(); c.position.set(0, -0.93, -4.66); canopy.add(c);
    const o = { parent: c };
    const sill = [[0.37, 0.0, 7.1], [0.54, 0.16, 6.4], [0.64, 0.26, 5.9], [0.71, 0.34, 5.48], [0.56, 0.61, 5.1], [0.385, 0.885, 4.72]];
    const roof = [[0.31, 0.02, 7.1], [0.345, 0.385, 6.4], [0.36, 0.64, 5.9], [0.37, 0.8, 5.5], [0.375, 0.86, 5.1], [0.375, 0.9, 4.72]];
    const flip = ([x, y, z]) => [-x, y, z];
    const glass = [];
    for (let i = 0; i < 5; i++) {
      glass.push([roof[i], roof[i + 1], flip(roof[i + 1])], [roof[i], flip(roof[i + 1]), flip(roof[i])]);
      for (const f of [(p) => p, flip]) glass.push([sill[i], sill[i + 1], roof[i + 1]].map(f), [sill[i], roof[i + 1], roof[i]].map(f));
    }
    soup(glass, M.glass, undefined, c, 5);
    for (const f of [(p) => p, flip]) {
      for (let i = 0; i < 5; i++) { bar(f(roof[i]), f(roof[i + 1]), 0.045, 0.04, M.dark, o); bar(f(sill[i]), f(sill[i + 1]), 0.05, 0.05, M.paint, o); }
      bar(f(roof[3]), f(sill[3]), 0.045, 0.045, M.dark, o);
    }
    bar(roof[3], flip(roof[3]), 0.045, 0.045, M.dark, o); bar(roof[5], flip(roof[5]), 0.05, 0.05, M.paint, o); bar(roof[0], flip(roof[0]), 0.06, 0.03, M.paint, o);
  }
  // Hinge arms behind the seat.
  for (const e of [-1, 1]) bar([0.28 * e, 0.6, 4.74], [0.28 * e, 0.88, 4.72], 0.04, 0.04, M.steel);

  // MARK: Landing gear, built on its feet and stored after the bake
  const foot = (at, x, y, z, w, size = 1) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(size); at.add(g);
    x = y = z = 0;
    const o = { parent: g };
    // Tapered plate, wedge, slanted side struts, ankle.
    shell([[x - w * 0.75, z + 0.5], [x + w * 0.75, z + 0.5], [x + w, z + 0.36], [x + w, z - 0.26], [x + w * 0.7, z - 0.36], [x - w * 0.7, z - 0.36], [x - w, z - 0.26], [x - w, z + 0.36]], y + 0.045, y, M.dark, { ...o, round: 0.012, cell: 0.5 });
    slab([[z + 0.44, y + 0.04], [z + 0.42, y + 0.07], [z + 0.1, y + 0.2], [z - 0.1, y + 0.2], [z - 0.3, y + 0.07], [z - 0.31, y + 0.04]], x - w * 0.36, x + w * 0.36, M.leg, { ...o, bevel: 0.025 });
    for (const e of [-1, 1]) {
      bar([x + e * w * 0.72, y + 0.06, z + 0.44], [x + e * w * 0.42, y + 0.27, z + 0.05], 0.035, 0.04, M.leg, o); bar([x + e * w * 0.72, y + 0.06, z - 0.28], [x + e * w * 0.42, y + 0.27, z - 0.05], 0.035, 0.04, M.leg, o);
      bar([x + e * w * 0.86, y + 0.06, z + 0.4], [x + e * w * 0.86, y + 0.06, z - 0.26], 0.05, 0.04, M.leg, o); bar([x + e * w * 0.86, y + 0.07, z + 0.08], [x + e * w * 0.36, y + 0.16, z + 0.04], 0.04, 0.03, M.leg, o);
      for (let i = 0; i < 5; i++) box(0.02, 0.03, 0.05, x + e * (w + 0.002), y + 0.025, z + 0.3 - i * 0.13, i % 2 ? M.orange : M.black, o);
      slab([[z + 0.09, y + 0.12], [z + 0.07, y + 0.32], [z - 0.07, y + 0.32], [z - 0.09, y + 0.12]], x + e * w * 0.4 - 0.02, x + e * w * 0.4 + 0.02, M.leg, { ...o, bevel: 0.01 });
    }
    cylinder(0.05, w * 1.1, x, y + 0.27, z, M.metal, 'x', { ...o, segments: 14 });
    for (let i = 0; i < 5; i++) box(w * 0.26, 0.012, 0.045, x - w * 0.58 + i * w * 0.29, y + 0.047, z + 0.465, i % 2 ? M.pale : M.orange, o);
  };
  const nose = group('Gear_F', 0, -0.32, 3.86);
  {
    const G = GROUND + 0.32, fz = 0.3, o = { parent: nose };
    bar([0, 0.05, -0.01], [0, -1.05, 0.14], 0.24, 0.2, M.leg, { ...o, bevel: 0.05 }); bar([0, -1.0, 0.135], [0, G + 0.27, fz - 0.02], 0.15, 0.13, M.leg, { ...o, bevel: 0.04 });
    for (const x of [-0.055, 0.055]) bar([x, -0.35, 0.155], [x, -0.98, 0.24], 0.03, 0.03, M.steel, o);
    bar([0, -0.55, -0.03], [0, -1.3, 0.02], 0.06, 0.07, M.dark, o); bar([0, -1.3, 0.02], [0, G + 0.2, fz - 0.16], 0.045, 0.045, M.steel, o);
    bar([0, -0.72, -0.05], [0, -0.42, -0.62], 0.07, 0.05, M.leg, o);
    foot(nose, 0, G, fz, 0.2);
  }
  const main = group('Gear_R', 1.72, -0.1, -1.3), twin = group('Gear_L', -1.72, -0.1, -1.3);
  const leg = (g, e) => {
    const s = new THREE.Group(); s.scale.x = e; g.add(s);
    const o = { parent: s }, G = GROUND + 0.1, fx = 0.55, fz = -0.4;
    bar([0.02, 0.02, 0], [0.27, -1.15, -0.2], 0.24, 0.26, M.leg, { ...o, bevel: 0.06 }); bar([0.26, -1.08, -0.19], [fx - 0.02, G + 0.28, fz], 0.14, 0.16, M.leg, { ...o, bevel: 0.04 });
    bar([0.3, -0.5, -0.12], [0.38, -1.05, -0.2], 0.05, 0.16, M.metal, o); for (const d of [-0.04, 0.04]) bar([0.42, -1.28, -0.21 + d], [0.5, -1.62, -0.31 + d], 0.03, 0.02, M.dark, o);
    // Side brace, ahead of the leg.
    bar([0.12, -0.35, 0.42], [0.27, -1.0, 0.1], 0.15, 0.15, M.leg, { ...o, bevel: 0.04 }); bar([0.26, -0.96, 0.12], [0.44, -1.6, -0.27], 0.08, 0.08, M.leg, o); cylinder(0.1, 0.2, 0.12, -0.36, 0.43, M.metal, 'x', { ...o, segments: 14 }); bar([0.12, -0.36, 0.42], [0.04, -0.2, 0.05], 0.1, 0.08, M.leg, o);
    foot(s, fx, G, fz, 0.2, 0.84);
  };
  leg(main, 1); leg(twin, -1);

  // MARK: Stencils
  for (const e of [1, -1]) soup(decal('danger', [e * 1.418, 0.322, 4.42], [0.42, 0.13 * e, -0.9 * e], [-0.32 * e, 1, 0], 0.36), M.decal);

  const boxMap = (p, n) => { const [x, y, z] = n.map(Math.abs); return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 3.2); };
  bake(THREE, root, {
    moving: ['Canopy', 'Wing_R', 'Wing_L', 'Fin_R', 'Fin_L', 'Gear_F', 'Gear_R', 'Gear_L'],
    keep: (x, y, z) => (Math.abs(x) < 0.8 && y > -0.6 && z > 4.6 && z < 7.2) || (Math.abs(Math.abs(x) - hingeX(z)) < 0.05 && z < 1.2 && z > -4.8),
    noShadow: ['Glass', 'Accent', 'Screen', 'Decal', 'NavWhite', 'EngineGlow'],
    maxEdge: 0.6,
    uv: (material, p, n) => {
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      if (material.name === 'Decal') return decalUV(p);
      if (material.name !== 'Hull') return boxMap(p, n);
      if (Math.abs(p[0]) < 0.72 && p[2] > 4.7 && p[2] < 7.12 && up > -0.2 && p[1] < 0.9 && p[1] < -0.45) return PLAIN;
      if (n[2] / l < -0.62 && p[2] < -7 && Math.abs(p[0]) > 2.3 && Math.abs(p[0]) < 4.1) return sheetTop(3.2, -7.85); // red rear edge of the fins
      if (Math.abs(n[2] / l) > 0.62) return PLAIN;
      if (p[2] > 5.45 && Math.abs(p[0]) > 0.45 && Math.abs(n[0] / l) > 0.45) return sheetSide(p[1], p[2]);
      if (up > 0.38) return sheetTop(p[0], p[2]);
      if (up < -0.38) return sheetBelow(p[0], p[2]);
      return sheetSide(clamp(p[1], -1.3, TOP_Y), p[2]);
    },
  });
  // Back to flight: nose leg folded aft, main legs forward.
  nose.rotation.x = STOW.nose; main.rotation.x = twin.rotation.x = STOW.main;
  return root;
}
