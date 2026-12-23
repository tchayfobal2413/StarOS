// Original Aegis Eclipse, modelled by hand from public reference views (above, below, port, front, rear and
// landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 20.5 × 36.6 m in flight.
// Named nodes for the app: "Canopy" (hinged at its rear edge), "Wing_R/L" (outer wings, folded up on the ground),
// "Gear_R/L" (skids carried by the outer wings), "Gear_F" + "Skid_F" (nose leg and its skid) and "GearDoor_F".
// Everything is stored as in flight. Materials named "EngineGlow" light up with engine power.

import { detailKit, bake } from '../asgard/detail.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Measures: 1920 px wide views. Above and below 28.03 px a metre (nose at z = 10.23, tail at −10.2, tips at
// x = 18.3); port 78 px a metre at the axis, camera 69 m away; front 8448 / (165 − z). The three side cameras
// look slightly up (about 0.05, 0.04 and 0.02 m a metre), which is taken out of every height below.

// MARK: - Markings: one drawn sheet. Half the ship from above (nose up) and, turned round, half from below:
// the two triangles fit together. Then its side, and plain corners.

const SHEET = 2048;
const K = 77.5; // pixels a metre
const NOSE = 10.35, DROP = 5.75 * K, RIGHT = 4 + 18.5 * K, SIDE = 1452, TOP_Y = 1.25;
const topPx = (x, z) => [4 + x * K, DROP + (NOSE - z) * K];
const belowPx = (x, z) => [RIGHT - x * K, 4 + (z + NOSE) * K];
const sidePx = (y, z) => [SIDE + (TOP_Y - y) * K, 4 + (NOSE - z) * K];
const toUV = ([u, v]) => [u / SHEET, 1 - v / SHEET];
const PLAIN = [0.9, 0.9], PLAIN_DARK = [0.9, 0.98];

const GREY = '#525356', LIGHT = '#626366', DARK = '#3d3e41', COAL = '#232427', RED = '#642322', WHITE = '#78797d', ORANGE = '#a85c26';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(23);
  g.fillStyle = GREY;
  g.fillRect(0, 0, SHEET, SHEET);
  let at = topPx;
  const path = (p, close = true) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...at(...q)) : g.moveTo(...at(...q)))); if (close) g.closePath(); };
  const fill = (color, ...p) => { path(p); g.fillStyle = color; g.fill(); };
  const line = (color, w, ...p) => { path(p, false); g.lineWidth = w * K; g.strokeStyle = color; g.lineJoin = 'round'; g.stroke(); };
  const seam = (...p) => { g.save(); g.translate(1.2, 1.2); line('rgba(190,190,195,0.3)', 0.014, ...p); g.restore(); line('rgba(12,12,14,0.8)', 0.02, ...p); };
  const loop = (...p) => seam(...p, p[0]);
  const mark = (...p) => line(WHITE, 0.024, ...p);
  const ring = (...p) => mark(...p, p[0]);
  const rect = (color, a0, a1, b0, b1) => fill(color, [a0, b0], [a1, b0], [a1, b1], [a0, b1]);
  const hatch = (a0, a1, b0, b1) => loop([a0, b0], [a1, b0], [a1, b1], [a0, b1]);
  const dash = (a, b, da, db) => line('#17181a', 0.035, [a, b], [a + da, b + db]);
  const bolt = (a, b, r = 0.075) => { const [u, v] = at(a, b); g.beginPath(); g.arc(u, v, r * K, 0, 7); g.lineWidth = 1.1; g.strokeStyle = 'rgba(200,200,205,0.22)'; g.stroke(); };
  const caution = (a, b, da, db, n = 4) => { for (let i = 0; i < n; i++) rect(ORANGE, a + da * i, a + da * i + 0.05, b + db * i, b + db * i + 0.05); };
  const wear = (a0, a1, b0, b1, n) => {
    const spot = () => at(a0 + rnd() * (a1 - a0), b0 + rnd() * (b1 - b0));
    for (let i = 0; i < n; i++) { // stains, drawn out toward the tail
      const [u, v] = spot(), l = (0.4 + rnd() * 1.6) * K, w = (0.06 + rnd() * 0.3) * K, c = rnd() < 0.6 ? '8,8,10' : '210,210,220', t = g.createLinearGradient(u, v - l / 2, u, v + l / 2);
      t.addColorStop(0, `rgba(${c},0)`); t.addColorStop(0.5, `rgba(${c},${0.03 + rnd() * 0.06})`); t.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = t; g.beginPath(); g.ellipse(u, v, w / 2, l / 2, 0, 0, 7); g.fill();
    }
    for (let i = 0; i < n * 1.5; i++) { const [u, v] = spot(); g.fillStyle = 'rgba(225,225,230,0.2)'; g.fillRect(u, v, 1 + rnd() * 6, 1); }
  };
  const clip = (...p) => { g.save(); path(p); g.clip(); };

  // From above: [x, z].
  clip([-0.1, 10.5], [0.9, 9.95], [2.6, 8.0], [3.9, 6.25], [6.7, 3.75], [18.5, -5.0], [18.6, -10.5], [-0.1, -10.5]);
  wear(-1, 18, -10.3, 10, 260);
  // Leading edge band, darker, and its joints.
  line(DARK, 0.42, [3.8, 5.87], [6.55, 3.45], [12.1, -0.98], [18, -5.3]);
  seam([3.65, 5.6], [6.35, 3.25], [11.95, -1.25]); for (const [x, z] of [[5, 4.8], [7.6, 2.6], [9.2, 1.3], [10.6, 0.2], [13.4, -1.95], [14.1, -2.45]]) seam([x, z], [x - 0.2, z - 0.25]);
  // Nose, cheeks.
  seam([0, 9.35], [0.94, 9.35]); seam([0.95, 7.85], [2.0, 7.75]); seam([1.05, 7.0], [2.5, 6.95]); mark([1.62, 8.05], [1.18, 8.05], [1.18, 8.45]); caution(1.25, 8.2, 0, -0.1, 3); dash(1.5, 8.35, 0, -0.35); bolt(1.75, 7.45); bolt(1.4, 7.3);
  // Inner ramp: outlined panel, red square, hinge comb beside the back.
  mark([2.7, 6.45], [3.4, 5.55], [2.95, 4.7], [2.35, 4.75], [2.55, 5.5], [2.7, 6.45]); fill(RED, [3.42, 5.3], [3.1, 5.45], [3.0, 4.95], [3.25, 4.75]);
  line(RED, 0.03, [1.13, 7], [1.15, 5.7]); for (let i = 0; i < 9; i++) dash(1.14, 3.9 - i * 0.13, 0.08, 0); bolt(1.5, 4.9); caution(1.5, 2.85, 0.1, -0.04, 5);
  dash(2.0, 5.9, 0, -0.25); dash(2.05, 4.75, 0, -0.25);
  // Shoulder and back.
  seam([1.95, -0.7], [3.0, -0.64]); bolt(2.5, 0.2); bolt(2.0, -0.4); bolt(1.95, -3.3); bolt(2.5, -5.3);
  seam([3.0, -3.3], [2.65, -5.6], [2.5, -7.0], [1.75, -8.15]); hatch(2.05, 2.45, -5.0, -5.5); seam([1.75, -8.15], [3.15, -8.2]);
  for (let i = 0; i < 26; i++) for (let j = 0; j < 4; j++) if (rnd() < 0.8) { const [u, v] = at(2.72 - i * 0.011 - j * 0.07, -2.6 - i * 0.09); g.fillStyle = 'rgba(20,20,22,0.35)'; g.fillRect(u, v, 3, 3); }
  for (let i = 0; i < 14; i++) dash(1.32 + i * 0.045, 1.6 - i * 0.24, 0.05, 0.02);
  // Flank panel with its red frame.
  loop([3.1, -3.5], [3.7, -4.95], [3.45, -7.0], [2.95, -7.45], [2.6, -7.0], [3.0, -5.6]); fill(RED, [3.15, -3.45], [3.75, -4.75], [3.75, -5.1], [3.5, -5.05], [3.1, -4.0]); line(RED, 0.09, [3.7, -4.9], [3.45, -6.95], [3.25, -7.2]);
  // Wing root, pyramid: outlines, thruster, red arrow.
  seam([5.95, 0.1], [5.95, -9]); seam([4.35, -1.85], [4.35, -4.0], [3.95, -4.1]); fill(RED, [3.95, -1.85], [4.35, -1.85], [4.3, -2.4], [4.0, -2.9], [3.95, -2.9]); dash(3.55, 1.05, 0, -0.2);
  mark([6.35, 2.4], [7.7, 2.0], [7.75, 1.75], [7.55, 1.65], [6.8, 2.15]); mark([6.35, 2.4], [6.65, 2.65], [7.6, 2.05]); mark([6.65, 2.45], [6.35, -1.2], [6.9, -1.85], [6.25, -2.25], [6.3, 0.2], [6.5, 2.45]); fill(RED, [6.85, 2.0], [7.2, 1.7], [7.2, 1.6], [6.85, 1.88]); caution(7.9, 0.85, 0.05, 0.05, 2);
  seam([10.45, 0.35], [6.1, -3.7]); seam([6.0, 0.15], [10.3, 0.25]); seam([11.2, -1.1], [11.7, -1.55]); line('rgba(200,200,205,0.2)', 0.02, [10, 0.1], [6.1, -2.6]);
  // Boom and rear arm.
  seam([12.1, -3.1], [10.65, -4.0]); seam([7.0, -7.8], [6.0, -8.6]); line(RED, 0.05, [12.05, -5.0], [6.0, -8.95]); seam([11.6, -5.3], [6.1, -8.75]); bolt(5.6, -7.7); bolt(11.2, -4.6); caution(5.0, -8.65, 0.1, 0, 3);
  // Outer wing.
  mark([14.4, -3.5], [15.15, -3.95], [15.15, -4.4], [14.55, -5.1], [14.5, -5.55], [14.3, -5.4], [14.3, -3.5], [14.4, -3.5]); mark([16.3, -4.95], [17.8, -6.1], [17.85, -6.6], [15.85, -7.45], [15.85, -5.75], [16.3, -5.15], [16.3, -4.95]);
  seam([14.15, -2.85], [14.15, -8.4]); line('#1b1c1e', 0.07, [14.22, -3.5], [14.22, -8.1]); mark([14.15, -3.6], [14.15, -8.2]); seam([12.2, -1.9], [13.75, -3.05], [13.75, -7.9], [12.1, -9.6]); line(RED, 0.09, [12.2, -5.05], [13.35, -6.0], [13.35, -8.05]); seam([11.95, -6.1], [11.95, -8.0]); bolt(12.4, -8.6); bolt(10.4, -8.6);
  seam([12.3, -1.55], [18.0, -5.65]); seam([12.6, -3.2], [13.2, -3.65]); for (const [x, z] of [[11.4, -6.6], [11.3, -7.0], [11.2, -6.8]]) dash(x, z, 0.05, -0.35);
  g.restore();

  // From below: [x, z].
  at = belowPx;
  clip([-0.1, 10.5], [0.9, 9.95], [2.6, 8.0], [3.9, 6.25], [6.7, 3.75], [18.5, -5.0], [18.6, -10.5], [-0.1, -10.5]);
  wear(-1, 18, -10.3, 10, 230);
  line(DARK, 0.3, [3.8, 5.87], [6.55, 3.45], [12.1, -0.98], [18, -5.3]);
  seam([0, 8.7], [0.3, 8.7], [0.95, 9.3]); seam([0.42, 7.75], [1.95, 7.75]); seam([0.5, 6.95], [2.45, 6.95]); seam([0.3, 8.7], [0.5, 6.6], [1.0, 3.8]); seam([2.35, 5.45], [0.5, 6.6]); caution(0, 3.2, 0, -0.1, 3);
  // Bay doors.
  seam([0.03, 2.2], [0.03, -7.2]); seam([1.62, 2.0], [1.62, -6.9]); seam([0, 2.0], [0.95, 1.95]); seam([0, -7.2], [1.0, -7.2], [1.55, -6.9]); seam([0.95, 1.9], [0.95, -7.1]); for (const [a, b] of [[1.5, 0.7], [0, -1.4], [-4.2, -5.4]]) line('#1b1c1e', 0.05, [1.72, a], [1.72, b]); for (let i = 0; i < 5; i++) rect(i % 2 ? COAL : ORANGE, 0.03, 0.09, 1.4 - i * 0.16, 1.28 - i * 0.16);
  for (const z of [-5.0, -5.2]) rect(ORANGE, 0.03, 0.09, z, z - 0.1);
  // Outer belly facets.
  seam([1.75, 1.0], [3.5, -0.3]); seam([2.35, 5.3], [3.97, 1.9], [3.55, -0.35], [2.1, -8.5]); seam([3.1, -0.8], [2.2, -1.85]); bolt(2.5, -3.6); mark([2.75, 4.0], [2.6, 3.6]); seam([4.2, 4.1], [5.5, 2.75], [6.3, 2.1]); for (let i = 0; i < 9; i++) dash(5.3 - i * 0.05, 2.35 - i * 0.05, 0.03, -0.03);
  // Wing underside: outline round the opening, ribs, panels, red patches.
  line(DARK, 0.5, [6.9, 2.3], [11.3, -1.3]); seam([6.75, 2.3], [11.3, -1.35], [11.3, -5.2]); for (const o of [0, 0.12, 0.24]) line('#2c2d30', 0.07, [7.6 - o, 1.95 - o * 0.6], [6.2 - o, 0.0], [6.2 - o, -3.3 + o]);
  line(LIGHT, 0.6, [10.9, -3.6], [7.8, -1.75], [5.95, -3.5]); seam([11.1, -3.4], [7.8, -1.35], [5.8, -3.4]); for (const o of [0, 0.15, 0.3]) line('#38393c', 0.07, [9.5, -5.35 - o], [7.0, -6.85 - o], [5.85, -5.75 - o]);
  fill(RED, [11.2, -4.75], [10.65, -4.4], [9.95, -4.9], [9.85, -5.9], [11.2, -5.1]); loop([5.8, -0.65], [5.0, -0.65], [5.0, -5.5], [5.8, -5.5]); seam([5.0, -2.6], [5.8, -3.2]); line(RED, 0.09, [5.72, -1.0], [5.72, -2.95]); hatch(4.8, 5.25, -5.6, -5.95); rect(RED, 4.88, 5.17, -5.67, -5.88); seam([4.25, -4.7], [4.25, -6.0]); bolt(6.6, -1.5); for (let i = 0; i < 12; i++) dash(4.3, -2.5 - i * 0.06, 0.05, 0);
  // Outer wing underside.
  seam([14.05, -3.4], [18, -6.6]); seam([17.1, -7.1], [16.0, -6.3], [16, -5.9], [15.8, -5.8], [15.75, -6.15], [15.2, -5.75], [15.2, -5.3], [15, -5.2], [14.95, -5.55], [14.4, -5.1], [14.4, -4.8], [14.05, -4.5]); seam([14.05, -3.8], [14.05, -8.5]); line('#1b1c1e', 0.06, [14.07, -4], [14.07, -8.5]);
  ring([16.2, -7.0], [16.2, -7.6], [14.85, -8.0], [14.85, -7.0], [15.6, -6.65]); ring([15.65, -6.45], [15.65, -6.2], [15.05, -5.95], [15.05, -6.7]); mark([14.45, -6.1], [14.45, -8.1]); mark([13.9, -6.0], [13.75, -5.9], [13.75, -8.6]); fill(WHITE, [16.1, -5.0], [15.95, -4.95], [16.05, -5.1]); fill(WHITE, [14.5, -3.75], [14.35, -3.7], [14.45, -3.9]);
  seam([12.2, -1.9], [13.75, -3.05], [13.75, -7.9], [12.1, -9.6]); fill(RED, [10.2, -6.4], [10.0, -6.4], [9.95, -8.3], [11.45, -9.25], [13.4, -7.6], [12.2, -8.4], [11.45, -9.0], [10.25, -8.2]); ring([12.1, -6.3], [12.1, -8.2], [11.9, -8.35], [11.55, -8.1], [11.55, -5.8], [11.85, -5.65], [11.85, -6.3]); ring([11.15, -7.55], [11.15, -8.5], [10.35, -8.1], [10.35, -7.6], [10.85, -7.35]); bolt(10.6, -6.4);
  g.restore();

  // From the side: [y, z].
  at = sidePx;
  clip([1.25, 10.3], [-2.55, 10.3], [-2.55, -10.3], [1.25, -10.3]);
  wear(-2.5, 1.2, -10, 10, 120);
  seam([0.62, 5.5], [0.8, 2.8]); mark([0.55, 3.85], [0.62, 2.7], [0.5, 2.65], [0.35, 3.5], [0.55, 3.85]); line(RED, 0.03, [0.09, 5.2], [0.15, 3.2]); rect('#1b1c1e', 0.2, 0.26, 5.6, 5.2); rect('#333437', 0.16, 0.24, 5.35, 5.15); for (let i = 0; i < 16; i++) dash(0.16, 4.7 - i * 0.12, 0.06, 0);
  seam([1.2, 5.85], [0, 5.9]); dash(0.35, 4.55, 0.1, -0.2);
  g.restore();
  // Plain corners.
  g.fillStyle = GREY; g.fillRect(1760, 0, 288, 1960); g.fillStyle = DARK; g.fillRect(1760, 1960, 288, 88);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The hull number, large then small digits, on a clear ground. */
function numberSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 80;
  const g = canvas.getContext('2d');
  g.fillStyle = 'rgba(138,139,143,0.004)'; g.fillRect(0, 0, 256, 80);
  g.fillStyle = 'rgb(138,139,143)'; g.textBaseline = 'alphabetic';
  g.save(); g.scale(1.35, 1); g.font = '700 92px Arial, sans-serif'; g.fillText('01', 0, 73); g.restore();
  g.save(); g.translate(150, 73); g.scale(1.2, 1); g.font = '700 50px Arial, sans-serif'; g.fillText('73', 0, 0); g.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
/** Hull numbers: on the outer wings (letters toward the tip) and on both sides of the back. */
const WING_NO = { z: -6.2, w: 2.0, x: 15.1, h: 0.62 }, SIDE_NO = { z: 5.3, w: 0.9, y: 0.34, h: 0.25 };
const decalUV = ([x, y, z]) => {
  const n = Math.abs(x) > 5 ? WING_NO : SIDE_NO, t = (z - n.z) / n.w + 0.5;
  // Port wing and starboard flank read toward the nose, the other two toward the tail.
  const forward = (n === WING_NO) === x > 0;
  return [forward ? t : 1 - t, n === WING_NO ? (Math.abs(x) - n.x) / n.h : (y - n.y) / n.h];
};

// MARK: - Shape: corners of the facets, port half

/** x of the plane through three corners. */
const planeX = ([a, b, c], y, z) => { const e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; return a[0] - (n[1] * (y - a[1]) + n[2] * (z - a[2])) / n[0]; };
const BACK = [0.7, 0.7, 5.9]; // top of the wall behind the cockpit
const P = {
  // Nose and chine.
  tip: [0.09, -1.46, 10.2], tipLow: [0.09, -1.56, 10.19], capA: [0.25, -0.68, 9.32], capB: [0.52, -0.74, 9.3],
  c0: [0.95, -1.28, 9.3], c1: [2.0, -1.13, 7.75], c2: [2.5, -0.97, 6.95], c3: [3.8, -1.0, 5.87],
  // Sill of the cockpit, foot of the back.
  g0: [0.42, -0.6, 8.92], g1: [0.84, -0.5, 8.4], g2: [1.0, -0.4, 7.9], g3: [1.03, -0.12, 7.0], g4: [1.04, 0.04, 6.0], b3: [1.12, 0.1, 2.6],
  // Inner intake.
  mli: [1.85, 0.08, 2.35], mlo: [2.35, 0.08, 2.2], mi: [1.32, 0.45, 2.5], mt: [1.03, 0.9, 2.5], mm: [1.7, 0.93, 1.75], k0: [3.72, -0.99, 5.95],
  // Red line, from the leading edge over the intake to the rear shoulder.
  l1: [3.0, 0.25, 3.85], l2: [2.35, 0.66, 1.95], l3: [3.3, 0.62, -1.8],
  // Rail of the back.
  r1: [1.85, 1.04, -1.85], r2: [0.95, 0.7, -7.7], r3: [0.86, 0.37, -8.95],
  // Outer intake: rim, floor, mouth.
  p0: [3.9, -0.92, 5.4], p1: [3.12, 0.25, 3.3], p2: [3.65, 0.68, 1.5], p3: [5.0, 0.23, 0.75], p4: [6.4, -1.0, 3.35],
  f0: [4.1, -0.96, 5.1], f1: [6.1, -1.04, 3.5], f2: [3.98, -0.2, 1.6], f3: [4.92, -0.25, 1.05], u2: [3.72, 0.32, 1.5], u3: [4.25, 0.42, 1.2], u4: [4.9, 0.1, 0.9],
  // Wing: boom, pyramid, frame round the opening.
  q1: [5.95, -0.08, 0.1], q2: [5.95, -0.2, -1.8], e0: [3.95, 0.45, -1.8], e1: [3.9, -0.6, -9.4], e2: [4.45, -0.7, -9.93], q3: [5.95, -0.74, -9.0],
  t1: [6.0, -0.28, -2.6], ape: [10.45, -1.33, 0.33], h0: [6.1, -0.85, -3.7], j1: [7.95, -1.02, -1.98], j2: [11.1, -1.24, -3.65], h1: [7.9, -1.3, -2.35], h2: [10.65, -1.42, -4.0], h2t: [10.65, -1.24, -4.0], h3: [7.2, -0.86, -6.2], h4: [6.0, -0.44, -5.05],
  a1: [12.05, -1.42, -3.05], a2: [12.05, -1.3, -5.05],
  le1: [6.55, -1.09, 3.45], le2: [12.05, -1.5, -0.98],
  // Rear body and deck.
  s1: [3.0, 0.6, -3.3], s2: [2.5, 0.33, -7.0], d1: [3.3, 0.36, -3.5], d2: [3.78, 0.0, -4.9], d3: [3.5, -0.18, -7.1], d4: [3.2, -0.2, -8.2], d5: [2.0, -0.17, -9.95], o1: [1.7, 0.3, -8.2], o2: [1.95, -0.08, -8.9],
  // Belly.
  n1: [0.25, -1.72, 9.3], n2: [0.42, -1.92, 7.9], n3: [0.48, -2.1, 6.6], k1: [2.35, -1.5, 5.45], v0: [1.0, -1.9, 3.75], v1: [1.0, -1.8, 1.9], v2: [1.0, -1.78, -7.1], y0: [1.65, -2.32, 2.0], y2: [1.65, -2.26, -7.0], z1: [3.97, -1.56, 1.9], z2: [3.55, -1.55, -0.35], z3: [2.08, -1.62, -8.1],
  w0: [6.75, -1.66, 2.2], w1: [11.35, -2.0, -1.45],
};
const zero = ([, y, z]) => [0, y, z];
const wingLow = (x) => -1.2 - x * 0.07;
/** Outer wing at rest: its top follows the slope of the inner one. */
const outerTop = (x) => -1.38 - (x - 12.1) * 0.083;
const PIVOT = [11.9, -1.05]; // of the folding wing, seen from the front
const GROUND = -3.6;

