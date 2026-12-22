// The Hathor site in 3D, modelled for StarOS after public pictures (starcitizen.tools): alignment dishes on
// their concrete towers, the orbital laser platform, the control bunker, and the moon's ground. No game file
// or texture is used; the paint on the towers is redrawn. One unit is about ten metres; distances are shortened to hold in one view.

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit } from './stations.js';
import { random, rockShape, unit } from './worlds.js';

const { PI, abs, cos, exp, floor, hypot, max, min, sin } = Math;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const CONCRETE = '#9a938a', CONCRETE_DARK = '#6d675f', CONCRETE_PALE = '#b8b0a5', DARK = '#26262a', METAL = '#5b5d61', STEEL = '#8d9094',
  PAINT = '#d4532e', WHITE = '#d8d3ca', YELLOW = '#c8901e', BLUE = '#3f8fe0', WARM = '#ffc27a', RED = '#ff3b2f';

// MARK: - Layout

/** Radius of the moon as drawn: its curve shows from up there. */
export const MOON = 430;
export const OLP_AT = new THREE.Vector3(0, 70, 0);
/** Where the emitter ends, under the center of the platform. */
export const EMITTER = 20.6;
/** x, z, then the turn and tilt of the dish at rest, away from the platform. */
export const PAFS = [[-40, 5, 1.9, 1.22], [-13, -42, -2.2, 1.1], [39, -13, -1.7, 1.3]];
export const BUNKER = [23, 25];
export const PIT = 7.5;

// MARK: - Relief

const lattice = (x, y) => { const v = sin(x * 127.1 + y * 311.7) * 43758.5453; return v - floor(v); };
function noise(x, y) {
  const i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return (lattice(i, j) * (1 - u) + lattice(i + 1, j) * u) * (1 - v) + (lattice(i, j + 1) * (1 - u) + lattice(i + 1, j + 1) * u) * v;
}
function fbm(x, y, n) {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < n; i++) { s += a * noise(x, y); t += a; a *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 - 7.7; }
  return s / t;
}

/** Height of the ground, the moon's curve included. `open`: once the laser has opened the cave. */
export function ground(x, z, open = false) {
  const r = hypot(x, z);
  let y = (fbm(x * 0.035 + 4, z * 0.035, 3) - 0.5) * 5 + (fbm(x * 0.17, z * 0.17 + 9, 3) - 0.5) * 1.1;
  // Terraced cliffs, then mountains toward the horizon.
  const cliff = fbm(x * 0.022 + 31, z * 0.022 - 5, 4), shelf = smooth(0.52, 0.55, cliff) * 5 + smooth(0.6, 0.625, cliff) * 5;
  y += shelf * smooth(48, 66, r) * (0.8 + 0.4 * noise(x * 0.3, z * 0.3));
  const ridge = 1 - abs(fbm(x * 0.016 - 8, z * 0.016 + 3, 5) * 2 - 1);
  y += ridge ** 3 * 34 * smooth(72, 150, r) + smooth(90, 170, r) * 3;
  // Levelled where things stand.
  let flat = 1 - smooth(9, 20, r);
  for (const [px, pz] of PAFS) flat = max(flat, 1 - smooth(13, 22, hypot(x - px, z - pz)));
  flat = max(flat, 1 - smooth(5, 11, hypot(x - BUNKER[0], z - BUNKER[1])));
  y = y * (1 - flat) + (fbm(x * 0.2, z * 0.2, 2) - 0.5) * 0.35 * flat;
  if (open && r < 16) {
    const rough = fbm(x * 0.5 + 3, z * 0.5, 4) - 0.5, edge = r + rough * 3.4;
    y += -8.5 * (1 - smooth(1.4, PIT, edge)) + 1.5 * exp(-(((edge - PIT - 1.1) / 1.5) ** 2)) + rough * 2.4 * (1 - smooth(8, 14, r));
  }
  return y - (r * r) / (2 * MOON);
}

/** Tileable relief: its slope in red and green, its height in blue, for the grain of every surface. */
export function grainTexture() {
  const N = 256, at = new Float32Array(N * N), data = new Uint8Array(N * N * 4);
  const cell = (x, y, p) => lattice(((x % p) + p) % p + p * 3.1, ((y % p) + p) % p + p * 1.7);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let s = 0, a = 0.5;
    for (let p = 4; p <= 128; p *= 2) {
      const x = (i / N) * p, y = (j / N) * p, ix = floor(x), iy = floor(y), u = smooth(0, 1, x - ix), v = smooth(0, 1, y - iy);
      s += a * ((cell(ix, iy, p) * (1 - u) + cell(ix + 1, iy, p) * u) * (1 - v) + (cell(ix, iy + 1, p) * (1 - u) + cell(ix + 1, iy + 1, p) * u) * v);
      a *= 0.56;
    }
    at[j * N + i] = s;
  }
  let lo = 9, hi = -9;
  for (const v of at) { lo = min(lo, v); hi = max(hi, v); }
  const get = (i, j) => (at[((j + N) % N) * N + ((i + N) % N)] - lo) / (hi - lo);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j * N + i) * 4, slope = (d) => 255 * min(1, max(0, 0.5 + d * 4));
    data[k] = slope(get(i + 1, j) - get(i - 1, j)); data[k + 1] = slope(get(i, j + 1) - get(i, j - 1)); data[k + 2] = get(i, j) * 255; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** The ground as rings round the target, finer in the middle; `low` and `normal2` are its shape once open. */
export function groundGeometry() {
  const RINGS = 150, SIDES = 264, count = 1 + RINGS * SIDES;
  const a = new Float32Array(count * 3), b = new Float32Array(count * 3), index = [];
  a[1] = ground(0, 0); b[1] = ground(0, 0, true);
  for (let i = 0; i < RINGS; i++) {
    const t = (i + 1) / RINGS, r = 26 * t + 324 * t ** 3.4;
    for (let j = 0; j < SIDES; j++) {
      const w = ((j + (i % 2) / 2) / SIDES) * PI * 2, k = (1 + i * SIDES + j) * 3, x = cos(w) * r, z = sin(w) * r;
      a[k] = b[k] = x; a[k + 2] = b[k + 2] = z;
      a[k + 1] = ground(x, z); b[k + 1] = r < 18 ? ground(x, z, true) : a[k + 1];
      const p = 1 + i * SIDES + j, q = 1 + i * SIDES + ((j + 1) % SIDES);
      if (!i) index.push(0, q, p);
      else { const pp = p - SIDES, qq = q - SIDES; index.push(pp, q, p, pp, qq, q); }
    }
  }
  const make = (at) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals(); return g; };
  const g = make(a), opened = make(b), low = new Float32Array(count);
  for (let i = 0; i < count; i++) low[i] = b[i * 3 + 1];
  g.setAttribute('low', new THREE.BufferAttribute(low, 1));
  g.setAttribute('normal2', opened.attributes.normal);
  return g;
}

/** A worn boulder: rounder and finer than the small stones. */
function boulder(seed) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 5).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm(x * 1.3 + seed + z, y * 1.3 - z * 0.7 + 5, 3), k = 0.62 + n * 0.75, cut = (v, c) => (abs(v) > c ? Math.sign(v) * (c + (abs(v) - c) * 0.25) : v);
    p.setXYZ(i, cut(x * k * 1.25, 0.78), cut(y * k * 0.9, 0.5), cut(z * k, 0.68)); // cut flat on its sides
  }
  g.computeVertexNormals();
  return g;
}

/** Stones all over, bigger toward the cliffs; none on the buildings. */
export function stones(material) {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color();
  const field = (shape, count, seed, place) => {
    const rnd = random(seed), mesh = new THREE.InstancedMesh(shape, material, count);
    for (let i = 0; i < count; i++) {
      let x, z, r, size;
      do { const w = rnd() * PI * 2; [r, size] = place(rnd); x = cos(w) * r; z = sin(w) * r; }
      while (PAFS.some(([a, b]) => hypot(x - a, z - b) < 13.5 + size * 2) || hypot(x - BUNKER[0], z - BUNKER[1]) < 6 + size * 9);
      p.set(x, ground(x, z) + size * 0.1, z);
      q.setFromAxisAngle(s.set(rnd() - 0.5, 2, rnd() - 0.5).normalize(), rnd() * PI * 2);
      mesh.setMatrixAt(i, m.compose(p, q, s.set(size * (1 + rnd()), size * (0.6 + rnd() * 0.6), size)));
      mesh.setColorAt(i, c.setScalar(0.75 + rnd() * 0.5));
    }
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  };
  return [
    field(rockShape(), 900, 91, (rnd) => [13 + 85 * rnd() ** 1.2, 0.08 + rnd() ** 2 * 0.34]),
    ...[1, 2].map((seed) => field(boulder(seed * 9), 55, seed, (rnd) => { const r = 18 + 90 * rnd(); return [r, 0.5 + rnd() ** 3 * (0.8 + smooth(35, 85, r) * 3.6)]; })),
  ];
}

