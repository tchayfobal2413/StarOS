// Drake Corsair of the web app, modelled by hand from public views of the ship: every outline below was
// measured on them. No game asset, texture or logo is used; the inside is partly invented.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). In flight configuration: one
// long wing to starboard, two wings in a V to port. The hull is not symmetrical: its flank bulges to
// starboard ahead of the engines.
// Named nodes for the app: "Ramp" (rear cargo door, hinged at its bottom edge), "RampFlap" (its second
// half, folded inside), "Gear_*" (stored lying forward; +90° about X deploys them), "WingR" (the long
// wing), "WingLUpper", "WingLLower" (the V): they stand up when the ship is landed.
// The material "EngineGlow" lights up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, rounded, clamp, curve } from '../asgard/detail.js';

const lerp = (a, b, t) => a + (b - a) * t;

/** Diagonal safety stripes for the edges of the cargo door. */
function stripeTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#c9a227';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#17181a';
  for (const x of [-64, 0, 64]) {
    g.beginPath();
    g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}


export function buildCorsair(THREE) {
  const panels = panelTexture(THREE);
  panels.repeat.set(1, 1); // the scale is in the UVs, see bake below
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.4, roughness: 0.5, ...extra });
  const M = {
    hull: mat('Hull', 0x626365, { map: panels, metalness: 0.3, roughness: 0.55 }),
    plate: mat('Plate', 0x707174, { map: panels, metalness: 0.8, roughness: 0.38 }),
    panel: mat('Panel', 0x333437, { map: panels, metalness: 0.5, roughness: 0.55 }),
    black: mat('Black', 0x17181a, { roughness: 0.7 }),
    steel: mat('Steel', 0xa3a4a6, { metalness: 0.85, roughness: 0.33 }),
    gear: mat('Gear', 0x4a4b4e, { metalness: 0.7, roughness: 0.42 }),
    yellow: mat('Trim', 0xe09a10, { metalness: 0.15, roughness: 0.5 }),
    white: mat('White', 0xc9c7c1, { metalness: 0.25, roughness: 0.5 }),
    red: mat('Slat', 0x8a3a26, { metalness: 0.4, roughness: 0.5 }),
    burnt: mat('Burnt', 0x4a4340, { metalness: 0.8, roughness: 0.42, side: THREE.DoubleSide }),
    inside: mat('Inside', 0x646a70, { map: panels, metalness: 0.2, roughness: 0.7 }),
    fabric: mat('Fabric', 0x5b4a38, { metalness: 0, roughness: 0.95 }),
    crate: mat('Crate', 0x6d7466, { metalness: 0.2, roughness: 0.7 }),
    stripe: mat('Stripe', 0xffffff, { map: stripeTexture(THREE), metalness: 0.1, roughness: 0.7 }),
    glass: mat('Glass', 0x2a2620, { metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
    screen: mat('Screen', 0xffb648, { emissive: 0xd8801c, emissiveIntensity: 1.1 }),
    lamp: mat('Lamp', 0xfff2d8, { emissive: 0xffe2b0, emissiveIntensity: 1.6 }),
    glow: mat('EngineGlow', 0xff9a4a, { emissive: 0xff5210, emissiveIntensity: 1.6 }),
    navRed: mat('NavRed', 0xff3020, { emissive: 0xff2010, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'DrakeCorsair';
  const { soup, shell, skin, loft, prism, box, lathe, cylinder, bar, group } = detailKit(THREE, root);
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'L' : 'R');
  const steps = (z0, z1, step) => {
    const n = Math.max(1, Math.ceil(Math.abs(z1 - z0) / step));
    return Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n));
  };
  const bolts = (n, r, x, y, z, axis, size, parent) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
      const p = axis === 'x' ? [x, y + c, z + s] : axis === 'y' ? [x + c, y, z + s] : [x + c, y + s, z];
      lathe([[size, -0.05], [size, 0.05], [0, 0.05]], ...p, M.steel, axis, { parent, segments: 6 });
    }
  };
  /** Flat U or arch seen from the front: the open path `outer`, back along `inner`, from z0 to z1. */
  const arch = (outer, inner, z0, z1, material, options = {}) => prism([...outer, ...[...inner].reverse()], z0, z1, material, { bevel: 0.03, ...options });

  // MARK: Hull. Half widths at the bottom of the flanks (S starboard, P port) and at the shoulders
  // (tS, tP), top and bottom heights, along z.
  const TAIL = -20.7;
  const H = {
    S: curve([[24.6, 3.1], [23, 3.6], [20.8, 4.4], [19, 4.95], [9.4, 7.6], [3.9, 9.2], [-0.6, 9.8], [-5, 6.5], [-20, 6.5], [-27, 6.2]]),
    P: curve([[24.6, 3.1], [23, 3.6], [20.8, 4.2], [19, 4.6], [9.4, 5.75], [3.9, 6.4], [-5, 6.5], [-20, 6.5], [-27, 6.2]]),
    tS: curve([[24.6, 2.5], [23, 2.8], [19, 3.5], [9.4, 5.9], [3.9, 7.3], [-1, 7.8], [-5, 4.5], [-27, 4.3]]),
    tP: curve([[24.6, 2.5], [23, 2.8], [19, 3.3], [9.4, 4.2], [3.9, 4.6], [-5, 4.6], [-27, 4.3]]),
    top: curve([[24.6, 0.1], [23.2, 1.05], [20.7, 1.4], [16, 1.95], [9.4, 2.65], [3.9, 3.3], [0, 3.42], [-27, 3.42]]),
    bottom: curve([[24.6, -1.9], [20.8, -2.7], [TAIL, -2.7], [-26, -1.38]]),
  };
  /** Behind the last strap the sections lean: the rear face goes back toward its top. */
  const lean = (z, y) => (z < TAIL ? z - ((z - TAIL) / (-26 - TAIL)) * (y + 1.38) * 0.31 : z);
  const hullRing = (z, h = 0) => {
    const t = H.top(z) + h, b = H.bottom(z) - h, r = clamp((23.8 - z) / 6, 0.35, 1);
    return rounded([[-H.S(z) - h, b, 0.75 * r], [H.P(z) + h, b, 0.75 * r], [H.tP(z) + h, t, 1.25 * r], [-H.tS(z) - h, t, 1.25 * r]], 0.8, 5)
      .map(([x, y]) => [x, y, lean(z, y)]);
  };
  const stations = [24.6, 23.8, 23, 22, 20.8, 19, 17, 14.5, 12, 9.4, 7.5, 5.6, 3.9, 2, 0.6, -0.8, -2.2, -3.6, -5, -7, -9, -11, -13, -15, -17, -19, TAIL, -22.5, -24.3, -26];
  skin(stations.map((z) => hullRing(z)), M.hull, { name: 'Body', caps: [true, false] });
  /** Band around the hull from z0 back to z1, standing out by h. */
  const strap = (z0, z1, h, material) => skin([hullRing(z0, -0.05), hullRing(z0, h), hullRing(z1, h), hullRing(z1, -0.05)], material, { crease: 25, caps: [false, false] });

  const flankX = (s, z, y) => {
    const k = clamp((y - H.bottom(z)) / (H.top(z) - H.bottom(z)));
    return s > 0 ? lerp(H.P(z), H.tP(z), k) : lerp(H.S(z), H.tS(z), k);
  };
  /** Plate on a flank: outline of [z, y] points, standing out by h. */
  const onFlank = (s, points, h, material, options = {}) => {
    const g = group('Plate', 0, 0, 0);
    g.rotation.z = (-s * Math.PI) / 2;
    const at = (u, z) => flankX(s, z, -s * u);
    return shell(points.map(([z, y]) => [-s * y, z]), (u, z) => at(u, z) + h, (u, z) => at(u, z) - 0.08, material, { parent: g, cell: 1.6, round: 0.03, ...options });
  };
  /** Plate on the top: outline of [x, z] points. */
  const onTop = (points, h, material, options = {}) => shell(points, (x, z) => H.top(z) + h, (x, z) => H.top(z) - 0.08, material, { cell: 1.6, round: 0.03, ...options });
  const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

  // Straps, with the lamp brackets sitting on them; the yellow band.
  strap(4.15, 3.4, 0.05, M.yellow);
  strap(3.4, 3.1, 0.09, M.black);
  for (const z of [19.15, 9.1, -5.05]) strap(z, z - 0.32, 0.07, M.panel);
  skin([hullRing(TAIL + 0.2, -0.05), hullRing(TAIL + 0.2, 0.08), hullRing(TAIL, 0.08), hullRing(TAIL, -0.05)], M.steel, { crease: 25, caps: [false, false] });
  for (const [z, x] of [[19, 2.6], [-1.6, 3.45], [-20.6, 3.45]]) both((s) => {
    const t = H.top(z);
    prism([[x * s, t], [(x + 1.2) * s, t], [(x + 0.75) * s, t + 0.5], [x * s, t + 0.5]], z - 0.3, z + 0.3, M.steel, { bevel: 0.05 });
    box(0.36, 0.24, 0.66, (x + 0.35) * s, t + 0.26, z, M.red);
    if (z > 0 || z < -20) box(0.9, 0.45, 0.6, (z > 0 ? 3.6 : 4.6) * s, H.bottom(z) - 0.2, z, M.steel, { bevel: 0.08 });
  });

  // Flanks: bright metal above, paint below, the paint rising in a slant to the yellow band.
  both((s) => {
    const y = (z, k) => lerp(H.bottom(z), H.top(z), k);
    const quad = (z0, z1, a, b, h, m) => onFlank(s, [[z0, y(z0, a)], [z0, y(z0, b)], [z1, y(z1, b)], [z1, y(z1, a)]], h, m);
    quad(22.6, 19.3, 0.52, 0.86, 0.04, M.plate);
    quad(18.7, 16.9, 0.47, 0.86, 0.04, M.plate);
    quad(12.1, 9.2, 0.46, 0.86, 0.04, M.plate);
    onFlank(s, [[8.7, 0.12], [8.7, 1.8], [4.9, 2.2], [7.6, 0.12]], 0.04, M.plate);
    // Lower strakes.
    for (const [a, b] of [[18.6, 16.6], [12.2, 9.2], [8.7, 4.4], [2.9, -0.4]]) quad(a, b, 0.17, 0.3, 0.035, M.hull);
    if (s > 0) quad(2.9, -4.7, 0.34, 0.8, 0.035, M.hull); else quad(2.9, -0.4, 0.34, 0.8, 0.035, M.hull);
    // Behind the cockpit: yellow mark and vents.
    onFlank(s, [[23.1, -0.55], [23.0, 0.4], [22.75, 0.4], [22.75, -0.55]], 0.06, M.yellow);
    for (let k = 0; k < 3; k++) quad(24.0, 23.3, 0.36 + k * 0.05, 0.38 + k * 0.05, 0.04, M.black);
    // Rear block: machinery bay cut in the flank, then a big plain panel and its hazard ticks.
    onFlank(s, [[-14, -0.6], [-14, 2.5], [-20.2, 2.5], [-20.2, -0.6]], 0.02, M.black);
    for (const [a, b, c, d] of [[-14.4, -16.4, 1.3, 2.3], [-16.8, -19.6, 0.1, 1.1], [-14.4, -16.4, -0.3, 0.9]]) onFlank(s, [[a, c], [a, d], [b, d], [b, c]], 0.3, M.gear);
    for (let k = 0; k < 4; k++) onFlank(s, [[-17.1 - k * 0.6, 0.25], [-17.1 - k * 0.6, 0.95], [-17.4 - k * 0.6, 0.95], [-17.4 - k * 0.6, 0.25]], 0.36, M.black);
    const xb = (z, yy) => (flankX(s, z, yy) + 0.12) * s;
    bar([xb(-16.8, 2.4), 2.4, -16.8], [xb(-20, 1.2), 1.2, -20], 0.18, 0.18, M.steel);
    bar([xb(-14, -0.95), -0.95, -14], [xb(-20.2, -0.95), -0.95, -20.2], 0.5, 0.5, M.gear);
    onFlank(s, [[-21.2, -1.0], [-21.2, 2.1], [-26.0, 2.1], [-25.4, 0.0], [-23.2, -1.0]], 0.035, M.hull);
    for (let k = 0; k < 3; k++) onFlank(s, [[-24.9 - k * 0.3, -1.15], [-25.1 - k * 0.3, -0.85], [-25.2 - k * 0.3, -0.85], [-25.0 - k * 0.3, -1.15]], 0.05, M.lamp);
  });
  // Starboard bulge: sensor drum, and the dark windows on its slanted rear face.
  lathe([[1.45, 0], [1.45, 0.7], [1.2, 0.9], [1.0, 0.95], [1.0, 1.45], [0.85, 1.6], [0, 1.6]], 0, 0, 0, M.plate, 'y', { segments: 28, parent: (() => { const g = group('Drum', -8.75, 0.4, 0.6); g.rotation.z = Math.PI / 2; return g; })() });
  onFlank(-1, [[-1.6, -0.6], [-1.6, 2.0], [-4.4, 2.0], [-4.4, -0.6]], 0.05, M.panel);
  onFlank(-1, [[-1.9, 0.2], [-1.9, 1.8], [-2.9, 1.8], [-2.9, 0.2]], 0.08, M.glass);
  onFlank(-1, [[-3.1, 0.2], [-3.1, 1.8], [-4.1, 1.8], [-4.1, 0.2]], 0.08, M.glass);

  // MARK: Deck: raised strip from the cockpit, dark centre line, plates and louvres, long rails.
  loft([
    { z: 23.5, p: [[-2.6, 0.7], [2.6, 0.7], [1.75, 1.75], [-1.75, 1.75]] },
    { z: 22.8, p: [[-2.7, 0.9], [2.7, 0.9], [1.75, 1.95], [-1.75, 1.95]] },
    { z: 19, p: [[-2.7, 1.2], [2.7, 1.2], [1.8, 2.3], [-1.8, 2.3]] },
    { z: 14, p: [[-2.2, 1.9], [2.2, 1.9], [1.6, 2.5], [-1.6, 2.5]] },
    { z: 10.5, p: [[-1.9, 2.3], [1.9, 2.3], [1.5, 2.62], [-1.5, 2.62]] },
  ], M.hull, { radius: 0.12 });
  const deckTop = curve([[23.5, 1.75], [22.8, 1.95], [19, 2.3], [14, 2.5], [10.5, 2.62], [3.9, 3.3]]);
  for (const [a, b, m] of [[22.6, 19.4, M.panel], [18.6, 14.4, M.panel], [14.1, 9.4, M.panel], [8.7, 4.3, M.panel]]) {
    shell(rect(-1.35, 1.35, a, b), (x, z) => deckTop(z) + 0.05, (x, z) => deckTop(z) - 0.1, m, { cell: 1.6, round: 0.03 });
    for (const x of [-1.0, 1.0]) shell(rect(x - 0.05, x + 0.05, a - 0.3, b + 0.3), (_, z) => deckTop(z) + 0.09, (_, z) => deckTop(z), M.gear, { cell: 3, round: 0 });
  }
  box(0.9, 0.12, 0.7, 0, 2.2, 20.9, M.gear);
  both((s) => {
    onTop([[1.9 * s, 11.5], [2.3 * s, 11.5], [2.9 * s, 4.4], [1.9 * s, 4.4]], 0.04, M.hull);
    // Long pale rails to the tail.
    shell(rect(2.8 * s, 2.92 * s, 9, -27.2), (x, z) => H.top(z) + 0.2, (x, z) => H.top(z) - 0.05, M.steel, { cell: 3, round: 0 });
    onTop([[3.15 * s, -6.2], [3.95 * s, -7.0], [3.95 * s, -20.3], [3.15 * s, -20.3]], 0.1, M.plate);
    onTop([[3.15 * s, -21.2], [3.95 * s, -21.2], [3.95 * s, -25.2], [3.15 * s, -26]], 0.1, M.plate);
  });
  onTop([[-2.6, 14.5], [-3.6, 14.2], [-5.2, 4.5], [-3.2, 4.5]], 0.05, M.panel);
  onTop([[-3.1, 13], [-3.7, 12.8], [-4.7, 6.4], [-3.3, 6.4]], 0.09, M.plate);
  onTop([[3.2, 9], [3.6, 9], [3.9, 5], [3.2, 5]], 0.12, M.plate);
  onTop([[-3.2, 2.6], [-6.9, 2.6], [-7.0, -0.8], [-3.9, -4.4], [-3.2, -4.4]], 0.09, M.plate);
  for (let k = 0; k < 6; k++) onTop(rect(-6.6 + k * 0.42, -6.5 + k * 0.42, 0.4, -1.2 - k * 0.33), 0.15, M.black, { round: 0 });
  for (const [x, z] of [[-6.4, 1.9], [-3.9, 1.9], [4.0, 1.6], [4.0, -2.4]]) onTop(rect(x - 0.25, x + 0.25, z + 0.25, z - 0.25), 0.14, M.gear);

  // MARK: Dorsal house: sloped front, three pairs of dark windows between ribs, turret, rear grille.
  const house = (w, t, top) => [[-w, 3.3], [w, 3.3], [t, top], [-t, top]];
  loft([
    { z: 2.3, p: house(1.5, 1.35, 3.5) }, { z: -1.2, p: house(2.7, 1.85, 4.5) }, { z: -22.3, p: house(2.7, 1.85, 4.5) }, { z: -22.8, p: house(2.6, 1.7, 4.3) },
  ], M.plate, { radius: 0.28, steps: 3 });
  for (const z of [-1.3, -4.75, -8.15, -11.6, -15, -18.5]) {
    skin([[z + 0.16, 0.06], [z - 0.16, 0.06]].map(([zz, h]) => rounded([[-2.72 - h, 3.3], [2.72 + h, 3.3], [1.87 + h, 4.5 + h], [-1.87 - h, 4.5 + h]], 0.3, 3).map(([x, y]) => [x, y, zz])), M.gear, { crease: 25, caps: [false, false] });
  }
  both((s) => {
    for (const z of [-3.02, -6.45, -9.87]) {
      bar([2.36 * s, 3.92, z + 1.45], [2.36 * s, 3.92, z - 1.45], 0.02, 0.02, M.black);
      const g = group('Window', 2.3 * s, 3.95, z);
      g.rotation.z = s * -0.96;
      box(1.15, 0.1, 2.95, 0, 0.02, 0, M.black, { parent: g, bevel: 0.03 });
      box(1.0, 0.05, 2.75, 0, 0.07, 0, M.glass, { parent: g });
      for (const e of [-0.7, 0, 0.7]) box(1.0, 0.04, 0.05, 0, 0.1, e, M.gear, { parent: g });
    }
    box(0.14, 0.1, 3, 1.25 * s, 4.53, -20.2, M.black);
  });
  for (const z of [-3, -9.9]) box(1.1, 0.12, 2.3, 0, 4.53, z, M.hull, { bevel: 0.04 });
  prism([[-1.9, 3.45], [1.9, 3.45], [1.5, 4.25], [-1.5, 4.25]], -23.0, -22.7, M.panel);
  for (let k = 0; k < 14; k++) if (k !== 6 && k !== 7) box(0.1, 0.5, 0.06, -1.3 + k * 0.2, 3.85, -23.03, M.steel);
  onTop(rect(-2.6, 2.6, -23, -27.1), 0.03, M.panel);
  onTop(rect(-1.6, 1.6, -23.6, -26.9), 0.08, M.hull);
  for (const x of [-1.35, 1.35]) onTop(rect(x - 0.05, x + 0.05, -23.6, -26.9), 0.13, M.black);
  // Turret on the house.
  box(2.3, 0.14, 4.6, 0, 4.55, -14.6, M.hull, { bevel: 0.05 });
  for (const x of [-0.3, 0.3]) cylinder(0.24, 0.1, x, 4.64, -13.6, M.black, 'y', { segments: 14 });
  lathe([[0, 0], [1.15, 0], [1.15, 0.12], [0.95, 0.22], [0.95, 0.32], [0, 0.34]], 0, 4.6, -17.1, M.gear, 'y', { segments: 28 });
  box(0.75, 0.5, 1.1, 0, 5.15, -17.1, M.gear, { bevel: 0.1 });
  both((s) => {
    bar([0.3 * s, 5.2, -17.1], [1.1 * s, 5.35, -17.1], 0.3, 0.3, M.steel);
    box(0.32, 0.36, 1.2, 1.2 * s, 5.35, -17.1, M.gear, { bevel: 0.06 });
    cylinder(0.07, 1.7, 1.2 * s, 5.35, -15.7, M.steel, 'z', { segments: 8 });
  });

  // MARK: Cockpit: faceted glazing over a ledge, the gunner's glazed chin under it.
  const quads = (list, material, name) => soup(list.flatMap(([a, b, c, d]) => (d ? [[a, b, c], [a, c, d]] : [[a, b, c]])), material, name);
  const frame = (a, b, w = 0.13, m = M.hull) => bar(a, b, w, w, m);
  {
    const m = (p) => [-p[0], p[1], p[2]];
    const A = [1.0, -0.12, 26.45], B = [2.2, -0.12, 24.6], C = [2.35, -0.05, 23.3], D = [0.72, 0.95, 24.75], E = [1.55, 1.5, 23.45], F = [1.95, 0.62, 23.4], G = [1.5, 0.45, 24.68];
    const wide = [[A, B, D], [B, C, F, G], [G, F, E, D]];
    quads([[A, D, m(D), m(A)], [D, E, m(E), m(D)], ...wide, ...wide.map((q) => q.map(m))], M.glass, 'Canopy');
    for (const [a, b] of [[A, B], [B, C], [A, D], [D, E], [B, G], [G, D], [G, F], [C, F], [F, E], [A, G]]) { frame(a, b); frame(m(a), m(b)); }
    for (const p of [A, D, E]) frame(p, m(p), p === E ? 0.2 : 0.14);
    frame([0, 0.95, 24.75], [0, 1.5, 23.45], 0.09);
    // Ledge around the glazing, with its yellow lips and lamps.
    shell([[1.05, 26.65], [2.42, 24.7], [2.5, 23], [-2.5, 23], [-2.42, 24.7], [-1.05, 26.65]], -0.2, -0.62, M.hull, { round: 0.1, cell: 1.2 });
    shell([[0.95, 26.45], [2.2, 24.6], [2.3, 23], [-2.3, 23], [-2.2, 24.6], [-0.95, 26.45]], -0.6, -1.1, M.panel, { round: 0.08, cell: 1.2 });
    both((s) => {
      bar([1.12 * s, -0.17, 26.45], [1.85 * s, -0.17, 25.42], 0.16, 0.06, M.yellow);
      box(0.3, 0.2, 0.12, 0.5 * s, -0.85, 26.48, M.lamp);
    });
    box(1.7, 0.26, 0.3, 0, -0.05, 26.42, M.steel, { bevel: 0.06 });
  }
  // Cheeks: the hull closes in on the cockpit, with its pipe and lit housings.
  both((s) => {
    loft([
      { z: 24.6, p: [[2.0 * s, -1.75], [3.15 * s, -1.75], [2.75 * s, -0.1], [2.2 * s, -0.1]] },
      { z: 23.0, p: [[2.0 * s, -1.9], [3.6 * s, -1.9], [2.8 * s, 1.0], [1.7 * s, 1.5]] },
    ], M.hull, { radius: 0.15 });
    bar([2.65 * s, 0.25, 23.6], [2.85 * s, -0.75, 24.75], 0.32, 0.32, M.steel);
    box(0.85, 0.75, 0.3, 2.62 * s, -1.3, 24.65, M.black, { bevel: 0.06 });
    box(0.6, 0.36, 0.1, 2.62 * s, -1.42, 24.82, M.steel);
    for (const y of [-0.02, 0.38]) cylinder(0.16, 0.12, 2.42 * s, y, 23.75, M.gear, 'z', { segments: 12 });
  });
  {
    // Chin: three dark panes in heavy frames, armoured cheeks, belly ring.
    const m = (p) => [-p[0], p[1], p[2]];
    const A = [0.62, -1.3, 25.95], B = [0.62, -3.35, 25.3], C = [1.7, -1.35, 24.2], D = [1.35, -3.3, 23.6];
    quads([[A, B, m(B), m(A)], [A, C, D, B], [A, C, D, B].map(m)], M.glass, 'ChinGlass');
    for (const [a, b] of [[A, B], [A, C], [B, D], [C, D]]) { frame(a, b, 0.2); frame(m(a), m(b), 0.2); }
    frame(A, m(A), 0.22); frame(B, m(B), 0.24);
    box(2.2, 1.6, 0.1, 0, -2.3, 23.2, M.black);
    box(0.8, 1.3, 0.25, 0, -2.3, 23.7, M.gear, { bevel: 0.06 });
    box(0.5, 0.1, 0.05, 0, -2.1, 23.85, M.screen);
    loft([
      { z: 25.15, p: [[-0.95, -3.85], [0.95, -3.85], [1.0, -3.35], [-1.0, -3.35]] },
      { z: 23.6, p: [[-2.0, -3.95], [2.0, -3.95], [1.95, -3.2], [-1.95, -3.2]] },
      { z: 20.0, p: [[-2.5, -4.0], [2.5, -4.0], [2.7, -2.6], [-2.7, -2.6]] },
    ], M.hull, { radius: 0.12 });
    both((s) => {
      loft([
        { z: 24.0, p: [[1.55 * s, -3.4], [2.0 * s, -3.4], [1.95 * s, -2.6], [1.7 * s, -2.4]] },
        { z: 23.0, p: [[1.3 * s, -3.6], [2.45 * s, -3.6], [2.6 * s, -1.9], [1.7 * s, -1.6]] },
        { z: 20.0, p: [[1.3 * s, -3.8], [2.8 * s, -3.8], [3.2 * s, -2.5], [1.7 * s, -2.5]] },
      ], M.hull, { radius: 0.1 });
      box(0.12, 0.5, 1.1, 2.62 * s, -2.75, 22.0, M.panel, { turn: [0.1, 0, 0] });
      for (const z of [21.2, 20.8]) box(0.1, 1.0, 0.14, 2.86 * s, -2.9, z, M.steel);
    });
    lathe([[0, -0.3], [1.55, -0.3], [1.9, -0.12], [1.95, 0.3]], 0, -4.0, 22.0, M.panel, 'y', { segments: 36 });
    lathe([[1.25, -0.02], [1.3, -0.08], [1.4, -0.08], [1.45, 0]], 0, -4.3, 22.0, M.steel, 'y', { segments: 32 });
    bolts(12, 1.7, 0, -4.2, 22, 'y', 0.07);
  }
  // Two seats, dashboard and central console.
  for (const x of [-0.95, 0.95]) {
    const g = group('Seat', x, -0.55, 24.0);
    box(0.7, 0.2, 0.75, 0, 0.35, 0, M.fabric, { parent: g, bevel: 0.06 });
    box(0.7, 1.0, 0.18, 0, 0.85, -0.4, M.fabric, { parent: g, bevel: 0.06, turn: [-0.15, 0, 0] });
    box(0.4, 0.26, 0.15, 0, 1.4, -0.5, M.black, { parent: g });
  }
  box(2.6, 0.35, 0.4, 0, 0.0, 25.1, M.black, { bevel: 0.06 });
  for (const x of [-0.95, -0.32, 0.32, 0.95]) box(0.5, 0.28, 0.05, x, 0.25, 24.95, M.screen, { turn: [0.45, 0, 0] });
  box(0.4, 0.4, 1.2, 0, -0.1, 24.0, M.black);
  box(4.2, 1.7, 0.1, 0, 0.5, 23.05, M.black);
  both((s) => {
    bar([1.5 * s, -0.1, 24.9], [1.2 * s, 0.6, 24.2], 0.06, 0.06, M.yellow);
    bar([1.2 * s, 0.6, 24.2], [1.2 * s, 0.9, 23.3], 0.06, 0.06, M.yellow);
    box(0.8, 0.08, 0.05, 1.1 * s, 0.95, 23.15, M.lamp);
    for (const y of [0.1, 0.4, 0.7]) box(0.7, 0.05, 0.05, 1.1 * s, y, 23.13, M.screen);
  });

  // Four nose guns on round mounts.
  const cannon = (x, y, z, k, parent) => {
    box(0.62, 0.6, 2.6 * k, x, y - 0.06, z, M.white, { parent, bevel: 0.14 });
    box(0.34, 0.3, 1.1 * k, x, y + 0.36, z - 0.35 * k, M.white, { parent, bevel: 0.08 });
    box(0.2, 0.2, 0.9 * k, x, y + 0.36, z + 0.6 * k, M.gear, { parent, bevel: 0.04 });
    box(0.7, 0.28, 1.5 * k, x, y, z + 0.1, M.gear, { parent, bevel: 0.05 });
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) box(0.05, 0.2, 0.12, x + 0.33 * e, y + 0.14, z - 0.9 * k + i * 0.2, M.black, { parent });
    lathe([[0, 0], [0.24, 0], [0.24, 0.5 * k], [0.17, 0.55 * k], [0.17, 0.75 * k], [0.21, 0.8 * k], [0.2, 1.1 * k], [0.09, 3.4 * k], [0, 3.4 * k]], x, y, z + 1.3 * k, M.steel, 'z', { parent, segments: 10 });
    lathe([[0.25, 0.1], [0.27, 0.14], [0.27, 0.34], [0.25, 0.38]], x, y, z + 1.3 * k, M.gear, 'z', { parent, segments: 10 });
  };
  both((s) => {
    lathe([[0, 0], [0.98, 0], [0.98, 0.35], [0.7, 0.75], [0.55, 0.8], [0.55, 1.1], [0, 1.1]].map(([r, h]) => [r, h * s])[s > 0 ? 'slice' : 'reverse'](), 3.75 * s, -1.0, 21.7, M.gear, 'x', { segments: 24 });
    cannon(5.05 * s, -1.0, 21.8, 1.0);
    lathe([[0, 0], [0.75, 0], [0.75, 0.45], [0.5, 0.75], [0.5, 1.0], [0, 1.0]].map(([r, h]) => [r, h * s])[s > 0 ? 'slice' : 'reverse'](), 2.3 * s, -4.0, 21.0, M.gear, 'x', { segments: 22 });
    cannon(3.5 * s, -4.1, 21.0, 0.98);
  });

  // MARK: Side turrets: a drum out of each flank with a glazed cage and two guns looking outward.
  both((s) => {
    const x0 = s > 0 ? 4.1 : 5.3, z0 = 14.5, y0 = -0.2;
    const g = group(`Turret${side(s)}`, x0 * s, y0, z0);
    g.rotation.z = (-s * Math.PI) / 2; // local +Y looks outward
    lathe([[2.0, 0], [2.12, 0.1], [2.16, 1.1], [2.22, 1.2], [2.22, 1.5], [2.14, 1.6], [2.14, 2.15], [2.0, 2.28], [1.78, 2.28], [1.72, 2.1], [1.72, 1.2], [0, 1.2]], 0, 0, 0, M.plate, 'y', { parent: g, segments: 44, crease: 30 });
    lathe([[1.74, 2.29], [1.76, 2.33], [1.88, 2.33], [1.9, 2.29]], 0, 0, 0, M.steel, 'y', { parent: g, segments: 44 });
    // Cage: a box with cut corners, glass between the bars.
    const lo = [[-0.95, -1.2], [0.95, -1.2], [0.95, 1.2], [-0.95, 1.2]].map(([x, z]) => [x, 1.6, z]);
    const hi = [[-0.62, -0.85], [0.62, -0.85], [0.62, 0.85], [-0.62, 0.85]].map(([x, z]) => [x, 3.15, z]);
    const tris = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tris.push([lo[i], lo[j], hi[j]], [lo[i], hi[j], hi[i]]); }
    tris.push([hi[0], hi[1], hi[2]], [hi[0], hi[2], hi[3]]);
    soup(tris, M.glass, 'Cage', g);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [a, b] of [[lo[i], lo[j]], [hi[i], hi[j]], [lo[i], hi[i]]]) bar(a, b, 0.14, 0.14, M.gear, { parent: g }); }
    bar([0, 3.17, -0.85], [0, 3.17, 0.85], 0.12, 0.1, M.gear, { parent: g });
    box(0.7, 0.9, 0.7, 0, 1.7, 0, M.fabric, { parent: g });
    for (const e of [-1, 1]) {
      box(0.5, 0.9, 0.36, 0, 1.9, 1.42 * e, M.gear, { parent: g, bevel: 0.06 });
      box(0.3, 1.5, 0.3, 0, 2.7, 1.42 * e, M.steel, { parent: g, bevel: 0.05 });
      cylinder(0.075, 1.6, 0, 4.0, 1.42 * e, M.steel, 'y', { parent: g, segments: 8 });
      cylinder(0.12, 0.3, 0, 4.7, 1.42 * e, M.gear, 'y', { parent: g, segments: 8 });
    }
  });

  // MARK: Keel under the hull: long armoured trough, lift hatch, machinery behind.
  const K = { w: curve([[18.5, 2.6], [15, 3.1], [4, 4.1], [-1, 4.5], [-15.2, 4.5]]), y: curve([[18.5, -3.9], [16, -4.05], [9, -4.45], [3, -4.7], [-15.2, -4.7]]) };
  const keelRing = (z, h = 0) => rounded([[-K.w(z) + 0.6 - h, K.y(z) - h, 0.4], [K.w(z) - 0.6 + h, K.y(z) - h, 0.4], [K.w(z) + h, -2.5], [-K.w(z) - h, -2.5]], 0.05, 3).map(([x, y]) => [x, y, z]);
  skin([...steps(19.4, 4, 2.2), ...steps(3, -14.4, 2.9)].map((z) => keelRing(z)), M.hull, { name: 'Keel' });
  loft([{ z: -14.4, p: [[-3.9, -4.7], [3.9, -4.7], [4.5, -2.5], [-4.5, -2.5]] }, { z: -15.4, p: [[-3.5, -4.2], [3.5, -4.2], [4.3, -2.5], [-4.3, -2.5]] }], M.panel, { radius: 0.2 });
  for (const z of [9.1, 3.3]) skin([keelRing(z, -0.05), keelRing(z, 0.06), keelRing(z - 0.3, 0.06), keelRing(z - 0.3, -0.05)], M.panel, { crease: 25, caps: [false, false] });
  const under = (x0, x1, z0, z1, h, m) => shell(rect(x0, x1, z0, z1), (x, z) => K.y(z) + 0.08, (x, z) => K.y(z) - h, m, { cell: 2, round: 0.03 });
  both((s) => {
    under(0.25 * s, 2.3 * s, 15.6, 9.6, 0.05, M.plate);
    for (const [a, b] of [[-0.6, -5.4], [-6.6, -13.6]]) { under(0.9 * s, 3.5 * s, a, b, 0.1, M.plate); under(1.15 * s, 3.25 * s, a - 0.3, b + 0.3, 0.15, M.hull); }
    for (let k = 0; k < 7; k++) under((1.3 + k * 0.27) * s, (1.38 + k * 0.27) * s, -1.2, -4.6, 0.19, M.black);
    under(1.3 * s, 2.2 * s, 1.9, 0.9, 0.18, M.gear);
    // Flank recesses above the keel: pods and pipes.
    box(0.5, 0.7, 3.6, (s > 0 ? 5.0 : 6.4) * s, -2.75, 7.0, M.gear, { bevel: 0.15 });
    box(1.1, 0.3, 4.2, 5.1 * s, -2.75, -1.2, M.panel, { bevel: 0.08 });
    for (const z of [0.2, -1.2, -2.6]) box(0.8, 0.16, 0.9, 5.2 * s, -2.92, z, M.gear);
    cylinder(0.13, 8.5, 4.9 * s, -2.85, -8, M.steel, 'z', { segments: 8 });
  });
  under(-2.45, 2.45, 8.6, 0.6, 0.04, M.black);
  under(-1.0, 1.0, 6.8, 0.9, 0.14, M.gear);
  lathe([[0, -0.1], [0.36, -0.1], [0.5, 0], [0.5, 0.2]], 0, -4.7, 5.7, M.steel, 'y', { segments: 20 });
  // Open machinery between the keel and the tail.
  box(6.4, 0.5, 4.6, 0, -2.95, -17.8, M.panel, { bevel: 0.1 });
  box(2.4, 0.7, 2.6, 0, -3.2, -17, M.gear, { bevel: 0.15 });
  both((s) => {
    for (const x of [1.7, 2.6]) cylinder(0.24, 3.4, x * s, -3.15, -17.8, M.steel, 'z', { segments: 12 });
    onFlatTail(1.3 * s, 5.0 * s);
  });
  function onFlatTail(x0, x1) {
    shell(rect(x0, x1, -21.4, -25.2), (x, z) => H.bottom(z) + 0.05, (x, z) => H.bottom(z) - 0.05, M.plate, { cell: 2, round: 0.03 });
  }

  // MARK: Engines. Each hangs on a big pivot disc; `o` below is the distance outboard of its axis.
  const nozzle = (r, x, y, z, parent) => {
    lathe([[r * 1.0, 0.5], [r * 1.04, 0.1], [r * 1.0, -0.3], [r * 0.93, -0.35], [r * 0.86, 0], [r * 0.8, 0.6]], x, y, z, M.burnt, 'z', { parent, segments: 32 });
    cylinder(r * 0.82, 0.08, x, y, z + 0.5, M.glow, 'z', { parent, segments: 28 });
    lathe([[r * 0.42, 0.42], [r * 0.46, 0.36], [r * 0.52, 0.36], [r * 0.56, 0.42]], x, y, z + 0.05, M.burnt, 'z', { parent, segments: 24 });
  };
  both((s) => {
    const g = group(`Engine${side(s)}`, 11.1 * s, 0, 0);
    const P = { parent: g };
    const cross = (list) => list.map(([x, y, r]) => (r === undefined ? [x, y] : [x, y, r]));
    // Upper cowl, with the arch that hoods the nozzle.
    const cowl = (top, tw, bw, low) => cross([[-bw, low, 0.12], [bw, low, 0.12], [tw, top, 0.6], [-tw, top, 0.6]]);
    loft([
      { z: -2.95, p: cowl(3.1, 1.2, 1.62, 1.95) }, { z: -4.7, p: cowl(3.55, 1.6, 1.95, 1.75) }, { z: -6.3, p: cowl(3.66, 1.72, 2.05, 1.62) }, { z: -13.0, p: cowl(3.7, 1.75, 2.08, 1.62) },
    ], M.plate, { ...P, steps: 4 });
    for (const e of [-1, 1]) {
      bar([0.95 * e, 3.2, -3.2], [1.15 * e, 3.68, -6.3], 0.07, 0.05, M.black, P);
      bar([1.15 * e, 3.72, -6.3], [1.15 * e, 3.75, -12.6], 0.07, 0.05, M.black, P);
      box(0.06, 0.55, 0.5, 2.0 * e, 1.95, -8.4, M.gear, P);
      box(0.06, 0.55, 0.5, 2.0 * e, 1.95, -10.2, M.gear, P);
    }
    box(1.1, 0.16, 3.2, 0, 3.72, -11.0, M.panel, { ...P, bevel: 0.05 });
    box(0.75, 0.22, 1.2, 0, 3.75, -10.0, M.gear, { ...P, bevel: 0.05 });
    box(0.45, 0.16, 0.4, 0, 3.78, -7.8, M.red, P);
    arch([[-2.15, 1.6], [-2.1, 2.6], [-1.9, 3.55], [-1.5, 3.82], [1.5, 3.82], [1.9, 3.55], [2.1, 2.6], [2.15, 1.6]],
      [[-1.92, 1.6], [-1.85, 2.6], [-1.65, 3.35], [-1.3, 3.5], [1.3, 3.5], [1.65, 3.35], [1.85, 2.6], [1.92, 1.6]], -15.4, -13.0, M.plate, { ...P, bevel: 0.08 });
    // Yellow lips and the slatted intakes, dark red between grey spines.
    arch([[-1.68, 1.85], [-1.42, 2.75], [-0.98, 3.22], [0.98, 3.22], [1.42, 2.75], [1.68, 1.85]], [[-1.48, 1.85], [-1.25, 2.62], [-0.88, 3.0], [0.88, 3.0], [1.25, 2.62], [1.48, 1.85]], -3.15, -2.72, M.yellow, P);
    const intake = (y0, y1, w0, w1, rows) => {
      prism([[-w0, y0], [w0, y0], [w1, y1], [-w1, y1]], -3.4, -2.55, M.gear, { ...P, bevel: 0.1, radius: 0.15 });
      for (let k = 0; k < rows; k++) {
        const t = (k + 0.7) / (rows + 0.4), y = lerp(y0, y1, t), w = lerp(w0, w1, t) - 0.2;
        for (const e of [-1, 1]) {
          box(w - 0.32, 0.13, 0.05, ((w + 0.32) / 2) * e, y, -2.55, M.black, P);
          box(w - 0.32, 0.055, 0.14, ((w + 0.32) / 2) * e, y, -2.5, M.red, P);
        }
      }
      box(0.56, Math.abs(y1 - y0) - 0.16, 0.18, 0, (y0 + y1) / 2, -2.48, M.steel, { ...P, bevel: 0.04 });
      box(0.24, 0.6, 0.06, 0, (y0 + y1) / 2, -2.38, M.black, P);
    };
    intake(0.85, 2.92, 1.42, 1.0, 10);
    intake(-1.75, -0.25, 0.82, 1.1, 7);
    // Bumper round the front with its four yellow-ringed ports a side.
    shell([[-2.15, -7.5], [-2.15, -3.4], [-1.75, -2.2], [-1.1, -1.85], [1.1, -1.85], [1.75, -2.2], [2.15, -3.4], [2.15, -7.5]], (x, z) => 0.78 - 0.55 * clamp((-6 - z) / 1.5), -0.1, M.hull, { ...P, round: 0.12, cell: 1 });
    box(1.5, 0.09, 0.05, 0, 0.5, -1.83, M.steel, P);
    for (const e of [-1, 1]) {
      cylinder(0.14, 0.05, 1.45 * e, 0.45, -2.0, M.steel, 'z', { ...P, segments: 12 });
      for (let k = 0; k < 4; k++) {
        lathe([[0.15, -0.04], [0.23, -0.04], [0.23, 0.05], [0.15, 0.05], [0.15, -0.04]], 2.17 * e, 0.18, -4.6 - k * 0.66, M.yellow, 'x', { ...P, segments: 14 });
        cylinder(0.15, 0.1, 2.14 * e, 0.18, -4.6 - k * 0.66, M.black, 'x', { ...P, segments: 12 });
      }
      bar([1.0 * e, -0.05, -2.5], [1.0 * e, -0.35, -2.8], 0.22, 0.22, M.steel, P);
    }
    // Machinery in the open middle: dark core, pipes, zigzag guard.
    box(3.2, 1.9, 9.6, 0, 0.75, -8.4, M.black, { ...P, bevel: 0.1 });
    for (const e of [-1, 1]) {
      for (const [y, m, r] of [[1.35, M.steel, 0.1], [1.05, M.gear, 0.13], [0.55, M.steel, 0.12]]) cylinder(r, 7.2, 1.68 * e, y, -9.6, m, 'z', { ...P, segments: 8 });
      for (let k = 0; k < 5; k++) box(0.12, 1.2, 0.34, 1.66 * e, 0.95, -8.2 - k * 1.05, k % 2 ? M.gear : M.panel, P);
      bar([1.75 * e, 0.4, -11.2], [1.75 * e, 1.3, -13.2], 0.2, 0.2, M.steel, P);
      for (let k = 0; k < 4; k++) {
        const z = -7.6 - k * 1.25, x = 2.35 * e;
        for (const [a, b] of [[[0, 0], [0.75, 0.2]], [[0.75, 0.2], [0.95, 0.85]], [[0.95, 0.85], [0.35, 1.15]], [[0.35, 1.15], [0, 0]]]) bar([x, 0.1 + a[1], z - a[0]], [x, 0.1 + b[1], z - b[0]], 0.12, 0.12, M.gear, P);
        bar([2.0 * e, 0.15, z], [2.35 * e, 0.15, z], 0.14, 0.14, M.gear, P);
      }
    }
    // Lower cowl.
    loft([
      { z: -3.15, p: cross([[-1.2, -1.8, 0.5], [1.2, -1.8, 0.5], [1.65, -0.15, 0.1], [-1.65, -0.15, 0.1]]) },
      { z: -4.4, p: cross([[-1.4, -2.05, 0.5], [1.4, -2.05, 0.5], [1.95, -0.1, 0.1], [-1.95, -0.1, 0.1]]) },
      { z: -11.6, p: cross([[-1.4, -2.05, 0.5], [1.4, -2.05, 0.5], [1.95, -0.35, 0.1], [-1.95, -0.35, 0.1]]) },
    ], M.hull, P);
    for (const e of [-1, 1]) {
      arch([[1.72 * e, -0.2], [1.55 * e, -1.2], [1.25 * e, -1.75], [0.55 * e, -1.95]], [[1.5 * e, -0.2], [1.36 * e, -1.1], [1.12 * e, -1.55], [0.55 * e, -1.72]], -3.3, -2.9, M.yellow, P);
      for (let k = 0; k < 7; k++) box(0.05, 0.2, 0.36, 1.93 * e, -0.38, -8.0 - k * 0.5, k % 2 ? M.steel : M.black, P);
    }
    // Main nozzle: petalled drum.
    lathe([[1.2, 0.8], [1.62, 0.5], [1.7, 0.1], [1.7, -2.1], [1.62, -2.6]], 0, 1.4, -13.8, M.gear, 'z', { ...P, segments: 40 });
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      for (const [z, l] of [[-14.55, 1.0], [-15.75, 1.25]]) box(0.44, 0.14, l, Math.cos(a) * 1.73, 1.4 + Math.sin(a) * 1.73, z, M.panel, { ...P, bevel: 0.03, turn: [0, 0, a - Math.PI / 2] });
    }
    nozzle(1.62, 0, 1.4, -16.45, g);
    // Outboard thruster on its ball.
    const bx = 1.95 * s;
    lathe(Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12) * Math.PI; return [Math.cos(a) * 1.08, Math.sin(a) * 1.08]; }), bx, -1.4, -12.2, M.gear, 'x', { ...P, segments: 28 });
    for (const r of [0.95, 0.75]) lathe([[r, 0], [r + 0.03, 0.05], [r + 0.1, 0.05], [r + 0.12, 0]], bx + 0.62 * s, -1.4, -12.2, M.steel, 'x', { ...P, segments: 28 });
    cylinder(0.3, 0.5, bx + 0.95 * s, -1.4, -12.2, M.steel, 'x', { ...P, segments: 16 });
    bar([bx + 0.95 * s, -1.4, -12.2], [bx + 0.5 * s, -0.75, -10.7], 0.22, 0.26, M.steel, P);
    box(0.5, 0.3, 1.6, bx + 0.2 * s, -0.7, -10.6, M.gear, P);
    lathe([[0.8, 0.7], [1.0, 0.5], [1.0, 0.1], [0.92, 0.05], [0.92, -0.3], [0.98, -0.35], [0.98, -0.55], [0.9, -0.6], [0.96, -0.8], [0.88, -0.9], [0.93, -1.1], [0.85, -1.2], [0.88, -1.6]], bx, -1.4, -13.9, M.steel, 'z', { ...P, segments: 32, crease: 28 });
    nozzle(0.86, bx, -1.4, -15.6, g);
    // Lower thruster, a long open barrel under the inner side.
    const lx = -1.0 * s, ly = -3.5;
    lathe([[1.1, -0.9], [1.12, -0.05], [1.26, 0], [1.38, -0.1], [1.4, -0.5], [1.34, -0.55], [1.34, -5.6], [1.4, -5.65], [1.4, -6.4], [1.28, -6.5], [1.3, -7.4], [1.15, -7.7]], lx, ly, -8.4, M.hull, 'z', { ...P, segments: 36, crease: 30 });
    lathe([[1.24, 0], [1.27, 0.06], [1.36, 0.02], [1.39, -0.1]], lx, ly, -8.4, M.steel, 'z', { ...P, segments: 36 });
    lathe([[1.36, -0.12], [1.42, -0.08], [1.42, 0.08], [1.36, 0.12]], lx, ly, -13.7, M.steel, 'z', { ...P, segments: 32 });
    cylinder(1.12, 0.1, lx, ly, -9.0, M.black, 'z', { ...P, segments: 28 });
    box(0.6, 2.2, 0.2, lx, ly, -8.85, M.gear, P);
    for (let k = 0; k < 9; k++) if (k !== 4) for (const e of [-1, 1]) {
      const y = (k - 4) * 0.2, w = Math.sqrt(1.05 - y * y) - 0.34;
      box(w, 0.07, 0.12, lx + (0.34 + w / 2) * e, ly + y, -8.8, M.steel, P);
    }
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; box(0.3, 0.1, 0.8, lx + Math.cos(a) * 1.38, ly + Math.sin(a) * 1.38, -14.6, M.panel, { ...P, turn: [0, 0, a - Math.PI / 2] }); }
    nozzle(1.2, lx, ly, -16.0, g);
    for (const z of [-9.8, -13.0]) box(0.7, 0.8, 0.8, lx * 0.8, -2.25, z, M.gear, { ...P, bevel: 0.1 });
    // Pivot disc between hull and engine: stepped, ribbed on its outer face, on a neck.
    const disc = (profile, m, segments = 60) => {
      const d = group('Disc', (5.0 - 11.1) * s, 0.3, -9.45, g);
      d.rotation.z = (-s * Math.PI) / 2;
      return [d, lathe(profile, 0, 0, 0, m, 'y', { parent: d, segments, crease: 28 })];
    };
    const [d] = disc([[0, 0], [2.9, 0], [2.9, 1.2], [3.5, 1.4], [3.75, 1.55], [3.75, 1.85], [3.62, 1.9], [3.62, 2.0], [3.75, 2.05], [3.75, 2.5], [3.62, 2.55], [3.62, 2.65], [3.7, 2.7], [3.66, 3.0], [3.3, 3.2], [2.9, 3.55], [2.0, 3.65], [0, 3.65]], M.hull);
    lathe([[1.7, 3.5], [1.7, 4.4], [1.45, 4.5]], 0, 0, 0, M.plate, 'y', { parent: d, segments: 36 });
    lathe([[3.76, 2.2], [3.79, 2.22], [3.79, 2.32], [3.76, 2.34]], 0, 0, 0, M.steel, 'y', { parent: d, segments: 60 });
    for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; box(0.16, 0.14, 0.62, Math.cos(a) * 3.12, 3.42, Math.sin(a) * 3.12, M.panel, { parent: d, turn: [0, -a + Math.PI / 2, 0.0] }); }
    // Triangular struts holding it on the hull.
    for (const z of [-5.9, -13.0]) for (const [y, e] of [[3.0, 1], [-2.5, -1]]) prism([[-6.7 * s, y], [-4.3 * s, y], [-4.3 * s, y - 0.9 * e], [-5.4 * s, y - 0.9 * e]], z - 0.35, z + 0.35, M.steel, { ...P, bevel: 0.06 });
  });

  // MARK: Wings. Each group sits on its hinge; the wing runs along local X by `d` (±1). `plan` gives
  // leading and trailing edges along the span.
  const makeWing = (g, d, { s0, s1, le, te, t0, t1 }) => {
    const half = (x, z) => {
      const s = x * d, a = le(s), b = te(s), c = clamp((a - z) / (a - b));
      return lerp(t0, t1, clamp((s - s0) / (s1 - s0))) * (0.3 + 0.7 * Math.min(1, Math.sin(Math.min(1, c / 0.16) * Math.PI / 2), (1 - c) / 0.3));
    };
    const z = (s, c) => lerp(le(s), te(s), c);
    const spans = [...new Set([s0, s0 + (s1 - s0) * 0.12, s1])];
    const outline = [...spans.map((s) => [s * d, le(s)]), ...spans.reverse().map((s) => [s * d, te(s)])];
    shell(outline, half, (x, zz) => -half(x, zz), M.hull, { parent: g, cell: 1.1, round: 0.05, crease: 30 });
    /** Plate on the upper (e = 1), lower (−1) or both faces: [span, chord fraction] points. */
    const tile = (points, h, m, faces = [1, -1]) => {
      const p = points.map(([s, c]) => [s * d, z(s, c)]);
      for (const e of faces) {
        if (e > 0) shell(p, (x, zz) => half(x, zz) + h, (x, zz) => half(x, zz) - 0.06, m, { parent: g, cell: 1.6, round: 0.025 });
        else shell(p, (x, zz) => -half(x, zz) + 0.06, (x, zz) => -half(x, zz) - h, m, { parent: g, cell: 1.6, round: 0.025 });
      }
    };
    /** Raised rib along the chord at span s. */
    const rib = (s, c0, c1, m = M.gear, w = 0.13, h = 0.1) => tile([[s - w / 2, c0], [s + w / 2, c0], [s + w / 2, c1], [s - w / 2, c1]], h, m);
    /** Steel leading edge. */
    for (const s of [s0]) bar([s * d, 0, le(s) - 0.05], [s1 * d, 0, le(s1) - 0.05], 0.22, Math.min(0.36, t1 * 1.1), M.steel, { parent: g });
    return { half, z, tile, rib };
  };
  /** Thin aerial or gun lying along the chord. */
  const rod = (g, x, y, z, length, r, body = 1.2) => {
    lathe([[0, 0], [r * 3, 0], [r * 3.4, 0.2], [r * 3, body * 0.7], [r * 1.6, body], [r, body + 0.1], [r * 0.6, length], [0, length]], x, y, z, M.steel, 'z', { parent: g, segments: 8 });
  };
  const slope = (...points) => curve(points);
  {
    const g = group('WingR', -13.25, 0.7, 0);
    const w = makeWing(g, -1, { s0: 0.6, s1: 25.6, le: slope([0.6, -2.5], [25.6, -14.8]), te: slope([0.6, -15.0], [3.2, -16.7], [25.6, -17.7]), t0: 0.56, t1: 0.24 });
    w.tile([[1.4, 0.06], [4.6, 0.06], [4.6, 0.86], [1.4, 0.86]], 0.035, M.plate);
    for (const [a, b] of [[4.9, 8.6], [8.9, 13.9], [15.1, 19.4], [19.7, 25]]) w.tile([[a, 0.08], [b, 0.08], [b, 0.8], [a, 0.8]], 0.03, a > 9 && a < 19 ? M.plate : M.hull);
    for (const s of [8.8, 10.4, 12.1]) w.rib(s, 0.12, 0.92);
    w.rib(14.5, 0, 1, M.panel, 0.42, 0.12);
    w.tile([[16, 0.86], [24.8, 0.9], [24.8, 0.98], [16, 0.96]], 0.05, M.yellow);
    // Two actuators at the root, on the upper face; the pod behind; aerial through the middle.
    for (const zz of [-7.9, -10.8]) {
      box(1.6, 0.5, 1.0, -0.55, 0.12, zz, M.steel, { parent: g, bevel: 0.1 });
      cylinder(0.5, 1.25, 0, 0, zz, M.gear, 'z', { parent: g, segments: 20 });
      box(3.8, 0.1, 0.14, -3.6, w.half(-3.6, zz) + 0.05, zz - 0.45, M.red, { parent: g });
      box(0.8, 0.14, 1.0, -5.9, w.half(-5.9, zz) + 0.05, zz, M.black, { parent: g });
      box(0.5, 0.1, 0.6, -5.9, w.half(-5.9, zz) + 0.12, zz, M.yellow, { parent: g });
    }
    lathe([[0, 1.9], [0.24, 1.2], [0.36, 0.2], [0.36, -1.3], [0.24, -1.5], [0, -1.5]], -6.3, 0.3, -15.8, M.steel, 'z', { parent: g, segments: 16 });
    rod(g, -14.5, 0.12, -9.2, 7.2, 0.06, 2.4);
    // Four guns in a row under the wing.
    for (let k = 0; k < 4; k++) {
      const x = -(6.0 + k * 2.6), zz = -9 - k * 1.2, y = -w.half(x, zz);
      box(0.3, 0.4, 1.2, x, y - 0.12, zz, M.panel, { parent: g });
      for (const e of [-0.17, 0.17]) lathe([[0, -1.5], [0.15, -1.45], [0.17, 0.7], [0.1, 0.8], [0.08, 1.6], [0, 1.6]], x + e, y - 0.45, zz, M.steel, 'z', { parent: g, segments: 8 });
    }
    // Tip: gun pod slung under the end of the wing.
    box(1.7, 0.5, 3.2, -26.2, 0.02, -16.3, M.steel, { parent: g, bevel: 0.15 });
    box(1.1, 1.1, 3.0, -26.4, -0.7, -16.2, M.gear, { parent: g, bevel: 0.25 });
    box(1.25, 0.35, 1.7, -26.4, -0.7, -16.5, M.steel, { parent: g, bevel: 0.08 });
    box(0.06, 0.4, 0.9, -26.98, -0.6, -15.3, M.red, { parent: g });
    lathe([[0, 0], [0.33, 0], [0.33, 2.4], [0.2, 2.6], [0.16, 4.0], [0.2, 4.05], [0.09, 6.6], [0, 6.6]], -26.4, -0.72, -14.7, M.steel, 'z', { parent: g, segments: 12 });
    box(0.2, 0.2, 0.5, -27.1, 0.1, -16.2, M.navRed, { parent: g });
  }
  for (const [name, x, y, angle, e, z0] of [['WingLUpper', 14.25, 4.3, Math.PI / 4, 1, -4.8], ['WingLLower', 15.35, -4.5, -Math.PI / 4, -1, -5.7]]) {
    const g = group(name, x, y, 0);
    g.rotation.z = angle;
    const s1 = 13.6;
    const w = makeWing(g, 1, { s0: 0.7, s1, le: slope([0.7, z0], [s1, -13.2]), te: slope([0.7, -14.6], [1.6, -15.2], [5.0, -15.2], [s1, -14.7]), t0: 0.36, t1: 0.17 });
    // Hub: the swept armoured root around the hinge, with the long aerial at its front.
    lathe([[0, 0.1], [0.45, 0.1], [0.6, -0.15], [0.62, -3.9], [0.5, -4.15], [0, -4.15]], 0.75, 0, -7.4, M.hull, 'z', { parent: g, segments: 28 });
    box(1.0, 0.7, 2.9, 0.35, 0, -9.4, M.hull, { parent: g, bevel: 0.15 });
    cylinder(0.52, 3.9, 0, 0, -9.4, M.gear, 'z', { parent: g, segments: 22 });
    w.tile([[1.3, 0.3], [1.9, 0.3], [4.6, 0.68], [4.6, 0.8], [1.3, 0.66]], 0.09, M.hull);
    lathe([[0.5, 0], [0.5, 0.2], [0.24, 1.5], [0.24, 1.8], [0.16, 1.9], [0.16, 2.6], [0.05, 2.7], [0.02, 6.6], [0, 6.6]], 0.55, 0, -7.6, M.steel, 'z', { parent: g, segments: 12 });
    w.tile([[1.1, 0.76], [4.2, 0.88], [4.5, 0.95], [1.4, 0.95]], 0.04, M.panel);
    for (const [s, c] of [[2.3, 0.46], [3.6, 0.52], [4.9, 0.6]]) w.rib(s, 0.08, c, M.plate, 0.12, 0.07);
    w.tile([[5.3, 0.1], [8.6, 0.1], [8.6, 0.72], [6.0, 0.72]], 0.03, M.hull);
    w.tile([[9.0, 0.14], [11.4, 0.16], [11.4, 0.7], [9.0, 0.7]], 0.03, M.hull);
    w.tile([[9.0, 0.88], [12.6, 0.8], [12.6, 0.97], [9.0, 0.97]], 0.05, M.yellow);
    w.tile([[5.9, 0.78], [6.7, 0.78], [6.7, 0.9], [5.9, 0.9]], 0.06, M.steel);
    // Two small guns, on the inner face.
    for (const [s, r] of [[4.9, 0.09], [7.0, 0.07]]) {
      const zz = w.z(s, 0.12), yy = e * (w.half(s, zz - 0.8) + 0.24);
      box(0.4, 0.42, 1.5, s, yy, zz - 0.8, M.gear, { parent: g, bevel: 0.08 });
      rod(g, s, yy, zz - 0.2, 3.2, r, 0.9);
    }
    shell([[s1 - 0.1, -13.1], [s1 + 0.35, -13.5], [s1 + 0.35, -14.6], [s1 - 0.1, -14.8]], 0.2, -0.2, M.hull, { parent: g, round: 0.05 });
    box(0.36, 0.42, 0.5, s1 + 0.15, 0, -13.3, M.navRed, { parent: g });
  }
  // Fixed arms carrying the hinges, seen from the front: two links to the upper one, a long double arm below.
  const link = (a, b, r0, r1, z0, z1, m) => {
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]), out = [];
    for (let k = 0; k <= 6; k++) { const u = t + Math.PI / 2 + (k / 6) * Math.PI; out.push([a[0] + Math.cos(u) * r0, a[1] + Math.sin(u) * r0]); }
    for (let k = 0; k <= 6; k++) { const u = t - Math.PI / 2 + (k / 6) * Math.PI; out.push([b[0] + Math.cos(u) * r1, b[1] + Math.sin(u) * r1]); }
    prism(out, z0, z1, m, { bevel: 0.06 });
  };
  link([12.9, 2.9], [14.25, 4.3], 0.75, 0.62, -10.5, -8.2, M.steel);
  cylinder(0.62, 3.6, 13.1, 3.1, -9.35, M.gear, 'z', { segments: 22 });
  for (const z of [-8.15, -10.55]) { lathe([[0, -0.05], [0.42, -0.05], [0.42, 0.05], [0, 0.05]], 13.1, 3.1, z + (z > -9 ? 1.05 : -0.65), M.steel, 'z', { segments: 18 }); }
  for (const [a, b] of [[-8.2, -7.0], [-10.4, -9.2]]) {
    link([12.7, -1.6], [14.4, -3.55], 0.72, 0.7, a, b, M.steel);
    link([14.4, -3.55], [15.35, -4.5], 0.68, 0.6, a - 0.1, b + 0.1, M.hull);
    bar([13.2, -1.5, (a + b) / 2], [14.6, -3.1, (a + b) / 2], 0.5, 0.2, M.black);
  }
  cylinder(0.66, 4.4, 12.7, -1.6, -8.6, M.gear, 'z', { segments: 22 });
  cylinder(0.6, 4.6, 14.4, -3.55, -8.7, M.gear, 'z', { segments: 22 });
  // Starboard hinge bracket.
  for (const z of [-7.9, -10.8]) box(1.2, 0.95, 0.8, -12.95, 0.55, z, M.gear, { bevel: 0.12 });

  // MARK: Cargo bay: a lined room open at the rear, seen when the door is down.
  {
    const FLOOR = -1.42;
    const tris = [];
    const wall = (p, q, toward) => {
      for (let j = 0; j < p.length; j++) {
        const k = (j + 1) % p.length;
        for (const t of [[p[j], p[k], q[k]], [p[j], q[k], q[j]]]) {
          const [a, b, c] = t, u = b.map((v, i) => v - a[i]), v = c.map((x, i) => x - a[i]);
          const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          const d = toward(a.map((x, i) => (x + b[i] + c[i]) / 3));
          if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0) t.reverse();
          tris.push(t);
        }
      }
    };
    const inward = ([x, y]) => [-x, 0.8 - y, 0];
    const ring = (w, t, top, floor, z, leaning) => rounded([[-w, floor, 0.3], [w, floor, 0.3], [t, top, 0.9], [-t, top, 0.9]], 0.8, 5).map(([x, y]) => [x, y, leaning ? lean(-26, y) : z]);
    const outer = hullRing(-26);
    const open = ring(5.75, 4.0, 3.12, FLOOR + 0.02, 0, true);
    const deep = open.map(([x, y, z]) => [x, y, z + 0.6]);
    wall(outer, open, () => [0, 0, -1]);
    wall(open, deep, inward);
    soup(tris.splice(0), M.panel, 'RearFrame', root, 25);
    const room = (z) => ring(5.8, 4.1, 3.2, FLOOR, z, false);
    wall(deep, room(-24), inward);
    for (const z of steps(-24, -13, 2.2).slice(1)) wall(room(z - 2.2), room(z), inward);
    const end = room(-13);
    for (let j = 0; j < end.length; j++) {
      const t = [[0, 0.8, -13], end[j], end[(j + 1) % end.length]], [a, b, c] = t;
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) t.reverse();
      tris.push(t);
    }
    soup(tris, M.inside, 'CargoBay', root, 25);
    const wx = (y) => lerp(5.8, 4.1, (y - FLOOR) / (3.2 - FLOOR));
    for (let i = 0; i < 6; i++) {
      const z = -14.2 - i * 2.1;
      both((s) => {
        bar([(wx(-1.3) - 0.1) * s, -1.3, z], [(wx(2.5) - 0.1) * s, 2.5, z], 0.24, 0.3, M.gear);
        bar([(wx(2.4) - 0.1) * s, 2.4, z], [3.1 * s, 3.1, z], 0.24, 0.3, M.gear);
        if (i < 5) {
          bar([(wx(2.0) - 0.07) * s, 2.0, z - 0.4], [(wx(2.0) - 0.07) * s, 2.0, z - 1.7], 0.1, 0.12, M.lamp);
          bar([(wx(0.2) - 0.06) * s, 0.2, z - 0.35], [(wx(0.2) - 0.06) * s, 0.2, z - 1.75], 0.1, 1.2, M.panel);
        }
      });
      box(6.4, 0.18, 0.3, 0, 3.08, z, M.gear);
      if (i < 5) box(2.2, 0.08, 0.3, 0, 3.12, z - 1.05, M.lamp);
    }
    for (const x of [-3.4, -1.2, 1.2, 3.4]) box(0.18, 0.06, 12.4, x, FLOOR + 0.02, -19.4, M.black);
    for (let i = 0; i < 11; i++) box(9.0, 0.04, 0.1, 0, FLOOR + 0.01, -14 - i * 1.1, M.gear);
    box(9.6, 0.05, 0.5, 0, FLOOR + 0.03, -25.4, M.stripe);
    box(2.6, 3.2, 0.2, 0, 0.18, -13.08, M.gear, { bevel: 0.08 });
    for (const e of [-0.56, 0.56]) box(1.04, 2.8, 0.14, e, 0.05, -13.22, M.panel, { bevel: 0.05 });
    box(0.5, 0.12, 0.06, 0, 1.95, -13.22, M.lamp);
    both((s) => {
      box(1.7, 2.8, 0.7, 2.9 * s, 0, -13.4, M.crate, { bevel: 0.08 });
      for (const y of [-0.7, 0, 0.7]) box(1.4, 0.06, 0.05, 2.9 * s, y, -13.77, M.black);
      box(0.5, 0.35, 0.05, 1.62 * s, 0.9, -13.2, M.screen);
      bar([4.6 * s, FLOOR, -24.6], [4.6 * s, FLOOR + 1.0, -24.6], 0.07, 0.07, M.yellow);
      bar([4.6 * s, FLOOR + 1.0, -24.6], [4.6 * s, FLOOR + 1.0, -22.8], 0.07, 0.07, M.yellow);
      bar([4.6 * s, FLOOR, -22.8], [4.6 * s, FLOOR + 1.0, -22.8], 0.07, 0.07, M.yellow);
    });
    const crate = (x, y, z, w, h, l, material = M.crate) => {
      box(w, h, l, x, y + h / 2, z, material, { bevel: 0.07 });
      for (const e of [-0.36, 0.36]) box(w + 0.06, h + 0.05, 0.1, x, y + h / 2, z + l * e, M.black);
      box(w * 0.4, 0.12, 0.06, x, y + h * 0.62, z - l / 2 - 0.02, M.steel);
    };
    crate(-3.4, FLOOR, -16.2, 1.8, 1.8, 1.8);
    crate(-3.4, FLOOR, -18.4, 1.8, 1.3, 1.8, M.panel);
    crate(3.4, FLOOR, -16.4, 1.9, 1.3, 2.2);
    crate(3.4, FLOOR, -20.4, 1.7, 1.0, 1.9);
  }

  // MARK: Rear cargo door in two halves, hinged at its bottom edge; closed it leans with the rear face.
  {
    const ramp = group('Ramp', 0, -1.3, -26.12);
    ramp.rotation.x = -0.3;
    const L = 4.55, at = (y) => lerp(5.7, 4.05, y / L);
    prism([[-at(0), 0.02], [at(0), 0.02], [at(L), L, 0.8], [-at(L), L, 0.8]], -0.16, 0.14, M.hull, { parent: ramp, bevel: 0.05, radius: 0.12 });
    for (let i = 1; i < 13; i++) { const y = i * 0.35; box(2 * at(y) - 0.4, 0.035, 0.03, 0, y, -0.17, M.black, { parent: ramp }); }
    for (const e of [-1, 1]) {
      bar([(at(0.1) - 0.12) * e, 0.1, -0.17], [(at(L - 0.7) - 0.12) * e, L - 0.7, -0.17], 0.1, 0.08, M.steel, { parent: ramp });
      bar([2.1 * e, 2.1, -0.18], [3.9 * e, 0.4, -0.18], 0.12, 0.05, M.panel, { parent: ramp });
      bar([2.1 * e, 2.1, -0.18], [2.9 * e, L - 0.35, -0.18], 0.12, 0.05, M.panel, { parent: ramp });
      cylinder(0.2, 1.3, 3.2 * e, 0, 0, M.gear, 'x', { parent: ramp, segments: 14 });
      box(0.36, 0.5, 0.24, 1.9 * e, -0.3, -0.02, M.panel, { parent: ramp });
      for (const [x, w] of [[2.5, 0.42], [3.4, 0.42]]) { box(w, 0.2, 0.04, x * e, L - 0.65, -0.18, M.lamp, { parent: ramp }); box(w, 0.12, 0.04, x * e, L - 1.05, -0.18, M.yellow, { parent: ramp }); }
    }
    bar([-2.1, 2.1, -0.18], [2.1, 2.1, -0.18], 0.1, 0.06, M.steel, { parent: ramp });
    box(1.0, 0.2, 0.04, 0, L - 0.65, -0.18, M.lamp, { parent: ramp });
    box(1.0, 0.12, 0.04, 0, L - 1.05, -0.18, M.yellow, { parent: ramp });
    box(10.6, 0.05, 0.05, 0, 0.12, -0.17, M.red, { parent: ramp });
    for (let i = 0; i < 4; i++) box(9, 0.06, 0.05, 0, 0.12 + i * 0.1, 0.15, M.black, { parent: ramp });
    const flap = group('RampFlap', 0, L - 0.02, 0.2, ramp);
    box(7.6, 4.1, 0.12, 0, -2.1, 0.06, M.gear, { parent: flap, bevel: 0.03 });
    for (let i = 0; i < 9; i++) box(7.0, 0.1, 0.04, 0, -0.5 - i * 0.42, 0.01, M.black, { parent: flap });
    for (const e of [-1, 1]) {
      box(0.28, 3.9, 0.04, 3.6 * e, -2.1, 0.005, M.stripe, { parent: flap });
      cylinder(0.1, 1.2, 2.6 * e, 0, 0, M.steel, 'x', { parent: flap, segments: 10 });
    }
    // Upper lip of the opening.
    box(7.0, 0.16, 0.3, 0, 3.42, -27.35, M.steel, { bevel: 0.05 });
  }

  // MARK: Landing gear: four alike legs stored in the keel, feet at y = −6.5.
  for (const [n, x, z] of [['RF', -1.5, 13.4], ['LF', 1.5, 13.4], ['RB', -3.0, -9.5], ['LB', 3.0, -9.5]]) {
    const g = group(`Gear_${n}`, x, -4.15, z);
    g.rotation.x = -Math.PI / 2;
    cylinder(0.2, 1.1, 0, 0, 0, M.steel, 'x', { parent: g, segments: 12 });
    lathe([[0.32, -1.3], [0.32, -0.2], [0.24, 0]], 0, 0, 0, M.gear, 'y', { parent: g, segments: 16 });
    cylinder(0.2, 1.0, 0, -1.6, 0, M.steel, 'y', { parent: g, segments: 14 });
    bar([0, -0.3, -0.36], [0, -1.8, -0.24], 0.14, 0.1, M.steel, { parent: g });
    for (const e of [-1, 1]) {
      bar([0.45 * e, -0.1, 0], [0.28 * e, -1.3, 0], 0.11, 0.18, M.gear, { parent: g });
      box(0.55, 0.16, 1.5, 0.32 * e, -2.27, 0, M.black, { parent: g, bevel: 0.05 });
    }
    box(1.0, 0.2, 0.9, 0, -2.1, 0, M.gear, { parent: g, bevel: 0.06 });
  }

  return bake(THREE, root, {
    moving: ['Ramp', 'RampFlap', 'Gear_RF', 'Gear_LF', 'Gear_RB', 'Gear_LB', 'WingR', 'WingLUpper', 'WingLLower'],
    share: { Gear_LF: 'Gear_RF', Gear_RB: 'Gear_RF', Gear_LB: 'Gear_RF' },
    keep: (x, y, z) => Math.abs(x) < 5.9 && z < -12.9 && z > -27.6 && y > -1.5 && y < 3.25,
    noShadow: ['Glass', 'Lamp', 'Screen', 'NavRed'],
    maxEdge: 2.2,
    uv: (material, p, n) => {
      const [x, y, z] = n.map(Math.abs), k = material.name === 'Stripe' ? 0.6 : 5;
      return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / k);
    },
  });
}
