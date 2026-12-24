// Original Origin M80, modelled by hand from public reference views (above, below, side, front, rear,
// landed and cockpit, on the Star Citizen Wiki). No game asset is used: shapes, markings and textures
// are drawn here, and the maker's emblem is left out.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 32 × 17.5 × 6.4 m landed.
// Named nodes for the app: "Ramp" (belly stairs, hinged at their forward edge), "Gear_F/R/L" (stored as
// built), "Bogie_R/L" (stay level while their leg swings), "GearDoor_FR/FL/R/L".
// The material "EngineGlow" lights up with engine power.
//
// The hull is one smooth surface: heights measured at a few stations, joined by monotone cubics.

import { detailKit, bake, clamp, smooth } from '../asgard/detail.js';

// MARK: - Curves and surfaces

/** Smooth curve through [[x, y]…] that never overshoots its points. */
function pchip(points) {
  const p = [...points].sort((a, b) => a[0] - b[0]), n = p.length;
  const d = [], m = [];
  for (let i = 0; i + 1 < n; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0;
    while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

const U = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]; // fractions of the half width
/** Height at (x, z) of a surface given by stations [z, heights at U]. */
function surface(half, stations) {
  const lines = U.map((_, k) => pchip(stations.map(([z, v]) => [z, v[k]])));
  let last = null, across = null;
  return (x, z) => {
    if (z !== last) {
      const v = lines.map((f) => f(z));
      across = pchip([[-U[1], v[1]], ...U.map((u, k) => [u, v[k]])]);
      last = z;
    }
    return across(Math.min(1, Math.abs(x) / Math.max(half(z), 1e-3)));
  };
}

/** Half width of the hull seen from above. */
const HALF = pchip([[16, 0.02], [15.6, 0.27], [14.8, 0.6], [14, 0.83], [13, 1.07], [11.4, 1.38], [9.7, 1.66], [8.6, 1.98], [7.9, 2.35], [7.1, 3.0], [6.2, 3.86], [5.4, 4.24], [3.7, 4.64], [2, 4.92], [0.2, 5.2], [-2, 5.24], [-5, 4.9], [-8, 4.35], [-10, 4], [-11.6, 3.6]]);
const TOP = surface(HALF, [
  [16, Array(8).fill(-0.43)],
  [15.3, [-0.23, -0.24, -0.26, -0.28, -0.31, -0.33, -0.36, -0.38]],
  [14, [0.1, 0.08, 0.03, -0.05, -0.12, -0.19, -0.26, -0.3]],
  [12, [0.62, 0.59, 0.49, 0.35, 0.19, 0.04, -0.1, -0.18]],
  [10, [1.14, 1.09, 0.94, 0.72, 0.49, 0.26, 0.08, -0.05]],
  [8, [1.7, 1.63, 1.4, 1.1, 0.8, 0.54, 0.32, 0.14]],
  [7.2, [2.05, 1.95, 1.58, 1.14, 0.82, 0.6, 0.42, 0.28]],
  [6, [2.55, 2.36, 1.85, 1.38, 1.08, 0.9, 0.7, 0.44]],
  [4, [2.8, 2.55, 2.1, 1.76, 1.53, 1.32, 1.05, 0.68]],
  [1, [2.78, 2.48, 1.95, 1.6, 1.44, 1.3, 0.96, 0.58]],
  [-2, [2.52, 2.24, 1.66, 1.3, 1.18, 1.04, 0.74, 0.4]],
  [-5, [2.08, 1.88, 1.42, 1.06, 0.92, 0.74, 0.4, 0.14]],
  [-8, [1.65, 1.5, 1.18, 0.92, 0.7, 0.48, 0.2, 0]],
  [-10, [1.2, 1.14, 1, 0.82, 0.6, 0.36, 0.1, -0.1]],
  [-11.6, [0.9, 0.86, 0.78, 0.64, 0.48, 0.28, 0.05, -0.12]],
]);
const BOTTOM = surface(HALF, [
  [16, Array(8).fill(-0.43)],
  [15.3, [-0.53, -0.53, -0.51, -0.49, -0.46, -0.43, -0.4, -0.38]],
  [14, [-0.68, -0.67, -0.64, -0.58, -0.51, -0.44, -0.35, -0.3]],
  [12, [-0.84, -0.83, -0.78, -0.69, -0.58, -0.43, -0.28, -0.18]],
  [10, [-0.94, -0.93, -0.88, -0.78, -0.62, -0.42, -0.2, -0.05]],
  [8, [-1, -0.98, -0.9, -0.72, -0.46, -0.2, 0, 0.14]],
  [7.2, [-1.03, -1, -0.85, -0.46, -0.1, 0.05, 0.17, 0.28]],
  [6, [-1.06, -1.02, -0.72, -0.1, 0.1, 0.2, 0.3, 0.44]],
  [4, [-1.08, -1.03, -0.62, 0, 0.15, 0.25, 0.45, 0.68]],
  [1, [-1.08, -1.02, -0.5, 0, 0.1, 0.2, 0.4, 0.58]],
  [-2, [-1.08, -1.02, -0.5, 0, 0.1, 0.18, 0.28, 0.4]],
  [-5, [-1.08, -1, -0.5, -0.2, -0.1, -0.05, 0.05, 0.14]],
  [-8, [-1.05, -1, -0.6, -0.4, -0.3, -0.25, -0.15, 0]],
  [-11.6, [-0.8, -0.78, -0.6, -0.4, -0.35, -0.3, -0.2, -0.12]],
]);

/** The dark wing: hugs the hull at its root, then slopes down to the tips, with a blister at each gun. */
const SLOPE = pchip([[1.4, 1.62], [2.3, 1.32], [4, 0.8], [6, 0.18], [8.6, -0.62]]);
const WING = (x, z) => {
  const a = Math.abs(x), free = SLOPE(a) - 0.05 * Math.max(0, z + 6);
  const near = TOP(a, z) + 0.12 - 0.8 * Math.max(0, a - HALF(z) * 0.9);
  const k = 0.12, h = clamp(0.5 + (0.5 * (near - free)) / k); // smooth maximum
  return free + (near - free) * h + k * h * (1 - h) + 0.22 * Math.exp(-((a - 8) ** 2 + ((z + 9.9) * 0.8) ** 2) / 0.4);
};
/** The dark underside: a flat belly and, each side, the hump that holds the main gear. */
const UNDER = (x, z) => {
  const a = Math.abs(x);
  const hump = Math.exp(-(((a - 2.75) / 1.2) ** 4)) * smooth(-1.2, -4, z) * (1 - 0.75 * smooth(-9, -11.8, z));
  return -1.0 + 0.11 * Math.max(0, a - 1.6) - 0.14 * Math.exp(-((a / 1.05) ** 4)) - 0.98 * hump;
};

// MARK: - Markings: one drawn sheet, white where the material's own colour shows

const SHEET = 2048, PX = 63;
const sheetAbove = (x, z) => [((16.25 - z) * PX) / SHEET, 1 - ((10.6 - x) * PX) / SHEET];
const sheetSide = (x, y, z) => [((16.25 - z) * PX) / SHEET, 1 - (1345 + (x > 0 ? 0 : 345) + (3.1 - y) * PX) / SHEET];

function drawnSheet(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, SHEET, SHEET);
  const at = ([x, z]) => [(16.25 - z) * PX, (10.6 - x) * PX];
  const draw = (points, width, color, close) => {
    g.strokeStyle = color; g.lineWidth = width; g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    if (close) g.closePath();
    g.stroke();
  };
  const INK = 'rgba(12,16,20,0.75)';
  const line = (points, { width = 1.1, color = INK, close } = {}) => {
    draw(points.map(at), width, color, close);
    if (points.some((p) => p[0])) draw(points.map(([x, z]) => at([-x, z])), width, color, close);
  };
  // Seams of the nose, the canopy's surround and the spine.
  line([[1.05, 6.7], [1.05, 4.9], [1.55, 4.3], [1.55, 3.9], [1.05, 3.6]]);
  line([[1.18, 6.7], [1.18, 5.0], [1.7, 4.35], [1.7, 3.8], [1.2, 3.55], [1.05, 1.9], [0.62, 0.2], [0, -0.1]]);
  line([[1.3, -1.6], [1.25, -4.2], [0.9, -5.6]]); line([[1.0, -3.4], [0.72, -5.4], [0, -6.1]]);
  line([[0.5, 12.9], [0.95, 11.6], [1.3, 9.4]], { width: 0.8 });
  // Shoulders and nacelles.
  line([[2.1, 4.4], [3.2, 4.8], [4.3, 3.9]]); line([[4.75, 1.6], [4.2, 1.7], [3.4, 2.4], [2.1, 2.0]], { width: 0.8 });
  line([[5.1, -1.5], [4.4, -1.2], [4.3, 0.2]], { width: 0.8 });
  // Wing: large panels, hatches, small white and yellow signs.
  line([[2.6, -6.2], [3.6, -5.2], [5.2, -5.8], [6.9, -8], [7.2, -9.4]]); line([[4.6, -10.8], [4.4, -9.6], [5.8, -8.6], [7.2, -9.4], [7.4, -12.2]]);
  line([[3.3, -7], [3.9, -7.4], [3.9, -8.8], [3.1, -9.4]], { width: 0.8 }); line([[5.9, -11.4], [6.8, -11.9], [7, -11], [6.2, -10.6]], { close: true, width: 0.8 });
  for (const s of [1, -1]) {
    const tri = (x, z, r, color) => draw([[x * s, z + r], [x * s + r, z - r], [x * s - r, z - r]].map(at), 1.6, color, true);
    tri(6.8, -8.1, 0.05, '#ffffff'); tri(7.65, -11.3, 0.08, '#ffd23c'); tri(3.5, -5.2, 0.05, '#ffffff');
    // The type's name on the shoulders, read from outside.
    const [px, py] = at([4.36 * s, 2.35]);
    g.save(); g.translate(px, py); g.scale(-1, 1); if (s > 0) g.rotate(Math.PI);
    g.fillStyle = 'rgba(20,24,28,0.9)'; g.font = 'italic 900 23px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.rotate(s > 0 ? -0.14 : 0.14); g.scale(1.35, 1);
    g.fillText('M80', 0, 0); g.restore();
  }
  // Flanks.
  for (const top of [1345, 1690]) {
    const side = (points, width = 1) => draw(points.map(([z, y]) => [(16.25 - z) * PX, top + (3.1 - y) * PX]), width, INK);
    side([[11.9, -0.2], [11.8, -0.45], [9.5, -0.6], [8.4, -0.66]]); side([[5.3, 0.5], [5.3, -0.9]]); side([[0.4, 0.2], [-1.5, 0.1], [-4, -0.25], [-4.6, -0.9]]);
    side([[3.8, 0.4], [3.2, 0.05], [1.8, -0.7]]);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// MARK: - Ship

export function buildM80(THREE) {
  const root = new THREE.Group();
  root.name = 'M80';
  const { soup, shell, skin, loft, box, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const map = drawnSheet(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', '#969a9e', { map, metalness: 0.55, roughness: 0.34 }),
    dark: mat('Dark', '#383b40', { map, metalness: 0.35, roughness: 0.42 }),
    frame: mat('Frame', '#0c0d10', { metalness: 0.4, roughness: 0.18 }),
    black: mat('Black', '#101214', { roughness: 0.75 }),
    gun: mat('Gun', '#4a4d51', { metalness: 0.6, roughness: 0.45 }),
    steel: mat('Steel', '#a9adb2', { metalness: 0.75, roughness: 0.3 }),
    bronze: mat('Bronze', '#a5886f', { metalness: 0.6, roughness: 0.4 }),
    orange: mat('Orange', '#f0641e', { metalness: 0.1, roughness: 0.42 }),
    yellow: mat('Yellow', '#d6b32a', { roughness: 0.45 }),
    seat: mat('Seat', '#2c3a52', { roughness: 0.8 }),
    red: mat('Trim', '#a3242c', { roughness: 0.5 }),
    glass: mat('Glass', '#0a1016', { metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.74 }),
    screen: mat('Screen', '#0b2430', { emissive: '#39c3e0', emissiveIntensity: 0.9 }),
    light: mat('Light', '#dff4ff', { emissive: '#8fdcff', emissiveIntensity: 1.4 }),
    lampRed: mat('NavRed', '#ff5a5a', { emissive: '#ff2a2a', emissiveIntensity: 1.2 }),
    glow: mat('EngineGlow', '#0d2c38', { emissive: '#4fd8ff', emissiveIntensity: 1.6 }),
  };
  const both = (f) => { f(1); f(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');
  const mirror = (p, s) => (s > 0 ? p : p.map(([x, ...r]) => [-x, ...r]));

  // MARK: Local shapes

  const clip = (points, axis, limit, below) => {
    const out = [], inside = (p) => (below ? p[axis] <= limit + 1e-9 : p[axis] >= limit - 1e-9);
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length];
      if (inside(p)) out.push(p);
      if (inside(p) !== inside(q)) { const t = (limit - p[axis]) / (q[axis] - p[axis]), c = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; c[axis] = limit; out.push(c); }
    });
    return out;
  };
  const fine = (points, step, close = true) => points.flatMap((p, i) => {
    const q = points[i + 1] ?? (close ? points[0] : null);
    if (!q) return [p];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    return Array.from({ length: n }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
  });
  const placed = (m, parent) => { if (parent && parent !== root) m.position.copy(parent.position).negate(); return m; };
  /** One face following height(x, z) inside an [x, z] outline. */
  const sheet = (outline, height, material, { down = false, cell = 0.3, lift = 0, parent = root, name, twin = false } = {}) => {
    const line = fine(outline, cell), tris = [];
    const xs = line.map((p) => p[0]), zs = line.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / cell); i < Math.max(...xs) / cell; i++) {
      const column = clip(clip(line, 0, i * cell, false), 0, (i + 1) * cell, true);
      if (column.length < 3) continue;
      for (let j = Math.floor(Math.min(...zs) / cell); j < Math.max(...zs) / cell; j++) {
        const piece = clip(clip(column, 1, j * cell, false), 1, (j + 1) * cell, true).filter((p, k, all) => { const q = all[(k + 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
        if (piece.length < 3) continue;
        for (const t of THREE.ShapeUtils.triangulateShape(piece.map((p) => new THREE.Vector2(...p)), [])) {
          const c = t.map((k) => [piece[k][0], height(...piece[k]) + lift, piece[k][1]]);
          const turn = (c[1][0] - c[0][0]) * (c[2][2] - c[0][2]) - (c[1][2] - c[0][2]) * (c[2][0] - c[0][0]);
          if (Math.abs(turn) < 1e-8) continue;
          if (turn > 0 !== down) c.reverse();
          tris.push(c);
        }
      }
    }
    if (twin) tris.push(...tris.map((c) => c.map(([x, y, z]) => [-x, y, z]).reverse())); // both sides in one skin: no fold on the centre line
    return placed(soup(tris, material, name, parent, 50), parent);
  };
  /** Band along a path of [x, z, width] laid on a surface; `rise` gives it edges. */
  const ribbon = (path, height, material, { lift = 0.02, rise = 0.05, close = false, step = 0.25, down = false } = {}) => {
    const p = [];
    path.forEach((a, i) => {
      const b = path[i + 1] ?? (close ? path[0] : null);
      if (!b) { p.push(a); return; }
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = 0; k < n; k++) p.push(a.map((v, c) => v + ((b[c] - v) * k) / n));
    });
    const n = p.length, L = [], R = [];
    p.forEach((q, i) => {
      const a = p[i - 1] ?? (close ? p[n - 1] : q), b = p[i + 1] ?? (close ? p[0] : q);
      const u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
      let t = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv]; const l = Math.hypot(...t) || 1; t = [t[0] / l, t[1] / l];
      const w = (q[2] / 2) * Math.min(1.5, 1 / Math.max(0.5, l / (lu > 1e-6 && lv > 1e-6 && u.some(Boolean) && v.some(Boolean) ? 2 : 1)));
      const at = (d, up) => { const x = q[0] + t[1] * d, z = q[1] - t[0] * d; return [x, height(x, z) + (down ? -1 : 1) * (lift - (up ? 0 : rise)), z]; };
      L.push([at(-w, true), at(-w, false)]); R.push([at(w, true), at(w, false)]);
    });
    const tris = [];
    for (let i = 0; i < (close ? n : n - 1); i++) {
      const j = (i + 1) % n;
      for (const [a, b, c, d] of [[L[i][0], R[i][0], R[j][0], L[j][0]], [L[i][1], L[i][0], L[j][0], L[j][1]], [R[i][0], R[i][1], R[j][1], R[j][0]]]) tris.push([a, b, c], [a, c, d]);
    }
    const [a, b, c] = tris[0], ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (ny > 0 === down) for (const t of tris) t.reverse();
    return soup(tris, material, undefined, root, 30);
  };
  /** Vertical wall along [x, z] points, from low(x, z) to high(x, z), seen from `out` (+1 left of the path). */
  const wall = (points, low, high, material, flip = false, parent = root) => {
    const p = fine(points, 0.3, false), tris = [];
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = [p[i], p[i + 1]], q = [[a[0], low(...a), a[1]], [b[0], low(...b), b[1]], [b[0], high(...b), b[1]], [a[0], high(...a), a[1]]];
      tris.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    }
    if (flip) for (const t of tris) t.reverse();
    return placed(soup(tris, material, undefined, parent), parent);
  };
  /** Frame between two outlines with the same corners. */
  const hoop = (outer, inner, top, bottom, material) => {
    const tris = [], quad = (a, b, c, d) => tris.push([a, b, c], [a, c, d]), n = outer.length;
    const P = ([x, z], h) => [x, h(x, z), z];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [a, b, c, d] = [outer[i], outer[j], inner[j], inner[i]];
      quad(P(a, top), P(b, top), P(c, top), P(d, top)); quad(P(d, bottom), P(c, bottom), P(b, bottom), P(a, bottom));
      quad(P(a, bottom), P(b, bottom), P(b, top), P(a, top)); quad(P(d, top), P(c, top), P(c, bottom), P(d, bottom));
    }
    const volume = tris.reduce((s, [a, b, c]) => s + a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]), 0);
    if (volume < 0) for (const t of tris) t.reverse();
    return soup(tris, material, undefined, root, 25);
  };
  /** A group standing on a surface, its +Y along the normal. */
  const stand = (height, x, z, lift = 0, down = false) => {
    const e = 0.05, n = new THREE.Vector3(-(height(x + e, z) - height(x - e, z)) / (2 * e), 1, -(height(x, z + e) - height(x, z - e)) / (2 * e)).normalize();
    if (down) n.negate();
    const g = group('', x, height(x, z), z);
    const right = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 0, 1)).normalize();
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, n, new THREE.Vector3().crossVectors(right, n)));
    g.position.addScaledVector(n, lift);
    return g;
  };
  /** Round manoeuvring thruster: a dark dish crossed by an orange lip. */
  const thruster = (height, x, z, down) => {
    const parent = stand(height, x, z, 0, down), P = { parent, segments: 20 };
    lathe([[0.27, -0.03], [0.27, 0.015], [0.24, 0.03], [0.215, 0.015], [0.19, -0.02], [0, -0.02]], 0, 0, 0, M.black, 'y', P);
    for (const k of [-1, 1]) { box(0.3, 0.05, 0.035, 0, 0.012, k * 0.06, M.orange, { parent, turn: [0, 0.35, 0] }); box(0.05, 0.05, 0.1, k * 0.14, 0.012, k * 0.1, M.orange, { parent, turn: [0, 0.35, 0] }); }
    box(0.1, 0.04, 0.08, 0, 0.012, 0, M.steel, { parent });
  };
  /** Vent with slats. */
  const vent = (height, x, z, w, l, slats, down) => {
    const parent = stand(height, x, z, 0, down);
    box(w + 0.12, 0.05, l + 0.12, 0, 0, 0, M.black, { parent });
    for (let i = 0; i < slats; i++) box(w, 0.05, (l / slats) * 0.55, 0, 0.02, -l / 2 + (l * (i + 0.5)) / slats, M.bronze, { parent, turn: [0.35, 0, 0] });
  };

  // MARK: Hull

  const oval = (z0, z1, w, bias = 0) => Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI, c = Math.cos(a); return [w * Math.sin(a), (z0 + z1) / 2 - ((z0 - z1) / 2) * c + bias * Math.sin(a) ** 2]; });
  // Dark surround of the canopy, then the glass, from the aft point to the forward one.
  const SURROUND = oval(12.68, 2.05, 0.95, 0.7), GLASS = oval(12.2, 5.65, 0.8, 0.35);
  const TAIL = [[3.9, -10.45], [2.2, -10.35], [1.05, -9.95], [0.35, -11.1], [0, -11.3]];
  const edge = Array.from({ length: 69 }, (_, i) => 16 - (i / 68) * 26.45).map((z) => [HALF(z), z]);
  sheet([[0, 16], ...edge, ...TAIL, ...SURROUND], TOP, M.hull, { cell: 0.32, twin: true });
  sheet([[0, 16], ...edge, ...TAIL], BOTTOM, M.hull, { down: true, cell: 0.4, twin: true });
  sheet([...SURROUND, ...[...GLASS].reverse()], TOP, M.frame, { cell: 0.22, twin: true });
  sheet(GLASS, TOP, M.glass, { cell: 0.22, twin: true });
  both((s) => wall(mirror([edge.at(-1), ...TAIL], s), BOTTOM, TOP, M.dark, s < 0));
  ribbon([...GLASS.map(([x, z]) => [x, z, 0.035]), ...GLASS.slice(1, -1).reverse().map(([x, z]) => [-x, z, 0.035])], TOP, M.black, { close: true, lift: 0.012, rise: 0.02 });
  // Behind the glass, on the centre line: vents and the little antenna.
  for (let i = 0; i < 5; i++) both((s) => box(0.16, 0.03, 0.05, (0.25 + i * 0.07) * s, TOP(0.3, 5.3) + 0.0 - i * 0.012, 5.35 - i * 0.12, M.black));
  box(0.24, 0.1, 0.55, 0, TOP(0, 4.6) + 0.04, 4.6, M.frame); box(0.1, 0.05, 0.7, 0, TOP(0, 5.1) + 0.12, 4.95, M.steel); box(0.14, 0.05, 0.12, 0, TOP(0, 4.4) + 0.11, 4.42, M.lampRed);

  // MARK: Cockpit

  box(1.24, 0.08, 4.4, 0, -0.02, 8.0, M.black); box(1.3, 2.4, 0.08, 0, 1, 5.72, M.black); for (const x of [-0.66, 0.66]) { box(0.08, 0.9, 1.7, x, 0.42, 6.6, M.black); box(0.08, 0.6, 1.7, x, 0.28, 8.3, M.black); }
  { const P = { bevel: 0.05 };
    box(0.6, 0.16, 0.62, 0, 0.42, 7.1, M.seat, P); box(0.56, 0.95, 0.14, 0, 0.92, 6.72, M.seat, { ...P, turn: [-0.22, 0, 0] }); box(0.3, 0.24, 0.12, 0, 1.5, 6.58, M.red, { turn: [-0.22, 0, 0] });
    both((s) => { box(0.07, 0.9, 0.2, 0.31 * s, 0.92, 6.74, M.red, { turn: [-0.22, 0, 0] }); box(0.24, 0.1, 1.1, 0.5 * s, 0.6, 7.75, M.frame); box(0.2, 0.03, 0.4, 0.5 * s, 0.665, 8.05, M.red); cylinder(0.03, 0.2, 0.46 * s, 0.76, 7.62, M.steel, 'y', { segments: 10 }); box(0.06, 0.1, 0.07, 0.46 * s, 0.89, 7.62, M.black);
      box(0.34, 0.24, 0.03, 0.34 * s, 0.72, 8.72, M.screen, { turn: [-0.35, -0.35 * s, 0] }); });
    box(1.15, 0.36, 0.5, 0, 0.5, 9.0, M.frame, { bevel: 0.1 }); box(0.28, 0.24, 0.03, 0, 0.74, 8.72, M.screen, { turn: [-0.35, 0, 0] }); }

  // MARK: Dorsal scoops, spine and tail, painted and raised on the hull

  both((s) => {
    const R = (path, material, o) => ribbon(mirror(path, s), TOP, material, o);
    sheet(mirror([[3.86, 1.2], [4.28, 0.1], [4.05, -3.2], [2.7, -3.2], [2.62, -1.3], [3.2, 0.2]], s), TOP, M.dark, { lift: 0.015, cell: 0.28 });
    R([[4.0, -3.3, 0.06], [4.32, -0.6, 0.12], [4.38, 0.15, 0.26], [3.92, 1.32, 0.46], [3.1, 0.05, 0.42], [2.52, -1.3, 0.24], [2.2, -3.4, 0.12], [1.74, -7.5, 0.08]], M.orange, { lift: 0.035 });
    R([[4.55, -0.6, 0.05], [4.62, 0.3, 0.07], [3.98, 1.78, 0.1], [2.82, 0.15, 0.08], [2.28, -1.4, 0.06], [2.0, -3.4, 0.05]], M.frame, { lift: 0.018, rise: 0.02 });
    // The small pod inside the scoop.
    shell(mirror([[3.42, 0.15], [3.85, 0.12], [4.0, -0.7], [3.75, -2.4], [3.45, -2.2], [3.3, -0.6]], s), (x, z) => TOP(x, z) + 0.2 * smooth(-2.4, -0.4, z) + 0.03, (x, z) => TOP(x, z) - 0.05, M.hull, { cell: 0.25, round: 0.1 });
    { const parent = stand(TOP, 3.62 * s, -0.42, 0.25); box(0.34, 0.03, 0.5, 0, 0, 0, M.dark, { parent }); for (const k of [-1, 1]) { box(0.03, 0.05, 0.5, 0.17 * k, 0.005, 0, M.orange, { parent }); } box(0.34, 0.05, 0.03, 0, 0.005, 0.25, M.orange, { parent }); }
    // Spine: the light ring near its end.
    R([[1.24, -4.4, 0.03], [1.12, -5.4, 0.045], [0.82, -6.25, 0.05], [0.42, -6.68, 0.05], [0, -6.8, 0.05]], M.orange, { lift: 0.012, rise: 0.02, step: 0.15 });
    R([[1.36, -4.4, 0.04], [1.24, -5.45, 0.05], [0.9, -6.36, 0.06], [0.46, -6.82, 0.06], [0, -6.94, 0.06]], M.frame, { lift: 0.01, rise: 0.02, step: 0.15 });
    // Tail chevron, and the dark hull around it.
    sheet(mirror([[0, -8.6], [1.7, -8.2], [3.9, -8.4], [3.9, -10.45], [2.2, -10.35], [1.05, -9.95], [0.35, -11.1], [0, -11.3]], s), TOP, M.dark, { lift: 0.012 });
    
    R([[1.02, -8.9, 0.2], [0.86, -9.6, 0.24], [0.42, -10.2, 0.28], [0, -10.72, 0.32]], M.orange, { lift: 0.045, step: 0.15 });
    R([[1.32, -9.2, 0.03], [1.22, -9.75, 0.03]], M.yellow, { lift: 0.03 });
    thruster(TOP, 3.5 * s, 5.85);
  });

  sheet([[0, -8.7], [0.85, -8.7], [0.72, -9.5], [0, -10.4]], TOP, M.hull, { lift: 0.03, twin: true });

  // MARK: Nacelles under the chine, their slanted mouths and lights

  both((s) => {
    const X = (p, z, sweep, k = 1) => { // corners of a section, its front swept back outward
      const m = [2.9, -0.12];
      return p.map(([x, y, r]) => [(m[0] + (x - m[0]) * k) * s, m[1] + (y - m[1]) * k, z - sweep * (x - 1.6), r]);
    };
    const ring = (p, z, sweep, k) => { // rounded in the plane of the front, then moved along z
      const c = X(p, z, sweep, k), out = [];
      c.forEach((q, i) => {
        const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length];
        for (let j = 0; j <= 4; j++) { const t = j / 4, u = 1 - t, e = 0.42; const A = q.map((v, d) => v + ((a[d] ?? 0) - v) * e), B = q.map((v, d) => v + ((b[d] ?? 0) - v) * e); out.push([0, 1, 2].map((d) => u * u * A[d] + 2 * u * t * q[d] + t * t * B[d])); }
      });
      return out;
    };
    const front = [[4.42, 0.12], [4.3, -0.35], [3.85, -0.95], [3.0, -1.3], [2.1, -1.1], [1.5, -0.72], [1.5, -0.3]];
    skin([
      ...[[7.0, 0.06], [6.96, 0.14], [6.8, 0.3], [6.5, 0.5], [6.05, 0.72], [5.5, 0.9], [4.9, 1]].map(([z, d]) => ring(front.map(([x, y]) => [x, 0.153 * x - 0.53 + (y - 0.153 * x + 0.53) * d]), z, 0.55)),
      ring([[4.85, 0.45], [4.85, -0.3], [4.25, -1.0], [3.2, -1.38], [2.15, -1.15], [1.5, -0.62], [1.5, 0]], 2.7, 0.2),
      ring([[5.35, 0.48], [5.4, -0.25], [4.7, -1.05], [3.3, -1.45], [2.1, -1.2], [1.45, -0.6], [1.45, 0.1]], 0.3, 0),
      ring([[5.75, 0.36], [5.8, -0.22], [5.0, -1.0], [3.4, -1.45], [2.1, -1.2], [1.45, -0.6], [1.45, 0.1]], -2.6, 0),
      ring([[6.35, 0.1], [6.45, -0.28], [5.4, -0.92], [3.5, -1.2], [2.1, -1.1], [1.45, -0.6], [1.45, 0]], -5.6, 0),
      ring([[6.6, -0.16], [6.5, -0.38], [5.2, -0.7], [3.5, -0.8], [2.1, -0.8], [1.5, -0.5], [1.5, -0.1]], -7.6, 0),
      ring([[5.6, -0.2], [5.5, -0.35], [4.8, -0.5], [3.5, -0.6], [2.2, -0.6], [1.6, -0.45], [1.6, -0.2]], -9.2, 0),
    ], M.hull, { crease: 45 });
    // Mouth: dark core, a light at its outer end, orange lips running in to the keel.
    const lip = (x) => 0.153 * x - 0.53, face = (x) => 7.0 - 0.55 * (x - 1.6), B = (a, b, w, h, m) => bar([a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], w, h, m);
    const along = (d) => [1.45, 1.9, 2.4, 2.9, 3.4, 3.9, 4.25].map((x) => [x * s, face(x) - d]);
    wall(along(0.42), (x) => lip(Math.abs(x)) - 0.15, (x, z) => BOTTOM(x, z) + 0.04, M.black, s < 0);
    const run = (from, to, dy, d, size, material) => { const n = 5; for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((k) => from + ((to - from) * k) / n); B([a, lip(a) + dy, face(a) - d], [b, lip(b) + dy, face(b) - d], size, size, material); } };
    run(1.6, 4.1, 0.045, 0.1, 0.04, M.orange); run(1.7, 4.0, 0.05, 0.22, 0.05, M.steel);
    // The light, folded at the outer end of the slot.
    run(2.6, 3.95, 0.2, 0.36, 0.05, M.light); B([3.95, lip(3.95) + 0.2, face(3.95) - 0.36], [3.72, lip(3.72) + 0.07, face(3.72) - 0.3], 0.09, 0.09, M.light);
    B([1.5, lip(1.5) + 0.02, face(1.5) - 0.1], [1.38, -0.74, 6.85], 0.045, 0.045, M.orange);
    // Groove that runs forward under the chine.
    ribbon(mirror(Array.from({ length: 12 }, (_, i) => [9.8 - i * 0.26, 0.03 + i * 0.01]).map(([z, w]) => [HALF(z) * 0.8, z, w]), s), BOTTOM, M.frame, { down: true, lift: 0.025, rise: 0.05 });
    // Inner pod in the slot.
    skin([[-0.1, 0.4], [-0.2, 0.8], [-0.4, 1], [-0.9, 1]].map(([d, k]) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2, x = 2.3 + Math.cos(a) * 0.5 * k; return [x * s, lip(x) + 0.13 + Math.sin(a) * 0.06 * k, face(x) + d]; })), M.hull);
    // Orange line along the keel, side grille and strakes.
    B([1.42, -0.78, 6.7], [1.28, -0.86, 3.4], 0.05, 0.05, M.orange); B([1.28, -0.86, 3.4], [1.2, -0.92, 0.9], 0.05, 0.05, M.orange);
    box(0.06, 0.16, 0.8, 4.42 * s, 0.42, 4.55, M.black, { turn: [0, 0.2 * s, 0] }); for (let i = 0; i < 4; i++) box(0.05, 0.1, 0.1, 4.46 * s + (i - 1.5) * -0.04 * s, 0.42, 4.3 + i * 0.17, M.bronze);
    { const g = group('', 4.4 * s, -0.4, 3.25); g.rotation.set(0, 0, -1.4 * s); lathe([[0.22, -0.05], [0.22, 0.02], [0.17, 0.03], [0.15, -0.02], [0, -0.02]], 0, 0, 0, M.black, 'y', { parent: g, segments: 18 }); box(0.05, 0.05, 0.26, 0, 0.02, 0, M.orange, { parent: g }); }
    // Canard, slightly raised.
    shell(mirror([[4.7, 3.55], [6.35, 2.85], [6.62, 2.35], [6.62, 1.95], [6.3, 1.6], [4.95, 0.35]], s), (x, z) => 0.62 + 0.17 * (Math.abs(x) - 4.7) + 0.05 * smooth(6.6, 5, Math.abs(x)), (x, z) => 0.5 + 0.19 * (Math.abs(x) - 4.7), M.hull, { cell: 0.4, round: 0.04 });
  });

  // MARK: Dark underside

  both((s) => {
    const line = [[0, -2.2], [0.7, -2.0], [1.15, -0.6], [1.6, -0.4], [2.3, -1.4], [3.1, -2.7], [3.9, -4.6], [5.5, -6.7], [6.25, -7.7], [6.0, -9.1], [4.2, -10.7], [2.6, -11.7], [1.75, -11.4], [1.3, -10.2], [0.5, -11.0], [0, -11.2]];
    const lid = (x, z) => Math.min(0.05, SLOPE(Math.abs(x)) - 0.3);
    sheet(mirror(line, s), UNDER, M.dark, { down: true, cell: 0.32 });
    wall(mirror(line, s), UNDER, lid, M.dark, s < 0);
    ribbon(mirror([[4.4, -5.4, 0.04], [5.5, -6.85, 0.05], [6.1, -7.8, 0.05], [5.85, -9.05, 0.05], [4.1, -10.62, 0.06], [2.6, -11.55, 0.06]], s), UNDER, M.orange, { down: true, lift: 0.015 });
    vent(UNDER, 3.25 * s, -3.75, 0.5, 1.4, 9, true); thruster(UNDER, 4.75 * s, -9.65, true);
    // Missile rack: eight tubes looking forward, in the nose of the hump.
    prism(mirror([[2.05, -1.35], [2.25, -1.72], [3.25, -1.72], [3.5, -1.35], [3.3, -1.15], [2.2, -1.15]], s), -3.6, -2.35, M.dark, { bevel: 0.1 });
    for (let i = 0; i < 8; i++) { const x = (2.4 + (i % 4) * 0.23) * s, y = i < 4 ? -1.34 : -1.55; cylinder(0.085, 0.06, x, y, -2.33, M.black, 'z', { segments: 12 }); cylinder(0.055, 0.05, x, y, -2.3, M.steel, 'z', { segments: 10 }); }
    { const parent = stand(UNDER, 2.75 * s, -9.75, 0, true); box(0.26, 0.12, 0.75, 0, 0, 0, M.lampRed, { parent }); }
    // Lit line of the belly.
    box(0.05, 0.03, 1.1, 0.72 * s, -1.13, -4.3, M.yellow);
  });
  box(1.1, 0.06, 0.2, 0, -1.12, -2.55, M.steel);

  // MARK: Wing, arch over the spine

  const WINGLINE = [[2.55, -1.55], [3.35, -2.1], [3.98, -3.0], [4.85, -4.1], [6.08, -5.8], [7.05, -7.3], [7.55, -8.35], [8.1, -9.05], [8.5, -9.6], [8.5, -10.1], [8.25, -10.7], [7.95, -11.4], [7.55, -12.75], [7.25, -12.92], [4.1, -11.05], [3.7, -10.2], [2.6, -10.0], [1.9, -9.6], [1.5, -8.9], [1.62, -7.5], [2.05, -4]];
  const thick = (x) => 0.12 + 0.2 * smooth(8, 3, Math.abs(x));
  both((s) => {
    shell(mirror(WINGLINE, s), WING, (x, z) => WING(x, z) - thick(x), M.dark, { cell: 0.32, round: 0.07, crease: 45 });
    ribbon(mirror([[7.28, -12.8, 0.1], [5.7, -11.86, 0.11], [4.18, -10.96, 0.14]], s), WING, M.orange, { lift: 0.02 });
    bar([7.4 * s, WING(7.4, -12.8) - 0.03, -12.84], [4.15 * s, WING(4.15, -11) - 0.08, -10.98], 0.05, 0.13, M.orange);
    thruster(WING, 5.15 * s, -10.6); vent(WING, 4.9 * s, -9.15, 0.36, 0.85, 7);
    // Fold at the tip, then the fin that comes back in below the wing.
    const fin = [[7.5, -12.55], [7.35, -13.05], [6.95, -13.7], [4.95, -15.0], [4.1, -14.5], [4.4, -13.45], [6.1, -12.3], [6.9, -11.9]];
    const F = (x) => -0.6 - (7.5 - Math.abs(x)) * 0.36;
    shell(mirror(fin, s), F, (x) => F(x) - 0.14, M.dark, { cell: 0.5, round: 0.05 });
    ribbon(mirror([[6.3, -12.5, 0.26], [4.65, -13.55, 0.3], [4.42, -14.4, 0.3], [4.95, -14.72, 0.26], [6.85, -13.5, 0.07], [7.25, -12.95, 0.07]], s), F, M.orange, { lift: 0.02 });
    skin([[7.62, -11.7], [7.62, -12.4], [7.42, -12.95]].map(([x, z]) => [[-0.3, 0.02], [0.02, -0.1], [0.1, -0.32], [0, -0.52], [-0.3, -0.55], [-0.45, -0.3]].map(([dx, dy]) => [(x + dx) * s, -0.32 + dy, z])), M.dark);
    bar([7.38 * s, -0.42, -12.98], [7.4 * s, -0.8, -13.0], 0.12, 0.06, M.orange);
  });
  // Arch: a swept blade from one wing to the other, clear of the spine.
  { const path = [[3.0, 0.95, -4.7, -8.3], [2.7, 1.2, -5.15, -8.35], [2.3, 1.52, -5.8, -8.5], [1.9, 1.85, -6.4, -8.65], [1.5, 2.19, -6.95, -8.8], [1.18, 2.46, -7.35, -8.93], [0.92, 2.64, -7.55, -9.02], [0.6, 2.73, -7.68, -9.08], [0, 2.76, -7.75, -9.1]];
    const all = [...path, ...path.slice(0, -1).reverse().map(([x, ...r]) => [-x, ...r])];
    skin(all.map(([x, y, a, b], i) => {
      const p = all[Math.max(0, i - 1)], q = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], up = n[1] < 0 ? -1 : 1;
      return [[0, 0], [0.12, 0.07], [0.4, 0.11], [0.75, 0.09], [1, 0.01], [0.75, -0.07], [0.4, -0.09], [0.12, -0.06]].map(([t, d]) => [x + n[0] * d * up, y + n[1] * d * up, a + (b - a) * t]);
    }), M.dark, { crease: 50 }); }

  // MARK: Engines: a flat bill each side with a bronze well, nozzles below it

  both((s) => {
    const deck = (x, z) => 1.12 + 0.105 * (z + 10.3) - 0.13 * (Math.abs(x) - 2), under = (x, z) => deck(x, z) - 0.95 - 0.13 * (z + 10.3);
    const m = (p) => mirror(p, s);
    const outer = [[2.6, -9.75], [1.4, -10.5], [1.22, -13.2], [1.3, -14.6], [1.42, -15.6], [2.1, -16], [2.92, -15.6], [3.38, -14.2], [3.55, -13.3], [4.05, -12.5], [4.15, -11.2], [3.9, -10.4]];
    const a = [[2.7, -10.1], [1.82, -10.7], [1.68, -13.0], [1.62, -14.6], [1.64, -15.15], [2.1, -15.45], [2.72, -15.15], [3.05, -14.1], [3.2, -13.0], [3.45, -12.0], [3.62, -11.3], [3.62, -10.75]];
    const b = [[2.85, -10.45], [2.05, -11.0], [1.8, -13.0], [1.76, -14.55], [1.78, -14.98], [2.1, -15.18], [2.55, -14.95], [2.88, -14.0], [3.02, -12.95], [3.15, -11.9], [3.3, -11.25], [3.35, -10.9]];
    hoop(m(outer), m(a), deck, under, M.dark);
    hoop(m(a), m(b), (x, z) => deck(x, z) + 0.02, (x, z) => deck(x, z) - 0.06, M.orange); hoop(m(a), m(b), (x, z) => under(x, z) + 0.06, (x, z) => under(x, z) - 0.02, M.orange);
    // Bronze well with its grooves, on both faces.
    const mid = (x, z) => deck(x, z) - 0.2 - 0.12 * smooth(-15, -11, z), low = (x, z) => under(x, z) + 0.1;
    sheet(m(a), mid, M.bronze, { cell: 0.6 }); sheet(m(a), low, M.bronze, { cell: 0.6, down: true });
    for (let i = 0; i < 8; i++) { const x = 1.98 + i * 0.13, z0 = -13.0 + i * 0.03, z1 = -14.7 + Math.abs(i - 2.5) * 0.13; for (const [h, d] of [[mid, 0.02], [low, -0.02]]) bar([x * s, h(x, z0) + d, z0], [x * s, h(x, z1) + d, z1], 0.05, 0.06, M.black); }
    // Heart of the well: dark block, slats, yellow chevron, glow.
    const Y = (x, z) => mid(x, z);
    shell(m([[2.15, -11.35], [2.95, -11.3], [3.0, -11.9], [2.75, -12.3], [2.3, -12.2]]), (x, z) => Y(x, z) + 0.17, Y, M.dark, { round: 0.04 });
    ribbon(m([[2.2, -12.15, 0.04], [3.08, -11.95, 0.04], [3.08, -11.2, 0.04]]), (x, z) => Y(x, z) + 0.1, M.orange, { rise: 0.08 });
    for (const [p, q] of [[[2.0, -12.72], [2.45, -12.45]], [[2.45, -12.45], [2.95, -12.62]]]) bar([p[0] * s, Y(...p) + 0.1, p[1]], [q[0] * s, Y(...q) + 0.1, q[1]], 0.05, 0.07, M.yellow);
    for (let i = 0; i < 9; i++) box(0.09, 0.08, 0.26, (2.05 + i * 0.115) * s, Y(2.05 + i * 0.115, -10.95) + 0.05, -10.98, M.bronze);
    box(0.95, 0.11, 0.05, 2.5 * s, Y(2.5, -12.75) + 0.05, -12.68, M.glow);
    // Main nozzle, looking aft under the bill.
    const hex = (k, z, dy = 0) => [[-1.05, 0.1], [-0.72, 0.42], [0.62, 0.36], [1.0, 0], [0.7, -0.42], [-0.62, -0.5]].map(([x, y]) => [(2.75 + x * k) * s, -0.12 + dy + y * k - 0.12 * x * k, z]);
    skin([hex(1.2, -10.2), hex(1.2, -11.7), hex(1.08, -12.35), hex(0.98, -12.35), hex(0.8, -11.75)], M.dark, { caps: [true, false], crease: 25 });
    skin([hex(0.99, -12.36), hex(1.05, -12.4), hex(0.96, -12.4), hex(0.92, -12.3)], M.orange, { caps: [false, false] });
    const flat = (p, material) => { const c = p.reduce((q, v) => q.map((w, i) => w + v[i] / p.length), [0, 0, 0]); const t = p.map((v, i) => [c, v, p[(i + 1) % p.length]]); if (s > 0 ? true : false) t.forEach((q) => q.reverse()); const e = t[0], nz = (e[1][0] - e[0][0]) * (e[2][1] - e[0][1]) - (e[1][1] - e[0][1]) * (e[2][0] - e[0][0]); if (nz > 0) t.forEach((q) => q.reverse()); return soup(t, material); };
    flat(hex(0.84, -11.78), M.glow); prism(hex(0.6, 0).map((q) => [q[0], q[1]]), -11.95, -11.7, M.dark); flat(hex(0.42, -11.97), M.glow); prism(hex(0.28, 0).map((q) => [q[0], q[1]]), -12.05, -11.9, M.bronze);
    // Pale housing between the nozzle and the wing.
    loft([[-9.6, 1], [-11.6, 1], [-12.7, 0.78], [-13.0, 0.6]].map(([z, k]) => ({ z, p: [[3.7, 0.35], [4.6, 0.2], [5.4, -0.18], [5.2, -0.42], [4.4, -0.46], [3.7, -0.3]].map(([x, y]) => [(4.3 + (x - 4.3) * k) * s, -0.08 + (y + 0.08) * k]) })), M.hull, { radius: 0.12 });
    bar([3.9 * s, 0.22, -13.02], [4.75 * s, 0.02, -13.0], 0.08, 0.06, M.lampRed);
    // Centre: V of light either side of the keel and over it.
    const B = (p, q, w, h, mt) => bar([p[0] * s, p[1], p[2]], [q[0] * s, q[1], q[2]], w, h, mt);
    B([1.32, 1.42, -9.75], [0.5, 0.98, -10.75], 0.26, 0.24, M.black); B([1.3, 1.42, -9.92], [0.52, 1.0, -10.92], 0.12, 0.12, M.glow); B([1.38, 1.55, -9.86], [0.5, 1.12, -10.85], 0.05, 0.05, M.yellow);
    B([0.62, 0.62, -11.02], [1.12, -0.42, -10.55], 0.3, 0.24, M.black); B([0.64, 0.58, -11.17], [1.1, -0.38, -10.7], 0.12, 0.1, M.glow); B([0.82, 0.6, -11.1], [1.28, -0.4, -10.62], 0.04, 0.05, M.yellow);
    // Bridge between the engines.
    shell(m([[0, -11.75], [0.5, -11.75], [0.95, -11.35], [1.4, -11.3], [1.4, -13.4], [0.9, -12.75], [0, -12.75]]), (x) => 0.42 + 0.3 * smooth(0.5, 1.2, Math.abs(x)), (x) => 0.2 + 0.2 * smooth(0.5, 1.2, Math.abs(x)), M.bronze, { round: 0.03, cell: 0.4 });
  });
  for (let i = 0; i < 9; i++) box(0.05, 0.05, 0.62, -0.48 + i * 0.12, 0.44, -12.35, M.black);
  prism([[-0.55, 0.6], [0.55, 0.6], [0.95, -0.75], [0.6, -1.08], [-0.6, -1.08], [-0.95, -0.75]], -11.35, -10, M.dark, { bevel: 0.08 });
  ribbon([[-0.6, -10.6, 0.03], [-0.35, -11.0, 0.03], [0.35, -11.0, 0.03], [0.6, -10.6, 0.03]], () => -1.09, M.yellow, { down: true, lift: 0.012 });

  // MARK: Guns: a pair under the canards, a pair at the wing tips

  const gun = (s, x, y, z, k, tilt) => {
    const g = group('', x * s, y, z);
    g.rotation.z = tilt * s; g.scale.setScalar(k);
    const P = { parent: g };
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 2, X = Math.cos(a) * 0.2, Y = Math.sin(a) * 0.2;
      cylinder(0.055, 3.3, X, Y, 2.2, M.gun, 'z', { ...P, segments: 10 }); cylinder(0.085, 0.34, X, Y, 3.75, M.steel, 'z', { ...P, segments: 10 }); for (const q of [1.1, 2.0, 2.9]) cylinder(0.08, 0.2, X, Y, q, M.gun, 'z', { ...P, segments: 10 }); }
    for (const q of [0.9, 1.7, 2.6, 3.3]) lathe([[0.1, -0.05], [0.27, -0.05], [0.27, 0.05], [0.1, 0.05]], 0, 0, q, M.gun, 'z', { ...P, segments: 9 });
    lathe([[0, -0.4], [0.3, -0.4], [0.34, -0.3], [0.34, 0.6], [0.26, 0.75], [0, 0.75]], 0, 0, 0, M.gun, 'z', { ...P, segments: 12 });
    box(0.5, 0.34, 1.5, 0, 0.12, -1.1, M.gun, { ...P, bevel: 0.08 }); box(0.4, 0.26, 1.3, 0, -0.22, -1.0, M.black, { ...P, bevel: 0.06 }); cylinder(0.13, 0.8, 0, -0.28, -0.9, M.bronze, 'z', { ...P, segments: 12 });
    both((e) => { for (let i = 0; i < 4; i++) bar([0.29 * e, -0.3, -0.45 - i * 0.36], [0.29 * e, 0.3, -0.63 - i * 0.36], 0.05, 0.05, M.gun, P); bar([0.29 * e, 0.3, -0.3], [0.29 * e, 0.3, -1.9], 0.05, 0.06, M.gun, P); bar([0.29 * e, -0.3, -0.3], [0.29 * e, -0.3, -1.9], 0.05, 0.06, M.gun, P); });
    box(0.56, 0.6, 0.12, 0, 0, -1.95, M.gun, { ...P, bevel: 0.03 }); for (let i = 0; i < 5; i++) box(0.42, 0.04, 0.05, 0, -0.2 + i * 0.1, -2.03, M.black, P);
    box(0.14, 0.1, 0.03, 0.1, 0.32, -0.6, M.orange, P);
  };
  both((s) => {
    gun(s, 5.75, -1.2, 0.3, 1, -0.35); gun(s, 8.62, -1.25, -9.85, 0.78, -0.6);
    // Arms: a ball in the nacelle, two links.
    lathe([[0, -0.32], [0.2, -0.28], [0.32, -0.1], [0.32, 0.1], [0.2, 0.28], [0, 0.32]], 4.95 * s, -0.78, -0.9, M.steel, 'y', { segments: 16 });
    bar([4.9 * s, -0.8, -0.9], [5.6 * s, -1.1, -0.9], 0.3, 0.26, M.gun); bar([4.6 * s, -0.85, -1.9], [5.55 * s, -1.05, -1.2], 0.18, 0.16, M.gun); box(0.5, 0.35, 1.7, 4.55 * s, -0.95, -1.4, M.dark, { bevel: 0.1 });
    bar([7.95 * s, -0.62, -10.6], [8.45 * s, -1.05, -10.6], 0.24, 0.24, M.steel); bar([7.7 * s, -0.7, -11.1], [8.4 * s, -1.1, -10.8], 0.13, 0.12, M.gun);
  });

  // MARK: Belly stairs

  const BAY = (x, z) => BOTTOM(x, z);
  sheet([[-0.44, 4.15], [0.44, 4.15], [0.44, 0.75], [-0.44, 0.75]], BAY, M.black, { down: true, lift: -0.012 });
  { const g = group('Ramp', 0, -1.1, 4.2);
    sheet([[-0.5, 4.2], [0.5, 4.2], [0.5, 0.6], [-0.5, 0.6]], BAY, M.hull, { down: true, lift: -0.05, parent: g, cell: 0.4 });
    const P = { parent: g };
    box(0.98, 0.03, 3.58, 0, 0.055, -1.8, M.black, P); both((s) => { box(0.05, 0.1, 3.5, 0.46 * s, 0.1, -1.8, M.steel, P); box(0.02, 0.03, 3.3, 0.42 * s, 0.13, -1.8, M.orange, P); });
    for (let i = 0; i < 9; i++) { box(0.8, 0.05, 0.24, 0, 0.18, -0.35 - i * 0.36, M.gun, { ...P, turn: [0.72, 0, 0] }); box(0.7, 0.02, 0.03, 0, 0.27, -0.44 - i * 0.36, M.light, P); } }

  // MARK: Gear

  const wheel = (parent, x, y, z, r, w) => {
    lathe([[r * 0.55, -w / 2], [r * 0.9, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.9, w / 2], [r * 0.55, w / 2]], x, y, z, M.black, 'x', { parent, segments: 22 });
    lathe([[0, -w * 0.3], [r * 0.2, -w * 0.36], [r * 0.5, -w * 0.3], [r * 0.57, -w * 0.46], [r * 0.57, w * 0.46], [r * 0.5, w * 0.3], [r * 0.2, w * 0.36], [0, w * 0.3]], x, y, z, M.gun, 'x', { parent, segments: 16 });
  };
  const DOOR = (x, z) => BOTTOM(x, z);
  sheet([[-0.46, 10.2], [0.46, 10.2], [0.46, 6.75], [-0.46, 6.75]], DOOR, M.black, { down: true, lift: -0.012 });
  { const g = group('Gear_F', 0, -0.5, 6.95), P = { parent: g }, L = 2.92;
    cylinder(0.13, 0.7, 0, 0, 0, M.gun, 'x', { ...P, segments: 14 }); cylinder(0.12, 1.7, 0, 0, 0.9, M.dark, 'z', { ...P, segments: 16 }); cylinder(0.075, 1.4, 0, 0, L - 0.75, M.steel, 'z', { ...P, segments: 14 });
    lathe([[0.12, 0], [0.16, 0.04], [0.16, 0.14], [0.1, 0.18]], 0, 0, 1.7, M.orange, 'z', { ...P, segments: 14 }); both((s) => bar([0.2 * s, 0.02, 0.1], [0.1 * s, 0.05, 1.6], 0.05, 0.06, M.steel, P)); bar([0, 0.16, 1.5], [0, 0.18, 2.1], 0.09, 0.05, M.gun, P); bar([0, 0.18, 2.1], [0, 0.04, 2.7], 0.09, 0.05, M.gun, P);
    box(0.2, 0.24, 0.24, 0, 0, L, M.gun, P); cylinder(0.05, 0.75, 0, 0, L, M.steel, 'x', { ...P, segments: 10 }); both((s) => wheel(g, 0.31 * s, 0, L, 0.4, 0.24));
    cylinder(0.07, 0.05, 0, -0.16, 1.35, M.light, 'y', { ...P, segments: 12 }); }
  both((s) => {
    const d = group(`GearDoor_F${side(s)}`, 0.5 * s, -0.95, 8.5);
    sheet(mirror([[0.005, 10.25], [0.5, 10.25], [0.5, 6.7], [0.005, 6.7]], s), DOOR, M.hull, { down: true, lift: -0.035, parent: d, cell: 0.4 });
    sheet(mirror([[0.005, 10.25], [0.5, 10.25], [0.5, 6.7], [0.005, 6.7]], s), DOOR, M.black, { lift: -0.02, parent: d, cell: 0.4 });
    // Main gear: bay, leg swinging down from its forward end, three wheels in line.
    const X = 2.75;
    sheet(mirror([[2.25, -5.3], [3.25, -5.3], [3.25, -9.3], [2.25, -9.3]], s), UNDER, M.black, { down: true, lift: -0.012 });
    const door = group(`GearDoor_${side(s)}`, 3.32 * s, -1.93, -7.3), plan = mirror([[2.18, -5.2], [3.32, -5.2], [3.32, -9.4], [2.18, -9.4]], s);
    sheet(plan, UNDER, M.dark, { down: true, lift: -0.035, parent: door }); sheet(plan, UNDER, M.black, { lift: -0.02, parent: door });
    const g = group(`Gear_${side(s)}`, X * s, -1.25, -5.6), P = { parent: g }, L = 2.24;
    cylinder(0.17, 0.6, 0, 0, 0, M.gun, 'x', { ...P, segments: 14 }); box(0.28, 0.3, 1.3, 0, 0, -0.65, M.dark, { ...P, bevel: 0.07 }); cylinder(0.1, 1.2, 0, 0, -L + 0.62, M.steel, 'z', { ...P, segments: 14 });
    both((e) => bar([0.2 * e, 0.05, -0.1], [0.12 * e, 0.12, -1.7], 0.06, 0.08, M.gun, P)); box(0.05, 0.05, 0.9, 0.15, 0, -0.7, M.orange, P); box(0.05, 0.05, 0.9, -0.15, 0, -0.7, M.orange, P);
    const b = group(`Bogie_${side(s)}`, 0, 0, -L, g), Q = { parent: b };
    box(0.2, 0.22, 2.1, 0, 0, 0, M.gun, { ...Q, bevel: 0.05 }); box(0.12, 0.08, 0.3, 0, 0.12, 0, M.steel, Q);
    for (const z of [-0.86, 0, 0.86]) { cylinder(0.05, 0.75, 0, 0, z, M.steel, 'x', { ...Q, segments: 10 }); both((e) => wheel(b, 0.28 * e, 0, z, 0.41, 0.24)); }
  });

  // MARK: - Finish

  const tile = (p, n) => { const [x, y, z] = n.map(Math.abs); return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 4 + 0.5); };
  const moving = ['Ramp', 'Gear_F', 'GearDoor_FR', 'GearDoor_FL', 'Gear_R', 'Gear_L', 'Bogie_R', 'Bogie_L', 'GearDoor_R', 'GearDoor_L'];
  return bake(THREE, root, {
    moving,
    maxEdge: 1.6,
    keep: (x, y, z) => Math.abs(x) < 0.75 && y > -0.1 && z > 5.6 && z < 10.4,
    noShadow: ['Glass', 'NavRed', 'Light', 'Screen', 'EngineGlow'],
    uv: (material, p, n) => {
      if (!material.map) return tile(p, n);
      // The nacelles, under the hull, take none of its markings.
      if (material === M.hull && p[1] < TOP(p[0], p[2]) - 0.25 && Math.abs(p[0]) > 1.4 && n[1] > 0) return [0.999, 0.999];
      return n[1] > 0.25 * Math.hypot(...n) ? sheetAbove(p[0], p[2]) : n[1] < -0.5 * Math.hypot(...n) ? [0.999, 0.999] : sheetSide(p[0], clamp(p[1], -2.2, 3), p[2]);
    },
  });
}
