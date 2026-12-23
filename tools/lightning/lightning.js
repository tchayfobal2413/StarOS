// Original Anvil F8C Lightning, modelled by hand from public reference views (above, below, side,
// front, rear, landed and cockpit, on the Star Citizen Wiki). No game asset is used: shapes, markings
// and textures are drawn here, without the maker's emblem.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 26 × 27 m in flight.
// Named nodes for the app: "Canopy" (hinged at its aft edge), "Gear_F/R/L" and their "GearDoor_*",
// "FenderArm_R/L" with "Fender_R/L" inside (two opposite turns slide the front plates outward),
// "Louver_R/L" (intake blades) and "Tip_R/L" (wing tips folded aft).
// Materials named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, curve, clamp } from '../asgard/detail.js';

// Outlines are written from measures of the reference views, corrected for their perspective:
// 50.2 px a metre from above and below, 93 from the side and the front; z = 13 at the nose.

// MARK: - Markings: one drawn sheet, the ship from above, from the side, from below

const SHEET = 2048, K = 76, Z0 = 13.2;
const SIDE = 1050, TOP = 2.9, BELOW = 1562, KB = 34;
const sheetAbove = (x, z) => [((Z0 - z) * K) / SHEET, 1 - (Math.min(Math.abs(x), 13.7) * K + 1) / SHEET];
const sheetSide = (y, z) => [((Z0 - z) * K) / SHEET, 1 - (SIDE + clamp(TOP - y, 0, 6.6) * K) / SHEET];
const sheetBelow = (x, z) => [((Z0 - z) * KB) / SHEET, 1 - (BELOW + 2 + Math.min(Math.abs(x), 13.8) * KB) / SHEET];
const WHITE = '#cfd0d2', DARK = '#4a4b4e', MID = '#6d7078', RED = '#b3231f', INK = 'rgba(22,24,28,0.62)', BLACK = '#17181a';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  let seed = 11;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = WHITE;
  g.fillRect(0, 0, SHEET, SHEET);
  // Everything below is in metres: (z, distance off the centre line), or (z, height) on the side view.
  const path = (p, close) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
  const line = (p, w = 0.022, color = INK, close = false) => { g.strokeStyle = color; g.lineWidth = w; path(p, close); g.stroke(); };
  const fill = (p, color) => { g.fillStyle = color; path(p, true); g.fill(); };
  const pill = (x, y, w, h, r = 0.04, inner, stroke = INK) => { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r); if (inner) { g.fillStyle = inner; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 0.018; g.stroke(); } };
  const dot = (x, y, r = 0.022, color = INK) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const rivets = (p, step = 0.13, r = 0.011) => p.slice(1).forEach((q, i) => {
    const a = p[i], n = Math.max(1, Math.floor(Math.hypot(q[0] - a[0], q[1] - a[1]) / step));
    for (let k = 0; k <= n; k++) dot(a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n, r);
  });
  const slots = (x, y, n, dx, dy, w, h, color = BLACK) => { for (let i = 0; i < n; i++) fill([[x + i * dx, y + i * dy], [x + i * dx + w, y + i * dy], [x + i * dx + w - h * 0.35, y + i * dy + h], [x + i * dx - h * 0.35, y + i * dy + h]], color); };
  const wear = (x0, x1, y0, y1, n) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() < 0.45 ? `rgba(255,255,255,${0.02 + rnd() * 0.05})` : `rgba(20,24,30,${0.015 + rnd() * 0.045})`;
      g.fillRect(x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 0.2 + rnd() * 1.2, 0.1 + rnd() * 0.6);
    }
    for (let i = 0; i < n * 2; i++) { const a = x0 + rnd() * (x1 - x0), b = y0 + rnd() * (y1 - y0); line([[a, b], [a + 0.06 + rnd() * 0.3, b + (rnd() - 0.5) * 0.05]], 0.008, `rgba(245,248,250,${rnd() * 0.2})`); }
  };

  // From above.
  g.setTransform(-K, 0, 0, K, Z0 * K, 0);
  // Nose, neck and spine.
  fill([[13, 0], [13, 0.72], [12.05, 1.0], [10, 1.3], [9.4, 1.3], [9.4, 0], [13, 0]], '#5a5b5f');
  fill([[9.45, 0], [9.45, 1.12], [8.5, 1.18], [7.25, 1.36], [6.5, 1.0], [7.5, 0.55], [7.5, 0]], DARK);
  line([[8.45, 0], [8.45, 1.18]]); line([[7.65, 0], [7.65, 0.55]]); line([[8.45, 0.5], [7.65, 0.56]]); pill(8.1, 0.13, 0.4, 0.08, 0.03, '#a9a37e');
  line([[5.85, 0], [5.85, 0.52], [5.5, 0.72], [5.45, 1.18]]); line([[7.5, 0.55], [5.3, 0.55]], 0.012);
  fill([[3.75, 0], [3.75, 0.43], [1.0, 0.95], [-0.95, 0.88], [-0.95, 0]], DARK);
  line([[3.75, 0.43], [4.3, 0.85], [4.3, 1.2]]); pill(3.1, 0.08, 1.15, 0.38, 0.1); pill(0.9, 0.08, 0.68, 0.48, 0.02); pill(0.9, 0.24, 0.46, 0.05, 0.02);
  line([[0, 0.15], [0, 0.5]], 0.012); fill([[0.02, -0.1], [0.02, 0.1], [-0.12, 0]], '#a6433c'); slots(-0.62, 0.02, 4, -0.0001, 0.14, -0.28, 0.07, '#8e9095');
  // Shoulders.
  line([[8.45, 1.18], [8.6, 1.66]]); line([[7.4, 1.9], [7.4, 1.6], [7.25, 1.35]]); line([[6.3, 2.12], [6.3, 2.26], [5.5, 2.2], [5.1, 1.98], [5.1, 1.86], [4.45, 1.9], [4.6, 1.48], [5.6, 1.4]]);
  line([[5.3, 2.5], [5.3, 2.4], [5.0, 2.26], [3.45, 2.62], [2.85, 2.2], [3.08, 1.5], [2.3, 1.46]]); line([[3.75, 3.0], [3.75, 2.85], [3.0, 3.0], [2.0, 2.3], [2.25, 1.9], [2.3, 1.46], [2.1, 1.3]]); line([[2.0, 2.3], [1.4, 3.5]]);
  pill(4.18, 1.78, 0.28, 0.12, 0.05, '#84868a'); pill(3.65, 1.8, 0.9, 0.24, 0.12); pill(5.5, 1.34, 0.55, 0.14, 0.05);
  for (const [x, y] of [[2.76, 2.86], [2.25, 2.5]]) pill(x, y, 0.12, 0.09, 0.02, '#b9bbbe');
  slots(1.22, 1.5, 7, -0.085, 0, -0.045, 0.14); rivets([[8.4, 1.62], [6.3, 2.2], [3.4, 3.0]], 0.16); rivets([[5.0, 2.34], [3.45, 2.7]], 0.12); rivets([[7.4, 1.36], [6.9, 1.5]], 0.1);
  line([[8.55, 1.35], [6.5, 1.72], [4.5, 1.98], [2.4, 2.18], [1, 2.2]], 0.02, 'rgba(255,255,255,0.5)');
  fill([[1.05, 3.55], [1.75, 2.15], [1.05, 2.15], [0.5, 3.75]], MID);
  // Ridge over the wing root: dark band and red strokes.
  fill([[3.45, 3.12], [2.0, 3.55], [0.5, 4.58], [-1.0, 4.66], [-4.6, 4.6], [-4.6, 4.3], [-1.0, 4.36], [0, 4.0], [3.0, 3.2]], DARK);
  fill([[3.0, 3.2], [0, 3.94], [-1, 4.14], [-5, 4.0], [-5, 3.8], [0, 3.6], [3.2, 3.05]], DARK);
  fill([[3.55, 3.05], [3.25, 3.22], [3.2, 3.1], [3.5, 2.98]], RED); fill([[-3.5, 4.98], [-3.5, 4.75], [-4.95, 4.66], [-4.95, 5.0]], DARK);
  line([[0.35, 4.8], [-0.75, 4.76]], 0.035, 'rgba(160,50,45,0.75)'); pill(-1.6, 4.5, 0.24, 0.14, 0.03, '#33353a'); pill(-3.1, 4.48, 0.26, 0.14, 0.03, '#33353a');
  // Intake wing.
  line([[2.25, 4.75], [1.75, 5.28], [0.4, 5.28], [0.45, 5.12], [-0.9, 5.1]]); line([[1.2, 6.06], [-1.7, 6.06], [-1.95, 5.85]], 0.014); rivets([[1.1, 6.0], [-1.6, 6.0]], 0.12); line([[0.65, 6.75], [0.55, 6.46], [-0.2, 6.44]], 0.014);
  line([[0.1, 8.2], [0.35, 7.1], [3.2, 3.5]], 0.03, 'rgba(255,255,255,0.6)'); pill(-0.62, 5.33, 0.36, 0.16, 0.05); dot(-0.12, 6.6, 0.075, BLACK); dot(-0.32, 6.6, 0.075, BLACK);
  for (let i = 0; i < 6; i++) fill([[2.4 - i * 0.09, 4.22 + i * 0.11], [2.35 - i * 0.09, 4.22 + i * 0.11], [2.22 - i * 0.09, 4.42 + i * 0.11], [2.27 - i * 0.09, 4.42 + i * 0.11]], BLACK);
  // Outer wing.
  fill([[-1.35, 8.42], [-1.95, 7.7], [-2.5, 7.0], [-6.1, 11.0], [-6.0, 12.0], [-4.5, 12.05], [-4.45, 11.9], [-5.2, 11.85], [-5.25, 11.4], [-1.95, 7.7]], DARK);
  line([[-0.55, 9.05], [-3.0, 11.72]], 0.055, 'rgba(178,60,54,0.6)'); line([[-0.85, 8.92], [-3.22, 11.62]], 0.075, 'rgba(150,40,36,0.72)');
  line([[-0.2, 8.78], [-2.55, 8.74], [-3.6, 9.9]], 0.018); line([[-3.2, 12.05], [-3.35, 11.5], [-4.6, 11.38], [-4.72, 10.95]]); line([[-4.55, 10.52], [-5.45, 10.52]]); line([[-3.5, 9.1], [-3.5, 8.6], [-2.1, 7.45]], 0.016);
  slots(-2.45, 7.86, 7, -0.09, 0.085, -0.28, 0.045); rivets([[-0.3, 8.7], [-3.3, 11.95]], 0.16); line([[-4.2, 11.5], [-4.27, 11.45], [-4.13, 11.45]], 0.014, '#8c3b34', true); line([[-5.12, 11.55], [-5.12, 11.25], [-5.0, 11.15]], 0.015);
  // Tip fin.
  line([[-7.05, 13.4], [-6.55, 12.85], [-6.48, 12.1], [-5.95, 11.5]]); pill(-6.36, 11.98, 0.14, 0.06, 0.01, '#c9b34a', null); line([[-7.2, 13.62], [-7.58, 13.05], [-6.6, 11.3]], 0.09, '#7a7c81');
  // Ring wing.
  line([[-4.3, 8.38], [-6.15, 10.8], [-6.62, 10.8], [-8.3, 9.4]], 0.34, RED);
  line([[-12.1, 6.05], [-12.35, 5.65], [-12.62, 2.85], [-11.95, 2.45], [-11.9, 2.0]], 0.2, RED); fill([[-12.4, 3.85], [-11.35, 3.2], [-10.9, 3.2], [-10.9, 2.85], [-12.7, 2.85]], RED);
  fill([[-10.9, 2.85], [-12.45, 2.85], [-11.9, 2.45], [-11.7, 2], [-9.7, 2.3], [-9.8, 2.5]], '#8d8f93'); line([[-10.7, 6.06], [-12.1, 6.06]]);
  line([[-6.4, 10.75], [-6.25, 10.2], [-5.0, 8.6], [-4.7, 8.4]]); line([[-6.6, 10.7], [-6.65, 10.4], [-8.05, 9.2], [-8.3, 9.2], [-10.9, 7.0], [-10.9, 6.7], [-10.6, 6.5]]); line([[-8.0, 8.7], [-8.2, 8.88], [-8.45, 8.88], [-11.2, 6.7]], 0.014);
  line([[-6.15, 8.88], [-7.4, 8.88]]); for (const y of [8.67, 7.36]) { pill(-6.2, y, 0.24, 0.08, 0.01, '#3a3c40'); line([[-5.6, y], [-6.1, y]], 0.014); }
  line([[-4.6, 8.45], [-5.5, 8.45], [-5.85, 8.15]], 0.016); line([[-5.9, 7.22], [-7.5, 7.22]]); rivets([[-7.6, 9.6], [-11.6, 6.4]], 0.2);
  fill([[-4.1, 6.9], [-4.1, 8.3], [-5.9, 8.15], [-6.0, 7.0]], '#3a3c40');
  // Upper fin.
  fill([[-1.8, 4.7], [-2.7, 6.25], [-4.0, 8.4], [-6.3, 8], [-6.3, 7.2], [-4.4, 4.7]], DARK); fill([[-1.75, 4.9], [-2.75, 6.15], [-3.65, 6.55], [-3.56, 4.9]], WHITE);
  line([[-3.56, 4.9], [-3.65, 6.55], [-4.5, 7.68], [-5.85, 7.68], [-5.9, 7.0]], 0.022, '#25272a'); line([[-3.75, 5.18], [-4.82, 6.6], [-4.8, 7.1], [-5.15, 7.55], [-5.75, 7.55], [-5.7, 7.0], [-4.25, 5.15], [-3.75, 5.18]], 0.018, '#2b2d30'); line([[-1.95, 5.08], [-3.45, 5.05], [-3.5, 6.1], [-2.5, 6.1], [-2.1, 5.3]], 0.016); line([[-2.5, 6.3], [-2.9, 6.3], [-3.9, 7.8]], 0.016, '#25272a');
  // Front plates.
  fill([[13.1, 1.6], [13.1, 1.98], [8.4, 2.05], [6.8, 2.5], [6.3, 3.3], [7.95, 2.77], [10.05, 2.72], [10.25, 2.82], [9.5, 3.7], [11.8, 3.4], [12.6, 2.4]], DARK);
  fill([[12.55, 2.36], [11.8, 3.3], [9.4, 3.75], [10.25, 2.82]], '#5d5e62'); line([[11.85, 3.13], [10.6, 3.36]], 0.06, RED);
  line([[6.4, 4.5], [6.3, 4.08], [4.9, 3.56], [3.5, 3.75]], 0.035, '#26282b'); line([[6.3, 4.36], [4.45, 5.12]], 0.02); line([[4.4, 4.86], [5.7, 4.2], [5.62, 3.95]], 0.014); pill(4.32, 4.15, 0.28, 0.72, 0.12); dot(4.78, 3.7, 0.06, '#2b2d30');
  for (let i = 0; i < 8; i++) pill(5.62 - i * 0.14, 2.73 + i * 0.03, 0.1, 0.08, 0.01, '#85878b'); rivets([[12.0, 2.36], [6.9, 2.36]], 0.32, 0.024); rivets([[12.3, 2.55], [11.4, 3.2]], 0.28, 0.022);
  for (const [x, y] of [[10.45, 2.02], [6.62, 2.6]]) fill([[x - 0.1, y - 0.06], [x + 0.1, y - 0.06], [x, y + 0.09]], '#a6433c'); for (const [x, y] of [[9.65, 2.76], [8.6, 2.8]]) pill(x, y, 0.14, 0.08, 0.03, '#a7a9ac');
  line([[9.35, 3.66], [7.4, 3.45], [6.35, 3.95]], 0.012, 'rgba(22,24,28,0.3)'); line([[5.1, 4.45], [4.5, 4.7]], 0.05, '#dadbdc');
  wear(-13, 13, 0, 13.6, 420);

  // From the side.
  g.setTransform(-K, 0, 0, -K, Z0 * K, SIDE + TOP * K);
  g.save(); g.beginPath(); g.rect(-13.6, -3.75, 26.8, 6.6); g.clip();
  fill([[13, -1.5], [12.1, -1.05], [9.4, -0.75], [9.4, -1.1], [12.8, -1.75]], '#58595d');
  fill([[13.2, -1.72], [13.2, -2.2], [12.0, -2.05], [12.3, -1.72]], '#77787c');
  line([[12.0, -1.7], [11.6, -1.25], [10.4, -1.2], [10.2, -1.75]]); line([[9.6, -0.9], [9.6, -1.9]]); line([[8.6, 0.2], [8.6, -1.9]]); pill(11.1, -1.5, 0.35, 0.2, 0.04); pill(10.7, -1.5, 0.2, 0.2, 0.04); rivets([[12.2, -1.2], [9.7, -0.98]], 0.12); rivets([[12.0, -1.78], [8.7, -1.78]], 0.14);
  fill([[9.45, 1.0], [8.5, 1.0], [7.2, 1.1], [6.4, 0.75], [7.4, 0.4], [9.4, -0.3]], DARK); line([[4.3, 0.95], [4.3, 1.45], [3.75, 1.9]]); line([[4.3, 1.45], [2.4, 1.5]], 0.016); line([[4.85, 1.0], [4.85, 1.9]], 0.014);
  line([[0, 0.3], [-5, 0.3]], 0.016); rivets([[3, 0.3], [-1, 0.6]], 0.15);
  fill([[-9.0, -1.72], [-10.3, -1.6], [-10.5, -3.2], [-10.05, -3.3]], '#b5b7ba'); line([[-7.9, -1.75], [-9.95, -3.25], [-10.1, -3.2], [-10.3, -2.8], [-9.65, -1.4]], 0.02);
  line([[-8.2, 0.95], [-9.0, 1.02], [-9.0, 0.6]], 0.02); line([[-8.0, 1.0], [-8.95, 1.6], [-10.0, 1.15], [-10.0, 0.75]], 0.02);
  wear(-12, 12.8, -3.5, 2.5, 150);
  g.restore();

  // From below.
  g.setTransform(-KB, 0, 0, KB, Z0 * KB, BELOW + 2);
  fill([[13.2, 0], [13.2, 1.3], [8, 2.0], [8, 3.2], [9.9, 2.8], [9.5, 3.5], [11.8, 3.5], [13.2, 1.5]], '#9a9ca0'); fill([[13, 1.4], [11, 1.4], [10, 1.5], [8.2, 3.1], [11, 2.4], [12.7, 1.95]], '#77797e');
  line([[11.8, 2.98], [10.6, 3.2]], 0.08, RED); line([[6.9, 0.92], [2.7, 0.92], [2.7, 0]], 0.04); pill(5.6, 0.7, 0.7, 0.28, 0.05);
  line([[-3.4, 7.05], [-6.0, 10.75], [-6.45, 10.75], [-8.1, 9.35]], 0.34, RED); fill([[-3.2, 7.0], [-4.0, 7.95], [-4.65, 6.9], [-3.4, 6.9]], RED); line([[-12.1, 6.05], [-12.35, 5.65], [-12.62, 2.85], [-11.95, 2.45], [-11.9, 2]], 0.2, RED); fill([[-12.4, 3.85], [-11.35, 3.2], [-10.9, 3.2], [-10.9, 2.85], [-12.7, 2.85]], RED);
  fill([[-1.35, 8.42], [-1.95, 7.7], [-2.5, 7.0], [-6.1, 11.0], [-6.0, 12.0], [-4.5, 12.05], [-4.45, 11.9], [-5.1, 11.85], [-5.15, 11.4], [-1.95, 7.7]], '#808287');
  line([[-3.1, 11.9], [-3.2, 11.5], [-4.4, 11.4], [-4.5, 10.9]], 0.03); line([[-6, 8.85], [-7.3, 8.85]], 0.03); line([[-8, 8.8], [-10.6, 6.9]], 0.02); line([[-7.05, 13.4], [-6.55, 12.85], [-6.48, 12.1]], 0.03);
  wear(-12.5, 12.8, 0, 13.4, 120);
  g.setTransform(1, 0, 0, 1, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Stencils and dash faces, one 512 px atlas: [x, y, w, h] in pixels. */
const DECALS = {
  num: [0, 0, 120, 100], keep: [130, 0, 300, 36], caution: [130, 44, 170, 36], reg: [130, 88, 220, 36], tri: [440, 0, 60, 60],
  mfdA: [0, 140, 240, 150], mfdB: [256, 140, 240, 150], keys: [0, 300, 240, 120], keysB: [256, 300, 240, 120], hatch: [320, 44, 110, 36],
};
function decalSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  const text = (t, x, y, size, color, w) => { g.fillStyle = color; g.font = `700 ${size}px "Liberation Sans Narrow", "Arial Narrow", Arial, sans-serif`; g.fillText(t, x, y, w); };
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // The number is drawn, not typed: square strokes.
  g.strokeStyle = '#2f3134'; g.lineWidth = 13; g.beginPath(); g.roundRect(10, 12, 52, 76, 12); g.moveTo(80, 18); g.lineTo(102, 18); g.lineTo(102, 94); g.stroke();
  text('DO NOT OBSTRUCT', 134, 28, 30, '#8a5a55', 290); text('CAUTION', 134, 73, 32, '#c1a53a', 160); text('FL-2408-OS', 134, 118, 32, '#3a3c40', 210);
  g.fillStyle = '#b0362f'; g.beginPath(); g.moveTo(442, 4); g.lineTo(498, 4); g.lineTo(470, 54); g.fill();
  for (let i = 0; i < 6; i++) { g.fillStyle = '#3b3d41'; g.beginPath(); g.moveTo(322 + i * 18, 80); g.lineTo(332 + i * 18, 80); g.lineTo(342 + i * 18, 44); g.lineTo(332 + i * 18, 44); g.fill(); }
  // Screens: made-up flight pages.
  for (const [x0, hue] of [[0, '#6fd7ff'], [256, '#ff9a5c']]) {
    rect(x0, 140, 240, 150, '#05131a'); g.strokeStyle = g.fillStyle = hue; g.lineWidth = 2; g.strokeRect(x0 + 6, 146, 228, 138); g.globalAlpha = 0.3; g.fillRect(x0 + 10, 150, 220, 14); g.globalAlpha = 1;
    g.font = '700 11px Arial'; g.fillText(x0 ? 'WEAPONS   MISSILES 8' : 'POWER   SHIELDS', x0 + 16, 161);
    if (x0) { for (let i = 0; i < 8; i++) { g.strokeRect(x0 + 20 + (i % 4) * 26, 176 + (i > 3 ? 52 : 0), 14, 42); g.fillRect(x0 + 23 + (i % 4) * 26, 190 + (i > 3 ? 52 : 0), 8, 25); } for (let i = 0; i < 6; i++) g.fillRect(x0 + 140, 180 + i * 16, 30 + ((i * 37) % 54), 8); }
    else { g.beginPath(); g.ellipse(x0 + 70, 224, 46, 50, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x0 + 70, 186); g.lineTo(x0 + 82, 222); g.lineTo(x0 + 104, 244); g.lineTo(x0 + 76, 240); g.lineTo(x0 + 70, 262); g.lineTo(x0 + 64, 240); g.lineTo(x0 + 36, 244); g.lineTo(x0 + 58, 222); g.fill(); for (let i = 0; i < 7; i++) { const h = 20 + ((i * 53) % 60); g.fillRect(x0 + 134 + i * 13, 272 - h, 8, h); } }
  }
  for (const x0 of [0, 256]) {
    rect(x0, 300, 240, 120, '#24272b');
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) rect(x0 + 10 + i * 20, 310 + j * 18, 15, 12, (i + j * 2 + x0) % 5 ? '#565d66' : '#c6cdd2');
    for (let i = 0; i < 4; i++) rect(x0 + 140 + i * 24, 310, 17, 24, i % 2 ? '#e2582a' : '#3a4048');
    g.strokeStyle = '#8b949c'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x0 + 26 + i * 34, 376, 11, 0, 7); g.moveTo(x0 + 26 + i * 34, 376); g.lineTo(x0 + 32 + i * 34, 367); g.stroke(); }
    rect(x0 + 150, 348, 78, 56, '#08222b'); for (let i = 0; i < 4; i++) rect(x0 + 158, 358 + i * 10, 20 + ((i * 29) % 38), 5, i === 2 ? '#ffb04a' : '#5fd6ee');
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// MARK: - The ship