/** What the laser uncovers: broken blocks round the cave, and crystals inside it. */
export function deposit(material) {
  const rnd = random(17), m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), c = new THREE.Color();
  const blocks = new THREE.InstancedMesh(rockShape(), material, 90);
  for (let i = 0; i < 90; i++) {
    const w = rnd() * PI * 2, r = 3 + rnd() * 10, x = cos(w) * r, z = sin(w) * r, size = 0.25 + rnd() ** 3 * 1.1;
    p.set(x, ground(x, z, true) + size * 0.2, z);
    q.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    blocks.setMatrixAt(i, m.compose(p, q, s.set(size * 1.3, size, size)));
    blocks.setColorAt(i, c.setScalar(0.35 + rnd() * 0.5));
  }
  const shard = new THREE.CylinderGeometry(0.34, 0.5, 1.7, 6, 1).toNonIndexed(), tip = new THREE.ConeGeometry(0.34, 0.6, 6, 1).toNonIndexed();
  tip.translate(0, 1.15, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...shard.attributes.position.array, ...tip.attributes.position.array], 3));
  g.computeVertexNormals();
  shard.dispose(); tip.dispose();
  const crystals = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#ff9a4a', emissive: '#ff6a1e', emissiveIntensity: 1, roughness: 0.25, metalness: 0.1 }), 150);
  for (let i = 0; i < 150; i++) {
    const bunch = floor(i / 6), w = unit(`b${bunch}`) * PI * 2, r = 2.2 + unit(`r${bunch}`) * 7.2, x = cos(w) * r + (rnd() - 0.5) * 1.1, z = sin(w) * r + (rnd() - 0.5) * 1.1, size = 0.22 + rnd() ** 2 * 0.75;
    p.set(x, ground(x, z, true) + size * 0.4, z);
    n.set((rnd() - 0.5) * 1.3 - cos(w) * 0.35, 1, (rnd() - 0.5) * 1.3 - sin(w) * 0.35).normalize();
    crystals.setMatrixAt(i, m.compose(p, q.setFromUnitVectors(up, n), s.set(size, size * (1 + rnd() * 1.1), size)));
    crystals.setColorAt(i, c.setHSL(0.03 + rnd() * 0.09, 0.75, 0.35 + rnd() * 0.45));
  }
  blocks.receiveShadow = crystals.receiveShadow = true;
  return { blocks, crystals };
}

// MARK: - Building with the kit

/** Box whose top is narrower than its foot. */
function wedge(k, w0, d0, w1, d1, h, x, y, z, color, turn = 0) {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0; p.setXYZ(i, p.getX(i) * (top ? w1 : w0), top ? h : 0, p.getZ(i) * (top ? d1 : d0)); }
  g.computeVertexNormals();
  k.put(g, color, k.at(x, y, z, 0, turn, 0));
}

/** Ring with a section of its own: [radius, height] points turned round the axis, from one angle to another. */
function lathe(k, points, color, { from = 0, to = PI * 2, sides = 48, matrix = null } = {}) {
  k.put(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides, from, to - from), color, matrix);
}

function mesh({ hull, lights }, material, lamp, shadow = true) {
  const group = new THREE.Group(), body = new THREE.Mesh(hull, material);
  body.castShadow = body.receiveShadow = shadow;
  group.add(body);
  if (lights.attributes.position.count) group.add(new THREE.Mesh(lights, lamp));
  hull.userData.shared = lights.userData.shared = false;
  return group;
}

/** Places things in the frame of a building turned by `a` round (x, y, z). */
function local(k, x, y, z, a) {
  const c = cos(a), s = sin(a), to = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  return {
    box: (w, h, d, u, dy, v, color) => { const [px, pz] = to(u, v); k.box(w, h, d, px, y + dy, pz, color, [0, a, 0]); },
    drum: (r0, r1, h, u, dy, v, color, sides = 12) => { const [px, pz] = to(u, v); k.drum(r0, r1, h, px, y + dy, pz, color, [0, 0, 0], sides); },
    light: (size, u, dy, v, color) => { const [px, pz] = to(u, v); k.light(size, px, y + dy, pz, color); },
    glow: (w, h, d, u, dy, v, color) => { const [px, pz] = to(u, v); k.put(new THREE.BoxGeometry(w, h, d), color, k.at(px, y + dy, pz, 0, a, 0), k.lights); },
    wedge: (w0, d0, w1, d1, h, u, dy, v, color) => { const [px, pz] = to(u, v); wedge(k, w0, d0, w1, d1, h, px, y + dy, pz, color, a); },
  };
}

/** Low concrete building with sloped walls, a parapet, a door, windows and machines on its roof. */
function house(k, x, y, z, a, w, d, h, garage) {
  const l = local(k, x, y, z, a);
  l.wedge(w + 0.5, d + 0.5, w + 0.3, d + 0.3, 0.22, 0, -0.1, 0, CONCRETE_DARK);
  l.wedge(w, d, w * 0.9, d * 0.88, h, 0, 0, 0, CONCRETE);
  l.box(w * 0.98, h * 0.16, d * 0.98, 0, h * 1.02, 0, CONCRETE_PALE);
  l.box(w * 0.88, h * 0.1, d * 0.88, 0, h * 1.12, 0, CONCRETE_DARK);
  for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) l.wedge(0.24, 0.24, 0.16, 0.16, h * 1.08, i * w * 0.47, 0, j * d * 0.46, CONCRETE_PALE);
  if (garage) {
    for (const u of [-0.24, 0.24]) {
      l.box(w * 0.36, h * 0.72, 0.12, u * w, h * 0.36, d * 0.47, DARK);
      for (let i = 0; i < 4; i++) l.glow(w * 0.3, h * 0.1, 0.05, u * w, h * (0.12 + i * 0.16), d * 0.47 + 0.08, i % 2 ? '#2c6fb8' : BLUE);
      l.box(w * 0.4, 0.07, 0.3, u * w, h * 0.78, d * 0.5, YELLOW);
    }
  } else {
    l.box(0.34, h * 0.62, 0.12, w * 0.22, h * 0.31, d * 0.48, DARK);
    l.glow(0.2, 0.05, 0.05, w * 0.22, h * 0.7, d * 0.5, WARM);
    for (let i = 0; i < 3; i++) l.box(w * 0.13, h * 0.2, 0.06, -w * 0.32 + i * w * 0.17, h * 0.58, d * 0.47, DARK);
    l.glow(w * 0.1, h * 0.1, 0.04, -w * 0.32, h * 0.58, d * 0.47 + 0.04, WARM);
  }
  const n = 3 + floor(k.rnd() * 4);
  for (let i = 0; i < n; i++) {
    const s = 0.2 + k.rnd() * 0.45;
    l.box(s * 1.4, s * 0.6, s, (k.rnd() - 0.5) * w * 0.68, h * 1.17 + s * 0.3, (k.rnd() - 0.5) * d * 0.6, [METAL, CONCRETE_DARK, STEEL, DARK][i % 4]);
  }
  l.drum(0.03, 0.015, 1.4, -w * 0.36, h * 1.17 + 0.7, -d * 0.3, METAL, 4);
}

/** Lattice mast with antennas and a red lamp. */
function mast(k, x, y, z, h) {
  const w = 0.17;
  for (const [i, j] of [[-1, -1], [1, -1], [0, 1]]) k.beam([x + i * w, y, z + j * w], [x + i * w * 0.4, y + h, z + j * w * 0.4], 0.035, METAL);
  for (let i = 0; i < 7; i++) { const t = y + (h * i) / 7, u = y + (h * (i + 1)) / 7, s = i % 2 ? 1 : -1; k.beam([x - w * s, t, z - w], [x + w * s, u, z - w], 0.02, METAL); k.beam([x + w * s, t, z - w], [x, u, z + w], 0.02, METAL); }
  for (let i = 0; i < 3; i++) { const a = i * 2.1; for (const r of [0.6, 0.78]) k.box(0.1, 0.4, 0.05, x + cos(a) * 0.24, y + h * r, z + sin(a) * 0.24, WHITE, [0, -a + PI / 2, 0]); }
  k.light(0.09, x, y + h + 0.06, z, RED);
}

/** Power pole and its crossbar; returns where the cables hang. */
function pole(k, x, y, z, a, h = 2.7) {
  k.drum(0.06, 0.04, h, x, y + h / 2, z, CONCRETE_DARK, [0, 0, 0], 6);
  const c = cos(a) * 0.55, s = sin(a) * 0.55;
  k.beam([x, y + h * 0.82, z], [x + c, y + h * 1.08, z + s], 0.05, CONCRETE_DARK); k.beam([x, y + h * 0.82, z], [x - c, y + h * 1.08, z - s], 0.05, CONCRETE_DARK);
  return [[x + c, y + h * 1.06, z + s], [x - c, y + h * 1.06, z - s]];
}
function cable(k, a, b) {
  let last = a;
  for (let i = 1; i <= 5; i++) { const t = i / 5, p = a.map((v, j) => v + (b[j] - v) * t); p[1] -= sin(t * PI) * 0.45; k.beam(last, p, 0.018, DARK); last = p; }
}

