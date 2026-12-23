// Original Aegis Gladius, modelled by hand from public reference views (above, below, port, front, rear and
// landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 20.3 × 16.7 × 5 m in flight.
// Named nodes for the app: "Canopy" (hinged at its rear edge: turning −X lifts it), "Gear_*" (folded = as
// stored; turning +90° about X deploys them) and "GearDoor_*" (closed = as built; they turn about Z).
// Materials named "EngineGlow" light up with engine power.

import { detailKit, bake, curve, rounded, clamp } from '../asgard/detail.js';
import { panelTexture } from '../asgard/asgard.js';

/** Deterministic random numbers, so the texture is the same at every export. */
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Measures were taken in pixels of 2576 px wide views, nose at the left, ship centred on (1288, 725).
// From above and below: 82 px a metre. From the side: 116.5 px a metre at the axis, 8500 / (73 − x) nearer.
const PX = 82;
const Z = (px) => (1288 - px) / PX;
/** [x, z] from (pixel along the ship, pixel off the centre line). */
const at = (px, d) => [d / PX, Z(px)];
const plan = (...points) => points.map(([px, d, r]) => (r === undefined ? at(px, d) : [...at(px, d), r]));
/** [z, y] from a pixel of the side view, for a part standing `x` metres off the axis. */
const flank = (x) => (px, py) => [((1288 - px) * (73 - x)) / 8500, ((724 - py) * (73 - x)) / 8500];

// MARK: - Markings: one drawn sheet, half the ship from above, half from below, and its side

const SHEET = 2048;
const K = 92; // pixels a metre
const ROW = { top: 2, below: 778, side: 1554 };
const along = (z) => ((10.4 - z) * K) / SHEET;
const sheetTop = (x, z) => [along(z), 1 - (ROW.top + Math.abs(x) * K) / SHEET];
const sheetBelow = (x, z) => [along(z), 1 - (ROW.below + Math.abs(x) * K) / SHEET];
const sheetSide = (y, z) => [along(z), 1 - (ROW.side + (2.45 - y) * K) / SHEET];

const GREEN = '#86917a', LIGHT = '#949f86', GREY = '#686f65', DARK = '#4b504b', COAL = '#33363a', GOLD = '#c9984a';

