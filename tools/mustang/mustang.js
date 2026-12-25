// Original Consolidated Outland Mustang (Alpha), modelled by hand from public reference views (above, below,
// port, front, rear and landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and
// textures are drawn here, without the maker's emblem or name.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 21.4 × 16.8 × 5.1 m in flight.
// Named nodes for the app: "Canopy" (hinged at the nose: +X lifts its rear), "Step" (boarding step under the
// port sill), "CargoArm" > "CargoRack" (two opposite turns lower the rack level), "CargoHatch",
// "Wing_R/L" (fold up once landed), "Gear_F/R/L" and "GearDoor_*". The "EngineGlow" material follows engine power.
//
// The same airframe gives the other versions (buildMustang*): Alpha Vindicator (white and orange), Beta (closed
// belly with its cabin module), Gamma and Omega (engine under the tail, a gun under each wing, no chin guns),
// Delta (chin guns, a gun and a rocket pod under each wing). Sponsors' logos and race numbers are left out.

import { detailKit, bake, curve, rounded, clamp } from '../asgard/detail.js';
import { panelTexture } from '../asgard/asgard.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// MARK: - Measures
// Points were read in pixels of the 1920 px wide views. The five cameras were solved together from 18 points seen
// in several views (focal length 6279 px, mean error about 3 px), so a pixel gives metres once its depth is known.
const F = 6279;
/** [x, z] of a pixel seen from above, for a point at height y. */
const above = (u, v, y) => { const s = F / (103.19 - y); return [(v - 540) / s - 0.04, (960 - u) / s - 0.42]; };
/** [x, z] of a pixel seen from below (port side at the top). */
const under = (u, v, y) => { const s = F / (109.09 + y); return [(540 - v) / s - 0.07, (960 - u) / s + 0.18]; };
/** [y, z] of a pixel seen from port, for a point x metres off the axis. */
const port = (u, v, x) => { const s = F / (80.22 - x); return [(540 - v) / s - 0.05, (960 - u) / s - 0.01]; };

// MARK: - Markings: one drawn sheet, half the ship from above, half from below, and its port side

const SHEET = 2048;
const KZ = 99, KX = 82, KY = 96, NOSE = 9.8; // pixels a metre
const ROW = { top: 4, below: 710, side: 1420 };
const along = (z) => (NOSE - z) * KZ;
const sheetTop = (x, z) => [along(z) / SHEET, 1 - (ROW.top + Math.abs(x) * KX) / SHEET];
const sheetBelow = (x, z) => [along(z) / SHEET, 1 - (ROW.below + Math.abs(x) * KX) / SHEET];
const sheetSide = (y, z) => [along(z) / SHEET, 1 - (ROW.side + (2.75 - y) * KY) / SHEET];
const PLAIN = [2036 / SHEET, 1 - 2036 / SHEET];

const GREY = '#8b8c89', LIGHT = '#a1a29e', MID = '#787976', DARK = '#5c5e5d', COAL = '#2b2d2f', BONE = '#b9b3a4', RED = '#8e2322';

/** Colours of the versions; EDGE is the front edge of the wings, fins and intakes, RED the tips. */
const ALPHA = { GREY, LIGHT, MID, DARK, COAL, EDGE: COAL, BONE, RED, paint: 0x50514f, cap: 0x3b3c37, hull: 0xb6b6b6 };
const LIVERY = {
  alpha: ALPHA,
  vindicator: { ...ALPHA, GREY: '#c2c3c1', LIGHT: '#d0d1ce', MID: '#a4a6a5', DARK: '#707374', EDGE: '#2b2d2f', RED: '#d2801c', paint: 0x3c3e40, cap: 0x313335, hull: 0xd4d4d4, band: '#d2801c', tail: '#424446', wing: '#3b3d3f', chin: '#3f4143' },
  beta: { ...ALPHA, GREY: '#526a7a', LIGHT: '#5d7687', MID: '#465b69', DARK: '#2f3b44', EDGE: '#25292c', RED: '#d2801c', paint: 0x3a4a55, cap: 0x2f3438, hull: 0xb6b6b6, band: '#d2801c', tail: '#d2801c', wing: '#2b2f31', pod: 0x1f2225 },
  gamma: { ...ALPHA, GREY: '#5a666b', LIGHT: '#667377', MID: '#4c565b', DARK: '#333c40', EDGE: '#1f56b0', RED: '#3b4448', paint: 0x3b454a, cap: 0x1b4187, hull: 0xb6b6b6, tail: '#26292c', wing: '#1b3468', pod: 0x1c1f22 },
  delta: { ...ALPHA, GREY: '#5c7040', LIGHT: '#667b48', MID: '#4e6037', DARK: '#3d4d2e', EDGE: '#6f8352', RED: '#c8932c', paint: 0x40502c, cap: 0x4f6138, hull: 0xb0b0b0, tail: '#37532d', wing: '#37532d', pod: 0x47592f },
  omega: { ...ALPHA, GREY: '#b81c1e', LIGHT: '#c22022', MID: '#9c1719', DARK: '#4c1c1e', EDGE: '#2e3032', RED: '#3a3c3e', paint: 0x2c2e30, cap: 0x26282a, hull: 0xbcbcbc, tail: '#3a3c3e', wing: '#3a3c3e', lip: '#3a3c3e', pod: 0x17191b },
};

