// Original RSI Zeus Mk II (ES hull, also used for the CL), modelled by hand from public reference views (above,
// below, port, front, rear, landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and
// textures are drawn here. Unofficial fan work; the design belongs to Cloud Imperium.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 45.7 × 34.4 × 7 m in flight.
// Named nodes for the app: "Ramp" (cargo ramp under the tail, hinged at its front edge, closed = as built, turning
// −X opens it), "Gear_F", "Gear_R", "Gear_L" (stored = as built, turning −90° about X lowers them), "GearDoor_*"
// (turn about Z) and "Fin_R", "Fin_L" (wing tips, raised about Z once landed).
// Materials named "EngineGlow" light up with engine power.

import { detailKit, bake, curve, clamp } from '../asgard/detail.js';

/** Deterministic random numbers, so the model is the same at every export. */
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Measures were taken in pixels of 2560 px wide views: 40.13 px a metre from above, 41.66 from below, and 31.5 px a
// metre on a flat side view 1536 px wide.

// MARK: - Markings: one drawn sheet with the ship from above, below and the side, and both faces of a wing tip

const SHEET = 2048;
const K = 44; // pixels a metre
const FRONT = 23.1; // z of the sheet's left edge
const ROW = { top: 2, below: 576, side: 1150 };
const HEIGHT = 4.3; // y of the side view's top
const FIN = { x: 2, y: 1466, k: 94, z: -8.9, below: 1026 };
const uvAt = (x, y) => [x / SHEET, 1 - y / SHEET];
const sheetTop = (x, z) => uvAt((FRONT - z) * K, ROW.top + Math.min(12.9, Math.abs(x)) * K);
const sheetBelow = (x, z) => uvAt((FRONT - z) * K, ROW.below + Math.min(12.9, Math.abs(x)) * K);
const sheetSide = (y, z) => uvAt((FRONT - z) * K, ROW.side + (HEIGHT - y) * K);
const sheetFin = (u, z, under) => uvAt((under ? FIN.below : FIN.x) + (FIN.z - z) * FIN.k, FIN.y + clamp(u, 0.02, 6) * FIN.k);

