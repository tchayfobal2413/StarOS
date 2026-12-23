// Original RSI Perseus, modelled by hand from public reference views (top, side, front, rear, below
// and landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are
// drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 100 × 54 × 22 m.
// Named nodes for the app: "Ramp" (belly ramp, hinged at its aft edge: turning +22° about X lowers
// its front end), "Gear_*" (folded = as stored; +90° about X deploys them, the feet "Foot_*" turn
// back by as much to stay level), "GearDoor_*", and what folds when landed: "WingTip*", "Fin*".
// Materials named "EngineGlow" light up with engine power.

import { detailKit, bake, curve, rounded, clamp } from '../asgard/detail.js';

/** Deterministic random numbers, so the textures are the same at every export. */
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// MARK: - Measures
// From the straight views: 18.62 px a metre in 1920 px wide images, the nose tip at the waterline.
// Curves along the ship, [z, value]; the hull's half section is deck → hip → waterline → chine → belly.
const deckHalf = curve([[50, 0.04], [47, 0.2], [44, 0.8], [40, 1.7], [30, 3.7], [24, 5], [15, 5.6], [0, 5.8], [-34, 5]]);
const deckEdge = curve([[50, 0.06], [47, 1.45], [44, 2.0], [40, 2.65], [37, 3.0], [30, 3.45], [20, 3.85], [10, 4.05], [2, 4.15], [-34, 4.15]]);
const hipHalf = curve([[50, 0.08], [47, 0.5], [44.5, 1.9], [42.8, 2.7], [32, 6.0], [26.6, 7.2], [15, 8.1], [-5, 8.4], [-26, 7.2], [-34, 5.6]]);
const hipY = curve([[50, 0.05], [47, 1.35], [44.5, 1.62], [42, 1.75], [37, 1.95], [27, 2.25], [15, 2.6], [-5, 2.8], [-34, 2.8]]);
const waterHalf = curve([[50, 0.12], [46.8, 2.5], [39.3, 5.2], [32, 7.5], [26.7, 8.3], [15, 8.9], [-5, 9.1], [-13, 9.0], [-26, 7.6], [-34, 6.0]]);
const chineHalf = curve([[50, 0.1], [46, 1.9], [42, 3.4], [38, 4.6], [33, 6.3], [28, 7.6], [25, 8.0], [17, 8.5], [8, 8.7], [-7, 8.7], [-13, 8.4], [-34, 5.5]]);
const chineY = curve([[50, -0.05], [46, -0.45], [42, -1.0], [38, -1.5], [33, -2.3], [28, -3.2], [25, -3.7], [17, -4.4], [8, -5.2], [-6.5, -5.2], [-10, -4.6], [-34, -3.4]]);
const bellyHalf = curve([[50, 0.06], [46, 0.9], [42, 1.8], [38, 2.2], [33, 3.6], [27, 6.0], [25, 6.5], [17, 7.4], [8, 7.9], [-6.5, 7.9], [-13, 7.2], [-34, 3.6]]);
const bellyY = curve([[50, -0.08], [46, -0.75], [42, -1.9], [38, -3.0], [33, -3.9], [25, -4.6], [17, -5.3], [8, -6.2], [-6.5, -6.5], [-8.2, -6.1], [-11, -5.1], [-34, -4.2]]);
const deckY = (x, z) => {
  const ax = Math.abs(x), d = deckHalf(z), h = hipHalf(z);
  if (ax < d) return deckEdge(z) + 0.15 * (1 - ax / d);
  return deckEdge(z) + ((hipY(z) - deckEdge(z)) * Math.min(1, (ax - d) / (h - d)));
};
const ledgeY = (x) => 2.55 - (x - 8) * 0.42;
const wingTop = (x) => 4.5 - Math.max(0, x - 6) * 0.21;

// The bay behind the belly ramp.
const BAY = { front: 6.6, back: -6.0, half: 5.95 };

// MARK: - Textures

const DECK = '#7f8183', MID = '#65676a', DARK = '#3a3c40', NIGHT = '#26282c', PALE = '#b0b2b2', RED = '#a8382a';
const SHEET = 2048, K = 32;
// Rows of the sheet: fore part from above, side, below; then the aft part from above.
const ROW = { top: 0, side: 478, below: 872, aft: 1200, aftBelow: 1820 };
const sheetUV = {
  Hull: (p, n) => {
    const u = ((50.2 - p[2]) * K) / SHEET;
    if (n[1] > 0.5) return [u, 1 - (ROW.top + Math.min(14.8, Math.abs(p[0])) * K) / SHEET];
    if (n[1] < -0.55) return [u, 1 - (ROW.below + (Math.abs(p[0]) > 9.5 ? Math.max(0, 19 - Math.abs(p[0])) : Math.abs(p[0])) * K) / SHEET];
    return [u, 1 - (ROW.side + (5 - clamp(p[1], -7.1, 5)) * K) / SHEET];
  },
  HullAft: (p, n) => {
    const u = ((3 - p[2]) * K) / SHEET;
    if (n[1] > 0.45) return [u, 1 - (ROW.aft + Math.min(19.2, Math.abs(p[0])) * K) / SHEET];
    if (n[1] > -0.4) return [u, 1 - (ROW.aft + clamp(4.4 - p[1], 0, 10) * K) / SHEET]; // flanks: plain dark plates
    return [u, 1 - (ROW.aftBelow + Math.min(19, Math.abs(p[0])) * 11.8) / SHEET];
  },
};

