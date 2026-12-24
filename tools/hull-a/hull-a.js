// MISC Hull A of the web app, modelled by hand from public views of the ship: every outline below was
// measured in metres on straight views. No game asset, texture, logo or lettering is used; hidden parts
// and most of the inside are invented. Shown with its spindle extended and its 64 SCU of cargo.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). 30.3 m from nose to tail.
// Named nodes for the app: "Ramp" (round airlock door, port: half a turn about X carries it aft),
// "Gear_F/R/L/B" (legs folded backward in the keel; −X stands them up), "Foot_*" (keeps each foot level),
// "Bay_*" (gear doors). The material "EngineGlow" lights up with engine power.

import { detailKit, bake, clamp, smooth, curve, rounded } from '../asgard/detail.js';

const lerp = (a, b, t) => a + (b - a) * t;
const GROUND = -4.2;

/** Smooth open curve through points of any dimension, n steps a span. */
function spline(points, n = 6) {
  const out = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(b.map((_, j) => {
        // Cardinal spline with a mild tension: no bumps next to tight corners.
        const m0 = (c[j] - a[j]) * 0.38, m1 = (d[j] - b[j]) * 0.38, t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * b[j] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[j] + (t3 - t2) * m1;
      }));
    }
  }
  out.push([...points.at(-1)]);
  return out;
}

