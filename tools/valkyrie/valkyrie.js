// Original Anvil Valkyrie, modelled by hand from public reference views (above, below, port, front,
// rear and landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures
// are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 48 × 36.5 × 11.3 m.
// Named nodes for the app: "Ramp" (hinged at its front edge, closed = as built, turning −51.5° about X
// lowers it), "Gear_*" (folded = as stored; +90° about X deploys them) with their "Foot_*" (−90°, so
// the feet stay level) and "Engine*" (four pods, turning −90° about X points them down, for VTOL).
// Materials named "EngineGlow" light up with engine power.

import { detailKit, bake, curve, rounded, smooth, clamp } from '../asgard/detail.js';
import { panelTexture } from '../asgard/asgard.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// MARK: - Measures
// Public views, 1920 px wide: above and below 27.8 px a metre, nose at the left; side 36 px a metre
// on the centre line, 38.5 at the pods. Points are written [z, x], in metres, read on those views.

/** [z, x, r?] measured on the upper side (nearer the camera: 2 % too large) → [x, z, r?]. */
const up = (points, k = 0.982) => points.map(([z, x, r]) => (r === undefined ? [x * k, z * k] : [x * k, z * k, r]));
/** Half outline → whole outline, mirrored. Points on the centre line are kept once. */
const mirrored = (half) => [...half, ...[...half].reverse().filter(([x]) => x > 1e-6).map(([x, z, r]) => (r === undefined ? [-x, z] : [-x, z, r]))];

// MARK: - Markings: one drawn sheet, the ship from above and from the side
const SHEET = 2048;
const K = SHEET / 49.4;
const sheetTop = (x, z) => [((24.7 - z) * K) / SHEET, 1 - ((x + 17.3) * K) / SHEET];
const sheetSide = (y, z) => [((24.7 - z) * K) / SHEET, 1 - (1438 + (8.2 - y) * K) / SHEET];