export function buildLightning(THREE) {
  const panels = panelTexture(THREE), decals = decalSheet(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0xaeafb1, { map: hullSheet(THREE), metalness: 0.06, roughness: 0.55 }),
    light: mat('Light', 0xb6b8ba, { map: panels, metalness: 0.08, roughness: 0.55 }),
    grey: mat('Grey', 0x434447, { map: panels, metalness: 0.08, roughness: 0.66 }), // the livery's dark paint
    belly: mat('Belly', 0x777b84, { map: panels, metalness: 0.12, roughness: 0.68 }),
    dark: mat('Dark', 0x303236, { metalness: 0.2, roughness: 0.65 }),
    black: mat('Black', 0x141517, { metalness: 0.15, roughness: 0.7 }),
    steel: mat('Steel', 0x8c8f93, { metalness: 0.8, roughness: 0.38 }),
    olive: mat('Olive', 0x4d5148, { metalness: 0.5, roughness: 0.5 }),
    frame: mat('Frame', 0x3c3d44, { metalness: 0.4, roughness: 0.45 }), // canopy frames
    red: mat('Red', 0x9c1f1b, { metalness: 0.15, roughness: 0.45 }),
    copper: mat('Copper', 0xb5562c, { metalness: 0.7, roughness: 0.4 }),
    seat: mat('Seat', 0x4a1d18, { roughness: 0.7, metalness: 0.05 }),
    console: mat('Console', 0x2c3035, { roughness: 0.65, metalness: 0.2 }),
    orange: mat('Switch', 0xe2582a, { emissive: 0x7a2408, emissiveIntensity: 0.6 }),
    glass: mat('Glass', 0x10181d, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.38 }),
    decal: mat('Decal', 0xffffff, { map: decals, metalness: 0.05, roughness: 0.6, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    screen: mat('Screen', 0xffffff, { map: decals, emissive: 0xffffff, emissiveMap: decals, emissiveIntensity: 0.9, roughness: 0.3 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xfff0cc, emissiveIntensity: 1.6 }),
    radiator: mat('Radiator', 0x1f56b8, { emissive: 0x1a4fc4, emissiveIntensity: 0.7, roughness: 0.4 }),
    glow: mat('EngineGlow', 0x5aa6f0, { emissive: 0x2676e8, emissiveIntensity: 1.7 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
  };
  const root = new THREE.Group();
  root.name = 'AnvilF8CLightning';
  const { soup, shell, skin: plainSkin, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  /** Skin whose long edges carry a thin chamfer, so that they catch the light. */
  const skin = (rings, material, { chamfer = 0.035, ...options } = {}) => plainSkin(!chamfer ? rings : rings.map((ring) => ring.flatMap((p, i) => {
    const n = ring.length;
    return [ring[(i + n - 1) % n], ring[(i + 1) % n]].map((q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1, k = Math.min(chamfer, l * 0.3) / l;
      return p.map((v, j) => v + (q[j] - v) * k);
    });
  })), material, { crease: 30, ...options });
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');
  const flip = (p, s) => p.map(([x, ...rest]) => [x * s, ...rest]);
  /** Whole ring from its port half, top to bottom. */
  const sym = (half, z) => { const h = half.map(([x, y, w]) => [x, y, w ?? z]); return [...h, ...flip(h, -1).reverse()]; };
  const one = (half, z, s) => half.map(([x, y, w]) => [x * s, y, w ?? z]);
  /** Section at z, between the measured ones: [[z, [[x, y]…]]…]. */
  const at = (table, z) => {
    const t = [...table].sort((a, b) => b[0] - a[0]);
    let i = 0;
    while (i < t.length - 2 && z < t[i + 1][0]) i++;
    const k = clamp((z - t[i][0]) / (t[i + 1][0] - t[i][0]));
    return t[i][1].map((p, j) => p.map((v, c) => v + (t[i + 1][1][j][c] - v) * k));
  };
  /** Thick faceted sheet between two grids of points of the same size. */
  const sheet = (top, bottom, material, options = {}) => {
    const R = top.length, C = top[0].length, tris = [];
    const quad = (a, b, c, d) => tris.push([a, b, c], [a, c, d]);
    for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) {
      quad(top[i][j], top[i][j + 1], top[i + 1][j + 1], top[i + 1][j]);
      quad(bottom[i][j], bottom[i + 1][j], bottom[i + 1][j + 1], bottom[i][j + 1]);
    }
    const loop = [];
    for (let j = 0; j < C - 1; j++) loop.push([0, j]);
    for (let i = 0; i < R - 1; i++) loop.push([i, C - 1]);
    for (let j = C - 1; j > 0; j--) loop.push([R - 1, j]);
    for (let i = R - 1; i > 0; i--) loop.push([i, 0]);
    loop.forEach(([i, j], k) => { const [m, n] = loop[(k + 1) % loop.length]; quad(top[m][n], top[i][j], bottom[i][j], bottom[m][n]); });
    const volume = tris.reduce((s, [a, b, c]) => s + a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]), 0);
    if (volume < 0) for (const t of tris) t.reverse();
    return soup(tris, material, options.name, options.parent, options.crease ?? 24);
  };
  /** Wing-like plate: outline of [z, x], mean height y(x, z) and thickness t. */
  const plate = (outline, y, t, material, s = 1, options = {}) => {
    const T = typeof t === 'function' ? t : () => t;
    return shell(outline.map(([z, x]) => [x * s, z]), (x, z) => y(Math.abs(x), z) + T(Math.abs(x), z) / 2, (x, z) => y(Math.abs(x), z) - T(Math.abs(x), z) / 2, material, { cell: 1.4, round: 0.05, crease: 30, ...options });
  };
  const place = (p, n, along, parent = root) => {
    const z = new THREE.Vector3(...n).normalize(), x = new THREE.Vector3(...along);
    x.addScaledVector(z, -x.dot(z)).normalize();
    const g = group('', ...p, parent);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return g;
  };
  /** Parts built in the ship's axes, then hung on a moving group. */
  const hang = (parent, ...meshes) => { root.updateMatrixWorld(true); for (const m of meshes.flat()) if (m) parent.attach(m); };
  const targets = [];
  const solid = (m) => { targets.push(m); return m; };
  const ray = new THREE.Raycaster();
  /** Group standing on the first hull face met by a ray; it follows the part it stands on. */
  const hit = (from, dir, along) => {
    root.updateMatrixWorld(true);
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize());
    const h = ray.intersectObjects(targets, false)[0];
    if (!h) { console.log(`rien sous ${from}`); return group('', 0, 0, 0); }
    const g = place(h.point.toArray(), h.face.normal.clone().transformDirection(h.object.matrixWorld).toArray(), along);
    if (h.object.parent !== root) h.object.parent.attach(g);
    return g;
  };
  const onTop = (x, z, along = [0, 0, -1]) => hit([x, 9, z], [0, -1, 0], along);
  const onBelly = (x, z, along = [0, 0, -1]) => hit([x, -9, z], [0, 1, 0], along);
  const onSide = (s, y, z) => hit([15 * s, y, z], [-s, 0, 0], [0, 0, -s]);
  const marks = [];
  const decal = (g, id, w, y = 0, x = 0, material = M.decal, lift = 0.012) => {
    const [, , pw, ph] = DECALS[id];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * ph) / pw), material);
    m.position.set(x, y, lift);
    g.add(m);
    marks.push({ m, w, h: (w * ph) / pw, rect: DECALS[id], material });
    return m;
  };
  const vent = (g, w, h, n, material = M.black, blade = M.dark) => {
    box(w, h, 0.02, 0, 0, 0, material, { parent: g });
    for (let i = 0; i < n; i++) box((w / n) * 0.4, h * 0.9, 0.05, -w / 2 + (w * (i + 0.5)) / n, 0, 0.012, blade, { parent: g, turn: [0, 0.5, 0] });
  };
  const bolt = (g, x, y, r = 0.03, material = M.black) => cylinder(r, 0.03, x, y, 0, material, 'z', { parent: g, segments: 6 });
  /** Round manoeuvring thruster: red rim, black well, swivelling nozzle with its blue heart. */
  const thruster = (g, r = 0.24) => {
    const P = { parent: g, segments: 20 };
    lathe([[r * 1.22, -0.03], [r * 1.22, 0.02], [r * 1.16, 0.035], [r * 1.04, 0.03], [r, 0.0]], 0, 0, 0, M.red, 'z', P);
    lathe([[r, 0.02], [r * 0.9, -0.0], [r * 0.84, 0.012]], 0, 0, 0, M.black, 'z', P);
    lathe([[r * 0.84, 0.0], [r * 0.78, 0.05], [r * 0.6, 0.06], [r * 0.55, 0.02]], 0, 0, 0, M.steel, 'z', { ...P, segments: 16 });
    cylinder(r * 0.56, 0.03, 0, 0, 0.015, M.black, 'z', { ...P, segments: 14 }); cylinder(r * 0.3, 0.05, 0, 0, 0.03, M.glow, 'z', { ...P, segments: 10 });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; box(r * 0.22, 0.03, 0.03, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0.04, M.steel, { parent: g, turn: [0, 0, a] }); }
  };
  /** Gun lying along +Z from its breech at (x, y, z), `l` metres long. `arm`: −1/+1, side of the feed. */
  const gun = (x, y, z, l, k, parent, material = M.olive, arm = 1) => {
    const g = group('', x, y, z, parent), P = { parent: g };
    const b = l * 0.46;
    skin([[0.05, 0.6], [0.45, 1], [0.8, 1], [1, 0.6]].map(([t, w]) => [[0.5, 1], [1, 0.4], [1, -0.4], [0.5, -1], [-0.5, -1], [-1, -0.4], [-1, 0.4], [-0.5, 1]].map(([u, v]) => [u * 0.15 * k * w, v * 0.17 * k * w, t * b])), material, { ...P, chamfer: 0 });
    cylinder(0.055 * k, l - b * 0.9, 0, 0.02 * k, b * 0.9 + (l - b * 0.9) / 2, M.steel, 'z', { ...P, segments: 10 });
    cylinder(0.085 * k, l * 0.2, 0, 0.02 * k, b + l * 0.09, M.dark, 'z', { ...P, segments: 10 }); cylinder(0.075 * k, 0.16, 0, 0.02 * k, l - 0.08, M.dark, 'z', { ...P, segments: 10 });
    box(0.12 * k, 0.12 * k, b * 0.5, 0.15 * k * arm, 0.03 * k, b * 0.55, M.dark, { ...P, bevel: 0.02 }); cylinder(0.09 * k, b * 0.35, -0.12 * k * arm, -0.03 * k, b * 0.5, M.steel, 'z', { ...P, segments: 10 });
    box(0.2 * k, 0.05 * k, b * 0.4, 0, 0.17 * k, b * 0.6, M.steel, P); box(0.1 * k, 0.24 * k, 0.12, 0, 0, 0.02, M.dark, P); for (let i = 0; i < 4; i++) box(0.32 * k, 0.05 * k, 0.03, 0, 0.05 * k, b * (0.3 + i * 0.13), M.black, P);
    box(0.06, 0.05, 0.1, 0.12 * k * arm, 0.11 * k, b * 0.75, M.copper, P);
    return g;
  };

  // MARK: Nose cone, then the cockpit tub, open under the canopy.
  const NOSE = [ // sill, chine, lower corner
    [12.8, [[0.66, -1.62], [0.72, -1.7], [0.6, -1.92]]], [12.05, [[0.8, -1.16], [0.93, -1.3], [0.76, -1.92]]], [11, [[0.95, -1.08], [1.12, -1.2], [0.88, -1.92]]],
    [9.9, [[1.03, -0.95], [1.24, -1.05], [1.0, -1.88]]], [9.35, [[1.04, -0.84], [1.26, -0.98], [1.04, -1.86]]],
  ];
  const cone = (z, roof, y, more = 0) => { const [a, b, c] = at(NOSE, z); return sym([[roof, y], [a[0] - more, Math.min(a[1], y)], b, c], z); };
  solid(skin([cone(12.8, 0.62, -1.6), cone(12.45, 0.58, -1.37), cone(12.02, 0.55, -1.12)], M.hull, { name: 'Nose' }));
  // White lip, and the dark recess of the chin behind it.
  skin([sym([[0.55, -1.63], [0.6, -1.68], [0.52, -1.9]], 12.84), sym([[0.63, -1.58], [0.72, -1.68], [0.61, -1.94]], 12.76)], M.light, { chamfer: 0.015 });
  box(0.86, 0.17, 0.05, 0, -1.79, 12.85, M.black); for (const x of [-0.28, 0, 0.28]) box(0.2, 0.09, 0.04, x, -1.79, 12.87, M.steel); both((s) => box(0.05, 0.05, 0.04, 0.42 * s, -1.79, 12.87, M.lamp));
  const tubRing = (z) => { const [a, b, c] = at(NOSE, z); return sym([[a[0] - 0.24, -1.72], [a[0] - 0.13, a[1] + 0.02], a, b, c], z); };
  solid(skin([12.04, 11, 9.9, 9.35].map(tubRing), M.hull, { name: 'Tub', caps: [false, false] }));

  // MARK: Neck, spine and aft deck, one body from the cockpit's rear wall to the main engines.
  const CORE = [
    [9.4, [[0.52, 0.33], [0.93, -0.2], [1.06, -0.8], [1.27, -0.98], [1.04, -1.86]]], [8.5, [[0.53, 0.63], [1.0, 0.18], [1.2, -0.35], [1.36, -1.0], [1.15, -1.9]]],
    [7.3, [[0.55, 1.0], [1.02, 0.55], [1.32, 0.2], [1.42, -1.0], [1.3, -1.95]]], [5.2, [[0.56, 1.54], [0.9, 1.12], [1.22, 0.85], [1.45, -1.0], [1.4, -2.0]]],
    [4.6, [[0.56, 1.56], [0.9, 1.15], [1.22, 0.9], [1.45, -1.0], [1.4, -2.0]]], [-1.0, [[0.56, 1.5], [0.95, 1.3], [1.35, 1.1], [1.45, -1.0], [1.4, -2.0]]],
    [-4.7, [[0.62, 1.42], [1.1, 1.38], [1.75, 1.15], [1.45, -1.0], [1.3, -1.95]]], [-5.7, [[0.62, 1.2], [1.05, 1.15], [1.45, 0.95], [1.4, -0.9], [1.1, -1.6]]], [-8.1, [[0.62, 0.92], [0.85, 0.84], [0.95, 0.4], [0.95, -0.5], [0.85, -0.82]]],
  ];
  const coreAt = (z) => sym(at(CORE, z), z);
  solid(skin([9.4, 8.5, 7.3, 5.2, 4.6, 2, -1].map(coreAt), M.hull, { name: 'Spine' }));
  solid(skin([-0.95, -4.7, -5.7, -8.1].map(coreAt), M.grey, { name: 'AftDeck' }));
  // Hood over the sensors: a white arch, its front edge raked.
  const hood = (z, dz, d) => { const [a, b, c] = at([[5.2, [[0.6, 1.95], [0.97, 1.46], [1.27, 0.95]]], [2.5, [[0.6, 1.92], [0.99, 1.52], [1.2, 1.15]]], [-0.95, [[0.56, 1.78], [0.9, 1.6], [1.0, 1.3]]]], z); return [[c, 0], [b, 0.12], [a, 0.42]].map(([p, k]) => [p[0] - d, p[1] - d * 0.7, z + dz * k]); };
  const arch = (d) => [[4.85, 1], [2.5, 0], [-0.95, 0]].map(([z, k]) => { const h = hood(z, k, d); return [...h, ...flip(h, -1).reverse()]; });
  solid(sheet(arch(0), arch(0.07), M.hull, { name: 'Hood' }));
  both((s) => { for (const [x, y, r] of [[0.52, 1.72, 0.1], [0.8, 1.43, 0.1], [0.68, 1.6, 0.06]]) { cylinder(r, 0.34, x * s, y, 4.72, M.dark, 'z', { segments: 16 }); lathe([[r * 0.9, 0], [r * 0.75, 0.06], [r * 0.4, 0.1], [0, 0.11]], x * s, y, 4.87, M.steel, 'z', { segments: 14 }); } });
  cylinder(0.12, 0.3, 0, 1.75, 4.75, M.dark, 'z', { segments: 18 }); lathe([[0.11, 0], [0.09, 0.07], [0.05, 0.1], [0, 0.11]], 0, 1.75, 4.89, M.steel, 'z', { segments: 16 }); prism([[-0.58, 1.86], [0.58, 1.86], [0.95, 1.38], [1.15, 1.0], [-1.15, 1.0], [-0.95, 1.38]], 4.0, 4.05, M.black);
  // Raised white strakes from the hood to the turret.
  both((s) => { solid(skin([one([[1.0, 1.28], [1.05, 1.34], [1.2, 1.24], [1.2, 1.0], [1.0, 1.0]], 2.5, s), one([[0.92, 1.58], [0.97, 1.72], [1.32, 1.58], [1.36, 1.2], [0.92, 1.2]], 0.4, s), one([[0.88, 1.62], [0.95, 1.74], [1.4, 1.6], [1.45, 1.2], [0.88, 1.2]], -0.75, s)], M.light)); });

  // MARK: Shoulders: the wide sloping decks between the spine and the front plates.
  const DECK = [
    [8.6, [[1.1, 0.24], [1.44, 0.2], [1.66, 0.02], [1.6, -0.5], [1.1, -0.6]]], [7, [[1.2, 0.5], [1.74, 0.48], [2.1, 0.2], [2.05, -0.3], [1.1, -0.6]]], [4.8, [[1.1, 1.0], [2.0, 0.9], [2.66, 0.36], [2.6, -0.2], [1.1, -0.6]]],
    [3.3, [[1.1, 1.2], [2.2, 1.12], [3.14, 0.42], [3.05, -0.2], [1.1, -0.6]]], [0, [[0.9, 1.5], [2.42, 1.36], [3.96, 0.74], [3.9, -0.2], [1.1, -0.6]]], [-1, [[0.9, 1.5], [2.45, 1.4], [4.1, 0.82], [4.0, -0.2], [1.1, -0.6]]], [-4.3, [[1.1, 1.25], [2.4, 1.18], [4.0, 0.72], [3.9, -0.2], [1.1, -0.6]]],
  ];
  both((s) => {
    solid(skin([8.6, 7, 4.8, 3.3, 0, -1, -4.3].map((z) => one(at(DECK, z), z, s)), M.hull, { name: 'Shoulder' }));
    // Side intake beside the canopy: white frame, claws over a dark well.
    const f = place([1.36 * s, -0.16, 8.62], [0.12 * s, 0, 1], [1, 0, 0]);
    box(0.5, 0.62, 0.03, 0, 0, 0, M.black, { parent: f });
    bar([-0.27, 0.36, 0.03], [0.24, 0.27, 0.03], 0.07, 0.12, M.light, { parent: f }); bar([-0.27 * s - 0.01, 0.36, 0.03], [-0.2 * s, -0.33, 0.03], 0.06, 0.1, M.light, { parent: f }); bar([0.27 * s, 0.24, 0.03], [0.2 * s, -0.32, 0.03], 0.06, 0.1, M.light, { parent: f }); bar([-0.22, -0.32, 0.03], [0.22, -0.32, 0.03], 0.06, 0.1, M.light, { parent: f });
    for (let i = 0; i < 5; i++) { const y = 0.22 - i * 0.115; skin([[[-0.21, y + 0.04, 0.0], [0.21, y, 0.0], [0.21, y - 0.05, 0.0], [-0.21, y - 0.01, 0.0]], [[-0.16, y - 0.0, 0.2], [0.14, y - 0.035, 0.12], [0.14, y - 0.05, 0.12], [-0.16, y - 0.02, 0.2]]], M.light, { parent: f, chamfer: 0 }); }
    // Seam rail with its latches, against the front plate.
    for (const z of [7.6, 6.7, 5.4, 4.2]) { const [, , o] = at(DECK, z); box(0.06, 0.05, 0.2, (o[0] - 0.02) * s, o[1] + 0.02, z, M.dark, { turn: [0, -0.24 * s, 0] }); }
  });

  // MARK: Missile boxes: a slanted white cowl, four warheads under its lip.
  const RAKE = 0.45;
  both((s) => {
    const B = (z, k = 0, d = 0) => [[2.22 + d, 1.12 + k], [2.48 + d, 1.58 + k * 0.4 - d], [3.76 - d, 1.2 + k * 0.4 - d], [3.93 - d, 0.95 + k], [3.86 - d, 0.55 + k]].map(([x, y]) => [x * s, y, z - RAKE * (x - 2.3)]);
    const sill = (z, k = 0) => [[2.22, 0.95 + k], [3.8, 0.55 + k]].map(([x, y]) => [x * s, y, z - RAKE * (x - 2.3)]);
    solid(sheet([B(0.98), B(0.5, 0.01), B(-1.1, 0.06), B(-4.05, -0.12)], [B(0.98, 0, 0.1), B(0.5, 0.01, 0.12), B(-1.1, 0.06, 0.07), B(-4.05, -0.12, 0.07)], M.light, { name: 'MissileCowl' }));
    skin([[...B(0.6, 0, 0.06), ...sill(0.6).reverse()], [...B(-3.95, -0.12, 0.06), ...sill(-3.95, -0.1).reverse()]], M.dark, { chamfer: 0 });
    skin([[...B(0.84, 0, 0.09), ...sill(0.84, 0.02).reverse()], [...B(0.58, 0, 0.09), ...sill(0.58, 0.02).reverse()]], M.belly, { chamfer: 0 });
    for (let i = 0; i < 4; i++) {
      const x = (2.55 + i * 0.335) * s, y = 1.27 - i * 0.098, z0 = -RAKE * (0.25 + i * 0.335);
      lathe([[0.155, -0.02], [0.155, 0.03], [0.13, 0.04], [0.125, -0.01]], x, y, z0 + 0.85, M.steel, 'z', { segments: 18 }); cylinder(0.128, 0.03, x, y, z0 + 0.845, M.black, 'z', { segments: 18 });
      lathe([[0.095, 0], [0.09, 0.1], [0.055, 0.22], [0, 0.29]], x, y, z0 + 0.84, M.light, 'z', { segments: 14 });
    }
    // Loading ramp plate ahead, seams, handle, slots at the back.
    const lid = onTop(3.05 * s, -1.4); for (const x of [-0.95, -0.72]) box(0.04, 1.2, 0.025, x + 0.6, 0, 0.0, M.belly, { parent: lid }); box(0.24, 0.2, 0.05, 0.05, 0.22, 0, M.dark, { parent: lid }); decal(lid, 'caution', 0.6, -0.28, 0.75 * 1, M.decal);
    const back = place([3.05 * s, 0.98, -4.42], [-0.42 * s, 0.12, -1], [-s, 0.3, 0.42]); vent(back, 1.25, 0.26, 9);
    for (const x of [2.7, 2.95]) box(0.07, 0.05, 0.04, (x + 0.9) * s, 0.98, -4.6, M.navRed);
  });

  // MARK: Turret: skirt, ring, armoured gun house and its two repeaters.
  const RING = -2.85;
  solid(lathe([[2.28, 1.12], [2.24, 1.3], [2.02, 1.62], [1.94, 1.68], [1.6, 1.68], [1.55, 1.6], [1.36, 1.56], [0, 1.56]], 0, 0, RING, M.belly, 'y', { segments: 48, crease: 30, name: 'TurretRing' }));
  lathe([[1.48, 1.58], [1.44, 1.72], [1.12, 1.76], [1.05, 1.68]], 0, 0, RING, M.dark, 'y', { segments: 40, crease: 30 });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; if (Math.cos(a) > 0.55) continue; box(0.1, 0.05, 0.16, Math.sin(a) * 1.76, 1.685, RING + Math.cos(a) * 1.76, i % 5 ? M.dark : M.steel, { turn: [0, a, 0] }); }
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) { const a = Math.PI / 2 + 0.3 + i * 0.07; box(0.09, 0.16, 0.015, Math.sin(a) * 2.14 * s, 1.47, RING + Math.cos(a) * 2.14, M.red, { turn: [0, a * s, 0] }); }
  skin([[-1.05, 0.44, 2.02, 2.3], [-1.45, 0.56, 1.9, 2.5], [-3.0, 0.6, 1.88, 2.6], [-4.05, 0.56, 1.88, 2.2], [-4.2, 0.5, 1.9, 2.02]].map(([z, w, lo, hi]) => sym([[w * 0.72, hi], [w, hi - 0.14], [w, lo + 0.08], [w * 0.86, lo]], z)), M.belly, { name: 'GunHouse', chamfer: 0.025 });
  both((s) => {
    slab([[-1.0, 1.95], [-1.4, 2.42], [-3.05, 2.52], [-4.0, 2.2], [-4.12, 1.92], [-1.0, 1.86]], 0.6 * s, 0.67 * s, M.dark, { bevel: 0.02 }); slab([[-1.5, 2.0], [-1.7, 2.3], [-2.95, 2.4], [-3.7, 2.12], [-3.75, 1.98]], 0.67 * s, 0.695 * s, M.belly, { bevel: 0.01 });
    box(0.2, 0.42, 0.55, 0.78 * s, 2.24, -2.3, M.steel, { bevel: 0.04 }); cylinder(0.09, 0.5, 1.02 * s, 2.26, -2.3, M.dark, 'x', { segments: 12 }); box(0.12, 0.3, 0.9, 0.9 * s, 2.24, -2.35, M.dark, { bevel: 0.03 });
    gun(1.28 * s, 2.26, -3.15, 2.7, 1.05, root, M.olive, s); gun(1.12 * s, 2.12, -2.95, 2.2, 0.7, root, M.olive, -s);
    for (const z of [-1.6, -2.4, -3.2]) box(0.14, 0.05, 0.3, 0.3 * s, 2.5 + (z < -2 ? 0.07 : 0), z, M.dark); bar([0.42 * s, 2.44, -1.5], [0.42 * s, 2.6, -3.05], 0.05, 0.05, M.steel); bar([0.42 * s, 2.6, -3.05], [0.42 * s, 2.1, -4.15], 0.05, 0.05, M.steel);
  });
  { const g = place([0, 2.57, -2.2], [0, 1, 0.07], [0, 0, -1]); vent(g, 0.55, 0.4, 7); box(0.5, 0.36, 0.12, -0.75, 0, -0.03, M.dark, { parent: g, bevel: 0.03 }); box(0.28, 0.16, 0.03, -0.75, 0, 0.05, M.steel, { parent: g }); box(0.35, 0.5, 0.14, 0.75, 0, 0.0, M.dark, { parent: g, bevel: 0.03 }); }

  // MARK: Aft deck details and the two booms.
  { const g = onTop(0, -6.9); prism([[-0.95, 0.22], [-0.3, 0.52], [0.72, 0.4], [0.95, 0.2], [0.95, -0.2], [0.72, -0.4], [-0.3, -0.52], [-0.95, -0.22]], 0, 0.03, M.belly, { parent: g, bevel: 0.01 }); const n = place([0, 0, 0.032], [0, 0, 1], [0, 1, 0], g); decal(n, 'num', 0.42, 0.4, 0, M.decal, 0.006); }
  both((s) => { slab([[-4.8, 1.3], [-5.1, 1.62], [-5.45, 1.3]], 0.98 * s, 1.03 * s, M.dark, { bevel: 0.01 }); box(0.05, 0.03, 0.8, 1.1 * s, 1.13, -5.9, M.black, { turn: [0.12, 0.2 * s, 0] }); });
  const BOOM = [
    [-3.35, [[2.22, 1.12], [2.42, 1.42], [3.2, 1.3], [3.2, 0.7], [2.3, 0.6]]], [-4.2, [[2.0, 1.1], [2.28, 1.41], [3.86, 1.0], [3.84, 0.5], [2.1, 0.5]]], [-5, [[1.74, 1.05], [2.02, 1.37], [3.72, 0.95], [3.68, 0.45], [1.8, 0.4]]],
    [-7.4, [[1.14, 0.72], [1.48, 1.06], [2.95, 0.84], [2.9, 0.38], [1.25, 0.25]]], [-8.6, [[1.0, 0.52], [1.22, 0.9], [2.66, 0.7], [2.62, 0.34], [1.1, 0.1]]], [-10, [[0.94, 0.34], [1.07, 0.7], [2.4, 0.5], [2.36, 0.22], [1.0, 0.0]]],
    [-12.6, [[0.94, 0.03], [1.0, 0.28], [1.94, 0.14], [1.92, 0.02], [0.97, -0.05]]], [-13.05, [[0.94, 0.0], [0.98, 0.14], [1.2, 0.12], [1.2, 0.03], [0.96, -0.03]]],
  ];
  both((s) => {
    solid(skin(BOOM.map(([z, p]) => one(p, z, s)), M.grey, { name: 'Boom', chamfer: 0.05 }));
    // White cheek with its five slots, at the root.
    const T = (x, z) => { const [, b, c] = at(BOOM, z); return b[1] + ((c[1] - b[1]) * (x - b[0])) / (c[0] - b[0]); };
    plate([[-3.32, 2.46], [-4.05, 3.48], [-4.6, 3.34], [-5.08, 2.03], [-5.0, 2.04]], (x, z) => T(x, z) + 0.005, 0.05, M.light, s, { cell: 0.5, round: 0 });
    for (let i = 0; i < 5; i++) { const z = -3.8 - i * 0.16; bar([(2.4 - 0.0) * s, T(2.4, z + 0.15) + 0.035, z + 0.12], [2.82 * s, T(2.82, z - 0.1) + 0.035, z - 0.15], 0.07, 0.02, M.black); }
    // Hatch frames and joints on the back.
    const h = onTop(1.72 * s, -10.35); box(0.8, 0.6, 0.012, 0, 0, 0, M.dark, { parent: h }); for (const [x, y, w, d] of [[0, 0.27, 0.74, 0.03], [0, -0.27, 0.74, 0.03], [-0.36, 0, 0.03, 0.56]]) box(w, d, 0.02, x, y, 0.004, M.steel, { parent: h }); box(0.32, 0.22, 0.02, 0.72, 0.05 * s, 0, M.dark, { parent: h });
    bar([1.62 * s, 1.05, -7.75], [2.62 * s, 0.78, -8.65], 0.03, 0.02, M.black); const p = onTop(2.05 * s, -6.05); box(0.42, 0.28, 0.015, 0, 0, 0, M.dark, { parent: p }); box(0.05, 0.05, 0.02, 0, 0, 0.005, M.red, { parent: p });
    const v = onTop(3.52 * s, -4.65); box(1.0, 0.17, 0.03, 0, 0, 0, M.black, { parent: v });
    // Under the booms: lifting body between them and the ring wing.
    plate([[-9.7, 2.5], [-11.0, 2.88], [-12.4, 2.85], [-11.95, 2.4], [-11.9, 1.7], [-9.8, 2.0]], (x) => 0.7 - 0.2 * x, 0.14, M.hull, s);
  });

  // MARK: Ridge along the wing root, from the shoulder to the engines.
  const RIDGE = [
    [3.35, [[3.08, 0.36], [3.12, 0.46], [3.24, 0.46], [3.32, 0.4], [3.3, -0.1], [3.0, -0.1]]], [2.0, [[3.36, 0.5], [3.46, 0.66], [3.72, 0.68], [3.92, 0.55], [3.9, -0.1], [3.2, -0.1]]], [0.5, [[3.76, 0.68], [3.9, 0.84], [4.5, 0.86], [4.7, 0.66], [4.7, -0.1], [3.6, -0.1]]],
    [-1, [[4.06, 0.78], [4.18, 0.98], [4.86, 0.96], [5.0, 0.7], [5.0, -0.1], [3.9, -0.1]]], [-3.5, [[4.02, 0.72], [4.14, 0.95], [4.86, 0.92], [5.0, 0.66], [5.0, -0.1], [3.9, -0.1]]], [-5, [[4.0, 0.62], [4.12, 0.78], [4.84, 0.74], [4.96, 0.58], [4.95, -0.1], [3.9, -0.1]]],
  ];
  both((s) => solid(skin(RIDGE.map(([z, p]) => one(p, z, s)), M.hull, { name: 'Ridge' })));

  // MARK: Intake wing: roof, cheek, floor, radiators, and the four blades ahead.
  const edgeZ = curve([[3.15, 3.35], [7.1, 0.38], [8.2, 0.16]]), edgeY = (x) => 0.45 - 0.176 * (x - 3.2);
  const roofY = (x, z) => edgeY(x) + 0.32 * clamp((edgeZ(x) - z) / 2.4) * clamp((8.6 - x) / 1.6);
  both((s) => {
    solid(shell([[3.35, 3.18], [0.38, 7.1], [0.16, 8.1], [0.02, 8.22], [-1.36, 8.18], [-2.42, 6.95], [-1.2, 5.2], [-1.2, 4.2], [0.5, 3.6]].map(([z, x]) => [x * s, z]), (x, z) => roofY(Math.abs(x), z), (x, z) => edgeY(Math.abs(x)) - 0.2, M.hull, { name: 'IntakeRoof', cell: 0.8, round: 0.05, crease: 25 }));
    // Outer cheek with its triangular grille.
    solid(skin([one([[7.1, -0.3], [8.12, -0.47], [8.02, -0.68], [7.3, -1.2], [7.1, -1.2]], 0.3, s), one([[7.1, -0.2], [8.16, -0.42], [8.05, -0.68], [7.3, -1.24], [7.1, -1.24]], -0.4, s), one([[6.9, -0.1], [7.9, -0.4], [7.8, -0.65], [7.1, -1.2], [6.9, -1.2]], -1.3, s)], M.light, { name: 'IntakeCheek' }));
    prism([[7.24, -0.42], [7.98, -0.62], [7.24, -1.06]].map(([x, y]) => [x * s, y]), 0.29, 0.315, M.dark, { bevel: 0.005 }); for (let i = 0; i < 11; i++) { const x = 7.28 + i * 0.058; box(0.022, Math.max(0.04, 0.56 * (1 - i / 11.5)), 0.03, x * s, -0.74 + i * 0.012, 0.315, M.steel); }
    // Body behind the blades and its floor.
    solid(skin([one([[4.0, 0.12], [4.3, 0.06], [4.4, -0.95], [4.0, -0.9]], 1.6, s), one([[4.0, 0.12], [7.1, -0.4], [7.2, -1.2], [4.0, -0.95]], -0.25, s), one([[4.0, 0.2], [7.0, -0.35], [7.05, -1.2], [4.0, -1.0]], -1.25, s)], M.belly, { name: 'IntakeBody' }));
    solid(plate([[2.35, 4.6], [0.35, 7.25], [-1.25, 7.15], [-1.25, 4.4]], (x) => -0.62 - 0.08 * x, 0.1, M.belly, s));
    const face = place([5.75 * s, -0.42, 0.62], [0.56 * s, 0, 1], [1, 0, 0.0]); // the raked radiator wall
    box(3.0, 0.84, 0.06, 0, -0.1, -0.06, M.black, { parent: face, turn: [0, 0, -0.13 * s] });
    for (const [x, y] of [[-0.72, 0.29], [-0.72, 0.02], [0.68, 0.1], [0.68, -0.17]]) {
      const b = group('', x * s, y, 0.05, face); b.rotation.z = -0.13 * s;
      box(1.12, 0.17, 0.07, 0, 0, -0.02, M.steel, { parent: b, bevel: 0.02 }); for (let i = 0; i < 11; i++) cylinder(0.042, 0.12, -0.45 + i * 0.09, 0, 0.03, M.radiator, 'y', { parent: b, segments: 8 });
    }
    const blades = group(`Louver_${side(s)}`, 6.95 * s, -0.6, 0.7);
    const set = [];
    for (let i = 0; i < 4; i++) {
      const y0 = 0.12 - i * 0.27, Y = (x) => y0 - 0.13 * (x - 4.1);
      set.push(plate([[3.1 - i * 0.03, 4.16], [3.02 - i * 0.03, 4.36], [2.05, 6.9], [1.65, 7.06], [0.72, 7.06], [2.55, 4.16]], Y, 0.07, M.belly, s, { round: 0.025, cell: 3 }));
      set.push(box(0.95, 0.035, 0.12, 6.05 * s, Y(6.05) + 0.045, 2.1, M.steel, { turn: [0, 0.36 * s, -0.13 * s] }), box(0.03, 0.12, 0.5, 6.9 * s, Y(6.9), 1.3, M.dark));
    }
    hang(blades, set);
  });

  // MARK: Outer wing, its folding tip and the two cannons under it.
  const wingY = (x) => -0.8 - 0.215 * (x - 8.3);
  const DIHEDRAL = Math.atan(0.215);
  both((s) => {
    solid(plate([[0.18, 8.42], [-3.62, 12.46], [-4.5, 12.0], [-5.5, 11.98], [-5.82, 11.75], [-5.95, 11.1], [-2.45, 7.15], [-1.95, 7.72], [-1.32, 8.42]], (x) => wingY(x), (x, z) => 0.13 + 0.17 * clamp((12.4 - x) / 5), M.hull, s, { name: 'Wing', cell: 1.2 }));
    skin([one([[7.6, -0.55], [8.6, -0.78], [8.6, -0.98], [7.6, -0.95]], -0.1, s), one([[7.2, -0.45], [8.6, -0.78], [8.6, -0.98], [7.2, -0.85]], -1.3, s), one([[6.8, -0.3], [7.5, -0.55], [7.5, -0.75], [6.8, -0.7]], -2.3, s)], M.dark, { chamfer: 0 }); // joint
    const tip = group(`Tip_${side(s)}`, 11.6 * s, wingY(11.6), -5.45);
    tip.rotation.z = -DIHEDRAL * s;
    hang(tip, solid(plate([[-4.98, 11.98], [-6.92, 13.6], [-7.2, 13.6], [-7.56, 13.08], [-6.62, 11.32], [-5.6, 11.32], [-5.3, 11.6]], (x) => wingY(x) - 0.02, 0.1, M.hull, s, { name: 'TipFin', round: 0.03 })));
    box(0.12, 0.06, 0.2, 12.34 * s, wingY(12.34), -3.72, s > 0 ? M.navRed : M.navGreen, { turn: [0, 0.9 * s, 0] });
    for (const [x, z, l, k] of [[8.48, -3.25, 3.75, 1.25], [9.68, -3.1, 2.95, 1]]) {
      const y = wingY(x) - 0.62 * k;
      box(0.2, 0.18, 0.7, x * s, wingY(x) - 0.2, -2.2, M.light, { bevel: 0.03 }); cylinder(0.17 * k, 0.2, x * s, wingY(x) - 0.33, -2.2, M.dark, 'y', { segments: 14 });
      gun(x * s, y, z, l, k, root, M.dark, -s); slab([[-1.7, y + 0.32 * k], [-1.75, y - 0.1 * k], [-2.2, y - 0.3 * k], [-2.75, y - 0.1 * k], [-2.6, y + 0.3 * k]], (x - 0.24 * k) * s, (x - 0.17 * k) * s, M.dark, { bevel: 0.02 }); slab([[-1.9, y + 0.2 * k], [-2.0, y - 0.32 * k], [-2.5, y - 0.32 * k], [-2.55, y + 0.2 * k]], (x + 0.17 * k) * s, (x + 0.23 * k) * s, M.steel, { bevel: 0.02 });
    }
  });

  // MARK: Ring wing: the swept plate that comes back to the booms.
  const ringY = (x) => 0.82 - 0.213 * x;
  both((s) => {
    const thin = (x) => 0.12 + 0.012 * (11 - x);
    solid(plate([[-3.0, 6.6], [-6.12, 10.86], [-6.6, 10.86], [-9.05, 8.86], [-7.75, 8.86], [-7.55, 8.8], [-7.55, 6.6]], ringY, thin, M.hull, s, { name: 'RingWing', cell: 1.6 }));
    solid(plate([[-7.6, 8.84], [-7.95, 8.72], [-10.72, 6.28], [-10.78, 6.05], [-12.1, 6.05], [-12.1, 6.36], [-9.02, 8.86]], ringY, thin, M.hull, s, { cell: 1.6 }));
    solid(plate([[-10.78, 6.07], [-10.96, 2.85], [-12.66, 2.85], [-12.36, 5.65], [-12.1, 6.07]], ringY, thin, M.hull, s, { cell: 1.6 }));
    box(0.95, 0.05, 1.5, 7.95 * s, ringY(7.95) + 0.09, -6.75, M.light, { turn: [0, 0, -0.21 * s], bevel: 0.015 });
    // Dark well where the plate meets the engine body.
    plate([[-4.3, 7.0], [-4.35, 8.2], [-5.8, 8.15], [-6.0, 7.0]], (x) => ringY(x) + 0.09, 0.04, M.dark, s, { round: 0 });
  });

  // MARK: Engine bodies: the white and dark fairings, the upper fin, two pairs of nozzles a side.
  both((s) => {
    solid(skin([[-1.1, [[4.6, 0.3], [6.2, 0.14], [7.05, -0.28], [7.0, -0.95], [4.6, -1.15]]], [-3.6, [[4.6, 0.32], [5.95, 0.16], [6.98, -0.34], [6.6, -0.98], [4.6, -1.2]]], [-6, [[4.6, 0.3], [5.92, 0.12], [6.95, -0.36], [6.15, -1.0], [4.6, -1.15]]], [-8.1, [[4.6, 0.2], [5.88, 0.02], [6.72, -0.36], [6.0, -0.88], [4.6, -0.95]]]].map(([z, p]) => one(p, z, s)), M.grey, { name: 'EngineBody', chamfer: 0.05 }));
    solid(skin([[-1.25, [[5.2, -0.8], [7.0, -0.7], [6.98, -1.0], [5.2, -1.24]]], [-3.9, [[5.2, -0.8], [6.95, -0.6], [6.7, -1.04], [5.2, -1.27]]], [-5.6, [[5.2, -0.8], [6.6, -0.72], [6.2, -1.06], [5.2, -1.22]]], [-7.7, [[5.2, -0.8], [6.35, -0.7], [6.05, -0.95], [5.2, -1.05]]]].map(([z, p]) => one(p, z, s)), M.light, { chamfer: 0.04 }));
    const gr = place([6.25 * s, -0.42, -8.11], [0, 0, -1], [-s, 0.12, 0]); vent(gr, 0.85, 0.34, 9);
    solid(plate([[-1.35, 4.86], [-4.1, 8.27], [-4.72, 7.9], [-5.86, 7.82], [-6.18, 7.3], [-6.0, 7.0], [-4.45, 4.86]], (x) => 0.86 + 0.155 * (x - 5), (x) => 0.09 + 0.03 * clamp((8.2 - x) / 3), M.hull, s, { name: 'UpperFin', round: 0.03 }));
    plate([[-1.6, 4.9], [-4.1, 8.15], [-4.7, 7.82], [-5.78, 7.74], [-6.08, 7.28], [-5.92, 7.04], [-4.45, 4.9]], (x) => 0.86 + 0.155 * (x - 5) - 0.012, (x) => 0.09 + 0.03 * clamp((8.2 - x) / 3), M.grey, s, { round: 0.03 }); // dark underside
    // Low strake under the body.
    slab([[-1.4, -1.0], [-2.7, -1.0], [-3.1, -1.75], [-2.95, -1.8]], 6.02 * s, 6.08 * s, M.light, { bevel: 0.015 });
  });
  /** Pair of rectangular nozzles in a white frame; the body runs forward `l` metres. */
  const engine = (x, y, z, w, h, l, roll, flank = M.light, mid = M.grey) => {
    const g = group('', x, y, z); g.rotation.z = roll;
    const P = { parent: g };
    for (const e of [1, -1]) skin([[0.0, 0], [l - 1.2, 0], [l, 0.22]].map(([d, c]) => [[e * w * 0.22, h / 2 - c], [e * (w / 2 - 0.1), h / 2 - c], [e * w / 2, h / 2 - 0.12 - c], [e * w / 2, -h / 2 + 0.1], [e * (w / 2 - 0.1), -h / 2], [e * w * 0.22, -h / 2]].map(([u, v]) => [u, v, d + 0.06])), flank, P);
    box(w * 0.46, h * 0.84, l - 0.2, 0, 0, l / 2, mid, { ...P, bevel: 0.05 });
    // Frame, recessed plate, nozzles.
    const rim = (a, b, d) => [[a, b - 0.1], [a - 0.08, b], [-a + 0.08, b], [-a, b - 0.1], [-a, -b + 0.1], [-a + 0.08, -b], [a - 0.08, -b], [a, -b + 0.1]].map(([u, v]) => [u, v, d]);
    plainSkin([rim(w / 2 + 0.03, h / 2 + 0.03, 0.12), rim(w / 2 + 0.03, h / 2 + 0.03, -0.1), rim(w / 2 - 0.02, h / 2 - 0.02, -0.13), rim(w / 2 - 0.1, h / 2 - 0.09, -0.12), rim(w / 2 - 0.13, h / 2 - 0.12, 0.05)], M.light, { ...P, crease: 25, caps: [false, false] });
    box(w - 0.2, h - 0.18, 0.05, 0, 0, 0.03, M.dark, P); box(0.09, h - 0.2, 0.14, 0, 0, -0.04, M.steel, P);
    for (const e of [1, -1]) {
      const c = e * w * 0.235, a = w * 0.19, b = h * 0.33;
      const r = (k, d) => rim(a * k, b * k, d).map(([u, v, q]) => [u + c, v, q]);
      plainSkin([r(1, 0.0), r(1, -0.07), r(0.9, -0.1), r(0.8, -0.04), r(0.74, 0.0)], M.steel, { ...P, crease: 25, caps: [false, false] });
      box(a * 1.5, b * 1.5, 0.02, c, 0, -0.012, M.black, P); box(a * 1.12, b * 1.12, 0.03, c, 0, -0.02, M.glow, P); for (let i = 0; i < 4; i++) box(a * 1.16, 0.014, 0.03, c, b * (-0.42 + i * 0.28), -0.035, M.steel, P);
      for (const v of [1, -1]) { box(a * 0.5, 0.05, 0.06, c, v * b * 0.98, -0.1, M.light, P); bolt(g, e * (w / 2 - 0.04), v * (h / 2 - 0.05), 0.03); }
      box(0.05, h * 0.5, 0.06, e * (w / 2 - 0.05), 0, -0.14, M.steel, P);
    }
    return g;
  };
  both((s) => {
    const a = engine(4.75 * s, 0.4, -9.2, 1.9, 0.82, 4.4, -0.15 * s), b = engine(4.56 * s, -0.68, -8.9, 1.86, 0.88, 4.2, -0.15 * s);
    for (const g of [a, b]) for (let i = 0; i < 8; i++) box(0.012, 0.17, 0.05, 0.955 * s, 0.02, 1.0 + i * 0.1, M.black, { parent: g, turn: [0.45, 0, 0] });
    for (const g of [a, b]) for (let i = 0; i < 5; i++) box(0.012, 0.1, 0.06, 0.955 * s, 0.22 - i * 0.1, 0.12, M.black, { parent: g, turn: [0.6, 0, 0] });
    for (const x of [-0.8, 0.0, 0.8]) box(0.12, 0.35, 0.3, (4.65 + x) * s, -0.15 - x * 0.15, -8.75, M.steel, { turn: [0, 0, -0.15 * s] });
    box(1.4, 0.22, 0.6, 4.65 * s, -0.15, -8.6, M.dark, { turn: [0, 0, -0.15 * s] }); for (let i = 0; i < 3; i++) box(1.2, 0.03, 0.05, 4.65 * s, -0.09 - i * 0.07, -8.92, M.steel, { turn: [0, 0, -0.15 * s] });
    // Vertical fins: one up, one canted down.
    const fin = (p, x0, x1, t) => { const X = (y) => x0 + ((x1 - x0) * (y - p[0][1])) / (Math.min(...p.map((q) => q[1])) === p[0][1] ? Math.max(...p.map((q) => q[1])) - p[0][1] : Math.min(...p.map((q) => q[1])) - p[0][1]); const top = [p, p].map((q, e) => q.map(([z, y]) => [(X(y) + (e ? t / 2 : -t / 2)) * s, y, z])); const C = [0, 1, 2].map((i) => (top[0].reduce((a2, q) => a2 + q[i], 0) + top[1].reduce((a2, q) => a2 + q[i], 0)) / 2 / p.length); const tr = (ring, o) => ring.map((q) => [q[0] + (e0 * o), C[1] + (q[1] - C[1]) * 0.93, C[2] + (q[2] - C[2]) * 0.95]); const e0 = s; return solid(plainSkin([tr(top[0], -t / 2), top[0], top[1], tr(top[1], t / 2)], M.hull, { crease: 20 })); };
    fin([[-7.75, 0.62], [-7.85, 0.95], [-8.85, 1.72], [-9.05, 1.72], [-10.25, 1.18], [-10.32, 0.95], [-10.1, 0.62]], 4.88, 5.06, 0.07);
    fin([[-7.75, -1.05], [-7.85, -1.75], [-9.85, -3.45], [-10.05, -3.45], [-10.5, -3.05], [-10.5, -2.85], [-9.6, -1.05]], 4.5, 4.02, 0.08);
    slab([[-6.2, 0.78], [-7.3, 0.98], [-9.35, 0.9], [-9.35, 0.74]], 4.7 * s, 5.02 * s, M.grey, { bevel: 0.04 });
  });
  for (const y of [0.53, -0.41]) { const g = engine(0, y, -8.18, 1.92, 0.6, 1.5, 0, M.light, M.dark); for (const x of [-0.7, 0.7]) box(0.12, 0.05, 0.1, x, y > 0 ? 0.29 : -0.29, -0.1, M.steel, { parent: g }); }
  box(1.8, 0.4, 0.5, 0, 0.06, -7.95, M.dark); for (const x of [-0.86, 0.86]) box(0.12, 0.3, 0.16, x, 0.06, -8.24, M.light, { bevel: 0.02 }); for (let i = 0; i < 5; i++) box(1.56, 0.022, 0.06, 0, 0.15 - i * 0.045, -8.24, M.steel);

  // MARK: Lower hull: outer pods with the main gear, inner pods with the heat sinks, belly.
  const POD = [
    [7.85, [[1.2, -0.25], [1.9, -0.35], [3.38, -1.32], [3.5, -1.5], [3.36, -1.76], [1.2, -1.84]]], [6.3, [[1.2, -0.1], [2.1, -0.2], [3.74, -1.25], [3.9, -1.48], [3.72, -1.78], [1.2, -1.95]]], [4, [[1.2, 0], [2.8, -0.05], [4.28, -1.16], [4.48, -1.44], [4.28, -1.8], [1.2, -2.0]]],
    [1, [[1.2, 0], [3.4, 0.1], [4.98, -1.06], [5.2, -1.42], [4.96, -1.94], [1.2, -2.02]]], [-0.5, [[1.2, 0], [3.6, 0.1], [5.15, -1.06], [5.36, -1.4], [5.1, -1.98], [1.2, -2.02]]], [-4, [[1.2, 0], [3.6, 0.1], [5.12, -1.06], [5.3, -1.4], [5.06, -1.98], [1.2, -2.0]]], [-6, [[1.2, 0], [3.3, 0], [4.9, -1.05], [5.0, -1.35], [4.8, -1.8], [1.2, -1.8]]],
  ];
  const INNER = [
    [3.2, [[1.7, -1.7], [3.2, -1.7], [3.2, -1.92], [3.0, -1.98], [1.9, -1.98]]], [1.0, [[1.35, -1.7], [3.35, -1.7], [3.35, -2.0], [3.05, -2.32], [1.7, -2.32]]], [-3.0, [[1.35, -1.7], [3.35, -1.7], [3.35, -2.0], [3.05, -2.4], [1.7, -2.4]]], [-4.6, [[1.35, 0.3], [3.4, 0.4], [3.36, -1.3], [2.85, -2.3], [1.65, -2.3]]],
    [-7.2, [[1.3, 0.2], [3.0, 0.3], [2.95, -0.9], [2.6, -1.62], [1.5, -1.62]]], [-9.7, [[1.35, 0.1], [2.42, 0.15], [2.4, -0.12], [2.2, -0.3], [1.5, -0.3]]], [-9.95, [[1.5, 0.1], [2.35, 0.15], [2.3, 0.0], [2.15, -0.1], [1.6, -0.1]]],
  ];
  both((s) => {
    solid(skin(POD.map(([z, p]) => one(p, z, s)), M.belly, { name: 'OuterPod', chamfer: 0.05 })); solid(skin(INNER.map(([z, p]) => one(p, z, s)), M.belly, { name: 'InnerPod', chamfer: 0.05 }));
    // Nose of the pod: machinery seen between the plates.
    cylinder(0.3, 0.3, 2.05 * s, -0.85, 7.95, M.dark, 'z', { segments: 18 }); cylinder(0.2, 0.12, 2.05 * s, -0.85, 8.14, M.steel, 'z', { segments: 16 }); box(0.55, 0.3, 0.35, 2.0 * s, -1.45, 7.98, M.dark, { bevel: 0.05 }); box(0.4, 0.2, 0.3, 2.75 * s, -1.25, 7.95, M.dark, { bevel: 0.04, turn: [0, 0, -0.5 * s] });
    for (const y of [-0.55, -0.68, -1.2]) cylinder(0.035, 0.8, 1.75 * s, y, 7.9, M.steel, 'x', { segments: 8 });
    // White lips of the heat-sink tunnel, its fins, then the ribbed white radiator.
    skin([one([[1.55, -1.95], [3.32, -1.95], [3.3, -2.12], [1.65, -2.12]], 3.25, s), one([[1.6, -1.95], [3.25, -1.95], [3.2, -2.34], [1.75, -2.34]], 2.75, s), one([[1.7, -1.95], [3.1, -1.95], [3.05, -2.2], [1.85, -2.2]], 2.6, s)], M.light, { chamfer: 0.02 });
    for (let i = 0; i < 5; i++) box(0.05, 0.12, 1.9, (2.0 + i * 0.2) * s, -2.2, 1.75, i % 2 ? M.dark : M.steel, { bevel: 0.01 }); for (let i = 0; i < 4; i++) box(1.2, 0.08, 0.1, 2.4 * s, -2.16, 2.4 - i * 0.4, M.dark); for (const e of [1.72, 3.08]) bar([e * s, -2.2, 2.75], [e * s, -2.38, 0.85], 0.08, 0.1, M.light);
    skin([one([[1.75, -2.3], [3.0, -2.3], [2.85, -2.42], [1.9, -2.42]], 0.6, s), one([[1.75, -2.3], [3.0, -2.3], [2.85, -2.66], [1.9, -2.66]], 0.1, s), one([[1.75, -2.3], [3.0, -2.3], [2.85, -2.66], [1.9, -2.66]], -2.3, s), one([[1.75, -2.3], [3.0, -2.3], [2.85, -2.45], [1.9, -2.45]], -2.7, s)], M.light, { chamfer: 0.03 });
    for (let i = 0; i < 6; i++) box(1.0, 0.03, 0.12, 2.38 * s, -2.67, -0.75 - i * 0.26, M.black);
    // Grille and lamp behind.
    const gr = onBelly(2.3 * s, -5.55); vent(gr, 1.05, 0.95, 10, M.black, M.steel); const rear = place([2.05 * s, -0.12, -8.6], [0, -0.45, -1], [-s, 0, 0]); vent(rear, 0.9, 0.16, 4);
    const duct = onBelly(4.05 * s, -5.3); box(0.75, 0.6, 0.03, 0, 0, 0, M.dark, { parent: duct, bevel: 0.01 }); for (const x of [-0.14, 0.14]) box(0.07, 0.5, 0.05, x, 0, 0.01, M.steel, { parent: duct });
    // Gun channel ahead: rails, slot, and the nose cannon hung in it.
    box(0.5, 0.05, 3.9, 2.55 * s, -1.83, 5.5, M.black); for (const e of [-0.29, 0.29]) box(0.07, 0.12, 3.9, (2.55 + e) * s, -1.85, 5.5, M.steel, { bevel: 0.02 }); for (let i = 0; i < 10; i++) box(0.42, 0.05, 0.05, 2.55 * s, -1.87, 7.1 - i * 0.11, M.dark);
    box(0.22, 0.35, 0.6, 2.55 * s, -2.0, 7.6, M.dark, { bevel: 0.04 }); cylinder(0.12, 0.3, 2.55 * s, -2.2, 7.7, M.steel, 'x', { segments: 12 }); gun(2.55 * s, -2.36, 7.2, 2.45, 1.1, root, M.olive, s);
    // Doors and louvres on the outer pod.
    const hatch = onBelly(3.1 * s, 6.05); box(0.52, 0.4, 0.015, 0, 0, 0, M.dark, { parent: hatch }); box(0.28, 0.12, 0.05, 0, 0, 0.01, M.steel, { parent: hatch }); const lv = onBelly(3.85 * s, 3.08); vent(lv, 0.5, 0.34, 7); const h2 = onBelly(4.1 * s, 1.55); box(0.8, 0.4, 0.015, 0, 0, 0, M.dark, { parent: h2 }); box(0.6, 0.13, 0.05, 0, 0, 0.01, M.light, { parent: h2 });
    bar([4.4 * s, -1.24, 3.4], [5.12 * s, -1.2, -0.3], 0.03, 0.03, M.black); bar([3.55 * s, -1.4, 7.6], [4.4 * s, -1.35, 4.2], 0.05, 0.04, M.dark);
    slab([[1.4, -1.9], [-3.4, -1.95], [-3.7, -2.15], [1.0, -2.12]], 1.4 * s, 1.46 * s, M.light, { bevel: 0.015 });
  });
  const belly = [[7.3, 0.8, -1.95, -1.98], [6.95, 1.35, -1.9, -2.12], [2.4, 1.6, -1.85, -2.14], [-3.0, 1.45, -1.85, -2.12], [-4.8, 1.25, -1.4, -2.0], [-5.2, 1.2, -1.2, -1.8], [-8.0, 0.9, -0.6, -0.85]];
  solid(skin(belly.map(([z, w, a, b]) => sym([[w * 1.05, a], [w, b]], z)), M.belly, { name: 'Belly' }));
  // Central fairing aft of the gear doors, keels, rear white plate.
  skin([[2.0, 0.56, -2.16], [1.75, 0.6, -2.38], [-2.6, 0.6, -2.38], [-3.0, 0.5, -2.14]].map(([z, w, y]) => sym([[w * 1.12, -2.08], [w, y]], z)), M.light, { chamfer: 0.05 }); for (const x of [-0.42, 0.42]) for (let i = 0; i < 9; i++) cylinder(0.02, 0.012, x, -2.385, 0.6 - i * 0.12, M.lamp, 'y', { segments: 6 });
  both((s) => { slab([[1.4, -2.05], [0.9, -2.42], [-1.9, -2.5], [-3.2, -2.05]], 0.76 * s, 0.82 * s, M.dark, { bevel: 0.015 }); cylinder(0.09, 1.2, 0.76 * s, -2.2, 0.9, M.steel, 'z', { segments: 10 }); });
  { const g = onBelly(0, -5.4); box(0.9, 1.0, 0.02, 0, 0, 0, M.light, { parent: g, bevel: 0.008 }); const t = onBelly(0, -6.9); prism([[-0.75, 0.3], [-0.45, 0.42], [0.75, 0.24], [0.75, -0.24], [-0.45, -0.42], [-0.75, -0.3]], 0, 0.03, M.dark, { parent: t, bevel: 0.01 }); const c = onBelly(0, -3.6); box(0.75, 0.3, 0.1, 0, 0, 0.02, M.dark, { parent: c, bevel: 0.03 }); cylinder(0.05, 0.05, -0.8, 0, 0.02, M.lamp, 'z', { parent: c, segments: 10 }); }

  // MARK: Under the nose: scanner drum, round housings, ducts.
  box(1.2, 0.24, 5.0, 0, -1.95, 9.6, M.dark, { bevel: 0.05 }); cylinder(0.27, 1.15, 0, -2.05, 11.7, M.steel, 'x', { segments: 24 }); for (const x of [-0.42, 0, 0.42]) cylinder(0.285, 0.07, x, -2.05, 11.7, M.dark, 'x', { segments: 24 }); both((s) => { box(0.09, 0.3, 0.9, 0.62 * s, -1.98, 11.75, M.light, { bevel: 0.03 }); bar([0.5 * s, -1.96, 12.4], [0.12 * s, -1.96, 12.1], 0.05, 0.05, M.light); bar([0.12 * s, -1.96, 12.4], [0.5 * s, -1.96, 12.05], 0.05, 0.05, M.steel); });
  both((s) => {
    lathe([[0.36, -0.1], [0.36, 0.1], [0.31, 0.16], [0.2, 0.17], [0.17, 0.12], [0, 0.12]], 0.72 * s, -2.12, 10.15, M.belly, 'x', { segments: 26 }).rotation.z = -Math.PI / 2 * s; box(0.22, 0.42, 0.7, 0.55 * s, -2.02, 10.1, M.dark, { bevel: 0.05 });
    box(0.12, 0.16, 3.6, 0.56 * s, -2.1, 9.0, M.belly, { bevel: 0.03 }); box(0.1, 0.12, 2.2, 0.74 * s, -1.98, 8.5, M.dark, { bevel: 0.03 }); for (let i = 0; i < 7; i++) box(0.05, 0.22, 0.05, 0.64 * s, -1.96, 9.3 - i * 0.16, M.steel, { turn: [0.5, 0, 0] });
    bar([0.68 * s, -1.9, 9.4], [0.72 * s, -2.25, 8.6], 0.07, 0.07, M.light); bar([0.72 * s, -2.25, 8.6], [0.8 * s, -1.95, 7.8], 0.07, 0.07, M.light); box(0.16, 0.2, 0.55, 0.82 * s, -2.02, 7.6, M.light, { bevel: 0.04 }); box(0.3, 0.05, 0.45, 1.12 * s, -1.96, 7.45, M.dark, { turn: [0, 0.5 * s, 0] });
  });
  box(0.7, 0.16, 1.6, 0, -2.16, 8.95, M.belly, { bevel: 0.05 }); box(0.62, 0.2, 0.9, 0, -2.12, 7.55, M.dark, { bevel: 0.05 }); box(0.7, 0.16, 0.8, 0.0, -2.13, 10.85, M.light, { bevel: 0.05 }); for (let i = 0; i < 5; i++) box(0.05, 0.03, 0.36, -0.24 + i * 0.12, -2.22, 11.05, M.black);
  cylinder(0.12, 1.5, -0.32, -2.28, 10.55, M.steel, 'z', { segments: 16 }); lathe([[0.11, 0], [0.09, 0.07], [0, 0.1]], -0.32, -2.28, 11.3, M.black, 'z', { segments: 14 }); lathe([[0.1, -0.3], [0.11, 0], [0.07, 0.25], [0, 0.32]], 0.16, -2.24, 10.6, M.dark, 'z', { segments: 14 });

  // MARK: Front plates, on a pair of opposite pivots that carry them outward for landing.
  const SLIDE = 1.4;
  both((s) => {
    const arm = group(`FenderArm_${side(s)}`, 4.6 * s, -0.5, 6.8), F = group(`Fender_${side(s)}`, -SLIDE / 2 * s, 0, -SLIDE * Math.cos(Math.PI / 6), arm);
    const rows = [
      [[1.77, -1.74, 12.95], [2.36, -1.7, 12.52], [2.75, -1.68, 12.2], [3.12, -1.64, 11.92]],
      [[1.79, -1.14, 11.3], [2.36, -1.3, 11.3], [2.82, -1.5, 11.1], [3.3, -1.55, 10.85]],
      [[1.8, -0.72, 10.2], [2.36, -0.97, 10.2], [2.78, -1.3, 10.12], [3.58, -1.46, 9.6]],
      [[1.84, -0.02, 8.4], [2.3, -0.14, 8.4], [2.76, -0.46, 8.1], [3.86, -1.28, 8.35]],
      [[2.3, 0.12, 6.6], [2.66, 0.04, 6.6], [3.3, -0.36, 6.4], [4.32, -1.12, 6.4]],
      [[2.72, 0.16, 4.75], [3.05, 0.1, 4.75], [3.72, -0.24, 4.7], [5.12, -1.02, 4.66]],
      [[2.96, 0.18, 3.75], [3.16, 0.14, 3.72], [3.56, -0.04, 3.7], [4.86, -0.82, 4.22]],
      [[3.06, 0.18, 3.42], [3.2, 0.18, 3.42], [3.5, 0.06, 3.45], [3.95, -0.24, 3.55]],
    ];
    const depth = [[0.12, 0.16, 0.12, 0.05], [0.42, 0.36, 0.2, 0.07], [0.55, 0.46, 0.22, 0.08], [0.62, 0.52, 0.28, 0.09], [0.46, 0.44, 0.34, 0.12], [0.4, 0.4, 0.3, 0.13], [0.32, 0.32, 0.26, 0.12], [0.26, 0.26, 0.22, 0.1]];
    const top = rows.map((r) => flip(r, s)), low = rows.map((r, i) => r.map(([x, y, z], j) => [(x - (j ? 0 : 0.1)) * s, y - depth[i][j], z]));
    const parts = [solid(sheet(top, low, M.hull, { name: 'FrontPlate', crease: 14 }))];
    // Inner face: rail, slots, long recess; red marks are painted.
    const at2 = (z) => { for (let i = 0; i + 1 < rows.length; i++) { const a = rows[i][0], b = rows[i + 1][0]; if (z <= a[2] && z >= b[2]) { const k = (z - a[2]) / (b[2] - a[2]); return a.map((v, j) => v + (b[j] - v) * k); } } return rows[0][0]; };
    for (const [z0, z1, d, h, m] of [[12.3, 8.6, 0.05, 0.07, M.light], [11.0, 9.0, 0.24, 0.16, M.black], [8.2, 4.2, 0.2, 0.18, M.dark]]) { const a = at2(z0), b = at2(z1); parts.push(bar([(a[0] + 0.0) * s, a[1] - d, a[2]], [(b[0] + 0.0) * s, b[1] - d, b[2]], 0.05, h, m)); }
    for (let i = 0; i < 10; i++) { const a = at2(11.2 - i * 0.11); parts.push(box(0.05, 0.1, 0.045, (a[0] - 0.01) * s, a[1] - 0.2, a[2], M.steel)); }
    for (const [z, y] of [[6.7, -0.28], [4.7, -0.2]]) { const a = at2(z); for (const d of [0.15, -0.15]) { parts.push(bar([(a[0] + 0.1) * s, y, z + d], [(a[0] - 1.5) * s, y - 0.16, z + d], 0.07, 0.11, M.steel)); } parts.push(box(0.3, 0.2, 0.55, (a[0] + 0.02) * s, y, z, M.dark, { bevel: 0.04 })); }
    hang(F, parts);
    const t = onTop(3.26 * s, 5.68); thruster(t, 0.24);
    const n = onTop(3.14 * s, 10.75, [0, 0, -s]); decal(n, 'num', 0.42); const d = onTop(4.72 * s, 4.95, [s * 0.36, 0, 1].map((v) => -v * s)); decal(d, 'keep', 0.85, -0.12 * s); const r = onTop(2.55 * s, 8.8, [0, 0, -s]); decal(r, 'reg', 0.8);
  });
  // Machinery under the plates, seen once they are open.
  both((s) => {
    for (const [x, y, z] of [[1.95, -0.25, 7.2], [2.5, -0.35, 5.4]]) { box(0.55, 0.3, 0.9, x * s, y, z, M.dark, { bevel: 0.05, turn: [0, 0.2 * s, -0.5 * s] }); box(0.3, 0.08, 0.5, (x + 0.05) * s, y + 0.18, z, M.belly, { turn: [0, 0.2 * s, -0.5 * s] }); }
    thruster(place([2.75 * s, -0.52, 6.0], [0.55 * s, 0.83, 0], [0, 0, 1]), 0.22); for (let i = 0; i < 4; i++) bar([(1.95 + i * 0.1) * s, -0.24 - i * 0.07, 7.7], [(2.7 + i * 0.1) * s, -0.06 - i * 0.07, 4.2], 0.035, 0.035, i % 2 ? M.steel : M.black); const p = place([3.2 * s, -0.75, 6.9], [0.55 * s, 0.83, 0], [0, 0, 1]); box(0.9, 0.6, 0.04, 0, 0, 0, M.dark, { parent: p, bevel: 0.015 }); box(0.5, 0.35, 0.05, -0.05, 0, 0.02, M.belly, { parent: p, bevel: 0.015 });
  });

  // MARK: Manoeuvring thrusters, numbers, marks.
  both((s) => {
    thruster(onTop(7.58 * s, -0.36), 0.25); thruster(onTop(2.16 * s, -7.25), 0.24); thruster(onBelly(3.4 * s, 4.7), 0.24); thruster(onBelly(6.38 * s, -0.25), 0.24); thruster(onBelly(2.3 * s, -6.82), 0.22);
    decal(onBelly(10.85 * s, -3.75, [1, 0, 0]), 'num', 0.62); decal(onTop(4.86 * s, -2.42), 'hatch', 0.4); const b = onTop(6.6 * s, -0.2); for (const x of [-0.1, 0.1]) cylinder(0.07, 0.02, x, 0, 0.0, M.black, 'z', { parent: b, segments: 12 });
    const e = onSide(s, -1.45, 10.9); decal(e, 'tri', 0.14);
  });

  // MARK: Canopy: slim frames and dark panes, hinged at the aft edge.
  const HINGE = [0, 0.36, 9.42];
  const canopy = group('Canopy', ...HINGE);
  const C = [ // roof edge, side fold, sill: stations from the windscreen's foot to the hinge
    [11.98, [[0.55, -1.07], [0.62, -1.08], [0.78, -1.12]]], [11.4, [[0.54, -0.52], [0.7, -0.72], [0.89, -1.08]]], [10.25, [[0.53, -0.02], [0.82, -0.36], [1.0, -0.96]]], [9.5, [[0.52, 0.3], [0.92, -0.18], [1.04, -0.82]]],
  ];
  const P3 = (i, j, s = 1) => [C[i][1][j][0] * s, C[i][1][j][1], C[i][0]];
  const parts = [];
  const pane = (q) => { const n = new THREE.Vector3(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]).cross(new THREE.Vector3(q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2])).normalize().multiplyScalar(0.012); const a = [n.x, n.y, n.z]; parts.push(sheet([[q[0], q[1]], [q[3], q[2]]].map((r) => r.map((p) => p.map((v, i) => v + a[i]))), [[q[0], q[1]], [q[3], q[2]]].map((r) => r.map((p) => p.map((v, i) => v - a[i]))), M.glass)); };
  for (let i = 0; i < 3; i++) {
    pane([P3(i, 0), P3(i, 0, -1), P3(i + 1, 0, -1), P3(i + 1, 0)]);
    both((s) => { pane([P3(i, 0, s), P3(i, 1, s), P3(i + 1, 1, s), P3(i + 1, 0, s)]); pane([P3(i, 1, s), P3(i, 2, s), P3(i + 1, 2, s), P3(i + 1, 1, s)]); });
  }
  for (let i = 0; i < 4; i++) {
    const w = i === 3 ? 0.14 : i ? 0.09 : 0.1;
    parts.push(bar(P3(i, 0, -1.04), P3(i, 0, 1.04), w, 0.06, M.frame));
    both((s) => { parts.push(bar(P3(i, 0, s), P3(i, 1, s), w, 0.06, M.frame), bar(P3(i, 1, s), P3(i, 2, s), w, 0.06, M.frame)); });
  }
  for (let i = 0; i < 3; i++) both((s) => { parts.push(bar(P3(i, 0, s), P3(i + 1, 0, s), 0.09, 0.07, M.frame), bar(P3(i, 2, s), P3(i + 1, 2, s), 0.09, 0.1, M.frame)); });
  both((s) => { parts.push(bar(P3(2, 1, s), P3(3, 1, s), 0.05, 0.05, M.frame)); });
  hang(canopy, parts);
  // Fixed frame behind it, with the small rear panes over the neck.
  {
    const ringAt = (z, d) => { const [a, b, c] = at(CORE, z); return sym([[a[0], a[1] + d], [b[0] + d, b[1] + d * 0.5], [c[0] + d, c[1]]], z); };
    const outer = [9.44, 9.3, 9.18].map((z) => ringAt(z, 0.05));
    sheet(outer, [9.44, 9.3, 9.18].map((z) => ringAt(z, -0.06)), M.frame);
    sheet([8.62, 8.52].map((z) => ringAt(z, 0.04)), [8.62, 8.52].map((z) => ringAt(z, -0.06)), M.frame);
    const rear = onTop(0, 8.92); box(0.6, 0.92, 0.02, 0, 0, 0, M.black, { parent: rear }); for (const e of [-0.49, 0.49]) box(0.62, 0.07, 0.05, 0, e, 0.01, M.frame, { parent: rear }); for (const e of [-0.36, 0.36]) box(0.5, 0.06, 0.04, 0, e, 0.01, M.steel, { parent: rear });
    both((s) => { const w = hit([4 * s, 1.6, 8.92], [-1 * s, -0.42, 0], [0, 0, -s]); box(0.5, 0.4, 0.02, 0, 0.02, 0, M.black, { parent: w }); for (const e of [-0.2, 0.24]) box(0.54, 0.05, 0.04, 0, e, 0.01, M.frame, { parent: w }); for (const e of [-0.26, 0.26]) box(0.05, 0.46, 0.04, e, 0.02, 0.01, M.frame, { parent: w }); });
  }
  { const b = onTop(0, 8.1, [0, 0, -1]); box(0.36, 0.08, 0.05, 0, 0, 0.01, M.steel, { parent: b }); box(0.1, 0.05, 0.03, -0.1, 0, 0.035, M.lamp, { parent: b }); }
  both((s) => { bar([0.86 * s, -1.2, 12.0], [1.0 * s, -1.12, 11.3], 0.03, 0.05, M.dark); const l = onSide(s, -1.4, 12.1); box(0.22, 0.05, 0.03, 0, 0, 0.005, M.lamp, { parent: l }); });

  // MARK: Cockpit.
  box(1.5, 0.05, 2.9, 0, -1.71, 10.75, M.dark);
  prism([[-1.0, -1.7], [1.0, -1.7], [1.02, -0.8], [0.88, -0.25], [0.48, 0.26], [-0.48, 0.26], [-0.88, -0.25], [-1.02, -0.8]], 9.3, 9.42, M.black);
  both((s) => {
    slab([[9.4, -1.7], [9.4, -1.02], [11.1, -1.14], [11.35, -1.24], [11.35, -1.7]], 0.4 * s, 0.86 * s, M.console, { bevel: 0.03 });
    const t = place([0.6 * s, -1.075, 10.35], [0, 1, 0.07], [0, 0, -1]); decal(t, s > 0 ? 'keys' : 'keysB', 0.62, 0, 0.28, M.decal, 0.008); decal(t, s > 0 ? 'keysB' : 'keys', 0.6, 0, -0.38, M.decal, 0.008); for (let i = 0; i < 4; i++) cylinder(0.02, 0.05, 0.1 + i * 0.1, 0.12, 0.02, M.black, 'z', { parent: t, segments: 8 }); box(0.07, 0.05, 0.04, 0.62, 0, 0.01, M.orange, { parent: t });
    const w = place([0.86 * s, -1.02, 10.5], [-s, 0.5, 0], [0, 0, s]); box(1.5, 0.12, 0.05, 0, 0, 0, M.console, { parent: w, bevel: 0.015 }); for (let i = 0; i < 9; i++) box(0.03, 0.08, 0.03, -0.6 + i * 0.07, 0, 0.02, M.black, { parent: w });
    box(0.32, 0.6, 0.12, 0.74 * s, -0.72, 9.48, M.console, { bevel: 0.03 }); for (const y of [-0.6, -0.84]) { cylinder(0.1, 0.04, 0.74 * s, y, 9.56, M.black, 'z', { segments: 16 }); cylinder(0.04, 0.05, 0.74 * s, y, 9.57, M.steel, 'z', { segments: 10 }); }
    bar([0.42 * s, -1.6, 9.62], [0.36 * s, -0.2, 9.5], 0.05, 0.06, M.steel); const m = place([0.3 * s, -1.0, 11.12], [-0.25 * s, 0.4, -1], [-1, 0, 0]); box(0.48, 0.32, 0.06, 0, 0, -0.03, M.console, { parent: m, bevel: 0.02 }); decal(m, s > 0 ? 'mfdB' : 'mfdA', 0.42, 0, 0, M.screen, 0.01);
    box(0.17, 0.26, 0.04, 0.17 * s, -1.5, 11.3, M.steel, { turn: [0.6, 0, 0] }); bar([0.42 * s, 0.05, 9.52], [0.42 * s, -0.12, 9.42], 0.1, 0.08, M.console); cylinder(0.05, 0.5, 0.52 * s, -0.12, 9.5, M.dark, 'y', { segments: 10 });
  });
  skin([sym([[0.3, -0.86], [0.62, -0.96], [0.66, -1.3]], 11.14), sym([[0.32, -0.78], [0.64, -0.98], [0.68, -1.3]], 11.32), sym([[0.4, -1.1], [0.62, -1.16], [0.64, -1.35]], 11.95)], M.console);
  { const h = place([0, -0.66, 11.2], [0, 0.35, -1], [-1, 0, 0]); box(0.34, 0.2, 0.012, 0, 0, 0, M.glass, { parent: h }); for (const e of [-1, 1]) box(0.015, 0.24, 0.02, e * 0.175, -0.01, 0, M.black, { parent: h }); }
  slab([[11.2, -1.7], [11.2, -1.15], [10.75, -1.05], [10.6, -1.08], [10.62, -1.3], [10.9, -1.7]], -0.1, 0.1, M.console, { bevel: 0.03 }); cylinder(0.03, 0.16, 0, -1.0, 10.68, M.black, 'y', { segments: 10 }); box(0.06, 0.16, 0.08, 0, -0.86, 10.67, M.dark, { bevel: 0.02, turn: [-0.15, 0, 0] }); box(0.09, 0.06, 0.07, 0, -0.76, 10.66, M.steel); box(0.12, 0.1, 0.18, 0.56, -1.0, 10.62, M.dark, { bevel: 0.03 }); box(0.05, 0.04, 0.05, 0.54, -0.94, 10.64, M.orange);
  box(0.5, 0.2, 0.6, 0, -1.46, 10.12, M.console, { bevel: 0.05 }); box(0.46, 0.14, 0.62, 0, -1.3, 10.14, M.seat, { bevel: 0.05, turn: [-0.08, 0, 0] });
  { const k = group('', 0, -1.28, 9.86); k.rotation.x = -0.2; const Q = { parent: k }; slab([[0, 0], [0.1, 0.05], [0.1, 0.35], [0.05, 0.66], [-0.05, 0.66], [-0.05, 0]], -0.23, 0.23, M.seat, { ...Q, bevel: 0.035 }); slab([[0.05, 0.7], [0.13, 0.76], [0.13, 0.98], [0.05, 1.06], [-0.05, 1.04], [-0.05, 0.7]], -0.17, 0.17, M.seat, { ...Q, bevel: 0.04 }); box(0.1, 0.14, 0.03, 0, 0.8, 0.125, M.steel, Q); both((s) => { slab([[-0.12, 0], [0.07, 0], [0.1, 0.4], [0.0, 0.98], [-0.14, 0.98]], 0.24 * s, 0.28 * s, M.steel, { ...Q, bevel: 0.012 }); box(0.05, 0.6, 0.02, 0.1 * s, 0.34, 0.09, M.console, Q); slab([[0, -0.02], [0.5, -0.05], [0.5, 0.05], [0, 0.18]], 0.24 * s, 0.29 * s, M.console, { ...Q, bevel: 0.015 }); }); box(0.6, 0.35, 0.2, 0, 1.0, -0.2, M.console, { ...Q, bevel: 0.05 }); }

  // MARK: Landing gear, built down, stored aft (−90° about its own X); bay doors on both sides.
  const GROUND = -3.8;
  const V3 = (a) => new THREE.Vector3(...a);
  const leg = (name, top, foot, store, build) => {
    const d = V3(foot).sub(V3(top)), length = d.length(), y = d.clone().normalize().negate(), z = V3(store).addScaledVector(y, -V3(store).dot(y)).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
    const g = group(name, ...top);
    g.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
    const level = group('', 0, -length, 0, g);
    level.quaternion.copy(q).invert();
    build(g, length, level);
  };
  const strut = (g, L, f, w) => {
    const P = { parent: g };
    cylinder(0.14, 0.42, 0, 0, 0, M.dark, 'x', { ...P, segments: 14 }); box(0.3, L * 0.52, 0.28, 0, -L * 0.3, 0, M.belly, { ...P, bevel: 0.05 }); box(0.2, L * 0.34, 0.06, 0, -L * 0.34, -0.15, M.dark, P); cylinder(0.1, L * 0.5, 0, -L * 0.68, 0, M.steel, 'y', { ...P, segments: 14 });
    lathe([[0.15, 0], [0.17, 0.05], [0.15, 0.13], [0.11, 0.15]], 0, -L * 0.6, 0, M.black, 'y', { ...P, segments: 14 }); for (const x of [-0.17, 0.17]) { bar([x, -L * 0.15, 0.1], [x * 0.8, -L * 0.82, 0.08], 0.05, 0.08, M.dark, P); cylinder(0.02, L * 0.7, x * 0.9, -L * 0.45, -0.12, M.black, 'y', { ...P, segments: 6 }); }
    bar([0, -L * 0.58, -0.16], [0, -L * 0.75, -0.28], 0.1, 0.07, M.steel, P); bar([0, -L * 0.75, -0.28], [0, -L * 0.93, -0.06], 0.1, 0.07, M.steel, P); cylinder(0.08, 0.06, 0, -L * 0.45, -0.17, M.dark, 'z', { ...P, segments: 12 });
    const l = w * 1.7; // foot: a long flat ski with raised ankle
    skin([[l / 2, 0.7, 0.04, 0.1], [l / 2 - 0.12, 1, 0, 0.12], [-l / 2 + 0.12, 1, 0, 0.12], [-l / 2, 0.7, 0.04, 0.1]].map(([z, k, a, b]) => [[w / 2 * k, a], [w / 2 * k, b], [-w / 2 * k, b], [-w / 2 * k, a]].map(([x, y]) => [x, y, z])), M.black, { parent: f, chamfer: 0.02 });
    slab([[l * 0.32, 0.1], [0.12, 0.32], [-0.12, 0.32], [-l * 0.32, 0.1]], -w * 0.3, w * 0.3, M.belly, { parent: f, bevel: 0.03 }); cylinder(0.09, w * 0.75, 0, 0.27, 0, M.steel, 'x', { parent: f, segments: 12 }); for (const e of [-1, 1]) for (const x of [-1, 1]) cylinder(0.035, 0.05, x * w * 0.38, 0.13, e * l * 0.34, M.steel, 'y', { parent: f, segments: 8 });
    cylinder(0.05, 0.03, 0, 0.33, 0.14, M.lamp, 'z', { parent: f, segments: 8 });
  };
  leg('Gear_F', [0, -1.55, 5.0], [0, GROUND, 5.0], [0, 0, -1], (g, L, f) => strut(g, L, f, 0.62));
  both((s) => leg(`Gear_${side(s)}`, [4.2 * s, -1.4, -1.3], [4.2 * s, GROUND, -1.6], [0, 0, -1], (g, L, f) => strut(g, L, f, 0.62)));
  const door = (name, hinge, y, z0, z1, w, dir) => { // leaf from its hinge toward `dir`
    const d = group(name, hinge, y, (z0 + z1) / 2), P = { parent: d }, l = z0 - z1;
    box(w - 0.015, 0.05, l, (dir * w) / 2, -0.03, 0, M.belly, { ...P, bevel: 0.015 }); for (const z of [-0.4, 0, 0.4]) box(w * 0.85, 0.03, 0.06, (dir * w) / 2, 0.0, z * l, M.dark, P); for (const z of [-0.36, 0.36]) box(w * 0.42, 0.012, l * 0.17, dir * w * 0.62, -0.057, z * l, M.dark, P); for (const z of [-0.44, 0.44]) for (const x of [0.16, 0.84]) cylinder(0.02, 0.012, dir * w * x, -0.058, z * l, M.steel, 'y', { ...P, segments: 6 });
  };
  box(1.76, 0.03, 4.1, 0, -2.135, 4.8, M.black); for (let i = 0; i < 8; i++) box(1.7, 0.03, 0.06, 0, -2.145, 3.1 + i * 0.5, M.steel);
  both((s) => { door(`GearDoor_F${s > 0 ? 1 : 2}`, 0.9 * s, -2.165, 6.9, 2.7, 0.9, -s); box(1.36, 0.03, 4.5, 4.13 * s, -1.99, -1.55, M.black); for (let i = 0; i < 8; i++) box(1.3, 0.03, 0.06, 4.13 * s, -2.0, 0.4 - i * 0.56, M.steel); door(`GearDoor_${side(s)}1`, 4.83 * s, -2.02, 0.75, -3.85, 0.7, -s); door(`GearDoor_${side(s)}2`, 3.43 * s, -2.02, 0.75, -3.85, 0.7, s); });

  // MARK: - Finish
  root.updateMatrixWorld(true);
  for (const d of marks) d.inverse = d.m.matrixWorld.clone().invert();
  // The view from above stretches the aft half a little (its camera is not quite level): the side view
  // and the one from below agree on a shorter tail.
  const Q3 = new THREE.Vector3();
  const boxMap = (p, n) => { const [x, y, z] = n.map(Math.abs); return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]); };
  const moving = ['Canopy', 'Gear_F', 'GearDoor_F1', 'GearDoor_F2'];
  for (const s of ['R', 'L']) moving.push(`Gear_${s}`, `GearDoor_${s}1`, `GearDoor_${s}2`, `FenderArm_${s}`, `Fender_${s}`, `Louver_${s}`, `Tip_${s}`);
  const AFT = 0.972, squeeze = (z) => (z < 0 ? z * AFT : z);
  const fixed = [];
  root.traverse((o) => { if (!o.isMesh) return; for (let q = o; q; q = q.parent) if (moving.includes(q.name)) return; fixed.push(o); });
  for (const m of fixed) {
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, squeeze(a.getZ(i)));
    m.geometry = g;
    root.add(m);
    m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1);
  }
  for (const o of root.children) if (moving.includes(o.name)) o.position.z = squeeze(o.position.z);
  return bake(THREE, root, {
    moving, maxEdge: 2,
    keep: (x, y, z) => (Math.abs(x) < 1.1 && y > -1.75 && z > 9.2 && z < 12.1) || (Math.abs(x) < 0.95 && y < -2.1 && z > 2.6 && z < 7) || (Math.abs(x) > 3.3 && Math.abs(x) < 5 && y < -1.9 && z > -4 && z < 1),
    noShadow: ['Glass', 'Lamp', 'NavRed', 'NavGreen', 'Decal', 'Screen', 'EngineGlow', 'Radiator'],
    uv: (material, at3, n) => {
      const p = [at3[0], at3[1], at3[2] < 0 ? at3[2] / AFT : at3[2]];
      if (material === M.decal || material === M.screen) {
        let best = null, miss = 1e9;
        for (const d of marks) {
          if (d.material !== material) continue;
          Q3.set(...p).applyMatrix4(d.inverse);
          const e = Math.abs(Q3.z) * 4 + Math.max(0, Math.abs(Q3.x) - d.w / 2) + Math.max(0, Math.abs(Q3.y) - d.h / 2);
          if (e < miss) { miss = e; best = [(d.rect[0] + clamp(Q3.x / d.w + 0.5) * d.rect[2]) / 512, 1 - (d.rect[1] + clamp(0.5 - Q3.y / d.h) * d.rect[3]) / 512]; }
        }
        return best;
      }
      if (material !== M.hull) return boxMap(p, n);
      const up = n[1] / (Math.hypot(...n) || 1);
      return up > 0.3 ? sheetAbove(p[0], p[2]) : up < -0.55 ? sheetBelow(p[0], p[2]) : sheetSide(p[1], p[2]);
    },
  });
}
