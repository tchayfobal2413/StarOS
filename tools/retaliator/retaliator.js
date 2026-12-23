// Aegis Retaliator, modelled by hand from public reference views (above, below, port, front, rear and landed,
// on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 70.6 × 42.9 × 12.8 m in flight.
// Named nodes for the app:
// - "Ramp" + "RampExt": folding stair under the belly, behind the docking collar.
// - "BayDoor_R/L": doors of the forward torpedo bay.
// - "Gear_*" (ten legs, stored pointing forward) and "GearDoor_*".
// - "Pod_*": the six tilting engines. They stand up with the VTOL state only, never with the gear.
// Materials named "EngineGlow" light up with engine power.

import { detailKit, bake, curve, clamp } from '../asgard/detail.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// MARK: - Measures, read on 1900 px wide crops of the views

// From above: 31.9 px a metre (camera about 150 m away, hence `y`), z = 0 at pixel 1281, axis at 720.
const above = (px, py, y) => { const s = 31.9 * (1 + y / 150); return [(720 - py) / s, (1281 - px) / s]; };
const A = (u, v, y = 1) => above(140 + 0.6105 * u, 260 + 0.6105 * v, y); // front half
const R = (u, v, y = 0) => above(1120 + 0.6895 * u, 20 + 0.6895 * v, y); // rear half
// From below: 32.2 px a metre.
const below = (px, py, y) => { const s = 32.2 * (1 - y / 150); return [(720 - py) / s, (1280 - px) / s]; };
const B = (u, v, y = -1) => below(130 + 0.6316 * u, 260 + 0.6316 * v, y);
const C = (u, v, y = -1) => below(1100 + 0.7 * u, 20 + 0.7 * v, y);
// From port, 34.5 px a metre on the axis: [y, z].
const port = (px, py, x) => { const s = 34.5 * (1 + x / 150); return [(760 - py) / s, (1275 - px) / s]; };
const S = (u, v, x = 5) => port(40 + 0.6632 * u, 480 + 0.6632 * v, x);
const T = (u, v, x = 7) => port(1080 + 0.7579 * u, 480 + 0.7579 * v, x);

/** Chine of the forward hull, port half, nose first. */
const CHINE = [[30, 753], [70, 710], [125, 655], [210, 610], [300, 565], [400, 512], [575, 312], [610, 303], [720, 300], [960, 297], [1030, 311], [1380, 405], [1660, 487]].map(([u, v]) => A(u, v));
const chineX = curve(CHINE.map(([x, z]) => [z, x]));

/** Shoulders (intakes to engines), port half: [z, inner foot, inner top, outer top, outer bulge, outer foot]. */
const SHOULDER = [
  [20, 2.5, [3.4, 4.8], [6.7, 3.85], [7.45, 2.4], 7.75],
  [16.5, 2.6, [3.3, 4.6], [6.85, 3.6], [7.6, 2.3], 7.85],
  [12, 2.6, [3.2, 4.3], [6.1, 3.5], [6.95, 2.2], 7.1],
  [8, 2.6, [3.05, 3.9], [5.1, 3.3], [5.9, 2.1], 6.1],
  [4, 2.35, [2.8, 3.55], [4.6, 3.0], [5.2, 2], 5.35],
  [0, 2.25, [2.7, 3.35], [4.3, 2.85], [4.75, 1.9], 4.9],
  [-5, 2.25, [2.7, 3.25], [4.15, 2.85], [4.5, 1.9], 4.6],
  [-8.3, 2.25, [2.7, 3.3], [4.1, 2.95], [4.4, 1.9], 4.5],
  [-10.2, 2.25, [2.7, 3.65], [4.1, 3.3], [4.4, 1.9], 4.5],
  [-17.2, 2.25, [2.7, 3.5], [4.05, 3.2], [4.35, 1.9], 4.4],
];
const shoulderY = (x, z) => {
  let i = SHOULDER.findIndex((s) => s[0] <= z);
  if (i < 0) i = SHOULDER.length - 1;
  i = Math.max(1, i);
  const a = SHOULDER[i - 1], b = SHOULDER[i], t = clamp((a[0] - z) / (a[0] - b[0]));
  const m = (p, q) => p + (q - p) * t;
  return curve([[m(a[1], b[1]), 1], [m(a[2][0], b[2][0]), m(a[2][1], b[2][1])], [m(a[3][0], b[3][0]), m(a[3][1], b[3][1])], [m(a[4][0], b[4][0]), m(a[4][1], b[4][1])], [m(a[5], b[5]), 1]])(x);
};

const WING = [[865, 480], [880, 432], [880, 388], [1500, 27], [1588, 92], [1592, 120], [1165, 566], [1108, 566], [1070, 612], [972, 620]].map(([u, v]) => R(u, v));
const GLOVE = [[40, 830], [50, 765], [250, 750], [340, 725], [420, 700], [480, 660], [560, 520], [640, 490], [852, 470], [975, 622], [1060, 640], [1060, 830]].map(([u, v]) => R(u, v));
const FIN = [[590, 685], [760, 636], [900, 628], [1180, 615], [1240, 595], [1575, 397], [1690, 397], [1803, 556], [1757, 592], [1607, 640], [1650, 662], [1590, 705], [1080, 705], [980, 660], [900, 652]];
const finY = (x) => 1.3 + Math.max(0, x - 7.1) * 0.87;
const lowFinY = (x) => -0.8 - Math.max(0, x - 7.1) * 0.58;
const wingY = (x) => -0.05 + (x - 9) * 0.02;

// MARK: - Markings: one drawn sheet, port half from above, from below and from the side