// MARK: - The ship

export function buildEclipse(THREE) {
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0xffffff, { map: hullSheet(THREE), metalness: 0.2, roughness: 0.6 }),
    grey: mat('Grey', 0x47484c),
    pale: mat('Pale', 0x65666a),
    dark: mat('Dark', 0x2b2c30, { roughness: 0.6 }),
    black: mat('Black', 0x0d0e10, { metalness: 0.1, roughness: 0.8 }),
    steel: mat('Steel', 0x8b8d90, { metalness: 0.65, roughness: 0.38 }),
    metal: mat('Metal', 0x4c4e52, { metalness: 0.6, roughness: 0.42 }),
    red: mat('Red', 0x571b1a, { roughness: 0.5 }),
    seat: mat('Seat', 0x24201c, { metalness: 0.05, roughness: 0.85 }),
    glass: mat('Glass', 0x7d3207, { metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
    screen: mat('Screen', 0x2c8f78, { emissive: 0x1ba88a, emissiveIntensity: 0.8 }),
    legGrey: mat('LegGrey', 0x5d5f63, { metalness: 0.45 }),
    legDark: mat('LegDark', 0x26272a),
    legSteel: mat('LegSteel', 0x8b8d90, { metalness: 0.65, roughness: 0.38 }),
    lamp: mat('Accent', 0xff8a3a, { emissive: 0xff6a18, emissiveIntensity: 1.6 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x3a9cff, emissiveIntensity: 1.6 }),
    decal: mat('Decal', 0xffffff, { map: numberSheet(THREE), transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2 }),
  };
  const root = new THREE.Group();
  root.name = 'Eclipse';
  const { soup, shell, box, slab, prism, cylinder, bar, group, skin, lathe } = detailKit(THREE, root);

  /** Flat polygon of 3D points (names of P or coordinates), turned to face `dir`; `holes` in the same plane. */
  const face = (points, dir, material = M.hull, parent = root, holes = []) => {
    const pt = (p) => (typeof p === 'string' ? P[p] : p);
    const outer = points.map(pt), inner = holes.map((h) => h.map(pt)), all = [...outer, ...inner.flat()];
    const drop = [0, 1, 2].reduce((m, i) => (Math.abs(dir[i]) > Math.abs(dir[m]) ? i : m), 0);
    const [u, v] = [0, 1, 2].filter((i) => i !== drop), flat = (p) => new THREE.Vector2(p[u], p[v]);
    const tris = THREE.ShapeUtils.triangulateShape(outer.map(flat), inner.map((h) => h.map(flat))).map((t) => {
      const [a, b, c] = t.map((i) => all[i]);
      const e = [0, 1, 2].map((i) => b[i] - a[i]), f = [0, 1, 2].map((i) => c[i] - a[i]);
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      return n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0 ? [a, c, b] : [a, b, c];
    });
    return soup(tris, material, '', parent, 12);
  };
  const UP = [0, 1, 0], DOWN = [0, -1, 0], OUT = [1, 0, 0], IN = [-1, 0, 0], AFT = [0, 0, -1], FORE = [0, 0, 1];
  /** Rail along a list of points. */
  const rail = (points, w, h, material, parent) => { for (let i = 0; i + 1 < points.length; i++) bar(typeof points[i] === 'string' ? P[points[i]] : points[i], typeof points[i + 1] === 'string' ? P[points[i + 1]] : points[i + 1], w, h, material, { parent }); };
  /** Duct seen from its mouth: walls toward a smaller polygon, faced to the inside. */
  const duct = (mouth, end, parent, material = M.dark, back = M.black) => {
    const c = [0, 1, 2].map((i) => [...mouth, ...end].reduce((s, p) => s + p[i], 0) / (mouth.length + end.length));
    mouth.forEach((a, i) => {
      const j = (i + 1) % mouth.length, m = [0, 1, 2].map((k) => (a[k] + mouth[j][k] + end[i][k] + end[j][k]) / 4);
      const e = [0, 1, 2].map((k) => mouth[j][k] - a[k]), f = [0, 1, 2].map((k) => end[i][k] - a[k]);
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const s = n.reduce((t, x, k) => t + x * (c[k] - m[k]), 0) < 0;
      const q = [[a, mouth[j], end[j]], [a, end[j], end[i]]];
      soup(s ? q.map(([x, y, z]) => [x, z, y]) : q, material, '', parent, 12);
    });
    face(end, FORE, back, parent);
  };
  const louvres = (n, from, step, size, material, options) => { for (let i = 0; i < n; i++) box(...size, from[0] + step[0] * i, from[1] + step[1] * i, from[2] + step[2] * i, material, options); };

  // Height of the skin, filled in while the port half is built: the plates laid on it ask here.
  const skins = { up: [], down: [] };
  const height = (list, best) => (x, z) => {
    let y = NaN;
    for (const [a, b, c] of list) {
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const h = u * a[1] + v * b[1] + (1 - u - v) * c[1];
      y = Number.isNaN(y) ? h : best(y, h);
    }
    return y;
  };
  const top = height(skins.up, Math.max), bottom = height(skins.down, Math.min);

  for (const side of [1, -1]) {
    const g = group('', 0, 0, 0);
    g.scale.x = side;
    const F = (points, dir, material = M.hull, holes) => {
      const m = face(points, dir, material, g, holes);
      if (side > 0 && Math.abs(dir[1]) === 1 && dir[0] === 0) { const a = m.geometry.attributes.position.array, l = dir[1] > 0 ? skins.up : skins.down; for (let i = 0; i < a.length; i += 9) l.push([0, 3, 6].map((k) => [a[i + k], a[i + k + 1], a[i + k + 2]])); }
      return m;
    };
    const o = { parent: g };

    // MARK: Nose and cheeks
    F(['tip', zero(P.tip), zero(P.capA), 'capA'], UP); F(['tip', 'capA', 'capB', 'c0'], UP); F(['tip', 'c0', 'n1', 'tipLow'], [0.6, -1, 0.2]); F([zero(P.tipLow), 'tipLow', 'n1', zero(P.n1)], DOWN); F(['tip', 'tipLow', zero(P.tipLow), zero(P.tip)], FORE);
    F(['capB', 'g0', 'g1', 'c0'], UP); F(['c0', 'g1', 'g2', 'c1'], UP); F(['c1', 'g2', 'g3', 'c2'], UP);
    F(['capA', 'capB', 'g0', [0, -0.6, 8.92], zero(P.capA)], UP);
    // Cap in front of the windscreen, with its two hooks.
    F([[0, -0.66, 9.3], [0.24, -0.66, 9.3], [0.37, -0.3, 8.52], [0, -0.3, 8.52]], UP); F([[0.24, -0.66, 9.3], [0.37, -0.3, 8.52], [0.47, -0.58, 8.6], [0.36, -0.72, 9.2]], [1, 0.5, 0]); F([[0, -0.3, 8.52], [0.37, -0.3, 8.52], [0.47, -0.62, 8.6], [0, -0.62, 8.6]], AFT, M.dark);
    box(0.02, 0.05, 0.22, 0.13, -0.5, 9.0, M.dark, { ...o, turn: [0.43, 0, 0] });
    // Cheek blades and their lamps; vortex pegs, probes.
    shell([[1.0, 9.2], [1.55, 9.0], [1.9, 8.55], [1.98, 7.8], [1.6, 7.9]], (x, z) => -1.17 + (9 - z) * 0.03, (x, z) => -1.24 + (9 - z) * 0.03, M.grey, { ...o, round: 0.02, cell: 1 });
    bar([1.52, -1.2, 9.04], [1.68, -1.19, 8.86], 0.05, 0.05, M.lamp, o);
    box(0.03, 0.03, 0.4, 1.42, -0.86, 8.4, M.steel, o); bar([0.28, -1.74, 9.12], [0.3, -2.02, 9.0], 0.03, 0.06, M.steel, o); bar([0.42, -1.72, 9.05], [0.46, -1.98, 8.93], 0.03, 0.06, M.metal, o);
    if (side > 0) { cylinder(0.014, 0.6, 0.12, -0.74, 9.75, M.steel, 'z', { ...o, segments: 6 }); cylinder(0.026, 0.16, 0.12, -0.74, 9.45, M.metal, 'z', { ...o, segments: 8 }); }
    for (let i = 0; i < 7; i++) { const t = i / 6; box(0.03, 0.035, 0.05, 0.5 + t * 0.5, -0.57 + t * 0.2, 8.85 - t * 1.05, M.metal, o); }

    // MARK: Inner ramp and intake
    F(['c2', 'g3', 'g4'], UP); F(['c2', 'g4', 'b3', 'mli'], UP); F(['c2', 'mli', 'mlo', 'k0'], UP);
    F(['k0', 'mlo', 'l1'], UP); F(['k0', 'l1', 'c3'], UP); F(['mlo', 'l2', 'l1'], [-1, 0.5, 0]);
    F(['b3', 'mli', 'mi'], FORE); F(['b3', 'mi', 'mt'], [1, 0, 0.6]);
    duct([P.mi, P.mli, P.mlo, P.l2, P.mm, P.mt], [[1.5, 0.45, 0.5], [1.8, 0.2, 0.5], [2.3, 0.2, 0.5], [2.35, 0.5, 0.5], [1.9, 0.72, 0.5], [1.5, 0.72, 0.5]], g);
    // Red lip, pale inner frame.
    rail(['mt', 'mm', 'l2'], 0.13, 0.07, M.red, g); rail(['mm', [1.78, 0.955, 1.55]], 0.2, 0.05, M.red, g); rail(['l2', 'mlo', 'mli', 'mi', 'mt'], 0.07, 0.07, M.pale, g);
    // Back: wall beside the ramp, roof of the back, then shoulder over the intake.
    F(['g4', 'b3', 'mt'], OUT); F(['g4', 'mt', BACK], OUT); F([[0, 0.72, 5.9], [0.7, 0.7, 5.9], 'mt', [0, 0.92, 2.5]], UP);
    F(['mt', 'mm', 'r1'], UP); F(['mm', 'l2', 'l3', 'r1'], UP);
    rail(['c3', 'l1', 'l2', 'l3'], 0.05, 0.045, M.red, g); rail(['c2', 'c3'], 0.07, 0.07, M.red, g);
    rail([[1.09, 0.07, 5.85], [1.16, 0.13, 2.75]], 0.05, 0.05, M.dark, g); for (let i = 0; i < 11; i++) box(0.05, 0.05, 0.09, 1.16, 0.15, 3.6 - i * 0.12, i % 2 ? M.steel : M.dark, o);

    // MARK: Outer ramp and intake
    F(['c3', 'l1', 'p1', 'p0'], UP); F(['l1', 'l2', 'p2', 'p1'], UP); F(['c3', 'p0', 'p4', 'le1'], UP);
    F(['p0', 'p1', 'f2', 'f0'], [1, 0.5, 0]); F(['p1', 'p2', 'u2', 'f2'], [1, 0, 0.3]); F(['f0', 'f2', 'f3', 'f1'], UP); F(['p4', 'f1', 'f3'], [-1, 0.3, 0.3]); F(['p4', 'f3', 'u4'], [-1, 0.3, 0.3]); F(['p4', 'u4', 'p3'], [-1, 0.3, 0.3]); F(['p0', 'f0', 'f1', 'p4'], [0, 1, -0.5]);
    F(['p2', 'u2', 'u3', 'u4', 'p3'], FORE);
    duct([P.f2, P.f3, P.u4, P.u3, P.u2], [[4.05, -0.05, 0], [4.8, -0.1, 0], [4.8, 0.02, 0], [4.25, 0.2, 0], [3.95, 0.2, 0]], g);
    rail(['p0', 'p1', 'p2'], 0.15, 0.05, M.pale, g); rail(['p2', 'p3', 'p4'], 0.08, 0.05, M.pale, g); rail(['f2', 'f3', 'u4', 'u3', 'u2', 'f2'], 0.07, 0.07, M.pale, g);
    rail(['p4', [6.02, 0.02 - 0.1, 0.12]].reverse(), 0.02, 0.02, M.dark, g); rail(['p3', 'q1'], 0.04, 0.035, M.red, g);

    // MARK: Wing seen from above
    F(['l2', 'l3', 'p2'], UP); F(['p2', 'l3', 'e0'], UP); F(['p2', 'e0', 'p3'], UP); F(['p3', 'e0', 'q1'], UP); F(['e0', 'q1', 'q2'], UP);
    F(['e0', 'q2', 't1', 'h4', 'q3', 'e1'], UP); F(['e1', 'e2', 'q3'], UP);
    F(['p4', 'p3', 'q1'], UP); F(['p4', 'q1', 'ape', 'le1'], UP); F(['q1', 'q2', 't1', 'ape'], UP); F(['t1', 'h0', 'h1', 'j1', 'ape'], UP);
    F(['le1', 'ape', 'le2'], UP); F(['ape', 'j1', 'j2', 'a1', 'le2'], UP); F(['j1', 'h1', 'h2', 'j2'], UP);
    F(['a1', 'a2', 'h2t', 'j2'], UP); F(['a2', 'q3', 'h3', 'h2t'], UP); F(['q3', 'h4', 'h3'], UP);
    F(['t1', 'h0', 'h4'], OUT); F(['j2', 'h2', 'h2t'], IN);
    // Leading edge: thick pale nose, then the slope down to the plate.
    const under = (p, d = 0.15) => [p[0] - 0.05, p[1] - d, p[2] - 0.06];
    const LE = [P.c3, P.le1, P.le2];
    for (let i = 0; i < 2; i++) F([LE[i], LE[i + 1], under(LE[i + 1]), under(LE[i])], [0.6, 0, 0.8]);
    rail([[3.86, -0.98, 5.7], [6.52, -1.05, 3.36], [12.0, -1.47, -1.07]], 0.2, 0.05, M.grey, g);
    for (const [x, y, z] of [[3.85, -1.05, 5.86], [6.62, -1.16, 3.42], [12.05, -1.55, -0.95]]) { cylinder(0.03, 0.22, x, y, z + 0.05, M.steel, 'z', { ...o, segments: 6 }); cylinder(0.012, 0.4, x, y, z + 0.3, M.steel, 'z', { ...o, segments: 5 }); }

    // MARK: Wing seen from below
    const low = (x, z) => [x, wingLow(x), z];
    F([under(P.c3), 'k1', 'z1'], DOWN); F([under(P.c3), 'z1', 'w0', under(P.le1)], DOWN); F([under(P.le1), 'w0', 'w1', under(P.le2)], DOWN);
    const w2 = low(11.35, -5.35), w3 = low(4.55, -9.7), w4 = low(4.02, -9.3), w5 = low(4.05, -1.4), hole = [low(6.1, -3.7), low(7.9, -2.35), low(10.65, -4.0), low(7.2, -6.2), low(6.0, -5.05)];
    F(['z1', 'z2', w5, 'w0'], DOWN); F(['w0', 'w1', w2, w3, w4, w5], DOWN, M.hull, [hole]);
    F([under(P.le2), 'w1', w2, [12.03, -1.62, -5.0]], [1, -1, 0]); F(['le2', under(P.le2), [12.03, -1.62, -5.0], 'a2', 'a1'], OUT, M.dark);
    // Sides: rear edge, tip of the boom, gap beside the body.
    F(['a2', [12.03, -1.62, -5.0], w2], [0.5, 0, -1]); F(['a2', w2, w3, 'e2'], [0.5, 0, -1]); F(['e2', w3, w4, 'e1'], AFT); F(['e0', 'e1', w4, w5], IN); F([w5, 'z2', 'l3', 'e0'], AFT, M.dark);
    // Walls of the opening.
    [['h0', 'h1'], ['h1', 'h2'], ['h2t', 'h3'], ['h3', 'h4'], ['h4', 'h0']].forEach(([a, b], i) => {
      const c = [8, P[a][1], -4.2], m = [c[0] - (P[a][0] + P[b][0]) / 2, 0, c[2] - (P[a][2] + P[b][2]) / 2];
      F([P[a], P[b], hole[(i + 1) % 5], hole[i]], m, M.hull);
    });
    rail([hole[0], hole[1], hole[2], hole[3], hole[4], hole[0]], 0.1, 0.05, M.grey, g);

    // Red rear edge, vents of the arm, slot of the boom, intake hump, landing light.
    rail(['a2', 'q3'], 0.045, 0.05, M.red, g);
    for (let i = 0; i < 3; i++) { const d = i * 0.2; rail([[9.72 - d * 0.15, -1.1, -5.25 - d], [7.2 + d * 0.1, -0.86, -6.83 - d], [5.98, -0.56 - d * 0.02, -5.98 - d]], 0.07, 0.02, i % 2 ? M.dark : M.black, g); }
    const boomY = (x, z) => { const t = (-1.8 - z) / 7.4, s = (x - 3.95) / 2; return (0.45 - 0.65 * s) * (1 - t) + (-0.6 - 0.13 * s) * t; };
    { // Closed bay on the root, louvres, sunk plate at the tail.
      const hump = [[4.85, -1.45], [5.05, -1.55], [5.6, -2.15], [5.6, -3.35], [4.75, -2.95], [4.75, -2.05]];
      skin([hump.map(([x, z]) => [x, boomY(x, z) - 0.05, z]), hump.map(([x, z]) => [5.15 + (x - 5.15) * 0.72, boomY(x, z) + 0.15, -2.45 + (z + 2.45) * 0.72])], M.hull, { parent: g, crease: 15 });
      for (let i = 0; i < 11; i++) { const x = 4.42 + i * 0.128, z = -3.72 - i * 0.075; box(0.085, 0.05, 0.26, x, boomY(x, z) - 0.01, z, M.black, { ...o, turn: [0.12, 0, -0.32] }); }
      const sunk = [[4.2, -5.7], [4.15, -7.0], [4.4, -8.4], [5.25, -8.45], [5.6, -7.15], [5.6, -6.5], [5.3, -6.95], [4.4, -6.4]];
      F(sunk.map(([x, z]) => [x, boomY(x, z) + 0.012, z]), UP, M.dark); F([[4.45, -6.6], [5.25, -7.05], [5.18, -8.35], [4.45, -8.3]].map(([x, z]) => [x, boomY(x, z) + 0.022, z]), UP, M.grey);
      for (let i = 0; i < 9; i++) box(0.14, 0.12, 0.05, 4.2 + i * 0.19, -0.78 - i * 0.017, -9.72 + i * 0.12, M.dark, { ...o, turn: [0, -0.55, 0] });
    }
    // Ball thrusters above and below the wing.
    { const b = group('', 8.08, top(8.08, 1.15), 1.15, g); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(top(7.98, 1.15) - top(8.18, 1.15), 0.2, top(8.08, 1.05) - top(8.08, 1.25)).normalize());
      const t = { parent: b, segments: 18 }; lathe([[0.2, 0.05], [0.26, 0.05], [0.29, 0.0], [0.2, 0.0], [0.2, 0.05]], 0, 0, 0, M.metal, 'y', t); cylinder(0.21, 0.03, 0, 0, 0, M.black, 'y', t); lathe([[0.14, 0.01], [0.14, 0.05], [0.1, 0.05], [0.1, 0.01]], 0, 0, 0, M.steel, 'y', t); cylinder(0.06, 0.07, 0, 0.02, 0, M.dark, 'y', t); }
    lathe([[0.22, -0.03], [0.29, -0.03], [0.31, 0.04], [0.2, 0.04], [0.22, -0.03]], 7.5, wingLow(7.5) - 0.035, 0.55, M.metal, 'y', { ...o, segments: 18 }); cylinder(0.22, 0.03, 7.5, wingLow(7.5) - 0.035, 0.55, M.black, 'y', { ...o, segments: 18 }); cylinder(0.1, 0.05, 7.5, wingLow(7.5) - 0.035 - 0.01, 0.55, M.steel, 'y', { ...o, segments: 12 });
    // Under the root: gun housing, step, hatches, light bars.
    bar([5.3, -1.72, 1.35], [4.35, -1.62, -0.05], 0.62, 0.3, M.grey, o); bar([5.02, -1.86, 0.95], [4.45, -1.8, 0.1], 0.4, 0.1, M.dark, o); bar([6.8, -1.68, 2.25], [5.35, -1.66, 1.4], 0.12, 0.16, M.dark, o); for (const i of [0, 1, 2]) box(0.025, 0.025, 0.55, 4.7 + i * 0.06, -1.9, 0.75 - i * 0.05, M.steel, { ...o, turn: [0, 0.6, 0] });
    const lightBar = (x, y, z, l, parent, up = -1) => { box(0.2, 0.05, l + 0.15, x, y, z, M.dark, { parent, bevel: 0.015 }); box(0.06, 0.05, l, x, y + 0.02 * up, z, M.steel, { parent }); };
    lightBar(4.8, wingLow(4.8), -3.2, 1.7, g); box(0.14, 0.04, 2.0, 5.75, wingLow(5.75) - 0.01, -2.0, M.red, o); box(0.7, 0.03, 0.12, 5.4, wingLow(5.4) - 0.01, -3.1, M.dark, { ...o, turn: [0, 0.6, 0] }); box(0.4, 0.25, 0.35, 11.5, -1.72, -3.0, M.dark, { ...o, bevel: 0.05 });
    for (const [x, y, z] of [[3.6, 0.7, 1.05], [1.28, 1.02, 1.45]]) skin([[[x - 0.02, y, z + 0.12], [x + 0.02, y, z + 0.12], [x + 0.02, y, z - 0.08], [x - 0.02, y, z - 0.08]], [[x - 0.01, y + 0.24, z - 0.08], [x + 0.01, y + 0.24, z - 0.08], [x + 0.01, y + 0.24, z - 0.2], [x - 0.01, y + 0.24, z - 0.2]]], M.dark, o);

    // MARK: Rear body
    F(['r1', 'l3', 's1'], UP); F(['r1', 's1', 's2', 'r2'], UP); F(['l3', 'd1', 's1'], UP); F(['s1', 'd1', 'd2'], UP); F(['s1', 'd2', 'd3', 's2'], UP); F(['s2', 'd3', 'd4'], UP);
    F(['r2', 's2', 'o1'], UP); F(['r2', 'o1', 'r3'], UP); F(['s2', 'd4', 'o2', 'o1'], UP); F(['o2', 'd4', 'd5', [1.95, -0.16, -9.95]], UP);
    F([[3.3, 0.3, -1.8], [3.95, 0.15, -1.8], [3.95, -0.12, -4.4], [3.7, -0.05, -4.6], [3.28, 0.25, -3.4]], UP); F(['l3', 'e0', [3.95, 0.15, -1.8], [3.3, 0.3, -1.8]], AFT, M.dark); 
    // Rim of the deck and its underside.
    const rim = [P.l3, P.d1, P.d2, P.d3, P.d4, P.d5, [1.35, -0.17, -9.97], [1.02, -0.14, -10.2]], down = rim.map(([x, y, z], i) => [x, i ? Math.min(y - 0.16, -0.1) : 0.2, z]);
    for (let i = 0; i + 1 < rim.length; i++) F([rim[i], rim[i + 1], down[i + 1], down[i]], [1, 0, i > 3 ? -1 : -0.1]);
    F([[0, -0.14, -10.2], rim[7], down[7], [0, -0.3, -10.2]], AFT); F([[0, -0.36, -1.8], [3.3, 0.1, -1.8], ...down.slice(1), [0, -0.3, -10.2]], DOWN);
    rail(rim.slice(3), 0.04, 0.1, M.grey, g); bar([1.45, -0.24, -9.98], [1.95, -0.24, -9.98], 0.07, 0.06, M.steel, o);
    // Hinged panels, cooler slot, rails of the back.
    rail([[1.03, 0.93, 2.4], [1.85, 1.06, -1.85], [0.95, 0.72, -7.7], [0.86, 0.39, -8.95]], 0.07, 0.045, M.steel, g); rail([[1.12, 0.92, 2.2], [1.95, 1.03, -1.85], [1.04, 0.69, -7.7]], 0.04, 0.03, M.dark, g);
    rail([[1.6, 0.88, -4.55], [1.46, 0.79, -5.7]].map(([x, y, z]) => [x + 0.4, y - 0.07, z]), 0.24, 0.05, M.black, g); rail([[2.0, 0.83, -4.7], [1.9, 0.76, -5.5]], 0.1, 0.07, M.steel, g);
    rail([[3.02, 0.62, -3.3], [2.76, 0.47, -5.3]], 0.05, 0.05, M.metal, g); rail([[2.76, 0.47, -5.3], [2.52, 0.35, -6.9]], 0.035, 0.035, M.dark, g); for (const [x, y, z] of [[2.94, 0.58, -4.3], [2.8, 0.51, -5.1], [2.62, 0.42, -6.2]]) box(0.12, 0.08, 0.14, x, y, z, M.dark, o);
    bar([3.32, 0.4, -3.6], [3.6, 0.22, -4.45], 0.07, 0.05, M.steel, o);
    // Trench: slope from the rail, floor.
    F(['mt', 'r1', [1.32, 0.78, -1.9], [0.6, 0.86, 1.9]], UP); F([[0, 0.92, 2.5], 'mt', [0.6, 0.86, 1.9], [0, 0.86, 1.9]], UP); F(['r1', 'r2', [0.72, 0.52, -6.9], [1.32, 0.78, -1.9]], UP);
    F([[0, 0.86, 1.9], [0.6, 0.86, 1.9], [0.9, 0.7, 0], [0, 0.7, 0]], UP, M.grey); F([[0, 0.7, 0], [0.9, 0.7, 0], [1.32, 0.78, -1.9], [0.72, 0.52, -6.9], [0, 0.52, -6.9]], UP, M.grey);
    F([[0, 0.72, -7.0], [0.75, 0.72, -7.0], 'r2', [0, 0.7, -7.7]], UP); F([[0, 0.7, -7.7], 'r2', 'r3', [0, 0.38, -8.95]], UP); F([[0, 0.72, -7.0], [0.75, 0.72, -7.0], [0.72, 0.5, -6.9], [0, 0.5, -6.9]], FORE, M.dark);
    // Pipes in front of the plate.
    for (const [x, z0, w] of [[0.05, 1.05, 0.05], [0.14, 1.05, 0.05], [0.3, 0.75, 0.07], [0.44, 0.9, 0.07], [0.62, 1.2, 0.11]]) { bar([x, 0.86, -0.2], [x + (x > 0.5 ? -0.03 : 0), 0.8, z0], w, w * 1.3, x > 0.5 ? M.grey : M.metal, o); }
    bar([0.72, 0.86, 1.3], [1.12, 0.84, -0.9], 0.13, 0.12, M.dark, o); rail([[0.28, 0.6, -6.3], [0.28, 0.58, -6.95]], 0.13, 0.1, M.metal, g);

    // MARK: Engine under the lip
    F([[0, 0.34, -8.94], 'r3', [0.86, 0.26, -8.4], [0, 0.26, -8.4]], DOWN, M.dark); F(['r3', 'o1', [1.6, 0.26, -8.3], [0.86, 0.26, -8.4]], DOWN, M.dark);
    F([[0, 0.28, -8.38], [1.68, 0.28, -8.38], [1.9, -0.1, -8.38], [0, -0.1, -8.38]], AFT, M.black); F(['o1', 'o2', [1.95, -0.08, -8.38], [1.68, 0.3, -8.3]], IN, M.dark);
    F([[0, -0.03, -8.38], [1.95, -0.03, -8.38], [1.95, -0.08, -8.9], [1.95, -0.16, -9.95], [1.35, -0.16, -9.97], [1.02, -0.13, -10.2], [0, -0.13, -10.2]], UP, M.grey);
    cylinder(0.1, 1.15, 1.02, 0.12, -8.55, M.metal, 'x', { ...o, segments: 14 }); cylinder(0.085, 0.9, 1.02, 0.12, -8.59, M.glow, 'x', { ...o, segments: 14 }); for (const x of [0.5, 1.56]) box(0.14, 0.2, 0.18, x, 0.12, -8.58, M.metal, { ...o, bevel: 0.03 });
    box(0.95, 0.02, 0.04, 1.05, 0.255, -8.62, M.glow, o); box(0.42, 0.1, 0.1, 0.2, 0.12, -8.6, M.metal, o); louvres(4, [0.08, 0.02, -8.75], [0.16, 0, 0], [0.09, 0.07, 0.1], M.grey, o); louvres(4, [0.08, 0.24, -8.8], [0.16, 0, 0], [0.09, 0.05, 0.1], M.grey, o);
    for (const [x, z0, z1] of [[0.05, -9.2, -9.55], [0.05, -9.62, -10.0], [0.24, -9.05, -9.7], [0.43, -9.05, -9.7]]) box(0.055, 0.03, z0 - z1, x, -0.07 - (-9 - (z0 + z1) / 2) * 0.05, (z0 + z1) / 2, M.steel, { ...o, turn: [-0.06, 0, 0] });
    rail([[1.72, 0.32, -8.22], [1.97, -0.06, -8.92]], 0.06, 0.06, M.steel, g);

    // MARK: Belly
    F([zero(P.n1), 'n1', 'n2', zero(P.n2)], DOWN); F([zero(P.n2), 'n2', 'n3', zero(P.n3)], DOWN); F(['c0', 'c1', 'n2', 'n1'], DOWN); F(['c1', 'c2', 'n3', 'n2'], DOWN); F(['c2', 'k1', 'n3'], DOWN); F(['c2', 'c3', under(P.c3), 'k1'], DOWN);
    F([zero(P.n3), 'n3', 'v0', [0, -1.94, 3.9]], DOWN); F(['n3', 'k1', 'v0'], DOWN); F(['k1', 'y0', 'v0'], DOWN); F(['k1', 'z1', 'y0'], DOWN); F(['z1', 'z2', 'y0'], DOWN); F(['y0', 'z2', 'z3', 'y2'], DOWN);
    F([[0, -1.94, 3.9], 'v0', [0, -2.42, 2.3]], DOWN); F(['v0', 'v1', [0, -2.42, 2.3]], DOWN); F(['v0', 'y0', 'v1'], [-1, -0.5, 0]);
    // The torpedo bay: three ridges, doors parted along the keel and hinged beside the outer ones.
    F([[0, -2.42, 2.3], 'v1', 'v2', [0, -2.38, -7.2]], DOWN); F(['v1', 'y0', 'y2', 'v2'], [-1, -0.8, 0]);
    box(0.03, 0.05, 9.2, 0.015, -2.4, -2.45, M.dark, o); box(0.1, 0.06, 3.2, 0.02, -2.43, -1.9, M.steel, { ...o, bevel: 0.02 }); for (const z of [1.2, -1.2, -3.6, -6.0]) box(0.05, 0.04, 0.4, 1.655, -2.3, z, M.metal, o);
    bar([1.0, -1.83, 1.85], [1.0, -1.81, -7.0], 0.05, 0.03, M.dark, o);
    // Rear face of the bay, three chevron steps.
    const step = (z, k, v, y, w, u) => [[0, k, z], [1.0, v, z], [1.55, y, z], [2.05, w, z], [2.05, u, z]];
    const steps = [[[0, -2.38, -7.2], P.v2, P.y2, P.z3, [2.08, -0.9, -8.0]], step(-8.1, -1.98, -1.62, -1.92, -1.45, -0.7), step(-8.32, -1.52, -1.2, -1.05, -1.0, -0.6)];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) F([steps[i][j], steps[i][j + 1], steps[i + 1][j + 1], steps[i + 1][j]], j === 3 ? OUT : [0, -0.6, -0.8]);
    F([[0, -1.5, -8.34], [1.4, -1.02, -8.34], [1.4, -0.92, -8.42], [0, -1.4, -8.42]], [0, 1, -1], M.steel); F([[0, -1.4, -8.4], [1.4, -0.92, -8.4], [2.05, -1.2, -8.36], [2.05, -0.7, -8.4], [1.38, -0.46, -8.5], [0, -0.96, -8.5]], AFT); F([[0, -1.55, -8.3], [1.0, -1.25, -8.3], [2.05, -1.45, -8.3], [2.05, -1.1, -8.3], [1.4, -0.9, -8.3], [0, -1.35, -8.3]], AFT);
    F([[0, -0.96, -8.5], [1.38, -0.46, -8.5], [1.38, -0.4, -8.38], [0, -0.88, -8.38]], [0, 1, -0.3], M.steel); F([[0, -0.9, -8.4], [1.38, -0.42, -8.4], [2.05, -0.68, -8.4], [2.05, -0.3, -8.4], [0, -0.3, -8.4]], AFT, M.dark);
    // Wall between the belly and the deck, blade along its foot, pale post.
    F(['z2', 'z3', [2.08, -0.3, -8.3], [3.4, -0.15, -1.8]], OUT, M.dark); rail(['z2', [3.0, -1.52, -3.4], [2.1, -1.6, -8.6]], 0.16, 0.09, M.grey, g); box(0.1, 0.95, 0.14, 2.12, -0.8, -8.4, M.steel, { ...o, bevel: 0.02 });
    F([[3.35, -0.9, -2.5], [2.95, -0.95, -7.2], [2.3, -1.4, -7.9], [3.05, -1.48, -3]], [1, 1, 0], M.grey); rail([[3.32, -0.88, -2.8], [2.75, -1.0, -7.4]], 0.05, 0.05, M.red, g); for (const z of [-6.2, -7.2]) box(0.3, 0.16, 0.5, 2.62, -1.22, z, M.metal, { ...o, bevel: 0.03 });
    bar([3.2, -0.3, -7.6], [3.2, -0.62, -7.75], 0.45, 0.3, M.dark, o);

    // MARK: Raised panels, on both faces
    for (const p of [
      [[1.5, 1.55], [2.2, 1.35], [2.7, -0.5], [2.0, -0.62], [1.5, 0.7]], [[2.02, -0.78], [2.85, -0.72], [3.15, -1.9], [2.95, -3.2], [2.55, -4.45], [1.92, -4.45], [1.75, -3.9], [2.1, -1.95]],
      [[1.5, -4.6], [2.52, -4.6], [2.62, -5.6], [2.35, -6.5], [1.35, -6.35]], [[3.16, -3.8], [3.6, -4.95], [3.36, -6.9], [2.98, -7.32], [2.7, -6.9], [2.97, -5.5]], [[1.45, 4.9], [1.95, 4.8], [1.85, 3.9], [1.35, 3.75]],
      [[2.65, 6.2], [3.2, 5.65], [2.85, 4.85], [2.4, 4.85], [2.55, 5.5]], [[6.4, -0.35], [7.6, -0.55], [6.4, -1.7]], [[10.7, -0.35], [11.7, -1.2], [11.7, -2.75], [10.9, -2.95], [9.7, -1.5]], [[11.55, -3.75], [11.75, -4.8], [10.1, -5.85], [10.4, -4.8]],
      [[2.15, -8.4], [3.0, -8.4], [2.1, -9.7]], [[1.1, 8.65], [1.5, 8.3], [1.75, 7.95], [1.1, 7.95]], [[1.2, 6.85], [2.2, 6.75], [1.45, 5.6], [1.2, 5.6]], [[4.45, -0.5], [5.6, -0.55], [5.6, -1.3], [4.7, -1.1]],
    ]) shell(p, (x, z) => (top(x, z) || 0) + 0.028, (x, z) => (top(x, z) || 0) - 0.01, M.hull, { ...o, round: 0.014, cell: 0.45, crease: 14 });
    for (const p of [
      [[4.25, 3.85], [5.6, 2.75], [4.4, 2.15], [3.0, 4.35]], [[2.6, 4.2], [3.6, 1.95], [2.3, 1.55], [2.1, 3.3]], [[3.2, 1.5], [3.3, -0.2], [2.4, -1.6], [2.1, 1.0]], [[2.95, -1.0], [2.65, -3.9], [2.1, -5.6], [2.1, -1.9]],
      [[4.95, -0.65], [5.8, -0.65], [5.8, -5.5], [4.95, -5.5]], [[7.2, 1.35], [10.7, -1.45], [10.7, -3.0], [7.9, -1.15], [6.45, -2.4], [6.45, 0.3]], [[9.9, -5.3], [7.1, -7.1], [5.6, -6.2], [5.6, -7.6], [6.2, -8.1], [10.2, -5.6]], [[1.0, 7.4], [1.8, 7.0], [1.5, 5.9], [0.8, 6.5]],
    ]) shell(p, (x, z) => (bottom(x, z) || 0) + 0.01, (x, z) => (bottom(x, z) || 0) - 0.03, M.hull, { ...o, round: 0.014, cell: 0.45, crease: 14 });
    rail(['w0', 'w1', w2, w3, w4, w5, 'w0'], 0.09, 0.05, M.grey, g);
    { // Hollow of the rear edge.
      const q = (x, y) => [x + 0.012, y, -9.93 + (x - 4.45) * 0.638 - 0.02], t = (x) => -0.85 - (x - 5.95) * 0.092, b = (x) => wingLow(x) + 0.14;
      F([q(6.6, t(6.6)), q(11.6, t(11.6)), q(11.0, b(11)), q(6.9, b(6.9))], [0.5, 0, -1], M.dark); rail([q(6.6, t(6.6)), q(11.6, t(11.6)), q(11.0, b(11)), q(6.9, b(6.9)), q(6.6, t(6.6))], 0.05, 0.05, M.pale, g);
    }

    // MARK: Hinge of the folding wing
    for (const [a, l] of [[-1.7, 0.9], [-3.3, 1.5], [-4.6, 0.6]]) { box(0.3, 0.16, l, 11.87, -1.6, a, M.dark, { ...o, bevel: 0.04 }); cylinder(0.05, l * 0.8, 12.03, -1.53, a, M.steel, 'z', { ...o, segments: 10 }); }

    // MARK: Hull number on the back
    { const n = SIDE_NO, q = (y, z) => [planeX([P.g4, P.mt, BACK], y, z) + 0.012, y, z]; F([q(n.y, n.z + n.w / 2), q(n.y, n.z - n.w / 2), q(n.y + n.h, n.z - n.w / 2), q(n.y + n.h, n.z + n.w / 2)], OUT, M.decal); }
  }

  // MARK: Along the axis: roof fittings, cover plate, armour
  box(0.9, 0.05, 0.07, 0, 0.72, 5.45, M.dark, { bevel: 0.01 }); for (let i = 0; i < 6; i++) box(0.055, 0.09, 0.42, -0.29 + i * 0.116, 0.76, 5.15, M.metal);
  for (const x of [-0.48, 0.48]) box(0.09, 0.07, 0.36, x, 0.75, 5.3, M.dark);
  skin([[[-0.42, 4.85], [0.42, 4.85], [0.5, 4.6], [0.52, 3.7], [0.3, 3.15], [-0.3, 3.15], [-0.52, 3.7], [-0.5, 4.6]].map(([x, z]) => [x, 0.72 + (5.9 - z) * 0.058, z]), [[-0.38, 4.75], [0.38, 4.75], [0.42, 4.5], [0.42, 3.75], [0.24, 3.25], [-0.24, 3.25], [-0.42, 3.75], [-0.42, 4.5]].map(([x, z]) => [x, 0.84 + (5.9 - z) * 0.05, z])], M.hull, { crease: 20 });
  box(0.42, 0.03, 1.2, 0, 0.945, 4.0, M.grey, { bevel: 0.01, turn: [0.05, 0, 0] });
  box(0.5, 0.1, 0.75, 0, 0.92, 2.65, M.grey, { bevel: 0.03 }); box(0.3, 0.12, 0.6, 0, 0.92, 2.1, M.grey, { bevel: 0.04 }); cylinder(0.11, 0.3, 0, 0.92, 1.7, M.metal, 'z', { segments: 10 });
  bar([0, 0.7, 5.9], [0, 0.92, 5.72], 0.03, 0.12, M.dark); box(0.03, 0.03, 0.3, 0, 0.93, 5.78, M.dark);
  { // The hexagonal plate of the back, two layers, with its rams.
    const y = (z) => 1.02 - Math.max(0, -1.9 - z) * 0.052, half = [[0.55, -0.15], [0.78, -0.2], [1.02, -2.9], [0.72, -6.1], [0.6, -6.2]];
    const line = [...half, ...half.map(([x, z]) => [-x, z]).reverse()];
    shell(line, (x, z) => y(z), (x, z) => y(z) - 0.2, M.hull, { round: 0.03, cell: 1.5 });
    const top = [[0.42, -0.18], [0.72, -2.9], [0.44, -6.1]];
    shell([...top, ...top.map(([x, z]) => [-x, z]).reverse()], (x, z) => y(z) + 0.05, (x, z) => y(z) - 0.02, M.hull, { round: 0.02, cell: 1.5 });
    for (const s of [1, -1]) { bar([s * 0.68, y(-3.7) + 0.02, -3.7], [s * 0.52, y(-5.4) + 0.02, -5.4], 0.12, 0.08, M.metal); bar([s * 0.55, y(-5.1) + 0.03, -5.1], [s * 0.5, y(-5.6) + 0.03, -5.6], 0.14, 0.09, M.dark); bar([s * 0.56, y(-0.3) + 0.01, -0.3], [s * 0.75, y(-2.6) + 0.01, -2.6], 0.05, 0.04, M.dark); }
  }
  shell([[0.5, -7.1], [0.62, -7.9], [0.52, -8.7], [-0.52, -8.7], [-0.62, -7.9], [-0.5, -7.1]], (x, z) => (z > -7.7 ? 0.73 : 0.73 - (-7.7 - z) * 0.26), (x, z) => (z > -7.7 ? 0.66 : 0.66 - (-7.7 - z) * 0.26), M.grey, { round: 0.02, cell: 0.4 });

  // MARK: Cockpit
  for (const s of [1, -1]) {
    const w = group('', 0, 0, 0); w.scale.x = s;
    const sill = ['g0', 'g1', 'g2', 'g3', 'g4'].map((n) => P[n]), foot = [[0.3, -1.1, 8.7], [0.6, -1.1, 8.3], [0.72, -1.1, 7.9], [0.72, -1.1, 7], [0.72, -1.1, 6]];
    for (let i = 0; i < 4; i++) face([sill[i], sill[i + 1], foot[i + 1], foot[i]], IN, M.dark, w);
    face([[0, -1.1, 8.7], ...foot, [0, -1.1, 6]], UP, M.black, w); face([[0, -0.6, 8.92], sill[0], foot[0], [0, -1.1, 8.7]], AFT, M.dark, w);
    face([[0, 0.68, 5.92], [0.68, 0.68, 5.92], [1.02, 0.04, 5.98], [0.72, -1.1, 6], [0, -1.1, 6]], FORE, M.dark, w);
    // Side consoles, sticks, side screens.
    box(0.26, 0.3, 1.5, 0.66, -0.72, 7.25, M.dark, { parent: w, bevel: 0.03 }); box(0.2, 0.02, 0.5, 0.66, -0.56, 7.5, M.metal, { parent: w }); for (let i = 0; i < 5; i++) box(0.03, 0.02, 0.03, 0.6 + (i % 2) * 0.1, -0.545, 7.65 - i * 0.07, i % 2 ? M.screen : M.lamp, { parent: w });
    bar([0.44, -0.6, 7.2], [0.42, -0.4, 7.32], 0.05, 0.06, M.black, { parent: w }); box(0.28, 0.2, 0.03, 0.42, -0.36, 7.86, M.black, { parent: w, turn: [0.35, -0.5 , 0] }); box(0.24, 0.16, 0.01, 0.415, -0.36, 7.84, M.screen, { parent: w, turn: [0.35, -0.5, 0] });
  }
  prism([[-0.5, -0.95], [0.5, -0.95], [0.62, -0.5], [0.4, -0.36], [-0.4, -0.36], [-0.62, -0.5]], 7.95, 8.5, M.dark, { bevel: 0.05 }); box(0.36, 0.22, 0.03, 0, -0.4, 7.94, M.black, { turn: [0.3, 0, 0] }); box(0.31, 0.17, 0.01, 0, -0.4, 7.92, M.screen, { turn: [0.3, 0, 0] });
  box(0.5, 0.16, 0.55, 0, -0.75, 6.95, M.black, { bevel: 0.03 }); box(0.46, 0.1, 0.55, 0, -0.63, 6.98, M.seat, { bevel: 0.04, turn: [-0.12, 0, 0] });
  { const s = group('', 0, -0.62, 6.68); s.rotation.x = -0.2; box(0.54, 0.86, 0.12, 0, 0.4, -0.05, M.black, { parent: s, bevel: 0.04 }); for (let i = 0; i < 4; i++) box(0.4, 0.17, 0.06, 0, 0.13 + i * 0.18, 0.03, M.seat, { parent: s, bevel: 0.02 }); box(0.28, 0.2, 0.1, 0, 0.86, 0, M.seat, { parent: s, bevel: 0.04 }); for (const x of [-0.25, 0.25]) box(0.07, 0.6, 0.16, x, 0.4, 0.04, M.seat, { parent: s, bevel: 0.02 }); }

  // MARK: Canopy: roof, frames and glass, hinged at the rear edge of the roof
  const HINGE = [0, 0.7, 5.9];
  const canopy = group('Canopy', ...HINGE), local = (p) => p.map((v, i) => v - HINGE[i]);
  for (const s of [1, -1]) {
    const c = group('', 0, 0, 0, canopy); c.scale.x = s;
    const F = (pts, dir, m) => face(pts.map((p) => local(typeof p === 'string' ? P[p] : p)), dir, m, c), R = (pts, w, h, m) => rail(pts.map((p) => local(typeof p === 'string' ? P[p] : p)), w, h, m, c);
    const f0 = [0.56, 0.28, 7.45], f1 = [0.64, 0.56, 6.5], f2 = [0.69, 0.7, 5.92], fs = [0.6, 0.12, 7.4], w1 = [0.92, 0.0, 6.42], w0 = [0.68, 0.46, 6.55], v0 = [0.72, 0.48, 6.38], v1 = [0.98, 0.04, 6.28];
    F([[0, 0.3, 7.5], f0, f1, [0, 0.58, 6.5]], UP, M.hull); F([[0, 0.58, 6.5], f1, f2, [0, 0.72, 5.92]], UP, M.hull); F([f0, f1, [0.7, 0.46, 6.5], [0.63, 0.2, 7.4]], OUT, M.hull); F([f1, f2, [0.8, 0.5, 5.92], [0.7, 0.46, 6.5]], OUT, M.hull);
    F([[0, 0.3, 7.5], f0, f1, [0, 0.5, 6.5]].map(([x, y, z]) => [x, y - 0.06, z]), DOWN, M.dark); F([[0, 0.3, 7.5], f0, [0.56, 0.2, 7.44], [0, 0.22, 7.49]], FORE, M.grey);
    box(0.5, 0.12, 0.5, 0.0, 0.42 - 0.7 - 0.12, 6.95 - 5.9, M.black, { parent: c, bevel: 0.03 });
    // Windscreen, side panes, quarter light.
    const base = [0, -0.36, 8.53], baseR = [0.38, -0.36, 8.53];
    F([base, baseR, [0.56, 0.22, 7.46], [0, 0.24, 7.5]], [0, 1, 0.5], M.glass); F([baseR, 'g0', 'g1', 'g2', [0.63, 0.2, 7.4], [0.56, 0.22, 7.46]], [1, 0.5, 0.3], M.glass); F(['g2', 'g3', [0.99, 0.0, 6.45], [0.7, 0.46, 6.5], [0.63, 0.2, 7.4]], OUT, M.glass); F([[0.72, 0.47, 6.38], [1.0, 0.02, 6.3], [1.03, 0.04, 6.0], [0.79, 0.49, 5.94]], OUT, M.glass);
    R([[0.7, 0.47, 6.45], [1.0, 0.01, 6.38]], 0.1, 0.06, M.grey); R([[0.62, 0.23, 7.43], [0.69, 0.47, 6.5], [0.78, 0.5, 5.94], [1.03, 0.05, 5.96]], 0.05, 0.05, M.grey); R(['g0', 'g1', 'g2', 'g3', 'g4'], 0.05, 0.05, M.dark); R([baseR, 'g0'], 0.04, 0.04, M.dark);
    // Small escape frame drawn on the side pane.
    const e = [[0.955, -0.12, 7.35], [0.95, -0.02, 6.62], [0.8, 0.27, 6.68], [0.81, 0.16, 7.12]]; R([...e, e[0]], 0.025, 0.025, M.steel);
    R([[0.4, 0.31, 7.42], [0.42, 0.62, 6.45]], 0.02, 0.02, M.dark); box(0.14, 0.03, 0.06, 0.15, -0.5, 0.9, M.lamp, { parent: c });
  }

  // MARK: Outer wings: they fold up on the ground and carry the main skids
  for (const [name, side] of [['R', 1], ['L', -1]]) {
    const wing = group(`Wing_${name}`, side * PIVOT[0], PIVOT[1], 0);
    const g = group('', 0, 0, 0, wing); g.scale.x = side;
    const o = { parent: g }, S = (outline, top, bottom, material, more = {}) => shell(outline.map(([x, z]) => [x - PIVOT[0], z]), (x, z) => top(x + PIVOT[0], z) - PIVOT[1], (x, z) => bottom(x + PIVOT[0], z) - PIVOT[1], material, { parent: g, round: 0.03, cell: 1.6, crease: 14, ...more });
    const B = (w, h, l, x, y, z, m, more = {}) => box(w, h, l, x - PIVOT[0], y - PIVOT[1], z, m, { ...o, ...more }), L = (pts, w, h, m) => rail(pts.map(([x, y, z]) => [x - PIVOT[0], y - PIVOT[1], z]), w, h, m, g);
    const thin = (x) => 0.2 - Math.max(0, x - 12.1) * 0.017;
    S([[12.12, -1.0], [14.1, -2.42], [18.0, -5.25], [18.12, -5.6], [18.12, -6.75], [17.6, -6.98], [15.65, -7.85], [14.15, -8.65], [11.95, -9.7], [11.45, -9.7], [9.87, -8.65], [9.87, -6.5], [12.12, -5.03]], outerTop, (x) => outerTop(x) - thin(x), M.hull);
    // Trailing fin, tip pod, leading edge fairings, lamp.
    S([[15.65, -7.8], [15.0, -8.75], [14.4, -8.5], [14.3, -8.3], [15.4, -7.7]], (x) => outerTop(x) - 0.05, (x) => outerTop(x) - 0.13, M.grey);
    S([[18.05, -5.5], [18.3, -5.95], [18.25, -6.9], [18.1, -7.15], [17.75, -7.2], [17.62, -6.95], [18.0, -6.6]], (x) => outerTop(x) + 0.05, (x) => outerTop(x) - 0.2, M.grey); L([[18.27, outerTop(18.2) - 0.06, -4.9], [18.27, outerTop(18.2) - 0.06, -7.0]], 0.045, 0.045, M.steel); L([[18.0, outerTop(18) - 0.04, -5.3], [18.2, outerTop(18.2) - 0.04, -5.65]], 0.08, 0.08, M.lamp);
    S([[16.0, -3.82], [16.35, -3.95], [17.55, -4.85], [17.9, -5.25], [17.6, -5.1], [16.0, -3.95]], (x) => outerTop(x) - 0.01, (x) => outerTop(x) - 0.16, M.dark); L([[16.45, outerTop(16.4) - 0.08, -4.0], [17.45, outerTop(17.4) - 0.08, -4.72]], 0.09, 0.08, M.lamp);
    L([[12.25, outerTop(12.2) + 0.01, -1.12], [17.9, outerTop(17.9) + 0.01, -5.24]], 0.16, 0.03, M.grey); L([[12.6, outerTop(12.6) + 0.03, -1.55], [13.7, outerTop(13.7) + 0.03, -2.35]], 0.09, 0.05, M.dark);
    // Pale hinge line, slots of the upper face.
    L([[12.15, outerTop(12.1) + 0.02, -1.9], [12.15, outerTop(12.1) + 0.02, -4.95]], 0.06, 0.05, M.steel); L([[14.2, outerTop(14.2) + 0.015, -3.7], [14.2, outerTop(14.2) + 0.015, -8.2]], 0.05, 0.03, M.steel);
    B(0.2, 0.03, 1.7, 14.68, outerTop(14.68) + 0.01, -6.55, M.dark, { turn: [0, 0, -0.08], bevel: 0.01 }); B(0.07, 0.04, 1.6, 14.7, outerTop(14.7) + 0.02, -6.55, M.steel, { turn: [0, 0, -0.08] });
    // Raised plate of the lobe above, housing of the skid below.
    S([[12.15, -5.15], [13.3, -6.05], [13.35, -8.0], [12.05, -9.45], [11.5, -9.45], [10.05, -8.5], [10.05, -6.6]], (x) => outerTop(x) + 0.05, (x) => outerTop(x) - 0.05, M.hull);
    const depth = (x) => (x < 12.1 ? 0.62 : 0.62 - (x - 12.1) * 0.42);
    S([[13.35, -4.3], [12.12, -5.1], [9.95, -6.52], [9.95, -8.45], [11.45, -9.4], [12.4, -8.55], [13.4, -7.55]], (x) => outerTop(x) - 0.1, (x) => outerTop(x) - depth(x), M.hull, { round: 0.05, cell: 0.8 });
    L([[9.93, outerTop(9.9) - 0.6, -6.55], [9.93, outerTop(9.9) - 0.6, -8.45], [11.45, outerTop(11.4) - 0.6, -9.38]], 0.05, 0.07, M.red);
    for (const [x, z, y] of [[14.65, -6.75, outerTop(14.65) - thin(14.65)], [12.65, -6.95, outerTop(12.65) - depth(12.65)]]) { B(0.2, 0.05, 1.8, x, y, z, M.dark, { bevel: 0.015 }); B(0.07, 0.05, 1.65, x, y - 0.02, z, M.steel); }
    // Links of the fold, inside the inner wing in flight.
    B(0.5, 0.1, 3.3, 11.86, -1.54, -3.0, M.metal, { bevel: 0.03 }); for (const z of [-1.95, -4.05]) B(0.26, 0.12, 0.42, 11.88, -1.54, z, M.black, { bevel: 0.02 });
    for (const [z, l] of [[-1.7, 0.6], [-3.3, 1.1], [-4.6, 0.4]]) { cylinder(0.07, l * 0.7, 0, -0.5, z, M.metal, 'z', { ...o, segments: 10 }); }
    { const n = WING_NO, q = (x, z) => [x - PIVOT[0], outerTop(x) - PIVOT[1] + 0.012, z]; face([q(n.x, n.z - n.w / 2), q(n.x, n.z + n.w / 2), q(n.x + n.h, n.z + n.w / 2), q(n.x + n.h, n.z - n.w / 2)], UP, M.decal, g); }

    // Main skid. Built as on the ground: once the wing is up, −x (port side) points down.
    const GX = 10.7, GY = -1.62;
    const gear = group(`Gear_${name}`, side * (GX - PIVOT[0]), GY - PIVOT[1], 0, wing), h = group('', 0, 0, 0, gear); h.scale.x = side;
    const p = { parent: h }, foot = PIVOT[0] + (GROUND - PIVOT[1]) - GX + 0.057; // where the ground will be, once wing and leg are plumb
    slab([[-4.98, -0.14], [-5.3, 0.0], [-5.5, 0.03], [-8.3, 0.03], [-8.62, -0.05], [-8.5, -0.1], [-5.3, -0.1]].map(([z, y]) => [z, y]), -0.17, 0.17, M.legDark, p).rotation.z = Math.PI / 2;
    h.children.at(-1).position.x = foot + 0.01;
    box(0.1, 0.26, 2.9, foot + 0.14, 0, -6.95, M.legGrey, { ...p, bevel: 0.03 });
    box(0.26, 0.24, 0.7, foot + 0.27, 0, -5.8, M.legGrey, { ...p, bevel: 0.06 }); box(0.22, 0.24, 0.9, foot + 0.24, 0, -7.6, M.legGrey, { ...p, bevel: 0.05 });
    bar([foot + 0.3, 0, -5.75], [-0.48, 0, -5.9], 0.24, 0.22, M.legGrey, p); bar([-0.52, 0, -5.88], [0.1, 0, -6.75], 0.26, 0.24, M.legSteel, p); cylinder(0.15, 0.34, -0.5, 0, -5.9, M.legDark, 'y', { ...p, segments: 14 }); box(0.14, 0.34, 0.34, -0.46, 0, -5.66, M.legDark, { ...p, bevel: 0.03 });
    bar([foot + 0.28, 0.05, -7.4], [-0.1, 0.03, -6.9], 0.18, 0.18, M.legGrey, p); bar([foot + 0.2, -0.09, -6.1], [-0.25, -0.08, -6.6], 0.06, 0.06, M.legSteel, p); bar([foot + 0.3, 0, -7.9], [-0.02, 0, -7.05], 0.08, 0.08, M.legSteel, p); cylinder(0.13, 0.5, 0.02, 0, -6.85, M.legGrey, 'z', { ...p, segments: 12 });
  }

  // MARK: Nose leg: the leg swings down from the front, its skid stays level
  const LEG = [0, -1.45, 3.55];
  const leg = group('Gear_F', ...LEG), n = { parent: leg };
  const ankle = GROUND + 0.42 - LEG[1];
  for (const s of [1, -1]) { bar([s * 0.12, 0, 0.32], [s * 0.1, -0.62, 0.28], 0.13, 0.17, M.legGrey, n); bar([s * 0.1, -0.62, 0.28], [s * 0.12, ankle, 0.12], 0.09, 0.14, M.legGrey, n); bar([s * 0.12, 0, -0.22], [s * 0.1, -0.7, -0.15], 0.1, 0.13, M.legGrey, n); bar([s * 0.1, -0.7, -0.15], [s * 0.12, ankle, -0.05], 0.07, 0.11, M.legSteel, n); }
  box(0.34, 0.24, 0.9, 0, -0.72, 0.08, M.legDark, { ...n, bevel: 0.05 }); box(0.26, 0.1, 0.26, 0, -0.64, -0.42, M.legDark, { ...n, bevel: 0.03 }); cylinder(0.08, 0.36, 0, -0.62, 0.28, M.legSteel, 'x', { ...n, segments: 12 }); cylinder(0.1, 0.4, 0, 0, 0.05, M.legGrey, 'x', { ...n, segments: 12 }); cylinder(0.08, 0.7, 0, -0.5, 0.05, M.legSteel, 'y', { ...n, segments: 12 });
  const shoe = group('Skid_F', 0, ankle, 0.04, leg), q = { parent: shoe }, sole = GROUND - LEG[1] - ankle;
  slab([[1.45, sole + 0.14], [1.2, sole], [-1.25, sole], [-1.4, sole + 0.08], [-1.35, sole + 0.12], [1.3, sole + 0.12]], -0.24, 0.24, M.legDark, q);
  slab([[0.9, sole + 0.1], [0.55, sole + 0.3], [0.25, sole + 0.46], [-0.3, sole + 0.46], [-0.6, sole + 0.24], [-1.0, sole + 0.2], [-1.05, sole + 0.1]], -0.13, 0.13, M.legGrey, { ...q, bevel: 0.03 }); cylinder(0.08, 0.34, 0, 0, 0, M.legSteel, 'x', { ...q, segments: 12 });
  // Its door: the keel panel ahead of the leg, let down at the front.
  const door = group('GearDoor_F', 0, -2.0, 5.95);
  for (const s of [1, -1]) {
    const c = group('', 0, 0, 0, door); c.scale.x = s;
    const low = [[0, -1.94, 7.75], [0.42, -1.94, 7.75], [0.85, -1.75, 7.5], [0.95, -1.88, 6.35], [0.5, -2.12, 6.55], [0, -2.12, 6.55]].map(([x, y, z]) => [x, y - 0.02 + 2.0, z - 5.95]), up = low.map(([x, y, z]) => [x, y + 0.07, z]);
    face(low.slice(1, 5), DOWN, M.hull, c); face([low[0], low[1], low[4], low[5]], DOWN, M.hull, c); face(up.slice(1, 5), UP, M.dark, c); face([up[0], up[1], up[4], up[5]], UP, M.dark, c);
    for (let i = 0; i < 5; i++) if (i !== 5) face([low[i], low[i + 1], up[i + 1], up[i]], [[0, 0, 1], [0.6, 0, 1], [1, 0, 0], [0.5, 0, -1], [0, 0, -1]][i], M.grey, c);
    bar([0.3, -0.02, 0.6], [0.24, 0.06, -0.02], 0.07, 0.07, M.steel, { parent: c });
  }

  bake(THREE, root, {
    moving: ['Canopy', 'Wing_R', 'Wing_L', 'Gear_R', 'Gear_L', 'Gear_F', 'Skid_F', 'GearDoor_F'],
    keep: (x, y, z) => Math.abs(x) < 1.1 && z > 5.9 && z < 8.95 && y < 0.7 && y > -1.15,
    noShadow: ['Glass', 'Accent', 'Screen', 'Decal', 'EngineGlow', 'LegGrey', 'LegDark', 'LegSteel'],
    maxEdge: 1.1,
    uv: (material, p, m) => {
      const l = Math.hypot(...m) || 1, up = m[1] / l;
      if (material.name === 'Decal') return decalUV(p);
      if (material.name !== 'Hull') return PLAIN;
      const x = Math.abs(p[0]);
      if (up > 0.35) return toUV(topPx(x, p[2]));
      if (up < -0.35) return toUV(belowPx(x, p[2]));
      return Math.abs(m[2] / l) > 0.8 ? PLAIN : toUV(sidePx(p[1], p[2]));
    },
  });
  // Back to flight: skids folded into the outer wings, nose leg laid forward with its skid level.
  for (const [name, side] of [['R', 1], ['L', -1]]) root.getObjectByName(`Gear_${name}`).rotation.z = side * STOW.main;
  root.getObjectByName('Gear_F').rotation.x = STOW.nose;
  root.getObjectByName('Skid_F').rotation.x = -STOW.nose;
  return root;
}
/** Turns that fold the skids; the .json gives the opposite ones. */
const STOW = { main: (174.5 * Math.PI) / 180, nose: (-97 * Math.PI) / 180 };
