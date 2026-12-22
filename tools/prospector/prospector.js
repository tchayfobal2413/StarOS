// Original MISC Prospector, modelled by hand from public reference views (above, below, side, front,
// rear, isometric, landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and
// textures are drawn here, and the maker's logo is left out.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 25.9 × 15.9 × 7.05 m landed.
// Named nodes for the app: "Ramp" (airlock door on the port side, hinged at its front edge),
// "Gear_RF/LF" (the two halves of the single nose skid), "Gear_RB/LB" (rear skids), "Foot_*" (kept
// level), "GearDoor_R/L" (rear bays), "Nacelle_R/L" and "Duct_R/L" (point down for landing), and
// "OrePod_*". Materials named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, clamp } from '../asgard/detail.js';

// Every outline is written in metres from measures of the reference views: 125.6 px a metre from
// above, 132 from the side, 190 from the front, corrected for perspective. z = 0 amidships.

/** Smooth function through [[x, y]…]. */
function spline(points) {
  const p = [...points].sort((a, b) => a[0] - b[0]), n = p.length;
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0;
    while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, u = 1 - t;
    return u * u * (1 + 2 * t) * p[i][1] + t * u * u * h * m[i] + t * t * (3 - 2 * t) * p[i + 1][1] - t * t * u * h * m[i + 1];
  };
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// Cabin: half width at the seam, height of the seam, height of the roof beside its spine.
const CW = spline([[12.4, 0.05], [12.36, 0.4], [12.25, 0.78], [12.07, 1.18], [11.67, 1.56], [11.1, 1.83], [10.45, 2.05], [9.5, 2.21], [8.36, 2.32], [6.68, 2.5], [4.5, 2.58], [2.6, 2.6]]);
const CS = spline([[12.4, 0.95], [11.9, 1.0], [10.7, 1.14], [9.9, 1.28], [9.2, 1.36], [5.8, 1.36], [2.6, 1.36]]);
const CT = spline([[12.4, 0.98], [12.25, 1.09], [12.07, 1.18], [11.67, 1.36], [11.1, 1.55], [10.1, 1.84], [9, 2.12], [8.2, 2.26], [6.6, 2.46], [5.2, 2.52], [4, 2.45], [2.6, 2.3]]);
const roofY = (x, z) => CS(z) + (CT(z) - CS(z)) * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / CW(z)), 2.3)), 1 / 2.3);

// Rear hull: half width, top, bottom, flat height of the sides.
const RW = spline([[-3.2, 2.7], [-3.6, 3.35], [-4, 3.82], [-5, 3.93], [-7.2, 3.9], [-8.1, 3.62], [-9.4, 3.22], [-10.5, 2.86], [-11.65, 2.44], [-12.6, 1.95]]);
const RT = spline([[-3.2, 1.1], [-4, 1.36], [-6, 1.5], [-8.5, 1.42], [-9.9, 1.12], [-12.2, 0.73], [-12.6, 0.66]]);
const RB = spline([[-3.2, -2.25], [-4.3, -2.2], [-6.9, -1.98], [-8.1, -1.87], [-9.5, -1.62], [-11.9, -1.0], [-12.6, -0.8]]);
const RE = spline([[-3.2, 0.5], [-7, 0.6], [-9, 0.22], [-12.6, 0.12]]);
const RN = spline([[-3.2, 2.6], [-4.4, 3.4], [-7, 3.2], [-9, 2.4], [-12.6, 2.2]]);
const bodyY = (x, z, up) => {
  const e = RE(z), k = Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / RW(z)), RN(z))), 1 / RN(z));
  return up ? e + (RT(z) - e) * k : -e + (RB(z) + e) * k;
};
// Dorsal exhaust fairing.
const FW = spline([[-4.2, 2.3], [-5.1, 2.42], [-7.1, 2.36], [-8, 2.28], [-8.7, 2.12], [-10.75, 1.7], [-12.25, 1.43]]);
const FT = spline([[-4.2, 2.34], [-5.4, 2.34], [-6.9, 2.2], [-9, 2.08], [-10.5, 1.92], [-12.25, 1.8]]);
const FB = spline([[-4.2, 0.8], [-8.3, 0.9], [-9.2, 1.32], [-10.5, 1.28], [-12.25, 1.28]]);

// MARK: - Markings: one grey sheet (seams, rivets, wear) that every painted metal multiplies

const SHEET = 2048, K = 77, FRONT = 13.25;
const SIDE = 615, BELOW = 1135;
const sheetAbove = (x, z) => [((FRONT - z) * K) / SHEET, 1 - (Math.min(Math.abs(x), 7.8) * K + 2) / SHEET];
const sheetSide = (y, z) => [((FRONT - z) * K) / SHEET, 1 - (SIDE + clamp(3.25 - y, 0.02, 6.6) * K) / SHEET];
const sheetBelow = (x, z) => [((FRONT - z) * K) / SHEET, 1 - (BELOW + Math.min(Math.abs(x), 7.8) * K + 2) / SHEET];
const sheetPlain = (x, y) => [(((x * 0.37 + 9) % 1) * 1500 + 200) / SHEET, 1 - (1790 + clamp((y + 4) / 8) * 200) / SHEET];

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  let seed = 11;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = '#d6d7d8';
  g.fillRect(0, 0, SHEET, SHEET);
  // Bare metal: soft clouds, darker stains, then scratches.
  for (let i = 0; i < 900; i++) {
    const x = rnd() * SHEET, y = rnd() * SHEET, r = 14 + rnd() * 80, light = rnd() < 0.5;
    const c = g.createRadialGradient(x, y, 0, x, y, r), a = 0.07 + rnd() * 0.17;
    c.addColorStop(0, light ? `rgba(255,255,255,${a})` : `rgba(52,50,48,${a})`);
    c.addColorStop(1, light ? 'rgba(255,255,255,0)' : 'rgba(52,50,48,0)');
    g.fillStyle = c;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = rnd() < 0.6 ? `rgba(48,46,44,${0.04 + rnd() * 0.12})` : `rgba(255,255,255,${0.05 + rnd() * 0.14})`;
    const x = rnd() * SHEET, y = rnd() * SHEET;
    for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 34, y + (rnd() - 0.5) * 12, 1 + rnd() * 6, 0.6 + rnd() * 2, (rnd() - 0.5) * 0.9, 0, 7); g.fill(); }
  }
  const INK = 'rgba(18,20,23,0.82)';
  const view = { A: (z, x) => [(FRONT - z) * K, x * K], S: (z, y) => [(FRONT - z) * K, SIDE + (3.25 - y) * K], B: (z, x) => [(FRONT - z) * K, BELOW + x * K] };
  const line = (v, p, w = 1.7, color = INK) => {
    const q = p.map((a) => view[v](...a));
    const draw = (dy, width, style) => { g.strokeStyle = style; g.lineWidth = width; g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y + dy) : g.moveTo(x, y + dy))); g.stroke(); };
    draw(1.5, 1, 'rgba(255,255,255,0.5)');
    draw(0, w, color);
  };
  const dots = (v, p, off = 0.06, step = 0.13) => {
    p.slice(1).forEach((b, i) => {
      const a = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)), ox = (-(b[1] - a[1]) / l) * off, oy = ((b[0] - a[0]) / l) * off;
      for (let k = 0; k < n; k++) {
        const [x, y] = view[v](a[0] + ((b[0] - a[0]) * k) / n + ox, a[1] + ((b[1] - a[1]) * k) / n + oy);
        g.fillStyle = 'rgba(18,20,23,0.62)'; g.beginPath(); g.arc(x, y, 1.05, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x - 0.4, y - 1.6, 0.8, 0.8);
      }
    });
  };
  /** A seam with rivets on one side, or on both. */
  const seam = (v, p, both = false, w) => { line(v, p, w); dots(v, p, 0.065); if (both) dots(v, p, -0.065); };
  const hatch = (v, z, x, l, h, color = '#33363a') => { const [a, b] = view[v](z, x); g.fillStyle = color; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.roundRect(a, b - h * K, l * K, h * K, 3); g.fill(); g.stroke(); };

  // From above: roof.
  seam('A', [[12.17, 0.45], [10.15, 0.88], [8.42, 0.86], [6.58, 1.2], [4.67, 1.29], [2.6, 0.95]]);
  seam('A', [[12.25, 0.75], [11.4, 0.98], [10.2, 1.1], [9.5, 1.12]]);
  for (const z of [10.45, 10.15, 8.36, 5.1, 4.85]) seam('A', [[z, CW(z)], [z - 0.05, 0.88 + (z < 8 ? 0.35 : 0)]], z === 8.36);
  for (const z of [7.4, 6.45, 3.9]) dots('A', [[z, 2.5], [z, 1.3]]);
  seam('A', [[8.36, 1.42], [6.8, 1.45], [4.85, 1.5]]);
  hatch('A', 9.02, 1.42, 0.66, 0.26, '#8b8e91'); for (let i = 0; i < 6; i++) hatch('A', 8.95 - i * 0.1, 1.38, 0.05, 0.19);
  // Shoulder and side blocks.
  seam('A', [[6.6, 3.12], [3.4, 3.1]]); seam('A', [[6.6, 2.7], [4.4, 2.68]]); for (const z of [5.95, 5.35, 4.15]) seam('A', [[z, 2.7], [z, 3.5]]);
  hatch('A', 3.86, 3.02, 0.6, 0.34, '#77797c'); for (let i = 0; i < 3; i++) line('A', [[3.8 - i * 0.2, 2.72], [3.6 - i * 0.2, 2.98]], 5, 'rgba(28,30,33,0.7)');
  // Rear hull from above.
  seam('A', [[-3.67, 2.65], [-4.89, 2.92], [-6.56, 2.86], [-8, 2.58], [-8.78, 2.14], [-10.44, 1.87], [-12.3, 1.5]], true);
  seam('A', [[-3.5, 3.42], [-5, 3.42], [-6.4, 3.42], [-8, 3.05], [-9.5, 2.5], [-11.2, 2.05], [-12.3, 1.75]]);
  for (const z of [-4.9, -6.55, -8.6, -10.9]) seam('A', [[z, RW(z)], [z, z < -8 ? 2.1 : 2.9]]);
  seam('A', [[-5.35, 2.9], [-5.35, 3.22], [-6.3, 3.2], [-7.6, 2.95], [-8.5, 2.6]]);
  for (const z of [-7, -7.25, -8.95, -9.1]) seam('A', [[z, 1.45], [z, 2.3 - (z < -8 ? 0.35 : 0)]]);
  seam('A', [[-5.4, 1.45], [-9, 1.45], [-11.5, 1.15], [-12, 1.1]]); seam('A', [[-5.5, 0.52], [-10.5, 0.52]]); seam('A', [[-5.5, 0], [-12.2, 0]], false, 0.8);
  for (const z of [-7.55, -9.65, -11.35, -11.65]) seam('A', [[z, 0], [z, 1.0]]);
  // Tail plate and nacelle bridge.
  line('A', [[-8.12, 3.68], [-10.5, 2.94], [-11.65, 2.52], [-12.77, 1.95]], 2); dots('A', [[-7.3, 3.86], [-12.32, 3.0]]); for (const z of [-9.4, -10.8, -12.4]) line('A', [[z, 3.0], [z, 3.9]]);
  seam('A', [[-4.1, 5.5], [-6.3, 5.5]]); seam('A', [[-4.1, 4.25], [-5.8, 4.25]]); seam('A', [[-4.55, 4.05], [-4.55, 5.5]], true); seam('A', [[-5.45, 4.05], [-5.45, 5.5]], true);
  // Nacelles.
  for (const z of [-5.15, -5.9, -7.9, -8.35]) seam('A', [[z, 6.7], [z, 7.8]], z === -5.15);
  seam('A', [[-5.15, 7.3], [-7.9, 7.3]]); seam('A', [[-5.2, 6.95], [-8.8, 6.95]], true); dots('A', [[-7, 7.0], [-7, 7.75]]);

  // From the side: roof band.
  line('S', [[11.4, 1.18], [9.6, 1.5], [8.17, 1.7], [6.66, 1.72], [4.91, 1.7], [3.7, 1.62]]); dots('S', [[11.4, 1.18], [9.6, 1.5], [8.17, 1.7], [6.66, 1.72], [4.91, 1.7], [3.7, 1.62]], 0.07); dots('S', [[11.4, 1.1], [9.6, 1.42], [6.6, 1.42]], -0.05);
  for (const z of [10.45, 10.12, 8.36, 6.65, 4.9, 4.6]) seam('S', [[z, 1.3], [z - 0.04, 2.2]]);
  // Blue flank.
  line('S', [[10.7, 1.05], [9.5, 1.02], [9.1, 0.7], [9.03, 0.2]], 1.2); line('S', [[9.7, -0.75], [8.9, 0.1], [8.4, 0.14]], 1.2); line('S', [[9.1, -0.02], [10, -0.42]], 1.2);
  dots('S', [[9.03, 0], [9.6, -0.5], [10.4, -0.85]], 0.05, 0.3); dots('S', [[8.6, 1.3], [10.4, 1.05]], 0.05, 0.5); dots('S', [[6.8, 1.28], [5.6, 1.25]], 0.05, 0.35); line('S', [[11, -0.8], [5.8, -0.8]], 1);
  // Sill, belly and chin.
  seam('S', [[11.8, -1.52], [7.84, -1.62], [5.9, -1.66], [2.7, -1.66]], true); for (const z of [11.1, 7.35]) seam('S', [[z, -0.95], [z, -1.6]]);
  for (const z of [7.84, 9.4, 9.1]) line('S', [[z, -1.62], [z, -2.05]]); line('S', [[10.6, -1.85], [7.9, -2.05], [5.5, -2.26], [2.7, -2.26]]); dots('S', [[10.6, -1.85], [7.9, -2.05], [5.5, -2.26]], 0.07);
  for (const z of [8.8, 5.55]) seam('S', [[z, -2.1], [z - 0.05, -3.1]]); seam('S', [[10.4, -2.2], [8.6, -2.33], [6, -2.4], [4.4, -2.38]]);
  // Shoulder block.
  line('S', [[5.28, 0.78], [4.3, 0.78], [3.9, 0.78], [3.9, -1.72], [3, -1.72]]); seam('S', [[3.88, 0.6], [3.88, -1.6]]); for (const a of [2.0, 2.6, 3.4, 4.0, 4.6]) line('S', [[5.28 - Math.cos(a) * 1.08, -0.45 + Math.sin(a) * 1.08], [5.28 - Math.cos(a) * 1.45, -0.45 + Math.sin(a) * 1.45]]);
  // Rear hull flank.
  for (const r of [2.45]) seam('S', steps(-2.6, 2.6, 24).map((a) => [-5.57 + Math.cos(a) * r, Math.sin(a) * r * 0.66]));
  seam('S', [[-3.2, 0.1], [-4, -0.1]]); seam('S', [[-3.2, -1.45], [-6, -1.6], [-9.5, -1.25], [-12, -0.72]], true); seam('S', [[-3.2, -1.05], [-4, -1.1]]);
  for (const z of [-9.6, -10.9, -11.9]) seam('S', [[z, 1.2], [z, 0.2]]); for (const z of [-9.4, -10.8]) seam('S', [[z, -0.2], [z, -1.5]]);
  seam('S', [[-8, 0.62], [-12.1, 0.42]]); seam('S', [[-9, -0.35], [-12.2, -0.3]]); for (const z of [-10.4, -10.55]) line('S', [[z, 1.2], [z, 2.2]]); dots('S', [[-9.2, 2.05], [-12, 1.78]]); dots('S', [[-9.2, 1.35], [-12, 1.32]]);
  // Hoop and ventral pod.
  seam('S', [[-2.75, 1.2], [-3.6, 2.6]]); dots('S', [[-3.2, 1.3], [-4.3, 1.9]]);
  seam('S', [[-3.0, -2.5], [-7.9, -2.05]]); seam('S', [[-3.4, -2.4], [-3.4, -3.3]]); seam('S', [[-4.2, -2.6], [-7.4, -2.3], [-7.4, -2.15]]); line('S', [[-4.2, -2.6], [-4.2, -2.4]]); for (const z of [-5.2, -6.2, -7.35]) line('S', [[z, -2.5], [z, -3.1]]);
  // From below.
  seam('B', [[11.2, 1.12], [9.5, 1.08], [6, 1.02], [4.4, 1.0]], true); seam('B', [[11.8, 1.98], [9, 2.1], [5.65, 2.12], [4.4, 1.0]], true); for (const z of [9.45, 9.1, 7.05]) seam('B', [[z, 1.1], [z, 2.1]]); dots('B', [[10.6, 1.1], [10.6, 2]]); dots('B', [[5.95, 1], [5.95, 2.1]]);
  seam('B', [[5.6, 2.15], [2.7, 2.25]]); seam('B', [[5.6, 2.65], [3.3, 2.7]]); seam('B', [[2.75, 2.2], [3.4, 1.35], [2.6, 0.8]], true, 2.4); seam('B', [[5, 2.2], [5, 3.2]], true); seam('B', [[1.6, 0.9], [1.6, 2]], true);
  for (const z of [8.8, 5.6]) seam('B', [[z, 0], [z - 0.05, 0.95]]); seam('B', [[9.6, 0.55], [5.2, 0.6]]); seam('B', [[4.6, 0.6], [0.9, 0.62]], false, 2.4);
  line('B', [[-6.08, 3.05], [-6.08, 1.45]], 2); seam('B', [[-4.4, 2.78], [-6.1, 2.6], [-8, 2.25]]); dots('B', [[-4.8, 1.5], [-8, 1.46]]);
  line('B', [[-8.38, 0.4], [-8.38, 1.42], [-11.47, 1.03], [-11.47, 0]], 3); line('B', [[-8.38, 0.01], [-11.5, 0.01]], 2.5); dots('B', [[-8.45, 1.38], [-11.4, 1.0]]); seam('B', [[-9.4, 1.4], [-9.4, 2.7]]); seam('B', [[-7.9, 2.95], [-10.4, 2.3], [-12.1, 1.55]], true); seam('B', [[-3.4, 2.2], [-4.3, 2.2]]); seam('B', [[-11.75, 0.2], [-11.75, 1.7]]);
  line('B', [[-4.75, 0], [-4.75, 0.6], [-6.45, 0.6], [-6.45, 0]], 2.4); seam('B', [[-3.4, 0], [-3.4, 1.4]], true); dots('B', [[-4.4, 0], [-4.4, 1.1]]); seam('B', [[-3.4, 1.15], [-7.4, 0.95]], true);
  seam('B', [[-4.1, 5.5], [-6.3, 5.5]]); seam('B', [[-4.55, 4.05], [-4.55, 5.5]], true); seam('B', [[-5.45, 4.05], [-5.45, 5.5]], true); for (const z of [-5.15, -5.9, -7.9, -8.35]) seam('B', [[z, 6.7], [z, 7.8]]); seam('B', [[-5.2, 6.95], [-8.8, 6.95]], true);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.userData.mimeType = 'image/jpeg';
  return texture;
}