const SHEET = 2048, K = 28.5;
const topPx = (x, z) => [6 + x * K, 6 + (35.6 - z) * K];
const belowPx = (x, z) => [640 + x * K, 6 + (35.6 - z) * K];
const sidePx = (y, z) => [1280 + (7.5 - y) * K, 6 + (35.6 - z) * K];
const toUV = ([u, v]) => [u / SHEET, 1 - v / SHEET];
const PLAIN = [0.92, 0.5];
const GREY = '#4b4c4e', LIGHT = '#5b5c5e', DARK = '#353639', COAL = '#26272a', RED = '#8a1b19', MARK = '#a9a698';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(31);
  g.fillStyle = GREY;
  g.fillRect(0, 0, SHEET, SHEET);
  let at = topPx, from = A;
  const path = (p, close) => { g.beginPath(); p.forEach(([u, v], i) => { const q = at(...from(u, v)); if (i) g.lineTo(...q); else g.moveTo(...q); }); if (close) g.closePath(); };
  const fill = (color, ...p) => { path(p, true); g.fillStyle = color; g.fill(); };
  const line = (color, w, ...p) => { path(p); g.lineWidth = w * K; g.strokeStyle = color; g.lineJoin = 'round'; g.stroke(); };
  const seam = (...p) => { g.save(); g.translate(1, 1); line('rgba(200,200,205,0.22)', 0.03, ...p); g.restore(); line('rgba(10,10,12,0.75)', 0.042, ...p); };
  const loop = (...p) => seam(...p, p[0]);
  const mark = (...p) => line(MARK, 0.05, ...p);
  const ring = (...p) => mark(...p, p[0]);
  const dash = (u, v, du, dv = 0, c = '#141517', w = 0.09) => line(c, w, [u, v], [u + du, v + dv]);
  const wear = (x0, w, n) => {
    for (let i = 0; i < n; i++) {
      const u = x0 + rnd() * w, v = rnd() * SHEET, l = 12 + rnd() * 70, b = 3 + rnd() * 12, c = rnd() < 0.55 ? '10,10,12' : '205,205,212';
      const t = g.createLinearGradient(u, v - l / 2, u, v + l / 2);
      t.addColorStop(0, `rgba(${c},0)`); t.addColorStop(0.5, `rgba(${c},${0.03 + rnd() * 0.07})`); t.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = t; g.beginPath(); g.ellipse(u, v, b / 2, l / 2, 0, 0, 7); g.fill();
    }
  };

  // From above, front half. Chine border, then the shoulders.
  fill(DARK, [30, 760], [125, 650], [400, 510], [575, 310], [960, 295], [1660, 485], [1660, 520], [1000, 385], [620, 370], [420, 560], [140, 680], [60, 760]);
  fill(GREY, [605, 320], [1000, 310], [1035, 325], [1020, 345], [640, 362], [620, 355]);
  seam([605, 320], [1000, 310], [1035, 325], [1020, 345], [640, 362], [605, 320]);
  fill('#a4a6a8', [1005, 318], [1038, 322], [1026, 346], [1000, 340]);
  seam([1035, 311], [1680, 495]); seam([120, 660], [300, 570], [390, 520]);
  // Dark band along the inner shoulder.
  fill(DARK, [690, 540], [970, 540], [980, 590], [1370, 575], [1370, 605], [680, 606], [560, 606]);
  fill(DARK, [1080, 500], [1340, 545], [1370, 575], [1090, 572]);
  fill(LIGHT, [790, 425], [1040, 425], [1080, 570], [980, 520], [780, 440]);
  fill(LIGHT, [1040, 445], [1350, 495], [1450, 570], [1370, 565], [1330, 540], [1090, 495], [1045, 490]);
  mark([800, 432], [840, 432], [960, 472], [1005, 466], [985, 490], [945, 490], [800, 445], [800, 432]);
  mark([1045, 440], [1410, 497], [1450, 548], [1445, 568], [1400, 562], [1350, 520], [1110, 482], [1070, 493], [1022, 488], [1045, 440]);
  mark([1430, 515], [1455, 510], [1520, 565], [1680, 577], [1700, 565], [1755, 567], [1758, 590], [1600, 588], [1505, 575], [1430, 530], [1430, 515]);
  seam([970, 385], [1030, 400], [1090, 575], [1080, 600]); seam([740, 450], [920, 500], [955, 520], [970, 610]); seam([690, 592], [830, 585], [845, 565]); seam([965, 390], [968, 625]);
  seam([1170, 385], [1400, 460], [1480, 512], [1900, 545]); line(DARK, 0.22, [1330, 430], [1400, 465], [1490, 520], [1900, 545]);
  seam([1660, 490], [1662, 650]); seam([1770, 500], [1772, 650]); seam([1810, 505], [1810, 640]);
  for (const [u, v] of [[830, 425], [905, 423], [1090, 430], [1165, 440], [1100, 425], [1285, 465], [1360, 478]]) dash(u, v, 30, 3);
  dash(1012, 408, 16); dash(1012, 418, 16);
  // Nose, cockpit surround.
  seam([165, 640], [330, 600], [500, 555]); seam([300, 655], [500, 620]); mark([320, 622], [368, 607], [320, 618]);
  ring([692, 425], [700, 412], [702, 427]); ring([645, 545], [655, 533], [660, 540]);
  for (let i = 0; i < 14; i++) dash(245 + i * 11, 650 - i * 2.2, 3, 7, '#17181a', 0.06);
  // Deck.
  g.setLineDash([3, 2]); mark([345, 738], [345, 730], [403, 730], [403, 738]); g.setLineDash([]);
  seam([780, 650], [900, 690], [940, 720]); seam([500, 640], [500, 786]); seam([660, 640], [780, 632]); ring([685, 705], [695, 705], [690, 713]); ring([815, 705], [826, 705], [820, 713]);
  // Outline on the floor of the intakes.
  from = (x, z) => [x, z]; ring([3.5, 26.8], [4.35, 24.7], [6.3, 24.4], [5.7, 26.2], [3.8, 28]);
  seam([2.4, 29], [3.2, 25.5], [2.9, 22]); seam([3.2, 25.5], [6.8, 23.4]);
  // From above, rear half.
  from = R;
  fill(DARK, [430, 800], [570, 800], [500, 905], [440, 900]); fill(DARK, [480, 875], [720, 885], [700, 912], [500, 912]); seam([415, 797], [500, 905]); seam([180, 780], [180, 910]); seam([725, 815], [728, 905]); seam([1060, 815], [1060, 910]);
  line('#17181a', 0.16, [850, 860], [920, 860]);
  // Strake and glove.
  fill(DARK, [430, 705], [520, 600], [600, 510], [650, 490], [600, 680], [560, 690]); fill(GREY, [560, 690], [660, 530], [860, 480], [970, 620], [760, 636]);
  fill(DARK, [670, 545], [860, 490], [965, 622], [770, 630], [610, 670]); seam([645, 520], [600, 672]); mark([650, 545], [655, 525], [690, 505], [850, 482], [852, 487], [700, 520], [665, 530], [662, 545], [650, 545]);
  for (const v of [576, 625]) { loop([735, v - 20], [802, v - 20], [802, v + 20], [735, v + 20]); }
  seam([60, 780], [350, 765], [600, 700]); for (const u of [580, 588, 596]) dash(u, 615, 18, -50, '#1b1c1e', 0.05);
  // Wing.
  fill(DARK, [880, 385], [1500, 25], [1590, 92], [1500, 140], [1425, 82], [935, 420], [865, 480]);
  fill('#404144', [1425, 82], [1500, 28], [1590, 95], [1500, 140]);
  seam([935, 422], [1425, 85], [1500, 140]); seam([1010, 315], [1050, 350]); seam([865, 480], [935, 420]); seam([935, 420], [1070, 360]); mark([960, 398], [1048, 346], [1024, 350], [1034, 356]);
  mark([1030, 540], [1038, 540], [1035, 612], [1028, 612], [1030, 540]); loop([950, 445], [1000, 405], [1050, 430], [1000, 472]); for (let i = 0; i < 4; i++) dash(1110 + i * 6, 437, 6, -8);
  seam([1060, 362], [1180, 285], [1295, 205], [1400, 132]); seam([1165, 468], [1290, 378], [1395, 295], [1490, 203]); seam([1110, 540], [1190, 465]); seam([1265, 230], [1275, 280], [1220, 310]);
  for (const [a, b] of [[[1085, 385], [1200, 470]], [[1200, 300], [1295, 375]], [[1310, 215], [1395, 290]], [[1420, 145], [1495, 205]]]) line('#0b0b0c', 0.16, [a[0] + (b[0] - a[0]) * 0.4, a[1] + (b[1] - a[1]) * 0.4], b);
  fill(RED, [1165, 566], [1108, 566], [1045, 515], [1062, 505], [1100, 528], [1130, 528], [1195, 468], [1590, 118], [1590, 142]);
  for (const [u, v] of [[1160, 268], [1275, 192], [1385, 118], [930, 410]]) dash(u, v, 16, -8, MARK, 0.05);
  // Fin.
  fill(DARK, [590, 685], [760, 634], [1180, 613], [1240, 593], [1575, 395], [1510, 500], [1300, 640], [1250, 650], [900, 668]);
  line(RED, 0.13, [1020, 682], [1180, 680], [1250, 665], [1380, 595], [1420, 586], [1755, 586]); seam([1470, 588], [1555, 650]); seam([1335, 688], [1440, 600]); seam([1375, 515], [1720, 520]);
  fill('#404144', [1650, 515], [1722, 515], [1730, 530], [1655, 530]);
  seam([1690, 520], [1760, 585]); ring([1510, 690], [1520, 696], [1510, 702]); ring([1542, 696], [1553, 690], [1553, 702]); ring([1130, 696], [1140, 690], [1140, 702]); seam([1665, 595], [1655, 640]);
  // An invented unit stripe where the maker's emblem stands on the original.
  line(MARK, 0.2, [1560, 480], [1605, 430], [1650, 480]);
  // Fuselage and tail.
  fill(DARK, [180, 915], [500, 915], [500, 940], [440, 960], [180, 960]); seam([680, 910], [685, 1080]); seam([1410, 928], [1410, 1080]); seam([1540, 935], [1540, 975], [1350, 985]); loop([1455, 1009], [1535, 1009], [1535, 1025], [1455, 1025]); fill('#5f6063', [1445, 1003], [1600, 995], [1790, 970], [1790, 1070], [1445, 1040]);
  seam([1265, 965], [1265, 1080]); seam([1780, 965], [1780, 1080]);
  wear(6, 620, 260);

  // From below.
  // lighter than the back: this side only gets the light of the sky.
  const GREY2 = '#626467', DARK2 = '#4b4d51';
  g.fillStyle = GREY2; g.fillRect(630, 0, 640, SHEET);
  at = belowPx; from = B;
  fill(DARK2, [20, 755], [110, 640], [570, 290], [925, 277], [1610, 455], [1610, 510], [940, 362], [620, 385], [440, 560], [200, 690], [60, 760]);
  fill('#54565a', [610, 340], [900, 328], [930, 385], [635, 400]); loop([610, 340], [900, 328], [930, 385], [635, 400]); mark([612, 380], [630, 402], [690, 402], [710, 414], [860, 412], [885, 393], [925, 398]);
  dash(715, 407, 30, 0, RED, 0.05); dash(840, 403, 25, 0, RED, 0.05); line('#111214', 0.1, [775, 439], [885, 439]);
  seam([600, 290], [600, 330]); seam([995, 300], [1010, 360]); seam([760, 398], [758, 485]); seam([885, 390], [985, 485]); seam([940, 362], [1390, 480], [1610, 510]); seam([1010, 340], [1600, 495]);
  seam([350, 585], [520, 540], [650, 455], [1100, 450], [1270, 460], [1340, 505], [1520, 505], [1555, 520], [1555, 640], [1610, 655]); seam([500, 590], [650, 530], [735, 522]); seam([1150, 522], [1250, 530], [1290, 560], [1290, 610], [1330, 650]);
  loop([1400, 525], [1535, 525], [1535, 595], [1505, 623], [1425, 623], [1400, 595]); mark([1412, 602], [1430, 602], [1440, 607], [1495, 607], [1505, 602], [1525, 602]);
  for (const u of [1200, 1268, 1280]) dash(u, 592, 0, 14, '#1c1d1f', 0.06);
  mark([688, 700], [688, 640], [715, 613], [820, 612], [830, 606], [870, 606], [882, 612], [1000, 612], [1010, 606], [1050, 606], [1060, 612], [1165, 612], [1198, 640], [1198, 662]);
  for (let i = 0; i < 6; i++) fill(MARK, [612, 700 + i * 26 - 20], [612, 712 + i * 26 - 20], [694, 660 + i * 26 - 30], [694, 648 + i * 26 - 30]);
  fill(GREY2, [606, 640], [700, 640], [700, 672], [606, 680]);
  for (let i = 0; i < 5; i++) fill(MARK, [1315 + i * 62, 668], [1345 + i * 62, 668], [1320 + i * 62 + 22, 706], [1292 + i * 62 + 20, 706]);
  seam([80, 680], [160, 672], [310, 690]); loop([185, 705], [320, 705], [320, 760], [185, 760]);
  // Rear belly: red band, bays.
  from = C;
  fill(RED, [74, 953], [190, 953], [203, 967], [203, 1000], [74, 1000]); fill(RED, [200, 977], [330, 977], [330, 1000], [200, 1000]); fill('#b8504c', [990, 978], [1260, 980], [1260, 1000], [990, 1000]); fill(RED, [1255, 980], [1318, 980], [1318, 1000], [1255, 1000]); fill(RED, [775, 977], [800, 977], [800, 1000], [775, 1000]);
  seam([74, 905], [190, 920], [235, 940], [240, 1000]); seam([303, 890], [303, 1000]); mark([318, 960], [318, 915], [345, 903], [345, 900]); mark([232, 810], [232, 866], [180, 868]); seam([1290, 910], [1290, 950], [1320, 960]); seam([1420, 912], [1420, 940]); seam([1550, 915], [1550, 950]);
  fill(DARK2, [410, 675], [1075, 670], [1075, 790], [410, 790]); fill(DARK2, [74, 765], [250, 745], [410, 700], [410, 790], [74, 810]);
  mark([540, 828], [580, 846], [540, 864]); seam([345, 830], [530, 838], [580, 846]);
  // Wing underside.
  fill(DARK2, [900, 380], [1518, 10], [1605, 80], [1505, 125], [1430, 65], [945, 408], [850, 520]); seam([945, 408], [1430, 65], [1505, 125]); mark([975, 382], [1065, 332], [1040, 338], [1068, 343]);
  fill('#46474b', [1090, 500], [1500, 125], [1545, 160], [1200, 400], [1125, 505]); loop([1010, 425], [1050, 385], [1092, 415], [1050, 455]); seam([1280, 225], [1280, 275], [1150, 350], [900, 540]); seam([935, 440], [1230, 235], [1440, 95]);
  fill(RED, [1165, 552], [1130, 552], [1120, 535], [1215, 450], [1605, 98], [1612, 120]);
  for (const [a, b] of [[[1160, 400], [1215, 450]], [[1255, 320], [1310, 362]], [[1360, 232], [1415, 275]], [[1465, 150], [1515, 188]]]) line('#0b0b0c', 0.14, a, b);
  // Lower fin.
  fill(DARK2, [1115, 680], [1120, 645], [1270, 610], [1535, 420], [1590, 415], [1400, 640], [1260, 680]); fill(RED, [1585, 415], [1637, 415], [1662, 600], [1585, 672], [1540, 672], [1610, 590]); loop([1400, 600], [1425, 568], [1452, 585], [1428, 620]); ring([1228, 666], [1238, 666], [1233, 672]); ring([1298, 666], [1308, 666], [1303, 672]);
  // Engines, booms.
  seam([1045, 795], [1045, 895]); seam([850, 800], [850, 895]); seam([1170, 798], [1170, 895]); seam([1500, 700], [1500, 775]); seam([1180, 715], [1235, 715], [1235, 740], [1180, 740]);
  wear(640, 620, 260);

  // From the side.
  at = sidePx; from = S;
  fill(DARK, [30, 372], [620, 368], [1660, 372], [1660, 480], [30, 480]); fill(DARK, [740, 262], [905, 258], [1010, 256], [1325, 288], [1400, 262], [1440, 264], [1330, 306], [1000, 286], [900, 290], [740, 296]);
  
  fill(DARK, [580, 370], [700, 165], [770, 205], [660, 350]); seam([775, 200], [745, 262], [640, 360]); seam([1650, 210], [1650, 372]); seam([1425, 370], [1425, 310], [1485, 285], [1565, 285], [1575, 300], [1575, 420], [1430, 420], [1425, 370]); seam([1760, 240], [1760, 330]);
  ring([365, 338], [470, 308], [550, 330], [553, 345], [505, 364], [378, 364]); mark([640, 356], [900, 350], [1050, 345], [1540, 285]); line('#121315', 0.13, [722, 355], [805, 355]); ring([686, 228], [697, 220], [694, 233]); dash(1580, 345, 10, 0);
  seam([125, 385], [280, 385]); seam([120, 372], [500, 372]); seam([1380, 440], [1660, 432]); seam([905, 450], [1005, 450], [1005, 462], [905, 462], [905, 450]);
  for (const [u, v] of [[757, 467], [785, 467], [1140, 467], [1166, 467]]) dash(u, v, 6, 0, '#d8d6b8', 0.18);
  from = T;
  seam([170, 210], [170, 290]); seam([205, 235], [205, 272], [420, 274], [440, 235]); seam([735, 205], [735, 258]); line('#0c0c0e', 0.12, [1060, 222], [1045, 255]); fill(DARK, [620, 308], [780, 262], [1245, 258], [1250, 285], [700, 310]);
  wear(1280, 380, 160);
  // Plain corner.
  g.fillStyle = GREY; g.fillRect(1700, 0, 348, SHEET);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const GROUND = -5.65;
const TILT_F = [0, 27.3], TILT_B = [-2.2, -3.9]; // pivots of the tilting engines: [y, z]
const PODS = { RF: [5.2, 'F'], LF: [-5.2, 'F'], RB: [7.95, 'B'], LB: [-7.95, 'B'], RO: [10.15, 'O'], LO: [-10.15, 'O'] };
/** Legs: [x, y, z of the hip, slope when down, size]. */
const LEGS = {};
for (const [k, s] of [['R', 1], ['L', -1]]) {
  LEGS[`${k}F`] = [s * 7.1, 0, 17.9, 63, 1.15];
  LEGS[`${k}N`] = [s * 2.35, -0.65, 23.4, 66, 1];
  LEGS[`${k}A`] = [s * 5.8, -1.1, -7.6, 70, 0.9];
  LEGS[`${k}B`] = [s * 5.8, -1.1, -11.2, 70, 0.9];
  LEGS[`${k}C`] = [s * 5.8, -1.1, -14.8, 70, 0.9];
}

