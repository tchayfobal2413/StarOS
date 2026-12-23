// RSI Mantis, modelled by hand from public reference views (above, below, port, front, rear, landed and
// enforcement device open, on the Star Citizen Wiki). No game asset is used: shapes, lines and textures are
// drawn here, and the maker's logo is left out.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 30 × 17 × 6.4 m in flight.
// Named nodes for the app: "Ramp" + "Ramp_Lift" (belly lift: an arm that turns and a platform that turns back,
// so it goes straight down), "Gear_RF/LF/RB/LB" with their "Foot_*", "GearDoor_R/L". "QED_Cover_R/L/F" hide the
// quantum enforcement device; nothing in the .json moves them. Material "EngineGlow" lights up with the engines.

import { detailKit, bake, clamp } from '../asgard/detail.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(...a);
const unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
const DEG = Math.PI / 180;

// MARK: - Sheet of thin panel lines and wear, multiplied by the paint: from above, below, the side, the front

const SHEET = 2048, K = 66, FRONT_Z = 15.3, TOP_Y = 3.6;
const ROW = { top: 2, below: 576, side: 1150, front: 1600 };
const across = (z) => ((FRONT_Z - z) * K) / SHEET;
const PLAIN = [0.985, 0.015];

function lineSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d'), rnd = random(5);
  g.fillStyle = '#f2f2f0'; g.fillRect(0, 0, SHEET, SHEET);
  const path = (p) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); };
  const seam = (...p) => { path(p); g.lineJoin = 'round'; g.lineWidth = 0.022; g.strokeStyle = 'rgba(25,25,28,0.62)'; g.stroke(); };
  const loop = (...p) => seam(...p, p[0]);
  const rect = (c, a0, a1, b0, b1) => { g.fillStyle = c; g.fillRect(Math.min(a0, a1), Math.min(b0, b1), Math.abs(a1 - a0), Math.abs(b1 - b0)); };
  const dash = (a, b, l = 0.22, w = 0.035) => rect('rgba(30,30,32,0.75)', a, a - l, b, b + w);
  const rivets = (...p) => { for (let i = 0; i + 1 < p.length; i++) { const n = Math.max(1, Math.round(Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) / 0.45)); for (let k = 0; k < n; k++) rect('rgba(30,30,32,0.5)', p[i][0] + ((p[i + 1][0] - p[i][0]) * k) / n, p[i][0] + ((p[i + 1][0] - p[i][0]) * k) / n + 0.03, p[i][1] + ((p[i + 1][1] - p[i][1]) * k) / n, p[i][1] + ((p[i + 1][1] - p[i][1]) * k) / n + 0.03); } };
  const wear = (a0, a1, b0, b1, n) => {
    for (let i = 0; i < n; i++) {
      const w = 0.3 + rnd() * 1.6, h = 0.12 + rnd() * 0.7;
      g.fillStyle = `rgba(${rnd() < 0.6 ? '60,58,54' : '255,255,255'},${0.012 + rnd() * 0.035})`;
      g.fillRect(a1 + rnd() * (a0 - a1), b0 + rnd() * (b1 - b0), w, h);
    }
  };
  const view = (y, height, draw, flip) => {
    g.save(); g.beginPath(); g.rect(0, y, SHEET, height); g.clip();
    g.setTransform(-K, 0, 0, flip ? -K : K, FRONT_Z * K, flip ? y + TOP_Y * K : y);
    draw(); g.restore();
  };
  // [z, x] from above.
  view(ROW.top, 572, () => {
    wear(15, -15, 0, 8.5, 150);
    // Dome, cheeks, back.
    seam([11.4, 0.45], [10.9, 0.45]); loop([9.95, 0.28], [9.95, 0.38], [9.55, 0.78], [9.25, 0.82], [9.25, 0.66], [9.5, 0.62], [9.85, 0.28]); seam([9.12, 0.95], [9.12, 0]); loop([8.8, 0.6], [8.45, 0.6], [8.45, 0.65], [8.8, 0.65]);
    loop([11.1, 2.5], [9.75, 2.68], [9.45, 2.55], [9.6, 1.95], [10.2, 1.9], [10.55, 2.05]); seam([10.0, 1.32], [10.0, 1.52], [8.55, 1.5]);
    seam([9.4, 2.05], [8.0, 1.62], [7.5, 1.38]); seam([6.95, 1.5], [7.4, 1.36]); seam([6.4, 1.08], [4.05, 0.78]); seam([7.2, 1.2], [7.1, 0.65], [6.9, 0.48], [4.3, 0.42], [4.05, 0.6], [4.1, 0.78]);
    seam([5.8, 2.1], [5.8, 1.82], [5.7, 1.76], [3.6, 1.76], [3.2, 2.1]); seam([5.65, 1.72], [3.3, 1.15], [2.6, 0.95]); loop([3.2, 1.3], [2.75, 1.3], [2.45, 0.92], [3.2, 1.05]);
    // Shoulder.
    loop([7.35, 2.35], [3.85, 2.35], [3.85, 3.55], [7.35, 3.55]); loop([6.7, 2.45], [4.1, 2.45], [4.1, 2.8], [6.7, 2.8]); dash(3.4, 2.5); dash(5.5, 3.4); seam([1.7, 3.6], [-0.6, 3.05]); seam([2.4, 2.4], [-0.9, 3.0]);
    g.beginPath(); g.arc(6.78, 3.22, 0.17, 0, 7); g.lineWidth = 0.04; g.strokeStyle = 'rgba(20,20,22,0.8)'; g.stroke(); g.beginPath(); g.arc(6.78, 3.22, 0.09, 0, 7); g.lineWidth = 0.02; g.stroke();
    // Raised plate of the wing.
    loop([6.4, 4.88], [2.75, 4.88], [2.08, 5.3], [2.1, 5.55], [4.3, 7.4], [4.55, 7.25], [4.75, 7.25], [6.35, 5.25]); dash(3.8, 4.12, 0.1); dash(5.6, 4.12, 0.1);
    // Front facet and rear plate.
    seam([8.15, 5.72], [8.1, 5.6], [6.85, 6.0], [6.7, 6.15]); seam([5.4, 7.95], [9.4, 5.0]); rivets([8.7, 5.55], [6.8, 6.0]);
    seam([3.7, 7.6], [3.55, 7.7], [1.2, 7.7], [0.9, 7.6], [-1.4, 5.5], [-1.9, 4.75], [-1.9, 4.1], [-1.4, 4.05], [0.55, 5.1], [0.95, 5.1]); loop([-1.75, 5.2], [-2.0, 4.95], [-2.0, 4.3], [-1.85, 4.3]); loop([-2.15, 4.85], [-2.65, 4.45], [-2.5, 4.0], [-2.2, 4.0]);
    for (const [a, b] of [[3.4, 7.35], [1.2, 5.4], [0.6, 7.3], [1.9, 7.9], [-1.4, 5.25]]) dash(a, b, 0.18, 0.03);
    // Boom.
    loop([-3.3, 5.35], [-4.0, 5.25], [-4.9, 4.5], [-4.35, 4.55]); seam([-2.8, 5.6], [-4.4, 4.42], [-11.2, 3.55], [-11.3, 3.8], [-10.7, 4.15], [-10.4, 4.2]); seam([-3.1, 4.45], [-14.0, 2.92]); loop([-11.3, 4.15], [-11.6, 3.7], [-11.8, 3.95]); seam([-13.0, 3.1], [-13.5, 3.05], [-13.8, 2.8]);
    seam([-5.7, 4.6], [-6.3, 4.95], [-7.0, 4.95]); seam([-6.0, 4.45], [-6.6, 4.7], [-9.2, 4.85]); dash(-7.7, 4.8, 1.2, 0.05); seam([-9.2, 5.05], [-10.45, 4.1], [-10.45, 3.95]);
    seam([-3.7, 3.4], [-5, 3.27]); seam([-9.8, 3.6], [-10.1, 3.35], [-10.2, 2.65]);
    // Engine.
    loop([-6.4, 5.95], [-6.4, 6.4], [-7.1, 7.6], [-8.4, 7.85], [-10.05, 6.45], [-12.2, 6.35], [-12.2, 5.75], [-8, 5.6]); loop([-7.2, 5.95], [-9.75, 5.95], [-9.75, 6.3], [-7.2, 6.3]); dash(-8.8, 6.65); rect('rgba(170,40,35,0.8)', -12.1, -12.35, 6.28, 6.33); rect('rgba(170,40,35,0.8)', -12.1, -12.35, 5.98, 6.03);
    loop([-13.65, 5.68], [-13.65, 6.05], [-14.0, 6.05], [-14.0, 5.68]); loop([-14.25, 5.68], [-14.25, 6.0], [-14.9, 5.98], [-14.9, 5.7]); seam([-14.12, 5.5], [-14.12, 6.15]);
    // Rear deck.
    seam([0.2, 0], [-6.4, 0]); loop([-0.35, 0], [-0.35, 0.95], [-0.9, 0.95], [-2.95, 0.58], [-2.95, 0]); loop([-0.8, 0.55], [-1.2, 0.58], [-1.7, 0.4], [-1.7, 0], [-0.8, 0]); seam([-0.45, 1.05], [-0.45, 1.45], [-1.7, 1.72]); seam([-1.8, 1.98], [-3.8, 1.65]); seam([-0.6, 2.42], [-4.5, 2.42]); dash(-1.2, 2.3); dash(-3.8, 2.3);
    seam([-7.4, 0.8], [-7.5, 0.72], [-7.5, 0]); seam([-8.5, 0.42], [-10, 0.55]); for (let i = 0; i < 4; i++) rect('rgba(20,20,22,0.7)', -8.7 - i * 0.09, -8.73 - i * 0.09, 0, 0.18);
    seam([-0.6, 0.2], [-0.6, 0.6]); dash(0.75, 1.8);
  });
  // [z, x] from below.
  view(ROW.below, 572, () => {
    wear(15, -15, 0, 8.5, 150);
    loop([11.55, 0.55], [9.9, 0.5], [9.5, 0.42], [8.2, 1.72], [9.4, 1.55], [10.3, 1.5]); loop([11.2, 0.68], [10.2, 0.68], [9.55, 1.3], [9.7, 1.35], [10.45, 1.35]); seam([9.4, 0.5], [8.1, 1.85]); dash(8.7, 1.5);
    loop([9.3, 0], [9.3, 0.2], [8.4, 0.2], [8.4, 0]); loop([7.1, 0], [7.1, 0.38], [6.2, 0.78]); loop([5.5, 0], [5.5, 0.86], [3.8, 0.86], [3.8, 0]); rivets([5.3, 0.4], [3.9, 0.4]); dash(7.6, 1.42); dash(6.2, 1.45); seam([5.7, 1.18], [1.4, 1.18]); seam([1.6, 1.8], [1.2, 1.2]);
    for (const x of [2.02, 2.1]) dash(4.95, x, 2.3, 0.025);
    // Pods.
    loop([5.6, 3.55], [5.6, 4.72], [1.85, 4.78], [1.4, 3.55]); dash(5.2, 3.4, 0.8, 0.035); dash(2.45, 3.4, 0.8, 0.035); seam([1.4, 3.55], [0, 3.55]); dash(5.0, 4.85, 0.8, 0.035); dash(2.95, 4.85, 0.8, 0.035); for (let i = 0; i < 5; i++) dash(4.6 - i * 0.58, 4.72, 0.12, 0.03);
    // Wing.
    seam([10.1, 4.12], [7.4, 5.15], [5.1, 5.15]); loop([6.5, 6.15], [3.95, 6.12], [3.7, 6.35], [5.5, 7.55], [6.1, 7.55], [6.7, 6.45]); seam([7.6, 5.6], [6.3, 7.8]); seam([6.0, 8.5], [5.9, 8.15], [4.7, 8.2]); seam([2.0, 6.0], [1.7, 6.95], [1.0, 7.2], [0.6, 7.1], [-0.8, 5.95]); dash(6.8, 5.55); dash(4.35, 5.53); for (let i = 0; i < 5; i++) dash(3.75, 5.64 + i * 0.04, 0.34, 0.018);
    for (const [a, b] of [[7.62, 5.6], [6.55, 6.1], [4.42, 6.08]]) { g.beginPath(); g.moveTo(a, b - 0.05); g.lineTo(a - 0.05, b + 0.05); g.lineTo(a + 0.05, b + 0.05); g.fillStyle = '#29292b'; g.fill(); }
    // Boom, engine, tail.
    seam([-5.2, 4.9], [-6.2, 4.6]); seam([-3.8, 3.4], [-14, 2.75]); seam([-6.2, 5.8], [-7.1, 7.4]); loop([-6.3, 6.35], [-7.4, 6.4], [-7.8, 7.2], [-7.4, 7.35], [-7.1, 7.2]); for (let i = 0; i < 4; i++) dash(-8.95 - i * 0.08, 5.6, 0.025, 0.3); loop([-12.8, 5.7], [-12.8, 5.95], [-14.6, 5.95], [-14.6, 5.65]);
    for (let i = 0; i < 4; i++) seam([-9.4 - i * 0.7, 7.9 - i * 0.1], [-10.4 - i * 0.55, 6.6]);
    seam([-1, 2.05], [-0.9, 1.85], [-4.4, 1.75]); seam([-6.7, 0.85], [-0.2, 0.9]); seam([0.2, 0], [-6.8, 0]); seam([-7.3, 1.0], [-7.3, 0.98]);
  });
  // [z, y] from the side.
  view(ROW.side, 446, () => {
    wear(15, -15, -3, 3.4, 110);
    loop([10.8, 1.1], [10.1, 1.8], [9.35, 1.8], [9.25, 1.15]); loop([10.9, 0.85], [10.0, 0.05], [9.75, 0.1]);
    loop([4.4, -0.05], [3.4, 0.05], [3.7, 0.25], [4.2, 0.2]); seam([5.2, -1.2], [5.3, -0.4], [4.6, -0.1], [1.2, -0.1]); seam([2.3, -0.5], [1.0, 0.2]); seam([4.3, -1.55], [2.6, -1.8]); dash(2.6, -1.82, 0.7, 0.05); seam([-3, 0.7], [-3, 0.1]); dash(3.3, 0.02, 0.35, 0.03);
    loop([5.3, -2.2], [5.0, -2.55], [2.1, -2.55], [1.8, -2.2]); seam([-5.9, 1.4], [-8.0, 0.9]);
    seam([-7.6, 2.95], [-10, 2.8], [-12.4, 2.5]); loop([-5.1, 2.0], [-5.6, 2.1], [-6.6, 2.1], [-6.4, 1.8]);
  }, true);
  // [x, y] from the front.
  g.save(); g.setTransform(K, 0, 0, -K, 0, ROW.front + TOP_Y * K);
  loop([5.95, 0.4], [6.25, 0.32], [6.25, -0.25], [5.95, -0.22]); loop([5.75, -0.6], [7.8, -0.85], [7.7, -1.2], [5.85, -1.05]); loop([3.5, 0.05], [3.95, 0.05], [3.95, -0.05], [3.5, -0.05]); seam([0.45, 2.2], [0.45, 1.8]);
  g.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Small stencils: [text, x, y, width, height]. */
