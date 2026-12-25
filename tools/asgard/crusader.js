// Shapes shared by the Crusader ships, on top of the hull kit (tools/andromeda/andromeda.js): capsule
// engine cowls and intakes, landing legs. All drawn here; no game asset is used.

export function crusader(THREE, K, M) {
  /** Rounded slot outline round the segment a–b (x, y). */
  const stadium = (a, b, r, n = 10) => {
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]), out = [];
    for (let i = 0; i <= n; i++) { const q = t + Math.PI / 2 + (i / n) * Math.PI; out.push([a[0] + Math.cos(q) * r, a[1] + Math.sin(q) * r]); }
    for (let i = 0; i <= n; i++) { const q = t - Math.PI / 2 + (i / n) * Math.PI; out.push([b[0] + Math.cos(q) * r, b[1] + Math.sin(q) * r]); }
    return out;
  };
  const ring = (a, b, r, z, n) => { const p = stadium(a, b, r, n).map(([x, y]) => [x, y, typeof z === 'function' ? z(x, y) : z]); return [...p, p[0]]; };
  /** Capsule body through [z, radius] stations, open at both ends. */
  const capsule = (a, b, stations, material, options = {}) => K.skin(stations.map(([z, r]) => ring(a, b, r, z)), material, { crease: 25, caps: [false, false], ...options });
  /** Inner wall of a capsule mouth, seen from outside. */
  const throat = (a, b, r0, z0, r1, z1, material, parent) => {
    const p = ring(a, b, r0, z0), q = ring(a, b, r1, z1), tris = [], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let i = 0; i + 1 < p.length; i++) for (const f of [[p[i], p[i + 1], q[i + 1]], [p[i], q[i + 1], q[i]]]) {
      const n = K.cross(K.sub(f[1], f[0]), K.sub(f[2], f[0])), m = K.mean(f);
      tris.push(n[0] * (c[0] - m[0]) + n[1] * (c[1] - m[1]) < 0 ? [f[0], f[2], f[1]] : f);
    }
    K.kit.soup(tris, material, undefined, parent, 30);
  };
  const face = (a, b, r, z, out, material, h = 0.02) => K.raise(stadium(a, b, r).map(([x, y]) => [x, y, z]), [0, 0, out], h, material, { bevel: 0 });
  /** Lit capsule nozzle looking aft at z: lip, throat, glowing plate, `n` round exhausts. */
  const nozzles = (a, b, r, z, n, { depth = r * 0.9, parent } = {}) => {
    const lip = r * 0.86;
    const p = ring(a, b, r, z), q = ring(a, b, lip, z), tris = [];
    for (let i = 0; i + 1 < p.length; i++) for (const f of [[p[i], p[i + 1], q[i + 1]], [p[i], q[i + 1], q[i]]]) { const m = K.cross(K.sub(f[1], f[0]), K.sub(f[2], f[0])); tris.push(m[2] > 0 ? [f[0], f[2], f[1]] : f); }
    K.kit.soup(tris, M.steel, undefined, parent, 30);
    throat(a, b, lip, z, lip * 0.94, z + depth, M.dark, parent);
    face(a, b, lip * 0.94, z + depth, -1, M.black);
    for (const e of [-0.5, 0, 0.5]) { const d = [-(b[1] - a[1]), b[0] - a[0]], l = Math.hypot(...d), o = d.map((v) => (v / l) * e * r); K.bar([a[0] + o[0], a[1] + o[1], z + depth - 0.08], [b[0] + o[0], b[1] + o[1], z + depth - 0.08], r * 0.09, r * 0.06, M.steel); }
    for (let i = 0; i < n; i++) { const c = K.mix(a, b, n === 1 ? 0.5 : i / (n - 1)); K.exhaust(c[0], c[1], z + depth * 0.55, r * 0.62); }
  };
  /** Capsule intake looking forward at z: pale lip, dark grille. */
  const intake = (a, b, r, z, { depth = r * 0.7, lip = M.steel, parent } = {}) => {
    const p = ring(a, b, r, z), q = ring(a, b, r * 0.8, z), tris = [];
    for (let i = 0; i + 1 < p.length; i++) for (const f of [[p[i], p[i + 1], q[i + 1]], [p[i], q[i + 1], q[i]]]) { const m = K.cross(K.sub(f[1], f[0]), K.sub(f[2], f[0])); tris.push(m[2] < 0 ? [f[0], f[2], f[1]] : f); }
    K.kit.soup(tris, lip, undefined, parent, 30);
    throat(a, b, r * 0.8, z, r * 0.72, z - depth, M.dark, parent);
    face(a, b, r * 0.72, z - depth, 1, M.black);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(4, Math.round(l / (r * 0.35))), d = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    for (let i = 0; i <= k; i++) { const c = K.mix(a, b, i / k); K.bar([c[0] - d[0] * r * 0.6, c[1] - d[1] * r * 0.6, z - depth * 0.75], [c[0] + d[0] * r * 0.6, c[1] + d[1] * r * 0.6, z - depth * 0.75], r * 0.07, r * 0.2, M.shade); }
    K.bar([...a, z - depth * 0.6], [...b, z - depth * 0.6], r * 0.12, r * 0.14, M.steel);
  };
  /** Landing leg folded forward; +90° about X deploys it. `pale` colours its cover plates. */
  const leg = (name, x, y, z, ground, w, { long = 1.1, pale = M.hull, tip = M.trim } = {}) => {
    const g = K.group(name, x, y, z), l = y - ground, o = { parent: g };
    g.rotation.x = -Math.PI / 2;
    K.cylinder(w * 0.24, w * 1.1, 0, 0, 0, M.dark, 'x', { ...o, segments: 16 });
    K.bar([0, 0, 0], [0, -l * 0.55, w * 0.25], w * 0.42, w * 0.5, M.dark, o); K.bar([0, -l * 0.5, w * 0.25], [0, -l + w * 0.35, 0], w * 0.34, w * 0.4, M.steel, o);
    for (const e of [-1, 1]) { K.bar([e * w * 0.32, -l * 0.08, w * 0.05], [e * w * 0.32, -l * 0.52, w * 0.3], w * 0.14, w * 0.62, pale, o); K.bar([e * w * 0.27, -l * 0.55, w * 0.28], [e * w * 0.27, -l + w * 0.4, w * 0.05], w * 0.12, w * 0.4, pale, o); K.cylinder(w * 0.17, w * 0.1, e * w * 0.4, -l * 0.53, w * 0.27, M.steel, 'x', { ...o, segments: 14 }); K.box(w * 0.16, w * 0.12, w * 0.3, e * w * 0.3, -l + w * 0.36, w * long * 0.7, tip, o); }
    K.slab([[-w * long, -l + w * 0.16], [-w * long * 0.92, -l], [w * long * 0.92, -l], [w * long, -l + w * 0.16], [w * 0.4, -l + w * 0.4], [-w * 0.4, -l + w * 0.4]], -w * 0.55, w * 0.55, M.dark, { ...o, bevel: w * 0.04 });
    return g;
  };
  /** Piecewise linear curve through [[x, y]…]. */
  const line = (points) => { const p = [...points].sort((a, b) => a[0] - b[0]); return (x) => { if (x <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (x - p[i - 1][0])) / (p[i][0] - p[i - 1][0]); return p.at(-1)[1]; }; };
  const clip = (poly, axis, at, sign) => { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = (a[axis] - at) * sign, db = (b[axis] - at) * sign; if (da >= 0) out.push(a); if (da * db < 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; };
  const area = (p) => p.reduce((n, a, i) => { const b = p[(i + 1) % p.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  const pieces = (poly, cuts, axis) => { if (!cuts.length) return [poly]; const c = [...cuts].sort((a, b) => a - b), out = []; for (let i = 0; i <= c.length; i++) { let q = poly; if (i > 0) q = clip(q, axis, c[i - 1], 1); if (i < c.length && q.length) q = clip(q, axis, c[i], -1); if (q.length > 2 && Math.abs(area(q)) > 1e-4) out.push(q); } return out; };
  /**
   * Wing-like plate: outline [[x, z]…] seen from above, heights top(x, z) and bottom(x, z), bent along the
   * lines x = `cuts` and z = `folds`. `s` mirrors it to starboard.
   */
  const sheet = (poly, top, bottom, material, { cuts = [], folds = [], s = 1, parent, under = material, rim = material } = {}) => {
    const sets = new Map(), add = (m, tri, up) => {
      const w = tri.map(([x, y, z]) => [x * s, y, z]), n = K.cross(K.sub(w[1], w[0]), K.sub(w[2], w[0])), d = n[0] * up[0] * s + n[1] * up[1] + n[2] * up[2];
      if (Math.hypot(...n) < 1e-7) return; if (!sets.has(m)) sets.set(m, []); sets.get(m).push(d < 0 ? [w[0], w[2], w[1]] : w);
    };
    for (const strip of pieces(poly, cuts, 0)) for (const q of pieces(strip, folds, 1)) for (const t of THREE.ShapeUtils.triangulateShape(q.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const c = t.map((i) => q[i]); add(material, c.map(([x, z]) => [x, top(x, z), z]), [0, 1, 0]); if (bottom) add(under, c.map(([x, z]) => [x, bottom(x, z), z]), [0, -1, 0]);
    }
    const turn = area(poly) > 0 ? 1 : -1;
    if (bottom) for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ts = [0, 1]; for (const [list, k] of [[cuts, 0], [folds, 1]]) for (const c of list) { const t = (c - a[k]) / (b[k] - a[k]); if (t > 1e-4 && t < 1 - 1e-4) ts.push(t); } ts.sort((x, y) => x - y);
      const o = [(b[1] - a[1]) * turn, 0, -(b[0] - a[0]) * turn];
      for (let k = 0; k + 1 < ts.length; k++) { const p = [a[0] + (b[0] - a[0]) * ts[k], a[1] + (b[1] - a[1]) * ts[k]], q = [a[0] + (b[0] - a[0]) * ts[k + 1], a[1] + (b[1] - a[1]) * ts[k + 1]], v = [[p[0], top(...p), p[1]], [q[0], top(...q), q[1]], [q[0], bottom(...q), q[1]], [p[0], bottom(...p), p[1]]]; add(rim, [v[0], v[1], v[2]], o); add(rim, [v[0], v[2], v[3]], o); }
    }
    for (const [m, tris] of sets) K.kit.soup(tris, m, undefined, parent, 22);
  };
  /** Thin plate laid on a height function; `up` = −1 lays it under the surface. */
  const lay = (poly, f, h, material, { up = 1, ...options } = {}) => sheet(poly, (x, z) => (up > 0 ? f(x, z) + h : f(x, z) + 0.01), (x, z) => (up > 0 ? f(x, z) - 0.01 : f(x, z) - h), material, options);
  const inside = ([x, z], poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if ((b > z) !== (d > z) && x < ((c - a) * (z - b)) / (d - b) + a) r = !r; } return r; };
  /** Hexagonal armour tiles filling an outline. */
  const tiles = (poly, f, size, h, material, options = {}) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), dx = size * 1.5, dz = size * Math.sqrt(3); let i = 0; for (let x = Math.min(...xs); x < Math.max(...xs); x += dx, i++) for (let z = Math.min(...zs) + (i % 2) * dz * 0.5; z < Math.max(...zs); z += dz) { const p = [0, 1, 2, 3, 4, 5].map((k) => [x + Math.cos((k * Math.PI) / 3) * size * 0.94, z + Math.sin((k * Math.PI) / 3) * size * 0.94]); if (p.every((c) => inside(c, poly))) lay(p, f, h, material, options); } };

  /** Slot thruster: frame, pale louvre. */
  const slot = (x, y, z, w, l, turn = [0, 0, 0]) => { const g = K.group('', x, y, z), o = { parent: g }; g.rotation.set(...turn); K.box(w * 1.6, 0.1, l * 1.3, 0, 0, 0, M.dark, { ...o, bevel: 0.04 }); K.box(w, 0.18, l, 0, 0.02, 0, M.steel, { ...o, bevel: 0.05 }); K.box(w * 0.55, 0.22, l * 0.75, 0, 0.02, 0, M.black, o); };
  /** Twin gun on its mount, `k` times life size; `up` = −1 hangs it. */
  const gun = (x, y, z, k, up = 1) => { for (const e of [-0.42, 0.42]) { K.box(0.3 * k, 0.32 * k, 1.5 * k, x + e * k, y, z, (M.pale ?? M.steel), { bevel: 0.05 }); K.cylinder(0.07 * k, 2.2 * k, x + e * k, y, z + 1.7 * k, M.steel, 'z', { segments: 10 }); K.box(0.16 * k, 0.14 * k, 0.9 * k, x + e * k, y + 0.02, z + 1.1 * k, M.dark); } K.cylinder(0.4 * k, 0.5 * k, x, y - 0.35 * k * up, z - 0.2 * k, M.dark, 'y', { segments: 18 }); K.box(0.6 * k, 0.4 * k, 0.9 * k, x, y, z - 0.3 * k, M.shade, { bevel: 0.08 }); };

  return { slot, gun, line, sheet, lay, inside, tiles, stadium, capsule, throat, face, nozzles, intake, leg };
}
