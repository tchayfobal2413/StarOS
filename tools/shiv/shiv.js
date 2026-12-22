// Grey's Market Shiv of the web app, modelled by hand from public views of the ship: the camera of each
// view was solved first, then every outline below was measured in metres. No game asset, texture, logo or
// lettering is used; the inside is partly invented.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). 37.5 m from nose to tail.
// Named nodes for the app: "Ramp" (cargo door hinged at its lower edge: −X swings its top down to the
// ground), "Gear_FR/FL" (nose legs folded forward; +X deploys them), "Gear_BR/BL" (folded up in the side
// housings; they swing outward about Z). The material "EngineGlow" lights up with engine power.

import { detailKit, bake, clamp, curve } from '../asgard/detail.js';

const lerp = (a, b, t) => a + (b - a) * t;

/** Worn painted metal, drawn here: seams, rivets, grime, scratches and chipped paint. Tiles every 4 m. */
function wornTexture(THREE) {
  const size = 1024, px = size / 4, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  /** Draws nine times so that whatever crosses an edge comes back on the other side. */
  const wrap = (x, y, r, draw) => { for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) { g.save(); g.translate(x + dx, y + dy); draw(); g.restore(); } };
  g.fillStyle = '#dcdad6';
  g.fillRect(0, 0, size, size);
  const panels = [];
  const split = (x, y, w, h, d) => {
    const X = w > 1.3 * px, Y = h > 1.3 * px;
    if (d > 4 || (!X && !Y) || (d > 1 && rnd() < 0.2)) { panels.push([x, y, w, h]); return; }
    const t = 0.3 + 0.4 * rnd();
    if (X && (!Y || w > h)) { const c = Math.round(t * w); split(x, y, c, h, d + 1); split(x + c, y, w - c, h, d + 1); } else { const c = Math.round(t * h); split(x, y, w, c, d + 1); split(x, y + c, w, h - c, d + 1); }
  };
  split(0, 0, size, size, 0);
  for (const [x, y, w, h] of panels) { const t = 212 + Math.floor(rnd() * 24); g.fillStyle = `rgb(${t},${t - 1},${t - 4})`; g.fillRect(x, y, w, h); }
  // Soft stains, darker and lighter.
  for (let i = 0; i < 150; i++) {
    const r = 20 + rnd() * 130, dark = rnd() < 0.62, a = 0.05 + rnd() * 0.1, sx = 0.4 + rnd(), turn = rnd() * 3;
    wrap(rnd() * size, rnd() * size, r * 2, () => { g.rotate(turn); g.scale(sx, 1); const f = g.createRadialGradient(0, 0, 0, 0, 0, r), c = dark ? '74,62,48' : '255,253,248'; f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(0.6, `rgba(${c},${a * 0.6})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(-r, -r, 2 * r, 2 * r); });
  }
  // Seams with a lit lower lip, rivets, dirt gathered along them, chips on their edges.
  for (const [x, y, w, h] of panels) {
    for (const [a, b, c, d] of [[x, y, w, 0], [x, y, 0, h]]) {
      const l = c || d;
      for (let i = 0; i < l; i += 5) { const n = rnd(); if (n < 0.5) { g.fillStyle = `rgba(52,44,36,${0.05 + rnd() * 0.12})`; g.beginPath(); g.ellipse(a + (c ? i : rnd() * 8 - 4), b + (d ? i : rnd() * 8 - 4), 3 + rnd() * 9, 3 + rnd() * 9, 0, 0, 7); g.fill(); } if (n > 0.93) { g.fillStyle = `rgba(255,255,252,${0.35 + rnd() * 0.4})`; g.beginPath(); g.ellipse(a + (c ? i : 3), b + (d ? i : 3), 1 + rnd() * 5, 1 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); } }
      g.fillStyle = 'rgba(24,22,20,0.72)'; g.fillRect(a - 1, b - 1, c || 2.2, d || 2.2);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(a + (d ? 1.5 : 0), b + (c ? 1.5 : 0), c || 1, d || 1);
      g.fillStyle = 'rgba(20,20,20,0.42)'; for (let i = 14; i < l - 8; i += 30) { g.beginPath(); g.arc(a + (c ? i : 8), b + (d ? i : 8), 1.6, 0, 7); g.fill(); }
    }
    if (w > 130 && h > 130 && rnd() < 0.5) { const q = 40 + rnd() * 40, X = x + 24 + rnd() * (w - q - 48), Y = y + 24 + rnd() * (h - q * 0.7 - 48); g.strokeStyle = 'rgba(24,22,20,0.5)'; g.lineWidth = 1.6; g.strokeRect(X, Y, q, q * 0.7); }
  }
  // Scratches, streaks, specks of bare metal and rust.
  for (let i = 0; i < 260; i++) { const l = 8 + rnd() * 60, a = rnd() * 3.1, light = rnd() < 0.6; wrap(rnd() * size, rnd() * size, 80, () => { g.rotate(a); g.fillStyle = light ? `rgba(255,255,255,${0.12 + rnd() * 0.25})` : `rgba(30,26,22,${0.1 + rnd() * 0.22})`; g.fillRect(0, 0, l, 0.8 + rnd()); }); }
  for (let i = 0; i < 420; i++) { const q = rnd(), c = q < 0.5 ? '40,32,25' : q < 0.75 ? '120,78,46' : '255,255,250', r = 0.8 + rnd() * 3.4, a = 0.15 + rnd() * 0.35; wrap(rnd() * size, rnd() * size, 6, () => { g.fillStyle = `rgba(${c},${a})`; g.beginPath(); g.ellipse(0, 0, r, r * (0.4 + rnd() * 0.6), rnd() * 3, 0, 7); g.fill(); }); }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.mimeType = 'image/jpeg';
  return t;
}

export function buildShiv(THREE) {
  const panels = wornTexture(THREE); // the scale is in the UVs, see bake below
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.58, ...extra });
  const M = {
    grey: mat('Grey', 0x6a6b6c, { map: panels }),
    dark: mat('Dark', 0x434447, { map: panels }),
    pale: mat('Pale', 0xa3a4a2, { map: panels }),
    tan: mat('Tan', 0xb09269, { map: panels, metalness: 0.12 }),
    brown: mat('Brown', 0x7d6448, { map: panels, metalness: 0.15 }),
    teal: mat('Teal', 0x7a9896, { map: panels, metalness: 0.15 }),
    green: mat('Green', 0x485f58, { map: panels, metalness: 0.15 }),
    slate: mat('Slate', 0x5d7272, { map: panels, metalness: 0.15 }),
    lime: mat('Lime', 0x43a56e, { map: panels, metalness: 0.1, roughness: 0.5 }),
    black: mat('Black', 0x121314, { roughness: 0.8 }),
    gear: mat('Gear', 0x3b3d40, { metalness: 0.6, roughness: 0.45 }),
    steel: mat('Steel', 0xbfc0bd, { map: panels, metalness: 0.75, roughness: 0.38 }),
    pipe: mat('Pipe', 0xb9bab6, { map: panels, metalness: 0.45, roughness: 0.5 }),
    yellow: mat('Yellow', 0xd9a92a, { metalness: 0.05, roughness: 0.6 }),
    red: mat('RedWire', 0x9e2f28, { metalness: 0.05, roughness: 0.6 }),
    white: mat('White', 0xd8d8d4, { map: panels, metalness: 0.1, roughness: 0.5 }),
    copper: mat('Copper', 0x8c6240, { metalness: 0.6, roughness: 0.4 }),
    glass: mat('Glass', 0x47524c, { metalness: 0.4, roughness: 0.06, transparent: true, opacity: 0.36, side: THREE.DoubleSide }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xfff2da, emissiveIntensity: 1.7 }),
    ember: mat('Ember', 0xffb070, { emissive: 0xff7a28, emissiveIntensity: 1.2 }),
    screen: mat('Screen', 0x9fe0a0, { emissive: 0x4fa060, emissiveIntensity: 0.9 }),
    glow: mat('EngineGlow', 0xa8e6f5, { emissive: 0x4fc4e6, emissiveIntensity: 1.5 }),
    navRed: mat('NavRed', 0xff3a30, { emissive: 0xff2018, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'GreysShiv';

  /** detail.js helpers bound to a group, plus pipes, hazard strips and lathes that always face outward. */
  const kitFor = (base) => {
    const k = detailKit(THREE, base);
    const lathe = (profile, ...rest) => {
      let sum = 0;
      for (let i = 1; i < profile.length; i++) sum += (profile[i][0] + profile[i - 1][0]) * (profile[i][1] - profile[i - 1][1]);
      return k.lathe(sum < 0 ? [...profile].reverse() : profile, ...rest);
    };
    const tube = (points, r, m, { parent = base, rings = 0, sides = 8, smooth = 0.12, clamps = [] } = {}) => {
      const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', smooth);
      const len = path.getLength(), t = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(5, Math.ceil(len / Math.max(0.24, r * 2.2))), r, Math.min(sides, r < 0.04 ? 5 : r < 0.12 ? 8 : 12)).toNonIndexed(), m);
      t.userData.crease = 50;
      parent.add(t);
      const ring = (d, w, mm) => {
        const a = path.getPointAt(clamp(d / len)), b = path.getTangentAt(clamp(d / len)), g = k.group('Ring', a.x, a.y, a.z, parent);
        g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b);
        lathe([[r, -w], [r * 1.18, -w * 0.7], [r * 1.18, w * 0.7], [r, w]], 0, 0, 0, mm, 'y', { parent: g, segments: Math.min(sides, 10) });
      };
      if (rings) for (let d = rings / 2; d < len; d += rings) ring(d, 0.03, m);
      for (const c of clamps) ring(c * len, 0.07, M.gear);
      return t;
    };
    const hazard = (a, b, w, n, parent = base) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), c = Math.max(2, Math.round(A.distanceTo(B) / 0.2)), flat = Math.abs(n[1]) > 0.5;
      for (let i = 0; i < c; i++) k.bar(A.clone().lerp(B, i / c).toArray(), A.clone().lerp(B, (i + 1) / c).toArray(), flat ? w : 0.03, flat ? 0.03 : w, i % 2 ? M.yellow : M.black, { parent, bevel: 0 });
    };
    // Small parts keep plain corners: their chamfer would not be seen, and the file stays light.
    const box = (w, h, l, x, y, z, m, o = {}) => {
      if (Math.max(w, h, l) > 0.85) return k.box(w, h, l, x, y, z, m, o);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m);
      b.userData.crease = 20; b.position.set(x, y, z);
      if (o.turn) b.rotation.set(...o.turn);
      (o.parent ?? base).add(b);
      return b;
    };
    const bar = (a, b, w, h, m, o = {}) => k.bar(a, b, w, h, m, Math.min(w, h) < 0.13 ? { ...o, bevel: 0 } : o);
    return { ...k, lathe, tube, hazard, box, bar };
  };
  const K = kitFor(root);
  /** Builds the same thing on both sides: written for port, mirrored for starboard. */
  const both = (fn) => {
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      g.scale.x = s;
      root.add(g);
      fn(kitFor(g), s, g);
    }
  };
  const mirror = (p) => [...p, ...[...p].reverse().map(([x, ...r]) => [-x, ...r])];
  /** Loft given by its port half, bottom to top. */
  const hull = (zs, half, m, o = {}) => K.loft(zs.map((z) => ({ z, p: mirror(half(z)) })), m, { radius: 0.1, steps: 2, ...o });

  // MARK: Cockpit tub: chin, flared flanks, open top closed by the glass.
  const N = {
    w: curve([[18.98, 0.72], [18.5, 0.78], [17.55, 1.0], [14.72, 1.5], [13.3, 1.64], [11.3, 1.74]]),
    belt: curve([[18.98, -2.5], [18.86, -2.05], [18.5, -0.6], [17.85, -0.52], [15.16, 0.3], [13.3, 0.84], [12.5, 0.9]]),
    b: curve([[18.98, -3.12], [18.8, -3.34], [16, -3.34], [15.3, -2.9], [11, -2.9]]),
    top: curve([[18.5, -0.58], [15.27, 1.61], [13.91, 2.0], [10.49, 2.34], [8.29, 2.6], [6.58, 2.8], [2.36, 2.8]]),
    tw: curve([[18.5, 0.55], [15, 0.97], [14.1, 1.03], [11, 1.05], [6, 1.12]]),
  };
  const noseAt = (z, y) => { // half-width of the nose at a height
    const w = N.w(z), b = N.b(z);
    return y < -1.9 ? lerp(w * 0.8, w, clamp((y - b) / (-1.9 - b))) : lerp(w, w * 0.985, clamp((y + 1.9) / 2));
  };
  K.loft([18.98, 18.86, 18.5, 17.85, 17, 16, 15.2, 14.2, 13.2].map((z) => {
    const w = N.w(z), b = N.b(z), t = N.belt(z), f = lerp(t - 0.04, Math.min(t - 0.05, -0.75), clamp((18.3 - z) / 0.7)), m = Math.min(-1.9, t - 0.1);
    return { z, p: mirror([[w * 0.8, b, 0.08], [w, m, 0.12], [w * 0.985, t, 0.03], [w - 0.12, t, 0.03], [w - 0.16, f, 0.03]]) };
  }), M.grey, { radius: 0.05, steps: 2 });
  /** Plates laid on the flank of the nose; u = outline of [z, y]. */
  const flankOf = (k, at) => (points, h, m, o = {}) => {
    const g = k.group('Flank', 0, 0, 0);
    g.rotation.z = -Math.PI / 2;
    return k.shell(points.map(([z, y]) => [-y, z]), (u, z) => at(z, -u) + h, (u, z) => at(z, -u) - 0.05, m, { parent: g, cell: 0.9, round: 0.02, ...o });
  };
  const rect = (z0, z1, y0, y1) => [[z0, y1], [z1, y1], [z1, y0], [z0, y0]];
  both((k) => {
    const f = flankOf(k, noseAt);
    f([[18.42, -0.98], [16.72, -0.72], [17.15, -2.1], [18.62, -2.28]], 0.035, M.green);
    f([[18.3, -1.1], [16.95, -0.9], [17.25, -1.98], [18.45, -2.13]], 0.06, M.green, { round: 0.03 });
    f([[16.62, -0.82], [16.3, -0.98], [16.85, -2.35], [18.6, -2.5], [18.6, -2.4], [17.0, -2.22]], 0.03, M.teal);
    for (let i = 0; i < 7; i++) f([[16.8 + i * 0.055, -0.82 - i * 0.18], [16.72 + i * 0.055, -0.82 - i * 0.18], [16.75 + i * 0.055, -0.95 - i * 0.18], [16.83 + i * 0.055, -0.95 - i * 0.18]], 0.08, M.steel, { round: 0 });
    f([[16.0, -0.35], [14.1, 0.1], [14.1, -2.7], [15.3, -2.75], [16.5, -2.5]], 0.03, M.pale);
    f([[14.0, 0.45], [13.3, 0.6], [13.3, -2.7], [14.0, -2.7]], 0.02, M.grey);
    // Brown jaw with its vents.
    f([[18.95, -2.52], [17.7, -2.5], [17.55, -2.8], [17.6, -3.28], [18.85, -3.28]], 0.04, M.brown);
    f(rect(18.4, 17.85, -3.0, -2.75), 0.06, M.black);
    for (let i = 0; i < 4; i++) f(rect(18.35 - i * 0.13, 18.29 - i * 0.13, -2.97, -2.78), 0.08, M.brown, { round: 0 });
    f(rect(17.3, 16.9, -2.9, -2.65), 0.03, M.pale);
    // Rib along the canopy, screws.
    for (const [a, b] of [[[18.45, -0.55], [15.2, 0.32]], [[15.2, 0.32], [13.3, 0.86]]]) k.bar([noseAt(a[0], a[1]) - 0.02, a[1], a[0]], [noseAt(b[0], b[1]) - 0.02, b[1], b[0]], 0.12, 0.12, M.grey);
    for (let i = 0; i < 6; i++) f(rect(17.6 - i * 0.7, 17.5 - i * 0.7, -0.5 + i * 0.2, -0.45 + i * 0.2), 0.06, M.steel, { round: 0 });
    for (const [z, y] of [[18.55, -1.5], [18.5, -1.1], [16.1, -2.6], [15.2, -2.5], [14.4, -2.3], [14.4, -0.4], [15.6, -0.6]]) f(rect(z, z - 0.07, y - 0.035, y + 0.035), 0.05, M.steel, { round: 0 });
    // Stencil-like code: plain blocks.
    for (let i = 0; i < 6; i++) if (i !== 2) f(rect(16.45 - i * 0.17, 16.33 - i * 0.17, -2.45 + i * 0.03, -2.3 + i * 0.03), 0.045, M.white, { round: 0 });
  });
  // Front face, leaning back.
  {
    const g = K.group('Face', 0, -1.55, 18.76), P = { parent: g };
    g.rotation.x = -0.236;
    K.box(1.3, 1.95, 0.1, 0, 0.02, 0, M.grey, { ...P, bevel: 0.04 });
    K.box(1.2, 0.72, 0.05, 0, 0.6, 0.06, M.pale, { ...P, bevel: 0.02 });
    K.box(1.12, 0.92, 0.06, 0, -0.27, 0.06, M.green, { ...P, bevel: 0.04 });
    K.box(0.96, 0.74, 0.08, 0, -0.27, 0.07, M.teal, { ...P, bevel: 0.03 });
    for (const x of [-0.42, -0.14, 0.14, 0.42]) for (const y of [-0.71, 0.17]) K.box(0.14, 0.06, 0.05, x, y, 0.1, M.pale, P);
    for (const x of [-0.53, 0.53]) for (const y of [-0.5, -0.27, -0.04]) K.box(0.05, 0.14, 0.05, x, y, 0.1, M.pale, P);
    K.box(0.26, 0.26, 0.05, 0.22, 0.55, 0.09, M.gear, P);
    K.lathe([[0.09, 0], [0.09, 0.03], [0.04, 0.04], [0, 0.02]], 0.22, 0.55, 0.11, M.steel, 'z', { ...P, segments: 14 });
    for (const s of [-1, 1]) { K.bar([0.64 * s, 0.95, 0.03], [0.67 * s, -0.95, 0.03], 0.08, 0.1, M.grey, P); for (const y of [0.32, 0.22, -0.8, -0.9]) K.box(0.07, 0.05, 0.05, 0.54 * s, y, 0.09, M.steel, P); }
    // Jaw: brown frame round a deep slot with a roller.
    K.box(1.5, 0.18, 0.3, 0, -1.02, 0.02, M.brown, { ...P, bevel: 0.05 });
    K.box(1.5, 0.26, 0.34, 0, -1.75, 0.08, M.brown, { ...P, bevel: 0.06 });
    for (const s of [-1, 1]) K.box(0.2, 0.9, 0.34, 0.68 * s, -1.38, 0.06, M.brown, { ...P, bevel: 0.06 });
    K.box(1.2, 0.6, 0.05, 0, -1.36, -0.1, M.black, P);
    K.cylinder(0.17, 1.16, 0, -1.46, -0.02, M.brown, 'x', { ...P, segments: 18 });
    K.box(1.14, 0.05, 0.12, 0, -1.2, 0, M.gear, P);
    for (const x of [-0.12, 0.12]) K.box(0.08, 0.05, 0.05, x, -1.14, 0.06, M.lamp, P);
    K.box(0.5, 0.09, 0.05, 0, -1.76, 0.26, M.steel, P);
  }
  // Glass and its frame.
  {
    const A = [0.58, -0.56, 18.46], B = [0.97, 1.55, 15.3], C = [0.72, -0.5, 18.1], D = [1.5, 0.3, 15.16], E = [1.62, 0.86, 13.3], F = [1.05, 1.76, 14.25];
    const m = (p) => [-p[0], p[1], p[2]], tris = [[A, B, m(B)], [A, m(B), m(A)]];
    for (const f of [(p) => p, m]) tris.push([f(A), f(C), f(D)], [f(A), f(D), f(B)], [f(B), f(D), f(F)], [f(D), f(E), f(F)]);
    K.soup(tris, M.glass, 'Canopy', root);
    both((k) => { for (const [a, b, w] of [[A, B, 0.17], [B, F, 0.17], [F, E, 0.2], [C, D, 0.08], [D, E, 0.08], [A, C, 0.12]]) k.bar(a, b, w, w * 0.8, M.grey); });
    K.bar(A, m(A), 0.12, 0.12, M.grey); K.bar(B, m(B), 0.2, 0.14, M.grey);
    // Cockpit: floor, seat, consoles, tangle of wires, struts.
    K.box(2.5, 0.05, 3.4, 0, -0.72, 15.2, M.brown); K.box(0.9, 0.05, 1.6, 0, -0.69, 16.6, M.black);
    both((k) => {
      // Padded walls, pipes and boxes along the sides.
      for (let i = 0; i < 5; i++) { const z = 16.3 - i * 0.6; k.box(0.1, 0.7, 0.54, N.w(z) - 0.22, -0.32 + i * 0.09, z, i % 2 ? M.gear : M.brown, { turn: [0, 0.18, 0] }); }
      for (const y of [-0.05, 0.08]) k.tube([[0.72, y - 0.45, 17.5], [1.12, y - 0.1, 16.2], [1.28, y + 0.12, 15.0], [1.36, y + 0.4, 13.7]], 0.035, y > 0 ? M.pipe : M.red, { sides: 6 });
      k.box(0.36, 0.42, 0.4, 0.72, -0.38, 17.1, M.gear); k.box(0.3, 0.05, 0.3, 0.7, -0.15, 17.05, M.ember); k.box(0.2, 0.5, 0.26, 0.42, -0.45, 16.2, M.white);
      k.box(0.3, 0.5, 0.3, 1.1, 0.75, 13.8, M.gear); k.box(0.24, 0.3, 0.05, 1.1, 0.78, 13.97, M.screen); k.tube([[0.9, 1.6, 13.75], [0.98, 1.0, 13.9], [0.85, 0.3, 13.85]], 0.03, M.black, { sides: 6, smooth: 0.4 });
      k.bar([0.35, 0.05, 14.55], [0.32, 1.0, 14.45], 0.08, 0.12, M.white); k.tube([[0.18, 0.95, 14.55], [0.2, 0.5, 14.66], [0.12, 0.1, 14.8]], 0.03, M.red, { sides: 5 });
    });
    K.box(0.62, 0.16, 0.65, 0, 0.02, 14.9, M.gear, { bevel: 0.05 });
    K.box(0.6, 1.0, 0.16, 0, 0.52, 14.52, M.gear, { bevel: 0.06 });
    K.box(0.34, 0.26, 0.14, 0, 1.12, 14.48, M.brown, { bevel: 0.04 });
    K.box(0.36, 0.7, 0.5, 0, -0.4, 14.9, M.black);
    K.box(0.42, 0.5, 0.3, 0, -0.42, 16.7, M.gear, { bevel: 0.05 });
    K.box(0.6, 0.3, 0.05, 0, -0.05, 16.75, M.screen, { turn: [0.5, 0, 0] });
    K.box(3.0, 1.1, 0.08, 0, 0.3, 13.5, M.brown); K.box(2.3, 1.1, 0.08, 0, 1.3, 13.52, M.brown); both((k) => { k.box(0.06, 0.06, 0.5, 0.6, 1.72, 13.8, M.ember); k.box(0.7, 0.9, 0.07, 1.05, 0.4, 13.58, M.white, { bevel: 0.04 }); });
    K.box(1.3, 1.2, 0.12, 0, 0.9, 13.64, M.gear);
    for (let i = 0; i < 5; i++) K.box(1.2, 0.06, 0.06, 0, 0.45 + i * 0.22, 13.74, M.black);
    K.tube([[-0.5, 0.5, 13.8], [-0.5, 1.2, 13.85], [-0.2, 1.4, 13.9], [0.25, 1.35, 13.85]], 0.045, M.yellow, { smooth: 0.4, sides: 8 });
    for (let i = 0; i < 7; i++) K.tube([[-0.15 + i * 0.09, 1.3 - (i % 3) * 0.05, 13.85], [-0.2 + i * 0.1, 0.8, 14.02 + (i % 2) * 0.05], [-0.1 + i * 0.07, 0.35, 13.95], [-0.2 + i * 0.09, -0.3, 14.1]], 0.022, i % 3 ? M.red : M.black, { smooth: 0.5, sides: 5 });
    both((k) => {
      k.box(0.34, 0.5, 1.7, 1.02, -0.45, 15.2, M.gear, { bevel: 0.05 });
      k.box(0.3, 0.05, 1.2, 1.02, -0.18, 15.2, M.pale);
      for (let i = 0; i < 5; i++) k.box(0.06, 0.05, 0.06, 0.94 + (i % 2) * 0.14, -0.14, 14.8 + i * 0.2, i % 2 ? M.ember : M.screen);
      k.box(0.38, 0.26, 0.05, 0.62, 0.0, 16.3, M.screen, { turn: [0.4, -0.5, 0] });
      k.tube([[0.72, 0.2, 13.8], [0.72, 1.55, 13.85]], 0.03, M.red, { sides: 6 });
      k.tube([[0.5, -0.4, 18.0], [0.8, 0.6, 16.6], [0.95, 1.4, 15.3]], 0.025, M.yellow, { smooth: 0.4, sides: 6 });
      k.bar([0.4, 0.1, 14.7], [0.45, 0.1, 15.25], 0.1, 0.08, M.gear);
      for (let i = 0; i < 6; i++) k.box(0.05, 0.8, 0.06, 1.38, 0.2, 13.75 + i * 0.12, M.black);
    });
  }

  // MARK: Upper fuselage: bands of salvaged plates, each its own colour.
  const T = curve([[13.9, 2.0], [10.49, 2.34], [8.29, 2.6], [6.58, 2.8], [2.4, 2.8]]);
  const front = (z) => { const t = T(z), g = clamp((13.3 - z) / 4); return [[1.74, -0.6], [1.74, 0], [lerp(1.66, 1.78, g), t - 1.18, 0.12], [N.tw(z), t, 0.16]]; };
  const band = (z0, z1, m, h = 0) => hull([z0, (z0 + z1) / 2, z1], (z) => front(z).map(([x, y, r]) => [x + h, y + (y > 1 ? h : 0), r]), m, { radius: 0.12 });
  hull([14.2, 13.75, 13.3], (z) => [[1.5, 1.3 - (z - 13.3) * 0.1], [lerp(1.5, 1.2, (z - 13.3) / 0.9), 1.6], [1.03, T(z), 0.1]], M.grey);
  band(13.3, 11.05, M.grey); band(11.05, 10.4, M.grey, 0.03); band(10.4, 8.2, M.green); band(8.2, 6.6, M.grey, 0.04); band(6.6, 2.3, M.tan, 0.02);
  // Tan roof hatch, side plates by the canopy.
  const roof = (x0, x1, z0, z1, h, m, o = {}) => K.shell([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], (x, z) => T(z) + h, (x, z) => T(z) - 0.08, m, { cell: 1.2, round: 0.03, ...o });
  roof(-0.92, 0.92, 13.75, 11.15, 0.07, M.tan);
  roof(-0.24, 0.24, 12.35, 11.75, 0.1, M.gear); roof(-0.14, 0.14, 12.25, 11.85, 0.13, M.black);
  K.bar([-0.7, T(14) + 0.06, 14.05], [0.7, T(14) + 0.06, 14.05], 0.1, 0.06, M.steel);
  roof(-0.95, 0.95, 10.95, 10.5, 0.06, M.dark);
  roof(-0.95, -0.1, 10.2, 8.3, 0.03, M.green); roof(-0.1, 0.95, 10.2, 8.3, 0.03, M.teal);
  roof(-0.5, 0.5, 7.9, 6.9, 0.07, M.pale);
  const upAt = (z, y) => { const p = front(z); for (let i = 1; i < 4; i++) if (y <= p[i][1]) return lerp(p[i - 1][0], p[i][0], (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1])); return p[3][0]; };
  both((k) => {
    const f = flankOf(k, upAt);
    f([[13.75, 1.75], [11.35, 2.02], [11.6, 1.35], [12.9, 1.05]], 0.05, M.tan);
    f([[13.6, 1.66], [11.55, 1.9], [11.75, 1.42], [12.85, 1.16]], 0.075, M.tan);
    f([[13.2, 0.75], [11.3, 1.25], [10.3, 1.35], [8.25, 1.45], [8.25, 0.4], [10.6, 0.35], [13.2, 0.1]], 0.05, M.tan);
    f(rect(8.0, 7.2, 1.85, 2.5), 0.08, M.pale); f(rect(7.68, 7.5, 2.1, 2.28), 0.1, M.black);
    f(rect(6.5, 6.2, 1.9, 2.0), 0.05, M.black);
    for (let i = 0; i < 7; i++) { f(rect(13.2 - i * 0.24, 13.13 - i * 0.24, 1.13 + i * 0.045, 1.18 + i * 0.045), 0.09, M.steel, { round: 0 }); f(rect(13.3 - i * 0.28, 13.23 - i * 0.28, 1.76 + i * 0.03, 1.81 + i * 0.03), 0.07, M.steel, { round: 0 }); }
    // Twin roll bars tied by rungs, floodlights, taped wires.
    for (const z of [9.55, 8.62]) k.tube([[0, T(z) + 0.42, z], [1.1, T(z) + 0.42, z], [1.42, T(z) + 0.24, z], [1.98, 1.65, z], [2.2, 1.2, z], [2.28, 0.55, z]], 0.095, M.pipe, { smooth: 0.08, clamps: [0.12, 0.62] });
    for (const [x, y] of [[0.45, 2.92], [1.5, 2.72], [1.88, 1.9]]) k.bar([x, y, 9.55], [x, y, 8.62], 0.09, 0.09, M.pipe);
    k.tube([[2.28, 0.55, 9.55], [2.5, 0.6, 10.6], [2.62, 0.5, 11.2], [2.66, 0.1, 11.25]], 0.08, M.pipe);
    k.tube([[2.28, 0.7, 8.62], [2.4, 0.75, 8.2], [2.4, 0.3, 8.0]], 0.08, M.pipe);
    k.lathe([[0.17, -0.32], [0.2, -0.3], [0.2, 0.1], [0.25, 0.14], [0.25, 0.3], [0.21, 0.32]], 0.92, T(9.1) + 0.72, 9.1, M.tan, 'z', { segments: 24 });
    k.lathe([[0.215, 0], [0.1, 0.02], [0, 0.03]], 0.92, T(9.1) + 0.72, 9.4, M.lamp, 'z', { segments: 24 });
    for (let i = 0; i < 4; i++) k.box(0.42, 0.03, 0.05, 0.92, T(9.1) + 0.62 + i * 0.065, 9.0, M.brown);
    k.box(0.2, 0.3, 0.2, 0.92, T(9.1) + 0.42, 9.05, M.gear);
    k.tube([[0.95, T(9) + 0.62, 8.8], [1.3, 2.95, 8.4], [1.5, 2.45, 7.9], [1.72, 1.9, 7.7], [1.85, 1.3, 7.4], [2.4, 0.95, 7.5]], 0.028, M.yellow, { smooth: 0.5, sides: 6 });
    k.tube([[1.0, T(9) + 0.6, 8.8], [1.1, 2.86, 7.6], [1.2, 2.92, 6.4], [1.0, 3.0, 5.6]], 0.028, M.brown, { smooth: 0.5, sides: 6 });
    for (const [x, y, z] of [[1.42, 2.62, 8.1], [1.1, 2.88, 7.5], [1.2, 2.9, 6.6]]) k.box(0.26, 0.03, 0.08, x, y, z, M.black, { turn: [0, 0.5, -0.4] });
  });

  // Rear spine: raised, boxy, in patches.
  const Tr = curve([[2.45, 2.82], [1.7, 3.05], [-0.45, 3.2], [-2.26, 3.42], [-5.47, 3.7], [-14, 3.8], [-16.2, 3.62], [-17.3, 3.35], [-18.72, 3.05]]);
  const Wr = curve([[2.45, 1.86], [1, 1.95], [-3, 1.75], [-6.4, 1.6], [-13, 1.75], [-16.2, 1.6], [-17.3, 1.5], [-18.72, 0.95]]);
  const Br = curve([[2, 0.6], [-14.6, 1.1], [-15.6, 1.35], [-17.2, 1.85], [-18.72, 2.35]]);
  const back = (z) => { const t = Tr(z), w = Wr(z), b = Br(z), l = t - b; return [[w * (z < -15 ? 0.8 : 1), b], [w, b + l * 0.42, 0.25], [w * 0.9, t - l * 0.18, 0.25], [w * 0.58, t, 0.2]]; };
  const patch = (z0, z1, m, h = 0) => { const n = Math.max(2, Math.ceil(Math.abs(z0 - z1) / 1.6)); return hull(Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n)), (z) => back(z).map(([x, y, r]) => [x + h, y + (y > 2 ? h : 0), r]), m, { radius: 0.15, steps: 3 }); };
  patch(2.4, 0.5, M.green); patch(0.5, -0.45, M.green, 0.02); patch(-0.45, -2.2, M.grey, 0.07); patch(-2.2, -4.0, M.teal, 0.01); patch(-4.0, -9.3, M.teal, 0.04); patch(-9.3, -10.1, M.grey, 0.045); patch(-10.1, -17.3, M.teal, 0.03);
  const spine = (x0, x1, z0, z1, h, m, o = {}) => K.shell([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], (x, z) => Tr(z) + h - Math.max(0, Math.abs(x) - Wr(z) * 0.55) * 0.35, (x, z) => Tr(z) - 0.12, m, { cell: 0.8, round: 0.03, ...o });
  spine(-0.6, 0.6, 1.4, -0.2, 0.06, M.pale); spine(-0.32, 0.32, 1.0, 0.3, 0.1, M.grey);
  K.lathe([[0.09, 0], [0.09, 0.14], [0.05, 0.15], [0, 0.1]], 0, Tr(0.65), 0.65, M.gear, 'y', { segments: 16 });
  spine(-1.05, 1.05, -2.6, -3.8, 0.07, M.green); spine(-0.95, 0.95, -4.15, -4.4, 0.08, M.brown); spine(-0.85, 0.85, -4.2, -4.35, 0.11, M.black);
  both((k) => {
    const at = (z, y) => { const p = back(z); for (let i = 1; i < 4; i++) if (y <= p[i][1]) return lerp(p[i - 1][0], p[i][0], (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1])); return p[3][0]; };
    const f = flankOf(k, at);
    f(rect(2.3, 1.5, 2.62, 2.95), 0.03, M.teal);
    f(rect(2.35, -0.55, 1.9, 2.62), 0.03, M.tan); f(rect(-0.55, -2.35, 1.9, 2.5), 0.1, M.tan);
    f(rect(-0.55, -2.25, 2.5, 3.0), 0.12, M.grey);
    f(rect(-2.4, -3.0, 2.0, 2.65), 0.04, M.grey); for (let i = 0; i < 6; i++) f(rect(-3.2, -3.8, 2.3 + i * 0.07, 2.33 + i * 0.07), 0.05, M.black, { round: 0 });
    f(rect(-3.1, -4.6, 2.75, 3.3), 0.04, M.green);
    f(rect(1.35, 1.2, 2.2, 2.35), 0.05, M.black);
    // Slim blister with a grey collar on the shoulder, tail prongs.
    k.lathe([[0, -11.6], [0.2, -11.9], [0.3, -12.3], [0.32, -13.2], [0.32, -14.3], [0.2, -15.6], [0, -16]], 1.5, 3.32, 0, M.teal, 'z', { segments: 20 });
    k.lathe([[0.32, -13.1], [0.335, -13.12], [0.335, -14], [0.32, -14.02]], 1.5, 3.32, 0, M.grey, 'z', { segments: 20 });
    k.loft([-17.2, -18, -18.72].map((z) => { const t = Tr(z), w = Wr(z), b = Br(z); return { z, p: [[0.34, b + 0.25], [w * 0.8, b], [w, b + (t - b) * 0.42], [w * 0.9, t - 0.22], [w * 0.62, t], [0.34, t]] }; }), M.teal, { radius: 0.1 });
    f(rect(-15.4, -16.9, 2.2, 3.1), 0.02, M.green);
  });
  K.box(0.7, 0.5, 1.2, 0, 2.6, -17.6, M.grey, { bevel: 0.05 });
  for (let i = 0; i < 4; i++) K.box(0.62, 0.05, 0.16, 0, 2.87, -17.2 - i * 0.26, i % 2 ? M.copper : M.gear);
  K.box(0.5, 0.08, 0.12, 0, 2.9, -18.2, M.lamp);
  // Tail opening under the arch.
  K.prism([[-1.05, 1.62], [1.05, 1.62], [0.85, 2.15], [0.5, 2.42], [-0.5, 2.42], [-0.85, 2.15]], -17.55, -17.1, M.black);
  for (let i = 0; i < 6; i++) K.box(1.7 - i * 0.12, 0.04, 0.06, 0, 1.72 + i * 0.12, -17.58, M.gear);

  // Dorsal fin with its rear grille.
  K.loft([[-6.85, 0.85, 3.72], [-7.4, 1.02, 3.98], [-10, 1.0, 4.42], [-13, 0.95, 4.98], [-14.7, 0.88, 5.22], [-15.6, 0.8, 5.22]].map(([z, w, t]) => ({ z, p: mirror([[w + 0.1, 3.4], [w, lerp(3.5, t, 0.55), 0.25], [w * 0.86, t, 0.3]]) })), M.teal, { radius: 0.25, steps: 4 });
  K.loft([[-15.55, 0.82, 5.26], [-16.0, 0.78, 5.24]].map(([z, w, t]) => ({ z, p: mirror([[w, 3.95, 0.2], [w, 4.7, 0.2], [w * 0.88, t, 0.28]]) })), M.grey, { radius: 0.2, steps: 4 });
  for (const x of [-0.31, 0.31]) { K.box(0.54, 0.98, 0.06, x, 4.58, -16.0, M.black); for (let i = 0; i < 5; i++) K.box(0.5, 0.07, 0.12, x, 4.2 + i * 0.19, -16.03, M.pale, { turn: [0.5, 0, 0] }); }

  // MARK: Wing and shoulder plate: one curved sheet from the canopy to the wing tip.
  const inner = curve([[13, 0.5], [11, 0.75], [8, 1.0], [5, 1.15], [2, 1.7], [-1, 2.05], [-5, 2.25], [-14, 2.3]]);
  const edge = curve([[13, 0.1], [8, -0.02], [3.7, 0.22], [1.9, 0.62], [0, 0.95], [-3, 1.45], [-6, 2.05], [-14, 2.2]]);
  const rim = curve([[13, 1.85], [8.9, 3.07], [6.1, 4.69], [4.7, 5.11], [3.6, 5.11], [1.9, 4.88], [-0.9, 4.72], [-2.3, 5.17], [-6.2, 6.43]]);
  const gull = curve([[1.8, 2.25], [5.3, 2.12], [6.3, 2.35], [8.3, 2.78], [10, 3.22], [11.3, 3.27]]);
  const wingTop = (x, z) => {
    x = Math.abs(x);
    const a = lerp(inner(z), edge(z), clamp((x - 1.75) / (rim(z) - 1.75))), b = gull(x) + 0.09 * clamp((-7.5 - z) / 1, 0, 3) * clamp((x - 5) / 3);
    return lerp(a, b, clamp((-1.5 - z) / 5.5));
  };
  const keel = curve([[5, 0.15], [6.4, 0.3], [7.3, 0.62], [8.9, 1.95], [10, 2.55], [11.3, 2.7]]);
  const wingLow = (x, z) => { const a = wingTop(x, z) - 0.34; return z > -4.2 ? a : Math.min(a, lerp(a, keel(Math.abs(x)), clamp((-4.2 - z) / 1.6))); };
  both((k) => {
    const sheet = (pts, h, m, o = {}) => k.shell(pts, (x, z) => wingTop(x, z) + h, (x, z) => wingTop(x, z) - 0.1, m, { cell: 0.8, round: 0.02, ...o });
    const under = (pts, h, m, o = {}) => k.shell(pts, (x, z) => wingLow(x, z) + 0.05, (x, z) => wingLow(x, z) - h, m, { cell: 0.8, round: 0.02, ...o });
    const lead = [[1.75, 12.9], [3.07, 8.9], [4.69, 6.1], [5.11, 4.7], [5.11, 3.6], [4.88, 1.9], [4.72, -0.9], [5.17, -2.3], [6.43, -6.2], [6.75, -6.65], [9.78, -9.5], [11.18, -9.62]];
    k.shell([[1.4, 12.9], ...lead, [11.18, -13.6], [10.55, -13.7], [6.15, -12.25], [5.8, -13.2], [1.4, -13.4]], wingTop, wingLow, M.dark, { cell: 0.7, round: 0.07 });
    // Paint: tan inboard sheet, black seam, tan band, teal and dark ends.
    const off = (z, d) => rim(z) - d;
    sheet([[1.8, 12.2], [2.6, 8.9], [3.3, 6.6], [3.9, 4.2], [3.95, 2.4], [3.5, 1.3], [1.8, 2.6]], 0.03, M.tan);
    sheet([[2.45, 9.2], [3.35, 6.5], [3.0, 6.0], [2.3, 7.6]], 0.045, M.green);
    sheet([[1.9, 0.9], [2.4, 2.3], [3.1, 0.7], [3.45, -0.6], [3.35, -1.0], [2.0, -0.6]], 0.03, M.grey);
    sheet([[1.9, -0.8], [3.4, -1.2], [5.45, -7.2], [1.75, -5.6]], 0.035, M.tan);
    sheet([[2.1, -1.1], [3.2, -1.45], [3.65, -3.0], [2.2, -2.2]], 0.055, M.tan); sheet([[3.35, -1.7], [4.6, -5.6], [3.6, -5.3], [2.5, -3.2]], 0.05, M.tan);
    sheet([[1.75, -5.0], [3.2, -5.8], [2.6, -6.2], [1.75, -5.8]], 0.06, M.green);
    sheet([[off(-1.2, 0.95), -1.2], [off(-1.2, 0.35), -1.2], [6.05, -6.2], [5.55, -6.6]], 0.06, M.tan);
    sheet([[3.45, 1.3], [3.95, 1.9], [4.0, -0.9], [3.65, -1.1]], 0.045, M.teal);
    for (const [a, b] of [[[3.3, 0.2], [3.55, -1.4]], [[3.55, -1.4], [5.75, -7.2]]]) k.bar([a[0], wingTop(...a) + 0.05, a[1]], [b[0], wingTop(...b) + 0.05, b[1]], 0.1, 0.06, M.black);
    for (let i = 1; i < lead.length - 1; i++) { const [a, b] = [lead[i], lead[i + 1]]; k.bar([a[0], wingTop(...a) - 0.17, a[1]], [b[0], wingTop(...b) - 0.17, b[1]], 0.16, 0.22, i > 5 ? M.pale : M.grey, { bevel: 0.05 }); }
    // Louvres and steps on the dark shoulder.
    sheet([[3.75, 6.3], [4.5, 6.2], [4.6, 5.2], [3.85, 5.3]], 0.03, M.gear);
    for (let i = 0; i < 8; i++) sheet([[3.88, 6.12 - i * 0.1], [4.42, 6.06 - i * 0.1], [4.42, 6.0 - i * 0.1], [3.88, 6.06 - i * 0.1]], 0.05, M.black, { round: 0 });
    for (const z of [4.3, 3.0, 1.2]) k.bar([off(z, 0.9), wingTop(off(z, 0.9), z) + 0.02, z], [off(z, 0.06), wingTop(off(z, 0.06), z) + 0.02, z - 0.2], 0.03, 0.03, M.black);
    // Riveted beam under the shoulder edge.
    for (let i = 0; i < 6; i++) { const z0 = 12.4 - i * 1.55, z1 = z0 - 1.5, y = (z) => edge(z) - 0.42, x = (z) => Math.min(rim(z) - 0.12, 3.9); k.bar([x(z0), y(z0), z0], [x(z1), y(z1), z1], 0.2, 0.36, M.grey, { bevel: 0.03 }); for (const t of [0.2, 0.5, 0.8]) { const z = lerp(z0, z1, t); k.lathe([[0.09, 0], [0.09, 0.05], [0.05, 0.05], [0, 0.01]], x(z) + 0.09, y(z), z, t === 0.5 ? M.black : M.gear, 'x', { segments: 10 }); } }
    // Outer wing: tan triangle, grey panel, teal trailing edge, rails, hatch.
    sheet([[5.9, -6.9], [6.7, -6.95], [9.75, -9.75], [11.1, -9.8], [11.1, -10.6], [10.55, -10.75], [6.0, -9.1]], 0.035, M.tan);
    sheet([[6.0, -9.25], [10.5, -10.95], [11.1, -10.85], [11.1, -12.6], [10.2, -12.7], [6.0, -11.2]], 0.035, M.grey);
    sheet([[6.0, -11.35], [10.2, -12.85], [11.1, -12.75], [11.1, -13.5], [10.55, -13.58], [6.05, -12.1]], 0.035, M.teal);
    for (const [a, b, m] of [[[6.1, -9.17], [10.5, -10.85], M.brown], [[6.1, -11.27], [10.2, -12.78], M.teal]]) for (let i = 0; i < 7; i++) { const p = [0, 1].map((e) => { const t = (i + e * 0.86) / 7, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); return [x, wingTop(x, z) + 0.06, z]; }); k.bar(p[0], p[1], 0.18, 0.08, m, { bevel: 0.03 }); }
    sheet([[8.95, -11.0], [9.45, -11.2], [9.0, -12.2], [8.5, -12.0]].map(([x, z]) => [x + 0.2, z + 0.1]), 0.06, M.gear); sheet([[9.15, -11.02], [9.55, -11.18], [9.16, -12.0], [8.78, -11.85]].map(([x, z]) => [x + 0.2, z + 0.1]), 0.08, M.black);
    for (const z of [-7.8, -9.6, -11.6]) k.box(1.0, 0.06, 0.22, 6.35, wingTop(6.35, z) + 0.06, z, M.teal, { turn: [0, 0.25, 0.2] });
    // Deep wing root: teal under-panel, ribbed strip, trailing truss.
    for (let i = 0; i < 16; i++) { const t = i / 16, x = lerp(6.7, 9.6, t), z = lerp(-6.65, -9.35, t); k.box(0.12, 0.2, 0.1, x, lerp(0.72, 2.45, t), z + 0.06, M.gear, { turn: [0, 0.75, 0.5] }); }
    k.bar([6.55, 0.75, -6.45], [9.7, 2.52, -9.42], 0.06, 0.3, M.grey);
    { const at = (x) => lerp(-6.5, -9.32, (x - 6.75) / 3.03) + 0.05, V = [[6.72, 0.98], [6.72, 1.82], [8.0, 2.28], [9.45, 2.74]].map(([x, y]) => [x + 0.02, y, at(x)]); k.soup([[V[0], V[2], V[1]], [V[0], V[3], V[2]]], M.teal); k.soup([[[5.28, 0.72, -2.35], [6.6, 0.98, -6.4], [5.28, 1.0, -2.35]], [[5.28, 1.0, -2.35], [6.6, 0.98, -6.4], [6.6, 1.78, -6.4]]], M.teal); }
    const rz = (x) => lerp(-12.32, -13.72, (x - 6.15) / 4.4);
    const truss = (pts, m, d) => k.soup(THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(...p)), []).map((t) => { const q = t.map((i) => [pts[i][0], pts[i][1], rz(pts[i][0]) - d]); const e = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); return e > 0 ? q.reverse() : q; }), m);
    truss([[6.25, 2.1], [6.25, 0.45], [7.2, 0.75], [9.7, 2.75]], M.pale, 0.03);
    truss([[6.4, 1.6], [6.4, 0.65], [7.05, 0.95]], M.black, 0.05); truss([[6.5, 1.95], [7.2, 2.05], [7.2, 1.15]], M.black, 0.05); truss([[7.4, 2.1], [8.2, 2.35], [8.5, 2.2], [7.4, 1.15]], M.black, 0.05); truss([[8.5, 2.42], [9.2, 2.62], [8.75, 2.28]], M.black, 0.05);
    for (const [a, b] of [[[6.2, 2.25], [9.9, 3.05]], [[6.2, 0.3], [7.3, 0.62]], [[7.3, 0.62], [10.2, 2.85]]]) k.bar([a[0], a[1], rz(a[0]) - 0.04], [b[0], b[1], rz(b[0]) - 0.04], 0.14, 0.2, M.teal);
    // Tip joint, big ball pylon, hoses along the wing.
    k.box(0.3, 0.16, 4.1, 11.1, 3.42, -11.6, M.grey, { bevel: 0.04 });
    for (const z of [-10.0, -11.4, -12.9]) k.box(0.5, 0.14, 0.26, 11.1, 3.5, z, M.gear, { bevel: 0.03 });
    k.lathe([[0, 7.5], [0.45, 7.7], [0.78, 8.2], [0.86, 8.9], [0.86, 9.5]], 0, 1.95, -11.25, M.pale, 'x', { segments: 32 });
    k.lathe([[0.88, 9.45], [0.94, 9.5], [0.94, 9.75], [0.9, 9.8], [0.9, 10.2]], 0, 1.95, -11.25, M.steel, 'x', { segments: 32 });
    k.lathe([[0.95, 10.15], [1.0, 10.2], [1.0, 11.3]], 0, 1.95, -11.25, M.tan, 'x', { segments: 32 });
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; k.box(0.06, 0.06, 0.06, 10.3, 1.95 + Math.sin(a) * 1.0, -11.25 + Math.cos(a) * 1.0, M.brown); }
    k.box(0.7, 1.9, 0.7, 10.95, 1.95, -12.35, M.tan, { bevel: 0.1 }); k.box(0.12, 0.4, 0.4, 10.6, 2.7, -12.4, M.white); k.box(0.12, 0.4, 0.4, 10.6, 1.25, -12.4, M.white);
    k.box(1.1, 0.5, 1.0, 10.8, 2.75, -9.95, M.tan, { bevel: 0.08 }); k.box(0.9, 0.36, 0.05, 10.2, 3.02, -9.6, M.gear, { bevel: 0.02 });
    k.box(0.55, 0.52, 0.52, 9.95, 2.32, -10.05, M.white, { bevel: 0.08 }); k.box(0.36, 0.05, 0.36, 9.95, 2.05, -10.05, M.gear);
    k.tube([[11.4, 1.95, -9.9], [10.9, 2.05, -9.95], [10.55, 2.3, -10.05], [10.2, 2.35, -10.05]], 0.2, M.gear, { rings: 0.14, sides: 14, smooth: 0.4 });
    k.tube([[9.7, 2.3, -10.05], [9.2, 2.05, -9.85], [8.75, 1.65, -9.4], [7.3, 0.5, -8.0], [6.7, -0.05, -7.4], [6.3, -0.55, -7.3]], 0.19, M.gear, { sides: 14, smooth: 0.3, clamps: [0.35, 0.72] });
    for (const [t0, t1] of [[[9.65, 2.28, -10.02], [9.1, 1.95, -9.75]], [[6.9, 0.12, -7.6], [6.3, -0.5, -7.3]]]) k.tube([t0, t1], 0.215, M.black, { rings: 0.1, sides: 14 });
    k.lathe([[0.42, 0], [0.42, 0.1], [0.3, 0.16], [0.22, 0.1]], 6.0, -0.72, -7.3, M.white, 'x', { segments: 24 });
    k.tube([[10.6, 1.2, -12.4], [9.9, 1.0, -12.6], [9.5, 1.5, -12.8], [8.6, 1.35, -12.75], [7.2, 0.45, -12.2], [6.3, 0.1, -11.9]], 0.07, M.gear, { smooth: 0.4, sides: 8 });
    k.tube([[10.6, 2.75, -12.5], [10.0, 2.0, -12.8], [9.4, 1.72, -12.85], [8.6, 1.5, -12.8]], 0.07, M.gear, { smooth: 0.4, sides: 8 });
    under([[6.6, -7.2], [8.3, -9.0], [8.3, -10.2], [6.2, -9.0]], 0.03, M.teal); under([[6.2, -9.5], [8.0, -10.3], [8.0, -12.2], [6.2, -11.6]], 0.03, M.grey); under([[6.5, -8.9], [6.9, -9.05], [6.9, -11.9], [6.5, -11.8]], 0.06, M.green);
  });

  // MARK: Missile shoulders.
  both((k) => {
    const top = (x, z) => 3.55 - 0.06 * (x - 1.7) - 0.75 * clamp((x - 4.9) / 0.6) ** 2 - 0.42 * clamp((z + 9.5) / 3.7) - 0.35 * clamp((-12 - z) / 1.4);
    const P = [[1.5, -5.7], [5.42, -7.65], [5.62, -12.4], [5.25, -13.05], [1.5, -13.45]];
    k.shell([[1.5, -7.0], [5.42, -8.9], [5.62, -12.4], [5.25, -13.05], [1.5, -13.45]], (x, z) => top(x, z) - 0.02, 1.9, M.teal, { cell: 0.7, round: 0.12 });
    k.shell(P, top, (x, z) => top(x, z) - 0.2, M.teal, { cell: 0.7, round: 0.06 });
    k.shell([[1.5, -5.75], [5.42, -7.7], [5.5, -9.2], [1.5, -7.6]], (x, z) => wingTop(x, z) + 0.2, (x, z) => wingTop(x, z) - 0.05, M.dark, { round: 0.03 });
    k.shell([[5.12, -7.55], [5.45, -7.7], [5.55, -9.4], [5.2, -9.4]], (x, z) => top(4.9, z) - 0.05, 2.0, M.teal, { round: 0.04 });
    k.shell([[1.5, -7.05], [5.3, -8.95], [5.3, -9.05], [1.5, -7.15]], (x, z) => 3.1, 2.0, M.black, { round: 0, cell: 2 });
    k.hazard([1.75, wingTop(2, -6) + 0.22, -5.95], [5.05, wingTop(5, -7.5) + 0.22, -7.55], 0.16, [0, 1, 0]);
    // Raised dark-green cover and its grey band, hinges, front lip.
    const plate = (pts, h, m, o) => k.shell(pts, (x, z) => top(x, z) + h, (x, z) => top(x, z) - 0.1, m, { cell: 0.7, round: 0.05, ...o });
    plate([[2.0, -8.45], [2.5, -7.85], [5.0, -8.35], [5.0, -12.7], [2.0, -12.75]], 0.08, M.slate);
    plate([[4.45, -8.3], [5.05, -8.4], [5.05, -12.65], [4.45, -12.65]], 0.1, M.grey);
    plate([[2.15, -8.6], [2.6, -8.1], [4.35, -8.35], [4.35, -12.5], [2.15, -12.55]], 0.13, M.slate);
    plate([[3.5, -9.2], [4.3, -9.2], [4.3, -9.32], [3.5, -9.32]], 0.15, M.gear, { round: 0 });
    for (const z of [-8.6, -9.5, -10.4, -11.3, -12.2]) k.box(0.05, 0.05, 0.1, 4.75, top(4.75, z) + 0.11, z, M.steel);
    for (const z of [-7.3, -7.95, -8.8, -11.1, -12.4]) k.box(0.18, 0.05, 0.1, 1.78, top(1.78, z) + 0.02, z, M.gear);
    k.tube([[5.42, 2.95, -7.8], [5.62, 2.9, -8.5], [5.68, 2.85, -10.2], [5.66, 2.8, -12.3]], 0.1, M.grey, { sides: 8 });
    k.box(0.5, 0.42, 4.6, 5.75, 2.42, -10.2, M.grey, { bevel: 0.12 }); k.lathe([[0.2, 0], [0.2, 0.08], [0.11, 0.1], [0.09, 0.03], [0, 0.03]], 6.0, 2.42, -9.1, M.teal, 'x', { segments: 18 });
    // Missiles in the bay.
    for (let i = 0; i < 4; i++) for (const j of i < 2 ? [0, 1] : [0]) {
      const x = 2.35 + i * 0.68, z = -6.55 - i * 0.34, y = 2.55 + j * 0.42 - (i < 2 ? 0.06 : -0.12);
      k.lathe([[0, 0.55], [0.07, 0.42], [0.14, 0.15], [0.16, -0.1], [0.16, -1.2], [0, -1.2]], x, y, z, M.white, 'z', { segments: 16 });
      k.lathe([[0.19, -0.25], [0.21, -0.27], [0.21, -0.45], [0.19, -0.47]], x, y, z, M.gear, 'z', { segments: 16 });
    }
    for (const x of [2.0, 3.0, 4.1]) k.bar([x, 2.2, -6.35 - (x - 2) * 0.5], [x, 3.1, -6.35 - (x - 2) * 0.5], 0.05, 0.1, M.teal);
    k.box(0.4, 0.5, 0.06, 4.88, 2.7, -7.45, M.teal, { turn: [0, 0.46, 0] }); for (let i = 0; i < 6; i++) k.box(0.09, 0.09, 0.05, 4.76 + (i % 3) * 0.11, 2.62 + (i > 2 ? 0.15 : 0), -7.36 - (i % 3) * 0.055, M.ember, { turn: [0, 0.46, 0] });
    // Rear boxes with their inset doors and handles.
    k.loft([{ z: -12.6, p: [[3.45, 0.3], [5.6, 0.3], [5.75, 0.9], [5.75, 2.45], [5.55, 2.65], [3.5, 2.65], [3.3, 2.45], [3.3, 0.9]] }, { z: -15.3, p: [[3.55, 0.35], [5.5, 0.35], [5.72, 0.9], [5.72, 2.4], [5.5, 2.6], [3.55, 2.6], [3.33, 2.4], [3.33, 0.9]] }], M.teal, { radius: 0.08 });
    k.box(1.72, 1.78, 0.14, 4.5, 1.05, -15.34, M.green, { bevel: 0.06 }); k.box(1.52, 1.52, 0.14, 4.5, 1.02, -15.42, M.teal, { bevel: 0.06 }); k.box(1.0, 1.0, 0.06, 4.5, 1.05, -15.5, M.gear, { bevel: 0.02 }); k.box(0.9, 0.9, 0.07, 4.5, 1.05, -15.52, M.teal, { bevel: 0.02 });
    for (const x of [-0.32, 0.32]) for (const y of [-0.32, 0.32]) k.box(0.07, 0.07, 0.05, 4.5 + x, 1.05 + y, -15.56, M.black);
    for (const x of [3.42, 5.6]) k.box(0.12, 0.85, 0.22, x, 1.0, -15.3, M.steel, { bevel: 0.03 });
    k.box(1.5, 0.14, 1.9, 4.5, 2.68, -14.2, M.green, { bevel: 0.04 }); for (let i = 0; i < 4; i++) k.box(0.05, 0.05, 1.7, 3.95 + i * 0.36, 2.76, -14.2, M.teal); for (let i = 0; i < 4; i++) k.box(1.35, 0.05, 0.05, 4.5, 2.76, -13.5 - i * 0.45, M.teal);
    k.box(1.0, 0.05, 0.8, 4.5, 0.32, -14.1, M.gear); for (const x of [-0.24, 0.24]) k.box(0.4, 0.05, 0.7, 4.5 + x, 0.29, -14.1, M.black);
    // Tan wedge and hinge between the box and the tail.
    k.shell([[1.6, -13.2], [3.35, -13.3], [3.2, -14.3], [1.6, -15.9]], 1.98, 1.5, M.tan, { round: 0.04 }); k.box(0.5, 0.18, 1.3, 2.2, 1.95, -15.0, M.steel, { turn: [0, -0.75, 0], bevel: 0.05 });
  });

  // MARK: Lower hull: pointed keel under the cockpit, widening to the side rails.
  const L = {
    b: curve([[14.0, -3.2], [13.0, -4.05], [-2, -4.05]]),
    kb: curve([[14, 0.55], [10.5, 0.75], [5.9, 2.55], [-3, 2.6], [-5.4, 1.8]]),
    w: curve([[14, 1.15], [11.6, 1.95], [4.4, 3.8], [-3.3, 3.8], [-5.4, 3.1]]),
  };
  hull([14.0, 13, 11.6, 9.5, 7.5, 5.9, 4.4, 1, -2], (z) => { const w = L.w(z), b = L.b(z); return [[L.kb(z), b, 0.06], [w, b + 0.12, 0.06], [w, b + 0.6, 0.06], [Math.max(1.5, w * (z < 3.4 ? 0.72 : 0.9)), b + 0.95, 0.06], [Math.max(1.6, w * (z < 3.4 ? 0.7 : 0.88)), 0.3]]; }, M.grey, { radius: 0.06 });
  both((k) => {
    // Rail with its pale stripe, ribbed hose above it, tan patch, hooks.
    k.bar([3.82, -3.8, 4.2], [3.82, -3.8, -3.2], 0.16, 0.34, M.pale, { bevel: 0.04 }); k.bar([2.05, -3.72, 11.4], [3.82, -3.8, 4.4], 0.16, 0.34, M.pale, { bevel: 0.04 }); k.bar([3.82, -3.8, -3.3], [3.1, -3.8, -5.4], 0.16, 0.34, M.pale, { bevel: 0.04 });
    k.bar([3.92, -3.58, 3.2], [3.92, -3.58, -3.1], 0.07, 0.1, M.steel);
    k.tube([[2.15, -3.3, 11.6], [3.3, -3.35, 6.9], [3.85, -3.38, 4.8], [3.95, -3.35, 3.4]], 0.24, M.pipe, { rings: 0.5, sides: 12 });
    k.shell([[2.0, 12.2], [3.95, 7.6], [4.4, 5.0], [4.5, 3.3], [3.2, 3.3], [3.0, 7], [1.6, 12.2]], -2.2, -3.12, M.grey, { round: 0.06 });
    k.shell([[4.38, 6.2], [4.56, 5.0], [4.62, 3.6], [4.4, 3.6], [4.3, 5.0]], -2.35, -3.0, M.tan, { round: 0.04 });
    for (const [x, y, z] of [[2.6, -3.0, 11.0], [3.0, -2.75, 10.2], [3.5, -2.6, 9.0]]) k.box(0.2, 0.3, 0.5, x + 0.2, y + 0.25, z, M.white, { turn: [0, 0.35, 0], bevel: 0.03 });
    for (const z of [8.2, 5.9, -0.3, -2.6]) k.tube([[3.0, -4.05, z], [3.0, -4.35, z], [3.0, -4.35, z - 0.35], [3.0, -4.05, z - 0.4]], 0.05, M.steel, { sides: 6 });
    k.tube([[3.4, -4.0, 5.0], [3.4, -4.3, 4.7], [3.4, -4.32, -1.4], [3.4, -4.0, -2.0]], 0.075, M.pipe, { sides: 8 });
    k.lathe([[0.18, 0], [0.18, -0.22], [0.14, -0.24], [0, -0.24]], 2.2, -4.05, 11.6, M.steel, 'y', { segments: 14 });
    // Belly gutter: tan and teal strips crossed by thin ribs.
    const gut = [[1.15, 11.5], [2.95, 5.9], [3.2, 4.2], [3.2, -3.0], [2.45, -5.2]];
    for (let i = 0; i < 4; i++) { const a = gut[i], b = gut[i + 1]; k.bar([a[0], -4.05, a[1]], [b[0], -4.05, b[1]], 0.62, 0.05, M.black); k.bar([a[0], -4.07, a[1]], [b[0], -4.07, b[1]], 0.34, 0.08, i < 2 ? M.tan : M.teal); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.9); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; k.box(0.66, 0.05, 0.05, lerp(a[0], b[0], t), -4.13, lerp(a[1], b[1], t), M.gear, { turn: [0, i < 2 ? 0.25 : i > 2 ? -0.25 : 0, 0] }); } }
  });

  // MARK: Belly: grilles, lift jets, machinery well.
  const under = (pts, h, m, o = {}) => K.shell(pts, -4.0, -4.06 - h, m, { round: 0.02, cell: 2, ...o });
  under([[-0.9, 10.2], [0.9, 10.2], [2.1, 6.0], [2.1, -4.6], [-2.1, -4.6], [-2.1, 6.0]], 0.03, M.pale);
  both((k) => { k.shell([[2.15, 5.4], [2.6, 4.6], [2.6, -4.8], [2.15, -4.8]], -4.0, -4.11, M.pale, { round: 0.02, cell: 3 }); k.shell([[0.95, 10.3], [2.1, 6.1], [2.55, 5.6], [1.3, 10.6]], -4.0, -4.1, M.pale, { round: 0.02, cell: 3 }); });
  under([[-0.32, 13.4], [0.32, 13.4], [0.32, 9.4], [-0.32, 9.4]], 0.05, M.dark); for (const z of [12.8, 11.6, 10.4]) { K.box(0.5, 0.05, 0.12, 0, -4.13, z, M.steel); K.lathe([[0.1, 0], [0.1, -0.05], [0, -0.05]], 0, -4.11, z - 0.5, M.gear, 'y', { segments: 12 }); }
  under([[-0.5, 9.0], [0.5, 9.0], [0.95, 7.7], [-0.95, 7.7]], 0.06, M.steel); under([[-0.4, 8.9], [0.4, 8.9], [0.8, 7.8], [-0.8, 7.8]], 0.08, M.black);
  for (let i = 0; i < 9; i++) K.box(0.05, 0.05, 1.0, -0.6 + i * 0.15, -4.16, 8.25, M.gear);
  both((k) => {
    for (const z of [7.15, 6.2]) { k.lathe([[0.44, 0], [0.46, -0.1], [0.4, -0.14], [0.36, -0.05], [0, -0.05]], 0.5, -4.05, z, M.steel, 'y', { segments: 24 }); k.lathe([[0.3, 0], [0.24, -0.03], [0, -0.03]], 0.5, -4.1, z, M.lamp, 'y', { segments: 20 }); }
    k.tube([[1.55, -4.15, 4.0], [1.55, -4.15, 0.9], [1.45, -4.15, 0.6], [1.0, -4.15, 0.4], [1.0, -4.15, -0.4], [1.3, -4.15, -0.7], [1.3, -4.15, -2.6], [0.9, -4.12, -3.1]], 0.1, M.pipe, { clamps: [0.2, 0.5, 0.8] });
    k.box(0.36, 0.26, 1.5, 0.62, -4.12, -1.5, M.gear, { bevel: 0.05 }); for (let i = 0; i < 7; i++) k.box(0.38, 0.05, 0.08, 0.62, -4.26, -0.95 - i * 0.18, M.pale);
    k.box(0.22, 0.14, 0.7, 1.85, -4.1, 2.4, M.pale, { bevel: 0.03 }); k.box(0.22, 0.14, 0.7, 1.85, -4.1, -2.0, M.pale, { bevel: 0.03 });
    k.bar([1.5, -4.18, 4.1], [-1.5, -4.18, 4.1], 0.1, 0.1, M.gear);
    for (let i = 0; i < 5; i++) k.lathe([[0.1, 0], [0.1, -0.12], [0.06, -0.14], [0, -0.14]], 1.05, -4.05, -0.8 - i * 0.32, M.steel, 'y', { segments: 10 });
  });
  under([[-1.25, 3.7], [1.25, 3.7], [1.25, 0.9], [-1.25, 0.9]], 0.05, M.black); under([[-1.4, 0.7], [1.4, 0.7], [1.4, -4.3], [-1.4, -4.3]], 0.04, M.black);
  for (let i = 0; i < 9; i++) { K.box(1.5, 0.06, 0.06, 0, -4.16, 3.35 - i * 0.26, M.gear); if (i < 6) K.box(0.06, 0.06, 2.2, -0.75 + i * 0.3, -4.17, 2.3, M.gear); }
  K.cylinder(0.24, 1.6, 0, -4.12, -1.6, M.steel, 'z', { segments: 18 }); for (const z of [-1.0, -1.6, -2.2]) K.lathe([[0.24, -0.05], [0.29, -0.03], [0.29, 0.03], [0.24, 0.05]], 0, -4.12, z, M.gear, 'z', { segments: 18 });
  K.lathe([[0.62, 0], [0.62, -0.1], [0.5, -0.14], [0.36, -0.14], [0.34, -0.22], [0, -0.22]], 0, -4.05, -3.3, M.teal, 'y', { segments: 32 }); K.lathe([[0.26, -0.22], [0.26, -0.27], [0.1, -0.3], [0, -0.26]], 0, -4.05, -3.3, M.gear, 'y', { segments: 24 });

  // MARK: Side nacelles.
  both((k) => {
    // Front wing-like block: dark skin, tan border on its slanted face.
    k.shell([[1.5, 13.25], [2.3, 13.05], [5.35, 11.95], [6.05, 11.85], [6.28, 11.5], [6.28, 8.1], [1.5, 8.1]], -0.5, -2.32, M.grey, { round: 0.14, cell: 0.9 });
    const sheet = (pts, h, m, o = {}) => k.shell(pts, -0.45 + h, -0.6, m, { round: 0.02, cell: 1.5, ...o });
    const low = (pts, h, m, o = {}) => k.shell(pts, -2.2, -2.32 - h, m, { round: 0.02, cell: 1.5, ...o });
    sheet([[2.0, 13.0], [2.6, 12.95], [5.3, 11.98], [5.2, 11.75], [2.0, 12.6]], 0, M.tan); sheet([[2.0, 12.45], [6.1, 11.45], [6.1, 9.6], [2.0, 9.9]], 0.01, M.grey); sheet([[3.6, 9.75], [6.1, 9.5], [6.1, 8.2], [4.0, 8.2]], 0.01, M.green); sheet([[5.4, 9.55], [6.1, 9.5], [6.1, 8.2], [5.2, 8.2]], 0.03, M.tan);
    k.lathe([[0.17, 0], [0.17, 0.07], [0.08, 0.1], [0, 0.07]], 5.75, -0.45, 10.95, M.pale, 'y', { segments: 16 }); k.box(0.24, 0.07, 0.9, 5.4, -0.42, 10.9, M.gear); k.box(0.12, 0.09, 0.7, 5.4, -0.4, 10.9, M.black);
    low([[2.2, 12.9], [5.2, 11.85], [6.0, 11.4], [6.0, 10.2], [2.2, 10.6]], 0.01, M.pale); low([[2.2, 10.4], [6.0, 10.0], [6.0, 8.3], [2.2, 8.3]], 0.01, M.pale); low([[4.0, 10.0], [4.7, 9.9], [4.7, 9.2], [4.0, 9.2]], 0.05, M.gear); k.lathe([[0.2, 0], [0.16, -0.08], [0, -0.05]], 4.35, -2.36, 9.6, M.steel, 'y', { segments: 16 });
    low([[2.5, 12.1], [3.4, 11.8], [3.4, 11.4], [2.5, 11.6]], 0.04, M.gear); low([[5.0, 11.2], [5.9, 11.0], [5.9, 10.8], [5.0, 11.0]], 0.05, M.black);
    // Working face: big black slot, meshes, lamps, guard loops.
    const F = k.group('NacFace', 3.75, -1.38, 12.58), P = { parent: F };
    F.rotation.y = 0.345;
    k.box(3.9, 1.62, 0.12, 0, 0, 0.02, M.dark, { ...P, bevel: 0.06 });
    k.box(3.9, 0.12, 0.16, 0, 0.84, 0.05, M.tan, { ...P, bevel: 0.03 }); k.box(0.34, 1.76, 0.2, -1.92, 0, 0.05, M.tan, { ...P, bevel: 0.05 }); k.box(0.34, 1.72, 0.24, 1.86, 0, 0.0, M.pale, { ...P, bevel: 0.08 });
    k.box(2.2, 1.06, 0.08, 0.5, 0.16, 0.08, M.gear, { ...P, bevel: 0.03 }); k.box(2.05, 0.92, 0.06, 0.5, 0.16, 0.11, M.black, P);
    k.box(1.8, 0.28, 0.1, 0.5, 0.4, 0.12, M.gear, { ...P, bevel: 0.04 }); for (let i = 0; i < 3; i++) k.box(1.5, 0.04, 0.05, 0.45, 0.32 + i * 0.08, 0.2, M.steel, P);
    k.box(1.25, 0.05, 0.05, 0.35, 0.2, 0.17, M.ember, P);
    const mesh = (x0, x1, y0, y1, n, z) => { for (let i = 0; i <= n; i++) for (const d of [1, -1]) { const t = lerp(x0, x1, i / n), h = y1 - y0, a = [t, d > 0 ? y0 : y1, z], b = [clamp(t + h * 0.9, x0, x1), d > 0 ? y0 + (clamp(t + h * 0.9, x0, x1) - t) / 0.9 : y1 - (clamp(t + h * 0.9, x0, x1) - t) / 0.9, z]; if (b[0] - a[0] > 0.05) k.bar(a, b, 0.02, 0.025, M.steel, { ...P, bevel: 0 }); } };
    mesh(-0.35, 1.35, -0.28, 0.02, 14, 0.16);
    k.prism([[-1.72, 0.72], [-0.75, 0.72], [-0.55, 0.3], [-0.72, 0.02], [-0.72, -0.3], [-1.72, -0.3]], 0.05, 0.2, M.grey, { ...P, bevel: 0.05 });
    k.box(0.78, 0.5, 0.06, -1.22, 0.3, 0.22, M.steel, { ...P, bevel: 0.05 }); k.box(0.64, 0.38, 0.06, -1.22, 0.3, 0.24, M.black, P); mesh(-1.5, -0.94, 0.14, 0.46, 6, 0.28);
    k.box(1.55, 0.36, 0.14, -0.62, -0.42, 0.12, M.pale, { ...P, bevel: 0.05 });
    for (const x of [-0.95, -0.52]) { k.lathe([[0.17, 0], [0.2, 0.03], [0.2, 0.13], [0.16, 0.15]], x, -0.42, 0.18, M.steel, 'z', { ...P, segments: 20 }); k.lathe([[0.165, 0.1], [0.08, 0.12], [0, 0.13]], x, -0.42, 0.18, M.lamp, 'z', { ...P, segments: 20 }); }
    for (const x of [-0.2, 0.0]) k.lathe([[0.07, 0], [0.07, 0.14], [0, 0.14]], x, -0.42, 0.18, M.steel, 'z', { ...P, segments: 10 });
    k.tube([[-1.5, -0.68, 0.15], [-1.36, -0.66, 0.38], [-1.36, -0.2, 0.38], [-1.5, -0.14, 0.15]], 0.07, M.pipe, { ...P }); k.tube([[-0.2, -0.75, 0.15], [0.28, -0.66, 0.38], [0.3, -0.2, 0.4], [0.0, -0.12, 0.4], [-0.75, -0.12, 0.38], [-0.85, -0.14, 0.15]], 0.07, M.pipe, { ...P });
    k.box(2.2, 0.2, 0.08, 0.5, -0.68, 0.1, M.gear, { ...P, bevel: 0.03 }); k.hazard([-0.5, -0.68, 0.16], [1.6, -0.68, 0.16], 0.1, [0, 0, 1], F);
    k.box(0.7, 0.42, 0.24, 2.35, 0.55, -0.3, M.pale, { ...P, bevel: 0.05, turn: [0, 0.2, 0] });
    // Light bars under the top rail with looped yellow cable.
    for (const [x0, x1] of [[2.72, 3.95], [4.05, 5.2]]) { const z = (x) => 13.42 - (x - 2.7) * 0.4; k.bar([x0, -0.12, z(x0) + 0.05], [x1, -0.13, z(x1) + 0.05], 0.2, 0.2, M.steel, { bevel: 0.05 }); k.bar([x0 + 0.08, -0.14, z(x0 + 0.08) + 0.14], [x1 - 0.08, -0.15, z(x1 - 0.08) + 0.14], 0.08, 0.12, M.lamp); }
    for (let i = 0; i < 4; i++) { const x = 2.9 + i * 0.62, z = 13.0 - (x - 2.7) * 0.36; k.tube([[x, -0.24, z], [x + 0.3, -0.42, z - 0.04], [x + 0.58, -0.24, z - 0.2]], 0.025, M.yellow, { smooth: 0.6, sides: 5 }); }
    // Tube cage.
    const r = 0.1;
    k.tube([[1.62, -0.35, 16.3], [1.72, -0.16, 15.4], [1.95, -0.1, 14.3], [2.35, -0.1, 13.4], [5.3, -0.14, 12.2], [6.2, -0.14, 11.5]], r, M.pipe, { smooth: 0.15, clamps: [0.2] });
    k.tube([[2.0, -0.12, 14.3], [1.98, -0.45, 15.2], [1.95, -0.8, 15.55], [1.95, -1.9, 15.55], [1.98, -2.25, 15.1], [2.1, -2.4, 13.9], [5.3, -2.4, 12.2], [6.2, -2.4, 11.5]], r, M.pipe, { clamps: [0.3, 0.45] });
    k.tube([[5.2, -0.12, 12.1], [5.7, -0.24, 12.85], [5.88, -0.6, 13.12], [5.88, -1.95, 13.12], [5.7, -2.3, 12.85], [5.2, -2.42, 12.1]], r, M.pipe, { clamps: [0.22, 0.78] });
    k.tube([[6.2, -0.12, 11.2], [6.75, -0.24, 12.2], [6.92, -0.6, 12.62], [6.92, -1.95, 12.62], [6.75, -2.3, 12.2], [6.2, -2.42, 11.2]], r, M.pipe);
    k.tube([[6.35, -0.2, 11.0], [6.85, -0.4, 11.0], [6.95, -0.7, 11.0], [6.95, -1.95, 11.0], [6.85, -2.25, 11.0], [6.35, -2.35, 11.0]], r * 0.9, M.pipe);
    for (const y of [-0.98, -1.55]) { k.bar([5.88, y, 13.12], [6.92, y, 12.62], 0.13, 0.13, M.pipe); k.bar([6.92, y, 12.62], [6.95, y, 11.0], 0.13, 0.13, M.pipe); k.lathe([[0.08, 0], [0.08, 0.36], [0, 0.4]], 6.9, y, 12.6, M.pipe, 'x', { segments: 8 }); }
    k.bar([5.95, -1.26, 13.05], [6.85, -1.26, 12.6], 0.05, 0.5, M.grey);
    k.bar([6.75, -0.24, 12.2], [5.7, -0.24, 12.85], 0.12, 0.12, M.pipe); k.bar([6.75, -2.3, 12.2], [5.7, -2.3, 12.85], 0.12, 0.12, M.pipe);
    k.lathe([[0.36, -0.85], [0.4, -0.8], [0.4, 0.8], [0.36, 0.85], [0, 0.85]], 5.85, -1.35, 11.95, M.pale, 'y', { segments: 24 }); k.lathe([[0.41, 0.5], [0.44, 0.52], [0.44, 0.75], [0.41, 0.77]], 5.85, -1.35, 11.95, M.tan, 'y', { segments: 24 });

    // Outer side: bright green oval frame, lattice, big hub.
    const oval = (z0, z1, y0, y1, r2, x, w, h, m) => { const pts = []; for (const [cz, cy, a] of [[z0 - r2, y1 - r2, 0], [z1 + r2, y1 - r2, 90], [z1 + r2, y0 + r2, 180], [z0 - r2, y0 + r2, 270]]) for (let i = 0; i <= 4; i++) { const t = ((a + i * 22.5) * Math.PI) / 180; pts.push([cz + Math.cos(t) * r2, cy + Math.sin(t) * r2]); } pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; k.bar([x, p[1], p[0]], [x, q[1], q[0]], w, h, m, { bevel: 0 }); }); };
    k.slab(rect(11.5, 8.15, -2.22, -0.55), 6.2, 6.34, M.black, { radius: 0.4 });
    oval(11.75, 7.95, -2.28, -0.48, 0.55, 6.34, 0.16, 0.16, M.lime); oval(11.58, 8.12, -2.12, -0.64, 0.45, 6.44, 0.12, 0.1, M.steel);
    for (let i = 0; i < 22; i++) for (const y of [-0.66, -2.1]) k.box(0.06, 0.07, 0.07, 6.52, y, 11.0 - i * 0.12, M.gear);
    for (let i = 0; i < 9; i++) { const z = 11.2 - i * 0.36; k.bar([6.4, -0.75, z], [6.4, -2.0, z], 0.05, 0.05, M.gear); k.bar([6.42, i % 2 ? -0.75 : -1.15, z], [6.42, i % 2 ? -1.15 : -0.75, z - 0.36], 0.04, 0.04, M.steel); k.bar([6.42, i % 2 ? -2.0 : -1.6, z], [6.42, i % 2 ? -1.6 : -2.0, z - 0.36], 0.04, 0.04, M.steel); }
    k.box(0.14, 0.5, 3.0, 6.46, -1.37, 9.9, M.pale, { bevel: 0.04 }); for (const z of [11.1, 10.7]) k.box(0.05, 0.22, 0.26, 6.56, -1.37, z, M.black); k.box(0.05, 0.26, 0.36, 6.56, -1.37, 10.72, M.ember); for (let i = 0; i < 4; i++) k.box(0.05, 0.05, 0.4, 6.55, -1.5 + i * 0.09, 10.3, M.gear);
    k.lathe([[0.6, 0], [0.6, 0.1], [0.5, 0.18], [0.44, 0.12], [0.36, 0.12], [0.33, 0.24], [0.2, 0.28], [0.16, 0.2], [0, 0.2]], 6.45, -1.37, 9.67, M.steel, 'x', { segments: 36 }); k.lathe([[0.3, 0.26], [0.24, 0.31], [0.2, 0.28]], 6.45, -1.37, 9.67, M.gear, 'x', { segments: 24 });
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; k.box(0.16, 0.2, 0.3, 6.56, -1.37 + Math.sin(a) * 0.62, 9.67 + Math.cos(a) * 0.62, M.pale, { turn: [-a, 0, 0], bevel: 0.03 }); }
    k.tube([[6.5, -1.45, 9.1], [6.62, -1.55, 8.7], [6.62, -1.62, 8.1], [6.4, -1.62, 7.6]], 0.09, M.pipe); k.tube([[6.5, -1.25, 9.1], [6.62, -1.05, 8.8], [6.62, -1.12, 8.1], [6.4, -1.12, 7.6]], 0.09, M.pipe); k.tube([[6.5, -1.75, 9.4], [6.6, -1.95, 9.0], [6.6, -1.9, 8.4], [6.4, -1.7, 8.0]], 0.07, M.pipe);
    // Bent exhausts sticking out at the back of the frame.
    k.tube([[3.75, -0.15, 8.75], [4.6, 0.0, 9.0], [5.9, 0.02, 9.35], [6.6, -0.1, 9.2], [6.85, -0.2, 8.6], [6.9, -0.5, 8.05], [6.8, -1.0, 8.0]], 0.2, M.steel, { sides: 16, smooth: 0.3, clamps: [0.3, 0.55] });
    k.tube([[6.4, -1.8, 7.95], [6.8, -1.8, 8.0], [6.9, -2.2, 8.05], [6.85, -2.5, 8.5], [6.5, -2.55, 9.2]], 0.2, M.steel, { sides: 16, smooth: 0.3, clamps: [0.5] });
    k.tube([[6.6, -2.5, 8.8], [6.1, -2.62, 8.9], [5.5, -2.8, 8.95], [4.6, -3.2, 8.9], [3.9, -3.65, 8.75], [3.2, -3.75, 8.6]], 0.2, M.steel, { sides: 16, smooth: 0.3, clamps: [0.3, 0.6] });
    k.tube([[5.9, -2.45, 9.8], [5.6, -2.7, 9.9], [4.6, -3.0, 9.8], [3.4, -3.45, 9.5]], 0.09, M.pipe, { sides: 8, smooth: 0.4 });
    k.bar([3.7, 0.06, 7.9], [6.3, -0.35, 8.6], 0.5, 0.06, M.grey); for (let i = 0; i < 7; i++) { const t = 0.08 + i * 0.13; k.bar([lerp(3.7, 6.3, t), lerp(0.06, -0.35, t) + 0.05, lerp(7.9, 8.6, t) - 0.18], [lerp(3.7, 6.3, t + 0.1), lerp(0.06, -0.35, t + 0.1) + 0.05, lerp(7.9, 8.6, t + 0.1) + 0.18], 0.05, 0.05, M.pale); }

    // Second body, to the engine.
    k.loft([{ z: 8.1, p: [[2.2, -2.3], [5.9, -2.3], [6.2, -1.95], [6.2, -0.7], [5.9, -0.42], [2.2, -0.36]] }, { z: 3.4, p: [[2.8, -2.4], [5.9, -2.4], [6.3, -2.0], [6.3, -0.65], [5.95, -0.3], [2.8, -0.25]] }], M.pale, { radius: 0.12 }); k.bar([6.14, -2.25, 7.6], [6.2, -2.3, 3.8], 0.3, 0.3, M.brown, { bevel: 0.08 });
    k.shell([[3.4, 7.7], [5.85, 7.7], [5.9, 3.7], [3.6, 3.7]], (x, z) => -0.27 + (7.7 - z) * 0.025, -0.6, M.tan, { round: 0.04 }); k.shell([[3.6, 7.2], [5.0, 7.2], [5.1, 5.0], [3.8, 5.0]], (x, z) => -0.23 + (7.7 - z) * 0.025, -0.6, M.tan, { round: 0.03 }); for (let i = 0; i < 9; i++) k.box(0.7, 0.04, 0.05, 5.4, -0.2, 7.1 - i * 0.1, M.brown);
    k.bar([6.12, -0.36, 7.7], [6.18, -0.3, 4.9], 0.2, 0.16, M.lime, { bevel: 0.03 }); k.bar([6.28, -0.52, 7.7], [6.32, -0.46, 4.9], 0.08, 0.3, M.lime, { bevel: 0.03 });
    k.slab(rect(7.9, 5.2, -1.85, -0.72), 6.2, 6.32, M.black, { radius: 0.4 }); oval(7.95, 4.0, -1.95, -0.62, 0.6, 6.33, 0.07, 0.12, M.lime);
    k.lathe([[0.4, 0], [0.4, 0.1], [0.32, 0.12], [0.32, 0.22], [0.24, 0.26], [0.2, 0.2], [0.16, 0.3], [0, 0.3]], 6.35, -1.2, 7.25, M.steel, 'x', { segments: 8, crease: 20 }); k.lathe([[0.13, 0.3], [0.1, 0.34], [0, 0.34]], 6.35, -1.2, 7.25, M.lamp, 'x', { segments: 16 });
    k.box(0.12, 0.62, 1.1, 6.38, -1.22, 6.25, M.pale, { bevel: 0.05 }); k.box(0.08, 0.44, 0.86, 6.46, -1.22, 6.25, M.gear, { bevel: 0.04 }); for (const z of [6.45, 6.05]) k.box(0.06, 0.28, 0.32, 6.5, -1.22, z, M.pale, { bevel: 0.02 });
    for (let i = 0; i < 6; i++) k.tube([[6.42, -0.9 - i * 0.13, 5.65], [6.42, -0.9 - i * 0.13, 4.0], [6.3, -0.8 - i * 0.16, 3.5]], 0.045, i % 2 ? M.pipe : M.steel, { sides: 8 });
    k.tube([[6.4, -1.55, 7.2], [6.5, -1.85, 6.9], [6.5, -1.88, 5.0], [6.45, -2.25, 4.3], [6.2, -2.6, 3.4]], 0.11, M.pipe, { clamps: [0.4] }); k.tube([[6.2, -2.2, 8.0], [6.35, -2.2, 7.6], [6.35, -2.2, 5.0]], 0.13, M.steel, { clamps: [0.4, 0.8], sides: 12 }); k.tube([[6.35, -2.2, 5.0], [6.3, -2.35, 4.6], [6.1, -2.7, 3.6]], 0.15, M.black, { rings: 0.13, sides: 12 });
    k.tube([[4.9, 0.0, 5.35], [5.9, 0.02, 5.45], [6.35, -0.05, 5.3], [6.45, -0.15, 4.9], [6.45, -0.2, 3.9], [6.4, -0.6, 3.5]], 0.17, M.steel, { sides: 14, smooth: 0.3, clamps: [0.2, 0.5] });
    k.tube([[3.6, 0.0, 7.4], [3.9, 0.02, 7.0], [5.0, 0.0, 6.6]], 0.06, M.steel, { sides: 8 });
  });

  // MARK: Freelancer-style engines, turned slightly outward.
  both((k) => {
    const g = k.group('Engine', 5.52, -1.42, 3.5), P = { parent: g, segments: 48 };
    g.rotation.y = -0.115;
    const Z = (list, m, o = {}) => k.lathe(list, 0, 0, 0, m, 'z', { ...P, ...o });
    Z([[1.15, 0.45], [1.32, 0.3], [1.45, 0.02], [1.5, -0.3], [1.48, -1.2], [1.43, -1.95]], M.grey); Z([[0, 0.45], [1.15, 0.45]], M.black);
    Z([[1.42, -1.93], [1.47, -1.95], [1.46, -2.3], [1.41, -2.32]], M.steel);
    Z([[1.41, -2.3], [1.37, -3.3], [1.34, -3.6]], M.grey); Z([[1.34, -3.55], [1.38, -3.6], [1.37, -3.72], [1.32, -3.76]], M.pale); Z([[1.32, -3.75], [1.25, -4.25]], M.grey);
    Z([[1.26, -4.24], [1.24, -4.5], [1.17, -4.85], [1.04, -5.15], [0.98, -5.2]], M.steel); for (const z of [-4.24, -4.72]) Z([[z > -4.5 ? 1.265 : 1.21, z], [z > -4.5 ? 1.265 : 1.2, z - 0.03]], M.black);
    M.black.side = THREE.DoubleSide;
    Z([[0.98, -5.2], [0.86, -4.7], [0.72, -4.1], [0, -4.1]], M.black);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); k.bar([c * 0.95, d * 0.95, -5.05], [c * 0.8, d * 0.8, -5.62 - (i % 2) * 0.1], 0.2, 0.06, i % 2 ? M.pale : M.gear, P); }
    Z([[0, -4.4], [0.78, -4.4]], M.glow); Z([[0.62, -4.7], [0.65, -4.85], [0.55, -4.85], [0.53, -4.7]], M.copper); Z([[0.32, -4.6], [0.34, -5.0], [0.24, -5.0], [0.22, -4.6]], M.steel); Z([[0, -4.95], [0.23, -4.95]], M.lamp);
    // Straps, plates, bolted pipes and slots round the casing.
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.2, c = Math.cos(a), d = Math.sin(a); if (i % 3) k.box(0.03, 0.05, 1.1, c * 1.5, d * 1.5, -0.9, M.black, { ...P, turn: [0, 0, a] }); if (i % 2) k.box(0.05, 0.3, 0.42, c * 1.49, d * 1.49, -0.75, M.gear, { ...P, turn: [0, 0, a] }); k.box(0.05, 0.1, 0.16, c * 1.36, d * 1.36, -3.1 - (i % 2) * 0.3, M.black, { ...P, turn: [0, 0, a] }); k.box(0.05, 0.05, 0.26, c * 1.22, d * 1.22, -4.45, M.black, { ...P, turn: [0, -0.15, a] }); }
    for (const e of [0, 0.1]) k.tube([[1.42 + e * 0.4, 0.25, 0.9 - e], [1.58, 0.02 - e, 0.55], [1.6, 0.02 - e, -0.2], [1.57, 0.02 - e, -2.6 - e], [1.5, 0.12, -2.75 - e], [1.44, 0.3 - e, -2.8 - e]], 0.035, M.steel, { parent: g, sides: 8 });
    for (const z of [-0.4, -2.1]) k.box(0.08, 0.26, 0.1, 1.55, -0.03, z, M.copper, P);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(0.24, 0.3, 0.4, Math.cos(a) * 1.28, Math.sin(a) * 1.28, 0.28, M.pale, { ...P, turn: [0, 0, a], bevel: 0.05 }); }
    k.box(0.5, 0.4, 4.0, -1.35, -0.6, -1.8, M.gear, { ...P, bevel: 0.08 });
    k.box(1.4, 0.4, 2.2, 4.0, -0.3, 1.2, M.dark, { bevel: 0.08 }); k.bar([3.6, -2.7, 1.6], [4.9, -2.3, 1.6], 0.5, 0.3, M.gear);
    k.tube([[4.4, -2.9, 3.2], [4.7, -3.1, 2.7], [4.5, -3.3, 2.2], [4.0, -3.35, 2.0]], 0.24, M.steel, { sides: 14, smooth: 0.4 });
  });

  // MARK: Open machinery bay behind the engine.
  both((k) => {
    k.box(0.1, 3.7, 4.6, 2.75, -1.75, -2.9, M.black); k.box(1.3, 0.1, 4.6, 3.3, 0.1, -2.9, M.dark);
    k.bar([4.35, 0.2, 1.8], [4.4, 0.22, -4.8], 0.24, 0.2, M.teal, { bevel: 0.05 }); k.bar([4.3, -0.02, 1.8], [4.32, -0.02, -4.8], 0.1, 0.14, M.green); k.bar([3.85, -3.4, 2], [3.85, -3.4, -4.7], 0.24, 0.14, M.green);
    for (const z of [-0.3, -1.95, -4.05]) k.tube([[2.9, 0.15, z], [3.9, 0.08, z], [4.15, -0.3, z], [4.15, -3.05, z], [3.9, -3.4, z]], 0.075, M.gear, { sides: 8 });
    for (const y of [-0.55, -2.95]) { k.tube([[4.25, y, 0.6], [4.25, y, -4.7]], 0.085, M.pipe, { sides: 10, clamps: [0.25, 0.6, 0.9] }); k.box(0.05, 0.2, 1.0, 4.35, y + 0.02, -4.95, M.gear); }
    // Round tank, valve block, elbows, warm lamps.
    k.lathe([[0, 0.95], [0.3, 0.92], [0.46, 0.75], [0.5, 0.6], [0.5, -0.75], [0.42, -0.92], [0, -0.95]], 3.75, -1.7, -3.35, M.steel, 'y', { segments: 28 }); k.lathe([[0.5, 0.35], [0.53, 0.33], [0.53, 0.25], [0.5, 0.23]], 3.75, -1.7, -3.35, M.gear, 'y', { segments: 28 }); k.box(0.05, 0.5, 0.36, 4.24, -1.45, -3.35, M.gear);
    k.box(0.4, 1.25, 0.3, 3.85, -1.35, -2.45, M.pale, { bevel: 0.05 }); for (let i = 0; i < 5; i++) k.lathe([[0.1, 0], [0.1, 0.06], [0.06, 0.07], [0.05, 0.02], [0, 0.02]], 4.05, -0.85 - i * 0.25, -2.45, i === 2 ? M.black : M.steel, 'x', { segments: 14 }); k.lathe([[0.15, 0], [0.13, -0.2], [0.05, -0.35], [0, -0.35]], 3.85, -1.98, -2.45, M.steel, 'y', { segments: 14 });
    k.tube([[3.7, -0.8, -3.35], [3.7, -0.35, -3.2], [3.75, -0.25, -2.8], [3.8, -0.4, -2.4], [3.4, -0.9, -2.2]], 0.17, M.steel, { sides: 14, smooth: 0.4 }); k.tube([[3.2, -0.3, 0.2], [3.7, -0.28, -0.1], [3.7, -0.3, -1.4], [3.3, -0.8, -1.7]], 0.13, M.copper, { sides: 12, smooth: 0.4 });
    k.tube([[3.6, -2.4, -0.4], [3.8, -2.9, -0.7], [3.8, -3.15, -1.2], [3.6, -3.1, -1.8]], 0.16, M.steel, { sides: 12, smooth: 0.4 }); k.lathe([[0.22, 0], [0.22, 0.1], [0.12, 0.12], [0.1, 0.02], [0, 0.02]], 3.9, -3.0, -2.75, M.steel, 'x', { segments: 20 }); k.tube([[3.2, -3.0, -2.75], [3.9, -3.0, -2.75], [3.9, -3.0, -3.6], [3.7, -2.7, -3.9]], 0.15, M.steel, { sides: 12, smooth: 0.3 });
    k.tube([[3.4, -0.5, -4.2], [3.9, -0.25, -3.9], [4.0, -0.2, -3.3]], 0.025, M.yellow, { sides: 5, smooth: 0.5 }); k.tube([[3.3, -0.5, -4.1], [3.9, -0.32, -3.7], [3.95, -0.4, -3.0]], 0.025, M.red, { sides: 5, smooth: 0.5 });
    k.box(0.5, 2.0, 0.5, 3.6, -1.6, -4.45, M.dark, { bevel: 0.04 }); for (let i = 0; i < 14; i++) k.box(0.05, 0.05, 0.16, 3.87, -1.2 - i * 0.07, -4.5, M.black); k.box(0.05, 0.1, 0.22, 3.87, -0.85, -4.45, M.ember); k.box(0.05, 0.08, 0.1, 3.87, -2.35, -4.5, M.ember);
    k.box(1.7, 3.7, 0.55, 3.55, -1.65, -5.0, M.teal, { bevel: 0.05 }); k.box(0.16, 4.1, 0.24, 4.5, -1.6, -5.3, M.white, { bevel: 0.03 });
    // Hanging lamp on its short arm in front of the leg housing.
    k.tube([[3.2, -3.85, -4.9], [3.5, -4.1, -5.1], [3.5, -4.45, -5.2]], 0.05, M.copper, { sides: 8 }); k.lathe([[0.1, 0], [0.1, -0.4], [0.05, -0.5], [0, -0.5]], 3.5, -4.3, -5.2, M.steel, 'y', { segments: 12 });
  });

  // MARK: Leg housings.
  both((k) => {
    const S = (d) => [[1.7, -0.8], [5.95 - d, -0.95], [6.2 - d, -1.25], [6.2 - d, -3.1], [4.2, -4.65 + d], [2.25, -4.65 + d], [1.75, -4.15]];
    k.loft([{ z: -5.5, p: S(0.35) }, { z: -5.85, p: S(0) }, { z: -8.25, p: S(0) }, { z: -8.6, p: S(0.35) }], M.teal, { radius: 0.06, steps: 2 });
    k.loft([{ z: -5.83, p: S(0).slice(1, 6).map(([x, y]) => [x + (x > 5 ? 0.02 : 0), y - (y < -4 ? 0.02 : 0)]) }, { z: -6.02, p: S(0).slice(1, 6).map(([x, y]) => [x + (x > 5 ? 0.02 : 0), y - (y < -4 ? 0.02 : 0)]) }], M.grey, { radius: 0.05 }); k.loft([{ z: -8.05, p: S(-0.02).slice(1, 6) }, { z: -8.25, p: S(-0.02).slice(1, 6) }], M.grey, { radius: 0.05 });
    k.box(0.06, 1.0, 1.9, 6.2, -1.95, -7.05, M.teal, { bevel: 0.02 });
    // Well on the outer lower corner, foot pad showing inside.
    k.box(0.14, 1.55, 1.95, 6.17, -2.72 - 0.22, -7.05, M.black); k.bar([6.18, -3.05, -7.05], [4.3, -4.55, -7.05], 1.95, 0.14, M.black);
    for (const z of [-6.05, -8.05]) k.bar([6.2, -3.05, z], [4.3, -4.6, z], 0.1, 0.18, M.gear);
    k.bar([5.95, -3.35, -7.05], [4.45, -4.55, -7.05], 1.45, 0.24, M.gear, { bevel: 0.05 }); k.box(0.24, 0.9, 1.2, 6.18, -2.75, -7.05, M.gear, { bevel: 0.06 }); k.box(0.2, 0.3, 0.9, 6.22, -2.3, -7.05, M.white, { bevel: 0.03 });
    for (const [t, dz] of [[0.25, 0.45], [0.25, -0.45], [0.7, 0.45], [0.7, -0.45], [0.5, 0]]) { const x = lerp(5.95, 4.45, t) + 0.1, y = lerp(-3.35, -4.55, t) - 0.12; k.box(0.34, 0.07, 0.3, x, y, -7.05 + dz, M.pale, { turn: [0, 0, 0.67] }); }
    for (const z of [-6.3, -7.8]) k.tube([[6.2, -2.3, z], [6.25, -2.8, z], [6.0, -3.3, z]], 0.05, M.steel, { sides: 6 });
    k.hazard([5.9, -1.02, -5.62], [5.9, -1.02, -8.45], 0.12, [0, 1, 0]);
    // Structure from the housing up into the wing.
    k.shell([[1.5, -5.2], [4.6, -5.2], [5.6, -5.6], [6.3, -7], [6.3, -11.9], [5.0, -12.1], [1.5, -12.1]], (x, z) => 1.5, (x, z) => (z > -8.8 ? -1.05 : -0.1), M.teal, { round: 0.05, cell: 0.9 });
    k.box(1.2, 1.15, 1.6, 5.62, -0.35, -7.3, M.grey, { bevel: 0.1 });
    k.box(0.5, 1.0, 0.8, 4.75, -1.2, -9.25, M.grey, { bevel: 0.05 });
  });

  // MARK: Rear hull: walls round the hold, sloping stern, cargo door.
  const R = {
    b: curve([[-8, -4.05], [-10.25, -4.0], [-15.5, 0.86]]),
    hb: curve([[-8, 2.62], [-10.25, 2.62], [-12.5, 3.05], [-14, 2.75], [-15.5, 1.95]]),
    hw: curve([[-8, 4.75], [-10.25, 4.6], [-12.5, 4.1], [-14, 3.2], [-15.5, 2.35]]),
    ym: curve([[-8, -0.4], [-10.25, -0.2], [-12.5, 0.1], [-14, 0.55], [-15.5, 1.0]]),
    xi: curve([[-8, 2.0], [-10.25, 2.0], [-15.5, 1.15]]),
  };
  both((k) => {
    k.loft([-1.9, -5, -8.2].map((z) => ({ z, p: [[2.0, -4.05], [2.62, -4.05], [2.8, -3.6], [2.8, 1.0], [2.0, 1.0]] })), M.grey, { radius: 0.05, steps: 1 });
    k.loft([-8.0, -9.2, -10.25, -11.4, -12.5, -14, -15.5].map((z) => ({ z, p: [[R.xi(z), R.b(z)], [R.hb(z), R.b(z), 0.08], [R.hw(z), R.ym(z), 0.12], [R.hw(z) - 0.1, Math.max(1.3, R.ym(z) + 0.4)], [R.xi(z), Math.max(1.3, R.ym(z) + 0.4)]] })), M.teal, { radius: 0.05, steps: 2 });
    const at = (z, y) => lerp(R.hb(z), R.hw(z), clamp((y - R.b(z)) / (R.ym(z) - R.b(z)))), f = flankOf(k, at);
    f([[-8.72, 0.0], [-9.15, 0.0], [-9.15, -3.9], [-8.72, -3.9]], 0.06, M.dark); for (let i = 0; i < 12; i++) f(rect(-8.75, -9.12, -0.55 - i * 0.07, -0.51 - i * 0.07), 0.09, M.black, { round: 0 });
    f([[-9.25, 0.0], [-10.0, 0.0], [-10.0, -1.7], [-9.25, -1.7]], 0.05, M.grey); f(rect(-10.1, -10.5, -1.6, -0.3), 0.05, M.teal); f(rect(-10.2, -10.4, -1.0, -0.8), 0.08, M.black); f(rect(-10.2, -10.4, -0.65, -0.5), 0.07, M.navRed, { round: 0 });
    f([[-11.0, -2.7], [-11.6, 0.0], [-13.6, 0.35], [-12.8, -1.1]], 0.04, M.slate); for (let i = 0; i < 7; i++) f([[-11.5 - i * 0.1, -1.6 + i * 0.03], [-11.56 - i * 0.1, -1.6 + i * 0.03], [-11.8 - i * 0.1, -0.9 + i * 0.03], [-11.74 - i * 0.1, -0.9 + i * 0.03]], 0.07, M.black, { round: 0 });
    // White gasket along the stern edge.
    for (const [a, b] of [[-10.3, -12.5], [-12.5, -14], [-14, -15.4]]) k.bar([R.hb(a) + 0.05, R.b(a) + 0.04, a], [R.hb(b) + 0.05, R.b(b) + 0.04, b], 0.14, 0.14, M.white, { bevel: 0.03 });
    for (let i = 0; i < 8; i++) { const z = -10.6 - i * 0.6; k.box(0.14, 0.1, 0.16, R.hb(z) + 0.1, R.b(z) - 0.02, z, M.gear); }
    k.tube([[2.6, -4.05, -10.4], [2.9, -3.95, -10.7], [2.9, -3.6, -11.0]], 0.13, M.gear, { rings: 0.1 });
    // Hold: ribs, light strips, cargo.
    for (let i = 0; i < 7; i++) k.box(0.12, 4.7, 0.16, 1.98, -1.5, -2.4 - i * 1.1, M.gear); k.box(0.06, 0.1, 7.2, 1.9, 0.6, -6.0, M.lamp); k.box(0.08, 0.5, 7.4, 1.94, -3.0, -6.0, M.pale);
    for (const [y, z, m] of [[-3.25, -3.2, M.green], [-3.25, -4.6, M.grey], [-1.95, -3.2, M.tan], [-3.25, -6.0, M.tan], [-1.95, -4.6, M.teal]]) { k.box(1.22, 1.22, 1.24, 1.05, y, z, m, { bevel: 0.06 }); k.box(1.26, 0.1, 1.28, 1.05, y + 0.42, z, M.gear); k.box(1.26, 0.1, 1.28, 1.05, y - 0.42, z, M.gear); }
  });
  K.box(4.2, 0.16, 8.4, 0, -3.98, -6.1, M.pale); for (let i = 0; i < 16; i++) K.box(3.7, 0.03, 0.06, 0, -3.89, -2.5 - i * 0.5, M.black);
  K.box(4.2, 5.0, 0.16, 0, -1.5, -2.0, M.dark); K.box(1.3, 2.1, 0.1, 0, -2.8, -2.12, M.pale, { bevel: 0.04 }); K.box(1.0, 1.8, 0.06, 0, -2.8, -2.2, M.gear);
  K.box(4.4, 0.5, 13.4, 0, 1.2, -8.7, M.dark);
  // Belly under the hold.
  under([[-2.0, -5.0], [2.0, -5.0], [2.0, -8.9], [-2.0, -8.9]], 0.03, M.teal); both((k) => { k.box(1.0, 0.1, 1.7, 0.72, -4.1, -7.0, M.white, { bevel: 0.03 }); for (let i = 0; i < 7; i++) k.box(0.8, 0.06, 0.08, 0.72, -4.17, -6.4 - i * 0.2, M.gear); k.tube([[1.5, -4.15, -5.3], [1.5, -4.15, -8.7]], 0.09, M.pipe, { sides: 8 }); for (let i = 0; i < 6; i++) k.box(0.3, 0.08, 0.42, 1.85, -4.1, -5.3 - i * 0.62, M.grey, { bevel: 0.02 }); });
  under([[-2.5, -9.0], [2.5, -9.0], [2.5, -9.7], [-2.5, -9.7]], 0.05, M.pale); under([[-2.55, -9.75], [2.55, -9.75], [2.55, -10.1], [-2.55, -10.1]], 0.04, M.dark);
  K.tube([[-2.4, -4.12, -9.9], [2.4, -4.12, -9.9]], 0.08, M.steel, { sides: 10 });
  // Stern beam with two slots over the door.
  K.box(6.5, 0.72, 0.5, 0, 1.15, -15.35, M.grey, { bevel: 0.12 }); K.box(3.4, 0.6, 0.3, 0, 1.12, -15.62, M.white, { bevel: 0.06 }); both((k) => { k.box(2.2, 0.32, 0.12, 1.75, 1.18, -15.72, M.gear, { bevel: 0.04 }); k.box(1.9, 0.2, 0.06, 1.75, 1.18, -15.8, M.black); k.box(0.3, 0.12, 0.05, 2.5, 1.18, -15.82, M.ember); });
  {
    // Door in its own axes: local −Z runs up the slope from the lower hinge, +Y points into the hold.
    const g = K.group('Ramp', 0, -4.0, -10.25), P = { parent: g }, slope = Math.atan2(4.86, 5.25), len = 7.05;
    g.rotation.x = slope;
    const out = [[2.5, -0.02], [3.05, -0.55], [3.0, -1.0], [1.95, -len + 0.55], [1.35, -len]], full = [...out, ...[...out].reverse().map(([x, z]) => [-x, z])];
    const pl = (pts, h, m, o = {}) => K.shell(pts, 0.02, -0.1 - h, m, { ...P, round: 0.02, cell: 1.6, ...o }), sym = (p) => [...p, ...[...p].reverse().map(([x, z]) => [-x, z])];
    K.shell(full, 0.06, -0.12, M.grey, { ...P, round: 0.04, cell: 1.6 });
    pl(sym([[2.35, -0.15], [2.8, -0.6], [2.45, -2.3]]), 0.1, M.dark, { round: 0.05 }); pl(sym([[2.4, -2.45], [2.38, -2.62]]), 0.16, M.pale); pl(sym([[2.38, -2.9], [2.36, -3.02]]), 0.14, M.pale);
    pl(sym([[1.5, -3.2], [1.0, -5.9]]), 0.05, M.dark); pl([[2.3, -3.2], [1.65, -3.2], [1.1, -5.9], [1.45, -6.0], [1.9, -5.0]], 0.07, M.grey); pl([[-2.3, -3.2], [-1.65, -3.2], [-1.1, -5.9], [-1.45, -6.0], [-1.9, -5.0]], 0.07, M.grey);
    for (const s of [-1, 1]) { K.bar([2.12 * s, -0.2, -3.3], [1.72 * s, -0.2, -4.9], 0.12, 0.06, M.black, P); K.bar([2.14 * s, -0.23, -3.35], [1.74 * s, -0.23, -4.85], 0.05, 0.05, M.steel, P); K.bar([2.6 * s, -0.24, -0.8], [2.5 * s, -0.24, -1.9], 0.24, 0.06, M.grey, P); }
    for (let i = 0; i < 6; i++) { const x = [-1.2, -0.72, -0.2, 0.12, 0.62, 1.15][i]; K.bar([x, -0.16, -len + 0.1], [x, -0.2, -len + 0.85], 0.06, 0.12, M.steel, P); }
    for (const x of [-0.95, -0.46, 0.88]) K.box(0.4, 0.1, 0.7, x, -0.2, -len + 0.75, M.pale, { ...P, bevel: 0.03 }); K.box(2.3, 0.08, 0.06, 0, -0.18, -len + 1.15, M.pale, P);
    K.box(0.95, 0.06, 0.6, 1.2, -0.22, -0.85, M.steel, P); K.box(0.85, 0.07, 0.5, 1.2, -0.23, -0.85, M.black, P); for (let i = 0; i < 4; i++) K.box(0.82, 0.05, 0.03, 1.2, -0.27, -0.68 - i * 0.12, M.gear, P);
    for (const [x, z] of [[0, -5.7], [0, -0.35]]) { K.box(0.14, 0.06, 0.34, x, -0.2, z, M.gear, P); for (let i = 0; i < 3; i++) K.box(0.05, 0.05, 0.05, x, -0.24, z - 0.1 + i * 0.1, M.white, P); }
    for (let i = 0; i < 9; i++) for (const z of [-3.1, -1.45]) K.box(0.05, 0.03, 0.05, -1.9 + i * 0.475, z < -2 ? -0.27 : -0.22, z, M.steel, P);
    // Inside: treads and yellow edges.
    for (let i = 0; i < 15; i++) K.box(2.4, 0.05, 0.09, 0, 0.08, -0.5 - i * 0.42, M.gear, P); for (const s of [-1, 1]) K.hazard([2.4 * s, 0.09, -0.7], [1.35 * s, 0.09, -len + 0.5], 0.12, [0, 1, 0], g);
  }

  // MARK: Intake blocks on the flanks, in front of the spine.
  both((k) => {
    const S = (d, e = 0) => [[1.4, 0.8], [2.95 - d, 0.95], [3.0 - d, 1.75], [2.6 - d, 2.72 - e], [2.4 - d, 2.86 - e], [1.0, 2.86 - e]];
    k.loft([{ z: 5.05, p: S(-0.05, -0.04) }, { z: 4.7, p: S(-0.08, -0.05) }, { z: 3.6, p: S(0, 0.05) }, { z: 2.7, p: S(0.45, 0.3) }, { z: 2.1, p: S(0.95, 0.55) }], M.tan, { radius: 0.12, steps: 3 });
    k.loft([{ z: 5.78, p: S(0.08, 0.06) }, { z: 5.6, p: S(0, 0) }, { z: 5.0, p: S(-0.03, 0) }], M.grey, { radius: 0.1 });
    // Slanted louvred frame.
    const q = (u, v) => [lerp(lerp(1.76, 2.26, 1 - v), lerp(2.5, 2.92, 1 - v), u), lerp(1.1, 2.76, v)];
    const pr = (u0, u1, v0, v1, z0, z1, m, o) => k.prism([q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1)], z0, z1, m, { bevel: 0.03, ...o });
    pr(0, 1, 0, 1, 5.7, 5.9, M.white, { radius: 0.1 }); pr(0.14, 0.86, 0.07, 0.93, 5.84, 5.92, M.black);
    for (let i = 0; i < 14; i++) { const v = 0.1 + i * 0.06; const a = q(0.15, v), b = q(0.85, v); k.bar([...a, 5.93], [...b, 5.93], 0.05, 0.035, M.gear, { bevel: 0 }); }
    k.box(0.4, 0.42, 0.62, 2.75, 2.2, 2.75, M.white, { bevel: 0.05, turn: [0, 0.35, -0.2] }); k.box(0.05, 0.22, 0.3, 2.96, 2.2, 2.75, M.gear, { turn: [0, 0.35, -0.2] });
    k.bar([2.98, 1.45, 5.0], [2.96, 1.45, 3.4], 0.05, 0.5, M.tan, { bevel: 0.02 });
  });

  // MARK: Dorsal turret with four guns.
  K.lathe([[1.42, 2.78], [1.42, 2.95], [1.3, 3.0], [1.3, 3.1], [0, 3.1]], 0, 0, 4.7, M.gear, 'y', { segments: 40 });
  K.shell([[-0.55, 6.15], [0.55, 6.15], [1.3, 5.6], [1.42, 4.8], [1.3, 3.65], [0.9, 3.2], [-0.9, 3.2], [-1.3, 3.65], [-1.42, 4.8], [-1.3, 5.6]], (x, z) => 3.62 - 0.3 * clamp((z - 5.2) / 0.95) , 3.05, M.dark, { round: 0.1 });
  K.loft([{ z: 5.95, p: mirror([[0.45, 3.1], [0.42, 3.5]]) }, { z: 5.5, p: mirror([[0.95, 3.15], [0.95, 3.6], [0.55, 3.9]]) }, { z: 4.9, p: mirror([[1.1, 3.2], [1.05, 3.95], [0.6, 4.3]]) }, { z: 3.8, p: mirror([[1.1, 3.2], [1.05, 3.95], [0.6, 4.28]]) }, { z: 3.3, p: mirror([[0.95, 3.2], [0.9, 3.7], [0.5, 4.0]]) }].map((r) => (r.p.length === 4 ? { z: r.z, p: [r.p[0], [0.44, 3.4], r.p[1], r.p[2], [-0.44, 3.4], r.p[3]] } : r)), M.tan, { radius: 0.06 });
  K.box(0.5, 0.05, 0.42, 0, 4.32, 4.75, M.teal, { bevel: 0.02 }); K.lathe([[0.12, 0], [0.12, 0.07], [0.07, 0.08], [0, 0.03]], 0, 4.32, 4.75, M.black, 'y', { segments: 16 });
  K.box(0.9, 0.12, 0.9, 0, 4.3, 3.95, M.pale, { bevel: 0.03 }); for (const e of [-1, 1]) K.bar([-0.4 * e, 4.4, 4.35], [0.4 * e, 4.4, 3.55], 0.05, 0.05, M.black); K.cylinder(0.14, 0.3, 0.1, 4.48, 4.3, M.steel, 'z', { segments: 14 }); K.lathe([[0.1, 0], [0.05, 0.01], [0, 0.015]], 0.1, 4.48, 4.46, M.lamp, 'z', { segments: 14 });
  K.box(0.7, 0.3, 0.05, 0, 3.55, 5.92, M.brown, { turn: [-0.75, 0, 0] });
  both((k) => {
    k.box(0.3, 1.15, 1.0, 1.12, 3.85, 4.55, M.grey, { bevel: 0.08 }); k.prism([[0.95, 3.45], [1.25, 3.45], [1.25, 4.45], [1.12, 4.45]], 4.95, 5.12, M.pale, { bevel: 0.03 });
    k.box(0.05, 0.45, 0.45, 1.3, 3.95, 4.55, M.teal, { bevel: 0.02 });
    k.shell([[1.35, 5.95], [2.6, 6.0], [2.7, 3.4], [1.35, 3.3]], 3.18, 3.08, M.green, { round: 0.03 });
    for (const [gx, gy] of [[1.82, 4.36], [2.05, 3.62]]) {
      k.cylinder(0.14, gx - 1.1, (gx + 1.1) / 2 - 0.05, gy - 0.05, 4.5, M.teal, 'x', { segments: 14 });
      const x = gx + 0.22;
      k.loft([{ z: 5.2, p: [[-0.28, -0.12], [0.28, -0.12], [0.32, 0.05], [0.2, 0.17], [-0.2, 0.17], [-0.32, 0.05]] }, { z: 4.6, p: [[-0.34, -0.16], [0.34, -0.16], [0.4, 0.05], [0.24, 0.23], [-0.24, 0.23], [-0.4, 0.05]] }, { z: 3.35, p: [[-0.32, -0.14], [0.32, -0.14], [0.36, 0.05], [0.22, 0.2], [-0.22, 0.2], [-0.36, 0.05]] }].map((r) => ({ z: r.z, p: r.p.map(([a, b]) => [x + a, gy + b]) })), M.gear, { radius: 0.04 });
      for (const e of [-0.17, 0.17]) {
        for (const h of [-0.045, 0.055]) k.box(0.13, 0.05, 1.45, x + e, gy + h, 5.8, M.copper, { bevel: 0.015 });
        k.box(0.06, 0.06, 1.3, x + e, gy, 5.75, M.black); k.box(0.17, 0.2, 0.1, x + e, gy, 5.45, M.steel); k.box(0.17, 0.2, 0.08, x + e, gy, 6.1, M.steel);
        k.box(0.05, 0.05, 1.5, x + e * 1.5, gy + 0.2, 4.35, M.pale); k.lathe([[0.1, 0], [0.1, -0.05], [0, -0.05]], x + e, gy, 3.35, M.navRed, 'z', { segments: 10 });
      }
      // Welded guard rods and loose wires.
      for (const e of [-1, 1]) { k.tube([[x + 0.3 * e, gy + 0.2, 3.5], [x + 0.36 * e, gy + 0.3, 4.4], [x + 0.32 * e, gy + 0.26, 5.3], [x + 0.36 * e, gy, 5.95], [x + 0.3 * e, gy - 0.22, 5.4], [x + 0.32 * e, gy - 0.2, 4.6]], 0.02, M.steel, { sides: 5 }); k.bar([x + 0.34 * e, gy + 0.28, 4.9], [x + 0.33 * e, gy - 0.2, 5.3], 0.03, 0.03, M.steel); }
      k.tube([[x - 0.2, gy + 0.2, 4.9], [x, gy + 0.32, 5.15], [x + 0.2, gy + 0.18, 5.35]], 0.018, M.yellow, { sides: 5, smooth: 0.5 }); k.box(0.4, 0.05, 0.36, x, gy + 0.24, 4.0, M.pale);
    }
  });

  // MARK: Salvaged gatling guns on the shoulders.
  both((k) => {
    const g = k.group('Gatling', 3.42, 1.22, 8.0), P = { parent: g };
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 2, x = Math.cos(a) * 0.1, y = Math.sin(a) * 0.1; k.lathe([[0.03, 3.4], [0.05, 3.4], [0.05, 3.15], [0.062, 3.12], [0.062, 3.0], [0.05, 2.97], [0.05, 1.3]], x, y, 0, M.gear, 'z', { ...P, segments: 10 }); k.lathe([[0, 3.35], [0.035, 3.35]], x, y, 0, M.black, 'z', { ...P, segments: 8 }); k.box(0.07, 0.03, 1.4, Math.cos(a + 1.05) * 0.13, Math.sin(a + 1.05) * 0.13, 2.4, M.pale, { ...P, turn: [0, 0, a - 0.5] }); }
    for (const z of [3.0, 2.6, 2.2, 1.8]) k.lathe([[0.15, z - 0.03], [0.165, z], [0.15, z + 0.03]], 0, 0, 0, M.steel, 'z', { ...P, segments: 14 });
    k.lathe([[0, 1.65], [0.17, 1.62], [0.21, 1.5], [0.22, 0.9], [0.26, 0.85], [0.26, 0.75], [0.22, 0.7]], 0, 0, 0, M.grey, 'z', { ...P, segments: 20 }); k.lathe([[0.225, 1.25], [0.235, 1.24], [0.235, 1.16], [0.225, 1.15]], 0, 0, 0, M.white, 'z', { ...P, segments: 20 }); k.lathe([[0.27, 0.74], [0.3, 0.72], [0.3, 0.62], [0.27, 0.6]], 0, 0, 0, M.copper, 'z', { ...P, segments: 20 });
    k.loft([{ z: 0.65, p: [[-0.24, -0.26], [0.24, -0.26], [0.32, 0], [0.24, 0.28], [-0.24, 0.28], [-0.32, 0]] }, { z: 0.3, p: [[-0.3, -0.3], [0.3, -0.3], [0.38, 0], [0.28, 0.36], [-0.28, 0.36], [-0.38, 0]] }, { z: -1.05, p: [[-0.28, -0.26], [0.28, -0.26], [0.34, 0], [0.26, 0.34], [-0.26, 0.34], [-0.34, 0]] }, { z: -1.22, p: [[-0.2, -0.2], [0.2, -0.2], [0.24, 0], [0.18, 0.24], [-0.18, 0.24], [-0.24, 0]] }], M.gear, { ...P, radius: 0.04 });
    k.box(0.4, 0.05, 0.9, 0, 0.36, -0.55, M.pale, P); for (let i = 0; i < 6; i++) k.box(0.42, 0.05, 0.05, 0, 0.39, -0.2 - i * 0.13, M.gear, P); k.lathe([[0.2, -1.2], [0.24, -1.22], [0.24, -1.28], [0.18, -1.3], [0, -1.3]], 0, 0.02, 0, M.red, 'z', { ...P, segments: 16 });
    for (const e of [-1, 1]) { k.tube([[0.2 * e, -0.3, 0.75], [0.42 * e, -0.1, 0.5], [0.44 * e, 0.15, 0.1], [0.38 * e, 0.4, -0.3], [0.2 * e, 0.42, -0.9]], 0.028, M.steel, { ...P, sides: 6 }); k.tube([[0.42 * e, -0.1, 0.5], [0.46 * e, -0.28, 0.0], [0.4 * e, -0.36, -0.8], [0.2 * e, -0.3, -1.1]], 0.028, M.steel, { ...P, sides: 6 }); }
    for (let i = 0; i < 4; i++) k.tube([[0.1 - i * 0.07, 0.2, 0.62], [0.12 - i * 0.08, 0.44 + i * 0.02, 0.3], [0.16 - i * 0.1, 0.5, -0.1 - i * 0.05], [0.18 - i * 0.12, 0.36, -0.55]], 0.03, i === 1 ? M.lime : M.red, { ...P, sides: 6, smooth: 0.5 });
    k.lathe([[0.24, -0.3], [0.24, -0.5], [0.3, -0.54], [0.3, -0.64], [0, -0.64]], 0, 0, 0.0, M.gear, 'y', { ...P, segments: 20 }); k.box(1.0, 0.07, 0.42, 0.05, -0.68, 0.0, M.white, { ...P, turn: [0, 0, -0.18] }); k.bar([0.0, -0.66, 0.0], [0.0, -1.3, -0.1], 0.4, 0.5, M.gear, P);
  });

  // MARK: Wing-tip thruster pods.
  both((k, s) => {
    const cx = 12.55, hw = curve([[0.36, 0.74], [3.25, 1.38], [4.42, 0.52]]);
    const sec = (d, lo, hi, dx = 0) => [[-0.74 + d, lo], [0.74 - d, lo], [1.38 - d, 3.25], [0.54 - d, hi], [-0.54 + d, hi], [-1.38 + d, 3.25]].map(([x, y]) => [cx + x + dx, y]);
    // Shell open at the front: outer skin, then a dark throat with louvres.
    const ring = (z, d, lo, hi) => sec(d, lo, hi).map(([x, y]) => [x, y, z]);
    k.skin([ring(-10.2, 0, 0.36, 4.45), ring(-8.15, 0, 0.36, 4.42), ring(-8.03, 0.03, 0.39, 4.39), ring(-8.03, 0.14, 0.5, 4.28), ring(-8.6, 0.24, 0.6, 4.18), ring(-9.6, 0.3, 0.66, 4.1)], M.grey, { crease: 25, caps: [false, true] });
    k.prism(sec(0.2, 0.56, 4.2), -9.5, -9.2, M.gear, { bevel: 0 }); { const a = sec(0.04, 0.4, 4.38); a.forEach((p, i) => { const q = a[(i + 1) % a.length]; k.bar([p[0], p[1], -8.04], [q[0], q[1], -8.04], 0.1, 0.1, M.pale, { bevel: 0.03 }); }); }
    for (let i = 0; i < 9; i++) { const y = 0.85 + i * 0.36, w = (hw(y) - 0.2) * 2; k.box(w, 0.04, 0.62, cx, y, -8.62, M.pale, { turn: [0.38, 0, 0] }); }
    for (let i = 0; i < 4; i++) for (const e of [-0.3, 0.3]) k.lathe([[0.1, 0], [0.13, 0.03], [0.13, 0.3], [0.09, 0.32]], cx + e, 1.3 + i * 0.6, -9.2, M.steel, 'z', { segments: 12 });
    k.loft([{ z: -8.2, p: [[-0.42, 3.05], [0.42, 3.05], [0.42, 4.3], [-0.42, 4.3]] }, { z: -8.95, p: [[-0.42, 2.8], [0.42, 2.8], [0.42, 4.3], [-0.42, 4.3]] }].map((r) => ({ z: r.z, p: r.p.map(([x, y]) => [cx + x, y]) })), M.tan, { radius: 0.05 }); for (const e of [-0.2, 0.2]) k.bar([cx + e, 3.1, -8.16], [cx + e, 4.28, -8.16], 0.04, 0.05, M.brown);
    k.loft([{ z: -8.12, p: [[-0.4, 0.55], [0.4, 0.55], [0.32, 1.5], [-0.32, 1.5]] }, { z: -8.8, p: [[-0.4, 0.5], [0.4, 0.5], [0.32, 1.4], [-0.32, 1.4]] }].map((r) => ({ z: r.z, p: r.p.map(([x, y]) => [cx + x, y]) })), M.tan, { radius: 0.05 });
    // Tan rear casing, tapering to the nozzles.
    k.loft([{ z: -10.1, d: 0, lo: 0.36, hi: 4.45 }, { z: -11.8, d: 0, lo: 0.36, hi: 4.45 }, { z: -14.0, d: 0.06, lo: 0.36, hi: 4.05 }, { z: -15.3, d: 0.14, lo: 0.42, hi: 3.72 }, { z: -15.8, d: 0.3, lo: 0.6, hi: 3.45 }].map(({ z, d, lo, hi }) => ({ z, p: sec(d, lo, hi).map(([x, y]) => [x, Math.min(y, hi)]) })), M.tan, { radius: 0.07 });
    // Flank plates: an outline of [z, y] on the outer (e = 1) or inner (e = −1) face.
    const face = (e) => { const g = k.group('PodFace', cx, 0, 0); g.rotation.z = (-e * Math.PI) / 2; return (pts, h, m, o = {}) => k.shell(pts.map(([z, y]) => [-e * y, z]), (u) => hw(-e * u) + h, (u) => hw(-e * u) - 0.06, m, { parent: g, cell: 0.9, round: 0.02, ...o }); };
    for (const e of [1, -1]) {
      const f = face(e);
      // Grey nose cut by the diagonal, inner black plate, white line, tan belly plate.
      f([[-8.15, 4.3], [-9.0, 4.38], [-11.4, 2.55], [-10.95, 0.45], [-8.15, 0.45]], 0.035, M.grey);
      f([[-8.5, 2.95], [-9.35, 2.4], [-9.55, 1.9], [-9.2, 0.55], [-8.5, 0.55]], 0.06, M.grey); f([[-9.5, 2.45], [-11.1, 2.45], [-11.15, 1.75], [-9.6, 1.75]].map(([z, y]) => [z, y - 0.55]), 0.06, M.dark); f([[-9.7, 1.35], [-11.0, 1.35], [-11.0, 1.27], [-9.7, 1.27]], 0.09, M.gear, { round: 0 });
      for (const z of [-9.6, -10.85]) { f(rect(z, z - 0.18, 0.6, 1.05), 0.06, M.gear, { round: 0.03 }); f(rect(z - 0.05, z - 0.13, 0.66, 0.99), 0.08, M.black, { round: 0 }); }
      for (const y of [3.65, 1.9]) f([[-9.05, y + 0.2], [-9.05, y - 0.2], [-9.4, y]], 0.075, M.yellow, { round: 0 });
      for (let i = 0; i < 3; i++) f([[-8.4, 3.4 + i * 0.22], [-8.7, 3.55 + i * 0.22], [-8.7, 3.65 + i * 0.22], [-8.4, 3.5 + i * 0.22]], 0.05, M.yellow, { round: 0 });
      f([[-11.5, 2.5], [-12.4, 2.5], [-12.4, 0.95], [-11.15, 0.95]], 0.045, M.tan); f(rect(-11.7, -12.2, 2.0, 2.2), 0.07, M.brown); f(rect(-11.7, -12.2, 1.65, 1.85), 0.07, M.brown); f(rect(-11.65, -12.5, 1.1, 1.35), 0.08, M.brown);
      f([[-11.05, 0.9], [-15.3, 0.9], [-15.3, 0.45], [-11.0, 0.42]], 0.04, M.tan); for (let i = 0; i < 3; i++) { f(rect(-11.35, -12.65, 0.52 + i * 0.13, 0.57 + i * 0.13), 0.07, M.black, { round: 0 }); f(rect(-13.2, -14.6, 0.52 + i * 0.13, 0.57 + i * 0.13), 0.07, M.black, { round: 0 }); }
      f([[-9.3, 3.3], [-10.4, 3.3], [-10.4, 3.26], [-9.3, 3.26]], 0.07, M.black, { round: 0 }); f(rect(-10.0, -10.8, 3.72, 3.92), 0.05, M.brown);
      f([[-13.4, 3.5], [-15.2, 3.2], [-15.3, 2.95], [-13.7, 2.95]], 0.06, M.tan);
      // Folding clamp: tan hinges, dark jaw wrapped round the tail.
      const X = (d) => cx + e * d, H = (y) => hw(y);
      for (const y of [2.78, 1.2]) { k.box(0.24, 0.3, 0.5, X(H(y) + 0.1), y, -12.55, M.brown, { bevel: 0.04 }); k.box(0.34, 0.4, 0.62, X(H(y) + 0.24), y, -13.1, M.white, { bevel: 0.05 }); k.box(0.3, 0.36, 0.6, X(H(y) + 0.42), y, -13.72, M.white, { bevel: 0.05 }); k.bar([X(H(y) + 0.5), y, -13.9], [X(H(y) + 0.72), y, -14.9], 0.3, 0.32, M.gear, { bevel: 0.06 }); k.bar([X(H(y) + 0.72), y, -14.85], [X(H(y) + 0.66), y, -15.55], 0.26, 0.3, M.gear, { bevel: 0.06 }); k.bar([X(H(y) + 0.66), y, -15.5], [X(H(y) + 0.2), y, -15.45], 0.2, 0.26, M.gear, { bevel: 0.05 }); k.cylinder(0.12, 0.34, X(H(y) + 0.45), y, -13.9, M.steel, 'y', { segments: 12 }); }
      k.box(0.22, 0.62, 1.7, X(H(2) + 0.14), 2.0, -13.1, M.tan, { bevel: 0.05 }); k.box(0.12, 0.4, 0.5, X(H(2) + 0.24), 2.0, -12.85, M.brown, { bevel: 0.03 });
      k.box(0.26, 1.35, 1.35, X(H(2) + 0.62), 2.0, -14.85, M.dark, { bevel: 0.08 }); k.box(0.1, 0.34, 0.95, X(H(2) + 0.77), 2.0, -14.8, M.gear, { bevel: 0.03 }); k.box(0.06, 0.14, 0.2, X(H(2) + 0.83), 2.0, -14.7, M.white);
      // Rear corner frame.
      k.bar([X(0.62), 0.6, -15.85], [X(1.18), 3.2, -15.85], 0.16, 0.24, M.tan, { bevel: 0.04 }); k.bar([X(1.18), 3.2, -15.85], [X(0.72), 4.0, -15.7], 0.16, 0.24, M.tan, { bevel: 0.04 }); k.bar([X(0.95), 3.55, -15.6], [X(1.35), 3.6, -15.4], 0.12, 0.3, M.tan); k.bar([X(0.72), 0.5, -15.6], [X(0.95), 0.2, -15.5], 0.12, 0.26, M.tan);
      k.bar([X(0.3), 1.75, -15.95], [X(0.85), 2.4, -15.9], 0.09, 0.12, M.steel); k.bar([X(0.3), 1.75, -15.95], [X(0.78), 1.2, -15.9], 0.09, 0.12, M.steel);
      for (let i = 0; i < 6; i++) k.box(0.22, 0.04, 0.1, X(0.72), 1.55 + i * 0.09, -15.85, M.pale);
    }
    // Rear bulkhead, two nozzles.
    k.prism([[cx - 0.72, 0.5], [cx + 0.72, 0.5], [cx + 1.08, 3.2], [cx + 0.62, 3.75], [cx - 0.62, 3.75], [cx - 1.08, 3.2]], -15.9, -15.6, M.gear, { bevel: 0.03 }); k.box(1.3, 0.5, 0.1, cx, 0.62, -15.9, M.steel); for (let i = 0; i < 5; i++) k.box(1.25, 0.04, 0.1, cx, 0.45 + i * 0.09, -15.96, M.tan); k.box(1.2, 0.36, 0.1, cx, 3.95, -15.72, M.steel); for (let i = 0; i < 4; i++) k.box(1.15, 0.04, 0.12, cx, 3.84 + i * 0.08, -15.8, M.tan);
    for (const [y, r, z] of [[2.98, 0.52, -16.0], [1.55, 0.66, -16.15]]) {
      const Z = (list, m, seg = 36) => k.lathe(list, cx, y, z, m, 'z', { segments: seg });
      Z([[r * 0.96, 0.4], [r, 0.3], [r * 1.02, 0.02], [r * 0.98, -0.08], [r * 0.84, -0.1]], r > 0.6 ? M.gear : M.white); Z([[r * 0.84, -0.1], [r * 0.72, 0.2], [r * 0.5, 0.42], [0, 0.42]], M.black); Z([[r * 0.7, 0.1], [r * 0.72, 0.02], [r * 0.62, 0.02], [r * 0.6, 0.1]], M.copper); Z([[0, 0.12], [r * 0.6, 0.12]], M.glow); Z([[r * 0.34, 0.14], [r * 0.34, 0.02], [r * 0.24, 0.02], [r * 0.24, 0.14]], M.steel, 24); Z([[0, 0.05], [r * 0.24, 0.05]], M.lamp, 20);
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; k.box(0.05, r * 0.16, 0.3, cx + Math.sin(a) * r * 1.02, y + Math.cos(a) * r * 1.02, z + 0.14, M.pale, { turn: [0, 0, -a] }); }
    }
    // Top: grey lid, armoured spine, rails, vents.
    const t = curve([[-8, 4.45], [-11.8, 4.45], [-14, 4.05], [-15.3, 3.72], [-15.8, 3.5]]), top = (x0, x1, z0, z1, h, m, o = {}) => k.shell([[cx + x0, z0], [cx + x1, z0], [cx + x1, z1], [cx + x0, z1]], (x, z) => t(z) + h, (x, z) => t(z) - 0.08, m, { cell: 1, round: 0.03, ...o });
    k.slab([[-7.6, 4.5], [-7.65, 4.58], [-9.1, 4.78], [-9.25, 4.7], [-9.25, 4.42], [-8.0, 4.42]], cx - 0.5, cx + 0.5, M.grey, { bevel: 0.04 }); k.slab([[-9.4, 4.42], [-9.5, 4.72], [-9.85, 4.82], [-10.15, 4.42]], cx - 0.45, cx + 0.45, M.gear, { bevel: 0.03 }); for (const e of [-0.12, 0.12]) k.box(0.1, 0.05, 0.5, cx + e, 4.66, -9.95, M.black, { turn: [0.6, 0, 0] });
    top(-0.5, 0.5, -8.05, -11.2, 0.04, M.tan); k.slab([[-10.9, 4.42], [-11.25, 4.72], [-12.35, 4.7], [-12.45, 4.5], [-13.2, 4.38], [-13.3, 4.1]], cx - 0.42, cx + 0.42, M.tan, { bevel: 0.05 }); top(-0.3, 0.3, -10.35, -11.0, 0.12, M.tan, { round: 0.06 }); k.lathe([[0.11, 0], [0.11, 0.04], [0, 0.02]], cx, 4.72, -11.8, M.black, 'y', { segments: 14 });
    for (const e of [-1, 1]) { k.bar([cx + 0.6 * e, 4.45, -9.1], [cx + 0.6 * e, 4.45, -11.3], 0.1, 0.12, M.tan, { bevel: 0.03 }); k.bar([cx + 0.6 * e, 4.52, -11.4], [cx + 0.6 * e, 4.4, -12.5], 0.14, 0.26, M.tan, { bevel: 0.05 }); k.box(0.08, 0.2, 0.9, cx + 0.42 * e, 4.36, -13.0, M.brown, { turn: [0.2, 0, 0] }); k.box(0.3, 0.12, 1.0, cx + 0.36 * e, t(-14.8) + 0.04, -14.85, M.white, { turn: [0.25, 0, 0], bevel: 0.03 }); k.lathe([[0.07, 0], [0.07, 0.06], [0, 0.05]], cx + 0.36 * e, t(-14.6) + 0.1, -14.6, M.steel, 'y', { segments: 10 }); }
    top(-0.18, 0.18, -14.3, -15.4, 0.03, M.green); for (let i = 0; i < 6; i++) top(-0.24, 0.24, -13.55 - i * 0.09, -13.6 - i * 0.09, 0.03, M.brown, { round: 0 });
    // Keel: long tan box under the pod with side rails.
    k.slab([[-7.75, 0.0], [-7.85, 0.35], [-8.1, 0.45], [-15.0, 0.45], [-15.05, 0.08], [-12.4, -0.5], [-8.3, -0.55], [-7.8, -0.35]], cx - 0.36, cx + 0.36, M.tan, { bevel: 0.05 }); k.box(0.62, 0.5, 0.24, cx, 0.12, -7.78, M.tan, { bevel: 0.05 }); k.box(0.5, 0.05, 1.1, cx, -0.56, -9.5, M.brown, { bevel: 0.02 }); k.lathe([[0.1, 0], [0.1, -0.03], [0, -0.01]], cx, -0.4, -12.5, M.black, 'y', { segments: 14 });
    for (const e of [-1, 1]) { k.bar([cx + 0.4 * e, -0.1, -8.3], [cx + 0.4 * e, -0.1, -12.3], 0.08, 0.09, M.white); k.box(0.1, 0.2, 0.42, cx + 0.42 * e, -0.1, -10.8, M.white, { bevel: 0.03 }); k.box(0.1, 0.62, 0.2, cx + 0.5 * e, 0.15, -7.95, M.tan, { bevel: 0.03 }); k.bar([cx + 0.55 * e, 0.36, -8.3], [cx + 0.55 * e, 0.36, -13.6], 0.24, 0.12, M.tan, { bevel: 0.03 }); }
    k.box(0.1, 0.06, 0.26, cx, t(-15.7) + 0.02, -15.7, s > 0 ? M.navRed : M.lamp);
  });

  // MARK: Landing gear. Feet at y = −6.75.
  for (const [n, s] of [['FR', 1], ['FL', -1]]) {
    // Nose legs: at rest they reach forward and down under the chin; 82° stands them up.
    const g = K.group(`Gear_${n}`, 0.68 * s, -3.9, 14.25), a = (82 * Math.PI) / 180, l = 2.85;
    // Drawn standing up (y down), then folded by the inverse of the app's motion.
    const h = K.group('Leg', 0, 0, 0, g), Q = { parent: h };
    g.rotation.x = -a;
    K.cylinder(0.24, 0.5, 0, 0, 0, M.steel, 'x', { ...Q, segments: 20 }); K.lathe([[0.13, 0.25], [0.13, 0.31], [0, 0.31]].map(([r, q]) => [r, q * s]), 0, 0, 0, M.gear, 'x', { ...Q, segments: 16 });
    K.bar([0, 0, 0], [0.02 * s, -0.95, 0.32], 0.34, 0.42, M.white, { ...Q, bevel: 0.08 }); K.cylinder(0.19, 0.46, 0.02 * s, -0.98, 0.33, M.gear, 'x', { ...Q, segments: 18 });
    K.bar([0.02 * s, -0.98, 0.33], [0.04 * s, -2.2, 0.0], 0.24, 0.32, M.pale, { ...Q, bevel: 0.06 }); K.bar([0.02 * s, -0.5, -0.28], [0.04 * s, -2.1, -0.16], 0.1, 0.12, M.steel, Q); K.bar([0.2 * s, -1.1, 0.3], [0.2 * s, -2.1, 0.25], 0.07, 0.08, M.red, Q);
    K.cylinder(0.15, 0.5, 0.04 * s, -2.3, 0.0, M.gear, 'x', { ...Q, segments: 16 });
    K.box(0.5, 0.26, 0.9, 0.04 * s, -l + 0.2, 0.05, M.pale, { ...Q, bevel: 0.07 }); K.box(0.86, 0.14, 0.36, 0.04 * s, -l + 0.2, 0.1, M.white, { ...Q, bevel: 0.03 });
    K.slab([[0.3, -l + 0.36], [0.62, -l + 0.12], [0.66, -l], [0.25, -l]], (0.04 * s) - 0.18, (0.04 * s) + 0.18, M.white, { ...Q, bevel: 0.03 }); K.slab([[-0.3, -l + 0.32], [-0.68, -l + 0.12], [-0.72, -l], [-0.25, -l]], (0.04 * s) - 0.22, (0.04 * s) + 0.22, M.gear, { ...Q, bevel: 0.03 });
    for (const e of [-1, 1]) K.tube([[0.04 * s + 0.36 * e, -l + 0.25, 0.1], [0.04 * s + 0.4 * e, -l + 0.12, 0.4], [0.04 * s + 0.3 * e, -l + 0.08, 0.6]], 0.03, M.steel, { ...Q, sides: 6 });
  }
  K.cylinder(0.19, 1.7, 0, -3.9, 14.25, M.gear, 'x', { segments: 18 }); K.box(1.0, 0.4, 0.6, 0, -3.4, 14.1, M.white, { bevel: 0.06 }); K.cylinder(0.26, 0.6, 0, -3.72, 14.55, M.gear, 'x', { segments: 18 });
  both((k) => { k.bar([1.0, -3.0, 13.6], [0.98, -3.95, 14.25], 0.12, 0.4, M.grey, { bevel: 0.04 }); k.lathe([[0.2, 0], [0.2, 0.08], [0.1, 0.1], [0, 0.08]], 1.03, -3.9, 14.25, M.steel, 'x', { segments: 18 }); });
  for (const [n, s] of [['BR', 1], ['BL', -1]]) {
    const g = K.group(`Gear_${n}`, 4.75 * s, -3.7, -7.05), a = (s * 165 * Math.PI) / 180, l = 3.05;
    // Drawn standing, x outward (times s).
    const h = K.group('Leg', 0, 0, 0, g), Q = { parent: h };
    g.rotation.z = a;
    K.cylinder(0.26, 1.2, 0, 0, 0, M.gear, 'z', { ...Q, segments: 20 }); for (const e of [-0.36, 0.36]) { K.bar([0, 0, e], [0.5 * s, -1.15, e * 0.9], 0.3, 0.2, M.gear, { ...Q, bevel: 0.05 }); K.bar([0.5 * s, -1.15, e * 0.9], [0.32 * s, -2.35, e * 0.7], 0.24, 0.18, M.pale, { ...Q, bevel: 0.05 }); }
    K.cylinder(0.17, 1.0, 0.5 * s, -1.15, 0, M.steel, 'z', { ...Q, segments: 18 }); K.bar([0.05 * s, -0.3, 0], [0.4 * s, -1.9, 0], 0.16, 0.16, M.steel, Q); K.cylinder(0.14, 0.9, 0.32 * s, -2.35, 0, M.gear, 'z', { ...Q, segments: 16 });
    K.box(0.62, 0.24, 1.1, 0.34 * s, -l + 0.28, 0, M.gear, { ...Q, bevel: 0.06 });
    for (const e of [-1, 1]) K.slab([[0, -l], [0, -l + 0.26], [0.55 * e, -l + 0.24], [1.15 * e, -l + 0.06], [1.15 * e, -l]], 0.34 * s - 0.34, 0.34 * s + 0.34, M.dark, { ...Q, bevel: 0.03 });
  }

  return bake(THREE, root, {
    moving: ['Ramp', 'Gear_FR', 'Gear_FL', 'Gear_BR', 'Gear_BL'],
    keep: (x, y, z) => (Math.abs(x) < 1.5 && y > -0.8 && z > 13.4 && z < 18.4) || (Math.abs(x) < 2.05 && y > -4 && y < 1 && z < -1.9 && z > -15),
    noShadow: ['Glass', 'Lamp', 'Ember', 'Screen', 'NavRed'],
    maxEdge: 2.8,
    uv: (material, p, n) => {
      const [x, y, z] = n.map(Math.abs), k = 4;
      return (y > x && y > z ? [p[2], p[0]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / k);
    },
  });
}
