// MISC Starfarer, modelled by hand from public reference views (top, side, front, rear, below and
// landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are drawn
// here. Unofficial fan model.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 101 × 46 × 22 m.
// Named nodes for the app: "Ramp" (belly ramp, hinged at its aft edge: turning about +X lowers its
// front end), "Gear_*" and "GearAft_*" (arms of the four skids, stored level in the feet), "Foot_*"
// (the skids, which turn back by as much to stay level). "EngineGlow" lights up with engine power.

import { detailKit, bake, curve, rounded, clamp } from '../asgard/detail.js';

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// MARK: - Measures
// From the straight views: 17.84 px a metre in 1920 px wide images, corrected for the distance of
// the camera (about 330 m from the side, top and below; 245 m from the front).

// Long hulls on each side of the spine: [z, value].
const podTop = curve([[35.6, 5.0], [34.8, 5.8], [33.8, 6.6], [31.9, 7.95], [30.4, 8.95], [29.4, 9.55], [28.4, 9.85], [26, 9.95], [15, 9.95], [8, 9.8], [3, 9.55], [0, 9.3], [-2, 9.0], [-5, 8.4], [-8, 7.7], [-10, 7.25], [-12, 7.0], [-25, 6.85], [-35, 6.7], [-45, 6.4], [-49, 5.95]]);
const podOut = curve([[35.6, 11.15], [34, 11.65], [32, 12.15], [30, 12.45], [28, 12.6], [3, 12.55], [-5, 12.35], [-10, 12.1], [-20, 11.8], [-30, 11.55], [-49, 10.9]]);
const podIn = curve([[35.6, 6.9], [34, 6.5], [32, 6.15], [30, 5.98], [28, 5.92], [-45, 5.95], [-49, 6.1]]);
const podLow = curve([[35.6, 0.6], [24, -9.3], [22, -9.6], [3, -9.6]]);
// Deck between them, and the arch line where the upper wings meet the hulls.
const deckTop = curve([[30.8, 0.5], [29.6, 2.6], [28.6, 4.1], [27.3, 5.75], [26, 7.05], [24.8, 7.75], [23.5, 8.05], [18, 8.1], [4, 7.75], [-8, 7.2], [-16, 6.7]]);
const archY = curve([[28.4, 2.2], [27.6, 3.7], [27, 4.7], [25.8, 5.8], [24.2, 6.4], [21, 6.65], [12.5, 6.45], [9.7, 6.05], [6.8, 5.2], [3.9, 4.1], [0, 3.25], [-4, 2.85], [-9, 2.5]]);
const wingTop = (x, z) => archY(z) - Math.max(0, x - 12.4) * curve([[27, 0.54], [15, 0.56], [6, 0.4], [0, 0.14], [-9, 0.03]])(z);
const wingLow = (x, z) => Math.min(wingTop(x, z) - 0.7, 0.05 + Math.max(0, 18.6 - x) * 0.2 + Math.max(0, 4 - z) * 0.12);

const GROUND = -11.8, SOLE = -10.05;
const ARM = 2.2, FOLD = Math.asin((SOLE - GROUND) / ARM); // 1.75 m of travel
const HOLD = { back: 3.5, front: 16.7, half: 5.25 };

// MARK: - Textures
const SHEET = 2048, K = 20, FRONT = 25;
const ROW = { top: 0, side: 472, below: 936, front: 1410 };
const STEEL = '#8b9093', DARK = '#4b4e53', NIGHT = '#212327', PALE = '#d2d5d6', AMBER = '#d99b2b', ORANGE = '#c8492a';

const sheetUV = (p, n) => {
  const u = ((51.2 - p[2]) * K) / SHEET, x = Math.min(23.4, Math.abs(p[0]));
  // Slopes that change direction midway keep one projection: front of the spine, rear legs.
  if (x < 6.05 && p[2] > 21 && p[2] < 31.7 && p[1] > 0 && n[1] > 0.05 && Math.abs(n[0]) < 0.7) return [u, 1 - (ROW.top + x * K) / SHEET];
  const leg = p[2] < -11 && p[2] > -31 && x > 15 && p[1] < 3.2 && n[0] !== 0 && Math.abs(n[2]) < 0.82;
  if (leg) return [u, 1 - (ROW.side + (12 - clamp(p[1], -11, 12)) * K) / SHEET];
  if (Math.abs(n[2]) > 0.82) return [((n[2] > 0 ? 0 : 1000) + x * FRONT) / SHEET, 1 - (ROW.front + (12 - clamp(p[1], -11, 12)) * FRONT) / SHEET];
  if (n[1] > 0.5) return [u, 1 - (ROW.top + x * K) / SHEET];
  if (n[1] < -0.55) return [u, 1 - (ROW.below + x * K) / SHEET];
  return [u, 1 - (ROW.side + (12 - clamp(p[1], -11, 12)) * K) / SHEET];
};

