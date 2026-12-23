// Original Consolidated Outland Nomad, modelled by hand from public reference views (above, below, port, front,
// rear, landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 27 × 19.4 × 8.1 m in flight.
// Named nodes for the app: "RampDoor" (port flank door, hinged at its top), "Ramp" + "Ramp_Low" (boarding ladder,
// folded behind the door), "CargoRamp" (stored flat under the cargo bed), "Gear_R/L" + "Foot_R/L" (arms and hover
// blades, folded against the belly). Built = in flight. Materials named "EngineGlow" light up with engine power.

import { detailKit, bake } from '../asgard/detail.js';
import { panelTexture } from '../asgard/asgard.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// MARK: - Measures. The corners were seen in two to four views each and solved together with the cameras
// (residue 1 to 4 px of 1900): the length comes out at 26.95 m for a width of 19.4 m. Metres, port side.

const P = {
  // Nose
  c1: [0.43, -1.84, 13.72], c2: [0.43, 0.25, 13.26], c3: [0.43, 0.52, 12.85], c4: [0.45, 1.03, 10.48], c5: [0.48, 1.1, 10.13], c6: [0.59, 0.88, 10.9],
  win: [0.97, -0.44, 12.01], c7: [0.46, -1.98, 13.25], chn: [0.42, -2.49, 13.37], ch2: [0.26, -3.2, 12.4], cho: [1.82, -2.29, 12.05],
  // Hood and upper hull
  h1: [1.34, -0.69, 10.6], h2: [3.36, -1.0, 10.47], h3: [2.29, -1.45, 11.67], h4: [1.79, -1.48, 11.93], h5: [2.01, -2.31, 12.49], h6: [2.3, -2.26, 12.12],
  j2: [0.36, 1.94, 2.75], r1: [3.73, 1.76, 0.75], r2: [3.26, 2.12, -3.7], bd1: [4.56, 1.22, 0.71], bd2: [3.94, 1.73, -4.58],
  e1: [7.35, -0.07, 5.2], e2: [7.95, -0.05, 4.4], wi: [8.62, -0.54, 3.9], u1: [6.49, 0.87, 0.7], m3: [6.81, 0.33, -1.15], w3: [7.58, 0.18, -0.7], k1: [5.14, 1.43, -4.65], q1: [4.34, 1.52, -9.46],
  // Front plate, flank
  f0: [3.55, -1.27, 10.25], n2: [3.69, -1.94, 12.63], n3: [3.55, -2.37, 12.17], m1: [7.63, -1.25, 7.29], g1: [7.28, -0.33, 5.45], m2: [6.99, -2.24, 6.64], vB: [7.68, -2.23, 4.36], d1: [6.19, -2.33, 0.71], q2: [4.33, -2.51, -3.59],
  // Winglet
  w1: [7.85, -1.34, 7.06], w2: [9.02, -0.96, 5.22], wt: [9.69, -0.81, 2.88], wa: [8.28, 0.11, -2.08], a1: [8.55, -1.0, 4.0], a2: [7.42, -0.3, -0.75],
  // Fin tip
  fl: [6.53, 3.83, -11.81], fn: [6.52, 3.86, -13.18],
  // Belly
  ni: [4.0, -2.38, 11.55], vi: [7.13, -2.3, 4.3], ai: [4.05, -2.55, -2.1], gf: [3.35, -2.59, 10.74], gv: [5.27, -2.61, 4.31], ga: [3.26, -2.87, -2.25],
  bm0: [0.78, -3.2, 12.1], bm1: [4.31, -2.91, 4.37], bm2: [3.02, -3.12, 1.31], kl1: [0.76, -4.2, 5.51], kl2: [0.62, -4.25, -1.15], cw1: [1.15, -3.8, 6.44], cw2: [1.29, -3.99, 4.63], cw3: [0.75, -3.85, -1.15], rl2: [1.4, -3.33, -2.9],
};
/** Crop pixels of the reference views → metres, [z, x] from above and below, [z, y] from the side. */
const A1 = (x, y) => [13.79 - 0.00622 * x, 0.00622 * y - 1.03], A2 = (x, y) => [3.31 - 0.00903 * x, 0.00903 * y - 1.05];
const B1 = (x, y) => [14.04 - 0.00707 * x, 0.00707 * y - 0.53], B2 = (x, y) => [2.14 - 0.00777 * x, 0.00777 * y - 0.65];
const S1 = (x, y) => [12.85 - 0.007 * x, 4.2 - 0.00698 * y], S2 = (x, y) => [1.13 - 0.00776 * x, 4.17 - 0.00778 * y], S0 = (x, y) => [13.83 - 0.0074 * x, 4.34 - 0.00737 * y];
const T0 = (x, y) => [1.44 - 0.0082 * x, 4.43 - 0.0082 * y]; // turret, on the axis
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** Flank plane aft of the winglet, where the boarding door is. */
const flankX = (y, z) => 6.19 + 0.5203 * (y + 2.33) + 0.4108 * (z - 0.71);

// MARK: - Markings: one drawn sheet, half the ship from above, from below, and its side

const SHEET = 2048, K = 72, FRONT_Z = 13.95, TOP_Y = 4.0;
const ROW = { top: 2, below: 706, side: 1410 };
const along = (z) => ((FRONT_Z - z) * K) / SHEET;
const sheetTop = (x, z) => [along(z), 1 - (ROW.top + Math.min(9.72, Math.abs(x)) * K) / SHEET];
const sheetBelow = (x, z) => [along(z), 1 - (ROW.below + Math.min(9.72, Math.abs(x)) * K) / SHEET];
const sheetSide = (y, z) => [along(z), 1 - (ROW.side + (TOP_Y - y) * K) / SHEET];
const PLAIN = [0.985, 0.03];