/** The camp round a tower: houses, garages, silos, walls, masts, power lines, pipes, crates. */
function camp(k, base) {
  const taken = [[0, 0, 4.6]];
  const spot = (r0, r1, size) => {
    for (let n = 0; n < 60; n++) {
      const a = k.rnd() * PI * 2, r = r0 + (r1 - r0) * k.rnd(), x = cos(a) * r, z = sin(a) * r;
      if (taken.every(([u, v, s]) => hypot(x - u, z - v) > s + size)) { taken.push([x, z, size]); return [x, base(x, z), z, a]; }
    }
    return null;
  };
  // The battery garage in front of the tower, then the rest.
  for (let i = 0; i < 11; i++) {
    const w = 2 + k.rnd() * 1.6, d = 1.5 + k.rnd() * 0.9, at = spot(5.5, 12.5, w * 0.72);
    if (at) house(k, at[0], at[1], at[2], floor(k.rnd() * 4) * (PI / 2) + 0.12, w, d, 0.85 + k.rnd() * 0.4, i % 3 === 0);
  }
  for (let i = 0; i < 4; i++) {
    const at = spot(5.5, 12, 1.2); if (!at) continue;
    for (let j = 0; j < 3; j++) {
      const x = at[0] + (j - 1) * 0.72, h = 1.7 + (i % 2) * 0.5;
      k.drum(0.3, 0.3, h, x, at[1] + h / 2, at[2], STEEL, [0, 0, 0], 14); k.ball(0.3, x, at[1] + h, at[2], STEEL);
      for (const t of [0.25, 0.6, 0.9]) k.wheel(0.31, 0.025, x, at[1] + h * t, at[2], METAL, [PI / 2, 0, 0], 14);
    }
    k.box(2.4, 0.1, 0.9, at[0], at[1] + 0.05, at[2], CONCRETE_DARK); k.beam([at[0] - 1.1, at[1] + 1.2, at[2] + 0.36], [at[0] + 1.1, at[1] + 1.2, at[2] + 0.36], 0.06, PAINT);
  }
  for (let i = 0; i < 5; i++) { const at = spot(6, 13, 0.7); if (at) mast(k, at[0], at[1], at[2], 3 + k.rnd() * 2); }
  // Wall panels, in broken lines.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + 0.3, r = 12.4 + k.rnd() * 1.2;
    for (let j = 0; j < 5; j++) {
      if (k.rnd() < 0.22) continue;
      const w = a + j * 0.075, x = cos(w) * r, z = sin(w) * r;
      k.box(0.9, 0.55, 0.12, x, base(x, z) + 0.24, z, k.rnd() < 0.3 ? CONCRETE_PALE : CONCRETE, [0, -w + PI / 2, (k.rnd() - 0.5) * 0.06]);
    }
  }
  let hung = null;
  for (let i = 0; i < 8; i++) { const a = 0.5 + i * 0.5, r = 9 + (i % 2) * 0.7, x = cos(a) * r, z = sin(a) * r, now = pole(k, x, base(x, z), z, a); if (hung) for (const s of [0, 1]) cable(k, hung[s], now[s]); hung = now; }
  // Road slabs, crates, barriers, a crane.
  for (let i = 0; i < 9; i++) { const r = 4.6 + i * 1.02; k.box(1, 0.06, 1.5, cos(1.25) * r, base(cos(1.25) * r, sin(1.25) * r) + 0.03, sin(1.25) * r, i % 2 ? '#4b4844' : '#57534e', [0, -1.25, 0]); }
  for (let i = 0; i < 46; i++) {
    const a = k.rnd() * PI * 2, r = 5 + k.rnd() * 8.4, x = cos(a) * r, z = sin(a) * r, s = 0.14 + k.rnd() * 0.24;
    k.box(s * (1 + k.rnd()), s, s, x, base(x, z) + s / 2, z, [METAL, YELLOW, CONCRETE_DARK, PAINT, STEEL, CONCRETE][i % 6], [0, k.rnd() * 3, 0]);
  }
  for (let i = 0; i < 3; i++) {
    const at = spot(6, 12, 0.9); if (!at) continue;
    const [x, y, z] = at;
    k.box(1.5, 0.12, 0.6, x, y + 0.12, z, DARK); k.box(0.4, 0.5, 0.4, x - 0.4, y + 0.4, z, YELLOW);
    k.beam([x - 0.3, y + 0.5, z], [x + 0.7, y + 1.5, z], 0.1, YELLOW); k.beam([x + 0.7, y + 1.5, z], [x + 1, y + 0.7, z], 0.07, YELLOW);
  }
  const at = spot(7, 11.5, 1.6);
  if (at) for (let i = 0; i < 4; i++) {
    const z = at[2] + i * 0.2 - 0.3;
    k.beam([at[0] - 1.6, at[1] + 0.35, z], [at[0] + 1.6, at[1] + 0.35, z], 0.09, i % 2 ? PAINT : METAL);
    for (const e of [-1.5, 0, 1.5]) k.box(0.06, 0.36, 0.1, at[0] + e, at[1] + 0.18, z, DARK);
  }
}

const numbers = [];
/** What is painted on the towers: a plain globe of lines, then the number of the facility or the operator's name. */
function numberTexture(i, front) {
  const key = i * 2 + (front ? 0 : 1);
  if (numbers[key]) return numbers[key];
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const g = c.getContext('2d');
  g.strokeStyle = g.fillStyle = 'rgba(34,30,27,0.86)'; g.lineWidth = 7; g.textAlign = 'center';
  const R = 82, X = 128, Y = 98;
  g.beginPath(); g.arc(X, Y, R, 0, PI * 2); g.stroke(); g.lineWidth = 5;
  for (const k of [0.38, 0.76]) { g.beginPath(); g.ellipse(X, Y, R * k, R, 0, 0, PI * 2); g.stroke(); }
  for (const k of [-0.62, -0.3, 0.3, 0.62]) { const w = R * Math.sqrt(1 - k * k); g.beginPath(); g.moveTo(X - w, Y + k * R); g.lineTo(X + w, Y + k * R); g.stroke(); }
  if (front) { g.font = '800 76px Inter, sans-serif'; g.fillText('PAF', X, 266); g.fillText(`0${i + 1}`, X, 350); }
  else { g.font = '800 54px Inter, sans-serif'; g.fillText('HATHOR', X, 250); }
  g.globalCompositeOperation = 'destination-out';
  const rnd = random(i + 5);
  for (let n = 0; n < 420; n++) g.fillRect(rnd() * 256, rnd() * 384, 1 + rnd() * 7, 1 + rnd() * 4); // worn paint
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (numbers[key] = t);
}

/** Height of the dish's joint, and of the end of its feed over it. */
export const JOINT = 12.6, FEED = 13.4;
/** The dish is a ring of five petals with a gap round the hub: inner and outer radius, and height of the hinges. */
const PETALS = 5, INNER = 3.25, OUTER = 6.6, HINGE = 3.05, HINGE_Y = 1.75;

/** Bar with a round section between two points. */
function rod(k, a, b, r, color, sides = 8, r1 = r) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), dir = to.clone().sub(from), len = dir.length();
  const m = new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, 1, 1));
  k.put(new THREE.CylinderGeometry(r1, r, len, sides), color, m);
}

/** Flat shape [[x, z], …] given a thickness, its top at height y. */
function plate(k, points, h, color, matrix, y = 0) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-PI / 2).translate(0, y - h, 0);
  k.put(g, color, matrix);
}

/** One petal, hinged at its inner edge. Pale with a red band and rim in front, brown and ribbed behind, its arm under it. */
function petal(k) {
  const half = PI / PETALS - 0.035, bowl = (r) => 0.034 * (r * r - INNER * INNER);
  const at3 = (r, w, lift) => [sin(w) * r, bowl(r) + lift, cos(w) * r - HINGE];
  const face = (r0, r1, from, to, lift, color, back, n = 14) => {
    const at = [];
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n;
      const q = back ? [[r0, a], [r1, b], [r1, a], [r0, a], [r0, b], [r1, b]] : [[r0, a], [r1, a], [r1, b], [r0, a], [r1, b], [r0, b]];
      for (const [r, w] of q) at.push(...at3(r, w, lift));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    k.put(g, color);
  };
  const N = 9, step = (half * 2) / N;
  // Front: one panel at a time, so that no two are quite alike.
  for (let i = 0; i < N; i++) {
    const a = -half + step * i + 0.004, b = a + step - 0.008, tone = ['#d9d3c7', '#cfc8bb', '#d4cdc1', '#c6beb1'];
    face(INNER, 4.3, a, b, 0, i % 3 ? PAINT : '#c24c2a', false, 2);
    face(4.33, 5.45, a, b, 0, tone[(i * 3) % 4], false, 2); face(5.45, 6.5, a, b, 0, tone[(i * 5 + 1) % 4], false, 2);
  }
  face(6.5, OUTER, -half, half, 0.01, PAINT, false); for (const [r0, r1] of [[INNER, 4.3], [4.3, 5.45], [5.45, 6.5]]) face(r0, r1, -half, half, -0.05, DARK, false, N * 2);
  for (const [a, b] of [[-0.8, -0.12], [0.12, 0.8]]) face(5.38, 5.5, a * half, b * half, 0.03, '#3a3530', false, 8); // dark dashes round the dish
  // Back.
  for (let r = INNER; r < OUTER - 0.1; r += 0.56) face(r, min(OUTER, r + 0.53), -half, half, -0.13, '#74655a', true);
  for (let i = 0; i <= N; i++) {
    const w = -half + step * i, edge = i === 0 || i === N;
    for (let r = INNER; r < OUTER - 0.05; r += 0.67) k.beam(at3(r, w, -0.19), at3(min(OUTER, r + 0.67), w, -0.19), edge ? 0.1 : 0.05, edge ? '#8b7b6d' : '#4e433b', edge ? 0.22 : 0.14);
  }
  for (const r of [INNER + 0.05, 4.4, 5.6, OUTER - 0.03]) for (let i = 0; i < N; i++) k.beam(at3(r, -half + step * i, -0.2), at3(r, -half + step * (i + 1), -0.2), 0.08, '#5c5047', 0.16);
  // Arm: two bars from the hinge to a shoe at mid height.
  for (const s of [-1, 1]) k.beam([s * 0.34, -0.42, -0.1], [s * 0.13, bowl(4.95) - 0.42, 4.95 - HINGE], 0.15, '#6a5c50', 0.3);
  k.box(0.5, 0.2, 0.95, 0, bowl(5) - 0.3, 5 - HINGE, STEEL, [-0.3, 0, 0]); k.box(0.3, 0.16, 1.3, 0, bowl(4.6) - 0.36, 4.55 - HINGE, DARK, [-0.26, 0, 0]);
  rod(k, [-0.52, -0.42, -0.05], [0.52, -0.42, -0.05], 0.2, STEEL, 12); k.box(0.24, 0.34, 0.5, 0, -0.4, 0.2, METAL);
}

