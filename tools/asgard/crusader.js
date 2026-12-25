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
  return { stadium, capsule, throat, face, nozzles, intake, leg };
}
