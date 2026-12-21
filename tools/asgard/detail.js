// Shape helpers for detailed hand-made ships: curved shells with rounded edges, rounded lofts,
// chamfered boxes, then a bake step (ambient occlusion in vertex colours, meshes merged by material,
// compact attributes). kit.js has the simpler helpers of the low-poly models.
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X).

const EPS = 1e-9;
const area2 = (p) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Piecewise linear function through [[x, y]…], any order. */
export function curve(points) {
  const p = [...points].sort((a, b) => a[0] - b[0]);
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) {
      if (x <= p[i][0]) return p[i - 1][1] + ((x - p[i - 1][0]) / (p[i][0] - p[i - 1][0])) * (p[i][1] - p[i - 1][1]);
    }
    return p.at(-1)[1];
  };
}

/** Polygon with its corners rounded; a point may carry its own radius: [x, y, r]. */
export function rounded(points, radius = 0.2, steps = 3) {
  const out = [];
  points.forEach((p, i) => {
    const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length];
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const r = Math.min(p[2] ?? radius, da * 0.45, db * 0.45);
    if (r < 1e-3) { out.push([p[0], p[1]]); return; }
    const s = [p[0] + ((a[0] - p[0]) * r) / da, p[1] + ((a[1] - p[1]) * r) / da];
    const e = [p[0] + ((b[0] - p[0]) * r) / db, p[1] + ((b[1] - p[1]) * r) / db];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, u = 1 - t;
      out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]);
    }
  });
  return out;
}

const subdivided = (points, step) => points.flatMap((p, i) => {
  const q = points[(i + 1) % points.length];
  const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
  return Array.from({ length: n }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
});

/** Counter-clockwise polygon moved inward by d. */
function inset(points, d) {
  const n = points.length;
  return points.map((p, i) => {
    const a = points[(i + n - 1) % n], b = points[(i + 1) % n];
    let e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]];
    const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2];
    const m = [n1[0] + n2[0], n1[1] + n2[1]];
    const k = d / Math.max(0.35, (m[0] * m[0] + m[1] * m[1]) / 2);
    return [p[0] + m[0] * k, p[1] + m[1] * k];
  });
}

function clipHalf(points, axis, limit, keepBelow) {
  const out = [];
  const inside = (p) => (keepBelow ? p[axis] <= limit + EPS : p[axis] >= limit - EPS);
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    const pi = inside(p), qi = inside(q);
    if (pi) out.push(p);
    if (pi !== qi) {
      const t = (limit - p[axis]) / (q[axis] - p[axis]);
      const c = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      c[axis] = limit;
      out.push(c);
    }
  });
  return out;
}

