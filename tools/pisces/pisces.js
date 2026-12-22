// Original Anvil C8 Pisces and C8R Pisces Rescue, modelled by hand from public reference views (above,
// below, side, front, rear, landed and inside, on the Star Citizen Wiki). No game asset is used: shapes,
// markings and textures are drawn here. The C8R has the same hull with its own paint, a light bar, two
// search lamps and a medical cabin.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 13 × 10.2 × 3 m in flight.
// Named nodes for the app: "Ramp" (the rear door, hinged at its bottom edge: −62° about X lowers it to
// the ground), "Gear_F" (both front legs) and "Gear_R/L" (rear legs), stored = as built, "GearDoor_*"
// (belly flaps) and "WingTip_R/L" (folded up for landing). "EngineGlow" lights up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, curve, clamp } from '../asgard/detail.js';

// Outlines come from measures of the reference views: 100 px a metre from above, 96.2 from below, 138.5
// from the side on the centre plane (146 on the flank, nearer to the camera). z = 6.48 at the gun tips,
// y = 0 on the belt line.

// MARK: - Markings: one drawn sheet, the ship from above, from the side, from below

const SHEET = 2048;
const K = 150; // pixels a metre
const SIDE = 784, BELOW = 1240; // first rows of the side view and of the view from below
const along = (z) => ((6.7 - z) * K) / SHEET;
const sheetAbove = (x, z) => [along(z), 1 - (Math.min(Math.abs(x), 5.15) * K + 1) / SHEET];
const sheetSide = (y, z) => [along(z), 1 - (SIDE + clamp(1.5 - y, 0.01, 2.99) * K) / SHEET];
const sheetBelow = (x, z) => [along(z), 1 - (BELOW + Math.min(Math.abs(x), 5.2) * K) / SHEET];

const PAINT = {
  c8: { base: '#4b4c4e', light: '#8a8c8d', dark: '#333436', stripe: '#76191c', deck: '#444547', deckPanel: '#909294', lower: '#4a4b4d', belly: '#a2a4a6', edge: '#5b5c5e', roof: '#454648' },
  c8r: { base: '#931519', light: '#c4c4c2', dark: '#2f3032', stripe: '#2f3032', deck: '#303133', deckPanel: '#c0c0be', lower: '#46474a', belly: '#8e9092', edge: '#931519', roof: '#931519' },
};
const INK = 'rgba(14,15,17,0.78)';

