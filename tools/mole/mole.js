// Original Argo MOLE, modelled by hand from public reference views (above, below, front, port, rear,
// isometric and landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and
// textures are drawn here, and no brand mark is reproduced.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). Measured on the views with the
// length set to the official 45 m: about 44.6 × 27 × 14.1 m in flight.
// Named nodes for the app:
// - "Ramp": the lifting arms of the octagonal belly elevator behind the ore pods, hinged at their aft
//   end (turning +X lowers them); "RampPlatform", at their front end, turns the other way by the same
//   angle, so the platform stays level all the way down.
// - "Gear_*": landing legs, folded = as stored; turning +90° about X deploys them. The rear legs are
//   carried by the lower nacelles.
// - "Nacelle*" (the four main engines, in an X in flight) turn 60° about Z to lie flat for landing, and
//   "EnginePod*" (the four side engines) turn −90° about X to stand upright.
// - "MiningArm*" / "MiningHead*": the three mining lasers (belly, port, starboard).
// Materials named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, curve, rounded, clamp } from '../asgard/detail.js';

const RAD = Math.PI / 180;
const ORANGE = '#cb520e', ORANGE_DARK = '#8f3609', GREY = '#4f4e4c', GREY_DARK = '#2f2e2d', PALE = '#d9d8d4', YELLOW = '#e0a51c';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// MARK: - Painted sheet. One canvas, one zone per kind of plate; a zone is measured in metres.

const SHEET = 2048;
/** Zones: [left, top] in pixels, pixels a metre, origin (u, v) in metres. u runs aft, v down or outward. */
const ZONES = {
  roof: { at: [0, 0], k: 53.5, u: 22, v: 0, w: 38.2, h: 7.6 }, // u = z, v = |x|
  armor: { at: [0, 420], k: 98, u: 5.6, v: 2.65, w: 13.9, h: 6.8 }, // u = z, v = y
  podOrange: { at: [1400, 420], k: 78, u: 15.6, v: 1.1, w: 8.1, h: 5.7 },
  podDark: { at: [1400, 880], k: 74, u: 0, v: 3.55, w: 8.6, h: 6.5 }, // u from the aft end
  cowlOut: { at: [0, 1100], k: 60, u: -9.2, v: 2.6, w: 12.6, h: 5.2 }, // the flat side turned down when landed
  cowlIn: { at: [0, 1420], k: 60, u: -9.2, v: 2.6, w: 12.6, h: 5.2 }, // the side with the service panels
  cowlEnd: { at: [0, 1740], k: 60, u: -9.2, v: 1.6, w: 12.6, h: 3.2 },
  spine: { at: [770, 1400], k: 56, u: 3.6, v: 0, w: 22.6, h: 3 },
};
const place = (zone, u, v) => {
  const { at, k, u: u0, v: v0 } = ZONES[zone];
  return [at[0] + (u0 - u) * k, at[1] + (zone === 'roof' || zone === 'spine' ? v - v0 : v0 - v) * k];
};
const sheetUV = (zone, u, v) => {
  const { at, k, w, h } = ZONES[zone];
  const [x, y] = place(zone, u, v);
  return [clamp(x, at[0] + 2, at[0] + w * k - 2) / SHEET, 1 - clamp(y, at[1] + 2, at[1] + h * k - 2) / SHEET];
};

function paintSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(23);
  g.fillStyle = ORANGE;
  g.fillRect(0, 0, SHEET, SHEET);
  const LINE = 'rgba(38,14,6,0.62)';

  /** Drawing tools of one zone, in metres. */
  const zone = (name, base) => {
    const { at, k, w, h } = ZONES[name];
    g.save();
    g.beginPath(); g.rect(at[0], at[1], w * k, h * k); g.clip();
    g.fillStyle = base; g.fillRect(at[0], at[1], w * k, h * k);
    const P = (u, v) => place(name, u, v);
    const dark = base !== ORANGE;
    const path = (points, close) => {
      g.beginPath();
      points.forEach((p, i) => (i ? g.lineTo(...P(...p)) : g.moveTo(...P(...p))));
      if (close) g.closePath();
    };
    const line = (points, width = 1.1, color = dark ? 'rgba(10,10,12,0.7)' : LINE, close = false) => {
      g.strokeStyle = color; g.lineWidth = width; path(points, close); g.stroke();
    };
    const fill = (points, color) => { g.fillStyle = color; path(points, true); g.fill(); };
    const rect = (u, v, l, d, color, stroke = 0) => {
      const p = [[u + l / 2, v - d / 2], [u + l / 2, v + d / 2], [u - l / 2, v + d / 2], [u - l / 2, v - d / 2]];
      if (stroke) line(p, stroke, color, true); else fill(p, color);
    };
    const dot = (u, v, r = 1.2, color = 'rgba(20,10,6,0.6)') => { const [x, y] = P(u, v); g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    /** Scuffs: bare primer showing through along the panels. */
    const wear = (n, color) => {
      for (let i = 0; i < n; i++) {
        const x = at[0] + rnd() * w * k, y = at[1] + rnd() * h * k, r = 3 + rnd() * 16;
        g.fillStyle = color;
        g.globalAlpha = 0.1 + rnd() * 0.16;
        g.beginPath();
        for (let q = 0; q < 9; q++) { const a = q * 0.7, m = r * (0.35 + rnd() * 0.9); g.lineTo(x + Math.cos(a) * m * 1.6, y + Math.sin(a) * m * 0.7); }
        g.fill();
      }
      g.globalAlpha = 1;
    };
    /** Broken tiling: panels of uneven length in rows, faint. */
    const tiles = (v0, v1, row, u0, u1, width = 0.8) => {
      const c = dark ? 'rgba(8,8,10,0.45)' : 'rgba(60,20,6,0.42)';
      for (let v = v0; v < v1 - 0.05; v += row) {
        line([[u0, v], [u1, v]], width, c);
        for (let u = u0 - rnd() * 1.4; u > u1; u -= 0.9 + rnd() * 2.1) { line([[u, v], [u, v + row]], width, c); if (rnd() < 0.4) { dot(u - 0.08, v + 0.08); dot(u - 0.08, v + row - 0.08); } }
      }
    };
    /** Slots drawn as dark strokes: n of them from (u, v), each `d` long, leaning by `lean`. */
    const slots = (u, v, n, step, d, lean = 0, width = 4, color = 'rgba(28,12,6,0.9)') => {
      g.lineCap = 'round';
      for (let i = 0; i < n; i++) line([[u - i * step, v], [u - i * step - lean, v + d]], width, color);
      g.lineCap = 'butt';
    };
    /** Horizontal louvres. */
    const louvres = (u, v, l, n, step, color = 'rgba(40,14,6,0.85)', width = 3) => { for (let i = 0; i < n; i++) line([[u, v - i * step], [u - l, v - i * step]], width, color); };
    const hazard = (u, v, l, d, a = YELLOW, b = '#17171a') => {
      const [x0, y0] = P(u, v), W = l * k, H = d * k;
      g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip(); g.fillStyle = b; if (b) g.fillRect(x0, y0, W, H);
      g.fillStyle = a;
      const st = Math.min(W, H) * 0.62;
      for (let q = -H; q < W + H; q += st) { g.beginPath(); g.moveTo(x0 + q, y0 + H); g.lineTo(x0 + q + st / 2, y0 + H); g.lineTo(x0 + q + st / 2 + H * 0.6, y0); g.lineTo(x0 + q + H * 0.6, y0); g.fill(); }
      g.restore();
    };
    /** White slashes along u or v, as on the edges of the plates. */
    const slashes = (u, v0, v1, d = 0.16, step = 0.17) => { for (let v = v0; v < v1; v += step) line([[u, v], [u - d, v + step * 0.55]], 3.2, PALE); };
    return { line, fill, rect, dot, wear, tiles, slots, louvres, hazard, slashes, P, end: () => g.restore() };
  };

  // Roof, half of it: u = z, v = distance from the centre line.
  {
    const z = zone('roof', ORANGE);
    z.wear(230, '#e88a63');
    z.wear(40, '#5a2208');
    z.tiles(0.2, 7.3, 0.62, 16.4, -15.6);
    z.line([[17.3, 2.55], [9.3, 4.42], [4.3, 4.42], [3.2, 3.3]], 3, 'rgba(30,10,4,0.7)'); // shade round the upper layer
    z.line([[21.2, 0], [17.4, 0]], 2.5); z.line([[20.7, 1.3], [17.4, 1.3]]); z.line([[21.3, 1.7], [17.9, 1.7]], 1);
    for (const u of [20.9, 19.4, 18.0]) z.line([[u, 0], [u, 2.6]], 1.2);
    // White lights and the dark edge of the brow.
    z.fill([[21.1, 2.28], [16.75, 3.32], [16.75, 3.52], [21.1, 2.48]], '#b9bab8');
    z.line([[21.1, 2.38], [16.75, 3.42]], 1.2, '#55565a');
    z.fill([[21.4, 2.6], [16.95, 3.7], [16.45, 4.2], [15.6, 4.6], [15.6, 5.1], [16.3, 5.0], [16.9, 4.3], [21.4, 2.95]], GREY);
    for (let i = 0; i < 22; i++) z.line([[20.9 - i * 0.19, 2.56 + i * 0.045], [20.8 - i * 0.19, 2.7 + i * 0.045]], 2, ORANGE);
    // Vents and access plates.
    z.slots(11.05, 2.78, 8, 0.145, 0.36, 0, 4.2);
    z.louvres(14.4, 2.62, 0.95, 4, -0.07); z.louvres(18.95, 0.9, 0.42, 6, -0.07); z.louvres(19.6, 0.55, 0.4, 5, -0.07);
    z.slots(5.7, 3.4, 5, 0.26, 0.42, 0.28, 4.5, ORANGE_DARK);
    for (const u of [5.35, 4.88]) { z.rect(u, 2.55, 0.4, 0.4, ORANGE_DARK); z.louvres(u + 0.17, 2.4, 0.34, 5, -0.075, 'rgba(30,10,4,0.9)', 2); }
    for (const [u, v, l] of [[14.4, 1.25, 0.6], [13.3, 1.42, 0.6], [10.3, 1.9, 0.5], [9.0, 1.9, 0.45], [11.7, 1.88, 0.22], [11.4, 1.9, 0.22]]) { z.rect(u, v, l, 0.11, 'rgba(24,10,6,0.85)'); }
    z.line([[15.9, 3.25], [13.7, 3.62]], 6, ORANGE_DARK); z.line([[12.1, 4.15], [10.0, 4.55]], 6, ORANGE_DARK);
    for (const [u, v] of [[14.1, 2.5], [9.95, 3.62], [9.35, 4.7]]) {
      const [x, y] = z.P(u, v);
      for (const [r, c] of [[11, ORANGE_DARK], [8.5, ORANGE], [5.5, '#2a1007'], [3, ORANGE_DARK]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    }
    z.fill([[13.55, 4.02], [13.55, 4.42], [13.15, 4.22]], PALE); z.fill([[13.48, 4.12], [13.48, 4.32], [13.27, 4.22]], ORANGE_DARK);
    z.line([[7.6, 5.02], [4.6, 6.4], [2.2, 5.9], [-1, 4.7]], 1.4); z.line([[12, 4.9], [8, 5.9], [4.9, 7.0]], 1.4);
    z.fill([[-7.1, 4.62], [-7.1, 5.02], [-7.18, 5.02], [-7.18, 4.62]], GREY_DARK); z.fill([[-7.5, 4.62], [-7.5, 5.02], [-7.85, 5.02], [-7.6, 4.62]], GREY_DARK);
    z.fill([[-15.0, 2.6], [-15.0, 3.6], [-14.75, 4.3], [-15.9, 4.3], [-15.9, 2.6]], GREY);
    z.end();
  }

  // The big shields of the side turrets (both flanks: no text here).
  {
    const z = zone('armor', ORANGE);
    z.wear(130, '#e88a63'); z.wear(30, '#5a2208');
    const E = 'rgba(48,16,6,0.6)';
    for (const [u0, u1] of [[4.92, -5.42], [-6.25, -8.0]]) for (const v of [1.0, 0.82, 0.0, -0.98, -2.38, -3.95]) z.line([[u0, v], [u1, v]], v === 1 || v === -2.38 ? 1.6 : 1, E);
    for (const [u, a, b] of [[2.7, 0, 1.4], [0.8, -1.0, 0.8], [2.4, -2.4, -1.0], [-1.6, 0, 1.0], [-4.8, -2.3, 0.7], [-0.4, -4, -2.4], [1.7, -4, -2.4], [-2.4, -4, -2.4], [1.45, 1, 2.5], [-1.9, 1, 2.5], [-3.9, -2.3, -1]]) z.line([[u, a], [u, b]], 1, E);
    z.line([[4.5, 1.1], [4.5, 1.75], [1.55, 2.3], [1.45, 1.15]], 1, E);
    // Louvres pressed in the plate.
    const L = 'rgba(58,18,6,0.95)';
    z.louvres(4.72, 0.18, 1.95, 6, 0.145, L, 6); z.louvres(-1.5, 0.18, 3.75, 6, 0.145, L, 6); z.louvres(1.98, -1.1, 1.05, 5, 0.14, L, 5.5);
    z.louvres(0.72, -0.78, 5.6, 2, 0.2, L, 6);
    for (const [u, l] of [[4.7, 1.2], [3.4, 1.2], [2.1, 1.2]]) z.line([[u, -0.9], [u - l, -0.9]], 13, ORANGE_DARK);
    for (const [u, l] of [[4.8, 3.9], [0.8, 2.5], [-1.8, 0.6]]) z.line([[u, 0.6], [u - l, 0.6]], 6, ORANGE_DARK);
    for (const u of [2.15, 1.5]) { z.rect(u, 0.42, 0.44, 0.15, ORANGE_DARK); z.rect(u, 0.42, 0.18, 0.08, '#26262a'); }
    for (const u of [2.55, 1.2]) { z.rect(u, -1.97, 0.22, 0.22, ORANGE_DARK); z.rect(u, -1.97, 0.1, 0.1, '#2a1007'); }
    z.louvres(-6.72, 0.1, 0.95, 15, 0.078, L, 4.2); z.line([[-6.6, 0.1], [-6.6, -1.85]], 4, ORANGE_DARK);
    // Warnings.
    z.hazard(4.92, -1.36, 0.25, 0.44);
    z.rect(4.22, -1.64, 0.74, 0.38, '#b5562f'); z.rect(4.22, -1.64, 0.74, 0.38, '#e3b9a4', 1.5); z.line([[4.45, -1.58], [4.0, -1.58]], 5, '#e8d5c8'); z.line([[4.36, -1.72], [4.1, -1.72]], 3, '#e8d5c8');
    for (const [u, v] of [[-5.3, 0.36], [-5.3, -1.86], [3.72, -1.7]]) { z.rect(u, v, 0.2, 0.2, PALE); z.line([[u + 0.1, v + 0.1], [u - 0.1, v - 0.1]], 5, ORANGE_DARK); }
    z.fill([[-0.72, 1.9], [-1.36, 1.9], [-1.04, 1.42]], '#211b19'); z.fill([[-0.86, 1.82], [-1.22, 1.82], [-1.04, 1.55]], '#ece7e2');
    for (const v of [1.86, 1.5]) for (const [r, c] of [[12, ORANGE_DARK], [9, ORANGE], [6, '#30120a'], [3, '#8f7a6c']]) { const [x, y] = z.P(-1.86, v); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 1.35, r, 0, 0, 7); g.fill(); }
    for (const u of [4.68, -2.1, -4.65, -6.67]) { z.rect(u, 1.15, 0.24, 0.3, ORANGE_DARK, 4); z.rect(u, 1.15, 0.2, 0.06, ORANGE_DARK); }
    for (const [u, v] of [[-7.24, 0.86], [-7.24, -2.32]]) z.rect(u, v, 0.11, 0.05, '#c01818');
    for (const u of [4.85, -5.3, -6.32, -7.95]) for (const v of [0.94, -0.06, -0.9, -2.3]) z.dot(u, v, 1.8);
    // Diagonal vents near the inner edges.
    z.slots(-0.1, 2.32, 5, 0.2, 0.2, 0.18, 6); z.slots(-4.0, 2.32, 5, 0.2, 0.2, 0.18, 6); z.slots(3.3, -3.92, 5, 0.2, 0.2, -0.18, 6); z.slots(-1.7, -3.92, 5, 0.2, 0.2, -0.18, 6);
    // Dark front edge with its slashes, dark aft edge.
    z.fill([[5.6, 2.7], [5.6, -4.2], [4.98, -4.2], [4.98, 1.86], [1.5, 2.56], [1.5, 2.7]], GREY);
    z.fill([[-7.72, 2.7], [-8.1, 1.95], [-8.02, -4.2], [-8.4, -4.2], [-8.4, 2.7]], GREY);
    z.slashes(5.4, -0.55, 0.75, 0.14); z.slashes(5.4, -2.2, -0.85, 0.14); z.slashes(-8.12, -0.55, 0.75, 0.12); z.slashes(-8.12, -2.05, -0.75, 0.12);
    for (const v of [0.9, -2.35]) z.rect(5.42, v, 0.07, 0.12, '#c01818');
    for (const v of [0.42, 0.2]) z.rect(5.12, v, 0.16, 0.16, '#1c1c1f', 2);
    z.end();
  }

  // Side engines, orange at the front and grey at the rear: same plates, `m` = metres from the hood end.
  for (const [name, base, U, c] of [['podOrange', ORANGE, (m) => 15.6 - m, -1.62], ['podDark', '#454443', (m) => -m, 0.3]]) {
    const z = zone(name, base);
    const dark = name === 'podDark', q = dark ? 1.08 : 1, D = dark ? '#26272a' : ORANGE_DARK, E = dark ? 'rgba(8,8,10,0.75)' : 'rgba(48,16,6,0.7)';
    z.wear(70, dark ? '#77777a' : '#e88a63'); z.wear(20, dark ? '#1a1a1c' : '#5a2208');
    const R = (m, y) => [U(m * q), c + y * q];
    const ln = (a, b, w = 1.2, col = E) => z.line([R(...a), R(...b)], w, col);
    for (const y of [1.72, -1.72]) { ln([0, y], [2.45, y], 2); ln([2.7, y], [7.6, y], 2); }
    for (const m of [0.3, 1.9, 6.95]) ln([m, -2.6], [m, 2.6], m > 6 ? 4 : 1.2);
    for (const m of [0.55, 2.2]) { ln([m, -1.2], [m, 1.2], 7, D); }
    for (const y of [0.72, -0.72]) { ln([2.9, y * 1.9], [6.8, y * 1.9], 1); ln([3.2, y * 1.12], [6.4, y * 1.12], 2); ln([4.4, y * 1.35], [5.2, y * 1.35], 7, D); for (let i = 0; i < 4; i++) z.rect(...R(5.55 + i * 0.1, y * 1.12), 0.06, 0.05, '#17171a'); }
    for (const [m, y] of [[3.1, 1.4], [6.5, 1.4], [3.1, -1.4], [6.5, -1.4]]) z.rect(...R(m, y), 0.14, 0.22, D);
    for (const m of [3.1, 6.45]) for (const y of [2.05, -2.05]) { z.rect(...R(m, y), 0.24, 0.26, D, 3); z.rect(...R(m, y), 0.2, 0.05, D); }
    ln([7.15, 0.75], [7.15, 1.5], 7, D); ln([7.15, -0.75], [7.15, -1.5], 7, D);
    z.rect(...R(1.15, -1.02), 0.62, 0.26, D, 2.5); for (let i = 0; i < 3; i++) ln([0.95, -0.94 - i * 0.08], [1.35, -0.94 - i * 0.08], 2.5, '#1a1a1c');
    for (let y = -1.1; y < 1.1; y += 0.15) ln([0.34, y], [0.46, y + 0.09], 3, PALE);
    const box = (m, y, l, d) => { const [u, v] = R(m, y); z.hazard(u + l / 2, v + d / 2, l, d); };
    box(1.0, -1.35, 0.18, 0.18);
    if (dark) { for (const y of [1.2, -1.2]) box(7.15, y, 0.24, 0.56); for (const m of [2.95, 6.8]) for (const y of [2.25, -2.25]) box(m, y, 0.2, 0.15); }
    for (const m of [0.4, 1.8, 2.85, 6.8, 7.5]) for (const y of [1.6, -1.6, 2.4, -2.4]) z.dot(...R(m, y), 1.4);
    z.end();
  }

  // Main nacelles: three faces, dark ahead, orange behind.
  const cowl = (name) => { const z = zone(name, ORANGE); z.wear(60, '#e88a63'); z.wear(40, '#4a1c08'); return z; };
  const fore = (z, end) => {
    z.fill([[-9, 3], [end, 3], [end, -3], [-9, -3]], '#3d3c3b');
    for (const u of [-12.0, -13.1]) z.line([[u, 3], [u, -3]], 1.4);
  };
  {
    const z = cowl('cowlOut'); // seen from the sides in flight
    fore(z, -13.4);
    z.slashes(-10.6, -0.9, 0.9, 0.2, 0.18);
    z.line([[-11.3, 1.6], [-11.3, -1.6]], 5, '#222326');
    for (const u of [-14.9, -17.6, -18.9]) z.line([[u, 2.5], [u, -2.5]], 1.6);
    for (const v of [1.35, 0.7, -0.6, -1.6]) z.line([[-14.9, v], [-20.6, v]], 1.2);
    z.line([[-15.1, 1.02], [-17.4, 1.02]], 11, '#5a1e06');
    for (let i = 0; i < 26; i++) { z.rect(-15.2 - i * 0.085, 1.08, 0.045, 0.1, '#1c1210'); z.rect(-15.2 - i * 0.085, 0.95, 0.045, 0.1, '#1c1210'); }
    z.fill([[-18.95, 2.5], [-19.5, 2.5], [-19.5, 0.9], [-18.95, 0.9]], GREY_DARK); z.slots(-19.03, 1.9, 6, 0.08, 0.5, 0, 3);
    z.fill([[-15.0, 0.1], [-15.3, 0.1], [-15.15, -0.14]], PALE);
    for (const v of [0.3, -0.35]) for (const u of [-14.9, -15.42]) z.rect(u, v, 0.08, 0.08, '#1c1210');
    z.slots(-13.7, 0.5, 4, 0.16, 0.2, 0.15, 3, ORANGE_DARK);
    z.slashes(-20.9, -1.6, 1.4, 0.22, 0.2); z.line([[-20.6, 2.6], [-20.6, -2.6]], 2);
    for (const [u, v] of [[-19.9, -0.8], [-19.9, 0.2], [-16.8, -1.1]]) z.rect(u, v, 0.5, 0.12, ORANGE_DARK);
    z.end();
  }
  {
    const z = cowl('cowlIn'); // seen from above in flight, and on top when landed
    fore(z, -13.5);
    for (let i = 0; i < 7; i++) z.line([[-10.4, 1.4 - i * 0.42], [-11.3, 1.4 - i * 0.42]], 2.4, '#97989a');
    z.line([[-14.1, 1.6], [-14.1, -1.9]], 4, '#1c1c1f');
    for (const u of [-14.4, -17.7, -19.1, -19.75]) z.line([[u, 2], [u, -2.2]], 1.8);
    z.rect(-16.0, -0.35, 2.9, 1.9, 'rgba(110,38,8,0.55)'); z.rect(-16.0, -0.35, 2.9, 1.9, '#3a1408', 1.5);
    for (const u of [-15.3, -16.75]) z.rect(u, 0.55, 1.2, 0.32, ORANGE_DARK);
    for (const u of [-14.95, -17.0]) { const [x, y] = z.P(u, 0.0); g.fillStyle = YELLOW; for (let q = 0; q < 3; q++) { const a = q * 2.094 - 0.5; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 9, a, a + 1.05); g.fill(); } g.fillStyle = '#1a1a1c'; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
    z.rect(-19.42, 0.45, 0.62, 0.5, '#151517'); z.rect(-19.42, 0.42, 0.34, 0.26, YELLOW); z.rect(-19.4, 0.42, 0.2, 0.06, '#151517');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) z.rect(-20.75 - i * 0.22, 0.9 - j * 0.42, 0.13, 0.28, '#1c1210');
    z.slashes(-21.4, -1.7, 1.3, 0.24, 0.2);
    z.end();
  }
  {
    const z = cowl('cowlEnd');
    fore(z, -13.9);
    z.rect(-11.1, 0.35, 1.5, 0.5, '#1f2023', 2.2); for (const u of [-13.2, -13.7]) for (const v of [0.3, 0]) z.rect(u, v, 0.08, 0.08, '#141416');
    for (const v of [0.85, -0.85]) z.line([[-14.2, v], [-20.6, v]], 1.6);
    for (let j = 0; j < 3; j++) { z.rect(-16.1, 0.52 - j * 0.52, 1.75, 0.42, '#7c2a08'); for (let i = 0; i < 22; i++) z.line([[-15.28 - i * 0.078, 0.7 - j * 0.52], [-15.28 - i * 0.078, 0.34 - j * 0.52]], 1.8, '#3f1505'); }
    z.line([[-17.4, 0.75], [-17.4, -0.75], [-20.1, -0.75]], 1.6); z.line([[-17.6, 0.66], [-20.1, 0.66]], 5, ORANGE_DARK);
    const [x, y] = z.P(-17.7, 0); for (const [r, c] of [[8, ORANGE_DARK], [5, ORANGE], [3, '#2a1007']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    z.slashes(-20.2, -0.55, 0.6, 0.18, 0.15); z.rect(-20.45, 0, 0.12, 0.55, PALE);
    z.slots(-20.85, 0.0, 4, 0.1, 0.45, 0, 3.4);
    z.end();
  }

  // Dorsal spine, half: grey plates.
  {
    const z = zone('spine', GREY);
    z.wear(90, '#77787b'); z.wear(60, '#26272a');
    z.tiles(0.15, 2.8, 0.55, 3.4, -18.8, 0.9);
    for (const u of [2.3, -2.0, -7.7, -10.9, -11.9, -13.6, -16.4]) z.line([[u, 0], [u, 2.8]], 2);
    z.fill([[2.4, 0.25], [2.4, 0.5], [-2.0, 0.5], [-2.0, 0.25]], '#2a2b2e');
    for (const u of [0.2]) { z.rect(u, 1.35, 1.7, 1.0, '#5d5e61', 2); for (const v of [1.1, 1.62]) { z.rect(u, v, 1.35, 0.32, '#1e1f22'); z.louvres(u + 0.65, v - 0.1, 1.3, 4, -0.07, '#47484b', 1.5); } }
    for (let i = 0; i < 26; i++) z.rect(1.4 - i * 0.1, 2.35, 0.055, 0.12, i % 2 ? '#9b9c9e' : '#17171a');
    for (let i = 0; i < 9; i++) { z.line([[-2.35 - i * 0.075, 1.52], [-2.42 - i * 0.075, 1.62]], 2.4, PALE); z.line([[-6.7 - i * 0.075, 1.52], [-6.77 - i * 0.075, 1.62]], 2.4, PALE); }
    for (const u of [-12.25, -13.25]) for (let v = 0.1; v < 1.3; v += 0.13) z.line([[u, v], [u - 0.1, v + 0.08]], 2.4, PALE);
    z.rect(-12.75, 1.25, 0.7, 0.1, '#1b1b1e'); z.hazard(-2.5, 0.72, 0.18, 0.12);
    for (const u of [-9.5, -14.8]) z.rect(u, 0.75, 1.5, 0.9, '#2c2d30', 1.6);
    z.hazard(-7.75, 2.35, 0.2, 0.2); z.hazard(-17.0, 2.35, 0.2, 0.2);
    z.end();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Lettering and small signs with a clear background, laid on after the bake so both flanks read right. */
const SIGNS = { number: [0, 0, 300, 146], call: [0, 160, 230, 92], danger: [240, 160, 210, 40], small: [310, 0, 150, 60], tri: [470, 0, 40, 40], lift: [310, 70, 160, 40] };
function paintSigns(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = '#48494c'; g.beginPath(); g.roundRect(1, 1, 298, 144, 8); g.fill();
  g.strokeStyle = '#26272a'; g.lineWidth = 2; g.strokeRect(6, 6, 288, 134); g.beginPath(); g.moveTo(150, 6); g.lineTo(150, 140); g.moveTo(6, 72); g.lineTo(294, 72); g.stroke();
  // "08", drawn as chamfered strokes.
  g.strokeStyle = '#dedcd8'; g.lineWidth = 24; g.lineJoin = 'bevel';
  const cell = (x) => { g.beginPath(); for (const [i, [a, b]] of [[18, 0], [88, 0], [106, 18], [106, 94], [88, 112], [18, 112], [0, 94], [0, 18]].entries()) g[i ? 'lineTo' : 'moveTo'](x + a, 17 + b); g.closePath(); g.stroke(); };
  cell(33); cell(164);
  g.beginPath(); g.moveTo(52, 118); g.lineTo(122, 28); g.stroke();
  g.lineWidth = 20; g.beginPath(); g.moveTo(166, 73); g.lineTo(268, 73); g.stroke();
  g.fillStyle = '#e4e2de';
  g.font = '900 86px "Arial Black", Arial, sans-serif'; g.fillText('A1', 2, 248);
  g.font = '900 38px "Arial Black", Arial, sans-serif'; g.fillText('-A', 142, 248); g.beginPath(); g.roundRect(160, 184, 36, 20, 7); g.fill();
  g.fillStyle = YELLOW; g.font = '800 34px Arial, sans-serif'; g.fillText('DANGER', 242, 193); g.beginPath(); g.moveTo(420, 170); g.lineTo(444, 181); g.lineTo(420, 192); g.fill();
  g.fillStyle = '#26272a'; g.font = '800 44px Arial, sans-serif'; g.fillText('001', 330, 46);
  g.fillStyle = '#dedcd8'; g.font = '800 30px Arial, sans-serif'; g.fillText('E-01', 330, 102);
  g.beginPath(); g.moveTo(472, 4); g.lineTo(508, 4); g.lineTo(490, 36); g.fill();
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// MARK: - Model

export function buildMole(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1 / 5, 1 / 5);
  const sheet = paintSheet(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const painted = (name) => mat(name, 0xf4f4f4, { map: sheet, metalness: 0.12, roughness: 0.52, clearcoat: 0.2, clearcoatRoughness: 0.45 });
  const M = {
    roof: painted('Hull'), armor: painted('Armor'), podO: painted('PodOrange'), podD: painted('PodGrey'), cowl: painted('Cowl'), spine: painted('Spine'),
    orange: mat('Orange', 0xc64e0c, { map: panels, metalness: 0.12, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.45 }),
    grey: mat('Grey', 0x51504e, { map: panels, metalness: 0.45, roughness: 0.55 }),
    dark: mat('Dark', 0x31302f, { map: panels, metalness: 0.45, roughness: 0.55 }),
    black: mat('Black', 0x111214, { metalness: 0.4, roughness: 0.7 }),
    metal: mat('Metal', 0x72716e, { map: panels, metalness: 0.5, roughness: 0.55 }),
    plate: mat('Plate', 0x969490, { map: panels, metalness: 0.6, roughness: 0.48 }),
    steel: mat('Steel', 0x939495, { metalness: 0.85, roughness: 0.3 }),
    white: mat('White', 0xbfc0bf, { metalness: 0.3, roughness: 0.5 }),
    ore: mat('OrePod', 0x20232c, { map: panels, metalness: 0.35, roughness: 0.65 }),
    yellow: mat('Yellow', 0xd99c18, { metalness: 0.15, roughness: 0.55 }),
    lamp: mat('Lamp', 0xe8ecf0, { emissive: 0xdfe9f5, emissiveIntensity: 0.9, metalness: 0.1, roughness: 0.3 }),
    laser: mat('LaserLens', 0xffa040, { emissive: 0xff7a18, emissiveIntensity: 1.1 }),
    screen: mat('Screen', 0x0a1f22, { emissive: 0x2c8c86, emissiveIntensity: 0.8 }),
    seat: mat('Seat', 0x26282b, { metalness: 0.1, roughness: 0.8 }),
    glass: mat('Glass', 0x16222b, { metalness: 0.4, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }),
    glow: mat('EngineGlow', 0x3f7fe0, { emissive: 0x1f6cf0, emissiveIntensity: 1.1 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xeaf4ff, emissiveIntensity: 1.6 }),
  };

  const root = new THREE.Group();
  root.name = 'ArgoMOLE';
  const kit = detailKit(THREE, root);
  const { soup, shell, loft, prism, group } = kit;
  // Lighter versions of the shared shapes: small parts keep plain corners and fewer sides.
  const plain = (w, h, l) => Math.max(w, h, l) < 1.25 || Math.min(w, h, l) < 0.2;
  const box = (w, h, l, x, y, z, material, { parent = root, turn, ...options } = {}) => {
    if (!plain(w, h, l)) return kit.box(w, h, l, x, y, z, material, { parent, turn, ...options });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), material);
    m.userData.crease = 20; m.position.set(x, y, z);
    if (turn) m.rotation.set(...turn);
    parent.add(m);
    return m;
  };
  const bar = (a, b, w, h, material, { parent = root } = {}) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), z = to.clone().sub(from).normalize();
    const m = box(w, h, from.distanceTo(to), 0, 0, 0, material, { parent, bevel: 0.025 });
    const x = new THREE.Vector3().crossVectors(Math.abs(z.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), z).normalize();
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return m;
  };
  const slab = (points, x0, x1, material, options = {}) => kit.slab(points, x0, x1, material, { ...options, bevel: Math.abs(x1 - x0) < 0.2 ? 0.015 : options.bevel });
  const lathe = (points, x, y, z, material, axis, options = {}) => {
    // Bottom to top along the outside, whatever the order given, so the faces point out.
    const turn = points.reduce((sum, [a, b], i) => { const [c, d] = points[(i + 1) % points.length]; return sum + a * d - c * b; }, 0);
    const profile = turn < 0 ? [...points].reverse() : points;
    return kit.lathe(profile, x, y, z, material, axis, { ...options, segments: Math.min(options.segments ?? 24, Math.max(6, Math.round(10 + 12 * Math.max(...profile.map(([r]) => r))))) });
  };
  const cylinder = (r, length, x, y, z, material, axis = 'z', options = {}) => {
    const segments = Math.min(options.segments ?? 16, r < 0.07 ? 6 : r < 0.15 ? 9 : 24), b = Math.min(options.bevel ?? 0.03, r * 0.3, length * 0.3), h = length / 2;
    return kit.lathe(r < 0.13 ? [[0, -h], [r, -h], [r, h], [0, h]] : [[0, -h], [r - b, -h], [r, -h + b], [r, h - b], [r - b, h], [0, h]], x, y, z, material, axis, { ...options, segments });
  };
  /** Skin; rings open at both ends are closed on themselves (a hoop), so their faces always point out. */
  const skin = (rings, material, options = {}) => (options.caps && !options.caps[0] && !options.caps[1] && material !== M.glass
    ? kit.skin([...rings, rings[0]], material, options) : kit.skin(rings, material, { ...options, caps: material === M.glass ? options.caps : [true, true] }));

  // MARK: Helpers of this ship
  const mirrored = (sx, sy = 1, parent = root) => { const g = new THREE.Group(); g.scale.set(sx, sy, 1); parent.add(g); return g; };
  /** Builds the port side, then its mirror image. */
  const sides = { 1: group('SideR', 0, 0, 0), '-1': mirrored(-1, 1, group('SideL', 0, 0, 0)) };
  const both = (build) => { for (const s of [1, -1]) build(sides[s], s); };
  /** Symmetric plate from the outline of its port half, [z, x] from nose to tail. */
  const plate = (half, top, bottom, material, options = {}) => {
    const p = half.map(([z, x]) => [x, z]);
    return shell([...p, ...[...p].reverse().filter(([x]) => x > 0.01).map(([x, z]) => [-x, z])], top, bottom, material, options);
  };
  /** Bent tube through points, corners rounded by `bend`. */
  const tube = (points, r, material, { parent = root, segments = 8, bend = 0.3, steps = 3 } = {}) => {
    if (r < 0.06) { segments = Math.min(segments, 5); steps = Math.min(steps, 2); }
    const V = points.map((p) => new THREE.Vector3(...p)), path = [];
    V.forEach((p, i) => {
      if (!i || i === V.length - 1) { path.push(p); return; }
      const a = V[i - 1].clone().sub(p), b = V[i + 1].clone().sub(p), d = Math.min(bend, a.length() * 0.45, b.length() * 0.45);
      const A = p.clone().addScaledVector(a.normalize(), d), B = p.clone().addScaledVector(b.normalize(), d);
      for (let k = 0; k <= steps; k++) { const t = k / steps; path.push(A.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(B, t * t)); }
    });
    let n = null;
    const rings = path.map((p, i) => {
      const t = path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize();
      n ??= Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      n = n.clone().addScaledVector(t, -n.dot(t)).normalize();
      const m = new THREE.Vector3().crossVectors(t, n);
      return Array.from({ length: segments }, (_, k) => { const a = (k / segments) * Math.PI * 2; return p.clone().addScaledVector(n, Math.cos(a) * r).addScaledVector(m, Math.sin(a) * r).toArray(); });
    });
    return skin(rings, material, { parent, crease: 60 });
  };
  const capsule = (l, r, z, count = 6) => Array.from({ length: 2 * count }, (_, i) => {
    const end = i < count ? 1 : -1, a = -Math.PI / 2 + ((i % count) / (count - 1)) * Math.PI + (end < 0 ? Math.PI : 0);
    return [end * l + Math.cos(a) * r, Math.sin(a) * r, z];
  });
  /**
   * Capsule-shaped engine mouth: rim, throat and blades. Built along x, facing +z, in a group to be
   * turned; `long` × `wide` outside. Lit ones are exhausts.
   */
  const mouth = (long, wide, x, y, z, lit, parent, turn = [0, 0, 0], collar = true) => {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.set(...turn); g.translateZ(0.13); parent.add(g);
    const r = wide / 2, l = long / 2 - r, o = { parent: g, crease: 50, caps: [false, false] };
    if (collar) skin([capsule(l, r * 1.32, -0.25), capsule(l, r * 1.32, 0.0), capsule(l, r * 1.2, 0.05), capsule(l, r * 1.02, 0.05), capsule(l, r, 0.0)], M.dark, o);
    skin([capsule(l, r, -0.2), capsule(l, r, 0.15), capsule(l, r * 0.95, 0.19), capsule(l, r * 0.84, 0.19), capsule(l, r * 0.78, 0.14), capsule(l, r * 0.74, -0.12)], M.steel, o);
    skin([capsule(l, r * 0.76, -0.14), capsule(l, r * 0.76, -0.1)], M.black, { ...o, caps: [false, true] });
    if (lit) skin([capsule(l * 0.98, r * 0.52, -0.1), capsule(l * 0.98, r * 0.52, -0.04)], M.glow, { ...o, caps: [false, true] });
    const n = Math.max(5, Math.round(long / 0.17));
    for (let i = 0; i < n; i++) {
      const at = ((i + 0.5) / n - 0.5) * (2 * l + r * 1.1), cut = Math.abs(at) > l ? Math.sqrt(Math.max(0.1, 1 - ((Math.abs(at) - l) / (r * 0.76)) ** 2)) : 1;
      box(0.035, r * 1.46 * cut, 0.1, at, 0, 0.02, M.dark, { parent: g });
    }
    return g;
  };
  /** Pair of floodlights in a housing facing forward, `rows` high. */
  const flood = (w, h, x, y, z, rows, parent, columns = 1, depth = 0.7) => {
    box(w, h, depth, x, y, z - depth / 2, M.dark, { parent, bevel: 0.07 });
    box(w * 0.86, h * 0.9, 0.05, x, y, z + 0.01, M.grey, { parent });
    const r = Math.min((w * 0.86) / columns, (h * 0.9) / rows) * 0.42;
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      const at = [x + ((j + 0.5) / columns - 0.5) * w * 0.84, y + ((i + 0.5) / rows - 0.5) * h * 0.88];
      lathe([[r * 0.48, 0], [r * 0.62, 0.05], [r, 0.05], [r, 0]], ...at, z + 0.03, M.black, 'z', { parent, segments: 14 });
      lathe([[0, 0.03], [r * 0.5, 0.02], [r * 0.5, 0]], ...at, z + 0.03, M.lamp, 'z', { parent, segments: 12 });
    }
  };
  /** Louvred vent lying on a surface: dark tray, `n` blades across its length (along z), facing ±y or ±x. */
  const vent = (w, l, x, y, z, n, parent, axis = 'y', sign = 1, blade = M.grey) => {
    const g = new THREE.Group(); g.position.set(x, y, z); if (axis === 'x') g.rotation.z = -Math.PI / 2 * sign; else if (sign < 0) g.rotation.x = Math.PI; parent.add(g);
    box(w, 0.05, l, 0, 0, 0, M.black, { parent: g });
    for (let i = 0; i < n; i++) box(w * 0.94, 0.05, (l / n) * 0.45, 0, 0.035, ((i + 0.5) / n - 0.5) * l, blade, { parent: g, turn: [0.35, 0, 0] });
  };
  const ringOf = (points, z) => points.map(([x, y]) => [x, y, z]);
  /** Armour plate bent like a C and open toward the hull: profile [x, y] from top lip to bottom lip, thickness t. */
  const bent = (profile, z0, z1, t, material, parent, { cut, crease = 18 } = {}) => {
    const n = profile.length;
    const inner = profile.map(([x, y], i) => {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [x - (t * -(b[1] - a[1])) / l * 1, y - (t * (b[0] - a[0])) / l];
    });
    const loop = [...profile, ...inner.reverse()], b = Math.min(0.05, t / 3);
    const at = (z, e) => loop.map(([x, y], i) => {
      const outer = i < n, k = outer ? i : 2 * n - 1 - i;
      return [x, y, cut ? cut(z, k, e) : z + e * (outer ? b : 0)];
    });
    const strips = [at(z0, -1), at(z1, 1)];
    const tris = [];
    const L = loop.length;
    for (let j = 0; j < L; j++) { const k = (j + 1) % L; tris.push([strips[0][j], strips[0][k], strips[1][k]], [strips[0][j], strips[1][k], strips[1][j]]); }
    for (const [r, last] of [[strips[0], 0], [strips[1], 1]]) for (let j = 0; j + 1 < n; j++) {
      const q = [r[j], r[j + 1], r[L - 2 - j], r[L - 1 - j]];
      const f = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]];
      tris.push(...(last ? f : f.map((x) => [...x].reverse())));
    }
    const volume = tris.reduce((s, [a, c, d]) => s + a[0] * (c[1] * d[2] - c[2] * d[1]) - a[1] * (c[0] * d[2] - c[2] * d[0]) + a[2] * (c[0] * d[1] - c[1] * d[0]), 0);
    if (volume < 0) for (const f of tris) f.reverse();
    return soup(tris, material, undefined, parent, crease);
  };
  /** Rounded corners of an open profile. */
  const softened = (p, r = 0.22) => { const out = rounded(p.map(([x, y], i) => (i && i < p.length - 1 ? [x, y] : [x, y, 0])), r, 3); return out; };
  const octagon = (rx, rz, c, y, x = 0, z = 0) => [[-rx + c, rz], [rx - c, rz], [rx, rz - c], [rx, -rz + c], [rx - c, -rz], [-rx + c, -rz], [-rx, -rz + c], [-rx, rz - c]].map(([a, b]) => [x + a, y, z + b]);

  // MARK: Roof: the long orange shell, widest at mid-length
  const edgeTop = curve([[21.4, 2.98], [16.8, 2.92], [16.0, 2.72], [11, 2.5], [4, 2.36], [-1, 2.62], [-16, 2.72]]);
  const edgeLow = curve([[21.4, 2.32], [16.9, 2.26], [16.0, 1.95], [5.5, 1.7], [2.8, 1.72], [-1, 2.0], [-7.6, 2.1], [-8.5, 2.3], [-16, 2.3]]);
  const ridge = curve([[21.4, 1.4], [17.3, 1.7], [11.9, 3.5], [7.6, 4.86], [4.7, 5.32], [3.5, 5.4], [1.5, 4.5], [-1, 3.7], [-16, 3.5]]);
  const edge = curve([[21.4, 2.76], [16.7, 3.87], [15.8, 4.86], [10.2, 5.6], [4.8, 7.1], [3.4, 7.2], [2.8, 6.98], [-1, 5.3], [-7.6, 5.25], [-8.5, 4.2], [-16, 4.1]]);
  const roofTop = (x, z) => {
    const a = Math.abs(x), r = ridge(z), e = Math.max(edge(z), r + 0.3);
    const crown = 3.2 + (z > 15 ? (15 - z) * 0.018 : 0), knee = crown - 0.16;
    return a < r ? crown - 0.16 * (a / r) ** 3 : knee + (edgeTop(z) - knee) * clamp((a - r) / (e - r)) ** 1.15;
  };
  plate([[21.4, 0], [21.4, 2.76], [16.72, 3.87], [16.62, 4.72], [15.83, 4.86], [10.2, 5.6], [4.85, 7.08], [4.3, 7.22], [3.5, 7.2], [2.8, 6.98], [-1.04, 5.3], [-7.6, 5.25], [-8.48, 4.22], [-15.16, 4.1], [-15.7, 2.7], [-15.7, 0]],
    roofTop, (x, z) => edgeLow(z) + (Math.abs(x) > 1 ? 0 : 0.1), M.roof, { cell: 0.62, round: 0.09, crease: 24 });
  // Second layer on top of it.
  const upperEdge = curve([[17.32, 2.5], [9.3, 4.34], [4.4, 4.34], [3.3, 3.2]]), upperKnee = curve([[17.32, 1.2], [9.0, 2.8], [3.2, 2.8]]);
  const upperTop = (x, z) => {
    const a = Math.abs(x), k = upperKnee(z), h = 3.38 + (17.3 - z) * 0.034;
    return a < k ? h : h - (h - 3.36 - (17.3 - z) * 0.008) * clamp((a - k) / (upperEdge(z) - k));
  };
  plate([[17.32, 0], [17.32, 2.5], [9.3, 4.34], [4.4, 4.34], [3.36, 3.3], [3.25, 1.88], [3.25, 0]], upperTop, 2.9, M.roof, { cell: 0.62, round: 0.07, crease: 24 });

  both((g, s) => {
    // Rounded trim behind the upper layer, vents and lids in relief.
    skin([[4.42, 4.36], [3.33, 3.28], [3.2, 1.9]].map(([z, x]) => [[x, 3.1, z], [x, 3.72, z - 0.02], [x - 0.02, 3.72, z - 0.2], [x - 0.02, 3.1, z - 0.24]]), M.grey, { parent: g, crease: 20 });
    // Thruster slots sunk in the roof, fore and aft: a grey tray with a rounded frame.
    for (const [x, z, ry, y, tilt] of [[4.2, 14.62, 0.15, 2.98, 0.16], [3.46, -13.98, 0, 3.12, 0.05]]) {
      const v = new THREE.Group(); v.position.set(x, y, z); v.rotation.set(0, ry, -tilt); g.add(v);
      const frame = (hx, hz, yy, r) => rounded([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]], r).map(([a, b]) => [a, yy, b]);
      skin([frame(0.55, 0.92, -0.2, 0.22), frame(0.55, 0.92, 0.1, 0.22), frame(0.5, 0.87, 0.14, 0.2), frame(0.42, 0.78, 0.14, 0.18), frame(0.38, 0.74, 0.0, 0.16)], M.grey, { parent: v, caps: [false, false], crease: 25 });
      skin([frame(0.4, 0.76, -0.02, 0.16), frame(0.4, 0.76, 0.02, 0.16)], M.black, { parent: v, caps: [false, true] });
      mouth(1.18, 0.4, 0, 0.0, 0, true, v, [-Math.PI / 2, 0, Math.PI / 2], false);
    }
    // Light bar and equipment along the flank of the roof.
    bar([4.93, 2.02, 14.2], [5.4, 2.0, 11.65], 0.16, 0.42, M.dark, { parent: g });
    bar([5.03, 2.04, 13.95], [5.49, 2.02, 11.85], 0.08, 0.26, M.white, { parent: g });
    for (const z of [12.75, 12.6, 12.45, 12.3, 12.15]) box(0.05, 0.28, 0.07, 5.3 + (12.4 - z) * 0.16, 2.32, z, M.black, { parent: g, turn: [0, 0.14, 0] });
    for (const z of [6.35, 5.25]) for (const k of [0.17, -0.17]) box(0.16, 0.78, 0.22, 6.78 - (z - 5.25) * 0.24, 1.95, z + k, M.grey, { parent: g, turn: [0, 0.22, 0], bevel: 0.05 });
    box(0.3, 0.1, 0.95, 4.4, 3.42, 7.3, M.dark, { parent: g }); box(0.08, 0.06, 0.3, 4.52, 3.48, 7.3, M.navRed, { parent: g });
    // Where the brow meets the hull: a boxed shoulder with floodlights.
    slab([[16.95, 2.0], [16.95, 2.88], [16.2, 2.74], [16.2, 1.8]], 3.86, 4.75, M.orange, { parent: g });
    slab([[16.35, 1.75], [16.45, 2.9], [16.12, 2.86], [16.0, 1.75]], 3.7, 4.92, M.grey, { parent: g });
  });
  // Brow over the windscreen: lamps, rails, floodlight rack.
  box(5.1, 0.24, 0.34, 0, 2.98, 21.5, M.dark, { bevel: 0.07 });
  box(4.6, 0.1, 0.06, 0, 2.62, 21.42, M.plate);
  tube([[-2.1, 3.02, 21.72], [-2.1, 3.12, 21.85], [2.1, 3.12, 21.85], [2.1, 3.02, 21.72]], 0.035, M.steel, { bend: 0.1, segments: 6 });
  box(5.9, 0.16, 0.2, 0, 3.3, 18.55, M.dark, { bevel: 0.04 });
  both((g) => {
    bar([2.9, 3.28, 18.55], [3.42, 2.5, 18.45], 0.18, 0.1, M.dark, { parent: g });
    flood(0.56, 0.32, 2.22, 3.18, 21.72, 1, g, 2, 0.34);
    // Tall lamp boxes with a hood.
    flood(1.05, 0.6, 2.0, 3.58, 19.66, 1, g, 2, 0.95);
    slab([[19.62, 3.95], [19.62, 3.25], [19.54, 3.25], [19.54, 3.84], [18.7, 3.7], [18.7, 3.95]], 1.42, 2.58, M.dark, { parent: g, bevel: 0.02 });
    box(0.75, 0.2, 1.15, 1.98, 3.36, 17.95, M.grey, { parent: g, bevel: 0.05 }); box(0.14, 0.04, 0.12, 1.85, 3.48, 17.75, M.navRed, { parent: g });
    bar([1.96, 3.24, 21.0], [1.72, 3.26, 19.7], 0.12, 0.1, M.black, { parent: g });
    bar([2.36, 3.2, 21.0], [3.38, 3.05, 16.85], 0.14, 0.05, M.white, { parent: g });
    vent(0.34, 0.55, 1.0, 3.4, 17.55, 6, g); box(0.62, 0.08, 0.42, 1.15, 3.34, 17.5, M.grey, { parent: g });
  });

  // MARK: Dark frame pointing at the nose, and the beacon with its crossbar
  const frameTop = (x, z) => 3.66 + (15.03 - z) * 0.062 - Math.max(0, 9 - z) * 0.05;
  plate([[15.03, 0], [15.03, 0.97], [12.95, 1.28], [12.95, 0]], frameTop, 3.3, M.grey, { round: 0.06 });
  both((g) => {
    shell([[0.4, 12.95], [1.28, 12.95], [1.65, 11.6], [1.71, 8.9], [1.14, 9.62]], frameTop, 3.4, M.grey, { parent: g, round: 0.06 });
    vent(0.42, 1.45, 0.3, frameTop(0, 13.95) + 0.03, 13.95, 1, g); for (let i = 0; i < 5; i++) box(0.035, 0.05, 1.4, 0.16 + i * 0.07, frameTop(0, 13.95) + 0.07, 13.95, M.grey, { parent: g });
    shell([[1.5, 7.6], [2.32, 6.2], [2.38, 5.2], [1.9, 3.2], [1.78, 2.4], [0.72, 2.4], [0.72, 5.8]], (x, z) => 4.0 - Math.max(0, 3.6 - z) * 0.32, 3.2, M.grey, { parent: g, round: 0.07 });
    tube([[1.45, 4.08, 5.5], [1.78, 4.05, 4.6], [1.62, 4.03, 3.4]], 0.045, M.steel, { parent: g, segments: 6 }); tube([[1.3, 4.08, 5.5], [1.62, 4.05, 4.6], [1.5, 4.03, 3.4]], 0.045, M.steel, { parent: g, segments: 6 });
    bar([0.72, 4.18, 6.4], [0.72, 4.02, 4.6], 0.16, 0.14, M.steel, { parent: g });
    vent(0.42, 0.95, 1.18, 4.02, 4.2, 9, g);
  });
  plate([[9.62, 0], [9.62, 1.14], [8.9, 1.71], [8.4, 1.7], [8.4, 0]], frameTop, 3.4, M.grey, { round: 0.06 });
  shell([[0.38, 12.9], [-0.38, 12.9], [-1.12, 9.6], [1.12, 9.6]], (x, z) => frameTop(x, z) - 0.13, 3.3, M.orange, { round: 0.02 });
  plate([[5.85, 0], [5.85, 0.72], [2.4, 0.72], [2.4, 0]], (x, z) => 3.94 - Math.max(0, 3.4 - z) * 0.3, 3.2, M.dark, { round: 0.03 });
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.24; bar([x, 3.95, 5.7], [x, 3.95, 3.45], 0.13, 0.05, M.black); for (const z of [5.3, 4.75, 4.1]) box(0.11, 0.05, 0.36, x, 3.98, z, M.steel); }
  lathe([[2.02, -0.75], [2.02, -0.12], [1.94, -0.02], [1.76, 0.02], [1.7, -0.06], [1.6, -0.06], [1.54, 0.08], [1.42, 0.14], [1.3, 0.12], [1.22, 0.0], [0.92, -0.05], [0.9, -0.2]], 0, 4.1, 7.2, M.grey, 'y', { segments: 48, crease: 30 });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; if (Math.abs(Math.cos(a)) < 0.97) box(0.12, 0.02, 0.05, Math.sin(a) * 1.65, 4.06, 7.2 + Math.cos(a) * 1.65, M.white, { turn: [0, a + 0.5, 0] }); }
  lathe([[0.92, -0.05], [0.86, 0.06], [0.7, 0.14], [0.3, 0.2], [0, 0.21]], 0, 4.06, 7.35, M.plate, 'y', { segments: 28 }); lathe([[0.34, 0], [0.3, 0.08], [0, 0.12]], 0, 4.14, 7.92, M.navWhite, 'y');
  for (let i = -3; i <= 3; i++) box(0.05, 0.1, 1.7, i * 0.22, 4.2, 7.35, M.black);
  prism([[-2.92, 4.0], [-2.78, 4.22], [-2.35, 4.5], [2.35, 4.5], [2.78, 4.22], [2.92, 4.0], [2.6, 4.02], [2.2, 4.26], [-2.2, 4.26], [-2.6, 4.02]], 6.48, 7.8, M.grey, { bevel: 0.05 });
  prism([[-0.75, 4.44], [0.75, 4.44], [0.65, 4.6], [-0.65, 4.6]], 6.62, 7.6, M.grey); cylinder(0.27, 0.1, 0, 4.62, 7.12, M.dark, 'y', { segments: 24 }); cylinder(0.12, 0.14, 0, 4.63, 7.12, M.plate, 'y');
  both((g) => { for (let i = 0; i < 9; i++) box(0.05, 0.02, 0.08, 2.72, 4.28, 6.62 + i * 0.13, M.white, { parent: g, turn: [0, 0.5, -0.6] }); box(0.14, 0.02, 0.14, 2.45, 4.45, 7.4, M.yellow, { parent: g, turn: [0, 0, -0.55] }); });

  // MARK: Dorsal spine between two rails, rising toward the stern
  const spineY = curve([[3.4, 3.5], [2.4, 3.54], [-2.0, 3.56], [-2.5, 3.72], [-5.7, 4.44], [-7.4, 4.56], [-18.4, 4.56], [-19, 4.4]]);
  plate([[3.0, 0], [3.0, 1.9], [2.4, 2.62], [-16.97, 2.66], [-18.2, 2.5], [-18.6, 1.9], [-18.6, 0]],
    (x, z) => { const a = Math.abs(x), dip = z < -2.0 ? 0.2 * clamp((-2 - z) / 0.6) : 0; return spineY(z) - (a < 1.42 ? dip : a > 2.4 ? 0.12 : 0); }, 2.8, M.spine, { cell: 0.5, round: 0.06, crease: 24 });
  both((g) => {
    // Rails.
    skin([[-7.9, 0.02], [-8.35, 0.2], [-17.3, 0.2], [-18.2, 0.12], [-18.95, -0.12]].map(([z, h], i) => {
      const x0 = i > 3 ? 1.15 : 1.36, x1 = [2.62, 2.7, 2.72, 2.62, 1.95][i], y = 4.56;
      return [[x1, y - 0.75, z], [x1, y + h - 0.12, z], [x1 - 0.12, y + h, z], [x0 + 0.1, y + h, z], [x0, y + h - 0.08, z], [x0, y - 0.75, z]];
    }), M.grey, { parent: g, crease: 20 });
    for (const [z, l] of [[-9.4, 1.4], [-15.3, 1.4]]) { box(0.8, 0.03, l, 2.02, 4.775, z, M.dark, { parent: g }); for (const x of [1.68, 2.36]) box(0.04, 0.04, l * 0.9, x, 4.79, z, M.black, { parent: g }); }
    vent(0.62, 1.05, 2.02, 4.78, -11.1, 9, g); vent(0.62, 1.05, 2.02, 4.78, -13.6, 9, g);
    cylinder(0.12, 0.04, 2.0, 4.79, -12.3, M.black, 'y', { parent: g });
    box(0.16, 0.05, 0.08, 2.02, 4.8, -16.45, M.navRed, { parent: g }); lathe([[0, 0.05], [0.09, 0.02], [0.1, 0]], 2.0, 4.78, -8.2, M.navWhite, 'y', { parent: g, segments: 10 });
    for (let i = 0; i < 7; i++) box(0.05, 0.4, 0.07, 2.74, 4.28, -8.8 - i * 0.2, M.black, { parent: g, turn: [0.6, 0, 0] });
    // Hollow side of the rail and bundled ducts under it.
    box(0.06, 0.16, 8.6, 2.74, 3.86, -12.4, M.black, { parent: g });
    // Hatches and vents of the first deck.
    for (const x of [1.12, 1.62]) vent(0.34, 1.35, x, 3.58, 0.2, 1, g); for (const x of [0.99, 1.07, 1.15, 1.23, 1.49, 1.57, 1.65, 1.73]) box(0.035, 0.04, 1.3, x, 3.62, 0.2, M.grey, { parent: g });
    tube([[1.52, 3.72, -3.05], [1.52, 4.2, -5.0], [1.52, 4.44, -6.1]], 0.05, M.steel, { parent: g, segments: 6 }); tube([[1.64, 3.76, -3.05], [1.64, 4.24, -5.0], [1.64, 4.48, -6.1]], 0.05, M.steel, { parent: g, segments: 6 });
    for (const z of [2.0, -1.6]) box(0.12, 0.05, 0.1, 2.3, 3.6, z, M.black, { parent: g });
    // Pipes over the roof: a thick one, a thin one outside, two inside.
    tube([[3.45, 3.36, 3.75], [3.45, 3.36, 1.05], [4.18, 3.2, -0.1], [4.18, 3.14, -4.4], [3.14, 3.4, -5.35], [3.14, 3.4, -12.7], [2.75, 3.4, -13.0]], 0.15, M.steel, { parent: g, segments: 12, bend: 0.45 });
    tube([[3.86, 3.3, 3.95], [3.86, 3.3, 1.97], [4.55, 3.02, 0.74], [4.52, 2.98, -5.4], [3.52, 3.3, -6.3], [3.46, 3.3, -12.8], [3.2, 3.28, -13.0]], 0.075, M.steel, { parent: g, segments: 8, bend: 0.4 });
    for (const [x, d] of [[3.12, 0], [2.92, 0.7]]) tube([[x, 3.36, 3.4], [x, 3.36, -1.4 - d], [2.72, 3.36, -2.9 - d]], 0.06, M.steel, { parent: g, segments: 7 });
    for (const [z, x] of [[3.0, 3.45], [0.95, 3.5], [-5.25, 3.3]]) box(x > 3.48 ? 0.62 : 0.5, 0.34, 0.36, x, 3.4, z, M.dark, { parent: g, bevel: 0.05 });
    for (const [x, z, y] of [[3.45, 1.7, 3.36], [4.18, -1.0, 3.2], [4.18, -2.3, 3.17], [4.18, -3.7, 3.15], [3.14, -6.4, 3.4], [3.14, -7.5, 3.4], [3.14, -9.2, 3.4], [3.14, -10.5, 3.4], [3.14, -11.8, 3.4]]) cylinder(0.19, 0.2, x, y, z, M.dark, 'z', { parent: g, segments: 12 });
    for (const [x, z, y] of [[4.55, 0.0, 3.0], [4.54, -2.0, 3.0], [4.53, -4.2, 3.0], [3.12, 2.4, 3.36], [3.02, 0.0, 3.36], [3.5, -7.6, 3.3], [3.48, -10.0, 3.3]]) cylinder(0.11, 0.22, x, y, z, M.dark, 'z', { parent: g, segments: 10 });
    box(0.42, 0.28, 1.3, 3.72, 3.36, -11.9, M.dark, { parent: g, bevel: 0.06 }); box(0.2, 0.06, 1.0, 3.78, 3.14, -9.2, M.dark, { parent: g });
  });
  // Eight polished fins on the slope, the hatches of the deck.
  slab([[-2.45, 3.4], [-2.45, 3.62], [-7.6, 4.62], [-7.6, 3.4]], -0.95, 0.95, M.black, { bevel: 0.02 }).position.y = -0.11;
  for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 0.225; tube([[x, 3.58, -2.6], [x, 4.32, -5.75], [x, 4.52, -7.55]], 0.05, M.steel, { segments: 6, bend: 0.8 }); }
  box(2.3, 0.1, 1.55, 0, 4.4, -12.75, M.grey, { bevel: 0.03 }); box(2.3, 0.08, 1.3, 0, 4.38, -14.9, M.dark); box(2.2, 0.06, 2.4, 0, 4.36, -9.6, M.dark);
  for (const z of [-11.7, -13.8]) box(2.3, 0.03, 0.22, 0, 4.4, z, M.black);
  for (const x of [-0.92, -0.72, -0.52, 0.52, 0.72, 0.92]) box(0.09, 0.05, 1.5, x, 4.4, -16.9, M.black); box(1.9, 0.06, 1.8, 0, 4.36, -16.9, M.grey);
  for (const [x, z] of [[-0.95, -8.7], [0.95, -8.7], [-0.95, -10.5], [0.95, -10.5]]) box(0.14, 0.08, 0.16, x, 4.42, z, M.plate);

  // MARK: Cockpit
  const sill = (y, d) => [[2.52 - d, y, 20.36 - d], [3.12 - d, y, 17.35], [3.2 - d, y, 16.4], [-3.2 + d, y, 16.4], [-3.12 + d, y, 17.35], [-2.52 + d, y, 20.36 - d]];
  skin([sill(-0.12, 0.12), sill(-0.04, 0.0), sill(0.2, 0.0), sill(0.27, 0.06)], M.orange, { crease: 20 });
  skin([[0.27, 0], [2.36, 1]].map(([y, t]) => [[2.42 + 0.12 * t, y, 20.26 + 0.7 * t], [2.98 + 0.42 * t, y, 17.6], [-2.98 - 0.42 * t, y, 17.6], [-2.42 - 0.12 * t, y, 20.26 + 0.7 * t]]), M.glass, { caps: [false, false], crease: 5 });
  both((g) => {
    // Corner posts and the thick rear frame of the side window.
    bar([2.42, 0.25, 20.26], [2.54, 2.36, 20.96], 0.1, 0.13, M.black, { parent: g });
    const pane = [[17.95, 0.2], [17.72, 0.62], [17.55, 2.36], [16.4, 2.4], [16.4, 0.5], [17.1, -0.05]];
    skin([-0.2, 0.05].map((o) => pane.map(([z, y]) => [3.02 + (y / 2.36) * 0.4 + (17.6 - z) * 0.08 + o, y, z])), M.grey, { parent: g, crease: 20 });
    bar([3.18, 0.05, 17.35], [3.3, 0.95, 16.5], 0.16, 0.3, M.orange, { parent: g });
    for (let i = 0; i < 7; i++) box(0.05, 0.05, 0.42, 3.44 - i * 0.03, 1.8 - i * 0.17, 17.1, M.black, { parent: g });
    bar([2.46, 2.24, 20.9], [3.38, 2.24, 17.5], 0.2, 0.24, M.black, { parent: g });
  });
  box(5.0, 0.2, 0.2, 0, 2.28, 20.95, M.black, { bevel: 0.04 });
  // Inside: floor, two seats, consoles, six hanging screens, the bulkhead with its round door.
  box(6.0, 0.1, 4.0, 0, 0.12, 18.4, M.dark); box(6.2, 2.4, 0.15, 0, 1.2, 16.42, M.plate);
  lathe([[1.45, 0], [1.45, 0.12], [1.25, 0.16], [1.2, 0]], 0, 1.05, 16.5, M.dark, 'z', { segments: 28 }); for (const x of [-0.52, 0.52]) box(0.95, 1.9, 0.08, x, 1.1, 16.52, M.plate, { bevel: 0.1 });
  box(1.1, 0.12, 2.6, 0, 0.22, 18.4, M.plate); box(4.6, 0.4, 0.42, 0, 0.42, 19.95, M.dark, { bevel: 0.08 });
  both((g) => {
    const x = 1.12;
    box(0.5, 0.35, 0.5, x, 0.35, 18.25, M.dark, { parent: g }); box(0.6, 0.16, 0.62, x, 0.6, 18.3, M.seat, { parent: g, bevel: 0.05 });
    box(0.62, 0.95, 0.2, x, 1.08, 17.96, M.seat, { parent: g, bevel: 0.08, turn: [-0.14, 0, 0] }); box(0.32, 0.26, 0.16, x, 1.66, 17.86, M.orange, { parent: g, bevel: 0.05, turn: [-0.14, 0, 0] });
    for (const k of [-0.4, 0.4]) box(0.12, 0.1, 0.62, x + k, 0.86, 18.42, M.dark, { parent: g });
    box(0.9, 0.3, 0.3, x, 0.75, 19.3, M.dark, { parent: g, turn: [-0.5, 0, 0] }); box(0.7, 0.02, 0.24, x, 0.92, 19.24, M.screen, { parent: g, turn: [-0.5, 0, 0] });
    for (let i = 0; i < 3; i++) { box(0.5, 0.3, 0.05, 0.4 + i * 0.56, 2.02, 19.7 - i * 0.12, M.dark, { parent: g, turn: [0.25, i * 0.2, 0] }); box(0.44, 0.24, 0.01, 0.4 + i * 0.56, 2.02, 19.665 - i * 0.12, M.screen, { parent: g, turn: [0.25, i * 0.2, 0] }); }
    box(0.7, 0.55, 2.0, 2.5, 0.45, 18.2, M.dark, { parent: g, bevel: 0.08 });
  });
  // Chin and tubular bumper.
  loft([
    { z: 16.4, p: [[2.9, -0.1], [2.75, -0.9], [2.1, -1.72], [-2.1, -1.72], [-2.75, -0.9], [-2.9, -0.1]] }, { z: 18.45, p: [[2.75, -0.1], [2.55, -0.85], [2.05, -1.62], [-2.05, -1.62], [-2.55, -0.85], [-2.75, -0.1]] },
    { z: 19.55, p: [[2.55, -0.1], [2.3, -0.55], [2.0, -0.86], [-2.0, -0.86], [-2.3, -0.55], [-2.55, -0.1]] }, { z: 20.2, p: [[2.4, -0.1], [2.2, -0.16], [1.95, -0.24], [-1.95, -0.24], [-2.2, -0.16], [-2.4, -0.1]] },
  ], M.dark, { radius: 0.06, steps: 1 });
  const chinY = curve([[20.2, -0.27], [19.55, -0.89], [18.45, -1.65], [16.4, -1.75]]);
  both((g) => {
    for (let i = 0; i < 12; i++) { const z = 19.75 - i * 0.24; box(0.16, 0.02, 0.1, 1.86, chinY(z) - 0.005, z, M.white, { parent: g, turn: [z > 18.45 ? 0.63 : 0.05, 0.5, 0] }); }
    bar([0.72, chinY(19.6) - 0.05, 19.6], [0.72, chinY(18.5) - 0.08, 18.5], 0.36, 0.16, M.plate, { parent: g }); bar([0.72, chinY(19.4) - 0.14, 19.4], [0.72, chinY(18.8) - 0.16, 18.8], 0.12, 0.08, M.black, { parent: g });
    box(0.6, 0.07, 0.3, 1.45, chinY(18.0) - 0.02, 17.9, M.black, { parent: g });
    flood(0.68, 0.38, 1.95, -0.42, 20.52, 1, g, 2, 0.5); bar([1.95, -0.4, 20.1], [1.95, -0.3, 19.6], 0.3, 0.16, M.dark, { parent: g });
    tube([[1.15, -0.18, 21.1], [2.38, -0.18, 21.1], [2.62, -0.7, 20.35], [2.66, -0.71, 20.2]], 0.075, M.steel, { parent: g, bend: 0.22 });
    tube([[2.64, -0.71, 20.3], [3.16, -0.71, 16.95], [3.12, -0.35, 16.85]], 0.075, M.orange, { parent: g, bend: 0.2 });
    bar([1.35, -0.18, 21.06], [1.35, -0.2, 20.2], 0.08, 0.05, M.dark, { parent: g });
    box(0.05, 0.42, 1.6, 2.72, -0.42, 18.3, M.plate, { parent: g, turn: [0, 0.1, 0.32] });
    // Floodlights in the corner between cockpit and roof, then beside the intakes.
    flood(0.66, 0.66, 4.42, 2.42, 16.98, 1, g); flood(0.62, 1.12, 4.58, 1.62, 16.75, 2, g); flood(0.62, 1.12, 3.9, 1.62, 16.9, 2, g);
    flood(0.62, 0.34, 4.58, 0.84, 16.75, 1, g, 2); flood(0.62, 0.34, 3.9, 0.84, 16.9, 1, g, 2);
    flood(0.6, 1.12, 3.42, -2.02, 15.95, 2, g); flood(0.6, 1.12, 4.06, -2.36, 15.55, 2, g); flood(0.56, 0.32, 3.42, -2.8, 15.95, 1, g, 2); flood(0.56, 0.32, 4.06, -3.14, 15.55, 1, g, 2);
    box(1.5, 0.35, 1.6, 3.7, -1.35, 14.6, M.dark, { parent: g, bevel: 0.08 }); box(1.3, 1.6, 1.4, 3.6, -2.2, 14.3, M.dark, { parent: g, bevel: 0.1 });
    // Small nose guns under the shoulder of the roof.
    box(0.36, 0.36, 1.15, 5.05, 1.42, 15.85, M.dark, { parent: g, bevel: 0.06 }); cylinder(0.085, 1.7, 5.0, 1.48, 17.1, M.black, 'z', { parent: g }); cylinder(0.05, 1.5, 5.16, 1.34, 17.0, M.black, 'z', { parent: g, segments: 8 }); cylinder(0.12, 0.3, 5.0, 1.48, 17.7, M.dark, 'z', { parent: g });
  });
  tube([[-1.2, -0.18, 21.1], [1.2, -0.18, 21.1]], 0.085, M.orange);

  // MARK: Core: crew deck under the roof, flanks, underside
  loft([[16.5, 3.35, -0.9], [15.0, 3.9, -1.05], [8.5, 4.1, -1.2], [2.0, 4.3, -1.2], [-1.2, 4.2, -1.1], [-9.4, 3.2, -1.1]].map(([z, w, b]) => ({ z, p: [[w - 0.2, 2.7], [w, 2.4], [w, b + 0.5], [w - 0.4, b], [-w + 0.4, b], [-w, b + 0.5], [-w, 2.4], [-w + 0.2, 2.7]] })), M.dark, { radius: 0.05, steps: 1 });
  both((g) => {
    // Flank panels, ledges, long tank.
    skin([[15.6, 3.95], [14.6, 4.25], [8.2, 4.55], [8.0, 4.4]].map(([z, x]) => [[x, 1.95, z], [x, 0.7, z], [x - 0.6, 0.55, z], [x - 0.6, 2.0, z]]), M.plate, { parent: g, crease: 20 });
    skin([capsule(1.05, 0.2, 0), capsule(1.05, 0.2, 0.14), capsule(1.02, 0.15, 0.2)].map((r) => r.map(([a, b, c]) => [4.42 + c, 1.38 + b, 12.35 + a])), M.white, { parent: g, crease: 50 });
    box(0.18, 1.35, 0.3, 4.5, 1.3, 10.1, M.steel, { parent: g });
    for (const [z, y, h] of [[13.2, 0.35, 0.5], [11.6, 0.35, 0.5], [9.6, 0.2, 0.8]]) box(0.3, h, 1.2, 4.3, y, z, M.grey, { parent: g, bevel: 0.05 });
    slab([[15.4, 0.55], [15.4, -0.1], [14.9, -0.4], [9.2, -0.4], [9.2, 0.0], [14.4, 0.2]], 3.9, 4.75, M.metal, { parent: g });
    for (let i = 0; i < 9; i++) box(0.02, 0.1, 0.12, 4.77, -0.25, 14.4 - i * 0.24, M.white, { parent: g, turn: [0.5, 0, 0] });
    // Two pairs of capsule tanks ahead of the turret.
    for (const y of [0.78, -0.75]) {
      box(0.75, 1.12, 2.7, 4.85, y, 6.85, M.dark, { parent: g, bevel: 0.08 });
      const c = (r, x) => capsule(1.0, r, 0, 9).map(([a, b]) => [x, y + b, 6.7 + a]);
      skin([c(0.44, 5.2), c(0.44, 5.34), c(0.36, 5.42), c(0.28, 5.42), c(0.26, 5.36)], M.plate, { parent: g, crease: 40 });
      for (const e of [0.52, -0.52]) box(0.12, 0.06, 2.4, 5.24, y + e, 6.85, M.steel, { parent: g });
      box(0.3, 0.3, 0.16, 5.3, y, 8.1, M.dark, { parent: g });
      for (let i = 0; i < 7; i++) box(0.02, 0.05, 0.1, 5.23, y + 0.5, 7.7 - i * 0.18, M.white, { parent: g, turn: [0.6, 0, 0] });
    }
    // Truss under the roof edge, behind its widest point.
    for (const y of [1.75, 0.55]) bar([5.9, y, 3.6], [4.75, y, -1.0], 0.12, 0.12, M.steel, { parent: g });
    for (let i = 0; i < 5; i++) { const a = i / 5, b = (i + 0.5) / 5, c = (i + 1) / 5, q = (t, y) => [5.9 - t * 1.15, y, 3.6 - t * 4.6]; bar(q(a, 1.75), q(b, 0.55), 0.08, 0.08, M.steel, { parent: g }); bar(q(b, 0.55), q(c, 1.75), 0.08, 0.08, M.steel, { parent: g }); }
    box(1.4, 1.2, 3.6, 4.7, -0.1, 1.2, M.dark, { parent: g, bevel: 0.1 });
    for (const y of [1.45, 1.05]) tube([[5.15, y, 4.2], [4.9, y, 0.4], [4.4, y, -1.2]], 0.09, M.steel, { parent: g });
  });
  // Underside: bare metal plates, stepped, then ribbed bays beside the ore pods.
  both((g) => {
    shell([[1.6, 14.7], [4.45, 14.7], [4.45, 11.9], [3.45, 10.45], [3.45, 6.4], [1.6, 6.4]], -0.9, -1.28, M.plate, { parent: g, round: 0.06 });
    shell([[2.75, 13.85], [4.15, 13.85], [4.15, 12.1], [2.75, 10.6]], -1.2, -1.36, M.grey, { parent: g, round: 0.04 });
    const v = mouth(1.45, 0.42, 3.55, -1.36, 12.9, true, g, [Math.PI / 2, 0, Math.PI / 2]); v.name = '';
    box(0.4, 0.03, 0.42, 4.2, -1.29, 14.4, M.yellow, { parent: g }); for (let i = 0; i < 3; i++) box(0.4, 0.04, 0.06, 4.2, -1.3, 14.28 + i * 0.13, M.black, { parent: g, turn: [0, 0.5, 0] });
    for (let i = 0; i < 10; i++) box(0.05, 0.02, 0.1, 4.0, -1.365, 13.65 - i * 0.16, M.white, { parent: g, turn: [0, 0.5, 0] });
    slab([[11.6, -0.4], [10.9, -1.15], [6.6, -1.15], [6.6, -0.4]], 3.45, 5.0, M.grey, { parent: g }); vent(0.35, 1.2, 4.55, -1.18, 9.7, 6, g, 'y', -1);
    for (let i = 0; i < 5; i++) box(0.95, 0.1, 0.13, 4.2, -1.2, 8.35 - i * 0.36, M.white, { parent: g });
    shell([[2.2, 6.5], [6.05, 6.5], [6.85, 4.7], [6.6, 3.35], [2.2, 3.35]], -0.75, -1.32, M.plate, { parent: g, round: 0.08, cell: 0.8 });
    for (const [x, z, l] of [[4.05, 5.75, 0.8], [3.0, 5.75, 0.8]]) vent(0.18, l, x, -1.34, z, 9, g, 'y', -1);
    vent(0.32, 1.1, 5.35, -1.34, 4.1, 1, g, 'y', -1); for (const x of [5.25, 5.35, 5.45]) box(0.04, 0.04, 1.05, x, -1.38, 4.1, M.grey, { parent: g });
    tube([[3.0, -1.32, 6.1], [4.4, -1.32, 6.1], [4.8, -1.32, 5.7], [4.8, -1.32, 3.5]], 0.025, M.black, { parent: g, segments: 5, bend: 0.05 });
    // Ribs of the bay, with their rods.
    shell([[2.4, 3.2], [6.4, 3.2], [6.3, -0.9], [2.4, -0.9]], 0.8, -0.85, M.plate, { parent: g, round: 0.05, cell: 0.9 });
    for (const z of [3.1, 0.95, -0.85]) box(4.0, 0.36, 0.3, 4.4, -1.0, z, M.dark, { parent: g, bevel: 0.05 });
    for (const z of [2.6, 2.15, 1.7, 1.3, 0.45, 0.02, -0.42]) { cylinder(0.05, 3.2, 4.55, -1.02, z, M.steel, 'x', { parent: g, segments: 8 }); for (const x of [3.05, 6.05]) box(0.34, 0.2, 0.17, x, -1.0, z, M.dark, { parent: g }); }
    box(3.6, 0.06, 0.3, 4.4, -0.9, 1.9, M.grey, { parent: g });
  });

  // MARK: Under the cockpit: bay of the belly arm, side intakes, strakes
  box(3.6, 2.5, 7.4, 0, -2.6, 12.9, M.dark, { bevel: 0.12 });
  box(2.6, 0.24, 1.2, 0, -1.78, 17.0, M.dark, { bevel: 0.06 }); prism([[-1.7, -2.0], [-1.5, -3.55], [1.5, -3.55], [1.7, -2.0]], 16.4, 16.9, M.grey);
  prism([[-1.75, -3.45], [1.75, -3.45], [1.6, -3.85], [-1.6, -3.85]], 14.4, 17.2, M.orange);
  box(1.1, 0.85, 0.5, 0, -2.45, 17.0, M.dark, { bevel: 0.15 }); box(0.5, 0.4, 0.2, 0, -2.3, 17.3, M.plate, { bevel: 0.06 });
  both((g) => {
    flood(0.36, 0.7, 1.12, -2.4, 17.02, 2, g, 1, 0.3); box(0.34, 0.2, 0.05, 1.12, -2.92, 16.94, M.yellow, { parent: g }); for (const k of [-0.08, 0.05]) box(0.05, 0.22, 0.02, 1.12 + k, -2.92, 16.975, M.black, { parent: g, turn: [0, 0, -0.5] });
    for (let i = 0; i < 9; i++) box(0.12, 0.07, 0.02, 1.5, -2.1 - i * 0.16, 16.91, M.white, { parent: g, turn: [0, 0, 0.5] });
    // Orange collar of the intake: a chamfered ring, dark throat behind.
    const ring = (w, h, c) => rounded([[-w + c, h], [w - c, h], [w, h - c], [w, -h + c], [w - c, -h], [-w + c, -h], [-w, -h + c], [-w, h - c]], 0.1, 2).map(([x, y]) => [x + 2.42, y - 2.38]);
    skin([ringOf(ring(0.66, 1.26, 0.44), 14.2), ringOf(ring(0.66, 1.26, 0.44), 17.12), ringOf(ring(0.62, 1.22, 0.42), 17.18), ringOf(ring(0.55, 1.14, 0.38), 17.18), ringOf(ring(0.52, 1.1, 0.36), 16.9), ringOf(ring(0.5, 1.08, 0.35), 14.2)], M.orange, { parent: g, crease: 25, caps: [false, false] });
    skin([ringOf(ring(0.54, 1.12, 0.37), 16.88), ringOf(ring(0.54, 1.12, 0.37), 17.1), ringOf(ring(0.48, 1.05, 0.34), 17.16)], M.dark, { parent: g, crease: 25 });
    mouth(1.75, 0.62, 2.42, -2.38, 17.2, false, g, [0, 0, Math.PI / 2], false);
    // Chin guards of the bay.
    slab([[18.55, -1.68], [17.6, -1.68], [17.3, -2.3], [16.8, -3.0], [16.5, -3.0], [16.5, -1.68]], 1.7, 1.95, M.dark, { parent: g }); cylinder(0.16, 0.08, 1.98, -2.15, 17.1, M.steel, 'x', { parent: g });
    // Orange strake: along the belly, then up to the pods.
    slab([[16.6, -3.0], [16.6, -3.55], [15.6, -3.75], [13.4, -4.45], [13.0, -4.84], [7.93, -4.84], [6.0, -3.27], [6.0, -2.23], [8.45, -4.36], [13.2, -4.36], [14.6, -3.6]].map(([z, y]) => [z, y]), 2.72, 3.28, M.orange, { parent: g, bevel: 0.06 });
    slab([[16.4, -3.05], [15.8, -3.7], [11.6, -3.9], [11.2, -3.2], [12.4, -2.8]], 2.95, 3.85, M.orange, { parent: g, bevel: 0.08 });
    for (let i = 0; i < 5; i++) box(0.03, 0.06, 0.3, 3.3, -3.72 + i * 0.12, 7.0 - i * 0.13, M.black, { parent: g, turn: [0.72, 0, 0] });
    for (let i = 0; i < 4; i++) box(0.03, 0.03, 0.7, 3.3, -4.48 - i * 0.08, 9.0, M.black, { parent: g });
    box(0.03, 0.18, 0.2, 3.3, -4.6, 10.1, M.white, { parent: g }); box(0.03, 0.18, 0.2, 3.3, -4.6, 9.85, M.yellow, { parent: g });
    // Hinged brackets between strake and belly.
    for (const z of [13.4, 9.7, 8.9, 7.2]) box(0.7, 0.24, 0.35, 2.2, -4.2, z, M.grey, { parent: g, bevel: 0.04 });
  });

  // MARK: Belly mining cab and the body behind it
  const cabin = { top: [-4.42, 18.5, 1.36, 15.75, 1.62], low: [-6.62, 17.72, 1.0, 16.2, 1.25] };
  const level = ([y, zf, wf, zb, wb]) => [[wf, y, zf], [wb, y, zb], [-wb, y, zb], [-wf, y, zf]];
  skin([level(cabin.top), level(cabin.low)], M.glass, { caps: [false, false], crease: 5 });
  prism([[-1.72, -4.1], [1.72, -4.1], [1.75, -4.45], [-1.75, -4.45]], 14.0, 16.0, M.grey);
  skin([[-4.18, 18.55, 1.42, 14.2, 1.74], [-4.3, 18.62, 1.46, 14.2, 1.78], [-4.44, 18.55, 1.42, 14.2, 1.76]].map(level), M.dark, { crease: 20 });
  skin([[-6.6, 17.72, 1.04, 14.3, 1.42], [-6.82, 17.6, 1.02, 14.3, 1.4], [-6.98, 16.9, 0.9, 14.3, 1.3]].map(level), M.orange, { crease: 20 });
  skin([[-4.44, 15.8, 1.7, 14.15, 1.74], [-5.4, 15.65, 1.62, 14.15, 1.66], [-6.95, 15.6, 1.36, 14.15, 1.42]].map(level), M.orange, { crease: 20 });
  both((g) => {
    const face = (z, y, o = 0) => { const t = (y + 4.42) / -2.2, f = 18.5 - 0.78 * t, b = 15.75 + 0.45 * t, wf = 1.36 - 0.36 * t, wb = 1.62 - 0.37 * t; return [wf + (wb - wf) * ((f - z) / (f - b)) + o, y, z]; };
    bar([1.36, -4.42, 18.5], [1.0, -6.62, 17.72], 0.12, 0.12, M.orange, { parent: g });
    // Heavy grey frame round the side window.
    const loop = [[18.4, -4.42], [15.95, -4.42], [15.55, -5.3], [16.55, -6.05], [16.75, -6.65], [17.68, -6.65]], hole = [[18.2, -4.6], [16.15, -4.6], [15.98, -5.18], [16.86, -5.95], [17.05, -6.46], [17.56, -6.46]];
    const tris = [];
    loop.forEach((p, i) => { const j = (i + 1) % loop.length, [a, b, c, d] = [face(...p, 0.06), face(...loop[j], 0.06), face(...hole[j], 0.06), face(...hole[i], 0.06)], e = [face(...hole[i], -0.06), face(...hole[j], -0.06)]; tris.push([a, c, b], [a, d, c], [d, e[1], c], [d, e[0], e[1]]); });
    soup(tris, M.grey, undefined, g, 20);
    bar([1.0, -6.62, 17.74], [1.38, -6.62, 15.9], 0.1, 0.1, M.orange, { parent: g });
    skin([[15.95, -4.45], [15.5, -5.3], [16.3, -6.0], [16.5, -6.7], [15.3, -6.7], [15.3, -4.45]].map(([z, y]) => [z, y]).reduce((a, [z, y]) => { a[0].push(face(z, y, 0.0)); a[1].push(face(z, y, 0.08)); return a; }, [[], []]), M.orange, { parent: g, crease: 20 });
    flood(0.6, 0.95, 2.02, -5.75, 16.1, 2, g, 1, 1.2); box(0.6, 0.3, 0.5, 1.72, -5.7, 15.2, M.dark, { parent: g });
    for (let i = 0; i < 6; i++) box(0.03, 0.05, 0.5, 1.72, -4.75 - i * 0.07, 14.9, M.black, { parent: g });
    // Seat side details seen through the glass.
    box(0.35, 0.5, 1.2, 0.85, -6.2, 16.2, M.dark, { parent: g, bevel: 0.05 }); box(0.05, 0.32, 0.45, 0.8, -5.3, 17.1, M.screen, { parent: g, turn: [0, 0.5, 0] });
  });
  box(1.8, 0.08, 1.7, 0, -6.55, 16.6, M.dark); box(3.0, 2.1, 0.06, 0, -5.45, 15.84, M.dark); box(0.62, 0.16, 0.6, 0, -5.95, 16.3, M.seat, { bevel: 0.05 }); box(0.62, 0.95, 0.2, 0, -5.45, 15.98, M.seat, { bevel: 0.08, turn: [-0.15, 0, 0] }); box(0.3, 0.25, 0.15, 0, -4.88, 15.88, M.orange, { bevel: 0.05 }); box(0.4, 0.5, 0.4, 0, -6.2, 16.25, M.dark);
  box(2.6, 0.08, 0.08, 0, -4.44, 18.5, M.orange); box(2.0, 0.12, 0.12, 0, -6.64, 17.74, M.orange);
  // Body: bare metal frame with recessed grey bays.
  loft([[14.35, 1.5], [6.6, 1.55], [6.2, 1.45]].map(([z, w]) => ({ z, p: [[w, -3.8], [w, -6.75], [w - 0.2, -6.98], [-w + 0.2, -6.98], [-w, -6.75], [-w, -3.8]] })), M.metal, { radius: 0.05, steps: 1 });
  both((g) => {
    const x = 1.55;
    for (const [z, w] of [[14.0, 0.3], [9.75, 0.26], [9.15, 0.24]]) { box(0.2, 2.4, w, x + 0.08, -5.8, z, M.white, { parent: g, bevel: 0.04 }); box(0.06, 2.2, 0.05, x + 0.19, -5.8, z, M.dark, { parent: g }); }
    box(0.16, 0.22, 7.8, x + 0.06, -6.9, 10.1, M.white, { parent: g, bevel: 0.04 }); box(0.08, 0.16, 3.1, x + 0.16, -6.58, 11.9, M.plate, { parent: g });
    box(0.1, 1.3, 2.9, x + 0.02, -5.85, 11.85, M.metal, { parent: g });
    for (const z of [13.0, 10.75]) { slab([[z + 0.22, -4.9], [z + 0.24, -6.3], [z - 0.24, -6.3], [z - 0.22, -4.9]], x + 0.05, x + 0.4, M.dark, { parent: g }); box(0.3, 0.3, 0.6, x + 0.16, -4.95, z, M.black, { parent: g, bevel: 0.05 }); }
    box(0.2, 0.55, 1.9, x + 0.15, -5.75, 11.88, M.metal, { parent: g, bevel: 0.08 }); box(0.05, 0.14, 1.5, x + 0.27, -5.6, 11.88, M.white, { parent: g });
    slab([[6.35, -4.2], [6.35, -5.5], [8.1, -6.8], [8.95, -6.8], [8.95, -4.6], [7.6, -4.2]], x, x + 0.18, M.metal, { parent: g });
    for (const [z, y] of [[8.2, -6.15], [7.35, -5.4]]) { box(0.05, 0.16, 0.75, x + 0.2, y, z, M.black, { parent: g, turn: [0.72, 0, 0] }); }
    slab([[6.1, -6.7], [6.35, -7.0], [8.9, -7.0], [8.9, -6.8], [6.4, -6.5]], x - 0.1, x + 0.12, M.white, { parent: g });
    // Underneath: the long lid, then the two doors of the front gear.
    for (let i = 0; i < 9; i++) box(0.12, 0.08, 0.1, 1.06, -7.0, 13.7 - i * 0.38, M.black, { parent: g });
    box(1.12, 0.12, 3.6, 0.64, -7.04, 8.3, M.dark, { parent: g, bevel: 0.03 }); for (const z of [9.6, 7.0]) for (const e of [0.25, 1.05]) box(0.06, 0.05, 0.4, e, -7.12, z, M.black, { parent: g });
    box(0.34, 0.03, 0.26, 0.92, -7.115, 7.1, M.yellow, { parent: g }); box(0.4, 0.03, 0.4, 0.64, -7.115, 9.2, M.black, { parent: g }); box(0.05, 0.04, 0.1, 1.0, -7.12, 8.9, M.navRed, { parent: g });
    for (const z of [10.35, 14.05]) box(0.3, 0.03, 0.14, 0.42, -7.21, z > 12 ? 10.75 : z, M.yellow, { parent: g });
  });
  prism([[-0.68, -6.95], [-0.62, -7.18], [0.62, -7.18], [0.68, -6.95]], 10.25, 14.95, M.grey, { bevel: 0.04 });
  box(1.4, 0.1, 0.9, 0, -7.05, 14.6, M.orange);

  // MARK: Mining arms: orange boom, white forearm, laser head in its folded claw
  const miningArm = (name, x, y, z) => {
    const g = group(`MiningArm${name}`, x, y, z), p = { parent: g };
    lathe([[0, -0.52], [0.42, -0.52], [0.5, -0.44], [0.5, 0.44], [0.42, 0.52], [0.3, 0.52], [0.26, 0.45], [0.12, 0.45], [0.1, 0.52], [0, 0.52]], 0, 0.1, 0, M.dark, 'y', { ...p, segments: 28 });
    slab([[-0.2, 0.28], [1.4, 0.32], [3.2, 0.5], [3.75, 0.35], [3.9, 0.02], [3.2, -0.12], [-0.2, -0.3]], -0.26, 0.26, M.orange, p);
    slab([[0.0, -0.2], [2.7, -0.06], [3.7, -0.3], [3.7, -0.62], [2.4, -0.5], [0.0, -0.45]], -0.3, 0.3, M.grey, p);
    for (const [e, zz] of [[1.2, 0.08], [1.75, 0.08]]) for (const k of [-0.12, 0.12]) box(0.14, 0.02, 0.12, k, 0.38 + (e - 1.2) * 0.1, e, M.yellow, p);
    for (const k of [-1, 1]) {
      box(0.1, 0.16, 2.6, 0.34 * k, 0.02, 1.4, M.plate, { ...p, bevel: 0.03 });
      // Ram on each side: fat cylinder ahead, rod behind.
      cylinder(0.16, 1.35, 0.5 * k, -0.08 - (k > 0 ? 0 : 0.08), 4.2, M.dark, 'z', { ...p, segments: 18, bevel: 0.05 }); cylinder(0.17, 0.09, 0.5 * k, -0.08 - (k > 0 ? 0 : 0.08), 4.55, M.steel, 'z', { ...p, segments: 18 });
      tube([[0.5 * k, -0.1, 3.55], [0.5 * k, -0.18, 3.1], [0.42 * k, -0.25, 2.5], [0.42 * k, -0.25, 1.3]], 0.075, M.steel, p);
      cylinder(0.13, 0.55, 0.42 * k, -0.25, 1.7, M.white, 'z', { ...p, segments: 12 });
      slab([[3.3, -0.35], [3.5, -0.95], [4.3, -1.02], [5.5, -0.95], [6.05, -0.72], [6.15, -0.42], [5.2, -0.3], [4.6, -0.38], [3.7, -0.2]], 0.2 * k, 0.36 * k, M.white, p);
      lathe([[0, 0], [0.24, 0], [0.26, -0.04], [0.26, -0.1]], 0.45 * k, -0.62, 3.8, M.dark, 'x', { ...p, segments: 20 }).scale.x = k; cylinder(0.11, 0.1, 0.45 * k, -0.62, 3.8, M.steel, 'x', p);
      tube([[0.4 * k, -0.25, 3.6], [0.48 * k, -0.75, 4.3], [0.42 * k, -1.05, 4.9], [0.38 * k, -0.7, 5.6]], 0.03, M.black, { ...p, segments: 6 });
    }
    slab([[3.6, -0.3], [3.8, -0.9], [5.4, -0.9], [5.9, -0.7], [5.9, -0.45], [4.7, -0.4]], -0.2, 0.2, M.dark, p);
    for (let i = 0; i < 5; i++) tube([[-0.18 + i * 0.09, 0.42, 2.5], [-0.18 + i * 0.09, 0.6, 3.3], [-0.18 + i * 0.09, 0.42, 4.2], [-0.18 + i * 0.09, -0.12, 5.0], [-0.18 + i * 0.09, -0.32, 5.7]], 0.034, M.black, { ...p, segments: 6, bend: 0.5 });
    for (const [zz, yy] of [[2.7, 0.5], [3.7, 0.5]]) box(0.52, 0.09, 0.12, 0, yy + 0.05, zz, M.dark, p);
    box(0.5, 0.42, 0.4, 0, -0.6, 6.05, M.grey, { ...p, bevel: 0.06 });

    const h = group(`MiningHead${name}`, 0, -0.62, 6.3, g), q = { parent: h };
    lathe([[0.2, -0.1], [0.3, -0.08], [0.3, 0.1], [0.24, 0.14], [0.24, 0.2], [0.38, 0.26], [0.43, 0.32], [0.43, 0.5], [0.37, 0.56], [0.3, 0.56], [0.24, 0.46], [0, 0.44]], 0, 0, 0, M.dark, 'z', { ...q, segments: 30 });
    lathe([[0.31, -0.02], [0.33, -0.02], [0.33, 0.08], [0.31, 0.08]], 0, 0, 0, M.steel, 'z', { ...q, segments: 24 });
    lathe([[0.2, 0.44], [0.22, 0.58], [0.16, 0.6], [0.14, 0.5]], 0, 0, 0, M.steel, 'z', { ...q, segments: 24 }); lathe([[0.14, 0.48], [0.08, 0.53], [0, 0.55]], 0, 0, 0, M.laser, 'z', { ...q, segments: 18 });
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Group(); f.rotation.z = (i * Math.PI * 2) / 3; h.add(f); const r = { parent: f };
      bar([0, 0.4, 0.36], [0, 0.66, 0.58], 0.12, 0.09, M.dark, r); bar([0, 0.64, 0.56], [0, 0.58, 0.92], 0.09, 0.07, M.grey, r);
      box(0.2, 0.1, 0.12, 0, 0.6, 0.62, M.yellow, r); cylinder(0.075, 0.34, 0, 0.74, 0.72, M.black, 'z', { ...r, segments: 14 }); lathe([[0, 0.02], [0.055, 0.01], [0.055, 0]], 0, 0.74, 0.89, M.lamp, 'z', { ...r, segments: 10 });
      // Segment of the focusing ring carried by each finger.
      const arc = Array.from({ length: 7 }, (_, k) => { const a = (k / 6 - 0.5) * 1.25; return [Math.sin(a) * 0.62, Math.cos(a) * 0.62, 0.95]; }); tube(arc, 0.04, M.plate, { ...r, segments: 6, bend: 0.02, steps: 1 });
    }
  };
  miningArm('R', 8.57, -0.45, -1.07); miningArm('L', -8.57, -0.45, -1.07); miningArm('Belly', 0, -3.45, 15.25);

  // MARK: Side turrets: operator station, mount, struts and the big shield around the arm
  both((g, s) => {
    // Station: a long box under the hull, chamfered; two prongs frame the operator's window.
    const body = (z, i) => ({ z, p: [[2.9, -0.5 - i], [6.95 - i, -0.5 - i], [7.42 - i, -1.0 - i], [7.42 - i, -4.3 + i], [6.9 - i, -4.88 + i], [2.9, -4.88 + i]] });
    loft([body(-2.7, 0), body(-9.1, 0), body(-9.25, 0.15)], M.plate, { parent: g, radius: 0.12, steps: 2 });
    for (const [x0, x1] of [[3.05, 4.15], [6.15, 7.4]]) {
      slab([[-1.12, -1.2], [-1.12, -4.2], [-1.6, -4.95], [-4.1, -4.95], [-4.1, -0.6], [-1.6, -0.6]], x0, x1, M.dark, { parent: g, bevel: 0.12 });
      for (const z of [-1.75, -2.05, -2.35]) slab([[z + 0.08, -0.55], [z + 0.08, -5.0], [z - 0.08, -5.0], [z - 0.08, -0.55]], x0 - 0.03, x1 + 0.03, M.grey, { parent: g, bevel: 0.03 });
      vent((x1 - x0) * 0.45, 0.45, (x0 + x1) / 2, -4.98, -3.05, 7, g, 'y', -1);
      box(0.4, 0.03, 0.12, (x0 + x1) / 2, -4.97, -3.8, M.yellow, { parent: g });
      for (let i = 0; i < 6; i++) box((x1 - x0) * 0.55, 0.05, 0.03, (x0 + x1) / 2, -3.3 - i * 0.13, -1.1, M.black, { parent: g });
    }
    box(2.0, 1.5, 0.1, 5.15, -2.0, -1.55, M.glass, { parent: g }); box(2.0, 1.6, 0.1, 5.15, -4.0, -1.75, M.dark, { parent: g });
    for (const y of [-1.2, -2.8]) box(2.0, 0.14, 0.2, 5.15, y, -1.5, M.orange, { parent: g }); for (const x of [4.2, 6.1]) bar([x, -1.2, -1.5], [x, -2.8, -1.5], 0.14, 0.2, M.orange, { parent: g });
    box(0.5, 0.8, 0.2, 5.15, -2.35, -2.4, M.seat, { parent: g, bevel: 0.06 }); box(0.5, 0.14, 0.5, 5.15, -2.72, -2.15, M.seat, { parent: g });
    for (const [x, y] of [[4.0, -4.4], [5.4, -3.6]]) box(0.42, 0.14, 0.04, x, y, x < 5 ? -1.08 : -1.69, M.navRed, { parent: g });
    // Underneath: vents, warning, the four ribbed bands.
    vent(0.42, 0.55, 6.2, -4.9, -4.7, 7, g, 'y', -1); vent(0.46, 0.62, 5.0, -4.9, -4.7, 8, g, 'y', -1); vent(1.4, 0.42, 5.2, -4.9, -5.75, 5, g, 'y', -1); vent(0.6, 0.42, 3.7, -4.9, -5.75, 4, g, 'y', -1);
    for (let i = 0; i < 15; i++) box(0.09, 0.02, 0.07, 3.75 + i * 0.19, -4.89, -4.15, M.white, { parent: g, turn: [0, 0.6, 0] });
    for (const z of [-6.5, -7.2, -7.88, -8.55]) {
      const c = [[3.1, -4.6], [3.1, -5.2], [3.35, -5.5], [6.9, -5.5], [7.5, -4.9], [7.62, -4.4], [7.62, -1.4], [7.3, -1.0], [7.3, -4.6]];
      prism(c, z - 0.28, z + 0.28, M.dark, { parent: g, bevel: 0.06 }); box(3.0, 0.05, 0.3, 5.1, -5.5, z, M.grey, { parent: g });
      for (const x of [3.55, 6.65]) for (let i = 0; i < 3; i++) box(0.3, 0.03, 0.04, x, -5.52, z - 0.1 + i * 0.1, M.black, { parent: g });
    }
    // Numbered arches on top, corridor roof, foot plates.
    for (const z of [-5.75, -7.1]) slab([[z + 0.28, -0.6], [z + 0.28, 0.3], [z + 0.12, 0.55], [z - 0.12, 0.55], [z - 0.28, 0.3], [z - 0.28, -0.6]], 4.6, 6.8, M.dark, { parent: g, bevel: 0.05 });
    for (let i = 0; i < 4; i++) cylinder(0.09, 1.1, 5.0 + i * 0.5, 0.2, -6.42, M.steel, 'z', { parent: g });
    box(2.4, 0.6, 1.8, 6.1, -0.35, -8.35, M.grey, { parent: g, bevel: 0.1 });
    // Bridge from the hull to the mount: white slab between two dark girders.
    slab([[-3.05, 0.0], [-3.05, 0.55], [-4.55, 0.55], [-4.55, 0.0]], 4.5, 7.4, M.white, { parent: g, bevel: 0.06 });
    shell([[4.6, -3.0], [6.7, -0.85], [6.95, -0.75], [8.2, -2.5], [8.2, -3.0]], 0.42, 0.2, M.plate, { parent: g, round: 0.04 });
    for (const z of [-2.92, -4.95]) { slab([[z + 0.3, -0.2], [z + 0.3, 0.72], [z - 0.3, 0.72], [z - 0.3, -0.2]], 6.85, 9.4, M.plate, { parent: g, bevel: 0.06 }); box(0.42, 0.1, 0.66, 8.0, 0.72, z, M.dark, { parent: g }); for (const x of [7.1, 7.6, 8.5, 9.1]) for (const k of [-0.18, 0.18]) cylinder(0.035, 0.05, x, 0.74, z + k, M.black, 'y', { parent: g, segments: 6 }); bar([5.2, 0.35, z], [6.9, 0.35, z], 0.32, 0.5, M.dark, { parent: g }); }
    box(0.24, 0.03, 0.34, 6.5, 0.57, -3.8, M.yellow, { parent: g }); box(0.26, 0.04, 0.5, 6.2, 0.57, -3.8, M.black, { parent: g });
    // Tail of the arm mount, behind the bridge.
    slab([[-1.0, -0.1], [-1.0, -0.75], [-7.6, -0.75], [-7.75, -0.55], [-7.75, -0.1]], 8.25, 8.9, M.orange, { parent: g, bevel: 0.06 });
    slab([[-2.9, -0.9], [-2.9, -2.6], [-3.3, -3.0], [-6.9, -3.0], [-6.9, -0.9]], 7.95, 9.35, M.plate, { parent: g, bevel: 0.1 }); vent(0.3, 0.3, 8.9, -3.02, -3.5, 5, g, 'y', -1); vent(0.3, 0.3, 8.5, -3.02, -3.5, 5, g, 'y', -1);
    lathe([[0.3, -0.9], [0.55, -0.8], [0.6, -0.5], [0.6, 0.3], [0.5, 0.4], [0.5, 0.9]], 8.6, -1.9, -7.8, M.dark, 'z', { parent: g, segments: 24 }); for (const z of [-7.4, -7.8, -8.2]) cylinder(0.63, 0.08, 8.6, -1.9, z, M.steel, 'z', { parent: g, segments: 24 });
    tube([[9.1, -1.4, -7.2], [9.25, -1.4, -8.9], [8.1, -1.4, -8.9], [8.0, -1.4, -7.2]], 0.05, M.steel, { parent: g });
    cylinder(0.2, 1.2, 7.7, 0.0, -6.85, M.steel, 'x', { parent: g }); box(0.7, 0.5, 0.7, 8.5, 0.15, -6.85, M.dark, { parent: g, bevel: 0.08 });
    slab([[-1.2, -1.0], [-1.6, -3.4], [-6.6, -3.4], [-6.6, -1.0]], 7.42, 7.95, M.dark, { parent: g });

    // Shield: thick bent plate cut back at the front of its top lip, then the narrower aft hoop.
    const X = 11.24;
    const C = softened([[-2.02, 2.56], [-1.3, 2.46], [0, 1.02], [0, -2.4], [-1.35, -3.98], [-2.0, -4.08]], 0.3).map(([x, y]) => [X + x, y]);
    const cutAt = curve([[X, 5.3], [X - 0.75, 4.75], [X - 1.1, 1.6], [X - 1.95, 0.5]]);
    const cut = (z, k, e) => (e < 0 ? z : C[k][1] > 0.6 ? Math.min(5.42, C[k][0] > X - 0.02 ? 5.42 : cutAt(C[k][0]) + 0.12) : 5.42);
    // Extra profile points so the cut follows its curve.
    const fine = []; C.forEach((p, i) => { const q = C[i + 1]; fine.push(p); if (q) { const n = Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.3); for (let k = 1; k < n; k++) fine.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); } });
    C.length = 0; C.push(...fine);
    bent(C, -5.48, 5.42, 0.26, M.armor, g, { cut });
    const hoop = (z, k, e) => (e > 0 ? z : C[k][1] > 1 ? -8.15 + (C[k][1] - 1) * 0.36 : -8.12);
    bent(C, -8.12, -6.22, 0.26, M.armor, g, { cut: hoop });
    // Between them: the rails the plate slides on.
    const inner = C.filter((_, i) => i % 2 === 0).map(([x, y]) => [x - 0.42, y * 0.93 - 0.05]);
    bent(inner, -6.5, -5.2, 0.12, M.black, g);
    for (const y of [2.25, 1.0, 0.0, -0.95, -1.9, -2.9, -3.6]) { const x = X - 0.22 - Math.max(0, y - 0.9) * 0.9 - Math.max(0, -2.3 - y) * 0.86; box(0.09, 0.22, 1.1, x, y, -5.85, M.steel, { parent: g }); }
    // Inside of the shield: ribs, lamp, folded tool rack.
    for (const z of [4.4, 1.2, -1.6, -4.4]) bent(C.filter(([, y]) => y < 1.4).map(([x, y]) => [x - 0.27, y * 0.98]), z - 0.12, z + 0.12, 0.14, M.dark, g);
    box(0.36, 0.9, 0.6, X - 0.6, 0.35, 4.6, M.dark, { parent: g, bevel: 0.1 }); box(0.26, 0.76, 0.03, X - 0.6, 0.35, 4.92, M.lamp, { parent: g });
    for (const [z, y] of [[2.0, -1.0], [-0.4, -1.4], [-3.0, -0.6]]) box(0.3, 0.9, 1.3, X - 0.45, y, z, M.dark, { parent: g, bevel: 0.08 });
    for (const y of [-0.6, -2.1]) tube([[X - 0.5, y, 4.0], [X - 0.5, y, -5.0]], 0.07, M.steel, { parent: g });
    bar([9.4, 0.35, -2.92], [11.0, 0.35, -2.92], 0.5, 0.4, M.plate, { parent: g }); bar([9.4, 0.35, -4.95], [11.0, 0.35, -4.95], 0.5, 0.4, M.plate, { parent: g }); box(1.6, 0.5, 0.8, 10.2, -2.6, -4.4, M.plate, { parent: g });
    // Grab pocket and the two long straps.
    const slope = (y) => X - 0.02 - Math.max(0, y - 1.02) * 0.9;
    prism([[slope(1.95), 2.02], [slope(1.95) + 0.06, 2.06], [X + 0.05, 1.05], [X + 0.05, 0.7], [X - 0.02, 0.7], [X - 0.02, 1.0]], -4.42, -2.42, M.grey, { parent: g, bevel: 0.03 });
    prism([[slope(1.86), 1.9], [slope(1.86) + 0.09, 1.93], [slope(1.38) + 0.09, 1.44], [slope(1.38), 1.4]], -4.24, -2.6, M.black, { parent: g, bevel: 0.01 });
    for (const z of [-2.99, -3.75]) {
      prism([[slope(1.5) + 0.06, 1.52], [slope(1.5) + 0.18, 1.54], [X + 0.15, 1.02], [X + 0.15, -2.02], [X + 0.05, -2.02], [X + 0.05, 1.0]], z - 0.115, z + 0.115, M.white, { parent: g, bevel: 0.02 });
      box(0.05, 1.12, 0.62, X + 0.02, -1.86, z, M.grey, { parent: g, bevel: 0.02 }); box(0.12, 0.24, 0.2, X + 0.12, -1.95, z, M.black, { parent: g }); box(0.12, 0.1, 0.5, slope(1.5) + 0.12, 1.56, z, M.steel, { parent: g });
    }
    for (const y of [0.74, -2.18]) { box(0.05, 0.26, 0.86, X + 0.02, y, -4.98, M.grey, { parent: g, bevel: 0.02 }); box(0.05, 0.15, 0.4, X + 0.045, y, -4.85, M.black, { parent: g }); box(0.03, 0.14, 0.08, X + 0.06, y, -5.14, M.yellow, { parent: g }); }
  });

  // MARK: Ore pods: eight octagonal sacks in their cradles
  box(5.3, 0.9, 12.0, 0, -1.6, 0.05, M.dark, { bevel: 0.15 });
  box(0.62, 2.6, 11.6, 0, -3.2, 0, M.dark, { bevel: 0.1 });
  const eight = (r, y, c = 0.414) => { const a = r * c; return [[a, r], [r, a], [r, -a], [a, -r], [-a, -r], [-r, -a], [-r, a], [-a, r]].map(([x, z]) => [x, y, z]); };
  [4.31, 1.43, -1.45, -4.33].forEach((z, row) => [1, -1].forEach((s) => {
    const g = group(`OrePod${s > 0 ? 'R' : 'L'}${row + 1}`, 1.57 * s, 0, z);
    const o = { parent: g, crease: 25 };
    skin([eight(1.05, -1.9), eight(1.05, -2.5), eight(1.26, -2.7), eight(1.26, -3.4), eight(1.2, -3.5), eight(1.24, -3.95), eight(1.2, -4.45), eight(1.27, -4.6), eight(1.27, -4.8)], M.ore, { ...o, caps: [false, false] });
    skin([eight(1.36, -4.76), eight(1.4, -4.8), eight(1.4, -5.08), eight(1.36, -5.12)], M.grey, o); // cradle
    skin([eight(1.3, -5.1), eight(1.18, -5.35), eight(1.15, -5.75), eight(1.2, -6.2), eight(1.29, -6.38), eight(1.31, -6.42), eight(1.31, -6.62), eight(1.22, -6.74), eight(1.0, -6.76), eight(0.96, -6.7), eight(0.9, -6.7), eight(0.88, -6.8), eight(0.82, -6.84), eight(0.6, -6.84), eight(0.56, -6.78)], M.ore, o);
    const p = { parent: g };
    // Rim: ribbed lids on the diagonals, light clamps between them.
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, f = new THREE.Group(); f.rotation.y = a; g.add(f); const q = { parent: f };
      if (i % 2) box(0.86, 0.06, 0.24, 0, -6.77, 1.12, M.dark, q); else { box(0.6, 0.05, 0.1, 0, -6.77, 1.2, M.steel, q); box(0.72, 0.05, 0.07, 0, -6.74, 1.0, M.black, q); }
      const b = new THREE.Group(); b.rotation.y = a + Math.PI / 8; g.add(b); box(0.09, 0.05, 0.2, 0, -6.79, 1.0, M.plate, { parent: b }); box(0.1, 0.22, 0.08, 0, -6.5, 1.4, M.dark, { parent: b }); box(0.07, 0.95, 0.05, 0, -5.8, 1.27, M.black, { parent: b });
      if (i % 2 === 0) { box(0.05, 0.05, 0.24, 0.1, -6.83, 0.72, M.grey, q); box(0.05, 0.05, 0.24, -0.1, -6.83, 0.72, M.grey, q); box(0.2, 0.04, 0.06, 0, -6.84, 0.5, M.steel, q); }
    }
    tube([[-0.42, -6.81, 0.06], [-0.2, -6.81, 0.06], [-0.1, -6.81, 0.18], [0.1, -6.81, 0.18], [0.2, -6.81, 0.06], [0.42, -6.81, 0.06]], 0.03, M.dark, { ...p, segments: 5, bend: 0.03 });
    box(0.2, 0.02, 0.15, -0.36, -6.85, -0.36, M.yellow, { ...p, turn: [0, 0.78, 0] }); box(0.12, 0.02, 0.08, 0.38, -6.85, -0.36, M.navRed, { ...p, turn: [0, -0.78, 0] });
    box(0.02, 0.14, 0.14, 1.27, -6.18, -0.7, M.yellow, { ...p, turn: [0, -0.4, 0] }); for (let i = 0; i < 6; i++) box(0.02, 0.12, 0.05, 1.41, -4.94, 0.25 - i * 0.1, M.white, { ...p, turn: [0.5, 0, 0] });
  }));

  // MARK: Rear body: hatches, tanks, belly gear, and the elevator well
  loft([[-9.0, 2.75, 3.6], [-17.8, 2.75, 3.75], [-18.4, 2.6, 3.7]].map(([z, w, t]) => ({ z, p: [[w - 0.15, t], [w, t - 0.15], [w, -0.95], [-w, -0.95], [-w, t - 0.15], [-w + 0.15, t]] })), M.grey, { radius: 0.05, steps: 1 });
  loft([[-9.0, 2.95], [-17.5, 2.95], [-18.5, 2.75]].map(([z, w]) => ({ z, p: [[w - 0.1, -0.95], [w, -1.1], [w, -3.75], [w - 0.45, -4.45], [-w + 0.45, -4.45], [-w, -3.75], [-w, -1.1], [-w + 0.1, -0.95]] })), M.plate, { radius: 0.05, steps: 1 });
  box(6.6, 0.3, 6.6, 0, 2.2, -12.0, M.dark);
  const zs = -18.4;
  both((g) => {
    for (const y of [2.45, -0.05 + 0.25]) {
      // Hatch in a stepped frame, handle, hinges, red and white marks.
      box(1.72, 2.0, 0.22, 1.72, y, zs - 0.1, M.grey, { parent: g, bevel: 0.08 }); box(1.34, 1.66, 0.12, 1.66, y, zs - 0.24, M.dark, { parent: g, bevel: 0.05 }); box(1.0, 1.36, 0.1, 1.66, y - 0.02, zs - 0.31, M.grey, { parent: g, bevel: 0.05 });
      box(0.5, 0.06, 0.08, 1.66, y, zs - 0.4, M.black, { parent: g }); box(0.42, 0.04, 0.05, 1.66, y + 0.06, zs - 0.41, M.white, { parent: g });
      for (const x of [1.0, 2.32]) { box(0.08, 1.2, 0.08, x, y, zs - 0.34, M.dark, { parent: g }); for (const k of [-0.5, 0.5]) box(0.14, 0.12, 0.06, x, y + k, zs - 0.35, M.plate, { parent: g }); }
      for (let i = 0; i < 6; i++) box(0.06, 0.08, 0.02, 1.35 + i * 0.12, y - 0.58, zs - 0.37, M.navRed, { parent: g, turn: [0, 0, -0.5] });
      for (const x of [1.3, 2.02]) for (let i = 0; i < 4; i++) box(0.09, 0.03, 0.02, x, y + 0.25 + i * 0.09, zs - 0.37, M.white, { parent: g, turn: [0, 0, 0.5] });
      box(1.6, 0.1, 0.3, 1.72, y + 1.06, zs - 0.12, M.plate, { parent: g });
    }
    box(1.0, 0.16, 0.12, 1.66, 3.36, zs - 0.18, M.black, { parent: g });
    slab([[zs + 0.2, 3.7], [zs - 0.28, 3.55], [zs - 0.28, -0.85], [zs + 0.2, -0.95]], 0.66, 0.84, M.grey, { parent: g }); slab([[zs + 0.2, 3.7], [zs - 0.3, 3.55], [zs - 0.3, -0.85], [zs + 0.2, -0.95]], 2.6, 2.76, M.grey, { parent: g });
    for (const y of [3.1, 2.6, 1.9, 0.6, 0.0, -0.5]) box(0.34, 0.3, 0.12, 0.5, y, zs - 0.04, M.plate, { parent: g });
    // Rail ends over the stern, with their lamps.
    box(1.4, 0.78, 0.6, 2.02, 4.34, zs - 0.3, M.grey, { parent: g, bevel: 0.16 }); box(1.15, 0.3, 0.06, 2.02, 4.18, zs - 0.61, M.plate, { parent: g }); for (const k of [-0.32, -0.16, 0.3, 0.44]) cylinder(0.055, 0.04, 2.02 + k, 4.18, zs - 0.65, M.lamp, 'z', { parent: g, segments: 10 });
    // Lower block: two pairs of drums, grab rails, white name plates.
    for (const y of [-1.42, -3.28]) {
      cylinder(0.46, 0.9, 2.2, y, zs - 0.3, M.grey, 'z', { parent: g, segments: 26, bevel: 0.06 }); cylinder(0.36, 0.06, 2.2, y, zs - 0.76, M.dark, 'z', { parent: g, segments: 24 });
      const d = y > -2 ? -1 : 1;
      tube([[2.75, y - 0.1 * d, zs - 0.1], [2.72, y - 0.1 * d, zs - 0.95], [2.35, y + 0.52 * d, zs - 0.95], [1.5, y + 0.52 * d, zs - 0.95], [1.5, y + 0.52 * d, zs - 0.2]].map((p) => p), 0.045, M.steel, { parent: g, bend: 0.14 });
      tube([[1.45, y + 0.42 * d, zs - 0.1], [1.4, y + 0.42 * d, zs - 0.55], [0.9, y + 0.82 * d, zs - 0.55], [0, y + 0.82 * d, zs - 0.55]], 0.045, M.steel, { parent: g, bend: 0.12 });
    }
    for (let i = 0; i < 3; i++) box(2.2, 0.06, 0.08, 1.4, -2.2 - i * 0.14, zs - 0.12, M.dark, { parent: g });
    for (const y of [-1.6, -3.1]) for (let i = 0; i < 4; i++) box(0.12, 0.08, 0.02, 2.86, y + i * 0.12, zs - 0.12, i % 2 ? M.yellow : M.black, { parent: g });
    // Belly: side ledges with pads and hoses, thrusters, gear beams.
    slab([[-8.9, -4.2], [-9.2, -4.85], [-15.4, -4.85], [-15.6, -4.2]], 1.6, 2.6, M.grey, { parent: g, bevel: 0.08 });
    for (const z of [-11.4, -13.6]) { lathe([[0.26, 0], [0.26, -0.04], [0.2, -0.06], [0.17, -0.03], [0.12, -0.03], [0.1, -0.1], [0, -0.11]], 2.08, -4.86, z, M.steel, 'y', { parent: g, segments: 22 }); }
    for (const z of [-9.5, -14.95]) { box(0.36, 0.03, 0.24, 2.1, -4.865, z, M.yellow, { parent: g }); for (const k of [-0.1, 0.05]) box(0.4, 0.035, 0.05, 2.1, -4.87, z + k, M.black, { parent: g, turn: [0, 0.6, 0] }); }
    tube([[1.6, -4.9, -9.2], [1.9, -4.95, -9.7], [2.45, -4.95, -10.4], [2.45, -4.95, -14.7], [2.15, -4.92, -15.4], [2.1, -4.8, -15.7]], 0.04, M.steel, { parent: g });
    box(1.05, 0.5, 1.5, 2.1, -4.62, -16.4, M.grey, { parent: g, bevel: 0.08 }); mouth(1.1, 0.36, 2.1, -4.9, -16.4, true, g, [Math.PI / 2, 0, Math.PI / 2], true);
    slab([[-14.6, -4.4], [-14.6, -4.9], [-18.2, -4.9], [-18.5, -4.4]], 0.62, 1.42, M.dark, { parent: g, bevel: 0.05 }); box(0.55, 0.05, 3.2, 1.02, -4.92, -16.5, M.plate, { parent: g });
    slab([[zs + 0.6, -4.0], [zs - 0.2, -4.0], [zs - 0.2, -4.7], [zs + 0.1, -4.95], [zs + 0.6, -4.95]], 0.68, 1.36, M.dark, { parent: g, bevel: 0.06 }); for (let i = 0; i < 4; i++) box(0.4, 0.05, 0.03, 1.02, -4.2 - i * 0.12, zs - 0.21, M.white, { parent: g });
    for (const k of [0.3, 0.42]) { cylinder(0.05, 1.7, k, -4.62, -15.6, M.dark, 'z', { parent: g }); cylinder(0.03, 1.4, k, -4.62, -14.2, M.steel, 'z', { parent: g, segments: 6 }); }
    slab([[zs, -3.6], [zs - 0.3, -3.75], [zs - 0.3, -4.0], [zs + 0.3, -4.5]], 0, 2.7, M.grey, { parent: g });
    for (let i = 0; i < 7; i++) box(0.07, 0.12, 0.02, 0.72 + i * 0.1, -3.88, zs - 0.31, M.white, { parent: g, turn: [0, 0, -0.5] });
    // Side fins of the well and hanging radiators under the turret end.
    slab([[-8.6, -3.4], [-8.6, -4.6], [-9.4, -4.3], [-10.8, -3.0], [-10.8, -2.2]], 2.95, 3.35, M.plate, { parent: g });
    // Hatches on the flank of the tail.
    for (const z of [-10.4, -12.4]) box(0.08, 1.4, 1.5, 2.98, -2.4, z, M.dark, { parent: g, bevel: 0.03 });
    for (const [z, y] of [[-10.5, 1.5], [-16.9, 1.6], [-16.9, -2.2]]) box(0.1, 1.5, 1.3, 2.8, y, z, M.dark, { parent: g, bevel: 0.03 });
  });
  for (let i = 0; i < 5; i++) box(0.1, 4.4, 0.16, (i - 2) * 0.15, 1.4, zs - 0.04, M.dark, { bevel: 0.03 });
  box(0.95, 0.42, 0.2, 0, 1.3, zs - 0.28, M.grey, { bevel: 0.06 }); box(0.5, 0.26, 0.03, 0, 1.3, zs - 0.4, M.black); for (const x of [-0.36, 0.36]) box(0.12, 0.28, 0.04, x, 1.3, zs - 0.39, M.yellow);
  for (const y of [-1.75, -2.95]) prism([[-1.05, y - 0.2], [1.05, y - 0.2], [0.86, y + 0.2], [-0.86, y + 0.2]].map(([x, yy]) => [x, y > -2 ? 2 * y - yy : yy]), zs - 0.2, zs - 0.05, M.white, { bevel: 0.03 });
  lathe([[0, 0.12], [0.1, 0.08], [0.12, 0]], 0, 4.4, zs + 0.2, M.navWhite, 'y', { segments: 12 });
  // Ladder of ribs between the ledges.
  box(3.0, 0.1, 5.2, 0, -4.48, -11.9, M.dark); for (let i = 0; i < 8; i++) { const z = -10.7 - i * 0.44; box(2.6, 0.07, 0.09, 0, -4.62, z, M.grey); for (const x of [-1.25, 1.25]) box(0.18, 0.12, 0.13, x, -4.6, z, M.black); }
  for (const x of [-1.33, -1.08, 1.08, 1.33]) box(0.1, 0.05, 3.4, x, -4.57, -12.3, M.white);
  box(1.2, 0.18, 0.18, 0, -4.62, -9.45, M.steel); for (const x of [-0.62, 0.62]) box(0.3, 0.24, 0.6, x, -4.62, -9.45, M.grey, { bevel: 0.05 });

  // Well: walls, ceiling with lamps, ladder; the frame round it; the platform on its two arms.
  const wellZ = -7.38, ring8 = (k, y, d = 0) => octagon(2.42 * k + d, 1.06 * k + d, 0.72 * k + d * 0.41, y, 0, wellZ);
  loft([[-5.9, 3.0], [-9.1, 3.0]].map(([z, w]) => ({ z, p: [[w, -1.0], [w, -2.0], [-w, -2.0], [-w, -1.0]] })), M.dark, { radius: 0.03, steps: 1 });
  skin([ring8(1, -2.05), ring8(1, -4.75), ring8(1, -4.9, 0.1), ring8(1, -4.95, 0.24), ring8(1, -4.9, 0.38), ring8(1, -4.72, 0.44), ring8(1, -3.4, 0.44)], M.grey, { caps: [false, false], crease: 30 });
  shell([[-2.95, -5.95], [2.95, -5.95], [2.95, -8.95], [-2.95, -8.95]], -2.0, -2.1, M.plate, { round: 0.02, cell: 1.5 });
  // Bare plate round the frame, in four corners.
  both((g) => { for (const e of [1, -1]) shell([[3.0, wellZ + 1.55 * e], [1.95, wellZ + 1.52 * e], [2.86, wellZ + 0.72 * e], [3.0, wellZ + 0.7 * e]], -4.2, -4.72, M.plate, { parent: g, round: 0.02 }); box(0.16, 0.02, 0.16, 2.8, -4.74, wellZ + 1.36, M.yellow, { parent: g }); for (const x of [0.7, 1.5]) box(0.5, 0.04, 0.12, x, -2.13, wellZ, M.lamp, { parent: g }); });
  tube([[2.3, -2.3, wellZ + 0.3], [2.3, -4.4, wellZ + 0.3]], 0.04, M.orange); tube([[2.3, -2.3, wellZ - 0.3], [2.3, -4.4, wellZ - 0.3]], 0.04, M.orange); for (let i = 0; i < 7; i++) box(0.04, 0.04, 0.6, 2.3, -2.5 - i * 0.3, wellZ, M.orange);
  {
    const arm = 4.9, pivot = group('Ramp', 0, -4.62, wellZ - arm);
    for (const s of [-1, 1]) {
      box(0.24, 0.2, arm - 1.1, 1.5 * s, -0.08, (arm - 1.1) / 2, M.steel, { parent: pivot }); bar([1.5 * s, -0.08, arm - 1.2], [1.5 * s, -0.1, arm - 0.3], 0.16, 0.12, M.steel, { parent: pivot });
      cylinder(0.17, 0.4, 1.5 * s, -0.05, 0, M.dark, 'x', { parent: pivot }); cylinder(0.06, 2.6, 1.28 * s, -0.08, 1.9, M.white, 'z', { parent: pivot });
    }
    const lift = group('RampPlatform', 0, 0, arm, pivot), q = { parent: lift };
    const deck = (k, y) => octagon(2.38 * k, 1.03 * k, 0.7 * k, y);
    skin([deck(0.98, 0.1), deck(1, 0.06), deck(1, -0.12), deck(0.97, -0.16)], M.dark, { ...q, crease: 20 });
    // Underside: white cross frame over grey fields; anti-slip strips on the deck.
    skin([deck(0.82, -0.15), deck(0.8, -0.2)], M.white, { ...q, crease: 20 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      prism([[0.95, 0.12], [1.72, 0.12], [1.76, 0.36], [1.42, 0.7], [0.55, 0.7], [0.55, 0.52]].map(([x, z]) => [x * sx, z * sz]), 0.195, 0.215, M.grey, { ...q, bevel: 0.005 }).rotation.x = Math.PI / 2;
      prism([[0.22, 0.16], [0.7, 0.16], [0.36, 0.48], [0.22, 0.48]].map(([x, z]) => [x * sx, z * sz]), 0.195, 0.215, M.dark, { ...q, bevel: 0.005 }).rotation.x = Math.PI / 2;
      box(0.1, 0.02, 0.1, 0.1 * sx, -0.21, 0.08 * sz, M.yellow, q);
    }
    for (let i = -4; i <= 4; i++) box(0.05, 0.02, 1.5, i * 0.42, 0.11, 0, M.plate, q);
    for (const s of [-1, 1]) tube([[1.6 * s, 0.08, 0.8], [1.6 * s, 0.95, 0.8], [2.1 * s, 0.95, 0.4], [2.1 * s, 0.95, -0.4], [1.6 * s, 0.95, -0.8], [1.6 * s, 0.08, -0.8]], 0.04, M.orange, { ...q, bend: 0.12 });
  }

  // MARK: Wing beams that carry the four rear engines and the two outer pods
  both((g) => {
    skin([[2.6, 0.62, 1.7], [5.6, 0.58, 1.6], [7.4, 0.5, 1.3], [8.2, 0.36, 1.0]].map(([x, h, d]) => [[-h * 0.55, d], [h * 0.55, d], [h, d * 0.75], [h, -d * 0.75], [h * 0.55, -d], [-h * 0.55, -d], [-h, -d * 0.75], [-h, d * 0.75]].map(([y, z]) => [x, 0.3 + y, z - 15.1])), M.grey, { parent: g, crease: 20 });
    slab([[-13.2, 0.95], [-13.2, 1.15], [-14.4, 1.15], [-14.4, 0.95]], 2.7, 4.6, M.white, { parent: g }); box(1.9, 0.22, 1.2, 3.6, 1.05, -16.0, M.plate, { parent: g, bevel: 0.05 }); box(1.9, 0.22, 1.2, 3.6, -0.45, -14.0, M.plate, { parent: g, bevel: 0.05 }); box(1.9, 0.22, 1.2, 3.6, -0.45, -16.0, M.plate, { parent: g, bevel: 0.05 });
    for (const y of [0.5, 0.36, 0.22]) box(0.6, 0.05, 0.04, 4.4, y, -16.7, M.black, { parent: g, turn: [0, 0.05, 0] });
    for (const x of [5.45, 6.35]) for (const y of [0.55, 0.05]) box(0.14, 0.07, 0.03, x, y, -16.64, M.yellow, { parent: g });
    // Fork: two rams and a hinge block, ending on the pod.
    for (const e of [0.72, -0.72]) { box(1.1, 0.34, 0.5, 7.7, 0.3 + e, -15.05, M.dark, { parent: g, bevel: 0.08 }); cylinder(0.13, 1.6, 8.7, 0.3 + e, -15.05, M.steel, 'x', { parent: g }); cylinder(0.3, 0.44, 9.6, 0.3 + e, -15.05, M.dark, 'y', { parent: g, segments: 20 }); cylinder(0.32, 0.1, 9.6, 0.3 + e, -15.05, M.plate, 'y', { parent: g, segments: 20 }); }
    box(0.7, 1.2, 0.7, 9.6, 0.3, -15.05, M.plate, { parent: g, bevel: 0.1 }); cylinder(0.26, 1.1, 9.9, 0.3, -15.05, M.dark, 'x', { parent: g }); box(0.1, 0.12, 0.1, 9.9, 0.36, -15.45, M.navRed, { parent: g });
    tube([[8.0, 0.1, -14.5], [8.6, -0.2, -14.3], [9.3, 0.1, -14.6]], 0.06, M.black, { parent: g });
    // Hinge brackets of the four nacelles.
    for (const e of [1, -1]) { const py = 0.3 + 2.47 * e; bar([5.6, 0.3 + 0.5 * e, -15.1], [7.35, py - 0.1 * e, -15.1], 1.6, 0.42, M.dark, { parent: g }); bar([5.0, 0.3 + 0.5 * e, -14.2], [7.2, py - 0.2 * e, -14.2], 0.22, 0.22, M.steel, { parent: g }); cylinder(0.3, 3.0, 7.43, py, -15.1, M.plate, 'z', { parent: g, segments: 20 }); }
    // Front axles.
    cylinder(0.5, 1.5, 4.7, -1.62, 12.6, M.steel, 'x', { parent: g, segments: 26 }); lathe([[0.62, -0.2], [0.72, -0.1], [0.72, 0.1], [0.62, 0.2]], 4.15, -1.62, 12.6, M.dark, 'x', { parent: g, segments: 26 }); box(1.4, 1.5, 1.6, 3.6, -1.62, 12.6, M.dark, { parent: g, bevel: 0.15 });
  });

  // MARK: Side engine pods: two mouths stacked behind a bent armour plate, hood at one end
  /** `dir` = +1 when the hood is ahead (front pods). Local x = 0 on the turning axis, `out` = the outer face. */
  const enginePod = (name, s, [x, y, z], out, dir, q, material, zEnd) => {
    const node = group(name, x * s, y, z), g = mirrored(s, 1, node), p = { parent: g };
    const Z = (m) => zEnd - z - m * q * dir; // m = metres from the hood end
    const span = (a, b) => [Math.min(Z(a), Z(b)), Math.max(Z(a), Z(b))];
    const prof = (h, lip, flat) => softened([[-lip, h], [-lip * 0.55, h - 0.14], [0, flat], [0, -flat], [-lip * 0.55, -h + 0.14], [-lip, -h]].map(([a, b]) => [out + a * q, b * q]), 0.16);
    bent(prof(2.61, 1.44, 1.72), ...span(2.75, 6.92), 0.2, material, g); bent(prof(2.61, 1.44, 1.72), ...span(6.97, 7.6), 0.2, material, g);
    // Hood: taller plate with flaps, a lighter lip round its mouth.
    bent(prof(1.86, 0.45, 1.66).map(([a, b]) => [a + 0.05, b]), ...span(0.3, 2.62), 0.24, material, g); bent(prof(2.86, 1.6, 1.8), ...span(0.85, 2.55), 0.18, material, g);
    bent(prof(2.5, 1.35, 1.66).map(([a, b]) => [a - 0.02, b]), ...span(0.0, 0.34), 0.3, material, g);
    bent(prof(2.4, 1.3, 1.6).map(([a, b]) => [a - 0.22, b]), ...span(0.4, 7.3), 0.12, M.black, g);
    // Radiator between the two halves of the plate.
    box(0.06, 1.1 * q, 4.12 * q, out + 0.02, 0, (Z(2.78) + Z(6.88)) / 2, M.black, p);
    for (let i = 0; i < 6; i++) box(0.09, 0.1 * q, 4.1 * q, out + 0.05, (i - 2.5) * 0.18 * q, (Z(2.78) + Z(6.88)) / 2, M.dark, p);
    for (const e of [1, -1]) {
      box(0.05, 0.07, 1.0 * q, out + 0.03, 0.98 * e * q, Z(4.8), M.black, p); box(0.05, 0.05, 0.34, out + 0.03, 1.32 * e * q, Z(1.6), M.black, p);
      for (const m of [0.55, 2.2]) box(0.05, 1.0 * q, 0.06, out + 0.07, 0.62 * e * q, Z(m), M.dark, p);
      for (const m of [1.05, 2.35]) for (let i = 0; i < 3; i++) box(0.24, 0.03, 0.05, out - 1.15 * q, 2.79 * e * q, Z(m) + i * 0.09, M.black, p);
      for (let i = 0; i < 7; i++) box(0.3, 0.03, 0.05, out - 1.1 * q, 2.56 * e * q, Z(3.1) - i * 0.1 * dir, M.black, p);
      // Engine core: rounded block with a capsule mouth at each end.
      const core = (w, h, c) => rounded([[-w + c, h], [w - c, h], [w, h - c], [w, -h + c], [w - c, -h], [-w + c, -h], [-w, -h + c], [-w, h - c]], 0.12, 2).map(([a, b]) => [a + out - 1.22 * q, b + 1.12 * e * q]);
      const zf = Math.max(Z(-0.42), Z(7.95)), zb = Math.min(Z(-0.42), Z(7.95));
      skin([ringOf(core(0.52, 0.75, 0.3), zb), ringOf(core(0.68, 0.98, 0.4), zb + 0.5), ringOf(core(0.76, 1.05, 0.42), zb + 1.0), ringOf(core(0.76, 1.05, 0.42), zf - 1.0), ringOf(core(0.68, 0.98, 0.4), zf - 0.5), ringOf(core(0.52, 0.75, 0.3), zf)], M.dark, { ...p, crease: 25 });
      mouth(1.36, 0.6, out - 1.22 * q, 1.12 * e * q, zf - 0.02, false, g, [0, 0, Math.PI / 2]); mouth(1.36, 0.6, out - 1.22 * q, 1.12 * e * q, zb + 0.02, true, g, [0, Math.PI, Math.PI / 2]);
      // Pale guard frames slanting at both ends.
      for (const [m, k] of [[0.35, 1], [7.4, -1]]) { const a = Z(m), b = Z(m - 0.72 * k); for (const h of [0.42, 1.0]) tube([[out - 0.25, h * 1.7 * e * q, a], [out - 0.5, h * 1.62 * e * q, b], [out - 1.0, h * 1.4 * e * q + 0.35 * e, b]], 0.035, M.plate, { ...p, segments: 6 }); }
      cylinder(0.08, 0.3, out - 0.2, 2.0 * e * q, Z(-0.12), material === M.podD ? M.grey : M.orange, 'z', p);
      box(0.12, 0.06, 0.07, out - 1.36 * q, 2.6 * e * q, Z(3.0), M.navRed, p); box(0.05, 0.2, 0.06, out + 0.03, 1.3 * e * q, Z(0.75), M.navRed, p);
    }
    // Backing: vented wall, bracket and the big hub.
    slab([[Z(0.7), -1.9 * q], [Z(0.2), -1.2 * q], [Z(0.2), 1.2 * q], [Z(0.7), 1.9 * q], [Z(6.8), 1.9 * q], [Z(7.3), 1.2 * q], [Z(7.3), -1.2 * q], [Z(6.8), -1.9 * q]], out - 2.35 * q, out - 2.0 * q, M.dark, p);
    slab([[Z(1.1), -1.5 * q], [Z(1.1), 1.5 * q], [Z(5.6), 1.5 * q], [Z(6.2), 0.9 * q], [Z(6.2), -0.9 * q], [Z(5.6), -1.5 * q]], out - 2.6 * q, out - 2.3 * q, M.grey, p);
    for (const e of [1, -1]) { for (let i = 0; i < 12; i++) box(0.1, 0.12, 0.07, out - 2.45 * q, 1.52 * e * q, Z(2.6 + i * 0.11), i % 2 ? M.plate : M.black, p); for (const m of [1.9, 5.0]) box(0.1, 0.04, 0.28, out - 2.12 * q, 1.93 * e * q, Z(m), M.yellow, p); vent(0.3, 0.7, out - 2.62 * q, 0.9 * e * q, Z(4.8), 6, g, 'x', -1); }
    const hub = out - 2.6 * q;
    slab([[1.25, -0.7], [1.25, 0.7], [-1.0, 0.95], [-1.9, 0.5], [-1.9, -0.5], [-1.0, -0.95]], hub - 0.42, hub + 0.05, M.dark, p); cylinder(0.62, 0.3, hub - 0.45, 0, 0, M.grey, 'x', { ...p, segments: 28 });
    for (const e of [1, -1]) { lathe([[0, 0.24], [0.18, 0.24], [0.2, 0.18], [0.34, 0.18], [0.42, 0.12], [0.42, -0.12], [0.34, -0.2], [0, -0.2]], hub - 0.18, 0.86 * e, 0, M.dark, 'y', { ...p, segments: 26 }); lathe([[0.21, 0.23], [0.21, 0.27], [0.27, 0.27], [0.27, 0.2]], hub - 0.18, 0.86 * e, 0, M.steel, 'y', { ...p, segments: 22 }); }
    return node;
  };
  for (const s of [1, -1]) {
    const n = s > 0 ? 'R' : 'L';
    enginePod(`EnginePod${n}F`, s, [5.4, -1.62, 12.6], 2.69, 1, 1, M.podO, 15.6);
    enginePod(`EnginePod${n}B`, s, [10.2, 0.3, -15.05], 3.2, -1, 1.08, M.podD, -19.35);
  }

  // MARK: Main nacelles, built lying flat (landed), turned into an X for flight
  const nacelle = (t, s) => {
    const node = group(`Nacelle${t > 0 ? 'Top' : 'Bottom'}${s > 0 ? 'R' : 'L'}`, 7.43 * s, 0.3 + 2.47 * t, 0);
    node.rotation.z = 60 * RAD * s * t;
    const g = mirrored(s, t, node), p = { parent: g };
    g.position.set(0.77 * s, 0.83 * t, 0); // from the hinge to the middle of the nacelle
    // x outward along the long side of its section, +y the side with the service panels.
    const rect = (x0, x1, y0, y1, c, z, r = 0.12) => rounded([[x0 + c, y1], [x1 - c, y1], [x1, y1 - c], [x1, y0 + c], [x1 - c, y0], [x0 + c, y0], [x0, y0 + c], [x0, y1 - c]], r, 2).map(([a, b]) => [a, b, z]);
    // Dark forward body: a fat outer lobe, and the thinner slab beside it.
    skin([rect(0.35, 2.3, -1.12, 1.12, 0.35, -9.62), rect(0.12, 2.5, -1.36, 1.36, 0.4, -9.85), rect(0.12, 2.55, -1.38, 1.38, 0.4, -12.0), rect(0.16, 2.35, -1.22, 1.22, 0.4, -13.0), rect(0.16, 2.3, -1.2, 1.2, 0.4, -14.6)], M.cowl, { ...p, crease: 25 });
    skin([rect(-2.25, 0.4, -0.86, 0.86, 0.3, -9.15), rect(-2.4, 0.5, -1.05, 1.05, 0.34, -9.4), rect(-2.42, 0.5, -1.08, 1.08, 0.34, -10.4), rect(-2.42, 0.6, -1.12, 1.12, 0.34, -13.6), rect(-2.3, 0.6, -1.0, 1.0, 0.3, -14.2)], M.cowl, { ...p, crease: 25 });
    // Intake face: louvred box, capsule scoop, grille on the lobe.
    skin([rect(-1.7, 0.1, -0.62, 0.62, 0.1, -9.3, 0.05), rect(-1.7, 0.1, -0.62, 0.62, 0.1, -9.05, 0.05), rect(-1.6, 0.0, -0.52, 0.52, 0.08, -9.02, 0.05), rect(-1.56, -0.04, -0.48, 0.48, 0.08, -9.14, 0.05)], M.grey, { ...p, crease: 25, caps: [false, false] });
    box(1.6, 1.0, 0.04, -0.8, 0, -9.12, M.black, p); for (let i = 0; i < 7; i++) box(1.5, 0.05, 0.12, -0.8, (i - 3) * 0.135, -9.07, M.dark, { ...p, turn: [0.5, 0, 0] });
    mouth(1.5, 0.46, 1.95, 0, -9.66, false, g, [0, 0, Math.PI / 2]); mouth(1.35, 0.44, 0.85, 0.1, -9.66, false, g, [0, 0, Math.PI / 2]);
    // Orange cowl, chamfered, with prongs reaching over the dark body; aft collar.
    skin([rect(-2.28, 2.3, -1.2, 1.14, 0.25, -13.85), rect(-2.44, 2.44, -1.32, 1.2, 0.3, -14.35), rect(-2.44, 2.46, -1.34, 1.2, 0.3, -20.1), rect(-2.36, 2.3, -1.24, 1.12, 0.3, -20.55)], M.cowl, { ...p, crease: 22 });
    skin([rect(-2.5, 2.2, -1.36, 1.3, 0.3, -20.5), rect(-2.6, 2.32, -1.42, 1.38, 0.3, -20.62), rect(-2.6, 2.32, -1.42, 1.38, 0.3, -21.45), rect(-2.52, 2.26, -1.36, 1.3, 0.3, -21.55)], M.cowl, { ...p, crease: 22 });
    skin([rect(1.4, 2.3, -1.12, 1.05, 0.3, -20.4), rect(1.4, 2.34, -1.14, 1.08, 0.3, -21.3), rect(1.45, 2.26, -1.06, 1.0, 0.3, -21.42)], M.cowl, { ...p, crease: 22 });
    for (const y of [0.72, -0.78]) slab([[-13.1, 0], [-13.3, 0.12], [-14.6, 0.16], [-14.6, -0.16], [-13.3, -0.12]].map(([z, d]) => [z, y + d]), 2.24, 2.52, M.orange, p);
    for (const x of [1.95, 0.6]) slab([[-13.0, -1.12], [-13.4, -1.4], [-14.7, -1.42], [-14.7, -1.12]], x - 0.16, x + 0.16, M.orange, p);
    // Exhaust end: grey bezel, black well, two lit capsules and a grille.
    skin([rect(-2.42, 2.24, -1.12, 1.06, 0.4, -21.3), rect(-2.42, 2.24, -1.12, 1.06, 0.4, -21.78), rect(-2.34, 2.16, -1.04, 0.98, 0.38, -21.84), rect(-2.2, 1.62, -0.9, 0.84, 0.34, -21.84), rect(-2.14, 1.56, -0.84, 0.78, 0.32, -21.55)], M.grey, { ...p, crease: 25, caps: [false, false] });
    skin([rect(-2.16, 1.58, -0.86, 0.8, 0.32, -21.5), rect(-2.16, 1.58, -0.86, 0.8, 0.32, -21.6)], M.black, { ...p, crease: 25 });
    skin([rect(-2.0, 1.42, -0.68, 0.62, 0.28, -21.56), rect(-2.0, 1.42, -0.68, 0.62, 0.28, -21.72), rect(-1.94, 1.36, -0.62, 0.56, 0.26, -21.76)], M.plate, { ...p, crease: 25 });
    for (const x of [-1.24, 0.66]) mouth(1.36, 0.66, x, -0.03, -21.74, true, g, [0, Math.PI, 0]);
    for (let i = 0; i < 9; i++) box(0.3, 0.05, 0.05, 1.89, (i - 4) * 0.15 - 0.03, -21.86, M.black, p); box(0.4, 1.45, 0.03, 1.89, -0.03, -21.83, M.dark, p);
    // Chamfer strip with its dark insert, on the lower outer edge.
    slab([[-13.9, -0.62], [-14.7, -1.36], [-20.1, -1.36], [-20.3, -1.1], [-20.1, -0.98], [-14.9, -0.98]], 2.36, 2.5, M.dark, p);
    // Outer end: raised cover, edge beads.
    box(0.06, 1.55, 2.0, 2.47, -0.02, -16.1, M.orange, { ...p, bevel: 0.03 }); for (let j = 0; j < 3; j++) for (let i = 0; i < 13; i++) box(0.03, 0.4, 0.06, 2.51, 0.5 - j * 0.52, -15.25 - i * 0.142, M.black, p);
    for (const y of [1.02, -0.92]) for (const z of [-15.2, -17.2, -19.2]) box(0.05, 0.06, 0.7, 2.47, y, z, M.orange, p);
    box(0.06, 0.4, 0.08, 2.4, -0.1, -20.9, M.black, p); box(0.06, 0.4, 0.08, 2.4, -0.1, -21.05, M.black, p);
    // Under side: ledges, combed vent, square ports.
    box(4.0, 0.16, 0.5, -0.1, -1.36, -14.4, M.orange, { ...p, bevel: 0.05 }); box(1.7, 0.14, 2.6, 0.85, -1.38, -16.2, M.orange, { ...p, bevel: 0.05 }); box(1.5, 0.12, 2.6, -1.25, -1.37, -16.2, M.orange, { ...p, bevel: 0.05 });
    for (let i = 0; i < 20; i++) box(0.22, 0.04, 0.055, 0.95, -1.465, -15.1 - i * 0.115, M.black, p);
    box(0.5, 0.1, 1.2, 0.0, -1.38, -18.0, M.orange, { ...p, bevel: 0.03 }); box(0.9, 0.08, 0.5, 1.5, -1.36, -19.2, M.dark, p); for (let i = 0; i < 6; i++) box(0.5, 0.05, 0.04, 1.7, -1.42, -19.02 - i * 0.07, M.black, p);
    box(0.8, 0.12, 0.3, -1.2, -1.36, -19.5, M.orange, p); box(0.6, 0.2, 0.9, 1.7, -1.15, -13.3, M.dark, { ...p, bevel: 0.06 });
    for (let i = 0; i < 5; i++) box(0.05, 0.03, 0.42, 1.0 + i * 0.12, -1.4, -10.9, M.black, p); for (const x of [0.5, 1.9]) box(0.24, 0.04, 0.12, x, -1.4, -11.2, M.black, p); box(0.18, 0.02, 0.18, 1.62, -1.4, -11.7, M.yellow, p);
    for (let i = 0; i < 8; i++) box(0.24, 0.05, 0.05, 0.05, 1.1, -10.6 - i * 0.13, M.black, p);
    // Ram along the inner edge.
    tube([[1.62, 1.42, -20.3], [1.62, 1.46, -15.6]], 0.17, M.orange, { ...p, segments: 16 }); cylinder(0.2, 0.3, 1.62, 1.44, -20.35, M.orange, 'y', { ...p, segments: 18 }); cylinder(0.19, 0.16, 1.62, 1.46, -15.55, M.dark, 'z', { ...p, segments: 16 });
    tube([[1.62, 1.46, -15.6], [1.62, 1.44, -14.4], [1.2, 1.3, -13.2], [1.1, 1.1, -12.4]], 0.075, M.steel, { ...p, bend: 0.5 });
    if (t > 0) {
      // Service panels between two dark rails.
      for (const x of [1.18, -2.22]) box(0.12, 0.2, 5.8, x, 1.24, -17.3, M.dark, { ...p, bevel: 0.03 });
      box(2.5, 0.14, 3.0, -0.55, 1.24, -16.0, M.cowl, { ...p, bevel: 0.05 }); for (const z of [-14.4, -17.55]) box(2.7, 0.2, 0.14, -0.55, 1.26, z, M.dark, { ...p, bevel: 0.03 });
      box(0.4, 0.14, 2.7, 0.75, 1.32, -16.0, M.orange, { ...p, bevel: 0.05 }); for (let i = 0; i < 20; i++) box(0.14, 0.03, 0.06, 0.6, 1.4, -14.85 - i * 0.12, M.black, p);
      box(2.6, 0.12, 0.7, -0.55, 1.22, -18.3, M.orange, { ...p, bevel: 0.04 }); box(2.4, 0.1, 0.8, -0.55, 1.2, -19.42, M.cowl, { ...p, bevel: 0.04 }); box(2.0, 0.08, 0.3, -0.5, 1.2, -20.25, M.dark, p);
      for (const z of [-15.3, -16.7]) box(0.12, 0.08, 0.2, -1.7, 1.33, z, M.dark, p);
      box(0.24, 0.3, 3.5, -2.45, 0.5, -12.4, M.dark, { ...p, bevel: 0.06 });
    } else {
      // Gear housing: long grey box with doors, on the side that ends up underneath.
      skin([rect(-1.7, 1.0, 0.9, 1.9, 0.3, -10.0), rect(-1.95, 1.25, 0.9, 2.5, 0.45, -10.5), rect(-1.95, 1.25, 0.9, 2.62, 0.45, -11.2), rect(-1.95, 1.25, 0.9, 2.62, 0.45, -19.6), rect(-1.7, 1.05, 0.9, 2.0, 0.4, -21.3)], M.grey, { ...p, crease: 25 });
      box(2.1, 0.1, 7.6, -0.35, 2.64, -15.3, M.dark, { ...p, bevel: 0.03 }); box(0.05, 0.05, 7.4, -0.35, 2.7, -15.3, M.black, p); for (const x of [-0.95, 0.25]) box(0.06, 0.04, 6.8, x, 2.7, -15.3, M.plate, p);
      for (const z of [-11.9, -18.9]) for (const x of [-1.62, 1.0]) for (const k of [-0.22, 0.22]) slab([[z + k + 0.09, 2.2], [z + k + 0.09, 2.78], [z + k - 0.09, 2.78], [z + k - 0.09, 2.2]], x - 0.24, x + 0.24, M.dark, p);
      for (const z of [-11.9, -18.9]) for (const x of [-1.15, 0.5]) box(0.12, 0.03, 0.42, x, 2.7, z, M.yellow, p);
      for (const z of [-16.4, -18.2]) { box(0.05, 0.32, 1.5, 1.27, 1.7, z, M.black, p); for (const y of [1.6, 1.7, 1.8]) box(0.05, 0.04, 1.45, 1.29, y, z, M.dark, p); }
      for (let i = 0; i < 7; i++) box(0.05, 0.6, 0.12, -1.2 + i * 0.32, 2.12, -21.0, M.black, { ...p, turn: [0.95, 0, 0] });
    }
    return node;
  };
  for (const s of [1, -1]) for (const t of [1, -1]) nacelle(t, s);

  // MARK: Landing gear, all four feet on one ground level
  const ground = -8.6;
  const leg = (name, x, y, z, length, k, parent) => {
    const g = group(name, x, y, z, parent), p = { parent: g };
    box(0.62 * k, length * 0.55, 0.5 * k, 0, -length * 0.27, 0, M.dark, { ...p, bevel: 0.06 }); box(0.4 * k, length * 0.42, 0.06, 0, -length * 0.27, 0.27 * k, M.grey, p); box(0.3, 0.05, 0.02, 0, -length * 0.36, 0.31 * k, M.yellow, p);
    for (const e of [-1, 1]) { cylinder(0.1 * k, length * 0.6, 0.17 * k * e, -length * 0.62, 0, M.steel, 'y', { ...p, segments: 14 }); bar([0.24 * k * e, -length * 0.4, -0.2 * k], [0.24 * k * e, -length + 0.3, -0.38 * k], 0.09 * k, 0.09 * k, M.plate, p); }
    cylinder(0.14 * k, 0.8 * k, 0, -length + 0.36, 0, M.grey, 'x', { ...p, segments: 16 });
    box(0.8 * k, 0.16, 0.95 * k, 0, -length + 0.24, 0, M.grey, { ...p, bevel: 0.05 }); for (const e of [-1, 1]) box(0.44 * k, 0.16, 1.15 * k, 0.26 * k * e, -length + 0.08, 0, M.plate, { ...p, bevel: 0.05 });
    return g;
  };
  const legs = [];
  for (const s of [1, -1]) {
    const n = s > 0 ? 'R' : 'L', carrier = root.getObjectByName(`NacelleBottom${n}`);
    legs.push(leg(`Gear_${n}F`, 0.64 * s, -6.3, 6.75, -6.3 - ground, 0.95, root), leg(`Gear_${n}B`, 0.42 * s, -2.75, -17.3, carrier.position.y - 2.75 - ground, 1.15, carrier));
  }
  for (const l of legs) l.rotation.x = -Math.PI / 2;

  // MARK: Bake
  const boxMap = (p, n) => { const [x, y, z] = n.map(Math.abs); return y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]; };
  const pods = [1, 2, 3, 4].flatMap((i) => [`OrePodR${i}`, `OrePodL${i}`]);
  const moving = ['SideR', 'SideL', ...pods, 'Ramp', 'RampPlatform', ...legs.map((l) => l.name), ...['R', 'L', 'Belly'].flatMap((n) => [`MiningArm${n}`, `MiningHead${n}`]), ...['RF', 'LF', 'RB', 'LB'].map((n) => `EnginePod${n}`), 'NacelleTopR', 'NacelleTopL', 'NacelleBottomR', 'NacelleBottomL'];
  bake(THREE, root, {
    moving,
    share: { SideL: 'SideR', ...Object.fromEntries(pods.filter((n) => n !== 'OrePodR2').map((n) => [n, 'OrePodR2'])), MiningArmL: 'MiningArmR', MiningArmBelly: 'MiningArmR', MiningHeadL: 'MiningHeadR', MiningHeadBelly: 'MiningHeadR', Gear_LF: 'Gear_RF', Gear_LB: 'Gear_RB', EnginePodLF: 'EnginePodRF', EnginePodLB: 'EnginePodRB', NacelleTopL: 'NacelleTopR', NacelleBottomL: 'NacelleBottomR' },
    keep: (x, y, z) => Math.abs(x) < 2.6 && y > -4.8 && y < -1.9 && z > -8.6 && z < -6.2, // the elevator well
    noShadow: ['Glass', 'Lamp', 'Screen', 'NavRed', 'NavGreen', 'NavWhite', 'EngineGlow', 'LaserLens'],
    maxEdge: 2.6,
    uv: (material, p, n) => {
      const l = Math.hypot(...n) || 1, [nx, ny, nz] = n.map((v) => v / l), a = Math.abs(p[0]);
      switch (material.name) {
        case 'Hull': return ny > 0.35 ? sheetUV('roof', p[2], a) : sheetUV('roof', p[2], 7.5);
        case 'Spine': return ny > 0.35 ? sheetUV('spine', p[2], a) : sheetUV('spine', p[2], 2.95);
        case 'Armor': return Math.abs(nz) > 0.75 ? sheetUV('armor', p[2] > 0 ? 5.55 : -8.3, 0.9) : nx * p[0] < 0 && Math.abs(nx) > 0.2 ? sheetUV('armor', 5.25, 1.3) : sheetUV('armor', p[2], p[1]);
        case 'PodOrange': return Math.abs(nz) > 0.75 ? sheetUV('podOrange', 11, -2.9) : sheetUV('podOrange', p[2], p[1]);
        case 'PodGrey': return Math.abs(nz) > 0.75 ? sheetUV('podDark', -5, -1.6) : sheetUV('podDark', -(p[2] + 19.35), p[1]);
        case 'Cowl': {
          // Back to the axes of the nacelle lying flat.
          const s = Math.sign(p[0]), t = p[1] > 0.3 ? 1 : -1, c = Math.cos(60 * RAD), k = Math.sin(60 * RAD);
          const turn = (u, v) => [u * c + v * k, -u * k + v * c];
          const [x, y] = turn(p[0] * s - 7.43, (p[1] - 0.3 - 2.47 * t) * t), [mx, my] = turn(nx * s, ny * t);
          if (Math.abs(nz) > 0.75) return sheetUV('cowlEnd', p[2] > -14 ? -10 : -19, 1.4);
          if (Math.abs(mx) > 0.72) return mx > 0 ? sheetUV('cowlEnd', p[2], y - 0.83) : sheetUV('cowlEnd', p[2] > -13.9 ? -10 : -19, 1.4);
          return sheetUV(my > 0 ? 'cowlIn' : 'cowlOut', p[2], x - 0.77);
        }
        default: return boxMap(p, n);
      }
    },
  });
  // The left flank and engines reuse the shapes of the right ones, mirrored.
  for (const n of ['SideL', 'EnginePodLF', 'EnginePodLB', 'NacelleTopL', 'NacelleBottomL']) for (const m of root.getObjectByName(n).children) if (m.isMesh) m.scale.x *= -1;

  // MARK: Signs, laid on last so that both flanks read the right way round
  const signs = new THREE.MeshStandardMaterial({ name: 'Sign', map: paintSigns(THREE), transparent: true, alphaTest: 0.4, metalness: 0.1, roughness: 0.6 });
  const label = (name, sign, width, x, y, z, parent = root, turn = null) => {
    const [px, py, w, h] = SIGNS[sign], g = new THREE.PlaneGeometry(width, (width * h) / w), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (px + uv.getX(i) * w) / 512, 1 - (py + (1 - uv.getY(i)) * h) / 256);
    const m = new THREE.Mesh(g, signs);
    m.name = name; m.position.set(x, y, z); m.rotation.set(...(turn ?? [0, (Math.sign(x) * Math.PI) / 2, 0])); parent.add(m);
  };
  for (const s of [1, -1]) {
    const n = s > 0 ? 'R' : 'L';
    label(`Number${n}`, 'number', 2.66, 11.275 * s, -1.7, -1.15);
    for (const y of [0.36, -1.88]) label(`Warn${n}${y > 0}`, 'danger', 1.1, 11.265 * s, y + 0.0, -7.0);
    label(`Call${n}F`, 'call', 1.4, 2.76 * s, 1.36, -0.66, root.getObjectByName(`EnginePod${n}F`));
    label(`Call${n}B`, 'call', 1.9, 3.27 * s, -1.25, -13.6 + 15.05, root.getObjectByName(`EnginePod${n}B`));
    label(`Beam${n}`, 'danger', 1.3, 5.9 * s, 0.3, -16.74, root, [0, Math.PI, 0]);
    label(`Rail${n}`, 'lift', 0.7, 2.79 * s, 4.42, -7.95);
    // Position light at the outer corner of the rear pod: red to port, green to starboard.
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6), s > 0 ? M.navRed : M.navGreen);
    lamp.material.vertexColors = false; lamp.name = `Position${n}`; lamp.position.set(1.62 * s, 3.1, -2.7); root.getObjectByName(`EnginePod${n}B`).add(lamp);
  }
  return root;
}