const SLATE = '#4d505b', PALE = '#686b75', STEEL = '#94969a', ROOF = '#5b5c5f', DARK = '#2f2f31', COAL = '#202123', BELLY = '#58595d', RED = '#b8402a', WHITE = '#d5d6d4', CYAN = '#38b4e8', YELLOW = '#d3a21c';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(5);
  g.fillStyle = DARK;
  g.fillRect(0, 0, SHEET, SHEET);
  const path = (p, close = true) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); if (close) g.closePath(); };
  const fill = (color, ...p) => { path(p); g.fillStyle = color; g.fill(); };
  const line = (color, w, ...p) => { path(p, false); g.lineWidth = w; g.strokeStyle = color; g.lineJoin = 'round'; g.stroke(); };
  const seam = (...p) => { line('rgba(12,12,14,0.75)', 0.022, ...p); g.save(); g.translate(-0.016, 0.016); line('rgba(225,228,235,0.2)', 0.012, ...p); g.restore(); };
  const loop = (...p) => seam(...p, p[0]);
  const rim = (color, w, ...p) => line(color, w, ...p, p[0]);
  const dot = (c, [a, b], r) => { g.fillStyle = c; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); };
  const slot = (a, b, w = 0.07) => { line('#17181a', w, a, b); line('rgba(200,205,215,0.28)', w * 0.25, a, b); };
  const tri = (c, [a, b], s = 0.09, d = 1) => rim(c, 0.025, [a + s, b - s * 0.8 * d], [a - s, b - s * 0.8 * d], [a, b + s * 0.8 * d]);
  const flag = ([a, b], s = 0.06) => fill(YELLOW, [a - s, b + s], [a - s, b - s], [a + s, b]);
  /** Exhaust port: red six-sided frame round a dark well with a lit bar. a, b: middle of its short ends. */
  const port = (a, b, w = 0.2, lit = CYAN) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-u[1], u[0]];
    const at = (s, t) => [a[0] + u[0] * s * l + n[0] * t * w, a[1] + u[1] * s * l + n[1] * t * w];
    const six = (k) => [[k, 0], [0.24 + k * 0.4, 1 - k * 2.6], [0.76 - k * 0.4, 1 - k * 2.6], [1 - k, 0], [0.76 - k * 0.4, k * 2.6 - 1], [0.24 + k * 0.4, k * 2.6 - 1]].map(([s, t]) => at(s, t));
    fill('#1a1b1d', ...six(0)); rim(RED, 0.035, ...six(0)); rim('#5a5c60', 0.02, ...six(0.1)); fill('#0d0e10', ...six(0.17));
    if (lit) line(lit, 0.045, at(0.3, 0), at(0.7, 0));
    for (const e of [-0.16, 1.08]) line('rgba(215,216,214,0.55)', 0.03, at(e, -0.5), at(e + 0.08, -0.5));
  };
  const wear = (a0, a1, b0, b1, n) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() < 0.5 ? `rgba(12,12,16,${0.03 + rnd() * 0.05})` : `rgba(205,212,228,${0.012 + rnd() * 0.035})`;
      g.fillRect(a1 + rnd() * (a0 - a1), b0 + rnd() * (b1 - b0), 0.2 + rnd() * 1.1, 0.1 + rnd() * 0.4);
    }
    for (let i = 0; i < n * 1.3; i++) { g.fillStyle = 'rgba(225,230,240,0.22)'; g.fillRect(a1 + rnd() * (a0 - a1), b0 + rnd() * (b1 - b0), 0.03 + rnd() * 0.09, 0.014); }
  };
  const view = (y, height, flip, draw) => {
    g.save();
    g.beginPath(); g.rect(0, y, SHEET, height); g.clip();
    g.setTransform(-K, 0, 0, flip ? -K : K, FRONT_Z * K, flip ? y + TOP_Y * K : y);
    draw();
    g.restore();
  };
  const xz = (...n) => n.map((k) => [P[k][2], P[k][0]]), yz = (...n) => n.map((k) => [P[k][2], P[k][1]]);

  // MARK: from above, [z, x]
  view(ROW.top, 702, false, () => {
    fill(SLATE, ...xz('h1', 'h2', 'r1', 'j2')); fill(PALE, ...xz('h1', 'h4', 'h3', 'h2'));
    fill(SLATE, ...xz('h2', 'h3', 'e1', 'e2', 'u1', 'bd1')); fill(PALE, ...xz('h2', 'r1', 'bd1'));
    // Aft deck.
    fill(ROOF, ...xz('j2', 'r1', 'r2'), [-3.6, 2.9], [-3.6, 0], [2.75, 0]); fill(PALE, ...xz('r1', 'r2', 'bd2', 'bd1')); fill(PALE, ...xz('bd1', 'u1', 'k1', 'q1'), [-9.5, 3.6], [-5, 3.6]);
    fill(PALE, ...xz('e2', 'wi', 'w3', 'm3', 'u1')); fill(SLATE, ...xz('u1', 'm3', 'q1', 'k1'));
    fill(SLATE, ...xz('f0', 'n2', 'm1', 'g1')); 
    // Spine and flank under the line of the upper panel.
    fill(DARK, [14, 0], [14, 0.6], [10.5, 0.6], [2.75, 0.45], [2.75, 0]); fill('#3b3b3d', [10.2, 0], [10.2, 0.42], [2.75, 0.3], [2.75, 0]);
    seam(A1(405, 245), A1(470, 232), A1(740, 195)); seam(A1(740, 170), A1(740, 195)); seam(A1(805, 170), A1(805, 215)); seam(A1(1485, 170), A1(1485, 200)); line('#1c1c1e', 0.3, A1(555, 170), A1(590, 170));
    for (const x of [745, 755, 765, 775]) slot(A1(x, 172), A1(x, 180), 0.03);
    fill('#1b1b1d', A1(1018, 152), A1(1018, 172), A1(1108, 170), A1(1108, 155));
    // Upper panel.
    line('#26272b', 0.13, ...xz('h1', 'j2')); seam(A1(530, 400), A1(1445, 432), A1(1760, 445), A2(130, 300), A2(620, 270)); seam(A1(832, 372), A1(835, 410)); seam(A1(1138, 418), A1(1140, 735)); seam(A1(1447, 280), A1(1447, 430)); seam(A1(1758, 440), A1(1762, 765));
    seam(A1(550, 710), A1(1200, 733), A1(1900, 772));
    loop(A1(548, 418), A1(1042, 435), A1(1000, 498), A1(552, 480)); fill(YELLOW, A1(584, 434), A1(598, 434), A1(598, 460), A1(584, 460)); fill('#222326', A1(552, 434), A1(566, 434), A1(566, 463), A1(552, 463));
    for (const [x, y] of [[1105, 428], [1177, 431], [1722, 456], [1797, 460], [1108, 715], [1183, 720], [1726, 747], [1800, 752]]) slot(A1(x - 22, y), A1(x + 22, y), 0.05);
    for (const [x, y] of [[1060, 425], [1230, 433], [1682, 455], [1845, 462], [1062, 713], [1230, 720], [1682, 745], [1845, 752]]) dot(WHITE, A1(x, y), 0.025);
    g.lineWidth = 0.035; g.strokeStyle = RED; g.beginPath(); g.arc(...A1(1182, 518), 0.21, 0, 7); g.stroke(); dot('#1b1c1e', A1(1182, 516), 0.15); dot('#77797c', A1(1185, 516), 0.05);
    line(YELLOW, 0.05, A1(700, 372), A1(740, 371));
    // Pale chevron aft of the upper panel.
    fill('#6f7177', A1(1780, 290), A2(0, 200), A2(70, 180), A2(280, 540), A2(330, 545), A2(800, 490), A2(740, 440), A2(100, 175)); line('#26272b', 0.06, A2(90, 165), A2(715, 425)); line('#3a3b3f', 0.03, A2(60, 160), A2(790, 480)); seam(A2(75, 170), A2(330, 545)); tri(WHITE, A2(188, 290), 0.07); rim(COAL, 0.02, A2(668, 420), A2(688, 420), A2(688, 442), A2(668, 442)); slot(A2(335, 522), A2(405, 517), 0.05); slot(A2(230, 171), A2(395, 171), 0.05);
    // Deck round the turret.
    fill(DARK, A2(430, 150), A2(620, 285), A2(765, 450), A2(800, 490), A2(850, 425), A2(765, 345), A2(765, 100), A2(440, 100)); fill('#77787a', A2(600, 290), A2(715, 175), A2(715, 80), A2(765, 80), A2(765, 330), A2(745, 330), A2(640, 235)); rim(STEEL, 0.02, A2(720, 80), A2(755, 80), A2(755, 160), A2(720, 160));
    for (const x of [692, 702, 710, 718]) slot(A2(x, 308), A2(x, 365), 0.035); fill('#3a3b3d', A2(590, 175), A2(660, 165), A2(660, 215), A2(620, 220)); fill('#3a3b3d', A2(595, 225), A2(640, 225), A2(605, 280), A2(575, 270));
    // Band and outer wing.
    for (const [a, b] of [[A1(1120, 735), A1(1132, 795)], [A1(1505, 760), A1(1515, 825)], [A1(1890, 780), A1(1900, 885)], [A2(148, 540), A2(168, 620)], [A2(425, 530), A2(422, 575)], [A2(598, 520), A2(600, 585)]]) seam(a, b); line('#7d808a', 0.03, ...xz('h2', 'bd1', 'bd2')); line('#2b2c30', 0.03, ...xz('h2', 'r1', 'r2'));
    seam(A1(1085, 797), A1(858, 928)); tri(WHITE, A1(1033, 803), 0.06, 1);
    for (const [a, b, c] of [[[1135, 930], [1165, 940], [1272, 878]], [[1443, 980], [1470, 988], [1580, 925]], [[1750, 1028], [1780, 1037], [1890, 972]]]) { line('#1b1c1f', 0.075, A1(...a), A1(...b), A1(...c)); line('rgba(160,165,175,0.5)', 0.02, A1(...a), A1(...b), A1(...c)); }
    for (const [x, y] of [[1181, 887], [1491, 942], [1806, 986]]) flag(A1(x, y)); slot(A1(1690, 904), A1(1870, 928), 0.07); slot(A2(5, 622), A2(128, 640), 0.07);
    fill('#2a2b2f', A1(715, 820), A1(740, 803), A1(765, 823), A1(745, 838)); fill('#2a2b2f', A1(762, 850), A1(785, 838), A1(852, 890), A1(828, 905));
    for (let i = 0; i < 6; i++) slot(A1(1430 + i * 13, 1365 - i * 6), A1(1482 + i * 10, 1408 - i * 6), 0.045);
    seam(A1(1410, 1335), A1(1900, 1060)); seam(A2(0, 830), A2(270, 700), A2(330, 650)); fill('#5e616b', A1(1440, 1345), A1(1900, 1075), A2(0, 832), A2(272, 785), A2(285, 838), A2(0, 935), A1(1900, 1225), A1(1495, 1435)); line('#26272b', 0.04, A1(1495, 1435), A1(1900, 1232), A2(0, 925), A2(285, 838));
    seam(A1(1690, 1355), A1(1785, 1500)); seam(A2(190, 725), A2(238, 800)); seam(A2(335, 650), A2(325, 835));
    line('#17181b', 0.05, A1(355, 530), A1(560, 715), A1(1480, 1425), A1(1590, 1560)); line('#8f929a', 0.05, A1(372, 520), A1(575, 705), A1(1500, 1415));
    port(A1(1572, 1477), A1(1688, 1435), 0.17); port(A2(945, 692), A2(1035, 688), 0.13); 
    // Aft deck: vents and grille, long slot, seams, dark side.
    rim('#25262a', 0.025, A2(350, 662), A2(490, 640), A2(492, 668), A2(352, 690)); for (const x of [368, 392]) { dot('#1d1e21', A2(x, 671), 0.1); dot('#8b8d92', A2(x, 671), 0.035); } fill('#222327', A2(408, 658), A2(486, 648), A2(486, 666), A2(408, 676)); tri(WHITE, A2(375, 700), 0.06);
    line('#2a2b2f', 0.09, A2(355, 762), A2(860, 640)); line('#9a9da5', 0.03, A2(330, 772), A2(560, 725), A2(885, 645), A2(1100, 620)); line('#9a9da5', 0.03, A2(330, 832), A2(890, 692), A2(1250, 655)); seam(A2(505, 630), A2(520, 712)); seam(A2(980, 575), A2(990, 625)); seam(A2(762, 685), A2(782, 785)); line('#1c1d20', 0.06, A2(470, 838), A2(715, 768)); rim('#25262a', 0.02, A2(480, 858), A2(725, 772), A2(760, 790), A2(500, 862));
    // Pylons: louvres; fins.
    fill(DARK, A2(800, 495), A2(1030, 480), A2(1340, 540), A2(1420, 605), A2(1130, 560), A2(885, 560)); for (let i = 0; i < 9; i++) line('#131416', 0.045, A2(835 + i * 3, 496 + i * 4), A2(1045 + i * 8, 485 + i * 5)); fill('#8a8c90', A2(1108, 518), A2(1285, 518), A2(1285, 528), A2(1115, 530));
    // Front plate: black gaps, exhaust, pale lower edge.
    line('#8b8d92', 0.14, A1(250, 745), A1(1070, 1360)); line('#26272b', 0.03, A1(275, 740), A1(1085, 1340)); for (const [a, b] of [[[335, 762], [460, 855]], [[522, 903], [637, 993]], [[670, 1018], [850, 1153]], [[912, 1200], [1100, 1345]]]) slot(A1(...a), A1(...b), 0.06);
    port(A1(600, 802), A1(690, 890), 0.17); seam(A1(745, 875), A1(635, 1035)); seam(A1(1200, 1240), A1(1105, 1365)); rim('#1f2023', 0.03, A1(1240, 1290), A1(1245, 1335), A1(1300, 1332)); line('rgba(215,216,214,0.6)', 0.03, A1(530, 745), A1(600, 797));
    // Winglet.
    fill(COAL, ...xz('w1', 'w2', 'wt', 'wa', 'w3', 'wi')); seam(A1(1150, 1412), A1(1395, 1595)); line('#0f1011', 0.03, A1(1590, 1565), A2(430, 958)); rim('#6b6d70', 0.02, A1(1355, 1440), A1(1390, 1440), A1(1430, 1475), A1(1395, 1475));
    fill('#121315', A2(70, 1068), A2(225, 1030), A2(245, 1032), A2(215, 1048), A2(95, 1080)); for (let i = 0; i < 9; i++) line(WHITE, 0.05, A2(88 + i * 15, 1077 - i * 4), A2(100 + i * 15, 1056 - i * 4)); rim(WHITE, 0.018, A2(78, 1072), A2(220, 1035), A2(212, 1050), A2(92, 1080)); fill('#0f1011', A2(80, 1145), A2(445, 1045), A2(445, 1055), A2(95, 1155)); dot('#0f1011', A2(392, 998), 0.09); for (let i = 0; i < 6; i++) line(RED, 0.025, A1(1685 + i * 13, 1578 + i * -1), A1(1690 + i * 13, 1595)); for (let i = 0; i < 4; i++) line(RED, 0.03, A1(1668 + i * 9, 1628 + i * 8), A1(1662 + i * 9, 1634 + i * 8)); flag(A1(1662, 1560), 0.04);
    wear(12.5, -9.5, 0.6, 8, 200);
  });

  // MARK: from below, [z, x]
  view(ROW.below, 702, false, () => {
    fill(BELLY, [13, 0], [12, 1.8], [7, 6], [4.4, 7.7], [-3.6, 4.4], [-12, 3], [-12, 0]);
    // Keel.
    fill('#626366', B1(270, 0), B1(490, 128), B1(1195, 195), B2(170, 172), B2(430, 170), B2(540, 95), B2(540, 0)); for (const y of [38, 125]) { line('#1c1c1e', 0.05, B1(490, y), B1(1160, y + 9)); line('#1c1c1e', 0.05, B1(1187, y + 1), B1(1865, y + 20)); } for (const y of [75, 100]) seam(B1(500, y - 8), B1(1900, y + 10)); seam(B1(1175, 0), B1(1190, 195)); fill('#1b1b1d', B1(898, 75), B1(975, 75), B1(975, 92), B1(910, 92)); dot(WHITE, B1(945, 83), 0.05);
    fill('#1a1a1c', B1(525, 142), B1(985, 180), B1(1005, 208), B1(530, 172)); for (const [a, b] of [[555, 695], [700, 742], [750, 850], [858, 900]]) rim('#77787b', 0.02, B1(a, 155 + (a - 555) * 0.075), B1(b, 155 + (b - 555) * 0.075), B1(b, 172 + (b - 555) * 0.075), B1(a, 172 + (a - 555) * 0.075)); fill('#1a1a1c', B1(1058, 215), B1(1205, 225), B1(1205, 250), B1(1085, 247));
    line('#c3c4c6', 0.04, B1(985, 190), B1(1070, 250), B1(1325, 270), B1(1900, 212), B2(410, 175)); fill('#3a3b3d', B1(1330, 275), B1(1900, 215), B2(420, 172), B2(615, 262), B2(150, 262), B1(1900, 275)); seam(B1(300, 180), B1(880, 270), B1(1350, 360), B1(1900, 312), B2(300, 275)); seam(B1(270, 185), B1(905, 482), B1(1355, 700), B1(1795, 520), B2(100, 475), B2(250, 425)); seam(B1(710, 250), B1(900, 348), B1(838, 450)); for (const x of [932, 968]) { g.lineWidth = 0.02; g.strokeStyle = '#232426'; g.beginPath(); g.arc(...B1(x, 322), 0.11, 0, 7); g.stroke(); }
    fill('#2f3032', B1(918, 362), B1(1330, 400), B1(1330, 418), B1(935, 382)); fill('#2f3032', B1(1350, 400), B1(1770, 392), B1(1755, 410), B1(1350, 418)); for (let i = 0; i < 4; i++) { slot(B1(850 + i * 8, 405 - i * 13), B1(858 + i * 8, 402 - i * 13), 0.05); line('#2b2c2e', 0.03, B1(552 + i * 9, 500), B1(566 + i * 9, 405)); }
    g.lineWidth = 0.03; g.strokeStyle = RED; g.beginPath(); g.arc(...B1(491, 349), 0.12, 0, 7); g.stroke(); fill('#1a1a1c', B1(650, 555), B1(1005, 675), B1(1005, 692), B1(700, 585));
    for (const [x, y] of [[150, 352], [1395, 265]]) { rim('#1b1b1d', 0.03, B2(x - 25, y - 20), B2(x + 25, y - 20), B2(x + 25, y + 20), B2(x - 25, y + 20)); for (let i = 0; i < 6; i++) slot(B2(x - 18 + i * 7, y - 15), B2(x - 18 + i * 7, y + 15), 0.03); } fill('#1f2022', B2(152, 385), B2(275, 340), B2(295, 362), B2(172, 420));
    // White V, its slots; side skin.
    fill('#a9abad', B1(225, 592), B1(1355, 1188), B2(705, 655), B2(520, 535), B2(-10, 830), B1(1355, 1110), B1(360, 590)); line('#2a2b2d', 0.035, B1(300, 598), B1(1080, 1040), B1(1355, 1155), B2(690, 645)); for (const [a, b] of [[[1130, 1030], [1330, 1135]], [[1358, 1130], [1712, 990]], [[1730, 985], [1900, 915]]]) line('#5a5c5e', 0.09, B1(...a), B1(...b)); for (const [a, b] of [[[40, 890], [325, 772]], [[340, 768], [655, 645]]]) line('#5a5c5e', 0.09, B2(...a), B2(...b));
    fill('#b4b6b8', B2(560, 520), B2(705, 655), B2(1735, 585), B2(1735, 565)); seam(B2(818, 532), B2(818, 550)); seam(B2(1100, 560), B2(1098, 638)); seam(B2(575, 540), B2(1680, 577));
    fill(SLATE, B1(1355, 1192), B2(165, 890), B2(345, 1040), B1(1420, 1310)); fill('#5e616b', B2(180, 890), B2(405, 945), B2(345, 1040));
    fill('#40434c', ...xz('n2', 'm1', 'm2', 'n3')); port(B1(462, 770), B1(550, 830), 0.12); port(B1(1435, 1262), B1(1535, 1235), 0.14, null); port(B2(932, 762), B2(1020, 732), 0.1, null);
    // Winglet underside.
    fill('#55575b', B1(980, 1182), B1(1235, 1360), B1(1565, 1445), B2(520, 1132), B2(345, 1040), B1(1430, 1310)); line('#26272a', 0.1, B1(985, 1186), B1(1240, 1358), B1(1565, 1440), B2(515, 1132)); for (let i = 0; i < 11; i++) line(WHITE, 0.05, B1(1615 + i * 16, 1307 - i * 5), B1(1630 + i * 16, 1282 - i * 4)); fill('#1a1b1d', B1(1615, 1395), B2(355, 1140), B2(350, 1130), B1(1625, 1385)); dot('#1a1b1d', B2(298, 1090), 0.09);
    // Gear arm: white outline in three panels, red edge.
    fill('#515256', B1(905, 480), B1(945, 412), B1(1740, 435), B1(1795, 520), B1(1560, 790), B1(1355, 832), B1(1160, 775));
    for (const p of [[[920, 470], [950, 418], [1245, 440], [1243, 628]], [[1262, 640], [1265, 445], [1345, 452], [1438, 450], [1440, 648]], [[1458, 638], [1458, 450], [1735, 442], [1780, 510]], [[955, 530], [1160, 770], [1240, 795], [1244, 665]], [[1262, 678], [1262, 805], [1355, 835], [1440, 810], [1440, 685]], [[1750, 562], [1555, 785], [1462, 803], [1458, 675]]]) line(WHITE, 0.035, ...p.map((q) => B1(...q)));
    for (const [a, b, c, d] of [[[1155, 750], [1238, 780], [1238, 793], [1165, 768]], [[1266, 790], [1352, 818], [1352, 832], [1266, 804]], [[1354, 818], [1438, 797], [1438, 810], [1354, 832]], [[1465, 783], [1558, 758], [1550, 780], [1465, 800]]]) fill(RED, B1(...a), B1(...b), B1(...c), B1(...d)); for (const [x, y, z] of [[1190, 455, 590], [1505, 462, 612], [1692, 458, 535], [1005, 440, 500]]) slot(B1(x, y), B1(x, z), 0.05); flag(B1(1272, 780), 0.05); flag(B1(1428, 789), 0.05); tri(WHITE, B1(1478, 467), 0.07, -1);
    // Rear: chevrons, hatch, tail plate with its rails.
    fill('#646568', B2(430, 172), B2(540, 95), B2(625, 172)); fill('#646568', B2(430, 172), B2(630, 172), B2(660, 258), B2(615, 262)); fill('#5c5d60', B2(640, 0), B2(640, 80), B2(1030, 170), B2(1035, 25), B2(1035, 0)); rim('#17181a', 0.04, B2(765, 92), B2(795, 58), B2(806, 95), B2(795, 130)); fill('#7a4a3e', B2(1003, 35), B2(1025, 35), B2(1025, 165), B2(1003, 165)); for (const y of [68, 126]) line('#1f2022', 0.05, B2(830, y), B2(990, y)); for (const y of [45, 153]) flag(B2(990, y), 0.05);
    seam(B2(660, 262), B2(1435, 312), B2(1780, 350)); line('#a4a5a7', 0.03, B2(670, 268), B2(1560, 332)); fill('#1d1e20', B2(872, 455), B2(1410, 412), B2(1410, 430), B2(872, 472)); rim('#c2c3c5', 0.025, B2(680, 305), B2(795, 318), B2(755, 402), B2(698, 412)); fill('#7a4a3e', B2(752, 318), B2(785, 320), B2(752, 400), B2(730, 402)); tri(WHITE, B2(690, 323), 0.06); rim(RED, 0.03, B2(408, 385), B2(440, 352), B2(440, 368), B2(418, 392)); fill('#303133', B2(380, 370), B2(455, 338), B2(550, 510)); for (const x of [1452, 1490]) { g.lineWidth = 0.02; g.strokeStyle = '#232426'; g.beginPath(); g.arc(...B2(x, 367), 0.12, 0, 7); g.stroke(); } seam(B2(890, 270), B2(865, 478)); seam(B2(1435, 312), B2(1420, 440)); seam(B2(690, 260), B2(698, 505));
    fill('#8b8c8f', B2(1040, 0), B2(1040, 175), B2(1650, 252), B2(1655, 0)); line('#1b1c1e', 0.07, B2(1045, 0), B2(1045, 176), B2(1650, 254)); for (const y of [88, 118]) line('#1d1e20', 0.045, B2(1080, y), B2(1580, y)); for (let i = 0; i < 30; i++) line('#232426', 0.025, B2(1665, i * 10.5), B2(1718, i * 10.5)); fill('#141517', B2(1525, 155), B2(1645, 155), B2(1645, 215), B2(1540, 200)); dot(WHITE, B2(1645, 238), 0.05);
    // Chin and the ribs under the intakes.
    fill(DARK, [14, 0], [14, 0.8], B1(180, 185), B1(340, 325), B1(275, 190), B1(230, 118)); fill('#262729', B1(300, 190), B1(550, 350), B1(530, 430), B1(375, 365));
    for (let i = 0; i < 9; i++) line('#232426', 0.04, B1(385 - i * 13, 378 + i * 25), B1(528 - i * 2, 432 + i * 14));
    wear(12, -11.5, 0, 7, 170);
  });

  // MARK: from the side, [z, y]
  view(ROW.side, 601, true, () => {
    // Spine flank.
    fill('#38383a', [13, 0.6], [10.5, 1.3], [2.5, 2.2], [2.5, 1.6], [11, -1], [12, -1.5], [12.3, -0.4]);
    seam(S0(490, 440), S0(485, 520), S0(480, 600)); line('#232325', 0.05, S0(480, 440), S0(255, 740)); line(RED, 0.03, S0(348, 583), S0(312, 630)); line(RED, 0.03, S0(288, 665), S0(256, 710)); line('#0f1011', 0.07, S0(385, 645), S0(385, 595), S0(435, 612));
    for (let i = 0; i < 12; i++) rim('#1c1c1e', 0.022, S0(552 + i * 26, 575 - i * 3.1), S0(562 + i * 26, 566 - i * 3.1), S0(574 + i * 26, 571 - i * 3.1)); line('#1c1c1e', 0.03, S0(440, 635), S0(550, 570), S0(860, 535)); loop(S0(618, 497), S0(683, 490), S0(683, 510), S0(618, 517)); fill('#202022', S0(736, 476), S0(760, 473), S0(760, 494), S0(736, 497)); for (const x of [1040, 1052, 1064]) fill('#77787b', S0(x, 382), S0(x + 8, 381), S0(x + 8, 403), S0(x, 404)); fill(YELLOW, S0(958, 480), S0(968, 479), S0(968, 489), S0(958, 490)); loop(S0(956, 478), S0(980, 476), S0(980, 498), S0(956, 500)); fill(WHITE, S0(540, 493), S0(556, 492), S0(556, 499), S0(540, 500)); fill('#1c1c1e', S0(492, 502), S0(534, 498), S0(534, 511), S0(492, 515)); for (const [x, y] of [[617, 457], [1272, 378]]) for (const e of [1, -1]) fill(WHITE, S0(x - 4, y + e * -2), S0(x + 4, y + e * -2), S0(x, y + e * -8)); seam(S0(495, 470), S0(1200, 398), S0(1500, 345));
    tri(WHITE, S0(222, 727), 0.06, -1); fill(YELLOW, S0(212, 758), S0(220, 757), S0(216, 766)); g.lineWidth = 0.02;
    // Front lower band: exhaust, four missile tubes.
    fill(SLATE, ...yz('n2', 'm1', 'm2', 'n3')); line('#7d8087', 0.1, S1(105, 880), S1(410, 828), S1(765, 770)); port(S1(328, 878), S1(415, 870), 0.13); seam(S1(410, 840), S1(475, 915)); tri(WHITE, S1(697, 827), 0.05, -1);
    // Round tubes along z, cut by the slanted skin.
    for (const [x, y] of [[610, 850], [675, 840], [662, 890], [727, 880]]) {
      const [cz, cy] = S1(x, y), at = (r, a) => [cz - 1.355 * (Math.cos(a) + 0.64 * Math.sin(a)) * r, cy - Math.sin(a) * r], ring = (r) => Array.from({ length: 28 }, (_, k) => at(r, (k * Math.PI) / 14));
      fill('#0b0c0d', ...ring(0.155)); rim(RED, 0.045, ...ring(0.18)); fill('#6d6f73', ...ring(0.085)); fill(WHITE, [cz + 0.05, cy + 0.035], [cz - 0.3, cy + 0.035], [cz - 0.3, cy - 0.04], [cz + 0.05, cy - 0.04]);
    }
    // Under the winglet: dark recess, pale block, flank with its exhaust; dark facet.
    fill('#2b2c2f', S1(770, 780), S1(1015, 768), S1(980, 918), S1(870, 918)); for (let i = 0; i < 4; i++) line('#141517', 0.04, S1(825, 792 + i * 9), S1(990, 780 + i * 9)); fill('#1f2022', S1(868, 830), S1(970, 822), S1(932, 905)); fill('#6e7076', S1(1015, 768), S1(1255, 742), S1(1198, 918), S1(980, 918)); for (const y of [782, 846]) fill('#b9bbbd', S1(1062, y), S1(1184, y), S1(1165, y + 47), S1(1040, y + 47));
    fill(SLATE, S1(1255, 742), S1(1900, 660), S2(0, 850), S1(1900, 935), S1(1198, 918)); port(S1(1264, 790), S1(1376, 783), 0.16); loop(S1(1238, 835), S1(1655, 775), S1(1700, 695), S1(1240, 760)); seam(S1(1200, 885), S1(1900, 905)); fill(YELLOW, S1(1603, 746), S1(1612, 746), S1(1612, 755), S1(1603, 755));
    fill(COAL, S2(0, 700), S2(225, 570), S2(45, 838)); fill(SLATE, S2(230, 570), S2(290, 495), S2(1362, 337), S2(1275, 420), S2(625, 850), S2(45, 838));
    line('#c2c4c7', 0.34, S2(290, 512), S2(620, 465), S2(1362, 352)); line('#17181a', 0.055, S2(620, 472), S2(1362, 353)); seam(S2(620, 440), S2(625, 500)); port(S2(835, 535), S2(930, 510), 0.13); port(S2(820, 360), S2(915, 358), 0.1, null);
    for (let i = 0; i < 15; i++) line('#121315', 0.05, S2(598 - i * 9.3, 542 + i * 18), S2(592 - i * 9.3, 553 + i * 18)); tri(WHITE, S2(586, 630), 0.09, -1); seam(S2(610, 545), S2(455, 835)); seam(S2(580, 610), S2(1080, 530), S2(1140, 430)); seam(S2(625, 580), S2(690, 505)); for (let i = 0; i < 5; i++) line('#26272b', 0.025, S2(515 - i * 3, 757 + i * 9), S2(582 - i * 3, 757 + i * 9)); seam(S2(50, 825), S2(640, 838)); tri(WHITE, S2(1198, 434), 0.07, -1); tri(WHITE, S2(1214, 431), 0.07, -1);
    fill('#d9c39a', S2(300, 618), S2(322, 612), S2(326, 645), S2(292, 690)); seam(S2(270, 575), S2(215, 830)); line('#1b1c1f', 0.09, S2(285, 590), S2(240, 800)); loop(S2(365, 568), S2(397, 562), S2(393, 580), S2(360, 585));
    wear(12.5, -9.5, -2.5, 1.5, 120);
  });
  g.fillStyle = DARK; g.fillRect(1985, 1950, 63, 98);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// MARK: - The ship