/** THREE-bound helpers. Every one returns a mesh added to `parent` (default: root). */
export function detailKit(THREE, root) {
  const V = (a) => new THREE.Vector3(...a);

  /** Triangle soup → mesh; normals are smoothed where faces meet at less than `crease` degrees. */
  const soup = (tris, material, name, parent = root, crease = 38) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3));
    const m = new THREE.Mesh(g, material);
    m.userData.crease = crease;
    if (name) m.name = name;
    parent.add(m);
    return m;
  };

  /**
   * Plate seen from above with curved faces: outline of [x, z] points, top(x, z) and bottom(x, z)
   * heights, edges rounded by `round`.
   */
  const shell = (outline, top, bottom, material, { name, parent, cell = 0.5, round = 0.15, crease } = {}) => {
    const T = typeof top === 'function' ? top : () => top;
    const B = typeof bottom === 'function' ? bottom : () => bottom;
    let line = subdivided(outline, cell);
    if (area2(line) < 0) line.reverse();
    const tris = [];
    const steps = round > 0.08 ? 3 : round > 0 ? 1 : 0;
    // Rounded rim: rings from the wall to the inset faces.
    const ringsTop = [], ringsBottom = [];
    for (let k = 0; k <= steps; k++) {
      const a = steps ? (k / steps) * (Math.PI / 2) : 0;
      const d = steps ? round * (1 - Math.cos(a)) : 0, drop = steps ? round * (1 - Math.sin(a)) : 0;
      const l = d ? inset(line, d) : line;
      ringsTop.push(l.map(([x, z]) => {
        const t = T(x, z), b = B(x, z);
        return [x, t - Math.min(drop, (t - b) * 0.45), z];
      }));
      ringsBottom.push(l.map(([x, z]) => {
        const t = T(x, z), b = B(x, z);
        return [x, b + Math.min(drop, (t - b) * 0.45), z];
      }));
    }
    // In (x, z), counter-clockwise seen with z up means clockwise seen from +Y.
    const strip = (lo, hi) => {
      for (let i = 0; i < lo.length; i++) {
        const j = (i + 1) % lo.length;
        tris.push([lo[i], hi[i], hi[j]], [lo[i], hi[j], lo[j]]);
      }
    };
    strip(ringsBottom[0], ringsTop[0]);
    for (let k = 0; k < steps; k++) {
      strip(ringsTop[k], ringsTop[k + 1]);
      strip(ringsBottom[k + 1], ringsBottom[k]);
    }
    // Faces: the inset outline cut by a grid, so they follow the curves.
    const flat = ringsTop.at(-1).map(([x, , z]) => [x, z]);
    const xs = flat.map((p) => p[0]), zs = flat.map((p) => p[1]);
    const x0 = Math.floor(Math.min(...xs) / cell), x1 = Math.ceil(Math.max(...xs) / cell);
    const z0 = Math.floor(Math.min(...zs) / cell), z1 = Math.ceil(Math.max(...zs) / cell);
    for (let i = x0; i < x1; i++) {
      const column = clipHalf(clipHalf(flat, 0, i * cell, false), 0, (i + 1) * cell, true);
      if (column.length < 3) continue;
      for (let j = z0; j < z1; j++) {
        const piece = clipHalf(clipHalf(column, 1, j * cell, false), 1, (j + 1) * cell, true)
          .filter((p, k, all) => { const q = all[(k + 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
        if (piece.length < 3 || Math.abs(area2(piece)) < 1e-6) continue;
        const points = piece.map((p) => new THREE.Vector2(p[0], p[1]));
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(points, [])) {
          let p = piece[a], q = piece[b], r = piece[c];
          if ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) < 0) [q, r] = [r, q];
          tris.push([[p[0], T(...p), p[1]], [r[0], T(...r), r[1]], [q[0], T(...q), q[1]]]);
          tris.push([[p[0], B(...p), p[1]], [q[0], B(...q), q[1]], [r[0], B(...r), r[1]]]);
        }
      }
    }
    return soup(tris, material, name, parent, crease);
  };

  /** Skin through rings of [x, y, z] points (same count each), closed at both ends. */
  const skin = (rings, material, { name, parent, crease, caps = [true, true] } = {}) => {
    const n = rings[0].length;
    const mid = (r) => r.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]);
    const tris = [];
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        const [a, b, c, d] = [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]];
        tris.push([a, b, c], [a, c, d]);
      }
    }
    for (const [r, first] of [[rings[0], true], [rings.at(-1), false]]) {
      if (!caps[first ? 0 : 1]) continue;
      const m = mid(r);
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        tris.push(first ? [m, r[k], r[j]] : [m, r[j], r[k]]);
      }
    }
    // Outward faces whatever the order of the points: the enclosed volume must be positive.
    const volume = tris.reduce((s, [a, b, c]) => s + a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]), 0);
    if (volume < 0) for (const t of tris) t.reverse();
    return soup(tris, material, name, parent, crease);
  };

  /** Sections seen from the front: [{z, p: [[x, y, r?]…]}], corners rounded. */
  const loft = (sections, material, { radius = 0.2, steps = 3, ...options } = {}) =>
    skin(sections.map(({ z, p }) => rounded(p, radius, steps).map(([x, y]) => [x, y, z])), material, options);

  /** Chamfered box centred on (x, y, z). `turn`: Euler angles. */
  const box = (w, h, l, x, y, z, material, { parent, name, bevel = 0.04, turn } = {}) => {
    // Small parts keep plain corners: the chamfer would not be seen.
    if (Math.max(w, h, l) < 0.45 || Math.min(w, h, l) < 0.09) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), material);
      m.userData.crease = 20;
      if (name) m.name = name;
      m.position.set(x, y, z);
      if (turn) m.rotation.set(...turn);
      (parent ?? root).add(m);
      return m;
    }
    const b = Math.min(bevel, w * 0.3, h * 0.3, l * 0.3);
    const ring = (d, zz) => {
      const X = w / 2 - d, Y = h / 2 - d;
      return [[X - b, -Y], [X, -Y + b], [X, Y - b], [X - b, Y], [-X + b, Y], [-X, Y - b], [-X, -Y + b], [-X + b, -Y]].map(([a, c]) => [a, c, zz]);
    };
    const m = skin([ring(b, l / 2), ring(0, l / 2 - b), ring(0, -l / 2 + b), ring(b, -l / 2)], material, { parent, name, crease: 20 });
    m.position.set(x, y, z);
    if (turn) m.rotation.set(...turn);
    return m;
  };

  /** Polygon seen from the side ([z, y]), extruded across x from x0 to x1, chamfered. */
  const slab = (points, x0, x1, material, { bevel = 0.05, radius = 0, ...options } = {}) => {
    let p = radius ? rounded(points, radius) : points.map((q) => [q[0], q[1]]);
    if (area2(p) < 0) p = [...p].reverse();
    const b = Math.min(bevel, Math.abs(x1 - x0) / 3);
    const at = (d, x) => (d ? inset(p, d) : p).map(([z, y]) => [x, y, z]);
    return flatCaps([at(b, x0), at(0, x0 + b), at(0, x1 - b), at(b, x1)], 0, material, options);
  };
  /** Polygon seen from the front ([x, y]), extruded along z from z0 to z1, chamfered. */
  const prism = (points, z0, z1, material, { bevel = 0.05, radius = 0, ...options } = {}) => {
    let p = radius ? rounded(points, radius) : points.map((q) => [q[0], q[1]]);
    if (area2(p) < 0) p = [...p].reverse();
    const b = Math.min(bevel, Math.abs(z1 - z0) / 3);
    const at = (d, z) => (d ? inset(p, d) : p).map(([x, y]) => [x, y, z]);
    return flatCaps([at(b, z0), at(0, z0 + b), at(0, z1 - b), at(b, z1)], 2, material, options);
  };
  /** Skin whose ends are flat polygons across `axis`, concave ones included. */
  const flatCaps = (rings, axis, material, { name, parent, crease = 25 } = {}) => {
    const tris = [];
    const n = rings[0].length;
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        tris.push([rings[i][j], rings[i][k], rings[i + 1][k]], [rings[i][j], rings[i + 1][k], rings[i + 1][j]]);
      }
    }
    const [u, v] = [0, 1, 2].filter((a) => a !== axis);
    for (const [r, last] of [[rings[0], false], [rings.at(-1), true]]) {
      const pts = r.map((p) => new THREE.Vector2(p[u], p[v]));
      const ccw = THREE.ShapeUtils.area(pts) > 0;
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) {
        const t = [r[a], r[b], r[c]];
        // Same turn as the ring at the last end, the other way at the first one.
        const e = (t[1][u] - t[0][u]) * (t[2][v] - t[0][v]) - (t[1][v] - t[0][v]) * (t[2][u] - t[0][u]);
        if ((e > 0) !== (ccw === last)) t.reverse();
        tris.push(t);
      }
    }
    const volume = tris.reduce((s, [a, b, c]) => s + a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]), 0);
    if (volume < 0) for (const t of tris) t.reverse();
    return soup(tris, material, name, parent, crease);
  };

  /** Turned part: [[radius, height]…] around `axis`, centred on (x, y, z). */
  const lathe = (profile, x, y, z, material, axis = 'y', { parent = root, name, segments = 24, crease = 38 } = {}) => {
    const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments).toNonIndexed();
    const m = new THREE.Mesh(g, material);
    m.userData.crease = crease;
    if (name) m.name = name;
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    if (axis === 'x') m.rotation.z = -Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const cylinder = (r, length, x, y, z, material, axis = 'z', options = {}) => {
    const b = Math.min(options.bevel ?? 0.03, r * 0.3, length * 0.3), h = length / 2;
    return lathe([[0, -h], [r - b, -h], [r, -h + b], [r, h - b], [r - b, h], [0, h]], x, y, z, material, axis, { segments: 16, ...options });
  };
  /** Bar from a to b, rectangular section w × h. */
  const bar = (a, b, w, h, material, options = {}) => {
    const from = V(a), to = V(b);
    const m = box(w, h, from.distanceTo(to), 0, 0, 0, material, { bevel: 0.025, ...options });
    m.position.copy(from).add(to).multiplyScalar(0.5);
    const z = to.clone().sub(from).normalize();
    const x = new THREE.Vector3().crossVectors(Math.abs(z.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), z).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return m;
  };
  const group = (name, x, y, z, parent = root) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  return { soup, shell, skin, loft, box, slab, prism, lathe, cylinder, bar, group };
}