export function buildRetaliator(THREE) {
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.35, roughness: 0.5, ...extra });
  const M = {
    hull: mat('Hull', 0xffffff, { map: hullSheet(THREE), metalness: 0.25, roughness: 0.62 }),
    grey: mat('Grey', 0x444547),
    pale: mat('Pale', 0x67696c, { metalness: 0.5, roughness: 0.42 }),
    dark: mat('Dark', 0x292a2d, { roughness: 0.55 }),
    black: mat('Black', 0x0c0d0f, { metalness: 0.1, roughness: 0.8 }),
    steel: mat('Steel', 0x8c8e91, { metalness: 0.7, roughness: 0.34 }),
    red: mat('Red', 0x7a1413, { roughness: 0.5 }),
    inside: mat('Inside', 0x8d8b80, { metalness: 0.1, roughness: 0.7 }),
    seat: mat('Seat', 0x27231e, { metalness: 0.05, roughness: 0.85 }),
    glass: mat('Glass', 0x8a7f45, { metalness: 0.4, roughness: 0.06, transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
    screen: mat('Screen', 0x2c7f98, { emissive: 0x1b88aa, emissiveIntensity: 0.9 }),
    pane: mat('Pane', 0x14303d, { metalness: 0.3, roughness: 0.1, emissive: 0x0b3346, emissiveIntensity: 0.7 }),
    lamp: mat('Lamp', 0xf3ecd0, { emissive: 0xf0e2b0, emissiveIntensity: 1.1 }),
    alert: mat('Alert', 0xb02a1c, { emissive: 0xd0281a, emissiveIntensity: 0.9 }),
    glow: mat('EngineGlow', 0xa8dcff, { emissive: 0x4ab0ff, emissiveIntensity: 1.7 }),
  };
  const root = new THREE.Group();
  root.name = 'Retaliator';
  const kit = detailKit(THREE, root);
  const { soup, shell, loft, slab, prism, lathe, cylinder, group } = kit;
  /** Thin parts keep plain corners: their chamfer would not be seen. */
  const box = (w, h, l, x, y, z, material, o = {}) => {
    if (Math.min(w, h, l) >= 0.2) return kit.box(w, h, l, x, y, z, material, o);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), material);
    m.userData.crease = 20;
    m.position.set(x, y, z);
    if (o.turn) m.rotation.set(...o.turn);
    (o.parent ?? root).add(m);
    return m;
  };
  const bar = (a, b, w, h, material, o = {}) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), z = to.clone().sub(from), l = z.length();
    z.normalize();
    const m = box(w, h, l, 0, 0, 0, material, { bevel: 0.05, ...o });
    m.position.copy(from).add(to).multiplyScalar(0.5);
    const x = new THREE.Vector3().crossVectors(Math.abs(z.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), z).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return m;
  };
  const flip = (p) => p.map(([x, ...r]) => [-x, ...r]);
  /** Symmetric section given by its port half, from the bottom up; points on the axis, where the markings fold. */
  const both = (p) => [[0, p[0][1], 0], ...p, [0, p.at(-1)[1], 0], ...flip([...p].reverse())];
  const rail = (points, w, h, material, o) => {
    for (let i = 0; i + 1 < points.length; i++) { // a little longer at the corners, so the joints are closed
      const a = points[i], b = points[i + 1], l = Math.hypot(...a.map((v, k) => b[k] - v)), e = Math.min(w, h) * 0.3 / l;
      const at = (t) => a.map((v, k) => v + (b[k] - v) * t);
      bar(at(i ? -e : 0), at(i + 2 < points.length ? 1 + e : 1), w, h, material, o);
    }
  };
  /** Thick skin between two lines of points; `inward` is the way to its inner face. */
  const strip = (a, b, d, material, inner, o = {}) => {
    const out = [], inn = [], rim = [];
    const mid = [...a, ...b].reduce((s, p) => s.map((v, k) => v + p[k] / (a.length + b.length)), [0, 0, 0]);
    const into = (p) => { const v = [mid[0] - p[0], mid[1] - 1.2 - p[1], 0], l = Math.hypot(...v); return p.map((x, k) => x + (v[k] / l) * d); };
    const A2 = a.map(into), B2 = b.map(into);
    const quad = (list, p, q, r, s, c, away) => {
      const e = q.map((v, k) => v - p[k]), f = s.map((v, k) => v - p[k]);
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const m = p.map((v, k) => (v + q[k] + r[k] + s[k]) / 4 - c[k]);
      const ok = (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0) === away;
      list.push(...(ok ? [[p, q, r], [p, r, s]] : [[p, r, q], [p, s, r]]));
    };
    const c = [mid[0], mid[1] - 1.2, mid[2]];
    for (let i = 0; i + 1 < a.length; i++) {
      quad(out, a[i], a[i + 1], b[i + 1], b[i], c, true);
      quad(inn, A2[i], A2[i + 1], B2[i + 1], B2[i], c, false);
      quad(rim, a[i], a[i + 1], A2[i + 1], A2[i], [c[0], c[1], c[2] - 60], true);
    }
    soup(out, material, '', o.parent, 20); soup(inn, inner, '', o.parent, 20); soup(rim, o.rim ?? material, '', o.parent, 20);
  };

  // MARK: Forward hull: flat body with a sharp chine
  const edge = (x, z) => chineX(z) - Math.abs(x);
  const keel = curve([[35.4, 0.45], [33.5, -0.1], [31, -0.62], [28, -0.95], [26, -1.02], [2, -1.05], [-1, -1.05]]);
  const bellyY = (x, z) => { const k = keel(z), rim = Math.min(0.3, 0.75 - (35.4 - z) * 0.05); return Math.max(k, Math.max(rim, -0.05) + (k - 0.0) * clamp((edge(x, z) - 0.05) / 1.9)); };
  const deckY = (x, z) => Math.min(1, 0.68 + (35.4 - z) * 0.13);
  const cut = (z1, z0, x0 = 0) => { // part of the plan between two z, outside x0
    const zs = [z1, ...CHINE.map((p) => p[1]).filter((z) => z < z1 - 0.05 && z > z0 + 0.05), z0];
    const outer = zs.map((z) => [chineX(z), z]);
    return x0 ? [...outer, [x0, z0], [x0, z1]] : [...outer, ...flip([...outer].reverse())];
  };
  const hullPart = (z1, z0, x0) => { for (const s of x0 ? [1, -1] : [1]) shell(s > 0 ? cut(z1, z0, x0) : flip(cut(z1, z0, x0)), deckY, bellyY, M.hull, { cell: 1.1, round: 0.04, crease: 30 }); };
  const BAY = [22, 12.4, 2.05], DOOR = [4.2, 1.25, 0.95], AFT_ROOM = 5.6;
  hullPart(35.35, BAY[0]); hullPart(BAY[0], BAY[1], BAY[2]); hullPart(BAY[1], AFT_ROOM); hullPart(AFT_ROOM, DOOR[1], DOOR[2]); hullPart(DOOR[1], -1.2);
  // Blade along the chine, gill slots of the nose.
  for (const s of [1, -1]) {
    for (const [a, b] of [[7, 8], [8, 9], [9, 10]]) { const p = CHINE[a], q = CHINE[b]; bar([s * (p[0] - 0.12), 0.55, p[1]], [s * (q[0] - 0.12), 0.55, q[1]], 0.34, 0.22, M.dark); }
    rail([21, 17.4, 14].map((z) => [s * (chineX(z) + 0.02), 0.5, z]), 0.1, 0.13, M.steel);
    for (const y of [-0.02, -0.26]) bar([s * (chineX(32) - 0.62), y, 32], [s * (chineX(29) - 0.95), y - 0.28, 29], 0.1, 0.1, M.steel);
    bar([s * (chineX(31.8) + 0.01), 0.72, 31.8], [s * (chineX(28.4) + 0.01), 0.72, 28.4], 0.08, 0.1, M.black);
  }

  // MARK: Nose and cockpit
  loft([[34.9, 0.12, 0.7, 0.06, 0.78], [33.9, 0.9, 0.85, 0.42, 1.18], [33.1, 1.5, 0.95, 0.62, 1.4]].map(([z, w, y, w2, y2]) => ({ z, p: both([[w * 0.8, y - 0.3], [w, y], [w2, y2]]) })), M.hull, { radius: 0.05, steps: 1 });
  const CAN = [[33.1, 0.6, 1.38, 0.42, 1.44], [32.2, 0.88, 1.42, 0.55, 2.02], [31, 1.12, 1.5, 0.68, 2.6], [29.8, 1.3, 1.62, 0.78, 3.08], [28.9, 1.38, 1.75, 0.85, 3.36]];
  soup(CAN.slice(1).flatMap((b, i) => {
    const a = CAN[i], line = (r) => [[-r[1], r[2], r[0]], [-(r[1] * 0.94), (r[2] + r[4]) / 2 + 0.12, r[0]], [-r[3], r[4], r[0]], [r[3], r[4], r[0]], [r[1] * 0.94, (r[2] + r[4]) / 2 + 0.12, r[0]], [r[1], r[2], r[0]]], p = line(a), q = line(b);
    return p.slice(1).flatMap((_, k) => [[p[k], q[k], q[k + 1]], [p[k], q[k + 1], p[k + 1]]]);
  }), M.glass, 'Canopy', root, 20);
  for (const s of [1, -1]) {
    rail(CAN.map((r) => [s * r[1], r[2], r[0]]), 0.12, 0.12, M.dark); rail(CAN.map((r) => [s * r[3], r[4], r[0]]), 0.09, 0.09, M.grey);
    // Sill, slope from the canopy to the deck.
    loft(CAN.map((r) => ({ z: r[0], p: [[s * (r[1] - 0.05), 0.9], [s * (r[1] - 0.02), r[2] - 0.02], [s * (r[1] + 0.12), r[2] - 0.04], [s * (r[1] + 0.75), 1.0 + (33.1 - r[0]) * 0.06]] })), M.hull, { radius: 0 });
    // Sensor probes on the cheeks.
    cylinder(0.05, 2.4, s * 1.55, 2.35, 28.6, M.steel, 'z', { segments: 8 }); bar([s * 1.5, 2.3, 27.9], [s * 1.6, 1.9, 27.2], 0.2, 0.2, M.dark);
    box(0.18, 0.3, 0.6, s * 1.62, 1.75, 30.1, M.dark); box(0.05, 0.08, 0.3, s * 1.73, 1.85, 30.1, M.lamp);
  }
  rail([[-1.12, 1.5, 31], [-0.68, 2.6, 31], [0.68, 2.6, 31], [1.12, 1.5, 31]], 0.08, 0.1, M.grey);
  rail([[-1.36, 1.9, 28.95], [-0.86, 3.36, 28.95], [0.86, 3.36, 28.95], [1.36, 1.9, 28.95]], 0.14, 0.14, M.dark);
  // Inside: pilot seat, desk, screens, rear bulkhead.
  box(2.2, 0.1, 4.0, 0, 1.12, 31, M.inside); prism([[-1.3, 1.1], [1.3, 1.1], [1.3, 1.8], [0.78, 3.28], [-0.78, 3.28], [-1.3, 1.8]], 28.85, 28.95, M.inside); box(0.9, 1.5, 0.06, 0, 1.95, 28.98, M.dark); box(1.1, 0.1, 0.06, 0, 2.95, 28.98, M.lamp);
  const seat = (x, y, z, s = 1, parent = root, back = 1) => {
    const o = { parent };
    box(0.56 * s, 0.16 * s, 0.6 * s, x, y, z, M.seat, o); box(0.56 * s, 0.85 * s, 0.16 * s, x, y + 0.42 * s, z - 0.33 * s * back, M.seat, { ...o, turn: [-0.16 * back, 0, 0] });
    box(0.34 * s, 0.26 * s, 0.14 * s, x, y + 0.94 * s, z - 0.42 * s * back, M.red, o); box(0.1 * s, 0.7 * s, 0.05 * s, x, y + 0.45 * s, z - 0.22 * s * back, M.red, o);
    for (const k of [1, -1]) box(0.1 * s, 0.1 * s, 0.5 * s, x + k * 0.36 * s, y + 0.25 * s, z + 0.05 * s * back, M.dark, o);
  };
  seat(0, 1.5, 30.4); box(1.7, 0.35, 0.5, 0, 1.4, 32, M.dark); box(0.5, 0.3, 0.04, 0, 1.68, 31.75, M.screen, { turn: [-0.4, 0, 0] });
  for (const s of [1, -1]) { box(0.4, 0.28, 0.04, s * 0.5, 1.62, 31.7, M.screen, { turn: [-0.4, -s * 0.4, 0] }); box(0.3, 0.45, 1.6, s * 0.92, 1.35, 30.3, M.dark); box(0.05, 0.05, 0.9, s * 0.78, 1.6, 30.4, M.alert); bar([s * 0.5, 2.9, 30.3], [s * 0.4, 2.2, 30.9], 0.06, 0.06, M.red); }

  // MARK: Upper deck
  const deck = [[28.9, 1.5, 1.45, 2.5, 0.88, 3.38], [28, 1.7, 1.62, 2.7, 0.92, 3.6], [26.4, 1.95, 1.85, 3.0, 0.98, 4.25]];
  const half = ([z, w, wm, ym, wt, yt]) => ({ z, p: both([[w, 0.9], [wm, ym], [wt, yt]]) });
  loft(deck.map(half), M.hull, { radius: 0.14, steps: 2 });
  loft([[26.4, 1.98, 1.9, 3.0, 1.0, 4.35], [23.2, 2.1, 2.05, 3.4, 1.15, 5.42], [21.5, 2.15, 2.1, 3.5, 1.2, 5.6], [18, 2.15, 2.1, 3.5, 1.2, 5.52], [14.5, 2.15, 2.1, 3.4, 1.2, 5.25], [11.5, 2.15, 2.1, 3.2, 1.2, 4.72], [9.3, 2.15, 2.1, 2.9, 1.25, 4.1], [8, 2.15, 2.1, 2.7, 1.5, 3.3]].map(half), M.hull, { radius: 0.22, steps: 2 });
  loft([[8.2, 2.3, 2.25, 2.6, 1.9, 3.1], [1.5, 2.3, 2.2, 2.5, 1.9, 2.85], [0.6, 2.3, 2.2, 2.5, 1.9, 2.8]].map(half), M.dark, { radius: 0.05, steps: 1 });
  // Vent ahead of the upper cabin, upper cabin window.
  box(0.36, 0.1, 0.9, 0, 4.02, 27.1, M.dark, { turn: [0.32, 0, 0] }); for (let i = 0; i < 6; i++) box(0.26, 0.05, 0.06, 0, 3.87 + i * 0.046, 27.45 - i * 0.14, M.steel);
  slab([[27.3, 3.8], [25.9, 4.55], [25.9, 4.2], [27.3, 3.5]], -0.75, 0.75, M.grey);
  const pane = (a, b, c, d, n = 0.04) => { for (const s of [1, -1]) { const p = [a, b, c, d].map(([x, y, z]) => [s * x, y + n, z]); soup(s > 0 ? [[p[0], p[1], p[2]], [p[0], p[2], p[3]]] : [[p[0], p[2], p[1]], [p[0], p[3], p[2]]], M.glass); } };
  const roof = (z) => curve([[26.4, 4.35], [23.2, 5.42], [21.5, 5.6]])(z);
  for (const s of [1, -1]) {
    // The window: warm cabin light behind panes, held by frames.
    soup([[[s * 0.12, roof(25.6) + 0.02, 25.6], [s * 0.88, roof(25.6) + 0.02, 25.6], [s * 1.0, roof(23.5) + 0.02, 23.5]], [[s * 0.12, roof(25.6) + 0.02, 25.6], [s * 1.0, roof(23.5) + 0.02, 23.5], [s * 0.12, roof(23.5) + 0.02, 23.5]]].map((t) => (s > 0 ? [t[0], t[1], t[2]] : [t[0], t[2], t[1]])), M.seat);
    soup([[[s * 1.03, roof(25.5) - 0.05, 25.5], [s * 1.45, 3.95, 24.9], [s * 1.18, roof(23.5) - 0.06, 23.5]]].map((t) => (s > 0 ? t : [t[0], t[2], t[1]])), M.seat);
    rail([[s * 0.95, roof(25.7) + 0.03, 25.7], [s * 1.12, roof(23.4) + 0.02, 23.4]], 0.12, 0.1, M.pale); rail([[s * 0.06, roof(25.7) + 0.03, 25.7], [s * 0.06, roof(23.4) + 0.03, 23.4]], 0.08, 0.08, M.grey);
    box(0.5, 0.05, 0.3, s * 0.5, roof(25.2) + 0.03, 25.2, M.screen, { turn: [0.32, 0, 0] }); box(0.12, 0.05, 1.2, s * 0.5, roof(24.2) + 0.03, 24.2, M.lamp, { turn: [0.32, 0, 0] });
  }
  pane([0.1, roof(25.7), 25.7], [0.95, roof(25.7), 25.7], [1.1, roof(23.4), 23.4], [0.1, roof(23.4), 23.4], 0.08);
  rail([[-0.95, roof(25.72) + 0.03, 25.72], [0.95, roof(25.72) + 0.03, 25.72]], 0.1, 0.1, M.pale); rail([[-1.1, roof(23.4) + 0.03, 23.4], [1.1, roof(23.4) + 0.03, 23.4]], 0.12, 0.12, M.dark);

  // MARK: Spine: skylight, radiators, docking hatch, pipes
  box(1.5, 0.08, 2.9, 0, 5.36, 14.6, M.black, { turn: [-0.09, 0, 0] }); for (const x of [-0.35, 0, 0.35]) box(0.05, 0.06, 2.7, x, 5.42, 14.6, M.inside, { turn: [-0.09, 0, 0] });
  slab([[18.9, 5.5], [18.6, 5.78], [15, 5.62], [8.8, 4.35], [8.8, 4.2], [15, 5.35]], -0.09, 0.09, M.steel); box(0.6, 0.14, 1.6, 0, 5.62, 18.3, M.grey);
  for (const s of [1, -1]) {
    const o = { bevel: 0.1 };
    slab([[17.2, 3.2], [17.2, 4.8], [16.7, 5.35], [15.5, 5.42], [11, 4.95], [10.5, 4.7], [10.3, 3.2]], s * 1.72, s * 2.72, M.pale, o);
    for (let i = 0; i < 9; i++) box(0.5, 0.09, 0.06, s * 2.22, 3.55 + i * 0.14, 17.22, M.dark);
    for (const [z, y] of [[15.4, 5.42], [12.4, 5.11]]) { box(0.66, 0.06, 2.5, s * 2.22, y, z, M.black, { turn: [-0.104, 0, 0] }); box(0.5, 0.05, 0.36, s * 2.22, y + 0.12, z + 0.9, M.steel, { turn: [-0.104, 0, 0] }); box(0.4, 0.05, 0.7, s * 2.22, y + 0.02, z - 0.3, M.grey, { turn: [-0.104, 0, 0] }); box(0.05, 0.05, 1.5, s * 1.96, y + 0.04, z, M.steel, { turn: [-0.104, 0, 0] }); }
    box(0.1, 0.06, 0.8, s * 1.8, 5.02, 11.4, M.alert, { turn: [-0.104, 0, 0] });
    // Valley between the deck and the shoulders.
    box(0.7, 1.3, 26, s * 2.35, 1.6, 14.5, M.dark);
    slab([[10.4, 3.0], [10.2, 3.7], [8.6, 3.45], [2.4, 3.2], [1.2, 3.0], [1.2, 2.7]], s * 1.95, s * 2.4, M.grey);
    for (let i = 0; i < 10; i++) box(0.75, 0.08, 0.1, s * 1.35, 3.2 - i * 0.008, 9.6 - i * 0.21, i % 3 ? M.steel : M.dark, { turn: [0.5, 0, 0] });
    rail([[s * 0.5, 3.25, 4.6], [s * 0.95, 3.2, 3.9], [s * 0.95, 3.15, 2.4], [s * 0.35, 3.12, 1.6], [s * 0.18, 3.1, -1]], 0.1, 0.1, M.steel); rail([[s * 1.4, 3.15, 6.6], [s * 1.4, 3.1, 2.6], [s * 1.15, 3.05, 1.7]], 0.08, 0.08, M.pale);
    bar([s * 0.5, 3.0, 1.8], [s * 0.9, 3.0, 0.6], 0.12, 0.08, M.red);
  }
  lathe([[0, 3.0], [1.28, 3.0], [1.28, 3.5], [1.2, 3.62], [0.95, 3.62], [0.9, 3.52], [0.78, 3.52], [0.74, 3.66], [0, 3.7]], 0, 0, 6.3, M.grey, 'y', { segments: 36, crease: 25 });
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; box(0.1, 0.12, 0.08, Math.sin(a) * 1.29, 3.4, 6.3 + Math.cos(a) * 1.29, M.dark, { turn: [0, a, 0] }); }
  for (const x of [-0.3, 0, 0.3]) box(0.1, 0.06, 1.1, x, 3.7, 6.3, M.dark); box(0.8, 0.2, 1.4, 0, 3.15, 4.1, M.dark); box(0.4, 0.12, 0.8, 0, 3.28, 3.6, M.red);

  // MARK: Rear fuselage
  const body = [[0.9, 2.2, 1.5, 2.95, -1.05], [-1.5, 2.25, 1.6, 2.9, -1.15], [-12, 2.25, 1.6, 2.65, -1.45], [-20, 2.1, 1.5, 2.45, -1.5], [-25.4, 1.88, 1.3, 2.3, -1.35], [-30, 1.5, 1.05, 2.0, -0.95], [-33.6, 1.08, 0.8, 1.7, -0.4], [-34, 1.0, 0.72, 1.62, -0.32]];
  loft(body.map(([z, w, wt, yt, yb]) => ({ z, p: both([[w * 0.62, yb], [w * 0.98, yb + 0.7], [w, (yt + yb) / 2 + 0.4], [wt, yt]]) })), M.hull, { radius: 0.2, steps: 2 });
  // Lower turret cradle: half barrel under the belly, with its red band.
  loft([[-11.3, 1.5, -1.9], [-15.2, 1.75, -2.45], [-19.5, 1.75, -2.35], [-22.3, 1.3, -1.7]].map(([z, w, y]) => ({ z, p: both([[w * 0.45, y], [w * 0.88, y * 0.72 - 0.2], [w, -1.1], [w * 0.8, -0.6]]) })), M.grey, { radius: 0.3, steps: 2 });
  slab([[-15.5, -2.4], [-19.5, -2.32], [-22.4, -1.7], [-22.4, -1.75], [-19.5, -2.42], [-15.5, -2.52]], -0.42, 0.42, M.red, { bevel: 0.01 });
  const topY = curve(body.map((b) => [b[0], b[3]]));
  for (const s of [1, -1]) {
    // Ribbed heat sinks.
    slab([[-1.4, 2.95], [-2.2, 3.12], [-8.6, 3.05], [-9.6, 2.8]], s * 0.2, s * 1.3, M.dark); for (let i = 0; i < 17; i++) { const z = -2.1 - i * 0.42; box(0.92 - Math.abs(i - 9) * 0.02 - (i < 4 ? (4 - i) * 0.12 : 0), 0.1, 0.24, s * (0.72 - (i < 4 ? (4 - i) * 0.05 : 0)), 3.14 - i * 0.004, z, i % 5 === 2 ? M.steel : M.pale, { turn: [0.35, 0, 0] }); }
    // Machine well: two rails round a dark floor.
    slab([[-9.8, 2.6], [-10.1, 3.05], [-20.4, 2.8], [-21.4, 2.45]], s * 1.45, s * 1.72, M.grey); box(0.08, 0.06, 6.2, s * 1.58, 2.96, -15.8, M.steel, { turn: [-0.025, 0, 0] }); box(0.12, 0.07, 0.6, s * 1.58, 3.02, -11.9, M.red);
    rail([[s * 0.3, 3.05, -9.9], [s * 0.45, 3.0, -10.8], [s * 0.28, 3.0, -12.6]], 0.1, 0.1, M.steel);
    // Pipes with lamps at the front.
    rail([[s * 1.75, 3.02, 0.2], [s * 1.75, 2.98, -5.4], [s * 1.5, 2.95, -5.8]], 0.12, 0.12, M.grey); for (const z of [-0.6, -3.4]) { box(0.16, 0.16, 0.8, s * 1.98, 3.0, z, M.dark); box(0.05, 0.08, 0.5, s * 1.9, 3.06, z, M.lamp); }
    box(0.06, 0.1, 0.5, s * 0.55, 1.25, -34.02, M.dark);
    slab([[-25, 2.3], [-27.2, 2.36], [-27.2, 2.1], [-25, 2.1]], s * 0.9, s * 1.05, M.dark);
  }
  box(2.9, 0.1, 10.4, 0, 2.64, -15.2, M.black, { turn: [-0.024, 0, 0] });
  slab([[-13.2, 2.6], [-13.4, 3.15], [-14.2, 3.2], [-14.4, 2.6]], -0.8, 0.8, M.pale); cylinder(0.42, 3.4, 0, 2.85, -15.9, M.steel, 'z', { segments: 20 }); for (let i = 0; i < 5; i++) cylinder(0.5, 0.16, 0, 2.85, -14.8 - i * 0.55, M.dark, 'z', { segments: 20 });
  slab([[-17.5, 2.6], [-17.6, 3.15], [-18.6, 3.1], [-18.9, 2.6]], -1.0, 1.0, M.steel); box(0.5, 0.3, 1.0, 0, 2.75, -19.8, M.dark); box(1.4, 0.14, 1.6, 0, 2.72, -11.6, M.grey); for (const x of [-0.16, 0, 0.16]) box(0.05, 0.08, 2.2, x, 2.9, -11.7, M.steel);
  // Tail: light bar, grille, underside ribs.
  box(1.3, 0.34, 0.08, 0, 1.32, -34.0, M.dark); for (const s of [1, -1]) box(0.52, 0.16, 0.06, s * 0.3, 1.32, -34.05, M.lamp);
  box(1.6, 0.85, 0.06, 0, 0.55, -34.0, M.black); for (let i = 0; i < 8; i++) box(0.07, 0.8, 0.14, -0.7 + i * 0.2, 0.55, -34.02, M.grey);
  const tailY = curve(body.map((b) => [b[0], b[4]]));
  slab([[-23.2, -1.25], [-23.4, -1.62], [-31.6, -0.98], [-32.2, -0.5]], -0.95, 0.95, M.dark); for (let i = 0; i < 7; i++) { const x = -0.72 + i * 0.24; bar([x, tailY(-25.5) - 0.24, -25.5], [x, tailY(-30.6) - 0.24, -30.6], 0.07, 0.12, i % 2 ? M.steel : M.grey); }

  // MARK: Forward torpedo bay
  {
    const [z1, z0, w] = BAY, l = z1 - z0, zc = (z1 + z0) / 2;
    box(2 * w, 0.06, l, 0, 0.93, zc, M.inside); for (const s of [1, -1]) box(0.08, 2, l, s * (w - 0.04), 0, zc, M.inside); for (const z of [z1 - 0.04, z0 + 0.04]) box(2 * w, 2, 0.08, 0, 0, z, M.inside);
    for (const s of [1, -1]) {
      const x = s * 0.98;
      box(0.34, 0.2, 8.6, x, 0.78, zc, M.pale); for (const z of [zc + 4.2, zc - 4.2]) box(0.7, 1.3, 0.4, x, 0.2, z, M.pale);
      cylinder(0.06, 9.2, s * 1.85, 0.6, zc, M.red, 'z', { segments: 8 }); cylinder(0.05, 9.2, s * 1.85, 0.35, zc, M.dark, 'z', { segments: 8 }); box(0.05, 0.08, 5, s * 1.95, -0.5, zc, M.lamp);
      lathe([[0, -3.6], [0.3, -3.6], [0.36, -3.2], [0.42, -2.9], [0.42, 2.7], [0.36, 3.3], [0.2, 3.62], [0, 3.68]], x, -0.18, zc, M.dark, 'z', { segments: 22 });
      for (const z of [-2.6, -1.1, 1.3, 2.5]) cylinder(0.44, 0.12, x, -0.18, zc + z, z === 1.3 ? M.red : M.steel, 'z', { segments: 22 });
      for (const z of [0.9, -0.9]) { bar([x - 0.3, 0.7, zc + z], [x - 0.42, 0.0, zc + z * 1.6], 0.1, 0.14, M.pale); bar([x + 0.3, 0.7, zc + z], [x + 0.42, 0.0, zc + z * 1.6], 0.1, 0.14, M.pale); }
      const door = group(s > 0 ? 'BayDoor_R' : 'BayDoor_L', s * w, -1.02, zc), o = { parent: door };
      box(w - 0.02, 0.1, l - 0.1, -s * w / 2, -0.05, 0, M.dark, o); box(w - 0.3, 0.05, l - 1.6, -s * (w / 2 + 0.1), -0.13, 0, M.grey, { ...o, bevel: 0.02 }); box(0.5, 0.05, l - 3, -s * (w - 0.35), -0.17, 0, M.dark, { ...o, bevel: 0.02 });
      box(w - 0.4, 0.06, l - 0.8, -s * w / 2, 0.03, 0, M.inside, o); for (let i = 0; i < 5; i++) box(w - 0.5, 0.1, 0.12, -s * w / 2, 0.09, -3.6 + i * 1.8, M.pale, o);
      for (const z of [-3.9, 0, 3.9]) box(0.34, 0.14, 0.5, -s * 0.12, -0.13, z, M.pale, o);
    }
    // Frame and outboard flaps.
    for (const s of [1, -1]) {
      box(2.4, 0.1, 7.9, s * 3.4, -1.09, 17.2, M.grey); for (const z of [20.8, 13.6]) { box(2.42, 0.06, 0.55, s * 3.4, -1.16, z, M.dark); for (const k of [-0.15, 0.15]) box(0.24, 0.03, 0.08, s * 4.4, -1.2, z + k, M.lamp); }
      for (const z of [20.8, 17.2, 13.6]) { box(0.7, 0.14, 0.36, s * 2.45, -1.19, z, M.black); box(0.3, 0.06, 0.4, s * 2.95, -1.2, z, M.pale); }
      box(0.09, 0.08, 9.7, s * 2.1, -1.1, 17.2, M.pale);
      // Sunken bay lids ahead of the engines.
      box(1.5, 0.05, 2.7, s * 3.55, -1.08, 6.6, M.grey);
    }
  }

  // MARK: Way in: folding stair and lock behind the collar
  {
    const [z1, z0, w] = DOOR, l = z1 - z0, zc = (AFT_ROOM + z0) / 2, L = AFT_ROOM - z0;
    box(2 * w, 0.06, L, 0, 0.93, zc, M.inside); for (const s of [1, -1]) { box(0.06, 2, L, s * (w - 0.03), 0, zc, M.inside); box(0.04, 0.08, L - 0.6, s * (w - 0.08), 0.75, zc, M.lamp); box(0.05, 1.2, 0.7, s * (w - 0.07), 0, zc + 0.3, M.dark); box(0.05, 0.12, 0.3, s * (w - 0.09), 0.25, zc - 0.7, M.alert); cylinder(0.03, 1.9, s * (w - 0.14), -0.1, 2.4, M.steel, 'z', { segments: 6 }); }
    for (const z of [AFT_ROOM - 0.03, z0 + 0.03]) box(2 * w, 2, 0.06, 0, 0, z, M.inside); box(1.1, 1.7, 0.05, 0, 0.0, AFT_ROOM - 0.08, M.dark); lathe([[0.42, 0], [0.5, 0], [0.5, 0.06], [0.42, 0.06]], 0, 0.1, AFT_ROOM - 0.16, M.red, 'z', { segments: 24 });
    box(2 * w, 0.16, AFT_ROOM - z1, 0, -0.96, (AFT_ROOM + z1) / 2, M.grey);
    const ramp = group('Ramp', 0, -1.0, z1), o = { parent: ramp }, W = 2 * w - 0.04;
    box(W, 0.09, l - 0.03, 0, -0.045, -l / 2, M.red, o); for (const z of [0.7, 2.1]) for (const s of [1, -1]) box(0.12, 0.03, 0.18, s * 0.6, -0.1, -z, M.dark, o);
    for (let i = 0; i < 9; i++) box(W - 0.3, 0.05, 0.1, 0, 0.02, -0.25 - i * 0.31, i % 2 ? M.steel : M.dark, o); for (const s of [1, -1]) box(0.07, 0.1, l - 0.1, s * (w - 0.07), 0.04, -l / 2, M.pale, o);
    const ext = group('RampExt', 0, 0, -l + 0.02, ramp), e = { parent: ext };
    box(W - 0.24, 0.08, l - 0.1, 0, 0.05, l / 2 - 0.03, M.dark, e); for (let i = 0; i < 9; i++) box(W - 0.4, 0.05, 0.1, 0, -0.01, 0.2 + i * 0.31, i % 2 ? M.steel : M.pale, e); box(W - 0.3, 0.1, 0.16, 0, 0.05, l - 0.12, M.lamp, e);
  }
  // Docking collar under the belly.
  lathe([[0, -1.62], [0.72, -1.62], [0.76, -1.55], [0.95, -1.55], [1.0, -1.66], [1.2, -1.6], [1.28, -1.4], [1.28, -0.95], [0, -0.95]], 0, 0, 7.05, M.grey, 'y', { segments: 36, crease: 25 });
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; box(0.08, 0.2, 0.06, Math.sin(a) * 1.28, -1.35, 7.05 + Math.cos(a) * 1.28, M.dark, { turn: [0, a, 0] }); }
  for (const x of [-0.3, 0, 0.3]) box(0.1, 0.05, 1.1, x, -1.63, 7.05, M.dark); for (const s of [1, -1]) { box(0.3, 0.3, 1.1, s * 1.42, -1.2, 7.05, M.dark); box(0.05, 0.04, 0.8, s * 1.45, -1.36, 7.05, M.lamp); }

  // MARK: Rear bay lid
  slab([[-1.5, -1.0], [-1.7, -1.45], [-11, -1.72], [-11.25, -1.2]], -2.05, 2.05, M.dark, { bevel: 0.25 });
  for (const s of [1, -1]) { slab([[-2.3, -1.4], [-2.6, -1.66], [-10.2, -1.85], [-10.5, -1.5]], s * 0.06, s * 0.68, M.grey); for (const z of [-2.6, -10.2]) box(0.5, 0.12, 0.5, s * 1.35, -1.5 - (-1.5 - z) * 0.026, z, M.pale, { turn: [0, s * 0.7, 0] }); for (const z of [-4, -6.4, -8.8]) box(0.3, 0.08, 0.14, s * 1.6, -1.55 - (-1.5 - z) * 0.026, z, M.pale); }

  // MARK: Everything that comes in pairs
  /** Turret: glazed ball with its gunner, two guns; `up` = 1 on the back, −1 under the belly. */
  const turret = (x, y, z, up, parent = root) => {
    const g = group('', x, y, z, parent), o = { parent: g };
    g.rotation.z = up > 0 ? 0 : Math.PI;
    lathe([[0, 0], [1.05, 0], [1.05, 0.12], [0.92, 0.2], [0.92, 0.3], [0, 0.3]], 0, 0, 0, M.grey, 'y', { ...o, segments: 28, crease: 25 });
    // Two cheeks and the back; the front is glass on hoops.
    const cheek = [[1.05, 0.55], [0.75, 0.35], [-0.75, 0.35], [-1.1, 0.7], [-1.1, 1.35], [-0.7, 1.75], [0.35, 1.75], [0.75, 1.5], [0.25, 1.1], [0.3, 0.8]];
    for (const s of [1, -1]) {
      slab(cheek, s * 0.58, s * 0.88, M.grey, { ...o, bevel: 0.2 }); lathe([[0, 0], [0.42, 0], [0.42, 0.1], [0.34, 0.16], [0, 0.16]], s * 0.86, 1.02, -0.15, M.pale, 'x', { ...o, segments: 14 }).scale.y = s;
      rail([[s * 0.42, 0.42, 0.98], [s * 0.46, 0.9, 1.22], [s * 0.42, 1.42, 1.02], [s * 0.4, 1.74, 0.45]], 0.07, 0.08, M.dark, o); rail([[s * 0.78, 0.6, 0.98], [s * 0.76, 1.0, 1.04], [s * 0.74, 1.46, 0.8]], 0.07, 0.07, M.dark, o);
      // Gun.
      const gx = s * 1.42;
      box(0.4, 0.14, 0.3, s * 1.12, 1.0, -0.05, M.dark, o); box(0.24, 0.3, 1.15, gx, 1.0, -0.1, M.dark, o); box(0.16, 0.14, 0.7, gx, 1.2, 0, M.grey, o); cylinder(0.055, 1.5, gx - 0.05, 1.04, 1.15, M.steel, 'z', { ...o, segments: 8 }); cylinder(0.045, 1.3, gx + 0.07, 0.95, 1.05, M.dark, 'z', { ...o, segments: 8 }); cylinder(0.08, 0.26, gx - 0.05, 1.04, 1.8, M.dark, 'z', { ...o, segments: 8 }); box(0.1, 0.1, 0.5, gx, 0.82, 0.1, M.pale, o);
    }
    prism([[-0.6, 0.36], [0.6, 0.36], [0.62, 1.4], [0.42, 1.74], [-0.42, 1.74], [-0.62, 1.4]], -1.12, -0.55, M.grey, { ...o, bevel: 0.14 }); box(0.22, 0.9, 0.08, 0, 1.05, -1.14, M.steel, o); box(1.1, 0.08, 1.4, 0, 1.72, -0.25, M.grey, o); box(1.1, 0.06, 1.5, 0, 0.36, 0.1, M.inside, o);
    const hoop = [[0.38, 1.0], [0.62, 1.16], [0.92, 1.22], [1.22, 1.16], [1.5, 0.92], [1.74, 0.42]];
    soup(hoop.slice(1).flatMap(([y1, z1], i) => { const [y0, z0] = hoop[i], b = 0.76; return [[[-b, y0, z0], [b, y0, z0], [b, y1, z1]], [[-b, y0, z0], [b, y1, z1], [-b, y1, z1]]]; }), M.glass, '', g, 20);
    seat(0, 0.72, 0.05, 0.85, g); box(0.5, 0.2, 0.05, 0, 0.95, 0.72, M.screen, o);
    return g;
  };
  turret(0, 5.58, 21.1, 1); turret(0, -1.55, 27.9, -1); turret(0, -2.5, -14, -1);
  lathe([[0, 5.3], [1.35, 5.3], [1.2, 5.62], [0, 5.62]], 0, 0, 21.1, M.grey, 'y', { segments: 28 }); lathe([[0, -1.6], [1.2, -1.6], [1.3, -0.8], [0, -0.8]], 0, 0, 27.9, M.grey, 'y', { segments: 28 }); lathe([[0, -2.55], [1.15, -2.55], [1.35, -1.6], [0, -1.6]], 0, 0, -14, M.dark, 'y', { segments: 28 });

  for (const side of [1, -1]) {
    const g = group('', 0, 0, 0);
    g.scale.x = side;
    const o = { parent: g };

    // MARK: Shoulders
    const ring = ([z, xi, it, ot, om, xo]) => ({ z, p: [[xi, 0.9], [...it, 0.3], [...ot, 0.35], [...om, 0.6], [xo, 0.9]] });
    loft(SHOULDER.map(ring), M.hull, { ...o, radius: 0.05, steps: 3, crease: 32 });
    // Rising floor in front of the intakes.
    loft([[32, 1.15, 1.15, 1.7, 1.12, 2.2, 1.0], [29.5, 1.5, 1.6, 2.5, 1.5, chineX(29.5) - 0.5, 1.02], [27, 1.75, 2.1, 3.4, 1.95, chineX(27) - 0.6, 1.05], [24.4, 2.0, 2.45, 4.4, 2.35, 7.5, 1.2], [21.8, 2.2, 2.8, 4.7, 2.75, 7.4, 1.6], [19.9, 2.2, 2.95, 4.8, 2.95, 7.3, 1.9]].map(([z, a, ya, b, yb, c, yc]) => ({ z, p: [[a, 0.85], [a, ya], [b, yb], [c, yc], [c + 0.1, 0.85]] })), M.hull, { ...o, radius: 0.25, steps: 2 });
    // Hood: from the slanted frame back to the shoulder.
    const F = [[1.75, 1.5, 30.6], [3.55, 4.7, 22.7], [3.95, 4.82, 22.3], [6.35, 4.02, 21.6], [6.75, 3.7, 21.7], [7.75, 1.25, 23.9]], G = [[2.5, 1.0, 20.1], [3.2, 4.45, 20.1], [3.6, 4.74, 20.1], [6.4, 3.95, 20.1], [6.8, 3.65, 20.1], [7.7, 1.0, 20.1]];
    strip(F, G, 0.3, M.hull, M.dark, { ...o, rim: M.grey });
    rail([[1.3, 1.2, 32.6], F[0]], 0.16, 0.3, M.grey, o); rail(F.slice(0, 2), 0.42, 0.42, M.grey, o); rail(F.slice(1).map(([x, y, z]) => [x - 0.08, y - 0.13, z]), 0.5, 0.36, M.grey, o);
    // Intake: dark window with red marks, louvres beside.
    prism([[3.35, 3.0], [5.35, 2.95], [5.65, 3.45], [3.95, 4.15], [3.65, 4.1]], 19.9, 20.35, M.pale, { ...o, bevel: 0.08 }); prism([[3.55, 3.12], [5.25, 3.07], [5.45, 3.42], [4.0, 3.98], [3.78, 3.95]], 20.2, 20.4, M.black, { ...o, bevel: 0.03 }); prism([[3.95, 3.28], [5.0, 3.25], [5.1, 3.36], [4.15, 3.74]], 20.3, 20.46, M.pane, { ...o, bevel: 0.02 });
    for (const x of [3.9, 4.45, 5.0]) for (const k of [0, 0.12]) { box(0.05, 0.1, 0.05, x + k, 3.17, 20.42, M.alert, o); box(0.05, 0.1, 0.05, x + k + 0.05, 3.88 - (x - 3.9) * 0.36, 20.42, M.alert, o); }
    prism([[5.75, 3.2], [6.6, 3.0], [7.15, 1.8], [6.9, 1.8], [5.7, 2.9]], 19.9, 20.4, M.black, { ...o, bevel: 0.05 }); for (let i = 0; i < 9; i++) { const y = 3.05 - i * 0.14; box(0.72 - i * 0.035, 0.05, 0.12, 6.2 + i * 0.075, y, 20.42, M.steel, { ...o, turn: [0.5, 0, 0] }); }
    for (let i = 0; i < 9; i++) box(0.3, 0.05, 0.06, 1.95 + i * 0.03, 1.62 + i * 0.06, 30.1 - i * 0.16, M.dark, o);
    // Relief on the shoulder: vents, hatches.
    const lay = (x, z, w, h, l, material, turn = 0, up = 0) => { const a = Math.atan2(shoulderY(x + 0.2, z) - shoulderY(x - 0.2, z), 0.4), b = Math.atan2(shoulderY(x, z - 0.3) - shoulderY(x, z + 0.3), 0.6); return box(w, h, l, x, shoulderY(x, z) + up, z, material, { ...o, turn: [b, turn, a] }); };
    lay(5.6, 17.5, 0.34, 0.24, 2.0, M.grey, 0.4, 0.05); for (let i = 0; i < 5; i++) lay(5.6 + (i - 2) * 0.13, 17.5 + (i - 2) * 0.31, 0.24, 0.12, 0.14, M.black, 0.4, 0.14); lay(5.12, 16.35, 0.22, 0.26, 0.4, M.steel, 0.4, 0.05);
    lay(3.55, -14.4, 0.4, 0.14, 2.0, M.grey, 0, 0.03); lay(3.55, -14.4, 0.16, 0.16, 1.5, M.black, 0, 0.06);
    for (const z of [3.9, 0.2]) lay(3.5, z, 1.55, 0.03, 0.07, M.dark, 0, 0.01);
    for (const [x, z, w, l] of [[4.4, 14.2, 0.7, 0.5], [5.6, 11.2, 0.5, 0.8], [3.7, 8.6, 0.6, 0.6], [3.4, -2.6, 0.5, 0.9], [3.5, -6.4, 0.7, 0.4], [3.3, -12.0, 0.5, 0.5]]) { lay(x, z, w, 0.05, l, M.grey, 0, 0.01); lay(x, z, w * 0.55, 0.07, l * 0.5, M.dark, 0, 0.01); }
    // Thruster ports: four small round nozzles on a plate.
    for (const [x, y, z] of [[7.72, 2.6, 15.2], [5.3, 1.75, 5.2]]) { box(0.08, 0.5, 0.9, x - 0.16, y, z, M.grey, o); for (const k of [-0.2, 0.2]) lathe([[0.07, 0], [0.13, 0], [0.13, 0.06], [0.07, 0.06]], x - 0.12, y, z + k, M.steel, 'x', { ...o, segments: 10 }); }
    // Aerials and lamps along the back.
    lay(3.1, 13.2, 0.05, 0.5, 0.35, M.dark, 0, 0.2); lay(3.3, 6.4, 0.05, 0.4, 0.3, M.dark, 0, 0.18); lay(3.4, 18.6, 0.12, 0.08, 0.3, M.lamp, 0, 0.02);
    // Handrail boxes on the flank.
    box(0.14, 0.16, 2.6, 7.78, 1.5, 17.2, M.dark, o); box(0.1, 0.08, 2.0, 7.86, 1.5, 17.2, M.steel, o);

    // MARK: Canard
    const can = [[620, 303], [500, 28], [545, 35], [577, 72], [730, 265], [718, 314]].map(([u, v]) => A(u, v));
    shell(can, (x) => 1.02 + 0.13 * clamp((14.5 - x) / 6), (x) => 0.94 - 0.1 * clamp((14.5 - x) / 6), M.grey, { ...o, cell: 1, round: 0.03 });
    shell([[545, 35], [577, 72], [563, 73], [534, 34]].map(([u, v]) => A(u, v)), 1.07, 0.92, M.red, { ...o, round: 0.01 }); shell([[728, 263], [712, 247], [686, 247], [706, 272]].map(([u, v]) => A(u, v)), 1.18, 0.8, M.red, { ...o, round: 0.01 });
    bar([...A(562, 82).slice(0, 1), 1.09, A(562, 82)[1]], [A(672, 245)[0], 1.15, A(672, 245)[1]], 0.09, 0.03, M.black, o); cylinder(0.35, 1.0, 8.95, 0.95, A(668, 300)[1], M.pale, 'x', { ...o, segments: 14 });

    // MARK: Main engine under and behind the shoulder
    const eng = [[-1, 2.35, 4.4, 1.0, -1.2], [-2.5, 2.3, 4.45, 1.0, -2.0], [-7.2, 2.3, 4.45, 1.0, -2.35]];
    const er = ([z, a, b, yt, yb]) => ({ z, p: [[a + 0.35, yb], [a, yb + 0.6], [a, yt], [b, yt], [b, yb + 0.6], [b - 0.35, yb]] });
    loft(eng.map(er), M.hull, { ...o, radius: 0.12, steps: 2 });
    // Lower intake scoop.
    for (const [a, b] of [[2.3, 2.6], [4.15, 4.45]]) slab([[-7.1, -2.35], [-7.1, 0.8], [-12.4, 0.8], [-12.4, -2.65], [-11.6, -2.75]], a, b, M.hull, o);
    slab([[-7.1, -2.0], [-7.1, 0.6], [-12.3, 0.6], [-12.3, -2.55], [-11.6, -2.6], [-10.6, -1.5]], 2.5, 4.2, M.black, o); for (let i = 0; i < 9; i++) box(1.56, 0.08, 0.3, 3.38, -1.85 - i * 0.06, -8.0 - i * 0.36, M.steel, { ...o, turn: [0.7, 0, 0] }); box(1.6, 0.3, 0.5, 3.38, -2.6, -11.9, M.pale, o);
    loft([[-12.2, 2.3, 4.45, 1.0, -2.7], [-17.2, 2.3, 4.4, 1.0, -2.65]].map(er), M.hull, { ...o, radius: 0.12, steps: 2 });
    box(0.5, 0.12, 4.2, 3.38, -2.74, -14.6, M.grey, o); box(0.16, 0.14, 2.4, 3.38, -2.78, -14.4, M.black, o); mark(3.0);
    function mark() { for (const x of [2.7, 4.05]) box(0.14, 0.05, 0.5, x, -2.68, -13.2, M.dark, o); }
    // Rear part: hexagonal shroud, open at the back.
    const hex = (z, k, yt, yb) => [[3.0, yb], [2.28 + k, yb + 0.75], [2.28 + k, yt - 0.7], [2.75, yt], [3.75, yt], [4.35 - k, yt - 0.6], [4.35 - k, yb + 0.75], [3.85, yb]].map(([x, y]) => [x, y, z]);
    const h = [hex(-17.3, 0, 3.35, -2.6), hex(-20.2, 0.02, 3.15, -2.5), hex(-22.4, 0.1, 2.95, -2.3)], quadStrip = (a, b, out) => a.flatMap((p, i) => { const j = (i + 1) % a.length, t = [[p, a[j], b[j]], [p, b[j], b[i]]]; return out ? t : t.map(([x, y, z]) => [x, z, y]); });
    const shrink = (r, d, z) => { const c = [3.32, 0.33]; return r.map(([x, y]) => [c[0] + (x - c[0]) * (1 - d / 1.05), c[1] + (y - c[1]) * (1 - d / 2.8), z]); };
    const outward = (() => { const [a, b, c] = [h[0][1], h[0][2], h[1][2]]; return (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]) < 0; })();
    soup([...quadStrip(h[0], h[1], outward), ...quadStrip(h[1], h[2], outward)], M.dark, '', g, 25);
    const lip = shrink(h[2], 0.14, -22.4), deep = shrink(h[2], 0.24, -21.3); soup([...quadStrip(h[2], lip, outward)], M.pale, '', g, 25); soup(quadStrip(lip, deep, outward), M.black, '', g, 25);
    soup(deep.map((p, i) => { const q = deep[(i + 1) % 8], c = [3.32, 0.33, -21.3]; return outward ? [c, p, q] : [c, q, p]; }), M.black, '', g);
    // Three glowing cells behind their frames and bars.
    for (const [yc, hh, w1, w2] of [[1.85, 0.62, 0.5, 0.78], [0.33, 0.72, 0.5, 0.5], [-1.2, 0.62, 0.78, 0.5]]) {
      const cell = [[-w1, -hh], [w1 * 0.7, -hh], [Math.max(w1, w2) * 0.86, 0], [w2 * 0.7, hh], [-w2, hh]].map(([x, y]) => [3.35 + x * 0.9, yc + y]);
      prism(cell, -21.75, -21.55, M.glow, { ...o, bevel: 0.02 }); cell.forEach((p, i) => { const q = cell[(i + 1) % 5]; bar([...p, -22.0], [...q, -22.0], 0.07, 0.12, M.pale, o); }); for (let i = 0; i < 4; i++) box(1.05, 0.035, 0.05, 3.3, yc - hh * 0.7 + i * hh * 0.46, -21.95, M.dark, o);
    }
    for (let i = 0; i < 12; i++) box(0.16, 0.04, 0.12, 4.12, 2.2 - i * 0.34, -22.2, M.grey, o); rail([[2.62, 2.1, -22.25], [2.62, -1.4, -22.25]], 0.06, 0.06, M.steel, o);
    // Petals after the nozzle, top hinge blocks.
    slab([[-17.4, 3.3], [-17.6, 3.62], [-20.6, 3.55], [-21.6, 3.1]], 2.9, 3.75, M.pale, { ...o, bevel: 0.12 }); box(0.4, 0.14, 1.2, 3.35, 3.55, -19.6, M.black, o); box(0.2, 0.22, 0.9, 3.35, 3.6, -19.6, M.steel, o);
    for (const [x0, x1, len, y] of [[2.32, 2.4, 3.2, 2.0], [4.22, 4.3, 1.5, 2.0], [2.32, 2.4, 3.2, -1.3], [4.22, 4.3, 1.5, -1.3]]) slab([[-22.2, y + 0.55], [-22.2, y - 0.55], [-22.4 - len, y - 0.25], [-22.0 - len * 0.6, y + 0.1]], x0, x1, M.dark, { ...o, bevel: 0.02 });
    box(0.5, 0.2, 1.5, 3.3, -2.65, -19.4, M.pale, o); box(0.22, 0.16, 1.2, 3.3, -2.8, -19.6, M.steel, o);
    // Slats at the front of the lower nacelle.
    for (let i = 0; i < 5; i++) bar([3.0 + i * 0.2, -1.12, 5.2], [3.0 + i * 0.2, -1.2, 0.9], 0.07, 0.16, i % 2 ? M.grey : M.dark, o); box(1.2, 0.12, 0.3, 3.4, -1.12, 0.9, M.black, o);
    box(0.3, 1.1, 0.5, 5.25, 0.2, 4.1, M.pale, o); for (let i = 0; i < 5; i++) box(0.4, 0.05, 0.9, 4.9, -0.6 + i * 0.12, 4.2 + i * 0.06, M.steel, o);

    // MARK: Strake, glove, wing
    const glove = GLOVE.map(([x, z]) => [Math.max(x, 4.2), z]), gX = curve(GLOVE.filter((p) => p[0] > 4.8).map(([x, z]) => [z, x]));
    shell(glove, (x, z) => 0.3 + 0.95 * clamp((gX(z) - x) / 2.6) * clamp((4.5 - Math.max(0, x - 8) * 1.6) / 4.5), (x, z) => -0.2 - 0.85 * clamp((gX(z) - x) / 2.2), M.hull, { ...o, cell: 1, round: 0.08 });
    rail([[5.35, 0.72, 3.8], [5.6, 0.72, 0], [6.4, 0.72, -3.4]], 0.16, 0.2, M.steel, o);
    for (const v of [576, 625]) { const [x, z] = R(770, v), l = 6.0; lathe([[0, -l / 2], [0.1, -l * 0.3], [0.24, -l * 0.12], [0.26, l * 0.1], [0.12, l * 0.36], [0, l / 2]], x, 0.55, z, M.dark, 'z', { ...o, segments: 14 }); lathe([[0, -l / 2], [0.1, -l * 0.3], [0.26, -l * 0.12], [0.26, l * 0.1], [0.1, l * 0.36], [0, l / 2]], x, -0.55, z, M.dark, 'z', { ...o, segments: 12 }); }
    const chord = (x, z) => { const le = -14 - (x - 9.5) * 1.08, te = -20.4 - (x - 9.7) * 0.86; return clamp((le - z) / (le - te)); };
    const camber = (x, z) => { const t = chord(x, z); return (0.05 + 0.33 * Math.sqrt(clamp(t * 4)) * (1 - 0.86 * t)) * (1.15 - (x - 9) * 0.035); };
    shell(WING, (x, z) => wingY(x) + camber(x, z), (x, z) => wingY(x) - camber(x, z) * 0.8, M.hull, { ...o, cell: 1.1, round: 0.05, crease: 30 });
    // Hinge plate between glove and wing.
    rail([[...R(852, 470)], [...R(972, 620)]].map(([x, z]) => [x, 0.42, z]), 0.2, 0.3, M.pale, o); rail([[...R(852, 470)], [...R(972, 620)]].map(([x, z]) => [x, -0.35, z]), 0.2, 0.2, M.dark, o);
    // Fences over the flap.
    for (const [a, b] of [[[1060, 360], [1190, 462]], [[1180, 285], [1288, 372]], [[1295, 205], [1390, 285]], [[1402, 134], [1488, 200]]]) { const [x0, z0] = R(...a), [x1, z1] = R(...b), xm = x0 * 0.62 + x1 * 0.38, zm = z0 * 0.62 + z1 * 0.38, y = wingY(x0); bar([x0, y + 0.22, z0], [xm, y + 0.44, zm], 0.1, 0.2, M.grey, o); bar([xm, y + 0.44, zm], [x1, y + 0.16, z1], 0.09, 0.2, M.grey, o); bar([x0, y - 0.24, z0], [x1, y - 0.2, z1], 0.08, 0.14, M.dark, o); }
    const tip = [R(1500, 27), R(1588, 92)]; bar([tip[0][0], wingY(21) + 0.03, tip[0][1]], [tip[1][0], wingY(21) + 0.03, tip[1][1]], 0.14, 0.24, M.pale, o); box(0.14, 0.14, 0.3, tip[0][0], wingY(21) + 0.03, tip[0][1] - 0.1, M.lamp, o);

    // MARK: Fins
    const fin = FIN.map(([u, v]) => R(u, v, 3)), thick = (x) => 0.24 - clamp((x - 7) / 6.5) * 0.14;
    shell(fin, (x) => finY(x) + thick(x), (x) => finY(x) - thick(x), M.hull, { ...o, cell: 1, round: 0.05, crease: 30 });
    shell([[1690, 396], [1805, 556], [1757, 593], [1735, 585]].map(([u, v]) => R(u, v, 3.5)), (x) => finY(x) + thick(x) + 0.03, (x) => finY(x) - thick(x) - 0.03, M.red, { ...o, cell: 0.6, round: 0.04 });
    box(0.12, 0.12, 0.4, 13.1, finY(13.1), -28.2, M.lamp, o); cylinder(0.13, 3.0, 7.4, 1.55, -31.4, M.dark, 'z', { ...o, segments: 10 }); lathe([[0, -1], [0.3, 0.2], [0.3, 1.4], [0, 2.2]], 7.4, 1.5, -29.4, M.dark, 'z', { ...o, segments: 12 }); cylinder(0.06, 1.2, 7.4, 1.55, -33.2, M.steel, 'z', { ...o, segments: 8 });
    // Shelf carrying the fin beside the turret.
    slab([[-9.3, 1.0], [-10.2, 1.5], [-18.6, 1.55], [-20, 1.1], [-20, 0.7], [-9.3, 0.7]], 6.4, 7.4, M.dark, o); box(0.14, 0.2, 2.6, 7.5, 1.05, -13.4, M.steel, o); box(0.1, 0.34, 2.4, 7.46, 1.45, -13.4, M.black, o);
    const low = [[1115, 684], [1120, 645], [1270, 610], [1340, 565], [1535, 420], [1637, 415], [1662, 600], [1590, 672], [1540, 684]].map(([u, v]) => C(u, v, -2.5));
    shell(low, (x) => lowFinY(x) + thick(x), (x) => lowFinY(x) - thick(x), M.hull, { ...o, cell: 1, round: 0.05, crease: 30 }); shell([[1600, 415], [1637, 415], [1663, 600], [1590, 673], [1560, 673], [1625, 590]].map(([u, v]) => C(u, v, -2.5)), (x) => lowFinY(x) + thick(x) + 0.03, (x) => lowFinY(x) - thick(x) - 0.03, M.red, { ...o, cell: 0.7, round: 0.03 });
    // Small swept blade under the wing root.
    shell([[1005, 660], [1060, 662], [1112, 560], [1196, 402], [1185, 398], [1040, 560]].map(([u, v]) => C(u, v, -1)), (x) => -0.35 - (x - 7) * 0.13, (x) => -0.52 - (x - 7) * 0.13, M.grey, { ...o, cell: 1, round: 0.03 }); shell([[1050, 664], [1066, 664], [1118, 562], [1106, 560]].map(([u, v]) => C(u, v, -1)), (x) => -0.33 - (x - 7) * 0.13, (x) => -0.55 - (x - 7) * 0.13, M.red, { ...o, round: 0 });

    // MARK: Side turret platform and boom
    loft([[-9.9, 4.4, 6.5, 1.45], [-10.6, 4.35, 6.85, 2.2], [-15.6, 4.35, 6.9, 2.3], [-18.2, 4.4, 5.9, 2.15], [-18.9, 4.4, 5.7, 1.4]].map(([z, a, b, y]) => ({ z, p: [[a, 0.6], [a, y], [b - 0.35, y], [b, y - 0.35], [b + 0.35, 0.6]] })), M.grey, { ...o, radius: 0.1, steps: 2 });
    turret(5.65, 2.25, -13.1, 1, g); box(0.1, 0.05, 1.9, 6.5, 2.32, -16.8, M.pale, { ...o, turn: [0, -0.5, 0] }); box(1.7, 0.04, 0.12, 5.6, 2.3, -10.9, M.pale, o); box(0.5, 0.05, 0.14, 5.2, 2.32, -10.7, M.alert, o);
    loft([[-15, 4.35, 6.95, 1.0, -1.1], [-18, 4.4, 6.95, 0.95, -1.1], [-20.5, 4.7, 6.85, 0.75, -0.75], [-27, 5.15, 6.6, 0.55, -0.35], [-33.6, 5.45, 6.3, 0.36, 0.0], [-35.15, 5.55, 6.2, 0.3, 0.05]].map(([z, a, b, yt, yb]) => ({ z, p: [[a + 0.2, yb], [a, yb + 0.25], [a, yt - 0.15], [a + 0.25, yt], [b - 0.25, yt], [b, yt - 0.15], [b, yb + 0.25], [b - 0.2, yb]] })), M.hull, { ...o, radius: 0.08, steps: 1 });
    for (const x of [5.62, 5.82, 6.02]) bar([x, 1.0, -18.4], [x, 0.66, -27], 0.09, 0.2, x === 5.82 ? M.steel : M.dark, o); box(0.7, 0.36, 1.4, 5.87, 0.18, -34.5, M.pale, o); box(0.4, 0.14, 0.12, 5.87, 0.18, -35.22, M.lamp, o);
    lathe([[0, -2], [0.12, -1.6], [0.3, -0.6], [0.3, 1], [0, 1.8]], 4.75, 1.25, -20.2, M.dark, 'z', { ...o, segments: 14 }); cylinder(0.05, 1.2, 4.75, 1.25, -22.6, M.steel, 'z', { ...o, segments: 6 });
    lathe([[0, -2.4], [0.1, -1.6], [0.28, -0.6], [0.28, 1], [0.08, 2.4], [0, 2.8]], 5.75, -0.72, -24.6, M.dark, 'z', { ...o, segments: 14 }); box(0.9, 0.2, 3.2, 5.75, -0.5, -24.2, M.pale, o);
    for (const [x, y] of [[5.0, 1.3], [4.9, -0.75]]) { cylinder(0.3, 0.5, x, y, -19.2, M.dark, 'z', { ...o, segments: 16 }); lathe([[0.17, 0], [0.24, 0], [0.24, 0.05], [0.17, 0.05]], x, y, -19.5, M.lamp, 'z', { ...o, segments: 16 }); }

    // MARK: Gear bay under the glove, engine pylon
    slab([[-3.2, -0.6], [-3.6, -1.9], [-4.6, -2.2], [-17.4, -2.2], [-17.8, -1.9], [-17.8, -0.6]], 4.75, 6.95, M.hull, { ...o, bevel: 0.15 });
    box(0.05, 0.5, 9, 7.0, -1.4, -9.8, M.dark, o); box(1.2, 0.1, 1.6, 5.85, -2.22, -16.4, M.black, o); cylinder(0.1, 0.9, 5.85, -2.28, -16.4, M.pale, 'x', { ...o, segments: 8 }); for (const k of [-0.5, 0.5]) box(0.06, 0.06, 1.3, 5.85 + k, -2.28, -16.4, M.steel, o);
    const plan = [[410, 490], [650, 490], [860, 490], [990, 660], [410, 665]].map(([u, v]) => C(u, v, -2)), arm = (x) => -1.15 - (x - 6.8) * 0.16;
    shell(plan, (x) => arm(x), (x) => arm(x) - 0.62, M.grey, { ...o, cell: 1.2, round: 0.1 }); for (let i = 0; i < 5; i++) bar([7.2 + i * 0.75, arm(7.2 + i * 0.75) + 0.03, -6 - i * 0.2], [7.2 + i * 0.75, arm(7.2 + i * 0.75) + 0.03, -11.5 + i * 0.5], 0.3, 0.07, M.grey, o);
    slab([[-3.6, -0.6], [-5.4, -1.5], [-15, -1.7], [-16.4, -0.6]], 6.6, 7.4, M.dark, o); bar([7.0, -1.74, -7.5], [10.5, -2.35, -8.0], 0.3, 0.2, M.grey, o);
    // Tip pod: long hexagon with pale nose.
    slab([[-3.3, -1.75], [-4.4, -1.45], [-10.8, -1.45], [-14, -2.0], [-13.6, -2.25], [-10.6, -2.9], [-4.6, -2.75], [-3.5, -2.35]], 11.05, 12.15, M.grey, { ...o, bevel: 0.2 }); slab([[-5.0, -2.1], [-5.6, -1.7], [-9.3, -1.7], [-10, -2.1], [-9.3, -2.5], [-5.6, -2.5]], 12.1, 12.32, M.pale, { ...o, bevel: 0.1 }); box(0.9, 0.1, 1.9, 11.6, -2.72, -11.7, M.steel, { ...o, turn: [-0.14, 0, 0] });
    for (const x of [7.95, 10.15]) { box(0.7, 0.3, 1.1, x, arm(x) - 0.02, -4.5, M.pale, o); for (let i = 0; i < 4; i++) box(0.14, 0.03, 1.0, x - 0.27 + i * 0.18, arm(x) + 0.14, -4.5, i % 2 ? M.dark : M.lamp, { ...o, turn: [0, 0.35, 0] }); for (const k of [-0.42, 0.42]) slab([[-3.3, -2.45], [-3.5, -1.95], [-4.6, arm(x) - 0.3], [-5.2, arm(x) - 0.3], [-4.4, -2.45]], x + k - 0.08, x + k + 0.08, M.dark, { ...o, bevel: 0.02 }); cylinder(0.16, 1.05, x, TILT_B[0], TILT_B[1], M.steel, 'x', { ...o, segments: 14 }); }

    // MARK: Forward pylon
    slab([[29.6, -0.05], [28.6, 0.5], [26.6, 0.5], [22.6, -0.6], [23.4, -1.2], [26.2, -1.0], [28.2, -0.75]], 4.55, 4.88, M.pale, { ...o, bevel: 0.08 }); slab([[28.6, 0.4], [26.6, 0.4], [23.4, -0.5], [24, -0.9], [28, -0.6]], 5.5, 5.8, M.pale, { ...o, bevel: 0.08 }); cylinder(0.3, 1.45, 5.18, TILT_F[0], TILT_F[1], M.steel, 'x', { ...o, segments: 18 }); box(1.4, 0.7, 2.8, 5.2, 0.35, 25.0, M.grey, o);

    // Boxes beside the front turret, over the inner legs.
    for (const [a, b] of [[1.85, 1.98], [2.72, 2.85]]) slab([[27.7, -0.7], [27.2, -1.5], [22.8, -1.62], [22.8, -0.7]], a, b, M.grey, { ...o, bevel: 0.03 }); box(0.8, 0.06, 4.9, 2.35, -1.0, 25.2, M.black, o); box(0.2, 0.1, 0.12, 2.35, -1.5, 27.35, M.lamp, o); box(1.0, 0.8, 0.12, 2.35, -1.15, 22.8, M.grey, o);
    // Wells of the outer legs.
    box(1.35, 0.04, 5.9, 7.1, -0.82, 20.7, M.black, o);
  }

  // MARK: Tilting engines
  const pod = (name, x, kind) => {
    const [py, pz] = kind === 'F' ? TILT_F : TILT_B;
    const g = group(`Pod_${name}`, x, kind === 'O' ? py - 0.32 : py, pz);
    const o = { parent: g };
    // Measured on the front ones: lengths from the pivot, top of the body below it.
    const front = kind === 'F', z1 = front ? 5.8 : 7.75, z2 = front ? 2.7 : 4.2, z3 = front ? -0.9 : -1.4, z4 = front ? -2.9 : -2.9, t = front ? -1.0 : -0.5, b = front ? -2.95 : -2.7, w = 0.84;
    // Rear body.
    loft([[z2 + 0.3, 0.92], [z2 - 0.2, 1], [z3 + 0.6, 1], [z3, 0.86]].map(([z, k]) => { const c = (t + b) / 2, h = ((t - b) / 2) * k, W = w * k; return { z, p: [[W * 0.62, c - h], [W, c - h * 0.5], [W, c + h * 0.62], [W * 0.7, c + h], [-W * 0.7, c + h], [-W, c + h * 0.62], [-W, c - h * 0.5], [-W * 0.62, c - h]] }; }), M.grey, { ...o, radius: 0.12, steps: 2 });
    // Slanted scoop: two cheeks, a roof, rounded rim, slats.
    const side = [[z1, t + 0.02], [z1 - 0.2, t - 0.22], [z2 + 0.2, b + 0.08], [z2 - 0.3, b + 0.02], [z2 - 0.3, t - 0.1], [z2 + 0.4, t + 0.02]];
    for (const s of [1, -1]) { slab(side, s * (w - 0.13), s * w, M.grey, { ...o, bevel: 0.04 }); rail([[s * (w - 0.07), t - 0.06, z1], [s * (w - 0.07), t - 0.3, z1 - 0.18], [s * (w - 0.07), b + 0.06, z2 + 0.22]], 0.17, 0.12, M.pale, o); }
    box(2 * w, 0.14, z1 - z2 + 0.3, 0, t - 0.05, (z1 + z2) / 2 - 0.15, M.grey, o); box(2 * w, 0.2, 0.14, 0, t - 0.08, z1, M.pale, o); box(1.3, 0.16, 0.16, 0, b + 0.05, z2 + 0.18, M.pale, o);
    slab([[z1 - 0.3, t - 0.14], [z2 - 0.1, b + 0.5], [z2 - 0.1, t - 0.14]], -w + 0.1, w - 0.1, M.black, { ...o, bevel: 0.02 });
    for (let i = 0; i < 5; i++) { const x0 = (i - 2) * 0.2; rail([[x0, t - 0.2, z1 - 0.12], [x0, b - 0.02, z2 + 0.28], [x0, b - 0.16, z2 - 0.5], [x0, b - 0.1, z2 - 1.5]], 0.09, 0.2, i % 2 ? M.dark : M.pale, o); }
    // Belly fairing and side rails.
    slab([[z2 - 1.2, b + 0.1], [z2 - 1.4, b - 0.2], [z3 + 0.4, b - 0.2], [z3 - 0.3, b + 0.05]], -0.42, 0.42, M.pale, { ...o, bevel: 0.08 }); box(0.3, 0.16, 0.7, 0, b - 0.16, z3 - 0.1, M.steel, o);
    for (const s of [1, -1]) { box(0.12, 0.3, z2 - z3 - 1.2, s * (w + 0.02), (t + b) / 2 + 0.05, (z2 + z3) / 2 - 0.1, M.pale, o); box(0.05, 0.1, z2 - z3 - 1.6, s * (w + 0.09), (t + b) / 2 + 0.05, (z2 + z3) / 2 - 0.1, M.dark, o); if (!front) box(0.06, 0.12, z2 - z3 - 0.8, s * (w - 0.03), (t + b) / 2 - 0.42, (z2 + z3) / 2, M.red, o); box(0.3, 0.05, 0.5, s * 0.5, t + 0.01, z2 - 0.9, M.dark, o); }
    for (let i = 0; i < 4; i++) box(0.5, 0.05, 0.08, 0, t + 0.02, z2 - 0.1 - i * 0.18, M.dark, o); box(0.9, 0.06, 1.7, 0, t + 0.02, z2 - 1.6, M.dark, o);
    // Nozzle.
    const c = (t + b) / 2 + 0.12, r = 0.74;
    lathe([[r * 0.95, z3 + 0.2], [r, z3 - 0.3], [r * 0.86, z4], [r * 0.76, z4], [r * 0.7, z4 + 0.5], [r * 0.7, z3]], 0, c, 0, M.dark, 'z', { ...o, segments: 28, crease: 30 }).rotation.x = Math.PI / 2;
    lathe([[0, 0], [r * 0.7, 0]], 0, c, z4 + 0.55, M.glow, 'z', { ...o, segments: 24 }); lathe([[0, 0], [0.12, -0.1], [0.24, 0.3], [0.24, 0.5]], 0, c, z4 + 0.25, M.black, 'z', { ...o, segments: 16 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; box(0.04, 0.3, 0.06, Math.sin(a) * 0.38, c + Math.cos(a) * 0.38, z4 + 0.42, M.steel, { ...o, turn: [0, 0, -a] }); }
    // Arm from the pivot down to the body.
    cylinder(0.2, front ? 0.95 : 0.9, 0, 0, 0, M.pale, 'x', { ...o, segments: 16 }); if (front) slab([[0.55, 0.1], [0.3, 0.4], [-0.4, 0.3], [-1.0, -1.1], [1.6, -1.1]], -0.3, 0.3, M.grey, { ...o, bevel: 0.08 }); else slab([[0.35, 0.12], [-0.35, 0.12], [-0.6, -0.6], [2.9, -0.6], [2.7, -0.4]], -0.26, 0.26, M.grey, { ...o, bevel: 0.06 }); bar([0, front ? -0.3 : -0.1, 0.3], [0, t + 0.05, z2 - 1.0], 0.22, 0.26, M.steel, o);
  };
  for (const [name, [x, kind]] of Object.entries(PODS)) pod(name, x, kind);

  // MARK: Landing legs, stored pointing forward
  for (const [name, [x, y, z, slope, k]] of Object.entries(LEGS)) {
    const g = group(`Gear_${name}`, x, y, z), o = { parent: g }, a = (slope * Math.PI) / 180, L = (y - GROUND - 0.2) / Math.sin(a), s = Math.sign(x);
    cylinder(0.26 * k, 0.72 * k, 0, 0, 0, M.dark, 'x', { ...o, segments: 14 });
    box(0.46 * k, 0.42 * k, L * 0.52, 0, 0, L * 0.28, M.steel, { ...o, bevel: 0.07 }); box(0.18 * k, 0.06, L * 0.4, 0, -0.22 * k, L * 0.28, M.dark, o); box(0.5 * k, 0.5 * k, 0.32, 0, 0, L * 0.54, M.steel, { ...o, bevel: 0.08 });
    for (const q of [1, -1]) box(0.09 * k, 0.32 * k, L * 0.36, q * 0.16 * k, 0.02, L * 0.72, M.steel, o); cylinder(0.09 * k, L * 0.5, 0, 0.04, L * 0.7, M.steel, 'z', { ...o, segments: 10 }); bar([0, -0.3 * k, L * 0.12], [0, -0.2 * k, L * 0.86], 0.09, 0.09, M.dark, o); bar([0.24 * k * s, 0.1, L * 0.1], [0.24 * k * s, 0.1, L * 0.45], 0.05, 0.08, M.red, o);
    const foot = group('', 0, 0, L, g), f = { parent: foot };
    foot.rotation.x = -a;
    cylinder(0.17 * k, 0.62 * k, 0, 0.12, 0, M.dark, 'x', { ...f, segments: 12 }); slab([[-0.85 * k, -0.2], [-0.8 * k, -0.12], [-0.25 * k, 0.12], [0.3 * k, 0.14], [0.62 * k, 0], [0.66 * k, -0.2]], -0.42 * k, 0.42 * k, M.dark, { ...f, bevel: 0.05 }); for (const q of [-0.26, 0, 0.26]) box(0.12 * k, 0.16, 0.12, q * k, -0.08, 0.66 * k, M.pale, f); box(0.34 * k, 0.24, 0.5 * k, 0, 0.12, -0.35 * k, M.pale, f);
  }
  // Doors of the outer wells.
  for (const s of [1, -1]) {
    const g = group(s > 0 ? 'GearDoor_R' : 'GearDoor_L', s * 7.85, -0.78, 20.7);
    box(1.5, 0.08, 6.1, -s * 0.75, -0.08, 0, M.dark, { parent: g }); box(1.1, 0.05, 5.3, -s * 0.75, -0.14, 0, M.grey, { parent: g, bevel: 0.02 }); for (const z of [-2, 0, 2]) box(1.2, 0.08, 0.14, -s * 0.75, -0.01, z, M.pale, { parent: g });
  }

  bake(THREE, root, {
    moving: ['Ramp', 'RampExt', 'BayDoor_R', 'BayDoor_L', 'GearDoor_R', 'GearDoor_L', ...Object.keys(LEGS).map((n) => `Gear_${n}`), ...Object.keys(PODS).map((n) => `Pod_${n}`)],
    share: { Pod_LF: 'Pod_RF', Pod_LB: 'Pod_RB', Pod_RO: 'Pod_RB', Pod_LO: 'Pod_RB', Gear_RB: 'Gear_RA', Gear_RC: 'Gear_RA', Gear_LB: 'Gear_LA', Gear_LC: 'Gear_LA' },
    keep: (x, y, z) => y > -1.3 && y < 1 && ((Math.abs(x) < 2.1 && z > 12.3 && z < 22.1) || (Math.abs(x) < 1 && z > 1.2 && z < 5.7)),
    noShadow: ['Glass', 'Lamp', 'Alert', 'Screen', 'EngineGlow'],
    maxEdge: 2.4,
    uv: (material, p, m) => {
      if (material.name !== 'Hull') return PLAIN;
      const l = Math.hypot(...m) || 1, up = m[1] / l, x = Math.abs(p[0]);
      if (Math.abs(m[2] / l) > 0.9) return PLAIN;
      // Both faces of the fins carry the marks of the side one sees best.
      if (x > 6.9 && p[2] < -17.5 && Math.abs(p[1] - finY(x)) < 0.35) return toUV(topPx(x, p[2]));
      if (x > 6.9 && p[2] < -17.5 && Math.abs(p[1] - lowFinY(x)) < 0.35 && p[1] < -0.65) return toUV(belowPx(x, p[2]));
      if (up > 0.5) return toUV(topPx(x, p[2]));
      if (up < -0.4) return toUV(belowPx(x, p[2]));
      return toUV(sidePx(p[1], p[2]));
    },
  });
  return root;
}