export function buildNomad(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.52, ...extra });
  const M = {
    hull: mat('Hull', 0xb4b4b4, { map: hullSheet(THREE), metalness: 0.25, roughness: 0.5 }),
    slate: mat('Slate', 0x34363d, { map: panels }),
    paint: mat('Paint', 0x3f4043, { map: panels }),
    dark: mat('Dark', 0x1b1b1d, { map: panels, metalness: 0.4 }),
    black: mat('Black', 0x0b0b0c, { roughness: 0.7 }),
    lip: mat('Lip', 0x4c4e55, { map: panels, metalness: 0.2 }),
    bulk: mat('Bulk', 0x6d6e70, { map: panels, metalness: 0.2, roughness: 0.55 }),
    white: mat('White', 0xa4a6a8, { metalness: 0.15, roughness: 0.5 }),
    yellow: mat('Yellow', 0xb8860f, { roughness: 0.5 }),
    metal: mat('Metal', 0x46474a, { map: panels, metalness: 0.7, roughness: 0.42 }),
    steel: mat('Steel', 0x7c7e82, { metalness: 0.85, roughness: 0.34 }),
    pale: mat('Pale', 0x67696d, { metalness: 0.3, roughness: 0.5 }),
    red: mat('Trim', 0x8f2413, { roughness: 0.5 }),
    orange: mat('Orange', 0xa8390d, { roughness: 0.55 }),
    seat: mat('Seat', 0x4a2a16, { metalness: 0.05, roughness: 0.85 }),
    glass: mat('Glass', 0x2b3338, { metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.24, side: THREE.DoubleSide }),
    screen: mat('Screen', 0x174a5c, { emissive: 0x1680aa, emissiveIntensity: 0.55 }),
    warm: mat('Warm', 0xffe0b0, { emissive: 0xffb860, emissiveIntensity: 1.1 }),
    ember: mat('Accent', 0xff3a20, { emissive: 0xff2408, emissiveIntensity: 1.4 }),
    lamp: mat('NavWhite', 0xe6f3ff, { emissive: 0xbfe2ff, emissiveIntensity: 1.6 }),
    hover: mat('Hover', 0x3cc4ff, { emissive: 0x12a4ff, emissiveIntensity: 1.7 }),
    glow: mat('EngineGlow', 0x9fe6ff, { emissive: 0x28b4ff, emissiveIntensity: 1.7 }),
  };
  const root = new THREE.Group();
  root.name = 'Nomad';
  const { skin, box, slab, prism, lathe, cylinder, bar, group, soup } = detailKit(THREE, root);
  const both = (build, parent = root) => {
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      g.scale.x = s;
      parent.add(g);
      build(g, s);
    }
  };
  const V = (p) => (typeof p === 'string' ? P[p] : p);
  /** Flat facets given by their corners, turned away from `from`; `inside` adds the other face. */
  const facets = (list, material, { parent, from = [1.5, -0.6, 3], inside = false, crease = 4, away = true } = {}) => {
    const tris = [];
    for (const f of list) {
      const p = f.map(V);
      for (let i = 1; i + 1 < p.length; i++) {
        const [a, b, c] = [p[0], p[i], p[i + 1]];
        const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
        const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const m = a.map((v, k) => (v + b[k] + c[k]) / 3 - from[k]);
        const out = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0 === away;
        tris.push(out ? [a, b, c] : [a, c, b]);
        if (inside) tris.push((out ? [a, c, b] : [a, b, c]));
      }
    }
    return soup(tris, material, undefined, parent, crease);
  };
  const mirror = (p) => [-p[0], p[1], p[2]];
  const centre = (k, dy = 0) => [0, V(k)[1] + dy, V(k)[2]];
  /** Raised trim along corners. */
  const trim = (points, w, h, material, parent, extra = {}) => { for (let i = 0; i + 1 < points.length; i++) bar(V(points[i]), V(points[i + 1]), w, h, material, { parent, bevel: 0.015, ...extra }); };
  /** Plate with parallel faces: polygon in space, thickened by the vector d. */
  const plate = (points, d, material, options = {}) => skin([points.map(V), points.map((p) => V(p).map((v, k) => v + d[k]))], material, { crease: 20, ...options });

  // MARK: Upper hull, one side drawn, both built
  const DECK_Z = -3.57;
  both((g) => {
    const o = { parent: g };
    facets([['h1', 'h2', 'r1'], ['h1', 'r1', 'j2'], ['h2', 'r1', 'bd1'], ['r1', 'r2', 'bd2', 'bd1'], ['h1', 'h4', 'h3', 'h2'],
      ['h2', 'h3', 'e1'], ['h2', 'e1', 'bd1'], ['e1', 'e2', 'u1'], ['e1', 'u1', 'bd1'], ['e2', 'wi', 'w3', 'u1'], ['u1', 'w3', 'm3'],
      ['bd1', 'u1', 'k1', 'bd2'], ['u1', 'm3', 'k1'], ['m3', 'q1', 'k1'], ['bd2', 'k1', 'q1', [4.1, 1.45, -9.3], [3.96, 1.74, -6.85]],
      [[0, 1.94, 2.75], 'j2', 'r1', [0, 2.2, DECK_Z]], ['r1', 'r2', [2.1, 2.16, DECK_Z], [0, 2.2, DECK_Z]], ['r2', [2.9, 2.1, -4.25], [2.1, 2.16, DECK_Z]],
      ['f0', 'n2', 'm1', 'g1'], ['n2', 'n3', 'm2', 'm1']], M.hull, o);
    // Hood lips and the raised rim along the leading edge.
    facets([['h4', 'h3', 'h6', 'h5'], ['h4', 'h5', 'cho', [1.7, -1.5, 11.75]]], M.lip, o);
    facets([['h5', 'h6', [2.28, -2.36, 12.05], [1.9, -2.36, 12.05]]], M.dark, { ...o, from: [2.1, -1.5, 11.5] });
    trim(['h6', 'h3', 'e1', 'e2', 'wi'], 0.17, 0.13, M.pale, g); trim([[2.32, -1.6, 11.6], [7.35, -0.24, 5.12]], 0.14, 0.2, M.dark, g);
    trim(['h1', 'h4'], 0.1, 0.05, M.dark, g);
    // Front plate: end wall, thin pale lines at its knife edge, gap closed below the rim.
    facets([['f0', 'n2', 'n3', [3.42, -2.42, 10.2]]], M.dark, { ...o, from: [5, -1.8, 10] });
    facets([['f0', 'g1', 'e1', 'h3']], M.dark, { ...o, from: [4, -6, 5] });
    trim([lerp(P.n2, P.m1, 0.004), lerp(P.n2, P.m1, 0.997)], 0.05, 0.05, M.pale, g);
    const down = (p, d) => [p[0] - d * 0.55, p[1] - d, p[2] - d * 0.3];
    trim([down(P.n2, 0.09), down(P.m1, 0.1)], 0.035, 0.09, M.black, g);
    // Recess ahead of the winglet: framed windows.
    facets([['m1', 'g1', 'w1'], ['g1', 'e1', 'w1'], ['e1', 'e2', 'wi', 'w1']], M.dark, { ...o, from: [6, -1.5, 3] });
    const wq = [P.e1, P.e2, P.wi, P.w1], at = (s, t) => lerp(lerp(wq[0], wq[2], s), lerp(wq[3], wq[3], s), t).map((v, k) => v + [0.03, 0.05, 0.05][k]);
    for (const [a, b] of [[0.12, 0.5], [0.58, 0.94]]) { const q = [at(a, 0.18), at(b, 0.18), at(b, 0.58), at(a, 0.58)]; trim([...q, q[0]], 0.05, 0.04, M.paint, g); }
    trim([P.g1, P.w1], 0.09, 0.06, M.paint, g); trim([P.wi, P.w1], 0.07, 0.05, M.paint, g);
    // Black joint between spine and upper panel.
    trim(['h1', lerp(P.h1, P.j2, 0.98)], 0.12, 0.045, M.dark, g);

    // MARK: Winglet
    const lo = { w1: [7.85, -1.5, 7.0], w2: [8.92, -1.2, 5.15], wt: [9.52, -1.05, 2.85], wa: [8.22, -0.1, -1.95] };
    facets([['w1', 'w2', 'wi'], ['w2', 'wt', 'wi'], ['wi', 'wt', 'wa', 'w3']], M.hull, { ...o, from: [8, -8, 3] });
    facets([[lo.w1, lo.w2, 'a1'], [lo.w2, lo.wt, 'a1'], ['a1', lo.wt, lo.wa, 'a2']], M.hull, { ...o, from: [8, 8, 3] });
    facets([['w1', 'w2', lo.w2, lo.w1], ['w2', 'wt', lo.wt, lo.w2], ['wt', 'wa', lo.wa, lo.wt], ['wa', 'w3', 'a2', lo.wa]], M.dark, { ...o, from: [8.2, -0.6, 2.8] });
    trim(['w1', 'w2', 'wt', 'wa'], 0.06, 0.05, M.slate, g);
    bar(lerp(P.w2, P.wt, 0.62).map((v, k) => v + [0.03, -0.1, 0][k]), lerp(P.w2, P.wt, 0.98).map((v, k) => v + [0.03, -0.1, 0][k]), 0.05, 0.06, M.ember, o);
    box(0.05, 0.07, 0.3, 9.66, -0.9, 2.66, M.ember, o);
    // Round hatches on the upper panel, small rails.
    const hy = (x, z, [a, b, c] = [P.h1, P.r1, P.j2]) => { const D = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / D, w = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / D; return a[1] + u * (b[1] - a[1]) + w * (c[1] - a[1]); };
    lathe([[0, 0.02], [0.06, 0.03], [0.1, 0.02], [0.16, 0.045], [0.17, 0]], 2.18, hy(2.18, 6.43), 6.43, M.metal, 'y', { ...o, segments: 14 }).rotation.x = 0.24;

    // Lamps on the wing.
    const ly = (z) => hy(6.23, z, [P.e1, P.u1, P.bd1]);
    slab([[3.96, ly(3.96) + 0.02], [3.94, ly(3.94) + 0.17], [3.75, ly(3.75) + 0.16], [3.42, ly(3.42) + 0.03], [3.42, ly(3.42) - 0.05], [3.96, ly(3.96) - 0.05]], 6.17, 6.29, M.pale, { ...o, bevel: 0.02 });
    box(0.09, 0.1, 0.03, 6.23, ly(3.96) + 0.09, 3.97, M.lamp, o);

    // MARK: Flank, with the door opening on both sides (a fixed panel to starboard)
    facets([['m2', 'm1', 'w1', 'a1', 'vB'], ['vB', 'a1', 'a2', 'd1'], ['d1', 'm3', DOOR[0], DOOR[3]], ['m3', 'q1', DOOR[1], DOOR[0]], ['q1', 'q2', DOOR[2], DOOR[1]], ['q2', 'd1', DOOR[3], DOOR[2]]], M.hull, { ...o, from: [2, -0.6, -0.5] });
    facets([['a2', 'w3', 'm3'], ['a2', 'm3', 'd1']], M.hull, { ...o, from: [6.6, 0, 3] });
    // Trailing edge.
    plate(['q1', 'q2', [4.02, -2.5, -3.5], [4.02, 1.42, -9.25]], [0, 0, 0.12], M.metal, o);
    plate([lerp(P.m3, P.q1, 0.995), [4.08, 1.38, -9.35], [4.16, 0.95, -8.75], lerp(P.q1, P.q2, 0.1)], [0.02, 0.01, -0.12], M.pale, o);
    facets([[[4.02, 1.42, -9.25], [4.02, -2.5, -3.5], [4.02, 1.42, -3.7]]], M.dark, { ...o, from: [6, 0, -5] });
    facets([[[3.1, 1.7, -4.4], [4.05, 1.7, -4.4], [4.05, -2.6, -4.4], [3.1, -2.6, -4.4]]], M.dark, { ...o, from: [3.5, 0, 5] });
  });

  // MARK: Spine, cheeks and cockpit
  facets([[mirror(P.c4), 'c4', 'c5', mirror(P.c5)], [mirror(P.c5), 'c5', 'j2', mirror(P.j2)]], M.hull);
  both((g) => {
    const o = { parent: g };
    facets([['c6', 'h1', 'c5', 'c4'], ['c5', 'h1', 'j2'], ['win', 'h4', 'h1', 'c6'], ['c7', 'cho', 'h4', 'win'], ['c7', 'chn', 'ch2', 'bm0', 'cho']], M.hull, { ...o, from: [0, -0.6, 10], inside: true });
    // Glazing: windscreen in the middle (below), two side panes.
    facets([['c1', 'c2', 'c3', 'win', 'c7'], ['c3', 'c6', 'win']], M.glass, { ...o, from: [0, -0.5, 11] });
    const f = [0.085, 0.085, M.dark, g];
    trim(['c7', 'c1', 'c2', 'c3', 'c4'], ...f); trim(['c3', 'win', 'c6'], ...f); trim(['c7', 'win'], ...f); trim(['c4', 'c6'], ...f);
    trim([[0.475, -1.8, 13.74], [0.475, 0.26, 13.29], [0.475, 0.55, 12.86]], 0.02, 0.03, M.steel, g); trim([[0.6, 0.98, 10.7], [1.02, -0.4, 11.98], [0.52, -1.95, 13.3]], 0.025, 0.02, M.steel, g);
    // Cheek lamp box with its louvres, side lamp frame.
    const v3 = (k) => new THREE.Vector3(...P[k]), n = v3('h4').sub(v3('win')).cross(v3('cho').sub(v3('win'))).normalize();
    if (n.z < 0) n.negate();
    const across = v3('h4').sub(v3('win')).normalize(), lampBox = group('', ...v3('win').multiplyScalar(0.24).addScaledVector(v3('h4'), 0.46).addScaledVector(v3('cho'), 0.3).addScaledVector(n, 0.02).toArray(), g);
    lampBox.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, n.clone().cross(across), n));
    box(0.52, 0.36, 0.08, 0, 0, 0.02, M.dark, { parent: lampBox, bevel: 0.03 }); for (let i = 0; i < 4; i++) box(0.3, 0.035, 0.05, -0.07, -0.12 + i * 0.08, 0.07, M.metal, { parent: lampBox });
    for (const y of [0.07, -0.05]) cylinder(0.045, 0.05, 0.17, y, 0.07, M.lamp, 'z', { parent: lampBox, segments: 10 });
    // Lower cheek trims and the strake under the intake.
    trim(['c7', 'cho'], 0.05, 0.04, M.paint, g); trim(['bm0', 'cho'], 0.12, 0.06, M.paint, g); trim(['chn', 'ch2'], 0.06, 0.05, M.paint, g);
  });
  facets([[mirror(P.c1), 'c1', 'c2', mirror(P.c2)], [mirror(P.c2), 'c2', 'c3', mirror(P.c3)]], M.glass, { from: [0, -0.5, 11] });
  const roof = (t) => lerp(P.c3, P.c4, t);
  facets([[mirror(roof(0)), roof(0), roof(0.56), mirror(roof(0.56))]], M.glass, { from: [0, -0.5, 11] });
  facets([[mirror(roof(0.56)), roof(0.56), 'c4', mirror(P.c4)]], M.hull, { from: [0, -0.5, 11], inside: true });
  facets([[mirror(P.c1), 'c1', 'c7', mirror(P.c7)], [mirror(P.c7), 'c7', 'chn', mirror(P.chn)], [mirror(P.chn), 'chn', 'ch2', mirror(P.ch2)]], M.hull, { from: [0, -0.8, 11], inside: true });
  for (const [k, w] of [['c1', 0.09], ['c2', 0.07], ['c3', 0.07], ['c4', 0.07]]) bar(mirror(P[k]), P[k], w, 0.07, M.dark); bar(mirror(roof(0.56)), roof(0.56), 0.1, 0.07, M.dark); bar([-0.43, 0.62, 12.45], [0.43, 0.62, 12.45], 0.05, 0.05, M.dark);
  // Chin: twin vents and grille.
  for (const x of [-0.19, 0.19]) box(0.3, 0.16, 0.05, x, -2.2, 13.35, M.dark, { turn: [-0.25, 0, 0], bevel: 0.02 });
  for (const x of [-0.16, -0.05, 0.06, 0.17]) box(0.05, 0.42, 0.05, x, -2.78, 13.03, M.metal, { turn: [0.95, 0, 0] });
  box(0.1, 0.07, 0.4, 0, 1.51, 7.2, M.pale); box(0.06, 0.05, 0.04, 0, 1.52, 7.42, M.lamp);
  box(0.62, 0.05, 0.35, 0, 1.11, 10.2, M.dark, { turn: [0.09, 0, 0] });
  {
    // Cockpit: floor, bulkhead with its door, seat, console with screens.
    box(1.1, 0.06, 2.9, 0, -1.93, 12.0, M.dark, { bevel: 0.02 }); box(1.5, 2.9, 0.08, 0, -0.55, 10.62, M.paint, { bevel: 0.02 }); prism([[-0.42, -1.9], [0.42, -1.9], [0.55, -0.7], [0.36, 0.42], [-0.36, 0.42], [-0.55, -0.7]], 10.65, 10.71, M.dark, { bevel: 0.02 });
    for (const [a, b] of [[[0.42, -1.9], [0.55, -0.7]], [[0.55, -0.7], [0.36, 0.42]], [[0.36, 0.42], [-0.36, 0.42]], [[-0.55, -0.7], [-0.36, 0.42]], [[-0.42, -1.9], [-0.55, -0.7]]]) bar([...a, 10.72], [...b, 10.72], 0.07, 0.05, M.orange);
    box(0.5, 0.03, 0.06, 0, 0.5, 10.8, M.warm);
    for (const s of [1, -1]) { box(0.14, 0.4, 1.3, 0.62 * s, -1.4, 11.9, M.paint); box(0.1, 0.05, 1.0, 0.6 * s, -1.17, 11.9, M.metal); box(0.12, 0.02, 0.3, 0.6 * s, -1.13, 12.2, M.screen); bar([0.75 * s, 0.55, 11.0], [0.66 * s, -1.2, 11.2], 0.05, 0.05, M.orange); }
    box(0.34, 0.5, 0.4, 0, -1.65, 11.75, M.black); box(0.56, 0.14, 0.62, 0, -1.33, 11.85, M.seat, { bevel: 0.05, turn: [-0.1, 0, 0] });
    const back = group('', 0, -1.28, 11.55); back.rotation.x = -0.22;
    box(0.58, 0.95, 0.12, 0, 0.48, -0.05, M.black, { parent: back, bevel: 0.04 }); for (let i = 0; i < 4; i++) box(0.36, 0.19, 0.09, 0, 0.16 + i * 0.21, 0.04, M.seat, { parent: back, bevel: 0.03 }); for (const x of [-0.24, 0.24]) box(0.12, 0.8, 0.18, x, 0.46, 0.05, M.seat, { parent: back, bevel: 0.03 }); box(0.32, 0.22, 0.14, 0, 1.07, 0.02, M.seat, { parent: back, bevel: 0.05 });
    for (const s of [1, -1]) { bar([0.34 * s, -1.05, 11.45], [0.34 * s, -1.05, 12.1], 0.08, 0.06, M.black); cylinder(0.025, 0.2, 0.34 * s, -0.93, 12.05, M.black, 'y', { segments: 8 }); bar([0.17 * s, -1.4, 12.2], [0.17 * s, -1.75, 12.75], 0.1, 0.05, M.black); box(0.12, 0.2, 0.05, 0.17 * s, -1.72, 12.85, M.metal, { turn: [-0.6, 0, 0] }); }
    box(0.84, 0.09, 0.4, 0, -0.75, 12.72, M.paint, { turn: [0.25, 0, 0], bevel: 0.03 }); box(0.6, 0.24, 0.03, 0, -0.58, 12.56, M.screen, { turn: [-0.3, 0, 0] }); for (const s of [1, -1]) box(0.24, 0.2, 0.03, 0.42 * s, -0.85, 12.4, M.screen, { turn: [-0.6, -0.4 * s, 0] }); box(0.7, 0.05, 0.12, 0, -0.24, 12.75, M.dark); bar([-0.38, -0.7, 12.75], [-0.38, -0.25, 12.75], 0.05, 0.05, M.dark); bar([0.38, -0.7, 12.75], [0.38, -0.25, 12.75], 0.05, 0.05, M.dark);
    prism([[-0.2, -1.55], [0.2, -1.55], [0.13, -1.25], [-0.13, -1.25]], 12.95, 13.1, M.metal, { bevel: 0.02 });
  }

  // MARK: Intakes: seven slats between hood and front plate, lit cells behind
  both((g) => {
    const o = { parent: g };
    facets([[[1.85, -1.55, 11.3], [3.5, -1.3, 9.9], [3.5, -2.4, 9.9], [1.85, -2.4, 11.3]]], M.black, { ...o, from: [2.6, -2, 5] });
    facets([[[1.82, -2.33, 12.08], [3.55, -2.39, 12.2], [3.45, -2.42, 10.0], [1.85, -2.42, 11.2]]], M.dark, { ...o, from: [2.6, -6, 11] });
    for (let i = 0; i < 7; i++) {
      const x = 2.27 + i * 0.187, t = (x - 2.29) / 5.06, zr = 11.67 - 6.47 * t, yr = -1.5 + 1.38 * t;
      slab([[zr - 0.15, yr - 0.12], [zr + 0.05, yr - 0.05], [12.0, -1.98 + t * 0.4], [12.19, -2.2], [12.12, -2.33], [zr - 0.2, -2.33]], x - 0.035, x + 0.035, M.metal, { ...o, bevel: 0.015 });
      if (i < 6) for (const y of [-1.62, -1.85, -2.05]) if (y < yr - 0.2) box(0.09, 0.025, 0.03, x + 0.095, y, zr - 0.1, i % 2 ? M.screen : M.lamp, o);
    }
    bar([1.86, -2.36, 12.12], [3.56, -2.4, 12.2], 0.12, 0.1, M.metal, o);
  });

  // MARK: Belly
  const TAIL = [2.3, -2.83, -11.9];
  both((g) => {
    const o = { parent: g, from: [1.5, 0.5, 1] };
    facets([['n3', 'm2', 'vB', 'vi', 'ni'], ['vB', 'd1', 'q2', 'ai', 'vi'], 
      ['bm0', 'cho', [2.1, -2.45, 11.4], [2.5, -2.68, 10.3], 'gf', 'bm1'], ['gf', 'gv', 'bm1'], ['cho', 'n3', 'ni', 'gf', [2.5, -2.68, 10.3], [2.1, -2.45, 11.4]], ['gv', 'ga', 'bm2', 'bm1'],
      ['ch2', 'bm0', 'cw1'], ['bm0', 'bm1', 'cw2', 'cw1'], ['bm1', 'bm2', 'cw3', 'cw2'], ['bm2', 'ga', 'rl2', 'cw3'], ['ch2', 'cw1', 'kl1'], ['cw1', 'cw2', 'kl1'], ['cw2', 'cw3', 'kl2', 'kl1'],
      ['cw3', 'rl2', 'kl2'], ['kl2', 'rl2', [0, -3.5, -4.3]], ['kl2', [0, -4.2, -2.05], [0, -3.5, -4.3]], ['ch2', 'kl1', centre('kl1'), centre('ch2')], ['kl1', 'kl2', [0, -4.2, -2.05], centre('kl1')],
      ['ai', 'q2', 'ga'], ['ga', 'q2', [3.5, -2.6, -8.2], [2.75, -2.83, -8.2]],
      ['ga', TAIL, [2.85, -2.12, -11.0], [3.25, -1.62, -10.42], [3.25, -1.62, -3.9]], ['rl2', 'ga', TAIL, [2.0, -2.87, -11.6]], ['rl2', [2.0, -2.87, -11.6], [0, -2.87, -11.6], [0, -3.5, -4.3]]], M.hull, o);
    // Chine rails, keel fairings, little sensors.
    trim(['cw1', 'cw2', 'cw3'], 0.07, 0.05, M.pale, g); trim(['bm0', lerp(P.bm0, P.bm1, 0.5)], 0.1, 0.05, M.paint, g);
    slab([[9.9, -3.42], [7.1, -3.72], [7.1, -3.86], [9.95, -3.6]], 0.72, 0.9, M.dark, { parent: g, bevel: 0.03 }); slab([[8.9, -3.6], [7.9, -3.72], [7.9, -3.9], [8.8, -3.78]], 0.8, 0.94, M.paint, { parent: g, bevel: 0.02 });
    for (const [x, z] of [[1.95, 0.6], [2.6, -9]]) box(0.36, 0.05, 0.4, x, z > 0 ? -3.33 : -2.98, z, M.dark, { parent: g });
    // Dark bays seen once the gear is out.
    const drop = (p, d = 0.012) => [p[0], p[1] - d, p[2]];
    const up = (k) => [P[k][0], P[k][1] + 0.27, P[k][2]];
    facets([['ni', 'vi', 'gv', 'gf'].map(up), ['vi', 'ai', 'ga', 'gv'].map(up)], M.black, { ...o, from: [4, 9, 3] });
    for (const [a, b, f] of [['ni', 'vi', 9], ['vi', 'ai', 9], ['gf', 'gv', 1], ['gv', 'ga', 1], ['gf', 'ni', 5], ['ga', 'ai', 4]]) facets([[a, b, up(b), up(a)]], M.dark, { ...o, from: [f, -2.4, a === 'gf' && b === 'ni' ? 14 : a === 'ga' ? -6 : 4.3] });
    facets([ARM.map((p) => drop(p, 0.015)).slice(0, 5), [ARM[4], ARM[5], ARM[6], ARM[0]].map((p) => drop(p, 0.015))], M.black, o);
    trim([lerp(P.gf, P.gv, 0.06), lerp(P.gf, P.gv, 0.93)], 0.04, 0.05, M.metal, g); trim([lerp(P.gv, P.ga, 0.08), lerp(P.gv, P.ga, 0.9)], 0.04, 0.05, M.metal, g);
  });
  box(0.06, 0.06, 0.22, 0, -4.08, 7.2, M.lamp);

  // MARK: Cargo bed
  const wallEnd = [[1.55, -4.35, 3.1, 2.8], [-0.09, -7.47, 3.22, 2.86], [-1.62, -10.42, 3.25, 2.86], [-2.12, -11.0, 2.85, 2.58], [-2.45, -11.5, 2.58, 2.42], [-2.83, -11.9, 2.3, 2.3]];
  const FLOOR = -2.15;
  both((g) => {
    const o = { parent: g };
    for (let i = 0; i + 1 < wallEnd.length; i++) {
      const [y0, z0, xo0, xi0] = wallEnd[i], [y1, z1, xo1, xi1] = wallEnd[i + 1];
      facets([[[xo0, y0, z0], [xo1, y1, z1], [xo1, y1, -3.9], [xo0, y0, -3.9]]], M.slate, { ...o, from: [0, -1, -6] });
      facets([[[xi0, y0, z0], [xi1, y1, z1], [xi1, y1, -3.7], [xi0, y0, -3.7]]], M.paint, { ...o, from: [0, -1, -6], away: false });
      facets([[[xi0, y0, z0], [xi1, y1, z1], [xo1, y1, z1], [xo0, y0, z0]]], M.pale, { ...o, from: [2.8, -3, -6] });
    }
    // Upper wall under the pylon, brace to the flank.
    facets([[[2.8, 2.1, -4.2], [2.8, 2.05, -6.4], [2.8, 0.45, -6.4], [2.8, 1.55, -4.35]]], M.paint, { ...o, from: [5, 1, -5] });
    plate([[3.05, 1.72, -7.0], [4.05, 0.85, -7.3], [4.05, 0.5, -7.1], [3.05, 1.3, -6.8]], [0, 0, 0.5], M.slate, o);
    plate([[2.8, 1.95, -6.5], [3.1, 1.95, -6.9], [3.15, -0.05, -7.4], [2.86, -0.05, -7.4]], [0, 0, 0.35], M.paint, o);
    // Pylon block and its louvres, rail.
    plate([[2.95, 2.1, -4.2], [3.2, 2.14, -3.75], [3.94, 1.76, -4.6], [4.0, 1.76, -6.9], [4.25, 1.62, -9.2], [3.4, 1.98, -9.0], [3.05, 2.05, -6.4]], [0, -0.3, 0], M.dark, o);
    for (let i = 0; i < 8; i++) bar([3.17 + i * 0.085, 2.13 - i * 0.043, -4.3 - i * 0.05], [3.17 + i * 0.085, 2.09 - i * 0.043, -6.35 - i * 0.05], 0.035, 0.05, M.metal, { parent: g, bevel: 0.005 });
    box(0.12, 0.16, 1.5, 2.98, 2.12, -5.2, M.metal, { ...o, bevel: 0.03 }); slab([[-3.9, 2.12], [-4.3, 2.27], [-5.6, 2.27], [-6.1, 2.1]], 3.12, 3.24, M.paint, { ...o, bevel: 0.03 });
    // Ledge, ribs and lights inside the bed.
    trim([[2.75, -1.35, -4.8], [2.75, -1.35, -9.7]], 0.1, 0.14, M.metal, g); for (const z of [-5.2, -6.4, -7.6, -8.8]) box(0.06, 0.7, 0.16, 2.8, -1.75, z, M.pale, { ...o, turn: [0, 0, 0] });
    for (const z of [-5.4, -8.9]) box(0.05, 0.09, 0.45, 2.78, -1.55, z, M.warm, o);
    trim([[2.78, 1.4, -4.55], [2.82, -0.1, -7.4], [2.82, -1.55, -10.2]], 0.05, 0.09, M.steel, g);
    // Outer beam and rails along the wall.
    trim([[3.36, -1.05, -7.4], [3.36, -1.62, -9.6], [2.72, -2.3, -11.3]], 0.05, 0.05, M.steel, g);
  });
  // Floor, grating, diagonal bars, sill and its bright lip.
  box(5.2, 0.12, 6.0, 0, FLOOR - 0.06, -7.6, M.metal, { bevel: 0.02 });
  for (const s of [1, -1]) { box(2.2, 0.03, 4.3, 1.2 * s, FLOOR + 0.01, -7.6, M.dark); for (let i = 0; i < 26; i++) box(2.1, 0.03, 0.05, 1.2 * s, FLOOR + 0.03, -5.6 - i * 0.16, M.metal, { bevel: 0 }); bar([0.1 * s, FLOOR + 0.06, -7.2], [2.2 * s, FLOOR + 0.06, -5.5], 0.1, 0.05, M.pale); bar([0.1 * s, FLOOR + 0.06, -7.2], [2.2 * s, FLOOR + 0.06, -9.4], 0.1, 0.05, M.pale); bar([1.15 * s, FLOOR + 0.06, -5.4], [1.15 * s, FLOOR + 0.06, -9.7], 0.09, 0.05, M.pale); }
  box(0.2, 0.06, 4.6, 0, FLOOR + 0.05, -7.5, M.pale); box(4.9, 0.05, 0.5, 0, FLOOR + 0.03, -10.2, M.pale, { bevel: 0.01 });
  slab([[-10.4, FLOOR + 0.05], [-10.65, FLOOR + 0.04], [-11.42, -2.6], [-11.42, -2.75], [-10.4, -2.75]], -2.42, 2.42, M.metal, { bevel: 0.02 }); slab([[-11.4, -2.59], [-11.6, -2.72], [-11.62, -2.84], [-11.4, -2.84]], -2.36, 2.36, M.white, { bevel: 0.02 });
  for (const s of [-1, 0, 1]) box(0.5, 0.03, 0.05, 1.45 * s, FLOOR + 0.02, -10.72, M.lamp); for (let i = 0; i < 4; i++) box(3.2, 0.02, 0.03, 0, FLOOR - 0.05 - i * 0.06, -10.86 - i * 0.1, M.dark, { turn: [0.52, 0, 0] });
  for (const s of [1, -1]) for (let i = 0; i < 12; i++) box(0.05, 0.02, 0.05, (1.95 + (i % 4) * 0.08) * s, FLOOR - 0.09 - Math.floor(i / 4) * 0.055, -10.93 - Math.floor(i / 4) * 0.095, M.black, { turn: [0.52, 0, 0] });

  // Front wall of the bed, leaning; wx/wy read it off the rear view.
  {
    const wall = group('', 0, 1.5, -3.8); wall.rotation.x = 0.26;
    const wx = (x) => (x / 2.043 - 18) / 104.2, wy = (y) => -(y - 680) / 206, o = { parent: wall };
    box(5.6, 3.75, 0.2, 0, -1.72, 0, M.bulk, { ...o, bevel: 0.03 }); box(4.9, 0.1, 0.24, 0, wy(675), -0.06, M.white, o); box(4.6, 0.3, 0.3, 0, wy(640), -0.02, M.dark, o);
    const flat = (pts, depth, material, z = -0.1) => prism(pts.map(([x, y]) => [wx(x), wy(y)]), z - depth, z, material, { ...o, bevel: 0.02 });
    both((h) => {
      const f = (pts, depth, material, z = -0.1) => prism(pts.map(([x, y]) => [wx(x), wy(y)]), z - depth, z, material, { parent: h, bevel: 0.02 });
      f([[290, 700], [345, 700], [165, 1405], [85, 1405]], 0.12, M.lip); f([[385, 700], [430, 700], [560, 1405], [500, 1405]], 0.12, M.lip); f([[230, 1130], [265, 1140], [500, 1310], [450, 1335]], 0.1, M.lip); f([[165, 1360], [500, 1360], [510, 1405], [150, 1405]], 0.06, M.lip);
      f([[350, 820], [440, 1230], [280, 1100]], 0.05, M.paint); f([[455, 730], [590, 730], [570, 1370], [545, 1290]], 0.035, M.paint); f([[600, 690], [655, 690], [625, 1440], [580, 1440]], 0.12, M.lip); f([[622, 780], [634, 780], [615, 1330], [603, 1330]], 0.13, M.black);
      for (const [x, y] of [[300, 760], [430, 860], [630, 712], [125, 1380], [530, 1380], [610, 1385]]) box(0.05, 0.12, 0.05, wx(x), wy(y), -0.24, M.steel, { parent: h });
      for (const [a, b] of [[320, 400], [495, 580]]) f([[a, 685], [b, 685], [b - 10, 702], [a + 10, 702]], 0.14, M.pale); for (let i = 0; i < 6; i++) box(0.03, 0.2, 0.03, wx(168 + i * 11), wy(1387), -0.17, M.black, { parent: h });
      cylinder(0.13, 0.9, 1.25, wy(1440), -0.2, M.steel, 'x', { parent: h, segments: 14 }); for (const x of [0.75, 1.72, 2.1]) cylinder(0.15, 0.14, x, wy(1440), -0.2, M.metal, 'x', { parent: h, segments: 14 });
      box(0.07, 0.07, 0.05, 2.35, wy(1455), -0.2, M.warm, { parent: h });
    }, wall);
    const V8 = (pts) => [...pts, ...pts.map(([x, y]) => [73.5 - x, y]).reverse()];
    flat(V8([[-190, 720], [-130, 1010]]).map((p) => p), 0.06, M.dark); flat(V8([[-160, 732], [-93, 982]]), 0.1, M.white); flat(V8([[-162, 1072], [-55, 1405]]), 0.08, M.white); flat(V8([[-130, 1092], [-42, 1385]]), 0.1, M.dark); flat(V8([[-85, 1140], [-20, 1295]]), 0.12, M.white);
    box(0.34, 0.3, 0.05, 0, wy(910), -0.22, M.dark, o); for (let i = 0; i < 5; i++) box(0.28, 0.02, 0.03, 0, wy(885) - i * 0.055, -0.25, M.steel, o);
  }

  // MARK: Roll bar over the bed
  {
    const top = (z) => 2.05 + (z + 6.2) * 0.115;
    box(5.9, 0.16, 0.32, 0, 2.02, -6.2, M.paint, { bevel: 0.03 }); box(4.6, 0.05, 0.14, 0, 2.12, -6.2, M.dark); box(2.6, 0.06, 0.1, 0, 2.16, -6.35, M.pale);
    both((g) => {
      const o = { parent: g };
      plate([[2.55, top(-6.3), -6.3], [3.02, top(-6.3), -6.2], [3.05, top(-6.6), -6.6], [1.38, top(-10.3), -10.32], [1.2, top(-10.1), -10.1], [2.0, top(-8.8), -8.8]], [0, -0.16, 0], M.paint, o);
      trim([[2.72, top(-6.7) + 0.02, -6.75], [2.05, top(-8.2) + 0.02, -8.25]], 0.09, 0.04, M.dark, g); for (let i = 0; i < 6; i++) bar([2.62 - i * 0.22, top(-6.8 - i * 0.48) - 0.12, -6.8 - i * 0.48], [2.3 - i * 0.2, top(-6.8 - i * 0.48) - 0.3, -7.0 - i * 0.42], 0.04, 0.04, M.dark, o);
      trim([[2.35, top(-7) - 0.3, -7], [1.1, top(-9.4) - 0.3, -9.4]], 0.07, 0.07, M.dark, g);
      trim([[2.0, top(-9) + 0.02, -9.02], [1.42, top(-10) + 0.02, -10.1]], 0.05, 0.03, M.dark, g);
      cylinder(0.075, 0.1, 0.13, 1.72, -10.42, M.steel, 'z', { ...o, segments: 14 }); cylinder(0.045, 0.12, 0.13, 1.72, -10.44, M.lamp, 'z', { ...o, segments: 10 });
      box(0.5, 0.1, 0.06, 1.95, 1.72, -9.4, M.metal, { ...o, turn: [0, 0.95, 0] });
    });
    plate([[-2.0, top(-8.8), -8.82], [2.0, top(-8.8), -8.82], [1.36, top(-10.32), -10.35], [-1.36, top(-10.32), -10.35]], [0, -0.14, 0], M.paint); box(3.7, 0.14, 0.12, 0, top(-8.8) - 0.1, -8.8, M.dark); box(0.42, 0.14, 0.1, 0, 1.72, -10.36, M.dark);
    for (let i = 0; i < 9; i++) bar([-1.6 + i * 0.36, top(-8.8) - 0.12, -8.86], [-1.42 + i * 0.36, top(-8.8) - 0.34, -8.86], 0.04, 0.04, M.dark); box(3.3, 0.05, 0.08, 0, top(-8.8) - 0.36, -8.86, M.dark);
  }

  // MARK: Fins, strakes, engines, tail booms
  both((g) => {
    const o = { parent: g };
    // Fin: lens section between root and tip.
    const lens = (a, b, t) => { const n = [-0.66 * t, 0.75 * t, 0]; const m = lerp(a, b, 0.3), m2 = lerp(a, b, 0.72); return [a, ...[m, m2].map((p) => p.map((v, k) => v + n[k])), b, ...[m2, m].map((p) => p.map((v, k) => v - n[k]))]; };
    const rl = [3.98, 1.58, -6.05], rt = [4.12, 1.66, -9.15];
    const sec = (t, w) => lens(lerp(rl, P.fl, t), lerp(rt, P.fn, t), w);
    skin([sec(0, 0.13), sec(0.5, 0.09), sec(0.97, 0.05)], M.slate, { ...o, crease: 25 }); skin([sec(0.955, 0.056), sec(1, 0.035)], M.pale, { ...o, crease: 25 });
    trim([lerp(rt, P.fn, 0.2), lerp(rt, P.fn, 0.93)], 0.04, 0.06, M.red, g); for (const t of [0.25, 0.7]) { const p = lerp(lerp(rl, P.fl, t), lerp(rt, P.fn, t), 0.4); box(0.05, 0.05, 0.4, p[0] - 0.07, p[1] + 0.09, p[2], M.metal, o); }
    for (const c of [0.34, 0.6]) trim([lerp(lerp(rl, P.fl, 0.12), lerp(rt, P.fn, 0.12), c).map((v, k) => v + [-0.085, 0.1, 0][k]), lerp(lerp(rl, P.fl, 0.95), lerp(rt, P.fn, 0.95), c).map((v, k) => v + [-0.035, 0.04, 0][k])], 0.015, 0.012, M.dark, g);
    // Strake with its lamp.
    plate([[3.33, 2.0, -6.9], [3.41, 2.0, -12.64], [3.75, 1.5, -12.15], [4.05, 1.0, -9.5], [3.85, 1.2, -7.6]], [0.075, 0.05, 0], M.slate, o); trim([[3.37, 2.02, -7.4], [3.42, 2.01, -12.6]], 0.05, 0.04, M.pale, g);
    bar([3.5, 1.93, -12.52], [3.75, 1.56, -12.15], 0.06, 0.14, M.lamp, o); trim([[3.62, 1.75, -9.3], [3.68, 1.68, -11.8]], 0.015, 0.1, M.dark, g);
    // Engine block: three rings in a red frame, ribs above, shelf below.
    slab([[-4.4, 0.75], [-6.6, 0.75], [-7.15, 0.4], [-7.35, -1.02], [-4.4, -1.02]], 3.3, 4.0, M.dark, { ...o, bevel: 0.05 });
    const eng = group('', 3.63, -0.3, -7.27, g); eng.rotation.set(-0.13, Math.PI, 0);
    for (const [a, b] of [[[-0.28, 0.68], [0.28, 0.68]], [[-0.28, 0.68], [-0.33, -0.7]], [[0.28, 0.68], [0.33, -0.7]]]) bar([...a, 0.03], [...b, 0.03], 0.04, 0.05, M.red, { parent: eng });
    prism([[-0.22, 0.6], [0.22, 0.6], [0.25, -0.66], [-0.25, -0.66]], 0, 0.05, M.metal, { parent: eng, bevel: 0.015 });
    for (const y of [0.3, 0, -0.3]) { lathe([[0.075, 0.04], [0.1, 0.09], [0.135, 0.09], [0.145, 0.03]], 0, y, 0.02, M.black, 'z', { parent: eng, segments: 18 }); lathe([[0.055, 0.075], [0.1, 0.085], [0.1, 0.06], [0.055, 0.05]], 0, y, 0.02, M.glow, 'z', { parent: eng, segments: 18 }); cylinder(0.055, 0.05, 0, y, 0.09, M.steel, 'z', { parent: eng, segments: 14 }); }
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) box(0.05, 0.08, 0.05, 0.215 * s, 0.45 - i * 0.22, 0.06, M.dark, { parent: eng }); prism([[-0.12, -0.45], [0.12, -0.45], [0.17, -0.62], [-0.17, -0.62]], 0.03, 0.16, M.black, { parent: eng, bevel: 0.02 });
    for (let i = 0; i < 7; i++) bar([3.42 + i * 0.075, 0.9, -5.9], [3.36 + i * 0.09, 0.45, -7.2], 0.03, 0.06, M.metal, o); box(0.32, 0.18, 0.3, 3.68, 0.92, -5.9, M.metal, o);
    // Shelf and rails, louvred side, boom.
    box(0.9, 0.07, 1.6, 3.72, -1.12, -7.0, M.metal, { ...o, bevel: 0.02 }); trim([[4.12, -1.2, -6.65], [4.12, -1.17, -7.9], [3.85, -1.02, -8.35]], 0.05, 0.06, M.steel, g); trim([[3.6, -1.62, -7.95], [3.7, -1.75, -9.35], [3.5, -1.66, -9.95]], 0.05, 0.06, M.steel, g);
    slab([[-3.5, -2.45], [-6.1, -0.55], [-6.9, -0.6], [-7.55, -1.3], [-8.05, -2.18], [-11.0, -2.42], [-11.15, -2.55], [-11.1, -2.62], [-3.5, -2.62]], 3.45, 4.14, M.metal, { ...o, bevel: 0.05 });
    for (let i = 0; i < 9; i++) { const z = -5.35 - i * 0.24, y1 = -1.05 - i * 0.055; bar([4.16, -2.05, z + 0.02], [4.16, y1 - 0.02, z - 0.58 + i * 0.045], 0.04, 0.07, M.dark, o); }
    trim([[4.16, -2.16, -4.0], [4.16, -2.16, -7.9]], 0.05, 0.06, M.pale, g); trim([[4.16, -0.75, -6.4], [4.16, -2.15, -8.0]], 0.05, 0.05, M.dark, g); cylinder(0.09, 0.04, 4.15, -1.65, -7.5, M.dark, 'x', { ...o, segments: 14 });
    for (let i = 0; i < 6; i++) bar([3.55 + i * 0.09, -1.35, -7.7], [3.6 + i * 0.09, -2.1, -8.4], 0.03, 0.05, M.steel, o); box(0.3, 0.07, 0.05, 3.85, -1.75, -8.25, M.lamp, o);
    facets([['q2', [3.4, -2.63, -2.2], [3.76, -2.66, -11.3], [3.86, -2.66, -11.3]]], M.hull, { ...o, from: [3.8, 0, -5] }); trim([lerp(P.q2, [3.86, -2.66, -11.3], 0.01), [3.86, -2.62, -11.3]], 0.07, 0.09, M.pale, g);
  });

  // MARK: Guns
  /** Small-calibre cannon along +z; the breech is at the origin. */
  const gun = (parent, l, k = 1) => {
    const o = { parent };
    box(0.2 * k, 0.2 * k, 0.8 * k, 0, 0, -0.1 * k, M.dark, { ...o, bevel: 0.03 }); box(0.13 * k, 0.13 * k, 0.55 * k, 0, -0.13 * k, 0.35 * k, M.metal, o); box(0.24 * k, 0.09 * k, 0.32 * k, 0, 0.07 * k, 0.05 * k, M.metal, o);
    cylinder(0.055 * k, l * 0.62, 0, 0.02, l * 0.36, M.metal, 'z', { ...o, segments: 10 }); cylinder(0.034 * k, l * 0.98, 0, 0.02, l * 0.5, M.black, 'z', { ...o, segments: 8 }); cylinder(0.06 * k, 0.16 * k, 0, 0.02, l * 0.95, M.dark, 'z', { ...o, segments: 10 });
    for (let i = 0; i < 4; i++) cylinder(0.068 * k, 0.03, 0, 0.02, l * (0.32 + i * 0.09), M.dark, 'z', { ...o, segments: 10 }); cylinder(0.05 * k, l * 0.5, 0, -0.12 * k, l * 0.34, M.steel, 'z', { ...o, segments: 8 });
    box(0.075 * k, 0.05 * k, 0.12 * k, 0.09 * k, 0.03, l * 0.58, M.yellow, o); box(0.215 * k, 0.06 * k, 0.1 * k, 0, 0.04 * k, 0.26 * k, M.pale, o); bar([0, -0.16 * k, -0.35 * k], [0, -0.05 * k, -0.62 * k], 0.1 * k, 0.08 * k, M.dark, o);
  };
  // Roof turret: swept fin, two guns on its sides.
  const fin = [T0(0, 296), T0(70, 250), T0(350, 137), T0(430, 131), T0(449, 165), T0(395, 235), T0(415, 262), T0(560, 275), T0(560, 292)];
  slab(fin, -0.13, 0.13, M.paint, { bevel: 0.06 }); slab([T0(-110, 300), T0(75, 262), T0(330, 250), T0(520, 285), T0(520, 300), T0(-110, 312)], -0.3, 0.3, M.dark, { bevel: 0.08 });
  both((g) => {
    const o = { parent: g };
    slab([T0(185, 215), T0(330, 155), T0(365, 160), T0(300, 225)], 0.125, 0.15, M.dark, { ...o, bevel: 0.01 }); trim([[0.31, 2.2, 0.8], [0.31, 2.35, -1.2]], 0.02, 0.05, M.red, g); bar([0.14, ...T0(75, 252).reverse()], [0.14, ...T0(345, 141).reverse()], 0.03, 0.04, M.pale, o);
    cylinder(0.14, 0.26, 0.28, 2.93, -1.62, M.metal, 'x', { ...o, segments: 14 }); cylinder(0.17, 0.08, 0.36, 2.93, -1.62, M.dark, 'x', { ...o, segments: 14 }); box(0.3, 0.13, 0.22, 0.56, 2.93, -1.62, M.dark, o);
    gun(group('', 0.8, 2.93, -1.55, g), 2.02);
    plate([[0.35, 2.21, -0.6], [1.0, 2.21, -2.3], [1.95, 2.17, -3.5], [0.35, 2.21, -3.5]], [0, 0.05, 0], M.dark, o); plate([[0.6, 2.25, -2.3], [1.25, 2.25, -2.95], [1.8, 2.22, -3.45], [0.6, 2.25, -3.45]], [0, 0.03, 0], M.paint, o); for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; bar([0.98, 2.29, -3.15], [0.98 + Math.sin(a) * 0.12, 2.29, -3.15 + Math.cos(a) * 0.12], 0.03, 0.02, M.black, o); }
    trim([[0.36, 2.24, -0.55], [1.05, 2.24, -2.35], [2.05, 2.18, -3.45]], 0.07, 0.05, M.metal, g);
  });
  // Chin gun on its mount.
  cylinder(0.2, 0.16, 0, -3.36, 12.1, M.dark, 'y', { segments: 16 }); cylinder(0.14, 0.3, 0, -3.52, 12.1, M.metal, 'y', { segments: 14 }); box(0.26, 0.2, 0.55, 0, -3.72, 11.95, M.dark, { bevel: 0.04 }); for (const s of [1, -1]) box(0.05, 0.26, 0.7, 0.36 * s, -3.32, 12.0, M.paint, { bevel: 0.02 });
  gun(group('', 0, -3.88, 11.92), 1.85, 1.25);

  // MARK: Boarding door (port), ladder, lobby
  const dir = new THREE.Vector3(DOOR[0][0] - DOOR[1][0], 0, DOOR[0][2] - DOOR[1][2]).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  const doorPanel = (parent, hinge, material) => {
    const local = DOOR.map((p) => new THREE.Vector3(...p).sub(hinge));
    if (parent !== root) for (const p of local) p.applyQuaternion(turn.clone().invert()); else for (const p of local) p.add(hinge);
    const mid = local.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(0.25), n = new THREE.Vector3().crossVectors(local[1].clone().sub(local[0]), local[3].clone().sub(local[0])).normalize();
    if (n.x < 0) n.negate();
    const ring = (k, d) => local.map((p) => p.clone().lerp(mid, k).addScaledVector(n, d).toArray());
    const outer = ring(0.008, 0.012), t = outer.length;
    const list = [[outer[0], outer[1], outer[2], outer[3]]];
    return { ring, n, list, outer, t, mid };
  };
  {
    const hinge = new THREE.Vector3(...DOOR[0]).add(new THREE.Vector3(...DOOR[1])).multiplyScalar(0.5);
    const door = group('RampDoor', ...hinge.toArray()); door.quaternion.copy(turn);
    const d = doorPanel(door, hinge);
    const back = d.ring(0.03, -0.09), far = d.mid.clone().addScaledVector(d.n, -0.04).toArray();
    facets([d.outer], M.hull, { parent: door, from: far }); facets([back], M.paint, { parent: door, from: far }); facets(d.outer.map((p, i) => [p, d.outer[(i + 1) % 4], back[(i + 1) % 4], back[i]]), M.dark, { parent: door, from: far });
    const inner = d.ring(0.14, -0.1); trim([...inner, inner[0]], 0.09, 0.05, M.orange, door); const x2 = d.ring(0.3, -0.1); trim([x2[0], x2[2]], 0.07, 0.04, M.metal, door); trim([x2[1], x2[3]], 0.07, 0.04, M.metal, door);
    // The same panel, fixed, to starboard.
    facets([d.ring(0.008, 0.012).map((p) => new THREE.Vector3(...p).applyQuaternion(turn).add(hinge).toArray()).map(mirror)], M.hull, { from: [-2, -1, -2] });
    // Lobby behind it: floor, walls, orange frame, lit ceiling, locker, inner door.
    const inx = (p, d2) => [p[0] - d2, p[1], p[2]], [a, b, c, e] = DOOR, x0 = 4.32;
    const F0 = inx(e, 0.02), F1 = inx(c, 0.02), T0_ = inx(a, 0.02), T1 = inx(b, 0.02), wallTo = (p) => [Math.min(x0, p[0] - 0.25), p[1], p[2]];
    facets([[F0, F1, wallTo(F1), wallTo(F0)]], M.metal, { from: [5, 5, -2] , away: false }); facets([[T0_, T1, wallTo(T1), wallTo(T0_)]], M.dark, { from: [5, -5, -2], away: false });
    facets([[F0, T0_, wallTo(T0_), wallTo(F0)], [F1, T1, wallTo(T1), wallTo(F1)], [wallTo(F0), wallTo(F1), wallTo(T1), wallTo(T0_)]], M.pale, { from: [4.9, -1.1, -2.1], away: false });
    trim([F0, T0_, T1, F1].map((p) => inx(p, 0.08)), 0.1, 0.08, M.orange, root); trim([[4.4, -2.05, -1.35], [4.4, -0.25, -1.75], [4.4, -0.25, -2.5], [4.4, -2.05, -2.2]], 0.07, 0.07, M.orange, root); box(0.05, 1.7, 0.75, 4.36, -1.18, -2.0, M.dark, { turn: [0.2, 0, 0], bevel: 0.01 });
    bar([5.6, -0.22, -1.6], [5.0, -0.22, -3.2], 0.16, 0.04, M.warm); bar([4.42, -2.0, -1.12], [4.42, -0.3, -1.5], 0.07, 0.05, M.warm); bar([4.42, -2.0, -2.42], [4.42, -0.3, -2.75], 0.07, 0.05, M.warm); box(0.28, 0.9, 0.42, 4.62, -1.5, -0.98, M.metal, { bevel: 0.03 }); for (const y of [-1.75, -1.45, -1.15]) box(0.03, 0.05, 0.3, 4.77, y, -0.98, M.orange); for (let i = 0; i < 5; i++) bar([4.55 + i * 0.13, -2.06, -1.1 - i * 0.02], [4.5 + i * 0.1, -2.06, -2.6 - i * 0.02], 0.03, 0.02, M.dark);
    // Ladder in two lengths, folded upright behind the door.
    const sill = new THREE.Vector3(...DOOR[2]).add(new THREE.Vector3(...DOOR[3])).multiplyScalar(0.5).add(new THREE.Vector3(-0.17, 0.08, 0));
    const ladder = group('Ramp', ...sill.toArray()); ladder.quaternion.copy(turn);
    const low = group('Ramp_Low', 0.5 * 1.78, 0.866 * 1.78, 0, ladder);
    const steps = (parent, from, to, w, n, m) => {
      for (const s of [1, -1]) bar([...from, w * s], [...to, w * s], 0.05, 0.075, M.metal, { parent, bevel: 0.01 });
      for (let i = 0; i < n; i++) { const t = (i + 0.6) / n; bar([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, -w], [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, w], 0.09, 0.035, m, { parent, bevel: 0.008 }); }
    };
    steps(ladder, [0, 0], [0.5 * 1.78, 0.866 * 1.78], 0.3, 6, M.steel);
    steps(low, [-0.075, 0.04], [-0.5 * 1.5 - 0.075, -0.866 * 1.5 + 0.04], 0.24, 5, M.steel);
    for (const s of [1, -1]) box(0.09, 0.1, 0.09, -0.5 * 1.5 - 0.075, -0.866 * 1.5 + 0.02, 0.24 * s, M.black, { parent: low });
    bar([-0.055, 0.12, -0.2], [-0.055, 0.12, 0.2], 0.03, 0.03, M.warm, { parent: ladder });
  }

  // MARK: Cargo ramp, flat under the bed, hinged at the sill
  {
    const y = (z) => -2.87 - ((z + 11.6) * 0.63) / 7.3, ramp = group('CargoRamp', 0, y(-11.5) - 0.02, -11.5), tilt = -0.63 / 7.3;
    const deck = group('', 0, 0, 0, ramp); deck.rotation.x = -Math.atan(tilt);
    const o = { parent: deck };
    prism([[-1.8, -0.09], [1.8, -0.09], [1.8, 0], [-1.8, 0]], 0.05, 4.9, M.hull, { ...o, bevel: 0.02 });
    for (const x of [-1.15, -0.57, 0, 0.57, 1.15]) box(0.03, 0.02, 4.6, x, 0.008, 2.5, M.steel, o); for (let i = 0; i < 6; i++) box(3.5, 0.02, 0.05, 0, 0.008, 0.5 + i * 0.82, M.dark, o);
    prism([[-1.75, -0.07], [1.75, -0.07], [1.75, -0.02], [-1.75, -0.02]], 4.88, 5.02, M.metal, { ...o, bevel: 0.01 }); cylinder(0.05, 3.5, 0, -0.05, 0.02, M.steel, 'x', { ...o, segments: 10 });
  }

  // MARK: Hover gear: arm hinged by the keel, V-shaped blade at its end
  for (const s of [1, -1]) {
    const q = s > 0 ? 'R' : 'L';
    const [hx, hy, hz] = [2.42, -3.24, 4.35], [fx, fy] = [5.35, -2.66];
    const arm = group(`Gear_${q}`, hx * s, hy, hz); arm.scale.x = s;
    const rel = (p, d = 0) => [p[0] - hx, p[1] - hy - d, p[2] - hz];
    const [a0, a1, a2, a3, a4, a5, a6] = ARM;
    const under = (list, d, m, away = true) => facets(list.map((f) => f.map((p) => rel(p, d))), m, { parent: arm, from: [1.4, 3, 0], away });
    const parts = [[a0, a1, a2, a6], [a2, a3, a4, a5, a6]];
    under(parts, 0.05, M.hull); under(parts, 0.018, M.dark, false); facets(ARM.map((p, i) => [rel(p, 0.05), rel(ARM[(i + 1) % 7], 0.05), rel(ARM[(i + 1) % 7], 0.018), rel(p, 0.018)]), M.dark, { parent: arm, from: rel([3.8, -2.95, 4.4]) });
    // Strut and ram on the upper side (inside the belly while folded).
    bar(rel([2.6, -3.1, 4.9]), rel([5.2, -2.55, 4.55]), 0.16, 0.14, M.metal, { parent: arm }); bar(rel([2.6, -3.1, 3.8]), rel([5.2, -2.55, 4.1]), 0.16, 0.14, M.metal, { parent: arm }); bar(rel([3.1, -2.92, 4.35]), rel([4.6, -2.62, 4.35]), 0.12, 0.12, M.steel, { parent: arm }); cylinder(0.09, 1.3, 0, 0, 0, M.metal, 'z', { parent: arm, segments: 12 }); cylinder(0.11, 0.75, ...rel([fx - 0.03, fy + 0.05, 4.32]), M.metal, 'z', { parent: arm, segments: 12 });

    const foot = group(`Foot_${q}`, fx - hx, fy - hy, 0, arm), B = (p, d = 0) => [p[0] - fx, p[1] - fy - d + 0.09, p[2] - hz];
    // Plan of the blade, tips cut on the slant.
    const out = [P.ni, P.vi, P.ai].map((p) => [p[0] - 0.05, p[1], p[2]]), inn = [lerp(P.gf, P.gv, 0.04), P.gv, lerp(P.gv, P.ga, 0.96)];
    out[0] = lerp(out[0], out[1], 0.02); out[2] = lerp(out[1], out[2], 0.97);
    for (const [i, j] of [[0, 1], [1, 2]]) {
      const [p, r, u, v] = [out[i], out[j], inn[j], inn[i]];
      facets([[p, r, u, v].map((c) => B(c, 0.09))], M.hull, { parent: foot, from: B([4.5, 3, 4.3]) });
      const mo = (c, w) => lerp(c, w, 0.3), top = [mo(p, v), mo(r, u), mo(u, r), mo(v, p)].map((c) => B(c, -0.12));
      facets([top], M.dark, { parent: foot, from: B([4.5, -8, 4.3]) }); facets([[B(p, 0.02), B(r, 0.02), top[1], top[0]], [B(v, 0.02), B(u, 0.02), top[2], top[3]]], M.dark, { parent: foot, from: B([5, -8, 4.3]) });
      facets([[B(p, 0.02), B(r, 0.02), B(r, 0.09), B(p, 0.09)]], M.dark, { parent: foot, from: B([4, -2.5, 4.3]) }); facets([[B(v, 0.02), B(u, 0.02), B(u, 0.09), B(v, 0.09)]], M.dark, { parent: foot, from: B([8, -2.5, i ? 0 : 9]) });
      const end = i ? [r, u, B(r), B(u), top[1], top[2]] : [p, v, B(p), B(v), top[0], top[3]]; facets([[B(end[0], 0.09), B(end[1], 0.09), end[5], end[4]]], M.pale, { parent: foot, from: B([5.5, -2.4, 4.3]) });
      // Cyan emitter along the outer edge.
      const e0 = B(lerp(p, r, i ? 0.06 : 0.02), 0.0), e1 = B(lerp(p, r, i ? 0.97 : 0.94), 0.0); bar([e0[0] + 0.02, e0[1], e0[2]], [e1[0] + 0.02, e1[1], e1[2]], 0.05, 0.035, M.hover, { parent: foot, bevel: 0.005 });
      // Triangular cells under the blade, eight a leg.
      const at = (t, c) => B(lerp(lerp(p, r, t), lerp(v, u, t), c), 0.09);
      for (let k = 0; k < 8; k++) {
        const t0 = 0.075 + k * 0.108, up = k % 2 ? 0.16 : 0.84, dn = 1 - up, w = 0.105;
        const tri3 = (m, d) => { const c = [at(t0, dn), at(t0 + w * 1.55, dn), at(t0 + w * 0.8, up)], mid = [0, 1, 2].map((h) => (c[0][h] + c[1][h] + c[2][h]) / 3); return c.map((q2) => lerp(q2, mid, m).map((h, y) => (y === 1 ? h - d : h))); };
        const [o1, o2, o3] = [tri3(0.12, 0.002), tri3(0.2, 0.045), tri3(0.38, 0.045)], i1 = tri3(0.46, 0.004);
        for (let h = 0; h < 3; h++) { const n = (h + 1) % 3; facets([[o1[h], o1[n], o2[n], o2[h]], [o2[h], o2[n], o3[n], o3[h]]], M.paint, { parent: foot, from: [o2[h][0], 3, o2[h][2]] }); }
        facets([i1], M.metal, { parent: foot, from: [0, 3, 0] });
      }
    }
    // Knuckle at the elbow.
    box(0.5, 0.18, 0.9, 0.2, 0.09, -0.03, M.metal, { parent: foot, bevel: 0.05 }); bar(B([5.6, -2.45, 4.3]), B([6.7, -2.32, 4.3]), 0.3, 0.1, M.paint, { parent: foot }); box(0.04, 0.05, 0.5, 0.47, 0.17, -0.03, M.red, { parent: foot });
  }

  const boxMap = (p, n) => { const [x, y, z] = n.map(Math.abs); return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 3.2); };
  return bake(THREE, root, {
    moving: ['RampDoor', 'Ramp', 'Ramp_Low', 'CargoRamp', 'Gear_R', 'Gear_L', 'Foot_R', 'Foot_L'],
    share: { Gear_L: 'Gear_R', Foot_L: 'Foot_R' },
    keep: (x, y, z) => (x > 4 && x < 6.7 && y > -2.3 && y < 0.1 && z > -3.7 && z < -0.5) || (y < -2.2 && y > -3.4 && Math.abs(x) > 2.3 && Math.abs(x) < 7.2 && z > -2.4 && z < 11.7) || (Math.abs(x) < 2 && y < -2.8 && z < -6),
    noShadow: ['Glass', 'Accent', 'Screen', 'NavWhite', 'EngineGlow', 'Warm', 'Hover'],
    maxEdge: 1.3,
    uv: (material, p, n) => {
      if (material.name !== 'Hull') return boxMap(p, n);
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      // Front lower band (missile tubes): one projection for both its triangles.
      if (p[2] > 6.6 && Math.abs(p[0]) > 3.4 && p[1] < -1.2 && up < -0.2 && n[2] / l > 0.3) return sheetSide(p[1], p[2]);
      if (up > 0.62) return sheetTop(p[0], p[2]);
      if (up < -0.62) return sheetBelow(p[0], p[2]);
      if (Math.abs(n[2] / l) > 0.86) return PLAIN;
      return sheetSide(p[1], p[2]);
    },
  });
}

/** Boarding door corners on the port flank: top front, top aft, bottom aft, bottom front. */
const DOOR = [[-0.15, -1.35], [-0.15, -3.5], [-2.1, -2.72], [-2.1, -0.78]].map(([y, z]) => [flankX(y, z), y, z]);
/** Gear arm, seen from below: inner edge at the keel, outer edge at the blade. */
const ARM = [[2.42, -3.26, 7.36], [2.42, -3.26, 1.74], [3.2, -3.13, 1.35], [5.05, -2.68, 3.0], [5.35, -2.66, 4.45], [4.92, -2.7, 5.84], [2.87, -3.12, 7.64]];
