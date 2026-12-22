// Drake Clipper of the web app, modelled by hand from public views of the ship: every outline below was
// measured on them. No game asset, texture, logo or lettering is used; the inside is partly invented.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 26.5 × 46 × 13 m in flight.
// The ship is asymmetric: one big engine and the long wing on starboard, two stacked engines and the
// short wing on port.
// Named nodes for the app: "Ramp" (belly ramp hinged at its aft edge: +X lowers its front), "Gear_*"
// (stored lying forward; +90° about X deploys them), "WingR" / "WingL" (port / starboard wings, which
// fold straight up about Z when landed). The material "EngineGlow" lights up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, clamp, curve } from '../asgard/detail.js';

const lerp = (a, b, t) => a + (b - a) * t;

export function buildClipper(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1); // the scale is in the UVs, see bake below
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.35, roughness: 0.52, ...extra });
  const M = {
    hull: mat('Hull', 0x4b4c4d, { map: panels }),
    pale: mat('Pale', 0x6d6f70, { map: panels }),
    deep: mat('Deep', 0x333435, { map: panels }),
    black: mat('Black', 0x131415, { roughness: 0.75 }),
    gear: mat('Gear', 0x3c3e40, { metalness: 0.65, roughness: 0.42 }),
    steel: mat('Steel', 0xb0b3b4, { metalness: 0.85, roughness: 0.3 }),
    hose: mat('Hose', 0x77797a, { metalness: 0.2, roughness: 0.75 }),
    yellow: mat('Yellow', 0xe0a51c, { metalness: 0.05, roughness: 0.55 }),
    red: mat('RedLine', 0x9c2f38, { metalness: 0.1, roughness: 0.6 }),
    white: mat('White', 0xd6d8d8, { metalness: 0.1, roughness: 0.5 }),
    fabric: mat('Fabric', 0x4a3210, { metalness: 0, roughness: 0.9 }),
    glass: mat('Glass', 0xd08a10, { metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xfff0d8, emissiveIntensity: 1.6 }),
    screen: mat('Screen', 0xffc860, { emissive: 0xd08020, emissiveIntensity: 1.1 }),
    glow: mat('EngineGlow', 0xffb27a, { emissive: 0xff6a24, emissiveIntensity: 1.5 }),
    navRed: mat('NavRed', 0xff3a30, { emissive: 0xff2018, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x40ff70, { emissive: 0x20ff50, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'DrakeClipper';
  const kit = detailKit(THREE, root);
  const { soup, shell, loft, prism, slab, box, cylinder, bar, group } = kit;
  /** Lathe whose surface always faces outward, whichever way the profile is listed. */
  const lathe = (profile, ...rest) => {
    let sum = 0;
    for (let i = 1; i < profile.length; i++) sum += (profile[i][0] + profile[i - 1][0]) * (profile[i][1] - profile[i - 1][1]);
    return kit.lathe(sum < 0 ? [...profile].reverse() : profile, ...rest);
  };
  const both = (fn) => { fn(1); fn(-1); };
  /** Round pipe through points, with optional rings every so often. */
  const tube = (points, r, m, { parent = root, rings = 0, sides = 10, smooth = 0.25 } = {}) => {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', smooth);
    const len = path.getLength(), g = new THREE.TubeGeometry(path, Math.max(6, Math.ceil(len / 0.28)), r, sides).toNonIndexed();
    const t = new THREE.Mesh(g, m);
    t.userData.crease = 50;
    parent.add(t);
    if (rings) for (let d = rings / 2; d < len; d += rings) {
      const a = path.getPointAt(d / len), b = path.getPointAt(Math.min(1, (d + 0.05) / len)), g2 = group('Ring', a.x, a.y, a.z, parent);
      g2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
      lathe([[r, 0], [r * 1.14, 0.015], [r * 1.14, 0.06], [r, 0.075]], 0, 0, 0, m, 'y', { parent: g2, segments: sides });
    }
  };
  /** Yellow and black hazard strip between two points, lying on a surface of normal n. */
  const hazard = (a, b, w, n, parent = root) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B), k = Math.max(2, Math.round(len / 0.22));
    for (let i = 0; i < k; i++) { const p = A.clone().lerp(B, i / k), q = A.clone().lerp(B, (i + 1) / k); const flat = Math.abs(n[1]) > 0.5; bar(p.toArray(), q.toArray(), flat ? w : 0.03, flat ? 0.03 : w, i % 2 ? M.yellow : M.black, { parent, bevel: 0 }); }
  };

  // MARK: Hull. Section: flat belly, low knee, upright flanks, shoulder, then a narrower roof block.
  const H = {
    b: curve([[12.2, -3.45], [8.5, -4.3], [-1.4, -6.1], [-8.4, -5.95]]),
    wb: curve([[12.2, 1.55], [8.5, 1.72], [1.6, 1.95], [-6, 2.0], [-8.4, 1.9]]),
    k: curve([[12.2, -2.3], [5, -2.6], [1.6, -3.0], [-8.4, -3.05]]),
    L: curve([[12.2, 1.78], [9.5, 2.12], [5, 3.1], [1.7, 3.85], [-0.8, 3.6], [-3, 3.1], [-6, 2.95], [-8.4, 2.7]]),
    R: curve([[12.2, 1.78], [9.5, 2.12], [5, 2.75], [1.7, 3.15], [-0.8, 3.2], [-3, 3.1], [-6, 2.95], [-8.4, 2.7]]),
    s: curve([[12.2, 1.1], [11, 1.75], [9.5, 2.5], [5, 3.0], [1.7, 3.15], [-3, 2.9], [-8.4, 2.6]]),
    rb: curve([[11.1, 1.62], [8.5, 1.85], [3, 2.35], [0, 2.6], [-6, 2.6], [-8.15, 2.35]]),
    rt: curve([[11.1, 1.25], [8.5, 1.3], [0, 1.45], [-1.6, 1.6], [-8.15, 1.55]]),
    t: curve([[11.1, 4.05], [8.5, 4.7], [-0.1, 6.2], [-1.6, 6.42], [-8.15, 6.35]]),
  };
  const wide = (s, z) => (s > 0 ? H.L(z) : H.R(z));
  loft([12.2, 11, 9.5, 7.2, 5, 3.2, 1.7, 0.4, -0.8, -3, -6, -8.4].map((z) => {
    const b = H.b(z), wb = H.wb(z), k = H.k(z), s = H.s(z), i = Math.min(1.25, H.R(z) - 0.6);
    return { z, p: [[-wb, b, 0.15], [wb, b, 0.15], [H.L(z), k, 0.12], [H.L(z), s, 0.3], [i + 0.3, s + 0.45], [-i - 0.3, s + 0.45], [-H.R(z), s, 0.3], [-H.R(z), k, 0.12]] };
  }), M.hull, { radius: 0.12, steps: 3 });
  loft([11.1, 8.5, 5, 2, -0.1, -1.6, -4, -7.2, -8.15].map((z) => {
    const y = H.s(z) - 0.1, t = H.t(z), r = H.rb(z), q = H.rt(z);
    return { z, p: [[-r, y], [r, y], [lerp(r, q, 0.42), lerp(y, t, 0.55), 0.3], [q + 0.03, t - 0.16, 0.1], [q - 0.14, t, 0.1], [-q + 0.14, t, 0.1], [-q - 0.03, t - 0.16, 0.1], [-lerp(r, q, 0.42), lerp(y, t, 0.55), 0.3]] };
  }), M.hull, { radius: 0.12, steps: 3 });
  /** Half-width of the hull at a height, for the plates laid on the flanks. */
  const at = (s, z, y) => {
    const S = H.s(z), k = H.k(z);
    if (y > S + 0.15) { const u = (y - S + 0.1) / (H.t(z) - 0.06 - S), r = H.rb(z), q = H.rt(z); return u < 0.55 ? lerp(r, lerp(r, q, 0.42), u / 0.55) : lerp(lerp(r, q, 0.42), q + 0.03, (u - 0.55) / 0.45); }
    return y < k ? lerp(H.wb(z), wide(s, z), clamp((y - H.b(z)) / (k - H.b(z)))) : wide(s, z);
  };
  const flank = (s, points, h, m, o = {}) => {
    const g = group('Flank', 0, 0, 0);
    g.rotation.z = (-s * Math.PI) / 2;
    return shell(points.map(([z, y]) => [-s * y, z]), (u, z) => at(s, z, -s * u) + h, (u, z) => at(s, z, -s * u) - 0.05, m, { parent: g, cell: 1.1, round: 0.025, ...o });
  };
  const rect = (z0, z1, y0, y1) => [[z0, y1], [z1, y1], [z1, y0], [z0, y0]];
  const vent = (s, z, y, n, h = 0.45) => { for (let i = 0; i < n; i++) flank(s, rect(z - i * 0.1, z - i * 0.1 - 0.05, y - h / 2, y + h / 2), 0.03, M.black, { round: 0 }); };
  const line = (s, pts, m, w = 0.05, h = 0.03) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.0)); for (let k = 0; k < n; k++) { const p = [0, 1].map((e) => { const t = (k + e) / n, z = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t); return [(at(s, z, y) + h) * s, y, z]; }); bar(p[0], p[1], w, w, m, { bevel: 0 }); } } };

  both((s) => {
    // Painted band, solid ahead and at its aft end, two thin lines between.
    flank(s, rect(10.75, 8.75, -1.45, -0.75), 0.025, M.yellow);
    flank(s, rect(8.6, 3.9, -0.83, -0.75), 0.025, M.yellow, { round: 0 });
    flank(s, rect(8.6, 3.9, -1.45, -1.37), 0.025, M.yellow, { round: 0 });
    for (let k = 0; k < 6; k++) flank(s, [[8.35 - k * 0.72, -0.95], [7.95 - k * 0.72, -0.95], [8.1 - k * 0.72, -1.25], [8.5 - k * 0.72, -1.25]], 0.025, M.yellow, { round: 0 });
    flank(s, rect(3.75, 2.9, -1.45, -0.75), 0.025, M.yellow);
    line(s, [[8.8, -1.6], [2.4, -1.6]], M.red, 0.04);
    line(s, [[10.6, -0.62], [2.6, -0.62]], M.gear, 0.07);
    // Panels of the flank, belt, hatches, grilles.
    flank(s, rect(9.9, 8.75, -0.45, 2.3), 0.04, M.hull);
    flank(s, rect(8.4, 5.1, 1.3, 2.75), 0.035, M.hull);
    flank(s, rect(8.4, 5.1, 0.5, 1.2), 0.025, M.deep);
    flank(s, rect(8.4, 6.0, -0.45, 0.42), 0.04, M.hull);
    flank(s, rect(5.9, 3.2, -0.45, 0.42), 0.04, M.pale);
    flank(s, rect(5.0, 2.2, 1.3, 2.8), 0.035, M.hull);
    flank(s, rect(7.3, 6.95, 0.05, 0.38), 0.06, M.black);
    vent(s, 7.9, 1.78, 8, 0.14); vent(s, 5.1, 1.78, 8, 0.14); vent(s, 4.3, 1.25, 10); vent(s, 2.9, 3.0, 7, 0.14);
    flank(s, rect(6.1, 5.2, 1.0, 1.4), 0.05, M.gear);
    for (const [z, y] of [[8.2, 2.3], [8.2, 0.02], [2.9, 1.0], [2.9, 0.1]]) flank(s, rect(z, z - 0.16, y, y + 0.16), 0.05, M.yellow, { round: 0 });
    // Strap going all round.
    line(s, [[8.62, H.b(8.6) + 0.1], [8.62, 2.6]], M.gear, 0.14, 0.05);
    line(s, [[8.62, 2.95], [8.62, H.t(8.6) - 0.15]], M.gear, 0.14, 0.05);
    line(s, [[-1.7, 2.95], [-1.7, H.t(-1.7) - 0.15]], M.gear, 0.12, 0.05);
    // Slatted corner behind the front face.
    flank(s, rect(11.7, 10.85, -1.75, 1.35), 0.12, M.deep, { round: 0.06 });
    flank(s, rect(11.45, 11.05, -1.4, 0.9), 0.14, M.black);
    for (const y of [-1.2, -0.45, 0.3, 0.8]) flank(s, rect(11.35, 11.15, y, y + 0.22), 0.17, M.gear);
    // Lift pads: a square plate with a round nozzle and hazard marks.
    for (const [z, y] of [[10.0, 3.7], [10.05, -3.15], [-5.5, 4.05], [-6.5, -3.85]]) {
      flank(s, rect(z + 0.36, z - 0.36, y - 0.36, y + 0.36), 0.05, M.gear, { round: 0.05 });
      flank(s, rect(z + 0.26, z - 0.26, y - 0.26, y + 0.26), 0.09, M.black, { round: 0.05 });
      lathe([[0.17, 0], [0.17, 0.07], [0.1, 0.09], [0, 0.05]].map(([r, h]) => [r, h * s]), (at(s, z, y) + 0.08) * s, y, z, M.steel, 'x', { segments: 20 });
      for (const e of [-0.45, 0.45]) for (let k = 0; k < 4; k++) flank(s, rect(z + 0.3 - k * 0.18, z + 0.2 - k * 0.18, y + e - 0.04, y + e + 0.04), 0.03, M.yellow, { round: 0 });
    }
    // Lower flank: panels, long hatch, rear foot.
    flank(s, [[11.8, -2.75], [9.0, -2.95], [9.0, -3.95], [11.8, -3.3]], 0.03, M.hull);
    flank(s, [[8.3, -3.0], [5.2, -3.1], [5.2, -4.4], [8.3, -3.95]], 0.12, M.pale);
    flank(s, [[5.05, -3.1], [1.6, -3.4], [1.6, -5.0], [5.05, -4.45]], 0.1, M.hull);
    flank(s, rect(-1.9, -5.4, -5.95, -4.8), 0.06, M.deep, { round: 0.05 });
    flank(s, rect(-2.05, -5.25, -5.85, -4.9), 0.09, M.hull);
    line(s, [[-1.8, -5.9], [-1.8, -4.68], [-5.5, -4.68], [-5.5, -5.9]], M.red, 0.03, 0.05);
    flank(s, rect(-6.0, -6.7, -5.6, -4.6), 0.08, M.gear);
    for (let k = 0; k < 5; k++) flank(s, rect(-6.12 - k * 0.1, -6.17 - k * 0.1, -5.2, -4.75), 0.11, M.steel, { round: 0 });
    line(s, [[-1.5, -5.4], [-1.5, -4.3], [-3.1, -4.2], [-3.3, -3.7], [-6.1, -3.65]], M.gear, 0.06, 0.04);
    line(s, [[1.4, -3.5], [1.4, -5.3]], M.gear, 0.12, 0.05);
    // Roof block: window-like hatch by the canopy, lamp, plates, aft cowling.
    flank(s, [[10.95, 3.15], [9.55, 3.4], [9.55, 4.3], [10.95, 3.95]], 0.05, M.deep);
    for (let k = 0; k < 6; k++) flank(s, rect(10.8 - k * 0.13, 10.73 - k * 0.13, 3.35, 3.7), 0.07, M.black, { round: 0 });
    flank(s, [[8.3, 3.55], [3.0, 4.4], [3.0, 5.35], [8.3, 4.45]], 0.03, M.hull);
    flank(s, [[-1.9, 3.6], [-3.4, 3.6], [-3.4, 6.0], [-1.9, 6.0]], 0.04, M.hull);
    vent(s, -2.1, 5.4, 6); vent(s, -2.75, 5.4, 6);
    flank(s, [[-3.6, 4.6], [-7.0, 4.6], [-7.0, 6.0], [-3.6, 6.0]], 0.035, M.hull);
    box(0.12, 0.1, 0.16, 1.26 * s, H.t(9.3) + 0.02, 9.3, M.lamp);
    // Big pipe along the shoulder, climbing to the roof edge.
    const P = (z, y, h = 0.16) => [(at(s, z, y) + h) * s, y, z];
    tube([P(9.2, 3.25), P(7, 3.4), P(2.6, 4.0), P(2.2, 4.15), P(0.9, 5.55), P(0.4, 5.72), P(-2, 5.92), P(-5.2, 5.95)], 0.13, M.gear, { sides: 12, smooth: 0.05 });
    for (const [z, y] of [[8.9, 3.27], [7.3, 3.38], [2.8, 3.97], [0.3, 5.74], [-2.0, 5.92], [-5.0, 5.95]]) { const p = P(z, y); box(0.3, 0.36, 0.14, p[0], p[1], p[2], M.gear, { bevel: 0.04 }); }
    lathe([[0, 0], [0.17, 0.1], [0.2, 0.3], [0.2, 0.5], [0.13, 0.55]], P(9.2, 3.25)[0], 3.25, 8.95, M.hose, 'z', { segments: 16 });
  });
  // Port plumbing: hose into the flank, twin hoses from the roof to the upper engine.
  {
    const P = (z, y, h = 0.2) => [at(1, z, y) + h, y, z];
    flank(1, rect(1.35, 0.85, 2.2, 3.05), 0.05, M.black);
    tube([[2.7, 4.1, 1.1], [3.1, 3.85, 1.1], [3.75, 3.45, 1.1], [4.0, 2.9, 1.1], [3.95, 2.2, 1.1]], 0.17, M.hose, { rings: 0.16 });
    for (const [d, r] of [[0, 0.19], [0.42, 0.19]]) tube([[1.55, 6.35, -5.15 - d], [2.05, 6.1, -5.4 - d], P(-5.8 - d, 5.1), P(-6.2 - d, 3.7), P(-6.9 - d * 0.5, 2.95 + d * 0.5), [2.5, 2.7 + d * 0.8, -8.3], [2.1, 2.8 + d * 0.6, -9.6], [1.5, 2.6 + d * 0.4, -10.4]], r, M.hose, { rings: 0.2 });
    for (const [z, y] of [[-6.0, 4.6], [-6.5, 3.3]]) { const p = P(z - 0.2, y); box(0.5, 0.12, 0.85, p[0], p[1], p[2], M.gear, { bevel: 0.03 }); }
    tube([P(-4.8, 1.2, 0.25), P(-5.0, 1.9, 0.25), P(-5.6, 2.35, 0.2), P(-7.4, 2.4, 0.2), [2.5, 2.3, -9.2]], 0.15, M.hose, { rings: 0.18 });
    lathe([[0.62, 0], [0.62, 0.08], [0.56, 0.12], [0, 0.12]], H.L(-4.2) + 0.02, 1.95, -4.2, M.pale, 'x', { segments: 32 });
    line(1, [[-2.4, 1.9], [-3.6, 2.65], [-5.0, 2.7], [-5.9, 3.3]], M.red, 0.04, 0.04);
  }
  // Starboard: a single hose, a tank.
  tube([[-1.5, 6.3, -5.3], [-2.2, 5.6, -5.6], [-2.75, 3.9, -6.2], [-2.7, 2.9, -7.6], [-1.6, 2.6, -10.2]], 0.17, M.hose, { rings: 0.2 });
  lathe([[0, 0], [0.26, 0.05], [0.28, 0.2], [0.28, 0.9], [0.2, 1.05], [0, 1.08]], -2.75, 3.2, -8.3, M.pale, 'z', { segments: 20 });

  // Roof: hatch, plates, grated well, aft hood with its yellow edge.
  const roof = (x0, x1, z0, z1, h, m, o = {}) => shell([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], (x, z) => H.t(z) + h, (x, z) => H.t(z) - 0.1, m, { cell: 1.2, round: 0.03, ...o });
  roof(-0.95, 0.95, 10.6, 9.4, 0.05, M.deep);
  roof(-0.6, 0.6, 10.35, 9.6, 0.08, M.black);
  for (let k = 0; k < 6; k++) roof(-0.55, 0.55, 10.28 - k * 0.12, 10.22 - k * 0.12, 0.1, M.gear, { round: 0 });
  hazard([-0.8, H.t(10.72) + 0.03, 10.72], [0.8, H.t(10.72) + 0.03, 10.72], 0.12, [0, 1, 0]);
  both((s) => { for (let k = 0; k < 9; k++) { const z = 10.9 - k * 0.2; box(0.3, 0.12, 0.1, 1.16 * s, H.t(z) + 0.01, z, M.gear, { bevel: 0.03 }); } });
  roof(-0.98, 0.98, 8.3, 4.6, 0.04, M.pale);
  roof(-0.98, 0.98, 4.5, 0.3, 0.04, M.pale);
  for (const [x, z] of [[0.35, 7.6], [-0.3, 6.6], [0, 4.0], [0.5, 1.6]]) { roof(x - 0.3, x + 0.3, z, z - 0.5, 0.08, M.gear); roof(x - 0.2, x + 0.2, z - 0.1, z - 0.4, 0.11, M.black); }
  for (let k = 0; k < 3; k++) bar([-0.75, H.t(7.6) + 0.05, 7.6 - k * 0.24], [-0.4, H.t(7.35) + 0.05, 7.35 - k * 0.24], 0.1, 0.03, M.yellow);
  roof(-1.25, 1.25, 0.1, -4.0, 0.06, M.deep, { round: 0.06 });
  roof(-0.95, 0.95, -0.4, -2.5, 0.09, M.black);
  for (let k = 0; k < 11; k++) roof(-0.7, 0.7, -0.75 - k * 0.14, -0.82 - k * 0.14, 0.13, M.gear, { round: 0 });
  hazard([-1.0, H.t(-2.7) + 0.09, -2.7], [1.0, H.t(-2.7) + 0.09, -2.7], 0.14, [0, 1, 0]);
  for (let k = 0; k < 5; k++) roof(0.2, 0.85, -3.0 - k * 0.15, -3.08 - k * 0.15, 0.1, M.black, { round: 0 });
  shell([[-1.45, -4.1], [1.45, -4.1], [1.62, -4.7], [1.62, -8.4], [-1.62, -8.4], [-1.62, -4.7]], (x, z) => 6.62 - 0.05 * x * x + 0.05 * clamp((-4.1 - z) / 1.2), 6.1, M.hull, { cell: 0.8, round: 0.14 });
  shell([[-1.64, -8.0], [1.64, -8.0], [1.64, -8.45], [-1.64, -8.45]], (x) => 6.7 - 0.05 * x * x, 5.55, M.yellow, { cell: 0.6, round: 0.12 });
  prism([[-1.45, 5.45], [1.45, 5.45], [1.42, 6.42], [-1.42, 6.42]], -8.62, -8.3, M.hull, { bevel: 0.06 });
  lathe([[0.13, -0.9], [0.13, 0.9]].map(([r, h]) => [r, h]), 0, 6.68, -4.55, M.black, 'x', { segments: 14 });
  for (let k = 0; k < 13; k++) lathe([[0.13, 0], [0.16, 0.015], [0.16, 0.05], [0.13, 0.065]], -0.85 + k * 0.135, 6.68, -4.55, M.gear, 'x', { segments: 14 });
  both((s) => {
    // Swivelling sensor on each side of the hood.
    lathe([[0.32, 0], [0.32, 0.12], [0.24, 0.2], [0.12, 0.2], [0.1, 0.26], [0, 0.26]].map(([r, h]) => [r, h * s]), 1.6 * s, 6.25, -6.5, M.gear, 'x', { segments: 24 });
    const g = group('Sensor', 1.78 * s, 6.3, -6.55);
    g.rotation.x = -0.6;
    loft([{ z: -0.3, p: [[-0.14, -0.22], [0.14, -0.22], [0.14, 0.95], [-0.14, 0.95]] }, { z: 0.05, p: [[-0.16, -0.25], [0.16, -0.25], [0.12, 0.6], [-0.12, 0.6]] }].reverse(), M.gear, { parent: g, radius: 0.03 });
    box(0.3, 0.08, 0.4, 0, 0.92, -0.13, M.yellow, { parent: g });
  });

  // MARK: Canopy: an amber glass box leaning over the front face.
  {
    const A = [1.2, 3.68, 13.3], B = [1.02, 1.55, 12.25], C = [1.25, 4.06, 11.1], D = [1.4, 2.65, 11.0], G = [1.16, 1.72, 12.05];
    const m = (p) => [-p[0], p[1], p[2]], tris = [];
    const quad = (a, b, c, d) => tris.push([a, b, c], [a, c, d]);
    quad(A, C, m(C), m(A)); quad(B, A, m(A), m(B));
    for (const f of [(p) => p, m]) { quad(f(A), f(C), f(D), f(G)); tris.push([f(A), f(G), f(B)]); }
    soup(tris, M.glass, 'Canopy', root);
    both((s) => { const f = s > 0 ? (p) => p : m; for (const [a, b, w] of [[A, B, 0.13], [A, C, 0.13], [D, G, 0.12], [G, B, 0.12], [C, D, 0.14]]) bar(f(a), f(b), w, w, M.gear); });
    for (const p of [A, B, C]) bar(p, m(p), 0.13, 0.13, M.gear);
    bar([0, 3.68, 13.3], [0, 1.55, 12.25], 0.05, 0.06, M.gear);
    // Cockpit.
    box(2.1, 2.0, 0.08, 0, 2.8, 11.12, M.fabric);
    box(0.62, 0.16, 0.6, 0, 2.05, 11.75, M.fabric, { bevel: 0.05 });
    box(0.6, 0.95, 0.16, 0, 2.55, 11.42, M.fabric, { bevel: 0.06 });
    box(0.3, 0.24, 0.14, 0, 3.15, 11.4, M.fabric, { bevel: 0.04 });
    both((s) => { box(0.3, 0.45, 0.9, 0.75 * s, 2.0, 11.65, M.gear, { bevel: 0.05 }); box(0.36, 0.26, 0.05, 0.62 * s, 2.5, 12.2, M.screen, { turn: [0.3, -0.4 * s, 0] }); });
    box(0.55, 0.28, 0.05, 0, 2.25, 12.3, M.screen, { turn: [0.4, 0, 0] });
  }

  // MARK: Front face: grille, side pipes, lamps, tread step, chin guns.
  prism([[-1.5, -2.2], [1.5, -2.2], [1.5, 1.45], [-1.5, 1.45]], 12.1, 12.3, M.deep, { bevel: 0.06 });
  prism([[-1.15, -1.35], [1.15, -1.35], [1.15, 0.72], [0.95, 0.9], [-0.95, 0.9], [-1.15, 0.72]], 12.28, 12.42, M.gear, { bevel: 0.05 });
  prism([[-1.04, -1.24], [1.04, -1.24], [1.04, 0.66], [0.88, 0.8], [-0.88, 0.8], [-1.04, 0.66]], 12.4, 12.44, M.black);
  for (let i = 0; i < 10; i++) for (let k = 0; k < 9; k++) box(0.18, 0.15, 0.04, -0.93 + i * 0.207, -1.13 + k * 0.215, 12.455, M.gear, { bevel: 0.02 });
  hazard([-0.95, 1.08, 12.33], [0.95, 1.08, 12.33], 0.14, [0, 0, 1]);
  box(2.0, 0.16, 0.08, 0, 1.3, 12.33, M.gear, { bevel: 0.03 });
  for (let k = 0; k < 8; k++) box(0.14, 0.08, 0.05, -0.8 + k * 0.23, 1.3, 12.39, M.black);
  both((s) => {
    tube([[1.34 * s, 1.35, 12.35], [1.36 * s, 0.7, 12.5], [1.36 * s, -1.3, 12.5], [1.34 * s, -1.9, 12.35]], 0.07, M.steel, { smooth: 0.1 });
    cylinder(0.12, 1.1, 1.36 * s, -0.35, 12.5, M.gear, 'y', { segments: 14 });
    for (const y of [0.25, -0.95]) lathe([[0.13, -0.05], [0.16, -0.03], [0.16, 0.03], [0.13, 0.05]], 1.36 * s, y, 12.5, M.steel, 'y', { segments: 14 });
    for (const y of [0.85, -1.55]) { box(0.3, 0.5, 0.22, 1.36 * s, y, 12.42, M.gear, { bevel: 0.05 }); box(0.2, 0.32, 0.05, 1.36 * s, y, 12.55, M.lamp, { bevel: 0.02 }); }
    cylinder(0.12, 0.3, 1.5 * s, 1.55, 12.1, M.hose, 'y', { segments: 12 });
    for (let k = 0; k < 13; k++) box(0.06, 0.09, 0.12, 1.66 * s, -1.5 + k * 0.22, 12.24, M.steel);
  });
  box(2.0, 0.34, 0.14, 0, -1.75, 12.34, M.black, { bevel: 0.04 });
  for (let k = 0; k < 13; k++) box(0.05, 0.24, 0.06, -0.9 + k * 0.15, -1.75, 12.42, M.steel);
  hazard([-1.1, -1.48, 12.44], [1.1, -1.48, 12.44], 0.1, [0, 0, 1]);
  loft([
    { z: 12.95, p: [[-1.55, -3.4], [1.55, -3.4], [1.6, -2.9], [-1.6, -2.9]] },
    { z: 12.75, p: [[-1.62, -3.42], [1.62, -3.42], [1.7, -2.62], [-1.7, -2.62]] },
    { z: 12.0, p: [[-1.6, -3.55], [1.6, -3.55], [1.78, -2.05], [-1.78, -2.05]] },
  ], M.hull, { radius: 0.06 });
  for (let k = 0; k < 14; k++) bar([-1.35 + k * 0.207, -2.12, 12.18], [-1.35 + k * 0.207, -2.6, 12.72], 0.1, 0.05, M.gear, {});
  both((s) => {
    lathe([[0.36, 0], [0.36, 0.16], [0.28, 0.24], [0, 0.24]].map(([r, h]) => [r, h * s]), 1.75 * s, -2.75, 11.5, M.gear, 'x', { segments: 24 });
    box(0.42, 0.42, 1.0, 2.12 * s, -2.78, 11.3, M.gear, { bevel: 0.08 });
    lathe([[0.42, -0.1], [0.46, -0.05], [0.46, 0.05], [0.42, 0.1]], 2.12 * s, -2.78, 11.35, M.pale, 'z', { segments: 20 });
    box(0.3, 0.3, 0.5, 2.12 * s, -2.78, 12.0, M.pale, { bevel: 0.05 });
    for (const [x, y] of [[-0.08, 0.09], [0.08, 0.09], [0, -0.09]]) lathe([[0, 0], [0.05, 0], [0.05, 1.5], [0.07, 1.52], [0.07, 1.7], [0, 1.7]], 2.12 * s + x, -2.78 + y, 12.2, M.gear, 'z', { segments: 10 });
    lathe([[0.17, 0], [0.19, 0.02], [0.19, 0.12], [0.17, 0.14], [0, 0.14]], 2.12 * s, -2.78, 13.1, M.steel, 'z', { segments: 16 });
  });

  // MARK: Rear: engine block, frame, twin main engines.
  loft([
    { z: -7.6, p: [[-2.6, -2.95], [2.6, -2.95], [2.75, 2.4], [-2.75, 2.4]] },
    { z: -9.4, p: [[-2.1, -2.7], [2.1, -2.7], [2.3, 2.5], [-2.3, 2.5]] },
    { z: -11.4, p: [[-1.72, -2.4], [1.72, -2.4], [1.85, 2.45], [-1.85, 2.45]] },
  ], M.hull, { radius: 0.25, steps: 3 });
  loft([
    { z: -11.05, p: [[-1.82, -2.5], [1.82, -2.5], [1.95, 2.55], [-1.95, 2.55]] },
    { z: -11.35, p: [[-1.76, -2.45], [1.76, -2.45], [1.89, 2.5], [-1.89, 2.5]] },
  ], M.yellow, { radius: 0.25, steps: 3 });
  both((s) => {
    // Side cowl of the block, with vents.
    loft([
      { z: -5.6, p: [[2.6, -1.45], [3.1, -1.35], [3.1, 1.5], [2.6, 1.6]].map(([x, y]) => [x * s, y]) },
      { z: -8.6, p: [[2.2, -1.45], [2.85, -1.35], [2.85, 1.6], [2.2, 1.7]].map(([x, y]) => [x * s, y]) },
      { z: -10.8, p: [[1.7, -1.4], [2.3, -1.3], [2.3, 1.55], [1.7, 1.65]].map(([x, y]) => [x * s, y]) },
    ], M.hull, { radius: 0.12 });
    for (let k = 0; k < 6; k++) for (const y of [0.7, -0.1]) bar([2.6 * s, y - k * 0.09, -9.4], [2.55 * s, y - k * 0.09, -9.75], 0.06, 0.04, M.black);
    for (const y of [1.2, -1.0]) box(0.12, 0.3, 0.3, 2.3 * s, y, -10.75, M.gear, { bevel: 0.04 });
    // Upper and lower tail frames: pale side walls, ladder grilles.
    for (const [y0, y1, e] of [[3.0, 6.1, 1], [-3.0, -5.8, -1]]) {
      const Y = (y0 + y1) / 2, l = Math.abs(y1 - y0);
      box(0.6, l, 0.16, 1.25 * s, Y, -8.42, M.pale, { bevel: 0.05 });
      box(0.3, l * 0.72, 0.1, 0.88 * s, Y + 0.1 * e, -8.52, M.black, { bevel: 0.03 });
      for (let k = 0; k < 11; k++) box(0.24, 0.07, 0.06, 0.88 * s, Y + 0.1 * e - l * 0.32 + (k / 10) * l * 0.64, -8.58, M.steel);
      slab([[-8.3, y0 + 1.6 * e], [-8.3, y0], [-10.2, y0 - 0.55 * e], [-9.4, y0 + 0.3 * e]], 1.55 * s, 1.75 * s, M.pale, { bevel: 0.04 });
      for (const k of [0, 1, 2]) box(0.4, 0.04, 0.04, 1.28 * s, Y + (k - 1) * 0.8, -8.52, M.gear);
    }
    // Bent pipes round the engines.
    for (const y of [1.78, -1.7]) tube([[1.75 * s, y + 1.35, -10.2], [1.95 * s, y + 0.9, -11.6], [2.05 * s, y + 0.2, -11.65], [1.8 * s, y - 0.5, -11.3]], 0.09, M.steel);
  });
  prism([[-0.7, 3.2], [0.7, 3.2], [0.7, 6.0], [-0.7, 6.0]], -8.5, -8.38, M.deep, { bevel: 0.03 });
  prism([[-0.7, -5.7], [0.7, -5.7], [0.7, -3.0], [-0.7, -3.0]], -8.5, -8.38, M.deep, { bevel: 0.03 });
  for (const [y, h] of [[4.4, 2.2], [-4.2, 2.0]]) { cylinder(0.62, h, 0, y, -8.65, M.gear, 'y', { segments: 28, bevel: 0.1 }); for (const k of [-0.5, 0.5]) lathe([[0.62, -0.07], [0.67, -0.04], [0.67, 0.04], [0.62, 0.07]], 0, y + k, -8.65, M.pale, 'y', { segments: 28 }); }
  hazard([-0.7, -5.82, -8.52], [0.7, -5.82, -8.52], 0.14, [0, 0, 1]);
  /** Engine nozzle with overlapping petals; r0 at z0, r1 at the lip z1. */
  const nozzle = (x, y, z0, z1, r0, r1, n) => {
    const L = z0 - z1, q = { segments: 48 };
    lathe([[r0 * 0.96, z0], [r0 * 0.99, z0 - L * 0.3], [r1 * 0.96, z1 + 0.04], [r1 * 0.88, z1 + 0.03], [r0 * 0.72, z0 - L * 0.45], [r0 * 0.6, z0 - L * 0.35], [0, z0 - L * 0.35]], x, y, 0, M.black, 'z', q);
    for (let k = 0; k < n; k++) {
      const g = group('Petal', x, y, 0), P = { parent: g }, w = (2 * Math.PI * r0) / n;
      g.rotation.z = (k / n) * Math.PI * 2;
      bar([0, r0 * 0.97, z0 - L * 0.05], [0, r0 * 1.0, z0 - L * 0.36], w * 0.86, 0.09, M.gear, P);
      bar([0, r0 * 1.0, z0 - L * 0.34], [0, r1 * 0.97, z1 - (k % 2) * 0.06], w * 0.8, 0.07, k % 2 ? M.gear : M.deep, P);
      bar([0, r0 * 1.04, z0 - L * 0.3], [0, r1 * 1.01, z1 + L * 0.12], w * 0.18, 0.05, M.pale, P);
    }
    lathe([[r0 * 0.98, z0 - 0.02], [r0 * 1.05, z0 + 0.03], [r0 * 1.05, z0 + 0.16], [r0 * 0.98, z0 + 0.2]], x, y, 0, M.gear, 'z', q);
    lathe([[r0 * 0.42, z0 - L * 0.47], [r0 * 0.43, z0 - L * 0.5], [r0 * 0.47, z0 - L * 0.5], [r0 * 0.48, z0 - L * 0.47]].reverse(), x, y, 0, M.gear, 'z', q);
    lathe([[0, z0 - L * 0.47], [r0 * 0.7, z0 - L * 0.47]], x, y, 0, M.glow, 'z', q);
    lathe([[0, z0 - L * 0.5], [r0 * 0.14, z0 - L * 0.5], [r0 * 0.17, z0 - L * 0.46]], x, y, 0, M.lamp, 'z', { segments: 28 });
  };
  for (const y of [1.78, -1.7]) { cylinder(1.45, 0.6, 0, y, -10.9 - 0.3, M.gear, 'z', { segments: 48 }); nozzle(0, y, -11.35, -13.2, 1.6, 1.36, 22); }

  // MARK: Hubs carrying the engines.
  lathe([[2.5, 3.2], [2.5, 3.9], [2.42, 4.05], [2.42, 4.25], [2.3, 4.32], [1.85, 4.34], [1.8, 4.2], [1.5, 4.2], [1.46, 4.5], [1.2, 4.55], [0, 4.55]], 0, -0.6, -0.75, M.deep, 'x', { segments: 64 });
  for (let k = 0; k < 36; k++) { const a = (k / 36) * Math.PI * 2; box(0.1, 0.36, 0.16, 4.33, -0.6 + Math.sin(a) * 2.06, -0.75 + Math.cos(a) * 2.06, M.pale, { turn: [-a + Math.PI / 2, 0, 0], bevel: 0.02 }); }
  box(1.2, 1.9, 2.2, 5.0, -0.6, -1.4, M.gear, { bevel: 0.12 });
  for (const y of [0.3, -0.05, -1.3]) tube([[3.6, y, -2.6], [4.3, y - 0.1, -3.6], [5.0, y - 0.2, -4.2]], 0.13, M.hose, { rings: 0.2 });
  lathe([[2.1, 2.9], [2.1, 3.35], [2.0, 3.48], [1.6, 3.5], [1.55, 3.7], [1.2, 3.72], [0, 3.72]].map(([r, h]) => [r, -h]), 0, -0.6, -0.6, M.deep, 'x', { segments: 56 });
  for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; box(0.08, 0.3, 0.16, -3.5, -0.6 + Math.sin(a) * 1.8, -0.6 + Math.cos(a) * 1.8, M.pale, { turn: [-a + Math.PI / 2, 0, 0], bevel: 0.02 }); }
  box(1.5, 1.5, 1.8, -3.9, -0.5, -0.8, M.gear, { bevel: 0.1 });
  loft([
    { z: -2.9, p: [[-5.2, -1.9], [-2.6, -1.9], [-2.6, 1.7], [-3.6, 1.85], [-5.2, 0.95]] },
    { z: -6.4, p: [[-5.2, -1.9], [-2.5, -1.9], [-2.5, 1.7], [-3.5, 1.85], [-5.2, 0.95]] },
  ], M.pale, { radius: 0.1 });
  tube([[-3.0, 1.9, -1.4], [-3.6, 1.75, -1.6], [-4.1, 1.3, -2.1], [-4.3, 0.9, -2.8]], 0.2, M.hose, { rings: 0.22 });
  for (let k = 0; k < 4; k++) { box(0.3, 0.06, 2.2, -4.45 + k * 0.26, 1.42 + k * 0.13, -4.6, k % 2 ? M.steel : M.black, { turn: [0, 0, 0.5] }); }
  prism([[-4.6, -0.1], [-3.0, -0.1], [-3.0, 1.2], [-4.3, 0.7]], -6.5, -6.38, M.deep, { bevel: 0.03 });
  for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) box(0.22, 0.2, 0.06, -4.3 + k * 0.32, -1.5 + j * 0.28, -6.45, j % 2 ? M.steel : M.gear, { bevel: 0.03 });
  tube([[-3.2, 0.5, -6.5], [-3.6, 0.1, -6.6], [-4.4, -0.3, -6.55]], 0.03, M.red);

  // MARK: Port engines, one above the other, held in a cradle.
  for (const y of [0.42, -1.68]) {
    const X = 5.95, Z = (list, m, seg = 48) => lathe(list, X, y, 0, m, 'z', { segments: seg });
    Z([[0.9, 3.35], [0.95, 3.38], [1.0, 3.32], [1.02, 3.2]], M.yellow);
    Z([[1.02, 3.22], [1.07, 2.6], [1.08, 0.7], [1.02, 0.1], [0.98, -0.2]], M.hull);
    Z([[1.0, -4.0], [1.05, -4.2], [1.05, -5.4], [0.98, -5.5]], M.hull);
    Z([[1.1, 0.62], [1.14, 0.58], [1.14, 0.12], [1.08, 0.05]], M.gear); Z([[1.08, -4.05], [1.13, -4.1], [1.13, -4.5], [1.07, -4.55]], M.gear);
    Z([[0.96, 0], [0.96, -4.2]], M.deep);
    // Intake: ribbed funnel round a small fan.
    M.black.side = THREE.DoubleSide;
    Z([[0.91, 3.34], [0.66, 2.2], [0.4, 1.9], [0, 1.9]], M.black);
    for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); bar([X + c * 0.88, y + d * 0.88, 3.25], [X + c * 0.62, y + d * 0.62, 2.2], 0.04, 0.04, M.steel, { bevel: 0 }); }
    Z([[0.42, 1.95], [0.4, 2.0], [0.3, 2.0], [0.28, 1.95]], M.screen, 28); Z([[0.24, 1.95], [0.18, 2.15], [0, 2.2]], M.steel, 24);
    for (const a of [0.3, 1.4, 2.5]) { const c = Math.sin(a), d = Math.cos(a); bar([X + c * 1.09, y + d * 1.09, 1.9], [X + c * 1.09, y + d * 1.09, 0.95], 0.12, 0.05, M.gear); bar([X + c * 1.07, y + d * 1.07, -4.7], [X + c * 1.07, y + d * 1.07, -5.4], 0.1, 0.05, M.steel); }
    nozzle(X, y, -5.45, -8.35, 1.0, 0.78, 16);
  }
  {
    const X = 5.95;
    loft([-0.05, -4.15].map((z) => ({ z, p: [[X - 0.9, -2.55], [X + 0.75, -2.6], [X + 1.12, -2.1], [X + 1.12, 0.9], [X + 0.75, 1.5], [X - 0.75, 1.5], [X - 1.05, 0.9]] })), M.hull, { radius: 0.18, steps: 3 });
    loft([-0.4, -3.9].map((z) => ({ z, p: [[X - 0.5, 1.45], [X + 0.5, 1.45], [X + 0.36, 1.74], [X - 0.36, 1.74]] })), M.gear, { radius: 0.05 });
    lathe([[0.07, -0.3], [0.07, -4.0]], X + 0.45, 1.64, 0, M.steel, 'z', { segments: 10 });
    loft([-0.4, -3.9].map((z) => ({ z, p: [[X - 0.4, -2.85], [X + 0.4, -2.85], [X + 0.55, -2.55], [X - 0.55, -2.55]] })), M.gear, { radius: 0.05 });
    for (const z of [-3.2]) { box(0.3, 0.1, 0.4, X, 1.75, z, M.navRed, { bevel: 0.03 }); box(0.3, 0.1, 0.4, X, -2.87, z, M.navRed, { bevel: 0.03 }); }
    // Wing cradle on the outside: dark well between two yellow jaws.
    prism([[X + 1.0, -2.0], [X + 1.16, -2.0], [X + 1.16, 0.35], [X + 1.0, 0.35]], -3.05, -0.7, M.black, { bevel: 0.03 });
    for (const z of [-0.95, -2.8]) { box(0.24, 1.9, 0.36, X + 1.22, -0.65, z, M.yellow, { bevel: 0.05 }); box(0.1, 0.6, 0.18, X + 1.35, -0.35, z, M.gear); }
    box(0.3, 1.3, 1.0, X + 1.22, -0.6, -1.88, M.gear, { bevel: 0.08 });
    box(0.12, 0.34, 0.5, X + 1.36, 0.15, -1.88, M.yellow, { bevel: 0.04 });
    for (const z of [0.95, -4.6]) tube([[X + 0.6, -0.4, z], [X + 1.0, -0.6, z], [X + 0.6, -0.85, z]], 0.12, M.gear);
  }

  // MARK: Starboard engine.
  {
    const X = -5.85, y = -0.45, Z = (list, m, seg = 64) => lathe(list, X, y, 0, m, 'z', { segments: seg });
    Z([[1.62, 5.0], [1.7, 5.05], [1.78, 4.95]], M.gear); Z([[1.78, 4.98], [1.86, 4.6], [1.88, 4.35]], M.hull);
    Z([[1.86, 4.42], [1.92, 4.38], [1.92, 4.22], [1.87, 4.18]], M.yellow);
    Z([[1.88, 4.2], [1.92, 3.4], [1.92, 2.4], [1.86, 2.3]], M.hull); Z([[1.84, 2.32], [1.84, 2.2], [1.9, 2.15], [1.9, -5.6], [1.7, -6.5], [1.4, -6.65]], M.hull);
    Z([[1.63, 4.98], [1.35, 3.6], [0.95, 2.9], [0, 2.9]], M.black);
    for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); bar([X + c * 1.3, y + d * 1.3, 3.55], [X + c * 0.62, y + d * 0.62, 3.05], 0.09, 0.05, M.gear, { bevel: 0 }); }
    Z([[1.34, 3.62], [1.3, 3.72], [1.22, 3.72], [1.2, 3.6]], M.steel); Z([[0.55, 2.95], [0.5, 3.15], [0.36, 3.15], [0.34, 3.05], [0.2, 3.25], [0, 3.3]], M.steel, 32); Z([[0.34, 3.0], [0.33, 3.12], [0.22, 3.12]], M.glow, 28);
    nozzle(X, y, -6.65, -9.3, 1.5, 1.2, 18);
    // Collar, top plates, red lamp, gauges.
    for (const z of [1.9, 0.15]) Z([[1.88, z], [1.97, z - 0.04], [1.97, z - 0.26], [1.88, z - 0.3]], M.gear);
    for (const e of [1, -1]) {
      const Y = (h) => y + e * h;
      box(1.3, 0.24, 1.5, X, Y(1.92), 1.0, M.gear, { bevel: 0.05 });
      box(0.7, 0.16, 0.8, X, Y(2.06), 1.0, M.black, { bevel: 0.04 });
      both((s) => { for (let k = 0; k < 6; k++) box(0.2, 0.2, 0.14, X + 0.78 * s, Y(1.82), 1.6 - k * 0.24, M.white, { bevel: 0.03 }); });
      box(0.9, 0.16, 1.9, X, Y(1.92), -1.6, M.deep, { bevel: 0.05 });
      box(0.4, 0.1, 0.4, X, Y(2.02), -1.4, M.navRed, { bevel: 0.03 });
      box(0.7, 0.16, 1.4, X - 0.4, Y(1.84), -4.4, M.gear, { bevel: 0.05 });
      hazard([X - 0.3, Y(1.95), -5.0], [X + 0.6, Y(1.92), -5.0], 0.14, [0, 1, 0]);
      bar([X + 0.8, Y(1.74), 0.2], [X + 0.8, Y(1.74), -2.6], 0.08, 0.08, M.pale);
    }
    for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; box(0.14, 0.12, 0.3, X + Math.sin(a) * 1.54, y + Math.cos(a) * 1.54, -6.55, M.steel, { turn: [0, 0, -a] }); }
    box(0.3, 1.5, 2.4, X - 1.9, -1.1, -1.6, M.gear, { bevel: 0.08 });
    for (const z of [-0.6, -2.6]) box(0.3, 1.2, 0.34, X - 1.98, -1.05, z, M.yellow, { bevel: 0.05 });
  }

  // MARK: Wings. Local X runs outboard from the hinge (times s), Z as on the ship.
  const autocannon = (parent, x, y, z, l, s) => {
    const P = { parent };
    box(0.2, 0.26, 1.3, x, y, z, M.gear, { ...P, bevel: 0.05 }); box(0.26, 0.12, 0.6, x, y + 0.1, z - 0.2, M.pale, { ...P, bevel: 0.03 });
    lathe([[0, 0], [0.07, 0], [0.07, 0.5], [0.045, 0.55], [0.04, l - 0.25], [0.06, l - 0.22], [0.06, l], [0, l]], x, y, z + 0.6, M.steel, 'z', { ...P, segments: 10 });
    lathe([[0.062, l - 0.12], [0.066, l - 0.1], [0.066, l], [0.05, l + 0.01]], x, y, z + 0.6, M.yellow, 'z', { ...P, segments: 10 });
  };
  const missile = (parent, x, z, l, r) => {
    const P = { parent, segments: 14 };
    box(0.24, 0.1, l * 0.8, x, -0.34, z - l * 0.5, M.gear, { parent, bevel: 0.02 });
    for (const e of [-1, 1]) {
      const X = x + e * r * 1.15, y = -0.42 - r;
      lathe([[0, z], [r * 0.6, z - l * 0.15], [r, z - l * 0.3], [r, z - l * 0.95], [r * 0.7, z - l], [0, z - l]], X, y, 0, e > 0 ? M.pale : M.steel, 'z', P);
      for (const a of [0.25, 0.75, 1.25, 1.75]) { const c = Math.cos(a * Math.PI) * r * 1.4, d = Math.sin(a * Math.PI) * r * 1.4; box(0.04, 0.04, l * 0.16, X + c, y + d, z - l * 0.88, M.gear, { parent, bevel: 0 }); }
    }
  };
  const wing = (s, hinge, spec) => {
    const g = group(s > 0 ? 'WingR' : 'WingL', hinge * s, -1.7, 0), P = { parent: g };
    const X = (x) => (x - hinge) * s, flip = (pts) => pts.map(([z, x]) => [X(x), z]);
    const { x0, x1, lead, trail } = spec;
    // Thick rounded leading edge, thinner toward the trailing one.
    const th = (z, x) => (0.1 + 0.2 * clamp((z - trail(x)) / 3)) * lerp(1, 0.72, clamp((x - x0) / (x1 - x0)));
    const ax = (u) => u * s + hinge;
    const top = (h) => (u, z) => th(z, ax(u)) - 0.1 * clamp((z - lead + 0.45) / 0.45) + h, low = (h) => (u, z) => -th(z, ax(u)) + 0.1 * clamp((z - lead + 0.45) / 0.45) - h;
    const skin = (pts, a, b, m, o = {}) => shell(flip(pts), a, b, m, { ...P, cell: 1.2, round: 0.03, ...o });
    const up = (pts, h, m, o) => skin(pts, top(h), 0, m, o), under = (pts, h, m, o) => skin(pts, 0, low(h), m, o);
    skin(spec.outline, top(0), low(0), M.hull, { round: 0.09 });
    // Leading band, ribs crossing it, trailing plates.
    const n = Math.round((x1 - x0) / 2.6);
    for (let i = 0; i < n; i++) {
      const a = lerp(x0, x1, i / n) + 0.05, b = lerp(x0, x1, (i + 1) / n) - 0.05;
      up([[lead - 0.12, a], [lead - 0.12, b], [lead - 0.95, b], [lead - 0.95, a]], 0.03, M.pale);
      under([[lead - 0.12, a], [lead - 0.12, b], [lead - 0.55, b], [lead - 0.55, a]], 0.03, M.pale);
      const A = Math.min(trail(a), trail(b)) , z1 = Math.max(trail(a), trail(b)) + 0.3;
      if (lead - 2.6 > z1 + 0.4) { up([[lead - 2.6, a], [lead - 2.6, b], [trail(b) + 0.35, b], [trail(a) + 0.35, a]], 0.03, i % 2 ? M.deep : M.hull); under([[lead - 0.75, a], [lead - 0.75, b], [trail(b) + 0.95, b], [trail(a) + 0.95, a]], 0.03, i % 2 ? M.hull : M.deep); }
      under([[trail(a) + 0.8, a], [trail(b) + 0.8, b], [trail(b) + 0.15, b], [trail(a) + 0.15, a]], 0.05, M.pale);
      for (let k = 0; k < 2; k++) { const x = lerp(a, b, 0.3 + k * 0.4); under([[trail(x) + 1.15, x - 0.35], [trail(x) + 1.15, x + 0.35], [trail(x) + 0.92, x + 0.35], [trail(x) + 0.92, x - 0.35]], 0.06, M.black); }
    }
    for (const [x, haz] of spec.straps) {
      const w = 0.14, z1 = trail(x) + 0.1;
      up([[lead + 0.04, x - w], [lead + 0.04, x + w], [z1, x + w], [z1, x - w]], 0.08, M.gear);
      under([[lead + 0.04, x - w], [lead + 0.04, x + w], [z1, x + w], [z1, x - w]], 0.08, M.gear);
      box(0.36, 0.5, 0.16, X(x), 0, lead + 0.02, haz ? M.yellow : M.gear, { ...P, bevel: 0.05 });
      if (haz) { const k = Math.floor((lead - z1 - 0.4) / 0.42); for (let i = 0; i < k; i++) { const z = lead - 0.35 - i * 0.42, d = 0.1; under([[z, x - d], [z - 0.12, x + d], [z - 0.32, x + d], [z - 0.2, x - d]], 0.1, M.yellow, { round: 0 }); if (z > lead - 1.8) up([[z, x - d], [z - 0.12, x + d], [z - 0.32, x + d], [z - 0.2, x - d]], 0.1, M.yellow, { round: 0 }); } }
    }
    // Hinge: two arms and the central jack.
    for (const z of spec.arms) {
      slab([[z + 0.28, 0.15], [z + 0.2, 0.5], [z - 0.2, 0.5], [z - 0.28, 0.15]], X(hinge - 0.35), X(hinge + 0.9), M.gear, { ...P, bevel: 0.05 });
      cylinder(0.24, 0.62, X(hinge - 0.15), 0.15, z, M.pale, 'z', { ...P, segments: 20 });
      box(0.7, 0.24, 0.5, X(hinge + 0.6), -0.3, z, M.gear, { ...P, bevel: 0.05 });
    }
    const [j0, j1] = spec.jack, jz = (j0 + j1) / 2, l = 3.6;
    slab([[j0, 0.1], [j0 - 0.1, 0.5], [j1 + 0.1, 0.5], [j1, 0.1]], X(hinge - 0.4), X(hinge + l), M.gear, { ...P, bevel: 0.06 });
    box(l * 0.62, 0.1, j0 - j1 - 0.5, X(hinge + l * 0.52), 0.5, jz, M.black, { ...P, bevel: 0.02 });
    for (const e of [-0.24, 0.24]) {
      lathe([[0.15, 0.2], [0.15, 2.0]].map(([r, h]) => [r, h * s]), X(hinge + 0.9), 0.56, jz + e, M.black, 'x', { ...P, segments: 16 });
      lathe([[0.09, 2.0], [0.09, 2.7]].map(([r, h]) => [r, h * s]), X(hinge + 0.2), 0.56, jz + e, M.steel, 'x', { ...P, segments: 14 });
      lathe([[0.16, 0.9], [0.18, 0.93], [0.18, 1.05], [0.16, 1.08]].map(([r, h]) => [r, h * s]), X(hinge + 0.4), 0.56, jz + e, M.yellow, 'x', { ...P, segments: 16 });
    }
    for (const z of [j0 + 0.12, j1 - 0.12]) hazard([X(hinge + 0.8), th(z, hinge + 1) + 0.04, z], [X(hinge + l - 0.2), th(z, hinge + 1) + 0.04, z], 0.14, [0, 1, 0], g);
    box(0.6, 0.34, 1.0, X(hinge - 0.05), 0.28, jz, M.yellow, { ...P, bevel: 0.05 });
    slab([[j0 - 0.1, -0.1], [j0 - 0.2, -0.42], [j1 + 0.2, -0.42], [j1 + 0.1, -0.1]], X(hinge + 0.2), X(hinge + 2.8), M.gear, { ...P, bevel: 0.05 });
    // Tip pod with its gun, root lamp.
    box(0.4, 0.62, 2.6, X(x1 + 0.15), 0.05, lead - 0.4, M.pale, { ...P, bevel: 0.08 });
    box(0.44, 0.34, 1.7, X(x1 + 0.15), 0.08, lead - 0.55, M.deep, { ...P, bevel: 0.04 });
    hazard([X(x1 + 0.15), 0.375, lead + 0.7], [X(x1 + 0.15), 0.375, lead - 1.5], 0.3, [0, 1, 0], g);
    box(0.24, 0.2, 0.05, X(x1 + 0.15), 0.1, lead + 0.92, s > 0 ? M.navRed : M.navGreen, P);
    autocannon(g, X(x1 - 0.15), -0.15, lead + 0.6, 2.6, s);
    for (const [x, dz] of spec.guns) autocannon(g, X(x), -0.12, lead + 0.35 + dz, 2.3, s);
    for (const [x, z, k, r] of spec.missiles) missile(g, X(x), z, k, r);
    // Gimballed gun hanging near the root.
    lathe([[0.22, -0.3], [0.22, -0.42], [0.12, -0.5], [0.12, -0.75]], X(hinge + 1.1), 0, 0.6, M.gear, 'y', { ...P, segments: 18 });
    autocannon(g, X(hinge + 1.1), -0.85, 0.7, 1.7, s);
    box(0.5, 0.34, 0.3, X(hinge + 0.7), -0.1, lead - 0.02, M.gear, { ...P, bevel: 0.05 });
    box(0.36, 0.2, 0.06, X(hinge + 0.7), -0.1, lead + 0.15, M.lamp, P);
    spec.extra({ X, P, g, up, under, th });
  };
  const line2 = (a, b) => (x) => lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
  wing(1, 7.65, {
    x0: 7.95, x1: 20.1, lead: 1.9,
    trail: (x) => (x < 8.8 ? -5.2 : line2([8.8, -5.1], [19.9, -1.75])(x)),
    outline: [[1.9, 7.95], [1.9, 20.1], [-1.4, 20.05], [-1.85, 19.75], [-5.1, 8.8], [-5.2, 8.4], [-4.9, 7.95]],
    straps: [[12.05, true], [17.15, true]], arms: [0.4, -4.3], jack: [-1.0, -2.75], guns: [[17.15, 0]],
    missiles: [[13.8, 1.2, 2.6, 0.13], [15.4, 1.0, 1.9, 0.09], [18.4, 1.3, 1.6, 0.08]],
    extra: ({ X, P, up, th }) => {
      up([[-0.35, 9.3], [-0.35, 11.85], [-0.75, 11.85], [-0.75, 9.3]], 0.05, M.yellow);
      up([[-0.35, 12.3], [-0.35, 14.3], [-0.75, 14.3], [-0.75, 12.3]], 0.05, M.yellow);
      for (let k = 0; k < 9; k++) up([[-0.45, 12.5 + k * 0.19], [-0.45, 12.6 + k * 0.19], [-0.65, 12.6 + k * 0.19], [-0.65, 12.5 + k * 0.19]], 0.06, M.black, { round: 0 });
      up([[-1.7, 12.35], [-1.6, 12.65], [-2.8, 12.65], [-2.9, 12.35]], 0.05, M.yellow);
      bar([X(12.4), 0.3, -1.2], [X(14.4), 0.3, -2.9], 0.14, 0.12, M.pale, P); bar([X(14.4), 0.28, -2.9], [X(17.0), 0.24, -2.2], 0.14, 0.12, M.pale, P);
      bar([X(8.9), 0.02, -5.12], [X(19.7), 0.02, -1.85], 0.1, 0.1, M.red, P);
      for (const x of [17.65, 18.2]) for (const [r, m] of [[0.22, M.red], [0.18, M.black]]) lathe([[r, 0], [r, 0.03], [0, 0.03]], X(x), th(-1.5, x) + (r > 0.2 ? 0.03 : 0.045), -1.45, m, 'y', { ...P, segments: 20 });
      lathe([[0.26, 0], [0.26, 0.1], [0.16, 0.14], [0, 0.1]], X(11.2), 0.27, -0.2, M.gear, 'y', { ...P, segments: 20 });
      for (const x of [9.6, 10.3, 11.0]) bar([X(x), 0.2, -3.2], [X(x), 0.14, -4.2], 0.12, 0.08, M.gear, P);
    },
  });
  wing(-1, 8.05, {
    x0: 8.3, x1: 24.9, lead: 2.0,
    trail: (x) => (x < 9.7 ? -6.8 : line2([9.7, -6.8], [24.8, -0.1])(x)),
    outline: [[2.0, 8.3], [2.0, 24.9], [-0.1, 24.8], [-6.8, 9.7], [-6.8, 8.3]],
    straps: [[10.9, true], [13.0, false], [16.2, false], [18.8, true], [22.9, false]], arms: [0.3, -5.4], jack: [-1.4, -3.1], guns: [[10.9, 0], [8.55, -0.2]],
    missiles: [[9.9, 1.3, 2.4, 0.12], [12.0, 1.2, 2.8, 0.13], [14.6, 1.2, 2.2, 0.1], [17.2, 1.1, 1.8, 0.08]],
    extra: ({ X, P, up, under, th }) => {
      up([[0.92, 8.45], [0.92, 18.0], [-0.42, 18.0], [-0.42, 8.45]], 0.03, M.black);
      for (let k = 0; k < 6; k++) up([[0.78, 8.6 + k * 1.58], [0.78, 9.9 + k * 1.58], [-0.28, 9.9 + k * 1.58], [-0.28, 8.6 + k * 1.58]], 0.07, M.yellow);
      up([[1.0, 18.1], [1.0, 20.4], [-0.45, 20.4], [-0.45, 18.1]], 0.2, M.gear, { round: 0.06 });
      up([[0.7, 18.3], [0.7, 19.2], [-0.2, 19.2], [-0.2, 18.3]], 0.25, M.black);
      for (let k = 0; k < 5; k++) up([[0.7, 19.4 + k * 0.17], [0.7, 19.48 + k * 0.17], [-0.2, 19.48 + k * 0.17], [-0.2, 19.4 + k * 0.17]], 0.24, M.pale, { round: 0 });
      up([[-3.4, 8.7], [-3.4, 11.3], [-4.9, 11.3], [-6.3, 9.9], [-6.3, 8.7]], 0.07, M.deep);
      up([[-3.75, 10.0], [-3.75, 11.1], [-4.8, 11.1], [-5.6, 10.3], [-5.6, 10.0]], 0.09, M.black);
      for (let k = 0; k < 8; k++) up([[-3.85 - k * 0.2, 10.05], [-3.85 - k * 0.2, 11.0 - Math.max(0, k - 4) * 0.2], [-3.93 - k * 0.2, 11.0 - Math.max(0, k - 4) * 0.2], [-3.93 - k * 0.2, 10.05]], 0.12, M.steel, { round: 0 });
      for (const [z, x] of [[-3.0, 13.3], [-3.0, 13.9], [-3.0, 15.0], [-3.0, 15.7]]) bar([X(x), 0.24, z], [X(x), 0.14, z - 1.3], 0.1, 0.1, M.pale, P);
      for (const x of [21.0, 22.0, 23.7]) bar([X(x), th(0, x) + 0.04, 0.8], [X(x), th(-1, x) + 0.03, Math.max(-6.7, lerp(-6.8, -0.1, (x - 9.7) / 15.1)) + 0.2], 0.12, 0.12, M.gear, P);
      for (const x of [18.6, 19.15]) for (const [r, m] of [[0.22, M.red], [0.18, M.black]]) lathe([[r, 0], [r, 0.03], [0, 0.03]], X(x), th(-1, x) + (r > 0.2 ? 0.03 : 0.045), -1.05, m, 'y', { ...P, segments: 20 });
      under([[-3.2, 8.7], [-3.2, 10.6], [-5.2, 10.6], [-6.2, 9.6], [-6.2, 8.7]], 0.07, M.deep);
    },
  });

  // MARK: Belly: plates, hazard lines, ramp well.
  const slope = Math.atan((6.1 - 4.3) / 9.9);
  const belly = (x0, x1, z0, z1, h, m, o = {}) => shell([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], (x, z) => H.b(z) + 0.05, (x, z) => H.b(z) - h, m, { cell: 1.2, round: 0.03, ...o });
  belly(-1.3, 1.3, 11.8, 9.2, 0.04, M.deep);
  hazard([-1.4, H.b(8.95) - 0.03, 8.95], [1.4, H.b(8.95) - 0.03, 8.95], 0.16, [0, 1, 0]);
  belly(-1.5, 1.5, 8.75, 4.2, 0.03, M.black);
  for (let k = 0; k < 4; k++) box(0.16, 0.05, 0.7, 1.32 * (k % 2 ? 1 : -1), H.b(7.6 - (k >> 1) * 2) - 0.05, 7.6 - (k >> 1) * 2, M.lamp, { turn: [-slope, 0, 0] });
  belly(-1.7, 1.7, 3.6, 0.4, 0.05, M.hull);
  belly(-1.75, 1.75, -1.8, -5.4, 0.06, M.pale);
  belly(-0.95, 0.95, -5.7, -7.2, 0.05, M.hull);
  hazard([-1.5, H.b(-7.7) - 0.03, -7.7], [1.5, H.b(-7.7) - 0.03, -7.7], 0.16, [0, 1, 0]);
  both((s) => { bar([1.2 * s, H.b(-3.4) - 0.07, -2.6], [1.2 * s, H.b(-3.4) - 0.07, -4.6], 0.08, 0.05, M.steel); box(0.14, 0.05, 0.14, 1.5 * s, H.b(11.5) - 0.02, 11.5, M.lamp); });
  {
    const g = group('Ramp', 0, H.b(4.4) - 0.08, 4.4), P = { parent: g };
    g.rotation.x = -slope;
    box(2.6, 0.16, 4.2, 0, 0, 2.1, M.hull, { ...P, bevel: 0.04 });
    box(2.2, 0.06, 1.6, 0, -0.09, 1.1, M.deep, { ...P, bevel: 0.02 });
    box(2.2, 0.06, 1.8, 0, -0.09, 3.0, M.deep, { ...P, bevel: 0.02 });
    for (let k = 0; k < 11; k++) box(2.1, 0.05, 0.09, 0, 0.09, 0.35 + k * 0.35, M.gear, P);
    for (const x of [-1.2, 1.2]) hazard([x, 0.1, 0.1], [x, 0.1, 4.1], 0.12, [0, 1, 0], g);
  }

  // MARK: Landing gear; feet at y = −7.
  for (const [n, x, z] of [['RF', 1.75, 1.6], ['LF', -1.75, 1.6], ['RB', 1.65, -4.6], ['LB', -1.65, -4.6]]) {
    const top = -4.2, l = top + 7, g = group(`Gear_${n}`, x, top, z), P = { parent: g }, e = Math.sign(x);
    g.rotation.x = -Math.PI / 2;
    bar([0, 0, 0], [0.18 * e, -2.0, 0], 0.34, 0.4, M.gear, P);
    cylinder(0.13, 1.0, 0.24 * e, -2.15, 0, M.steel, 'y', { ...P, segments: 16 });
    bar([0, -0.2, -0.45], [0.2 * e, -2.1, -0.1], 0.1, 0.12, M.pale, P);
    bar([0, -0.2, 0.45], [0.2 * e, -2.1, 0.1], 0.1, 0.12, M.pale, P);
    box(0.6, 0.18, 0.9, 0.26 * e, -l + 0.26, 0, M.gear, { ...P, bevel: 0.05 });
    for (const d of [-1, 1]) loft([{ z: 0.85, p: [[-0.12, -l], [0.12, -l], [0.1, -l + 0.08], [-0.1, -l + 0.08]] }, { z: 0.2, p: [[-0.17, -l], [0.17, -l], [0.13, -l + 0.2], [-0.13, -l + 0.2]] }, { z: -0.85, p: [[-0.14, -l], [0.14, -l], [0.1, -l + 0.1], [-0.1, -l + 0.1]] }].map((r) => ({ z: r.z, p: r.p.map(([a, b]) => [a + 0.26 * e + 0.24 * d, b]) })), M.deep, { ...P, radius: 0.02 });
  }

  return bake(THREE, root, {
    moving: ['Ramp', 'Gear_RF', 'Gear_LF', 'Gear_RB', 'Gear_LB', 'WingR', 'WingL'],
    share: { Gear_RB: 'Gear_RF', Gear_LB: 'Gear_LF' },
    keep: (x, y, z) => Math.abs(x) < 1.4 && y > 1.5 && y < 4.1 && z > 11 && z < 13.4,
    noShadow: ['Glass', 'Lamp', 'Screen', 'NavRed', 'NavGreen'],
    maxEdge: 2,
    uv: (material, p, n) => {
      const [x, y, z] = n.map(Math.abs), k = 4;
      return (y > x && y > z ? [p[2], p[0]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / k);
    },
  });
}
