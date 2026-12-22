// Original Anvil Asgard, modelled by hand from public reference views (top, side, front, rear and
// below, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 48.7 × 34.1 × 14 m.
// Named nodes for the app: "Ramp" (hinged at its front edge, closed = as built, turning −51° about X
// lowers it), "Gear_*" (folded = as stored; turning +90° about X deploys them) and "Engine*" (the
// four pods, turning −90° about X points them down, as when landed). Materials named "EngineGlow"
// light up with engine power.

import { detailKit, bake, curve, rounded, smooth, clamp } from './detail.js';

/** Deterministic random numbers, so the texture is the same at every export. */
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * Hull panel texture covering TILE × TILE metres: irregular panels, panel lines, rivets and a
 * little wear. White, so the material colour tints it.
 */
const TILE = 8;
export function panelTexture(THREE) {
  const size = 512;
  const px = size / TILE;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const rnd = random(7);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  // Split the tile into panels, at least 0.8 m on a side.
  const panels = [];
  const split = (x, y, w, h, depth) => {
    const canSplitX = w > 1.6 * px;
    const canSplitY = h > 1.6 * px;
    if (depth > 4 || (!canSplitX && !canSplitY) || (depth > 1 && rnd() < 0.25)) {
      panels.push([x, y, w, h]);
      return;
    }
    if (canSplitX && (!canSplitY || w > h || rnd() < 0.3)) {
      const cut = Math.round((0.3 + 0.4 * rnd()) * w);
      split(x, y, cut, h, depth + 1);
      split(x + cut, y, w - cut, h, depth + 1);
    } else {
      const cut = Math.round((0.3 + 0.4 * rnd()) * h);
      split(x, y, w, cut, depth + 1);
      split(x, y + cut, w, h - cut, depth + 1);
    }
  };
  split(0, 0, size, size, 0);
  for (const [x, y, w, h] of panels) {
    const tone = 236 + Math.floor(rnd() * 19);
    g.fillStyle = `rgb(${tone},${tone},${tone})`;
    g.fillRect(x, y, w, h);
    // Soft wear toward the bottom of some panels.
    if (rnd() < 0.35) {
      const wear = g.createLinearGradient(0, y, 0, y + h);
      wear.addColorStop(0, 'rgba(0,0,0,0)');
      wear.addColorStop(1, 'rgba(60,55,50,0.10)');
      g.fillStyle = wear;
      g.fillRect(x, y, w, h);
    }
    // Rivets in the corners.
    g.fillStyle = 'rgba(0,0,0,0.28)';
    for (const [cx, cy] of [[x + 5, y + 5], [x + w - 5, y + 5], [x + 5, y + h - 5], [x + w - 5, y + h - 5]]) {
      g.beginPath();
      g.arc(cx, cy, 1.3, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Panel lines (drawn on both edges so the tile repeats seamlessly).
  g.strokeStyle = 'rgba(20,22,26,0.4)';
  g.lineWidth = 2;
  for (const [x, y, w, h] of panels) g.strokeRect(x, y, w, h);
  // Fine grain.
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(0,0,0,${0.02 + rnd() * 0.04})`;
    g.fillRect(rnd() * size, rnd() * size, 1, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / TILE, 1 / TILE);
  texture.anisotropy = 4;
  return texture;
}

// Plan measures, in pixels of a 1856 px wide top view: 29.53 px a metre, nose at the left.
const PX = 29.53;
const Z = (px) => (924 - px) / PX;
/** [x, z] from (pixel along the ship, pixel off the centre line). */
const at = (px, d) => [d / PX, Z(px)];
const plan = (...points) => points.map(([px, d, r]) => (r === undefined ? at(px, d) : [...at(px, d), r]));

// MARK: - Markings: one drawn sheet, the ship from above and from the side

const SHEET = 2048;
const K = SHEET / 49.4;
const sheetTop = (x, z) => [((24.7 - z) * K) / SHEET, 1 - ((x + 17.3) * K) / SHEET];
const sheetSide = (y, z) => [((24.7 - z) * K) / SHEET, 1 - (1438 + (8.2 - y) * K) / SHEET];

/** Panel lines, hatches, vents and stripes of the white hull, drawn over plain white. */
function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(11);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, SHEET, SHEET);
  const line = (points, width = 0.9, color = 'rgba(30,31,34,0.85)', close = false) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
    g.stroke();
  };
  const fill = (points, color) => {
    g.fillStyle = color;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  };
  const pill = (x, y, w, h, r = 2, stroke = 'rgba(40,42,46,0.6)', inner) => {
    g.beginPath();
    g.roundRect(x - w / 2, y - h / 2, w, h, r);
    if (inner) { g.fillStyle = inner; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 0.8; g.stroke(); }
  };
  const dot = (x, y, r = 1.3, color = 'rgba(30,31,34,0.75)') => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  /** Rivets along a path, every `step`. */
  const rivets = (points, step = 7, r = 0.5) => points.slice(1).forEach((q, i) => {
    const p = points[i], n = Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / step);
    for (let k = 0; k <= n; k++) dot(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, r, 'rgba(40,42,46,0.45)');
  });
  const GOLD = '#eaa32a', DARK = '#48494d';

  // Seen from above, in plan pixels: (along, off the centre line), port side down.
  const s = K / PX;
  g.setTransform(s, 0, 0, s, (24.7 - 924 / PX) * K, 17.3 * K);
  // Broad, barely visible tone changes between panels.
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(90,92,80,${0.012 + rnd() * 0.03})`;
    g.fillRect(300 + rnd() * 1300, -270 + rnd() * 540, 20 + rnd() * 110, 12 + rnd() * 60);
  }
  for (const side of [1, -1]) {
    g.save();
    g.scale(1, side);
    // Upper armour.
    line([[551, 117], [733, 157], [753, 133]]);
    line([[555, 73], [671, 78]]);
    line([[466, 85], [548, 85], [551, 70], [466, 70]], 0.7, undefined, true);
    line([[430, 78], [470, 78]]);
    line([[600, 222], [700, 200], [820, 214], [900, 236]], 0.7);
    line([[655, 190], [640, 205], [560, 190]], 0.7);
    line([[760, 248], [860, 236], [984, 240]], 0.7);
    rivets([[470, 172], [590, 212], [757, 246]], 5);
    for (let i = 0; i < 8; i++) fill([[536 + i * 5.4, 158], [538.6 + i * 5.4, 158], [541 + i * 5.4, 178], [538.4 + i * 5.4, 178]], '#1d1e21');
    for (let i = 0; i < 5; i++) line([[698, 92 + i * 2.4], [709, 92 + i * 2.4]], 1.1, '#2b2c30');
    pill(710, 143, 15, 11, 4); pill(710, 143, 9, 6, 2, null, '#8c8d88');
    pill(843, 174, 26, 12, 4); fill([[836, 172], [850, 172], [850, 177], [836, 177]], '#24252a'); fill([[839, 173.5], [847, 173.5], [847, 175.5], [839, 175.5]], GOLD);
    pill(799, 234, 17, 4, 2); pill(877, 202, 9, 3.4, 1.5); pill(627, 180, 9, 2.6, 1); pill(604, 94, 8, 2, 1, null, '#6b6c69');
    dot(656, 207, 3.6, GOLD); dot(656, 207, 1.4, '#3a3a3c');
    for (const [x, y] of [[447, 110], [447, 93], [464, 105], [464, 94], [488, 125], [573, 90], [590, 90], [654, 163], [654, 143], [733, 118], [704, 192], [735, 212], [784, 154], [712, 231], [909, 185], [921, 209], [500, 135], [660, 138]]) dot(x, y, 1);
    pill(536, 103, 11, 3.4, 1.5); pill(536, 116, 11, 3.4, 1.5);
    // Central ridge.
    line([[475, 38], [483, 28], [648, 38], [668, 38], [668, 0]], 0.7);
    line([[396, 58], [470, 58], [478, 47], [585, 52]], 0.7);
    line([[495, 35], [578, 35]], 1.4, '#55565a'); line([[518, 19], [574, 19]]);
    pill(505, 18.5, 13, 8, 4, undefined, '#a9aaa4'); pill(445, 36, 17, 5, 2); pill(607, 60, 14, 5, 2); pill(683, 23, 13, 5, 2);
    pill(623, 48, 18, 10, 2); pill(647, 48, 18, 10, 2);
    fill([[503, 57], [519, 57], [519, 59.5], [503, 59.5]], '#1d1e21'); fill([[561, 58.5], [576, 58.5], [576, 61], [561, 61]], '#1d1e21');
    for (const [x, y] of [[500, 29], [570, 29], [660, 29], [688, 50], [402, 25]]) dot(x, y, 1);
    // Forward wing.
    line([[800, 262], [812, 440]]); line([[826, 440], [806, 336], [900, 336]]);
    line([[815, 366], [862, 366]], 0.7); pill(877, 283, 16, 8, 3); dot(837, 352, 3.2, '#8a6d2c'); dot(837, 352, 1.4, '#222'); dot(871, 442, 3, '#8a6d2c');
    rivets([[784, 272], [796, 440]], 6);
    // Rear wing, with its gold band ahead of the flap.
    fill([[1152, 342], [1163, 342], [1151, 196], [1140, 196]], GOLD);
    line([[1080, 253], [1149, 253]]); line([[1052, 202], [1149, 202]]); line([[1118, 202], [1056, 92]]); line([[1000, 126], [1046, 202]]);
    line([[1075, 255], [1100, 300], [1125, 320]], 0.7);
    pill(1079, 194, 26, 10, 4); fill([[1071, 192], [1088, 192], [1088, 196], [1071, 196]], '#24252a'); fill([[1074, 193], [1085, 193], [1085, 195], [1074, 195]], GOLD);
    pill(1119, 147, 30, 22, 5); pill(1119, 147, 15, 10, 4, undefined, '#a9aaa4'); pill(1040, 137, 22, 4, 2, undefined, '#e9e9e4');
    dot(1103, 272, 3.2, '#8a6d2c'); dot(1103, 272, 1.4, '#222'); dot(1131, 190, 3.2, '#8a6d2c'); dot(1131, 190, 1.4, '#222'); dot(1200, 123, 3, '#8a6d2c');
    // Rear booms.
    line([[1450, 180], [1450, 80]]); line([[1330, 184], [1575, 164]], 0.7); line([[1505, 175], [1505, 70]], 0.5);
    line([[1371, 168], [1440, 162]], 1.2, '#b9bab4'); line([[1360, 120], [1385, 118]], 0.7);
    pill(1520, 134, 14, 14, 4); pill(1557, 154, 14, 5, 2); pill(1557, 104, 14, 5, 2); pill(1377, 177, 11, 6, 2);
    for (const [x, y] of [[1398, 176], [1280, 125], [1465, 170], [1467, 111], [1431, 91], [1548, 104], [1532, 157]]) dot(x, y, 1);
    fill([[1549, 62], [1562, 60], [1590, 92], [1584, 106]], GOLD);
    // Tail wings.
    line([[1535, 250], [1535, 372]], 0.6); line([[1590, 250], [1590, 330], [1612, 345]], 0.6); pill(1552, 306, 19, 56, 3); pill(1567, 306, 0.1, 50); pill(1597, 304, 10, 52, 3);
    for (const y of [346, 352, 269, 262]) { pill(1546, y, 7, 2.6, 1); pill(1562, y, 7, 2.6, 1); }
    for (let i = 0; i < 9; i++) dot(1530 + rnd() * 80, 250 + rnd() * 120, 1);
    // Nacelles, from above.
    line([[312, 160], [312, 96]], 0.6); line([[372, 216], [366, 190]], 0.6); line([[462, 249], [455, 226]], 0.6); line([[570, 276], [570, 262]], 0.6); line([[655, 277], [655, 262]], 0.6);
    g.restore();
  }
  // The dark band with its gold edge crosses the port side only.
  fill([[560, 206], [674, 74], [693, 76], [585, 214]], DARK);
  fill([[585, 214], [693, 76], [705, 77], [598, 216]], GOLD);
  g.save();
  g.translate(497, -165);
  g.rotate(Math.PI - 0.12);
  g.fillStyle = GOLD;
  g.font = '700 23px "Arial Narrow", Arial, sans-serif';
  g.textAlign = 'center';
  g.scale(0.55, 1);
  g.fillText('ASGARD', 0, 8);
  g.restore();
  // Around the turret ring.
  for (const r of [152, 143]) { g.strokeStyle = 'rgba(40,42,46,0.55)'; g.lineWidth = 0.7; g.beginPath(); g.arc(843, 0, r, 0, 7); g.stroke(); }
  for (let i = 0; i < 150; i++) dot(843 + Math.cos(i * 0.0419) * 133, Math.sin(i * 0.0419) * 133, 0.6, 'rgba(40,42,46,0.5)');
  // Streaks behind the nacelle lips.
  for (let i = 0; i < 160; i++) {
    const side = rnd() < 0.5 ? 1 : -1;
    line([[300 + rnd() * 20, side * (92 + rnd() * 66)], [318 + rnd() * 40, side * (92 + rnd() * 66)]].map(([x], k, all) => [x, all[0][1]]), 0.5, `rgba(40,40,36,${rnd() * 0.18})`);
  }

  // Seen from the side: (metres along, metres up).
  g.setTransform(-K, 0, 0, -K, 24.7 * K, 1438 + 8.2 * K);
  const m = 1 / K;
  const sl = (points, w = 1.2, c) => line(points, w * m, c);
  const rect = (z, y, w, h, c = '#2b2c30') => fill([[z - w / 2, y - h / 2], [z + w / 2, y - h / 2], [z + w / 2, y + h / 2], [z - w / 2, y + h / 2]], c);
  const rv = (points) => rivets(points, 0.17, 0.018);
  // Nacelle flank.
  sl([[20.2, -0.4], [20.0, -2.5]]); sl([[17.6, 0.1], [17.6, -2.1]]); sl([[20.0, -2.45], [15.8, -1.9]]); sl([[14.3, 0.4], [14.3, -1.8]]); sl([[11.8, 0.6], [11.8, -1.7]]); sl([[9.0, 0.7], [9.0, -2.6]]);
  rv([[20.8, -2.6], [15.8, -1.85], [6, -1.75]]); rv([[21, -0.75], [15.8, 0.15], [6, 0.7]]);
  rect(19.75, -0.95, 0.24, 0.5); rect(17.95, -0.6, 0.24, 0.5); rect(20.9, -0.85, 0.28, 0.08); rect(20.55, -2.35, 0.24, 0.08); rect(19.2, -1.0, 0.5, 0.05, '#a03030');
  // Body flank.
  sl([[5.4, 0.9], [5.4, -2.9]]); sl([[-2.6, 1.1], [-2.6, -2.6]]); sl([[-7.2, 1.1], [-7.2, -1.8]]); sl([[-12.2, 1.1], [-12.2, -0.7]]); sl([[-15.4, 1.6], [-15.4, 0.2]]);
  sl([[0.6, -0.5], [-6.0, -0.5], [-7.4, -1.6]]); sl([[-2, -2.0], [-4.4, -2.0]]); sl([[3.6, -2.6], [-4.4, -2.45]]);
  rv([[0, 1.0], [-15, 1.0]]); rv([[4.5, -1.9], [0, -1.9]]);
  rect(-5.35, -0.05, 0.42, 0.34, '#9a9b95'); rect(-10.7, -0.1, 0.12, 0.34, '#55565a'); rect(5.0, -1.5, 0.2, 0.1); rect(4.6, -1.5, 0.1, 0.1);
  g.fillStyle = '#2b2c30';
  for (const [z, y] of [[-10.0, 0.6], [-11.8, 0.62], [-11.0, -0.2], [-13, 0.7], [-3.9, -1.5], [-4.1, -1.5]]) { g.beginPath(); g.arc(z, y, 0.06, 0, 7); g.fill(); }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// MARK: - The ship

export function buildAsgard(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0xc6c7bd, { map: hullSheet(THREE), metalness: 0.05, roughness: 0.46 }),
    paint: mat('Paint', 0xc4c5bb, { map: panels, metalness: 0.05, roughness: 0.48 }),
    dark: mat('Dark', 0x4c4d50, { map: panels, metalness: 0.25, roughness: 0.6 }),
    black: mat('Black', 0x1e1f22, { metalness: 0.4, roughness: 0.6 }),
    steel: mat('Steel', 0x85878a, { metalness: 0.8, roughness: 0.38 }),
    gold: mat('Trim', 0xc98a1c, { metalness: 0.25, roughness: 0.45 }),
    brown: mat('Seat', 0x2b2f36, { roughness: 0.8 }),
    glass: mat('Glass', 0x16303e, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.42 }),
    screen: mat('Screen', 0x2bb6d8, { emissive: 0x1fa8d0, emissiveIntensity: 1.2 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xdff2ff, emissiveIntensity: 1.6 }),
    glow: mat('EngineGlow', 0x7cc8ff, { emissive: 0x2f9dff, emissiveIntensity: 2.2 }),
    rust: mat('Rust', 0x9c3a26, { roughness: 0.6 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
  };
  const root = new THREE.Group();
  root.name = 'AnvilAsgard';
  const { shell, skin, loft, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');
  const flip = (points, s) => points.map(([x, ...rest]) => [x * s, ...rest]);

  /** A round thruster in its square plate, facing `turn` (Euler angles; at rest it faces up). */
  const thruster = (x, y, z, r, turn = [0, 0, 0], parent) => {
    const g = group('', x, y, z, parent);
    g.rotation.set(...turn);
    prism([[-r * 1.7, -r * 1.35], [r * 1.7, -r * 1.35], [r * 1.7, r * 1.35], [-r * 1.7, r * 1.35]], -0.09, 0.06, M.paint, { parent: g, radius: 0.12, bevel: 0.03 }).rotation.x = -Math.PI / 2;
    lathe([[r * 1.12, 0.02], [r * 1.12, 0.11], [r, 0.13], [r * 0.9, 0.04], [r * 0.9, -0.05]], 0, 0, 0, M.black, 'y', { parent: g });
    cylinder(r * 0.9, 0.04, 0, 0.03, 0, M.black, 'y', { parent: g });
    lathe([[r * 1.2, 0.05], [r * 1.2, 0.08], [r * 1.12, 0.08]], 0, 0, 0, M.rust, 'y', { parent: g });
    for (const k of [-0.45, 0, 0.45]) box(r * 0.16, 0.08, r * 1.5 * Math.sqrt(1 - k * k), k * r, 0.07, 0, M.dark, { parent: g, bevel: 0.02 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylinder(0.035, 0.05, sx * r * 1.45, 0.07, sz * r * 1.1, M.steel, 'y', { parent: g, segments: 6 });
    return g;
  };
  /** A machine gun pointing forward from (x, y, z), its breech. */
  const gun = (x, y, z, length, parent, k = 1) => {
    const g = group('', x, y, z, parent);
    box(0.3 * k, 0.34 * k, length * 0.34, 0, 0, length * 0.1, M.black, { parent: g });
    box(0.2 * k, 0.2 * k, length * 0.26, 0, 0.16 * k, length * 0.16, M.dark, { parent: g });
    box(0.22 * k, 0.24 * k, length * 0.3, 0, 0, length * 0.4, M.dark, { parent: g });
    cylinder(0.075 * k, length * 0.5, 0, 0.02, length * 0.74, M.black, 'z', { parent: g, segments: 8 });
    cylinder(0.11 * k, length * 0.09, 0, 0.02, length * 0.97, M.black, 'z', { parent: g, segments: 8 });
    for (let i = 0; i < 4; i++) box(0.26 * k, 0.07, 0.05, 0, 0.02, length * (0.3 + i * 0.07), M.black, { parent: g });
    return g;
  };
  const rail = (a, b, n, material = M.black) => {
    bar(a, b, 0.09, 0.09, material);
    for (let i = 0; i <= n; i++) {
      const p = a.map((v, k) => v + ((b[k] - v) * i) / n);
      box(0.14, 0.2, 0.16, p[0], p[1] - 0.08, p[2], material);
    }
  };

  // MARK: Upper armour: the big curved white shell.
  const crest = curve([[19.3, 1.95], [17.5, 2.32], [14, 2.75], [11.5, 3.02], [7.5, 3.45], [2.7, 3.58], [-6, 3.55], [-10, 3.45], [-14, 2.95], [-18, 2.3], [-21, 1.9], [-23, 1.7]]);
  const brim = curve([[19.3, 1.4], [16.5, 1.55], [12, 1.85], [6, 2.15], [0, 2.3], [-6, 2.3], [-23, 1.4]]);
  const reach = curve([[19, 3], [16.7, 4.6], [15.8, 5.6], [11, 7.4], [5.7, 8.5], [2.5, 8.2], [-2, 8.2], [-3, 7]]);
  const RING = Z(843);
  const deck = (x, z) => {
    const ax = Math.abs(x), t = ax / reach(z);
    const lobe = brim(z) + (crest(z) - 0.42 - brim(z)) * (1 - Math.pow(clamp((t - 0.28) / 0.72), 1.35));
    // The ridge stands proud of the lobes, with sloped flanks, and melts into the ring's dish.
    const ridge = lobe + (crest(z) - lobe) * (1 - smooth(1.75, 2.5, ax)) * smooth(6.6, 8.2, z);
    const r = Math.hypot(x, z - RING);
    if (r < 3.95) return 3.1 + smooth(3.5, 3.95, r) * 0.62;
    return ridge + (3.72 - ridge) * (1 - smooth(4.75, 6.6, r));
  };
  const armour = [[357, 0], [357, 32], [385, 34], [387, 64, 0.3], [431, 68, 0.2], [431, 122, 0.3], [460, 168, 0.4], [598, 217], [755, 250, 1], [860, 244], [985, 246, 0.3], [968, 160, 1], [975, 88, 0.3], [978, 0]];
  const armourLine = [...armour.map(([px, d, r]) => [...at(px, d), r ?? 0.05]), ...armour.slice(1, -1).reverse().map(([px, d, r]) => { const [x, z] = at(px, d); return [-x, z, r ?? 0.05]; })];
  shell(rounded(armourLine), deck, (x, z) => deck(x, z) - (z > 9 ? 0.34 : 0.46), M.hull, { cell: 0.42, round: 0.07 });
  // Shadowed layer under it, set back.
  const under = [[395, 0], [440, 60], [450, 112], [480, 155], [610, 200], [755, 228], [985, 225], [985, 0]];
  shell([...under.map(([px, d]) => at(px, d)), ...under.slice(1, -1).reverse().map(([px, d]) => at(px, -d))],
    (x, z) => deck(x, z) - 0.4, 0.4, M.black, { cell: 1.2, round: 0 });
  both((s) => {
    // Round thrusters, small blisters and handles on the lobes.
    const tilt = -0.13 * s;
    thruster(3.56 * s, deck(3.56, Z(502)) + 0.02, Z(502), 0.42, [0.05, 0, tilt]);
    for (const d of [105, 116]) {
      box(0.16, 0.12, 0.85, (d * s) / PX, deck(d / PX, Z(569)) + 0.03, Z(569), M.paint, { bevel: 0.05 });
      box(0.1, 0.12, 0.3, (d * s) / PX, deck(d / PX, Z(580)) + 0.06, Z(580), M.black);
    }
    for (const [px, d] of [[464, 105], [464, 94]]) box(0.2, 0.14, 0.24, (d * s) / PX, deck(d / PX, Z(px)) + 0.03, Z(px), M.black);
    // Lamps on the ridge, and its two fairings by the canopy.
    box(0.16, 0.08, 0.7, 1.12 * s, deck(1.12, Z(627)) + 0.04, Z(627), M.paint);
    box(0.12, 0.05, 0.3, 1.12 * s, deck(1.12, Z(633)) + 0.1, Z(633), M.lamp);
    slab([[17.0, 2.2], [15.9, 2.35], [16.1, 2.85]], (1.02 * s) - 0.03, (1.02 * s) + 0.03, M.paint, { bevel: 0.01 });
    // Ribbed vent box at the armour's edge, ahead of the wings.
    const [ex, ez] = at(878, 240);
    box(0.62, 0.34, 2.5, ex * s, deck(ex, ez) + 0.02, ez, M.dark, { bevel: 0.1, turn: [0, 0.04 * s, -0.12 * s] });
    for (let i = 0; i < 4; i++) box(0.5, 0.22, 0.26, ex * s, deck(ex, ez) + 0.2, Z(862 + i * 9), M.black, { bevel: 0.06 });
    // Gold tie-down shackles.
    for (const [px, d] of [[843, 174], [656, 207]]) { const [x, z] = at(px, d); box(0.12, 0.16, 0.34, x * s, deck(x, z) + 0.05, z, M.gold); }
  });
  cylinder(0.2, 0.12, 0, deck(0, Z(404)) + 0.02, Z(404), M.black, 'y');
  box(0.2, 0.16, 0.5, 0, deck(0, Z(399)) + 0.02, Z(399), M.black);
  // White tongue between the ring and the spine.
  shell(rounded([...plan([972, 40, 0.3], [1030, 38, 0.4], [1038, 28, 0.2]), ...plan([1038, -28, 0.2], [1030, -38, 0.4], [972, -40, 0.3])]), (x, z) => 3.84 - smooth(0, 2, RING - 4.4 - z) * 0.02, 3.3, M.hull, { cell: 0.6, round: 0.08 });

  // MARK: Dorsal turret in its ring.
  lathe([[4.95, 3.55], [4.9, 3.78], [4.72, 3.86], [4.14, 3.86], [4.1, 3.8]], 0, 0, RING, M.hull, 'y', { segments: 72 });
  lathe([[4.12, 3.7], [4.12, 3.9], [3.78, 3.92], [3.74, 3.86]], 0, 0, RING, M.dark, 'y', { segments: 72 });
  lathe([[3.76, 3.8], [3.76, 3.93], [3.67, 3.93], [3.66, 3.8]], 0, 0, RING, M.gold, 'y', { segments: 72 });
  lathe([[3.67, 3.88], [3.46, 3.9], [3.42, 3.4]], 0, 0, RING, M.hull, 'y', { segments: 72 });
  lathe([[3.44, 3.86], [3.3, 3.5], [2.2, 3.2], [0, 3.2]], 0, 0, RING, M.black, 'y', { segments: 48 });
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    box(0.09, 0.12, 0.6, Math.sin(a) * 2.75, 3.44, RING + Math.cos(a) * 2.75, M.dark, { turn: [0, a, 0], bevel: 0.02 });
  }
  const turret = group('DorsalTurret', 0, 0, RING);
  const tz = (px) => Z(px) - RING;
  lathe([[1.5, 3.2], [1.5, 3.95], [1.3, 4.05], [0, 4.05]], 0, 0, 0, M.dark, 'y', { parent: turret, segments: 32 });
  // Missile rack: a wide six-sided front, 16 tubes.
  prism([[-2.75, 5.0], [2.75, 5.0], [3.2, 4.62], [3.14, 4.3], [2.75, 3.78], [-2.75, 3.78], [-3.14, 4.3], [-3.2, 4.62]], tz(790), tz(766), M.dark, { parent: turret, bevel: 0.12 });
  for (let c = 0; c < 8; c++) {
    for (const y of [4.12, 4.66]) {
      const x = (c - 3.5) * 0.74;
      lathe([[0.24, 0], [0.24, 0.12], [0.19, 0.12], [0.19, 0]], x, y, tz(765) - 0.02, M.black, 'z', { parent: turret, segments: 12 });
      lathe([[0.14, -0.1], [0.13, 0.1], [0.07, 0.26], [0, 0.34]], x, y, tz(765), M.steel, 'z', { parent: turret, segments: 10 });
    }
  }
  both((s) => {
    // White side pods, higher at the front, with a dark lower lip and slots.
    const pod = (z, xi, xo, top, bottom) => ({ z, p: flip([[xi, top], [xo - 0.4, top, 0.15], [xo, top - 0.45, 0.12], [xo - 0.1, bottom + 0.35], [xo - 0.55, bottom], [xi, bottom]], s) });
    loft([pod(tz(768), 1.7, 3.15, 5.02, 3.98), pod(tz(785), 1.2, 3.3, 5.16, 3.9), pod(tz(860), 0.95, 3.3, 5.1, 3.9), pod(tz(886), 0.95, 3.22, 5.0, 3.95)], M.paint, { parent: turret, radius: 0.1 });
    loft([pod(tz(884), 1.0, 3.26, 4.95, 3.85), pod(tz(902), 1.05, 3.1, 4.72, 3.9)], M.black, { parent: turret, radius: 0.1 });
    for (let i = 0; i < 3; i++) box(0.05, 0.42, 0.14, 3.3 * s, 4.55, tz(788 + i * 8), M.black, { parent: turret, turn: [-0.5, 0, 0] });
    for (const dx of [2.2, 2.0]) box(0.09, 0.05, 1.35, dx * s, 5.16, tz(782), M.black, { parent: turret });
    bar([2.72 * s, 5.2, tz(772)], [2.8 * s, 5.28, tz(860)], 0.12, 0.12, M.black, { parent: turret });
    bar([2.72 * s, 5.2, tz(772)], [2.2 * s, 4.9, tz(764)], 0.16, 0.16, M.black, { parent: turret });
    bar([2.8 * s, 5.28, tz(860)], [2.95 * s, 5.0, tz(892)], 0.12, 0.12, M.black, { parent: turret });
    box(0.34, 0.16, 0.8, 1.45 * s, 5.12, tz(874), M.black, { parent: turret });
    // Bracing between rack and hub.
    for (const y of [4.0, 4.5]) bar([1.8 * s, y, tz(790)], [0.6 * s, y, tz(822)], 0.16, 0.22, M.black, { parent: turret });
  });
  lathe([[1.25, 4.0], [1.25, 4.9], [1.05, 5.05], [0, 5.08]], 0, 0, tz(840), M.black, 'y', { parent: turret, segments: 28 });
  box(1.5, 0.42, 1.9, 0, 5.12, tz(836), M.dark, { parent: turret, bevel: 0.14 });
  box(0.8, 0.26, 1.0, 0, 5.38, tz(820), M.dark, { parent: turret, bevel: 0.1 });
  box(0.55, 0.2, 0.12, 0, 5.38, tz(804), M.glass, { parent: turret });
  box(0.7, 0.2, 0.6, 0.35, 5.36, tz(858), M.black, { parent: turret });
  box(1.9, 0.3, 0.5, 0, 4.7, tz(886), M.black, { parent: turret });

  // MARK: Cockpit: dark frame, clear panes, seat and screens inside.
  const ring = (z, top, wt, ws, ys, wb, bottom) => [[-wt, top, z], [wt, top, z], [ws, ys, z], [ws, ys - 0.22, z], [wb, bottom, z], [-wb, bottom, z], [-ws, ys - 0.22, z], [-ws, ys, z]];
  const tub = [ring(24.0, -0.95, 0.72, 0.86, -1.1, 0.6, -1.75), ring(23.3, -0.62, 0.95, 1.16, -0.85, 0.72, -2.1), ring(21.6, -0.35, 1.1, 1.5, -0.45, 0.9, -2.35), ring(18.6, 0.05, 1.3, 1.62, 0.02, 1.1, -2.5), ring(16.5, 1.1, 1.3, 1.6, 0.5, 1.2, -2.5), ring(13.5, 1.2, 1.3, 1.6, 0.5, 1.2, -2.5)];
  skin(tub, M.dark, { crease: 20 });
  // Canopy: frame bars along the edges of the panes.
  const cz = [23.25, 21.7, 19.9, 19.0, 18.2];
  const cTop = [-0.42, 0.72, 1.18, 1.38, 1.55], cHalf = [0.78, 0.68, 0.74, 0.78, 0.82];
  const sill = [-0.62, -0.28, 0.02, 0.18, 0.34], sHalf = [1.06, 1.42, 1.56, 1.6, 1.6];
  both((s) => {
    for (let i = 0; i + 1 < cz.length; i++) {
      bar([cHalf[i] * s, cTop[i], cz[i]], [cHalf[i + 1] * s, cTop[i + 1], cz[i + 1]], 0.13, 0.13, M.black);
      bar([sHalf[i] * s, sill[i], cz[i]], [sHalf[i + 1] * s, sill[i + 1], cz[i + 1]], 0.16, 0.16, M.dark);
      const quad = [[cHalf[i] * s, cTop[i], cz[i]], [cHalf[i + 1] * s, cTop[i + 1], cz[i + 1]], [sHalf[i + 1] * s, sill[i + 1], cz[i + 1]], [sHalf[i] * s, sill[i], cz[i]]];
      const back = quad.map(([x, y, z]) => [x - 0.03 * s, y - 0.01, z]);
      skin([quad, back], i === 3 ? M.dark : M.glass);
    }
    for (let i = 1; i < cz.length; i++) bar([cHalf[i] * s, cTop[i], cz[i]], [sHalf[i] * s, sill[i], cz[i]], 0.12, i === 1 ? 0.12 : 0.18, M.black);
    // Small lower window and cheek vents.
    skin([[[1.32 * s, -0.75, 22.0], [1.55 * s, -0.55, 20.6], [1.42 * s, -1.15, 21.0]], [[1.2 * s, -0.75, 22.0], [1.3 * s, -0.55, 20.6], [1.2 * s, -1.15, 21.0]]], M.black);
    for (let i = 0; i < 3; i++) box(0.05, 0.07, 0.5, (1.13 - i * 0.05) * s, -1.0 - i * 0.16, 23.0, M.black);
    // Nose sensors.
    box(0.42, 0.34, 0.5, 0.45 * s, -1.2, 24.15, M.black, { bevel: 0.08 });
    box(0.2, 0.2, 0.2, 0.45 * s, -1.2, 24.42, M.steel);
    // Black collar behind the canopy, along the ridge.
    shell(flip(plan([362, 30], [392, 34], [392, 62], [430, 62], [430, 48], [362, 44]), s), (x, z) => 1.55 + (19 - z) * 0.12, 0.3, M.dark, { cell: 0.8, round: 0.06 });
  });
  const roof = cz.map((z, i) => [[-cHalf[i], cTop[i] + 0.02, z], [cHalf[i], cTop[i] + 0.02, z], [cHalf[i], cTop[i] - 0.02, z], [-cHalf[i], cTop[i] - 0.02, z]]);
  skin(roof.slice(0, 4), M.glass);
  skin([roof[3], roof[4], roof[4].map(([x, y]) => [x * 1.05, y + 0.2, 17.4])], M.dark);
  for (const i of [0, 1, 2, 3]) bar([-cHalf[i], cTop[i], cz[i]], [cHalf[i], cTop[i], cz[i]], 0.12, i === 2 ? 0.26 : 0.13, M.black);
  box(1.5, 0.5, 0.12, 0, -0.5, 21.7, M.black);
  for (const x of [-0.45, 0.45]) box(0.6, 0.3, 0.04, x, -0.12, 21.75, M.screen, { turn: [0.5, 0, 0] });
  box(0.62, 1.0, 0.2, 0, 0.35, 19.7, M.brown, { bevel: 0.08, turn: [-0.2, 0, 0] });
  box(0.62, 0.2, 0.7, 0, -0.1, 20.1, M.brown, { bevel: 0.08 });
  box(0.36, 0.3, 0.16, 0, 0.92, 19.62, M.brown, { bevel: 0.06 });
  // Beard under the cockpit.
  loft([
    { z: 22.4, p: [[-0.6, -1.9], [0.6, -1.9], [0.5, -2.5], [-0.5, -2.5]] },
    { z: 20.0, p: [[-1.1, -2.2], [1.1, -2.2], [0.9, -3.0], [-0.9, -3.0]] },
    { z: 17.0, p: [[-2.9, -2.2], [2.9, -2.2], [1.6, -4.2], [-1.6, -4.2]] },
    { z: 12.0, p: [[-2.9, -2.2], [2.9, -2.2], [1.8, -4.7], [-1.8, -4.7]] },
  ], M.dark, { radius: 0.12 });
  // Bulkhead filling the space between nacelles and neck.
  loft([{ z: 19.2, p: [[-3.0, 0.7], [3.0, 0.7], [3.0, -1.6], [-3.0, -1.6]] }, { z: 14, p: [[-3.1, 1.2], [3.1, 1.2], [3.1, -3.4], [-3.1, -3.4]] }], M.black, { radius: 0.1 });

  // MARK: Nacelles, one with the fuselage behind them.
  // Half section: inner wall, top, outer shoulder, lower shoulder, belly.
  const section = ({ z, xi, xt, xo, yi, yt, ys, yl, xb, yb }) => [
    [xi, yb + 0.15, z], [xi, yi, z], [xt, yt, z], [xo, ys, z], [xo - 0.02, yl, z], [xb, yb, z]];
  const stations = [
    { z: Z(299), xi: 3.05, xt: 4.9, xo: 5.45, yi: -0.55, yt: -0.62, ys: -1.0, yl: -2.45, xb: 4.75, yb: -3.0 },
    { z: Z(330), xi: 3.0, xt: 5.3, xo: 6.05, yi: -0.35, yt: -0.42, ys: -0.8, yl: -2.32, xb: 5.0, yb: -3.3 },
    { z: Z(400), xi: 2.9, xt: 6.3, xo: 7.3, yi: 0.0, yt: 0.0, ys: -0.4, yl: -2.05, xb: 5.7, yb: -4.0 },
    { z: Z(462), xi: 2.0, xt: 7.4, xo: 8.45, yi: 0.3, yt: 0.32, ys: -0.1, yl: -1.85, xb: 6.4, yb: -4.6 },
    { z: Z(510), xi: 0.2, xt: 8.0, xo: 9.0, yi: 0.55, yt: 0.55, ys: 0.05, yl: -1.75, xb: 6.8, yb: -4.85 },
    { z: Z(552), xi: 0.0, xt: 8.4, xo: 9.38, yi: 0.75, yt: 0.75, ys: 0.2, yl: -1.72, xb: 7.0, yb: -4.9 },
    { z: Z(750), xi: 0.0, xt: 8.5, xo: 9.38, yi: 1.2, yt: 1.2, ys: 0.6, yl: -2.2, xb: 7.0, yb: -4.9 },
    { z: Z(795), xi: 0.0, xt: 8.4, xo: 9.3, yi: 1.25, yt: 1.25, ys: 0.65, yl: -3.4, xb: 7.3, yb: -4.9 },
    { z: Z(906), xi: 0.0, xt: 6.7, xo: 7.15, yi: 1.25, yt: 1.25, ys: 0.9, yl: -3.4, xb: 6.6, yb: -4.9 },
    { z: -1.0, xi: 0.0, xt: 6.7, xo: 7.12, yi: 1.25, yt: 1.25, ys: 0.9, yl: -3.2, xb: 6.5, yb: -4.9 },
  ];
  both((s) => {
    const rounds = [0.1, 0.1, 0.16, 0.12, 0.16, 0.25];
    skin(stations.map((q) => rounded(section(q).map(([x, y], i) => [x * s, y, rounds[i]]), 0.2, 4).map(([x, y]) => [x, y, q.z])), M.hull);

    // Intake: gold lip, dark throat, stepped louvres.
    const mouth = (d) => rounded(flip([[3.12 + d, -2.9 + d, 0.3], [3.12 + d, -0.62 - d, 0.3], [4.85 - d * 0.4, -0.7 - d, 0.3], [5.36 - d, -1.05 - d * 0.4, 0.3], [5.36 - d, -2.42 + d * 0.4, 0.3], [4.72 - d * 0.4, -2.95 + d, 0.3]], s), 0.3, 3);
    const zi = Z(299);
    const lip = [mouth(0.02).map(([x, y]) => [x, y, zi - 0.02]), mouth(0.02).map(([x, y]) => [x, y, zi + 0.05]), mouth(0.11).map(([x, y]) => [x, y, zi + 0.05]), mouth(0.13).map(([x, y]) => [x, y, zi - 0.05])];
    skin(lip, M.gold, { caps: [false, false], crease: 25 });
    skin([mouth(0.12).map(([x, y]) => [x, y, zi + 0.02]), mouth(0.12).map(([x, y]) => [x, y, zi + 0.025])], M.black);
    for (let i = 0; i < 4; i++) {
      const y = -1.05 - i * 0.5, w = i === 3 ? 1.75 : 2.0;
      box(w, 0.2, 0.3, 4.22 * s, y, zi - 0.02, M.dark, { turn: [0.35, 0, 0] });
      box(w * 0.55, 0.12, 0.2, 4.22 * s, y - 0.14, zi + 0.06, M.dark);
    }
    // Side thruster, plates and red marker lamps.
    const flank = curve([[Z(462), 8.42], [Z(400), 7.29], [Z(330), 6.05], [Z(299), 5.45]]);
    thruster((flank(17.0) + 0.04) * s, -0.95, 17.0, 0.45, [0, -0.49 * s, -Math.PI / 2 * s]);
    for (const [z, y] of [[19.6, -3.1], [15.0, -3.6], [12.6, -4.1]]) box(0.12, 0.06, 0.24, (flank(z) - 1.1) * s, y, z, M.navRed);
    // Chin grille on the nacelle's underside.
    box(2.3, 0.7, 0.5, 5.0 * s, -4.05, 14.9, M.black, { turn: [-0.5, 0, 0] });
    for (let i = 0; i < 9; i++) box(0.07, 0.6, 0.12, (4.05 + i * 0.24) * s, -4.0, 15.2, M.dark, { turn: [-0.5, 0, 0] });
    // Inner grille beside the cockpit.
    prism(rounded(flip([[1.75, -1.5], [2.75, -1.35], [2.95, -1.7], [2.95, -3.0], [2.4, -3.35], [1.75, -3.1]], s), 0.1), 17.6, 18.3, M.dark, { bevel: 0.08 });
    for (let i = 0; i < 7; i++) box(0.95, 0.07, 0.14, 2.35 * s, -1.7 - i * 0.2, 18.32, M.black);

    // Dark deck between nacelle and armour.
    const a1 = plan([331, 90, 0.1], [331, 156, 0.2], [395, 184, 0.3], [505, 252, 0.3], [530, 260, 0.4], [745, 262, 0.4], [770, 244], [640, 175], [470, 120], [440, 46], [365, 44]);
    const deckY = curve([[20.2, 0.0], [16, 0.75], [12, 1.05], [5, 1.5]]);
    const slope = (x, z) => deckY(z) + (1 - smooth(2, 9, Math.abs(x))) * 0.35;
    shell(flip(rounded(a1), s), slope, (x, z) => slope(x, z) - 0.24, M.dark, { cell: 0.7, round: 0.04 });
    // Hoses and edge strips under the deck's rim, the hinge recess, the arm cover.
    for (const [i, off] of [0.12, 0.3].entries()) {
      const pts = [[331, 152], [395, 180], [505, 246]].map(([px, d]) => { const [x, z] = at(px, d - i * 5); return [x * s, slope(x, z) - 0.3 - off, z]; });
      for (let k = 0; k < 2; k++) bar(pts[k], pts[k + 1], 0.16, 0.12, M.black);
    }
    { const [x, z] = at(504, 212); box(1.1, 0.14, 0.62, x * s, slope(x, z) + 0.02, z, M.black); bar([(x - 0.4) * s, slope(x, z) + 0.12, z], [(x + 0.4) * s, slope(x, z) + 0.12, z], 0.09, 0.09, M.steel); }
    { const [x, z] = at(575, 226); for (const dz of [0, 0.62]) box(0.95, 0.05, 0.42, x * s, slope(x, z) + 0.02, z - dz, M.dark, { bevel: 0.02 }); }
    for (let i = 0; i < 4; i++) { const [x, z] = at(449 + i * 5, 197); box(0.55, 0.04, 0.07, x * s, slope(x, z) + 0.02, z, M.black, { bevel: 0.01 }); }
    shell(flip(rounded(plan([520, 200, 0.1], [566, 226, 0.2], [640, 224, 0.4], [600, 205], [480, 170])), s), (x, z) => 1.9 - (Math.abs(x) - 6) * 0.35, 1.2, M.dark, { cell: 0.7, round: 0.12 });

    // Four guns in the recess under the lobes.
    for (const d of [133, 97]) gun((d / PX) * s, 1.32, 15.9, 3.0, root, 0.95);
    box(2.2, 0.6, 1.4, 3.9 * s, 1.4, 15.0, M.black);
    // Nose cannons low beside the cockpit.
    gun(2.0 * s, -2.95, 16.6, 5.0, root, 1.25);
    box(0.5, 0.7, 1.6, 2.0 * s, -2.75, 16.6, M.dark, { bevel: 0.1 });

    // MARK: Forward wing: dark leading edge and flap, winglet with gold cap.
    const wingY = curve([[8.3, 1.95], [15.5, 0.62]]);
    const wing = (lead, trail, y, thick) => {
      const l = curve(lead), t = curve(trail);
      const crown = (x, z) => { const c = clamp((l(x) - z) / (l(x) - t(x))); return 0.35 + 0.65 * Math.pow(4 * c * (1 - c), 0.6); };
      return {
        top: (x, z) => { const a = Math.abs(x); return y(a) + thick(a) * 0.5 * crown(a, z); },
        bottom: (x, z) => { const a = Math.abs(x); return y(a) - thick(a) * 0.5 * crown(a, z); },
        /** Outline between two chord fractions and two spans. */
        part: (c0, c1, x0, x1) => [[x0, c0], [x1, c0], [x1, c1], [x0, c1]].map(([x, c]) => [x * s, l(x) + (t(x) - l(x)) * c]),
      };
    };
    const proud = (w, h) => [(x, z) => w.top(x, z) + h, (x, z) => w.bottom(x, z) - h];
    const fw = wing([[7.8, Z(768)], [15.3, Z(789)]], [[7.8, Z(988)], [15.3, Z(906)]], wingY, curve([[7.8, 1.05], [15.3, 0.42]]));
    shell(fw.part(0, 1, 7.6, 15.3), fw.top, fw.bottom, M.hull, { cell: 0.45, round: 0.12 });
    shell(fw.part(-0.02, 0.13, 7.9, 15.25), ...proud(fw, 0.035), M.dark, { cell: 0.6, round: 0.1 });
    shell(fw.part(0.66, 1.03, 8.9, 14.6), ...proud(fw, 0.03), M.dark, { cell: 0.6, round: 0.06 });
    const under = (w, part, m, h = 0.05) => shell(part, (x, z) => w.bottom(x, z) + 0.05, (x, z) => w.bottom(x, z) - h, m, { cell: 0.8, round: 0.03 });
    under(fw, fw.part(0.3, 0.52, 8.6, 13.6), M.dark);
    under(fw, fw.part(0.34, 0.45, 9.2, 12.6), M.steel, 0.1);
    under(fw, fw.part(0.5, 0.7, 8.4, 10.6), M.dark);
    // Dark fillet carrying the leading edge into the hull.
    shell(flip(rounded(plan([640, 226], [738, 250, 0.8], [768, 268, 1.2], [776, 300], [800, 300], [800, 235], [700, 215])), s), (x, z) => wingY(Math.max(8.3, Math.abs(x))) + 0.42 - smooth(5, 9, z) * 0.25, 0.8, M.dark, { cell: 0.5, round: 0.12 });
    for (const [x, c] of [[9.4, 1.02], [13.6, 1.02]]) {
      const p = fw.part(c, c, x, x)[0];
      for (let i = 0; i < 4; i++) box(0.08, 0.16, 0.85, p[0] + (i - 1.5) * 0.17 * s, wingY(x) + 0.12, p[1] + 0.1, M.black);
    }
    for (let i = 0; i < 4; i++) { const p = fw.part(0.02, 0.02, 12.6 + i * 0.36, 12.6)[0]; box(0.26, 0.4, 0.34, p[0], wingY(12.6 + i * 0.36), p[1], M.black, { bevel: 0.05 }); }
    // Winglet: tall blade, wider at the bottom, tail pod.
    const winglet = (x, k) => [[x, 1.86, Z(806)], [x, 1.86, Z(868)], [x + k, 0.75, Z(908)], [x + k * 1.3, 0.35, Z(910)], [x + k, -0.35, Z(862)], [x + k * 0.6, -0.2, Z(780)], [x + k, 0.6, Z(784)]].map(([a, b, c]) => [a * s, b, c]);
    skin([winglet(15.38, 0.06), winglet(15.74, 0.02)], M.hull, { crease: 20 });
    skin([[[15.3 * s, 1.9, Z(804)], [15.3 * s, 1.9, Z(870)], [15.36 * s, 1.72, Z(876)], [15.36 * s, 1.72, Z(800)]], [[15.8 * s, 1.9, Z(804)], [15.8 * s, 1.9, Z(870)], [15.8 * s, 1.72, Z(876)], [15.8 * s, 1.72, Z(800)]]], M.gold);
    box(0.7, 0.5, 2.6, 15.35 * s, 0.35, Z(840), M.hull, { bevel: 0.15 });
    box(0.5, 0.35, 1.6, 15.4 * s, -0.1, Z(836), M.dark, { bevel: 0.1 });
    cylinder(0.2, 0.7, 15.45 * s, -0.1, Z(780), M.steel, 'z');
    cylinder(0.13, 0.12, 15.45 * s, -0.1, Z(768), s > 0 ? M.navRed : M.navGreen, 'z');

    // MARK: Rear wing up to the rear pod.
    const rearY = curve([[3, 2.55], [12.6, 3.75]]);
    const rw = wing([[3.0, Z(952)], [4.75, Z(958)], [12.3, Z(1086)]], [[3.0, Z(1245)], [12.3, Z(1238)]], rearY, curve([[3, 1.9], [6, 1.3], [12.3, 0.62]]));
    shell(rw.part(0, 1, 2.75, 12.3), rw.top, rw.bottom, M.hull, { cell: 0.45, round: 0.14 });
    shell(rw.part(-0.015, 0.17, 4.75, 12.0), ...proud(rw, 0.05), M.dark, { cell: 0.6, round: 0.12 });
    shell(flip(plan([1164, 348], [1228, 348], [1244, 328], [1242, 133], [1146, 134]), s), ...proud(rw, 0.035), M.dark, { cell: 0.6, round: 0.06 });
    under(rw, rw.part(0.36, 0.62, 7.4, 11.4), M.dark);
    under(rw, rw.part(0.42, 0.56, 8.0, 11.0), M.black, 0.1);
    const on = (x, c, h = 0) => { const p = rw.part(c, c, x, x)[0]; return [p[0], rw.top(x, p[1]) + h, p[1]]; };
    rail(on(5.6, 0.215, 0.12), on(11.4, 0.215, 0.12), 9);
    rail(on(5.6, 0.18, 0.14), on(11.4, 0.18, 0.14), 4);
    for (const x of [6.9, 9.6]) { const p = on(x, 0.2, 0.12); box(0.6, 0.3, 0.6, ...p, M.black, { bevel: 0.08 }); }
    for (let i = 0; i < 5; i++) { const p = on(10.0 + i * 0.36, 0.05, -0.05); box(0.28, 0.42, 0.4, ...p, M.black, { bevel: 0.06 }); }
    for (const x of [5.2, 9.9]) for (let i = 0; i < 4; i++) { const p = on(x + i * 0.18, 0.96, 0.05); box(0.08, 0.14, 1.1, ...p, M.black); }
    for (const x of [6.6, 8.4]) { const p = on(x, 0.83, 0.05); box(0.08, 0.1, 1.0, p[0], p[1], p[2], M.black); }
    { const p = on(6.55, 0.42, 0.06); box(0.1, 0.18, 0.4, ...p, M.gold); }
    // Shadowed carry-through under the wing.
    shell(flip(rounded(plan([1000, 120], [1010, 236, 0.6], [1120, 246, 0.6], [1300, 236, 0.4], [1326, 205, 0.3], [1310, 170], [1240, 120])), s), (x, z) => 2.3 - smooth(-9, -14, z) * 0.25, 1.15, M.dark, { cell: 0.9, round: 0.15 });
    box(0.16, 0.5, 9.5, 7.25 * s, 1.55, -8.4, M.black);

    // Pod mount at the wing's tip.
    const cap = (x, k) => [[x, 4.65, Z(1106)], [x, 4.65, Z(1160)], [x + k, 3.9, Z(1228)], [x + k, 3.2, Z(1232)], [x + k * 0.4, 2.7, Z(1150)], [x + k, 3.0, Z(1088)], [x + k, 3.7, Z(1086)]].map(([a, b, c]) => [a * s, b, c]);
    skin([cap(12.15, 0.05), cap(12.62, 0)], M.hull, { crease: 20 });
    skin([[[12.08 * s, 4.7, Z(1103)], [12.08 * s, 4.7, Z(1162)], [12.12 * s, 4.52, Z(1168)], [12.12 * s, 4.52, Z(1099)]], [[12.68 * s, 4.7, Z(1103)], [12.68 * s, 4.7, Z(1162)], [12.66 * s, 4.52, Z(1168)], [12.66 * s, 4.52, Z(1099)]]], M.gold);
    lathe([[1.0, -0.5], [1.0, 0.05], [0.8, 0.45], [0.8, 0.7]], 12.55 * s, 4.0, Z(1145), M.hull, 'x', { segments: 28 }).rotation.z = -Math.PI / 2 * s;
    lathe([[0.72, 0], [0.72, 0.3], [0.86, 0.32], [0.86, 0.55], [0.72, 0.58], [0.72, 1.6]], 12.9 * s, 4.05, Z(1145), M.dark, 'x', { segments: 24 }).rotation.z = -Math.PI / 2 * s;
    cylinder(0.22, 0.6, 12.4 * s, 3.05, Z(1086), M.steel, 'z');

    // Front pod mount on the nacelle.
    lathe([[1.25, -0.3], [1.25, 0.12], [1.05, 0.2]], 9.3 * s, -0.55, Z(600), M.hull, 'x', { segments: 32 }).rotation.z = -Math.PI / 2 * s;
    lathe([[0.95, 0], [0.95, 0.3], [1.06, 0.32], [1.06, 0.55], [0.95, 0.57], [0.95, 0.8], [1.06, 0.82], [1.06, 1.1], [0.85, 1.12], [0.85, 1.6]], 9.4 * s, -0.55, Z(600), M.dark, 'x', { segments: 28 }).rotation.z = -Math.PI / 2 * s;

    // MARK: Rear booms, sloping down to the main engines.
    const boomY = curve([[-9, 3.35], [-12, 3.1], [-16, 2.45], [-20, 1.95], [-23, 1.62]]);
    const boom = (x, z) => boomY(z) - (Math.abs(x) - 2.2) * 0.17;
    shell(flip(rounded(plan([1225, 74], [1225, 150, 0.5], [1330, 194, 0.3], [1465, 181, 0.5], [1578, 166, 0.2], [1600, 106, 0.2], [1562, 60, 0.1], [1330, 60, 0.5])), s), boom, (x, z) => boom(x, z) - 1.0, M.hull, { cell: 0.45, round: 0.12 });
    // Step against the rear wing's flap.
    thruster((139 / PX) * s, boom(4.7, Z(1414)) + 0.03, Z(1414), 0.42, [-0.14, Math.PI / 2, -0.17 * s]);
    for (const d of [134, 145]) box(0.14, 0.12, 1.0, (d * s) / PX, boom(d / PX, Z(1474)) + 0.04, Z(1474), M.paint, { turn: [-0.14, 0, 0], bevel: 0.05 });
    bar([(96 / PX) * s, boom(3.2, Z(1336)) + 0.06, Z(1336)], [(94 / PX) * s, boom(3.2, Z(1458)) + 0.06, Z(1458)], 0.2, 0.16, M.black);
    bar([(96 / PX) * s, boom(3.2, Z(1336)) + 0.05, Z(1336)], [(82 / PX) * s, boom(2.8, Z(1326)) + 0.05, Z(1326)], 0.2, 0.14, M.black);
    bar([(94 / PX) * s, boom(3.2, Z(1458)) + 0.05, Z(1458)], [(80 / PX) * s, boom(2.8, Z(1464)) + 0.05, Z(1464)], 0.2, 0.14, M.black);
    for (const px of [1345, 1470]) box(0.5, 0.3, 0.7, 2.1 * s, boom(2.1, Z(px)) - 0.12, Z(px), M.paint, { bevel: 0.08 });

    // Main engines: two nozzles side by side in a white clamp.
    const me = group('', (128 / PX) * s, 1.35, Z(1600));
    me.rotation.z = -0.1 * s;
    loft([
      { z: 1.0, p: [[-1.2, 0.45], [1.2, 0.45], [1.45, 0.1], [1.3, -0.75], [-1.3, -0.75], [-1.45, 0.1]] },
      { z: -0.7, p: [[-1.1, 0.5], [1.1, 0.5], [1.42, 0.1], [1.1, -0.68], [-1.1, -0.68], [-1.42, 0.1]] },
      { z: -1.25, p: [[-1.0, 0.44], [1.0, 0.44], [1.3, 0.08], [1.0, -0.6], [-1.0, -0.6], [-1.3, 0.08]] },
    ], M.black, { parent: me, radius: 0.12 });
    for (const x of [-0.85, -0.3, 0.3, 0.85]) {
      box(0.34, 0.2, 1.2, x, 0.58, 0.1, M.paint, { parent: me, bevel: 0.06 });
      box(0.2, 0.18, 0.8, x, 0.54, -0.72, M.steel, { parent: me, bevel: 0.05, turn: [-0.16, 0, 0] });
      box(0.3, 0.16, 1.0, x, -0.76, -0.2, M.paint, { parent: me, bevel: 0.05 });
    }
    box(0.6, 0.26, 0.9, 0, 0.66, -0.4, M.black, { parent: me, bevel: 0.08 });
    for (const x of [-0.58, 0.58]) nozzle(x, -0.06, -1.25, 0.44, me);
    for (let i = 0; i < 4; i++) box(0.05, 0.5, 0.06, -0.12 + i * 0.08, -0.06, -1.27, M.dark, { parent: me, bevel: 0.01 });

    // MARK: Tail wings and their end plates.
    const tailY = curve([[5.4, 1.15], [13.4, 2.75]]);
    const tw = wing([[4.6, Z(1420)], [6.6, Z(1432)], [7.6, Z(1482)], [13.35, Z(1512)]], [[4.6, Z(1602)], [7.6, Z(1608)], [13.35, Z(1616)]], tailY, curve([[5, 0.95], [8, 0.55], [13.4, 0.36]]));
    shell(tw.part(0.18, 1, 8.0, 13.2), tw.top, tw.bottom, M.hull, { cell: 0.5, round: 0.08 });
    shell([...plan([1430, 178]), ...plan([1440, 199], [1482, 212], [1492, 236], [1608, 236], [1606, 164], [1575, 150])].map(([x, z]) => [x * s, z]), ...proud(tw, 0.03), M.dark, { cell: 0.6, round: 0.12 });
    shell(tw.part(-0.03, 0.2, 7.95, 13.25), ...proud(tw, 0.03), M.dark, { cell: 0.6, round: 0.08 });
    under(tw, tw.part(0.2, 0.97, 8.0, 13.1), M.steel);
    { const [x, z] = at(1566, 199); box(1.0, 0.1, 1.7, x * s, tw.top(x, z) + 0.05, z, M.black, { turn: [0, 0, 0.2 * s] }); }
    for (let i = 0; i < 8; i++) {
      const x = 8.35 + i * 0.62, [px, pz] = tw.part(0.075, 0.075, x, x)[0];
      box(0.54, 0.62, 0.72, px, tailY(x), pz, M.dark, { bevel: 0.07, turn: [0, 0.09 * s, 0.2 * s] });
      cylinder(0.11, 0.7, px, tailY(x), pz, M.black, 'y', { segments: 10 }).rotation.z = 0.2 * s;
    }
    const plate = group('', 13.45 * s, 2.6, Z(1572));
    plate.rotation.z = 0.2 * s;
    const fin = [[1.75, 2.02], [-1.75, 2.02], [-2.2, -0.6], [-2.15, -1.9], [-1.55, -2.35], [2.0, -2.35], [2.2, -1.9], [2.15, 0.6]];
    slab(fin, -0.13, 0.13, M.paint, { parent: plate, radius: 0.12, bevel: 0.05 });
    slab([[1.78, 2.06], [-1.78, 2.06], [-1.84, 1.84], [1.8, 1.84]], -0.16, 0.16, M.gold, { parent: plate, bevel: 0.03 });
    for (let c = 0; c < 6; c++) for (let r = 0; r < 2; r++) {
      box(0.12, 0.56, 0.6, 0.16 * s, -1.1 - r * 0.6, 1.75 - c * 0.66, M.dark, { parent: plate, bevel: 0.05 });
      cylinder(0.1, 0.05, 0.23 * s, -1.1 - r * 0.6, 1.75 - c * 0.66, M.black, 'x', { parent: plate, segments: 8 });
    }
    for (let c = 0; c < 5; c++) for (let r = 0; r < 6; r++) {
      if (r === 3) continue;
      box(0.12, 0.58, 0.64, -0.16 * s, 1.5 - r * 0.62, 1.5 - c * 0.72, M.dark, { parent: plate, bevel: 0.05 });
      cylinder(0.1, 0.05, -0.23 * s, 1.5 - r * 0.62, 1.5 - c * 0.72, M.black, 'x', { parent: plate, segments: 8 });
    }
    for (const [y, l] of [[1.05, 1.5], [-0.62, 2.8], [-2.1, 1.6]]) box(0.1, 0.09, l, 0.17 * s, y, -0.1, M.paint, { parent: plate });
    box(0.12, 0.12, 0.7, 0.1 * s, -0.5, -2.35, M.steel, { parent: plate });
  });

  /** A nozzle facing aft: dark bell, glowing ring, inner cone. */
  function nozzle(x, y, z, r, parent) {
    lathe([[r * 0.98, 0.12], [r, -0.1], [r * 1.06, -0.3], [r * 1.18, -0.3], [r * 1.32, -0.16], [r * 1.32, 0.1]], x, y, z, M.black, 'z', { parent, segments: 24 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; box(r * 0.3, r * 0.16, 0.3, x + Math.cos(a) * r * 1.34, y + Math.sin(a) * r * 1.34, z - 0.06, M.dark, { parent, turn: [0, 0, a + Math.PI / 2] }); }
    lathe([[r * 0.52, 0], [r, -0.02]], x, y, z, M.glow, 'z', { parent, segments: 24 });
    lathe([[0, -0.28], [r * 0.2, -0.26], [r * 0.44, -0.12], [r * 0.52, 0.06]], x, y, z, M.black, 'z', { parent, segments: 18 });
  }

  // MARK: Dark spine, its hatch, and the ribbed cargo roof.
  const spineTop = curve([[-1.4, 3.62], [-4, 3.86], [-10, 3.92], [-13.4, 3.3], [-14, 3.1]]);
  const spine = [[972, 40], [975, 74, 0.2], [990, 84, 0.3], [1110, 92, 0.3], [1200, 90, 0.4], [1300, 80, 0.4], [1342, 62, 0.2]];
  shell(rounded([...spine.map(([px, d, r]) => [...at(px, d), r ?? 0]), ...[...spine].reverse().map(([px, d, r]) => { const [x, z] = at(px, d); return [-x, z, r ?? 0]; })]),
    (x, z) => spineTop(z) - Math.pow(clamp((Math.abs(x) - 1.55) / 1.6), 1.3) * 0.55, 2.4, M.dark, { cell: 0.45, round: 0.15 });
  for (let i = 0; i < 9; i++) box(0.1, 0.07, 2.9, (i - 4) * 0.32, spineTop(-5.6) + 0.02, -5.5, M.black, { turn: [-0.03, 0, 0], bevel: 0.03 });
  const frame = (d) => rounded([...plan([1118 + d, 38 - d], [1138 + d, 62 - d], [1238 - d, 62 - d], [1290 - d, 30 - d]), ...plan([1290 - d, -30 + d], [1238 - d, -62 + d], [1138 + d, -62 + d], [1118 + d, -38 + d])], 0.12);
  shell(frame(0), (x, z) => spineTop(z) + 0.16, 3.4, M.dark, { cell: 0.8, round: 0.1 });
  shell(rounded([...plan([1142, 32], [1156, 44], [1256, 44], [1268, 30]), ...plan([1268, -30], [1256, -44], [1156, -44], [1142, -32])], 0.12), (x, z) => spineTop(z) + 0.36, 3.6, M.dark, { cell: 0.8, round: 0.1 });
  box(2.7, 0.07, 0.12, 0, spineTop(-9.95) + 0.37, Z(1218), M.gold);
  for (let i = 0; i < 4; i++) box(0.3, 0.08, 1.1, -0.66 + i * 0.44, spineTop(-10.4) + 0.38, Z(1243), M.steel, { bevel: 0.04 });
  both((s) => {
    for (let i = 0; i < 16; i++) box(0.24, 0.12, 0.08, 1.7 * s, spineTop(-9) + 0.2, Z(1166 + i * 4.6), M.black, { bevel: 0.02 });
    for (const px of [1171, 1233]) box(0.3, 0.16, 0.5, 1.72 * s, spineTop(-9) + 0.26, Z(px), M.black);
    bar([2.0 * s, spineTop(-9) + 0.04, Z(1142)], [2.0 * s, spineTop(-10) + 0.04, Z(1235)], 0.09, 0.08, M.black);
    for (let i = 0; i < 18; i++) box(0.3, 0.1, 0.08, 2.95 * s, 3.36, Z(1108 + i * 4.6), M.black, { bevel: 0.02 });
  });
  const roofY = curve([[-13.4, 2.75], [-21.4, 1.42]]);
  shell([...plan([1325, 62], [1562, 62]), ...plan([1562, -62], [1325, -62])], (x, z) => roofY(z), (x, z) => roofY(z) - 0.5, M.black, { cell: 1, round: 0 });
  for (let i = 0; i < 9; i++) shell([[(i - 4) * 0.4 - 0.13, Z(1348)], [(i - 4) * 0.4 + 0.13, Z(1348)], [(i - 4) * 0.4 + 0.13, Z(1502)], [(i - 4) * 0.4 - 0.13, Z(1502)]], (x, z) => roofY(z) + 0.14, (x, z) => roofY(z) - 0.1, M.dark, { cell: 1, round: 0.04 });
  shell([...plan([1500, 48], [1512, 58], [1548, 58], [1548, 48]), ...plan([1548, -48], [1548, -58], [1512, -58], [1500, -48])], (x, z) => roofY(z) + 0.26, (x, z) => roofY(z) - 0.2, M.dark, { cell: 1, round: 0.06 });
  // Tail beam over the ramp, gold rail.
  prism([[-2.15, 1.72], [2.15, 1.72], [2.3, 0.45], [-2.3, 0.45]], -21.75, -21.0, M.dark, { bevel: 0.1 });
  for (let i = 0; i < 11; i++) box(0.12, 0.6, 0.1, (i - 5) * 0.34, 1.08, -21.78, M.black);
  box(4.7, 0.14, 0.3, 0, 0.42, -21.7, M.gold);
  both((s) => { box(0.62, 0.8, 0.3, 2.55 * s, 1.0, -21.75, M.black, { bevel: 0.08 }); box(0.4, 0.3, 0.08, 6.45 * s, 0.35, -20.9, M.navRed); });

  // MARK: Rear body: white flanks over a dark keel that sweeps up to the tail, hollow inside.
  const rise = curve([[-1, -4.9], [-13.2, -4.9], [-20.7, 0.3]]);
  const seam = curve([[0, -2.72], [-4.7, -2.56], [-5.0, -2.05], [-13.3, -0.4], [-14, 0.0], [-20.7, 0.7]]);
  const wide = curve([[0, 7.12], [-15, 7.0], [-17.5, 6.8], [-20.9, 6.2]]);
  const IN = 5.15;
  both((s) => {
    const wall = [-0.6, -4.7, -5.0, -9, -13.3, -14.2, -17.5, -20.8].map((z) => {
      const w = wide(z), top = 1.25;
      return { z, p: [[IN, top], [w - 0.4, top, 0.25], [w, top - 0.4, 0.25], [w, seam(z) - 0.1, 0.02], [IN, seam(z) - 0.1, 0.02]].map(([x, y, r]) => [x * s, y, r]) };
    });
    loft(wall, M.hull, { radius: 0.05 });
    const keel = [-0.6, -3.0, -4.7, -5.0, -9, -13.2, -14.2, -17.5, -20.7].map((z) => {
      const w = wide(z) + 0.09, y0 = seam(z), y1 = Math.min(rise(z), y0 - 0.12), foot = w - (y0 - y1) * 0.2;
      return { z, p: [[IN, y0], [w, y0, 0.05], [w, y0 - Math.min(0.5, (y0 - y1) * 0.4), 0.1], [foot, y1 + Math.min(0.35, (y0 - y1) * 0.2), 0.1], [foot - 0.35, y1, 0.1], [IN, y1]].map(([x, y, r]) => [x * s, y, r]) };
    });
    loft(keel, M.dark, { radius: 0.02 });
    // Raised frames of the keel's armour panels.
    const skinX = (z, y) => { const y0 = seam(z), y1 = Math.min(rise(z), y0 - 0.12), w = wide(z) + 0.09; return (w - Math.max(0, y0 - y - 0.4) * 0.2 + 0.02) * s; };
    const beam = (points, w = 0.27) => points.slice(1).forEach(([z, y], i) => { const [a, b] = points[i]; bar([skinX(a, b), b, a], [skinX(z, y), y, z], 0.2, w, M.dark); });
    beam([[-5.7, -2.35], [-9.3, -1.55], [-8.0, -4.2], [-6.9, -4.2], [-5.7, -2.35]]);
    beam([[-9.9, -1.45], [-13.6, -0.75], [-14.3, -2.3], [-12.8, -4.0], [-8.8, -4.2], [-9.9, -1.45]]);
    beam([[-3.0, -3.0], [-5.0, -3.0], [-6.0, -4.3], [-4.2, -4.3], [-3.0, -3.0]]);
    beam([[-15.9, -0.5], [-18.6, 0.1], [-16.6, -1.6], [-15.9, -0.5]], 0.13);
    beam([[-2, -4.62], [-13, -4.62], [-20, 0.05]], 0.2);
    for (let i = 0; i < 10; i++) box(0.1, 0.34, 0.08, skinX(-5.3 - i * 0.2, -4.6), -4.55, -5.3 - i * 0.2, M.black, { turn: [0.4, 0, 0] });
    thruster(skinX(-14.95, -0.95) + 0.02 * s, -0.95, -14.95, 0.36, [0, 0, -Math.PI / 2 * s]);
    // Boxes, latches and access plates on the white flank.
    box(0.36, 1.25, 1.6, 7.1 * s, 0.05, -8.5, M.paint, { bevel: 0.1 });
    box(0.26, 0.85, 0.65, 7.2 * s, -1.0, -2.2, M.paint, { bevel: 0.08 });
    box(0.2, 0.2, 0.5, 7.2 * s, -0.5, -2.2, M.steel);
    box(0.16, 0.12, 4.0, 7.18 * s, -1.42, -2.4, M.paint);
    box(0.16, 0.3, 1.3, 7.18 * s, -1.3, -4.4, M.paint);
    box(0.14, 0.34, 0.5, 7.17 * s, 0.35, -4.3, M.steel);
    // Ribs along the bay's walls, seen when the ramp is down.
    for (let z = -2.5; z > -19; z -= 2.2) box(0.16, Math.max(0.6, 1.1 - rise(z)), 0.22, (IN - 0.05) * s, (1.2 + Math.max(rise(z), -4.7)) / 2, z, M.steel);
    box(0.1, 0.1, 15, (IN - 0.12) * s, 0.9, -9.5, M.lamp);
  });
  // Bay: floor, ceiling and front wall.
  box(IN * 2 + 0.2, 0.34, 12.6, 0, -4.73, -7.0, M.dark, { bevel: 0.05 });
  box(IN * 2 + 0.2, 0.3, 19.4, 0, 1.2, -10.9, M.dark, { bevel: 0.05 });
  box(IN * 2, 5.6, 0.2, 0, -1.8, -1.1, M.dark);
  box(2.6, 3.4, 0.16, 0, -2.85, -1.24, M.black);
  box(2.2, 3.1, 0.14, 0, -2.9, -1.32, M.steel);
  for (const x of [-3.4, 3.4]) box(2.2, 2.6, 0.14, x, -1.6, -1.24, M.steel);
  both((s) => {
    slab([[-1.1, 1.15], [-1.1, -4.65], [-13.4, -4.65], [-20.55, 0.3], [-20.55, 1.15]], (IN - 0.06) * s, (IN + 0.02) * s, M.dark, { bevel: 0.01 });
    box(0.1, 0.5, 11.5, (IN - 0.1) * s, -2.6, -7.2, M.steel);
  });
  for (const [x, z, h] of [[-2.6, -3.4, 2.0], [0.0, -3.4, 2.0], [2.6, -3.4, 1.0], [-2.6, -5.9, 1.0]]) box(2.4, h, 2.4, x, -4.56 + h / 2, z, M.steel, { bevel: 0.08 });

  // MARK: Rear ramp, hinged at the front edge of the sloped tail.
  const ramp = group('Ramp', 0, -4.75, -13.35);
  {
    // Along the slope: l = distance from the hinge, h = height off the outer face.
    const a = Math.atan2(5.0, 7.3), L = 8.75;
    const slope = group('', 0, 0, 0, ramp);
    slope.rotation.x = a - Math.PI; // local +Z runs up the ramp, local +Y faces outside (down)
    slope.rotation.order = 'XYZ';
    const flat = (points, h0, h1, material, options = {}) => shell(points, h1, h0, material, { parent: slope, cell: 1.2, round: 0.05, ...options });
    const rect = (x0, x1, l0, l1) => [[x0, l0], [x1, l0], [x1, l1], [x0, l1]];
    flat(rect(-5.05, 5.05, 0, L), -0.35, 0, M.dark);
    // Outer face: stepped frames and long ribs.
    both((s) => {
      flat(flip([[2.2, 1.2], [4.6, 1.2], [4.6, 3.6], [3.2, 3.6], [2.2, 2.6]], s), 0, 0.12, M.dark);
      flat(flip([[3.2, 4.1], [4.6, 4.1], [4.6, 7.6], [2.0, 7.6], [2.0, 6.4], [3.2, 5.4]], s), 0, 0.12, M.dark);
      for (const l of [0.8, 8.2]) box(0.7, 0.2, 0.7, 4.3 * s, 0.05, l, M.black, { parent: slope, bevel: 0.08 });
      box(0.26, 0.24, L - 0.3, 4.92 * s, 0.04, L / 2, M.black, { parent: slope });
    });
    flat([[-2.9, 3.0], [-2.0, 1.7], [2.0, 1.7], [2.9, 3.0], [2.9, 5.2], [1.8, 6.2], [-1.8, 6.2], [-2.9, 5.2]], 0, 0.1, M.dark);
    flat([[-2.4, 3.2], [-1.7, 2.3], [1.7, 2.3], [2.4, 3.2], [2.4, 4.2], [-2.4, 4.2]], 0.08, 0.16, M.dark);
    for (const l of [2.0, 4.6, 7.0]) box(3.0, 0.1, 0.22, 0, 0.12, l, M.black, { parent: slope });
    for (let i = 0; i < 7; i++) box(0.5, 0.06, 0.1, (i - 3) * 0.75, 0.06, 0.6, M.gold, { parent: slope, turn: [0, 0.6, 0] });
    // Inner face, what one walks on.
    for (let i = 0; i < 12; i++) box(8.8, 0.08, 0.16, 0, -0.38, 0.9 + i * 0.62, M.black, { parent: slope });
    both((s) => box(0.3, 0.26, L - 0.4, 4.8 * s, -0.42, L / 2, M.steel, { parent: slope }));
  }

  // MARK: Belly: ribbed dark skirts, keel channel, hatches.
  both((s) => {
    const rib = (z0, z1, k = 0) => {
      const p = rounded(flip([[4.4, -4.6, 0.02], [4.4, -5.38 - k, 0.08], [7.25, -5.38 - k, 0.12], [9.12 + k, -3.35, 0.12], [9.12 + k, -3.0, 0.08], [8.0, -2.9, 0.02]], s), 0.05);
      skin([z0, z1].map((z) => p.map(([x, y]) => [x, y, z - (y + 2.9) * 0.2])), M.dark);
    };
    for (const [z0, z1] of [[12.3, 11.15], [11.0, 9.85], [9.7, 8.55], [8.4, 6.0]]) rib(z0, z1);
    rib(12.1, 6.2, -0.16);
    for (const z of [11.7, 10.4, 9.1, 7.2]) {
      box(0.3, 0.16, 0.3, 9.0 * s, -2.85, z, M.black);
      bar([9.17 * s, -3.12, z + 0.05], [7.42 * s, -5.0, z + 0.42], 0.1, 0.22, M.black);
    }
    shell(rounded(flip([[4.6, 12.5], [6.9, 12.5], [6.9, 7.4], [6.3, 6.6], [4.6, 6.6]], s), 0.1), -5.3, -5.44, M.black, { cell: 3, round: 0.03 });
    for (let i = 0; i < 21; i++) box(2.1, 0.07, 0.1, 5.75 * s, -5.46, 12.25 - i * 0.24, M.steel);
    // The hull's own underside: raised plate, slot, vent, dark centre section.
    const belly = curve([[24, -3], [Z(400), -4.0], [Z(462), -4.6], [Z(510), -4.82], [Z(552), -4.88], [0, -4.88]]);
    shell(rounded(flip([[3.6, 18.0], [4.9, 18.0], [6.0, 15.0], [6.3, 13.0], [2.6, 13.0], [2.8, 15.4]], s), 0.25), (x, z) => belly(z) + 0.2, (x, z) => belly(z) - 0.03 + (1 - clamp((Math.abs(x) - 2) / 3)) * 0.1, M.paint, { cell: 0.8, round: 0.05 });
    bar([3.4 * s, -4.42, 14.75], [5.5 * s, -4.86, 13.2], 0.34, 0.2, M.black);
    shell(rounded(flip([[1.3, 10.6], [2.6, 10.6], [2.6, 8.2], [1.3, 8.2]], s), 0.2), -4.8, -5.12, M.paint, { cell: 2, round: 0.05 });
    for (let i = 0; i < 6; i++) box(0.8, 0.08, 0.14, 1.95 * s, -5.14, 10.0 - i * 0.25, M.black);
    shell(rounded(flip([[2.6, 5.7], [6.7, 5.7], [6.7, 3.6], [5.0, 1.4], [2.6, 1.4]], s), 0.2), -4.7, -5.06, M.dark, { cell: 2, round: 0.06 });
    for (let i = 0; i < 4; i++) box(0.6, 0.06, 0.1, 5.2 * s, -5.08, 4.4 - i * 0.2, M.black);
    // White sill under the crew door.
    shell(rounded(flip([[6.6, 5.7], [8.0, 5.7], [7.3, 1.9], [6.4, 1.9]], s), 0.15), -4.0, -4.98, M.paint, { cell: 1.5, round: 0.1 });
    // Second skirt, beside the bay.
    const low = flip([[3.6, -4.6], [3.6, -5.12, 0.1], [6.8, -5.12, 0.2], [7.4, -3.6, 0.15], [7.35, -2.9, 0.1], [6.6, -2.8]], s);
    loft([{ z: 1.7, p: low.map(([x, y, q]) => [x * 1.12, y, q]) }, { z: 0.5, p: low.map(([x, y, q]) => [x * 1.03, y, q]) }], M.dark, { radius: 0.05 });
    loft([{ z: 0.4, p: low }, { z: -2.9, p: low }], M.dark, { radius: 0.05 });
    box(1.9, 0.08, 4.2, 4.9 * s, -5.13, -0.65, M.black);
    for (let i = 0; i < 17; i++) box(1.7, 0.07, 0.1, 4.9 * s, -5.19, 1.25 - i * 0.24, M.steel);
    // White block between the skirts, and the crew door on the slanted flank.
    const door = group('', 8.24 * s, -2.05, Z(850));
    door.rotation.y = 0.52 * s;
    slab([[1.35, -1.5], [1.1, 1.1], [-1.1, 1.1], [-1.35, -1.5]], -0.07, 0.07, M.black, { parent: door, radius: 0.2 });
    slab([[1.27, -1.42], [1.03, 1.03], [-1.03, 1.03], [-1.27, -1.42]], -0.1, 0.1, M.paint, { parent: door, radius: 0.2 });
    slab([[0.95, -1.2], [0.5, 0.1], [-0.5, 0.1], [-0.95, -1.2], [-0.4, -1.2], [-0.25, -0.5], [0.25, -0.5], [0.4, -1.2]], -0.14, 0.14, M.paint, { parent: door });
    for (const z of [-0.6, 0.6]) box(0.24, 0.2, 0.5, 0, 1.35, z, M.black, { parent: door });
    // Belly plates with thrusters, framed.
    for (const [z0, z1, x0, x1] of [[-5.4, -12.6, 1.9, 4.9]]) {
      shell(rounded(flip([[x0, z0 - 1.4], [x0 + 1, z0], [x1, z0], [x1, z1], [x0, z1]], s), 0.2), -4.7, -5.02, M.steel, { cell: 1.5, round: 0.06 });
      shell(rounded(flip([[x0 + 0.4, -8.4], [x0 + 1.2, -7.4], [x1 - 0.3, -7.4], [x1 - 0.3, -11.8], [x0 + 0.4, -11.8]], s), 0.2), -4.8, -5.1, M.dark, { cell: 1.5, round: 0.06 });
    }
    thruster(3.5 * s, -5.1, -9.6, 0.4, [Math.PI, 0, 0]);
    thruster(4.4 * s, -3.55, 17.0, 0.4, [Math.PI + 0.24, 0, 0]);
    bar([1.35 * s, -5.0, 3.5], [1.35 * s, -5.0, -13], 0.2, 0.2, M.steel);
  });
  box(2.4, 0.3, 16.4, 0, -4.92, -4.9, M.steel, { bevel: 0.08 });
  for (const z of [-4.5, -6.6, -8.6, -10.8]) for (const e of [-1, 1]) for (const [a, b] of [[[1.05, 0.95], [0.45, 0.4]], [[0.45, 0.4], [0.45, -0.4]], [[0.45, -0.4], [1.05, -0.95]]]) bar([a[0] * e, -5.1, z + a[1]], [b[0] * e, -5.1, z + b[1]], 0.18, 0.12, M.dark);
  loft([{ z: 13, p: [[-3.3, -4.0], [3.3, -4.0], [2.6, -5.0], [-2.6, -5.0]] }, { z: -1.2, p: [[-3.8, -4.0], [3.8, -4.0], [3.5, -5.03], [-3.5, -5.03]] }], M.dark, { radius: 0.1 });

  // MARK: Chin turret.
  const chin = group('ChinTurret', 0, -4.35, Z(470));
  lathe([[1.55, 0.6], [1.55, 0.1], [1.35, -0.1], [0, -0.1]], 0, 0, 0, M.black, 'y', { parent: chin, segments: 32 });
  loft([
    { z: 1.7, p: [[-0.55, -0.2], [0.55, -0.2], [0.4, -0.7], [-0.4, -0.7]] },
    { z: 0.7, p: [[-0.95, -0.05], [0.95, -0.05], [0.7, -1.5], [-0.7, -1.5]] },
    { z: -1.2, p: [[-0.95, -0.05], [0.95, -0.05], [0.65, -1.6], [-0.65, -1.6]] },
  ], M.dark, { parent: chin, radius: 0.15 });
  loft([
    { z: 1.76, p: [[-0.42, -0.3], [0.42, -0.3], [0.3, -0.74], [-0.3, -0.74]] },
    { z: 0.72, p: [[-0.6, -0.9], [0.6, -0.9], [0.5, -1.55], [-0.5, -1.55]] },
  ], M.glass, { parent: chin, radius: 0.05 });
  both((s) => {
    cylinder(0.3, 0.9, 1.15 * s, -0.75, -0.2, M.black, 'x', { parent: chin });
    gun(1.35 * s, -0.72, -0.4, 5.4, chin, 1.35);
    cylinder(0.24, 1.2, 1.35 * s, -1.1, -0.3, M.dark, 'z', { parent: chin });
  });

  // MARK: Engine pods. They turn about their mount: level in flight, upright when landed.
  const pod = (name, x, y, z, k, tall, lean) => {
    const g = group(name, x, y, z);
    g.rotation.z = lean;
    g.scale.set(k, tall, k);
    // Tall six-sided section, widest at a third from the top; `f` narrows it toward the nozzles.
    const six = (f, t = 1.98, b = -1.62) => [[-0.72 * f, t], [0.72 * f, t], [1.3 * f, t - 0.95 * f], [1.22 * f, -0.1], [0.8 * f, b], [-0.8 * f, b], [-1.22 * f, -0.1], [-1.3 * f, t - 0.95 * f]].map(([a, c]) => [a, c, 0.14]);
    const FRONT = 4.3;
    // The dark cowl ends on a slant: further back at mid height.
    const cut = (yy) => FRONT - 1.0 - 2.3 * clamp((2 - yy) / 1.6) + 0.35 * clamp((0.2 - yy) / 1.8);
    const cross = (p, zf, grow = 0) => rounded(p, 0.14, 3).map(([a, c]) => [a * (1 + grow), c + Math.sign(c) * grow, typeof zf === 'function' ? zf(c) : zf]);
    skin([cross(six(0.93, 1.88, -1.55), FRONT), cross(six(1), FRONT - 0.18), cross(six(1), (c) => cut(c) + 0.03, 0.004), cross(six(1), (c) => cut(c) - 0.12, -0.03)], M.dark, { parent: g });
    skin([cross(six(1), (c) => cut(c), 0.012), cross(six(1), -0.6, 0.012), cross(six(0.95, 1.9, -1.55), -1.8), cross(six(0.8, 1.55, -1.35), -2.7)], M.paint, { parent: g });
    skin([cross(six(0.88, 1.66, -1.5), -2.3), cross(six(0.86, 1.6, -1.45), -3.4), cross(six(0.76, 1.42, -1.3), -4.05)], M.black, { parent: g });

    // Intake: rim, black throat, louvres, centre brackets.
    skin([cross(six(0.93, 1.88, -1.55), FRONT), cross(six(0.93, 1.88, -1.55), FRONT + 0.1), cross(six(0.82, 1.72, -1.42), FRONT + 0.1), cross(six(0.8, 1.68, -1.38), FRONT - 0.1)], M.dark, { parent: g, caps: [false, false], crease: 25 });
    skin([cross(six(0.82, 1.7, -1.4), FRONT + 0.005), cross(six(0.82, 1.7, -1.4), FRONT + 0.01)], M.black, { parent: g });
    for (let i = 0; i < 10; i++) {
      const yy = 1.35 - i * 0.27, half = (yy > 1.0 ? 0.98 - (yy - 1.0) * 0.55 : yy > -0.1 ? 0.98 - (1.0 - yy) * 0.06 : 0.92 - (-0.1 - yy) * 0.28) * 0.98;
      box(half * 2, 0.09, 0.22, 0, yy, FRONT + 0.05, M.dark, { parent: g, turn: [0.5, 0, 0], bevel: 0.02 });
    }
    box(0.46, 0.75, 0.24, 0, 1.55, FRONT + 0.1, M.black, { parent: g, bevel: 0.06 });
    box(0.55, 0.9, 0.26, 0, -1.35, FRONT + 0.06, M.dark, { parent: g, bevel: 0.08 });
    // Chin: dark tongue, white rails either side.
    loft([
      { z: FRONT + 0.12, p: [[-0.42, -1.3], [0.42, -1.3], [0.36, -2.35], [-0.36, -2.35]] },
      { z: 1.4, p: [[-0.45, -1.3], [0.45, -1.3], [0.4, -2.35], [-0.4, -2.35]] },
      { z: 0.6, p: [[-0.45, -1.3], [0.45, -1.3], [0.4, -1.9], [-0.4, -1.9]] },
    ], M.black, { parent: g, radius: 0.08 });
    loft([
      { z: 2.6, p: [[-0.6, -1.5], [0.6, -1.5], [0.55, -2.2], [-0.55, -2.2]] },
      { z: -1.6, p: [[-0.7, -1.4], [0.7, -1.4], [0.6, -2.3], [-0.6, -2.3]] },
      { z: -2.6, p: [[-0.5, -1.2], [0.5, -1.2], [0.4, -1.75], [-0.4, -1.75]] },
    ], M.paint, { parent: g, radius: 0.08 });
    for (const e of [-1, 1]) {
      // Intake rail.
      loft([
        { z: 3.95, p: flip([[0.72, -1.42], [0.98, -1.36], [0.92, -2.0], [0.62, -2.05]], e) },
        { z: -0.2, p: flip([[0.72, -1.42], [1.0, -1.36], [0.94, -2.02], [0.62, -2.06]], e) },
        { z: -0.9, p: flip([[0.7, -1.42], [0.88, -1.36], [0.82, -1.7], [0.62, -1.75]], e) },
      ], M.paint, { parent: g, radius: 0.04 });
      for (const zz of [2.6, -0.4, -1.1]) box(0.1, 0.18, 0.32, 0.97 * e, -1.75, zz, M.steel, { parent: g });
      // Flank: intake squares, vents, framed hatch, seam strip.
      for (const yy of [0.62, 0.32]) box(0.06, 0.2, 0.34, 1.285 * e, yy, 0.55, M.black, { parent: g });
      for (let i = 0; i < 4; i++) box(0.05, 0.075, 0.95, (1.18 - i * 0.045) * e, -0.42 - i * 0.2, 0.1, M.black, { parent: g });
      box(0.05, 0.32, 0.8, 1.265 * e, 0.0, 0.25, M.paint, { parent: g });
      box(0.05, 0.05, 1.1, 1.1 * e, 1.32, 0.9, M.black, { parent: g, turn: [0, 0, 0.5 * e] });
      for (let i = 0; i < 5; i++) box(0.03, 0.44, 0.07, 1.05 * e, 1.52, 3.86 - i * 0.14, M.gold, { parent: g, bevel: 0.005, turn: [0.5, 0, 0.55 * e] });
      // Clamshell petal: white hinge arms, dark shield curving in behind.
      for (const yy of [0.72, 0.18, -0.36]) {
        const h = yy === 0.18 ? 0.36 : 0.42;
        bar([1.12 * e, yy, -0.75], [1.62 * e, yy, -1.0], 0.34, h * 0.7, M.paint, { parent: g, bevel: 0.05 });
        box(0.2, h, 1.35, 1.64 * e, yy, -1.55, M.paint, { parent: g, bevel: 0.05 });
        cylinder(0.11, h + 0.08, 1.68 * e, yy, -0.92, M.steel, 'y', { parent: g, segments: 10 });
        cylinder(0.12, h + 0.06, 1.62 * e, yy, -2.25, M.black, 'y', { parent: g, segments: 10 });
      }
      loft([
        { z: -2.1, p: flip([[1.42, 0.85], [1.72, 0.8], [1.72, -0.5], [1.42, -0.55]], e) },
        { z: -3.4, p: flip([[1.4, 0.85], [1.7, 0.8], [1.7, -0.5], [1.4, -0.55]], e) },
        { z: -4.3, p: flip([[1.0, 0.8], [1.2, 0.75], [1.2, -0.45], [1.0, -0.5]], e) },
      ], M.black, { parent: g, radius: 0.08 });
      for (const yy of [0.72, -0.4]) bar([1.72 * e, yy, -2.2], [1.72 * e, yy, -3.4], 0.1, 0.2, M.dark, { parent: g });
      box(0.06, 0.6, 0.9, 1.73 * e, 0.16, -2.85, M.dark, { parent: g });
      bar([1.05 * e, 0.16, -3.1], [1.45 * e, 0.16, -3.3], 0.18, 0.3, M.steel, { parent: g });
      // White shoulder plates over the nozzle block.
      loft([
        { z: -2.0, p: flip([[0.5, 1.92], [0.98, 1.62], [0.95, 1.4], [0.5, 1.6]], e) },
        { z: -3.5, p: flip([[0.42, 1.72], [0.8, 1.45], [0.78, 1.25], [0.42, 1.45]], e) },
      ], M.paint, { parent: g, radius: 0.04 });
      box(0.3, 0.4, 1.4, 0.82 * e, -1.15, -2.6, M.paint, { parent: g, bevel: 0.08, turn: [0, 0.1 * e, 0.3 * e] });
    }
    // Top: long raised plate, side rails, latches, dark recess toward the nozzles.
    loft([
      { z: FRONT - 0.75, p: [[-0.5, 1.94], [0.5, 1.94], [0.52, 1.9], [-0.52, 1.9]] },
      { z: FRONT - 0.85, p: [[-0.5, 2.1], [0.5, 2.1], [0.55, 1.9], [-0.55, 1.9]] },
      { z: 0.9, p: [[-0.46, 2.12], [0.46, 2.12], [0.5, 1.9], [-0.5, 1.9]] },
      { z: -0.4, p: [[-0.44, 2.1], [0.44, 2.1], [0.48, 1.9], [-0.48, 1.9]] },
    ], M.paint, { parent: g, radius: 0.04 });
    prism([[-0.42, -0.2], [0.42, -0.2], [0.42, 0.2], [-0.42, 0.2]], 0, 0.05, M.paint, { parent: g, radius: 0.08, bevel: 0.02 }).position.set(0, 2.1, 0);
    box(0.42, 0.04, 0.9, 0, 2.14, 2.15, M.paint, { parent: g });
    for (const e of [-1, 1]) {
      box(0.09, 0.16, 1.9, 0.64 * e, 2.02, 0.7, M.paint, { parent: g });
      box(0.07, 0.14, 1.5, 0.76 * e, 1.98, 0.8, M.paint, { parent: g });
      for (const zz of [1.0, 0.1]) box(0.12, 0.12, 0.7, 0.4 * e, 2.2, zz, M.steel, { parent: g });
      box(0.2, 0.18, 0.9, 0.42 * e, 1.98, -1.85, M.paint, { parent: g, bevel: 0.05 });
      cylinder(0.05, 0.34, 0.3 * e, 2.26, -0.5, M.steel, 'y', { parent: g, segments: 8 });
    }
    box(0.7, 0.08, 0.2, 0, 2.15, 1.05, M.black, { parent: g });
    box(0.6, 0.08, 0.14, 0, 2.15, 0.2, M.black, { parent: g });
    box(0.5, 0.22, 1.1, 0, 1.78, -2.25, M.black, { parent: g, bevel: 0.06 });
    box(0.44, 0.2, 0.8, 0, 1.62, -3.2, M.dark, { parent: g, bevel: 0.06 });
    // Two nozzles, one above the other, in octagonal collars.
    for (const yy of [0.72, -0.66]) {
      lathe([[0.6, -0.14], [0.78, -0.14], [0.9, 0], [0.9, 0.5]], 0, yy, -4.05, M.black, 'z', { parent: g, segments: 8, crease: 20 });
      nozzle(0, yy, -4.14, 0.5, g);
    }
    for (let i = 0; i < 5; i++) box(0.06, 0.34, 0.1, (i - 2) * 0.12, 0.03, -4.1, M.dark, { parent: g, bevel: 0.01 });
  };
  both((s) => {
    pod(`EngineFront${side(s)}`, 12.05 * s, -0.5, Z(616), 0.98, 1.08, 0);
    pod(`EngineRear${side(s)}`, 15.35 * s, 5.35, Z(1146), 1.08, 1.32, 0.13 * s);
  });

  // MARK: Landing gear, folded forward into the skirts.
  for (const [sx, z, n] of [[1, 9.6, 'RF'], [-1, 9.6, 'LF'], [1, -1.6, 'RB'], [-1, -1.6, 'LB']]) {
    const leg = group(`Gear_${n}`, 5.4 * sx, -4.3, z);
    leg.rotation.x = -Math.PI / 2;
    for (const e of [-0.45, 0.45]) {
      cylinder(0.24, 1.5, e, -0.75, 0, M.steel, 'y', { parent: leg });
      cylinder(0.16, 1.5, e, -1.9, 0, M.paint, 'y', { parent: leg });
      bar([e, -1.0, 0.1], [e, -2.3, 0.34], 0.12, 0.14, M.black, { parent: leg });
    }
    box(1.5, 0.3, 0.5, 0, -1.4, 0, M.black, { parent: leg, bevel: 0.08 });
    box(1.7, 0.22, 0.72, 0, -2.6, 0, M.dark, { parent: leg, bevel: 0.08 });
    for (const e of [-0.55, 0.55]) box(0.7, 0.2, 0.84, e, -2.78, 0, M.black, { parent: leg, bevel: 0.06 });
  }

  const boxMap = (p, n) => {
    const [x, y, z] = n.map(Math.abs);
    return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 3.2);
  };
  return bake(THREE, root, {
    moving: ['Ramp', 'Gear_RF', 'Gear_LF', 'Gear_RB', 'Gear_LB', 'EngineFrontR', 'EngineFrontL', 'EngineRearR', 'EngineRearL'],
    share: { EngineFrontL: 'EngineFrontR', EngineRearR: 'EngineFrontR', EngineRearL: 'EngineFrontR', Gear_LF: 'Gear_RF', Gear_RB: 'Gear_RF', Gear_LB: 'Gear_RF' },
    keep: (x, y, z) => Math.abs(x) < 5.5 && z < -0.9 && z > -21 && y < 1.5, // the bay, shut away until the ramp opens
    noShadow: ['Glass', 'Lamp', 'Screen', 'NavRed', 'NavGreen'],
    uv: (material, p, n) => {
      if (material.name !== 'Hull') return boxMap(p, n);
      const up = n[1] / (Math.hypot(...n) || 1);
      if (up > 0.5) return sheetTop(p[0], p[2]);
      if (up < -0.6) return [0.002, 0.998]; // plain paint underneath
      return sheetSide(p[1], p[2]);
    },
  });
}