/** Lines drawn on the sheet, kept to be cut in relief too: {view, on, width, p: [[x, y or z…]]} in metres. */
function hullSheet(THREE, relief, livery) {
  const { GREY, LIGHT, MID, DARK, COAL, EDGE, BONE, RED, band, tail, wing, chin, lip } = livery;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(11);
  g.fillStyle = GREY;
  g.fillRect(0, 0, SHEET, SHEET);
  // Maps from the pixels (X, Y) of an enlarged crop of a view to the sheet: crop corner (u0, v0), zoom k, depth.
  const T = (y, u0, v0, k) => (X, Y) => { const [x, z] = above(u0 + X / k, v0 + Y / k, y); return [along(z), ROW.top + x * KX]; };
  const B = (y, u0, v0, k) => (X, Y) => { const [x, z] = under(u0 + X / k, v0 + Y / k, y); return [along(z), ROW.below + x * KX]; };
  const P = (x, u0, v0, k) => (X, Y) => { const [y, z] = port(u0 + X / k, v0 + Y / k, x); return [along(z), ROW.side + (2.75 - y) * KY]; };
  let map, on = null; // `on`: the part the lines being drawn belong to
  const path = (p, close) => {
    g.beginPath();
    p.forEach(([x, y], i) => { const q = map(x, y); if (i) g.lineTo(...q); else g.moveTo(...q); });
    if (close) g.closePath();
  };
  const fill = (color, ...p) => { path(p, true); g.fillStyle = color; g.fill(); };
  const line = (color, width, ...p) => { path(p); g.strokeStyle = color; g.lineWidth = width; g.stroke(); };
  /** Panel gap with the pale edge that catches light. */
  const seam = (...p) => {
    g.save(); g.translate(0.9, 1);
    line('rgba(214,216,210,0.45)', 0.8, ...p);
    g.restore();
    line('rgba(24,25,26,0.85)', 1.6, ...p);
    keep(0.016, p);
  };
  const keep = (width, p) => {
    if (!on) return;
    const q = p.map(([x, y]) => map(x, y)), view = q[0][1] < ROW.below - 1 ? 'top' : q[0][1] < ROW.side - 1 ? 'below' : 'side';
    relief.push({ view, on, width, p: q.map(([x, y]) => [view === 'side' ? 2.75 - (y - ROW.side) / KY : (y - ROW[view]) / KX, NOSE - x / KZ]) });
  };
  const loop = (...p) => seam(...p, p[0]);
  const dash = (...p) => { line('rgba(30,31,32,0.8)', 2.6, ...p); keep(0.03, p); };
  const wear = (n, y0, y1) => {
    for (let i = 0; i < n; i++) {
      const w = 30 + rnd() * 160, h = 12 + rnd() * 60;
      g.fillStyle = rnd() < 0.55 ? `rgba(25,26,28,${0.02 + rnd() * 0.05})` : `rgba(235,235,228,${0.02 + rnd() * 0.05})`;
      g.fillRect(rnd() * SHEET - 40, y0 + rnd() * (y1 - y0 - h), w, h);
    }
    for (let i = 0; i < n * 2; i++) {
      const x = rnd() * SHEET, y = y0 + rnd() * (y1 - y0);
      g.strokeStyle = `rgba(235,235,228,${0.06 + rnd() * 0.12})`; g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + rnd() * 34, y + (rnd() - 0.5) * 3); g.stroke();
    }
  };
  const clip = (row, h, draw) => { g.save(); g.beginPath(); g.rect(0, row, SHEET, h); g.clip(); draw(); g.restore(); };

  /** Broad colour areas of a version, over the panels (their gaps are also cut in relief): [z, x or y] in metres. */
  const area = (view, color, ...p) => {
    if (!color) return;
    on = null;
    map = (z, a) => [along(z), view === 'side' ? ROW.side + (2.75 - a) * KY : ROW[view] + a * KX];
    fill(color, ...p); line('rgba(24,25,26,0.6)', 1.2, ...p, p[0]);
  };
  const wingArea = (view) => area(view, wing, [2.57, 7.2], [2.1, 6.8], [1.95, 6.4], [1.6, 6.35], [1.4, 5.5], [0.75, 5.2], [0.4, 4.8], [-1.2, 4.5], [-2.4, 4.0], [-4.2, 4.0], [-4.2, 8.6], [2.9, 8.6], [2.1, 7.75]);

  // Seen from above.
  clip(0, 706, () => {
    wear(120, 0, 706);
    // Fuselage (enlarged crop of 350…1110, then 1050…1610).
    on = 'body'; map = T(0.7, 350, 520, 2.368);
    fill(LIGHT, [600, 230], [720, 243], [800, 300], [700, 300]);
    seam([830, 290], [960, 250], [1120, 187], [1390, 190]); seam([850, 308], [970, 270], [1180, 190], [1400, 188], [1800, 105]);
    seam([895, 362], [990, 330], [1115, 290], [1165, 262], [1230, 208], [1385, 190]);
    seam([1010, 115], [1140, 143], [1168, 144], [1202, 168], [1210, 116], [1290, 112], [1400, 140], [1800, 85]);
    fill(COAL, [830, 292], [900, 262], [975, 243], [1105, 187], [1165, 184], [1110, 200], [985, 255], [900, 282]);
    fill(COAL, [1640, 125], [1690, 108], [1800, 104], [1800, 122]); fill(COAL, [1240, 208], [1262, 210], [1240, 228], [1206, 226]);
    fill(COAL, [820, 240], [868, 236], [872, 262], [848, 276], [822, 262]); dash([1040, 135], [1056, 140]);
    on = 'body'; map = T(0.7, 1050, 520, 3.214);
    fill(COAL, [0, 172], [80, 150], [290, 140], [130, 168], [0, 182]); fill(COAL, [120, 250], [400, 252], [440, 228], [680, 213], [780, 270], [700, 240], [400, 256]);
    seam([0, 270], [100, 258], [310, 192], [390, 188], [415, 175], [680, 162], [570, 140], [280, 140]);
    seam([700, 226], [845, 203], [920, 135], [1000, 133], [1075, 116]); seam([285, 0], [285, 120], [0, 132]); seam([460, 155], [540, 152]);
    // Engine bodies.
    on = 'nac'; map = T(2, 350, 520, 2.368);
    fill(LIGHT, [1010, 390], [1500, 290], [1710, 498], [1075, 512]); fill(EDGE, [930, 382], [1012, 366], [1075, 520], [1000, 520]);
    seam([1024, 397], [1110, 383], [1146, 402], [1312, 376]); seam([1270, 322], [1425, 508]); seam([1330, 322], [1475, 496]);
    seam([1366, 370], [1402, 362], [1420, 334], [1690, 297], [1720, 328], [1745, 290], [1765, 288], [1800, 322]);
    dash([1120, 446], [1142, 410]); dash([1665, 410], [1708, 346]); loop([1465, 345], [1505, 336], [1510, 358], [1470, 370]);
    on = 'nac'; map = T(2, 1050, 520, 3.214);
    seam([0, 408], [42, 403], [88, 446], [120, 394], [145, 391], [190, 434], [220, 384], [250, 380], [610, 660], [680, 696]);
    seam([330, 310], [380, 325], [555, 484], [655, 486], [780, 650]); seam([370, 305], [570, 460], [665, 460], [780, 612]);
    seam([752, 620], [968, 608], [1000, 566], [1045, 602], [1160, 596]); dash([14, 552], [70, 470]); dash([784, 603], [828, 545]); dash([245, 372], [252, 364]);
    fill(BONE, [1082, 420], [1650, 437], [1740, 620], [1700, 640], [1190, 650]);
    fill('#8b8262', [1096, 452], [1420, 455], [1470, 490], [1496, 575], [1470, 596], [1170, 598]);
    loop([1096, 452], [1420, 455], [1470, 490], [1496, 575], [1470, 596], [1170, 598]);
    seam([1082, 420], [1190, 650]); seam([1550, 435], [1655, 636]); dash([1462, 471], [1550, 471]); dash([1503, 568], [1598, 570]);
    fill('#e07a28', [1518, 612], [1577, 612], [1577, 632], [1518, 632]);
    for (const [a, b] of [[241, 393], [758, 662], [1037, 616], [580, 420], [685, 431]]) fill('#a33c36', [a - 5, b - 4], [a + 6, b], [a - 5, b + 5]);
    // Tail fins.
    on = 'fin'; map = T(1.8, 1050, 520, 3.214);
    fill(LIGHT, [750, 730], [800, 712], [1122, 698], [1535, 1302], [1440, 1300], [990, 850], [835, 810]);
    fill(EDGE, [835, 812], [990, 850], [1445, 1320], [1400, 1322]); fill(RED, [1396, 1320], [1540, 1320], [1575, 1356], [1420, 1356]);
    seam([992, 850], [1446, 1320]); seam([970, 787], [1155, 768]); seam([1130, 918], [1305, 1118], [1385, 1114]); seam([1090, 920], [1240, 908]); dash([915, 752], [948, 772]);
    // Wings.
    on = 'wing'; map = T(-1.1, 660, 740, 3.83);
    fill(LIGHT, [610, 100], [1760, 130], [1680, 235], [610, 155]); seam([690, 135], [1350, 185], [1410, 128]); for (const x of [1090, 1145, 1322, 1375]) seam([x, 108], [x, 180]);
    seam([610, 150], [1660, 228]); loop([1535, 145], [1635, 148], [1635, 182], [1535, 180]);
    fill(EDGE, [575, 150], [665, 155], [545, 362], [340, 700], [240, 760], [160, 856], [40, 900]);
    fill(RED, [40, 920], [100, 850], [160, 857], [153, 878], [165, 915], [275, 975], [355, 1020], [435, 1045], [435, 1090], [350, 1080]);
    seam([160, 857], [153, 878], [165, 915], [275, 975], [355, 1020], [435, 1045]);
    fill(MID, [935, 400], [1000, 315], [1290, 262], [1600, 285], [1255, 295], [860, 655], [795, 765], [785, 660], [925, 440]);
    seam([1010, 210], [1600, 257]); loop([1260, 292], [1425, 305], [1580, 285], [930, 720], [905, 660], [860, 655]); seam([915, 664], [650, 888], [750, 904]);
    seam([1455, 372], [1385, 382], [990, 665]); seam([685, 175], [940, 200], [945, 210], [895, 230], [765, 385]); seam([810, 330], [990, 340], [935, 410], [790, 660], [797, 765]);
    seam([735, 430], [720, 460], [600, 605], [550, 650], [540, 690], [400, 840], [370, 860], [275, 975]); seam([600, 890], [470, 930], [415, 950], [355, 1015]);
    for (const [x, y] of [[685, 575], [605, 680], [575, 780], [513, 855]]) loop([x - 22, y - 10], [x - 8, y - 20], [x + 14, y - 16], [x + 70, y + 98], [x + 58, y + 113], [x + 34, y + 110]);
    dash([335, 948], [349, 980]); dash([352, 922], [368, 957]); dash([688, 188], [712, 235]); dash([1020, 330], [1068, 378]);
    for (const [a, b] of [[604, 354], [664, 361], [602, 416], [663, 424], [980, 291], [1302, 276], [408, 823], [400, 932], [806, 665]]) fill('#a3524c', [a - 5, b - 4], [a + 5, b], [a - 5, b + 4]);
    seam([635, 1070], [705, 1040], [1360, 1140], [1590, 1165]); fill('#1b1c1d', [435, 1040], [600, 1050], [600, 1085], [435, 1075]);
    area('top', tail, [-3.7, 1.0], [-3.7, 1.35], [-4.9, 2.1], [-5.3, 2.25], [-5.9, 3.3], [-6.9, 3.3], [-7.05, 1.0]);
    area('top', band, [1.9, 3.2], [0.2, 3.32], [-2.8, 3.3], [-5.9, 3.12], [-7.2, 3.1], [-7.2, 3.28], [-5.7, 3.36], [-4.6, 3.9], [1.9, 3.9]);
    wingArea('top');
  });

  // Seen from below.
  clip(706, 706, () => {
    wear(120, 706, 1412);
    on = 'body'; map = B(-1.9, 400, 300, 3);
    fill(LIGHT, [388, 672], [708, 645], [708, 780], [388, 780]);
    fill(MID, [300, 600], [560, 556], [900, 520], [1200, 495], [1400, 495], [1660, 610], [1430, 575], [1220, 560], [780, 535], [310, 660]);
    seam([310, 655], [540, 636], [690, 602], [830, 605], [1010, 535], [1125, 533], [1225, 553], [1265, 535], [1390, 528], [1650, 612]);
    loop([388, 672], [708, 645], [708, 780], [388, 780]); loop([330, 682], [372, 682], [372, 746], [330, 746]);
    seam([835, 646], [835, 780]); seam([880, 620], [880, 780]); loop([830, 655], [855, 648], [860, 780], [830, 780]);
    fill(BONE, [890, 602], [1080, 605], [1150, 572], [1200, 582], [1075, 622], [905, 615]); seam([1115, 626], [1180, 632], [1300, 700], [1310, 780]);
    loop([1378, 665], [1400, 645], [1590, 630], [1622, 670], [1618, 780], [1385, 780]); loop([1475, 660], [1580, 655], [1610, 690], [1590, 760], [1475, 760]);
    fill(LIGHT, [1425, 498], [1735, 498], [1735, 780], [1670, 780], [1660, 605], [1520, 545]); fill('#d5d0c2', [1660, 498], [1708, 498], [1708, 780], [1672, 780], [1668, 600]);
    loop([1580, 510], [1640, 508], [1640, 555], [1590, 540]); fill('#a4553a', [1445, 530], [1500, 545], [1455, 548]);
    // Chines.
    on = 'body'; map = B(-0.9, 400, 300, 3);
    fill(DARK, [768, 545], [800, 490], [940, 440], [1030, 415], [980, 440], [850, 478]); seam([850, 540], [850, 500], [1140, 410]);
    fill(COAL, [1130, 440], [1230, 350], [1360, 355], [1190, 440]); fill('#a89b6d', [1220, 408], [1270, 390], [1262, 410], [1230, 420]);
    fill(COAL, [1270, 465], [1340, 430], [1425, 470]); seam([835, 520], [1100, 482], [1200, 440], [1380, 365], [1700, 470]); fill(DARK, [1515, 395], [1560, 385], [1740, 485], [1690, 490]);
    // Tail plate.
    on = null; map = B(0, 960, 300, 2.857);
    fill(DARK, [1005, 545], [1210, 555], [1235, 640], [1235, 742], [1005, 742]); fill(BONE, [1008, 565], [1090, 605], [1070, 612], [1008, 600]); seam([1010, 655], [1045, 680], [1045, 710], [1010, 725]); seam([1085, 612], [1210, 610]);
    // Engine bodies.
    on = 'nac'; map = B(-0.8, 960, 300, 2.857);
    fill(LIGHT, [-300, 90], [360, 130], [350, 385], [-300, 330]); fill(MID, [360, 130], [580, 150], [660, 230], [600, 350], [350, 385]);
    seam([-100, 175], [235, 178], [250, 202], [295, 178], [560, 176]); seam([0, 288], [155, 280], [182, 306], [235, 290], [285, 295], [325, 270]); seam([580, 130], [660, 230], [615, 355], [570, 370]);
    dash([218, 250], [242, 214]); dash([465, 264], [488, 236]); dash([675, 284], [690, 272]); dash([720, 251], [765, 260]); dash([795, 258], [815, 282]);
    on = 'nac'; map = B(0.2, 960, 300, 2.857);
    seam([545, 333], [760, 322], [782, 300], [805, 332], [910, 322], [995, 198], [1090, 206]); loop([1040, 237], [1125, 240], [1100, 280], [1020, 278]);
    // Louvres, dark steel and the pale end plate.
    on = null; map = B(1, 960, 300, 2.857);
    fill('#1d1f21', [1160, 178], [1310, 168], [1420, 192], [1370, 330], [1260, 345], [1070, 342]); fill(DARK, [1420, 170], [1540, 175], [1450, 385], [1270, 360], [1370, 330]);
    fill('#8b8262', [1550, 175], [1745, 178], [1650, 392], [1445, 400]); line(BONE, 5, [1550, 172], [1748, 180], [1650, 390], [1440, 400]); for (const y of [218, 252, 282, 315, 350]) dash([1530 + (350 - y) * 0.4, y], [1580 + (350 - y) * 0.4, y]);
    // Wings.
    on = 'wing'; map = (X, Y) => { const [x, z] = under(X, Y, -1.1); return [along(z), ROW.below + x * KX]; };
    fill(EDGE, [845, 340], [890, 325], [770, 150], [742, 120], [700, 100]); fill(RED, [700, 112], [735, 126], [742, 118], [790, 76], [812, 66], [812, 40], [700, 90]);
    fill(MID, [935, 245], [1010, 300], [1140, 335], [1050, 275], [905, 115], [890, 160], [930, 210]);
    seam([845, 312], [1145, 318]); seam([742, 118], [775, 150], [880, 318]); seam([905, 170], [935, 185], [1010, 270], [1030, 278]); seam([880, 110], [1100, 285], [960, 300]); seam([930, 185], [890, 215], [935, 270]);
    loop([800, 118], [806, 122], [816, 118], [824, 86], [814, 82]); loop([820, 140], [826, 143], [836, 139], [842, 108], [834, 104]); fill('#1b1c1d', [810, 56], [850, 56], [850, 74], [810, 74]);
    // Tail fins.
    on = 'fin'; map = (X, Y) => { const [x, z] = under(X, Y, 1.9); return [along(z), ROW.below + x * KX]; };
    fill(EDGE, [1300, 335], [1345, 305], [1470, 183], [1480, 183], [1370, 300]); fill(RED, [1465, 185], [1525, 185], [1525, 165], [1465, 165]); seam([1345, 305], [1480, 185]); seam([1370, 300], [1425, 308]);
    wingArea('below');
    area('below', chin, [9.3, 0], [9.3, 0.4], [6.5, 0.64], [4.8, 0.74], [2.6, 0.98], [0.6, 0.8], [0.1, 0.5], [0.1, 0]);
    area('below', band, [2.1, 1.9], [2.1, 3.6], [1.1, 3.6], [1.1, 1.9]);
  });

  // Seen from port.
  clip(1412, 636, () => {
    g.fillStyle = GREY; g.fillRect(0, 1412, SHEET, 636);
    wear(110, 1412, 2040);
    // Nose and cheeks.
    on = 'body'; map = P(0.9, 190, 330, 2.195);
    fill(LIGHT, [120, 690], [540, 672], [900, 690], [1050, 720], [980, 780], [870, 830], [440, 795], [190, 780]);
    seam([150, 690], [545, 672], [760, 680]); seam([110, 735], [190, 745], [240, 712], [150, 690]); seam([360, 685], [355, 725], [430, 700], [440, 680]); seam([360, 725], [620, 738], [780, 742], [1040, 722]);
    fill(COAL, [620, 738], [780, 742], [765, 754], [640, 752]); seam([830, 712], [710, 770], [672, 808]); seam([710, 770], [830, 806], [930, 768]); seam([395, 700], [390, 795]); seam([555, 684], [600, 698], [830, 710]);
    fill(DARK, [745, 700], [800, 655], [990, 625], [1050, 650], [950, 670], [840, 702]); loop([245, 740], [295, 740], [295, 752], [250, 752]);
    fill(LIGHT, [545, 600], [680, 560], [1060, 490], [1160, 480], [1140, 580], [960, 615], [685, 670]);
    seam([600, 590], [690, 672], [820, 655], [945, 625], [965, 605], [1010, 555], [1060, 490]); seam([1085, 490], [1160, 610]); dash([797, 600], [822, 612]);
    fill(DARK, [545, 600], [605, 590], [695, 672], [680, 672]);
    fill('#1f2122', [1022, 634], [1042, 592], [1090, 573], [1135, 604]);
    // Upper shoulders.
    seam([770, 510], [990, 410], [1050, 350], [1180, 290]); fill(COAL, [990, 405], [1185, 330], [1180, 345], [1000, 415]); fill(COAL, [920, 430], [1010, 440], [980, 460], [915, 475]);
    fill(COAL, [1010, 345], [1065, 330], [1068, 350], [1010, 368]); seam([780, 500], [890, 460], [1030, 440]);
    // Rear fuselage flank.
    on = null; map = P(1.6, 1000, 320, 2.143);
    seam([520, 540], [650, 500], [735, 400]); seam([520, 435], [600, 445], [740, 400]); seam([0, 700], [50, 725], [460, 610], [700, 545]); fill(MID, [440, 590], [860, 490], [910, 485], [780, 540], [420, 640]);
    // Engine body.
    on = 'nac'; map = P(3.1, 190, 330, 2.195);
    fill(EDGE, [1150, 205], [1298, 175], [1430, 430], [1240, 445]); fill(LIGHT, [1300, 178], [1800, 80], [1800, 260], [1610, 200], [1460, 215], [1340, 240]);
    fill(DARK, [1340, 240], [1465, 218], [1610, 200], [1800, 262], [1800, 330], [1740, 335], [1640, 435], [1430, 425]);
    seam([1300, 178], [1430, 428]); seam([1340, 240], [1460, 217], [1410, 272], [1360, 285]); seam([1460, 217], [1608, 198], [1800, 260]); seam([1410, 387], [1615, 380], [1640, 352], [1740, 334]);
    line('#d8d9d4', 2, [1262, 277], [1350, 302], [1302, 354]); dash([1610, 155], [1636, 176]); dash([1606, 362], [1614, 370]); fill('#16181a', [1645, 438], [1740, 345], [1800, 340], [1800, 440]);
    on = 'nac'; map = P(3.1, 1000, 320, 2.143);
    fill(LIGHT, [0, 105], [300, 55], [770, 75], [835, 130], [660, 245], [430, 240], [215, 300], [125, 310], [0, 270]);
    fill('#16181a', [0, 355], [340, 330], [360, 350], [285, 420], [0, 430]); fill('#16181a', [480, 312], [620, 290], [700, 235], [815, 170], [1040, 172], [980, 205], [880, 215], [700, 225], [600, 305]);
    fill('#16181a', [1235, 180], [1440, 170], [1490, 200], [1240, 205]); fill(COAL, [1490, 172], [1680, 172], [1690, 180], [1540, 180], [1510, 200]);
    seam([0, 122], [240, 105], [260, 85], [335, 98], [345, 120]); seam([0, 270], [125, 310], [210, 298], [245, 272], [640, 232], [690, 225], [835, 130], [775, 75]); seam([600, 290], [690, 235]);
    seam([0, 352], [340, 325]); seam([420, 325], [400, 340], [425, 350], [650, 330], [670, 348], [695, 330], [870, 318]); seam([818, 255], [935, 357]); seam([845, 238], [935, 270], [1270, 212], [1490, 212]); seam([870, 290], [1270, 262], [1285, 240], [1355, 294], [1540, 265], [1490, 200]);
    seam([300, 425], [860, 388], [940, 356], [1200, 310]); seam([430, 160], [410, 210], [440, 245], [525, 237]);
    fill('#4c4e4e', [190, 150], [330, 118], [400, 210], [235, 228], [215, 200], [270, 180], [200, 178]); fill('#141618', [325, 128], [345, 122], [410, 208], [388, 212]);
    for (const [a, b, c, d] of [[503, 127, 530, 140], [505, 163, 530, 151], [562, 146, 633, 147], [657, 120, 677, 98], [658, 173, 680, 191], [906, 107, 945, 131], [576, 388, 603, 347], [1015, 122, 1017, 126]]) dash([a, b], [c, d]);
    fill(BONE, [1440, 140], [1490, 200], [1530, 270], [1760, 250], [1760, 130], [1500, 125]); seam([1440, 138], [1530, 270]); seam([1450, 152], [1760, 158]); seam([1680, 128], [1695, 158]); loop([1550, 192], [1600, 190], [1607, 200], [1600, 206], [1553, 206]);
    fill('#d43a26', [1575, 123], [1607, 123], [1607, 130], [1575, 130]);
    for (const [a, b] of [[298, 100], [785, 119], [403, 243], [788, 252], [875, 331]]) fill('#a3524c', [a - 4, b - 4], [a + 5, b], [a - 4, b + 4]);
    area('side', tail, [-4.9, 2.4], [-4.9, 1.8], [-6.2, 1.5], [-9.4, 1.55], [-9.4, 2.4]);
    area('side', band, [2.05, 1.25], [1.4, 1.36], [-0.2, 1.08], [-0.95, 1.42], [-5.1, 1.55], [-6.2, 1.5], [-9.1, 1.35], [-9.1, 0.95], [-4.8, 0.6], [-2.9, 0.6], [0.1, 0.58], [0.9, 0.12], [1.6, 0.28]);
    area('side', lip, [2.6, 2.4], [0.9, 1.75], [0.35, 1.1], [0.9, 0.2], [2.2, -0.3], [2.9, 0]);
    area('side', chin, [9.6, -1.35], [6.9, -1.42], [5.0, -1.78], [3.2, -1.86], [3.2, -2.4], [9.6, -2.4]);
  });
  g.fillStyle = GREY;
  g.fillRect(2020, 2020, 28, 28);

  on = null;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// MARK: - The ship

