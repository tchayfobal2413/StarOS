// Original Drake Cutter, modelled by hand from public views (above, below, sides, front, rear, landed).
// No game asset is used; the inside of the hold, seldom shown, is simplified.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 20 × 12.6 × 5.2 m.
// Named nodes for the app: "Ramp" (the slanted tail door, hinged at its lower edge: turning −X lowers it),
// "Gear_F", "Gear_R", "Gear_L" (stored folded, +90° about X deploys them) and "Pod_R", "Pod_L" (the engine
// pods: −90° about X stands them up when VTOL is on). "EngineGlow" lights up with engine power.
//
// buildCutterScout: olive paint, radar dish on the roof, hoop at the tail, two nozzles a pod.
// buildCutterRambler: teal paint, fuel tank pack on the roof, tall plates at the tail, four nozzles a pod.

import { bake } from '../asgard/detail.js';
import { boxMap, hullKit, hullPaint } from '../andromeda/andromeda.js';

const LOOKS = {
  base: { hull: 0x6c6e72, shade: 0x55575b, dark: 0x36383b, trim: 0xd8930c, glass: 0xc07a08 },
  scout: { hull: 0x7d8068, shade: 0x3e4043, dark: 0x2f3134, trim: 0xc4241a, glass: 0xa03a30 },
  rambler: { hull: 0x3f585c, shade: 0x454a4c, dark: 0x2d3133, trim: 0xd8930c, glass: 0x4c6f68 },
};

export const buildCutter = (THREE) => build(THREE, 'base');
export const buildCutterScout = (THREE) => build(THREE, 'scout');
export const buildCutterRambler = (THREE) => build(THREE, 'rambler');

