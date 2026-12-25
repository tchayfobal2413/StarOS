// Original Drake Cutlass Black, modelled by hand from public reference views (top, below, side,
// front, rear, isometric and landed renders on the Star Citizen Wiki). No game asset is used:
// shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 37.5 × 26.4 × 11.2 m.
// Named nodes for the app: "Ramp" (the sloped rear cargo ramp, hinged at its forward lower edge:
// turning −X drops its aft end to the ground, the hold is behind it), "Gear_RF/LF" (twin nose legs,
// folded forward = as stored, turning +X lowers them, with their "_Foot") and "Gear_RB/LB" with their "_Shin" and "_Foot"
// (rear legs folded in their housings, unfolding about Z). The nacelles do not turn on landing.
// Materials named "EngineGlow" light up with engine power.
//
// The same ship gives the other versions (buildCutlassRed, Blue, Steel). They differ from the Black by
// their paint and by a few parts: Red (ambulance): radar dome instead of the turret, round docking hatches,
// flat shoulders; Blue (police): bubble canopy, round hatches, light bars; Steel (dropship): two guns at
// each side door and a tail turret.

import { detailKit, bake, curve, rounded, smooth, clamp } from '../asgard/detail.js';
import { panelTexture } from '../asgard/asgard.js';

// Measures taken in pixels on the 1920 px wide straight views, corrected for their slight perspective.
// Above: 36.1 px a metre along, 36.9 across, axis at 540; side: 44.5 px a metre on the centre plane.
/** From above: (pixel along, pixels off the axis, height) → [x, z]. */
const T = (px, d, y = 0) => { const m = 190 / (190 - y); return [d / (36.9 * m), (960 - px) / (36.1 * m) - 0.15]; };
/** From the side: (pixel along, pixel down, metres off the axis) → [z, y]. */
const S = (px, py, x = 0) => { const m = 1 + 0.0052 * x; return [(960 - px) / (44.5 * m) + 0.85, (540 - py) / (44.5 * m)]; };

const POD = 10.95; // nacelle axis, metres off the centre line
const GROUND = -5.8;

// MARK: - Markings: one drawn sheet. Half the ship from above, its body from the side, then the wing
// panels and nacelles from the side.

const SHEET = 2048;
const K = 53.6;
const FRONT = 19;
const sheet = (px, py) => [px / SHEET, 1 - py / SHEET];
const sheetTop = (x, z) => sheet((FRONT - z) * K, Math.abs(x) * K);
const sheetBody = (y, z) => sheet((FRONT - z) * K, (13.5 + 5.7 - y) * K);
const sheetOuter = (y, z) => sheet((FRONT - z) * K, (25.2 + 5.6 - y) * K);

/** Paint of the other versions. `base`: hull, `accent`: spine, wings and nacelles, `band`: rings around them. */
const LOOKS = {
  red: { base: '#535b5f', accent: '#b83a18', band: '#eeeeec', grey: 0x565e62, frame: 0x4c5357, belly: 0x565e62, pale: 0xb9bcbc, stripe: true },
  blue: { base: '#8d909d', accent: '#1a2c58', band: '#eeeeec', grey: 0x7f828e, frame: 0x26282c, belly: 0x7a7d86, pale: 0xb4b7bd },
  steel: { base: '#4a4b4f', accent: '#54555a', band: null, grey: 0x434448, frame: 0x34363a, belly: 0x77745a, pale: 0x86888c, metal: 0.6 },
};

function hullSheet(THREE, look) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  let seed = 11;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, SHEET, SHEET);
  const LINE = 'rgba(12,13,15,0.8)';
  // The dark bands of the Black are only faint tints under the other paints.
  const [BLACK, DARK, LIGHT] = look ? ['rgba(0,0,0,0.2)', 'rgba(0,0,0,0.12)', 'rgba(255,255,255,0.1)'] : ['#26272a', '#68686b', '#fff'];
  let place;
  const path = (p, close) => { g.beginPath(); p.forEach((q, i) => { const [x, y] = place(...q); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); if (close) g.closePath(); };
  const line = (p, w = 1.5, c = LINE, close = false) => { path(p, close); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const fill = (p, c) => { path(p, true); g.fillStyle = c; g.fill(); };
  const dot = (p, r = 1.6, c = LINE) => { const [x, y] = place(...p); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); };
  const rivets = (p, step = 0.28, r = 1.1) => p.slice(1).forEach((q, i) => {
    const a = p[i], n = Math.max(1, Math.round(Math.hypot(q[0] - a[0], q[1] - a[1]) / step));
    for (let k = 0; k <= n; k++) dot([a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n], r, 'rgba(12,13,15,0.55)');
  });
  const rect = (a, b, w, h, c, stroke) => { const p = [[a - w / 2, b - h / 2], [a + w / 2, b - h / 2], [a + w / 2, b + h / 2], [a - w / 2, b + h / 2]]; if (c) fill(p, c); if (stroke) line(p, 1.2, stroke, true); };
  /** The small thruster plates: a dark square, a round hole, amber marks. */
  const port = (a, b, s = 0.36) => { rect(a, b, s * 2, s * 2, '#8d8e90', LINE); dot([a, b], s * K * 0.42, '#111'); rect(a, b + s * 0.75, s * 0.8, s * 0.2, '#f2f2f2'); dot([a + s * 0.75, b], 2, '#e59a2a'); dot([a - s * 0.75, b], 2, '#d8472e'); };
  const tones = (z0, z1, v0, v1, n) => { for (let i = 0; i < n; i++) { const a = z0 + rnd() * (z1 - z0), b = v0 + rnd() * (v1 - v0); rect(a, b, 0.4 + rnd() * 2.2, 0.3 + rnd() * 1.3, `rgba(20,22,26,${0.02 + rnd() * 0.05})`); } };

  // From above: (z, |x|).
  place = (z, x) => [(FRONT - z) * K, x * K];
  if (look) {
    const { base, accent, band } = look;
    g.fillStyle = accent; g.fillRect(0, 0, SHEET, 13.4 * K);
    fill([[13.3, 1.5], [3.5, 5.41], [-8, 5.41], [3.7, 2.45], [6.3, 2.05], [11, 1.95]], base); // deck of the hold
    fill([[-5.4, 5.45], [-9, 5.45], [-15, 5.45], [-15.6, 1.72], [-13.1, 1.72], [-13.1, 5.45]], base);
    if (band) {
      for (const [z0, z1] of [[11.05, 10.75], [8.25, 6.6], [-9.9, -11.7]]) fill([[z0, -1], [z1, -1], [z1, 2.02], [z0, 2.02]], band);
      for (const z of [8.25, 6.6, -9.9, -11.7]) line([[z, 0], [z, 2]], 3, 'rgba(16,18,22,0.85)');
    }
    if (look.stripe) { fill([[3.0, 2.42], [-7.9, 5.2], [-7.9, 4.98], [3.0, 2.2]], band); fill([[-11.4, 2.2], [-12.9, 2.2], [-12.9, 5.42], [-11.9, 5.42]], band); }
    if (look === LOOKS.blue) fill([[-5.9, 1.8], [-8.0, 5.4], [-13.4, 5.4], [-13.4, 1.8]], base);
  }
  const t = (px, d, y) => { const [x, z] = T(px, d, y); return [z, x]; };
  const strip = (a, b, d0, d1, c, y) => fill([t(a, d0, y), t(b, d0, y), t(b, d1, y), t(a, d1, y)], c);
  tones(16, -18, 0, 6, 120); tones(14, 8, 2, 10, 60);
  // Spine: bands and plates.
  strip(560, 571, -2, 76, BLACK, 3);
  strip(648, 712, -2, 76, DARK, 3);
  strip(866, 960, -2, 14, BLACK, 3); strip(866, 960, 14, 34, DARK, 3); strip(866, 898, 32, 60, BLACK, 3); strip(898, 960, 36, 60, LIGHT, 3);
  strip(963, 1037, -2, 62, BLACK, 4);
  strip(1060, 1110, -2, 60, DARK, 4); strip(1099, 1113, -2, 32, BLACK, 4);
  strip(1273, 1310, -2, 62, BLACK, 4); strip(1407, 1440, -2, 62, DARK, 4);
  strip(1466, 1502, -2, 11, DARK, 4); strip(1556, 1568, -2, 10, BLACK, 4); strip(1612, 1634, -2, 12, BLACK, 4);
  for (const px of [590, 646, 715, 1037, 1056, 1116, 1185, 1312, 1375, 1480, 1540]) line([t(px, 0, 3.5), t(px, 66, 3.5)]);
  line([t(570, 1, 3), t(712, 1, 3)]); line([t(1116, 8, 4), t(1273, 8, 4)]); line([t(1310, 26, 4), t(1530, 26, 4)], 1);
  rect(...t(618, 30, 3), 0.44, 0.44, null, LINE); rect(...t(663, 8, 3), 0.4, 0.4, null, LINE); rect(...t(580, 13, 3), 0.18, 0.5, '#fff', LINE); rect(...t(1070, 15, 4), 0.5, 1.0, null, LINE);
  rivets([t(574, 60, 3), t(646, 60, 3)]); rivets([t(1120, 50, 4), t(1270, 50, 4)]);
  // Body deck.
  fill([t(540, 60), t(752, 172), t(742, 128), t(570, 62)], DARK);
  fill([t(742, 128), t(752, 178), t(740, 178), t(730, 134)], BLACK);
  strip(770, 782, 60, 200, LIGHT, 1); strip(757, 770, 60, 200, 'rgba(0,0,0,0.12)', 1); strip(803, 826, 60, 200, BLACK, 1);
  strip(828, 1022, 163, 200, BLACK, 1);
  line([t(826, 163, 1), t(1020, 163, 1), t(1034, 178, 1)]); for (const px of [870, 940, 980]) line([t(px, 100, 1), t(px, 163, 1)]); line([t(828, 130, 1), t(960, 130, 1)]);
  line([t(660, 100, 1), t(752, 60, 1)]); line([t(690, 80), t(700, 130)]);
  // Upper wedge plate.
  line([t(850, 92, 2.8), t(1240, 188, 2.8)]); line([t(934, 70, 2.8), t(1086, 142, 2.8), t(1100, 90, 2.8), t(1070, 68, 2.8), t(934, 70, 2.8)], 1.8);
  line([t(1114, 150, 2.8), t(1140, 100, 2.8), t(1106, 88, 2.8)]); line([t(1140, 100, 2.8), t(1190, 86, 2.8)]); line([t(890, 70, 2.8), t(1165, 56, 2.8)], 1);
  rivets([t(940, 74, 2.8), t(1084, 138, 2.8), t(1096, 92, 2.8), t(1066, 72, 2.8)], 0.5);
  // Shoulder boxes with their dark roof plates.
  const roof = [[1253, 176], [1415, 176], [1415, 60], [1258, 60], [1243, 78]].map(([a, b]) => t(a, b, 3.8));
  if (look) fill(roof, look.accent);
  fill(roof, DARK); fill([[1253, 176], [1415, 176], [1415, 152], [1250, 152]].map(([a, b]) => t(a, b, 3.8)), BLACK); line(roof, 3.5, BLACK, true);
  fill([[1415, 176], [1427, 176], [1440, 60], [1418, 60]].map(([a, b]) => t(a, b, 3.8)), 'rgba(0,0,0,0.3)');
  line([t(1250, 118, 3.8), t(1415, 118, 3.8)], 1); line([t(1340, 60, 3.8), t(1340, 176, 3.8)], 1); line([t(1170, 60, 3.8), t(1240, 188, 3.8)], 2.5);
  rivets([t(1236, 192, 3.8), t(1420, 192, 3.8), t(1444, 58, 3.8)], 0.42);
  // Forward wings: black band, thruster plates, panel lines.
  fill([[505, 72], [505, 345], [571, 345], [571, 72]].map(([a, b]) => t(a, b, -0.3)), BLACK);
  for (const d of [118, 170, 254]) line([t(505, d), t(571, d)], 1.2, 'rgba(120,122,126,0.7)');
  port(...t(538, 233), 0.36);
  for (const d of [92, 163, 255, 290]) line([t(420, d), t(505, d)]); line([t(440, 163), t(470, 230), t(462, 290)], 1); line([t(500, 95), t(466, 160), t(432, 95)], 1); line([t(571, 168), t(600, 168)]); line([t(571, 300), t(612, 312)]); line([t(571, 232), t(614, 120)], 1.6); rivets([t(576, 232), t(618, 122)], 0.35); rivets([t(500, 90), t(428, 90)], 0.4);
  // Nacelles.
  const n = (px, d) => { const [z] = t(px, 0, 4); return [z, POD + d / 37.4]; };
  const pod = (p, c) => fill(p.map((q) => n(...q)), c);
  pod([[1329, -90], [1365, -90], [1365, 90], [1329, 90]], look?.band ?? BLACK);
  pod([[1066, -9.5], [1090, -9.5], [1090, -1], [1066, -1]], '#b02622'); pod([[1066, 9.5], [1090, 9.5], [1090, 1], [1066, 1]], '#b02622');
  for (const d of [-22, 22]) line([n(1210, d * 1.25), n(1329, d * 1.8)], 1);
  line([n(1365, 0), n(1434, 0)], 1); line([n(1310, -20), n(1310, 20), n(1329, 20)], 1); line([n(1310, -20), n(1329, -20)], 1);
  for (const e of [-1, 1]) { line([n(1116, 62 * e), n(1142, 34 * e), n(1160, 34 * e)], 1); line([n(1146, 86 * e), n(1132, 56 * e)], 1); line([n(1392, 0), n(1392, 60 * e)], 1); rivets([n(1370, 60 * e), n(1430, 50 * e)], 0.4); rivets([n(1322, 0), n(1322, 66 * e)], 0.4); }
  rect(...n(1190, 3), 0.28, 0.18, '#b7bac0', '#b02622'); dot(n(1300, -40), 2); dot(n(1284, 44), 2);
  // Pylons.
  port(...t(1187, 264, 2.8), 0.34); line([t(1220, 216, 2.8), t(1220, 312, 2.8)]); line([t(1318, 216, 2.8), t(1318, 312, 2.8)]); line([t(1150, 292, 2.8), t(1220, 292, 2.8)]);
  dot(t(1363, 260, 2.8), 7, '#1a1a1c'); fill([t(1385, 216, 2.8), t(1410, 216, 2.8), t(1410, 262, 2.8), t(1370, 262, 2.8)], DARK);

  // Body from the side: (z, y).
  place = (z, y) => [(FRONT - z) * K, (13.5 + 5.7 - y) * K];
  if (look) {
    const { base, accent, band } = look;
    g.fillStyle = accent; g.fillRect(0, 13.4 * K, SHEET, 11.6 * K);
    fill([[13.3, 0.72], [-15.5, 0.72], [-15.5, -5.7], [11.2, -5.7], [11.2, -1.2], [13.3, -1.2]], base);
    if (band) for (const [z0, z1] of [[8.25, 6.6], [-9.9, -11.7]]) { fill([[z0, 0.9], [z1, 0.9], [z1, 5.7], [z0, 5.7]], band); for (const z of [z0, z1]) line([[z, 0.9], [z, 5.7]], 3, 'rgba(16,18,22,0.85)'); }
    if (band) fill([[16.95, -2.75], [16.35, -2.75], [16.35, -2.1], [16.95, -2.1]], '#d8d21e');
  }
  const s = (px, py) => S(px, py, 1.9);
  tones(17, -18, -4, 4.5, 130);
  fill([s(637, 380), s(715, 380), s(715, 478), s(637, 460)], DARK); 
  // Bands that come down from the roof keep the places they have on the sheet from above.
  const fold = (a, b, y0, y1, c, h) => { const za = T(a, 0, h)[1], zb = T(b, 0, h)[1]; fill([[za, y0], [zb, y0], [zb, y1], [za, y1]], c); };
  fold(560, 571, 1.9, 4, BLACK, 3); fold(963, 1037, 2.95, 4.6, BLACK, 4); fold(1060, 1110, 3.2, 4.6, DARK, 4); fold(1273, 1310, 2.5, 4.6, BLACK, 4); fold(1407, 1440, 2.5, 4.6, DARK, 4);
  port(...s(676, 422), 0.34); port(...s(948, 411), 0.2); port(...s(1126, 408), 0.26);
  line([s(715, 360), s(715, 480)]); line([s(905, 380), s(905, 440)]); line([s(600, 400), s(600, 460)]); line([s(964, 360), s(964, 430)]); line([s(550, 437), s(640, 437)], 1); line([s(1113, 350), s(1113, 430)]);
  rivets([s(440, 500), s(600, 462), s(712, 478)], 0.32);
  const b = (px, py) => S(px, py, 5.4);
  line([b(700, 616), b(850, 616)], 1.2); line([b(708, 540), b(708, 660)]); rect(...b(780, 575), 2.6, 1.9, null, LINE); dot(b(822, 597), 8, '#17181a'); dot(b(822, 597), 5, '#5a5c60'); rect(...b(830, 579), 0.3, 0.12, '#ddd', LINE); rivets([b(820, 535), b(820, 575)], 0.3);
  fill([b(640, 640), b(712, 664), b(712, 690), b(560, 690)], DARK); fill([b(1110, 530), b(1130, 530), b(1130, 664), b(1110, 664)], DARK); rect(...b(1112, 594), 0.75, 2.6, null, LINE);
  line([b(1165, 530), b(1165, 690)]); rivets([b(1168, 660), b(1255, 660)], 0.3);
  // Wing panels and nacelles from the side.
  place = (z, y) => [(FRONT - z) * K, (25.2 + 5.6 - y) * K];
  const w = (px, py) => S(px, py, 10.3);
  if (look) {
    const { base, accent, band } = look;
    g.fillStyle = accent; g.fillRect(0, 25 * K, SHEET, SHEET);
    fill([w(326, 480), w(760, 480), w(760, 830), w(326, 830)], base); fill([w(243, 577), w(326, 577), w(326, 600), w(243, 600)], base);
    if (band) fill([w(640, 500), w(760, 500), w(760, 640), w(572, 690), w(572, 596), w(640, 594)], band);
  }
  tones(17, 4, -6, 1, 60); tones(-3, -14, -1, 5, 50);
  fill([w(326, 505), w(640, 505), w(640, 632), w(340, 800), w(326, 800)], DARK);
  if (!look) { fill([w(240, 577), w(326, 577), w(326, 505), w(240, 505)], '#8c8c8e'); fill([w(243, 575), w(325, 575), w(325, 600), w(243, 600)], '#a5a6a8');
  fill([w(555, 640), w(640, 632), w(640, 590), w(560, 592)], '#8f9092'); }
  const wl = (...p) => line(p.map((q) => w(...q)), 2);
  wl([326, 508], [326, 800]); wl([326, 594], [640, 594]); wl([555, 512], [555, 640], [568, 672]); wl([243, 750], [326, 750]); wl([243, 712], [326, 712]); wl([326, 700], [432, 700], [432, 745]); wl([364, 700], [364, 780]); wl([432, 512], [432, 545]); wl([555, 545], [420, 545], [352, 528], [352, 512]); wl([562, 545], [562, 535], [630, 515]); wl([640, 512], [640, 632]); wl([640, 550], [695, 550]); wl([432, 676], [480, 676], [494, 632]); wl([300, 512], [300, 575]);
  for (const x of [330, 551, 562]) rivets([w(x, 515), w(x, 590)], 0.2); rivets([w(330, 600), w(330, 790)], 0.3); rivets([w(246, 603), w(322, 603)], 0.25); rivets([w(436, 516), w(550, 516)], 0.25);
  rect(...w(282, 742), 0.75, 0.22, '#a5a6a8', LINE); dot(w(690, 590), 5, '#222'); dot(w(690, 590), 3, '#aaa'); wl([366, 773], [366, 757], [379, 766], [366, 773]);
  rect(...w(257, 791), 0.36, 0.14, '#234', LINE); for (const dx of [-0.1, 0, 0.1]) { const [z, y] = w(257, 791); dot([z + dx, y], 2, '#3dff9a'); }
  const e = (px, py) => S(px, py, 13);
  { const za = T(1329, 0, 4)[1], zb = T(1365, 0, 4)[1]; fill([[za, 1.6], [zb, 1.6], [zb, 5.5], [za, 5.5]], look?.band ?? BLACK); }
  line([e(1395, 330), e(1395, 390)]); line([e(1240, 440), e(1330, 400), e(1500, 335)], 1); line([e(1255, 408), e(1262, 425)]); rivets([e(1552, 338), e(1630, 330)], 0.3); rivets([e(1495, 318), e(1495, 345)], 0.2);
  line([e(1340, 495), e(1340, 560)]); line([e(1445, 495), e(1445, 552)]); rivets([e(1210, 520), e(1535, 500)], 0.6);
  if (look) { g.fillStyle = look.base; g.fillRect(0, SHEET - 24, 24, 24); } // this corner is the plain paint of undersides
  // Worn bare metal.
  if (look?.metal) for (let i = 0; i < 900; i++) { const x = rnd() * SHEET, y = rnd() * 1960, n = 20 + rnd() * 90; g.fillStyle = `rgba(${rnd() < 0.55 ? '10,10,12' : '190,192,196'},${0.03 + rnd() * 0.07})`; g.fillRect(x, y, n, n * (0.15 + rnd() * 0.6)); }
  // Fine grain and scratches.
  for (let i = 0; i < 500; i++) { const x = rnd() * SHEET, y = rnd() * 1950; g.strokeStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + rnd() * 0.08})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 34, y + (rnd() - 0.5) * 16); g.stroke(); }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// MARK: - The ship

