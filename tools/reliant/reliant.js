// Original MISC Reliant (Kore), modelled by hand from public reference views (above, below, port, front,
// rear and landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures are
// drawn here, and there is no brand emblem.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X. The ship is built as it flies in space: the wing and
// the cockpit upright, the hold and its engines level, the engines aft. The "Wings" node is modelled in
// its own axes, those of the landed ship (span along X, the tractor beam on the −X side).
// Named nodes for the app (see web/models/reliant.json):
// - gear: "Wings" rolls flat (−90° about Z) while "Seat_*" keep the crew upright; "Fin_*" fold on the
//   wing, carried forward by "FinSlide_*" + "FinTrim_*" (two opposite turns = a straight slide);
//   "NozzleSlide_*" + "NozzleTrim_*" pull the petals into the engines; "Gear_*" and "GearDoor_*".
// - vtol: "Engine_*" turn −90° about X, exhaust down. ramp: "Ramp".
// The material "EngineGlow" lights up with engine power.
//
// The same ship gives the other versions (buildReliant*): Mako (news: rounded upper tip, camera ball on the
// lower one), Sen (science: black domes, four sensor panels on the lower tip), Tana (skirmisher: one large
// gun on each tip). They differ from the Kore by their colours, their wing tips and a gun under each wing.

import { detailKit, bake, curve, rounded, smooth, clamp } from '../asgard/detail.js';
import { panelTexture } from '../asgard/asgard.js';

function random(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

// MARK: - Measures

/** Outer wing: front of the blue tube, black seam behind it, half thickness, along the span. */
const LEAD = curve([[4.9, 5.35], [6.6, 5.28], [7.5, 5.12], [9.7, 4.76], [13.05, 4.0]]);
const SEAM = curve([[4.9, 4.62], [7, 4.52], [9.7, 4.3], [13.2, 3.72]]);
const HALF = curve([[4.3, 0.72], [6.3, 0.69], [7.5, 0.59], [8.5, 0.5], [10, 0.45], [13.9, 0.34]]);
/** Inner wing half thickness. */
const ROOT = curve([[1.4, 1.2], [2.6, 1.04], [5.1, 0.7]]);
/** Hold: half width, top and bottom along Z. */
const WIDE = curve([[1.35, 2.28], [1.1, 2.45], [-4.2, 2.45], [-7.1, 1.66], [-7.4, 1.56]]);
const TOP = curve([[1.35, 1.1], [1.1, 1.15], [-3.4, 1.15], [-7.1, 0.88], [-7.4, 0.8]]);
const BOTTOM = curve([[1.35, -1.14], [1.1, -1.2], [-4.2, -1.2], [-7.05, -0.17], [-7.4, -0.08]]);
const GROUND = -1.95;
const PIVOT = [3.95, 0, 0.2]; // engines
const RAMP = { z: -4.2, slope: Math.atan2(1.03, 2.85), length: Math.hypot(1.03, 2.85) };
/** Two opposite turns that slide a part along Z: D = 2 R sin(θ). */
const FIN_SLIDE = { D: 2.15, R: 1.3 }, NOZZLE_SLIDE = { D: 1.15, R: 0.65 };

// MARK: - Markings: one sheet for the wing, the inner wing and the hold

const SHEET = 2048, K = 140;
const DRAWN = 0.8; // the sheet is drawn at 80 % of these pixels, to keep the file small
const WHITE = [2020 / SHEET, 1 - 2020 / SHEET];
const uvPx = (x, y) => [x / SHEET, 1 - y / SHEET];
const wingUv = (x, z) => uvPx((Math.abs(x) - 4) * K, (5.7 - z) * K);
const innerUv = (x, z) => uvPx(1490 + (Math.abs(x) - 1.2) * K, (5.2 - z) * K);
const holdTopUv = (x, z) => uvPx((1.6 - z) * K, 1130 + Math.abs(x) * K);
const holdSideUv = (y, z) => uvPx((1.6 - z) * K, 1510 + (1.3 - y) * K);

function sheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.round(SHEET * DRAWN);
  const g = canvas.getContext('2d');
  const rnd = random(23);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, SHEET, SHEET);
  const m = 1 / K, INK = 'rgba(24,25,28,0.85)';
  const path = (p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
  const fill = (p, c) => { path(p); g.closePath(); g.fillStyle = c; g.fill(); };
  const line = (p, w = 1.8, c = INK, close) => { path(p); if (close) g.closePath(); g.strokeStyle = c; g.lineWidth = w * m; g.stroke(); };
  const pill = (x, y, w, h, r, stroke = INK, inner) => {
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r);
    if (inner) { g.fillStyle = inner; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2 * m; g.stroke(); }
  };
  const dot = (x, y, r = 0.022, c = 'rgba(24,25,28,0.7)') => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const rivets = (p, step = 0.17) => p.slice(1).forEach((q, i) => {
    const a = p[i], n = Math.max(1, Math.floor(Math.hypot(q[0] - a[0], q[1] - a[1]) / step));
    for (let k = 0; k <= n; k++) dot(a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n, 0.018);
  });
  const seam = (p, off = 0.05) => { line(p); rivets(p.map(([x, y]) => [x + off, y + off])); };
  /** Mottled bare metal over a rectangle. */
  const mottle = (x0, y0, x1, y1, n) => {
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    for (let i = 0; i < n; i++) {
      // Flat irregular stains: light on the file, unlike gradients.
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), r = 0.08 + rnd() * 0.42, n0 = 11;
      const p = Array.from({ length: n0 }, (_, k) => { const a = (k / n0) * Math.PI * 2, q = r * (0.45 + rnd() * 0.75); return [x + Math.cos(a) * q * 1.4, y + Math.sin(a) * q]; });
      fill(p, rnd() < 0.62 ? `rgba(48,46,42,${0.03 + rnd() * 0.05})` : `rgba(255,255,255,${0.08 + rnd() * 0.12})`);
    }
    g.restore();
  };
  const region = (sx, sy, ox, oy) => g.setTransform(sx * K * DRAWN, 0, 0, sy * K * DRAWN, ox * DRAWN, oy * DRAWN);

  // Outer wing: (span, −z).
  region(1, 1, -4 * K, 5.7 * K);
  const w = (p) => p.map(([x, z]) => [x, -z]);
  g.fillStyle = '#d2d2ce'; g.fillRect(4, -5.7, 10.6, 8);
  mottle(4, -5.7, 14.6, 2.3, 190);
  fill(w([[7.05, 4.7], [13.3, 3.9], [13.3, 2.78], [7.05, 2.9]]), 'rgba(70,70,70,0.3)');
  fill(w([[8.15, -0.75], [13.95, 2.2], [13.2, 2.75]]), 'rgba(255,255,255,0.42)');
  fill(w([[10.58, 4.4], [11.14, 4.3], [11.14, 0.4], [10.58, 0.1]]), '#f7f7f3');
  line(w([[10.58, 4.4], [10.58, 0.1]])); line(w([[11.14, 4.4], [11.14, 0.4]]));
  line(w([[8.15, -0.75], [13.2, 2.75]])); rivets(w([[8.2, -0.6], [13.1, 2.8]]));
  seam(w([[5.96, 4.6], [5.96, 0.9]])); seam(w([[7.1, 4.5], [7.1, 0.5]]));
  seam(w([[8.4, 2.8], [8.4, -0.3]])); line(w([[8.95, 2.5], [8.95, 0.05]])); line(w([[8.95, 1.5], [10.58, 1.5]]));
  seam(w([[9.95, 4.3], [9.95, 2.9]])); line(w([[7.2, 3.8], [13, 3.35]])); line(w([[11.6, 2.8], [11.6, 1.7]]));
  rivets(w([[7.2, 2.72], [13, 2.62]]));
  for (const [x, z, a, b] of [[5.75, 2.55, 0.16, 1.4], [8.62, 2.1, 0.3, 0.22], [8.62, 0.68, 0.3, 0.22], [10.86, 0.95, 0.32, 0.6]]) pill(x, -z, a, b, 0.05, INK, 'rgba(60,60,62,0.35)');
  for (const [x, z] of [[9.1, 1.6], [10.4, 1.6], [12.3, 1.75]]) pill(x, -z, 0.22, 0.12, 0.03, null, '#26272a');
  for (const x of [10.7, 10.98]) pill(x, -3.95, 0.07, 0.42, 0.02, null, '#26272a');
  for (const [x, z] of [[7.22, 2.25], [8.2, 2.2]]) { pill(x, -z - 0.0, 0.14, 0.4, 0.07, INK, '#3a3b3e'); fill(w([[x - 0.05, z - 0.32], [x + 0.05, z - 0.32], [x, z - 0.42]]), '#e8a61e'); }
  line(w([[8.45, -0.42], [8.75, -0.42], [8.6, -0.1]]), 1.6, INK, true);
  pill(12.3, 0, 0.0001, 0.0001, 0);
  for (let i = 0; i < 40; i++) dot(7.4 + rnd() * 6, -(1.6 + rnd() * 2.6), 0.014);

  // Inner wing.
  region(1, 1, 1490 - 1.2 * K, 5.2 * K);
  g.fillStyle = '#d2d2ce'; g.fillRect(1.2, -5.2, 4, 3.7);
  mottle(1.2, -5.2, 5.2, -1.5, 60);
  for (const off of [0, 0.1]) rivets(w([[1.75 + off, 3.55], [4.25 + off, 3.0 - off]]), 0.14);
  line(w([[1.8, 3.6], [4.25, 3.05]]));
  for (const [x, z] of [[2.15, 3.25], [3.7, 3.45], [3.4, 2.5], [1.75, 2.95]]) pill(x, -z, 0.14, 0.24, 0.04, INK, '#4a4b4e');
  for (const [x, z] of [[2, 3.95], [3.5, 3.85], [4.5, 3.8]]) dot(x, -z, 0.03);

  // Hold, top: (−z, half width).
  region(1, 1, 1.6 * K, 1130);
  g.fillStyle = '#cfcfcb'; g.fillRect(-1.6, 0, 9.14, 2.6);
  mottle(-1.6, 0, 7.5, 2.6, 150);
  fill([[-1.4, 1.08], [4, 1.08], [7.5, 0.72], [7.5, 0.96], [4, 1.36], [-1.4, 1.36]], '#f0f0ec');
  line([[-1.4, 1.08], [4, 1.08], [7.5, 0.72]]); line([[-1.4, 1.36], [4, 1.36], [7.5, 0.96]]);
  rivets([[-1.3, 1.03], [4, 1.03]]); rivets([[-1.3, 1.42], [4, 1.42], [7.4, 1.02]]);
  for (const x of [3.5, 4.05, 5.2, 6.65]) seam([[x, 0], [x, 2.6]]);
  for (const x of [0.1, 1.25]) seam([[x, 1.36], [x, 2.6]]);
  for (const x of [0.55, 1.75, 2.95]) pill(x, 1.95, 0.52, 0.86, 0.09);
  for (let i = 0; i < 9; i++) line([[-0.12, 1.5 + i * 0.1], [0.06, 1.6 + i * 0.1]], 4, 'rgba(60,60,62,0.55)');
  for (const y of [1.46, 2.42]) { dot(-0.02, y, 0.07, '#2c2d30'); dot(-0.02, y, 0.035, '#a9aaa8'); }
  pill(-1.05, 1.22, 0.45, 0.07, 0.03, null, '#26272a'); pill(1.85, 1.22, 0.16, 0.16, 0.05);
  for (let i = 0; i < 6; i++) pill(6.82 + i * 0.06, 0.88, 0.03, 0.17, 0.01, null, '#26272a');
  for (const [x, y] of [[0.3, 1.8], [1.5, 1.8], [2.6, 2.2], [4.6, 0.5], [5.8, 0.4], [3.0, 0.5], [2.2, 0.9]]) dot(x, y, 0.03);
  // Hold, side: (−z, −y).
  region(1, 1, 1.6 * K, 1510 + 1.3 * K);
  g.fillStyle = '#cfcfcb'; g.fillRect(-1.6, -1.3, 9.14, 2.6);
  mottle(-1.6, -1.3, 7.5, 1.3, 120);
  for (const x of [-0.6, 0.6, 1.9, 3.3, 4.2, 5.7]) seam([[x, -1.3], [x, 1.3]]);
  seam([[-1.4, -0.5], [4.2, -0.5], [7.3, -0.4]]); seam([[-1.4, 0.75], [4.2, 0.75]]);
  pill(1.2, 0.1, 0.8, 0.7, 0.08); pill(4.9, 0.1, 0.7, 0.5, 0.08);
  for (const [x, y] of [[5.8, -0.3], [7.0, -0.25]]) fill([[x, y], [x + 0.1, y], [x + 0.05, y - 0.1]], '#e8a61e');

  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// MARK: - Cockpit outline