/** Side of the tower: where its wall stands at a given height. */
const FOOT = 1.55, TOP = 9.55, wallAt = (y) => 2.35 - ((y - FOOT) / (TOP - FOOT)) * 0.66;
/** Panel lying on a wall of the tower and leaning with it, `out` in front of it; a: the wall. */
function panel(k, a, u, y0, y1, w0, w1, out, color, deep = 0.3) {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0, y = top ? y1 : y0;
    p.setXYZ(i, u * (top ? wallAt(y1) / wallAt(y0) : 1) + p.getX(i) * (top ? w1 : w0), y, wallAt(y) + (p.getZ(i) > 0 ? out : out - deep));
  }
  g.computeVertexNormals();
  k.put(g, color, k.at(0, 0, 0, 0, a, 0));
}

/** The tower: walls that lean in, a tall panel on two sides, a framed one with hanging fins on the others. */
function tower(k) {
  wedge(k, 8.2, 7.6, 7.9, 7.3, 0.45, 0, -0.25, 0, CONCRETE_DARK); wedge(k, 7, 6.4, 6.7, 6.1, 1.2, 0, 0.2, 0, CONCRETE);
  k.box(6.9, 0.14, 6.3, 0, 1.44, 0, CONCRETE_PALE); k.box(5.3, 0.3, 5.3, 0, 1.6, 0, CONCRETE_DARK);
  for (const [w, h, d, x, z] of [[2.6, 1.7, 1.9, -3.4, 2.6], [1.9, 1.15, 2.4, 3.5, 1.7], [2.3, 1.4, 1.6, 2.4, -3.5]]) { // annexes against the foot
    wedge(k, w, d, w * 0.95, d * 0.95, h, x, -0.1, z, CONCRETE); k.box(w, 0.14, d, x, h - 0.05, z, CONCRETE_PALE); k.box(w * 0.4, 0.3, d * 0.4, x, h + 0.15, z, METAL);
    for (let i = 0; i < 3; i++) k.box(w * 0.18, h * 0.24, 0.05, x + (i - 1) * w * 0.27, h * 0.6, z + d / 2 - 0.02, DARK);
  }
  for (const a of [0, PI / 2, PI, -PI / 2]) {
    const l = local(k, 0, 0, 0, a), long = a % PI === 0, front = long ? 3.12 : 3.42;
    // Garage of the battery, lit blue, under a yellow lintel.
    l.box(1.9, 1, 0.3, 0, 0.75, front, CONCRETE_PALE); l.box(1.56, 0.8, 0.3, 0, 0.68, front + 0.04, DARK);
    for (let j = 0; j < 4; j++) l.glow(1.36, 0.13, 0.05, 0, 0.42 + j * 0.18, front + 0.21, j % 2 ? '#2c6fb8' : BLUE);
    for (const s of [-1, 1]) { l.box(0.12, 0.84, 0.12, s * 0.84, 0.68, front + 0.18, YELLOW); l.box(0.5, 0.36, 0.5, s * 2.2, 1.68, front - 0.7, METAL); l.box(0.9, 0.26, 0.4, s * 1.4, 1.62, front - 0.5, CONCRETE_DARK); l.light(0.07, s * 1.15, 1.2, front + 0.12, WARM); }
    // Stairs along the foot.
    for (let j = 0; j < 7; j++) l.box(0.24, 0.07, 0.5, -1.5 - j * 0.2, 0.15 + j * 0.18, front + 0.16, METAL);
  }
  wedge(k, 4.7, 4.7, 3.38, 3.38, TOP - FOOT, 0, FOOT, 0, CONCRETE);
  for (const a of [0, PI]) {
    // The tall panel, its sign at the top, slots between posts at its foot.
    panel(k, a, 0, 3.3, 7.75, 2.5, 2.05, 0.16, CONCRETE_PALE); panel(k, a, 0, 7.75, 8.4, 2.05, 1.98, -0.12, DARK); panel(k, a, 0, 8.4, 8.55, 2.4, 2.36, 0.18, CONCRETE_DARK);
    panel(k, a, 0, 7.86, 8.26, 1.35, 1.33, 0.1, '#7a7168'); panel(k, a, 0.3, 7.98, 8.14, 0.6, 0.6, 0.14, WARM, 0.1);
    panel(k, a, 0, FOOT, 3.3, 2.5, 2.4, -0.14, '#1d1b1a');
    for (const u of [-1.12, -0.38, 0.38, 1.12]) panel(k, a, u, FOOT, 3.32, 0.32, 0.31, 0.17, CONCRETE_PALE);
    for (const s of [-1, 1]) panel(k, a, s * 1.62, FOOT, 9.2, 0.5, 0.42, 0.05, CONCRETE);
  }
  for (const a of [PI / 2, -PI / 2]) {
    // The framed side.
    for (const s of [-1, 1]) panel(k, a, s * 1.82, FOOT, 8.9, 0.62, 0.46, 0.13, CONCRETE_PALE);
    panel(k, a, 0, 8.45, 9.1, 3.1, 3, 0.13, CONCRETE_PALE);
    for (const u of [-0.72, 0, 0.72]) { panel(k, a, u, FOOT + 0.1, 3.2, 0.42, 0.41, 0.012, '#1d1b1a', 0.1); panel(k, a, u, 7.7, 9.5, 0.11, 0.2, 0.34, CONCRETE_DARK, 0.4); }
  }
  for (let j = 1; j < 6; j++) { const y = FOOT + (8 * j) / 6, w = wallAt(y) * 2 + 0.015; k.box(w, 0.03, w, 0, y, 0, CONCRETE_DARK); }
  // Cap with its flutes, then the bearing: stacked rings held by struts.
  k.box(3.55, 0.36, 3.55, 0, 9.5, 0, '#4d4843'); k.box(3.75, 0.12, 3.75, 0, 9.74, 0, CONCRETE_PALE);
  for (const a of [0, PI / 2, PI, -PI / 2]) for (let j = 0; j < 11; j++) local(k, 0, 0, 0, a).box(0.09, 0.34, 0.06, -1.5 + j * 0.3, 9.5, 1.79, CONCRETE);
  for (const [r0, r1, h, y, c] of [[1.62, 1.55, 0.16, 9.88, STEEL], [1.2, 1.12, 0.3, 10.08, CONCRETE_PALE], [1.24, 1.24, 0.07, 10.26, DARK], [1.12, 1.18, 0.26, 10.42, STEEL], [1.62, 1.62, 0.1, 10.62, CONCRETE_PALE], [1.3, 1.2, 0.16, 10.74, STEEL], [0.92, 0.92, 0.22, 10.9, PAINT]]) k.drum(r0, r1, h, 0, y, 0, c, [0, 0, 0], 32);
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * PI * 2, b = a + PI / 8, c = a - PI / 8;
    for (const e of [b, c]) k.beam([cos(a) * 1.52, 10.56, sin(a) * 1.52], [cos(e) * 1.5, 9.95, sin(e) * 1.5], 0.07, METAL);
    k.box(0.22, 0.2, 0.26, cos(a) * 1.5, 10.02, sin(a) * 1.5, STEEL, [0, -a, 0]); if (j % 2) k.box(0.3, 0.16, 0.34, cos(a) * 1.4, 10.75, sin(a) * 1.4, METAL, [0, -a, 0]);
  }
}

/** Cheek of the fork: a thick arch round the joint, open in its middle. */
function cheek(k, x) {
  const shape = new THREE.Shape(), hole = new THREE.Path(), r = 1.02;
  shape.moveTo(-r, -1.35); shape.lineTo(-r, 0); shape.absarc(0, 0, r, PI, 0, true); shape.lineTo(r, -1.35); shape.closePath();
  hole.moveTo(-0.5, -1.15); hole.lineTo(0.5, -1.15); hole.lineTo(0.5, -0.72); hole.lineTo(-0.5, -0.72); hole.closePath();
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1, curveSegments: 18 }).translate(0, 0, -0.17);
  k.put(g, '#5a504a', k.at(x, 0, 0, 0, PI / 2, 0));
}