/** Rotations of the retractable parts at rest (stowed), in degrees; the .json turns them back. */
const STOW = { main: 112, nose: 92 };
const RAD = Math.PI / 180;

export const buildMustangVindicator = (THREE) => buildMustang(THREE, 'vindicator');
export const buildMustangBeta = (THREE) => buildMustang(THREE, 'beta');
export const buildMustangGamma = (THREE) => buildMustang(THREE, 'gamma');
export const buildMustangDelta = (THREE) => buildMustang(THREE, 'delta');
export const buildMustangOmega = (THREE) => buildMustang(THREE, 'omega');

export function buildMustang(THREE, version = 'alpha') {
  const livery = LIVERY[version];
  const racer = version === 'gamma' || version === 'omega', delta = version === 'delta', cargo = !livery.pod;
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.25, roughness: 0.55, ...extra });
  const relief = [];
  const M = {
    hull: mat('Hull', livery.hull, { map: hullSheet(THREE, relief, livery), metalness: 0.2, roughness: 0.52 }),
    paint: mat('Paint', livery.paint, { map: panels, metalness: 0.2, roughness: 0.52 }),
    cap: mat('Cap', livery.cap, { map: panels, metalness: 0.3, roughness: 0.5 }),
    dark: mat('Dark', 0x26282a, { map: panels, metalness: 0.35, roughness: 0.55 }),
    gap: mat('Gap', 0x17181a, { metalness: 0.2, roughness: 0.8 }),
    black: mat('Black', 0x0f1012, { metalness: 0.4, roughness: 0.6 }),
    steel: mat('Steel', 0x8a8c8e, { metalness: 0.8, roughness: 0.36 }),
    white: mat('White', 0x9a9b98, { metalness: 0.25, roughness: 0.5 }),
    bone: mat('Bone', 0x7d776a, { metalness: 0.3, roughness: 0.5 }),
    olive: mat('Olive', 0x4d472f, { metalness: 0.4, roughness: 0.5 }),
    orange: mat('Orange', 0xb8540e, { roughness: 0.55 }),
    cabin: mat('Cabin', 0x59626b, { map: panels, metalness: 0.2, roughness: 0.6 }),
    seat: mat('Seat', 0x23262a, { metalness: 0.05, roughness: 0.85 }),
    rubber: mat('Rubber', 0x141414, { metalness: 0, roughness: 0.9 }),
    red: mat('Red', 0x6f1413, { roughness: 0.55 }),
    glass: mat('Glass', 0x18313f, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
    screen: mat('Screen', 0x3aa4d8, { emissive: 0x1f86c4, emissiveIntensity: 1 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xe8f1f5, emissiveIntensity: 1.3 }),
    strip: mat('Accent', 0xa9d6e6, { emissive: 0x8cc8dc, emissiveIntensity: 0.7 }),
    glow: mat('EngineGlow', 0x8cc8ff, { emissive: 0x2f8dff, emissiveIntensity: 2 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
  };
  M.scoop = version === 'alpha' ? M.paint : mat('Scoop', new THREE.Color(livery.MID).multiplyScalar(0.7), { metalness: 0.2, roughness: 0.52 });
  if (livery.pod) M.pod = mat('Pod', livery.pod, { map: panels, metalness: 0.35, roughness: 0.42 });
  const root = new THREE.Group();
  root.name = version === 'alpha' ? 'Mustang' : `Mustang_${version}`;
  const { soup, shell, skin, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  /** Builds the port side, then the same mirrored to starboard. */
  const both = (build, parent = root) => {
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      g.scale.x = s;
      parent.add(g);
      build(g, s);
    }
  };
  const whole = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])];
  /** Strip of quads between two lines of points, facing `toward`. */
  const ribbon = (a, b, material, toward, options = {}) => {
    const tris = [];
    const t = new THREE.Vector3(...toward);
    for (let i = 0; i + 1 < a.length; i++) {
      for (const f of [[a[i], b[i], b[i + 1]], [a[i], b[i + 1], a[i + 1]]]) {
        const [p, q, r] = f.map((v) => new THREE.Vector3(...v));
        const c = p.clone().add(q).add(r).divideScalar(3);
        const n = q.sub(p).cross(r.sub(p));
        if (n.dot(t.clone().sub(c)) < 0 !== !!options.away) f.reverse();
        tris.push(f);
      }
    }
    return soup(tris, material, undefined, options.parent, options.crease ?? 30);
  };
  /** Tube through points. */
  const tube = (points, r, material, options = {}) => { for (let i = 0; i + 1 < points.length; i++) bar(points[i], points[i + 1], r * 2, r * 2, material, options); };

  // Surfaces that details are laid on (port side, ship axes) and the group each part hangs from.
  const skinOf = { body: [], nac: [], wing: [], fin: [] };
  const ray = new THREE.Raycaster();
  /** First hit on a part from a point along a direction: {p, n}, or null. */
  const hit = (on, from, dir) => {
    for (const m of skinOf[on]) m.updateWorldMatrix(true, false);
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize());
    const h = ray.intersectObjects(skinOf[on], false)[0];
    return h ? { p: h.point, n: h.face.normal.clone() } : null;
  };
  /** Box laid flush on a surface, w across and l along the ship, h proud, on both sides of the ship. */
  const lay = (on, from, dir, w, l, h, material, { turn = 0, lift = 0 } = {}) => {
    const q = hit(on, from, dir);
    if (!q) return;
    const z = new THREE.Vector3(0, 0, 1).addScaledVector(q.n, -q.n.z).normalize(), x = new THREE.Vector3().crossVectors(q.n, z);
    both((g) => {
      const m = box(w, h, l, 0, 0, 0, material, { parent: g });
      m.position.copy(q.p).addScaledVector(q.n, h * 0.3 + lift);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, q.n, z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn));
    });
  };

  // MARK: Fuselage
  // Edge of the cockpit opening: the sill along the nose, then up around the cabin.
  const rimX = curve([[8.95, 0.3], [8.5, 0.5], [7.9, 0.66], [7.2, 0.8], [6.72, 0.88], [6.5, 0.94], [6, 1.08], [5.4, 1.21], [4.6, 1.3], [4.15, 1.12], [3.75, 0.82], [3.4, 0.6]]);
  const rimY = curve([[8.95, -1.42], [8.5, -1.36], [7.5, -1.3], [6.78, -1.24], [6.5, -0.92], [6, -0.44], [5.4, -0.02], [4.6, 0.36], [4.15, 0.66], [3.75, 0.92], [3.4, 1.06]]);
  const chineX = curve([[6.55, 0.98], [5.8, 1.26], [4.5, 1.76], [3.05, 2.24], [1.5, 2.1], [-1, 1.8], [-3.5, 1.42], [-5.5, 1.08], [-7.1, 0.78]]);
  const chineY = curve([[6.55, -0.86], [5.8, -0.68], [4.5, -0.43], [3.05, -0.15], [1.5, 0.05], [-1, 0.28], [-3.5, 0.5], [-5.5, 0.58], [-7.1, 0.52]]);
  const lowX = curve([[6.55, 0.98], [5.8, 1.24], [4.8, 1.55], [4, 1.85], [3, 2.14], [1.5, 2.1], [0, 1.95], [-1, 1.78], [-3.5, 1.45], [-5.5, 1.1], [-7.1, 0.78]]);
  const lowY = curve([[6.55, -1.02], [5.8, -1.25], [4.8, -1.15], [4, -0.95], [3, -0.72], [1.5, -0.8], [0, -1.1], [-1, -1.02], [-3.5, -0.25], [-5.5, 0.18], [-7.1, 0.36]]);
  const keelX = curve([[9.2, 0.24], [8.4, 0.36], [6.5, 0.56], [4.8, 0.68], [3, 0.82], [1.5, 1.02], [-0.4, 1.2], [-3.4, 1.05], [-6, 0.82], [-7.1, 0.6]]);
  const keelY = curve([[9.2, -1.62], [8.6, -1.82], [7.3, -2.0], [6, -2.1], [4.8, -2.2], [3.4, -2.17], [1.5, -2.02], [-0.4, -1.8], [-3.4, -0.9], [-6, -0.1], [-7.1, 0.22]]);
  const hipX = curve([[9.2, 0.34], [8.2, 0.68], [6.7, 0.97], [5, 1.12], [3.5, 1.35], [2, 1.6], [0, 1.78], [-1, 1.7], [-3.5, 1.36], [-6, 0.98], [-7.1, 0.72]]);
  const hipY = curve([[9.2, -1.5], [8.2, -1.6], [6.7, -1.62], [5, -1.68], [3.5, -1.68], [2, -1.5], [0, -1.25], [-1, -1.12], [-3.5, -0.42], [-6, 0.12], [-7.1, 0.3]]);
  const backY = curve([[3.4, 1.12], [1.5, 1.36], [-1, 1.42], [-3.5, 1.3], [-5.5, 1.08], [-7.1, 0.82]]);
  const FLOOR = -1.5;
  const BAY = [-0.45, -5.85];
  const bayX = curve([[-0.45, 0.98], [-5.85, 0.76]]);
  const roofY = curve([[-0.45, -0.55], [-5.85, 0.6]]);
  const rings = [];
  const belly = (z, bay) => {
    const y = keelY(z);
    return bay ? [[keelX(z), y], [bayX(z), y], [bayX(z), roofY(z)], [0, roofY(z)]] : [[keelX(z), y], [keelX(z) * 0.9, y - 0.02], [keelX(z) * 0.5, y - 0.03], [0, y - 0.03]];
  };
  const push = (z, half) => rings.push(whole(half.map(([x, y]) => [x, y, z])));
  push(9.28, [[0, -1.45], [0.1, -1.45], [0.16, -1.45], [0.2, -1.46], [0.24, -1.48], [0.25, -1.5], [0.25, -1.52], [0.16, -1.58], [0.12, -1.58], [0.08, -1.58], [0, -1.58]]);
  const tub = (z, open) => {
    const [x, y] = [rimX(z), rimY(z)], e = [[x + 0.02, y - 0.03], [x + 0.05, y - 0.08], [x + 0.06, y - 0.16]];
    push(z, [[0, open ? FLOOR : y], [x * 0.85, open ? FLOOR : y], [x, y], ...e, [hipX(z), hipY(z)], ...belly(z)]);
  };
  tub(8.98); tub(8.88); tub(8.86, true);
  for (const z of [8.5, 7.9, 7.2, 6.8]) tub(z, true);
  tub(6.57, true);
  const body = (z, { open = false, bay = false } = {}) => {
    const c = [chineX(z), chineY(z)], k = open ? 1 : clamp((z - 2.2) / 1.75);
    const r = [rimX(Math.max(z, 3.95)) * k + (1 - k) * clamp(0.5 + (z + 7) * 0.035, 0.42, 0.8) * Math.min(1, chineX(z) / 0.95), rimY(Math.max(z, 3.95)) * k + (1 - k) * (backY(z) - 0.17)];
    const lift = open ? 0.04 + clamp((6 - z) / 3) * 0.12 : -0.08 + clamp((z - 1) / 2.95) * 0.2;
    push(z, [...(open ? [[0, FLOOR], [r[0] - 0.05, FLOOR]] : [[0, backY(z)], [r[0] * 0.55, backY(z)]]), r,
      [r[0] * 0.45 + c[0] * 0.55, r[1] * 0.45 + c[1] * 0.55 + lift], c, [lowX(z), lowY(z)], [hipX(z), hipY(z)], ...belly(z, bay)]);
  };
  for (const z of [6.55, 6.2, 5.8, 5.4, 5, 4.6, 4.35, 4.15, 3.95]) body(z, { open: true });
  for (const z of [3.94, 3.4, 3.05, 2.4, 1.5, 0.5, BAY[0] + 0.004]) body(z);
  for (const z of [BAY[0], -1, -2.2, -3.5, -4.6, -5.5, BAY[1]]) body(z, { bay: cargo });
  for (const z of [BAY[1] - 0.004, -6.5, -7.1]) body(z);
  push(-7.42, [[0, 0.77], [0.26, 0.77], [0.4, 0.68], [0.52, 0.6], [0.6, 0.52], [0.6, 0.44], [0.56, 0.38], [0.46, 0.33], [0.4, 0.33], [0.2, 0.33], [0, 0.33]]);
  skinOf.body.push(skin(rings, M.hull, { crease: 26 }));

  // Stern: plates and lights on the flat end.
  prism([[0.36, 0.7], [0.5, 0.58], [0.5, 0.47], [0.38, 0.4], [-0.38, 0.4], [-0.5, 0.47], [-0.5, 0.58], [-0.36, 0.7]], -7.46, -7.4, M.paint, { bevel: 0.02 }); box(0.62, 0.025, 0.03, 0, 0.45, -7.465, M.bone); for (const x of [-0.2, 0.2]) box(0.14, 0.03, 0.03, x, 0.5, -7.465, M.red); box(0.3, 0.04, 0.03, 0, 0.62, -7.465, M.dark);

  // Nose cap: a tall narrow post spreading into the chin.
  {
    const p = (u, v, x) => { const [y, z] = port(u, v, x); return [x, y, z]; };
    const front = [[0.17, 208, 603], [0.17, 209, 618], [0.19, 211, 638], [0.42, 222, 650], [0.46, 232, 657], [0.24, 236, 666]];
    const back = [[0.17, 262, 566], [0.18, 254, 590], [0.2, 243, 614], [0.4, 250, 641], [0.56, 256, 656], [0.34, 250, 672]];
    const top = [0.13, 212, 584];
    const ring = (l) => { const r = l.map(([x, u, v]) => p(u, v, x)); return [...r, ...r.slice().reverse().map(([x, y, z]) => [-x, y, z])]; };
    skin([ring([[0.13, 206, 606], ...front.slice(1).map(([x, u, v]) => [x * 0.75, u - 3, v])]), ring(front), ring(back.map(([x, u, v], i) => [x + 0.015, (u + front[i][1]) / 2, (v + front[i][2]) / 2 - (i ? 0 : 4)])), ring(back)], M.cap, { crease: 24 });
    slab([port(210, 604, 0), port(top[1], top[2], 0), port(258, 565, 0), port(263, 570, 0), port(240, 600, 0)].map(([y, z]) => [z, y]), -0.165, 0.165, M.cap, { bevel: 0.05 });
    // Small landing light and red lamp under it.
    box(0.3, 0.1, 0.05, 0, -1.33, 9.6, M.black); box(0.18, 0.05, 0.05, 0, -1.33, 9.62, M.lamp); box(0.24, 0.03, 0.05, 0, -1.5, 9.56, M.navRed);
    both((g) => { bar([0.3, -1.22, 9.32], [0.28, -0.78, 9.12], 0.05, 0.02, M.bone, { parent: g }); cylinder(0.05, 0.03, 0.27, -0.72, 9.1, M.orange, 'x', { parent: g, segments: 8 }); });
  }

  // Spine pod over the cabin, with its mesh mouth, slot and rear latch.
  {
    const sect = (z, w, t, b, k = 0.55) => whole([[0, t], [w * k, t], [w * 0.92, t - 0.12], [w, t - 0.24], [w * 0.9, b], [0, b]].map(([x, y]) => [x, y, z]));
    skin([sect(5.66, 0.15, 0.82, 0.62, 0.7), sect(5.6, 0.2, 0.87, 0.6, 0.7), sect(5.1, 0.27, 1.05, 0.7, 0.7), sect(4.2, 0.38, 1.32, 0.85), sect(3.5, 0.46, 1.42, 0.98), sect(2.6, 0.5, 1.52, 1.0), sect(0.5, 0.46, 1.62, 1.1), sect(-1.6, 0.36, 1.68, 1.2), sect(-1.75, 0.33, 1.6, 1.2)], M.paint, { crease: 26 });
    box(0.22, 0.12, 0.04, 0, 0.74, 5.65, M.black); for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - (i % 2); j++) box(0.04, 0.025, 0.02, -0.075 + (i % 2) * 0.025 + j * 0.05, 0.705 + i * 0.035, 5.675, M.bone); box(0.18, 0.03, 0.05, 0, 0.655, 5.66, M.lamp);
    for (const [z, y, w, l] of [[4.05, 1.36, 0.2, 0.3], [2.2, 1.545, 0.2, 0.26]]) { box(w + 0.08, 0.03, l + 0.1, 0, y, z, M.white, { turn: [0.09, 0, 0] }); box(w, 0.035, l, 0, y + 0.006, z, M.black, { turn: [0.09, 0, 0] }); box(w * 0.6, 0.04, l * 0.4, 0, y + 0.012, z, M.steel, { turn: [0.09, 0, 0] }); }
    box(0.18, 0.03, 1.6, 0, 1.63, -0.15, M.black, { turn: [0.03, 0, 0] }); box(0.05, 0.05, 1.3, 0, 1.64, -0.25, M.olive, { turn: [0.03, 0, 0] });
    both((g) => { bar([0.3, 1.5, 3.3], [0.44, 1.42, 3.3], 0.05, 0.03, M.white, { parent: g }); for (const z of [0.95, 0.7]) box(0.05, 0.03, 0.16, 0.4, 1.56, z, M.black, { parent: g, turn: [0, 0, -0.6] }); bar([0.3, 1.7, -1.72], [0.3, 1.62, -2.35], 0.1, 0.1, M.dark, { parent: g }); bar([0.29, 1.44, -1.6], [0.25, 1.4, -2.9], 0.12, 0.12, M.dark, { parent: g }); });
    box(0.36, 0.2, 0.9, 0, 1.45, -2.35, M.black); box(0.24, 0.12, 0.4, 0, 1.56, -2.2, M.steel); box(0.2, 0.08, 0.24, 0, 1.54, -2.72, M.bone);
    // Marker light on the tail.
    box(0.3, 0.03, 0.72, 0, 1.17, -5.05, M.black, { turn: [-0.12, 0, 0] }); box(0.2, 0.05, 0.18, 0, 1.19, -4.95, M.steel, { turn: [-0.12, 0, 0] }); box(0.2, 0.04, 0.16, 0, 1.16, -5.28, M.lamp, { turn: [-0.12, 0, 0] });
  }

  // Cheeks: frame of the opening, armoured corner, lights and vents.
  both((g) => {
    const zs = [6.52, 6.2, 5.8, 5.4, 5, 4.6, 4.35, 4.15, 3.95, 3.7];
    ribbon(zs.map((z) => [rimX(z) - 0.03, rimY(z) + 0.035, z]), zs.map((z) => [rimX(z) + 0.075, rimY(z) + 0.02, z]), M.dark, [3, 6, 5], { parent: g });
    ribbon(zs.map((z) => [rimX(z) - 0.03, rimY(z) + 0.035, z]), zs.map((z) => [rimX(z) - 0.05, rimY(z) - 0.1, z]), M.cabin, [0, 0, 5.5], { parent: g });
    const sill = [8.8, 8.5, 7.9, 7.2, 6.8, 6.6]; ribbon(sill.map((z) => [rimX(z) - 0.04, rimY(z) + 0.03, z]), sill.map((z) => [rimX(z) + 0.035, rimY(z) + 0.01, z]), M.dark, [3, 6, 7], { parent: g });
    // Transparent-looking bolted plate behind the glass corner.
    const q = (z, k, up) => { const x = rimX(z) * (1 - k) + chineX(z) * k, y = rimY(z) * (1 - k) + chineY(z) * k; return [x + up * 0.5, y + 0.04 + up, z]; };
    ribbon([q(5.75, 0.06, 0.07), q(5.3, 0.06, 0.08), q(4.75, 0.06, 0.1)], [q(5.6, 0.3, 0.09), q(5.2, 0.32, 0.11), q(4.7, 0.3, 0.13)], M.bone, [4, 6, 5], { parent: g });
    // Pale foot strip ahead of the cargo bay.
    box(0.3, 0.05, 0.26, 0.86, -1.86, -0.18, M.bone, { parent: g, turn: [-0.24, 0, 0] }); cylinder(0.05, 0.04, 0.98, -1.88, -0.12, M.black, 'y', { parent: g, segments: 8 });
    // Side armour dimples near the bay (seen from behind).
    slab([[-1.2, -1.42], [-1.4, -0.98], [-3.0, -0.52], [-3.1, -0.72]], 0, 0.05, M.dark, { parent: g, bevel: 0.015 }).position.x = 1.55;
  });
  {
    const down = [-0.5, -1, 0], side = [-1, 0, 0], up = [0, 1, 0];
    // Head lamps above and below, thruster squares, vents, side recess with its handle.
    lay('body', [2.6, 1.5, 3.85], [-1, -1, 0], 0.13, 0.34, 0.04, M.black); lay('body', [2.6, 1.5, 3.85], [-1, -1, 0], 0.07, 0.24, 0.055, M.lamp);
    lay('body', [1.45, 3, 3.62], [0, -1, 0], 0.34, 0.3, 0.05, M.black); lay('body', [1.45, 3, 3.62], [0, -1, 0], 0.22, 0.18, 0.07, M.steel); lay('body', [1.45, 3, 3.62], [0, -1, 0], 0.13, 0.1, 0.08, M.black);
    lay('body', [4, -0.5, 3.42], side, 0.26, 0.62, 0.02, M.black); lay('body', [4, -0.5, 3.42], side, 0.09, 0.26, 0.05, M.steel); lay('body', [4, -0.38, 3.42], side, 0.035, 0.6, 0.045, M.white); lay('body', [4, -0.63, 3.35], side, 0.025, 0.66, 0.035, M.white);
    lay('body', [2.6, -3.2, 3.55], [-0.6, 1, 0], 0.3, 0.6, 0.02, M.black, { turn: -0.35 }); lay('body', [2.6, -3.2, 3.62], [-0.6, 1, 0], 0.1, 0.26, 0.05, M.lamp, { turn: -0.35 });
    for (let i = 0; i < 7; i++) lay('body', [2.75 - i * 0.05, -3.2, 2.95 - i * 0.12], [-0.6, 1, 0], 0.34, 0.045, 0.05, i % 3 ? M.steel : M.olive, { turn: -0.3 });
    for (let i = 0; i < 8; i++) lay('body', [0.98 - i * 0.016, 3, -3.9 - i * 0.17], [0, -1, 0], 0.13, 0.06, 0.035, i % 2 ? M.dark : M.black, { turn: 0.5 });
    for (let i = 0; i < 9; i++) { const z = 3.4 - i * 0.16; lay('body', [1.62 - i * 0.055, 3, z], [0, -1, 0], 0.1, 0.05, 0.03, M.dark, { turn: 0.7 }); }
    for (const z of [2.2, 1.95]) lay('body', [0.95, 3, z], [0, -1, 0], 0.07, 0.17, 0.02, M.black);
    // Slot vent and hatches along the nose, latches on the cheeks, hatches of the belly.
    lay('body', [3, -1.52, 5.35], side, 0.07, 0.95, 0.02, M.black); for (let i = 0; i < 8; i++) lay('body', [3, -1.52, 5.72 - i * 0.105], side, 0.05, 0.03, 0.035, M.steel);
    for (const [y, z] of [[-1.66, 8.0], [-1.5, 6.0]]) lay('body', [3, y, z], side, 0.1, 0.26, 0.018, M.paint);
    for (const [y, z] of [[-0.95, 5.0], [-0.9, 4.35]]) lay('body', [3, y, z], side, 0.05, 0.1, 0.03, M.orange);
    for (const [x, z, w, l] of [[0.12, 7.55, 0.14, 0.16], [0.35, 5.0, 0.1, 0.34], [0.5, 2.6, 0.12, 0.5], [0.72, 0.6, 0.2, 0.3], [0.28, 1.1, 0.3, 0.42]]) lay('body', [x, -4, z], up, w, l, 0.022, M.paint);
    lay('body', [1.05, 3, -5.9], [0, -1, 0], 0.2, 0.3, 0.02, M.bone); lay('body', [0.55, 3, -6.6], down, 0.12, 0.4, 0.02, M.paint);
  }
  box(1.9, 0.045, 0.16, 0, -1.86, -0.2, M.bone, { turn: [-0.24, 0, 0] });

  // MARK: Cabin
  {
    both((g) => {
      const zs = [6.55, 6.2, 5.8, 5.4, 5, 4.6, 4.35, 4.15, 3.95];
      const wx = (z) => rimX(z) - 0.09;
      ribbon(zs.map((z) => [wx(z), rimY(z) - 0.02, z]), zs.map((z) => [Math.min(wx(z), 1.05), FLOOR + 0.02, z]), M.cabin, [0, 0, 5.5], { parent: g });
      ribbon([8.84, 8.5, 7.9, 7.2, 6.8, 6.56].map((z) => [rimX(z) - 0.03, rimY(z), z]), [8.84, 8.5, 7.9, 7.2, 6.8, 6.56].map((z) => [rimX(z) * 0.85, FLOOR + 0.02, z]), M.dark, [0, 0, 7], { parent: g });
      // Lockers, orange corner braces, rail lights and pipes.
      box(0.34, 0.5, 1.0, 0.86, -1.22, 5.1, M.cabin, { parent: g }); box(0.28, 0.06, 0.9, 0.84, -0.94, 5.1, M.white, { parent: g });
      box(0.08, 0.4, 0.34, 1.12, -0.42, 4.7, M.orange, { parent: g, turn: [0, 0.1, 0.1] }); box(0.3, 0.12, 0.12, 0.92, 0.5, 4.12, M.orange, { parent: g, turn: [0, 0, -0.5] });
      box(0.06, 0.24, 0.42, 1.07, -0.3, 5.15, M.white, { parent: g, turn: [0, 0.15, 0.15] }); box(0.05, 0.05, 1.7, 0.98, -0.72, 5.3, M.orange, { parent: g, turn: [0, 0.06, 0] });
      bar([0.86, -0.64, 5.75], [1.1, -0.1, 4.4], 0.05, 0.05, M.dark, { parent: g }); box(0.24, 0.05, 1.5, 0.62, FLOOR + 0.05, 5.3, M.orange, { parent: g });
      // Armrest consoles beside the seat.
      box(0.2, 0.34, 0.75, 0.46, -1.2, 7.15, M.dark, { parent: g }); box(0.17, 0.03, 0.4, 0.46, -1.01, 7.25, M.screen, { parent: g, turn: [0.15, 0, 0] }); cylinder(0.025, 0.2, 0.42, -0.94, 7.42, M.black, 'y', { parent: g, segments: 8 }); box(0.06, 0.1, 0.07, 0.42, -0.84, 7.42, M.orange, { parent: g });
      bar([0.3, -0.55, 7.95], [0.52, -1.1, 7.7], 0.04, 0.04, M.steel, { parent: g });
    });
    // Rear bulkhead with its lit frame.
    const oct = (w, h, c, x = 0, y = 0) => [[x + w - c, y - h], [x + w, y - h + c], [x + w, y + h - c], [x + w - c, y + h], [x - w + c, y + h], [x - w, y + h - c], [x - w, y - h + c], [x - w + c, y - h]];
    prism([[1.05, FLOOR], [1.08, 0.3], [0.92, 0.68], [0.55, 0.98], [-0.55, 0.98], [-0.92, 0.68], [-1.08, 0.3], [-1.05, FLOOR]], 3.96, 4.06, M.cabin, { bevel: 0.02 });
    prism(oct(0.72, 0.86, 0.22, 0, -0.56), 4.05, 4.09, M.strip, { bevel: 0.01 }); prism(oct(0.68, 0.82, 0.2, 0, -0.56), 4.08, 4.11, M.dark, { bevel: 0.01 }); prism(oct(0.52, 0.66, 0.2, 0, -0.52), 4.1, 4.15, M.cabin, { bevel: 0.02 });
    for (const y of [-0.05, 0.02]) box(0.7, 0.025, 0.03, 0, y, 4.16, M.black); box(0.36, 0.4, 0.06, 0, -0.75, 4.17, M.dark); for (const x of [-0.24, 0.24]) box(0.05, 0.6, 0.05, x * 1.6, -0.55, 4.17, M.black);
    box(1.6, 0.04, 2.4, 0, FLOOR + 0.02, 5.25, M.dark); box(0.6, 0.03, 2.2, 0, FLOOR + 0.05, 5.25, M.steel);
    // Seat with its head frame.
    box(0.56, 0.14, 0.56, 0, -1.12, 6.75, M.seat, { bevel: 0.05 }); box(0.4, 0.3, 0.4, 0, -1.33, 6.75, M.dark);
    box(0.52, 0.85, 0.14, 0, -0.62, 6.38, M.seat, { bevel: 0.05, turn: [-0.2, 0, 0] }); box(0.34, 0.7, 0.05, 0, -0.62, 6.48, M.orange, { turn: [-0.2, 0, 0] });
    box(0.3, 0.26, 0.16, 0, -0.02, 6.22, M.seat, { turn: [-0.2, 0, 0] }); for (const x of [-0.2, 0.2]) { box(0.06, 0.5, 0.2, x * 1.35, -0.55, 6.44, M.dark, { turn: [-0.2, 0, 0] }); bar([x, 0.1, 6.2], [x, -0.2, 6.35], 0.04, 0.06, M.steel); } bar([-0.2, 0.12, 6.18], [0.2, 0.12, 6.18], 0.06, 0.04, M.steel);
    // Front pod: pale instrument housing with orange flanks.
    slab([[8.7, -1.35], [8.66, -0.92], [8.52, -0.62], [8.3, -0.32], [8.0, -0.13], [7.66, -0.04], [7.46, -0.1], [7.4, -0.38], [7.56, -0.62], [7.85, -0.8], [7.95, -1.35]], -0.26, 0.26, M.white, { bevel: 0.05 });
    both((g) => { slab([[8.6, -0.88], [8.46, -0.58], [8.3, -0.42], [8.16, -0.55], [8.2, -0.95]], 0.255, 0.3, M.orange, { parent: g, bevel: 0.015 }); box(0.14, 0.2, 0.34, 0.33, -0.36, 7.72, M.white, { parent: g }); box(0.05, 0.09, 0.2, 0.4, -0.34, 7.72, M.black, { parent: g }); });
    box(0.44, 0.26, 0.03, 0, -0.3, 7.42, M.black, { turn: [0.12, 0, 0] }); box(0.38, 0.2, 0.03, 0, -0.3, 7.4, M.screen, { turn: [0.12, 0, 0] }); cylinder(0.12, 0.05, 0, -0.09, 7.85, M.dark, 'y', { segments: 14 }); box(0.2, 0.04, 0.3, 0, -0.3, 8.33, M.black, { turn: [0.6, 0, 0] });
    cylinder(0.12, 0.9, 0, -0.9, 8.6, M.steel, 'z', { segments: 12 });
  }

  // MARK: Canopy, hinged at the nose
  const canopy = group('Canopy', 0, -0.95, 8.95);
  {
    const topY = curve([[8.9, -0.42], [8.6, -0.2], [8.2, 0.02], [7.7, 0.24], [7.1, 0.43], [6.4, 0.6], [5.7, 0.73], [5, 0.86], [4.3, 0.98], [3.85, 1.03]]);
    const topX = curve([[5.72, 0], [5.64, 0.17], [5.1, 0.25], [4.2, 0.38], [3.85, 0.42]]);
    const N = 9;
    const arc = (z) => {
      const rx = rimX(z) - 0.01, ry = rimY(z) + 0.05, tx = z > 5.72 ? 0 : topX(z), ty = topY(z) - (z > 5.72 ? 0 : 0.03);
      return Array.from({ length: N }, (_, i) => {
        const a = (i / (N - 1)) * (Math.PI / 2), c = Math.cos(a) ** 0.85, s = Math.sin(a) ** 0.95;
        return [tx + (rx - tx) * c, ry + (ty - ry) * s + 0.95, z - 8.95];
      });
    };
    const zs = [8.88, 8.6, 8.25, 7.85, 7.4, 6.95, 6.72, 6.5, 6.2, 5.9, 5.73, 5.6, 5.2, 4.8, 4.4, 4.1, 3.9];
    both((g) => {
      const tris = [], a = zs.map(arc);
      for (let i = 0; i + 1 < a.length; i++) for (let j = 0; j + 1 < N; j++) {
        const [p, q, r, s] = [a[i][j], a[i][j + 1], a[i + 1][j + 1], a[i + 1][j]];
        tris.push([p, q, r], [p, r, s]);
      }
      soup(tris, M.glass, undefined, g, 60);
      // Thin frame: sill, rear edge, notch around the spine.
      const f = (l, r = 0.014) => tube(l, r, M.black, { parent: g });
      f(a.slice(0, -1).map((l) => l[0])); f(a.at(-1).filter((_, j) => j % 2 === 0)); f(a.slice(11).map((l) => l.at(-1))); f([a[11].at(-1), [0, a[11].at(-1)[1], a[11].at(-1)[2]]]);
      f(a[0].filter((_, j) => j % 2 === 0)); bar(a[11].at(-1), a[14][3], 0.05, 0.03, M.dark, { parent: g });
    }, canopy);
    box(0.4, 0.08, 0.12, 0, 0, 0.02, M.dark, { parent: canopy });
  }

  // MARK: Boarding step under the port sill
  {
    // Closed: a plate along the flank below the sill; it swings down about its lower edge and shows its rungs.
    const g = group('Step', 0.845, -1.6, 7.45);
    g.rotation.y = -0.187;
    slab([[-0.42, 0.01], [-0.42, 0.27], [0.42, 0.27], [0.42, 0.01]], 0.005, 0.035, M.hull, { parent: g, bevel: 0.008 });
    for (const z of [-0.26, 0.26]) box(0.025, 0.25, 0.05, -0.01, 0.14, z, M.dark, { parent: g }); box(0.04, 0.04, 0.5, -0.012, 0.05, 0, M.steel, { parent: g });
    const low = group('Step_Low', -0.03, 0.26, 0, g);
    for (const z of [-0.2, 0.2]) box(0.025, 0.25, 0.04, 0, -0.125, z, M.steel, { parent: low }); for (const y of [-0.04, -0.23]) box(0.045, 0.035, 0.42, 0, y, 0, M.white, { parent: low });
    for (const z of [7.25, 7.65]) box(0.03, 0.12, 0.08, 0.83 - (z - 7.45) * 0.19, -1.46, z, M.orange, { turn: [0, -0.187, 0] });
    box(0.02, 0.26, 0.82, 0.825, -1.46, 7.45, M.black, { turn: [0, -0.187, 0] });
  }

  // MARK: Engine bodies
  // Section corners seen from the front: inner chamfer, top inner, top outer, widest, ledge, lower, bottom outer, bottom inner, waist.
  const NAC = [
    [2.1, [2.02, 1.42], [2.2, 1.58], [3.05, 1.6], [3.6, 0.12], [3.55, 0.02], [3.6, -0.22], [3.3, -0.68], [2.2, -0.72], [2.08, 0.05]],
    [1.6, [1.94, 1.45], [2.14, 1.66], [3.06, 1.7], [3.64, 0.18], [3.56, 0.07], [3.64, -0.2], [3.28, -0.76], [2.14, -0.84], [2.0, 0.05]],
    [0, [1.62, 1.65], [1.9, 1.88], [3.07, 1.97], [3.74, 0.34], [3.62, 0.22], [3.73, -0.08], [3.2, -0.9], [2.0, -1.03], [1.8, 0.1]],
    [-2.16, [1.28, 1.9], [1.72, 2.2], [3.03, 2.34], [3.84, 0.52], [3.7, 0.38], [3.87, 0.05], [3.15, -0.84], [1.82, -1.03], [1.48, 0.2]],
    [-3.6, [1.15, 1.92], [1.58, 2.14], [3.0, 2.28], [3.82, 0.68], [3.7, 0.54], [3.88, 0.2], [3.1, -0.52], [1.76, -0.72], [1.42, 0.3]],
    [-4.3, [1.14, 1.88], [1.55, 2.12], [2.98, 2.25], [3.72, 0.8], [3.62, 0.66], [3.8, 0.34], [3.1, -0.3], [1.74, -0.45], [1.46, 0.35]],
    [-5.1, [1.36, 1.8], [1.62, 2.08], [2.96, 2.2], [3.55, 0.96], [3.5, 0.84], [3.66, 0.5], [3.1, 0], [1.72, -0.08], [1.56, 0.45]],
    [-6.4, [1.64, 1.72], [1.8, 2.02], [2.93, 2.12], [3.38, 1.1], [3.32, 1.0], [3.42, 0.76], [3.08, 0.44], [1.74, 0.42], [1.68, 0.8]],
    [-7.6, [1.72, 1.7], [1.84, 1.96], [2.9, 2.06], [3.3, 1.2], [3.25, 1.12], [3.3, 0.96], [3.08, 0.74], [1.72, 0.68], [1.69, 1.0]],
    [-8.7, [1.77, 1.7], [1.86, 1.92], [2.86, 2.02], [3.2, 1.28], [3.17, 1.22], [3.2, 1.12], [3.06, 0.98], [1.74, 0.9], [1.72, 1.1]],
    [-10.2, [1.84, 1.75], [1.9, 1.87], [2.79, 1.97], [3.07, 1.37], [3.05, 1.33], [3.06, 1.29], [2.97, 1.22], [1.86, 1.14], [1.79, 1.22]],
  ];
  /** Any station of the table, corners in metres. */
  const nac = (z) => {
    let i = 0;
    while (i < NAC.length - 2 && z < NAC[i + 1][0]) i++;
    const [a, b] = [NAC[i], NAC[i + 1]], t = (z - a[0]) / (b[0] - a[0]);
    return a.slice(1).map((p, k) => p.map((v, c) => v + (b[k + 1][c] - v) * t));
  };
  const nacRing = (p, z, radius = 0.09, lean = 0) => rounded(p, radius, 3).map(([x, y]) => [x, y, z + lean * (0.37 * (y - 1.4) * (y > 0 ? 1 : 0.6) - 0.4 * (x - 2.23))]);
  const tail = (p, z) => rounded(p, 0.05, 3).map(([x, y]) => [x, y, z - 0.42 * (x - 1.85)]);
  const inset = (p, d) => { const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); return p.map(([x, y]) => { const l = Math.hypot(x - c[0], y - c[1]); return [c[0] + ((x - c[0]) * (l - d)) / l, c[1] + ((y - c[1]) * (l - d)) / l]; }); };
  /** Lip of the intake: the four corners of the mouth, then the chin below it. */
  const LIP = [[2.1, 1.22], [2.22, 1.4], [2.96, 1.4], [3.5, 0.12], [3.5, 0.03], [3.49, -0.12], [3.25, -0.42], [2.24, -0.42], [2.13, 0.03]];
  const MOUTH = [[2.23, 1.18], [2.3, 1.27], [2.92, 1.27], [3.28, 0.42], [3.4, 0.14], [3.38, 0.08], [2.9, 0.06], [2.3, 0.06], [2.24, 0.14]];

  both((g, s) => {
    const p = { parent: g };
    // Dark intake band, then the painted body.
    const band = nac(1.95), Z0 = 2.94;
    skin([nacRing(inset(LIP, 0.05), Z0 + 0.03, 0.05, 1), nacRing(LIP, Z0, 0.09, 1), nacRing(band.map(([x, y], i) => [x * 0.5 + LIP[i][0] * 0.5, y * 0.5 + LIP[i][1] * 0.5 + 0.02]), Z0 - 0.42, 0.09, 1)], M.black, { parent: g, caps: [false, false], crease: 32 });
    const shellOf = skin([nacRing(band.map(([x, y], i) => [x * 0.5 + LIP[i][0] * 0.5, y * 0.5 + LIP[i][1] * 0.5 + 0.02]), Z0 - 0.42, 0.09, 1), nacRing(band, Z0 - 0.82, 0.09, 1), ...[1.0, 0, -1.1, -2.16, -3, -3.6, -4.3, -5.1, -5.8, -6.4, -7, -7.6].map((z) => nacRing(nac(z), z, 0.09, clamp((z - 0) / 2))),
      nacRing(nac(-8.7), -8.7, 0.06), tail(nac(-10.2), -10.0), tail(inset(nac(-10.2), 0.05), -10.06)], M.hull, { parent: g, caps: [false, false], crease: 21 });
    if (s > 0) skinOf.nac.push(shellOf);
    { const at = (z, t) => { const q = LIP.map((c, i) => c.map((v, j) => (v + band[i][j]) / 2)), a = q[2], b = q[3]; const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; return [x + 0.05, y + 0.03, z + 0.37 * (y - 1.4) - 0.4 * (x - 2.23)]; };
      bar(at(2.72, 0.35), at(2.42, 0.52), 0.02, 0.025, M.white, p); bar(at(2.42, 0.52), at(2.72, 0.72), 0.02, 0.025, M.white, p); }
    // Mouth: lip face, tunnel, honeycomb screen and brass ramp.
    const mouth = nacRing(MOUTH, Z0 + 0.02, 0.05, 1), lipIn = nacRing(inset(LIP, 0.05), Z0 + 0.03, 0.05, 1);
    {
      const tris = [], n = mouth.length;
      const deep = MOUTH.map(([x, y]) => [2.72 + (x - 2.72) * 0.86, 0.62 + (y - 0.62) * 0.9]), back = nacRing(deep, 1.35, 0.05);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        tris.push([lipIn[i], mouth[j], lipIn[j]], [lipIn[i], mouth[i], mouth[j]]);
        tris.push([mouth[i], back[j], mouth[j]], [mouth[i], back[i], back[j]]);
      }
      const area = lipIn.reduce((a, q, i) => { const r = lipIn[(i + 1) % n]; return a + q[0] * r[1] - q[1] * r[0]; }, 0);
      if (area > 0) for (const t of tris) t.reverse();
      soup(tris, M.dark, undefined, g, 30);
      prism(deep, 1.3, 1.36, M.black, { parent: g, bevel: 0.01 });
    }
    for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) { const y = 0.3 + r * 0.105, x = 2.4 + c * 0.2 + (r % 2) * 0.1; if (x < 3.18 - (y - 0.2) * 0.42) box(0.14, 0.05, 0.05, x, y, 1.42, M.white, { ...p, turn: [0.5, 0, 0] }); }
    bar([2.82, 0.12, 2.15], [2.76, 0.22, 1.4], 0.92, 0.04, M.olive, p); for (let i = 0; i < 5; i++) bar([2.44 + i * 0.19, 0.145, 2.1], [2.42 + i * 0.17, 0.245, 1.42], 0.025, 0.03, M.bone, p);
    // Painted chin: front face and underside, over the dark band.
    {
      const front = nacRing(LIP, Z0, 0.09, 1), rear = nacRing(band.map(([x, y], i) => [x * 0.5 + LIP[i][0] * 0.5, y * 0.5 + LIP[i][1] * 0.5 + 0.02]), Z0 - 0.42, 0.09, 1);
      const low = front.map((q, i) => i).filter((i) => front[i][1] < 0.02), out = ([x, y, z]) => [2.85 + (x - 2.85) * 1.012, -0.05 + (y + 0.05) * 1.03, z];
      ribbon(low.map((i) => out(front[i])), low.map((i) => out(rear[i])), M.paint, [2.85, -0.05, 2.3], { parent: g, away: true });
      const lean = (x, y, o) => [x, y, Z0 + o + 0.37 * 0.6 * (y - 1.4) - 0.4 * (x - 2.23)];
      const face = (pts, o, m) => { const c = pts.reduce((t, [x, y]) => [t[0] + x / pts.length, t[1] + y / pts.length], [0, 0]); soup(pts.map((q, i) => { const n = pts[(i + 1) % pts.length]; return [lean(...c, o), lean(...q, o), lean(...n, o)]; }), m, undefined, g); };
      face([[2.16, 0.02], [2.16, -0.34], [2.26, -0.41], [3.22, -0.41], [3.45, -0.14], [3.47, 0.02]], 0.05, M.paint);
      face([[2.3, -0.1], [2.24, -0.28], [2.34, -0.35], [2.75, -0.35], [3.2, -0.28], [3.24, -0.1]], 0.062, M.olive);
      for (const y of [0.0, -0.075]) bar(lean(2.26, y, 0.06), lean(3.36, y, 0.06), 0.02, 0.018, M.gap, p);
    }
    // Chin plate under the mouth with its brass panel.
    box(1.0, 0.03, 0.4, 2.8, 0.08, 2.35, M.bone, { ...p, turn: [0, 0.38, 0] });

    // Side bay of pipes under the upper cowl.
    const on = (z, t, out = 0) => { const q = nac(z), a = q[4], b = q[5]; return [a[0] + (b[0] - a[0]) * t + out, a[1] + (b[1] - a[1]) * t, z]; };
    for (const t of [0.2, 0.75]) bar(on(0.2, t, 0.02), on(-2.35, t, 0.02), 0.03, 0.03, M.steel, p);
    for (const [z, m] of [[-0.6, M.orange], [-0.85, M.steel], [-1.4, M.white], [-1.9, M.steel]]) box(0.05, 0.07, 0.2, ...on(z, 0.5, 0.01), m, p);
    ribbon([0.35, -0.6, -1.6, -2.6].map((z) => on(z, -0.1, 0.012)), [0.35, -0.6, -1.6, -2.6].map((z) => on(z, 0.95, 0.012)), M.black, [9, 0, -1], p);
    ribbon([-5.4, -6.2, -7, -7.6].map((z) => on(z, -0.1, 0.012)), [-5.4, -6.2, -7, -7.6].map((z) => on(z, 0.7, 0.012)), M.black, [9, 0, -6], p);
    for (const z of [-5.9, -8.1]) box(0.05, 0.06, 0.24, ...on(z, 0.4, 0.02), z < -8 ? M.lamp : M.orange, p); bar(on(-5.4, 0.3, 0.03), on(-8.6, 0.3, 0.03), 0.03, 0.03, M.steel, p);
    // Scoop on the outer face.
    const face = (z, t, out = 0) => { const q = nac(z), a = q[2], b = q[3]; const d = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...d); return [a[0] + (b[0] - a[0]) * t - (d[0] / l) * out, a[1] + (b[1] - a[1]) * t - (d[1] / l) * out, z]; };
    ribbon([face(-1.0, 0.36, 0.01), face(-2.6, 0.2, 0.07)], [face(-1.15, 0.62, 0.01), face(-3.3, 0.66, 0.07)], M.scoop, [9, 3, 0], p);
    ribbon([face(-2.6, 0.2, 0.07), face(-2.75, 0.22, 0.005)], [face(-3.3, 0.66, 0.07), face(-3.45, 0.66, 0.005)], M.black, [6, 3, -9], p);
    bar(face(-1.05, 0.36, 0.035), face(-2.62, 0.2, 0.085), 0.05, 0.05, M.white, p); bar(face(-1.15, 0.62, 0.035), face(-3.3, 0.66, 0.085), 0.05, 0.05, M.white, p);
    // Inner face: exchanger window near the front, grille aft.
    const inn = (z, t, out = 0) => { const q = nac(z), a = q[0], b = q[8]; return [a[0] + (b[0] - a[0]) * t - out, a[1] + (b[1] - a[1]) * t, z]; };
    ribbon([inn(1.4, 0.3, 0.012), inn(0.1, 0.12, 0.012)], [inn(1.2, 0.62, 0.012), inn(-0.1, 0.5, 0.012)], M.black, [0, 1, 0.5], p); bar(inn(1.4, 0.24, 0.03), inn(0.1, 0.06, 0.03), 0.04, 0.04, M.white, p); bar(inn(1.0, 0.45, 0.03), inn(0.2, 0.34, 0.03), 0.06, 0.14, M.steel, p);
    ribbon([inn(-3.0, 0.12, 0.012), inn(-3.5, 0.12, 0.012)], [inn(-3.0, 0.42, 0.012), inn(-3.5, 0.42, 0.012)], M.dark, [0, 1, -3.2], p);
    tube([inn(-6.6, 0.3, 0.05), inn(-7.6, 0.4, 0.05), inn(-8.8, 0.5, 0.05)], 0.035, M.steel, p); tube([inn(-6.4, 0.7, 0.05), inn(-7.8, 0.75, 0.05)], 0.05, M.dark, p); box(0.06, 0.3, 0.5, ...inn(-8.6, 0.3, 0.02), M.dark, p);

    // Seam steps across the top, thruster blocks and long strips.
    const lid = (z, t, up = 0) => { const q = nac(z), a = q[1], b = q[2]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + up, z]; };
    {
      const [x, y] = lid(-8.35, 0.5);
      box(0.52, 0.03, 1.5, x + 0.03, y + 0.01, -8.05, M.olive, { ...p, turn: [-0.03, 0, 0.1], bevel: 0.01 });
      box(0.24, 0.04, 1.1, x, y + 0.022, -7.8, M.black, { ...p, turn: [-0.03, 0, 0.1] }); box(0.2, 0.05, 0.22, x, y + 0.045, -7.45, M.bone, { ...p, turn: [-0.03, 0, 0.1] });
      for (const d of [-0.05, 0.05]) box(0.05, 0.06, 0.4, x + d, y + 0.03, -7.95, M.steel, { ...p, turn: [-0.03, 0, 0.1] });
      for (const d of [-0.2, 0.2]) box(0.07, 0.05, 1.15, x + 0.03 + d, y + 0.015 + d * 0.1, -7.85, M.bone, { ...p, turn: [-0.03, 0, 0.1] });
      const e = lid(-6.75, 0.5, 0.015); box(0.26, 0.04, 0.36, ...e, M.black, { ...p, turn: [-0.05, 0, 0.1] }); box(0.13, 0.05, 0.15, e[0], e[1] + 0.012, e[2], M.steel, { ...p, turn: [-0.05, 0, 0.1] }); box(0.08, 0.055, 0.1, e[0], e[1] + 0.014, e[2], M.black, { ...p, turn: [-0.05, 0, 0.1] });
      // Handle over the nozzle and the red marker.
      tube([lid(-9.75, 0.3, 0.0), lid(-10.1, 0.32, 0.05), lid(-10.35, 0.35, 0.05)], 0.02, M.steel, p); tube([lid(-9.9, 0.68, 0.0), lid(-10.2, 0.68, 0.05), lid(-10.42, 0.62, 0.05)], 0.02, M.steel, p); bar(lid(-10.35, 0.35, 0.05), lid(-10.42, 0.62, 0.05), 0.05, 0.05, M.steel, p);
      box(0.06, 0.04, 0.26, ...lid(-9.6, 0.93, 0.01), M.navRed, p);
    }
    // Nozzle: a frame, a deep box and two round engines.
    const mouthR = tail(inset(nac(-10.2), 0.05), -10.06), n = mouthR.length;
    {
      const deep = tail(inset(nac(-10.2), 0.13), -9.35), tris = [];
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; tris.push([mouthR[i], deep[i], deep[j]], [mouthR[i], deep[j], mouthR[j]]); }
      const c = [2.42, 1.55];
      const inward = (t) => { const [a, b, d] = t.map((v) => new THREE.Vector3(...v)); const m = a.clone().add(b).add(d).divideScalar(3); return b.sub(a).cross(d.sub(a)).dot(new THREE.Vector3(c[0], c[1], m.z).sub(m)) > 0 ? t : t.reverse(); };
      soup(tris.map(inward), M.bone, undefined, g, 30);
      prism(inset(nac(-10.2), 0.12), -9.62, -9.58, M.white, { ...p, bevel: 0.01 });
      for (const [x, y] of [[2.17, 1.53], [2.64, 1.56]]) {
        lathe([[0.2, 0.0], [0.2, -0.2], [0.17, -0.26], [0.15, -0.2], [0.14, -0.05]], x, y, -9.68, M.dark, 'z', { parent: g, segments: 20 });
        cylinder(0.145, 0.04, x, y, -9.78, M.glow, 'z', { parent: g, segments: 20 });
        for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; box(0.025, 0.07, 0.16, x + Math.sin(a) * 0.185, y + Math.cos(a) * 0.185, -9.88, M.steel, { parent: g, turn: [0, 0, -a] }); }
      }
      for (let i = 0; i < 5; i++) box(0.05, 0.1, 0.3, 2.06 + i * 0.17, 1.8 + i * 0.012, -9.85, M.steel, p); box(0.8, 0.02, 0.5, 2.42, 1.3, -9.85, M.glow, { ...p, turn: [0, 0, 0.07] });
    }
    // Small keel fins behind the nozzle.
    for (const [x, y, z] of [[2.0, 1.12, -10.05], [2.88, 1.2, -10.42]]) slab([[0.2, 0.04], [0.02, 0.05], [-0.2, -0.12], [-0.08, -0.13]], x - 0.02, x + 0.02, M.bone, { parent: g, bevel: 0.008 }).position.set(0, y, z);
    // Under the tail: louvres over a lit gap, strap and dark step.
    const low = (z, t, out = 0) => { const q = nac(z), a = q[7], b = q[6]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - out, z]; };
    ribbon([low(-6.6, 0.12, 0.012), low(-8.2, 0.12, 0.012)], [low(-6.95, 0.88, 0.012), low(-8.45, 0.88, 0.012)], M.black, [2.4, -5, -7], p);
    for (let i = 0; i < 7; i++) { const t = 0.18 + i * 0.108; bar(low(-6.75 - t * 0.35, t, 0.05), low(-8.25 - t * 0.2, t, 0.05), 0.035, 0.09, i % 2 ? M.white : M.steel, p); }
    for (let i = 0; i < 6; i++) box(0.09, 0.02, 0.24, ...low(-7.15, 0.2 + i * 0.12, 0.022), M.glow, p);
    bar(low(-7.72, 0.04, 0.12), low(-8.0, 0.96, 0.12), 0.26, 0.05, M.dark, p); bar(low(-6.58, 0.1, 0.03), low(-6.9, 0.9, 0.03), 0.1, 0.06, M.white, p);
    bar(low(-8.95, 0.1, 0.05), low(-9.15, 0.88, 0.05), 0.34, 0.08, M.dark, p); for (let i = 0; i < 6; i++) box(0.05, 0.03, 0.2, ...low(-9.05, 0.2 + i * 0.12, 0.1), M.black, p);
    { const c = low(-5.6, 0.45, 0.012); box(0.3, 0.04, 0.4, ...c, M.black, { ...p, turn: [0.32, 0, 0.03] }); box(0.14, 0.06, 0.15, c[0], c[1] - 0.01, c[2], M.lamp, { ...p, turn: [0.32, 0, 0.03] }); }
    // Maintenance pod between engine and fuselage.
    slab([[-0.3, 0.0], [-0.9, 0.3], [-4.2, 0.62], [-4.4, 0.3], [-2.0, -0.35], [-0.6, -0.5]], 1.35, 1.85, M.dark, { ...p, bevel: 0.06 });
    // Pylon joining the engine to the body.
    slab([[2.4, -0.45], [2.2, 0.3], [0, 0.75], [-2.6, 0.75], [-3.2, 0.3], [-1.5, -0.7], [1.5, -0.65]], 1.55, 2.3, M.dark, { ...p, bevel: 0.05 });

    // MARK: Tail fins
    const fy = (x) => 1.28 + (x - 3.35) * 0.335;
    const fin = [[750, 740], [835, 812], [1400, 1322], [1424, 1353], [1568, 1355], [1535, 1302], [1155, 765], [1122, 690], [800, 700]].map(([X, Y]) => above(1050 + X / 3.214, 520 + Y / 3.214, 1.75));
    const thick = (x) => 0.1 - (x - 3.2) * 0.02;
    // Thin at both edges: distance from the line of the leading edge.
    const lead = curve([[3.2, -5.6], [3.4, -5.75], [6.4, -9.05]]), rear = curve([[3.2, -7.35], [3.7, -7.7], [6.35, -9.65]]);
    const foil = (x, z) => { const t = clamp((lead(x) - z) / (lead(x) - rear(x))); return 0.35 + 0.65 * Math.sin(Math.PI * clamp(t * 0.8 + 0.12)); };
    const finShell = shell(fin, (x, z) => fy(x) + thick(x) * foil(x, z), (x, z) => fy(x) - thick(x) * foil(x, z), M.hull, { ...p, cell: 0.45, round: 0.02, crease: 30 });
    if (s > 0) skinOf.fin.push(finShell);
    slab([[-5.75, 1.1], [-5.95, 1.42], [-7.4, 1.46], [-7.5, 1.12]], 3.15, 3.42, M.paint, { ...p, bevel: 0.05 });

    // Block carrying the wing: open bay seen when the wing is folded.
    shell([[3.3, 2.15], [3.92, 2.1], [4.0, 1.9], [4.0, -2.2], [3.75, -2.75], [3.3, -2.75]], (x) => 0.12 - (x - 3.5) * 0.12, (x) => -0.22 + (x - 3.5) * 0.12, M.paint, { ...p, cell: 0.6, round: 0.03 });
    box(0.05, 0.16, 3.9, 4.0, -0.04, -0.15, M.black, p); for (const [z, m] of [[1.4, M.steel], [0.8, M.dark], [0.1, M.steel], [-0.5, M.white], [-0.9, M.orange], [-1.6, M.steel]]) box(0.06, 0.11, 0.2, 4.01, -0.04, z, m, p);
  });

  // MARK: Wings, hinged along the engine body
  const HINGE = [3.98, 0.05, 0];
  const wy = curve([[3.9, 0.02], [4.25, -0.12], [7.4, -2.42], [8.0, -2.56], [8.4, -2.66]]);
  const W = (X, Y) => { let q = [6, 0]; for (let i = 0; i < 6; i++) q = above(660 + X / 3.83, 740 + Y / 3.83, wy(q[0])); return q; };
  const wingAxes = [];
  const wing = (name, s) => {
    const g = group(name, HINGE[0] * s, HINGE[1], HINGE[2]);
    const mirror = group('', 0, 0, 0, g);
    mirror.scale.x = s;
    const o = group('', -HINGE[0], -HINGE[1], -HINGE[2], mirror), p = { parent: o };
    const plan = [W(610, 150), W(66, 905), W(360, 1060), W(435, 1068), W(520, 1074), W(605, 1080), W(700, 1040), W(685, 950), W(748, 905), W(1610, 255), W(1665, 230), W(1745, 150)];
    // The root chord follows the hinge.
    plan[0][0] = plan[11][0] = 4.03;
    const lead = curve([[plan[0][0], plan[0][1]], [plan[1][0], plan[1][1]], [8.1, plan[2][1]]]), rear = curve([[4.03, plan[11][1]], [plan[10][0], plan[10][1]], [plan[8][0], plan[8][1]], [8.1, plan[5][1]]]);
    const t = (x, z) => { const a = lead(x), b = rear(x), k = clamp((a - z) / Math.max(0.3, a - b)); return (0.13 - (x - 4) * 0.012) * (0.4 + 0.6 * Math.sin(Math.PI * clamp(0.14 + k * 0.78))); };
    const plate = shell(plan, (x, z) => wy(x) + t(x, z), (x, z) => wy(x) - t(x, z), M.hull, { parent: o, cell: 0.4, round: 0.025, crease: 30 });
    if (s > 0) skinOf.wing.push(plate);
    wingAxes.push([o, s]);
    // Boom and its upturned end.
    const boom = [W(603, 1052), W(640, 1038), W(705, 1020), W(1380, 1110), W(1598, 1078), W(1700, 1090), W(1688, 1112), W(1694, 1124), W(1665, 1172), W(605, 1082)].map(([x, z]) => [x - 0.17 * clamp((1.6 - z) / 4.3), z]);
    const end = boom[3][1];
    shell(boom, (x, z) => wy(x) + 0.075 + clamp((end - z) / 1.2) * clamp((8.25 - x) * 2.2) * 0.14, (x) => wy(x) - 0.075, M.hull, { parent: o, cell: 0.5, round: 0.02, crease: 30 });
    // Tip light in its cage.
    const [lx, lz] = W(520, 1062); box(0.1, 0.1, 0.66, lx, wy(lx), lz, s > 0 ? M.navRed : M.navGreen, { ...p, turn: [0, 0, -0.35] }); for (let i = 0; i < 7; i++) box(0.14, 0.13, 0.025, lx, wy(lx), lz - 0.3 + i * 0.1, M.black, { ...p, turn: [0, 0, -0.35] });
    // Fence across the wing.
    {
      const [x, z0] = W(480, 372), z1 = W(945, 420)[1];
      slab([[z0 + 0.12, 0], [z0 - 0.1, 0.12], [z0 - 0.9, 0.2], [z1 + 0.3, 0.17], [z1, 0.12], [z1 + 0.05, 0]], -0.035, 0.035, M.dark, { ...p, bevel: 0.012 }).position.set(x + 0.04, wy(x) + 0.06, 0);
      box(0.12, 0.04, z0 - z1 - 0.2, x + 0.05, wy(x + 0.05) + 0.1, (z0 + z1) / 2, M.paint, { ...p, turn: [0, 0, -0.63] });
      box(0.12, 0.05, 0.14, x + 0.25, wy(x + 0.25) + 0.065, z0 - 0.6, M.lamp, { ...p, turn: [0, 0, -0.63] });
    }
    // Weapon mounts below, on pads square to the wing.
    for (const [u, v] of [[880, 174], [915, 239]]) {
      const [x, z] = under(u, v, -1.4), m = group('', x, wy(x) - 0.1, z, o);
      m.rotation.z = -0.63;
      slab([[0.75, 0], [0.45, -0.12], [-0.55, -0.12], [-0.85, 0]], -0.09, 0.09, M.dark, { parent: m, bevel: 0.02 });
      box(0.11, 0.09, 0.78, 0, -0.16, -0.05, M.white, { parent: m }); for (const z2 of [-0.42, 0.32]) cylinder(0.045, 0.13, 0, -0.16, z2, M.steel, 'x', { parent: m, segments: 8 }); box(0.12, 0.05, 0.2, 0, -0.17, -0.05, M.bone, { parent: m });
      const inner = u === 915, q = { parent: m };
      if (inner && racer) { // slim gun, pale barrel
        prism([[-0.09, -0.42], [0.09, -0.42], [0.12, -0.34], [0.1, -0.22], [-0.1, -0.22], [-0.12, -0.34]], -0.75, 0.55, M.steel, { ...q, bevel: 0.03 }); box(0.14, 0.12, 0.4, 0, -0.32, -0.85, M.cap, { ...q, bevel: 0.03 });
        lathe([[0.075, 0], [0.07, 0.3], [0.04, 0.36], [0.035, 1.15], [0.05, 1.18], [0.05, 1.32], [0.02, 1.32]], 0, -0.32, 0.55, M.white, 'z', { ...q, segments: 12 });
      }
      if (inner && delta) { // rotary gun
        prism([[-0.13, -0.5], [0.13, -0.5], [0.16, -0.38], [0.12, -0.22], [-0.12, -0.22], [-0.16, -0.38]], -0.95, 0.35, M.dark, { ...q, bevel: 0.03 }); cylinder(0.14, 0.22, 0, -0.37, 0.45, M.black, 'z', { ...q, segments: 14 });
        for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; cylinder(0.026, 1.2, Math.cos(a) * 0.075, -0.37 + Math.sin(a) * 0.075, 1.1, M.dark, 'z', { ...q, segments: 7 }); }
        for (const z2 of [0.95, 1.6]) cylinder(0.115, 0.05, 0, -0.37, z2, M.steel, 'z', { ...q, segments: 14 }); box(0.05, 0.05, 0.3, 0.15, -0.36, -0.3, M.orange, q);
      }
      if (!inner && delta) { // rocket pod: seven tubes in a drum
        lathe([[0.16, -0.62], [0.22, -0.5], [0.22, 0.42], [0.2, 0.46], [0, 0.46]], 0, -0.43, 0, M.steel, 'z', { ...q, segments: 18 }); for (const z2 of [-0.4, 0.3]) cylinder(0.232, 0.05, 0, -0.43, z2, M.dark, 'z', { ...q, segments: 18 });
        for (let i = 0; i < 7; i++) { const a = (i * Math.PI) / 3, k = i < 6 ? 0.135 : 0; cylinder(0.052, 0.03, Math.cos(a) * k, -0.43 + Math.sin(a) * k, 0.462, M.black, 'z', { ...q, segments: 10 }); }
        lathe([[0.15, 0], [0.06, 0.3], [0, 0.32]].map(([a, b]) => [a, -b]).reverse(), 0, -0.43, -0.62, M.dark, 'z', { ...q, segments: 14 });
      }
    }
    // Hinge knuckles.
    for (const z of [1.55, 0.35, -0.85, -2.0]) cylinder(0.075, 0.42, 4.0, 0.04, z, M.steel, 'z', { parent: o, segments: 10 });
    box(0.05, 0.15, 3.6, 4.05, -0.04, -0.15, M.dark, p);
    return g;
  };
  const wings = [wing('Wing_R', 1), wing('Wing_L', -1)];

  // MARK: Panel gaps in relief, along the lines of the sheet
  {
    const strips = { body: [], nac: [], wing: [], fin: [] };
    for (const { view, on, width, p } of relief) {
      const dir = view === 'top' ? [0, -1, 0] : view === 'below' ? [0, 1, 0] : [-1, 0, 0];
      const from = ([a, z]) => (view === 'side' ? [12, a, z] : [a, view === 'top' ? 12 : -12, z]);
      let last = null;
      p.slice(1).forEach((b, i) => {
        const a = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.22));
        for (let k = i ? 1 : 0; k <= n; k++) {
          const h = hit(on, from([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]), dir);
          // Same rule as the sheet's own projection, so no line is cut twice.
          const seen = h && (view === 'top' ? h.n.y > 0.6 : view === 'below' ? h.n.y < -0.6 : Math.abs(h.n.y) <= 0.6 && h.n.x > 0.45);
          if (!seen) { last = null; continue; }
          h.p.addScaledVector(h.n, 0.005);
          if (last && last.p.distanceTo(h.p) < 0.5 && last.p.distanceTo(h.p) > 0.004) {
            const along = h.p.clone().sub(last.p).normalize();
            const s0 = new THREE.Vector3().crossVectors(last.n, along).normalize().multiplyScalar(width / 2), s1 = new THREE.Vector3().crossVectors(h.n, along).normalize().multiplyScalar(width / 2);
            const q = [last.p.clone().sub(s0), last.p.clone().add(s0), h.p.clone().add(s1), h.p.clone().sub(s1)].map((v) => v.toArray());
            strips[on].push([q[0], q[2], q[1]], [q[0], q[3], q[2]]);
          }
          last = h;
        }
      });
    }
    both((g) => { for (const on of ['body', 'nac', 'fin']) soup(strips[on], M.gap, undefined, g, 30); });
    for (const [o] of wingAxes) soup(strips.wing, M.gap, undefined, o, 30);
  }

  // MARK: Chin guns; a plain cover on the racers
  if (racer) prism([[0.3, -1.8], [0.22, -1.98], [-0.22, -1.98], [-0.3, -1.8]], 8.0, 8.9, M.paint, { bevel: 0.04 });
  else {
    lathe([[0.3, 0.12], [0.34, 0.0], [0.34, -0.16], [0.26, -0.22]], 0, -1.86, 8.42, M.steel, 'y', { segments: 20 });
    prism([[0.34, -2.14], [0.4, -2.24], [0.36, -2.36], [0.24, -2.42], [-0.24, -2.42], [-0.36, -2.36], [-0.4, -2.24], [-0.34, -2.14], [-0.24, -2.04], [0.24, -2.04]], 8.05, 8.8, M.dark, { bevel: 0.05 });
    box(0.26, 0.1, 0.05, 0, -2.2, 8.82, M.lamp); box(0.36, 0.04, 0.08, 0, -2.11, 8.82, M.white); box(0.4, 0.03, 0.4, 0, -2.43, 8.45, M.white); box(0.2, 0.04, 0.26, 0, -2.44, 8.45, M.dark);
    cylinder(0.12, 1.1, 0, -2.24, 8.42, M.black, 'x', { segments: 14 });
    both((g) => {
      const p = { parent: g }, x = 0.8, y = -2.25;
      box(0.04, 0.42, 0.6, 0.53, y, 8.42, M.steel, p); bar([0.55, y + 0.1, 8.2], [0.68, y + 0.12, 8.2], 0.05, 0.05, M.dark, p);
      box(0.2, 0.28, 1.35, x, y, 8.7, M.dark, p);
      for (const d of [1, -1]) {
        slab([[9.35, 0.12], [9.1, 0.2], [8.3, 0.24], [7.95, 0.2], [7.95, 0.13], [9.3, 0.08]].map(([z, h]) => [z, h * d]), x - 0.09, x + 0.13, M.white, { ...p, bevel: 0.025 }).position.y = y;
        // Swept guards at both ends.
        tube([[x + 0.1, y + 0.12 * d, 9.3], [x + 0.24, y + 0.14 * d, 9.55], [x + 0.24, y + 0.1 * d, 9.35], [x + 0.12, y + 0.08 * d, 9.15]], 0.018, M.white, p);
        tube([[x + 0.1, y + 0.16 * d, 8.25], [x + 0.25, y + 0.18 * d, 7.92], [x + 0.25, y + 0.1 * d, 8.08], [x + 0.12, y + 0.08 * d, 8.4]], 0.018, M.white, p);
      }
      cylinder(0.075, 0.05, x + 0.11, y, 8.72, M.steel, 'x', { ...p, segments: 14 }); for (let i = 0; i < 4; i++) box(0.03, 0.06, 0.035, x + 0.11, y, 8.42 - i * 0.055, M.orange, p);
      box(0.12, 0.14, 0.3, x, y, 9.48, M.steel, p); cylinder(0.05, 0.42, x, y, 9.78, M.dark, 'z', { ...p, segments: 10 }); for (let i = 0; i < 6; i++) cylinder(0.062, 0.03, x, y, 9.66 + i * 0.06, M.steel, 'z', { ...p, segments: 10 });
      lathe([[0.045, 0], [0.028, 0.5], [0.024, 0.68], [0.032, 0.69], [0.032, 0.74], [0.012, 0.74]], x, y, 9.96, M.steel, 'z', { parent: g, segments: 10 });
    });
  }

  if (!cargo) {
    // MARK: Closed belly: a smooth module in place of the rack, with the racers' engine or a hatch at its end
    const mid = (z) => keelY(z), out = (z) => keelX(z);
    const panel = [[-0.5, 0.94, 0.02], [-0.75, 0.93, 0.09], [-2.0, 0.92, 0.2], [-3.6, 0.92, 0.24], [-4.9, 0.9, 0.2], [-6.3, 0.86, 0.12], [-6.75, 0.82, 0.02]];
    skin(panel.map(([z, k, d]) => whole([[0, mid(z) + 0.12], [out(z) * k, mid(z) + 0.12], [out(z) * k, mid(z) - 0.02 - d * 0.35], [out(z) * k * 0.66, mid(z) - 0.03 - d], [0, mid(z) - 0.03 - d]].map(([x, y]) => [x, y, z]))), M.pod, { crease: 18 });
    const flat = (z) => mid(z) - 0.03 - curve([[-6.75, 0.02], [-6.3, 0.12], [-4.9, 0.2], [-3.6, 0.24], [-2, 0.2], [-0.75, 0.09]])(z);
    const plate = (pts, h, m) => shell(pts, (x, z) => flat(z) + 0.04, (x, z) => flat(z) - h, m, { cell: 0.6, round: 0.015, crease: 25 });
    plate([[-0.42, -0.95], [0.42, -0.95], [0.3, -1.75], [-0.3, -1.75]], 0.035, M.paint); for (let i = 0; i < 4; i++) bar([-0.28 + i * 0.02, flat(-1.1 - i * 0.16) - 0.045, -1.1 - i * 0.16], [0.28 - i * 0.02, flat(-1.1 - i * 0.16) - 0.045, -1.1 - i * 0.16], 0.04, 0.03, M.dark);
    both((g) => {
      bar([0.72, flat(-1.0) + 0.0, -1.0], [0.34, flat(-3.3) - 0.01, -3.3], 0.05, 0.05, M.dark, { parent: g }); bar([0.34, flat(-3.3) - 0.01, -3.3], [0.5, flat(-5.0) - 0.01, -5.0], 0.05, 0.05, M.dark, { parent: g });
      for (const z of [-1.5, -2.6, -4.2]) box(0.1, 0.03, 0.26, 0.6 - (z < -3 ? 0.14 : 0), flat(z) + 0.0, z, M.steel, { parent: g, turn: [-0.27, 0, 0] });
      box(0.22, 0.04, 0.05, 0.86, flat(-0.72) + 0.05, -0.72, M.lamp, { parent: g });
    });
    box(0.3, 0.05, 0.12, 0, flat(-2.3) - 0.01, -2.3, M.steel, { turn: [-0.27, 0, 0] });
    if (racer) {
      // Engine under the tail: a squared housing with a pale frame around two small nozzles.
      slab([[-7.5, 0.5], [-7.62, 0.34], [-7.5, -0.1], [-7.2, -0.22], [-5.6, -0.72], [-5.35, -0.6], [-5.35, -0.2], [-7.0, 0.35]], -0.5, 0.5, M.dark, { bevel: 0.05 });
      both((g) => { slab([[-7.4, 0.3], [-7.44, -0.05], [-7.1, -0.16], [-5.9, -0.54], [-5.9, -0.3]], 0.5, 0.6, M.paint, { parent: g, bevel: 0.03 }); for (let i = 0; i < 6; i++) box(0.03, 0.2, 0.09, 0.61, -0.33 + i * 0.055, -6.1 - i * 0.18, M.black, { parent: g }); });
      const back = group('', 0, 0.12, -7.56); back.rotation.x = -0.3; // −Z looks aft, a little down
      const q = { parent: back };
      box(0.92, 0.42, 0.1, 0, 0, 0, M.black, { ...q, bevel: 0.03 });
      for (const x of [-0.45, 0.45]) box(0.05, 0.4, 0.06, x, 0, -0.06, M.white, q); for (const y of [-0.2, 0.2]) box(0.7, 0.045, 0.06, 0, y, -0.06, version === 'gamma' ? M.cap : M.white, q);
      for (const x of [-0.22, 0.22]) { cylinder(0.155, 0.1, x, 0, -0.07, M.steel, 'z', { ...q, segments: 20 }); cylinder(0.125, 0.06, x, 0, -0.1, M.black, 'z', { ...q, segments: 20 }); cylinder(0.09, 0.05, x, 0, -0.115, M.glow, 'z', { ...q, segments: 18 }); }
      for (let i = 0; i < 6; i++) box(0.09, 0.03, 0.1, -0.3 + i * 0.12, -0.27, 0.05, M.steel, q);
      for (let i = 0; i < 5; i++) box(0.7, 0.03, 0.06, 0, -0.43 + i * 0.05 - 0.29, -5.75 - i * -0.0 - i * 0.16, M.steel, { turn: [-0.3, 0, 0] });
    } else {
      // Cabin hatch at the tail, grated, in the hull's colour.
      plate([[-0.5, -4.55], [0.5, -4.55], [0.62, -4.85], [0.55, -6.55], [-0.55, -6.55], [-0.62, -4.85]], 0.06, M.paint);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) { const z = -5.95 - r * 0.13; box(0.05, 0.02, 0.05, -0.36 + c * 0.09, flat(z) - 0.065, z, M.black, { turn: [-0.27, 0, 0] }); }
      for (const z of [-4.75, -6.45]) bar([-0.45, flat(z) - 0.06, z], [0.45, flat(z) - 0.06, z], 0.05, 0.04, M.dark);
      both((g) => { bar([0.7, flat(-4.8) + 0.03, -4.8], [0.6, flat(-6.5) + 0.03, -6.5], 0.06, 0.1, M.dark, { parent: g }); box(0.06, 0.05, 0.3, 0.44, flat(-5.2) - 0.06, -5.2, M.steel, { parent: g, turn: [-0.27, 0, 0] }); });
    }
    both((g) => box(0.18, 0.03, 0.05, 0.2, 0.36, -7.47, M.navRed, { parent: g }));
  }
  // MARK: Cargo rack under the tail
  let arm, rack;
  if (cargo) {
    // The rack is drawn at rest along the sloping belly. Two equal and opposite arms lower it straight down.
    const ARM = { length: 0.85, start: 52 };
    const a0 = ARM.start * RAD;
    arm = group('CargoArm', 0, 0, -3.15); rack = group('CargoRack', 0, Math.sin(a0) * ARM.length, Math.cos(a0) * ARM.length, arm);
    arm.position.y = -0.95 - Math.sin(a0) * ARM.length; arm.position.z = -3.15 - Math.cos(a0) * ARM.length;
    {
      // Local axes of the rack: level once lowered, so it is built level and tilted at rest.
      const p = { parent: rack };
      for (const x of [-0.72, 0, 0.72]) box(x ? 0.1 : 0.05, 0.14, 4.7, x, 0, 0, M.dark, p);
      for (let i = 0; i < 5; i++) box(1.5, 0.12, 0.13, 0, 0.0, -2.28 + i * 1.14, M.paint, p);
      for (let c = 0; c < 4; c++) {
        const z = -1.71 + c * 1.14;
        for (const x of [-0.35, 0.35]) {
          for (let i = 0; i < 4; i++) box(0.58, 0.05, 0.05, x, -0.03, z + 0.08 + i * 0.1, M.steel, p);
          box(0.6, 0.06, 0.4, x, 0.0, z - 0.25, M.dark, p); box(0.3, 0.05, 0.05, x, -0.04, z - 0.25, M.steel, p);
        }
      }
      for (const x of [-0.66, 0.66]) for (const z of [-2.1, 2.1]) box(0.14, 0.05, 0.08, x, -0.09, z, M.lamp, p);
      // Clamps gripping the sides.
      for (const x of [-0.82, 0.82]) for (const z of [-1.3, 0.9]) { box(0.1, 0.26, 0.24, x, 0.1, z, M.olive, p); box(0.06, 0.4, 0.1, x * 1.02, 0.26, z, M.dark, p); }
    }
    // Bay fittings: rails, ceiling ribs, lights.
    both((g) => {
      bar([0.9, -1.35, -0.7], [0.72, 0.1, -5.7], 0.05, 0.12, M.steel, { parent: g }); bar([0.9, -0.9, -0.7], [0.74, 0.3, -5.6], 0.06, 0.06, M.olive, { parent: g });
      for (const z of [-1.4, -2.9, -4.4]) box(0.08, 0.5, 0.18, bayX(z) - 0.06, (roofY(z) + keelY(z)) / 2, z, M.bone, { parent: g, turn: [-0.27, 0, 0] });
    });
    ribbon([-0.5, -3, -5.8].map((z) => [-bayX(z) + 0.01, roofY(z) - 0.012, z]), [-0.5, -3, -5.8].map((z) => [bayX(z) - 0.01, roofY(z) - 0.012, z]), M.black, [0, -5, -3]);
    for (let i = 0; i < 7; i++) { const z = -0.9 - i * 0.75; box(1.6, 0.07, 0.1, 0, roofY(z) - 0.04, z, M.dark, { turn: [-0.21, 0, 0] }); }
    // Tail hatch closing the bay, hinged at the stern.
    const hatch = group('CargoHatch', 0, 0.24, -7.12);
    {
      const p = { parent: hatch }, k = 0.27;
      slab([[0.02, 0], [0.05, -0.05], [1.22, -0.05 - 1.2 * k], [1.24, -1.2 * k + 0.06]], -0.56, 0.56, M.dark, { ...p, bevel: 0.02 });
      both((g) => { slab([[0.3, -0.13], [0.5, -0.2], [1.15, -0.375], [1.2, -0.38], [1.2, -0.36]], 0.44, 0.58, M.bone, { parent: g, bevel: 0.01 }); bar([0.12, -0.17, 0.4], [0.3, -0.25, 0.7], 0.03, 0.02, M.white, { parent: g }); box(0.18, 0.03, 0.05, 0.2, -0.09, 0.1, M.navRed, { parent: g, turn: [0.27, 0, 0] }); }, hatch);
      for (const z of [0.55, 0.75, 0.95]) box(0.5, 0.02, 0.05, 0, -0.06 - z * k, z, M.black, { ...p, turn: [0.27, 0, 0] });
    }
  }

  // MARK: Landing gear, drawn deployed; stowed once baked
  const GROUND = -3.06;
  const wheel = (parent, x, y, z, r, w) => {
    lathe([[r * 0.6, -w / 2], [r * 0.9, -w / 2], [r, -w * 0.28], [r, w * 0.28], [r * 0.9, w / 2], [r * 0.6, w / 2]], x, y, z, M.rubber, 'x', { parent, segments: 28 });
    lathe([[0, -w * 0.4], [r * 0.3, -w * 0.42], [r * 0.34, -w * 0.3], [r * 0.6, -w * 0.36], [r * 0.6, w * 0.36], [r * 0.34, w * 0.3], [r * 0.3, w * 0.42], [0, w * 0.4]], x, y, z, M.white, 'x', { parent, segments: 24 });
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; cylinder(r * 0.05, w * 0.8, x, y + Math.cos(a) * r * 0.46, z + Math.sin(a) * r * 0.46, M.dark, 'x', { parent, segments: 6 }); }
  };
  const PIVOT = { main: [2.5, -0.55, -0.75], nose: [0, -1.72, 7.1] };
  const mainGear = (name, s) => {
    const g = group(name, PIVOT.main[0] * s, PIVOT.main[1], PIVOT.main[2]);
    g.scale.x = s;
    const r = 0.38, y = GROUND - PIVOT.main[1] + r, z = -0.5, p = { parent: g };
    cylinder(0.1, 0.34, 0, 0, 0, M.dark, 'x', p); bar([0, 0, 0], [0, y * 0.55, z * 0.45], 0.17, 0.17, M.white, p); bar([0, y * 0.4, z * 0.35], [0, y + 0.03, z * 0.96], 0.1, 0.1, M.steel, p);
    cylinder(0.11, 0.1, 0, y * 0.5, z * 0.42, M.steel, 'y', p); cylinder(0.12, 0.05, 0, y * 0.58, z * 0.46, M.dark, 'y', p);
    // Trailing link.
    for (const x of [-0.06, 0.06]) { bar([x, y * 0.46, z * 0.4], [x, y * 0.6, z * 1.7], 0.03, 0.06, M.white, p); bar([x, y * 0.6, z * 1.7], [x, y * 0.97, z * 1.05], 0.03, 0.06, M.white, p); }
    cylinder(0.05, 0.2, 0, y * 0.6, z * 1.7, M.steel, 'x', { ...p, segments: 10 }); cylinder(0.05, 0.4, 0.14, y, z, M.steel, 'x', { ...p, segments: 10 });
    tube([[0.08, -0.1, 0.02], [0.1, y * 0.5, z * 0.3], [0.07, y * 0.9, z * 0.8]], 0.012, M.black, p);
    wheel(g, 0.27, y, z, r, 0.2);
    return g;
  };
  const mains = [mainGear('Gear_R', 1), mainGear('Gear_L', -1)];
  const nose = group('Gear_F', ...PIVOT.nose);
  {
    const r = 0.27, y = GROUND - PIVOT.nose[1] + r, z = -0.12, p = { parent: nose };
    cylinder(0.07, 0.4, 0, 0, 0, M.dark, 'x', p); bar([0, 0, 0], [0, y * 0.62, z * 0.6], 0.11, 0.11, M.white, p); bar([0, y * 0.5, z * 0.5], [0, y * 0.72, z], 0.07, 0.07, M.steel, p);
    for (const x of [-0.11, 0.11]) bar([x, y * 0.66, z * 0.7], [x, y, z], 0.03, 0.06, M.white, p); box(0.26, 0.06, 0.1, 0, y * 0.66, z * 0.7, M.white, p); cylinder(0.03, 0.26, 0, y, z, M.steel, 'x', { ...p, segments: 10 });
    bar([0, y * 0.35, z * 0.3], [0, 0.0, -0.32], 0.05, 0.05, M.steel, p); cylinder(0.05, 0.06, 0, y * 0.4, 0.05, M.lamp, 'z', { ...p, segments: 10 });
    wheel(nose, 0, y, z, r, 0.14);
  }
  // Doors: closed as built, just proud of the skin.
  const bottom = (z, x) => { const q = nac(z), a = q[7], b = q[6]; return a[1] + ((x - a[0]) * (b[1] - a[1])) / (b[0] - a[0]); };
  const door = (name, s, x0, x1, hx) => {
    const zm = -1.45, hy = bottom(zm, hx) - 0.03, g = group(name, hx * s, hy, zm);
    g.scale.x = s;
    // The engine's belly is flat over the length of the door.
    const outline = x1 > 2.7 ? [[x0, 0.62], [x1, 0.45], [x1, -3.1], [x0 + 0.12, -3.3], [x0, -3.05], [x0 + 0.1, -2.2], [x0, -1.9], [x0, -0.7], [x0 + 0.1, -0.5]] : [[x0, 0.5], [x1, 0.62], [x1 + 0.1, -0.5], [x1, -0.7], [x1, -1.9], [x1 + 0.1, -2.2], [x1, -3.05], [x0, -2.95]];
    const o = group('', -hx, -hy, -zm, g);
    shell(outline, (x, z) => bottom(z, x) + 0.0, (x, z) => bottom(z, x) - 0.05, M.hull, { parent: o, cell: 0.6, round: 0.012 });
    for (const z of [0, -1.2, -2.4]) box((x1 - x0) * 0.7, 0.05, 0.08, (x0 + x1) / 2, bottom(z, (x0 + x1) / 2) + 0.012, z, M.dark, { parent: o });
    return g;
  };
  const outer = [door('GearDoor_R', 1, 2.42, 3.1, 3.1), door('GearDoor_L', -1, 2.42, 3.1, 3.1)];
  const inner = [door('GearDoor_IR', 1, 1.95, 2.4, 1.95), door('GearDoor_IL', -1, 1.95, 2.4, 1.95)];
  both((g) => { const zs = [0.4, -0.5, -1.45, -2.2, -2.95]; ribbon(zs.map((z) => [2.02, bottom(z, 2.02) - 0.008, z]), zs.map((z) => [3.04, bottom(z, 3.04) - 0.008, z]), M.black, [2.5, -9, -1], { parent: g }); });
  const noseDoor = (name, s) => {
    const g = group(name, 0.34 * s, -2.07, 7.0);
    g.scale.x = s;
    const o = group('', -0.34, 2.07, -7.0, g);
    shell([[0.012, 7.65], [0.34, 7.55], [0.36, 6.15], [0.012, 6.15]], (x, z) => keelY(z) - 0.035, (x, z) => keelY(z) - 0.07, M.hull, { parent: o, cell: 0.6, round: 0.01 });
    return g;
  };
  const noseDoors = [noseDoor('GearDoor_FR', 1), noseDoor('GearDoor_FL', -1)];
  { const zs = [7.6, 7.3, 6.8, 6.2]; ribbon(zs.map((z) => [-0.3, keelY(z) - 0.036, z]), zs.map((z) => [0.3, keelY(z) - 0.036, z]), M.black, [0, -9, 7]); }

  // MARK: Bake
  // Occlusion is computed with the gear down and its doors open, the rest as in flight.
  const open = [[outer[0], 96], [outer[1], -96], [inner[0], -96], [inner[1], 96], [noseDoors[0], 96], [noseDoors[1], -96]];
  for (const [o, a] of open) o.rotation.z = a * RAD;
  if (cargo) rack.rotation.x = Math.atan2(1.63, 5.35); // along the belly in flight
  const boxMap = (p, n) => { const [x, y, z] = n.map(Math.abs); return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 3.2); };
  const model = bake(THREE, root, {
    moving: ['Canopy', 'Step', 'Step_Low', ...(cargo ? ['CargoArm', 'CargoRack', 'CargoHatch'] : []), 'Wing_R', 'Wing_L', 'Gear_R', 'Gear_L', 'Gear_F', 'GearDoor_R', 'GearDoor_L', 'GearDoor_IR', 'GearDoor_IL', 'GearDoor_FR', 'GearDoor_FL'],
    share: { Gear_L: 'Gear_R', GearDoor_L: 'GearDoor_R', GearDoor_IL: 'GearDoor_IR', GearDoor_FL: 'GearDoor_FR' },
    keep: (x, y, z) => (cargo && Math.abs(x) < 1 && z < -0.3 && z > -7 && y < 0.7) || (Math.abs(x) > 1.8 && Math.abs(x) < 3.2 && y < -0.3 && z < 0.8 && z > -3.4) || (Math.abs(x) > 3.9 && Math.abs(x) < 4.1) || (Math.abs(x) < 0.4 && y < -1.9 && z > 6 && z < 7.8),
    noShadow: ['Glass', 'Gap', 'Screen', 'Lamp', 'Accent', 'EngineGlow', 'NavRed', 'NavGreen'],
    maxEdge: 1.3,
    uv: (material, p, n) => {
      if (material.name !== 'Hull') return boxMap(p, n);
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      if (up > 0.6) return sheetTop(p[0], p[2]);
      if (up < -0.6) return sheetBelow(p[0], p[2]);
      if (Math.abs(n[2] / l) > 0.86) return PLAIN;
      return sheetSide(p[1], p[2]);
    },
  });
  for (const [o] of open) o.rotation.z = 0;
  for (const o of mains) o.rotation.x = STOW.main * RAD;
  nose.rotation.x = STOW.nose * RAD;
  return model;
}