/** Polyline walked by length: at(s) → point and unit normal (left of the walk turned outward by `side`). */
function path(points, side = 1) {
  const l = [0];
  for (let i = 1; i < points.length; i++) l.push(l[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const normal = points.map((_, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], n = [(a[1] - b[1]) * side, (b[0] - a[0]) * side], q = Math.hypot(...n) || 1;
    return n.map((v) => v / q);
  });
  const at = (s) => {
    let i = 1;
    while (i < l.length - 1 && l[i] < s) i++;
    const t = (s - l[i - 1]) / (l[i] - l[i - 1]), T = clamp(t);
    return { p: points[i].map((v, j) => lerp(points[i - 1][j], v, t)), n: normal[i].map((v, j) => lerp(normal[i - 1][j], v, T)) };
  };
  return { at, length: l.at(-1) };
}

/** Brushed grey metal, drawn here: soft panels, seams, rivets, scuffs. Tiles every 4 m. */
function metalTexture(THREE) {
  const size = 1024, px = size / 4, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  let seed = 77;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#dcdddd'; g.fillRect(0, 0, size, size);
  const panels = [];
  const split = (x, y, w, h, d) => {
    if (d > 3 || (w < 1.5 * px && h < 1.5 * px)) { panels.push([x, y, w, h]); return; }
    const t = 0.35 + 0.3 * rnd();
    if (w > h) { split(x, y, Math.round(w * t), h, d + 1); split(x + Math.round(w * t), y, w - Math.round(w * t), h, d + 1); } else { split(x, y, w, Math.round(h * t), d + 1); split(x, y + Math.round(h * t), w, h - Math.round(h * t), d + 1); }
  };
  split(0, 0, size, size, 0);
  for (const [x, y, w, h] of panels) { const t = 208 + Math.floor(rnd() * 22); g.fillStyle = `rgb(${t},${t},${t + 1})`; g.fillRect(x, y, w, h); }
  const wrap = (x, y, r, draw) => { for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) { g.save(); g.translate(x + dx, y + dy); draw(); g.restore(); } };
  for (let i = 0; i < 130; i++) { const r = 25 + rnd() * 120, c = rnd() < 0.5 ? '70,72,76' : '255,255,255', a = 0.04 + rnd() * 0.09, s = 0.3 + rnd(); wrap(rnd() * size, rnd() * size, r * 1.4, () => { g.rotate(rnd() * 3); g.scale(s, 1); const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(-r, -r, 2 * r, 2 * r); }); }
  for (let i = 0; i < 700; i++) { const l = 5 + rnd() * 40, a = rnd() * 3.1, light = rnd() < 0.65, o = 0.06 + rnd() * 0.16; wrap(rnd() * size, rnd() * size, 50, () => { g.rotate(a); g.fillStyle = light ? `rgba(255,255,255,${o})` : `rgba(40,42,46,${o})`; g.fillRect(0, 0, l, 1); }); }
  for (const [x, y, w, h] of panels) {
    for (const [a, b, c, d] of [[x, y, w, 0], [x, y, 0, h]]) {
      g.fillStyle = 'rgba(22,24,28,0.62)'; g.fillRect(a - 1, b - 1, c || 2, d || 2);
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(a + (d ? 1.2 : 0), b + (c ? 1.2 : 0), c || 1, d || 1);
      if (rnd() < 0.5) { g.fillStyle = 'rgba(30,32,36,0.4)'; for (let i = 14; i < (c || d) - 8; i += 26) { g.beginPath(); g.arc(a + (c ? i : 7), b + (d ? i : 7), 1.5, 0, 7); g.fill(); } }
    }
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.mimeType = 'image/jpeg';
  return t;
}

/** Three faces of a freight crate side by side: end (seen from the nose), top, side. */
function crateTexture(THREE) {
  const s = 256, canvas = document.createElement('canvas');
  canvas.width = s * 4; canvas.height = s;
  const g = canvas.getContext('2d');
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grey = '#6b6e70', edge = '#4a4c4e';
  const strap = (a, b, w) => { for (const [c, q] of [[edge, w + 5], [grey, w]]) { g.strokeStyle = c; g.lineWidth = q; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } };
  const plate = (x, y, w, h) => { g.fillStyle = edge; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = grey; g.fillRect(x, y, w, h); };
  for (let f = 0; f < 4; f++) {
    g.save(); g.beginPath(); g.rect(f * s, 0, s, s); g.clip(); g.translate(f * s, 0);
    g.fillStyle = '#cf9a10'; g.fillRect(0, 0, s, s);
    if (f === 0 || f === 1) {
      strap([28, 34], [92, 98], 12); strap([228, 34], [164, 98], 12); strap([28, 222], [92, 158], 12); strap([228, 222], [164, 158], 12);
      if (f === 0) plate(76, 92, 104, 72); else plate(92, 76, 72, 104);
      plate(0, 26, s, 16); plate(0, 214, s, 16);
      g.strokeStyle = '#2f3133'; g.lineWidth = 3; for (const y of [34, 222]) for (const x of [70, 160]) g.strokeRect(x - 16, y - 4, 40, 8);
      g.fillStyle = '#c5c7c6'; g.fillRect(150, 108, 18, 34); g.fillStyle = '#c4622c'; g.fillRect(168, 108, 7, 34);
      g.strokeStyle = '#e8c838'; g.lineWidth = 4; g.beginPath(); g.moveTo(94, 144); g.lineTo(122, 144); g.lineTo(108, 118); g.closePath(); g.stroke();
      g.strokeStyle = 'rgba(120,84,0,0.6)'; g.lineWidth = 3; g.strokeRect(98, 60, 60, 10); g.strokeRect(98, 184, 60, 10);
    } else if (f === 2) {
      for (const x of [108, 148]) strap([x, 20], [x, 236], 12);
      for (const e of [-1, 1]) { const c = 128 + 20 * e, o = 128 + 100 * e; strap([c, 118], [o, 60], 11); strap([c, 138], [o, 196], 11); }
      plate(0, 14, s, 20); plate(0, 222, s, 20);
    }
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(50,38,10,${rnd() * 0.16})`; g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 1 + rnd() * 12, 1 + rnd() * 4, rnd() * 3, 0, 7); g.fill(); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.mimeType = 'image/jpeg';
  return t;
}

// MARK: Measured shapes

// Half sections of the forward hull: [x, y] from the top centre line round to the bottom one, by z.
const SECTIONS = [
  [12.25, [0, 1.66], [0.7, 1.6], [1.25, 1.36], [1.6, 1.0], [1.83, 0.45], [1.92, -0.2], [1.92, -0.9], [1.8, -1.42], [1.45, -1.82], [0, -1.92]],
  [11, [0, 1.8], [0.8, 1.72], [1.4, 1.46], [1.8, 1.04], [2.02, 0.45], [2.1, -0.2], [2.1, -0.95], [1.95, -1.55], [1.5, -2.0], [0, -2.1]],
  [9.6, [0, 1.94], [0.9, 1.84], [1.5, 1.56], [1.95, 1.18], [2.2, 0.6], [2.27, -0.2], [2.27, -1.0], [2.1, -1.65], [1.6, -2.2], [0, -2.3]],
  [9.05, [0, 1.95], [0.92, 1.85], [1.53, 1.6], [2.0, 1.24], [2.26, 0.7], [2.33, -0.2], [2.33, -1.05], [2.18, -1.75], [1.65, -2.35], [0, -2.4]],
  [8.2, [0, 1.5], [0.8, 1.42], [1.4, 1.24], [2.05, 1.22], [2.32, 0.85], [2.4, -0.2], [2.4, -1.1], [2.28, -1.9], [1.72, -2.52], [0, -2.55]],
  [7.2, [0, 1.25], [0.8, 1.2], [1.4, 1.14], [2.06, 1.18], [2.34, 0.88], [2.42, -0.2], [2.42, -1.2], [2.3, -2.0], [1.75, -2.6], [0, -2.65]],
  [5.5, [0, 1.2], [0.8, 1.16], [1.4, 1.1], [2.06, 1.1], [2.34, 0.8], [2.42, -0.2], [2.42, -1.2], [2.28, -1.95], [1.85, -2.35], [0, -2.5]],
  [-0.4, [0, 1.2], [0.8, 1.16], [1.4, 1.1], [2.02, 1.02], [2.3, 0.75], [2.38, -0.2], [2.38, -1.2], [2.22, -1.95], [1.85, -2.35], [0, -2.5]],
  [-1.25, [0, 1.2], [0.8, 1.16], [1.4, 1.05], [1.85, 0.9], [2.08, 0.6], [2.14, -0.2], [2.14, -1.15], [1.98, -1.8], [1.6, -2.2], [0, -2.3]],
];
const sectionAt = (z) => {
  let i = 1;
  while (i < SECTIONS.length - 1 && SECTIONS[i][0] > z) i++;
  const [a, b] = [SECTIONS[i - 1], SECTIONS[i]], t = clamp((a[0] - z) / (a[0] - b[0]));
  return a.slice(1).map((p, k) => p.map((v, j) => lerp(v, b[k + 1][j], t)));
};
const fineCache = new Map();
const fineSection = (z) => {
  const key = Math.round(z * 100);
  if (!fineCache.has(key)) fineCache.set(key, spline(sectionAt(key / 100), 3));
  return fineCache.get(key);
};
/** Half width of the hull at height y. */
const side = (z, y) => {
  const s = fineSection(clamp(z, -1.25, 12.25));
  let best = 0;
  for (let i = 1; i < s.length; i++) {
    const [a, b] = [s[i - 1], s[i]];
    if ((a[1] - y) * (b[1] - y) <= 0 && Math.abs(a[1] - b[1]) > 1e-6) best = Math.max(best, lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])));
  }
  return best;
};

// Cockpit: outline seen from above (half), then how far each height stands back from it.
const PLAN = path(spline([[0, 15.05], [0.42, 14.97], [0.82, 14.7], [1.12, 14.34], [1.36, 13.9], [1.53, 13.4], [1.67, 12.9], [1.82, 12.4], [1.95, 11.9], [2.02, 11.5]], 5), 1);
const BACK = curve([[-1.95, 1.6], [-1.8, 0.95], [-1.62, 0.5], [-1.3, 0.17], [-0.95, 0.03], [-0.35, 0], [0.2, 0.07], [0.6, 0.24], [0.85, 0.46], [1.02, 0.72], [1.15, 1.05], [1.3, 1.6]]);
const TIGHT = curve([[-1.95, 0.78], [-1.7, 0.89], [-1.3, 0.96], [-0.7, 1], [0.1, 1], [0.6, 0.95], [1.0, 0.86], [1.2, 0.8]]);
/** Point of the cockpit surface: s = metres round from the nose tip, y = height, d = off the surface. */
const nose = (s, y, d = 0) => {
  const e = Math.sign(s) || 1, { p, n } = PLAN.at(Math.abs(s));
  const f = Math.pow(clamp((p[1] - 12) / 3.05), 0.8);
  return [(p[0] * TIGHT(y) - n[0] * -d) * e, y, p[1] - BACK(y) * f + n[1] * d];
};
const wingTop = (x) => 1.24 - 0.3 * (Math.abs(x) - 2.15);

export function buildHullA(THREE) {
  const metal = metalTexture(THREE), crates = crateTexture(THREE);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.45, roughness: 0.46, ...extra });
  const M = {
    hull: mat('Hull', 0x74777b, { map: metal, metalness: 0.55, roughness: 0.42 }),
    panel: mat('Panel', 0x5a5d61, { map: metal }),
    dark: mat('Dark', 0x3a3c40, { map: metal }),
    frame: mat('Frame', 0x26282b, { metalness: 0.4, roughness: 0.5 }),
    black: mat('Black', 0x0d0e10, { metalness: 0.2, roughness: 0.8 }),
    gear: mat('Gear', 0x33363a, { metalness: 0.6, roughness: 0.42 }),
    steel: mat('Steel', 0xb4b7ba, { metalness: 0.8, roughness: 0.32 }),
    pale: mat('Pale', 0xa9adb1, { map: metal, metalness: 0.5, roughness: 0.4 }),
    white: mat('White', 0xb9bab7, { metalness: 0.1, roughness: 0.6, emissive: 0x3a3b3a }),
    orange: mat('Orange', 0xd9951f, { metalness: 0.1, roughness: 0.55 }),
    seat: mat('Seat', 0x23252a, { metalness: 0.05, roughness: 0.9 }),
    maroon: mat('Maroon', 0x6d3b33, { metalness: 0.1, roughness: 0.7 }),
    crate: mat('Crate', 0xffffff, { map: crates, metalness: 0.15, roughness: 0.55 }),
    strap: mat('Strap', 0x6d7072, { metalness: 0.5, roughness: 0.5 }),
    glass: mat('Glass', 0x18202a, { metalness: 0.6, roughness: 0.06, transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xf4f8ff, emissiveIntensity: 1.6 }),
    cyan: mat('Cyan', 0x7fd4ee, { emissive: 0x35b6e6, emissiveIntensity: 1.2 }),
    red: mat('NavRed', 0xff4030, { emissive: 0xff2a18, emissiveIntensity: 1.6 }),
    screen: mat('Screen', 0x2b87b8, { emissive: 0x2a8fd0, emissiveIntensity: 1.1 }),
    glow: mat('EngineGlow', 0x3aa4e6, { emissive: 0x1f86dc, emissiveIntensity: 1.1 }),
  };
  const root = new THREE.Group();
  root.name = 'MiscHullA';

  /** detail.js helpers bound to a group, plus plates bent over a surface, pipes and small parts. */
  const kitFor = (base) => {
    const k = detailKit(THREE, base);
    const lathe = (profile, ...rest) => {
      let sum = 0;
      for (let i = 1; i < profile.length; i++) sum += (profile[i][0] + profile[i - 1][0]) * (profile[i][1] - profile[i - 1][1]);
      return k.lathe(sum < 0 ? [...profile].reverse() : profile, ...rest);
    };
    /** Plate of outline [u, v], between offsets d0 and d1, carried by fn(u, v, d) → [x, y, z]. */
    const bent = (outline, fn, d0, d1, m, { cell = 0.25, round = 0.03, crease = 34, ...o } = {}) => {
      const mesh = k.shell(outline, d1, d0, m, { cell, round, crease, ...o });
      const p = mesh.geometry.attributes.position;
      const [cu, cv] = [0, 1].map((i) => outline.reduce((s, q) => s + q[i], 0) / outline.length);
      const O = fn(cu, cv, 0), diff = (a) => a.map((v, i) => v - O[i]);
      const [A, B, C] = [diff(fn(cu + 0.01, cv, 0)), diff(fn(cu, cv, 0.01)), diff(fn(cu, cv + 0.01, 0))];
      const det = A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0]);
      for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn(p.getX(i), p.getZ(i), p.getY(i)));
      if (det < 0) for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...a); }
      return mesh;
    };
    const tube = (points, r, m, { parent = base, sides = 8, tight = 0.1 } = {}) => {
      const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', tight);
      const t = new THREE.Mesh(new THREE.TubeGeometry(line, Math.max(4, Math.ceil(line.getLength() / Math.max(0.16, r * 3))), r, r < 0.06 ? Math.min(sides, 6) : sides).toNonIndexed(), m);
      t.userData.crease = 50;
      parent.add(t);
      return t;
    };
    /** Ram from a to b: sleeve on the first part, bright rod on the rest. */
    const ram = (a, b, r, o = {}) => {
      const c = a.map((v, i) => lerp(v, b[i], 0.55));
      for (const [p, q, w, m] of [[a, c, r, M.gear], [c, b, r * 0.6, M.steel]]) {
        const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), g = k.cylinder(w, A.distanceTo(B), 0, 0, 0, m, 'y', { segments: 12, ...o });
        g.position.copy(A).add(B).multiplyScalar(0.5);
        g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
      }
    };
    // Thin rods keep plain ends and few sides: nobody sees more, and the file stays light.
    const cylinder = (r, l, x, y, z, m, axis, o = {}) => k.cylinder(r, l, x, y, z, m, axis, r < 0.13 ? { ...o, segments: Math.min(o.segments ?? 12, r < 0.07 ? 8 : 12), bevel: 0 } : o);
    const box = (w, h, l, x, y, z, m, o = {}) => {
      if (Math.max(w, h, l) > 0.8) return k.box(w, h, l, x, y, z, m, o);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m);
      b.userData.crease = 20; b.position.set(x, y, z);
      if (o.turn) b.rotation.set(...o.turn);
      (o.parent ?? base).add(b);
      return b;
    };
    return { ...k, box, cylinder, lathe, bent, tube, ram };
  };
  const K = kitFor(root);
  /** Builds the same thing on both sides: written for port, mirrored for starboard. */
  const both = (fn) => {
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      g.scale.x = s;
      root.add(g);
      fn(kitFor(g), s);
    }
  };
  /** Plate on the port flank, outline [z, y]. */
  const flank = (k, points, d0, d1, m, o = {}) => k.bent(points.map(([z, y]) => [y, z]), (y, z, d) => [side(z, y) + d, y, z], d0, d1, m, o);
  /** Removes the triangles whose centre passes the test. */
  const cut = (mesh, test) => {
    const p = mesh.geometry.attributes.position.array, out = [];
    for (let i = 0; i < p.length; i += 9) if (!test((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3)) out.push(...p.slice(i, i + 9));
    mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    return mesh;
  };
  const circle = (cx, cy, r, n = 28, from = 0, to = 2 * Math.PI) => Array.from({ length: n + (to - from < 6.28 ? 1 : 0) }, (_, i) => { const a = from + ((to - from) * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

  // MARK: Forward hull
  const RING = [7.2, -0.5]; // z, y of the round doors
  const zs = [];
  for (let z = 12.25; z > -1.2; z -= z > 5 ? 0.32 : 0.55) zs.push(z);
  zs.push(-1.25);
  const body = K.skin(zs.map((z) => { const h = fineSection(z); return [...h.map(([x, y]) => [x, y, z]), ...h.slice(1, -1).reverse().map(([x, y]) => [-x, y, z])]; }), M.hull, { crease: 32 });
  cut(body, (x, y, z) => x > 1.6 && Math.hypot(z - RING[0], y - RING[1]) < 1.12);

  // Keel: dark tray under the hull with a sunken channel between two lobes.
  const keelLow = curve([[11.95, -2.3], [10, -2.6], [8.7, -2.84], [7.2, -3.08], [5, -2.98], [2, -2.86], [-0.5, -2.76], [-1.1, -2.45], [-1.45, -2.1]]);
  const keel = (x, z) => {
    const a = Math.abs(x), l = keelLow(z);
    const channel = smooth(0.75, 0.52, a) * smooth(7.75, 7.2, z) * 0.24;
    return l + channel + 0.55 * Math.pow(smooth(1.35, 2.15, a), 1.5);
  };
  const keelLine = [[0.85, 11.95], [1.25, 11.65], [1.42, 9.7], [1.7, 8], [1.95, 6.6], [2.03, 5.4], [2.05, 4.5], [2.05, -0.9], [1.85, -1.4]];
  K.shell([...keelLine, ...[...keelLine].reverse().map(([x, z]) => [-x, z])], (x, z) => Math.max(-2.05, keel(x, z) + 0.1), keel, M.dark, { cell: 0.25, round: 0.09 });
  both((k) => {
    const low = (x, z, d) => [x, keel(x, z) - d, z];
    k.bent(rounded([[1.0, 5.9], [1.86, 5.9], [1.86, -0.95], [1.0, -0.95]], 0.1), low, -0.02, 0.025, M.panel, { cell: 0.3 });
    for (const z of [2.6, 0.6]) k.box(0.05, 0.05, 0.4, 1.35, keel(1.35, z) - 0.09, z, M.steel);
    k.bent([[0.78, 7.3], [0.84, 7.3], [0.84, -1.0], [0.78, -1.0]], low, -0.02, 0.02, M.steel, { round: 0, cell: 1 });
  });
  K.bent(rounded([[-0.5, 6.95], [0.5, 6.95], [0.5, -0.9], [-0.5, -0.9]], 0.2), (x, z, d) => [x, keel(x, z) - d, z], -0.02, 0.03, M.panel, { cell: 0.4 });
  K.box(0.32, 0.05, 0.08, 0, keel(0, 6.75) - 0.04, 6.75, M.cyan);
  for (const x of [-0.17, 0.17]) K.box(0.05, 0.04, 1.4, x, keel(0, 5.6) - 0.035, 5.7, M.black);
  K.box(0.2, 0.05, 0.36, 0, keel(0, 0.3) - 0.03, 0.3, M.black);

  both((k, s) => {
    // Flank skin: its upper edge is the long arch running from the wing down round the cockpit.
    const arch = spline([[5.3, 1.02], [6.4, 1.26], [7.4, 1.3], [8.4, 1.14], [10, 0.74], [11.6, 0.34], [12.5, 0.08], [12.95, -0.26], [13.1, -0.75], [12.95, -1.24], [12.4, -1.5], [11.2, -1.72], [10, -1.96], [9.1, -2.06], [8.5, -2.3], [7.9, -2.56], [7.2, -2.64], [6.5, -2.55], [5.9, -2.34], [5.3, -2.3]], 3);
    const open = s > 0 ? (m) => cut(m, (x, y, z) => Math.hypot(z - RING[0], y - RING[1]) < 1.12) : (m) => m;
    const flat = (z, y, d) => { const lim = 12.2; return z > lim ? (() => { const S = path2(z); return [lerp(side(lim, y), S * TIGHT(clamp(y, -1.9, 1.2)), smooth(lim, lim + 0.3, z)) + d, y, z]; })() : [side(z, y) + d, y, z]; };
    const path2 = (z) => { for (let q = 0; q < 6; q += 0.05) { const { p } = PLAN.at(q); if (p[1] < z) return p[0]; } return 2; };
    open(k.bent(arch.map(([z, y]) => [y, z]), (y, z, d) => flat(z, y, d), -0.12, 0.09, M.hull, { cell: 0.36, round: 0.07 }));
    // Bright bead on the edge of the arch.
    k.tube(arch.slice(1, 34).filter((_, i) => i % 2 === 0).map(([z, y]) => { const p = flat(z, y, 0.03); return p; }), 0.075, M.hull, { sides: 8 });

    // Aft of the round door: sunken dark wall with its big hatch, rails above and below.
    flank(k, [[6.0, 0.78], [0.75, 0.62], [0.75, -1.75], [6.0, -1.75]], -0.05, 0.02, M.dark, { cell: 0.4 });
    flank(k, rounded([[4.95, 0.1], [1.6, 0.1], [1.6, -1.45], [4.95, -1.45]], 0.14), 0, 0.06, M.panel, { cell: 0.4 });
    for (let i = 0; i < 6; i++) k.box(0.05, 0.05, 0.13, 2.5, -0.92 - i * 0.075, 4.72, M.black);
    for (const z of [4.55, 2.05]) k.box(0.04, 0.05, 0.2, 2.43, 0.22, z, M.red);
    for (const z of [3.9, 2.65]) k.box(0.02, 0.035, 0.5, 2.43, 0.22, z, M.orange);
    flank(k, [[6.4, -1.5], [1.62, -1.5], [1.62, -1.95], [6.4, -1.95]], -0.05, 0.12, M.hull, { cell: 0.5 });
    flank(k, [[5.7, -1.62], [3.75, -1.62], [3.75, -1.82], [5.7, -1.82]], 0.1, 0.13, M.black, { round: 0, cell: 0.5 });
    for (let z = 5.6; z > 3.8; z -= 0.18) k.box(0.05, 0.13, 0.055, side(z, -1.72) + 0.12, -1.72, z, M.gear);
    flank(k, [[3.65, -1.62], [2.0, -1.62], [2.0, -1.82], [3.65, -1.82]], 0.1, 0.14, M.pale, { cell: 0.5, round: 0.02 });
    flank(k, [[6.4, 0.9], [4.9, 0.86], [4.4, 0.7], [6.0, 0.7]], -0.05, 0.12, M.gear, { cell: 0.5 });
    for (let z = 5.9; z > 4.7; z -= 0.2) k.box(0.05, 0.07, 0.05, side(z, 0.8) + 0.13, 0.8, z, M.black);
    // Curved door track.
    for (const r of [1.62, 2.02]) flank(k, [...circle(RING[0], RING[1], r, 12, Math.PI - 0.62, Math.PI + 0.62), ...circle(RING[0], RING[1], r - 0.05, 12, Math.PI - 0.62, Math.PI + 0.62).reverse()], 0, 0.05, M.gear, { round: 0 });

    // Aft shoulder block, with its bright cut-out light and hatches.
    flank(k, [[0.8, 0.3], [0.5, 0.52], [-0.55, 0.55], [-0.6, 0.12], [0.1, -0.12], [0.2, -0.25], [0.2, -0.65], [0.1, -0.78], [-0.6, -1.0], [-1.2, -0.95], [-1.25, -1.6], [-1.0, -2.0], [1.62, -2.0], [1.62, -1.6], [1.25, -1.35], [0.8, -1.05]], -0.05, 0.13, M.hull, { cell: 0.3, round: 0.04 });
    flank(k, [[0.12, -0.2], [-1.05, -0.18], [-1.05, -0.8], [0.12, -0.7]], -0.05, 0.05, M.pale, { cell: 0.4 });
    flank(k, [[0.14, -0.24], [0.02, -0.24], [0.02, -0.68], [0.14, -0.68]], 0.03, 0.09, M.cyan, { round: 0 });
    for (const [z, y, w, h] of [[0.52, -0.14, 0.3, 0.14], [0.52, -0.8, 0.3, 0.14], [0.58, -1.52, 0.18, 0.26], [0.3, -1.52, 0.18, 0.26], [-0.21, -1.67, 0.62, 0.58]]) flank(k, rounded([[z + w / 2, y + h / 2], [z - w / 2, y + h / 2], [z - w / 2, y - h / 2], [z + w / 2, y - h / 2]], 0.05), 0.12, 0.16, M.gear, { round: 0.015 });
    for (const z of [-0.08, -0.34]) flank(k, rounded([[z + 0.1, -1.55], [z - 0.1, -1.55], [z - 0.1, -1.78], [z + 0.1, -1.78]], 0.04), 0.15, 0.19, M.dark, { round: 0.015 });

    // MARK: Round door housing
    const [cz, cy] = RING;
    const disc = (profile, m, o = {}) => k.lathe(profile, 0, cy, cz, m, 'x', { segments: 48, crease: 30, ...o });
    disc([[1.02, 1.9], [1.62, 1.9], [1.72, 2.3], [1.66, 2.56], [1.5, 2.66], [1.43, 2.68], [1.42, 2.8], [1.39, 2.9], [1.32, 2.95], [1.22, 2.95], [1.13, 2.91], [1.1, 2.84], [1.02, 2.84], [1.02, 1.9]], M.hull);
    disc([[1.425, 2.66], [1.44, 2.66], [1.44, 2.7], [1.425, 2.7]], M.black);

    // MARK: Cheek pods with twin thrusters
    const podAt = (z) => { const t = (12.25 - z) / 3.3; const o = curve([[0, 2.66], [0.1, 2.74], [0.55, 2.76], [0.8, 2.68], [1, 2.52]])(t), u = curve([[0, 0.12], [0.12, 0.2], [0.4, 0.2], [1, 0.0]])(t), l = curve([[0, -1.22], [0.12, -1.32], [0.45, -1.34], [1, -1.12]])(t); return { z, p: [[1.8, u - 0.06], [lerp(1.8, o, 0.72), u, 0.12], [o, u - 0.3, 0.2], [o + 0.02, l + 0.3, 0.2], [lerp(1.8, o, 0.72), l, 0.12], [1.8, l + 0.06]] }; };
    const pz = [12.0, 11.75, 11.4, 11.0, 10.5, 10, 9.6, 9.25, 8.95];
    k.loft(pz.map(podAt), M.hull, { crease: 30, steps: 3 });
    const grown = (z, g) => { const s2 = podAt(z); return { z, p: s2.p.map(([x, y, r]) => [x + (x > 2 ? g : 0), y + (y > -0.55 ? g : -g), r]) }; };
    k.loft([11.8, 11.25].map((z) => grown(z, 0.02)), M.dark, { crease: 30, steps: 4 });
    k.loft([grown(12.16, -0.03), grown(12.05, 0.02), grown(11.9, 0.02)], M.hull, { crease: 30, steps: 4 });
    k.box(0.6, 1.02, 0.06, 2.24, -0.56, 12.155, M.black, { bevel: 0.02 });
    for (const y of [-0.31, -0.81]) {
      k.lathe([[0.235, -0.05], [0.235, 0.05], [0.2, 0.07], [0.17, 0.03], [0.17, -0.05]], 2.25, y, 12.2, M.gear, 'z', { segments: 24 });
      k.lathe([[0.17, 0.0], [0.13, 0.03], [0.12, 0], [0.09, 0.02], [0.08, -0.01], [0, -0.01]], 2.25, y, 12.2, M.cyan, 'z', { segments: 20 });
      k.lathe([[0.07, 0], [0.055, 0.05], [0, 0.055]], 2.25, y, 12.2, M.gear, 'z', { segments: 12 });
    }
    const slot = (x, y, z, r = 0) => { const g = k.group('Slot', x, y, z); g.rotation.z = r; k.slab(rounded([[-0.36, -0.12], [0.36, -0.12], [0.36, 0.12], [-0.36, 0.12]], 0.12, 4), -0.03, 0.035, M.frame, { parent: g, bevel: 0.02 }); k.slab(rounded([[-0.26, -0.05], [0.26, -0.05], [0.26, 0.05], [-0.26, 0.05]], 0.05, 4), 0.03, 0.045, M.steel, { parent: g, bevel: 0.005 }); };
    slot(2.77, -0.6, 10.62); slot(1.68, 1.33, 10.75, 0.85); slot(1.9, -1.8, 10.7, -0.75);
    for (const z of [10.78, 11.25]) k.lathe([[0.18, 0], [0.18, -0.04], [0.13, -0.05], [0.12, -0.01], [0, -0.01]], 2.33, -1.34, z, M.gear, 'y', { segments: 18 });

    // MARK: Upper wing
    const edge = rounded([[1.9, 6.95], [2.25, 6.85, 0.3], [2.7, 6.25, 0.2], [4.58, 3.72, 0.2], [4.74, 3.4, 0.2], [4.74, 0.4, 0.2], [4.5, 0.02, 0.2], [3.98, -0.45, 0.2], [2.5, -1.12, 0.2], [1.9, -1.2]], 0.1, 4);
    const thick = (x) => lerp(0.4, 0.17, smooth(2.1, 3.6, Math.abs(x)));
    k.shell(edge, (x) => wingTop(x), (x) => wingTop(x) - thick(x), M.hull, { cell: 0.45, round: 0.08 });
    const over = (x, z, d) => [x, wingTop(x) + d, z];
    // Dark inlay behind the leading edge, orange line, lights, walkway mark.
    k.bent([[2.42, 6.42], [2.52, 6.27], [4.3, 3.72], [4.42, 3.5], [4.42, 0.62], [4.24, 0.62], [4.24, 3.42], [2.42, 6.02]], over, -0.02, 0.012, M.dark, { round: 0, cell: 0.4 });
    k.bent([[2.42, 6.02], [4.24, 3.42], [4.24, 0.62], [4.2, 0.62], [4.2, 3.4], [2.42, 5.96]], over, -0.02, 0.016, M.orange, { round: 0, cell: 0.5 });
    k.bent([[4.52, 0.6], [4.5, 0.46], [3.66, 0.12], [3.66, 0.27]], over, -0.02, 0.03, M.cyan, { round: 0 });
    k.bent([[3.35, -0.5], [2.35, -0.93], [1.95, -0.95], [1.95, -1.0], [2.36, -0.98], [3.35, -0.56]], over, -0.02, 0.014, M.orange, { round: 0, cell: 0.5 });
    k.bent([[4.02, 5.0], [4.0, 5.0], [2.3, -0.62], [2.34, -0.62], [3.62, 0.13], [3.64, 0.13]].slice(2), over, -0.02, 0.012, M.dark, { round: 0 });
    for (const [x, z] of [[3.55, 2.8], [3.13, 2.8]]) k.box(0.04, 0.02, 0.3, x, wingTop(x) + 0.005, z, M.black, { turn: [0, 0, -0.29] });
    // Lower fin.
    const fy = (x) => -1.98 - 0.56 * (x - 2.0);
    k.shell(rounded([[1.9, 4.95], [2.25, 4.75, 0.15], [3.72, 2.5, 0.25], [3.78, 2.2, 0.2], [3.78, -0.3, 0.25], [3.35, -0.55, 0.15], [2.1, 0.1], [1.9, 0.1]], 0.08, 3), (x) => fy(x), (x) => fy(x) - lerp(0.22, 0.12, smooth(2, 3.4, x)), M.hull, { cell: 0.5, round: 0.055 });
    k.bent([[2.3, 4.2], [3.5, 2.35], [3.5, 0.15], [2.3, 0.15]], (x, z, d) => [x, fy(x) - 0.12 - 0.1 * (1 - smooth(2, 3.4, x)) - d, z], -0.02, 0.012, M.dark, { round: 0, cell: 0.4 });
    k.bent([[3.6, 0.15], [3.6, 0.0], [3.15, -0.2], [3.15, -0.05]], (x, z, d) => [x, fy(x) + d, z], -0.02, 0.03, M.cyan, { round: 0 });

    // MARK: Roof tubes and their intakes
    const tx = 1.5, ty = 1.74;
    k.lathe([[0, 2.0], [0.42, 2.0], [0.44, 2.9], [0.5, 5.75], [0.56, 5.95], [0.6, 5.98], [0.6, 6.42], [0.57, 6.46], [0.56, 7.4], [0.56, 7.7]], tx, ty, 0, M.panel, 'z', { segments: 32, crease: 25 });
    for (const z of [3.3, 4.5, 7.35]) { const r = z > 6 ? 0.565 : lerp(0.44, 0.5, (z - 2.9) / 2.85) + 0.006; k.lathe([[r - 0.02, -0.015], [r, -0.015], [r, 0.015], [r - 0.02, 0.015]], tx, ty, z, M.black, 'z', { segments: 28 }); }
    // Mouth: rounded slanted D, bright rim, slats.
    const mouth = (g) => rounded([[0.86 - g, 1.34 - g, 0.12], [2.0 + g, 1.2 - g, 0.15], [2.07 + g, 1.72 + g, 0.3], [1.62 + g, 2.24 + g, 0.3], [1.05 - g, 2.3 + g, 0.3], [0.84 - g, 1.9, 0.25]], 0.2, 5);
    k.skin([[7.62, -0.05], [7.72, 0], [8.0, 0.015], [8.1, 0.0], [8.13, -0.04], [8.08, -0.08], [7.7, -0.12]].map(([z, g], i) => mouth(g).map(([x, y]) => [x, y, z + (2.3 - y) * (i > 1 && i < 6 ? -0.12 : 0)])), M.pale, { crease: 40, caps: [false, false] });
    k.prism(mouth(-0.1), 7.6, 7.72, M.black, { bevel: 0.01 });
    for (let i = 0; i < 6; i++) { const y = 1.42 + i * 0.13; k.box(1.0 - Math.abs(i - 2) * 0.07, 0.035, 0.2, 1.42 - i * 0.02, y, 7.86, M.gear, { turn: [0.4, 0, -0.1] }); }

    // MARK: Open spine between the tubes: rail, ribs, pipes
    k.box(0.16, 0.1, 4.75, 0.58, 1.5, 4.6, M.pale, { bevel: 0.03 });
    k.tube([[0.3, 1.52, 7.0], [0.34, 1.54, 6.4], [0.42, 1.52, 6.2], [0.42, 1.5, 2.2]], 0.05, M.steel); k.tube([[0.3, 1.4, 7.0], [0.3, 1.4, 2.2]], 0.045, M.gear);
    for (let i = 0; i < 8; i++) { const z = 6.75 - i * 0.58, w = i % 2 ? -0.09 : 0.09; k.tube([[0.2, 1.52, z - w], [0.34, 1.68, z - w * 0.4], [0.5, 1.66, z + w * 0.5], [0.62, 1.5, z + w]], 0.05, i % 2 ? M.gear : M.orange, { sides: 8 }); }
  });
  K.cylinder(0.17, 4.8, 0, 1.52, 4.6, M.steel, 'z', { segments: 20 });
  K.box(1.0, 0.08, 4.8, 0, 1.28, 4.6, M.black);

  // Hump between the intakes, dark cap over the cockpit.
  const roof = (z, k = 0) => { const s = fineSection(clamp(z, -1.25, 12.25)); return curve(s.slice(0, 13)); };
  const top = curve([[12.25, 1.66], [12.9, 1.56], [13.4, 1.42], [13.9, 1.25], [14.25, 1.08], [14.5, 0.92]]);
  const widthAt = (z) => { for (let q = 0; q < 5; q += 0.04) { const p = nose(q, 0.98); if (p[2] < z) return p[0]; } return 1.6; };
  const domeRing = (z, w, h) => Array.from({ length: 23 }, (_, i) => { const a = Math.PI * (i / 22), c = Math.cos(a), t = Math.sin(a); return [w * Math.sign(c) * Math.pow(Math.abs(c), 0.8), 0.96 + (h - 0.96) * Math.pow(t, 0.75), z]; });
  const front = nose(0, 0.98)[2];
  K.skin([[front + 0.02, 0.12], [front - 0.03, 0.4], [front - 0.12, 0.6], [14.05, 0], [13.75, 0], [13.4, 0], [13.0, 0], [12.6, 0], [12.2, 0]].map(([z, w]) => domeRing(z, w || Math.max(widthAt(z), 0.6), Math.max(0.99, top(z)))), M.hull, { crease: 40 });
  const cap = (x, z) => {
    if (z > 12.2) { const w = Math.max(widthAt(z), 0.5), t = clamp(Math.abs(x) / w); return 0.96 + (Math.max(0.99, top(z)) - 0.96) * Math.pow(1 - Math.pow(t, 2.5), 0.375); }
    return roof(z)(Math.abs(x));
  };
  const onCap = (x, z, d) => [x, cap(x, z) + d, z];
  const mirror = (h) => [...h, ...[...h].reverse().filter(([x]) => x > 0).map(([x, z]) => [-x, z])];
  K.bent(mirror(rounded([[0, 13.75], [0.4, 13.68, 0.3], [0.85, 13.2, 0.4], [1.12, 12.1, 0.6], [1.18, 10.2], [1.08, 9.95], [0, 9.95]], 0.05, 5)), onCap, -0.05, 0.03, M.dark, { cell: 0.24, round: 0.025 });
  K.bent(mirror(rounded([[0, 11.98], [0.4, 11.9, 0.3], [0.66, 11.4, 0.3], [0.68, 10.1], [0, 10.1]], 0.05, 5)), onCap, 0, 0.065, M.panel, { cell: 0.24, round: 0.03 });
  for (const s of [-1, 1]) K.bent([[0.66 * s, 11.35], [0.7 * s, 11.35], [0.7 * s, 10.15], [0.66 * s, 10.15]], onCap, 0, 0.05, M.orange, { round: 0 });
  for (const x of [-0.18, 0, 0.18, 0.36, -0.36]) K.bent([[x - 0.03, 11.0], [x + 0.03, 11.0], [x + 0.03, 10.2], [x - 0.03, 10.2]], onCap, 0.05, 0.09, M.black, { round: 0 });
  K.bent(rounded([[-0.27, 13.35], [0.27, 13.35], [0.27, 12.8], [-0.27, 12.8]], 0.06), onCap, 0, 0.05, M.panel, { round: 0.02 });
  K.box(0.24, 0.05, 0.06, 0, cap(0, 13.42) + 0.04, 13.42, M.cyan);
  K.loft([[10.25, 0.6, 1.96], [10.05, 0.66, 2.1], [9, 0.78, 2.19], [8.2, 0.68, 2.21], [7.75, 0.62, 2.2], [7.05, 0.62, 2.16]].map(([z, w, h]) => ({ z, p: [[-w - 0.24, 1.5], [w + 0.24, 1.5], [w + 0.14, h - 0.2, 0.1], [w - 0.12, h, 0.12], [-w + 0.12, h, 0.12], [-w - 0.14, h - 0.2, 0.1]] })), M.hull, { crease: 28 });
  K.box(1.0, 0.18, 0.05, 0, 1.98, 10.2, M.black, { turn: [-0.5, 0, 0] });
  for (let i = -7; i <= 7; i++) K.box(0.025, 0.17, 0.05, i * 0.06, 1.985, 10.22, M.gear, { turn: [-0.5, 0, 0] });
  for (const x of [-0.22, 0.22]) K.box(0.1, 0.04, 0.12, x, 2.215, 7.95, M.black);

  // MARK: Cowl over the tubes
  const arc = path(spline([[0, 2.44], [0.8, 2.44], [1.45, 2.42], [1.8, 2.28], [2.05, 1.98], [2.32, 1.56], [2.66, 1.22], [3.08, 1.0]], 5), 1), U = arc.length;
  const cowl = (u, z, d) => { const { p, n } = arc.at(Math.abs(u)); return [(p[0] + n[0] * d) * (Math.sign(u) || 1), p[1] + n[1] * d, z]; };
  const cowlHalf = rounded([[0, 2.12], [1.0, 2.12], [1.55, 2.3, 0.3], [2.35, 2.95, 0.5], [U - 0.12, 4.05, 0.25], [U, 3.85, 0.1], [U, 0.8, 0.1], [U - 0.35, 0.35, 0.3], [1.9, -1.25, 0.3], [1.5, -1.42, 0.15], [0, -1.42]], 0.02, 4);
  K.bent(mirror(cowlHalf), cowl, -0.17, 0, M.hull, { cell: 0.42, round: 0.06, crease: 30 });
  K.bent([[-1.9, -1.28], [-1.55, -1.36], [1.55, -1.36], [1.9, -1.28], [1.9, -1.1], [1.55, -1.16], [-1.55, -1.16], [-1.9, -1.1]], cowl, -0.02, 0.05, M.panel, { cell: 0.3, round: 0.03 });
  for (let i = 0; i < 14; i++) { const x = -0.95 + (i * 1.9) / 13; K.bent([[x - 0.028, 1.35], [x + 0.028, 1.35], [x + 0.028, -0.15], [x - 0.028, -0.15]], cowl, -0.02, 0.008, M.black, { round: 0, cell: 1 }); }
  for (const s of [-1, 1]) { K.bent([[1.02 * s, 1.92], [1.05 * s, 1.92], [1.05 * s, -1.05], [1.02 * s, -1.05]], cowl, -0.02, 0.006, M.black, { round: 0, cell: 1 }); K.bent(rounded([[1.08 * s, 1.85], [1.28 * s, 1.85], [1.28 * s, 1.5], [1.08 * s, 1.5]], 0.08), cowl, 0, 0.02, M.gear, { round: 0 }); K.bent([[0.95 * s, -1.19], [1.2 * s, -1.19], [1.2 * s, -1.24], [0.95 * s, -1.24]], cowl, 0, 0.065, M.red, { round: 0 }); }
  K.bent(rounded([[-0.96, 2.06], [0.96, 2.06], [0.96, 1.7], [0.8, 1.55], [-0.8, 1.55], [-0.96, 1.7]], 0.04), cowl, 0, 0.014, M.dark, { round: 0 });
  for (const [a, b] of [[[-0.98, 2.1], [0.98, 2.07]]]) K.bent([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], cowl, 0, 0.02, M.orange, { round: 0 });

  // MARK: Cockpit
  const bubble = (outline, d0, d1, m, o = {}) => K.bent(outline, nose, d0, d1, m, { cell: 0.24, round: 0.02, crease: 45, ...o });
  const pair = (outline, d0, d1, m, o) => { bubble(outline, d0, d1, m, o); bubble(outline.map(([s, y]) => [-s, y]), d0, d1, m, o); };
  const E = 3.35;
  bubble([[-E, 0.95], [E, 0.95], [E, -1.0], [-E, -1.0]], -0.02, 0, M.glass, { cell: 0.24, round: 0 });
  bubble([[-3.7, 1.12], [3.7, 1.12], [3.7, 0.95], [-3.7, 0.95]], -0.08, 0.045, M.dark, { cell: 0.2 });
  bubble([[-3.4, 0.72], [3.4, 0.72], [3.4, 0.56], [-3.4, 0.56]], -0.1, 0.022, M.frame, { cell: 0.2 });
  bubble([[-0.5, 1.0], [0.5, 1.0], [0.55, 0.7], [-0.55, 0.7]], -0.06, 0.03, M.dark);
  bubble([[-3.0, -0.32], [3.0, -0.32], [3.0, -0.5], [-3.0, -0.5]], -0.12, 0.022, M.frame, { cell: 0.2 });
  bubble([[-3.0, -0.9], [3.0, -0.9], [3.0, -1.12], [-3.0, -1.12]], -0.08, 0.025, M.frame, { cell: 0.2 });
  pair([[1.58, -0.4], [1.9, -0.4], [1.9, -1.0], [1.58, -1.0]], -0.08, 0.018, M.frame);
  pair([[1.9, 0.98], [2.06, 0.98], [2.0, 0.68], [1.72, 0.68]], -0.06, 0.03, M.frame); // ends of the small upper windows
  pair([[2.7, -0.4], [3.0, -0.4], [3.0, -1.0], [2.7, -1.0]], -0.08, 0.03, M.frame);
  pair(rounded([[2.86, -1.5], [2.86, -0.35], [3.02, 0.02], [3.3, 0.34], [3.36, 0.62], [3.36, 0.92], [3.3, 1.02], [3.3, 1.12], [3.95, 1.12], [4.0, -0.2], [4.0, -1.5]], 0.05), -0.1, 0.035, M.frame, { cell: 0.2 });
  // Chin with headlights and grille.
  bubble([[-2.6, -1.1], [2.6, -1.1], [2.75, -1.35], [2.75, -1.88], [-2.75, -1.88], [-2.75, -1.35]], -0.12, 0.02, M.hull, { cell: 0.16 });
  pair([[2.3, -1.1], [3.0, -1.1], [3.0, -1.5], [2.5, -1.5]], -0.05, 0.035, M.frame);
  pair(rounded([[1.12, -1.22], [1.44, -1.22], [1.44, -1.52], [1.12, -1.52]], 0.05), 0, 0.04, M.black);
  pair([[1.1, -1.2], [1.12, -1.2], [1.12, -1.54], [1.1, -1.54]], 0, 0.045, M.lamp, { round: 0 }); pair([[1.1, -1.52], [1.46, -1.52], [1.46, -1.54], [1.1, -1.54]], 0, 0.045, M.lamp, { round: 0 });
  for (const y of [-1.3, -1.42]) for (const s of [-1, 1]) { const p = nose(1.24 * s, y, 0.05); K.cylinder(0.035, 0.03, ...p, M.lamp, 'z', { segments: 10 }); }
  bubble(rounded([[-0.5, -1.36], [0.5, -1.36], [0.5, -1.56], [-0.5, -1.56]], 0.05), 0, 0.03, M.dark);
  for (let i = 0; i < 4; i++) bubble([[-0.44, -1.4 - i * 0.04], [0.44, -1.4 - i * 0.04], [0.44, -1.415 - i * 0.04], [-0.44, -1.415 - i * 0.04]], 0.02, 0.045, M.black, { round: 0, cell: 0.4 });
  const chin = Array.from({ length: 33 }, (_, i) => { const p = nose(-3.9 + (i * 7.8) / 32, -1.8); return [p[0] * 0.92, p[2] - 0.03]; });
  K.shell(chin, -1.78, -1.92, M.hull, { cell: 0.4, round: 0.05 });

  // Cockpit room: floor, white bulkhead with its arch, seat, pilot console.
  K.shell(Array.from({ length: 25 }, (_, i) => { const p = nose(-3.6 + (i * 7.2) / 24, -1.1); return [p[0] * 0.94, p[2] - 0.12]; }), -1.08, -1.16, M.seat, { cell: 0.6, round: 0 });
  K.box(3.3, 2.0, 0.04, 0, -0.1, 12.32, M.white, { bevel: 0.01 });
  for (const s of [-1, 1]) { K.box(0.4, 0.42, 0.05, 1.15 * s, 0.36, 12.36, M.gear, { bevel: 0.015 }); K.box(0.3, 0.32, 0.05, 1.15 * s, 0.36, 12.38, M.panel); K.tube([[0.86 * s, -1.05, 12.38], [0.74 * s, -0.1, 12.38], [0.6 * s, 0.55, 12.38], [0.35 * s, 0.82, 12.38]], 0.07, M.frame, { sides: 6 }); }
  K.box(1.1, 1.55, 0.05, 0, -0.3, 12.35, M.panel, { bevel: 0.02 }); K.box(0.46, 1.3, 0.05, 0.22, -0.4, 12.39, M.gear, { bevel: 0.02 }); K.box(0.3, 0.5, 0.05, 0.6, 0.1, 12.375, M.maroon, { turn: [0, 0, 0.5] });
  K.box(1.1, 0.12, 0.7, 0, 0.78, 12.8, M.frame, { bevel: 0.03 });
  K.box(0.56, 0.16, 0.58, 0, -0.62, 13.05, M.seat, { bevel: 0.05 }); K.box(0.54, 0.86, 0.16, 0, -0.18, 12.76, M.seat, { bevel: 0.06, turn: [-0.14, 0, 0] }); K.box(0.3, 0.24, 0.12, 0, 0.36, 12.7, M.seat, { bevel: 0.03, turn: [-0.14, 0, 0] });
  K.box(0.36, 0.4, 0.4, 0, -0.88, 13.0, M.gear);
  for (const s of [-1, 1]) { K.box(0.12, 0.08, 0.5, 0.36 * s, -0.42, 13.12, M.gear); K.cylinder(0.025, 0.18, 0.36 * s, -0.31, 13.32, M.frame, 'y', { segments: 8 }); K.box(0.36, 0.24, 0.03, 0.42 * s, -0.12, 13.95, M.screen, { turn: [-0.5, -0.4 * s, 0] }); K.box(0.4, 0.28, 0.03, 0.42 * s, -0.125, 13.965, M.frame, { turn: [-0.5, -0.4 * s, 0] }); }
  K.box(0.3, 0.2, 0.03, 0, -0.17, 13.98, M.screen, { turn: [-0.5, 0, 0] }); K.box(1.5, 0.2, 0.35, 0, -0.42, 14.05, M.gear, { bevel: 0.05 }); K.box(0.26, 0.66, 0.3, 0, -0.78, 14.0, M.gear, { bevel: 0.04 });

  // MARK: Chin turret
  K.lathe([[0, -0.6], [0.4, -0.6], [0.66, -0.5], [0.8, -0.36], [0.84, -0.22], [0.84, -0.02], [0.8, 0.03], [0, 0.03]], 0, -1.9, 13.2, M.dark, 'y', { segments: 32, crease: 25 });
  K.box(0.34, 0.24, 0.7, 0, -2.2, 13.95, M.gear, { bevel: 0.05 });
  for (const s of [-1, 1]) {
    K.box(0.24, 0.24, 0.75, 0.36 * s, -2.24, 13.95, M.gear, { bevel: 0.05 }); K.cylinder(0.07, 0.24, 0.2 * s, -2.24, 14.0, M.steel, 'x');
    K.slab([[14.25, -2.12], [14.5, -2.14], [15.2, -2.26], [15.2, -2.3], [14.25, -2.38]], 0.36 * s - 0.045, 0.36 * s + 0.045, M.steel, { bevel: 0.02 });
    K.cylinder(0.03, 1.0, 0.36 * s, -2.27, 14.72, M.gear, 'z', { segments: 10 }); K.box(0.16, 0.14, 0.3, 0.36 * s, -2.24, 14.36, M.pale, { bevel: 0.03 });
  }

  // MARK: Round doors. Port opens: half a turn about X, hinged on its aft rim, lays it over the dark wall.
  const doorDisc = (parent, z, y) => {
    const k = kitFor(parent), O = { parent };
    k.lathe([[0, 2.86], [1.1, 2.86], [1.115, 2.9], [1.115, 2.965], [1.09, 2.985], [0, 2.985]], 0, y, z, M.pale, 'x', { ...O, segments: 32, crease: 25 });
    // Recessed darker sector and its outline.
    const inlay = [[0.62, 0.84], [-0.05, 0.4], [-0.58, 0.4], [-0.58, -0.4], [-0.05, -0.4], [0.62, -0.84], ...circle(0, 0, 1.04, 18, -0.93, 0.93)];
    k.slab(inlay.map(([a, b]) => [z + a, y + b]), 2.98, 2.997, M.panel, { ...O, bevel: 0.004 });
    for (const [a, b, w, h] of [[-0.42, 0.21, 0.24, 0.22], [-0.42, -0.21, 0.24, 0.22], [0, 0.88, 0.12, 0.22], [0, -0.88, 0.12, 0.22]]) { k.box(0.03, h, w, 2.99, y + b, z + a, M.gear, O); k.box(0.03, h * 0.7, w * 0.7, 3.0, y + b, z + a, M.black, O); }
    k.box(0.02, 0.06, 0.5, 2.99, y - 0.49, z - 0.35, M.orange, O); k.box(0.012, 0.015, 1.1, 2.996, y, z + 0.45, M.black, O);
  };
  const DX = 1.22, ramp = K.group('Ramp', 0, RING[1], RING[0] - DX);
  doorDisc(ramp, DX, 0);
  { const g = new THREE.Group(); g.scale.x = -1; root.add(g); doorDisc(g, RING[0], RING[1]); }
  // Airlock behind the port door.
  const A = { bevel: 0.01 };
  K.box(2.3, 0.06, 2.1, 1.35, -1.5, 7.2, M.gear, A); K.box(2.3, 0.06, 2.1, 1.35, 0.56, 7.2, M.white, A); K.box(0.06, 2.1, 2.1, 0.2, -0.45, 7.2, M.white, A);
  for (const z of [6.18, 8.22]) K.box(2.3, 2.1, 0.06, 1.35, -0.45, z, M.white, A);
  K.box(0.05, 1.7, 0.95, 0.25, -0.6, 7.2, M.panel, { bevel: 0.02 }); K.box(0.05, 1.55, 0.78, 0.28, -0.62, 7.2, M.frame, { bevel: 0.02 }); K.box(0.04, 0.4, 0.4, 0.31, -0.2, 7.2, M.gear); K.box(0.04, 0.12, 0.2, 0.3, -0.45, 6.55, M.screen);
  for (const [z, e] of [[6.24, 1], [8.16, -1]]) { K.box(1.2, 1.5, 0.06, 1.3, -0.65, z, M.panel, { bevel: 0.02 }); K.box(0.06, 1.0, 0.04, 1.3, -0.6, z + 0.06 * e, M.orange); K.box(1.6, 0.05, 0.05, 1.3, 0.38, z + 0.05 * e, M.lamp); }
  for (let i = 0; i < 6; i++) K.box(0.05, 0.02, 1.7, 0.6 + i * 0.27, -1.465, 7.2, M.black);
  K.box(0.5, 0.04, 1.2, 1.3, 0.52, 7.2, M.lamp);

  // MARK: Aft end of the forward hull
  const collar = (z, w, t, b) => ({ z, p: [[-w * 0.62, b], [w * 0.62, b], [w, b * 0.55], [w, t * 0.5], [w * 0.7, t], [-w * 0.7, t], [-w, t * 0.5], [-w, b * 0.55]] });
  K.loft([collar(-1.2, 2.02, 1.15, -2.1), collar(-1.55, 1.95, 1.05, -2.0), collar(-1.75, 1.6, 0.98, -1.75), collar(-2.1, 1.5, 0.98, -1.6), collar(-2.5, 1.25, 0.95, -1.2)], M.dark, { radius: 0.12 });
  K.loft([[-1.0, 1.6, 2.24, 1.1], [-1.9, 1.35, 1.95, 1.0], [-2.25, 1.15, 1.6, 0.9]].map(([z, w, t, b]) => ({ z, p: [[-w, b], [w, b], [w - 0.18, t], [-w + 0.18, t]] })), M.gear, { radius: 0.08 });
  for (let i = -5; i <= 5; i++) K.box(0.05, 0.06, 0.5, i * 0.17, 2.1, -1.55, M.black, { turn: [-0.32, 0, 0] });
  K.lathe([[0, -0.75], [0.98, -0.75], [1.05, -0.65], [1.05, 0.25], [1.0, 0.5], [0, 0.5]], 0, 0.15, -2.2, M.gear, 'z', { segments: 32, crease: 25 });
  K.lathe([[0.7, -0.12], [0.9, -0.08], [0.9, 0.08], [0.7, 0.08]], 0, 0.15, -2.98, M.steel, 'z', { segments: 36 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * Math.PI; K.box(0.05, 0.1, 0.42, 1.06 * Math.cos(a), 0.15 + 1.06 * Math.sin(a), -2.4, M.frame, { turn: [0, 0, a - Math.PI / 2] }); }
  both((k) => {
    for (const y of [0.92, -0.72]) { k.cylinder(0.19, 0.5, 1.62, y, -1.75, M.gear, 'z', { segments: 20, bevel: 0.05 }); k.cylinder(0.12, 0.5, 1.62, y, -2.1, M.steel, 'z', { segments: 16 }); k.box(0.2, 0.09, 0.14, 1.62, y, -2.35, M.pale); }
    k.slab([[-1.2, 0.7], [-1.45, 0.5], [-1.62, 0.1], [-1.35, -0.2], [-1.35, -0.5], [-1.65, -0.9], [-1.6, -1.6], [-1.2, -1.9]], 1.96, 2.12, M.gear, { bevel: 0.05 });
    k.box(0.02, 0.03, 0.2, 2.13, 0.45, -1.32, M.orange); k.box(0.02, 0.03, 0.2, 2.13, -1.25, -1.45, M.orange);
    for (let i = 0; i < 4; i++) k.box(0.1, 0.05, 0.4, 1.1, 0.0 + i * 0.12, -2.7, M.pale);
  });

  // MARK: Spindle
  K.lathe([[0, -8.8], [0.42, -8.8], [0.42, -8.45], [0.5, -8.42], [0.5, -8.3], [0.36, -8.26], [0.36, -7.95], [0.52, -7.92], [0.52, -7.4], [0.4, -7.36], [0.4, -7.15], [0.33, -7.1], [0.33, -5.6], [0.38, -5.56], [0.38, -5.4], [0.35, -5.36], [0.35, -3.6], [0.42, -3.56], [0.42, -3.4], [0.5, -3.35], [0.5, -2.9], [0, -2.9]], 0, 0.15, 0, M.steel, 'z', { segments: 32, crease: 25 });
  for (const z of [-3.62, -5.46]) K.lathe([[0.36, -0.03], [0.435, -0.03], [0.435, 0.03], [0.36, 0.03]], 0, 0.15, z, M.orange, 'z', { segments: 32 });
  for (const z of [-8.12, -8.36, -8.6]) K.lathe([[0.3, -0.05], [0.62, -0.05], [0.66, 0], [0.62, 0.05], [0.3, 0.05]], 0, 0.15, z, M.gear, 'z', { segments: 32 });
  for (const [x, y] of [[0.3, 0.48], [-0.3, 0.48], [0.3, -0.18], [-0.3, -0.18]]) K.tube([[x, y, -2.9], [x, y, -8.7]], 0.035, M.gear, { sides: 6 });

  // MARK: Folding arms, one linkage a side, and the masts that carry the pallets
  both((k) => {
    const plate = (pts, y0, y1, m, o = {}) => k.shell(rounded(pts, 0.07), y1, y0, m, { cell: 0.6, round: 0.025, ...o });
    plate([[0.82, -2.78], [1.32, -2.72], [1.28, -3.05], [0.98, -3.12]], 0.0, 0.5, M.pale);
    k.box(0.3, 0.7, 0.32, 0.85, 0.2, -3.2, M.gear, { bevel: 0.04 });
    for (const [y0, y1] of [[0.3, 0.42], [-0.12, 0.0]]) {
      // Forward link, elbow, aft link with lightening slots.
      plate([[0.92, -3.12], [1.24, -2.98], [1.5, -3.85], [1.84, -4.62], [1.62, -4.78], [1.24, -3.85]], y0, y1, M.pale);
      plate([[1.52, -4.55], [1.9, -4.5], [1.95, -5.25], [1.82, -5.62], [1.48, -5.25]], y0 - 0.05, y1 + 0.05, M.pale);
      plate([[1.38, -4.95], [1.66, -5.05], [1.2, -7.75], [1.1, -7.9], [0.66, -7.75], [0.74, -7.35]], y0 + 0.02, y1 - 0.02, M.pale);
      const over = y1 > 0.2 ? y1 : y0, up = y1 > 0.2 ? 0.012 : -0.012;
      plate([[1.4, -5.5], [1.5, -5.5], [1.12, -7.2], [0.98, -7.2]], over - 0.01, over + up, M.black, { round: 0 }); plate([[1.36, -3.85], [1.44, -3.82], [1.66, -4.45], [1.56, -4.48]], over - 0.01, over + up, M.black, { round: 0 });
      for (let i = 0; i < 4; i++) k.box(0.2, 0.05, 0.03, 1.38 - i * 0.085, over + up * 0.6, -5.75 - i * 0.38, M.pale);
      k.bar([0.98, y0 + 0.06, -3.3], [1.55, y0 + 0.06, -4.7], 0.03, 0.1, M.orange); k.bar([1.36, y0 + 0.06, -5.0], [0.7, y0 + 0.06, -7.4], 0.03, 0.08, M.orange);
    }
    for (const [x, z, r] of [[1.64, -4.72, 0.15], [0.92, -7.55, 0.19], [1.1, -3.05, 0.13]]) { k.cylinder(r, 0.72, x, 0.15, z, M.gear, 'y', { segments: 22 }); k.cylinder(r * 0.5, 0.78, x, 0.15, z, M.steel, 'y', { segments: 12 }); }
    k.box(0.42, 0.6, 0.4, 0.68, 0.15, -7.62, M.gear, { bevel: 0.04 });
    // Mast: rack with teeth, rising and falling from the elbow.
    k.box(0.2, 0.9, 0.36, 2.08, 0.15, -5.38, M.gear, { bevel: 0.04 }); k.cylinder(0.17, 0.5, 1.95, 0.15, -5.62, M.steel, 'y', { segments: 20 });
    for (const e of [1, -1]) {
      const y = (v) => 0.18 + e * v;
      k.bar([2.16, y(0.3), -5.38], [2.4, y(0.95), -5.38], 0.18, 0.26, M.gear, { bevel: 0.04 });
      k.box(0.13, 2.1, 0.26, 2.44, y(1.85), -5.38, M.gear, { bevel: 0.03 });
      for (let i = 0; i < 10; i++) k.box(0.05, 0.08, 0.18, 2.52, y(0.9 + i * 0.2), -5.38, M.frame);
      k.prism([[1.85, y(2.95)], [2.5, y(2.95)], [2.5, y(2.15)], [2.4, y(2.35)]], -5.46, -5.3, M.pale, { bevel: 0.02 });
      k.box(0.7, 0.1, 0.2, 2.1, y(2.95), -5.38, M.gear, { bevel: 0.03 }); k.cylinder(0.11, 0.24, 2.0, y(2.95), -5.4, M.steel, 'y', { segments: 16 });
      k.ram([2.0, y(2.95), -5.4], [2.8, y(2.92), -5.38], 0.06);
      for (const z of [-3.1, -7.66]) { k.ram([2.0, y(2.95), -5.4], [2.8, y(2.92), z], 0.075); k.cylinder(0.08, 0.14, 2.8, y(2.92), z, M.steel, 'y', { segments: 12 }); }
      k.box(0.36, 0.24, 0.5, 2.62, y(1.9), -5.38, M.gear, { bevel: 0.04 });
    }
  });

  // MARK: Cargo: four identical racks of sixteen crates (written once, turned or moved)
  const P = 1.28, CZ = -5.38;
  for (const [name, x, y] of [['Cargo_RT', 4.2, 1.98], ['Cargo_RB', 4.2, -1.62], ['Cargo_LT', -4.2, 1.98], ['Cargo_LB', -4.2, -1.62]]) {
    const g = K.group(name, x, y, CZ), O = { parent: g };
    if (x < 0) g.rotation.y = Math.PI;
    if (name !== 'Cargo_RT') { K.box(1, 1, 1, 0, 0, 0, M.crate, O); for (const m of [M.strap, M.frame, M.steel]) K.box(0.1, 0.1, 0.1, 0, 0, 0, m, O); continue; }
    for (const i of [-0.5, 0.5]) for (const j of [-0.5, 0.5]) for (const l of [-1.5, -0.5, 0.5, 1.5]) {
      const a = i * P, b = j * P, c = l * P;
      K.box(1.18, 1.18, 1.2, a, b, c, M.crate, { ...O, bevel: 0.09 });
      // Raised corner straps on the edges that show.
      for (const e of [-1, 1]) for (const f of [-1, 1]) { K.box(0.07, 1.16, 0.07, a + 0.565 * e, b, c + 0.575 * f, M.strap, O); K.box(1.16, 0.07, 0.07, a, b + 0.565 * e, c + 0.575 * f, M.strap, O); }
    }
    for (const v of [-0.5, 0.5].map((q) => q * P)) for (const l of [-2, -1, 0, 1, 2]) for (const u of [0]) K.box(0.06, 0.6, 0.06, u, v, l * P * 0.995, M.frame, O);
    // Pallet: ribbed plate behind the crates, with ledges.
    K.box(0.07, 2.62, 5.26, -1.345, 0, 0, M.frame, { ...O, bevel: 0.02 });
    for (let i = 0; i < 9; i++) K.box(0.05, 2.5, 0.09, -1.4, 0, -2.5 + i * 0.625, M.strap, O);
    for (const e of [-1, 1]) { K.box(0.13, 0.07, 5.28, -1.36, 1.3 * e, 0, M.steel, O); K.box(0.13, 2.62, 0.06, -1.36, 0, 2.62 * e, M.strap, O); K.box(2.56, 0.05, 5.1, -0.02, -0.02 + 0.0 * e, 0, M.frame, O); }
    for (let i = 0; i < 8; i++) { const c = -2.2 + i * 0.625; K.bar([-1.4, -0.35, c - 0.18], [-1.4, 0.35, c + 0.18], 0.03, 0.05, M.strap, O); }
  }

  // MARK: Tail
  // Upper shell: a bent plate, drawn unrolled from the centre line to its lower edge.
  const TS = path(spline([[0, 2.2], [0.9, 2.2], [1.55, 2.18], [1.78, 2.02], [2.12, 1.5], [2.52, 0.86], [2.56, 0.6], [2.5, 0.0]], 5), 1), UT = TS.length;
  const tailDrop = curve([[-8.6, 0.62], [-9.4, 0.44], [-11.9, 0], [-16, 0]]);
  const tail = (u, z, d) => {
    const { p, n } = TS.at(Math.abs(u)), w = smooth(0.7, 2.0, p[1]), narrow = lerp(1, curve([[-8.6, 0.93], [-11.2, 1], [-12.8, 1], [-15.2, 0.93]])(z), 1 - w * 0.4);
    return [(p[0] * narrow + n[0] * d) * (Math.sign(u) || 1), p[1] - tailDrop(z) * w + n[1] * d, z];
  };
  const uAt = (y) => { for (let u = 1.6; u < UT; u += 0.02) if (TS.at(u).p[1] < y) return u; return UT; };
  const half = [[0, -10.9], [1.12, -10.88], [1.36, -10.6], [1.4, -9.25], [1.44, -8.75], [uAt(1.95), -8.72], [uAt(1.05), -9.0], [uAt(0.95), -9.15], [UT, -9.2], [UT, -12.7], [uAt(0.4), -12.95], [uAt(0.85), -13.05], [uAt(1.9), -14.75], [1.5, -15.1], [0, -15.12]];
  K.bent(mirror(rounded(half, 0.08)), tail, -0.16, 0, M.hull, { cell: 0.42, round: 0.05, crease: 28 });
  // Thick dark lip along the slanted trailing edge.
  const lip = [[0, -14.86], [1.45, -14.84], [uAt(1.95), -14.4], [uAt(0.95), -12.98], [uAt(0.8), -11.75], [uAt(0.62), -11.75], [uAt(0.66), -13.05], [uAt(0.85), -13.18], [uAt(1.86), -14.92], [1.5, -15.24], [0, -15.26]];
  K.bent(mirror(lip), tail, -0.2, 0.05, M.panel, { cell: 0.3, round: 0.05, crease: 28 });
  K.bent([[-0.44, -10.98], [0.44, -10.98], [0.44, -13.3], [-0.44, -13.3]], tail, 0, 0.02, M.panel, { round: 0.01, cell: 0.5 });
  for (let i = 0; i < 8; i++) K.bent([[-0.42, -11.0 - i * 0.075], [0.42, -11.0 - i * 0.075], [0.42, -11.035 - i * 0.075], [-0.42, -11.035 - i * 0.075]], tail, 0.015, 0.03, M.black, { round: 0, cell: 1 });
  for (const s of [-1, 1]) {
    for (const [a, b, c, d] of [[0.46, 1.62, -12.8, -12.83], [0.46, 1.62, -13.46, -13.5], [0.46, 0.485, -10.95, -13.46], [0.8, 0.825, -13.5, -14.6], [1.28, 1.3, -13.5, -14.6]]) K.bent([[a * s, c], [b * s, c], [b * s, d], [a * s, d]], tail, -0.02, 0.006, M.black, { round: 0, cell: 1 });
    K.bent(rounded([[0.5 * s, -13.0], [0.68 * s, -13.0], [0.68 * s, -13.38], [0.5 * s, -13.38]], 0.05), tail, 0, 0.02, M.gear, { round: 0 });
    K.bent(rounded([[1.52 * s, -12.35], [1.78 * s, -12.35], [1.78 * s, -13.02], [1.52 * s, -13.02]], 0.1), tail, 0, 0.06, M.frame, { round: 0.02 }); K.bent(rounded([[1.6 * s, -12.43], [1.7 * s, -12.43], [1.7 * s, -12.94], [1.6 * s, -12.94]], 0.05), tail, 0.05, 0.07, M.steel, { round: 0 });
    K.bent([[uAt(1.6) * s, -12.9], [uAt(1.3) * s, -12.6], [uAt(1.3) * s, -13.3], [uAt(1.6) * s, -13.85]], tail, 0, 0.012, M.dark, { round: 0 });
    // Seam boards of the hanging side box.
    K.bent([[uAt(0.36) * s, -9.6], [uAt(0.04) * s, -9.6], [uAt(0.04) * s, -12.6], [uAt(0.36) * s, -12.6]], tail, 0, 0.03, M.panel, { round: 0.015, cell: 0.5 });
  }
  // Rear wall of the lip with its lights; front tray with work lamps.
  K.box(3.0, 0.36, 0.1, 0, 1.98, -15.16, M.dark, { bevel: 0.03, turn: [0.25, 0, 0] });
  for (const s of [-1, 1]) { K.box(0.26, 0.24, 0.06, 1.2 * s, 1.98, -15.23, M.pale, { turn: [0.25, 0, 0] }); K.box(0.14, 0.14, 0.05, 1.2 * s, 1.98, -15.25, M.red, { turn: [0.25, 0, 0] }); }
  K.shell(rounded([[-1.32, -9.15], [1.32, -9.15], [1.28, -10.75], [1.05, -10.95], [-1.05, -10.95], [-1.28, -10.75]], 0.1), (x, z) => lerp(1.52, 1.86, smooth(-9.1, -10.9, z)) - 0.06 * smooth(0.3, 0.1, Math.abs(x)), 1.2, M.pale, { cell: 0.3, round: 0.04 });
  both((k) => {
    k.box(0.34, 0.1, 0.4, 0.72, 1.62, -9.2, M.gear, { bevel: 0.03 }); k.box(0.2, 0.05, 0.22, 0.72, 1.69, -9.2, M.cyan);
    k.box(0.5, 0.3, 0.5, 0.72, 1.42, -8.75, M.gear, { bevel: 0.05 });
    k.tube([[0.45, 1.6, -8.35], [0.42, 1.64, -8.95], [1.02, 1.64, -8.95], [1.0, 1.6, -8.35]], 0.04, M.orange, { sides: 6 }); k.box(0.36, 0.16, 0.36, 0.72, 1.5, -8.42, M.pale, { bevel: 0.03 });
    // Dark works under the shell: radiators, tanks, struts down to the lower pods.
    k.box(0.9, 1.1, 3.7, 1.75, 0.55, -10.9, M.frame, { bevel: 0.08 });
    for (let i = 0; i < 5; i++) { k.cylinder(0.045, 2.2, 1.78, -0.38 - i * 0.1, -10.1, M.gear, 'z', { segments: 8 }); for (const z of [-9.0, -11.2]) k.box(0.13, 0.075, 0.2, 1.78, -0.38 - i * 0.1, z, M.pale); }
    k.box(0.5, 0.7, 3.4, 1.42, -0.5, -10.7, M.black);
    for (const z of [-9.35, -10.45, -11.55, -12.55]) { k.bar([2.44, 0.05, z], [2.44, -0.62, z], 0.12, 0.2, M.steel, { bevel: 0.03 }); k.bar([2.44, -0.6, z], [1.8, -1.35, z], 0.12, 0.2, M.pale, { bevel: 0.03 }); k.box(0.22, 0.08, 0.32, 2.42, 0.03, z, M.pale); k.box(0.1, 0.18, 0.26, 1.78, -1.4, z, M.gear); }
    k.tube([[1.9, -0.1, -11.3], [1.95, -0.2, -12.2], [1.6, -0.25, -12.9]], 0.08, M.steel); k.cylinder(0.16, 1.3, 1.95, -0.15, -11.9, M.gear, 'z');
    // Lower pod.
    const podLow = curve([[-8.72, -2.05], [-9.0, -2.36], [-9.5, -2.52], [-11.6, -2.55], [-12.6, -2.4], [-13.5, -2.1], [-14.25, -1.95]]);
    const pod = (z, g = 0) => { const l = podLow(z) - g, t = -0.92 + g; return { z, p: [[0.68 - g, t, 0.08], [1.72 + g, t, 0.08], [1.76 + g, l + 0.42, 0.2], [1.52 + g, l, 0.25], [0.82 - g, l, 0.2], [0.64 - g, l + 0.3, 0.1]] }; };
    k.loft([-8.7, -8.78, -9.0, -9.3, -9.7, -10.3, -11, -11.6, -12.1, -12.6, -13.05, -13.5, -13.95, -14.2].map((z, i) => (i ? pod(z) : pod(z, -0.09))), M.hull, { crease: 28 });
    k.loft([-9.0, -9.3, -9.62].map((z) => pod(z, 0.018)), M.dark, { crease: 28 });
    k.loft([pod(-8.84, 0.015), pod(-8.8, 0.015)], M.orange);
    // Square vectored nozzle of the pod.
    const sq = (z, g) => rounded([[0.7 - g, -0.96 + g], [1.72 + g, -0.96 + g], [1.72 + g, -1.86 - g], [0.7 - g, -1.86 - g]], 0.18, 4).map(([x, y]) => [x, y, z]);
    k.skin([sq(-14.1, 0), sq(-14.36, 0), sq(-14.42, -0.03), sq(-14.36, -0.08), sq(-14.22, -0.12)], M.pale, { caps: [true, false], crease: 35 });
    k.box(0.86, 0.74, 0.03, 1.21, -1.41, -14.23, M.glow);
    for (let i = 0; i < 4; i++) k.box(0.8, 0.03, 0.12, 1.21, -1.18 - i * 0.115, -14.32, M.gear, { turn: [0.35, 0, 0] });
    k.box(0.9, 0.1, 0.14, 1.18, -0.86, -13.9, M.pale, { bevel: 0.03 });
    const slot = [[-0.36, -0.12], [0.36, -0.12], [0.36, 0.12], [-0.36, 0.12]];
    k.slab(rounded([[-9.85, -1.45], [-11.7, -1.45], [-11.75, -1.6], [-11.25, -1.9], [-9.85, -1.9]], 0.06), 1.72, 1.8, M.panel, { bevel: 0.02 });
    k.slab(rounded(slot.map(([a, b]) => [a - 10.75, b - 1.68]), 0.12, 4), 1.75, 1.84, M.frame, { bevel: 0.02 }); k.slab(rounded(slot.map(([a, b]) => [a * 0.75 - 10.75, b * 0.4 - 1.68]), 0.05, 4), 1.8, 1.85, M.steel, { bevel: 0.005 });
    k.box(0.75, 0.08, 1.0, 1.17, -2.55, -10.9, M.frame, { bevel: 0.03 }); for (const z of [-10.66, -11.14]) k.lathe([[0.21, 0], [0.21, -0.04], [0.16, -0.05], [0.14, -0.01], [0.08, -0.01], [0.07, -0.04], [0, -0.04]], 1.17, -2.58, z, M.steel, 'y', { segments: 22 });
    // Jacks beside the engine, light rails.
    for (const [x, y] of [[1.6, 1.3], [0.92, 0.95]]) { k.cylinder(0.2, 0.4, x, y, -13.1, M.gear, 'z', { segments: 20 }); k.box(0.13, 0.3, 0.12, x, y, -13.34, M.pale); }
    for (const y of [0.42, -0.42]) k.cylinder(0.1, 0.7, 1.35, y, -13.0, M.steel, 'x', { segments: 14 }); k.cylinder(0.12, 0.8, 1.32, 0, -13.0, M.gear, 'y', { segments: 14 });
    k.box(0.05, 0.45, 0.06, 2.3, 0.1, -13.0, M.cyan);
    k.bar([1.02, 0.15, -12.6], [1.02, 0.15, -14.1], 0.08, 0.22, M.pale); k.box(0.1, 0.16, 0.22, 1.03, 0.15, -14.12, M.orange);
  });
  K.box(2.4, 0.3, 0.3, 0, 1.55, -13.6, M.gear, { bevel: 0.05 }); for (const x of [-0.5, 0.5]) for (let i = 0; i < 4; i++) K.box(0.9, 0.025, 0.05, x, 1.46 + i * 0.06, -13.76, M.black);
  K.box(2.2, 1.4, 3.9, 0, 0.7, -11.0, M.frame, { bevel: 0.1 });
  K.loft([[-9.0, 0.06], [-9.3, 0], [-12.9, 0], [-13.3, 0.1]].map(([z, g]) => ({ z, p: [[-0.6 + g, -0.7], [0.6 - g, -0.7], [0.6 - g, -2.25 + g], [-0.6 + g, -2.25 + g]] })), M.dark, { radius: 0.08 });
  for (const x of [-0.36, 0.36]) { K.box(0.24, 0.2, 0.3, x, -0.95, -13.75, M.pale, { bevel: 0.02 }); for (let i = 0; i < 5; i++) K.box(0.02, 0.13, 0.02, x - 0.07 + i * 0.035, -0.95, -13.9, M.black); }

  // MARK: Main engine
  const EY = 0.12;
  K.lathe([[0.6, 13.75], [0.78, 13.75], [0.92, 13.6], [1.0, 13.0], [1.0, 12.7], [0.95, 12.65], [0.95, 9.2], [0.8, 8.9], [0, 8.9]].map(([r, z]) => [r, -z]), 0, EY, 0, M.gear, 'z', { segments: 32, crease: 25 });
  for (const z of [-12.72, -12.9, -13.08]) K.lathe([[0.95, -0.03], [1.03, -0.03], [1.03, 0.03], [0.95, 0.03]], 0, EY, z, M.gear, 'z', { segments: 36 });
  K.lathe([[0.93, -13.4], [0.88, -14.2], [0.84, -14.25], [0.76, -14.2], [0.78, -13.5], [0.6, -13.45]], 0, EY, 0, M.frame, 'z', { segments: 32, crease: 25 });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 2 * Math.PI, g = K.group('Petal', 0, EY, 0); g.rotation.z = a;
    K.box(0.18, 0.06, 0.95, 0, 0.83, -14.6, i % 2 ? M.gear : M.frame, { parent: g, bevel: 0.015, turn: [-0.13, 0, 0] });
    K.box(0.035, 0.05, 0.9, 0.125, 0.9, -13.8, M.gear, { parent: g });
    if (i % 5 === 0) K.box(0.14, 0.1, 0.2, 0, 0.9, -14.25, M.pale, { parent: g });
  }
  K.lathe([[0.74, 0], [0.7, 0.04], [0.66, 0]], 0, EY, -14.28, M.steel, 'z', { segments: 32 });
  K.lathe([[0.72, 0.1], [0.58, -0.02], [0.46, 0.1], [0.4, 0.02], [0.24, -0.08], [0, -0.1]], 0, EY, -13.95, M.glow, 'z', { segments: 32 });
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI; K.box(0.035, 0.17, 0.12, 0.59 * Math.sin(a), EY + 0.59 * Math.cos(a), -14.0, M.frame, { turn: [0, 0, -a] }); }
  for (const [a, b] of [[0.42, 0.5], [0.25, 0.29]]) K.lathe([[a, 0.02], [a, -0.09], [b, -0.09], [b, 0.02]], 0, EY, -13.97, M.gear, 'z', { segments: 36 });
  K.lathe([[0.16, 0], [0.14, -0.14], [0.05, -0.22], [0, -0.22]], 0, EY, -14.03, M.gear, 'z', { segments: 20 });

  // MARK: Landing gear. Legs are drawn standing, then folded backward by the inverse of the app's motion;
  // the feet turn the other way, so they stay level. Doors cover a dark bay plate.
  const legs = [['F', 0, -2.12, 10.75, 1.0], ['R', 1.35, -2.42, 2.45, 0.9], ['L', -1.35, -2.42, 2.45, 0.9], ['B', 0, -1.72, -10.0, 1.0]];
  for (const [n, x, y, z, w] of legs) {
    const g = K.group(`Gear_${n}`, x, y, z), h = Math.abs(GROUND - y) - 0.2, O = { parent: g };
    // Standing pose drawn in a child, so that only the group itself moves.
    const leg = K.group('Leg', 0, 0, 0, g), Q = { parent: leg };
    g.rotation.x = Math.PI / 2;
    for (const e of [-1, 1]) { K.bar([0.17 * e, 0.05, 0], [0.13 * e, -h * 0.52, -0.2], 0.13, 0.28, M.gear, { ...Q, bevel: 0.03 }); K.bar([0.13 * e, -h * 0.5, -0.2], [0.1 * e, -h, 0], 0.13, 0.24, M.gear, { ...Q, bevel: 0.03 }); K.cylinder(0.05, h * 0.62, 0.06 * e, -h * 0.36, 0.1, M.steel, 'y', { ...Q, segments: 10 }); }
    K.cylinder(0.1, 0.5, 0, 0, 0, M.gear, 'x', { ...Q, segments: 16 }); K.cylinder(0.08, 0.42, 0, -h * 0.51, -0.2, M.steel, 'x', { ...Q, segments: 14 }); K.box(0.16, h * 0.5, 0.12, 0, -h * 0.3, 0, M.frame, { ...Q, bevel: 0.03 });
    const foot = K.group(`Foot_${n}`, 0, -h, 0, leg), F = { parent: foot };
    foot.rotation.x = -Math.PI / 2;
    K.cylinder(0.09, 0.4, 0, 0, 0, M.steel, 'x', { ...F, segments: 14 });
    // Two hinged pads, open frames at both ends.
    for (const e of [-1, 1]) {
      K.slab([[0.05 * e, 0.08], [0.32 * e, 0.06], [0.78 * e, -0.1], [0.84 * e, -0.2], [0.05 * e, -0.2]], -0.34 * w, 0.34 * w, M.gear, { ...F, bevel: 0.04 });
      K.box(0.4 * w, 0.03, 0.26, 0, -0.02, 0.5 * e, M.black, { ...F, turn: [0.33 * e, 0, 0] }); K.box(0.5 * w, 0.06, 0.1, 0, 0.09, 0.2 * e, M.pale, F);
    }
    K.box(0.86 * w, 0.06, 1.25, 0, -0.17, 0, M.frame, { ...F, bevel: 0.02 });
  }
  // Bays and doors: [name, hinge x, y, z range, width, side the door swings to].
  const doors = [['Bay_FR', 0.62, 1, 11.0, 8.35, keel, 0.62], ['Bay_FL', -0.62, -1, 11.0, 8.35, keel, 0.62], ['Bay_R', 1.86, 1, 3.35, 0.05, keel, 0.5], ['Bay_RI', 0.86, -1, 3.35, 0.05, keel, 0.5], ['Bay_L', -1.86, -1, 3.35, 0.05, keel, 0.5], ['Bay_LI', -0.86, 1, 3.35, 0.05, keel, 0.5], ['Bay_BR', 0.56, 1, -9.6, -12.8, () => -2.25, 0.56], ['Bay_BL', -0.56, -1, -9.6, -12.8, () => -2.25, 0.56]];
  for (const [n, x, s, z0, z1, low, w] of doors) {
    const inner = x - s * w, y0 = low(x, (z0 + z1) / 2) - 0.02, g = K.group(n, x, y0, 0);
    // The door is a bent plate following the keel; its group turns about the outer edge.
    const line = rounded([[x, z0], [inner + s * 0.008, z0], [inner + s * 0.008, z1], [x, z1]], 0.03);
    K.bent(line, (a, z, d) => [a - x, low(a, z) - d - y0, z], 0.035, 0.075, n.startsWith('Bay_B') ? M.pale : M.panel, { cell: 0.4, round: 0.015, parent: g });
    K.bent([[lerp(x, inner, 0.75), z0 - 0.4], [lerp(x, inner, 0.72), z0 - 0.4], [lerp(x, inner, 0.72), z1 + 0.4], [lerp(x, inner, 0.75), z1 + 0.4]], (a, z, d) => [a - x, low(a, z) - d - y0, z], 0.07, 0.08, M.black, { cell: 2, round: 0, parent: g });
    K.bent(line, (a, z, d) => [a, low(a, z) - d, z], 0, 0.03, M.black, { cell: 0.5, round: 0 });
  }

  const moving = ['Ramp', ...legs.flatMap(([n]) => [`Gear_${n}`, `Foot_${n}`]), ...doors.map(([n]) => n), 'Cargo_RT', 'Cargo_RB', 'Cargo_LT', 'Cargo_LB'];
  return bake(THREE, root, {
    moving,
    share: { Cargo_RB: 'Cargo_RT', Cargo_LT: 'Cargo_RT', Cargo_LB: 'Cargo_RT', Gear_L: 'Gear_R', Foot_L: 'Foot_R', Foot_B: 'Foot_F' },
    keep: (x, y, z) => (x > 0.1 && x < 2.9 && y > -1.7 && y < 0.7 && z > 6.1 && z < 8.3) || (z > 12.28 && Math.abs(x) < 1.7 && y > -1.2 && y < 0.95),
    noShadow: ['Glass', 'Lamp', 'Cyan', 'NavRed', 'Screen'],
    maxEdge: 3.2,
    uv: (material, p, n) => {
      const [x, y, z] = n.map(Math.abs);
      if (material.name === 'Crate') {
        // Same drawing on every crate: place inside its cell, then one of the four tiles.
        const cell = (v, c, count) => { const t = (v - c) / P + count / 2; return clamp(t - clamp(Math.floor(t + 0), 0, count - 1), 0.03, 0.97); };
        const a = cell(p[0], 4.2, 2), b = cell(p[1], 1.98, 2), c = cell(p[2], CZ, 4);
        const [u, v, f] = z > x && z > y ? [a, b, 0] : y > x ? [c, a, 1] : [c, b, 2];
        return [(f + clamp((u - 0.05) / 0.9)) / 4, clamp((v - 0.05) / 0.9)];
      }
      return (y > x && y > z ? [p[2], p[0]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 4);
    },
  });
}