/** Panel lines, hatches, vents and bands of the hull, drawn over plain white. */
function hullSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  const rnd = random(23);
  g.fillStyle = '#e9e9e9';
  g.fillRect(0, 0, SHEET, SHEET);
  const m = 1 / K;
  const INK = 'rgba(12,14,18,0.75)', PALE = 'rgba(255,255,255,0.75)', BAND = '#8f929b', BLACK = '#1c1d20', GOLD = '#ffd060';
  const path = (points, close) => { g.beginPath(); points.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); if (close) g.closePath(); };
  const line = (points, w = 1, color = INK, close = false) => { g.strokeStyle = color; g.lineWidth = w * m; path(points, close); g.stroke(); };
  const fill = (points, color) => { g.fillStyle = color; path(points, true); g.fill(); };
  const rect = (a, b, w, h, color = BLACK) => { g.fillStyle = color; g.fillRect(a - w / 2, b - h / 2, w, h); };
  const pill = (a, b, w, h, r = 0.08, stroke = INK, inner) => {
    g.beginPath(); g.roundRect(a - w / 2, b - h / 2, w, h, r);
    if (inner) { g.fillStyle = inner; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 0.9 * m; g.stroke(); }
  };
  const dot = (a, b, r = 0.045, color = INK) => { g.fillStyle = color; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); };
  const rivets = (points, step = 0.22) => points.slice(1).forEach((q, i) => {
    const p = points[i], n = Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / step);
    for (let k = 0; k <= n; k++) dot(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, 0.017, 'rgba(10,12,16,0.5)');
  });
  const wear = (a, b, w, h, n, alpha = 0.16) => {
    for (let i = 0; i < n; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * alpha})`; g.fillRect(a + rnd() * w, b + rnd() * h, 0.1 + rnd() * 0.9, 0.02 + rnd() * 0.04); }
  };

  // Seen from above: (metres along, metres off the centre line), port side down, nose at the left.
  g.setTransform(-K * 0.982, 0, 0, K * 0.982, 24.7 * K, 17.3 * K);
  for (let i = 0; i < 80; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + rnd() * 0.05})`;
    g.fillRect(-22 + rnd() * 40, -9 + rnd() * 18, 0.7 + rnd() * 4, 0.4 + rnd() * 2);
  }
  // Three darker bands across the port shoulder only.
  fill([[11, 2.6], [9.4, 2.7], [12.3, 7.0], [13.8, 6.6]], BAND);
  fill([[7.5, 2.8], [6.3, 3.4], [9.2, 7.95], [10.75, 7.5]], BAND);
  fill([[4.6, 4.8], [7.25, 8.6], [5.6, 9.1], [1.6, 9.0]], BAND);
  for (const side of [1, -1]) {
    g.save();
    g.scale(1, side);
    // Shoulders ahead of the ring.
    line([[15.2, 2.35], [7.6, 2.6]], 1.2); line([[14.9, 6.1], [12.0, 6.95], [7.2, 8.5], [5.6, 8.85]], 0.7);
    line([[13.5, 5.3], [13.5, 2.6]], 0.7); line([[9.9, 2.6], [8.7, 5.3], [9.5, 7.4]], 0.8); line([[5.9, 5.0], [5.2, 8.7]], 0.8);
    rivets([[14.9, 5.3], [14.2, 6.05], [9, 7.7], [5.6, 8.6], [0.8, 8.5]]);
    for (let i = 0; i < 9; i++) fill([[13.1 - i * 0.18, 5.55 + i * 0.02], [13.0 - i * 0.18, 5.55 + i * 0.02], [12.9 - i * 0.18, 6.25 + i * 0.02], [13.0 - i * 0.18, 6.25 + i * 0.02]], BLACK);
    for (let i = 0; i < 5; i++) rect(7.1, 3.35 + i * 0.09, 0.42, 0.04);
    pill(12.75, 3.9, 1.7, 1.1, 0.1); for (const [a, b] of [[14.0, 3.6], [14.0, 4.0]]) rect(a, b, 0.18, 0.16);
    pill(6.8, 5.15, 0.4, 0.24); pill(15.1, 4.1, 0.24, 0.05, 0.02, null, '#ffffff'); dot(8.7, 7.45, 0.12, '#a08a50'); dot(8.7, 7.45, 0.05);
    for (const [a, b] of [[14.7, 3.45], [11.6, 5.3], [9.3, 4.6], [5.3, 5.6], [2.2, 7.5], [-1.9, 5.3], [-4.8, 5.85], [10.4, 6.5], [7.9, 6.2]]) dot(a, b);
    // Behind the ring, down the booms.
    line([[-0.5, 6.15], [-1.4, 5.65]], 2.2, BLACK); line([[-1.6, 7.9], [-3.4, 7.9]], 2.4, BLACK); line([[-1.6, 8.15], [-3.1, 8.15]], 3, 'rgba(12,14,18,0.35)');
    for (let i = 0; i < 4; i++) rect(-3.98, 3.65 + i * 0.24, 0.62, 0.1, 'rgba(12,14,18,0.3)');
    fill([[-5.4, 3.35], [-5.35, 4.6], [-11.2, 5.0], [-11.2, 4.65], [-7.2, 4.4], [-7.2, 3.55], [-11.3, 3.9], [-11.3, 3.8]], '#77706c');
    line([[-7.3, 3.65], [-11.0, 3.95], [-11.0, 4.55], [-7.3, 4.3]], 0.6);
    line([[-6.2, 6.45], [-8.3, 6.5]], 0.8); line([[-9.9, 6.0], [-11, 6.0]], 0.7); line([[-9.9, 6.3], [-11, 6.3]], 0.7); line([[-11.7, 6.0], [-12.8, 6.0]], 0.7);
    line([[-11.6, 7.2], [-11.6, 4.2]], 0.8); line([[-17.3, 6.6], [-17.3, 3.9]], 0.9); line([[-20.2, 6.2], [-20.2, 3.2]], 0.5); line([[-14.4, 6.25], [-16.8, 6.1]], 0.8);
    pill(-16.05, 5.2, 1.55, 1.05, 0.1); pill(-18.1, 4.95, 1.2, 0.12, 0.05); pill(-18.1, 5.35, 1.2, 0.12, 0.05);
    for (const [a, b] of [[-19.8, 5.0], [-20.9, 5.0]]) pill(a, b, 0.5, 0.5, 0.2, 'rgba(12,14,18,0.35)');
    pill(-14.65, 5.0, 0.16, 0.12); pill(-14.65, 5.4, 0.16, 0.12); pill(-19.6, 4.2, 0.35, 0.18); pill(-19.6, 6.0, 0.35, 0.18);
    fill([[-20.9, 6.05], [-21.2, 6.02], [-21.2, 6.1], [-20.9, 6.13]], '#ffffff');
    rivets([[-5.2, 7.2], [-12, 7.1], [-17.2, 6.55]]); rivets([[-5, 3.2], [-17, 4.0]]);
    // Ridge.
    line([[18, 1.55], [7.4, 1.95]], 0.6); line([[13.9, 1.3], [11.6, 1.35]], 1.3); rect(10.3, 1.28, 1.2, 0.08); rect(17.4, 1.23, 0.35, 0.07); rect(13.95, 2.02, 0.5, 0.05); rect(11.9, 2.12, 0.5, 0.05);
    pill(14.2, 0.7, 0.42, 0.24); pill(16.3, 1.35, 0.5, 0.12); pill(10.6, 2.18, 0.4, 0.12); pill(9.95, 1.75, 0.66, 0.36); pill(9.1, 1.75, 0.66, 0.36); pill(7.85, 0.85, 0.42, 0.14);
    // Forward deck plates.
    line([[20.4, 5.2], [16.9, 7.1], [14.6, 8.0]], 0.9); line([[15.3, 2.4], [15.3, 5.2]], 0.7); rivets([[17.5, 2.9], [15.4, 3.0]]);
    pill(12.0, 7.35, 0.75, 1.0, 0.1, PALE.replace('0.75', '0.3')); pill(11.2, 7.8, 1.6, 0.3, 0.15, PALE.replace('0.75', '0.35'));
    rect(11.5, 8.75, 0.6, 0.2, 'rgba(12,14,18,0.45)'); rect(10.95, 8.75, 0.2, 0.2, 'rgba(12,14,18,0.45)'); line([[12.5, 8.4], [9.7, 8.45], [9.7, 9.0], [12.5, 9.1]], 0.6);
    for (let i = 0; i < 4; i++) line([[16.3, 6.85 + i * 0.1], [15.5, 7.15 + i * 0.1]], 1.7, BLACK);
    wear(16.5, 2.4, 3.4, 3.0, 70, 0.12);
    // Forward wing.
    line([[3.2, 9.7], [-0.4, 15.9]], 1.2); line([[0.4, 9.9], [-3.1, 8.9]], 1); pill(0.7, 9.55, 0.55, 0.35, 0.1); pill(0.5, 11.9, 0.5, 0.3, 0.12, '#8a7a4c'); dot(1.4, 12.9, 0.1, '#a08a50');
    pill(-3.2, 12.6, 0.8, 0.8, 0.25, PALE.replace('0.75', '0.4')); rivets([[3.0, 10.4], [-0.6, 15.8]]);
    fill([[-3.6, 10.5], [-3.7, 10.5], [-4.55, 14.2], [-4.45, 14.2]], '#c9ced6');
    for (const [a, b] of [[-3.05, 9.75], [-3.2, 10.45], [-4.1, 14.6]]) rect(a, b, 0.3, 0.14, '#dfe3e8');
    line([[-1.3, 9.8], [-3.0, 16]], 1);
    // Tail wing.
    line([[-19.9, 8.4], [-20.2, 12]], 1); line([[-20.7, 8.4], [-20.9, 12]], 0.6); line([[-21.6, 8.4], [-21.9, 12]], 0.6); rivets([[-20.1, 8.4], [-20.4, 12]]);
    for (let i = 0; i < 9; i++) line([[-21.95, 9.6 + i * 0.16], [-22.2, 9.45 + i * 0.16]], 2.2, 'rgba(12,14,18,0.55)');
    for (let i = 0; i < 3; i++) { rect(-19.95, 8.6 + i * 0.2, 0.3, 0.1); rect(-20.4, 11.3 + i * 0.2, 0.3, 0.1); }
    // Roof panels.
    line([[-7.6, 1.2], [-7.6, 0.7]], 1); line([[-9.9, 1.0], [-13.2, 1.0]], 2.6, BLACK); line([[-10, 2.95], [-13, 2.7]], 1.2, BLACK);
    line([[-11.8, 0], [-11.8, 3.6]], 0.9); line([[-14.6, 0], [-14.6, 3.7]], 0.6); line([[-19.3, 0], [-19.3, 1.85], [-20.4, 1.85]], 1.1);
    g.setLineDash([0.36, 0.16]); g.lineWidth = 2.4 * m; g.strokeStyle = 'rgba(235,238,242,0.55)';
    g.beginPath(); g.roundRect(-9.65, 0.65, 1.85, 1.05, 0.3); g.stroke(); g.setLineDash([]);
    dot(-12.35, 1.85, 0.18, 'rgba(12,14,18,0.5)');
    g.restore();
  }
  // Around the turret ring.
  for (const r of [5.45, 5.0, 4.6]) { g.strokeStyle = 'rgba(12,14,18,0.55)'; g.lineWidth = 0.8 * m; g.beginPath(); g.arc(1.98, 0, r, 0, 7); g.stroke(); }
  for (let i = 0; i < 90; i++) dot(1.98 + Math.cos(i * 0.0698) * 5.2, Math.sin(i * 0.0698) * 5.2, 0.018);
  wear(13.5, -1.6, 4.6, 3.2, 160, 0.3); wear(2, -8, 12, 16, 80, 0.25); wear(-20, -6, 14, 12, 80, 0.22);
  // Deck code, read from behind the ship; painted, not an emblem.
  const text = (word, along, off, size, color) => {
    g.save();
    g.setTransform(K, 0, 0, K, (24.7 - along * 0.982) * K, (17.3 + off * 0.982) * K);
    g.rotate(-Math.PI / 2);
    g.fillStyle = color;
    g.font = `700 ${size}px "Arial Narrow", Arial, sans-serif`;
    g.textAlign = 'center';
    g.fillText(word, 0, 0);
    g.restore();
  };
  text('A1', -17.1, 0.15, 2.9, 'rgba(255,255,255,0.85)');
  text('-A', -17.1, -2.3, 1.6, 'rgba(255,255,255,0.85)');
  text('A1-A', 17.4, 4.1, 1.1, 'rgba(255,255,255,0.6)');

  // Seen from the side: (metres along, metres up). Used on both flanks, so no writing.
  g.setTransform(-K, 0, 0, -K, 24.7 * K, 1438 + 8.2 * K);
  for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + rnd() * 0.05})`; g.fillRect(-16 + rnd() * 36, -4 + rnd() * 5, 0.8 + rnd() * 3, 0.4 + rnd() * 1.4); }
  for (let i = 0; i < 7; i++) line([[21.15, -0.65 - i * 0.18], [20.95, -0.8 - i * 0.18]], 2.6, '#d9dde2');
  line([[20.9, -1.9], [17.7, -1.6], [14.6, -1.3], [4, -1.0]], 0.9); line([[20.7, -0.1], [20.7, -1.9]], 0.7); line([[17.6, 0.5], [17.6, -1.6]], 0.8); line([[15.0, 0.9], [15.0, -1.4]], 0.8); line([[11.9, 1.2], [11.9, -4]], 0.8); line([[8.4, 1.2], [8.4, -2.9]], 0.7);
  line([[19.0, -2.1], [16.4, -1.95]], 0.6); line([[5.5, 1.2], [5.5, -4]], 0.7);
  rivets([[20.8, -1.75], [14.6, -1.2], [5, -0.95]]); rivets([[21, 0.0], [15, 0.95], [5, 1.15]]);
  for (const [z, y] of [[20.25, -0.45], [18.2, -0.1]]) { rect(z, y, 0.24, 0.42, '#15161a'); rect(z, y - 0.08, 0.14, 0.14, '#7a2a24'); rect(z - 0.26, y + 0.02, 0.06, 0.18, GOLD); }
  rect(19.75, -0.55, 0.36, 0.03, '#b9bec6'); pill(16.5, -0.6, 1.25, 1.0, 0.05); 
  for (const [z, y] of [[6.2, -2.0], [5.9, -2.0]]) dot(z, y, 0.07, BLACK);
  pill(5.55, 0.45, 0.6, 0.7, 0.2, INK, '#4a4b50');
  // Rear flank.
  line([[-0.2, -0.3], [-1.6, -0.35], [-1.6, -1.4], [-5.0, -1.4], [-5.6, -1.0], [-7.5, -1.0]], 0.9); pill(-1.0, -0.95, 0.75, 0.16); for (const z of [-1.9, -2.1]) dot(z, -1.0, 0.06, BLACK);
  line([[-5.8, 1.3], [-5.8, -1.6]], 0.8); line([[-9, 1.3], [-9, -1.6]], 0.8); line([[-13.2, 1.8], [-13.2, -1.5]], 0.8); pill(-0.5, 0.35, 0.7, 0.8, 0.06, 'rgba(12,14,18,0.4)');
  rivets([[-0.3, 1.2], [-14, 1.4]]); rivets([[-0.3, -1.6], [-6, -1.6]]);
  rect(-14.4, -0.6, 0.35, 0.5, '#33343a'); wear(-15, -2, 34, 3, 90, 0.2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.userData.mimeType = 'image/webp';
  return texture;
}

// MARK: - The ship

export function buildValkyrie(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  panels.userData.mimeType = 'image/webp';
  const sheet = hullSheet(THREE);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x46515a, { map: sheet, metalness: 0.15, roughness: 0.6 }),
    deck: mat('Deck', 0x4a4643, { map: sheet, metalness: 0.25, roughness: 0.55 }),
    paint: mat('Paint', 0x455059, { map: panels, metalness: 0.15, roughness: 0.5 }),
    dark: mat('Dark', 0x4b4845, { map: panels, metalness: 0.3, roughness: 0.6 }),
    black: mat('Black', 0x1b1b1d, { metalness: 0.4, roughness: 0.6 }),
    steel: mat('Steel', 0x85888c, { metalness: 0.75, roughness: 0.42 }),
    gold: mat('Trim', 0xb98a1e, { metalness: 0.2, roughness: 0.5 }),
    brown: mat('Seat', 0x2b2f36, { roughness: 0.8 }),
    glass: mat('Glass', 0x1b4a56, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.4 }),
    amber: mat('AmberGlass', 0x7a4a0c, { metalness: 0.2, roughness: 0.08, transparent: true, opacity: 0.72 }),
    screen: mat('Screen', 0x2bb6d8, { emissive: 0x1fa8d0, emissiveIntensity: 1.2 }),
    lamp: mat('Lamp', 0xe8f6ff, { emissive: 0xbfe8ff, emissiveIntensity: 1.6 }),
    glow: mat('EngineGlow', 0x4a8cff, { emissive: 0x2a6cff, emissiveIntensity: 1.7 }),
    navRed: mat('NavRed', 0xd01010, { emissive: 0xc80808, emissiveIntensity: 1.2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
  };
  const root = new THREE.Group();
  root.name = 'AnvilValkyrie';
  const { shell, skin, loft, box: chamfered, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  /** Box: chamfered when big enough for the chamfer to be seen, plain otherwise (four times lighter). */
  const box = (w, h, l, x, y, z, material, options = {}) => {
    if (Math.min(w, h, l) > 0.2) return chamfered(w, h, l, x, y, z, material, options);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), material);
    m.userData.crease = 20;
    m.position.set(x, y, z);
    if (options.turn) m.rotation.set(...options.turn);
    (options.parent ?? root).add(m);
    return m;
  };
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');
  const flip = (points, s) => points.map(([x, ...rest]) => [x * s, ...rest]);

  /** A round thruster in its square plate, facing `turn` (Euler angles; at rest it faces up). */
  const thruster = (x, y, z, r, turn = [0, 0, 0], parent, plate = M.paint) => {
    const g = group('', x, y, z, parent);
    g.rotation.set(...turn);
    prism([[-r * 1.35, -r * 1.7], [r * 1.35, -r * 1.7], [r * 1.35, r * 1.7], [-r * 1.35, r * 1.7]], -0.09, 0.07, plate, { parent: g, radius: 0.1, bevel: 0.03 }).rotation.x = -Math.PI / 2;
    lathe([[r * 1.15, 0.02], [r * 1.15, 0.13], [r, 0.15], [r * 0.9, 0.04], [r * 0.9, -0.05]], 0, 0, 0, M.dark, 'y', { parent: g, segments: 20 });
    cylinder(r * 0.9, 0.04, 0, 0.06, 0, M.black, 'y', { parent: g });
    for (const k of [-0.5, 0, 0.5]) box(r * 0.14, 0.08, r * 1.5 * Math.sqrt(1 - k * k), k * r, 0.1, 0, M.dark, { parent: g });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.1, 0.07, 0.16, sx * r * 1.18, 0.08, sz * r * 1.5, M.steel, { parent: g });
    return g;
  };
  /** A twin-barrelled gun pointing forward, seen from (x, y, z), its breech. */
  const gun = (x, y, z, length, parent, k = 1) => {
    const g = group('', x, y, z, parent);
    box(0.3 * k, 0.36 * k, length * 0.32, 0, 0, length * 0.1, M.black, { parent: g });
    box(0.2 * k, 0.2 * k, length * 0.24, 0, 0.2 * k, length * 0.16, M.dark, { parent: g });
    box(0.22 * k, 0.26 * k, length * 0.28, 0, 0, length * 0.38, M.dark, { parent: g });
    for (const e of [-0.07, 0.07]) {
      cylinder(0.05 * k, length * 0.5, e * k, 0.02, length * 0.74, M.black, 'z', { parent: g, segments: 8 });
      cylinder(0.075 * k, length * 0.09, e * k, 0.02, length * 0.96, M.black, 'z', { parent: g, segments: 8 });
    }
    for (let i = 0; i < 4; i++) box(0.27 * k, 0.07, 0.05, 0, 0.02, length * (0.3 + i * 0.07), M.black, { parent: g });
    return g;
  };
  /** A nozzle facing aft: dark bell, glowing ring, inner cone. */
  const nozzle = (x, y, z, r, parent) => {
    lathe([[r * 0.98, 0.12], [r, -0.1], [r * 1.06, -0.3], [r * 1.18, -0.3], [r * 1.32, -0.16], [r * 1.32, 0.1]], x, y, z, M.black, 'z', { parent, segments: 24 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; box(r * 0.5, r * 0.18, 0.3, x + Math.cos(a) * r * 1.36, y + Math.sin(a) * r * 1.36, z - 0.06, M.dark, { parent, turn: [0, 0, a + Math.PI / 2] }); }
    lathe([[r * 0.16, 0], [r, -0.02]], x, y, z, M.glow, 'z', { parent, segments: 24 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI; box(r * 1.96, 0.025, 0.06, x, y, z - 0.05, M.black, { parent, turn: [0, 0, a + 0.2] }); }
    lathe([[0, -0.2], [r * 0.1, -0.18], [r * 0.18, -0.08], [r * 0.2, 0.06]], x, y, z, M.black, 'z', { parent, segments: 16 });
  };
  /** Row of `n` small black blocks from a to b: the clasps seen all over the hull. */
  const row = (a, b, n, size, material = M.black, parent) => {
    for (let i = 0; i < n; i++) box(...size, ...a.map((v, k) => v + ((b[k] - v) * i) / Math.max(1, n - 1)), material, { parent, bevel: 0.03 });
  };

  // MARK: Upper armour: central ridge, two arched shoulders, ring, two booms.
  const RING = 1.95, TOP = 4.5;
  const crest = curve([[18.4, 2.38], [17, 2.72], [15, 3.08], [12, 3.6], [10, 3.92], [6, 4.42], [2, 4.5], [-6, 4.45]]);
  const peakX = curve([[15.2, 4.3], [5, 5.3], [-3, 4.6], [-6, 3.4], [-22, 3.2]]);
  const peakY = curve([[15.2, 3.32], [13, 3.62], [10, 4.02], [6, 4.42], [0, 4.5], [-5, 4.42], [-12, 3.95], [-17.5, 3.2], [-22.2, 2.6]]);
  const brim = curve([[15.2, 2.72], [13, 3.0], [9, 3.1], [7, 3.28], [3, 3.5], [-4.8, 3.45], [-5.6, 3.62], [-12, 3.2], [-17.5, 2.6], [-22.2, 2.05]]);
  const rim = curve([[15, 5.4], [14.2, 6.1], [11.8, 6.9], [7, 8.35], [5.5, 8.7], [3, 8.7], [-4.8, 8.3], [-5.2, 7.2], [-12, 7.1], [-18, 6.35], [-21.5, 5.6]]);
  const deck = (x, z) => {
    const ax = Math.abs(x), px = peakX(z), py = peakY(z);
    const t = clamp((ax - px) / (rim(z) - px));
    const trough = 0.8 * (1 - smooth(5.5, 14, 19.5 - z));
    let lobe = ax > px ? py + (brim(z) - py) * Math.pow(t, 1.12) : py - trough * smooth(0, 1, (px - ax) / (px - 2.3));
    if (z > 15.4) lobe = crest(z) - 0.5;
    let y = lobe;
    if (z > 5) { const w = 1 - smooth(1.7, 2.35, ax); y = lobe + (crest(z) - lobe) * Math.max(w, z > 15.4 ? 1 - smooth(1.6, 2.5, ax) : 0); }
    const r = Math.hypot(x, z - RING);
    if (r < 3.72) return 3.55 + smooth(3.5, 3.72, r) * 0.85;
    return y + (TOP - y) * (1 - smooth(4.4, 6.4, r));
  };
  const armour = mirrored(up([[18.7, 0], [18.7, 1.5, 0.05], [17.9, 2.3, 0.1], [15.35, 2.4, 0.1], [15.35, 5.3, 0.5], [14.3, 6.3, 0.5], [12, 7.0], [7.1, 8.5, 0.5], [5.6, 8.9, 0.6], [3, 8.9, 0.4], [0.6, 8.7], [-4.9, 8.5, 0.05], [-4.9, 7.35, 0.05], [-12, 7.25, 1], [-14, 7.05, 1], [-18.5, 6.45], [-21.3, 6.1, 0.1], [-22.1, 5.4, 0.1], [-22.1, 3.95, 0.1], [-21.3, 3.1, 0.1], [-18.1, 3.2, 0.1], [-17.5, 3.85, 0.1], [-3.6, 2.98, 0.3], [-2.6, 2.4, 0.2], [-2.75, 2.0, 0.2], [-4.6, 1.0, 0.6], [-5.05, 0.5, 0.4], [-5.05, 0]]));
  shell(rounded(armour, 0.05), deck, (x, z) => deck(x, z) - (z > 8 ? 0.26 : 0.34), M.hull, { cell: 0.55, round: 0.06 });
  // Shadowed body under it.
  shell(mirrored(up([[17.6, 0], [17.6, 2.1], [14, 2.3], [13.4, 5.2], [11.5, 6.4], [6, 7.9], [-4.5, 7.7], [-4.5, 0]])),
    (x, z) => deck(x, z) - 0.3, 1.1, M.black, { cell: 1.1, round: 0 });

  both((s) => shell(flip(up([[-4.4, 3.9], [-4.4, 6.8], [-12, 6.7], [-17.6, 5.7], [-17.6, 4.3], [-12, 4.0]]), s), (x, z) => deck(x, z) - 0.3, 1.6, M.black, { cell: 1.6, round: 0 }));

  // Turret ring: raised lip, dark band, cover plates cut straight over the pit, toothed ring below.
  lathe([[4.75, 4.42], [4.62, 4.56], [4.32, 4.58], [4.28, 4.5]], 0, 0, RING, M.hull, 'y', { segments: 56 });
  lathe([[4.3, 4.4], [4.3, 4.53], [3.8, 4.53], [3.78, 4.4]], 0, 0, RING, M.black, 'y', { segments: 56 });
  lathe([[3.8, 4.4], [3.8, 4.58], [3.45, 4.58], [3.4, 4.2], [3.4, 3.5]], 0, 0, RING, M.paint, 'y', { segments: 56 });
  lathe([[3.42, 3.62], [2.55, 3.62], [2.45, 3.45], [0, 3.45]], 0, 0, RING, M.black, 'y', { segments: 40 });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; box(0.1, 0.14, 0.5, Math.sin(a) * 2.75, 3.66, RING + Math.cos(a) * 2.75, M.dark, { turn: [0, a, 0] }); }
  both((s) => {
    const a = Math.acos(2.62 / 3.5), chord = [];
    for (let i = 0; i <= 14; i++) { const t = -a + (2 * a * i) / 14; chord.push([Math.cos(t) * 3.5 * s, RING + Math.sin(t) * 3.5]); }
    shell(chord, 4.5, 4.32, M.paint, { cell: 2, round: 0.03 });
    box(0.09, 0.1, 3.5, 2.7 * s, 4.52, RING, M.black);
    box(0.34, 0.06, 0.9, 3.0 * s, 4.52, RING, M.dark);
    // Thruster plates, vents and handles on the shoulders.
    const on = (x, z, h = 0) => [x * s, deck(x, z) + h, z];
    thruster(...on(3.85, 12.5, 0.02), 0.4, [0.13, 0, 0.05 * s]);
    for (const d of [3.8, 4.2]) { box(0.14, 0.13, 1.1, ...on(d, 10.3, 0.05), M.paint, { bevel: 0.04, turn: [0.12, 0, 0] }); box(0.1, 0.12, 0.2, ...on(d, 10.95, 0.08), M.black); }
    for (const d of [3.55, 3.95]) box(0.2, 0.14, 0.2, ...on(d, 13.75, 0.04), M.black);
    row(on(8.52, 1.65, 0.12), on(8.42, 0.35, 0.12), 4, [0.55, 0.34, 0.24]);
    for (const [x, z, l] of [[1.27, 10.2, 1.1], [2.02, 13.7, 0.5], [2.08, 11.7, 0.5]]) box(0.09, 0.08, l, ...on(x, z, 0.02), M.black, { turn: [0.13, 0, 0] });
    box(0.07, 0.07, 2.6, ...on(1.33, 12.8, 0.03), M.paint, { turn: [0.16, 0, 0] });
    slab([[18.0, 2.42], [16.9, 2.68], [16.6, 3.12], [16.95, 3.16]], 1.42 * s - 0.04, 1.42 * s + 0.04, M.paint, { bevel: 0.01 });
    // Booms: thruster, handles, clamps on the outer edge, tail clasps.
    thruster(...on(5.1, -15.75, 0.02), 0.4, [-0.13, 0, -0.18 * s]);
    for (const d of [4.88, 5.25]) box(0.13, 0.12, 1.1, ...on(d, -17.9, 0.05), M.paint, { bevel: 0.04, turn: [-0.13, 0, 0] });
    for (const [z, x] of [[-8.75, 6.65], [-13.3, 6.5]]) { box(1.3, 0.14, 0.7, ...on(x, z, 0.02), M.dark, { bevel: 0.04, turn: [-0.08, 0, -0.24 * s] }); box(0.9, 0.1, 0.1, ...on(x, z, 0.1), M.black, { turn: [-0.08, 0, -0.24 * s] }); }
    for (const x of [4.2, 4.9, 5.55]) box(0.22, 0.16, 0.5, ...on(x, -21.55, 0.05), M.black);
    bar(on(3.4, -5.6, 0.04), on(3.78, -11.0, 0.04), 0.09, 0.07, M.black);
    bar(on(4.6, -5.6, 0.04), on(4.85, -10.9, 0.04), 0.26, 0.06, M.dark);
    box(0.08, 0.05, 1.7, ...on(3.12, -19.7, 0.03), M.lamp, { turn: [-0.13, 0, 0] });
    // Recess under each shoulder's lip: missile covers and small guns.
    prism(flip([[2.5, 2.1], [6.1, 2.1], [6.1, 2.62], [5.3, 3.08], [3.1, 3.12], [2.5, 2.7]], s), 13.9, 14.4, M.dark, { bevel: 0.05 });
    prism(rounded(flip([[3.65, 2.28], [5.15, 2.28], [5.15, 2.98], [3.65, 2.98]], s), 0.33, 5), 14.35, 14.52, M.steel, { bevel: 0.03 });
    box(0.8, 0.13, 0.04, 4.4 * s, 2.62, 14.54, M.black);
    lathe([[0.42, 0], [0.42, 0.16], [0.36, 0.17], [0.33, 0.1], [0, 0.1]], 3.12 * s, 2.64, 14.38, M.black, 'z', { segments: 20 });
    cylinder(0.31, 0.1, 3.12 * s, 2.64, 14.5, M.steel, 'z');
    for (const [x, y] of [[5.5, 2.72], [5.98, 2.52]]) { cylinder(0.2, 0.3, x * s, y, 14.45, M.black, 'z', { segments: 12 }); cylinder(0.09, 0.34, x * s, y, 14.5, M.steel, 'z', { segments: 8 }); }
    box(0.22, 0.05, 0.12, 4.5 * s, 2.22, 14.5, M.lamp);
  });

  // MARK: Dorsal turret: cabin with a sloped canopy, two arms, twin guns.
  const turret = group('DorsalTurret', 0, 0, RING);
  lathe([[1.55, 3.4], [1.5, 3.9], [1.25, 4.1], [0, 4.1]], 0, 0, 0, M.dark, 'y', { parent: turret, segments: 28 });
  loft([
    { z: 1.75, p: [[-0.35, 4.55], [0.35, 4.55], [0.42, 4.25], [-0.42, 4.25]] },
    { z: 1.15, p: [[-0.62, 4.62], [0.62, 4.62], [0.8, 4.15], [-0.8, 4.15]] },
    { z: -1.4, p: [[-0.78, 4.62], [0.78, 4.62], [0.95, 4.1], [-0.95, 4.1]] },
  ], M.paint, { parent: turret, radius: 0.06 });
  loft([
    { z: 1.62, p: [[-0.28, 4.62], [0.28, 4.62], [0.36, 4.5], [-0.36, 4.5]] },
    { z: 0.55, p: [[-0.42, 5.18], [0.42, 5.18], [0.66, 4.55], [-0.66, 4.55]] },
    { z: -0.1, p: [[-0.45, 5.25], [0.45, 5.25], [0.72, 4.55], [-0.72, 4.55]] },
  ], M.glass, { parent: turret, radius: 0.04 });
  box(0.4, 0.55, 0.16, 0, 4.8, 0.05, M.brown, { parent: turret, bevel: 0.05 });
  both((s) => {
    bar([0.3 * s, 4.63, 1.64], [0.44 * s, 5.2, 0.55], 0.07, 0.07, M.black, { parent: turret });
    bar([0.44 * s, 5.2, 0.55], [0.47 * s, 5.28, -0.1], 0.08, 0.08, M.black, { parent: turret });
    bar([0.68 * s, 4.58, 0.55], [0.44 * s, 5.2, 0.55], 0.07, 0.09, M.black, { parent: turret });
    // White guards beside the cabin, triangular from the front.
    slab([[0.5, 4.35], [0.35, 5.38], [-0.35, 5.38], [-1.6, 5.1], [-1.6, 4.3]], 1.0 * s, 1.12 * s, M.paint, { parent: turret, bevel: 0.03 });
    slab([[0.2, 4.6], [0.1, 5.25], [-0.2, 5.25], [-0.5, 4.6]], 1.13 * s, 1.15 * s, M.black, { parent: turret, bevel: 0.005 });
    bar([1.05 * s, 5.33, -0.05], [0.5 * s, 4.9, -0.05], 0.09, 0.4, M.paint, { parent: turret });
    cylinder(0.16, 0.9, 1.5 * s, 4.85, -0.35, M.steel, 'x', { parent: turret });
    gun(1.95 * s, 4.85, -1.35, 3.3, turret, 1.1);
    box(0.36, 0.5, 0.8, 1.95 * s, 4.82, -0.6, M.black, { parent: turret, bevel: 0.06 });
    cylinder(0.12, 0.25, 0.17 * s, 4.42, 1.85, M.navRed, 'z', { parent: turret, segments: 10 });
  });
  box(1.7, 0.62, 1.45, 0, 4.86, -0.95, M.paint, { parent: turret, bevel: 0.12 });
  box(1.0, 0.16, 0.9, 0, 5.2, -0.95, M.paint, { parent: turret, bevel: 0.05 });
  for (let i = 0; i < 4; i++) box(0.16, 0.36, 0.08, -0.42 + i * 0.28, 4.86, -1.7, M.steel, { parent: turret });
  bar([-0.55, 5.24, -0.2], [0.55, 5.24, -0.2], 0.12, 0.1, M.black, { parent: turret });

  // MARK: Collar, spine and cargo roof.
  const collarY = curve([[-2.5, 4.3], [-5, 4.28], [-7.2, 4.02]]);
  shell(mirrored(up([[-2.4, 0], [-2.7, 2.1, 0.1], [-3.6, 2.98, 0.2], [-7.4, 1.5, 0.05], [-7.4, 0]])).map((p) => p), (x, z) => collarY(z) - smooth(1.2, 3, Math.abs(x)) * 0.12, 3.2, M.deck, { cell: 0.7, round: 0.05 });
  both((s) => {
    for (let i = 0; i < 3; i++) bar([(2.02 - i * 0.29) * s, collarY(-4.7) + 0.0 - 0.02 * i, -4.35 - i * 0.74], [(1.86 - i * 0.29) * s, collarY(-5) + 0.01 - 0.03 * i, -4.85 - i * 0.74], 0.12, 0.08, M.black);
    box(0.09, 0.08, 0.95, 0.36 * s, collarY(-5.6) + 0.02, -5.65, M.black, { turn: [-0.12, 0, 0] });
  });
  const roofY = curve([[-3, 3.85], [-7.3, 3.72], [-12, 3.18], [-16, 2.58], [-20.6, 1.98]]);
  shell(rounded(mirrored(up([[-3, 0], [-3, 2.9], [-17, 4.1], [-20.9, 4.1, 0.05], [-20.9, 1.95, 0.02], [-20.5, 1.95, 0.02], [-20.5, 0]])), 0), (x, z) => roofY(z), (x, z) => roofY(z) - 0.45, M.deck, { cell: 0.8, round: 0.05 });
  both((s) => {
    bar([0.98 * s, roofY(-9.8) + 0.03, -9.8], [0.98 * s, roofY(-12.9) + 0.03, -12.9], 0.1, 0.1, M.black);
    box(0.13, 0.12, 0.3, 0.98 * s, roofY(-9.8) + 0.05, -9.8, M.steel);
    box(1.05, 0.07, 1.1, 1.35 * s, roofY(-19.5) + 0.0, -19.5, M.dark, { turn: [-0.13, 0, 0] });
    box(1.0, 0.09, 0.1, 1.35 * s, roofY(-20.15) + 0.03, -20.12, M.lamp);
    cylinder(0.2, 0.08, 1.8 * s, roofY(-12.1) + 0.02, -12.1, M.dark, 'y');
    box(0.24, 0.12, 0.24, 1.3 * s, roofY(-7.6) + 0.03, -7.6, M.black);
  });

  // MARK: Cockpit: dark frame, clear panes, seat and screens inside.
  // One ring: top flat, shoulder at the sill, keel.
  const ring = (z, top, wt, ws, ys, wb, bottom) => [[-wt, top, z], [wt, top, z], [ws, ys, z], [ws - 0.06, ys - 0.45, z], [wb, bottom, z], [-wb, bottom, z], [-ws + 0.06, ys - 0.45, z], [-ws, ys, z]];
  skin([
    ring(24.45, -0.22, 0.95, 1.02, -0.3, 0.72, -1.2), ring(24.0, 0.0, 1.15, 1.32, -0.22, 0.9, -1.38), ring(23.6, 0.05, 1.2, 1.5, -0.1, 0.98, -1.5),
    ring(22.2, 0.1, 1.3, 1.95, 0.22, 1.1, -1.95), ring(20.4, 0.15, 1.5, 2.12, 0.6, 1.2, -2.2), ring(19.4, 0.8, 1.4, 2.18, 0.95, 1.25, -2.4), ring(18.4, 1.7, 1.35, 2.2, 1.0, 1.3, -2.6), ring(15.5, 1.7, 1.35, 2.2, 1.0, 1.3, -2.6),
  ], M.dark, { crease: 20 });
  const cz = [23.75, 22.7, 21.0, 20.2, 19.35, 18.3];
  const cTop = [0.12, 1.3, 1.62, 1.76, 1.9, 2.08], cHalf = [1.18, 0.82, 1.1, 1.18, 1.25, 1.32];
  const sill = [0.02, 0.22, 0.56, 0.72, 0.9, 1.05], sHalf = [1.46, 1.82, 2.06, 2.13, 2.17, 2.2];
  both((s) => {
    for (let i = 0; i + 1 < cz.length; i++) {
      bar([cHalf[i] * s, cTop[i], cz[i]], [cHalf[i + 1] * s, cTop[i + 1], cz[i + 1]], 0.15, 0.15, M.dark);
      bar([sHalf[i] * s, sill[i], cz[i]], [sHalf[i + 1] * s, sill[i + 1], cz[i + 1]], 0.16, 0.16, M.dark);
      const quad = [[cHalf[i] * s, cTop[i], cz[i]], [cHalf[i + 1] * s, cTop[i + 1], cz[i + 1]], [sHalf[i + 1] * s, sill[i + 1], cz[i + 1]], [sHalf[i] * s, sill[i], cz[i]]];
      skin([quad, quad.map(([x, y, z]) => [x - 0.03 * s, y - 0.01, z])], i === 4 ? M.dark : M.glass);
    }
    for (let i = 1; i < cz.length; i++) bar([cHalf[i] * s, cTop[i], cz[i]], [sHalf[i] * s, sill[i], cz[i]], 0.13, i === 3 ? 0.3 : 0.14, M.dark);
    // Lower side window, framed, in the cheek.
    skin([[[1.62 * s, -0.12, 23.0], [2.1 * s, 0.34, 20.7], [1.86 * s, -0.55, 21.4], [1.66 * s, -0.72, 22.2]], [[1.5 * s, -0.12, 23.0], [1.9 * s, 0.34, 20.7], [1.7 * s, -0.55, 21.4], [1.5 * s, -0.72, 22.2]]], M.black);
    // Nose: twin sensor boxes, side blocks and lamps.
    box(0.44, 0.62, 0.5, 0.72 * s, -0.55, 24.5, M.steel, { bevel: 0.07 });
    box(0.3, 0.26, 0.12, 0.72 * s, -0.5, 24.76, M.black);
    box(0.2, 0.9, 0.7, 1.05 * s, -0.6, 24.2, M.black, { bevel: 0.05 });
    for (let i = 0; i < 3; i++) box(0.05, 0.06, 0.4, (1.34 + i * 0.02) * s, -0.45 - i * 0.14, 23.7, M.black);
    for (const e of [0.1, 0.24]) box(0.08, 0.06, 0.04, e * s, -0.78, 24.62, M.navRed);
    // Twin chin guns.
    gun(0.52 * s, -2.42, 20.9, 2.75, root, 0.85);
    // White edge of the ridge's front, folding down to the canopy.
    bar([1.5 * s, 2.36, 18.36], [2.28 * s, 1.55, 18.0], 0.14, 0.2, M.paint);
    slab([[18.0, 1.85], [17.8, 1.3], [15.2, 1.3], [15.2, 2.5], [17.5, 2.05]], 2.14 * s, 2.3 * s, M.hull, { bevel: 0.03 });
  });
  const roof = cz.map((z, i) => [[-cHalf[i], cTop[i] + 0.02, z], [cHalf[i], cTop[i] + 0.02, z], [cHalf[i], cTop[i] - 0.02, z], [-cHalf[i], cTop[i] - 0.02, z]]);
  skin(roof.slice(0, 5), M.glass);
  skin(roof.slice(4), M.dark);
  for (const i of [0, 1, 2, 3, 4, 5]) bar([-cHalf[i], cTop[i], cz[i]], [cHalf[i], cTop[i], cz[i]], 0.14, i === 2 ? 0.4 : 0.15, M.dark);
  for (const x of [-0.42, 0.42]) bar([x, 1.63, 21.0], [x, 1.9, 19.35], 0.1, 0.08, M.dark);
  prism([[-0.6, -0.95], [0.6, -0.95], [0.62, -0.25], [-0.62, -0.25]], 24.35, 24.52, M.dark, { bevel: 0.04 });
  box(0.5, 0.16, 0.08, 0, -1.02, 24.46, M.steel); box(0.62, 0.07, 0.06, 0, -0.42, 24.54, M.black);
  both((s) => skin([[[0.75 * s, -1.42, 23.95], [1.25 * s, -0.6, 23.95], [1.55 * s, -0.55, 22.6], [1.1 * s, -1.72, 22.6]], [[0.8 * s, -1.42, 23.95], [1.3 * s, -0.6, 23.95], [1.75 * s, -0.5, 22.6], [1.17 * s, -1.75, 22.6]]], M.dark, { crease: 15 }));
  box(0.7, 0.34, 0.12, 0, -0.82, 24.5, M.dark, { bevel: 0.04 });
  box(1.9, 0.4, 0.2, 0, -0.32, 24.35, M.black, { bevel: 0.06 });
  box(1.9, 0.3, 0.3, 0, 0.22, 22.6, M.black, { bevel: 0.06 });
  for (const x of [-0.55, 0, 0.55]) box(0.48, 0.28, 0.04, x, 0.46, 22.42, M.screen, { turn: [0.5, 0, 0] });
  for (const [z, y] of [[21.35, 0.25], [19.7, 0.75]]) {
    box(0.62, 1.0, 0.18, 0, y + 0.42, z - 0.3, M.brown, { bevel: 0.07, turn: [-0.2, 0, 0] });
    box(0.62, 0.18, 0.66, 0, y, z + 0.1, M.brown, { bevel: 0.07 });
    box(0.34, 0.26, 0.15, 0, y + 0.98, z - 0.42, M.brown, { bevel: 0.05 });
  }
  // Beard under the cockpit and neck.
  loft([
    { z: 22.0, p: [[-0.75, -1.8], [0.75, -1.8], [0.62, -2.2], [-0.62, -2.2]] },
    { z: 20.8, p: [[-0.9, -1.9], [0.9, -1.9], [0.8, -2.75], [-0.8, -2.75]] },
    { z: 18.6, p: [[-1.1, -1.9], [1.1, -1.9], [0.95, -3.6], [-0.95, -3.6]] },
    { z: 17.3, p: [[-1.3, -1.9], [1.3, -1.9], [1.1, -4.3], [-1.1, -4.3]] },
    { z: 12.0, p: [[-1.6, -1.9], [1.6, -1.9], [1.5, -4.4], [-1.5, -4.4]] },
  ], M.dark, { radius: 0.12 });
  loft([{ z: 19.0, p: [[-3.4, 0.4], [3.4, 0.4], [3.2, -3.2], [-3.2, -3.2]] }, { z: 17.5, p: [[-3.6, 1.0], [3.6, 1.0], [3.4, -3.6], [-3.4, -3.6]] }, { z: 12, p: [[-3.6, 1.4], [3.6, 1.4], [3.4, -4.4], [-3.4, -4.4]] }], M.paint, { radius: 0.12 });

  // MARK: Nacelles: hexagonal intakes widening into the hull, cut by the side doors.
  const section = ({ xi, xt, xo, yi, yt, ys, yl, xb, yb }) => [[xi, yb + 0.12], [xi, yi], [xt, yt], [xo, ys], [xo, yl], [xb, yb]];
  const stations = [
    { z: 21.6, xi: 3.2, xt: 5.0, xo: 5.75, yi: 0.0, yt: 0.0, ys: -0.45, yl: -2.1, xb: 5.15, yb: -2.62 },
    { z: 20.4, xi: 3.15, xt: 5.6, xo: 6.45, yi: 0.18, yt: 0.18, ys: -0.25, yl: -1.92, xb: 5.55, yb: -2.86 },
    { z: 18.5, xi: 3.05, xt: 6.55, xo: 7.45, yi: 0.48, yt: 0.48, ys: 0.05, yl: -1.7, xb: 6.1, yb: -3.2 },
    { z: 16.9, xi: 2.6, xt: 7.4, xo: 8.3, yi: 0.75, yt: 0.75, ys: 0.3, yl: -1.52, xb: 6.6, yb: -3.45 },
    { z: 14.2, xi: 0.4, xt: 8.5, xo: 9.42, yi: 1.15, yt: 1.15, ys: 0.68, yl: -1.3, xb: 7.1, yb: -3.62 },
    { z: 12.6, xi: 0, xt: 8.95, xo: 10.0, yi: 1.32, yt: 1.32, ys: 0.88, yl: -1.35, xb: 7.45, yb: -3.7 },
    { z: 8.0, xi: 0, xt: 9.0, xo: 10.02, yi: 1.45, yt: 1.45, ys: 1.0, yl: -1.3, xb: 7.7, yb: -3.7 },
    { z: 4.05, xi: 0, xt: 9.0, xo: 10.0, yi: 1.5, yt: 1.5, ys: 1.05, yl: -0.62, xb: 8.05, yb: -3.4 },
    { z: 3.75, xi: 0, xt: 8.9, xo: 9.86, yi: 1.5, yt: 1.5, ys: 1.05, yl: -0.58, xb: 7.95, yb: -3.4 },
    { z: 0.2, xi: 0, xt: 6.75, xo: 7.5, yi: 1.5, yt: 1.5, ys: 1.05, yl: -0.58, xb: 5.7, yb: -3.4 },
    { z: -0.4, xi: 0, xt: 6.7, xo: 7.4, yi: 1.5, yt: 1.5, ys: 1.05, yl: -0.7, xb: 6.3, yb: -3.4 },
  ];
  // White block under the door, between the skirts.
  shell(rounded([[-8.2, 4.8], [8.2, 4.8], [7.7, 3.5], [5.6, 0.4], [5.4, -0.4], [-5.4, -0.4], [-5.6, 0.4], [-7.7, 3.5]], 0.1), -3.0, (x, z) => -4.62 + (4.8 - z) * 0.09, M.hull, { cell: 1.6, round: 0.08 });
  const mouthZ = 21.6;
  both((s) => {
    const rounds = [0.12, 0.12, 0.14, 0.12, 0.14, 0.2];
    skin(stations.map((q) => rounded(section(q).map(([x, y], i) => [x * s, y, rounds[i]]), 0.2, 3).map(([x, y]) => [x, y, q.z])), M.hull);
    // Intake: pale lip, dark throat, stepped louvres.
    const mouth = (d) => rounded(flip([[3.2 + d, -2.58 + d], [3.2 + d, -0.02 - d], [4.98 - d * 0.4, -0.02 - d], [5.73 - d, -0.47 - d * 0.4], [5.73 - d, -2.08 + d * 0.4], [5.13 - d * 0.4, -2.6 + d]], s), 0.2, 3);
    skin([[0, -0.03], [0, 0.05], [0.13, 0.05], [0.15, -0.06]].map(([d, dz]) => mouth(d).map(([x, y]) => [x, y, mouthZ + dz])), M.steel, { caps: [false, false], crease: 25 });
    skin([mouth(0.14).map(([x, y]) => [x, y, mouthZ + 0.01]), mouth(0.14).map(([x, y]) => [x, y, mouthZ + 0.015])], M.black);
    for (let i = 0; i < 4; i++) {
      const y = -0.52 - i * 0.5, w = i === 3 ? 1.95 : 2.15;
      box(w, 0.2, 0.3, 4.42 * s, y, mouthZ - 0.02, M.dark, { turn: [0.35, 0, 0], bevel: 0.03 });
      for (const e of [-0.72, 0.72]) box(0.4, 0.24, 0.14, (4.42 + e) * s, y - 0.12, mouthZ + 0.06, M.black);
    }
    box(1.0, 0.1, 0.1, 4.45 * s, -0.26, mouthZ + 0.06, M.steel);
    for (const e of [3.85, 5.0]) box(0.3, 0.1, 0.06, e * s, -2.78, 21.0, M.black);
    // Side thruster, steps, lamps.
    const flank = curve(stations.slice(0, 7).map((q) => [q.z, q.xo]));
    thruster((flank(16.5) + 0.02) * s, -0.55, 16.5, 0.42, [0, -0.44 * s, -Math.PI / 2 * s]);
    for (const [z, y] of [[20.9, -0.12], [17.9, -2.5], [15.2, -3.2]]) box(0.1, 0.07, 0.24, (flank(z) - (y < -1 ? 1.15 : 0.55)) * s, y + (y < -1 ? 0 : 0.14), z, M.lamp);
    box(0.1, 0.18, 1.6, (flank(13.9) - 1.45) * s, -3.0, 13.9, M.paint, { turn: [0, -0.42 * s, 0], bevel: 0.03 });
    // Mount of the front pod.
    lathe([[0.95, -0.2], [0.95, 0.08], [0.85, 0.14]], 9.98 * s, -0.3, 11.4, M.paint, 'x', { segments: 28 }).rotation.z = -Math.PI / 2 * s;
    lathe([[0.74, 0], [0.74, 0.26], [0.82, 0.28], [0.82, 0.42], [0.74, 0.44], [0.74, 0.62], [0.82, 0.64], [0.82, 0.78], [0.72, 0.8], [0.72, 1.5]], 10.08 * s, -0.3, 11.4, M.dark, 'x', { segments: 28 }).rotation.z = -Math.PI / 2 * s;
    for (const y of [0.45, -1.1]) box(0.7, 0.14, 0.7, 10.6 * s, y, 11.4, M.steel, { bevel: 0.04 });
    // Vertical vents beside the neck.
    loft([{ z: 19.6, p: flip([[1.6, -2.3], [1.85, -1.95], [2.65, -1.95], [2.9, -2.3], [2.9, -3.4], [2.55, -3.9], [1.95, -3.9], [1.6, -3.4]], s) }, { z: 17.4, p: flip([[1.7, -2.2], [1.85, -1.9], [2.65, -1.9], [2.8, -2.2], [2.8, -3.5], [2.55, -3.95], [1.95, -3.95], [1.7, -3.5]], s) }], M.black, { radius: 0.05 });
    skin([[1.0, 19.55], [1.0, 19.68], [0.84, 19.68], [0.82, 19.58]].map(([k, z]) => flip([[1.6, -2.3], [1.85, -1.95], [2.65, -1.95], [2.9, -2.3], [2.9, -3.4], [2.55, -3.9], [1.95, -3.9], [1.6, -3.4]], 1).map(([x, y]) => [(2.25 + (x - 2.25) * k) * s, -2.92 + (y + 2.92) * k, z])), M.steel, { caps: [false, false], crease: 20 });
    for (let i = 0; i < 9; i++) box(0.95, 0.08, 0.12, 2.25 * s, -2.28 - i * 0.16, 19.62, M.dark, { turn: [0.4, 0, 0] });
    box(0.05, 0.24, 0.06, 2.0 * s, -1.2, 19.03, M.black); box(0.05, 0.24, 0.06, 2.7 * s, -1.2, 19.03, M.black);

    // MARK: Forward deck plates between nacelle and shoulder.
    const plateY = curve([[20.2, 0.8], [17.5, 1.3], [14, 1.92], [10, 2.25], [5.5, 2.45]]);
    const plate = (x, z) => plateY(z) - smooth(5, 9.3, Math.abs(x)) * 0.34;
    const pts = up([[20.45, 2.1, 0.05], [20.45, 5.7, 0.2], [14.6, 8.15], [13.9, 8.5], [13.1, 9.35, 0.4], [6.9, 9.35, 0.5], [5.2, 9.0], [5.2, 6], [14.0, 2.1]], 0.99);
    shell(flip(rounded(pts, 0.05), s), plate, (x, z) => plate(x, z) - 0.2, M.deck, { cell: 0.6, round: 0.04 });
    for (const [i, dy] of [0.36, 0.58].entries()) {
      const q = up([[19.0, 6.2], [14.4, 8.1], [13.0, 9.1]], 0.985).map(([x, z]) => [(x - 0.1 - i * 0.12) * s, plate(x, z) - dy, z]);
      for (let k = 0; k < 2; k++) bar(q[k], q[k + 1], 0.16, 0.13, M.black);
    }
    shell(flip(up([[20.2, 2.3], [20.2, 5.4], [14.2, 8.1], [12.9, 8.9], [6, 8.9], [6, 2.3]], 0.98), s), (x, z) => plate(x, z) - 0.18, (x, z) => plate(x, z) - 0.95, M.black, { cell: 2.5, round: 0 });
    { const x = 7.55, z = 14.0; box(1.45, 0.12, 0.72, x * s, plate(x, z) + 0.01, z, M.black, { turn: [0.14, 0, -0.13 * s] }); box(1.2, 0.08, 0.5, x * s, plate(x, z) + 0.06, z, M.dark, { turn: [0.14, 0, -0.13 * s] }); bar([(x - 0.4) * s, plate(x, z) + 0.17, z], [(x + 0.4) * s, plate(x, z) + 0.05, z], 0.1, 0.09, M.black); }
    for (const z of [20.0]) for (const x of [3.4, 4.9]) box(0.3, 0.2, 0.3, x * s, 0.5, z, M.black);
    for (const x of [2.7, 3.7, 4.8]) box(0.34, 0.05, 0.05, x * s, 0.68, 20.24, M.black);

    // MARK: Forward wing: dark leading edge, black strip, flap, end plate with a gun arm.
    const wing = (lead, trail, y, thick) => {
      const l = curve(lead), t = curve(trail);
      const crown = (x, z) => { const c = clamp((l(x) - z) / (l(x) - t(x))); return 0.3 + 0.7 * Math.pow(4 * c * (1 - c), 0.6); };
      return {
        top: (x, z) => { const a = Math.abs(x); return y(a) + thick(a) * 0.5 * crown(a, z); },
        bottom: (x, z) => { const a = Math.abs(x); return y(a) - thick(a) * 0.5 * crown(a, z); },
        part: (c0, c1, x0, x1) => [[x0, c0], [x1, c0], [x1, c1], [x0, c1]].map(([x, c]) => [x * s, l(x) + (t(x) - l(x)) * c]),
      };
    };
    const fw = wing([[7.6, 7.0], [9.1, 6.2], [10.0, 4.0], [10.7, 2.7], [16.1, -0.65]], [[7.6, -3.0], [16.1, -4.75]], curve([[7.6, 3.0], [10, 2.62], [16.2, 1.3]]), curve([[7.6, 0.75], [10, 0.72], [16.2, 0.4]]));
    shell(rounded(flip([[7.4, 6.8], [9.1, 6.2, 0.6], [9.95, 4.0, 0.9], [10.7, 2.7, 0.8], [16.1, -0.65], [16.1, -4.75], [7.4, -3.0]], s), 0.05), fw.top, fw.bottom, M.hull, { cell: 0.45, round: 0.1 });
    const proud = (w, h) => [(x, z) => w.top(x, z) + h, (x, z) => w.bottom(x, z) - h];
    const edge = [[7.5, 7.2], [9.15, 6.45, 0.6], [10.05, 4.15, 0.9], [10.8, 2.8, 0.8], [16.05, -0.5], [15.95, -1.3], [10.6, 1.7, 0.8], [9.4, 3.2, 0.9], [7.5, 5.6]];
    shell(rounded(flip(edge, s), 0.05), ...proud(fw, 0.035), M.deck, { cell: 0.5, round: 0.08 });
    const zone = (list, h, m) => shell(rounded(flip(list, s), 0.04), (x, z) => fw.top(x, z) + h, (x, z) => fw.top(x, z) - 0.05, m, { cell: 0.7, round: 0.02 });
    zone([[9.75, -0.05], [15.7, -1.9], [15.7, -3.0], [9.35, -1.15]], 0.02, M.black);
    zone([[9.35, -1.2], [15.8, -3.05], [15.9, -4.75], [8.9, -3.35]], 0.06, M.deck);
    zone([[9.35, -1.2], [15.8, -3.05], [15.8, -3.18], [9.35, -1.33]], 0.11, M.dark);
    const under = (list, m, h = 0.05) => shell(rounded(flip(list, s), 0.04), (x, z) => fw.bottom(x, z) + 0.05, (x, z) => fw.bottom(x, z) - h, m, { cell: 0.8, round: 0.02 });
    under([[10.4, 2.3], [15.6, -0.9], [15.6, -4.1], [8.2, -2.6]], M.dark, 0.03);
    under([[12.0, 0.95], [15.5, -0.95], [15.5, -1.6], [12.0, 0.1]], M.paint, 0.06);
    under([[11.7, -1.0], [15.5, -2.1], [15.5, -2.7], [11.7, -1.6]], M.paint, 0.06);
    // Blister under the root.
    loft([{ z: 2.6, p: flip([[7.2, 2.4], [9.2, 2.3], [8.8, 2.0], [7.2, 2.0]], s) }, { z: 0.9, p: flip([[7.2, 2.6], [10.7, 2.3], [10.0, 1.75], [7.2, 1.5]], s) }, { z: -1.6, p: flip([[7.2, 2.6], [9.9, 2.3], [9.4, 1.9], [7.2, 1.5]], s) }], M.dark, { radius: 0.05 });
    for (const x of [11.4, 13.35, 14.9]) { const z = curve([[10.7, 2.35], [16.1, -0.95]])(x); for (let i = 0; i < 4; i++) { const xx = x + i * 0.17, zz = z - i * 0.105; box(x > 14 ? 0.15 : 0.08, x > 14 ? 0.55 : 0.12, x > 14 ? 0.46 : 0.42, xx * s, fw.top(xx, zz) + (x > 14 ? -0.12 : 0.06), zz + (x > 14 ? 0.18 : -0.1), M.black, { turn: [0, 0.55 * s, 0], bevel: 0.03 }); } }
    for (const [x, z] of [[9.7, -3.1], [10.5, -3.25], [14.6, -4.1]]) box(0.16, 0.06, 0.62, x * s, fw.top(x, z) + 0.09, z, M.steel);
    // End plate.
    const tip = [[-0.85, 2.5], [-1.05, 2.72], [-3.0, 2.72], [-4.05, 1.55], [-4.8, 1.22], [-4.8, 1.08], [-4.0, 1.02], [-3.35, 0.35], [-0.75, 0.35]];
    slab(tip, 16.05 * s, 16.36 * s, M.paint, { radius: 0.08, bevel: 0.06 });
    box(0.09, 0.05, 1.8, 16.33 * s, 2.69, -2.0, M.lamp);
    box(0.5, 0.42, 2.0, 16.1 * s, 0.6, -1.4, M.paint, { bevel: 0.12 });
    cylinder(0.2, 0.62, 16.1 * s, 0.55, -0.2, M.paint, 'z', { bevel: 0.1 });
    cylinder(0.07, 0.1, 16.2 * s, 1.15, -4.84, s > 0 ? M.navRed : M.navGreen, 'z', { segments: 8 });
    lathe([[0.62, -0.05], [0.62, 0.06], [0.52, 0.16], [0.5, 0.05], [0, 0.05]], 16.36 * s, 1.15, -2.3, M.dark, 'x', { segments: 24 }).rotation.z = -Math.PI / 2 * s;
    box(0.06, 0.4, 0.9, 16.38 * s, 1.15, -3.2, M.paint, { bevel: 0.02 });
    bar([16.4 * s, 1.15, -2.3], [17.6 * s, 0.95, -2.3], 0.42, 0.34, M.dark);
    cylinder(0.3, 0.44, 17.85 * s, 0.88, -2.3, M.dark, 'y');
    cylinder(0.24, 0.16, 17.85 * s, 0.6, -2.3, M.steel, 'y'); cylinder(0.17, 0.2, 17.85 * s, 0.44, -2.3, M.dark, 'y'); cylinder(0.24, 0.14, 17.85 * s, 0.28, -2.3, M.steel, 'y');
    gun(17.85 * s, -0.02, -3.1, 3.4, root, 1.05); gun(17.85 * s, -0.32, -2.7, 2.2, root, 0.8);
    box(0.4, 0.42, 0.7, 17.85 * s, -0.05, -2.4, M.black, { bevel: 0.06 });

    // MARK: Tail wing, its dark root and its fin.
    const tw = wing([[4.4, -17.0], [6.2, -17.2], [7.7, -18.85], [12.4, -19.4]], [[4.4, -21.4], [6.4, -22.0], [7.7, -21.75], [12.4, -22.2]], curve([[4.4, 1.55], [7.5, 1.55], [12.6, 2.5]]), curve([[4.4, 1.25], [7.2, 0.8], [8.3, 0.42], [12.6, 0.3]]));
    shell(rounded(flip([[4.2, -17.3], [5.4, -16.6], [7.6, -18.8, 0.2], [8.2, -18.95], [8.2, -21.8], [7.6, -21.75, 0.3], [6.2, -22.15, 0.1], [4.2, -21.4]], s), 0.05), tw.top, tw.bottom, M.dark, { cell: 0.5, round: 0.08 });
    shell(flip([[8.1, -18.95], [12.45, -19.45], [12.45, -22.2], [8.1, -21.8]], s), tw.top, tw.bottom, M.hull, { cell: 0.5, round: 0.06 });
    shell(flip([[8.15, -19.5], [12.4, -20.0], [12.4, -22.15], [8.15, -21.75]], s), (x, z) => tw.bottom(x, z) + 0.05, (x, z) => tw.bottom(x, z) - 0.03, M.dark, { cell: 0.9, round: 0.02 });
    for (let i = 0; i < 9; i++) { const x = 8.35 + i * 0.44, z = -19.02 - (x - 8.1) * 0.115; box(0.38, 0.4, 0.5, x * s, curve([[7.5, 1.55], [12.6, 2.5]])(x), z, M.dark, { turn: [0, 0.11 * s, 0.185 * s], bevel: 0.05 }); }
    for (const z of [-19.6, -20.7]) box(1.4, 0.07, 0.1, 6.9 * s, tw.top(6.9, z) + 0.02, z, M.black);
    for (const z of [-19.6, -20.55]) for (const e of [0, 0.2]) box(0.07, 0.05, 0.7, (6.95 + e) * s, tw.bottom(6.95, z) - 0.02, z, M.black);
    const fin = group('', 12.62 * s, 2.72, -21.2);
    fin.rotation.z = 0.17 * s;
    slab([[1.35, 1.85], [-0.95, 1.85], [-1.6, -0.2], [-1.95, -1.45], [-1.35, -1.72], [1.35, -1.72], [1.6, -1.4], [1.62, 0.0]], -0.12, 0.12, M.paint, { parent: fin, radius: 0.12, bevel: 0.05 });
    box(0.08, 0.05, 2.0, 0.1 * s, 1.84, 0.2, M.lamp, { parent: fin });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) box(0.1, 0.36, 0.54, 0.14 * s, -0.72 - r * 0.4, 1.12 - c * 0.62, M.dark, { parent: fin });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) box(0.1, 0.38, 0.46, -0.14 * s, 1.4 - r * 0.44, 0.92 - c * 0.52, M.dark, { parent: fin });
    for (const [y, l] of [[0.98, 1.2], [-0.33, 2.4], [-1.55, 1.2]]) box(0.09, 0.08, l, 0.14 * s, y, -0.1, M.paint, { parent: fin });
    box(0.12, 0.1, 0.8, 0.02 * s, -0.12, -1.75, M.steel, { parent: fin }); box(0.07, 0.07, 0.1, 0.02 * s, -0.12, -2.18, M.navRed, { parent: fin });

    // Exhaust box between roof and tail wing.
    loft([{ z: -20.0, p: flip([[4.1, 2.0], [6.2, 2.0], [6.5, 1.5], [6.2, 0.75], [4.4, 0.75]], s) }, { z: -21.7, p: flip([[4.1, 1.95], [6.0, 1.85], [6.3, 1.4], [6.0, 0.75], [4.4, 0.8]], s) }], M.dark, { radius: 0.06 });
    prism(rounded(flip([[4.05, 0.95], [5.15, 0.8], [5.15, 1.85], [4.05, 1.85]], s), 0.12), -22.2, -20.6, M.steel, { bevel: 0.05 });
    box(0.94, 0.86, 0.1, 4.6 * s, 1.34, -22.2, M.black);
    for (let i = 0; i < 5; i++) box(0.09, 0.9, 0.7, (4.22 + i * 0.19) * s, 1.33, -22.35, M.black, { bevel: 0.02 });
    box(0.5, 0.5, 0.06, 5.62 * s, 1.38, -21.72, M.gold);
    box(0.34, 0.34, 0.2, 5.35 * s, 0.72, -21.6, M.steel, { bevel: 0.05 });
  });

  // MARK: Rear body: painted flanks over a dark keel that sweeps up to the tail, hollow inside.
  const rise = curve([[-0.4, -4.15], [-11.7, -3.8], [-18.9, 0.95]]);
  const seam = curve([[-0.4, -2.6], [-3.6, -3.0], [-11.2, -2.75], [-12.4, -2.3], [-15, -0.95], [-17.6, 0.72], [-19.1, 1.35]]);
  const wide = curve([[-0.4, 7.4], [-6, 7.25], [-13, 7.05], [-16.4, 6.6], [-19.2, 6.1]]);
  const IN = 4.55;
  both((s) => {
    const zs = [-0.3, -2.5, -5, -8, -11.2, -12.4, -14.5, -16.4, -17.6];
    loft(zs.map((z) => {
      const w = wide(z), top = 1.75, y0 = Math.min(seam(z) - 0.05, top - 0.3), knee = Math.min(top - 0.2, Math.max(y0 + 0.12, Math.min(-1.5, y0 + 1.4)));
      return { z, p: [[IN, top], [w - 0.35, top, 0.2], [w, top - 0.12, 0.12], [w, knee, 0.05], [Math.min(w - 0.02, 6.35), y0, 0.02], [IN, y0, 0.02]].map(([x, y, r]) => [x * s, y, r]) };
    }), M.hull, { radius: 0.05 });
    const keelW = (z) => Math.min(6.4, wide(z) - 0.05);
    loft([-0.3, -3.6, -8, -11.2, -11.7, -12.4, -14.5, -16.4, -17.6, -18.9].map((z) => {
      const w = keelW(z), y0 = seam(z), y1 = Math.min(rise(z), y0 - 0.12), foot = w - (y0 - y1) * 0.35;
      return { z, p: [[IN, y0], [w, y0, 0.05], [w + 0.03, y0 - Math.min(0.2, (y0 - y1) * 0.3), 0.06], [foot, y1 + 0.03, 0.12], [IN, y1]].map(([x, y, r]) => [x * s, y, r]) };
    }), M.dark, { radius: 0.02 });
    // Dark upper fairing between flank and boom.
    loft([[-0.5, 3.1], [-5, 3.0], [-12, 2.75], [-17.5, 2.1]].map(([z, y]) => ({ z, p: flip([[4, y], [wide(z) - 1.1, y], [wide(z) - 0.3, 1.7], [4, 1.5]], s) })), M.dark, { radius: 0.1 });
    // Bare metal plates set in the flank, framed.
    const on = (z, y) => { const y0 = seam(z) - 0.05, w = wide(z), knee = Math.max(y0 + 0.12, Math.min(-1.5, y0 + 1.4)); return y > knee ? w : 6.35 + ((w - 6.35) * (y - y0)) / (knee - y0); };
    const panel = (pts, h, m) => { const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]); skin([pts.map(([z, y]) => [(on(z, y) - 0.1) * s, y, z]), pts.map(([z, y]) => [(on(z, y) + h) * s, y, z]), pts.map(([z, y]) => { const q = [z + (c[0] - z) * 0.05, y + (c[1] - y) * 0.1]; return [(on(...q) + h + 0.01) * s, q[1], q[0]]; })], m, { crease: 15 }); };
    for (const pts of [[[-4.5, -2.5], [-6.9, -1.7], [-7.6, -2.65], [-5.1, -2.8]], [[-7.3, -1.68], [-9.7, -1.65], [-9.4, -2.55], [-7.95, -2.6]], [[-10.0, -1.62], [-12.9, -1.55], [-12.1, -2.25], [-11.2, -2.55], [-9.75, -2.55]]]) {
      const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
      panel(pts.map(([z, y]) => [z + (z - c[0]) * 0.06, y + (y - c[1]) * 0.16]), 0.03, M.black);
      panel(pts, 0.06, M.steel);
    }
    panel([[-15.2, 0.1], [-16.45, 0.6], [-16.75, 0.42], [-15.2, -0.62]], 0.05, M.steel);
    for (const z of [-7.75, -9.55]) cylinder(0.11, 0.1, (on(z, -2.7) + 0.02) * s, -2.7, z, M.black, 'x', { segments: 10 });
    for (let i = 0; i < 9; i++) box(0.08, 0.5, 0.09, (keelW(-7) - 0.02) * s, -3.32, -6.0 - i * 0.18, M.black, { turn: [0.22, 0, 0.3 * s] });
    bar([(keelW(-12) + 0.03) * s, seam(-12.2) - 0.2, -12.2], [(keelW(-17) + 0.03) * s, seam(-17) - 0.2, -17], 0.08, 0.12, M.black);
    for (const [z, y] of [[-10.2, -3.75], [-13.2, -3.05]]) box(0.2, 0.08, 0.28, 5.55 * s, y, z, M.lamp);
    // Side fittings: long step, boxes, latches.
    box(0.24, 0.62, 2.6, 7.36 * s, -0.75, -3.0, M.paint, { bevel: 0.08 });
    box(0.2, 0.5, 1.6, 7.32 * s, 0.9, -1.6, M.paint, { bevel: 0.06 });
    // Mount of the rear pod.
    box(1.0, 1.0, 1.5, 7.2 * s, 1.55, -10.0, M.dark, { bevel: 0.12 });
    lathe([[0.72, -0.2], [0.72, 0.5], [0.8, 0.52], [0.8, 0.7], [0.72, 0.72], [0.72, 1.3]], 7.4 * s, 1.7, -10.0, M.dark, 'x', { segments: 24 }).rotation.z = -Math.PI / 2 * s;
    // Ribs, seats and light strips of the bay.
    for (let z = -2.4; z > -17; z -= 2.1) { const lo = Math.max(rise(z) + 0.3, -3.5); bar([(IN - 0.12) * s, lo + 0.2, z], [(IN - 0.55) * s, 1.15, z], 0.18, 0.2, M.steel); }
    box(0.16, 0.06, 9.5, 1.35 * s, 1.16, -7.2, M.lamp); box(0.1, 0.06, 10.0, 2.2 * s, -3.4, -6.6, M.lamp);
    for (let i = 0; i < 9; i++) {
      const z = -2.4 - i * 1.02, g = group('', 3.95 * s, -3.45, z);
      box(0.75, 0.16, 0.62, -0.2 * s, 0.55, 0, M.brown, { parent: g, bevel: 0.05 });
      box(0.2, 1.25, 0.62, 0.26 * s, 1.2, 0, M.brown, { parent: g, bevel: 0.06, turn: [0, 0, 0.12 * s] });
      box(0.24, 0.3, 0.36, 0.14 * s, 1.92, 0, M.black, { parent: g });
      box(0.4, 0.45, 0.5, 0.1 * s, 0.24, 0, M.dark, { parent: g, bevel: 0.04 });
      for (const e of [-0.36, 0.36]) { bar([-0.35 * s, 0.75, e], [0.12 * s, 1.6, e], 0.07, 0.1, M.steel, { parent: g }); }
    }
  });
  // Bay: floor, ceiling, front wall with its door, slanted sides.
  box(IN * 2 + 0.1, 0.3, 11.1, 0, -3.62, -6.15, M.dark, { bevel: 0.04 });
  box(1.1, 0.04, 10.6, 0, -3.45, -6.2, M.black); for (const x of [-0.62, 0.62]) box(0.08, 0.05, 10.6, x, -3.45, -6.2, M.gold);
  box(IN * 2 + 0.1, 0.3, 18.6, 0, 1.36, -9.8, M.dark, { bevel: 0.04 });
  box(IN * 2, 5.0, 0.2, 0, -1.2, -0.7, M.dark);
  prism([[-1.05, -3.45], [1.05, -3.45], [1.05, -0.6], [0.7, -0.2], [-0.7, -0.2], [-1.05, -0.6]], -0.92, -0.78, M.black, { bevel: 0.03 });
  prism([[-0.92, -3.4], [0.92, -3.4], [0.92, -0.65], [0.62, -0.32], [-0.62, -0.32], [-0.92, -0.65]], -1.0, -0.85, M.steel, { bevel: 0.03 });
  box(0.2, 0.7, 0.05, -0.5, -1.4, -1.02, M.black); box(0.7, 0.9, 0.1, 1.75, -1.7, -0.86, M.lamp);
  both((s) => {
    const cut = [[-0.7, 1.3], [-0.7, -3.6], [-11.7, -3.6], [-18.7, 0.98], [-18.7, 1.3]];
    slab(cut, (IN - 0.04) * s, (IN + 0.04) * s, M.dark, { bevel: 0.01 });
  });
  // Tail: beam over the ramp with its slots, pale lip, dark frame round the opening.
  prism([[-4.1, 1.95], [4.1, 1.95], [4.35, 1.45], [4.1, 0.95], [-4.1, 0.95], [-4.35, 1.45]], -20.3, -19.0, M.dark, { bevel: 0.08 });
  box(8.0, 0.34, 0.16, 0, 1.62, -20.34, M.steel, { bevel: 0.05 });
  for (let i = 0; i < 7; i++) box(0.6, 0.08, 0.05, (i - 3) * 1.15, 1.62, -20.44, M.black);
  box(3.6, 0.36, 0.08, 0, 1.2, -20.32, M.black);
  for (const x of [-2.55, 2.55]) cylinder(0.13, 0.12, x, 1.2, -20.32, M.black, 'z');

  // MARK: Rear ramp, hinged at the front edge of the sloped tail.
  const ramp = group('Ramp', 0, -3.78, -11.7);
  {
    // Along the slope: l = distance from the hinge, h = height off the outer face.
    const a = Math.atan2(4.7, 7.1), L = 8.5;
    const slope = group('', 0, 0, 0, ramp);
    slope.rotation.x = a - Math.PI; // local +Z runs up the ramp, local +Y faces outside (down)
    const flat = (points, h0, h1, material, options = {}) => shell(points, h1, h0, material, { parent: slope, cell: 1.6, round: 0.05, ...options });
    const rect = (x0, x1, l0, l1) => [[x0, l0], [x1, l0], [x1, l1], [x0, l1]];
    flat(rect(-4.48, 4.48, 0.02, L), -0.3, 0, M.dark);
    // Outer face, after the rear and below views.
    both((s) => {
      flat(flip([[1.9, 0.6], [4.0, 0.6], [4.0, 5.0], [2.2, 5.0], [2.2, 1.7], [1.9, 1.2]], s), 0, 0.12, M.dark);
      for (let i = 0; i < 3; i++) box(0.09, 0.1, 0.62, (2.55 + i * 0.45) * s, 0.14, 4.55, M.black, { parent: slope });
      box(0.26, 0.2, L - 0.5, 4.3 * s, 0.05, L / 2, M.black, { parent: slope });
      for (const l of [0.35, 0.95]) box(0.5, 0.18, 0.22, 3.0 * s, 0.1, l, M.black, { parent: slope });
      bar([0.95 * s, 0.1, 6.2], [2.0 * s, 0.1, 5.2], 0.3, 0.14, M.dark, { parent: slope });
      bar([2.0 * s, 0.1, 5.2], [4.0 * s, 0.1, 5.2], 0.3, 0.14, M.dark, { parent: slope });
      box(0.16, 0.05, 0.3, 4.22 * s, 0.16, 0.7, M.navRed, { parent: slope });
    });
    flat([[-2.0, 1.6], [-1.6, 1.0], [1.6, 1.0], [2.0, 1.6], [2.0, 4.6], [1.1, 5.6], [-1.1, 5.6], [-2.0, 4.6]], 0, 0.08, M.dark);
    for (const l of [1.7, 3.3, 3.85]) box(3.5, 0.12, 0.2, 0, 0.1, l, M.black, { parent: slope, bevel: 0.03 });
    box(1.4, 0.1, 0.3, 0, 0.05, 6.35, M.steel, { parent: slope });
    box(8.4, 0.16, 0.12, 0, 0.05, 7.0, M.dark, { parent: slope }); box(8.4, 0.16, 0.12, 0, 0.05, 7.95, M.dark, { parent: slope });
    for (let i = 0; i < 13; i++) box(0.1, 0.13, 0.9, (i - 6) * 0.68, 0.05, 7.47, M.dark, { parent: slope });
    // Inner face, what one walks on.
    for (let i = 0; i < 12; i++) box(7.6, 0.08, 0.14, 0, -0.33, 0.9 + i * 0.6, M.black, { parent: slope });
    both((s) => { box(0.26, 0.24, L - 0.4, 4.2 * s, -0.36, L / 2, M.steel, { parent: slope }); box(0.1, 0.04, L - 0.6, 3.92 * s, -0.33, L / 2, M.gold, { parent: slope }); });
  }
  both((s) => {
    // Hinge line and side jambs of the opening, vents, lamps.
    for (const x of [1.9, 3.8]) box(0.6, 0.3, 0.34, x * s, -3.86, -11.55, M.steel, { bevel: 0.06 });
    for (let i = 0; i < 5; i++) bar([5.0 * s, rise(-17.4) - 0.02 + i * 0.09, -17.4 - i * 0.12], [5.5 * s, rise(-17.4) - 0.02 + i * 0.09, -17.4 - i * 0.12], 0.05, 0.05, M.black);
    box(0.12, 0.1, 0.3, 5.0 * s, rise(-12.8) - 0.02, -12.8, M.navRed, { turn: [0.58, 0, 0] });
  });

  // MARK: Belly: slanted armour skirts, ribbed gear doors, keel channel, hatches, thrusters.
  both((s) => {
    const skirt = (z0, z1, big, k = 0, material = M.dark) => {
      const p = rounded(flip(big ? [[3.05, -4.2, 0.02], [3.05, -4.98 - k, 0.08], [7.65, -4.98 - k, 0.12], [9.1 + k, -3.2, 0.12], [9.1 + k, -2.82, 0.08], [8.0, -2.7, 0.02]] : [[3.2, -3.9, 0.02], [3.2, -4.5 - k, 0.08], [5.2, -4.5 - k, 0.12], [6.95 + k, -2.75, 0.12], [6.95 + k, -2.36, 0.08], [6.2, -2.3, 0.02]], s), 0.05);
      const base = big ? -2.8 : -2.3;
      skin([z0, z1].map((z, e) => p.map(([x, y]) => [x, y, z - (big ? (y - base) * 0.24 : e && z < -4 ? (y - base) * 0.7 - 1.5 + 1.55 : 0)])), material, { crease: 20 });
    };
    for (const [z0, z1] of [[11.35, 10.1], [9.98, 8.75], [8.63, 7.42], [7.3, 5.15]]) skirt(z0, z1, true);
    skirt(11.2, 5.3, true, -0.12, M.black);
    for (const [z0, z1] of [[-0.05, -1.2], [-1.36, -3.5]]) {
      const p = [[3.2, -3.9], [3.2, -4.5], [5.2, -4.5], [6.95, -2.75], [6.95, -2.36], [6.2, -2.3]];
      skin([z0, z1].map((z) => rounded(flip(p, s), 0.08).map(([x, y]) => [x, y, z < -3 ? z + (y + 2.36) * 0.7 : z])), M.dark, { crease: 20 });
    }
    skirt(-0.2, -3.3, false, -0.1, M.black);
    // Clamps between the skirt plates, top and bottom, and their joints.
    for (const z of [11.4, 10.04, 8.69, 7.36, 5.1]) {
      box(0.3, 0.42, 0.2, 9.02 * s, -2.95, z, M.black, { bevel: 0.04 }); box(0.1, 0.16, 0.16, 9.2 * s, -3.05, z, M.steel);
      box(0.3, 0.3, 0.2, 7.68 * s, -4.86, z + 0.48, M.steel, { bevel: 0.05 });
      bar([9.02 * s, -3.25, z + 0.1], [7.66 * s, -4.9, z + 0.48], 0.1, 0.16, M.black);
      if (z > 5.2) box(0.05, 0.05, 0.55, 8.9 * s, -3.45, z - 0.6, M.steel);
    }
    for (const z of [-0.05, -1.28, -3.45]) { box(0.3, 0.42, 0.18, 6.88 * s, -2.42, z, M.black, { bevel: 0.04 }); if (z > -3) box(0.26, 0.26, 0.18, 5.3 * s, -4.4, z, M.steel, { bevel: 0.05 }); }
    // Ribbed gear doors.
    shell(rounded(flip([[4.55, 11.4], [6.6, 11.4], [6.6, 6.5], [6.0, 5.5], [4.55, 5.5]], s), 0.05), -4.9, -5.03, M.black, { cell: 3, round: 0.02 });
    for (let i = 0; i < 19; i++) box(1.9, 0.07, 0.12, 5.55 * s, -5.05, 11.2 - i * 0.29, M.dark, { bevel: 0.02 });
    shell(rounded(flip([[3.3, -0.2], [4.85, -0.2], [4.85, -3.7], [4.1, -4.6], [3.3, -4.6]], s), 0.05), -4.42, -4.54, M.black, { cell: 3, round: 0.02 });
    for (let i = 0; i < 15; i++) box(1.4, 0.07, 0.12, 4.06 * s, -4.56, -0.4 - i * 0.28, M.dark, { bevel: 0.02 });
    // Hull underside ahead of the skirts: thruster, slot, step rail.
    const belly = curve(stations.slice(0, 7).map((q) => [q.z, q.yb]));
    thruster(4.7 * s, belly(16.5) - 0.02, 16.5, 0.42, [Math.PI + 0.22, 0, 0]);
    bar([3.55 * s, belly(14.7) - 0.03, 14.7], [5.8 * s, belly(13.4) - 0.03, 13.4], 0.4, 0.16, M.black);
    bar([6.4 * s, belly(16.8) + 0.12, 16.8], [7.0 * s, belly(14) + 0.28, 14.0], 0.08, 0.08, M.black);
    // Gear bay under the nacelle: sloped chin with its grille, side plate, bolted front edge.
    loft([[13.5, -3.72, 7.2], [11.95, -4.72, 7.75], [11.2, -4.85, 7.75]].map(([z, y, w]) => ({ z, p: flip([[3.05, -3.4], [w + 0.5, -3.4], [w, y], [3.05, y]], s) })), M.paint, { radius: 0.06 });
    {
      const g = group('', 4.75 * s, -4.24, 12.76);
      g.rotation.x = -0.573;
      box(2.7, 0.1, 1.35, 0, 0, 0, M.black, { parent: g });
      for (let i = 0; i < 12; i++) box(0.1, 0.1, 1.25, (-1.24 + i * 0.225), -0.05, 0, M.dark, { parent: g });
      box(0.7, 0.1, 1.2, 1.85 * s, 0, 0, M.steel, { parent: g });
    }
    for (const x of [3.3, 6.9]) box(1.0, 0.26, 0.3, (x + (x < 5 ? 0.4 : 0.1)) * s, -4.86, 11.75, M.steel, { bevel: 0.06 });
    box(2.1, 0.12, 0.2, 5.2 * s, -4.86, 11.75, M.steel);
    // Inner belly: cooling grille, hatches, rails.
    shell(rounded(flip([[1.35, 10.2], [2.7, 10.2], [2.7, 7.6], [1.35, 7.6]], s), 0.2), -4.3, -4.62, M.paint, { cell: 2, round: 0.05 });
    for (let i = 0; i < 9; i++) box(0.9, 0.08, 0.1, 2.0 * s, -4.64, 9.75 - i * 0.2, M.black);
    shell(rounded(flip([[3.0, 4.9], [6.7, 4.9], [6.7, 3.9], [4.9, 0.2], [3.0, 0.2]], s), 0.15), -4.2, (x, z) => -4.78 + (4.9 - z) * 0.07, M.dark, { cell: 1.6, round: 0.05 });
    for (let i = 0; i < 4; i++) box(0.62, 0.05, 0.08, 3.9 * s, -4.62 + i * 0.012, 2.35 - i * 0.2, M.black);
    box(1.9, 0.26, 0.7, 5.4 * s, -4.72, 4.55, M.dark, { bevel: 0.08 });
    // Rear belly plates with their thrusters.
    shell(rounded(flip([[2.1, -7.2], [2.1, -11.0], [4.35, -11.0], [4.35, -8.7]], s), 0.12), -3.6, -4.02, M.dark, { cell: 1.6, round: 0.05 });
    shell(rounded(flip([[3.0, -5.8], [4.35, -5.8], [4.35, -8.2], [3.0, -7.1]], s), 0.1), -3.6, -4.02, M.dark, { cell: 1.6, round: 0.05 });
    thruster(3.75 * s, -4.04, -9.4, 0.38, [Math.PI, 0, 0], root, M.dark);
    box(0.9, 0.3, 11.2, 1.75 * s, -3.98, -5.2, M.dark, { bevel: 0.06 });
    box(0.16, 0.2, 13.2, 1.15 * s, -4.2, -2.6, M.steel);
    box(0.4, 0.3, 2.2, 1.9 * s, -4.45, 2.6, M.dark, { bevel: 0.05 });

    // MARK: Side door on the slanted flank.
    const door = group('', 7.98 * s, -1.86, 1.82);
    // The flank's lower facet: along it, then down and inward.
    const along = new THREE.Vector3(-2.36 * s, 0, -3.55).normalize(), down = new THREE.Vector3(-1.85 * s, -2.82, 0);
    down.addScaledVector(along, -down.dot(along)).normalize();
    const out = new THREE.Vector3().crossVectors(along, down).multiplyScalar(-s).normalize();
    door.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along.clone().multiplyScalar(s), down.clone().multiplyScalar(-1), out));
    const dp = (pts, z0, z1, m, r = 0.12) => prism(rounded(flip(pts, -s), r), z0, z1, m, { parent: door, bevel: 0.02 });
    dp([[1.75, 1.35], [-1.7, 1.35], [-1.35, -1.55], [2.05, -1.55]], -0.12, 0.05, M.black, 0.25);
    dp([[1.63, 1.24], [-1.58, 1.24], [-1.25, -1.44], [1.92, -1.44]], -0.12, 0.09, M.hull, 0.2);
    dp([[1.45, 0.4], [0.95, 0.95], [-0.95, 0.95], [-1.4, 0.4], [-1.1, -1.3], [-0.55, -1.3], [-0.65, -0.1], [0.75, -0.1], [1.05, -1.3], [1.72, -1.3]], 0.05, 0.17, M.paint, 0.05);
    dp([[0.6, -0.3], [-0.5, -0.3], [-0.42, -1.2], [0.85, -1.2]], 0.05, 0.14, M.paint, 0.05);
    for (const x of [-0.85, 0.75]) box(0.85, 0.16, 0.2, -x * s, 1.5, 0.08, M.black, { parent: door, bevel: 0.03 });
    for (const x of [-1.05, 1.55]) box(0.16, 0.24, 0.08, -x * s, -1.22, 0.18, M.navRed, { parent: door });
    box(0.9, 0.05, 0.05, -0.1 * s, 0.1, 0.18, M.black, { parent: door });
    // Hook block behind the front skirt.
    box(0.5, 0.36, 0.8, 7.9 * s, -4.6, 4.55, M.steel, { bevel: 0.1 });
  });
  loft([{ z: 13, p: [[-3.4, -3.6], [3.4, -3.6], [3.0, -4.5], [-3.0, -4.5]] }, { z: 0, p: [[-3.4, -3.4], [3.4, -3.4], [3.1, -4.4], [-3.1, -4.4]] }], M.dark, { radius: 0.1 });
  loft([{ z: 0.1, p: [[-3.2, -3.4], [3.2, -3.4], [3.1, -4.36], [-3.1, -4.36]] }, { z: -11.6, p: [[-3.2, -3.4], [3.2, -3.4], [3.1, -3.85], [-3.1, -3.85]] }], M.dark, { radius: 0.05 });
  box(1.7, 0.3, 4.8, 0, -4.5, 5.0, M.dark, { bevel: 0.1 });
  for (const z of [6.9, 11.2]) box(1.3, 0.14, 0.5, 0, -4.52, z, M.steel, { bevel: 0.04 });
  // Lattice in the keel channel.
  for (const z of [-5.3, -9.9]) both((e) => { bar([0.5 * e, -4.28, z + 0.9], [1.0 * e, -4.3, z + 1.5], 0.24, 0.12, M.black); bar([0.5 * e, -4.28, z + 0.9], [0.5 * e, -4.24, z - 0.9], 0.24, 0.12, M.black); bar([0.5 * e, -4.24, z - 0.9], [1.0 * e, -4.2, z - 1.5], 0.24, 0.12, M.black); });
  for (const z of [-7.2, -7.8, -8.3]) box(1.8, 0.1, 0.22, 0, -4.12, z, M.steel);

  // MARK: Ventral turret: ball cabin with an amber windscreen between two guns.
  const chin = group('VentralTurret', 0, -4.3, 15.75);
  lathe([[1.6, 0.5], [1.6, 0.05], [1.42, -0.12], [0, -0.12]], 0, 0, 0, M.black, 'y', { parent: chin, segments: 32 });
  loft([
    { z: 0.95, p: [[-0.95, -0.05], [0.95, -0.05], [1.0, -0.6], [0.5, -1.42], [-0.5, -1.42], [-1.0, -0.6]] },
    { z: -0.6, p: [[-1.05, -0.05], [1.05, -0.05], [1.1, -0.7], [0.62, -1.5], [-0.62, -1.5], [-1.1, -0.7]] },
    { z: -1.6, p: [[-0.7, -0.05], [0.7, -0.05], [0.75, -0.6], [0.5, -1.3], [-0.5, -1.3], [-0.75, -0.6]] },
  ], M.dark, { parent: chin, radius: 0.1 });
  loft([
    { z: 1.75, p: [[-0.72, -0.12], [0.72, -0.12], [0.72, -0.5], [0.4, -0.85], [-0.4, -0.85], [-0.72, -0.5]] },
    { z: 0.9, p: [[-0.9, -0.08], [0.9, -0.08], [0.95, -0.6], [0.48, -1.38], [-0.48, -1.38], [-0.95, -0.6]] },
  ], M.amber, { parent: chin, radius: 0.08 });
  both((s) => {
    bar([0.42 * s, -0.86, 1.76], [0.5 * s, -1.4, 0.9], 0.08, 0.08, M.black, { parent: chin });
    bar([0.74 * s, -0.5, 1.76], [1.0 * s, -0.6, 0.9], 0.08, 0.08, M.black, { parent: chin });
    cylinder(0.2, 0.9, 1.3 * s, -0.55, -0.3, M.steel, 'x', { parent: chin });
    gun(1.8 * s, -0.58, -1.9, 3.5, chin, 1.15);
    box(0.44, 0.5, 1.0, 1.8 * s, -0.58, -0.7, M.black, { parent: chin, bevel: 0.08 });
  });

  // MARK: Engine pods. They turn about their mount: level in flight, upright in VTOL.
  // Built once at the size of the front pod; the rear ones are 8.5 % larger and sit further forward on their mount.
  const pod = (g) => {
    const six = (f, t = 2.4, b = -1.82) => [[-0.92 * f, t], [0.92 * f, t], [1.4 * f, t - 1.15 * f], [1.34 * f, 0.4], [0.88 * f, b], [-0.88 * f, b], [-1.34 * f, 0.4], [-1.4 * f, t - 1.15 * f]].map(([a, c]) => [a, c, 0.12]);
    const FRONT = 2.95, AFT = -4.4;
    // The dark cowl ends on a slant: forward at the top, back at mid height, vertical below.
    const cut = curve([[2.6, FRONT - 1.05], [0.35, FRONT - 3.35], [-1.9, FRONT - 3.0]]);
    const cross = (p, zf, grow = 0) => rounded(p, 0.12, 2).map(([a, c]) => [a * (1 + grow), c + Math.sign(c) * grow, typeof zf === 'function' ? zf(c) : zf]);
    skin([cross(six(0.97, 2.34, -1.78), FRONT), cross(six(1), FRONT - 0.14), cross(six(1), (c) => cut(c) + 0.03, 0.004), cross(six(1), (c) => cut(c) - 0.12, -0.03)], M.dark, { parent: g });
    skin([cross(six(1), cut, 0.012), cross(six(1), -1.6, 0.012), cross(six(0.93, 2.25, -1.76), -2.7), cross(six(0.84, 2.0, -1.62), -3.7)], M.paint, { parent: g });
    skin([cross(six(0.86, 2.0, -1.6), -3.4), cross(six(0.8, 1.9, -1.5), AFT + 0.05)], M.black, { parent: g });
    // Intake: rim, black throat, louvres, centre brackets, blue light behind.
    skin([cross(six(0.97, 2.34, -1.78), FRONT), cross(six(0.97, 2.34, -1.78), FRONT + 0.09), cross(six(0.86, 2.18, -1.64), FRONT + 0.09), cross(six(0.84, 2.14, -1.6), FRONT - 0.1)], M.steel, { parent: g, caps: [false, false], crease: 25 });
    skin([cross(six(0.86, 2.16, -1.62), FRONT + 0.005), cross(six(0.86, 2.16, -1.62), FRONT + 0.01)], M.black, { parent: g });
    const half = curve([[2.1, 0.78], [1.2, 1.12], [0.4, 1.1], [-1.6, 0.72]]);
    for (let i = 0; i < 11; i++) { const yy = 1.85 - i * 0.31; box(half(yy) * 2, 0.1, 0.24, 0, yy, FRONT + 0.02, M.dark, { parent: g, turn: [0.5, 0, 0], bevel: 0.02 }); }
    box(0.7, 1.15, 0.24, 0, 1.6, FRONT + 0.1, M.dark, { parent: g, bevel: 0.06 });
    box(0.66, 0.8, 0.26, 0, -1.4, FRONT + 0.06, M.dark, { parent: g, bevel: 0.08 });
    // Chin: dark tongue, painted keel rails either side.
    loft([
      { z: FRONT + 0.14, p: [[-0.46, -1.6], [0.46, -1.6], [0.38, -2.5], [-0.38, -2.5]] },
      { z: 0.3, p: [[-0.5, -1.6], [0.5, -1.6], [0.44, -2.5], [-0.44, -2.5]] },
      { z: -0.5, p: [[-0.5, -1.6], [0.5, -1.6], [0.44, -2.0], [-0.44, -2.0]] },
    ], M.black, { parent: g, radius: 0.08 });
    for (const [y, l] of [[-1.95, 0.5], [-2.3, 0.4]]) box(0.6, 0.12, 0.12, 0, y, FRONT + 0.16, M.dark, { parent: g });
    loft([
      { z: 0.1, p: [[-0.78, -1.75], [0.78, -1.75], [0.6, -2.35], [-0.6, -2.35]] },
      { z: -3.1, p: [[-0.72, -1.6], [0.72, -1.6], [0.55, -2.2], [-0.55, -2.2]] },
      { z: -3.9, p: [[-0.55, -1.4], [0.55, -1.4], [0.45, -1.8], [-0.45, -1.8]] },
    ], M.paint, { parent: g, radius: 0.08 });
    for (const e of [-1, 1]) {
      loft([
        { z: FRONT - 0.15, p: flip([[0.72, -1.72], [1.02, -1.62], [0.96, -2.3], [0.6, -2.42]], e) },
        { z: -1.7, p: flip([[0.72, -1.72], [1.04, -1.62], [0.98, -2.32], [0.6, -2.44]], e) },
        { z: -3.2, p: flip([[0.7, -1.7], [0.9, -1.6], [0.85, -1.85], [0.6, -1.95]], e) },
      ], M.paint, { parent: g, radius: 0.04 });
      box(0.05, 0.1, 4.0, 1.02 * e, -2.0, 0.7, M.black, { parent: g }); box(0.08, 0.22, 0.4, 1.02 * e, -2.0, 0.1, M.steel, { parent: g });
      // Flank: hazard marks, access plate, slots, vents. The lower flank leans inward.
      const lean = (y) => (y > 0.4 ? 1.36 : 1.34 - (0.4 - y) * 0.207);
      const tilt = [0, 0, -0.204 * e];
      prism([[-0.26, 0], [0.26, 0], [0, 0.4]], -0.01, 0.01, M.gold, { parent: g, bevel: 0.002 }).position.set(1.16 * e, 1.72, FRONT - 0.95);
      { const t = g.children.at(-1); t.rotation.set(0, Math.PI / 2, 0.4 * 0); t.rotation.order = 'ZYX'; t.rotation.z = 0.395 * e; }
      for (let i = 0; i < 6; i++) box(0.02, 0.05, 0.26, (1.05 + i * 0.027) * e, 2.04 - i * 0.075, FRONT - 0.36, M.gold, { parent: g, turn: [0.5, 0, 0.395 * e] });
      prism([[-0.22, 0], [0.22, 0], [0, 0.36]], -0.01, 0.01, M.gold, { parent: g, bevel: 0.002 }).position.set((lean(-0.3) + 0.012) * e, -0.4, FRONT - 0.95);
      { const t = g.children.at(-1); t.rotation.order = 'ZYX'; t.rotation.set(0, Math.PI / 2, -0.204 * e); }
      box(0.05, 0.75, 1.5, (lean(-0.35) + 0.0) * e, -0.35, 0.95, M.dark, { parent: g, bevel: 0.02, turn: tilt });
      for (const zz of [1.6, 0.35]) box(0.06, 0.4, 0.13, (lean(-1.2) + 0.01) * e, -1.2, zz, M.black, { parent: g, turn: tilt });
      for (const yy of [0.18, -0.16]) box(0.06, 0.2, 0.44, (lean(yy) + 0.02) * e, yy, -0.8, M.dark, { parent: g, turn: tilt });
      for (const zz of [-1.0, -2.75]) for (let i = 0; i < 3; i++) box(0.05, 0.07, 1.25, (lean(-1.05 - i * 0.23) + 0.0) * e, -1.05 - i * 0.23, zz, M.black, { parent: g, turn: tilt });
      box(0.04, 0.05, 1.5, 1.2 * e, 1.62, -1.2, M.black, { parent: g, turn: [0, 0, 0.395 * e] });
      // Clamshell petal: pale hinge arms carrying a dark curved shield.
      for (const yy of [0.72, 0.0, -0.72]) {
        const h = yy ? 0.38 : 0.66;
        bar([1.2 * e, yy, -1.62], [1.72 * e, yy, -1.8], 0.3, h * 0.7, M.paint, { parent: g, bevel: 0.05 });
        bar([1.72 * e, yy, -1.75], [1.92 * e, yy, -3.0], 0.2, h, M.paint, { parent: g, bevel: 0.05 });
        cylinder(0.11, h + 0.1, 1.9 * e, yy, -3.02, M.black, 'y', { parent: g, segments: 10 });
      }
      loft([
        { z: -3.0, p: flip([[1.7, 0.86], [1.96, 0.8], [1.96, -0.8], [1.7, -0.86]], e) },
        { z: -3.5, p: flip([[1.62, 0.86], [1.94, 0.8], [1.94, -0.8], [1.62, -0.86]], e) },
        { z: -4.45, p: flip([[1.3, 0.8], [1.58, 0.74], [1.58, -0.74], [1.3, -0.8]], e) },
        { z: -4.7, p: flip([[1.25, 0.7], [1.45, 0.64], [1.45, -0.64], [1.25, -0.7]], e) },
      ], M.black, { parent: g, radius: 0.08 });
      for (const yy of [0.72, -0.72]) bar([1.97 * e, yy, -3.05], [1.66 * e, yy, -4.5], 0.1, 0.22, M.dark, { parent: g });
      box(0.06, 0.8, 0.9, 1.86 * e, 0, -3.75, M.dark, { parent: g, turn: [0, 0.28 * e, 0] });
      bar([1.1 * e, 0, -3.6], [1.6 * e, 0, -3.8], 0.18, 0.36, M.steel, { parent: g });
      // Shoulder plates over the nozzle block, winglets.
      loft([
        { z: -2.7, p: flip([[0.42, 2.34], [0.98, 2.1], [0.95, 1.8], [0.42, 2.0]], e) },
        { z: -4.0, p: flip([[0.42, 2.06], [0.82, 1.86], [0.8, 1.6], [0.42, 1.8]], e) },
      ], M.paint, { parent: g, radius: 0.04 });
      skin([[[0.9 * e, 1.62, -3.4], [1.15 * e, 1.3, -3.4], [1.0 * e, 1.34, -4.75]], [[0.86 * e, 1.52, -3.4], [1.09 * e, 1.22, -3.4], [0.98 * e, 1.32, -4.75]]], M.paint, { parent: g });
      for (const [x, yy, zz] of [[0.72, 2.44, 2.4], [0.78, 0, 0]].slice(0, 1)) box(0.24, 0.05, 0.07, x * e, yy, zz, M.lamp, { parent: g });
      box(0.26, 0.05, 0.06, 0.62 * e, 2.16, -3.3, M.lamp, { parent: g });
      box(0.05, 0.1, 0.26, 0.9 * e, -2.12, -3.05, M.navRed, { parent: g });
    }
    // Top: dark bracket plate, long raised plate, rails, latches, recess toward the nozzles.
    box(1.0, 0.16, 1.7, 0, 2.5, FRONT - 0.62, M.dark, { parent: g, bevel: 0.05 });
    box(1.0, 0.8, 0.16, 0, 2.12, FRONT + 0.2, M.dark, { parent: g, bevel: 0.05 });
    loft([
      { z: 1.0, p: [[-0.6, 2.4], [0.6, 2.4], [0.62, 2.36], [-0.62, 2.36]] },
      { z: 0.85, p: [[-0.6, 2.56], [0.6, 2.56], [0.66, 2.36], [-0.66, 2.36]] },
      { z: -1.9, p: [[-0.55, 2.56], [0.55, 2.56], [0.6, 2.36], [-0.6, 2.36]] },
      { z: -2.7, p: [[-0.5, 2.4], [0.5, 2.4], [0.55, 2.2], [-0.55, 2.2]] },
    ], M.paint, { parent: g, radius: 0.04 });
    prism(rounded([[-0.36, -0.3], [0.36, -0.3], [0.36, 0.3], [-0.36, 0.3]], 0.06), 0, 0.05, M.paint, { parent: g, bevel: 0.02 }).position.set(0, 2.56, 0);
    { const t = g.children.at(-1); t.rotation.x = -Math.PI / 2; }
    for (const zz of [0.62, -0.62, -1.62]) box(0.62, 0.1, 0.18, 0, 2.58, zz, M.black, { parent: g });
    for (const e of [-1, 1]) {
      for (const x of [0.72, 0.86]) box(0.06, 0.13, 2.6, x * e, 2.44, -0.4, M.steel, { parent: g });
      box(0.16, 0.26, 0.9, 0.42 * e, 2.64, -1.65, M.paint, { parent: g, bevel: 0.05 });
      box(0.24, 0.2, 0.5, 0.62 * e, 2.44, 1.35, M.paint, { parent: g, bevel: 0.05 });
      for (const x of [0.5, 0.64]) cylinder(0.045, 0.32, x * e, 2.62, -2.55, M.steel, 'y', { parent: g, segments: 6 });
    }
    box(0.52, 0.26, 1.2, 0, 2.06, -3.35, M.black, { parent: g, bevel: 0.06 });
    box(0.3, 0.05, 0.14, 0, 2.2, -3.6, M.gold, { parent: g });
    // Two nozzles, one above the other, in octagonal collars; auxiliary thruster box under them.
    for (const yy of [1.16, -0.36]) {
      lathe([[0.64, -0.14], [0.84, -0.14], [0.98, 0.02], [0.98, 0.5]], 0, yy, AFT, M.black, 'z', { parent: g, segments: 8, crease: 20 });
      nozzle(0, yy, AFT - 0.1, 0.52, g);
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) box(0.3, 0.04, 0.06, 0.82 * e, yy - 0.62 - i * 0.09, AFT, M.screen, { parent: g, bevel: 0.01 });
    }
    prism(rounded([[-0.72, -1.95], [-0.6, -2.12], [0.6, -2.12], [0.72, -1.95], [0.72, -1.25], [0.55, -1.08], [-0.55, -1.08], [-0.72, -1.25]], 0.03), -4.2, -3.2, M.steel, { parent: g, bevel: 0.05 });
    prism(rounded([[-0.56, -1.9], [-0.46, -2.0], [0.46, -2.0], [0.56, -1.9], [0.56, -1.3], [0.44, -1.2], [-0.44, -1.2], [-0.56, -1.3]], 0.03), -4.24, -4.0, M.black, { parent: g, bevel: 0.02 });
    for (const e of [-1, 1]) box(0.36, 0.5, 0.12, 0.24 * e, -1.6, -4.26, M.dark, { parent: g, bevel: 0.04 });
  };
  both((s) => {
    pod(group(`EngineFront${side(s)}`, 12.75 * s, -0.12, 11.5));
    const pivot = group(`EngineRear${side(s)}`, 9.72 * s, 1.75, -10.0);
    pivot.rotation.z = 0.12 * s;
    const body = group(`EngineRearBody${side(s)}`, 0, 0.12, 0.95, pivot);
    body.scale.setScalar(1.09);
    pod(body);
  });

  // MARK: Landing gear, folded forward into the skirts; the feet turn back so they stay level.
  for (const [sx, x, z, n] of [[1, 5.4, 8.6, 'RF'], [-1, 5.4, 8.6, 'LF'], [1, 4.15, -2.6, 'RB'], [-1, 4.15, -2.6, 'LB']]) {
    const leg = group(`Gear_${n}`, x * sx, -3.75, z);
    leg.rotation.x = -Math.PI / 2;
    for (const e of [-0.42, 0.42]) {
      cylinder(0.2, 1.5, e, -0.75, 0, M.steel, 'y', { parent: leg });
      cylinder(0.13, 1.4, e, -1.75, 0, M.paint, 'y', { parent: leg });
      bar([e, -1.0, 0.5], [e, -2.2, 0.15], 0.12, 0.14, M.black, { parent: leg });
      bar([e, -1.0, -0.5], [e, -2.2, -0.15], 0.12, 0.14, M.black, { parent: leg });
    }
    box(1.3, 0.3, 1.2, 0, -1.0, 0, M.black, { parent: leg, bevel: 0.08 });
    const foot = group(`Foot_${n}`, 0, -2.35, 0, leg);
    foot.rotation.x = Math.PI / 2;
    box(1.2, 0.26, 0.6, 0, 0, 0, M.steel, { parent: foot, bevel: 0.08 });
    loft([{ z: 1.6, p: [[-0.75, -0.2], [0.75, -0.2], [0.8, -0.3], [-0.8, -0.3]] }, { z: 0.7, p: [[-0.85, -0.06], [0.85, -0.06], [1.0, -0.3], [-1.0, -0.3]] }, { z: -0.7, p: [[-0.85, -0.06], [0.85, -0.06], [1.0, -0.3], [-1.0, -0.3]] }, { z: -1.6, p: [[-0.75, -0.2], [0.75, -0.2], [0.8, -0.3], [-0.8, -0.3]] }], M.dark, { parent: foot, radius: 0.04 });
    for (const e of [-0.52, 0.52]) box(0.72, 0.12, 2.9, e, -0.34, 0, M.black, { parent: foot, bevel: 0.04 });
    for (const e of [-0.6, 0.6]) bar([e, 0.05, 0.2], [e, -0.12, 1.2], 0.12, 0.14, M.steel, { parent: foot });
  }

  const boxMap = (p, n) => {
    const [x, y, z] = n.map(Math.abs);
    return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 3.2);
  };
  const moving = ['Ramp', 'EngineRearR', 'EngineRearL'], share = {};
  for (const n of ['RF', 'LF', 'RB', 'LB']) {
    moving.push(`Gear_${n}`, `Foot_${n}`);
    if (n !== 'RF') { share[`Gear_${n}`] = 'Gear_RF'; share[`Foot_${n}`] = 'Foot_RF'; }
  }
  for (const n of ['EngineFrontR', 'EngineFrontL', 'EngineRearBodyR', 'EngineRearBodyL']) {
    moving.push(n);
    if (n !== 'EngineFrontR') share[n] = 'EngineFrontR';
  }
  return bake(THREE, root, {
    moving,
    share,
    maxEdge: 3,
    keep: (x, y, z) => Math.abs(x) < 4.7 && z < -0.6 && z > -19 && y < 1.4 && y > -3.6, // the bay, shut away until the ramp opens
    noShadow: ['Glass', 'AmberGlass', 'Lamp', 'Screen', 'NavRed', 'NavGreen'],
    uv: (material, p, n) => {
      if (material.name !== 'Hull' && material.name !== 'Deck') return boxMap(p, n);
      const upward = n[1] / (Math.hypot(...n) || 1);
      if (upward > 0.45) return sheetTop(p[0], p[2]);
      if (upward < -0.75) return [0.002, 0.998]; // plain paint underneath
      return sheetSide(p[1], p[2]);
    },
  });
}