function painter(g, rnd) {
  const path = (p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const seam = (p, width = 0.07, color = 'rgba(20,22,25,0.7)') => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const fill = (p, color) => { path(p); g.fillStyle = color; g.fill(); };
  const rect = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x - w / 2, y - h / 2, w, h); };
  const pill = (x, y, w, h, color, width = 0) => { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) / 2); if (width) { g.strokeStyle = color; g.lineWidth = width; g.stroke(); } else { g.fillStyle = color; g.fill(); } };
  const frame = (x, y, w, h, r = 0.15, width = 0.06, color = 'rgba(20,22,25,0.7)') => { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r); g.strokeStyle = color; g.lineWidth = width; g.stroke(); };
  const hazard = (x, y, w, h, color = NIGHT) => {
    g.save(); g.beginPath(); g.rect(x - w / 2, y - h / 2, w, h); g.clip();
    for (let i = -h * 2; i < w + h; i += 0.72) fill([[x - w / 2 + i, y + h / 2], [x - w / 2 + i + 0.36, y + h / 2], [x - w / 2 + i + 0.36 + h, y - h / 2], [x - w / 2 + i + h, y - h / 2]], color);
    g.restore();
  };
  /** Irregular riveted plates over a region, with worn patches. */
  const plates = (region, color, { size = 4.2, tone = 0.16, wear = 1, ink = 0.5 } = {}) => {
    g.save(); path(region); g.fillStyle = color; g.fill(); g.clip();
    const xs = region.map((p) => p[0]), ys = region.map((p) => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0;
    for (let i = 0; i < W * H * 0.42 * wear; i++) {
      const x = x0 + rnd() * W, y = y0 + rnd() * H, r = 0.4 + rnd() * 1.9, dark = rnd() < 0.62;
      const s = g.createRadialGradient(x, y, 0, x, y, r);
      const c = dark ? '40,43,47' : '232,235,236', a = 0.08 + rnd() * 0.2;
      s.addColorStop(0, `rgba(${c},${a})`); s.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const split = (x, y, w, h, depth) => {
      const sx = w > size, sy = h > size * 0.5;
      if ((!sx && !sy) || (depth > 3 && rnd() < 0.2)) {
        g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * tone})` : `rgba(255,255,255,${rnd() * tone})`;
        g.fillRect(x, y, w, h);
        g.strokeStyle = `rgba(28,30,33,${ink})`; g.lineWidth = 0.05; g.strokeRect(x, y, w, h);
        g.strokeStyle = 'rgba(240,243,244,0.22)'; g.lineWidth = 0.05; g.strokeRect(x + 0.06, y + 0.06, w, h);
        const k = rnd();
        if (w > 1 && h > 0.9 && k < 0.3) { g.fillStyle = 'rgba(25,27,30,0.5)'; for (let i = x + 0.2; i < x + w - 0.1; i += 0.3) { g.fillRect(i, y + 0.18, 0.06, 0.06); g.fillRect(i, y + h - 0.2, 0.06, 0.06); } }
        else if (k < 0.335 && w > 1.2 && h > 0.8) { pill(x + w * 0.5, y + h * 0.4, 0.55, 0.16, NIGHT); pill(x + w * 0.5, y + h * 0.4 + 0.25, 0.55, 0.16, NIGHT); }
        else if (k < 0.45 && w > 1.6 && h > 1) frame(x + w * 0.5, y + h * 0.5, w * 0.5, h * 0.5);
        else if (k < 0.49) fill([[x + 0.3, y + 0.25], [x + 0.55, y + 0.38], [x + 0.3, y + 0.51]], AMBER);
        return;
      }
      const t = 0.3 + rnd() * 0.4;
      if (sx && (!sy || w > h * 1.6)) { split(x, y, w * t, h, depth + 1); split(x + w * t, y, w * (1 - t), h, depth + 1); }
      else { split(x, y, w, h * t, depth + 1); split(x, y + h * t, w, h * (1 - t), depth + 1); }
    };
    split(x0, y0, W, H, 0);
    g.restore();
  };
  return { seam, fill, rect, pill, frame, hazard, plates, path };
}

const canvasOf = (size) => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };

function hullSheet(THREE) {
  const canvas = canvasOf(SHEET), g = canvas.getContext('2d');
  const { seam, fill, rect, pill, frame, hazard, plates } = painter(g, random(41));
  g.fillStyle = STEEL; g.fillRect(0, 0, SHEET, SHEET);
  const row = (top, bottom, fn) => { g.save(); g.beginPath(); g.rect(0, top, SHEET, bottom - top); g.clip(); g.setTransform(-K, 0, 0, K, 51.2 * K, top); fn(); g.restore(); };
  const all = (y1, color = STEEL, o) => plates([[51.2, 0], [-51.2, 0], [-51.2, y1], [51.2, y1]], color, o);

  // From above: (z, distance from the centre line).
  row(ROW.top, ROW.side, () => {
    all(23.6);
    // Long hulls: seams along the rounded edges, cross ribs.
    seam([[29.5, 7.1], [-37, 7.1]], 0.09, 'rgba(230,233,234,0.7)'); seam([[29.5, 11.7], [-4, 11.7], [-34, 10.7]], 0.09, 'rgba(230,233,234,0.7)');
    for (const z of [29.6, 28, 19.8, 14.1, 9.8, 5, -2.4, -5.5, -11, -15, -20.4, -28.7, -33.3]) seam([[z, 5.9], [z, 12.6]], 0.08);
    for (const z of [-6.9, -8.4]) { fill([[z, 10.9], [z - 1.25, 10.9], [z - 1.25, 11.9], [z, 11.9]], DARK); frame(z - 0.62, 11.4, 1.25, 1, 0.05); }
    fill([[-5.5, 11.6], [-6.4, 11.6], [-6.4, 11.45], [-6.8, 11.7], [-6.4, 11.95], [-6.4, 11.8], [-5.5, 11.8]], AMBER);
    hazard(-15.7, 8.9, 0.8, 1.7); rect(11.2, 11.4, 2.2, 0.4, NIGHT); for (const y of [10.2, 10.7]) pill(12.7, y, 0.36, 0.36, DARK);
    for (const z of [-26.4, -27.4, -28.3]) frame(z, 7.6, 0.8, 0.5, 0.15);
    // Head and neck: dark crown, escape hatches.
    plates([[51.2, 0], [39.5, 0], [39.5, 1.85], [49, 1.65], [51.2, 1.6]], DARK, { size: 5 });
    seam([[39.5, 0], [39.5, 6]], 0.16, NIGHT); fill([[39.4, 0], [29, 0], [29, 2.55], [32, 2.55], [33.5, 2.1], [39.4, 1.9]], DARK);
    for (const z of [35.7, 33.2, 30.7]) { fill([[z + 0.8, 3.1], [z - 0.8, 3.1], [z - 0.8, 4.9], [z + 0.8, 4.9]], DARK); frame(z, 4, 1.65, 1.85, 0.25, 0.1, AMBER); frame(z, 4, 1.5, 1.7, 0.25, 0.1, DARK); }
    fill([[38, 4.65], [37.2, 4.65], [37.2, 4.5], [36.9, 4.72], [37.2, 4.95], [37.2, 4.8], [38, 4.8]], AMBER);
    // Spine: dark, narrow in the middle of the deck.
    fill([[30.4, 0], [30.4, 2.6], [24.6, 3], [24.6, 5.9], [20, 5.6], [18, 4.9], [14, 3.9], [11.5, 2.3], [9.5, 1.35], [4.5, 1.3], [3.3, 1.7], [1.2, 2.7], [-1.5, 3.2], [-10, 3.5], [-10, 0]], DARK);
    for (const z of [13, 7, 1.8]) seam([[z, 1.4], [z, 5.9]], 0.07);
    // Tail engine housing, its dark ends.
    fill([[-9.7, 0], [-11, 0], [-11, 5.3], [-9.7, 5.3]], DARK); fill([[-20.6, 0], [-23.6, 0], [-23.6, 5], [-20.6, 5]], DARK); frame(-11.9, 2.1, 0.5, 0.8, 0.1, 0.3, DARK);
    seam([[-11, 2.7], [-17, 2.6], [-20.6, 2.2]], 0.07);
    // Arch: dark middle.
    fill([[-36, 0], [-44, 0], [-44, 4.4], [-36, 4.4]], DARK);
    // Upper wings and engine nacelles.
    hazard(19, 14.7, 0.01, 0.01); fill([[19.2, 14.55], [16.9, 14.55], [16.9, 14.75], [19.2, 14.75]], AMBER);
    fill([[21.1, 13.2], [21.1, 14.3], [20.3, 14.9], [16.8, 14.9], [16.8, 13.2]], 'rgba(45,48,52,0.45)');
    fill([[-13.5, 13], [-16.5, 13], [-16.5, 20], [-13.5, 20]], DARK); for (const z of [-22.4, -25, -28]) seam([[z, 13.3], [z, 19.2]], 0.08);
  });
  // From the side: (z, 12 − y).
  row(ROW.side, ROW.below, () => {
    const Y = (y) => 12 - y;
    all(23);
    seam([[29, Y(8.45)], [5, Y(8.4)], [-2, Y(7.6)], [-10, Y(5.9)], [-49, Y(5.2)]], 0.09, 'rgba(230,233,234,0.7)');
    fill([[28, Y(8.4)], [-3, Y(7.4)], [-10, Y(5.8)], [-10, Y(5.5)], [-3, Y(7)], [28, Y(8)]], 'rgba(50,53,57,0.45)');
    frame(16.1, Y(7.1), 2.6, 0.75, 0.1, 0.1); fill([[17.3, Y(7.4)], [14.9, Y(7.4)], [14.9, Y(6.8)], [17.3, Y(6.8)]], NIGHT);
    for (const [z, y] of [[27.2, 7.8], [27.2, 7.5], [-2.6, 4.9], [-2.6, 4.65]]) pill(z, Y(y), 0.6, 0.18, NIGHT);
    for (const y of [1.85, 1.25, 0.65]) { pill(31.1, Y(y), 0.44, 0.44, NIGHT); pill(31.1, Y(y), 0.24, 0.24, PALE); }
    for (const z of [3, 2.4]) pill(z, Y(6.2), 0.42, 0.42, NIGHT);
    for (const z of [-3.1, -4.5]) frame(z, Y(3.4), 1.1, 0.7, 0.08); rect(-5.4, Y(3.3), 0.3, 0.3, AMBER);
    seam([[33.4, Y(4.2)], [29.2, Y(4.2)]], 0.08); seam([[32, Y(4.2)], [32, Y(-3)]], 0.08); seam([[29.6, Y(8.6)], [29.6, Y(5.4)], [28, Y(3)]], 0.08);
    // Lower side pods: dark front, hazard label, curved seam.
    fill([[27.6, Y(-1.8)], [24.6, Y(-2.2)], [24.6, Y(-7)], [27.6, Y(-6.6)]], 'rgba(52,55,59,0.6)');
    hazard(19, Y(-5.8), 0.9, 1.5); seam([[24, Y(-2.6)], [5.4, Y(-2.45)]], 0.1); seam([[24, Y(-6.7)], [5.4, Y(-6.2)]], 0.1);
    seam([[15, Y(-6.6)], [14, Y(-5.6)], [12, Y(-4.9)], [5.4, Y(-4.4)]], 0.08); for (const z of [12.3, 11.3, 10.3]) frame(z, Y(-6.7), 0.85, 0.6, 0.1);
    fill([[21.7, Y(-2.2)], [20.2, Y(-2.2)], [20.2, Y(-2.32)], [21.7, Y(-2.32)]], AMBER);
    // Rear legs.
    { const c = [[-15.6, Y(2.2)], [-15.9, Y(0.4)], [-16.8, Y(-1.1)], [-18.2, Y(-2.2)], [-20, Y(-3.1)], [-23.4, Y(-4.2)]]; fill([...c, [-26, Y(-1.6)], [-29, Y(2.2)]], 'rgba(48,51,55,0.32)'); seam(c, 0.08); }
    fill([[-13.8, Y(4.9)], [-16.5, Y(4.9)], [-16.5, Y(7)], [-13.8, Y(7)]], DARK);
    hazard(-13.6, Y(-7.1), 0.8, 1.5); for (const z of [-22, -22.7]) pill(z, Y(2.35), 0.5, 0.36, DARK); pill(-25.8, Y(4.4), 5.7, 1.0, NIGHT, 0.08); pill(-28.3, Y(4.2), 0.26, 0.36, ORANGE);
  });
  // From below.
  row(ROW.below, ROW.front, () => {
    all(23.6);
    fill([[14.3, 6.5], [3, 6.5], [3, 14], [14.3, 14]], DARK); frame(8.6, 10.2, 11.3, 7.5, 0.9, 0.09);
    seam([[18.4, 0], [18.7, 6], [20, 9.4], [22, 10.8], [25, 11.2]], 0.1); seam([[25, 0], [25, 6.4]], 0.08);
    for (const z of [10, 10.6]) pill(z - 0.2, 16.7, 0.01, 0.01, DARK); for (const x of [16, 16.5, 17]) pill(9.8, x, 0.36, 0.36, NIGHT); frame(12.6, 16.6, 5.6, 2, 0.3);
    seam([[21, 19.6], [4, 18.6]], 0.08);
  });
  // End faces: from ahead, then from astern.
  for (const u of [0, 1000]) {
    g.save(); g.beginPath(); g.rect(u, ROW.front, 640, SHEET - ROW.front); g.clip(); g.setTransform(FRONT, 0, 0, FRONT, u, ROW.front);
    plates([[0, 0], [24, 0], [24, 23], [0, 23]], STEEL, { size: 3.4 });
    if (!u) { rect(15.7, 14.6, 0.08, 6, 'rgba(25,27,30,0.7)'); seam([[13.8, 12.7], [17.6, 14.1]], 0.08); }
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; texture.userData.mimeType = 'image/webp';
  return texture;
}

const TILE = 10;
function plateTexture(THREE) {
  const canvas = canvasOf(512), g = canvas.getContext('2d');
  g.setTransform(51.2, 0, 0, 51.2, 0, 0);
  painter(g, random(9)).plates([[0, 0], [TILE, 0], [TILE, TILE], [0, TILE]], '#eef0f1', { size: 4.5, tone: 0.09, wear: 0.9, ink: 0.3 });
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.userData.mimeType = 'image/webp';
  return t;
}

// MARK: - The ship
export function buildStarfarer(THREE) {
  const sheet = hullSheet(THREE), panels = plateTexture(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.35, roughness: 0.5, ...extra });
  const M = {
    hull: mat('Hull', 0xe2e4e6, { map: sheet, metalness: 0.45, roughness: 0.42 }),
    plain: mat('Plain', 0x7f8487, { map: panels, metalness: 0.45, roughness: 0.42 }),
    grey: mat('Grey', 0x565a5f, { map: panels, roughness: 0.5 }),
    dark: mat('Dark', 0x3b3e43, { map: panels, roughness: 0.52 }),
    tank: mat('Tank', 0x33363b, { metalness: 0.35, roughness: 0.48 }),
    black: mat('Black', 0x141518, { roughness: 0.7 }),
    steel: mat('Steel', 0xb9bdc0, { metalness: 0.75, roughness: 0.3 }),
    orange: mat('Orange', 0xc4421f, { roughness: 0.45 }),
    amber: mat('Amber', 0xd99a24, { roughness: 0.5 }),
    seat: mat('Seat', 0x5c6a72, { roughness: 0.8 }),
    crate: mat('Crate', 0x3f6f78, { roughness: 0.6 }),
    glass: mat('Glass', 0x16232c, { metalness: 0.4, roughness: 0.08, transparent: true, opacity: 0.55 }),
    screen: mat('Screen', 0x39a8d8, { emissive: 0x2a90c8, emissiveIntensity: 1.1 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xfff0d0, emissiveIntensity: 1.6 }),
    red: mat('NavRed', 0xff3030, { emissive: 0xff1a0a, emissiveIntensity: 2 }),
    glow: mat('EngineGlow', 0x123f9c, { emissive: 0x1554e8, emissiveIntensity: 1.35 }),
  };
  const root = new THREE.Group();
  root.name = 'MISCStarfarer';
  const kit = detailKit(THREE, root);
  let ctx = root;
  const into = (g, fn) => { const old = ctx; ctx = g; fn(g); ctx = old; return g; };
  const here = (make, i) => (...a) => { a[i] = { parent: ctx, ...a[i] }; return make(...a); };
  const shell = here(kit.shell, 4), skin = here(kit.skin, 2), loft = here(kit.loft, 2), slab = here(kit.slab, 4), prism = here(kit.prism, 4), lathe = here(kit.lathe, 6), cylinder = here(kit.cylinder, 7);
  const block = here(kit.box, 7);
  /** Plain corners on small parts, where a chamfer would not be seen. */
  const box = (w, h, l, x, y, z, material, options = {}) => {
    if (Math.max(w, h, l) > 1.8 && Math.min(w, h, l) > 0.3) return block(w, h, l, x, y, z, material, { bevel: 0.08, ...options });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), material);
    m.userData.crease = 20; m.position.set(x, y, z);
    if (options.turn) m.rotation.set(...options.turn);
    (options.parent ?? ctx).add(m);
    return m;
  };
  const at = (x, y, z, turn, fn, name = '') => { const g = kit.group(name, x, y, z, ctx); g.rotation.set(...turn); return into(g, fn); };
  /** Built on the port side and mirrored on the other; `s` tells which. */
  const sym = (fn) => { fn(1); const g = kit.group('', 0, 0, 0, ctx); g.scale.x = -1; into(g, () => fn(-1)); };
  const V = (p) => new THREE.Vector3(...p);
  /** Round pipe through points, bends cut in `cut` metres. */
  const pipe = (points, r, material, { segments = 8, cut = 0, closed = false, ...options } = {}) => {
    let p = points.map(V);
    if (cut) {
      const out = [p[0]];
      for (let i = 1; i + 1 < p.length; i++) {
        const a = p[i - 1].clone().sub(p[i]), b = p[i + 1].clone().sub(p[i]);
        const s = p[i].clone().add(a.setLength(Math.min(cut, a.length() * 0.45))), e = p[i].clone().add(b.setLength(Math.min(cut, b.length() * 0.45)));
        for (let k = 0; k <= 4; k++) { const t = k / 4; out.push(s.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p[i], 2 * t * (1 - t)).addScaledVector(e, t * t)); }
      }
      p = [...out, p.at(-1)];
    }
    let u = null;
    const n = p.length;
    const rings = p.map((c, i) => {
      const d = (p[i + 1] ?? (closed ? p[(i + 1) % n] : c)).clone().sub(p[i - 1] ?? (closed ? p[n - 1] : c)).normalize();
      u ??= new THREE.Vector3().crossVectors(Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), d);
      u.addScaledVector(d, -u.dot(d)).normalize();
      const v = new THREE.Vector3().crossVectors(d, u);
      return Array.from({ length: segments }, (_, k) => { const a = ((k + 0.5) / segments) * Math.PI * 2; return c.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).toArray(); });
    });
    if (closed) rings.push(rings[0]);
    return skin(rings, material, { crease: 60, caps: closed ? [false, false] : [true, true], ...options });
  };
  /** Rounded rectangle [x0..x1] × [y0..y1] with top and bottom radii. */
  const rr = (x0, x1, y0, y1, rt, rb = rt) => [[x0, y0, rb], [x1, y0, rb], [x1, y1, rt], [x0, y1, rt]];
  /** Collar: a rim with thickness `t` around an outline of [x, y] points, from z0 to z1. */
  const collar = (outline, t, z0, z1, material, options = {}) => {
    const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length, cy = outline.reduce((s, p) => s + p[1], 0) / outline.length;
    const w = Math.max(...outline.map((p) => Math.abs(p[0] - cx))), h = Math.max(...outline.map((p) => Math.abs(p[1] - cy)));
    const inner = (d) => outline.map(([x, y]) => [cx + (x - cx) * (1 - d / w), cy + (y - cy) * (1 - d / h)]);
    const b = Math.min(0.12, t / 3), ring = (d, z) => inner(d).map(([x, y]) => [x, y, z]);
    return skin([ring(0, z0), ring(0, z1 - b), ring(b, z1), ring(t - b, z1), ring(t, z1 - b), ring(t, z0), ring(0, z0)], material, { caps: [false, false], crease: 35, ...options });
  };
  /** Oval louvred thruster vent lying on local +Y. */
  const vent = (l = 2.1, w = 1, frame = M.steel) => {
    const oval = (a, b) => rounded([[-b / 2, -a / 2], [b / 2, -a / 2], [b / 2, a / 2], [-b / 2, a / 2]], b * 0.45, 4);
    shell(oval(l + 0.7, w + 0.6), 0.1, -0.3, M.dark, { cell: 9, round: 0.09 });
    shell(oval(l, w), 0.2, -0.1, frame, { cell: 9, round: 0.09 });
    shell(oval(l - 0.3, w - 0.3), 0.21, 0.1, M.black, { cell: 9, round: 0 });
    for (let i = 0; i < 9; i++) box(w * 0.55, 0.1, 0.06, 0, 0.22, (i - 4) * (l - 0.7) / 8, M.grey);
  };
  /** Twin gun, muzzles toward +Z. */
  const gun = (l) => {
    box(0.42, 0.5, l * 0.42, 0, 0, -l * 0.14, M.steel); box(0.5, 0.26, l * 0.2, 0, 0.1, -l * 0.02, M.grey); box(0.3, 0.3, l * 0.2, 0, -0.05, l * 0.14, M.dark);
    cylinder(0.12, l * 0.42, 0, 0.05, l * 0.36, M.dark, 'z', { segments: 8 }); cylinder(0.17, 0.4, 0, 0.05, l * 0.55, M.black, 'z', { segments: 8 });
    for (let i = 0; i < 4; i++) box(0.46, 0.09, 0.09, 0, 0.28, -l * 0.28 + i * 0.26, M.dark);
  };
  /** Work light with its little hood, toward local +Z. */
  const spot = (x, y, z, turn = 0) => { box(0.4, 0.26, 0.5, x, y, z, M.steel, { turn: [0, turn, 0] }); box(0.3, 0.16, 0.1, x + Math.sin(turn) * 0.27, y, z + Math.cos(turn) * 0.27, M.lamp, { turn: [0, turn, 0] }); };

  // MARK: Long hulls
  const podSection = (z, low = podLow(z)) => {
    const t = podTop(z), xi = podIn(z), xo = podOut(z), r = Math.min(1.9, (t - (z < 3.6 ? 1.7 : low)) * 0.3);
    return { z, p: [[xi, low, 0.35], [xo, low, 0.6], [xo, t, r], [xi, t, r]] };
  };
  sym(() => {
    loft([35.6, 34.8, 33.8, 32.6, 31.4, 30.2, 29.4, 28.6, 27.6, 26, 24, 22, 15, 9, 5.5, 3.4].map((z) => podSection(z)), M.hull, { steps: 5, crease: 32 });
    loft([3.6, 1.5, 0, -2, -4, -6, -8, -9.5, -11, -13, -20, -28, -35.6].map((z) => podSection(z, 1.7)), M.hull, { steps: 5, crease: 32 });
    loft([-35.6, -40, -44.2].map((z) => podSection(z, 1.35)), M.hull, { steps: 5, crease: 32 });
    // Tail hood, open astern: roof and two cheeks cut on a curve.
    const cheek = curve([[-44.2, 1.35], [-44.7, 2.6], [-45.4, 3.5], [-46.5, 4.2], [-48, 4.6], [-48.8, 5.2], [-49.6, 5.75]]);
    skin([-44.2, -44.7, -45.4, -46.5, -48, -48.8, -49.6].map((z) => {
      const y = cheek(z), t = podTop(Math.max(-49, z)), a = podIn(Math.max(-49, z)), b = podOut(Math.max(-49, z)), r = 1.42, e = 0.28;
      const arc = (d) => { const R = r - d, q0 = Math.asin(clamp(1 - (t - d - y) / R, 0, 0.95)), out = []; const half = []; for (let k = 0; k <= 6; k++) { const q = q0 + (k / 6) * (Math.PI / 2 - q0); half.push([R * (1 - Math.cos(q)), t - d - R * (1 - Math.sin(q))]); } half.unshift([half[0][0], Math.min(y, half[0][1])]); for (const [u, v] of half) out.push([a + d + u, v]); for (const [u, v] of half.reverse()) out.push([b - d - u, v]); return out; };
      return [...arc(0), ...arc(e).reverse()].map(([x, yy]) => [x, yy, z]);
    }), M.hull, { crease: 32, caps: [false, true] });
    pipe([-44.2, -44.7, -45.4, -46.5, -48, -48.8, -49.5].map((z) => [podOut(z) - 0.12 - Math.max(0, cheek(z) - 4.9) * 0.9, cheek(z), z]), 0.14, M.steel, { segments: 5 });
    pipe([-44.2, -44.7, -45.4, -46.5, -48, -48.8, -49.5].map((z) => [podIn(z) + 0.12 + Math.max(0, cheek(z) - 4.9) * 0.9, cheek(z), z]), 0.14, M.steel, { segments: 5 });
    slab([[-42, 1.5], [-44.4, 1.6], [-48.9, 2.85], [-49, 4.7], [-42, 5.6]], 6.95, 10.05, M.plain, { bevel: 0.25 });
    for (const x of [8.2, 8.8]) slab([[-44, 1.35], [-49.15, 2.6], [-49.2, 4.75], [-48.9, 4.75], [-48.8, 2.9], [-44, 1.7]], x - 0.14, x + 0.14, M.steel, { bevel: 0.05 });
    box(0.06, 0.3, 0.1, 10.0, 3.4, -48.9, M.red);
    // Intake: rim, black well, louvred scoop curving down and aft.
    collar(rounded(rr(7.0, 11.05, 0.35, 5.35, 0.9), 0.9, 4), 0.36, 34.9, 36.35, M.dark);
    prism(rounded(rr(7.3, 10.75, 0.6, 5.1, 0.7), 0.7, 3), 35.5, 35.68, M.black);
    for (const x of [7.75, 10.3]) for (const [y, h] of [[4.4, 0.7], [2.9, 1.5], [1.35, 1.1]]) box(0.62, h, 0.1, x, y, 35.72, M.dark);
    const spine = [[5.1, 35.4, 0.5], [4.6, 36.1, 0.75], [3.6, 36.75, 0.9], [2.2, 37.0, 0.95], [0.6, 36.9, 0.95], [-0.8, 36.05, 0.95], [-2.0, 34.7, 0.93], [-2.8, 33.75, 0.8], [-3.05, 33.3, 0.55]];
    skin(spine.map(([y, z, w], i) => {
      const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      return rounded([[-w, 0], [w, 0], [w, -1.5], [-w, -1.5]], 0.28, 2).map(([x, d]) => [9.05 + x, y - n[0] * -d * 1, z + n[1] * d]);
    }), M.dark, { crease: 35 });
    const path = curve(spine.map(([y, z]) => [y, z]));
    for (let i = 0; i < 24; i++) { const y = 3.35 - i * 0.25, z = path(y), a = Math.atan2(path(y + 0.2) - path(y - 0.2), 0.4); box(1.5, 0.27, 0.05, 9.05, y, z - 0.02, M.black, { turn: [a, 0, 0] }); box(1.44, 0.07, 0.16, 9.05, y, z + 0.03, M.grey, { turn: [a, 0, 0] }); }
    pipe([[7.95, 3.1, 35.8], [7.95, 1.8, 36.1], [8.15, 1.5, 36.2]], 0.1, M.steel, { segments: 6 });
    box(1.3, 0.14, 0.3, 9.05, -3.45, 32.0, M.lamp, { turn: [0.7, 0, 0] });
    // Blister on top.
    loft([[27.9, 0.35, 0.05], [27, 0.75, 0.5], [25, 1.0, 0.85], [22, 1.1, 1.0], [19, 1.05, 0.7], [17.4, 0.8, 0.3], [16.8, 0.4, 0.05]].map(([z, w, h]) => ({ z, p: [[9.3 - w - 0.35, 9.7, 0.02], [9.3 + w + 0.35, 9.7, 0.02], [9.3 + w, 9.8 + h, 0.3], [9.3 - w, 9.8 + h, 0.3]] })), M.hull, { crease: 40 });
    at(9.3, 10.75, 24.3, [0.03, 0, 0], () => vent(2.1, 0.9)); at(9.3, 10.72, 20.4, [-0.06, 0, 0], () => { shell(rounded([[-0.5, -1.7], [0.5, -1.7], [0.5, 1.7], [-0.5, 1.7]], 0.48, 4), 0.12, -0.2, M.dark, { cell: 9, round: 0.08 }); for (const z of [-1.1, 1.1]) cylinder(0.24, 0.12, 0, 0.14, z, M.steel, 'y', { segments: 10 }); });
    box(1.0, 0.3, 0.12, 9.3, 10.0, 27.75, M.lamp);
    // Inner face of the stern part: dark wall with a long slot.
    box(0.16, 3.4, 15, 5.93, 4.0, -28.2, M.dark, { bevel: 0.05 }); box(0.1, 0.5, 9, 5.84, 4.7, -29.5, M.black); box(0.12, 0.08, 9.2, 5.8, 5.0, -29.5, M.grey);
    for (const z of [13.4, 7.5, 1.9]) spot(5.75, 8.35, z, -Math.PI / 2);
    // Side fittings: sensor post near the wing tail, small lights.
    slab([[-5.8, 3.0], [-7.1, 3.0], [-7.2, 4.3], [-5.5, 4.3]], 12.2, 13.0, M.steel, { bevel: 0.08 }); box(0.3, 1.2, 0.3, 12.6, 2.4, -6.6, M.dark);
    // Belt under the hull: rail that carries the tanks.
    box(3.6, 0.9, 34, 8.6, 1.15, -25, M.dark); for (const x of [6.9, 10.3]) { box(0.34, 0.34, 33, x, 0.5, -24.8, M.grey); box(0.1, 0.12, 30, x + 0.2, 0.85, -24, M.orange); }
    for (let i = 0; i < 11; i++) box(4.2, 0.4, 0.4, 8.6, 0.6, -10.5 - i * 2.9, M.grey);
    pipe([[11.2, 0.9, 2.5], [11.2, 0.9, -28]], 0.16, M.steel, { segments: 6 }); pipe([[6.1, 0.8, 1], [6.1, 0.8, -28]], 0.13, M.steel, { segments: 6 });
  });

  // MARK: Spine and deck
  loft([30.8, 30.2, 29.6, 28.6, 27.3, 26, 24.8, 23.5, 20, 12, 4, -3, -8, -16].map((z) => { const y = deckTop(z); return { z, p: [[-6, Math.min(y - 0.5, z > 3 ? -2.9 : 0.8), 0.02], [6, Math.min(y - 0.5, z > 3 ? -2.9 : 0.8), 0.02], [6, y - 0.1, 0.5], [-6, y - 0.1, 0.5]] }; }), M.hull, { crease: 30 });
  // Raised spine from the neck up to the turret.
  loft([31.6, 30.6, 29.6, 28.4, 27.2, 26, 24.8, 23.4, 21].map((z) => { const y = deckTop(z) + 0.8, w = 2.75 + Math.max(0, 26 - z) * 0.1; return { z, p: [[-w, y - 3, 0.02], [w, y - 3, 0.02], [w, y, 0.55], [-w, y, 0.55]] }; }), M.hull, { crease: 32 });
  sym(() => { pipe([30.4, 29.6, 28.6, 27.3, 26, 24.8].map((z) => [2.95, deckTop(z) + 0.25, z]), 0.2, M.dark, { segments: 6 }); spot(5.3, 6.6, 26.8, -1.2); });
  // Turret ring: pale step, dark half collar around its back.
  lathe([[3.85, 0], [3.65, 0.75], [3.35, 0.95], [0, 0.95]], 0, 7.95, 21.3, M.plain, 'y', { segments: 40 });
  lathe([[3.05, 0.9], [3.0, 1.12], [2.5, 1.12], [2.45, 0.95]], 0, 7.95, 21.3, M.black, 'y', { segments: 32 });
  skin(Array.from({ length: 21 }, (_, i) => { const a = -0.12 + (i / 20) * (Math.PI + 0.24), h = 0.85 * Math.min(1, 0.55 + Math.sin(a) * 1.2); return [[4.7, 0], [5.85, 0], [5.75, h], [5.4, h + 0.18], [4.95, h + 0.1], [4.7, h * 0.4]].map(([r, y]) => [Math.cos(a) * r, 7.95 + y, 21.3 - Math.sin(a) * r]); }), M.dark, { crease: 40 });
  sym(() => { box(1.1, 0.9, 1.5, 5.3, 8.3, 23.6, M.dark); box(0.42, 0.2, 6.5, 0.55, deckTop(7) - 0.02, 7, M.grey); box(0.26, 0.1, 6.2, 0.55, deckTop(7) + 0.1, 7, M.black); });
  // Hump, then the housing of the tail engine.
  const dome = (w, y, h) => { const out = [[-w, y - 1.2], [w, y - 1.2]]; for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI, c = Math.cos(a), s = Math.sin(a); out.push([w * Math.sign(c) * Math.abs(c) ** 0.55, y + h * s ** 0.6]); } return out; };
  skin([[3.7, 0.7, 0.1], [2.8, 2.2, 0.5], [1.4, 3.4, 0.85], [-0.6, 4.2, 1.1], [-3, 4.7, 1.25], [-7, 4.95, 1.3], [-10.6, 5.05, 1.35]].map(([z, w, h]) => dome(w, deckTop(z) - 0.15, h).map(([x, y]) => [x, y, z])), M.hull, { crease: 40 });
  loft([[-10.3, 5.1, 6.6, 10.05], [-10.9, 5.2, 6.4, 10.25], [-14, 5.1, 5.6, 10.1], [-17.5, 4.65, 5, 9.65], [-20.5, 3.85, 4, 9.0], [-22.8, 3.15, 3.4, 8.45]].map(([z, w, b, t]) => ({ z, p: rr(-w, w, b, t, 1.35, 0.5) })), M.hull, { steps: 5, crease: 32 });
  collar(rounded(rr(-5.05, 5.05, 7.35, 10.2, 1.25), 1.25, 5), 0.42, -10.6, -9.75, M.dark);
  prism(rounded(rr(-4.7, 4.7, 7.7, 9.85, 0.95), 0.9, 4), -10.35, -10.2, M.black);
  for (let i = 0; i < 6; i++) box(7.4, 0.1, 0.4, 0, 8.05 + i * 0.29, -10.1, M.grey, { turn: [0.4, 0, 0] });
  for (const x of [-2.4, 0, 2.4]) box(0.12, 1.8, 0.3, x, 8.77, -10.1, M.dark);
  loft([[-8, 5.6, 0.9, 7], [-16, 4.6, 0.9, 7.4], [-21, 3.7, 1, 7.6], [-23.2, 3.35, 1.1, 7.7]].map(([z, w, b, t]) => ({ z, p: rr(-w, w, b, t, 1.3, 1.3) })), M.dark, { steps: 4, crease: 32 });
  collar(rounded(rr(-3.35, 3.35, 1.05, 7.75, 1.7), 1.7, 5).reverse(), 0.3, -23.0, -23.75, M.steel);
  /** Engine nozzle toward −Z: bands, serrated lip, glowing rings. */
  const nozzle = (x, y, z, r, l) => at(x, y, z, [0, 0, 0], () => {
    const band = (r0, r1, z0, z1, m) => lathe([[r0, z0], [r1, z1]], 0, 0, 0, m, 'z', { segments: 36 });
    band(r * 0.94, r, -l * 0.3, 0, M.steel); band(r * 0.93, r * 0.93, -l * 0.36, -l * 0.3, M.black); band(r * 0.86, r * 0.95, -l * 0.7, -l * 0.36, M.plain); band(r * 0.84, r * 0.84, -l * 0.75, -l * 0.7, M.black); band(r * 0.76, r * 0.86, -l, -l * 0.75, M.dark);
    lathe([[r * 0.6, -l * 0.55], [r * 0.7, -l], [r * 0.76, -l]], 0, 0, 0, M.black, 'z', { segments: 36 });
    lathe([[0, -l * 0.55], [r * 0.6, -l * 0.55]], 0, 0, 0, M.black, 'z', { segments: 24 });
    const disc = (r0, r1, d, m) => lathe([[r1, -l * d - 0.05], [r1, -l * d], [r0, -l * d], [r0, -l * d - 0.05], [r1, -l * d - 0.05]].reverse(), 0, 0, 0, m, 'z', { segments: 30 });
    lathe([[0, -l * 0.61], [r * 0.59, -l * 0.61]], 0, 0, 0, M.glow, 'z', { segments: 30 }); disc(r * 0.4, r * 0.43, 0.625, M.steel); disc(r * 0.43, r * 0.48, 0.62, M.black); disc(r * 0.14, r * 0.18, 0.63, M.steel); disc(r * 0.27, r * 0.3, 0.625, M.black); disc(r * 0.33, r * 0.35, 0.625, M.steel); disc(r * 0.05, r * 0.08, 0.63, M.black); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; box(0.09 * r, 0.03 * r, 0.03, Math.sin(a) * r * 0.53, Math.cos(a) * r * 0.53, -l * 0.635, M.steel, { turn: [0, 0, -a] }); }
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; box(0.12 * r, 0.07 * r, 0.2 * r, Math.sin(a) * r * 0.74, Math.cos(a) * r * 0.74, -l - 0.04, M.dark, { turn: [0, 0, -a] }); }
    for (const a of [0.6, 0.6 + Math.PI]) box(0.05, r * 0.4, 0.04, Math.sin(a) * r * 0.3, Math.cos(a) * r * 0.3, -l * 0.64, M.dark, { turn: [0, 0, -a] });
  });
  nozzle(0, 4.4, -22.9, 3.15, 4.1);
  sym(() => { for (const y of [6.7, 2.1]) box(0.5, 0.7, 0.2, 2.75, y, -23.8, M.steel, { turn: [0, 0, y > 4 ? -0.8 : 0.8] }); });

  // MARK: Neck
  const neck = (w, y, t) => { const out = [[-w, -3.4], [w, -3.4]]; for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI, c = Math.cos(a), s = Math.sin(a); out.push([w * Math.sign(c) * Math.abs(c) ** 0.6, y + (t - y) * s ** 0.62]); } return out; };
  skin([[39.6, 4.95, -0.4, 2.5], [39.3, 5.05, -0.4, 2.62], [36, 5.05, -0.4, 2.65], [32, 5.0, -0.4, 2.65], [29, 5.0, -0.4, 2.65]].map(([z, w, y, t]) => neck(w, y, t).map(([x, yy]) => [x, yy, z])), M.hull, { crease: 32 });
  // Louvred intake in front of the spine: hood and long slats.
  skin(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [[2.75, 0.5], [2.75, 1.05], [2.45, 1.05], [2.45, 0.5]].map(([r, h]) => [Math.cos(a) * r, 2.0 + h * (0.6 + 0.5 * Math.sin(a)), 32.4 - Math.sin(a) ** 0.5 * 0.9]); }), M.dark, { crease: 40 });
  shell([[-2.4, 32.4], [2.4, 32.4], [2.2, 35.6], [-2.2, 35.6]], 2.72, 2.4, M.black, { cell: 6, round: 0 });
  for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.7; slab([[35.7, 2.6], [32.1, 2.6], [32.1, 3.05 - Math.abs(x) * 0.08], [34, 2.95 - Math.abs(x) * 0.06]], x - 0.07, x + 0.07, M.dark, { bevel: 0.02 }); }

  // MARK: Head
  /** Level outline: front at zf with half width wf, widening to w at zc, then straight to zb. */
  const level = (y, zf, wf, zc, w, zb) => {
    const half = [[wf * 0.45, zf], [wf * 0.85, zf - 0.12], [wf + 0.12, zf - 0.55]];
    for (let k = 1; k <= 6; k++) { const t = k / 6; half.push([wf + 0.12 + (w - wf - 0.12) * Math.sin((t * Math.PI) / 2) ** 0.92, zf - 0.55 + (zc - zf + 0.55) * t]); }
    half.push([w, zb]);
    return [...half, ...half.map(([x, z]) => [-x, z]).reverse()].map(([x, z]) => [x, y, z]);
  };
  const stack = (levels, material, o = {}) => skin(levels.map((l) => level(...l)), material, { crease: 30, ...o });
  // Pale band under the windows, window frames, roof.
  stack([[-2.7, 50.2, 1.95, 42.5, 4.75, 40], [-2.0, 50.15, 1.95, 42.5, 4.75, 40], [-1.45, 49.75, 1.85, 42.6, 4.65, 40], [-1.4, 49.5, 1.75, 42.6, 4.55, 40]], M.hull);
  stack([[-1.42, 49.45, 1.75, 42.6, 4.58, 40], [-1.25, 49.4, 1.75, 42.6, 4.56, 40]], M.black);
  // Glass, with a cabin behind it: floor, seats, consoles.
  const pane = (y, d) => level(y, 49.3 - d, 1.72, 42.6, 4.5, 45.6);
  const a0 = pane(-1.26, 0), a1 = pane(-0.02, 0.35), n0 = a0.length;
  { const tris = []; for (let j = 0; j + 1 < n0; j++) { if (a0[j][2] < 46 && a0[j + 1][2] < 46) continue; const c = [a0[j], a0[j + 1], a1[j + 1], a1[j]]; tris.push([c[0], c[2], c[1]].reverse(), [c[0], c[3], c[2]].reverse()); } kit.soup([...tris, ...tris.map((t) => [...t].reverse())], M.glass, '', root, 50); }
  for (const j of [2, n0 - 3]) kit.bar([a0[j][0], -1.26, a0[j][2]], [a1[j][0], 0, a1[j][2]], 0.14, 0.14, M.dark, { parent: ctx });
  box(5.6, 0.1, 5, 0, -1.3, 46.2, M.dark); box(6.6, 1.3, 0.2, 0, -0.65, 44, M.grey); box(1.2, 1.1, 0.1, 0, -0.7, 44.15, M.steel);
  for (const [x, z] of [[-1.5, 46.6], [0, 47.2], [1.5, 46.6]]) { box(0.7, 0.16, 0.7, x, -0.98, z, M.seat); box(0.66, 0.9, 0.16, x, -0.6, z - 0.36, M.seat, { turn: [-0.15, 0, 0] }); }
  box(4, 0.2, 0.7, 0, -1.02, 48.3, M.dark); for (const x of [-1.2, 0, 1.2]) box(0.7, 0.26, 0.05, x, -0.82, 48.2, M.screen, { turn: [-0.4, 0, 0] });
  sym(() => {
    // Dark cheek with the side window, up to a point.
    const cheekX = (z) => curve([[46.3, 3.52], [44.5, 4.12], [42.6, 4.62]])(z);
    const ring = (d) => [[46.2, -1.4], [46.2, 0.05], [44.3, 0.95], [43.1, 0.1], [42.6, -0.6], [42.6, -1.4]].map(([z, y]) => [cheekX(z) + d - Math.max(0, y) * 0.35, y, z]);
    skin([ring(-1.6), ring(0.05), ring(0.1).map(([x, y, z]) => [x, y * 0.97 - 0.02, z])], M.dark, { crease: 25 });
    slab([[44.95, -1.15], [44.95, -0.3], [44.5, -0.12], [43.75, -0.12], [43.75, -1.15]], 0, 0.06, M.glass, { bevel: 0.01 }).position.set(4.3, 0, 0);
    slab([[44.85, -1.05], [44.85, -0.35], [44.45, -0.22], [43.85, -0.22], [43.85, -1.05]], 0, 0.05, M.black, { bevel: 0.01 }).position.set(4.27, 0, 0);
  });
  const roofZ = [[49.55, 1.55, 0.05], [49.2, 1.95, 0.32], [48.4, 2.45, 0.72], [47.2, 3.0, 1.16], [45.8, 3.5, 1.55], [44, 4.0, 1.92], [42, 4.4, 2.2], [40.5, 4.65, 2.36], [39.4, 4.75, 2.4]];
  skin(roofZ.map(([z, w, h]) => { const out = [[-w, -0.12], [w, -0.12]]; for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI, c = Math.cos(a), s = Math.sin(a); out.push([w * Math.sign(c) * Math.abs(c) ** 0.7, h * s ** 0.72]); } return out.map(([x, y]) => [x, y, z]); }), M.hull, { crease: 32 });
  // Brow ledge, jaw, chin.
  stack([[-3.95, 50.2, 2.0, 42.6, 4.9, 38], [-3.6, 50.8, 2.05, 42.6, 5.1, 38], [-2.75, 51.05, 2.1, 42.6, 5.2, 38], [-2.6, 50.9, 2.05, 42.6, 5.1, 38]], M.dark);
  stack([[-6.6, 48.9, 2.7, 43, 5.2, 33], [-3.8, 48.7, 2.7, 43, 5.25, 33]], M.dark);
  stack([[-8.35, 45.6, 1.2, 40, 2.4, 33], [-8.0, 47, 1.7, 41, 3.4, 33], [-7.3, 48.9, 1.95, 41.6, 4.4, 33], [-6.55, 50.45, 2.15, 42.5, 5.1, 33], [-6.3, 50.45, 2.15, 42.5, 5.2, 33]], M.dark);
  skin([[33, 5.2], [38, 5.3]].map(([z, w]) => rounded(rr(-w, w, -7.4, 0.3, 0.8, 1.6), 1, 4).map(([x, y]) => [x, y, z])), M.dark);
  prism([[-1.4, -7.35], [1.4, -7.35], [1.5, -6.6], [-1.5, -6.6]], 49.2, 50.2, M.plain, { bevel: 0.05 });
  // Mouth: grille in its frame, clamps, side pods.
  box(4.6, 2.35, 1.6, 0, -5.1, 49.2, M.dark, { bevel: 0.25 }); box(3.3, 1.5, 0.2, 0, -5.05, 50.02, M.black); for (const y of [-4.35, -5.75]) box(3.2, 0.24, 0.16, 0, y, 50.12, M.steel);
  for (let i = 0; i < 9; i++) box(3.1, 0.05, 0.06, 0, -4.6 - i * 0.12, 50.1, M.grey);
  sym(() => {
    cylinder(0.11, 2.3, 2.75, -5.1, 49.4, M.steel, 'y', { segments: 10 }); for (const y of [-4.3, -5.85]) box(1.0, 0.24, 0.36, 2.8, y, 49.3, M.dark);
    at(3.95, -4.9, 46.8, [0, -0.42, 0], () => at(0, 0, 0, [0, 0, -Math.PI / 2], () => vent(2.0, 0.95)));
    for (const y of [-1.0, -1.45]) cylinder(0.2, 0.2, 4.72, y - 0.3, 42.9, M.black, 'x', { segments: 10 });
    pipe([[4.6, 1.0, 43.6], [4.72, 0.35, 42.9], [4.85, 0.6, 40.6], [4.35, 1.5, 40.5], [4.1, 1.55, 42.6]], 0.08, M.black, { segments: 5, closed: true });
    // Remote turret in the side of the head.
    lathe([[3.55, -1.6], [3.45, 0.25], [3.2, 0.5], [2.75, 0.55], [2.6, 0.2], [0, 0.2]], 5.05, -3.4, 40.7, M.dark, 'x', { segments: 40 });
    lathe([[2.35, 0.2], [2.3, 0.34], [1.8, 0.34], [1.75, 0.2]], 5.05, -3.4, 40.7, M.grey, 'x', { segments: 32 });
    for (const a of [1.15, 1.9, 4.3, 5.0]) box(0.05, 0.12, 0.95, 5.34, -3.4 + Math.sin(a) * 2.45, 40.7 + Math.cos(a) * 2.45, M.amber, { turn: [Math.PI / 2 - a, 0, 0] });
    cylinder(1.25, 0.9, 5.6, -3.4, 40.7, M.steel, 'x', { segments: 24 }); box(0.8, 1.1, 2.9, 6.25, -3.4, 40.7, M.grey); box(0.5, 0.7, 1.7, 6.55, -3.4, 40.2, M.steel); box(0.3, 3.0, 0.7, 6.2, -3.4, 40.4, M.dark);
    for (const y of [-2.2, -4.6]) at(6.4, y, 41.2, [0, 0, 0], () => { gun(5.2); box(0.36, 0.3, 2.4, 0.3, 0, -0.6, M.plain); });
  });
  cylinder(1.45, 0.4, 0, -8.35, 44.4, M.dark, 'y', { segments: 28 }); cylinder(1.15, 0.5, 0, -8.4, 44.4, M.orange, 'y', { segments: 28 }); box(0.6, 0.1, 2.4, 0, -8.66, 44.4, M.black);
  sym(() => spot(1.8, -8.3, 44.4, Math.PI / 2));

  // MARK: Lower hull
  slab([[HOLD.front, -2.6], [34.7, -2.6], [34.75, -5], [34.3, -7.2], [33.4, -8.8], [32.6, -9.45], [31.6, -9.72], [HOLD.front, -9.75]], -6.0, 6.0, M.hull, { bevel: 0.3 });
  sym(() => {
    // Belly plating beside the hold, out to the pods.
    loft([[25, 6.5, 0], [24, 9.6, 0], [22.5, 11.5, 0], [20.5, 13.6, 0], [18, 17, 0.5], [HOLD.front, 17.4, 0.6], [3.4, 17.4, 0.6]].map(([z, x, k]) => ({ z, p: [[5.6, -9.74, 0.05], [x * 0.75, -9.72, 0.2], [x, -9.6 + k, 0.4], [x, -6.8, 0.1], [5.6, -6.8, 0.05]] })), M.hull);
    box(0.7, 0.7, HOLD.front - HOLD.back, 5.65, -9.4, (HOLD.front + HOLD.back) / 2, M.hull);
    // Dark well with its landing light, radiator, vents.
    loft([[14.3, 0.1, 0.02], [13.5, 0.7, 0.2], [5.5, 0.75, 0.22], [4.4, 0.3, 0.05]].map(([z, w, h]) => ({ z, p: [[10 - w - 0.1, -9.6, 0.02], [10 + w + 0.1, -9.6, 0.02], [10 + w, -9.78 - h, 0.12], [10 - w, -9.78 - h, 0.12]] })), M.plain); box(0.9, 0.2, 0.1, 10, -9.85, 13.95, M.lamp);
    box(4.6, 0.12, 3, 11.6, -9.78, 16.4, M.dark, { bevel: 0.05 }); for (let i = 0; i < 14; i++) box(4.1, 0.08, 0.1, 11.6, -9.87, 15.2 + i * 0.18, M.black);
    at(16.6, -9.12, 14.7, [Math.PI, 0, 0.14], () => vent(2.2, 0.9));
    // Fuel pipes on the front, elbows into the belly.
    pipe([[9.9, -5.6, 29.2], [10.0, -6.6, 30.4], [9.7, -8.2, 30.2], [8.4, -9.0, 29.8], [5.8, -9.05, 29.6]], 0.62, M.plain, { segments: 12, cut: 1.1 });
    pipe([[9.55, -7.7, 30.75], [9.0, -8.55, 30.55], [8.2, -8.85, 30.3], [6.5, -8.85, 30.2]], 0.16, M.amber, { segments: 5, cut: 0.4 });
    pipe([[8.2, -7.2, 28.6], [8.2, -8.0, 29.9], [6.0, -8.0, 30]], 0.3, M.grey, { segments: 8, cut: 0.5 }); for (const y of [-5.9, -6.35]) cylinder(0.24, 1.1, 6.6, y, 30.4, M.grey, 'x', { segments: 10 });
    box(0.8, 0.9, 1.2, 6.4, -6.1, 30.6, M.dark); for (const y of [-7.6, -8.1]) cylinder(0.2, 0.8, 6.3, y, 32, M.dark, 'x', { segments: 10 }); box(0.5, 1.1, 0.8, 6.2, -7.9, 32, M.steel);
    spot(6.1, -6.4, 33.2, 0.3); box(0.05, 0.6, 1.1, 6.02, -6.4, 32.6, M.dark); 
  });
  // Rear wall over the hold: door in the dark, sill with its marks.
  box(24.8, 11.4, 0.3, 0, -4.1, 3.3, M.dark); box(6.6, 4.4, 0.24, 0, -5, 3.2, M.grey, { bevel: 0.05 }); box(5.9, 3.7, 0.2, 0, -5, 3.12, M.black); for (const x of [-0.75, 0.75]) box(1.3, 0.5, 0.1, x, -6.5, 3.02, M.steel);
  slab([[3.5, -7.1], [2.2, -7.1], [1.6, -8.4], [1.5, -9.2], [1.9, -9.5], [3.5, -9.5]], -5.3, 5.3, M.grey, { bevel: 0.1 }); slab([[3.5, -7.0], [2.0, -7.0], [1.35, -8.3], [1.5, -8.5], [3.5, -8.5]], -3.2, 3.2, M.dark, { bevel: 0.08 });
  for (let i = 0; i < 10; i++) if (i < 4 || i > 5) box(0.3, 0.12, 0.05, (i - 4.5) * 0.5, -8.1, 1.42, M.amber, { turn: [-0.45, 0, i < 5 ? -0.7 : 0.7] });
  sym(() => { box(0.3, 0.6, 0.2, 3.2, -7.2, 2.1, M.steel); box(0.5, 0.7, 0.06, 4.6, -8.5, 1.5, M.steel, { turn: [-0.3, 0, 0] }); box(0.3, 0.45, 0.08, 4.6, -8.5, 1.45, M.black, { turn: [-0.3, 0, 0] }); });

  // MARK: Hold, behind the ramp
  {
    const { back, front, half } = HOLD, mid = (back + front) / 2, l = front - back;
    box(2 * half, 0.2, l, 0, -3.3, mid, M.dark, { bevel: 0.02 });
    for (let i = 0; i < 5; i++) { const z = back + 1.4 + i * 2.6; box(2 * half - 0.4, 0.3, 0.4, 0, -3.55, z, M.grey); box(3.4, 0.08, 0.16, 0, -3.72, z, M.lamp); }
    box(2 * half, 6.2, 0.2, 0, -6.5, back + 0.05, M.grey, { bevel: 0.02 }); box(3, 3, 0.16, 0, -7.4, back + 0.2, M.plain); box(1.2, 2.4, 0.1, 0, -7.6, back + 0.3, M.orange); box(4, 0.12, 0.12, 0, -5.6, back + 0.25, M.lamp);
    box(2 * half, 6.2, 0.2, 0, -6.5, front - 0.02, M.grey, { bevel: 0.02 });
    sym(() => {
      box(0.16, 6.2, l, half - 0.02, -6.5, mid, M.dark, { bevel: 0.02 });
      for (let i = 0; i < 5; i++) { const z = back + 1.4 + i * 2.6; box(0.3, 5.6, 0.36, half - 0.2, -6.4, z, M.grey); box(0.1, 1.4, 1.5, half - 0.14, -6.2, z + 1.3, M.plain); box(0.08, 0.1, 1.5, half - 0.2, -5.3, z + 1.3, M.lamp); }
      pipe([[half - 0.35, -4.2, back + 0.3], [half - 0.35, -4.2, front - 0.3]], 0.14, M.orange, { segments: 6 });
      box(1.2, 0.16, l - 0.4, half - 0.7, -8.7, mid, M.grey, { bevel: 0.02 });
      for (const [z, y] of [[5.2, -8.0], [7.9, -8.0], [5.2, -6.75], [10.6, -8.0]]) { box(1.15, 1.2, 2.4, half - 0.75, y, z, z === 7.9 ? M.crate : M.grey); box(1.2, 0.12, 2.45, half - 0.75, y + 0.35, z, M.steel); }
    });
  }
  const ramp = kit.group('Ramp', 0, -9.72, HOLD.back);
  into(ramp, () => {
    const l = HOLD.front - HOLD.back - 0.08, w = HOLD.half - 0.06;
    shell(rounded([[-w, 0.05, 0.05], [w, 0.05, 0.05], [w, l, 0.8], [-w, l, 0.8]], 0.8, 4), 0.18, -0.06, M.hull, { cell: 2.6, round: 0.08 });
    for (let i = 0; i < 20; i++) box(6.4, 0.05, 0.12, 0, 0.2, 0.7 + i * 0.6, M.dark);
    for (const s of [1, -1]) { box(0.18, 0.06, l - 1.8, s * 4.3, 0.2, l / 2, M.amber); box(0.3, 0.16, l - 2, s * 4.9, 0.2, l / 2, M.grey); for (const z of [1.5, 5, 8.5, 12]) box(0.24, 0.1, 0.24, s * 4.9, 0.3, z, M.lamp); box(0.5, 0.1, 0.8, s * 4.7, -0.08, 2.7, M.steel); cylinder(0.2, 0.9, s * 3.6, 0.02, 0.1, M.steel, 'x', { segments: 10 }); }
    box(6, 0.05, 0.1, 0, -0.07, 11.5, M.dark); box(0.08, 0.04, 11, 0, -0.07, 6.4, M.dark); for (const s of [1, -1]) box(0.08, 0.04, 12, s * 2.6, -0.07, 6.5, M.dark);
  });

  // MARK: Upper wings, side pods, front feet
  sym(() => {
    shell(rounded([[12, 26.6, 0.3], [14.6, 26.9, 0.6], [18.2, 26.7, 0.8], [18.8, 25, 0.8], [19.7, 22.5, 1], [19.7, 14, 2], [19.0, 7, 2], [18.4, -0.4, 0.8], [17.4, -2.6, 0.7], [14.4, -3.4, 0.8], [12.6, -8.3, 0.2], [12, -8.3, 0.1]], 0.4, 4), wingTop, wingLow, M.hull, { cell: 0.9, round: 0.55, crease: 40 });
    // Edge of the wing against the hull, then down the front of the lower body.
    pipe([[13.0, -8.8, 28.7], [13.0, -5.5, 29.5], [12.95, -2.5, 29.3], [12.9, 0.4, 28.2], ...[28.0, 27.3, 26.4, 25, 23, 20, 16, 12, 9, 6, 3, 0, -4, -8].map((z) => [12.6, archY(z) + 0.05, z])], 0.42, M.hull, { segments: 8 });
    // Slanted oval intake.
    at(15.75, 2.35, 26.85, [0.0, 0, -0.42], () => {
      collar(rounded(rr(-2.15, 2.15, -0.92, 0.92, 0.9), 0.9, 5), 0.3, -0.5, 0.42, M.dark); prism(rounded(rr(-1.9, 1.9, -0.68, 0.68, 0.66), 0.66, 4), -0.2, 0.05, M.black);
      for (let i = 0; i < 17; i++) box(0.06, 1.1, 0.2, (i - 8) * 0.21, 0, 0.12, M.grey);
    });
    // Capsule on the edge, its pipe.
    lathe([[0, 24.5], [0.5, 24.35], [0.9, 23.9], [1.2, 23.1], [1.36, 21.9]].reverse(), 19.5, 2.2, 0, M.plain, 'z', { segments: 28 });
    lathe([[1.37, 21.9], [1.4, 18.5], [1.3, 14.5], [0.95, 11], [0.5, 8.8], [0.2, 8.0]].reverse(), 19.5, 2.2, 0, M.dark, 'z', { segments: 28 });
    lathe([[1.42, 18.7], [1.42, 18.6]].reverse(), 19.5, 2.2, 0, M.black, 'z', { segments: 28 });
    pipe([[19.4, 2.15, 9], [18.7, 1.95, 0], [18, 1.95, -1.5], [13.5, 1.9, -6.2]], 0.16, M.steel, { segments: 6, cut: 0.8 }); pipe([[19.1, 1.3, 8.6], [18.8, 1.35, 3]], 0.2, M.steel, { segments: 8 }); pipe([[19.3, 1.3, 8], [19.0, 1.35, 4.2]], 0.24, M.amber, { segments: 8 });
    box(1.0, 0.9, 13, 18.1, 0.35, 5.5, M.dark); pipe([[18.7, -0.6, 13.4], [18.85, 0.3, 13], [18.85, 0.9, 12.6]], 0.2, M.dark, { segments: 6 }); box(0.3, 0.5, 1.4, 18.8, 0.8, 5.4, M.steel); pipe([[18.75, 0.5, 9.6], [18.85, 0.85, 6.1]], 0.14, M.steel, { segments: 6 });
    // Red beacons, work lights.
    for (const z of [22.8, 10.3]) { box(0.6, 0.12, 0.34, 14.2, wingTop(14.2, z) + 0.02, z, M.black, { turn: [0, 0, -0.46] }); box(0.3, 0.14, 0.16, 14.2, wingTop(14.2, z) + 0.05, z, M.red, { turn: [0, 0, -0.46] }); }
    spot(15.9, wingTop(15.9, 22.4) + 0.1, 22.6, Math.PI); spot(15.9, wingTop(15.9, 10.4) + 0.1, 10.2, 0);

    // Lower side pod: eight-sided, narrowing at both ends.
    const side = (z, xo, k) => { const c = -4.9, f = (y) => c + (y - c) * k; return { z, p: [[11.8, f(-9.35), 0.2], [xo - 4.6, f(-9.25), 0.7], [xo - 1.1, f(-7.75), 0.8], [xo, f(-6.9), 0.4], [xo, f(-2.55), 0.4], [xo - 0.9, f(-1.7), 0.5], [xo - 2.6, f(-0.5), 0.5], [11.8, f(-0.3), 0.2]] }; };
    loft([side(27.7, 18.6, 0.66), side(27.2, 19.1, 0.78), side(26, 19.9, 0.9), side(24, 20.9, 0.98), side(21.5, 21.3, 1), side(15, 21.2, 1), side(10, 20.8, 0.96), side(5.2, 19.8, 0.88)], M.hull, { crease: 28 });
    loft([side(5.3, 20.0, 0.92), side(4.6, 20.0, 0.93), side(3.6, 19.4, 0.88), side(3.1, 18.9, 0.8)], M.dark, { crease: 28 });
    box(0.5, 1.6, 0.5, 19.2, -4.8, 2.9, M.dark); for (const y of [-3.9, -5.6]) cylinder(0.35, 1.4, 18.6, y, 2.5, M.grey, 'z', { segments: 10 });
    // Frame that carries the front foot.
    const plate = (z, d) => ({ z, p: [[13.0, -8.9 + d, 0.4], [18.5 - d, -8.5 + d, 0.6], [18.4 - d, -2.4 - d, 0.7], [16.9, -1.1 - d, 0.8], [13.0, -0.1 - d, 0.4]] });
    loft([plate(26, 0), plate(28.7, 0), plate(29.3, 0.12), plate(29.6, 0.4), plate(29.62, 0.6)], M.hull, { crease: 32, steps: 4 });
    box(0.06, 5.2, 0.05, 15.75, -4.4, 29.65, M.dark); for (const x of [14.2, 17.75]) box(0.5, 0.6, 0.06, x, -7.6, 29.64, M.lamp); box(0.7, 0.4, 0.05, 17.6, -5.9, 29.64, M.black);
    skin([[-3.9, 0.15, 0.1], [-4.2, 0.5, 0.45], [-4.8, 0.78, 0.85], [-5.8, 0.98, 1.15], [-7, 1.05, 1.3], [-8.35, 1.05, 1.35]].map(([y, w, d]) => Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI; return [16.05 + Math.cos(a) * w, y, 29.45 + Math.sin(a) * d]; })), M.plain, { crease: 45 });
    // Boot of the foot: its sole is the stored skid.
    slab([[30.95, -8.3], [31.0, -8.9], [29.3, -9.72], [18.1, -9.72], [17.6, -9.3], [18.6, -8.9], [27.5, -8.2]], 15.0, 17.1, M.dark, { bevel: 0.2 });
    box(0.7, 0.3, 0.05, 16.05, -8.75, 30.98, M.grey); box(0.05, 0.5, 0.7, 17.13, -8.8, 29.2, M.amber); for (const x of [15.35, 16.75]) box(0.3, 0.16, 0.1, x, -8.5, 30.95, M.lamp);
  });

  // MARK: Rear engines and legs
  sym(() => {
    const nac = (z, k, b = 0) => { const w = 2.6 * k, h = 2.5 * k; return { z, p: rr(16.2 - w, 16.2 + w, 4.05 - h - b, 4.05 + h, 1.15 * k, 1.0 * k) }; };
    loft([nac(-14.4, 0.98), nac(-15.2, 1), nac(-20, 1.02), nac(-25, 0.99), nac(-29, 0.92), nac(-31.6, 0.84)], M.hull, { steps: 5, crease: 32 });
    collar(rounded(rr(14.0, 18.4, 1.75, 6.1, 1.0), 1, 5).reverse(), 0.25, -31.3, -32.1, M.steel);
    // Cowl over the forward intake, lens, chin.
    shell(rounded([[13.65, -14.8, 0.1], [18.75, -14.8, 0.1], [18.7, -12.6, 1.2], [17.5, -11.0, 1.0], [14.9, -11.0, 1.0], [13.7, -12.6, 1.2]], 1, 4), (x, z) => 6.62 - Math.max(0, z + 14) * 0.22 - Math.max(0, Math.abs(x - 16.2) - 1.6) ** 2 * 0.75, (x, z) => 5.25 - Math.max(0, Math.abs(x - 16.2) - 1.6) ** 2 * 0.75 + Math.max(0, z + 13) * 0.1, M.grey, { cell: 0.6, round: 0.12 });
    shell(rounded([[14.0, -15, 0.1], [18.4, -15, 0.1], [18.3, -12.7, 1.1], [14.1, -12.7, 1.1]], 1, 4), (x) => 1.75 + Math.max(0, Math.abs(x - 16.2) - 1.2) ** 2 * 0.6, 1.4, M.plain, { cell: 0.7, round: 0.1 });
    lathe([[2.0, -14.6], [2.0, -12.9], [1.85, -12.6], [1.65, -12.6], [1.6, -12.9], [1.6, -13.3]].reverse(), 16.2, 3.75, 0, M.dark, 'z', { segments: 32 }); cylinder(2.06, 0.5, 16.2, 3.75, -13.8, M.steel, 'z', { segments: 32 });
    lathe([[0, -13.0], [0.8, -13.05], [1.6, -13.35]].reverse(), 16.2, 3.75, 0, M.glow, 'z', { segments: 30 }); lathe([[0.7, -13.0], [0.66, -12.9], [0.5, -12.9], [0.46, -13.0]].reverse(), 16.2, 3.75, 0, M.black, 'z', { segments: 24 }); lathe([[1.2, -13.15], [1.16, -13.0], [1.02, -13.0], [0.98, -13.1]].reverse(), 16.2, 3.75, 0, M.black, 'z', { segments: 28 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; box(0.1, 0.34, 0.1, 16.2 + Math.sin(a) * 1.35, 3.75 + Math.cos(a) * 1.35, -13.1, M.dark, { turn: [0, 0, -a] }); }
    nozzle(16.2, 3.75, -31.4, 1.98, 3.3);
    at(16.2, 6.62, -18.6, [0, 0, 0], () => vent()); at(18.85, 4.45, -18.2, [0, 0, -Math.PI / 2], () => vent()); at(16.2, 1.5, -18.6, [Math.PI, 0, 0], () => vent());
    // Pylon to the hull.
    loft([[-13.8, 2.8, 4.6], [-15, 2.4, 5.4], [-26, 2.4, 5.2], [-29.5, 3.2, 4.4]].map(([z, a, b]) => ({ z, p: rr(11.2, 14.4, a, b, 0.6) })), M.hull);
    // Leg, curving out and down: [x, y, front, back, thickness, lean].
    const leg = [[16.6, 3.0, -15.0, -29.7, 2.6, 0.75], [18.2, 1.9, -14.4, -28.9, 2.2, 0.8], [19.6, 0.55, -14.3, -28.2, 1.8, 0.9], [20.7, -1.1, -14.1, -26.6, 1.62, 1.1], [21.4, -2.9, -13.5, -25.0, 1.55, 1.3], [21.85, -4.7, -12.7, -23.6, 1.55, 1.42], [22.0, -6.5, -12.2, -22.7, 1.6, 1.54], [22.05, -8.3, -11.95, -22.4, 1.65, 1.57]];
    skin(leg.map(([x, y, f, b, t, a]) => { const nx = Math.sin(a), ny = Math.cos(a); return rounded([[-t / 2, f, 0.75], [t / 2, f, 0.75], [t / 2, b, 0.25], [-t / 2, b, 0.25]], 0.5, 4).map(([d, z]) => [x + nx * d, y + ny * d, z]); }), M.hull, { crease: 36 });
    // Bulge over the leg's strut.
    skin([[-2.95, 0.4, 0.02], [-3.4, 1.3, 0.14], [-4.4, 2.15, 0.24], [-6, 2.75, 0.3], [-8.3, 3.05, 0.32]].map(([y, w, d]) => { const x = curve(leg.map((l) => [l[1], l[0] + l[4] / 2]))(y); return Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI; return [x - 0.1 + Math.sin(a) ** 0.6 * (d + 0.1), y, -18.0 + Math.cos(a) * w]; }); }), M.plain, { crease: 40 });
    slab([[-11.5, -8.5], [-11.55, -8.9], [-13.0, -9.72], [-23.6, -9.72], [-24.2, -9.3], [-22.9, -8.0], [-12.1, -8.0]], 21.05, 23.15, M.dark, { bevel: 0.2 });
    box(0.05, 0.5, 0.6, 23.18, -8.5, -16.4, M.amber); for (let i = 0; i < 16; i++) box(0.05, 0.12, 0.16, 23.17, -9.3, -15.6 - i * 0.3, M.black);
    // Thruster in the crook of the leg, twin ports on its front.
    at(18.3, 0.1, -21.6, [0, 0, 2.7], () => { lathe([[2.7, -0.9], [2.6, 0.1], [2.3, 0.3], [2.1, 0.1], [0, 0.1]], 0, 0, 0, M.dark, 'y', { segments: 32 }); for (let i = 0; i < 15; i++) { const z = (i - 7) * 0.27; box(2 * Math.sqrt(4.2 - z * z) * 0.9, 0.12, 0.08, 0, 0.14, z, M.black); } vent(1.8, 0.8); });
    for (const [x, y] of [[19.8, 1.0], [20.7, -0.15]]) at(x, y, -14.1, [0, 0, 0], () => { lathe([[0.55, -0.6], [0.55, 0.3], [0.42, 0.45], [0.3, 0.4], [0.26, 0.2], [0, 0.2]].reverse(), 0, 0, 0, M.plain, 'z', { segments: 16 }); });
    pipe([[13.4, 0.9, -21.5], [14.2, 0.55, -21.5], [16.6, 0.55, -21.5]], 0.17, M.steel, { segments: 6 }); pipe([[13.2, 1.2, -22.2], [14.2, 0.8, -22.2], [16.6, 0.8, -22.2]], 0.17, M.steel, { segments: 6 });
  });

  // MARK: Stern arch
  {
    const half = [[11.75, 5.2, -32.6, -39.2], [11.6, 6.4, -32.8, -39.0], [11.3, 7.5, -33.8, -39.1], [10.85, 8.5, -34.9, -39.6], [10.2, 9.35, -35.8, -40.4], [9.2, 9.95, -36.1, -41.3], [7.9, 10.35, -36.5, -42.0], [6.5, 10.5, -36.8, -42.4], [3.2, 10.58, -36.8, -42.7], [0, 10.6, -36.8, -42.8]];
    const all = [...half, ...half.slice(0, -1).reverse().map(([x, ...r]) => [-x, ...r])];
    skin(all.map(([x, y, f, b], i) => {
      const p = all[Math.max(0, i - 1)], q = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, s = 0.32;
      return rounded([[-s, f, 0.2], [s, f, 0.2], [s * 0.5, b, 0.08], [-s * 0.5, b, 0.08]], 0.2, 2).map(([d, z]) => [x - nx * d, y - ny * d + (z - f) * -0.012, z]);
    }), M.hull, { crease: 38 });
    pipe(all.map(([x, y, f]) => [x, y, f + 0.02]), 0.36, M.plain, { segments: 8 });
    sym(() => { for (const [x, y] of [[4.35, 10.92], [7.3, 10.8]]) { box(0.3, 0.16, 5.4, x, y, -39.6, M.dark); box(0.12, 0.2, 5.2, x + 0.05, y + 0.02, -39.6, M.steel); } box(0.3, 0.14, 0.1, 4.1, 10.5, -42.85, M.red); });
  }

  // MARK: Top turret
  at(0, 9.0, 21.3, [0, 0, 0], () => {
    cylinder(2.0, 0.5, 0, 0.2, 0, M.dark, 'y', { segments: 28 }); box(2.6, 0.5, 2.4, 0, 0.6, 0.3, M.dark);
    loft([[2.0, 0.55, 1.9], [1.4, 0.5, 2.5], [-0.8, 0.45, 2.75], [-2.4, 0.5, 2.7], [-3.1, 0.9, 2.45]].map(([z, a, b]) => ({ z, p: [[0.85, a, 0.15], [2.05, a, 0.4], [2.1, b - 0.5, 0.3], [1.7, b, 0.2], [0.85, b, 0.1]] })), M.plain);
    loft([[2.0, 0.55, 1.9], [1.4, 0.5, 2.5], [-0.8, 0.45, 2.75], [-2.4, 0.5, 2.7], [-3.1, 0.9, 2.45]].map(([z, a, b]) => ({ z, p: [[-2.05, a, 0.4], [-0.85, a, 0.15], [-0.85, b, 0.1], [-1.7, b, 0.2], [-2.1, b - 0.5, 0.3]] })), M.plain);
    box(3.6, 1.9, 2.4, 0, 1.6, -1.8, M.plain); box(3.0, 0.14, 1.4, 0, 2.62, -1.7, M.dark); for (let i = 0; i < 5; i++) box(1.0, 0.06, 0.1, 0, 2.7, -1.2 - i * 0.24, M.black);
    // Gunner's bubble and seat.
    lathe([[0.95, 0], [0.92, 0.45], [0.7, 0.85], [0.35, 1.05], [0, 1.1]], 0, 1.15, 0.9, M.glass, 'y', { segments: 20 }); pipe(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.98, 1.2 + Math.sin(a) * 1.15, 0.1]; }), 0.09, M.steel, { segments: 5 });
    box(0.6, 0.9, 0.2, 0, 1.5, 0.45, M.seat); box(0.6, 0.18, 0.6, 0, 1.15, 0.8, M.seat); box(0.5, 0.3, 0.06, 0, 1.45, 1.45, M.screen);
    sym(() => { box(0.62, 0.55, 0.1, 1.42, 1.15, 2.0, M.lamp); cylinder(0.85, 0.5, 2.25, 1.45, -0.2, M.dark, 'x', { segments: 24 }); cylinder(0.6, 0.7, 2.3, 1.45, -0.2, M.steel, 'x', { segments: 20 }); cylinder(0.7, 0.56, 2.26, 1.45, -0.2, M.amber, 'x', { segments: 20 }); box(0.6, 0.4, 0.8, 2.75, 1.45, 0, M.dark); at(3.15, 1.4, 0.7, [0, 0, 0], () => gun(4.6)); });
  });

  // MARK: Middle engineering deck, under the spine
  box(6.2, 1.6, 27, 0, 0.1, -11, M.grey); box(3.8, 2.2, 24, 0, -1.6, -11, M.plain); 
  for (let i = 0; i < 9; i++) { box(6.6, 0.3, 0.4, 0, -0.85, 1 - i * 2.9, M.dark); box(4.1, 0.3, 0.3, 0, -2.75, 1 - i * 2.9, M.dark); }
  sym((s) => {
    for (let i = 0; i < 8; i++) kit.bar([3.1, -0.8, 1 - i * 2.9], [1.9, -2.6, -1.9 - i * 2.9], 0.14, 0.14, M.grey, { parent: ctx });
    for (const y of [0.0, 0.5]) pipe([[3.3, y, 2], [3.3, y, -24]], 0.13, y ? M.orange : M.steel, { segments: 6 });
    // Orange feed pipes, to the drums and along the keel.
    pipe([[1.5, -3.1, -25], [1.5, -3.1, -17.2]], 0.62, M.orange, { segments: 14 }); pipe([[1.5, -3.1, -17.4], [1.5, -3.1, -15.2], [3.0, -3.1, -12.6]], 0.6, M.steel, { segments: 12, cut: 1 }); pipe([[2.6, -3.1, -13.1], [6.6, -3.4, -7.4]], 0.62, M.orange, { segments: 14 });
    box(1.5, 1.4, 1.8, 1.5, -3.0, -16.6, M.grey); pipe([[1.5, -3.1, -24.8], [1.4, -3.1, -26.2], [0.4, -3.1, -27]], 0.5, M.steel, { segments: 10, cut: 0.6 });
    pipe([[0.05, -4.4, 0.9], [4.0, -4.4, 0.9], [5.2, -4.2, -0.6]], 0.44, M.orange, { segments: 12, cut: 0.8 });
    // Dark struts up to the hulls.
    kit.bar([3.2, -2.2, -24.6], [6.2, 0.7, -22], 0.26, 0.26, M.dark, { parent: ctx }); kit.bar([3.2, -2.2, -18], [6.2, 0.7, -20.5], 0.2, 0.2, M.dark, { parent: ctx });
    // Rail of the gallery.
    for (const y of [-2.1, -2.55, -3.0]) { pipe([[3.15, y, -20], [3.15, y, -27.2], [2.6, y, -28], [0.02, y, -28]], 0.05, M.steel, { segments: 4 }); }
    for (const z of [-20, -22, -24, -26, -27.2]) box(0.08, 1.4, 0.08, 3.15, -2.8, z, M.steel); for (const x of [0.9, 1.8, 2.6]) box(0.08, 1.4, 0.08, x, -2.8, -28, M.steel);
    kit.bar([1.9, -3.4, -27.6], [2.4, 0.2, -25.4], 0.3, 0.16, M.grey, { parent: ctx });
    box(1.5, 0.7, 0.1, 1.7, -1.0, -24.6, M.lamp); 
    lathe([[0.75, -0.8], [0.72, 0.4], [0.6, 0.5], [0.5, 0.35], [0, 0.2]], 1.7, -4.0, -26.6, M.steel, 'z', { segments: 20 }).rotation.x = -Math.PI / 2;
    // Fuel duct of the drums along the keel, seen from below.
    box(0.5, 0.4, 3.4, 4.6, -0.6, -6.5, M.dark); box(1.4, 0.2, 2.2, 3.9, -1.2, -4.4, M.steel);
  });
  box(0.9, 0.5, 25.5, 0, -3.0, -11.5, M.dark); pipe([[0, -3.35, 1], [0, -3.35, -25.4]], 0.24, M.orange, { segments: 8 }); for (let i = 0; i < 13; i++) box(1.3, 0.4, 0.24, 0, -3.3, 0.5 - i * 2, M.grey);
  cylinder(1.0, 0.7, 0, -3.5, -26.6, M.dark, 'y', { segments: 24 }); box(6.4, 0.24, 7.8, 0, -3.35, -24, M.grey, { bevel: 0.05 }); box(1.6, 2.3, 0.14, 0, -1.9, -23.1, M.steel); box(0.9, 1.7, 0.1, 0, -1.9, -23.2, M.dark); box(0.3, 1.2, 0.06, 0, -1.9, -23.27, M.lamp);
  box(2.2, 1.0, 0.3, 0, -4.1, -27.8, M.steel, { turn: [-0.2, 0, 0] });

  // MARK: Refinery drums behind the belly
  sym(() => at(11.2, -5.05, -3.6, [0, 0, 0], () => {
    const turned = (p, m, o = {}) => lathe(p, 0, 0, 0, m, 'x', { segments: 34, crease: 30, ...o });
    turned([[0, -6.7], [1.2, -6.65], [2.5, -6.2], [3.4, -5.4], [3.7, -5.0]], M.tank); turned([[3.86, -5.0], [3.9, -4.9], [3.9, -4.1], [3.7, -4.0]], M.dark); turned([[3.62, -4.05], [3.62, 4.05]], M.tank); turned([[3.7, 4.0], [3.9, 4.1], [3.9, 4.9], [3.8, 5.0]], M.dark); turned([[3.75, 5.0], [3.3, 5.6], [2.4, 6.1], [1.55, 6.4]], M.tank);
    for (const r of [[1.6, 6.35, 6.75], [1.2, 6.7, 6.95]]) turned([[r[0], r[1]], [r[0], r[2]], [r[0] - 0.22, r[2]], [r[0] - 0.25, r[1]]], r[0] > 1.5 ? M.dark : M.steel); turned([[1.62, 6.6], [1.62, 6.66]], M.orange); turned([[0.9, 6.7], [0.62, 6.95], [0, 6.95]], M.steel); cylinder(0.32, 0.4, 7.0, 0, 0, M.black, 'x', { segments: 16 }); turned([[3.92, 4.6], [3.92, 4.68]], M.orange, { segments: 44 });
    // Cooling fins around the body.
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; if (Math.sin(a) > 0.75) continue; box(7.9, 0.24, 0.1, 0, Math.sin(a) * 3.7, Math.cos(a) * 3.7, M.dark, { turn: [Math.PI / 2 - a, 0, 0] }); }
    // Cradle: hoops, side bars, top block with its pump.
    for (const s of [1, -1]) for (const x of [-4.5, 4.5]) { box(0.36, 0.9, 0.4, x, 0.3, s * 4.05, M.steel); box(0.3, 3.4, 0.24, x, 2.0, s * 3.75, M.dark, { turn: [s * -0.35, 0, 0] }); }
    for (const s of [1, -1]) { pipe([[-4.5, 0, s * 4.15], [4.5, 0, s * 4.15]], 0.17, M.steel, { segments: 7 }); pipe([[-4.4, 3.2, s * 3], [4.6, 3.2, s * 3]], 0.16, M.grey, { segments: 6 }); }
    box(9.4, 0.7, 3.2, 0, 4.4, 0, M.dark); box(3, 1.3, 2.4, 3.6, 5.1, 0.2, M.grey); cylinder(0.7, 3.8, 5.6, 4.95, -0.6, M.grey, 'z', { segments: 18 }); cylinder(0.72, 1.5, 5.6, 4.95, -1.4, M.steel, 'z', { segments: 18 }); cylinder(0.74, 0.12, 5.6, 4.95, -2.4, M.orange, 'z', { segments: 18 }); box(5, 1.8, 1.0, 0, 5.4, 0.4, M.dark);
    pipe([[6.1, 5.0, 0.3], [6.2, 3.7, 0.4], [6.2, 3.55, 3.4], [6.0, 3.4, 4.3], [6.0, -2.8, 4.6]], 0.24, M.steel, { segments: 8, cut: 0.7 }); pipe([[5.4, 6.2, 5.3], [5.4, -3, 5.3]], 0.3, M.steel, { segments: 8 }); cylinder(0.5, 0.9, 5.4, -2.8, 5.3, M.steel, 'y', { segments: 14 }); cylinder(0.46, 0.16, 5.4, 3.4, 5.3, M.dark, 'y', { segments: 14 });
    cylinder(0.75, 1.6, 3.2, -1.6, 5.6, M.dark, 'z', { segments: 18 }); cylinder(0.8, 0.3, 3.2, -1.6, 4.9, M.steel, 'z', { segments: 18 });
  }));

  // MARK: Six fuel tanks
  const tanks = [];
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    const name = `Tank_${s > 0 ? 'R' : 'L'}${i + 1}`;
    tanks.push(name);
    const g = kit.group(name, s * 8.55, -5.05, -14.7 - i * 9.95), m = kit.group('', 0, 0, 0, g);
    m.scale.x = s;
    into(m, () => {
      const turned = (p, mt, o = {}) => lathe(p, 0, 0, 0, mt, 'x', { segments: 40, crease: 30, ...o }), R = 3.85;
      turned([[0, -4.35], [1.6, -4.25], [2.9, -3.9], [R - 0.25, -3.35], [R, -3.1], [R, -2.25], [R - 0.12, -2.2], [R - 0.12, -1.95], [R - 0.05, -1.9], [R - 0.05, 2.0], [R, 2.05], [R, 3.2], [R - 0.3, 3.5]], M.tank); turned([[R - 0.3, 3.5], [3.0, 3.95], [2.0, 4.3], [0, 4.55]], M.dark);
      const band = (x, w, mt, r = R + 0.06) => turned([[r - 0.06, x - w / 2 - 0.02], [r, x - w / 2], [r, x + w / 2], [r - 0.06, x + w / 2 + 0.02]], mt);
      band(-2.05, 0.2, M.steel); band(2.35, 0.17, M.steel); band(2.08, 0.26, M.orange, R + 0.03); band(-3.2, 0.1, M.steel, R + 0.02); band(0, 0.08, M.black, R + 0.01);
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; for (const x of [-2.65, 2.75]) box(0.22, 0.12, 0.4, x, Math.sin(a) * R, Math.cos(a) * R, M.grey, { turn: [-a + Math.PI / 2, 0, 0] }); }
      // Labels fore and aft.
      for (const d of [1, -1]) for (const [w, h, t, mt] of [[1.7, 3.0, 0.1, M.grey], [1.4, 2.6, 0.14, M.tank]]) skin([-1, -0.33, 0.33, 1].map((k) => { const a = -0.5 + (k * h) / 2 / R; return [[-w / 2, -0.1], [w / 2, -0.1], [w / 2, t], [-w / 2, t]].map(([x, e]) => [x + 0.7, Math.sin(a) * (R + e), d * Math.cos(a) * (R + e)]); }), mt);
      // Fat pipe over the back, from one end to the other.
      for (const d of [1, -1]) pipe([[4.0, 2.3, d * 2.7], [1.0, 2.35, d * 2.95], [-1.4, 1.1, d * 3.8], [-3.7, 1.0, d * 3.75]], 0.72, M.dark, { segments: 12, cut: 1.2 });
      // Outer end: coupling, two pulleys, belts, lower lock.
      turned([[1.45, 4.3], [1.45, 4.75], [1.3, 4.85], [1.0, 4.85], [0.95, 4.6]], M.steel, { segments: 28 }); turned([[0.95, 4.55], [0.9, 4.95], [0.6, 5.05], [0.55, 4.85], [0, 4.9]], M.dark, { segments: 24 }); cylinder(0.32, 0.3, 5.0, 0, 0, M.steel, 'x', { segments: 14 });
      for (const d of [1, -1]) {
        cylinder(0.98, 0.7, 4.2, 2.3, d * 2.25, M.dark, 'x', { segments: 22 }); cylinder(0.72, 0.12, 4.6, 2.3, d * 2.25, M.steel, 'x', { segments: 20 }); cylinder(0.6, 0.14, 4.62, 2.3, d * 2.25, M.tank, 'x', { segments: 20 }); box(0.12, 0.1, 0.8, 4.72, 2.3, d * 2.25, M.steel, { turn: [d * 0.8, 0, 0] });
        kit.bar([4.6, 1.6, d * 2.8], [4.75, -1.4, d * 1.1], 0.1, 0.26, M.grey, { parent: ctx }); kit.bar([4.75, -0.7, d * 0.8], [4.6, -1.3, d * 2.2], 0.24, 0.34, M.dark, { parent: ctx });
        cylinder(0.24, 0.7, 4.6, -2.3, d * 0.7, M.dark, 'x', { segments: 12 }); cylinder(0.25, 0.1, 4.9, -2.3, d * 0.7, M.orange, 'x', { segments: 12 }); cylinder(0.24, 0.7, 4.4, -3.0, d * 0.7, M.dark, 'x', { segments: 12 });
      }
      box(0.7, 2.0, 0.9, 4.4, -2.7, 0, M.dark); box(0.4, 1.7, 0.7, 4.75, 1.9, 0, M.dark); box(0.1, 0.9, 0.12, 4.98, 1.9, 0, M.orange); box(0.12, 0.5, 0.1, 4.8, -3.1, 0, M.orange);
      pipe([[4.2, 1.8, 0], [4.7, 3.4, 0], [4.7, 4.4, 0], [3.6, 5.0, 0]], 0.3, M.steel, { segments: 10, cut: 0.6 }); cylinder(0.42, 0.24, 4.7, 3.6, 0, M.dark, 'y', { segments: 14 });
      // Inner end: elbow up to the rail.
      pipe([[-4.2, 0.4, 0], [-4.6, 0.4, 0], [-4.75, 1.6, 0], [-4.75, 3.2, 0], [-3.4, 4.4, 0], [-2.2, 4.4, 0]], 0.3, M.steel, { segments: 10, cut: 0.7 }); for (const y of [2.0, 2.3, 2.6]) cylinder(0.46, 0.1, -4.75, y, 0, M.dark, 'y', { segments: 12 }); turned([[1.3, -4.2], [1.3, -4.6], [1.05, -4.65], [1.0, -4.4]].reverse(), M.steel, { segments: 24 }); cylinder(0.75, 0.6, -4.5, 0, 0, M.dark, 'x', { segments: 16 });
      // Carriage on the rail: clamps, rollers, pale side plates.
      box(5.2, 0.5, 4.6, 0, 4.0, 0, M.dark); for (const z of [1.7, -1.7]) { box(5.0, 0.7, 0.5, 0, 4.6, z, M.grey); cylinder(0.16, 5.6, 0, 4.3, z, M.steel, 'x', { segments: 8 }); for (const x of [-1.9, 1.9]) box(0.6, 1.0, 0.9, x, 4.35, z, M.dark); }
      for (const x of [-2.95, 2.95]) { box(0.36, 0.9, 5.4, x, 5.2, 0, M.steel); for (const z of [-1.8, 0, 1.8]) cylinder(0.32, 0.1, x + Math.sign(x) * 0.2, 5.2, z, M.dark, 'x', { segments: 12 }); box(0.08, 0.4, 1.0, x + Math.sign(x) * 0.2, 4.9, -0.8, M.grey); }
    });
  }

  // MARK: Ball turrets under the tail
  sym(() => at(8.5, 0.9, -41.3, [0, 0, 0], () => {
    box(3.0, 0.7, 4.2, 0, 0.2, 0.4, M.dark); cylinder(1.3, 0.5, 0, -0.3, 0, M.grey, 'y', { segments: 24 });
    lathe([[1.05, -0.4], [1.02, -0.8], [0.8, -1.35], [0.4, -1.65], [0, -1.7]].reverse(), 0, 0, 0, M.glass, 'y', { segments: 20 }); cylinder(0.75, 0.9, 0, -0.75, 0.05, M.dark, 'y', { segments: 14 }); box(1.7, 0.5, 0.5, 0, -0.6, 0.6, M.steel);
    for (const x of [-1.35, 1.35]) { cylinder(0.42, 0.4, x, -0.75, 0, M.steel, 'x', { segments: 14 }); at(x * 1.18, -0.75, -0.6, [0, Math.PI, 0], () => gun(2.6)); }
    box(4.4, 0.5, 1.2, 0, 0.0, 2.4, M.grey); for (const x of [-2.1, 2.1]) box(0.5, 0.8, 0.9, x, -0.1, 2.4, M.steel);
  }));

  // MARK: Landing skids, stored as the soles of the four feet
  const FEET = { RF: [16.05, 24.0], LF: [-16.05, 24.0], RB: [22.1, -18.1], LB: [-22.1, -18.1] };
  const pad = [[6.1, 0.2], [6.35, -0.15], [4.7, -0.9], [-5.5, -0.9], [-6.0, -0.5], [-5.6, -0.35], [4.4, -0.35], [5.7, 0.25]];
  for (const [name, [x, z]] of Object.entries(FEET)) {
    const y = SOLE + 0.9;
    for (const [aft, dz] of [['', 1.6], ['Aft', -4.4]]) {
      const g = kit.group(`Gear${aft}_${name}`, x, y, z + dz);
      into(g, () => {
        for (const s of [1, -1]) { box(0.26, 0.3, ARM, s * 0.55, 0, ARM / 2, M.steel); box(0.05, 0.06, ARM * 0.7, s * 0.72, 0.1, ARM / 2, M.orange); }
        cylinder(0.32, 1.5, 0, 0, 0, M.dark, 'x', { segments: 14 }); cylinder(0.3, 1.5, 0, 0, ARM, M.dark, 'x', { segments: 14 }); box(0.5, 0.36, ARM * 0.6, 0, 0.02, ARM * 0.5, M.grey);
        if (aft) return;
        into(kit.group(`Foot_${name}`, 0, 0, ARM, ctx), () => {
          // The skid runs under both arms: its middle is 3 m behind the front one.
          const c = -dz - ARM;
          slab(pad.map(([a, b]) => [a + c, b]), -0.98, 0.98, M.dark, { bevel: 0.12 });
          for (let i = 0; i < 14; i++) box(2.0, 0.1, 0.42, 0, -0.92, c - 5.0 + i * 0.72, M.black);
          for (const q of [0, -6]) { box(1.0, 0.3, 1.2, 0, -0.28, q, M.grey); }
          for (const s of [1, -1]) { box(0.05, 0.16, 8, s * 1.0, -0.6, c - 0.4, M.grey); box(0.05, 0.14, 0.5, s * 1.01, -0.6, c + 4.2, M.amber); }
        });
      });
    }
  }

  const boxMap = (p, n) => {
    const [x, y, z] = n.map(Math.abs);
    return (y > x && y > z ? [p[2], p[0]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / TILE);
  };
  const feet = Object.keys(FEET), share = {};
  for (const s of ['R', 'L']) for (const i of [2, 3]) share[`Tank_${s}${i}`] = `Tank_${s}1`;
  for (const f of ['LF', 'RB', 'LB']) for (const k of ['Gear', 'GearAft', 'Foot']) share[`${k}_${f}`] = `${k}_RF`;
  for (const f of ['RF']) share[`GearAft_${f}`] = 'Gear_RF';
  for (const f of ['LF', 'RB', 'LB']) share[`GearAft_${f}`] = 'Gear_RF';
  bake(THREE, root, {
    moving: ['Ramp', ...tanks, ...feet.flatMap((f) => [`Gear_${f}`, `GearAft_${f}`, `Foot_${f}`])],
    share,
    keep: (x, y, z) => Math.abs(x) < HOLD.half + 0.1 && z < HOLD.front + 0.1 && z > HOLD.back - 0.1 && y < -3.1 && y > -9.8,
    noShadow: ['Glass', 'Lamp', 'Screen', 'NavRed', 'EngineGlow'],
    maxEdge: 6,
    directions: 128,
    resolution: 1300,
    uv: (material, p, n) => {
      const l = Math.hypot(...n) || 1, unit = n.map((v) => v / l);
      return material === M.hull ? sheetUV(p, unit) : material.map ? boxMap(p, unit) : [0, 0];
    },
  });
  // Texture coordinates on 16 bits.
  const SPAN = 8;
  panels.repeat.set(SPAN, SPAN);
  const seen = new Set();
  root.traverse((o) => {
    const uv = o.isMesh && o.geometry.attributes.uv;
    if (!uv || seen.has(o.geometry)) return;
    seen.add(o.geometry);
    const tiled = o.material.map === panels;
    o.geometry.setAttribute('uv', new THREE.BufferAttribute(Int16Array.from(uv.array, (v) => Math.round(clamp(tiled ? v / SPAN : v, -1, 1) * 32767)), 2, true));
  });
  return root;
}
