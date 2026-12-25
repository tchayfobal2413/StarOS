// Original RSI Constellation Andromeda, modelled by hand from public reference views (above, below,
// side, front, rear and landed, on the Star Citizen Wiki). No game asset is used: shapes, markings and
// textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 62 × 26.5 × 15 m.
// Named nodes for the app: "Ramp" (the belly cargo floor, hinged at its aft edge: turning +X lowers
// its front end) and "Gear_*" (two legs under each low engine pod; folded = as stored, turning +90°
// about X deploys them). Materials named "EngineGlow" light up with engine power.
//
// The other Mk IV versions come from the same hull: the Aquila (round bubble bridge), the Taurus (freighter:
// no fighter, no launch rails, a tractor turret), the Phoenix and the Phoenix Emerald (raised roof with a
// skylight, tall flank windows), each in its own paint.

import { detailKit, bake } from '../asgard/detail.js';

/** Deterministic random numbers, so the model is the same at every export. */
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** Hull plating, TILE × TILE metres: panels with cut corners, seams, rivets, small vents. White: the material tints it. */
const TILE = 11;
function plating(THREE) {
  const size = 1024, px = size / TILE;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const rnd = random(23);
  g.fillStyle = '#f4f4f4';
  g.fillRect(0, 0, size, size);
  const cells = [];
  const split = (x, y, w, h, depth) => {
    const wide = w > 2.3 * px, tall = h > 1.7 * px;
    if (depth > 5 || (!wide && !tall) || (depth > 2 && rnd() < 0.2)) { cells.push([x, y, w, h]); return; }
    const t = 0.3 + 0.4 * rnd();
    if (wide && (!tall || w > h * 1.2)) { const c = Math.round(w * t); split(x, y, c, h, depth + 1); split(x + c, y, w - c, h, depth + 1); }
    else { const c = Math.round(h * t); split(x, y, w, c, depth + 1); split(x, y + c, w, h - c, depth + 1); }
  };
  split(0, 0, size, size, 0);
  for (const [x, y, w, h] of cells) {
    const tone = 232 + Math.floor(rnd() * 23);
    g.fillStyle = `rgb(${tone},${tone},${tone})`;
    g.fillRect(x, y, w, h);
    if (rnd() < 0.3) {
      const wear = g.createLinearGradient(x, 0, x + w, 0);
      wear.addColorStop(0, 'rgba(50,48,46,0.10)');
      wear.addColorStop(1, 'rgba(50,48,46,0)');
      g.fillStyle = wear;
      g.fillRect(x, y, w, h);
    }
  }
  g.lineWidth = 2.2;
  g.strokeStyle = 'rgba(22,24,28,0.62)';
  for (const [x, y, w, h] of cells) g.strokeRect(x, y, w, h);
  for (const [x, y, w, h] of cells) {
    const k = rnd();
    g.strokeStyle = 'rgba(22,24,28,0.5)';
    g.lineWidth = 1.5;
    if (k < 0.3 && w > 110 && h > 70) { // a seam with a jog
      const m = x + w * (0.35 + rnd() * 0.3), j = 14 + rnd() * 20;
      g.beginPath(); g.moveTo(m, y); g.lineTo(m, y + h * 0.4); g.lineTo(m + j, y + h * 0.4 + j); g.lineTo(m + j, y + h); g.stroke();
    } else if (k < 0.5 && w > 90 && h > 60) { // an access plate with cut corners
      const a = x + w * 0.2, b = y + h * 0.24, c = w * 0.5, d = h * 0.5, q = 10;
      g.beginPath(); g.moveTo(a + q, b); g.lineTo(a + c, b); g.lineTo(a + c, b + d - q); g.lineTo(a + c - q, b + d); g.lineTo(a, b + d); g.lineTo(a, b + q); g.closePath(); g.stroke();
    } else if (k < 0.62 && w > 60) {
      g.fillStyle = 'rgba(26,28,32,0.75)';
      for (let i = 0; i < 4; i++) g.fillRect(x + w * 0.3 + i * 7, y + h * 0.35, 3, 15);
    } else if (k < 0.7) {
      g.fillStyle = 'rgba(26,28,32,0.7)';
      g.fillRect(x + w * 0.4, y + h * 0.5, 22, 5);
    }
    g.fillStyle = 'rgba(20,22,26,0.42)';
    for (const [cx, cy] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) { g.beginPath(); g.arc(cx, cy, 1.7, 0, 7); g.fill(); }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Stroke letters on a 4 × 6 grid, origin at the lower left. */
const FONT = {
  0: ['00', '40', '46', '06', '00'], 1: ['15', '26', '20'], 2: ['06', '46', '43', '03', '00', '40'],
  4: ['06', '02', '42', null, '35', '30'], 5: ['46', '06', '03', '43', '40', '00'], 8: ['00', '40', '46', '06', '00', null, '03', '43'],
  A: ['00', '26', '40', null, '12', '32'], C: ['46', '06', '00', '40'], E: ['46', '06', '00', '40', null, '03', '33'],
  I: ['20', '26'], K: ['00', '06', null, '46', '03', '40'], L: ['06', '00', '40'], M: ['00', '06', '23', '46', '40'],
  N: ['00', '06', '40', '46'], O: ['00', '40', '46', '06', '00'], S: ['46', '06', '03', '43', '40', '00'], T: ['06', '46', null, '26', '20'],
};

/** Paints shared by the Constellations; `look` replaces some colours. */
export function hullPaint(THREE, look = {}) {
  const skinMap = plating(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.5, ...extra });
  return {
    hull: mat('Hull', look.hull ?? 0x64686c, { map: skinMap, metalness: 0.35, roughness: 0.42 }),
    shade: mat('HullShade', look.shade ?? 0x50555c, { map: skinMap, metalness: 0.4, roughness: 0.45 }),
    dark: mat('Dark', look.dark ?? 0x34363a, { map: skinMap, metalness: 0.5, roughness: 0.55 }),
    black: mat('Black', 0x17181b, { metalness: 0.4, roughness: 0.65 }),
    steel: mat('Steel', 0xa3a7ab, { metalness: 0.85, roughness: 0.34 }),
    trim: mat('Trim', look.trim ?? 0x2c4f9e, { metalness: 0.25, roughness: 0.42 }),
    amber: mat('Amber', 0xb5562a, { roughness: 0.6 }),
    seat: mat('Seat', 0x2a2e35, { roughness: 0.8 }),
    glass: mat('Glass', 0x1a3550, { metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.4 }),
    screen: mat('Screen', 0x0f8f9c, { emissive: 0x12b4c8, emissiveIntensity: 1.1 }),
    display: mat('Display', 0x0a3a44, { emissive: 0x0f7f92, emissiveIntensity: 0.6 }),
    duct: mat('Duct', 0x072a30, { emissive: 0x0b5a66, emissiveIntensity: 0.45 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xe4f1ff, emissiveIntensity: 1.5 }),
    glow: mat('EngineGlow', 0x1a6cff, { emissive: 0x0f6cff, emissiveIntensity: 1.7 }),
    navRed: mat('NavRed', 0xc01414, { emissive: 0xff1010, emissiveIntensity: 1.1 }),
    navGreen: mat('NavGreen', 0x0fa034, { emissive: 0x10ff40, emissiveIntensity: 1.0 }),
  };
}

/** Shapes the Constellations are made of: faceted bodies and the plates, stripes, hatches and nozzles that follow them. */
export function hullKit(THREE, root, M) {
  const kit = detailKit(THREE, root);
  const { skin, slab, prism, lathe, cylinder, group } = kit;
  /** Chamfered box; thin parts keep plain corners, their chamfer would not be seen. */
  const box = (w, h, l, x, y, z, material, options = {}) => {
    if (Math.min(w, h, l) >= 0.22) return kit.box(w, h, l, x, y, z, material, options);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), material);
    m.userData.crease = 20;
    m.position.set(x, y, z);
    if (options.turn) m.rotation.set(...options.turn);
    if (options.name) m.name = options.name;
    (options.parent ?? root).add(m);
    return m;
  };
  /** Bar from a to b, section w × h. */
  const bar = (a, b, w, h, material, options = {}) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const m = box(w, h, from.distanceTo(to), 0, 0, 0, material, { bevel: 0.025, ...options });
    m.position.copy(from).add(to).multiplyScalar(0.5);
    const z = to.clone().sub(from).normalize();
    const x = new THREE.Vector3().crossVectors(Math.abs(z.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), z).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return m;
  };
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');
  const rnd = random(5);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  // MARK: - Shape helpers

  /**
   * Faceted body through sections [z | [z, slope], [x, y, r?]…]; `slope` tilts the section: z + slope·|x|.
   * sym: the points are the port half, from the top down, mirrored. s: side. v: −1 turns it upside down.
   * Returns at(i, z, u): the point on facet i (between points i and i + 1), u from 0 to 1.
   */
  const body = (material, sections, { sym = false, s = 1, v = 1, radius = 0.07, steps = 2, ...options } = {}) => {
    const secs = sections.map(([z, ...p]) => ({ z: Array.isArray(z) ? z[0] : z, k: Array.isArray(z) ? z[1] : 0, p }));
    const rings = secs.map(({ z, k, p }) => {
      let q = p.map(([x, y, r]) => [x, y * v, r ?? radius]);
      q = sym ? [...q, ...[...q].reverse().map(([x, y, r]) => [-x, y, r])] : q.map(([x, y, r]) => [x * s, y, r]);
      return roundRing(q, steps).map(([x, y]) => [x, y, z + k * Math.abs(x)]);
    });
    // Long stretches are cut, so twisted facets keep the shape at() gives.
    const cuts = [secs[0].z], fine = [rings[0]];
    for (let n = 0; n + 1 < secs.length; n++) {
      const parts = Math.max(1, Math.ceil((secs[n].z - secs[n + 1].z) / 2.4));
      for (let k = 1; k <= parts; k++) {
        const t = k / parts;
        cuts.push(secs[n].z + (secs[n + 1].z - secs[n].z) * t);
        fine.push(rings[n].map((p, j) => mix(p, rings[n + 1][j], t)));
      }
    }
    skin(fine, material, { crease: 20, ...options });
    const at = (i, z, u, sd = s) => {
      let n = 0;
      while (n < secs.length - 2 && z < secs[n + 1].z) n++;
      const a = secs[n], b = secs[n + 1];
      const t = (z - a.z) / (b.z - a.z);
      const on = (q) => { const [x, y] = mix(q.p[i], q.p[(i + 1) % q.p.length], u); return [x, y * v, q.z + q.k * x]; };
      const [x, y, zz] = mix(on(a), on(b), t);
      return [x * sd, y, zz];
    };
    const middle = (z) => { // of the port half, to know which way is out
      let n = 0;
      while (n < secs.length - 2 && z < secs[n + 1].z) n++;
      const p = secs[n].p.concat(secs[n + 1].p);
      return [p.reduce((q, c) => q + c[0], 0) / p.length, (p.reduce((q, c) => q + c[1], 0) / p.length) * v];
    };
    return { at, middle, cuts };
  };
  /** Corners cut by `steps` chords, the same number of points for every ring. */
  const roundRing = (points, steps) => points.flatMap((p, i) => {
    const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length];
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]) || 1e-6, db = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1e-6;
    const r = Math.min(p[2], da * 0.4, db * 0.4);
    return Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps, u = 1 - t;
      return [0, 1].map((c) => u * u * (p[c] + ((a[c] - p[c]) * r) / da) + 2 * u * t * p[c] + t * t * (p[c] + ((b[c] - p[c]) * r) / db));
    });
  });
  const sub = (a, b) => a.map((q, i) => q - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((q) => q / l); };
  const mean = (p) => p.reduce((m, q) => m.map((c, i) => c + q[i] / p.length), [0, 0, 0]);
  /** Plate standing `h` proud of a flat polygon of 3D points, toward `out` (a rough direction). */
  const raise = (points, out, h, material, { bevel = 0.03, base = 0.04, ...options } = {}) => {
    let n = [0, 0, 0];
    const c = mean(points);
    points.forEach((p, i) => { n = n.map((q, k) => q + cross(sub(p, c), sub(points[(i + 1) % points.length], c))[k]); });
    n = unit(n);
    if (dot(n, out) < 0) n = n.map((q) => -q);
    const b = Math.min(bevel, h * 0.7);
    const ring = (d, k) => points.map((p) => { const t = sub(c, p), l = Math.hypot(...t) || 1; return p.map((q, i) => q + n[i] * d + (t[i] / l) * k); });
    return skin(b > 0.012 ? [ring(-base, 0), ring(h - b, 0), ring(h, b * 1.4)] : [ring(-base, 0), ring(h, 0)], material, { crease: 15, caps: [false, true], ...options });
  };
  /** Plate that follows facet i of a body: polygon of [z, u], `h` proud. */
  const patch = (b, i, polygon, h, material, { s = 1, bevel = 0.03 } = {}) => {
    const zc = polygon.reduce((q, p) => q + p[0], 0) / polygon.length, uc = polygon.reduce((q, p) => q + p[1], 0) / polygon.length;
    const m = b.middle(zc);
    const normal = (z, u) => {
      const n = unit(cross(sub(b.at(i, z - 0.25, u, s), b.at(i, z + 0.25, u, s)), sub(b.at(i, z, 1, s), b.at(i, z, 0, s))));
      const p = b.at(i, z, u, s);
      return n[0] * (p[0] - m[0] * s) + n[1] * (p[1] - m[1]) < 0 ? n.map((q) => -q) : n;
    };
    const lift = ([z, u], d) => { const p = b.at(i, z, u, s), n = normal(z, u); return p.map((q, k) => q + n[k] * d); };
    const wide = Math.hypot(...sub(b.at(i, zc, 1, s), b.at(i, zc, 0, s))) || 1;
    const top = polygon.map(([z, u]) => [z - Math.sign(z - zc) * Math.min(bevel, Math.abs(z - zc) * 0.3), u - Math.sign(u - uc) * Math.min(bevel / wide, Math.abs(u - uc) * 0.3)]);
    const inner = b.cuts.filter((z) => polygon.some((p) => p[0] > z + 0.02) && polygon.some((p) => p[0] < z - 0.02));
    const tris = [], out = normal(zc, uc);
    const face = (p, q, w, dir) => tris.push(dot(cross(sub(q, p), sub(w, p)), dir) < 0 ? [p, w, q] : [p, q, w]);
    // Walls, cut where the body bends.
    const centre = b.at(i, zc, uc, s);
    polygon.forEach((p, k) => {
      const q = polygon[(k + 1) % polygon.length], tp = top[k], tq = top[(k + 1) % polygon.length];
      const ts = [0, ...inner.filter((z) => (z - p[0]) * (z - q[0]) < -1e-4).map((z) => (z - p[0]) / (q[0] - p[0])).sort((x, y) => x - y), 1];
      for (let n = 0; n + 1 < ts.length; n++) {
        const [a0, a1, c0, c1] = [lift(mix(p, q, ts[n]), -0.03), lift(mix(p, q, ts[n + 1]), -0.03), lift(mix(tp, tq, ts[n]), h), lift(mix(tp, tq, ts[n + 1]), h)];
        const dir = sub(mean([a0, a1]), centre);
        face(a0, a1, c1, dir); face(a0, c1, c0, dir);
      }
    });
    // Top, one piece per stretch.
    const clip = (pts, z, above) => pts.flatMap((p, k) => {
      const q = pts[(k + 1) % pts.length], pi = above ? p[0] >= z : p[0] <= z, qi = above ? q[0] >= z : q[0] <= z;
      return [...(pi ? [p] : []), ...(pi !== qi ? [mix(p, q, (z - p[0]) / (q[0] - p[0]))] : [])];
    });
    const edges = [Infinity, ...inner, -Infinity];
    for (let n = 0; n + 1 < edges.length; n++) {
      let piece = top;
      if (edges[n] < Infinity) piece = clip(piece, edges[n], false);
      if (edges[n + 1] > -Infinity) piece = clip(piece, edges[n + 1], true);
      if (piece.length < 3) continue;
      const pts = piece.map((p) => lift(p, h));
      for (const [x, y, w] of THREE.ShapeUtils.triangulateShape(piece.map((p) => new THREE.Vector2(...p)), [])) face(pts[x], pts[y], pts[w], out);
    }
    return kit.soup(tris, material, undefined, root, 15);
  };
  const rect = (z0, z1, u0, u1, cut = 0) => (cut
    ? [[z0 - cut, u0], [z1, u0], [z1, u1 - 0.12], [z1 + cut, u1], [z0, u1], [z0, u0 + 0.12]]
    : [[z0, u0], [z1, u0], [z1, u1], [z0, u1]]);
  /** Stripe along points [z, u] of a facet. */
  const stripe = (b, i, points, w, material, { s = 1, h = 0.03 } = {}) => {
    const m = b.middle(points[0][0]);
    // Bend with the body where a stretch crosses one of its sections.
    points = points.flatMap((p, k) => {
      const q = points[k + 1];
      if (!q) return [p];
      const ts = b.cuts.map((z) => (z - p[0]) / (q[0] - p[0] || 1e9)).filter((e) => e > 0.02 && e < 0.98).sort((x, y) => x - y);
      return [p, ...ts.map((e) => mix(p, q, e))];
    });
    for (let k = 0; k + 1 < points.length; k++) ribbon(b.at(i, ...points[k], s), b.at(i, ...points[k + 1], s), m[0] * s, m[1], w, h, material);
  };
  const ribbon = (p, q, mx, my, w, h, material, parent) => {
    const d = unit(sub(q, p)), c = mean([p, q]);
    let out = [c[0] - mx, c[1] - my, 0];
    out = unit(sub(out, d.map((e) => e * dot(out, d))));
    const t = cross(d, out).map((e) => (e * w) / 2);
    raise([sub(p, t), sub(q, t), q.map((e, k) => e + t[k]), p.map((e, k) => e + t[k])], out, h, material, { base: 0.03, parent });
  };
  /** Dark louvred opening on a facet. */
  const vent = (b, i, z0, z1, u0, u1, n, s = 1, material = M.black) => {
    patch(b, i, rect(z0, z1, u0, u1), 0.025, material, { s });
    for (let k = 0; k < n; k++) {
      const u = u0 + ((k + 0.5) / n) * (u1 - u0);
      stripe(b, i, [[z0 - 0.06, u], [z1 + 0.06, u]], 0.06, M.dark, { s, h: 0.07 });
    }
  };
  /** Ribs across a facet, from [z, u] a to b. */
  const louvres = (b, i, a, c, width, n, s = 1) => {
    const [dz, du] = [c[0] - a[0], c[1] - a[1]];
    const p = b.at(i, a[0], a[1], s), q = b.at(i, c[0], c[1], s), m = b.middle(a[0]);
    ribbon(p, q, m[0] * s, m[1], width, 0.03, M.black);
    for (let k = 0; k < n; k++) {
      const f = b.at(i, a[0] + (dz * (k + 0.5)) / n, a[1] + (du * (k + 0.5)) / n, s);
      ribbon([f[0], f[1], f[2] + width * 0.45], [f[0], f[1], f[2] - width * 0.45], m[0] * s, m[1], 0.07, 0.07, M.steel);
    }
  };
  /** Loose raised plating over part of a facet: z from z0 down to z1. */
  const plates = (b, i, z0, z1, { s = 1, rows = [0.04, 0.5, 0.96], step = 1.7, chance = 0.6, material = M.hull } = {}) => {
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let z = z0; z > z1 + 0.5;) {
        const l = Math.min(step * (0.6 + rnd() * 0.9), z - z1);
        if (l > 0.4 && rnd() < chance) patch(b, i, rect(z - 0.04, z - l + 0.04, rows[r] + 0.015, rows[r + 1] - 0.015, rnd() < 0.5 && l > 0.9 ? 0.18 : 0), 0.028, material, { s, bevel: 0.02 });
        z -= l;
      }
    }
  };
  /** Text on a plane: origin, unit vectors along the text and up, size in metres. */
  const write = (text, o, along, up, size, material = M.black) => {
    const out = unit(cross(along, up)), k = size / 6;
    [...text].forEach((ch, n) => {
      let last = null;
      for (const c of FONT[ch] ?? []) {
        const p = c && o.map((q, i) => q + along[i] * (Number(c[0]) + n * 5.6) * k + up[i] * Number(c[1]) * k);
        if (p && last) {
          const d = unit(sub(p, last)), t = cross(d, out).map((e) => e * k * 0.42), e = d.map((q) => q * k * 0.4);
          raise([sub(sub(last, t), e), p.map((q, i) => q - t[i] + e[i]), p.map((q, i) => q + t[i] + e[i]), last.map((q, i) => q + t[i] - e[i])], out, 0.012, material, { base: 0 });
        }
        last = p;
      }
    });
  };
  /** Group whose local +Y points along `out` and local Z along the ship. */
  const mount = (x, y, z, out, parent) => {
    const g = group('', x, y, z, parent);
    g.rotation.z = Math.atan2(-out[0], out[1]);
    return g;
  };
  /** Pair of manoeuvring thrusters in a cut-cornered well. */
  const twin = (x, y, z, out, k = 1, parent) => {
    const g = mount(x, y, z, out, parent);
    const oct = (w, l, c) => [[-w + c, -l], [w - c, -l], [w, -l + c], [w, l - c], [w - c, l], [-w + c, l], [-w, l - c], [-w, -l + c]];
    const lid = (w, l, c, h, m) => skin([oct(w, l, c).map(([a, b]) => [a, -0.05, b]), oct(w, l, c).map(([a, b]) => [a, h, b])], m, { parent: g, crease: 15 });
    lid(0.5 * k, 1.75 * k, 0.4 * k, 0.05, M.steel);
    lid(0.42 * k, 1.62 * k, 0.36 * k, 0.07, M.black);
    for (const e of [-0.72, 0.72]) {
      cylinder(0.23 * k, 1.1 * k, 0, 0.12 * k, e * k, M.dark, 'z', { parent: g, segments: 10 });
      cylinder(0.15 * k, 0.86 * k, 0, 0.24 * k, e * k, M.glow, 'z', { parent: g, segments: 8 });
      for (let i = 0; i < 5; i++) cylinder(0.26 * k, 0.05, 0, 0.14 * k, (e - 0.42 + i * 0.21) * k, M.black, 'z', { parent: g, segments: 10 });
      box(0.62 * k, 0.16 * k, 0.12 * k, 0, 0.14 * k, (e + 0.6 * Math.sign(e)) * k, M.steel, { parent: g });
    }
    return g;
  };
  /** Missile hatch, two leaves; local axes: Y out, X across. */
  const hatch = (g, z, w, l) => {
    box(w + 0.24, 0.12, l + 0.24, 0, 0.02, z, M.black, { parent: g, bevel: 0.05 });
    for (const [x, ww] of [[-w * 0.235, w * 0.46], [w * 0.265, w * 0.42]]) {
      box(ww, 0.16, l, x, 0.08, z, M.hull, { parent: g, bevel: 0.07 });
      box(ww * 0.72, 0.05, l * 0.62, x, 0.17, z, M.shade, { parent: g });
    }
    box(0.1, 0.1, l, w * 0.02, 0.1, z, M.dark, { parent: g });
    for (const e of [-0.36, 0.36]) {
      box(w * 0.2, 0.05, 0.1, w * 0.12, 0.18, z + e * l, M.amber, { parent: g });
      for (const x of [-0.5, 0.5]) box(0.2, 0.16, 0.16, x * w, 0.08, z + e * l * 0.8, M.steel, { parent: g });
    }
  };
  /** Big gun on its gimbal: up = 1 on a deck, −1 hanging. */
  const turret = (x, y, z, up, name) => {
    const g = group(name, x, y, z);
    if (up < 0) g.rotation.z = Math.PI;
    lathe([[0.42, -0.1], [0.42, 0.14], [0.3, 0.2], [0.3, 0.46], [0.2, 0.5], [0.2, 0.8], [0, 0.8]], 0, 0, 0, M.dark, 'y', { parent: g, segments: 16 });
    both((e) => slab([[0.35, 0.72], [-0.3, 0.72], [-0.5, 1.4], [0.15, 1.4]], e * 0.2 - 0.05, e * 0.2 + 0.05, M.black, { parent: g }));
    for (const e of [-0.3, 0.3]) { cylinder(0.13, 1.5, e, 1.38, 0.35, M.dark, 'z', { parent: g, segments: 8 }); box(0.1, 0.34, 0.9, e * 1.1, 1.62, -0.25, M.shade, { parent: g, bevel: 0.03 }); }
    box(0.24, 0.16, 1.5, 0, 1.86, 1.5, M.dark, { parent: g, bevel: 0.05 });
    box(0.36, 0.5, 2.0, 0, 1.4, 0.2, M.dark, { parent: g, bevel: 0.08 });
    slab([[1.1, 1.5], [-0.7, 1.55], [-0.95, 1.8], [-0.7, 2.05], [0.2, 2.05], [0.45, 1.8], [1.0, 1.72]], -0.24, 0.24, M.dark, { parent: g });
    box(0.28, 0.12, 0.5, 0, 2.08, -0.3, M.steel, { parent: g });
    box(0.44, 0.18, 0.8, 0, 1.38, 0.3, M.black, { parent: g });
    both((e) => { box(0.05, 0.12, 0.5, e * 0.2, 1.5, 0.35, M.amber, { parent: g }); bar([e * 0.24, 1.2, -0.7], [e * 0.24, 1.75, -0.95], 0.06, 0.1, M.steel, { parent: g }); });
    for (const [a, b] of [[0, 1.6], [-0.15, 1.3], [0.15, 1.3]]) {
      cylinder(0.075, 3.5, a, b, 2.75, M.black, 'z', { parent: g, segments: 8 });
      cylinder(0.105, 0.5, a, b, 4.35, M.dark, 'z', { parent: g, segments: 8 });
      cylinder(0.1, 1.0, a, b, 1.7, M.steel, 'z', { parent: g, segments: 8 });
    }
    for (const z1 of [2.2, 3.1, 4.0]) prism([[-0.24, 1.22], [0.24, 1.22], [0.1, 1.7], [-0.1, 1.7]], z1, z1 + 0.09, M.dark, { parent: g, bevel: 0.01 });
    return g;
  };
  /** Exhaust facing −Z. */
  const exhaust = (x, y, z, r) => {
    const turned = (profile, m, n = 28) => { const e = lathe(profile, x, y, z, m, 'z', { segments: n }); e.rotation.x = -Math.PI / 2; return e; };
    turned([[r * 1.2, -0.2], [r * 1.2, 0.05], [r * 1.12, 0.12], [r * 0.98, 0.12], [r * 0.9, -0.12]], M.black);
    turned([[r * 0.92, -0.14], [r * 0.88, -0.04], [r * 0.68, -0.07]], M.glow);
    turned([[r * 0.68, -0.18], [r * 0.64, -0.06], [r * 0.52, -0.06], [r * 0.5, -0.2]], M.dark);
    turned([[r * 0.5, -0.2], [r * 0.46, -0.03], [r * 0.3, 0.0], [r * 0.24, -0.12]], M.glow);
    turned([[r * 0.24, -0.2], [r * 0.2, 0.06], [0, 0.1]], M.glow, 16);
    const n = r > 0.5 ? 16 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      box(r * 0.07, r * 0.22, 0.1, x + Math.cos(a) * r * 1.02, y + Math.sin(a) * r * 1.02, z - 0.1, M.dark, { turn: [0, 0, a - Math.PI / 2] });
      if (r > 0.5) box(r * 0.05, r * 0.2, 0.06, x + Math.cos(a) * r * 0.77, y + Math.sin(a) * r * 0.77, z + 0.08, M.black, { turn: [0, 0, a - Math.PI / 2] });
    }
  };
  const panel = (points, material, t = 0.05) => { const c = mean(points); raise(points, [c[0] * 0.5, c[1] + 0.2, c[2] - 25], t, material, { base: t, bevel: 0 }); };
  /** Open intake: a metal rim, dark throat and a cyan light line. Corners [x, y] at z, facing +Z. */
  const intake = (corners, z, s, depth = 1.0) => {
    const c = mean(corners.map(([x, y]) => [x, y, 0]));
    const ring = (k, zz) => corners.map(([x, y]) => [(c[0] + (x - c[0]) * k) * s, c[1] + (y - c[1]) * k, zz]);
    skin([ring(1.0, z - 0.1), ring(1.0, z + 0.03), ring(0.86, z + 0.03), ring(0.8, z - 0.1)], M.steel, { caps: [false, false], crease: 15 });
    skin([ring(0.86, z + 0.012), ring(0.86, z + 0.02)], M.black);
    skin([ring(0.8, z + 0.022), ring(0.7, z + 0.03)], M.dark, { caps: [false, false] });
    skin([ring(0.68, z + 0.022), ring(0.68, z + 0.03)], M.duct);
    skin([ring(0.46, z + 0.03), ring(0.44, z + 0.045)], M.black, { caps: [false, true] });
    for (const k of [0.3, 0.52]) { const a = ring(0.62, z + 0.05), y = c[1] + (Math.min(...corners.map((p) => p[1])) - c[1]) * k; bar([Math.min(...a.map((p) => p[0])) * 0.94 + c[0] * s * 0.06, y, z + 0.055], [Math.max(...a.map((p) => p[0])) * 0.94 + c[0] * s * 0.06, y, z + 0.055], 0.05, 0.03, M.steel); }
    const q = ring(0.66, z + 0.05);
    return { q, depth };
  };
  const grille = (corners, z, s, n) => {
    const xs = corners.map((c) => c[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), ys = corners.map((c) => c[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const c = mean(corners.map(([x, y]) => [x, y, 0]));
    const ring = (k, zz) => corners.map(([x, y]) => [(c[0] + (x - c[0]) * k) * s, c[1] + (y - c[1]) * k, zz]);
    skin([ring(1.0, z), ring(1.0, z + 0.06), ring(0.9, z + 0.06), ring(0.88, z)], M.steel, { caps: [false, false], crease: 15 });
    skin([ring(0.9, z + 0.01), ring(0.9, z + 0.02)], M.black);
    for (let i = 1; i < n; i++) box(0.05, (y1 - y0) * 0.8, 0.14, (x0 + ((x1 - x0) * i) / n) * s, (y0 + y1) / 2, z + 0.03, M.dark, { turn: [0, 0.4 * s, 0.12 * s] });
  };
  /** Exhaust plate at the back of a pod: frame, metal backing, two nozzles. */
  const stage = (corners, z, s, big, small) => {
    const c = mean(corners.map(([x, y]) => [x, y, 0]));
    const ring = (k, zz) => corners.map(([x, y]) => [(c[0] + (x - c[0]) * k) * s, c[1] + (y - c[1]) * k, zz]);
    skin([ring(1.0, z + 0.3), ring(1.0, z - 0.06), ring(0.93, z - 0.06), ring(0.9, z + 0.14)], M.steel, { caps: [false, false], crease: 15 });
    skin([ring(0.93, z + 0.14), ring(0.93, z + 0.1)], M.dark);
    skin([ring(0.86, z + 0.12), ring(0.86, z + 0.04)], M.steel);
    exhaust(big[0] * s, big[1], z - 0.2, big[2]);
    exhaust(small[0] * s, small[1], z - 0.2, small[2]);
  };
  /** Thin blade: outline of [z, a] mapped by `to` to 3D, `t` thick along x or y. */
  const blade = (points, t, material, axis = 0, options = {}) => {
    const off = (d, k) => { const c = mean(points); return points.map((p) => p.map((q, i) => q + (c[i] - q) * k + (i === axis ? d : 0))); };
    skin([off(-t / 2, 0.05), off(-t / 4, 0), off(t / 4, 0), off(t / 2, 0.05)], material, { crease: 15, ...options });
  };
  return { body, patch, rect, stripe, ribbon, vent, louvres, plates, write, mount, twin, hatch, turret, exhaust, panel, raise, sub, cross, dot, unit, mean, intake, grille, stage, blade, box, bar, both, side, mix, rnd, skin, slab, prism, lathe, cylinder, group, kit };
}

/** Texture coordinates of the plating, from a point and its normal. */
export const boxMap = (p, n) => {
  const [x, y, z] = n.map(Math.abs);
  return (y > x && y > z ? [p[2], p[0]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((q) => q / TILE);
};

/** Paint of each version. main: midship; pod: inner engine pods; edge: wing tips; floor: belly of the hold. */
const LOOKS = {
  aquila: { hull: 0x55615d, shade: 0x46514e, dark: 0x313836, trim: 0xc8481a, snub: 0xb9bab8 },
  taurus: { hull: 0x87898b, shade: 0x5d6063, dark: 0x343638, trim: 0xc9971a, main: 0x5b5e61, floor: 0x4a4d50 },
  phoenix: { hull: 0xa9a9a7, shade: 0x9a9a99, dark: 0x35363a, trim: 0x2b2c30, snub: 0xc6c6c4 },
  emerald: { hull: 0x0c5a3a, shade: 0x0a4a31, dark: 0x25292a, trim: 0xb9b7a4, pod: 0xb3b19e, edge: 0xb3b19e, floor: 0xa9a797, snub: 0xc6c6c4 },
};
const NAMES = { andromeda: 'Andromeda', aquila: 'Aquila', taurus: 'Taurus', phoenix: 'Phoenix', emerald: 'PhoenixEmerald' };

export const buildAndromeda = (THREE) => build(THREE, 'andromeda');
export const buildAquila = (THREE) => build(THREE, 'aquila');
export const buildTaurus = (THREE) => build(THREE, 'taurus');
export const buildPhoenix = (THREE) => build(THREE, 'phoenix');
export const buildPhoenixEmerald = (THREE) => build(THREE, 'emerald');

function build(THREE, version) {
  const look = LOOKS[version] ?? {};
  const luxe = version === 'phoenix' || version === 'emerald';
  const M = hullPaint(THREE, look);
  const mat = (name, color, extra) => new THREE.MeshStandardMaterial({ name, color, ...extra });
  // Regions that some versions paint apart; the others keep the common material.
  const region = (key, name, usual) => { M[key] = look[key] ? mat(name, look[key], { map: M.hull.map, metalness: 0.35, roughness: 0.42 }) : usual; };
  region('main', 'Midship', M.hull);
  region('pod', 'Pod', M.shade);
  region('edge', 'Edge', M.shade);
  region('floor', 'Floor', M.shade);
  region('snub', 'Snub', M.hull);
  M.floorEdge = look.floor ? M.shade : M.hull;
  if (luxe) M.skylight = mat('Skylight', 0x123640, { emissive: 0x0c3a44, emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.08 });

  const root = new THREE.Group();
  root.name = `RSIConstellation${NAMES[version]}`;
  const { body, patch, rect, stripe, ribbon, vent, louvres, plates, write, mount, twin, hatch, turret, exhaust, panel, raise, sub, cross, dot, unit, mean, intake, grille, stage, blade, box, bar, both, side, mix, rnd, skin, slab, prism, lathe, cylinder, group, kit } = hullKit(THREE, root, M);

  // MARK: - Bridge: the glazed cage at the nose, open inside

  // Corners of the cage, port half: roof edge, shoulder, side, chine, floor edge.
  const cage = [
    [30.72, [1.72, 0.45], [1.75, 0.43], [1.78, 0.2], [1.75, 0.0], [1.72, -0.03]],
    [28.45, [1.86, 1.0], [2.98, 0.7], [3.72, -0.14], [2.98, -1.02], [1.8, -1.28]],
    [27.1, [1.95, 1.18], [3.66, 0.9], [4.76, -0.36], [3.66, -1.56], [1.88, -1.72]],
    [25.82, [2.05, 1.24], [3.7, 0.94], [4.84, -0.36], [3.7, -1.66], [1.9, -1.76]],
    [24.0, [2.15, 1.27], [3.72, 0.96], [4.88, -0.36], [3.72, -1.7], [1.9, -1.78]],
    [23.3, [2.2, 1.27], [3.72, 0.96], [4.88, -0.36], [3.72, -1.7], [1.9, -1.78]],
  ];
  const K = (n, i, s) => [cage[n][i + 1][0] * s, cage[n][i + 1][1], cage[n][0]];
  const quad = (n, i, s) => [K(n, i, s), K(n + 1, i, s), K(n + 1, i + 1, s), K(n, i + 1, s)];
  const middleBar = (n, i, w, h, m) => bar(K(n, i, 1), K(n, i, -1), w, h, m);
  const bubble = version === 'aquila', first = bubble ? 3 : 0;
  both((s) => {
    for (let n = first; n < 5; n++) {
      for (let i = 0; i < 4; i++) {
        const window = n < 2 || ((i === 1 || i === 2) && n < 4);
        const q = quad(n, i, s);
        if (window) panel(q, M.glass, 0.012);
        else panel(q, M.dark, 0.05);
      }
      // Frame along the edges.
      for (const [i, w] of [[0, 0.34], [1, 0.28], [2, 0.3], [3, 0.3], [4, 0.34]]) bar(K(n, i, s), K(n + 1, i, s), w, i === 2 && n > 1 ? 0.3 : 0.2, i === 2 && n > 1 ? M.steel : M.dark);
    }
    for (const [n, w] of [[2, 0.22], [3, 0.26], [4, 0.3]].filter(([n]) => n >= first)) for (let i = 0; i < 4; i++) bar(K(n, i, s), K(n, i + 1, s), 0.2, w * 1.3, M.dark);
    // Inner frames, set back from the panes.
    for (const n of bubble ? [3] : [2, 3]) for (const i of [1, 2]) {
      const q = quad(n, i, s), c = mean(q);
      for (let k = 0; k < 4; k++) bar(mix(q[k], c, 0.16), mix(q[(k + 1) % 4], c, 0.16), 0.07, 0.1, M.black);
    }
    for (const z of [26.9, 25.9, 24.0].slice(bubble ? 1 : 0)) box(0.14, 0.34, 0.2, 4.95 * s, -0.36, z, M.black);
    if (bubble) return;
    // Slanted struts of the big lower side panes.
    bar(K(0, 4, s), K(2, 3, s), 0.3, 0.16, M.dark);
    bar(K(1, 0, s), K(1, 1, s), 0.14, 0.12, M.dark);
    // Blue edge line on the shoulder.
    const out = (p) => [p[0] + 0.09 * s, p[1] + 0.12, p[2]];
    bar(out(mix(K(0, 1, s), K(1, 1, s), 0.12)), out(K(1, 1, s)), 0.09, 0.16, M.trim);
    bar(out(K(1, 1, s)), out(K(2, 1, s)), 0.09, 0.16, M.trim);
    bar(out(K(2, 1, s)), out([3.7 * s, 0.94, 25.0]), 0.09, 0.16, M.trim);
    // Grab rails and joints outside.
    bar([2.05 * s, 0.42, 30.35], [4.6 * s, -0.12, 27.35], 0.05, 0.09, M.steel);
    for (const [n, i] of [[0, 0], [0, 4], [1, 0], [2, 0], [2, 1], [2, 3], [2, 4]]) { const p = K(n, i, s); box(0.3, 0.26, 0.34, ...p, M.dark, { bevel: 0.07 }); box(0.12, 0.3, 0.12, ...p, M.steel); }
    box(0.12, 0.12, 0.5, 2.05 * s, 0.32, 30.5, M.steel);
  });
  for (let n = first; n < 5; n++) {
    const roof = [K(n, 0, 1), K(n + 1, 0, 1), K(n + 1, 0, -1), K(n, 0, -1)], floor = [K(n, 4, 1), K(n + 1, 4, 1), K(n + 1, 4, -1), K(n, 4, -1)];
    panel(roof, n < 3 ? M.glass : M.dark, n < 3 ? 0.012 : 0.05);
    panel(floor, n < 1 ? M.glass : M.dark, n < 1 ? 0.012 : 0.05);
  }
  if (!bubble) {
    for (const [n, i, w] of [[0, 0, 0.16], [0, 4, 0.16], [1, 0, 0.22], [1, 4, 0.26], [2, 0, 0.22], [2, 4, 0.2]]) middleBar(n, i, w * 1.4, 0.18, M.dark);
    box(3.4, 0.42, 0.06, 0, 0.21, 30.7, M.black);
    bar([-1.6, 0.42, 30.8], [1.6, 0.42, 30.8], 0.05, 0.08, M.trim);
    bar([-1.5, 0.05, 30.76], [1.5, 0.05, 30.76], 0.06, 0.06, M.steel);
    bar([0, 1.14, 27.1], [0, 1.24, 25.8], 0.3, 0.16, M.dark);
  } else {
    // Bubble of the Aquila: a flattened dome, a: angle in plan from the nose, e: height angle.
    const soft = (q, k) => Math.sign(q) * Math.abs(q) ** k;
    const at = (a, e, k = 1) => { const c = soft(Math.cos(e), 0.62); return [4.86 * Math.sin(a) * c * k, -0.26 + 1.52 * soft(Math.sin(e), 0.9) * k, 25.8 + 5.05 * Math.cos(a) * c * k]; };
    const H = Math.PI / 2;
    const sheet = (e0, e1, n, m, k = 1) => {
      const list = [];
      for (let i = 0; i < 28; i++) for (let j = 0; j < n; j++) {
        const [a0, a1] = [-H + (i / 28) * 2 * H, -H + ((i + 1) / 28) * 2 * H], [b0, b1] = [e0 + ((e1 - e0) * j) / n, e0 + ((e1 - e0) * (j + 1)) / n];
        const [p, q, w, o] = [at(a0, b0, k), at(a1, b0, k), at(a1, b1, k), at(a0, b1, k)];
        list.push([p, q, w], [p, w, o]);
      }
      kit.soup(list, m, undefined, root, 40);
    };
    sheet(-0.95, 0.98, 14, M.glass);
    sheet(0.98, H, 6, M.dark, 1.012); sheet(-H, -0.95, 6, M.dark, 1.012);
    const run = (points, w, h, m) => points.slice(1).forEach((p, i) => bar(points[i], p, w, h, m));
    const arch = (a, w, m) => run(Array.from({ length: 13 }, (_, i) => at(a, -1.0 + (i / 12) * 2.02, 1.012)), w, 0.14, m);
    const hoop = (e, w, h, m, k = 1.012) => run(Array.from({ length: 29 }, (_, i) => at(-H + (i / 28) * 2 * H, e, k)), w, h, m);
    for (const a of [0.3, 0.98]) { arch(a, 0.2, M.dark); arch(-a, 0.2, M.dark); }
    hoop(0.98, 0.16, 0.24, M.dark); hoop(-0.95, 0.16, 0.24, M.dark);
    hoop(0.42, 0.07, 0.08, M.trim, 1.016); hoop(1.08, 0.12, 0.08, M.trim, 1.03); hoop(-1.05, 0.12, 0.08, M.trim, 1.03);
    both((s) => run([...Array.from({ length: 13 }, (_, i) => at(H * s, -1.0 + (i / 12) * 2.02, 1.0))], 0.36, 0.3, M.dark));
  }
  // Inside: deck, consoles, three seats, back wall with its door.
  box(6.6, 0.12, 4.6, 0, -1.5, 25.5, M.black);
  box(1.5, 0.3, 1.0, 0, -1.0, 28.1, M.black, { bevel: 0.08 });
  const seat = (x, y, z, turn = 0) => {
    const g = group('', x, y, z);
    g.rotation.y = turn;
    box(0.7, 0.18, 0.8, 0, 0.5, 0, M.seat, { parent: g, bevel: 0.06 });
    box(0.7, 1.1, 0.2, 0, 1.0, -0.42, M.seat, { parent: g, bevel: 0.07, turn: [-0.18, 0, 0] });
    box(0.36, 0.3, 0.16, 0, 1.65, -0.5, M.seat, { parent: g, bevel: 0.05 });
    box(0.3, 0.5, 0.4, 0, 0.2, 0, M.dark, { parent: g });
    both((e) => { box(0.14, 0.12, 0.7, e * 0.46, 0.78, 0.05, M.dark, { parent: g }); bar([e * 0.46, 0.8, 0.36], [e * 0.46, 1.05, 0.5], 0.05, 0.05, M.steel, { parent: g }); });
    return g;
  };
  seat(0, -1.4, 26.6);
  for (const x of [-0.95, 0, 0.95]) box(0.86, 0.5, 0.04, x, -0.44 - Math.abs(x) * 0.08, 27.93, M.black, { turn: [0.45, x * -0.35, 0] });
  for (const x of [-0.95, 0, 0.95]) for (const [dx, dy, w, h] of [[-0.12, 0.06, 0.44, 0.24], [0.27, 0.06, 0.18, 0.24], [0, -0.13, 0.7, 0.05]]) box(w, h, 0.04, x + dx, -0.42 - Math.abs(x) * 0.08 + dy, 27.86 + dy * 0.45, M.display, { turn: [0.45, x * -0.35, 0] });
  box(2.6, 0.18, 0.6, 0, -0.78, 27.75, M.black, { bevel: 0.06 });
  both((s) => {
    seat(2.5 * s, -1.4, 25.4, s * 0.3);
    for (const dy of [0, 0.5]) { box(0.7, 0.4, 0.04, 2.9 * s, -0.3 + dy, 26.52, M.black, { turn: [0.2, -0.4 * s, 0] }); box(0.5, 0.26, 0.04, 2.9 * s, -0.3 + dy, 26.49, M.display, { turn: [0.2, -0.4 * s, 0] }); }
    box(1.1, 0.5, 0.5, 2.9 * s, -0.95, 26.6, M.dark, { bevel: 0.1 });
    prism([[3.0 * s, -1.4], [3.9 * s, -0.5], [3.9 * s, 0.1], [2.9 * s, 0.85], [2.3 * s, 0.85], [3.3 * s, 0.0], [2.4 * s, -1.4]], 23.7, 24.0, M.steel, { bevel: 0.08 });
    box(0.08, 1.6, 0.05, 1.0 * s, -0.5, 23.66, M.lamp);
    box(0.9, 0.05, 0.1, 1.9 * s, 0.98, 25.3, M.lamp);
  });
  box(9, 2.9, 0.2, 0, -0.25, 23.4, M.black);
  box(1.7, 2.0, 0.1, 0, -0.45, 23.55, M.dark, { bevel: 0.03 });

  // MARK: - Bow: armour above and below the bridge deck, alike

  const core = body(M.dark, [
    [23.35, [2.0, 1.15], [3.6, 0.92], [4.7, -0.36], [3.6, -1.1], [2.0, -1.25]],
    [17.0, [2.0, 1.35], [3.6, 1.1], [4.3, 0.0], [3.6, -1.1], [2.0, -1.4]],
    [15.0, [1.5, 1.9], [3.2, 1.45], [3.95, 0.6], [3.3, -1.35], [1.6, -1.85]],
    [10.5, [1.2, 2.2], [3.0, 1.6], [3.9, 0.7], [3.1, -1.35], [1.3, -1.9]],
    [3.6, [1.2, 2.35], [2.6, 1.75], [3.9, 0.8], [3.8, -1.5], [2.0, -2.0]],
  ], { sym: true });
  both((v) => {
    const centre = body(M.hull, [
      [26.12, [0.5, 1.78], [1.2, 1.7], [1.5, 1.5], [1.52, 1.3]],
      [25.1, [0.6, 2.42], [1.3, 2.32], [1.76, 2.05], [1.82, 1.3]],
      [24.2, [0.62, 2.86], [1.34, 2.66], [1.84, 2.38], [1.92, 1.3]],
      [22.4, [0.62, 3.08], [1.34, 2.84], [1.84, 2.66], [1.95, 1.3]],
      [18.9, [0.62, 3.08], [1.34, 2.84], [1.84, 2.66], [1.95, 1.3]],
      [17.6, [0.6, 2.72], [1.25, 2.5], [1.75, 2.28], [1.86, 1.3]],
      [17.05, [0.5, 2.15], [0.95, 2.05], [1.2, 1.9], [1.3, 1.3]],
    ], { sym: true, v });
    // Raised crest, its cut-cornered frame and the dark slit of the stowed turret.
    skin([[0.95, 25.5, 24.9, 2.3], [1.0, 23.6, 23.6, 2.8]].map(([w, , z, y]) => [[-w, y * v, z], [w, y * v, z], [w * 0.8, (y + 0.22) * v, z], [-w * 0.8, (y + 0.22) * v, z]]).concat(
      [[1.02, 22.5, 3.0], [1.02, 19.1, 3.0], [0.7, 18.0, 2.78]].map(([w, z, y]) => [[-w, y * v, z], [w, y * v, z], [w * 0.8, (y + 0.2) * v, z], [-w * 0.8, (y + 0.2) * v, z]])), M.hull, { crease: 20 });
    const up = [0, v, 0];
    const deck = (pts, y, h, m) => raise(pts.map(([x, z]) => [x, y * v, z]), up, h, m);
    const cut = (w, a, b, c) => [[-w + c, a], [w - c, a], [w, a - c], [w, b + c], [w - c, b], [-w + c, b], [-w, b + c], [-w, a - c]];
    deck(cut(0.68, 23.3, 19.2, 0.4), 3.2, 0.04, M.shade);
    deck(cut(0.32, 22.5, 19.9, 0.2), 3.23, 0.05, M.steel);
    deck(cut(0.12, 22.3, 20.1, 0.05), 3.28, 0.02, M.black);
    both((s) => {
      patch(centre, 1, rect(24.4, 23.0, 0.7, 0.95), 0.03, M.black, { s });
      patch(centre, 1, rect(22.8, 20.4, 0.72, 0.95), 0.03, M.steel, { s });
      patch(centre, 1, rect(20.3, 18.95, 0.72, 0.95), 0.03, M.black, { s });
      for (const z of [20.9, 20.3, 19.7]) patch(centre, 1, rect(z + 0.22, z - 0.22, 0.1, 0.25), 0.02, M.black, { s });
      patch(centre, 0, [[25.6, 0.1], [24.5, 0.1], [24.5, 0.9], [25.3, 0.9]], 0.05, M.hull, { s });
      patch(centre, 1, [[18.6, 0.05], [17.8, 0.05], [17.8, 0.9], [18.6, 0.9]], 0.05, M.hull, { s });
      // Shoulders with their blue edge, the gun wells and hatches.
      const wing = body(M.hull, [
        [25.7, [1.6, 1.62], [2.2, 1.58], [2.5, 1.46], [2.6, 1.22], [1.6, 1.22]],
        [25.0, [1.7, 2.12], [2.3, 2.02], [3.52, 1.62], [3.68, 1.2], [1.7, 1.2]],
        [23.0, [1.8, 2.5], [2.3, 2.38], [3.96, 1.85], [4.12, 1.2], [1.8, 1.2]],
        [19.0, [1.8, 2.5], [2.3, 2.38], [4.46, 1.85], [4.62, 1.2], [1.8, 1.2]],
        [[17.5, -0.38], [1.4, 1.95], [2.3, 1.85], [3.5, 1.5], [3.62, 1.2], [1.4, 1.2]],
      ], { s, v });
      stripe(wing, 1, [[24.95, 0.985], [23.0, 0.985], [19.05, 0.985]], 0.1, M.trim, { s });
      patch(wing, 2, rect(24.6, 23.05, 0.05, 0.95), 0.03, M.shade, { s });
      patch(wing, 2, rect(22.95, 19.05, 0.12, 0.95), 0.04, M.shade, { s });
      stripe(wing, 1, [[18.9, 0.97], [17.7, 0.97]], 0.16, M.trim, { s });
      patch(wing, 1, [[22.9, 0.3], [19.1, 0.3], [19.1, 0.94], [22.9, 0.94]], 0.03, M.hull, { s });
      patch(wing, 1, [[20.7, 0.45], [19.35, 0.45], [19.35, 0.9], [21.1, 0.9], [21.1, 0.62]], 0.055, M.hull, { s });
      for (const u of [0.3, 0.5, 0.7]) stripe(wing, 1, [[18.6, u], [17.6, u]], 0.09, M.shade, { s });
      patch(wing, 1, [[24.8, 0.35], [23.3, 0.35], [23.3, 0.9], [24.8, 0.85]], 0.03, M.hull, { s });
      patch(wing, 0, rect(24.6, 23.2, 0.2, 0.9), 0.035, M.shade, { s });
      // Gun well: a half-round dish, a ball mount and its yoke.
      const p = wing.at(1, 21.35, 0.2, s);
      const d = mount(p[0] + 0.12 * s, p[1] + 0.02 * v, p[2], [0.28 * s, v]);
      lathe([[0.98, -0.1], [0.96, 0.06], [0.8, 0.09], [0.74, 0.02], [0.2, -0.02], [0, -0.02]], 0, 0, 0, M.hull, 'y', { parent: d, segments: 24 });
      lathe([[0.76, 0], [0.7, 0.08], [0.2, 0.1], [0, 0.1]], 0, 0, 0, M.black, 'y', { parent: d, segments: 24 });
      lathe([[0.42, 0.05], [0.4, 0.2], [0.2, 0.32], [0, 0.34]], 0, 0, 0, M.dark, 'y', { parent: d, segments: 16 });
      const inward = -s * v; // the group is turned over underneath
      box(0.2, 0.26, 2.5, inward * 0.62, 0.16, 0, M.black, { parent: d, bevel: 0.06 });
      box(0.16, 0.2, 0.9, inward * 0.48, 0.24, 0, M.dark, { parent: d, bevel: 0.05 });
      for (const e of [-0.95, 0.95]) cylinder(0.13, 0.4, inward * 0.62, 0.22, e, M.dark, 'z', { parent: d, segments: 10 });
      box(0.2, 0.05, 0.2, 0, 0.35, 0.05, M.steel, { parent: d });
      for (const z of [22.85, 19.6]) { const q = wing.at(1, z, 0.0, s); box(0.16, 0.1, 0.5, q[0], q[1] + 0.02 * v, q[2], M.black, { bevel: 0.04 }); }
      // Registration number on the shoulder.
      const a = wing.at(1, 20.9, 0.86, s), b = wing.at(1, 20.9, 0.55, s);
      const lift = 0.13 * v;
      if (s > 0) write('480', [b[0] + 0.55, wing.at(1, 20.5, 0.86, s)[1] + lift, 20.65], [0, 0, -1], unit(sub(b, a)).map((q) => q * 1), 0.34);
      else write('480', [b[0] - 0.55, wing.at(1, 20.5, 0.86, s)[1] + lift, 19.75], [0, 0, 1], unit(sub(b, a)), 0.34);
    });
    // Lip over the panes and small studs.
    bar([-1.45, 1.5 * v, 26.16], [0, 1.52 * v, 26.36], 0.05, 0.1, M.trim);
    bar([1.45, 1.5 * v, 26.16], [0, 1.52 * v, 26.36], 0.05, 0.1, M.trim);
    for (const x of [-1.2, -0.45, 0.45, 1.2]) box(0.16, 0.34, 0.2, x, 1.32 * v, 26.0, M.black);
  });

  // MARK: Second armour ring, with the round docking collar above and the square one below.
  both((v) => {
    const low = v < 0;
    const ring = body(M.hull, [
      [[17.5, -0.6], [0.6, 1.95], [1.5, 1.85], [3.5, 1.5], [3.7, 1.1]],
      [14.9, [0.6, 2.22], [1.5, 2.1], [3.6, 1.62], [3.9, 1.1]],
      [12.5, [0.6, 2.28], [1.5, 2.16], [3.6, 1.72], [4.0, 1.1]],
      [11.6, [0.6, 2.28], [1.5, 2.18], [2.9, 1.9], [3.2, 1.1]],
    ], { sym: true, v });
    both((s) => {
      stripe(ring, 1, [[17.3, 0.985], [14.95, 0.985], [12.55, 0.985], [11.7, 0.98]], 0.09, M.trim, { s });
      stripe(ring, 1, [[17.35, 0.0], [17.3, 0.9]], 0.12, M.trim, { s });
      patch(ring, 1, [[14.8, 0.18], [12.0, 0.1], [12.0, 0.75], [13.2, 0.93], [14.8, 0.93]], 0.05, M.hull, { s });
      patch(ring, 1, [[14.6, 0.24], [13.4, 0.2], [13.4, 0.66], [13.9, 0.8], [14.6, 0.6]], 0.075, M.shade, { s });
      stripe(ring, 1, [[15.2, 0.14], [14.6, 0.06], [12.3, 0.02]], 0.08, M.black, { s, h: 0.06 });
      plates(ring, 2, 14.8, 12.6, { s, rows: [0.1, 0.9] });
    });
    if (!low) {
      lathe([[1.28, 2.2], [1.28, 2.42], [1.2, 2.5], [1.06, 2.5], [1.02, 2.38], [0.98, 2.38], [0.94, 2.5], [0.24, 2.54], [0.2, 2.6], [0, 2.6]], 0, 0, 13.65, M.dark, 'y', { segments: 40 });
      for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.2; box(0.07, 0.05, 0.5, Math.sin(a) * 0.6, 2.54, 13.65 + Math.cos(a) * 0.6, i % 3 ? M.black : M.steel, { turn: [0, a, 0] }); }
      both((s) => { bar([0.98 * s, 2.32, 14.9], [1.3 * s, 2.32, 14.35], 0.14, 0.1, M.dark); bar([0.98 * s, 2.32, 12.4], [1.3 * s, 2.32, 12.95], 0.14, 0.1, M.dark); });
      box(1.4, 0.42, 1.6, 0, 2.28, 15.85, M.hull, { bevel: 0.16 });
      box(0.5, 0.08, 0.8, 0, 2.5, 15.6, M.black);
      box(0.24, 0.1, 0.24, 0, 2.52, 15.45, M.dark);
      box(0.14, 0.1, 0.36, 0, 2.5, 16.4, M.amber);
      write('MK4', [2.6, 2.02, 13.0], [0, 0, -1], unit([-1, 0.18, 0]), 0.24);
    } else {
      const oct = (w, l, c) => [[-w + c, l], [w - c, l], [w, l - c], [w, -l + c], [w - c, -l], [-w + c, -l], [-w, -l + c], [-w, l - c]].map(([x, z]) => [x, z + 13.25]);
      const lid = (o, y, h, m) => raise(o.map(([x, z]) => [x, -y, z]), [0, -1, 0], h, m);
      lid(oct(1.75, 2.0, 0.6), 2.24, 0.22, M.hull);
      lid(oct(1.5, 1.72, 0.5), 2.45, 0.42, M.black);
      lid(oct(1.36, 1.5, 0.42), 2.8, 0.14, M.steel);
      lid(oct(1.05, 1.18, 0.3), 2.92, 0.06, M.dark);
      both((s) => { for (const z of [12.2, 14.3]) box(0.5, 0.06, 0.5, 0.75 * s, -3.0, z, M.steel, { bevel: 0.02 }); box(0.7, 0.05, 0.08, 0, -3.0, 13.25 + 1.0 * s, M.amber); for (let i = 0; i < 6; i++) box(0.08, 0.3, 0.12, 1.5 * s, -2.7, 12.2 + i * 0.42, M.steel); });
    }
  });

  // MARK: Flank fairings of the bow, their open works and thrusters.
  both((s) => {
    for (const v of [1, -1]) {
      const t = v > 0 ? 1.0 : 1.75, b = v > 0 ? 0.68 : 1.18;
      const f = body(M.hull, [
        [23.7, [3.9, t], [4.7, t], [4.95, t - 0.15], [4.95, b], [3.9, b]],
        [22.5, [3.9, t], [5.6, t], [5.9, t - 0.12], [5.9, b], [3.9, b]],
        [18.9, [3.9, t], [5.75, t], [6.05, t - 0.12], [6.05, b], [3.9, b]],
        [12.0, [3.9, t], [5.2, t], [5.5, t - 0.12], [5.5, b], [3.9, b]],
        [9.3, [3.9, t - 0.1], [4.4, t - 0.1], [4.6, t - 0.2], [4.6, b], [3.9, b]],
      ], { s, v });
      twin(5.25 * s, (t + 0.02) * v, 20.95, [0, v], 0.95);
      patch(f, 0, [[18.4, 0.35], [12.6, 0.3], [12.2, 0.9], [18.4, 0.92], [18.9, 0.7]], 0.1, M.hull, { s });
      patch(f, 0, rect(17.6, 17.15, 0.55, 0.8), 0.13, M.black, { s });
      patch(f, 0, [[14.9, 0.4], [12.8, 0.36], [13.2, 0.75], [15.1, 0.8]], 0.12, M.shade, { s });
      // Pipes in the gap beside the armour.
      const q = 4.35;
      for (const [k, x] of [0, 0.14, 0.28].entries()) {
        const y = (t + 0.1) * v;
        const run = [[q + x - 0.1, y, 17.7 - k * 0.1], [q + x - 0.1, y, 16.9], [q - 0.35 + x, y, 16.2], [q - 0.35 + x, y, 14.0 + k * 0.15]].map(([a, c, d]) => [a * s, c, d]);
        for (let i = 0; i < 3; i++) bar(run[i], run[i + 1], 0.08, 0.08, k === 1 ? M.steel : M.black);
      }
      box(0.36, 0.12, 0.5, 4.35 * s, (t + 0.05) * v, 14.7, M.black);
      box(0.14, 0.05, 0.24, 4.45 * s, (t + 0.13) * v, 15.1, M.screen);
      cylinder(0.17, 0.2, 4.25 * s, (t + 0.1) * v, 16.65, M.dark, 'y', { segments: 10 });
    }
    // Open works between the two plates.
    box(1.5, 1.7, 10.0, 4.55 * s, -0.25, 17.7, M.black);
    for (let i = 0; i < 9; i++) box(0.16, 1.7, 0.16, 5.35 * s, -0.25, 22.3 - i * 1.05, M.dark, { bevel: 0.03 });
    box(0.3, 0.3, 9.0, 5.45 * s, 0.35, 17.8, M.steel, { bevel: 0.08 });
    box(0.24, 0.24, 8.6, 5.45 * s, -0.85, 17.8, M.dark, { bevel: 0.06 });
    box(0.5, 0.5, 1.6, 5.3 * s, -0.3, 21.8, M.steel, { bevel: 0.1 });
    // Truss to the wing.
    for (const z of [20.6, 18.8, 16.4, 14.2]) {
      bar([5.2 * s, 0.6, z], [6.4 * s, -0.5, z], 0.12, 0.14, M.steel);
      bar([5.2 * s, -0.95, z], [6.4 * s, 0.6, z], 0.12, 0.14, M.steel);
    }
    box(0.8, 0.24, 3.0, 5.9 * s, 0.05, 15.5, M.dark, { bevel: 0.06 });
  });

  // MARK: Missile wings beside the bow.
  both((s) => {
    const w = body(M.hull, [
      [21.8, [6.12, 0.35], [6.3, 0.35], [6.4, 0.15], [6.32, -0.05], [6.12, -0.05]],
      [20.45, [6.12, 0.98], [9.1, 0.72], [9.95, 0.42], [9.6, 0.05], [6.12, -0.85]],
      [19.4, [6.12, 1.06], [9.15, 0.8], [10.0, 0.45], [9.6, 0.02], [6.12, -0.95]],
      [16.4, [6.12, 1.06], [9.1, 0.8], [9.9, 0.42], [9.55, 0.0], [6.12, -0.95]],
      [12.0, [6.12, 0.98], [8.7, 0.72], [9.4, 0.3], [9.05, -0.12], [6.12, -0.85]],
      [9.7, [6.16, 0.84], [7.45, 0.68], [8.2, 0.2], [7.9, -0.15], [6.16, -0.7]],
      [6.05, [6.0, 0.28], [6.16, 0.28], [6.28, 0.05], [6.2, -0.2], [6.0, -0.2]],
    ], { s, name: `Wing${side(s)}` });
    for (const i of [1, 2]) for (const [a, b] of [[21.6, 20.5], [20.4, 16.45], [16.35, 12.05], [11.95, 9.75], [9.65, 6.3]]) patch(w, i, rect(a, b, 0.03, 0.97), 0.03, M.edge, { s });
    const slope = Math.atan2(0.26, 3);
    for (const v of [1, -1]) {
      const c = v > 0 ? w.at(0, 17.5, 0.5, s) : w.at(3, 17.5, 0.56, s);
      const g = group('', c[0], c[1], 0);
      g.rotation.z = v > 0 ? -slope * s : Math.PI + Math.atan2(0.95, 3.45) * s;
      box(3.0, 0.1, 5.3, 0, 0.0, 17.5, M.dark, { parent: g, bevel: 0.03 });
      hatch(g, 18.75, 2.5, 2.1);
      hatch(g, 16.25, 2.5, 2.1);
      for (const e of [-1.38, 1.38]) for (const z of [19.6, 17.9, 17.1, 15.4]) box(0.24, 0.16, 0.44, e, 0.08, z, M.steel, { parent: g, bevel: 0.04 });
      for (let i = 0; i < 7; i++) box(0.1, 0.12, 0.2, 0.9 - i * 0.3, 0.05, 14.75, M.black, { parent: g });
    }
    patch(w, 0, [[13.6, 0.05], [10.0, 0.05], [10.0, 0.5], [11.6, 0.8], [13.6, 0.85]], 0.05, M.hull, { s });
    patch(w, 0, [[9.5, 0.1], [7.4, 0.1], [7.4, 0.8], [9.5, 0.75]], 0.04, M.hull, { s });
    patch(w, 3, [[13.8, 0.1], [9.9, 0.2], [9.9, 0.7], [13.8, 0.85]], 0.05, M.hull, { s });
    patch(w, 3, [[12.6, 0.72], [8.4, 0.72], [8.4, 0.9], [12.2, 0.92]], 0.03, M.black, { s });
    // Lamps in the leading edge, thrusters on the tip.
    const l0 = [9.1 * s, 0.32, 20.86], l1 = [9.72 * s, 0.4, 20.63];
    bar(l0, l1, 0.16, 0.24, M.black); bar([9.0 * s, 0.3, 20.98], [9.7 * s, 0.37, 20.72], 0.04, 0.07, M.screen); bar([9.3 * s, 0.42, 20.87], [9.76 * s, 0.48, 20.68], 0.04, 0.05, M.screen);
    bar([7.0 * s, 0.12, 21.57], [8.6 * s, 0.24, 20.99], 0.05, 0.12, M.black);
    twin(9.95 * s, 0.38, 17.95, [1, 0.25].map((q, i) => (i ? q : q * s)), 0.85);
    box(0.1, 0.12, 0.3, 9.0 * s, 0.35, 11.0, s > 0 ? M.navRed : M.navGreen);
  });

  // MARK: Third ring: the escape-pod hatches, and the spine channel between them.
  both((v) => {
    const k = v > 0 ? 0 : -0.25;
    both((s) => {
      const p = body(M.hull, [
        [11.35, [1.1, 2.15 + k], [2.3, 1.95 + k], [3.0, 1.6 + k], [3.25, 0.95], [1.1, 0.95]],
        [9.9, [1.12, 2.55 + k], [2.9, 2.32 + k], [3.7, 1.75 + k], [3.98, 0.95], [1.12, 0.95]],
        [6.2, [1.12, 2.6 + k], [2.9, 2.35 + k], [3.7, 1.75 + k], [3.98, 0.95], [1.12, 0.95]],
        [5.1, [1.12, 2.62 + k], [2.7, 2.35 + k], [3.3, 1.8 + k], [3.6, 0.95], [1.12, 0.95]],
        [4.2, [1.12, 2.55 + k], [1.7, 2.4 + k], [2.1, 1.95 + k], [2.4, 0.95], [1.12, 0.95]],
      ], { s, v });
      for (const i of [0, 1]) stripe(p, i, [[9.78, 0.02], [9.78, 0.98]], 0.18, M.trim, { s });
      for (const i of [0, 1]) stripe(p, i, [[6.2, 0.02], [6.2, 0.98]], 0.12, M.trim, { s });
      stripe(p, 1, [[5.6, 0.95], [5.1, 0.95], [4.4, 0.95]], 0.12, M.trim, { s });
      patch(p, 0, rect(9.6, 6.35, 0.12, 1.0), 0.03, M.black, { s });
      patch(p, 1, rect(9.6, 6.35, 0.0, 0.85), 0.03, M.black, { s });
      patch(p, 0, rect(9.42, 6.5, 0.2, 0.98, 0.15), 0.12, M.hull, { s });
      patch(p, 1, [[9.42, 0.05], [6.5, 0.05], [6.7, 0.7], [9.2, 0.7]], 0.12, M.hull, { s });
      patch(p, 0, rect(9.0, 7.9, 0.35, 0.8), 0.15, M.shade, { s });
      patch(p, 0, rect(7.6, 6.9, 0.35, 0.8, 0.12), 0.15, M.shade, { s });
      patch(p, 0, rect(7.1, 6.95, 0.45, 0.7), 0.17, M.black, { s });
      for (const z of [8.8, 7.9, 7.0]) { const q = p.at(1, z, 0.4, s); box(0.1, 0.24, 0.5, q[0] + 0.1 * s, q[1] + 0.09 * v, q[2], M.shade, { bevel: 0.03 }); }
      patch(p, 0, rect(9.3, 6.6, 0.03, 0.09), 0.05, M.amber, { s });
      patch(p, 0, rect(5.9, 5.0, 0.1, 0.8, 0.1), 0.05, M.hull, { s });
      patch(p, 0, [[11.0, 0.1], [10.1, 0.1], [10.1, 0.9], [11.0, 0.8]], 0.04, M.hull, { s });
      const a = p.at(0, 8.2, 0.82, s);
      if (v > 0) write(s > 0 ? '202' : '201', [a[0] - 0.0, a[1] + 0.155, 8 + 0.35 * s], [0, 0, -s], unit([-s, 0.13, 0]), 0.3);
      // Flank below the hatch.
      if (v > 0) {
        const f = body(M.hull, [
          [11.4, [3.4, 0.9], [3.9, 0.8], [4.05, 0.4], [4.05, -1.0], [3.5, -1.3]],
          [6.6, [3.4, 0.9], [4.0, 0.85], [4.2, 0.4], [4.2, -1.0], [3.6, -1.4]],
        ], { s });
        plates(f, 2, 11.2, 6.7, { s, rows: [0.05, 0.45, 0.95], chance: 0.8 });
        bar([4.15 * s, 0.75, 11.2], [4.4 * s, 0.75, 6.8], 0.3, 0.14, M.dark);
      }
    });
    const spine = body(M.hull, [
      [12.2, [0.45, 2.45], [0.78, 2.3], [0.9, 1.9]],
      [10.8, [0.5, 2.7], [0.85, 2.5], [0.95, 1.9]],
      [4.6, [0.55, 2.85], [0.9, 2.65], [1.0, 1.9]],
      [2.9, [0.4, 2.85], [0.7, 2.65], [0.8, 1.9]],
    ], { sym: true, v: v > 0 ? 1 : 0.86 * v });
    if (v > 0) {
      const ch = [[0.3, 11.0], [0.52, 10.2], [0.52, 4.6], [0.26, 3.2], [-0.26, 3.2], [-0.52, 4.6], [-0.52, 10.2], [-0.3, 11.0]];
      raise(ch.map(([x, z]) => [x * 1.12, 2.73 + (10.8 - z) * 0.024, z]), [0, 1, 0], 0.05, M.trim, { bevel: 0 });
      raise(ch.map(([x, z]) => [x, 2.75 + (10.8 - z) * 0.024, z]), [0, 1, 0], 0.05, M.black, { bevel: 0 });
      both((s) => { bar([0.42 * s, 2.86, 10.0], [0.42 * s, 2.98, 4.7], 0.16, 0.1, M.hull); box(0.2, 0.06, 2.5, 0.42 * s, 2.96, 6.6, M.dark); });
      for (const [z, m, l] of [[10.1, M.dark, 1.2], [8.6, M.steel, 1.0], [5.0, M.dark, 0.9], [4.0, M.steel, 0.7]]) box(0.5, 0.16, l, 0, 2.84 + (10.8 - z) * 0.024, z, m, { bevel: 0.05 });
      box(0.16, 0.14, 3.0, 0, 2.92, 6.6, M.steel);
      cylinder(0.12, 0.16, 0.05, 3.0, 7.9, M.black, 'y', { segments: 10 });
      // Whip antenna.
      bar([0.1, 2.95, 4.9], [0.1, 3.5, 4.0], 0.1, 0.1, M.steel); bar([0.1, 3.5, 4.0], [0.1, 4.45, 2.5], 0.035, 0.035, M.steel);
    } else {
      box(0.36, 0.1, 1.0, 0, -2.42, 7.6, M.black); box(0.8, 0.12, 1.9, 0, -2.4, 7.6, M.shade, { bevel: 0.05 }); box(1.4, 0.4, 2.6, 0, -2.3, 5.1, M.dark, { bevel: 0.1 });
      box(0.14, 0.06, 0.4, 0, -2.42, 9.7, M.amber);
    }
  });

  // MARK: - Main body: under the raised roof of the Phoenix, its bays and ridge are left out

  const main = body(M.main, [
    [7.0, [0.9, 0.95], [2.4, 0.92], [3.9, 0.85], [4.42, 0.5], [4.42, -0.72], [4.0, -0.95]],
    [5.0, [1.0, 1.95], [2.9, 1.75], [4.55, 1.05], [5.0, 0.72], [5.0, -1.2], [4.6, -1.5]],
    [2.0, [1.2, 3.18], [3.42, 2.24], [5.0, 1.5], [5.42, 1.05], [5.42, -1.3], [5.1, -1.58]],
    [-4.7, [1.25, 3.2], [3.5, 2.24], [5.1, 1.55], [5.52, 1.1], [5.52, -1.3], [5.2, -1.58]],
    [-9.0, [1.25, 3.05], [3.45, 2.3], [4.6, 1.8], [5.05, 1.3], [5.1, -1.3], [4.8, -1.58]],
    [-14.0, [1.25, 2.7], [3.3, 2.2], [4.3, 1.75], [4.7, 1.2], [4.7, -1.1], [4.4, -1.5]],
  ], { sym: true });
  const ridge = body(M.main, [
    [3.2, [0.5, 2.75], [0.9, 2.6], [1.1, 2.2]],
    [1.6, [0.7, 3.3], [1.05, 3.2], [1.3, 2.8]],
    [1.0, [0.72, 3.58], [1.02, 3.4], [1.3, 2.9]],
    [-0.7, [0.72, 3.62], [1.02, 3.42], [1.3, 2.9]],
    [-1.3, [0.78, 3.84], [1.06, 3.6], [1.3, 2.9]],
    [-4.7, [0.78, 3.86], [1.06, 3.6], [1.3, 2.9]],
    [-6.0, [0.74, 3.72], [1.04, 3.5], [1.3, 2.9]],
    [-13.1, [0.7, 3.12], [0.98, 2.95], [1.2, 2.5]],
  ], { sym: true });
  if (luxe) {
    // Raised roof: skylight between dark coamings, light seams along the shoulders.
    const roof = body(M.main, [
      [5.2, [0.9, 2.25], [2.6, 1.95], [4.3, 1.2], [4.8, 0.7]],
      [2.9, [1.75, 4.12], [3.3, 3.62], [4.85, 2.05], [5.55, 1.1]],
      [-10.6, [1.75, 4.12], [3.3, 3.62], [4.85, 2.05], [5.55, 1.1]],
      [-14.4, [1.3, 2.72], [2.7, 2.42], [4.1, 1.85], [4.8, 1.1]],
    ], { sym: true, radius: 0.12 });
    raise([[-1.6, 3.0], [1.6, 3.0], [1.6, -10.8], [-1.6, -10.8]].map(([x, z]) => [x, z < -10.6 ? 4.05 : 4.12, z]), [0, 1, 0], 0.05, M.dark);
    raise([[-1.34, 2.7], [1.34, 2.7], [1.34, -10.4], [-1.34, -10.4]].map(([x, z]) => [x, 4.17, z]), [0, 1, 0], 0.04, M.skylight);
    for (const z of [-0.6, -3.8, -7.1]) box(2.8, 0.1, 0.22, 0, 4.22, z, M.dark, { bevel: 0.02 });
    box(3.0, 0.16, 0.3, 0, 4.2, 2.85, M.steel, { bevel: 0.04 });
    both((s) => {
      box(0.16, 0.16, 13.4, 1.5 * s, 4.2, -3.9, M.dark, { bevel: 0.04 });
      patch(roof, 1, [[2.5, 0.12], [-10.2, 0.12], [-10.2, 0.8], [1.6, 0.8], [2.5, 0.55]], 0.06, M.main, { s });
      stripe(roof, 1, [[2.2, 0.88], [-10.2, 0.88]], 0.14, M.trim, { s });
      stripe(roof, 0, [[2.7, 0.5], [-10.4, 0.5]], 0.09, M.trim, { s });
      stripe(roof, 2, [[3.4, 0.5], [2.4, 0.42], [-10.4, 0.42], [-13.2, 0.42]], 0.16, M.dark, { s });
      stripe(roof, 1, [[5.0, 0.9], [3.0, 0.95]], 0.14, M.trim, { s });
      for (const [z, l] of [[-0.4, 1.8], [-5.6, 2.6]]) stripe(roof, 1, [[z, 0.45], [z - l, 0.45]], 0.1, M.steel, { s, h: 0.09 });
      patch(roof, 0, rect(-11.0, -13.8, 0.15, 0.9), 0.05, M.dark, { s });
    });
  }
  if (!luxe) {
    box(1.9, 0.12, 0.55, 0, 3.6, -0.42, M.black);
    box(1.0, 0.1, 0.5, 0, 3.66, -0.42, M.dark);
    box(0.5, 0.08, 0.6, 0, 3.88, -4.5, M.steel); box(0.16, 0.12, 0.36, 0, 3.94, -5.1, M.amber);
  }
  both((s) => {
    if (!luxe) {
      // Lift hatches on the ridge.
      for (const [z, y] of [[-2.5, 3.85], [-3.6, 3.86], [-6.85, 3.66]]) { box(0.56, 0.08, 0.62, 0.5 * s, y, z, M.main, { bevel: 0.03 }); box(0.38, 0.05, 0.42, 0.5 * s, y + 0.045, z, M.black); }
      box(0.1, 0.05, 2.2, 1.0 * s, 3.58, -1.2, M.lamp);
      plates(ridge, 1, -7.4, -13.0, { s, rows: [0.05, 0.95], chance: 0.9 });
      bar([0.95 * s, 3.55, 0.8], [0.95 * s, 3.55, -0.6], 0.06, 0.06, M.steel);
      // Slanted roof: bays with their machinery, amber edge, plates.
      patch(main, 0, [[1.7, 0.1], [1.7, 0.42], [0.95, 0.96], [-4.65, 0.96], [-4.65, 0.1]], 0.03, M.black, { s });
      patch(main, 0, rect(0.1, -2.05, 0.18, 0.88), 0.3, M.main, { s });
      patch(main, 0, rect(-2.25, -4.2, 0.18, 0.88), 0.34, M.main, { s });
      for (const u of [0.36, 0.56]) patch(main, 0, rect(0.0, -1.95, u - 0.07, u + 0.07), 0.36, M.dark, { s });
      patch(main, 0, rect(-2.9, -3.9, 0.45, 0.8, 0.12), 0.38, M.shade, { s });
      patch(main, 0, rect(-3.55, -3.8, 0.55, 0.7), 0.41, M.black, { s });
      for (let i = 0; i < 5; i++) for (const z of [0.32, -4.42]) patch(main, 0, rect(z + 0.12, z - 0.12, 0.17 + i * 0.15, 0.27 + i * 0.15), 0.16, M.dark, { s });
      patch(main, 0, rect(1.5, -0.8, 0.03, 0.08), 0.06, M.amber, { s });
      patch(main, 0, rect(-1.9, -3.9, 0.03, 0.08), 0.06, M.amber, { s });
      for (const z of [-0.45, -1.7, -2.8, -4.0]) { const q = main.at(0, z, 0.93, s); cylinder(0.13, 0.12, q[0] + 0.0 * s, q[1] + 0.2, z, M.steel, 'x', { segments: 10 }); }
      patch(main, 0, [[4.7, 0.15], [2.3, 0.35], [2.1, 0.95], [4.3, 0.95]], 0.05, M.main, { s });
      patch(main, 1, [[4.5, 0.06], [2.1, 0.06], [2.1, 0.92], [3.4, 0.95]], 0.05, M.main, { s });
      patch(main, 1, [[0.9, 0.08], [-4.5, 0.08], [-4.2, 0.9], [0.9, 0.9]], 0.04, M.main, { s });
      patch(main, 0, [[-4.95, 0.1], [-7.8, 0.1], [-7.8, 0.45], [-6.1, 0.92], [-4.95, 0.92]], 0.14, M.main, { s });
      patch(main, 0, rect(-4.85, -4.98, 0.08, 0.95), 0.16, M.dark, { s });
      patch(main, 1, [[-4.95, 0.1], [-8.5, 0.1], [-8.5, 0.9], [-4.8, 0.9]], 0.05, M.main, { s });
      patch(main, 1, [[-5.2, 0.6], [-7.6, 0.25], [-5.2, 0.25]], 0.075, M.black, { s });
      patch(main, 1, rect(-5.35, -5.55, 0.32, 0.45), 0.09, M.screen, { s });
      stripe(main, 0, [[-8.3, 0.55], [-13.4, 0.55]], 0.26, M.shade, { s, h: 0.07 });
      stripe(main, 0, [[-8.3, 0.12], [-13.6, 0.12]], 0.16, M.dark, { s, h: 0.03 });
      plates(main, 0, -8.6, -13.7, { s, rows: [0.62, 0.97], chance: 0.9 });
      plates(main, 1, -9.1, -13.7, { s, rows: [0.05, 0.95], chance: 0.9 });
      // Name of the ship's mark on the slope.
      const q = main.at(1, 0, 0.72, s), r = main.at(1, 0, 0.4, s);
      write('MK4', [q[0] + 0.03 * s, q[1] + 0.075, -3.2 + 0.7 * s], [0, 0, -s], unit(sub(r, q)), 0.55);
    }
    // Cheeks and flank.
    stripe(main, 2, [[6.6, 0.3], [5.0, 0.3], [3.3, 0.35]], 0.1, M.trim, { s });
    stripe(main, 2, [[2.8, 0.2], [-4.2, 0.2]], 0.1, M.trim, { s });
    patch(main, 3, [[6.9, 0.05], [2.4, 0.02], [0.9, 0.08], [0.9, 0.62], [1.4, 0.72], [6.4, 0.72], [6.9, 0.55]], 0.06, M.main, { s });
    patch(main, 3, [[6.5, 0.22], [2.3, 0.19], [2.0, 0.3], [2.0, 0.55], [2.4, 0.64], [6.2, 0.63], [6.5, 0.5]], 0.08, M.dark, { s });
    patch(main, 3, [[3.6, 0.22], [2.25, 0.22], [2.5, 0.38], [3.7, 0.38]], 0.1, M.black, { s });
    patch(main, 3, rect(2.1, 1.1, 0.28, 0.54, 0.15), 0.11, M.shade, { s });
    patch(main, 3, rect(3.8, 3.2, 0.52, 0.58), 0.1, M.black, { s });
    patch(main, 3, rect(1.3, 1.0, 0.14, 0.2), 0.09, M.lamp, { s });
    if (luxe) {
      // Tall flank windows in a dark band.
      patch(main, 3, [[0.8, 0.02], [-4.2, 0.02], [-4.2, 0.98], [0.2, 0.98], [0.8, 0.7]], 0.04, M.dark, { s });
      patch(main, 3, [[0.1, 0.16], [-0.4, 0.08], [-3.9, 0.08], [-3.9, 0.68], [-3.4, 0.78], [-0.9, 0.78], [0.1, 0.5]], 0.08, M.skylight, { s });
      stripe(main, 3, [[0.4, 0.86], [-4.0, 0.86]], 0.1, M.trim, { s, h: 0.07 });
      const lounge = body(M.dark, [
        [-4.35, [5.2, 1.4], [5.5, 1.1], [5.56, 0.8], [5.56, -1.0], [5.2, -1.3]],
        [-5.3, [5.2, 1.5], [5.62, 1.25], [5.74, 0.9], [5.74, -1.0], [5.2, -1.3]],
        [-13.8, [4.4, 1.4], [5.3, 1.2], [5.42, 0.8], [5.42, -0.6], [4.6, -0.8]],
      ], { s });
      patch(lounge, 2, [[-4.8, 0.1], [-8.6, 0.1], [-9.1, 0.35], [-9.1, 0.62], [-8.5, 0.8], [-4.8, 0.8]], 0.05, M.skylight, { s });
      patch(lounge, 2, [[-9.5, 0.1], [-13.4, 0.1], [-13.4, 0.9], [-9.9, 0.9], [-9.5, 0.6]], 0.06, M.main, { s });
      stripe(lounge, 1, [[-4.8, 0.5], [-13.4, 0.5]], 0.12, M.trim, { s });
    } else {
      // Round airlock door.
      patch(main, 3, [[0.0, 0.0], [-3.7, 0.0], [-3.9, 0.1], [-3.9, 0.62], [-2.6, 0.78], [-2.1, 0.98], [0.45, 0.98], [0.45, 0.2]], 0.03, M.dark, { s });
      patch(main, 3, [[-2.95, 0.05], [-3.65, 0.05], [-3.75, 0.55], [-2.8, 0.66], [-2.75, 0.4]], 0.08, M.main, { s });
      write('E', [5.6 * s, 0.15, -3.3 + 0.17 * s], [0, 0, -s], [0, 1, 0], 0.5, M.amber);
      const door = group('', 5.46 * s, -0.22, -1.2);
      door.rotation.z = -Math.PI / 2 * s;
      lathe([[1.34, -0.1], [1.34, 0.2], [1.22, 0.3], [1.06, 0.3], [1.0, 0.14]], 0, 0, 0, M.dark, 'y', { parent: door, segments: 40 });
      lathe([[0.18, 0.26], [0.16, 0.33], [0, 0.33]], 0, 0, 0, M.black, 'y', { parent: door, segments: 16 });
      lathe([[1.0, 0.12], [0.98, 0.21], [0.3, 0.255], [0, 0.255]], 0, 0, 0, M.shade, 'y', { parent: door, segments: 32 });
      lathe([[0.8, 0.2], [0.78, 0.27], [0.7, 0.27], [0.68, 0.2]], 0, 0, 0, M.dark, 'y', { parent: door, segments: 32 });
      for (const a of [0.7, 2.7, 4.6]) box(0.07, 0.06, 0.72, Math.sin(a) * 0.62, 0.26, Math.cos(a) * 0.62, M.black, { parent: door, turn: [0, a, 0] });
      for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; box(0.1, 0.26, 0.12, Math.sin(a) * 1.33, 0.08, Math.cos(a) * 1.33, M.dark, { parent: door, turn: [0, a, 0] }); }
      for (let i = 0; i < 6; i++) box(0.2, 0.05, 0.12, 0.3 + (i % 2) * 0.26, 0.25, -0.55 + Math.floor(i / 2) * 0.2, M.black, { parent: door });
      // Engineering flank behind the door, with its scoop.
      const eng = body(M.shade, [
        [-4.35, [5.2, 1.3], [5.42, 1.1], [5.5, 0.5], [5.5, -0.7], [5.2, -1.0]],
        [-5.3, [5.2, 1.5], [5.6, 1.4], [5.72, 0.8], [5.72, -0.9], [5.2, -1.3]],
        [-13.8, [4.4, 1.4], [5.3, 1.3], [5.42, 0.8], [5.42, -0.4], [4.6, -0.7]],
      ], { s });
      plates(eng, 2, -9.0, -13.6, { s, rows: [0.03, 0.5], chance: 1, material: M.shade, step: 2.6 });
      patch(eng, 1, rect(-9.2, -11.9, 0.15, 0.85, 0.2), 0.05, M.main, { s });
      write('MK4', [5.62 * s, 0.86, -11.2 + 0.35 * s], [0, 0, -s], [0, 1, 0], 0.26);
      body(M.main, [
        [-5.15, [5.6, 0.4], [5.95, 0.36], [6.1, 0.1], [6.0, -0.3], [5.6, -0.35]],
        [-8.2, [5.5, 0.6], [6.15, 0.56], [6.4, 0.2], [6.25, -0.35], [5.5, -0.42]],
        [-8.8, [5.5, 0.66], [6.1, 0.62], [6.34, 0.2], [6.2, -0.4], [5.5, -0.46]],
      ], { s });
      raise([[5.55, 0.54], [6.0, 0.5], [6.2, 0.18], [6.1, -0.3], [5.55, -0.34]].map(([x, y]) => [x * s, y, -8.79]), [0, 0, -1], 0.02, M.black);
      box(0.5, 0.05, 0.05, 5.85 * s, 0.4, -8.83, M.glow);
    }
    // Lower flank, slanted, dark.
    body(M.dark, [
      [3.0, [3.8, -1.45], [5.1, -1.5], [5.3, -1.75], [5.0, -2.4], [3.8, -2.6]],
      [-9.0, [3.8, -1.45], [5.2, -1.4], [5.4, -1.7], [5.0, -2.45], [3.8, -2.7]],
      [-16.6, [3.2, -0.3], [4.4, -0.3], [4.7, -0.5], [4.5, -1.0], [3.2, -1.1]],
    ], { s });
  });

  // MARK: Loading rails along the belly.
  both((s) => {
    box(0.9, 0.16, 13.4, 5.75 * s, -1.68, -4.8, M.dark, { bevel: 0.05 });
    box(0.12, 0.3, 13.2, 6.22 * s, -1.75, -4.8, M.steel, { bevel: 0.04 });
    box(0.7, 0.14, 12.6, 5.6 * s, -2.35, -5.0, M.dark, { bevel: 0.04 });
    box(0.1, 0.2, 12.6, 6.0 * s, -2.4, -5.0, M.steel, { bevel: 0.03 });
    for (let i = 0; i < 17; i++) { box(0.5, 0.6, 0.1, 5.7 * s, -2.05, 1.5 - i * 0.78, M.black); box(0.05, 0.18, 0.12, 6.3 * s, -1.78, 1.2 - i * 0.78, M.black); }
    for (const z of [0.6, -1.4, -3.8]) box(1.9, 0.1, 0.5, 5.0 * s, -2.5, z, M.steel, { bevel: 0.03 });
    box(0.8, 0.5, 2.2, 5.6 * s, -2.05, -4.4, M.dark, { bevel: 0.12 });
    if (version === 'taurus') {
      // Plain cargo flank in place of the launch rails.
      const flank = body(M.main, [
        [-9.0, [4.4, 1.35], [5.3, 1.25], [5.55, 0.8], [5.55, -0.9], [4.6, -1.3]],
        [-14.4, [4.0, 1.3], [5.3, 1.2], [5.55, 0.8], [5.5, -0.9], [4.4, -1.3]],
        [-19.6, [2.8, 1.1], [4.6, 1.0], [4.9, 0.6], [4.8, -0.6], [3.0, -0.95]],
      ], { s });
      for (let i = 0; i < 9; i++) patch(flank, 2, rect(-9.4 - i * 1.1, -10.2 - i * 1.1, 0.12, 0.85), 0.05, i % 3 === 2 ? M.dark : M.shade, { s });
      stripe(flank, 1, [[-9.2, 0.5], [-19.0, 0.5]], 0.08, M.trim, { s });
    } else {
      // Launch rails: a long one high at the back, a shorter one low in the middle, each on two arms.
      for (const [x, y, z0, z1, xi] of [[6.25, 0.1, -9.6, -22.4, 4.8], [7.25, -0.98, -3.6, -10.8, 5.3]]) {
        const zc = (z0 + z1) / 2, l = z0 - z1;
        const h = body(M.dark, [
          [z0, [x - 0.26, y + 0.12], [x + 0.2, y + 0.12], [x + 0.34, y], [x + 0.2, y - 0.12], [x - 0.26, y - 0.12]],
          [z0 - 0.7, [x - 0.42, y + 0.25], [x + 0.32, y + 0.24], [x + 0.52, y], [x + 0.32, y - 0.24], [x - 0.42, y - 0.25]],
          [z1 + 0.5, [x - 0.42, y + 0.25], [x + 0.32, y + 0.24], [x + 0.52, y], [x + 0.32, y - 0.24], [x - 0.42, y - 0.25]],
          [z1, [x - 0.36, y + 0.2], [x + 0.2, y + 0.2], [x + 0.36, y], [x + 0.2, y - 0.2], [x - 0.36, y - 0.2]],
        ], { s });
        for (const e of [1, -1]) box(0.1, 0.1, l * 0.55, (x + 0.42) * s, y + e * 0.24, zc, M.hull, { bevel: 0.03 });
        box(0.08, 0.16, l * 0.3, (x + 0.5) * s, y, zc + l * 0.1, M.hull, { bevel: 0.02 });
        box(0.06, 0.1, l * 0.22, (x + 0.5) * s, y, zc - l * 0.22, M.steel);
        for (let i = 0; i < 10; i++) box(0.06, 0.2, 0.05, (x + 0.48) * s, y, z0 - 1.0 - i * 0.12, M.black);
        stripe(h, 0, [[z0 - 0.9, 0.3], [z1 + 0.8, 0.3]], 0.12, M.hull, { s });
        stripe(h, 0, [[z0 - 0.9, 0.75], [z1 + 0.8, 0.75]], 0.08, M.black, { s });
        box(0.4, 0.05, 0.35, x * s, y + 0.27, z0 - 0.7, M.trim);
        for (const z of [z0 - l * 0.2, z1 + l * 0.17]) {
          for (const e of [1, -1]) { bar([xi * s, y + e * 0.42, z], [(x - 0.3) * s, y + e * 0.18, z], 0.7, 0.12, M.steel); bar([xi * s, y + e * 0.5, z - 0.5], [(x - 0.4) * s, y + e * 0.1, z - 0.1], 0.1, 0.1, M.dark); }
          cylinder(0.22, 0.9, (x - 0.6) * s, y, z, M.dark, 'y', { segments: 14 });
          cylinder(0.3, 0.12, (x - 0.6) * s, y + 0.42, z, M.steel, 'y', { segments: 14 });
          cylinder(0.3, 0.12, (x - 0.6) * s, y - 0.42, z, M.steel, 'y', { segments: 14 });
        }
      }
    }
  });

  // MARK: - Cargo module under the body, open behind its floor

  // Chin ahead of the hold.
  const chin = body(M.shade, [
    [6.65, [0.6, -2.55], [1.2, -2.6], [1.3, -2.8], [1.2, -3.05], [0.6, -3.1]],
    [4.6, [1.0, -2.3], [2.6, -2.35], [2.8, -2.6], [2.5, -3.75], [0.9, -3.9]],
    [3.0, [1.5, -1.9], [3.4, -2.2], [3.6, -2.6], [3.3, -3.95], [1.4, -4.2]],
    [1.25, [1.5, -1.6], [3.5, -1.7], [3.75, -2.6], [3.72, -4.1], [3.6, -4.25]],
  ], { sym: true });
  both((s) => {
    patch(chin, 2, [[4.4, 0.1], [3.1, 0.1], [3.1, 0.9], [4.4, 0.9]], 0.05, M.shade, { s });
    patch(chin, 2, rect(2.3, 1.5, 0.05, 0.95), 0.07, M.dark, { s });
    patch(chin, 3, [[4.4, 0.1], [3.1, 0.1], [3.1, 0.8], [4.4, 0.7]], 0.05, M.shade, { s });
    patch(chin, 3, rect(2.7, 1.5, 0.05, 0.9, 0.2), 0.05, M.shade, { s });
    stripe(chin, 3, [[4.55, 0.92], [3.0, 0.92]], 0.1, M.steel, { s });
    for (let i = 0; i < 5; i++) stripe(chin, 2, [[6.1 - i * 0.32, 0.2], [5.9 - i * 0.32, 0.8]], 0.07, M.black, { s });
  });
  box(1.1, 0.05, 1.3, 0, -3.72, 4.9, M.dark, { turn: [-0.4, 0, 0] });
  both((s) => {
    // Side walls: ribbed outside, panelled inside.
    box(0.34, 2.5, 10.6, 3.58 * s, -2.93, -3.95, M.shade, { bevel: 0.05 });
    for (const [z, w] of [[0.05, 1.9], [-2.4, 2.0], [-4.9, 2.0], [-7.4, 2.0]]) {
      raise([[-w / 2, -2.85], [w / 2, -2.85], [w / 2, -4.0], [-w / 2, -4.0]].map(([a, y]) => [3.75 * s, y, z + a]), [s, 0, 0], 0.05, M.shade);
      raise([[-w / 2 + 0.16, -3.0], [w / 2 - 0.3, -3.0], [w / 2 - 0.16, -3.14], [w / 2 - 0.16, -3.85], [-w / 2 + 0.16, -3.85]].map(([a, y]) => [3.8 * s, y, z + a]), [s, 0, 0], 0.03, M.hull);
      box(0.1, 0.12, 0.2, 3.85 * s, -3.1, z + w / 2 - 0.4, M.black);
      box(0.08, 1.7, w - 0.3, 3.36 * s, -2.9, z, M.dark, { bevel: 0.02 });
      box(0.1, 1.9, 0.18, 3.34 * s, -2.9, z + 1.23, M.steel, { bevel: 0.03 });
      box(0.05, 0.08, 1.2, 3.3 * s, -2.1, z, M.lamp);
    }
    box(0.12, 0.14, 10.4, 3.78 * s, -2.72, -3.95, M.steel, { bevel: 0.03 });
    box(0.3, 0.2, 10.2, 3.25 * s, -4.1, -3.9, M.dark, { bevel: 0.05 });
  });
  box(6.9, 0.14, 10.4, 0, -1.72, -3.95, M.dark, { bevel: 0.03 });
  for (const z of [0.2, -2.4, -5.0, -7.6]) { box(6.7, 0.16, 0.22, 0, -1.84, z, M.steel, { bevel: 0.04 }); both((s) => box(1.6, 0.05, 0.16, 1.3 * s, -1.84, z - 1.2, M.lamp)); }
  box(6.9, 2.3, 0.14, 0, -2.85, 1.18, M.dark, { bevel: 0.03 }); box(1.5, 1.9, 0.1, 0, -2.95, 1.08, M.steel, { bevel: 0.03 });
  box(6.9, 2.3, 0.14, 0, -2.85, -9.05, M.dark, { bevel: 0.03 }); box(2.2, 1.8, 0.1, 0, -2.95, -8.95, M.shade, { bevel: 0.03 });
  // Aft end of the module: twin doors.
  const aft = body(M.hull, [
    [-9.12, [3.4, -1.6], [3.72, -1.8], [3.72, -3.9], [3.5, -4.15]],
    [-11.2, [3.4, -1.5], [3.72, -1.7], [3.72, -3.85], [3.5, -4.05]],
    [-12.3, [3.4, -1.5], [3.6, -1.7], [3.6, -3.4], [3.4, -3.6]],
  ], { sym: true });
  both((s) => {
    patch(aft, 1, rect(-9.3, -12.1, 0.45, 0.95), 0.06, M.shade, { s });
    raise([[0.05, -9.3], [1.9, -9.3], [2.3, -9.6], [2.3, -11.1], [0.05, -11.1]].map(([x, z]) => [x * s, -4.1 + (-9.3 - z) * 0.045, z]), [0, -1, 0], 0.08, M.hull);
    raise([[2.6, -9.3], [3.5, -9.3], [3.5, -11.1], [2.6, -11.1]].map(([x, z]) => [x * s, -4.12 + (-9.3 - z) * 0.045, z]), [0, -1, 0], 0.06, M.shade);
    box(1.6, 1.4, 0.08, 0.85 * s, -2.7, -12.34, M.hull, { bevel: 0.03 });
    box(0.7, 1.6, 0.1, 2.9 * s, -2.6, -12.34, M.shade, { bevel: 0.03 });
    // Truss behind it.
    for (let i = 0; i < 5; i++) { const x = 0.25 + i * 0.5; bar([x * s, -3.6, -12.45], [(x + 0.4) * s, -3.6, -12.95], 0.07, 0.07, M.steel); bar([(x + 0.4) * s, -3.6, -12.45], [x * s, -3.6, -12.95], 0.07, 0.07, M.steel); }
  });
  for (const z of [-12.42, -13.0]) box(5.4, 0.14, 0.12, 0, -3.6, z, M.steel);
  both((s) => { bar([2.6 * s, -3.6, -12.6], [3.0 * s, -1.6, -12.7], 0.14, 0.14, M.steel); for (let i = 0; i < 4; i++) { bar([3.85 * s, -2.55, -12.6 - i * 1.0], [3.85 * s, -1.75, -13.6 - i * 1.0], 0.12, 0.3, M.hull); } box(0.14, 0.12, 8.8, 3.85 * s, -2.6, -16.2, M.steel); });

  // Floor of the hold: the ramp.
  const ramp = group('Ramp', 0, -4.2, -8.9);
  box(6.5, 0.26, 10.0, 0, 0.0, 5.0, M.floor, { parent: ramp, bevel: 0.07 });
  box(5.9, 0.04, 9.4, 0, 0.14, 5.0, M.dark, { parent: ramp });
  for (let i = 0; i < 12; i++) box(5.6, 0.04, 0.08, 0, 0.17, 0.7 + i * 0.78, M.steel, { parent: ramp });
  both((s) => {
    box(0.1, 0.1, 9.4, 2.9 * s, 0.2, 5.0, M.steel, { parent: ramp, bevel: 0.02 });
    for (const [x, z, w, l] of [[2.2, 1.2, 1.2, 1.6], [2.3, 3.7, 1.6, 2.0], [2.3, 6.2, 1.6, 2.0], [2.3, 8.7, 1.6, 1.8]]) box(w, 0.06, l, x * s, -0.14, z, M.floor, { parent: ramp, bevel: 0.02 });
    for (const z of [0.4, 2.4, 5.0, 7.4]) { box(0.24, 0.05, 0.6, 2.75 * s, -0.18, z, M.steel, { parent: ramp }); box(0.24, 0.06, 0.24, 1.9 * s, -0.17, z + 0.5, M.black, { parent: ramp }); }
    bar([0.6 * s, -0.16, 9.0], [1.4 * s, -0.16, 8.0], 0.24, 0.05, M.steel, { parent: ramp });
    bar([1.4 * s, -0.16, 8.0], [1.4 * s, -0.16, 5.2], 0.24, 0.05, M.floorEdge, { parent: ramp });
    bar([1.4 * s, -0.16, 5.2], [0.7 * s, -0.16, 4.4], 0.24, 0.05, M.floorEdge, { parent: ramp });
    box(0.14, 0.1, 1.5, 0.0, -0.17, 2.2 + 2.6 * (s > 0 ? 1 : 0), M.steel, { parent: ramp });
    bar([2.9 * s, 0.1, 9.7], [2.2 * s, 0.1, 9.98], 0.1, 0.12, M.lamp, { parent: ramp });
  });
  box(5.6, 0.1, 0.3, 0, 0.03, 10.05, M.steel, { parent: ramp, bevel: 0.03 });
  // A few crates left in the hold, standing on the side ledges.
  both((s) => { for (const z of [-7.9, -6.5]) { box(1.0, 1.0, 1.15, 2.72 * s, -3.5, z, M.shade, { bevel: 0.06 }); box(1.04, 0.1, 1.19, 2.72 * s, -3.5, z, M.amber); } });

  // MARK: - Tail: wing roots of the high pods, the docked snub fighter, the stern

  body(M.dark, [
    [-13.9, [1.0, 2.5], [3.6, 2.2], [4.6, 1.2], [4.4, -0.5], [2.0, -1.1]],
    [-21.5, [1.0, 2.0], [3.0, 1.8], [3.4, 0.9], [3.2, -0.6], [2.0, -0.95]],
  ], { sym: true });
  box(1.5, 0.4, 6.2, 0, 2.28, -18.0, M.hull, { bevel: 0.12 });
  for (const z of [-16.9, -18.4, -20.2]) box(1.6, 0.44, 0.12, 0, 2.28, z, M.black);
  both((s) => {
    box(0.3, 0.3, 6.4, 0.95 * s, 2.3, -18.0, M.dark, { bevel: 0.05 });
    for (let i = 0; i < 12; i++) box(0.36, 0.2, 0.1, 0.95 * s, 2.45, -15.2 - i * 0.5, M.black);
    // Hinge line at the front.
    box(1.8, 0.4, 0.7, 2.6 * s, 2.2, -14.35, M.black, { bevel: 0.1 });
    for (const x of [0.4, 1.4, 2.4]) box(0.24, 0.24, 0.8, x * s, 2.62 - x * 0.12, -14.3, M.steel, { bevel: 0.05 });
    // Wing root: a thin swept slab carrying the turntable.
    const root2 = body(M.hull, [
      [-14.9, [1.15, 2.42], [3.4, 2.2], [6.05, 1.98], [6.3, 1.8], [5.9, 1.55], [1.15, 1.2]],
      [-21.2, [1.15, 2.42], [3.4, 2.2], [6.05, 1.98], [6.3, 1.8], [5.9, 1.55], [1.15, 1.2]],
      [-24.2, [1.6, 1.7], [2.4, 1.5], [3.3, 1.2], [3.4, 1.05], [3.2, 0.9], [1.6, 0.8]],
    ], { s });
    patch(root2, 0, rect(-15.1, -16.3, 0.05, 0.6, 0.2), 0.05, M.hull, { s });
    patch(root2, 0, rect(-20.2, -21.1, 0.05, 0.9), 0.05, M.hull, { s });
    patch(root2, 1, rect(-15.1, -16.0, 0.1, 0.9), 0.05, M.dark, { s });
    patch(root2, 1, rect(-20.6, -21.1, 0.1, 0.9), 0.05, M.dark, { s });
    patch(root2, 0, [[-21.4, 0.2], [-23.8, 0.3], [-23.8, 0.8], [-21.4, 0.9]], 0.05, M.hull, { s });
    bar([6.3 * s, 1.78, -14.8], [6.3 * s, 1.78, -21.3], 0.12, 0.3, M.steel);
    bar([6.32 * s, 1.95, -15.2], [6.32 * s, 1.95, -20.8], 0.1, 0.1, M.lamp);
    bar([6.0 * s, 1.5, -20.6], [4.4 * s, 0.9, -20.6], 0.5, 0.16, M.steel); bar([6.0 * s, 1.5, -15.6], [4.6 * s, 0.9, -15.6], 0.5, 0.16, M.steel);
    // Turntable and pylon to the pod.
    lathe([[1.95, 2.1], [1.95, 2.3], [1.8, 2.38], [1.3, 2.38], [1.25, 2.5], [0.9, 2.55], [0, 2.55]], 3.3 * s, 0, -18.45, M.dark, 'y', { segments: 40 });
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; box(0.14, 0.08, 0.3, 3.3 * s + Math.sin(a) * 1.6, 2.4, -18.45 + Math.cos(a) * 1.6, M.black, { turn: [0, a, 0] }); }
    body(M.dark, [
      [-16.6, [3.9, 3.3], [4.9, 2.6], [5.0, 2.3], [3.6, 2.3], [3.3, 2.6]],
      [-20.4, [3.9, 3.3], [4.9, 2.6], [5.0, 2.3], [3.6, 2.3], [3.3, 2.6]],
    ], { s });
    for (const z of [-16.9, -18.5, -20.1]) { bar([2.7 * s, 2.4, z], [4.0 * s, 3.5, z], 0.2, 0.2, M.steel); bar([3.6 * s, 2.35, z], [3.6 * s, 3.7, z + 0.4], 0.1, 0.12, M.black); }
    cylinder(0.34, 0.5, 3.0 * s, 2.7, -17.6, M.steel, 'y', { segments: 14 });
  });
  const stern = body(M.hull, [
    [-20.4, [1.0, 1.95], [2.2, 1.75], [2.9, 1.1], [3.0, 0.1], [2.8, -0.7], [1.6, -0.95]],
    [-23.8, [1.1, 1.72], [2.3, 1.5], [2.95, 0.95], [3.05, 0.1], [2.8, -0.7], [1.6, -1.0]],
    [-27.0, [0.95, 1.3], [1.95, 1.18], [2.6, 0.7], [2.7, 0.0], [2.5, -0.7], [1.5, -0.95]],
    [-28.55, [0.9, 0.02], [1.7, 0.0], [2.1, -0.08], [2.14, -0.2], [2.05, -0.32], [1.3, -0.4]],
  ], { sym: true });
  raise([[-0.85, -26.9], [0.85, -26.9], [0.85, -28.0], [0.55, -28.35], [-0.55, -28.35], [-0.85, -28.0]].map(([x, z]) => [x, 1.3 - (-27 - z) * 0.83 + 0.0, z]), [0, 0.6, -0.8], 0.05, M.hull);
  both((s) => {
    bar([0.3 * s, 0.42, -28.12], [0.62 * s, 0.85, -27.6], 0.05, 0.05, M.black);
    patch(stern, 0, [[-24.2, 0.3], [-26.8, 0.3], [-26.8, 0.95], [-24.6, 0.95]], 0.05, M.hull, { s });
    patch(stern, 1, [[-23.9, 0.1], [-26.8, 0.1], [-26.8, 0.9], [-24.4, 0.9]], 0.05, M.hull, { s });
    patch(stern, 1, rect(-20.6, -23.6, 0.1, 0.9), 0.05, M.hull, { s });
    patch(stern, 2, rect(-23.9, -26.9, 0.1, 0.9), 0.04, M.hull, { s });
    patch(stern, 3, rect(-21.0, -26.9, 0.05, 0.95), 0.04, M.shade, { s });
    twin(2.9 * s, 0.22, -25.4, [s, 0.06], 0.9);
    // Skirts below.
    body(M.hull, [
      [-19.6, [1.7, -0.95], [3.2, -1.05], [3.3, -1.15], [1.7, -1.35]],
      [-24.0, [1.7, -0.9], [3.1, -0.85], [3.25, -1.0], [1.7, -1.35]],
      [-27.6, [1.0, -0.6], [2.0, -0.6], [2.1, -0.7], [1.0, -0.85]],
    ], { s });
    patch(stern, 4, rect(-21, -26, 0.1, 0.9), 0.04, M.dark, { s });
  });
  raise([[-0.4, -23.2], [0.4, -23.2], [0.4, -24.6], [-0.4, -24.6]].map(([x, z]) => [x, 1.72 - (-23.8 - z) * 0.13, z]), [0, 1, 0], 0.03, M.black);
  for (let i = 0; i < 9; i++) box(0.76, 0.04, 0.05, 0, 1.74 - (-23.8 + 23.3 + i * 0.15) * 0.13 + 0.02, -23.3 - i * 0.15, M.dark);
  box(0.2, 0.3, 0.2, 0, -0.1, -28.6, M.black); cylinder(0.09, 0.05, 0, -0.1, -28.72, M.lamp, 'z', { segments: 10 });

  // Docking bay and the parasite fighter hanging in it.
  both((s) => {
    slab([[-13.2, -1.2], [-19.0, -1.0], [-20.6, -1.2], [-19.2, -2.1], [-13.2, -2.5]], 2.5 * s, 2.7 * s, M.hull);
    body(M.hull, [
      [-13.0, [2.6, -1.5], [3.7, -1.7], [3.7, -2.6], [2.7, -2.75]],
      [-17.6, [2.6, -1.4], [3.6, -1.5], [3.6, -2.4], [2.7, -2.6]],
      [-20.6, [2.4, -1.2], [2.8, -1.3], [2.8, -1.8], [2.4, -1.9]],
    ], { s });
    vent({ at: (i, z, u, q) => [(2.8 + u * 0.8) * q, -2.7 - (z + 13) * 0.02, z], middle: () => [3.2, 0], cuts: [] }, 0, -15.2, -16.8, 0.2, 0.7, 4, s);
    bar([1.9 * s, -1.0, -22.8], [0.7 * s, -1.9, -22.9], 0.9, 0.26, M.hull);
    bar([1.9 * s, -1.2, -13.6], [1.9 * s, -1.6, -20.0], 0.16, 0.16, M.steel);
  });
  if (version === 'taurus') {
    // Closed stern of the freighter, with its tractor beam turret in a well.
    const belly = body(M.hull, [
      [-13.6, [1.0, -0.8], [2.4, -0.9], [2.5, -1.3], [1.0, -1.4]],
      [-19.4, [1.0, -0.8], [2.5, -0.9], [2.6, -1.4], [1.1, -1.75]],
      [-21.0, [1.0, -0.8], [2.6, -0.9], [2.7, -1.5], [1.6, -2.3]],
      [-25.6, [1.0, -0.8], [2.4, -0.9], [2.4, -1.4], [1.4, -2.2]],
      [-27.6, [0.6, -0.7], [1.6, -0.8], [1.6, -1.0], [0.8, -1.3]],
    ], { sym: true });
    for (let i = 0; i < 8; i++) box(2.2, 0.1, 0.16, 0, -1.48 - i * 0.03, -14.0 - i * 0.6, M.black);
    raise([[-1.1, -21.3], [1.1, -21.3], [1.1, -25.2], [-1.1, -25.2]].map(([x, z]) => [x, -2.29 - (-21.3 - z) * -0.02, z]), [0, -1, 0], 0.05, M.black);
    both((s) => { stripe(belly, 2, [[-19.6, 0.4], [-25.4, 0.4]], 0.1, M.trim, { s }); bar([1.0 * s, -2.38, -21.4], [1.0 * s, -2.3, -25.0], 0.12, 0.12, M.steel); });
    lathe([[0.7, -2.6], [0.72, -2.3], [0, -2.2]], 0, 0, -23.0, M.steel, 'y', { segments: 24 });
    box(0.5, 0.5, 1.5, 0, -2.75, -23.2, M.dark, { bevel: 0.1 }); cylinder(0.2, 0.9, 0, -2.8, -22.2, M.steel, 'z', { segments: 14 }); cylinder(0.14, 0.06, 0, -2.8, -21.74, M.screen, 'z', { segments: 14 });
  } else {
    const snub = body(M.dark, [
      [-16.0, [0.08, -2.02], [0.16, -2.08], [0.16, -2.2], [0.06, -2.28]],
      [-17.6, [0.3, -1.72], [0.62, -1.95], [0.6, -2.35], [0.3, -2.52]],
      [-20.0, [0.34, -1.55], [0.66, -1.85], [0.62, -2.4], [0.3, -2.62]],
      [-23.5, [0.32, -1.5], [0.62, -1.8], [0.6, -2.5], [0.3, -2.8]],
      [-26.4, [0.3, -1.55], [0.55, -1.8], [0.5, -2.4], [0.24, -2.65]],
    ], { sym: true });
    both((s) => {
      patch(snub, 0, rect(-17.7, -19.8, 0.1, 0.95), 0.05, M.glass, { s });
      body(M.snub, [
        [-20.6, [0.6, -1.7], [1.0, -1.75], [1.1, -2.0], [0.9, -2.25], [0.55, -2.3]],
        [-22.6, [0.5, -1.45], [1.5, -1.6], [1.7, -1.95], [1.4, -2.3], [0.5, -2.5]],
        [-25.0, [0.4, -1.45], [1.3, -1.55], [1.5, -1.9], [1.2, -2.3], [0.4, -2.45]],
        [-26.4, [0.3, -1.5], [1.0, -1.55], [1.12, -1.9], [0.95, -2.25], [0.3, -2.35]],
      ], { s });
      body(M.snub, [[-23.2, [0.3, -2.5], [0.9, -2.45], [1.0, -2.7], [0.7, -3.0], [0.3, -3.05]], [-26.3, [0.3, -2.55], [0.7, -2.5], [0.75, -2.7], [0.55, -2.9], [0.3, -2.95]]], { s });
      lathe([[0.5, 0], [0.54, 0.3], [0.54, 0.8], [0.46, 0.95], [0.4, 0.95], [0.34, 0.5], [0, 0.45]], 0.58 * s, -1.9, -26.3, M.steel, 'z', { segments: 20 }).rotation.x = -Math.PI / 2;
      lathe([[0.3, 0.52], [0.2, 0.6], [0, 0.62]], 0.58 * s, -1.9, -26.3, M.dark, 'z', { segments: 14 }).rotation.x = -Math.PI / 2;
      for (let i = 0; i < 3; i++) box(0.05, 0.3, 0.05, (0.42 + i * 0.12) * s, -2.75, -26.32, M.lamp);
      bar([1.5 * s, -1.9, -22.0], [2.4 * s, -1.6, -23.4], 0.7, 0.12, M.snub);
    });
    lathe([[0.95, 0], [0.95, 0.16], [0.75, 0.2], [0.7, 0.05]], 0, -2.8, -22.6, M.dark, 'y', { segments: 28 });
  }

  // MARK: - High engine pods

  both((s) => {
    const X = (p) => p.map(([x, ...r]) => [x * s, ...r]);
    const pod = body(M.pod, [
      [-7.7, [4.9, 3.5], [5.2, 3.58], [6.1, 3.5], [6.3, 3.2], [6.0, 2.5], [5.4, 2.38], [5.05, 2.5]],
      [-10.0, [4.15, 3.85], [4.7, 4.1], [6.9, 4.1], [7.1, 3.6], [6.5, 2.5], [5.4, 2.2], [4.6, 2.8]],
      [-13.0, [3.7, 4.2], [4.3, 4.6], [7.3, 4.7], [7.5, 3.8], [6.6, 2.3], [5.3, 2.0], [4.1, 2.8]],
      [-15.5, [3.55, 4.3], [4.2, 4.8], [7.4, 4.9], [7.6, 3.8], [6.6, 2.2], [5.2, 1.95], [4.0, 2.8]],
      [-20.8, [3.55, 4.25], [4.2, 4.75], [7.5, 4.75], [7.8, 3.7], [6.6, 2.2], [5.2, 1.95], [4.0, 2.8]],
      [-24.2, [4.1, 4.1], [4.6, 4.55], [7.6, 4.4], [7.95, 3.7], [6.5, 2.3], [5.3, 2.0], [4.3, 2.9]],
      [-27.75, [4.6, 4.15], [5.05, 4.5], [7.95, 4.2], [8.3, 3.75], [6.0, 2.42], [5.4, 2.35], [5.0, 3.2]],
    ], { s, name: `PodTop${side(s)}` });
    plates(pod, 0, -9.8, -14.8, { s, rows: [0.05, 0.95], chance: 0.8, material: M.pod });
    plates(pod, 1, -8.2, -10.6, { s, rows: [0.1, 0.9], chance: 1, material: M.pod });
    plates(pod, 5, -10.2, -27.0, { s, rows: [0.08, 0.92], chance: 0.6, material: M.pod, step: 2.4 });
    plates(pod, 4, -10.2, -27.0, { s, rows: [0.05, 0.5, 0.95], chance: 0.55, material: M.pod, step: 2.4 });
    patch(pod, 0, [[-9.0, 0.35], [-11.4, 0.3], [-11.4, 0.6], [-9.3, 0.75]], 0.04, M.black, { s });
    // Dark inner bay, with ribs.
    patch(pod, 6, [[-13.6, 0.12], [-22.5, 0.12], [-20.8, 0.92], [-15.2, 0.92]], 0.03, M.black, { s });
    for (let i = 0; i < 6; i++) stripe(pod, 6, [[-14.9 - i * 1.15, 0.12], [-15.5 - i * 1.0, 0.9]], 0.12, M.dark, { s, h: 0.1 });
    const mouth = [[4.98, 3.42], [5.2, 3.5], [6.05, 3.42], [6.22, 3.18], [5.95, 2.55], [5.4, 2.46], [5.12, 2.56]];
    intake(mouth, -7.62, s);
    bar([5.38 * s, 3.3, -7.56], [5.62 * s, 2.72, -7.56], 0.09, 0.05, M.screen); bar([5.62 * s, 2.72, -7.56], [5.98 * s, 2.72, -7.56], 0.09, 0.05, M.screen);

    // Outer cowl: grille, kinked collar, tapered tail.
    const cowl = body(M.hull, [
      [-7.6, [8.15, 3.98], [8.45, 4.08], [9.3, 4.0], [9.62, 3.72], [9.6, 3.25], [8.15, 3.2]],
      [-9.1, [8.0, 4.22], [8.3, 4.36], [9.45, 4.24], [9.9, 3.75], [9.85, 2.95], [8.0, 2.9]],
      [-12.5, [7.1, 4.75], [7.4, 4.92], [9.4, 4.78], [10.0, 4.0], [9.9, 2.75], [7.6, 2.35]],
      [-16.3, [5.5, 4.95], [5.8, 5.12], [9.0, 4.85], [10.0, 3.95], [9.95, 2.7], [7.4, 2.12]],
      [-19.6, [5.55, 4.95], [5.8, 5.08], [8.9, 4.75], [10.0, 3.9], [9.9, 2.65], [7.4, 2.12]],
      [-23.6, [5.95, 4.6], [6.2, 4.72], [8.3, 4.5], [9.1, 3.9], [9.0, 3.0], [7.6, 2.3]],
      [-26.8, [6.9, 4.36], [7.1, 4.42], [7.85, 4.3], [8.3, 3.95], [8.25, 3.3], [7.6, 2.75]],
    ], { s });
    grille([[8.28, 3.88], [9.24, 3.88], [9.5, 3.66], [9.48, 3.32], [8.28, 3.3]], -7.58, s, 11);
    stripe(cowl, 2, [[-7.7, 0.06], [-9.1, 0.05], [-12.5, 0.04], [-16.9, 0.04]], 0.1, M.trim, { s });
    stripe(cowl, 1, [[-7.72, 0.05], [-7.72, 0.95]], 0.18, M.trim, { s });
    stripe(cowl, 1, [[-17.0, 0.97], [-17.6, 0.82], [-19.0, 0.58]], 0.2, M.trim, { s });
    louvres(cowl, 1, [-17.1, 1.0], [-20.9, 0.32], 0.36, 15, s);
    patch(cowl, 1, [[-18.0, 1.0], [-19.5, 1.0], [-22.6, 0.45], [-21.4, 0.36]], 0.07, M.hull, { s });
    patch(cowl, 1, [[-12.8, 0.45], [-15.9, 0.45], [-15.9, 0.92], [-12.8, 0.92]], 0.04, M.hull, { s });
    patch(cowl, 1, [[-9.3, 0.15], [-12.3, 0.15], [-12.3, 0.85], [-9.3, 0.85]], 0.04, M.hull, { s });
    for (const u of [0.09, 0.32]) { patch(cowl, 1, rect(-16.4, -20.0, u - 0.025, u + 0.025), 0.05, M.black, { s }); stripe(cowl, 1, [[-16.4, u + 0.06], [-19.6, u + 0.06]], 0.12, M.hull, { s, h: 0.08 }); }
    patch(cowl, 1, [[-16.5, 0.42], [-17.7, 0.42], [-18.5, 0.6], [-16.5, 0.6]], 0.05, M.dark, { s });
    vent(cowl, 1, -20.4, -22.2, 0.06, 0.4, 5, s);
    patch(cowl, 1, [[-22.3, 0.06], [-23.4, 0.06], [-23.55, 0.22], [-23.3, 0.42], [-22.3, 0.42]], 0.04, M.dark, { s });
    patch(cowl, 2, [[-21.0, 0.12], [-23.4, 0.12], [-23.0, 0.42], [-21.2, 0.48]], 0.04, M.black, { s });
    stripe(cowl, 2, [[-20.9, 0.04], [-25.8, 0.04]], 0.08, M.black, { s });
    { const q = cowl.at(1, -24.0, 0.52, s); const g = twin(q[0], q[1] + 0.12, -24.0, [0.1 * s, 1], 0.95); box(0.5, 0.3, 0.2, 0, 0.0, 1.5, M.steel, { parent: g }); }
    { const q = cowl.at(2, -25.4, 0.1, s); box(0.12, 0.1, 0.3, q[0], q[1], q[2], s > 0 ? M.navRed : M.navGreen); }
    // Name along the shoulder.
    { const q = cowl.at(1, -14.4, 0.86, s), w = cowl.at(1, -14.4, 0.72, s); const l = 13 * 5.6 * (0.4 / 6); write('CONSTELLATION', [q[0], q[1] + 0.055, -14.35 + (s * l) / 2], [0, 0, -s], unit(sub(w, q)), 0.4); }
    // Flank: dark side bay with lit works, collar, blue-grey lower sheets.
    patch(cowl, 3, [[-14.2, 0.0], [-16.9, 0.0], [-16.4, 0.72], [-14.7, 0.72]], 0.04, M.black, { s });
    { const q = cowl.at(3, -15.7, 0.35, s); box(0.24, 0.5, 1.0, q[0], q[1], q[2], M.dark, { bevel: 0.08 }); box(0.1, 0.12, 0.4, q[0] + 0.14 * s, q[1] + 0.06, q[2], M.glow); box(0.1, 0.3, 0.1, q[0] + 0.14 * s, q[1], q[2] - 0.42, M.steel); box(0.1, 0.4, 0.14, q[0] + 0.1 * s, q[1], q[2] - 0.7, M.amber); }
    body(M.hull, [
      [-16.8, [9.2, 4.62], [9.9, 4.15], [10.12, 3.7], [10.05, 2.7], [9.4, 2.6]],
      [-18.9, [9.0, 4.6], [9.9, 4.1], [10.3, 3.6], [10.1, 2.7], [9.2, 2.55]],
      [-19.4, [9.0, 4.5], [9.7, 4.05], [10.0, 3.6], [9.9, 2.8], [9.2, 2.65]],
    ], { s });
    patch(cowl, 3, [[-9.4, 0.15], [-13.8, 0.12], [-13.6, 0.6], [-9.4, 0.55]], 0.05, M.pod, { s });
    patch(cowl, 3, rect(-19.8, -26.4, 0.05, 0.8), 0.05, M.pod, { s });
    stripe(cowl, 2, [[-9.4, 0.9], [-12.4, 0.86]], 0.07, M.black, { s });
    // Under-slung sheets.
    body(M.hull, [
      [-10.6, [8.0, 2.85], [9.0, 2.95], [9.2, 2.8], [8.0, 2.65]],
      [-12.6, [7.6, 2.5], [9.6, 2.75], [9.9, 2.5], [7.8, 2.1]],
      [-21.4, [7.6, 2.4], [9.6, 2.7], [9.9, 2.45], [7.8, 2.02]],
      [-22.6, [7.6, 2.4], [9.2, 2.6], [9.4, 2.4], [7.8, 2.1]],
    ], { s });
    blade(X([[9.95, 2.62, -16.4], [9.95, 2.62, -22.6], [9.7, 2.32, -23.0], [9.7, 2.32, -19.6]]), 0.1, M.black);
    blade(X([[8.2, 2.9, -22.4], [9.0, 2.8, -26.6], [9.0, 2.3, -26.5], [8.4, 1.98, -22.8]]), 0.3, M.hull);
    blade(X([[8.3, 3.1, -22.4], [9.2, 3.05, -27.6], [9.15, 2.85, -28.1], [8.3, 2.7, -22.8]]), 0.12, M.hull);
    // Fin on the inner edge, leaning in, with its blue top line.
    const fin = [[3.85, 4.5, -12.9], [3.05, 6.0, -15.2], [3.1, 5.92, -17.0], [3.3, 5.55, -20.0], [3.95, 4.5, -22.6]];
    blade(X(fin), 0.16, M.pod);
    for (let i = 0; i < 4; i++) bar([(fin[i][0] + 0.06) * s, fin[i][1], fin[i][2]], [(fin[i + 1][0] + 0.06) * s, fin[i + 1][1], fin[i + 1][2]], 0.2, 0.08, M.trim);
    for (let i = 0; i < 4; i++) ribbon([(fin[i][0] + 0.22) * s, fin[i][1] - 0.28, fin[i][2]], [(fin[i + 1][0] + 0.22) * s, fin[i + 1][1] - 0.28, fin[i + 1][2]], 0, 4.6, 0.12, 0.04, M.trim);
    for (const z of [-16.4, -17.4, -18.4, -19.4]) bar([3.35 * s, 5.35, z], [3.9 * s, 4.5, z], 0.08, 0.3, M.dark);
    box(0.08, 0.1, 0.24, 3.2 * s, 6.0, -15.8, s > 0 ? M.navRed : M.navGreen);
    // Tail blades.
    blade(X([[3.65, 4.3, -23.9], [3.55, 4.42, -27.6], [3.6, 4.4, -30.3], [3.95, 4.38, -31.2], [4.45, 4.36, -30.3], [4.5, 4.36, -27.6], [4.6, 4.3, -24.2]]), 0.14, M.pod, 1);
    blade(X([[4.55, 4.55, -24.0], [4.95, 4.55, -28.2], [6.02, 4.42, -30.2], [6.45, 4.42, -26.0], [6.4, 4.5, -24.6]]), 0.22, M.pod, 1);
    bar([4.95 * s, 4.68, -24.6], [5.0 * s, 4.66, -27.8], 0.5, 0.05, M.hull);
    for (const [x, z0, z1, y] of [[8.05, -24.6, -31.25, 3.9], [8.6, -23.9, -30.1, 3.75], [9.05, -23.2, -29.0, 3.6]]) {
      blade(X([[x + 0.25, y + 0.42, z0], [x, y + 0.3, z1 + 0.5], [x, y + 0.05, z1], [x + 0.05, y - 0.35, z1 + 1.9], [x + 0.2, y - 0.75, z0 - 1.6], [x + 0.3, y - 0.5, z0]]), 0.1, M.pod);
      bar([(x + 0.12) * s, y - 0.3, z0 - 1.4], [(x + 0.06) * s, y - 0.2, z1 + 2.0], 0.14, 0.3, M.dark);
    }
    box(1.3, 0.12, 1.6, 8.35 * s, 3.8, -25.0, M.dark, { bevel: 0.04 });
    stage([[5.1, 4.42], [7.85, 4.12], [8.22, 3.74], [5.98, 2.52], [5.5, 2.46], [4.72, 4.08]], -27.8, s, [5.92, 3.45, 0.82], [7.28, 3.72, 0.3]);

    // Bridge between pod and cowl, and the gun on top.
    body(M.pod, [
      [-8.4, [6.3, 3.55], [8.2, 3.7], [8.3, 3.3], [6.3, 3.0]],
      [-12.5, [6.3, 4.1], [8.2, 4.4], [8.3, 3.2], [6.3, 2.6]],
    ], { s });
    cylinder(0.24, 0.9, 7.5 * s, 3.42, -8.3, M.steel, 'x', { segments: 14 });
    for (const [a, b] of [[-9.4, -10.0], [-10.2, -11.2], [-11.4, -12.1]]) raise(X([[7.0, 3.86 - (a + 9) * 0.17, a], [7.75, 3.92 - (a + 9) * 0.17, a], [7.55, 3.92 - (b + 9) * 0.17, b], [7.0, 3.86 - (b + 9) * 0.17, b]]), [0, 1, 0], 0.05, M.dark);
    body(M.hull, [[-9.6, [5.4, 4.0], [6.2, 4.0], [6.4, 3.8], [5.2, 3.8]], [-10.6, [5.3, 4.45], [6.3, 4.45], [6.5, 4.0], [5.1, 4.0]], [-12.6, [5.3, 4.72], [6.2, 4.72], [6.4, 4.3], [5.1, 4.3]], [-13.2, [5.5, 4.72], [6.0, 4.72], [6.2, 4.4], [5.3, 4.4]]], { s });
    turret(5.8 * s, 4.55, -11.3, 1, `TurretTop${side(s)}`);
  });

  // MARK: - Low engine pods

  both((s) => {
    const X = (p) => p.map(([x, ...r]) => [x * s, ...r]);
    const pod = body(M.pod, [
      [-0.2, [7.75, -4.5], [9.8, -4.5], [10.05, -4.8], [9.9, -5.85], [9.6, -5.95], [7.75, -5.95], [7.55, -5.8]],
      [-2.0, [7.55, -4.25], [9.8, -4.2], [10.4, -4.6], [10.1, -6.0], [9.75, -6.55], [7.7, -6.55], [7.4, -5.9]],
      [-4.0, [7.45, -4.05], [9.7, -3.95], [10.6, -4.5], [10.2, -6.2], [9.85, -7.4], [7.65, -7.4], [7.3, -6.2]],
      [-12.8, [7.4, -3.95], [9.7, -3.85], [10.6, -4.4], [10.2, -6.3], [9.9, -7.7], [7.55, -7.7], [7.25, -6.3]],
      [-15.0, [7.4, -3.95], [9.7, -3.9], [10.5, -4.4], [10.2, -6.0], [9.9, -7.1], [7.55, -7.1], [7.25, -6.2]],
      [-20.4, [7.4, -4.1], [9.5, -4.05], [10.3, -4.5], [10.0, -5.8], [9.7, -6.95], [7.55, -6.95], [6.9, -6.1]],
      [-22.4, [7.9, -4.05], [8.9, -4.0], [9.55, -4.5], [9.5, -5.7], [9.0, -6.2], [6.95, -6.35], [6.55, -6.0]],
    ], { s, name: `PodBottom${side(s)}` });
    const mouth = [[7.92, -4.62], [9.68, -4.62], [9.92, -4.85], [9.78, -5.72], [9.5, -5.84], [7.88, -5.84], [7.7, -5.7]];
    intake(mouth, -0.12, s);
    bar([9.4 * s, -4.82, -0.05], [9.05 * s, -5.52, -0.05], 0.11, 0.06, M.screen); bar([9.05 * s, -5.52, -0.05], [8.1 * s, -5.52, -0.05], 0.11, 0.06, M.screen);
    patch(pod, 0, [[-0.7, 0.12], [-3.8, 0.1], [-3.8, 0.9], [-1.3, 0.88]], 0.04, M.pod, { s });
    patch(pod, 0, [[-1.5, 0.3], [-3.2, 0.3], [-3.2, 0.75], [-1.5, 0.7]], 0.065, M.pod, { s });
    patch(pod, 0, rect(-4.2, -6.8, 0.1, 0.85, 0.25), 0.05, M.pod, { s });
    plates(pod, 6, -4.2, -20.0, { s, rows: [0.05, 0.95], chance: 0.55, material: M.pod, step: 2.2 });
    plates(pod, 5, -4.2, -20.0, { s, rows: [0.05, 0.95], chance: 0.6, material: M.pod, step: 2.4 });
    plates(pod, 3, -13.2, -20.2, { s, rows: [0.1, 0.9], chance: 0.8, material: M.pod, step: 2.2 });
    // Keel tread: the ribbed strip that hides the legs.
    const keel = (z) => (z > -2 ? -5.95 - (-0.2 - z) * 0.333 : z > -4 ? -6.55 - (-2 - z) * 0.425 : z > -12.8 ? -7.4 - ((-4 - z) / 8.8) * 0.3 : z > -15 ? -7.7 + ((-12.8 - z) / 2.2) * 0.6 : -7.1 + ((-15 - z) / 5.4) * 0.15);
    const strip = (z0, z1, w, h, m) => raise(X([[8.72 - w, keel(z0), z0], [8.72 + w, keel(z0), z0], [8.72 + w, keel(z1), z1], [8.72 - w, keel(z1), z1]]), [0, -1, 0], h, m, { bevel: 0 });
    const stops = [-1.0, -2, -4, -8, -12.8, -15, -18, -20.3];
    for (let i = 0; i + 1 < stops.length; i++) strip(stops[i], stops[i + 1], 0.9, 0.04, M.black);
    for (let i = 0; i < 37; i++) {
      const z = -1.4 - i * 0.505;
      if ((z < -7.1 && z > -8.1) || (z < -17.1 && z > -18.1)) continue; // leg wells
      const y = keel(z) - 0.07, m = z < -4 && z > -14 ? M.steel : M.dark;
      const run = [[8.02, y, z], [8.2, y, z], [8.42, y, z - 0.2], [9.02, y, z - 0.2], [9.24, y, z], [9.42, y, z]];
      for (let k = 0; k < 5; k++) bar(X([run[k]])[0], X([run[k + 1]])[0], 0.24, 0.12, m);
    }
    for (const [z0, z1] of [[-6.9, -8.3], [-16.9, -18.3]]) both((e) => bar([(8.72 + e * 0.8) * s, keel(z0) - 0.05, z0], [(8.72 + e * 0.8) * s, keel(z1) - 0.05, z1], 0.14, 0.12, M.steel));
    for (let i = 0; i < 12; i++) { const z = -2.2 - i * 1.5; box(0.1, 0.16, 0.32, 9.86 * s, keel(z) - 0.02, z, M.steel, { bevel: 0.02 }); }

    // White cowl outboard, its collar and tail boom.
    const cowl = body(M.hull, [
      [-1.6, [10.6, -4.62], [11.3, -4.55], [11.62, -4.85], [11.6, -5.35], [11.2, -5.55], [10.6, -5.5]],
      [-3.4, [10.0, -4.1], [11.8, -4.1], [12.5, -4.7], [12.45, -5.6], [11.9, -5.85], [10.1, -5.95]],
      [-6.4, [9.4, -3.62], [11.9, -3.62], [12.95, -4.55], [12.9, -5.7], [11.9, -6.2], [10.0, -6.45]],
      [-10.6, [9.3, -3.62], [11.9, -3.62], [13.1, -4.55], [13.05, -5.7], [12.0, -6.3], [10.0, -6.5]],
    ], { s });
    grille([[10.72, -4.68], [11.28, -4.64], [11.52, -4.88], [11.5, -5.3], [11.18, -5.45], [10.72, -5.42]], -1.58, s, 9);
    stripe(cowl, 1, [[-1.75, 0.0], [-1.75, 1.0]], 0.2, M.trim, { s });
    stripe(cowl, 1, [[-1.7, 0.12], [-3.4, 0.08], [-6.4, 0.05], [-10.3, 0.05]], 0.14, M.trim, { s });
    patch(cowl, 1, [[-1.9, 0.1], [-3.3, 0.08], [-3.3, 0.5], [-1.9, 0.8]], 0.03, M.trim, { s });
    stripe(cowl, 0, [[-10.35, 0.95], [-9.6, 0.86], [-9.4, 0.55]], 0.2, M.trim, { s });
    patch(cowl, 1, [[-3.6, 0.3], [-6.2, 0.16], [-6.2, 0.36], [-3.6, 0.62]], 0.05, M.black, { s });
    patch(cowl, 0, [[-3.8, 0.2], [-6.2, 0.2], [-6.2, 0.85], [-3.8, 0.85]], 0.05, M.hull, { s });
    patch(cowl, 0, [[-6.5, 0.1], [-10.2, 0.1], [-10.2, 0.4], [-9.0, 0.9], [-6.5, 0.9]], 0.05, M.hull, { s });
    patch(cowl, 1, rect(-6.6, -10.2, 0.2, 0.9), 0.04, M.hull, { s });
    patch(cowl, 2, [[-5.2, 0.25], [-10.1, 0.22], [-9.5, 0.5], [-5.6, 0.5]], 0.05, M.black, { s });
    patch(cowl, 2, rect(-5.0, -10.2, 0.02, 0.14), 0.05, M.hull, { s });
    for (const z of [-6.3, -7.9, -8.9, -9.4]) patch(cowl, 2, rect(z + 0.1, z - 0.22, 0.06, 0.12), 0.07, M.black, { s });
    patch(cowl, 3, [[-4.4, 0.15], [-10.3, 0.1], [-10.3, 0.9], [-5.6, 0.9]], 0.05, M.hull, { s });
    const collar = body(M.hull, [
      [-10.3, [9.2, -3.7], [11.8, -3.75], [13.15, -4.7], [13.1, -5.9], [12.1, -6.7], [9.9, -6.85]],
      [-10.7, [9.2, -3.66], [11.8, -3.7], [13.26, -4.68], [13.2, -5.95], [12.1, -6.8], [9.9, -6.95]],
      [-12.2, [9.2, -3.95], [11.5, -4.0], [13.2, -4.95], [13.1, -6.0], [12.0, -6.8], [9.9, -6.95]],
      [-12.9, [9.2, -4.15], [11.0, -4.2], [11.9, -4.7], [11.9, -5.9], [11.2, -6.5], [9.9, -6.7]],
    ], { s });
    louvres(collar, 1, [-10.85, 0.98], [-11.9, 0.02], 0.4, 11, s);
    patch(collar, 0, [[-10.9, 0.55], [-11.9, 0.45], [-11.9, 0.7], [-11.4, 0.9], [-10.9, 0.9]], 0.05, M.dark, { s });
    patch(collar, 2, rect(-10.9, -12.0, 0.1, 0.9), 0.05, M.hull, { s });
    { const q = collar.at(2, -11.0, 0.5, s); box(0.12, 0.12, 0.36, q[0] + 0.05 * s, q[1], q[2], s > 0 ? M.navRed : M.navGreen); }
    body(M.dark, [
      [-12.2, [10.2, -4.3], [11.9, -4.6], [12.9, -5.0], [12.8, -5.85], [11.8, -6.5], [10.2, -6.6]],
      [-13.2, [10.2, -4.4], [11.4, -4.7], [12.2, -5.0], [12.1, -5.7], [11.4, -6.2], [10.2, -6.4]],
    ], { s });
    bar([13.02 * s, -4.98, -12.62], [12.94 * s, -5.84, -12.62], 0.12, 0.2, M.trim); bar([13.0 * s, -4.96, -12.62], [11.9 * s, -4.5, -12.62], 0.12, 0.16, M.trim);
    const boom = body(M.hull, [
      [-12.8, [8.8, -3.95], [10.6, -4.1], [11.5, -4.85], [11.4, -5.5], [10.3, -6.0]],
      [-17.2, [8.8, -4.0], [10.2, -4.05], [11.1, -4.75], [11.0, -5.5], [10.1, -5.95]],
      [-19.0, [8.8, -3.8], [9.9, -3.85], [10.9, -4.6], [10.8, -5.5], [10.0, -5.95]],
      [-21.4, [8.8, -3.85], [9.7, -3.9], [10.5, -4.6], [10.4, -5.5], [9.6, -5.9]],
    ], { s });
    patch(boom, 0, rect(-13.3, -17.0, 0.15, 0.9), 0.05, M.hull, { s });
    patch(boom, 1, rect(-13.4, -17.0, 0.1, 0.85), 0.05, M.hull, { s });
    patch(boom, 1, rect(-17.4, -21.0, 0.1, 0.9), 0.05, M.hull, { s });
    patch(boom, 2, rect(-18.2, -19.5, 0.35, 0.6), 0.04, M.black, { s });
    { const q = boom.at(2, -20.9, 0.2, s); box(0.12, 0.12, 0.3, q[0], q[1], q[2], M.navRed); }
    blade(X([[11.55, -5.75, -12.9], [11.0, -5.85, -16.2], [10.6, -6.25, -15.0], [10.6, -6.6, -13.1]]), 0.2, M.hull);
    // Tail blades of the cowl and the pod.
    blade(X([[9.6, -3.95, -21.3], [10.6, -4.0, -21.3], [10.7, -4.15, -25.0], [10.35, -4.3, -25.1], [9.6, -4.3, -23.0]]), 0.2, M.hull, 1);
    blade(X([[10.5, -4.0, -21.4], [10.75, -4.12, -24.9], [10.6, -4.85, -24.2], [10.4, -4.85, -21.5]]), 0.14, M.hull);
    blade(X([[10.62, -4.25, -23.0], [10.8, -4.28, -24.6], [10.7, -4.7, -24.2], [10.6, -4.6, -22.8]]), 0.1, M.black);
    blade(X([[10.45, -5.2, -20.6], [10.9, -5.3, -24.8], [10.7, -5.45, -24.7], [10.4, -5.75, -22.8], [10.3, -5.7, -20.8]]), 0.14, M.hull);
    blade(X([[8.95, -6.35, -20.8], [9.1, -6.3, -26.0], [8.95, -6.4, -26.9], [8.6, -6.6, -26.0], [8.4, -6.9, -21.2]]), 0.16, M.pod, 1);
    blade(X([[8.1, -3.85, -21.2], [9.3, -3.9, -21.2], [9.5, -3.9, -25.6], [9.2, -3.95, -26.2], [8.3, -3.95, -25.0]]), 0.18, M.pod, 1);
    blade(X([[9.42, -3.9, -22.0], [9.52, -3.95, -25.8], [9.4, -4.85, -25.0], [9.3, -5.0, -22.2]]), 0.14, M.dark);
    // Thrusters in their white panel, and the louvred exhaust plate.
    raise(X([[10.32, -5.9, -15.4], [10.2, -5.86, -20.0], [10.08, -6.45, -19.8], [10.22, -6.75, -17.8], [10.24, -6.75, -15.4]]), [s, -0.2, 0], 0.06, M.hull);
    twin(10.26 * s, -6.24, -18.2, [s, -0.2], 0.85);
    stage([[7.95, -4.12], [8.85, -4.08], [9.45, -4.55], [9.4, -5.6], [8.95, -6.05], [7.0, -6.3], [6.62, -6.0]], -22.45, s, [8.38, -5.02, 0.8], [7.3, -5.72, 0.3]);
    box(2.0, 0.2, 0.8, 8.4 * s, -6.62, -21.4, M.black, { bevel: 0.05 });
    // Bridge between pod and cowl.
    cylinder(0.3, 1.0, 10.4 * s, -5.02, -2.1, M.pod, 'x', { segments: 14 }); cylinder(0.24, 0.5, 10.3 * s, -5.02, -1.75, M.steel, 'x', { segments: 14 });
    turret(10.35 * s, -6.6, -8.2, -1, `TurretBottom${side(s)}`);
    body(M.hull, [[-6.9, [9.9, -6.2], [10.8, -6.2], [10.7, -6.7], [10.0, -6.7]], [-9.4, [9.9, -6.2], [10.8, -6.2], [10.7, -6.7], [10.0, -6.7]]], { s });

    // MARK: Pylon arm from the belly: a broad slab with missile hatches on both faces.
    const g = group('', 5.85 * s, -3.72, 0);
    g.rotation.z = -0.62 * s;
    const armZ = [-7.2, -8.4, -18.0, -20.0];
    const across = [1.5, 2.05, 2.05, 1.6], thick = [0.28, 0.42, 0.42, 0.22];
    skin(armZ.map((z, i) => { const w = across[i], h = thick[i]; return [[-w, -h + 0.1], [-w, h - 0.1], [-w + 0.12, h], [w - 0.12, h], [w, h - 0.1], [w, -h + 0.1], [w - 0.12, -h], [-w + 0.12, -h]].map(([x, y]) => [x, y, z]); }), M.pod, { parent: g, crease: 15 });
    for (const v of [1, -1]) {
      const f = group('', 0, 0.42 * v, 0, g);
      if (v < 0) f.rotation.z = Math.PI;
      box(2.9, 0.1, 9.2, 0, 0, -13.2, M.dark, { parent: f, bevel: 0.03 });
      hatch(f, -10.0, 2.3, 2.1);
      hatch(f, -16.5, 2.3, 2.1);
      for (const z of [-11.7, -14.8]) box(2.8, 0.2, 0.3, 0, 0.06, z, M.black, { parent: f, bevel: 0.05 });
      box(1.8, 0.14, 1.9, 0, 0.06, -13.25, M.pod, { parent: f, bevel: 0.05 });
      slab([[-12.95, 0.06], [-13.55, 0.06], [-13.4, 0.3], [-13.1, 0.3]], -1.4, 1.4, M.dark, { parent: f });
      for (let i = 0; i < 4; i++) box(0.9, 0.1, 0.1, 0.4 * v, 0.16, -12.6 - i * 0.4, M.black, { parent: f });
    }
    for (const z of [-7.9, -18.9]) { cylinder(0.4, 0.8, -2.15 * s, 0, z, M.dark, 'z', { parent: g, segments: 18 }); cylinder(0.24, 0.9, -2.15 * s, 0, z, M.steel, 'z', { parent: g, segments: 14 }); }
    for (const z of [-7.6, -19.1]) { bar([-1.9 * s, -0.62, z], [1.9 * s, -0.7, z], 0.34, 0.14, M.hull, { parent: g }); bar([-1.7 * s, 0.62, z], [1.6 * s, 0.7, z], 0.16, 0.14, M.steel, { parent: g }); }
    // Belly shoulder the arm hangs from.
    body(M.pod, [
      [-7.0, [3.4, -2.2], [4.3, -2.3], [4.6, -2.7], [4.2, -3.1], [3.4, -3.3]],
      [-9.0, [3.4, -1.9], [4.6, -2.0], [5.0, -2.4], [4.5, -3.2], [3.4, -3.5]],
      [-19.0, [3.0, -1.7], [4.6, -1.9], [5.0, -2.3], [4.5, -3.0], [3.0, -3.1]],
      [-22.4, [2.9, -1.7], [3.9, -1.8], [4.2, -2.1], [3.9, -2.5], [2.9, -2.5]],
    ], { s });
    box(0.1, 0.3, 11, 4.95 * s, -2.36, -14.2, M.dark, { bevel: 0.03 });
    cylinder(0.3, 1.4, 3.7 * s, -3.4, -17.0, M.steel, 'z', { segments: 14 }); cylinder(0.2, 1.46, 3.7 * s, -3.4, -17.0, M.dark, 'z', { segments: 14 });
    raise(X([[3.0, -1.85, -22.42], [3.8, -1.95, -22.42], [4.05, -2.12, -22.42], [3.8, -2.4, -22.42], [3.0, -2.4, -22.42]]), [0, 0, -1], 0.03, M.hull);
  });

  // MARK: - Landing gear: two legs under each low pod, folded forward in the keel

  const GROUND = -9.65, HINGE = -6.85;
  for (const [name, x, z] of [['Gear_RF', 8.72, -7.7], ['Gear_LF', -8.72, -7.7], ['Gear_RB', 8.72, -17.7], ['Gear_LB', -8.72, -17.7]]) {
    const leg = group(name, x, HINGE, z);
    leg.rotation.x = -Math.PI / 2;
    const l = HINGE - GROUND;
    cylinder(0.22, 1.35, 0, 0, 0, M.dark, 'x', { parent: leg, segments: 12 });
    for (const e of [-0.4, 0, 0.4]) {
      cylinder(0.16, 1.3, e, -0.62, 0, M.dark, 'y', { parent: leg, segments: 12 });
      cylinder(0.11, 1.4, e, -1.5, 0, M.steel, 'y', { parent: leg, segments: 12 });
      cylinder(0.19, 0.3, e, -1.2, 0, M.steel, 'y', { parent: leg, segments: 12 });
      cylinder(0.17, 0.3, e, -l + 0.55, 0, M.hull, 'y', { parent: leg, segments: 12 });
    }
    both((e) => { bar([e * 0.58, -0.15, 0.1], [e * 0.58, -l + 0.5, 0.75], 0.1, 0.16, M.steel, { parent: leg }); });
    box(1.25, 0.2, 0.3, 0, -1.0, 0, M.black, { parent: leg, bevel: 0.05 });
    // Tread shoe, longer ahead of the leg.
    slab([[-0.42, -l + 0.12], [-0.3, -l], [2.2, -l], [2.5, -l + 0.14], [2.2, -l + 0.32], [0.45, -l + 0.42], [-0.3, -l + 0.42]], -0.68, 0.68, M.black, { parent: leg, bevel: 0.06 });
    for (let i = 0; i < 5; i++) box(1.5, 0.16, 0.3, 0, -l + 0.16, 0.05 + i * 0.48, M.dark, { parent: leg, bevel: 0.05 });
    both((e) => box(0.1, 0.12, 2.0, e * 0.45, -l + 0.42, 1.1, M.steel, { parent: leg, turn: [0.05, 0, 0], bevel: 0.03 }));
  }

  return bake(THREE, root, {
    moving: ['Ramp', 'Gear_RF', 'Gear_LF', 'Gear_RB', 'Gear_LB'],
    share: { Gear_LF: 'Gear_RF', Gear_RB: 'Gear_RF', Gear_LB: 'Gear_RF' },
    // The hold, shut until the ramp opens; the wall seen in the slits around the round doors.
    keep: (x, y, z) => (Math.abs(x) < 3.5 && z < 1.3 && z > -9.1 && y > -4.2 && y < -1.6)
      || (Math.abs(x) > 5.2 && Math.abs(x) < 5.8 && z < 1.2 && z > -3.2 && Math.abs(y) < 1.8),
    noShadow: ['Glass', 'Lamp', 'Screen', 'Display', 'Duct', 'NavRed', 'NavGreen', 'Skylight'],
    maxEdge: 2.6,
    uv: (material, p, n) => boxMap(p, n),
  });
}