/** Outline of the canopy seen from the front (landed ship), as a smooth closed curve. */
const QUARTER = [[2.53, 0], [2.45, 0.34], [2.14, 0.62], [1.7, 0.83], [1.37, 1.14], [0.95, 1.25], [0.62, 1.16], [0.3, 1.12]];
const CANOPY = (() => {
  const q = QUARTER, all = [...q, ...q.slice().reverse().map(([x, y]) => [-x, y]), ...q.slice(1).map(([x, y]) => [-x, -y]), ...q.slice(1).reverse().map(([x, y]) => [x, -y])];
  const out = [], n = all.length;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [all[(i + n - 1) % n], all[i], all[(i + 1) % n], all[(i + 2) % n]];
    for (const t of [0, 0.5]) {
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  return out;
})();
/** Distance from the axis to the outline, at angle a. */
const reachAt = (a) => {
  const ux = Math.cos(a), uy = Math.sin(a);
  for (let i = 0; i < CANOPY.length; i++) {
    const p = CANOPY[i], q = CANOPY[(i + 1) % CANOPY.length];
    const ex = q[0] - p[0], ey = q[1] - p[1], det = ex * uy - ey * ux;
    if (Math.abs(det) < 1e-9) continue;
    const s = (ux * p[1] - uy * p[0]) / det, r = Math.abs(ux) > 0.5 ? (p[0] + ex * s) / ux : (p[1] + ey * s) / uy;
    if (s >= -1e-6 && s <= 1 + 1e-6 && r > 0) return r;
  }
  return 1;
};
const FRAME_Z = 4.93, NOSE = 6.76;
const canopyZ = (x, y) => FRAME_Z + (NOSE - FRAME_Z) * Math.sqrt(Math.max(0, 1 - (Math.hypot(x, y) / reachAt(Math.atan2(y, x))) ** 2));

// MARK: - The ship

/** Colours of the other versions: hull (over the drawn sheet), accent, bare parts, tip fairing. */
const VERSIONS = {
  mako: { hull: 0x8b8b98, hold: 0x86868f, accent: 0xc8920c, metal: 0x81818e, tip: 0x9a9aa6, stripe: 0x3a3b3e },
  sen: { hull: 0x9c9d8b, hold: 0x969785, accent: 0x4a2729, metal: 0x969785, tip: 0xc6c7be, stripe: 0xa06a24 },
  tana: { hull: 0x62664a, hold: 0x70735c, accent: 0x36433f, metal: 0x585c43, tip: 0xb4b5ae, stripe: 0x8c7a2a },
};
export const buildReliantMako = (THREE) => buildReliant(THREE, 'mako');
export const buildReliantSen = (THREE) => buildReliant(THREE, 'sen');
export const buildReliantTana = (THREE) => buildReliant(THREE, 'tana');

export function buildReliant(THREE, version) {
  const look = VERSIONS[version] ?? { hull: 0x92928f, hold: 0x92928f, accent: 0x36435f, metal: 0x7b7b7a, tip: 0xc3c3be };
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1);
  const marks = sheet(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.4, roughness: 0.5, ...extra });
  const bare = { map: marks, metalness: 0.45, roughness: 0.46 };
  const M = {
    wing: mat('Wing', look.hull, bare),
    inner: mat('InnerWing', look.hull, bare),
    hold: mat('Hold', look.hold, bare),
    metal: mat('Metal', look.metal, { map: panels, metalness: 0.55, roughness: 0.42 }),
    blue: mat('Blue', look.accent, { map: panels, metalness: 0.4, roughness: 0.48 }),
    white: mat('White', 0xc3c3be, { metalness: 0.1, roughness: 0.5 }),
    dark: mat('Dark', 0x3a3b3e, { map: panels, metalness: 0.45, roughness: 0.52 }),
    black: mat('Black', 0x18191b, { metalness: 0.4, roughness: 0.6 }),
    steel: mat('Steel', 0x9a9c9f, { metalness: 0.85, roughness: 0.32 }),
    seat: mat('Seat', 0x1d1e21, { roughness: 0.85, metalness: 0.05 }),
    cloth: mat('Cloth', 0x2a86c4, { roughness: 0.8, metalness: 0.05 }),
    room: mat('Room', 0x5b5a58, { map: panels, metalness: 0.3, roughness: 0.6 }),
    orange: mat('Orange', 0xe06a1e, { emissive: 0x9a3a08, emissiveIntensity: 0.6 }),
    yellow: mat('Yellow', 0xd89a1c, { metalness: 0.1 }),
    crate: mat('Crate', 0xa2453c, { roughness: 0.65, metalness: 0.15 }),
    glass: mat('Glass', 0x18262e, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.62 }),
    screen: mat('Screen', 0x2bb6d8, { emissive: 0x1fa8d0, emissiveIntensity: 1.2 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xe6f2ff, emissiveIntensity: 1.5 }),
    ring: mat('RetroRing', 0x3a55ff, { emissive: 0x2a48ff, emissiveIntensity: 1.4 }),
    glow: mat('EngineGlow', 0x7cc8ff, { emissive: 0x2f9dff, emissiveIntensity: 2.2 }),
    red: mat('NavRed', 0x9a0c08, { emissive: 0xe01204, emissiveIntensity: 0.9 }),
  };
  M.truss = version ? mat('Truss', 0x55575b, { map: panels, metalness: 0.5, roughness: 0.48 }) : M.metal; // frame of the tail's root
  M.tip = version ? mat('Tip', look.tip, { metalness: 0.2, roughness: 0.42 }) : M.white;
  M.stripe = version ? mat('Stripe', look.stripe, { metalness: 0.1 }) : M.yellow; // rear edge of the fins
  const root = new THREE.Group();
  root.name = `MiscReliant${version ? '_' + version : ''}`;
  const { soup, shell, skin, loft, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');
  /** Round bar through points. */
  const tube = (points, r, material, parent, n = 6) => {
    const P = points.map((p) => new THREE.Vector3(...p));
    const rings = P.map((p, i) => {
      const d = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize();
      const u = new THREE.Vector3().crossVectors(d, Math.abs(d.x) > 0.8 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
      const v = new THREE.Vector3().crossVectors(d, u);
      return Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2; return p.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).toArray(); });
    });
    return skin(rings, material, { parent, crease: 70 });
  };
  /** Group that a pair of opposite turns slides forward by D. */
  const slider = (name, trim, parent, [x, y, z], { D, R }) => {
    const c = Math.sqrt(R * R - (D * D) / 4);
    const outer = group(name, x, y - c, z + D / 2, parent);
    return group(trim, 0, c, -D / 2, outer);
  };
  /** Plate on the upper (f = 1) or lower (f = −1) face; h(x, z): height of its outside. */
  const plate = (points, s, f, h, thick, material, options = {}) => {
    const line = points.map(([x, z, r]) => [x * s, z, r ?? 0.03]);
    const o = { cell: 0.8, round: 0.04, ...options };
    return f > 0 ? shell(rounded(line, 0.03, 2), h, (x, z) => h(x, z) - thick, material, o)
      : shell(rounded(line, 0.03, 2), (x, z) => thick - h(x, z), (x, z) => -h(x, z), material, o);
  };

  // MARK: Wing assembly, in the landed ship's axes.
  const wings = group('Wings', 0, 0, 0);
  wings.rotation.z = Math.PI / 2;
  const W = { parent: wings };
  const H = (x) => HALF(Math.abs(x)), I = (x) => ROOT(Math.abs(x));

  both((s) => {
    const X = (p) => p.map(([x, y, z]) => [x * s, y, z]);
    // Blue leading edge: a half round tube, cut in sections by thin seams.
    const nose = (x, h, front, back) => Array.from({ length: 13 }, (_, k) => {
      const a = -Math.PI / 2 + (k / 12) * Math.PI;
      return [x * s, Math.sin(a) * h, back + Math.pow(Math.cos(a), 0.8) * (front - back)];
    });
    const cuts = [4.92, 6.3, 7.5, 8.6, 9.9, 11.4, 13.05];
    cuts.slice(1).forEach((x1, i) => {
      const x0 = cuts[i] + (i ? 0.012 : 0), n = 3, xs = Array.from({ length: n + 1 }, (_, k) => x0 + ((x1 - 0.012 - x0) * k) / n);
      skin(xs.map((x) => nose(x, H(x) + 0.05, LEAD(x), SEAM(x) - 0.02)), M.blue, W);
    });
    skin([4.95, 9, 13].map((x) => nose(x, H(x) + 0.025, LEAD(x) - 0.03, SEAM(x) - 0.02)), M.black, W);
    skin([4.9, 5.0].map((x) => nose(x, H(x) + 0.09, LEAD(x) + 0.04, SEAM(x) - 0.05)), M.blue, W);
    skin([4.87, 4.905].map((x) => nose(x, H(x) + 0.0, LEAD(x) - 0.05, SEAM(x))), M.black, W);
    // Its fittings: long blister, small box, vents, square doors.
    const pod = (x, k) => { const r = 0.2 * k; return Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [x * s, Math.sin(a) * r * 1.15, LEAD(x) - 0.1 + Math.cos(a) * r]; }); };
    skin([[8.95, 0.35], [9.03, 0.75], [9.2, 1], [10.85, 1], [11.02, 0.75], [11.1, 0.35]].map(([x, k]) => pod(x, k)), M.blue, W);
    box(0.24, 0.34, 0.16, 5.95 * s, 0, LEAD(5.95) + 0.03, M.blue, { parent: wings, bevel: 0.05 });
    box(0.1, 0.18, 0.04, 5.95 * s, 0, LEAD(5.95) + 0.12, M.black, W);
    for (let i = 0; i < 3; i++) box(0.32, 0.03, 0.05, 7.95 * s, 0.09 - i * 0.09, LEAD(7.95), M.black, W);
    for (const y of [0.3, -0.3]) box(0.36, 0.36, 0.05, 5.32 * s, y, LEAD(5.3) - 0.055, M.dark, { parent: wings, turn: [y > 0 ? -0.35 : 0.35, 0, 0] });

    // Body: recessed skin, plates on it, trailing edge left open like a box with louvres.
    const core = [[4.45, 2.2], [5.35, 3.8], [5.35, 4.6], [9.7, 4.28], [13.25, 3.7], [13.35, 2.75], [8.1, 0.05], [7.6, 0.75], [5.35, 1.35], [4.45, 1.65]];
    shell(core.map(([x, z]) => [x * s, z]), (x) => H(x) - 0.11, (x) => 0.11 - H(x), M.wing, { parent: wings, cell: 0.8, round: 0.02 });
    for (const f of [1, -1]) {
      const h = (x) => H(x);
      plate([[4.42, 2.24, 0.08], [5.33, 3.86], [5.33, 4.58], [7.05, 4.47, 0.12], [7.05, 0.56], [5.4, 1.1], [4.42, 1.5, 0.1]], s, f, h, 0.12, M.wing, W);
      plate([[7.07, 2.95, 0.05], [13.1, 2.8], [13.75, 2.62], [13.86, 2.12], [7.86, -0.96, 0.05], [7.72, 0.2, 0.2], [7.07, 0.55]], s, f, h, 0.12, M.wing, W);
      plate([[7.62, SEAM(7.62) - 0.12], [13.0, SEAM(13) - 0.12], [13.0, 3.28], [7.62, 3.5, 0.08]], s, f, (x) => H(x) - 0.03, 0.1, M.wing, W);
      // Black step between tube and plates.
      plate([[4.98, SEAM(5) + 0.05], [7, SEAM(7) + 0.05], [9.7, SEAM(9.7) + 0.05], [13.05, SEAM(13.05) + 0.05], [13.05, SEAM(13.05) - 0.06], [9.7, SEAM(9.7) - 0.06], [7, SEAM(7) - 0.09], [4.98, SEAM(5) - 0.09]], s, f, (x) => H(x) + 0.03, 0.12, M.black, { ...W, round: 0 });
      for (const [x, l] of [[6.2, 0.6], [8.6, 0.8], [11.6, 0.8]]) box(l, 0.05, 0.12, x * s, f * (H(x) + 0.03), SEAM(x) - 0.12, M.black, W);
      // Slots, hatches and lifting points.
      for (const [x, z, a, l] of [[5.62, 2.55, 0.14, 1.35], [4.98, 2.15, 0.15, 0.6]]) { box(a + 0.08, 0.03, l + 0.1, x * s, f * H(x), z, M.dark, W); box(a, 0.03, l, x * s, f * (H(x) + 0.008), z, M.black, W); }
      for (const [x, z] of [[9.35, 0.62], [9.6, 0.38]]) box(0.52, 0.05, 0.14, x * s, f * (H(x) + 0.01), z, M.black, { parent: wings, turn: [0, 0.5 * s, 0] });
      prism(rounded([[-0.3, -0.24], [0.24, -0.3], [0.3, 0.2], [-0.2, 0.28]], 0.06, 2), -0.03, 0.03, M.black, { parent: wings, bevel: 0.01 }).position.set(6.45 * s, f * H(6.45), 1.45);
      wings.children.at(-1).rotation.x = -Math.PI / 2;
      // Manoeuvring dome with its three jets.
      const dx = 11.85 * s, dz = 2.8, dy = H(11.85) - 0.04;
      const dome = group('', dx, f * dy, dz, wings);
      if (f < 0) dome.rotation.x = Math.PI;
      lathe([[0.82, 0], [0.8, 0.06], [0.72, 0.21], [0.7, 0.23]], 0, 0, 0, M.metal, 'y', { parent: dome, segments: 32 });
      for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; box(0.05, 0.02, 0.16, Math.sin(a) * 0.775, 0.14, Math.cos(a) * 0.775, M.black, { parent: dome, turn: [0.9, a, 0.3] }).rotation.order = 'YXZ'; }
      lathe([[0.71, 0.2], [0.69, 0.25], [0.5, 0.33], [0.22, 0.37], [0.2, 0.33], [0.12, 0.33], [0.1, 0.36], [0, 0.36]], 0, 0, 0, M.blue, 'y', { parent: dome, segments: 32 });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        const jet = lathe([[0.16, -0.05], [0.16, 0.03], [0.13, 0.035], [0.12, -0.02], [0, -0.02]], Math.sin(a) * 0.38, 0.325, Math.cos(a) * 0.38, M.black, 'y', { parent: dome, segments: 12 });
        jet.scale.z = 0.65; jet.rotation.set(0, a, 0);
        lathe([[0.1, 0], [0, 0.01]], Math.sin(a) * 0.38, 0.335, Math.cos(a) * 0.38, M.yellow, 'y', { parent: dome, segments: 10 });
      }
      for (const [x, z] of [[0.62, 0.72], [-0.62, 0.72], [0.62, -0.72], [-0.62, -0.72]]) box(0.16, 0.06, 0.1, x, 0.04, z, M.steel, { parent: dome, turn: [0, 0.7, 0] });
      // Struts of the tail's root: a dark plate with a triangulated frame.
      const truss = [[5.36, 1.12], [7.05, 0.56], [7.36, 0.42], [7.72, 0.2], [7.82, -0.92], [6.5, -1.65], [5.36, -1.12]];
      plate(truss, s, f, (x) => H(x) - 0.1, 0.06, M.dark, W);
      const t = (x, z) => [x * s, f * (H(x) - 0.08), z];
      const joints = [[5.45, 1.05], [7.6, 0.2], [7.72, -0.85], [6.5, -1.55], [5.45, -1.05]];
      joints.forEach((p, i) => bar(t(...p), t(...joints[(i + 1) % 5]), 0.14, 0.1, M.truss, W));
      bar(t(6.55, 0.6), t(6.5, -1.5), 0.13, 0.1, M.truss, W); bar(t(6.52, -0.1), t(5.5, 1.0), 0.12, 0.09, M.truss, W); bar(t(6.52, -0.1), t(5.5, -1.0), 0.12, 0.09, M.truss, W);
      // Boom and its rail.
      slab([[1.15, f * 0.36], [1.05, f * 0.54], [-1.2, f * 0.54], [-4.55, f * 0.5], [-4.85, f * 0.4], [-4.7, f * 0.34], [-1.2, f * 0.32]], 5.16 * s, 5.44 * s, M.dark, { parent: wings, bevel: 0.03 });
      for (let i = 0; i < 16; i++) box(0.03, 0.09, 0.05, 5.155 * s, f * 0.43, -1.4 - i * 0.1, M.steel, W);
      cylinder(0.05, 1.1, 5.15 * s, f * 0.43, -3.9, M.steel, 'z', { parent: wings, segments: 8 });
      box(0.22, 0.2, 0.34, 5.3 * s, f * 0.56, 0.9, M.steel, W);
    }
    // Louvres inside the open trailing edge.
    const edge = (x) => -0.96 + ((x - 7.86) * 3.08) / 6;
    for (let i = 0; i < 26; i++) {
      const x = 8.25 + i * 0.2;
      for (const f of [1, -1]) box(0.05, H(x) * 0.7, 0.3, x * s, f * H(x) * 0.44, edge(x) + 0.52, M.dark, { parent: wings, turn: [0, 0.5 * s, 0] });
    }
    bar([7.95 * s, 0, -0.66], [13.3 * s, 0, 2.1], 0.2, 0.05, M.metal, W);
    for (const x of [7.95, 10, 12]) box(0.06, 2 * H(x) - 0.2, 0.5, x * s, 0, edge(x) + 0.42, M.metal, W);
    slab([[-0.75, 0.5], [-0.95, 0.5], [-0.95, -0.5], [-0.75, -0.5]], 7.78 * s, 7.86 * s, M.metal, W);
    // Louvres at the tail's root.
    for (let i = 0; i < 9; i++) box(0.05, 0.84, 0.25, (5.7 + i * 0.2) * s, 0, -0.75 - (i < 4 ? i * 0.1 : (8 - i) * 0.09), M.black, W);

    // Tools on the upper side, weapons on the lower one.
    lathe([[0, -0.92], [0.18, -0.88], [0.33, -0.72], [0.37, -0.5], [0.37, 0.5], [0.33, 0.72], [0.18, 0.88], [0, 0.92]], 6.5 * s, H(6.5) - 0.02, 2.85, M.steel, 'z', { parent: wings, segments: 20 });
    wings.children.at(-1).scale.z = 0.85; // (turned part: flattened toward the wing)
    box(0.5, 0.03, 0.9, 6.5 * s, H(6.5) + 0.3, 2.85, M.metal, { parent: wings, bevel: 0.01 });
    box(0.44, 0.06, 0.56, 7.75 * s, H(7.75), 1.4, M.black, W); box(0.36, 0.08, 0.48, 7.75 * s, H(7.75), 1.4, M.metal, { parent: wings, bevel: 0.03 });
    prism(rounded([[-0.45, -0.95], [0.45, -0.95], [0.45, 0.75], [-0.45, 1.05]], 0.12, 3), -0.02, 0.02, M.metal, { parent: wings, bevel: 0.01 });
    wings.children.at(-1).position.set(6.5 * s, -H(6.5), 2.75); wings.children.at(-1).rotation.x = Math.PI / 2;
    const missile = (x, y, z, l, r) => {
      lathe([[0, -l / 2], [r * 0.8, -l / 2], [r, -l * 0.42], [r, l * 0.3], [r * 0.7, l * 0.42], [0, l / 2]], x, y, z, M.metal, 'z', { parent: wings, segments: 10 });
      for (const k of [0, 1]) for (const zz of [-0.36, 0.12]) box(k ? 0.02 : r * 4, k ? r * 4 : 0.02, l * 0.12, x, y, z + l * zz, M.dark, W);
    };
    for (const x of [7.45, 7.78]) missile(x * s, -H(x) - 0.2, 2.1, 1.9, 0.09);
    box(0.5, 0.14, 0.6, 7.62 * s, -H(7.6) - 0.08, 1.8, M.dark, { parent: wings, bevel: 0.03 });
    if (version) {
      // Slim gun on its mount.
      const X8 = 8.85 * s, Y8 = -H(8.85) - 0.24;
      box(0.2, 0.2, 1.0, X8, Y8, 2.6, M.dark, { parent: wings, bevel: 0.04 }); box(0.26, 0.12, 0.6, X8, Y8 + 0.02, 2.55, M.metal, { parent: wings, bevel: 0.03 });
      for (let i = 0; i < 4; i++) box(0.22, 0.05, 0.05, X8, Y8, 2.75 + i * 0.1, M.black, W);
      cylinder(0.06, 0.5, X8, Y8, 3.3, M.steel, 'z', { parent: wings, segments: 10 }); cylinder(0.035, 1.5, X8, Y8, 4.2, M.black, 'z', { parent: wings, segments: 8 }); cylinder(0.05, 0.2, X8, Y8, 4.9, M.dark, 'z', { parent: wings, segments: 8 });
    } else missile(8.85 * s, -H(8.85) - 0.14, 2.9, 1.7, 0.07);
    box(0.12, 0.1, 0.5, 8.85 * s, -H(8.85) - 0.04, 2.6, M.dark, W);

    // Wing tip: a rounded cap (Mako and Sen, upper wing), else a ball on its neck with what it carries.
    const cap = s > 0 && (version === 'mako' || version === 'sen');
    if (cap) {
      const R = 0.44, arc = Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI / 2; return [Math.cos(a) * R, 3.62 + Math.sin(a) * R * 1.1]; });
      lathe([[0, 2.0], [0.2, 2.02], [0.3, 2.3], [R, 3.0], [R, 3.6]], 13.5 * s, 0, 0, M.tip, 'z', { parent: wings, segments: 28 }).scale.y = 0.86;
      lathe([[R, 3.6], ...arc], 13.5 * s, 0, 0, version === 'sen' ? M.black : M.tip, 'z', { parent: wings, segments: 28 }).scale.y = 0.86;
      lathe([[R + 0.004, 3.57], [R + 0.012, 3.58], [R + 0.012, 3.62], [R + 0.004, 3.63]], 13.5 * s, 0, 0, M.dark, 'z', { parent: wings, segments: 28 }).scale.y = 0.86;
      box(0.03, 0.34, 0.46, 13.94 * s, 0, 3.2, M.metal, { parent: wings, bevel: 0.01 }); for (const f of [1, -1]) for (const z of [2.8, 3.4]) cylinder(0.02, 0.03, 13.94 * s, f * 0.2, z, M.dark, 'x', { parent: wings, segments: 6 });
      box(0.05, 0.14, 0.2, 13.62 * s, 0, 2.0, M.red, W); for (let i = 0; i < 5; i++) box(0.05, 0.06, 0.08, 13.12 * s, 0.36, 2.9 + i * 0.16, i % 2 ? M.white : M.black, W);
    } else {
      lathe([[0, 0], [0.33, 0], [0.42, 0.03], [0.42, 0.34], [0.33, 0.38], [0.33, 0.62], [0, 0.62]], 13.02 * s, 0, 3.42, M.blue, 'x', { parent: wings, segments: 20 });
      if (s < 0) wings.children.at(-1).rotation.z = Math.PI / 2;
      lathe(Array.from({ length: 13 }, (_, k) => { const a = -Math.PI / 2 + (k / 12) * Math.PI; return [Math.cos(a) * 0.46, Math.sin(a) * 0.5]; }), 13.79 * s, 0, 3.42, version === 'sen' ? M.black : M.steel, 'y', { parent: wings, segments: 24 });
      lathe([[0.475, -0.06], [0.485, -0.05], [0.485, 0.05], [0.475, 0.06]], 13.79 * s, 0, 3.42, M.dark, 'y', { parent: wings, segments: 24 });
      box(0.05, 0.3, 0.3, 14.23 * s, 0, 3.42, M.dark, { parent: wings, bevel: 0.02 });
      loft([{ z: 3.05, p: [[13.35, 0.34], [14.1, 0.3], [14.1, -0.3], [13.35, -0.34]] }, { z: 2.5, p: [[13.2, 0.35], [14.12, 0.26], [14.12, -0.26], [13.2, -0.35]] }, { z: 2.05, p: [[13.5, 0.3], [13.98, 0.2], [13.98, -0.2], [13.5, -0.3]] }].map(({ z, p }) => ({ z, p: p.map(([x, y]) => [x * s, y]) })), M.tip, { parent: wings, radius: 0.12 });
      box(0.03, 0.12, 0.2, 13.85 * s, 0, 2.02, M.red, W);
      const x = 13.79 * s;
      if (version === 'mako') {
        // Camera ball: painted hood, dark eye with its lens, side handles.
        lathe(Array.from({ length: 11 }, (_, k) => { const a = -Math.PI / 2 + (k / 10) * Math.PI; return [Math.cos(a) * 0.52, Math.sin(a) * 0.56]; }), x - 0.02 * s, 0, 3.3, M.blue, 'y', { parent: wings, segments: 26 });
        cylinder(0.3, 0.3, x, 0, 3.86, M.black, 'z', { parent: wings, segments: 24 }); lathe([[0.26, 0], [0.2, 0.05], [0.1, 0.08], [0, 0.09]], x, 0, 4.0, M.glass, 'z', { parent: wings, segments: 20 }); cylinder(0.31, 0.04, x, 0, 4.0, M.steel, 'z', { parent: wings, segments: 24 });
        for (const f of [1, -1]) { cylinder(0.2, 0.12, x, f * 0.58, 3.3, M.dark, 'y', { parent: wings, segments: 18 }); box(0.1, 0.06, 0.7, x, f * 0.63, 3.62, M.dark, { parent: wings, bevel: 0.02 }); }
        box(0.34, 0.3, 0.4, 14.16 * s, 0, 3.2, M.dark, { parent: wings, bevel: 0.04 }); box(0.03, 0.12, 0.12, 14.34 * s, 0.08, 3.25, M.lamp, W);
      } else if (version === 'sen') {
        // Cross of four eight-sided sensor panels, behind the dome and facing outward.
        for (const f of [1, -1]) {
          bar([14.12 * s, f * 0.2, 2.5], [14.12 * s, f * 1.1, 2.5], 0.1, 0.12, M.white, W);
          for (const z of [2.86, 2.14]) {
            const face = (k, y0) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8 + 1 / 16) * Math.PI * 2; return [Math.cos(a) * 0.47 * k, Math.sin(a) * 0.37 * k * 1.0 + y0]; });
            const panel = group('', 14.16 * s, f * 0.88, z, wings); panel.rotation.y = (Math.PI / 2) * s; // its Z looks outward
            const turned = (p) => p.map(([u, v]) => [v, u]);
            prism(turned(face(1, 0)), -0.05, 0.05, M.dark, { parent: panel, bevel: 0.015 }); prism(turned(face(0.86, 0)), 0.05, 0.06, M.yellow, { parent: panel });
            for (let i = -3; i <= 3; i++) box(0.012, 0.8, 0.02, i * 0.09, 0, 0.062, M.black, { parent: panel }); for (let i = -3; i <= 3; i++) box(0.6, 0.012, 0.02, 0, i * 0.11, 0.062, M.black, { parent: panel });
          }
        }
        box(0.2, 0.42, 0.7, 14.08 * s, 0, 2.5, M.white, { parent: wings, bevel: 0.04 }); box(0.04, 0.2, 0.2, 14.2 * s, 0, 2.3, M.black, W); box(0.04, 0.2, 0.06, 14.2 * s, 0, 2.6, M.red, W);
      } else if (version === 'tana') {
        // One large gun: cradle around the ball, long receiver, ribbed barrel and its pale muzzle.
        for (const f of [1, -1]) { cylinder(0.3, 0.14, x, f * 0.52, 3.42, M.dark, 'y', { parent: wings, segments: 20 }); cylinder(0.14, 0.05, x, f * 0.6, 3.42, M.white, 'y', { parent: wings, segments: 14 }); box(0.2, 0.07, 0.95, x + 0.1 * s, f * 0.5, 3.8, M.dark, { parent: wings, bevel: 0.02 }); }
        box(0.4, 0.62, 0.5, x + 0.06 * s, 0, 2.95, M.dark, { parent: wings, bevel: 0.08 }); box(0.3, 0.86, 0.16, x + 0.1 * s, 0, 4.18, M.dark, { parent: wings, bevel: 0.04 });
        const gx = x + 0.18 * s;
        box(0.36, 0.4, 1.35, gx, 0, 4.75, M.metal, { parent: wings, bevel: 0.05 }); box(0.4, 0.2, 1.0, gx, 0, 4.7, M.tip, { parent: wings, bevel: 0.04 }); for (const f of [1, -1]) box(0.16, 0.03, 0.7, gx, f * 0.21, 4.8, M.black, W); box(0.03, 0.1, 0.5, gx + 0.205 * s, 0, 4.75, M.black, W);
        cylinder(0.15, 0.3, gx, 0, 5.55, M.steel, 'z', { parent: wings, segments: 14 }); cylinder(0.085, 1.5, gx, 0, 6.3, M.dark, 'z', { parent: wings, segments: 12 }); for (let i = 0; i < 9; i++) cylinder(0.105, 0.05, gx, 0, 5.78 + i * 0.145, M.black, 'z', { parent: wings, segments: 12 });
        cylinder(0.1, 0.36, gx, 0, 7.15, M.steel, 'z', { parent: wings, segments: 14 }); cylinder(0.055, 0.02, gx, 0, 7.335, M.black, 'z', { parent: wings, segments: 10 }); box(0.05, 0.05, 1.5, gx - 0.13 * s, 0, 5.9, M.steel, W);
      } else {
        for (const f of [1, -1]) {
          const y = f * 0.76, x = 13.79 * s;
          cylinder(0.24, 0.16, x, f * 0.54, 3.42, M.dark, 'y', { parent: wings });
          lathe([[0.27, 0.6], [0.29, 0.62], [0.29, 0.66], [0.25, 0.68]], x, f > 0 ? 0 : -1.28, 3.42, M.yellow, 'y', { parent: wings, segments: 20 });
          box(0.26, 0.24, 1.0, x, y, 3.3, M.dark, { parent: wings, bevel: 0.04 });
          box(0.34, 0.12, 0.42, x, y + f * 0.03, 3.05, M.black, { parent: wings, bevel: 0.03 });
          box(0.12, 0.14, 0.7, x + 0.13 * s, y, 3.75, M.steel, { parent: wings, bevel: 0.03 });
          for (const d of [-0.07, 0.07]) {
            cylinder(0.035, 1.5, x + d, y, 4.35, M.black, 'z', { parent: wings, segments: 8 });
            cylinder(0.055, 0.28, x + d, y, 5.0, M.dark, 'z', { parent: wings, segments: 8 });
          }
          for (let i = 0; i < 4; i++) box(0.24, 0.1, 0.04, x, y, 3.88 + i * 0.12, M.dark, W);
          box(0.12, 0.16, 0.36, x, y, 2.66, M.black, W);
        }
      }
    }

    // Tail fins: flat on the wing when landed, spread in flight.
    const slide = slider(`FinSlide_${side(s)}`, `FinTrim_${side(s)}`, wings, [5.42 * s, 0, -FIN_SLIDE.D], FIN_SLIDE);
    for (const f of [1, -1]) {
      const fin = group(`Fin_${side(s)}${f > 0 ? 'U' : 'D'}`, 0, f * 0.6, 0, slide);
      fin.rotation.z = (Math.PI / 4) * s * f;
      const P = { parent: fin, cell: 0.7, round: 0.02 };
      const flat = (p, y0, y1, m) => shell(rounded(p.map(([d, z, r]) => [d * s, z, r ?? 0.03]), 0.03, 2), Math.max(f * y0, f * y1), Math.min(f * y0, f * y1), m, P);
      flat([[0.06, 1.05], [2.35, 0.3, 0.3], [2.6, -0.1, 0.12], [2.6, -1.0, 0.08], [0.06, -2.25]], 0.03, 0.12, M.blue);
      flat([[0.02, 0.6], [1.2, 0.1, 0.25], [1.4, -0.2, 0.1], [1.2, -1.72], [0.02, -2.3]], 0.0, 0.135, M.metal);
      flat([[2.5, -1.07], [2.42, -1.02], [1.35, -1.5], [1.4, -1.6]], 0.05, 0.13, M.stripe);
      flat([[2.64, -1.02], [2.56, -0.96], [0.1, -2.18], [0.1, -2.34]], 0.02, 0.11, M.dark);
      box(0.12, 0.05, 0.2, 2.56 * s, f * 0.1, -0.92, M.red, P);
      for (const z of [0.3, -1.6]) cylinder(0.07, 0.5, 0.03 * s, f * 0.05, z, M.steel, 'z', { parent: fin, segments: 8 });
      box(0.2, 0.03, 0.3, 0.55 * s, f * 0.145, -1.6, M.dark, P); box(0.09, 0.05, 0.16, 0.55 * s, f * 0.05 + f * 0.1, -1.6, M.steel, P);
    }

    // MARK: Inner wing.
    skin([2.68, 3.4, 4.2, 4.98].map((x) => nose(x, I(x), 5.1, 3.95)), M.blue, W);
    skin([[2.0, 2.06], [3.42, 3.44]].flatMap(([a, b]) => [a, b]).slice(2).map((x) => nose(x, I(x) + 0.006, 5.106, 3.95)), M.black, W);
    for (const f of [1, -1]) {
      plate([[4.88, 4.05], [4.88, 3.92], [1.95, 3.98], [1.95, 4.12]], s, f, (x) => I(x) + 0.03, 0.12, M.black, { ...W, round: 0 });
      plate([[4.76, 3.92], [3.76, 2.16], [1.5, 2.86], [1.95, 4.02]], s, f, (x) => I(x) + 0.02, 0.1, M.inner, { ...W, round: 0.03 });
      const up = (x, z) => I(x) + 0.07;
      plate([[3.76, 2.12], [3.74, 1.66], [2.82, 1.8], [2.82, 2.42]], s, f, up, 0.08, M.blue, W);
      plate([[2.8, 2.42], [2.8, 1.8], [1.5, 2.36], [1.5, 2.84]], s, f, up, 0.08, M.white, W);
      box(0.16, 0.06, 0.3, 3.2 * s, f * (I(3.2) - 0.02), 1.86, M.black, W);
      // Bent duct that runs into the hinge of the outer wing.
      const d = (x, z, w, h0, h1) => { const c = [x * s, z]; return [[-w, h0], [w, h0], [w, h1 - 0.1], [w - 0.1, h1], [-w + 0.1, h1], [-w, h1 - 0.1]].map(([k, y]) => [c[0] + k * 0.8 * s, f * y, c[1] - k * 0.6]); };
      skin([d(5.18, 3.95, 0.3, 0.1, 0.66), d(4.72, 3.1, 0.3, 0.1, 0.76), d(4.3, 2.3, 0.3, 0.1, 0.84), d(4.12, 1.95, 0.3, 0.44, 0.84), d(4.05, 1.66, 0.27, 0.46, 0.68)], M.metal, { ...W, crease: 30 });
      // Long oval intakes at the back.
      const oval = Array.from({ length: 20 }, (_, k) => { const a = (k / 20) * Math.PI * 2; return [2.45 * s + Math.cos(a) * 0.25 + Math.sign(Math.cos(a)) * 0.36, f * 0.62 + Math.sin(a) * 0.27]; });
      prism(oval, 1.78, 2.6, M.metal, { parent: wings, bevel: 0.05 });
      prism(oval.map(([x, y]) => [2.45 * s + (x - 2.45 * s) * 0.86, f * 0.62 + (y - f * 0.62) * 0.74]), 1.76, 1.8, M.black, { parent: wings, bevel: 0.01 });
      for (let i = 0; i < 10; i++) box(0.035, 0.36, 0.05, (1.98 + i * 0.105) * s, f * 0.62, 1.75, M.steel, W);
    }
    shell([[1.3, 3.9], [2.2, 4.0], [4.85, 4.2], [4.2, 2.6], [1.3, 2.4]].map(([x, z]) => [x * s, z]), (x) => I(x) - 0.12, (x) => 0.12 - I(x), M.black, { parent: wings, cell: 1.2, round: 0 });
    lathe([[0, 0.3], [0.3, 0.3], [0.3, 0], [0.36, -0.04], [0.42, 0.02], [0.42, 0.5], [0.34, 0.75], [0, 0.75]], 3.95 * s, 0, 1.56, M.dark, 'z', { parent: wings, segments: 24 });
    lathe([[0.36, -0.05], [0.4, -0.03], [0.4, 0.03]], 3.95 * s, 0, 1.55, M.steel, 'z', { parent: wings, segments: 24 });
    box(0.5, 0.5, 0.9, 3.3 * s, 0, 2.3, M.dark, { parent: wings, bevel: 0.08 });
    // Metal shoulders from the cockpit to the wing's plates.
    for (const f of [1, -1]) plate([[2.3, 4.72], [2.08, 4.05], [1.62, 2.86], [1.62, 2.3], [1.15, 2.3], [1.15, 4.6]], s, f, (x, z) => I(x) - 0.05 - 0.22 * smooth(4.1, 4.7, z), 0.5, M.metal, { ...W, cell: 0.8 });
    // Dark arch between wing and cockpit, landing light.
    const arch = (x, k) => Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [x * s, Math.sin(a) * 1.02 * k, 4.42 + Math.cos(a) * 0.74 * k]; });
    skin([[1.9, 0.94], [2.66, 0.94], [2.72, 0.9]].map(([x, k]) => arch(x, k)), M.black, W);
    for (let i = 0; i < 9; i++) { const a = (-0.42 + i * 0.105) * Math.PI; bar([2.5 * s, Math.sin(a) * 0.95, 4.42 + Math.cos(a) * 0.69], [2.74 * s, Math.sin(a) * 0.925, 4.42 + Math.cos(a) * 0.67], 0.14, 0.03, M.dark, W); }
    box(0.2, 0.62, 0.12, 3.02 * s, 0, 5.08, M.metal, { parent: wings, bevel: 0.05 });
    box(0.12, 0.5, 0.05, 3.02 * s, 0, 5.15, M.lamp, W);

    // MARK: Seats: they stay upright when the cockpit rolls.
    const seat = group(`Seat_${side(s)}`, 1.12 * s, 0, 4.75, wings);
    seat.rotation.z = -Math.PI / 2;
    const S = { parent: seat, bevel: 0.05 };
    box(0.5, 0.14, 0.52, 0, -0.3, 0.12, M.seat, S); box(0.26, 0.04, 0.44, 0, -0.22, 0.14, M.cloth, S);
    box(0.52, 0.72, 0.16, 0, 0.1, -0.2, M.seat, { ...S, turn: [-0.16, 0, 0] }); box(0.26, 0.5, 0.04, 0, 0.08, -0.1, M.cloth, { ...S, turn: [-0.16, 0, 0] });
    box(0.32, 0.24, 0.14, 0, 0.56, -0.28, M.seat, S);
    box(0.42, 0.1, 0.7, 0, -0.42, 0.02, M.dark, S); box(0.16, 0.12, 0.9, 0, -0.5, 0.2, M.dark, S);
    for (const k of [-1, 1]) { box(0.1, 0.08, 0.46, k * 0.33, -0.06, 0.12, M.dark, S); box(0.05, 0.2, 0.05, k * 0.33, 0.06, 0.32, M.black, S); }
    box(0.4, 0.05, 0.12, 0, -0.56, 0.66, M.steel, S); box(0.08, 0.05, 0.6, 0.22, -0.48, 0.45, M.dark, S);
    box(0.62, 0.26, 0.05, 0, 0.0, 0.78, M.dark, { ...S, turn: [-0.4, 0, 0] }); box(0.54, 0.2, 0.03, 0, 0.01, 0.75, M.screen, { ...S, turn: [-0.4, 0, 0] });
    bar([0.24, -0.45, 0.4], [0.24, -0.08, 0.78], 0.05, 0.05, M.dark, { parent: seat });
  });

  // MARK: Cockpit shell, liner, glass and frame.
  const ringAt = (k, z, d = 0) => CANOPY.map(([x, y]) => { const l = Math.hypot(x, y); return [(x * k * (l - d)) / l, (y * k * (l - d)) / l, z]; });
  const neckRing = (r, z) => CANOPY.map(([x, y]) => { const a = Math.atan2(y, x); return [Math.cos(a) * r, Math.sin(a) * r, z]; });
  const mixRing = (t, k, r, z) => { const a = ringAt(k, z), b = neckRing(r, z); return a.map((p, i) => [p[0] * (1 - t) + b[i][0] * t, p[1] * (1 - t) + b[i][1] * t, z]); };
  const hullRings = [mixRing(0, 1.005, 1.5, FRAME_Z), mixRing(0.05, 0.99, 1.5, 4.7), mixRing(0.2, 0.93, 1.5, 4.4), mixRing(0.5, 0.86, 1.5, 4.12), mixRing(1, 0.8, 1.5, 3.85)];
  skin(hullRings, M.metal, { ...W, caps: [false, true], crease: 60 });
  // Inside faces of the same shell, and the bulkhead with its door.
  const liner = [];
  const inner = [ringAt(0.985, FRAME_Z + 0.02), ringAt(0.93, 4.45), ringAt(0.86, 4.22)];
  for (let i = 0; i < 2; i++) for (let j = 0; j < CANOPY.length; j++) {
    const k = (j + 1) % CANOPY.length, [a, b, c, d] = [inner[i][j], inner[i][k], inner[i + 1][k], inner[i + 1][j]];
    liner.push([a, b, c], [a, c, d]); // seen from the axis
  }
  for (let j = 0; j < CANOPY.length; j++) liner.push([[0, 0, 4.22], inner[2][j], inner[2][(j + 1) % CANOPY.length]]);
  soup(liner, M.room, undefined, wings, 40);
  const door = rounded([[-0.52, -0.95], [0.52, -0.95], [0.52, 0.95], [-0.52, 0.95]], 0.24, 4);
  prism(door.map(([x, y]) => [x * 1.2, y * 1.06]), 4.2, 4.28, M.dark, W);
  prism(door, 4.24, 4.3, M.black, W);
  both((s) => {
    box(0.06, 0.8, 0.06, 0.68 * s, 0, 4.33, M.orange, W);
    box(0.42, 0.5, 0.06, 1.7 * s, 0, 4.26, M.dark, W);
    lathe([[0.36, 0], [0.42, 0.05], [0.36, 0.16], [0, 0.18]], 1.12 * s, 0, 4.22, M.metal, 'z', { parent: wings, segments: 24 });
    for (const y of [0.72, -0.72]) box(0.3, 0.05, 0.05, 1.3 * s, y, 4.28, M.orange, W);
    box(0.1, 0.3, 0.4, 2.2 * s, 0, 4.85, M.dark, W);
  });
  const glass = [];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2) * 0.985; glass.push(ringAt(Math.cos(a), FRAME_Z + (NOSE - FRAME_Z) * Math.sin(a))); }
  skin(glass, M.glass, { ...W, caps: [false, true], crease: 80 });
  tube([...ringAt(1.006, FRAME_Z), ringAt(1.006, FRAME_Z)[0]], 0.05, M.metal, wings);
  const onGlass = (path, r = 0.022) => tube(path.map(([x, y]) => [x, y, canopyZ(x, y) + 0.004]), r, M.metal, wings, 4);
  /** Frame member that ends on the rim of the glass. */
  const toRim = (path, r) => { const [x, y] = path.at(-1), k = (reachAt(Math.atan2(y, x)) * 0.9995) / Math.hypot(x, y); onGlass([...path, [x * k, y * k]], r); };
  const run = (a, b, n = 8) => Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  const hoop = CANOPY.map(([x, y]) => [x * 0.93, y * 0.93]);
  both((s) => {
    for (const f of [1, -1]) toRim(run([0.35 * s, 0], [0.35 * s, 1.09 * f], 10), 0.028);
    for (const f of [1, -1]) {
      onGlass(run([0.35 * s, 0.72 * f], [0.62 * s, 0.86 * f], 3)); toRim(run([0.62 * s, 0.86 * f], [0.68 * s, 1.13 * f], 4));
      onGlass(run([0.62 * s, 0.86 * f], [1.25 * s, 0.62 * f], 5)); toRim(run([1.25 * s, 0.62 * f], [1.66 * s, 0.79 * f], 5));
      onGlass(run([1.25 * s, 0.62 * f], [1.55 * s, 0], 6));
    }
    toRim(run([1.55 * s, 0], [2.47 * s, 0], 8));
  });
  onGlass([...hoop, hoop[0]], 0.02);

  // MARK: Neck: the drum that turns in front of the hold.
  const ringZ = (r0, r1, z0, z1, material, segments = 48) => lathe([[r0 - 0.06, z0], [r0, z0 + 0.02], [r1, z1 - 0.02], [r1 - 0.06, z1]], 0, 0, 0, material, 'z', { parent: wings, segments });
  ringZ(1.44, 1.46, 1.42, 3.95, M.metal);
  ringZ(1.5, 1.6, 3.62, 4.12, M.blue);
  prism(neckRing(1.53, 0).map(([x, y]) => [x, y]), 3.7, 3.98, M.black, { ...W, bevel: 0.01 });
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; if (Math.abs(Math.sin(a)) > 0.5) box(0.03, 0.4, 0.05, Math.sin(a + Math.PI / 2) * 1.3, Math.sin(a) * 1.3, 3.98, M.dark, { ...W, turn: [0, 0, a - Math.PI / 2] }); }
  ringZ(1.48, 1.48, 3.12, 3.2, M.black);
  ringZ(1.52, 1.52, 1.4, 1.58, M.dark);
  ringZ(1.475, 1.475, 1.85, 1.9, M.black);
  /** Plate wrapped on the drum: angle from the top, width in radians. */
  const wrap = (a, da, z0, z1, r, material) => {
    const n = Math.max(2, Math.ceil(da / 0.12)), pts = [];
    for (let k = 0; k <= n; k++) { const t = a - da / 2 + (da * k) / n; pts.push([Math.sin(t) * r, Math.cos(t) * r]); }
    for (let k = n; k >= 0; k--) { const t = a - da / 2 + (da * k) / n; pts.push([Math.sin(t) * (r - 0.05), Math.cos(t) * (r - 0.05)]); }
    return prism(pts, z0, z1, material, { ...W, bevel: 0.012 });
  };
  for (const a of [0.55, -0.55, Math.PI - 0.6, Math.PI + 0.6]) {
    wrap(a, 0.42, 2.25, 2.95, 1.49, M.dark); wrap(a, 0.3, 2.34, 2.86, 1.5, M.black);
    for (let i = 0; i < 6; i++) box(0.38, 0.03, 0.04, Math.sin(a) * 1.5, Math.cos(a) * 1.5, 2.4 + i * 0.08, M.steel, { ...W, turn: [0, 0, -a] });
    wrap(a, 0.5, 1.62, 1.83, 1.49, M.metal);
    box(0.12, 0.14, 0.34, Math.sin(a * 0.96) * 1.5, Math.cos(a * 0.96) * 1.5, 3.3, M.black, { ...W, turn: [0, 0, -a] });
  }
  wrap(Math.PI, 0.32, 1.95, 3.1, 1.5, M.blue); wrap(0, 0.3, 1.66, 2.12, 1.5, M.blue);
  // Scoop on top.
  loft([[3.35, 0.2, 1.88], [3.2, 0.21, 1.94], [2.8, 0.19, 1.86], [2.35, 0.13, 1.68], [2.05, 0.05, 1.48]].map(([z, w, y]) => ({ z, p: [[-w - 0.03, 1.38], [w + 0.03, 1.38], [w, y - 0.08], [w * 0.55, y], [-w * 0.55, y], [-w, y - 0.08]] })), M.metal, { ...W, radius: 0.06 });
  loft([[3.52, 0.23, 1.95], [3.18, 0.24, 1.97]].map(([z, w, y]) => ({ z, p: [[-w, 1.4], [w, 1.4], [w, y - 0.1], [w * 0.55, y], [-w * 0.55, y], [-w, y - 0.1]] })), M.blue, { ...W, radius: 0.06 });
  box(0.28, 0.34, 0.04, 0, 1.7, 3.53, M.black, W); for (const y of [1.62, 1.72, 1.82]) box(0.26, 0.02, 0.03, 0, y, 3.56, M.steel, W);

  // Tractor beam (starboard) and sensors on the inner wing's nose.
  const T = -3.2;
  lathe([[0, -0.3], [0.17, -0.3], [0.2, -0.1], [0.2, 0.3], [0.14, 0.45], [0.11, 0.5], [0.11, 1.5], [0.075, 1.6], [0.06, 2.6], [0.075, 2.65], [0.075, 2.78], [0, 2.78]], T, -0.28, 5.2, M.blue, 'z', { parent: wings, segments: 14 });
  lathe([[0.125, 0], [0.13, 0.02], [0.13, 0.12], [0.125, 0.14]], T, -0.28, 6.3, M.steel, 'z', { parent: wings, segments: 14 });
  box(0.34, 0.2, 0.5, T, -0.28, 5.05, M.blue, { ...W, bevel: 0.06 });
  lathe([[0, 0.12], [0.1, 0.12], [0.12, 0.2], [0.17, 0.2], [0.17, -0.3], [0, -0.3]], T - 0.05, 0.22, 5.12, M.blue, 'z', { parent: wings, segments: 18 });
  lathe([[0, 0.14], [0.1, 0.13]], T - 0.05, 0.22, 5.12, M.glass, 'z', { parent: wings, segments: 18 });
  lathe([[0.18, 0], [0.16, 0.06], [0.07, 0.24], [0, 0.26]], 3.45, 0.02, 5.02, M.metal, 'z', { parent: wings, segments: 16 });
  const eye = lathe(Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI * 0.5; return [Math.cos(a) * 0.46, Math.sin(a) * 0.36]; }), 4.22, 0.05, 4.92, M.blue, 'z', { parent: wings, segments: 24 });
  eye.scale.z = 1.05;

  // MARK: Hold: outside skin open where the ramp closes it.
  const section = (z, d = 0) => {
    const w = WIDE(z) - d, t = TOP(z) - d, b = BOTTOM(z) + d, k = clamp((t - b) / 2.35, 0.3, 1);
    const half = [[w - 0.55, b, 0], [w, b + 0.5 * k, 0.3 * k], [w, t - 0.5 * k, 0.32 * k], [w - 0.45, t - 0.1 * k, 0.25 * k], [Math.min(1.22, w * 0.6), t, 0]];
    return rounded([...half, ...half.slice().reverse().map(([x, y, r]) => [-x, y, r])], 0.1, 4);
  };
  const zs = [1.35, 1.27, 1.1, 0, -1.5, -3, -3.4, RAMP.z, -5.2, -6.2, -7.05];
  /** Quads between sections; `face(j, z)` false = left open. Turned inward when `inside`. */
  const lay = (rings, face, inside) => {
    const tris = [];
    for (let i = 0; i + 1 < rings.length; i++) {
      const n = rings[i].p.length;
      for (let j = 0; j < n; j++) {
        if (!face(j, rings[i].z, n)) continue;
        const k = (j + 1) % n, P = (r, q) => [r.p[q][0], r.p[q][1], r.z];
        const [a, b, c, d] = [P(rings[i], j), P(rings[i], k), P(rings[i + 1], k), P(rings[i + 1], j)];
        // Points run counter-clockwise seen from the front, sections go aft.
        tris.push(...(inside ? [[a, b, c], [a, c, d]] : [[a, c, b], [a, d, c]]));
      }
    }
    return tris;
  };
  // The last edge of each section is the floor, from one lower corner to the other.
  const shut = (j, z, n) => !(j === n - 1 && z <= RAMP.z + 1e-6);
  soup(lay(zs.map((z) => ({ z, p: section(z) })), shut, false), M.hold, undefined, root, 34);
  const insideZ = [0.95, 0, -1.5, -3, RAMP.z, -5.2, -6.2, -6.95];
  soup(lay(insideZ.map((z) => ({ z, p: section(z, 0.1) })), shut, true), M.room, undefined, root, 34);
  // Lips round the opening.
  both((s) => bar([(WIDE(RAMP.z) - 0.6) * s, BOTTOM(RAMP.z) + 0.05, RAMP.z], [(WIDE(-7.05) - 0.6) * s, BOTTOM(-7.05) + 0.05, -7.05], 0.1, 0.1, M.dark));
  // Front: drawn as a prism face, with corner posts and access panels.
  const face = section(1.35).map(([x, y]) => [x * 0.99, y * 0.99]);
  prism(face, 1.28, 1.42, M.metal, { bevel: 0.05 });
  both((s) => {
    box(0.62, 1.1, 0.04, 1.83 * s, 0, 1.43, M.dark, { bevel: 0.01 }); box(0.42, 0.84, 0.05, 1.83 * s, 0, 1.44, M.metal, { bevel: 0.02 });
    // Slanted light strips.
    bar([1.55 * s, 0.98, 1.44], [2.1 * s, 0.86, 1.4], 0.05, 0.03, M.lamp);
    bar([1.55 * s, -1.0, 1.44], [2.1 * s, -0.86, 1.4], 0.05, 0.03, M.lamp);
  });
  // Bulkhead inside, its doorway and the passage lights.
  prism(section(0.95, 0.1), 0.86, 0.95, M.room, { bevel: 0.01 });
  prism(door.map(([x, y]) => [x * 1.25, y * 1.02 - 0.03]), 0.78, 0.88, M.dark); prism(door.map(([x, y]) => [x, y * 0.96 - 0.03]), 0.74, 0.8, M.black);
  both((s) => {
    box(0.07, 0.95, 0.07, 0.78 * s, 0.05, 0.72, M.orange);
    for (const y of [0.35, -0.45]) box(0.55, 0.55, 0.05, 1.45 * s, y, 0.83, M.metal, { bevel: 0.02 });
    // Ceiling lights, rails, cargo nets.
    for (const z of [-0.4, -2.2, -4.0]) box(0.3, 0.04, 0.9, 0.75 * s, 1.02, z, M.lamp);
    box(0.08, 0.08, 5, 1.55 * s, 0.86, -1.9, M.orange);
    for (const y of [-0.45, 0, 0.45]) bar([2.28 * s, y, 0.6], [2.28 * s, y, -3.9], 0.05, 0.05, M.steel);
    for (let i = 0; i < 6; i++) bar([2.27 * s, -0.8, 0.4 - i * 0.8], [2.27 * s, 0.7, 0.4 - i * 0.8], 0.06, 0.04, M.dark);
    box(0.05, 0.03, 4.9, 0.5 * s, -1.08, -1.7, M.orange); box(0.5, 0.03, 4.9, 1.2 * s, -1.085, -1.7, M.dark);
  });
  box(0.86, 0.03, 4.95, 0, -1.085, -1.7, M.black);
  for (let i = 0; i < 12; i++) box(0.8, 0.02, 0.05, 0, -1.06, 0.5 - i * 0.4, M.steel);
  box(3.5, 0.1, 0.35, 0, -1.14, -4.04, M.dark, { bevel: 0.02 });
  const crate = (x, z, w, h, l, m) => {
    box(w, h, l, x, -1.07 + h / 2, z, m, { bevel: 0.06 });
    for (const k of [-1, 1]) { box(w + 0.03, 0.06, 0.08, x, -1.07 + h * 0.5, z + (k * l) / 2.6, M.steel); box(0.08, h * 0.96, l + 0.03, x + (k * w) / 2.7, -1.07 + h / 2, z, M.dark, { bevel: 0.02 }); }
  };
  crate(1.25, -0.5, 1.15, 1.2, 1.2, M.crate); crate(-1.25, -0.5, 1.15, 1.2, 1.2, M.crate); crate(-1.25, -1.95, 1.15, 0.7, 1.2, M.metal);

  // Ribs over the shoulders, side strakes.
  both((s) => {
    for (const [z0, z1, m] of [[0.75, 0.25, M.steel], [-0.35, -0.85, M.metal], [-1.4, -1.95, M.steel], [-2.6, -3.1, M.metal]]) {
      const line = (z) => section(z, -0.022).filter(([x, y]) => x > 1.25 && y > 0.05);
      const a = line(z0), b = line(z1), n = Math.min(a.length, b.length);
      const lo = section(z0, 0.03).filter(([x, y]) => x > 1.25 && y > 0.05);
      const wrapRing = (o, i, z) => [...o, ...i.slice().reverse()].map(([x, y]) => [x * s, y, z]);
      if (a.length === lo.length && n > 2) skin([wrapRing(a, lo, z0), wrapRing(b, lo, z1)], m, { crease: 30 });
    }
    const blade = [[-0.75, 0.62], [-1.5, 0.84], [-4.25, 0.86], [-4.4, 0.5], [-4.05, -0.62], [-1.1, -0.66]];
    const strake = slab(blade, 2.62 * s, 2.7 * s, M.dark, { bevel: 0.02 });
    strake.rotation.y = -0.09 * s; strake.position.x = 0.03 * s - 0.07 * s; // splayed aft
    box(0.3, 0.9, 1.3, 2.55 * s, 0, -0.1, M.dark, { bevel: 0.08 });
    for (const y of [0.3, -0.3]) cylinder(0.12, 0.5, 2.66 * s, y, 0.2, M.steel, 'x', { segments: 12 });
  });
  // Arched fairings behind the neck, above and below.
  const arrow = [[0.92, 1.42], [0.86, 0.6], [0.7, -0.2], [0.42, -1.1], [0.12, -1.75], [0, -1.86]];
  const arrowLine = rounded([...arrow.map(([x, z]) => [x, z, 0.05]), ...arrow.slice(0, -1).reverse().map(([x, z]) => [-x, z, 0.05])]);
  const swell = curve([[1.42, 1.5], [0.6, 1.47], [-0.4, 1.37], [-1.2, 1.25], [-1.86, 1.17]]);
  const arch = (x, z) => Math.max(1.16, Math.sqrt(Math.max(0, swell(z) ** 2 - x * x)));
  shell(arrowLine, arch, 1.12, M.blue, { cell: 0.22, round: 0.03 });
  shell(arrowLine, -1.17, (x, z) => -Math.max(1.21, Math.sqrt(Math.max(0, swell(z) ** 2 - x * x))), M.dark, { cell: 0.22, round: 0.03 });
  const hood = (z0, z1, w, m, up) => shell([[-w, z0], [w, z0], [w, z1], [-w, z1]], (x, z) => arch(x, z) + up, 1.3, m, { cell: 0.2, round: 0.02 });
  hood(1.44, 1.16, 0.86, M.metal, 0.02); hood(1.12, 0.62, 0.36, M.steel, 0.035); hood(1.05, 0.69, 0.28, M.black, 0.045);
  for (const z of [0.95, 0.85, 0.77]) box(0.5, 0.03, 0.03, 0, arch(0, z) + 0.05, z, M.steel);
  // Tank under each side of the hold, small roof gear.
  both((s) => {
    box(0.5, 0.18, 1.9, 1.95 * s, -1.24, -0.75, M.metal, { bevel: 0.09 });
    for (const z of [0.9, -3.8]) box(0.14, 0.04, 0.24, 1.15 * s, TOP(z) + 0.01, z, M.black);
  });

  // Tail: black band and the recessed plate with its lights.
  const tail = [[-7.05, 1.004], [-7.08, 1.02], [-7.2, 1.02], [-7.32, 0.985], [-7.4, 0.93]].map(([z, k]) => section(-7.05).map(([x, y]) => [x * k, 0.355 + (y - 0.355) * (1 - (1 - k) * 1.7), z]));
  skin(tail, M.black, { crease: 50 });
  soup(lay([-6.95, -7.06].map((z) => ({ z, p: section(z, 0.08) })), () => true, true), M.dark, undefined, root);
  prism(section(-7.0, 0.05), -7.06, -7.0, M.dark, { bevel: 0.01 });
  const slot = [[-1.12, 0.36], [-0.72, 0.18], [0.72, 0.18], [1.12, 0.36], [1.12, 0.42], [0.72, 0.6], [-0.72, 0.6], [-1.12, 0.42]];
  prism(slot, -7.45, -7.36, M.metal, { bevel: 0.03 });
  prism(slot.map(([x, y]) => [x * 0.95, 0.39 + (y - 0.39) * 0.82]), -7.465, -7.4, M.black, { bevel: 0.01 });
  box(1.36, 0.34, 0.05, 0, 0.39, -7.46, M.dark, { bevel: 0.02 });
  both((s) => {
    box(0.22, 0.12, 0.03, 0.88 * s, 0.39, -7.47, M.red);
    for (const y of [0.25, 0.53]) box(0.05, 0.05, 0.02, 0.64 * s, y, -7.49, M.yellow);
  });

  // MARK: Ramp, closed along the sloped tail of the hold.
  const ramp = group('Ramp', 0, BOTTOM(RAMP.z), RAMP.z);
  const board = group('', 0, 0, 0, ramp);
  board.rotation.x = RAMP.slope;
  const L = RAMP.length, wide0 = WIDE(RAMP.z) - 0.57, wide1 = WIDE(-7.05) - 0.57;
  const at = (v) => wide0 + ((wide1 - wide0) * v) / L;
  shell([[-wide0, 0], [wide0, 0], [wide1, -L], [-wide1, -L]], 0.08, 0, M.metal, { parent: board, cell: 1, round: 0.02 });
  shell([[-at(0.1) + 0.12, -0.1], [at(0.1) - 0.12, -0.1], [at(L - 0.1) - 0.1, -L + 0.1], [0.1 - at(L - 0.1), -L + 0.1]], 0.1, 0.06, M.dark, { parent: board, cell: 1, round: 0 });
  for (const x of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) box(0.07, 0.03, L - 0.4, x, 0.11, -L / 2, M.black, { parent: board });
  for (let i = 0; i < 9; i++) for (const x of [-0.6, 0, 0.6]) box(0.2, 0.025, 0.04, x, 0.11, -0.35 - i * 0.3, M.steel, { parent: board });
  both((s) => {
    bar([at(0) * s - 0.07 * s, 0.14, -0.05], [at(L) * s - 0.05 * s, 0.1, -L + 0.05], 0.07, 0.12, M.metal, { parent: board });
    for (let i = 0; i < 5; i++) box(0.05, 0.04, 0.24, (at(0.4 + i * 0.55) - 0.14) * s, 0.12, -0.4 - i * 0.55, i % 2 ? M.yellow : M.lamp, { parent: board });
    for (const v of [0.9, 2]) box(0.5, 0.012, 0.5, 0.7 * s, -0.004, -v, M.dark, { parent: board });
  });

  // MARK: Engines, exhaust aft; the pivot is their centre.
  both((s) => {
    const n = side(s);
    const pod = group(`Engine_${n}`, PIVOT[0] * s, PIVOT[1], PIVOT[2]);
    const P = { parent: pod };
    const z = (profile, m, segments = 40) => lathe(profile, 0, 0, 0, m, 'z', { ...P, segments });
    // Barrel: from the exhaust end to the intake.
    z([[1.0, -1.72], [1.06, -1.74], [1.1, -1.68], [1.17, -0.95], [1.2, -0.86]], M.dark);
    z([[1.17, -0.9], [1.27, -0.86], [1.285, -0.6], [1.3, -0.2], [1.29, 0.1], [1.22, 0.45], [1.1, 0.75], [1.04, 0.86]], M.metal);
    z([[1.06, 0.8], [1.06, 0.86], [0.88, 1.0], [0.84, 1.0]], M.black);
    z([[0.88, 0.98], [0.86, 1.1], [0.8, 1.13], [0.62, 1.13], [0.56, 1.06], [0.5, 0.95], [0.3, 0.92], [0, 0.92]], M.metal);
    lathe([[0.72, 1.135], [0.76, 1.145], [0.78, 1.135]], 0, 0, 0, M.steel, 'z', { ...P, segments: 40 });
    lathe([[0.46, 0.96], [0.42, 1.04], [0.3, 1.06], [0.26, 1.0], [0.12, 1.0], [0, 1.0]], 0, 0, 0, M.black, 'z', { ...P, segments: 24 });
    lathe([[0.12, 1.0], [0.1, 1.06], [0, 1.09]], 0, 0, 0, M.ring, 'z', { ...P, segments: 12 });
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; if (Math.abs(Math.cos(a)) > 0.35) box(0.035, 0.1, 0.035, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.93, M.steel, { ...P, turn: [0, 0, a + Math.PI / 2] }); }
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; if (Math.abs(Math.sin(a)) > 0.3) box(0.03, 0.05, 0.02, Math.cos(a) * 0.68, Math.sin(a) * 0.68, 1.135, M.ring, { ...P, turn: [0, 0, a] }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box(0.12, 0.1, 0.06, Math.cos(a) * 0.53, Math.sin(a) * 0.53, 1.05, M.dark, { ...P, turn: [0, 0, a] }); }
    // Shield plates over the ball, with their long slots.
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const lune = (z0, r0, da) => [-1, -0.5, 0, 0.5, 1].map((k) => [Math.cos(a + k * da) * r0, Math.sin(a + k * da) * r0, z0]);
      const outer = [[-0.82, 1.3], [-0.5, 1.315], [-0.1, 1.325], [0.2, 1.3], [0.45, 1.245]];
      skin(outer.map(([zz, r]) => [...lune(zz, r, 0.52), ...lune(zz, r - 0.05, 0.52).reverse()]), i % 2 ? M.metal : M.steel, { ...P, crease: 30 });
      const b = i * (Math.PI / 2);
      bar([Math.cos(b) * 1.3, Math.sin(b) * 1.3, -0.72], [Math.cos(b) * 1.31, Math.sin(b) * 1.31, 0.18], 0.1, 0.05, M.black, P);
      box(0.06, 0.06, 0.16, Math.cos(b) * 1.33, Math.sin(b) * 1.33, -0.6, M.red, P);
      for (let k = 0; k < 5; k++) { const c = a - 0.18 + k * 0.09; box(0.04, 0.03, 0.2, Math.cos(c) * 1.18, Math.sin(c) * 1.18, 0.6, M.black, { ...P, turn: [0.42 * Math.sin(c), -0.42 * Math.cos(c), c] }); }
      const hatch = [-1, -0.5, 0, 0.5, 1].map((k) => a + k * 0.24);
      skin([[-1.55, 1.135], [-1.0, 1.185]].map(([zz, r]) => [...hatch.map((c) => [Math.cos(c) * r, Math.sin(c) * r, zz]), ...hatch.slice().reverse().map((c) => [Math.cos(c) * (r - 0.05), Math.sin(c) * (r - 0.05), zz])]), M.dark, { ...P, crease: 30 });
      for (let k = 0; k < 4; k++) box(0.05, 0.05, 0.4, Math.cos(b + 0.12 * (k - 1.5)) * 1.14, Math.sin(b + 0.12 * (k - 1.5)) * 1.14, -1.25, M.black, { ...P, turn: [0, 0, b + 0.12 * (k - 1.5)] });
      box(0.07, 0.05, 0.05, Math.cos(b + 0.32) * 1.17, Math.sin(b + 0.32) * 1.17, -1.0, M.yellow, { ...P, turn: [0, 0, b + 0.32] });
    }
    // Tail pipe and petals, on the sliding part.
    const jet = slider(`NozzleSlide_${n}`, `NozzleTrim_${n}`, pod, [0, 0, 0], NOZZLE_SLIDE);
    const J = { parent: jet };
    lathe([[0.72, -1.5], [0.8, -1.75], [0.88, -2.2], [0.94, -2.26], [1.0, -2.2], [0.98, -1.2]], 0, 0, 0, M.dark, 'z', { ...J, segments: 32 });
    lathe([[0.96, -2.14], [1.03, -2.12], [1.03, -2.04], [0.96, -2.02]], 0, 0, 0, M.steel, 'z', { ...J, segments: 32 });
    lathe([[0.34, -1.6], [0.34, -1.95], [0.36, -1.98], [0.42, -1.95], [0.42, -1.5]], 0, 0, 0, M.steel, 'z', { ...J, segments: 20 });
    lathe([[0, -1.66], [0.8, -1.66]], 0, 0, 0, M.glow, 'z', { ...J, segments: 24 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const petal = group('', 0, 0, 0, jet);
      petal.rotation.z = a;
      slab([[-1.98, 1.0], [-2.15, 1.05], [-2.92, 0.96], [-2.96, 0.9], [-2.2, 0.86]], -0.13, 0.13, M.dark, { parent: petal, bevel: 0.02 });
      slab([[-2.1, 1.07], [-2.75, 0.995], [-2.75, 0.96], [-2.1, 1.0]], -0.07, 0.07, M.metal, { parent: petal, bevel: 0.01 });
      box(0.08, 0.05, 0.06, 0, 0.93, -2.96, M.red, { parent: petal });
    }
  });

  // MARK: Landing gear, folded aft.
  /** Leg hanging from its pivot, foot at `drop` below; turned aft at rest. */
  const leg = (name, parent, x, y, z, k) => {
    const g = group(name, x, y, z, parent), d = y - GROUND;
    const G = { parent: g };
    cylinder(0.09, 0.34, 0, 0, 0, M.steel, 'x', G);
    cylinder(0.085, d * 0.55, 0, -d * 0.28, 0, M.steel, 'y', { ...G, segments: 12 });
    cylinder(0.055, d * 0.5, 0, -d * 0.7, 0, M.steel, 'y', { ...G, segments: 10 });
    box(0.2, 0.16, 0.2, 0, -d * 0.55, 0, M.dark, { ...G, bevel: 0.03 });
    bar([0, -0.08, 0.14], [0, -d * 0.6, 0.1], 0.05, 0.05, M.metal, G);
    bar([0, -d * 0.55, -0.11], [0, -d + 0.14, -0.07], 0.05, 0.04, M.metal, G);
    cylinder(0.06, 0.34, 0, -d + 0.13, 0, M.steel, 'x', { ...G, segments: 10 });
    for (const sx of [-1, 1]) {
      box(0.13, 0.09, 0.46 * k, sx * 0.13, -d + 0.05, 0.02, M.dark, { ...G, bevel: 0.03 });
      for (const sz of [-0.13, 0.13]) box(0.12, 0.1, 0.12, sx * 0.13, -d + 0.1, sz * k, M.metal, G);
    }
    g.rotation.x = Math.PI / 2;
  };
  both((s) => {
    const n = side(s);
    leg(`Gear_${n}F`, wings, 5.72 * s, -0.42, 3.85, 0.9);
    leg(`Gear_${n}B`, root, 1.95 * s, -0.9, -0.85, 0.9);
    // Dark well, two doors flush with the belly.
    box(0.56, 0.03, 1.86, 5.72 * s, -0.7, 2.96, M.black, W);
    for (const k of [-1, 1]) {
      const hinge = group(`GearDoor_${n}${k * s > 0 ? 'O' : 'I'}`, (5.72 + 0.3 * k * s * s) * s, -0.715, 2.96, wings);
      box(0.29, 0.035, 1.9, -0.15 * k * s, 0, 0, M.metal, { parent: hinge, bevel: 0.01 });
      box(0.05, 0.03, 0.3, -0.24 * k * s, -0.02, 0.5, M.black, { parent: hinge });
    }
  });

  // MARK: Finish.
  const pair = (name) => [`${name}_R`, `${name}_L`];
  const moving = ['Wings', 'Ramp', ...['Seat', 'FinSlide', 'FinTrim', 'Engine', 'NozzleSlide', 'NozzleTrim'].flatMap(pair),
    'Fin_RU', 'Fin_RD', 'Fin_LU', 'Fin_LD', 'Gear_RF', 'Gear_LF', 'Gear_RB', 'Gear_LB', 'GearDoor_RO', 'GearDoor_RI', 'GearDoor_LO', 'GearDoor_LI'];
  return bake(THREE, root, {
    moving,
    share: { Engine_L: 'Engine_R', NozzleTrim_L: 'NozzleTrim_R', Seat_L: 'Seat_R', Gear_LF: 'Gear_RF', Gear_LB: 'Gear_RB' },
    noShadow: ['Glass', 'Lamp', 'Screen', 'RetroRing', 'EngineGlow', 'NavRed'],
    keep: (x, y, z) => Math.abs(x) < 2.4 && Math.abs(y) < 1.15 && z < 1 && z > -7.05,
    maxEdge: 2,
    uv: (material, [x, y, z], [nx, ny, nz]) => {
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      switch (material.name) {
        // The wing is baked upright: its span is the world's Y, its top faces −X.
        case 'Wing': return ax > 0.6 * Math.max(ay, az) ? wingUv(y, z) : WHITE;
        case 'InnerWing': return ax > 0.6 * Math.max(ay, az) ? innerUv(y, z) : WHITE;
        case 'Hold': return az > Math.max(ax, ay) ? WHITE : ay > ax ? holdTopUv(x, z) : holdSideUv(y, z);
        default: return ay >= ax && ay >= az ? [x / 8, z / 8] : ax >= az ? [z / 8, y / 8] : [x / 8, y / 8];
      }
    },
  });
}