function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(5);
  g.fillStyle = GREEN;
  g.fillRect(0, 0, SHEET, SHEET);
  const path = (p, close = true) => {
    g.beginPath();
    p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
  };
  const fill = (color, ...p) => { path(p); g.fillStyle = color; g.fill(); };
  // Seams: a dark groove, and the pale worn edge beside it that the ship's paint shows everywhere.
  const seam = (...p) => {
    path(p, false);
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(28,32,26,0.75)'; g.stroke();
    g.save(); g.translate(0.9, 0.9);
    path(p, false); g.lineWidth = 0.7; g.strokeStyle = 'rgba(205,214,190,0.55)'; g.stroke();
    g.restore();
  };
  const loop = (...p) => seam(...p, p[0]);
  const hatch = (x, y, w, h, r = 4, inner) => {
    g.beginPath(); g.roundRect(x, y, w, h, r);
    if (inner) { g.fillStyle = inner; g.fill(); }
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(28,32,26,0.6)'; g.stroke();
  };
  const vent = (x, y, n, w, h, step) => { for (let i = 0; i < n; i++) { g.fillStyle = '#20231f'; g.fillRect(x + i * step, y, w, h); } };
  const hole = (x, y, s = 13) => { g.fillStyle = '#1b1d1c'; g.fillRect(x - s / 2, y - s / 2, s, s * 1.2); g.fillStyle = '#c6ccbb'; g.fillRect(x - s / 2 - 2, y - s / 2, 2, s * 1.2); };
  const dot = (x, y, r = 1.6) => { g.fillStyle = 'rgba(28,32,26,0.6)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const rivets = (p, step = 9) => p.slice(1).forEach((q, i) => {
    const a = p[i], n = Math.max(1, Math.floor(Math.hypot(q[0] - a[0], q[1] - a[1]) / step));
    for (let k = 0; k <= n; k++) dot(a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n, 0.9);
  });
  /** Tone patches and scuffs, clipped to the view being drawn. */
  const wear = (x0, x1, y0, y1, n) => {
    for (let i = 0; i < n; i++) {
      const w = 30 + rnd() * 150, h = 14 + rnd() * 70;
      g.fillStyle = rnd() < 0.5 ? `rgba(30,34,26,${0.02 + rnd() * 0.05})` : `rgba(225,232,205,${0.02 + rnd() * 0.05})`;
      g.fillRect(x0 + rnd() * (x1 - x0 - w), y0 + rnd() * (y1 - y0 - h), w, h);
    }
    for (let i = 0; i < n * 2; i++) {
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0);
      g.strokeStyle = `rgba(225,232,205,${0.08 + rnd() * 0.14})`; g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + rnd() * 40, y + (rnd() - 0.5) * 3); g.stroke();
    }
  };
  /** Draws one view in the pixels of its reference: x along the ship, y off the axis (or the side view's y). */
  const view = (row, height, k, oy, draw) => {
    g.save();
    g.beginPath(); g.rect(0, row - 1, SHEET, height); g.clip();
    g.setTransform(k, 0, 0, k, 10.4 * K - 1288 * k, row + oy);
    draw();
    g.restore();
  };

  // Seen from above.
  view(ROW.top, 775, K / PX, 0, () => {
    fill(LIGHT, [1000, 0], [1000, 72], [1200, 66], [1400, 52], [1530, 30], [1530, 0]);
    // Nose: dark cone and cockpit surround, gold line and chevrons.
    fill(DARK, [560, 0], [560, 60], [600, 62], [640, 74], [668, 66], [690, 59], [882, 94], [892, 70], [972, 42], [972, 0]);
    fill(GOLD, [648, 58], [650, 46], [668, 50], [700, 57], [884, 90], [884, 103], [690, 62], [676, 66], [676, 88], [652, 74]);
    fill(GOLD, [880, 106], [890, 78], [968, 40], [968, 0], [1022, 0], [1022, 66], [985, 68], [925, 84], [888, 88]);
    seam([884, 88], [880, 193]); seam([700, 62], [708, 130]); seam([752, 74], [752, 160]); seam([810, 84], [806, 193]); seam([636, 90], [700, 100], [806, 110], [880, 112]);
    seam([915, 84], [925, 193]); seam([985, 78], [990, 180]); seam([1022, 60], [1022, 165]); seam([610, 60], [622, 0]);
    vent(612, 4, 1, 14, 5, 0); vent(612, 14, 1, 14, 5, 0);
    hatch(832, 150, 26, 14); hatch(955, 135, 22, 12); hatch(1002, 14, 12, 44, 3);
    for (const [x, y] of [[880, 163]]) { g.fillStyle = '#f08a24'; g.fillRect(x - 5, y - 1.5, 10, 3); }
    // Spine.
    seam([1112, 0], [1112, 70]); seam([1200, 0], [1200, 66]); seam([1290, 0], [1290, 60]); seam([1355, 0], [1355, 56]);
    hole(1202, 27, 13); vent(1060, 0, 5, 3, 8, 5); hatch(1112, 2, 74, 28); hatch(1030, 40, 14, 20, 3);
    fill(DARK, [1530, 0], [1530, 34], [1600, 48], [1890, 48], [2008, 36], [2008, 0]);
    seam([1530, 0], [1530, 34]); seam([1760, 0], [1760, 50]); vent(1846, 24, 6, 3, 9, 5);
    // Engine bodies.
    fill(GREY, [1022, 80], [1022, 140], [1208, 180], [1208, 66]);
    fill(GOLD, [1279, 66], [1279, 176], [1306, 176], [1306, 64]);
    hatch(1213, 112, 50, 29, 4); rivets([[1215, 114], [1261, 114], [1261, 139], [1215, 139]], 6);
    hatch(1504, 85, 121, 56, 9, DARK); hatch(1675, 92, 84, 54, 7, DARK); vent(1609, 92, 1, 4, 14, 1); vent(1609, 112, 1, 4, 14, 1);
    seam([1208, 66], [1208, 178]); seam([1330, 146], [1450, 146], [1450, 141]); seam([1480, 60], [1480, 170]); seam([1650, 55], [1650, 165]); seam([1790, 55], [1790, 165]);
    rivets([[1310, 160], [1890, 158]], 11); rivets([[1310, 70], [1500, 55], [1890, 55]], 11);
    seam([1899, 50], [1899, 170]); fill(GREY, [1990, 50], [2030, 50], [2030, 170], [1990, 170]);
    // Wings: pale inner panel, grey leading edge and outer panel, gold bands.
    fill(GREY, [1270, 175], [1290, 195], [1405, 325], [1510, 422], [1530, 412], [1420, 312], [1362, 215], [1290, 178]);
    fill(GREY, [1440, 422], [1660, 420], [1700, 330], [1836, 270], [1960, 290], [1600, 640], [1440, 640]);
    fill(DARK, [1640, 420], [1700, 344], [1690, 335], [1664, 352], [1633, 405]);
    fill(GOLD, [1500, 420], [1520, 399], [1636, 399], [1626, 420]); fill(GOLD, [1494, 424], [1650, 424], [1630, 445], [1498, 445]);
    for (const [a, b] of [[582, 520], [503, 487], [471, 455], [440, 424]]) {
      const te = (d) => 1802 - (d - 424) * 1.052;
      fill(GOLD, [te(a) - 4, a], [te(a) - 60 + (a - 424) * 0.14, a], [te(b) - 60 + (b - 424) * 0.14, b], [te(b) - 4, b]);
    }
    seam([1660, 422], [1836, 262]); seam([1500, 422], [1790, 422]); seam([1362, 215], [1530, 405]); seam([1330, 190], [1836, 255]); seam([1560, 178], [1520, 395]); seam([1700, 200], [1660, 420]);
    seam([1560, 560], [1660, 424]); seam([1575, 610], [1700, 440]); seam([1464, 560], [1600, 610]); seam([1405, 325], [1440, 300]);
    hatch(1490, 350, 68, 26, 8); hatch(1500, 502, 32, 26, 3); hatch(1535, 438, 52, 22, 3); hatch(1428, 252, 30, 22, 5);
    hole(1521, 191); hole(1521, 256); hole(1540, 446, 11);
    loop([1586, 505], [1600, 508], [1616, 488], [1612, 472], [1596, 476]); loop([1600, 470], [1616, 470], [1630, 452], [1612, 452]);
    for (const [x, y] of [[1582, 192], [1582, 256], [1632, 188], [1632, 250], [1480, 270], [1700, 240], [1810, 270], [1396, 228], [1330, 200]]) dot(x, y, 3);
    rivets([[1440, 215], [1830, 262]], 12); rivets([[1470, 545], [1475, 610]], 9);
    // Stabilizers and forward fins, beyond the wing.
    fill(GREY, [1850, 320], [1890, 404], [1930, 404], [2110, 215], [2095, 190], [1850, 190]);
    seam([1995, 336], [1955, 336], [2045, 220], [2090, 220]); seam([1950, 335], [1850, 280]);
    fill(GREEN, [812, 193], [812, 290], [925, 290], [925, 193]); fill(GREY, [848, 198], [848, 262], [868, 270], [916, 198]); loop([848, 198], [848, 262], [868, 270], [916, 198]);
    wear(560, 2110, 0, 690, 260);
  });

  // Seen from below.
  view(ROW.below, 775, K / PX, 0, () => {
    fill(DARK, [545, 0], [545, 60], [640, 75], [640, 0]);
    fill(GOLD, [640, 0], [640, 88], [662, 100], [662, 0]);
    seam([735, 60], [735, 170]); seam([780, 60], [780, 200]); seam([780, 118], [945, 118]); seam([680, 60], [780, 110]); seam([945, 60], [945, 200]); seam([1060, 80], [1050, 165]);
    loop([690, 80], [735, 80], [735, 160], [700, 130]); hatch(900, 98, 40, 10); hatch(790, 95, 26, 8);
    // Belly.
    fill(LIGHT, [1260, 0], [1260, 72], [1560, 74], [1560, 0]); fill(DARK, [1013, 0], [1013, 60], [1078, 60], [1078, 0]);
    hole(742, 28, 11); hatch(700, 6, 24, 22, 8); hatch(765, 28, 14, 14, 3); hatch(762, 6, 18, 12, 3); seam([800, 0], [800, 72]);
    seam([1078, 32], [1190, 32], [1200, 22], [1200, 0]); seam([1260, 0], [1260, 80]); seam([1425, 0], [1425, 72]); seam([1160, 0], [1160, 32]); hatch(1265, 60, 80, 10, 2, '#22251f');
    loop([1445, 26], [1462, 20], [1445, 34]); hatch(1500, 6, 30, 20, 8);
    // Undersides of the engine bodies.
    seam([1050, 100], [1455, 118]); seam([1050, 140], [1290, 142], [1470, 170]); hatch(1455, 72, 95, 40, 3, GREY); seam([1235, 80], [1235, 165]); seam([1570, 80], [1570, 170]); seam([1700, 80], [1700, 170]); seam([1880, 60], [1880, 170]);
    rivets([[1060, 150], [1290, 150], [1470, 176]], 11); hatch(1090, 146, 32, 10); hatch(1435, 136, 26, 14, 7);
    // Wings.
    fill(GREY, [1270, 175], [1290, 195], [1405, 325], [1510, 422], [1530, 402], [1430, 310], [1362, 215], [1290, 178]);
    fill(GREY, [1440, 415], [1690, 415], [1840, 270], [1960, 290], [1600, 640], [1440, 640]);
    fill(GOLD, [1495, 415], [1515, 397], [1640, 397], [1650, 415]); fill(GOLD, [1494, 424], [1650, 424], [1625, 444], [1498, 444]);
    for (const [a, b] of [[582, 520], [503, 487], [471, 455], [440, 424]]) {
      const te = (d) => 1802 - (d - 424) * 1.052;
      fill(GOLD, [te(a) - 4, a], [te(a) - 60 + (a - 424) * 0.14, a], [te(b) - 60 + (b - 424) * 0.14, b], [te(b) - 4, b]);
    }
    seam([1500, 420], [1790, 420]); seam([1362, 215], [1530, 402]); hatch(1485, 502, 32, 26, 3); seam([1550, 600], [1690, 420]);
    // Stabilizers.
    fill(LIGHT, [1712, 160], [1712, 310], [1830, 365], [1950, 185], [1850, 185], [1850, 160]);
    fill(GREY, [1830, 365], [1950, 185], [2110, 185], [2110, 215], [1930, 410], [1880, 410]);
    seam([1995, 336], [1955, 336], [2045, 220], [2090, 220]); seam([1830, 365], [1950, 185]); loop([1735, 210], [1735, 300], [1822, 340], [1860, 330], [1920, 210]);
    fill(GREEN, [800, 193], [800, 300], [905, 300], [905, 193]); fill(GREY, [832, 200], [848, 285], [870, 270], [905, 200]); loop([832, 200], [848, 285], [870, 270], [905, 200]);
    wear(545, 2110, 0, 690, 220);
  });

  // Seen from the side.
  view(ROW.side, 490, K / 118, 0, () => {
    g.translate(0, 2.45 * 118 - 724);
    fill(DARK, [260, 780], [260, 960], [385, 960], [361, 846], [427, 828], [698, 742], [735, 712], [860, 640], [400, 640]);
    fill(GOLD, [366, 846], [395, 960], [414, 960], [392, 858], [400, 852], [708, 764], [708, 738], [427, 826]);
    fill(GOLD, [735, 716], [850, 660], [912, 660], [912, 690], [850, 718]);
    seam([455, 818], [450, 942]); seam([512, 800], [505, 942]); seam([580, 782], [560, 942]); seam([705, 752], [650, 850], [700, 890]); seam([414, 880], [650, 905], [830, 905]);
    seam([760, 720], [750, 890]); seam([905, 690], [900, 910]); hatch(690, 838, 58, 32, 5); hatch(838, 792, 46, 44, 4); hatch(462, 826, 40, 12, 2); hatch(640, 786, 40, 16, 3);
    vent(800, 912, 8, 3, 9, 5); for (const [x, y] of [[520, 820], [460, 898], [705, 742], [687, 800]]) { g.fillStyle = '#f08a24'; g.fillRect(x - 7, y - 2, 14, 4); }
    // Engine bodies.
    fill(GREY, [912, 755], [1060, 755], [1170, 700], [1170, 630], [960, 630]); fill(GOLD, [1272, 620], [1272, 706], [1308, 706], [1308, 620]);
    hatch(1590, 648, 176, 30, 5, DARK); seam([1170, 630], [1170, 700]); seam([1170, 692], [1800, 712], [2290, 722]); seam([1390, 780], [1390, 870]); seam([1020, 818], [1500, 800]);
    seam([1140, 780], [1140, 860]); seam([1250, 760], [1250, 850]); hatch(1080, 786, 50, 14, 3); hatch(1275, 820, 48, 20, 3); rivets([[1010, 850], [1500, 856]], 12); seam([1390, 660], [1500, 663]);
    seam([1650, 715], [1650, 850]); seam([1850, 715], [1850, 850]); seam([2165, 700], [2165, 830]);
    // Belly pod.
    seam([965, 905], [1258, 912], [1258, 968]); hatch(1272, 912, 110, 40, 2, GREY); hatch(1392, 914, 60, 24, 4); seam([1510, 895], [1510, 970]); hatch(820, 954, 170, 24, 2);
    // Tail fins: dark leading edge, gold band, black rudder.
    fill(COAL, [1780, 540], [1780, 730], [1855, 730], [1862, 520]);
    fill(GOLD, [1862, 500], [1858, 648], [1893, 652], [1900, 480]);
    fill(COAL, [1964, 440], [2042, 676], [2300, 690], [2110, 430]); fill(GOLD, [1958, 514], [1998, 646], [2008, 646], [1968, 514]);
    seam([1858, 650], [1960, 654], [1980, 668], [2290, 686]); seam([2064, 493], [2150, 666], [2262, 676]); seam([2064, 493], [2110, 495]); hatch(1870, 608, 18, 28, 5, '#d9c295');
    seam([1906, 528], [1935, 516]); rivets([[1862, 660], [1975, 676], [2290, 694]], 11);
    // The fins' own metal edge.
    seam([1964, 440], [2042, 676]);
    wear(260, 2400, 440, 1000, 170);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Small stencils: [name, text, width and height in the atlas]. */
const STENCILS = { number: ['362', 0, 0, 256, 128], step: ['NO STEP', 0, 128, 256, 64], intake: ['DANGER INTAKE', 0, 192, 256, 32], escape: ['ESCAPE', 0, 224, 128, 32], tri: ['', 256, 0, 64, 64], code: ['P5G-362', 256, 64, 256, 64] };
function stencilSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const g = canvas.getContext('2d');
  // Transparent ink of the right colour, so the edges do not fringe.
  g.fillStyle = 'rgba(38,42,38,0.004)';
  g.fillRect(0, 0, 512, 256);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [text, x, y, w, h] of Object.values(STENCILS)) {
    if (!text) continue;
    g.save();
    g.fillStyle = 'rgb(38,42,38)';
    g.font = `700 ${h * 0.86}px "Arial Narrow", Arial, sans-serif`;
    g.translate(x + w / 2, y + h * 0.54);
    const width = g.measureText(text).width;
    g.scale(Math.min(1.2, (w * 0.94) / width), 1);
    g.fillText(text, 0, 0);
    g.restore();
  }
  g.strokeStyle = 'rgb(214,220,204)'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(288, 10); g.lineTo(308, 50); g.lineTo(268, 50); g.closePath(); g.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// MARK: - The ship

export function buildGladius(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  const sheet = hullSheet(THREE);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.25, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0xb4b4b4, { map: sheet, metalness: 0.12, roughness: 0.6 }),
    fin: mat('Fin', 0xb4b4b4, { map: sheet, metalness: 0.12, roughness: 0.6 }), // same sheet, always from the side
    paint: mat('Paint', 0x5c6652, { map: panels, metalness: 0.12, roughness: 0.6 }),
    grey: mat('Grey', 0x434943, { map: panels, metalness: 0.2, roughness: 0.55 }),
    dark: mat('Dark', 0x2c2f2f, { map: panels, metalness: 0.35, roughness: 0.55 }),
    black: mat('Black', 0x121315, { metalness: 0.4, roughness: 0.6 }),
    steel: mat('Steel', 0x85888a, { metalness: 0.85, roughness: 0.35 }),
    metal: mat('Metal', 0x5e5d58, { metalness: 0.45, roughness: 0.5 }),
    burnt: mat('Nozzle', 0x4a474d, { metalness: 0.65, roughness: 0.4 }),
    gold: mat('Trim', 0x8d6a31, { metalness: 0.2, roughness: 0.5 }),
    orange: mat('Orange', 0xc8690f, { roughness: 0.5 }),
    red: mat('Red', 0x7a1712, { roughness: 0.6 }),
    seat: mat('Seat', 0x23262a, { metalness: 0.05, roughness: 0.85 }),
    glass: mat('Glass', 0x141c22, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.32 }),
    screen: mat('Screen', 0x2f9d70, { emissive: 0x1fb877, emissiveIntensity: 0.9 }),
    pane: mat('Pane', 0x06120e, { metalness: 0.2, roughness: 0.15 }),
    lamp: mat('Accent', 0x3fb6de, { emissive: 0x1ba4e6, emissiveIntensity: 1.1 }),
    amber: mat('NavAmber', 0xffb020, { emissive: 0xff9a10, emissiveIntensity: 2 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x3a9cff, emissiveIntensity: 1.6 }),
    decal: mat('Decal', 0xffffff, { map: stencilSheet(THREE), transparent: true, alphaTest: 0.25, roughness: 0.6 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
  };
  const root = new THREE.Group();
  root.name = 'AegisGladius';
  const kit = detailKit(THREE, root);
  const { shell, skin, box, slab, lathe, cylinder, bar, group, soup } = kit;

  /** Builds the port side, then the same mirrored to starboard. */
  const both = (build, parent = root) => {
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      g.scale.x = s;
      parent.add(g);
      build(g, s);
    }
  };
  const loft = (sections, material, options = {}) => kit.loft(sections, material, { radius: 0.06, steps: 2, ...options });
  /** Ring mirrored about the axis from its port half (top centre first, bottom centre last). */
  const whole = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])];

  const decals = [];
  /** Stencil flat on the skin: centre, reading direction, up direction, width in metres. */
  const decal = (name, centre, right, up, width) => {
    const [, x, y, w, h] = STENCILS[name];
    const c = new THREE.Vector3(...centre), r = new THREE.Vector3(...right).normalize();
    const n = new THREE.Vector3().crossVectors(r, new THREE.Vector3(...up)).normalize();
    const u = new THREE.Vector3().crossVectors(n, r);
    const W = width / 2, H = (W * h) / w;
    const p = (a, b) => c.clone().addScaledVector(r, a * W).addScaledVector(u, b * H).toArray();
    const [a, b, d, e] = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
    soup([[a, b, d], [a, d, e]], M.decal);
    decals.push({ c, r, u, n, W, H, x, y, w, h });
  };
  const decalUV = (p) => {
    const v = new THREE.Vector3();
    let best = [0, 0], off = Infinity;
    for (const d of decals) {
      v.set(...p).sub(d.c);
      const a = v.dot(d.r) / d.W, b = v.dot(d.u) / d.H, o = Math.abs(v.dot(d.n));
      if (Math.abs(a) > 1.01 || Math.abs(b) > 1.01 || o > off) continue;
      off = o;
      best = [(d.x + ((a + 1) / 2) * d.w) / 512, 1 - (d.y + ((1 - b) / 2) * d.h) / 256];
    }
    return best;
  };

  // MARK: Head: nose, cockpit rim, cheeks, the intake cowls and the waist, in one skin with a hollow cockpit.
  const FRONT = 7.86, BACK = 4.5; // cockpit opening
  const rimX = curve([[7.86, 0.1], [7.8, 0.22], [7.6, 0.36], [7.2, 0.5], [6.7, 0.59], [6.1, 0.63], [5.3, 0.62], [4.7, 0.56], [4.5, 0.5]]);
  const rimY = curve([[7.86, -0.78], [7, -0.5], [6, -0.2], [5, 0.06], [4.4, 0.22]]);
  const sillX = curve([[7.86, 0.5], [7.3, 0.62], [5, 1.05], [4.4, 1.08]]);
  const sillY = curve([[7.86, -1.02], [7.3, -0.87], [5, -0.14], [4.4, 0]]);
  const chineX = curve([[8.7, 0.34], [6.05, 2.35], [4.55, 2.38], [3.3, 2.0], [2.4, 1.97]]);
  const FLOOR = -1.42;
  const cheek = (z) => { // from the gold line to the chine
    const t = clamp((z - 5.1) / 2.7);
    const e = chineX(z), s = sillX(z), y = sillY(z), up = clamp((6.5 - z) / 1.4); // they climb to the cowl's lip
    const mix = (a, b) => a + (b - a) * up;
    return [[s + 0.15 - 0.05 * t, y - 0.07], [mix(s + (e - s) * 0.5, 1.72), mix(y - 0.07 - (1.42 + y) * (0.5 - 0.1 * t), -0.6)], [mix(e - 0.07, 2.26), mix(-1.32, -0.92)]];
  };
  const low = (z) => [[chineX(z), -1.42], [chineX(z) * 0.62, -1.86], [0, -1.88]];
  const head = [];
  const push = (z, half, dz = []) => head.push(whole(half.map(([x, y], i) => [x, y, z + (dz[i] ?? 0)])));
  push(8.72, [[0, -1.27], [0.1, -1.27], [0.2, -1.27], [0.26, -1.29], [0.28, -1.31], [0.3, -1.35], [0.31, -1.39], [0.31, -1.45], [0.22, -1.58], [0, -1.58]]);
  push(8.66, [[0, -1.23], [0.1, -1.23], [0.2, -1.24], [0.28, -1.27], [0.31, -1.29], [0.34, -1.34], [0.35, -1.39], [0.35, -1.47], [0.25, -1.63], [0, -1.63]]);
  push(8.25, [[0, -1.0], [0.12, -1.0], [0.28, -1.02], [0.42, -1.12], [0.47, -1.16], [0.57, -1.28], [0.65, -1.37], [0.7, -1.46], [0.42, -1.86], [0, -1.87]]);
  push(7.95, [[0, -0.83], [0.1, -0.83], [0.24, -0.85], [0.48, -1.03], [0.58, -1.12], [0.74, -1.28], [0.86, -1.36], [0.91, -1.44], [0.56, -1.86], [0, -1.88]]);
  push(FRONT + 0.004, [[0, -0.78], [0.08, -0.78], [0.12, -0.78], [sillX(7.86), sillY(7.86)], ...cheek(7.86), ...low(7.86)]);
  const stations = [7.86, 7.75, 7.6, 7.4, 7.15, 6.85, 6.5, 6.05, 5.7, 5.4];
  const open = (z, rest, dz) => push(z, [[0, FLOOR - (z > 7.2 ? -0.35 : 0)], [rimX(z) * 0.86, FLOOR - (z > 7.2 ? -0.35 : 0)], [rimX(z), rimY(z)], [sillX(z), sillY(z)], ...rest], dz);
  for (const z of stations) open(z, [...cheek(z), ...low(z)]);
  // The cowl: the cheek runs under a lip that overhangs it, a dark slot behind.
  const cowl = [[1.2, -0.13], [1.72, -0.36], [2.32, -0.64]];
  const side = [[2.4, -1.4], [1.47, -1.86], [0, -1.88]];
  const lip = [0, 0, 0, 0, 0.18, 0.18, 0.18, 0, 0, 0];
  open(5.05, [...cheek(5.05).map(([x, y], i) => (i ? [x, y - 0.04] : [x, y])), ...side], [0.06, 0.06, 0.06, 0.06, 0, -0.05, 0.02, 0.06, 0.06, 0.06]);
  open(5.05, [...cowl.map(([x, y]) => [x - 0.03, y - 0.09]), ...side], [0.04, 0.04, 0.04, 0.04, ...lip.slice(4)]);
  open(5.05, [...cowl, ...side], lip.map((d, i) => d && d - 0.01 * (i % 2)));
  open(4.62, [...cowl, ...side]);
  const back = (z, top) => push(z, [[0, top], [0.3, top], [0.56, top - 0.03], [1.02, 0.08], [1.2, -0.06], [1.72, -0.34], [2.3, -0.64], [2.38, -1.4], [1.45, -1.86], [0, -1.88]]);
  open(BACK + 0.004, [...cowl, ...side]);
  back(BACK, 0.24);
  back(4.02, 0.32);
  back(4.0, 0.5);
  push(3.3, [[0, 0.51], [0.35, 0.51], [0.62, 0.47], [1.02, 0.12], [1.2, -0.02], [1.6, -0.24], [1.95, -0.5], [2.02, -1.16], [1.4, -1.8], [0, -1.84]]);
  push(2.95, [[0, 0.51], [0.36, 0.51], [0.64, 0.47], [1.0, 0.12], [1.2, -0.02], [1.58, -0.24], [1.92, -0.48], [2.0, -0.98], [1.5, -1.3], [0, -1.6]]);
  push(2.45, [[0, 0.5], [0.36, 0.5], [0.64, 0.46], [0.95, 0.1], [1.15, -0.04], [1.5, -0.26], [1.8, -0.46], [1.8, -0.72], [1.45, -0.9], [0, -1.2]]);
  skin(head, M.hull, { name: 'Head', crease: 24 });

  both((g, s) => {
    // Grille under the cowl lip.
    for (let i = 0; i < 11; i++) {
      const t = i / 10, x = 1.27 + t * 0.95, y = -0.24 - 0.46 * t;
      box(0.03, 0.15, 0.04, x, y - 0.04, 5.1, M.steel, { parent: g, turn: [0, 0, -0.45] });
    }
    bar([1.2, -0.33, 5.06], [2.24, -0.81, 5.06], 0.05, 0.22, M.black, { parent: g });
    bar([1.18, -0.28, 5.12], [2.26, -0.78, 5.12], 0.025, 0.025, M.grey, { parent: g });
    // Gold line along the cockpit, proud of the skin.
    {
      const zs = [7.55, 7.3, 6.8, 6.3, 5.8, 5.3, 5.12], tris = [];
      const row = (z) => { const [x, y] = [sillX(z), sillY(z)], [u, v] = cheek(z)[0]; const k = z > 7.5 ? 0.5 : 1; return [[x + 0.012, y + 0.004, z], [x + (u - x) * k + 0.02, y + (v - y) * k + 0.012, z]]; };
      for (let i = 0; i + 1 < zs.length; i++) { const [a, b] = row(zs[i]), [c, d] = row(zs[i + 1]); tris.push([a, b, d], [a, d, c]); }
      soup(tris, M.gold, 'GoldLine', g);
    }
    // Blue strip along the chine, small handles, gold steps.
    bar([1.78, -1.4, 6.82], [2.18, -1.4, 6.28], 0.035, 0.05, M.lamp, { parent: g });
    bar([1.5, -1.42, 7.2], [2.36, -1.42, 6.05], 0.03, 0.025, M.grey, { parent: g });
    box(0.12, 0.05, 0.2, cheek(6.15)[1][0] - 0.05, cheek(6.15)[1][1] + 0.035, 6.15, M.black, { parent: g, turn: [0.15, 0, -0.55] });
    for (const z of [6.9, 6.0, 5.4]) box(0.05, 0.014, 0.12, sillX(z) + 0.07, sillY(z) - 0.022, z, M.orange, { parent: g, turn: [0.3, 0, -0.5] });
    box(0.05, 0.05, 0.3, 1.0, -0.755, 6.6, M.dark, { parent: g, turn: [0.3, -0.16, -0.6] });
    // Pitot blade and side hatch with its handle.
    box(0.03, 0.3, 0.36, 1.86, -1.26, 5.66, M.dark, { parent: g, turn: [0, 0, 0.5] });
    // Forward fins.
    const f = plan([830, 178], [815, 270], [860, 287], [918, 190], [918, 160], [835, 160]);
    const y = (x) => -1.38 - (x - 2.2) * 0.13;
    shell(f, (x, z) => y(x) + 0.05 + 0.03 * clamp((x - 3.4) / -1), (x, z) => y(x) - 0.05, M.hull, { parent: g, cell: 0.5, round: 0.035, crease: 40 });
    // Round thrusters: above, behind the cowl, and below.
    thruster(g, [1.45, -0.2, 3.94], [0.05, 0, -0.5], 0.3);
    thruster(g, [1.92, -1.64, 5.0], [Math.PI, 0, -0.46], 0.3);
  });
  /** Round thruster set in the skin: bezel, dark cone and nozzle. */
  function thruster(parent, [x, y, z], turn, r) {
    const g = group('', x, y, z, parent);
    g.rotation.set(...turn);
    g.translateY(0.045);
    lathe([[r * 1.12, -0.06], [r * 1.12, 0.035], [r, 0.05], [r * 0.95, 0.0], [r * 0.62, -0.03]], 0, 0, 0, M.dark, 'y', { parent: g, segments: 24 });
    cylinder(r * 0.98, 0.05, 0, -0.012, 0, M.black, 'y', { parent: g, segments: 20 });
    lathe([[r * 0.6, -0.02], [r * 0.52, 0.1], [r * 0.42, 0.13], [r * 0.36, 0.1], [r * 0.3, 0.02], [0, 0.0]], 0, 0, 0, M.burnt, 'y', { parent: g, segments: 20 });
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; box(0.02, 0.05, r * 0.36, Math.sin(a) * r * 0.78, 0.0, Math.cos(a) * r * 0.78, M.dark, { parent: g, turn: [0, a, 0] }); }
    cylinder(r * 0.14, 0.05, 0, 0.03, 0, M.steel, 'y', { parent: g, segments: 10 });
  }

  // Three slots and the light bar on the nose.
  for (const x of [-0.13, 0, 0.13]) box(0.045, 0.04, 0.2, x, -0.97, 8.2, M.black, { turn: [0.53, 0, 0] });
  box(0.42, 0.05, 0.04, 0, -1.3, 8.72, M.steel);

  // MARK: Cockpit
  const tub = group('Cockpit', 0, 0, 0);
  {
    const p = { parent: tub };
    // Lining, floor, bulkheads.
    both((g) => {
      const wall = [7.6, 7.2, 6.8, 6.3, 5.8, 5.3, 4.9, 4.55];
      const tris = [];
      for (let i = 0; i + 1 < wall.length; i++) {
        const q = (z, k) => [k ? rimX(z) - 0.035 : rimX(z) * 0.86 - 0.05, k ? rimY(z) - 0.02 : FLOOR + 0.02, z];
        const [a, b, c, d] = [q(wall[i], 0), q(wall[i + 1], 0), q(wall[i + 1], 1), q(wall[i], 1)];
        tris.push([a, c, b], [a, d, c]);
      }
      // Faces look inward, toward the axis.
      soup(tris.map(([a, b, c]) => { const n = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]); return n > 0 ? [a, c, b] : [a, b, c]; }), M.dark, 'Lining', g, 40);
      // Side consoles with switches and a strip of light.
      box(0.17, 0.5, 1.5, 0.45, -0.98, 5.75, M.dark, { parent: g, bevel: 0.03 });
      box(0.15, 0.03, 1.3, 0.45, -0.72, 5.8, M.black, { parent: g });
      for (let i = 0; i < 9; i++) for (const x of [0.41, 0.46, 0.51]) if ((i * 7 + x * 100) % 5 > 1) box(0.022, 0.022, 0.04, x, -0.695, 5.28 + i * 0.12, i % 4 === 1 ? M.red : i % 3 ? M.steel : M.orange, { parent: g });
      box(0.008, 0.01, 1.2, 0.56, rimY(5.8) - 0.09, 5.85, M.lamp, { parent: g, turn: [0.27, 0, 0] });
      for (const z of [5.0, 5.7, 6.4]) box(0.03, 0.5, 0.05, rimX(z) - 0.05, rimY(z) - 0.3, z, M.steel, { parent: g });
      // Wall fittings: hose, breaker panel, grab handle, ribs of the lining.
      box(0.02, 0.14, 0.34, rimX(5.35) - 0.075, -0.42, 5.35, M.metal, { parent: g });
      for (let i = 0; i < 10; i++) box(0.012, 0.025, 0.018, rimX(5.35) - 0.09, i % 2 ? -0.45 : -0.39, 5.22 + i * 0.028, i % 3 ? M.black : M.orange, { parent: g });
      for (let i = 0; i < 7; i++) { const a = [0.42 + Math.sin(i * 0.5) * 0.05, -1.0 + i * 0.09, 4.98 - i * 0.03], b = [0.42 + Math.sin((i + 1) * 0.5) * 0.05, -0.91 + i * 0.09, 4.95 - i * 0.03]; bar(a, b, 0.045, 0.045, i % 2 ? M.black : M.metal, { parent: g }); }
      bar([rimX(6.35) - 0.11, -0.42, 6.15], [rimX(6.35) - 0.09, -0.36, 6.4], 0.02, 0.02, M.gold, { parent: g });
      for (let i = 0; i < 5; i++) box(0.012, 0.012, 0.5, 0.36, -0.82 - i * 0.05, 5.75, i % 2 ? M.black : M.metal, { parent: g });
      // Pedals.
      box(0.12, 0.2, 0.05, 0.16, -1.12, 7.05, M.steel, { parent: g, turn: [-0.5, 0, 0] });
      box(0.05, 0.05, 0.3, 0.16, -1.26, 6.95, M.black, { parent: g });
    }, tub);
    box(0.95, 0.04, 3.0, 0, FLOOR + 0.03, 6.0, M.black, p);
    box(0.95, 1.5, 0.06, 0, -0.65, 4.56, M.dark, p);
    // Seat on its rails: pan, back, bolsters, head rest, harness.
    for (const x of [-0.2, 0.2]) box(0.06, 0.12, 0.9, x, -1.32, 5.35, M.steel, p);
    box(0.5, 0.16, 0.5, 0, -1.18, 5.4, M.black, { ...p, bevel: 0.03 });
    box(0.5, 0.13, 0.62, 0, -1.02, 5.46, M.seat, { ...p, bevel: 0.05, turn: [-0.12, 0, 0] });
    for (const x of [-0.25, 0.25]) box(0.09, 0.2, 0.56, x, -0.96, 5.44, M.red, { ...p, bevel: 0.03, turn: [-0.12, 0, 0] });
    const seat = group('', 0, -0.95, 5.13, tub);
    seat.rotation.x = -0.2;
    box(0.5, 0.86, 0.12, 0, 0.42, -0.02, M.black, { parent: seat, bevel: 0.04 });
    for (let i = 0; i < 4; i++) box(0.34, 0.17, 0.07, 0, 0.14 + i * 0.19, 0.07, M.seat, { parent: seat, bevel: 0.03 });
    for (const x of [-0.23, 0.23]) { box(0.1, 0.7, 0.16, x, 0.4, 0.07, M.seat, { parent: seat, bevel: 0.03 }); box(0.12, 0.24, 0.14, x, 0.68, 0.1, M.red, { parent: seat, bevel: 0.03 }); }
    box(0.3, 0.22, 0.13, 0, 0.95, 0.03, M.seat, { parent: seat, bevel: 0.05 });
    for (const x of [-0.18, 0.18]) box(0.06, 0.2, 0.18, x, 0.95, 0.08, M.dark, { parent: seat });
    for (const x of [-0.1, 0.1]) box(0.045, 0.62, 0.015, x, 0.5, 0.12, M.red, { parent: seat });
    box(0.09, 0.09, 0.03, 0, 0.24, 0.125, M.steel, { parent: seat });
    // Machinery behind the seat: tanks, frames, two round lamps.
    for (const x of [-0.33, 0.33]) { cylinder(0.075, 0.5, x, -0.32, 4.68, M.red, 'y', { ...p, segments: 14 }); cylinder(0.05, 0.08, x, -0.03, 4.68, M.steel, 'y', { ...p, segments: 10 }); cylinder(0.07, 0.04, x, 0.09, 4.66, M.steel, 'z', { ...p, segments: 14 }); cylinder(0.04, 0.05, x, 0.09, 4.67, M.lamp, 'z', { ...p, segments: 10 }); }
    cylinder(0.05, 0.4, 0, 0.12, 4.68, M.red, 'x', { ...p, segments: 12 });
    for (const y of [-0.5, -0.2]) box(0.8, 0.04, 0.08, 0, y, 4.64, M.steel, p);
    // Instrument panel: hood, two screens, central pillar with the sight glass.
    kit.prism([[-0.48, -0.78], [0.48, -0.78], [0.52, -0.5], [0.4, -0.4], [-0.4, -0.4], [-0.52, -0.5]], 6.62, 7.1, M.seat, { ...p, bevel: 0.04 });
    for (const x of [-0.27, 0.27]) {
      box(0.32, 0.25, 0.04, x, -0.6, 6.58, M.black, { ...p, turn: [0.25, -x * 0.9, 0] });
      box(0.28, 0.2, 0.012, x, -0.6, 6.556, M.pane, { ...p, turn: [0.25, -x * 0.9, 0] });
      const s = group('', x, -0.6, 6.548, tub); // faint bars drawn over the screen
      s.rotation.set(0.25, -x * 0.9, 0);
      for (let i = 0; i < 6; i++) box(0.04 + ((i * 37) % 5) * 0.014, 0.005, 0.003, -0.085, 0.062 - i * 0.022, 0, M.screen, { parent: s });
      for (let i = 0; i < 5; i++) box(0.006, 0.02 + ((i * 23) % 4) * 0.01, 0.003, 0.03 + i * 0.022, -0.065, 0, i === 3 ? M.orange : M.screen, { parent: s });
      for (const y of [-0.088, 0.088]) box(0.25, 0.003, 0.003, 0, y, 0, M.screen, { parent: s });
      box(0.05, 0.004, 0.003, 0.075, 0.03, 0, M.screen, { parent: s, turn: [0, 0, 0.9] });
      for (const q of [0.022, 0.048]) lathe([[q, 0.002], [q, -0.002], [q - 0.004, -0.002]], 0.075, 0.03, 0, M.screen, 'z', { parent: s, segments: 14 });
    }
    box(0.2, 0.52, 0.1, 0, -0.62, 6.52, M.dark, { ...p, bevel: 0.02, turn: [0.2, 0, 0] });
    box(0.15, 0.13, 0.012, 0, -0.55, 6.455, M.pane, { ...p, turn: [0.2, 0, 0] });
    for (let i = 0; i < 5; i++) box(0.11 - (i % 3) * 0.03, 0.006, 0.004, -0.004 * i, -0.505 - i * 0.022, 6.446 + i * -0.0045, i === 1 ? M.orange : M.screen, { ...p, turn: [0.2, 0, 0] });
    for (let i = 0; i < 3; i++) for (const x of [-0.05, 0, 0.05]) box(0.026, 0.02, 0.015, x, -0.68 - i * 0.035, 6.49 - i * 0.005, i ? M.steel : M.orange, p);
    for (const x of [-0.12, 0.12]) box(0.018, 0.3, 0.03, x, -0.24, 6.6, M.steel, { ...p, turn: [0.12, 0, 0] });
    box(0.25, 0.018, 0.03, 0, -0.09, 6.62, M.steel, p);
    box(0.22, 0.28, 0.008, 0, -0.24, 6.6, M.glass, { ...p, turn: [0.12, 0, 0] });
    // Long dark cowls that run to the nose on both sides of the leg well.
    for (const x of [-0.3, 0.3]) box(0.3, 0.2, 0.5, x * 0.9, -0.74, 7.3, M.seat, { ...p, bevel: 0.05, turn: [0.3, 0, 0] });
    // Stick (right hand) and throttle (left hand).
    for (const [x, tilt] of [[-0.42, 0.12], [0.42, -0.3]]) {
      box(0.13, 0.05, 0.2, x, -0.69, 5.95, M.steel, p);
      const h = group('', x, -0.68, 5.95, tub);
      h.rotation.x = tilt;
      cylinder(0.022, 0.12, 0, 0.05, 0, M.steel, 'y', { parent: h, segments: 8 });
      box(0.05, 0.15, 0.06, 0, 0.16, 0, M.black, { parent: h, turn: [0.15, 0, 0] });
      box(0.06, 0.05, 0.08, 0, 0.245, 0.01, M.black, { parent: h });
      box(0.018, 0.018, 0.018, 0.015, 0.275, 0.01, M.red, { parent: h });
      box(0.014, 0.05, 0.02, 0, 0.19, 0.042, M.orange, { parent: h });
    }
  }

  // MARK: Canopy, hinged at its rear edge.
  const HINGE = [0, 0.36, 3.98];
  const canopy = group('Canopy', ...HINGE);
  {
    const inside = new THREE.Group();
    inside.position.set(...HINGE.map((v) => -v));
    canopy.add(inside);
    const p = { parent: inside };
    const crown = curve([[7.86, -0.76], [7.7, -0.68], [7.37, -0.5], [7.0, -0.25], [6.6, -0.02], [6.2, 0.15], [5.9, 0.25], [5.5, 0.35], [5.1, 0.42], [4.6, 0.48], [4.0, 0.52]]);
    const N = 26;
    const arch = (z, grow = 0) => Array.from({ length: N + 1 }, (_, i) => {
      const a = (i / N) * Math.PI, c = Math.cos(a), sn = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.85) * (rimX(z) + 0.01 + grow);
      return [x, rimY(z) + 0.02 + Math.pow(sn, 0.8) * (crown(z) - rimY(z) + grow), z];
    });
    /** Thin curved sheet through arches, closed underneath by its own inner face. */
    const sheet = (zs, material, thick, grow = 0) => {
      const outer = zs.map((z) => arch(z, grow)), inner = zs.map((z) => arch(z, grow - thick));
      const tris = [];
      const quad = (a, b, c, d) => tris.push([a, b, c], [a, c, d]);
      for (let i = 0; i + 1 < zs.length; i++) {
        for (let j = 0; j < N; j++) {
          quad(outer[i][j], outer[i][j + 1], outer[i + 1][j + 1], outer[i + 1][j]);
          quad(inner[i][j], inner[i + 1][j], inner[i + 1][j + 1], inner[i][j + 1]);
        }
        for (const [j, turn] of [[0, true], [N, false]]) {
          const q = [outer[i][j], outer[i + 1][j], inner[i + 1][j], inner[i][j]];
          quad(...(turn ? q : q.reverse()));
        }
      }
      for (const [i, turn] of [[0, true], [zs.length - 1, false]]) for (let j = 0; j < N; j++) {
        const q = [outer[i][j], inner[i][j], inner[i][j + 1], outer[i][j + 1]];
        quad(...(turn ? q : q.reverse()));
      }
      return soup(tris, material, null, inside, 40);
    };
    const between = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
    sheet([7.84, 7.76, 7.66, 7.55], M.glass, 0.02);
    sheet(between(7.5, 5.14, 14), M.glass, 0.02);
    sheet([7.56, 7.49], M.dark, 0.05, 0.012); // front arch
    sheet([5.2, 5.1], M.dark, 0.07, 0.014);
    sheet([5.1, 4.9, 4.6, 4.3, 4.0], M.grey, 0.06, 0.012); // metal hood behind the glass
    // Rim, following the opening.
    both((g) => {
      const zs = [7.84, 7.74, 7.6, 7.4, 7.15, 6.85, 6.5, 6.1, 5.6, 5.1, 4.6, 4.02];
      skin(zs.map((z) => { const x = rimX(z), y = rimY(z); return [[x + 0.06, y + 0.005, z], [x + 0.055, y + 0.05, z], [x - 0.005, y + 0.075, z], [x - 0.04, y + 0.05, z], [x - 0.04, y, z]]; }), M.dark, { parent: g, crease: 50 });
      box(0.05, 0.05, 0.2, 0.48, rimY(5.0) - 0.0, 4.9, M.steel, { parent: g });
      for (const z of [5.3, 6.2]) box(0.04, 0.05, 0.12, rimX(z) - 0.05, rimY(z) + 0.02, z, M.steel, { parent: g });
      // Struts of the lid.
      bar([0.3, 0.42, 4.95], [0.42, 0.2, 4.1], 0.04, 0.05, M.steel, { parent: g });
    }, inside);
    // Plate and mirror housing on the hood.
    kit.slab([[5.02, 0.46], [4.86, 0.56], [4.05, 0.62], [3.95, 0.6], [3.95, 0.45]], -0.36, 0.36, M.grey, { ...p, bevel: 0.03 });
    box(0.5, 0.03, 0.46, 0, 0.6, 4.42, M.paint, { ...p, turn: [0.07, 0, 0] });
    for (const x of [-0.31, 0.31]) cylinder(0.03, 0.05, x, 0.55, 4.9, M.steel, 'z', { ...p, segments: 8 });
    box(0.36, 0.07, 0.03, 0, 0.5, 4.96, M.black, { ...p, turn: [0.5, 0, 0] });
  }

  // MARK: Nose cannon: four barrels on a turret under the chin.
  {
    const g = group('NoseGun', 0, -1.95, 8.3);
    const p = { parent: g };
    slab([[0.5, 0.3], [-0.55, 0.3], [-0.72, 0.05], [-0.72, -0.12], [0.2, 0.04]], -0.3, 0.3, M.black, { ...p, bevel: 0.05 });
    both((s) => {
      slab([[0.36, 0.22], [0.42, -0.05], [0.1, -0.12], [-0.66, -0.14], [-0.6, 0.22]], 0.26, 0.36, M.dark, { parent: s, bevel: 0.02 });
      cylinder(0.13, 0.12, 0.26, 0, 0.1, M.steel, 'x', { parent: s, segments: 18 });
      cylinder(0.07, 0.16, 0.27, 0, 0.1, M.black, 'x', { parent: s, segments: 14 });
      cylinder(0.06, 0.5, 0.2, -0.24, -0.1, M.black, 'z', { parent: s, segments: 10 });
    }, g);
    lathe([[0, -0.28], [0.14, -0.27], [0.25, -0.22], [0.32, -0.13], [0.34, -0.05], [0.34, 0.05], [0.32, 0.13], [0.25, 0.22], [0.14, 0.27], [0, 0.28]], 0, -0.18, -0.28, M.black, 'x', { ...p, segments: 26 });
    for (const x of [-0.07, 0.07]) lathe([[0.345, -0.012], [0.36, -0.012], [0.36, 0.012], [0.345, 0.012]], x * 0.6, -0.18, -0.28, M.steel, 'x', { ...p, segments: 26 });
    cylinder(0.19, 0.5, 0, 0, 0.22, M.dark, 'z', { ...p, segments: 20 });
    cylinder(0.15, 0.2, 0, 0, 0.52, M.black, 'z', { ...p, segments: 18 });
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3, x = Math.cos(a) * 0.085, y = Math.sin(a) * 0.085;
      cylinder(0.026, 1.32, x, y, 1.18, M.burnt, 'z', { ...p, segments: 8 });
      cylinder(0.034, 0.16, x, y, 1.8, M.black, 'z', { ...p, segments: 8 });
      box(0.05, 0.05, 0.14, Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.3, M.black, p);
    }
    for (const z of [0.72, 1.42]) cylinder(0.13, 0.05, 0, 0, z, M.dark, 'z', { ...p, segments: 18 });
    bar([0, -0.42, -0.3], [0, -0.1, 0.1], 0.2, 0.1, M.dark, p);
  }

  // MARK: Spine: the pale back behind the cockpit, then the grey cover between the engines.
  const half = (z, list) => ({ z, p: [...list, [0, list.at(-1)[1], 0], ...[...list].reverse().map(([x, y, r]) => (r === undefined ? [-x, y] : [-x, y, r]))] });
  loft([
    half(3.9, [[0.62, 0], [0.62, 0.46], [0.36, 0.52]]), half(3.2, [[0.88, 0], [0.86, 0.32], [0.38, 0.53]]), half(1.1, [[0.85, 0], [0.82, 0.4], [0.4, 0.56]]),
    half(-1.3, [[0.72, 0], [0.7, 0.42], [0.4, 0.54]]), half(-3.1, [[0.5, 0], [0.48, 0.4], [0.32, 0.48]]),
  ], M.hull, { name: 'Spine', crease: 24 });
  loft([
    half(-2.92, [[0.36, 0.1], [0.36, 0.5], [0.26, 0.55]]), half(-3.8, [[0.58, 0], [0.58, 0.46], [0.3, 0.66]]), half(-5.8, [[0.62, -0.1], [0.62, 0.42], [0.32, 0.62]]),
    half(-7.4, [[0.6, -0.3], [0.6, 0.3], [0.32, 0.46]]), half(-8.62, [[0.47, -0.28], [0.47, 0.16], [0.3, 0.27]]), half(-8.75, [[0.42, -0.22], [0.42, 0.1], [0.28, 0.2]]),
  ], M.hull, { name: 'TailSpine', crease: 24 });
  for (const x of [-0.14, -0.047, 0.047, 0.14]) bar([x, 0.6, -3.75], [x, 0.62, -5.3], 0.045, 0.08, M.black);
  slab([[-3.6, 0.55], [-3.72, 0.66], [-5.3, 0.65], [-5.5, 0.55]], -0.22, 0.22, M.dark, { bevel: 0.03 });
  // Its end plate: a lit slot in a pale frame.
  loft([half(-8.74, [[0.44, -0.2], [0.44, 0.08], [0.34, 0.15]]), half(-8.8, [[0.44, -0.2], [0.44, 0.08], [0.34, 0.15]])], M.steel);
  loft([half(-8.78, [[0.38, -0.15], [0.38, 0.05], [0.3, 0.1]]), half(-8.815, [[0.38, -0.15], [0.38, 0.05], [0.3, 0.1]])], M.black);
  box(0.6, 0.035, 0.03, 0, -0.03, -8.82, M.glow);
  for (const x of [-0.27, 0.27]) for (let i = 0; i < 5; i++) box(0.12, 0.02, 0.03, x, 0.478, -7.1 - i * 0.07, M.black);