// MARK: - Ship

export function buildProspector(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  const sheet = hullSheet(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x929394, { map: sheet, metalness: 0.7, roughness: 0.36 }),
    blue: mat('Blue', 0x2b3a5c, { map: sheet, metalness: 0.2, roughness: 0.5 }),
    plate: mat('Plate', 0x57585a, { map: sheet, metalness: 0.2, roughness: 0.6 }),
    dark: mat('Dark', 0x3a3b3e, { map: panels, metalness: 0.35, roughness: 0.55 }),
    black: mat('Black', 0x151617, { metalness: 0.2, roughness: 0.65 }),
    fabric: mat('Fabric', 0x1d1e20, { metalness: 0, roughness: 0.92 }),
    steel: mat('Steel', 0xa9acaf, { metalness: 0.85, roughness: 0.3 }),
    light: mat('Light', 0xa3a5a7, { metalness: 0.35, roughness: 0.42 }),
    pipe: mat('Pipe', 0x283a63, { metalness: 0.2, roughness: 0.42 }),
    orange: mat('Orange', 0xd8541c, { metalness: 0.15, roughness: 0.5 }),
    yellow: mat('Yellow', 0xd8a326, { metalness: 0.1, roughness: 0.6 }),
    red: mat('Red', 0x8e2218, { metalness: 0.2, roughness: 0.5 }),
    gold: mat('Gold', 0xb9791a, { metalness: 0.8, roughness: 0.32 }),
    cabin: mat('Interior', 0xc6c8ca, { metalness: 0.2, roughness: 0.6 }),
    glass: mat('Glass', 0x9fc4d8, { metalness: 0.1, roughness: 0.03, transparent: true, opacity: 0.16 }),
    screen: mat('Screen', 0x2bb6d8, { emissive: 0x1fa8d0, emissiveIntensity: 1.2 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xffe9a8, emissiveIntensity: 1.7 }),
    blueLamp: mat('BlueLamp', 0xbfe0ff, { emissive: 0x5aa9ff, emissiveIntensity: 1.8 }),
    amber: mat('Amber', 0xffa030, { emissive: 0xff8a10, emissiveIntensity: 1.4 }),
    glow: mat('EngineGlow', 0x2a62ff, { emissive: 0x1c5cff, emissiveIntensity: 1.7 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
  };
  const root = new THREE.Group();
  root.name = 'MISCProspector';
  const { soup, shell, skin, loft, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const V3 = (a) => new THREE.Vector3(...a);

  // Both sides are built once in port axes; the starboard group mirrors them.
  const port = group('PortSide', 0, 0, 0), starboard = group('StarboardSide', 0, 0, 0);
  starboard.scale.x = -1;
  const both = (fn) => { fn(port, 'R'); fn(starboard, 'L'); };
  /** Group where shell() works from the side: [z, y] outlines, thickness along x. */
  const flank = (parent) => { const g = group('', 0, 0, 0, parent); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3([0, 0, 1]), V3([1, 0, 0]), V3([0, 1, 0]))); return g; };
  /** Group whose +Z looks along `dir`. */
  const facing = (at, dir, parent = root) => {
    const g = group('', ...at, parent), z = V3(dir).normalize();
    const x = new THREE.Vector3().crossVectors(Math.abs(z.y) > 0.95 ? V3([1, 0, 0]) : V3([0, 1, 0]), z).normalize();
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return g;
  };
  /** Open surface through rows of points, facing away from `from`(middle of the face). */
  const surface = (rows, material, from, options = {}) => {
    const tris = [];
    const add = (a, b, c) => {
      const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const m = a.map((v, i) => (v + b[i] + c[i]) / 3), o = from(m);
      tris.push(n.reduce((s, v, i) => s + v * (m[i] - o[i]), 0) < 0 ? [a, c, b] : [a, b, c]);
    };
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) { add(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1]); add(rows[i][j], rows[i + 1][j + 1], rows[i + 1][j]); }
    return soup(tris, material, options.name, options.parent, options.crease ?? 40);
  };
  const smoothPath = (points, n) => (points.length < 3 ? points : new THREE.CatmullRomCurve3(points.map(V3), false, 'centripetal').getPoints(n ?? points.length * 4).map((p) => p.toArray()));
  /** Round pipe through points; r: number or function of 0…1. */
  const pipe = (points, r, material, { segments = 8, n, ...options } = {}) => {
    const p = smoothPath(points, n).map(V3), R = typeof r === 'function' ? r : () => r;
    let side = null;
    return skin(p.map((c, i) => {
      const t = p[Math.min(i + 1, p.length - 1)].clone().sub(p[Math.max(i - 1, 0)]).normalize();
      if (!side) side = new THREE.Vector3().crossVectors(t, Math.abs(t.y) > 0.9 ? V3([1, 0, 0]) : V3([0, 1, 0]));
      side.addScaledVector(t, -side.dot(t)).normalize();
      const up = new THREE.Vector3().crossVectors(t, side), k = R(i / (p.length - 1));
      return Array.from({ length: segments }, (_, j) => { const a = (j / segments) * Math.PI * 2; return c.clone().addScaledVector(side, Math.cos(a) * k).addScaledVector(up, Math.sin(a) * k).toArray(); });
    }), material, { crease: 50, ...options });
  };
  /** Section [[across, up]…] (or function of 0…1) swept along a path, up staying near +Y or `upward`. */
  const sweep = (path, section, material, { smooth = true, n, upward = [0, 1, 0], ...options } = {}) => {
    const p = (smooth ? smoothPath(path, n) : path).map(V3);
    return skin(p.map((c, i) => {
      const t = p[Math.min(i + 1, p.length - 1)].clone().sub(p[Math.max(i - 1, 0)]).normalize();
      const a = new THREE.Vector3().crossVectors(V3(upward), t).normalize(), u = new THREE.Vector3().crossVectors(t, a);
      return (typeof section === 'function' ? section(i / (p.length - 1)) : section).map(([x, y]) => c.clone().addScaledVector(a, x).addScaledVector(u, y).toArray());
    }), material, { crease: 32, ...options });
  };
  const rect = (w, h, c = 0) => (c ? [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]] : [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]);
  /** Rounded slot seen from the front, centred. */
  const slot = (w, h, r = h / 2, k = 5) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], q) => steps(0, 1, k).map((t) => { const f = (q + t) * (Math.PI / 2); return [a * (w / 2 - r) + r * Math.cos(f), b * (h / 2 - r) + r * Math.sin(f)]; }));
  const bolt = (parent, x, y, z, r = 0.03, material = M.steel) => cylinder(r, 0.03, x, y, z, material, 'z', { parent, segments: 6, bevel: 0 });
  /** Handhold or vent: a rounded recess with a frame and a bar, lying in the XY plane of `g`. */
  const vent = (g, w, h, bars = 0) => {
    prism(slot(w, h), -0.03, 0.035, M.light, { parent: g, bevel: 0.02 });
    prism(slot(w - 0.09, h - 0.09), 0, 0.042, M.black, { parent: g, bevel: 0 });
    prism(slot(w - 0.2, h * 0.36), 0.03, 0.06, bars ? M.dark : M.plate, { parent: g, bevel: 0.01 });
    for (let i = 0; i < bars; i++) box(0.012, h * 0.3, 0.015, -w / 2 + 0.16 + ((w - 0.32) * i) / (bars - 1), 0, 0.062, M.black, { parent: g });
  };

  // MARK: Cabin roof: a rounded shell with an overhanging lip in front.
  const zRoof = [12.4, 12.37, 12.31, 12.2, 12.05, 11.85, 11.6, 11.3, 10.9, 10.45, 9.9, 9.3, 8.6, 7.9, 7.1, 6.3, 5.5, 4.7, 3.9, 3.2, 2.6];
  const roofRow = (inset) => (z) => steps(0, Math.PI, 30).map((a) => {
    const w = Math.max(0.02, CW(z) - inset), c = Math.cos(a), h = CT(z) - CS(z) - inset, k = 2 / 2.3;
    return [w * Math.sign(c) * Math.pow(Math.abs(c), k), CS(z) - (inset ? 0.02 : 0) + Math.max(0, h) * Math.pow(Math.sin(a), k), z];
  });
  surface(zRoof.map(roofRow(0)), M.hull, (m) => [0, -2, Math.min(m[2], 11)], { name: 'Roof', crease: 50 });
  surface(zRoof.map(roofRow(0.09)), M.black, (m) => [m[0] * 3, 1 + (m[1] - 1) * 3, m[2]], { crease: 50 });
  const lip = [...steps(10.45, 12.05, 8), 12.2, 12.31, 12.37];
  both((side) => sweep([...lip.map((z) => [CW(z) - 0.02, CS(z) - 0.08, z]), [0, CS(12.37) - 0.08, 12.385]], rect(0.1, 0.2, 0.02), M.blue, { parent: side, smooth: false }));
  prism(roofRow(0.02)(2.6).map(([x, y]) => [x, y]).concat([[-2.6, -0.95], [2.6, -0.95]]), 2.52, 2.62, M.plate, { bevel: 0 });

  // Recess over the nose with its rim, the round-ended cover, then the raised spine.
  const over = (outline, h, material, o = {}) => shell(outline, (x, z) => roofY(x, z) + h, (x, z) => roofY(x, z) - 0.12, material, { cell: 0.4, round: 0.02, ...o });
  const symmetric = (p) => [...p, ...[...p].reverse().filter(([x]) => x > 0).map(([x, z]) => [-x, z])];
  over(symmetric([[0.34, 11.95], [0.5, 11.7], [0.72, 8.3]]), 0.012, M.black, { round: 0 });
  both((side) => sweep([[0, 0, 11.98], [0.3, 0, 11.96], [0.46, 0, 11.82], [0.57, 0, 11.2], [0.68, 0, 9.6], [0.76, 0, 8.4]].map(([x, , z]) => [x, roofY(x, z) + 0.03, z]), rect(0.11, 0.12, 0.03), M.hull, { parent: side }));
  over([...steps(-0.5, 0.5, 10).map((t) => [0.5 * Math.sin(t * Math.PI), 10.75 + 0.45 * Math.cos(t * Math.PI)]), [0.62, 8.3], [-0.62, 8.3]], 0.06, M.plate, { round: 0.05 });
  for (const [x, z] of [[0.2, 11.55], [-0.2, 11.55], [0, 11.4]]) box(0.14, 0.05, 0.12, x, roofY(x, z) + 0.03, z, M.dark);
  box(0.05, 0.04, 0.1, 0, roofY(0, 11.6) + 0.04, 11.62, M.light);
  const spineW = spline([[8.45, 0.84], [7.6, 0.98], [6.58, 1.17], [4.67, 1.26], [3.4, 1.05], [2.54, 0.89], [1.95, 0.86]]);
  const spineIn = spline([[8.45, 0.69], [5.98, 0.71], [2.53, 0.57], [1.95, 0.55]]);
  const spineT = spline([[8.45, 2.44], [7.77, 2.5], [6.81, 2.6], [5.19, 2.75], [4, 2.72], [2.93, 2.64], [2.4, 2.56], [1.95, 2.42]]);
  const base = (x, z) => (z > 2.6 ? roofY(x, z) - 0.1 : 2.1);
  const zSpine = [8.45, 8, 7.4, 6.6, 5.7, 4.7, 3.9, 3.2, 2.6, 2.3, 2.05, 1.95];
  skin(zSpine.map((z) => {
    const w = spineW(z), i = spineIn(z), t = spineT(z);
    const half = [[0, t], [i, t - 0.02], [i + 0.03, t], [i + (w - i) * 0.4, t - 0.05], [i + (w - i) * 0.75, t - 0.16], [w, base(w, z) + 0.05], [w, base(w, z) - 0.1]];
    return [...half, ...half.slice(1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]);
  }), M.hull, { name: 'Spine', crease: 45 });
  const lid = (outline, h, material, o = {}) => shell(outline, (x, z) => spineT(z) - 0.02 + h, (x, z) => spineT(z) - 0.2, material, { cell: 0.8, round: 0.02, ...o });
  lid(symmetric([[0.67, 8.47], [0.69, 5.98], [0.6, 3.4], [0.55, 2.45]]), 0.035, M.plate);
  lid([[-0.5, 6.0], [0.5, 6.0], [0.5, 5.97], [-0.5, 5.97]], 0.05, M.black, { round: 0 });
  lid(symmetric([[0.34, 5.35], [0.42, 5.25], [0.4, 3.0], [0.34, 2.9]]), 0.075, M.plate); for (const x of [-0.2, 0, 0.2]) lid([[x - 0.02, 5.2], [x + 0.02, 5.2], [x + 0.02, 4.3], [x - 0.02, 4.3]], 0.1, M.black, { round: 0 });
  both((side) => { lid([[0.52, 5.1], [0.58, 5.1], [0.52, 3.6], [0.47, 3.6]], 0.06, M.black, { parent: side, round: 0 }); const g = facing([0.55, spineT(8.1) + 0.03, 8.1], [0, 1, 0.12], side); cylinder(0.055, 0.03, 0, 0, 0, M.black, 'z', { parent: g, segments: 10 }); prism([[-0.05, -0.16], [0.05, -0.16], [0, -0.26]], 0, 0.012, M.orange, { parent: g, bevel: 0 }); });
  // Mesh under the front edge of the spine.
  box(1.18, 0.15, 0.05, 0, 2.35, 8.46, M.black); for (let i = 0; i < 17; i++) box(0.018, 0.14, 0.02, -0.56 + i * 0.07, 2.35, 8.5, M.steel); for (const y of [2.31, 2.35, 2.39]) box(1.16, 0.014, 0.02, 0, y, 8.505, M.steel);

  both((side) => {
    // Handholds, slots and vents on the roof.
    const on = (x, z, dx = 0) => { const e = 0.05, n = [roofY(x - e, z) - roofY(x + e, z), 2 * e, roofY(x, z - e) - roofY(x, z + e)]; const N = V3(n).normalize(), X = V3([0, 0, 1]); X.addScaledVector(N, -N.z).normalize(); const g = group('', x, roofY(x, z), z, side); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, new THREE.Vector3().crossVectors(N, X), N)); g.rotateZ(dx); return g; };
    vent(on(1.55, 8.72), 0.92, 0.42, 14);
    const louvre = on(1.2, 8.66); for (let i = 0; i < 6; i++) box(0.045, 0.2, 0.05, -0.26 + i * 0.105, 0, 0.01, M.black, { parent: louvre });
    bar([0.72, roofY(0.72, 11.5) + 0.01, 11.5], [0.92, roofY(0.92, 10.25) + 0.01, 10.25], 0.06, 0.05, M.black, { parent: side });
    const nav = on(1.75, 2.95); box(0.3, 0.2, 0.06, 0, 0, 0.02, M.black, { parent: nav }); cylinder(0.07, 0.05, 0, 0, 0.06, M.steel, 'z', { parent: nav, segments: 10 });
    // Curved rib from the shoulder up to the spine.
    sweep([[3.0, 0.92, 5.15], [2.95, 0.96, 4.7], [2.84, 1.1, 4.25], [2.7, 1.5, 3.72], [2.56, 1.8, 3.45], [2.36, 2.0, 3.32], [2.0, 2.2, 3.22], [1.5, 2.36, 3.18], [1.0, 2.42, 3.16]], rect(0.26, 0.28, 0.07), M.hull, { parent: side, upward: [1, 0.8, 0.2] });
    const lamp = facing([2.58, 1.5, 2.95], [1, 0.35, 0], side); box(0.1, 0.13, 0.1, 0, 0.1, 0.05, M.light, { parent: lamp }); box(0.07, 0.03, 0.06, 0, 0.02, 0.06, M.lamp, { parent: lamp }); box(0.34, 0.09, 0.05, 0, -0.28, 0, M.black, { parent: lamp });
  });

  // MARK: Flanks: blue panels with the side windows, the airlock door on the port side.
  const flankX = (z) => CW(z) - 0.015;
  const F0 = 8.37, F1 = 7.02;
  both((side, s) => {
    const g = flank(side);
    const plate = (outline, material = M.blue, h = 0, o = {}) => shell(outline, (z) => flankX(z) + h, (z) => flankX(z) - 0.1, material, { parent: g, cell: 0.5, round: 0.02, ...o });
    plate([[F0, 1.4], [9.2, 1.37], [9.9, 1.29], [10.7, 1.15], [11.7, 1.02], [11.7, 0.9], [10.71, 0.95], [9.76, 0.91], [9.5, 0.83], [9.34, 0.6], [9.27, 0.24], [9.45, -0.08], [9.97, -0.3], [11.3, -0.93], [F0, -0.93]]);
    plate([[F1, 1.4], [5.75, 1.4], [5.45, 1.3], [5.2, 1.1], [4.6, 1.1], [4.6, -0.93], [F1, -0.93]]);
    plate([[6.0, 1.46], [2.62, 1.46], [2.62, 0.5], [6.0, 0.5]], M.hull, -0.05, { round: 0 });
    plate([[5.3, 1.4], [2.62, 1.4], [2.62, 0.5], [4.8, 0.5], [5.2, 1.08]], M.hull, 0.01);
    if (s === 'L') plate([[F0, 1.4], [F1, 1.4], [F1, -0.93], [F0, -0.93]]);
    if (s === 'L') plate([[10.55, -0.78], [8.9, 0.12], [8.55, 0.18], [6.4, 0.18], [6.4, -0.9], [10.8, -0.9]], M.hull, 0.03);
    // Window trim and the two studs behind it.
    sweep([[11.9, 0.94], [11.2, 0.94], [10.71, 0.95], [10.2, 0.94], [9.76, 0.91], [9.5, 0.82], [9.34, 0.58], [9.27, 0.24], [9.45, -0.08], [9.97, -0.3], [10.6, -0.6], [11.3, -0.93]].map(([z, y]) => [CW(z) - 0.03, y, z]), rect(0.1, 0.13, 0.03), M.black, { parent: side, upward: [1, 0, 0], n: 40 });
    for (const y of [0.68, 0.2]) { const b = facing([flankX(9.12) + 0.01, y, 9.12], [1, 0, 0.1], side); cylinder(0.075, 0.05, 0, 0, 0, M.steel, 'z', { parent: b, segments: 12 }); cylinder(0.04, 0.03, 0, 0, 0.03, M.black, 'z', { parent: b, segments: 8 }); }
    for (const y of [1.18, 0.44]) { const b = facing([flankX(8.62) + 0.01, y, 8.62], [1, 0, 0.1], side); prism([[-0.05, -0.05], [0.03, -0.05], [0.03, 0.05], [-0.05, 0.05], [-0.09, 0]], 0, 0.012, M.orange, { parent: b, bevel: 0 }); }
    { const b = facing([flankX(8.83) + 0.01, 0.69, 8.83], [1, 0, 0.1], side); prism([[-0.24, 0], [-0.15, 0.07], [-0.15, 0.03], [0.22, 0.03], [0.22, -0.03], [-0.15, -0.03], [-0.15, -0.07]], 0, 0.01, M.yellow, { parent: b, bevel: 0 }); }
    // Door frame (blank on starboard, where only its seam would show).
    if (s === 'R') {
      const w = (z) => flankX(z) + 0.02;
      const ring = [[F1 - 0.1, -0.95], [F1 - 0.1, 1.3], [F1 + 0.06, 1.5], [F0 - 0.06, 1.5], [F0 + 0.1, 1.3], [F0 + 0.1, -0.95]].map(([z, y]) => [w(z), y, z]);
      sweep(ring, rect(0.16, 0.16, 0.05), M.blue, { parent: side, upward: [1, 0, 0], smooth: false });
      sweep([[F1 + 0.01, -0.86], [F1 + 0.01, 1.2], [F1 + 0.14, 1.36], [F0 - 0.14, 1.36], [F0 - 0.01, 1.2], [F0 - 0.01, -0.86], [F1 + 0.01, -0.86]].map(([z, y]) => [w(z) - 0.02, y, z]), rect(0.09, 0.1, 0.02), M.light, { parent: side, upward: [1, 0, 0], smooth: false });
      const l = facing([w(7.7) + 0.1, 1.56, 7.7], [1, 0, 0], side); prism([[-0.07, -0.05], [0.07, -0.05], [0.04, 0.06], [-0.04, 0.06]], -0.08, 0.05, M.light, { parent: l }); box(0.5, 0.03, 0.04, 0, -0.14, 0, M.amber, { parent: l });
      for (const y of [0.98, -0.42]) { const h = facing([w(F0 + 0.17), y, F0 + 0.17], [1, 0, 0.1], side); prism(slot(0.36, 0.3, 0.06), -0.05, 0.03, M.black, { parent: h }); box(0.24, 0.17, 0.08, 0.05, 0, 0.03, M.plate, { parent: h }); }
      const k = facing([flankX(8.62) + 0.01, -0.02, 8.62], [1, 0, 0.1], side); prism(slot(0.2, 0.11), 0, 0.03, M.black, { parent: k });
    }
  });
  // The door itself.
  const door = group('Ramp', flankX(F0 - 0.05) - 0.02, 0, F0 - 0.05, port);
  {
    const world = group('', -door.position.x, 0, -door.position.z, door), g = flank(world);
    const plate = (outline, material, h, o = {}) => shell(outline, (z) => flankX(z) + h, (z) => flankX(z) + h - 0.09, material, { parent: g, cell: 0.6, round: 0.02, ...o });
    const Z0 = F0 - 0.07, Z1 = F1 + 0.07;
    plate([[Z0, -0.82], [Z0, 1.18], [Z0 - 0.12, 1.3], [Z1 + 0.12, 1.3], [Z1, 1.18], [Z1, -0.82]], M.blue, 0);
    plate([[Z0 - 0.05, 0.95], [Z1 + 0.05, 0.95], [Z1 + 0.05, 0.94], [Z0 - 0.05, 0.94]], M.black, 0.006, { round: 0 }); plate([[Z0 - 0.05, 0.52], [Z1 + 0.05, 0.52], [Z1 + 0.05, 0.51], [Z0 - 0.05, 0.51]], M.black, 0.006, { round: 0 });
    const at = (z, y) => facing([flankX(z), y, z], [1, 0, 0.12], world);
    const handle = at(7.24, 0.17); prism(slot(0.27, 0.24, 0.08), -0.01, 0.03, M.light, { parent: handle }); prism(slot(0.2, 0.17, 0.06), 0, 0.035, M.black, { parent: handle, bevel: 0 }); box(0.05, 0.2, 0.05, -0.05, 0, 0.05, M.light, { parent: handle, turn: [0, 0, -0.5] }); box(0.05, 0.1, 0.02, -0.17, 0, 0.02, M.red, { parent: handle });
    box(0.17, 0.06, 0.012, 0, 0, 0, M.yellow, { parent: at(7.26, 0.45) });
    for (const y of [0.98, -0.42]) box(0.2, 0.12, 0.1, 0, 0, 0.02, M.black, { parent: at(Z0 - 0.02, y) });
    plate([[Z0 - 0.1, -0.7], [Z0 - 0.1, 1.1], [Z1 + 0.1, 1.1], [Z1 + 0.1, -0.7]], M.cabin, -0.08, { round: 0 });
  }

  // MARK: Glass bubble between the roof lip and the sill.
  {
    const along = (p, n) => { const l = [0]; p.slice(1).forEach((q, i) => l.push(l[i] + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]))); return steps(0, l.at(-1), n).map((d) => { let i = 1; while (i < p.length - 1 && l[i] < d) i++; const t = clamp((d - l[i - 1]) / (l[i] - l[i - 1])); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; }); };
    const top = along([9.2, 9.8, 10.45, 11.1, 11.67, 12.07, 12.25, 12.34, 12.37].map((z) => [CW(z) - 0.09, z]).concat([[0, 12.34]]), 22);
    const low = along([[2.14, 9.2], [2.1, 9.9], [1.98, 10.7], [1.82, 11.4], [1.6, 12.0], [1.25, 12.45], [0.7, 12.68], [0, 12.74]], 22);
    const half = top.map((t, i) => {
      const f = clamp((i - 5) / 12), b = low[i];
      return steps(0, 1, 10).map((v) => { const k = Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.02)), 0.9) * 0.36 * f * f * (3 - 2 * f), out = Math.atan2(b[0], (b[1] - 9.5) * 0.9); return [t[0] + (b[0] - t[0]) * v + Math.sin(out) * k, 0.92 + (-0.95 - 0.92) * v, t[1] + (b[1] - t[1]) * v + Math.cos(out) * k]; });
    });
    const rows = [...half, ...half.slice(0, -1).reverse().map((r) => r.map(([x, y, z]) => [-x, y, z]))];
    surface(rows, M.glass, () => [0, 0, 10], { name: 'Canopy', crease: 60 });
  }

  // MARK: Sill: a steel beam from the shoulders to the nose, black across the front, with six floodlights.
  const sill = [[0, 12.72], [0.55, 12.68], [1.05, 12.5], [1.45, 12.2], [1.74, 11.75], [1.96, 11.1], [2.12, 10.3], [2.27, 9.3], [2.42, 8.2], [2.56, 7.1], [2.62, 6.4]];
  const bean = (w, h) => steps(0, 1, 15).slice(0, -1).map((t) => { const a = t * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); return [(w / 2) * Math.sign(c) * Math.pow(Math.abs(c), 0.75), (h / 2) * Math.sign(n) * Math.pow(Math.abs(n), 0.75)]; });
  both((side) => {
    sweep(sill.slice(3).map(([x, z]) => [x, -1.24, z]), (t) => bean(0.5 + 0.28 * clamp(t * 1.6), 0.5 + 0.14 * clamp(t * 3)), M.hull, { parent: side, name: 'Sill', crease: 50 });
    sweep(sill.slice(0, 5).map(([x, z]) => [x, -1.24, z - 0.04]), bean(0.42, 0.46), M.black, { parent: side, crease: 50 });
    for (const [h, k] of [[0.03, 0.02], [0.03, 0.12], [0.03, 0.22]]) sweep(sill.slice(0, 6).map(([x, z]) => [x * (1 - k * 0.5), -1.0 - k * 0.02 + h, z - 0.05 - k]), rect(0.05, 0.05), M.dark, { parent: side });
    [[1.28, 12.72, 25], [1.8, 12.36, 45], [2.17, 11.86, 64]].forEach(([x, z, a]) => {
      const f = facing([x, -1.22, z], [Math.sin((a * Math.PI) / 180), 0, Math.cos((a * Math.PI) / 180)], side), P = { parent: f };
      lathe([[0, -0.3], [0.2, -0.3], [0.2, -0.05], [0.31, -0.02], [0.33, 0.06], [0.3, 0.12], [0.26, 0.13], [0.25, 0.06], [0, 0.05]], 0, 0, 0, M.black, 'z', { ...P, segments: 18 });
      const arc = (r0, r1, z1) => { const p = steps(0.55, Math.PI * 2 - 0.55, 20); return [...p.map((t) => [Math.cos(t) * r1, Math.sin(t) * r1]), ...p.reverse().map((t) => [Math.cos(t) * r0, Math.sin(t) * r0])]; };
      prism(arc(0.165, 0.235), 0.05, 0.1, M.lamp, { ...P, bevel: 0.01 });
      for (const y of [-0.045, 0.045]) bar([-0.02, y, 0.08], [0.24, y, 0.11], 0.05, 0.05, M.steel, P);
      cylinder(0.1, 0.05, -0.02, 0, 0.08, M.dark, 'z', { ...P, segments: 10 });
    });
    const h1 = facing([2.57, -1.36, 9.6], [1, -0.55, 0.16], side); vent(h1, 0.92, 0.42, 12);
    const h2 = facing([2.36, -1.86, 7.1], [1, -0.7, 0], side); prism(slot(1.5, 0.2), -0.05, 0.03, M.black, { parent: h2 }); prism(slot(1.3, 0.1), 0, 0.05, M.light, { parent: h2, bevel: 0.02 });
  });
  box(1.0, 0.035, 0.03, 0, -1.24, 12.9, M.lamp); box(1.2, 0.09, 0.04, 0, -1.24, 12.88, M.dark);

  // MARK: Cabin underside, floor, chin with the bay of the mining arm.
  const BY = spline([[12.5, -1.3], [12, -1.5], [11.5, -1.6], [10, -1.84], [8, -2.05], [5.5, -2.26], [3.5, -2.3], [2.4, -2.28]]);
  const BX = spline([[12.5, 0.5], [12, 1.45], [11.5, 1.72], [10.5, 2.0], [9, 2.25], [6.7, 2.55], [2.4, 2.7]]);
  skin([12.5, 12, 11.5, 10.8, 10, 9, 8, 6.8, 5.5, 4.4, 3.4, 2.4].map((z) => {
    const w = BX(z), y = BY(z), m = -1.24, half = [[0, y], [w * 0.42, y], [w * 0.62, y + 0.05], [w * 0.84, y + (m - y) * 0.36], [w, m], [w * 0.96, -0.97], [0, -0.97]];
    return [...half, ...half.slice(1, -1).reverse().map(([x, yy]) => [-x, yy])].map(([x, yy]) => [x, yy, z]);
  }), M.hull, { name: 'Underside', crease: 40 });
  shell(symmetric([[0.6, 12.5], [1.2, 12.15], [1.55, 11.6], [1.95, 10.4], [2.2, 9], [2.4, 7], [2.45, 5.0]]), -0.9, -0.99, M.black, { cell: 9, round: 0 });
  shell(symmetric([[0.25, 12.35], [0.62, 12.1], [0.78, 11.6], [0.7, 11.15]]), (x, z) => BY(z) + 0.2, (x, z) => BY(z) - 0.012 + 0.05 * clamp((Math.abs(x) / BX(z) - 0.42) / 0.2), M.black, { cell: 0.25, round: 0 });
  const CB = spline([[9.57, -2.96], [8.8, -3.05], [7.73, -3.09], [6.39, -3.02], [5.06, -2.78], [4.2, -2.5], [3.6, -2.32]]);
  const CX = spline([[9.6, 1.1], [7, 1.12], [5, 0.98], [3.6, 0.55]]);
  const chinRow = (z, o = 0, front = false) => { // the front ring leans: its top reaches z = 11
    const b = CB(z) + o, w = CX(z) - o, top = -1.75;
    return steps(-1, 1, 16).map((t) => { const a = (t * Math.PI) / 2, c = Math.pow(Math.cos(a), 0.62), s = Math.sign(a) * Math.pow(Math.abs(Math.sin(a)), 0.8), y = top + (b - top) * c; return [w * s, y, front ? 9.57 + ((y - CB(9.57)) / (top - CB(9.57))) * 1.5 : z]; });
  };
  const zChin = [9.0, 8.4, 7.73, 7, 6.39, 5.7, 5.06, 4.5, 4, 3.6];
  surface([chinRow(9.57, 0, true), chinRow(9.57, 0, true).map((p, i) => { const q = chinRow(9.0)[i]; return p.map((v, k) => (v + q[k]) / 2); }), ...zChin.map((z) => chinRow(z))], M.hull, (m) => [0, -1.9, m[2]], { name: 'Chin', crease: 50 });
  surface([chinRow(9.57, 0.07, true), ...zChin.slice(0, 5).map((z) => chinRow(z, 0.07))], M.black, (m) => [m[0] * 3, -1.75 + (m[1] + 1.75) * 3, m[2]], { crease: 50 });
  sweep(chinRow(9.57, 0.02, true), rect(0.17, 0.12, 0.03), M.blue, { smooth: false, upward: [0, 0.6, 0.8] });
  bar([-1.12, -1.74, 11.0], [1.12, -1.74, 11.0], 0.14, 0.12, M.blue);
  shell(symmetric([[1.0, 10.42], [1.0, 6.5]]), -1.74, -1.93, M.black, { cell: 9, round: 0 });
  prism([[-1, -1.8], [1, -1.8], [0.95, -2.5], [0.5, -2.9], [-0.5, -2.9], [-0.95, -2.5]], 7.6, 7.7, M.dark);
  // Mining arm folded in its bay: orange links, hoses, laser head.
  {
    const x0 = -0.05;
    for (const x of [-0.55, 0.55]) bar([x, -2.3, 7.8], [x, -2.3, 9.7], 0.12, 0.22, M.orange);
    box(1.0, 0.3, 0.3, 0, -2.45, 8.2, M.orange, { bevel: 0.06 }); box(0.5, 0.36, 0.5, x0 + 0.1, -2.42, 9.7, M.orange, { bevel: 0.08 }); cylinder(0.2, 0.62, x0 + 0.1, -2.42, 9.95, M.black, 'x', { segments: 14 }); cylinder(0.12, 0.7, x0 + 0.1, -2.42, 9.95, M.steel, 'x', { segments: 10 });
    bar([x0 + 0.25, -2.4, 9.8], [x0 + 0.2, -2.36, 10.75], 0.22, 0.24, M.orange); bar([x0 - 0.12, -2.4, 9.8], [x0 - 0.12, -2.38, 10.6], 0.16, 0.18, M.black);
    pipe([[0.75, -2.25, 8.6], [0.78, -2.12, 9.6], [0.45, -2.08, 10.2], [0.05, -2.18, 10.5]], 0.13, M.black, { segments: 10, n: 18 });
    for (let i = 0; i < 9; i++) { const t = i / 8; cylinder(0.145, 0.03, 0.77 - 0.05 * t, -2.2 + 0.07 * t, 8.7 + t * 1.0, M.dark, 'z', { segments: 10 }); }
    for (const x of [-0.72, -0.8]) pipe([[x, -2.2, 8.2], [x + 0.05, -2.5, 9.0], [x + 0.05, -2.35, 9.9]], 0.035, M.orange, { segments: 5 });
    const head = facing([x0, -2.58, 10.85], [0, -0.32, 1]), P = { parent: head };
    lathe([[0, -0.35], [0.24, -0.35], [0.3, -0.25], [0.3, -0.12], [0.37, -0.08], [0.37, 0.1], [0.34, 0.12], [0.34, 0.18], [0.39, 0.2], [0.39, 0.28], [0.35, 0.3]], 0, 0, 0, M.black, 'z', { ...P, segments: 20 });
    lathe([[0.35, 0.3], [0.37, 0.32], [0.37, 0.42], [0.33, 0.45], [0.33, 0.62], [0.28, 0.72], [0.3, 0.74], [0.3, 0.78], [0.2, 0.8], [0.15, 0.7], [0, 0.7]], 0, 0, 0, M.hull, 'z', { ...P, segments: 20 });
    lathe([[0.15, 0.7], [0.16, 0.86], [0.09, 0.98], [0.02, 1.16], [0, 1.16]], 0, 0, 0, M.black, 'z', { ...P, segments: 12 });
    cylinder(0.31, 0.12, 0, 0, -0.3, M.orange, 'z', { ...P, segments: 18 });
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 6 + (i * Math.PI * 2) / 3, c = Math.cos(a), n = Math.sin(a), arm = group('', 0, 0, 0, head); arm.rotation.z = a - Math.PI / 2;
      slab([[0.35, 0.3], [0.62, 0.34], [0.9, 0.46], [0.94, 0.6], [0.8, 0.62], [0.5, 0.5], [0.3, 0.44]], -0.035, 0.035, M.light, { parent: arm, bevel: 0.012 });
      cylinder(0.06, 0.42, 0, 0.56, 0.56, M.black, 'z', { parent: arm, segments: 10 }); cylinder(0.065, 0.06, 0, 0.56, 0.62, M.steel, 'z', { parent: arm, segments: 10 }); cylinder(0.035, 0.02, 0, 0.56, 0.78, M.blueLamp, 'z', { parent: arm, segments: 8 });
      for (const e of [-1, 1]) slab([[0.42, 0.36], [0.72, 0.38], [0.8, 0.5], [0.5, 0.52]], e * 0.16 - 0.012, e * 0.16 + 0.012, M.black, { parent: arm, bevel: 0 });
    }
  }
  both((side) => {
    // Wing-root guns under the chin.
    lathe([[0, -0.2], [0.42, -0.2], [0.5, 0.0], [0.5, 0.1], [0.44, 0.16], [0.44, 0.22], [0.36, 0.24], [0.36, 0.3], [0, 0.3]], 1.02, -2.56, 8.05, M.dark, 'x', { parent: side, segments: 24 });
    box(0.34, 0.12, 0.18, 1.4, -2.56, 8.05, M.black, { parent: side });
    skin([[9.42, 0.02, 0.035], [8.7, 0.045, 0.06], [8.3, 0.075, 0.11], [8.05, 0.1, 0.13], [7.85, 0.1, 0.12], [7.72, 0.06, 0.05]].map(([z, a, b]) => rect(a * 2, b * 2, a * 0.6).map(([x, y]) => [1.58 + x, -2.52 + y, z])), M.light, { parent: side, crease: 25 });
    skin([[8.45, 0.04, 0.05], [8.2, 0.105, 0.07], [7.95, 0.02, 0.03]].map(([z, a, b]) => rect(a * 2, b * 2).map(([x, y]) => [1.58 + x, -2.52 + y, z])), M.dark, { parent: side });
    // Blister behind the gun.
    skin([[7.9, 0.4], [7.6, 0.43], [7.3, 0.38], [7, 0.3], [6.7, 0.16], [6.5, 0.04]].map(([z, r]) => steps(0, 1, 14).slice(0, -1).map((t) => [0.92 + Math.cos(t * Math.PI * 2) * r * 0.75, -2.56 + (7.9 - z) * 0.05 + Math.sin(t * Math.PI * 2) * r, z])), M.hull, { parent: side, crease: 60 });
  });

  // MARK: Cockpit: seat on its arm, consoles, white bulkhead with its door; the small cabin behind.
  {
    const wall = roofRow(0.12)(8.8).map(([x, y]) => [x, y]).concat([[-2.18, -0.95], [2.18, -0.95]]);
    prism(wall, 8.72, 8.8, M.cabin, { bevel: 0 });
    prism([[-0.75, -0.9], [0.75, -0.9], [0.86, 0], [0.8, 1.0], [0.55, 1.45], [-0.55, 1.45], [-0.8, 1.0], [-0.86, 0]], 8.78, 8.9, M.dark, { radius: 0.15 });
    prism([[-0.62, -0.82], [0.62, -0.82], [0.74, 0], [0.69, 0.95], [0.48, 1.34], [-0.48, 1.34], [-0.69, 0.95], [-0.74, 0]], 8.86, 8.93, M.light, { radius: 0.12 });
    for (const s of [-1, 1]) { prism([[0.05 * s, -0.8], [0.6 * s, -0.8], [0.7 * s, -0.1]], 8.92, 8.94, M.red, { bevel: 0 }); prism([[0.05 * s, 1.32], [0.46 * s, 1.32], [0.66 * s, 0.98]], 8.92, 8.94, M.red, { bevel: 0 }); }
    prism(slot(0.62, 0.62, 0.14), 8.92, 8.97, M.black, {}).position.y = 0.45; prism(slot(0.5, 0.5, 0.1), 8.93, 8.98, M.glass, {}).position.y = 0.45;
    both((side) => {
      for (const [x, y, w, h] of [[1.2, 0.85, 0.34, 0.34], [1.62, 0.85, 0.34, 0.34], [1.2, 0.2, 0.34, 0.75], [1.62, 0.2, 0.34, 0.75]]) { const p = prism(slot(w, h, 0.07), 8.78, 8.83, M.black, { parent: side }); p.position.set(x, y, 0); const q = prism(slot(w - 0.08, h - 0.08, 0.05), 8.79, 8.845, M.light, { parent: side }); q.position.set(x, y, 0); }
      for (const x of [1.88, 1.97]) cylinder(0.035, 1.3, x, 0.35, 8.9, M.steel, 'y', { parent: side, segments: 8 }); box(0.24, 0.2, 0.14, 1.92, 1.05, 8.9, M.light, { parent: side });
      // Side consoles.
      slab([[8.85, -0.9], [8.85, -0.2], [9.2, -0.2], [9.45, -0.5], [9.45, -0.9]], 1.1, 1.75, M.dark, { parent: side, bevel: 0.05 }); box(0.36, 0.3, 0.03, 1.42, -0.42, 9.36, M.black, { parent: side, turn: [-0.7, 0, 0] });
      for (let i = 0; i < 4; i++) box(0.05, 0.05, 0.02, 1.32 + (i % 2) * 0.1, -0.36 - (i >> 1) * 0.1, 9.4, M.screen, { parent: side, turn: [-0.7, 0, 0] });
    });
    // Seat.
    const seat = group('', 0, -0.9, 10.35), P = { parent: seat };
    box(0.9, 0.08, 2.3, 0, 0.03, 0.55, M.dark, P); box(0.46, 0.3, 0.6, 0, 0.18, 0, M.black, P); box(0.3, 0.04, 0.6, 0, 0.09, 1.2, M.steel, P);
    box(0.56, 0.12, 0.62, 0, 0.42, 0.1, M.fabric, { ...P, bevel: 0.04, turn: [-0.08, 0, 0] }); box(0.5, 0.42, 0.12, 0, 0.24, 0.5, M.black, { ...P, turn: [-0.35, 0, 0] });
    const back = group('', 0, 0.5, -0.22, seat); back.rotation.x = -0.2; const B = { parent: back };
    box(0.52, 0.72, 0.13, 0, 0.36, 0, M.fabric, { ...B, bevel: 0.05 }); box(0.34, 0.24, 0.12, 0, 0.88, 0.01, M.fabric, { ...B, bevel: 0.04 }); box(0.62, 0.9, 0.08, 0, 0.42, -0.11, M.dark, { ...B, bevel: 0.03 });
    for (const x of [-0.13, 0.13]) box(0.05, 0.6, 0.02, x, 0.38, 0.07, M.orange, B);
    both((side) => {
      bar([0.36, -0.42, 10.05], [0.36, -0.4, 10.75], 0.1, 0.06, M.light, { parent: side }); box(0.07, 0.17, 0.07, 0.36, -0.27, 10.72, M.black, { parent: side }); box(0.14, 0.05, 0.16, 0.36, -0.36, 10.72, M.dark, { parent: side });
      bar([0.3, -0.75, 9.95], [0.3, 0.45, 9.72], 0.1, 0.12, M.light, { parent: side });
      pipe([[0.4, -0.75, 9.95], [0.44, -0.2, 9.7], [0.42, 0.45, 9.55], [0.3, 0.8, 9.85], [0.24, 0.85, 10.4]], 0.035, M.orange, { parent: side, segments: 6, n: 16 });
      bar([0.18, 0.55, 9.72], [0.18, 0.88, 10.1], 0.08, 0.1, M.light, { parent: side }); bar([0.18, 0.88, 10.1], [0.18, 0.86, 10.8], 0.07, 0.09, M.light, { parent: side });
    });
    box(0.62, 0.12, 0.3, 0, 0.82, 10.85, M.dark, { bevel: 0.03 }); for (const [x, a] of [[-0.33, 0.35], [0, 0], [0.33, -0.35]]) { box(0.3, 0.2, 0.02, x, 0.68, 11.02, M.black, { turn: [-0.5, a, 0] }); box(0.26, 0.16, 0.01, x, 0.678, 11.0, M.screen, { turn: [-0.5, a, 0] }); }
    // Behind the door: lockers, bunk, lights.
    prism(roofRow(0.12)(5.4).map(([x, y]) => [x, y]).concat([[-2.3, -0.95], [2.3, -0.95]]), 5.36, 5.42, M.cabin, { bevel: 0 });
    box(2.2, 1.5, 0.08, 0, 0.35, 5.5, M.dark, { bevel: 0.03 }); box(2.0, 0.9, 0.05, 0, 0.55, 5.55, M.black); box(0.2, 0.2, 0.02, 0.75, 0.55, 5.58, M.screen);
    box(0.7, 0.55, 2.9, -1.9, -0.62, 7.0, M.dark, { bevel: 0.04 }); box(0.66, 0.1, 2.5, -1.85, -0.3, 7.0, M.light, { bevel: 0.03 }); box(0.5, 0.5, 2.8, -2.02, 1.05, 7.0, M.cabin, { bevel: 0.04 }); for (const z of [6.2, 7.0, 7.8]) box(0.02, 0.38, 0.7, -1.76, 1.05, z, M.dark);
    for (const x of [-0.5, 0.5]) box(0.14, 0.04, 2.2, x, 1.95, 7.0, M.lamp); box(1.2, 0.02, 1.6, 0.9, -0.88, 7.6, M.plate); box(0.9, 0.03, 0.1, 1.75, -0.87, 7.7, M.yellow);
  }

  // MARK: Shoulders: round steel housings, grey ducts that swing down for landing.
  both((side, s) => {
    const g = flank(side), a0 = 5.28, y0 = -0.45, r = 1.42;
    shell([...steps(Math.PI / 2, -Math.PI / 2, 14).map((a) => [a0 + Math.cos(a) * r, y0 + Math.sin(a) * r]), [3.0, -1.9], [2.72, -1.6], [2.72, 0.7], [3.0, 0.97]], (z) => 3.22 - 0.35 * clamp((3.4 - z) / 0.7), () => 2.62, M.hull, { parent: g, cell: 0.7, round: 0.26, crease: 40 });
    lathe([[1.4, 2.9], [1.36, 3.2], [1.28, 3.3], [1.16, 3.33], [1.13, 3.46], [1.02, 3.55], [0.88, 3.55], [0.84, 3.42]], 0, y0, a0, M.hull, 'x', { parent: side, segments: 44 });
    lathe([[0.84, 3.42], [0.84, 3.38], [0.55, 3.38]], 0, y0, a0, M.black, 'x', { parent: side, segments: 32 });
    for (let i = 0; i < 40; i++) { const t = (i / 40) * Math.PI * 2; box(0.05, 0.17, 0.05, 3.42, y0 + Math.sin(t) * 0.75, a0 + Math.cos(t) * 0.75, M.plate, { parent: side, turn: [-(t - Math.PI / 2), 0, 0] }); }
    // Release panel with its louvres.
    box(0.1, 1.9, 0.52, 3.2, -0.62, 3.52, M.black, { parent: side, bevel: 0.03 }); for (let i = 0; i < 9; i++) box(0.05, 0.11, 0.28, 3.25, 0.02 - i * 0.145, 3.57, [2, 5, 7].includes(i) ? M.orange : M.plate, { parent: side });
    box(0.05, 0.9, 0.03, 3.25, -0.5, 3.33, M.red, { parent: side }); for (const [y, z] of [[0.55, 4.6], [0.55, 4.0], [-1.68, 4.9], [-1.75, 4.0]]) cylinder(0.045, 0.04, 3.24, y, z, M.black, 'x', { parent: side, segments: 8 });

    const duct = group(`Duct_${s}`, 3.45, y0, a0, side), w = group('', -3.45, -y0, -a0, duct), P = { parent: w };
    // Elbow: a quarter turn from the shoulder to the front.
    skin(steps(0, 1, 12).map((t) => {
      const a = t * (Math.PI / 2), cx = 3.62, cz = 5.92, R = 0.64;
      return steps(0, 1, 24).slice(0, -1).map((u) => { const b = u * Math.PI * 2, q = R + Math.cos(b) * 0.62; return [cx + Math.sin(a) * q - (t === 0 ? 0.25 : 0), y0 + Math.sin(b) * 0.62, cz - Math.cos(a) * q]; });
    }), M.hull, { ...P, name: 'Elbow', crease: 60 });
    // Panel on the inner side of the elbow and its two studs.
    for (const y of [0.625, -0.625]) { const f = Math.sign(y); shell([[3.68, 4.72], [4.15, 4.95], [4.5, 5.35], [4.6, 5.95], [3.68, 5.95]], y0 + (f > 0 ? 0.655 : -0.56), y0 + (f > 0 ? 0.56 : -0.655), M.plate, { ...P, cell: 9, round: 0.02 }); for (const z of [5.3, 5.62]) { cylinder(0.11, 0.05, 3.86, y0 + f * 0.67, z, M.black, 'y', { ...P, segments: 14 }); cylinder(0.075, 0.07, 3.86, y0 + f * 0.67, z, M.dark, 'y', { ...P, segments: 12 }); } }
    const D = (k = 0) => { const i = 3.68 + k, o = 4.94 - k, h = 0.66 - k; return [[i, -h + 0.06], [i + 0.06, -h], ...steps(-Math.PI / 2, Math.PI / 2, 12).map((a) => [o - h * 0.95 + Math.cos(a) * h * 0.95, Math.sin(a) * h]), [i + 0.06, h], [i, h - 0.06]]; };
    const mouth = (x) => 7.2 - clamp((x - 3.72) / 1.22) * 1.0;
    const row = (k, z) => D(k).map(([x, y]) => [x, y0 + y, typeof z === 'function' ? z(x) : z]);
    skin([row(0, 5.98), row(0, mouth), row(0.045, mouth), row(0.045, 6.02)], M.plate, { ...P, name: 'Duct', caps: [true, true], crease: 35 });
    skin([row(-0.012, 5.92), row(-0.012, 6.0)], M.light, { ...P, crease: 35 });
    prism(D(0.05), 6.0, 6.06, M.black, { ...P, bevel: 0 }).position.y = y0;
    for (let i = 0; i < 4; i++) { const x = 3.98 + i * 0.24; box(0.05, i === 3 ? 0.85 : 1.1, mouth(x) - 6.2, x, y0, (mouth(x) + 6.02) / 2 - 0.02, M.black, { ...P, bevel: 0.01, turn: [0, 0.12, 0] }); for (const y of [-0.42, 0.42]) box(0.1, 0.1, 0.14, x, y0 + y * (i === 3 ? 0.7 : 1), mouth(x) - 0.2, M.dark, P); }
    for (const y of [0.67, -0.67]) for (const [z, d] of [[6.28, 1], [6.02, -1]]) { const t = facing([3.86, y0 + y * 1.0, z], [0, y, 0], w); prism([[-0.05, -0.04 * d], [0.05, -0.04 * d], [0, 0.05 * d]], 0, 0.012, M.orange, { parent: t, bevel: 0 }); }
  });

  // MARK: Middle: machinery, tanks, trusses under open air.
  skin([[2.75, 2.2, -2.1], [2.3, 2.2, -2.2], [2, 2.05, -2.25], [1, 1.72, -2.24], [0, 1.62, -2.22], [-1, 1.66, -2.2], [-2, 1.95, -2.2], [-2.8, 2.5, -2.22], [-3.4, 2.8, -2.22]].map(([z, w, y]) => { const half = [[0, y], [w * 0.55, y], [w * 0.82, y + 0.14], [w * 0.98, y + 0.45], [w, -1.25], [w * 0.9, -1.0], [0, -1.0]]; return [...half, ...half.slice(1, -1).reverse().map(([x, yy]) => [-x, yy])].map(([x, yy]) => [x, yy, z]); }), M.hull, { name: 'Belly', crease: 45 });
  box(1.5, 2.6, 5.9, 0, 0.3, -0.35, M.black, { bevel: 0.1 });
  for (const z of [2.1, 1.2, 0.3, -0.6, -1.5, -2.4]) box(1.7, 2.1, 0.12, 0, 0.35, z, M.dark, { bevel: 0.03 });
  both((side, s) => {
    const P = { parent: side };
    // Steel tubes and the zigzag to the black beams.
    const tube = [[1.12, 2.2, 3.2], [1.07, 2.16, 1.95], [1.07, 1.98, 0.67], [1.17, 1.83, -0.76], [1.36, 1.62, -2.18], [1.62, 1.4, -3.6]];
    pipe(tube, 0.115, M.steel, { ...P, segments: 12, n: 24 });
    lathe([[0.17, -0.1], [0.17, 0.08], [0.12, 0.12]], 1.1, 2.19, 2.62, M.hull, 'z', { ...P, segments: 12 });
    [[2.0, 0.6], [1.6, 1.03], [1.23, 0.62], [0.83, 1.03], [0.41, 0.62], [0.07, 1.06], [-0.38, 0.67], [-0.75, 1.13], [-1.15, 0.79], [-1.54, 1.22], [-1.96, 0.92], [-2.36, 1.36], [-2.8, 1.04]].reduce((a, b, i) => { const p = ([z, x], k) => [x, (k % 2 ? 2.1 : 2.32) - (2 - z) * (k % 2 ? 0.125 : 0.02), z]; bar(p(a, i - 1), p(b, i), 0.045, 0.045, M.steel, P); return b; });
    // Beams.
    const beam = [[2.05, 0.43], [0.2, 0.43], [-0.05, 0.46], [-1.05, 0.61], [-3.7, 1.0]];
    sweep(beam.map(([z, x]) => [x, 2.33 - (2 - z) * 0.02, z]), rect(0.32, 0.1, 0.015), M.plate, { ...P, smooth: false });
    for (const [z, x] of [[1.85, 0.33], [1.85, 0.52], [-3.2, 0.86], [-3.3, 1.02]]) { const t = facing([x, 2.4 - (2 - z) * 0.02, z], [0, 1, 0], side); prism([[-0.045, -0.04], [0.045, -0.04], [0, 0.06]], 0, 0.012, M.orange, { parent: t, bevel: 0 }); }
    for (const z of [0.8, 0.35, -0.1]) cylinder(0.04, 0.03, 0.33, 2.36, z, M.black, 'y', { ...P, segments: 8 });
    // Frames that hold the pods.
    box(0.12, 0.16, 3.3, 2.32, 1.02, 0.18, M.light, { ...P, bevel: 0.03 }); box(0.12, 0.3, 5.4, 2.32, -1.38, 0.18, M.light, { ...P, bevel: 0.03 });
    for (const z of [1.66, -1.31]) { box(0.5, 1.4, 0.9, 1.95, -0.3, z, M.dark, { ...P, bevel: 0.05 }); box(0.34, 0.5, 1.1, 2.15, 0.55, z, M.plate, { ...P, bevel: 0.05 }); for (const e of [-0.3, 0.3]) box(0.5, 0.2, 0.12, 2.12, 0.15, z + e, M.steel, P); }
    for (const z of [2.3, 0.75, -0.6, -2.5]) { bar([1.0, -0.9, z], [2.35, 0.9, z], 0.09, 0.09, M.steel, P); cylinder(0.1, 1.5, 1.25, 0.6, z - 0.2, M.black, 'x', { ...P, segments: 10 }); }
    pipe([[0.9, 0.9, 2.2], [1.6, 1.15, 2.1], [1.75, 0.9, 1.3], [1.7, 0.4, 0.5]], 0.09, M.pipe, { ...P, segments: 8 }); pipe([[1.2, 1.0, -0.9], [1.75, 1.2, -1.1], [2.0, 0.9, -1.8], [1.9, 0.3, -2.3]], 0.09, M.pipe, { ...P, segments: 8 });
    pipe([[0.7, 1.6, 2.5], [1.0, 1.5, 1.6], [0.8, 1.45, 0.4], [1.0, 1.4, -0.8], [0.9, 1.3, -2.8]], 0.07, M.dark, { ...P, segments: 7 }); pipe([[1.3, -0.2, 2.5], [1.55, 0.1, 1.2], [1.4, -0.1, -0.6], [1.5, 0.2, -2.6]], 0.11, M.black, { ...P, segments: 8 });
    box(0.75, 0.12, 5.2, 1.95, -1.25, 0.1, M.black, P);
    // Different tanks on each side: a sphere to port, a drum to starboard.
    if (s === 'R') {
      lathe(steps(-Math.PI / 2, Math.PI / 2, 16).map((a) => [Math.max(0, 0.54 * Math.cos(a)), 0.54 * Math.sin(a)]), 1.55, 1.05, 0.28, M.dark, 'x', { ...P, segments: 26 }); lathe([[0.5, -0.05], [0.57, -0.05], [0.57, 0.05], [0.5, 0.05]], 1.55, 1.05, 0.28, M.black, 'z', { ...P, segments: 26 });
      cylinder(0.36, 0.05, 1.98, 1.05, 0.28, M.plate, 'x', { ...P, segments: 20 }); cylinder(0.12, 0.7, 1.55, 1.5, -0.25, M.dark, 'y', { ...P, segments: 12 });
    } else {
      lathe([[0, -0.95], [0.26, -0.95], [0.34, -0.85], [0.35, -0.1], [0.38, -0.08], [0.38, 0.02], [0.35, 0.04], [0.35, 0.75], [0.3, 0.86], [0.17, 0.9], [0.17, 1.15], [0, 1.15]], 1.6, 1.05, 0.2, M.dark, 'z', { ...P, segments: 22 });
      box(0.12, 0.02, 0.05, 1.6, 1.41, -0.15, M.red, P);
    }
    lathe([[0, -0.45], [0.36, -0.45], [0.42, -0.36], [0.42, 0.36], [0.36, 0.45], [0, 0.45]], 1.6, 0.85, -2.75, M.plate, 'z', { ...P, segments: 20 });
    // Twin bottles.
    lathe([[0, -1.25], [0.12, -1.25], [0.19, -1.15], [0.19, 1.0], [0.16, 1.12], [0.06, 1.2], [0, 1.2]], 0.2, 1.92, -2.15, M.plate, 'z', { ...P, segments: 14 }); for (const z of [-1.6, -2.35]) box(0.03, 0.012, 0.35, 0.2, 2.115, z, M.yellow, P);
  });
  box(0.56, 0.08, 0.96, 0, 2.27, 0.36, M.plate); for (let i = 0; i < 3; i++) for (const e of [-1, 1]) box(0.3, 0.012, 0.09, e * 0.12, 2.315, 0.6 - i * 0.22, M.light, { turn: [0, e * 0.7, 0] });
  lathe([[0, -0.55], [0.18, -0.55], [0.24, -0.45], [0.24, 0.5], [0, 0.5]], 0, 2.05, 1.45, M.plate, 'z', { segments: 16 }); box(0.16, 0.012, 0.13, 0, 2.3, 1.35, M.yellow);
  box(0.9, 0.12, 0.26, 0, 1.92, -2.75, M.black, { bevel: 0.03 }); pipe([[-0.35, 1.95, -0.35], [0, 2.0, -0.55], [0.3, 1.85, -0.8]], 0.07, M.plate, { segments: 8 }); box(1.2, 0.06, 0.1, 0, 2.02, -0.75, M.black);

  // MARK: Ore pods: four octagonal containers in their steel trays, each with its suction arm.
  const oct = (h, c = 0.47) => { const k = h * (1 - c); return [[h, -k], [h, k], [k, h], [-k, h], [-h, k], [-h, -k], [-k, -h], [k, -h]]; };
  const ring = (o, i, y0, y1, material, options, c) => skin([[o, y0], [o, y1], [i, y1], [i, y0], [o, y0]].map(([h, y]) => oct(h, c).map(([x, z]) => [x, y, z])), material, { caps: [false, false], crease: 25, ...options });
  const pod = (g) => {
    const P = { parent: g }, plate = (h, y1, y0, material, round = 0.02) => shell(oct(h), y1, y0, material, { ...P, cell: 9, round });
    // Bag: eight fabric walls with sunken middles and side creases.
    skin([[-1.98, 1.2], [-1.75, 1.22], [-1.2, 1.17], [-0.7, 1.14], [-0.2, 1.12], [0.2, 1.17], [0.55, 1.22]].map(([y, h], row) => oct(h).flatMap((p, i, all) => { const q = all[(i + 1) % 8], n = (i % 2 ? 1 : 1) * (row % 2 ? 0.012 : 0.03); return [0.0, 0.16, 0.2, 0.8, 0.84].map((t) => { const d = t > 0.18 && t < 0.82 ? 1 - n * 1.2 : t ? 1 : 1.012; return [(p[0] + (q[0] - p[0]) * t) * d, y, (p[1] + (q[1] - p[1]) * t) * d]; }); })), M.fabric, { ...P, name: 'OreBag', crease: 24 });
    const rim = (y, up) => { // hard rims above and below the bag
      const d = up ? 1 : -1;
      skin([[y, 1.24], [y + 0.02 * d, 1.3], [y + 0.22 * d, 1.3], [y + 0.32 * d, 1.22]].map(([yy, h]) => oct(h).map(([x, z]) => [x, yy, z])), M.dark, { ...P, crease: 20 });
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, corner = group('', 0, y + 0.13 * d, 0, g), face = group('', 0, y + 0.13 * d, 0, g);
        face.rotation.y = a; corner.rotation.y = a + Math.PI / 8;
        const f = i % 2 ? 1.352 : 1.3;
        box(i % 2 ? 0.75 : 1.1, 0.1, 0.03, 0, 0.02 * d, f + 0.005, i % 2 ? M.black : M.light, { parent: face }); if (i % 2 === 0) box(0.92, 0.028, 0.02, 0, 0.02 * d, f + 0.02, M.black, { parent: face });
        box(0.1, 0.22, 0.05, 0, 0, 1.44, M.light, { parent: corner }); box(0.06, 0.08, 0.07, 0, -0.05 * d, 1.44, M.black, { parent: corner });
      }
    };
    rim(0.45, true); rim(-1.86, false); rim(0.92, true); ring(1.27, 1.0, 0.74, 0.95, M.black, P);
    // Trays.
    for (const y of [0.57, -1.7]) {
      ring(1.5, 1.42, y, y + 0.34, M.light, P);
      for (let i = 0; i < 8; i += 2) { const f = group('', 0, y + 0.17, 0, g); f.rotation.y = (i * Math.PI) / 4; box(1.0, 0.3, 0.02, 0, 0, 1.505, i % 4 ? M.plate : M.light, { parent: f }); for (const x of [-0.6, 0.6]) for (const e of [-0.08, 0.08]) { bolt(f, x, e, 1.505, 0.03, M.black); } if (y < 0) for (const x of [-0.25, 0.25]) box(0.08, 0.17, 0.03, x, 0, 1.515, M.black, { parent: f }); else box(0.16, 0.12, 0.012, 0.3, 0, 1.518, M.yellow, { parent: f }); }
    }
    for (const [x, z] of [[-0.72, 1.47], [-0.72, -1.47]]) box(Math.abs(x) > 1 ? 0.06 : 0.12, 1.95, Math.abs(x) > 1 ? 0.12 : 0.06, x, -0.4, z, M.light, P);
    // Lid.
    skin([[1.24, 1.2], [1.3, 1.16], [1.38, 0.95], [1.4, 0.9]].map(([y, h]) => oct(h).map(([x, z]) => [x, y, z])), M.dark, { ...P, crease: 20 });
    for (let i = 0; i < 8; i++) { const c = group('', 0, 1.32, 0, g); c.rotation.y = (i * Math.PI) / 4 + Math.PI / 8; box(0.07, 0.05, 0.32, 0, 0.02, 1.1, M.light, { parent: c, turn: [0.32, 0, 0] }); const f = group('', 0, 1.33, 0, g); f.rotation.y = (i * Math.PI) / 4; box(i % 2 ? 0.42 : 0.62, 0.05, 0.13, 0, 0.02, 1.06, i % 2 ? M.plate : M.black, { parent: f, turn: [0.32, 0, 0] }); }
    ring(0.9, 0.78, 1.38, 1.52, M.light, P); ring(0.88, 0.74, 1.52, 1.68, M.dark, P); ring(0.8, 0.72, 1.68, 1.71, M.light, P); plate(0.78, 1.5, 1.4, M.black, 0);
    for (const [x, z, w, l] of [[0.62, 0, 0.2, 0.44], [0, 0.6, 0.44, 0.18], [0, -0.6, 0.44, 0.18]]) { box(w, 0.12, l, x, 1.62, z, M.light, { ...P, bevel: 0.02 }); for (const e of [-0.09, 0.09]) box(w > l ? 0.13 : 0.12, 0.02, w > l ? 0.11 : 0.13, x + (w > l ? e : 0), 1.685, z + (w > l ? 0 : e), M.black, P); }
    box(0.2, 0.012, 0.16, 0.42, 1.51, 0.42, M.yellow, { ...P, turn: [0, 0.7, 0] });
    // Pads underneath and the lower hatch.
    for (const [x, z] of [[0.95, 0.95], [-0.95, 0.95], [0.95, -0.95], [-0.95, -0.95]]) { box(0.44, 0.09, 0.85, x * 0.96, -2.29, z * 0.96, M.black, { ...P, bevel: 0.03, turn: [0, Math.sign(x * z) * (Math.PI / 4) + Math.PI / 2, 0] }); box(0.2, 0.12, 0.3, x * 0.92, -2.21, z * 0.92, M.dark, P); }
    ring(0.86, 0.79, -2.24, -2.16, M.light, P); plate(0.8, -2.14, -2.22, M.black, 0); for (const [x, z] of [[0.42, 0], [-0.42, 0], [0, 0.42], [0, -0.42]]) box(x ? 0.24 : 0.36, 0.05, x ? 0.36 : 0.24, x, -2.24, z, M.light, P); box(0.2, 0.012, 0.17, 0.4, -2.226, 0.38, M.yellow, { ...P, turn: [0, 0.7, 0] });
    // Suction arm, reaching inboard (−x).
    lathe([[0.32, 1.48], [0.32, 1.6], [0.27, 1.62], [0.29, 1.66], [0.25, 1.7], [0.27, 1.74], [0.22, 1.76]], 0, 0, 0, M.black, 'y', { ...P, segments: 16 }); lathe([[0.36, 1.5], [0.36, 1.56], [0.31, 1.57]], 0, 0, 0, M.steel, 'y', { ...P, segments: 18 });
    pipe([[0, 1.62, 0], [0, 1.8, 0], [-0.1, 1.93, 0], [-0.3, 1.97, 0], [-0.62, 1.95, 0]], 0.2, M.pipe, { ...P, segments: 12, n: 14 }); box(0.12, 0.012, 0.07, -0.42, 2.165, -0.05, M.yellow, P);
    const X = (profile, x, material, k = 18) => lathe(profile, x, 1.93, 0, material, 'x', { ...P, segments: k });
    X([[0, -0.2], [0.24, -0.2], [0.26, -0.14], [0.26, 0.14], [0.24, 0.2], [0, 0.2]], -0.72, M.black); X([[0.215, -0.06], [0.215, 0.06]], -0.98, M.pipe);
    X([[0.2, -0.45], [0.28, -0.42], [0.3, 0.36], [0.24, 0.44]], -1.46, M.plate); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; box(0.76, 0.05, 0.05, -1.46, 1.93 + Math.cos(a) * 0.3, Math.sin(a) * 0.3, i % 3 ? M.steel : M.black, { ...P, turn: [a, 0, 0] }); }
    X([[0, -0.16], [0.3, -0.16], [0.32, -0.1], [0.32, 0.06], [0.27, 0.14], [0, 0.14]], -1.98, M.black); X([[0.17, -0.45], [0.17, 0.3]], -2.45, M.pipe, 12); X([[0.2, -0.05], [0.2, 0.05]], -2.2, M.steel, 12);
    const yoke = [[-0.95, 2.02, 0.62], [-1.9, 2.02, 0.64], [-2.05, 2.02, 0.5], [-2.05, 2.02, -0.5], [-1.9, 2.02, -0.64], [-0.95, 2.02, -0.62]]; sweep(yoke, rect(0.09, 0.07, 0.015), M.plate, { ...P, smooth: false });
    for (const e of [-1, 1]) {
      box(0.18, 0.16, 0.2, -0.92, 2.0, e * 0.62, M.light, { ...P, bevel: 0.03 }); bar([-0.86, 2.02, e * 0.42], [-0.86, 2.02, e * 1.02], 0.05, 0.05, M.steel, P); box(0.16, 0.2, 0.16, -0.86, 2.02, e * 0.98, M.plate, { ...P, bevel: 0.03 }); box(0.1, 0.11, 0.17, -0.78, 2.02, e * 0.98, M.black, P);
      box(0.12, 0.2, 0.3, -0.84, 2.02, e * 0.42, M.light, { ...P, turn: [0, 0, 0.35] }); bar([-0.9, 1.94, e * 0.55], [-0.62, 1.55, e * 0.46], 0.05, 0.05, M.black, P);
    }
    pipe([[-0.7, 2.18, 0], [-0.82, 2.38, 0.06], [-1.15, 2.4, 0.32], [-1.35, 2.2, 0.42], [-1.6, 2.1, 0.44], [-1.8, 1.9, 0.38]], 0.05, M.black, { ...P, segments: 7, n: 18 }); pipe([[-0.45, 1.7, -0.6], [-0.7, 1.95, -0.45], [-1.2, 2.05, -0.4], [-1.75, 1.95, -0.44], [-2.1, 1.7, -0.4]], 0.035, M.black, { ...P, segments: 6 });
    cylinder(0.08, 0.14, -0.7, 2.18, 0, M.black, 'y', { ...P, segments: 10 }); box(0.4, 0.04, 0.12, -1.5, 2.1, -0.26, M.black, { ...P, turn: [-0.7, 0, 0] });
  };
  const podNames = [];
  both((side, s) => {
    for (const [z, f] of [[1.66, 'F'], [-1.31, 'B']]) { const g = group(`OrePod_${s}${f}`, 3.92, 0, z, side); podNames.push(g.name); pod(g); }
    // Triangle plates between the trays.
    for (const y of [0.6, -1.66]) { const g = group('', 0, y, 0, side); shell([[2.45, 0.92], [2.45, -0.57], [3.2, 0.175]], 0.28, 0, M.light, { parent: g, cell: 9, round: 0.02 }); shell([[2.62, 0.45], [2.62, -0.1], [2.88, 0.175]], 0.29, -0.01, M.black, { parent: g, cell: 9, round: 0 }); for (const [x, z] of [[2.55, 0.62], [2.55, -0.27], [3.0, 0.175]]) for (const h of [0.29, -0.01]) cylinder(0.045, 0.02, x, h, z, M.black, 'y', { parent: g, segments: 8 }); }
  });

  // MARK: Rear hull.
  const bodyRow = (z, grow = 0) => {
    const w = RW(z) + grow, e = RE(z), n = RN(z), half = [];
    for (const a of steps(0, Math.PI / 2, 10)) half.push([w * Math.pow(Math.sin(a), 2 / n), e + (RT(z) + grow - e) * Math.pow(Math.cos(a), 2 / n)]);
    for (const a of steps(Math.PI / 2, 0, 10)) half.push([w * Math.pow(Math.sin(a), 2 / n), -e + (RB(z) - grow + e) * Math.pow(Math.cos(a), 2 / n)]);
    return [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]);
  };
  skin([-3.2, -3.4, -3.65, -3.95, -4.4, -5, -5.7, -6.4, -7.1, -7.7, -8.3, -9, -9.7, -10.4, -11.1, -11.6, -11.9].map((z) => bodyRow(z)), M.hull, { name: 'RearHull', crease: 45 });
  skin([-11.9, -12.15, -12.42].map((z) => bodyRow(z, 0.004)), M.blue, { crease: 45 });
  prism([[-2.3, -0.9], [2.3, -0.9], [2.45, 0.6], [1.9, 0.95], [-1.9, 0.95], [-2.45, 0.6]], -3.3, -3.12, M.black, { radius: 0.2 });
  // Dorsal exhaust fairing: rounded, free of the hull at its aft end.
  const fairRow = (z, grow = 0) => { const w = FW(z) + grow, t = FT(z) + grow, b = FB(z) - grow; return slot(2 * w, t - b, (t - b) / 2 * 0.96, 7).map(([x, y]) => [x, y + (t + b) / 2, z]); };
  skin([-4.1, -4.5, -5, -5.8, -6.6, -7.3, -8, -8.6, -9.2, -9.9, -10.6, -11.4, -12.0].map((z) => fairRow(z)), M.hull, { name: 'Dorsal', crease: 45 });
  skin([fairRow(-12.0, 0.006), fairRow(-12.22, 0.006)], M.blue, { crease: 45, caps: [true, false] });
  skin([fairRow(-12.2, 0.01), fairRow(-12.3, 0.01), fairRow(-12.33, -0.02), fairRow(-12.33, -0.08), fairRow(-12.1, -0.09)], M.light, { crease: 40, caps: [true, false] });
  prism(fairRow(-12.2, -0.08).map(([x, y]) => [x, y]), -12.24, -12.2, M.black, { bevel: 0 }); for (let i = 0; i < 30; i++) box(0.025, 0.24, 0.05, -1.09 + i * 0.075, 1.54, -12.27, M.dark); for (const x of [-0.72, 0.72]) box(0.05, 0.3, 0.09, x, 1.54, -12.27, M.steel);
  // Long tapering spikes over it.
  both((side) => {
    const P = { parent: side }, y = (z) => FT(z) - 0.02;
    const cone = (za, zb, material, k = 0) => skin(steps(0, 1, Math.max(1, Math.round((za - zb) / 0.7))).map((t) => { const z = za + (zb - za) * t, r = (z > -7.18 ? 0.35 : 0.35 * Math.pow(Math.max(0.02, (z + 11.7) / 4.52), 0.62)) + k; return steps(0, 1, 16).slice(0, -1).map((u) => [0.97 - (z > -9 ? 0 : (-9 - z) * 0.01) + Math.cos(u * Math.PI * 2) * r, y(z) - 0.12 + Math.sin(u * Math.PI * 2) * r * 0.88, z]); }), material, { ...P, crease: 50 });
    cone(-4.6, -5.72, M.black); cone(-5.6, -5.75, M.steel, 0.01); cone(-5.9, -7.18, M.blue); cone(-7.18, -11.3, M.hull); cone(-11.3, -11.68, M.black, 0.005); cone(-5.72, -5.92, M.black, 0.004);
    for (let i = 0; i < 6; i++) { const a = -1.2 + i * 0.48; box(0.055, 0.012, 0.27, 0.97 + Math.sin(a) * 0.352, y(-6) - 0.12 + Math.cos(a) * 0.312, -6.05, M.orange, { ...P, turn: [0, 0.5, -a] }); }
    // Tear-shaped blisters.
    const tear = (x, z, l, w, h, yy, skew) => skin(steps(0, 1, 9).map((t) => { const k = Math.max(0.03, Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.75)); return steps(0, 1, 14).slice(0, -1).map((u) => { const a = u * Math.PI * 2, zz = z - (t - 0.4) * l, xx = x + (t - 0.4) * skew; return [xx + Math.cos(a) * w * k, yy(xx, zz) + Math.sin(a) * h * k, zz]; }); }), M.hull, { ...P, crease: 60 });
    tear(2.06, -5.55, 1.65, 0.22, 0.13, (x, z) => FT(z) - 0.32, 0); tear(2.85, -8.85, 1.55, 0.3, 0.1, (x, z) => bodyY(x, z, true), -0.35);
  });

  // MARK: Hoop where the trusses meet the hull.
  {
    const path = [[2.42, 0.75, -2.55, -3.2], [2.4, 1.15, -2.68, -3.45], [2.33, 1.6, -2.95, -4.1], [2.2, 2.0, -3.18, -4.62], [2.0, 2.36, -3.42, -4.95], [1.68, 2.58, -3.62, -5.12], [1.28, 2.68, -3.78, -5.3], [0.6, 2.7, -3.9, -5.42], [0, 2.7, -3.92, -5.45]];
    const all = [...path, ...path.slice(0, -1).reverse().map(([x, y, a, b]) => [-x, y, a, b])];
    const rows = all.map(([x, y, a, b], i) => {
      const p = all[Math.max(0, i - 1)], q = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l], t = 0.09;
      return [[t, a - 0.05], [t * 0.3, a + 0.02], [-t, a - 0.02], [-t, b + 0.02], [0, b - 0.03], [t, b + 0.03], [t, (a + b) / 2]].map(([o, z]) => [x + n[0] * o, y + n[1] * o, z]);
    });
    skin(rows, M.hull, { name: 'Hoop', crease: 45 });
    shell([[1.28, -4.02], [1.28, -5.32], [0, -5.44], [-1.28, -5.32], [-1.28, -4.02], [0, -4.05]], 2.8, 2.7, M.blue, { cell: 9, round: 0.02 });
    both((side) => { bar([1.12, 2.815, -4.15], [1.12, 2.815, -5.2], 0.05, 0.03, M.black, { parent: side }); shell([[0.86, -4.2], [0.86, -5.25], [0.72, -5.25], [0.72, -4.45], [0.45, -4.38], [0.36, -4.6], [0.28, -4.6], [0.3, -4.2]], 2.825, 2.75, M.blue, { parent: side, cell: 9, round: 0.02 }); });
  }

  // MARK: Tail: the wide engine mouth, its two blue grilles, flat side plates.
  both((side, s) => {
    const P = { parent: side };
    cylinder(0.06, 0.06, 3.12, 0, -12.38, s === 'R' ? M.navRed : M.navGreen, 'x', { ...P, segments: 10 });
    shell([[2.6, -6.6], [3.96, -6.6], [3.93, -7.3], [3.7, -8.86], [3.36, -10.99], [3.11, -12.45], [3.0, -12.68], [2.78, -12.8], [2.45, -12.84], [1.5, -12.7]], (x, z) => 0.3 - 0.13 * clamp((-7 - z) / 5), (x, z) => -0.3 + 0.13 * clamp((-7 - z) / 5), M.hull, { ...P, cell: 0.8, round: 0.05, name: 'TailPlate' });
    for (const f of [1, -1]) { const g = group('', 2.57, f * 0.165, -12.27, side); if (f < 0) g.rotation.x = Math.PI; lathe([[0.31, 0], [0.31, 0.03], [0.26, 0.035], [0.22, 0.0], [0.2, 0.02], [0.14, 0.02], [0.13, 0.04], [0.07, 0.04], [0.06, 0.02], [0, 0.02]], 0, 0, 0, M.plate, 'y', { parent: g, segments: 24 }); }
    // Lit slot in the flank.
    const f = facing([3.375, 0, -11.02], [1, 0, -0.158], side), Q = { parent: f };
    prism([[-1.2, -0.12], [-1.0, -0.17], [1.3, -0.11], [1.3, 0.11], [-1.0, 0.17], [-1.2, 0.12]], -0.12, 0.012, M.black, { ...Q, bevel: 0, radius: 0.03 }); const v = group('', -0.6, 0, -0.005, f); vent(v, 0.9, 0.24, 14); box(1.1, 0.12, 0.02, 0.6, 0, 0.015, M.dark, Q);
  });
  {
    const outer = [[2.72, 0.02], [2.72, 0.15], [1.66, 0.27], [1.46, 0.5], [1.14, 0.63], [0, 0.63]], inner = [[2.58, 0.01], [2.58, 0.09], [1.56, 0.17], [1.36, 0.43], [1.07, 0.54], [0, 0.54]];
    const full = (p) => [...p, ...p.slice(0, -1).reverse().map(([x, y]) => [-x, y]), ...p.map(([x, y]) => [-x, -y]), ...p.slice(0, -1).reverse().map(([x, y]) => [x, -y])].filter(([x, y], i, all) => { const q = all[(i + 1) % all.length]; return Math.hypot(x - q[0], y - q[1]) > 1e-4; });
    const zr = (x, d) => -12.92 + Math.pow(Math.abs(x) / 2.72, 2) * 0.34 + d;
    const R = (p, d, k = 1) => full(p).map(([x, y]) => [x * (k === 1 ? 1 : 0.985), y * k, zr(x, d)]);
    skin([R(outer, 0.56, 1.1), R(outer, 0.18, 1.06), R(outer, 0.02), R(outer, 0, 0.99), R(inner, 0, 1.03), R(inner, 0.03), R(inner, 0.4)], M.light, { name: 'TailRim', caps: [false, true], crease: 35 });
    prism(full(inner), -12.55, -12.45, M.black, { bevel: 0 });
    skin([R(inner, 0.04, 0.985), R(inner, 0.42, 0.93)], M.black, { caps: [false, true] });
    for (const f of [1, -1]) { const g = group('', 0, f * 0.28, -12.55, root); prism(slot(2.6, 0.22), -0.06, 0.02, M.glow, { parent: g, bevel: 0 }); for (let i = 0; i < 26; i++) box(0.022, 0.24, 0.05, -1.25 + i * 0.1, 0, -0.07, M.black, { parent: g }); prism(slot(2.75, 0.34, 0.16).concat(), -0.02, 0.01, M.dark, { parent: g, bevel: 0 }); }
    box(3.3, 0.13, 0.3, 0, 0, -12.7, M.plate, { bevel: 0.03 }); for (const y of [0.035, -0.035]) box(2.9, 0.012, 0.02, 0, y, -12.855, M.black);
    both((side) => { box(0.78, 0.05, 0.05, 2.12, 0, -12.6, M.lamp, { parent: side }); box(1.0, 0.13, 0.1, 2.05, 0, -12.56, M.black, { parent: side }); for (const y of [0.04, -0.04]) prism([[-0.03, -0.025], [0.03, 0], [-0.03, 0.025]], -12.87, -12.85, M.orange, { parent: side, bevel: 0 }).position.set(1.52, y, 0); });
  }
  // Floodlights and clamps between the two exhausts.
  both((side) => { box(0.26, 0.3, 0.3, 0.98, 0.98, -11.85, M.light, { parent: side, bevel: 0.05 }); box(0.17, 0.17, 0.02, 0.98, 1.0, -12.01, M.lamp, { parent: side }); sweep([[0.56, 1.32, -11.6], [0.56, 1.24, -12.0], [0.56, 1.0, -12.12], [0.56, 0.78, -12.0]], rect(0.32, 0.09, 0.02), M.plate, { parent: side }); });
  cylinder(0.05, 0.06, 0, 1.86, -12.2, M.lamp, 'y', { segments: 8 });
  box(0.95, 0.3, 0.9, 0, 1.05, -11.6, M.black);

  // MARK: Nacelles on their round bridges; they tip up for landing.
  const PIVOT = -5.57;
  both((side, s) => {
    lathe([[1.75, 3.35], [1.72, 3.75], [1.62, 3.96], [1.5, 4.02], [1.36, 4.0], [1.32, 3.9]], 0, 0.05, PIVOT, M.hull, 'x', { parent: side, segments: 48 }).scale.set(0.8, 1, 1);
    const dish = lathe([[1.32, 3.9], [1.28, 3.86], [0, 3.86]], 0, 0.05, PIVOT, M.black, 'x', { parent: side, segments: 36 }); dish.scale.set(0.8, 1, 1);
    const n = group(`Nacelle_${s}`, 5.0, 0, PIVOT, side), w = group('', -5.0, 0, -PIVOT, n), P = { parent: w };
    const X = 6.7, R = 1.08;
    // Bridge: dark drum with its grille, steel cover in front.
    lathe([[0, 3.8], [1.0, 3.82], [1.0, 3.9], [0.94, 3.94], [0.94, 4.0], [1.0, 4.04], [1.0, 5.7]], 0, 0, -6.06, M.dark, 'x', { ...P, segments: 36 });
    for (let i = 0; i < 15; i++) { const a = -2.0 + i * 0.29; for (const x of [4.2, 4.42]) { const c = Math.cos(a), q = Math.sin(a); box(0.19, 0.2, 0.025, x, q * 1.005, -6.06 - c * 1.005, M.black, { ...P, turn: [-a, 0, 0] }); } }
    { const g = flank(w); const U = (k) => [[-5.95, 1.06 - k], [-5.1, 1.06 - k], ...steps(Math.PI / 2, -Math.PI / 2, 10).map((a) => [-5.1 + Math.cos(a) * (1.06 - k), Math.sin(a) * (1.06 - k)]), [-5.95, -1.06 + k]]; const o = U(0), i = U(0.05); const rowsAt = (p, x) => p.map(([z, y]) => [z, x, y]); skin([rowsAt(i, 4.0), rowsAt(o, 4.02), rowsAt(o, 5.02)], M.hull, { parent: g, crease: 30 }); }
    for (const y of [1.07, -1.07]) { shell([[4.02, -5.9], [5.75, -5.9], [5.72, -6.3], [5.4, -6.15], [5.0, -5.95], [4.6, -5.9]], Math.max(y, y * 0.9), Math.min(y, y * 0.9), M.hull, { ...P, cell: 9, round: 0 }); box(0.32, 0.03, 0.06, 4.35, y * 0.985, -5.98, M.amber, P); box(0.12, 0.03, 0.14, 4.95, y * 0.99, -6.05, M.light, P); }
    // Main shell: a drum outside, a tall flat-sided block inside.
    const section = (h, k = 1) => { const r = R * k, p = steps(-Math.PI / 2, Math.PI / 2, 14).map((a) => [X + Math.cos(a) * r, Math.sin(a) * r]); const c = Math.max(h, 1.09) * k; return [...p, [6.72, 1.085 * k], [6.42, Math.min(c, 1.45)], [6.2, c], [6.1, c], [5.68, c], [5.6, c - 0.08], [5.6, 0.4], [5.6, -0.4], [5.6, -c + 0.08], [5.68, -c], [6.1, -c], [6.2, -c], [6.42, -Math.min(c, 1.45)], [6.72, -1.085 * k]]; };
    skin([[-4.83, 1.09, 1], [-4.95, 1.13, 1], [-5.4, 1.38, 1], [-5.9, 1.66, 1], [-6.4, 1.67, 1], [-7.4, 1.67, 1], [-8.4, 1.67, 1], [-8.62, 1.58, 1], [-8.74, 1.3, 1], [-8.95, 1.1, 1], [-9.05, 1.08, 0.98]].map(([z, h, k]) => section(h, k).map(([x, y]) => [x, y, z])), M.hull, { ...P, name: 'NacelleShell', caps: [false, true], crease: 32 });
    // Grey front housing, slanting back to the bridge, with two slots above and below.
    surface([[-4.42, 1.0, 5.72], [-4.5, 1.05, 5.68], [-4.86, 1.1, 5.55]].map(([z, r, x]) => { const p = steps(-Math.PI / 2, Math.PI / 2, 14).map((a) => [X + Math.cos(a) * r, Math.sin(a) * r]); return [...p, [6.2, r * 1.0], [x + 0.15, r * 0.98], [x, r * 0.85], [x, 0.3], [x, -0.3], [x, -r * 0.85], [x + 0.15, -r * 0.98], [6.2, -r * 1.0], p[0]].map(([a, b]) => [a, b, z]); }), M.plate, (m) => [6.5, 0, m[2] - 0.3], { ...P, crease: 35 });
    skin([[5.78, -4.45, 1.0], [5.5, -4.24, 1.04], [5.2, -4.06, 1.07], [4.98, -4.02, 1.08]].map(([x, z, h]) => [[-5.94, -h], [-5.1, -h], ...steps(-Math.PI / 2, Math.PI / 2, 10).slice(1, -1).map((a) => [-5.1 + Math.cos(a) * (z + 5.1), Math.sin(a) * h]), [-5.1, h], [-5.94, h]].map(([zz, y]) => [x, y, zz])), M.plate, { ...P, crease: 35 });
    for (const f of [1, -1]) {
      const y = (z) => 1.09 + clamp((-4.75 - z) / 1.15) * 0.585, T = (p, a, b, material, o = {}) => shell(p, f > 0 ? (x, z) => y(z) + a : (x, z) => -y(z) + b, f > 0 ? (x, z) => y(z) - b : (x, z) => -y(z) - a, material, { ...P, cell: 0.5, round: 0.02, ...o });
      T([[5.62, -4.75], [6.55, -4.72], [6.4, -5.1], [6.22, -5.75], [5.62, -5.8]], 0.025, 0.05, M.plate);
      for (const z of [-5.02, -5.42]) { const g = facing([5.95, f * (y(z) + 0.03), z], [0, f, 0.5], w); vent(g, 0.72, 0.17); }
      // Pack in its bay: hoses, amber triangle, two bottles, rails.
      const Y = f * 1.67, U = (v) => Y + f * v;
      shell([[5.72, -6.05], [6.28, -6.05], [6.28, -8.62], [5.72, -8.62]], Math.max(U(0.012), U(-0.02)), Math.min(U(0.012), U(-0.02)), M.black, { ...P, cell: 9, round: 0 });
      for (const x of [5.7, 6.3]) box(0.06, 0.12, 2.5, x, U(0.03), -7.3, M.plate, { ...P, bevel: 0.02 });
      for (const x of [5.88, 6.12]) { cylinder(0.115, 1.15, x, U(0.0), -8.02, M.dark, 'z', { ...P, segments: 12, bevel: 0.08 }); for (const z of [-7.75, -8.15]) cylinder(0.122, 0.05, x, U(0), z, M.black, 'z', { ...P, segments: 12 }); pipe([[x + Math.sign(x - 6) * 0.02, U(0.04), -7.4], [x, U(0.07), -7.0], [6 + (x - 6) * 0.35, U(0.07), -6.75], [6, U(0.05), -6.5]], 0.035, M.red, { ...P, segments: 6 }); }
      box(0.4, 0.1, 0.55, 6, U(0.02), -7.1, M.dark, { ...P, bevel: 0.02 }); for (let i = 0; i < 3; i++) box(0.34, 0.03, 0.05, 6, U(0.075), -7.28 - i * 0.07, M.black, P); box(0.3, 0.12, 0.3, 6, U(0), -6.32, M.dark, { ...P, bevel: 0.03 });
      prism([[-0.1, -0.09], [0.1, -0.09], [0, 0.1]], 0, 0.03, M.amber, { parent: facing([6, U(0.07), -6.75], [0, f, 0], w), bevel: 0.008 });
      for (const x of [5.72, 6.28]) box(0.05, 0.2, 0.12, x, U(0.02), -8.62, M.dark, P);
      // Long strakes on the drum.
      const a = 0.62 * f, c = Math.cos(a), q = Math.sin(a); skin([[-5.25, 0.005], [-5.4, 0.05], [-7.75, 0.05], [-7.85, 0.005]].map(([z, h]) => [[-0.05, -0.02], [0.05, -0.02], [0.03, h], [-0.03, h]].map(([t, r]) => [X + c * (R + r) - q * t, q * (R + r) + c * t, z])), M.plate, { ...P, crease: 20 });
    }
    // Intake: rim, stator, blue ring, spinner.
    let aft = false;
    const Z = (profile, material, k = 40, crease = 30) => lathe(aft ? [...profile].reverse() : profile, X - 0.02, 0, 0, material, 'z', { ...P, segments: k, crease });
    Z([[1.0, -4.55], [1.03, -4.44], [1.0, -4.38], [0.92, -4.38], [0.88, -4.46], [0.86, -4.75]], M.plate); Z([[0.86, -4.75], [0.74, -4.8], [0.72, -4.86]], M.black);
    Z([[0.71, -4.84], [0.66, -4.86]], M.glow); Z([[0.66, -4.86], [0.55, -4.88], [0.52, -4.8]], M.black); Z([[0.53, -4.79], [0.5, -4.77], [0.48, -4.8]], M.steel); Z([[0.48, -4.82], [0.3, -4.95]], M.black); Z([[0.3, -4.95], [0.26, -4.78], [0.12, -4.7], [0.09, -4.72]], M.dark, 24); Z([[0.09, -4.72], [0, -4.7]], M.glow, 14);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); bar([X + c * 0.29, q * 0.29, -4.87], [X + c * 0.48, q * 0.48, -4.8], 0.02, 0.05, M.plate, P); if (i % 3 === 0) box(0.13, 0.09, 0.07, X + c * 0.7, q * 0.7, -4.81, M.black, { ...P, turn: [0, 0, a] }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; box(0.05, 0.42, 0.12, X + Math.cos(a) * 1.0, Math.sin(a) * 1.0, -4.42, M.black, { ...P, turn: [0, 0, a] }); }
    // Nozzle.
    aft = true;
    Z([[1.0, -9.04], [0.98, -9.2], [0.92, -9.28], [0.8, -9.3], [0.72, -9.28], [0.7, -9.5], [0.66, -9.5], [0.63, -9.24]], M.black); Z([[0.78, -9.29], [0.76, -9.32], [0.73, -9.3]], M.steel);
    Z([[0.55, -9.02], [0.5, -8.9], [0.46, -9.04], [0.44, -9.04]], M.steel); Z([[0.6, -9.16], [0.55, -9.05]], M.glow); Z([[0.44, -9.04], [0.32, -8.95]], M.glow); Z([[0.32, -8.95], [0.3, -9.08], [0.26, -9.08]], M.steel, 24); Z([[0.26, -9.08], [0.14, -9.02]], M.glow, 24); Z([[0.14, -9.02], [0.13, -9.14], [0.09, -9.14]], M.steel, 16); Z([[0.09, -9.14], [0, -9.12]], M.glow, 12);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); box(0.045, 0.1, 0.24, X - 0.02 + c * 0.7, q * 0.7, -9.38, M.dark, { ...P, turn: [0, 0, a] }); if (i % 2) bar([X + c * 0.44, q * 0.44, -8.98], [X + c * 0.6, q * 0.6, -9.2], 0.02, 0.04, M.dark, P); }
    // Latches round the aft end.
    for (const a of [0, 0.98, -0.98]) {
      const g = group('', X, 0, 0, w); g.rotation.z = a; const Q = { parent: g };
      shell([[1.04, -8.2], [1.1, -8.2], [1.1, -9.0], [1.04, -9.0]], 0.24, -0.24, M.light, { ...Q, cell: 9, round: 0.02 }); shell([[1.05, -8.28], [1.115, -8.28], [1.115, -9.02], [1.05, -9.02]], 0.17, -0.17, M.black, { ...Q, cell: 9, round: 0 });
      box(0.12, 0.2, 0.62, 1.14, 0, -8.72, M.dark, { ...Q, bevel: 0.03 }); box(0.12, 0.26, 0.2, 1.13, 0, -8.98, M.black, { ...Q, bevel: 0.03 }); box(0.05, 0.1, 0.24, 1.2, 0, -8.66, M.steel, Q); for (const y of [-0.12, 0.12]) box(0.1, 0.05, 0.34, 1.12, y, -9.1, M.dark, { ...Q, turn: [0, 0.35, 0] });
    }
    prism([[5.62, 1.0], [6.35, 1.0], [5.72, 0.35], [5.62, 0.35]], -9.08, -8.94, M.light, { ...P, bevel: 0.02 }); prism([[5.62, -1.0], [6.35, -1.0], [5.72, -0.35], [5.62, -0.35]], -9.08, -8.94, M.light, { ...P, bevel: 0.02 });
    // Two manoeuvring thrusters inboard, fed by gold bellows.
    for (const [x, y, z0, z1] of [[5.28, 0.62, -7.9, -9.22], [4.98, 0.1, -8.1, -9.47]]) {
      const g = group('', x, y, 0, w), Q = { parent: g }, l = (p, m, k = 18) => lathe([...p].reverse(), 0, 0, 0, m, 'z', { ...Q, segments: k });
      l([[0, z0], [0.24, z0], [0.25, z0 - 0.08], [0.25, z0 - 0.42], [0.21, z0 - 0.46]], M.black); l([[0.22, z0 - 0.46], [0.22, z0 - 0.72]], M.steel); l([[0.25, z0 - 0.7], [0.25, z0 - 0.98], [0.2, z1 + 0.2], [0.14, z1 + 0.16]], M.dark); l([[0.15, z1 + 0.2], [0.14, z1], [0.11, z1], [0.1, z1 + 0.14]], M.steel, 14); l([[0.11, z1 + 0.1], [0, z1 + 0.1]], M.glow, 12);
      pipe([[0.1, -0.3 + y * 0.2, -6.85], [0.05, -0.1, -7.3], [0, 0, -7.6], [0, 0, z0 + 0.02]], 0.17, M.gold, { ...Q, segments: 12, n: 10 }); for (let i = 0; i < 6; i++) cylinder(0.185, 0.03, 0, 0, z0 + 0.06 + i * 0.07, M.gold, 'z', { ...Q, segments: 12, bevel: 0 });
      box(0.36, 0.3, 0.34, 0.12, 0, z0 - 0.26, M.black, { ...Q, bevel: 0.05 });
    }
    box(0.3, 0.75, 0.16, 5.45, 0.08, -8.2, M.dark, { ...P, bevel: 0.05 }); pipe([[5.3, -0.35, -8.3], [5.25, -0.6, -8.25], [5.3, -0.75, -7.6], [5.4, -0.7, -7.0]], 0.07, M.steel, { ...P, segments: 8 }); pipe([[5.1, -0.15, -8.35], [5.05, -0.35, -8.2], [5.15, -0.45, -7.4]], 0.035, M.steel, { ...P, segments: 6 });
  });

  // MARK: Ventral pod with its radiator mouth, and the round tractor plate ahead of it.
  const KW = spline([[-2.85, 1.45], [-3.2, 1.54], [-5, 1.38], [-6.54, 1.22], [-7.5, 1.18], [-8.33, 0.98], [-9.0, 0.75]]);
  const KB = spline([[-2.85, -3.2], [-3.2, -3.27], [-5.33, -3.08], [-7.5, -2.82], [-8.4, -2.62], [-9.0, -2.42]]);
  const keel = (z, k = 0) => { const w = KW(z) - k, b = KB(z) + k, t = z < -8 ? -1.7 - (-8 - z) * 0.38 : -1.7; const half = [[0, b], [w * 0.55, b + 0.01], [w * 0.8, b + 0.09], [w * 0.94, b + 0.26], [w, b + 0.55], [w * 0.98, t]]; return [...half, ...half.slice(1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]); };
  skin([-2.85, -3.0, -3.6, -4.4, -5.2, -6, -6.8, -7.5].map((z) => keel(z)), M.hull, { name: 'Ventral', crease: 45 });
  skin([keel(-7.5, -0.004), keel(-8, 0), keel(-8.5, 0), keel(-9.0, 0.02), keel(-9.02, 0.1), keel(-7.9, 0.14)], M.plate, { crease: 45, caps: [false, true] }); for (let i = 0; i < 5; i++) box(1.2 - i * 0.1, 0.04, 0.3, 0, -1.92 - i * 0.09, -8.6 + i * 0.05, M.dark, { turn: [0.5, 0, 0] });
  prism([[-1.3, -2.3], [1.3, -2.3], [1.32, -2.7], [1.1, -3.08], [-1.1, -3.08], [-1.32, -2.7]], -2.84, -2.78, M.black, { radius: 0.1 }); for (let i = 0; i < 21; i++) for (const t of [0.5, -0.5]) box(0.018, 0.8, 0.02, -1.1 + i * 0.11, -2.68, -2.77, M.plate, { turn: [0, 0, t] }); for (const x of [-0.45, 0.45]) box(0.05, 0.74, 0.05, x, -2.68, -2.76, M.dark);
  {
    const g = group('', 0, 0, -1.05), P = { parent: g };
    lathe([[1.4, -2.2], [1.62, -2.38], [1.67, -2.5], [1.66, -2.6], [1.5, -2.68], [1.47, -2.65], [1.43, -2.65], [1.41, -2.7], [1.25, -2.74], [0.72, -2.8], [0.66, -2.8], [0.65, -2.7]].reverse(), 0, 0, 0, M.hull, 'y', { ...P, segments: 56, crease: 30 }); lathe([[0, -2.77], [0.64, -2.77], [0.65, -2.7]], 0, 0, 0, M.plate, 'y', { ...P, segments: 32 });
    lathe([[1.43, -2.655], [1.47, -2.655]], 0, 0, 0, M.black, 'y', { ...P, segments: 48 });
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + Math.PI / 6, k = group('', Math.sin(a) * 0.98, -2.775, Math.cos(a) * 0.98, g); k.rotation.y = a; box(0.16, 0.05, 0.36, 0, 0, 0, M.black, { parent: k }); cylinder(0.075, 0.08, 0, -0.02, 0.05, M.steel, 'y', { parent: k, segments: 10 }); }
    for (let i = 0; i < 3; i++) { const a0 = (i * Math.PI * 2) / 3 - 0.36, arc = (r, b0, b1, n = 8) => steps(b0, b1, n).map((a) => [Math.sin(a) * r, Math.cos(a) * r]); shell([...arc(1.27, a0, a0 + 0.72), ...arc(0.86, a0 + 0.12, a0 + 0.6, 4).reverse()], -2.7, -2.83, M.light, { ...P, cell: 9, round: 0.02 }); shell([...arc(1.35, a0, a0 + 0.72), ...arc(1.28, a0, a0 + 0.72).reverse()], -2.68, -2.8, M.blueLamp, { ...P, cell: 9, round: 0 }); }
    both((side) => slab([[-0.45, -2.2], [-0.5, -2.48], [-1.62, -2.48], [-1.7, -2.2]], 1.35, 2.06, M.hull, { parent: side, bevel: 0.08 }));
  }

  // MARK: Landing gear: a two-sided skid under the nose, two long skids aft. Built stored, lying
  // forward; `angle` turns them down and the feet turn back to stay level.
  const GROUND = -4.25;
  const skid = (f, w, l0, l1, parts = M.black) => { // sole on the ground plane at y = -h below the ankle
    const h = 0.42, P = { parent: f };
    slab([[l1 + 0.05, -h + 0.34], [l1 - 0.25, -h], [l0 + 0.3, -h], [l0, -h + 0.16], [l0 + 0.05, -h + 0.22], [l1 - 0.3, -h + 0.1], [l1, -h + 0.4]], w[0], w[1], parts, { ...P, bevel: 0.015 });
    slab([[l1 - 0.55, -h + 0.08], [0.35, -h + 0.34], [0.12, 0.12], [-0.18, 0.12], [-0.4, -h + 0.3], [l0 + 0.3, -h + 0.08]], w[0] + 0.05, w[1] - 0.05, M.dark, { ...P, bevel: 0.03 });
    for (let i = 0; i < 4; i++) box(w[1] - w[0] - 0.08, 0.04, 0.07, (w[0] + w[1]) / 2, -h + 0.13 + i * 0.045, l1 - 0.42 - i * 0.12, M.plate, { ...P, turn: [0.4, 0, 0] });
  };
  both((side, s) => {
    // Nose bay, open: a dark well with a steel rim.
    if (s === 'R') { shell([...steps(-0.5, 0.5, 8).map((t) => [0.62 * Math.sin(t * Math.PI), 4.15 + 0.6 * Math.cos(t * Math.PI)]), [0.6, 1.0], [-0.6, 1.0]], -2.0, -2.315, M.black, { cell: 9, round: 0 }); }
    pipe([[0.02, -2.31, 4.78], [0.35, -2.31, 4.68], [0.62, -2.31, 4.25], [0.64, -2.31, 3.2], [0.63, -2.31, 0.98]], 0.04, M.hull, { parent: side, segments: 6 });
    const g = group(`Gear_${s}F`, 0, -2.12, 1.6, side), L = 3.0, P = { parent: g };
    cylinder(0.13, 0.42, 0.2, 0, 0, M.dark, 'x', { ...P, segments: 12 }); slab([[-0.15, -0.12], [1.3, -0.14], [L, -0.1], [L, 0.1], [1.2, 0.14], [-0.15, 0.12]], 0.13, 0.27, M.black, { ...P, bevel: 0.03 }); cylinder(0.055, 1.7, 0.33, 0.02, 1.9, M.steel, 'z', { ...P, segments: 10 }); cylinder(0.08, 0.6, 0.33, 0.02, 1.0, M.dark, 'z', { ...P, segments: 10 });
    for (const z of [0.6, 1.5, 2.4]) cylinder(0.06, 0.1, 0.24, 0, z, M.steel, 'x', { ...P, segments: 10 }); cylinder(0.14, 0.4, 0.2, 0, L, M.dark, 'x', { ...P, segments: 12 });
    slab([[1.6, -0.17], [2.15, -0.17], [2.3, -0.24], [0.1, -0.24], [0.0, -0.17]], 0.0, 0.46, M.plate, { ...P, bevel: 0.02 }); for (let i = 0; i < 7; i++) box(0.36, 0.02, 0.03, 0.22, -0.248, 0.3 + i * 0.28, M.black, P);
    const f = group(`Foot_${s}F`, 0, 0, L, g); skid(f, [0.0, 0.42], -0.85, 1.55); bar([0.26, 0.05, 0.25], [0.26, 0.35, 0.9], 0.04, 0.05, M.steel, { parent: f });

    // Rear legs, splayed outward.
    const r = group(`Gear_${s}B`, 2.35, -1.02, -7.6, side), D = V3([0.45, 0, 3.0]), l = D.length(), turn = group('', 0, 0, 0, r), Q = { parent: turn }; turn.rotation.y = Math.atan2(D.x, D.z);
    cylinder(0.17, 0.5, 0, 0, 0, M.dark, 'x', { ...Q, segments: 14 }); cylinder(0.14, 1.3, 0, 0, 0.7, M.plate, 'z', { ...Q, segments: 14 }); cylinder(0.105, 1.9, 0, 0, 1.9, M.steel, 'z', { ...Q, segments: 14 });
    slab([[0.75, -0.2], [2.75, -0.18], [2.85, 0.1], [2.75, 0.2], [0.85, 0.22], [0.7, 0.1]], -0.26, -0.14, M.black, { ...Q, bevel: 0.03 }); slab([[0.75, -0.2], [2.75, -0.18], [2.85, 0.1], [2.75, 0.2], [0.85, 0.22], [0.7, 0.1]], 0.14, 0.26, M.black, { ...Q, bevel: 0.03 });
    for (const z of [1.0, 1.5, 2.0, 2.5]) box(0.3, 0.3, 0.1, 0, 0, z, M.dark, { ...Q, bevel: 0.03 }); for (const e of [-1, 1]) pipe([[e * 0.26, 0.05, 0.8], [e * 0.36, 0.05, 0.92], [e * 0.36, 0.05, 2.5], [e * 0.26, 0.05, 2.65]], 0.025, M.plate, { ...Q, segments: 5 }); for (const z of [0.95, 2.6]) for (const e of [-0.27, 0.27]) cylinder(0.07, 0.04, e, 0, z, M.steel, 'x', { ...Q, segments: 10 });
    const h = group(`Foot_${s}B`, D.x, 0, D.z, r); cylinder(0.16, 0.56, 0, 0, 0, M.dark, 'x', { parent: h, segments: 12 }); skid(h, [-0.33, 0.33], -1.05, 0.85); box(0.14, 0.14, 0.14, 0.2, 0.05, 0.4, M.light, { parent: h });
    // Bay and its door, hinged along the inner edge.
    const bay = [[1.5, -4.63], [2.05, -4.34], [2.77, -4.38], [3.2, -4.95], [2.75, -8.05], [1.45, -8.05]], y = (x, z) => bodyY(x, z, false);
    shell(bay, (x, z) => y(x, z) + 0.05, (x, z) => y(x, z) - 0.03, M.black, { parent: side, cell: 0.3, round: 0 });
    const dg = group(`GearDoor_${s}`, 1.55, y(1.55, -6), -6, side), w = group('', -1.55, -y(1.55, -6), 6, dg); shell([[1.53, -4.66], [2.06, -4.38], [2.75, -4.42], [3.16, -4.96], [2.72, -8.01], [1.49, -8.01]], (x, z) => y(x, z) - 0.034, (x, z) => y(x, z) - 0.07, M.hull, { parent: w, cell: 0.3, round: 0.015 });
  });

  // MARK: - Finish
  root.updateMatrixWorld(true);
  const boxMap = (p, n) => { const [x, y, z] = n.map(Math.abs); return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 4.4 + 0.33); };
  const moving = ['Ramp', ...podNames], share = {};
  for (const n of podNames.slice(1)) share[n] = podNames[0];
  for (const n of ['Duct_', 'GearDoor_']) { moving.push(`${n}R`, `${n}L`); share[`${n}L`] = `${n}R`; }
  moving.push('Nacelle_R', 'Nacelle_L'); share.Nacelle_L = 'Nacelle_R';
  for (const n of ['F', 'B']) for (const k of ['Gear', 'Foot']) { moving.push(`${k}_R${n}`, `${k}_L${n}`); share[`${k}_L${n}`] = `${k}_R${n}`; }
  return bake(THREE, root, {
    moving, share, maxEdge: 1.6,
    keep: (x, y, z) => z > 5.3 && z < 12.9 && Math.abs(x) < 2.64 && y > -1.0 && y < 2.2,
    noShadow: ['Glass', 'Lamp', 'BlueLamp', 'Amber', 'NavRed', 'NavGreen', 'Screen', 'EngineGlow'],
    uv: (material, p, n) => {
      if (material.map !== sheet) return boxMap(p, n);
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      if (Math.abs(n[2] / l) > 0.85) return sheetPlain(p[0], p[1]);
      return up > 0.5 ? sheetAbove(p[0], p[2]) : up < -0.5 ? sheetBelow(p[0], p[2]) : sheetSide(p[1], p[2]);
    },
  });
}
