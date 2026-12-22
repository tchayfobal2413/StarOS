// Original RSI Polaris, modelled by hand from public reference views (above, below, port, front, rear
// and close-ups, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are
// drawn here, and brand emblems are left out.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 166 × 82 × 47 m in flight,
// 36 m tall once landed (booms folded, legs out).
// Named nodes for the app (angles in web/models/rsi-polaris.json):
// - "Ramp": belly cargo ramp, hinged at its aft edge, +X lowers its front end to the ground.
// - "SideDoorR/L": side cargo doors, hinged at their lower edge; "SideDoorMid*" and "SideDoorEnd*" are
//   the two leaves folded against their outer face, which unfold into one long ramp down to the ground.
// - "HangarDoorR/L": the two halves of the dorsal hangar door, hinged at their outer edge.
// - "Gear_*" (folded = as stored, +90° about X deploys them), "GearDoor*" (well doors), "Boom*" (the four
//   booms of the engine pods, folded along the pods when landed).
// Materials named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, curve, rounded, clamp } from '../asgard/detail.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// MARK: - Measures: pixels of 2560 px wide reference views, about 15 px a metre

const ZA = (px) => (1288 - px) / 15; // view from above
const XA = (py) => (719 - py) / 15;
const ZB = (px) => (1285 - px) / 14.86; // view from below
const XB = (py) => (720 - py) / 14.86;
/** [x, z, radius] outlines from pixels of the view from above, or below. */
const above = (...pts) => pts.map(([px, py, r]) => (r === undefined ? [XA(py), ZA(px)] : [XA(py), ZA(px), r]));
const below = (...pts) => pts.map(([px, py, r]) => (r === undefined ? [XB(py), ZB(px)] : [XB(py), ZB(px), r]));

const GROUND = -18.4;

// Main hull, half sections: z, deck height, deck edge x, upper corner x y, lower corner x y,
// door head x y, chine x y, belly edge x y.
const STATIONS = [
  [72.4, 1.7, 4.0, 5.0, 0.2, 5.3, -1.4, 5.0, -2.6, 4.5, -3.3, 3.6, -3.8],
  [69.4, 2.3, 5.2, 8.0, -0.2, 8.2, -1.7, 7.7, -3.0, 6.8, -4.2, 5.2, -4.8],
  [61, 3.8, 6.6, 10.2, 0.2, 10.6, -2.2, 9.6, -3.9, 8.0, -5.4, 5.5, -5.8],
  [50, 4.9, 7.2, 12.0, 0.8, 12.4, -2.6, 11.0, -4.5, 8.6, -6.8, 5.2, -7.6],
  [44, 5.5, 7.7, 12.8, 1.0, 12.9, -2.8, 11.8, -4.8, 9.2, -8.3, 5.6, -10.6],
  [39, 5.9, 8.2, 13.2, 1.1, 13.4, -3.2, 12.4, -5.0, 9.6, -8.9, 6.2, -11.8],
  [24, 6.6, 11.0, 15.2, 1.6, 15.2, -4.0, 14.0, -5.0, 10.6, -9.2, 7.6, -11.8],
  [18.2, 6.9, 11.8, 17.0, 1.8, 17.0, -4.2, 16.0, -5.0, 11.1, -9.8, 8.4, -11.8],
  [-1.2, 8.0, 14.3, 22.0, 3.0, 21.0, -4.6, 16.0, -5.0, 11.1, -9.8, 9.4, -11.8],
  [-12, 8.75, 16.1, 24.0, 4.0, 22.5, -4.8, 18.0, -5.6, 13.6, -10.4, 11.6, -11.8],
  [-16.5, 9.05, 16.8, 25.0, 4.3, 24.0, -4.8, 21.0, -6.0, 17.0, -10.3, 14.6, -11.8],
  [-28, 9.8, 18.0, 27.0, 4.8, 26.0, -4.6, 21.6, -6.4, 17.3, -10.4, 14.9, -11.8],
  [-38.5, 9.8, 18.0, 27.4, 4.6, 26.5, -4.5, 22.0, -6.4, 17.2, -10.3, 14.8, -11.8],
  [-44.4, 9.0, 16.4, 27.0, 3.6, 26.0, -4.3, 21.6, -6.3, 16.4, -10.0, 14.2, -11.4],
  [-49.6, 8.1, 14.8, 24.8, 2.6, 24.6, -4.0, 20.4, -6.2, 14.6, -9.5, 11.8, -10.7],
  [-50.6, 7.95, 14.5, 20.4, 2.4, 20.4, -3.9, 17.6, -6.1, 13.6, -9.3, 11.2, -10.5],
  [-56, 7.0, 12.2, 16.4, 1.9, 16.4, -3.6, 14.2, -5.4, 11.6, -8.0, 9.6, -9.1],
  [-64, 5.4, 8.9, 10.9, 1.6, 10.9, -2.9, 9.8, -4.2, 8.6, -5.8, 7.2, -6.8],
  [-75.5, 3.6, 4.9, 6.0, 1.4, 6.0, -1.9, 5.6, -2.7, 5.2, -3.4, 4.6, -3.7],
];
const column = (i) => curve(STATIONS.map((r) => [r[0], r[i]]));
const [deckY, deckX, upX, upY, lowX, lowY, headX, headY, chineX, chineY, bellyX, bellyY] = Array.from({ length: 12 }, (_, i) => column(i + 1));
const section = (z) => [[0, deckY(z)], [deckX(z), deckY(z)], [deckX(z) + 0.7, deckY(z) - 0.45], [upX(z), upY(z)], [lowX(z), lowY(z)], [headX(z), headY(z)], [chineX(z), chineY(z)], [bellyX(z), bellyY(z)], [0, bellyY(z)]];

// Side sponsons: outer face, top and bottom.
const sponsonX = curve(above([945, 425], [1240, 335], [1290, 309], [1510, 233], [1560, 209], [1690, 175], [1748, 172], [1753, 208], [1890, 214], [1960, 240], [2030, 297]).map(([x, z]) => [z, x]));
const sponsonTop = curve([[22.9, 0.3], [3, 2.1], [0, 2.9], [-14.8, 3.6], [-27, 4.1], [-40, 3.6], [-49.6, 1.6]]);
const sponsonLow = curve([[22.9, -3.2], [3, -5.0], [0, -5.6], [-14.8, -6.3], [-27, -6.8], [-40, -6.4], [-49.6, -4.4]]);
const SPONSON = { fore: 22.8, aft: -49.4 };

/** Height of the upper side of the ship at (x, z): deck, flank, then sponson. */
const topY = (x, z) => {
  const ax = Math.abs(x), p = section(z);
  let y = -1e3;
  for (let i = 0; i < 3; i++) {
    if (ax <= p[i + 1][0]) { const t = clamp((ax - p[i][0]) / (p[i + 1][0] - p[i][0])); y = p[i][1] + t * (p[i + 1][1] - p[i][1]); break; }
  }
  if (z < SPONSON.fore && z > SPONSON.aft) {
    const xo = sponsonX(z), h = sponsonTop(z);
    y = Math.max(y, ax < xo - 2 ? h : h - (ax - xo + 2) * 1.05);
  }
  return y === -1e3 ? p[3][1] : y;
};
/** Height of the underside at (x, z). */
const lowSide = (x, z) => {
  const ax = Math.abs(x), p = section(z);
  let y = 1e3;
  for (let i = 8; i > 4; i--) {
    if (ax <= p[i - 1][0]) { const t = clamp((ax - p[i][0]) / (p[i - 1][0] - p[i][0])); y = p[i][1] + t * (p[i - 1][1] - p[i][1]); break; }
  }
  if (z < SPONSON.fore && z > SPONSON.aft && ax > p[5][0]) {
    const xo = sponsonX(z), h = sponsonLow(z);
    y = Math.min(y, ax < xo - 2 ? h : h + (ax - xo + 2) * 1.05);
  }
  return y === 1e3 ? p[4][1] : y;
};

// Openings, half width at z (0 = closed).
const HANGAR = [[0, -1.8], [6.6, -1.8], [13.6, -8.6], [15.5, -27], [15.5, -38], [12.6, -49.2], [0, -49.2]];
const hangarHalf = curve([[-1.8, 6.6], [-8.6, 13.6], [-27, 15.5], [-38, 15.5], [-49.2, 12.6]]);
const RAMP = { fore: -1.4, aft: -21.4, x: 3.7 };
const DOOR = { fore: 17.2, aft: -0.3 };
const NOSE_WELL = { fore: 37.2, aft: 22.8, x: 4.3 };
const REAR_WELL = { fore: -29, aft: -43.8, x0: 4.2, x1: 13.7 };

// MARK: - Markings: one drawn sheet: top, underside and flank of one half of the ship

