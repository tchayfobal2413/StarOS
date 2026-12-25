// Aegis Avenger Titan of the web app, modelled by hand from public views of the ship: every outline
// below was measured on them. No game asset, texture or logo is used; the hold is partly invented.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 22 × 15.7 × 5.6 m.
// Named nodes for the app: "Ramp" (the cargo door under the tail, hinged at its front bottom edge) and
// "Gear_*" (stored lying forward; +90° about X deploys them).
// The material "EngineGlow" lights up with engine power.
//
// The Stalker and the Warlock share this hull and its paint; their hold differs: six prisoner cells for the
// first, the rings and the core of an electromagnetic pulse device for the second.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, rounded, clamp, curve } from '../asgard/detail.js';

const lerp = (a, b, t) => a + (b - a) * t;

/** Quilted cover of the wings: long hexagons over a fine mesh, 2.7 m per repeat. */
function quiltTexture(THREE) {
  const S = 768, k = S / 2.7, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f3f0';
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(90,92,96,0.13)';
  g.lineWidth = 1;
  for (let i = -S; i < S * 2; i += 12) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.moveTo(i + S, 0); g.lineTo(i, S); g.stroke();
  }
  const a = 0.85, f = 0.5, h = 0.45;
  for (const [w, style, d] of [[13, 'rgba(110,108,104,0.12)', 0], [3, 'rgba(70,72,76,0.6)', 0], [2, 'rgba(255,255,255,0.8)', 3]]) {
    g.lineWidth = w;
    g.strokeStyle = style;
    for (let col = -1; col < 4; col++) for (let row = -1; row < 5; row++) {
      const x = col * (a + f), y = row * 2 * h + (col & 1 ? h : 0);
      g.beginPath();
      [[-a, 0], [-f, -h], [f, -h], [a, 0]].forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo']((x + u) * k, (y + v) * k + d));
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export const buildAvengerTitan = (THREE) => build(THREE, 'titan');
export const buildAvengerStalker = (THREE) => build(THREE, 'stalker');
export const buildAvengerWarlock = (THREE) => build(THREE, 'warlock');

function build(THREE, version) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1); // the scale is in the UVs, see bake below
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.5, ...extra });
  const M = {
    quilt: mat('Quilt', 0xc6c4be, { map: quiltTexture(THREE), metalness: 0.05, roughness: 0.75 }),
    white: mat('White', 0xc3c3c1, { map: panels, metalness: 0.15, roughness: 0.45 }),
    dark: mat('Dark', 0x3b3c40, { map: panels, metalness: 0.55, roughness: 0.45 }),
    under: mat('Under', 0x66676b, { map: panels, metalness: 0.5, roughness: 0.5 }),
    black: mat('Black', 0x131417, { roughness: 0.7 }),
    gear: mat('Gear', 0x55575c, { metalness: 0.75, roughness: 0.4 }),
    steel: mat('Steel', 0xb4b6ba, { metalness: 0.9, roughness: 0.28 }),
    cabin: mat('Cabin', 0xa8a294, { emissive: 0x1c1b18, metalness: 0.1, roughness: 0.8 }),
    inside: mat('Inside', 0xb9b8b3, { emissive: 0x34332f, metalness: 0.1, roughness: 0.7 }),
    blue: mat('Blue', 0x2f7ab8, { emissive: 0x0a1c2c, metalness: 0.1, roughness: 0.6 }),
    hazard: mat('Hazard', 0x9b968a, { metalness: 0.1, roughness: 0.7 }),
    glass: mat('Glass', 0x23282c, { metalness: 0.4, roughness: 0.04, transparent: true, opacity: 0.38, side: THREE.DoubleSide }),
    line: mat('Accent', 0xb4f2ff, { emissive: 0x46d6f5, emissiveIntensity: 1.5 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xf2f6ff, emissiveIntensity: 1.6 }),
    screen: mat('Screen', 0x8fd8ff, { emissive: 0x3fa8e8, emissiveIntensity: 1.1 }),
    glow: mat('EngineGlow', 0xa6e8ff, { emissive: 0x2fb4f0, emissiveIntensity: 1.7 }),
    red: mat('Red', 0x8e2c1e, { metalness: 0.1, roughness: 0.6 }),
    navRed: mat('NavRed', 0xff4028, { emissive: 0xff2a14, emissiveIntensity: 2 }),
  };

  if (version === 'warlock') {
    M.yellow = mat('Yellow', 0xc79a1e, { metalness: 0.1 });
    M.pulse = mat('Pulse', 0x9fd4ff, { emissive: 0x3f9cff, emissiveIntensity: 2 });
  }
  const root = new THREE.Group();
  root.name = `AegisAvenger${version[0].toUpperCase()}${version.slice(1)}`;
  const { soup, shell, skin, loft, prism, slab, box, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'L' : 'R');

  // Lower fuselage: half width, bottom and top heights.
  const F = {
    w: curve([[9.9, 0.4], [9, 0.85], [8, 1.2], [6, 1.72], [4, 1.95], [2, 2.12], [0, 2.26], [-7, 2.3]]),
    y: curve([[9.9, -1.5], [9, -1.56], [7.4, -1.38], [6, -1.25], [5, -1.2], [4, -1.27], [3, -1.42], [2, -1.6], [1, -1.78], [0, -1.95], [-1, -2.06], [-7, -2.14]]),
    top: curve([[9.9, -1.35], [9, -1.0], [8, -0.65], [6, -0.1], [4, 0.3], [2, 0.3], [-7, 0.2]]),
  };

  // MARK: Carapace: one continuous sheet, from the nose to the wing tips.
  // Outer edge in plan, height of that edge, height next to the spine.
  const EDGE = [[10.1, 0], [10.02, 0.3], [9.75, 0.62], [9, 1.12], [8, 1.58], [7, 1.93], [6, 2.18], [5, 2.4], [4.5, 2.55], [4, 2.8], [3, 3.4], [2, 4.05], [1, 4.68], [0, 5.2], [-1, 5.72], [-2, 6.2], [-3, 6.66], [-4, 7.15], [-4.9, 7.72], [-5.4, 7.84], [-6.4, 7.82], [-7.4, 7.74], [-7.95, 7.48], [-8.25, 7.05], [-8.72, 5.75], [-9.15, 4.75], [-9.6, 3.55], [-9.95, 2.65]];
  const edgeX = curve(EDGE.slice(0, 19));
  const edgeY = curve([[10.1, -1.42], [9.5, -1.2], [9, -0.98], [8, -0.52], [7, -0.12], [6, 0.24], [5, 0.48], [4, 0.46], [3, 0.2], [2, -0.22], [1, -0.58], [0, -0.88], [-1, -1.18], [-2, -1.47], [-3, -1.73], [-4, -1.95], [-4.8, -2.12], [-8.8, -1.32], [-10, -1.1]]);
  const rootY = curve([[10.1, -1.35], [9, -0.62], [8, 0.0], [7, 0.5], [6, 0.98], [5, 1.24], [4, 1.33], [3, 1.42], [2, 1.48], [1, 1.45], [0, 1.4], [-2, 1.38], [-5, 1.28], [-8, 0.5], [-10, 0.3]]);
  /** Fold of the wing tip: outside this line the tip rises. */
  const foldX = (z) => (z > -4.8 ? edgeX(z) : lerp(7.66, 6.42, (-4.8 - z) / 4));
  const top = (x, z) => {
    const a = Math.abs(x), f = foldX(z), i = Math.min(0.9, f * 0.5);
    if (a > f) return edgeY(z) + (a - f) * 1.28;
    const t = clamp((a - i) / Math.max(0.05, f - i));
    return lerp(rootY(z), edgeY(z), t) + 0.32 * Math.sin(Math.PI * t) * clamp((9 - z) / 5) * (1 - 0.6 * clamp((-3 - z) / 4));
  };
  const thick = (x, z) => {
    const f = foldX(z), a = Math.abs(x);
    return a > f - 0.1 ? 0.2 : lerp(0.8, 0.26, clamp(a / f) ** 0.8) * clamp((10.6 - z) / 1.5, 0.3, 1);
  };
  const low = (x, z) => top(x, z) - thick(x, z);
  /** Inner edge: around the cockpit, along the spine, then out of the way of the hold. */
  const inner = [[-9.95, 2.0], [-1.6, 2.0], [-1.2, 0.7], [1.5, 0.82], [5, 0.88], [6.5, 0.94], [7.4, 0.86], [8.1, 0.64], [8.7, 0.34], [9.0, 0]];
  both((s) => {
    const on = (points) => points.map(([z, x]) => [x * s, z]);
    // Two sheets meeting on the fold, so that the crease stays sharp.
    const fold = [-4.8, -5.6, -6.4, -7.2, -8, -8.5];
    shell(on([...EDGE.slice(0, 18), ...fold.map((z) => [z, foldX(z)]), ...EDGE.slice(24), ...inner]), top, low, M.dark, { cell: 0.55, round: 0.09 });
    shell(on([[-4.8, 7.66], ...EDGE.slice(18, 23), [-8.5, 6.5], ...fold.slice(1, -1).reverse().map((z) => [z, foldX(z) + 0.002])]), top, low, M.dark, { cell: 0.55, round: 0.07 });
    const tile = (points, h, m, options = {}) => shell(on(points), (x, z) => top(x, z) + h, (x, z) => top(x, z) - 0.05, m, { cell: 0.55, round: 0.02, ...options });
    const belly = (points, h, m, options = {}) => shell(on(points), (x, z) => low(x, z) + 0.05, (x, z) => low(x, z) - h, m, { cell: 0.7, round: 0.02, ...options });
    // White strip along the cockpit, the thruster patch, the big quilted cover, the plain strip outside.
    tile([[9.35, 0.5], [9.05, 0.82], [8, 1.3], [7, 1.66], [6, 1.92], [5.2, 2.06], [5.62, 1.24], [6.3, 1.2], [6.75, 1.3], [7.4, 1.22], [8, 1.0], [8.6, 0.68], [9.15, 0.42]], 0.035, M.quilt);
    tile([[4.98, 2.08], [4.5, 2.2], [3.5, 2.78], [1.95, 3.82], [1.75, 4.0], [0, 5.0], [-2, 6.02], [-3.7, 6.8], [-5.7, 6.62], [-7.45, 6.12], [-7.72, 5.85], [-7.78, 5.6], [-7.55, 5.5], [-7.85, 4.02], [-8.2, 3.98], [-8.35, 3.45], [-8.35, 2.1], [-1.4, 2.1], [-1.1, 0.98], [4.38, 0.98], [4.7, 1.92]], 0.035, M.quilt);
    tile([[-8.45, 3.7], [-9.25, 3.5], [-9.55, 2.7], [-9.7, 2.1], [-8.45, 2.1]], 0.035, M.white);
    for (const line of [[[1.5, 3.9], [0.6, 4.45], [-0.6, 4.68], [-2.5, 4.52], [-5, 4.3], [-7.6, 4.1]], [[3.9, 2.3], [2.4, 3.0], [0.8, 3.3], [-0.2, 3.36]]]) {
      tile([...line, ...[...line].reverse().map(([z, x]) => [z - 0.02, x - 0.09])], 0.06, M.quilt, { round: 0.02, cell: 0.8 });
    }
    // Slanted dark patch with a manoeuvring thruster.
    tile([[5.56, 1.22], [5.15, 1.78], [4.78, 1.88], [4.5, 1.0], [5.5, 0.95]], 0.012, M.black);
    for (let k = 0; k < 3; k++) tile([[5.42 - k * 0.13, 1.3], [5.12 - k * 0.13, 1.7], [5.06 - k * 0.13, 1.7], [5.36 - k * 0.13, 1.3]], 0.03, M.hazard, { round: 0 });
    // Wing tip: white faces inside the dark rim, both sides.
    const out = (z, d) => [z, foldX(z) + d];
    const tip = [[-5.35, 7.68], [-7.15, 7.6], [-7.6, 7.36], [-7.92, 6.98], out(-8.2, 0.14), out(-7.4, 0.1), out(-6.5, 0.08), out(-5.6, 0.06)];
    tile(tip, 0.035, M.white, { cell: 0.5 });
    belly(tip.map(([z, x], i) => (i < 4 ? [z, x] : [z, x + 0.04])), 0.035, M.white, { cell: 0.5 });
    tile([[-4.0, 6.98], [-4.6, 7.3], ...[-5.4, -6.4, -7.4, -8.15].map((z) => out(z, -0.12)), [-7.75, 5.95], [-7.45, 6.2], [-5.7, 6.7]], 0.035, M.white);
    for (const e of [0, 0.16]) tile([[-7.3 - e, 7.35], [-7.36 - e, 7.35], [-7.36 - e, 7.52], [-7.3 - e, 7.52]], 0.05, M.black, { round: 0 });
    // Flap with its gap, small one inboard.
    tile([[-7.62, 5.42], [-7.8, 5.42], [-8.05, 4.0], [-7.9, 4.0]], 0.012, M.black, { round: 0 });
    tile([[-7.95, 5.62], [-8.72, 5.55], [-9.38, 3.82], [-8.3, 3.92]], 0.09, M.dark);
    tile([[-8.2, 5.5], [-8.24, 5.5], [-8.55, 4.0], [-8.5, 4.0]], 0.1, M.black, { round: 0 });
    // Light line round the end of the wing.
    const rim = [[-2.2, edgeX(-2.2)], [-3, 6.66], [-4, 7.15], [-4.9, 7.72]];
    const glowAt = ([z, x], dx) => [(x + dx) * s, (top(x, z) + low(x, z)) / 2, z];
    for (let k = 1; k < rim.length; k++) bar(glowAt(rim[k - 1], 0.01), glowAt(rim[k], 0.01), 0.05, 0.05, M.line);
    const back = [[-7.3, 7.75], [-7.95, 7.48], [-8.25, 7.05], [-8.5, 6.36], [-8.72, 5.75]];
    for (let k = 1; k < back.length; k++) bar(glowAt(back[k - 1], 0.02), glowAt(back[k], 0.02), 0.06, 0.06, M.line);
    // Under the wing: rim of plates, seams, hazard patches and thrusters.
    belly([[1.6, 3.6], [0.2, 4.75], [-4.2, 6.75], [-5.8, 6.5], [-7.6, 6.0], [-7.7, 2.4], [1.6, 2.4]], 0.03, M.under);
    belly([[-0.2, 4.82], [-0.25, 4.82], [-7.6, 4.72], [-7.6, 4.68]], 0.045, M.black, { round: 0 });
    belly([[-8.3, 5.85], [-9.1, 4.95], [-9.5, 3.85], [-8.55, 3.95]], 0.06, M.under);
    belly([[-4.8, 3.1], [-8.6, 3.0], [-8.7, 2.3], [-4.9, 2.3]], 0.06, M.steel);
    for (let k = 0; k < 4; k++) belly([[-7.55 - k * 0.27, 3.0], [-7.67 - k * 0.27, 3.0], [-7.87 - k * 0.27, 2.35], [-7.75 - k * 0.27, 2.35]], 0.08, M.black, { round: 0 });
    for (let k = 0; k < 5; k++) belly([[-6.6 - k * 0.14, 2.95], [-6.67 - k * 0.14, 2.95], [-6.67 - k * 0.14, 2.7], [-6.6 - k * 0.14, 2.7]], 0.08, M.black, { round: 0 });
    const jet = (x, z, up) => {
      const y = up ? top(x, z) : low(x, z), e = up ? 1 : -1;
      lathe([[0.27, 0], [0.27, 0.07 * e], [0.22, 0.1 * e], [0.16, 0.07 * e], [0.16, 0.02 * e]], x * s, y, z, M.gear, 'y', { segments: 24 });
      lathe([[0.1, 0.06 * e], [0.12, 0.09 * e], [0.14, 0.06 * e]], x * s, y, z, M.steel, 'y', { segments: 20 });
      cylinder(0.09, 0.04, x * s, y + 0.05 * e, z, M.glow, 'y', { segments: 16 });
    };
    jet(1.36, 5.05, true);
    jet(2.62, 2.65, false);
    jet(2.68, -7.8, false);
    // Air slot under the leading edge, with pale slats, and the lit strip ahead of it.
    box(0.75, 0.42, 1.9, 2.02 * s, -0.02, 4.45, M.black, { bevel: 0.08 });
    for (let k = 0; k < 5; k++) box(0.08, 0.3, 0.15, 2.37 * s, 0.02, 5.12 - k * 0.32, M.white, { turn: [0.5, 0, 0] });
    bar([1.66 * s, -0.4, 7.05], [2.06 * s, -0.02, 5.4], 0.09, 0.07, M.line);
    bar([(F.w(7.4) - 0.02) * s, -0.86, 7.4], [(F.w(6.85) - 0.02) * s, -0.86, 6.85], 0.05, 0.1, M.lamp);
  });
  both((s) => { // light on the hood, each side of the glass
    lathe([[0.09, 0], [0.09, 0.05], [0, 0.07]], 0.38 * s, top(0.38, 8.82) - 0.01, 8.82, M.navRed, 'y', { segments: 12 });
  });
  bar([1.38, top(1.38, 7.5) + 0.05, 7.55], [1.5, top(1.5, 7.1) + 0.05, 7.1], 0.13, 0.03, M.black);

  // MARK: Cockpit: hood, tub, seat and bubble.
  const glassTop = curve([[8.5, -0.2], [8.2, 0.12], [7.6, 0.62], [7, 1.04], [6.3, 1.45], [5.6, 1.74], [5.2, 1.86]]);
  const glassW = curve([[8.75, 0.08], [8.5, 0.42], [8.1, 0.64], [7.4, 0.86], [6.5, 0.94], [5.2, 0.9]]);
  const sill = (z) => top(glassW(z), z) - 0.05;
  const arc = (z, k = 1, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI, y = Math.sin(a) ** 0.85;
    return [Math.cos(a) * glassW(z) * k, lerp(sill(z), Math.max(glassTop(z), sill(z) + 0.05), y) * 1 + (k - 1) * y, z];
  });
  {
    const rows = [8.5, 8.2, 7.9, 7.6, 7.2, 6.8, 6.4, 6.0, 5.6, 5.2].map((z) => arc(z));
    const tris = [];
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[i].length; j++) {
      const [a, b, c, d] = [rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]];
      tris.push([a, c, b], [a, d, c]);
    }
    soup(tris, M.glass, 'Canopy', root, 40);
    const hoop = (z, w, m) => { const p = arc(z, 1.01); for (let i = 1; i < p.length; i++) bar(p[i - 1], p[i], w, w, m); };
    hoop(6.1, 0.09, M.dark);
    hoop(5.22, 0.16, M.dark);
    both((s) => {
      bar([0.32 * s, glassTop(5.25), 5.25], [0.86 * s, lerp(sill(6.1), glassTop(6.1), 0.45), 6.1], 0.07, 0.07, M.dark);
      const zs = [8.5, 8.1, 7.7, 7.2, 6.6, 6, 5.2];
      for (let i = 1; i < zs.length; i++) bar([glassW(zs[i - 1]) * s, sill(zs[i - 1]) + 0.03, zs[i - 1]], [glassW(zs[i]) * s, sill(zs[i]) + 0.03, zs[i]], 0.1, 0.12, M.dark);
    });
  }
  loft([
    { z: 9.0, p: [[-0.12, -0.95], [0.12, -0.95], [0.1, -0.6], [-0.1, -0.6]] },
    { z: 8.55, p: [[-0.44, -0.95], [0.44, -0.95], [0.36, -0.28], [-0.36, -0.28]] },
    { z: 8.0, p: [[-0.68, -0.95], [0.68, -0.95], [0.6, 0.06], [-0.6, 0.06]] },
    { z: 7.75, p: [[-0.72, -0.95], [0.72, -0.95], [0.62, 0.14], [-0.62, 0.14]] },
  ], M.black, { radius: 0.12 });
  box(1.8, 0.1, 3.0, 0, -0.62, 6.4, M.cabin);
  box(1.7, 2.1, 0.12, 0, 0.5, 5.3, M.cabin, { bevel: 0.05 });
  box(0.8, 0.9, 0.12, 0, 0.95, 5.4, M.inside, { bevel: 0.05 });
  for (const x of [-0.28, 0.28]) for (const y of [0.8, 1.1]) box(0.1, 0.16, 0.05, x, y, 5.48, M.gear);
  box(0.24, 0.16, 0.05, 0, 0.72, 5.48, M.screen);
  both((s) => {
    box(0.1, 0.75, 2.4, 0.84 * s, -0.22, 6.5, M.cabin);
    box(0.24, 0.3, 1.3, 0.68 * s, -0.35, 6.9, M.gear, { bevel: 0.05 });
    box(0.2, 0.03, 0.5, 0.66 * s, -0.18, 7.0, M.screen);
    bar([0.72 * s, 0.1, 5.42], [0.72 * s, 1.0, 5.42], 0.07, 0.07, M.steel);
  });
  for (const x of [-0.36, 0, 0.36]) box(0.32, 0.24, 0.05, x, -0.08, 7.66, M.screen, { turn: [0.4, 0, 0] });
  box(0.56, 0.18, 0.62, 0, -0.18, 6.55, M.black, { bevel: 0.06 });
  box(0.56, 0.95, 0.16, 0, 0.3, 6.16, M.black, { bevel: 0.06, turn: [-0.2, 0, 0] });
  box(0.3, 0.24, 0.14, 0, 0.86, 6.02, M.gear, { bevel: 0.05 });
  both((s) => { box(0.12, 0.6, 0.14, 0.24 * s, 0.38, 6.28, M.red, { bevel: 0.03, turn: [-0.2, 0, 0] }); box(0.1, 0.1, 0.5, 0.36 * s, 0.02, 6.6, M.gear); });

  // MARK: Spine: dark tapering tube over the back, with its vents.
  const spineTop = curve([[5.35, 1.86], [4, 2.02], [2, 2.2], [0, 2.18], [-1, 2.15], [-3, 2.03], [-5, 1.8], [-7, 1.46]]);
  const spineW = curve([[5.35, 0.94], [3, 0.92], [1.5, 0.86], [0, 0.74], [-3, 0.52], [-6, 0.28], [-7, 0.12]]);
  const spineRing = (z, h = 0) => Array.from({ length: 17 }, (_, i) => {
    const a = (i / 16) * Math.PI, base = Math.min(rootY(z) - 0.15, spineTop(z) - 0.35);
    return [Math.cos(a) * (spineW(z) + h), base + (spineTop(z) + h - base) * Math.sin(a) ** 0.6, z];
  });
  skin([5.35, 4.7, 4, 3.2, 2.4, 1.6, 0.8, 0, -0.8, -1.6, -2.4, -3.2, -4, -4.8, -5.6, -6.4, -7].map((z) => spineRing(z)), M.dark, { name: 'Spine', crease: 45 });
  for (const z of [4.55, 2.35, 1.95, -0.95]) skin([spineRing(z, -0.03), spineRing(z, 0.015), spineRing(z - 0.05, 0.015), spineRing(z - 0.05, -0.03)], M.black, { caps: [false, false], crease: 25 });
  const onSpine = (x0, x1, z0, z1, h, m) => shell([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], (x, z) => spineTop(z) + h - 0.16 * (x / 0.7) ** 2, (x, z) => spineTop(z) - 0.25, m, { cell: 0.5, round: 0.015 });
  onSpine(-0.42, 0.42, 1.9, -0.9, 0.012, M.black);
  for (const x of [-0.34, -0.2, -0.07, 0.07, 0.2, 0.34]) onSpine(x - 0.035, x + 0.035, 1.85, 0.05, 0.05, M.steel);
  lathe([[0.4, -0.1], [0.4, 0.05], [0.34, 0.08], [0.3, 0.04], [0.24, 0.04], [0.21, 0.08], [0.17, 0.04], [0.1, 0.04], [0.08, 0.08], [0, 0.08]], 0, spineTop(-0.4), -0.4, M.steel, 'y', { segments: 32 });
  // Canopy latch: rails and rods behind the glass.
  onSpine(-0.36, 0.36, 5.15, 3.9, 0.02, M.gear);
  for (const x of [-0.26, 0.26]) onSpine(x - 0.06, x + 0.06, 5.2, 3.85, 0.09, M.steel);
  for (const x of [-0.08, 0.08]) cylinder(0.04, 1.7, x, spineTop(4.8) + 0.05, 5.0, M.steel, 'z', { segments: 8 });
  box(0.3, 0.12, 0.35, 0, spineTop(4.1) + 0.05, 4.1, M.gear, { bevel: 0.03 });
  for (const [a, b] of [[[0.17, 3.05], [0, 3.55]], [[-0.17, 3.05], [0, 3.55]]]) bar([a[0], spineTop(a[1]) + 0.005, a[1]], [b[0], spineTop(b[1]) + 0.005, b[1]], 0.035, 0.03, M.gear);

  // MARK: Body: the white housing of the two air intakes and the engine, thin roof over a dark core.
  const roofY = curve([[0.6, 2.05], [-1, 2.03], [-2, 1.99], [-4, 1.82], [-6, 1.55], [-8, 1.28], [-10, 1.08]]);
  const flankY = curve([[0, 0.55], [-1, 0.42], [-2, 0.3], [-5, 0.1], [-8, -0.3], [-10, -0.3]]);
  const bodyX = curve([[0, 3.08], [-5, 3.06], [-8, 2.62], [-10, 2.46]]);
  const flatX = curve([[0, 1.75], [-5, 1.7], [-10, 1.5]]);
  const body = (x, z) => {
    const a = Math.abs(x), f = flatX(z);
    if (a <= f) return roofY(z) - 0.1 * (a / f) ** 2;
    return lerp(roofY(z) - 0.1, flankY(z), (a - f) / (bodyX(z) - f));
  };
  both((s) => {
    const on = (points) => points.map(([z, x]) => [x * s, z]);
    const cut = (from, to, h, thickness, m, options = {}) => shell(on([...from, ...to]), (x, z) => body(x, z) + h, (x, z) => body(x, z) - thickness, m, { cell: 0.6, round: 0.03, crease: 28, ...options });
    const rear = [[-5, 3.06], [-8, 2.62], [-9.95, 2.46], [-9.95, 0]];
    cut([[0.45, 0.3], [0.4, 0.75], [-0.75, 1.8], [-1.0, 3.06]], rear, 0, 0.12, M.white, { name: 'Roof' });
    shell(on([[-0.3, 0.2], [-0.4, 0.75], [-1.45, 1.8], [-1.7, 2.9], [-5, 2.95], [-8, 2.5], [-9.6, 2.35], [-9.6, 2.05], [-1.9, 2.05], [-1.9, 0.2]]), (x, z) => body(x, z) - 0.08, (x, z) => Math.min(body(x, z) - 0.15, low(Math.max(2.05, Math.abs(x)), z)), M.black, { cell: 0.8, round: 0 });
    // Dark band along the front edge, bright step near the spine.
    cut([[-0.72, 1.82], [-0.98, 3.09]], [[-1.95, 3.09], [-1.05, 1.88]], 0.03, 0.18, M.dark);
    cut([[0.43, 0.74], [-0.72, 1.8]], [[-1.02, 1.86], [-0.55, 1.4], [-0.1, 0.74]], 0.025, 0.16, M.steel);
    // Intake: sloped slats between floor and roof, in the slant of the opening.
    for (let k = 0; k < 11; k++) {
      const t = (k + 0.5) / 11, x = lerp(0.95, 2.95, t), z = lerp(0.15, -1.3, Math.min(1, t * 1.25));
      const y1 = body(x, Math.min(z, 0)) - 0.12, y0 = Math.max(top(x, z) + 0.02, y1 - 1.1);
      if (y1 - y0 > 0.12) bar([x * s, y0, z + 0.12], [x * s, y1, z], 0.05, 0.2, M.gear);
    }
    // White lip on the wing around the opening.
    shell(on([[2.12, 0.84], [0.45, 2.55], [0.1, 2.95], [-0.35, 3.24], [-2.7, 3.28], [-2.95, 3.06], [-0.35, 3.02], [0.12, 2.68], [1.82, 0.84]]), (x, z) => top(x, z) + 0.12, (x, z) => top(x, z) - 0.05, M.white, { cell: 0.6, round: 0.03 });
    shell(on([[1.8, 0.86], [0.12, 2.66], [-0.35, 3.0], [-1.1, 3.0], [-1.1, 0.86]]), (x, z) => top(x, z) + 0.05, (x, z) => top(x, z) - 0.05, M.dark, { cell: 0.7, round: 0 });
    // Seams and catches on the roof.
    for (const z of [-2.95, -4.7, -6.35]) cut([[z, 0.75], [z, bodyX(z) - 0.05]], [[z - 0.035, bodyX(z) - 0.05], [z - 0.035, 0.75]], 0.006, 0.05, M.gear, { round: 0 });
    for (const [z, x] of [[-3.1, 0.75], [-3.9, 1.2], [-6.9, 1.0]]) lathe([[0.09, 0], [0.09, 0.02], [0, 0.03]], x * s, body(x, z), z, M.gear, 'y', { segments: 14 });
    // Side fairing with its vent and thruster.
    shell(on([[-4.85, 3.0], [-5.25, 3.5], [-5.7, 3.62], [-8.2, 3.42], [-9.3, 3.2], [-9.6, 2.5], [-6, 2.7]]), (x, z) => Math.max(top(x, z) + 0.16, lerp(flankY(z) + 0.1, top(3.4, z), clamp((Math.abs(x) - 2.6) / 0.9))), (x, z) => top(x, z) - 0.05, M.white, { cell: 0.5, round: 0.05 });
    const fy = (x, z) => Math.max(top(x, z) + 0.16, lerp(flankY(z) + 0.1, top(3.4, z), clamp((x - 2.6) / 0.9)));
    for (let k = 0; k < 3; k++) bar([(2.98 + k * 0.13) * s, fy(2.98 + k * 0.13, -6.5) + 0.01, -6.5], [(2.95 + k * 0.13) * s, fy(2.95 + k * 0.13, -7.15) + 0.01, -7.15], 0.06, 0.04, M.black);
    const ty = fy(2.95, -7.8);
    lathe([[0.3, -0.05], [0.3, 0.06], [0.24, 0.09], [0.17, 0.05], [0.17, 0]], 2.95 * s, ty, -7.8, M.gear, 'y', { segments: 24 });
    cylinder(0.1, 0.06, 2.95 * s, ty + 0.03, -7.8, M.glow, 'y', { segments: 16 });
  });

  // MARK: Tail fins, leaning outward.
  both((s) => {
    const g = group(`Fin${side(s)}`, 1.62 * s, 1.18, 0);
    g.rotation.z = -0.515 * s;
    const face = (points, t, m, options = {}) => slab(points, -t / 2, t / 2, m, { parent: g, bevel: 0.03, ...options });
    face([[-5.95, 0.1], [-6.3, 0.75], [-9.35, 1.98], [-9.62, 1.96], [-9.85, 1.68], [-10.45, -0.05], [-6.4, -0.2]], 0.15, M.dark, { bevel: 0.05 });
    face([[-6.85, 0.05], [-7.3, 0.72], [-9.25, 1.62], [-9.5, 1.58], [-9.56, 1.36], [-9.18, 1.34], [-9.3, 0.0]], 0.2, M.white);
  });

  // MARK: Engine: slanted frame round five glowing slats.
  {
    const lean = (y, d = 0) => -10.05 - (1.1 - y) * 0.45 - d;
    const outline = (k) => [[-1.56 + k * 0.35, 1.22 - k], [1.56 - k * 0.35, 1.22 - k], [2.42 - k * 1.05, 0.55 - k * 0.3], [2.44 - k, 0.0 + k], [2.0 - k * 0.5, -0.16 + k], [1.45 + k * 0.2, 0.08 + k], [-1.45 - k * 0.2, 0.08 + k], [-2.0 + k * 0.5, -0.16 + k], [-2.44 + k, 0.0 + k], [-2.42 + k * 1.05, 0.55 - k * 0.3]];
    const ring = (k, d, z = null) => outline(k).map(([x, y]) => [x, y, z ?? lean(y, d)]);
    const band = (a, b, material, crease = 25) => {
      const tris = [];
      for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; tris.push([a[i], b[j], a[j]], [a[i], b[i], b[j]]); }
      soup(tris, material, null, root, crease);
    };
    M.dark.side = THREE.DoubleSide;
    band(ring(-0.02, 0, -9.3), ring(0, 0.1), M.dark);
    band(ring(0, 0.1), ring(0.05, 0.16), M.steel);
    band(ring(0.05, 0.16), ring(0.12, 0.12), M.dark);
    band(ring(0.12, 0.12), ring(0.15, 0.13), M.lamp);
    band(ring(0.15, 0.13), ring(0.22, -0.5), M.dark);
    const back = ring(0.2, -0.42);
    soup(back.slice(1, -1).map((p, i) => [back[0], back[i + 2], p]), M.black, 'EngineBack', root);
    for (let k = 0; k < 5; k++) {
      const y = 0.26 + k * 0.16, w = [2.05, 1.98, 1.78, 1.55, 1.3][k], z = lean(y, -0.18);
      box(w * 2, 0.07, 0.3, 0, y, z, M.glow, { turn: [0.15, 0, 0] });
      box(w * 2 + 0.06, 0.025, 0.42, 0, y + 0.06, z - 0.02, M.gear);
      for (let i = 0; i < 18; i++) box(0.022, 0.09, 0.3, lerp(-w, w, (i + 0.5) / 18), y, z - 0.03, M.gear);
    }
    both((s) => {
      for (const y of [0.35, 0.62]) bar([(2.12 - (y - 0.35) * 0.9) * s, y, lean(y, 0.08)], [(1.95 - (y - 0.35) * 0.9) * s, y + 0.17, lean(y + 0.17, 0.08)], 0.05, 0.05, M.lamp);
      box(0.5, 0.42, 0.45, 1.98 * s, -0.36, -10.5, M.steel, { bevel: 0.05 });
    });
    // Pale beam under the nozzle and dark deck with rods above it.
    box(2.6, 0.34, 0.5, 0, -0.27, -10.72, M.steel, { bevel: 0.07 });
    for (let k = 0; k < 16; k++) box(0.03, 0.36, 0.42, -1.2 + k * 0.16, -0.27, -10.76, M.gear);
    const deck = (z) => lerp(roofY(-8.1) + 0.06, 0.98, (-8.1 - z) / 2.9);
    shell([[-0.3, -8.1], [0.3, -8.1], [0.85, -10.95], [0.25, -11.05], [-0.25, -11.05], [-0.85, -10.95]], (x, z) => deck(z) + 0.08, (x, z) => deck(z) - 0.12, M.dark, { round: 0.03, cell: 0.7 });
    for (const x of [-0.14, -0.05, 0.05, 0.14]) bar([x, deck(-8.25) + 0.1, -8.25], [x, deck(-10.6) + 0.1, -10.6], 0.04, 0.05, M.steel);
    box(0.12, 0.08, 0.35, 0, deck(-10.8) + 0.1, -10.8, M.steel);
  }

  // MARK: Lower fuselage: a long keel from the nose to the hold, hollow behind.
  const keel = (z, h = 0) => {
    const w = F.w(z) + h, b = F.y(z) - h, t = F.top(z);
    return rounded([[-w * 0.7, b, 0.5], [w * 0.7, b, 0.5], [w, lerp(b, t, 0.55), 0.4], [w * 0.96, t], [-w * 0.96, t], [-w, lerp(b, t, 0.55), 0.4]], 0.02, 5).map(([x, y]) => [x, y, z]);
  };
  const KZ = [9.9, 9.5, 9, 8.4, 7.8, 7, 6.2, 5.4, 4.6, 3.8, 3, 2.2, 1.4, 0.6, -0.2, -1, -2, -3, -4, -5, -6, -7];
  skin(KZ.map((z) => keel(z)), M.under, { name: 'Keel', caps: [true, false] });
  for (const z of [6.6, 1.1, -5.9]) skin([keel(z, -0.02), keel(z, 0.012), keel(z - 0.05, 0.012), keel(z - 0.05, -0.02)], M.black, { caps: [false, false] });
  const under = (points, h, m, options = {}) => shell(points, (x, z) => F.y(z) + 0.1, (x, z) => F.y(z) - h, m, { cell: 0.6, round: 0.03, ...options });
  // Pale machinery down the middle: tapered tray, round hatch, pipes and rails.
  under([[0.3, 5.0], [0.95, 3.6], [0.85, 0.8], [0.62, -2.8], [-0.62, -2.8], [-0.85, 0.8], [-0.95, 3.6], [-0.3, 5.0]], 0.06, M.steel);
  under([[0.5, 2.6], [0.45, -2.3], [-0.45, -2.3], [-0.5, 2.6]], 0.11, M.gear);
  under([[0.14, 2.4], [0.14, 0.3], [-0.14, 0.3], [-0.14, 2.4]], 0.14, M.black);
  lathe([[0, -0.18], [0.4, -0.18], [0.44, -0.12], [0.5, -0.12], [0.55, -0.06], [0.55, 0.1]], 0, F.y(3.45), 3.45, M.gear, 'y', { segments: 32 });
  for (let k = 0; k < 6; k++) box(0.7 - Math.abs(k - 2.5) * 0.08, 0.03, 0.04, 0, F.y(3.45) - 0.19, 3.18 + k * 0.11, M.steel);
  cylinder(0.17, 0.08, 0, F.y(-0.8) - 0.12, -0.8, M.lamp, 'y', { segments: 20 });
  both((s) => {
    for (const r of [0, 0.1]) {
      const path = [[0.12 + r, 4.9], [0.35 + r, 4.55], [0.72 + r, 4.4], [0.82 + r, 3.3], [0.95 + r * 1.2, 1.5]].map(([x, z]) => [x * s, F.y(z) - 0.09, z]);
      for (let i = 1; i < path.length; i++) bar(path[i - 1], path[i], 0.06, 0.06, i % 2 ? M.steel : M.gear);
    }
    for (const x of [0.6, 0.72]) bar([x * s, F.y(2.5) - 0.09, 2.5], [x * s, F.y(-0.2) - 0.09, -0.2], 0.05, 0.05, M.steel);
    for (let k = 0; k < 11; k++) box(0.34, 0.08, 0.38, (0.9 + (k > 5 ? 0.05 : 0.2)) * s, F.y(0.6 - k * 0.5) - 0.02, 0.6 - k * 0.5, k % 3 ? M.steel : M.gear, { bevel: 0.03 });
    // Long pod holding the main gear, with a dark slot.
    loft([
      { z: -0.8, p: [[1.75 * s, -2.0], [2.0 * s, -2.0], [2.0 * s, -1.6], [1.75 * s, -1.6]] },
      { z: -1.7, p: [[1.4 * s, -2.42], [2.2 * s, -2.42], [2.36 * s, -1.5], [1.3 * s, -1.5]] },
      { z: -2.7, p: [[1.38 * s, -2.55], [2.22 * s, -2.55], [2.42 * s, -1.4], [1.25 * s, -1.4]] },
      { z: -4.6, p: [[1.38 * s, -2.55], [2.22 * s, -2.55], [2.42 * s, -1.4], [1.25 * s, -1.4]] },
      { z: -5.6, p: [[1.45 * s, -2.38], [2.15 * s, -2.38], [2.36 * s, -1.5], [1.3 * s, -1.5]] },
      { z: -6.6, p: [[1.7 * s, -2.05], [2.0 * s, -2.05], [2.1 * s, -1.6], [1.6 * s, -1.6]] },
    ], M.under, { radius: 0.3, steps: 4 });
    box(0.34, 0.08, 1.95, 1.82 * s, -2.55, -3.75, M.black, { bevel: 0.02 });
    // Cheek plates on the flank of the nose.
    bar([(F.w(6.6) - 0.03) * s, -0.9, 6.6], [(F.w(3.4) - 0.03) * s, -0.68, 3.4], 0.04, 0.03, M.gear);
    bar([1.42 * s, -1.2, 4.2], [1.72 * s, -1.78, 0.2], 0.05, 0.05, M.steel);
  });
  under([[0.32, -3.0], [0.32, -6.3], [-0.32, -6.3], [-0.32, -3.0]], 0.05, M.steel);
  for (const x of [-0.26, 0, 0.26]) bar([x, F.y(-4) - 0.07, -3.3], [x, F.y(-5) - 0.07, -6.1], 0.05, 0.05, M.gear);

  // MARK: Chin turret and its white cradle.
  loft([
    { z: 9.85, p: [[-0.5, -1.62], [0.5, -1.62], [0.55, -1.44], [-0.55, -1.44]] },
    { z: 9.0, p: [[-0.62, -1.68], [0.62, -1.68], [0.8, -1.5], [-0.8, -1.5]] },
    { z: 7.6, p: [[-0.55, -1.6], [0.55, -1.6], [0.9, -1.3], [-0.9, -1.3]] },
    { z: 6.2, p: [[-0.3, -1.34], [0.3, -1.34], [0.4, -1.2], [-0.4, -1.2]] },
  ], M.white, { radius: 0.04 });
  box(0.92, 0.5, 1.35, 0, -1.92, 8.45, M.gear, { bevel: 0.14 });
  lathe([[0, -0.52], [0.34, -0.52], [0.42, -0.44], [0.42, 0.44], [0.34, 0.52], [0, 0.52]], 0, -1.95, 8.7, M.dark, 'x', { segments: 28 });
  both((s) => {
    lathe([[0.3, 0], [0.3, 0.05], [0.12, 0.08], [0, 0.08]].map(([r, h]) => [r, h * s])[s > 0 ? 'slice' : 'reverse'](), 0.52 * s, -1.95, 8.7, M.steel, 'x', { segments: 24 });
    slab([[9.2, -1.6], [9.05, -2.05], [8.1, -2.12], [7.5, -1.6]], 0.6 * s, 0.66 * s, M.under, { bevel: 0.015 });
    for (const y of [-1.55, -1.68, -1.81]) bar([0.42 * s, y - 0.12, 7.85], [0.5 * s, y + 0.12, 6.55], 0.05, 0.05, M.steel);
  });
  box(0.4, 0.34, 0.5, 0, -1.94, 9.3, M.black, { bevel: 0.08 });
  for (const x of [-0.12, 0.12]) {
    lathe([[0, 0], [0.1, 0], [0.1, 0.35], [0.075, 0.4], [0.075, 0.95], [0.09, 1.0], [0.09, 1.1], [0, 1.1]], x, -1.94, 9.45, M.gear, 'z', { segments: 12 });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; cylinder(0.02, 1.4, x + Math.cos(a) * 0.055, -1.94 + Math.sin(a) * 0.055, 10.15, M.steel, 'z', { segments: 6 }); }
    lathe([[0.05, 0], [0.085, 0.02], [0.085, 0.08], [0.05, 0.1]], x, -1.94, 10.6, M.gear, 'z', { segments: 12 });
  }

  // MARK: Under the wings: a gun on a pylon, and a missile rack.
  both((s) => {
    const x = 3.65, y = low(x, -1);
    loft([
      { z: 0.6, p: [[(x - 0.2) * s, y - 0.12], [(x + 0.2) * s, y - 0.12], [(x + 0.24) * s, y + 0.3], [(x - 0.24) * s, y + 0.3]] },
      { z: -2.7, p: [[(x - 0.2) * s, low(x, -2.7) - 0.22], [(x + 0.2) * s, low(x, -2.7) - 0.22], [(x + 0.22) * s, y], [(x - 0.22) * s, y]] },
      { z: -4.6, p: [[(x - 0.08) * s, low(x, -4.6) - 0.1], [(x + 0.08) * s, low(x, -4.6) - 0.1], [(x + 0.1) * s, y - 0.1], [(x - 0.1) * s, y - 0.1]] },
    ], M.under, { radius: 0.05 });
    slab([[-0.6, y], [-0.7, y - 0.55], [-1.3, y - 0.55], [-1.7, y]], (x - 0.09) * s, (x + 0.09) * s, M.white, { bevel: 0.03 });
    box(0.3, 0.32, 1.1, x * s, y - 0.72, -1.05, M.gear, { bevel: 0.06 });
    box(0.36, 0.14, 0.5, x * s, y - 0.72, -1.25, M.steel, { bevel: 0.03 });
    cylinder(0.14, 0.36, (x + 0.16) * s, y - 0.75, -1.5, M.black, 'x', { segments: 16 });
    lathe([[0, 0], [0.1, 0], [0.1, 0.3], [0.05, 0.36], [0.05, 1.1], [0.07, 1.14], [0.07, 1.26], [0, 1.26]], x * s, y - 0.72, -0.5, M.steel, 'z', { segments: 12 });
    box(0.05, 0.05, 0.8, x * s, y - 0.86, -0.2, M.gear);
    const mx = 5.45;
    loft([
      { z: -2.5, p: [[(mx - 0.1) * s, low(mx, -2.5) - 0.04], [(mx + 0.1) * s, low(mx, -2.5) - 0.04], [(mx + 0.12) * s, low(mx, -2.5) + 0.12], [(mx - 0.12) * s, low(mx, -2.5) + 0.12]] },
      { z: -4, p: [[(mx - 0.26) * s, low(mx, -4) - 0.1], [(mx + 0.26) * s, low(mx, -4) - 0.1], [(mx + 0.32) * s, low(mx, -4) + 0.12], [(mx - 0.32) * s, low(mx, -4) + 0.12]] },
      { z: -6.85, p: [[(mx - 0.22) * s, low(mx, -6.85) - 0.18], [(mx + 0.22) * s, low(mx, -6.85) - 0.18], [(mx + 0.26) * s, low(mx, -6.85) + 0.12], [(mx - 0.26) * s, low(mx, -6.85) + 0.12]] },
    ], M.dark, { radius: 0.05 });
    for (const e of [-0.17, 0.17]) {
      const z = -4.3, yy = low(mx, z) - 0.24;
      lathe([[0, 1.0], [0.05, 0.85], [0.1, 0.55], [0.1, -0.85], [0.07, -0.95], [0, -0.95]], (mx + e) * s, yy, z, M.steel, 'z', { segments: 12 });
      for (const a of [0.3, -0.7]) lathe([[0.1, 0], [0.115, 0.02], [0.115, 0.08], [0.1, 0.1]], (mx + e) * s, yy, z + a, M.hazard, 'z', { segments: 12 });
      for (const t of [0.8, 2.35]) box(0.32, 0.015, 0.2, (mx + e) * s, yy, z - 0.8, M.gear, { turn: [0, 0, t] });
    }
    box(0.36, 0.05, 0.5, (mx - 0.5) * s, low(mx - 0.5, -6.4) - 0.04, -6.4, M.white, { bevel: 0.02 });
  });

  // MARK: Tail around the hold: flanks each side of the sloping door, and the beam above it.
  const doorY = (z) => lerp(-2.08, -0.56, (-7 - z) / 3);
  both((s) => {
    const p = (z) => { const b = doorY(z); return [[1.46 * s, b], [2.0 * s, b], [2.3 * s, Math.min(b + 0.4, -0.05)], [2.28 * s, 0.2], [1.46 * s, 0.2]]; };
    loft([-7, -8, -9, -10.05].map((z) => ({ z, p: p(z) })), M.dark, { radius: 0.12, steps: 3 });
    for (const z of [-7.55, -9.55]) {
      box(0.18, 0.12, 0.34, 1.62 * s, doorY(z) - 0.02, z, M.gear, { bevel: 0.03 });
      box(0.1, 0.1, 0.24, 1.5 * s, doorY(z) - 0.06, z, M.navRed);
    }
  });
  box(3.1, 0.5, 0.36, 0, -0.32, -10.02, M.dark, { bevel: 0.05 });
  box(0.42, 0.12, 0.06, 0, -0.4, -10.22, M.lamp, { bevel: 0.02 });
  box(2.4, 0.1, 0.05, 0, -0.52, -10.2, M.steel);

  // MARK: Hold: white lined room, blue lockers, seen when the door is down.
  {
    const FLOOR = -1.98, z0 = -2.6;
    const ring = (z) => [[-1.12, FLOOR], [1.12, FLOOR], [1.42, -1.5], [1.42, -0.35], [0.7, 0.32], [-0.7, 0.32], [-1.42, -0.35], [-1.42, -1.5]].map(([x, y]) => [x, y, z]);
    const tris = [];
    const push = (a, b, c, toward) => {
      const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      tris.push(n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2] < 0 ? [a, c, b] : [a, b, c]);
    };
    const wall = (p, q, skip = []) => p.forEach((_, j) => {
      if (skip.includes(j)) return;
      const k = (j + 1) % p.length, m = [(p[j][0] + p[k][0]) / -2, -0.8 - (p[j][1] + p[k][1]) / 2, 0];
      push(p[j], p[k], q[k], m); push(p[j], q[k], q[j], m);
    });
    for (const [a, b] of [[z0, -4], [-4, -5.5], [-5.5, -7]]) wall(ring(a), ring(b));
    // Behind the hinge the floor and lower walls stop at the door.
    const tail = (z) => ring(z).map(([x, y, zz]) => [x, Math.max(y, doorY(z)), zz]);
    for (const [a, b] of [[-7, -8], [-8, -9], [-9, -9.85]]) wall(tail(a), tail(b), [0, 1, 7]);
    const end = ring(z0);
    end.forEach((p, j) => push([0, -0.8, z0], p, end[(j + 1) % end.length], [0, 0, -1]));
    soup(tris, M.inside, 'Hold', root, 25);
    for (const z of version === 'titan' ? [-3.9, -5.5, -7.05] : [-7.05]) both((s) => {
      const path = [[1.1, FLOOR + 0.02], [1.36, -1.48], [1.36, -0.4], [0.68, 0.25]].map(([x, y]) => [x * s, y, z]);
      for (let i = 1; i < path.length; i++) bar(path[i - 1], path[i], 0.13, 0.16, M.hazard);
      bar([1.22 * s, -1.35, z - 0.12], [1.22 * s, -0.4, z - 0.12], 0.05, 0.05, M.gear);
    });
    if (version === 'titan') both((s) => {
      for (const z of [-3.2, -4.7, -6.3]) {
        bar([1.12 * s, -1.86, z], [1.39 * s, -1.42, z], 1.0, 0.05, M.blue);
        for (let k = 0; k < 3; k++) bar([(1.13 + k * 0.08) * s, -1.79 + k * 0.13, z - 0.4], [(1.13 + k * 0.08) * s, -1.79 + k * 0.13, z + 0.4], 0.02, 0.03, M.black);
        box(0.08, 0.55, 1.05, 1.39 * s, -0.8, z, M.white, { bevel: 0.03 });
        for (const e of [-0.32, 0, 0.32]) box(0.1, 0.6, 0.05, 1.37 * s, -0.8, z + e, M.black);
      }
      box(0.06, 1.2, 0.35, 1.38 * s, -0.95, -2.95, M.blue);
      box(0.05, 0.14, 0.12, 1.34 * s, -0.7, -2.95, M.screen);
    });
    if (version !== 'warlock') for (let k = 0; k < 4; k++) box(0.16, 0.03, 0.8, 0, 0.3, -3.3 - k * 1.7, M.lamp);
    for (const x of [-0.3, 0.3]) for (let k = 0; k < 4; k++) box(0.34, 0.02, 0.85, x, FLOOR + 0.01, -3.3 - k * 1.05, M.gear);
    box(0.8, 1.75, 0.1, 0, -1.08, z0 - 0.05, M.gear, { bevel: 0.05 });
    box(0.55, 0.5, 0.04, 0, -1.4, z0 - 0.12, M.hazard);
    box(0.42, 0.26, 0.05, 0, 0.05, z0 - 0.1, M.screen);
    if (version === 'titan') for (const [x, z, h] of [[-0.62, -3.4, 0.9], [-0.62, -4.45, 0.6], [0.62, -3.4, 0.6]]) {
      box(0.92, h, 0.95, x, FLOOR + h / 2 + 0.02, z, M.cabin, { bevel: 0.06 });
      for (const e of [-0.36, 0.36]) box(0.96, h + 0.03, 0.09, x, FLOOR + h / 2 + 0.02, z + e, M.black);
    }
    if (version === 'stalker') both((s) => {
      // Three cells a side: white doors swollen at the foot, a tall window, the lit lock, a dark end panel.
      for (let k = 0; k < 3; k++) {
        const z = -3.35 - k * 1.22, face = 0.6;
        prism([[1.4, FLOOR + 0.02], [face - 0.08, FLOOR + 0.02], [face - 0.08, -1.62], [face, -1.35], [face + 0.06, -0.1], [1.2, -0.1]].map(([x, y]) => [x * s, y]), z - 0.58, z + 0.58, M.white, { bevel: 0.03 });
        slab([[z + 0.12, -0.28], [z - 0.2, -0.28], [z - 0.2, -0.85], [z - 0.05, -1.02], [z + 0.12, -0.9]], (face - 0.02) * s, (face + 0.1) * s, M.black, { bevel: 0.02 });
        box(0.03, 0.5, 0.05, (face + 0.0) * s, -0.55, z - 0.27, M.navRed); box(0.06, 1.7, 0.2, (face - 0.0) * s, -1.0, z - 0.45, M.gear, { bevel: 0.02 });
        for (let i = 0; i < 6; i++) box(0.02, 0.1, 0.2, (face - 0.035) * s, -0.4 - i * 0.24, z - 0.45, i % 2 ? M.hazard : M.black, { turn: [0.5, 0, 0] });
        box(0.5, 0.08, 1.1, 1.0 * s, -0.06, z, M.black); box(0.05, 0.05, 0.9, (face + 0.12) * s, -0.02, z, M.lamp);
      }
      box(0.72, 1.8, 0.14, 1.02 * s, -1.04, -6.46, M.gear, { bevel: 0.03 }); box(0.5, 0.5, 0.04, 1.02 * s, -0.75, -6.55, M.steel);
      for (let i = 0; i < 6; i++) box(0.5, 0.04, 0.05, 1.02 * s, -1.25 - i * 0.09, -6.55, M.black); box(0.24, 0.1, 0.04, 1.02 * s, -0.28, -6.55, M.screen);
    });
    if (version === 'warlock') {
      // Pulse device: nested rings from the door to the core, light panels, hazard marks, a gangway.
      const Y = -0.83, ring2 = (z, r0, r1, d, m, n = 40) => lathe([[r0, -d / 2], [r1, -d / 2], [r1, d / 2], [r0, d / 2], [r0, -d / 2]], 0, Y, z, m, 'z', { segments: n });
      ring2(-6.7, 0.92, 1.16, 0.3, M.dark); ring2(-6.45, 0.98, 1.14, 0.2, M.steel); ring2(-5.6, 0.86, 1.16, 0.7, M.gear); ring2(-4.7, 0.76, 1.12, 0.8, M.dark); ring2(-4.2, 0.62, 1.05, 0.2, M.hazard); ring2(-3.95, 0.46, 0.98, 0.3, M.gear); ring2(-3.7, 0.4, 0.5, 0.3, M.steel);
      for (let i = 0; i < 32; i++) { const a = ((i + 0.5) / 32) * Math.PI * 2; if (Math.sin(a) < -0.8) continue; box(0.13, 0.13, 0.03, Math.cos(a) * 1.03, Y + Math.sin(a) * 1.03, -6.87, M.screen, { turn: [0, 0, a] }); }
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; box(0.1, 0.24, 0.5, Math.cos(a) * 0.84, Y + Math.sin(a) * 0.84, -5.6, i % 4 ? M.black : M.red, { turn: [0, 0, a + Math.PI / 2], bevel: 0.02 }); box(0.05, 0.12, 0.03, Math.cos(a) * 0.72, Y + Math.sin(a) * 0.72, -4.32, i % 2 ? M.black : M.yellow, { turn: [0, 0, a + 0.6] }); }
      for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; box(0.08, 0.08, 0.05, Math.cos(a) * 0.53, Y + Math.sin(a) * 0.53, -4.12, M.lamp); bar([Math.cos(a) * 0.98, Y + Math.sin(a) * 0.98, -5.2], [Math.cos(a) * 0.8, Y + Math.sin(a) * 0.8, -4.3], 0.05, 0.05, i % 2 ? M.red : M.yellow); }
      lathe(Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * Math.PI; return [Math.cos(a) * 0.38, Math.sin(a) * 0.38]; }), 0, Y, -3.6, M.pulse, 'z', { segments: 28 });
      box(0.7, 0.06, 3.0, 0, FLOOR + 0.24, -5.6, M.inside, { bevel: 0.02 }); both((s) => { for (let i = 0; i < 5; i++) box(0.05, 0.03, 0.05, 0.31 * s, FLOOR + 0.28, -4.5 - i * 0.6, M.lamp); box(0.05, 0.3, 0.05, 1.3 * s, -0.4, -6.9, M.navRed); });
    }
  }

  // MARK: Cargo door, hinged at the front, lying in the slope of the tail.
  {
    const ramp = group('Ramp', 0, -2.06, -7.02);
    ramp.rotation.x = -Math.atan2(3, 1.52);
    const L = 3.3;
    box(2.84, L, 0.12, 0, L / 2, -0.02, M.dark, { parent: ramp, bevel: 0.03 });
    box(2.5, L - 0.5, 0.03, 0, L / 2, -0.09, M.under, { parent: ramp, bevel: 0.01 });
    box(2.6, 0.05, 0.02, 0, L - 0.42, -0.1, M.black, { parent: ramp });
    // Inner face: pale tread with a hazard lip.
    box(2.3, L - 0.5, 0.03, 0, L / 2 - 0.12, 0.05, M.inside, { parent: ramp });
    for (let k = 0; k < 18; k++) for (const e of [-0.8, 0.8]) box(0.5, 0.05, 0.02, e, 0.3 + k * 0.145, 0.07, M.hazard, { parent: ramp });
    for (let k = 0; k < 8; k++) box(0.14, 0.24, 0.02, -1.1 + k * 0.315, L - 0.18, 0.05, M.red, { parent: ramp, turn: [0, 0, 0.5] });
    for (const e of [-1, 1]) { box(0.06, L - 0.2, 0.1, 1.36 * e, L / 2, 0.06, M.gear, { parent: ramp }); cylinder(0.07, 0.6, 0.8 * e, 0, 0, M.steel, 'x', { parent: ramp, segments: 12 }); }
  }

  // MARK: Landing gear on wheels; everything touches the ground at y = −3.4.
  const wheel = (g, x, y, z, r, w) => {
    lathe([[r * 0.55, -w / 2], [r * 0.9, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.9, w / 2], [r * 0.55, w / 2]], x, y, z, M.black, 'x', { parent: g, segments: 22 });
    lathe([[0, -w * 0.42], [r * 0.3, -w * 0.46], [r * 0.56, -w * 0.38], [r * 0.56, w * 0.38], [r * 0.3, w * 0.46], [0, w * 0.42]], x, y, z, M.steel, 'x', { parent: g, segments: 16 });
  };
  {
    const g = group('Gear_F', 0, -0.95, 5.1), D = 2.45;
    g.rotation.x = -Math.PI / 2;
    cylinder(0.12, 1.2, 0, -0.6, 0, M.gear, 'y', { parent: g, segments: 16 });
    cylinder(0.08, 1.0, 0, -1.55, 0, M.steel, 'y', { parent: g, segments: 14 });
    bar([0, -0.4, -0.5], [0, -1.15, -0.1], 0.08, 0.08, M.steel, { parent: g });
    bar([0, -1.2, 0.12], [0, -1.6, 0.26], 0.07, 0.05, M.gear, { parent: g });
    bar([0, -1.6, 0.26], [0, -2.0, 0.08], 0.07, 0.05, M.gear, { parent: g });
    cylinder(0.05, 0.5, 0, -D + 0.24, 0, M.steel, 'x', { parent: g, segments: 10 });
    for (const x of [-0.19, 0.19]) wheel(g, x, -D + 0.24, 0, 0.24, 0.16);
    box(0.16, 0.12, 0.08, 0, -1.0, 0.16, M.lamp, { parent: g });
  }
  for (const [n, s] of [['Gear_R', -1], ['Gear_L', 1]]) {
    const g = group(n, 1.82 * s, -2.0, -4.6), D = 1.4;
    g.rotation.x = -Math.PI / 2;
    cylinder(0.13, 0.75, 0, -0.35, 0, M.gear, 'y', { parent: g, segments: 16 });
    cylinder(0.09, 0.6, 0, -0.85, 0, M.steel, 'y', { parent: g, segments: 14 });
    bar([0, -D + 0.2, -0.3], [0, -D + 0.2, 0.3], 0.1, 0.12, M.gear, { parent: g });
    for (const z of [-0.24, 0.24]) for (const x of [-0.17, 0.17]) wheel(g, x, -D + 0.2, z, 0.2, 0.15);
  }

  return bake(THREE, root, {
    moving: ['Ramp', 'Gear_F', 'Gear_R', 'Gear_L'],
    share: { Gear_L: 'Gear_R' },
    keep: (x, y, z) => Math.abs(x) < 1.5 && z < -2.5 && z > -10.1 && y > -2.05 && y < 0.36,
    noShadow: ['Glass', 'Lamp', 'Screen', 'NavRed', 'Accent', 'Pulse'],
    maxEdge: 1.4,
    uv: (material, p, n) => {
      if (material.name === 'Quilt') return [p[2] / 2.7, p[0] / 2.7];
      const [x, y, z] = n.map(Math.abs), k = 4;
      return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / k);
    },
  });
}