const WHITE = '#dcdddd', PALE = '#c9cbcc', GREY = '#77797c', DARK = '#4a4c4f', COAL = '#2b2c2e', YELLOW = '#d79a22', BELLY = '#6c6e72', TILE = '#84868a';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(7);
  g.fillStyle = WHITE;
  g.fillRect(0, 0, SHEET, SHEET);
  // Everything below is drawn in metres, [z, x] or [z, y].
  const path = (p, close) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); if (close) g.closePath(); };
  const fill = (color, ...p) => { path(p, true); g.fillStyle = color; g.fill(); };
  const line = (color, width, ...p) => { path(p, false); g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.stroke(); };
  const seam = (...p) => { line('rgba(40,42,46,0.6)', 0.032, ...p); g.save(); g.translate(-0.022, 0.022); line('rgba(255,255,255,0.3)', 0.016, ...p); g.restore(); };
  const loop = (...p) => seam(...p, p[0]);
  const yellow = (...p) => { g.save(); g.translate(0, -0.11); line(GREY, 0.14, ...p); g.restore(); line(YELLOW, 0.08, ...p); };
  const hatch = (z, x, l, w) => loop([z, x], [z - l, x], [z - l, x + w], [z, x + w]);
  const slot = (z, x, l, w) => { fill(DARK, [z, x], [z - l, x], [z - l, x + w], [z, x + w]); fill(COAL, [z - 0.08, x + w * 0.25], [z - l + 0.08, x + w * 0.25], [z - l + 0.08, x + w * 0.75], [z - 0.08, x + w * 0.75]); };
  const stripes = (z, x, n, step, l, w, lean, color) => { for (let i = 0; i < n; i++) fill(color, [z - i * step, x], [z - i * step - l, x], [z - i * step - l - lean, x + w], [z - i * step - lean, x + w]); };
  const dot = (z, x, r = 0.03, c = 'rgba(40,42,46,0.6)') => { g.fillStyle = c; g.beginPath(); g.arc(z, x, r, 0, 7); g.fill(); };
  const rivets = (a, b, step = 0.5) => { const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / step); for (let i = 0; i <= n; i++) dot(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 0.022); };
  const wear = (z0, z1, x0, x1, n) => {
    for (let i = 0; i < n; i++) {
      const l = 0.4 + rnd() * 2.4, w = 0.2 + rnd() * 1.1, z = z0 - rnd() * (z0 - z1), x = x0 + rnd() * (x1 - x0);
      g.fillStyle = rnd() < 0.6 ? `rgba(60,64,70,${0.015 + rnd() * 0.03})` : `rgba(255,255,255,${0.02 + rnd() * 0.04})`;
      g.fillRect(z - l, x, l, w);
    }
  };
  const view = (clip, m, draw) => { g.save(); g.beginPath(); g.rect(...clip); g.clip(); g.setTransform(...m); draw(); g.restore(); };

  // From above.
  view([0, ROW.top - 2, SHEET, 572], [-K, 0, 0, K, FRONT * K, ROW.top], () => {
    wear(23, -21, 0, 12.9, 220);
    // Slightly darker facets beside the spine and on the middle panel.
    fill(PALE, [14, 2.35], [8.9, 2.35], [7.6, 3.05], [14.1, 3.05]); fill(PALE, [7.2, 3.15], [1.9, 3.15], [2.5, 6.4], [5.1, 5.8]);
    // Chine and prongs.
    fill(GREY, [23, 2.6], [16.4, 2.6], [14.3, 3.05], [14.1, 4.05], [8.2, 6.3], [4.7, 6.8], [3.6, 8.3], [0.2, 8.65], [-1.6, 8.6], [-2.1, 9.15], [-7.8, 10.8], [-8.2, 12.9], [23, 12.9]);
    fill(DARK, [14.1, 4.05], [8.2, 6.3], [4.6, 7.35], [4.6, 7.55], [8.2, 6.55], [15.1, 4.6]);
    for (const [z, x] of [[18.3, 4.05], [16.2, 4.7], [13.8, 5.35], [11.5, 6.0], [8.9, 6.8], [6.5, 7.5], [-4.5, 9.7]]) seam([z, x - 0.7], [z - 0.05, x + 0.4]);
    for (let i = 0; i < 6; i++) { hatch(14.4 - i * 0.55, 4.15 + i * 0.16, 0.38, 0.28); hatch(7.2 - i * 0.42, 6.35 + i * 0.12, 0.32, 0.28); }
    stripes(11.4, 5.2, 9, 0.28, 0.13, 0.16, 0.08, '#efefef'); fill(WHITE, [16.4, 3.15], [16.0, 3.15], [16.4, 3.6], [16.8, 3.6]);
    // Neck: grey, yellow piping.
    fill(GREY, [23, 0], [23, 2.6], [16.3, 2.6], [14.0, 2.6], [15.0, 2.05], [15.7, 1.85], [14.5, 0.95], [11.2, 0.95], [11.2, 0]);
    fill(GREY, [17.5, 2.4], [14.3, 2.4], [14.4, 3.1], [14.1, 4.1], [17.5, 4.1]);
    line(YELLOW, 0.07, [17.0, 0], [17.0, 0.6], [16.7, 0.95], [16.7, 1.55], [16.35, 1.75]);
    line(YELLOW, 0.07, [15.4, 0.2], [15.0, 0.2], [14.7, 0.48], [13.6, 0.48], [13.45, 0.3], [13.45, 0]); fill(DARK, [16.5, 0.2], [15.4, 0.2], [15.4, 0.32], [16.5, 0.32]); line(YELLOW, 0.06, [16.4, 0.4], [15.6, 0.4]); seam([16, 0.6], [13, 0.75], [12.2, 0.9]);
    fill(DARK, [11.2, 0], [11.2, 1.2], [3.2, 1.6], [0.6, 1.5], [0.6, 0]);
    // Front panels.
    loop([14.3, 3.25], [11.5, 3.25], [11.5, 4.9], [14.1, 4.0]); seam([11.5, 3.1], [11.5, 5.5]); seam([9.0, 3.2], [9.0, 6.0]); seam([14.5, 3.05], [7.6, 3.05], [6.8, 3.9], [5.1, 5.8]); seam([13.8, 2.1], [8.9, 2.35], [7.6, 3.05], [1.8, 3.1], [-0.9, 2.85], [-0.9, 2.1]);
    for (const x of [3.5, 4.1]) hatch(12.0, x, 0.5, 0.32); rivets([14, 3.2], [8, 3.2], 0.9); rivets([13.6, 4.1], [9.2, 5.8], 0.9);
    stripes(8.0, 2.5, 1, 1, 0.13, 0.38, -0.2, YELLOW); stripes(7.8, 2.5, 3, 0.16, 0.09, 0.38, -0.2, DARK); fill(GREY, [7.25, 2.5], [5.1, 2.6], [5.45, 3.0], [7.45, 3.0]);
    yellow([7.2, 3.2], [5.4, 5.0], [2.5, 5.85]); fill(DARK, [7.1, 3.8], [6.9, 3.8], [5.1, 5.8], [5.6, 5.8], [7.0, 4.4]); seam([1.9, 3.1], [2.1, 4.1], [2.55, 6.5]); seam([1.9, 4.2], [-0.1, 5.0]); hatch(1.8, 4.7, 1.9, 0.9);
    seam([-0.85, 3.2], [-0.6, 5.8], [-1.2, 7.0], [-1.5, 7.9]); rivets([6.6, 3.35], [2.2, 3.35], 0.9); rivets([-0.4, 3.5], [-0.1, 5.8], 0.6);
    // Rear deck panel.
    yellow([-1.2, 7.0], [-6.2, 8.55], [-7.1, 9.65]); stripes(-3.15, 4.15, 12, 0.105, 0.05, 0.001, 0, DARK);
    for (let i = 0; i < 13; i++) { const z = -3.12 - i * 0.1, x = 4.15 + i * 0.15; fill(DARK, [z, x], [z - 0.07, x + 0.02], [z - 0.2, x + 0.17], [z - 0.13, x + 0.15]); }
    seam([-1.3, 3.25], [-3.4, 3.25]); seam([-2.6, 3.9], [-3.5, 3.9], [-5.3, 6.4]); fill(PALE, [-4.4, 5.6], [-5.1, 5.6], [-5.8, 6.6], [-5.2, 6.5]); seam([-1.8, 8.1], [-6.6, 9.6]);
    // Spine behind: hatch, saddle.
    fill(GREY, [-1.3, 0], [-1.3, 0.48], [-4.8, 0.48], [-4.8, 0]); stripes(-2.3, 0.08, 6, 0.28, 0.13, 0.3, -0.12, DARK); slot(-2.1, 0.72, 0.45, 0.09); slot(-3.7, 0.72, 0.45, 0.09); seam([-1.9, 0.5], [-1.9, 2.4]);
    fill(DARK, [-4.8, 0], [-4.8, 0.9], [-6.0, 1.7], [-14.6, 1.7], [-14.6, 1.2], [-18, 1.0], [-18, 0]);
    seam([-14.2, 2.0], [-14.2, 4.0]); seam([-10.2, 2.6], [-14.2, 2.1]); hatch(-13.1, 3.1, 0.75, 0.35); seam([-9.6, 2.75], [-18, 3.2]); rivets([-10, 2.9], [-17.8, 2.3], 0.9);
    fill('#3c3e41', [-18.2, 0], [-18.2, 4.3], [-23.5, 4.3], [-23.5, 0]); stripes(-18.2, 0, 9, 0.001, 0.22, 0.09, 0.05, WHITE); for (let i = 0; i < 9; i++) fill(WHITE, [-18.25, i * 0.14], [-18.5, i * 0.14 + 0.05], [-18.5, i * 0.14 + 0.12], [-18.25, i * 0.14 + 0.07]);
    stripes(-18.3, 2.15, 3, 0.45, 0.22, 0.45, 0.2, WHITE); line('#a02a22', 0.05, [-18.3, 1.28], [-20.9, 1.28]);
    // Bay of machinery behind the struts.
    fill(COAL, [-6.4, 4.0], [-7.4, 4.35], [-8.6, 7.6], [-14.2, 7.6], [-14.1, 8.4], [-11.5, 10.1], [-9.8, 10.1], [-6.4, 5]);
    // Engine covers.
    fill(WHITE, [-6.7, 4.3], [-8.5, 7.7], [-15.2, 7.7], [-18.3, 5.2], [-18.3, 4.3]); fill(GREY, [-17.35, 4.3], [-17.35, 5.0], [-14.2, 7.7], [-15.2, 7.7], [-18.2, 5.4], [-18.2, 4.3]); fill('#5e6064', [-18.2, 4.2], [-18.2, 5.4], [-15.2, 7.7], [-23.5, 7.7], [-23.5, 4.2]); seam([-18.6, 7.5], [-20.4, 6.9], [-22.6, 6.1]); seam([-20.2, 5.4], [-20.6, 7.0]);
    fill(DARK, [-6.9, 4.9], [-7.3, 5.1], [-8.5, 7.3], [-8.4, 7.7]); hatch(-13.6, 4.65, 0.4, 0.2); slot(-8.2, 4.9, 0.55, 0.25);
    slot(-9.5, 5.5, 1.1, 0.12); slot(-10.8, 5.5, 0.5, 0.12); slot(-10.5, 7.12, 1.1, 0.12); slot(-11.8, 7.12, 0.5, 0.12); fill(YELLOW, [-17.45, 4.6], [-17.45, 4.8], [-17.6, 4.7]); stripes(-15.9, 5.95, 4, 0.1, 0.06, 0.3, 0.1, '#b6a56a'); rivets([-9, 7.5], [-13.8, 7.5], 0.9);
    // Outer deck and wing tip block.
    fill(GREY, [-15.38, 12.5], [-16.35, 10.28], [-18.6, 8.56], [-18.6, 8.3], [-20, 8.3], [-20, 12.5]); fill(DARK, [-16.6, 10.9], [-17.0, 10.3], [-18.6, 8.95], [-18.9, 8.95], [-17.0, 10.7]);
    seam([-14.3, 7.7], [-14.1, 8.4], [-11.5, 10.1]); seam([-9.9, 10.4], [-14.8, 10.15], [-15.4, 12.4]); loop([-9.0, 10.65], [-14.1, 10.55], [-13.2, 12.2], [-9.75, 12.2]); hatch(-14.4, 10.8, 0.55, 0.3); hatch(-14.6, 11.85, 0.55, 0.3); fill(DARK, [-14.5, 10.88], [-14.85, 10.88], [-14.85, 11.02], [-14.5, 11.02]); fill(DARK, [-14.7, 11.93], [-15.05, 11.93], [-15.05, 12.07], [-14.7, 12.07]);
    stripes(-9.35, 12.7, 6, 0.18, 0.1, 0.1, 0.06, YELLOW); stripes(-14.2, 12.7, 5, 0.18, 0.1, 0.1, 0.06, YELLOW); rivets([-15, 8], [-18, 7.9], 0.8); seam([-18.2, 8.4], [-16.2, 10.0], [-15.6, 11.6]);
    for (const [z, x] of [[10.6, 4.3], [6.2, 5.7], [0.8, 7.5], [-2.5, 7.2], [-5.6, 9.0], [3.6, 3.7], [-1.7, 5.5]]) dot(z, x, 0.035, '#a83a30');
  });

  // From below.
  view([0, ROW.below - 2, SHEET, 572], [-K, 0, 0, K, FRONT * K, ROW.below], () => {
    fill(BELLY, [24, -1], [24, 14], [-24, 14], [-24, -1]);
    const tiles = (...p) => {
      g.save(); path(p, true); g.fillStyle = TILE; g.fill(); g.clip();
      const zs = p.map((q) => q[0]), xs = p.map((q) => q[1]), z0 = Math.max(...zs), z1 = Math.min(...zs), x0 = Math.min(...xs), x1 = Math.max(...xs);
      for (let r = 0, x = x0; x < x1; x += 0.55, r++) {
        line('rgba(25,26,28,0.42)', 0.026, [z0, x], [z1, x]);
        for (let z = z0 + (r % 2) * 0.45; z > z1; z -= 0.6 + rnd() * 0.7) { line('rgba(25,26,28,0.42)', 0.026, [z, x], [z, x + 0.55]); if (rnd() < 0.3) { g.fillStyle = `rgba(20,21,23,${0.05 + rnd() * 0.09})`; g.fillRect(z - 0.7, x, 0.7, 0.55); } if (rnd() < 0.25) dot(z - 0.4, x + 0.28, 0.035); }
      }
      g.restore();
      line('rgba(170,173,176,0.5)', 0.05, ...p, p[0]);
    };
    fill(DARK, [21.5, 3.2], [16, 3.6], [11.5, 5.0], [6, 6.7], [0.4, 8.8], [0.4, 10], [21.5, 10]); line('#b9bbbd', 0.05, [20.3, 3.75], [0.6, 9.3]);
    tiles([15.7, 1.9], [15.7, 3.3], [12.3, 4.5], [12.4, 3.9], [11.7, 2.7], [12.7, 1.6], [13.8, 1.6]); tiles([12.2, 1.2], [12.2, 2.1], [11.4, 2.6], [0.6, 3.5], [0.2, 2.6], [1.0, 1.1], [9.2, 1.1]);
    tiles([11.4, 4.1], [10.8, 3.0], [0.3, 3.9], [-0.4, 4.6], [0.6, 6.9], [0.8, 8.6], [6.4, 7.0], [11.4, 5.0]); tiles([-0.3, 7.2], [-2.3, 4.2], [-6.2, 4.2], [-7.4, 5.4], [-8.0, 7.6], [-7.8, 10.6], [-2, 9.0]);
    tiles([-7.3, 3.9], [-13.6, 3.9], [-13.6, 5.3], [-8.4, 5.3]); tiles([-8.8, 8.0], [-13.6, 8.0], [-13.6, 9.0], [-8.8, 9.0]); tiles([-13.7, 10.9], [-15.2, 10.9], [-18.8, 9.0], [-15.4, 12.4], [-13.7, 12.4]);
    line('#b4b6b8', 0.12, [10.9, 4.5], [8.0, 5.3], [7.1, 6.5]); line('#b4b6b8', 0.1, [-1.3, 9.2], [-2.0, 8.4], [-6.8, 9.5], [-7.0, 10.1]);
    hatch(8.8, 1.3, 2.3, 0.9); hatch(4.0, 1.6, 2.9, 1.1); hatch(4.0, 3.9, 2.9, 1.1); loop([12.3, 4.6], [11.8, 4.2]);
    // Belly between the engines.
    fill(DARK, [0.3, 0], [0.3, 1.7], [-0.4, 2.8], [-3.3, 2.75], [-6.3, 3.65], [-14.6, 3.65], [-14.6, 0]); line('#b4b6b8', 0.05, [-0.4, 2.75], [-3.3, 2.7], [-6.3, 3.6]);
    loop([-4.5, 0.8], [-4.8, 1.6], [-6.4, 2.2], [-13.4, 2.2], [-14, 1.4], [-13.5, 0.8]); for (const z of [-6.6, -8.2, -9.9, -11.6]) { seam([z, 0.8], [z, 0]); seam([z - 0.6, 0.8], [z - 0.6, 2.2]); fill(YELLOW, [z, 1.0], [z - 0.1, 1.05], [z, 1.1]); } hatch(-6.7, 2.55, 6.1, 0.55);
    line('#c3c5c7', 0.05, [-5.6, 2.0], [-8.0, 2.0], [-8.0, 0.85]); seam([-13.7, 0], [-13.7, 8.7]); fill(DARK, [-7.9, 5.5], [-8.4, 5.5], [-8.5, 12.4], [-8.0, 10.7]);
    seam([-9.0, 11.1], [-13.6, 11.1]); stripes(-10.3, 12.65, 12, 0.25, 0.14, 0.12, 0.08, WHITE); hatch(-10.4, 12.0, 0.45, 0.4); hatch(-11.0, 11.7, 0.8, 0.8); hatch(-14, 9.0, 0.8, 1.9); for (let i = 0; i < 5; i++) fill(COAL, [-14.1, 9.2 + i * 0.35], [-14.7, 9.2 + i * 0.35], [-14.7, 9.3 + i * 0.35], [-14.1, 9.3 + i * 0.35]);
    for (const [z, x] of [[-2.2, 8.7], [-3.6, 8.95], [-5.2, 9.2]]) fill(YELLOW, [z, x], [z - 0.1, x + 0.06], [z, x + 0.12]); line('#a83a30', 0.03, [4.1, 8.0], [3.6, 8.2]); line('#a83a30', 0.03, [2.5, 8.55], [2.0, 8.7]);
    wear(20, -20, 0, 12, 120);
  });

  // From the side.
  view([0, ROW.side - 2, SHEET, 312], [-K, 0, 0, -K, FRONT * K, ROW.side + HEIGHT * K], () => {
    wear(23, -21, 0, 4, 80);
    fill(GREY, [23.5, 5], [16.3, 5], [15.3, 2.55], [13.9, 1.75], [14.5, 1.0], [14.2, 0.33], [15.0, -3], [23.5, -3]); seam([16.9, 1.2], [15.2, 0.9]);
    fill(COAL, [24, 0.33], [24, -3], [-24, -3], [-24, 0.33]); fill(BELLY, [23.5, -0.4], [23.5, -3], [-24, -3], [-24, -0.4]);
    seam([15, 0.6], [8.4, 0.65]); seam([8.9, 2.5], [8.2, 1.75], [2.8, 2.35]); fill(GREY, [7.8, 1.85], [7.4, 2.45], [5.6, 2.45], [6.2, 2.0]); stripes(8.4, 1.9, 1, 1, 0.13, 0.5, -0.3, YELLOW); stripes(8.2, 1.9, 2, 0.18, 0.09, 0.5, -0.3, DARK);
    fill(DARK, [-18.2, 4], [-24, 4], [-24, -3], [-14.6, -3], [-14.6, 0.9], [-17.6, 0.9]);
    for (const z of [10, 5, 0, -5, -10]) seam([z, -0.4], [z - 0.3, -2.4]);
  });

  // A wing tip, upper then lower face: z along the sheet, span down it.
  for (const under of [false, true]) {
    view([(under ? FIN.below : FIN.x) - 2, FIN.y - 2, 1022, 586], [-FIN.k, 0, 0, FIN.k, (under ? FIN.below : FIN.x) + FIN.z * FIN.k, FIN.y], () => {
      wear(-9, -19, 0, 6, 40);
      const band = 0.9;
      fill(DARK, [-8.8, 0], [-9.2, -0.2], [-18.4, 6.2], [-17.0, 6.2], [-8.8, 0.6]);
      fill(DARK, [-9.1, -0.1], [-10.2, 0], [-10.2 - band, 0.75], [-14.9, 3.35], [-17.3, 3.45], [-18.35, 5.0], [-18.5, 6.1], [-17, 6.2]);
      line('#26272a', 0.05, [-16.35, 1.0], [-16.2, 1.6], [-18.2, 5.2]); for (let i = 0; i < 9; i++) seam([-16.4 - i * 0.22, 1.7 + i * 0.4], [-17.2 - i * 0.2, 1.4 + i * 0.4]);
      loop([-13.3, 1.7], [-14.7, 2.75], [-16.4, 2.75], [-15.9, 1.7]); seam([-11.0, 0.85], [-16.1, 0.85]); slot(-13.2, 1.42, 2.4, 0.09); fill(DARK, [-11.0, 0.35], [-11.6, 0.35], [-11.6, 0.65], [-11.0, 0.65]);
      for (const [z, x] of [[-10.1, 0.55], [-12.3, 1.95], [-14.9, 3.6]]) fill(YELLOW, [z, x], [z - 0.12, x - 0.07], [z - 0.12, x + 0.07]);
      fill('#a83a30', [-17.6, 5.35], [-18.1, 5.6], [-18.1, 5.68], [-17.6, 5.43]);
    });
  }

  g.fillStyle = '#5d6064'; g.fillRect(1960, 1380, 88, 80); // plain patch for faces across the ship

  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.mimeType = 'image/jpeg';
  return t;
}