/** An alignment facility: the camp and tower (fixed), the fork (turns), the head (tilts) and its petals (open). */
export function paf(i, material, metal, lamp, base) {
  const root = new THREE.Group(), k = new Kit(4000 + i * 77);
  camp(k, base);
  tower(k);
  const fixed = mesh(k.build(), material, lamp);
  for (let s = 0; s < 4; s++) {
    const front = s % 2 === 0, w = 1.6, y = 5.6, a = (s * PI) / 2, out = wallAt(y) + (front ? 0.18 : 0.02);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 1.5), new THREE.MeshStandardMaterial({ map: numberTexture(i, front), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    sign.position.set(sin(a) * out, y, cos(a) * out); sign.rotation.set(-0.082, a, 0, 'YXZ');
    fixed.add(sign);
  }
  // Fork: a heavy cradle, cut at its corners, that carries two arches.
  const f = new Kit(5);
  f.drum(1.0, 1.42, 0.4, 0, -1.6, 0, '#4a413b', [0, PI / 8, 0], 8); f.drum(1.42, 1.42, 0.34, 0, -1.24, 0, '#5a504a', [0, PI / 8, 0], 8); f.box(2.35, 0.14, 1.7, 0, -1.02, 0, '#403833');
  for (const s of [-1, 1]) {
    cheek(f, s * 0.86);
    f.drum(0.5, 0.5, 0.16, s * 1.12, 0, 0, STEEL, [0, 0, PI / 2], 20); f.drum(0.26, 0.26, 0.24, s * 1.14, 0, 0, DARK, [0, 0, PI / 2], 12);
    for (let j = 0; j < 10; j++) { const a = (j / 10) * PI * 2; f.box(0.07, 0.12, 0.12, s * 1.1, cos(a) * 0.74, sin(a) * 0.74, METAL); }
    for (const e of [-1, 1]) f.box(0.1, 0.3, 0.42, s * 1.12, -1.2, e * 0.5, PAINT);
  }
  const fork = mesh(f.build(), metal, lamp);
  fork.position.y = JOINT;
  // Head. The toothed wheel between the arches, the red collar on two levels, the domed hub.
  const e = new Kit(6);
  e.drum(1.0, 1.0, 1.1, 0, 0, 0, '#3b3430', [0, 0, PI / 2], 28);
  for (let j = 0; j < 26; j++) { const a = (j / 26) * PI * 2; for (const x of [-0.3, 0.3]) e.box(0.34, 0.16, 0.12, x, cos(a) * 1.04, sin(a) * 1.04, '#6b5f55', [a, 0, 0]); }
  e.box(1.05, 1.1, 1.25, 0, 0.72, 0, '#3b3430');
  for (const [r0, r1, h, y, c, n] of [[1.05, 1.55, 0.3, 0.86, DARK, 24], [1.62, 1.72, 0.62, 1.2, PAINT, 24], [1.78, 1.78, 0.09, 1.02, '#8f331b', 24], [1.86, 1.86, 0.12, 1.55, DARK, 24], [2.02, 2.42, 0.42, 1.8, PAINT, 10], [2.44, 2.44, 0.22, 2.1, '#c24c2a', 10], [2.2, 2.2, 0.1, 2.24, DARK, 24]]) e.drum(r0, r1, h, 0, y, 0, c, [0, 0.31, 0], n);
  for (let j = 0; j < 20; j++) { const a = (j / 20) * PI * 2; e.box(0.1, 0.34, 0.16, cos(a) * 1.76, 1.24, sin(a) * 1.76, '#8f331b', [0, -a, 0]); }
  for (let j = 0; j < 14; j++) { // the dome, in plates with a gap between them
    const a = (j / 14) * PI * 2;
    lathe(e, [[2.2, 2.28], [2.12, 2.52], [1.5, 2.86], [0.72, 3.06]], j % 3 ? '#38332f' : '#443d38', { from: a + 0.03, to: a + (PI * 2) / 14 - 0.03, sides: 2 });
  }
  lathe(e, [[2.1, 2.26], [2.02, 2.44], [1.4, 2.78], [0.6, 3], [0, 3]], '#151313', { sides: 24 });
  for (const [r0, r1, h, y, c] of [[0.8, 0.72, 0.24, 3.14, DARK], [0.6, 0.42, 0.4, 3.42, '#4a413b'], [0.3, 0.17, 0.9, 4, '#4a413b']]) e.drum(r0, r1, h, 0, y, 0, c, [0, 0, 0], 16);
  for (let j = 0; j < 5; j++) {
    const a = (j / 5) * PI * 2, b = a + PI / 5, c = [cos(a), sin(a)], d = [cos(b), sin(b)];
    rod(e, [d[0] * 2.9, 2.2, d[1] * 2.9], [d[0] * 0.24, 6, d[1] * 0.24], 0.075, '#3b3430', 8); // legs of the mast
    e.beam([d[0] * 2.2, 1.9, d[1] * 2.2], [d[0] * 2.95, 2.2, d[1] * 2.95], 0.2, PAINT);
    for (const s of [-1, 1]) e.beam([c[0] * 2 - c[1] * s * 0.62, HINGE_Y - 0.1, c[1] * 2 + c[0] * s * 0.62], [c[0] * HINGE - c[1] * s * 0.62, HINGE_Y - 0.42, c[1] * HINGE + c[0] * s * 0.62], 0.17, PAINT, 0.42); // hinge brackets
  }
  // Mast and feed: collar, two bundles of boxes, needles.
  rod(e, [0, 4, 0], [0, 8.6, 0], 0.15, '#4a413b', 12, 0.12); e.drum(0.34, 0.34, 0.2, 0, 6.05, 0, STEEL, [0, 0, 0], 14); e.drum(0.26, 0.26, 0.34, 0, 6.3, 0, DARK, [0, 0, 0], 14);
  for (let j = 0; j < 3; j++) { const a = (j / 3) * PI * 2, c = cos(a), s = sin(a); e.box(0.16, 0.85, 0.2, c * 0.16, 8.35, s * 0.16, j ? STEEL : METAL, [0, -a, 0]); e.box(0.2, 1.75, 0.3, c * 0.3, 10, s * 0.3, j === 1 ? '#efe9dd' : ['#8d8379', 0, '#5a504a'][j], [0, -a, 0]); e.beam([c * 0.14, 8.8, s * 0.14], [c * 0.28, 9.3, s * 0.28], 0.06, METAL); }
  e.drum(0.17, 0.17, 2, 0, 9.9, 0, DARK, [0, 0, 0], 10); e.drum(0.24, 0.24, 0.12, 0, 9.05, 0, STEEL, [0, 0, 0], 12);
  for (const [x, top] of [[0, FEED], [0.17, FEED - 0.75]]) { rod(e, [x, 10.8, 0], [x, top - 0.4, 0], 0.06, DARK, 6, 0.035); rod(e, [x, top - 0.4, 0], [x, top, 0], 0.05, PAINT, 6, 0.03); }
  const head = mesh(e.build(), metal, lamp);
  fork.add(head);
  const one = new Kit(7);
  petal(one);
  const built = one.build(), petals = [];
  // Folded, a petal narrows toward its end and curls round the feed: five of them hold side by side.
  const flat = built.hull.attributes.position, shut = new Float32Array(flat.array);
  for (let j = 0; j < flat.count; j++) { const t = min(1, max(0, flat.getZ(j) / (OUTER - HINGE))), x = flat.getX(j) * (1 - 0.6 * t); shut[j * 3] = x; shut[j * 3 + 1] += 0.1 * x * x * t; }
  built.hull.morphAttributes.position = [new THREE.BufferAttribute(shut, 3)];
  for (let j = 0; j < PETALS; j++) {
    const turn = new THREE.Group(), part = mesh(built, metal, lamp);
    turn.rotation.y = PI / 2 - (j / PETALS) * PI * 2;
    part.position.set(0, HINGE_Y + 0.3, HINGE);
    turn.add(part); head.add(turn); petals.push(part);
  }
  // Lamps that tell whether it is aligned.
  const signal = new THREE.MeshBasicMaterial({ color: RED, toneMapped: false }), ring = new Kit(8);
  for (let j = 0; j < 16; j++) { const a = ((j + 0.5) / 16) * PI * 2; ring.light(0.1, cos(a) * 1.64, 10.62, sin(a) * 1.64, '#ffffff'); }
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ring.light(0.14, x * 1.8, 9.86, z * 1.8, '#ffffff');
  const lamps = ring.build();
  lamps.lights.userData.shared = false; lamps.hull.dispose();
  const tipLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), signal);
  tipLamp.position.y = FEED;
  head.add(tipLamp);
  root.add(fixed, fork, new THREE.Mesh(lamps.lights, signal));
  return { root, fork, head, petals, signal };
}