function hullSheet(THREE, P, rescue) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  let seed = 11;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const path = (p, close) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
  const line = (p, w = 0.9, color = INK) => { g.strokeStyle = color; g.lineWidth = w; path(p); g.stroke(); };
  const fill = (p, color, edge = 0) => { g.fillStyle = color; path(p, true); g.fill(); if (edge) { g.strokeStyle = INK; g.lineWidth = edge; g.stroke(); } };
  const pill = (x, y, w, h, r = 2, inner, stroke = INK, lw = 0.7) => {
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r);
    if (inner) { g.fillStyle = inner; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  };
  const dot = (x, y, r = 1, color = INK) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const ring = (x, y, r, w = 0.9, color = INK) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
  const rivets = (p, step = 6, r = 0.55) => p.slice(1).forEach((q, i) => {
    const a = p[i], n = Math.max(1, Math.floor(Math.hypot(q[0] - a[0], q[1] - a[1]) / step));
    for (let k = 0; k <= n; k++) dot(a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n, r, 'rgba(14,15,17,0.5)');
  });
  const wear = (x, y, w, h, n) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.015 + rnd() * 0.035})` : `rgba(0,0,0,${0.02 + rnd() * 0.045})`;
      const a = x + rnd() * w, b = y + rnd() * h, r = 10 + rnd() * 50;
      g.beginPath();
      for (let k = 0; k < 9; k++) { const t = (k / 9) * 6.283, q = r * (0.5 + rnd() * 0.6); g.lineTo(a + Math.cos(t) * q * 1.6, b + Math.sin(t) * q * 0.7); }
      g.fill();
    }
    for (let i = 0; i < n * 2; i++) {
      const a = x + rnd() * w, b = y + rnd() * h;
      line([[a, b], [a + 4 + rnd() * 26, b + (rnd() - 0.5) * 6]], 0.6, `rgba(235,238,240,${rnd() * 0.13})`);
    }
  };
  g.fillStyle = P.base; g.fillRect(0, 0, SHEET, SIDE);
  g.fillStyle = P.lower; g.fillRect(0, SIDE, SHEET, BELOW - SIDE);
  g.fillStyle = P.belly; g.fillRect(0, BELOW, SHEET, SHEET - BELOW);

  // MARK: from above: (reference pixel along, pixels off the centre line).
  g.setTransform(1.5, 0, 0, 1.5, -402, 0);
  // Centre roof and pods.
  fill([[655, 0], [655, 122], [1000, 178], [1142, 205], [1270, 100], [1270, 0]], P.roof);
  fill([[655, 100], [655, 122], [1000, 162], [1000, 145]], rescue ? P.base : P.dark);
  fill([[746, 138], [812, 168], [1136, 207], [1150, 190], [1000, 176], [790, 140]], P.dark); // recess beside the roof
  fill([[694, 138], [697, 156], [790, 194], [1160, 237], [1178, 222], [1290, 104], [1262, 100], [1142, 208], [812, 168], [745, 138]], P.light);
  line([[694, 138], [697, 156], [790, 194], [1160, 237], [1178, 222]]); rivets([[702, 153], [792, 190], [1156, 232]], 9);
  rivets([[812, 171], [1138, 211]], 11); line([[798, 168], [792, 193]]); line([[985, 188], [982, 216]], 0.7);
  line([[425, 92], [440, 150]], 1.2); line([[438, 98], [690, 134]], 0.7);
  line([[686, 128], [686, 140], [780, 212], [790, 228]], 0.8); line([[900, 182], [900, 270]], 0.6); line([[1075, 200], [1080, 262]], 0.6);
  for (const [x, y] of [[904, 223], [1078, 245]]) { pill(x, y, 11, 20, 2, '#1b1c1e'); pill(x, y - 5, 6, 5, 1, '#55575a'); }
  fill([[575, 152], [582, 156], [582, 148]], P.light); fill([[633, 152], [626, 156], [626, 148]], P.light);
  for (const [x, y] of [[776, 226], [1155, 232], [1155, 221], [620, 120], [540, 116], [480, 112]]) ring(x, y, 2.6);
  fill([[501, 140], [501, 128], [498, 128], [505, 121], [512, 128], [509, 128], [509, 140]], P.light); // rescue arrow
  // Roof: panel lines, access hatches.
  line([[700, 118], [700, 96], [688, 80], [688, 40]]); line([[742, 124], [740, 60]], 0.8); line([[655, 116], [655, 60]], 1); line([[850, 128], [850, 92]], 0.6);
  line([[765, 66], [765, 76], [800, 98], [945, 113]]); line([[765, 66], [825, 62]], 0.8); rivets([[770, 78], [802, 101], [942, 116]], 8); rivets([[750, 96], [860, 100]], 9);
  pill(870, 102, 82, 3.4, 1); pill(755, 105, 17, 4, 2); pill(785, 70, 13, 8, 1.5); pill(925, 86, 7, 7, 3.5);
  if (rescue) fill([[838, 72], [872, 86], [1010, 98], [1024, 78], [990, 70]], P.dark);
  for (const y of [94, 86]) { pill(652, y, 8, 5, 2, '#1b1c1e'); }
  for (const [x, y] of [[748, 72], [748, 64], [660, 70], [940, 108], [940, 100], [965, 118], [830, 70]]) dot(x, y, 1.1);
  pill(697, 119.5, 7, 2.6, 1, '#ff4034', null);
  // Wing: light leading edge, stripe, flap.
  fill([[1060, 284], [1100, 288], [1190, 306], [1336, 505], [1300, 520], [1150, 345], [1120, 320], [1060, 318]], rescue ? P.base : P.edge);
  fill([[955, 280], [1100, 288], [1128, 276], [1222, 286], [1197, 306], [1332, 476], [1354, 505], [1336, 507], [1184, 312], [1108, 296], [965, 284]], P.stripe);
  fill([[1432, 473], [1428, 498], [1434, 496], [1480, 248], [1472, 250]], P.stripe);
  if (!rescue) fill([[1200, 300], [1345, 490], [1428, 496], [1472, 250], [1330, 262], [1230, 284]], '#414244');
  line([[1230, 420], [1430, 398]], 1.1); line([[1430, 398], [1452, 396]], 2.2); line([[1238, 270], [1305, 366], [1410, 380]], 0.8);
  line([[1410, 470], [1424, 402], [1420, 402], [1448, 282]], 1.8); line([[1405, 470], [1413, 470]], 1.2); line([[1186, 344], [1200, 336]], 0.7); line([[1250, 440], [1360, 428]], 0.5);
  pill(1388, 371, 50, 9, 3.5, rescue ? '#3e4042' : undefined); rivets([[1206, 310], [1348, 486]], 9); rivets([[1240, 286], [1440, 268]], 9);
  g.save(); g.translate(1209, 302); g.rotate(-0.6); pill(0, 0, 22, 9, 1, '#26272a'); g.restore();
  for (const [x, y] of [[1275, 407], [1195, 312], [1330, 480], [1410, 486], [1300, 330]]) { ring(x, y, 3.2); dot(x, y, 1.2); }
  // Aft deck over the engine.
  fill([[1165, 235], [1290, 268], [1480, 246], [1530, 220], [1546, 120], [1400, 100], [1290, 96]], P.deck);
  fill([[1200, 216], [1246, 210], [1364, 195], [1392, 156], [1406, 120], [1290, 136], [1262, 142]], P.deckPanel, 0.9);
  rivets([[1215, 211], [1361, 191], [1388, 154], [1401, 124]], 7);
  fill([[1168, 238], [1185, 252], [1262, 262], [1275, 248], [1450, 226], [1446, 234], [1510, 220], [1510, 236], [1480, 250], [1290, 270], [1190, 270]], rescue ? P.base : P.deck, 0.8);
  line([[1186, 250], [1360, 212]], 3.4); line([[1190, 249], [1357, 213]], 1.8, P.deck); line([[1320, 274], [1480, 246]], 2.6); line([[1500, 132], [1522, 214]], 0.7); if (!rescue) line([[1270, 234], [1450, 226]], 0.9);
  if (!rescue) { for (let i = 0; i < 6; i++) fill([[1206 + i * 7, 246], [1210 + i * 7, 246], [1214 + i * 7, 254], [1210 + i * 7, 254]], P.light); }
  g.save(); g.translate(1286, 190); pill(0, 0, 32, 10, 2, undefined, rescue ? '#55575a' : '#4a4c4e', 0.9); g.restore();
  for (const [x, y] of [[1250, 206], [1332, 188], [1384, 160], [1288, 146], [1440, 210], [1508, 205], [1490, 128]]) ring(x, y, 2.6);
  // Tail rails and dorsal block.
  fill([[1285, 100], [1590, 80], [1590, 110], [1300, 118]], rescue ? P.base : P.light); fill([[1265, 0], [1265, 92], [1562, 92], [1562, 0]], P.roof);
  line([[1330, 70], [1545, 72]], 0.7); line([[1465, 56], [1545, 56]], 0.7); line([[1545, 0], [1545, 86]], 0.7); ring(1468, 36, 7.5, 0.8, rescue ? '#5c1013' : '#8a5a50'); ring(1470, 0, 9, 3); ring(1470, 0, 3, 1.5);
  pill(1512, 0, 48, 30, 6, undefined, INK, 2.4); pill(1500, 0, 16, 18, 1.5, '#2c2e30'); for (const [x, y] of [[1440, 40], [1440, 34], [1520, 48], [1520, 40], [1545, 80]]) dot(x, y, 1.4);
  pill(1300, 111, 26, 11, 5, '#c9cbcd'); pill(1300, 111, 9, 6, 1, '#222');
  wearIn(0, 0, 1960, 782, 150);

  // MARK: from the side: (reference pixels of the flank).
  function wearIn(x, y, w, h, n) { g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); wear(x, y, w, h, n); g.restore(); }
  g.save(); g.beginPath(); g.rect(0, SIDE, SHEET, BELOW - SIDE - 4); g.clip();
  g.setTransform(1.0274, 0, 0, 1.0274, 14.2, SIDE - 373.3);
  // Upper shell, down to the belt.
  const belt = [[230, 606], [590, 586], [830, 572], [1060, 566], [1400, 560]], low = [[230, 634], [590, 611], [830, 592], [1060, 585], [1240, 575], [1400, 560]];
  fill([[200, 370], [1900, 370], [1900, 556], ...[...low].reverse()], P.base);
  if (!rescue) fill([...belt, ...[...low].reverse()], P.lower);
  line(belt, 1.2); line(low, 1); line([[592, 586], [592, 611]], 0.8);
  fill([[680, 574], [755, 484], [1300, 448], [1236, 540], [1000, 530], [730, 568]], P.light, 0.9);
  fill([[985, 536], [1004, 521], [1330, 514], [1330, 540]], P.stripe); if (rescue) fill([[985, 536], [1004, 524], [1235, 514], [1235, 530]], P.dark);
  rivets([[664, 566], [744, 478]], 8); line([[905, 474], [905, 540]], 0.7); line([[1060, 465], [1066, 522]], 0.7); line([[755, 484], [742, 456]], 0.8); pill(866, 536, 24, 4, 2, '#242527');
  line([...(rescue ? [] : [[300, 588]]), [560, 506], [600, 496], [640, 478], [700, 473], [745, 470]], 0.8); pill(702, 474, 40, 4, 1.5); ring(733, 480, 5.5, 1.4); dot(733, 480, 2.4); pill(296, 586, 6, 14, 1.5);
  line([[268, 588], [288, 598], [520, 588]], 0.7); rivets([[320, 592], [660, 572]], 10);
  // Lower flank.
  line([[787, 596], [787, 668]], 1); line([[985, 590], [1066, 668]], 1.2); line([[1100, 586], [1100, 654]], 1); line([[290, 692], [610, 716], [760, 724]], 1); line([[1368, 586], [1368, 612]], 1);
  for (const x of [410, 557]) pill(x, 680, 4, 14, 1); rivets([[442, 663], [548, 663]], 6); rivets([[442, 626], [548, 626]], 6);
  for (const [x0, y0] of [[430, 645], [1160, 624]]) { pill(x0 + 58, y0, 128, 34, 16, undefined, INK, 0.8); pill(x0 + 16, y0, 20, 12, 1.5, '#2e3032'); pill(x0 + 14, y0, 9, 6, 1, '#8a8c8e'); pill(x0 + 1, y0, 2.4, 6, 0.5, '#8ff2ff', null); pill(x0 + 34, y0, 7, 16, 1, '#d3a432', null); for (let i = 0; i < 3; i++) line([[x0 + 31, y0 - 2 + i * 5], [x0 + 37, y0 - 7 + i * 5]], 1.6, '#1c1c1c'); }
  pill(700, 700, 24, 24, 12, undefined, INK, 1.2); pill(615, 708, 44, 6, 1, '#2c1010'); pill(618, 706, 36, 3, 1, '#ff3a30', null);
  fill([[985, 644], [998, 644], [998, 656], [985, 656]], '#b98232'); line([[987, 655], [996, 645]], 1.6, '#ddd');
  fill([[1368, 668], [1610, 654], [1570, 696], [1355, 698]], P.light); line([[1390, 640], [1330, 745]], 1.1); line([[1610, 640], [1545, 720]], 1.1); rivets([[1394, 645], [1338, 742]], 12); ring(1378, 705, 9, 1.6, '#8c4038'); pill(1530, 673, 30, 2, 0.5, '#c0463a', null);
  for (const x of [1367, 1507]) pill(x, 733, 7, 12, 1);
  g.restore();
  wearIn(0, SIDE + 2, 1960, BELOW - SIDE - 6, 90);

  // MARK: from below: (reference pixel along, pixels off the centre line).
  g.save(); g.beginPath(); g.rect(0, BELOW, SHEET, SHEET - BELOW); g.clip();
  g.setTransform(1.559, 0, 0, 1.559, -518.4, BELOW);
  fill([[486, 0], [486, 38], [640, 38], [640, 0]], P.lower); fill([[640, 0], [640, 38], [1000, 38], [1030, 60], [1300, 60], [1300, 0]], rescue ? P.belly : P.light); line([[640, 38], [640, 0]]);
  line([[545, 70], [548, 142], [555, 148], [700, 184], [660, 90]], 0.9); rivets([[550, 74], [553, 144], [698, 180]], 6); fill([[556, 128], [564, 131], [560, 136]], P.dark); fill([[650, 155], [657, 158], [651, 163]], P.dark);
  line([[690, 110], [775, 112], [800, 90], [800, 76]], 0.8); rivets([[694, 108], [773, 109], [797, 88]], 6); line([[690, 58], [690, 185]], 0.9);
  line([[850, 230], [1030, 230]], 0.8); line([[1240, 222], [1385, 222]], 0.9); line([[1110, 200], [1110, 270]], 0.6);
  pill(765, 18, 70, 2, 0.8); pill(964, 33, 9, 4, 2, '#ddd'); pill(743, 33, 9, 4, 2, '#ddd');
  // Armour plates: gutters, screws, access panels.
  fill([[640, 38], [640, 58], [690, 60], [775, 50], [860, 50], [1000, 50], [1000, 38]], P.dark); fill([[720, 184], [735, 200], [690, 118], [655, 90], [664, 88]], '#2c2d2f');
  for (const p of [[[735, 184], [840, 184], [870, 205], [1035, 205]], [[690, 122], [776, 122], [806, 98], [985, 98], [985, 60]], [[1030, 92], [1240, 92]], [[1240, 60], [1240, 205]], [[1250, 176], [1380, 176], [1396, 150], [1396, 60]], [[1320, 60], [1320, 120], [1396, 120]]]) line(p, 2.4, 'rgba(14,15,17,0.7)');
  for (const p of [[[740, 178], [838, 178], [868, 199]], [[694, 128], [778, 128], [808, 104], [980, 104]], [[1254, 170], [1376, 170], [1390, 148], [1390, 64]]]) rivets(p, 6);
  for (const [x, y, w, h] of [[785, 146, 60, 28], [1345, 82, 38, 34], [1345, 30, 52, 30], [1290, 162, 70, 8], [950, 72, 80, 10], [820, 72, 60, 10], [1300, 200, 110, 26], [960, 190, 110, 20]]) pill(x, y, w, h, 2, undefined, INK, 1.1);
  for (const [x, y] of [[700, 176], [830, 176], [980, 108], [1250, 66], [1390, 66], [1250, 168], [870, 72], [905, 72], [1262, 190], [1340, 190], [910, 196], [1012, 196]]) { dot(x, y, 2.2, '#1f2022'); dot(x, y, 0.9, '#8d8f91'); }
  // Wing underside.
  if (rescue) { fill([[1040, 285], [1150, 296], [1190, 340], [1345, 520], [1358, 508], [1160, 285]], P.base); fill([[1442, 498], [1478, 496], [1514, 250], [1480, 255]], P.base); } else fill([[1475, 460], [1480, 458], [1510, 262], [1502, 262]], P.stripe);
  if (!rescue) fill([[1450, 480], [1475, 460], [1502, 262], [1488, 262]], P.dark);
  line([[1290, 410], [1470, 380]], 0.9); line([[1440, 480], [1476, 262]], 0.9); line([[1228, 305], [1424, 316]], 0.6); line([[1228, 272], [1228, 320]], 0.7); line([[1424, 316], [1480, 324]], 0.7);
  ring(1358, 420, 9.5); ring(1328, 352, 12.5); pill(1422, 478, 14, 3, 1); for (const x of [1318, 1332, 1422, 1448]) pill(x, 397, 2.4, 8, 0.6); pill(1345, 266, 150, 2.6, 1);
  for (const [x, y] of [[1340, 312], [1412, 318], [1270, 270], [1420, 268], [1400, 440]]) dot(x, y, 1.3);
  rivets([[1300, 440], [1400, 480]], 7); rivets([[1240, 300], [1410, 300]], 9);
  g.restore();
  wearIn(0, BELOW, 1960, SHEET - BELOW, 120);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Stencils and dash faces, one 512 px atlas: [x, y, w, h] in pixels. */
const DECALS = {
  reg: [0, 0, 256, 40], intake: [0, 44, 256, 40], clear: [0, 88, 256, 36], warning: [0, 128, 150, 60], serial: [160, 128, 140, 50], keep: [0, 192, 200, 30], tri: [320, 0, 120, 120], cross: [320, 124, 160, 160],
  hazard: [0, 230, 300, 34], redhaz: [0, 270, 300, 30], mfdA: [0, 310, 160, 110], mfdB: [170, 310, 160, 110], keys: [340, 310, 160, 110], cargo: [0, 430, 300, 60], caution: [310, 430, 90, 70], green: [420, 430, 60, 76],
};
function decalSheet(THREE, rescue) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  const pale = rescue ? '#3a1416' : '#c9cbcc';
  const text = (t, x, y, size, color, max = 250) => { g.fillStyle = color; g.font = `700 ${size}px "Liberation Sans Narrow", "Arial Narrow", Arial, sans-serif`; g.fillText(t, x, y, max); };
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  text('OS-0813-PX', 4, 32, 36, rescue ? '#2a0c0e' : '#c9cbcc');
  text('◄ DANGER INTAKE', 4, 74, 30, '#b9bbbc'); text('STAND CLEAR', 30, 116, 32, pale);
  g.strokeStyle = '#6a6c6e'; g.lineWidth = 3; g.strokeRect(6, 132, 138, 26); text('WARNING', 24, 153, 22, '#6a6c6e', 110); text('HOT EXHAUST', 14, 182, 20, '#6a6c6e', 125);
  text('SERIAL No 2413', 162, 146, 18, '#2e3032', 135); text('ASSEMBLY No 0826', 162, 168, 18, '#2e3032', 135); text('KEEP CLEAR', 30, 216, 28, '#b9bbbc', 160);
  g.fillStyle = rescue ? '#7b7d7f' : '#c4c6c7'; g.beginPath(); g.moveTo(342, 28); g.lineTo(420, 28); g.lineTo(381, 94); g.fill();
  text('DANGER', 346, 22, 18, pale, 70); g.save(); g.translate(424, 34); g.rotate(2.08); text('DANGER', 0, 0, 18, pale, 70); g.restore(); g.save(); g.translate(368, 100); g.rotate(-2.08); text('DANGER', 0, 0, 18, pale, 70); g.restore();
  g.strokeStyle = '#6d7173'; g.lineWidth = 9; g.beginPath(); g.roundRect(326, 130, 148, 148, 18); g.stroke(); rect(382, 150, 36, 108, '#6d7173'); rect(346, 186, 108, 36, '#6d7173');
  for (const [y, h, a, b] of [[230, 34, '#1d1e20', '#d3a432'], [270, 30, '#d8d8d6', '#b3272a']]) { rect(0, y, 300, h, a); g.save(); g.beginPath(); g.rect(0, y, 300, h); g.clip(); g.fillStyle = b; for (let i = -1; i < 11; i++) { g.beginPath(); g.moveTo(i * 30, y + h); g.lineTo(i * 30 + 15, y + h); g.lineTo(i * 30 + 15 + h, y); g.lineTo(i * 30 + h, y); g.fill(); } g.restore(); }
  for (const [x0, hue] of [[0, '#7fe6ff'], [170, '#ffb469']]) {
    rect(x0, 310, 160, 110, '#06151b'); g.strokeStyle = hue; g.fillStyle = hue; g.lineWidth = 2; g.strokeRect(x0 + 6, 316, 148, 98); g.fillRect(x0 + 10, 320, 60, 7);
    if (x0) { g.beginPath(); g.arc(x0 + 56, 372, 30, 0, 7); g.moveTo(x0 + 76, 372); g.arc(x0 + 56, 372, 20, 0, 7); g.moveTo(x0 + 26, 372); g.lineTo(x0 + 86, 372); g.stroke(); for (let i = 0; i < 6; i++) g.fillRect(x0 + 102, 338 + i * 11, 14 + ((i * 29) % 30), 6); }
    else { g.beginPath(); g.moveTo(14, 380); for (let i = 0; i < 12; i++) g.lineTo(20 + i * 10, 372 - ((i * 37) % 32)); g.stroke(); for (let i = 0; i < 9; i++) g.fillRect(16 + i * 14, 408 - ((i * 23) % 22), 9, (i * 23) % 22 + 2); }
  }
  rect(340, 310, 160, 110, '#24272a'); for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) rect(348 + i * 21, 318 + j * 25, 15, 16, (i * 3 + j * 5) % 7 === 0 ? '#e2582a' : (i + j) % 4 ? '#565b60' : '#c9cdd0');
  text(rescue ? 'PATIENT' : 'CARGO', 30, 480, 58, '#a32328', 240);
  text('CAUTION', 314, 450, 20, '#c9cbcc', 80); g.fillStyle = '#c9cbcc'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(314 + i * 14, 484); g.lineTo(322 + i * 14, 484); g.lineTo(330 + i * 14, 462); g.lineTo(322 + i * 14, 462); g.fill(); }
  rect(420, 430, 60, 76, '#0e3a1c'); rect(425, 435, 50, 66, '#39c66a'); rect(444, 450, 12, 36, '#eafff0'); rect(432, 462, 36, 12, '#eafff0');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// MARK: - The ship

/** The C8R Pisces Rescue: the same ship in its rescue fit. */
export const buildC8RPisces = (THREE) => buildC8Pisces(THREE, { rescue: true });

export function buildC8Pisces(THREE, { rescue = false } = {}) {
  const P = rescue ? PAINT.c8r : PAINT.c8;
  const panels = panelTexture(THREE), decals = decalSheet(THREE, rescue);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const hex = (c) => new THREE.Color(c);
  const M = {
    hull: mat('Hull', 0xffffff, { map: hullSheet(THREE, P, rescue), metalness: 0.22, roughness: 0.44 }),
    roof: mat('Roof', hex(P.roof), { metalness: 0.22, roughness: 0.44 }),
    accent: mat('Accent', hex(rescue ? P.dark : P.base), { metalness: 0.3, roughness: 0.45 }),
    accent2: mat('Skin', hex(P.base), { metalness: 0.22, roughness: 0.44 }),
    lower: mat('Lower', hex(P.lower), { metalness: 0.25, roughness: 0.46 }),
    stern: mat('Stern', hex(rescue ? '#5a5c5e' : '#626466'), { metalness: 0.25, roughness: 0.48 }),
    sternPale: mat('SternPanel', hex(rescue ? '#7c7e80' : '#8c8e90'), { metalness: 0.25, roughness: 0.48 }),
    frame: mat('Frame', hex(rescue ? '#35373a' : '#404244'), { metalness: 0.35, roughness: 0.45 }),
    light: mat('Light', hex(rescue ? '#bfbfbd' : '#7c7e80'), { metalness: 0.3, roughness: 0.42 }),
    belly: mat('Belly', hex(P.belly), { map: panels, metalness: 0.35, roughness: 0.5 }),
    pale: mat('Pale', hex(rescue ? '#747678' : '#8d8f91'), { map: panels, metalness: 0.35, roughness: 0.48 }),
    dark: mat('Dark', 0x2b2d2f, { map: panels, metalness: 0.35, roughness: 0.55 }),
    slat: mat('Slat', 0x2a231e, { metalness: 0.4, roughness: 0.6 }),
    black: mat('Black', 0x141517, { metalness: 0.4, roughness: 0.6 }),
    steel: mat('Steel', 0x94979b, { metalness: 0.85, roughness: 0.34 }),
    edge: mat('Edge', 0x5c5f62, { metalness: 0.5, roughness: 0.42 }),
    wall: mat('Wall', rescue ? 0x9da0a1 : 0x34383d, { map: panels, metalness: 0.1, roughness: 0.6 }),
    trim: mat('Trim', rescue ? 0x8d9294 : 0x8d1f22, { metalness: 0.2, roughness: 0.45 }),
    floor: mat('Floor', rescue ? 0x7b7e80 : 0x2e3134, { map: panels, metalness: 0.4, roughness: 0.5 }),
    seat: mat('Seat', rescue ? 0x3a2426 : 0x26282b, { roughness: 0.8, metalness: 0.05 }),
    red: mat('RedPart', 0xa3262a, { roughness: 0.5, metalness: 0.15 }),
    yellow: mat('YellowPart', 0xc39024, { roughness: 0.5, metalness: 0.2 }),
    glass: mat('Glass', rescue ? 0x2c0a0d : 0x0e2226, { metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.56 }),
    decal: mat('Decal', 0xffffff, { map: decals, metalness: 0.05, roughness: 0.6, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    screen: mat('Screen', 0xffffff, { map: decals, emissive: 0xffffff, emissiveMap: decals, emissiveIntensity: 0.9, roughness: 0.3 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xe8f6ff, emissiveIntensity: 1.6 }),
    amber: mat('Amber', 0xffc56a, { emissive: 0xffa21f, emissiveIntensity: 1.1 }),
    cyan: mat('Strip', 0xbdf3ff, { emissive: 0x7fe4ff, emissiveIntensity: 1.3 }),
    glow: mat('EngineGlow', 0x59c8f4, { emissive: 0x2aa6ef, emissiveIntensity: 1.6 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };
  const root = new THREE.Group();
  root.name = rescue ? 'AnvilC8RPiscesRescue' : 'AnvilC8Pisces';
  const { soup, shell, skin: plainSkin, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');
  const flip = (p, s) => p.map(([x, ...rest]) => [x * s, ...rest]);
  /** Skin whose long edges carry a thin chamfer, so that they catch the light. */
  const skin = (rings, material, { chamfer = 0, ...options } = {}) => plainSkin(!chamfer ? rings : rings.map((ring) => ring.flatMap((p, i) => {
    const n = ring.length;
    return [ring[(i + n - 1) % n], ring[(i + 1) % n]].map((q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1, k = Math.min(chamfer, l * 0.3) / l;
      return p.map((v, j) => v + (q[j] - v) * k);
    });
  })), material, options);
  /** Ring moved toward its middle by a share k, and by dz. */
  const shrink = (ring, k, dz = 0) => { const m = [0, 1, 2].map((i) => ring.reduce((a, p) => a + p[i], 0) / ring.length); return ring.map((p) => [p[0] + (m[0] - p[0]) * k, p[1] + (m[1] - p[1]) * k, p[2] + dz]); };
  const area = (p) => p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0);
  /** Flat outline with holes laid on a surface: at(u, v) → [x, y, z]; `depth` is the vector to the back face. */
  const sheet = (outline, holes, at, depth, material, options = {}) => {
    const turn = (p, sign) => (Math.sign(area(p)) === sign ? p : [...p].reverse());
    const loops = [turn(outline, 1), ...holes.map((h) => turn(h, -1))], pts = loops.flat(), tris = [];
    const front = pts.map(([u, v]) => at(u, v)), back = front.map((p) => p.map((c, i) => c + depth[i]));
    for (let [a, b, c] of THREE.ShapeUtils.triangulateShape(loops[0].map((p) => new THREE.Vector2(...p)), loops.slice(1).map((h) => h.map((p) => new THREE.Vector2(...p))))) {
      if (area([pts[a], pts[b], pts[c]]) < 0) [b, c] = [c, b];
      tris.push([front[a], front[b], front[c]], [back[a], back[c], back[b]]);
    }
    let o = 0;
    for (const l of loops) { l.forEach((_, i) => { const a = o + i, b = o + ((i + 1) % l.length); tris.push([front[a], back[b], front[b]], [front[a], back[a], back[b]]); }); o += l.length; }
    const volume = tris.reduce((s, [a, b, c]) => s + a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]), 0);
    if (volume < 0) for (const t of tris) t.reverse();
    return soup(tris, material, options.name, options.parent, options.crease ?? 25);
  };
  /** Group whose Z leaves the surface at p along n, and whose X follows `dir`. */
  const place = (p, n, dir, parent = root) => {
    const z = new THREE.Vector3(...n).normalize(), x = new THREE.Vector3(...dir);
    x.addScaledVector(z, -x.dot(z)).normalize();
    const g = group('', ...p, parent);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return g;
  };
  const targets = [];
  const solid = (m) => { targets.push(m); return m; };
  const ray = new THREE.Raycaster();
  /** Where a ray meets the hull: a group standing on that face. */
  const hit = (from, dir, x) => {
    root.updateMatrixWorld(true);
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize());
    const h = ray.intersectObjects(targets, false)[0];
    if (!h) { console.log(`rien sous ${from}`); return group('', 0, 0, 0); }
    const g = place(h.point.toArray(), h.face.normal.clone().transformDirection(h.object.matrixWorld).toArray(), x);
    if (h.object.parent !== root) h.object.parent.attach(g);
    return g;
  };
  // Spots given in pixels of the reference views: along the ship, then off its centre line.
  const topAt = (px, off, dir = [0, 0, -1]) => hit([off / 100, 9, (938 - px) / 100], [0, -1, 0], dir);
  const bellyAt = (px, off, dir = [0, 0, -1]) => hit([off / 96.2, -9, (977 - px) / 96.2], [0, 1, 0], dir);
  const flankAt = (s, px, py) => hit([9 * s, 0.29 - (py - 540) / 146, 0.03 - (px - 960) / 146], [-s, 0, 0], [0, 0, -s]);
  const marks = [];
  const decal = (g, id, w, x = 0, y = 0, material = M.decal, lift = 0.012) => {
    const [, , pw, ph] = DECALS[id];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * ph) / pw), material);
    m.position.set(x, y, lift);
    g.add(m);
    marks.push({ m, w, h: (w * ph) / pw, rect: DECALS[id], material });
    return m;
  };
  const bolt = (g, x, y, r = 0.02, material = M.black) => cylinder(r, 0.025, x, y, 0, material, 'z', { parent: g, segments: 6 });
  const bolts = (g, points, r, material) => points.forEach(([x, y]) => bolt(g, x, y, r, material));
  /** Latch in its dark recess. */
  const latch = (g, w = 0.2, h = 0.12) => { box(w, h, 0.02, 0, 0, 0.002, M.black, { parent: g }); box(w * 0.5, h * 0.66, 0.03, -w * 0.12, 0, 0.012, M.edge, { parent: g }); box(w * 0.16, h * 0.3, 0.04, w * 0.24, 0, 0.012, M.steel, { parent: g }); };
  /** Grab handle. */
  const handle = (g, w, material = M.edge) => { box(w, 0.025, 0.02, 0, 0, 0.05, material, { parent: g }); for (const s of [-1, 1]) box(0.03, 0.03, 0.06, (s * w) / 2, 0, 0.02, material, { parent: g }); };
  /** Manoeuvring thruster: oval well, ball nozzle, hazard plate. */
  const thruster = (g, r = 0.15) => {
    const oval = Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * 2 * Math.PI, c = Math.cos(t); return [c * r * 1.3 + Math.sign(c) * r * 0.36, Math.sin(t) * r * 1.3]; });
    const at = (k, z) => oval.map(([x, y]) => [x * k, y * k, z]);
    const m = skin([at(1, -0.05), at(1, 0.012), at(0.94, 0.025), at(0.88, 0.02), at(0.84, -0.01)], M.black, { parent: g, crease: 30 }); m.userData.maxEdge = 9;
    lathe([[r * 1.05, -0.02], [r * 1.02, 0.05], [r * 0.86, 0.075], [r * 0.76, 0.06], [r * 0.7, 0.0]], -r * 0.3, 0, 0, M.dark, 'z', { parent: g, segments: 20 });
    lathe([[r * 0.72, 0.0], [r * 0.6, 0.05], [r * 0.52, 0.055], [r * 0.46, 0.02]], -r * 0.3, 0, 0, M.steel, 'z', { parent: g, segments: 18 });
    lathe([[r * 0.34, 0.01], [r * 0.3, 0.05], [0, 0.055]], -r * 0.3, 0, 0, M.edge, 'z', { parent: g, segments: 12 });
    const p = box(r * 0.42, r * 1.3, 0.02, r * 1.12, 0, 0.022, M.black, { parent: g }); p.userData.crease = 20;
    decal(g, 'hazard', r * 1.0, r * 1.12, 0, M.decal, 0.036).rotation.z = Math.PI / 2;
  };
  /** Slot thruster in the flank. */
  const slot = (g, w = 0.42) => {
    const ov = (a, b, z) => Array.from({ length: 20 }, (_, i) => { const t = (i / 20) * 2 * Math.PI, c = Math.cos(t); return [c * b + Math.sign(c) * (a - b), Math.sin(t) * b, z]; });
    skin([ov(w / 2, 0.09, -0.04), ov(w / 2, 0.09, 0.02), ov(w / 2 - 0.012, 0.078, 0.03), ov(w / 2 - 0.025, 0.066, 0.02), ov(w / 2 - 0.03, 0.06, -0.03)], M.edge, { parent: g, crease: 30 });
    box(w * 0.72, 0.075, 0.05, 0.02, 0, 0.005, M.black, { parent: g }); for (let i = 0; i < 6; i++) box(0.016, 0.07, 0.03, -w * 0.28 + i * w * 0.115, 0, 0.03, M.dark, { parent: g });
  };
  const vent = (g, w, h, n, material = M.black, blade = M.dark) => { box(w, h, 0.02, 0, 0, 0, material, { parent: g }); for (let i = 0; i < n; i++) box((w / n) * 0.42, h * 0.84, 0.03, -w / 2 + (w * (i + 0.5)) / n, 0, 0.014, blade, { parent: g, turn: [0, 0.5, 0] }); };

  // MARK: Side pods: belt, sloped side, shoulder; their aft end is cut slantwise.
  const podAt = {
    5.13: [0.98, 0.07, 1.42, 0.08, 1.58, -0.03, 1.61, -0.15], 4.6: [1.03, 0.25, 1.53, 0.23, 1.81, 0.02, 1.85, -0.12], 3.9: [1.12, 0.45, 1.70, 0.42, 2.05, 0.05, 2.09, -0.09], 3.2: [1.2, 0.64, 1.88, 0.58, 2.28, 0.08, 2.32, -0.06],
    2.4: [1.3, 0.83, 2.08, 0.76, 2.55, 0.11, 2.58, -0.03], 1.65: [1.42, 0.94, 2.23, 0.86, 2.73, 0.14, 2.76, -0.01], 0: [1.68, 1.05, 2.42, 0.96, 2.82, 0.2, 2.86, 0.03], [-1.9]: [1.92, 1.14, 2.58, 1.04, 2.88, 0.26, 2.9, 0.08],
  };
  const podRing = (z, v, cut) => {
    const [bx, by, cx, cy, dx, dy, ex, ey] = v, q = (x, y) => (cut ? [x, y, -1.77 - clamp((y - 0.38) / 0.71) * 0.37 - clamp((2.62 - x) / 0.75) * 0.4] : [x, y, z]);
    const k = [0.16, 0.07]; // rounded shoulder
    return [q(bx, ey), q(bx, by - 0.05), q(bx + 0.05, by), q(bx + 0.12, by - 0.003), q(cx - k[0], cy + 0.018), q(cx - k[1], cy + 0.002), q(cx, cy - 0.045), q(cx + (dx - cx) * 0.12, cy + (dy - cy) * 0.12), q(cx + (dx - cx) * 0.94, cy + (dy - cy) * 0.94), q(dx, dy), q(ex, (dy + ey) / 2), q(ex, ey)];
  };
  both((s) => {
    const stations = Object.keys(podAt).map(Number).sort((a, b) => b - a), rings = stations.map((z) => flip(podRing(z, podAt[z]), s));
    const last = flip(podRing(-2.3, [1.95, 1.15, 2.6, 1.06, 2.88, 0.3, 2.9, 0.12], true), s);
    solid(skin([shrink(rings[0], 0.03), ...rings.map((r, i) => (i ? r : shrink(r, 0, -0.03))), last], M.hull, { name: `Pod${side(s)}`, crease: 15, caps: [true, false] }));
    // Aft end: raised rim, then the dark triangular well under it.
    skin([shrink(last, 0.0, 0.0), shrink(last, 0.05, 0.0), shrink(last, 0.06, 0.1)], M.accent, { crease: 24, caps: [false, false] }); skin([shrink(last, 0.045, 0.02), shrink(last, 0.3, 0.12)], M.black, { caps: [false, true] });
    // Three-sided gusset from the pod's end down to the wing, with a sunk middle.
    { const T = [2.56, 1.06, -2.1], B = [2.885, 0.33, -1.76], R = [2.7, 0.5, -2.66], m = rescue ? M.roof : M.accent, tri = [[0, 0], [1, 0], [0, 1]], hole = [[0.17, 0.17], [0.62, 0.17], [0.17, 0.62]];
      const at = (d) => (u, v) => [(T[0] + (B[0] - T[0]) * u + (R[0] - T[0]) * v - d) * s, T[1] + (B[1] - T[1]) * u + (R[1] - T[1]) * v - d * 0.3, T[2] + (B[2] - T[2]) * u + (R[2] - T[2]) * v];
      tri.forEach((p, i) => { const j = (i + 1) % 3; solid(sheet([p, tri[j], hole[j], hole[i]], [], at(0), [-0.06 * s, -0.02, 0], m, { name: 'Gusset', crease: 20 })); }); sheet(hole, [], at(0.05), [-0.02 * s, 0, 0], rescue ? m : M.dark); }
    // Lip over the intake and its small upper vent.
    prism(flip([[0.96, 0.11], [1.44, 0.12], [1.62, -0.05], [1.66, -0.16], [1.58, -0.16], [1.4, 0.055], [1.02, 0.045], [1.02, -0.16], [0.96, -0.16]], s), 5.02, 5.24, rescue ? M.roof : M.accent, { bevel: 0.02 });
    box(0.46, 0.17, 0.06, 1.24 * s, -0.05, 5.06, M.black); for (let i = 0; i < 13; i++) box(0.012, 0.15, 0.09, (1.02 + i * 0.034) * s, -0.045, 5.1, M.edge, { turn: [0, 0, 0.35 * s] });
    prism(flip([[1.4, 0.03], [1.58, -0.12], [1.46, -0.12]], s), 5.1, 5.16, M.red, { bevel: 0.005 });
  });

  // MARK: Lower flanks: dark, rounded under, open at the front on the intakes.
  const inner = curve([[5.1, 0.97], [3.3, 1.02], [2.2, 1.3], [0.9, 1.62], [-5.6, 1.62]]);
  const doorZ = curve([[-1.4, -4.2], [-1.33, -4.25], [-0.7, -5.15], [-0.5, -5.3], [0.18, -5.8], [0.62, -5.98], [1, -6.05]]); // slope of the stern
  const flank = (z, ex, ey, gx, gy, hx, hy, cut) => {
    const i = inner(z), w = (x, y) => [x, y, cut ? cut(x, y) : z];
    return [w(i, ey), w(ex, ey), w(gx, (ey + gy) / 2), w(gx, gy + 0.12), w(gx - 0.035, gy), w(hx + 0.09, hy + 0.05), w(hx, hy), w(i, hy)];
  };
  both((s) => {
    const front = flank(5, 1.62, -0.15, 1.66, -0.6, 1.5, -0.78, (x, y) => 5.06 + (y + 0.15) * 0.5);
    const rings = [front, flank(4.3, 1.94, -0.11, 1.98, -0.62, 1.68, -0.81), flank(3.2, 2.32, -0.06, 2.36, -0.62, 2.02, -0.86), flank(1.65, 2.77, -0.01, 2.82, -0.6, 2.45, -0.92), flank(0, 2.87, 0.03, 2.87, -0.6, 2.52, -0.95), flank(-2.1, 2.82, 0.08, 2.82, -0.62, 2.5, -1.0),
      flank(-4.2, 2.66, 0.2, 2.7, -0.68, 2.3, -1.26), flank(-5, 2.52, 0.24, 2.6, -0.62, 2.15, -1.2, (x, y) => doorZ(y) + 0.1 + (x - 1.6) * 0.32)].map((r) => flip(r, s));
    const lip = shrink(rings[0], 0.02, 0.03);
    solid(skin([shrink(rings[0], 0.09, 0.03), lip, ...rings], M.hull, { name: `Flank${side(s)}`, crease: 18, caps: [false, true] }));
    skin([shrink(rings[0], 0.1, 0.035), shrink(rings[0], 0.13, -0.05), shrink(rings[0], 0.16, -0.5)], M.black, { crease: 20, caps: [false, true] });
    // Intake frame and slats.
    skin([shrink(rings[0], -0.012, -0.05), shrink(rings[0], -0.012, 0.045), shrink(rings[0], 0.1, 0.045), shrink(rings[0], 0.14, -0.06)], rescue ? M.roof : M.pale, { crease: 25, caps: [false, false] });
    for (let i = 0; i < 6; i++) { const y = -0.24 - i * 0.082, z = 4.93 + (y + 0.15) * 0.5; box(0.5, 0.018, 0.16, 1.32 * s, y, z - 0.03, M.slat, { turn: [0.35, 0, 0] }); box(0.4, 0.012, 0.03, 1.32 * s, y + 0.02, z + 0.08, M.dark); for (const x of [1.09, 1.55]) box(0.04, 0.045, 0.06, x * s, y, z + 0.05, M.edge); }
  });

  // MARK: Wings: strake along the belt, inner panel, folding tip; the brace below.
  const wingY = (x, z) => { const lead = 0.25 - 0.2 * (x - 3.04), trail = 0.49 - 0.258 * (x - 2.83); return lead + (trail - lead) * clamp((-1.9 - z) / 3.4); };
  const thick = (x, z) => (0.12 - 0.05 * clamp((x - 2.8) / 2.3)) * (1 - 0.62 * clamp((-3.4 - z) / 1.9));
  const lead = [[3.1, -1.5], [3.17, -1.9], [3.38, -2.17]];
  const hingeA = [4.12, -2.77], hingeB = [4.04, -5.09];
  const wingTop = (x, z) => wingY(x, z) + thick(x, z), wingLow = (x, z) => wingY(x, z) - thick(x, z);
  both((s) => {
    const S = (f) => (x, z) => f(Math.abs(x), z);
    const inboard = [[2.3, -5.36], [2.5, -1.5], ...lead, hingeA, hingeB, [2.5, -5.4]];
    solid(shell(flip(inboard, s), S(wingTop), S(wingLow), M.hull, { name: `Wing${side(s)}`, cell: 0.42, round: 0.04, crease: 30 }));
    solid(skin([[1.72, 2.73, 0.13, 0.08], [1.4, 2.78, 0.17, 0.07], [0.9, 2.84, 0.215, 0.07], [0, 2.92, 0.265, 0.09], [-0.8, 3.0, 0.3, 0.1], [-1.5, 3.1, 0.335, 0.11], [-1.72, 3.14, 0.34, 0.12]].map(([z, x, t, b]) => { const m = (t + b) / 2, h = (t - b) / 2;
      return flip([[x - 0.45, t], [x - 0.13, t], [x - 0.05, t - h * 0.3], [x, m], [x - 0.02, b + h * 0.4], [x - 0.1, b], [x - 0.45, b]], s).map(([a, y]) => [a, y, z]); }), M.accent2, { name: 'Strake', crease: 50 }));
    const yA = wingY(...hingeA), yB = wingY(...hingeB), top = 0.055;
    const tip = group(`WingTip_${side(s)}`, (hingeA[0] + hingeB[0]) / 2 * s, (yA + yB) / 2 + top, (hingeA[1] + hingeB[1]) / 2);
    const axis = new THREE.Vector3((hingeA[0] - hingeB[0]) * s, yA - yB, hingeA[1] - hingeB[1]).normalize();
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    tip.updateMatrixWorld(true);
    const m = shell(flip([[hingeA[0] + 0.012, hingeA[1] - 0.01], [5.1, -3.55], [5.11, -3.62], [4.97, -4.9], [4.93, -4.93], [hingeB[0] + 0.012, hingeB[1] + 0.01]], s), S(wingTop), S(wingLow), M.hull, { cell: 0.42, round: 0.04, crease: 30 });
    tip.attach(m); solid(m);
    const put = (o) => { tip.attach(o); return o; };
    put(bar([5.03 * s, wingY(5.03, -3.5), -3.46], [5.09 * s, wingY(5.1, -3.6), -3.54], 0.02, 0.05, M.navWhite));
    put(bar([4.96 * s, wingY(4.95, -4.9), -4.87], [4.9 * s, wingY(4.9, -4.9), -4.94], 0.03, 0.03, M.navRed));
    // Hinge barrels under the fold, and flap actuators above.
    for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.2, x = hingeA[0] + (hingeB[0] - hingeA[0]) * t, z = hingeA[1] + (hingeB[1] - hingeA[1]) * t; cylinder(0.055, 0.3, (x - 0.03) * s, wingY(x, z) - 0.05, z, i % 2 ? M.dark : M.black, 'z', { segments: 10 }); }
    const act = (x, z, l) => { const g = place([x * s, wingTop(x, z) + 0.01, z], [0.2 * s, 1, 0], [0, 0.03, -1]); box(l, 0.08, 0.05, 0, 0, 0.02, M.dark, { parent: g }); box(l * 0.7, 0.04, 0.05, 0, 0, 0.04, rescue ? M.edge : M.light, { parent: g }); return g; };
    act(3.72, -4.5, 0.46);
    bar([2.66 * s, wingTop(2.66, -3.9) + 0.015, -3.75], [2.56 * s, wingTop(2.56, -5.2) + 0.015, -5.2], 0.05, 0.03, M.accent);
    box(0.05, 0.03, 0.12, 2.72 * s, wingTop(2.72, -5.2) + 0.02, -5.22, M.navRed);
    // Fairing at the root's aft corner.
    skin([[-4.3, 0], [-5.45, 0.02], [-5.75, -0.02]].map(([z, d]) => flip([[2.3, 0.62 + d], [2.52, 0.6 + d], [2.66, 0.46 + d], [2.66, 0.32 + d], [2.3, 0.2]], s).map(([x, y]) => [x, y, z])), rescue ? M.roof : M.accent, { chamfer: 0.02 });
    // Brace: a broad plate from the belly, bent up to the wing.
    const plate = [[2.5, -0.5, -1.1, -4.82, 0.1], [2.9, -0.51, -1.75, -4.78, 0.1], [3.72, -0.43, -3.2, -4.62, 0.08], [3.92, -0.36, -3.5, -4.56, 0.07], [4.02, -0.08, -3.45, -4.52, 0.06], [4.03, 0.1, -3.35, -4.5, 0.05]];
    solid(skin(plate.map(([x, y, a, b, t], i) => {
      const up = clamp((i - 2.4) / 1.6); // the section turns with the bend
      const p = (dz, dt) => [(x + dt * t * up) * s, y - dt * t * (1 - up * 0.9), dz];
      return [p(a, -0.15), p(a, 0.15), p(a - 0.16, 1), p(b + 0.1, 1), p(b, 0.6), p(b, -0.6), p(b + 0.1, -1), p(a - 0.16, -1)];
    }), M.lower, { name: `Brace${side(s)}`, crease: 28 }));
    // Missile on its rail.
    box(0.05, 0.09, 0.5, 3.12 * s, 0.05, -2.62, M.dark); const y = -0.06;
    cylinder(0.045, 0.72, 3.12 * s, y, -2.6, M.light, 'z', { segments: 12 }); lathe([[0.045, 0], [0.03, 0.06], [0, 0.075]], 3.12 * s, y, -2.24, M.steel, 'z', { segments: 12 });
    for (const z of [-2.32, -2.58, -2.84]) cylinder(0.048, 0.03, 3.12 * s, y, z, M.dark, 'z', { segments: 12 }); for (const a of [0.8, 2.36]) box(0.2, 0.008, 0.12, 3.12 * s, y, -2.9, M.edge, { turn: [0, 0, a] });
  });

  // MARK: Engine nacelles: the lower deck behind the pods, ending on the six-sided nozzles.
  const nozzleZ = (x, y) => -5.72 - 0.34 * (y - 0.1) - 0.09 * (2.4 - x);
  const nozzle = [[0.99, 0.72], [1.13, 0.89], [2.16, 0.71], [2.46, 0.39], [2.3, 0.12], [1.54, 0.1]];
  both((s) => {
    const at = (p, z) => flip(p.map(([x, y]) => [x, y, z]), s), end = flip(nozzle.map(([x, y]) => [x, y, nozzleZ(x, y)]), s);
    solid(skin([at([[0.94, 0.62], [1.5, 0.62], [2.42, 0.42], [2.6, 0.3], [2.5, 0.05], [1.62, 0.0]], -1.9), at([[0.94, 0.78], [1.5, 0.76], [2.4, 0.56], [2.62, 0.4], [2.5, 0.08], [1.62, 0.02]], -3.6), at([[0.97, 0.85], [1.35, 0.88], [2.32, 0.68], [2.58, 0.42], [2.42, 0.1], [1.6, 0.05]], -5.1), shrink(end, 0, 0.12)], M.hull, { name: `Nacelle${side(s)}`, chamfer: 0.025, crease: 34, caps: [true, false] }));
    skin([shrink(end, 0.02, 0.2), shrink(end, -0.01, 0.13), shrink(end, -0.01, 0.0), shrink(end, 0.06, -0.03), shrink(end, 0.1, 0.0)], M.dark, { chamfer: 0.03, crease: 25, name: 'NozzleRim', caps: [false, false] });
    skin([shrink(end, 0.09, 0.0), shrink(end, 0.3, 0.1), shrink(end, 0.36, 0.1), shrink(end, 0.37, 0.13), shrink(end, 0.5, 0.17), shrink(end, 0.51, 0.2), shrink(end, 0.6, 0.22), shrink(end, 0.61, 0.24), shrink(end, 0.72, 0.26)], M.black, { chamfer: 0.02, crease: 20, caps: [false, true] });
    skin([shrink(end, 0.325, 0.12), shrink(end, 0.325, 0.082), shrink(end, 0.348, 0.082), shrink(end, 0.348, 0.12)], M.cyan, { caps: [false, false] });
    skin([shrink(end, rescue ? 0.44 : 0.67, rescue ? 0.12 : 0.2), shrink(end, 0.72, 0.25)], M.glow, { chamfer: 0.02, name: 'Exhaust' });
    if (!rescue) skin([shrink(end, 0.62, 0.23), shrink(end, 0.62, 0.17), shrink(end, 0.68, 0.17), shrink(end, 0.68, 0.23)], M.lamp, { caps: [false, false] });
    // Bright strip on the upper edge of the rim.
    bar([1.16 * s, 0.9, -6.1], [2.12 * s, 0.725, -5.98], 0.06, 0.035, M.edge); bar([2.18 * s, 0.68, -5.96], [2.46 * s, 0.4, -5.86], 0.05, 0.03, M.edge);
    // Heat vents under the pods' slanted end.
    for (let i = 0; i < 3; i++) bar([1.62 * s, 0.8 - i * 0.03, -2.62 - i * 0.12], [2.25 * s, 0.64 - i * 0.03, -2.42 - i * 0.12], 0.05, 0.05, i ? M.dark : M.light);
  });

  // MARK: Roof: from the canopy to the tail.
  const crown = curve([[3.3, 0.98], [2.7, 1.07], [1.0, 1.22], [0, 1.27], [-2, 1.31], [-3.4, 1.24], [-6.1, 1.0]]);
  const roofX = curve([[2.75, 1.19], [0, 1.62], [-1.0, 1.75], [-2.1, 1.88]]);
  const roofY = (x, z) => crown(z) - clamp((Math.abs(x) - (roofX(z) - 0.27)) / 0.27) * 0.2 - Math.abs(x) * 0.02;
  const roofLine = [[1.17, 2.76], [1.62, 0], [1.75, -1.0], [1.88, -2.1], [1.0, -3.36], [0.94, -4.4]];
  solid(shell([...roofLine, ...flip(roofLine, -1).reverse()], roofY, (x, z) => roofY(x, z) - 0.2, M.hull, { name: 'Roof', cell: 0.33, round: 0.03, crease: 22 }));
  both((s) => {
    // Floor of the groove between roof and pod, and the light band's raised seam.
    skin([[2.7, 1.05, 1.34, 0.72], [0, 1.45, 1.8, 0.9], [-2.0, 1.6, 2.06, 0.95]].map(([z, a, b, y]) => flip([[a, y], [b, y], [b, y - 0.08], [a, y - 0.08]], s).map(([x, h]) => [x, h, z])), M.dark);
    const band = [[2.35, 1.42, 1.62, 0.875], [1.4, 1.6, 1.93, 0.985], [0, 1.78, 2.12, 1.05], [-2.1, 2.02, 2.34, 1.145]];
    skin(band.map(([z, a, b, y]) => flip([[a, y], [b, y - 0.035], [b, y - 0.1], [a, y - 0.1]], s).map(([x, h]) => [x, h, z])), M.light, { name: 'Band', chamfer: 0.012 });
    // Slanted shoulder, from the band to the tail rail, then the rail ending in a blade.
    skin([[2.28, 2.02, -2.0, -2.0, 1.13], [2.2, 1.9, -2.42, -2.12, 1.13], [1.2, 0.93, -3.5, -3.2, 1.1]].map(([a, b, za, zb, y]) => flip([[a, y - 0.03, za], [b, y + 0.02, zb], [b, y - 0.3, zb], [a, y - 0.3, za]], s)), M.light, { chamfer: 0.012 });
    skin([[-3.35, 1.2, 0.86, 1.09, 0.8], [-4.6, 1.06, 0.84, 1.02, 0.8], [-6.1, 0.95, 0.8, 0.94, 0.8], [-6.5, 0.9, 0.78, 0.89, 0.83]].map(([z, a, b, y, l]) => flip([[a, y - 0.05], [a - 0.05, y], [b, y], [b, l], [a, l]], s).map(([x, h]) => [x, h, z])), rescue ? M.roof : M.accent, { name: 'Rail', chamfer: 0.012 });
    // Comb of cooling teeth along the slant.
    for (let i = 0; i < 13; i++) { const t = i / 12; box(0.09, 0.07, 0.035, (1.86 - 0.78 * t) * s, 1.17, -2.28 - 0.95 * t, rescue ? M.roof : M.edge, { turn: [0, 0.75 * s, 0.2 * s] }); }
    const h = topAt(1300, 111 * s); box(0.24, 0.1, 0.02, 0, 0, 0.004, M.pale, { parent: h }); box(0.08, 0.06, 0.035, 0, 0, 0.004, M.black, { parent: h });
  });

  // Dorsal hatch: slanted housing, its rings and dome.
  const house = [[1.42, -0.68], [1.46, -0.76], [1.68, -1.98], [1.0, -2.98], [0.6, -3.3], [0, -3.3]];
  const houseY = (x, z) => crown(z) + 0.045 - Math.max(0, Math.abs(x) - 1.35) * 0.4;
  solid(shell([[0, -0.68], ...house, ...flip(house, -1).reverse().slice(1)], houseY, (x, z) => houseY(x, z) - 0.2, M.roof, { name: 'HatchHousing', cell: 0.4, round: 0.025, crease: 22 }));
  const hy = 1.355;
  const turned = (profile, material, segments = 56) => { const m = lathe(profile, 0, hy, -1.94, material, 'y', { segments }); m.userData.maxEdge = 9; return m; };
  turned([[1.36, -0.12], [1.36, 0.01], [1.31, 0.035], [1.24, 0.035], [1.22, 0.0], [1.22, -0.05]], M.black);
  turned([[1.22, -0.03], [1.16, 0.0], [1.13, 0.012], [1.1, -0.01]], M.dark); turned([[1.105, 0.002], [1.09, 0.006]], M.red); turned([[1.09, -0.01], [1.07, 0.02], [1.02, 0.02], [1.0, -0.01]], M.steel);
  turned([[1.0, -0.02], [0.95, 0.01], [0.9, 0.01], [0.88, -0.015], [0.82, 0.015]], M.dark); turned([[0.82, 0.014], [0.8, 0.03], [0, 0.055]], M.steel);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI; if (Math.abs(Math.cos(a)) < 0.4) continue; box(0.045, 0.03, 0.13, Math.cos(a) * 1.275, hy + 0.035, -1.94 + Math.sin(a) * 1.275, i % 4 ? M.dark : M.edge, { turn: [0, -a, 0] }); }
  both((s) => {
    for (const a of [-0.55, 0.05, 0.65]) box(0.08, 0.05, 0.1, Math.cos(a) * 1.05 * s, hy + 0.02, -1.94 + Math.sin(a) * 1.05, M.edge, { turn: [0, -a * s, 0] });
    box(0.03, 0.025, 0.14, 1.19 * s, hy + 0.012, -1.92, M.cyan);
    const l = topAt(1107, 160 * s); latch(l, 0.42, 0.2); box(0.12, 0.17, 0.1, 0.02, 0, 0.05, M.dark, { parent: l, bevel: 0.02 });
    const h = topAt(983, 126 * s); box(0.22, 0.1, 0.015, 0, 0, 0.004, M.dark, { parent: h }); box(0.13, 0.035, 0.03, 0.02, 0, 0.01, M.edge, { parent: h });
    const p = topAt(815, 77 * s); lathe([[0.1, -0.02], [0.1, 0.02], [0.08, 0.03], [0.062, 0.02], [0.058, -0.01], [0, -0.01]], 0, 0, 0, M.black, 'z', { parent: p, segments: 16 }); lathe([[0.05, 0], [0, 0.012]], 0, 0, 0, M.edge, 'z', { parent: p, segments: 12 });
    const v = topAt(870, 102 * s, [0, 0, -1]); box(0.8, 0.02, 0.02, 0, 0, 0.004, M.black, { parent: v });
    for (const [x, y] of [[1022, 150], [1135, 178], [1250, 110], [1030, 132], [1160, 168]]) bolt(topAt(x, y * s), 0, 0, 0.022, M.edge);
  });

  // Spine: low plate, rails, then the long cover with its pivot.
  const lid = (outline, top, drop, material, options = {}) => solid(shell([...outline, ...flip(outline, -1).reverse()], (x, z) => top(z) - (options.slope?.(Math.abs(x)) ?? 0), (x, z) => top(z) - drop, material, { cell: 0.6, round: 0.02, crease: 22, ...options }));
  lid([[0.32, 2.98], [0.4, 2.6], [0.8, -0.8]], (z) => crown(z) + 0.055, 0.1, M.roof, { name: 'SpinePlate', slope: (x) => clamp((x - 0.28) / 0.3) * 0.02 });
  both((s) => {
    skin([[1.15, 0.36, 0.5, 0.08], [0.95, 0.36, 0.5, 0.115], [0.1, 0.37, 0.52, 0.13]].map(([z, a, b, h]) => flip([[a, crown(z) + h], [b, crown(z) + h], [b + 0.03, crown(z)], [a, crown(z)]], s).map(([x, y]) => [x, y, z])), M.roof, { chamfer: 0.012 });
    skin([[0.22, 0.42, 0.6, 0.12], [-0.1, 0.42, 0.62, 0.16], [-2.0, 0.42, 0.6, 0.175], [-3.2, 0.44, 0.6, 0.2], [-3.38, 0.46, 0.62, 0.05]].map(([z, a, b, h]) => flip([[a, crown(z) + h], [b - 0.05, crown(z) + h], [b + 0.05, crown(z) + h - 0.09], [b + 0.07, crown(z) - 0.03], [a, crown(z) - 0.03]], s).map(([x, y]) => [x, y, z])), M.roof, { name: 'SpineBeam', chamfer: 0.015, crease: 30 });
    for (const [px, w] of [[1078, 0.07], [1220, 0.07]]) { const z = (938 - px) / 100; box(0.24, 0.03, w, 0.56 * s, crown(z) + 0.17, z, M.dark, { turn: [0, 0, -0.35 * s] }); box(0.05, 0.05, w * 0.7, 0.5 * s, crown(z) + 0.185, z, M.edge); }
    for (let i = 0; i < 16; i++) box(0.05, 0.035, 0.034, 0.3 * s, crown(-1.0) + 0.125, -0.26 - i * 0.065, M.black);
    box(0.02, 0.03, 0.9, 0.36 * s, crown(-0.1) + 0.115, 0.35, M.black);
  });
  lid([[0.22, 0.62], [0.32, 0.5], [0.4, -0.2], [0.42, -3.15]], (z) => crown(z) + 0.125, 0.12, M.roof, { name: 'SpineCover' });
  lid([[0.12, 0.5], [0.24, 0.1], [0.24, -1.6]], (z) => crown(z) + 0.145, 0.05, rescue ? M.roof : M.accent, { name: 'SpineInlay' });
  box(0.3, 0.05, 0.05, 0, crown(0) + 0.15, 0.24, M.black); box(0.26, 0.05, 0.22, 0, crown(0) + 0.15, 0.09, M.dark, { bevel: 0.02 });
  { const py = crown(-1.94) + 0.13, L = (p, m) => lathe(p, 0, py, -1.94, m, 'y', { segments: 28 });
    L([[0.36, -0.03], [0.36, 0.02], [0.32, 0.05], [0.27, 0.05], [0.25, 0.02]], rescue ? M.roof : M.accent); L([[0.25, 0.01], [0.23, 0.035], [0.17, 0.035], [0.16, 0.015]], M.dark); L([[0.16, 0.0], [0.15, 0.045], [0, 0.05]], rescue ? M.roof : M.light); box(0.14, 0.04, 0.06, 0, py + 0.05, -1.94, M.black); }
  // Dorsal block of the tail: two shoulders round the actuator well, closed aft.
  const back = (z) => crown(z) + 0.03;
  both((s) => {
    solid(shell(flip([[0.33, -3.3], [0.48, -3.3], [0.82, -3.58], [0.86, -5.95], [0.56, -6.16], [0.33, -6.16]], s), (x, z) => back(z) - clamp((Math.abs(x) - 0.7) / 0.16) * 0.05, (x, z) => back(z) - 0.26, M.hull, { name: 'Dorsal', cell: 0.5, round: 0.025, crease: 24 }));
    bar([0.44 * s, back(-3.5) + 0.03, -3.45], [0.42 * s, back(-5) + 0.02, -5.0], 0.1, 0.05, M.accent); bar([0.62 * s, back(-3.7) + 0.02, -3.6], [0.72 * s, back(-5.4) + 0.015, -5.45], 0.09, 0.05, M.accent); bar([0.64 * s, back(-3.9) + 0.05, -3.85], [0.71 * s, back(-5.3) + 0.045, -5.3], 0.03, 0.02, M.black);
    bar([0.34 * s, back(-3.8) + 0.01, -3.7], [0.34 * s, back(-4.9) + 0.01, -4.95], 0.06, 0.08, M.light);
  });
  solid(shell([[0.35, -5.0], [0.35, -6.16], [-0.35, -6.16], [-0.35, -5.0]], (x, z) => back(z), (x, z) => back(z) - 0.26, M.hull, { cell: 0.6, round: 0.02 }));
  box(0.7, 0.05, 1.8, 0, 1.0, -4.15, M.black, { turn: [-0.08, 0, 0] });
  for (let i = 0; i < 22; i++) if (Math.abs(i - 9) > 1) box(0.56, 0.03, 0.022, 0, 1.12 - i * 0.004, -3.62 - i * 0.055, M.dark);
  box(0.36, 0.13, 0.3, 0, 1.24, -3.42, M.light, { bevel: 0.03 }); box(0.12, 0.17, 0.34, 0, 1.25, -3.42, M.edge, { bevel: 0.03 }); cylinder(0.075, 0.42, 0, 1.24, -3.62, M.light, 'x', { segments: 14 }); cylinder(0.035, 0.46, 0, 1.24, -3.62, M.black, 'x', { segments: 10 });
  for (const s of [-1, 1]) bar([0.11 * s, 1.24, -3.62], [0.09 * s, 1.16, -4.15], 0.05, 0.08, M.light); box(0.24, 0.12, 0.8, 0, 1.13, -4.55, M.dark, { bevel: 0.03, turn: [-0.06, 0, 0] }); box(0.12, 0.03, 0.62, 0, 1.195, -4.55, M.edge, { turn: [-0.06, 0, 0] });

  // MARK: Canopy: windshield and pierced side frames, both see-through.
  const railX = curve([[5.5, 0.56], [3.97, 0.8], [3.15, 0.93]]), railY = curve([[5.5, 0.05], [3.97, 0.85], [3.15, 0.99]]);
  const sillX = curve([[5.5, 0.6], [5.15, 0.96], [3.97, 1.12], [3.15, 1.21]]), sillY = curve([[5.5, -0.03], [5.15, 0.0], [3.97, 0.4], [3.15, 0.66]]);
  const screenAt = (u, z) => [u * railX(z), railY(z) - 0.03 * u * u + 0.03, z];
  const paneX = curve([[5.4, 0.89], [3.3, 0.93]]);
  const pane = [[-paneX(5.4), 5.4], [paneX(5.4), 5.4], [paneX(3.97), 3.97], [0.93, 3.36], [0.86, 3.28], [-0.86, 3.28], [-0.93, 3.36], [-paneX(3.97), 3.97]];
  sheet([[-1, 5.5], [1, 5.5], [1, 3.97], [1, 3.15], [-1, 3.15], [-1, 3.97]], [pane], screenAt, [0, -0.05, -0.02], M.frame, { name: 'WindshieldFrame' });
  sheet(pane.map(([u, z]) => [u * 1.01, z]), [], (u, z) => { const p = screenAt(u, z); return [p[0], p[1] - 0.025, p[2]]; }, [0, -0.012, 0], M.glass, { name: 'Windshield' });
  both((s) => {
    const at = (z, t) => [(railX(z) + (sillX(z) - railX(z)) * t) * s, railY(z) + (sillY(z) - railY(z)) * t, z];
    const w1 = [[5.0, 0.5], [3.98, 0.22], [3.94, 0.26], [3.94, 0.72], [3.98, 0.76]], w2 = [[3.86, 0.2], [3.5, 0.15], [3.45, 0.2], [3.58, 0.55], [3.83, 0.7], [3.86, 0.68]];
    solid(sheet([[5.5, 0], [3.97, 0], [3.15, 0], [3.15, 1], [3.97, 1], [5.15, 1], [5.5, 1]], [w1, w2], at, [-0.05 * s, -0.03, 0], M.frame, { name: 'CanopySide' }));
    for (const w of [w1, w2]) sheet(w, [], (z, t) => { const p = at(z, t); return [p[0] - 0.03 * s, p[1] - 0.015, z]; }, [-0.012 * s, 0, 0], M.glass);
    // Bright rail along the post, and window trims.
    for (const w of [w1, w2]) w.forEach((p, i) => { const q = w[(i + 1) % w.length]; if (Math.hypot((p[0] - q[0]), (p[1] - q[1])) > 0.12) bar(at(...p), at(...q), 0.02, 0.016, M.edge); });
    bar([railX(5.45) * s, railY(5.45) + 0.02, 5.45], [railX(3.97) * s, railY(3.97) + 0.02, 3.97], 0.05, 0.03, M.edge); bar([railX(3.97) * s, railY(3.97) + 0.02, 3.97], [railX(3.18) * s, railY(3.18) + 0.02, 3.18], 0.05, 0.03, M.edge);
    // Buttress behind the side windows.
    sheet([[3.46, 0.12], [3.24, 0.08], [3.24, 0.6], [3.5, 0.78]], [], (z, t) => { const p = at(z, t); return [p[0] + 0.03 * s, p[1] + 0.02, z]; }, [-0.04 * s, -0.03, 0], M.edge);
    // Step from the canopy to the roof.
  });
  { const st = [[3.16, 0.93, 1.02, 1.21, 0.66], [2.95, 0.94, 1.06, 1.22, 0.74], [2.7, 0.93, 1.09, 1.21, 0.84]];
    const ring = ([z, a, y, b, l], d) => { const h = [[0, y], [a, y - 0.02], [b, l], [b, l - 0.25]]; return [...h, ...flip(h, -1).slice(1).reverse()].map(([x, v]) => [x * (1 - d), v - d, z]); };
    skin(st.map((v) => [...ring(v, 0), ...ring(v, 0.05).reverse()]), M.frame, { name: 'CanopyStep', caps: [false, false], crease: 25 }); }
  both((s) => { for (const y of [0.86, 0.94]) { const g = place([y * s, 1.075, 2.86], [0, 1, 0.12], [0, 0, -1]); box(0.08, 0.045, 0.03, 0, 0, 0.01, M.black, { parent: g }); } });
  if (rescue) {
    // Light bar and search lamps.
    box(1.02, 0.05, 0.2, 0, 1.1, 3.02, M.black, { bevel: 0.02 }); box(0.3, 0.14, 0.2, 0, 1.17, 3.02, M.dark, { bevel: 0.05 });
    both((s) => { cylinder(0.075, 0.36, 0.34 * s, 1.17, 3.02, M.steel, 'x', { segments: 16 }); cylinder(0.078, 0.05, 0.52 * s, 1.17, 3.02, M.black, 'x', { segments: 14 }); box(0.32, 0.02, 0.05, 0.34 * s, 1.17, 3.09, M.lamp); box(0.07, 0.1, 0.12, 0.44 * s, 1.11, 3.02, M.dark);
      const g = place([1.07 * s, 0.94, 2.86], [0.75 * s, 0.8, 0.55], [0, 0, -1]); lathe([[0.1, -0.03], [0.1, 0.02], [0.085, 0.035]], 0, 0, 0, M.edge, 'z', { parent: g, segments: 16 }); lathe([[0.085, 0.03], [0, 0.045]], 0, 0, 0, M.lamp, 'z', { parent: g, segments: 14 }); });
  } else { bar([-0.37, 1.1, 3.04], [0.37, 1.1, 3.04], 0.07, 0.03, M.light); both((s) => bar([0.37 * s, 1.1, 3.04], [0.4 * s, 1.08, 2.86], 0.06, 0.04, M.light)); }

  // MARK: Nose: brow, equipment drum, chin; the guns stand on each side of it.
  slab([[5.49, 0.05], [5.64, -0.04], [5.67, -0.12], [5.62, -0.17], [5.0, -0.17], [5.0, -0.02]], -0.6, 0.6, M.frame, { bevel: 0.03, name: 'Brow' });
  slab([[5.5, -0.15], [5.5, -0.52], [5.2, -0.8], [4.6, -1.06], [3.6, -1.2], [3.6, -0.2]], -0.55, 0.55, M.belly, { bevel: 0.03, name: 'Nose' });
  cylinder(0.155, 0.88, 0, -0.29, 5.52, M.pale, 'x', { segments: 24, bevel: 0.02 });
  both((s) => {
    box(0.075, 0.42, 0.13, 0.4 * s, -0.33, 5.6, M.frame, { bevel: 0.02 }); cylinder(0.17, 0.035, 0.46 * s, -0.29, 5.52, M.edge, 'x', { segments: 20 }); box(0.06, 0.12, 0.05, 0.4 * s, -0.42, 5.67, M.edge);
    slab([[5.58, -0.12], [5.6, -0.55], [5.36, -0.8], [5.1, -0.78], [5.1, -0.12]], 0.5 * s, 0.59 * s, M.frame, { bevel: 0.015 }); box(0.05, 0.16, 0.05, 0.545 * s, -0.42, 5.61, M.black); cylinder(0.055, 0.06, 0.545 * s, -0.62, 5.52, M.edge, 'x', { segments: 14 }); cylinder(0.025, 0.07, 0.545 * s, -0.62, 5.52, M.black, 'x', { segments: 10 });
    // Gun bay between nose and intake.
    slab([[4.95, -0.08], [4.9, -0.72], [4.6, -0.8], [4.6, 0.0]], 0.55 * s, 0.99 * s, M.pale, { bevel: 0.02 }); slab([[5.3, -0.56], [5.3, -0.64], [4.8, -0.74], [4.8, -0.6]], 0.56 * s, 0.98 * s, M.frame, { bevel: 0.02 }); bar([0.58 * s, -0.5, 5.36], [0.98 * s, -0.55, 5.16], 0.05, 0.035, M.light);
    const gun = group('', 0.805 * s, -0.3, 5.2); gun.scale.set(1.25, 1.4, 1);
    cylinder(0.055, 0.1, 0, 0.1, -0.02, M.steel, 'y', { parent: gun, segments: 12 }); box(0.12, 0.13, 0.42, 0, 0.0, -0.02, M.dark, { parent: gun, bevel: 0.03 }); box(0.16, 0.07, 0.26, 0, 0.03, 0.02, M.edge, { parent: gun, bevel: 0.02 }); box(0.09, 0.09, 0.2, 0, -0.08, -0.05, M.black, { parent: gun, bevel: 0.02 });
    cylinder(0.062, 0.05, 0, 0.0, -0.1, M.red, 'z', { parent: gun, segments: 14 }); cylinder(0.055, 0.12, 0, 0.0, 0.24, M.steel, 'z', { parent: gun, segments: 14 });
    for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + (k * 2 * Math.PI) / 3; cylinder(0.02, 0.96, Math.cos(a) * 0.03, 0.01 + Math.sin(a) * 0.03, 0.78, M.steel, 'z', { parent: gun, segments: 8 }); }
    for (const [z, r, l] of [[0.42, 0.058, 0.09], [0.62, 0.052, 0.05], [0.9, 0.05, 0.04], [1.24, 0.045, 0.05]]) cylinder(r, l, 0, 0.01, z, z > 1.2 ? M.black : M.edge, 'z', { parent: gun, segments: 12 });
    box(0.05, 0.06, 0.5, 0, -0.075, 0.3, M.dark, { parent: gun }); box(0.03, 0.03, 0.16, 0, -0.085, 0.62, M.edge, { parent: gun }); for (let k = 0; k < 3; k++) box(0.07, 0.02, 0.05, 0, 0.065, 0.36 + k * 0.08, M.black, { parent: gun });
    // Tow eye under the chin.
    lathe([[0.055, -0.02], [0.07, 0], [0.055, 0.02], [0.03, 0.02], [0.03, -0.02], [0.055, -0.02]], 0.5 * s, -0.73, 5.18, M.steel, 'x', { segments: 14 });
    // Shelf under the intakes.
    skin([[5.0, 0.55, 0.98, -0.76, -0.82], [4.62, 0.55, 1.5, -0.8, -0.93], [3.3, 0.5, 2.0, -0.85, -1.02], [1.8, 0.5, 2.4, -0.9, -1.08], [-0.6, 0.5, 2.46, -0.94, -1.08]].map(([z, a, b, y, l]) => flip([[a, y], [b, y], [b, (y + l) / 2], [b - 0.09, l], [a, l]], s).map(([x, h]) => [x, h, z])), M.hull, { name: 'Shelf', chamfer: 0.012 });
    bar([1.0 * s, -0.79, 4.98], [1.5 * s, -0.83, 4.68], 0.05, 0.04, M.light);
  });
  prism([[-0.34, -0.5], [0.34, -0.5], [0.3, -0.84], [-0.3, -0.84]], 5.0, 5.34, M.pale, { bevel: 0.03 }); box(0.3, 0.06, 0.06, 0, -0.46, 5.62, M.light); for (const x of [-0.08, 0.08]) box(0.03, 0.03, 0.03, x, -0.46, 5.655, M.black);
  box(0.34, 0.1, 0.06, 0, -0.66, 5.36, M.black, { turn: [0.5, 0, 0] }); box(0.24, 0.035, 0.05, 0, -0.68, 5.39, rescue ? M.black : M.lamp, { turn: [0.5, 0, 0] }); both((s) => { box(0.06, 0.1, 0.05, 0.24 * s, -0.56, 5.44, M.edge, { turn: [0.5, 0, 0] }); bolt(place([0.24 * s, -0.79, 5.25], [0, -0.7, 0.7], [1, 0, 0]), 0, 0, 0.03, M.edge); });

  // MARK: Belly: keel, armour plates, side flaps, gear bays.
  solid(slab([[4.9, -0.9], [4.55, -1.1], [3.9, -1.26], [2.95, -1.47], [-0.6, -1.47], [-0.6, -1.0], [4.4, -0.85]], -0.38, 0.38, M.pale, { bevel: 0.05, name: 'Keel' }));
  slab([[4.75, -1.0], [4.5, -1.12], [3.3, -1.42], [3.2, -1.38], [3.2, -1.0]], -0.32, 0.32, M.belly, { bevel: 0.03 }); box(0.5, 0.05, 0.05, 0, -1.4, 3.5, M.light); box(0.46, 0.03, 0.12, 0, -1.44, 3.24, M.black);
  solid(shell([[0.4, -0.35], [0.7, -0.75], [0.74, -2.7], [0.52, -3.0], [-0.52, -3.0], [-0.74, -2.7], [-0.7, -0.75], [-0.4, -0.35]], -1.0, -1.5, M.pale, { name: 'KeelBox', cell: 1, round: 0.05 }));
  solid(shell([[0.6, -2.95], [0.6, -4.2], [-0.6, -4.2], [-0.6, -2.95]], -1.1, -1.38, M.belly, { cell: 1, round: 0.04 }));
  { const g = place([0, -1.505, -1.58], [0, -1, 0], [0, 0, -1]);
    const oct = [[-0.98, 0.18], [-0.8, 0.34], [0.8, 0.34], [0.98, 0.18], [0.98, -0.18], [0.8, -0.34], [-0.8, -0.34], [-0.98, -0.18]]; for (const [k, z, m] of [[1, 0.012, M.dark], [0.94, 0.02, M.pale]]) prism(oct.map(([x, y]) => [x * k, y * k]), -0.02, z, m, { parent: g, bevel: 0.01 });
    box(1.62, 0.36, 0.02, 0, 0, 0.022, M.dark, { parent: g }); for (const x of [-0.6, 0, 0.6]) { box(0.3, 0.32, 0.02, x, 0, 0.032, M.black, { parent: g }); for (let i = 0; i < 7; i++) box(0.018, 0.3, 0.05, x - 0.12 + i * 0.04, 0, 0.034, M.edge, { parent: g }); }
    for (const x of [-0.3, 0.3]) { box(0.16, 0.08, 0.05, x, 0, 0.03, M.edge, { parent: g }); box(0.06, 0.1, 0.06, x, 0, 0.03, M.black, { parent: g }); } for (const s of [-1, 1]) { box(0.62, 0.035, 0.02, 0.1, 0.5 * s, -0.01, M.cyan, { parent: g }); box(1.3, 0.03, 0.03, 0.05, 0.62 * s, -0.01, M.edge, { parent: g }); }
    const p = place([0, -1.475, 1.15], [0, -1, 0], [0, 0, -1]); box(2.7, 0.42, 0.02, 0, 0, 0, M.edge, { parent: p, bevel: 0.01 }); box(2.6, 0.34, 0.02, 0, 0, 0.008, M.belly, { parent: p, bevel: 0.01 }); box(0.46, 0.2, 0.03, -1.0, 0, 0.012, M.dark, { parent: p }); latch(place([0, -1.5, 0.18], [0, -1, 0], [0, 0, -1]), 0.26, 0.16); bolts(p, [[-1.24, 0.13], [-1.24, -0.13], [1.24, 0.13], [1.24, -0.13], [0.7, 0.13], [0.7, -0.13]], 0.02, M.black); }
  both((s) => {
    // Front grille plate, slanted, then the armour down the belly, open at the gear bays.
    const plate = (pts, low, material, o = {}) => solid(shell(flip(pts, s), -1.0, low, material, { cell: 1.2, round: 0.05, ...o }));
    plate([[0.4, 3.4], [1.0, 3.34], [2.0, 2.62], [2.12, 1.62], [0.4, 1.62]], (x, z) => -1.3 + clamp((z - 2.5) / 1.1) * 0.1, M.hull, { name: 'BellyFore', cell: 0.5 });
    plate([[0.4, 1.62], [1.66, 1.62], [1.66, -0.62], [0.4, -0.62]], -1.3, M.hull); plate([[0.7, -0.62], [2.2, -0.62], [2.2, -2.72], [0.7, -2.72]], -1.3, M.hull); plate([[0.6, -2.72], [1.66, -2.72], [1.66, -4.22], [0.6, -4.22]], -1.3, M.hull); plate([[1.66, 1.86], [2.2, 1.86], [2.2, 1.6], [1.66, 1.6]], -1.3, M.belly);
    { const a = [1.02 * s, -1.12, 3.36], b = [1.98 * s, -1.12, 2.66]; const g = place(a.map((v, i) => (v + b[i]) / 2), [0.59 * s, 0, 0.81], [0.81, 0, -0.59 * s]); box(1.12, 0.17, 0.03, 0, -0.02, 0, M.black, { parent: g }); for (let i = 0; i < 14; i++) box(0.022, 0.15, 0.05, -0.52 + i * 0.08, -0.02, 0.015, i > 6 && i < 9 ? M.yellow : M.dark, { parent: g, turn: [0, 0.3, 0.2] }); box(1.2, 0.03, 0.09, 0, 0.09, 0.02, M.light, { parent: g }); box(1.2, 0.03, 0.08, 0, -0.13, 0.015, M.pale, { parent: g }); }
    { const g = place([0.72 * s, -1.12, 3.4], [0, 0, 1], [1, 0, 0]); vent(g, 0.5, 0.15, 7, M.black, M.edge); }
    // Dark skirting between the plates.
    for (const [x0, z0, x1, z1] of [[0.5, 1.6, 0.5, -0.5], [0.62, -2.8, 0.62, -4.1]]) bar([x0 * s, -1.31, z0], [x1 * s, -1.31, z1], 0.1, 0.05, M.dark);
    for (const [px, off, w, l] of [[700, 90, 0.4, 0.55], [775, 88, 0.4, 0.6]]) { const g = bellyAt(px, off * s); box(l, w, 0.03, 0, 0, 0.002, M.pale, { parent: g, bevel: 0.012 }); bolts(g, [[l * 0.4, w * 0.38], [-l * 0.4, w * 0.38], [l * 0.4, -w * 0.38], [-l * 0.4, -w * 0.38]].map(([a, b]) => [a, b]), 0.02, M.black); }
    { const g = bellyAt(850, 134 * s); prism([[-0.55, 0.12], [-0.42, 0.28], [0.5, 0.28], [0.5, -0.28], [-0.42, -0.28], [-0.55, -0.12]], -0.03, 0.015, M.pale, { parent: g, bevel: 0.012 }); thruster(bellyAt(847, 134 * s), 0.13); }
    for (let k = 0; k < 2; k++) { const g = place([1.25 * s, -1.31, 0.42 - k * 0.62], [0, -1, 0], [0, 0, -1]); prism([[-0.4, -0.42 * s], [0.0, -0.42 * s], [0.3, 0.42 * s], [-0.02, 0.42 * s]].map(([x, y]) => [x + k * 0.1, y]), -0.02, 0.025, M.pale, { parent: g, bevel: 0.012 }); for (const x of [-0.24, -0.06]) bolt(g, x, -0.34 * s, 0.022, M.black); }
    { const g = bellyAt(1290, 132 * s); box(0.72, 0.44, 0.03, 0.0, 0, 0, M.pale, { parent: g, bevel: 0.012 }); const t = place([1.37 * s, -1.32, -3.25], [0, -1, 0], [0, 0, 1]); thruster(t, 0.13); }
    // Red-lit grid.
    { const g = place([0.92 * s, -1.305, -3.75], [0, -1, 0], [0, 0, -1]); box(0.4, 0.42, 0.03, 0, 0, 0, M.dark, { parent: g, bevel: 0.01 }); box(0.3, 0.32, 0.02, 0, 0, 0.012, M.black, { parent: g }); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if ((i * 7 + j * 3) % 4) box(0.045, 0.048, 0.02, -0.11 + i * 0.056, -0.12 + j * 0.06, 0.02, M.red, { parent: g }); }
    box(0.42, 0.1, 0.1, 1.05 * s, -1.33, -4.12, M.pale, { bevel: 0.02 });
    for (const [px, off] of [[660, 60], [700, 180], [700, 60], [800, 180], [905, 85], [1000, 85], [1250, 95], [1370, 150], [1250, 150], [1370, 95]]) bolt(bellyAt(px, off * s), 0, 0, 0.022, M.black);
    // Three wrapped flaps.
    for (const [z0, z1] of [[-0.68, -1.12], [-1.2, -1.62], [-1.7, -2.56]]) {
      const lean = 0.34; // the upper edges stand further aft
      const pts = [[2.88, -0.7], [2.9, -0.78], [2.42, -1.34], [1.02, -1.37], [1.02, -1.28], [2.38, -1.24], [2.74, -0.8]];
      const at = (z, k = 0) => { const m = [2.2, -1.1]; return flip(pts.map(([x, y]) => [x + (m[0] - x) * k, y + (m[1] - y) * k * 0.3, z - (y + 1.3) * lean * (x > 2 ? 1 : 0)]), s); };
      solid(skin([at(z0, 0.02), at(z0 - 0.03), at(z1 + 0.03), at(z1, 0.02)], M.lower, { name: 'Flap', crease: 26 }));
      const mid = (z0 + z1) / 2, l = z0 - z1; box(0.03, 0.09, l * 0.8, 2.885 * s, -0.735, mid - 0.2, M.light, { turn: [0, 0, 0.0] });
      const g = place([1.7 * s, -1.362, mid], [0, -1, 0], [0, 0, -1]); box(l * 0.78, 1.18, 0.02, 0, 0, 0.0, M.pale, { parent: g }); bolts(g, [[l * 0.32, 0.5], [-l * 0.32, 0.5], [l * 0.32, -0.5], [-l * 0.32, -0.5]], 0.022, M.black); box(l * 0.4, 0.03, 0.02, 0, -0.44 * s, 0.012, M.dark, { parent: g });
    }
    // Hatch on the flank above the front leg.
    { const g = group('', 2.63 * s, -0.8, 0.5); slab([[0.86, 0.12], [0.8, 0.17], [-0.8, 0.13], [-0.84, 0.08], [-0.84, -0.2], [0.86, -0.18]], 0.02 * s, 0.16 * s, M.lower, { parent: g, bevel: 0.03 }); box(0.06, 0.035, 1.56, 0.12 * s, 0.155, 0.02, M.light, { parent: g, turn: [0.025, 0, 0] }); for (const z of [0.62, -0.5]) box(0.03, 0.03, 0.42, 0.175 * s, 0.07, z, M.edge, { parent: g }); }
    // Gear bay linings.
    for (const z of [0.5, -3.47]) box(0.5, 0.03, z > 0 ? 2.1 : 1.45, 1.93 * s, z > 0 ? -1.1 : -1.12, z, M.black);
  });

  // MARK: Landing gear: four legs with long wedge skids. Stored = as built.
  const GROUND = -2.08, PIVOT = -0.78;
  const leg = (parent, x, z) => {
    const g = group('', x, 0, z, parent), L = PIVOT - GROUND;
    cylinder(0.085, 0.62, 0, -0.33, 0, M.edge, 'y', { parent: g, segments: 14 }); cylinder(0.055, 0.5, 0, -0.75, 0, M.steel, 'y', { parent: g, segments: 12 }); cylinder(0.1, 0.05, 0, -0.62, 0, M.dark, 'y', { parent: g, segments: 14 });
    slab([[0.09, -0.86], [0.13, -1.0], [0.1, -1.14], [-0.1, -1.14], [-0.13, -1.0], [-0.09, -0.86]], -0.09, 0.09, M.dark, { parent: g, bevel: 0.02 }); cylinder(0.05, 0.24, 0, -1.04, 0, M.steel, 'x', { parent: g, segments: 12 });
    slab([[0.52, -L], [0.52, -L + 0.05], [0.3, -L + 0.15], [0.14, -L + 0.23], [-0.14, -L + 0.23], [-0.3, -L + 0.15], [-0.52, -L + 0.05], [-0.52, -L]], -0.15, 0.15, M.dark, { parent: g, bevel: 0.025 });
    for (const s of [-1, 1]) { slab([[0.46, -L + 0.02], [0.46, -L + 0.06], [0.24, -L + 0.13], [-0.24, -L + 0.13], [-0.46, -L + 0.06], [-0.46, -L + 0.02]], 0.14 * s, 0.175 * s, M.edge, { parent: g, bevel: 0.01 }); box(0.09, 0.11, 0.09, 0, -L + 0.17, 0.27 * s, M.edge, { parent: g }); bar([0, -0.9, 0.05 * s], [0, -L + 0.17, 0.27 * s], 0.05, 0.05, M.steel, { parent: g }); for (const z of [-0.33, 0, 0.33]) cylinder(0.018, 0.02, 0.18 * s, -L + 0.07, z, M.black, 'x', { parent: g, segments: 6 }); }
    bar([0, -0.12, -0.02], [0, -0.55, -0.13], 0.05, 0.05, M.dark, { parent: g }); box(0.13, 0.1, 0.03, 0, -0.98, 0.13, M.yellow, { parent: g });
    return g;
  };
  { const f = group('Gear_F', 0, PIVOT, 1.05); leg(f, 1.93, 0); leg(f, -1.93, 0); f.rotation.x = Math.PI / 2; }
  both((s) => { const f = group(`Gear_${side(s)}`, 1.93 * s, PIVOT, -4.0); leg(f, 0, 0); f.rotation.x = -Math.PI / 2; });
  both((s) => { for (const [name, a, b] of [['F', 1.58, -0.62], ['A', -2.74, -4.22]]) { const d = group(`GearDoor_${name}${side(s)}`, 2.2 * s, -1.3, (a + b) / 2), l = a - b - 0.02; box(0.52, 0.05, l, -0.27 * s, 0.025, 0, M.belly, { parent: d, bevel: 0.015 }); box(0.36, 0.02, l * 0.8, -0.27 * s, -0.005, 0, M.pale, { parent: d }); for (const z of [-0.36, 0.36]) box(0.07, 0.04, 0.1, -0.03 * s, 0.0, z * l, M.dark, { parent: d }); } });

  // MARK: Stern: the frame round the door, then the door itself.
  const P0 = [-4.25, -1.33];
  const sternAt = (d = 0) => (x, y) => [x, y, doorZ(y) - d];
  const octagon = (k = 0) => [[0.94 + k * 0.4, 0.62 + k], [1.5 + k, -0.03 + k * 0.4], [1.5 + k, -0.5], [1.5 + k, -0.7], [1.5 + k, -1.33]];
  const loop = (h) => [...h, ...flip(h, -1).reverse()];
/** Outline cut where the stern's slope breaks, so that every piece is flat. */
  const banded = (p) => { const cut = (q, limit, below) => q.flatMap((a, i) => { const b = q[(i + 1) % q.length], ia = below ? a[1] <= limit + 1e-9 : a[1] >= limit - 1e-9, ib = below ? b[1] <= limit + 1e-9 : b[1] >= limit - 1e-9; const o = ia ? [a] : []; if (ia !== ib) o.push([a[0] + ((b[0] - a[0]) * (limit - a[1])) / (b[1] - a[1]), limit]); return o; });
    const levels = [9, 0.18, -0.5, -0.7, -9]; return levels.slice(1).map((lo, i) => cut(cut(p, levels[i], true), lo, false)).filter((q) => q.length > 2 && Math.abs(area(q)) > 1e-5); };
  const plates = (p, at, depth, m, o) => banded(p).forEach((q) => sheet(q, [], at, depth, m, o));
  /** Border between two outlines of the same count. */
  const border = (outer, inner, at, depth, m, o) => outer.forEach((a, i) => { const j = (i + 1) % outer.length; plates([a, outer[j], inner[j], inner[i]], at, depth, m, o); });
  border(loop(octagon(0.13)), loop(octagon(0)), sternAt(0.06), [0, 0, 0.3], M.stern, { name: 'DoorFrame', crease: 20 });
  both((s) => {
    // Pale strip down each corner of the stern.
    { const p = [0.12, -0.5, -0.7, -1.28].map((y) => [1.79 * s, y, doorZ(y) - 0.07]); for (let i = 0; i < 3; i++) bar(p[i], p[i + 1], 0.07, 0.05, M.light); }
    // Stacked ribs beside the door, corner panels with their latch.
    for (let i = 0; i < 3; i++) { const x = (1.66 + i * 0.045) * s, d = 0.03 - i * 0.02; for (const [a, b] of [[0.0, -0.5], [-0.5, -0.7], [-0.7, -1.2]]) bar([x, a, doorZ(a) - d], [x, b, doorZ(b) - d], 0.03, 0.05, i % 2 ? M.dark : M.edge); }
    const corner = flip([[1.8, 0.06], [2.36, 0.08], [2.02, -0.7], [1.98, -1.02], [1.8, -1.02]], s); plates(corner, sternAt(0.0), [0, 0, 0.35], M.stern, { crease: 20 });
    plates(flip([[1.87, 0.0], [2.24, 0.0], [2.0, -0.58], [1.87, -0.62]], s), sternAt(0.035), [0, 0, 0.05], M.sternPale, { crease: 20 });
    const q = place([1.96 * s, -0.42, doorZ(-0.42) - 0.045], [0, 0.6, -0.8].map((v) => -v).map((v, i) => (i === 1 ? -0.6 : i === 2 ? -0.8 : 0)), [-1, 0, 0]); box(0.12, 0.2, 0.03, 0, 0, 0.0, M.black, { parent: q }); box(0.06, 0.13, 0.05, 0, 0.0, 0.01, M.steel, { parent: q });
    bar([1.83 * s, 0.06, doorZ(0.06) - 0.05], [2.26 * s, 0.06, doorZ(0.06) - 0.05], 0.05, 0.03, M.yellow);
    box(0.36, 0.1, 0.12, 1.72 * s, -1.29, -4.3, M.light, { bevel: 0.02 }); box(0.07, 0.03, 0.03, 1.58 * s, -1.25, -4.42, M.navRed); box(0.4, 0.1, 0.14, 2.06 * s, -1.24, -4.2, M.light, { bevel: 0.02 });
    // Upper corner blocks at the end of the rails.
    prism(flip([[0.52, 1.02], [0.84, 0.98], [0.98, 0.86], [0.84, 0.74], [0.6, 0.86]], s), -6.2, -5.9, rescue ? M.roof : M.frame, { bevel: 0.03 });
  });
  slab([[-5.7, 0.97], [-6.14, 0.96], [-6.1, 0.61], [-5.7, 0.61]], -0.98, 0.98, M.stern, { bevel: 0.03, name: 'Lintel' });
  prism([[-0.55, 0.98], [0.55, 0.98], [0.42, 0.84], [-0.42, 0.84]], -6.18, -6.1, M.black, { bevel: 0.01 }); for (let i = 0; i < 9; i++) box(0.05, 0.09, 0.05, -0.36 + i * 0.09, 0.9, -6.18, M.edge); box(0.95, 0.035, 0.06, 0, 1.0, -6.17, M.light);
  both((s) => box(0.05, 0.13, 0.03, 0.56 * s, 0.79, -6.13, M.edge));

  const door = group('Ramp', 0, P0[1], P0[0]);
  { const D = (y) => doorZ(y) - P0[0], at = (d) => (x, y) => [x, y - P0[1], D(y) - d], o = { parent: door, crease: 20 };
    const edge = octagon(-0.035).map(([x, y], i) => [x, i === 4 ? -1.31 : y]);
    const skinPart = (pts, d, depth, m) => plates(pts, at(d), [0, 0, depth], m, o);
    // Raised borders and plates make the sunk panels.
    // The slope breaks at y = −0.5 and −0.7: the plate is made of bands between them.
    const band = (hi, lo, half) => { const y = [hi, ...[-0.05].filter((v) => v < hi && v > lo), lo].map((v) => [half(v), v]); return [...y, ...flip(y, -1).reverse()]; };
    const half = curve([[-1.31, 1.465], [-0.05, 1.465], [0.605, 0.915]]);
    skinPart(band(0.605, 0.12, half), 0.05, 0.06, M.stern); skinPart(band(-0.06, -0.72, half), 0.05, 0.06, M.stern); skinPart(band(-0.72, -1.31, half), 0.05, 0.06, M.stern);
    for (const q of [-1, 1]) skinPart(flip([[0.76, 0.12], [half(0.12), 0.12], [half(-0.05), -0.05], [half(-0.06), -0.06], [0.5, -0.06]], q), 0.05, 0.06, M.stern);
    skinPart([[-0.76, 0.12], [0.76, 0.12], [0.5, -0.06], [-0.5, -0.06]], -0.01, 0.03, M.sternPale); bar(at(0.03)(-0.5, -0.05), at(0.03)(0.5, -0.05), 0.05, 0.05, M.light, { parent: door });
    bar(at(0.052)(-1.4, -0.72), at(0.052)(1.4, -0.72), 0.012, 0.012, M.black, { parent: door });
    for (const s of [-1, 1]) {
      // Panels framed by raised borders.
      const up = [[0.58, -0.36], [0.58, -0.62], [1.36, -0.62], [1.36, -0.06], [0.98, -0.06]], low2 = [[0.6, -0.78], [0.6, -1.06], [0.7, -1.14], [0.98, -1.14], [1.06, -1.21], [1.36, -1.21], [1.36, -0.78]];
      const grown = (p, k) => { const m = [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length]; return p.map(([x, y]) => [x + (x - m[0]) * k, y + (y - m[1]) * k]); };
      for (const p of [up, low2]) { border(flip(grown(p, 0.12), s), flip(p, s), at(0.085), [0, 0, 0.05], M.stern, o); skinPart(flip(p, s), 0.053, 0.02, M.sternPale); }
      for (const [x, y] of [[0.64, -0.4], [0.64, -0.57], [1.3, -0.57], [1.3, -0.12], [1.0, -0.12], [0.66, -0.84], [1.3, -0.84], [1.3, -1.15], [0.72, -1.08]]) bolt(place(at(0.056)(x * s, y), [0, -0.55, -0.83], [1, 0, 0], door), 0, 0, 0.016, M.black);
      bar(at(0.075)(0.6 * s, -0.63), at(0.075)(1.34 * s, -0.63), 0.03, 0.03, M.light, { parent: door });
      bar(at(0.09)(0.49 * s, -0.42), at(0.09)(0.49 * s, -0.7), 0.05, 0.06, M.light, { parent: door }); bar(at(0.08)(0.49 * s, -0.74), at(0.08)(0.49 * s, -1.14), 0.05, 0.05, M.edge, { parent: door }); bar(at(0.07)(0.41 * s, -0.8), at(0.07)(0.41 * s, -1.05), 0.03, 0.03, M.black, { parent: door });
      for (const x of [0.7, 1.2]) box(0.12, 0.05, 0.07, x * s, 0.02, 0.02, M.edge, { parent: door }); box(0.035, 0.05, 0.03, 1.44 * s, 0.72, at(0.07)(0, -0.6)[2], M.light, { parent: door });
    }
    skinPart([[-0.36, -0.24], [0.36, -0.24], [0.39, -0.28], [0.39, -0.5], [0.39, -0.69], [-0.39, -0.69], [-0.39, -0.5], [-0.39, -0.28]], 0.075, 0.03, M.sternPale); skinPart([[-0.36, -0.74], [0.36, -0.74], [0.36, -1.22], [-0.36, -1.22]], 0.065, 0.02, M.sternPale);
    for (let i = 0; i < 11; i++) { const x = -0.8 + i * 0.16; if (Math.abs(x) > half(0.5) - 0.06) continue; bar(at(0.085)(x, 0.5), at(0.06)(x, 0.3), 0.085, 0.045, M.sternPale, { parent: door }); const b = at(0.105)(x, 0.45); box(0.04, 0.03, 0.03, b[0], b[1], b[2], M.black, { parent: door }); }
    const keep = place(at(0.09)(0, -1.17), [0, -0.82, -0.57], [-1, 0, 0], door); decal(keep, 'keep', 0.32);
    lathe([[0.05, 0], [0.058, 0.008], [0.07, 0.008], [0.075, 0]], 0, 0, 0, M.yellow, 'z', { parent: place(at(0.056)(1.2, -0.28), [0, -0.59, -0.81], [1, 0, 0], door), segments: 20 });
    // Inner deck: flat, walked on once lowered.
    const A = new THREE.Vector3(0, 0.05, 0.02), B = new THREE.Vector3(0, 0.585 - P0[1] - 0.03, D(0.585) + 0.07), dir = B.clone().sub(A), len = dir.length();
    const deck = place(A.clone().add(B).multiplyScalar(0.5).toArray(), [0, -dir.z, dir.y], dir.toArray(), door); // X runs out along the ramp, Z up once lowered
    const deckEdge = [[-len / 2, 1.44], [len * 0.17, 1.44], [len / 2, 0.92], [len / 2, -0.92], [len * 0.17, -1.44], [-len / 2, -1.44]]; prism(deckEdge, -0.03, 0.03, M.dark, { parent: deck, bevel: 0.015 });
    const top = rescue ? M.wall : M.accent, T = (p, m = top) => prism(p, 0.02, 0.045, m, { parent: deck, bevel: 0.008 }); T([[-len / 2 + 0.06, 0.6], [-len / 2 + 0.06, 1.36], [-0.32, 1.36], [-0.32, 0.6]]); T([[-len / 2 + 0.06, -0.6], [-len / 2 + 0.06, -1.36], [-0.32, -1.36], [-0.32, -0.6]]); T([[-len / 2 + 0.06, -0.54], [-len / 2 + 0.06, 0.54], [-0.32, 0.54], [-0.32, -0.54]]);
    T([[-0.24, 0.6], [-0.24, 1.36], [0.36, 1.36], [1.12, 0.87], [1.12, 0.6]]); T([[-0.24, -0.6], [-0.24, -1.36], [0.36, -1.36], [1.12, -0.87], [1.12, -0.6]]); T([[-0.24, -0.54], [-0.24, 0.54], [1.14, 0.54], [1.14, -0.54]]);
    if (rescue) decal(deck, 'cross', 0.92, 0.45, 0, M.decal, 0.05).rotation.z = -Math.PI / 2; else for (let i = 0; i < 9; i++) box(0.03, 0.9, 0.012, -0.1 + i * 0.14, 0, 0.048, M.dark, { parent: deck });
    for (const s of [-1, 1]) for (const y of [1.36, 1.26]) { bar([0.0, y * s, 0.06], [-0.9, (y + 0.02) * s, 0.12], 0.045, 0.045, M.steel, { parent: deck }); box(0.1, 0.05, 0.12, 0.02, y * s, 0.07, M.edge, { parent: deck }); } }

  // MARK: Cabin: seen through the stern and the canopy.
  { const yF = -1.12, W = 1.52, z0 = -4.22, z1 = 0.62;
    box(2 * W, 0.06, z1 - z0, 0, yF - 0.03, (z0 + z1) / 2, M.floor, { bevel: 0.01 }); box(1.3, 0.02, z1 - z0 - 0.05, 0, yF + 0.012, (z0 + z1) / 2, rescue ? M.wall : M.dark);
    both((s) => {
      const wall = (a, b, za, zb, m = M.wall, t = 0.04) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return box(t, l, za - zb, ((a[0] + b[0]) / 2) * s, (a[1] + b[1]) / 2, (za + zb) / 2, m, { turn: [0, 0, -Math.atan2(dx, dy) * s], bevel: 0.01 }); };
      slab([[z1, yF], [-4.3, yF], [-5.0, -0.7], [-5.55, -0.02], [z1, -0.02]], (W + 0.01) * s, (W + 0.05) * s, M.wall, { bevel: 0.01 }); wall([W + 0.03, -0.02], [0.84, 0.8], z1, -5.55); // slanted upper wall
      // Lockers, straps and shelves between the frames.
      for (const z of [-0.45, -1.75]) { wall([W - 0.05, -0.02], [1.06, 0.52], z + 0.6, z - 0.6, rescue ? M.light : M.accent, 0.06); wall([W - 0.02, -0.08], [W - 0.02, -1.0], z + 0.6, z - 0.6, rescue ? M.light : M.dark, 0.05); const g = place([(W - 0.06) * s, -0.45, z], [-s, 0, 0], [0, 0, s]);
        if (rescue) { for (const y of [0.24, -0.08, -0.38]) { box(1.0, 0.02, 0.02, 0, y - 0.13, 0.01, M.dark, { parent: g }); handle(group('', 0.3, y, 0.01, g), 0.2, M.edge); } } else { for (let i = 0; i < 7; i++) box(0.025, 0.42, 0.012, -0.5 + i * 0.165, -0.12, 0.02, M.yellow, { parent: g }); for (let i = 0; i < 4; i++) box(1.08, 0.025, 0.014, 0, 0.07 - i * 0.13, 0.024, M.yellow, { parent: g }); } }
      wall([W - 0.04, -0.1], [W - 0.04, -1.05], -2.6, -3.5, rescue ? M.light : M.dark, 0.06); { const g = place([(W - 0.08) * s, -0.4, -3.05], [-s, 0, 0], [0, 0, s]); box(0.7, 0.5, 0.03, 0, 0, 0, M.accent, { parent: g }); handle(g, 0.3, M.steel); if (rescue && s > 0) decal(group('', 0, 0.38, 0.02, g), 'green', 0.13, 0, 0, M.screen); }
      // Door-side pillars, ceiling lamps, floor stripes.
      slab([[-4.28, yF], [-4.28, -0.1], [-4.5, -0.02], [-4.62, -0.3], [-4.52, yF]], 1.28 * s, 1.5 * s, M.dark, { bevel: 0.03 }); { const g = place([1.39 * s, -0.55, -4.6], [0, -0.05, -1], [-1, 0, 0]); decal(g, 'caution', 0.17, 0, 0, M.decal, 0.05); }
      box(0.16, 0.07, 1.5, 0.82 * s, 0.72, -1.1, M.accent, { bevel: 0.02 }); box(0.07, 0.02, 0.8, 0.8 * s, 0.68, -1.1, M.lamp); box(0.06, 0.02, 0.35, 0.6 * s, 0.78, -2.7, rescue ? M.lamp : M.amber);
      { const g = place([0.86 * s, yF + 0.024, -1.6], [0, 1, 0], [0, 0, s]); decal(g, 'redhaz', 1.0, -0.6, 0); decal(g, 'redhaz', 1.0, 0.9, 0); if (!rescue) decal(g, 'cargo', 0.7, 0.15, -0.16 * 1); }
      decal(place([0.6 * s, yF + 0.024, -4.1], [0, 1, 0], [1, 0, 0]), 'redhaz', 1.2);
    });
    box(1.96, 0.05, 5.0, 0, 0.82, -1.95, M.wall, { bevel: 0.01 }); box(1.9, 0.05, 1.3, 0, 0.66, -5.05, M.wall, { bevel: 0.01 });
    // Frames across the cabin.
    const arch = (z, m, k = 0) => { const h = [[0.78 - k, 0.8 - k], [1.42 - k, 0.05 - k * 0.4], [1.42 - k, yF + 0.02]], i = h.map(([x, y], j) => [x - 0.13, j < 2 ? y - 0.1 : y]); const strip = [...h, ...[...i].reverse()]; for (const s of [-1, 1]) prism(flip(strip, s), z - 0.05, z + 0.05, m, { bevel: 0.012 }); box(2 * (0.78 - k), 0.1, 0.1, 0, 0.75 - k, z, m); };
    arch(-4.12, M.trim); arch(-2.45, M.trim); arch(0.55, M.trim, 0.2); arch(2.3, M.trim, 0.3);
    // Bulkhead round the passage to the cockpit, then the passage.
    both((s) => { prism(flip([[0.92, 0.85], [1.55, 0.7], [1.55, yF], [1.08, yF], [1.08, 0.0], [0.62, 0.62], [0.62, 0.85]], s), 0.6, 0.68, M.wall, { bevel: 0.01 }); box(0.05, 1.75, 1.7, 1.1 * s, -0.25, 1.5, M.wall); box(0.05, 0.9, 1.0, 0.98 * s, -0.3, 2.85, M.wall);
      // Folding seats.
      box(0.09, 0.62, 0.42, 1.02 * s, -0.4, 1.35, M.seat, { bevel: 0.03 }); box(0.36, 0.09, 0.42, 0.86 * s, -0.72, 1.35, M.seat, { bevel: 0.03 }); box(0.08, 0.18, 0.26, 1.0 * s, 0.02, 1.35, M.seat, { bevel: 0.03 }); for (const z of [1.1, 1.6]) bar([1.04 * s, -0.2, z], [0.72 * s, -0.5, z], 0.03, 0.03, M.yellow); });
    box(2.0, 0.06, 1.7, 0, -0.98, 1.5, M.floor, { bevel: 0.01 }); box(1.9, 0.06, 2.9, 0, -0.76, 3.75, M.dark, { bevel: 0.01 }); box(1.9, 0.2, 0.05, 0, -0.88, 2.33, M.wall); box(2.0, 0.05, 2.2, 0, 0.86, 1.7, M.wall, { bevel: 0.01 });
    if (rescue) {
      // Medical bed along the starboard wall, monitor above, kit bags on the port side.
      const g = group('', -1.02, yF, -1.1); slab([[0.95, 0.0], [0.95, 0.34], [-0.95, 0.34], [-0.95, 0.0]], -0.3, 0.3, M.wall, { parent: g, bevel: 0.05 }); slab([[1.0, 0.4], [1.0, 0.52], [0.9, 0.6], [-0.9, 0.55], [-1.0, 0.45], [-1.0, 0.4]], -0.36, 0.36, M.light, { parent: g, bevel: 0.05 }); box(0.56, 0.08, 1.7, 0, 0.6, 0, M.seat, { parent: g, bevel: 0.03 }); box(0.36, 0.08, 0.3, 0, 0.67, 0.68, M.wall, { parent: g, bevel: 0.03 }); bar([0.34, 0.72, 0.5], [0.34, 0.72, -0.5], 0.03, 0.03, M.steel, { parent: g }); for (const z of [0.5, -0.5]) bar([0.34, 0.72, z], [0.34, 0.5, z], 0.03, 0.03, M.steel, { parent: g }); box(0.02, 0.04, 1.6, 0.31, 0.3, 0, M.cyan, { parent: g });
      const m = place([-1.24, 0.12, -0.6], [0.8, -0.35, -0.1], [0, 0, 1]); box(0.56, 0.4, 0.05, 0, 0, 0.06, M.dark, { parent: m, bevel: 0.015 }); decal(m, 'mfdA', 0.5, 0, 0, M.screen, 0.09);
      for (const [z, y, l] of [[-0.4, 0.17, 0.42], [-1.0, 0.17, 0.5], [-0.95, 0.5, 0.36], [-3.0, 0.16, 0.42]]) { box(0.42, 0.32, l, 1.18, yF + y, z, M.red, { bevel: 0.05 }); box(0.43, 0.05, l * 0.9, 1.18, yF + y + 0.02, z, M.wall); box(0.012, 0.16, 0.05, 0.965, yF + y, z, M.light); box(0.012, 0.05, 0.16, 0.965, yF + y, z, M.light); }
    } else for (const [x, z, w, h, l, m] of [[1.12, -0.5, 0.5, 0.5, 0.75, M.dark], [1.12, -1.4, 0.5, 0.5, 0.75, M.edge], [-1.12, -0.5, 0.5, 0.5, 0.75, M.edge], [-1.14, -1.35, 0.46, 0.38, 0.55, M.dark], [1.12, -0.5, 0.42, 0.3, 0.6, M.black]]) { const y = m === M.black ? yF + 0.66 : yF + h / 2 + 0.01; box(w, h, l, x, y, z, m, { bevel: 0.05 }); box(w + 0.02, 0.04, l * 0.96, x, y + h * 0.2, z, M.black); for (const d of [-0.25, 0.25]) box(0.02, 0.12, 0.07, x - Math.sign(x) * (w / 2 + 0.01), y + h * 0.18, z + d * l, M.steel); }
  }
  // Cockpit: seat, sticks, side consoles, dash.
  { const seat = group('', 0, -0.72, 3.95);
    box(0.5, 0.12, 0.52, 0, 0.12, 0.05, M.seat, { parent: seat, bevel: 0.04 }); slab([[-0.17, 0.15], [-0.34, 0.95], [-0.42, 0.95], [-0.33, 0.1]], -0.24, 0.24, M.seat, { parent: seat, bevel: 0.04 }); for (const s of [-1, 1]) { slab([[-0.14, 0.1], [-0.3, 0.86], [-0.42, 0.9], [-0.36, 0.05]], 0.24 * s, 0.31 * s, rescue ? M.dark : M.light, { parent: seat, bevel: 0.02 }); box(0.09, 0.05, 0.4, 0.34 * s, 0.34, 0.08, M.dark, { parent: seat }); cylinder(0.022, 0.16, 0.34 * s, 0.45, 0.26, M.black, 'y', { parent: seat, segments: 8 }); box(0.05, 0.07, 0.05, 0.34 * s, 0.55, 0.265, M.edge, { parent: seat }); }
    box(0.3, 0.2, 0.09, 0, 1.0, -0.38, M.seat, { parent: seat, bevel: 0.03 }); for (const x of [-0.1, 0.1]) box(0.04, 0.5, 0.02, x, 0.62, -0.2, M.edge, { parent: seat, turn: [-0.2, 0, 0] }); box(0.2, 0.14, 0.3, 0, 0.0, 0, M.dark, { parent: seat, bevel: 0.03 });
    both((s) => { slab([[4.85, -0.3], [4.5, -0.18], [3.7, -0.3], [3.4, -0.3], [3.4, -0.74], [4.85, -0.74]], 0.5 * s, 0.95 * s, M.accent, { bevel: 0.03 }); const g = place([0.7 * s, -0.235, 4.05], [-0.15 * s, 1, -0.1], [1, 0, 0]); decal(g, 'keys', 0.34, 0, 0, M.screen, 0.02); box(0.2, 0.12, 0.05, 0.02, 0.38, 0.02, M.edge, { parent: g }); for (const y of [-0.3, -0.22]) box(0.26, 0.04, 0.04, 0, y, 0.02, M.black, { parent: g });
      const m = place([0.66 * s, 0.02, 4.62], [-0.55 * s, 0.35, -0.75], [1, 0, -0.6 * s]); box(0.4, 0.29, 0.04, 0, 0, -0.03, M.black, { parent: m }); decal(m, s > 0 ? 'mfdA' : 'mfdB', 0.36, 0, 0, M.screen, 0.004); });
    slab([[5.42, -0.02], [4.9, -0.02], [4.62, -0.14], [4.6, -0.5], [5.42, -0.5]], -0.55, 0.55, rescue ? M.seat : M.accent, { bevel: 0.03 }); cylinder(0.13, 0.05, 0, 0.0, 5.0, M.dark, 'y', { segments: 20 }); cylinder(0.075, 0.09, 0, 0.0, 5.0, M.edge, 'y', { segments: 16 });
    both((s) => { box(0.22, 0.03, 0.18, 0.32 * s, -0.005, 5.12, M.dark); for (let i = 0; i < 5; i++) box(0.2, 0.015, 0.014, 0.32 * s, 0.014, 5.06 + i * 0.03, M.black); });
    const m = place([0, -0.16, 4.6], [0, 0.35, -1], [-1, 0, 0]); box(0.44, 0.31, 0.03, 0, 0, 0.0, M.black, { parent: m }); decal(m, 'mfdB', 0.4, 0, 0, M.screen, 0.02); }

  // MARK: Fittings on the painted hull.
  both((s) => {
    thruster(topAt(601, 153 * s), 0.13); thruster(topAt(1345, 169 * s), 0.13); slot(flankAt(s, 508, 645)); slot(flankAt(s, 1250, 618), 0.46);
    for (const px of [916, 1164]) { const g = topAt(938 - (0.03 - (px - 960) / 146) * 100, (px < 1000 ? 234 : 238) * s); box(0.1, 0.2, 0.03, 0, 0, 0.004, M.black, { parent: g }); box(0.05, 0.1, 0.045, 0, 0.02, 0.008, M.dark, { parent: g }); }
    { const g = flankAt(s, 714, 696); lathe([[0.09, -0.02], [0.09, 0.015], [0.07, 0.03], [0.055, 0.01], [0.05, -0.01], [0, 0.0]], 0, 0, 0, M.edge, 'z', { parent: g, segments: 16 }); }
    const flankText = (id, w, px, py) => { const g = flankAt(s, px, py); decal(g, id, w, 0, 0, M.decal, 0.014); };
    flankText('tri', 0.5, 497, 552); flankText('intake', 0.62, 358, 687); if (rescue) flankText('reg', 0.75, 395, 560); flankText('serial', 0.26, 978, 463);
    decal(topAt(1286, 190 * s), 'warning', 0.3, 0, 0, M.decal, 0.014);
    if (rescue) decal(topAt(1330, 243 * s), 'reg', 0.95, 0, 0, M.decal, 0.014);
    for (const [px, off] of [[1250, 206], [1384, 160], [1490, 128], [1508, 205], [1288, 146]]) bolt(topAt(px, off * s), 0, 0, 0.018, M.edge);
    { const g = topAt(1512, 0.1 * s); if (s > 0) { box(0.46, 0.28, 0.02, 0, 0, 0.003, M.dark, { parent: g }); box(0.38, 0.2, 0.025, 0, 0, 0.006, M.edge, { parent: g }); latch(group('', -0.04, 0, 0.012, g), 0.2, 0.14); } }
  });

  // MARK: Finish.
  root.updateMatrixWorld(true);
  for (const d of marks) d.inverse = d.m.matrixWorld.clone().invert();
  const P3 = new THREE.Vector3();
  const boxMap = (p, n) => { const [x, y, z] = n.map(Math.abs); return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 3.2 + 0.33); };
  const moving = ['Ramp', 'Gear_F', 'Gear_R', 'Gear_L', 'WingTip_R', 'WingTip_L', 'GearDoor_FR', 'GearDoor_FL', 'GearDoor_AR', 'GearDoor_AL'];
  return bake(THREE, root, {
    moving, maxEdge: 1.0, share: { Gear_L: 'Gear_R' },
    keep: (x, y, z) => (Math.abs(x) < 1.6 && y > -1.2 && y < 0.95 && z < 5.4 && z > -5.6) || (Math.abs(x) > 1.6 && Math.abs(x) < 2.3 && y < -0.85 && z < 1.7 && z > -4.3),
    noShadow: ['Glass', 'Lamp', 'Strip', 'Amber', 'NavRed', 'NavWhite', 'Decal', 'Screen', 'EngineGlow'],
    uv: (material, p, n) => {
      if (material === M.decal || material === M.screen) {
        let best = null, miss = 1e9;
        for (const d of marks) {
          if (d.material !== material) continue;
          P3.set(...p).applyMatrix4(d.inverse);
          const e = Math.abs(P3.z) * 4 + Math.max(0, Math.abs(P3.x) - d.w / 2) + Math.max(0, Math.abs(P3.y) - d.h / 2);
          if (e < miss) { miss = e; best = [(d.rect[0] + clamp(P3.x / d.w + 0.5) * d.rect[2]) / 512, 1 - (d.rect[1] + clamp(0.5 - P3.y / d.h) * d.rect[3]) / 512]; }
        }
        return best;
      }
      if (material !== M.hull) return boxMap(p, n);
      const up = n[1] / (Math.hypot(...n) || 1);
      return up > 0.66 + 0.2 * clamp((p[2] - 3) / 1.8) * (Math.abs(p[0]) > 1 ? 1 : 0) ? sheetAbove(p[0], p[2]) : up < -0.55 ? sheetBelow(p[0], p[2]) : sheetSide(p[1], p[2]);
    },
  });
}
