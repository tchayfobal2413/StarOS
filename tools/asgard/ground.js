// Parts shared by the ground vehicles, on top of the hull kit: wheels with scaled tyres, hubs, shock absorbers,
// track links, seats, box-section frames. All drawn here; no game asset is used.
// The ground is at y = 0. Wheels are named groups turning about X: the app rolls them with the speed ("wheels" in
// the model's .json: nodes and radius in metres).

export function ground(THREE, K, M) {
  const { PI, cos, sin, abs } = Math;
  const at = (parent, x, y, z, turn = [0, 0, 0], name = '') => { const g = K.group(name, x, y, z); g.rotation.set(...turn); if (parent) parent.add(g); return g; };
  /** Turned solid: the profile [radius, height]… goes all the way round, in either order. */
  const turned = (profile, ...rest) => { const area = profile.reduce((a, p, i) => { const q = profile[(i + 1) % profile.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0); return K.lathe(area < 0 ? [...profile].reverse() : profile, ...rest); };
  /** Quads or triangles, each turned toward its own direction. */
  const faces = (list, material, { parent, crease = 25 } = {}) => {
    const tris = [];
    for (const [q, out] of list) for (let i = 1; i + 1 < q.length; i++) {
      const f = [q[0], q[i], q[i + 1]], n = K.cross(K.sub(f[1], f[0]), K.sub(f[2], f[0]));
      if (Math.hypot(...n) < 1e-8) continue;
      tris.push(K.dot(n, out) < 0 ? [f[0], f[2], f[1]] : f);
    }
    return K.kit.soup(tris, material, undefined, parent, crease);
  };
  /**
   * Airless tyre made of overlapping scales, each with a window of hexagonal mesh. Radius r, half width w, n scales.
   * The rim is hollow: the hub (see `hub`) doesn't turn with it.
   */
  const scaleWheel = (name, x, y, z, { r = 1.12, w = 0.62, n = 14, tread = M.tyre } = {}) => {
    const g = at(null, x, y, z, [0, 0, 0], name), step = (PI * 2) / n, U = [-1, -0.64, -0.3, 0.3, 0.64, 1];
    const P = (a, u, half, up) => { const q = r + up - 0.24 * abs((u * half) / w) ** 2.6 * r; return [u * half, q * cos(a), q * sin(a)]; };
    for (let i = 0; i < n; i++) {
      const a0 = i * step, rows = [[0, 1, 0], [0.5, 0.8, -0.02], [1.22, 0.42, -0.075]], list = [];
      const cell = (j, k) => j >= 0 && j < 2 && k >= 0 && k < 5 && !(j === 0 && k === 2);
      const V = (j, k, d = 0) => { const [t, half, up] = rows[j]; return P(a0 + t * step, U[k], half * w, up - d); };
      for (let j = 0; j < 2; j++) for (let k = 0; k < 5; k++) if (cell(j, k)) {
        const q = [V(j, k), V(j, k + 1), V(j + 1, k + 1), V(j + 1, k)], m = K.mean(q); list.push([q, [m[0] * 0.3, m[1], m[2]]]);
        for (const [dj, dk, a, b] of [[-1, 0, [j, k], [j, k + 1]], [1, 0, [j + 1, k], [j + 1, k + 1]], [0, -1, [j, k], [j + 1, k]], [0, 1, [j, k + 1], [j + 1, k + 1]]]) {
          if (cell(j + dj, k + dk)) continue;
          const e = [V(...a), V(...b), V(...b, 0.07), V(...a, 0.07)]; list.push([e, K.sub(K.mean(e), m)]);
        }
      }
      faces(list, tread, { parent: g });
      // Mesh in the window, bolts, side bracket.
      const mid = a0 + step * 0.24, c = at(g, 0, (r - 0.07) * cos(mid), (r - 0.07) * sin(mid), [mid, 0, 0]);
      for (const [hx, hz] of [[-0.12, -0.055], [0, -0.055], [0.12, -0.055], [-0.06, 0.05], [0.06, 0.05]]) turned([[0.05, 0], [0.068, 0], [0.068, 0.025], [0.05, 0.025], [0.05, 0]], hx * (w / 0.62), 0, hz * r, M.mesh, 'y', { parent: c, segments: 6, crease: 10 });
      for (const s of [-1, 1]) {
        const b = at(g, s * w * 0.72, (r * 0.86) * cos(mid), (r * 0.86) * sin(mid), [mid, 0, 0]);
        K.box(0.05, r * 0.2, r * 0.17, 0, 0, 0, M.shade, { parent: b }); K.box(0.07, r * 0.1, r * 0.09, s * 0.015, -r * 0.05, 0.03, M.dark, { parent: b }); K.cylinder(0.035 * r, 0.06, s * 0.03, r * 0.045, -0.02, M.steel, 'x', { parent: b, segments: 8 });
        const k = P(a0 + step * 0.3, s * 0.8, w * 0.88, 0.012), d = at(g, ...k, [a0 + step * 0.3, 0, -s * 0.45]); K.cylinder(0.045, 0.03, 0, 0, 0, M.dark, 'y', { parent: d, segments: 6 });
      }
    }
    const o = { parent: g, segments: n * 2, crease: 30 }, ring = (r0, r1, x0, x1, m) => turned([[r0, x0], [r1, x0], [r1, x1], [r0, x1], [r0, x0]], 0, 0, 0, m, 'x', o);
    ring(r * 0.72, r * 0.91, -w * 0.7, w * 0.7, M.black);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; for (const s of [-1, 1]) K.box(0.05, 0.05, 0.07, s * w * 0.45, r * 0.7 * cos(a), r * 0.7 * sin(a), M.dark, { parent: g, turn: [a, 0, 0] }); }
    return g;
  };
  /** Motor drum low in a hollow rim: s is the outer side. */
  const hub = (x, y, z, s, { r = 1.12, drop = 0.24 } = {}) => {
    const g = at(null, x, y - drop * r, z), o = { parent: g, segments: 32, crease: 30 }, R = r * 0.34;
    turned([[0, 0.3], [R * 0.28, 0.3], [R * 0.34, 0.27], [R * 0.8, 0.22], [R * 0.86, 0.16], [R, 0.14], [R * 1.12, 0.06], [R * 1.12, -0.3], [0, -0.3]].map(([a, b]) => [a, b * s]), 0, 0, 0, M.dark, 'x', o);
    turned([[R * 0.24, 0.302], [R * 0.27, 0.315], [R * 0.3, 0.302]].map(([a, b]) => [a, b * s]), 0, 0, 0, M.steel, 'x', o);
    for (const k of [-1, 1]) K.cylinder(R * 0.09, 0.05, s * 0.28, k * R * 0.55, 0, M.steel, 'x', { parent: g, segments: 12 });
    // Roller arms that carry the rim.
    for (const [a, l] of [[-0.95, 0.98], [0.95, 0.98], [PI, 0.52]]) { const Y = cos(a), Z = sin(a), e = l * r * 0.74; K.bar([s * 0.02, Y * R * 0.7, Z * R * 0.7], [s * 0.02, Y * e * 0.86, Z * e * 0.86], 0.2, R * 0.55, M.shade, { parent: g }); K.bar([s * 0.13, Y * R * 0.8, Z * R * 0.8], [s * 0.13, Y * e * 0.72, Z * e * 0.72], 0.04, R * 0.28, M.dark, { parent: g }); K.cylinder(0.075 * r, 0.3, 0, Y * e * 0.86, Z * e * 0.86, M.steel, 'x', { parent: g, segments: 14 }); }
    return g;
  };
  /** Round part from a to b. */
  const rod = (a, b, r, m, n = 14) => { const d = K.sub(b, a), c = K.cylinder(r, Math.hypot(...d), 0, 0, 0, m, 'z', { segments: n }); c.position.set(...K.mix(a, b, 0.5)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize()); return c; };
  /** Shock absorber from a (top) to b: body, spring, collars. */
  const shock = (a, b, r = 0.11, collar = M.trim) => {
    const p = (t) => K.mix(a, b, t); rod(a, b, r * 0.34, M.steel); rod(p(0.02), p(0.3), r * 0.6, M.dark); rod(p(0.62), p(1), r * 0.55, M.shade);
    for (const t of [0.14, 0.62]) { rod(p(t), p(t + 0.05), r * 1.1, collar, 10); }
    for (let i = 0; i < 7; i++) rod(p(0.21 + i * 0.058), p(0.236 + i * 0.058), r, M.black, 16);
  };
  /** Frame of box section through [z, x (outer side), y low, y high, width]… on side s. */
  const beam = (stations, material, s = 1, options = {}) => K.skin(stations.map(([z, x, y0, y1, w = 0.16]) => [[(x - w) * s, y0, z], [x * s, y0, z], [x * s, y1, z], [(x - w) * s, y1, z]]), material, { crease: 15, ...options });
  /** Bucket seat facing +Z, `lean` radians back, seated at (x, y, z). */
  const seat = (x, y, z, { lean = 0.38, k = 1, pad = M.trim, shell = M.dark, parent } = {}) => {
    const g = at(parent, x, y, z), o = { parent: g }; g.scale.setScalar(k);
    K.box(0.66, 0.16, 0.72, 0, 0, 0.1, shell, { ...o, turn: [-0.16, 0, 0] }); K.box(0.4, 0.06, 0.62, 0, 0.11, 0.12, pad, { ...o, turn: [-0.16, 0, 0] });
    for (const s of [-1, 1]) { K.box(0.11, 0.2, 0.68, s * 0.28, 0.08, 0.1, shell, { ...o, turn: [-0.16, 0, 0] }); }
    const b = at(g, 0, 0.02, -0.22, [-lean, 0, 0]), q = { parent: b };
    K.box(0.7, 1.05, 0.14, 0, 0.55, -0.06, shell, { ...q, bevel: 0.05 }); for (const y of [0.24, 0.5, 0.76]) K.box(0.42, 0.22, 0.05, 0, y, 0.03, pad, { ...q });
    for (const s of [-1, 1]) K.box(0.12, 0.8, 0.2, s * 0.32, 0.5, 0.02, shell, { ...q }); K.box(0.36, 0.26, 0.14, 0, 1.2, -0.04, shell, { ...q, bevel: 0.04 }); K.box(0.26, 0.16, 0.03, 0, 1.2, 0.04, pad, q);
  };
  /** One track link, half width w: the app repeats it along the path given in the model's .json (web/tracks.js). */
  const link = (w, pitch, t = 0.1, { z = 20, web = M.tyre, pad = M.shade } = {}) => {
    const g = at(null, 0, 0.5, z, [0, 0, 0], 'Link'), o = { parent: g };
    K.box(w * 2, t * 0.5, pitch * 0.8, 0, -t * 0.55, 0, M.black, o); for (const s of [-1, 1]) {
      const X = s * w * 0.49, a = w * 0.37, b = pitch * 0.36, c = Math.min(a, b) * 0.35, ring = (k, y) => [[-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c]].map(([x, v]) => [X + x * k, y, v * k]);
      K.skin([ring(1, -t * 0.5), ring(1, t * 0.25), ring(0.86, t * 0.42)], pad, { parent: g, crease: 15 }); K.box(a * 1.2, t * 0.1, b * 0.24, X, t * 0.44, 0, M.black, o);
      K.box(w * 0.11, t * 0.9, pitch * 0.6, s * w * 0.95, -t * 0.2, 0, web, o); K.cylinder(t * 0.34, w * 0.2, s * w * 0.95, -t * 0.2, pitch * 0.5, web, 'x', { parent: g, segments: 8 });
    }
    K.box(w * 0.16, t * 0.8, pitch * 0.55, 0, -t * 0.15, 0, web, o); K.box(w * 0.12, t * 1.5, pitch * 0.4, 0, -t * 1.3, 0, web, o);
    return g;
  };
  /** Road wheel of a track, turning group. */
  const roadWheel = (name, x, y, z, r, w, { rim = M.dark, tyre = M.black, holes = 6 } = {}) => {
    const g = at(null, x, y, z, [0, 0, 0], name), o = { parent: g, segments: 28, crease: 30 };
    for (const s of [-1, 1]) { turned([[r * 0.8, s * w], [r, s * w], [r, s * w * 0.25], [r * 0.8, s * w * 0.25], [r * 0.8, s * w]], 0, 0, 0, tyre, 'x', o); turned([[0, s * w * 1.05], [r * 0.22, s * w * 1.05], [r * 0.28, s * w * 0.8], [r * 0.62, s * w * 0.62], [r * 0.8, s * w * 0.98], [r * 0.82, s * w * 0.3], [0, s * w * 0.3]], 0, 0, 0, rim, 'x', o);
      for (let i = 0; i < holes; i++) { const a = (i / holes) * PI * 2; K.cylinder(r * 0.1, 0.03, s * w * 0.72, r * 0.5 * cos(a), r * 0.5 * sin(a), M.black, 'x', { parent: g, segments: 10 }); } }
    return g;
  };
  return { at, turned, faces, scaleWheel, hub, rod, shock, beam, seat, link, roadWheel };
}

/**
 * Camouflage: a seamless texture of soft blotches, `colors` from the most common to the rarest. Laid with boxMap,
 * scaled down by `spread` in the bake's uv.
 */
export function camouflage(THREE, colors, { size = 512, cells = 7, seed = 11 } = {}) {
  let q = seed; const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  const field = (n) => { const v = Array.from({ length: n * n }, rnd); return (x, y) => { const X = x * n, Y = y * n, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b), g = (k, l) => v[((l + n) % n) * n + ((k + n) % n)]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w; }; };
  const layers = colors.slice(1).map(() => [field(cells), field(cells * 2), field(cells * 4)]);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const g = canvas.getContext('2d'), image = g.createImageData(size, size), rgb = colors.map((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let c = rgb[0]; layers.forEach(([a, b, d], k) => { const X = x / size, Y = y / size; if (a(X, Y) * 0.68 + b(X, Y) * 0.24 + d(X, Y) * 0.08 > 0.56) c = rgb[k + 1]; });
    const i = (y * size + x) * 4; image.data[i] = c[0]; image.data[i + 1] = c[1]; image.data[i + 2] = c[2]; image.data[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  const map = new THREE.CanvasTexture(canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