// Lamps, handholds and sockets on the back.
  for (const x of [-0.33, 0.33]) { box(0.16, 0.02, 0.15, x, 0.555, 1.05, M.black); box(0.17, 0.03, 0.02, x, 0.56, 1.14, M.metal); }
  for (let i = 0; i < 5; i++) box(0.12, 0.018, 0.03, 0, 0.555, 2.8 - i * 0.065, M.black);
  for (const [x, z] of [[-0.3, 0], [0.3, 0], [-0.3, -2.0], [0.3, -2.0]]) cylinder(0.03, 0.02, x, 0.55, z, M.metal, 'y', { segments: 8 });
  // Radiator under it.
  slab([[-6.0, -0.2], [-6.0, -0.75], [-6.3, -0.95], [-7.2, -0.62], [-8.5, -0.35], [-8.5, -0.2]], -0.55, 0.55, M.dark, { bevel: 0.05 });
  for (let i = 0; i < 6; i++) bar([-0.42 + i * 0.168, -0.94, -6.35], [-0.42 + i * 0.168, -0.44, -8.35], 0.05, 0.12, M.black);

  // Core: the shadowed structure between the engines and the belly pod.
  slab([[2.9, 0.1], [2.9, -1.5], [1.5, -1.6], [-4.6, -1.6], [-5.4, -1.2], [-6.2, -1.0], [-6.2, 0.1]], -0.8, 0.8, M.dark, { bevel: 0.08 });

  // MARK: Engines
  both((g, s) => {
    const body = [
      { z: 2.75, p: [[1.1, 0.0], [1.5, -0.1], [1.8, -0.36], [1.92, -0.6], [1.75, -0.92], [0.8, -1.05], [0.55, -0.4]] },
      { z: 1.75, p: [[0.92, 0.5], [1.5, 0.5], [1.92, 0.05], [2.0, -0.5], [1.86, -0.98], [0.85, -1.12], [0.5, -0.3]] },
      { z: 1.0, p: [[0.86, 0.71], [1.42, 0.73], [2.0, 0.24], [2.05, -0.5], [1.88, -1.0], [0.82, -1.14], [0.45, -0.3]] },
      { z: -0.2, p: [[0.82, 0.7], [1.4, 0.7], [2.05, 0.23], [2.12, -0.48], [1.92, -1.02], [0.8, -1.16], [0.4, -0.3]] },
      { z: -3.0, p: [[0.6, 0.62], [1.3, 0.65], [1.99, 0.2], [2.1, -0.45], [1.88, -1.0], [0.72, -1.12], [0.35, -0.3]] },
      { z: -5.6, p: [[0.6, 0.55], [1.27, 0.58], [1.98, 0.14], [2.12, -0.42], [1.94, -0.94], [0.8, -1.0], [0.4, -0.3]] },
      { z: -7.36, p: [[0.62, 0.46], [1.25, 0.5], [1.97, 0.08], [2.1, -0.4], [1.94, -0.84], [0.95, -0.88], [0.5, -0.3]] },
      { z: -7.38, p: [[0.67, 0.41], [1.23, 0.45], [1.92, 0.05], [2.05, -0.4], [1.9, -0.79], [0.98, -0.83], [0.55, -0.3]] },
      { z: -7.45, p: [[0.67, 0.41], [1.23, 0.45], [1.92, 0.05], [2.05, -0.4], [1.9, -0.79], [0.98, -0.83], [0.55, -0.3]] },
      { z: -7.47, p: [[0.62, 0.46], [1.25, 0.5], [1.97, 0.08], [2.1, -0.4], [1.94, -0.84], [0.95, -0.88], [0.5, -0.3]] },
      { z: -8.2, p: [[0.68, 0.36], [1.27, 0.42], [2.03, 0.04], [2.14, -0.36], [1.98, -0.8], [1.05, -0.84], [0.62, -0.3]] },
      { z: -8.98, p: [[0.94, 0.12], [1.3, 0.2], [2.0, -0.02], [2.12, -0.36], [1.96, -0.74], [1.2, -0.68], [0.86, -0.3]] },
      { z: -9.02, p: [[0.99, 0.07], [1.3, 0.15], [1.96, -0.05], [2.07, -0.36], [1.92, -0.7], [1.22, -0.64], [0.91, -0.3]] },
    ];
    loft(body, M.hull, { parent: g, name: 'Engine', crease: 24 });
    // Raised intake: two cheeks, a dark throat and its slats, all along the slope.
    const wall = [[3.22, -0.3], [3.12, -0.16], [1.95, 0.66], [1.72, 0.77], [1.0, 0.75], [0.7, 0.5], [2.4, -0.4]];
    const lean = group('', 1.4, 0, 0, g);
    lean.rotation.z = -0.13;
    const intake = new THREE.Group();
    intake.position.x = -1.4;
    lean.add(intake);
    slab(wall, 1.62, 1.74, M.grey, { parent: intake, bevel: 0.03 });
    slab(wall, 1.04, 1.13, M.grey, { parent: intake, bevel: 0.03 });
    slab([[3.05, -0.32], [1.88, 0.5], [1.7, 0.62], [1.0, 0.6], [1.0, 0.1], [2.4, -0.4]], 1.08, 1.68, M.black, { parent: intake, bevel: 0.01 });
    slab([[2.12, 0.53], [1.72, 0.77], [1.0, 0.755], [0.72, 0.5], [1.6, 0.4]], 1.06, 1.7, M.grey, { parent: intake, bevel: 0.03 });
    box(0.5, 0.05, 0.12, 1.375, -0.2, 3.02, M.gold, { parent: intake, turn: [0.6, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const x = 1.2 + i * 0.12;
      slab([[2.86, -0.18], [2.78, -0.02], [1.9, 0.62], [1.72, 0.64], [1.72, 0.5]], x, x + 0.045, M.dark, { parent: intake, bevel: 0.012 });
      bar([x + 0.022, 0.02, 2.76], [x + 0.022, 0.6, 1.96], 0.02, 0.012, M.black, { parent: intake });
    }
    // Fairing from the intake down to the shoulder.
    skin([[3.18, 0.04], [2.5, 0.14], [1.6, 0.26], [0.9, 0.2], [0.2, -0.12]].map(([z, d], i) => { const top = [-0.28, 0.16, 0.6, 0.62, 0.45][i]; return [[1.7, top, z], [1.74 + d, top - 0.18 - d * 1.05, z], [1.72 + d, top - 0.4 - d, z], [1.5, top - 0.5 - d, z], [1.5, top, z]]; }), M.hull, { parent: g, crease: 24 });
    // Ducts under the body, with the blue strip.
    skin([[2.6, 0.85, 1.3], [0, 0.85, 1.32], [-2.2, 0.85, 1.34], [-4.4, 0.85, 1.3], [-5.2, 0.9, 1.2]].map(([z, a, b], i) => { const y = [-1.05, -1.14, -1.14, -1.1, -1.0][i], d = [0.12, 0.2, 0.22, 0.16, 0.02][i]; return [[a, y + 0.1, z], [a, y - d, z], [b, y - d * 0.9, z], [b + 0.2, y + 0.1, z]]; }), M.hull, { parent: g, crease: 24 });
    bar([2.105, -0.82, -1.0], [2.105, -0.8, -2.05], 0.035, 0.035, M.lamp, { parent: g });
    // Small fittings on the back.
    box(0.3, 0.025, 0.5, 1.12, 0.72, 0.62, M.paint, { parent: g });
    for (const z of [-0.6, -2.0, -6.4]) box(0.05, 0.03, 0.16, 1.62, 0.5 + z * 0.012, z, M.black, { parent: g, turn: [0, 0, -0.6] });
    for (const [z, x] of [[2.0, 1.95], [-1.4, 2.095], [-4.6, 2.09]]) box(0.025, 0.16, 0.28, x, -0.32, z, M.dark, { parent: g });
    // Upper blade near the seam, and its twin below.
    shell(plan([1833, 126], [1860, 118], [1962, 120], [1976, 127], [1972, 138], [1862, 147], [1836, 142]), (x, z) => 0.6 - (x - 1.25) * 0.5 + (z + 7.5) * 0.05, (x) => 0.35 - (x - 1.25) * 0.5, M.grey, { parent: g, cell: 0.5, round: 0.04 });
    box(0.05, 0.03, 0.2, 1.61, 0.4, -7.95, M.amber, { parent: g, turn: [0.05, 0, -0.45] });
    slab([[-6.8, -0.86], [-7.0, -1.02], [-7.7, -1.0], [-7.75, -0.82]], 1.28, 1.42, M.grey, { parent: g, bevel: 0.03 });
    box(0.06, 0.05, 0.1, 1.35, -1.02, -7.7, M.amber, { parent: g });
    // Exposed pipes at the root of the nozzle.
    for (let i = 0; i < 5; i++) bar([0.9 + i * 0.05, -0.05 - i * 0.12, -8.5], [1.02 + i * 0.05, -0.1 - i * 0.1, -9.25], 0.045, 0.045, i % 2 ? M.steel : M.black, { parent: g });
    box(0.3, 0.3, 0.3, 1.08, -0.3, -8.95, M.black, { parent: g });

    // Nozzle: a flattened ring leaning outward, petals, a lit slot.
    const n = group('', 1.51, -0.28, 0, g);
    n.rotation.z = -0.24;
    const oval = (w, h, z) => {
      const r = h, c = w - h;
      return Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; const x = Math.cos(a) * r; return [x + (Math.abs(x) < 1e-6 ? 0 : Math.sign(x) * c), Math.sin(a) * r, z]; });
    };
    skin([oval(0.54, 0.35, -8.8), oval(0.6, 0.4, -9.02), oval(0.6, 0.4, -9.1)], M.steel, { parent: n });
    skin([oval(0.61, 0.41, -9.08), oval(0.625, 0.425, -9.12), oval(0.625, 0.425, -9.24), oval(0.61, 0.41, -9.26)], M.dark, { parent: n });
    // Outside and inside of the ring in one skin, open at the rear.
    skin([oval(0.6, 0.4, -9.2), oval(0.65, 0.44, -9.38), oval(0.65, 0.44, -9.68), oval(0.6, 0.39, -10.0), oval(0.55, 0.34, -10.16), oval(0.5, 0.29, -10.15), oval(0.46, 0.22, -9.85), oval(0.44, 0.19, -9.7)], M.burnt, { parent: n, crease: 40 });
    skin([oval(0.445, 0.195, -9.72), oval(0.445, 0.195, -9.69)], M.black, { parent: n });
    skin([oval(0.4, 0.135, -9.8), oval(0.4, 0.135, -9.66)], M.glow, { parent: n, name: 'Exhaust' });
    // Lines between the petals, bolts round the collar.
    oval(1, 1, 0).forEach((_, i) => {
      if (i % 2) return;
      const [a, b, c] = [oval(0.655, 0.445, -9.4)[i], oval(0.655, 0.445, -9.68)[i], oval(0.602, 0.392, -10.02)[i]];
      bar(a, b, 0.018, 0.018, M.black, { parent: n }); bar(b, c, 0.018, 0.018, M.black, { parent: n });
      const q = oval(0.63, 0.43, -9.18)[i]; box(0.04, 0.04, 0.07, ...q, M.steel, { parent: n });
      const t = oval(0.42, 0.165, -9.84)[i]; box(0.03, 0.03, 0.2, ...t, M.steel, { parent: n });
    });
  });

  // MARK: Belly: chin, long pod, its fins and the orange tail.
  loft([
    half(7.5, [[0.42, -1.8], [0.42, -1.86], [0.4, -1.88]]), half(7.1, [[0.62, -1.7], [0.62, -2.0], [0.5, -2.16]]), half(6.0, [[0.74, -1.7], [0.74, -2.02], [0.56, -2.2]]),
    half(4.6, [[0.92, -1.7], [0.92, -2.02], [0.66, -2.24]]), half(4.15, [[0.92, -1.7], [0.92, -1.98], [0.7, -2.18]]),
  ], M.hull, { name: 'Chin', crease: 24 });
  loft([
    half(5.5, [[0.42, -1.8], [0.42, -2.14], [0.34, -2.2]]), half(5.25, [[0.48, -1.7], [0.48, -2.2], [0.4, -2.31]]), half(3.6, [[0.72, -1.4], [0.72, -2.18], [0.54, -2.31]]), half(3.0, [[0.8, -1.25], [0.82, -1.9], [0.5, -2.12]]),
    half(1.9, [[0.8, -1.25], [0.84, -1.9], [0.52, -2.1]]), half(0.2, [[0.82, -1.35], [0.88, -1.92], [0.55, -2.2]]), half(-2.0, [[0.82, -1.35], [0.88, -1.92], [0.55, -2.14]]),
    half(-3.4, [[0.74, -1.35], [0.8, -1.88], [0.5, -2.1]]), half(-4.5, [[0.5, -1.4], [0.52, -1.84], [0.4, -2.0]]), half(-4.62, [[0.42, -1.45], [0.44, -1.8], [0.34, -1.92]]),
  ], M.hull, { name: 'BellyPod', crease: 24 });
  loft([half(-4.5, [[0.36, -1.45], [0.38, -1.82], [0.3, -1.95]]), half(-5.12, [[0.28, -1.5], [0.3, -1.76], [0.22, -1.86]])], M.orange, { crease: 24 });
  box(0.3, 0.16, 0.04, 0, -1.66, -5.13, M.gold);
  box(0.36, 0.05, 0.6, 0, -2.08, -4.1, M.grey, { bevel: 0.02 });
  for (const x of [-0.22, 0.22]) bar([x, -1.42, -5.1], [x, -1.2, -5.0], 0.04, 0.05, M.steel);
  bar([-0.22, -1.42, -5.1], [0.22, -1.42, -5.1], 0.05, 0.05, M.steel);
  // Shoulders behind the pod, where the hull closes under the engines.
  loft([half(-4.9, [[1.2, -0.7], [1.22, -1.05], [1.0, -1.25]]), half(-5.4, [[1.24, -0.7], [1.25, -1.1], [1.0, -1.3]]), half(-6.0, [[1.2, -0.7], [1.15, -1.0], [0.9, -1.12]]), half(-6.3, [[1.0, -0.7], [0.95, -0.85], [0.7, -0.95]])], M.hull, { name: 'TailBlock', crease: 24 });
  bar([-1.05, -1.18, -5.95], [1.05, -1.18, -5.95], 0.05, 0.05, M.steel);
  both((g) => {
    // Gun-shaped blisters and scoops on the pod.
    lathe([[0, -0.85], [0.05, -0.8], [0.09, -0.5], [0.1, 0.4], [0.07, 0.78], [0, 0.82]], 0.6, -2.08, -2.6, M.hull, 'z', { parent: g, segments: 12 });
    box(0.05, 0.28, 0.9, 0.87, -1.72, -0.3, M.black, { parent: g, bevel: 0.01 });
    for (let i = 0; i < 5; i++) box(0.07, 0.025, 0.84, 0.875, -1.61 - i * 0.055, -0.3, M.grey, { parent: g });
    box(0.05, 0.07, 1.1, 0.62, -1.66, 1.6, M.dark, { parent: g });
    slab([[7.0, -1.9], [6.8, -1.78], [4.3, -1.78], [4.2, -2.0], [6.8, -2.02]], 0.72, 0.8, M.grey, { parent: g, bevel: 0.02 });
    // Ventral fins, their trailing edge lit.
    const y = (x) => -1.93 - (x - 0.5) * 0.23;
    shell([[0.35, Z(1560)], ...plan([1545, 75], [1640, 195], [1695, 185], [1650, 35])], (x) => y(x) + 0.045, (x) => y(x) - 0.045, M.paint, { parent: g, cell: 0.6, round: 0.03 });
    shell(plan([1590, 100], [1645, 172], [1672, 166], [1640, 80]), (x) => y(x) + 0.053, (x) => y(x) - 0.053, M.grey, { parent: g, cell: 0.8, round: 0.01 });
    const a = at(1680, 130), b = at(1694, 180);
    bar([a[0], y(a[0]), a[1] - 0.03], [b[0], y(b[0]), b[1]], 0.03, 0.03, M.lamp, { parent: g });
    bar([0.5, -1.94, -3.4], [0.72, -1.99, -3.4], 0.07, 0.06, M.steel, { parent: g }); bar([0.42, -1.92, -4.3], [0.62, -1.97, -4.3], 0.07, 0.06, M.steel, { parent: g });
  });

  // MARK: Wings
  const mid = (x) => -0.1 - (x - 2.3) * 0.197;
  const edge = plan([1255, 150], [1290, 192], [1400, 320], [1510, 420], [1500, 422], [1462, 540], [1465, 616], [1600, 616], [1802, 424], [1940, 307], [1840, 262], [1840, 150]);
  const lead = curve([[1.8, 0.4], [2.34, 0], [3.9, -1.37], [5.12, -2.66], [5.15, -2.6], [6.59, -2.12], [7.5, -2.16]]);
  const trail = curve([[1.8, -6.7], [3.2, -6.75], [3.74, -7.95], [5.17, -6.27], [7.5, -3.8]]);
  const thick = curve([[1.8, 0.5], [2.3, 0.44], [3.6, 0.28], [5.1, 0.22], [7.5, 0.12]]);
  const wingT = (x, z) => (thick(x) / 2) * Math.min(1, 0.3 + clamp((lead(x) - z) / 0.55) * 0.7, 0.16 + clamp((z - trail(x)) / 1.5) * 0.84);
  both((g, s) => {
    shell(edge, (x, z) => mid(x) + wingT(x, z), (x, z) => mid(x) - wingT(x, z), M.hull, { parent: g, name: 'Wing', cell: 0.3, round: 0.03, crease: 22 });
    // Panels a finger proud of the skin, above and below.
    const plates = [
      [[1405, 232], [1535, 212], [1552, 285], [1450, 290]], [[1700, 214], [1822, 262], [1755, 285], [1690, 282]], [[1690, 335], [1790, 335], [1700, 408], [1672, 408]],
      [[1488, 452], [1622, 452], [1560, 545], [1474, 545]], [[1470, 560], [1550, 560], [1522, 606], [1470, 606]], [[1530, 340], [1585, 340], [1580, 392], [1535, 392]],
    ];
    for (const q of plates) {
      const line = rounded(plan(...q), 0.05, 2);
      shell(line, (x, z) => mid(x) + wingT(x, z) + 0.014, (x, z) => mid(x) + wingT(x, z) - 0.02, M.hull, { parent: g, cell: 0.6, round: 0.008, crease: 22 });
      shell(line, (x, z) => mid(x) - wingT(x, z) + 0.02, (x, z) => mid(x) - wingT(x, z) - 0.014, M.hull, { parent: g, cell: 0.6, round: 0.008, crease: 22 });
    }
    // Lit leading edge, root lamp.
    for (const [a, b] of [[5.55, 6.15], [6.25, 6.5]]) bar([a, mid(a), lead(a) + 0.015], [b, mid(b), lead(b) + 0.015], 0.05, 0.045, M.lamp, { parent: g });
    box(0.05, 0.13, 0.05, 2.5, mid(2.5), lead(2.5) + 0.02, M.lamp, { parent: g, turn: [0, 0, -0.2] });
    // Latches standing on the skin, one per hardpoint.
    for (const [px, d] of [[1475, 224], [1605, 368], [1515, 587]]) {
      const [x, z] = at(px, d), y = mid(x) + wingT(x, z);
      box(0.15, 0.08, 0.3, x, y + 0.02, z + 0.18, M.paint, { parent: g, turn: [0, 0, -0.2] });
      box(0.1, 0.06, 0.3, x, y + 0.05, z - 0.14, M.black, { parent: g, turn: [0.05, 0, -0.2] });
      box(0.17, 0.05, 0.08, x, y + 0.05, z + 0.1, M.steel, { parent: g, turn: [0, 0, -0.2] });
      box(0.16, 0.06, 0.8, x, mid(x) - wingT(x, z) - 0.02, z, M.dark, { parent: g, turn: [0, 0, -0.2] });
    }
    // Root fairing against the engine, flap hinges.
    box(0.16, 0.12, 4.6, 2.1, -0.02, -4.0, M.paint, { parent: g, bevel: 0.05 });
    for (const [x, z] of [[6.7, -4.2], [5.7, -5.2], [4.6, -6.5]]) box(0.07, 0.07, 0.34, x, mid(x) - 0.08, z, M.grey, { parent: g });
    const lines = [[5.17, -3.9], [3.7, -5.3]];
    for (const [x, z] of lines) box(0.04, 0.03, 0.3, x, mid(x) + wingT(x, z) + 0.01, z, M.black, { parent: g });

    // MARK: Fan pod through the wing.
    const px = 3.64, py = -0.33;
    const pod = group('', px, py, 0, g);
    lathe([[0, -8.2], [0.13, -8.2], [0.145, -8.14], [0.2, -6.5], [0.23, -5.05], [0.25, -5.02], [0.25, -4.8], [0.225, -4.78], [0.23, -4.72], [0.25, -4.7], [0.27, -4.0], [0.27, -3.62], [0.245, -3.6], [0.245, -3.54], [0.26, -3.52], [0.2, -2.72], [0.18, -2.68], [0.18, -2.6], [0.2, -2.58], [0.16, -1.9], [0.14, -1.86], [0, -1.86]], 0, 0, 0, M.paint, 'z', { parent: pod, segments: 20, crease: 30 });
    for (const z of [-4.92, -3.75]) lathe([[0.27, -0.02], [0.285, -0.02], [0.285, 0.02], [0.27, 0.02]], 0, 0, z, M.dark, 'z', { parent: pod, segments: 20 });
    lathe([[0.13, -0.03], [0.15, -0.03], [0.15, 0.03], [0.13, 0.03]], 0, 0, -8.18, M.steel, 'z', { parent: pod, segments: 20 });
    lathe([[0.12, 0.012], [0, 0.012]], 0, 0, -8.215, M.black, 'z', { parent: pod, segments: 16 });
    for (const up of [1, -1]) {
      // Tall grilled box, above and below.
      slab([[-3.9, 0.1], [-3.96, 0.42], [-4.06, 0.5], [-4.66, 0.5], [-4.76, 0.42], [-4.82, 0.1]].map(([z, y]) => [z, y * up]), -0.24, 0.24, M.metal, { parent: pod, bevel: 0.06 });
      slab([[-4.0, 0.38], [-4.1, 0.54], [-4.62, 0.54], [-4.72, 0.38]].map(([z, y]) => [z, y * up]), -0.17, 0.17, M.dark, { parent: pod, bevel: 0.04 });
      for (let i = 0; i < 9; i++) box(0.2, 0.03, 0.022, 0, 0.55 * up, -4.14 - i * 0.055, i % 2 ? M.black : M.steel, { parent: pod });
      box(0.6, 0.03, 1.1, 0, up > 0 ? 0.03 : -0.12, -4.36, M.dark, { parent: pod, turn: [0, 0, -0.2] });
      for (const e of [-0.62, 0.62]) for (let i = -2; i <= 2; i++) box(0.05, 0.035, 0.06, i * 0.1, (up > 0 ? 0.045 : -0.135) - i * 0.02, -4.36 + e * 0.86, i % 2 ? M.black : M.gold, { parent: pod, turn: [0, 0.6, -0.2] });
    }

    // MARK: Weapons under the wing: repeater, large missile, pair of small ones.
    const gx = 4.45, gy = mid(gx);
    slab([[-2.7, 0.05], [-2.9, -0.3], [-3.7, -0.3], [-3.9, 0.05]], gx - 0.06, gx + 0.06, M.paint, { parent: g, bevel: 0.03 }).position.y = gy - 0.1;
    const gun = group('', gx, gy - 0.62, -3.1, g);
    slab([[0.45, 0.16], [0.5, -0.08], [0.2, -0.16], [-0.9, -0.18], [-1.25, -0.1], [-1.3, 0.1], [-0.9, 0.2], [0.2, 0.22]], -0.12, 0.12, M.black, { parent: gun, bevel: 0.04 });
    for (const [z, y, h] of [[0.2, 0.2, 0.1], [-0.2, 0.22, 0.14], [-0.6, 0.2, 0.12], [-1, 0.12, 0.12]]) box(0.2, h, 0.24, 0, y, z, M.dark, { parent: gun });
    for (const e of [-0.13, 0.13]) { box(0.05, 0.14, 0.6, e, 0, -0.3, M.dark, { parent: gun }); box(0.03, 0.05, 0.9, e * 1.1, -0.1, -0.4, M.steel, { parent: gun }); }
    lathe([[0, -0.1], [0.18, -0.1], [0.2, 0], [0.18, 0.1], [0, 0.1]], 0, -0.16, -0.75, M.black, 'x', { parent: gun, segments: 16 });
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3 + 0.5; cylinder(0.035, 1.35, Math.cos(a) * 0.065, Math.sin(a) * 0.065, 1.1, M.black, 'z', { parent: gun, segments: 8 }); }
    for (const z of [0.6, 1.0, 1.4, 1.7]) cylinder(0.125, z > 1.5 ? 0.16 : 0.06, 0, 0, z, M.dark, 'z', { parent: gun, segments: 12 });

    const missile = (x, y, front, length, r) => {
      const m = group('', x, y, front - length, g);
      lathe([[0, 0], [r * 0.75, 0], [r, length * 0.03], [r, length * 0.6], [r * 1.06, length * 0.61], [r * 1.06, length * 0.68], [r, length * 0.69], [r, length * 0.74]], 0, 0, 0, M.black, 'z', { parent: m, segments: 14 });
      lathe([[r, length * 0.74], [r * 0.9, length * 0.82], [r * 0.45, length * 0.94], [0, length]], 0, 0, 0, M.steel, 'z', { parent: m, segments: 14 });
      for (const k of [0.24, 0.5]) cylinder(r * 1.05, 0.05, 0, 0, length * k, M.steel, 'z', { parent: m, segments: 14 });
      cylinder(r * 0.55, 0.06, 0, 0, -0.01, M.burnt, 'z', { parent: m, segments: 10 });
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Group(); f.rotation.z = Math.PI / 4 + (i * Math.PI) / 2; m.add(f);
        for (const [a, b, h] of [[0.0, 0.1, 1.0], [0.24, 0.42, 0.9]]) soup(((q) => [[q[0], q[1], q[2]], [q[0], q[2], q[3]], [q[2], q[1], q[0]], [q[3], q[2], q[0]]])([[r, 0, length * a + 0.02], [r + r * h, 0, length * a + 0.02], [r + r * h, 0, length * (b - 0.03)], [r, 0, length * b + 0.02]]), M.dark, null, f, 20);
      }
      return m;
    };
    const [mx, mz] = at(1420, 224);
    missile(mx, mid(mx) - 0.62, mz, 2.95, 0.15);
    slab([[-1.1, 0], [-1.9, -0.42], [-3.6, -0.42], [-3.9, 0]], mx - 0.05, mx + 0.05, M.paint, { parent: g, bevel: 0.02 }).position.y = mid(mx) - 0.12;
    for (const d of [568, 596]) missile(d / PX, mid(7.1) - 0.32, Z(1458), 1.85, 0.085);
    slab([[-2.3, 0], [-2.5, -0.26], [-3.3, -0.26], [-3.5, 0]], 7.04, 7.16, M.dark, { parent: g, bevel: 0.02 }).position.y = mid(7.1) - 0.02;
    box(0.3, 0.05, 0.7, 7.1, mid(7.1) - 0.26, -2.95, M.steel, { parent: g });

    // MARK: Wing tip: sensor pod and its two swept fins.
    const tx = 7.68, ty = mid(7.68) + 0.0;
    const tip = group('', tx, ty, 0, g);
    lathe([[0, -3.95], [0.13, -3.95], [0.165, -3.9], [0.165, -2.03], [0.145, -2.02], [0.145, -1.98], [0.165, -1.97], [0.165, -1.7], [0.145, -1.69], [0.145, -1.66], [0.165, -1.65], [0.165, -1.52], [0.14, -1.42], [0.08, -1.34], [0, -1.31]], 0, 0, 0, M.paint, 'z', { parent: tip, segments: 18 });
    for (const z of [-1.67, -2.0, -3.7]) lathe([[0.16, -0.02], [0.172, -0.02], [0.172, 0.02], [0.16, 0.02]], 0, 0, z, M.black, 'z', { parent: tip, segments: 18 });
    cylinder(0.09, 0.04, 0, 0, -3.96, M.black, 'z', { parent: tip, segments: 12 });
    box(0.2, 0.1, 1.1, -0.17, 0, -2.9, M.grey, { parent: tip, bevel: 0.03 });
    for (const up of [1, -1]) {
      const f = new THREE.Group();
      f.rotation.z = up > 0 ? -0.42 : Math.PI + 0.42;
      tip.add(f);
      const u = up > 0 ? 1 : -1;
      const blade = [[-2.1, 0.1], [-2.72, 0.7], [-4.15, 1.52], [-4.3, 1.44], [-4.1, 0.95], [-3.72, 0.55], [-3.86, 0.1]];
      slab(blade, -0.035, 0.035, M.paint, { parent: f, bevel: 0.025 });
      slab([[-2.3, 0.2], [-2.75, 0.62], [-3.0, 0.62], [-3.0, 0.2]], -0.045, 0.045, M.grey, { parent: f, bevel: 0.01 });
      slab([[-2.72, 0.72], [-4.14, 1.52], [-4.08, 1.38], [-2.92, 0.72]], -0.045, 0.045, M.grey, { parent: f, bevel: 0.01 });
      slab([[-3.2, 0.44], [-3.2, 0.56], [-3.76, 0.56], [-3.84, 0.2], [-3.7, 0.2], [-3.65, 0.44]], -0.047, 0.047, M.gold, { parent: f, bevel: 0.01 });
      slab([[-3.2, 0.8], [-3.9, 1.18], [-3.86, 1.05], [-3.35, 0.78]], -0.047, 0.047, M.paint, { parent: f, bevel: 0.01 });
      for (let i = 0; i < 3; i++) box(0.1, 0.12, 0.02, 0, 0.32, -3.12 - i * 0.07, M.black, { parent: f });
      box(0.06, 0.06, 0.4, 0, 0.16, -3.2, M.dark, { parent: f });
      if (u > 0) box(0.06, 0.05, 0.07, 0, 1.5, -4.2, s > 0 ? M.navRed : M.navGreen, { parent: f });
    }
  });

  // MARK: Tail fins and stabilizers
  const LEAN = 0.37;
  const FIN = { x: 1.98, y: 0.12 };
  both((g, s) => {
    const f = group('', FIN.x, FIN.y, 0, g);
    f.rotation.z = -LEAN;
    // Outline in the side view, raised to the fin's own height.
    const q = flank(2.4), k = 1 / Math.cos(LEAN);
    const o = (px, py) => { const [z, y] = q(px, py); return [z, (y - FIN.y) * k]; };
    slab([o(1806, 735), o(1806, 560), o(1832, 535), o(2055, 443), o(2086, 445), o(2160, 540), o(2292, 690), o(2292, 735)], -0.05, 0.05, M.fin, { parent: f, bevel: 0.03 });
    slab([o(1793, 735), o(1793, 550), o(1845, 528), o(1858, 545), o(1850, 735)], -0.085, 0.085, M.grey, { parent: f, bevel: 0.05 });
    slab([o(1964, 480), o(2055, 440), o(2087, 442), o(2098, 455), o(1970, 498)], -0.058, 0.058, M.grey, { parent: f, bevel: 0.02 });
    // Hinge line of the rudder, lamp on its trailing edge, base fairing.
    for (const e of [-0.054, 0.054]) { const a = o(2064, 493), b = o(2150, 666); bar([e, a[1], a[0]], [e, b[1], b[0]], 0.012, 0.02, M.black, { parent: f }); }
    const l = o(2100, 477); box(0.125, 0.09, 0.2, 0, l[1], l[0], M.amber, { parent: f });
    slab([o(1790, 740), o(1850, 690), o(2050, 684), o(2290, 700), o(2330, 740)], -0.11, 0.11, M.paint, { parent: f, bevel: 0.05 });
    bar([0, o(2110, 480)[1], o(2110, 480)[0]], [0, o(2288, 685)[1], o(2288, 685)[0]], 0.09, 0.05, M.dark, { parent: f });
    const c = o(1940, 618);
    f.updateWorldMatrix(true, false);
    if (s > 0) for (const m of [1, -1]) {
      const w = new THREE.Vector3(0.056, c[1], c[0]).applyMatrix4(f.matrixWorld);
      decal('number', [w.x * m, w.y, w.z], [0, 0, -m], [Math.sin(LEAN) * m, Math.cos(LEAN), 0], 0.62);
    }

    const y = (x) => -0.57 - (x - 2.1) * 0.19;
    const e = plan([1712, 150], [1712, 305], [1830, 366], [1890, 403], [1930, 403], [2106, 213], [2094, 186], [1850, 186], [1846, 150]);
    const front = curve([[1.8, Z(1712)], [3.72, Z(1712)], [4.46, Z(1830)], [4.92, Z(1890)]]), rear = curve([[2.2, Z(2096)], [2.6, Z(2106)], [4.92, Z(1930)]]);
    const t = (x, z) => 0.075 * Math.min(1, 0.45 + clamp((front(x) - z) / 0.5) * 0.55, 0.3 + clamp((z - rear(x)) / 0.9) * 0.7);
    shell(e, (x, z) => y(x) + t(x, z), (x, z) => y(x) - t(x, z), M.hull, { parent: g, name: 'Stabilizer', cell: 0.4, round: 0.025, crease: 24 });
    for (const q of [[[1962, 330], [1992, 330], [2082, 224], [2045, 224]], [[1890, 230], [1985, 230], [1940, 290], [1890, 300]]]) for (const u of [1, -1])
      shell(plan(...q), (x, z) => y(x) + (u > 0 ? t(x, z) + 0.012 : 0), (x, z) => y(x) - (u < 0 ? t(x, z) + 0.012 : 0), M.hull, { parent: g, cell: 0.6, round: 0.008, crease: 22 });
    box(0.18, 0.2, 1.7, 2.1, -0.66, -6.1, M.paint, { parent: g, bevel: 0.05 });
    box(0.05, 0.03, 1.0, 2.6, y(2.6) - 0.08, -6.4, M.grey, { parent: g });
  });

  // MARK: Stencils
  for (const m of [1, -1]) {
    decal('step', [3.0 * m, -1.385, 5.3], [-1, 0, 0], [0, 0, 1], 0.5);
    const x = 5.75, z = -3.0;
    decal('number', [x * m, mid(x) + wingT(x, z) + 0.012, z], [-1, 0.197 * m, 0], [0, 0, 1], 0.42);
    decal('step', [6.9 * m, mid(6.9) + wingT(6.9, -3.2) + 0.012, -3.2], [-1, 0.197 * m, 0], [0, 0, 1], 0.34);
    decal('intake', [0.905 * m, -1.52, -0.25], [0, 0, -m], [0, 1, 0], 0.7);
  }
  decal('code', [0, 0.578, 1.7], [-1, 0, 0], [0, 0, 1], 0.5);
  decal('number', [0, -2.21, 5.9], [1, 0, 0], [0, 0, 1], 0.44);
  decal('tri', [0, 0.53, -8.2], [-1, 0, 0], [0, 0.16, 1], 0.12);

  // MARK: Landing gear, built deployed; it is folded forward after the light is baked.
  const GROUND = -3.28;
  const gears = [];
  const foot = (leg, L, w) => {
    box(w, 0.1, 0.36, 0, -L + 0.17, 0, M.dark, { parent: leg, bevel: 0.03 });
    for (const e of [1, -1]) {
      slab([[0.04, 0.2], [0.34, 0.1], [0.4, 0.03], [0.38, 0], [0.04, 0]].map(([z, y]) => [z * e, y - L]), -w / 2, w / 2, M.black, { parent: leg, bevel: 0.025 });
      for (const x of [-w * 0.3, 0, w * 0.3]) box(w * 0.18, 0.03, 0.22, x, -L + 0.115, 0.2 * e, M.steel, { parent: leg, turn: [0.33 * e, 0, 0] });
      cylinder(0.045, w * 0.9, 0, -L + 0.17, 0.06 * e, M.steel, 'x', { parent: leg, segments: 10 });
    }
  };
  const nose = group('Gear_F', 0, -1.86, 3.95);
  {
    const L = nose.position.y - GROUND, p = { parent: nose };
    cylinder(0.1, 0.5, 0, 0, 0, M.steel, 'x', { ...p, segments: 14 });
    cylinder(0.105, L * 0.58, 0, -L * 0.3, 0, M.grey, 'y', { ...p, segments: 16 });
    cylinder(0.12, 0.07, 0, -L * 0.57, 0, M.dark, 'y', { ...p, segments: 16 });
    cylinder(0.07, L * 0.4, 0, -L * 0.72, 0, M.steel, 'y', { ...p, segments: 14 });
    for (const x of [-0.12, 0.12]) { bar([x, -0.12, -0.1], [x, -L * 0.62, -0.16], 0.035, 0.05, M.black, p); bar([x, -L * 0.62, -0.16], [x, -L + 0.22, -0.05], 0.035, 0.05, M.dark, p); }
    box(0.18, 0.1, 0.06, 0, -L * 0.42, 0.12, M.steel, p); box(0.12, 0.07, 0.03, 0, -L * 0.42, 0.155, M.lamp, p);
    foot(nose, L, 0.44);
    gears.push(nose);
  }
  both((g, s) => {
    const leg = group(s > 0 ? 'Gear_R' : 'Gear_L', 1.22 * s, -0.55, -2.3);
    leg.scale.x = s;
    const L = leg.position.y - GROUND, p = { parent: leg }, out = 0.6;
    cylinder(0.12, 0.44, 0, 0, 0, M.steel, 'x', { ...p, segments: 14 });
    const on = (t, z = 0) => [out * t, -L * t, z];
    // Leg leaning outward: heavy upper beam, sleeve, bright piston, drag strut.
    bar(on(0), on(0.6), 0.26, 0.24, M.grey, { ...p, bevel: 0.05 });
    bar(on(0.14, 0.13), on(0.5, 0.13), 0.14, 0.05, M.dark, p); bar(on(0.12, -0.13), on(0.55, -0.13), 0.08, 0.06, M.steel, p);
    bar(on(0.56), on(0.66), 0.3, 0.28, M.dark, { ...p, bevel: 0.04 });
    bar(on(0.6), on(0.94), 0.14, 0.14, M.steel, { ...p, bevel: 0.05 });
    for (const z of [-0.12, 0.12]) { bar(on(0.63, z), on(0.8, z * 2.1), 0.04, 0.06, M.black, p); bar(on(0.8, z * 2.1), on(0.94, z), 0.04, 0.06, M.black, p); }
    bar([0.02, -0.1, -0.2], on(0.5, -0.14), 0.05, 0.06, M.black, p);
    const f = group('', out, 0, 0, leg);
    foot(f, L, 0.42);
    cylinder(0.09, 0.3, 0, -L + 0.24, 0, M.dark, 'z', { parent: f, segments: 12 });
    gears.push(leg);
  });
  // Wells: a dark plate on the skin, hidden by doors that turn about the ship's length.
  const doors = [];
  const door = (name, x, y, z, width, length, turn, tilt = 0) => {
    const d = group(name, x, y, z);
    const w = Math.abs(width);
    const inner = new THREE.Group(); inner.rotation.x = tilt; d.add(inner);
    box(w, 0.035, length, width / 2, 0, 0, M.paint, { parent: inner });
    box(w * 0.7, 0.03, length * 0.8, width / 2, 0.025, 0, M.dark, { parent: inner });
    for (const e of [-0.3, 0.3]) box(0.06, 0.05, 0.1, Math.sign(width) * 0.03, 0.02, e * length, M.steel, { parent: inner });
    doors.push([d, turn]);
  };
  box(0.6, 0.03, 1.5, 0, -2.31, 4.42, M.black, { turn: [-0.01, 0, 0] });
  door('GearDoor_F1', 0.31, -2.345, 4.42, -0.305, 1.5, 100);
  door('GearDoor_F2', -0.31, -2.345, 4.42, 0.305, 1.5, -100);
  both((g) => { box(0.46, 0.03, 1.55, 1.1, -1.375, -1.65, M.black, { parent: g }); });
  door('GearDoor_R', 0.87, -1.405, -1.65, 0.48, 1.55, -95);
  door('GearDoor_L', -0.87, -1.405, -1.65, -0.48, 1.55, 95);
  for (const [d, turn] of doors) d.rotation.z = (turn * Math.PI) / 180;

  const boxMap = (p, n) => {
    const [x, y, z] = n.map(Math.abs);
    return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 3.2);
  };
  bake(THREE, root, {
    moving: ['Canopy', 'Gear_F', 'Gear_R', 'Gear_L', ...doors.map(([d]) => d.name)],
    share: { Gear_L: 'Gear_R' },
    keep: (x, y, z) => Math.abs(x) < 0.7 && y > -1.5 && z > 4.4 && z < 7.9, // the cockpit
    noShadow: ['Glass', 'Accent', 'Screen', 'Decal', 'NavRed', 'NavGreen', 'NavAmber', 'EngineGlow'],
    maxEdge: 0.9,
    uv: (material, p, n) => {
      if (material.name === 'Decal') return decalUV(p);
      if (material.name === 'Fin') return sheetSide(p[1], p[2]);
      if (material.name !== 'Hull') return boxMap(p, n);
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      if (up > 0.36 || (up > -0.1 && Math.abs(n[2] / l) < 0.6 && p[2] > 4.05 && p[2] < 8.6 && Math.abs(p[0]) < 1.35 && p[1] > -1.15)) return sheetTop(p[0], p[2]);
      if (up < -0.45) return sheetBelow(p[0], p[2]);
      if (Math.abs(n[2] / l) > 0.8) return p[2] > 8.5 || p[2] < -8.3 ? sheetTop(0.3, 8.3) : [0.99, 0.004]; // faces across the ship: plain paint
      return sheetSide(p[1], p[2]);
    },
  });
  // Back to flight: legs folded, doors shut.
  for (const leg of gears) leg.rotation.x = -Math.PI / 2;
  for (const [d] of doors) d.rotation.z = 0;
  return root;
}
