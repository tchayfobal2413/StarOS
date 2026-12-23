// RSI Aurora Mk II of the web app, modelled by hand from public views of the ship: every outline below
// was measured on them. No game asset, texture or logo is used; the inside is partly invented.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 24 × 28 × 7 m in flight.
// Named nodes for the app: "Ramp" (the hatch on the port flank, hinged at its forward edge, −Y swings it
// open), "Gear_*" (stored lying forward; +90° about X deploys them), "WingUpper*" and "WingLower*" (they
// sweep back when the ship is landed) with the "Gun*" they carry, which keep pointing forward.
// The material "EngineGlow" lights up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, rounded, clamp, curve } from '../asgard/detail.js';

const lerp = (a, b, t) => a + (b - a) * t;

export function buildAuroraMk2(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1); // the scale is in the UVs, see bake below
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.35, roughness: 0.48, ...extra });
  const M = {
    hull: mat('Hull', 0x34566a, { map: panels }),
    deep: mat('Deep', 0x253d4b, { map: panels }),
    pale: mat('Pale', 0x567889, { map: panels }),
    taupe: mat('Taupe', 0x5a5754, { map: panels, metalness: 0.45 }),
    grey: mat('Grey', 0x8f9496, { map: panels, metalness: 0.4 }),
    black: mat('Black', 0x15181b, { roughness: 0.7 }),
    gear: mat('Gear', 0x4c5054, { metalness: 0.7, roughness: 0.42 }),
    steel: mat('Steel', 0xaeb2b5, { metalness: 0.85, roughness: 0.3 }),
    yellow: mat('Trim', 0xc79a1c, { metalness: 0.1, roughness: 0.55 }),
    white: mat('White', 0xdfe3e4, { metalness: 0.1, roughness: 0.5 }),
    inside: mat('Inside', 0xb7bab8, { metalness: 0.1, roughness: 0.7, emissive: 0x2b2a26 }),
    fabric: mat('Fabric', 0x2f3336, { metalness: 0, roughness: 0.9 }),
    glass: mat('Glass', 0x24333b, { metalness: 0.4, roughness: 0.04, transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xfff4e2, emissiveIntensity: 1.6 }),
    screen: mat('Screen', 0x8fe6ff, { emissive: 0x2fb0d8, emissiveIntensity: 1.1 }),
    glow: mat('EngineGlow', 0xa6dcff, { emissive: 0x3aa2ff, emissiveIntensity: 1.7 }),
    navRed: mat('NavRed', 0xff4030, { emissive: 0xff2414, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'RSIAuroraMkII';
  const kit = detailKit(THREE, root);
  const { soup, shell, skin, loft, prism, slab, box, cylinder, bar, group } = kit;
  /** Lathe whose surface always faces outward, whichever way the profile is listed. */
  const lathe = (profile, ...rest) => {
    let sum = 0;
    for (let i = 1; i < profile.length; i++) sum += (profile[i][0] + profile[i - 1][0]) * (profile[i][1] - profile[i - 1][1]);
    return kit.lathe(sum < 0 ? [...profile].reverse() : profile, ...rest);
  };
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'L' : 'R');
  const flip = (points, s) => points.map(([z, x]) => [x * s, z]);
  /** Plate from an outline of [z, x] points on one side, between two heights (numbers or functions). */
  const plate = (points, s, top, bottom, m, options = {}) => shell(flip(points, s), top, bottom, m, { cell: 1.2, round: 0.04, ...options });
  const quad = (tris, a, b, c, d) => tris.push([a, b, c], [a, c, d]);

  // MARK: Fuselage. Section: narrow roof, flanks leaning out to a low knee, keel.
  const F = {
    t: curve([[8.3, 0.9], [7.7, 1.02], [5.6, 1.12], [5, 1.22], [4.4, 1.42], [2, 1.55], [-2, 1.55], [-3.2, 1.42], [-4.6, 1.08], [-7.2, 0.9]]),
    b: curve([[11.6, -0.78], [9.8, -1.24], [8, -1.72], [6, -2.1], [-4.4, -2.14], [-5.6, -1.8]]),
    r: curve([[8.3, 0.92], [6, 1.02], [4.5, 1.3], [-3, 1.35], [-5, 1.25], [-7.2, 0.85]]),
    w: curve([[8.3, 1.5], [7, 1.68], [5, 1.85], [3, 1.95], [-4, 1.95], [-5.6, 1.7]]),
  };
  const section = (z) => {
    const t = F.t(z), r = F.r(z), w = F.w(z), b = F.b(z);
    return [[-0.85, b], [0.85, b], [w, -1.42], [r + 0.12, t - 0.18], [r - 0.08, t], [-r + 0.08, t], [-r - 0.12, t - 0.18], [-w, -1.42]].map(([x, y]) => [x, y, z]);
  };
  const D = { z: 7.1, y: -0.42, r: 0.82, z0: 8.1, z1: 6.1 }; // hatch
  {
    const tris = [];
    const zs = [8.3, D.z0, D.z1, 5, 4.4, 3.2, 2, 0.5, -1, -2.6, -4.4, -5.6];
    for (let i = 1; i < zs.length; i++) {
      const a = section(zs[i - 1]), b = section(zs[i]);
      for (let j = 0; j < 8; j++) {
        if (j === 2 && zs[i] === D.z1) continue; // the wall with the hatch, below
        const k = (j + 1) % 8;
        quad(tris, a[j], a[k], b[k], b[j]);
      }
    }
    for (const [z, rev] of [[8.3, false], [-5.6, true]]) {
      const p = section(z);
      for (let j = 1; j < 7; j++) tris.push(rev ? [p[0], p[j + 1], p[j]] : [p[0], p[j], p[j + 1]]);
    }
    // Flank round the hatch: from the circle out to the edges of the panel.
    const a = section(D.z0), b = section(D.z1), at = (z, k) => { const p = [a, b].map((q) => q[2].map((v, i) => lerp(v, q[3][i], k))), t = (D.z0 - z) / (D.z0 - D.z1); return p[0].map((v, i) => lerp(v, p[1][i], t)); };
    const n = 40, circle = [], edge = [];
    for (let i = 0; i < n; i++) {
      const g = (i / n) * Math.PI * 2, dz = Math.cos(g), dy = Math.sin(g);
      const ky = (y) => clamp((y + 1.42) / (0.86 + 1.42));
      const f = Math.min((D.z0 - D.z) / Math.max(1e-6, Math.abs(dz)), (dy > 0 ? 0.86 - D.y : D.y + 1.42) / Math.max(1e-6, Math.abs(dy)));
      circle.push(at(D.z + dz * D.r, ky(D.y + dy * D.r)));
      edge.push(at(clamp(D.z + dz * f, D.z1, D.z0), ky(D.y + dy * f)));
    }
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; quad(tris, circle[i], circle[k], edge[k], edge[i]); }
    // Corners left between the outer points and the panel's own corners.
    for (const [z, k] of [[D.z0, 0], [D.z0, 1], [D.z1, 0], [D.z1, 1]]) {
      const c = at(z, k), d = edge.map((p, i) => [Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), i]).sort((p, q) => p[0] - q[0]);
      const [i, j] = [d[0][1], d[1][1]], t = [c, edge[i], edge[j]];
      const u = t[1].map((v, q) => v - t[0][q]), v = t[2].map((w, q) => w - t[0][q]);
      tris.push(u[1] * v[2] - u[2] * v[1] > 0 ? t : [t[0], t[2], t[1]]);
    }
    M.hull.side = THREE.DoubleSide;
    soup(tris, M.hull, 'Fuselage', root, 25);
    // Frame of the hatch and the lit cabin behind it.
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; bar(circle[i].map((v, q) => v - (q ? 0 : 0.03)), circle[k].map((v, q) => v - (q ? 0 : 0.03)), 0.09, 0.1, M.grey); }
    const room = [];
    const [x0, x1, y0, y1, z0, z1] = [-1.0, 1.24, -1.3, 0.72, 6.05, 8.1];
    quad(room, [x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]);
    quad(room, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
    quad(room, [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]);
    quad(room, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]);
    quad(room, [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1]);
    soup(room, M.inside, 'Cabin', root, 25);
    box(0.08, 0.75, 0.9, x0 + 0.05, 0.05, D.z, M.gear, { bevel: 0.03 });
    box(0.04, 0.5, 0.7, x0 + 0.1, 0.1, D.z, M.screen);
    for (const z of [6.5, 7.7]) box(0.12, 1.9, 0.14, x0 + 0.06, -0.3, z, M.taupe);
    box(0.7, 0.45, 0.35, -0.3, -1.05, 6.3, M.fabric, { bevel: 0.05 });
    box(1.4, 0.04, 0.2, 0.2, 0.7, D.z, M.lamp);
    for (let k = 0; k < 4; k++) box(1.9, 0.02, 0.08, 0.1, -1.29, 6.5 + k * 0.4, M.gear);
  }

  // Cheeks: long wedges hugging the flanks; on port, the middle of the wedge is the hatch itself.
  const CK = {
    out: curve([[11.15, 1.08], [8, 1.82], [6, 2.25], [4.4, 2.58], [3.1, 2.3], [2.2, 1.95]]),
    tip: curve([[11.15, -0.82], [8, -1.02], [4.4, -1.2], [2.2, -1.25]]),
    up: curve([[11.15, -0.76], [8, -0.55], [5.5, -0.42], [4.4, -0.62], [3.1, -0.95], [2.2, -1.1]]),
    low: curve([[11.15, -0.9], [9.8, -1.2], [8, -1.6], [6, -1.92], [4.2, -1.95], [3.1, -1.75], [2.2, -1.5]]),
    in: curve([[11.15, 0.95], [8.3, 1.3], [6, 1.45], [2.2, 1.6]]),
  };
  const cheek = (zs, s, parent = root, o = [0, 0, 0]) => loft(zs.map((z) => ({
    z: z - o[2],
    p: [[(CK.in(z) + 0.05) * s, CK.up(z)], [CK.out(z) * s, CK.tip(z) + 0.05], [CK.out(z) * s, CK.tip(z) - 0.06], [(CK.in(z) + 0.1) * s, CK.low(z)], [CK.in(z) * 0.75 * s, CK.tip(z)]].map(([x, y]) => [x - o[0], y - o[1]]),
  })), M.hull, { parent, radius: 0.03, steps: 1 });
  cheek([11.15, 10, 9, 8, 7, 6, 5.2, 4.4, 3.7, 3.1, 2.2], -1);
  cheek([11.15, 10, 9, 8.12], 1);
  cheek([6.08, 5.2, 4.4, 3.7, 3.1, 2.2], 1);
  /** Rail along a wedge: a line of points at height fraction k between the upper crease and the tip. */
  const onCheek = (z, k, h = 0.02) => (k < 1 ? [lerp(CK.in(z) + 0.05, CK.out(z), k) + h * 0.5, lerp(CK.up(z), CK.tip(z) + 0.05, k) + h] : [lerp(CK.out(z), CK.in(z) + 0.1, k - 1) + h * 0.6, lerp(CK.tip(z) - 0.06, CK.low(z), k - 1) - h]);
  const trim = (s, z0, z1, k, w, m, parent = root, o = [0, 0, 0], h = 0.02) => {
    const n = Math.max(1, Math.ceil((z0 - z1) / 1.1));
    for (let i = 0; i < n; i++) {
      const [a, b] = [lerp(z0, z1, i / n), lerp(z0, z1, (i + 1) / n)], [p, q] = [onCheek(a, k, h), onCheek(b, k, h)];
      bar([p[0] * s - o[0], p[1] - o[1], a - o[2]], [q[0] * s - o[0], q[1] - o[1], b - o[2]], w, 0.05, m, { parent });
    }
  };
  const cheekTrim = (s, parts, parent, o) => { for (const [a, b] of parts) { trim(s, a, b, 0.35, 0.12, M.gear, parent, o); trim(s, a, b, 0.7, 0.04, M.black, parent, o); trim(s, a, b, 1.3, 0.05, M.black, parent, o); } };
  cheekTrim(-1, [[10.4, 5.4]]);
  cheekTrim(1, [[10.4, 8.14], [6.06, 5.4]]);
  both((s) => {
    // Lamp cluster ahead, pale lit strip, dark hexagonal intake on the slope behind.
    const [x, y] = onCheek(8.5, 1.45, 0.01);
    const g = group('NoseLamp', x * s, y, 8.5);
    g.rotation.set(0, 0.17 * s, -0.7 * s);
    box(0.1, 0.24, 0.72, 0, 0, 0, M.yellow, { parent: g, bevel: 0.03 });
    box(0.12, 0.18, 0.64, 0.01 * s, 0, 0, M.black, { parent: g });
    for (let k = 0; k < 5; k++) box(0.14, 0.1, 0.07, 0.01 * s, 0, -0.24 + k * 0.12, M.lamp, { parent: g });
    const P = (z, k, h) => { const q = onCheek(z, k, h); return [q[0] * s, q[1], z]; };
    const hex = [[4.8, 0.99], [3.55, 0.4], [2.55, 0.45], [2.45, 0.99], [2.55, 1.6], [3.55, 1.68], [4.8, 1.01]].map(([z, k]) => P(z, k, 0.05));
    for (let i = 1; i < 7; i++) bar(hex[i - 1], hex[i], 0.09, 0.1, M.pale);
    for (let k = 0; k < 14; k++) { const z = 4.5 - k * 0.145, f = clamp((4.75 - z) / 1.15); const m = k % 2 ? M.gear : M.black, h = k % 2 ? 0.05 : 0.03; bar(P(z, 1 - 0.55 * f, h), P(z, 0.99, h), 0.16, 0.06, m); bar(P(z, 1.01, h), P(z, 1.01 + 0.62 * f, h), 0.16, 0.06, m); }
  });

  // Upper flank armour behind the glass, with its slits, thruster and ivory plate.
  const flankX = (z, y) => { const t = F.t(z) - 0.18; return lerp(F.w(z), F.r(z) + 0.12, clamp((y + 1.42) / (t + 1.42))); };
  const flank = (s, points, h, m, options = {}) => {
    const g = group('FlankPlate', 0, 0, 0, options.parent);
    if (options.at) g.position.set(-options.at[0], -options.at[1], -options.at[2]);
    g.rotation.z = (-s * Math.PI) / 2;
    return shell(points.map(([z, y]) => [-s * y, z]), (u, z) => flankX(z, -s * u) + h, (u, z) => flankX(z, -s * u) - 0.04, m, { parent: g, cell: 1.2, round: 0.03 });
  };
  both((s) => {
    flank(s, [[8.2, 0.72], [7.3, 0.86], [5.8, 0.86], [5.45, 0.72], [4.95, 0.12], [6.0, 0.05], [8.15, 0.05]], 0.12, M.hull);
    flank(s, [[7.3, 0.8], [6.2, 0.8], [6.0, 0.6], [7.55, 0.28]], 0.15, M.pale);
    for (const [a, b, c, d] of [[7.95, 0.12, 7.55, 0.72], [7.35, 0.32, 6.75, 0.46], [6.15, 0.62, 5.75, 0.72]]) bar([(flankX(a, b) + 0.17) * s, b, a], [(flankX(c, d) + 0.17) * s, d, c], 0.1, 0.04, M.taupe);
    lathe([[0.12, 0], [0.12, 0.05], [0.07, 0.07], [0, 0.05]].map(([r, h]) => [r, h * s]), (flankX(4.8, 0.35) + 0.0) * s, 0.35, 4.8, M.taupe, 'x', { segments: 18 });
    if (s < 0) flank(s, [[8.5, -0.32], [8.0, -0.12], [4.5, -0.08], [4.0, -0.32], [4.5, -0.5], [8.0, -0.52]], 0.14, M.pale);
    else { flank(s, [[8.25, -0.22], [8.12, -0.14], [8.12, -0.5], [8.25, -0.42]], 0.14, M.pale); flank(s, [[6.08, -0.1], [4.5, -0.08], [4.0, -0.32], [4.5, -0.5], [6.08, -0.5]], 0.14, M.pale); }
    // Dark window and pale frame on the flank under the pod.
    flank(s, [[3.9, -0.1], [1.4, -0.1], [1.4, -0.98], [2.8, -0.98]], 0.05, M.pale);
    flank(s, [[3.1, -0.3], [1.7, -0.3], [1.6, -0.45], [1.75, -0.68], [2.75, -0.68]], 0.09, M.taupe);
    flank(s, [[3.0, -0.35], [1.75, -0.35], [1.7, -0.46], [1.8, -0.62], [2.7, -0.62]], 0.11, M.black);
    for (let k = 0; k < 3; k++) flank(s, [[2.2 - k * 0.12, -0.75], [2.15 - k * 0.12, -0.75], [2.25 - k * 0.12, -0.9], [2.3 - k * 0.12, -0.9]], 0.07, M.deep);
  });

  // MARK: Glazed beak: an open frame narrowing to a flat bar, seat and white consoles inside.
  {
    const A = [0.72, -0.56, 12], B = [0.92, 0.94, 8.05], C = [0.78, -0.66, 11.9], E = [1.24, -0.6, 8.8], G = [1.05, -0.62, 10], K = [0.83, 0.02, 10.45];
    const m = (p) => [-p[0], p[1], p[2]];
    const tris = [];
    quad(tris, A, B, m(B), m(A));
    for (const f of [(p) => p, m]) { tris.push([f(A), f(B), f(E)], [f(A), f(E), f(C)]); }
    quad(tris, C, [0.9, -1.0, 10.4], [-0.9, -1.0, 10.4], m(C));
    soup(tris, M.glass, 'Canopy', root);
    both((s) => {
      const f = s > 0 ? (p) => p : m, r = (a, b, w, h, mm = M.hull) => bar(f(a), f(b), w, h, mm);
      r(A, B, 0.13, 0.15);
      r(A, [1.18, -0.58, 9.2], 0.11, 0.12);
      r(C, [1.0, -1.18, 9.9], 0.12, 0.12);
      r(K, G, 0.14, 0.12, M.hull);
      r([0.86, 0.02, 10.4], [1.02, -0.6, 9.94], 0.06, 0.15, M.taupe);
      r(B, [1.3, -0.5, 9.05], 0.12, 0.16);
      r([0.97, -0.75, 11.2], [1.12, -0.8, 9.6], 0.1, 0.1, M.gear);
    });
    bar([-0.8, -0.6, 12], [0.8, -0.6, 12], 0.14, 0.12, M.hull);
    bar([-0.72, -0.5, 11.75], [0.72, -0.5, 11.75], 0.05, 0.05, M.gear);
    bar(K, m(K), 0.1, 0.12, M.hull);
    bar([-0.9, 0.62, 8.9], [0.9, 0.62, 8.9], 0.1, 0.1, M.hull);
    // Low shell under the feet, closing to the chin.
    loft([
      { z: 10.7, p: [[-0.62, -1.02], [0.62, -1.02], [0.86, -0.92], [-0.86, -0.92]] },
      { z: 9.8, p: [[-0.72, -1.25], [0.72, -1.25], [1.06, -0.78], [-1.06, -0.78]] },
      { z: 8.2, p: [[-0.85, -1.68], [0.85, -1.68], [1.42, -0.62], [-1.42, -0.62]] },
    ], M.hull, { radius: 0.05 });
    prism([[-0.42, -1.33], [0.42, -1.33], [0.3, -1.05], [-0.3, -1.05]], 9.4, 10.1, M.deep, { bevel: 0.04 });
    box(0.32, 0.16, 0.05, 0, -1.36, 9.95, M.yellow);
    // Seat, consoles, screens.
    box(1.9, 1.5, 0.08, 0, 0.05, 8.32, M.inside);
    for (const x of [-0.6, 0.6]) box(0.42, 1.2, 0.05, x, 0.05, 8.38, M.white, { bevel: 0.03 });
    box(0.6, 0.16, 0.66, 0, -0.42, 9.0, M.fabric, { bevel: 0.05 });
    box(0.58, 0.85, 0.16, 0, 0.02, 8.62, M.fabric, { bevel: 0.06, turn: [-0.2, 0, 0] });
    box(0.3, 0.22, 0.14, 0, 0.55, 8.5, M.fabric, { bevel: 0.04 });
    both((s) => {
      box(0.32, 0.4, 1.5, 0.72 * s, -0.45, 9.25, M.white, { bevel: 0.07 });
      box(0.2, 0.02, 0.5, 0.72 * s, -0.24, 9.4, M.screen);
      box(0.16, 0.12, 0.05, 0.42 * s, -0.12, 9.98, M.screen, { turn: [0.4, 0, 0] });
      bar([0.8 * s, -0.5, 10.0], [0.62 * s, -0.75, 11.5], 0.1, 0.08, M.white);
      cylinder(0.03, 0.3, 0.42 * s, -0.12, 9.35, M.gear, 'y', { segments: 8 });
    });
    box(1.0, 0.24, 0.3, 0, -0.35, 10.1, M.white, { bevel: 0.06 });
    box(0.44, 0.24, 0.05, 0, -0.1, 10.02, M.screen, { turn: [0.4, 0, 0] });
  }
  // Roof just behind the glass: dark hump, two windows, two lamps.
  loft([
    { z: 9.0, p: [[-0.42, 0.52], [0.42, 0.52], [0.36, 0.72], [-0.36, 0.72]] },
    { z: 8.2, p: [[-0.45, 0.8], [0.45, 0.8], [0.4, 1.06], [-0.4, 1.06]] },
    { z: 7.0, p: [[-0.42, 0.95], [0.42, 0.95], [0.34, 1.24], [-0.34, 1.24]] },
    { z: 6.2, p: [[-0.26, 1.0], [0.26, 1.0], [0.2, 1.26], [-0.2, 1.26]] },
  ], M.gear, { radius: 0.05 });
  box(0.24, 0.12, 0.9, 0, 1.24, 6.9, M.black, { bevel: 0.05 });
  for (let k = 0; k < 6; k++) box(0.6, 0.03, 0.05, 0, 0.78 + k * 0.045, 8.9 - k * 0.12, M.steel);
  const roof = (x0, x1, z0, z1, h, m, options = {}) => shell([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], (x, z) => F.t(z) + h, (x, z) => F.t(z) - 0.08, m, { cell: 1.2, round: 0.03, ...options });
  both((s) => {
    roof(0.52 * s, 0.86 * s, 8.25, 7.85, 0.02, M.black);
    roof(0.5 * s, 0.94 * s, 7.6, 5.85, 0.05, M.pale);
    roof(0.62 * s, 0.84 * s, 7.3, 6.55, 0.08, M.yellow);
    roof(0.64 * s, 0.82 * s, 7.27, 6.58, 0.1, M.black);
    for (let k = 0; k < 4; k++) box(0.1, 0.05, 0.1, 0.73 * s, F.t(7) + 0.1, 7.15 - k * 0.15, M.lamp);
    box(0.24, 0.12, 0.34, 0.75 * s, F.t(6.1) + 0.05, 6.1, M.white, { bevel: 0.03 });
  });

  // MARK: Spine: taupe covers, cooler and grey hatches in a blue channel.
  shell([[-0.35, 5.7], [0.35, 5.7], [0.95, 4.2], [1.12, 1.8], [1.12, -2.1], [0.75, -3.2], [-0.75, -3.2], [-1.12, -2.1], [-1.12, 1.8], [-0.95, 4.2]], (x, z) => F.t(z) + 0.1, (x, z) => F.t(z) - 0.1, M.deep, { cell: 1.2, round: 0.05 });
  shell([[-0.3, 5.35], [0.3, 5.35], [0.8, 4.05], [-0.8, 4.05]], (x, z) => F.t(z) + 0.24, (x, z) => F.t(z), M.taupe, { cell: 1.2, round: 0.05 });
  for (const [a, b] of [[4.0, 3.3], [3.2, 2.1]]) { roof(-0.82, 0.82, a, b, 0.24, M.taupe, { round: 0.05 }); roof(-0.65, 0.65, a - 0.12, b + 0.12, 0.27, M.taupe); }
  box(1.5, 0.3, 0.85, 0, F.t(1.5) + 0.2, 1.45, M.hull, { bevel: 0.07 });
  box(0.34, 0.06, 0.24, 0, F.t(1.5) + 0.37, 1.45, M.pale);
  for (const x of [-0.6, 0.6]) box(0.12, 0.14, 0.7, x, F.t(1.5) + 0.34, 1.5, M.gear, { bevel: 0.03 });
  box(0.86, 0.2, 0.8, 0, F.t(0.5) + 0.18, 0.55, M.gear, { bevel: 0.04 });
  for (let k = 0; k < 9; k++) box(0.05, 0.06, 0.68, -0.32 + k * 0.08, F.t(0.5) + 0.3, 0.55, M.steel);
  for (const [a, b] of [[-0.1, -0.7], [-0.8, -1.5]]) roof(-0.7, 0.7, a, b, 0.24, M.taupe, { round: 0.05 });
  shell([[-0.95, -1.9], [0.95, -1.9], [0.95, -2.2], [0.5, -3.1], [-0.5, -3.1], [-0.95, -2.2]], (x, z) => F.t(z) + 0.26, (x, z) => F.t(z), M.taupe, { round: 0.05 });
  roof(-0.55, 0.55, -1.95, -2.65, 0.29, M.grey);
  for (let k = 0; k < 4; k++) bar([-0.3 + k * 0.17, F.t(-2.9) + 0.28, -2.72], [-0.18 + k * 0.17, F.t(-2.9) + 0.27, -3.02], 0.07, 0.03, M.white);
  both((s) => {
    for (const [a, b] of [[4.0, 1.9], [0.1, -1.7]]) bar([0.98 * s, F.t(a) + 0.2, a], [0.98 * s, F.t(b) + 0.2, b], 0.1, 0.1, M.gear);
    bar([1.2 * s, F.t(3) + 0.02, 3.4], [1.2 * s, F.t(0) + 0.02, 0.2], 0.08, 0.05, M.grey);
    box(0.5, 0.1, 0.14, 0.5 * s, F.t(-3.5) + 0.06, -3.55, M.gear, { bevel: 0.03 });
  });

  // Tail deck: a pointed hexagon with slots, over the pale rear wall.
  const TD = [[-3.0, 1.3], [-3.7, 1.32], [-6.7, 1.2], [-7.25, 0.4]];
  shell([...TD.map(([z, x]) => [x, z]), ...[...TD].reverse().map(([z, x]) => [-x, z])], (x, z) => F.t(z) + 0.06 - 0.1 * Math.abs(x), 0.25, M.hull, { cell: 1, round: 0.08 });
  shell([...TD.map(([z, x]) => [x * 0.8, z * 0.97]), ...[...TD].reverse().map(([z, x]) => [-x * 0.8, z * 0.97])], 0.3, -0.75, M.grey, { cell: 1.4, round: 0.08 });
  for (let k = 0; k < 5; k++) box(0.44, 0.04, 0.05, 0, F.t(-4) + 0.07, -3.75 - k * 0.12, M.gear);
  both((s) => {
    for (let k = 0; k < 4; k++) bar([(0.66 - k * 0.06) * s, F.t(-4.4 - k * 0.6) + 0.02, -4.3 - k * 0.6], [(0.4 - k * 0.0) * s, F.t(-4.7 - k * 0.6) + 0.04, -4.75 - k * 0.6], 0.16, 0.04, M.deep);
    bar([1.02 * s, F.t(-5.2) + 0.0, -5.15], [1.02 * s, F.t(-6.5) + 0.0, -6.55], 0.1, 0.06, M.gear);
    for (let k = 0; k < 3; k++) box(0.05, 0.03, 0.24, (0.86 + k * 0.1) * s, F.t(-4.6) + 0.02, -4.4, M.white);
  });
  // Rear wall seen between the arms: door, plates, dark engine shutters below.
  box(0.9, 0.95, 0.12, 0, -0.25, -7.0, M.grey, { bevel: 0.06 });
  box(0.36, 0.7, 0.06, 0, -0.25, -7.1, M.gear, { bevel: 0.05 });
  box(0.14, 0.4, 0.05, 0, -0.25, -7.14, M.black, { bevel: 0.03 });
  both((s) => {
    box(0.55, 0.66, 0.1, 0.92 * s, -0.38, -5.95, M.white, { bevel: 0.05 });
    box(0.46, 0.34, 0.14, 1.42 * s, -0.55, -5.72, M.gear, { bevel: 0.05 });
    box(0.4, 0.14, 0.1, 1.42 * s, -0.24, -5.7, M.grey);
    for (const x of [0.5, 1.0]) prism([[(x - 0.18) * s, -1.0], [(x + 0.2) * s, -1.0], [(x + 0.2) * s, -1.6], [(x - 0.1) * s, -1.6]], -5.76, -5.66, M.hull, { bevel: 0.02 });
    box(0.12, 1.1, 0.2, 1.46 * s, -1.35, -5.66, M.deep, { bevel: 0.03 });
    box(0.14, 0.24, 0.12, 1.4 * s, -1.9, -5.6, M.gear);
  });
  prism([[-1.35, -0.88], [1.35, -0.88], [1.3, -1.82], [-1.3, -1.82]], -5.7, -5.5, M.taupe, { bevel: 0.05 });
  for (let k = 0; k < 6; k++) box(0.05, 0.6, 0.05, -0.18 + k * 0.072, -1.28, -5.73, M.black);
  for (const x of [-0.62, -0.31, 0, 0.31, 0.62]) box(0.26, 0.07, 0.05, x, -1.74, -5.73, M.glow);

  // MARK: Belly: yellow keel plate, blue engine box with hazard lines.
  shell([[-0.22, 7.7], [0.22, 7.7], [0.72, 5.4], [0.78, 3.2], [0.5, -0.35], [-0.5, -0.35], [-0.78, 3.2], [-0.72, 5.4]], (x, z) => F.b(z) + 0.05, (x, z) => F.b(z) - 0.13, M.yellow, { cell: 1.4, round: 0.06 });
  shell([[-0.35, 5.0], [0.35, 5.0], [0.4, 2.2], [-0.4, 2.2]], (x, z) => F.b(z), (x, z) => F.b(z) - 0.16, M.yellow, { cell: 1.4, round: 0.03 });
  shell([[-0.25, 1.85], [0.25, 1.85], [0.36, 0.2], [-0.36, 0.2]], -2.1, -2.27, M.grey, { round: 0.03 });
  for (const x of [-0.12, 0.12]) cylinder(0.08, 0.05, x, -2.28, 0.4, M.black, 'y', { segments: 14 });
  box(0.42, 0.03, 0.3, 0, -2.28, 0.75, M.navRed, { bevel: 0.01 });
  both((s) => {
    shell(flip([[4.0, 0.95], [2.9, 1.35], [0.9, 1.25], [1.2, 0.78], [3.0, 0.9]], s), -1.9, -2.12, M.gear, { round: 0.03 });
    bar([0.66 * s, F.b(7.45) - 0.01, 7.45], [0.7 * s, F.b(6.45) - 0.01, 6.45], 0.18, 0.05, M.yellow);
    for (let k = 0; k < 5; k++) box(0.1, 0.07, 0.1, 0.68 * s, F.b(7.2 - k * 0.14) - 0.02, 7.2 - k * 0.14, M.lamp);
    loft([
      { z: 1.0, p: [[1.3 * s, -2.0], [1.95 * s, -1.95], [2.15 * s, -0.9], [1.3 * s, -0.9]] },
      { z: 0.0, p: [[0.6 * s, -2.24], [2.0 * s, -2.24], [2.28 * s, -0.85], [0.6 * s, -0.85]] },
      { z: -4.0, p: [[0.6 * s, -2.24], [2.0 * s, -2.24], [2.28 * s, -0.85], [0.6 * s, -0.85]] },
      { z: -5.4, p: [[0.6 * s, -1.95], [1.5 * s, -1.95], [1.75 * s, -0.9], [0.6 * s, -0.9]] },
    ], M.hull, { radius: 0.08 });
    for (const [a, b] of [[-0.05, -0.6], [-1.2, -1.75], [-1.95, -2.4]]) { bar([1.4 * s, -2.25, a], [1.4 * s, -2.25, b], 0.05, 0.03, M.yellow); bar([2.17 * s, -1.62, a], [2.17 * s, -1.62, b], 0.04, 0.05, M.yellow); }
    bar([1.55 * s, -2.24, 0.25], [1.4 * s, -2.25, -0.05], 0.05, 0.03, M.yellow);
    bar([2.2 * s, -1.42, -0.2], [2.2 * s, -1.42, -3.2], 0.08, 0.1, M.gear);
    for (let k = 0; k < 14; k++) bar([2.24 * s, -1.2, -0.5 - k * 0.13], [2.24 * s, -1.28, -0.55 - k * 0.13], 0.03, 0.04, M.white);
    bar([1.95 * s, -2.26, 0], [1.95 * s, -2.26, -3.6], 0.12, 0.08, M.grey);
    // Pale side box above it, where the lower wing is hinged.
    loft([
      { z: 1.4, p: [[1.5 * s, -0.95], [2.1 * s, -0.95], [2.0 * s, -0.2], [1.4 * s, -0.12]] },
      { z: -5.2, p: [[1.4 * s, -0.95], [2.05 * s, -0.95], [1.95 * s, -0.25], [1.3 * s, -0.12]] },
      { z: -7.2, p: [[1.2 * s, -0.8], [1.8 * s, -0.8], [1.75 * s, -0.4], [1.2 * s, -0.4]] },
    ], M.pale, { radius: 0.08 });
    for (const z of [-0.2, -2.6, -4.6]) box(0.1, 0.5, 0.08, 2.05 * s, -0.55, z, M.gear);
  });
  shell([[-0.45, -0.9], [0.45, -0.9], [0.45, -2.6], [-0.45, -2.6]], -2.1, -2.28, M.grey, { round: 0.05 });
  shell([[-1.2, -2.7], [1.2, -2.7], [0.5, -4.4], [-0.5, -4.4]], -2.05, -2.3, M.deep, { round: 0.06 });
  for (const x of [-0.3, 0.3]) box(0.1, 0.04, 0.6, x, -2.31, -3.5, M.black, { bevel: 0.01 });

  // MARK: Shoulders carrying the pods, the thin strakes behind and the tail arms.
  both((s) => {
    const shoulder = curve([[5.4, 1.15], [3, 1.62], [0, 1.75], [-2.5, 1.5], [-4.6, 1.05]]);
    plate([[5.35, 1.2], [4.2, 2.3], [2.4, 2.75], [-1.3, 2.7], [-2.6, 2.1], [-4.4, 1.85], [-4.5, 1.25]], s, (x, z) => shoulder(z) - 0.06 * (Math.abs(x) - 1.2), (x, z) => shoulder(z) - 0.75 + 0.3 * (Math.abs(x) - 1.2), M.hull, { round: 0.08 });
    plate([[5.25, 1.35], [4.15, 2.28], [4.0, 2.28], [5.1, 1.32]], s, (x, z) => shoulder(z) + 0.0, (x, z) => shoulder(z) - 0.2, M.grey);
    bar([1.35 * s, shoulder(2) + 0.02, 2.9], [1.45 * s, shoulder(2) + 0.02, 1.9], 0.05, 0.03, M.yellow);
    bar([1.7 * s, shoulder(0) - 0.0, 0.5], [2.1 * s, shoulder(0) - 0.03, -0.4], 0.04, 0.03, M.white);
    plate([[-0.9, 2.4], [-1.8, 3.0], [-3.9, 2.35], [-4.1, 2.0], [-3.7, 1.9], [-1.9, 1.95]], s, (x, z) => lerp(1.95, 1.42, clamp((-0.9 - z) / 3.2)), (x, z) => lerp(1.82, 1.36, clamp((-0.9 - z) / 3.2)), M.pale, { round: 0.03 });
    // Flank machinery under the pods: pipes, vents and pale fins.
    box(0.4, 0.34, 2.6, 1.95 * s, 0.12, 0.8, M.gear, { bevel: 0.06 });
    for (let k = 0; k < 6; k++) box(0.12, 0.12, 0.22, 2.12 * s, -0.12, 1.6 - k * 0.5, M.taupe, { bevel: 0.03 });
    loft([
      { z: 2.4, p: [[1.7 * s, 0.05], [2.35 * s, 0.15], [2.1 * s, 0.95], [1.5 * s, 1.0]] },
      { z: -1.6, p: [[1.7 * s, 0.05], [2.45 * s, 0.15], [2.2 * s, 0.95], [1.5 * s, 1.0]] },
      { z: -4.2, p: [[1.4 * s, 0.05], [1.95 * s, 0.1], [1.8 * s, 0.8], [1.3 * s, 0.85]] },
    ], M.deep, { radius: 0.06 });
    for (const [y, z0, z1] of [[0.72, -1.7, -4.3], [0.42, -1.6, -3.9], [0.16, -2.0, -2.8]]) slab([[z0, y - 0.08], [z0 - 0.3, y + 0.06], [z1, y + 0.16], [z1 + 0.3, y - 0.02]], 1.9 * s, 2.35 * s, y > 0.5 ? M.pale : M.grey, { bevel: 0.03 });
    // Loop: a sloping plate with a long opening, edged in taupe.
    const ly = (x) => 0.0 - 0.22 * (Math.abs(x) - 1.9);
    plate([[-2.0, 1.7], [-2.1, 2.7], [-2.9, 3.85], [-4.1, 4.1], [-8.9, 2.65], [-9.2, 1.95], [-8.5, 1.95], [-8.2, 2.28], [-4.95, 3.25], [-4.25, 3.1], [-4.0, 2.85], [-7.3, 2.0], [-7.3, 1.6]], s, (x) => ly(x) + 0.1, (x) => ly(x) - 0.1, M.hull, { cell: 1, round: 0.05 });
    for (const [a, b] of [[[-2.9, 3.85], [-4.1, 4.1]], [[-4.1, 4.1], [-8.9, 2.65]]]) bar([(a[1] + 0.03) * s, ly(a[1]) - 0.01, a[0]], [(b[1] + 0.03) * s, ly(b[1]) - 0.01, b[0]], 0.12, 0.2, M.taupe);
    bar([3.3 * s, ly(3.3) + 0.1, -6.0], [2.72 * s, ly(2.72) + 0.1, -8.0], 0.07, 0.05, M.black);
    for (let k = 0; k < 5; k++) bar([3.55 * s, ly(3.55) + 0.1, -3.0 - k * 0.16], [3.85 * s, ly(3.85) + 0.1, -3.15 - k * 0.16], 0.06, 0.04, M.gear);
    // Upper arm: rails, piston and end block.
    loft([
      { z: -3.0, p: [[1.35 * s, 0.35], [1.85 * s, 0.35], [1.8 * s, 1.05], [1.4 * s, 1.1]] },
      { z: -5.6, p: [[1.35 * s, 0.35], [1.85 * s, 0.35], [1.75 * s, 0.86], [1.4 * s, 0.9]] },
      { z: -7.3, p: [[1.4 * s, 0.3], [1.75 * s, 0.3], [1.7 * s, 0.6], [1.45 * s, 0.6]] },
    ], M.hull, { radius: 0.06 });
    slab([[-4.8, 0.45], [-5.05, 0.75], [-5.75, 0.75], [-6.05, 0.45]], 1.84 * s, 1.89 * s, M.taupe, { bevel: 0.01 });
    for (const x of [1.46, 1.68]) bar([x * s, 0.95, -4.2], [x * s, 0.95, -7.1], 0.09, 0.08, x < 1.5 ? M.grey : M.gear);
    cylinder(0.2, 0.6, 1.57 * s, 0.72, -7.2, M.steel, 'z', { segments: 20 });
    cylinder(0.24, 0.16, 1.57 * s, 0.72, -7.05, M.gear, 'z', { segments: 20 });
    loft([
      { z: -7.4, p: [[1.2 * s, 0.42], [1.95 * s, 0.42], [1.9 * s, 0.95], [1.25 * s, 0.98]] },
      { z: -7.9, p: [[1.2 * s, 0.3], [2.05 * s, 0.3], [2.0 * s, 1.06], [1.25 * s, 1.08]] },
      { z: -9.3, p: [[1.2 * s, 0.3], [2.05 * s, 0.3], [2.0 * s, 1.08], [1.25 * s, 1.1]] },
      { z: -9.95, p: [[1.35 * s, 0.72], [1.8 * s, 0.72], [1.78 * s, 0.98], [1.37 * s, 1.0]] },
    ], M.hull, { radius: 0.07 });
    slab([[-7.45, 0.3], [-7.6, 0.72], [-9.6, 0.72], [-9.5, 0.3]], 1.18 * s, 2.09 * s, M.taupe, { bevel: 0.03 });
    box(0.34, 0.06, 0.86, 1.62 * s, 1.1, -8.7, M.yellow, { bevel: 0.02 });
    box(0.28, 0.08, 0.76, 1.62 * s, 1.11, -8.7, M.black, { bevel: 0.02 });
    for (let k = 0; k < 4; k++) box(0.14, 0.05, 0.1, 1.62 * s, 1.15, -8.46 - k * 0.16, M.lamp);
  });
  shell([[-1.3, -8.75], [-1.05, -8.85], [-0.45, -9.4], [0.45, -9.4], [1.05, -8.85], [1.3, -8.75], [1.3, -9.85], [0.3, -9.98], [-0.3, -9.98], [-1.3, -9.85]], 0.86, 0.56, M.hull, { round: 0.07, cell: 1 });
  for (const x of [-0.9, 0.9]) for (let k = 0; k < 3; k++) box(0.4, 0.03, 0.03, x, 0.87, -9.3 - k * 0.16, M.deep);

  // MARK: Pods: a faceted wedge over a slanted engine.
  both((s) => {
    const p = (list) => list.map(([x, y]) => [x * s, y]);
    loft([
      { z: 5.6, p: p([[2.68, 0.9], [2.78, 0.9], [2.8, 0.82], [2.76, 0.76], [2.68, 0.8]]) },
      { z: 4.0, p: p([[2.55, 1.32], [3.85, 1.38], [3.95, 1.1], [3.25, 0.52], [2.62, 0.85]]) },
      { z: 2.5, p: p([[2.6, 1.78], [4.98, 1.9], [5.08, 1.22], [3.92, 0.4], [2.75, 0.85]]) },
      { z: 1.3, p: p([[2.5, 1.88], [4.75, 2.04], [4.98, 1.22], [3.88, 0.4], [2.7, 0.85]]) },
      { z: -0.4, p: p([[2.45, 1.88], [4.4, 2.06], [4.75, 1.22], [3.8, 0.45], [2.65, 0.85]]) },
      { z: -2.0, p: p([[2.5, 1.62], [3.3, 1.66], [3.75, 1.15], [3.35, 0.7], [2.65, 0.9]]) },
    ], M.hull, { radius: 0.05, steps: 2 });
    // Taupe armour on the top, in three pieces, and the dark joint around it.
    const py = curve([[5.6, 0.9], [4, 1.34], [2.5, 1.84], [1.3, 1.96], [-0.4, 1.97], [-2, 1.64]]);
    const tilt = (x, z) => py(z) + (Math.abs(x) - 3.6) * 0.06;
    const cover = (points, h, m) => plate(points, s, (x, z) => tilt(x, z) + h, (x, z) => tilt(x, z) - 0.12, m, { cell: 0.9, round: 0.04 });
    cover([[4.3, 2.15], [2.15, 4.55], [1.15, 4.6], [-0.35, 3.8], [-1.35, 2.5], [-0.2, 1.9], [3.6, 1.9]], 0.05, M.black);
    cover([[4.2, 2.2], [3.3, 3.15], [0.5, 3.1], [-0.35, 2.9], [-1.2, 2.45], [-0.15, 1.95], [3.5, 1.95]], 0.17, M.taupe);
    cover([[3.2, 3.25], [2.1, 4.42], [1.2, 4.48], [-0.3, 3.7], [-0.75, 3.0], [0.45, 3.22]], 0.12, M.taupe);
    cover([[2.95, 2.62], [1.85, 2.62], [1.85, 3.1], [2.95, 3.1]], 0.21, M.taupe);
    cover([[1.6, 2.6], [0.0, 2.62], [-0.75, 2.75], [-0.1, 3.0], [1.6, 3.02]], 0.21, M.taupe);
    for (let k = 0; k < 4; k++) cover([[1.0 - k * 0.22, 2.68], [0.94 - k * 0.22, 2.68], [0.7 - k * 0.22, 2.92], [0.76 - k * 0.22, 2.92]], 0.23, M.gear);
    cover([[3.5, 2.3], [0.1, 2.3], [0.1, 2.4], [3.5, 2.4]], 0.2, M.black);
    for (let k = 0; k < 3; k++) cover([[2.3 - k * 0.45, 3.65], [1.95 - k * 0.45, 3.65], [1.95 - k * 0.45, 3.72], [2.3 - k * 0.45, 3.72]], 0.14, M.white);
    lathe([[0.17, 0], [0.17, 0.04], [0.12, 0.06], [0, 0.04]], 3.85 * s, tilt(3.85, 1.2) + 0.11, 1.2, M.gear, 'y', { segments: 24 });
    bar([2.9 * s, 1.02, 5.25], [3.15 * s, 1.14, 4.75], 0.16, 0.05, M.yellow);
    bar([4.92 * s, 1.92, 2.6], [5.03 * s, 1.92, 2.1], 0.06, 0.06, M.lamp);
    for (let k = 0; k < 12; k++) bar([4.92 * s, 1.55 + k * 0.004, 0.9 - k * 0.12], [4.9 * s, 1.63 + k * 0.004, 0.84 - k * 0.12], 0.03, 0.04, M.white);
    // Slanted engine: local X runs along the slant, from outboard-up to inboard-down.
    const e = group(`Engine${side(s)}`, 4.5 * s, 0.62, 0);
    e.rotation.z = 0.6 * s;
    const P = { parent: e };
    loft([
      { z: 2.1, p: [[-0.72, -0.3], [0.72, -0.3], [0.8, 0.28], [-0.8, 0.28]] },
      { z: 1.5, p: [[-0.86, -0.36], [0.86, -0.36], [0.92, 0.36], [-0.92, 0.36]] },
      { z: -0.9, p: [[-0.86, -0.36], [0.86, -0.36], [0.92, 0.36], [-0.92, 0.36]] },
      { z: -1.7, p: [[-0.7, -0.28], [0.7, -0.28], [0.74, 0.3], [-0.74, 0.3]] },
    ], M.hull, { ...P, radius: 0.08 });
    box(1.2, 0.3, 0.08, 0, 0.05, 2.1, M.black, P);
    for (let k = 0; k < 16; k++) box(0.03, 0.28, 0.08, -0.56 + k * 0.075, 0.05, 2.14, M.taupe, P);
    for (const x of [-0.72, 0.72]) box(0.18, 0.4, 0.34, x, 0.04, 2.05, M.gear, { ...P, bevel: 0.05 });
    shell([[-0.6, 1.1], [0.6, 1.1], [0.6, -0.5], [-0.6, -0.5]], -0.3, -0.42, M.taupe, { ...P, round: 0.04 });
    for (let k = 0; k < 5; k++) box(0.9, 0.03, 0.05, 0, -0.43, 0.8 - k * 0.12, M.black, P);
    box(1.3, 0.46, 0.7, 0, 0, -1.9, M.gear, { ...P, bevel: 0.08 });
    box(1.05, 0.26, 0.06, 0, 0, -2.26, M.glow, P);
    for (let k = 0; k < 15; k++) box(0.025, 0.3, 0.16, -0.5 + k * 0.071, 0, -2.28, M.steel, P);
    for (const x of [-0.66, 0.66]) { box(0.2, 0.32, 0.75, x, 0, -2.25, M.grey, { ...P, bevel: 0.05 }); box(0.12, 0.2, 0.05, x, 0, -2.64, M.glow, P); }
    // Pale lip above the engine and vents.
    slab([[1.1, 1.0], [0.7, 0.86], [-2.0, 0.9], [-1.5, 1.08]], 2.6 * s, 4.3 * s, M.pale, { bevel: 0.03 });
  });

  // MARK: Guns: receiver, twin barrels, rails; local Z forward.
  const gun = (parent, x, y, z, s) => {
    const P = { parent };
    box(0.22, 0.26, 0.9, x, y, z - 0.2, M.gear, { ...P, bevel: 0.05 });
    box(0.28, 0.1, 0.5, x, y + 0.1, z - 0.25, M.steel, { ...P, bevel: 0.03 });
    lathe([[0.15, -0.09], [0.15, 0.09]].map(([r, h]) => [r, h]), x + 0.12 * s, y, z - 0.45, M.gear, 'x', { ...P, segments: 16 });
    box(0.1, 0.12, 0.3, x, y - 0.12, z - 0.72, M.taupe, P);
    lathe([[0, 0], [0.09, 0], [0.09, 0.4], [0.06, 0.45], [0.06, 1.1], [0.08, 1.14], [0.08, 1.3], [0, 1.3]], x, y + 0.03, z + 0.2, M.steel, 'z', { ...P, segments: 12 });
    cylinder(0.035, 0.9, x, y - 0.1, z + 0.6, M.gear, 'z', { ...P, segments: 8 });
    for (const dz of [0.35, 0.65]) lathe([[0.1, 0], [0.11, 0.02], [0.11, 0.08], [0.1, 0.1]], x, y + 0.03, z + dz, M.taupe, 'z', { ...P, segments: 12 });
  };
  both((s) => {
    cylinder(0.12, 0.4, 5.15 * s, 1.42, 1.85, M.gear, 'x', { segments: 14 });
    gun(root, 5.42 * s, 1.36, 2.2, s);
  });

  /** White and steel cylinders of a wing tip, along direction dz/dx. */
  const tipLamps = (parent, x, y, z, slope) => {
    for (const dy of [-0.07, 0.07]) {
      const a = [x, y + dy, z], at = (t) => [x + t * slope, y + dy, z - t];
      bar(a, at(1.35), 0.1, 0.1, M.steel, { parent });
      for (let k = 0; k < 3; k++) bar(at(0.08 + k * 0.42), at(0.4 + k * 0.42), 0.13, 0.13, M.lamp, { parent });
    }
  };

  // MARK: Upper wings, with yellow bands, slot and rear flap.
  both((s) => {
    const O = [4.35, 2.02, 0.2], g = group(`WingUpper${side(s)}`, O[0] * s, O[1], O[2]);
    g.rotation.z = 0.23 * s;
    const c = 1 / Math.cos(0.23), at = (points) => points.map(([z, x]) => [(x - O[0]) * c * s, z - O[2]]);
    const P = { parent: g };
    const th = (x) => lerp(0.17, 0.06, clamp(Math.abs(x) / 10));
    // Thinner toward both edges: distance to the leading edge line.
    const le = (x) => 1.25 - O[2] - Math.abs(x) * 1.155;
    const wing = (points, a, b, m, options = {}) => shell(at(points), a, b, m, { ...P, cell: 1.1, round: 0.03, ...options });
    const upper = (h) => (x, z) => th(x) * (0.45 + 0.55 * clamp((le(x) - z) / 0.7)) + h;
    const lower = (h) => (x, z) => -th(x) * (0.45 + 0.55 * clamp((le(x) - z) / 0.7)) - h;
    wing([[1.3, 4.35], [-9.55, 13.45], [-9.95, 13.95], [-11.5, 14.15], [-9, 12], [-5.9, 9.05], [-3.6, 6.85], [-1.5, 4.7], [-1.0, 4.2]], upper(0), lower(0), M.hull);
    wing([[-1.7, 4.75], [-5.8, 8.7], [-6.9, 8.75], [-6.5, 8.2], [-3.2, 5.1], [-2.5, 4.75]], 0.02, -0.12, M.pale);
    wing([[-1.9, 5.05], [-5.7, 8.72], [-5.8, 8.6], [-2.1, 4.95]], 0.06, -0.02, M.black, { round: 0 });
    // Pale strip near the rear edge, dark bevel in front.
    wing([[-3.2, 6.7], [-9.0, 12.2], [-11.0, 13.95], [-10.6, 13.7], [-8.6, 12.05], [-2.9, 6.65]], upper(0.02), 0, M.pale, { round: 0.02 });
    wing([[1.1, 4.45], [-9.4, 13.28], [-9.75, 13.2], [-0.1, 4.85]], upper(0.015), 0, M.deep, { round: 0.02 });
    for (const [za, zb] of [[-1.35, -2.65], [-2.85, -3.75], [-3.95, -5.55]].map(([a, b]) => [a, b])) {
      const xa = 4.35 + (1.3 - za) * 0.838, xb = 4.35 + (1.3 - zb) * 0.838;
      const band = [[za - 0.05, xa], [zb, xb], [zb - 1.05, xb + 0.02], [za - 1.3, xa + 0.18]];
      wing(band, upper(0.03), 0, M.yellow, { round: 0.015 });
      wing([[za - 0.05, xa], [zb, xb], [zb - 0.55, xb], [za - 0.6, xa]], 0, lower(0.03), M.yellow, { round: 0.015 });
      wing([[(za + zb) / 2 - 0.1, (xa + xb) / 2 - 0.12], [(za + zb) / 2 - 0.55, (xa + xb) / 2 + 0.26], [(za + zb) / 2 - 0.72, (xa + xb) / 2 + 0.24], [(za + zb) / 2 - 0.26, (xa + xb) / 2 - 0.16]], upper(0.045), 0, M.white, { round: 0 });
      bar([(xb - O[0]) * c * s, 0.17, zb + 0.05 - O[2]], [(xb - O[0] + 0.05) * c * s, 0.17, zb - 1.7 - O[2]], 0.05, 0.12, M.gear, P);
    }
    for (const [z, x] of [[-0.6, 5.6], [-6.2, 10.25], [-8.0, 11.8]]) wing([[z, x], [z - 0.7, x + 0.6], [z - 0.76, x + 0.56], [z - 0.06, x - 0.04]], upper(0.04), 0, M.white, { round: 0 });
    for (let k = 0; k < 4; k++) wing([[-6.0 - k * 0.6, 9.85 + k * 0.56], [-6.35 - k * 0.6, 10.18 + k * 0.56], [-6.6 - k * 0.6, 10.12 + k * 0.56], [-6.25 - k * 0.6, 9.8 + k * 0.56]], upper(0.035), 0, M.deep, { round: 0 });
    slab([[-2.4 - O[2], -0.05], [-3.0 - O[2], -0.32], [-3.9 - O[2], -0.3], [-4.6 - O[2], -0.05]], 1.6 * s, 2.0 * s, M.taupe, { ...P, bevel: 0.04 });
    bar([(12.95 - O[0]) * c * s, 0.05, -8.95 - O[2]], [(13.4 - O[0]) * c * s, 0.05, -9.5 - O[2]], 0.1, 0.12, M.navRed, P);
    tipLamps(g, (14.02 - O[0]) * c * s, 0.02, -9.95 - O[2], 0.14 * s);
    box(0.5, 0.36, 1.3, 0.1 * s, 0, 0.1, M.gear, { ...P, bevel: 0.08 });
  });

  // MARK: Lower wings, with their two octagonal lift covers and the gun on its fairing.
  both((s) => {
    const O = [2.2, -1.02, -1.0], g = group(`WingLower${side(s)}`, O[0] * s, O[1], O[2]);
    g.rotation.z = -0.055 * s;
    const P = { parent: g };
    const at = (points) => points.map(([z, x]) => [(x - O[0]) * s, z - O[2]]);
    const wing = (points, a, b, m, options = {}) => shell(at(points), a, b, m, { ...P, cell: 1.3, round: 0.04, ...options });
    wing([[-0.65, 2.2], [-0.05, 4.05], [-1.35, 5.4], [-5.2, 8.0], [-6.9, 9.4], [-7.6, 9.38], [-8.95, 9.05], [-3.8, 4.8], [-3.2, 4.7], [-1.6, 3.0], [-1.6, 2.2]], (x) => 0.17 - Math.abs(x) * 0.008, (x) => -0.17 + Math.abs(x) * 0.008, M.hull, { round: 0.09 });
    const oct = (z, x, a, b) => { const u = [0.77, -0.64], v = [0.64, 0.77]; return [[-1, -0.45], [-0.6, -1], [0.6, -1], [1, -0.45], [1, 0.45], [0.6, 1], [-0.6, 1], [-1, 0.45]].map(([p, q]) => [z - p * a * u[0] + q * b * v[0], x - p * a * u[1] + q * b * v[1]]); };
    for (const [z, x, a, b] of [[-1.35, 4.15, 0.95, 0.68], [-6.9, 8.25, 1.02, 0.66]]) for (const e of [1, -1]) {
      const h = (k) => (e > 0 ? [k, 0] : [0, -k]);
      wing(oct(z, x, a, b), ...h(0.185), M.black, { round: 0.01 });
      wing(oct(z, x, a - 0.06, b - 0.06), ...h(0.205), M.taupe, { round: 0.02 });
      lathe([[0.36, 0], [0.38, 0.02 * e], [0.42, 0.02 * e], [0.44, 0]], (x - O[0]) * s, 0.2 * e, z - O[2], M.gear, 'y', { ...P, segments: 28 });
      box(0.5, 0.02, 0.06, (x - O[0]) * s, 0.21 * e, z - O[2], M.gear, P);
    }
    wing([[-2.6, 5.3], [-5.6, 7.75], [-6.0, 7.35], [-3.2, 5.05]], 0.19, 0, M.deep);
    wing([[-2.5, 5.5], [-5.2, 7.75], [-5.7, 7.3], [-3.3, 5.1]], 0, -0.19, M.pale);
    for (const e of [1, -1]) wing([[-4.3, 5.4], [-6.0, 6.8], [-6.06, 6.74], [-4.36, 5.34]], e > 0 ? 0.2 : 0, e > 0 ? 0 : -0.2, M.black, { round: 0 });
    for (const x of [5.25, 6.1]) bar([(x - O[0]) * s, 0.18, -1.75 - (x - 5.4) * 1.45 - O[2]], [(x - O[0]) * s, 0.18, -2.6 - (x - 5.4) * 1.45 - O[2]], 0.05, 0.08, M.gear, P);
    for (let k = 0; k < 3; k++) wing([[-1.7 - k * 0.22, 5.2 + k * 0.15], [-2.0 - k * 0.22, 5.2 + k * 0.15], [-2.0 - k * 0.22, 5.28 + k * 0.15], [-1.7 - k * 0.22, 5.28 + k * 0.15]], 0.19, 0, M.white, { round: 0 });
    bar([(9.42 - O[0]) * s, 0, -6.55 - O[2]], [(9.46 - O[0]) * s, 0, -7.1 - O[2]], 0.1, 0.12, M.navRed, P);
    tipLamps(g, (9.44 - O[0]) * s, 0, -7.4 - O[2], -0.2 * s);
    // Fairing and gun; the gun has its own node so that it still points forward when the wing sweeps.
    slab([[-2.5 - O[2], -0.1], [-3.0 - O[2], -0.66], [-4.7 - O[2], -0.6], [-5.6 - O[2], -0.1]], (5.35 - O[0]) * s, (5.75 - O[0]) * s, M.hull, { ...P, bevel: 0.05 });
    for (const dz of [0, 0.28]) bar([(5.78 - O[0]) * s, -0.52, -4.1 - dz - O[2]], [(5.78 - O[0]) * s, -0.3, -4.3 - dz - O[2]], 0.03, 0.14, M.yellow, P);
    const u = group(`Gun${side(s)}`, (5.1 - O[0]) * s, -0.17, -2.9 - O[2], g);
    lathe([[0.32, 0], [0.32, -0.08], [0.24, -0.16], [0.12, -0.2], [0.12, -0.6], [0, -0.6]], 0, 0, 0, M.gear, 'y', { parent: u, segments: 24 });
    gun(u, 0, -0.8, 0.35, s);
  });

  // MARK: Hatch: the middle of the port wedge with the flank above it, lined inside.
  {
    const O = [1.45, D.y, D.z0], ramp = group('Ramp', ...O);
    cheek([8.1, 7.6, 7, 6.5, 6.1], 1, ramp, O);
    cheekTrim(1, [[8.08, 6.12]], ramp, O);
    flank(1, [[8.1, -0.14], [6.1, -0.1], [6.1, -0.5], [8.1, -0.52]], 0.14, M.pale, { parent: ramp, at: O });
    for (const y of [-0.24, -0.38]) bar([flankX(7.9, y) + 0.15 - O[0], y - O[1], -0.2], [flankX(6.4, y) + 0.15 - O[0], y - O[1], -1.7], 0.05, 0.03, M.gear, { parent: ramp });
    // Round plug filling the opening, following the lean of the flank.
    const n = 32, ring = (r, h) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, z = D.z + Math.cos(a) * r, y = D.y + Math.sin(a) * r; return [flankX(z, y) + h - O[0], y - O[1], z - O[2]]; });
    const tris = [], rings = [ring(0.8, 0.02), ring(0.8, -0.14), ring(0.62, -0.2)];
    for (let k = 1; k < 3; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(tris, rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i]); }
    const mid = (h) => [flankX(D.z, D.y) + h - O[0], 0, D.z - O[2]];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; tris.push([mid(-0.2), rings[2][i], rings[2][j]], [mid(0.02), rings[0][j], rings[0][i]]); }
    M.deep.side = THREE.DoubleSide;
    soup(tris, M.deep, 'HatchPlug', ramp, 25);
    box(0.05, 0.12, 0.7, mid(-0.24)[0], 0, D.z - O[2], M.grey, { parent: ramp, bevel: 0.02 });
    for (const y of [-0.4, 0.4]) box(0.12, 0.14, 0.2, -0.08, y, -0.12, M.steel, { parent: ramp, bevel: 0.03 });
  }

  // MARK: Landing gear; feet at y = −3.5.
  for (const [n, x, z, top] of [['RF', 0.85, 5.0, -1.75], ['LF', -0.85, 5.0, -1.75], ['RB', 1.45, -3.8, -1.75], ['LB', -1.45, -3.8, -1.75]]) {
    const g = group(`Gear_${n}`, x, top, z), P = { parent: g };
    g.rotation.x = -Math.PI / 2;
    cylinder(0.12, 0.8, 0, -0.4, 0, M.gear, 'y', { ...P, segments: 16 });
    cylinder(0.08, 0.9, 0, -1.15, 0, M.steel, 'y', { ...P, segments: 14 });
    bar([0, -0.2, -0.36], [0, -1.0, -0.1], 0.08, 0.1, M.gear, P);
    bar([0, -0.8, 0.13], [0, -1.35, 0.13], 0.05, 0.05, M.steel, P);
    for (const e of [-1, 1]) box(0.14, 0.1, 0.8, 0.13 * e, -1.7, 0.02, M.black, { ...P, bevel: 0.03 });
    box(0.34, 0.12, 0.42, 0, -1.6, 0, M.gear, { ...P, bevel: 0.04 });
    cylinder(0.06, 0.4, 0, -1.52, 0, M.steel, 'x', { ...P, segments: 10 });
  }

  return bake(THREE, root, {
    moving: ['Ramp', 'Gear_RF', 'Gear_LF', 'Gear_RB', 'Gear_LB', 'WingUpperL', 'WingUpperR', 'WingLowerL', 'WingLowerR', 'GunL', 'GunR'],
    share: { Gear_LF: 'Gear_RF', Gear_RB: 'Gear_RF', Gear_LB: 'Gear_RF' },
    keep: (x, y, z) => x > -1.1 && x < 1.9 && z > 5.9 && z < 8.2 && y > -1.5 && y < 0.8,
    noShadow: ['Glass', 'Lamp', 'Screen', 'NavRed'],
    maxEdge: 1.6,
    uv: (material, p, n) => {
      const [x, y, z] = n.map(Math.abs), k = 4;
      return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / k);
    },
  });
}