/** Clipped region filled with irregular panels: seams, small vents, handles and marks. */
function painter(g, rnd) {
  const path = (points) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const seam = (points, width = 0.045, color = 'rgba(16,17,20,0.75)') => {
    g.strokeStyle = color; g.lineWidth = width;
    g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  };
  const fill = (points, color) => { path(points); g.fillStyle = color; g.fill(); };
  const rect = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x - w / 2, y - h / 2, w, h); };
  const frame = (x, y, w, h, c = 0.15, width = 0.045, color = 'rgba(16,17,20,0.75)') => {
    path([[x - w / 2 + c, y - h / 2], [x + w / 2 - c, y - h / 2], [x + w / 2, y - h / 2 + c], [x + w / 2, y + h / 2 - c], [x + w / 2 - c, y + h / 2], [x - w / 2 + c, y + h / 2], [x - w / 2, y + h / 2 - c], [x - w / 2, y - h / 2 + c]]);
    g.strokeStyle = color; g.lineWidth = width; g.stroke();
  };
  const hazard = (x, y, w, h, color = PALE) => {
    g.save(); g.beginPath(); g.rect(x - w / 2, y - h / 2, w, h); g.clip();
    for (let i = -h; i < w + h; i += h * 0.9) fill([[x - w / 2 + i, y + h / 2], [x - w / 2 + i + h * 0.45, y + h / 2], [x - w / 2 + i + h * 1.1, y - h / 2], [x - w / 2 + i + h * 0.65, y - h / 2]], color);
    g.restore();
  };
  const louvres = (x, y, n, dx, w, h, color = 'rgba(14,15,17,0.85)') => { for (let i = 0; i < n; i++) rect(x + i * dx, y, w, h, color); };
  const trim = (x, y, w, h) => {
    const k = rnd();
    if (k < 0.16) louvres(x + w * 0.2, y + h * 0.5, 5, 0.2, 0.09, Math.min(0.5, h * 0.4));
    else if (k < 0.3) frame(x + w * 0.5, y + h * 0.5, w * 0.55, h * 0.5, 0.12);
    else if (k < 0.4) rect(x + w * 0.5, y + 0.25, Math.min(0.9, w * 0.5), 0.09, 'rgba(225,227,228,0.75)');
    else if (k < 0.52) { rect(x + w * 0.5, y + h * 0.5, 0.4, 0.16, 'rgba(14,15,17,0.8)'); rect(x + w * 0.5 + 0.35, y + h * 0.5, 0.12, 0.16, 'rgba(14,15,17,0.8)'); }
    else if (k < 0.6) seam([[x + 0.3, y + h * 0.35], [x + w * 0.5, y + h * 0.35], [x + w * 0.5 + h * 0.3, y + h * 0.65], [x + w - 0.2, y + h * 0.65]]);
    else if (k < 0.64) hazard(x + w * 0.5, y + h * 0.5, Math.min(1.2, w * 0.6), 0.22);
  };
  const plates = (region, color, { size = 2.6, tone = 0.1, ink = 0.7, busy = 1, line = 0.038 } = {}) => {
    g.save(); path(region); g.fillStyle = color; g.fill(); g.clip();
    const xs = region.map((p) => p[0]), ys = region.map((p) => p[1]);
    const split = (x, y, w, h, depth) => {
      const sx = w > size, sy = h > size * 0.6;
      if ((!sx && !sy) || (depth > 3 && rnd() < 0.16)) {
        g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * tone})` : `rgba(255,255,255,${rnd() * tone * 0.7})`;
        g.fillRect(x, y, w, h);
        g.strokeStyle = `rgba(16,17,20,${ink})`; g.lineWidth = line; g.strokeRect(x, y, w, h);
        if (w > 1 && h > 0.6 && rnd() < busy) trim(x, y, w, h);
        return;
      }
      const t = 0.32 + rnd() * 0.36;
      if (sx && (!sy || w > h * 1.6)) { split(x, y, w * t, h, depth + 1); split(x + w * t, y, w * (1 - t), h, depth + 1); }
      else { split(x, y, w, h * t, depth + 1); split(x, y + h * t, w, h * (1 - t), depth + 1); }
    };
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    split(x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0, 0);
    g.restore();
    path(region); g.strokeStyle = 'rgba(14,15,17,0.85)'; g.lineWidth = 0.07; g.stroke();
  };
  return { seam, fill, rect, frame, hazard, louvres, plates };
}

/** Markings of the hull, ledges and wings, one flank for both sides. */
function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const { seam, fill, rect, frame, hazard, louvres, plates } = painter(g, random(23));
  g.fillStyle = MID;
  g.fillRect(0, 0, SHEET, SHEET);
  const row = (top, height, front, kx, ky, fn) => {
    g.save();
    g.beginPath(); g.rect(0, top, SHEET, height); g.clip();
    g.setTransform(-kx, 0, 0, ky, front * kx, top);
    fn();
    g.restore();
  };
  const along = (fn, from, to, step = 1) => { const out = []; for (let z = from; z >= to - 1e-6; z -= step) out.push([z, fn(z)]); return out; };
  const band = (a, b, from, to) => [...along(a, from, to), ...along(b, from, to).reverse()];

  // Fore part from above: (z, distance from the centre line).
  row(ROW.top, ROW.side - ROW.top, 50.2, K, K, () => {
    plates(band(() => 0, (z) => deckHalf(z) + 0.02, 50, -9), DECK);
    plates(band((z) => deckHalf(z), (z) => hipHalf(z) + 0.05, 50, -9), DARK, { size: 3 });
    plates(band((z) => hipHalf(z), () => 14.8, 50, -9), MID);
    // Dark nose, its pale chevron, and the pale streaks behind.
    plates([[50, 0], [47, 0], [44.5, 1.9], [42.8, 2.7], [36, 4.8], [36, 9], [50, 9]], DARK);
    fill([[47, 0], [46.4, 0], [44.2, 1.6], [42.6, 2.4], [42.8, 2.75], [44.5, 1.95]], PALE);
    plates([[41.5, 0], [36.5, 0], [34, 2.2], [38, 1.7]], MID);
    fill([[38.6, 3.6], [38, 4.0], [27, 7.05], [27, 6.6], [34, 4.6]], '#8f9192');
    seam([[36, 4.75], [27, 7.1], [15, 8.05], [-8, 8.35]], 0.1, '#9c9e9f');
    seam([[24, 5], [15, 5.65], [0, 5.85], [-8, 5.85]], 0.12, '#c0c2c2');
    // Deck: dark spine, hatches in rows, seams at 45°.
    fill([[21.4, 0], [21.4, 0.42], [15.5, 0.42], [15.5, 0]], NIGHT);
    fill([[15.8, 0], [10.6, 1.25], [9.6, 1.25], [9.6, 0]], DARK);
    seam([[21, 1.1], [11.4, 1.1], [10, 1.5], [6.2, 4], [6.2, 5.8]], 0.06);
    seam([[15.6, 5.6], [15.6, 2.4], [11.4, 1.4]], 0.06); seam([[15.6, 4.6], [13, 2.4]], 0.06); seam([[9.8, 5.7], [6.2, 2.2]], 0.06); seam([[2.6, 5.7], [-0.4, 2.8]], 0.06);
    for (let i = 0; i < 9; i++) rect(20.3 - i * 0.44, 4.1, 0.26, 0.3, '#4a4c50');
    louvres(8.4, 5.15, 12, -0.32, 0.22, 0.12); rect(13.4, 4.55, 2, 0.1, NIGHT); rect(5.2, 5.3, 2.6, 0.12, NIGHT);
    for (const [z, x] of [[18.6, 1.9], [14.2, 1.7], [7.8, 1.6], [3.2, 2.2], [-1.2, 4.6]]) frame(z, x, 1.2, 0.6);
    for (const [z, x] of [[27.6, 4.6], [22.4, 6], [12.4, 6.6]]) hazard(z, x, 0.35, 1.3);
    for (let i = 0; i < 4; i++) { frame(20.4 - i * 1.3, 6.4, 1.0, 1.1, 0.12); frame(1.8 - i * 1.5, 6.9, 1.25, 0.95, 0.12); }
    louvres(5.4, 6.9, 6, -0.42, 0.24, 0.9, 'rgba(200,203,205,0.5)');
    // Ledge: zigzag, red marks, light step at the join of the two halves.
    seam([[21.6, 11.0], [20.4, 10.2], [19.3, 11.4], [18.2, 10.4], [17.1, 11.8], [16, 10.8], [15, 12.4], [11, 9.2]], 0.07, '#c0c2c2');
    fill([[11.4, 8.5], [10.6, 8.5], [9.2, 14.6], [10, 14.6]], '#8f9192');
    for (let i = 0; i < 7; i++) rect(11.0 - i * 0.12, 9 + i * 0.5, 0.7, 0.16, NIGHT);
    hazard(22.8, 11.0, 1.4, 0.5); fill([[26.6, 7.6], [24.2, 9.2], [23.7, 8.7], [26, 7.2]], NIGHT);
    frame(13.6, 11.4, 1.2, 0.9, 0); frame(16.4, 12.0, 0.5, 1.0); frame(15.4, 12.2, 0.5, 1.0);
    fill([[9, 8.6], [8.2, 8.6], [4.6, 11.0], [5.4, 11.0]], NIGHT); fill([[4, 8.6], [3.2, 8.6], [-0.4, 11.0], [0.4, 11.0]], NIGHT);
    rect(3, 11.1, 5.4, 0.14, '#7d6f45'); fill([[-3.6, 8.6], [-4.2, 8.6], [-7.8, 14.6], [-7, 14.6]], '#4a4c50');
    louvres(-4.6, 12.4, 7, -0.34, 0.16, 1.4, 'rgba(14,15,17,0.6)');
    for (let i = 0; i < 10; i++) rect(32.6 - i * 0.26, 6.7 + i * 0.09, 0.14, 0.22, RED);
  });
  // Fore part from the side: (z, 5 − y).
  row(ROW.side, ROW.below - ROW.side, 50.2, K, K, () => {
    const Y = (y) => 5 - y;
    plates([[51, 0], [-9, 0], [-9, Y(-0.05)], [51, Y(-0.05)]], DARK, { size: 3 });
    plates([[51, Y(-0.05)], [-9, Y(-0.05)], [-9, 12.4], [51, 12.4]], DARK, { size: 3 });
    // Pale chevron over the waterline, and the lighter lower flank behind the dark cheek.
    plates([[31.5, Y(0)], [28.5, Y(2.2)], [22, Y(2.4)], [14, Y(0.6)], [14, Y(0)]], '#85878a');
    plates([[31.5, Y(0)], [20.5, Y(-4.9)], [-9, Y(-7)], [-9, Y(0)]], '#85878a');
    fill([[33, Y(0)], [31.6, Y(0)], [28.6, Y(2.3)], [30, Y(2.3)]], PALE);
    fill([[33, Y(0)], [31.6, Y(0)], [19.6, Y(-5.2)], [20.8, Y(-5.2)]], PALE);
    fill([[29.4, Y(0.2)], [27.4, Y(1.7)], [23.2, Y(1.7)], [22, Y(0.2)]], NIGHT);
    for (let i = 0; i < 5; i++) seam([[28.6 - i * 0.3, Y(0.4 + i * 0.25)], [23, Y(0.4 + i * 0.25)]], 0.07, '#8b8d8f');
    seam([[50, Y(0)], [-9, Y(0)]], 0.12, '#1c1d20');
    seam([[47, Y(1.4)], [30, Y(2.2)]], 0.08, '#9c9e9f');
    for (let i = 0; i < 4; i++) { frame(18.6 - i * 0.95, Y(-3.0), 0.75, 1.3, 0.12, 0.06); }
    for (const z of [41, 39.8]) frame(z, Y(0.9), 0.6, 1.2);
    for (let i = 0; i < 3; i++) rect(44.4 - i * 0.2, Y(1.1), 0.1, 0.35, PALE);
    louvres(36, Y(0.35), 16, -0.36, 0.2, 0.1, '#1c1d20'); rect(46.2, Y(0.3), 0.7, 0.12, RED);
    seam([[44, Y(-0.8)], [34, Y(-1.4)], [30, Y(-2.6)]], 0.06, '#8b8d8f'); hazard(35, Y(-1), 1.6, 0.25, '#8b8d8f');
    rect(24.5, Y(-2.4), 1.2, 0.1, NIGHT);
  });
  // Fore part from below.
  row(ROW.below, ROW.aft - ROW.below, 50.2, K, K, () => {
    plates(band(() => 0, () => 10, 50, -9), DARK, { size: 3 });
    plates([...along((z) => bellyHalf(z) + 0.05, 34, -9), [-9, 0], [34, 0]], MID, { size: 3 });
    seam(along((z) => bellyHalf(z), 45, 8), 0.12, '#8f9192');
    seam([[49, 0.8], [46.5, 2.1], [41, 2.1]], 0.08, '#8b8d8f');
    for (const z of [25.2, 11.3]) fill([[z, 3.2], [z - 0.35, 3.45], [z, 3.7]].map(([a, b]) => (z < 20 ? [2 * z - a - 0.6, b] : [a, b])), '#d98a20');
    seam([[25, 2.4], [24.2, 4.6], [19, 4.6], [18.2, 2.4], [25, 2.4]], 0.06, RED);
    seam([[23, 1.7], [21.8, 2.7], [13.6, 2.7], [12.4, 1.7]], 0.07); louvres(20.4, 2.55, 14, -0.42, 0.22, 0.3, 'rgba(14,15,17,0.6)');
    seam([[21.5, 4.2], [14.5, 7]], 0.06); for (const [z, x] of [[22.8, 5.4], [18.6, 6.2], [9.6, 6.6]]) frame(z, x, 0.9, 0.7, 0.25);
    louvres(9.2, 7.1, 14, -0.4, 0.2, 0.3); louvres(-2, 7.1, 10, -0.4, 0.2, 0.3);
  });
  // Aft part from above: wings and stern deck.
  row(ROW.aft, ROW.aftBelow - ROW.aft, 3, K, K, () => {
    plates([[3, 0], [-45, 0], [-45, 8.6], [3, 8.6]], MID);
    plates([[3, 8], [-61, 8], [-61, 19.3], [3, 19.3]], MID, { size: 2.2 });
    // Pale leading rib, dark slot behind it (its fins are modelled).
    const rib = (a, b) => [[-1.6 - a * 0.7, 4.9], [-12.0 - a, 17.3], [-13.4 - a * 0.3, 18.5], [-14.6 - b * 0.4, 18.5], [-12.6 - b, 17.0], [-2.6 - b, 5]];
    plates(rib(0, 2.2), '#85878a', { size: 1.8 });
    seam([[-2.4, 4.9], [-12.8, 17.2]], 0.12, '#d2d4d4'); seam([[-3.1, 4.9], [-13.4, 17.1]], 0.05);
    for (let i = 0; i < 5; i++) frame(-9.4 - i * 0.42, 12.9 + i * 0.5, 0.3, 0.4, 0.05);
    hazard(-13.4, 16.4, 0.7, 0.9, RED);
    seam([[-23, 18.4], [-28, 9]], 0.12, '#9c9e9f');
    // Stern deck.
    plates([[-26, 0], [-44, 0], [-44, 2.2], [-41.8, 4.3], [-38, 8.4], [-26, 8.4]], DARK);
    seam([[-30, 3], [-36, 3], [-41, 4]], 0.06); louvres(-31, 5.8, 9, -0.4, 0.22, 0.24, 'rgba(200,203,205,0.5)'); frame(-37.4, 5.6, 1.4, 1.4); hazard(-34.6, 7.6, 1.2, 0.3);
  });
  row(ROW.aftBelow, SHEET - ROW.aftBelow, 3, K, 11.8, () => {
    plates([[3, 0], [-61, 0], [-61, 19.3], [3, 19.3]], MID, { size: 3 });
    seam([[-9, 8.6], [-14, 15.4], [-23, 15.4], [-27, 8.6]], 0.08); louvres(-17.4, 11.6, 6, -0.36, 0.2, 1.8); louvres(-22, 11.6, 5, -0.36, 0.2, 1.8);
    seam([[-16.5, 12.8], [-17.4, 13.8], [-22.4, 13.8], [-23.4, 12.8]], 0.08, RED);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Repeating plates for everything else, TILE × TILE metres. White, tinted by the material. */
const TILE = 11;
function plateTexture(THREE) {
  const size = 1024, k = size / TILE;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const { plates } = painter(g, random(5));
  g.setTransform(k, 0, 0, k, 0, 0);
  g.lineJoin = 'round';
  plates([[0, 0], [TILE, 0], [TILE, TILE], [0, TILE]], '#f2f3f3', { size: 2.3, tone: 0.07, ink: 0.5, busy: 0.5, line: 0.022 });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// MARK: - The ship

export function buildPerseus(THREE) {
  const sheet = hullSheet(THREE), panels = plateTexture(THREE);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0xe8e9ea, { map: sheet, metalness: 0.15, roughness: 0.52 }),
    aft: mat('HullAft', 0xe8e9ea, { map: sheet, metalness: 0.15, roughness: 0.52 }),
    pale: mat('Pale', 0x9b9da0, { map: panels, metalness: 0.15, roughness: 0.5 }),
    light: mat('Light', 0x74767a, { map: panels, metalness: 0.2, roughness: 0.52 }),
    grey: mat('Grey', 0x52555a, { map: panels, metalness: 0.25, roughness: 0.55 }),
    dark: mat('Dark', 0x313338, { map: panels, metalness: 0.3, roughness: 0.58 }),
    black: mat('Black', 0x17181b, { metalness: 0.4, roughness: 0.65 }),
    steel: mat('Steel', 0xa9acb0, { metalness: 0.75, roughness: 0.35 }),
    heat: mat('Heat', 0xb5a78c, { metalness: 0.4, roughness: 0.45 }),
    red: mat('Accent', 0x8c2a1c, { roughness: 0.5 }),
    white: mat('Marking', 0xd9dbdc, { roughness: 0.5 }),
    seat: mat('Seat', 0x6d5b3c, { roughness: 0.8 }),
    glass: mat('Glass', 0x4a3512, { metalness: 0.3, roughness: 0.06, transparent: true, opacity: 0.5 }),
    screen: mat('Screen', 0x39a8d8, { emissive: 0x2a90c8, emissiveIntensity: 1.1 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xe6f2ff, emissiveIntensity: 1.6 }),
    amber: mat('LampAmber', 0xffc070, { emissive: 0xffa040, emissiveIntensity: 1.5 }),
    glow: mat('EngineGlow', 0x0c3c90, { emissive: 0x0a48e0, emissiveIntensity: 1.25 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff1a0a, emissiveIntensity: 2 }),
  };
  const root = new THREE.Group();
  root.name = 'RSIPerseus';
  const kit = detailKit(THREE, root);

  // Shapes go to the current group; `sym` builds the port side and its mirror image.
  let ctx = root;
  const into = (g, fn) => { const old = ctx; ctx = g; fn(g); ctx = old; return g; };
  const here = (make, i) => (...a) => { a[i] = { parent: ctx, ...a[i] }; return make(...a); };
  const shell = here(kit.shell, 4), skin = here(kit.skin, 2), loft = here(kit.loft, 2), slab = here(kit.slab, 4), prism = here(kit.prism, 4), lathe = here(kit.lathe, 6), cylinder = here(kit.cylinder, 7);
  const block = here(kit.box, 7);
  /** Box: only the big ones get chamfered edges, the others would not show them. */
  const box = (w, h, l, x, y, z, material, options = {}) => {
    if (Math.max(w, h, l) > 2.2 && Math.min(w, h, l) > 0.3) return block(w, h, l, x, y, z, material, { bevel: 0.08, ...options });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), material);
    m.userData.crease = 20;
    m.position.set(x, y, z);
    if (options.turn) m.rotation.set(...options.turn);
    ctx.add(m);
    return m;
  };
  const bar = (a, b, w, h, material) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const m = box(w, h, from.distanceTo(to), 0, 0, 0, material);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    const z = to.clone().sub(from).normalize();
    const x = new THREE.Vector3().crossVectors(Math.abs(z.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), z).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return m;
  };
  /** Round bar from a to b. */
  const rod = (a, b, r, material, segments = 6) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, from.distanceTo(to), segments, 1).toNonIndexed(), material);
    m.userData.crease = 50;
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    ctx.add(m);
    return m;
  };
  /** Local axes on a surface: +Y is its outward side. */
  const on = (x, y, z, turn, fn) => {
    const g = kit.group('', x, y, z, ctx);
    g.rotation.set(...turn);
    return into(g, fn);
  };
  /** Local axes at `p`: +Y along the normal, +Z as near as possible to `ahead`. */
  const face = (p, normal, ahead, fn) => {
    const y = new THREE.Vector3(...normal).normalize(), z = new THREE.Vector3(...ahead);
    z.addScaledVector(y, -z.dot(y)).normalize();
    const g = kit.group('', ...p, ctx);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
    return into(g, fn);
  };
  /** The same on the hull's flank: `t` from the upper edge (0) to the lower one (1) of a strip. */
  const STRIPS = { side: [hipHalf, hipY, waterHalf, () => 0.12], wall: [waterHalf, () => -0.12, chineHalf, chineY], cheek: [chineHalf, chineY, bellyHalf, bellyY] };
  const flank = (strip, z, t, fn) => {
    const [x0, y0, x1, y1] = STRIPS[strip];
    const at = (zz, k) => [x0(zz) + (x1(zz) - x0(zz)) * k, y0(zz) + (y1(zz) - y0(zz)) * k, zz];
    const a = new THREE.Vector3(...at(z + 0.7, t)), b = new THREE.Vector3(...at(z - 0.7, t)), u = new THREE.Vector3(...at(z, 0)), v = new THREE.Vector3(...at(z, 1));
    const ahead = a.sub(b), n = new THREE.Vector3().crossVectors(ahead, v.sub(u));
    if (n.x < 0) n.negate();
    face(at(z, t), n.toArray(), ahead.toArray(), fn);
  };
  const sym = (fn) => { for (const s of [1, -1]) { const g = kit.group('', 0, 0, 0, ctx); g.scale.x = s; into(g, () => fn(s)); } };
  const ball = (r, x, y, z, material) => lathe([[0, -r], [r * 0.7, -r * 0.7], [r, 0], [r * 0.7, r * 0.7], [0, r]], x, y, z, material, 'y', { segments: 10, crease: 60 });

  const octagon = (w, l, c) => [[w / 2, -l / 2 + c], [w / 2, l / 2 - c], [w / 2 - c, l / 2], [-w / 2 + c, l / 2], [-w / 2, l / 2 - c], [-w / 2, -l / 2 + c], [-w / 2 + c, -l / 2], [w / 2 - c, -l / 2]];
  const ringAt = (p, y) => p.map(([x, z]) => [x, y, z]);
  /** Eight-sided frame with a dark well: hatches, thrusters. */
  const well = (w, l, rim, material, inner = M.black, h = 0.16) => {
    const c = Math.min(w, l) * 0.3, out = octagon(w, l, c), hole = octagon(w - rim * 2, l - rim * 2, c * 0.75);
    skin([ringAt(out, -0.25), ringAt(out, h * 0.5), ringAt(octagon(w - rim * 0.6, l - rim * 0.6, c * 0.95), h), ringAt(hole, h), ringAt(hole, 0.03)], material, { crease: 20 });
    skin([ringAt(hole, -0.1), ringAt(hole, 0.05)], inner, { crease: 20 });
  };
  /** Manoeuvring thruster: vanes and valves in their eight-sided well, long side along Z. */
  const thruster = (w, l, material = M.dark) => {
    well(w + 0.3, l + 0.3, 0.12, M.light, M.black, 0.1);
    well(w, l, 0.18, material, M.black, 0.24);
    for (const x of [-0.13, 0.13]) box(0.1, 0.16, l * 0.72, x * w, 0.12, 0, M.steel);
    for (const z of [-0.26, 0, 0.26]) box(w * 0.55, 0.14, l * 0.07, 0, 0.16, z * l, M.steel);
    for (const z of [-0.13, 0.13]) box(w * 0.2, 0.2, l * 0.1, 0, 0.14, z * l, M.dark);
  };
  /** Row of slats over a dark bed. */
  const vent = (w, l, n, material = M.light, tilt = 0.5) => {
    box(w, 0.1, l, 0, 0.03, 0, M.black);
    for (let i = 0; i < n; i++) box(w * 0.92, 0.05, (l / n) * 0.62, 0, 0.12, -l / 2 + ((i + 0.5) * l) / n, material, { turn: [tilt, 0, 0] });
  };
  /** Raised plate with a dark inset. */
  const hatch = (w, l, material = M.dark) => {
    well(w, l, 0.2, material, M.grey, 0.18);
    box(w * 0.34, 0.12, l * 0.24, 0, 0.12, l * 0.14, M.dark);
    box(w * 0.34, 0.12, l * 0.24, 0, 0.12, -l * 0.18, M.dark);
    box(w * 0.12, 0.14, l * 0.16, w * 0.24, 0.12, 0, M.white);
  };
  /** Ram scoop, open toward the bow. */
  const scoop = (w, l, h, material = M.light) => {
    slab([[l / 2, 0], [l * 0.2, h], [-l * 0.3, h * 0.85], [-l / 2, 0]], -w / 2, w / 2, material, { bevel: 0.06 });
    box(w * 0.74, 0.05, l * 0.42, 0, h * 0.99, -l * 0.04, M.black);
    for (let i = 0; i < 3; i++) box(w * 0.7, 0.08, 0.07, 0, h * 1.0, l * (0.1 - i * 0.13), material);
  };
  /** Small gimballed turret, two guns forward, standing on +Y. */
  const gimbal = (k = 1, span = 0.75) => {
    cylinder(0.75 * k, 0.24 * k, 0, 0.1 * k, 0, M.dark, 'y', { segments: 14 });
    cylinder(0.4 * k, 0.5 * k, 0, 0.4 * k, 0, M.black, 'y', { segments: 10 });
    ball(0.5 * k, 0, 0.95 * k, 0, M.grey);
    box(0.5 * k, 0.34 * k, 0.9 * k, 0, 1.3 * k, -0.15 * k, M.dark);
    box(span * 2 * k, 0.24 * k, 0.4 * k, 0, 0.95 * k, -0.05 * k, M.black);
    for (const s of [-1, 1]) {
      box(0.42 * k, 0.5 * k, 1.1 * k, s * span * k, 0.95 * k, -0.1 * k, M.grey);
      box(0.3 * k, 0.32 * k, 0.6 * k, s * span * k, 1.0 * k, 0.65 * k, M.dark);
      for (const d of [-0.08, 0.08]) rod([(s * span + d) * k, 0.95 * k, 0.8 * k], [(s * span + d) * k, 0.95 * k, 2.0 * k], 0.05 * k, M.steel, 5);
      cylinder(0.15 * k, 0.14 * k, s * span * k, 0.95 * k, 1.75 * k, M.black, 'z', { segments: 8 });
    }
  };
  /** Point defence turret. */
  const pointDefence = () => {
    lathe([[1.25, -0.1], [1.25, 0.14], [1.05, 0.2], [0.95, 0.08], [0, 0.08]], 0, 0, 0, M.light, 'y', { segments: 18 });
    cylinder(0.5, 0.5, 0, 0.35, 0, M.black, 'y', { segments: 10 });
    box(0.75, 0.55, 0.95, 0, 0.8, 0, M.dark);
    for (const s of [-1, 1]) { box(0.12, 0.4, 0.62, s * 0.46, 0.82, 0, M.red); rod([s * 0.17, 0.85, 0.4], [s * 0.17, 0.85, 1.5], 0.06, M.steel, 5); }
    ball(0.24, 0, 1.2, -0.1, M.steel);
  };

  // MARK: Hull, in three parts: bow, the bay's arch, stern.
  const half = (z) => [[0, deckEdge(z) + 0.15], [deckHalf(z), deckEdge(z)], [hipHalf(z), hipY(z)], [waterHalf(z), 0.12], [waterHalf(z), -0.12], [chineHalf(z), chineY(z)], [bellyHalf(z), bellyY(z)]];
  const closed = (pts) => [...pts.slice(1).map(([x, y]) => [-x, y]).reverse(), ...pts];
  const section = (z) => ({ z, p: [...closed(half(z)).filter(([x]) => x !== 0 || true)] });
  const hullOptions = { radius: 0.1, steps: 1, crease: 24 };
  loft([49.95, 48.4, 47, 45.7, 44.5, 42.8, 41, 39.3, 38, 36, 33.5, 32, 30, 28, 26.7, 25, 22, 19, 17, 15, 12, 9.5, BAY.front].map(section), M.hull, hullOptions);
  // The arch: the same outline, open below on the bay.
  const arch = (z) => {
    const outer = half(z), w = BAY.half;
    return { z, p: [...closed([...outer, [w, bellyY(z) + 0.02]]), ...[[w + 0.02, -5.2], [6.9, -4.6], [6.9, 0.6], [5.0, 3.2]], ...[[-5.0, 3.2], [-6.9, 0.6], [-6.9, -4.6], [-w - 0.02, -5.2]]] };
  };
  loft([BAY.front, 3, 0, -3, BAY.back].map(arch), M.hull, hullOptions).userData.maxEdge = 3;
  loft([BAY.back, -7, -8.2, -10, -11.5, -14, -18, -22, -26, -30, -34].map(section), M.aft, hullOptions);

  // Keel box under the bow with the lower remote turret in its trench.
  loft([
    { z: 38.6, p: closed([[0, -3.1], [1.5, -3.1], [1.7, -3.4], [1.5, -3.7]]) },
    { z: 37.2, p: closed([[0, -3.0], [2.1, -3.0], [2.1, -4.3], [1.6, -4.7]]) },
    { z: 30, p: closed([[0, -4.0], [2.2, -4.0], [2.1, -4.7], [1.6, -5.05]]) },
    { z: 25.6, p: closed([[0, -4.4], [2.1, -4.4], [2.0, -4.95], [1.6, -5.15]]) },
  ].map(({ z, p }) => ({ z, p: p.filter(([x]) => x) })), M.grey, { radius: 0.08, steps: 1, crease: 20 });
  on(0, -4.7, 33.4, [0, 0, Math.PI], () => {
    box(2.5, 0.2, 8.6, 0, 0.15, 0.1, M.black, { turn: [0.045, 0, 0] });
    for (const s of [-1, 1]) box(0.36, 0.5, 10.4, s * 1.45, 0.2, -0.7, M.dark, { turn: [0.045, 0, 0] });
    on(0, 0.1, 1.4, [0, 0, 0], () => gimbal(0.95, 1.0));
    for (const s of [-1, 1]) cylinder(0.32, 0.3, s * 0.4, 0.4, -1.6, M.steel, 'y', { segments: 10 });
    box(1.4, 0.4, 2.4, 0, 0.35, -4.3, M.dark);
    on(0, 0.35, -2.6, [0, 0, 0], () => vent(1.5, 0.8, 5));
    for (const s of [-1, 1]) box(0.5, 0.24, 1.6, s * 0.8, 0.45, -6.2, M.light);
    box(1.8, 0.7, 0.1, 0, 0.1, 4.6, M.black); box(1.3, 0.12, 0.16, 0, 0.2, 4.72, M.lamp);
  });

  sym(() => {
    // Hip rail and deck edge strips.
    for (const [a, b] of [[36, 27], [26.5, 15.2], [14.8, 4], [3.6, -5]]) bar([hipHalf(a) + 0.03, hipY(a) + 0.02, a], [hipHalf(b) + 0.03, hipY(b) + 0.02, b], 0.22, 0.12, M.light);
    for (const [a, b] of [[44, 38], [38, 32], [31.6, 27.4], [27, 24]]) bar([waterHalf(a) + 0.04, 0.02, a], [waterHalf(b) + 0.04, 0.02, b], 0.16, 0.3, M.light);
    for (const [a, b] of [[24, 16.4], [15.8, 10.8], [10.2, 3]]) bar([deckHalf(a), deckEdge(a) + 0.06, a], [deckHalf(b), deckEdge(b) + 0.06, b], 0.2, 0.18, M.light);
    // Nose: sunk side lights, sensor slots, streak of lamps.
    flank('side', 41.2, 0.55, () => { well(0.9, 4.2, 0.14, M.grey); box(0.3, 0.12, 1.7, 0, 0.1, -0.6, M.steel); box(0.26, 0.14, 0.6, 0, 0.12, 0.8, M.lamp); box(0.24, 0.16, 0.3, 0, 0.12, 1.45, M.navRed); });
    // Headlights: upright slots, each following the cheek at constant X.
    {
      const [x0, y0, x1, y1] = STRIPS.cheek, X = 3.3;
      const at = (t, d) => {
        let a = 34, b = 49.9;
        for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (x0(m) + (x1(m) - x0(m)) * t > X) a = m; else b = m; }
        return [X, y0(a) + (y1(a) - y0(a)) * t - d * 0.5, a + d];
      };
      bar(at(0.42, 0), at(0.86, 0), 0.95, 0.24, M.grey); bar(at(0.45, 0.1), at(0.83, 0.1), 0.6, 0.2, M.black); bar(at(0.47, 0.18), at(0.62, 0.18), 0.26, 0.14, M.lamp); bar(at(0.63, 0.16), at(0.81, 0.16), 0.2, 0.12, M.steel);
    }
    for (const z of [40.4, 39.3]) box(0.12, 0.05, 0.6, deckHalf(z) - 0.2, deckEdge(z) + 0.05, z, M.black);
    slab([[43.6, 1.9], [38.8, 2.75], [38.4, 3.05], [39.6, 3.05]], 1.35, 2.15, M.light, { bevel: 0.08 });
    slab([[42.2, 1.7], [36, 2.55], [35.4, 2.9], [37.4, 2.85]], 2.5, 3.05, M.pale, { bevel: 0.08 });
    // Deck fittings: escape hatches, scoops, handles.
    on(3.45, deckY(3.45, 10.2) + 0.02, 10.2, [-0.01, 0, -0.03], () => hatch(1.9, 3.3));
    on(3.7, deckY(3.7, 4.0) + 0.02, 4.0, [0, 0, -0.03], () => { well(1.3, 1.9, 0.25, M.light, M.dark, 0.35); box(0.5, 0.2, 0.7, 0, 0.3, 0.3, M.light); });
    for (const z of [19.6, 18.15, 16.7]) on(2.45, deckY(2.45, z) + 0.02, z, [-0.02, 0, -0.03], () => scoop(1.25, 1.25, 0.34));
    for (const [x, z] of [[5.1, 7.4], [5.1, 4.8], [4.9, 13.2]]) { box(0.14, 0.18, 2.2, x, deckY(x, z) + 0.12, z, M.light); box(0.2, 0.2, 0.2, x, deckY(x, z) + 0.1, z + 0.9, M.black); }
    box(0.36, 0.26, 4.2, 4.5, deckY(4.5, 21.2) + 0.1, 21.2, M.dark, { turn: [-0.03, 0.2, 0] });
    rod([4.2, deckY(4.2, 23) + 0.25, 23.4], [4.9, deckY(4.9, 18.5) + 0.25, 18.4], 0.1, M.steel);
    for (const z of [21.8, 20.4]) box(0.9, 0.34, 0.9, 4.1, deckY(4.1, z) + 0.1, z, M.grey);
    box(0.7, 0.3, 3.2, 5.35, deckY(5.35, 15.2) + 0.12, 15.2, M.light, { turn: [0, 0.03, 0] });
    // Flat scoops of the dark band.
    for (const z of [-3.4, -5.4]) on(7.2, deckY(7.2, z), z, [0, 0, -0.48], () => scoop(1.1, 1.3, 0.26, M.grey));
    // Bow deck between the turret's barrels.
    box(0.5, 0.16, 2.4, 1.75, deckY(1.75, 33.5) + 0.08, 33.5, M.light, { turn: [-0.05, 0.2, -0.04] });
    // Under the bow: long thrusters, side plates, gear well trim, clamps of the ramp.
    on(3.45, bellyY(21.8) - 0.02, 21.8, [0.09, 0, Math.PI], () => thruster(1.7, 5.6));
    slab([[18, -5.0], [17, -5.55], [9, -6.45], [7.6, -6.4], [7.6, -5.6], [17, -4.9]], 4.4, 6.9, M.grey, { bevel: 0.25 });
    flank('wall', 22.6, 0.72, () => thruster(1.7, 2.9));
    on(7.05, bellyY(13) + 0.35, 13, [0.09, -0.02, -2.6], () => box(0.5, 0.12, 6, 0, 0.05, 0, M.light));
  });
  // Nose hatch in its pipe frame, spine groove with its cables.
  on(0, deckY(0, 37.3), 37.3, [-0.09, 0, 0], () => {
    well(2.6, 3.2, 0.2, M.dark, M.black, 0.2); box(1.5, 0.4, 1.4, 0, 0.2, 0.1, M.dark); box(0.8, 0.2, 0.7, 0, 0.42, 0.3, M.black);
    for (const s of [-1, 1]) { rod([s * 1.1, 0.35, -0.6], [s * 1.1, 0.35, -1.3], 0.09, M.white); rod([s * 1.1, 0.35, -1.3], [s * 0.8, 0.35, -1.6], 0.09, M.white); rod([s * 0.8, 0.35, -1.6], [0, 0.35, -1.6], 0.09, M.white); }
    prism([[-1.0, 0], [1.0, 0], [0.8, 0.45], [-0.8, 0.45]], 1.7, 2.7, M.pale, { bevel: 0.1 });
    box(1.5, 0.3, 1.6, 0, 0.15, -3.2, M.dark); box(0.8, 0.14, 0.5, 0, 0.32, -2.8, M.white);
  });
  for (const x of [-0.24, -0.08, 0.08, 0.24]) rod([x, deckEdge(21) + 0.24, 21.4], [x, deckEdge(16) + 0.24, 15.6], 0.07, M.steel, 5);
  on(0, deckEdge(26) + 0.1, 25.8, [-0.03, 0, 0], () => { cylinder(4.3, 0.5, 0, 0.1, 0, M.dark, 'y', { segments: 40, bevel: 0.1 }); cylinder(3.7, 0.3, 0, 0.36, 0, M.black, 'y', { segments: 32 }); });

  // MARK: Side ledges, the pods and docking tunnel under them.
  sym(() => {
    const outline = [[8.0, 26.6], [9.9, 24.2], [10.4, 24.0], [14.0, 11.2], [14.4, 10.2], [14.4, 9.6], [8.0, 9.6]];
    shell(outline, (x) => ledgeY(x), (x) => Math.min(ledgeY(x) - 0.45, -2.7 + (x - 8) * 0.36), M.hull, { cell: 2, round: 0.1 });
    shell([[7.6, 9.62], [14.45, 9.62], [14.45, -7.4], [13.6, -7.9], [7.6, -7.9]], (x) => ledgeY(x) + 0.02, (x) => Math.min(ledgeY(x) - 0.5, 0.35 - (x - 8) * 0.1), M.hull, { cell: 2.2, round: 0.1 });
    // Fore edge: prong, red light line, pipe run.
    slab([[27.4, -0.62], [24.2, -0.3], [21.8, -0.15], [21.8, -0.75], [24.6, -0.8]], 10.25, 10.85, M.grey, { bevel: 0.1 });
    bar([10.6, 1.05, 23.8], [14.2, -0.25, 11.0], 0.16, 0.1, M.red);
    rod([10.75, 0.6, 23], [14.2, -0.62, 11], 0.12, M.steel);
    for (const t of [0.1, 0.3, 0.55, 0.8]) cylinder(0.22, 1.1, 10.85 + 3.4 * t, 0.55 - 1.2 * t, 23 - 12 * t, M.light, 'z', { segments: 8 }).rotation.set(Math.PI / 2, 0, 0.28);
    on(9.9, ledgeY(9.9) + 0.04, 22.4, [0, 0, -0.4], pointDefence);
    on(11.0, ledgeY(11.0) + 0.02, 18.4, [0, 0, -0.4], () => thruster(1.6, 2.7));
    // Triangular vent at the root of the ledge.
    skin([[[8.35, 2.0, 26.0], [9.75, 1.6, 24.0], [8.5, 2.1, 23.8]], [[8.35, 1.3, 26.4], [10.0, 0.7, 24.0], [8.5, 1.3, 23.8]]], M.black);
    for (let i = 0; i < 6; i++) bar([8.4 + i * 0.03, 1.9 - i * 0.1, 26.1 - i * 0.05], [9.95, 1.5 - i * 0.12, 24.15], 0.05, 0.05, M.steel);
    // Three bays under the fore ledge.
    for (const z of [20.6, 17.9, 15.2]) {
      const x = 10.5 + (20.6 - z) * 0.17, y = -2.72 + (x - 8) * 0.36;
      on(x, y, z, [0, 0, Math.PI + 0.35], () => { well(2.4, 2.0, 0.2, M.grey, M.black, 0.16); for (const d of [-0.4, 0, 0.4]) box(1.6, 0.16, 0.18, 0, 0.1, d, M.steel); });
    }
    // Panel module on the ledge above the docking tunnel.
    slab([[5.6, 0], [4.6, 0.42], [-2.2, 0.42], [-3.4, 0]].map(([z, y]) => [z, y]), 0, 3.0, M.light, { bevel: 0.12, parent: on(11.0, ledgeY(11) + 0.03, 0, [0, 0, -0.4], () => {}) });
    on(12.5, ledgeY(12.5) + 0.46, 1.2, [0, 0, -0.4], () => { box(2.0, 0.08, 0.5, -0.1, 0, 2.6, M.red); vent(0.7, 2.4, 7); box(0.18, 0.12, 3.4, 0.9, 0, 0, M.white); });
    // Red work light at the edge.
    box(0.1, 0.34, 2.0, 14.5, -0.35, 1.0, M.red); box(0.12, 0.12, 1.2, 14.52, -0.33, 1.0, M.lamp);
    bar([14.45, -0.62, 9.6], [14.45, -0.62, -7.6], 0.3, 0.3, M.pale);
    // Recess wall behind the pods.
    box(0.25, 3.8, 17, 9.05, -2.5, 1.0, M.dark);
    for (const z of [6.0, -3.6]) { on(9.2, -2.3, z, [0, 0, -Math.PI / 2], () => { well(3.2, 1.2, 0.18, M.grey); box(2.6, 0.14, 0.2, 0, 0.1, 0, M.lamp); }); }
    // Manoeuvring pods: arms reaching out below the ledge.
    for (const [z, k] of [[8.4, 1], [-6.0, -1]]) {
      const arm = (x, w, top, bottom) => [[x, top, z - w], [x, top, z + w], [x, top - 0.5, z + w * 1.12], [x, bottom + 0.6, z + w], [x, bottom, z + w * 0.7], [x, bottom, z - w * 0.7], [x, bottom + 0.6, z - w], [x, top - 0.5, z - w * 1.12]];
      skin([arm(8.8, 1.9, -0.4, -5.9), arm(11.2, 1.7, -0.45, -5.0), arm(12.2, 1.45, -0.55, -4.4), arm(15.2, 0.85, -0.55, -3.4), arm(16.0, 0.78, -0.75, -3.0)], M.grey, { crease: 20 });
      on(16.0, -1.85, z, [0, 0, -Math.PI / 2], () => { well(1.9, 1.35, 0.14, M.light); box(0.24, 0.3, 0.8, 0.35, 0.14, 0, M.white); box(0.2, 0.3, 0.9, -0.1, 0.14, 0, M.red); box(0.3, 0.3, 0.7, -0.5, 0.14, 0, M.steel); });
      for (const d of [-1, 1]) {
        box(2.6, 1.9, 0.28, 13.8, -2.2, z + d * 1.35, M.dark, { turn: [0, d * 0.16, 0.12] });
        rod([12.2, -4.0, z + d * 0.7], [15.6, -3.2, z + d * 0.45], 0.12, M.steel);
      }
      on(13.5, -3.88, z, [0, 0, Math.PI + 0.33], () => { well(0.9, 0.9, 0.12, M.light); box(2.4, 0.12, 0.3, -0.1, 0.02, 0, M.black); });
      if (k < 0) on(10.6, -5.3, z, [0, 0, Math.PI + 0.3], pointDefence);
    }
    // Docking tunnel: armoured block, collar with its hatch, clamps.
    slab([[3.5, -0.2], [-1.7, -0.2], [-2.1, -1.1], [-1.7, -4.1], [-1.1, -4.9], [2.9, -4.9], [3.5, -4.1], [3.9, -1.1]], 8.9, 15.5, M.grey, { bevel: 0.3 });
    slab([[3.3, -0.35], [-1.5, -0.35], [-1.8, -1.2], [-1.4, -1.6], [3.2, -1.6], [3.6, -1.2]], 15.3, 16.2, M.light, { bevel: 0.2 });
    for (let i = 0; i < 8; i++) box(0.06, 0.55, 0.26, 16.2, -0.95, 2.9 - i * 0.57, i % 2 ? M.black : M.white, { turn: [0.6, 0, 0] });
    on(15.5, -3.1, 0.9, [0, 0, -Math.PI / 2], () => { well(3.0, 4.2, 0.35, M.dark, M.black, 0.35); box(1.9, 0.16, 2.9, 0, 0.12, 0, M.grey); box(0.9, 0.1, 1.7, 0.2, 0.22, 0, M.dark); box(0.16, 0.14, 1.9, -0.5, 0.22, 0, M.steel); });
    for (const z of [4.7, -2.9]) {
      box(1.0, 4.2, 0.55, 15.2, -2.4, z, M.dark); box(4.6, 0.5, 0.5, 12.4, -4.2, z, M.grey); box(5.4, 0.45, 0.5, 12.2, -0.75, z, M.grey);
      for (const y of [-1.2, -2.2, -3.2]) box(0.18, 0.5, 0.4, 15.75, y, z, y < -3 ? M.steel : M.light);
      rod([12.9, -0.9, z], [12.9, -4.1, z], 0.2, M.steel, 8);
    }
    for (const z of [5.6, -3.8]) box(1.6, 1.2, 0.9, 10.2, -5.0, z, M.dark);
    bar([8.9, -5.75, 9.5], [8.9, -5.75, -7.6], 0.4, 0.5, M.pale);
  });

  // MARK: Wings.
  const EDGE = [[4.9, -1.8], [17.2, -12.2], [18.3, -13.6], [18.4, -23.0], [17.6, -24.2], [9.0, -28.2], [4.9, -28.2]];
  const leading = (x) => -1.8 - ((x - 4.9) / 12.3) * 10.4;
  sym(() => {
    const under = (x, z) => {
      const base = x < 8 ? -4.9 : -4.9 + (x - 8) * 0.29;
      const a = clamp(((leading(x) - z) * 0.76 - 0.9) / 0.9), b = clamp((z + 28.2 - (x - 9) * 0.45) * 0.9 / 2);
      const low = Math.min(wingTop(x) - 0.6, base + (1 - b) * 1.7);
      return low + (1 - a) * Math.max(0, wingTop(x) - 1.0 - low);
    };
    shell(EDGE, wingTop, under, M.aft, { cell: 0.9, round: 0.12, crease: 20 });
    // Raised centre panel, with the finned slot along its front.
    const panel = [[8.5, -9.6], [16.7, -17.0], [16.9, -21.8], [8.0, -26.6]];
    shell(panel, (x) => wingTop(x) + 0.5, (x) => wingTop(x) - 0.2, M.light, { cell: 3, round: 0.12 });
    const slot = (t, d, h) => { const x = 8.3 + t * 8.2 + d * 0.66, z = -8.3 - t * 7.4 + d * 0.74; return [x, wingTop(x) + h, z]; };
    skin([[slot(0, -0.4, 0.04), slot(0, 0.75, 0.04), slot(0, 0.75, -0.3), slot(0, -0.4, -0.3)], [slot(1, -0.4, 0.04), slot(1, 0.75, 0.04), slot(1, 0.75, -0.3), slot(1, -0.4, -0.3)]], M.black);
    for (let i = 0; i < 15; i++) bar(slot(0.03 + i / 15.5, -0.5, 0.42), slot(0.03 + i / 15.5 - 0.03, 0.75, 0.1), 0.12, 0.26, M.light);
    bar(slot(-0.04, 0.95, 0.1), slot(1.02, 0.95, 0.1), 0.3, 0.2, M.pale);
    bar([5.6, wingTop(5.6) + 0.06, -2.9], [17.0, wingTop(17) + 0.06, -12.6], 0.34, 0.2, M.pale);
    const up = [0, 0, -0.21];
    shell([[12.4, -13.9], [16.4, -17.4], [16.5, -21.6], [14.4, -22.6], [12.4, -18.2]], (x) => wingTop(x) + 0.58, (x) => wingTop(x) + 0.3, M.dark, { cell: 4, round: 0 });
    on(15.5, wingTop(15.5) + 0.58, -18.8, up, () => thruster(1.7, 2.8));
    for (const z of [-18.7, -21.2]) on(10.7, wingTop(10.7) + 0.5, z, up, () => { on(0, 0, 0, [0, Math.PI / 2, 0], () => scoop(1.5, 2.6, 0.32, M.grey)); box(0.1, 0.14, 1.2, -1.3, 0.05, 0, M.red); });
    on(10.3, wingTop(10.3) + 0.52, -24.1, up, () => {
      well(3.4, 1.9, 0.18, M.dark, M.black, 0.14);
      for (const d of [-0.9, -0.3, 0.3, 0.9]) rod([d - 0.4, 0.14, -0.7], [d + 0.3, 0.14, 0.7], 0.08, M.steel);
      for (const d of [-0.8, 0, 0.8]) box(0.18, 0.08, 2.0, d, 0.2, 0, M.grey, { turn: [0, -0.6, 0] });
    });
    for (let i = 0; i < 7; i++) box(0.9, 0.08, 0.14, 12.6, wingTop(12.6) + 0.53, -20.4 - i * 0.34, M.black, { turn: up });
    for (let i = 0; i < 6; i++) box(0.24, 0.08, 0.24, 9.0, wingTop(9) + 0.53, -11.2 - i * 0.5, M.black);
    // Duct along the superstructure, hatch at its front, dark ribbed fence.
    slab([[-9.4, 4.3], [-9.9, 5.05], [-23.4, 5.05], [-24.2, 4.3]], 5.95, 7.3, M.pale, { bevel: 0.14 });
    slab([[-23.2, 4.3], [-23.4, 5.2], [-25.4, 5.2], [-25.8, 4.3]], 5.9, 7.4, M.grey, { bevel: 0.1 });
    for (let i = 0; i < 5; i++) box(1.2, 0.06, 0.18, 6.6, 5.22, -23.8 - i * 0.32, M.black);
    on(6.9, 4.42, -7.5, [0, 0, -0.1], () => hatch(1.7, 2.8));
    slab([[-10.2, 4.0], [-11.4, 4.9], [-24.6, 4.9], [-25.8, 4.0]], 7.5, 8.0, M.dark, { bevel: 0.08 });
    for (let i = 0; i < 14; i++) box(0.06, 0.4, 0.42, 8.02, 4.55, -12.2 - i * 0.8, M.white, { turn: [0.7, 0, 0] });
    // Outer end: dark visor with a thruster on its pale face, step for the wing tip.
    slab([[-13.0, 1.5], [-13.8, 2.05], [-22.6, 2.05], [-23.8, 1.4], [-23.2, 0.6], [-13.8, 0.6]], 17.7, 18.75, M.grey, { bevel: 0.15 });
    slab([[-13.6, 0.5], [-23.4, 0.5], [-19.8, -1.9], [-17.4, -1.9]], 17.9, 18.55, M.pale, { bevel: 0.1 });
    for (let i = 0; i < 16; i++) box(0.05, 0.36, 0.2, 18.77, 0.95, -14.6 - i * 0.5, M.black, { turn: [0.5, 0, 0] });
    on(18.55, -0.6, -18.6, [0, 0, -Math.PI / 2], () => thruster(1.5, 2.4));
    // Struts and pipes in the open leading edge, under the rib.
    for (let i = 0; i < 4; i++) rod([9.4 + i * 1.5, 0.6 - i * 0.2, -8.4 - i * 1.25], [10.6 + i * 1.5, -2.7 + i * 0.35, -8.9 - i * 1.4], 0.22, M.steel, 8);
    bar([9.2, -2.6, -7.9], [17.6, -0.6, -14.2], 0.7, 0.7, M.dark);
    // Underside: service panel, thruster, tank bumps beside the turret.
    const down = [0, 0, Math.PI + 0.285];
    on(14.9, under(14.9, -18.6) - 0.02, -18.6, down, () => thruster(1.5, 5.4));
    for (const z of [-17, -21.8]) { slab([[z + 1.5, -4.7], [z + 1.1, -5.7], [z - 1.1, -5.7], [z - 1.5, -4.7]], 6.7, 8.3, M.dark, { bevel: 0.25 }); }
  });

  // MARK: Superstructure.
  const house = (z, k, roof) => ({ z, p: closed([[0, roof], [2.5 * k, roof], [3.1 * k, roof - 0.22], [5.5 * k, 7.35], [5.65 * k, 5.3], [5.3 * k, 3.9]]).filter(([x]) => x) });
  loft([house(-3.7, 0.9, 9.1), house(-4.6, 1, 9.3), house(-13, 1, 9.4), house(-23.4, 1, 9.5), house(-25.4, 0.82, 9.3)], M.grey, { radius: 0.12, steps: 1, crease: 22 });
  loft([
    { z: -23, p: closed([[2.6, 9.9], [3.0, 9.3], [3.0, 6.6], [2.4, 6.0]]) },
    { z: -28.6, p: closed([[2.4, 9.7], [2.8, 9.1], [2.8, 7.2], [2.2, 6.5]]) },
    { z: -30.2, p: closed([[1.9, 9.2], [2.2, 8.8], [2.2, 7.5], [1.8, 7.0]]) },
  ].map(({ z, p }) => ({ z, p: [...p.slice(0, 3), ...p.slice(3)] })).map(({ z }, i) => {
    const s = [[2.6, 9.9, 3.0, 9.3, 6.6, 2.4, 6.0], [2.4, 9.7, 2.8, 9.1, 7.2, 2.2, 6.5], [1.9, 9.2, 2.2, 8.8, 7.5, 1.8, 7.0]][i];
    return { z, p: [[s[0], s[1]], [s[2], s[3]], [s[2], s[4]], [s[5], s[6]], [-s[5], s[6]], [-s[2], s[4]], [-s[2], s[3]], [-s[0], s[1]]] };
  }), M.dark, { radius: 0.1, steps: 1, crease: 22 });
  // Roof: long hatch strip, then the raised sensor block and its lit vents.
  const roofPlate = (points, y0, y1, material) => shell([...points, ...[...points].reverse().map(([x, z]) => [-x, z])], y1, y0, material, { cell: 6, round: 0.12 });
  roofPlate([[1.1, -1.2], [2.3, -3.0], [2.4, -13.6], [2.0, -14.6]], 8.9, 9.62, M.light);
  roofPlate([[1.5, -4.6], [1.5, -13.0]], 9.5, 9.76, M.dark);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { box(1.25, 0.08, 1.15, s * 0.7, 9.78, -5.4 - i * 1.36, M.grey); box(0.5, 0.06, 0.1, s * 0.7, 9.84, -5.1 - i * 1.36, M.black); }
  roofPlate([[1.6, -16.4], [2.4, -17.4], [2.5, -29.0], [1.8, -29.8]], 9.2, 10.05, M.grey);
  sym(() => {
    box(0.1, 0.1, 6.4, 1.85, 9.68, -8, M.white);
    rod([1.95, 9.6, -5.2], [2.0, 10.1, -5.5], 0.07, M.black); box(0.1, 0.12, 2.2, 2.6, 9.42, -14.4, M.lamp);
    for (const z of [-8.9, -9.9]) cylinder(0.24, 0.16, 2.05, 9.68, z, M.black, 'y', { segments: 10 });
    on(0.9, 9.5, -15.4, [0, 0, 0], () => vent(1.0, 2.2, 6, M.steel));
    on(1.7, 10.06, -18.1, [0, 0, 0], () => vent(0.8, 2.2, 6, M.steel));
    for (const z of [-17.6, -18.45, -19.3]) box(0.62, 0.12, 0.6, 0.55, 10.1, z, M.lamp);
    for (const z of [-25.4, -27.3]) for (const d of [0, 0.42]) box(0.3, 0.12, 0.8, 0.9 + d, 10.1, z, M.lamp);
    box(0.7, 0.2, 5.2, 2.05, 10.05, -26.2, M.dark);
    // Flank: windows, airlock, escape pods, scuttles; the sloped upper face first.
    const slope = [0, 0, -0.68];
    const onSlope = (t, z, fn) => on(3.1 + 2.4 * t, 9.12 - 1.8 * t, z, slope, fn);
    for (let i = 0; i < 4; i++) onSlope(0.3, -8.4 - i * 1.55, () => { box(0.9, 0.12, 1.3, 0, 0.04, 0, M.dark); box(0.66, 0.06, 1.06, 0, 0.1, 0, M.light); });
    onSlope(0.62, -6.2, () => { well(1.2, 2.2, 0.16, M.dark, M.grey); });
    for (const z of [-15.6, -17.25]) onSlope(0.5, z, () => hatch(2.3, 1.45));
    for (const z of [-19.5, -20.9]) onSlope(0.55, z, () => { on(0, 0, 0, [0, Math.PI / 2, 0], () => scoop(0.8, 1.6, 0.28)); });
    onSlope(0.5, -13.6, () => vent(0.7, 0.9, 4));
    const wall = (y, z, fn) => on(5.62, y, z, [0, 0, -Math.PI / 2 + 0.07], fn);
    wall(6.55, -9.6, () => { box(2.0, 0.1, 3.0, 0, 0.02, 0, M.light); box(0.3, 0.16, 3.0, 0.3, 0.1, 0, M.steel); box(0.2, 0.18, 3.0, 0.65, 0.1, 0, M.white); });
    for (const z of [-12.7, -20.6]) wall(6.35, z, () => { well(0.95, 2.1, 0.12, M.dark); for (const d of [-0.5, 0.3]) box(0.7, 0.1, 0.1, 0, 0.08, d, M.light, { turn: [0, 0.6, 0] }); });
    wall(6.35, -16.4, () => { box(2.0, 0.12, 3.7, 0, 0.02, 0, M.dark); box(0.24, 0.08, 1.4, -0.7, 0.1, 0.9, M.white); box(0.24, 0.08, 1.4, -0.7, 0.1, -0.9, M.white); });
    // Truss of light braces at the foot of the wall.
    box(0.3, 0.9, 12.6, 5.6, 4.95, -15.5, M.black);
    for (let i = 0; i < 11; i++) for (const d of [-1, 1]) box(0.1, 0.95, 0.13, 5.8, 4.95, -10.1 - i * 1.08, M.steel, { turn: [d * 0.62, 0, 0] });
    // Armoured collar by the canopy.
    slab([[-2.9, 7.2], [-3.6, 4.2], [-5.6, 4.2], [-5.2, 7.2], [-6.6, 9.0], [-5.2, 9.0]], 4.9, 5.75, M.dark, { bevel: 0.2 }).rotation.z = 0;
    // The great rib coming down from the roof to the hull.
    const path = [[1.6, 10.25, -21.2], [3.0, 10.15, -21.3], [5.9, 7.75, -22.8], [6.35, 6.2, -24.4], [8.2, 4.3, -27.0]];
    const normal = [[0, 1], [0.32, 0.95], [0.86, 0.5], [0.9, 0.42], [0.72, 0.7]];
    const strip = (w, a, b, material) => skin(path.map(([x, y, z], i) => { const [nx, ny] = normal[i], c = 0.18; return [[x + nx * a, y + ny * a, z + w], [x + nx * (b - c), y + ny * (b - c), z + w], [x + nx * b, y + ny * b, z + w - c], [x + nx * b, y + ny * b, z - w + c], [x + nx * (b - c), y + ny * (b - c), z - w], [x + nx * a, y + ny * a, z - w]]; }), material, { crease: 20 });
    strip(1.85, -0.5, 0.35, M.dark);
    strip(1.0, 0.2, 0.44, M.grey);
    box(0.24, 1.5, 0.5, 7.35, 5.85, -25.7, M.light, { turn: [0.75, 0, 0.75] });
  });
  on(0, 10.05, -21.7, [0, 0, 0], () => { cylinder(1.5, 0.2, 0, 0.06, 0, M.dark, 'y', { segments: 24 }); gimbal(1.12, 1.15); });
  slab([[-12.6, 9.6], [-13.4, 10.5], [-13.7, 10.5], [-13.9, 9.6]], -0.08, 0.08, M.dark, { bevel: 0.03 });
  on(0, 8.2, -30.3, [-Math.PI / 2, 0, 0], () => vent(1.5, 1.5, 7, M.steel));

  // Fore ramp of the superstructure.
  loft([
    { z: 11.0, p: [[0.5, 4.1], [1.3, 4.0], [1.3, 3.6], [-1.3, 3.6], [-1.3, 4.0], [-0.5, 4.1]] },
    { z: 9.4, p: [[1.0, 5.55], [1.45, 5.2], [1.7, 3.8], [-1.7, 3.8], [-1.45, 5.2], [-1.0, 5.55]] },
    { z: 3.6, p: [[1.3, 6.15], [1.9, 5.8], [2.6, 3.8], [-2.6, 3.8], [-1.9, 5.8], [-1.3, 6.15]] },
    { z: -1.0, p: [[1.5, 6.2], [3.3, 5.9], [4.2, 3.8], [-4.2, 3.8], [-3.3, 5.9], [-1.5, 6.2]] },
  ], M.light, { radius: 0.1, steps: 1, crease: 20 });
  sym(() => {
    box(0.1, 0.5, 5.2, 2.02, 4.85, 6.2, M.black, { turn: [0, 0.14, 0.3] });
    for (let i = 0; i < 6; i++) box(0.14, 0.4, 0.14, 2.0 + i * 0.05, 4.85, 8.2 - i * 0.8, M.steel, { turn: [0.6, 0.14, 0.3] });
    box(0.14, 0.12, 4.6, 0.85, 6.0, 6.2, M.pale, { turn: [0.06, 0, 0] });
  });
  box(1.2, 0.3, 2.0, 0, 6.1, 4.7, M.dark); box(0.6, 0.2, 0.6, 0, 6.32, 5.0, M.black);
  box(1.3, 0.12, 2.6, 0, 5.95, 7.5, M.dark, { turn: [0.1, 0, 0] });

  // MARK: Bridge: base, panes, frame, and the room behind the glass.
  {
    const A = [1.8, 7.3, 3.6], B = [4.0, 7.65, -0.8], C = [4.75, 7.75, -4.4], D = [1.75, 8.2, -0.4], E = [2.95, 8.85, -4.4], A0 = [1.95, 6.3, 2.3], B0 = [4.35, 6.2, -1.6], C0 = [5.2, 6.0, -4.4];
    const m = (p) => [-p[0], p[1], p[2]];
    const pane = (points) => skin([points, points.map((p) => [p[0] * 0.988, p[1] - 0.05, p[2] - 0.03])], M.glass, { crease: 10 });
    pane([A, D, m(D), m(A)]);
    pane([A, m(A), m(A0), A0]);
    sym(() => {
      for (const p of [[A, B, D], [B, E, D], [B, C, E], [A, A0, B0, B], [B, B0, C0, C]]) pane(p);
      for (const [a, b, w] of [[A, B, 0.2], [B, C, 0.22], [A, D, 0.18], [B, D, 0.16], [B, E, 0.16], [D, E, 0.22], [A0, B0, 0.24], [B0, C0, 0.24], [A, A0, 0.18], [B, B0, 0.16]]) bar(a, b, w, w, M.dark);
      // Side seats and their consoles.
      const chair = (x, z, turn) => on(x, 6.1, z, [0, turn, 0], () => { box(0.7, 0.2, 0.7, 0, 0.55, 0, M.seat); box(0.7, 1.1, 0.2, 0, 1.0, -0.42, M.seat, { turn: [-0.15, 0, 0] }); box(0.3, 0.5, 0.3, 0, 0.25, 0, M.black); box(1.2, 0.12, 0.5, 0, 0.95, 0.9, M.dark); box(0.9, 0.4, 0.05, 0, 1.25, 1.0, M.screen, { turn: [-0.4, 0, 0] }); });
      chair(2.7, -1.9, 0.5);
      box(0.6, 0.7, 2.4, 3.6, 6.35, -3.0, M.grey);
    });
    for (const [a, b, w] of [[A, m(A), 0.2], [A0, m(A0), 0.24], [D, m(D), 0.3]]) bar(a, b, w, w, M.dark);
    // Hood over the glass, floor, pilot, rear wall.
    roofPlate([[1.5, -0.7], [2.0, -1.2], [2.85, -3.8], [2.9, -5]], 8.5, 9.1, M.grey); box(2.8, 0.5, 0.1, 0, 8.5, -0.62, M.seat);
    shell([[1.8, 2.2], [4.2, -1.6], [5, -4.4], [-5, -4.4], [-4.2, -1.6], [-1.8, 2.2]], 6.12, 5.6, M.dark, { cell: 6, round: 0 });
    box(0.8, 0.22, 0.8, 0, 6.75, 0.9, M.seat); box(0.8, 1.2, 0.22, 0, 7.2, 0.42, M.seat, { turn: [-0.15, 0, 0] }); box(0.5, 0.6, 1.6, 0, 6.4, 0.4, M.black);
    box(2.2, 0.3, 0.6, 0, 6.8, 1.9, M.dark); for (const x of [-0.75, 0, 0.75]) box(0.6, 0.34, 0.05, x, 7.05, 1.95, M.screen, { turn: [-0.4, 0, 0] });
    for (const x of [-0.7, 0, 0.7]) box(0.6, 0.3, 0.05, x, 8.1, -1.4, M.screen);
    box(7.6, 2.6, 0.2, 0, 7.4, -4.2, M.dark); box(1.5, 2.0, 0.1, 0, 7.1, -4.06, M.seat); box(3.0, 0.1, 0.16, 0, 8.5, -4.05, M.amber);
  }

  // MARK: The two big turrets. Local axes: ring centre, guns forward (+Z).
  const bigTurret = (mirror) => {
    // Domed cab between the guns.
    const cab = [[1.65, 0.3, 3.0], [1.6, 1.95, 3.0], [1.35, 0.3, 7.2], [1.0, 0.95, 6.7], [1.25, 2.0, 4.4]];
    const m = (p) => [-p[0], p[1], p[2]];
    const pane = (points) => skin([points, points.map((p) => [p[0] * 0.96, p[1] - 0.05, p[2] - 0.05])], M.glass, { crease: 10 });
    const [a, b, c, d, e] = cab;
    pane([d, e, m(e), m(d)]); pane([c, d, m(d), m(c)]);
    box(2.5, 0.2, 4.2, 0, 0.3, 5.0, M.dark);
    box(0.75, 0.2, 0.8, 0, 0.85, 4.4, M.seat); box(0.75, 1.0, 0.2, 0, 1.25, 3.95, M.seat); box(1.4, 0.3, 0.3, 0, 0.8, 5.6, M.black); box(1.1, 0.3, 0.05, 0, 1.05, 5.5, M.screen, { turn: [-0.5, 0, 0] });
    for (const [p, q] of [[d, m(d)], [c, m(c)], [e, m(e)]]) bar(p, q, 0.16, 0.16, M.grey);
    sym((s) => {
      pane([a, b, e, d, c]);
      for (const [p, q] of [[c, d], [d, e], [e, b], [a, c]]) bar(p, q, 0.16, 0.16, M.grey);
      // Half body: light roof, dark sloping flank, cut corners aft.
      const body = (z, x1, x2, top, low) => ({ z, p: [[0.9, low], [0.9, top], [x1, top + 0.05], [x2, top - 0.95], [x2, low + 0.45], [x2 - 0.45, low]] });
      loft([body(3.3, 2.7, 4.0, 2.1, 0.5), body(2.6, 2.8, 4.3, 2.35, 0.35), body(-1.0, 2.8, 4.3, 2.35, 0.35), body(-3.7, 1.3, 2.2, 2.2, 0.45)], M.dark, { radius: 0.1, steps: 1, crease: 20 });
      shell([[1.15, 2.7], [2.7, 2.7], [2.7, -1.0], [1.3, -3.4], [1.15, -3.4]], 2.5, 2.2, M.light, { cell: 5, round: 0.06 });
      box(0.5, 0.06, 0.45, 2.2, 2.52, -1.0, M.black); box(0.5, 0.05, 0.8, 1.7, 2.52, 1.6, M.grey); box(0.1, 0.06, 2.0, 1.3, 2.53, 0.9, M.red);
      box(0.55, 0.5, 0.12, 1.25, 1.6, -3.76, M.red); box(0.4, 0.2, 0.1, 1.25, 1.15, -3.82, M.lamp);
      // Arm, trunnion and cradle.
      slab([[2.4, 0.5], [2.4, 2.0], [3.4, 1.9], [4.9, 1.15], [4.9, 0.45]], 3.35, 4.2, M.dark, { bevel: 0.12 });
      slab([[2.4, 0.6], [2.4, 1.6], [3.6, 1.5], [4.6, 1.0], [4.6, 0.6]], 1.7, 2.3, M.grey, { bevel: 0.1 });
      cylinder(0.55, 2.0, 2.85, 0.85, 3.6, M.steel, 'x', { segments: 14 });
      box(1.05, 1.0, 2.6, 2.85, 0.85, 4.4, M.grey); box(0.8, 0.2, 2.0, 2.85, 1.4, 4.5, M.dark);
      // Twin-barrelled cannon: sleeve with pale teeth, two tubes in a rail, brakes.
      const G = (x, y, z) => [2.85 + x, 0.85 + y, z];
      prism([[2.4, 0.5], [2.4, 1.15], [2.62, 1.4], [3.08, 1.4], [3.3, 1.15], [3.3, 0.5], [3.08, 0.3], [2.62, 0.3]], 5.6, 9.0, M.dark, { bevel: 0.1 });
      for (let i = 0; i < 6; i++) box(0.96, 0.4, 0.2, 2.85, 0.48, 6.0 + i * 0.5, M.pale);
      box(0.4, 0.14, 2.6, 2.85, 1.46, 7.2, M.light); for (let i = 0; i < 5; i++) box(0.98, 0.12, 0.14, 2.85, 1.05, 6.1 + i * 0.6, M.black);
      for (const y of [-0.2, 0.24]) {
        rod(G(0, y, 8.8), G(0, y, 15.6), 0.16, M.steel, 10); rod(G(0, y, 8.8), G(0, y, 11.6), 0.21, M.grey, 10);
        cylinder(0.2, 1.1, ...G(0, y, 15.6), M.black, 'z', { segments: 10 }); cylinder(0.1, 0.4, ...G(0, y, 16.25), M.steel, 'z', { segments: 8 });
      }
      box(0.2, 0.12, 6.0, 2.85, 1.32, 11.8, M.light); box(0.26, 0.1, 5.4, 2.85, 0.42, 11.4, M.light);
      for (const z of [9.6, 11.6, 13.4, 14.8]) box(0.5, 0.86, 0.24, 2.85, 0.87, z, M.dark);
      for (const x of [-0.3, 0.3]) rod(G(x, 0.02, 8.6), G(x, 0.02, 12.6), 0.07, M.steel, 5);
      // Anti-fighter guns on the shoulders.
      box(0.7, 0.5, 1.0, 2.0, 2.3, 3.5, M.black); box(0.46, 0.46, 0.9, 2.0, 2.4, 4.2, M.grey);
      for (const x of [-0.12, 0.12]) rod([2.0 + x, 2.4, 4.6], [2.0 + x, 2.4, 6.2], 0.055, M.steel, 5);
      // Number on the flank: strokes, turned the right way on both sides.
      const digit = (n, at) => {
        const seg = { t: [0, 0.4, 0.42, 0.1], b: [0, -0.4, 0.42, 0.1], m: [0, 0, 0.42, 0.1], tl: [-0.17, 0.2, 0.1, 0.46], bl: [-0.17, -0.2, 0.1, 0.46], tr: [0.17, 0.2, 0.1, 0.46], br: [0.17, -0.2, 0.1, 0.46] };
        for (const k of { 0: ['t', 'b', 'tl', 'bl', 'tr', 'br'], 1: ['tr', 'br'], 2: ['t', 'm', 'b', 'tr', 'bl'] }[n]) {
          const [u, v, w, h] = seg[k];
          // Read from outside: to the right is −Z on the port side, +Z on the other; upside down below.
          box(0.05, h, w, 4.31, 1.0 + v * mirror * 0.75, -0.1 - (at + u) * s * 1.0, M.white, {});
        }
      };
      digit(0, -0.32); digit(mirror > 0 ? 1 : 2, 0.32);
    });
    on(0, 2.2, 1.4, [0, 0, 0], () => vent(1.3, 2.0, 5));
    box(1.5, 0.3, 2.4, 0, 2.15, -1.2, M.grey); for (const x of [-0.45, 0, 0.45]) box(0.2, 0.14, 1.6, x, 2.36, -1.1, M.black);
    box(1.8, 1.4, 6.4, 0, 1.3, -0.4, M.dark); for (const x of [-0.3, 0.3]) rod([x, 1.95, -2.2], [x, 1.95, -3.9], 0.14, M.steel);
    cylinder(3.3, 0.5, 0, 0.3, 0, M.black, 'y', { segments: 28 });
    cylinder(0.14, 0.7, 0.5, 1.95, -3.9, M.black, 'y', { segments: 8 }); lathe([[0, -0.45], [0.3, -0.33], [0.45, 0], [0.3, 0.33], [0, 0.45]], 0.5, 2.38, -3.9, M.steel, 'y', { segments: 14, crease: 60 });
  };
  into(kit.group('TurretTop', 0, 3.65, 25.8), () => bigTurret(1));
  const belly = kit.group('TurretBelly', 0, -5.0, -22.2);
  belly.scale.set(1, -1, 0.93);
  into(belly, () => bigTurret(-1));

  // Belly behind the ramp: stepped floor, slats, ring and trusses around the lower turret.
  box(11.2, 0.3, 3.2, 0, -5.55, -8.4, M.pale, { turn: [-0.28, 0, 0] });
  box(2.6, 0.7, 9.4, 0, -5.2, -12.6, M.grey); on(0, -5.55, -13.6, [0, 0, Math.PI], () => { hatch(1.4, 2.6); box(1.2, 0.1, 0.8, 0, 0, -3.4, M.amber); });
  cylinder(3.9, 0.5, 0, -5.05, -22.2, M.dark, 'y', { segments: 36, bevel: 0.1 });
  sym(() => {
    slab([[-7.4, -4.6], [-7.8, -5.3], [-19, -5.2], [-20, -4.6]], 2.6, 4.7, M.light, { bevel: 0.15 });
    for (let i = 0; i < 5; i++) box(2.2, 0.12, 0.22, 3.6, -5.3, -17.0 - i * 0.36, M.steel);
    slab([[-6.2, -5.6], [-6.4, -6.5], [-9.4, -6.3], [-13.6, -5.2], [-13.6, -4.6]], 5.95, 7.9, M.grey, { bevel: 0.2 });
    box(1.0, 0.8, 14, 5.9, -4.9, -20, M.grey);
    for (let i = 0; i < 4; i++) { box(2.2, 0.24, 0.7, 4.0, -4.75, -27.4 - i * 1.0, M.pale); box(1.7, 0.08, 0.3, 4.0, -4.9, -27.4 - i * 1.0, M.black); }
    for (const x of [6.3, 6.7]) rod([x, -4.4, -25.5], [x - 0.4, -4.3, -29.6], 0.18, M.steel, 8);
    bar([6.9, -4.3, -28.4], [3.3, -4.2, -31.6], 0.6, 0.5, M.pale); 
  });

  // MARK: Stern: deck, pylons, tail.
  const sternOutline = [[1.8, -43.4], [4.2, -41.8], [8.1, -38.2], [7.8, -33], [7.0, -26]];
  shell([...sternOutline, ...[...sternOutline].reverse().map(([x, z]) => [-x, z])], (x) => 4.35 - Math.abs(x) * 0.05, (x, z) => 1.6 + Math.abs(x) * 0.12, M.aft, { cell: 2, round: 0.15 });
  loft([
    { z: -30, p: [[4.4, 2.4], [4.9, -0.6], [3.4, -4.2], [-3.4, -4.2], [-4.9, -0.6], [-4.4, 2.4]] },
    { z: -36, p: [[4.2, 2.4], [4.5, -0.4], [3.4, -3.2], [-3.4, -3.2], [-4.5, -0.4], [-4.2, 2.4]] },
    { z: -39.4, p: [[3.4, 2.4], [3.3, 0.6], [2.6, -0.8], [-2.6, -0.8], [-3.3, 0.6], [-3.4, 2.4]] },
  ], M.dark, { radius: 0.15, steps: 1, crease: 20 });
  slab([[-29.6, 4.2], [-29.6, 6.9], [-31.4, 6.4], [-35.6, 5.1], [-38.6, 4.7], [-42.6, 4.7], [-42.9, 4.2]], -1.3, 1.3, M.grey, { bevel: 0.15 });
  on(0, 5.55, -34.3, [-0.3, 0, 0], () => vent(1.7, 2.8, 9, M.white, 0));
  on(0, 4.72, -39.2, [0, 0, 0], () => vent(1.7, 1.6, 6, M.steel, 0));
  on(0, 4.7, -41.6, [0, Math.PI, 0], pointDefence);
  on(0, 0.4, -41.3, [0, Math.PI, Math.PI], pointDefence);
  prism([[-3.2, 1.2], [3.2, 1.2], [2.6, 0.4], [-2.6, 0.4]], -43.0, -38, M.dark, { bevel: 0.2 });
  for (let i = 0; i < 9; i++) box(0.4, 0.4, 0.1, (i - 4) * 0.6, 1.0, -43.03, i % 2 ? M.dark : M.white);
  box(5.0, 0.7, 0.2, 0, 2.6, -43.0, M.grey); box(3.2, 0.12, 0.1, 0, 3.0, -43.1, M.steel);
  sym(() => {
    // Dorsal engine blocks, open hatches, pipe runs.
    slab([[-33.2, 4.0], [-33.6, 4.9], [-35.0, 5.0], [-37.6, 4.7], [-38.6, 4.0]], 3.5, 5.3, M.dark, { bevel: 0.15 });
    for (let i = 0; i < 6; i++) box(0.12, 0.12, 2.3, 3.85 + i * 0.22, 4.86, -36.4, M.steel, { turn: [-0.1, 0, 0] });
    box(0.7, 0.4, 1.0, 4.4, 5.0, -34.2, M.grey);
    on(6.6, 4.05, -36.0, [0, 0, -0.05], () => well(1.7, 1.9, 0.16, M.pale));
    for (let i = 0; i < 4; i++) rod([6.6 + i * 0.2, 4.15, -31.2], [6.6 + i * 0.2, 4.15, -34.0], 0.07, M.white, 5);
    box(1.0, 0.24, 1.0, 5.4, 4.15, -40.2, M.grey);
    // Rear face: boiler rings, lit windows, tail blocks.
    lathe([[0.9, 0], [0.9, 0.2], [0.62, 0.24], [0.62, 0.05], [0.34, 0.05], [0.34, 0.24], [0, 0.24]], 5.75, 1.6, -36.4, M.steel, 'z', { segments: 18 }).rotation.x = -Math.PI / 2;
    box(1.4, 0.7, 0.2, 2.8, -2.4, -36.3, M.dark); box(1.1, 0.44, 0.1, 2.8, -2.4, -36.42, M.lamp);
    box(1.2, 0.8, 0.2, 3.3, 7.4, -25.6, M.dark); box(0.8, 0.4, 0.1, 3.3, 7.4, -25.74, M.lamp);
    for (const y of [0.4, 0, -0.4]) box(1.4, 0.14, 2.6, 4.7, y - 0.8, -33.2, M.grey);
    slab([[-33.6, -2.6], [-33.4, -3.6], [-38.6, -2.7], [-39.4, -1.4]], 1.4, 3.0, M.grey, { bevel: 0.2 });
    for (let i = 0; i < 4; i++) box(1.0, 0.1, 0.18, 2.3, -3.28 + i * 0.17, -35.2 - i * 0.9, M.black, { turn: [0.17, 0.6, 0] });
    for (const z of [-34.4, -36.2]) cylinder(0.3, 1.5, 0.75, -3.1 + (-34.4 - z) * 0.17, z, M.steel, 'z', { segments: 10 });
    // Pylons, two to a side, carrying the nacelles.
    const beam = (path, w, h, material) => skin(path.map(([x, y, z], i) => {
      const [p, q] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, c = 0.16;
      return [[1, w], [1 - c, w + 0.12], [-1 + c, w + 0.12], [-1, w], [-1, -w], [-1 + c, -w - 0.12], [1 - c, -w - 0.12], [1, -w]].map(([k, d]) => [x + (nx * h * k) / 2, y + (ny * h * k) / 2, z + d]);
    }), material, { crease: 20 });
    beam([[1.5, 4.0, -41.6], [4.2, 3.6, -40.4], [8.0, 2.3, -37.6], [11.6, 1.4, -35.6]], 1.9, 1.3, M.grey);
    beam([[0.6, 0.95, -41.8], [3.4, 0.95, -41.0], [7.6, -1.45, -37.4], [10.4, -2.9, -35.4]], 1.45, 1.0, M.grey);
    for (let i = 0; i < 3; i++) box(0.24, 0.5, 0.1, 8.4 + i * 0.55, 2.15 - i * 0.18, -39.35 + i * 0.3, M.white, { turn: [0, 0, 0.5] });
    for (let i = 0; i < 5; i++) box(0.12, 0.62, 0.1, 8.4 + i * 0.24, -1.85 - i * 0.13, -38.45 + i * 0.15, M.white, { turn: [0, 0, -0.55] });
    for (let i = 0; i < 8; i++) box(0.3, 0.3, 0.08, 4.4 + i * 0.4, 0.4 - i * 0.24, -41.75 + i * 0.36, M.grey, { turn: [0, -0.7, -0.5] });
    // Pale fairing between stern and upper nacelle.
    shell([[10.7, -29.4], [10.8, -44.9], [9.6, -44.9], [9.2, -39.6], [7.4, -38.2], [7.1, -34.9], [9.7, -31.0]], (x) => 3.1 - (10.8 - x) * 0.1, (x) => 2.0 - (10.8 - x) * 0.1, M.pale, { cell: 4, round: 0.15 });
    box(0.1, 0.08, 6, 10.2, 3.1, -38, M.black);
  });

  // MARK: Nacelles.
  const finSkin = (l, w0, w1) => {
    // Hinged at its front edge, reaching aft; ribs and spine on the inner face.
    shell([[w0 / 2, 0.2], [w0 / 2, -1.6], [w1 / 2, -l + 0.4], [w1 / 2 - 0.3, -l], [-w1 / 2 + 0.3, -l], [-w1 / 2, -l + 0.4], [-w0 / 2, -1.6], [-w0 / 2, 0.2]], (x, z) => 0.42 + z * 0.012, (x, z) => 0.02 - z * 0.008, M.light, { cell: 4, round: 0.1 });
    shell([[w0 * 0.3, -0.8], [w1 * 0.3, -l + 1.6], [-w1 * 0.3, -l + 1.6], [-w0 * 0.3, -0.8]], (x, z) => 0.5 + z * 0.012, 0.2, M.dark, { cell: 6, round: 0.05 });
    for (let i = 0; i < 9; i++) box(0.36, 0.1, 0.5, 0, 0.5 - i * 0.008, -1.6 - i * ((l - 3.4) / 9), M.grey);
    for (const x of [-0.8, 0.8]) box(0.18, 0.12, 2.2, x, 0.42, -l * 0.62, M.black);
    // Jacks: they sink into the nacelle with the fin.
    for (const x of [-0.55, 0.55]) rod([x, 0.1, -6.4], [x, -2.1, -4.4], 0.13, M.steel);
    cylinder(0.34, 1.7, 0, -0.1, -6.4, M.steel, 'x', { segments: 12 });
    box(w1 * 0.7, 0.34, 0.2, 0, 0.18, -l + 0.02, M.dark); box(w1 * 0.4, 0.1, 0.1, 0, 0.2, -l - 0.1, M.navRed);
  };
  const exhaust = (w, h, z) => {
    // Deep frame, burning slot, and the ribs across it.
    const f = (a, b, zz) => [[a, -b + 0.35], [a, b - 0.35], [a - 0.35, b], [-a + 0.35, b], [-a, b - 0.35], [-a, -b + 0.35], [-a + 0.35, -b], [a - 0.35, -b]].map(([x, y]) => [x, y, zz]);
    skin([f(w / 2 + 0.2, h / 2 + 0.2, z + 3), f(w / 2 + 0.2, h / 2 + 0.2, z + 0.2), f(w / 2, h / 2, z), f(w / 2 - 0.28, h / 2 - 0.28, z), f(w / 2 - 0.4, h / 2 - 0.36, z + 1.6)], M.black, { crease: 20 });
    skin([f(w / 2 - 0.42, h / 2 - 0.4, z + 1.5), f(w / 2 - 0.42, h / 2 - 0.4, z + 1.4)], M.glow, { crease: 20 });
    for (const y of [-1, 1]) { box(w - 0.9, h * 0.17, 0.5, 0, y * h * 0.29, z + 1.15, M.black); box(w - 0.9, 0.07, 0.3, 0, y * h * 0.17, z + 0.8, M.steel); }
    box(w - 0.9, 0.05, 0.2, 0, 0, z + 0.9, M.steel);
    for (let i = 0; i < 5; i++) box(0.1, h - 0.8, 0.2, (i - 2) * (w / 5.4), 0, z + 1.1, M.dark);
    for (const x of [-1, 1]) for (const y of [-1, 1]) cylinder(0.09, 0.12, x * (w / 2 - 0.12), y * (h / 2 - 0.3), z - 0.02, M.steel, 'z', { segments: 6 });
  };
  const heatPanel = (w, l, n) => { box(w, 0.2, l, 0, 0, 0, M.heat); for (let i = 0; i < n; i++) box(w / n * 0.5, 0.12, l * 0.8, -w / 2 + ((i + 0.5) * w) / n, 0.14, 0, i % 3 ? M.heat : M.black); };
  const aerial = (a, b) => {
    const mid = a.map((v, i) => v + (b[i] - v) * 0.42);
    bar(a, mid, 0.34, 0.24, M.dark); bar(mid, b, 0.13, 0.13, M.black);
    ball(0.13, ...b, M.navRed);
  };
  sym(() => {
    // Upper nacelle: body, roof trough for the fin, outer armour with its beak.
    const body = (z, a, b, lo, hi) => ({ z, p: [[a, lo + 0.5], [a, hi - 0.9], [a + 1.2, hi], [b - 1.4, hi], [b, hi - 0.9], [b, lo + 0.4], [b - 0.5, lo], [a + 0.6, lo]] });
    loft([body(-25.9, 12.5, 17.6, 1.4, 4.3), body(-26.6, 11.9, 18.3, 1.0, 4.75), body(-28.6, 11.1, 18.4, 0.7, 5.15), body(-41.4, 11.1, 18.4, 0.7, 5.15), body(-44.0, 11.6, 18.2, 0.8, 4.6)], M.pale, { radius: 0.12, steps: 1, crease: 20 });
    loft([body(-43.0, 11.25, 18.3, 0.7, 4.95), body(-44.25, 11.6, 18.2, 0.75, 4.55)], M.dark, { radius: 0.1, steps: 1, crease: 20 });
    slab([[-27.0, 3.7], [-29.0, -1.15], [-41.2, -1.15], [-45.0, 2.9], [-49.6, 3.3], [-49.8, 3.95], [-44.6, 4.5], [-30, 4.7], [-27.6, 4.4]], 17.5, 18.9, M.pale, { bevel: 0.16 });
    slab([[-29.6, 3.1], [-30.4, 0.7], [-29.4, -0.7], [-40.6, -0.7], [-43.4, 2.2], [-40.4, 2.4], [-38.8, 3.1]], 18.8, 19.02, M.light, { bevel: 0.06 });
    box(0.08, 0.26, 8.6, 19.04, -0.35, -34.6, M.black); for (let i = 0; i < 12; i++) box(0.06, 0.14, 0.3, 19.08, -0.35, -31 - i * 0.6, M.steel);
    on(19.0, -0.3, -40.2, [0, 0, -Math.PI / 2], () => well(0.8, 0.9, 0.14, M.dark));
    // Dark roof line down to the beak.
    slab([[-27.4, 4.35], [-28.2, 4.95], [-41.4, 4.85], [-49.7, 4.05], [-49.7, 3.75], [-44.8, 4.0], [-28, 4.25]], 17.0, 19.05, M.grey, { bevel: 0.1 });
    bar([18.7, 5.0, -29.4], [18.5, 5.0, -35.4], 0.5, 0.4, M.dark); bar([18.5, 5.0, -35.4], [18.2, 4.95, -41], 0.4, 0.3, M.light);
    // Intake: visor, grille, warm light between the blades.
    slab([[-25.2, 3.9], [-26.4, 5.0], [-27.6, 5.25], [-27.6, 4.6], [-26.2, 3.5]], 11.8, 18.0, M.dark, { bevel: 0.12 });
    box(4.9, 2.2, 0.3, 15.0, 2.7, -25.9, M.black);
    for (let i = 0; i < 6; i++) box(4.8, 0.1, 0.5, 15.0, 1.8 + i * 0.36, -25.75, M.grey, { turn: [0.4, 0, 0] });
    for (const y of [1.95, 2.65]) box(4.0, 0.06, 0.1, 15.0, y, -25.7, M.amber);
    // Trough and fin fittings.
    slab([[-28.8, 5.0], [-29.2, 5.34], [-41.4, 5.34], [-41.8, 5.0]], 11.5, 15.3, M.pale, { bevel: 0.1 });
    box(3.0, 0.1, 11.6, 13.4, 5.34, -35.2, M.black); on(13.4, 5.32, -40, [0, 0, 0], () => vent(2.2, 2.0, 7));
    for (const z of [-28.0]) on(13.4, 5.2, z, [0, 0, 0], () => vent(2.6, 0.9, 4));
    // Flank toward the hull.
    for (let i = 0; i < 10; i++) box(0.1, 1.6, 0.3, 11.05, 2.6, -30.4 - i * 0.55, M.black);
    box(0.24, 0.5, 9, 11.0, 1.0, -35, M.dark);
    // Exhaust with its heat shields and side jet.
    on(15.1, 2.65, 0, [0, 0, -0.03], () => exhaust(6.0, 2.7, -45.9)); box(6.3, 3.5, 0.3, 14.9, 2.7, -44.05, M.dark);
    on(14.4, 4.86, -44.6, [0.1, 0, 0], () => heatPanel(5.4, 2.4, 12));
    box(1.5, 0.9, 1.4, 16.9, 0.6, -45.0, M.heat); for (const y of [0.4, 0.8]) box(1.2, 0.16, 0.1, 16.9, y, -45.75, M.black);
    box(1.3, 0.12, 3.6, 18.2, 3.5, -47.2, M.glow); for (let i = 0; i < 8; i++) box(1.2, 0.18, 0.12, 18.2, 3.45, -45.6 - i * 0.45, M.black);
    for (let i = 0; i < 3; i++) box(0.7, 0.3, 0.2, 12.6 + i * 0.9, 0.85, -44.3, M.white);
    aerial([17.6, 4.7, -31.2], [22.4, 7.1, -44.6]);

    // Lower nacelle, rolled so that its outer end is higher.
    on(12.7, -4.35, 0, [0, 0, 0.24], () => {
      const low = (z, a, t, b) => ({ z, p: [[-a, b + 1.1], [-a, t - 0.6], [-a + 0.7, t], [a - 0.7, t], [a, t - 0.6], [a, b + 1.6], [a - 1.5, b], [-a + 1.4, b]] });
      loft([low(-26.4, 2.7, 1.0, -1.3), low(-28.4, 3.8, 1.75, -2.2), low(-40.6, 3.9, 1.75, -2.3), low(-44.0, 3.5, 1.4, -1.5)], M.pale, { radius: 0.12, steps: 1, crease: 20 });
      loft([low(-43.3, 3.75, 1.65, -1.95), low(-44.2, 3.55, 1.45, -1.6)], M.dark, { radius: 0.1, steps: 1, crease: 20 });
      // Outer plate with the long slot, beak below.
      slab([[-26.2, 0.2], [-27.6, 1.5], [-42.6, 1.5], [-44.2, 0.5], [-45.2, -1.0], [-28.4, -1.2], [-26.4, -0.7]], 3.6, 4.2, M.pale, { bevel: 0.14 });
      slab([[-29.6, -0.1], [-30.8, 1.0], [-40, 1.0], [-41.4, 0.1], [-40.4, -0.2]], 4.1, 4.3, M.dark, { bevel: 0.06 });
      box(0.1, 0.24, 5.4, 4.3, 0.4, -35.6, M.black); box(0.1, 0.1, 13, 4.24, -0.85, -35, M.black);
      on(4.25, -0.3, -42.8, [0, 0, -Math.PI / 2], () => well(0.8, 1.0, 0.14, M.light));
      slab([[-42, -1.0], [-45, -0.75], [-49.3, -0.5], [-49.5, -1.0], [-45.4, -1.9], [-41, -2.3]], 1.6, 3.4, M.pale, { bevel: 0.16 });
      box(1.5, 0.12, 3.2, 2.5, -0.55, -47.0, M.glow); for (let i = 0; i < 7; i++) box(1.4, 0.16, 0.12, 2.5, -0.5, -45.6 - i * 0.45, M.heat);
      // Roof pipes, intake, trough below.
      box(2.2, 0.3, 11, 2.2, 1.8, -34.6, M.dark); rod([2.9, 2.05, -29.4], [2.9, 2.05, -40], 0.2, M.steel, 8);
      for (let i = 0; i < 8; i++) box(0.5, 0.2, 0.36, 2.2, 1.98, -30 - i * 0.62, M.black);
      box(4.6, 1.6, 0.3, 0, -0.1, -26.35, M.black); for (let i = 0; i < 5; i++) box(4.5, 0.1, 0.4, 0, -0.7 + i * 0.32, -26.2, M.grey, { turn: [0.4, 0, 0] });
      box(3.8, 0.06, 0.1, 0, -0.2, -26.15, M.amber);
      slab([[-28.8, -2.1], [-29.4, -2.55], [-41, -2.65], [-41.6, -2.1]], -1.4, 2.2, M.grey, { bevel: 0.1 });
      box(2.9, 0.1, 11, 0.4, -2.63, -35.4, M.black); on(0.4, -2.62, -39.4, [0, 0, Math.PI], () => vent(2.2, 2.0, 7));
      on(-0.1, 0.05, 0, [0, 0, 0], () => { exhaust(5.6, 2.5, -45.8); box(6.6, 2.6, 0.3, 0, -0.05, -44.0, M.dark); });
      on(-0.2, 1.68, -44.4, [0.08, 0, 0], () => heatPanel(5.2, 2.2, 11));
      box(0.7, 1.7, 0.6, -3.2, -0.1, -44.7, M.pale); box(0.9, 1.4, 6, -4.1, -0.2, -36, M.dark);
    });
    aerial([16.6, -3.4, -32.4], [21.0, -5.9, -45.2]);
  });

  // MARK: Parts that move. Each side is built apart, so that every node keeps plain axes.
  const nodes = ['Ramp'];
  const node = (name, x, y, z, parent = root) => { nodes.push(name); return kit.group(name, x, y, z, parent); };
  for (const s of [1, -1]) {
    const R = s > 0 ? 'R' : 'L';
    const mirrorIn = (g, fn) => into(g, () => { const inner = kit.group('', 0, 0, 0, ctx); inner.scale.x = s; into(inner, fn); });
    // Wing tips: swept back against the nacelles when landed.
    const TIP = [18.3, 1.2, -15.6];
    mirrorIn(node(`WingTip${R}`, TIP[0] * s, TIP[1], TIP[2]), () => {
      const T = (x, z) => [x - TIP[0], z - TIP[2]];
      shell([T(18.2, -14.5), T(19.9, -16.2), T(26.6, -21.9), T(26.9, -22.7), T(26.0, -23.3), T(24.5, -23.0), T(19.0, -21.4), T(18.2, -20.6)], (x) => 0.28 - x * 0.012, (x) => -0.24 + x * 0.012, M.light, { cell: 3, round: 0.08 });
      const lead = [[18.6, -14.85], [19.95, -16.25], [26.4, -21.75]].map(([x, z]) => T(x, z));
      for (let i = 0; i < 2; i++) bar([lead[i][0], 0, lead[i][1]], [lead[i + 1][0], 0, lead[i + 1][1]], 0.34, 0.42, M.dark);
      for (let i = 0; i < 4; i++) {
        const x = 20.0 + i * 1.3, z = -21.25 - i * 0.42, [a, b] = T(x, z);
        box(1.0, 0.16, 1.1, a, 0, b - 0.1, M.dark, { turn: [0, 0.3, 0] }); box(0.16, 0.6, 0.9, a + 0.66, 0, b + 0.4, M.light, { turn: [0, 0.3, 0] }); box(0.8, 0.6, 0.12, a, 0, b + 0.55, M.black, { turn: [0, 0.3, 0] });
      }
      for (let i = 0; i < 3; i++) { const [a, b] = T(20.6 + i * 1.4, -18.7 - i * 0.95); box(0.08, 0.58, 1.6 - i * 0.25, a, 0, b, M.black, { turn: [0, 0.75, 0] }); }
      const [a, b] = T(26.6, -22.9); box(0.3, 0.2, 0.7, a, 0.02, b, M.navRed);
      cylinder(0.42, 0.8, 0.1, 0, 0, M.steel, 'y', { segments: 14 });
    });
    // Fins of the nacelles: flat in their troughs when landed.
    const top = node(`FinTop${R}`, 13.4 * s, 5.35, -29.5);
    top.rotation.set(0.34, 0, 0.04 * s, 'ZXY');
    mirrorIn(top, () => { finSkin(10.4, 3.2, 2.2); });
    const low = node(`FinLow${R}`, 13.72 * s, -6.85, -30.4);
    low.rotation.set(-0.32, 0, 0.36 * s, 'ZXY');
    mirrorIn(low, () => { const g = kit.group('', 0, 0, 0, ctx); g.scale.y = -1; into(g, () => finSkin(10.4, 2.9, 2.0)); });
  }

  // Landing gear: a double leg under the bow, one under each wing. The feet stay level.
  const PIVOT = -2.6, LEG = 8.0;
  const leg = (name, x, z, build, foot) => {
    const g = node(`Gear_${name}`, x, PIVOT, z);
    g.rotation.x = -Math.PI / 2;
    into(g, build);
    const f = node(`Foot_${name}`, 0, -LEG, 0, g);
    f.rotation.x = Math.PI / 2;
    into(f, foot);
  };
  const strut = (w) => () => {
    box(w * 1.5, 3.6, 1.5, 0, -1.7, 0, M.grey); box(w * 1.1, 2.6, 0.3, 0, -2.2, 0.85, M.light); box(w * 0.5, 2.0, 0.12, 0, -2.2, 1.04, M.black);
    cylinder(w * 0.42, 5.0, 0, -5.2, 0, M.steel, 'y', { segments: 14 });
    for (const e of [-1, 1]) {
      cylinder(w * 0.26, 2.6, e * w * 0.62, -4.2, 0.35, M.dark, 'y', { segments: 10 }); cylinder(w * 0.16, 3.6, e * w * 0.62, -5.9, 0.35, M.steel, 'y', { segments: 8 });
      bar([e * w * 0.4, -3.6, -0.7], [e * w * 0.55, -7.5, -0.95], 0.26, 0.32, M.dark);
    }
    for (let i = 0; i < 5; i++) box(w * 0.7, 0.1, 0.14, 0, -4.2 - i * 0.42, 0.62, M.black);
    box(w * 1.3, 0.7, 1.4, 0, -7.5, 0, M.dark);
  };
  const pad = (points, w) => {
    // Foot: sole, sloped armour, ribs, jacks.
    shell(points, -0.28, -0.7, M.black, { cell: 4, round: 0.06 });
    const cx = points.reduce((t, p) => t + p[0], 0) / points.length;
    const ring = (k, y) => points.map(([px, pz]) => [cx + (px - cx) * k, y, pz * k]);
    skin([ring(0.93, -0.3), ring(0.9, 0.0), ring(0.5, 0.62)], M.dark, { crease: 20 });
    for (const [px, pz] of points) bar([cx + (px - cx) * 0.88, 0.06, pz * 0.88], [cx + (px - cx) * 0.42, 0.72, pz * 0.42], 0.2, 0.22, M.steel);
    box(w * 0.7, 0.5, 1.3, cx, 0.55, 0, M.grey);
  };
  for (const s of [1, -1]) {
    const R = s > 0 ? 'R' : 'L';
    const half8 = [[-1.12, -2.3], [0.5, -2.3], [1.5, -1.2], [1.5, 1.2], [0.5, 2.3], [-1.12, 2.3]].map(([x, z]) => [x * s, z]);
    leg(`${R}F`, 1.14 * s, 17, strut(0.82), () => pad(half8, 1.4));
    leg(`${R}B`, 10.2 * s, -20.3, strut(1.4), () => pad([[-0.9, -2.1], [0.9, -2.1], [2.1, -0.9], [2.1, 0.9], [0.9, 2.1], [-0.9, 2.1], [-2.1, 0.9], [-2.1, -0.9]], 2.2));
    // Doors: they hang down on both sides of their wells.
    const door = (name, x, y, z, tilt, w, l, dir) => {
      const g = node(`GearDoor_${name}`, x, y, z);
      g.rotation.set(tilt[0], 0, tilt[1], 'ZXY');
      into(g, () => {
        shell(octagon(w, l, 0.01).map(([px, pz]) => [px + (dir * w) / 2, pz]).map(([px, pz]) => (Math.abs(px) > w * 0.9 && Math.abs(pz) > l * 0.4 ? [px, pz] : [px, pz])), 0.12, -0.12, M.grey, { cell: 4, round: 0.06 });
        box(w * 0.62, 0.1, l * 0.7, (dir * w) / 2, -0.14, 0, M.dark); box(0.07, 0.06, l * 0.86, dir * (w - 0.25), -0.15, 0, M.red);
        for (const e of [-0.36, 0.36]) box(w * 0.7, 0.16, 0.24, (dir * w) / 2, 0.18, e * l, M.steel);
      });
    };
    const slope = Math.atan2(bellyY(12) - bellyY(22), 10);
    door(`${R}F`, 2.05 * s, bellyY(17) - 0.2, 17, [slope, 0], 2.0, 8.6, -s);
    // Under the wing the two leaves meet over the leg.
    const lean = 0.285 * s, y = -4.9 + (10.2 - 8) * 0.29 - 0.16;
    door(`${R}B1`, (10.2 + 2.0) * s, y + 2.0 * 0.29, -20.3, [0, lean], 2.05, 5.6, -s);
    door(`${R}B2`, (10.2 - 2.0) * s, y - 2.0 * 0.29, -20.3, [0, lean], 2.05, 5.6, s);
    into(root, () => {
      box(1.98, 0.1, 8.4, 1.02 * s, bellyY(17) - 0.03, 17, M.black, { turn: [slope, 0, 0] });
      box(4.0, 0.1, 5.4, 10.2 * s, y + 0.13, -20.3, M.black, { turn: [0, 0, lean] });
      for (const e of [-1, 1]) box(4.6, 0.3, 0.3, 10.2 * s, y + 0.1, -20.3 + e * 3.0, M.light, { turn: [0, 0, lean] });
      for (const e of [-1, 1]) box(2.3, 0.3, 0.4, 1.15 * s, bellyY(17 + e * 4.6) - 0.08, 17 + e * 4.6, M.light);
      box(0.3, 0.3, 9.4, 2.35 * s, bellyY(17) - 0.08, 17, M.light, { turn: [slope, 0, 0] });
    });
  }

  // MARK: Belly ramp, and the bay above it.
  const ramp = kit.group('Ramp', 0, -6.42, BAY.back + 0.15);
  into(ramp, () => {
    const l = BAY.front - BAY.back - 0.3, w = BAY.half * 2 - 0.16;
    shell([[w / 2, 0], [w / 2, l], [-w / 2, l], [-w / 2, 0]], 0.2, -0.22, M.dark, { cell: 4, round: 0.08 });
    // Outside: raised X pattern, stripes, red latches.
    const under = (points, y, material) => shell(points, -0.2, y, material, { cell: 6, round: 0.05 });
    under([[1.9, 4.2], [4.2, 2.2], [4.2, 9.8], [1.9, 7.8]], -0.36, M.grey); under([[-1.9, 4.2], [-4.2, 2.2], [-4.2, 9.8], [-1.9, 7.8]], -0.36, M.grey);
    under([[1.4, 1.0], [0.8, 3.0], [-0.8, 3.0], [-1.4, 1.0]], -0.34, M.grey); under([[1.4, l - 1.0], [0.8, l - 3.0], [-0.8, l - 3.0], [-1.4, l - 1.0]], -0.34, M.grey);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) box(0.4, 0.04, 0.22, s * 5.0, -0.23, 4.4 + i * 0.52, M.white, { turn: [0, 0.6, 0] });
      for (let i = 0; i < 12; i++) box(0.55, 0.05, 0.16, s * 1.35, -0.24, 3.4 + i * 0.5, M.black);
      for (const z of [0.5, l - 0.5]) box(0.12, 0.05, 1.5, s * 0.6, -0.24, z, M.red, { turn: [0, Math.PI / 2, 0] });
      box(0.16, 0.05, l - 1, s * 5.7, -0.23, l / 2, M.light);
      // Inside: grip strips, deck lights, side marks.
      box(0.7, 0.05, l - 2.4, s * 2.7, 0.22, l / 2, M.black); box(0.12, 0.05, l - 1.6, s * 5.1, 0.22, l / 2, M.white);
      for (const z of [1.2, 4.6, 8, l - 1.2]) box(0.3, 0.1, 0.3, s * 5.5, 0.22, z, M.amber);
    }
    for (let i = 0; i < 18; i++) box(4.2, 0.05, 0.12, 0, 0.22, 0.9 + i * 0.62, i % 6 === 2 ? M.white : M.grey);
    box(w, 0.24, 0.3, 0, 0, l + 0.02, M.light);
  });
  // Rim around the opening, clamps.
  for (const z of [BAY.front + 0.12, BAY.back - 0.12]) { box(12.4, 0.3, 0.4, 0, bellyY(z) - 0.06, z, M.light); for (let i = 0; i < 12; i++) box(0.5, 0.05, 0.16, -5.5 + i, bellyY(z) - 0.23, z, i % 2 ? M.black : M.white); }
  sym(() => {
    box(0.34, 0.3, 12.6, 6.15, -6.42, 0.3, M.light);
    for (const z of [3.4, -2.6]) { box(1.4, 0.4, 0.9, 6.5, -6.55, z, M.dark); box(0.5, 0.3, 0.5, 6.1, -6.7, z, M.heat); }
    // Bay walls: panels between ribs, a gallery with its rail, floor lights, docking door.
    box(0.16, 5.6, 12.6, 6.72, -1.85, 0.3, M.dark);
    for (const z of [5.9, 2.9, -2.3, -5.3]) { bar([6.5, -4.7, z], [6.5, 0.4, z], 0.5, 0.36, M.grey); bar([6.5, 0.4, z], [4.6, 3.0, z], 0.5, 0.36, M.grey); box(0.3, 0.16, 0.5, 6.2, -4.7, z, M.lamp); }
    box(1.7, 0.2, 12.4, 5.9, -0.9, 0.3, M.grey); for (const y of [-0.4, 0.05]) rod([5.1, y, 6.4], [5.1, y, -5.8], 0.05, M.steel, 5);
    for (const z of [6, 3, 0.3, -2.4, -5.4]) box(0.1, 1.0, 0.12, 5.1, -0.4, z, M.light);
    box(0.2, 2.9, 3.4, 6.6, -3.2, 0.3, M.grey); box(0.16, 2.2, 2.3, 6.48, -3.3, 0.3, M.light); box(0.1, 0.12, 2.6, 6.46, -2.0, 0.3, M.lamp);
    for (const z of [4.4, -3.8]) { box(0.12, 1.8, 1.9, 6.6, -3.0, z, M.light); box(0.06, 0.9, 1.3, 6.52, -2.9, z, M.black); }
    box(0.2, 0.1, 10, 4.3, 2.96, 0.3, M.lamp);
    for (const y of [1.2, 2.1]) rod([6.0 - (y - 1) * 0.8, y, 6.2], [6.0 - (y - 1) * 0.8, y, -5.6], 0.12, M.steel);
  });
  box(10.2, 0.2, 12.4, 0, 3.12, 0.3, M.dark);
  for (const z of [4.4, 0.3, -3.8]) { box(9.6, 0.4, 0.5, 0, 2.9, z, M.grey); }
  for (const x of [-2, 2]) box(0.4, 0.36, 12, x, 2.88, 0.3, M.grey);
  for (const [z, d] of [[BAY.front - 0.12, -1], [BAY.back + 0.12, 1]]) {
    // End walls: an eight-sided door below, another on the gallery.
    box(13.2, 8.6, 0.2, 0, -1.6, z, M.dark);
    on(0, -3.9, z + d * 0.1, [d * Math.PI / 2, 0, 0], () => { well(3.6, 3.2, 0.36, M.grey, M.light, 0.4); box(0.2, 0.1, 0.7, 0.4, 0.12, 0, M.black); });
    on(0, 0.9, z + d * 0.1, [d * Math.PI / 2, 0, 0], () => well(2.8, 2.8, 0.3, M.grey, M.light, 0.3));
    box(10, 0.18, 1.3, 0, -0.9, z + d * 0.7, M.grey); for (const y of [-0.4, 0.05]) rod([-5.1, y, z + d * 1.35], [5.1, y, z + d * 1.35], 0.05, M.steel, 5);
    for (const x of [-4.2, 4.2]) { box(2.2, 2.6, 0.2, x, -3.6, z + d * 0.14, M.grey); box(1.5, 0.12, 0.12, x, -2.1, z + d * 0.26, M.lamp); box(0.7, 0.44, 0.06, x, -3.0, z + d * 0.28, M.screen); }
  }

  const boxMap = (p, n) => {
    const [x, y, z] = n.map(Math.abs);
    return (y > x && y > z ? [p[2], p[0]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / TILE);
  };
  const share = {};
  bake(THREE, root, {
    moving: nodes,
    share,
    keep: (x, y, z) => Math.abs(x) < 6.85 && z < 6.7 && z > -6.2 && y < 3.25 && y > -6.3, // the bay, shut away until the ramp opens
    noShadow: ['Glass', 'Lamp', 'LampAmber', 'Screen', 'NavRed', 'EngineGlow'],
    maxEdge: 4,
    directions: 128,
    resolution: 1300,
    uv: (material, p, n) => {
      const l = Math.hypot(...n) || 1, unit = n.map((v) => v / l);
      return sheetUV[material.name]?.(p, unit) ?? boxMap(p, unit);
    },
  });

  // Texture coordinates on 16 bits: a third of the file otherwise.
  const SPAN = 8;
  panels.repeat.set(SPAN, SPAN);
  const seen = new Set();
  root.traverse((o) => {
    const uv = o.isMesh && o.geometry.attributes.uv;
    if (!uv || seen.has(o.geometry)) return;
    seen.add(o.geometry);
    const tiled = o.material.map === panels;
    o.geometry.setAttribute('uv', new THREE.BufferAttribute(Int16Array.from(uv.array, (v) => Math.round((tiled ? v / SPAN : v) * 32767)), 2, true));
  });
  return root;
}