function build(THREE, version) {
  const scout = version === 'scout', rambler = version === 'rambler', look = LOOKS[version];
  const M = hullPaint(THREE, look);
  M.glass.color.setHex(look.glass); M.glass.opacity = 0.42;
  M.hazard = new THREE.MeshStandardMaterial({ name: 'Hazard', color: 0xd8a010, metalness: 0.1, roughness: 0.55 });
  M.chrome = new THREE.MeshStandardMaterial({ name: 'Chrome', color: 0xb4bac4, metalness: 0.9, roughness: 0.25 });
  const root = new THREE.Group();
  root.name = 'DrakeCutter';
  const K = hullKit(THREE, root, M);
  const { body, patch, rect, stripe, plates, raise, blade, box, bar, both, side, mix, skin, slab, prism, lathe, cylinder, group } = K;
  const lerp = (a, b, t) => a + (b - a) * t;
  /** Round pipe through points, elbows filled with balls. */
  const pipe = (points, r, material, kit = K, n = 10) => points.forEach((q, i) => {
    if (i) { const p = points[i - 1], d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), m = kit.cylinder(r, d, 0, 0, 0, material, 'z', { segments: n }); m.position.set(...mix(p, q, 0.5)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize()); }
    if (i && i < points.length - 1) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, n, 6), material); b.position.set(...q); kit.group('', 0, 0, 0).add(b); }
  });
  /** Ribbed hose: a pipe with rings. */
  const hose = (points, r, material, kit = K) => { pipe(points, r, material, kit); points.forEach((q, i) => { if (!i) return; const p = points[i - 1], d = Math.hypot(...q.map((e, k) => e - p[k])), n = Math.floor(d / 0.16); for (let k = 1; k < n; k++) { const m = kit.cylinder(r * 1.16, 0.05, 0, 0, 0, material, 'z', { segments: 10 }); m.position.set(...mix(p, q, k / n)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...q.map((e, k2) => e - p[k2])).normalize()); } }); };
  /** Hazard band: short slanted bars between a and b, on the plane facing `out`. */
  const hazard = (a, b, up, out, n) => { const back = raise([a, b, b.map((e, i) => e + up[i]), a.map((e, i) => e + up[i])], out, 0.008, M.black, { base: 0.01, bevel: 0 }); for (let i = 0; i < n; i++) { const p = mix(a, b, (i + 0.1) / n), q = mix(a, b, (i + 0.55) / n), k = (b.map((e, j) => (e - a[j]) / n * 0.35)); raise([p, q, q.map((e, j) => e + up[j] + k[j]), p.map((e, j) => e + up[j] + k[j])], out, 0.014, M.hazard, { base: 0, bevel: 0 }); } return back; };
  /** Small manoeuvring thruster plate on a facet. */
  const jet = (b, i, z, u, s, w = 0.27) => { const wide = Math.hypot(...K.sub(b.at(i, z, 1, s), b.at(i, z, 0, s))), du = w / wide; patch(b, i, rect(z + w, z - w, u - du, u + du), 0.03, M.dark, { s }); patch(b, i, rect(z + w * 0.62, z - w * 0.62, u - du * 0.62, u + du * 0.62), 0.045, M.black, { s }); patch(b, i, rect(z + w * 0.3, z - w * 0.3, u - du * 0.3, u + du * 0.3), 0.055, M.glow, { s }); for (const e of [-1, 1]) stripe(b, i, [[z + w, u + e * du * 1.28], [z - w, u + e * du * 1.28]], 0.05, M.hazard, { s, h: 0.012 }); };

  // MARK: Hull
  const ringAt = {
    5.75: [[1.05, 2.0], [1.5, 1.9], [1.95, 1.36], [2.2, 0.3], [2.25, -1.0], [1.6, -2.15], [0.8, -2.15]],
    4.0: [[1.4, 2.05], [1.85, 1.95], [2.42, 1.34], [2.72, 0.2], [2.74, -1.1], [1.85, -2.3], [0.8, -2.3]],
    1.6: [[1.95, 2.05], [2.32, 1.95], [2.86, 1.3], [3.02, 0.1], [3.02, -1.2], [2.05, -2.42], [0.8, -2.42]],
    '-2.2': [[2.0, 2.05], [2.36, 1.95], [2.9, 1.3], [3.04, 0.0], [3.02, -1.2], [2.05, -2.42], [0.8, -2.42]],
    '-3.2': [[1.62, 2.05], [2.12, 1.95], [2.66, 1.3], [2.92, 0.0], [2.94, -1.2], [2.02, -2.38], [0.8, -2.38]],
  };
  const Z = [5.75, 4.0, 1.6, -2.2, -3.2];
  const hull = body(M.shade, Z.map((z) => [z, ...ringAt[z]]), { sym: true });
  const last = ringAt['-3.2'];
  const slope = (y) => -4.5 - (y + 2.05) * 1.06; // the tail is cut along the door
  const taper = (z) => (z > -5.5 ? lerp(1, 0.94, (-3.2 - z) / 2.3) : z > -7 ? lerp(0.94, 0.83, (-5.5 - z) / 1.5) : lerp(0.83, 0.62, (-7 - z) / 1.9));
  const loop = (k, f) => { const half = last.map(([x, y]) => { const z = f(y), c = [x * k * taper(z), (y - 0) * (y > 0 ? k * 1.0 : k), z]; return c; }); return [...half, ...[...half].reverse().map(([x, y, z]) => [-x, y, z])]; };
  const parts = [0, 0.25, 0.5, 0.75, 1];
  skin(parts.map((t) => loop(1, (y) => lerp(-3.2, slope(y), t))), M.shade, { crease: 20, caps: [false, false] });
  { // Lining of the hold: the same walls, a little smaller, seen from inside.
    const rings = parts.map((t) => loop(0.92, (y) => lerp(-3.25, slope(y) + 0.05, t))), tris = [], c = [0, -0.2];
    for (let i = 0; i + 1 < rings.length; i++) rings[i].forEach((p, j) => {
      const k = (j + 1) % rings[i].length, q = [p, rings[i][k], rings[i + 1][k], rings[i + 1][j]];
      for (const f of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { const n = K.cross(K.sub(f[1], f[0]), K.sub(f[2], f[0])); tris.push(n[0] * (c[0] - f[0][0]) + n[1] * (c[1] - f[0][1]) < 0 ? [f[0], f[2], f[1]] : f); }
    });
    K.kit.soup(tris, M.shade, undefined, root, 20);
  }
  const rim = (k0, k1, d, m) => skin([loop(k0, (y) => slope(y) + 0.1), loop(k0, (y) => slope(y) - d), loop(k1, (y) => slope(y) - d), loop(k1, (y) => slope(y) + 0.1)], m, { crease: 15, caps: [false, false] });
  rim(1.035, 0.96, 0.05, M.hull); rim(0.965, 0.9, 0.02, M.steel);
  const tail = {
    at: (i, z, u, s) => { const [x, y] = mix(last[i], last[i + 1], u); return [x * taper(z) * s, y, z]; },
    middle: () => [1.2, -0.3], cuts: [-3.2, -4.4, -5.5, -6.25, -7, -8],
  };
  // Upper shoulders: light armour amidships, dark plating before and after.
  both((s) => {
    for (let z = 5.6; z > 2.95; z -= 0.52) { patch(hull, 1, rect(z, z - 0.48, 0.04, 0.97), 0.045, M.shade, { s }); patch(hull, 0, rect(z, z - 0.48, 0.1, 0.95), 0.03, M.shade, { s }); }
    patch(hull, 1, rect(2.88, 1.28, 0.04, 0.97), 0.06, M.shade, { s }); for (let i = 0; i < 5; i++) stripe(hull, 1, [[2.5 - i * 0.16, 0.2], [2.5 - i * 0.16 - 0.001, 0.55]], 0.06, M.black, { s, h: 0.075 });
    patch(hull, 1, [[1.2, 0.02], [-3.1, 0.02], [-3.1, 0.98], [1.2, 0.98]], 0.1, M.hull, { s }); patch(hull, 0, rect(1.2, -3.1, 0.04, 0.98), 0.09, M.hull, { s });
    patch(hull, 2, [[-0.5, 0], [-3.1, 0], [-3.0, 0.42], [-2.5, 0.62], [-1.2, 0.62], [-0.9, 0.4]], 0.07, M.hull, { s });
    for (const z of [0.4, -2.7]) stripe(hull, 0, [[z + 0.3, 0.5], [z - 0.3, 0.5]], 0.1, M.black, { s, h: 0.1 });
    raise([[-0.05, 0.14], [-0.62, 0.14], [-0.62, 0.58]].map(([z, u]) => { const p = hull.at(1, z, 0.55 + u * 0.7, s); return p; }), [s, 0.5, 0], 0.115, M.trim, { bevel: 0 });
    if (scout || rambler) patch(hull, 1, rect(5.55, 3.0, 0.02, 0.1), 0.07, M.hull, { s });
    // Flank: door panel, cable tray and the smooth plating.
    patch(hull, 2, [[5.6, 0.12], [3.95, 0.06], [3.95, 1], [5.6, 1]], 0.05, scout || rambler ? M.hull : M.shade, { s });
    patch(hull, 3, rect(5.6, 3.95, 0, 1), 0.05, scout || rambler ? M.hull : M.shade, { s });
    patch(hull, 2, rect(3.85, 1.9, 0.06, 1), 0.05, scout || rambler ? M.hull : M.shade, { s }); patch(hull, 3, rect(3.85, 1.9, 0, 1), 0.05, scout || rambler ? M.hull : M.shade, { s });
    { const f = (z, y, d) => { const u = (0.2 - y) / 1.3, p = y > 0.25 ? hull.at(2, z, (1.34 - y) / 1.14, s) : hull.at(3, z, u, s); return [p[0] + d * s, y, z]; }; // hatch box standing proud
      const ring = (d, k) => [[5.55, 0.62], [5.4, 0.75], [4.5, 0.75], [4.4, 0.62], [4.4, -0.85], [4.55, -1.0], [5.4, -1.0], [5.55, -0.85]].map(([z, y]) => f(4.97 + (z - 4.97) * k, -0.12 + (y + 0.12) * k, d));
      skin([ring(-0.1, 1), ring(0.14, 1), ring(0.22, 0.92)], scout || rambler ? M.hull : M.shade, { crease: 15, caps: [false, true] });
      for (let i = 0; i < 6; i++) box(0.03, 0.75, 0.035, f(4.7, 0, 0.23)[0], -0.05, 4.62 + i * 0.07, M.black);
      for (const [z, y] of [[5.35, -0.72], [4.6, -0.75]]) box(0.03, 0.16, 0.16, f(z, y, 0.23)[0], y, z, M.dark); box(0.03, 0.06, 0.2, f(4.6, 0.35, 0.23)[0], 0.35, 4.55, M.hazard);
      for (const y of [1.05, 0.9]) { const p = f(5.68, y, 0.02); lathe([[0.075, -0.05], [0.075, 0.03], [0, 0.03]], p[0], y, 5.7, M.lamp, 'x', { segments: 10 }); }
      box(0.04, 0.5, 0.34, f(4.18, 0.1, 0.05)[0], 0.3, 4.2, M.dark, { bevel: 0.01 }); box(0.05, 0.28, 0.2, f(4.18, 0.1, 0.06)[0], 0.36, 4.2, M.black);
      for (const y of [-0.55, -0.12]) { const p = f(4.2, y, 0.07); lathe([[0.07, -0.05], [0.07, 0.03], [0.04, 0.03], [0.04, 0]], p[0], y, 4.2, M.amber, 'x', { segments: 10 }); }
      box(0.06, 0.42, 1.0, f(2.75, 0.25, 0.04)[0], 0.3, 2.75, M.dark); for (const y of [0.16, 0.28, 0.4]) pipe([[f(3.2, y, 0.08)[0], y, 3.22], [f(2.9, y, 0.12)[0], y + 0.03, 2.8], [f(2.4, y, 0.12)[0], y, 2.3]], 0.045, M.steel); }
    // Frames round the hull, showing their pale lower edges.
    for (const [z, w] of [[5.62, 0.16], [2.05, 0.2], [-3.3, 0.18]]) for (const i of [2, 3, 4, 5]) if (!(i === 2 && z < 3 && z > 0)) { const b = z > -3.2 ? hull : tail; patch(b, i, rect(z, z - w, 0, i === 5 ? 0.75 : 1), 0.12, M.hull, { s, bevel: 0.05 }); }
    // Low flank: long lockers with a hose, radiators.
    patch(hull, 4, rect(5.3, 2.2, 0.08, 0.5), 0.06, M.dark, { s }); patch(hull, 4, rect(5.2, 2.3, 0.56, 0.9), 0.08, M.shade, { s });
    { const p = (z) => { const q = hull.at(4, z, 0.06, s); return [q[0] + 0.06 * s, q[1], z]; }; hose([p(5.3), p(3.8), p(2.3)], 0.09, M.steel); }
    for (let i = 0; i < 4; i++) patch(hull, 4, rect(-1.35 - i * 0.44, -1.72 - i * 0.44, 0.06, 0.92), 0.11, M.dark, { s });
    plates(hull, 4, 1.5, -1.2, { s, rows: [0.08, 0.5, 0.94], step: 1.1, chance: 0.9, material: M.shade });
    plates(hull, 5, 5.4, -3.0, { s, rows: [0.05, 0.75], step: 1.3, chance: 0.9, material: M.shade });
    for (let i = 0; i < 7; i++) stripe(hull, 5, [[4.6 - i * 0.18, 0.2], [4.48 - i * 0.18, 0.35]], 0.08, M.hazard, { s, h: 0.05 });
    raise([[1.0, -2.6], [1.45, -2.6], [1.45, -2.0]].map(([x, z]) => [(x + 0.35) * s, -2.42, z]), [0, -1, 0], 0.06, M.trim, { bevel: 0 });
    plates(hull, 3, -0.9, -3.1, { s, rows: [0.04, 0.96], step: 2, chance: 1, material: M.shade });
    // Tail flank: three uprights, a thruster and the little slanted window.
    for (const z of [-3.62, -4.55, -5.0]) for (const i of [2, 3]) patch(tail, i, rect(z, z - 0.09, 0.05, i === 3 && z < -4.8 ? 0.5 : 1), 0.09, M.dark, { s });
    patch(tail, 2, rect(-3.75, -4.48, 0.05, 1), 0.035, M.hull, { s }); patch(tail, 3, rect(-3.75, -4.48, 0, 0.95), 0.035, M.hull, { s });
    patch(tail, 2, [[-5.15, 0.05], [-7.35, 0.05], [-6.15, 0.92], [-5.15, 0.92]], 0.04, M.shade, { s }); patch(tail, 2, rect(-5.5, -5.68, 0.18, 0.45), 0.06, M.black, { s });
    for (const [z, u] of [[-3.68, 0.1], [-4.6, 0.12], [-5.98, 0.14]]) patch(tail, 2, rect(z, z - 0.12, u, u + 0.1), 0.1, M.hazard, { s });
    jet(tail, 3, -4.1, 0.06, s, 0.26);
    patch(tail, 3, [[-5.6, 0.02], [-6.2, 0.02], [-5.95, 0.28], [-5.6, 0.28]], 0.07, M.steel, { s }); patch(tail, 3, [[-5.72, 0.06], [-6.12, 0.06], [-5.95, 0.24], [-5.76, 0.24]], 0.09, M.trim, { s });
    plates(tail, 1, -3.3, -7.2, { s, rows: [0.04, 0.96], step: 1.2, chance: 1, material: M.shade }); plates(tail, 0, -3.3, -7.8, { s, rows: [0.05, 0.95], step: 1.6, chance: 1, material: M.hull });
    for (const z of [-5.2, -5.7]) { patch(tail, 1, rect(z, z - 0.36, 0.25, 0.75), 0.075, M.black, { s }); stripe(tail, 1, [[z - 0.05, 0.3], [z - 0.3, 0.3]], 0.05, M.hazard, { s, h: 0.09 }); }
    jet(tail, 1, -6.4, 0.5, s, 0.24);
    jet(hull, 0, 5.2, 0.5, s, 0.2); jet(hull, 5, 5.15, 0.45, s, 0.24);
    // Hose between the engine ring and the shoulder.
    hose([[3.05 * s, 0.62, -1.2], [3.22 * s, 0.6, -2.3], [3.16 * s, 0.75, -2.75], [2.95 * s, 1.15, -2.8]], 0.1, M.steel); hose([[3.05 * s, 0.4, -1.2], [3.25 * s, 0.36, -2.5], [3.12 * s, 0.6, -3.05], [2.86 * s, 1.1, -3.1]], 0.1, M.steel);
  });

  // MARK: Roof
  const Y = 2.05;
  const deck = (points, h, m, base = 0) => both((s) => raise(points.map(([z, x]) => [x * s, Y + base, z]), [0, 1, 0], h, m));
  deck([[6.2, 0], [6.2, 0.45], [5.6, 0.95], [2.6, 0.42], [2.6, 0]], 0.03, M.hull); deck([[5.5, 0.95], [1.4, 1.75], [0.5, 1.4], [2.55, 0.46]], 0.03, M.hull);
  deck([[1.3, 1.78], [0.55, 1.93], [-2.3, 1.93], [-2.9, 1.55], [-2.9, 1.42], [0.5, 1.42]], 0.05, M.hull); deck([[2.4, 0], [2.4, 0.42], [0.45, 1.36], [-2.9, 1.36], [-2.9, 0]], 0.03, scout || rambler ? M.hull : M.shade);
  if (!rambler) { deck([[0.8, 0], [0.8, 0.35], [0.25, 0.72], [-2.7, 0.72], [-2.7, 0]], 0.06, scout || rambler ? M.hull : M.shade, 0.02); deck([[0.6, 0], [0.6, 0.27], [0.12, 0.6], [-2.6, 0.6], [-2.6, 0]], 0.03, M.hull, 0.07); }
  both((s) => {
    for (const x of [0.12, 0.42]) bar([x * s, Y + 0.05, 6.0], [x * s, Y + 0.05, 2.5], 0.035, 0.04, M.steel);
    box(0.09, 0.05, 0.5, 0.13 * s, Y + 0.07, 6.15, M.hazard);
    // Wells for hoses, tubes and their truss.
    hose([[0.82 * s, 2.02, 3.35], [0.86 * s, 2.24, 3.2], [1.1 * s, 2.24, 2.85], [1.1 * s, 2.22, 2.65]], 0.1, M.steel); pipe([[1.1 * s, 2.22, 2.65], [1.1 * s, 2.22, rambler ? 2.3 : -2.4]], 0.075, M.steel);
    for (const z of [2.6, 2.15, 0.2, -1.1, -2.2]) if (!rambler || z > 2.4) cylinder(0.12, 0.16, 1.1 * s, 2.22, z, M.dark, 'z', { segments: 12 });
    if (!rambler) {
      cylinder(0.082, 0.1, 1.1 * s, 2.22, -1.25, M.hazard, 'z', { segments: 10 });
      hose([[1.1 * s, 2.22, -2.4], [1.02 * s, 2.24, -2.65], [0.6 * s, 2.28, -2.8], [0.22 * s, 2.32, -3.15], [0.2 * s, 2.32, -3.4]], 0.085, M.steel);
      bar([1.42 * s, 2.27, 2.0], [1.42 * s, 2.27, -2.5], 0.05, 0.05, M.dark); for (const z of [1.9, 0.0, -2.4]) bar([1.42 * s, 2.02, z], [1.42 * s, 2.27, z], 0.05, 0.05, M.dark);
      if (!scout) for (const [z, d] of [[0.02, 1], [0.02, -1], [-2.42, 1]]) bar([1.42 * s, 2.3, z + d * 0.72], [0.62 * s, 2.3, z], 0.05, 0.05, M.dark);
    }
    bar([1.62 * s * 0.98, 2.1, -3.15], [1.0 * s, 2.1, -8.6], 0.2, 0.14, M.hull);
    for (const [z, x] of [[4.9, 1.0], [0.3, 1.75], [-1.7, 1.75]]) box(0.12, 0.05, 0.2, x * s, Y + 0.07, z, M.lamp);
    bar([0.9 * s, 2.12, 7.0], [0.9 * s, 2.2, 5.9], 0.05, 0.05, M.steel); for (const z of [4.8, 4.3, 3.8]) box(0.14, 0.06, 0.08, (1.3 + (4.8 - z) * 0.17) * s, 2.1, z, M.steel);
  });
  if (!rambler && !scout) for (const z of [0.02, -2.42]) bar([-1.42, 2.3, z], [1.42, 2.3, z], 0.07, 0.06, M.dark);
  bar([-0.62, 2.2, 0.25], [0.62, 2.2, 0.25], 0.04, 0.04, M.dark);
  // Power unit in its well, then the ladder of beams to the tail.
  box(1.9, 0.05, 5.2, 0, 2.04, -5.8, M.dark);
  slab([[-3.3, 2.05], [-3.4, 2.36], [-4.25, 2.36], [-4.35, 2.05]], -0.42, 0.42, M.hull, { bevel: 0.06 }); box(0.7, 0.24, 0.6, 0, 2.18, -4.6, M.shade, { bevel: 0.05 }); cylinder(0.17, 0.2, 0, 2.3, -3.28, M.dark, 'z', { segments: 14 });
  both((s) => {
    pipe([[0.36 * s, 2.24, -3.7], [0.62 * s, 2.3, -3.75], [0.72 * s, 2.22, -4.0], [0.72 * s, 2.2, -4.25]], 0.09, M.steel); cylinder(0.14, 0.75, 0.72 * s, 2.2, -4.6, M.chrome, 'z', { segments: 14 }); for (const z of [-4.25, -4.95]) cylinder(0.155, 0.08, 0.72 * s, 2.2, z, M.dark, 'z', { segments: 14 });
    for (const x of [0.1, 0.2, 0.3]) pipe([[x * s, 2.25, -4.85], [x * s, 2.32, -5.1], [x * s, 2.24, -5.4]], 0.03, M.steel);
    box(0.4, 0.22, 1.6, 0.36 * s, 2.18, -6.0, M.dark, { bevel: 0.05 }); box(0.3, 0.04, 1.2, 0.36 * s, 2.3, -6.1, M.black); box(0.1, 0.03, 0.16, 0.36 * s, 2.31, -5.6, M.amber);
    for (const x of [0.2, 0.5]) bar([x * s, 2.09, -6.8], [x * s, 2.09, -8.7], 0.06, 0.05, M.steel);
    bar([0.95 * s, 2.2, -7.1], [0.55 * s, 2.2, -7.7], 0.05, 0.05, M.steel);
  });
  for (const z of [-7.15, -7.75, -8.6]) bar([-1.05, 2.16, z], [1.05, 2.16, z], 0.08, 0.08, M.dark);

  // MARK: Nose
  const nose = body(M.shade, [
    [8.95, [0.8, 0.0], [1.25, -0.06], [1.34, -0.3], [1.36, -0.95], [1.2, -1.12], [0.6, -1.14]],
    [8.3, [0.7, 0.12], [1.36, 0.1], [1.52, -0.1], [1.54, -1.0], [1.36, -1.14], [0.6, -1.15]],
    [7.75, [0.7, 0.46], [1.32, 0.46], [1.62, 0.2], [1.68, -1.0], [1.5, -1.16], [0.6, -1.18]],
    [6.4, [0.7, 0.5], [1.45, 0.5], [1.86, 0.2], [1.92, -1.02], [1.7, -1.2], [0.6, -1.3]],
    [5.6, [0.7, 0.5], [1.6, 0.5], [2.02, 0.2], [2.08, -1.05], [1.8, -1.3], [0.6, -1.5]],
  ], { sym: true, radius: 0.14 });
  both((s) => {
    patch(nose, 2, [[7.6, 0.06], [6.4, 0.06], [6.3, 0.94], [7.95, 0.94]], 0.06, M.shade, { s }); patch(nose, 2, rect(6.22, 5.7, 0.06, 0.94), 0.04, M.shade, { s });
    jet(nose, 2, 7.25, 0.62, s, 0.26); for (const [z, u] of [[7.75, 0.8], [6.05, 0.7], [6.45, 0.35]]) patch(nose, 2, rect(z, z - 0.12, u, u + 0.1), 0.07, z < 6.2 ? M.amber : M.dark, { s });
    hazard([1.32 * s, -0.02, 8.86], [0.42 * s, 0.03, 8.86], [0, 0.0, -0.13], [0, 1, 0], 9); hazard([1.45 * s, 0.13, 8.5], [1.48 * s, 0.2, 8.1], [-0.1 * s, 0, 0], [0, 1, 0.3], 4);
    // Lamps at the front and on the cheeks.
    box(0.34, 0.42, 0.04, 0.85 * s, -0.34, 8.97, M.steel, { bevel: 0.01 }); cylinder(0.12, 0.05, 0.86 * s, -0.42, 9.0, M.lamp, 'z', { segments: 16 }); cylinder(0.07, 0.05, 0.78 * s, -0.22, 9.0, M.dark, 'z', { segments: 12 });
    box(0.22, 0.3, 0.1, 1.05 * s, 0.38, 7.95, M.dark, { bevel: 0.02 }); for (const y of [0.3, 0.46]) cylinder(0.07, 0.1, 1.05 * s, y, 8.0, M.lamp, 'z', { segments: 10 });
    // Winch shackles.
    slab([[9.02, -0.1], [9.2, -0.02], [9.2, -0.42], [9.02, -0.5]], 0.36 * s, 0.44 * s, M.steel, { bevel: 0.01 });
    lathe([[0.09, 0], [0.09, 0.1], [0.05, 0.1]], 1.12 * s, 0.05, 8.55, M.dark, 'y', { segments: 12 });
    // Under the chin: pale frames sloping back to the hull, hoses, guns.
    bar([0.95 * s, -1.3, 9.05], [1.5 * s, -1.72, 7.4], 0.3, 0.12, M.hull); bar([1.5 * s, -1.72, 7.4], [1.75 * s, -1.95, 5.6], 0.32, 0.14, M.hull); bar([0.95 * s, -1.3, 9.05], [0.95 * s, -1.75, 8.85], 0.3, 0.12, M.hull); bar([0.95 * s, -1.75, 8.85], [1.35 * s, -2.1, 5.7], 0.22, 0.14, M.dark);
    hose([[0.9 * s, -1.42, 8.8], [1.1 * s, -1.42, 8.2], [1.45 * s, -1.6, 7.0]], 0.1, M.steel);
    box(0.24, 0.5, 0.36, 0.62 * s, -1.45, 8.85, M.dark, { bevel: 0.04 });
    cylinder(0.11, 0.5, 0.52 * s, -1.9, 8.55, M.dark, 'y', { segments: 12 }); box(0.18, 0.16, 0.75, 0.52 * s, -2.08, 8.55, M.dark, { bevel: 0.03 }); box(0.12, 0.08, 0.5, 0.52 * s, -1.97, 8.75, M.steel);
    for (const e of [-0.05, 0.05]) cylinder(0.025, 1.1, (0.52 + e) * s, -2.06, 9.35, M.steel, 'z', { segments: 8 }); cylinder(0.045, 0.2, 0.52 * s, -2.06, 9.85, M.black, 'z', { segments: 8 });
  });
  prism([[-1.4, -1.1], [1.4, -1.1], [1.1, -1.85], [-1.1, -1.85]], 5.6, 8.4, M.dark, { bevel: 0.06 }); box(1.0, 0.1, 2.9, 0, -1.9, 7.2, M.black);
  for (const z of [7.6, 7.3, 7.0, 6.7]) box(1.3, 0.09, 0.09, 0, -1.96, z, M.steel); cylinder(0.12, 1.3, 0, -1.5, 9.0, M.dark, 'x', { segments: 12 });
  box(1.4, 0.55, 0.06, 0, -0.32, 8.95, M.dark, { bevel: 0.02 }); bar([-0.38, 0.03, 9.18], [0.38, 0.03, 9.18], 0.07, 0.07, M.steel); bar([-0.38, -0.28, 9.18], [0.38, -0.28, 9.18], 0.06, 0.06, M.steel); box(0.5, 0.13, 0.05, 0, -0.03, 9.02, M.lamp);
  box(0.5, 0.36, 0.05, 0, -0.94, 8.98, M.black); for (const x of [-0.17, 0.17]) box(0.07, 0.26, 0.03, x, -0.94, 9.01, M.hazard, { turn: [0, 0, 0.5 * Math.sign(x)] }); lathe([[0.09, 0], [0.09, 0.04], [0.05, 0.04], [0, 0.02]], 0, -0.94, 9.0, M.amber, 'z', { segments: 12 });

  // MARK: Cabin: posts, panes, roof and the seat
  const A = [0.6, 1.36, 7.72], B = [0.66, 0.52, 8.3], C = [0.26, 0.14, 8.58], D = [1.22, 1.2, 7.35], E = [1.3, 0.52, 7.82], F = [1.5, 1.16, 6.5], G = [1.5, 0.52, 6.15], H = [1.44, 0.85, 7.62];
  const flip = (p, s) => [p[0] * s, p[1], p[2]];
  const pane = (p, out) => raise(p, out, 0.012, M.glass, { base: 0.012, bevel: 0 });
  pane([flip(A, 1), flip(B, 1), flip(C, 1), flip(C, -1), flip(B, -1), flip(A, -1)], [0, 0.5, 1]);
  bar(flip(A, 1), flip(A, -1), 0.12, 0.12, M.dark); bar(flip(C, 1), flip(C, -1), 0.12, 0.1, M.dark);
  pane([[0.62, 1.44, 7.6], [0.62, 1.62, 6.95], [-0.62, 1.62, 6.95], [-0.62, 1.44, 7.6]], [0, 1, 0.3]);
  bar([-0.66, 1.64, 6.9], [0.66, 1.64, 6.9], 0.1, 0.08, M.hull);
  both((s) => {
    const [a, b, c, d, e, f, g] = [A, B, C, D, E, F, G].map((p) => flip(p, s));
    pane([a, d, e, b], [s, 0.3, 1]); pane([d, f, g, e], [s, 0.2, 0]);
    for (const [p, q, w] of [[a, b, 0.13], [b, c, 0.12], [a, d, 0.12], [d, e, 0.15], [b, e, 0.1], [e, g, 0.12], [d, f, 0.12], [f, g, 0.18]]) bar(p, q, w, 0.1, M.shade);
    // Roof and brow.
    const R = [[0.6, 1.42, 7.72], [1.22, 1.26, 7.35], [1.5, 1.22, 6.45], [1.95, 1.36, 5.7], [1.5, 1.92, 5.7], [0.7, 1.92, 5.7], [0.66, 1.66, 6.9]].map((p) => flip(p, s));
    raise([R[0], R[1], [0.95 * s, 1.68, 6.75], [0.66 * s, 1.66, 6.9]], [s, 1, 0.4], 0.06, M.shade); raise([R[1], R[2], [1.12 * s, 1.78, 6.35], [0.95 * s, 1.68, 6.75]], [s, 1, 0], 0.06, M.shade); raise([R[2], R[3], R[4], [1.12 * s, 1.78, 6.35]], [s, 1, 0], 0.06, M.shade);
    raise([[0.66 * s, 1.66, 6.9], [0.95 * s, 1.68, 6.75], [1.12 * s, 1.78, 6.35], R[4], [0, 1.95, 5.7], [0, 1.66, 6.9]], [0, 1, 0], 0.06, M.shade);
    raise([f, R[3], [2.2 * s, 0.5, 5.65], g], [s, 0, 0], 0.05, M.shade); stripe(hull, 1, [[5.7, 0.5], [5.6, 0.5]], 0.1, M.steel, { s });
    for (const z of [6.3, 6.15]) box(0.04, 0.12, 0.05, 1.42 * s, 1.55, z, M.black, { turn: [0, 0, 0.8 * s] });
    pipe([[0.72 * s, 1.72, 7.3], [0.72 * s, 1.95, 7.1], [0.72 * s, 2.14, 6.0]], 0.03, M.steel);
    box(0.5, 0.35, 0.9, 0.95 * s, 0.6, 7.0, M.dark, { bevel: 0.05 }); box(0.4, 0.26, 0.03, 0.78 * s, 0.85, 7.45, M.display, { turn: [-0.4, 0.5 * s, 0] }); bar([0.3 * s, 0.75, 7.6], [0.42 * s, 0.55, 7.0], 0.05, 0.05, M.amber);
  });
  box(3.1, 1.5, 0.1, 0, 1.0, 5.85, M.black); box(2.6, 0.08, 2.3, 0, 0.42, 6.9, M.black);
  box(0.62, 0.16, 0.6, 0, 0.72, 6.75, M.seat, { bevel: 0.05 }); box(0.58, 0.95, 0.16, 0, 1.12, 6.45, M.seat, { bevel: 0.06, turn: [-0.12, 0, 0] }); box(0.34, 0.24, 0.16, 0, 1.52, 6.38, M.seat, { bevel: 0.05 });
  box(0.7, 0.16, 0.3, 0, 0.62, 7.85, M.dark, { bevel: 0.04 }); box(0.55, 0.26, 0.03, 0, 0.76, 7.75, M.screen, { turn: [-0.5, 0, 0] });

  // MARK: Belly
  both((s) => { bar([0.7 * s, -2.42, 5.15], [0.7 * s, -2.46, 2.45], 0.12, 0.1, M.steel); });
  for (const z of [5.15, 2.45]) bar([-0.7, z > 3 ? -2.36 : -2.46, z], [0.7, z > 3 ? -2.36 : -2.46, z], 0.12, 0.1, M.steel);
  box(1.6, 0.06, 7.6, 0, -2.4, -0.1, M.dark); box(0.9, 0.1, 0.5, 0, -2.44, 2.0, M.black);
  both((s) => {
    cylinder(0.16, 1.9, 1.13 * s, -2.56, -0.1, M.chrome, 'z', { segments: 16 }); for (const z of [1.0, -1.2]) { cylinder(0.13, 0.4, 1.13 * s, -2.52, z, M.steel, 'z', { segments: 12 }); box(0.36, 0.26, 0.09, 1.13 * s, -2.52, z * 0.86, M.dark); }
    pipe([[0.84 * s, -2.42, 1.85], [0.84 * s, -2.74, 1.65], [0.84 * s, -2.74, -1.3], [0.84 * s, -2.42, -1.45]], 0.035, M.steel);
    bar([0.7 * s, -2.62, -1.7], [0.7 * s, -2.62, -3.1], 0.07, 0.07, M.dark); bar([0.6 * s, -2.62, -1.8], [-0.6 * s, -2.62, -3.0], 0.05, 0.05, M.steel);
    slab([[-0.9, -2.4], [0.7, -2.4], [0.4, -2.56], [-0.6, -2.56]], 0.16 * s, 0.4 * s, M.shade, { bevel: 0.03 });
  });
  for (const z of [1.7, -1.35]) pipe([[-0.84, -2.74, z], [0.84, -2.74, z]], 0.035, M.steel); for (const z of [-1.7, -3.1]) bar([-0.75, -2.62, z], [0.75, -2.62, z], 0.07, 0.07, M.dark);
  prism([[-1.1, -2.34], [1.1, -2.34], [0.85, -2.56], [-0.85, -2.56]], -4.05, -1.6, M.shade, { bevel: 0.05 });

  // MARK: Hold
  box(4.0, 0.08, 1.15, 0, -2.13, -3.82, M.shade); prism([[-1.8, 1.85], [1.8, 1.85], [2.55, -0.9], [1.9, -2.2], [-1.9, -2.2], [-2.55, -0.9]], -3.32, -3.24, M.dark, { bevel: 0.02 }); box(0.9, 1.9, 0.06, 0, -1.1, -3.36, M.shade, { bevel: 0.02 }); box(0.5, 0.05, 0.04, 0, 0.05, -3.38, M.lamp);
  both((s) => { for (const [x, y] of [[1.0, -1.62], [1.0, -0.62], [1.95, -1.62]]) { box(0.86, 0.9, 0.86, x * s, y, -3.85, M.steel, { bevel: 0.05 }); box(0.88, 0.09, 0.88, x * s, y, -3.85, M.hazard); } box(0.1, 0.05, 2.4, 0.8 * s, 1.72, -5.4, M.lamp); bar([2.5 * s, -0.8, -3.4], [2.3 * s, -0.8, -5.4], 0.06, 0.1, M.hazard); });
  {
    const ramp = group('Ramp', 0, -2.05, -4.5), P = hullKit(THREE, ramp, M), o = [0, -1, -1];
    const on = (list, d = 0) => list.map(([x, y]) => [x, y + 2.05 - d * 0.69, slope(y) + 4.5 - d * 0.73]);
    const half = [[1.75, -2.0], [2.2, -1.75], [2.5, -1.15], [2.32, -0.4], [1.72, 0.9], [1.22, 1.75], [0.95, 1.86]], full = (k, l = half) => [...l.map(([x, y]) => [x * k, -0.1 + (y + 0.1) * k]), ...[...l].reverse().map(([x, y]) => [-x * k, -0.1 + (y + 0.1) * k])];
    P.raise(on(full(1)), o, 0.05, M.dark, { base: 0.14 }); P.raise(on(full(0.93)), o, 0.09, M.shade);
    P.raise(on(full(0.97), -0.13), [0, 1, 1], 0.02, M.shade, { base: 0.02 });
    const slat = (x0, x1, y0, y1, h, m) => P.raise(on([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), o, h, m);
    for (const [x0, x1] of [[-0.42, 0.42], [0.62, 1.22], [-1.22, -0.62]]) for (const [y0, y1] of [[-0.28, -0.1], [-0.02, 0.86], [0.92, 1.08]]) slat(x0, x1, y0, y1, 0.12, M.dark);
    for (let i = 0; i < 9; i++) slat(-0.4 + i * 0.09, -0.36 + i * 0.09, -1.4, -0.45, 0.13, M.black);
    for (const s of [1, -1]) { slat(0.62 * s - 0.05, 0.62 * s + 0.05, -1.65, -0.45, 0.15, M.black); slat(0.62 * s - 0.09, 0.62 * s + 0.09, -0.58, -0.44, 0.15, M.hazard); slat(1.0 * s - 0.5, 1.0 * s + 0.5, -1.86, -1.74, 0.125, M.black); for (let i = 0; i < 4; i++) slat(1.0 * s - 0.44 + i * 0.25, 1.0 * s - 0.32 + i * 0.25, -1.85, -1.75, 0.135, M.hazard); slat(1.82 * s - 0.07, 1.82 * s + 0.07, -1.75, -1.62, 0.12, M.lamp); slat(0.55 * s - 0.07, 0.55 * s + 0.07, 1.2, 1.62, 0.16, M.dark); }
    for (let i = 0; i < 6; i++) slat(-0.42 + i * 0.15, -0.35 + i * 0.15, -1.86, -1.72, 0.135, M.hazard); slat(-0.95, 0.95, 1.45, 1.62, 0.12, M.black);
    // Tread, inside.
    for (let i = 0; i < 15; i++) { const y = -1.8 + i * 0.22, w = y < -0.4 ? 2.0 : lerp(2.0, 1.1, (y + 0.4) / 2); P.bar([-w, y + 2.05 + 0.12, slope(y) + 4.5 + 0.13], [w, y + 2.05 + 0.12, slope(y) + 4.5 + 0.13], 0.05, 0.04, M.steel); }
    for (const s of [1, -1]) P.bar([1.95 * s, 0.4, -0.15], [1.35 * s, 3.4, -3.35], 0.08, 0.08, M.hazard);
  }

  // MARK: Tail surfaces
  both((s) => {
    const X = (l) => l.map(([x, ...r]) => [x * s, ...r]);
    cylinder(0.1, 1.1, 1.72 * s, 1.92, -7.35, M.steel, 'z', { segments: 12 }); cylinder(0.14, 0.3, 1.74 * s, 1.9, -7.0, M.dark, 'z', { segments: 12 });
    if (version === 'base') { blade(X([[1.75, 1.92, -7.2], [2.1, 2.05, -7.0], [2.95, 2.42, -7.75], [3.55, 2.66, -8.35], [3.4, 2.62, -8.95], [2.6, 2.3, -8.7], [1.75, 1.95, -8.15]]), 0.1, M.shade, 1); blade(X([[3.0, 2.44, -7.78], [3.36, 2.58, -8.14], [3.18, 2.52, -8.92], [2.74, 2.35, -8.76]]), 0.13, M.trim, 1); }
    if (rambler) {
      bar([1.7 * s, 1.8, -7.3], [2.75 * s, 2.2, -8.0], 0.5, 0.12, M.hull); bar([1.5 * s, 0.95, -7.2], [2.7 * s, 1.6, -8.0], 0.35, 0.1, M.shade);
      slab([[-7.1, 1.05], [-6.95, 1.2], [-6.95, 2.15], [-7.1, 2.25], [-7.75, 2.25], [-7.75, 1.05]], 2.78 * s, 2.98 * s, M.hull, { bevel: 0.04 });
      const p = [[-7.75, 1.0], [-7.75, 2.3], [-9.2, 2.3], [-9.3, 2.2], [-9.3, 1.1], [-9.2, 1.0]].map(([z, y]) => [2.88 * s + (z + 7.75) * 0.14 * s, y, z]); blade(p, 0.24, M.trim); raise(p.map(([x, y, z]) => [x + 0.12 * s, 1.65 + (y - 1.65) * 0.8, -8.5 + (z + 8.5) * 0.85]), [s, 0, 0], 0.02, M.trim);
    }
    if (scout) {
      const T = [[1.6, 1.0, -7.3], [2.45, 1.75, -7.65], [2.5, 2.05, -7.75], [1.75, 2.65, -8.1], [0, 2.65, -8.1]], W = [0.5, 0.55, 0.6, 0.65];
      for (let i = 0; i < 4; i++) { const a = flip(T[i], s), b = flip(T[i + 1], s); const q = W[i] / 2; blade([[a[0], a[1], a[2] + q], [b[0], b[1], b[2] + q], [b[0], b[1], b[2] - q], [a[0], a[1], a[2] - q]], 0.16, i === 2 ? M.trim : M.hull, i === 1 ? 0 : 1); }
      box(0.3, 0.26, 0.3, 2.62 * s, 1.9, -7.72, M.dark, { bevel: 0.04 }); box(0.05, 0.14, 0.14, 2.78 * s, 1.9, -7.72, M.lamp); box(1.0, 0.03, 0.34, 0.85 * s, 2.75, -8.1, M.shade); hazard([0.5 * s, 2.77, -7.95], [1.2 * s, 2.77, -7.95], [0, 0, -0.1], [0, 1, 0], 6);
    }
    box(0.12, 0.1, 0.24, 2.2 * s, 1.36, -6.9, s > 0 ? M.navRed : M.navGreen);
  });

  // MARK: Roof loads
  if (scout) {
    lathe([[0.5, 0], [0.5, 0.25], [0.3, 0.3], [0.3, 0.5]], 0, 2.1, -1.05, M.dark, 'y', { segments: 24 });
    lathe([[0, 0.44], [1.1, 0.46], [1.5, 0.56], [1.58, 0.64], [1.5, 0.72], [1.15, 0.8], [1.12, 0.79], [1.06, 0.83], [0.62, 0.87], [0.6, 0.85], [0, 0.88]], 0, 2.1, -1.05, M.dark, 'y', { segments: 56, crease: 20 });
    both((s) => { raise([[1.2 * s, 2.89, -1.05], [1.42 * s, 2.85, -0.9], [1.42 * s, 2.85, -1.2]], [0, 1, 0], 0.02, M.trim, { bevel: 0 }); for (const z of [0.3, -2.4]) bar([1.4 * s, 2.28, z], [0.4 * s, 2.32, -1.05], 0.06, 0.06, M.dark); });
    box(0.25, 0.02, 0.4, 0, 2.99, -1.05, M.amber); for (const z of [-0.4, -1.7]) box(0.1, 0.02, 0.24, 0.3, 2.99, z, M.black);
  }
  if (rambler) {
    // Slanted front lockers, then the tank rack in its yellow cage and the pump housing.
    for (const x of [-0.92, 0, 0.92]) { slab([[2.35, 2.08], [1.45, 2.78], [0.98, 2.78], [0.98, 2.08]], x - 0.43, x + 0.43, M.hull, { bevel: 0.05 }); box(0.2, 0.03, 0.12, x, 2.8, 1.2, M.dark); }
    box(2.7, 0.5, 2.0, 0, 2.3, -0.1, M.dark, { bevel: 0.04 }); for (const z of [0.55, 0.1, -0.35, -0.8]) { cylinder(0.2, 2.3, 0, 2.66, z, z === 0.1 ? M.chrome : M.steel, 'x', { segments: 16 }); both((s) => { cylinder(0.215, 0.09, 0.75 * s, 2.66, z, M.black, 'x', { segments: 16 }); cylinder(0.215, 0.09, 0.25 * s, 2.66, z, M.hazard, 'x', { segments: 16 }); }); }
    bar([-1.4, 3.0, 0.95], [1.4, 3.0, 0.95], 0.26, 0.16, M.trim); bar([-1.4, 3.0, -1.08], [1.4, 3.0, -1.08], 0.14, 0.12, M.trim);
    box(2.7, 0.75, 1.7, 0, 2.48, -2.0, M.shade, { bevel: 0.1 }); both((s) => { bar([1.42 * s, 3.0, 1.05], [1.42 * s, 3.0, -1.4], 0.16, 0.14, M.trim); bar([1.4 * s, 2.95, -1.4], [1.36 * s, 2.9, -2.85], 0.08, 0.08, M.trim); for (const z of [0.9, -0.1, -1.1, -2.8]) bar([1.5 * s, 2.1, z], [1.42 * s, 2.95, z], 0.1, 0.1, M.dark); bar([1.55 * s, 2.14, 2.5], [1.55 * s, 2.14, -3.0], 0.08, 0.1, M.steel); box(0.05, 0.2, 0.9, 1.47 * s, 2.5, 0.0, M.chrome); hose([[0.5 * s, 2.8, -2.8], [0.5 * s, 2.7, -3.05], [0.5 * s, 2.3, -3.2], [0.5 * s, 2.15, -3.5]], 0.09, M.steel); });
    lathe([[0.55, 0], [0.55, 0.06], [0.42, 0.1], [0.4, 0.06], [0.26, 0.06], [0.24, 0.12], [0.1, 0.12], [0.08, 0.16], [0, 0.16]], 0, 2.85, -1.95, M.steel, 'y', { segments: 28 }); pipe([[0.75, 2.88, -1.6], [0.9, 3.02, -1.8], [0.9, 3.02, -2.5]], 0.08, M.steel);
    box(2.6, 0.4, 0.2, 0, 2.45, -2.95, M.hull, { bevel: 0.05 }); both((s) => box(0.4, 0.06, 0.03, 0.8 * s, 2.55, -3.06, M.hazard));
    // Hood and lamps over the windscreen.
    slab([[7.35, 1.76], [6.9, 2.02], [6.0, 2.18], [5.85, 2.06]], -0.62, 0.62, M.dark, { bevel: 0.04 }); for (let i = 0; i < 7; i++) box(0.05, 0.05, 0.9, -0.45 + i * 0.15, 2.15, 6.45, M.black, { turn: [0.16, 0, 0] });
    both((s) => { bar([0.74 * s, 2.1, 6.4], [0.74 * s, 2.22, 5.7], 0.1, 0.07, M.trim); pipe([[1.0 * s, 1.55, 7.4], [1.0 * s, 1.9, 7.5]], 0.03, M.steel); cylinder(0.13, 0.14, 1.0 * s, 1.95, 7.52, M.dark, 'z', { segments: 14 }); cylinder(0.1, 0.03, 1.0 * s, 1.95, 7.6, M.lamp, 'z', { segments: 14 }); });
    bar([0.74, 2.22, 5.7], [-0.74, 2.22, 5.7], 0.1, 0.07, M.trim);
  }

  // MARK: Engine pods: hull ring, then the pod in its own node
  const PX = 4.15, PY = 0.05, PZ = 0.75;
  both((s) => {
    lathe([[1.36, 2.8], [1.36, 3.08], [1.28, 3.16], [1.1, 3.18], [1.08, 3.3], [0.95, 3.36], [0.92, 3.3], [0.72, 3.3], [0.7, 3.5], [0.52, 3.5], [0.52, 3.9]].map(([r, y]) => [r, y]), 0, PY, PZ, M.dark, 'x', { segments: 40, crease: 25 }).rotation.z += s > 0 ? 0 : Math.PI;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; box(0.05, 0.13, 0.05, 3.2 * s, PY + Math.sin(a) * 1.19, PZ + Math.cos(a) * 1.19, M.steel, { turn: [-a + Math.PI / 2, 0, 0] }); }
    for (const x of [3.56, 3.7, 3.84]) { const m = lathe([[0.58, -0.03], [0.58, 0.03]], x * s, PY, PZ, M.steel, 'x', { segments: 24 }); m.name = ''; }
    // Low retro-thruster tube: mouth, silver duct, bend, housing and nozzle.
    box(0.36, 0.72, 0.2, 3.25 * s, -1.75, 2.2, M.steel, { bevel: 0.08 }); box(0.2, 0.52, 0.03, 3.25 * s, -1.75, 2.31, M.black); for (let i = 0; i < 6; i++) box(0.18, 0.025, 0.04, 3.25 * s, -1.96 + i * 0.085, 2.33, M.steel);
    skin([[2.15, 0.17, 0.34], [1.0, 0.18, 0.34], [0.4, 0.2, 0.24]].map(([z, w, h]) => [[-w, -h * 0.6], [-w, h * 0.6], [-w * 0.6, h], [w * 0.6, h], [w, h * 0.6], [w, -h * 0.6], [w * 0.6, -h], [-w * 0.6, -h]].map(([x, y]) => [3.25 * s + x, -1.75 + y, z])), M.chrome, { crease: 20 });
    pipe([[3.25 * s, -1.75, 0.5], [3.28 * s, -1.68, 0.1], [3.45 * s, -1.25, -0.75], [3.6 * s, -1.1, -1.3], [3.62 * s, -1.1, -1.7]], 0.21, M.chrome, K, 14); for (const [y, z] of [[-1.62, -0.03], [-1.35, -0.55]]) { const m = cylinder(0.24, 0.16, (3.3 + (z < -0.3 ? 0.1 : 0)) * s, y, z, M.steel, 'z', { segments: 16 }); m.rotation.x += 0.5; }
    body(M.shade, [[-1.55, [3.4, -0.72], [3.85, -0.76], [3.98, -0.95], [3.96, -1.35], [3.8, -1.5], [3.4, -1.5]], [-2.0, [3.3, -0.66], [3.9, -0.7], [4.02, -0.9], [4.0, -1.45], [3.84, -1.6], [3.3, -1.6]], [-3.2, [3.3, -0.7], [3.86, -0.74], [3.96, -0.92], [3.94, -1.42], [3.8, -1.55], [3.3, -1.55]]], { s });
    for (let i = 0; i < 6; i++) box(0.03, 0.03, 0.6, 4.02 * s, -0.98 - i * 0.075, -2.5, M.black); hose([[3.1 * s, -1.72, 0.7], [3.42 * s, -1.75, 0.2], [3.5 * s, -1.45, -0.6]], 0.07, M.steel);
    const n = lathe([[0.3, 0], [0.34, 0.2], [0.36, 0.25], [0.42, 0.62], [0.38, 0.62], [0.3, 0.2]], 3.62 * s, -1.14, -3.15, M.steel, 'z', { segments: 24 }); n.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; box(0.03, 0.05, 0.4, 3.62 * s + Math.cos(a) * 0.4, -1.14 + Math.sin(a) * 0.4, -3.58, M.dark, { turn: [0, 0, a - Math.PI / 2] }); }
    const g = lathe([[0.3, 0], [0.2, 0.05], [0, 0.08]], 3.62 * s, -1.14, -3.5, M.glow, 'z', { segments: 20 }); g.rotation.x = -Math.PI / 2;
    box(0.16, 0.6, 1.2, 3.12 * s, -1.2, -2.4, M.dark, { bevel: 0.04 }); box(0.3, 0.2, 0.3, 3.15 * s, -1.75, 1.4, M.dark);

    const pod = group(`Pod_${side(s)}`, PX * s, PY, PZ), P = hullKit(THREE, pod, M), q = (list) => list.map(([x, y]) => [x - PX, y]);
    lathe([[0.55, -0.3], [0.72, -0.1], [0.78, 0.15], [0.7, 0.5]], 0, 0, 0, M.dark, 'x', { segments: 28, parent: pod }).rotation.z += s > 0 ? 0 : Math.PI;
    // Barrel and its nozzle.
    const bx = 0.6 * s, turned = (profile, m, z, o = {}) => { const e = lathe(profile, bx, 0, z, m, 'z', { segments: 32, parent: pod, ...o }); e.rotation.x = -Math.PI / 2; return e; };
    turned([[0, -2.2], [0.4, -2.2], [0.5, -2.1], [0.6, -1.9], [0.62, -0.6], [0.66, -0.5], [0.66, 0.75], [0.72, 0.8]], M.dark, 0, { crease: 25 });
    cylinder(0.44, 0.05, bx, 0, 2.2, M.steel, 'z', { segments: 24, parent: pod }); box(0.42, 0.34, 0.04, bx, 0, 2.24, M.black, { parent: pod }); for (let i = 0; i < 5; i++) box(0.36, 0.03, 0.03, bx, -0.12 + i * 0.06, 2.27, M.steel, { parent: pod });
    turned([[0.72, 0.8], [0.76, 0.86], [0.78, 1.3], [0.68, 2.1], [0.62, 2.1], [0.6, 1.5]], M.steel, 0, { crease: 20 });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; P.box(0.12, 0.05, 0.62, bx + Math.cos(a) * 0.74, Math.sin(a) * 0.74, -1.72, M.dark, { turn: [0, 0, a - Math.PI / 2] }); if (i % 2) P.box(0.06, 0.06, 0.3, bx + Math.cos(a) * 0.79, Math.sin(a) * 0.79, -1.1, M.hazard, { turn: [0, 0, a - Math.PI / 2] }); }
    turned([[0.62, 1.4], [0, 1.4]], M.black, 0);
    if (scout) for (const y of [0.3, -0.3]) P.exhaust(bx, y, -1.7, 0.27); else if (rambler) { for (const [x, y, r] of [[0, 0.34, 0.24], [0, -0.32, 0.24], [0.33, 0.02, 0.15], [-0.33, 0.06, 0.15]]) P.exhaust(bx + x * s, y, -1.7, r); } else P.exhaust(bx, 0, -1.7, 0.5);
    // Shroud: outer box, its step toward the barrel, darker tail, yellow lips round the intake.
    const skirt = q([[4.98, 0.95], [5.25, 1.16], [6.05, 1.08], [6.22, 0.85], [6.22, -0.85], [6.05, -1.08], [5.25, -1.16], [4.98, -0.95]]);
    const shroud = P.body(M.hull, [[2.55, ...skirt], [-0.3, ...skirt]], { s });
    P.body(M.hull, [[1.9, ...q([[5.0, 0.95], [5.2, 1.12], [5.2, -1.12], [5.0, -0.95]])], [1.15, ...q([[4.52, 0.86], [5.2, 1.12], [5.2, -1.12], [4.52, -0.86]])], [0.2, ...q([[4.52, 0.86], [5.2, 1.12], [5.2, -1.12], [4.52, -0.86]])], [-0.32, ...q([[5.0, 0.95], [5.2, 1.12], [5.2, -1.12], [5.0, -0.95]])]], { s, radius: 0.03 });
    const sk2 = q([[5.35, 0.92], [5.5, 1.02], [6.02, 0.98], [6.16, 0.8], [6.16, -0.8], [6.02, -0.98], [5.5, -1.02], [5.35, -0.92]]), sk3 = q([[5.55, 0.72], [5.65, 0.86], [5.98, 0.84], [6.08, 0.7], [6.08, -0.7], [5.98, -0.84], [5.65, -0.86], [5.55, -0.72]]);
    P.body(M.shade, [[-0.28, ...skirt.map(([x, y]) => [x * 1.0 + (x < 1 ? 0.12 : 0), y * 0.98])], [-0.75, ...sk2], [-1.95, ...sk3]], { s });
    { const wide = 1.0; // intake frame
      const lip = (k, z) => q([[4.98, 0.95], [5.25, 1.16], [6.05, 1.08], [6.22, 0.85], [6.22, -0.85], [6.05, -1.08], [5.25, -1.16], [4.98, -0.95]]).map(([x, y]) => [(1.45 + (x - 1.45) * (k * wide) ) * s, y * (0.4 + 0.6 * k), z]);
      P.skin([lip(1.0, 2.5), lip(1.05, 2.6), lip(1.05, 2.9), lip(0.95, 2.98), lip(0.72, 2.96), lip(0.62, 2.7)], M.trim, { caps: [false, false], crease: 25 }); P.skin([lip(0.74, 2.66), lip(0.72, 2.72)], M.black);
      P.box(0.09, 1.3, 0.06, 1.45 * s, 0, 2.78, M.steel); for (let i = 0; i < 11; i++) for (const e of [-0.2, 0.2]) P.box(0.2, 0.03, 0.05, 1.45 * s + e, -0.68 + i * 0.136, 2.76, M.steel);
      P.box(0.06, 0.92, 0.56, 2.1 * s, 0, 2.76, M.shade, { bevel: 0.02 }); P.box(0.18, 0.92, 0.12, 2.0 * s, 0, 2.95, M.shade, { bevel: 0.03 }); P.box(0.04, 0.42, 0.36, 2.13 * s, 0, 2.35, M.black); for (let i = 0; i < 6; i++) P.box(0.03, 0.025, 0.34, 2.16 * s, -0.16 + i * 0.065, 2.35, M.steel); }
    // Outer face: louvres, plates; edges and end caps.
    P.patch(shroud, 3, P.rect(1.9, -0.28, 0.28, 0.72), 0.03, M.dark, { s }); P.patch(shroud, 3, P.rect(1.75, 1.15, 0.24, 0.76, 0), 0.07, M.shade, { s }); for (let i = 0; i < 7; i++) P.stripe(shroud, 3, [[1.7, 0.29 + i * 0.07], [1.2, 0.29 + i * 0.07]], 0.05, M.black, { s, h: 0.08 });
    P.patch(shroud, 3, P.rect(1.05, 0.3, 0.32, 0.68), 0.06, M.shade, { s }); P.patch(shroud, 3, P.rect(0.95, 0.7, 0.4, 0.55), 0.075, M.steel, { s }); P.box(0.04, 0.5, 1.2, 1.99 * s, 0, -1.15, M.dark, { bevel: 0.01 }); P.box(0.05, 0.16, 0.14, 2.09 * s, 0, 0.3, M.amber);
    for (const i of [1, 5]) { for (const u of [0.25, 0.55]) P.patch(shroud, i, P.rect(1.0, 0.2, u, u + 0.09), 0.05, M.dark, { s }); P.patch(shroud, i, P.rect(1.02, 0.94, 0.3, 0.36), 0.06, M.hazard, { s }); P.stripe(shroud, i, [[2.3, 0.62], [2.1, 0.5], [2.3, 0.38]], 0.05, M.lamp, { s, h: 0.01 }); }
    for (const e of [1, -1]) {
      cylinder(0.13, 0.55, 1.98 * s, 0.98 * e, -0.05, M.steel, 'z', { segments: 14, parent: pod }); cylinder(0.145, 0.07, 1.98 * s, 0.98 * e, 0.24, M.dark, 'z', { segments: 14, parent: pod }); cylinder(0.145, 0.07, 1.98 * s, 0.98 * e, -0.33, M.dark, 'z', { segments: 14, parent: pod });
      pipe([[0.35 * s, 0.6 * e, 1.15], [0.1 * s, 0.82 * e, 1.0], [0.05 * s, 0.85 * e, 0.6], [0.08 * s, 0.82 * e, -0.6], [0.4 * s, 0.62 * e, -0.75]], 0.085, M.chrome, P); P.box(0.4, 0.06, 0.24, bx, 0.7 * e, 1.75, M.hazard);
    }
    pipe([[1.75 * s, 0.6, -1.9], [1.75 * s, 0.6, -2.15], [1.75 * s, -0.6, -2.15], [1.75 * s, -0.6, -1.9]], 0.05, M.dark, P);
    P.box(0.08, 0.08, 0.2, 1.97 * s, 0.6, -1.5, s > 0 ? M.navRed : M.navGreen);
    if (scout) for (const e of [1, -1]) { P.body(M.hull, [[1.0, [0.9, 1.0], [1.3, 1.1], [1.5, 1.0], [1.4, 0.9], [0.9, 0.85]], [0.2, [0.6, 1.0], [1.0, 1.34], [1.5, 1.3], [1.7, 0.95], [0.6, 0.7]], [-0.7, [0.5, 0.95], [0.9, 1.3], [1.45, 1.26], [1.7, 0.9], [0.5, 0.65]]], { s, v: e }); P.body(M.trim, [[-0.7, [0.5, 0.97], [0.9, 1.32], [1.46, 1.28], [1.72, 0.92], [0.5, 0.65]], [-0.88, [0.5, 0.97], [0.9, 1.32], [1.46, 1.28], [1.72, 0.92], [0.5, 0.65]]], { s, v: e }); P.body(M.shade, [[-0.88, [0.5, 0.95], [0.9, 1.3], [1.45, 1.26], [1.7, 0.9], [0.5, 0.65]], [-2.0, [0.6, 0.72], [0.9, 0.95], [1.4, 0.92], [1.6, 0.7], [0.6, 0.6]], [-2.35, [0.7, 0.74], [0.95, 0.86], [1.3, 0.84], [1.4, 0.7], [0.7, 0.68]]], { s, v: e }); }
    if (rambler) for (const e of [1, -1]) P.blade([[1.3 * s, 1.05 * e, 1.5], [1.35 * s, 1.45 * e, 1.1], [1.35 * s, 1.45 * e, 0.8], [1.3 * s, 1.05 * e, 0.7]], 0.12, M.trim);
  });

  // MARK: Landing gear, stored in the belly
  const moving = ['Ramp', 'Pod_R', 'Pod_L'], GROUND = -3.4;
  for (const [name, x, z, w] of [['Gear_F', 0, 3.1, 0.4], ['Gear_R', 1.75, -3.6, 0.3], ['Gear_L', -1.75, -3.6, 0.3]]) {
    moving.push(name);
    const leg = group(name, x, -2.0, z), l = -2.0 - GROUND;
    leg.rotation.x = -Math.PI / 2;
    cylinder(0.12, w * 1.8, 0, 0, 0, M.dark, 'x', { parent: leg, segments: 12 }); for (const e of [-0.5, 0.5]) { bar([e * w, 0, 0], [e * w, -l + 0.35, 0], 0.13, 0.16, M.dark, { parent: leg }); cylinder(0.05, l - 0.3, e * w * 0.5, -l / 2, 0.02, M.steel, 'y', { parent: leg, segments: 10 }); }
    slab([[-0.42, -l + 0.12], [-0.34, -l], [0.34, -l], [0.42, -l + 0.12], [0.2, -l + 0.3], [-0.2, -l + 0.3]], -w, w, M.black, { parent: leg, bevel: 0.04 }); box(w * 1.6, 0.05, 0.1, 0, -l + 0.3, 0.12, M.hazard, { parent: leg });
  }

  return bake(THREE, root, {
    moving,
    keep: (x, y, z) => Math.abs(x) < 2.8 && z < -3.2 && z > -8.5 && y > -2.3 && y < 1.95,
    noShadow: ['Glass', 'Lamp', 'Screen', 'Display', 'NavRed', 'NavGreen'],
    maxEdge: 1.5,
    uv: (material, p, n) => boxMap(p, n),
  });
}
