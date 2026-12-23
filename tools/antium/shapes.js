// Shapes for a body: cloth and plates that follow curved surfaces. Built on ../asgard/detail.js.
// Units: decimetres. The character faces +Z, up = +Y, its left hand is at +X.
import { detailKit } from '../asgard/detail.js';

const RAD = Math.PI / 180;

/** Smooth (Catmull-Rom) or straight interpolation of `get(section)` along sections sorted by y. */
function along(sections, y, get, flat) {
  const n = sections.length;
  if (y <= sections[0].y) return get(sections[0]);
  if (y >= sections[n - 1].y) return get(sections[n - 1]);
  let i = 0;
  while (sections[i + 1].y < y) i++;
  const a = sections[i], b = sections[i + 1], t = (y - a.y) / (b.y - a.y);
  const va = get(a), vb = get(b);
  if (flat) return va + (vb - va) * t;
  const span = b.y - a.y;
  const slope = (j) => {
    if (j <= 0 || j >= n - 1) return 0;
    const p = sections[j - 1], q = sections[j + 1], c = get(sections[j]);
    const s0 = (c - get(p)) / (sections[j].y - p.y), s1 = (get(q) - c) / (q.y - sections[j].y);
    return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1); // no overshoot
  };
  const ma = slope(i) * span, mb = slope(i + 1) * span, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * va + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * vb + (t3 - t2) * mb;
}

/**
 * Surface around the vertical axis, read as at(angle°, y, height above the surface).
 * Angle 0 = front (+Z), 90 = +X. A section is an oval {y, x, z, rx, f, b, e} (f/b: reach to the front
 * and to the back, e: 2 = ellipse, more = squarer) or a polygon {y, x, z, p: [[x, z]…]}, right half
 * from front to back, mirrored.
 */
export function around(sections, { flat = false, fold = null, size = 2 } = {}) {
  const S = [...sections].sort((a, b) => a.y - b.y);
  for (const s of S) if (s.p) s.ring = [...s.p, ...[...s.p].reverse().map(([x, z]) => [-x, z])];
  const reach = (s, sin, cos) => {
    if (!s.ring) {
      const rz = cos > 0 ? s.f : (s.b ?? s.f), e = s.e ?? 2;
      return (Math.abs(sin / s.rx) ** e + Math.abs(cos / rz) ** e) ** (-1 / e);
    }
    const ox = s.x ?? 0, oz = s.z ?? 0;
    let best = 0.01;
    for (let i = 0; i < s.ring.length; i++) {
      const a = s.ring[i], b = s.ring[(i + 1) % s.ring.length];
      const ex = b[0] - a[0], ez = b[1] - a[1], det = sin * -ez + cos * ex;
      if (Math.abs(det) < 1e-9) continue;
      const ax = a[0] - ox, az = a[1] - oz;
      const r = (ax * -ez + az * ex) / det, t = (sin * az - cos * ax) / det;
      if (r > 0 && t >= -1e-6 && t <= 1 + 1e-6) best = Math.max(best, r);
    }
    return best;
  };
  const point = (a, y) => {
    const sin = Math.sin(a * RAD), cos = Math.cos(a * RAD);
    const r = along(S, y, (s) => reach(s, sin, cos), flat) + (fold ? fold(a, y) : 0);
    return [along(S, y, (s) => s.x ?? 0, flat) + r * sin, y, along(S, y, (s) => s.z ?? 0, flat) + r * cos];
  };
  const normal = (a, y) => {
    const d = 3, e = 0.06;
    const p = point(a - d, y), q = point(a + d, y), u = point(a, y - e), v = point(a, y + e);
    const t = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [v[0] - u[0], v[1] - u[1], v[2] - u[2]];
    const n = [t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0]];
    const l = Math.hypot(...n) || 1;
    return n.map((x) => x / l);
  };
  const at = (a, y, h = 0) => {
    const p = point(a, y);
    if (!h) return p;
    const n = normal(a, y);
    return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h];
  };
  return { at, normal, unit: [size * RAD, 1], low: S[0].y, high: S.at(-1).y };
}

/**
 * Head-like surface, read as at(lift°, side°, height): lift turns from the face (0) over the crown (90)
 * to the nape (180), negative = below the face; side leans toward the ears (+X positive).
 */