/** Small stencils, plain lettering of our own: [text, colour, x, y, width, height in the atlas]. */
const STENCILS = { number: ['Z-207', '#4a4c4f', 0, 0, 256, 80], code: ['ZM2-0207', '#5b5d60', 0, 96, 256, 40] };
function stencilSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [text, color, x, y, w, h] of Object.values(STENCILS)) {
    g.globalAlpha = 0.004; g.fillStyle = color; g.fillRect(x, y, w, h); g.globalAlpha = 1;
    g.save();
    g.font = `700 ${h * 0.9}px Arial, sans-serif`;
    g.translate(x + w / 2, y + h * 0.54);
    g.scale(Math.min(1.25, (w * 0.92) / g.measureText(text).width), 1);
    g.fillText(text, 0, 0);
    g.restore();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// MARK: - The ship

export function buildZeus(THREE) {
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const sheet = hullSheet(THREE);
  const paint = { map: sheet, metalness: 0.15, roughness: 0.5 };
  const M = {
    hull: mat('Hull', 0xb4b4b4, paint),
    fin: mat('Fin', 0xb4b4b4, paint),
    white: mat('White', 0x868788, { metalness: 0.15, roughness: 0.5 }),
    plain: mat('Plain', 0x9b9c9c, { metalness: 0.15, roughness: 0.5 }),
    grey: mat('Grey', 0x46494d),
    belly: mat('Belly', 0x3c3e42),
    dark: mat('Dark', 0x1d1f22, { metalness: 0.4 }),
    black: mat('Black', 0x08080a, { metalness: 0.3, roughness: 0.75 }),
    steel: mat('Steel', 0x85878a, { metalness: 0.85, roughness: 0.35 }),
    brass: mat('Brass', 0x8d7260, { metalness: 0.7, roughness: 0.4 }),
    yellow: mat('Yellow', 0xa86f10),
    red: mat('Red', 0x7a1a14),
    rubber: mat('Rubber', 0x101112, { metalness: 0, roughness: 0.9 }),
    seat: mat('Seat', 0x23303a, { metalness: 0.05, roughness: 0.8 }),
    room: mat('Interior', 0x6f757c, { metalness: 0.1, roughness: 0.6, emissive: 0x30363c, emissiveIntensity: 0.5 }),
    crate: mat('Crate', 0xa8740f, { metalness: 0.1, roughness: 0.6 }),
    glass: mat('Glass', 0x10181d, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.6 }),
    screen: mat('Screen', 0x1d6f88, { emissive: 0x17617a, emissiveIntensity: 0.7 }),
    lamp: mat('Lamp', 0xfff6e6, { emissive: 0xffeed0, emissiveIntensity: 1.5 }),
    glow: mat('EngineGlow', 0x9fc8ff, { emissive: 0x3f8fff, emissiveIntensity: 1.6 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    decal: mat('Decal', 0xffffff, { map: stencilSheet(THREE), transparent: true, alphaTest: 0.25, roughness: 0.6 }),
  };
  const root = new THREE.Group();
  root.name = 'RSIZeus';
  const { soup, shell, skin, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const rnd = random(23);

  /** Builds the port side, then the same mirrored to starboard. */
  const both = (build, parent = root) => { for (const s of [1, -1]) { const g = new THREE.Group(); g.scale.x = s; parent.add(g); build(g, s); } };
  /** Moving node on each side, with a plain matrix: only what it holds is mirrored. */
  const bothNodes = (name, x, y, z, build) => [1, -1].map((s) => {
    const node = group(`${name}${s > 0 ? 'R' : 'L'}`, x * s, y, z);
    const g = new THREE.Group(); g.scale.x = s; node.add(g);
    build(g, s, node);
    return node;
  });
  /** Closed ring at z from corners [x, y, r]: always the same number of points, so hollows can open and close. */
  const ring = (z, corners) => {
    const n = corners.length, out = [];
    corners.forEach((p, i) => {
      const a = corners[(i + n - 1) % n], b = corners[(i + 1) % n];
      const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), r = Math.min(p[2] ?? 0.06, da * 0.4, db * 0.4);
      const s = da > 1e-6 ? [p[0] + ((a[0] - p[0]) * r) / da, p[1] + ((a[1] - p[1]) * r) / da] : [p[0], p[1]];
      const e = db > 1e-6 ? [p[0] + ((b[0] - p[0]) * r) / db, p[1] + ((b[1] - p[1]) * r) / db] : [p[0], p[1]];
      out.push([s[0], s[1], z], [(s[0] + e[0] + 2 * p[0]) / 4, (s[1] + e[1] + 2 * p[1]) / 4, z], [e[0], e[1], z]);
    });
    return out;
  };
  const mirrored = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y, r]) => [-x, y, r])];
  const table = (rows) => { const n = rows[0].length - 1; const c = Array.from({ length: n }, (_, k) => curve(rows.map((r) => [r[0], r[k + 1]]))); return (z) => c.map((f) => f(z)); };
  /** Flat plate from any polygon in space, given thickness on the side away from its normal. */
  const plate = (points, thick, material, options = {}) => {
    const v = points.map((p) => new THREE.Vector3(...p));
    const n = new THREE.Vector3();
    v.forEach((p, i) => { const q = v[(i + 1) % v.length]; n.x += (p.y - q.y) * (p.z + q.z); n.y += (p.z - q.z) * (p.x + q.x); n.z += (p.x - q.x) * (p.y + q.y); });
    n.normalize();
    const u = v[1].clone().sub(v[0]).normalize(), w = new THREE.Vector3().crossVectors(n, u);
    const flat = v.map((p) => new THREE.Vector2(p.dot(u), p.dot(w)));
    const back = v.map((p) => p.clone().addScaledVector(n, -thick));
    const tris = [];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) tris.push([v[a].toArray(), v[b].toArray(), v[c].toArray()], [back[c].toArray(), back[b].toArray(), back[a].toArray()]);
    v.forEach((p, i) => { const j = (i + 1) % v.length; tris.push([p.toArray(), back[i].toArray(), back[j].toArray()], [p.toArray(), back[j].toArray(), v[j].toArray()]); });
    return soup(tris, material, options.name, options.parent, 20);
  };

  const decals = [];
  const decal = (name, centre, right, up, width) => {
    const [, , x, y, w, h] = STENCILS[name];
    const c = new THREE.Vector3(...centre), r = new THREE.Vector3(...right).normalize();
    const n = new THREE.Vector3().crossVectors(r, new THREE.Vector3(...up)).normalize(), u = new THREE.Vector3().crossVectors(n, r);
    const W = width / 2, H = (W * h) / w, p = (a, b) => c.clone().addScaledVector(r, a * W).addScaledVector(u, b * H).toArray();
    soup([[p(-1, -1), p(1, -1), p(1, 1)], [p(-1, -1), p(1, 1), p(-1, 1)]], M.decal);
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

  // MARK: Main hull, one skin from the cockpit bulkhead to the cargo door, with hollows for legs and turret.
  // z | top y, half width | shoulder x, y | foot of the spine x, y | mid slope x, y | end of slope x, y | chine x |
  //   lower slope x, y | keel corner x, y | bottom y
  const body = table([
    [16.3, 2.42, 1.2, 1.6, 2.35, 2.25, 1.5, 3.0, 0.75, 3.55, 0.42, 3.75, 3.0, -0.5, 1.7, -0.62, -0.66],
    [15, 2.5, 1.3, 1.9, 2.42, 2.55, 1.55, 3.2, 0.98, 3.95, 0.42, 4.5, 3.4, -0.6, 1.9, -0.75, -0.8],
    [12, 2.55, 1.4, 2.0, 2.45, 2.8, 1.65, 3.9, 1.0, 4.85, 0.42, 5.4, 4.3, -0.78, 2.5, -1.05, -1.1],
    [8, 2.6, 1.5, 2.1, 2.5, 3.05, 1.75, 4.7, 1.08, 6.2, 0.42, 6.55, 5.3, -1.0, 2.95, -1.46, -1.53],
    [3, 2.7, 1.6, 2.2, 2.62, 3.1, 2.25, 5.3, 1.35, 7.6, 0.45, 8.0, 6.6, -1.2, 3.5, -1.92, -2.0],
    [0, 2.95, 1.7, 2.3, 2.85, 3.1, 2.55, 5.6, 1.6, 8.2, 0.45, 8.7, 7.2, -1.35, 3.8, -2.12, -2.2],
    [-3, 3.3, 1.8, 2.5, 3.15, 3.2, 2.75, 6.2, 1.65, 8.9, 0.47, 9.1, 7.9, -1.45, 3.7, -2.2, -2.28],
    [-6, 3.4, 1.8, 2.7, 3.2, 3.5, 2.8, 6.8, 1.55, 9.7, 0.48, 10.0, 8.3, -1.5, 3.7, -2.22, -2.3],
    [-8.2, 3.35, 1.8, 2.9, 3.2, 3.9, 2.9, 4.1, 2.35, 10.2, 0.5, 10.6, 8.6, -1.45, 3.7, -2.22, -2.3],
    [-9.2, 3.35, 1.8, 2.9, 3.2, 3.95, 2.9, 4.1, 2.35, 10.4, 0.5, 11.9, 8.8, -1.4, 3.7, -2.22, -2.3],
    [-14.6, 3.25, 1.8, 2.95, 3.15, 3.95, 2.9, 4.1, 2.35, 10.4, 0.5, 12.0, 8.7, -1.25, 3.7, -2.15, -2.22],
  ]);
  const through = (pts) => (x) => { x = Math.abs(x); for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + ((x - a[0]) / Math.max(1e-6, b[0] - a[0])) * (b[1] - a[1]); } return pts.at(-1)[1]; };
  const deck = (x, z) => { const [t, a, bx, by, cx, cy, ex, ey, dx, dy, w] = body(z); return through([[0, t], [a, t], [bx, by], [cx, cy], [ex, ey], [dx, dy], [w, 0.32]])(x); };
  const keel = (x, z) => { const q = body(z), [w, lx, ly, kx, ky, b] = q.slice(10); return through([[0, b], [kx * 0.5, b], [kx, ky], [lx, ly], [w, -0.3]])(x); };
  const BAY = { front: 8.15, back: 3.75, w: 1.0, up: -0.3 };
  const TURRET = { front: 0.1, back: -3.9, w: 1.6, up: -1.75 };
  const MAIN = { front: -9.2, back: -13.55, in: 5.75, out: 7.65, up: -0.45 };
  {
    const rings = [];
    const at = (z, open) => {
      const [t, a, bx, by, cx, cy, ex, ey, dx, dy, w, lx, ly, kx, ky, b] = body(z);
      const hole = open === 'bay' ? BAY : open === 'turret' ? TURRET : null;
      const cw = hole ? hole.w : kx * 0.5, up = hole ? hole.up : b;
      const yo = keel(MAIN.out, z), yi = keel(MAIN.in, z), wide = z < 0;
      const o = wide ? [MAIN.out, yo] : [lx + (kx - lx) * 0.3, ly + (ky - ly) * 0.3], i = wide ? [MAIN.in, yi] : [lx + (kx - lx) * 0.6, ly + (ky - ly) * 0.6];
      const lift = open === 'main' ? MAIN.up : null;
      rings.push(ring(z, mirrored([[0, t], [a, t, 0.08], [bx, by, 0.12], [cx, cy, 0.1], [ex, ey, 0.1], [dx, dy, 0.08], [w, 0.3, 0.04], [w, -0.3, 0.04], [lx, ly, 0.15],
        [...o, 0], [o[0], lift ?? o[1], 0], [i[0], lift ?? i[1], 0], [...i, 0], [kx, ky, 0.12], [cw, b, 0], [cw, up, 0], [0, up]])));
    };
    const cut = (z, a, b) => { at(z, a); at(z, b); };
    for (const z of [16.3, 15, 13.5, 12, 10]) at(z);
    cut(BAY.front, null, 'bay'); for (const z of [8, 6.5, 5]) at(z, 'bay'); cut(BAY.back, 'bay', null);
    for (const z of [3, 1.5]) at(z);
    cut(TURRET.front, null, 'turret'); for (const z of [-0.01, -1.5, -3]) at(z, 'turret'); cut(TURRET.back, 'turret', null);
    for (const z of [-6, -8.2]) at(z);
    cut(MAIN.front, null, 'main'); for (const z of [-10.6, -12]) at(z, 'main'); cut(MAIN.back, 'main', null);
    at(-14.6);
    skin(rings, M.hull, { name: 'Body', crease: 20, caps: [true, false] });
  }
  // Rear wall of the wings, either side of the cargo door.
  both((p) => prism([[3.0, 2.8], [4.1, 2.33], [10.4, 0.48], [12, 0.28], [12, -0.3], [8.7, -1.24], [3.7, -2.14], [3.0, -2.15]], -14.62, -14.45, M.dark, { parent: p, bevel: 0.01 }));

  both((p) => { for (const [a, b] of [[[4.1, 0.9], [5.0, 1.9]], [[4.0, 0.7], [5.0, -0.9]], [[3.9, -1.2], [5.6, -1.5]], [[9.0, -0.2], [11.4, 0.1]]]) bar([...a, -14.64], [...b, -14.64], 0.05, 0.06, M.steel, { parent: p }); box(1.6, 0.9, 0.12, 4.6, -1.35, -14.66, M.belly, { parent: p, turn: [0, 0, 0.2] }); box(0.5, 0.3, 0.1, 4.6, -1.6, -14.74, M.screen, { parent: p }); });

  // Chine: the grey blade that runs from the prongs beside the nose to the wings.
  const edge = [[3.5, 20.95], [9.4, 0.6], [9.42, -0.3], [9.25, -1.8], [11.15, -7.8], [11.2, -8.3], [8.5, -8.3], [6.5, 3], [4.2, 12], [3.2, 15.2], [3.3, 16.3], [3.65, 17.1], [3.5, 18]];
  both((p) => {
    shell(edge, (x, z) => 0.36 - 0.26 * clamp((z - 16) / 5), (x, z) => -0.12 + 0.08 * clamp((z - 16) / 5), M.hull, { parent: p, cell: 1.2, round: 0.06, name: 'Chine' });
    // Second, lower blade, set back: the dark groove between both holds the braces.
    shell([[4.1, 16.2], [8.85, 0.6], [8.9, -1.7], [10.7, -7.8], [10.7, -8.3], [8, -8.3], [6, 3], [3.6, 13], [3.1, 16.2]], -0.34, -0.52, M.belly, { parent: p, cell: 1.6, round: 0.05 });
    for (let i = 0; i < 11; i++) { const z = 5.6 - i * 1.22, x = z > 0 ? 8.75 - (z - 0.6) * 0.29 : z > -1.8 ? 8.85 : 8.85 + (-1.8 - z) * 0.31; bar([x, -0.36, z], [x, -0.1, z - 0.32], 0.05, 0.13, M.steel, { parent: p }); }
    slab([[17.0, -0.05], [16.3, 0.5], [15.6, 0.45], [15.6, -0.5], [16.2, -0.45]], 2.2, 3.75, M.grey, { parent: p });
    // Slots with louvres on the prongs and the neck.
    const louvre = (x, y, z, yaw, w = 0.32, l = 1.1) => { const g = group('', x, y, z, p); g.rotation.set(...yaw); box(w, 0.08, l, 0, 0, 0, M.grey, { parent: g }); box(w * 0.55, 0.05, l * 0.82, 0, 0.03, 0, M.black, { parent: g }); for (let i = 0; i < 6; i++) box(w * 0.5, 0.03, 0.05, 0, 0.055, l * (-0.34 + i * 0.136), M.steel, { parent: g }); return g; };
    louvre(4.12, 0.4, 15.7, [0, -0.28, 0]); louvre(2.12, 1.72, 15.5, [0, 0, -0.95], 0.34, 1.25); louvre(11.85, 0.5, -10.6, [0, 0, 0], 0.3, 1.1);
    louvre(3.0, -0.63, 15.0, [Math.PI, 0.1, 0.1], 0.3, 1.1); louvre(10.45, -0.93, -12.6, [Math.PI, 0, -0.25], 0.3, 1.0);
  });

  // MARK: Cockpit: a glass wedge held by six beams.
  const T = (z) => { const k = (22.85 - z) / 5.5; return [1.05 + 0.25 * k, 0.05 + 2.07 * k]; };
  const S = (z) => { const k = (22.85 - z) / 6.55; return [1.1 + 1.2 * k, 0.35 * k]; };
  const B = (z) => { const k = (22.85 - z) / 6.55; return [1.04 + 0.5 * k, -0.05 - 0.57 * k]; };
  const P3 = (f, z, d = 0) => { const [x, y] = f(z); return [x - d, y, z]; };
  {
    const quad = (a, b, c, d) => [[a, b, c], [a, c, d], [c, b, a], [d, c, a]];
    const neg = ([x, y, z]) => [-x, y, z];
    const tris = [...quad(P3(T, 22.75), P3(T, 17.45), neg(P3(T, 17.45)), neg(P3(T, 22.75))), ...quad(P3(B, 22.75), P3(B, 17.1), neg(P3(B, 17.1)), neg(P3(B, 22.75)))];
    for (const f of [(p) => p, neg]) tris.push(...quad(f(P3(T, 22.6, 0.03)), f(P3(T, 17.4, 0.03)), f(P3(S, 17.1, 0.03)), f(P3(S, 22.6, 0.03))), ...quad(f(P3(S, 22.6, 0.03)), f(P3(S, 17.1, 0.03)), f(P3(B, 17.1, 0.03)), f(P3(B, 22.6, 0.03))));
    soup(tris, M.glass, 'Canopy', root, 5);
    both((p) => {
      // Beams.
      bar(P3(T, 22.86), P3(T, 17.2), 0.2, 0.13, M.grey, { parent: p }); bar(P3(S, 22.86), P3(S, 16.2), 0.16, 0.16, M.steel, { parent: p }); bar(P3(B, 22.86), P3(B, 16.2), 0.16, 0.14, M.grey, { parent: p });
      bar([1.6, -0.6, 16.6], [1.55, -0.78, 14.4], 0.2, 0.14, M.steel, { parent: p });
      // Solid frame behind the panes, cut on the slant.
      const t0 = P3(T, 17.6), s0 = P3(S, 17.9), m = [1.86, 1.35, 16.95];
      plate([t0, [1.6, 2.36, 16.25], [2.27, 1.5, 16.25], m], 0.1, M.hull, { parent: p }); plate([m, [2.27, 1.5, 16.25], [2.32, 0.36, 16.25], s0], 0.1, M.hull, { parent: p });
      plate([s0, [2.32, 0.36, 16.25], [1.58, -0.64, 16.25], P3(B, 17.4)], 0.1, M.grey, { parent: p });
      plate([[1.3, 2.15, 17.25], [1.3, 2.1, 17.6], [0, 2.1, 17.6], [0, 2.44, 16.25], [1.62, 2.38, 16.25]], 0.12, M.hull, { parent: p });
      plate([[0, -0.6, 17.2], P3(B, 17.2), [1.6, -0.66, 16.2], [0, -0.68, 16.2]].reverse(), 0.1, M.grey, { parent: p });
      plate([P3(T, 22.9), P3(S, 22.9), P3(B, 22.9), [0, -0.05, 22.9], [0, 0.05, 22.9]], 0.08, M.steel, { parent: p });
      // Crew seats and side consoles.
      const seat = group('', 0.95, -0.42, 17.0, p);
      box(0.5, 0.12, 0.5, 0, 0.42, 0, M.seat, { parent: seat }); box(0.5, 0.85, 0.14, 0, 0.86, -0.3, M.seat, { parent: seat, turn: [-0.12, 0, 0] }); box(0.26, 0.2, 0.12, 0, 1.36, -0.36, M.seat, { parent: seat }); box(0.2, 0.4, 0.3, 0, 0.2, 0, M.dark, { parent: seat });
      box(0.55, 0.5, 0.35, 0.1, 0.35, 0.85, M.dark, { parent: seat }); box(0.5, 0.3, 0.03, 0.1, 0.78, 0.8, M.screen, { parent: seat, turn: [-0.4, 0, 0] });
      box(0.35, 0.03, 0.05, 0.75, 1.95, 16.36, M.lamp, { parent: p });
    });
    // Overhead console wedge at the back of the top pane.
    plate([[-0.62, 2.16, 17.5], [0.62, 2.16, 17.5], [0.42, 1.72, 18.7], [-0.42, 1.72, 18.7]].reverse(), 0.12, M.grey); box(0.6, 0.05, 0.7, 0, 2.02, 18.0, M.dark, { turn: [0.37, 0, 0] });
    box(3.0, 2.2, 0.06, 0, 0.75, 16.38, M.room); box(0.9, 1.7, 0.08, 0, 0.4, 16.43, M.dark); box(0.5, 0.05, 0.1, 0, 1.4, 16.45, M.lamp);
    for (const x of [-1.05, 1.05]) box(0.4, 0.28, 0.06, x, 1.15, 16.45, M.screen);
    // Pilot: floor pan, seat, stick, dash.
    box(1.0, 0.08, 2.9, 0, -0.42, 17.7, M.steel); box(0.55, 0.12, 0.55, 0, 0.12, 18.2, M.seat); box(0.55, 0.95, 0.14, 0, 0.62, 17.88, M.seat, { turn: [-0.14, 0, 0] }); box(0.28, 0.22, 0.13, 0, 1.18, 17.8, M.seat); box(0.25, 0.5, 0.35, 0, -0.15, 18.15, M.dark);
    for (const x of [-0.38, 0.38]) box(0.12, 0.1, 0.55, x, 0.32, 18.25, M.dark);
    box(1.1, 0.16, 0.3, 0, 0.35, 19.05, M.dark); for (const x of [-0.36, 0, 0.36]) box(0.32, 0.24, 0.03, x, 0.52, 19.0, M.screen, { turn: [-0.3, 0, 0] }); bar([0, -0.35, 19.1], [0, 0.3, 19.05], 0.14, 0.14, M.dark);
  }

  // MARK: Pilot guns, on gimbals between nose and prongs.
  both((p) => {
    const y = -0.02;
    box(0.55, 0.42, 1.5, 2.72, y, 17.85, M.white, { parent: p, bevel: 0.1 }); box(0.42, 0.34, 0.9, 2.68, y, 18.9, M.grey, { parent: p, bevel: 0.08 }); box(0.32, 0.26, 0.7, 2.66, y, 19.6, M.white, { parent: p });
    for (const d of [-0.12, 0.12]) box(0.36, 0.07, 1.95, 2.62, y + d, 20.85, M.white, { parent: p, bevel: 0.02 }); cylinder(0.06, 1.9, 2.62, y, 20.8, M.steel, 'z', { parent: p, segments: 8 });
    cylinder(0.17, 0.5, 2.72, y, 17.75, M.dark, 'y', { parent: p }); cylinder(0.1, 0.54, 2.72, y, 17.45, M.red, 'y', { parent: p, segments: 10 });
    box(0.2, 0.3, 1.1, 3.05, y, 18.7, M.grey, { parent: p }); cylinder(0.13, 0.55, 3.35, y, 18.7, M.steel, 'x', { parent: p }); box(0.18, 0.3, 0.7, 3.58, y, 18.7, M.dark, { parent: p });
    // Missile doors: round ports on the front wall.
    lathe([[0, 0], [0.13, 0], [0.2, 0.08], [0.24, 0]], 2.35, -0.3, 16.35, M.steel, 'z', { parent: p, segments: 16 });
  });

  // MARK: Raised plates on the slopes.
  const over = (outline, lift, p, options = {}) => shell(outline.map(([z, x]) => [x, z]), (x, z) => deck(x, z) + lift, (x, z) => deck(x, z) - 0.15, M.hull, { parent: p, cell: 0.9, round: 0.07, crease: 24, ...options });
  both((p, s) => {
    over([[7.2, 3.15], [1.95, 3.15], [2.6, 6.45], [5.1, 5.75], [6.6, 4.2]], 0.1, p); over([[1.8, 3.15], [-0.7, 3.2], [-0.45, 5.7], [-0.9, 6.8], [2.4, 6.5]], 0.06, p);
    over([[-0.95, 3.25], [-6.5, 3.6], [-8.2, 9.9], [-7.2, 9.75], [-1.4, 8.15], [-1.3, 7.0], [-0.65, 5.8]], 0.2, p, { round: 0.12 });
    over([[14.3, 3.1], [9.1, 3.2], [7.5, 3.6], [6.4, 4.5], [5.3, 5.8], [8.2, 6.0], [14.0, 4.0]], 0.05, p);
    // Cowl over the widest point of the chine.
    shell([[6.2, 8.4], [5.95, 5.0], [6.7, 2.5], [7.45, -0.9], [8.5, -1.9], [9.15, -2.0], [9.3, -1.2], [9.3, 0.6], [8.55, 3.55], [7.15, 4.9]], (x, z) => 0.62 + 0.28 * clamp((8.6 - x) / 1.2) * clamp((7.5 - z) / 3), 0.2, M.hull, { parent: p, cell: 0.8, round: 0.07, crease: 22 });
    shell([[8.5, 3.7], [9.38, 0.7], [9.42, -0.5], [8.4, -0.5], [8.2, 3]], 0.52, -0.2, M.grey, { parent: p, cell: 1.2, round: 0.08 });
    // Dark window to starboard, airlock port hole to port.
    if (s < 0) { const y = (x, z) => deck(x, z) + 0.17; plate([[5.05, y(5.05, 2.2), 2.2], [6.3, y(6.3, 2.36), 2.36], [6.85, y(6.85, -0.6), -0.6], [5.5, y(5.5, 0), 0]].reverse(), 0.1, M.black, { parent: p }); }
    else { box(0.42, 0.06, 0.42, 3.95, deck(3.95, 8.65) + 0.07, 8.65, M.grey, { parent: p, turn: [0, 0, -0.4] }); box(0.24, 0.05, 0.28, 3.96, deck(3.95, 8.65) + 0.1, 8.65, M.black, { parent: p, turn: [0, 0, -0.4] }); }
    // Intake grille under the front of the strut.
    for (let i = 0; i < 9; i++) { const x = 4.6 + i * 0.55, z = -4.0 - (x - 3.5) * 0.61; box(0.4, 0.16, 0.12, x, deck(x, z) + 0.3, z, M.dark, { parent: p, turn: [0, 0.55, -0.38] }); }
  });

  // MARK: Struts from the spine to the wing roots.
  both((p) => {
    const st = (x, y, zf, zr, t, m = 0.12) => [[x, y - m, zf], [x, y, zf - m], [x, y, zr + m], [x, y - m, zr], [x, y - t + m, zr], [x, y - t, zr + m], [x, y - t, zf - m], [x, y - t + m, zf]];
    skin([st(1.7, 3.62, -2.3, -5.2, 0.5), st(2.6, 3.62, -2.75, -5.15, 0.45), st(3.55, 3.36, -3.65, -5.6, 0.42), st(10.1, 0.95, -7.85, -10.0, 0.4), st(10.75, 0.6, -8.15, -10.35, 0.5)], M.plain, { parent: p, name: 'Strut', crease: 25 });
    // Dark web under the strut, set back from both faces.
    skin([st(3.0, 3.3, -4.1, -5.1, 0.7, 0.02), st(10.0, 0.75, -8.5, -9.4, 0.7, 0.02)], M.dark, { parent: p });
    plate([[10.2, 0.3, -7.55], [10.2, 0.8, -8.0], [10.8, 0.62, -8.2], [10.9, 0.3, -7.9]], 0.3, M.white, { parent: p });
    for (const x of [4.6, 6.4, 8.2]) { const y = 3.36 - (x - 3.55) * 0.368, z = -4.65 - (x - 3.55) * 0.655; box(0.5, 0.03, 0.07, x, y + 0.005, z + 0.85, M.dark, { parent: p, turn: [0, 0.58, -0.35] }); }
    // Wing root block: white above, dark below.
    shell([[10.35, -8.1], [11.2, -8.4], [12.85, -9.1], [12.9, -15.3], [12.4, -15.4], [10.3, -14.8], [10.2, -10]], (x) => 0.54 - 0.05 * clamp((x - 10.5) / 2), 0.2, M.hull, { parent: p, cell: 1, round: 0.08 });
    shell([[10.4, -8.2], [11.9, -8.55], [12.7, -9.5], [12.75, -15.2], [12.0, -15.2], [10.4, -14.6]], 0.24, (x) => -0.55 - (12.7 - x) * 0.06, M.hull, { parent: p, cell: 1.2, round: 0.06 });
    for (const z of [-9.7, -14.6]) box(0.24, 0.12, 0.9, 12.88, 0.43, z, M.yellow, { parent: p });
    // Lower winglet.
    const w = (z, x) => [x, -0.42 - (x - 12.7) * 0.72, z];
    plate([w(-8.75, 13.1), w(-9.1, 12.75), w(-14.8, 12.75), w(-16.2, 13.05), w(-17.8, 13.5), w(-17.8, 13.85), w(-17.2, 14.05), w(-15.5, 14.05), w(-14.6, 13.75), w(-11.4, 13.75)], 0.16, M.grey, { parent: p });
    const v = (z, x) => { const q = w(z, x); return [q[0] - 0.02, q[1] - 0.03, z]; };
    bar(v(-13.6, 13.7), v(-14.6, 13.7), 0.03, 0.07, M.yellow, { parent: p }); bar(v(-14.6, 13.7), v(-15.5, 13.98), 0.03, 0.07, M.yellow, { parent: p }); bar(v(-15.5, 13.98), v(-17.1, 13.98), 0.03, 0.07, M.yellow, { parent: p });
    box(0.12, 0.1, 0.2, 14.0, -1.3, -17.4, M.navRed, { parent: p }); box(0.9, 0.35, 3.2, 12.65, -0.55, -11.8, M.dark, { parent: p }); for (let i = 0; i < 8; i++) box(0.5, 0.05, 0.12, 13.45, -0.92, -14.2 - i * 0.24, M.dark, { parent: p, turn: [0, 0, -0.62] }); bar([13.05, -0.62, -9.4], [13.6, -1.02, -11.6], 0.05, 0.05, M.white, { parent: p });
    // Machinery bay between strut and engine cover.
    const m = (x, z) => deck(x, z);
    for (const [x, w0] of [[7.95, 0.22], [8.35, 0.3], [8.8, 0.2]]) { const z0 = -9.0 - (x - 7.9) * 0.7; bar([x, m(x, z0) + 0.16, z0], [x, m(x, -13.2) + 0.16, -13.4 + (x - 7.9) * 1.4], w0, 0.2, M.steel, { parent: p }); }
    for (let i = 0; i < 9; i++) box(1.0, 0.1, 0.09, 8.4, m(8.4, -10.6) + 0.3, -10.3 - i * 0.2, M.dark, { parent: p, turn: [0, 0, -0.29] });
    bar([9.75, m(9.75, -10.4) + 0.15, -10.4], [8.1, m(8.1, -13.4) + 0.2, -13.4], 0.22, 0.12, M.brass, { parent: p }); for (let i = 0; i < 6; i++) box(0.28 + rnd() * 0.3, 0.16, 0.3 + rnd() * 0.4, 8.1 + rnd() * 1.4, m(9, -10) + 0.12, -9.9 - rnd() * 1.4, M.grey, { parent: p, turn: [0, 0, -0.29] });
    // Outer rear deck: white cover over a grey, tiled trailing wing.
    shell([[7.4, -14.15], [8.35, -14.05], [10.05, -11.45], [10.45, -10.2], [11.6, -14.9], [12.0, -15.35], [10.2, -16.3], [8.5, -18.55], [7.4, -18.5]], (x) => 0.58 + (10.4 - Math.min(10.4, x)) * 0.3 + 0.16, (x) => 0.18 + (10.4 - Math.min(10.4, x)) * 0.12, M.hull, { parent: p, cell: 1, round: 0.08 });
    box(1.3, 0.3, 4.2, 7.9, 0.25, -16.4, M.dark, { parent: p });
    shell([[8.42, -14.5], [12.4, -14.5], [12.35, -15.4], [11.3, -16.4], [8.75, -19.4], [8.42, -19.4]], 0.22, (x, z) => -0.4 - (12.4 - x) * 0.2 * clamp((19.8 + z) / 3 + 0.25), M.hull, { parent: p, cell: 1.1, round: 0.06 });
    for (const [z, x] of [[-14.0, 9.05], [-13.6, 9.6]]) for (let i = 0; i < 5; i++) box(0.3, 0.05, 0.1, x, 0.76 + (10.4 - x) * 0.3, z - i * 0.24, M.dark, { parent: p, turn: [0, 0.6, -0.29] });
  });

  // MARK: Wing tips.
  const FA = 0.745; // rest angle above the horizon
  const fins = bothNodes('Fin_', 12.95, 0.45, 0, (p) => {
    const g = new THREE.Group(); g.rotation.z = FA; p.add(g);
    const U = (x) => (x - 12.95) / Math.cos(FA);
    shell([[U(13.0), -9.0], [U(17.25), -18.05], [U(17.0), -18.42], [U(16.25), -18.8], [U(13.65), -17.0], [U(13.3), -17.15], [U(13.0), -16.4]], (u) => 0.17 - u * 0.022, (u) => -0.13 + u * 0.016, M.fin, { parent: g, cell: 1, round: 0.05, name: 'FinBlade' });
    shell([[0.12, -10.6], [0.5, -11.0], [0.95, -11.3], [0.95, -15.8], [0.62, -17.25], [0.2, -17.25], [0.12, -16.2]], (u) => 0.46, -0.2, M.fin, { parent: g, cell: 1, round: 0.12 });
    box(0.16, 0.06, 2.4, 0.55, 0.47, -13.5, M.dark, { parent: g }); for (let i = 0; i < 6; i++) box(0.3, 0.05, 0.07, 0.55, 0.47, -11.4 - i * 0.14, M.dark, { parent: g }); box(0.1, 0.05, 2.3, 1.45, 0.14, -14.3, M.dark, { parent: g });
    box(0.3, 0.1, 0.25, 5.45, 0.02, -17.95, M.navRed, { parent: g }); bar([1.0, 0.13, -16.35], [5.35, 0.05, -18.2], 0.05, 0.05, M.dark, { parent: g });
    cylinder(0.14, 5.8, 0.05, 0, -12.5, M.grey, 'z', { parent: g, segments: 10 });
  });

  // MARK: Engines. Upper pair: a tilted cover, a louvred mouth cut on the slant, a long shelf behind.
  both((p) => {
    const g = group('', 4.4, 3.32, 0, p); g.rotation.z = -0.385;
    const U = (x) => (x - 4.4) / Math.cos(0.385);
    shell([[U(4.4), -7.05], [U(4.95), -6.95], [U(7.6), -8.55], [U(7.6), -15.0], [U(5.0), -18.1], [U(4.38), -18.2]], (u) => 0.02, -0.7, M.hull, { parent: g, cell: 1, round: 0.1, name: 'EngineCover' });
    shell([[0.1, -7.6], [3.2, -9.3], [3.4, -14.4], [0.6, -17.6], [0.1, -17.6]], -0.6, -1.5, M.dark, { parent: g, cell: 1.5, round: 0.08 });
    // Mouth.
    const a = new THREE.Vector3(U(4.95), 0, -17.6), b = new THREE.Vector3(U(7.45), 0, -14.6), d = b.clone().sub(a), yaw = Math.atan2(d.x, d.z);
    const mouth = group('', (a.x + b.x) / 2, -0.4, (a.z + b.z) / 2, g); mouth.rotation.y = yaw; const L = d.length();
    const slope = group('', 0.42, -0.02, 0, mouth); slope.rotation.z = -0.62; // +X = aft and outboard, down to the shelf
    box(1.05, 0.08, L * 0.98, 0, 0, 0, M.black, { parent: slope }); box(0.72, 0.05, L * 0.84, 0.02, 0.05, 0, M.glow, { parent: slope });
    for (const x of [-0.48, 0.48]) box(0.1, 0.22, L * 0.96, x, 0.08, 0, M.brass, { parent: slope }); for (const z of [-1, 1]) box(1.0, 0.22, 0.12, 0, 0.08, z * L * 0.45, M.brass, { parent: slope });
    for (let i = 0; i < 9; i++) box(0.9, 0.2, 0.13, 0, 0.1, L * (-0.36 + i * 0.09), i % 2 ? M.dark : M.brass, { parent: slope, turn: [0.5, 0, 0] });
    // Shelf and tail.
    shell([[U(4.38), -17.6], [U(4.45), -18.4], [U(5.5), -20.9], [U(5.55), -22.83], [U(6.2), -22.85], [U(7.6), -19.6], [U(7.65), -15.0], [U(6.4), -15.6]], (u, z) => -0.72 - 0.35 * clamp((-19.5 - z) / 3.4), (u, z) => -1.45 + 0.3 * clamp((-19.5 - z) / 3.4), M.hull, { parent: g, cell: 1, round: 0.08 });
    slab([[-17.4, 0], [-18.3, 0], [-20.8, -0.62], [-20.8, -0.9], [-17.4, -0.8]], U(4.4), U(4.72), M.grey, { parent: g });
    for (let i = 0; i < 7; i++) { const u = 1.35 + i * 0.27; box(0.09, 0.09, 2.6 - i * 0.2, u, -0.7, -18.1 + i * 0.32, M.dark, { parent: g }); }
    box(0.5, 0.06, 1.2, U(5.85), -1.06, -21.6, M.grey, { parent: g, turn: [0.1, 0, 0] }); box(0.18, 0.08, 6.0, U(4.95), 0.05, -12.0, M.dark, { parent: g }); box(0.12, 0.08, 1.2, U(4.95), 0.08, -10.3, M.steel, { parent: g });
    plate([[U(6.0), -0.74, -19.4], [U(7.2), -0.74, -18.6], [U(7.4), -0.74, -16.0], [U(6.9), -0.74, -15.9]], 0.02, M.belly, { parent: g }); bar([U(5.6), -0.72, -18.9], [U(5.9), -1.05, -22.4], 0.06, 0.05, M.dark, { parent: g });
    slab([[-6.6, -0.05], [-8, -0.05], [-8, -1.2], [-7.2, -1.2]], -0.05, 0.4, M.grey, { parent: g });
  });
  // Lower pair: long dark blocks with a wide oval mouth.
  both((p) => {
    const cut = (w, h, c) => [[w - c, h], [w, h - c], [w, -h + c], [w - c, -h], [-w + c, -h], [-w, -h + c], [-w, h - c], [-w + c, h]];
    const g = group('', 6.78, -0.55, 0, p);
    prism(cut(1.5, 0.56, 0.22), -19.4, -14.3, M.belly, { parent: g }); prism(cut(1.62, 0.66, 0.26), -20.2, -19.0, M.dark, { parent: g, bevel: 0.12 });
    const R = (w, h, z) => ring(z, cut(w, h, 0.2)); skin([R(1.5, 0.52, -20.2), R(1.5, 0.52, -20.45), R(1.34, 0.4, -20.5), R(1.26, 0.34, -20.21)], M.brass, { parent: g, caps: [false, false], crease: 25 });
    box(2.6, 0.72, 0.05, 0, 0, -20.21, M.black, { parent: g }); const mouth = ring(-20.22, cut(0.95, 0.24, 0.2)); skin([mouth, mouth.map(([x, y]) => [x, y, -20.29])], M.glow, { parent: g });
    for (let i = 0; i < 8; i++) box(0.05, 0.5, 0.2, -0.84 + i * 0.24, 0, -20.34, M.steel, { parent: g }); for (const x of [-1.12, 1.12]) for (const y of [-0.13, 0.13]) cylinder(0.09, 0.2, x, y, -20.22, M.steel, 'z', { parent: g, segments: 10 });
    // Radiator slats under and over.
    for (const x of [-0.85, 0.95]) { box(0.62, 0.1, 3.1, x, -0.6, -17.3, M.steel, { parent: g }); box(0.42, 0.1, 2.7, x, -0.63, -17.3, M.dark, { parent: g }); box(0.12, 0.1, 2.5, x, -0.66, -17.3, M.steel, { parent: g }); }
    for (let i = 0; i < 7; i++) box(0.9, 0.06, 0.08, 0.05, -0.58, -16.3 - i * 0.28, M.dark, { parent: g }); for (const x of [-1.1, -0.3, 0.3, 1.1]) box(0.5, 0.2, 0.9, x, -0.58, -14.9, M.dark, { parent: g });
    // Inner guide vanes and the arm that holds the engine.
    prism([[4.35, 0.2], [4.9, 0.05], [5.25, -0.45], [4.9, -1.1], [4.4, -1.35], [4.7, -0.5]], -19.9, -14.5, M.belly, { parent: p, bevel: 0.1 }); prism([[3.3, 1.2], [5.6, 1.6], [6.6, 1.0], [6.6, 0.0], [5.2, -0.1], [3.3, -0.6]], -17.0, -14.5, M.dark, { parent: p });
  });

  // MARK: Tail: roof and walls round the cargo door, open below.
  const tail = table([
    [-14.6, 3.25, 1.8, 2.95, 3.15, 3.95, 2.9, 3.4, 0.9, 3.35, -2.2, 2.9, 1.3],
    [-18.2, 2.15, 1.7, 2.85, 2.1, 3.35, 1.9, 3.15, 0.8, 3.1, -0.55, 2.85, 1.15],
    [-20.95, 0.92, 1.6, 2.7, 0.9, 2.98, 0.84, 2.98, 0.8, 2.96, 0.7, 2.85, 0.76],
  ]);
  skin([-14.55, -15.6, -17, -18.2, -19.6, -20.95].map((z) => { const [t, a, bx, by, cx, cy, sx, sy, gx, gy, ix, c] = tail(z); return ring(z, mirrored([[0, t], [a, t, 0.06], [bx, by, 0.1], [cx, cy, 0.1], [sx, sy, 0.08], [gx, gy, 0], [ix, gy, 0], [ix, c, 0], [0, c]])); }), M.hull, { name: 'Tail', crease: 20, caps: [false, false] });
  box(5.7, 0.2, 0.12, 0, 0.8, -20.92, M.grey); box(1.9, 0.18, 0.1, 0, 0.98, -20.98, M.white); box(1.5, 0.08, 0.06, 0, 0.98, -21.03, M.lamp);
  both((p) => {
    // Long rails, up on the back then down along the tail.
    slab([[-6.0, 3.3], [-6.3, 3.68], [-14.6, 3.66], [-18.3, 2.55], [-21.15, 1.3], [-21.15, 0.9], [-18.2, 2.0], [-14.6, 3.2]], 1.36, 1.74, M.white, { parent: p }); for (const [z, l, m] of [[-9.6, 1.7, M.dark], [-11.6, 1.3, M.red], [-13.7, 0.7, M.dark]]) box(0.12, 0.05, l, 1.55, 3.69, z, m, { parent: p });
    box(0.5, 0.36, 0.5, 1.55, 3.5, -14.7, M.grey, { parent: p }); box(0.46, 0.4, 0.45, 1.55, 2.4, -18.35, M.dark, { parent: p, turn: [-0.4, 0, 0] }); box(0.48, 0.34, 0.3, 1.55, 1.1, -21.0, M.steel, { parent: p }); box(0.1, 0.05, 1.6, 1.55, 1.93, -19.9, M.dark, { parent: p, turn: [-0.415, 0, 0] });
    slab([[-17.4, 2.4], [-18.0, 2.95], [-18.2, 2.95], [-19.4, 1.9], [-19.4, 1.5]], 2.32, 2.42, M.dark, { parent: p }); // small upright vane
    box(0.36, 0.2, 1.8, 2.72, 3.22, -13.5, M.white, { parent: p, turn: [0, 0, -0.08] }); box(0.12, 0.24, 1.2, 2.72, 3.26, -13.5, M.dark, { parent: p, turn: [0, 0, -0.08] });
    shell([[1.95, -5.7], [3.0, -9.2], [3.9, -9.0], [3.55, -9.4], [3.92, -9.9], [3.92, -14.4], [2.1, -14.4], [2.1, -10.3]].map(([x, z]) => [x, z]), (x, z) => deck(x, z) + 0.14, (x, z) => deck(x, z) - 0.1, M.hull, { parent: p, cell: 1, round: 0.06 });
  });

  // MARK: Cargo hold behind the ramp.
  const RAMP = { y: -2.2, z: -14.6, len: 6.9, w: 2.82, rise: Math.atan2(2.87, 6.33), ground: -4.62 };
  {
    const x = 2.9, y0 = -1.95, y1 = 1.3, z0 = -14.6, z1 = -5.2;
    const face = (a, b, c, d) => [[a, b, c], [a, c, d]];
    soup([...face([-x, y1, z0], [x, y1, z0], [x, y1, z1], [-x, y1, z1]), ...face([-x, y0, z1], [-x, y1, z1], [x, y1, z1], [x, y0, z1]).map((t) => t.reverse()).map((t) => t.reverse()),
      ...face([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]), ...face([-x, y0, z1], [-x, y0, z0], [-x, y1, z0], [-x, y1, z1])].flatMap((t) => [t, [...t].reverse()]), M.room, 'Hold', root, 10);
    box(5.8, 0.06, 9.4, 0, y0, -9.9, M.grey); box(3.2, 0.03, 7.2, 0, y0 + 0.04, -10.2, M.belly); slab([[-14.6, -2.2], [-14.6, -1.95], [-13.6, -1.95], [-13.6, -2.2]], -2.9, 2.9, M.dark);
    for (const s of [1, -1]) {
      for (let i = 0; i < 5; i++) { const z = -6.2 - i * 2.0; box(0.18, 3.1, 0.3, s * 2.82, -0.35, z, M.grey); box(0.1, 0.9, 1.3, s * 2.85, 0.35, z - 1.0, M.white); box(0.12, 0.35, 1.5, s * 2.85, -1.45, z - 1.0, M.dark); }
      box(0.16, 0.06, 8.6, s * 2.1, 1.25, -10.0, M.lamp); box(0.05, 0.06, 7.2, s * 1.75, y0 + 0.05, -10.2, M.yellow);
    }
    box(1.3, 2.3, 0.1, 0.9, -0.8, -5.28, M.dark); box(0.9, 0.05, 0.12, 0.9, 0.45, -5.34, M.lamp); box(1.5, 0.9, 0.08, -1.6, 0.1, -5.28, M.white);
    const crate = (cx, cy, cz) => { box(1.2, 1.2, 1.2, cx, cy, cz, M.crate, { bevel: 0.09 }); for (const d of [-0.42, 0.42]) box(1.24, 1.0, 0.12, cx, cy, cz + d, M.steel); box(0.7, 0.34, 1.24, cx, cy, cz, M.dark); };
    for (const [cx, cy, cz] of [[-1.85, -1.3, -6.4], [-0.6, -1.3, -6.4], [-1.85, -0.08, -6.4], [-1.85, -1.3, -7.75], [1.95, -1.3, -8.0]]) crate(cx, cy, cz);
    // Inside of the tail walls.
    both((p) => { for (const [z, h] of [[-15.6, 2.4], [-17.2, 1.7], [-18.7, 0.9]]) box(0.1, h, 0.25, 2.83, 1.0 - h / 2, z, M.grey, { parent: p }); });
  }
  const ramp = group('Ramp', 0, RAMP.y, RAMP.z);
  {
    const g = new THREE.Group(); g.rotation.x = RAMP.rise; ramp.add(g); // local: −Z along the closed door, +Y inside
    const { len, w } = RAMP;
    slab([[0, 0], [-len, 0], [-len, 0.1], [-len + 0.5, 0.2], [0, 0.2]], -w, w, M.belly, { parent: g });
    for (let i = 0; i < 16; i++) box(4.3, 0.03, 0.12, 0, 0.21, -0.6 - i * 0.38, M.steel, { parent: g }); for (const s of [1, -1]) { box(0.14, 0.12, len - 0.4, s * (w - 0.12), 0.24, -len / 2, M.dark, { parent: g }); box(0.06, 0.04, len - 0.8, s * 2.3, 0.22, -len / 2, M.yellow, { parent: g }); }
    // Outside: raised middle, bump at the hinge, ribs, yellow piping.
    const out = (pts, t, m) => plate(pts.map(([z, x]) => [x, -t, z]).reverse(), t + 0.02, m, { parent: g });
    out([[-0.3, 1.9], [-2.2, 1.9], [-2.7, 1.45], [-2.7, -1.45], [-2.2, -1.9], [-0.3, -1.9]], 0.16, M.grey); out([[-0.8, 1.15], [-2.0, 1.15], [-2.3, 0.9], [-2.3, -0.9], [-2.0, -1.15], [-0.8, -1.15]], 0.2, M.belly);
    out([[-3.1, 1.3], [-6.6, 1.6], [-6.6, -1.6], [-3.1, -1.3]], 0.05, M.grey);
    for (const s of [1, -1]) { bar([s * 2.6, -0.04, -5.7], [s * 2.05, -0.04, -6.5], 0.07, 0.05, M.yellow, { parent: g }); for (let i = 0; i < 4; i++) bar([s * 1.95, -0.02, -3.0 - i], [s * 2.6, -0.02, -3.5 - i], 0.12, 0.08, M.dark, { parent: g }); box(0.12, 0.14, 1.2, s * 1.55, -0.2, -1.2, M.steel, { parent: g }); }
    box(4.1, 0.05, 0.07, 0, -0.03, -6.55, M.yellow, { parent: g }); box(0.7, 0.05, 0.4, 0, -0.07, -4.2, M.dark, { parent: g }); box(0.5, 0.05, 0.07, 0, -0.09, -4.2, M.steel, { parent: g });
  }

  // MARK: Spine: rails, trench of machinery, sensor housing, saddle, grille.
  both((p) => {
    skin([[15.65, 1.55, 1.85, 2.45, 2.55], [14.4, 1.05, 2.05, 2.45, 2.72], [13.5, 1.05, 2.1, 2.45, 3.0], [8, 1.12, 2.15, 2.5, 3.1], [3.2, 1.35, 2.25, 2.6, 3.2], [2.6, 1.45, 2.25, 2.7, 3.2]].map(([z, a, b, y0, y1]) => ring(z, [[a, y0, 0], [a, y1, 0.06], [b - 0.3, y1, 0.08], [b, y1 - 0.35, 0.08], [b + 0.05, y0, 0]])), M.hull, { parent: p, name: 'Rail' });
    for (const [z, l, m] of [[14.0, 0.45, M.dark], [12.9, 0.3, M.steel], [11.0, 1.2, M.steel], [9.2, 0.9, M.dark], [5.8, 1.9, M.dark]]) box(0.22, 0.06, l, 1.45, 3.06 + (12 - z) * 0.012, z, m, { parent: p }); for (const [z, l] of [[10.4, 1.9], [6.0, 1.9]]) box(0.06, 0.12, l, 2.14, 2.84, z, M.dark, { parent: p, turn: [0, 0, 0.8] });
    // Housing round the back of the trench.
    skin([[3.2, 1.35, 1.95, 3.15], [2.4, 1.3, 2.0, 3.35], [0.9, 1.25, 1.95, 3.45], [-0.3, 0.9, 1.75, 3.5], [-1.25, 0.3, 1.1, 3.4]].map(([z, a, b, y]) => ring(z, [[a, 2.6, 0], [a, y, 0.06], [b - 0.25, y, 0.08], [b, y - 0.3, 0.08], [b + 0.15, 2.6, 0]])), M.hull, { parent: p });
    box(0.3, 0.1, 0.7, 1.72, 3.32, -0.3, M.dark, { parent: p, turn: [0, 0.6, -0.5] }); bar([0.5, 3.5, 0.5], [0.5, 3.62, -0.6], 0.16, 0.2, M.white, { parent: p });
  });
  box(2.2, 0.85, 1.7, 0, 3.0, -0.35, M.white, { bevel: 0.2 }); box(0.8, 0.12, 0.5, 0, 3.46, 0.1, M.dark); box(0.5, 0.06, 0.22, 0, 3.48, -0.4, M.lamp);
  // Machinery.
  slab([[11.3, 2.5], [10.9, 2.86], [1.0, 2.96], [0.4, 2.7]], -1.08, 1.08, M.grey); 
  slab([[11.0, 2.8], [10.6, 2.95], [8.8, 2.97], [8.5, 2.8]], -0.95, 0.95, M.dark); lathe([[0.3, 0], [0.3, 0.12], [0.44, 0.12], [0.44, 0]], 0, 2.93, 9.75, M.steel, 'y', { segments: 20 }); box(0.16, 0.16, 1.5, 0, 3.0, 8.9, M.steel); box(0.1, 0.18, 0.4, 0, 3.05, 8.7, M.red);
  box(0.85, 0.32, 1.0, 0, 3.06, 7.75, M.white, { bevel: 0.08 }); box(0.55, 0.36, 0.7, 0, 3.08, 7.75, M.dark); cylinder(0.24, 1.2, 0, 3.0, 6.5, M.dark, 'z', { segments: 14 }); for (let i = 0; i < 6; i++) lathe([[0.2, -0.03], [0.28, -0.03], [0.28, 0.03], [0.2, 0.03]], 0, 3.0, 6.0 + i * 0.2, M.steel, 'z', { segments: 14 });
  for (const s of [1, -1]) { box(0.08, 0.08, 1.7, s * 0.6, 2.98, 9.6, M.steel); cylinder(0.14, 0.08, s * 0.65, 2.97, 5.75, M.steel, 'y'); bar([s * 0.45, 2.98, 7.1], [s * 0.6, 2.98, 6.0], 0.06, 0.06, M.steel); for (let i = 0; i < 9; i++) box(0.12 + rnd() * 0.2, 0.1 + rnd() * 0.12, 0.2 + rnd() * 0.4, s * (0.68 + rnd() * 0.25), 2.95, 10.2 - i * 0.55, rnd() < 0.5 ? M.dark : M.belly); }
  // Two raised sensor blocks with hazard bands.
  slab([[5.55, 2.85], [5.45, 3.5], [3.3, 3.55], [3.25, 2.85]], -1.12, 1.12, M.grey, { bevel: 0.14 }); slab([[3.15, 2.85], [3.05, 3.55], [1.5, 3.55], [1.2, 2.9]], -0.98, 0.98, M.grey, { bevel: 0.2 });
  for (const z of [4.75, 2.75]) for (let i = 0; i < 6; i++) box(0.09, 0.02, 0.5, -0.45 + i * 0.18, 3.55 + (z < 3 ? 0.01 : -0.01), z, M.white, { turn: [0, 0.35, 0] }); box(0.75, 0.1, 0.75, 0, 3.54, 3.75, M.dark, { bevel: 0.03 }); box(0.5, 0.06, 0.5, 0, 3.6, 3.75, M.yellow); box(0.38, 0.08, 0.38, 0, 3.61, 3.75, M.black);
  // Front of the trench: small block and grips.
  box(0.62, 0.22, 0.85, 0, 2.66, 11.95, M.dark); box(0.4, 0.26, 0.5, 0, 2.68, 11.95, M.steel); for (const x of [-0.24, 0.24]) box(0.1, 0.08, 1.2, x, 2.5, 15.95, M.dark, { turn: [0.06, 0, 0] });
  // Saddle and its hatch.
  both((p) => shell([[0, -1.1], [1.5, -1.15], [1.95, -1.9], [2.5, -2.4], [2.5, -5.1], [1.7, -5.6], [1.0, -4.9], [0, -4.9]], (x, z) => 3.42 + 0.3 * clamp((-1.2 - z) / 3.6) - 0.16 * clamp(x - 1.4) ** 2, 2.9, M.hull, { parent: p, cell: 0.7, round: 0.06 }));
  // Grille: long ribs, then pumps and a braced hatch, then the sloping rear deck.
  slab([[-4.8, 3.2], [-4.9, 3.72], [-14.4, 3.5], [-18.0, 2.42], [-18.0, 2.0], [-14.4, 3.1]], -1.12, 1.12, M.dark);
  for (let i = 0; i < 15; i++) box(0.07, 0.12, 3.9, -0.84 + i * 0.12, 3.72, -6.85, M.steel, { turn: [-0.022, 0, 0] });
  for (const s of [1, -1]) { box(0.12, 0.1, 3.0, s * 1.12, 3.68, -7.2, M.steel); for (let i = 0; i < 3; i++) box(0.22, 0.16, 0.12, s * 1.1, 3.7, -6.2 - i, M.dark); for (let i = 0; i < 9; i++) box(0.15 + rnd() * 0.3, 0.1 + rnd() * 0.1, 0.2 + rnd() * 0.4, s * (0.55 + rnd() * 0.45), 3.62 - i * 0.015, -9.0 - i * 0.6, rnd() < 0.5 ? M.grey : M.steel); bar([s * 0.6, 3.6, -12.2], [0, 3.6, -12.75], 0.12, 0.12, M.white); bar([s * 0.6, 3.58, -13.4], [0, 3.59, -12.75], 0.12, 0.12, M.white); box(0.12, 0.12, 1.5, s * 0.62, 3.6, -12.8, M.white); }
  box(0.7, 0.24, 1.1, 0, 3.62, -9.5, M.grey); for (const x of [-0.18, 0, 0.18]) box(0.07, 0.1, 0.9, x, 3.76, -9.5, M.red); box(1.3, 0.14, 1.3, 0, 3.6, -11.1, M.grey, { bevel: 0.04 });
  plate([[-0.85, 3.53, -14.45], [0.85, 3.53, -14.45], [0.95, 2.5, -17.9], [-0.95, 2.5, -17.9]].reverse(), 0.12, M.grey); plate([[-0.62, 2.86, -16.9], [0.62, 2.86, -16.9], [0.8, 2.72, -17.35], [0.62, 2.58, -17.85], [-0.62, 2.58, -17.85], [-0.8, 2.72, -17.35]].reverse(), 0.05, M.black);

  // MARK: Underside: turret, jets, runners, lamps.
  {
    const g = group('', 0, -2.25, -0.9);
    box(0.7, 0.35, 1.1, 0, 0.12, 0, M.grey, { parent: g }); cylinder(0.42, 0.3, 0, -0.1, 0, M.steel, 'y', { parent: g }); box(0.42, 0.55, 0.9, 0, -0.42, -0.05, M.dark, { parent: g, bevel: 0.08 }); box(0.3, 0.2, 0.1, 0, -0.42, 0.42, M.lamp, { parent: g }); cylinder(0.1, 1.5, 0, -0.38, 0, M.steel, 'x', { parent: g });
    for (const s of [1, -1]) { box(0.34, 0.3, 1.25, s * 0.82, -0.38, -0.35, M.grey, { parent: g, bevel: 0.07 }); box(0.24, 0.22, 0.7, s * 0.82, -0.38, 0.5, M.steel, { parent: g }); for (const y of [-0.06, 0.06]) cylinder(0.045, 1.3, s * 0.82, -0.38 + y, 1.4, M.steel, 'z', { parent: g, segments: 8 }); box(0.16, 0.24, 0.16, s * 0.82, -0.38, 2.0, M.dark, { parent: g }); }
    for (const s of [1, -1]) { box(0.12, 0.12, 3.7, s * 1.25, -1.82, -1.9, M.steel); box(0.12, 0.12, 3.7, s * 0.75, -1.82, -1.9, M.steel); box(0.3, 0.2, 0.9, s * 1.0, -1.85, -3.2, M.grey); box(0.14, 0.12, 2.2, s * 0.45, -2.06, 2.2, M.dark); cylinder(0.1, 0.14, s * 0.45, -2.14, 1.1, M.lamp, 'z'); }
    box(0.6, 0.12, 1.9, 0, -2.06, 2.2, M.grey); for (let i = 0; i < 5; i++) box(0.5, 0.06, 0.1, 0, -2.13, 2.9 - i * 0.3, M.steel);
  }
  // Lift jets: a bronze frame with two round-cornered mouths.
  const jet = (x, z, p = root) => {
    const y = keel(x, z), slope = Math.atan2(keel(x + 0.3, z) - keel(x - 0.3, z), 0.6) * (x ? 1 : 0), pitch = -Math.atan2(keel(x, z + 0.5) - keel(x, z - 0.5), 1);
    const g = group('', x, y - 0.02, z, p); g.rotation.set(pitch, 0, slope);
    shell([[-0.3, 1.25], [0.3, 1.25], [0.45, 1.0], [0.45, 0.3], [0.32, 0.1], [0.32, -0.1], [0.45, -0.3], [0.45, -1.0], [0.3, -1.25], [-0.3, -1.25], [-0.45, -1.0], [-0.45, -0.3], [-0.32, -0.1], [-0.32, 0.1], [-0.45, 0.3], [-0.45, 1.0]], 0.05, -0.09, M.brass, { parent: g, cell: 2, round: 0.05 });
    for (const d of [-0.62, 0.62]) { box(0.6, 0.06, 0.82, 0, -0.09, d, M.black, { parent: g }); for (let i = 0; i < 4; i++) box(0.5, 0.06, 0.05, 0, -0.12, d - 0.27 + i * 0.18, M.steel, { parent: g }); box(0.3, 0.03, 0.5, 0, -0.12, d, M.glow, { parent: g }); }
  };
  jet(0, 10.45);
  both((p) => {
    jet(9.7, -10.4, p);
    for (const [x, z0, z1] of [[5.5, -6.2, -12.3], [8.05, -7.4, -12.0]]) slab([[z0, keel(x, z0) + 0.1], [z0 - 0.5, keel(x, z0) - 0.14], [z1, keel(x, z1) - 0.14], [z1, keel(x, z1) + 0.1]], x - 0.07, x + 0.07, M.steel, { parent: p, bevel: 0.02 });
    bar([0.95, keel(1, 14.3) - 0.03, 14.3], [0.95, keel(1, 9.4) - 0.03, 9.4], 0.16, 0.1, M.steel, { parent: p }); bar([0.95, keel(1, 12) - 0.1, 12.4], [0.95, keel(1, 9.8) - 0.1, 9.6], 0.09, 0.05, M.dark, { parent: p });
    // Pipes along the keel line, with clamps, and the junction of ducts amidships.
    for (const d of [0, 0.13, 0.26]) bar([2.75 + d, keel(2.75, 11.3) - 0.02, 11.3], [3.75 + d, keel(3.75, 0.6) - 0.02, 0.6], 0.07, 0.07, M.dark, { parent: p }); for (const z of [10.6, 8.3, 6, 3.7, 1.4]) { const x = 2.93 + (11.3 - z) * 0.0935; box(0.6, 0.1, 0.16, x, keel(x, z) - 0.07, z, M.grey, { parent: p, turn: [0, -0.4, 0.1] }); }
    for (const [z, x, w, l] of [[-0.6, 3.6, 0.5, 0.6], [-1.3, 4.3, 0.6, 0.9], [-1.9, 3.3, 0.35, 0.7], [-3.2, 3.9, 0.3, 1.9], [-3.4, 3.5, 0.2, 2.1], [-5.4, 3.95, 0.25, 1.6], [-0.4, 5.9, 0.35, 1.4], [-0.1, 8.0, 0.4, 1.2], [-8.1, 6.0, 0.3, 0.3], [-8.1, 6.7, 0.3, 0.3], [-8.1, 7.4, 0.3, 0.3], [-9.4, 11.6, 0.7, 0.7], [-11.4, 11.6, 0.5, 1.6], [-10.6, 12.1, 0.4, 0.5]]) box(w, 0.12, l, x, keel(x, z) - (x > 11 ? 0.2 : 0.03), z, rnd() < 0.4 ? M.grey : M.dark, { parent: p });
    for (const [x, z] of [[2.1, 13.3], [5.3, -13.9]]) box(0.22, 0.05, 0.3, x, keel(x, z) - 0.02, z, M.lamp, { parent: p });
    // Two round fans in the front panel.
    for (const [x, z] of [[4.9, 10.5], [5.25, 9.5]]) { const g = group('', x, keel(x, z) - 0.02, z, p); g.rotation.z = 0.28; lathe([[0.2, 0], [0.24, -0.06], [0.28, -0.06], [0.3, 0.05]], 0, 0, 0, M.steel, 'y', { parent: g, segments: 16 }); cylinder(0.2, 0.05, 0, -0.01, 0, M.black, 'y', { parent: g }); box(0.38, 0.04, 0.05, 0, -0.04, 0, M.steel, { parent: g }); }
  });
  box(1.3, 0.1, 1.6, 0, keel(0, 13.3) - 0.03, 13.4, M.dark, { bevel: 0.03 }); box(0.7, 0.12, 1.1, 0, keel(0, 13.3) - 0.06, 13.3, M.grey); for (const s of [1, -1]) bar([s * 0.85, -0.7, 15.6], [s * 0.55, -0.92, 14.2], 0.2, 0.1, M.steel); box(1.4, 0.08, 0.12, 0, -0.72, 16.1, M.lamp);

  // MARK: Landing gear, built lowered, feet on y = −4.62.
  const leg = (g, len) => {
    // g: pivot; the foot's sole is `len` below.
    cylinder(0.22, 1.3, 0, 0, 0, M.steel, 'x', { parent: g }); slab([[0.32, 0.2], [0.36, -1.3], [0.28, -1.75], [-0.28, -1.75], [-0.36, -1.3], [-0.32, 0.2]], -0.4, 0.4, M.grey, { parent: g, bevel: 0.1 }); box(0.84, 0.07, 0.7, 0, -1.35, 0, M.yellow, { parent: g });
    box(0.5, 0.7, 0.06, 0, -0.75, 0.37, M.dark, { parent: g }); cylinder(0.23, len - 2.1, 0, -(len + 1.1) / 2, 0, M.steel, 'y', { parent: g }); cylinder(0.28, 0.16, 0, -2.0, 0, M.dark, 'y', { parent: g });
    for (const s of [1, -1]) { bar([s * 0.46, -0.4, 0], [s * 0.42, -len + 0.6, 0.05], 0.12, 0.24, M.grey, { parent: g }); bar([s * 0.2, -1.6, -0.27], [s * 0.2, -len + 0.6, -0.27], 0.07, 0.07, M.dark, { parent: g }); }
    box(1.05, 0.4, 0.6, 0, -len + 0.55, 0, M.grey, { parent: g, bevel: 0.1 }); cylinder(0.14, 1.2, 0, -len + 0.55, 0, M.steel, 'x', { parent: g });
    slab([[0.52, -len + 0.08], [0.5, -len + 0.24], [0.24, -len + 0.4], [-0.24, -len + 0.4], [-0.5, -len + 0.24], [-0.52, -len + 0.08]], -0.86, 0.86, M.white, { parent: g }); box(1.6, 0.1, 0.96, 0, -len + 0.05, 0, M.rubber, { parent: g });
    for (const s of [1, -1]) { box(0.14, 0.3, 0.8, s * 0.8, -len + 0.34, 0, M.white, { parent: g }); for (const z of [-0.24, 0, 0.24]) box(0.16, 0.16, 0.1, s * 0.8, -len + 0.4, z, M.dark, { parent: g }); }
  };
  const nosePivot = [0, -0.95, 7.6], mainPivot = [6.7, -1.0, -9.75];
  const gears = [group('Gear_F', ...nosePivot)];
  leg(gears[0], nosePivot[1] - RAMP.ground);
  for (const s of [1, -1]) { const g = group(`Gear_${s > 0 ? 'R' : 'L'}`, mainPivot[0] * s, mainPivot[1], mainPivot[2]); leg(g, mainPivot[1] - RAMP.ground); gears.push(g); }
  for (const z of [6.2, 5]) box(1.7, 0.1, 0.14, 0, BAY.up - 0.06, z, M.steel); both((p) => { for (const z of [-10.8, -12.4]) box(1.7, 0.1, 0.14, 6.7, MAIN.up - 0.06, z, M.steel, { parent: p }); });
  // Doors, each hinged on the long side of its bay: dir = the way it stretches from the hinge.
  const doors = [];
  const door = (name, x, dir, width, z0, z1) => {
    const y = keel(x, (z0 + z1) / 2), g = group(name, x, y, 0);
    const far = x + dir * (width - 0.01);
    shell([[x - x, z0 - 0.02], [far - x, z0 - 0.02], [far - x, z1 + 0.02], [0, z1 + 0.02]], (u, z) => keel(x + u, z) - y + 0.05, (u, z) => keel(x + u, z) - y - 0.025, M.belly, { parent: g, cell: 1, round: 0.02 });
    const mid = (z0 + z1) / 2, L = z0 - z1; for (const u of [0.12, 0.88]) box(0.05, 0.03, L - 0.3, dir * width * u, keel(x + dir * width * u, mid) - y - 0.035, mid, M.grey, { parent: g, turn: [-Math.atan2(keel(x, z0) - keel(x, z1), L), 0, 0] });
    g.rotation.z = (dir < 0 ? 100 : -100) * Math.PI / 180;
    doors.push(g);
  };
  door('GearDoor_FR', BAY.w, -1, BAY.w, BAY.front, BAY.back); door('GearDoor_FL', -BAY.w, 1, BAY.w, BAY.front, BAY.back);
  for (const s of [1, -1]) { const n = s > 0 ? 'R' : 'L', w = (MAIN.out - MAIN.in) / 2; door(`GearDoor_${n}O`, s * MAIN.out, -s, w, MAIN.front, MAIN.back); door(`GearDoor_${n}I`, s * MAIN.in, s, w, MAIN.front, MAIN.back); }

  // MARK: Stencils. Each side has its own, so none is mirrored.
  for (const s of [1, -1]) {
    // Beside the spine, read from outside.
    decal('number', [s * 2.52, 2.13 + 0.03, 12.6], [0, 0.0, -s], [-s * 0.72, 0.8, 0], 1.5);
    const y = (x) => 3.32 + 0.045 - (x - 4.4) * 0.4055;
    decal('number', [s * 6.35, y(6.35), -10.6], [0, 0, -s], [-s, 0.4055, 0], 2.4); decal('code', [s * 10.95, 0.56, -10.0], [0, 0, -s], [-s, 0.02, 0], 1.3);
  }

  // Lowered legs, open doors and ramp while the light is worked out: nothing is baked in the dark.
  const OPEN = -(RAMP.rise + Math.asin((RAMP.y - RAMP.ground) / RAMP.len));
  console.log(`rampe : ${((OPEN * 180) / Math.PI).toFixed(1)}°`);
  ramp.rotation.x = OPEN;
  const names = ['Ramp', 'Fin_R', 'Fin_L', ...gears.map((g) => g.name), ...doors.map((d) => d.name)];
  bake(THREE, root, {
    moving: names,
    share: { Gear_L: 'Gear_R' },
    keep: (x, y, z) => (Math.abs(x) < 1.6 && z > -1 && z < 12 && y > 2.2) || (Math.abs(x) < 3 && z < -5 && z > -21 && y < 1.4 && y > -2.25) || (Math.abs(x) < 1.8 && z > 16.3 && z < 20) || (Math.abs(x) < 1.05 && z > 3.7 && z < 8.2 && y < -0.2) || (Math.abs(x) > 5.7 && Math.abs(x) < 7.7 && z < -9.1 && z > -13.6 && y < -0.4 && y > -2),
    noShadow: ['Glass', 'Lamp', 'Screen', 'Decal', 'NavRed', 'EngineGlow'],
    maxEdge: 1.6,
    uv: (material, p, n) => {
      if (material.name === 'Decal') return decalUV(p);
      if (material.name === 'Fin') { const x = Math.abs(p[0]) - 12.95, y = p[1] - 0.45; const u = x * Math.cos(FA) + y * Math.sin(FA); return sheetFin(u, p[2], n[1] < 0); }
      if (material.name !== 'Hull') return [0, 0];
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      if (Math.abs(n[2] / l) > 0.86 || (up <= 0.45 && p[2] < -14.5 && Math.abs(p[0]) < 4)) return uvAt(2004, 1420);
      if (up > 0.45) return sheetTop(p[0], p[2]);
      if (up < -0.3) return sheetBelow(p[0], p[2]);
      return sheetSide(p[1], p[2]);
    },
  });
  // Back to flight: legs folded, doors and ramp shut.
  for (const g of gears) g.rotation.x = Math.PI / 2;
  for (const d of doors) d.rotation.z = 0;
  ramp.rotation.x = 0;
  return root;
}