const SHEET = 2048;
const KZ = SHEET / 167; // pixels a metre, along the ship
const KTOP = 21, KLOW = 17, KSIDE = 24;
const LOW0 = 830, SIDE0 = 1470;
const sheetTop = (x, z) => [((83.5 - z) * KZ) / SHEET, 1 - (Math.min(Math.abs(x), 39) * KTOP + 4) / SHEET];
const sheetLow = (x, z) => [((83.5 - z) * KZ) / SHEET, 1 - (LOW0 + Math.min(Math.abs(x), 37) * KLOW) / SHEET];
const sheetSide = (y, z) => [((83.5 - z) * KZ) / SHEET, 1 - (SIDE0 + clamp(11 - y, 0, 23.5) * KSIDE) / SHEET];
const BLUE = '#3f74d8', RED = '#a03a34', AMBER = '#c08a34', PALE = '#ffffff';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(23);
  g.fillStyle = '#cfcfcf';
  g.fillRect(0, 0, SHEET, SHEET);

  // Everything below is drawn in reference pixels: to(px, py) gives the sheet's pixels.
  let to;
  const path = (points) => { g.beginPath(); points.forEach((p, i) => { const [x, y] = to(...p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); };
  /** A panel line: a dark groove with a worn, lighter edge. */
  const line = (points, width = 1.5, color = 'rgba(18,19,22,0.8)') => {
    path(points); g.lineWidth = 0.8; g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.save(); g.translate(1.1, 1.1); g.stroke(); g.restore();
    path(points); g.lineWidth = width; g.strokeStyle = color; g.stroke();
  };
  const fill = (points, color) => { path(points); g.fillStyle = color; g.fill(); };
  const stripe = (points, width, color) => { path(points); g.lineWidth = width; g.strokeStyle = color; g.stroke(); };
  /** Hazard stripes in a rectangle. */
  const hazard = (x0, y0, x1, y1, color, n = 6, lean = 0.6) => {
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) fill([[x0 + i * w, y1], [x0 + (i + 0.5) * w, y1], [x0 + (i + 0.5 + lean) * w, y0], [x0 + (i + lean) * w, y0]], color);
  };
  /** Irregular plates between two edges y0(px), y1(px), split again and again down to about `size` pixels. */
  const plating = (px0, px1, y0, y1, size = 44, thin = 24) => {
    const P = (px, t) => [px, y0(px) + (y1(px) - y0(px)) * t];
    const split = (a, b, t0, t1, depth) => {
      const w = b - a, h = Math.abs(y1((a + b) / 2) - y0((a + b) / 2)) * (t1 - t0);
      const canW = w > size * 1.5, canH = h > thin * 2;
      if ((!canW && !canH) || (depth > 3 && rnd() < 0.16)) {
        const tone = rnd(), mid = (a + b) / 2;
        fill([P(a, t0), P(mid, t0), P(b, t0), P(b, t1), P(mid, t1), P(a, t1)], tone < 0.6 ? `rgba(0,0,0,${tone * 0.22})` : `rgba(255,255,255,${(tone - 0.6) * 0.3})`);
        stripe([P(a, t1), P(a, t0), P(mid, t0), P(b, t0)], 0.9, `rgba(20,21,24,${0.3 + rnd() * 0.4})`);
        if (rnd() < 0.25) { const [q, m] = P(a + w * (0.2 + rnd() * 0.4), t0 + (t1 - t0) * (0.25 + rnd() * 0.5)); fill([[q, m - 1.1], [q + 6, m - 1.1], [q + 6, m + 1.1], [q, m + 1.1]], rnd() < 0.7 ? 'rgba(25,26,29,0.8)' : 'rgba(240,240,240,0.75)'); }
        return;
      }
      const c = 0.28 + rnd() * 0.44;
      if (canW && (!canH || w / size > h / thin)) { split(a, a + w * c, t0, t1, depth + 1); split(a + w * c, b, t0, t1, depth + 1); }
      else { split(a, b, t0, t0 + (t1 - t0) * c, depth + 1); split(a, b, t0 + (t1 - t0) * c, t1, depth + 1); }
    };
    for (let a = px0; a < px1; a += 180) split(a, Math.min(a + 180, px1), 0, 1, 0);
  };
  const flat = (y) => () => y;

  // Seen from above (pixels of the reference view; centre line at 719).
  to = (px, py) => { const [u, v] = sheetTop(XA(py), ZA(px)); return [u * SHEET, (1 - v) * SHEET]; };
  g.save(); g.beginPath(); g.rect(0, 0, SHEET, LOW0 - 6); g.clip();
  const edge = (px) => 719 - deckX(ZA(px)) * 15;
  plating(205, 2430, edge, flat(719));
  plating(205, 2050, (px) => 719 - Math.max(upX(ZA(px)), 1) * 15, edge);
  plating(945, 2030, (px) => 719 - sponsonX(ZA(px)) * 15, (px) => 719 - Math.min(upX(ZA(px)), sponsonX(ZA(px)) - 1) * 15);
  plating(255, 640, flat(430), flat(560)); plating(2110, 2540, flat(110), flat(420)); plating(2140, 2540, flat(420), flat(590));
  plating(2410, 2540, flat(590), flat(719), 60, 30);
  // The dark band along the deck's edge.
  const band = [];
  for (let px = 880; px <= 2400; px += 40) band.push([px, edge(px) - 7]);
  stripe(band, 9, 'rgba(24,25,28,0.55)');
  for (const p of [
    [[205, 655], [230, 642], [340, 642], [352, 655], [352, 719]], [[285, 719], [285, 655], [305, 640]], [[355, 655], [460, 655]],
    [[362, 700], [362, 668], [376, 658], [450, 658]], [[880, 505], [1000, 560], [1010, 590], [1080, 600]], [[985, 560], [1070, 575], [1070, 600]],
    [[1060, 540], [1150, 545], [1250, 540], [1350, 540], [1310, 598]], [[1310, 598], [1262, 553], [1350, 540]], [[1150, 545], [1180, 590], [1175, 620]],
    [[1290, 530], [1330, 510], [1410, 478]], [[1240, 620], [1300, 600], [1310, 610]], [[1015, 660], [1040, 645], [1066, 655], [1050, 690], [1015, 690], [1015, 660]],
    [[1070, 645], [1130, 655], [1070, 680], [1070, 645]], [[1100, 690], [1110, 672], [1300, 672]],
  ]) line(p);
  // Hangar door: frames, seams and hatches.
  for (const p of [
    [[1322, 660], [1322, 625], [1400, 545], [1690, 505]], [[1345, 655], [1345, 628], [1412, 545], [1420, 533], [1610, 520], [1640, 525], [1688, 582], [1688, 600]],
    [[1360, 645], [1360, 630], [1425, 555]], [[1420, 560], [1470, 620], [1550, 620], [1600, 598], [1690, 598]], [[1345, 652], [1560, 652], [1610, 625], [1690, 625]],
    [[1700, 480], [1700, 640]], [[1712, 480], [1712, 640]], [[1722, 515], [1782, 515], [1802, 540], [1802, 612], [1722, 612], [1722, 515]], [[1745, 530], [1770, 530], [1782, 560], [1748, 565], [1745, 530]],
    [[1712, 640], [1800, 640]], [[1690, 660], [1690, 719]], [[1690, 660], [1715, 640]], [[1435, 719], [1435, 690], [1420, 680], [1322, 680]], [[1500, 719], [1500, 700], [1540, 680], [1640, 680], [1680, 660]],
    [[1850, 480], [1850, 719]], [[1870, 500], [1870, 610]], [[1870, 612], [2040, 612]], [[1955, 612], [1955, 560], [2010, 500]], [[1870, 690], [1870, 676], [1930, 676], [1940, 690], [1940, 719]],
    [[1960, 640], [1960, 719]], [[1790, 652], [1828, 690], [1828, 719]], [[1720, 700], [1720, 680], [1780, 672], [1800, 690]],
    [[2070, 570], [2075, 560], [2170, 590]], [[2070, 570], [2070, 670]], [[2170, 590], [2170, 640], [2200, 690]],
  ]) line(p, 1.7);
  line([[1410, 478], [1500, 474], [1660, 470], [1700, 470], [1860, 470]], 1.3, RED);
  // Zigzag seam of pale hazard cord.
  for (const p of [[[1694, 480], [1694, 640]], [[1788, 478], [1794, 500], [1816, 512], [1816, 640], [1832, 652], [1832, 690], [1838, 719]]]) {
    path(p); g.lineWidth = 6; g.strokeStyle = 'rgba(30,31,34,0.9)'; g.stroke();
    g.setLineDash([5, 5]); path(p); g.lineWidth = 4.5; g.strokeStyle = '#e8e8e4'; g.stroke(); g.setLineDash([]);
  }
  for (let i = 0; i < 5; i++) fill([[1322 + i * 18, 680], [1332 + i * 18, 680], [1350 + i * 18, 660], [1340 + i * 18, 660]], 'rgba(45,46,50,0.8)');
  hazard(1762, 562, 1776, 574, AMBER, 4); hazard(1274, 505, 1300, 522, AMBER, 6); hazard(1515, 468, 1572, 485, '#e6e6e2', 8);
  hazard(648, 622, 688, 632, '#e6e6e2', 6); hazard(380, 640, 402, 648, '#e6e6e2', 4);
  // Flank plate and its blue edge, sponson marks.
  for (const p of [
    [[1000, 480], [1030, 455], [1180, 415], [1250, 412], [1345, 470]], [[1180, 415], [1150, 440], [1080, 460]], [[1140, 440], [1200, 465], [1205, 480]],
    [[1235, 410], [1250, 432], [1330, 470]], [[1310, 450], [1320, 445], [1430, 430], [1445, 405]], [[1400, 470], [1430, 445], [1590, 400]],
    [[1120, 400], [1200, 380], [1255, 372], [1290, 385]], [[1240, 340], [1310, 380]], [[1290, 310], [1310, 330]], [[1395, 295], [1410, 315], [1440, 305], [1430, 280], [1395, 295]],
    [[1515, 270], [1500, 310], [1400, 345]], [[1530, 270], [1524, 330]], [[1610, 245], [1625, 210], [1650, 180]], [[1680, 235], [1690, 270], [1730, 290]], [[1605, 340], [1690, 305], [1800, 300]],
    [[1605, 340], [1605, 365], [1700, 390], [1950, 385]], [[2000, 350], [2020, 360], [2025, 410]],
  ]) line(p);
  stripe([[945, 421], [1100, 376], [1232, 341]], 9, BLUE);
  stripe([[1290, 386], [1480, 398], [1664, 412], [1664, 424]], 8, BLUE);
  stripe([[690, 516], [735, 524], [845, 497], [965, 466]], 11, BLUE);
  stripe([[325, 601], [352, 612], [478, 610]], 9, BLUE);
  hazard(1440, 392, 1500, 403, '#e6e6e2', 4); hazard(1050, 456, 1135, 466, RED, 12); hazard(1140, 368, 1158, 373, AMBER, 3); hazard(1005, 408, 1040, 424, '#2a2b2e', 4);
  stripe([[1615, 256], [1565, 275], [1570, 288], [1640, 270], [1645, 250], [1615, 256]], 1.2, RED);
  g.restore();

  // Seen from below (centre line at 720).
  to = (px, py) => { const [u, v] = sheetLow(XB(py), ZB(px)); return [u * SHEET, (1 - v) * SHEET]; };
  g.save(); g.beginPath(); g.rect(0, LOW0 - 2, SHEET, SIDE0 - LOW0 - 2); g.clip();
  g.fillStyle = '#ffffff'; g.fillRect(0, LOW0 - 2, SHEET, SIDE0 - LOW0);
  const keel = (px) => 720 - bellyX(ZB(px)) * 14.86;
  plating(205, 2420, keel, flat(720));
  plating(205, 2420, (px) => 720 - lowX(ZB(px)) * 14.86, keel);
  plating(945, 2030, (px) => 720 - sponsonX(ZB(px)) * 14.86, (px) => 720 - Math.min(lowX(ZB(px)), sponsonX(ZB(px)) - 1) * 14.86);
  plating(255, 640, flat(430), flat(560)); plating(2110, 2520, flat(110), flat(590)); plating(2400, 2520, flat(590), flat(720), 60, 30);
  for (const p of [
    [[1500, 470], [1500, 560], [1540, 560]], [[1500, 560], [1520, 640], [1660, 640]], [[1700, 505], [1700, 660]], [[1660, 500], [1700, 480], [1840, 470], [1960, 520], [1960, 670]],
    [[1965, 545], [2000, 560], [2000, 640]], [[2010, 545], [2010, 650], [2070, 680]], [[2080, 580], [2090, 650]], [[2140, 540], [2210, 620], [2215, 660]],
    [[600, 590], [840, 575], [930, 560], [930, 600]], [[450, 590], [380, 650]], [[490, 580], [480, 625], [600, 625]], [[1300, 600], [1500, 545]], [[1300, 660], [1300, 720]],
    [[1010, 640], [1060, 640], [1070, 690], [1070, 720]], [[1000, 680], [1000, 720]], [[1080, 660], [1290, 680]], [[1160, 625], [1260, 625], [1260, 645], [1160, 645], [1160, 625]],
  ]) line(p);
  hazard(505, 590, 570, 618, RED, 4); hazard(1410, 402, 1450, 412, '#e6e6e2', 4); hazard(1545, 655, 1600, 668, '#e6e6e2', 6); hazard(1912, 670, 1930, 688, AMBER, 4);
  stripe([[945, 425], [1100, 382], [1228, 347]], 8, BLUE);
  stripe([[1130, 392], [1190, 374]], 3, '#59d8d0');
  stripe([[690, 522], [735, 530], [845, 507]], 9, BLUE);
  g.restore();

  // Seen from the side (pixels of the port view; the sponsons are nearer, hence the 15.6).
  to = (px, py) => { const [u, v] = sheetSide((722 - py) / 15.2, (1284 - px) / 15.2); return [u * SHEET, (1 - v) * SHEET]; };
  g.save(); g.beginPath(); g.rect(0, SIDE0 - 4, SHEET, SHEET - SIDE0 + 4); g.clip();
  plating(60, 2520, flat(560), flat(900), 60, 26);
  for (const p of [
    [[945, 720], [1270, 712], [1270, 775], [945, 770]], [[1280, 705], [1300, 720], [1300, 770], [1280, 785]], [[1312, 690], [1500, 680]], [[1312, 800], [1500, 810]],
    [[1515, 655], [1515, 825]], [[1550, 690], [1550, 790]], [[1500, 710], [1500, 780], [1480, 790], [1350, 790]], [[1545, 700], [1625, 700], [1660, 745], [1625, 785], [1545, 785]],
    [[1590, 650], [1650, 700], [1740, 710], [1880, 700]], [[1590, 835], [1650, 790], [1740, 780], [1880, 790]], [[1040, 720], [1080, 742], [1040, 770]], [[1115, 725], [1200, 725], [1200, 762], [1115, 762], [1115, 725]],
    [[985, 725], [1005, 745], [985, 768]], [[560, 850], [700, 800], [900, 810]], [[620, 845], [900, 850]], [[690, 872], [900, 868]],
  ]) line(p);
  stripe([[945, 709], [1222, 691]], 8, BLUE); stripe([[945, 772], [1222, 792]], 8, BLUE);
  hazard(1520, 665, 1540, 688, '#e6e6e2', 3); hazard(1520, 790, 1540, 812, '#e6e6e2', 3); hazard(1130, 724, 1195, 760, '#e6e6e2', 5);
  stripe([[1545, 716], [1610, 716]], 1.2, RED); stripe([[1545, 770], [1610, 770]], 1.2, RED);
  g.restore();

  // Dirt and scratches.
  for (let i = 0; i < 260; i++) {
    const x = rnd() * SHEET, y = rnd() * SHEET, r = 4 + rnd() * 16;
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(20,20,22,${0.05 + rnd() * 0.14})`); s.addColorStop(1, 'rgba(20,20,22,0)');
    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.userData.mimeType = 'image/jpeg';
  return texture;
}

/** The ship's name, for three small quads. */
function nameSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 40;
  const g = canvas.getContext('2d');
  g.strokeStyle = PALE; g.lineWidth = 5; g.lineJoin = 'bevel';
  // Square letters, drawn stroke by stroke.
  const letters = { P: [[0, 1, 0, 0, 1, 0, 1, 0.55, 0, 0.55]], O: [[0, 0, 1, 0, 1, 1, 0, 1, 0, 0]], L: [[0, 0, 0, 1, 1, 1]], A: [[0, 1, 0, 0, 1, 0, 1, 1], [0, 0.6, 1, 0.6]], R: [[0, 1, 0, 0, 1, 0, 1, 0.55, 0, 0.55], [0.5, 0.55, 1, 1]], I: [[0.5, 0, 0.5, 1]], S: [[1, 0, 0, 0, 0, 0.5, 1, 0.5, 1, 1, 0, 1]] };
  [...'POLARIS'].forEach((c, i) => {
    for (const s of letters[c]) {
      g.beginPath();
      for (let k = 0; k < s.length; k += 2) g.lineTo(8 + i * 35 + s[k] * 26, 6 + s[k + 1] * 28);
      g.stroke();
    }
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// MARK: - The ship

/** Metres covered by the panel tile, and how many tiles the 0–1 range holds (its UVs fit 16 bits). */
const TILE = 8, TILES = 24;

export function buildPolaris(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(TILES, TILES); panels.userData.mimeType = 'image/jpeg';
  const sheet = hullSheet(THREE);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x646567, { map: sheet, roughness: 0.5 }),
    skin: mat('DoorSkin', 0x646567, { map: sheet, roughness: 0.5 }),
    paint: mat('Paint', 0x4d4e51, { map: panels, roughness: 0.5 }),
    dark: mat('Dark', 0x2d2e31, { map: panels, metalness: 0.4, roughness: 0.55 }),
    black: mat('Black', 0x15161a, { metalness: 0.45, roughness: 0.65 }),
    steel: mat('Steel', 0xa6a8ab, { metalness: 0.85, roughness: 0.35 }),
    blue: mat('Accent', 0x2455b4, { metalness: 0.2, roughness: 0.45 }),
    red: mat('Red', 0x8a2f28, { roughness: 0.6 }),
    amber: mat('Amber', 0xb5711c, { roughness: 0.6 }),
    white: mat('White', 0x8f908d, { roughness: 0.6 }),
    glass: mat('Glass', 0x0d1c28, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.45 }),
    screen: mat('Screen', 0x2f8fe0, { emissive: 0x1a66b8, emissiveIntensity: 0.7 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xd6e6ff, emissiveIntensity: 1.6 }),
    glow: mat('EngineGlow', 0x7cc8ff, { emissive: 0x2f9dff, emissiveIntensity: 2.2 }),
    navRed: mat('NavRed', 0xb01414, { emissive: 0xff1208, emissiveIntensity: 0.9 }),
    wall: mat('Bay', 0x6e7681, { map: panels, roughness: 0.6 }),
    floor: mat('BayFloor', 0x2d323a, { map: panels, roughness: 0.6 }),
    decal: mat('Decal', 0xd8d8d4, { map: nameSheet(THREE), transparent: true, roughness: 0.6 }),
  };
  const root = new THREE.Group();
  root.name = 'RSIPolaris';
  const kit = detailKit(THREE, root);
  const { soup, shell, skin, loft, slab, prism, lathe, cylinder, group } = kit;
  /** Small parts are plain boxes: a chamfer would not be seen on a ship this size. */
  const box = (w, h, l, x, y, z, material, { bevel = 0, ...o } = {}) => {
    if (bevel >= 0.12 && Math.min(w, h, l) >= 0.4) return kit.box(w, h, l, x, y, z, material, { bevel, ...o });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), material);
    Object.assign(m.userData, { crease: 20, maxEdge: 6 });
    if (o.name) m.name = o.name;
    m.position.set(x, y, z);
    if (o.turn) m.rotation.set(...o.turn);
    (o.parent ?? root).add(m);
    return m;
  };
  /** Bar from a to b, section w × h. */
  const bar = (a, b, w, h, material, o = {}) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const m = box(w, h, A.distanceTo(B), 0, 0, 0, material, o);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    const z = B.sub(A).normalize();
    const x = new THREE.Vector3().crossVectors(Math.abs(z.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), z).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return m;
  };
  const rnd = random(5);
  const side = (s) => (s > 0 ? 'R' : 'L');

  // Fixed parts of the port half are built twice, the second time mirrored.
  const half = (fn) => { for (const s of [1, -1]) { const g = group('', 0, 0, 0); g.scale.x = s; fn(g, s); } };

  /** Raised plate on the upper side: outline of [x, z], `h` proud of the hull. */
  const pad = (parent, outline, h, material = M.hull, o = {}) =>
    shell(o.radius === 0 ? outline : rounded(outline, o.radius ?? 0.25, 1), (x, z) => topY(x, z) + (o.base ?? 0) + h, (x, z) => topY(x, z) - 0.4, material, { parent, cell: o.cell ?? 3, round: o.round ?? 0.08, crease: 25 });
  /** Same under the ship. */
  const under = (parent, outline, h, material = M.hull, o = {}) =>
    shell(o.radius === 0 ? outline : rounded(outline, o.radius ?? 0.25, 1), (x, z) => lowSide(x, z) + 0.4, (x, z) => lowSide(x, z) - h, material, { parent, cell: o.cell ?? 3, round: o.round ?? 0.08, crease: 25 });
  /** A frame whose +Y points out of the surface: [x, y, z], normal, turned `a` about it. */
  const mount = (parent, p, n, a = 0) => {
    const g = group('', ...p, parent);
    const Y = new THREE.Vector3(...n).normalize(), X = new THREE.Vector3().crossVectors(Y, Math.abs(Y.z) > 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)).normalize();
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y)));
    g.rotateY(a);
    return g;
  };
  const slope = (f, x, z, sign = 1) => { const e = 0.3; return [(-sign * (f(x + e, z) - f(x - e, z))) / (2 * e), sign, (-sign * (f(x, z + e) - f(x, z - e))) / (2 * e)]; };
  const onTop = (parent, x, z, a) => mount(parent, [x, topY(x, z), z], slope(topY, x, z), a);
  const onLow = (parent, x, z, a) => mount(parent, [x, lowSide(x, z), z], slope(lowSide, x, z, -1), a);

  // MARK: Details used in several places (each in a frame whose +Y points out).
  /** Oval manoeuvring thruster in its recess. */
  const rcs = (g, l = 5, w = 2) => {
    const oval = (a, b) => rounded([[-b, -a], [b, -a], [b, a], [-b, a]], b * 0.95, 3);
    shell(oval(l / 2, w / 2), 0.16, -0.2, M.steel, { parent: g, cell: 9, round: 0.08 });
    shell(oval(l / 2 - 0.2, w / 2 - 0.18), 0.19, -0.1, M.black, { parent: g, cell: 9, round: 0 });
    for (const k of [-1, 1]) {
      lathe([[0.55, 0.1], [0.55, 0.34], [0.36, 0.38], [0.3, 0.2], [0, 0.2]], 0, 0, k * l * 0.17, M.dark, 'y', { parent: g, segments: 10 });
      box(0.16, 0.3, l * 0.3, 0.42 * k, 0.24, 0, M.steel, { parent: g });
    }
  };
  /** Small ball turret of the point defence. */
  const pdc = (g) => {
    cylinder(0.55, 0.35, 0, 0.15, 0, M.black, 'y', { parent: g, segments: 12 });
    box(1.1, 0.8, 1.0, 0, 0.75, 0, M.dark, { parent: g, bevel: 0.2 });
    for (const k of [-1, 1]) box(0.22, 0.9, 0.7, 0.62 * k, 0.75, 0, M.red, { parent: g, bevel: 0.06 });
    cylinder(0.22, 0.5, 0, 1.25, 0, M.steel, 'y', { parent: g, segments: 8 });
    cylinder(0.13, 2.0, 0, 0.8, 1.3, M.black, 'z', { parent: g, segments: 6 });
  };
  const vent = (g, w, l, n, material = M.black) => {
    box(w, 0.24, l, 0, 0.05, 0, M.dark, { parent: g, bevel: 0.08 });
    for (let i = 0; i < n; i++) box(w * 0.8, 0.12, (l / n) * 0.45, 0, 0.18, -l / 2 + (l / n) * (i + 0.5), material, { parent: g });
  };
  const hatch = (g, w, l) => {
    box(w, 0.26, l, 0, 0.06, 0, M.paint, { parent: g, bevel: 0.09 });
    box(w * 0.68, 0.14, l * 0.68, 0, 0.17, 0, M.dark, { parent: g, bevel: 0.05 });
  };
  /** Pipes, boxes and struts of an open recess, between x0 x1 and z0 z1, on the plane y = 0. */
  const works = (g, x0, x1, z0, z1, n, deep = 0.7) => {
    const w = x1 - x0, l = z1 - z0;
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * w, z = z0 + rnd() * l, m = [M.dark, M.paint, M.steel, M.black][Math.floor(rnd() * 4)];
      if (rnd() < 0.45) cylinder(0.1 + rnd() * 0.16, Math.min(l * 0.8, 1.5 + rnd() * 5), x, 0.1 + rnd() * deep, clamp(z, z0 + l * 0.35, z1 - l * 0.35), m, 'z', { parent: g, segments: 6 });
      else box(0.3 + rnd() * w * 0.3, 0.3 + rnd() * deep, 0.4 + rnd() * 1.6, clamp(x, x0 + 0.4, x1 - 0.4), 0.2, clamp(z, z0 + 0.8, z1 - 0.8), m, { parent: g });
    }
  };
  /** Bars through a list of points. */
  const rail = (parent, pts, w, h, material) => { for (let i = 0; i + 1 < pts.length; i++) bar(pts[i], pts[i + 1], w, h, material, { parent }); };

  // MARK: Main hull, with its openings.
  const breaks = new Set(STATIONS.map((r) => r[0]));
  for (const z of [...HANGAR.map((p) => p[1]), RAMP.fore, RAMP.aft, DOOR.fore, DOOR.aft, NOSE_WELL.fore, NOSE_WELL.aft, REAR_WELL.fore, REAR_WELL.aft]) breaks.add(z);
  const inside = (z, o) => z < o.fore && z > o.aft;
  /** Solid spans of a facet at height z, as fractions from its first corner to its second. */
  const solid = (f, z, mid) => {
    if (f === 0 && mid < -1.8 && mid > -49.2) return [[hangarHalf(z) / deckX(z), 1]];
    if (f === 5 && inside(mid, DOOR)) return [];
    if (f === 7) {
      const u = (x) => 1 - x / bellyX(z);
      if (inside(mid, NOSE_WELL)) return [[0, u(NOSE_WELL.x)]];
      if (inside(mid, RAMP)) return [[0, u(RAMP.x)]];
      if (inside(mid, REAR_WELL)) return [[0, u(REAR_WELL.x1)], [u(REAR_WELL.x0), 1]];
    }
    return [[0, 1]];
  };
  half((g) => {
    const zs = [...breaks].sort((a, b) => b - a), tris = [];
    const at = (z, f, u) => { const p = section(z); return [p[f][0] + (p[f + 1][0] - p[f][0]) * u, p[f][1] + (p[f + 1][1] - p[f][1]) * u, z]; };
    for (let i = 0; i + 1 < zs.length; i++) {
      const [za, zb] = [zs[i], zs[i + 1]], mid = (za + zb) / 2;
      for (let f = 0; f < 8; f++) {
        const A = solid(f, za, mid), B = solid(f, zb, mid);
        A.forEach(([u0, u1], k) => {
          const [a, b, c, d] = [at(za, f, u0), at(za, f, u1), at(zb, f, B[k][1]), at(zb, f, B[k][0])];
          tris.push([a, b, c], [a, c, d]);
        });
      }
    }
    for (const [z, flip] of [[zs[0], true], [zs.at(-1), false]]) {
      const p = section(z).map(([x, y]) => [x, y, z]);
      for (let k = 1; k + 1 < p.length; k++) tris.push(flip ? [p[0], p[k + 1], p[k]] : [p[0], p[k], p[k + 1]]);
    }
    // Quads above run from the deck's middle outward and aft: outward faces.
    soup(tris.map((t) => [...t]), M.hull, null, g, 24);
  });

  /** Box-like room open on one side: walls round `outline` ([x, z]) from y(z) to `end`, then a floor. */
  const well = (outline, y, end, wall, floor, parent = root) => {
    const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length, cz = outline.reduce((s, p) => s + p[1], 0) / outline.length;
    const tris = [];
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length];
      const a = [p[0], y(p[1]), p[1]], b = [q[0], y(q[1]), q[1]], c = [q[0], end, q[1]], d = [p[0], end, p[1]];
      const n = new THREE.Vector3().crossVectors(new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
      const inward = n.x * (cx - a[0]) + n.z * (cz - a[2]) > 0;
      tris.push(...(inward ? [[a, b, c], [a, c, d]] : [[c, b, a], [d, c, a]]));
    });
    soup(tris, wall, null, parent, 20);
    const up = y(cz) > end, fl = [];
    for (let i = 1; i + 1 < outline.length; i++) {
      const t = [outline[0], outline[i], outline[i + 1]].map(([x, z]) => [x, end, z]);
      const ny = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]);
      if (ny > 0 !== up) t.reverse();
      fl.push(t);
    }
    soup(fl, floor, null, parent, 20);
  };

  // MARK: Dorsal hangar, seen once its doors are open.
  const HF = 1.2; // hangar floor
  const hangarLine = [...HANGAR.slice(1, -1), ...HANGAR.slice(1, -1).reverse().map(([x, z]) => [-x, z])];
  well(hangarLine, (z) => deckY(z) - 0.02, HF, M.wall, M.floor);
  half((g) => {
    const edge = HANGAR.slice(1, -1);
    // Lamps under the rim, orange band and kerb along the walls, ribs with lamps.
    const inset = (k) => edge.map(([x, z], i) => [x - k * (i === 0 ? 0.4 : 1), z + (i === 0 ? -k : i === 4 ? k : i === 1 ? -k * 0.5 : 0)]);
    const run = (k, y, w, h, m) => rail(g, inset(k).map(([x, z]) => [x, typeof y === 'function' ? y(z) : y, z]), w, h, m);
    run(0.5, (z) => deckY(z) - 0.85, 0.3, 0.34, M.lamp);
    run(0.4, (z) => deckY(z) - 1.4, 0.7, 0.5, M.dark);
    run(0.08, 2.4, 0.14, 0.5, M.amber);
    run(0.5, HF + 0.15, 1.0, 0.3, M.dark);
    run(1.05, HF + 0.32, 0.14, 0.1, M.amber);
    for (const z of [-11, -17, -23, -29, -35, -41]) {
      const x = hangarHalf(z), h = deckY(z) - 1.8;
      bar([x - 0.25, h, z], [x - 0.9, HF, z], 0.7, 0.7, M.dark, { parent: g });
      box(0.1, 1.5, 0.4, x - 0.72, h - 1.2, z, M.lamp, { parent: g, turn: [0, 0, -0.1] });
    }
    // Bay doors with hazard stripes, lockers, tanks.
    for (const z of [-20, -38]) {
      const x = hangarHalf(z) - 0.12;
      box(0.2, 3.4, 4.2, x, HF + 1.8, z, M.dark, { parent: g, bevel: 0.06 });
      for (let i = 0; i < 6; i++) box(0.08, 0.34, 1.1, x - 0.13, HF + 2.8, z - 1.6 + i * 0.64, i % 2 ? M.black : M.white, { parent: g, turn: [0.7, 0, 0] });
      box(0.1, 0.16, 3.0, x - 0.2, HF + 3.7, z, M.lamp, { parent: g });
    }
    for (const z of [-26, -27.1]) { cylinder(0.5, 2.4, hangarHalf(z) - 0.8, HF + 1.3, z, M.dark, 'y', { parent: g, segments: 12 }); cylinder(0.52, 0.25, hangarHalf(z) - 0.8, HF + 2.0, z, M.white, 'y', { parent: g, segments: 12 }); }
    // Floor markings.
    rail(g, [[0, HF + 0.04, -8], [6, HF + 0.04, -8], [9.6, HF + 0.04, -13], [9.6, HF + 0.04, -40], [6, HF + 0.04, -45], [0, HF + 0.04, -45]], 0.3, 0.03, M.amber);
    for (let i = 0; i < 6; i++) box(0.5, 0.03, 3.4, 0.6 + i * 1.05, HF + 0.04, -11.2, M.white, { parent: g, turn: [0, 0.6, 0] });
    for (let i = 0; i < 6; i++) box(0.5, 0.03, 3.0, 0.6 + i * 1.05, HF + 0.04, -42.6, M.white, { parent: g, turn: [0, 0.6, 0] });
    for (const x of [3, 6.4]) box(0.08, 0.03, 24, x, HF + 0.03, -27, M.white, { parent: g });
    for (const z of [-15, -23, -31, -39]) box(0.24, 0.1, 0.24, 9.6, HF + 0.06, z, M.navRed, { parent: g });
  });
  // Forward and aft walls: wide doors.
  for (const [z, d] of [[-1.95, -1], [-49.05, 1]]) {
    box(6.4, 3.6, 0.2, 0, HF + 1.9, z, M.dark, { bevel: 0.06 });
    for (let i = 0; i < 9; i++) box(0.36, 1.2, 0.08, -2.5 + i * 0.62, HF + 2.9, z + 0.14 * d, i % 2 ? M.black : M.white, { turn: [0, 0, 0.7] });
    box(5, 0.16, 0.1, 0, HF + 3.95, z + 0.1 * d, M.lamp);
  }
  // A small fighter parked inside (an invented shape).
  {
    const g = group('', 0, HF, -27);
    shell(rounded([[0, 8.6], [0.9, 5.4], [1.7, 1], [2.0, -5.6], [1.2, -6.6], [-1.2, -6.6], [-2.0, -5.6], [-1.7, 1], [-0.9, 5.4]], 0.4, 2), (x, z) => 2.5 - Math.abs(x) * 0.35 - Math.max(0, z) * 0.1, (x, z) => 1.0 + Math.abs(x) * 0.15 + Math.max(0, z) * 0.04, M.white, { parent: g, cell: 1.2, round: 0.12 });
    loft([{ z: 4.4, p: [[-0.3, 1.9], [0.3, 1.9], [0.25, 2.1], [-0.25, 2.1]] }, { z: 2.6, p: [[-0.6, 2.0], [0.6, 2.0], [0.35, 2.85], [-0.35, 2.85]] }, { z: 0, p: [[-0.6, 2.1], [0.6, 2.1], [0.35, 2.8], [-0.35, 2.8]] }], M.black, { parent: g, radius: 0.1 });
    for (const s of [1, -1]) {
      shell([[1.6 * s, 1], [6.6 * s, -4.4], [6.6 * s, -5.8], [1.6 * s, -4.4]], 1.75, 1.5, M.white, { parent: g, cell: 4, round: 0.05 });
      bar([1.9 * s, 1.77, 0.4], [6.5 * s, 1.77, -4.6], 0.16, 0.05, M.blue, { parent: g });
      cylinder(0.75, 4.2, 1.5 * s, 1.75, -5.2, M.dark, 'z', { parent: g, segments: 12 });
      cylinder(0.12, 3, 3.4 * s, 1.45, 0.6, M.black, 'z', { parent: g, segments: 6 });
      box(0.18, 1.8, 1.4, 2.2 * s, 2.9, -5.8, M.white, { parent: g, turn: [-0.35, 0, -0.25 * s] });
      bar([1.4 * s, 1.1, -3], [1.9 * s, 0.1, -3.4], 0.2, 0.2, M.steel, { parent: g });
    }
    bar([0, 1.1, 3.6], [0, 0.1, 3.9], 0.2, 0.2, M.steel, { parent: g });
  }
  // Rim round the opening.
  half((g) => rail(g, HANGAR.slice(0, -1).concat([[0, -49.2]]).map(([x, z], i) => [x + (i > 0 && i < 6 ? 0.28 : 0), deckY(z) + 0.04, z + (i < 2 ? 0.28 : i > 4 ? -0.28 : 0)]), 0.56, 0.3, M.dark));

  // The two halves of its door.
  const hinge = { x: 16.1, y: 10.15, z: -27 };
  for (const s of [1, -1]) {
    const leaf = group(`HangarDoor${side(s)}`, hinge.x * s, hinge.y, hinge.z);
    const local = (pts) => pts.map(([x, z, ...r]) => [(x - hinge.x) * s, z - hinge.z, ...r]);
    const lift = (h) => (x, z) => deckY(z + hinge.z) - hinge.y + h;
    const plate = (pts, h, m, o = {}) => shell(rounded(local(pts), o.radius ?? 0.25, 1), lift(h), lift(o.low ?? h - 0.35), m, { parent: leaf, cell: o.cell ?? 3.2, round: 0.08, crease: 25 });
    plate([[0.06, -1.95], [6.5, -1.95], [13.42, -8.7], [15.32, -27], [15.32, -38], [12.45, -49.05], [0.06, -49.05]], 0.1, M.skin, { radius: 0.05, low: -0.45, cell: 2.6 });
    // Raised plates and frames, as on the view from above.
    const A = (...p) => above(...p);
    plate(A([1430, 552], [1445, 543], [1605, 530], [1632, 534], [1676, 588], [1600, 590], [1552, 612], [1478, 612]), 0.34, M.skin);
    plate(A([1364, 640], [1364, 632], [1418, 566], [1462, 620], [1470, 628], [1548, 628], [1560, 640]), 0.3, M.skin);
    plate(A([1722, 515], [1782, 515], [1802, 540], [1802, 612], [1722, 612]), 0.36, M.skin);
    plate(A([1745, 545], [1768, 545], [1784, 565], [1784, 596], [1745, 596]), 0.5, M.paint);
    plate(A([1872, 506], [1950, 520], [1950, 604], [1872, 604]), 0.26, M.skin);
    plate(A([1964, 604], [1964, 565], [2012, 530], [2030, 532], [2030, 604]), 0.3, M.skin);
    plate(A([1874, 716], [1874, 680], [1928, 680], [1938, 694], [1938, 716]), 0.4, M.paint);
    plate(A([1505, 716], [1505, 702], [1542, 684], [1636, 684], [1676, 704], [1676, 716]), 0.34, M.skin);
    plate(A([1328, 716], [1328, 690], [1418, 690], [1430, 700], [1430, 716]), 0.42, M.paint);
    plate(A([1725, 716], [1725, 684], [1778, 676], [1796, 692], [1796, 716]), 0.36, M.paint);
    const y = (z, h) => deckY(z) - hinge.y + h;
    const seam = (pts, w, h, m, up = 0.2) => rail(leaf, local(pts).map(([x, z]) => [x, y(z + hinge.z, up), z]), w, h, m);
    seam(A([1322, 660], [1322, 625], [1400, 552], [1560, 517], [1688, 507]), 0.34, 0.3, M.paint);
    seam(A([1345, 654], [1560, 654], [1612, 626], [1688, 626]), 0.3, 0.26, M.paint);
    seam(A([1704, 494], [1704, 640]), 0.5, 0.3, M.dark);
    seam(A([1852, 500], [1852, 606]), 0.34, 0.4, M.white, 0.24);
    seam(A([1846, 500], [1846, 606]), 0.5, 0.3, M.black);
    seam(A([1322, 668], [1688, 668]), 0.7, 0.24, M.paint);
    seam(A([1960, 616], [2034, 616]), 0.3, 0.26, M.dark);
    // Inside face: ribs, seen when open.
    for (let z = -8; z > -46; z -= 5) box(hangarHalf(z) - 1.6, 0.35, 0.4, (hangarHalf(z) / 2 - hinge.x) * s, y(z, -0.6), z - hinge.z, M.dark, { parent: leaf });
    for (const x of [3, 9]) for (const [z0, z1] of [[-6, -26], [-28, -46]]) { if (x > 8 && z0 === -6) z0; bar([(x - hinge.x) * s, y(Math.min(z0, -9), -0.62), Math.min(z0, -9) - hinge.z], [(x - hinge.x) * s, y(z1, -0.62), z1 - hinge.z], 0.4, 0.3, M.paint, { parent: leaf }); }
    for (const z of [-28.5, -33, -37]) cylinder(0.26, 1.6, 0, -0.35, z - hinge.z, M.dark, 'z', { parent: leaf, segments: 8 }); // hinge knuckles
  }

  // MARK: Cargo hold: one room through the ship, open at both side doors and at the belly ramp.
  const FLOOR = -9.8, ROOF = -3.3;
  const quad = (a, b, c, d, m, parent = root) => soup([[a, b, c], [a, c, d]], m, null, parent, 20);
  half((g) => {
    const X = 10.9, z0 = 17.6, z1 = -28.6, { fore, aft } = DOOR, r = RAMP;
    // Floor round the ramp's slot, roof, walls, and the frame of the side opening.
    quad([0, FLOOR, z0], [11.1, FLOOR, z0], [11.1, FLOOR, r.fore], [0, FLOOR, r.fore], M.floor, g);
    quad([r.x, FLOOR, r.fore], [X, FLOOR, r.fore], [X, FLOOR, z1], [r.x, FLOOR, z1], M.floor, g);
    quad([0, -11.3, r.aft], [r.x, -11.3, r.aft], [r.x, FLOOR, z1], [0, FLOOR, z1], M.floor, g);
    quad([r.x, -11.8, r.fore], [r.x, FLOOR, r.fore], [r.x, FLOOR, z1], [r.x, -11.8, z1], M.wall, g);
    quad([0, FLOOR, r.fore], [r.x, FLOOR, r.fore], [r.x, -11.8, r.fore], [0, -11.8, r.fore], M.wall, g);
    quad([0, ROOF, z0], [0, ROOF, z1], [X, ROOF, z1], [X, ROOF, z0], M.wall, g);
    quad([0, FLOOR, z0], [0, ROOF, z0], [X, ROOF, z0], [X, FLOOR, z0], M.wall, g);
    quad([0, FLOOR, z1], [X, FLOOR, z1], [X, ROOF, z1], [0, ROOF, z1], M.wall, g);
    quad([X, FLOOR, z0], [X, ROOF, z0], [X, ROOF, fore], [X, FLOOR, fore], M.wall, g);
    quad([X, FLOOR, aft], [X, ROOF, aft], [X, ROOF, z1], [X, FLOOR, z1], M.wall, g);
    quad([X, -5, fore], [X, ROOF, fore], [X, ROOF, aft], [X, -5, aft], M.wall, g);
    quad([X, -5, fore], [X, -5, aft], [16, -5, aft], [16, -5, fore], M.wall, g);
    soup([[[X, FLOOR, fore], [X, -5, fore], [16, -5, fore]], [[X, FLOOR, fore], [16, -5, fore], [11.1, FLOOR, fore]], [[16, -5, aft], [X, -5, aft], [X, FLOOR, aft]], [[11.1, FLOOR, aft], [16, -5, aft], [X, FLOOR, aft]]], M.wall, null, g, 20);
    for (const z of [14.5, 9.5, 4.5]) box(4.4, 0.08, 0.35, 13.2, -5.08, z, M.lamp, { parent: g });
    for (const x of [2.2, 7]) for (const [a, b] of [[16, 2], [-1, -26]]) box(0.35, 0.08, a - b, x, ROOF - 0.06, (a + b) / 2, M.lamp, { parent: g });
    for (let z = 16; z > -28; z -= 5.4) { box(0.5, 0.5, 0.6, X - 0.3, ROOF - 0.3, z, M.dark, { parent: g }); if (z < aft - 0.6) box(0.4, 6.4, 0.6, X - 0.2, (FLOOR + ROOF) / 2, z, M.dark, { parent: g }); }
    box(0.35, 0.04, 17.2, 10.6, FLOOR + 0.03, 8.4, M.amber, { parent: g });
    for (const z of [1.2, 15.8]) for (let i = 0; i < 6; i++) box(0.7, 0.03, 0.3, 9.6 - i * 1.3, FLOOR + 0.03, z, M.white, { parent: g, turn: [0, 0.6, 0] });
    // Ribs in the roof and stacked crates.
    for (let z = 12; z > -26; z -= 6) box(X, 0.4, 0.5, X / 2, ROOF - 0.2, z, M.dark, { parent: g });
    for (const [x, y, z, m] of [[7.8, 0, -6, M.paint], [7.8, 1, -6, M.dark], [7.8, 0, -8.7, M.paint], [7.8, 0, -13.5, M.dark], [7.8, 1, -13.5, M.paint], [7.8, 0, -16.2, M.white], [7.8, 0, -22, M.paint], [7.8, 1, -22, M.paint]]) {
      box(2.4, 2.3, 2.4, x, FLOOR + 1.2 + y * 2.4, z, m, { parent: g, bevel: 0.14 });
      box(2.46, 0.14, 2.46, x, FLOOR + 1.2 + y * 2.4, z, M.black, { parent: g });
      box(0.5, 0.3, 2.5, x, FLOOR + 1.9 + y * 2.4, z, M.amber, { parent: g });
    }
  });

  // Belly ramp, hinged at its aft edge.
  {
    const ramp = group('Ramp', 0, -11.3, RAMP.aft);
    const l = RAMP.fore - RAMP.aft - 0.12;
    box(7.3, 0.4, l, 0, -0.32, l / 2, M.paint, { parent: ramp, name: 'RampDoor', bevel: 0.08 });
    for (const s of [1, -1]) {
      box(0.35, 0.2, l - 0.6, 3.4 * s, -0.04, l / 2, M.dark, { parent: ramp });
      box(0.14, 0.05, l - 1, 3.12 * s, -0.09, l / 2, M.amber, { parent: ramp });
      box(0.4, 0.22, l * 0.9, 2.5 * s, -0.56, l / 2, M.dark, { parent: ramp });
      for (let i = 0; i < 4; i++) box(0.24, 0.24, 2.4, 1.35 * s, -0.56, 2.6 + i * 4.8, M.steel, { parent: ramp });
    }
    for (let i = 0; i < 18; i++) box(5.9, 0.06, 0.22, 0, -0.1, 0.9 + i * 1.08, i % 4 ? M.dark : M.black, { parent: ramp });
    box(3.4, 0.2, 5.4, 0, -0.56, 4.4, M.dark, { parent: ramp, bevel: 0.08 });
    box(6.9, 0.1, 0.5, 0, -0.16, l - 0.3, M.amber, { parent: ramp });
  }

  // Side doors: a leaf hinged on the chine with two more folded on its outer face.
  const dx = headX(5) - chineX(5), dy = headY(5) - chineY(5), doorSpan = Math.hypot(dx, dy), doorTilt = Math.atan2(dy, dx);
  for (const s of [1, -1]) {
    const o = -s; // the hull's outside, along the door's own y
    const L = doorSpan - 0.06, w = DOOR.fore - DOOR.aft - 0.12, t = 0.3, zc = (DOOR.fore + DOOR.aft) / 2;
    const door = group(`SideDoor${side(s)}`, chineX(5) * s, chineY(5), zc);
    door.rotation.z = s > 0 ? doorTilt : Math.PI - doorTilt;
    const mid = group(`SideDoorMid${side(s)}`, L, -2 * t * o, 0, door);
    const end = group(`SideDoorEnd${side(s)}`, -L, t * o, 0, mid);
    /** One leaf from x0, its walking face toward `up` (±1 along y), from y0 to y0 + t·o. */
    const leaf = (g, x0, y0, up, skin) => {
      const c = y0 + (t / 2) * o;
      box(L - 0.08, t - 0.06, w, x0 + L / 2, c, 0, skin, { parent: g, bevel: 0.05 });
      const f = c + up * (t / 2 - 0.02);
      for (let i = 0; i < 7; i++) box(0.12, 0.06, w - 1.4, x0 + 0.6 + (i * (L - 1.2)) / 6, f, 0, M.black, { parent: g });
      for (const k of [-1, -0.34, 0.34, 1]) box(L - 0.3, 0.07, 0.3, x0 + L / 2, f, k * (w / 2 - 0.4), Math.abs(k) === 1 ? M.steel : M.dark, { parent: g });
    };
    leaf(door, 0, -3 * t * o, -o, M.paint);
    leaf(mid, -L, 0, o, M.paint);
    leaf(end, 0, 0, -o, M.paint);
    // Outer face, what shows when the door is shut.
    const f = t * o + 0.02 * o;
    box(L * 0.5, 0.1, w * 0.72, L * 0.6, f, 0, M.dark, { parent: end, bevel: 0.05 });
    for (const k of [-1, 1]) {
      box(L * 0.8, 0.12, 0.5, L * 0.5, f, k * w * 0.43, M.dark, { parent: end, bevel: 0.05 });
      box(0.5, 0.14, 3.4, L * 0.8, f, k * w * 0.2, M.paint, { parent: end });
    }
    for (let i = 0; i < 11; i++) box(0.34, 0.06, 0.6, L * 0.44, f + 0.05 * o, -4 + i * 0.8, M.red, { parent: end, turn: [0, 0.6, 0] });
    for (let i = 0; i < 26; i++) box(0.2, 0.05, 0.3, L * 0.12, f, -w * 0.45 + i * w * 0.036, M.white, { parent: end });
    for (const k of [-1, 0, 1]) box(0.16, 0.06, 3, L * 0.24, f, k * w * 0.29, M.white, { parent: end });
    // Toe of the ramp.
    box(0.3, 0.06, w - 0.6, L - 0.3, -0.0 * o, 0, M.amber, { parent: end });
    for (const k of [-0.4, -0.2, 0, 0.2, 0.4]) cylinder(0.3, 1.2, 0, -0.2 * o, k * w, M.dark, 'z', { parent: door, segments: 8 });
  }

  // MARK: Fixed skin plates and details, port side and its mirror.
  half((g) => {
    // Nose cap and forward deck.
    pad(g, above([216, 719], [216, 657], [236, 645], [340, 645], [351, 655], [351, 719]), 0.22);
    pad(g, above([366, 719], [366, 672], [378, 661], [440, 661], [440, 719]), 0.2, M.paint);
    for (const [px, py] of [[388, 690], [420, 690], [388, 712], [420, 712]]) hatch(onTop(g, XA(py), ZA(px)), 1.0, 1.4);
    // Rails, sensors, lamps.
    box(0.4, 0.3, 2.0, XA(682), topY(3, ZA(238)) + 0.34, ZA(238), M.black, { parent: g });
    box(0.4, 0.3, 2.0, XA(682), topY(3, ZA(330)) + 0.34, ZA(330), M.black, { parent: g });
    // Central spine with its long capsule.
    const spineTop = (h) => (x, z) => topY(0, z) + h - Math.abs(x) * 0.12;
    shell(rounded(above([452, 719], [452, 692], [478, 680], [540, 680], [560, 686], [735, 688], [820, 692], [905, 700], [905, 719]), 0.2, 1), spineTop(1.05), (x, z) => topY(x, z) - 0.3, M.paint, { parent: g, cell: 3, round: 0.12 });
    loft([[ZA(470), 0.5, 1.2], [ZA(485), 1.25, 1.55], [ZA(545), 1.35, 1.75], [ZA(565), 0.9, 1.65], [ZA(735), 0.9, 1.6], [ZA(750), 1.5, 1.7], [ZA(815), 1.5, 1.6], [ZA(822), 1.2, 1.2]].map(([z, w, h]) => ({ z, p: [[0, topY(0, z) + 0.4], [w, topY(0, z) + 0.4], [w, topY(0, z) + h - 0.3, 0.1], [w - 0.45, topY(0, z) + h, 0.1], [0, topY(0, z) + h]] })), M.dark, { parent: g, radius: 0.02, steps: 1, crease: 30 });
    for (let i = 0; i < 9; i++) box(0.5, 0.3, 0.7, 0.55, topY(0, ZA(570 + i * 18)) + 1.7, ZA(570 + i * 18), i % 3 ? M.black : M.steel, { parent: g });
    for (const px of [682, 694]) box(0.9, 0.06, 0.4, 1.6, topY(0, ZA(px)) + 1.12, ZA(px), M.red, { parent: g });
    for (const px of [512, 540, 566, 596]) cylinder(0.3, 0.5, XA(684), topY(3, ZA(px)) + 0.4, ZA(px), M.steel, 'y', { parent: g, segments: 8 });
    // Shoulder humps beside the spine, with their amber floodlights and scoops.
    shell(rounded(above([490, 610], [620, 607], [622, 655], [505, 662], [490, 655]), 0.3, 2), (x, z) => topY(x, z) + 0.75, (x, z) => topY(x, z) - 0.4, M.paint, { parent: g, cell: 3, round: 0.12 });
    for (const px of [502, 529, 566, 593]) {
      const q = onTop(g, XA(625), ZA(px));
      box(1.5, 0.2, 1.4, 0, 0.8, 0, M.white, { parent: q, bevel: 0.06 });
      box(1.1, 0.12, 1.0, 0, 0.9, 0, M.amber, { parent: q });
    }
    loft([[ZA(632), 0.35], [ZA(640), 1.3], [ZA(690), 1.45], [ZA(722), 1.15], [ZA(740), 0.3]].map(([z, h]) => ({ z, p: [[XA(668), topY(3, z) - 0.2], [XA(604), topY(7, z) - 0.6], [XA(604), topY(7, z) + h - 0.35], [XA(612), topY(6.6, z) + h, 0.1], [XA(660), topY(4, z) + h, 0.1], [XA(668), topY(3.4, z) + h - 0.35]] })), M.paint, { parent: g, radius: 0.1, steps: 1 });
    // Neck between the humps and the turret deck, open works beside it.
    pad(g, above([740, 660], [905, 665], [965, 655], [972, 690], [972, 719], [910, 719], [910, 702], [740, 690]), 0.45, M.paint);
    pad(g, above([975, 719], [975, 668], [1040, 636], [1075, 640], [1310, 672], [1310, 719]), 0.5, M.paint);
    pad(g, above([1112, 719], [1112, 682], [1124, 674], [1296, 674], [1306, 684], [1306, 719]), 0.95, M.dark);
    pad(g, above([1130, 719], [1130, 694], [1150, 688], [1240, 688], [1250, 700], [1250, 719]), 1.3, M.paint);
    box(0.5, 0.4, 6.5, 0.5, topY(0, 7) + 1.4, ZA(1190), M.black, { parent: g });
    box(1.3, 0.8, 2.4, 0, topY(0, 5) + 1.5, ZA(1206), M.dark, { parent: g, bevel: 0.2 });
    for (const [py, w] of [[692, 0.3], [668, 0.4]]) box(w, 0.25, 5, XA(py), topY(2, ZA(1160)) + 1.1, ZA(1160), M.steel, { parent: g });
    bar([0.4, topY(0, ZA(1075)) + 0.9, ZA(1096)], [2.6, topY(0, ZA(1075)) + 0.9, ZA(1072)], 0.5, 0.4, M.white, { parent: g });
    box(3.2, 0.5, 2.6, 0.8, topY(0, ZA(1035)) + 0.6, ZA(1035), M.dark, { parent: g, bevel: 0.1 });
    for (let i = 0; i < 5; i++) box(2.6, 0.24, 0.24, 0.9, topY(0, ZA(1035)) + 0.95, ZA(1018 + i * 9), M.steel, { parent: g });
    pad(g, above([1018, 662], [1042, 648], [1064, 656], [1048, 688], [1018, 688]), 0.75, M.hull);
    pad(g, above([1072, 650], [1126, 656], [1076, 678]), 0.7, M.hull);
    {
      const q = onTop(g, XA(640), ZA(955), -0.1);
      box(1.3, 0.1, 9, 0, 0.02, 0, M.black, { parent: q });
      works(q, -0.6, 0.6, -4.4, 4.4, 12, 0.3);
    }
    // Deck beside the hangar: turret platform, hatches, sensors, triangular plates.
    pad(g, above([885, 512], [975, 552], [985, 565], [985, 600], [960, 614], [885, 622], [815, 600], [790, 560], [745, 560]), 0.35, M.hull);
    pad(g, above([1002, 565], [1062, 577], [1066, 598], [1012, 600], [1002, 590]), 0.3, M.paint);
    pad(g, above([1068, 545], [1140, 545], [1172, 590], [1172, 615], [1105, 602], [1078, 598], [1072, 565]), 0.28);
    pad(g, above([1185, 545], [1255, 552], [1302, 600], [1296, 606], [1240, 612], [1185, 612]), 0.26);
    pad(g, above([1268, 552], [1350, 542], [1353, 548], [1312, 594]), 0.4, M.hull);
    pad(g, above([1228, 636], [1300, 618], [1302, 662], [1225, 655]), 0.6, M.paint);
    for (const [px, py, w, l] of [[960, 588, 1.2, 1.8], [1117, 581, 1.6, 3.4], [1212, 592, 2.0, 2.6], [1137, 535, 1.0, 1.4], [1286, 515, 1.3, 1.8]]) hatch(onTop(g, XA(py), ZA(px)), w, l);
    vent(onTop(g, XA(619), ZA(1160), 0.16), 1.2, 6.6, 1);
    vent(onTop(g, XA(526), ZA(1215), -0.05), 0.8, 3, 6);
    for (let i = 0; i < 4; i++) box(0.5, 0.3, 0.4, XA(478 - i * 1.6), topY(XA(478), ZA(1310 + i * 20)) + 0.1, ZA(1310 + i * 20), i % 2 ? M.black : M.white, { parent: g });
    for (const px of [1733, 1768]) { const q = onTop(g, XA(450), ZA(px)); box(1.6, 0.3, 1.0, 0, 0.1, 0, M.dark, { parent: q, bevel: 0.1 }); box(0.4, 0.1, 0.8, 0.5, 0.26, 0, M.amber, { parent: q }); }
    // Long armour strip along the deck's edge.
    rail(g, [900, 1000, 1200, 1450, 1690, 1870, 2045, 2200, 2400].map((px) => { const z = ZA(px); return [deckX(z) + 0.15, deckY(z) + 0.02, z]; }), 1.1, 0.4, M.dark);

    // Flank: long plate over the open works.
    pad(g, above([990, 482], [1012, 456], [1058, 446], [1172, 415], [1235, 412], [1290, 388], [1470, 400], [1655, 412], [1655, 430], [1420, 462], [1290, 484], [1268, 478], [1200, 484], [1030, 500]), 0.42, M.hull, { radius: 0.15 });
    pad(g, above([1040, 470], [1056, 452], [1150, 432], [1200, 462], [1200, 476], [1100, 486]), 0.7, M.hull);
    pad(g, above([1320, 446], [1420, 430], [1445, 404], [1500, 408], [1420, 455], [1330, 466]), 0.62, M.hull);
    {
      const z = ZA(1135), x = XA(503), q = onTop(g, x, z, 0.075);
      box(2.0, 0.1, 21, 0, 0.12, 0, M.black, { parent: q });
      works(q, -0.9, 0.9, -10, 10, 26, 0.35);
      for (let i = 0; i < 5; i++) bar([-1.1, 0.5, -8 + i * 4], [1.1, 0.45, -6.4 + i * 4], 0.4, 0.3, M.dark, { parent: q });
    }
    vent(onTop(g, XA(405), ZA(1232), -0.24), 1.1, 5.4, 9, M.steel);
    // Bulge of the retro thruster, its nacelle nose and the folded blade.
    const bulge = (h) => (x, z) => Math.min(topY(18, z) - 0.3 - (x - 18) * 0.42, 9) + h - clamp((-44 - z) / 8) * 1.2 - clamp((z + 24) / 6) * 2.4;
    shell(rounded(above([1600, 365], [1600, 335], [1665, 300], [1830, 296], [1960, 312], [2030, 345], [2034, 412], [1950, 420], [1690, 424]), 0.6, 2), bulge(0), (x, z) => topY(x, z) - 0.8, M.hull, { parent: g, cell: 2.4, round: 0.2, crease: 30 });
    shell(rounded(above([1608, 362], [1608, 338], [1690, 308], [1755, 306], [1755, 392], [1700, 388]), 0.3, 1), bulge(0.35), bulge(-0.4), M.hull, { parent: g, cell: 3, round: 0.08 });
    shell(rounded(above([1768, 322], [1935, 326], [1945, 332], [1945, 372], [1935, 378], [1768, 386]), 0.2, 1), bulge(0.2), bulge(-0.4), M.dark, { parent: g, cell: 3, round: 0.08 });
    {
      const x = XA(347), z = ZA(1768), y = bulge(0)(x, z), q = mount(g, [x, y, z], [0.42, 1, 0.0]);
      lathe([[2.7, -0.5], [2.6, 0.2], [2.1, 0.8], [1.1, 1.15], [0, 1.25]], 0, 0, 0.6, M.paint, 'y', { parent: q, segments: 20 });
      box(5.4, 0.9, 0.7, 0, 0.3, -0.5, M.dark, { parent: q, bevel: 0.2 });
      box(1.5, 0.5, 2.2, 0, 0.55, -1.6, M.blue, { parent: q, bevel: 0.15 });
      box(1.1, 0.45, 9.8, 0, 0.3, -7, M.paint, { parent: q, bevel: 0.14 });
      for (let i = 0; i < 9; i++) box(1.2, 0.2, 0.2, 0, 0.5, -3.4 - i, M.black, { parent: q });
      for (const k of [-1, 1]) cylinder(0.42, 1.0, 2.2 * k, 0.35, -0.6, M.dark, 'z', { parent: q, segments: 8 });
    }
    // Aft shoulder plates and stern roof.
    pad(g, above([1960, 440], [2030, 440], [2100, 500], [2085, 512], [1960, 462]), 0.4, M.hull);
    pad(g, above([2096, 516], [2118, 466], [2245, 536], [2262, 556], [2205, 590], [2100, 545]), 0.7, M.hull);
    pad(g, above([2122, 500], [2150, 506], [2200, 545], [2180, 552], [2118, 522]), 1.0, M.dark);
    for (let i = 0; i < 3; i++) { const q = onTop(g, XA(530 + i * 6), ZA(2150 + i * 12), 0.55); box(0.26, 0.2, 3.4, 0, 0.75, 0, M.black, { parent: q }); }
    pad(g, above([2074, 574], [2082, 566], [2165, 594], [2168, 640], [2178, 668], [2074, 668]), 0.25, M.hull);
    box(0.5, 0.3, 4, XA(622), topY(6, ZA(2098)) + 0.3, ZA(2098), M.white, { parent: g });
    for (let i = 0; i < 9; i++) bar([XA(612 + i * 0.5), topY(6, ZA(2186 + i * 5)) + 0.42 - i * 0.03, ZA(2190 + i * 5.4)], [XA(682), topY(2.4, ZA(2196 + i * 5)) + 0.4 - i * 0.03, ZA(2178 + i * 5.4)], 0.24, 0.2, M.dark, { parent: g });
    pad(g, above([2042, 719], [2042, 688], [2066, 682], [2196, 682], [2222, 700], [2222, 719]), 0.9, M.paint);
    pad(g, above([2230, 719], [2230, 700], [2262, 700], [2262, 719]), 0.6, M.dark);
    for (let i = 0; i < 6; i++) box(1.5, 0.2, 0.3, 0.9, topY(0, ZA(2120)) + 1.0, ZA(2118 + i * 7), M.black, { parent: g });

    // MARK: Sponson.
    const ends = [...new Set([22.8, 20, 12, 3, 0, -8, -14.8, -18, -26.8, -30.6, -31, -40, -44.8, SPONSON.aft])];
    loft(ends.map((z) => { const x = sponsonX(z), a = sponsonTop(z), b = sponsonLow(z), c = Math.min(2, (a - b) * 0.3); return { z, p: [[13.5, a], [x - c, a, 0.25], [x, a - c * 1.05, 0.25], [x, b + c * 1.05, 0.25], [x - c, b, 0.25], [13.5, b]] }; }), M.hull, { parent: g, radius: 0.05, steps: 1, crease: 24 });
    // Its forward head: a dark scoop with a grille, and the linkage to the cheek.
    loft([[27.6, 15.4, 18.0, -0.2, -2.8], [26.6, 14.6, 19.2, 0.6, -3.5], [22.6, 14, 20, 0.6, -3.5]].map(([z, a, x, t, b]) => ({ z, p: [[a, t], [x - 0.8, t], [x, t - 0.9], [x, b + 0.9], [x - 0.8, b], [a, b]] })), M.paint, { parent: g, radius: 0.12, steps: 1 });
    for (let i = 0; i < 8; i++) box(3.0, 0.14, 0.7, 17, -0.4 - i * 0.3, 27.5, i % 2 ? M.steel : M.black, { parent: g });
    for (const y of [-0.4, -2.4]) bar([16.6, y, 45], [17.6, y, 27], 0.55, 0.55, M.dark, { parent: g });
    cylinder(0.7, 17, 15.6, -1.4, 36, M.dark, 'z', { parent: g, segments: 12 });
    for (const z of [43, 38, 31]) cylinder(0.95, 1.2, 15.6, -1.4, z, M.paint, 'z', { parent: g, segments: 12 });
    bar([14.4, -0.2, 40], [16.2, -0.4, 29], 0.3, 0.3, M.steel, { parent: g });
    bar([14.4, -2.6, 40], [16.2, -2.4, 29], 0.3, 0.3, M.steel, { parent: g });
    // Blue armour edges over the linkage.
    for (const [y, dyy] of [[1.4, 1], [-3.7, -1]]) {
      rail(g, [[13.4, y, 40.2], [13.9, y + 0.5 * dyy, 37], [15.0, y + 0.55 * dyy, 28], [17.2, y + 0.4 * dyy, 22]], 1.1, 0.7, M.blue);
      for (let i = 0; i < 4; i++) box(1.0, 0.4, 1.4, 14.2 + i * 0.3, y + 0.85 * dyy, 34.6 - i * 2.4, M.dark, { parent: g, turn: [0.3 * dyy, 0, 0] });
    }
    /** Plate on the sponson's outer face: [z, y] outline. */
    const flank = (pts, h, m, o = {}) => {
      const q = group('', 0, 0, 0, g);
      q.matrixAutoUpdate = true;
      q.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)));
      return shell(rounded(pts.map(([z, y]) => [y, -z]), o.radius ?? 0.2, 1), (y, z) => sponsonX(-z) + h, (y, z) => sponsonX(-z) - 0.4, m, { parent: q, cell: 3, round: 0.08, crease: 25 });
    };
    const S = (...p) => p.map(([px, py]) => [(1284 - px) / 15.8, (722 - py) / 15.8]);
    flank(S([960, 730], [1258, 722], [1258, 766], [960, 760]), 0.2, M.dark);
    for (const [a, b] of [[1025, 1052], [1062, 1082]]) flank(S([a, 730], [b, 730], [b, 758], [a, 758]), 0.42, M.paint);
    flank(S([1128, 728], [1192, 728], [1192, 760], [1128, 760]), 0.45, M.hull);
    for (const y of [731, 757]) flank(S([1136, y - 1.4], [1186, y - 1.4], [1186, y + 1.4], [1136, y + 1.4]), 0.56, M.lamp, { radius: 0 });
    flank(S([1216, 730], [1244, 730], [1258, 744], [1244, 758], [1216, 758]), 0.44, M.paint);
    // Side turret housing: an octagon with its twin barrels at rest.
    flank(S([1318, 706], [1340, 692], [1460, 688], [1488, 704], [1488, 782], [1460, 798], [1340, 792], [1318, 778]), 0.3, M.paint);
    flank(S([1336, 714], [1350, 704], [1452, 702], [1472, 716], [1472, 770], [1452, 784], [1350, 780], [1336, 770]), 0.55, M.dark);
    for (const y of [-0.9, -1.9]) { cylinder(0.24, 7.4, sponsonX(-7) + 0.75, y, -6.4, M.black, 'z', { parent: g, segments: 8 }).rotation.set(Math.PI / 2, 0, 0.3); }
    flank(S([1395, 734], [1460, 734], [1460, 752], [1395, 752]), 0.95, M.paint);
    // Dark band where the sponson steps out, then the aft armour.
    flank(S([1506, 672], [1514, 672], [1514, 816], [1506, 816]), 0.35, M.dark);
    flank(S([1548, 690], [1628, 690], [1668, 744], [1628, 796], [1548, 796]), 0.35, M.hull);
    flank(S([1672, 725], [1745, 725], [1745, 762], [1672, 762]), 0.35, M.dark);
    for (let i = 0; i < 8; i++) flank(S([1682 + i * 7, 730], [1686 + i * 7, 730], [1686 + i * 7, 757], [1682 + i * 7, 757]), 0.5, M.white, { radius: 0 });
    { const z = (1284 - 1590) / 15.8; const q = mount(g, [sponsonX(z) + 0.35, -1.4, z], [1, 0, 0.25]); rcs(q, 5, 2); }
    // Top side of the sponson.
    pad(g, above([955, 424], [1050, 398], [1235, 347], [1262, 372], [1180, 392], [1035, 432]), 0.25, M.hull);
    for (let i = 0; i < 4; i++) { const px = 1066 + i * 11; box(1.3, 0.4, 0.5, XA(391 - i * 3), topY(XA(391), ZA(px)) + 0.3, ZA(px), M.white, { parent: g, turn: [0, 0.3, 0] }); }
    pad(g, above([1300, 330], [1385, 300], [1500, 262], [1518, 268], [1498, 310], [1390, 348], [1320, 372]), 0.22, M.hull);
    for (const [px, py] of [[1335, 331], [1372, 353]]) { const q = onTop(g, XA(py), ZA(px), -0.25); box(1.1, 0.5, 1.5, 0, 0.2, 0, M.dark, { parent: q, bevel: 0.1 }); box(0.4, 0.3, 4.2, 0, 0.2, 2.6, M.steel, { parent: q, bevel: 0.08 }); }
    bar([XA(272), topY(XA(272), ZA(1528)) + 0.2, ZA(1530)], [XA(333), topY(XA(330), ZA(1524)) + 0.2, ZA(1523)], 0.5, 0.36, M.white, { parent: g });
    rcs(onTop(g, XA(270), ZA(1605), -0.25), 5, 2);
    hatch(onTop(g, XA(270), ZA(1725)), 1.9, 3);
    vent(onTop(g, XA(357), ZA(1454), -0.24), 0.9, 4, 6);
    pad(g, above([1690, 232], [1870, 222], [1888, 226], [1888, 240], [1760, 252], [1690, 250]), 0.45, M.dark);
    // Exposed canister of the coolant line and the open rack behind it.
    cylinder(1.0, 6.4, XA(271), topY(XA(271), ZA(1820)) + 0.1, ZA(1818), M.steel, 'z', { parent: g, segments: 16 });
    for (const px of [1785, 1800, 1848]) cylinder(1.12, 0.7, XA(271), topY(XA(271), ZA(1820)) + 0.1, ZA(px), px === 1848 ? M.red : M.dark, 'z', { parent: g, segments: 16 });
    for (let i = 0; i < 3; i++) { const px = 1930 + i * 30, q = onTop(g, XA(252 + i * 13), ZA(px), -0.42); box(1.5, 0.5, 2.0, 0, 0.1, 0, M.dark, { parent: q, bevel: 0.08 }); box(0.9, 0.3, 1.5, 0, 0.34, 0, M.black, { parent: q }); }
    // Guard rail on the outside, and the tail cowl.
    slab([[-26.5, 1.0], [-39.8, 0.8], [-40.2, 0.2], [-40.2, -2.8], [-39.8, -3.4], [-26.5, -3.8]], 33.2, 34.6, M.paint, { parent: g, bevel: 0.2 });
    slab([[-27.5, -0.2], [-31.5, 0.6], [-37, 0.2], [-37, -3.0], [-31.5, -3.4], [-27.5, -2.6]], 34.4, 35.0, M.dark, { parent: g, bevel: 0.15 });
    for (const [y, k] of [[1.0, 1], [-3.8, -1]]) {
      rail(g, [[33.9, y, -25], [34.2, y - 0.2 * k, -36], [33.2, y + 0.5 * k, -40.5], [31.6, y + 0.1 * k, -46.5]], 0.6, 0.7, M.paint);
    }
    for (let i = 0; i < 4; i++) { const z = -41.2 - i * 1.9; box(0.5, 1.0, 1.3, sponsonX(z), -1.4, z, M.black, { parent: g, turn: [0, Math.atan((sponsonX(z + 1) - sponsonX(z - 1)) / 2), 0] }); }
    box(1.6, 3.2, 5.6, 31.6, -1.4, -46.4, M.dark, { parent: g, bevel: 0.2, turn: [0, 0.35, 0] });
    for (const y of [-0.2, -2.6]) {
      cylinder(0.75, 9, 30.4, y, -53, M.black, 'z', { parent: g, segments: 12 });
      box(1.4, 1.2, 2, 30.4, y, -49.8, M.white, { parent: g, bevel: 0.2 });
    }

    // MARK: Cheeks beside the nose, with their fin and sensors.
    const cheek = (z, x0, x, t, b) => ({ z, p: [[x0, t], [x - (t - b) * 0.36, t, 0.2], [x, (t + b) / 2 + (t - b) * 0.16, 0.2], [x, (t + b) / 2 - (t - b) * 0.16, 0.2], [x - (t - b) * 0.36, b, 0.2], [x0, b]] });
    loft([cheek(68.4, 7.6, 9.2, -0.4, -2.6), cheek(65.4, 7.4, 11.8, 0.4, -3.2), cheek(62.6, 7.4, 13.6, 0.8, -3.7), cheek(57, 7.4, 16.0, 1.1, -4.1), cheek(48.6, 8, 18.0, 1.2, -4.2), cheek(47, 8, 17.6, 1.0, -4.0)], M.hull, { parent: g, radius: 0.08, steps: 1, crease: 24 });
    loft([cheek(47.1, 9, 16.8, 0.6, -3.6), cheek(46.4, 9, 16.8, 0.6, -3.6)], M.black, { parent: g, radius: 0.08, steps: 1 });
    loft([cheek(46.5, 9, 17.8, 1.1, -4.1), cheek(43.4, 9, 17.0, 0.9, -3.9), cheek(36.4, 9, 13.6, 0.6, -3.6)], M.paint, { parent: g, radius: 0.08, steps: 1, crease: 24 });
    const cheekX = curve([[68.4, 9.2], [65.4, 11.8], [62.6, 13.6], [57, 16.0], [48.6, 18.0]]);
    rail(g, [[cheekX(57.5) - 1.75, 1.05, 57.5], [cheekX(50.4) - 1.8, 1.15, 50.4], [cheekX(48.8) + 0.02, -0.4, 48.8], [cheekX(48.8) + 0.02, -2.6, 48.8], [cheekX(50.4) - 1.8, -4.15, 50.4], [cheekX(57.5) - 1.75, -4.05, 57.5]], 0.34, 0.5, M.blue);
    { const q = mount(g, [cheekX(52.5) + 0.02, -1.4, 52.5], [1, 0, 0.24]); rcs(q, 5, 2.0); }
    for (const [y, n] of [[1.25, 1], [-4.25, -1]]) { const q = mount(g, [13.6, y, 52.4], [0, n, 0], 0.24 * n); rcs(q, 4.6, 1.8); }
    { const z = 60.4, q = mount(g, [cheekX(z), -1.5, z], [1, 0, 0.42]); box(1.3, 0.3, 5.6, 0, 0, 0, M.dark, { parent: q, bevel: 0.08 }); for (let i = 0; i < 7; i++) box(0.9, 0.12, 0.34, 0, 0.18, -2.2 + i * 0.72, M.black, { parent: q }); }
    // Twin guns poking out of the cheek.
    for (const y of [-0.9, -2.0]) { cylinder(0.2, 4.6, 9.7, y, 69.8, M.black, 'z', { parent: g, segments: 8 }); cylinder(0.26, 0.5, 9.7, y, 71.4, M.red, 'z', { parent: g, segments: 8 }); }
    box(1.5, 2.2, 2.6, 9.4, -1.45, 67.2, M.dark, { parent: g, bevel: 0.2 });
    // Swept canard blades.
    { const q = group('', 16.4, -1.4, 41.5, g); q.rotation.z = 0.1; shell(rounded([[-0.8, 2.6], [1.0, 1.8], [6.4, -6.0], [6.2, -7.6], [5.2, -7.0], [0.6, -2.0], [-1.4, -1.6]], 0.15, 1), 0.26, -0.26, M.paint, { parent: q, cell: 5, round: 0.08 }); bar([1.0, 0, 1.9], [6.4, 0, -6.1], 0.2, 0.3, M.dark, { parent: q }); box(2.4, 1.6, 4, -0.8, 0, 0.6, M.dark, { parent: q, bevel: 0.2 }); }
    // Whisker antennas under the nose.
    bar([7.4, -4.6, 65.4], [9.8, -6.2, 62.2], 0.3, 0.8, M.paint, { parent: g });
    bar([9.8, -6.2, 62.2], [10.8, -6.9, 61], 0.1, 0.1, M.black, { parent: g });

    // MARK: Missile launcher on the shoulder, tilted outward.
    {
      const q = group('', 9.7, 3.5, 0, g);
      q.rotation.z = -0.7;
      const r = (z, w, h, y = 0) => ({ z, p: [[-w, -h + y], [w, -h + y], [w, h * 0.35 + y, 0.12], [w - 0.7, h + y, 0.12], [-w + 0.7, h + y, 0.12], [-w, h * 0.35 + y, 0.12]] });
      loft([r(64.8, 1.3, 0.7), r(63.6, 2.1, 1.25), r(50.5, 2.3, 1.45), r(50.2, 2.1, 1.3)], M.paint, { parent: q, radius: 0.1, steps: 1, crease: 24 });
      loft([r(50.6, 2.55, 1.7, 0.1), r(50, 2.75, 1.9, 0.15), r(44.6, 2.75, 1.9, 0.15), r(43.8, 2.4, 1.5, 0.1)], M.dark, { parent: q, radius: 0.12, steps: 1, crease: 24 });
      // Grilles in front, window with the missiles on top, latches.
      for (const k of [-1, 1]) { box(1.6, 1.5, 0.3, 0.98 * k, -0.1, 64.3, M.steel, { parent: q, bevel: 0.25 }); for (let i = 0; i < 6; i++) box(1.35, 0.1, 0.16, 0.98 * k, -0.62 + i * 0.22, 64.5, M.black, { parent: q }); }
      box(3.2, 0.16, 3.6, 0, 2.06, 47.4, M.black, { parent: q, bevel: 0.05 });
      rail(q, [[-1.7, 2.1, 45.5], [1.7, 2.1, 45.5], [1.7, 2.1, 49.3], [-1.7, 2.1, 49.3], [-1.7, 2.1, 45.5]], 0.2, 0.2, M.paint);
      for (const x of [-0.9, 0, 0.9]) lathe([[0.3, -1.4], [0.3, 1.0], [0.18, 1.35], [0, 1.5]], x, 2.1, 47.3, M.steel, 'z', { parent: q, segments: 10 });
      box(2.4, 0.16, 7.5, 0.3, 1.42, 56.4, M.dark, { parent: q, bevel: 0.05 });
      for (let i = 0; i < 6; i++) bar([-1.3 + (i % 2) * 0.8, 1.5, 53 + i * 1.3], [-0.5 - (i % 2) * 0.8, 1.5, 54.3 + i * 1.3], 0.14, 0.14, M.steel, { parent: q });
      for (const z of [44.8, 49.8]) box(0.5, 0.1, 0.2, 1.4, 2.08, z, M.navRed, { parent: q });
      box(0.5, 0.5, 2.6, 1.9, 0.9, 59, M.red, { parent: q, bevel: 0.1 });
    }
    // Blue shoulder edge under the launcher.
    rail(g, above([325, 603], [350, 614], [478, 612]).map(([x, z]) => [x, topY(x, z) + 0.2, z]), 0.6, 0.5, M.blue);

    // MARK: Nose face: torpedo doors, missile tubes.
    {
      const A = section(72.4).map(([x, y]) => [x, y, 72.4]), B = section(69.4).map(([x, y]) => [x, y, 69.4]);
      const facet = (i, u, v) => { // u across from corner i to i+1, v from the front ring to the next
        const l = (p, q, t) => p.map((c, k) => c + (q[k] - c) * t);
        const p = l(l(A[i], A[i + 1], u), l(B[i], B[i + 1], u), v);
        const e = l(A[i + 1], B[i + 1], v).map((c, k) => c - l(A[i], B[i], v)[k]), f = l(B[i], B[i + 1], u).map((c, k) => c - l(A[i], A[i + 1], u)[k]);
        const n = new THREE.Vector3(...e).cross(new THREE.Vector3(...f)).normalize();
        if (n.z < 0) n.negate();
        return mount(g, p, n.toArray());
      };
      for (const [i, u, v] of [[3, 0.95, 0.5], [5, 0.95, 0.52]]) {
        const q = facet(i, u, v);
        lathe([[0.98, -0.2], [0.98, 0.12], [0.86, 0.16], [0.82, 0.06], [0.82, -0.2]], 0, 0, 0, M.paint, 'y', { parent: q, segments: 24 });
        cylinder(0.83, 0.12, 0, 0, 0, M.dark, 'y', { parent: q, segments: 24 });
        for (let k = 0; k < 5; k++) { const t = (k - 2) * 0.31; box(2 * Math.sqrt(0.66 - t * t), 0.06, 0.15, 0, 0.08, t, M.steel, { parent: q, turn: [0, 0.5, 0] }).position.set(Math.sin(0.5) * t, 0.08, Math.cos(0.5) * t); }
      }
      const q = facet(2, 0.62, 0.5);
      box(1.3, 0.16, 2.3, 0, 0, 0, M.dark, { parent: q, bevel: 0.05 });
      for (let k = 0; k < 8; k++) { const x = (k % 2 - 0.5) * 0.6, z = (Math.floor(k / 2) - 1.5) * 0.54; lathe([[0.25, 0], [0.25, 0.2], [0.2, 0.2], [0.18, 0.1]], x, 0, z, M.paint, 'y', { parent: q, segments: 10 }); lathe([[0.15, 0.05], [0.12, 0.16], [0, 0.3]], x, 0, z, M.steel, 'y', { parent: q, segments: 8 }); }
    }

    // MARK: Rear fins, two a side: up and down.
    for (const k of [1, -1]) {
      const q = group('', 34.7, -1.2 + 4.2 * k, -27.5, g);
      q.rotation.z = 0.86 * k;
      shell(rounded([[-0.6, 1.4], [1.6, -1.2], [8.4, -12.8], [9.2, -14.6], [8.6, -15.8], [7.4, -15.4], [2.6, -9.4], [0.4, -9.8], [-1.4, -7]], 0.2, 1), 0.36, -0.36, M.paint, { parent: q, cell: 5, round: 0.14 });
      shell(rounded([[1.2, -2.4], [6.8, -12], [6.2, -12.6], [2.2, -8.2], [0.6, -7.4]], 0.2, 1), 0.52, -0.52, M.dark, { parent: q, cell: 5, round: 0.08 });
      bar([1.7, 0, -1.2], [8.5, 0, -12.8], 0.3, 0.6, M.blue, { parent: q });
      box(0.9, 0.5, 1.8, 8.6, 0, -14.6, M.navRed, { parent: q, turn: [0, 0.4, 0] });
      cylinder(1.7, 1.1, 0.6, 0, -5.2, M.dark, 'y', { parent: q, segments: 20 });
      cylinder(1.1, 1.3, 0.6, 0, -5.2, M.paint, 'y', { parent: q, segments: 20 });
      box(1.8, 1.5, 5.4, -0.6, 0, 1.6, M.paint, { parent: q, bevel: 0.4 });
      for (let i = 0; i < 4; i++) box(0.9, 0.14, 0.3, 5 + i * 0.5, 0.5, -10.2 - i * 0.85, M.steel, { parent: q, turn: [0, 0.6, 0] });
      for (let i = 0; i < 3; i++) box(0.6, 1.12, 0.22, 3.0 + i * 0.35, 0, -8.6 - i * 0.55, M.amber, { parent: q, turn: [0, 0.6, 0] });
    }

    // MARK: Side nacelles.
    const naz = (z, k, t) => ({ z, p: [[25.2, t], [37.4 - 3.0 * k, t, 0.3], [37.6 * 1 - (1 - k) * 0.4, t * 0.45, 0.3], [37.6 - (1 - k) * 0.4, -t * 0.45, 0.3], [37.4 - 3.0 * k, -t, 0.3], [25.2, -t]] });
    loft([naz(-55, 1.6, 3.2), naz(-56.2, 1.3, 4.0), naz(-60.6, 1, 4.6), naz(-61.4, 1, 4.6)], M.paint, { parent: g, radius: 0.15, steps: 2, crease: 28 });
    loft([naz(-61.3, 1.2, 4.2), naz(-64.4, 1.2, 4.2)], M.black, { parent: g, radius: 0.15, steps: 1 });
    loft([naz(17.6, 1, 4.7), naz(5.3, 1, 4.7), naz(1.8, 1.1, 4.3), naz(0, 1.3, 3.9)], M.hull, { parent: group('', 0, 0, -81.8, g), radius: 0.15, steps: 2, crease: 28, caps: [true, false] });
    works(mount(g, [37.4, 0, -62.8], [1, 0, 0]), -3, 3, -1.3, 1.3, 10, 0.2);
    for (const k of [1, -1]) {
      slab([[-58, 4.35 * k], [-79, 4.0 * k], [-81.5, 2.6 * k], [-79, 3.0 * k], [-70, 2.9 * k], [-66, 2.4 * k], [-58, 2.6 * k]], 36.6, 37.9, M.paint, { parent: g, bevel: 0.2 });
      bar([37.75, 3.6 * k, -61], [37.75, 3.5 * k, -76], 0.24, 0.34, M.white, { parent: g });
      rcs(mount(g, [35.6, 4.62 * k - 0.35 * k, -72], [0.55, k, 0]), 4.4, 1.6);
      box(1.8, 0.4, 13, 31, 4.75 * k, -70.5, M.dark, { parent: g, bevel: 0.12 });
      for (let i = 0; i < 6; i++) box(0.9, 0.2, 0.7, 34.6 - i * 0.05, 4.78 * k, -65 - i * 1.0, i % 2 ? M.dark : M.red, { parent: g, turn: [0, 0.4, 0] });
      box(2.4, 0.5, 7, 28, 4.7 * k, -69, M.paint, { parent: g, bevel: 0.15 });
      // Spikes at the stern corners.
      bar([36.4, 2.6 * k, -80], [36.2, 2.2 * k, -83.2], 0.9, 1.2, M.paint, { parent: g });
    }
    slab([[-57, 0.5], [-65, 0.5], [-67.5, 1.7], [-76, 1.7], [-78, 0.8], [-78, -0.8], [-76, -1.7], [-67.5, -1.7], [-65, -0.5], [-57, -0.5]], 37.2, 38.05, M.dark, { parent: g, bevel: 0.16 });
    slab([[-57.4, 1.6], [-60.6, 1.6], [-60.6, -1.6], [-57.4, -1.6], [-56.8, -1], [-56.8, 1]], 37, 37.9, M.paint, { parent: g, bevel: 0.15 });
    rcs(mount(g, [38.0, 0, -72], [1, 0, 0]), 4.6, 1.8);
    // Exhaust: frame, blue walls, louvres, glowing slots.
    prism([[26.8, 3.5], [34.6, 3.5], [36.2, 1.9], [36.2, -1.9], [34.6, -3.5], [26.8, -3.5]], -79.6, -79.2, M.black, { parent: g, bevel: 0.05 });
    const mouth = (z, d) => ({ z, p: [[26.2 + d, 3.9 - d], [34.8 - d * 0.5, 3.9 - d], [36.7 - d, 2.0 - d * 0.4], [36.7 - d, -2.0 + d * 0.4], [34.8 - d * 0.5, -3.9 + d], [26.2 + d, -3.9 + d]] });
    {
      // A tube seen from inside: outer lip, then blue walls going in.
      const r = [[-81.8, 0], [-82.9, 0.1], [-82.9, 0.5], [-79.7, 0.9]].map(([z, d]) => mouth(z, d).p.map(([x, y]) => [x, y, z]));
      const ringed = (a, b, m) => { const t = []; a.forEach((p, i) => { const j = (i + 1) % a.length; t.push([p, a[j], b[j]], [p, b[j], b[i]]); }); soup(t, m, null, g, 20); return t; };
      ringed(r[0], r[1], M.paint); ringed(r[1], r[2], M.steel); ringed(r[2], r[3], M.blue);
    }
    for (const y of [-2.5, -1.5, 1.5, 2.5]) box(7.6, 0.5, 2.6, 31.2, y, -80.6, M.dark, { parent: g, bevel: 0.16 });
    for (const y of [-2, 0, 2]) box(7.2, y ? 0.34 : 0.5, 0.3, 31.2, y, -80.0, M.glow, { parent: g });
    box(8.2, 0.28, 0.4, 31.2, 0.45, -81.6, M.steel, { parent: g }); box(8.2, 0.28, 0.4, 31.2, -0.45, -81.6, M.steel, { parent: g });

    // MARK: Stern frame: crossbeam, arms to the pods, bracing to the nacelles.
    const rect = (x, y, z0, z1, t, tilt) => [[x + t * tilt, y - t, z0], [x - t * tilt, y + t, z0], [x - t * tilt, y + t, z1], [x + t * tilt, y - t, z1]];
    for (const k of [1, -1]) {
      const arm = (x, y, z0, z1, t, tilt) => { const r = rect(x, y, z0, z1, t, tilt); return k > 0 ? r : r.map(([a, b, c]) => [a, -b, c]); };
      skin([arm(7.6, 2.4, -74.6, -83, 1.15, 0.1), arm(9.4, 2.7, -74.4, -83, 1.2, 0.35), arm(13.4, 5.2, -69, -80.8, 1.25, 0.62), arm(17, 7.15, -61, -78.6, 1.25, 0.62), arm(20.6, 9.1, -58, -76.4, 1.25, 0.62)], M.hull, { parent: g, crease: 24 });
      skin([arm(12.6, 6.0, -73.4, -78.4, 0.9, 0.62), arm(18.2, 9.1, -66.6, -74.2, 0.9, 0.62)], M.dark, { parent: g, crease: 24 });
      // Twin rails along the arm's aft face.
      for (const d of [-0.75, 0.75]) bar([9.6 - d * 0.5, (2.7 + d) * k, -83.1], [20.4 - d * 0.6, (9.0 + d) * k, -76.6], 0.34, 0.5, M.steel, { parent: g });
      for (let i = 0; i < 7; i++) { const t = (i + 0.7) / 7.6; bar([9.5 + 10.8 * t, (2.0 + 6.2 * t) * k, -83.1 + 6.4 * t], [9.2 + 10.8 * t, (3.5 + 6.2 * t) * k, -83.1 + 6.4 * t], 0.2, 0.2, M.paint, { parent: g }); }
      // Joint with its big pin.
      const q = group('', 21.4, 9.6 * k, 0, g); q.rotation.z = 0.594 * k;
      box(3.6, 3.2, 15.5, 0, 0, -66.6, M.paint, { parent: q, bevel: 0.5 });
      box(2.2, 3.7, 5.2, 0, 0, -63.5, M.dark, { parent: q, bevel: 0.2 }); box(2.2, 3.7, 3.6, 0, 0, -70.6, M.dark, { parent: q, bevel: 0.2 });
      cylinder(0.95, 1.6, 0, 0, -74.6, M.steel, 'z', { parent: q, segments: 20 }); cylinder(0.5, 1.8, 0, 0, -74.7, M.white, 'z', { parent: q, segments: 14 });
      for (const z of [-60.2, -67.4]) cylinder(0.8, 3.6, 1.4, 0, z, M.steel, 'x', { parent: q, segments: 12 });
      box(4.2, 1.6, 9, 1.8, 0, -67, M.black, { parent: q, bevel: 0.2 });
      // Crossbeam, upper or lower half.
      slab([[-74.4, 1.3 * k], [-83, 1.3 * k], [-83, 3.3 * k], [-81.6, 3.9 * k], [-74.4, 3.9 * k]], 0, 8.4, M.hull, { parent: g, bevel: 0.14 });
      rail(g, [[0, 1.6 * k, -83.1], [8.8, 1.6 * k, -83.1]], 0.3, 0.34, M.steel); rail(g, [[0, 3.1 * k, -83.1], [8.8, 3.1 * k, -83.1]], 0.36, 0.5, M.paint);
      for (let i = 0; i < 9; i++) bar([0.2 + i * 0.92, (1.8 + (i % 2) * 0.95) * k, -83.12], [1.1 + i * 0.92, (2.75 - (i % 2) * 0.95) * k, -83.12], 0.12, 0.14, M.steel, { parent: g });
      box(2, 0.7, 0.4, 0.9, 3.1 * k, -83.2, M.white, { parent: g, bevel: 0.1 });
    }
    pad(g, above([2300, 719], [2300, 672], [2400, 650], [2400, 719]), 0.35, M.paint);
    box(8.6, 2.8, 1.2, 4.3, 0, -81.4, M.black, { parent: g, bevel: 0.1 });
    cylinder(0.62, 9, 4.5, 0, -82.4, M.dark, 'x', { parent: g, segments: 12 });
    for (let i = 0; i < 6; i++) cylinder(0.78, 0.3, 0.6 + i * 1.5, 0, -82.4, M.steel, 'x', { parent: g, segments: 12 });
    // Triangular truss toward the nacelle.
    bar([9, 0, -78], [24.6, 0, -70], 1.6, 5.4, M.dark, { parent: g, bevel: 0.2 });
    box(5.6, 6.2, 10.5, 22.6, 0, -69.4, M.dark, { parent: g, bevel: 0.4 });
    box(2.4, 7.4, 1.6, 18.8, 0, -75.6, M.paint, { parent: g, bevel: 0.3 });
    for (const y of [-2.7, -1.35, 0, 1.35, 2.7]) box(3.4, 0.4, 0.8, 20.6, y, -75.4, M.steel, { parent: g, bevel: 0.1 });
    for (const y of [-2.6, 2.6]) box(1.6, 1.8, 1.2, 24.4, y, -76.6, M.white, { parent: g, bevel: 0.2 });
    box(1.5, 7, 1.0, 23.4, 0, -76.2, M.paint, { parent: g, bevel: 0.2 });
    for (const y of [-1.9, 1.9]) cylinder(0.55, 13, 23.8, y, -58.5, M.black, 'z', { parent: g, segments: 10 });

    // MARK: Underside.
    // Forward keel plates and the chin.
    under(g, below([392, 720], [392, 690], [420, 680], [560, 672], [560, 720]), 0.24, M.hull);
    under(g, below([450, 720], [450, 692], [470, 678], [552, 678], [552, 720]), 0.45, M.paint);
    for (const px of [585, 606, 628]) box(0.3, 0.34, 1.0, 2.0, lowSide(2, ZB(px)) - 0.3, ZB(px), M.steel, { parent: g });
    box(1.4, 0.5, 4, XB(672), lowSide(3.4, ZB(605)) - 0.1, ZB(600), M.white, { parent: g, bevel: 0.15 });
    under(g, below([652, 720], [652, 645], [708, 643], [708, 690], [668, 690], [668, 720]), 0.3, M.paint);
    // Danger plate, vents and torpedo loading hatches.
    under(g, below([492, 586], [568, 586], [572, 624], [482, 624]), 0.3, M.hull);
    vent(onLow(g, XB(603), ZB(588)), 2.4, 1.6, 5);
    // Long tubular fairings either side.
    loft([[ZB(600), 0.3], [ZB(622), 0.9], [ZB(760), 1.2], [ZB(870), 1.2], [ZB(886), 0.4]].map(([z, r]) => ({ z, p: Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [9.4 + Math.cos(a) * r * 1.2 + (43 - z) * 0.03, chineY(z) + 0.1 + Math.sin(a) * r]; }) })), M.paint, { parent: g, radius: 0, crease: 40 });
    // Front of the belly: step with radiators and VTOL thrusters.
    under(g, below([975, 720], [975, 655], [1000, 640], [1055, 640], [1072, 656], [1072, 720]), 0.3, M.dark);
    for (let i = 0; i < 4; i++) box(0.4, 0.24, 3.6, 0.7 + i * 1.1, lowSide(1, ZB(1022)) - 0.4, ZB(1022), i % 2 ? M.steel : M.black, { parent: g });
    const vtol = (q) => {
      shell(rounded([[-1.6, -4.7], [1.6, -4.7], [1.6, 4.7], [-1.6, 4.7]], 0.8, 2), 0.35, -0.3, M.dark, { parent: q, cell: 12, round: 0.15 });
      rail(q, [[-1.2, 0.38, -4], [1.2, 0.38, -4], [1.2, 0.38, 4], [-1.2, 0.38, 4], [-1.2, 0.38, -4]], 0.18, 0.12, M.steel);
      for (const k of [-1, 0, 1]) { box(1.9, 0.12, 2.1, 0, 0.36, k * 2.55, M.glow, { parent: q }); for (let i = 0; i < 5; i++) box(2.0, 0.26, 0.2, 0, 0.42, k * 2.55 - 0.84 + i * 0.42, M.black, { parent: q }); }
    };
    under(g, below([1280, 658], [1505, 640], [1505, 610], [1390, 612], [1280, 640]), 0.3, M.paint);
    under(g, below([1160, 626], [1255, 626], [1260, 632], [1260, 646], [1160, 646]), 0.7, M.dark);
    under(g, below([1345, 628], [1475, 626], [1478, 648], [1345, 650]), 0.35, M.paint);
    cylinder(0.5, 4.4, XB(639), lowSide(5.4, ZB(1410)) - 0.5, ZB(1410), M.black, 'z', { parent: g, segments: 10 });
    cylinder(0.56, 1.8, XB(639), lowSide(5.4, ZB(1410)) - 0.5, ZB(1448), M.steel, 'z', { parent: g, segments: 10 });
    vtol(onLow(g, XB(612), ZB(1596)));
    // Frames along the side door's sill.
    for (let i = 0; i < 6; i++) { const z = 16.2 - i * 3.1; bar([9.6, -11.55, z], [11.0, -10.1, z - 0.6], 0.5, 0.5, M.paint, { parent: g }); }
    bar([11.35, -9.95, 17.6], [11.35, -9.95, -0.7], 0.4, 0.34, M.dark, { parent: g });
    bar([16.05, -5.15, 17.6], [16.05, -5.15, -0.7], 0.5, 0.5, M.dark, { parent: g });
    for (const z of [17.55, -0.65]) { bar([11.2, -9.95, z], [16.1, -5.15, z], 0.5, 0.4, M.dark, { parent: g }); for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; box(0.4, 0.4, 0.2, 11.4 + 4.9 * t, -9.95 + 4.8 * t, z + (z > 0 ? -0.16 : 0.16), i % 2 ? M.black : M.white, { parent: g, turn: [0, 0, 0.78] }); } }
    // Aft flank block with its louvres, pipes and open engine works.
    under(g, below([1505, 545], [1505, 475], [1530, 460], [1690, 470], [1690, 500], [1540, 556]), 0.4, M.hull);
    for (const px of [1542, 1578]) { const q = onLow(g, XB(475), ZB(px)); box(4.6, 0.5, 1.4, 0, 0.3, 0, M.dark, { parent: q, bevel: 0.15 }); box(3.6, 0.2, 0.5, 0, 0.6, 0, M.steel, { parent: q, bevel: 0.05 }); }
    {
      const q = group('', 0, 0, 0, g);
      const z0 = ZB(1500), z1 = ZB(1350);
      const tray = (x) => -5.9;
      box(5.2, 0.2, z1 - z0, 19.4, tray() - 0.1, (z0 + z1) / 2, M.black, { parent: q });
      const w = group('', 19.4, tray() - 0.2, (z0 + z1) / 2, q); w.rotation.z = Math.PI;
      works(w, -2.2, 2.2, -4.6, 4.6, 26, 0.7);
      for (const z of [-3, 0.6, 3.6]) bar([17, -6.8, (z0 + z1) / 2 + z + 1.6], [21.8, -6.6, (z0 + z1) / 2 + z - 1.6], 0.5, 0.4, M.paint, { parent: q });
      rail(q, [[16.9, -6.7, z0], [22, -6.5, z0], [22, -6.5, z1], [16.9, -6.7, z1]], 0.6, 0.6, M.paint);
    }
    {
      // Intake drum and machinery under the retro thruster.
      const cy = lowSide(25, -30) - 0.1, q = group('', 25.3, cy, -24.4, g); q.rotation.z = Math.PI;
      lathe([[2.2, -0.4], [2.2, 0.5], [1.75, 0.6], [1.7, 0.2], [0, 0.2]], 0, 0, 0, M.dark, 'y', { parent: q, segments: 28 });
      for (let i = 0; i < 8; i++) { const t = (i - 3.5) * 0.42; box(0.16, 0.24, 2 * Math.sqrt(2.9 - t * t), t, 0.35, 0, M.steel, { parent: q }); }
      const w = group('', 0, 0, -9.6, q);
      box(5.2, 0.2, 13, 0, 0, 0, M.black, { parent: w });
      works(w, -2.4, 2.4, -6, 6, 26, 0.8);
      for (const z of [-3.6, 1.0, 4.4]) box(5.0, 0.6, 0.8, 0, 0.3, z, M.paint, { parent: w, bevel: 0.12 });
      box(2.0, 0.5, 1.6, 0.4, 0.5, 3.0, M.amber, { parent: w, bevel: 0.1 });
    }
    rcs(onLow(g, XB(270), ZB(1605), 0.25), 5, 2);
    hatch(onLow(g, XB(272), ZB(1722)), 1.9, 3);
    under(g, below([1300, 335], [1385, 305], [1500, 268], [1518, 274], [1498, 316], [1390, 352], [1320, 372]), 0.22, M.hull);
    for (const px of [1540, 1568]) { const q = onLow(g, XB(340), ZB(px)); box(1.4, 0.24, 1.5, 0, 0.1, 0, M.white, { parent: q, bevel: 0.06 }); box(1.0, 0.12, 1.0, 0, 0.24, 0, M.amber, { parent: q }); }
    // Stern underside.
    under(g, below([1970, 555], [1992, 560], [1992, 655], [1970, 655]), 0.25, M.paint);
    under(g, below([2010, 550], [2060, 560], [2085, 600], [2085, 650], [2010, 648]), 0.35, M.hull);
    under(g, below([2095, 560], [2150, 575], [2205, 625], [2205, 655], [2095, 648]), 0.35, M.hull);
    hatch(onLow(g, XB(618), ZB(2102)), 1.8, 1.8);
    for (let i = 0; i < 8; i++) { const px = 2230 + i * 15; bar([XB(610 + i * 7), lowSide(5, ZB(px)) - 0.2, ZB(px)], [XB(650 + i * 4), lowSide(4, ZB(px + 14)) - 0.2, ZB(px + 14)], 0.4, 0.4, M.dark, { parent: g }); }
    rail(g, [1990, 2100, 2250, 2400].map((px) => { const z = ZB(px); return [chineX(z), chineY(z) - 0.05, z]; }), 0.6, 0.5, M.paint);
    for (const px of [1700, 1965]) rail(g, [[4.4, bellyY(ZB(px)) - 0.02, ZB(px)], [13.4, bellyY(ZB(px)) - 0.02, ZB(px)]], 0.4, 0.3, M.dark);
    under(g, below([1935, 720], [1935, 682], [2005, 676], [2015, 690], [2015, 720]), 0.55, M.paint);
    under(g, below([1616, 720], [1616, 672], [1700, 668], [1700, 720]), 0.25, M.dark);
    for (const py of [700, 712]) box(0.3, 0.3, 7, XB(py), lowSide(1, ZB(1850)) - 0.2, ZB(1850), M.steel, { parent: g });
  });
  vtolCentre();
  function vtolCentre() {
    const q = mount(root, [0, bellyY(ZB(1147)), ZB(1147)], [0, -1, 0]);
    shell(rounded([[-1.6, -4.7], [1.6, -4.7], [1.6, 4.7], [-1.6, 4.7]], 0.8, 2), 0.35, -0.3, M.dark, { parent: q, cell: 12, round: 0.15 });
    for (const k of [-1, 0, 1]) { box(1.9, 0.12, 2.1, 0, 0.36, k * 2.55, M.glow, { parent: q }); for (let i = 0; i < 5; i++) box(2.0, 0.26, 0.2, 0, 0.42, k * 2.55 - 0.84 + i * 0.42, M.black, { parent: q }); }
  }

  // MARK: Bridge: glazed nose, frame, and what shows through it.
  {
    const R = [
      { z: 83.0, t: [2.5, -1.25], m: [2.7, -1.75], b: [2.2, -2.45] },
      { z: 76.6, t: [3.0, 0.45], m: [4.0, -1.55], b: [3.3, -3.05] },
      { z: 72.2, t: [3.5, 1.65], m: [5.0, -1.35], b: [4.3, -3.75] },
    ];
    const P = (r, k, s) => [r[k][0] * s, r[k][1], r.z];
    const pane = (pts, m = M.glass, back = 0.05) => { const c = [0, -1.4, 77.5], q = pts.map((p) => p.map((v, i) => v + (c[i] - v) * (back / 4))); skin([pts, q], m); };
    for (const s of [1, -1]) {
      for (let i = 0; i < 2; i++) {
        const a = R[i], b = R[i + 1];
        bar(P(a, 't', s), P(b, 't', s), 0.24, 0.24, M.paint);
        bar(P(a, 'm', s), P(b, 'm', s), 0.3, 0.3, M.paint);
        bar(P(a, 'b', s), P(b, 'b', s), 0.32, 0.3, M.paint);
        pane([P(a, 't', s), P(b, 't', s), P(b, 'm', s), P(a, 'm', s)]);
        pane([P(a, 'm', s), P(b, 'm', s), P(b, 'b', s), P(a, 'b', s)], i ? M.dark : M.glass);
      }
      for (const r of R) { bar(P(r, 't', s), P(r, 'm', s), 0.26, 0.26, M.paint); bar(P(r, 'm', s), P(r, 'b', s), 0.26, 0.26, M.paint); }
      bar(P(R[1], 'm', s), P(R[2], 't', s), 0.2, 0.2, M.paint);
      // Consoles, seats.
      box(1.5, 0.9, 1.0, 1.35 * s, -2.05, 79.6, M.dark, { bevel: 0.12 });
      box(1.2, 0.5, 0.06, 1.35 * s, -1.4, 79.5, M.screen, { turn: [-0.5, 0, 0] });
      box(0.9, 0.2, 0.9, 1.35 * s, -2.0, 77.9, M.black, { bevel: 0.08 }); box(0.8, 1.2, 0.22, 1.35 * s, -1.3, 77.4, M.black, { bevel: 0.08, turn: [-0.2, 0, 0] });
      box(0.5, 0.9, 2.4, 3.1 * s, -1.9, 74.6, M.dark, { bevel: 0.1 }); box(0.06, 0.6, 1.8, 3.0 * s, -1.0, 74.6, M.screen, { turn: [0, 0, 0.2 * s] });
    }
    for (let i = 0; i < 2; i++) pane([P(R[i], 't', 1), P(R[i], 't', -1), P(R[i + 1], 't', -1), P(R[i + 1], 't', 1)]);
    pane([P(R[0], 't', 1), P(R[0], 't', -1), P(R[0], 'b', -1), P(R[0], 'b', 1)]);
    for (const r of R) { bar(P(r, 't', 1), P(r, 't', -1), 0.24, 0.24, M.paint); bar(P(r, 'b', 1), P(r, 'b', -1), 0.3, 0.3, M.paint); }
    // Floor, underside, back wall, captain's seat.
    skin([[[2.2, -2.45, 83], [-2.2, -2.45, 83], [-2.2, -2.62, 83], [2.2, -2.62, 83]], [[3.3, -2.75, 76.6], [-3.3, -2.75, 76.6], [-3.2, -3.35, 76.6], [3.2, -3.35, 76.6]], [[4.3, -2.75, 72.2], [-4.3, -2.75, 72.2], [-4.1, -4.0, 72.2], [4.1, -4.0, 72.2]]], M.paint, { crease: 20 });
    box(6.6, 4.4, 0.2, 0, -1.0, 72.5, M.dark, { bevel: 0.05 });
    box(3, 1.2, 0.08, 0, 0.2, 72.64, M.screen); box(1.4, 2.4, 0.1, 0, -1.6, 72.64, M.black);
    for (const x of [-2.4, 2.4]) box(0.1, 2.6, 0.08, x, -0.6, 72.64, M.lamp);
    box(1.1, 0.24, 1.0, 0, -1.9, 75.0, M.black, { bevel: 0.08 }); box(1.0, 1.4, 0.24, 0, -1.1, 74.4, M.black, { bevel: 0.08, turn: [-0.2, 0, 0] });
    box(2.2, 0.7, 0.4, 0, -2.0, 76.6, M.dark, { bevel: 0.08 }); box(1.8, 0.3, 0.05, 0, -1.6, 76.5, M.screen, { turn: [-0.5, 0, 0] });
    // Grab hooks and chin grille under the glass.
    for (const x of [-1.7, 1.7]) box(0.4, 0.5, 1.4, x, -3.4, 76.4, M.steel, { bevel: 0.1 });
    box(3.4, 0.7, 0.4, 0, -3.7, 72.4, M.dark, { bevel: 0.1 }); box(2.8, 0.36, 0.2, 0, -3.7, 72.64, M.steel);
  }

  // MARK: Turrets.
  /** Barrel along +z from (x, y, z). */
  const barrel = (g, x, y, z, l, r) => {
    box(r * 3.4, r * 3.6, l * 0.36, x, y, z + l * 0.18, M.dark, { parent: g, bevel: r * 0.5 });
    cylinder(r * 0.9, l * 0.6, x, y, z + l * 0.62, M.steel, 'z', { parent: g, segments: 8 });
    cylinder(r * 1.4, l * 0.14, x, y, z + l * 0.93, M.black, 'z', { parent: g, segments: 8 });
    box(r * 1.6, r * 1.6, l * 0.12, x, y + r * 2, z + l * 0.2, M.paint, { parent: g });
  };
  // Two manned quad turrets on the forward deck.
  for (const s of [1, -1]) {
    const x = 8.8 * s, z = ZA(874), g = group('', x, topY(8.8, z) + 0.3, z);
    lathe([[3.2, -0.2], [3.2, 0.12], [2.7, 0.2], [2.6, 0.05], [0, 0.05]], 0, 0, 0, M.dark, 'y', { parent: g, segments: 32 });
    cylinder(1.5, 0.6, 0, 0.3, 0, M.black, 'y', { parent: g, segments: 24 });
    loft([{ z: 2.4, p: [[-0.8, 1.1], [0.8, 1.1], [0.7, 2.3], [-0.7, 2.3]] }, { z: 1.0, p: [[-1.2, 0.55], [1.2, 0.55], [1.1, 2.7], [-1.1, 2.7]] }], M.glass, { parent: g, radius: 0.1, steps: 1 });
    loft([{ z: 1.0, p: [[-1.3, 0.5], [1.3, 0.5], [1.2, 2.8], [-1.2, 2.8]] }, { z: -1.4, p: [[-1.3, 0.5], [1.3, 0.5], [1.2, 2.8], [-1.2, 2.8]] }, { z: -2.2, p: [[-0.9, 0.8], [0.9, 0.8], [0.8, 2.4], [-0.8, 2.4]] }], M.paint, { parent: g, radius: 0.25, steps: 1 });
    for (const k of [-1, 1]) {
      rail(g, [[0.75 * k, 1.1, 2.45], [0.68 * k, 2.3, 2.45], [1.12 * k, 2.75, 1.0]], 0.14, 0.14, M.dark);
      box(0.2, 0.5, 1.8, 1.3 * k, 2.4, -0.3, M.blue, { parent: g });
      box(1.0, 1.9, 1.5, 1.95 * k, 1.6, -0.4, M.dark, { parent: g, bevel: 0.2 });
      for (const y of [1.05, 2.2]) barrel(g, 2.35 * k, y, -0.7, 5.2, 0.17);
    }
    lathe([[1.0, 2.75], [0.95, 3.0], [0.5, 3.1], [0, 3.1]], 0, 0, -0.4, M.dark, 'y', { parent: g, segments: 16 });
  }
  // Primary turret under the chin: a glazed cabin between two long guns.
  {
    const z = ZB(330), g = group('', 0, lowSide(0, z), z);
    cylinder(2.6, 0.5, 0, -0.15, 0, M.dark, 'y', { parent: g, segments: 32 });
    loft([{ z: 4.4, p: [[-0.9, -0.7], [0.9, -0.7], [0.8, -2.2], [-0.8, -2.2]] }, { z: 2.6, p: [[-1.3, -0.4], [1.3, -0.4], [1.1, -2.7], [-1.1, -2.7]] }], M.glass, { parent: g, radius: 0.1, steps: 1 });
    loft([{ z: 2.7, p: [[-1.4, -0.3], [1.4, -0.3], [1.2, -2.8], [-1.2, -2.8]] }, { z: -2.6, p: [[-1.4, -0.3], [1.4, -0.3], [1.2, -2.6], [-1.2, -2.6]] }, { z: -4.0, p: [[-1.0, -0.6], [1.0, -0.6], [0.9, -2.0], [-0.9, -2.0]] }], M.dark, { parent: g, radius: 0.2, steps: 1 });
    for (const k of [-1, 1]) {
      rail(g, [[0.85 * k, -0.7, 4.45], [0.78 * k, -2.2, 4.45], [1.12 * k, -2.75, 2.6]], 0.16, 0.16, M.paint);
      loft([[2.4, 0.7], [1.4, 1], [-2.4, 1], [-4.2, 0.55]].map(([zz, q]) => ({ z: zz, p: [[1.4 * k, -0.6], [(1.4 + 1.6 * q) * k, -0.6 - 0.3 * q], [(1.4 + 1.8 * q) * k, -1.5], [(1.4 + 1.4 * q) * k, -1.4 - q], [1.4 * k, -1.4 - q]] })), M.paint, { parent: g, radius: 0.15, steps: 1 });
      bar([2.5 * k, -0.72, 1.4], [2.0 * k, -0.66, -3.6], 0.6, 0.14, M.blue, { parent: g });
      box(0.12, 0.5, 2.6, 3.2 * k, -1.4, -0.9, M.blue, { parent: g, turn: [0.5, 0, 0] });
      const x = 2.2 * k;
      box(0.95, 0.9, 6, x, -1.4, 4.6, M.paint, { parent: g, bevel: 0.2 });
      box(1.02, 0.3, 3.2, x, -1.4, 6.2, M.black, { parent: g });
      cylinder(0.5, 0.3, x, -1.4, 7.8, M.red, 'z', { parent: g, segments: 14 });
      lathe([[0.56, 0], [0.52, 0.6], [0.36, 2.6], [0.36, 2.9], [0.2, 2.9], [0.2, 2.3]], x, -1.4, 7.9, M.dark, 'z', { parent: g, segments: 14 });
    }
  }
  // Lower rear quad turret and upper rear missile turret.
  {
    const z = ZB(2165), g = group('', 0, lowSide(0, z), z); g.rotation.z = Math.PI;
    lathe([[2.3, -0.4], [2.2, 0.6], [1.6, 0.9], [0, 0.9]], 0, 0, 0, M.dark, 'y', { parent: g, segments: 24 });
    loft([[1.8, 0.7, 1.4], [0.6, 1.2, 1.8], [-1.6, 1.2, 1.8], [-2.6, 0.7, 1.3]].map(([zz, w, h]) => ({ z: zz, p: [[-w, 0.9], [w, 0.9], [w, h + 0.4], [w * 0.6, h + 0.8], [-w * 0.6, h + 0.8], [-w, h + 0.4]] })), M.paint, { parent: g, radius: 0.12, steps: 1 });
    for (const k of [-1, 1]) for (const y of [1.3, 2.1]) barrel(g, 1.7 * k, y, -1, 4.4, 0.14);
  }
  {
    const z = ZA(2325), g = group('', 0, topY(0, z) + 0.2, z);
    lathe([[3.6, -0.6], [3.5, 0.7], [3.1, 0.95], [2.9, 0.75], [2.4, 0.75], [2.3, 1.2], [0, 1.2]], 0, 0, 0, M.paint, 'y', { parent: g, segments: 36 });
    cylinder(1.1, 0.9, 0, 1.6, 0, M.black, 'y', { parent: g, segments: 18 });
    loft([[2.6, 0.4, 2.5], [0.8, 1.3, 3.1], [-1.8, 1.4, 3.1], [-2.8, 0.8, 2.6]].map(([zz, w, h]) => ({ z: zz, p: [[-w, 1.9], [w, 1.9], [w * 0.9, h - 0.2], [w * 0.5, h], [-w * 0.5, h], [-w * 0.9, h - 0.2]] })), M.paint, { parent: g, radius: 0.12, steps: 1 });
    for (const k of [-1, 1]) {
      box(1.1, 1.6, 2.4, 2.0 * k, 2.9, 0.1, M.dark, { parent: g, bevel: 0.12 });
      for (let i = 0; i < 6; i++) for (const e of [-1, 1]) if (e < 0) cylinder(0.2, 0.3, (2.0 + (i % 2 - 0.5) * 0.48) * k, 2.4 + Math.floor(i / 2) * 0.5, -1.15, M.steel, 'z', { parent: g, segments: 8 });
    }
  }
  // Point defence turrets.
  for (const s of [1, -1]) { pdc(group('', XA(525) * s, 1.1, ZA(418))); pdc(onLow(root, XB(308) * s, ZB(1552))); pdc(onTop(root, XA(590) * s, ZA(1254))); }
  pdc(onTop(root, 0, ZA(2062)).translateY(0.9)); pdc(onLow(root, 0, ZB(2360)));
  pdc(mount(root, [0, bellyY(0), 0.6], [0, -1, 0]));

  // MARK: Engine pods on their arms: four alike, turned about the ship's axis. Local x points outward.
  const TILT = 0.594, PODS = [['PodTopR', TILT, 1, 1], ['PodTopL', Math.PI - TILT, -1, 1], ['PodBottomL', Math.PI + TILT, -1, -1], ['PodBottomR', -TILT, 1, -1]];
  for (const [name, turn, sx, sy] of PODS) {
    const pod = group(name, 25.5 * sx, 12.2 * sy, 0);
    pod.rotation.z = turn;
    const o = { parent: pod };
    // Main nacelle: chamfered body, bulb in the intake, blue exhaust.
    const body = (z, w0, w1, h, c = 1.4) => ({ z, p: [[-w0, -h + c], [-w0 + c * 0.8, -h], [w1 - c * 0.8, -h], [w1, -h + c], [w1, h - c], [w1 - c * 0.8, h], [-w0 + c * 0.8, h], [-w0, h - c]] });
    const ringZ = (z, ...r) => body(z, ...r).p.map(([x, y]) => [x, y, z]);
    const tube = (a, b, m) => { const t = []; a.forEach((p, i) => { const j = (i + 1) % a.length; t.push([p, a[j], b[j]], [p, b[j], b[i]]); }); soup(t, m, null, pod, 24); };
    tube(ringZ(-53.4, 2.2, 2.2, 2.7, 1.1), ringZ(-57.2, 1.9, 1.9, 2.4, 1), M.black);
    tube(ringZ(-52.9, 2.7, 2.7, 3.3, 1.3), ringZ(-53.4, 2.2, 2.2, 2.7, 1.1), M.steel);
    loft([body(12.1, 2.7, 2.7, 3.3, 1.3), body(10.6, 3.0, 2.9, 3.7), body(5, 3.0, 2.9, 3.8), body(-8, 3.0, 2.9, 3.8), body(-12.6, 2.8, 2.7, 3.4)], M.hull, { parent: group('', 0, 0, -65, pod), radius: 0.12, steps: 1, crease: 26, caps: [false, false] });
    lathe([[0, 2.6], [0.8, 2.3], [1.35, 1.4], [1.5, 0], [1.5, -2]], 0, 0, -56, M.dark, 'z', { ...o, segments: 16 });
    tube(ringZ(-55.2, 2.05, 2.05, 2.55, 1.05), ringZ(-55.5, 1.7, 1.7, 2.2, 0.9), M.glow);
    prism(body(0, 1.95, 1.95, 2.45, 1).p, -57.3, -57.1, M.black, o);
    tube(ringZ(-79.4, 2.0, 1.9, 2.7, 1), ringZ(-77.6, 2.8, 2.7, 3.4), M.paint);
    tube(ringZ(-76, 1.5, 1.4, 2.0, 0.8), ringZ(-79.4, 1.9, 1.8, 2.6, 1), M.blue);
    prism(body(0, 1.6, 1.5, 2.2, 0.8).p, -76.2, -76, M.black, o);
    for (const x of [-0.8, 0.7]) box(0.5, 3.6, 0.2, x, 0, -76.3, M.glow, o);
    for (let i = 0; i < 9; i++) box(2.6, 0.16, 1.6, 0, -1.9 + i * 0.475, -77.2, i % 2 ? M.blue : M.dark, o);
    box(1.3, 3.6, 2.4, -0.1, 0, -78, M.dark, { ...o, bevel: 0.3 });
    for (const q of [1, -1]) {
      // Side armour, ribbed cheeks, pale chevrons.
      const plate = (pts, y0, y1, m, r = 0.2) => shell(rounded(pts, r, 1), Math.max(y0 * q, y1 * q), Math.min(y0 * q, y1 * q), m, { ...o, cell: 14, round: 0.1 });
      plate([[-2.4, -53.6], [0.8, -52.8], [2.6, -56], [2.4, -73], [-1.0, -79.6], [-2.0, -79], [-2.4, -70]], 3.7, 4.15, M.hull);
      plate([[-2.9, -54.8], [-1.1, -54], [0.4, -57], [0.4, -62], [-1.4, -64.8], [-2.9, -64.4]], 4.0, 4.5, M.paint);
      for (let i = 0; i < 6; i++) box(0.2, 0.3, 6.2 - i * 0.5, -2.5 + i * 0.48, 4.55 * q, -59.3 + i * 0.1, M.steel, o);
      bar([-1.6, 4.25 * q, -71.2], [2.2, 4.25 * q, -67.6], 0.5, 0.16, M.white, o); bar([-1.6, 4.22 * q, -70.0], [2.2, 4.22 * q, -66.4], 0.24, 0.14, M.red, o);
      // Blue mesh vents near the stern.
      box(2.4, 0.3, 4.4, 0.4, 3.75 * q, -75.6, M.blue, { ...o, bevel: 0.08 }); for (let i = 0; i < 5; i++) box(2.5, 0.2, 0.16, 0.4, 3.9 * q, -73.8 - i * 0.85, M.dark, o);
      plate([[2.3, -56], [3.4, -56.5], [3.4, -74], [2.3, -75]], 2.6, 3.4, M.paint);
      // Clamshell of the outer engine.
      plate([[4.0, -50.6], [7.0, -49.0], [7.0, -63], [6.4, -65.6], [6.4, -73.4], [3.8, -74.2]], 2.0, 2.55, M.hull);
      for (const z of [-52.2, -54.6]) { box(3.0, 0.7, 1.1, 5.4, 2.25 * q, z, M.black, { ...o, turn: [0, 0.35, 0] }); }
      for (let i = 0; i < 5; i++) box(2.0, 0.5, 0.7, 5.2, 2.5 * q, -67.4 - i * 1.25, M.dark, { ...o, bevel: 0.1, turn: [0.35 * q, 0, 0] });
      plate([[6.9, -48.8], [7.8, -48.2], [7.9, -61.6], [6.9, -62.6]], 0.7, 1.7, M.paint);
      bar([7.0, 1.4 * q, -63], [6.6, 1.4 * q, -74.6], 0.3, 0.3, M.steel, o);
      box(0.6, 0.9, 16, -3.1, 1.6 * q, -66, M.dark, { ...o, bevel: 0.15 });
    }
    // Outer engine: open intake with vanes, three glowing cells behind it.
    const outer = (z, r) => ({ z, p: Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [5.3 + Math.cos(a) * r, Math.sin(a) * r]; }) });
    const oct = (z, r) => outer(z, r).p.map(([x, y]) => [x, y, z]);
    loft([outer(0, 2.0), outer(-1.2, 2.1), outer(-15.6, 2.0), outer(-25.2, 1.7), outer(-27, 1.1)], M.paint, { parent: group('', 0, 0, -50.4, pod), radius: 0.1, steps: 1, crease: 26, caps: [false, true] });
    tube(oct(-50.4, 2.0), oct(-50.5, 1.65), M.steel); tube(oct(-50.5, 1.65), oct(-54, 1.4), M.black);
    prism(outer(0, 1.45).p, -54.1, -53.9, M.black, o);
    for (const a of [-0.7, 0, 0.7]) box(0.24, 2.7, 1.6, 5.3 + a, 0, -52.2, M.dark, { ...o, turn: [0, 0, a * 0.2] });
    box(2.6, 0.3, 1.2, 5.3, 0, -51.6, M.steel, o);
    for (const z of [-68.6, -70.2, -71.8]) for (const q of [1, -1]) cylinder(0.55, 0.5, 4.1, 2.15 * q, z, M.glow, 'y', { ...o, segments: 12 });
    // Bridge between the two bodies, hinge of the boom.
    box(1.6, 2.6, 19, 3.6, 0, -65.5, M.black, { ...o, bevel: 0.2 });
    box(1.0, 1.7, 3.2, 7.5, 0, -62.6, M.dark, { ...o, bevel: 0.2 });
    cylinder(0.55, 2.2, 7.8, 0, -62, M.steel, 'y', { ...o, segments: 12 });
    // Joint toward the arm.
    box(1.6, 2.6, 13, -3.5, 0, -67, M.black, { ...o, bevel: 0.3 });

    // Boom: built along −z, then swung out; the .json folds it back along the pod.
    const boom = group(name.replace('Pod', 'Boom'), 7.9, 0, -62, pod);
    boom.rotation.y = -0.68;
    loft([[-0.2, 0.5], [-1.2, 0.72], [-12.4, 0.72], [-17.1, 0.6]].map(([z, w]) => ({ z, p: [[-0.35, -w], [0.35, -w], [0.42, -w * 0.5], [0.42, w * 0.5], [0.35, w], [-0.35, w]] })), M.paint, { parent: boom, radius: 0.04, steps: 1 });
    box(0.5, 1.1, 6.4, 0.24, 0, -4.4, M.blue, { parent: boom, bevel: 0.1 });
    for (let i = 0; i < 9; i++) box(0.2, 1.1, 0.24, -0.4, 0, -9.4 - i * 0.7, M.black, { parent: boom });
    box(0.8, 1.3, 0.7, 0, 0, -17.4, M.navRed, { parent: boom, bevel: 0.1 });
  }

  // MARK: Landing gear: wells under the belly, doors, legs folded forward.
  const LEG_Y = -8.2, legs = [['RF', 2.0, 24.2], ['LF', -2.0, 24.2], ['RB', 8.95, -42.4], ['LB', -8.95, -42.4]];
  const wellLine = (o, x0, x1) => [[x0, o.fore], [x1, o.fore], [x1, o.aft], [x0, o.aft]];
  well(wellLine(NOSE_WELL, -NOSE_WELL.x, NOSE_WELL.x), bellyY, -5.4, M.dark, M.black);
  for (const s of [1, -1]) well(wellLine(REAR_WELL, REAR_WELL.x0 * s, REAR_WELL.x1 * s), bellyY, -5.4, M.dark, M.black);
  for (const [x, w, o] of [[0, 8, NOSE_WELL], [8.95, 9, REAR_WELL], [-8.95, 9, REAR_WELL]]) {
    const q = group('', x, -5.5, (o.fore + o.aft) / 2); q.rotation.z = Math.PI;
    works(q, -w / 2, w / 2, -6.6, 6.6, 14, 0.4);
    for (const k of [-1, 1]) box(0.16, 0.12, 9, k * (w / 2 - 0.4), 0.1, 0, M.lamp, { parent: q });
  }
  for (const [n, x, z] of legs) {
    const leg = group(`Gear_${n}`, x, LEG_Y, z), o = { parent: leg }, H = LEG_Y - GROUND;
    leg.rotation.x = -Math.PI / 2;
    cylinder(0.7, 2.8, 0, 0, 0, M.dark, 'x', { ...o, segments: 14 });
    box(1.7, 5.4, 1.5, 0, -2.8, 0, M.dark, { ...o, bevel: 0.25 });
    for (const k of [-1, 1]) {
      box(0.5, 5.8, 1.9, 0.95 * k, -3.0, 0, M.paint, { ...o, bevel: 0.14 });
      cylinder(0.42, 4.6, 0.55 * k, -6.6, 0.1, M.steel, 'y', { ...o, segments: 12 });
      bar([0.7 * k, -4.6, 1.1], [0.7 * k, -H + 1.3, 1.5], 0.4, 0.4, M.dark, o);
      bar([0.7 * k, -4.6, -1.1], [0.7 * k, -H + 1.3, -1.7], 0.4, 0.4, M.dark, o);
      box(0.12, 1.2, 0.5, 1.22 * k, -2.0, 0, M.amber, o);
    }
    box(2.2, 1.0, 2.4, 0, -H + 1.5, 0, M.dark, { ...o, bevel: 0.25 });
    cylinder(0.5, 2.6, 0, -H + 1.5, 0, M.steel, 'x', { ...o, segments: 12 });
    // Foot: a wide pad with sloped toes.
    slab([[2.4, -H + 0.35], [1.7, -H + 0.95], [-1.7, -H + 0.95], [-2.4, -H + 0.35], [-2.4, -H + 0.1], [2.4, -H + 0.1]], -1.85, 1.85, M.paint, { ...o, bevel: 0.14 });
    for (const k of [-1, 0, 1]) box(1.1, 0.2, 4.5, 1.22 * k, -H + 0.1, 0, M.black, { ...o, bevel: 0.05 });
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) box(0.3, 0.1, 0.7, -1.2 + i * 0.8, -H + 0.68, 2.08 * k, M.white, { ...o, turn: [0.7 * k, 0.5, 0] });
  }
  /** Well door hinged at x, reaching `w` toward dir (±1); closed flush with the belly. */
  const gearDoors = [];
  const gearDoor = (name, x, w, dir, o) => {
    const g = group(name, x, -11.8, (o.fore + o.aft) / 2), l = o.fore - o.aft - 0.12;
    gearDoors.push([name, dir]);
    const y0 = bellyY(o.fore - 1) + 11.8;
    box(w - 0.06, 0.3, l, (w / 2) * dir, y0 + 0.13, 0, M.paint, { parent: g, bevel: 0.05 });
    const P = (pts) => pts.map(([a, z]) => [a * w * dir, z * l]);
    // Raised octagon half and the long wedge down its middle.
    shell(rounded(P([[0.1, 0.36], [0.4, 0.45], [0.97, 0.46], [0.97, -0.46], [0.4, -0.46], [0.1, -0.36]]), 0.2, 1), y0, y0 - 0.22, M.hull === null ? M.paint : M.paint, { parent: g, cell: 20, round: 0.1 });
    shell(rounded(P([[0.97, 0.3], [0.86, 0.32], [0.5, -0.32], [0.5, -0.4], [0.97, -0.4]]), 0.15, 1), y0 - 0.1, y0 - 0.42, M.dark, { parent: g, cell: 20, round: 0.1 });
    for (let i = 0; i < 2; i++) bar([w * (0.62 + i * 0.22) * dir, y0 - 0.5, -l * 0.28], [w * (0.62 + i * 0.22) * dir, y0 - 0.5, -l * 0.42], 0.24, 0.24, M.steel, { parent: g });
    bar([w * 0.24 * dir, y0 - 0.28, l * 0.3], [w * 0.5 * dir, y0 - 0.28, l * 0.02], 0.3, 0.2, M.dark, { parent: g });
    bar([w * 0.24 * dir, y0 - 0.28, -l * 0.24], [w * 0.5 * dir, y0 - 0.28, l * 0.02], 0.3, 0.2, M.dark, { parent: g });
    for (const z of [-0.3, 0, 0.3]) box(w * 0.8, 0.24, 0.4, w * 0.5 * dir, y0 + 0.38, z * l, M.dark, { parent: g });
  };
  gearDoor('GearDoorFrontR', NOSE_WELL.x, NOSE_WELL.x, -1, NOSE_WELL); gearDoor('GearDoorFrontL', -NOSE_WELL.x, NOSE_WELL.x, 1, NOSE_WELL);
  const ww = (REAR_WELL.x1 - REAR_WELL.x0) / 2;
  gearDoor('GearDoorRearROut', REAR_WELL.x1, ww, -1, REAR_WELL); gearDoor('GearDoorRearRIn', REAR_WELL.x0, ww, 1, REAR_WELL);
  gearDoor('GearDoorRearLOut', -REAR_WELL.x1, ww, 1, REAR_WELL); gearDoor('GearDoorRearLIn', -REAR_WELL.x0, ww, -1, REAR_WELL);

  // MARK: The ship's name on both cheeks and on the stern roof.
  const word = (a, b, c, d) => quad(a, b, c, d, M.decal);
  {
    const cx = curve([[57, 16], [48.6, 18]]), ct = curve([[57, 1.1], [48.6, 1.2]]);
    // t from the chamfer's top corner to its bottom one, a little off the surface.
    const on = (z, t, s) => [(cx(z) - 1.9 * (1 - t) + 0.12) * s, ct(z) - 1.8 * t + 0.12, z];
    const [z0, z1] = [57, 51];
    word(on(z0, 0.92, 1), on(z1, 0.92, 1), on(z1, 0.22, 1), on(z0, 0.22, 1));
    word(on(z1, 0.92, -1), on(z0, 0.92, -1), on(z0, 0.22, -1), on(z1, 0.22, -1));
    word([4.6, 3.95, -80.8], [-4.6, 3.95, -80.8], [-4.6, 3.95, -79.2], [4.6, 3.95, -79.2]);
  }

  // MARK: Finish. The occlusion is worked out with the doors open and the legs down, so rooms and wells
  // are not black, then everything goes back to its closed pose.
  const deg = Math.PI / 180, turnZ = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
  const OPEN = 100 * deg;
  const pose = [['Ramp', 'x', 19.3], ['SideDoorR', 'z', -71.3], ['SideDoorL', 'z', 71.3], ['SideDoorMidR', 'z', 180], ['SideDoorMidL', 'z', -180], ['SideDoorEndR', 'z', -180], ['SideDoorEndL', 'z', 180], ['HangarDoorR', 'z', -100], ['HangarDoorL', 'z', 100],
    ...legs.map(([n]) => [`Gear_${n}`, 'x', 90]), ...gearDoors.map(([n, dir]) => [n, 'z', -90 * dir])];
  const rest = pose.map(([n, axis, a]) => {
    const o = root.getObjectByName(n), q = o.quaternion.clone();
    o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(axis === 'x' ? 1 : 0, 0, axis === 'z' ? 1 : 0), a * deg));
    return [o, q];
  });
  // Half size while baking: bake's distances are made for a ship of about 50 m.
  const SCALE = 0.5;
  root.scale.setScalar(SCALE);

  const boxMap = (p, n) => {
    const [x, y, z] = n.map(Math.abs);
    return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / TILE / TILES + 0.5);
  };
  const onSheet = (p, n) => {
    const l = Math.hypot(...n) || 1, up = n[1] / l;
    if (up > 0.42) return sheetTop(p[0], p[2]);
    if (up < -0.42) return sheetLow(p[0], p[2]);
    if (Math.abs(n[2] / l) > 0.75) return boxMap(p, n);
    return sheetSide(p[1], p[2]);
  };
  bake(THREE, root, {
    moving: [...pose.map((p) => p[0]), ...PODS.flatMap(([n]) => [n, n.replace('Pod', 'Boom')])],
    share: {
      PodTopL: 'PodTopR', PodBottomL: 'PodTopR', PodBottomR: 'PodTopR', BoomTopL: 'BoomTopR', BoomBottomL: 'BoomTopR', BoomBottomR: 'BoomTopR',
      Gear_LF: 'Gear_RF', Gear_RB: 'Gear_RF', Gear_LB: 'Gear_RF', GearDoorRearLIn: 'GearDoorRearROut', GearDoorRearLOut: 'GearDoorRearRIn',
    },
    maxEdge: 2.6, directions: 130, resolution: 1400,
    keep: (x, y, z) => { const [X, Y, Zz] = [Math.abs(x) / SCALE, y / SCALE, z / SCALE]; return (X < 16 && Y > 1 && Y < 10.3 && Zz < -1.7 && Zz > -49.4) || (X < 11.2 && Y > -11.4 && Y < -3.2 && Zz < 17.7 && Zz > -28.8); },
    noShadow: ['Glass', 'Lamp', 'Screen', 'NavRed', 'Decal'],
    uv: (material, q, n) => {
      const p = q.map((v) => v / SCALE);
      if (material.name === 'Decal') {
        if (p[2] < 0) return [(4.6 - p[0]) / 9.2, (p[2] + 80.8) / 1.6];
        return [p[0] > 0 ? (57 - p[2]) / 6 : (p[2] - 51) / 6, clamp((p[1] + 0.42) / 1.26)];
      }
      if (material.name === 'Hull') return onSheet(p, n);
      if (material.name === 'DoorSkin') {
        const s = p[0] > hinge.x - 3 ? 1 : -1, c = [p[0] - hinge.x * s, p[1] - hinge.y, p[2]], r = turnZ(c, OPEN * s);
        return onSheet([r[0] + hinge.x * s, r[1] + hinge.y, r[2]], turnZ(n, OPEN * s));
      }
      return boxMap(p, n);
    },
  });
  root.scale.setScalar(1);
  root.traverse((o) => {
    const uv = o.geometry?.attributes.uv;
    if (uv && !(uv.array instanceof Uint16Array)) o.geometry.setAttribute('uv', new THREE.BufferAttribute(Uint16Array.from(uv.array, (v) => Math.round(clamp(v) * 65535)), 2, true));
  });
  for (const [o, q] of rest) o.quaternion.copy(q);
  root.updateMatrixWorld(true);
  return root;
}