export function globe({ c, rx, up, down, front, back, e = 2, shape = null }) {
  const point = (lift, side) => {
    const d = [Math.sin(side * RAD), Math.cos(side * RAD) * Math.sin(lift * RAD), Math.cos(side * RAD) * Math.cos(lift * RAD)];
    const r = (Math.abs(d[0] / rx) ** e + Math.abs(d[1] / (d[1] > 0 ? up : down)) ** e + Math.abs(d[2] / (d[2] > 0 ? front : back)) ** e) ** (-1 / e) * (shape ? shape(lift, side) : 1);
    return [c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r];
  };
  const normal = (l, s) => {
    const p = point(l - 2, s), q = point(l + 2, s), u = point(l, s - 2), v = point(l, s + 2);
    const t = q.map((x, i) => x - p[i]), w = v.map((x, i) => x - u[i]);
    let n = [t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0]];
    const m = Math.hypot(...n) || 1, o = point(l, s);
    if (n[0] * (o[0] - c[0]) + n[1] * (o[1] - c[1]) + n[2] * (o[2] - c[2]) < 0) n = n.map((x) => -x);
    return n.map((x) => x / m);
  };
  const at = (l, s, h = 0) => { const p = point(l, s), n = h ? normal(l, s) : [0, 0, 0]; return p.map((x, i) => x + n[i] * h); };
  const k = ((front + rx) / 2) * RAD;
  return { at, normal, unit: [k, k] };
}

/** Folds of cloth: a few crossed waves, `amount` in decimetres, may depend on y. */
export const folds = (amount, { tight = 5, turn = 1, seed = 0 } = {}) => (a, y) => {
  const t = a * RAD, k = typeof amount === 'function' ? amount(y, a) : amount;
  const w = Math.sin(y * tight + Math.sin(t * turn + seed) * 2.2 + seed) * 0.6
    + Math.sin(y * tight * 1.9 - Math.cos(t * (turn + 1) + seed * 2) * 2.6) * 0.3
    + Math.sin(t * 3 + y * tight * 0.6 + seed * 3) * 0.3;
  return k * (Math.abs(w) ** 0.8) * Math.sign(w);
};