/** The control bunker, half buried, with its heavy door. */
export function bunker(material, lamp, base) {
  const k = new Kit(21);
  wedge(k, 7.4, 6.2, 5.2, 4.2, 0.9, 0, -0.35, -0.5, CONCRETE_DARK); wedge(k, 5, 4, 4.1, 3.1, 1.5, 0, 0.1, -0.4, CONCRETE);
  wedge(k, 4.5, 3.5, 3.9, 2.9, 0.32, 0, 1.6, -0.4, CONCRETE_PALE); k.box(3.2, 0.16, 2.2, 0, 1.98, -0.4, CONCRETE_DARK);
  // Entrance between two walls, steps, the door in its frame.
  for (const s of [-1, 1]) {
    wedge(k, 0.55, 3, 0.4, 1.5, 1.7, s * 1.25, 0, 1.6, CONCRETE_PALE); wedge(k, 0.5, 1.2, 0.36, 0.7, 0.8, s * 1.3, 0, 3.5, CONCRETE);
    for (let i = 0; i < 4; i++) k.box(0.42, 0.07, 0.14, s * 1.25, 0.25 + i * 0.4, 2.75 - i * 0.28, i % 2 ? YELLOW : DARK, [-0.45, 0, 0]);
    k.light(0.1, s * 0.94, 1.35, 1.75, WARM);
    k.drum(0.24, 0.24, 1, s * 2.7, 0.55, 0.9, STEEL, [0, 0, 0], 14); k.box(0.5, 0.7, 0.8, s * 2.5, 0.4, -1.1, METAL);
    for (let i = 0; i < 5; i++) { const x = s * (3.4 + (i % 2) * 0.1), z = -2.4 + i * 1.15; k.box(0.12, 0.6, 1, x, base(x, z) + 0.26, z, CONCRETE, [0, s * 0.05 * i, 0]); }
  }
  k.box(2, 1.75, 0.3, 0, 0.88, 1.3, DARK); k.box(1.5, 1.4, 0.16, 0, 0.75, 1.46, METAL);
  for (let i = 0; i < 4; i++) k.box(1.4, 0.05, 0.05, 0, 0.3 + i * 0.32, 1.56, DARK);
  k.drum(0.24, 0.24, 0.1, 0, 0.78, 1.6, STEEL, [PI / 2, 0, 0], 16); k.beam([-0.22, 0.78, 1.67], [0.22, 0.78, 1.67], 0.05, DARK); k.beam([0, 0.56, 1.67], [0, 1, 1.67], 0.05, DARK);
  k.box(2.3, 0.22, 0.7, 0, 1.75, 1.5, CONCRETE_DARK);
  // Firing slits, vents, antennas.
  for (const s of [-1, 1]) { k.box(1, 0.16, 0.2, s * 1.55 * 0.98, 1.3, 1.32, DARK); k.box(0.9, 0.35, 0.7, s * 0.95, 2.2, -0.7, METAL); for (let i = 0; i < 4; i++) k.box(0.92, 0.03, 0.72, s * 0.95, 2.08 + i * 0.09, -0.7, DARK); }
  mast(k, -1.5, 1.9, 0.4, 3.6);
  k.drum(0.08, 0.06, 1, 1.4, 2.5, 0.3, METAL, [0, 0, 0], 8); lathe(k, [[0, 0], [0.4, 0.06], [0.75, 0.24]], WHITE, { sides: 20, matrix: k.at(1.4, 3.1, 0.3, 0.9, 0.5, 0) }); lathe(k, [[0.75, 0.22], [0.4, 0.04], [0, -0.03]], METAL, { sides: 20, matrix: k.at(1.4, 3.1, 0.3, 0.9, 0.5, 0) });
  let last = null;
  for (let i = 0; i < 4; i++) { const x = 3.8 - i * 0.2, z = -4 - i * 5, now = pole(k, x, base(x, z), z, 0.1, 2.2); if (last) for (const s of [0, 1]) cable(k, last[s], now[s]); last = now; }
  for (let i = 0; i < 14; i++) { const a = k.rnd() * PI * 2, r = 3.8 + k.rnd() * 1.3, x = cos(a) * r, z = sin(a) * r, s = 0.15 + k.rnd() * 0.25; k.box(s * 1.6, s, s, x, base(x, z) + s / 2, z, [METAL, YELLOW, CONCRETE_DARK, STEEL][i % 4], [0, k.rnd() * 3, 0]); }
  const root = mesh(k.build(), material, lamp);
  const door = new THREE.MeshBasicMaterial({ color: '#5a2a10', toneMapped: false }), beacon = new THREE.MeshBasicMaterial({ color: RED, toneMapped: false });
  const lit = new Kit(1);
  lit.light(0.05, 0, 0, 0, '#fff');
  for (const [w, h, x, y] of [[1.7, 0.06, 0, 1.6], [0.06, 1.5, -0.86, 0.85], [0.06, 1.5, 0.86, 0.85]]) lit.put(new THREE.BoxGeometry(w, h, 0.06), '#ffffff', lit.at(x, y, 1.5), lit.lights);
  const b = lit.build();
  b.lights.userData.shared = false; b.hull.dispose();
  const lampBall = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), beacon);
  lampBall.position.set(0, 2.25, 0.4);
  root.add(new THREE.Mesh(b.lights, door), lampBall);
  return { root, door, beacon };
}

/** The livery of each platform: pale plates, plain plates, dark metal, accent. After the pictures of the four of them. */
export const LIVERY = {
  lamina: ['#ddd8ce', '#a9a59d', '#38373a', '#d29a2a'],
  attritus: ['#8f8b86', '#6a6765', '#2b2a2d', '#cf4a26'],
  vivere: ['#a9aca4', '#7d817b', '#33353a', '#dd4422'],
  ruptura: ['#9b9c95', '#74766f', '#303236', '#d2512a'],
};

/** The orbital laser platform, its axis upright and the emitter down: lattice mast, tall box, hub and wheel, four arms of
 *  tanks, shield arcs on their trusses, then the emitter with its flat panel on one side. */