const STENCILS = { code: ['RN-56', 0, 0, 256, 64], deck: ['M-672', 0, 64, 256, 56], step: ['NO STEP', 0, 120, 256, 44], low: ['LOW CLEARANCE', 0, 164, 256, 32] };
function stencilSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [name, [text, x, y, w, h]] of Object.entries(STENCILS)) {
    const ink = name === 'code' || name === 'deck' ? '176,176,172' : '44,44,46';
    g.fillStyle = `rgba(${ink},0.004)`; g.fillRect(x, y, w, h);
    g.save(); g.fillStyle = `rgb(${ink})`; g.font = `700 ${h * 0.9}px "Arial Narrow", Arial, sans-serif`;
    g.translate(x + w / 2, y + h * 0.54); g.scale(Math.min(1.3, (w * 0.94) / g.measureText(text).width), 1); g.fillText(text, 0, 0); g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// MARK: - The ship

const GROUND = -4.5;
const LIFT = { arm: 5, half: 1.06 }; // belly lift: arm length, half of its travel
const LIFT_TURN = 2 * Math.asin(LIFT.half / LIFT.arm);
const STOW = { front: 88 * DEG, rear: 62 * DEG };

export function buildMantis(THREE) {
  const lines = lineSheet(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.25, roughness: 0.55, ...extra });
  const M = {
    white: mat('Hull', 0xb9b8b3, { map: lines, metalness: 0.1, roughness: 0.55 }),
    dark: mat('Dark', 0x343538, { map: lines, metalness: 0.12, roughness: 0.58 }),
    deck: mat('Deck', 0x2f3238, { map: lines, metalness: 0.15, roughness: 0.55 }),
    belly: mat('Belly', 0x565759, { map: lines, metalness: 0.15, roughness: 0.55 }),
    black: mat('Black', 0x111214, { metalness: 0.4, roughness: 0.6 }),
    steel: mat('Steel', 0x8d8f92, { metalness: 0.85, roughness: 0.35 }),
    metal: mat('Metal', 0x55575b, { metalness: 0.7, roughness: 0.42 }),
    pale: mat('Pale', 0x9a9a95, { metalness: 0.1, roughness: 0.6 }),
    red: mat('Trim', 0x7a1b18, { roughness: 0.5 }),
    clear: mat('GlassClear', 0x1c2126, { metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.17, side: THREE.DoubleSide }),
    seat: mat('Seat', 0x1d1e21, { metalness: 0.05, roughness: 0.85 }),
    lining: mat('Lining', 0x5b5e63, { metalness: 0.2, roughness: 0.6 }),
    rail: mat('Rail', 0x2f6f93, { metalness: 0.4, roughness: 0.45 }),
    orange: mat('Orange', 0xb0600f, { emissive: 0xd86a08, emissiveIntensity: 0.45 }),
    glass: mat('Glass', 0x15181c, { metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.4, side: THREE.DoubleSide }),
    screen: mat('Screen', 0x2d8fb8, { emissive: 0x2ba8dd, emissiveIntensity: 0.9 }),
    ember: mat('Accent', 0xd02a18, { emissive: 0xe02808, emissiveIntensity: 1.2 }),
    cyan: mat('NavCyan', 0x127a8c, { emissive: 0x0a9ab8, emissiveIntensity: 0.9 }),
    lamp: mat('NavWhite', 0xe6f6ff, { emissive: 0xbfe6ff, emissiveIntensity: 1.7 }),
    core: mat('QuantumCore', 0x4a0606, { emissive: 0x9c0a0a, emissiveIntensity: 0.6, roughness: 0.15 }),
    glow: mat('EngineGlow', 0xbfe6ff, { emissive: 0x4fb4ff, emissiveIntensity: 1.6 }),
    decal: mat('Decal', 0xffffff, { map: stencilSheet(THREE), transparent: true, alphaTest: 0.25, roughness: 0.6 }),
  };
  const root = new THREE.Group();
  root.name = 'RSIMantis';
  const { soup, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const both = (build, parent = root) => {
    for (const s of [1, -1]) { const g = new THREE.Group(); g.scale.x = s; parent.add(g); build(g, s); }
  };

  /**
   * Faceted solid with chamfered edges. verts: {name: [x, y, z]}, faces: [[name…, material?]…] in any winding.
   * mirror: only the port half is given, points at x = 0 are shared. inside: seen from within.
   */
  const poly = (verts, faces, material, { bevel = 0.05, mirror = false, parent = root, name, inside = false, crease = 40 } = {}) => {
    const P = { ...verts };
    let F = faces.map((f) => (typeof f.at(-1) === 'string' ? { v: [...f], m: material } : { v: f.slice(0, -1), m: f.at(-1) }));
    if (mirror) {
      const twin = (n) => (Math.abs(P[n][0]) < 1e-6 ? n : `${n}'`);
      for (const n of Object.keys(verts)) if (Math.abs(P[n][0]) >= 1e-6) P[`${n}'`] = [-P[n][0], P[n][1], P[n][2]];
      F = [...F, ...F.map((f) => ({ v: f.v.map(twin).reverse(), m: f.m }))];
    }
    F.forEach((f) => { f.v = f.v.filter((n, i) => f.v[(i + 1) % f.v.length] !== n); });
    // One winding for all, then outward.
    const seen = new Set();
    for (let s = 0; s < F.length; s++) {
      if (seen.has(s)) continue;
      const queue = [s]; seen.add(s);
      while (queue.length) {
        const a = F[queue.pop()].v;
        for (let i = 0; i < F.length; i++) {
          if (seen.has(i)) continue;
          const b = F[i].v;
          for (let j = 0; j < a.length && !seen.has(i); j++) {
            const p = a[j], q = a[(j + 1) % a.length], k = b.indexOf(p);
            if (k < 0) continue;
            if (b[(k + 1) % b.length] === q) { b.reverse(); seen.add(i); queue.push(i); } else if (b[(k + b.length - 1) % b.length] === q) { seen.add(i); queue.push(i); }
          }
        }
      }
    }
    const names = Object.keys(P), mid = names.reduce((s, n) => add(s, P[n], 1 / names.length), [0, 0, 0]);
    let volume = 0;
    for (const { v } of F) for (let i = 1; i + 1 < v.length; i++) volume += dot(sub(P[v[0]], mid), cross(sub(P[v[i]], mid), sub(P[v[i + 1]], mid)));
    if (volume < 0 !== inside) F.forEach((f) => f.v.reverse());
    for (const f of F) {
      let n = [0, 0, 0];
      f.v.forEach((p, i) => { n = add(n, cross(sub(P[p], P[f.v[0]]), sub(P[f.v[(i + 1) % f.v.length]], P[f.v[0]]))); });
      f.n = unit(n);
    }
    const edge = new Map(), reach = {};
    F.forEach((f, i) => f.v.forEach((p, j) => {
      const q = f.v[(j + 1) % f.v.length], l = len(sub(P[p], P[q]));
      edge.set(`${p}|${q}`, i);
      reach[p] = Math.min(reach[p] ?? 9, l); reach[q] = Math.min(reach[q] ?? 9, l);
    }));
    const width = (p, q) => {
      const a = edge.get(`${p}|${q}`), b = edge.get(`${q}|${p}`);
      if (a === undefined || b === undefined || dot(F[a].n, F[b].n) > 0.9985) return 0;
      return Math.min(bevel, 0.28 * Math.min(reach[p], reach[q]));
    };
    const out = new Map(), put = (m, ...t) => { if (!out.has(m)) out.set(m, []); out.get(m).push(...t); };
    for (const f of F) {
      f.c = {};
      f.v.forEach((p, j) => {
        const a = f.v[(j + f.v.length - 1) % f.v.length], b = f.v[(j + 1) % f.v.length];
        const n1 = unit(cross(f.n, sub(P[p], P[a]))), n2 = unit(cross(f.n, sub(P[b], P[p])));
        const d1 = width(a, p), d2 = width(p, b), c = dot(n1, n2), k = 1 - c * c;
        f.c[p] = k < 0.02 ? add(P[p], n1, Math.max(d1, d2)) : add(add(P[p], n1, (d1 - c * d2) / k), n2, (d2 - c * d1) / k);
      });
      const u = unit(sub(P[f.v[1]], P[f.v[0]])), w = cross(f.n, u), pts = f.v.map((p) => f.c[p]);
      for (const t of THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(dot(p, u), dot(p, w))), [])) {
        const [a, b, c] = t.map((i) => pts[i]);
        put(f.m, dot(cross(sub(b, a), sub(c, a)), f.n) < 0 ? [a, c, b] : [a, b, c]);
      }
    }
    const turned = (t, n) => (dot(cross(sub(t[1], t[0]), sub(t[2], t[0])), n) < 0 ? [t[0], t[2], t[1]] : t);
    for (const [key, i] of edge) {
      const [p, q] = key.split('|'), j = edge.get(`${q}|${p}`);
      if (j === undefined || j < i) continue;
      const A = F[i].c, B = F[j].c, n = add(F[i].n, F[j].n);
      put(F[i].m, turned([A[q], A[p], B[p]], n), turned([A[q], B[p], B[q]], n));
    }
    for (const p of names) {
      const ring = F.filter((f) => f.v.includes(p));
      if (ring.length < 3) continue;
      const order = [ring[0]];
      for (let guard = 0; guard < ring.length; guard++) {
        const f = order.at(-1), a = f.v[(f.v.indexOf(p) + f.v.length - 1) % f.v.length], next = F[edge.get(`${p}|${a}`)];
        if (!next || next === ring[0]) break;
        order.push(next);
      }
      if (order.length !== ring.length) continue;
      const n = ring.reduce((s, f) => add(s, f.n), [0, 0, 0]), pts = order.map((f) => f.c[p]), m = pts.reduce((s, q) => add(s, q, 1 / pts.length), [0, 0, 0]);
      pts.forEach((q, i) => put(ring[0].m, turned([m, q, pts[(i + 1) % pts.length]], n)));
    }
    return [...out].map(([m, tris]) => soup(tris, m, name, parent, crease));
  };
  /** Solid through sections of the same number of points: [[x, y, z]…]. half: open at x = 0, mirrored. mats: one a strip. */
  const hull = (sections, material, { half = false, caps = [true, true], mats = [], ...options } = {}) => {
    const verts = {}, faces = [], n = sections[0].length;
    sections.forEach((s, i) => s.forEach((p, j) => { verts[`${i}_${j}`] = p; }));
    for (let i = 0; i + 1 < sections.length; i++) for (let j = 0; j < (half ? n - 1 : n); j++) { const k = (j + 1) % n; faces.push([`${i}_${j}`, `${i}_${k}`, `${i + 1}_${k}`, `${i + 1}_${j}`, mats[j]?.[i] ?? mats[j] ?? material].map((x) => (Array.isArray(x) ? material : x))); }
    if (caps[0]) faces.push(sections[0].map((_, j) => `0_${j}`));
    if (caps[1]) faces.push(sections[0].map((_, j) => `${sections.length - 1}_${j}`));
    return poly(verts, faces, material, { mirror: half, ...options });
  };
  const sec = (z, ...p) => p.map(([x, y, zz]) => [x, y, zz ?? z]);
  /** Plate from its upper corners; lower corners are straight below, `t` down. */
  const plate = (top, t, material, options = {}) => {
    const verts = {}, n = top.length;
    top.forEach((p, i) => { verts[`t${i}`] = p; verts[`b${i}`] = [p[0], p[1] - t, p[2]]; });
    const faces = [top.map((_, i) => `t${i}`), top.map((_, i) => `b${i}`)];
    for (let i = 0; i < n; i++) if (!options.mirror || top[i][0] > 1e-6 || top[(i + 1) % n][0] > 1e-6) faces.push([`t${i}`, `t${(i + 1) % n}`, `b${(i + 1) % n}`, `b${i}`]);
    return poly(verts, faces, material, options);
  };

  // Things laid on the skin: points found by casting a ray at what is already built.
  const ray = new THREE.Raycaster();
  // Marks stay with the hull: never on the gear or its doors, which move away from them.
  const onGear = (o) => { for (; o; o = o.parent) if (/^(Gear|Foot)/.test(o.name)) return true; return false; };
  const hit = (from, dir) => {
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...dir));
    const h = ray.intersectObject(root, true).find((i) => i.object.material !== M.glass && i.object.material !== M.clear && !onGear(i.object));
    return h && { p: h.point.toArray(), n: h.face.normal.clone().transformDirection(h.object.matrixWorld).toArray() };
  };
  const SIDES = { up: [[0, -1, 0], (a, b) => [b, 9, a]], down: [[0, 1, 0], (a, b) => [b, -9, a]], port: [[-1, 0, 0], (a, b) => [12, b, a]] };
  /** Flat strip of width w along [z, x] (or [z, y] on the side) points, drawn on both sides of the ship. */
  const strip = (side, points, w, material, lift = 0.008, cover = false) => {
    root.updateMatrixWorld(true);
    const [dir, at] = SIDES[side], tris = [];
    const put = (a, b) => { const h = hit(at(a, b), dir); return h && add(h.p, dir, -lift); };
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 0.9));
      const o = [(-(b[1] - a[1]) / l) * (w / 2), ((b[0] - a[0]) / l) * (w / 2)], e = [((b[0] - a[0]) / l) * w * 0.4, ((b[1] - a[1]) / l) * w * 0.4];
      const q = (t, s) => { const k = t === 0 && i ? -1 : t === 1 && i + 2 < points.length ? 1 : 0; return put(a[0] + (b[0] - a[0]) * t + o[0] * s + e[0] * k, a[1] + (b[1] - a[1]) * t + o[1] * s + e[1] * k); };
      for (let k = 0; k < n; k++) {
        const [c, d, f, g] = [q(k / n, 1), q(k / n, -1), q((k + 1) / n, -1), q((k + 1) / n, 1)];
        if (!c || !d || !f || !g || Math.max(...[d, f, g].map((v) => Math.abs(dot(sub(v, c), dir)))) > 0.8) continue;
        for (const t of [[c, d, f], [c, f, g]]) tris.push(dot(cross(sub(t[1], t[0]), sub(t[2], t[0])), dir) > 0 ? [t[0], t[2], t[1]] : t);
      }
    }
    if (!tris.length) return;
    // On the doors of the enforcement device the marks move with them.
    if (cover) for (const n of ['QED_Cover_R', 'QED_Cover_L']) soup(tris.map((t) => t.map(([x, y, z]) => [x - 2.6, y - 1.0, z + 2.1])), material, null, root.getObjectByName(n));
    else soup([...tris, ...tris.map((t) => t.map(([x, y, z]) => [-x, y, z]).reverse())], material);
  };
  /** Box lying on the skin at [z, x], turned with it; both sides. */
  const lay = (side, z, x, w, h, l, material, sink = 0.3, yaw = 0) => {
    root.updateMatrixWorld(true);
    const [dir, at] = SIDES[side], r = hit(at(z, x), dir);
    if (!r) return;
    const y = new THREE.Vector3(...r.n), f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), X = new THREE.Vector3().crossVectors(y, f).normalize(), Z = new THREE.Vector3().crossVectors(X, y);
    both((g, s) => {
      if (s < 0 && Math.abs(x) < 1e-6) return;
      const m = box(w, h, l, 0, 0, 0, material, { parent: g, bevel: 0.03 });
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, y, Z)); m.position.set(...add(r.p, r.n, h * (0.5 - sink)));
    });
  };
  /** Light strip in its dark tray. */
  const beacon = (side, a, b) => {
    const mx = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
    lay(side, ...mx, 0.2, 0.06, l + 0.3, M.black, 0.3, yaw);
    const k = 0.27; for (const e of [-1, 1]) lay(side, mx[0] + (b[0] - a[0]) * k * e, mx[1] + (b[1] - a[1]) * k * e, 0.055, 0.06, l * 0.46, M.cyan, 0.1, yaw);
  };
  const decals = [];
  const decal = (name, side, z, x, right, width) => {
    root.updateMatrixWorld(true);
    const [dir, at] = SIDES[side], [, X, Y, w, h] = STENCILS[name];
    for (const s of [1, -1]) {
      const q = hit(at(z, x), dir); if (!q) return;
      const n = new THREE.Vector3(q.n[0] * s, q.n[1], q.n[2]), c = new THREE.Vector3(q.p[0] * s, q.p[1], q.p[2]).addScaledVector(n, 0.012);
      const r = new THREE.Vector3(...(typeof right === 'function' ? right(s) : right)); r.addScaledVector(n, -r.dot(n)).normalize();
      const u = new THREE.Vector3().crossVectors(n, r), W = width / 2, H = (W * h) / w, p = (a, b) => c.clone().addScaledVector(r, a * W).addScaledVector(u, b * H).toArray();
      soup([[p(-1, -1), p(1, -1), p(1, 1)], [p(-1, -1), p(1, 1), p(-1, 1)]], M.decal);
      decals.push({ c, r, u, n, W, H, x: X, y: Y, w, h });
    }
  };
  const decalUV = (p) => {
    const v = new THREE.Vector3(); let best = [0, 0], off = Infinity;
    for (const d of decals) {
      v.set(...p).sub(d.c);
      const a = v.dot(d.r) / d.W, b = v.dot(d.u) / d.H, o = Math.abs(v.dot(d.n));
      if (Math.abs(a) > 1.01 || Math.abs(b) > 1.01 || o > off) continue;
      off = o; best = [(d.x + ((a + 1) / 2) * d.w) / 256, 1 - (d.y + ((1 - b) / 2) * d.h) / 256];
    }
    return best;
  };

  // MARK: Cabin, open in front for the canopy.
  {
    const W = M.white, D = M.dark;
    hull([
      sec(10.5, [0, 1.86], [1.42, 1.9], [1.66, 1.84], [2.62, 0.95, 11.5], [2.95, -0.25, 10.1], [2.4, -1.02, 10.6], [0, -1.06, 10.6]),
      sec(9.3, [0, 1.95], [1.42, 1.98], [1.8, 1.84], [2.68, 1.05, 9.4], [3.0, -0.2, 9.6], [2.55, -1.05, 9.4], [0, -1.2]),
      sec(2.4, [0, 2.0], [1.42, 2.0], [1.75, 1.85], [2.3, 1.3], [2.6, 0], [2.5, -1.05], [0, -1.2]),
    ], D, { half: true, caps: [false, true], mats: [D, [W, D], [W, D], [W, D], [W, D], D], bevel: 0.06 });
    // Rim around the canopy.
    const rim = [[1.42, 1.93, 10.52], [1.68, 1.86, 10.52], [2.64, 0.95, 11.52], [2.97, -0.25, 10.12], [2.42, -1.02, 10.62]];
    both((g) => {
      for (let i = 0; i + 1 < rim.length; i++) { bar(rim[i], rim[i + 1], 0.13, 0.13, i < 3 ? W : M.metal, { parent: g, bevel: 0.03 }); const k = (p) => [p[0] * 0.955, p[1] - 0.02, p[2] + 0.04]; bar(k(rim[i]), k(rim[i + 1]), 0.1, 0.12, M.black, { parent: g }); }
      poly({ a: [2.99, -0.26, 10.06], b: [2.66, 0.1, 10.55], c: [2.42, -1.0, 10.62], d: [2.62, -1.02, 9.9], e: [2.9, -0.26, 10.0], f: [2.5, 0.0, 10.3], g: [2.3, -0.95, 10.4], h: [2.5, -1.0, 9.8] }, [['a', 'b', 'c', 'd'], ['e', 'f', 'g', 'h'], ['a', 'b', 'f', 'e'], ['b', 'c', 'g', 'f'], ['c', 'd', 'h', 'g'], ['d', 'a', 'e', 'h']], W, { parent: g, bevel: 0.02 });
    });
    both((g) => plate([[1.4, 2.0, 9.3], [2.02, 1.93, 9.32], [1.72, 2.02, 8.5], [1.42, 2.03, 8.5]], 0.1, W, { parent: g, bevel: 0.02 }));
    // White plate on the back, its raised front edge over the dome.
    const top = { a0: [0, 2.62, 6.95], a1: [0.5, 2.62, 6.95], a2: [1.0, 2.68, 7.5], a3: [1.32, 2.66, 7.55], a4: [2.05, 1.92, 9.45], a5: [2.15, 1.86, 9.2], c1: [2.16, 1.98, 2.5], c2: [1.72, 2.08, 2.72], c3: [0.95, 2.2, 2.4], c4: [0.75, 2.2, 3.05], c5: [0.5, 2.24, 4.05], c6: [0, 2.25, 4.05], m1: [1.28, 2.6, 6.9] };
    const verts = { ...top }; for (const [n, p] of Object.entries(top)) verts[`${n}_`] = [p[0], n === 'm1' ? 1.7 : Math.max(1.72, p[1] - 0.14), p[2]];
    const ring = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
    const faces = [['a0', 'a1', 'm1', 'c3', 'c4', 'c5', 'c6'], ['a1', 'a2', 'a3', 'm1'], ['a3', 'a4', 'a5', 'c1', 'c2', 'c3', 'm1'], ring.map((n) => `${n}_`)];
    ring.slice(0, -1).forEach((n, i) => faces.push([n, ring[i + 1], `${ring[i + 1]}_`, `${n}_`]));
    delete verts.m1_;
    poly(verts, faces, W, { mirror: true, bevel: 0.045 });
    // Dome over the seat.
    const o = [[0, 1.6, 11.42], [0.6, 1.6, 11.42], [1.24, 1.9, 10.15], [1.4, 1.95, 9.35], [0.98, 2.02, 8.9], [0.95, 2.05, 8.05], [0.62, 2.05, 7.82], [0.42, 2.05, 7.82], [0.2, 2.05, 8.02], [0, 2.05, 8.02]];
    const v = {}; o.forEach((p, i) => { v[`u${i}`] = [p[0], p[1] + 0.12, p[2]]; v[`d${i}`] = [p[0] * 0.97, p[1] - 0.03, p[2] - (p[2] > 11 ? 0.06 : 0)]; });
    Object.assign(v, { p0: [0, 2.28, 9.95], p1: [0.5, 2.28, 9.9], p2: [0.72, 2.4, 9.05], p3: [0.6, 2.42, 8.1], p4: [0, 2.42, 8.1] });
    const f = [['u0', 'u1', 'p1', 'p0'], ['u1', 'u2', 'p1'], ['u2', 'u3', 'p2', 'p1'], ['u3', 'u4', 'p2'], ['u4', 'u5', 'p3', 'p2'], ['u5', 'u6', 'u7', 'u8', 'p3'], ['u8', 'u9', 'p4', 'p3'], ['p0', 'p1', 'p2', 'p3', 'p4'], o.map((_, i) => `d${i}`)];
    for (let i = 0; i < 9; i++) f.push([`u${i}`, `u${i + 1}`, `d${i + 1}`, `d${i}`]);
    poly(v, f, W, { mirror: true, bevel: 0.04 });
    slab([[10.38, 2.17], [10.32, 2.23], [9.9, 2.31], [9.9, 2.25]], -0.21, 0.21, M.pale, { bevel: 0.01 });
    slab([[11.44, 1.52], [11.44, 1.6], [10.6, 1.86], [10.4, 1.8], [10.7, 1.55]], -0.72, 0.72, M.black, { bevel: 0.03 }); // canopy header under the dome
    box(0.72, 0.1, 0.72, 0, 2.0, 7.4, M.metal, { bevel: 0.03 });
    both((g) => { box(0.32, 0.14, 0.9, 1.28, 2.0, 8.4, M.dark, { parent: g, turn: [0, 0.35, -0.3], bevel: 0.04 }); box(0.22, 0.05, 0.3, 1.15, 2.07, 8.75, M.metal, { parent: g, turn: [0, 0.6, -0.25] }); });
  }

  // MARK: Canopy: a long visor, two side panes each side, open floor lip.
  {
    const G1 = [1.0, 0.95, 14.86], G2 = [1.52, 1.8, 10.6], G3 = [2.55, 0.95, 11.5], G4 = [2.32, -1.0, 10.7], G5 = [0.62, -1.02, 13.12], G6 = [1.15, -1.02, 12.35];
    const m = ([x, y, z]) => [-x, y, z];
    soup([[G1, G2, m(G2)], [G1, m(G2), m(G1)]], M.glass); soup([[G5, G1, m(G1)], [G5, m(G1), m(G5)]], M.clear);
    both((g) => {
      soup([[G1, G3, G2]], M.glass, null, g, 5); soup([[G1, G5, G6], [G1, G6, G3], [G6, G4, G3], [G3, G4, [2.9, -0.25, 10.12]]], M.clear, null, g, 5);
      bar(G1, G2, 0.17, 0.09, M.black, { parent: g }); bar(G1, G3, 0.045, 0.045, M.black, { parent: g });
      // Thin sight lines etched in the panes.
      bar([1.32, 1.42, 11.9], [1.6, 1.55, 11.0], 0.012, 0.012, M.pale, { parent: g }); bar([1.6, 1.55, 11.0], [2.2, 1.1, 11.45], 0.012, 0.012, M.pale, { parent: g });
      bar([0.8, 1.0, 14.5], [1.18, 1.62, 11.4], 0.014, 0.014, M.pale, { parent: g });
    });
    bar(m(G1), G1, 0.09, 0.09, M.black); bar([-0.85, 1.0, 14.5], [0.85, 1.0, 14.5], 0.014, 0.014, M.pale);
    bar([-1.25, 0.72, 11.4], [1.25, 0.72, 11.4], 0.035, 0.05, M.black); // head-up bar
    // Chin: dark lip, white band, keel.
    const lip = [[0, 13.28], [0.66, 13.24], [1.22, 12.36], [2.42, 10.62], [2.72, 9.3]];
    const at = (k, dz, y) => lip.map(([x, z]) => [x * k, y, z - dz]);
    const layer = (k0, d0, y0, k1, d1, y1, material, bevel = 0.02) => hull([[...at(k0, d0, y0), [0, y0, 9.2]], [...at(k1, d1, y1), [0, y1, 9.2]]], material, { half: true, bevel });
    layer(1.0, 0, -1.02, 0.99, 0.06, -1.13, M.dark, 0.03); layer(0.9, 0.35, -1.13, 0.9, 0.4, -1.26, M.black); layer(0.96, 0.5, -1.26, 0.93, 0.66, -1.38, M.white, 0.03); layer(0.86, 0.8, -1.38, 0.84, 0.9, -1.48, M.black); layer(0.88, 0.95, -1.48, 0.8, 1.35, -1.7, M.belly, 0.04);
    both((g) => { for (let i = 0; i < 3; i++) bar([0.72 + i * 0.03, -1.17 - i * 0.03, 12.8], [1.98 + i * 0.03, -1.17 - i * 0.03, 10.85], 0.02, 0.012, M.orange, { parent: g }); });
    // Sensor block under the chin.
    box(0.62, 0.3, 1.0, 0, -1.82, 11.0, M.dark, { bevel: 0.05 }); box(0.66, 0.16, 0.5, 0, -1.7, 11.75, M.metal, { bevel: 0.04 }); box(0.28, 0.14, 0.62, 0, -2.0, 11.1, M.black); for (const x of [-0.2, 0.2]) { box(0.09, 0.22, 0.3, x, -1.98, 11.4, M.metal); } box(0.2, 0.05, 0.16, 0, -2.07, 11.25, M.steel);
    slab([[10.5, -1.7], [10.5, -1.92], [8.0, -2.06], [7.9, -1.9]], -0.42, 0.42, M.belly, { bevel: 0.05 });
  }

  // MARK: Belly, with the opening of the lift.
  const HOLE = { x: 0.99, z0: 1.68, z1: 3.68 };
  {
    const B = M.belly, D = M.dark;
    hull([
      sec(10.4, [2.42, -1.05], [1.95, -1.5], [1.75, -1.7], [0, -1.7]), sec(7.8, [2.62, -1.0], [2.5, -1.3], [1.87, -2.02], [0, -2.02]), sec(HOLE.z1, [2.62, -1.0], [2.5, -1.3], [1.87, -2.02], [0, -2.02]),
    ].map((s) => [[0, s[0][1], s[0][2]], ...s]), B, { half: true, bevel: 0.015, mats: [B, [D, B], [D, B], B] });
    both((g) => {
      hull([HOLE.z1, HOLE.z0].map((z) => sec(z, [2.62, -1.0], [2.5, -1.3], [1.87, -2.02], [HOLE.x, -2.02], [HOLE.x, -1.0])), B, { parent: g, bevel: 0.01 });
      // Frame of the tub around the lift.
      hull([sec(7.55, [0, -2.02], [0.55, -2.02], [0.42, -2.2], [0, -2.2]), sec(6.2, [0.9, -2.02], [1.42, -2.02], [1.3, -2.2], [0.9, -2.2]), sec(1.15, [0.99, -2.02], [1.42, -2.02], [1.3, -2.2], [0.99, -2.2])], B, { parent: g, bevel: 0.03 });
    });
    hull([HOLE.z0, 0.7].map((z) => sec(z, [0, -1.0], [2.62, -1.0], [2.5, -1.3], [1.87, -2.02], [0, -2.02])), B, { half: true, bevel: 0.01 });
    plate([[0, 0, 7.15], [0.4, 0, 7.15], [0.93, 0, 6.05], [0.99, 0, 3.7], [0, 0, 3.7]].map(([x, , z]) => [x, -2.0, z]), 0.24, B, { mirror: true, bevel: 0.03 });
    plate([[0, -2.0, 1.66], [0.99, -2.0, 1.66], [0.99, -2.0, 1.15], [0, -2.0, 1.15]], 0.24, B, { mirror: true, bevel: 0.03 });
    box(0.16, 0.03, 0.3, 0, -2.25, 1.35, M.black); box(0.05, 0.04, 0.16, 0, -2.26, 6.85, M.steel); box(0.05, 0.045, 0.05, 0, -2.26, 6.95, M.ember);
    // Twin bulges behind the lift and the channel between them.
    both((g) => hull([sec(1.05, [2.35, -0.9], [2.3, -1.6], [2.05, -1.85], [1.45, -1.85], [1.3, -1.6], [1.3, -0.9]), sec(-0.25, [2.75, -0.7], [2.55, -1.75], [2.3, -2.5], [1.4, -2.5], [0.88, -1.75], [0.88, -0.7]), sec(-4.3, [3.1, -0.1], [3.0, -0.6], [2.4, -1.3], [1.3, -1.3], [0.88, -0.85], [0.88, -0.1]), sec(-6.75, [1.5, -0.1], [1.48, -0.3], [1.4, -0.5], [0.95, -0.5], [0.8, -0.45], [0.8, -0.1])], D, { parent: g, bevel: 0.08 }));
    slab([[1.0, -1.0], [1.0, -1.85], [-0.2, -1.35], [-1.0, -1.45], [-6.8, -0.42], [-6.8, 0], [0, 0]], -0.95, 0.95, B, { bevel: 0.05 });
    lathe([[0, 0.05], [0.07, 0.04], [0.09, 0]], 0, -1.6, 0.45, M.lamp, 'y', { segments: 10 });
  }

  // MARK: Dark shoulders between the cabin and the wings.
  both((g) => {
    const D = M.dark, p = { parent: g };
    hull([
      sec(9.0, [2.12, 1.86], [4.35, 0.98, 7.85], [4.42, 0.72, 7.95], [4.35, 0.4, 7.85], [2.5, 0.95, 8.9], [2.2, 1.5, 9.22]),
      sec(2.4, [2.12, 1.96], [4.4, 1.05], [4.5, 0.8], [4.4, 0.3], [2.4, 0.3], [2.1, 1.5]),
      sec(0.35, [2.6, 1.68], [4.3, 1.08], [4.34, 0.8], [4.25, 0.2], [2.55, 0.2], [2.5, 1.35]),
      sec(-0.7, [2.85, 1.5], [3.86, 1.16], [3.88, 0.9], [3.8, 0.2], [2.7, 0.2], [2.8, 1.3]),
      sec(-2.0, [2.88, 1.32], [3.31, 1.2], [3.32, 1.0], [3.28, 0.3], [2.75, 0.25], [2.85, 1.15]),
      sec(-4.0, [2.9, 1.15], [3.14, 1.08], [3.15, 0.95], [3.1, 0.35], [2.8, 0.3], [2.85, 1.0]),
    ], D, { ...p, bevel: 0.07, mats: [D, D, D, D, D, M.metal] });
    // Lower box and the slotted intake over it.
    hull([sec(9.7, [2.72, 0.85], [4.2, 0.35, 8.65], [4.3, -0.42, 8.75], [3.0, -0.38, 9.85]), sec(6.0, [2.5, 1.0], [4.4, 0.5], [4.4, -0.6], [2.6, -0.6]), sec(-2.5, [2.6, 0.8], [4.0, 0.4], [4.0, -0.3], [2.6, -0.3])], D, { ...p, bevel: 0.07 });
    const a = [2.62, 1.18, 9.17], b = [4.22, 0.62, 8.07], d = sub(b, a);
    { const n = unit(cross(d, [0, 1, 0])), out = n[2] < 0 ? n.map((v) => -v) : n, e = unit(d);
      const quad = (t0, t1, h, lift, material, lean = 0) => { const q = (t, y) => add(add(add(a, d, t), [0, y, 0]), out, lift), c = [q(t0, -h), q(t1, -h), q(t1 + lean, h), q(t0 + lean, h)]; const f = [[c[0], c[1], c[2]], [c[0], c[2], c[3]]]; soup(dot(cross(sub(c[1], c[0]), sub(c[2], c[0])), out) < 0 ? f.map((t) => [t[0], t[2], t[1]]) : f, material, null, g); };
      bar(add(add(a, d, 0.0), e, 0.02), add(a, d, 1.0), 0.16, 0.34, M.dark, { ...p, bevel: 0.03 });
      for (let i = 0; i < 8; i++) quad(0.07 + i * 0.11, 0.145 + i * 0.11, 0.095, 0.086, M.black, -0.015);
    }
    // Joint between shoulder and wing, seen from the front.
    box(0.4, 0.5, 3.0, 4.25, -0.55, 7.0, M.metal, p); hull([sec(9.35, [3.05, -0.4], [3.95, -0.45, 8.95], [3.9, -0.72, 8.95], [3.2, -0.95]), sec(8.4, [3.05, -0.4], [4.0, -0.45], [3.9, -0.72], [3.2, -0.95])], M.white, { ...p, bevel: 0.03 });
  });

  // MARK: Wings
  const WING_V = {
    NT: [4.22, -0.08, 10.4], NB: [4.35, -0.42, 10.42], C1: [8.42, -0.85, 6.25], C2: [8.52, -0.9, 2.75], C3: [8.08, -0.62, 1.35], C4: [7.02, -0.05, -0.02], C5: [5.95, 0.3, -1.25],
    I1: [4.4, 0.86, 7.62], I3: [4.3, 0.95, 0.3], I4: [3.35, 1.2, -2.0], I5: [3.25, 1.14, -3.4], S1: [7.95, 0.04, 4.9], S2: [8.02, 0.02, 2.6], S3: [7.88, 0.1, 1.2], S4: [6.93, 0.45, 0], S5: [5.92, 0.72, -1.2], W1: [4.35, 1.03, -3.0], W1b: [4.35, 0.42, -3.0], I5b: [3.3, 0.45, -3.4],
    B1: [5.35, -2.15, 7.05], B2: [5.2, -2.15, 1.5], L1: [7.75, -1.7, 5.25], L2: [7.75, -1.72, 3.5],
    K0: [5.05, -1.92, 1.3], K1: [6.72, -1.48, 1.5], K2: [7.05, -0.9, 1.08], K3: [5.8, -0.05, -0.85], K4: [4.35, 0.12, -1.2], K5: [4.35, -1.8, 1.25], Q0: [4.95, -1.7, 2.1], Q1: [6.45, -1.32, 2.35], Q2: [6.75, -0.85, 1.95], Q3: [5.7, -0.12, 0.35], Q4: [4.35, 0.0, 0.3], Q5: [4.35, -1.6, 2.1],
  };
  const facetY = (x, z) => -0.08 - 0.53 * (x - 4.22) - 0.367 * (z - 10.4); // front upper facet
  both((g) => {
    const W = M.white, D = M.dark, p = { parent: g };
    poly(WING_V, [
      ['NT', 'I1', 'S1', 'C1'], ['NT', 'C1', 'NB'], ['NB', 'C1', 'L1', 'B1'], ['C1', 'C2', 'L2', 'L1'], ['B1', 'L1', 'L2', 'B2'],
      ['I1', 'I3', 'S2', 'S1'], ['I3', 'S5', 'S4', 'S3', 'S2'], ['I3', 'I4', 'I5', 'W1', 'S5'],
      ['S1', 'S2', 'C2', 'C1'], ['S2', 'S3', 'C3', 'C2'], ['S3', 'S4', 'C4', 'C3'], ['S4', 'S5', 'C5', 'C4'], ['S5', 'W1', 'W1b', 'C5'], ['W1', 'I5', 'I5b', 'W1b'],
      ['L2', 'K1', 'K0', 'B2'], ['C2', 'K2', 'K1', 'L2'], ['C2', 'C3', 'K2'], ['C3', 'C4', 'K3', 'K2'], ['C4', 'C5', 'K3'], ['B2', 'K0', 'K5'], ['C5', 'W1b', 'I5b', 'K4', 'K3', D],
      ['K0', 'K1', 'Q1', 'Q0', D], ['K1', 'K2', 'Q2', 'Q1', D], ['K2', 'K3', 'Q3', 'Q2', D], ['K3', 'K4', 'Q4', 'Q3', D], ['K5', 'K0', 'Q0', 'Q5', D], ['Q0', 'Q1', 'Q2', 'Q3', 'Q4', 'Q5', M.metal],
      ['NT', 'NB', 'B1', 'B2', 'K5', 'Q5', 'Q4', 'K4', 'I5b', 'I5', 'I4', 'I3', 'I1', D],
    ], W, { ...p, bevel: 0.07 });
    // Ribs of the intake.
    for (let i = 0; i < 9; i++) { const t = i / 8; bar([4.4, -1.45 + t * 1.35, 1.95 - t * 1.65], [6.25 - Math.abs(t - 0.35) * 0.9, -1.3 + t * 1.15, 2.05 - t * 1.6], 0.05, 0.22, M.pale, p); }
    // Raised inner plate, lifted along its inner edge.
    const T = { t1: [4.42, 1.2, 7.65], t2: [3.75, 1.86, 6.92], t3: [3.72, 1.98, 2.9], t4: [4.42, 1.2, 0.42], a: [4.52, 1.44, 6.95], b: [4.5, 1.42, 0.95], t5: [4.78, 1.14, 0.75], t6: [7.35, 0.55, 3.65], t7: [7.65, 0.5, 4.2], t8: [7.62, 0.54, 4.8] };
    const V = { ...T }; const ring = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];
    for (const n of ring) V[`${n}_`] = [T[n][0] + (n === 't2' || n === 't3' ? 0.06 : 0), T[n][1] - 0.17, T[n][2]];
    for (const n of ring) V[`${n}u`] = [5.4 + (T[n][0] - 5.4) * 0.93, T[n][1] - (n === 't2' || n === 't3' ? 0.95 : n === 't1' || n === 't8' ? 0.34 : 0.55), 4 + (T[n][2] - 4) * 0.95];
    const F = [['t1', 'a', 't8'], ['a', 'b', 't5', 't6', 't7', 't8'], ['t1', 't2', 'a'], ['t2', 't3', 'b', 'a'], ['t3', 't4', 'b'], ['t4', 't5', 'b'], ring.map((n) => `${n}u`)];
    ring.forEach((n, i) => { const q = ring[(i + 1) % 8]; F.push([n, q, `${q}_`, `${n}_`], [`${n}_`, `${q}_`, `${q}u`, `${n}u`, D]); });
    poly(V, F, W, { ...p, bevel: 0.045 });
    // Dark cheek with the retro thruster behind its window.
    const cheek = [[10.02, 4.42], [8.66, 5.5], [6.7, 5.82], [7.65, 4.5], [8.2, 4.24], [9.85, 4.24]].map(([z, x]) => [x, facetY(x, z) + 0.03, z]);
    plate(cheek, 0.1, D, { ...p, bevel: 0.02 });
    const win = [[9.25, 4.72], [8.72, 5.2], [7.4, 5.38], [7.62, 4.95], [8.9, 4.66]].map(([z, x]) => [x, facetY(x, z) + 0.05, z]);
    plate(win.map(([x, y, z]) => [5 + (x - 5) * 1.14, y - 0.005, 8.3 + (z - 8.3) * 1.08]), 0.05, M.metal, { ...p, bevel: 0.01 }); plate(win, 0.05, M.black, { ...p, bevel: 0.01 });
    { const c = [4.98, facetY(4.98, 8.2) + 0.03, 8.2]; for (let i = 0; i < 3; i++) box(0.38, 0.05, 0.05, c[0] - 0.03, facetY(4.95, 8.85 - i * 0.12) + 0.05, 8.85 - i * 0.12, M.metal, { ...p, turn: [0.35, 0, -0.45] }); cylinder(0.1, 0.55, c[0], c[1] + 0.02, 7.95, M.steel, 'z', { ...p, segments: 12 }); cylinder(0.075, 0.03, c[0], c[1] + 0.02, 8.24, M.lamp, 'z', { ...p, segments: 12 }); }
    bar([4.28, facetY(4.28, 9.9) + 0.03, 9.9], [4.62, facetY(4.62, 7.75) + 0.05, 7.6], 0.09, 0.05, M.pale, p);
    // Headlight on the corner of the plate.
    { const c = [6.95, 0.72, 5.42], dir = unit([0.72, -0.2, -0.72]); const e = (k, y = 0) => add(add(c, dir, k), [0, y, 0]);
      bar(e(-0.68, 0.02), e(0.62, 0.0), 0.3, 0.12, M.metal, { ...p, bevel: 0.03 }); for (let i = 0; i < 3; i++) bar(add(e(-0.52 + i * 0.36, 0.03), [0.07, 0.0, 0.07]), add(e(-0.22 + i * 0.36, 0.01), [0.07, 0, 0.07]), 0.2, 0.1, M.lamp, p); }
    // Antenna at the tip.
    slab([[6.75, -0.64], [6.65, -0.56], [6.0, -0.44], [5.8, -0.56], [5.95, -0.9], [6.3, -0.88]], 8.12, 8.38, M.black, { ...p, bevel: 0.03 }); cylinder(0.035, 1.2, 8.33, -0.7, 6.9, M.metal, 'z', { ...p, segments: 8 }); cylinder(0.014, 1.5, 8.33, -0.7, 7.85, M.steel, 'z', { ...p, segments: 6 });
    box(0.03, 0.05, 0.14, 8.36, -0.3, 3.5, M.cyan, p);
    for (const [y, m] of [[-2.17, M.metal], [-2.19, M.white]]) slab([[6.0, y], [5.6, y - 0.05], [3.7, y - 0.05], [3.4, y]], 5.42, 5.55, m, { ...p, bevel: 0.01 }); // skid strip
  });

  // MARK: Booms: white outside, dark inside
  both((g) => {
    const W = M.white, D = M.dark, p = { parent: g };
    poly({
      b1: [5.88, 0.7, -1.25], b2: [4.33, 1.02, -3.05], b3: [3.28, 1.12, -3.42], b4: [2.15, 1.05, -14.92], b4o: [2.3, 1.02, -14.95], b5: [2.8, 0.92, -14.3], b6: [4.02, 0.72, -12.9], b7: [5.15, 0.72, -6.1],
      c1: [5.8, 0.08, -1.45], ca: [5.38, 0.02, -4.4], cb: [5.1, 0.48, -5.3], c6: [3.95, 0.5, -12.6], c5: [2.8, 0.74, -14.1], c4: [2.2, 0.94, -14.8], c2: [3.0, 0.42, -6.0], c3: [3.3, 0.0, -3.42], c0: [4.35, -0.1, -1.6],
    }, [['b1', 'b2', 'b5', 'b6', 'b7'], ['b2', 'b3', 'b4', 'b4o', 'b5', D], ['b1', 'b7', 'cb', 'ca', 'c1'], ['b7', 'b6', 'c6', 'cb'], ['b6', 'b5', 'c5', 'c6'], ['b5', 'b4o', 'b4', 'c4', 'c5', D], ['b3', 'b4', 'c4', 'c2', 'c3', D], ['c4', 'c5', 'c6', 'cb', 'c2', D], ['cb', 'ca', 'c3', 'c2', D], ['ca', 'c1', 'c0', 'c3', D], ['b1', 'c1', 'c0', 'c3', 'b3', 'b2', D]], W, { ...p, bevel: 0.035 });
    box(0.05, 0.04, 0.24, 2.27, 1.05, -14.0, M.cyan, p); cylinder(0.1, 0.03, 4.05, 1.08, -3.4, M.black, 'y', { ...p, segments: 14 });
    // Pylon.
    poly({ a: [4.35, 0.92, -5.95], b: [5.4, 1.32, -6.9], c: [5.45, 1.34, -9.2], d: [4.1, 0.9, -10.45], a_: [4.45, 0.62, -6.3], b_: [5.5, 1.08, -7.0], c_: [5.5, 1.1, -9.1], d_: [4.2, 0.62, -10.0] }, [['a', 'b', 'c', 'd'], ['a_', 'b_', 'c_', 'd_'], ['a', 'b', 'b_', 'a_'], ['b', 'c', 'c_', 'b_'], ['c', 'd', 'd_', 'c_'], ['d', 'a', 'a_', 'd_']], W, { ...p, bevel: 0.03 });
    // Machinery between boom, wing and pod.
    box(0.9, 0.3, 1.6, 4.6, -0.12, -2.0, M.metal, { ...p, bevel: 0.05 }); box(0.6, 0.34, 1.0, 5.1, 0.0, -1.7, M.white, { ...p, bevel: 0.05 }); box(0.5, 0.5, 1.5, 3.1, 0.4, -4.6, M.metal, { ...p, bevel: 0.05 }); box(0.3, 0.6, 0.8, 2.75, 0.2, -5.7, M.metal, { ...p, bevel: 0.04 });
    for (let i = 0; i < 7; i++) box(0.62, 0.06, 0.07, 3.3, 1.0, -3.0 - i * 0.16, M.metal, { ...p, turn: [0, 0.4, -0.1] });
  });

  // MARK: Engines
  both((g) => {
    const W = M.white, D = M.dark, p = { parent: g };
    // Core: black, with the intake grille in front and the lit outlet behind.
    hull([sec(-6.2, [5.4, 2.55], [6.3, 2.5], [6.3, 1.5], [5.4, 1.5]), sec(-7.5, [5.3, 2.6], [7.5, 2.2], [7.5, 1.1], [5.3, 1.4]), sec(-8.6, [5.3, 2.6], [7.55, 2.15], [7.55, 1.1], [5.3, 1.3]), sec(-10.4, [5.4, 2.5], [6.4, 2.4], [6.55, 1.4], [5.4, 1.4]), sec(-12.3, [5.5, 2.4], [6.35, 2.35], [6.35, 1.5], [5.5, 1.5])], M.black, { ...p, bevel: 0.03 });
    hull([sec(-6.8, [5.12, 2.46], [5.6, 2.46], [5.6, 1.5], [5.16, 1.5]), sec(-12.5, [5.42, 2.46], [5.7, 2.46], [5.7, 1.5], [5.46, 1.5])], D, { ...p, bevel: 0.05 }); slab([[-9.4, 2.25], [-12.1, 2.2], [-12.1, 1.75], [-9.7, 1.75]], 5.22, 5.5, M.metal, { ...p, bevel: 0.05 });
    // Upper shell.
    const E = [[5.42, 2.36, -5.98], [6.42, 2.26, -5.98], [8.08, 1.9, -7.05], [8.28, 1.85, -8.62], [6.8, 2.28, -10.35], [6.62, 2.3, -12.5], [5.45, 2.48, -12.5], [5.08, 2.5, -7.1]];
    const T = [[5.55, 2.78, -6.55], [6.4, 2.72, -6.6], [7.55, 2.38, -7.35], [7.68, 2.34, -8.5], [6.5, 2.72, -10.15], [6.38, 2.66, -12.35], [5.6, 2.74, -12.35], [5.3, 2.92, -7.5]];
    const V = {}, F = [T.map((_, i) => `t${i}`), E.map((_, i) => `d${i}`)];
    E.forEach((q, i) => { const j = (i + 1) % 8; V[`e${i}`] = q; V[`d${i}`] = [q[0], q[1] - 0.13, q[2]]; V[`t${i}`] = T[i]; F.push([`t${i}`, `t${j}`, `e${j}`, `e${i}`], [`e${i}`, `e${j}`, `d${j}`, `d${i}`]); });
    poly(V, F, D, { ...p, bevel: 0.045 });
    // Lower shell: a tray with a rim.
    const L = [[5.42, 1.72, -5.55], [6.38, 1.66, -5.6], [8.1, 1.28, -6.85], [8.3, 1.18, -8.75], [7.95, 1.2, -10.65], [6.55, 1.45, -12.3], [5.5, 1.55, -12.6], [5.05, 1.6, -7.0]];
    const B = [[5.5, 1.12, -6.2], [6.3, 1.0, -6.35], [7.5, 0.72, -7.15], [7.5, 0.68, -8.95], [7.15, 0.8, -10.2], [6.35, 0.95, -11.6], [5.55, 1.1, -12.5], [5.25, 1.15, -7.2]];
    const U = {}, H = [B.map((_, i) => `b${i}`), L.map((_, i) => `l${i}`)];
    L.forEach((q, i) => { const j = (i + 1) % 8; U[`l${i}`] = q; U[`m${i}`] = [q[0] * 0.995, q[1] - 0.2, q[2]]; U[`b${i}`] = B[i]; H.push([`l${i}`, `l${j}`, `m${j}`, `m${i}`], [`m${i}`, `m${j}`, `b${j}`, `b${i}`]); });
    poly(U, H, D, { ...p, bevel: 0.045 });
    // Fins: intake along the front edge, lit outlet along the rear edge.
    const between = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
    const fence = (i, n, t0, t1, material) => { for (let k = 0; k < n; k++) { const t = t0 + ((t1 - t0) * k) / (n - 1), up = between(E[i], E[i + 1], t), low = between(L[i], L[i + 1], t); const c = [6.0, 0, -8.6], pull = (q, d) => { const v = unit([c[0] - q[0], 0, c[2] - q[2]]); return add(q, v, d); }; bar(pull(add(low, [0, -0.02, 0]), 0.24), pull(add(up, [0, -0.1, 0]), 0.24), 0.05, 0.24, material, p); } };
    fence(1, 11, 0.12, 0.96, M.metal); fence(0, 3, 0.2, 0.9, M.metal);
    const e4 = E[3], e5 = E[4], l4 = [8.05, 1.22, -9.2], l5 = [6.75, 1.42, -10.9];
    const inward = [-0.36, 0, 0.36];
    { const q = [between(l4, l5, 0.02), between(l4, l5, 0.98), between(e4, e5, 0.98), between(e4, e5, 0.02)].map((v) => add(v, inward, 0.62)); soup([[q[0], q[2], q[1]], [q[0], q[3], q[2]]].map((t) => (cross(sub(t[1], t[0]), sub(t[2], t[0]))[0] < 0 ? t.reverse() : t)), M.cyan, null, g); } // not EngineGlow: the app would add a jet here
    for (let k = 0; k < 9; k++) { const t = 0.05 + k * 0.112; bar(add(between(l4, l5, t), inward, 0.4), add(add(between(e4, e5, t), inward, 0.4), [0, -0.08, 0]), 0.16, 0.06, M.metal, p); }
    // Slatted deck behind the outlet.
    plate([[8.02, 1.32, -9.3], [7.95, 1.3, -10.62], [6.6, 1.55, -12.2], [6.75, 1.55, -10.85]], 0.12, D, { ...p, bevel: 0.02 });
    for (let k = 0; k < 5; k++) { const t = 0.12 + k * 0.19; bar(add(between([7.98, 1.33, -9.4], [6.72, 1.56, -10.95], t), [0, 0.03, 0]), add(between([7.9, 1.31, -10.55], [6.6, 1.56, -12.1], t), [0, 0.03, 0]), 0.03, 0.05, M.black, p); }
    // Main nozzle.
    hull([sec(-12.2, [5.5, 2.62], [6.62, 2.56], [6.72, 1.62], [5.5, 1.62]), sec(-12.85, [5.55, 2.5], [6.6, 2.44], [6.68, 1.68], [5.55, 1.68])], D, { ...p, bevel: 0.05 });
    for (let k = 0; k < 3; k++) { const e = k * 0.06; prism([[5.68 + e, 1.76 + e], [6.54 - e, 1.76 + e], [6.5 - e, 2.36 - e], [5.68 + e, 2.4 - e]], -12.84 - (2 - k) * 0.03, -12.8, k === 1 ? M.cyan : M.black, { ...p, bevel: 0.005 }); }
    prism([[5.86, 1.9], [6.38, 1.9], [6.36, 2.22], [5.86, 2.25]], -12.93, -12.8, M.glow, { ...p, bevel: 0.005 }); for (let k = 0; k < 7; k++) box(0.014, 0.34, 0.02, 5.92 + k * 0.066, 2.07, -12.94, M.steel, p);
    slab([[-12.5, 2.62], [-13.55, 2.42], [-13.6, 2.32], [-12.5, 2.42]], 5.62, 6.42, D, { ...p, bevel: 0.03 }); box(0.1, 0.5, 0.95, 5.6, 2.15, -13.05, D, { ...p, bevel: 0.03 });
    // Tail beam.
    hull([sec(-10.5, [5.45, 1.62], [6.4, 1.6], [6.3, 1.0], [5.5, 1.02]), sec(-13.4, [5.52, 1.72], [6.25, 1.7], [6.15, 1.24], [5.55, 1.24]), sec(-15.0, [5.55, 1.68], [6.1, 1.66], [6.05, 1.48], [5.58, 1.48])], D, { ...p, bevel: 0.03 });
    cylinder(0.11, 1.9, 6.42, 1.12, -12.3, M.steel, 'z', { ...p, segments: 12 });
    // Upright fin on the inner side.
    slab([[-7.35, 2.5], [-7.45, 2.86], [-8.0, 3.34], [-8.2, 3.38], [-9.65, 3.38], [-12.45, 2.76], [-12.5, 2.55], [-11.5, 2.42]], 5.02, 5.2, D, { ...p, bevel: 0.05 }); hull([sec(-7.3, [5.0, 2.56], [5.6, 2.8], [5.6, 2.5], [5.0, 2.4]), sec(-12.4, [5.0, 2.56], [5.75, 2.7], [5.75, 2.3], [5.0, 2.4])], D, { ...p, bevel: 0.03 });
    // White strake: blade in front, thruster grille, side panel.
    hull([sec(-3.78, [5.72, 2.2], [5.86, 2.2], [5.86, 2.02], [5.72, 2.02]), sec(-5.4, [5.32, 2.4], [5.92, 2.42], [5.98, 1.95], [5.4, 1.82]), sec(-6.3, [4.95, 2.42], [5.9, 2.5], [5.9, 1.75], [5.0, 1.62]), sec(-7.2, [4.94, 2.44], [5.4, 2.46], [5.4, 1.5], [5.0, 1.42]), sec(-9.1, [4.98, 2.34], [5.3, 2.34], [5.3, 1.6], [5.0, 1.6])], W, { ...p, bevel: 0.035 });
    { const c = [5.1, 2.14, -5.86]; bar(add(c, [-0.18, 0, -0.22]), add(c, [0.18, 0, 0.32]), 0.05, 0.34, M.black, p); for (let k = 0; k < 6; k++) bar(add(c, [-0.17 + k * 0.066, -0.15, -0.2 + k * 0.095]), add(c, [-0.17 + k * 0.066, 0.15, -0.2 + k * 0.095]), 0.07, 0.03, M.pale, p); }
    box(0.42, 0.14, 1.6, 5.68, 1.0, -7.95, W, { ...p, bevel: 0.03 }); box(0.2, 0.05, 1.25, 5.72, 0.92, -7.95, M.pale, p);
    lathe([[0, 0.09], [0.14, 0.07], [0.18, 0]], 5.9, 2.86, -8.6, M.lamp, 'y', { ...p, segments: 12 });
  });

  // MARK: Lower pods: guns in front, landing gear, tail; and the small fins
  const WELL = { x0: 3.14, x1: 4.16, z0: 0.35, z1: 5.35 };
  const podY = (x) => -2.93 + (x - 3.0) * 0.279; // flat bottom between z = 1.8 and 5.4
  both((g) => {
    const D = M.dark, B = M.belly, p = { parent: g };
    const shape = [sec(8.5, [3.0, -0.6], [2.95, -1.2], [3.1, -2.12], [4.2, -1.95], [4.45, -1.2], [4.2, -0.55]), sec(6.2, [2.7, -0.6], [2.5, -1.6], [2.95, -2.55], [4.6, -2.1], [4.9, -1.5], [4.4, -0.5]), sec(5.4, [2.6, -0.6], [2.35, -1.75], [3.0, -2.93], [4.85, -2.42], [5.12, -1.75], [4.4, -0.5]), sec(1.8, [2.6, -0.6], [2.35, -1.75], [3.0, -2.93], [4.8, -2.42], [5.05, -1.7], [4.4, -0.4]), sec(-0.2, [2.7, -0.4], [2.6, -1.3], [3.05, -2.25], [4.45, -1.9], [4.45, -1.2], [4.3, -0.2]), sec(-5.1, [3.3, -0.2], [3.25, -0.5], [3.35, -0.72], [4.0, -0.6], [4.05, -0.4], [3.95, -0.1])];
    hull(shape, D, { ...p, bevel: 0.09, mats: [D, D, [D, D, B, D, D], D, D, D] });
    // Black floor of the open bay, just under the skin; the door covers it in flight.
    soup([[[WELL.x0 + 0.04, podY(WELL.x0) - 0.012, WELL.z1 - 0.1], [WELL.x0 + 0.04, podY(WELL.x0) - 0.012, 1.8], [WELL.x1 - 0.04, podY(WELL.x1) - 0.012, 1.8]], [[WELL.x0 + 0.04, podY(WELL.x0) - 0.012, WELL.z1 - 0.1], [WELL.x1 - 0.04, podY(WELL.x1) - 0.012, 1.8], [WELL.x1 - 0.04, podY(WELL.x1) - 0.012, WELL.z1 - 0.1]]], M.black, 'Well', g);
    // Gun bay and its frame.
    slab([[8.62, -0.75], [8.62, -1.15], [7.3, -1.1], [7.0, -0.7]], 3.05, 4.3, M.metal, { ...p, bevel: 0.05 }); for (const x of [3.12, 4.2]) slab([[8.6, -0.9], [8.56, -1.95], [7.2, -2.3], [6.6, -2.2], [6.6, -1.0]], x - 0.09, x + 0.09, D, { ...p, bevel: 0.04 });
    poly({ a: [3.02, -0.66, 8.56], b: [4.22, -0.62, 8.56], c: [4.38, -1.2, 8.56], d: [4.2, -1.86, 8.5], e: [4.02, -1.9, 8.5], f: [3.96, -1.34, 8.62], g: [3.36, -1.42, 8.62], h: [3.26, -2.1, 8.5], i: [3.08, -2.08, 8.5], j: [2.95, -1.2, 8.56] }, [['a', 'b', 'c', 'f', 'g', 'j'], ['c', 'd', 'e', 'f'], ['g', 'h', 'i', 'j']], D, { ...p, bevel: 0.03 }); bar([3.42, -1.38, 8.66], [3.92, -1.31, 8.66], 0.05, 0.05, M.pale, p); for (const [x, y] of [[3.12, -0.92], [4.12, -0.8]]) cylinder(0.05, 0.04, x, y, 8.6, M.metal, 'z', { ...p, segments: 10 }); box(0.62, 0.6, 0.06, 3.66, -1.72, 8.47, M.metal, p); box(0.8, 0.05, 1.7, 3.66, -2.36, 7.35, M.black, { ...p, turn: [0.2, 0, -0.12] });
    const X = 3.72, Y = -1.98;
    box(0.36, 0.34, 1.35, X, Y, 7.75, M.metal, { ...p, bevel: 0.05 }); box(0.46, 0.2, 0.5, X, Y + 0.02, 7.6, M.black, { ...p, bevel: 0.03 }); box(0.2, 0.44, 0.4, X, Y + 0.2, 8.25, M.steel, { ...p, bevel: 0.03 }); cylinder(0.17, 0.5, X, Y, 7.0, M.black, 'z', { ...p, segments: 14 });
    box(0.24, 0.24, 0.9, X, Y, 8.85, M.black, { ...p, bevel: 0.04 }); cylinder(0.075, 2.0, X, Y, 9.55, M.metal, 'z', { ...p, segments: 12 }); cylinder(0.05, 1.3, X, Y + 0.13, 9.1, M.steel, 'z', { ...p, segments: 8 }); box(0.2, 0.2, 0.5, X, Y, 10.4, M.black, { ...p, bevel: 0.03 }); cylinder(0.055, 0.1, X, Y, 10.68, M.metal, 'z', { ...p, segments: 10 }); box(0.1, 0.03, 0.05, X, Y + 0.11, 10.35, M.orange, p);
    lathe([[0, 0.1], [0.12, 0.08], [0.16, 0]], 3.15, -0.62, 8.8, M.lamp, 'z', { ...p, segments: 12 });
    // Louvred side intake beside the chin.
    box(0.08, 0.6, 0.8, 2.62, -1.42, 8.3, M.black, { ...p, turn: [0, 0.2, 0] }); for (let i = 0; i < 6; i++) box(0.12, 0.56, 0.05, 2.66 + i * 0.025, -1.42, 8.65 - i * 0.13, M.metal, p);
    // Missile rack hatch.
    for (let i = 0; i < 2; i++) { const o = i * 0.2; bar([3.5 + o, -1.93 + o * 0.25 + 0.0, -1.2], [3.55 + o, -1.55 + o * 0.22, -2.45], 0.15, 0.05, M.black, p); for (let k = 0; k < 3; k++) box(0.13, 0.04, 0.3, 3.51 + o, -1.86 + o * 0.25 + k * 0.125, -1.45 - k * 0.4, M.steel, { ...p, turn: [0.3, 0, 0.2] }); }
    // Small fin.
    poly({ a: [4.15, -0.72, -1.4], b: [6.0, -1.32, -2.3], c: [6.05, -1.34, -2.9], d: [4.05, -0.62, -4.0], a_: [4.15, -0.9, -1.45], b_: [6.0, -1.42, -2.32], c_: [6.05, -1.43, -2.88], d_: [4.05, -0.78, -3.9] }, [['a', 'b', 'c', 'd'], ['a_', 'b_', 'c_', 'd_'], ['a', 'b', 'b_', 'a_'], ['b', 'c', 'c_', 'b_'], ['c', 'd', 'd_', 'c_'], ['d', 'a', 'a_', 'd_']], D, { ...p, bevel: 0.03 });
  });

  // MARK: Rear deck, with the enforcement device under its covers
  const QED = [0, 0.75, -2.15];
  {
    const D = M.deck;
    hull([
      sec(2.6, [0, 1.45], [1.65, 1.45], [2.15, 1.45], [2.45, 0.7], [2.5, -1.0], [0, -1.0]), sec(0.62, [0, 1.35], [1.65, 1.35], [2.7, 1.45], [2.85, 0.7], [2.7, -1.0], [0, -1.0]), sec(0.5, [0, 0.8], [1.95, 0.8], [2.6, 0.95], [2.85, 0.6], [2.7, -0.95], [0, -0.95]),
      sec(-4.55, [0, 0.8], [1.95, 0.8], [2.5, 0.9], [2.78, 0.5], [2.7, -0.5], [0, -0.5]), sec(-4.62, [0, 1.52], [1.3, 1.52], [2.45, 1.15], [2.78, 0.5], [2.7, -0.5], [0, -0.5]), sec(-6.55, [0, 1.22], [1.15, 1.22], [1.75, 0.95], [1.9, 0.4], [1.8, -0.42], [0, -0.45]),
    ], D, { half: true, bevel: 0.05 });
    // Covers: two doors hinged at the outer edges, one flap in front.
    both((g, s) => {
      const n = group(s > 0 ? 'QED_Cover_R' : 'QED_Cover_L', 2.6 * s, 1.0, -2.1); n.scale.x = s;
      const q = (z, ...p) => p.map(([x, y]) => [x - 2.6, y - 1.0, z + 2.1]);
      hull([q(-0.3, [0.02, 1.9], [1.5, 1.86], [1.8, 1.55], [2.45, 1.5], [2.72, 0.98], [0.02, 1.0]), q(-0.75, [0.02, 1.86], [1.5, 1.84], [2.0, 1.5], [2.5, 1.46], [2.74, 0.98], [0.02, 1.0]), q(-4.5, [0.02, 1.56], [1.28, 1.54], [1.75, 1.3], [2.42, 1.2], [2.68, 0.95], [0.02, 0.98])], D, { parent: n, bevel: 0.04 });
      hull([q(0.55, [1.55, 1.75], [2.2, 1.6], [2.72, 0.98], [1.55, 1.0]), q(-0.28, [1.55, 1.85], [2.45, 1.5], [2.72, 0.98], [1.55, 1.0])], D, { parent: n, bevel: 0.03 });
      // Raised hatch, its half on this door.
      hull([q(-0.55, [0.02, 1.9], [0.92, 1.88], [0.92, 1.8], [0.02, 1.8]), q(-0.75, [0.02, 2.0], [0.85, 1.98], [0.95, 1.78], [0.02, 1.78]), q(-2.75, [0.02, 1.86], [0.48, 1.85], [0.6, 1.62], [0.02, 1.62]), q(-2.95, [0.02, 1.7], [0.5, 1.68], [0.55, 1.6], [0.02, 1.6])], M.dark, { parent: n, bevel: 0.03 });
      for (const [z, len2] of [[-0.6, 1.0], [-3.9, 1.0]]) { cylinder(0.05, len2, -0.55, -0.02, z + 2.1, M.steel, 'x', { parent: n, segments: 8 }); }
    });
    const flap = group('QED_Cover_F', 0, 1.75, 0.95);
    hull([[[0, 0.17, 0], [1.42, 0.13, 0], [1.42, -0.02, 0], [0, 0, 0]], [[0, 0.18, -1.23], [1.5, 0.14, -1.23], [1.5, -0.04, -1.23], [0, -0.02, -1.23]]], D, { half: true, parent: flap, bevel: 0.03 });
    both((h) => { for (const [a, b] of [[-0.55, -0.95]]) { box(0.05, 0.01, a - b, 0.93, 0.165, (a + b) / 2, M.pale, { parent: h }); for (const z of [a, b]) box(0.2, 0.01, 0.05, 0.83, 0.166, z, M.pale, { parent: h }); } }, flap);
    // The device: glowing sphere, three rings, collar.
    const well = { parent: group('Device', ...QED) };
    lathe([[2.05, 0.08], [2.05, 0.2], [1.85, 0.24], [1.72, 0.14], [1.72, 0.0]], 0, 0, 0, M.metal, 'y', { ...well, segments: 32 });
    lathe(Array.from({ length: 9 }, (_, i) => [1.68 * Math.cos((i * Math.PI) / 16), 0.72 * Math.sin((i * Math.PI) / 16) - 0.0]).map(([r, h]) => [Math.max(r, 0), h]), 0, 0.02, 0, M.core, 'y', { ...well, segments: 28 });
    for (let k = 0; k < 3; k++) { const c = -0.75 + k * 0.75, r = Math.sqrt(Math.max(0, 1.76 ** 2 - c * c)); for (let i = 0; i < 10; i++) { const at = (t) => [c, 0.05 + 0.84 * Math.sqrt(1 - (c / 1.76) ** 2) * Math.sin(t), r * Math.cos(t)]; bar(at((i * Math.PI) / 10), at(((i + 1) * Math.PI) / 10), 0.13, 0.05, M.steel, well); } }

    // Mechanism between the white back and the deck.
    slab([[4.1, 2.02], [4.1, 2.2], [2.4, 2.16], [2.3, 1.95]], -0.5, 0.5, M.dark, { bevel: 0.05 }); for (let i = 0; i < 6; i++) box(0.07, 0.05, 1.05, -0.3 + i * 0.12, 2.2, 3.4, M.metal, { turn: [-0.02, 0, 0] });
    box(1.7, 0.3, 0.9, 0, 1.82, 2.35, M.dark, { bevel: 0.05 }); box(0.62, 0.34, 1.5, 0, 1.93, 1.85, M.metal, { bevel: 0.05 }); box(0.32, 0.08, 0.42, 0, 2.12, 1.5, M.steel, { bevel: 0.02 }); for (let i = 0; i < 4; i++) box(0.26, 0.02, 0.04, 0, 2.17, 1.36 + i * 0.09, M.black); box(0.05, 0.04, 0.24, 0, 2.13, 1.95, M.steel); box(0.06, 0.05, 0.07, 0, 2.13, 2.1, M.ember);
    both((g) => {
      const p = { parent: g };
      for (const [x, y, r] of [[1.38, 1.72, 0.09], [1.12, 1.7, 0.06]]) { cylinder(r, 1.7, x, y, 1.55, M.steel, 'z', { ...p, segments: 12 }); box(0.24, 0.2, 0.3, x, y - 0.02, 2.25, M.metal, p); box(0.22, 0.2, 0.2, x, y - 0.02, 0.85, M.black, p); }
      box(0.3, 0.3, 0.8, 0.72, 1.62, 1.3, M.metal, { ...p, bevel: 0.04 }); box(0.12, 0.12, 0.8, 0.46, 1.82, 1.05, M.steel, p); for (let i = 0; i < 4; i++) box(0.16, 0.24, 0.07, 0.95, 1.6, 0.8 + i * 0.16, M.black, p);
      hull([sec(2.55, [1.72, 1.95], [2.1, 1.78], [2.3, 1.2], [1.72, 1.3]), sec(0.62, [1.62, 1.8], [2.25, 1.62], [2.75, 1.0], [1.62, 1.2])], M.deck, { ...p, bevel: 0.05 });
      // Corner housings with red lamps, thrusters, the two blades each side of the tail.
      hull([sec(-4.7, [1.35, 1.52], [2.5, 1.24], [2.62, 0.95], [1.35, 1.0]), sec(-6.35, [1.25, 1.3], [2.05, 1.0], [2.15, 0.7], [1.25, 0.8])], M.dark, { ...p, bevel: 0.05 });
      for (let i = 0; i < 3; i++) bar([1.65, 1.45 - i * 0.05, -5.35 - i * 0.2], [2.36, 1.24 - i * 0.05, -5.1 - i * 0.2], 0.07, 0.06, M.metal, p);
      for (let i = 0; i < 2; i++) { bar([1.55, 1.12 - i * 0.11, -6.37], [2.0, 0.99 - i * 0.1, -6.37], 0.03, 0.045, M.ember, p); bar([1.98, 1.02 - i * 0.11, -6.36], [2.12, 0.97 - i * 0.1, -6.34], 0.05, 0.06, M.pale, p); }
      hull([sec(-6.0, [2.3, 0.92], [2.62, 0.85], [2.62, -0.1], [2.3, -0.1]), sec(-6.7, [1.5, 0.9], [1.95, 0.88], [2.0, -0.15], [1.5, -0.15]), sec(-9.95, [1.0, 0.78], [1.14, 0.76], [1.14, 0.22], [1.0, 0.22])], M.dark, { ...p, bevel: 0.04 });
      hull([sec(-6.6, [2.42, 0.62], [2.72, 0.6], [2.72, 0.0], [2.45, -0.05]), sec(-7.2, [2.25, 0.92], [2.62, 0.88], [2.62, -0.1], [2.3, -0.2]), sec(-10.35, [1.52, 0.72], [1.66, 0.7], [1.66, 0.35], [1.54, 0.33])], M.dark, { ...p, bevel: 0.04 });
      bar([1.95, 0.35, -6.9], [2.35, 0.35, -7.75], 0.2, 0.3, M.steel, p); cylinder(0.08, 0.5, 2.1, 0.35, -7.2, M.black, 'x', { ...p, segments: 10 }); box(0.02, 0.2, 0.5, 1.56, 0.5, -9.9, M.pale, p);
      box(0.5, 0.36, 0.5, 2.35, 0.1, -5.7, M.metal, { ...p, bevel: 0.04 }); box(0.36, 0.6, 0.4, 2.9, 0.0, -5.0, M.black, { ...p, bevel: 0.04 }); box(0.6, 0.2, 0.4, 2.4, -0.3, -5.9, M.metal, { ...p, bevel: 0.03 });
    });
    // Tail block.
    hull([sec(-6.55, [0, 1.12], [1.12, 1.12], [1.4, 0.7], [1.3, -0.3], [0, -0.3]), sec(-10.0, [0, 0.86], [0.92, 0.86], [1.02, 0.6], [0.95, 0.16], [0, 0.16])], D, { half: true, bevel: 0.05 });
    slab([[-8.2, 1.0], [-8.3, 1.06], [-9.98, 0.92], [-9.98, 0.82]], -0.52, 0.52, D, { bevel: 0.02 }); box(1.35, 0.1, 0.05, 0, 0.42, -10.0, M.pale); for (let i = 0; i < 12; i++) box(0.022, 0.06, 0.02, -0.38 + i * 0.069, 0.42, -10.02, M.black); box(0.36, 0.2, 0.05, 0, 0.28, -10.0, M.metal);
    both((g) => { box(0.16, 0.2, 0.06, 0.82, 0.45, -10.0, M.pale, { parent: g }); box(0.06, 0.28, 0.06, 0.68, 0.46, -10.01, M.metal, { parent: g }); });
    slab([[-6.7, -0.42], [-7.6, -0.2], [-7.7, -0.12], [-6.7, -0.1]], -0.4, 0.4, M.metal, { bevel: 0.03 }); hull([sec(-7.7, [0, -0.05], [0.42, -0.05], [0.42, -0.24], [0, -0.24]), sec(-9.2, [0, 0.12], [0.68, 0.12], [0.68, 0.02], [0, 0.02])], M.metal, { half: true, bevel: 0.02 });
    // Ledge with the red line.
    slab([[-4.9, -0.34], [-6.55, -0.3], [-6.6, -0.42], [-6.55, -0.56], [-4.9, -0.7]], -2.55, 2.55, M.metal, { bevel: 0.03 }); both((g) => box(1.6, 0.07, 0.03, 1.25, -0.42, -6.6, M.red, { parent: g })); box(0.9, 0.09, 0.03, 0, -0.42, -6.6, M.pale);
  }

  // MARK: Cabin inside: cockpit, seat, living space, lift shaft
  {
    const L = M.lining, FLOOR = -0.98;
    hull([sec(11.3, [0, 1.5], [1.35, 1.5], [2.42, 0.95], [2.72, -0.2, 10.2], [2.2, FLOOR, 10.6], [1.15, FLOOR, 12.3], [0.6, FLOOR, 13.05], [0, FLOOR, 13.1]), sec(9.0, [0, 1.72], [1.3, 1.72], [2.0, 1.0], [2.1, 0.0], [1.35, FLOOR], [1.0, FLOOR], [0.6, FLOOR], [0, FLOOR]), sec(8.6, [0, 1.3], [0.95, 1.3], [1.5, 0.75], [1.55, 0.0], [1.0, FLOOR], [0.8, FLOOR], [0.5, FLOOR], [0, FLOOR])], M.dark, { half: true, inside: true, caps: [false, false], bevel: 0.02, mats: [M.dark, M.dark, [M.dark, L], [M.dark, L], M.black, M.black, M.black] });
    // Living space: walls, ceiling, floor with the opening.
    hull([sec(8.6, [0, 1.5], [1.5, 1.5], [2.05, 0.6], [2.05, -0.1], [1.6, FLOOR]), sec(1.3, [0, 1.3], [1.5, 1.3], [2.0, 0.6], [2.05, -0.1], [1.6, FLOOR])], L, { half: true, inside: true, caps: [false, false], bevel: 0.02 });
    soup([[[-2, FLOOR, 1.32], [2, FLOOR, 1.32], [2, 1.4, 1.32]], [[-2, FLOOR, 1.32], [2, 1.4, 1.32], [-2, 1.4, 1.32]]], L); box(1.3, 1.5, 0.05, 0, 0.2, 1.36, M.metal, { bevel: 0.02 }); lathe([[0.26, 0.02], [0.3, 0.03], [0.3, 0]], 0, 0.3, 1.4, M.screen, 'z', { segments: 20 });
    box(3.3, 0.05, 8.6 - HOLE.z1, 0, FLOOR - 0.02, (8.6 + HOLE.z1) / 2, M.metal); both((g) => {
      const p = { parent: g };
      box(0.65, 0.05, 2.0, HOLE.x + 0.33, FLOOR - 0.02, 2.68, M.metal, p); bar([0.62, FLOOR + 0.02, 8.4], [0.62, FLOOR + 0.02, 3.9], 0.03, 0.02, M.lamp, p);
      // Lift shaft: posts, liner, lights on the ceiling.
      for (const z of [HOLE.z0 + 0.12, HOLE.z1 - 0.12]) bar([0.93, -2.0, z], [0.93, 1.28, z], 0.1, 0.09, M.rail, p);
      box(0.02, 1.0, 1.9, 0.98, -1.5, 2.68, M.black, p); box(0.5, 0.03, 1.5, 0.45, 1.27, 2.7, M.screen, p); bar([1.2, 1.26, 7.5], [1.2, 1.26, 1.8], 0.05, 0.03, M.lamp, p);
      for (const z of [8.3, 7.7, 4.2]) bar([1.5, FLOOR, z], [1.98, 0.3, z], 0.2, 0.12, M.metal, p);
      box(0.5, 0.42, 2.4, 1.55, -0.55, 6.0, L, { ...p, bevel: 0.05 }); box(0.46, 0.1, 2.3, 1.55, -0.3, 6.0, M.seat, { ...p, bevel: 0.03 });
    });
    box(2, 0.02, 0.02, 0, FLOOR - 0.02, HOLE.z1 - 0.01, M.red);
    // Seat on its ceiling arm, consoles, orange floor frame.
    const s = group('SeatGroup', 0, FLOOR, 9.9), p = { parent: s };
    box(0.6, 0.12, 0.62, 0, 0.42, 0.05, M.metal, { ...p, bevel: 0.03 }); box(0.54, 0.14, 0.56, 0, 0.52, 0.08, M.seat, { ...p, bevel: 0.05 }); box(0.5, 0.85, 0.16, 0, 0.95, -0.28, M.seat, { ...p, bevel: 0.06, turn: [-0.16, 0, 0] }); box(0.3, 0.26, 0.14, 0, 1.45, -0.34, M.seat, { ...p, bevel: 0.05, turn: [-0.1, 0, 0] });
    box(0.36, 1.25, 0.12, 0, 0.92, -0.42, M.metal, { ...p, bevel: 0.04, turn: [-0.14, 0, 0] }); bar([0, 1.4, -0.45], [0, 2.35, -0.6], 0.3, 0.14, M.orange, p); box(0.9, 0.2, 0.7, 0, 2.35, -0.55, M.metal, { ...p, bevel: 0.05 });
    for (const x of [-0.4, 0.4]) { box(0.14, 0.1, 0.62, x, 0.7, 0.16, M.metal, { ...p, bevel: 0.03 }); cylinder(0.025, 0.14, x, 0.8, 0.42, M.black, 'y', { ...p, segments: 8 }); box(0.12, 0.42, 0.16, x * 0.55, 0.2, 0.42, M.black, p); box(0.04, 0.6, 0.02, x * 0.3, 0.98, -0.18, M.orange, { ...p, turn: [-0.16, 0, 0] }); }
    box(0.35, 0.36, 0.5, 0, 0.18, 0, M.black, { ...p, bevel: 0.04 });
    for (const x of [-0.52, 0, 0.52]) { box(0.46, 0.28, 0.03, x, 0.92, 1.0 - Math.abs(x) * 0.35, M.black, { ...p, turn: [0.35, x * 0.9, 0] }); box(0.42, 0.24, 0.01, x * 0.99, 0.925, 0.978 - Math.abs(x) * 0.35, M.screen, { ...p, turn: [0.35, x * 0.9, 0] }); }
    bar([-0.8, 0.75, 0.95], [0.8, 0.75, 0.95], 0.1, 0.08, M.metal, p); for (const x of [-0.78, 0.78]) bar([x, 0, 1.0], [x, 0.75, 0.95], 0.1, 0.1, M.metal, p);
    both((g) => { const q = { parent: g }; bar([1.02, FLOOR + 0.02, 12.1], [1.9, FLOOR + 0.02, 10.7], 0.06, 0.03, M.orange, q); bar([0.55, FLOOR + 0.02, 12.75], [1.02, FLOOR + 0.02, 12.1], 0.06, 0.03, M.orange, q); bar([1.9, FLOOR + 0.04, 10.7], [2.45, -0.1, 10.3], 0.05, 0.03, M.orange, q); box(0.5, 0.5, 0.6, 1.0, 1.25, 10.0, M.metal, { ...q, bevel: 0.05 }); bar([1.1, 1.4, 10.4], [0.7, 0.9, 10.7], 0.08, 0.08, M.orange, q); box(0.36, 0.24, 0.03, 0.95, 0.95, 10.6, M.screen, { ...q, turn: [-0.2, 0.3, 0] }); box(1.0, 0.03, 0.5, 0.0, FLOOR + 0.015, 11.6, M.steel, q); });
  }

  // MARK: Lift, drawn where it flies; the arm in "Ramp" is only a pivot ahead of it.
  const cosLift = LIFT.arm * Math.cos(LIFT_TURN / 2), liftZ = (HOLE.z0 + HOLE.z1) / 2;
  const ramp = group('Ramp', 0, -2.13 - LIFT.half, liftZ + cosLift);
  const lift = group('Ramp_Lift', 0, LIFT.half, -cosLift, ramp);
  {
    const p = { parent: lift };
    box(1.92, 0.2, 1.94, 0, 0, 0, M.belly, { ...p, bevel: 0.03 }); box(1.7, 0.03, 1.72, 0, 0.11, 0, M.metal, p); for (const x of [-0.52, 0.52]) box(0.1, 0.015, 1.4, x, -0.105, 0.05, M.black, p);
    box(1.94, 0.015, 0.12, 0, -0.104, -0.9, M.red, p); for (const x of [-0.94, 0.94]) box(0.025, 0.015, 1.8, x, -0.104, 0, M.red, p); for (const x of [-0.8, 0.8]) box(0.03, 0.02, 1.6, x, 0.13, 0, M.lamp, p);
    for (const x of [-0.8, 0.8]) { box(0.07, 1.0, 0.07, x, 0.6, -0.86, M.rail, p); box(0.05, 0.05, 1.0, x, 1.08, -0.4, M.steel, p); box(0.05, 1.0, 0.05, x, 0.6, 0.1, M.steel, p); } box(0.16, 0.26, 0.05, 0.8, 1.2, -0.84, M.screen, p);
  }

  // MARK: Landing gear, drawn deployed, folded after the light is baked
  const gear = {}, feet = {}, doors = {};
  for (const s of [1, -1]) {
    const R = s > 0 ? 'R' : 'L';
    const skid = (foot, l) => {
      const p = { parent: foot };
      slab([[-l / 2, 0.02], [-l / 2 + 0.06, 0.13], [-0.35, 0.17], [0.35, 0.17], [l / 2 - 0.06, 0.13], [l / 2, 0.02], [l / 2, 0], [-l / 2, 0]], -0.27, 0.27, M.black, { ...p, bevel: 0.03 });
      for (const x of [-0.2, 0.2]) box(0.12, 0.1, l * 0.82, x, 0.17, 0, M.metal, { ...p, bevel: 0.02 });
      for (const z of [-l * 0.42, l * 0.42]) box(0.6, 0.1, 0.16, 0, 0.09, z, M.metal, { ...p, bevel: 0.02 });
      for (const z of [-l * 0.3, l * 0.3]) for (const x of [-0.31, 0.31]) box(0.05, 0.16, 0.12, x, 0.12, z, M.steel, p);
    };
    // Front: two struts on one long skid.
    const HF = [3.7, -1.45, 4.75], footF = [0.85, GROUND - HF[1], 0];
    const f = group(`Gear_${R}F`, HF[0] * s, HF[1], HF[2]); f.scale.x = s; gear[`${R}F`] = f;
    const ff = group(`Foot_${R}F`, footF[0], footF[1] + 0.3, footF[2], f); feet[`${R}F`] = ff;
    { const g = new THREE.Group(); g.position.y = -0.3; ff.add(g); skid(g, 1.95); }
    cylinder(0.13, 0.6, 0, 0, 0, M.steel, 'x', { parent: f, segments: 12 }); bar([0, 0, -0.5], [0, 0, 0.5], 0.24, 0.24, M.metal, { parent: f, bevel: 0.04 });
    for (const z of [-0.46, 0.46]) {
      const at = (t, dx = 0) => [footF[0] * t + dx, (footF[1] + 0.3) * t, z];
      bar(at(0), at(0.66), 0.3, 0.34, M.dark, { parent: f, bevel: 0.05 }); bar(at(0.5), at(0.98), 0.18, 0.2, M.steel, { parent: f, bevel: 0.04 }); bar(at(0.3, 0.17), at(0.92, 0.1), 0.05, 0.07, M.black, { parent: f }); bar(at(0.62), at(0.67), 0.36, 0.38, M.black, { parent: f, bevel: 0.03 });
      cylinder(0.15, 0.42, 0, 0, z, M.metal, 'x', { parent: ff, segments: 12 }); box(0.32, 0.2, 0.3, 0, -0.1, z, M.dark, { parent: ff });
    }
    // Rear: one leg raked aft.
    const HB = [3.72, -1.0, 1.2], footB = [0.3, GROUND - HB[1], -1.75];
    const b = group(`Gear_${R}B`, HB[0] * s, HB[1], HB[2]); b.scale.x = s; gear[`${R}B`] = b;
    const fb = group(`Foot_${R}B`, footB[0], footB[1] + 0.32, footB[2], b); feet[`${R}B`] = fb;
    { const g = new THREE.Group(); g.position.y = -0.32; fb.add(g); skid(g, 1.55); }
    const at = (t, dx = 0, dz = 0) => [footB[0] * t + dx, (footB[1] + 0.32) * t, footB[2] * t + dz];
    cylinder(0.14, 0.6, 0, 0, 0, M.steel, 'x', { parent: b, segments: 12 });
    for (const x of [-0.16, 0.16]) { bar(at(0, x), at(0.72, x), 0.1, 0.36, M.dark, { parent: b, bevel: 0.03 }); bar(at(0.6, x * 0.75), at(0.97, x * 0.75), 0.08, 0.2, M.metal, { parent: b, bevel: 0.02 }); }
    bar(at(0.1), at(0.96), 0.17, 0.17, M.steel, { parent: b, bevel: 0.04 }); bar(at(0.35, 0, -0.1), at(0.85, 0, -0.22), 0.1, 0.1, M.steel, { parent: b }); bar(at(0.66), at(0.73), 0.44, 0.42, M.metal, { parent: b, bevel: 0.03 });
    cylinder(0.16, 0.5, 0, 0, 0, M.metal, 'x', { parent: fb, segments: 12 }); box(0.36, 0.22, 0.42, 0, -0.1, 0, M.dark, { parent: fb, bevel: 0.03 });
    // Long door, hinged on its outer edge.
    const d = group(`GearDoor_${R}`, WELL.x1 * s, podY(WELL.x1) - 0.03, 0); d.scale.x = s; doors[R] = d;
    const y = (x, z) => podY(x) + (z < 1.8 ? (1.8 - z) * 0.335 : 0) - podY(WELL.x1);
    const sect = (z) => [[-WELL.x1 + WELL.x0, y(WELL.x0, z), z], [0, y(WELL.x1, z), z], [0, y(WELL.x1, z) + 0.035, z], [-WELL.x1 + WELL.x0, y(WELL.x0, z) + 0.035, z]];
    hull([sect(WELL.z1), sect(1.8)], M.belly, { parent: d, bevel: 0.01 });
    for (const z of [4.9, 3.6, 2.3]) box(0.8, 0.05, 0.12, -0.52, y(3.64, z) + 0.05, z, M.metal, { parent: d, turn: [0, 0, 0.27] });
  }

  // MARK: Things laid on the skin
  const X = (z, x) => [z, x];
  beacon('up', X(6.6, 2.62), X(4.45, 2.62)); beacon('up', X(-7.35, 6.1), X(-9.5, 6.14)); beacon('down', X(6.55, 5.78), X(4.45, 5.76)); beacon('down', X(-10.4, 3.85), X(-12.4, 3.52));
  strip('up', [[4.2, 7.82], [1.35, 7.84]], 0.045, M.metal); strip('down', [[5.0, 7.58], [3.2, 6.4]], 0.035, M.metal); strip('down', [[3.15, 6.36], [2.35, 5.85]], 0.12, M.metal);
  strip('up', [[2.6, 5.85], [2.35, 5.62]], 0.13, M.red); strip('up', [[-4.2, 5.17], [-4.5, 4.98]], 0.1, M.red); strip('up', [[4.22, 0], [4.22, 0.17]], 0.05, M.red, 0.008);
  strip('up', [[-3.4, 5.35], [-4.0, 5.25], [-4.88, 4.52], [-4.28, 4.62], [-3.4, 5.35]], 0.04, M.metal); strip('up', [[-3.2, 4.28], [-14.2, 2.78]], 0.03, M.black);
  // White marks of the deck: trapezoid, cross line, arrow frame, hazard strokes.
  strip('up', [[-1.2, 1.18], [-3.1, 0.72], [-3.28, 0.55], [-3.28, 0.04]], 0.055, M.pale, 0.008, true); strip('up', [[-4.2, 1.2], [-4.38, 1.18], [-4.38, 0.04]], 0.07, M.pale, 0.008, true); strip('up', [[-8.6, 0.8], [-7.25, 0.94], [-7.2, 0.5]], 0.05, M.pale);
  strip('up', [[-1.9, 1.95], [-3.85, 1.62]], 0.03, M.black, 0.008, true); strip('up', [[-1.2, 0.76], [-2.65, 0.45], [-2.65, 0.04]], 0.035, M.metal, 0.008, true);
  for (let i = 0; i < 7; i++) strip('up', [[-6.18, 0.12 + i * 0.13], [-6.4, 0.05 + i * 0.13]], 0.045, M.pale);
  strip('down', [[-1.4, 0.8], [-2.85, 0.68], [-2.85, 0.02]], 0.06, M.pale); for (let i = 0; i < 4; i++) strip('down', [[-0.55 + i * 0.12, 0.62 - i * 0.18], [-0.85 + i * 0.12, 0.45 - i * 0.18]], 0.1, M.pale); for (let i = 0; i < 3; i++) strip('down', [[0.1 - i * 0.28, 1.12 - i * 0.03], [-0.08 - i * 0.28, 1.1 - i * 0.03]], 0.13, M.pale);
  strip('down', [[-4.0, 2.4], [-3.65, 2.62], [-5.0, 1.8]].slice(1), 0.035, M.pale); strip('down', [[-6.2, 4.62], [-6.85, 4.55], [-7.55, 3.75], [-6.9, 3.88], [-6.2, 4.62]], 0.035, M.pale);
  strip('down', [[4.95, 3.75], [5.1, 3.75], [4.85, 4.62], [4.7, 4.62]], 0.05, M.pale); strip('down', [[1.3, 0.55], [1.44, 0.45]], 0.06, M.red);
  for (const z of [6.2, 5.6]) lay('up', z, 3.24, 0.12, 0.03, 0.12, M.lamp, 0.1);
  decal('code', 'up', 8.05, 2.5, (s) => [-s, 0, 0].map((v, i) => (i === 2 ? 0 : v * 0)).map((v, i) => (i === 2 ? -s : v)), 0.72);
  decal('step', 'up', 4.62, 7.15, (s) => [s * 0.62 * s, 0, -0.62 * s * s].map((v) => v), 0.42); decal('step', 'up', -5.35, 4.22, (s) => [0, 0, -s], 0.4); decal('step', 'up', -9.4, 3.62, (s) => [0, 0, -s], 0.4); decal('step', 'up', 0.6, 7.05, (s) => [-0.6, 0, -0.75 * s], 0.36);
  decal('deck', 'up', -4.8, 1.05, (s) => [0, 0, -s], 0.5); decal('low', 'down', 7.0, 5.95, (s) => [0.5, 0, 0.86 * s], 0.7); decal('deck', 'down', -1.7, 1.42, (s) => [0, 0, s], 0.5);

  // MARK: Finish
  bake(THREE, root, {
    moving: ['Ramp', 'Ramp_Lift', 'QED_Cover_R', 'QED_Cover_L', 'QED_Cover_F', 'GearDoor_R', 'GearDoor_L', ...['RF', 'LF', 'RB', 'LB'].flatMap((n) => [`Gear_${n}`, `Foot_${n}`])],
    share: { Gear_LF: 'Gear_RF', Gear_LB: 'Gear_RB', Foot_LF: 'Foot_RF', Foot_LB: 'Foot_RB', GearDoor_L: 'GearDoor_R', QED_Cover_L: 'QED_Cover_R' },
    keep: (x, y, z) => (Math.abs(x) < 2.1 && y > 0.7 && y < 1.75 && z < 0.4 && z > -4.5) || (Math.abs(x) < 1.0 && y > -2.1 && y < 1.4 && z > 1.3 && z < 3.8) || (Math.abs(x) < 2.7 && y > -1 && y < 1.75 && z > 7 && z < 13.2) || (Math.abs(x) > WELL.x0 && Math.abs(x) < WELL.x1 && y < -2.55 && z > 1.7 && z < 5.4),
    noShadow: ['Glass', 'GlassClear', 'Accent', 'Screen', 'Decal', 'NavWhite', 'NavCyan', 'EngineGlow', 'Orange'],
    maxEdge: 1.5,
    uv: (material, p, n) => {
      if (material.name === 'Decal') return decalUV(p);
      const l = Math.hypot(...n) || 1, up = n[1] / l;
      if (up > 0.42) return [across(p[2]), 1 - (ROW.top + Math.abs(p[0]) * K) / SHEET];
      if (up < -0.5) return [across(p[2]), 1 - (ROW.below + Math.abs(p[0]) * K) / SHEET];
      if (n[2] / l > 0.55) return [(Math.abs(p[0]) * K) / SHEET, 1 - (ROW.front + clamp(TOP_Y - p[1], 0, 6.7) * K) / SHEET];
      if (Math.abs(n[2] / l) > 0.8) return PLAIN;
      return [across(p[2]), 1 - (ROW.side + clamp(TOP_Y - p[1], 0, 6.7) * K) / SHEET];
    },
  });
  // Back to flight: legs folded with their skids level, doors shut.
  for (const k of ['RF', 'LF']) { gear[k].rotation.x = STOW.front; feet[k].rotation.x = -STOW.front; }
  for (const k of ['RB', 'LB']) { gear[k].rotation.x = STOW.rear; feet[k].rotation.x = -STOW.rear; }
  return root;
}