export const buildCutlassBlack = (THREE) => build(THREE);
export const buildCutlassRed = (THREE) => build(THREE, 'red');
export const buildCutlassBlue = (THREE) => build(THREE, 'blue');
export const buildCutlassSteel = (THREE) => build(THREE, 'steel');

/** White word on nothing, for the flanks and the spine of the Red. */
function wordSheet(THREE, word) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 224;
  const g = canvas.getContext('2d');
  g.font = '700 236px "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f2f2f0';
  g.fillText(word, 512, 122, 1000);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function build(THREE, version) {
  const look = LOOKS[version], red = version === 'red', blue = version === 'blue', steel = version === 'steel';
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  const marks = hullSheet(THREE, look);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x50555a, { map: marks, metalness: 0.25, roughness: 0.5 }),
    pod: mat('PodWhite', 0x8b8c87, { map: marks, metalness: 0.1, roughness: 0.48 }),
    grey: mat('Grey', 0x50555a, { map: panels, metalness: 0.25, roughness: 0.52 }),
    frame: mat('Frame', 0x808384, { map: panels, metalness: 0.15, roughness: 0.5 }),
    pale: mat('Pale', 0xa3a5a2, { map: panels, metalness: 0.15, roughness: 0.5 }),
    belly: mat('Belly', 0xc9cbc7, { map: panels, metalness: 0.05, roughness: 0.5 }),
    dark: mat('Plate', 0x2e3033, { map: panels, metalness: 0.35, roughness: 0.58 }),
    black: mat('Black', 0x17181a, { metalness: 0.4, roughness: 0.62 }),
    steel: mat('Steel', 0x8e9195, { metalness: 0.85, roughness: 0.34 }),
    gun: mat('Gunmetal', 0x4b4e53, { metalness: 0.75, roughness: 0.42 }),
    ramp: mat('RampSkin', 0x3b3d41, { map: panels, metalness: 0.3, roughness: 0.6 }),
    room: mat('Room', 0x6e7175, { map: panels, roughness: 0.7 }),
    glass: mat('Glass', 0x1d1308, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.55 }),
    screen: mat('Screen', 0xffa52a, { emissive: 0xff8a10, emissiveIntensity: 1.1 }),
    heat: mat('Heat', 0xc8480f, { emissive: 0xb02c02, emissiveIntensity: 0.7 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xeaf4ff, emissiveIntensity: 1.6 }),
    amber: mat('Amber', 0xd79018, { roughness: 0.5 }),
    red: mat('Red', 0xb02622, { roughness: 0.5 }),
    orange: mat('Bulkhead', 0x9a3c16, { roughness: 0.6 }),
    glow: mat('EngineGlow', 0xff7a58, { emissive: 0xff3c1c, emissiveIntensity: 1.5 }),
    navRed: mat('NavRed', 0xd01818, { emissive: 0xff1010, emissiveIntensity: 0.9 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
  };
  if (look) {
    M.hull.color.set(0xffffff); M.pod.color.set(0xffffff);
    for (const k of ['grey', 'frame', 'belly', 'pale']) M[k].color.set(look[k]);
    if (look.metal) for (const k of ['hull', 'pod', 'grey', 'frame', 'belly']) { M[k].metalness = look.metal; M[k].roughness = 0.42; }
    M.accent = mat('Accent', look.accent, { map: panels, metalness: look.metal ?? 0.2, roughness: 0.48 });
    M.white = mat('White', 0xe4e4e0, { metalness: 0.05, roughness: 0.45 });
    if (red) M.word = mat('Word', 0xffffff, { map: wordSheet(THREE, 'RESCUE'), transparent: true, alphaTest: 0.4, metalness: 0, roughness: 0.5 });
    if (blue) M.police = mat('PoliceBlue', 0x2050ff, { emissive: 0x1a48ff, emissiveIntensity: 1.6 });
  }
  const root = new THREE.Group();
  root.name = `DrakeCutlass${version ? version[0].toUpperCase() + version.slice(1) : 'Black'}`;
  const { soup, shell, skin, loft, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');
  const flip = (points, s) => points.map(([x, ...rest]) => [x * s, ...rest]);
  /** Half outline [x, y] from the bottom to the top → whole outline. */
  const whole = (half) => [...half, ...half.map(([x, ...rest]) => [-x, ...rest]).reverse()];
  /** Turns a mesh inside out. */
  const inside = (mesh) => {
    const p = mesh.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const v = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = v; }
    return mesh;
  };
  /** Bent round pipe through points. */
  const pipe = (points, r, material, { segments = 8, bend = 0.25, parent } = {}) => {
    const v = points.map((p) => new THREE.Vector3(...p)), path = new THREE.CurvePath();
    let from = v[0];
    for (let i = 1; i < v.length; i++) {
      if (i === v.length - 1) { path.add(new THREE.LineCurve3(from, v[i])); break; }
      const a = v[i].clone().add(v[i - 1].clone().sub(v[i]).setLength(Math.min(bend, v[i].distanceTo(v[i - 1]) * 0.45)));
      const b = v[i].clone().add(v[i + 1].clone().sub(v[i]).setLength(Math.min(bend, v[i].distanceTo(v[i + 1]) * 0.45)));
      path.add(new THREE.LineCurve3(from, a)); path.add(new THREE.QuadraticBezierCurve3(a, v[i], b)); from = b;
    }
    const points2 = path.curves.flatMap((c, i) => (c.isLineCurve3 ? [c.v1, c.v2] : c.getPoints(3).slice(1, -1)));
    const n = points2.length;
    // Rings kept parallel from one point to the next.
    let u = null;
    const rings = points2.map((p, i) => {
      const d = points2[Math.min(n - 1, i + 1)].clone().sub(points2[Math.max(0, i - 1)]).normalize();
      if (!u) u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
      u.addScaledVector(d, -u.dot(d)).normalize();
      const w = new THREE.Vector3().crossVectors(d, u);
      return Array.from({ length: segments }, (_, k) => { const a = (k / segments) * Math.PI * 2; return p.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r).toArray(); });
    });
    return skin(rings, material, { crease: 50, parent });
  };
  /** Rectangular rod along a curve of points; `out(p)` is the direction its height points to. */
  const rod = (points, w, h, material, out) => {
    const v = points.map((p) => new THREE.Vector3(...p));
    return skin(v.map((p, i) => {
      const d = v[Math.min(v.length - 1, i + 1)].clone().sub(v[Math.max(0, i - 1)]).normalize();
      const u = new THREE.Vector3().crossVectors(d, out(p)).normalize(), o = new THREE.Vector3().crossVectors(u, d);
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => p.clone().addScaledVector(u, (a * w) / 2).addScaledVector(o, (b * h) / 2).toArray());
    }), material, { crease: 30 });
  };
  /** Gun pointing forward from (x, y, z), its breech. */
  const gun = (x, y, z, length, k = 1, parent) => {
    const g = group('', x, y, z, parent);
    box(0.24 * k, 0.28 * k, length * 0.4, 0, 0, 0, M.gun, { parent: g });
    box(0.16 * k, 0.14 * k, length * 0.3, 0, 0.18 * k, length * 0.02, M.black, { parent: g });
    box(0.3 * k, 0.12 * k, length * 0.16, 0, -0.08 * k, -length * 0.06, M.black, { parent: g });
    box(0.17 * k, 0.2 * k, length * 0.22, 0, 0, length * 0.3, M.black, { parent: g });
    cylinder(0.055 * k, length * 0.5, 0, 0, length * 0.62, M.gun, 'z', { parent: g, segments: 8 });
    cylinder(0.08 * k, length * 0.08, 0, 0, length * 0.86, M.black, 'z', { parent: g, segments: 8 });
    return g;
  };
  /** Small round thruster in its square plate, facing up unless turned. */
  const thruster = (x, y, z, r, turn = [0, 0, 0]) => {
    const g = group('', x, y, z);
    g.rotation.set(...turn);
    prism(rounded([[-r * 2, -r * 2], [r * 2, -r * 2], [r * 2, r * 2], [-r * 2, r * 2]], r * 0.6, 2), -0.04, 0.04, M.dark, { parent: g, bevel: 0.02 }).rotation.x = -Math.PI / 2;
    lathe([[r * 1.25, 0.03], [r * 1.2, 0.1], [r * 0.9, 0.1], [r * 0.8, 0.02], [0, 0.02]], 0, 0, 0, M.black, 'y', { parent: g, segments: 14 });
    box(r * 1.2, 0.03, r * 0.28, 0, 0.05, r * 1.6, M.pale, { parent: g });
    box(r * 0.25, 0.03, r * 0.5, r * 1.65, 0.05, 0, M.amber, { parent: g });
  };

  // MARK: Nose. Five rails run from the nose to the back of the canopy: chin, flank, sill, mid rail, roof edge.
  const REAR = 10.8;
  const rail = (front, xs, ys) => { const x = curve(xs), y = curve(ys); return (t) => { const z = REAR + (front - REAR) * t; return [x(z), y(z), z]; }; };
  const R = {
    chin: rail(18.7, [[18.7, 0.62], [17, 0.95], [14, 1.2], [10.8, 1.4]], [[18.7, -2.8], [14, -2.9], [10.8, -2.95]]),
    flank: rail(18.56, [[18.56, 0.98], [17, 1.42], [14, 1.8], [10.8, 1.95]], [[18.56, -2.15], [14, -1.6], [10.8, -1.2]]),
    sill: rail(18.42, [[18.42, 0.92], [17.2, 1.36], [16, 1.6], [14, 1.8], [10.8, 1.86]], [[18.42, -1.68], [17.5, -1.62], [16.8, -1.32], [16, -0.86], [15, -0.12], [14, 0.5], [12.7, 1.02], [10.8, 1.35]]),
    mid: rail(18.3, [[18.3, 0.8], [17, 1.22], [14.9, 1.56], [12.7, 1.68], [10.8, 1.66]], [[18.3, -0.62], [17, -0.1], [14.9, 0.72], [12.7, 1.36], [10.8, 1.72]]),
    roof: rail(18.26, [[18.26, 0.66], [14, 0.76], [10.8, 1.0]], [[18.26, -0.22], [17.8, 0.12], [15.9, 1.36], [15, 1.84], [14.2, 2.2], [12.4, 2.5], [10.8, 2.72]]),
  };
  const N = 16;
  /** Curved strip between two rails, t0 to t1 (0 = back, 1 = nose), both sides. */
  const between = (a, b, material, t0 = 0, t1 = 1, { inward = false, push = 0 } = {}) => both((s) => {
    const tris = [], steps = Math.max(1, Math.round((t1 - t0) * N));
    const p = (f, t) => { const [x, y, z] = f(t); return [(x + push) * s, y, z]; };
    for (let i = 0; i < steps; i++) {
      const u = t0 + ((t1 - t0) * i) / steps, v = t0 + ((t1 - t0) * (i + 1)) / steps;
      const q = [p(a, u), p(a, v), p(b, v), p(b, u)];
      for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) tris.push((s > 0) !== inward ? [t[0], t[2], t[1]] : t);
    }
    soup(tris, material);
  });
  const centre = (f) => (t) => { const [, y, z] = f(t); return [0, y, z]; };
  const crown = (t) => { const [, y, z] = R.roof(t); return [0, y + 0.05, z]; };
  between(centre(R.chin), R.chin, M.grey);
  between(R.chin, R.flank, M.hull); between(R.flank, R.sill, M.hull);
  const tz = (z, f = 18.3) => (z - REAR) / (f - REAR);
  // Bubble of the Blue: one blown pane from the nose to the bulkhead, over the sill.
  const bubble = {
    x: curve([[18.62, 0.5], [18.42, 0.86], [17.2, 1.38], [16, 1.64], [14, 1.84], [10.95, 1.9]]),
    sill: curve([[18.62, -1.72], [18.42, -1.66], [17.5, -1.6], [16.8, -1.3], [16, -0.84], [15, -0.1], [14, 0.52], [12.7, 1.04], [10.95, 1.36]]),
    top: curve([[18.62, -1.6], [18.42, -1.02], [18, -0.3], [17.4, 0.42], [16.5, 1.22], [15.4, 1.95], [14, 2.52], [12.6, 2.78], [10.95, 2.82]]),
  };
  const blown = (z, k = 1) => { const x = bubble.x(z) * k, y0 = bubble.sill(z), y1 = bubble.top(z); return Array.from({ length: 21 }, (_, i) => { const a = Math.PI * (i / 20), c = Math.cos(a); return [Math.sign(c) * Math.pow(Math.abs(c), 0.8) * x, y0 + (y1 - y0) * k * Math.pow(Math.sin(a), 0.72), z]; }); };
  if (blue) {
    skin([18.62, 18.52, 18.42, 18.2, 17.9, 17.4, 16.8, 16.1, 15.3, 14.4, 13.4, 12.4, 11.7].map((z) => blown(z)), M.glass, { crease: 60 });
    // Its black hood at the back and the rim all round.
    skin([11.75, 11.4, 10.95, 10.8].map((z) => blown(Math.max(z, 10.95), 1.02).map(([x, y]) => [x, y, z])), M.black, { crease: 40 });
    both((s) => rod([18.6, 18.42, 18, 17.4, 16.8, 16, 15, 14, 12.7, 11.4].map((z) => [(bubble.x(z) + 0.02) * s, bubble.sill(z), z]), 0.2, 0.22, M.black, () => new THREE.Vector3(s, 0.2, 0)));
    rod([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = Math.PI * (i / 8); return [Math.cos(a) * 1.88, 1.3 + Math.pow(Math.sin(a), 0.72) * 1.5, 11.72]; }), 0.24, 0.12, M.black, (p) => new THREE.Vector3(p.x, p.y - 1, 0));
  } else {
    between(R.sill, R.mid, M.frame, 0, tz(13.7)); between(R.sill, R.mid, M.glass, tz(13.7), 1, { push: -0.03 });
    between(R.mid, R.roof, M.glass, 0, 1, { push: -0.03 }); between(R.roof, crown, M.glass);
  }
  // Dark lining seen through the panes.
  for (const [a, b] of [[centre(R.chin), R.chin], [R.chin, R.flank], [R.flank, R.sill]]) between(a, b, M.black, 0, 1, { inward: true, push: -0.06 });
  if (!blue) between(R.sill, R.mid, M.black, 0, tz(13.7), { inward: true, push: -0.05 });
  // Frame of the canopy.
  const post = (a, b, w = 0.15, h = 0.12) => bar(a, b, w, h, M.frame);
  both((s) => {
    if (!blue) for (const [f, w, h, rise] of [[R.roof, 0.24, 0.14, 1], [R.mid, 0.22, 0.12, 0.25], [R.sill, 0.24, 0.12, 0.1]]) {
      rod(Array.from({ length: N + 1 }, (_, i) => flip([f(i / N)], s)[0]), w, h, M.frame, () => new THREE.Vector3(s, rise, 0));
    }
    const link = (f, g, zf, zg, w = 0.2) => { const a = f(clamp(tz(zf))), b = g(clamp(tz(zg))); post([a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], w, 0.14); };
    if (!blue) { link(R.roof, R.mid, 10.95, 11.5, 0.22); link(R.roof, R.mid, 14.0, 12.9, 0.34); link(R.roof, R.mid, 18.2, 18.2); }
    // Cheeks beside the nose panes, and the little side plate with its red lamps.
    const q = [...(blue ? [[0.6, -1.68, 18.52]] : [[0.6, -0.2, 18.28], R.mid(1)]), R.sill(1), R.flank(1), R.chin(1), [0.56, -2.8, 18.72]].map(([x, y, z]) => [x * s, y, z]);
    const inner = q.map(([x, y, z]) => [x * 0.985, y, z - 0.09]);
    skin([q, inner], M.frame, { crease: 10 });
    box(0.05, 0.62, 0.85, 1.14 * s, -2.28, 17.98, M.frame, { turn: [0, -0.275 * s, 0] });
    for (const d of [-0.1, 0, 0.1]) box(0.03, 0.05, 0.06, (1.165 - d * 0.28) * s, -2.42, 17.98 + d, M.navRed, { turn: [0, -0.275 * s, 0] });
  });
  // Nose face, leaning back: solid bands and two panes.
  const face = (y) => 18.28 + (-0.2 - y) * 0.17;
  const band = (y0, y1, material, half = 0.62, push = 0) => skin([[[-half, y0, face(y0) + push], [half, y0, face(y0) + push], [half, y1, face(y1) + push], [-half, y1, face(y1) + push]], [[-half, y0, face(y0) - 0.08], [half, y0, face(y0) - 0.08], [half, y1, face(y1) - 0.08], [-half, y1, face(y1) - 0.08]]], material, { crease: 10 });
  if (!blue) { band(-0.2, -0.72, M.frame); band(-0.72, -1.6, M.glass, 0.56, -0.05); }
  band(-1.6, -1.94, M.frame); band(-1.94, -2.48, M.glass, 0.56, -0.05); band(-2.48, -2.8, M.frame);
  box(0.34, 0.09, 0.04, 0, -2.64, face(-2.64) + 0.02, M.lamp); if (!blue) box(0.3, 0.3, 0.03, 0.28, -0.46, face(-0.46) + 0.01, M.frame, { turn: [-0.17, 0, 0] });
  for (const y of blue ? [-1.68, -1.88] : [-0.3, -0.64, -1.68, -1.88]) both((s) => box(0.2, 0.04, 0.03, 0.42 * s, y, face(y) + 0.01, M.dark));
  // Roof cross beams.
  if (!blue) for (const [z, w] of [[17.6, 0.1], [14.05, 0.6], [10.95, 0.25]]) { const [x, y] = R.roof(tz(z, 18.26)), [, y2, z2] = R.roof(tz(z + 0.2, 18.26)); box(x * 2, 0.12, w, 0, y + 0.03, z, M.frame, { turn: [Math.atan2(y - y2, z2 - z) , 0, 0] }); }
  if (!blue) both((s) => { for (const z of [16.9, 15.8, 14.8, 13, 12]) { const [x, y] = R.roof(tz(z, 18.26)); box(0.16, 0.05, 0.1, (x - 0.12) * s, y + 0.07, z, M.pale); } });

  // Cockpit: two seats in line, consoles, amber struts, the orange bulkhead.
  box(2.0, 0.1, 6.4, 0, -1.75, 14.4, M.dark);
  prism([[-1.35, -1.7], [1.35, -1.7], [1.4, 1.0], [0.9, 2.3], [-0.9, 2.3], [-1.4, 1.0]], 10.95, 11.1, M.black);
  box(1.3, 1.2, 0.1, 0, 1.35, 11.2, M.orange); box(1.1, 0.12, 0.12, 0, 0.55, 11.25, M.amber);
  for (const [z, y] of [[15.5, -1.0], [12.9, 0.1]]) {
    const c = group('', 0, y, z);
    box(0.62, 0.16, 0.66, 0, 0, 0, M.black, { parent: c, bevel: 0.05 });
    box(0.6, 1.05, 0.18, 0, 0.55, -0.4, M.black, { parent: c, turn: [-0.18, 0, 0], bevel: 0.06 });
    box(0.46, 0.8, 0.08, 0, 0.55, -0.28, M.frame, { parent: c, turn: [-0.18, 0, 0] });
    box(0.36, 0.28, 0.14, 0, 1.18, -0.5, M.black, { parent: c, turn: [-0.18, 0, 0] });
    box(0.5, 0.7, 0.5, 0, -0.42, -0.1, M.dark, { parent: c });
    both((s) => { box(0.12, 0.12, 0.7, 0.42 * s, 0.24, 0.05, M.dark, { parent: c }); cylinder(0.03, 0.24, 0.42 * s, 0.4, 0.34, M.black, 'y', { parent: c, segments: 6 }); box(0.36, 0.3, 0.9, 0.8 * s, 0.05, 0.3, M.dark, { parent: c }); box(0.3, 0.02, 0.4, 0.8 * s, 0.21, 0.4, M.screen, { parent: c }); });
    box(1.2, 0.42, 0.3, 0, 0.18, 1.25, M.dark, { parent: c, turn: [-0.3, 0, 0], bevel: 0.08 });
    for (const x of [-0.38, 0, 0.38]) box(0.32, 0.24, 0.02, x, 0.27, 1.09, M.screen, { parent: c, turn: [0.3, 0, 0] });
  }
  both((s) => { bar([1.25 * s, -0.4, 13.4], [1.45 * s, 1.1, 12.4], 0.08, 0.1, M.amber); bar([1.3 * s, -0.4, 13.4], [1.35 * s, -1.4, 15.2], 0.08, 0.1, M.amber); bar([0.7 * s, 0.2, 11.7], [0.7 * s, 2.2, 11.3], 0.06, 0.08, M.amber); });

  // MARK: Fuselage tube and spine.
  const tube = (z, by, bh, sh, sy, th, top) => [[bh, by, z < -12 ? 0.8 : 0.25], [sh, Math.min(sy - 0.4, by + (sy - by) * 0.45), 0.3], [sh, sy, 0.35], [th, top, 0.35]];
  const spine = (sections, material = M.hull) => loft(sections.map(([z, ...a]) => ({ z, p: whole(tube(z, ...a)) })), material, { crease: 32 });
  spine([[10.85, -2.95, 1.4, 1.95, 1.5, 1.0, 2.76], [10.2, -2.95, 1.4, 1.98, 1.6, 1.05, 2.84], [8.4, -2.95, 1.4, 2.0, 1.9, 1.15, 3.02], [6.4, 0.6, 1.3, 2.0, 2.05, 1.25, 3.26], [6.3, 0.6, 1.3, 1.96, 2.05, 1.25, 3.26], [2.2, 0.8, 1.3, 1.9, 2.2, 1.3, 3.3], [1.9, 1.7, 1.3, 1.85, 2.2, 1.2, 3.12], [1.0, 1.7, 1.3, 1.8, 2.3, 1.2, 3.12]]);
  spine([[1.1, 1.7, 1.2, 1.8, 2.4, 1.05, 3.05], [0.72, 1.7, 1.3, 1.8, 2.6, 1.2, 3.74], [-2.6, 1.7, 1.3, 1.78, 2.7, 1.2, 3.8], [-3.3, 1.7, 1.3, 1.78, 2.9, 1.1, 3.98], [-6.6, 1.7, 1.3, 1.74, 3.05, 1.05, 4.34], [-10.6, 1.7, 1.3, 1.7, 3.1, 1.05, 4.38], [-13.0, 1.5, 1.35, 1.75, 3.0, 1.0, 4.25], [-14.8, 1.25, 1.2, 1.75, 2.7, 0.95, 4.1], [-16.2, 1.3, 0.9, 1.5, 2.6, 0.85, 3.95], [-16.9, 1.75, 0.6, 1.15, 2.75, 0.75, 3.82]]);
  if (steel) {
    // Tail turret: a ball under the hood and four barrels pointing aft.
    lathe(Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * Math.PI; return [Math.cos(a) * 0.62, Math.sin(a) * 0.62]; }), 0, 2.85, -18.35, M.gun, 'y', { segments: 24 });
    box(1.9, 0.3, 0.5, 0, 2.85, -18.6, M.dark, { bevel: 0.08 });
    both((s) => {
      box(0.34, 0.62, 1.1, 0.86 * s, 2.85, -18.75, M.gun, { bevel: 0.06 }); box(0.12, 0.3, 0.7, 1.08 * s, 2.85, -18.7, M.black);
      for (const y of [2.66, 3.04]) { cylinder(0.065, 1.5, 0.86 * s, y, -20.0, M.black, 'z', { segments: 10 }); cylinder(0.1, 0.4, 0.86 * s, y, -19.5, M.steel, 'z', { segments: 10 }); cylinder(0.09, 0.22, 0.86 * s, y, -20.7, M.gun, 'z', { segments: 10 }); }
    });
  }
  // Hood over the tail, and its pointed tip with a lamp.
  loft([[-14.6, 1.3, 2.6, 4.16], [-16.6, 1.12, 2.75, 3.92], [-17.7, 0.86, 2.95, 3.74], [-18.55, 0.64, 3.12, 3.56]].map(([z, w, b, t]) => ({ z, p: whole([[w * 0.7, b, 0.1], [w, b + 0.3, 0.12], [w * 0.72, t, 0.15]]) })), M.hull, { crease: 30 });
  box(0.5, 0.2, 0.08, 0, 3.32, -18.58, M.lamp); box(0.46, 0.05, 0.4, 0, 3.6, -18.3, M.black); box(0.22, 0.12, 0.3, 0, 3.72, -17.9, M.lamp);
  prism(rounded([[-0.8, 1.55], [0.8, 1.55], [0.95, 2.1], [0.5, 2.65], [-0.5, 2.65], [-0.95, 2.1]], 0.2), -17.15, -16.7, M.dark, { bevel: 0.1 });
  // Collars, hatches and boxes on the spine.
  const collar = (z, w, sh, sy, th, top, material = M.dark, grow = 0.05) => loft([z + w / 2, z - w / 2].map((q) => ({ z: q, p: whole([[sh + grow, sy - 1.0, 0.05], [sh + grow, sy, 0.35], [th + grow * 0.6, top + grow, 0.35]]) })), material, { crease: 32 });
  if (!look?.band) { collar(-9.2, 0.98, 1.72, 3.07, 1.05, 4.37, M.black, 0.02); collar(7.42, 1.66, 2.0, 1.98, 1.2, 3.15, M.dark, 0.05); }
  else collar(7.42, 1.66, 2.0, 1.98, 1.2, 3.15, M.white, 0.05);
  both((s) => { thruster(1.72 * s, 2.62, 7.45, 0.17, [0, 0, -0.98 * s]); thruster(1.62 * s, 3.02, -3.6, 0.13, [0, 0, -1.0 * s]); });
  thruster(0, 3.13, 1.35, 0.17); box(1.7, 0.1, 0.9, 0, 3.12, 1.45, M.black);
  box(0.75, 0.12, 0.42, 0, 4.02, -3.55, M.black); if (!red) box(0.9, 0.1, 1.0, 0, 4.38, -8.0, M.grey, { bevel: 0.05 });
  if (!red) for (const z of [-5.1, -6.2]) both((s) => box(0.16, 0.05, 0.4, 0.8 * s, 4.2 + (z < -6 ? 0.1 : 0), z, M.black));
  both((s) => { cylinder(0.24, 2.2, 1.6 * s, 3.05, -13.2, M.grey, 'z', { segments: 12, bevel: 0.2 }); box(0.5, 0.06, 0.9, 0.62 * s, 4.22, -13.7, M.dark); bar([1.2 * s, 3.72, -7.2], [1.2 * s, 3.72, -8.6], 0.05, 0.06, M.steel); });
  if (red) {
    const y = curve([[-3.3, 3.98], [-6.6, 4.34], [-10.6, 4.38]]), z = [-4.7, -5.6, -6.6, -7.6, -8.6];
    for (let i = 0; i + 1 < z.length; i++) { const p = (x, k) => [x, y(k) + 0.05, k], q = [p(-0.5, z[i]), p(0.5, z[i]), p(0.5, z[i + 1]), p(-0.5, z[i + 1])]; soup([[q[0], q[1], q[2]], [q[0], q[2], q[3]]], M.word); }
  }
  // Spine flank vents and hand rails ahead of the turret.
  both((s) => { for (const z of [9.7, 8.9]) box(0.05, 0.12, 0.5, 1.99 * s, 1.1, z, M.black); box(0.06, 0.34, 1.6, 1.86 * s, 2.0, 4.3, M.dark); box(0.08, 0.1, 0.42, 1.2 * s, 2.94, 9.95, M.lamp, { turn: [0, 0, -0.8 * s] }); });

  // MARK: Dorsal turret, or the radar dome of the Red.
  const TZ = 4.15;
  if (red) {
    lathe([[1.5, 2.6], [1.5, 3.2], [1.15, 3.35], [1.1, 3.72], [0, 3.72]], 0, 0, TZ, M.black, 'y', { segments: 36 });
    lathe([[0.9, 3.6], [1.78, 3.66], [1.92, 3.78], [1.92, 3.92], [1.78, 4.02], [1.42, 4.08]], 0, 0, TZ, M.accent, 'y', { segments: 48 });
    lathe([[1.44, 4.06], [1.4, 4.1], [1.0, 4.14], [0.96, 4.1]], 0, 0, TZ, M.grey, 'y', { segments: 48 });
    lathe([[0.98, 4.1], [0.94, 4.17], [0.5, 4.22], [0.48, 4.18]], 0, 0, TZ, M.accent, 'y', { segments: 40 });
    lathe([[0.5, 4.18], [0.46, 4.26], [0.2, 4.28], [0.16, 4.34], [0, 4.35]], 0, 0, TZ, M.gun, 'y', { segments: 28 });
    lathe([[1.915, 3.8], [1.94, 3.82], [1.94, 3.88], [1.915, 3.9]], 0, 0, TZ, M.navRed, 'y', { segments: 48 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; box(0.05, 0.03, 0.24, Math.sin(a) * 1.2, 4.12, TZ + Math.cos(a) * 1.2, M.black, { turn: [0, a, 0] }); }
    cylinder(0.05, 0.9, -0.7, 4.55, TZ - 0.5, M.steel, 'y', { segments: 8 }); lathe([[0.14, 0], [0.14, 0.08], [0.05, 0.16], [0, 0.16]], -0.7, 4.98, TZ - 0.5, M.pale, 'y', { segments: 14 });
  } else {
    lathe([[2.02, 2.55], [2.06, 3.1], [1.96, 3.34], [1.7, 3.36], [0, 3.36]], 0, 0, TZ, M.frame, 'y', { segments: 40 });
    lathe([[1.62, 3.3], [1.62, 3.46], [1.45, 3.5], [0, 3.5]], 0, 0, TZ, M.black, 'y', { segments: 32 });
    const turret = group('DorsalTurret', 0, 0, TZ);
    prism([[-1.15, 3.42], [1.15, 3.42], [1.3, 3.55], [1.3, 3.78], [1.1, 3.9], [-1.1, 3.9], [-1.3, 3.78], [-1.3, 3.55]], -1.75, 2.1, M.gun, { parent: turret });
    both((s) => {
      for (const z of [0.4, -0.9]) { box(0.1, 0.12, 1.1, 1.32 * s, 3.74, z, M.steel, { parent: turret }); box(0.08, 0.14, 0.9, 1.34 * s, 3.56, z, M.black, { parent: turret }); }
      box(0.44, 0.24, 0.1, 0.5 * s, 3.66, 2.12, M.lamp, { parent: turret }); box(0.2, 0.2, 0.12, 1.0 * s, 3.76, 2.1, M.steel, { parent: turret });
      // Cabin side: skirt, machinery box, gun trunnion.
      slab([[1.95, 3.9], [2.05, 4.1], [1.0, 4.32], [0.7, 3.9]], 0.5 * s, 0.92 * s, M.gun, { parent: turret, bevel: 0.04 });
      slab([[-0.2, 3.9], [-0.2, 5.3], [-1.55, 5.3], [-1.95, 4.72], [-1.95, 4.15], [-1.6, 3.9]], 0.42 * s, 1.18 * s, M.gun, { parent: turret, bevel: 0.08 });
      slab([[-1.3, 4.95], [-1.65, 4.95], [-1.8, 4.7], [-1.35, 4.7]], 1.16 * s, 1.21 * s, M.lamp, { parent: turret, bevel: 0.01 });
      box(0.05, 0.95, 0.95, 1.2 * s, 4.55, -0.75, M.black, { parent: turret }); box(0.06, 0.14, 0.4, 1.22 * s, 5.1, -0.7, M.steel, { parent: turret });
      box(0.5, 0.36, 0.05, 0.86 * s, 4.7, -0.16, M.frame, { parent: turret }); box(0.14, 0.5, 0.06, 0.9 * s, 4.7, -0.13, M.steel, { parent: turret });
      cylinder(0.38, 0.4, 1.36 * s, 4.5, -0.75, M.steel, 'x', { parent: turret, segments: 20 }); cylinder(0.2, 0.7, 1.6 * s, 4.5, -0.75, M.black, 'x', { parent: turret, segments: 12 });
      gun(1.88 * s, 4.5, -0.6, 3.1, 1.15, turret); gun(1.88 * s, 4.24, -0.6, 2.4, 0.8, turret);
      box(0.4, 0.3, 0.7, 1.88 * s, 4.45, -1.1, M.black, { parent: turret }); pipe([[1.75 * s, 4.3, -1.2], [1.5 * s, 4.0, -1.3], [1.1 * s, 3.95, -1.2]], 0.07, M.black, { parent: turret, segments: 6 });
      // Cabin frame.
      const P = { a: [0.5, 3.95, 2.0], b: [0.46, 5.22, 0.75], c: [0.46, 5.3, -0.2], d: [0.92, 4.28, 1.6], e: [0.92, 4.85, 0.5], f: [0.92, 4.85, -0.2] };
      const e = (u, v, w = 0.09) => bar([P[u][0] * s, P[u][1], P[u][2]], [P[v][0] * s, P[v][1], P[v][2]], w, w, M.frame, { parent: turret });
      e('a', 'b', 0.11); e('b', 'c'); e('a', 'd'); e('d', 'e'); e('e', 'f'); e('b', 'e'); e('c', 'f');
      const pane = (...n) => { const q = n.map((k) => P[k].map((v, i) => (i ? v : v * s))); skin([q, q.map(([x, y, z]) => [x * 0.97, y - 0.01, z - 0.01])], M.glass, { parent: turret, crease: 5 }); };
      pane('a', 'b', 'e', 'd'); pane('b', 'c', 'f', 'e');
      slab([[1.6, 4.28], [0.5, 4.85], [-0.2, 4.85], [-0.2, 3.9], [1.2, 3.9]], 0.86 * s, 0.94 * s, M.gun, { parent: turret, bevel: 0.02 });
    });
    skin([[[-0.5, 3.95, 2.0], [0.5, 3.95, 2.0], [0.46, 5.22, 0.75], [-0.46, 5.22, 0.75]], [[-0.5, 3.94, 1.95], [0.5, 3.94, 1.95], [0.46, 5.2, 0.7], [-0.46, 5.2, 0.7]]], M.glass, { parent: turret, crease: 5 });
    skin([[[-0.46, 5.22, 0.75], [0.46, 5.22, 0.75], [0.46, 5.3, -0.2], [-0.46, 5.3, -0.2]], [[-0.46, 5.19, 0.75], [0.46, 5.19, 0.75], [0.46, 5.27, -0.2], [-0.46, 5.27, -0.2]]], M.glass, { parent: turret, crease: 5 });
    for (const [y, z] of [[5.22, 0.75], [5.3, -0.2], [4.34, 1.62]]) box(0.96, 0.09, 0.09, 0, y, z, M.frame, { parent: turret });
    box(1.0, 1.35, 1.4, 0, 4.58, -0.95, M.dark, { parent: turret }); box(0.7, 0.16, 0.9, 0, 5.33, -0.85, M.gun, { parent: turret }); box(0.4, 0.06, 0.4, 0, 5.43, -0.8, M.black, { parent: turret });
    box(0.5, 0.8, 0.16, 0, 4.4, 0.0, M.orange, { parent: turret }); box(0.5, 0.14, 0.5, 0, 4.0, 0.3, M.black, { parent: turret }); box(0.5, 0.2, 0.05, 0, 4.35, 1.2, M.screen, { parent: turret });
  }

  // MARK: Body: the wide hold, its deck sloping from the spine to the flanks.
  const reach = curve([[13.3, 1.5], [3.5, 5.35], [-4.0, 5.35], [-6.4, 4.95], [-11.0, 4.9]]);
  const deck = (x, z) => 0.5 + Math.max(0, reach(z) - 0.3 - Math.abs(x)) * 0.36;
  const keel = curve([[13.3, -2.95], [9, -3.5], [6, -3.65], [-11, -3.65]]);
  const bodyZ = [13.3, 11, 9, 7, 5, 3.5, 0, -4, -6.4, -8.7, -11.0];
  loft(bodyZ.map((z) => { const w = reach(z), xi = Math.min(1.6, w - 0.45); return { z, p: whole([[w * 0.72, keel(z), 0.12], [w, keel(z) + 1.05, 0.12], [w, 0.12, 0.06], [w - 0.3, 0.5, 0.06], [xi, deck(xi, z), 0.1]]) }; }), M.hull, { caps: [true, false], crease: 25 });
  // Rear sill between the hold floor and the skin, seen from the back.
  prism(whole([[3.4, -3.62], [4.85, -2.6], [4.85, -1.2], [2.95, -3.2]]), -11.05, -10.6, M.dark);

  // The hold: walls and ceiling seen from inside, open at the back.
  const room = [[4.7, 2.0], [2.6, 3.6], [-5.6, 4.35], [-7.4, 3.3], [-11.3, 2.95]];
  inside(loft(room.map(([z, w]) => ({ z, p: whole([[w - 0.3, -3.25, 0], [w, -2.9, 0], [w, -0.25, 0], [w - 0.5, 0.2, 0], [0.9, 1.05, 0], [0.75, 1.4, 0]]) })), M.room, { caps: [true, false], crease: 15, radius: 0 }));
  {
    const w = curve(room);
    box(2.0, 0.05, 15.6, 0, -3.23, -3.4, M.grey); for (const z of [3, 0.4, -2.2, -4.8, -7.4, -10]) box(w(z) * 1.86, 0.02, 0.05, 0, -3.19, z, M.black);
    both((s) => {
      box(0.07, 0.03, 15.4, 1.05 * s, -3.2, -3.4, M.black);
      for (let i = 0; i < 16; i++) box(0.16, 0.02, 0.42, 1.32 * s, -3.215, 3.4 - i * 0.92, i % 2 ? M.red : M.pale);
      // Ribs along the walls and under the ceiling, with yellow straps.
      for (const z of [2.6, 0.9, -0.8, -2.5, -4.2, -5.6, -7.4, -9.2, -10.9]) {
        const x = w(z);
        box(0.16, 2.7, 0.2, (x - 0.06) * s, -1.55, z, M.dark); bar([(x - 0.1) * s, -0.25, z], [(x - 0.55) * s, 0.16, z], 0.2, 0.18, M.dark); bar([(x - 0.5) * s, 0.12, z], [0.9 * s, 0.97, z], 0.2, 0.18, M.dark);
        const m = (x + 0.4) / 2; box(0.62, 0.05, 0.24, m * s, 0.12 + ((x - 0.5 - m) / (x - 1.4)) * 0.85 - 0.12, z, M.amber, { turn: [0, 0, -Math.atan(0.85 / (x - 1.4)) * s] });
      }
      // Cargo nets, seats, lockers and lamps between the ribs.
      for (const z of [1.75, 0.05, -4.9]) {
        const x = w(z) - 0.1; box(0.06, 1.7, 1.2, (x + 0.02) * s, -1.6, z, M.black);
        for (let i = 0; i < 5; i++) { box(0.05, 0.05, 1.25, (x - 0.05) * s, -2.3 + i * 0.36, z, M.red); box(0.05, 1.6, 0.05, (x - 0.05) * s, -1.6, z - 0.55 + i * 0.275, M.red); }
        box(0.1, 0.1, 1.0, (x - 0.02) * s, -0.55, z, M.lamp);
      }
      for (const z of [-8.3, -10.05]) { const x = w(z) - 0.12; box(0.5, 0.12, 0.62, (x - 0.25) * s, -2.5, z, M.black); box(0.12, 1.1, 0.6, x * s, -1.9, z, M.orange); box(0.1, 0.12, 0.9, x * s, -0.45, z, M.lamp); }
      box(0.7, 1.0, 1.3, (w(-3.35) - 0.5) * s, -2.7, -3.35, M.pale, { bevel: 0.05 }); box(0.72, 0.1, 0.5, (w(-3.35) - 0.5) * s, -2.5, -3.35, M.amber);
      box(0.4, 0.05, 13.5, 0.55 * s, 1.18, -3.9, M.steel); for (let i = 0; i < 22; i++) box(0.5, 0.07, 0.06, 0.55 * s, 1.15, 2.6 - i * 0.6, M.black); box(0.1, 0.06, 13, 0.82 * s, 1.3, -3.9, M.lamp);
      pipe([[(w(2) - 0.7) * s, 0.05, 2.4], [3.6 * s, 0.05, -5.4], [2.5 * s, 0.05, -7.6], [2.3 * s, 0.05, -11]], 0.06, M.black, { segments: 6 });
      box(1.0, 2.0, 0.1, 1.45 * s, -2.1, 4.5, M.grey); box(0.5, 0.1, 0.06, 1.45 * s, -0.9, 4.45, M.lamp);
    });
    // Front bulkhead door and the turret column.
    box(1.3, 2.7, 0.16, 0, -1.85, 4.55, M.black); box(0.9, 2.2, 0.06, 0, -2.0, 4.44, M.dark); box(0.5, 0.3, 0.05, 0, -1.2, 4.4, M.screen);
    cylinder(0.75, 0.3, 0, 1.2, 3.4, M.dark, 'y', { segments: 24 }); bar([0.3, -3.2, 3.6], [0.3, 1.0, 3.6], 0.06, 0.06, M.steel); bar([-0.3, -3.2, 3.6], [-0.3, 1.0, 3.6], 0.06, 0.06, M.steel); for (let i = 0; i < 10; i++) box(0.6, 0.05, 0.05, 0, -2.9 + i * 0.4, 3.6, M.steel);
    // A little cargo, strapped to the grid.
    for (const [x, y, z, k] of [[-0.95, -2.6, 0.2, M.dark], [0.35, -2.6, 0.2, M.grey], [-0.95, -1.38, 0.2, M.grey]]) { box(1.22, 1.2, 1.22, x, y, z, k, { bevel: 0.07 }); both((s) => box(0.1, 1.23, 1.25, x + 0.42 * s, y, z, M.black)); box(0.5, 0.16, 0.02, x, y + 0.3, z - 0.62, M.amber); }
  }

  // Flank plates, side doors, sills.
  both((s) => {
    const X = 5.35;
    const plate = (a, b, c, d, t, material, o = {}) => slab([S(a, c, X), S(b, c, X), S(b, d, X), S(a, d, X)], (X - 0.02) * s, (X + t) * s, material, { bevel: 0.03, ...o });
    if (red || blue) {
      // Round docking hatch: collar, pale door with its spokes, clamps, broken white ring painted around.
      const [hz, hy] = S(955, 606, X), dock = group('', X * s, hy, hz); dock.rotation.y = (Math.PI / 2) * s; // its Z looks outward
      const D = { parent: dock };
      lathe([[1.92, -0.3], [1.92, 0.1], [1.84, 0.16], [1.84, 0.34], [1.72, 0.46], [1.56, 0.46], [1.5, 0.3], [0, 0.3]], 0, 0, 0, M.gun, 'z', { ...D, segments: 48 });
      lathe([[1.48, 0.28], [1.44, 0.36], [0.4, 0.44], [0.36, 0.4], [0, 0.4]], 0, 0, 0, M.pale, 'z', { ...D, segments: 40 });
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 2.1; bar([Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.43], [Math.cos(a) * 1.44, Math.sin(a) * 1.44, 0.36], 0.09, 0.06, M.black, D); }
      for (const a of [0.45, 0.95, 2.2, 2.7]) bar([Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.43], [Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0.4], 0.07, 0.05, M.dark, D);
      lathe([[0.3, 0.4], [0.28, 0.5], [0.12, 0.54], [0, 0.54]], 0, 0, 0, M.steel, 'z', { ...D, segments: 20 }); box(0.4, 0.24, 0.05, 0.3, 0.85, 0.41, M.dark, D); box(0.5, 0.06, 0.1, 0, -1.05, 0.42, M.black, D);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; box(0.34, 0.2, 0.3, Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0.26, M.dark, { ...D, turn: [0, 0, a + Math.PI / 2], bevel: 0.03 }); box(0.14, 0.05, 0.04, Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0.42, M.screen, { ...D, turn: [0, 0, a + Math.PI / 2] }); }
      for (let i = 0; i < 9; i++) {
        const a = 0.15 + i * 0.36, e = a + 0.2, at = (r, k) => [Math.cos(k) * r, Math.min(hy * -1 + 0.08, Math.sin(k) * r), 0.03];
        const q = [at(1.98, a), at(2.3, a), at(2.3, e), at(1.98, e)]; if (Math.sin(a) * 2.3 > 1.6 - 0.02) continue;
        soup([[q[0], q[1], q[2]], [q[0], q[2], q[3]]], M.white, { parent: dock });
      }
      plate(1040, 1086, 560, 660, 0.05, M.grey); plate(1096, 1118, 545, 650, 0.08, M.dark);
      plate(848, 1096, 672, 678, 0.17, M.black, { bevel: 0.01 });
    } else {
    plate(852, 969, 532, 668, 0.16, M.grey); plate(974, 1092, 532, 668, 0.16, M.grey);
    plate(945, 1000, 514, 526, 0.2, M.dark); plate(968, 975, 534, 668, 0.05, M.black);
    for (let i = 0; i < 6; i++) plate(968.6, 974.4, 540 + i * 21, 549 + i * 21, 0.22, i % 2 ? M.steel : M.black, { bevel: 0.01 });
    // Slanted reinforcements of the doors, around a square plate.
    const t = 0.02 + 0.16;
    const trap = (p) => { const q = p.map(([a, b]) => S(a, b, X)); q.forEach((k, i) => { const l = q[(i + 1) % q.length]; bar([(X + t) * s, k[1], k[0]], [(X + t) * s, l[1], l[0]], 0.09, 0.09, M.gun); }); slab(q, (X + 0.1) * s, (X + t) * s, M.dark, { bevel: 0.01 }); };
    trap([[856, 528], [874, 528], [922, 572], [922, 618], [874, 666], [856, 666]]); trap([[1088, 528], [1071, 528], [1023, 572], [1023, 618], [1071, 666], [1088, 666]]);
    for (const c of [886, 1058]) { plate(c - 26, c + 26, 576, 616, 0.26, M.grey); for (const d of [-14, 2, 16]) { plate(c + d - 2, c + d + 2, 545, 574, 0.22, M.gun, { bevel: 0.01 }); plate(c + d - 2, c + d + 2, 618, 648, 0.22, M.gun, { bevel: 0.01 }); } }
    plate(923, 948, 577, 599, 0.22, M.black); plate(926, 945, 580, 596, 0.24, M.screen, { bevel: 0.01 });
    plate(954, 990, 578, 614, 0.26, M.pale); for (const y of [583, 592, 601]) plate(957, 965, y, y + 6, 0.29, M.black, { bevel: 0.01 }); plate(976, 987, 584, 588, 0.29, M.red, { bevel: 0.01 });
    plate(987, 999, 528, 574, 0.2, M.dark); plate(1098, 1130, 532, 664, 0.1, M.grey); plate(1101, 1106, 545, 650, 0.13, M.black, { bevel: 0.01 });
    plate(855, 1090, 669, 671.5, 0.2, M.amber, { bevel: 0.01 }); plate(848, 1096, 672, 678, 0.17, M.black, { bevel: 0.01 });
    }
    if (steel) for (const px of [862, 1082]) {
      // Door gun on its swinging arm, lowered at rest.
      const [z, y] = S(px, 606, X), g = group('', (X + 0.2) * s, y, z);
      cylinder(0.07, 2.5, 0.12 * s, 0, 0, M.steel, 'y', { parent: g, segments: 8 }); for (const d of [-1.1, 1.1]) box(0.3, 0.12, 0.24, 0.05 * s, d, 0, M.gun, { parent: g });
      bar([0.12 * s, 0.1, 0], [0.62 * s, 0.16, 0], 0.12, 0.12, M.gun, { parent: g }); cylinder(0.16, 0.26, 0.66 * s, 0.16, 0, M.black, 'y', { parent: g, segments: 14 });
      const aim = group('', 0.72 * s, 0.34, 0, g); aim.rotation.set(0.62, (Math.PI / 2) * s, 0, 'YXZ'); gun(0, 0, 0, 1.9, 0.85, aim); box(0.3, 0.34, 0.5, -0.26, -0.02, -0.1, M.dark, { parent: aim, bevel: 0.04 }); box(0.5, 0.4, 0.05, 0, 0.12, 0.34, M.gun, { parent: aim });
      box(0.3, 0.05, 0.05, 0, 0.02, -0.5, M.black, { parent: aim });
    }
    if (red) {
      const y0 = -2.05, h = 1.2, z0 = -1.35, z1 = -6.2; // the word runs along the skin, which narrows aft of z = −4
      const n = 6; for (let i = 0; i < n; i++) { const a = z0 + ((z1 - z0) * i) / n, b = z0 + ((z1 - z0) * (i + 1)) / n, p = (z, y) => [(reach(z) + 0.19) * s, y, z], q = [p(a, y0), p(b, y0), p(b, y0 + h), p(a, y0 + h)]; const tri = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]; soup(s > 0 ? tri : tri.map(([k, l, m]) => [k, m, l]), M.word); }
    }
    // Rear gun pod on the forward deck.
    const [gx, gz] = [3.35, 7.9]; const y = deck(gx, gz);
    box(1.1, 0.06, 1.9, gx * s, y + 0.03, gz - 0.2, M.dark, { turn: [0, 0.38 * s, -0.34 * s] });
    cylinder(0.36, 0.2, gx * s, y + 0.12, gz, M.black, 'y', { segments: 16 }); cylinder(0.2, 0.4, gx * s, y + 0.34, gz, M.gun, 'y', { segments: 10 }); box(0.4, 0.24, 0.5, gx * s, y + 0.5, gz - 0.1, M.black); gun(gx * s, y + 0.6, gz + 0.15, 2.5, 0.95); box(0.55, 0.12, 0.2, gx * s, y + 0.04, gz - 0.75, M.lamp, { turn: [0, 0, -0.34 * s] });
    // Louvres and handles on the deck edge.
    for (const [z, d] of [[10.4, 0.5], [9.7, 0.5], [8.4, 0.6]]) { const x = reach(z); box(0.05, 0.28, d, (x + 0.01) * s, -0.05, z, M.black, { turn: [0, -0.375 * s, 0] }); for (const k of [-0.15, 0, 0.15]) box(0.07, 0.24, 0.05, (x + 0.02 - k * 0.38) * s, -0.05, z + k, M.gun, { turn: [0, -0.375 * s, 0] }); }
    bar([4.92 * s, 0.56, 3.5], [4.92 * s, 0.56, 4.9], 0.1, 0.06, M.pale); bar([(reach(6.2) - 0.1) * s, 0.4, 6.2], [(reach(8.6) - 0.1) * s, 0.4, 8.6], 0.07, 0.07, M.steel);
    // Lower sills with foot rungs.
    slab([S(826, 692, 4.9), S(1135, 692, 4.9), S(1135, 706, 4.9), S(826, 706, 4.9)], 4.5 * s, 5.12 * s, M.gun, { bevel: 0.06 });
    for (let i = 0; i < 6; i++) box(0.05, 0.12, 0.26, 5.14 * s, -3.52, S(850 + i * 52.5, 0, 4.9)[0], M.lamp);
    for (const z of [4.0, -2.6]) box(0.18, 0.05, 0.4, 5.05 * s, -2.92, z, M.lamp);
    for (const z of [3.2, -4.6]) cylinder(0.13, 0.1, 5.35 * s, -0.55, z, M.black, 'x', { segments: 12 });
  });

  // MARK: Upper wedge plates, shoulder boxes, then the plates carrying the engine pylons.
  const edgeY = curve([[3.7, 1.95], [-8, 2.75], [-13, 2.8]]);
  const edgeX = curve([[3.7, 2.45], [-7.95, 5.42], [-13, 5.42]]);
  const wedge = (x, z) => edgeY(z) + clamp((edgeX(z) - x) / Math.max(1, edgeX(z) - 1.6)) * 0.62;
  both((s) => {
    const o = flip([[1.4, 3.3], [2.2, 3.72], [2.5, 3.5], [5.42, -7.95], [5.42, -12.9], [1.4, -12.9]], s);
    shell(o, (x, z) => wedge(Math.abs(x), z), (x, z) => edgeY(z) - 0.42, M.hull, { cell: 0.9, round: 0.05 });
    // Bright lip along the slanted edge, with its slots.
    const lip = (z, up, out) => [(edgeX(z) + out) * s, edgeY(z) + up, z];
    bar(lip(3.45, -0.14, 0.03), lip(-7.9, -0.14, 0.03), 0.09, 0.14, M.steel); bar(lip(3.3, -0.32, 0), lip(-7.9, -0.32, 0), 0.07, 0.1, M.black);
    for (let i = 0; i < 9; i++) { const z = 2 - i * 1.15; box(0.05, 0.08, 0.5, (edgeX(z) + 0.09) * s, edgeY(z) - 0.14, z, M.black, { turn: [0, -0.25 * s, 0] }); }
    bar([(edgeX(3) - 0.5) * s, 1.5, 2.8], [(edgeX(-7) - 0.7) * s, 2.15, -7], 0.5, 0.5, M.dark);
    for (let i = 0; i < 6; i++) { const z = 1.2 - i * 1.3; box(0.05, 0.05, 0.42, (edgeX(z) - 0.2) * s, edgeY(z) - 0.5, z, M.lamp, { turn: [0, -0.25 * s, 0] }); }
    // Shoulder box: lid, floor, back and posts around the open slanted mouth. The Red has only a low fin there.
    if (red) {
      slab([[-9.2, 2.7], [-9.9, 3.5], [-13.0, 3.6], [-13.3, 2.7]], 3.3 * s, 3.46 * s, M.accent, { bevel: 0.04 }); slab([[-9.6, 2.74], [-10.2, 3.25], [-12.8, 3.3], [-12.9, 2.74]], 3.5 * s, 3.62 * s, M.dark, { bevel: 0.03 });
      box(1.3, 0.1, 2.6, 4.4 * s, wedge(4.4, -11) - 0.0, -11.2, M.dark, { bevel: 0.04 }); for (let i = 0; i < 7; i++) box(1.1, 0.05, 0.12, 4.4 * s, wedge(4.4, -11) + 0.06, -10.2 - i * 0.33, M.black);
    } else {
    const mouth = [[1.55, -5.75], [5.32, -7.95]];
    const q = flip([[...mouth[0], 0.05], [...mouth[1], 0.05], [5.36, -12.7, 0.25], [4.9, -13.2, 0.2], [1.5, -13.7, 0.05]], s);
    const lidY = (x, z) => 3.98 - Math.abs(x) * 0.1 - smooth(-11.5, -13.8, z) * 0.35 - smooth(-8.4, -5.6, z) * 0.12;
    shell(rounded(q), lidY, (x, z) => lidY(x, z) - 0.22, M.hull, { cell: 0.7, round: 0.07 });
    const back = flip([[1.55, -6.6], [5.2, -8.75], [5.2, -12.6], [4.8, -13.1], [1.5, -13.55]], s);
    shell(back, 3.5, 2.6, M.black, { cell: 3, round: 0 });
    slab([[-8.6, 2.6], [-8.0, 3.45], [-12.7, 3.45], [-12.9, 2.6]], 5.12 * s, 5.34 * s, M.grey, { bevel: 0.05 });
    const along = (k, y, out = 0) => [(mouth[0][0] + (mouth[1][0] - mouth[0][0]) * k) * s, y, mouth[0][1] + (mouth[1][1] - mouth[0][1]) * k + out];
    bar(along(0.02, 2.75, 0.02), along(0.98, 2.75, 0.02), 0.14, 0.12, M.grey); bar(along(0.02, 3.55, -0.03), along(0.98, 3.4, -0.03), 0.14, 0.18, M.grey);
    for (const k of [0.03, 0.97]) box(0.3, 0.9, 0.3, along(k, 0)[0], 3.12, along(k, 0)[2] - 0.12, M.grey);
    for (let i = 0; i < 12; i++) { const p = along(0.08 + i * 0.077, 2.68, 0.22); box(0.14, 0.03, 0.34, p[0], p[1], p[2], i % 2 ? M.amber : M.black, { turn: [0, 0.5 * s + 0.4, 0] }); }
    for (let i = 0; i < 6; i++) { const p = along(0.16 + i * 0.135, 3.1, -0.36); if (i % 2) for (const u of [-0.12, 0.12]) lathe([[0.13, 0], [0.13, 0.1], [0.08, 0.2], [0, 0.22]], p[0] + u * 0.9, 3.1, p[2] - 0.1 - u * 0.5 * s, M.black, 'z', { segments: 10 }); else bar([p[0] - 0.2, 2.75, p[2]], [p[0] + 0.2, 3.45, p[2]], 0.07, 0.07, M.pale); }
    for (const d of [0, 0.14, 0.28]) box(0.05, 0.14, 0.06, along(0.965, 0)[0] + (0.1 - d) * s * 0.6, 3.25, along(0.965, 0)[2] + 0.07 - d * -0.35, M.screen);
    box(0.24, 0.16, 0.24, 5.5 * s, 2.55, -7.5, M.navRed);
    // Raised border of the roof plate.
    const r = [[1253, 178], [1417, 178], [1417, 58], [1258, 58], [1241, 78]].map(([a, d]) => T(a, d, 3.8));
    r.forEach((a, i) => { const b = r[(i + 1) % r.length]; bar([a[0] * s, lidY(a[0], a[1]) + 0.02, a[1]], [b[0] * s, lidY(b[0], b[1]) + 0.02, b[1]], 0.1, 0.07, M.dark); });
    box(0.05, 0.22, 4.4, 5.38 * s, 3.2, -10.3, M.dark);
    }
    if (blue) for (let i = 0; i < 3; i++) { const z = -3.6 - i * 1.15; box(0.09, 0.14, 1.0, (edgeX(z) + 0.1) * s, edgeY(z) + 0.02, z, s > 0 ? M.police : M.navRed, { turn: [0, -0.25 * s, 0] }); }

    // Pylon plate: upright, eight sided, with bright rims.
    const oct = [[-3.7, 0.7], [-4.6, 1.9], [-6.2, 3.35], [-13.0, 3.35], [-14.1, 2.6], [-14.1, 1.1], [-12.9, 0.0], [-4.4, 0.0]];
    slab(oct, 5.42 * s, 5.78 * s, M.dark, { bevel: 0.06, radius: 0.25 });
    for (let i = 0; i < oct.length; i++) { const [z0, y0] = oct[i], [z1, y1] = oct[(i + 1) % oct.length]; bar([5.62 * s, y0, z0], [5.62 * s, y1, z1], 0.42, 0.1, M.gun); }
    for (const z of [-5.4, -8.2, -11, -12.8]) box(0.46, 0.12, 0.24, 5.62 * s, 3.36, z, M.pale);
    bar([5.8 * s, 1.0, -4.05], [5.8 * s, 3.1, -5.9], 0.05, 0.06, M.navRed);
    for (const [z, y] of [[-13.6, 1.0], [-13.6, 2.4]]) box(0.1, 0.9, 0.12, 5.84 * s, y, z, M.steel);
    // Pylon: rounded box with grilles, open cradle at the top.
    const py = (z, k = 0) => ({ z, x: k });
    const pylon = [[-5.35, 0.14], [-5.55, 0.0], [-11.2, 0.0], [-12.45, 0.3]].map(([z, d]) => ({ z, p: flip([[5.7, 0.25 + d, 0.1], [8.15 - d * 0.5, 0.25 + d, 0.3], [8.5 - d, 0.7 + d, 0.2], [8.5 - d, 2.1, 0.2], [8.0 - d, 2.75 - d * 0.5, 0.2], [5.7, 2.85 - d * 0.4, 0.1]], s) }));
    loft(pylon, M.hull, { radius: 0.2, steps: 2, crease: 28 });
    prism(flip([[5.9, 1.45], [8.35, 1.45], [8.35, 2.1], [5.9, 2.1]], s), -5.4, -5.22, M.grey, { radius: 0.08 });
    for (const x of [6.55, 7.7]) { box(1.0, 0.44, 0.05, x * s, 1.78, -5.2, M.pale, { bevel: 0.06 }); box(0.88, 0.32, 0.05, x * s, 1.78, -5.18, M.black); for (let i = 0; i < 6; i++) box(0.03, 0.32, 0.05, (x - 0.36 + i * 0.144) * s, 1.78, -5.165, M.gun); for (const y of [1.7, 1.86]) box(0.86, 0.025, 0.05, x * s, y, -5.165, M.gun); }
    box(0.04, 1.0, 0.05, 7.1 * s, 0.85, -5.32, M.black); box(0.24, 0.05, 0.05, 6.5 * s, 1.1, -5.32, M.steel); box(0.24, 0.05, 0.05, 7.7 * s, 1.1, -5.32, M.steel);
    box(0.35, 0.5, 2.9, 8.2 * s, 2.72, -9.0, M.grey, { bevel: 0.12 }); box(0.12, 0.1, 2.3, 7.98 * s, 2.95, -9.1, M.steel); box(0.3, 0.34, 0.4, 7.9 * s, 2.98, -7.7, M.frame);
    thruster(7.15 * s, 2.79, -6.4, 0.15, [0, 0, -0.045 * s]);
    // Underside: tray, lattice, pipes.
    box(1.4, 0.24, 2.9, 7.4 * s, 0.22, -9.6, M.black, { bevel: 0.05 }); box(1.0, 0.2, 1.5, 7.3 * s, 0.08, -9.1, M.gun); box(0.7, 0.16, 0.8, 7.5 * s, 0.1, -10.5, M.steel); for (const z of [-10.3, -10.8]) box(0.2, 0.1, 0.3, 7.9 * s, 0.04, z, M.black);
    for (let i = 0; i < 4; i++) { const z = -8.1 - i * 0.72; bar([5.9 * s, 0.1, z], [6.6 * s, 0.1, z], 0.05, 0.05, M.pale); if (i < 3) bar([5.9 * s, 0.1, z], [6.6 * s, 0.1, z - 0.72], 0.04, 0.04, M.pale); }
    for (const x of [5.92, 6.6]) bar([x * s, 0.1, -8.0], [x * s, 0.1, -10.4], 0.05, 0.05, M.pale);
    // Joint of the nacelle.
    lathe([[1.42, -0.42], [1.42, -0.3], [1.3, -0.26], [1.3, -0.1], [1.42, -0.06], [1.42, 0.12], [1.28, 0.16], [1.28, 0.55]], 8.72 * s, 1.95, -9.0, M.gun, 'x', { segments: 32 }).rotation.z = -Math.PI / 2 * s;
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; box(0.24, 0.1, 0.16, 8.74 * s, 1.95 + Math.sin(a) * 1.38, -9.0 + Math.cos(a) * 1.38, M.black, { turn: [-a, 0, 0] }); }
    // Rear "caution" boxes with rails.
    const cx = 4.2 * s;
    box(2.3, 2.3, 2.7, cx, 1.35, -13.9, blue ? M.accent : M.grey, { bevel: 0.12 }); box(2.42, 0.14, 2.2, cx, 2.55, -14.2, red ? M.white : blue ? M.accent : M.dark); box(1.5, 0.08, 1.4, cx, 2.64, -14.6, M.black);
    box(1.62, 1.6, 0.4, cx, 0.85, -15.2, M.dark, { bevel: 0.1 }); box(1.05, 0.62, 0.05, cx, 0.95, -15.42, M.grey, { bevel: 0.04 }); box(0.5, 0.1, 0.02, cx, 0.95, -15.45, M.amber); box(0.8, 0.05, 0.05, cx, 1.36, -15.44, M.black);
    for (const d of [-1.05, 1.05]) { box(0.1, 0.72, 0.1, cx + d, 0.7, -15.4, M.steel); box(0.16, 0.14, 3.0, cx + d * 1.12, 1.95, -14.0, M.steel); }
    box(2.4, 0.24, 0.16, cx, 2.2, -15.28, M.frame, { bevel: 0.04 }); for (const d of [-1.03, 1.03]) box(0.26, 1.5, 0.16, cx + d, 1.4, -15.27, M.frame, { bevel: 0.04 });
    box(0.3, 0.05, 0.05, cx - 0.4 * s, 0.12, -15.42, M.screen); box(1.1, 0.06, 1.0, cx, 0.02, -14.4, M.gun); for (const d of [-0.25, 0.25]) for (let i = 0; i < 6; i++) box(0.36, 0.04, 0.05, cx + d, -0.02, -14.05 - i * 0.12, M.black);
  });

  // MARK: Forward wings.
  both((s) => {
    const lead = curve([[1.4, 15.0], [2.0, 14.88], [9.5, 13.62]]), trail = curve([[1.4, 7.7], [9.5, 9.72]]);
    const topY = curve([[1.4, 0.02], [9.5, -0.5]]), botY = curve([[1.4, -1.98], [9.5, -2.08]]);
    const ring = (x, g = 0) => { const a = lead(x) + g, b = trail(x) - g, t = topY(x) + g, d = botY(x) - g; return rounded([[a, t - 0.05, 0.75], [a, d + 0.12, 0.42], [a - 2.6, d, 0.3], [b, t - 0.62 - g, 0.12], [b, t - 0.2, 0.16], [a - 1.7, t + 0.05, 0.4]], 0.1, 4).map(([z, y]) => [x * s, y, z]); };
    skin([1.4, 2.05, 4, 6, 8, 9.45].map((x) => ring(x)), M.hull, { crease: 28 });
    skin([1.4, 2.25, 2.32].map((x, i) => ring(x, i === 2 ? 0.02 : 0.06)), M.black, { crease: 28 });
    skin([9.2, 9.24, 9.62, 9.66].map((x, i) => ring(x, i % 3 ? 0.07 : 0.02)), M.dark, { crease: 28 });
    skin([4.02, 4.05, 4.17, 4.2].map((x, i) => ring(x, i % 3 ? 0.012 : -0.01)), M.dark, { crease: 28 });
    // Fence around the leading edge.
    slab(rounded([[14.55, -0.12, 0.25], [12.85, -0.05, 0.15], [12.75, -0.4, 0.1], [12.75, -2.1, 0.1], [13.1, -2.42, 0.1], [14.5, -2.42, 0.3]], 0.1), 7.72 * s, 7.98 * s, M.grey, { bevel: 0.05 });
    // Lights, then the intakes, on the leading edge.
    const face = (x0, x1, y0, y1, d, material, o) => prism(flip([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], s), 0, d, material, { radius: 0.06, bevel: 0.03, ...o });
    const front = group('', 0, 0, 0);
    front.position.set(2.0 * s, 0, 14.9); front.rotation.y = Math.atan2(-1.26, 7.5) * -s;
    const on = { parent: front };
    face(0.36, 1.74, -1.92, -1.02, 0.1, M.dark, on); face(0.45, 1.64, -1.18, -1.08, 0.13, M.pale, on);
    for (const x of [0.78, 1.36]) { lathe([[0.22, 0], [0.22, 0.09], [0.17, 0.12], [0.15, 0.04]], x * s, -1.55, 0.09, M.steel, 'z', { parent: front, segments: 20 }); lathe([[0.15, 0.03], [0.1, 0.07], [0, 0.09]], x * s, -1.55, 0.09, M.glass, 'z', { parent: front, segments: 16 }); cylinder(0.07, 0.05, x * s, -1.55, 0.12, M.lamp, 'z', { parent: front, segments: 10 }); }
    const hole = (p, d, material) => prism(flip(p, s), -0.3, d, material, { ...on, bevel: 0.03, radius: 0.08 });
    hole([[2.15, -1.95], [2.15, -1.14], [3.3, -1.12], [3.8, -1.25], [4.35, -1.6], [4.5, -1.98]], 0.02, M.black);
    hole([[2.22, -1.88], [2.22, -1.22], [2.95, -1.22], [3.12, -1.4], [3.12, -1.74], [2.95, -1.9]], 0.09, M.pale); hole([[2.3, -1.8], [2.3, -1.3], [2.9, -1.3], [3.02, -1.43], [3.02, -1.7], [2.9, -1.81]], 0.11, M.black);
    hole([[3.2, -1.95], [3.3, -1.68], [4.05, -1.68], [4.25, -1.95]], 0.09, M.pale); hole([[3.28, -1.91], [3.35, -1.73], [4.01, -1.73], [4.14, -1.91]], 0.11, M.black);
    for (let i = 0; i < 6; i++) { box(0.02, 0.46, 0.03, (2.38 + i * 0.105) * s, -1.55, 0.12, M.gun, on); if (i < 4) box(0.62, 0.02, 0.03, 2.64 * s, -1.4 - i * 0.1, 0.12, M.gun, on); }
    for (const x of [3.45, 3.62, 3.79, 3.96]) box(0.02, 0.17, 0.03, x * s, -1.82, 0.12, M.gun, on);
    box(0.08, 0.2, 0.06, 4.42 * s, -1.85, 0.06, M.navRed, on);
    thruster(6.3 * s, -0.25, 11.6, 0.17, [0, 0, -0.065 * s]);
    // Underside plates, gun, thruster, louvre.
    const under = (px, d) => { const [x, z] = [d / 36.8 / 0.99, (957.5 - px) / 36.8]; return [x * s, z]; };
    const lay = (x) => Math.abs(x);
    const low = (x, z) => { const X = lay(x), a = lead(X) - 2.6, b = trail(X); const y0 = botY(X), y1 = topY(X) - 0.62; return z > a ? y0 : y0 + (y1 - y0) * clamp((a - z) / (a - b)); };
    shell([[505, 300], [600, 300], [640, 120], [610, 105], [478, 105]].map((p) => under(...p)), (x, z) => low(x, z) + 0.1, (x, z) => low(x, z) - 0.09, look ? M.accent : M.grey, { cell: 1.3, round: 0 });
    const [gx, gz] = under(522, 178), gy = low(gx, gz);
    cylinder(0.44, 0.12, gx, gy - 0.05, gz, M.steel, 'y', { segments: 24 }); cylinder(0.3, 0.3, gx, gy - 0.16, gz, M.black, 'y', { segments: 14 }); box(0.3, 0.4, 0.5, gx, gy - 0.4, gz, M.gun); gun(gx, gy - 0.55, gz + 0.2, 2.6, 1);
    { const [x, z] = under(552, 242); thruster(x, low(x, z) - 0.05, z, 0.16, [Math.PI, 0, 0]); const [x2, z2] = under(566, 185); box(0.62, 0.06, 0.66, x2, low(x2, z2) - 0.04, z2, M.black, { turn: [0.1, 0.12 * s, 0] }); }
    box(1.0, 0.1, 1.3, 2.75 * s, -2.04, 13.0, M.pale, { bevel: 0.04 }); box(0.3, 0.12, 0.8, 2.9 * s, -2.12, 13.2, M.dark); bar([3.05 * s, -2.1, 13.4], [3.05 * s, -2.12, 16.0], 0.035, 0.035, M.steel);
    box(0.4, 0.14, 1.3, 3.75 * s, -1.55, 9.3, M.grey, { turn: [0.15, -0.9 * s, 0], bevel: 0.05 });
    for (const px of [464, 456]) { const [x, z] = under(px, px === 464 ? 218 : 165); box(0.7, 0.1, 0.34, x, -2.02, z, M.pale); }
  });

  // MARK: Wing panels: upright plates at the wing tips, the side pod, the folded arm.
  both((s) => {
    const X = 10.3, p = (px, py, r) => [...S(px, py, X), r];
    const outline = [p(243, 535, 0.1), p(266, 512, 0.1), p(695, 512, 0.03), p(695, 592, 0.05), p(640, 632, 0.02), p(568, 672, 0.02), p(343, 799, 0.05), p(243, 799, 0.05)];
    slab(rounded(outline, 0.05, 2), 9.9 * s, 10.28 * s, M.hull, { bevel: 0.05 });
    // Raised skins, so the panel reads as layers.
    const layer = (pts, x0, x1, material = M.hull) => slab(pts.map(([a, b]) => S(a, b, X)), x0 * s, x1 * s, material, { bevel: 0.03 });
    layer([[246, 580], [322, 580], [322, 747], [246, 747]], 10.2, 10.33); layer([[330, 598], [349, 598], [349, 697], [330, 697]], 10.2, 10.31);
    layer([[434, 514], [551, 514], [551, 541], [434, 541]], 10.2, 10.32); layer([[416, 547], [632, 547], [632, 592], [416, 592]], 10.2, 10.33);
    for (const [a, b] of [[418, 441], [443, 464], [468, 489], [492, 513], [517, 551], [558, 580], [582, 604], [606, 630]]) { layer([[a + 1, 550], [b - 1, 550], [b - 1, 588], [a + 1, 588]], 10.3, 10.37); layer([[a + 3, 584], [b - 3, 584], [b - 3, 586.5], [a + 3, 586.5]], 10.35, 10.39, M.black); }
    layer([[572, 598], [637, 598], [637, 630], [572, 666], [560, 640]], 10.2, 10.33);
    layer([[643, 514], [692, 514], [692, 590], [643, 626]], 10.0, 10.24);
    // Side pod with its open launcher and two thrusters.
    slab([[348, 596], [522, 596], [546, 604], [546, 640], [500, 676], [348, 676]].map(([a, b]) => S(a, b, X)), 10.1 * s, 10.66 * s, M.hull, { bevel: 0.14 });
    layer([[352, 600], [390, 600], [390, 671], [352, 671]], 10.6, 10.69, M.black); layer([[359, 603], [386, 603], [386, 668], [359, 668]], 10.62, 10.71, M.pale);
    for (const y of [614, 624, 636, 646, 657]) layer([[361, y], [384, y], [384, y + 2], [361, y + 2]], 10.68, 10.735, M.black);
    slab(rounded([p(406, 604, 0.15), p(440, 604, 0.15), p(440, 672, 0.15), p(406, 672, 0.15)], 0.15), 10.6 * s, 10.7 * s, M.dark, { bevel: 0.03 });
    for (const y of [616, 660]) lathe([[0.19, 0], [0.19, 0.08], [0.13, 0.08], [0.11, 0.0], [0, 0]], 10.68 * s, S(0, y, X)[1], S(423, 0, X)[0], M.black, 'x', { segments: 16 }).rotation.z = -Math.PI / 2 * s;
    layer([[409, 630], [412, 630], [412, 646], [409, 646]], 10.68, 10.72, M.lamp); layer([[446, 629], [469, 629], [469, 641], [446, 641]], 10.62, 10.69, M.pale); layer([[446, 645], [466, 645], [466, 656], [446, 656]], 10.62, 10.69, M.black); layer([[457, 647], [460, 647], [460, 653], [457, 653]], 10.66, 10.71, M.screen);
    slab(rounded([p(511, 609, 0.1), p(532, 609, 0.1), p(532, 650, 0.1), p(511, 650, 0.1)], 0.1), 10.6 * s, 10.69 * s, M.grey, { bevel: 0.03 }); for (const y of [615, 627, 639]) layer([[515, y], [528, y], [528, y + 9], [515, y + 9]], 10.66, 10.71, M.black);
    for (const y of [606, 623, 646, 664]) layer([[342, y], [346, y], [346, y + 6], [342, y + 6]], 10.25, 10.36, M.black);
    // White foot edge, trailing blade, top rail, lamps.
    slab([S(249, 799, X), S(341, 799, X), S(335, 807, X), S(249, 807, X)], 9.95 * s, 10.24 * s, M.pale, { bevel: 0.02 });
    for (let i = 0; i < 9; i++) layer([[262 + i * 8.5, 792], [265 + i * 8.5, 792], [265 + i * 8.5, 800], [262 + i * 8.5, 800]], 10.2, 10.31, M.black);
    slab([S(640, 510, X), S(762, 510, X), S(760, 517, X), S(640, 517, X)], 10.02 * s, 10.16 * s, M.pale, { bevel: 0.02 }); box(0.1, 0.06, 0.2, 10.16 * s, S(0, 513, X)[1], S(748, 0, X)[0], M.black);
    box(0.24, 0.05, 6.6, 10.08 * s, S(0, 511, X)[1], 11.6, M.dark); for (const z of [14.6, 13.2, 11.9, 9.6]) box(0.1, 0.05, 0.5, 10.08 * s, 0.65, z, M.black);
    box(0.13, 0.5, 0.06, 10.08 * s, -0.55, 16.13, M.pale); box(0.06, 0.34, 0.06, 10.08 * s, -0.55, 16.16, M.lamp); box(0.14, 0.08, 0.14, 10.32 * s, -0.4, 16.0, s > 0 ? M.navRed : M.navGreen);
    // Inner side: root of the wing, stepped plates.
    slab([[14.1, 0.2], [9.6, 0.2], [9.2, -0.4], [9.2, -2.0], [11.0, -2.9], [14.1, -2.9]], 9.45 * s, 9.94 * s, M.dark, { bevel: 0.08 });
    slab([S(420, 545, X), S(640, 545, X), S(640, 594, X), S(420, 594, X)], 9.72 * s, 9.94 * s, M.dark, { bevel: 0.04 }); for (let i = 0; i < 8; i++) box(0.05, 0.75, 0.06, 9.7 * s, -0.6, 12.0 - i * 0.55, M.black);
    // Arm: two hinged links ending in a wheel, with struts, all inboard of the panel.
    const a = (px, py) => S(px, py, 9.3), at = (px, py, x) => { const [z, y] = a(px, py); return [x * s, y, z]; };
    slab([a(212, 704), a(243, 692), a(300, 690), a(300, 740), a(243, 744), a(200, 738), a(150, 768), a(128, 760), a(140, 742)], 9.32 * s, 9.62 * s, M.dark, { bevel: 0.05, radius: 0.12 });
    slab([a(178, 716), a(205, 702), a(212, 716), a(148, 764), a(126, 768)], 9.18 * s, 9.72 * s, look ? M.accent : M.hull, { bevel: 0.06 });
    slab([a(192, 772), a(243, 756), a(300, 760), a(300, 778), a(243, 778), a(192, 794)], 9.36 * s, 9.6 * s, M.gun, { bevel: 0.05 });
    bar(at(137, 790, 9.46), at(192, 787, 9.46), 0.16, 0.16, M.pale); bar(at(150, 760, 9.46), at(236, 716, 9.46), 0.2, 0.14, M.gun);
    const wheel = (px, py, r, x, w, m1 = M.black) => {
      const [z, y] = a(px, py), h = w / 2;
      cylinder(r, w, x * s, y, z, m1, 'x', { segments: 18, bevel: 0.05 });
      for (const e of [1, -1]) {
        const cap = lathe([[r * 0.68, h - 0.01], [r * 0.66, h + 0.04], [r * 0.4, h + 0.04], [r * 0.36, h + 0.01], [r * 0.2, h + 0.01], [r * 0.18, h + 0.08], [0, h + 0.08]], x * s, y, z, M.steel, 'x', { segments: 14 });
        if (e < 0) cap.rotation.z = Math.PI / 2;
      }
    };
    wheel(137, 777, 0.36, 9.46, 0.5); wheel(226, 718, 0.4, 9.42, 0.66); wheel(191, 787, 0.15, 9.46, 0.4, M.pale); wheel(300, 768, 0.42, 9.18, 0.5, M.gun); wheel(526, 704, 0.36, 9.72, 0.5); wheel(300, 700, 0.3, 9.1, 0.4, M.gun);
    slab([a(300, 690), a(520, 684), a(545, 700), a(535, 722), a(490, 734), a(300, 782)], 9.5 * s, 9.94 * s, M.dark, { bevel: 0.08 });
    for (let i = 0; i < 8; i++) box(0.3, 0.12, 0.1, 9.46 * s, a(0, 746)[1] - i * 0.02, 16.0 - i * 0.18, M.black);
    box(0.02, 0.07, 0.3, 9.74 * s, ...a(183, 722).reverse(), M.amber, { turn: [0.6, 0, 0] });
  });

  // MARK: Nacelles.
  both((s) => {
    const X = POD * s;
    // Upper shell: half rings from skirt to skirt, thin, opening toward the back.
    const half = curve([[-3.5, 0.9], [-4.1, 1.35], [-4.45, 1.66], [-5.15, 2.25], [-9.1, 2.27], [-10.2, 1.92], [-13.4, 1.4]]);
    const skirt = curve([[-3.5, 2.35], [-4.45, 2.28], [-5.2, 2.2], [-6, 2.4], [-8.1, 3.05], [-10.6, 4.05], [-13.4, 4.25]]);
    const flatness = curve([[-3.5, 0.55], [-6, 0.75], [-13.4, 0.62]]);
    const dome = curve([[-3.5, 2.85], [-4.6, 3.2], [-5.6, 3.75], [-6.2, 4.1], [-7.6, 4.6], [-9.2, 4.8], [-11, 4.88], [-13.4, 4.86]]);
    const roof = (z) => dome(z) - 0.6 * smooth(-4.7, -5.5, z) * (1 - smooth(-7.6, -10.4, z));
    const arc = (z, d, o = 0) => Array.from({ length: 19 }, (_, i) => {
      const a = Math.PI * (i / 18), c = Math.cos(a), w = half(z) - d;
      const flat = flatness(z);
      return [X + Math.sign(c) * Math.pow(Math.abs(c), flat) * w, skirt(z) + (roof(z) - d - skirt(z)) * Math.pow(Math.sin(a), 0.85) + o, z];
    });
    const ring = (z) => [...arc(z, 0), ...arc(z, 0.13).reverse()];
    skin([-3.5, -4.0, -4.45, -5.15, -5.8, -6.6, -7.4, -8.2, -9.1, -10.2, -11.2, -12.3, -13.4].map(ring), M.pod, { crease: 33 });
    // Forehead: a raised dome ending in a wall, with a dark slanted slit either side of its tip.
    const onShell = (z, w) => { const c = Math.pow(clamp(w / half(z)), 1 / flatness(z)); return skirt(z) + (roof(z) - skirt(z)) * Math.pow(Math.sqrt(1 - c * c), 0.85); };
    const brow = curve([[-5.2, 0.1], [-5.35, 0.3], [-5.7, 0.64], [-6.2, 0.98], [-6.8, 1.26], [-7.6, 1.46], [-9, 1.6], [-10.4, 1.6]]);
    const lid = (z) => { const y = onShell(z, brow(z)); return Math.min(dome(z) - 0.04, y + 0.62 * (1 - smooth(-7.2, -10, z)) + 0.03); };
    const browZ = [-5.2, -5.35, -5.7, -6.2, -6.8, -7.6, -8.3, -9, -9.7, -10.35];
    skin(browZ.map((z) => {
      const w = brow(z), y = lid(z);
      const top = Array.from({ length: 13 }, (_, i) => { const a = (Math.PI * i) / 12; return [X + Math.cos(a) * (w - 0.05), y + (dome(z) - y) * Math.pow(Math.sin(a), 0.8), z - 0.04]; });
      return [[X + w, onShell(z, w) - 0.15, z], ...top, [X - w, onShell(z, w) - 0.15, z]];
    }), M.pod, { crease: 40 });
    both((e) => {
      const q = [-5.33, -5.7, -6.2, -6.8, -7.35].map((z) => { const w = brow(z), lo = onShell(z, w), hi = lid(z); return [[X + (w + 0.035) * e, lo + (hi - lo) * 0.16, z + 0.05], [X + (w + 0.02) * e, lo + (hi - lo) * 0.88, z + 0.03]]; });
      const tris = [];
      for (let i = 0; i + 1 < q.length; i++) { const [a, b, c, d] = [q[i][0], q[i + 1][0], q[i + 1][1], q[i][1]]; for (const t of [[a, b, c], [a, c, d]]) tris.push(e * (s > 0 ? 1 : 1) > 0 ? t : [t[0], t[2], t[1]]); }
      soup(tris, M.black);
    });
    // Tongue with its two red stripes.
    skin([[[-0.62, 2.9, -4.2], [0.62, 2.9, -4.2], [0.62, 2.55, -4.2], [-0.62, 2.55, -4.2]], [[-0.4, 2.86, -3.45], [0.4, 2.86, -3.45], [0.4, 2.4, -3.6], [-0.4, 2.4, -3.6]], [[-0.36, 2.72, -3.22], [0.36, 2.72, -3.22], [0.36, 2.3, -3.5], [-0.36, 2.3, -3.5]], [[-0.33, 1.5, -3.02], [0.33, 1.5, -3.02], [0.33, 1.5, -3.3], [-0.33, 1.5, -3.3]]].map((r) => r.map(([x, y, z]) => [X + x, y, z])), M.frame, { crease: 25 });
    for (const d of [-0.13, 0.13]) bar([X + d, 2.68, -3.2], [X + d, 1.6, -3.02], 0.18, 0.05, M.red);
    // Face: eyes, jaw bars, two hatch frames with hot grilles.
    slab([[-3.75, 2.55], [-4.3, 2.7], [-7.5, 3.4], [-9, 3.6], [-9, -0.5], [-4.6, -0.5], [-3.6, 0.2]], X - 1.35, X + 1.35, M.black, { bevel: 0.2 });
    both((e) => {
      const x = X + e;
      box(0.95, 0.16, 0.5, X + 0.86 * e, 2.12, -3.7, M.gun, { turn: [0, 0.35 * e, 0.12 * e], bevel: 0.05 }); box(0.95, 0.12, 0.5, X + 0.86 * e, 1.82, -3.62, M.frame, { turn: [0, 0.35 * e, -0.1 * e], bevel: 0.04 }); box(0.7, 0.12, 0.05, X + 0.84 * e, 1.98, -3.45, M.steel, { turn: [0, 0.35 * e, 0] });
      bar([X + 0.35 * e, 1.42, -3.3], [X + 1.0 * e, 1.6, -3.45], 0.1, 0.12, M.black); bar([X + 1.0 * e, 1.6, -3.45], [X + 1.55 * e, 1.75, -4.0], 0.1, 0.12, M.black);
      box(0.4, 0.28, 0.1, X + 0.6 * e, 1.24, -3.5, M.steel); box(0.34, 0.24, 0.1, X + 1.1 * e, 1.24, -3.55, M.pale);
      const f = [[0.1, 0.85], [0.95, 0.85], [0.82, -0.35], [0.1, -0.35]].map(([a, y]) => [X + a * e, y, -3.36 - (y - 0.85) * -0.22]);
      f.forEach((q, i) => bar(q, f[(i + 1) % 4], 0.09, 0.12, M.gun));
      box(0.5, 0.22, 0.08, X + 0.5 * e, 0.6, -3.5, M.black); for (let i = 0; i < 5; i++) box(0.44, 0.035, 0.05, X + 0.46 * e, 0.26 - i * 0.085, -3.6, M.heat);
      slab([[-3.7, 1.5], [-4.6, 1.5], [-4.9, -0.45], [-3.95, -0.45]], X + 1.1 * e, X + 1.5 * e, M.black, { bevel: 0.05 }); box(0.12, 0.9, 0.1, X + 1.3 * e, 0.5, -3.85, M.gun, { turn: [0.15, 0, 0] });
      // Ribbed flank between shell and jaw, and the jaw itself.
      slab([S(1168, 520, 12), S(1290, 400, 12), S(1380, 388, 12), S(1500, 350, 12), S(1500, 500, 12), S(1185, 540, 12)], X + 1.2 * e, X + 1.72 * e, M.gun, { bevel: 0.05 });
      for (const [a, b, c, d] of [[1185, 522, 1302, 398], [1200, 528, 1330, 396]]) { const [z0, y0] = S(a, b, 12.8), [z1, y1] = S(c, d, 12.8); bar([X + 1.76 * e, y0, z0], [X + 1.76 * e, y1, z1], 0.1, 0.2, M.frame); }
      slab([S(1280, 470, 12), S(1330, 418, 12), S(1385, 410, 12), S(1385, 424, 12), S(1340, 430, 12), S(1310, 464, 12), S(1380, 464, 12), S(1380, 478, 12), S(1280, 482, 12)], X + 1.7 * e, X + 1.84 * e, M.frame, { bevel: 0.03 });
      slab([S(1183, 553, 13), S(1205, 520, 13), S(1234, 494, 13), S(1540, 492, 13), S(1541, 543, 13), S(1335, 582, 13), S(1200, 562, 13)], X + 1.45 * e, X + 2.12 * e, M.pod, { bevel: 0.14 });
      slab([S(1190, 556, 13), S(1216, 540, 13), S(1300, 556, 13), S(1541, 532, 13), S(1541, 546, 13), S(1335, 586, 13), S(1200, 566, 13)], X + 1.5 * e, X + 2.16 * e, look?.band ? M.accent : M.grey, { bevel: 0.1 });
      box(0.05, 0.14, 0.62, X + 2.16 * e, -0.2, S(1400, 0, 13)[0], M.black); for (const d of [-0.1, 0, 0.1]) box(0.04, 0.05, 0.06, X + 2.19 * e, -0.2, S(1401, 0, 13)[0] + d, M.navRed);
      // Machinery: boxes, tanks, bent pipes.
      const m = (px, py, d) => { const [z, y] = S(px, py, 12.8); return [X + d * e, y, z]; };
      box(0.4, 0.5, 0.75, ...m(1420, 428, 1.7), M.frame, { bevel: 0.06 }); box(0.3, 0.4, 1.3, ...m(1425, 460, 1.82), M.pale, { bevel: 0.05 }); box(0.06, 0.24, 0.8, ...m(1415, 460, 2.0), M.black); for (let i = 0; i < 5; i++) box(0.07, 0.2, 0.05, ...m(1401 + i * 7, 460, 2.02), M.steel);
      for (let i = 0; i < 6; i++) box(0.1, 0.2, 0.09, ...m(1402 + i * 9, 480, 1.86), M.black);
      pipe([m(1375, 487, 1.8), m(1533, 487, 1.8)], 0.11, M.steel, { segments: 10 });
      pipe([m(1425, 409, 1.75), m(1512, 409, 1.75)], 0.22, M.gun, { segments: 12 }); for (const q of [1432, 1508]) { const [x0, y0, z0] = m(q, 409, 1.75); cylinder(0.25, 0.12, x0, y0, z0, M.steel, 'z', { segments: 14 }); }
      pipe([m(1512, 409, 1.75), m(1540, 411, 1.72), m(1546, 428, 1.7), m(1620, 428, 1.6)], 0.13, M.gun, { bend: 0.3 });
      pipe([m(1470, 470, 1.8), m(1500, 470, 1.8), m(1545, 455, 1.7), m(1590, 440, 1.5)], 0.16, M.gun, { bend: 0.4 });
      pipe([m(1495, 391, 1.45), m(1588, 391, 1.45), m(1590, 340, 1.4)], 0.15, M.gun, { bend: 0.5 }); pipe([m(1488, 385, 1.7), m(1500, 364, 1.7), m(1570, 366, 1.65), m(1582, 384, 1.6)], 0.06, M.steel, { segments: 6 });
      pipe([m(1540, 512, 1.7), m(1590, 512, 1.6), m(1592, 450, 1.5)], 0.14, M.gun, { bend: 0.4 }); pipe([m(1450, 566, 1.3), m(1530, 566, 1.3), m(1545, 548, 1.3)], 0.1, M.steel, { segments: 8 });
      box(0.1, 0.3, 1.2, ...m(1540, 377, 1.35), M.dark); for (const q of [1532, 1545]) box(0.04, 0.12, 0.12, ...m(q, 372, 1.42), M.lamp);
    });
    // Vertical bar through the hatches, underside grille, handles.
    bar([X, 1.5, -3.25], [X, -0.4, -3.45], 0.1, 0.14, M.steel); cylinder(0.12, 0.4, X, 1.35, -3.32, M.frame, 'y', { segments: 10 });
    box(1.9, 0.18, 3.6, X, -0.55, -6.2, M.dark, { bevel: 0.06 }); for (let i = 0; i < 5; i++) box(0.24, 0.14, 1.6, X - 0.72 + i * 0.36, -0.68, -5.1, M.black, { bevel: 0.04 }); box(1.9, 0.1, 0.6, X, -0.64, -7.6, M.gun); for (const e of [-1, 1]) box(0.5, 0.07, 0.2, X + 0.5 * e, -0.62, -4.0, M.pale);
    // Lower barrel, then the main engine above and behind it.
    const Y0 = 0.98, Y1 = 2.82;
    lathe([[0, -6.2], [1.45, -6.2], [1.5, -2.2], [1.42, -2.1], [1.42, -1.0], [1.6, -0.9], [1.64, -0.1], [1.5, 0.05], [1.5, 0.4], [1.62, 0.45], [1.62, 0.7], [1.35, 0.78], [0, 0.78]].map(([r, h]) => [r, -h]).reverse(), X, Y0, -12.5, M.gun, 'z', { segments: 32 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.2; if (Math.sin(a) > 0.5) continue; box(0.3, 0.12, 0.8, X + Math.cos(a) * 1.64, Y0 + Math.sin(a) * 1.64, -12.95, i % 3 ? M.black : M.steel, { turn: [0, 0, a - Math.PI / 2] }); }
    lathe([[1.36, 0], [1.36, 0.05], [1.1, 0.07], [1.05, 0.0]], X, Y0, -13.3, M.pale, 'z', { segments: 28 }).rotation.x = -Math.PI / 2;
    for (const [x, y] of [[-0.95, 0.1], [-0.42, -0.98], [0.42, -0.98], [0.95, 0.1]]) { cylinder(0.24, 0.12, X + x, Y0 + y, -13.36, M.steel, 'z', { segments: 16 }); cylinder(0.12, 0.16, X + x, Y0 + y, -13.38, M.black, 'z', { segments: 10 }); }
    box(0.3, 1.0, 0.4, X, 0.4, -13.5, M.gun); for (const e of [-1, 1]) { slab([[-13.3, 1.0], [-14.9, 1.25], [-14.7, 1.0], [-13.9, 0.2], [-13.3, 0.1]], X + 0.42 * e, X + 0.62 * e, M.pale, { bevel: 0.03 }); pipe([[X + 0.9 * e, 0.9, -13.2], [X + 0.75 * e, 0.62, -14.6], [X + 0.7 * e, 0.95, -15.2], [X + 0.6 * e, 1.4, -15.2]], 0.05, M.steel, { segments: 6 }); }
    const E = -16.45;
    lathe([[1.15, -8.2], [1.4, -8.0], [1.42, -4.9], [1.52, -4.8], [1.56, -3.85], [1.46, -3.75], [1.46, -3.0], [1.56, -2.95], [1.56, -2.5], [1.62, -2.4], [1.63, -0.15], [1.58, 0], [1.46, 0], [1.42, -0.3], [1.28, -1.6], [1.05, -2.5], [0, -2.5]].map(([r, h]) => [r, h]), X, Y1, E, M.steel, 'z', { segments: 36 }).rotation.x = -Math.PI / 2;
    lathe([[1.485, -4.72], [1.6, -4.7], [1.6, -3.95], [1.485, -3.93]], X, Y1, E, M.dark, 'z', { segments: 36 }).rotation.x = -Math.PI / 2;
    for (const [z, r, w] of [[-14.05, 1.64, 0.06], [-14.95, 1.655, 0.05], [-15.95, 1.66, 0.28]]) lathe([[r - 0.04, -w / 2], [r, -w / 2], [r, w / 2], [r - 0.04, w / 2]], X, Y1, z, M.gun, 'z', { segments: 36 });
    for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; box(0.05, 0.02, 0.26, X + Math.cos(a) * 1.665, Y1 + Math.sin(a) * 1.665, -15.95, M.steel, { turn: [0, 0, a - Math.PI / 2] }); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; box(0.05, 0.05, 0.8, X + Math.cos(a) * 1.63, Y1 + Math.sin(a) * 1.63, -14.5, M.gun, { turn: [0, 0, a - Math.PI / 2] }); box(0.42, 0.06, 0.5, X + Math.cos(a) * 1.5, Y1 + Math.sin(a) * 1.5, -13.1, i % 2 ? M.pale : M.black, { turn: [0, 0, a - Math.PI / 2] }); }
    for (const a of [-0.75, 0.75, 2.4, 3.9]) { const x = X + Math.cos(a) * 1.72, y = Y1 + Math.sin(a) * 1.72; bar([x, y, -11.9], [x, y, -14.3], 0.05, 0.05, M.steel); box(0.45, 0.07, 0.9, X + Math.cos(a) * 1.67, Y1 + Math.sin(a) * 1.67, -15.1, M.pale, { turn: [0, 0, a - Math.PI / 2] }); }
    // Inside the nozzle: ribs, the glowing ring and its core.
    lathe([[1.44, 0.0], [1.52, 0.03], [1.56, 0]], X, Y1, E + 0.02, M.pale, 'z', { segments: 36 }).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; bar([X + Math.cos(a) * 1.4, Y1 + Math.sin(a) * 1.4, E + 0.25], [X + Math.cos(a) * 1.24, Y1 + Math.sin(a) * 1.24, E + 1.5], 0.05, 0.06, M.black); }
    lathe([[1.02, 0], [0.98, 0.18], [0.72, 0.2], [0.7, 0]], X, Y1, E + 2.35, M.black, 'z', { segments: 32 }).rotation.x = -Math.PI / 2;
    lathe([[0.72, 0], [0.62, 0.16], [0.38, 0.2], [0.34, 0.1]], X, Y1, E + 2.3, M.glow, 'z', { segments: 32 }).rotation.x = -Math.PI / 2;
    lathe([[0.34, 0.02], [0.3, 0.14], [0, 0.24]], X, Y1, E + 2.3, M.lamp, 'z', { segments: 20 }).rotation.x = -Math.PI / 2;
    // Yoke over the engine, behind the shell.
    box(1.1, 0.2, 0.7, X, 4.5, -13.75, M.gun, { bevel: 0.05 }); cylinder(0.12, 0.9, X, 4.62, -13.9, M.steel, 'x', { segments: 12 }); both((e) => { slab([[-13.2, 4.75], [-13.7, 4.8], [-14.2, 4.45], [-13.2, 4.3]], X + 0.5 * e, X + 0.64 * e, M.pale, { bevel: 0.03 }); box(0.7, 0.24, 1.0, X + 1.0 * e, 4.0, -13.7, M.dark, { turn: [0, 0, -0.75 * e], bevel: 0.05 }); pipe([[X + 1.4 * e, 4.35, -11.4], [X + 1.5 * e, 4.35, -13.0], [X + 1.5 * e, 3.6, -13.2]], 0.07, M.steel, { segments: 6 }); });
    // Mount toward the pylon.
    cylinder(1.05, 0.8, X - 1.85 * s, 1.95, -9.0, M.black, 'x', { segments: 28 }); box(0.6, 1.5, 3.2, X - 1.55 * s, 1.9, -9.2, M.gun, { bevel: 0.12 });
  });

  // MARK: Belly: pale ring, bulge, ribs, light bars.
  {
    const u = (px, d, y = -3.8) => [(d / 36.8) * 1.02, (957.5 - px) / 36.8];
    const sym = (p) => { const q = p.map((a) => u(...a)); return [...q, ...q.map(([x, z]) => [-x, z]).reverse()]; };
    const low = (x, z) => keel(z);
    const plate = (o, t, material, cell = 1.6) => shell(o, (x, z) => low(x, z) + 0.05, (x, z) => low(x, z) - t, material, { cell, round: t > 0.12 ? 0.05 : 0 });
    // The ring is laid as bands: neck, V, long sides, back.
    plate(sym([[485, 27], [600, 27]]), 0.12, M.belly);
    both((s) => {
      const f = (p) => p.map((a) => { const [x, z] = u(...a); return [x * s, z]; });
      plate(f([[598, 28], [612, 6], [772, 72], [772, 97], [762, 97]]), 0.12, M.belly); plate(f([[770, 72], [1088, 72], [1088, 97], [770, 97]]), 0.12, M.belly);
      plate(f([[1086, 72], [1164, 42], [1192, 42], [1192, 58], [1086, 97]]), 0.12, M.belly);
      plate(f([[500, 34], [596, 34], [760, 104], [830, 104], [830, 128], [700, 128]]), 0.06, M.grey); plate(f([[1090, 102], [1190, 66], [1190, 110], [1100, 128]]), 0.06, M.grey);
      plate(f([[832, 102], [1086, 102], [1086, 136], [832, 136]]), 0.05, M.grey);
      for (let i = 0; i < 6; i++) { const [, z] = u(852 + i * 43, 0); bar([3.02 * s, -3.75, z], [3.86 * s, -3.75, z], 0.26, 0.08, M.belly); bar([3.86 * s, -3.75, z], [4.95 * s, -2.86, z], 0.26, 0.08, M.belly); box(0.5, 0.07, 0.42, 3.86 * s, -3.72, z, M.black); box(0.12, 0.1, 0.26, 5.12 * s, -2.72, z, M.belly); }
      for (const [px, d] of [[565, 40], [860, 86], [1030, 86], [768, 82], [820, 108]]) { const [x, z] = u(px, d); box(0.18, 0.06, 0.36, x * s, low(x, z) - 0.14, z, M.dark); box(0.08, 0.07, 0.2, x * s, low(x, z) - 0.15, z, M.lamp); }
      for (const px of [675, 740, 800, 1010]) { const [x, z] = u(px, px < 760 ? 40 + (px - 612) * 0.41 : 97); box(0.08, 0.06, 0.34, x * s, low(x, z) - 0.13, z, M.black); }
    });
    plate(sym([[1168, 42], [1192, 42]]), 0.12, M.belly); plate(sym([[772, 72], [803, 72]]), 0.12, M.belly); plate(sym([[626, 2], [774, 66]]), 0.05, M.grey);
    // Bulge under the hold, hollowed for a small hatch.
    loft([[4.1, 1.55, 0.05], [2.9, 1.9, 0.42], [-2.9, 1.9, 0.42], [-5.6, 1.15, 0.05]].map(([z, w, d]) => ({ z, p: [[-w - 0.1, -3.6], [w + 0.1, -3.6], [w - 0.25, -3.65 - d], [-w + 0.25, -3.65 - d]] })), M.grey, { radius: 0.08, steps: 1, crease: 15 });
    box(1.6, 0.05, 4.0, 0, -4.08, -1.0, M.black); box(1.36, 0.06, 2.6, 0, -4.1, -1.7, M.dark); box(1.3, 0.07, 0.55, 0, -4.1, 0.5, M.gun); cylinder(0.16, 0.08, 0, -4.12, 0.5, M.black, 'y', { segments: 12 }); box(0.07, 0.05, 0.22, 0, -4.02, 2.6, M.lamp);
    // Cross beam between the gear housings, ribbed.
    box(3.7, 0.5, 3.1, 0, -3.72, -7.75, M.grey, { bevel: 0.1 }); box(0.03, 0.02, 3, 0, -3.98, -7.75, M.black); box(3.6, 0.02, 0.04, 0, -3.98, -7.5, M.black);
    for (const z of [-6.35, -9.2]) for (let i = 0; i < 9; i++) box(0.34, 0.1, 0.36, -1.6 + i * 0.4, -3.98, z, M.belly);
    box(3.4, 0.16, 0.5, 0, -3.66, -9.75, M.belly, { bevel: 0.04 }); both((s) => box(1.6, 0.14, 0.45, 2.7 * s, -3.64, -9.75, M.belly)); box(0.2, 0.05, 0.45, 0, -3.76, -9.75, M.dark);
    // Hinge bed of the ramp.
    box(5.4, 0.3, 0.9, 0, -3.62, -10.7, M.black); for (let i = 0; i < 14; i++) box(0.24, 0.2, 0.16, -2.5 + i * 0.385, -3.72, -11.1, i % 2 ? M.gun : M.steel); cylinder(0.09, 5.5, 0, -3.62, -11.3, M.steel, 'x', { segments: 10 });
    // Nose underside: well of the front legs.
    box(1.9, 0.3, 2.4, 0, -3.0, 13.6, M.dark, { bevel: 0.08 }); box(1.5, 0.34, 1.9, 0, -3.03, 13.7, M.black);
    both((s) => { box(0.12, 0.7, 1.3, 1.08 * s, -3.1, 13.6, M.gun, { bevel: 0.05 }); cylinder(0.24, 0.16, 1.14 * s, -3.15, 13.3, M.steel, 'x', { segments: 16 }); });
  }

  // MARK: Rear: cheeks around the ramp, beam, opening lights.
  const slope = (y) => -11.3 - (y + 3.6) * 0.97;
  const open = curve([[-3.6, 2.76], [-2.9, 2.86], [1.05, 1.8]]);
  const outer = curve([[-3.6, 3.35], [-2.6, 4.2], [-1.2, 4.88], [0.02, 4.88], [0.06, 3.0], [1.05, 2.9]]);
  both((s) => {
    skin([-3.6, -2.9, -2.6, -1.2, 0.02, 0.06, 1.05].map((y) => [[open(y) * s, y, -10.95], [outer(y) * s, y, -10.95], [outer(y) * s, y, slope(y) + 0.12], [(outer(y) - 0.12) * s, y, slope(y)], [open(y) * s, y, slope(y)]]), M.dark, { crease: 12 });
    // Bright bevel at the outer edge, frame and lamps around the opening.
    const p = (x, y, d = 0.03) => [x * s, y, slope(y) - d];
    bar(p(outer(-3.6) + 0.02, -3.6), p(outer(-2.6) + 0.02, -2.6), 0.14, 0.14, M.pale); bar(p(outer(-2.6) + 0.02, -2.6), p(outer(-1.2) + 0.02, -1.2), 0.14, 0.14, M.pale); bar(p(outer(-1.2), -1.2), p(outer(0), 0.0), 0.1, 0.1, M.grey);
    bar(p(open(-3.5) + 0.14, -3.5), p(open(-2.9) + 0.14, -2.9), 0.26, 0.1, M.gun); bar(p(open(-2.9) + 0.14, -2.9), p(open(1.0) + 0.14, 1.0), 0.26, 0.1, M.gun);
    for (const y of [-1.75, 0.0, 0.55]) { const q = p(open(y) + 0.14, y, 0.1); box(0.07, 0.22, 0.06, ...q, M.lamp, { turn: [0.8, 0, 0.25 * s] }); }
    slab([[-12.3, -1.0], [-14.4, -0.3], [-13.6, -1.1]], 3.6 * s, 3.62 * s, M.black, { bevel: 0.001 });
    for (let i = 0; i < 3; i++) bar(p(3.7 + i * 0.16, -1.2 + i * 0.1, 0.02), p(3.95 + i * 0.16, -1.0 + i * 0.1, 0.02), 0.04, 0.03, M.gun);
    // Inner door sills with hydraulic jacks.
    bar([(open(-2.9) - 0.12) * s, -2.8, -11.6], [(open(0.3) - 0.14) * s, 0.4, -14.6], 0.12, 0.12, M.steel);
  });
  // Upper beam and the deck joining it to the tail.
  prism(whole([[2.9, 1.0], [3.0, 1.3], [2.7, 2.4]]), -15.55, -10.9, M.dark, { bevel: 0.12 });
  // Lintel closing the gap between the hold's ceiling and the beam.
  prism(whole([[1.0, 0.92], [2.4, 0.3], [2.95, 0.0], [2.95, 1.6]]), -11.36, -10.9, M.dark);
  box(5.3, 0.36, 0.45, 0, 1.45, -15.6, M.gun, { bevel: 0.08 }); both((s) => { box(1.9, 0.2, 0.08, 1.5 * s, 1.5, -15.84, M.pale); bar([2.5 * s, 1.9, -13.4], [1.6 * s, 1.7, -15.7], 0.5, 0.26, M.pale); box(0.5, 0.1, 0.3, 1.2 * s, 1.68, -15.6, M.steel); });
  box(0.7, 0.24, 0.1, 0, 1.5, -15.84, M.lamp); box(4.6, 0.14, 0.4, 0, 1.17, -15.62, M.pale);
  for (let i = 0; i < 5; i++) { const x = -0.92 + i * 0.46; box(0.34, 0.34, 0.12, x, 0.78, slope(0.78) - 0.16, i % 2 ? M.gun : M.black, { turn: [0.8, 0, 0] }); }

  // MARK: Gear housings either side of the belly: a deep frame, open outward around the leg.
  both((s) => {
    const o = (g = 0) => flip([[1.9 + g, -3.5], [2.2 + g, -4.32 + g], [3.7 - g, -4.32 + g], [5.95 - g, -2.95], [5.95 - g, -1.15], [5.55 - g, -0.45], [4.3, 0.1], [2.6, -3.2]], s);
    prism(o(), -6.65, -6.1, M.dark, { bevel: 0.07 }); prism(o(), -9.3, -8.72, M.dark, { bevel: 0.07 });
    // Over the opening and inside the well.
    prism(flip([[4.45, -2.3], [5.92, -2.3], [5.92, -1.15], [5.5, -0.45], [4.4, 0.1]], s), -8.8, -6.6, M.grey, { bevel: 0.04 });
    prism(flip([[2.0, -3.5], [2.25, -4.22], [3.5, -4.22], [4.3, -3.75], [4.3, -2.5], [3.0, -3.2]], s), -8.8, -6.6, M.grey, { bevel: 0.03 });
    prism(flip([[4.2, -3.8], [4.5, -3.7], [4.5, -2.2], [4.2, -2.2]], s), -8.8, -6.6, M.black, { bevel: 0.01 });
    for (const z of [-6.05, -9.35]) { bar([1.95 * s, -3.6, z], [2.25 * s, -4.28, z], 0.1, 0.2, M.frame); bar([2.25 * s, -4.28, z], [3.68 * s, -4.28, z], 0.1, 0.2, M.frame); bar([3.68 * s, -4.28, z], [5.9 * s, -2.94, z], 0.1, 0.24, M.frame); bar([5.88 * s, -2.94, z], [5.88 * s, -1.2, z], 0.1, 0.24, M.frame); }
    prism(flip([[3.2, -3.9], [3.7, -4.1], [5.65, -2.9], [5.65, -1.4], [4.9, -1.4], [4.9, -2.6]], s), -9.36, -9.28, M.frame, { bevel: 0.02 });
    for (const [x, y] of [[5.4, -3.0], [5.4, -1.8], [3.7, -3.95]]) cylinder(0.08, 0.05, x * s, y, -9.4, M.black, 'z', { segments: 10 });
    for (let i = 0; i < 4; i++) for (const z of [-6.35, -9.0]) box(0.04, 0.06, 0.06, 5.96 * s, -1.4 - i * 0.42, z, M.steel);
    box(0.05, 0.16, 0.36, 5.95 * s, -2.05, -6.95, M.pale); bar([5.98 * s, -2.35, -6.7], [5.98 * s, -2.35, -8.7], 0.06, 0.08, M.steel);
    for (const z of [-6.75, -8.62]) bar([5.7 * s, -2.5, z], [4.6 * s, -3.6, z], 0.08, 0.12, M.steel);
    box(1.2, 0.03, 1.5, 3.0 * s, -4.25, -7.7, M.dark);
  });

  // MARK: Front legs: a pair of claws under the nose, folded forward in flight.
  const deg = Math.PI / 180;
  both((s) => {
    const leg = group(`Gear_${side(s)}F`, 0.72 * s, -2.95, 13.4);
    leg.rotation.x = -52 * deg;
    const foot = GROUND + 2.95; // sole height in the leg's own axes when lowered
    cylinder(0.17, 0.5, 0, 0, 0, M.gun, 'x', { parent: leg, segments: 14 });
    slab([[-0.2, 0.1], [0.2, 0.14], [0.72, -0.85], [0.62, -1.05], [0.35, -1.0]], -0.12, 0.12, M.grey, { parent: leg, bevel: 0.04 });
    cylinder(0.16, 0.34, 0, -0.95, 0.52, M.steel, 'x', { parent: leg, segments: 14 });
    slab([[0.4, -0.85], [0.68, -0.85], [0.62, -2.2], [0.36, -2.2]], -0.1, 0.1, M.frame, { parent: leg, bevel: 0.03 });
    bar([0, -1.1, 0.3], [0, -2.2, 0.1], 0.08, 0.08, M.steel, { parent: leg }); bar([0, -0.3, -0.05], [0, -1.15, 0.28], 0.13, 0.13, M.black, { parent: leg });
    cylinder(0.15, 0.4, 0, -2.2, 0.48, M.black, 'x', { parent: leg, segments: 14 });
    const claw = group(`Gear_${side(s)}F_Foot`, 0, -2.2, 0.48, leg);
    claw.rotation.x = 34 * deg;
    const sole = group('', 0, 2.2, -0.48, claw);
    slab([[1.15, foot + 0.02], [1.2, foot + 0.32], [0.7, -2.15], [0.3, -2.1], [-0.35, foot + 0.42], [-0.62, foot + 0.32], [-0.62, foot], [0.2, foot]], -0.2, 0.2, M.gun, { parent: sole, bevel: 0.05 });
    for (const e of [-0.3, 0.3]) { slab([[0.95, foot], [1.0, foot + 0.22], [0.5, foot + 0.5], [-0.3, foot + 0.4], [-0.45, foot]], e - 0.08, e + 0.08, M.grey, { parent: sole, bevel: 0.03 }); box(0.12, 0.14, 0.3, e * 0.8, foot + 0.44, 0.75, M.pale, { parent: sole }); }
    slab([[1.0, foot + 0.24], [1.24, foot + 0.38], [1.5, foot + 0.16], [1.42, foot], [1.25, foot + 0.06]], -0.13, 0.13, M.frame, { parent: sole, bevel: 0.03 });
  });
  // MARK: Rear legs: thigh, shin and foot fold in three; each part is symmetrical so both sides share it.
  both((s) => {
    const name = `Gear_${side(s)}B`;
    const thigh = group(name, 4.8 * s, -3.0, -7.7);
    thigh.rotation.z = 160 * deg * s;
    cylinder(0.26, 1.7, 0, 0, 0, M.gun, 'z', { parent: thigh, segments: 18 });
    for (const z of [-0.42, 0.42]) { slab([[z - 0.13, 0.16], [z + 0.13, 0.16], [z + 0.1, -1.415], [z - 0.1, -1.415]], -0.2, 0.2, M.dark, { parent: thigh, bevel: 0.05 }); box(0.26, 0.5, 0.08, 0, -0.75, z + Math.sign(z) * 0.13, M.gun, { parent: thigh }); }
    cylinder(0.12, 1.1, 0, -0.7, 0, M.steel, 'y', { parent: thigh, segments: 12 });
    const shin = group(`${name}_Shin`, 0, -1.415, 0, thigh);
    shin.rotation.z = -168 * deg * s;
    cylinder(0.2, 1.25, 0, 0, 0, M.steel, 'z', { parent: shin, segments: 16 });
    slab([[-0.42, 0.05], [0.42, 0.05], [0.2, -1.24], [-0.2, -1.24]], -0.13, 0.13, M.gun, { parent: shin, bevel: 0.05 }); slab([[-0.24, -0.15], [0.24, -0.15], [0.12, -0.8], [-0.12, -0.8]], -0.17, 0.17, M.black, { parent: shin, bevel: 0.03 });
    for (const z of [-0.36, 0.36]) bar([0, -0.1, z], [0, -1.15, z * 0.7], 0.08, 0.08, M.steel, { parent: shin });
    const foot = group(`${name}_Foot`, 0, -1.265, 0, shin);
    foot.rotation.z = 98 * deg * s;
    const sole = GROUND - (-3.0 - 1.415 * Math.cos(32 * deg) - 1.265 * Math.cos(9 * deg)); // below the ankle
    cylinder(0.17, 0.7, 0, 0, 0, M.black, 'z', { parent: foot, segments: 14 });
    slab([[-0.75, sole + 0.02], [-0.8, sole + 0.14], [-0.22, 0.02], [0.22, 0.02], [0.8, sole + 0.14], [0.75, sole + 0.02]], -0.24, 0.24, M.gun, { parent: foot, bevel: 0.04 });
    box(1.05, 0.12, 1.5, 0, sole + 0.06, 0, M.dark, { parent: foot, bevel: 0.03 }); for (const e of [-1, 1]) box(0.95, 0.14, 0.16, 0, sole + 0.07, 0.78 * e, M.steel, { parent: foot }); for (const e of [-0.34, 0.34]) box(0.12, 0.1, 1.2, e, sole + 0.17, 0, M.black, { parent: foot });
  });

  // MARK: Ramp, hinged at its lower forward edge.
  const ramp = group('Ramp', 0, -3.6, -11.3);
  {
    const g = group('', 0, 0, 0, ramp);
    g.rotation.x = Math.atan2(1, 0.97);
    const on = { parent: g }, L = 6.35;
    const w = curve([[0, 2.72], [-1, 2.8], [-L, 1.72]]);
    shell([[2.7, 0], [2.8, -1], [1.72, -L], [-1.72, -L], [-2.8, -1], [-2.7, 0]], 0.2, 0, M.ramp, { ...on, cell: 1.6, round: 0.05 });
    // Outer face (below): the thick lower box, a frame, the black panel, handles.
    shell([[2.62, -0.1], [2.72, -1], [2.5, -2.35], [-2.5, -2.35], [-2.72, -1], [-2.62, -0.1]], 0.05, -0.24, M.ramp, { ...on, cell: 2, round: 0.06 });
    box(5.0, 0.12, 0.14, 0, -0.26, -2.42, M.gun, on); box(2.6, 0.08, 0.08, 0, -0.2, -2.6, M.steel, on); box(0.95, 0.05, 0.6, 0.75, -0.25, -1.25, M.black, on); for (let i = 0; i < 6; i++) box(0.85, 0.03, 0.04, 0.75, -0.28, -1.03 - i * 0.09, M.gun, on); box(0.03, 0.02, 2.1, 0.12, -0.25, -1.2, M.black, on); box(4.9, 0.02, 0.03, 0, -0.25, -1.3, M.black, on);
    shell([[1.95, -2.65], [1.08, -5.15], [-1.08, -5.15], [-1.95, -2.65]], 0.02, -0.05, M.black, { ...on, cell: 2, round: 0 });
    both((s) => { bar([2.22 * s, -0.05, -3.0], [1.6 * s, -0.05, -5.4], 0.08, 0.1, M.steel, on); bar([(w(-2.7) - 0.1) * s, -0.02, -2.7], [(w(-6.2) - 0.1) * s, -0.02, -6.2], 0.2, 0.08, M.gun, on); });
    box(0.06, 0.03, 0.22, 0, -0.07, -4.8, M.screen, on); for (let i = 0; i < 5; i++) box(0.34, 0.06, 0.5, -0.92 + i * 0.46, -0.04, -5.75, i % 2 ? M.gun : M.black, on);
    // Inner face (above when lowered): treads, hazard edges, lamps.
    for (let i = 0; i < 17; i++) { const z = -0.35 - i * 0.35; box((w(z) - 0.42) * 2, 0.05, 0.08, 0, 0.22, z, M.gun, on); }
    both((s) => { for (let i = 0; i < 12; i++) { const z = -0.4 - i * 0.5; box(0.2, 0.03, 0.26, (w(z) - 0.2) * s, 0.21, z, i % 2 ? M.amber : M.black, on); } for (const z of [-1.6, -3.4, -5.2]) box(0.07, 0.06, 0.3, (w(z) - 0.42) * s, 0.23, z, M.lamp, on); });
    box(3.3, 0.12, 0.16, 0, 0.1, -L, M.steel, on);
  }

  const flat = (p, n) => {
    const [x, y, z] = n.map(Math.abs);
    return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 4);
  };
  return bake(THREE, root, {
    moving: ['Ramp', ...['RF', 'LF', 'RF_Foot', 'LF_Foot', 'RB', 'LB', 'RB_Shin', 'LB_Shin', 'RB_Foot', 'LB_Foot'].map((k) => `Gear_${k}`)],
    share: { Gear_LF: 'Gear_RF', Gear_LF_Foot: 'Gear_RF_Foot', Gear_LB: 'Gear_RB', Gear_LB_Shin: 'Gear_RB_Shin', Gear_LB_Foot: 'Gear_RB_Foot' },
    keep: (x, y, z) => Math.abs(x) < 4.5 && z < 4.8 && z > -11.4 && y < 1.45 && y > -3.3, // the hold
    noShadow: ['Glass', 'Lamp', 'Screen', 'NavRed', 'NavGreen', 'RampSkin', 'Word', 'PoliceBlue'],
    maxEdge: 2.2,
    uv: (material, p, n) => {
      if (material.name === 'Word') {
        if (Math.abs(p[0]) > 3) { const u = (-1.35 - p[2]) / 4.85; return [p[0] > 0 ? u : 1 - u, (p[1] + 2.05) / 1.2]; }
        return [(-4.7 - p[2]) / 3.9, 0.5 - p[0] / 1.0];
      }
      if (material.name !== 'Hull' && material.name !== 'PodWhite') return flat(p, n);
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      if (up > 0.55 && material.name === 'PodWhite' && p[1] < 1.3) return [0.002, 0.002]; // jaws, under the shell
      if (up > 0.55) return sheetTop(p[0], p[2]);
      if (up < -0.6 || Math.abs(n[2] / l) > 0.8) return [0.002, 0.002]; // plain paint
      return Math.abs(p[0]) > 9 || material.name === 'PodWhite' ? sheetOuter(p[1], p[2]) : sheetBody(p[1], p[2]);
    },
  });
}
