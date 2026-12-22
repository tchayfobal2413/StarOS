// MISC Freelancer of the web app, modelled by hand from public views of the ship: every outline below
// was measured on them. No game asset, texture or logo is used; the inside is partly invented.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 38 × 23 × 8 m in flight.
// Named nodes for the app: "Ramp" (the stern door, hinged at its bottom edge: turning −X lowers it) and
// "Gear_*" (stored lying forward; +90° about X deploys them). The material "EngineGlow" lights up with
// engine power.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, clamp, curve } from '../asgard/detail.js';

const lerp = (a, b, t) => a + (b - a) * t;

/** Worn dark paint: soft pale clouds and scraped panel edges, drawn here and tileable. */
function wornTexture(THREE) {
  const n = 512, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#626262';
  g.fillRect(0, 0, n, n);
  const blob = (x, y, r, v, a) => {
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx + r < 0 || x + dx - r > n || y + dy + r < 0 || y + dy - r > n) continue;
      const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      q.addColorStop(0, `rgba(${v},${v},${v},${a})`);
      q.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = q;
      g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  };
  for (let i = 0; i < 420; i++) blob(rnd() * n, rnd() * n, 8 + rnd() ** 2 * 80, rnd() < 0.55 ? 38 : 165, 0.26);
  // Panels in uneven rows, each edge scraped to bare metal here and there.
  const rows = [0, 74, 128, 214, 262, 350, 420, n];
  for (let r = 1; r < rows.length; r++) {
    const xs = [];
    for (let x = rnd() * 60; x < n; x += 90 + rnd() * 190) xs.push(x);
    const line = (x0, y0, x1, y1) => {
      g.strokeStyle = 'rgba(190,190,190,0.5)';
      g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      const d = Math.hypot(x1 - x0, y1 - y0);
      for (let k = 0; k < d / 4; k++) { const t = rnd(), e = Math.sin(t * 9 + x0) > 0.1 ? 1 : 0.25; blob(lerp(x0, x1, t) + rnd() * 10 - 5, lerp(y0, y1, t) + rnd() * 10 - 5, 3 + rnd() * 13 * e, 200, 0.24 * e); }
    };
    line(0, rows[r - 1] + 1, n, rows[r - 1] + 1);
    for (const x of xs) line(x, rows[r - 1], x, rows[r]);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildFreelancer(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1); // the scale is in the UVs, see bake below
  const worn = wornTexture(THREE);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.4, roughness: 0.48, ...extra });
  const M = {
    worn: mat('Worn', 0xd6d8d8, { map: worn, metalness: 0.5, roughness: 0.42 }),
    grey: mat('Grey', 0x5f6461, { map: panels }),
    pale: mat('Pale', 0x868b89, { map: panels }),
    dark: mat('Dark', 0x2f3233, { map: panels, metalness: 0.5 }),
    black: mat('Black', 0x111315, { roughness: 0.75 }),
    gear: mat('Gear', 0x474a4c, { metalness: 0.7, roughness: 0.42 }),
    steel: mat('Steel', 0xb4b7b8, { metalness: 0.85, roughness: 0.28 }),
    door: mat('Door', 0xb3b5b4, { map: panels, metalness: 0.3 }),
    orange: mat('Orange', 0xc98a22, { metalness: 0.1, roughness: 0.55 }),
    red: mat('Red', 0xd8421c, { metalness: 0.1, roughness: 0.55 }),
    white: mat('White', 0xdcdedd, { metalness: 0.1, roughness: 0.5 }),
    inside: mat('Inside', 0x9b9c98, { metalness: 0.2, roughness: 0.7, emissive: 0x24221e }),
    fabric: mat('Fabric', 0x2b2d2f, { metalness: 0, roughness: 0.9 }),
    glass: mat('Glass', 0x1c2528, { metalness: 0.4, roughness: 0.04, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
    roofGlass: mat('RoofGlass', 0x0d1214, { metalness: 0.7, roughness: 0.06 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xfff2dc, emissiveIntensity: 1.6 }),
    blue: mat('BlueLamp', 0x4f8cff, { emissive: 0x2a62ff, emissiveIntensity: 1.8 }),
    screen: mat('Screen', 0x8fd8ff, { emissive: 0x2a8fd0, emissiveIntensity: 1.0 }),
    glow: mat('EngineGlow', 0xa6d0ff, { emissive: 0x4a96ff, emissiveIntensity: 1.6 }),
  };

  const root = new THREE.Group();
  root.name = 'MISCFreelancer';
  const kit = detailKit(THREE, root);
  const { soup, shell, loft, prism, slab, box, cylinder, bar, group } = kit;
  /** Lathe whose surface always faces outward, whichever way the profile is listed. */
  const lathe = (profile, ...rest) => {
    let sum = 0;
    for (let i = 1; i < profile.length; i++) sum += (profile[i][0] + profile[i - 1][0]) * (profile[i][1] - profile[i - 1][1]);
    return kit.lathe(sum < 0 ? [...profile].reverse() : profile, ...rest);
  };
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'L' : 'R');
  const flip = (points, s) => points.map(([z, x]) => [x * s, z]);
  const quad = (tris, a, b, c, d) => tris.push([a, b, c], [a, c, d]);
  /** Surface over a grid of points P(i, j). */
  const grid = (P, ni, nj, m, name, { skip, turn, crease = 32, parent = root } = {}) => {
    const tris = [];
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
      if (skip && skip(i, j)) continue;
      const q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)];
      quad(tris, ...(turn ? q.reverse() : q));
    }
    return soup(tris, m, name, parent, crease);
  };

  // MARK: Hull: a rounded tube; angle q runs from the bottom (0) by port (90°) to the top (180°).
  const JOIN = 13, N = 2.25, CY = 0.2;
  const H = {
    w: curve([[13, 2.5], [11, 2.72], [9, 3.0], [7.2, 3.42], [5.9, 3.82], [4.3, 3.98], [2.5, 3.8], [0.6, 3.46], [-1, 3.42], [-9, 3.5], [-12, 3.6], [-17.4, 3.82]]),
    t: curve([[13, 3.45], [11, 3.5], [8.8, 3.35], [7.4, 2.98], [5, 2.95], [1.5, 2.92], [0, 3.02], [-5, 3.1], [-17.4, 3.1]]),
    b: curve([[13, -2.1], [11, -2.4], [8, -3.0], [4, -3.25], [0, -3.05], [-17.4, -2.95]]),
  };
  const sgnPow = (v, p) => Math.sign(v) * Math.abs(v) ** p;
  const sternZ = (y) => -16.4 - 0.25 * (y + 2.95);
  const hull = (z, q, h = 0) => {
    const s = sgnPow(Math.sin(q), 2 / N), c = -sgnPow(Math.cos(q), 2 / N);
    const y = CY + c * (c > 0 ? H.t(z) - CY : CY - H.b(z)) + h * c, x = s * (H.w(z) + h);
    return [x, y, z < -12 ? -12 + (z + 12) * ((sternZ(y) + 12) / -5.4) : z];
  };
  const rad = Math.PI / 180;
  const hz = [13, 12, 11, 10, 9, 8, 7.2, 6.4, 5.5, 4.3, 3.2, 2, 1, 0, -2, -5, -8, -12, -15, -17.4];
  grid((i, j) => hull(hz[i], (j / 64) * 2 * Math.PI), hz.length - 1, 64, M.worn, 'Hull', { turn: true });
  /** Raised plate following the hull, from z0 back to z1 and between two angles in degrees (numbers or functions of z). */
  const wrap = (z0, z1, q0, q1, h, m, { parent = root, nz, nq = 6 } = {}) => {
    const n = nz ?? Math.max(1, Math.ceil((z0 - z1) / 1.2)), f = (q, z) => (typeof q === 'function' ? q(z) : q) * rad;
    const P = (i, j, k = h) => { const z = lerp(z0, z1, i / n); return hull(z, lerp(f(q0, z), f(q1, z), j / nq), k); };
    grid((i, j) => P(clamp(i - 1, 0, n), clamp(j - 1, 0, nq), i === 0 || j === 0 || i === n + 2 || j === nq + 2 ? -0.03 : h), n + 2, nq + 2, m, 'Plate', { parent, turn: true });
  };
  /** Same plate on both flanks; angles given for port. */
  const wraps = (z0, z1, q0, q1, h, m, o) => { wrap(z0, z1, q0, q1, h, m, o); const g = (q) => (typeof q === 'function' ? (z) => -q(z) : -q); wrap(z0, z1, g(q1), g(q0), h, m, o); };

  // Nose: horizontal slices, each a blunt half-oval reaching forward by L(y).
  const reach = curve([[-2.1, 0], [-2.04, 1.4], [-1.9, 2.9], [-1.5, 5.0], [-0.9, 5.85], [0, 6.0], [0.5, 5.98], [1.45, 5.75], [1.8, 5.5], [2.2, 5.0], [2.6, 4.25], [2.96, 3.15], [3.25, 1.75], [3.4, 0.8], [3.45, 0]]);
  const width13 = (y) => { const h = y > CY ? 3.45 - CY : CY + 2.1; return 2.5 * Math.max(0, 1 - Math.abs((y - CY) / h) ** N) ** (1 / N); };
  const nose = (y, t, h = 0) => {
    const r = (y - CY) / 3, s = sgnPow(Math.sin(t), 2 / 2.7), c = Math.max(0, Math.cos(t)) ** (2 / 2.7);
    return [s * (width13(y) + h), y + h * r, JOIN + c * (reach(y) + h)];
  };
  const V = [-2.1, -2.06, -1.98, -1.85, -1.65, -1.4, -1.1, -0.75, -0.4, -0.08, 0.4, 0.52, 0.8, 1.15, 1.46, 1.58, 1.8, 2.05, 2.3, 2.55, 2.8, 3.0, 3.16, 3.29, 3.38, 3.43, 3.45];
  const T = 48, tt = (j) => (j / T - 0.5) * Math.PI;
  const [w0, w1] = [11, 14]; // rows of the windshield
  const [t0, t1] = [5, T - 5]; // its ends, on the flanks
  const isGlass = (i, j) => i >= w0 && i < w1 && j >= t0 && j < t1;
  grid((i, j) => nose(V[i], tt(j)), V.length - 1, T, M.worn, 'Nose', { skip: isGlass });
  grid((i, j) => nose(V[w0 + i], tt(t0 + j), -0.03), w1 - w0, t1 - t0, M.glass, 'Windshield');
  /** Band of the nose between two heights (functions of the turn t allowed) and two turns. */
  const band = (y0, y1, a, b, h, m, n = 24) => {
    const f = (v, t) => (typeof v === 'function' ? v(t) : v);
    const P = (i, j) => { const e = i === 0 || i === 3 || j === 0 || j === n + 2, t = lerp(a, b, clamp(j - 1, 0, n) / n); return nose(i < 2 ? f(y0, t) : f(y1, t), t, e ? -0.04 : h); };
    grid(P, 3, n + 2, m, 'Band');
  };
  const E = Math.PI * 0.42;
  band(-0.12, 0.46, -E, E, 0.05, M.grey, 32); // grey sill
  band(1.46, 1.6, -E, E, 0.05, M.pale, 32);
  both((s) => {
    const ab = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    // Slanted white post, then the side pane narrowing to the rear.
    const post = [0.52, 1.5].map((y, i) => nose(y, s * (0.8 + i * 0.12), 0.03));
    bar(post[0], post[1], 0.12, 0.22, M.white);
    band((t) => 0.4, (t) => lerp(0.46, 1.52, clamp((Math.abs(t) - 1.0) / 0.32)), ...ab(1.0, E), 0.04, M.grey, 10);
    band(0.4, 1.56, ...ab(E - 0.005, E + 0.03), 0.05, M.white, 2);
    band(-0.34, -0.26, ...ab(0.25, 1.25), 0.02, M.black, 12);
    band(-0.62, -0.3, ...ab(0.42, 0.52), 0.03, M.steel, 3);
    // Slanted lamps low on the bow.
    band((t) => -1.18 + 0.5 * (Math.abs(t) - 0.62), (t) => -0.98 + 0.9 * (Math.abs(t) - 0.62), ...ab(0.62, 0.98), 0.03, M.lamp, 8);
    band(-1.6, -1.35, ...ab(0.5, 0.75), 0.03, M.grey, 4);
    wraps(12.6, 12.1, 112, 114.5, 0.05, M.blue, { nq: 1 });
    // Pale seam of the shoulder, climbing from the door to the turret.
    wraps(11.8, 5.6, (z) => 74 + (11.8 - z) * 11, (z) => 76 + (11.8 - z) * 11, 0.025, M.pale, { nq: 1, nz: 12 });
  });
  band(-1.55, -1.15, -0.16, 0.16, 0.02, M.dark, 4);
  // Cockpit seen through the windshield.
  {
    box(4.0, 0.1, 4.6, 0, 0.12, 15.9, M.dark);
    box(4.1, 2.3, 0.1, 0, 1.0, 14.6, M.inside);
    box(1.0, 1.7, 0.08, 0, 0.9, 14.7, M.black, { bevel: 0.03 });
    box(0.6, 0.9, 0.05, 0, 0.8, 14.76, M.gear);
    both((s) => {
      box(1.0, 0.7, 0.06, 1.4 * s, 1.15, 14.7, M.gear, { bevel: 0.03 });
      box(0.84, 0.54, 0.05, 1.4 * s, 1.15, 14.74, M.white);
      box(0.6, 0.14, 0.6, 0.95 * s, 0.38, 16.2, M.fabric, { bevel: 0.05 });
      box(0.58, 0.85, 0.16, 0.95 * s, 0.85, 15.85, M.fabric, { bevel: 0.05 });
      box(0.3, 0.22, 0.14, 0.95 * s, 1.38, 15.8, M.fabric, { bevel: 0.04 });
      box(0.5, 0.26, 0.05, 0.95 * s, 0.6, 17.3, M.screen, { turn: [0.5, 0, 0] });
    });
    box(2.6, 0.4, 0.5, 0, 0.36, 17.5, M.dark, { bevel: 0.08 });
    box(0.5, 0.36, 1.3, 0, 0.4, 16.6, M.gear, { bevel: 0.06 });
    box(2.0, 0.04, 0.16, 0, 2.05, 15.2, M.lamp);
  }
  /** Height of the upper surface over nose and hull. */
  const topY = (x, z) => {
    if (z > JOIN) {
      let a = 0.6, b = 3.45;
      for (let i = 0; i < 24; i++) {
        const y = (a + b) / 2, w = width13(y), l = reach(y), u = Math.abs(x) / Math.max(1e-6, w), v = (z - JOIN) / Math.max(1e-6, l);
        if (u ** 2.7 + v ** 2.7 < 1) a = y; else b = y;
      }
      return a;
    }
    return CY + (H.t(z) - CY) * Math.max(0, 1 - Math.abs(x / H.w(z)) ** N) ** (1 / N);
  };
  const lowY = (x, z) => CY - (CY - H.b(Math.min(z, 13))) * Math.max(0, 1 - Math.abs(x / H.w(Math.min(z, 13))) ** N) ** (1 / N);
  const mirror = (half) => [...half.map(([z, x]) => [x, z]), ...[...half].reverse().map(([z, x]) => [-x, z])];
  const over = (half, h, m, o = {}) => shell(mirror(half), (x, z) => topY(x, z) + h, (x, z) => topY(x, z) - 0.12, m, { cell: 0.6, round: 0.05, ...o });
  // Grey carapace with the oval roof window split by a bar.
  const oval = (r) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI; return [16.95 + Math.cos(a) * 1.05 * r, Math.sin(a) ** 0.85 * 1.3 * r]; });
  over([[18.25, 0.35], [17.9, 0.85], [16.8, 1.5], [15.2, 1.85], [13, 1.95], [10, 1.92], [8.9, 1.5]], 0.09, M.grey);
  over(oval(1.09), 0.12, M.pale, { cell: 0.35 });
  over(oval(1), 0.14, M.roofGlass, { cell: 0.35, round: 0.02 });
  for (const z of [17.75, 17.25, 16.75, 16.25]) box(0.12, 0.08, 0.56, 0, topY(0, z) + 0.14, z, M.pale, { turn: [Math.atan2(topY(0, z - 0.2) - topY(0, z + 0.2), 0.4), 0, 0] });
  for (const z of [14.4, 11.6]) over([[z, 1.6], [z - 0.06, 1.6]], 0.1, M.dark, { round: 0 });
  both((s) => {
    shell(flip([[13.2, 0.75], [13.2, 1.62], [10.0, 1.6], [10.0, 0.75]], s), (x, z) => topY(x, z) + 0.115, (x, z) => topY(x, z), M.grey, { cell: 0.8, round: 0.02 });
    shell(flip([[11.35, 0.9], [11.35, 1.5], [11.27, 1.5], [11.27, 0.9]], s), (x, z) => topY(x, z) + 0.13, (x, z) => topY(x, z), M.orange, { round: 0 });
    for (const x of [0.4]) box(0.24, 0.03, 0.07, x * s, topY(x, 10.1) + 0.11, 10.1, M.orange);
    // Dark sweep running down from the carapace along the flank.
    wraps(12.9, 9.0, (z) => 128 - (12.9 - z) * 1.2, (z) => 131 - (12.9 - z) * 1.2, 0.03, M.dark, { nq: 2 });
  });
  // Blue-lit louvres behind it, and the dark throat to the turret.
  over([[8.7, 1.42], [7.1, 1.3], [5.9, 0.5]], 0.0, M.black);
  for (let k = 0; k < 4; k++) {
    const z = 8.55 - k * 0.42;
    over([[z, 1.4 - k * 0.04], [z - 0.12, 1.4 - k * 0.04]], 0.05, M.blue, { round: 0 });
    over([[z - 0.14, 1.42 - k * 0.04], [z - 0.32, 1.42 - k * 0.04]], 0.1 - k * 0.01, M.dark, { round: 0.02 });
  }
  both((s) => {
    shell(flip([[8.8, 1.45], [8.6, 1.6], [6.0, 0.72], [5.9, 0.52], [7.1, 1.3]], s), (x, z) => topY(x, z) + 0.08, (x, z) => topY(x, z) - 0.1, M.pale, { cell: 0.6, round: 0.03 });
  });

  // Dorsal turret: wide ring, glazed cap, four clamps.
  {
    const y = 2.94, z = 3.95;
    lathe([[2.0, -0.2], [1.98, 0.04], [1.86, 0.12], [1.72, 0.14], [1.6, 0.3], [1.42, 0.34], [1.22, 0.33], [1.18, 0.22]], 0, y, z, M.grey, 'y', { segments: 56 });
    lathe([[1.6, 0.31], [1.56, 0.34], [1.5, 0.345]], 0, y, z, M.dark, 'y', { segments: 56 });
    lathe([[1.2, 0.24], [0.9, 0.36], [0.45, 0.42], [0, 0.44]], 0, y, z, M.glass, 'y', { segments: 40 });
    lathe([[1.19, 0.22], [1.14, 0.25], [1.1, 0.22]], 0, y, z, M.screen, 'y', { segments: 40 });
    lathe([[1.2, 0.0], [0, 0.0]], 0, y, z, M.dark, 'y', { segments: 32 });
    box(0.5, 0.22, 0.9, 0, y + 0.12, z, M.gear, { bevel: 0.05 });
    for (const a of [0, 90]) bar([Math.cos(a * rad) * 1.1, y + 0.28, z + Math.sin(a * rad) * 1.1], [-Math.cos(a * rad) * 1.1, y + 0.28, z - Math.sin(a * rad) * 1.1], 0.09, 0.08, M.pale);
    for (const a of [45, 135, 225, 315]) box(0.24, 0.12, 0.4, Math.sin(a * rad) * 1.66, y + 0.26, z + Math.cos(a * rad) * 1.66, M.gear, { turn: [0, a * rad, 0], bevel: 0.03 });
    box(0.7, 0.2, 0.6, 0, y + 0.08, z + 2.05, M.grey, { bevel: 0.05 });
    box(0.9, 0.2, 0.5, 0, y + 0.06, z - 2.0, M.grey, { bevel: 0.05 });
  }
  // Seam of the forward hull, dark walkway with its blue lamps, raised spine behind.
  wrap(1.25, 1.05, -180, 180, 0.035, M.pale, { nq: 64 });
  over([[1.75, 2.3], [0.0, 1.95], [-0.4, 1.7]], 0.05, M.dark);
  const spine = curve([[0.3, 3.35], [-0.1, 3.52], [-1.2, 3.64], [-4.4, 3.68], [-8, 3.5]]);
  loft([
    { z: -0.15, p: [[-1.95, 2.6], [1.95, 2.6], [1.75, 3.3], [-1.75, 3.3]] },
    { z: -0.5, p: [[-2.1, 2.3], [2.1, 2.3], [1.8, spine(-0.5)], [-1.8, spine(-0.5)]] },
    { z: -4.4, p: [[-2.2, 2.3], [2.2, 2.3], [1.85, spine(-4.4)], [-1.85, spine(-4.4)]] },
    { z: -8, p: [[-2.2, 2.3], [2.2, 2.3], [1.85, spine(-8)], [-1.85, spine(-8)]] },
  ], M.worn, { radius: 0.3, steps: 4 });
  prism([[-1.75, 2.7], [1.75, 2.7], [1.55, 3.22], [-1.55, 3.22]], -0.2, -0.05, M.black, { bevel: 0.04 });
  for (const x of [-1.1, -0.37, 0.37, 1.1]) { box(0.1, 0.4, 0.4, x, 3.0, 0.08, M.gear, { turn: [0.5, 0, 0], bevel: 0.02 }); box(0.12, 0.1, 0.12, x, 3.05, 0.3, M.blue); }
  both((s) => {
    box(0.36, 0.05, 0.3, 1.25 * s, spine(-1.1) + 0.02, -1.15, M.gear, { bevel: 0.02 });
    box(0.36, 0.05, 0.3, 1.25 * s, spine(-3.6) + 0.02, -3.6, M.gear, { bevel: 0.02 });
    bar([2.25 * s, 2.72, 0.2], [2.35 * s, 2.72, -4.6], 0.12, 0.1, M.pale);
    wraps(0.4, -3.8, 118, 120, 0.03, M.pale, { nq: 1 });
    wraps(0.6, 0.1, 96, 101, 0.04, M.gear, { nq: 1 });
  });

  // MARK: Port side door and its rails.
  {
    const q = (y) => 90 + Math.asin(clamp((y - CY) / 3.3, -1, 1)) / rad;
    wrap(9.75, 8.35, q(-1.85), q(0.75), 0.05, M.orange, { nq: 8 });
    wrap(9.67, 8.43, q(-1.77), q(0.67), 0.075, M.grey, { nq: 8 });
    for (const y of [-0.2, -0.95]) { wrap(11.5, 9.8, q(y - 0.14), q(y + 0.14), 0.05, M.grey, { nq: 1 }); wrap(11.56, 11.48, q(y - 0.15), q(y + 0.15), 0.06, M.orange, { nq: 1 }); wrap(9.98, 9.55, q(y - 0.07), q(y + 0.07), 0.13, M.gear, { nq: 1 }); }
  }

  // MARK: Ball thrusters set in the hull.
  const ball = (z, q) => {
    const p = hull(z, q * rad), o = hull(z, q * rad, 1), g = group('Ball', ...p);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...o.map((v, i) => v - p[i])).normalize());
    lathe([[0.54, -0.08], [0.53, 0.04], [0.46, 0.06], [0.42, 0.0]], 0, 0, 0, M.gear, 'y', { parent: g, segments: 28 });
    lathe([[0.42, 0], [0.39, 0.13], [0.3, 0.24], [0.2, 0.29], [0.18, 0.2], [0, 0.18]], 0, 0, 0, M.steel, 'y', { parent: g, segments: 28 });
  };
  for (const [z, q] of [[7.5, 131], [-15.9, 128], [12.4, 33], [6.6, 38], [-1.4, 37], [-14.0, 35]]) { ball(z, q); ball(z, -q); }

  // MARK: Belly: chin fairing, long grey strip, cargo lift cover.
  const under = (half, h, m, o = {}) => shell(mirror(half), (x, z) => lowY(x, z) + 0.12, (x, z) => lowY(x, z) - h, m, { cell: 0.7, round: 0.05, ...o });
  under([[16, 1.1], [15.6, 1.3], [13.2, 1.1], [12.2, 1.0]].map(([z, x]) => [Math.min(z, 13), x]).slice(2), 0.05, M.grey);
  loft([
    { z: 13.0, p: [[-1.35, -2.25], [1.35, -2.25], [1.7, -1.7], [-1.7, -1.7]] },
    { z: 12.4, p: [[-1.55, -2.85], [1.55, -2.85], [2.05, -1.8], [-2.05, -1.8]] },
    { z: 10.6, p: [[-1.6, -3.15], [1.6, -3.15], [2.15, -2.0], [-2.15, -2.0]] },
    { z: 8.0, p: [[-1.45, -3.25], [1.45, -3.25], [2.0, -2.4], [-2.0, -2.4]] },
    { z: 6.6, p: [[-1.0, -3.22], [1.0, -3.22], [1.4, -2.7], [-1.4, -2.7]] },
  ], M.grey, { radius: 0.25, steps: 3 });
  box(2.3, 0.4, 0.1, 0, -2.42, 12.98, M.black, { bevel: 0.04 });
  for (const x of [-0.55, 0.55]) box(0.24, 0.1, 0.06, x, -2.1, 13.05, M.lamp);
  shell([[-0.8, 12.0], [0.8, 12.0], [1.45, 10.8], [1.4, 8.4], [1.05, 7.7], [-1.05, 7.7], [-1.4, 8.4], [-1.45, 10.8]], -3.0, (x, z) => -3.24 - 0.05 * clamp((12 - z) / 2), M.pale, { round: 0.05, cell: 1 });
  under([[7.0, 1.35], [-16.2, 1.35]], 0.07, M.dark, { cell: 1.2 });
  both((s) => {
    shell(flip([[6.8, 1.35], [-16.2, 1.35], [-16.2, 1.7], [6.4, 1.7]], s), (x, z) => lowY(x, z) + 0.1, (x, z) => lowY(x, z) - 0.05, M.grey, { cell: 1.2, round: 0.03 });
    for (const [a, b] of [[-3.0, -4.4], [-7, -9.2], [-9.6, -12]]) wraps(a, b, 38, 50, 0.03, M.worn, { nq: 3 });
    for (const [z, q] of [[-4.8, 40], [-4.8, 47]]) wraps(z, z - 0.3, q, q + 4, 0.04, M.black, { nq: 1 });
  });
  loft([
    { z: 0.3, p: [[-0.8, -3.2], [0.8, -3.2], [0.95, -3.0], [-0.95, -3.0]] },
    { z: -0.3, p: [[-1.0, -3.45], [1.0, -3.45], [1.12, -3.0], [-1.12, -3.0]] },
    { z: -2.4, p: [[-1.02, -3.48], [1.02, -3.48], [1.12, -3.0], [-1.12, -3.0]] },
  ], M.pale, { radius: 0.1 });
  for (let k = 0; k < 3; k++) both((s) => bar([0, -3.35, 7.35 - k * 0.32], [1.0 * s, -3.33, 6.9 - k * 0.32], 0.05, 0.14, k % 2 ? M.white : M.black));
  for (let k = 0; k < 4; k++) both((s) => bar([0.5 * s, H.b(-15) - 0.08, -15.2 - k * 0.22], [0.0, H.b(-15) - 0.08, -15.45 - k * 0.22], 0.04, 0.1, M.pale));
  lathe([[0.42, -0.1], [0.4, -0.16], [0.34, -0.12], [0, -0.12]], 0, H.b(-13), -12.6, M.gear, 'y', { segments: 28 });
  for (const z of [4.2, 0.7]) for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) box(0.12, 0.02, 0.12, -0.3 + j * 0.12, H.b(z) - 0.085, z + i * 0.12, M.white);

  // MARK: Bridge over the hold, holding the two nacelle hubs.
  const arch = curve([[-4.35, 4.42], [-4.8, 4.7], [-5.6, 4.8], [-8, 4.52], [-10, 4.0], [-11.2, 3.62]]);
  shell([[-2.65, -4.35], [2.65, -4.35], [2.85, -4.9], [2.8, -9.9], [2.2, -10.9], [0.9, -11.25], [-0.9, -11.25], [-2.2, -10.9], [-2.8, -9.9], [-2.85, -4.9]], (x, z) => arch(z) - 0.035 * x * x, (x, z) => arch(z) - 0.035 * x * x - 0.2, M.grey, { cell: 0.7, round: 0.07 });
  for (const [a, b] of [[-0.95, -0.88], [0.88, 0.95]]) shell([[a, -4.45], [b, -4.45], [b, -10.9], [a, -10.9]], (x, z) => arch(z) + 0.0, (x, z) => arch(z) - 0.1, M.pale, { cell: 0.8, round: 0.01 });
  for (const z of [-6.2, -8.4]) shell([[-2.7, z], [2.7, z], [2.7, z - 0.06], [-2.7, z - 0.06]], (x) => arch(z) - 0.035 * x * x + 0.012, (x) => arch(z) - 0.3, M.dark, { cell: 0.7, round: 0 });
  box(1.0, 0.05, 0.08, 0, arch(-10.8) + 0.01, -10.7, M.pale);
  both((s) => {
    // Shoulder going down to the hub, wider at its foot; seen from the side it is waisted.
    const prof = [[2.62, 4.36, -4.45, -10.2], [3.02, 3.95, -4.55, -9.4], [3.35, 3.2, -4.75, -8.5], [3.72, 2.35, -4.75, -8.1], [4.0, 1.6, -4.45, -8.0], [4.1, 0.6, -4.0, -7.9]];
    const n = 8, bow = (k, i) => 0.05 * Math.sin((k / n) * Math.PI) * (i > 1 ? 1 : 0.3);
    for (const [d, turn] of [[0, s < 0], [-0.26, s > 0]]) grid((i, k) => { const p = prof[i]; return [(p[0] + d + bow(k, i)) * s, p[1] + d * 0.45, lerp(p[2], p[3], k / n)]; }, prof.length - 1, n, M.grey, 'Shoulder', { turn: !turn });
    for (const k of [2, 3]) for (let i = 1; i < prof.length; i++) bar([prof[i - 1][0] * s, prof[i - 1][1], prof[i - 1][k]].map((v, a) => (a ? v : v - 0.12 * s)), [prof[i][0] * s - 0.12 * s, prof[i][1], prof[i][k]], 0.3, 0.14, M.pale);
    box(0.3, 0.16, 0.3, 2.75 * s, 4.0, -4.7, M.blue, { bevel: 0.04 });
    const R = (list, m, seg = 48) => lathe(list.map(([r, h]) => [r, h * s]), 0, -0.05, -5.85, m, 'x', { segments: seg });
    R([[2.1, 3.2], [2.1, 3.95], [1.98, 4.1], [1.98, 4.3], [1.85, 4.38], [1.5, 4.4]], M.grey);
    R([[1.72, 4.36], [1.72, 4.46], [1.45, 4.48]], M.red);
    R([[1.5, 4.3], [1.45, 4.75], [1.3, 4.82], [1.3, 5.4]], M.steel);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; box(0.12, 0.2, 0.2, 4.2 * s, -0.05 + Math.sin(a) * 1.9, -5.85 + Math.cos(a) * 1.9, M.gear, { turn: [-a, 0, 0], bevel: 0.02 }); }
  });

  // MARK: Nacelles: broad rounded top, flanks closing to a narrow keel.
  both((s) => {
    const CX = 6.42, p = (list) => list.map(([x, y, r]) => [(CX + x) * s, y, r]);
    const N1 = {
      t: curve([[0.05, 1.12], [-2.4, 1.74], [-4.6, 2.18], [-6.6, 2.3], [-13.1, 2.25]]),
      w: curve([[0.05, 1.2], [-1.2, 1.38], [-3, 1.6], [-6, 1.65], [-13.1, 1.55]]),
      b: curve([[0.05, 0.3], [-1.0, -0.5], [-2.3, -1.15], [-3, -1.6], [-10.4, -1.6], [-12, -1.1], [-13.1, -0.35]]),
      k: curve([[0.05, 1.05], [-1.0, 0.95], [-2.3, 0.75], [-3, 0.68], [-10.4, 0.68], [-13.1, 0.95]]),
    };
    const zs = [0.05, -0.5, -1.2, -2.3, -3.2, -4.6, -6.6, -9, -10.4, -12, -13.1];
    // Dark lower body, then the worn hood over it.
    loft(zs.map((z) => { const t = N1.t(z), w = N1.w(z), b = N1.b(z), k = N1.k(z); return { z, p: p([[-k, b, 0.15], [k, b, 0.15], [w, Math.min(t - 0.65, 0.35), 0.35], [w - 0.02, t - 0.55, 0.3], [w - 0.55, t - 0.06, 0.4], [-w + 0.55, t - 0.06, 0.4], [-w + 0.02, t - 0.55, 0.3], [-w, Math.min(t - 0.65, 0.35), 0.35]]) }; }), M.grey, { radius: 0.3, steps: 3 });
    const hood = (f) => (x, z) => { const w = N1.w(z), u = Math.abs(Math.abs(x) - CX) / w; return N1.t(z) - 0.04 - 0.95 * Math.max(0, u - 0.42) ** 1.9 * 1.2 + f; };
    shell(flip([[0.12, CX - 1.12], [0.12, CX + 1.12], [-3, CX + 1.38], [-13.0, CX + 1.35], [-13.0, CX - 1.35], [-3, CX - 1.38]], s), hood(0.05), hood(-0.25), M.worn, { cell: 0.45, round: 0.04 });
    const lid = (z0, z1, w, h, m, o = {}) => shell(flip([[z0, CX - w], [z0, CX + w], [z1, CX + w], [z1, CX - w]], s), hood(h), hood(0), m, { cell: 0.6, round: 0.04, ...o });
    lid(-0.05, -3.1, 0.44, 0.07, M.worn);
    for (const x of [-0.17, 0.17]) shell(flip([[-2.65, CX + x - 0.1], [-2.65, CX + x + 0.1], [-3.0, CX + x + 0.1], [-3.0, CX + x - 0.1]], s), hood(0.09), hood(0), M.gear, { round: 0.03 });
    lid(-8.1, -13.15, 0.8, 0.2, M.grey, { round: 0.1 });
    for (const x of [-0.33, 0.33]) box(0.07, 0.04, 0.42, (CX + x) * s, N1.t(-11) + 0.17, -11.1, M.lamp);
    for (const x of [-0.85, 0.85]) bar([(CX + x) * s, hood(0.06)(CX + x, -8), -7.9], [(CX + x * 1.35) * s, hood(0.06)(CX + x * 1.35, -6.4), -6.3], 0.06, 0.04, M.pale);
    // Intake with its pale lip and slats.
    prism(p([[-1.0, 0.34], [1.0, 0.34], [1.05, 0.72], [0.62, 1.02], [-0.62, 1.02], [-1.05, 0.72]]).map(([x, y]) => [x, y]), 0.0, 0.1, M.black, { bevel: 0.02 });
    const lip = [[-1.1, 0.3], [1.1, 0.3], [1.16, 0.74], [0.68, 1.1], [-0.68, 1.1], [-1.16, 0.74]];
    for (let k = 0; k < 6; k++) { const a = lip[k], b = lip[(k + 1) % 6]; bar([(CX + a[0]) * s, a[1], 0.1], [(CX + b[0]) * s, b[1], 0.1], 0.12, 0.2, M.pale); }
    for (let k = 0; k < 4; k++) box(k > 2 ? 1.5 : 1.95, 0.05, 0.1, CX * s, 0.44 + k * 0.16, 0.12, M.gear, { turn: [0.4, 0, 0] });
    // Sloping chin: round thruster outboard, its twin hatch, lamp.
    for (const x of [-0.5, 0.5]) {
      const g = group('Chin', (CX + x) * s, -0.62, -1.18);
      g.rotation.x = 2.588;
      lathe([[0.4, -0.05], [0.4, 0.05], [0.33, 0.08], [0.3, 0.02]], 0, 0, 0, x > 0 ? M.white : M.gear, 'y', { parent: g, segments: 32 });
      lathe([[0.3, 0.02], [0.2, 0.05], [0.12, 0.05], [0, 0.07]], 0, 0, 0, x > 0 ? M.gear : M.dark, 'y', { parent: g, segments: 24 });
    }
    // Keel.
    loft([
      { z: -2.35, p: p([[-0.4, -1.9], [0.4, -1.9], [0.62, -1.2], [-0.62, -1.2]]) },
      { z: -2.75, p: p([[-0.52, -3.05], [0.52, -3.05], [0.68, -1.4], [-0.68, -1.4]]) },
      { z: -10.4, p: p([[-0.52, -3.05], [0.52, -3.05], [0.68, -1.4], [-0.68, -1.4]]) },
      { z: -11.9, p: p([[-0.42, -2.0], [0.42, -2.0], [0.62, -1.0], [-0.62, -1.0]]) },
    ], M.pale, { radius: 0.12 });
    box(0.5, 0.05, 7.0, CX * s, -3.06, -6.6, M.dark, { bevel: 0.02 });
    box(0.46, 0.2, 0.08, CX * s, -1.62, -2.42, M.lamp);
    bar([(CX + 0.71) * s, -1.52, -2.8], [(CX + 0.71) * s, -1.52, -10.4], 0.08, 0.1, M.dark);
    for (const z of [-4.0, -8.9]) { box(0.1, 0.16, 0.8, (CX + 0.68) * s, -1.7, z, M.gear, { bevel: 0.03 }); box(0.05, 0.05, 0.6, (CX + 0.7) * s, -1.88, z, M.orange); }
    box(0.8, 0.9, 1.7, CX * s, -0.75, -13.2, M.gear, { bevel: 0.1 });
    // Outboard capsule with its long vents.
    const X = CX + 1.62;
    lathe([[0.62, -0.1], [0.62, 0.05], [0.55, 0.1], [0.45, 0.1]].map(([r, h]) => [r, h * s]), X * s, 1.18, -7.6, M.pale, 'x', { segments: 36 });
    lathe([[0.45, 0.06], [0.3, 0.12], [0.16, 0.14], [0.14, 0.22], [0, 0.22]].map(([r, h]) => [r, h * s]), X * s, 1.18, -7.6, M.gear, 'x', { segments: 6 });
    box(0.14, 1.02, 2.6, (X + 0.0) * s, 1.18, -8.9, M.pale, { bevel: 0.05 });
    box(0.16, 0.84, 2.5, (X + 0.02) * s, 1.18, -8.95, M.dark, { bevel: 0.04 });
    box(0.18, 0.44, 0.86, (X + 0.04) * s, 1.18, -8.65, M.gear, { bevel: 0.05 });
    for (let k = 0; k < 6; k++) { const y = 0.88 + k * 0.12; bar([(X + 0.1) * s, y, -9.2], [(X + 0.1) * s, y, -10.1], 0.05, 0.06, M.gear); bar([(X + 0.1) * s, y, -10.1], [(X + 0.03) * s, 1.1 + k * 0.035, -11.3], 0.05, 0.05, M.gear); }
    bar([(X - 0.02) * s, 1.18, -11.2], [(X - 0.05) * s, 1.18, -13.0], 0.12, 0.24, M.gear);
    for (const z of [-1.4, -10.0]) box(0.08, 0.07, 0.42, (CX + N1.w(z) + 0.02) * s, 0.32, z, M.blue);
    bar([(CX + 1.45) * s, 0.2, -1.2], [(CX + 1.66) * s, 0.2, -12.8], 0.08, 0.06, M.pale);
    // Engine: banded drum, toothed nozzle, glowing rings.
    const D = { segments: 48 }, Z = (list, m) => lathe(list.map(([r, z]) => [r, -z]), CX * s, 0.98, 0, m, 'z', D);
    Z([[1.42, 12.8], [1.46, 13.2], [1.44, 14.2], [1.38, 14.6]], M.dark);
    Z([[1.44, 14.55], [1.47, 14.65], [1.46, 14.85], [1.4, 14.9]], M.steel);
    Z([[1.36, 14.85], [1.35, 15.4], [1.3, 15.45], [1.3, 15.55], [1.32, 15.6], [1.27, 16.1], [1.12, 16.45], [1.0, 16.5], [0.95, 16.2], [0.95, 15.9], [0, 15.9]], M.gear);
    Z([[1.33, 15.44], [1.36, 15.46], [1.35, 15.54], [1.3, 15.56]], M.steel);
    Z([[0.62, 15.95], [0.6, 16.0], [0.36, 16.0], [0.34, 15.95]], M.glow);
    Z([[0.88, 15.95], [0.86, 16.02], [0.8, 16.02], [0.78, 15.95]], M.steel);
    Z([[0.3, 15.9], [0.28, 16.12], [0.12, 16.16], [0, 16.16]], M.steel);
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; box(0.09, 0.12, 0.42, (CX + Math.sin(a) * 1.05) * s, 0.98 + Math.cos(a) * 1.05, -16.62, M.black, { turn: [0, 0, -a * s] }); }
    for (let k = 0; k < 4; k++) { const a = (k / 4 + 0.125) * Math.PI * 2; box(0.4, 0.1, 0.06, (CX + Math.sin(a) * 1.55) * s, 0.98 + Math.cos(a) * 1.55, -13.14, M.red, { turn: [0, 0, -a * s] }); }
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; box(0.3, 0.05, 0.7, (CX + Math.sin(a) * 1.34) * s, 0.98 + Math.cos(a) * 1.34, -15.02, M.steel, { turn: [0, 0, -a * s] }); }
    bar([(CX - 0.7) * s, 2.24, -13.2], [(CX - 0.7) * s, 2.24, -14.0], 0.07, 0.07, M.steel);
    bar([(CX - 0.7) * s, 2.24, -14.0], [(CX - 0.95) * s, 2.1, -14.0], 0.07, 0.07, M.steel);

    // Wing drooping outboard, worn along the front, plain tip plate, rounded trailing hook.
    const wy = (x) => 0.02 - 0.325 * (Math.abs(x) - 7.7), th = (x) => lerp(0.24, 0.1, clamp((Math.abs(x) - 7.7) / 3.9));
    const wing = (points, h0, h1, m, o = {}) => shell(flip(points, s), (x) => wy(x) + h0 * th(x) + (h0 > 0 ? h0 - 1 : 0) * 0.1, (x) => wy(x) - h1 * th(x) - (h1 > 1 ? (h1 - 1) * 0.1 : 0), m, { cell: 0.8, round: 0.05, ...o });
    wing([[-5.2, 7.5], [-6.1, 8.1], [-10.35, 11.45], [-10.8, 11.55], [-16.3, 11.55], [-17.2, 11.2], [-18.2, 10.5], [-18.75, 9.8], [-18.95, 8.9], [-18.95, 8.3], [-16.25, 8.3], [-16.25, 8.75], [-14.2, 8.8], [-13.6, 8.6], [-12.5, 7.9], [-12.4, 7.4]], 1, 1, M.grey, { round: 0.1 });
    wing([[-6.4, 8.22], [-10.4, 11.4], [-11.6, 11.45], [-11.5, 10.7], [-8.6, 8.1]], 1.2, 0, M.worn);
    wing([[-12.6, 8.1], [-13.7, 8.85], [-15.5, 8.95], [-15.5, 9.35], [-13.6, 9.35], [-12.0, 8.1]], 1.2, 0, M.worn);
    wing([[-16.2, 8.35], [-16.26, 8.35], [-16.26, 11.5], [-16.2, 11.5]], 1.2, 1.2, M.dark, { round: 0 });
    wing([[-11.6, 10.68], [-16.2, 10.68], [-16.2, 10.63], [-11.6, 10.63]], 1.2, 1.2, M.dark, { round: 0 });
    for (const [z, x] of [[-11.9, 11.3], [-15.8, 11.3], [-15.8, 9.1]]) wing([[z, x - 0.06], [z, x + 0.06], [z - 0.36, x + 0.06], [z - 0.36, x - 0.06]], 1.3, 0, M.gear, { round: 0 });
    bar([7.98 * s, 0.2, -9.2], [8.05 * s, 0.18, -10.6], 0.14, 0.06, M.blue);
    // Missiles in pairs under it.
    const missile = (x, z, l, r) => {
      const y = wy(x) - 0.42;
      lathe([[0, 0], [r * 0.55, -l * 0.16], [r, -l * 0.34], [r, -l * 0.94], [r * 0.7, -l], [0, -l]], x * s, y, z, M.gear, 'z', { segments: 16 });
      lathe([[0, 0.01], [r * 0.56, -l * 0.16], [r * 0.9, -l * 0.3]], x * s, y, z + 0.01, M.steel, 'z', { segments: 16 });
      for (const a of [0.25, 0.75, 1.25, 1.75]) { const c = Math.cos(a * Math.PI) * r * 1.5, d = Math.sin(a * Math.PI) * r * 1.5; bar([x * s + c, y + d, z - l * 0.82], [x * s + c, y + d, z - l * 0.97], 0.03, 0.03, M.pale); }
    };
    for (const dx of [-0.24, 0.24]) { missile(9.15 + dx, -8.0, 3.0, 0.2); missile(10.4 + dx * 0.65, -9.8, 2.0, 0.14); }
    box(0.36, 0.3, 1.5, 9.15 * s, wy(9.15) - 0.28, -9.9, M.gear, { bevel: 0.04 });
    box(0.24, 0.28, 1.0, 10.4 * s, wy(10.4) - 0.26, -11.0, M.gear, { bevel: 0.04 });
  });

  // MARK: Gun mounts: stepped discs on the flanks, arm and twin guns.
  both((s) => {
    const y = -0.45, z = 4.3, R = (list, m, seg = 56) => lathe(list.map(([r, h]) => [r, h * s]), 0, y, z, m, 'x', { segments: seg });
    R([[2.55, 3.1], [2.42, 3.82], [2.3, 3.95], [2.2, 3.96]], M.worn);
    R([[2.24, 3.9], [2.2, 4.02], [1.86, 4.1], [1.8, 4.06]], M.dark);
    R([[1.82, 4.02], [1.8, 4.2], [1.55, 4.24], [1.5, 4.12]], M.pale);
    R([[1.5, 4.1], [1.42, 4.3], [1.15, 4.34], [1.1, 4.24]], M.gear);
    R([[1.1, 4.2], [1.05, 4.42], [0.9, 4.44], [0.86, 4.36], [0, 4.36]], M.steel);
    for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; box(0.06, 0.1, 0.22, 4.25 * s, y + Math.sin(a) * 1.67, z + Math.cos(a) * 1.67, M.gear, { turn: [-a, 0, 0] }); }
    for (let k = 0; k < 8; k++) { const a = (k / 8 + 0.06) * Math.PI * 2; box(0.05, 0.12, 0.12, 4.06 * s, y + Math.sin(a) * 2.02, z + Math.cos(a) * 2.02, M.red, { turn: [-a, 0, 0] }); }
    box(1.0, 0.85, 1.5, 4.85 * s, y, z - 0.1, M.gear, { bevel: 0.12 });
    box(0.7, 0.62, 1.9, 5.3 * s, y, z - 0.3, M.dark, { bevel: 0.12 });
    box(0.72, 0.9, 0.85, 5.32 * s, y, z - 1.0, M.pale, { bevel: 0.06 });
    box(0.5, 0.36, 0.5, 5.34 * s, y, z + 0.5, M.white, { bevel: 0.05 });
    lathe([[0.14, 0], [0.14, -0.9], [0.18, -0.95], [0.18, -1.1], [0, -1.1]], 5.3 * s, y, z - 1.4, M.gear, 'z', { segments: 16 });
    both((e) => {
      const Y = y + 1.02 * e, X = 5.35 * s;
      box(0.2, 0.4, 0.5, X, y + 0.6 * e, z + 0.1, M.gear, { bevel: 0.04 });
      box(0.26, 0.26, 1.6, X, Y, z - 0.1, M.steel, { bevel: 0.05 });
      box(0.3, 0.12, 0.7, X, Y + 0.12 * e, z - 0.5, M.white, { bevel: 0.03 });
      box(0.2, 0.18, 0.7, X, Y - 0.1 * e, z + 0.5, M.gear, { bevel: 0.03 });
      lathe([[0, 0], [0.085, 0], [0.085, 0.5], [0.05, 0.55], [0.045, 2.0], [0.065, 2.04], [0.065, 2.2], [0, 2.2]], X, Y, z + 0.6, M.gear, 'z', { segments: 12 });
      for (let k = 0; k < 6; k++) lathe([[0.05, 0], [0.075, 0.02], [0.075, 0.07], [0.05, 0.09]], X, Y, z + 1.25 + k * 0.2, M.steel, 'z', { segments: 10 });
    });
  });

  // MARK: Stern spine and its manned turret.
  loft([
    { z: -10.4, p: [[-2.1, 2.3], [2.1, 2.3], [1.75, 3.2], [-1.75, 3.2]] },
    { z: -12, p: [[-2.2, 2.3], [2.2, 2.3], [1.8, 3.32], [-1.8, 3.32]] },
    { z: -17.4, p: [[-2.2, 2.4], [2.2, 2.4], [1.75, 3.35], [-1.75, 3.35]] },
    { z: -18.0, p: [[-1.9, 2.75], [1.9, 2.75], [1.55, 3.35], [-1.55, 3.35]] },
    { z: -18.7, p: [[-1.05, 3.15], [1.05, 3.15], [1.0, 3.33], [-1.0, 3.33]] },
  ], M.worn, { radius: 0.1 });
  both((s) => {
    bar([1.9 * s, 3.3, -11.2], [2.0 * s, 3.3, -15.2], 0.1, 0.1, M.pale);
    bar([2.0 * s, 3.3, -15.2], [1.1 * s, 3.36, -18.6], 0.1, 0.1, M.pale);
    box(0.7, 0.05, 1.0, 0.75 * s, 3.36, -16.3, M.grey, { bevel: 0.02 });
    bar([0.05 * s, 3.4, -15.9], [0.35 * s, 3.4, -16.3], 0.08, 0.04, M.gear);
  });
  shell([[-1.15, -11.3], [1.15, -11.3], [1.6, -12.4], [1.6, -14.2], [1.15, -15.0], [-1.15, -15.0], [-1.6, -14.2], [-1.6, -12.4]], 3.55, 3.2, M.steel, { round: 0.08 });
  {
    const [y, z] = [3.55, -13.1];
    lathe([[1.35, -0.05], [1.32, 0.08], [1.15, 0.12], [1.1, 0.2], [0.95, 0.24], [0, 0.24]], 0, y, z, M.gear, 'y', { segments: 48 });
    // Shell rounded in front, open toward the stern where the glazing sits.
    const cap = (i, j, r) => { const a = ((j / 28) * 2 - 1) * Math.PI, b = (i / 8) * Math.PI / 2; return [Math.sin(a) * Math.cos(b) ** 0.7 * r, y + 0.2 + Math.sin(b) * 1.32 * (r / 0.98), z + Math.cos(a) * Math.cos(b) ** 0.7 * r * 1.12]; };
    const rear = (i, j) => (j < 6 || j >= 22) && i < 7;
    grid((i, j) => cap(i, j, 0.98), 8, 28, M.steel, 'TurretShell', { skip: rear });
    grid((i, j) => cap(i, j, 0.94), 8, 28, M.glass, 'TurretGlass', { skip: (i, j) => !rear(i, j) });
    box(0.5, 0.7, 0.4, 0, y + 0.6, z + 0.15, M.fabric, { bevel: 0.08 });
    for (const x of [-0.45, 0, 0.45]) bar([x, y + 0.3, z - 1.02], [x * 0.7, y + 1.35, z - 0.55], 0.06, 0.06, M.gear);
    both((s) => {
      lathe([[0.55, -0.1], [0.55, 0.06], [0.48, 0.1], [0.4, 0.05], [0.3, 0.12], [0.14, 0.12], [0.1, 0.4], [0, 0.4]].map(([r, h]) => [r, h * s]), 0.95 * s, y + 0.72, z, M.steel, 'x', { segments: 32 });
      box(0.22, 0.28, 0.9, 1.42 * s, y + 0.72, z - 0.2, M.gear, { bevel: 0.04 });
      lathe([[0, 0], [0.09, 0], [0.09, -0.4], [0.05, -0.45], [0.05, -1.3], [0.07, -1.34], [0.07, -1.5], [0, -1.5]], 1.42 * s, y + 0.76, z - 0.6, M.gear, 'z', { segments: 12 });
      box(0.3, 0.4, 0.06, 0.7 * s, y + 0.3, z + 0.95, M.orange, { bevel: 0.02, turn: [0, 0.6 * s, 0] });
    });
  }
  box(1.9, 0.34, 0.1, 0, 2.95, -17.98, M.black, { turn: [-0.2, 0, 0] });
  for (let k = 0; k < 4; k++) box(1.7, 0.04, 0.08, 0, 2.84 + k * 0.08, -18.03, M.gear);

  // MARK: Stern face: rim, side vents, orange frame, lit hold.
  const oct = (w, t, b, ct, cb) => [[-w + cb, b], [w - cb, b], [w, b + cb], [w, t - ct], [w - ct, t], [-w + ct, t], [-w, t - ct], [-w, b + cb]];
  const frame = oct(2.38, 2.38, -2.3, 0.85, 0.7);
  const ray = (poly, a) => { // where the ray from the centre meets the polygon
    const d = [Math.sin(a), -Math.cos(a)];
    for (let i = 0; i < 8; i++) { const p = poly[i], q = poly[(i + 1) % 8], e = [q[0] - p[0], q[1] - p[1]], k = d[0] * e[1] - d[1] * e[0]; if (Math.abs(k) < 1e-9) continue; const t = (p[0] * e[1] - p[1] * e[0]) / k, u = (p[0] * d[1] - p[1] * d[0]) / k; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) return [d[0] * t, d[1] * t]; }
    return [0, 0];
  };
  const onStern = (x, y, h = 0) => [x, y, sternZ(y) - h];
  {
    const n = 64, A = (j) => (j / n) * 2 * Math.PI;
    const outer = (j, f, h) => { const p = hull(-17.4, A(j)); return onStern(p[0] * f, CY + (p[1] - CY) * f, h); };
    grid((i, j) => (i === 0 ? outer(j, 1, 0) : i === 1 ? outer(j, 0.985, 0.12) : i === 2 ? outer(j, 0.93, 0.12) : i === 3 ? outer(j, 0.92, -0.18) : onStern(...ray(oct(2.62, 2.62, -2.5, 0.95, 0.75), A(j)), i === 4 ? -0.1 : 0.05)), 5, n, M.grey, 'Stern', { crease: 25, turn: true });
    grid((i, j) => onStern(...ray(i ? frame : oct(2.62, 2.62, -2.5, 0.95, 0.75), A(j)), 0.05), 1, n, M.dark, 'Sill', { turn: true });
    // Hold behind the door.
    grid((i, j) => { const p = ray(oct(2.36, 2.36, -2.28, 0.84, 0.7), A(j)); return i ? [p[0], p[1], -3.4] : onStern(...p, 0.03); }, 1, n, M.inside, 'Hold');
    soup(Array.from({ length: n }, (_, j) => { const f = (k) => [...ray(oct(2.36, 2.36, -2.28, 0.84, 0.7), A(k)), -3.4]; return [[0, 0, -3.4], f(j + 1), f(j)]; }).flatMap((t) => [t, [t[0], t[2], t[1]]]), M.inside, 'Bulkhead', root, 25);
    M.inside.side = THREE.DoubleSide;
    box(3.0, 0.05, 12.6, 0, -2.26, -10.0, M.gear);
    box(1.1, 2.1, 0.1, 0, -1.2, -3.5, M.dark, { bevel: 0.04 });
    for (let k = 0; k < 6; k++) { const z = -4.6 - k * 2.1; box(1.4, 0.05, 0.16, 0, 2.3, z, M.lamp); both((s) => { box(0.12, 3.0, 0.2, 2.28 * s, 0, z, M.pale, { bevel: 0.03 }); box(0.05, 0.3, 1.6, 2.32 * s, 0.5, z - 1, M.gear); }); }
    for (const [x, z, h] of [[-1.3, -7, 1.2], [-1.3, -8.4, 1.2], [1.3, -6.2, 1.2], [1.3, -10.5, 0.7]]) { box(1.1, h, 1.15, x, -2.22 + h / 2, z, M.gear, { bevel: 0.05 }); box(1.14, 0.1, 0.3, x, -2.22 + h * 0.6, z, M.orange, { bevel: 0.01 }); }
    // Orange line round the opening, broken low on the sides.
    const o = oct(2.46, 2.46, -2.38, 0.9, 0.72);
    for (const [a, b] of [[[2.46, -0.6], o[3]], [o[3], o[4]], [o[4], o[5]], [o[5], o[6]], [o[6], [-2.46, -0.6]], [[-1.55, -2.38], [1.55, -2.38]]]) bar(onStern(...a, 0.07), onStern(...b, 0.07), 0.12, 0.06, M.orange);
    both((s) => {
      for (let k = 0; k < 9; k++) {
        const a = (64 + k * 7.5) * rad, f = (r) => onStern(Math.sin(a) * r * s, CY - Math.cos(a) * r, -0.12);
        bar(f(2.95), f(3.4), 0.07, 0.1, M.steel);
      }
      for (const r of [2.98, 3.36]) for (let k = 0; k < 8; k++) { const f = (i) => { const a = (64 + i * 7.5) * rad; return onStern(Math.sin(a) * r * s, CY - Math.cos(a) * r, -0.1); }; bar(f(k), f(k + 1), 0.06, 0.08, M.white); }
      bar(onStern(2.1 * s, 2.7, 0.12), onStern(2.6 * s, 2.2, 0.12), 0.16, 0.06, M.dark);
      box(0.2, 0.5, 0.08, 2.85 * s, -1.6, sternZ(-1.6) - 0.1, M.black, { bevel: 0.02 });
      for (const y of [-0.05, 0.4]) box(0.1, 0.05, 0.05, 2.72 * s, y, sternZ(y) - 0.08, M.orange);
    });
  }
  // Door; its local +Y goes up the slanted stern.
  {
    const lean = Math.atan(0.25), g = group('Ramp', 0, -2.22, sternZ(-2.22) - 0.02), P = { parent: g };
    g.rotation.x = -lean;
    const L = 4.68, d = oct(2.3, L, 0, 0.86, 0.66);
    prism(d, -0.14, 0.06, M.door, { ...P, bevel: 0.05 });
    prism([[-1.95, 0.35], [1.95, 0.35], [1.95, 3.55], [1.45, 4.25], [-1.45, 4.25], [-1.95, 3.55]], -0.2, -0.1, M.door, { ...P, bevel: 0.05 });
    box(1.5, 2.0, 0.08, 0, 2.55, -0.23, M.door, { ...P, bevel: 0.03 });
    box(1.9, 0.62, 0.12, 0, 4.0, -0.22, M.white, { ...P, bevel: 0.05 });
    for (let k = 0; k < 4; k++) box(1.7, 0.03, 0.04, 0, 3.86 + k * 0.1, -0.29, M.gear, P);
    box(4.72, 0.4, 0.22, 0, 1.3, -0.2, M.door, { ...P, bevel: 0.06 });
    box(4.0, 0.06, 0.05, 0, 1.12, -0.32, M.pale, P);
    for (const x of [-0.55, 0.55]) box(0.3, 0.03, 0.03, x, 1.05, -0.32, M.screen, P);
    box(1.5, 0.18, 0.06, 0, 0.5, -0.24, M.white, { ...P, bevel: 0.02 });
    for (let k = 0; k < 14; k++) box(0.07, 0.05, 0.03, -0.65 + k * 0.1, 0.48 + (k % 2) * 0.06, -0.28, M.gear, P);
    both((s) => {
      for (const x of [1.18]) box(0.05, 4.2, 0.05, x * s, 2.2, -0.21, M.black, P);
      box(0.4, 0.24, 0.1, 1.22 * s, 3.25, -0.25, M.gear, { ...P, bevel: 0.05 });
      box(0.24, 0.12, 0.1, 1.22 * s, 3.25, -0.29, M.white, { ...P, bevel: 0.03 });
      box(0.12, 0.7, 0.04, 1.32 * s, 2.1, -0.22, M.gear, { ...P, bevel: 0.02 });
      box(0.06, 0.12, 0.05, 1.28 * s, 3.95, -0.22, M.red, P);
      box(0.36, 0.34, 0.26, 2.2 * s, 1.3, -0.2, M.gear, { ...P, bevel: 0.05 });
      for (let k = 0; k < 6; k++) bar([(1.45 + k * 0.07) * s, 3.75 - k * 0.1, -0.215], [(1.53 + k * 0.07) * s, 3.68 - k * 0.1, -0.215], 0.04, 0.08, M.white, P);
    });
    for (let k = 0; k < 11; k++) box(3.2, 0.05, 0.05, 0, 0.4 + k * 0.36, 0.07, M.gear, P);
  }

  // MARK: Landing gear; feet at y = −4.6.
  for (const [n, x, z, top] of [['F', 0, 10.0, -2.7], ['R', 6.42, -7.5, -2.6], ['L', -6.42, -7.5, -2.6]]) {
    const g = group(`Gear_${n}`, x, top, z), P = { parent: g }, l = top + 4.6;
    g.rotation.x = -Math.PI / 2;
    cylinder(0.19, 1.1, 0, -0.5, 0, M.gear, 'y', { ...P, segments: 18 });
    cylinder(0.12, l - 0.2, 0, -(l - 0.2) / 2 - 0.1, 0, M.steel, 'y', { ...P, segments: 16 });
    bar([0, -0.2, -0.5], [0, -1.2, -0.12], 0.1, 0.14, M.gear, P);
    box(0.7, 0.14, 0.7, 0, -l + 0.24, 0, M.gear, { ...P, bevel: 0.05 });
    for (const e of [-1, 1]) box(0.3, 0.14, 1.3, 0.26 * e, -l + 0.07, 0.05, M.dark, { ...P, bevel: 0.04 });
  }

  return bake(THREE, root, {
    moving: ['Ramp', 'Gear_F', 'Gear_R', 'Gear_L'],
    share: { Gear_L: 'Gear_R' },
    keep: (x, y, z) => (Math.abs(x) < 2.6 && y > -2.4 && y < 2.6 && z < -3.2 && z > -18) || (z > 14.4 && z < 19 && y > 0 && y < 2.3),
    noShadow: ['Glass', 'Lamp', 'Screen', 'BlueLamp'],
    maxEdge: 2,
    uv: (material, p, n) => {
      const [x, y, z] = n.map(Math.abs), k = material.name === 'Worn' ? 9 : 4;
      return (y > x && y > z ? [p[2], p[0]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / k);
    },
  });
}
