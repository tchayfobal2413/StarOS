// Shapes shared by the Esperia ships (Vanduul and Tevarin designs), on top of the hull kit: curved wings with
// their veins, horns, smooth hulls. All drawn here; no game asset is used.

export function esperia(THREE, K, M, root) {
  const add = (a, b, k = 1) => a.map((e, i) => e + b[i] * k), len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((e) => e / l); };
  /** Smooth curve through points of any size (Catmull-Rom); t runs from 0 to 1. */
  const curve = (points) => (t) => {
    const n = points.length - 1, f = Math.min(Math.max(t, 0), 1) * n, i = Math.min(Math.floor(f), n - 1), u = f - i, p = (k) => points[Math.min(Math.max(k, 0), n)];
    const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
    return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3));
  };
  /** Triangles turned toward `out` (a direction for each one, from its middle). */
  const emit = (tris, out, material, { parent, crease = 35 } = {}) => {
    const good = []; for (const f of tris) { const n = K.cross(K.sub(f[1], f[0]), K.sub(f[2], f[0])); if (len(n) < 1e-7) continue; const m = K.mean(f), o = out(m, f); good.push(n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? [f[0], f[2], f[1]] : f); }
    return K.kit.soup(good, material, undefined, parent, crease);
  };
  /** Horn, spike or curved tube through [x, y, z, radius]… `flat` squashes it along `up`. */
  const horn = (points, material, { n = 8, steps = 4, flat = 1, up = [0, 1, 0], s = 1, parent } = {}) => {
    const c = curve(points.map(([x, y, z, r]) => [x * s, y, z, r])), N = points.length > 2 ? (points.length - 1) * steps : 1, rings = [], mid = [];
    for (let i = 0; i <= N; i++) {
      const p = c(i / N), q = K.sub(c(Math.min(1, i / N + 0.01)).slice(0, 3), c(Math.max(0, i / N - 0.01)).slice(0, 3)), d = unit(q), a = unit(K.cross(d, Math.abs(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) > 0.97 ? [1, 0, 0] : up)), b = K.cross(a, d), r = Math.max(p[3], 0.002);
      rings.push(Array.from({ length: n }, (_, k) => { const t = (k / n) * Math.PI * 2; return add(add(p.slice(0, 3), a, Math.cos(t) * r), b, Math.sin(t) * r * flat); })); mid.push(p.slice(0, 3));
    }
    const tris = []; const near = []; for (let i = 0; i < N; i++) for (let k = 0; k < n; k++) { const a = rings[i][k], b = rings[i][(k + 1) % n], e = rings[i + 1][(k + 1) % n], f = rings[i + 1][k]; tris.push([a, b, e], [a, e, f]); near.push(i, i); }
    for (const [i, j] of [[0, 1], [N, N - 1]]) for (let k = 1; k < n - 1; k++) { tris.push([rings[i][0], rings[i][k], rings[i][k + 1]]); near.push([i, j]); }
    const map = new Map(tris.map((t, i) => [t, near[i]])); return emit(tris, (m, f) => { const i = map.get(f); return Array.isArray(i) ? K.sub(mid[i[0]], mid[i[1]]) : K.sub(m, K.mix(mid[i], mid[i + 1], 0.5)); }, material, { parent, crease: 50 });
  };
  /**
   * Curved wing through stations { a: front edge, b: back edge, t: thickness }, root to tip. Returns at(v, u, h):
   * the point at v along the span and u along the chord (0 front, 1 back), h above the skin (`top` false: below).
   */
  const wing = (stations, material, { s = 1, under = material, nv = stations.length * 4, nu = 10, up = [0, 1, 0], parent } = {}) => {
    const c = curve(stations.map(({ a, b, t, k = 0 }) => [...a, ...b, t, k])), prof = (u) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.75))), 0.6);
    const mid = (v, u) => { const p = c(v), q = [p[0] + (p[3] - p[0]) * u, p[1] + (p[4] - p[1]) * u + p[7] * 4 * u * (1 - u), p[2] + (p[5] - p[2]) * u]; return q; };
    const normal = (v, u) => { const e = 0.01, dv = K.sub(mid(Math.min(1, v + e), u), mid(Math.max(0, v - e), u)), p = c(v), du = [p[3] - p[0], p[4] - p[1], p[5] - p[2]]; let n = unit(K.cross(dv, du)); if (n[0] * up[0] + n[1] * up[1] + n[2] * up[2] < 0) n = n.map((x) => -x); return n; };
    const at = (v, u, h = 0, top = true) => { const q = add(mid(v, u), normal(v, u), (top ? 1 : -1) * (c(v)[6] * 0.5 * prof(u) + h)); return [q[0] * s, q[1], q[2]]; }, out = (v, u, top) => { const n = normal(v, u); return (top ? n : n.map((x) => -x)).map((x, i) => (i ? x : x * s)); };
    for (const top of [true, false]) { const tris = [], dir = new Map(); for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const P = (a, b) => at((i + a) / nv, (j + b) / nu, 0, top), q = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], o = out((i + 0.5) / nv, (j + 0.5) / nu, top); for (const f of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { tris.push(f); dir.set(f, o); } } emit(tris, (_, f) => dir.get(f), top ? material : under, { parent }); }
    for (const v of [0, 1]) { const tris = []; for (let j = 0; j < nu; j++) { const q = [at(v, j / nu), at(v, (j + 1) / nu), at(v, (j + 1) / nu, 0, false), at(v, j / nu, 0, false)]; tris.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); } const o = K.sub(at(v, 0.5), at(v ? 0.9 : 0.1, 0.5)); emit(tris, () => o, material, { parent }); }
    return { at, out, s };
  };
  /** Raised strip along [v, u]… on a wing or a hull, `w` wide, thinning toward both ends when `sharp`. */
  const vein = (W, points, w, material, { h = 0.04, top = true, sharp = true, n = (points.length - 1) * 5 } = {}) => {
    const c = curve(points), rows = []; for (let i = 0; i <= n; i++) { const t = i / n, [v, u] = c(t), p = W.at(v, u, 0, top), q = W.at(v, u, h, top), a = c(Math.max(0, t - 0.02)), b = c(Math.min(1, t + 0.02)), d = K.sub(W.at(...b, 0, top), W.at(...a, 0, top)), o = unit(K.sub(q, p)), e = unit(K.cross(d, o)), k = w * 0.5 * (sharp ? 0.15 + 0.85 * Math.pow(Math.sin(Math.PI * (0.04 + t * 0.92)), 0.6) : 1); rows.push([add(add(p, e, k), o, -0.03), add(q, e, k * 0.6), add(q, e, -k * 0.6), add(add(p, e, -k), o, -0.03), add(p, o, -0.05)]); }
    const tris = [], base = new Map(); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const q = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], m = K.mix(rows[i][4], rows[i + 1][4], 0.5); for (const f of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { tris.push(f); base.set(f, m); } } return emit(tris, (m, f) => K.sub(m, base.get(f)), material, { crease: 20 });
  };
  /** Raised plate over v0…v1, between the chord lines u0(v) and u1(v) (numbers or functions). */
  const plate = (W, v0, v1, u0, u1, h, material, { top = true, n = 6, m = 4 } = {}) => {
    const f = (g, v) => (typeof g === 'function' ? g(v) : g), P = (i, j, k) => { const v = v0 + ((v1 - v0) * i) / n, a = f(u0, v), b = f(u1, v); return W.at(v, a + ((b - a) * j) / m, k, top); }, tris = [], dir = new Map(), c = P(n / 2, m / 2, 0), put = (q, o) => { for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { tris.push(t); dir.set(t, o); } };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [P(i, j, h), P(i + 1, j, h), P(i + 1, j + 1, h), P(i, j + 1, h)]; put(q, K.sub(K.mean(q), P(i + 0.5, j + 0.5, -0.1))); } for (let i = 0; i < n; i++) for (const j of [0, m]) { const q = [P(i, j, h), P(i + 1, j, h), P(i + 1, j, -0.03), P(i, j, -0.03)]; put(q, K.sub(K.mean(q), P(i + 0.5, m / 2, h / 2))); } for (let j = 0; j < m; j++) for (const i of [0, n]) { const q = [P(i, j, h), P(i, j + 1, h), P(i, j + 1, -0.03), P(i, j, -0.03)]; put(q, K.sub(K.mean(q), c)); }
    return emit(tris, (_, t) => dir.get(t), material, { crease: 25 });
  };
  /** Smooth hull along Z through [z, x, y, half width, height above, height below]… at(v, u): u turns from 0 (top) by port to 1. */
  const loft = (stations, material, { n = 24, nv = stations.length * 4, s = 1, p = 1, parent, from = 0, to = 1, caps = true } = {}) => {
    const c = curve(stations), at = (v, u, h = 0) => { const [z, x, y, w, a, b] = c(v), t = u * Math.PI * 2, sx = Math.sin(t), cy = Math.cos(t), q = (e) => Math.sign(e) * Math.pow(Math.abs(e), p); return [(x + q(sx) * (Math.max(w, 0.003) + h)) * s, y + q(cy) * (Math.max(cy > 0 ? a : b, 0.003) + h), z]; }, axis = (v) => { const [z, x, y] = c(v); return [x * s, y, z]; }, tris = [], mid = new Map(), closed = to - from > 0.999;
    for (let i = 0; i < nv; i++) for (let j = 0; j < n; j++) { const P = (a, b) => at((i + a) / nv, from + ((to - from) * (j + b)) / n), q = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], m = axis((i + 0.5) / nv); for (const f of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { tris.push(f); mid.set(f, m); } }
    emit(tris, (m, f) => { const o = K.sub(m, mid.get(f)); o[2] = 0; return o; }, material, { parent }); if (caps && closed) for (const [v, d] of [[0, 1], [1, -1]]) { const e = [], q = axis(v), sign = stations[0][0] > stations.at(-1)[0] ? d : -d; for (let j = 0; j < n; j++) e.push([q, at(v, j / n), at(v, (j + 1) / n)]); emit(e, () => [0, 0, sign], material, { parent }); }
    return { at: (v, u, h) => at(v, u, h), s };
  };
  /** Small round light. */
  const eye = (x, y, z, r, material, parent) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 6), material); m.position.set(x, y, z); (parent ?? K.group('', 0, 0, 0)).add(m); return m; };
  /** Everything built by `make` (in world coordinates) moves with the group. */
  const into = (group, make) => { const before = new Set(root.children); make(); root.updateMatrixWorld(true); for (const o of [...root.children]) if (!before.has(o) && o !== group) group.attach(o); return group; };
  /** Round lift fan: ring, blades and glowing hub, facing `turn` (Euler), at x, y, z. */
  const fan = (x, y, z, r, turn) => { const g = K.group('', x, y, z), o = { parent: g, segments: 40, crease: 30 }; g.rotation.set(...turn); K.lathe([[r * 0.74, 0], [r * 0.94, 0], [r, r * 0.16], [r * 0.9, r * 0.36], [r * 0.76, r * 0.36], [r * 0.74, 0]], 0, 0, 0, M.steel, 'y', o); K.cylinder(r * 0.86, r * 0.7, 0, -r * 0.34, 0, M.shade, 'y', { parent: g, segments: 24 }); K.cylinder(r * 0.76, r * 0.1, 0, r * 0.06, 0, M.black, 'y', { parent: g, segments: 32 }); K.lathe([[r * 0.5, 0], [r * 0.6, 0], [r * 0.6, r * 0.12], [r * 0.5, r * 0.12], [r * 0.5, 0]], 0, r * 0.14, 0, M.shade, 'y', o); for (let k = 0; k < 9; k++) { const a = k * 0.698; K.bar([Math.cos(a) * r * 0.2, r * 0.18, Math.sin(a) * r * 0.2], [Math.cos(a + 0.35) * r * 0.76, r * 0.16, Math.sin(a + 0.35) * r * 0.76], r * 0.09, r * 0.05, M.steel, { parent: g }); } K.cylinder(r * 0.26, r * 0.2, 0, r * 0.2, 0, M.pale, 'y', { parent: g, segments: 20 }); K.cylinder(r * 0.15, r * 0.04, 0, r * 0.32, 0, M.hot, 'y', { parent: g, segments: 16 }); return g; };
  return { into, fan, curve, emit, horn, wing, vein, plate, loft, eye, add, unit };
}