/**
 * Finishes a model: smooth normals, UVs, ambient occlusion baked in the vertex colours, one mesh per
 * material and moving group, compact attributes.
 * - moving: names of the groups that must stay separate nodes.
 * - uv(material, [x, y, z], [nx, ny, nz]) → [u, v], in the ship's axes at rest.
 * - share: {group: twin}: a group with the same shape as its twin reuses its meshes.
 * - keep: (x, y, z) → true where hidden faces must stay (a room behind a door).
 * - noShadow: names of materials that cast no occlusion (glass, lights).
 */
export function bake(THREE, root, { moving = [], uv, maxEdge = 1.2, share = {}, keep = () => false, directions = 160, resolution = 700, noShadow = [], strength = 0.85 }) {
  root.updateMatrixWorld(true);
  const parts = new Map(); // owner|material → {owner, material, tris: [[p, p, p, crease]]}
  const ownerOf = (o) => { for (let p = o; p; p = p.parent) if (moving.includes(p.name)) return p; return root; };
  root.traverse((o) => {
    if (!o.isMesh) return;
    const owner = ownerOf(o), key = `${owner.name}|${o.material.name}`;
    if (!parts.has(key)) parts.set(key, { owner, material: o.material, pos: [], normal: [] });
    const part = parts.get(key);
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const src = g.attributes.position;
    const v = new THREE.Vector3();
    const flip = o.matrixWorld.determinant() < 0;
    let tris = [];
    for (let i = 0; i < src.count; i += 3) {
      const t = [0, 1, 2].map((k) => v.fromBufferAttribute(src, i + k).applyMatrix4(o.matrixWorld).toArray());
      if (flip) t.reverse();
      const cross = new THREE.Vector3().crossVectors(new THREE.Vector3(...t[1]).sub(new THREE.Vector3(...t[0])), new THREE.Vector3(...t[2]).sub(new THREE.Vector3(...t[0])));
      if (cross.length() > 1e-7) tris.push(t);
    }
    // Normals first (on the real shape), then the long edges are cut so the occlusion has points to live on.
    const cos = Math.cos(((o.userData.crease ?? 38) * Math.PI) / 180);
    const faces = tris.map(([a, b, c]) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...n);
      return { n: n.map((x) => x / l), l };
    });
    const at = new Map();
    const id = (p) => `${Math.round(p[0] * 2000)},${Math.round(p[1] * 2000)},${Math.round(p[2] * 2000)}`;
    tris.forEach((t, i) => t.forEach((p) => { const k = id(p); if (!at.has(k)) at.set(k, []); at.get(k).push(i); }));
    const work = tris.map((t, i) => [t, t.map((p) => {
      const s = [0, 0, 0], f = faces[i];
      for (const j of at.get(id(p))) {
        const g2 = faces[j];
        if (f.n[0] * g2.n[0] + f.n[1] * g2.n[1] + f.n[2] * g2.n[2] < cos) continue;
        for (let k = 0; k < 3; k++) s[k] += g2.n[k] * g2.l;
      }
      const l = Math.hypot(...s) || 1;
      return s.map((x) => x / l);
    })]);
    while (work.length) {
      const [t, n] = work.pop();
      const e = [0, 1, 2].map((k) => Math.hypot(...[0, 1, 2].map((c) => t[k][c] - t[(k + 1) % 3][c])));
      const k = e.indexOf(Math.max(...e));
      if (e[k] > (o.userData.maxEdge ?? maxEdge)) {
        const a = k, b = (k + 1) % 3, c = (k + 2) % 3;
        const m = t[a].map((x, i) => (x + t[b][i]) / 2);
        let nm = n[a].map((x, i) => x + n[b][i]);
        const l = Math.hypot(...nm) || 1;
        nm = nm.map((x) => x / l);
        work.push([[t[a], m, t[c]], [n[a], nm, n[c]]], [[m, t[b], t[c]], [nm, n[b], n[c]]]);
      } else {
        for (let i = 0; i < 3; i++) { part.pos.push(...t[i]); part.normal.push(...n[i]); }
      }
    }
  });

  // Weld identical corners.
  const list = [...parts.values()];
  for (const part of list) {
    const map = new Map();
    part.index = [];
    const pos = [], normal = [], uvs = [];
    for (let i = 0; i < part.pos.length; i += 3) {
      const p = part.pos.slice(i, i + 3), n = part.normal.slice(i, i + 3);
      const t0 = i - (i % 9);
      // One projection per triangle, from its mean normal.
      const mean = [0, 1, 2].map((k) => part.normal[t0 + k] + part.normal[t0 + 3 + k] + part.normal[t0 + 6 + k]);
      const t = uv(part.material, p, mean);
      const key = `${p.map((x) => Math.round(x * 1500))}|${n.map((x) => Math.round(x * 60))}|${t.map((x) => Math.round(x * 2000))}`;
      let at = map.get(key);
      if (at === undefined) {
        at = pos.length / 3;
        map.set(key, at);
        pos.push(...p); normal.push(...n); uvs.push(...t);
      }
      part.index.push(at);
    }
    Object.assign(part, { pos, normal, uvs });
  }

  // Ambient occlusion: depth maps of the ship from many directions; a point is lit from a direction
  // when nothing stands in front of it.
  let radius = 0;
  const centre = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3()).toArray();
  for (const { pos } of list) for (let i = 0; i < pos.length; i += 3) radius = Math.max(radius, Math.hypot(pos[i] - centre[0], pos[i + 1] - centre[1], pos[i + 2] - centre[2]));
  for (const part of list) { part.light = new Float32Array(part.pos.length / 3); part.weight = new Float32Array(part.pos.length / 3); }
  // Fixed faces nothing can see are dropped: four points of each are watched for that.
  for (const part of list) {
    if (part.owner !== root || noShadow.includes(part.material.name)) continue;
    const { pos, index } = part;
    part.spots = new Float32Array(index.length * 4);
    part.seen = new Uint8Array(index.length / 3);
    for (let t = 0; t < index.length; t += 3) {
      const c = [0, 1, 2].map((k) => (pos[index[t] * 3 + k] + pos[index[t + 1] * 3 + k] + pos[index[t + 2] * 3 + k]) / 3);
      for (let q = 0; q < 4; q++) for (let k = 0; k < 3; k++) part.spots[t * 4 + q * 3 + k] = (q < 3 ? c[k] * 0.35 + pos[index[t + q] * 3 + k] * 0.65 : c[k]) - centre[k];
      if (keep(c[0], c[1], c[2])) part.seen[t / 3] = 1;
    }
  }
  const depth = new Float32Array(resolution * resolution);
  const scale = resolution / (2 * radius + 1);
  for (let d = 0; d < directions; d++) {
    const y = 1 - (2 * (d + 0.5)) / directions, r = Math.sqrt(1 - y * y), a = d * Math.PI * (3 - Math.sqrt(5));
    const D = [Math.cos(a) * r, y, Math.sin(a) * r];
    const U = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let R = [U[1] * D[2] - U[2] * D[1], U[2] * D[0] - U[0] * D[2], U[0] * D[1] - U[1] * D[0]];
    const rl = Math.hypot(...R); R = R.map((x) => x / rl);
    const W = [D[1] * R[2] - D[2] * R[1], D[2] * R[0] - D[0] * R[2], D[0] * R[1] - D[1] * R[0]];
    depth.fill(-1e9);
    for (const part of list) {
      const { pos, index } = part, n = pos.length / 3;
      const s = (part.screen ??= new Float32Array(n * 3));
      for (let i = 0; i < n; i++) {
        const x = pos[i * 3] - centre[0], yy = pos[i * 3 + 1] - centre[1], z = pos[i * 3 + 2] - centre[2];
        s[i * 3] = (x * R[0] + yy * R[1] + z * R[2]) * scale + resolution / 2;
        s[i * 3 + 1] = (x * W[0] + yy * W[1] + z * W[2]) * scale + resolution / 2;
        s[i * 3 + 2] = x * D[0] + yy * D[1] + z * D[2];
      }
      if (noShadow.includes(part.material.name)) continue;
      for (let i = 0; i < index.length; i += 3) {
        const [A, B, C] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
        const ax = s[A], ay = s[A + 1], bx = s[B], by = s[B + 1], cx = s[C], cy = s[C + 1];
        const det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(det) < 1e-9) continue;
        const px0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), px1 = Math.min(resolution - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
        const py0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), py1 = Math.min(resolution - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
        for (let py = py0; py <= py1; py++) {
          for (let px = px0; px <= px1; px++) {
            const x = px + 0.5 - ax, yy = py + 0.5 - ay;
            const v = (x * (cy - ay) - yy * (cx - ax)) / det, w = ((bx - ax) * yy - (by - ay) * x) / det;
            if (v < 0 || w < 0 || v + w > 1) continue;
            const z = s[A + 2] + v * (s[B + 2] - s[A + 2]) + w * (s[C + 2] - s[A + 2]);
            if (z > depth[py * resolution + px]) depth[py * resolution + px] = z;
          }
        }
      }
    }
    const push = 0.09; // off the surface, metres
    for (const { spots, seen } of list) {
      if (!spots) continue;
      for (let t = 0; t < seen.length; t++) {
        for (let q = t * 12; !seen[t] && q < t * 12 + 12; q += 3) {
          const x = spots[q], yy = spots[q + 1], z = spots[q + 2];
          const px = Math.floor((x * R[0] + yy * R[1] + z * R[2]) * scale + resolution / 2), py = Math.floor((x * W[0] + yy * W[1] + z * W[2]) * scale + resolution / 2);
          if (depth[py * resolution + px] - (x * D[0] + yy * D[1] + z * D[2]) < 0.12) seen[t] = 1;
        }
      }
    }
    for (const { normal, screen: s, light, weight } of list) {
      for (let i = 0; i < light.length; i++) {
        const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
        const c = nx * D[0] + ny * D[1] + nz * D[2];
        if (c <= 0.05) continue;
        const px = Math.floor(s[i * 3] + (nx * R[0] + ny * R[1] + nz * R[2]) * push * scale);
        const py = Math.floor(s[i * 3 + 1] + (nx * W[0] + ny * W[1] + nz * W[2]) * push * scale);
        weight[i] += c;
        if (px < 0 || py < 0 || px >= resolution || py >= resolution) { light[i] += c; continue; }
        const above = depth[py * resolution + px] - (s[i * 3 + 2] + push * c);
        // Far walls block less than near ones: keeps wide recesses readable.
        light[i] += above < 0.12 ? c : c * clamp((above - 3) / 14, 0, 0.75);
      }
    }
  }

  let dropped = 0;
  for (const part of list) {
    if (!part.seen) continue;
    const { pos, normal, uvs, light, weight, index, seen } = part;
    const map = new Map(), next = { pos: [], normal: [], uvs: [], light: [], weight: [], index: [] };
    for (let t = 0; t < index.length; t++) {
      if (!seen[Math.floor(t / 3)]) { dropped += 1 / 3; continue; }
      const i = index[t];
      if (!map.has(i)) {
        map.set(i, next.light.length);
        next.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        next.normal.push(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]);
        next.uvs.push(uvs[i * 2], uvs[i * 2 + 1]);
        next.light.push(light[i]);
        next.weight.push(weight[i]);
      }
      next.index.push(map.get(i));
    }
    Object.assign(part, next);
  }
  console.log(`faces cachées retirées : ${Math.round(dropped)}`);

  // Rebuild: one mesh per part, in its owner's axes, positions on 16 bits.
  const doomed = [];
  root.traverse((o) => { if (o.isMesh) doomed.push(o); });
  for (const m of doomed) m.removeFromParent();
  const empty = [];
  root.traverse((o) => { if (o !== root && !moving.includes(o.name) && !o.children.length) empty.push(o); });
  for (const o of empty) o.removeFromParent();
  let vertices = 0, triangles = 0;
  const done = new Map();
  for (const { owner, material, pos, normal, uvs, index, light, weight } of list) {
    if (share[owner.name]) continue;
    const inverse = owner.matrixWorld.clone().invert();
    const turn = new THREE.Matrix3().getNormalMatrix(inverse);
    const n = pos.length / 3, v = new THREE.Vector3();
    const local = new Float32Array(n * 3), nrm = new Int8Array(n * 3), col = new Uint8Array(n * 4);
    let reach = 0;
    for (let i = 0; i < n; i++) {
      v.fromArray(pos, i * 3).applyMatrix4(inverse).toArray(local, i * 3);
      reach = Math.max(reach, Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
      v.fromArray(normal, i * 3).applyMatrix3(turn).normalize();
      nrm.set([v.x * 127, v.y * 127, v.z * 127].map(Math.round), i * 3);
      const open = weight[i] ? light[i] / weight[i] : 1;
      const c = Math.round(255 * (1 - strength + strength * Math.pow(open, 1.15)));
      col.set([c, c, c, 255], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Int16BufferAttribute(Array.from(local, (x) => Math.round((x / reach) * 32767)), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
    if (material.map) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setIndex(n < 65535 ? new THREE.Uint16BufferAttribute(index, 1) : new THREE.Uint32BufferAttribute(index, 1));
    const m = new THREE.Mesh(g, material);
    material.vertexColors = true;
    m.name = `${owner === root ? 'Hull' : owner.name}_${material.name}`;
    m.scale.setScalar(reach / 32767);
    owner.add(m);
    done.set(m.name, m);
    vertices += n; triangles += index.length / 3;
  }
  for (const { owner, material } of list) {
    const twin = share[owner.name] && done.get(`${share[owner.name]}_${material.name}`);
    if (!twin) continue;
    const m = new THREE.Mesh(twin.geometry, material);
    m.name = `${owner.name}_${material.name}`;
    m.scale.copy(twin.scale);
    owner.add(m);
  }
  for (const [name, m] of done) if (m.geometry.index.count > 24000) console.log(`  ${name} : ${m.geometry.index.count / 3}`);
  console.log(`modèle : ${triangles} triangles, ${vertices} sommets, ${list.length} pièces`);
  return root;
}