export function bodyKit(THREE, root) {
  const K = detailKit(THREE, root);

  /** Plate bent over a surface: outline in the surface's own coordinates, between heights low and high. */
  const wrap = (surface, outline, low, high, material, { cell = 0.24, round = 0.05, squash = 1, ...options } = {}) => {
    const ku = surface.unit[0], kv = surface.unit[1] * squash;
    cell *= 1.3;
    const f = (h) => (typeof h === 'function' ? (x, z) => h(x / ku, z / kv) : h);
    const m = K.shell(outline.map(([a, b]) => [a * ku, b * kv]), f(high), f(low), material, { cell, round, crease: 40, ...options });
    const p = m.geometry.attributes.position;
    const v = [];
    for (let i = 0; i < p.count; i++) v.push(surface.at(p.getX(i) / ku, p.getZ(i) / kv, p.getY(i)));
    // The bend may mirror the plate: compare with the direction of the axes at its middle.
    const [a, b] = outline.reduce((s, q) => [s[0] + q[0] / outline.length, s[1] + q[1] / outline.length], [0, 0]);
    const sub = (x, y) => new THREE.Vector3(...x).sub(new THREE.Vector3(...y));
    const o = surface.at(a, b), X = sub(surface.at(a + 1, b), o), Y = new THREE.Vector3(...surface.normal(a, b)), Z = sub(surface.at(a, b + 0.02 / kv), o);
    const flip = X.cross(Y).dot(Z) < 0;
    for (let i = 0; i < p.count; i += 3) {
      const t = flip ? [v[i], v[i + 2], v[i + 1]] : [v[i], v[i + 1], v[i + 2]];
      t.forEach((q, k) => p.setXYZ(i + k, ...q));
    }
    return m;
  };

  /** Skin of an `around` surface between two heights; closed ends. */
  const sleeve = (surface, y0, y1, material, { sides = 40, step = 0.13, h = 0, crease = 60, ...options } = {}) => {
    step *= 1.3;
    const n = Math.max(1, Math.ceil((y1 - y0) / step));
    const H = typeof h === 'function' ? h : () => h;
    const rings = Array.from({ length: n + 1 }, (_, i) => {
      const y = y0 + ((y1 - y0) * i) / n;
      return Array.from({ length: sides }, (_, j) => surface.at((j / sides) * 360, y, H(y)));
    });
    return K.skin(rings, material, { crease, ...options });
  };

  /** Round tube along a curve. radius: number or t → r; flat: [across, along the normal] factors; ends rounded. */
  const tube = (points, radius, material, { sides = 12, step = 0.12, closed = false, flat = [1, 1], up = [0, 1, 0], wrinkle = 0, dome = true, crease = 60, straight = false, ...options } = {}) => {
    step *= 1.45;
    const P = points.map((p) => new THREE.Vector3(...p));
    const line = straight && P.length === 2 ? new THREE.LineCurve3(...P) : new THREE.CatmullRomCurve3(P, closed, 'centripetal');
    const length = line.getLength(), n = Math.max(2, Math.ceil(length / step));
    const R = typeof radius === 'function' ? radius : () => radius;
    let side = null;
    const ring = (t, k, shift = 0) => {
      const c = line.getPointAt(t), d = line.getTangentAt(t);
      if (!side) { const u = new THREE.Vector3(...up); if (Math.abs(u.dot(d)) > 0.95) u.set(1, 0, 0.1); side = u.cross(d).normalize(); }
      side.addScaledVector(d, -side.dot(d)).normalize();
      const nrm = d.clone().cross(side);
      c.addScaledVector(d, shift);
      return Array.from({ length: sides }, (_, j) => {
        const a = (j / sides) * Math.PI * 2;
        const w = wrinkle ? 1 + wrinkle * (Math.sin(t * length * 9 + Math.sin(a * 2) * 1.5) * 0.6 + Math.sin(t * length * 17 + a * 3) * 0.4) : 1;
        const r = R(t) * k * w;
        return c.clone().addScaledVector(side, Math.cos(a) * r * flat[0]).addScaledVector(nrm, Math.sin(a) * r * flat[1]).toArray();
      });
    };
    const rings = [];
    if (dome && !closed) for (const q of [0.3, 0.62, 0.86]) rings.push(ring(0, Math.sqrt(1 - (1 - q) ** 2), -R(0) * (1 - q) * 0.9));
    for (let i = 0; i <= (closed ? n - 1 : n); i++) rings.push(ring(i / n, 1));
    if (dome && !closed) for (const q of [0.86, 0.62, 0.3]) rings.push(ring(1, Math.sqrt(1 - (1 - q) ** 2), R(1) * (1 - q) * 0.9));
    if (!closed) return K.skin(rings, material, { crease, ...options });
    // Closed loop: the last ring meets the first one where it fits best.
    const first = rings[0], last = rings.at(-1);
    let best = 0, low = 1e9;
    for (let s = 0; s < sides; s++) {
      const d = last.reduce((v, p, j) => v + Math.hypot(...p.map((x, i) => x - first[(j + s) % sides][i])), 0);
      if (d < low) { low = d; best = s; }
    }
    rings.push(first.map((_, j) => first[(j + best) % sides]));
    return K.skin(rings, material, { crease, caps: [false, false], ...options });
  };

  /** Group standing on a surface: its +Z points outward, its +Y along the surface's height. */
  const stand = (surface, a, b, h, parent = root, spin = 0) => {
    const g = new THREE.Group();
    const p = new THREE.Vector3(...surface.at(a, b, h)), n = new THREE.Vector3(...surface.normal(a, b));
    const y = new THREE.Vector3(...surface.at(a, b + 0.02 / surface.unit[1])).sub(new THREE.Vector3(...surface.at(a, b))).normalize();
    y.addScaledVector(n, -y.dot(n)).normalize();
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(n), y, n));
    g.rotateZ(spin);
    g.position.copy(p);
    parent.add(g);
    return g;
  };

  const bolt = (surface, a, b, h, material, parent = root, r = 0.055) => {
    const g = stand(surface, a, b, h, parent);
    K.lathe([[0, 0.05], [r * 0.55, 0.05], [r * 0.7, 0.035], [r, 0.03], [r, -0.03]].reverse(), 0, 0, 0, material, 'z', { parent: g, segments: 10, crease: 30 });
    return g;
  };

  /** Row of webbing loops sewn on a surface. */
  const webbing = (surface, a0, a1, y, width, loops, material, { h = 0, parent } = {}) => {
    const top = (a) => { const t = ((a - a0) / (a1 - a0)) * loops; return h + 0.05 + 0.085 * Math.sqrt(Math.abs(Math.sin(Math.PI * t))); };
    return wrap(surface, [[a0, y - width / 2], [a1, y - width / 2], [a1, y + width / 2], [a0, y + width / 2]], h - 0.03, top, material, { cell: 0.06, squash: 0.3, round: 0, parent, crease: 50 });
  };

  /** Pad with a soft bulge: thickest in its middle. */
  const pad = (surface, outline, low, high, material, options = {}) =>
    wrap(surface, outline, low, high, material, { round: typeof high === 'function' ? 0.12 : Math.min(0.16, (high - low) * 0.8), cell: 0.2, crease: 70, ...options });

  return { ...K, wrap, sleeve, tube, stand, bolt, webbing, pad };
}