export function platform(material, lamp, livery = LIVERY.lamina) {
  const [PALE, PLAIN, COAL, ACCENT] = livery, MID = METAL;
  const k = new Kit(77), root = new THREE.Group(), O = [0, 0, 0];
  const drums = (kit, list, sides) => { for (const [r0, r1, h, y, c, n] of list) kit.drum(r0, r1, h, 0, y, 0, c, O, n ?? sides); };
  // Mast: a square lattice, then an eight-sided tall box and its neck.
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.beam([x * 0.17, 13.2, z * 0.17], [x * 0.11, 19.2, z * 0.11], 0.05, MID);
  for (let i = 0; i < 16; i++) {
    const y = 13.2 + i * 0.375, w = 0.17 - i * 0.0037, s = i % 2 ? 1 : -1;
    for (const e of [-1, 1]) { k.beam([-w * s, y, e * w], [w * s, y + 0.375, e * w], 0.025, MID); k.beam([e * w, y, w * s], [e * w, y + 0.375, -w * s], 0.025, MID); }
  }
  k.light(0.12, 0, 19.3, 0, RED);
  k.box(0.6, 0.75, 0.6, 0, 12.95, 0, ACCENT); k.box(0.85, 0.4, 0.85, 0, 12.6, 0, COAL);
  drums(k, [[1.08, 0.78, 0.35, 12.35, COAL], [1.02, 1.02, 2.7, 10.85, MID], [1.1, 1.1, 0.16, 12.12, ACCENT], [1.1, 1.1, 0.14, 9.6, ACCENT], [0.66, 1.04, 0.36, 9.35, COAL]], 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2, c = cos(a), s = sin(a);
    k.box(0.07, 2.15, 0.62, c * 0.96, 10.86, s * 0.96, i % 2 ? PALE : PLAIN, [0, -a, 0]); k.box(0.1, 2.5, 0.12, cos(a + PI / 8) * 1.04, 10.86, sin(a + PI / 8) * 1.04, COAL, [0, -a - PI / 8, 0]);
    if (i % 2 === 0) for (let j = 0; j < 3; j++) k.box(0.1, 0.5, 0.1, c * 0.97, 10.2 + j * 0.65, s * 0.97 + 0.01, COAL, [0, -a, 0]);
    k.light(0.05, cos(a + PI / 8) * 1.12, 11.6, sin(a + PI / 8) * 1.12, WARM);
  }
  drums(k, [[0.5, 0.5, 4.4, 7.1, PALE], [0.56, 0.56, 0.2, 8.6, COAL], [0.58, 0.58, 0.2, 6.2, ACCENT]], 14);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; k.box(0.05, 2, 0.16, cos(a) * 0.52, 7.4, sin(a) * 0.52, COAL, [0, -a, 0]); }
  for (let i = 0; i < 4; i++) { // clamps round the neck
    const l = local(k, 0, 7.1, 0, (i / 4) * PI * 2 + 0.4);
    l.box(0.9, 0.42, 0.34, 0.85, 0.1, 0, COAL); l.box(0.34, 1.5, 0.5, 1.28, 0, 0, MID); l.box(0.2, 1.1, 0.66, 1.42, 0.1, 0, COAL); l.box(0.5, 0.24, 0.24, 0.8, -0.55, 0, PLAIN); l.box(0.14, 0.4, 0.2, 1.52, 0.55, 0, ACCENT);
  }
  // Below the hub: a white barrel, the dark flange, a cone of struts down to the works.
  drums(k, [[1.12, 1.12, 2, 0.35, PALE], [1.2, 1.2, 0.14, 1.1, COAL], [1.2, 1.2, 0.14, 0.1, ACCENT], [1.7, 1.35, 0.3, -0.7, COAL], [1.95, 1.95, 0.22, -0.95, '#232326'], [1.6, 1.9, 0.5, -1.3, COAL]], 24);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.box(0.06, 0.8, 0.3, cos(a) * 1.12, 0.6, sin(a) * 1.12, i % 3 ? PLAIN : COAL, [0, -a, 0]); k.light(0.05, cos(a) * 1.97, -0.95, sin(a) * 1.97, WARM); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; rod(k, [cos(a) * 1.75, -1, sin(a) * 1.75], [cos(a + 0.16) * 3.3, -3.9, sin(a + 0.16) * 3.3], 0.08, i % 2 ? PLAIN : MID, 6); }
  // The works: a dense block of machines and bent pipes.
  drums(k, [[1.5, 1.3, 2.4, -2.6, COAL], [2.7, 2.7, 0.24, -3.7, '#232326'], [2.3, 2.5, 1.3, -4.6, COAL], [2.6, 2.6, 0.2, -5.3, MID], [1.6, 2.2, 1.1, -5.95, COAL], [1.25, 1.5, 0.9, -6.9, MID]], 16);
  for (let i = 0; i < 90; i++) {
    const a = k.rnd() * PI * 2, y = -6.2 + k.rnd() * 4.4, r = y > -3.4 ? 1.45 + k.rnd() * 0.5 : 2.2 + k.rnd() * 0.55, s = 0.18 + k.rnd() * 0.42;
    k.box(s, s * (0.6 + k.rnd() * 1.6), s * 1.2, cos(a) * r, y, sin(a) * r, [COAL, MID, PLAIN, COAL, PALE, MID, ACCENT][i % 7], [0, -a, 0]);
    if (i % 4 === 0) k.light(0.05, cos(a) * (r + s * 0.55), y, sin(a) * (r + s * 0.55), i % 8 ? WARM : '#ffe9c8');
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.2, b = a + 0.5; let last = null; for (let j = 0; j <= 5; j++) { const t = j / 5, w = a + (b - a) * t, r = 2 + sin(t * PI) * 1.1, p = [cos(w) * r, -3.6 - t * 3.6, sin(w) * r]; if (last) rod(k, last, p, 0.13, i % 2 ? COAL : MID, 7); last = p; } }
  k.arc(2.75, 3.15, 0.3, 2.6, -6.2, 0.42, PALE); k.arc(2.7, 2.8, 0.25, 2.65, -6.2, 0.55, COAL);
  // Four arms in a cross.
  for (let arm = 0; arm < 4; arm++) {
    const turn = (arm / 4) * PI * 2, l = local(k, 0, -4.5, 0, turn), c = cos(turn), s = sin(turn);
    const p = (u, dy, v) => [u * c + v * s, -4.5 + dy, -u * s + v * c], bar = (a, b, r, color, n, r1) => rod(k, p(...a), p(...b), r, color, n, r1), m = k.at(0, -4.5, 0, 0, turn, 0);
    // The deck: a dark plate cut at its corners, one of them marked for landing.
    plate(k, [[1.9, -0.9], [3.1, -1.75], [6.1, -1.75], [6.9, -1.05], [6.9, 1.05], [6.1, 1.75], [3.1, 1.75], [1.9, 0.9]], 0.22, '#29282b', m, 0.95);
    plate(k, [[2.2, -0.8], [3.2, -1.55], [6, -1.55], [6.6, -1], [6.6, 1], [6, 1.55], [3.2, 1.55], [2.2, 0.8]], 0.3, MID, m, 0.72);
    if (arm < 2) for (const v of [-0.85, 0.85]) { for (const e of [-1, 1]) { l.box(1.5, 0.03, 0.09, 4.6, 0.97, v + e * 0.5, ACCENT); l.box(0.09, 0.03, 0.5, 4.6 + e * 0.7, 0.97, v, ACCENT); } l.box(0.7, 0.03, 0.12, 4.6, 0.97, v, ACCENT); for (const e of [-1, 1]) l.light(0.07, 4.6 + e * 0.85, 1, v, BLUE); }
    else { l.drum(0.3, 0.3, 0.05, 4.4, 0.97, 0, PALE, 16); for (const [u, v] of [[3.4, 1], [5.4, -1.1], [5.9, 0.8], [3.2, -1]]) l.light(0.05, u, 0.98, v, WARM); }
    // Girder below it, ribbed, then the gear hung on both sides: rows of tanks lying across, red or yellow at the end.
    l.box(7.4, 0.75, 0.9, 5.4, 0.1, 0, COAL); l.box(6.6, 0.16, 1.5, 5.2, -0.42, 0, MID); l.box(2.9, 0.5, 1.3, 7.8, 0.3, 0, PLAIN); l.box(2.7, 0.1, 1.36, 7.8, 0.58, 0, PALE);
    for (let i = 0; i < 10; i++) l.box(0.1, 0.95, 1.15, 2.4 + i * 0.68, 0.05, 0, i % 3 ? MID : PLAIN);
    for (const v of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const u = 4.6 + i * 0.82;
        bar([u, 0.05, v * 0.6], [u, -0.42, v * 1.95], 0.3, i % 2 ? PLAIN : PALE, 12); bar([u, -0.42, v * 1.95], [u, -0.5, v * 2.18], 0.31, ACCENT, 12, 0.24); bar([u, -0.1, v * 1.05], [u, -0.14, v * 1.17], 0.34, COAL, 12);
        l.box(0.12, 0.5, 0.5, u + 0.41, -0.15, v * 0.95, COAL);
      }
      l.box(4, 0.14, 0.14, 6.2, 0.38, v * 1.05, MID); l.box(3.2, 0.12, 0.12, 6.4, -0.62, v * 1.3, COAL);
      // Trusses that hold the deck to the works.
      k.beam(p(2, -1.3, v * 0.9), p(4.4, 0.4, v * 1.3), 0.1, MID); k.beam(p(2, -1.3, v * 0.9), p(3, 0.5, v * 1.4), 0.08, MID);
    }
    for (let i = 0; i < 3; i++) { bar([7.7 + i * 0.62, 0.5, 0.3], [7.7 + i * 0.62, 1.42, 0.5], 0.17, PLAIN, 10); bar([7.7 + i * 0.62, 1.42, 0.5], [7.7 + i * 0.62, 1.54, 0.53], 0.18, ACCENT, 10); }
    for (let i = 0; i < 26; i++) l.box(0.14 + k.rnd() * 0.4, 0.14 + k.rnd() * 0.36, 0.14 + k.rnd() * 0.4, 2.8 + k.rnd() * 6.2, -0.55 + k.rnd() * 0.5, (k.rnd() - 0.5) * 1.9, [COAL, MID, PLAIN, COAL, ACCENT][i % 5]);
    // Booms: one thick and blunt, one long needle, one short.
    bar([8.8, 0.15, -0.42], [11.2, 0.15, -0.42], 0.26, PLAIN, 12); bar([11.2, 0.15, -0.42], [11.5, 0.15, -0.42], 0.31, COAL, 12); bar([10, 0.15, -0.42], [10.15, 0.15, -0.42], 0.31, ACCENT, 12);
    bar([8.8, 0.35, 0.34], [11, 0.35, 0.34], 0.15, MID, 8); bar([11, 0.35, 0.34], [13.4, 0.35, 0.34], 0.09, PLAIN, 6, 0.02); for (let i = 0; i < 4; i++) l.box(0.05, 0.34, 0.34, 9.5 + i * 0.5, 0.35, 0.34, COAL);
    bar([8.8, -0.15, 0.1], [10.4, -0.15, 0.1], 0.1, COAL, 8); l.light(0.09, 13.4, 0.35, 0.34, RED); for (let i = 0; i < 6; i++) l.light(0.05, 3 + i * 1.05, 0.2, i % 2 ? 0.6 : -0.6, WARM);
  }
  // Neck, and the four shield arcs on their trusses, two high and two low.
  drums(k, [[1.05, 1.2, 0.9, -7.7, PLAIN], [1.12, 1.12, 0.2, -8.2, COAL], [1, 1, 1.5, -9, PALE], [1.08, 1.08, 0.14, -9.4, ACCENT], [1.14, 1.14, 0.22, -9.85, COAL], [0.95, 0.95, 1.5, -10.7, PLAIN], [1.1, 1.1, 0.2, -11.4, COAL]], 22);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + 0.72, high = i % 2 === 0, y = high ? -8.4 : -10.9, r = high ? 4.7 : 4.9, bend = 0.66;
    const inner = [[r - 0.36, 0.34], [r - 0.42, 0], [r - 0.36, -0.34]], shell = [[r - 0.36, -0.34], [r + 0.05, -0.5], [r + 0.38, -0.34], [r + 0.5, 0], [r + 0.38, 0.34], [r + 0.05, 0.5], [r - 0.36, 0.34]];
    // Lathe angles start on z and turn the other way from ours.
    const from = PI / 2 - a - bend, n = 7;
    for (let j = 0; j < n; j++) { const f = from + (bend * 2 * j) / n, t = from + (bend * 2 * (j + 1)) / n - 0.012; lathe(k, shell, j % 3 === 1 ? PLAIN : PALE, { from: f, to: t, sides: 3, matrix: k.at(0, y, 0) }); }
    lathe(k, inner, COAL, { from, to: from + bend * 2, sides: 20, matrix: k.at(0, y, 0) });
    for (const e of [-1, 1]) { const w = a + e * bend; k.put(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 6), COAL, k.at(cos(w) * r, y, sin(w) * r, 0, -w, 0).multiply(new THREE.Matrix4().makeRotationX(PI / 2))); k.light(0.08, cos(w) * r, y + 0.56, sin(w) * r, RED); }
    const at = (u, w, dy = 0) => [cos(a + w) * u, y + dy, sin(a + w) * u];
    for (const e of [-0.22, 0.22]) { k.beam(at(0.9, e * 2.2), at(3.1, e * 0.75), 0.2, COAL, 0.26); k.beam(at(3.1, e * 0.75), at(4.3, e * 1.75), 0.13, MID, 0.18); k.beam(at(3.1, e * 0.75), at(4.35, e * 0.35), 0.1, MID); }
    for (let j = 0; j < 4; j++) k.beam(at(1.2 + j * 0.48, (j % 2 ? 0.2 : -0.2) * (1 - j * 0.12)), at(1.7 + j * 0.48, (j % 2 ? -0.2 : 0.2) * (1 - j * 0.12)), 0.07, MID);
    k.box(0.2, 0.3, 1.4, cos(a) * 3.1, y, sin(a) * 3.1, COAL, [0, -a, 0]);
  }
  // Emitter: machines in brackets, a flat panel on one side and a lattice on the other, then the eight-sided block.
  drums(k, [[0.72, 0.72, 5.4, -14, MID], [0.95, 0.85, 0.4, -11.9, COAL], [0.9, 0.9, 0.3, -13.2, PALE], [0.92, 0.92, 0.22, -14.4, ACCENT], [0.9, 0.9, 0.3, -15.5, PALE]], 16);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const y = -12.5 - i * 1.15;
    k.box(0.6, 0.46, 0.7, s * 0.95, y, 0.12, COAL); k.box(0.24, 0.86, 0.5, s * 1.25, y - 0.1, 0.12, i % 2 ? PLAIN : MID); k.box(0.36, 0.16, 0.8, s * 1.12, y + 0.36, 0.12, i % 2 ? MID : ACCENT); k.light(0.05, s * 1.4, y, 0.2, WARM);
  }
  k.box(2, 5.3, 0.1, 0, -14.1, 1.12, livery === LIVERY.ruptura ? PLAIN : '#c39632'); k.box(2.1, 5.4, 0.08, 0, -14.1, 1.04, COAL); for (let i = 1; i < 5; i++) k.box(2, 0.03, 0.02, 0, -11.45 - i * 1.06, 1.18, '#7d5f1c'); for (const y of [-12.4, -14, -15.6]) k.box(0.5, 0.24, 0.6, 0, y, 0.78, MID);
  for (const s of [-1, 1]) k.beam([s * 0.62, -11.4, -1.1], [s * 0.62, -16.6, -1.1], 0.12, MID); for (let i = 0; i < 8; i++) { const y = -11.5 - i * 0.63, s = i % 2 ? 1 : -1; k.beam([-0.62 * s, y, -1.1], [0.62 * s, y - 0.63, -1.1], 0.07, MID); if (i % 2) k.box(1.3, 0.1, 0.5, 0, y, -0.86, COAL); }
  drums(k, [[1.12, 0.85, 0.5, -16.75, COAL], [1.24, 1.24, 0.16, -17.05, ACCENT], [1.28, 1.28, 2.3, -18.25, PLAIN], [0.98, 1.28, 0.55, -19.68, COAL], [0.72, 0.8, 0.3, -20.05, '#1a1a1c']], 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2, c = cos(a), s = sin(a), e = a + PI / 8;
    k.box(0.06, i % 2 ? 1.9 : 1.5, 0.78, c * 1.2, -18.25, s * 1.2, i % 2 ? PALE : COAL, [0, -a, 0]); k.box(0.12, 2.35, 0.14, cos(e) * 1.29, -18.25, sin(e) * 1.29, MID, [0, -e, 0]);
    if (i % 2 === 0) k.beam([c * 0.95, -19.8, s * 0.95], [c * 0.6, -EMITTER, s * 0.6], 0.15, PLAIN);
  }
  root.add(mesh(k.build(), material, lamp, false));

  // The wheel and its hub, on their own: they turn.
  const w = new Kit(78), wheel = new THREE.Group(), R = 10.6, n = 40, Y = 2.7;
  drums(w, [[0.95, 0.8, 0.3, 5.15, COAL], [1.02, 1.02, 0.2, 4.95, ACCENT], [1.15, 1.05, 0.35, 4.7, MID], [2.15, 2.15, 0.9, 2.85, COAL], [2.32, 2.32, 0.18, 3.35, PLAIN], [2.28, 2.28, 0.14, 2.35, MID], [1.7, 2.1, 0.55, 2, COAL], [1.35, 1.6, 0.4, 1.55, MID]], 28);
  lathe(w, [[2.2, 3.42], [1.75, 4.1], [1.1, 4.55]], COAL, { sides: 28 });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2, c = cos(a), s = sin(a); w.beam([c * 2.26, 3.42, s * 2.26], [c * 1.8, 4.16, s * 1.8], 0.13, PALE); w.beam([c * 1.8, 4.16, s * 1.8], [c * 1.1, 4.62, s * 1.1], 0.13, PALE); }
  for (let i = 0; i < 28; i++) { const a = (i / 28) * PI * 2; w.box(0.12, 0.8, 0.24, cos(a) * 2.17, 2.85, sin(a) * 2.17, i % 4 ? MID : PLAIN, [0, -a, 0]); w.light(0.055, cos(a + 0.11) * 2.2, 2.65 + (i % 3) * 0.2, sin(a + 0.11) * 2.2, i % 5 ? WARM : '#ffe9c8'); }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2, b = ((i + 1) / n) * PI * 2 - 0.007, pick = floor(w.rnd() * 6), at = w.at(0, Y, 0), arc = (pts, c) => lathe(w, pts, c, { from: a, to: b, sides: 3, matrix: at });
    arc([[R + 0.55, -0.5], [R + 0.82, -0.2], [R + 0.82, 0.2], [R + 0.5, 0.56]], [PALE, PLAIN, PLAIN, PALE, PLAIN, MID][pick]); arc([[R + 0.5, 0.56], [R + 0.08, 0.7]], pick % 2 ? PALE : PLAIN); arc([[R + 0.08, 0.7], [R + 0.04, 0.58], [R - 0.2, 0.58], [R - 0.24, 0.68]], COAL);
    arc([[R - 0.24, 0.68], [R - 0.56, 0.46]], PLAIN); arc([[R - 0.56, 0.46], [R - 0.5, 0], [R - 0.56, -0.46]], '#29292c'); arc([[R - 0.56, -0.46], [R - 0.1, -0.66], [R + 0.55, -0.5]], COAL);
    const m = (a + b) / 2, c = cos(m), s = -sin(m);
    if (pick === 5) w.box(0.3, 0.26, 0.8, c * (R + 0.74), Y + 0.1, s * (R + 0.74), COAL, [0, m, 0]);
    if (i % 3 === 0) w.box(0.22, 0.1, 0.5, c * (R + 0.3), Y + 0.68, s * (R + 0.3), COAL, [0, m, 0]);
    // Lattice inside the rim.
    const q = (t, dy) => [cos(t) * (R - 0.62), Y + dy, -sin(t) * (R - 0.62)]; w.beam(q(a, -0.34), q(m, 0.34), 0.045, MID); w.beam(q(m, 0.34), q(b, -0.34), 0.045, MID);
    if (i % 2) w.light(0.055, c * (R + 0.84), Y, s * (R + 0.84), WARM);
  }
  for (const dy of [-0.38, 0.38]) w.wheel(R - 0.62, 0.05, 0, Y + dy, 0, PLAIN, [PI / 2, 0, 0], 80);
  for (const s of [-1, 1]) {
    // Spokes: two rails and a trough; at right angles, the clamps that close the rim.
    w.box(8, 0.44, 0.62, s * 6.1, Y, 0, COAL); for (const e of [-1, 1]) { w.box(8, 0.66, 0.13, s * 6.1, Y, e * 0.4, PLAIN); for (let i = 0; i < 10; i++) w.light(0.05, s * (2.7 + i * 0.75), Y + 0.12, e * 0.48, WARM); }
    for (let i = 0; i < 11; i++) w.box(0.1, 0.5, 0.94, s * (2.5 + i * 0.72), Y + 0.02, 0, i % 3 ? MID : PLAIN);
    w.box(0.9, 0.9, 1.5, s * (R - 0.75), Y, 0, MID); w.box(0.7, 0.9, 1.3, s * 2.35, Y, 0, MID); for (const e of [-1, 1]) w.beam([s * 2.4, Y + 0.6, e * 0.5], [s * 1.7, Y + 1.45, e * 0.4], 0.12, PLAIN);
    for (const e of [-1, 1]) { // clamp
      const a = (s * PI) / 2 + e * 0.12, c = cos(a), z = sin(a);
      w.box(1.75, 1.5, 0.34, c * R, Y, z * R, PLAIN, [0, -a, 0]); w.box(1.95, 0.3, 0.44, c * R, Y + 0.72, z * R, PALE, [0, -a, 0]); w.box(0.24, 1.7, 0.5, c * (R + 0.95), Y, z * (R + 0.95), MID, [0, -a, 0]); w.light(0.1, c * (R + 0.6), Y + 0.95, z * (R + 0.6), RED);
    }
    w.box(2, 0.9, 1.5, 0, Y + 0.05, s * R, COAL); w.box(1.5, 0.24, 1.3, 0, Y + 0.6, s * R, MID); w.box(0.9, 0.7, 0.3, 0, Y, s * (R + 0.9), ACCENT);
  }
  wheel.add(mesh(w.build(), material, lamp, false));

  // Lamps lit once it is powered, and those that follow the charge of the laser, down to the emitter.
  const signal = new THREE.MeshBasicMaterial({ color: '#3a2412', toneMapped: false, fog: false }), rim = new Kit(2), body = new Kit(3), coil = new Kit(4);
  for (let i = 0; i < 80; i++) { const a = (i / 80) * PI * 2; if (i % 10 < 6) rim.put(new THREE.BoxGeometry(0.05, 0.08, 0.72), '#ffffff', rim.at(cos(a) * (R - 0.05), Y + 0.61, sin(a) * (R - 0.05), 0, -a, 0), rim.lights); }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2; body.light(0.09, cos(a) * 1.72, -0.62, sin(a) * 1.72, '#ffffff'); }
  for (let arm = 0; arm < 4; arm++) { const c = cos((arm * PI) / 2), s = sin((arm * PI) / 2); for (let i = 0; i < 6; i++) body.light(0.08, c * (3 + i * 0.7) + s * 1.7, -3.7, -s * (3 + i * 0.7) + c * 1.7, '#ffffff'); }
  for (const [r, y] of [[1.06, -8.7], [1.02, -10.3], [1.02, -10.9], [0.94, -12.9], [0.94, -14.05], [0.94, -15.15], [1.3, -17.2], [1.3, -19.38]]) coil.put(new THREE.TorusGeometry(r, 0.055, 6, y < -16 ? 8 : 28), '#ffffff', coil.at(0, y, 0, PI / 2, 0, y < -16 ? PI / 8 : 0), coil.lights);
  const heat = new THREE.MeshBasicMaterial({ color: '#1c1210', toneMapped: false, fog: false });
  const add = (kit, to, m) => { const b = kit.build(); b.lights.userData.shared = false; b.hull.dispose(); to.add(new THREE.Mesh(b.lights, m)); };
  add(rim, wheel, signal); add(body, root, signal); add(coil, root, heat);
  root.add(wheel);
  return { root, wheel, signal, heat };
}

export function dropNumbers() {
  for (const t of numbers.splice(0)) t?.dispose();
}
