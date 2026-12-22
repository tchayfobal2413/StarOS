// The Hathor site in 3D, modelled for StarOS after public pictures (starcitizen.tools): alignment dishes on
// their concrete towers, the orbital laser platform, the control bunker, and the moon's ground. No game file,
// texture or logo is used. One unit is about ten metres; distances are shortened to hold in one view.

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit } from './stations.js';
import { random, rockShape, unit } from './worlds.js';

const { PI, abs, cos, exp, floor, hypot, max, min, sin } = Math;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const CONCRETE = '#9a938a', CONCRETE_DARK = '#6d675f', CONCRETE_PALE = '#b8b0a5', DARK = '#26262a', METAL = '#5b5d61', STEEL = '#8d9094',
  PAINT = '#c2321c', WHITE = '#d8d3ca', YELLOW = '#c8901e', BLUE = '#3f8fe0', WARM = '#ffc27a', RED = '#ff3b2f';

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
/** The tower's number, painted on its walls. */
function numberTexture(i) {
  if (numbers[i]) return numbers[i];
  const c = document.createElement('canvas');
  c.width = 128; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(38,34,30,0.85)'; g.textAlign = 'center';
  g.font = '700 44px Inter, sans-serif'; g.fillText('PAF', 64, 48);
  g.font = '800 84px Inter, sans-serif'; g.fillText(`0${i + 1}`, 64, 132);
  g.globalCompositeOperation = 'destination-out';
  const rnd = random(i + 5);
  for (let n = 0; n < 160; n++) g.fillRect(rnd() * 128, rnd() * 160, 1 + rnd() * 5, 1 + rnd() * 3); // worn paint
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (numbers[i] = t);
}

/** Height of the dish's joint, and of the end of its feed over it. */
export const JOINT = 12.6, FEED = 13.2;
const PETALS = 5, HINGE = 2.35;

/** One petal of the dish, hinged at its inner edge: white and red in front, dark and ribbed behind. */
function petal(k) {
  const span = (PI * 2) / PETALS - 0.05, bowl = (r) => 0.045 * (r * r - HINGE * HINGE) - 0.05;
  const face = (r0, r1, from, to, lift, color, back) => {
    const n = 12, at = [], put = (r, w) => at.push(sin(w) * r, bowl(r) + lift, cos(w) * r - HINGE);
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n;
      if (back) { put(r0, a); put(r1, b); put(r1, a); put(r0, a); put(r0, b); put(r1, b); }
      else { put(r0, a); put(r1, a); put(r1, b); put(r0, a); put(r1, b); put(r0, b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    k.put(g, color);
  };
  const h = span / 2;
  const rows = [[HINGE, 2.75, METAL], [2.75, 3.75, PAINT], [3.75, 4.7, WHITE], [4.7, 5.6, '#cbc5bb'], [5.6, 6.35, WHITE], [6.35, 6.55, PAINT]];
  for (const [r0, r1, c] of rows) face(r0, r1, -h, h, 0, c, false);
  for (let r = HINGE; r < 6.5; r += 0.6) face(r, min(6.55, r + 0.6), -h, h, -0.14, '#6a5b4f', true);
  for (let i = 0; i <= 6; i++) {
    const w = -h + (span * i) / 6, edge = i === 0 || i === 6;
    let last = null;
    for (let r = HINGE; r <= 6.56; r += 0.7) { const p = [sin(w) * r, bowl(r) - 0.17, cos(w) * r - HINGE]; if (last) k.beam(last, p, edge ? 0.12 : 0.07, edge ? '#8a7a6b' : '#51463d', 0.2); last = p; }
    if (!edge) { last = null; for (let r = 2.8; r <= 6.4; r += 0.9) { const p = [sin(w) * r, bowl(r) + 0.012, cos(w) * r - HINGE]; if (last) k.beam(last, p, 0.03, '#8f877c', 0.02); last = p; } }
  }
  // Arm that opens it, and its joint.
  k.beam([0, -0.55, -0.4], [0, bowl(4.6) - 0.3, 4.6 - HINGE], 0.26, '#4a423b', 0.3); k.box(0.7, 0.5, 0.5, 0, -0.3, 0, PAINT); k.box(0.42, 0.2, 0.7, 0, bowl(4.6) - 0.22, 4.6 - HINGE, STEEL);
}

/** An alignment facility: the camp and tower (fixed), the fork (turns), the head (tilts) and its petals (open). */
export function paf(i, material, metal, lamp, base) {
  const root = new THREE.Group(), k = new Kit(4000 + i * 77);
  camp(k, base);
  // Foot of the tower, with its garage and stairs.
  wedge(k, 8.2, 7.6, 7.8, 7.2, 0.5, 0, -0.25, 0, CONCRETE_DARK); wedge(k, 6.9, 6.3, 6.5, 5.9, 1.25, 0, 0.2, 0, CONCRETE);
  k.box(6.8, 0.16, 6.2, 0, 1.5, 0, CONCRETE_PALE);
  for (const a of [0, PI / 2, PI, -PI / 2]) {
    const l = local(k, 0, 0, 0, a), front = a % PI === 0 ? 3.05 : 3.35;
    l.box(1.5, 0.85, 0.3, 0, 0.72, front, DARK); for (let j = 0; j < 4; j++) l.glow(1.24, 0.12, 0.05, 0, 0.42 + j * 0.2, front + 0.17, j % 2 ? '#2c6fb8' : BLUE);
    l.box(1.8, 0.14, 0.5, 0, 1.24, front + 0.05, YELLOW);
    for (const s of [-1, 1]) { l.box(0.5, 0.4, 0.5, s * 2.3, 1.78, front - 0.6, METAL); l.box(0.9, 0.3, 0.4, s * 1.4, 1.7, front - 0.5, CONCRETE_DARK); l.light(0.07, s * 1.1, 1.1, front + 0.1, WARM); }
    // Slits at the foot of the shaft, recessed panel, fins at its top.
    for (const s of [-0.62, 0, 0.62]) { l.wedge(0.26, 0.2, 0.26, 0.05, 1.5, s, 1.6, 2.06, DARK); }
    l.wedge(1.9, 0.18, 1.5, 0.14, 4.1, 0, 3.7, 1.78, CONCRETE_PALE);
    for (let j = 0; j < 6; j++) l.box(0.17, 1.1, 0.24, -1.05 + j * 0.42, 9.05, 1.5, j % 2 ? CONCRETE_DARK : CONCRETE_PALE);
    l.box(1, 0.24, 0.1, 0, 8.2, 1.68, DARK); l.glow(0.8, 0.07, 0.04, 0, 8.2, 1.75, WARM);
  }
  wedge(k, 4.5, 4.5, 3.1, 3.1, 8, 0, 1.5, 0, CONCRETE);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position; // corner posts, leaning with the walls
    for (let n = 0; n < p.count; n++) { const top = p.getY(n) > 0, s = top ? 0.5 : 0.8, o = top ? 1.42 : 2.1; p.setXYZ(n, x * o + p.getX(n) * s, top ? 9.75 : 1.5, z * o + p.getZ(n) * s); }
    g.computeVertexNormals(); k.put(g, CONCRETE_PALE);
  }
  for (let j = 1; j < 5; j++) { const t = j / 5, w = 4.5 - 1.4 * t + 0.03; k.box(w, 0.035, w, 0, 1.5 + 8 * t, 0, CONCRETE_DARK); }
  k.box(3.5, 0.3, 3.5, 0, 9.65, 0, CONCRETE_DARK); k.box(3.1, 0.18, 3.1, 0, 9.88, 0, CONCRETE_PALE);
  // Bearing: stacked drums and a gallery.
  for (const [r0, r1, h, y, c] of [[1.45, 1.35, 0.35, 10.1, CONCRETE_DARK], [1.12, 1.12, 0.5, 10.5, STEEL], [1.4, 1.4, 0.12, 10.8, METAL], [1.0, 0.95, 0.4, 11.05, PAINT]]) k.drum(r0, r1, h, 0, y, 0, c, [0, 0, 0], 28);
  for (let j = 0; j < 14; j++) { const a = (j / 14) * PI * 2; k.beam([cos(a) * 1.36, 10.85, sin(a) * 1.36], [cos(a) * 1.36, 11.12, sin(a) * 1.36], 0.03, METAL); k.box(0.16, 0.4, 0.16, cos(a) * 1.18, 10.5, sin(a) * 1.18, METAL, [0, -a, 0]); }
  k.wheel(1.36, 0.02, 0, 11.12, 0, METAL, [PI / 2, 0, 0], 28);
  const fixed = mesh(k.build(), material, lamp);
  for (let s = 0; s < 4; s++) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.45), new THREE.MeshStandardMaterial({ map: numberTexture(i), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    const a = (s * PI) / 2;
    sign.position.set(sin(a) * 1.67, 5.7, cos(a) * 1.67); sign.rotation.set(-0.165, a, 0, 'YXZ');
    fixed.add(sign);
  }
  // Fork.
  const f = new Kit(5);
  f.drum(1.05, 1.15, 0.3, 0, -1.15, 0, DARK, [0, 0, 0], 24);
  for (const s of [-1, 1]) {
    f.drum(0.98, 0.98, 0.5, s * 0.78, 0, 0, '#4a423b', [0, 0, PI / 2], 24); f.box(0.5, 1.15, 1.9, s * 0.78, -0.6, 0, '#4a423b');
    f.drum(0.42, 0.42, 0.14, s * 1.08, 0, 0, STEEL, [0, 0, PI / 2], 16);
    for (let j = 0; j < 8; j++) { const a = (j / 8) * PI * 2; f.box(0.08, 0.13, 0.13, s * 1.06, cos(a) * 0.72, sin(a) * 0.72, METAL); }
  }
  const fork = mesh(f.build(), metal, lamp);
  fork.position.y = JOINT;
  // Head: collar, hub, tripod and feed.
  const e = new Kit(6);
  e.ball(0.86, 0, 0, 0, DARK);
  for (const [r0, r1, h, y, c] of [[0.8, 1.1, 0.5, 0.75, DARK], [1.5, 1.95, 0.55, 1.15, PAINT], [2.05, 2.05, 0.42, 1.6, PAINT], [1.7, 1.7, 0.16, 1.88, DARK], [1.95, 1.75, 0.25, 2.05, METAL]]) e.drum(r0, r1, h, 0, y, 0, c, [0, 0, 0], 30);
  for (let j = 0; j < 16; j++) { const a = (j / 16) * PI * 2; e.box(0.18, 0.34, 0.12, cos(a) * 2.06, 1.6, sin(a) * 2.06, j % 2 ? '#8f2414' : DARK, [0, -a, 0]); }
  lathe(e, [[1.8, 2.15], [1.7, 2.5], [1.35, 2.85], [0.8, 3.1], [0.35, 3.2], [0, 3.2]], '#2f2c2b', { sides: 30 });
  for (let j = 0; j < 10; j++) { const a = (j / 10) * PI * 2; e.beam([cos(a) * 1.78, 2.35, sin(a) * 1.78], [cos(a) * 0.7, 3.17, sin(a) * 0.7], 0.06, METAL); }
  for (let j = 0; j < 4; j++) { const a = (j / 4) * PI * 2 + 0.6; e.beam([cos(a) * 1.75, 2.2, sin(a) * 1.75], [cos(a) * 0.16, 5.3, sin(a) * 0.16], 0.1, DARK); }
  e.drum(0.17, 0.13, 6, 0, 6.1, 0, METAL, [0, 0, 0], 10); e.drum(0.3, 0.3, 0.3, 0, 5.3, 0, DARK, [0, 0, 0], 12);
  for (let j = 0; j < 3; j++) { const a = (j / 3) * PI * 2; e.box(0.26, 1.5, 0.22, cos(a) * 0.24, 9.1, sin(a) * 0.24, j ? '#3d3835' : WHITE, [0, -a, 0]); }
  e.drum(0.34, 0.34, 0.14, 0, 8.3, 0, STEEL, [0, 0, 0], 12); e.drum(0.3, 0.2, 0.5, 0, 10.1, 0, METAL, [0, 0, 0], 12);
  e.drum(0.07, 0.04, 2.4, 0, 11.5, 0, DARK, [0, 0, 0], 6); e.drum(0.05, 0.03, 0.6, 0, FEED - 0.3, 0, PAINT, [0, 0, 0], 6);
  const head = mesh(e.build(), metal, lamp);
  fork.add(head);
  const one = new Kit(7);
  petal(one);
  const built = one.build(), petals = [];
  for (let j = 0; j < PETALS; j++) {
    const turn = new THREE.Group(), part = mesh(built, metal, lamp);
    turn.rotation.y = (j / PETALS) * PI * 2 + 0.3;
    part.position.set(0, 2.05, HINGE);
    turn.add(part); head.add(turn); petals.push(part);
  }
  // Lamps that tell whether it is aligned.
  const signal = new THREE.MeshBasicMaterial({ color: RED, toneMapped: false }), ring = new Kit(8);
  for (let j = 0; j < 20; j++) { const a = (j / 20) * PI * 2; ring.light(0.13, cos(a) * 1.44, 10.8, sin(a) * 1.44, '#ffffff'); }
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ring.light(0.2, x * 1.68, 9.95, z * 1.68, '#ffffff');
  const lamps = ring.build();
  lamps.lights.userData.shared = false; lamps.hull.dispose();
  const tipLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), signal);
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

/** The orbital laser platform, its axis upright and the emitter down: mast, wheel, industrial arms, shield arcs, barrel. */
export function platform(material, lamp) {
  const k = new Kit(77), root = new THREE.Group();
  // Mast.
  k.drum(0.16, 0.08, 7, 0, 15.6, 0, METAL, [0, 0, 0], 8); for (let i = 0; i < 9; i++) k.box(0.34 - i * 0.02, 0.05, 0.34 - i * 0.02, 0, 12.6 + i * 0.72, 0, DARK);
  k.light(0.14, 0, 19.2, 0, RED);
  k.drum(0.75, 0.55, 0.5, 0, 12.1, 0, YELLOW, [0, 0, 0], 8); k.drum(0.95, 0.95, 2.2, 0, 10.8, 0, WHITE, [0, 0, 0], 8); k.drum(0.6, 0.95, 0.5, 0, 9.5, 0, METAL, [0, 0, 0], 8);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + PI / 8; k.box(0.12, 1.9, 0.5, cos(a) * 0.95, 10.8, sin(a) * 0.95, i % 2 ? METAL : STEEL, [0, -a, 0]); for (let j = 0; j < 3; j++) k.light(0.06, cos(a) * 1.03, 10.2 + j * 0.55, sin(a) * 1.03, WARM); }
  k.drum(0.42, 0.42, 5, 0, 7.3, 0, STEEL, [0, 0, 0], 12); for (const y of [8.6, 7.6, 6.6]) k.drum(0.62, 0.62, 0.22, 0, y, 0, DARK, [0, 0, 0], 12);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2; k.box(1.3, 0.35, 0.3, cos(a) * 0.8, 7.1, sin(a) * 0.8, METAL, [0, -a, 0]); k.box(0.3, 0.9, 0.4, cos(a) * 1.4, 7.1, sin(a) * 1.4, DARK, [0, -a, 0]); }
  // Hub.
  for (const [r0, r1, h, y, c] of [[1.2, 0.7, 0.7, 5.5, METAL], [2, 1.5, 0.5, 4.9, STEEL], [2.15, 2.15, 1.2, 4.05, DARK], [2.3, 2.3, 0.2, 4.7, YELLOW], [2.3, 2.3, 0.2, 3.4, STEEL], [1.5, 2.05, 0.8, 2.9, METAL], [1.1, 1.1, 2.4, 1.4, STEEL]]) k.drum(r0, r1, h, 0, y, 0, c, [0, 0, 0], 24);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2; k.box(0.22, 1.15, 0.3, cos(a) * 2.16, 4.05, sin(a) * 2.16, i % 4 ? METAL : STEEL, [0, -a, 0]); k.light(0.07, cos(a + 0.16) * 2.2, 4.05 + (i % 3) * 0.25 - 0.25, sin(a + 0.16) * 2.2, WARM); }
  for (let i = 0; i < 4; i++) k.wheel(1.13, 0.07, 0, 0.5 + i * 0.5, 0, i % 2 ? DARK : METAL, [PI / 2, 0, 0], 20);
  // Wheel: a thick rim of plates, two spokes, two clamps.
  const R = 11, n = 36, rimY = 3.9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2, b = ((i + 1) / n) * PI * 2 - 0.012, pale = [WHITE, STEEL, STEEL, '#74777b', WHITE, METAL][floor(k.rnd() * 6)];
    lathe(k, [[R + 0.75, -0.42], [R + 0.95, 0], [R + 0.75, 0.42], [R + 0.35, 0.72]], pale, { from: a, to: b, sides: 3, matrix: k.at(0, rimY, 0) });
    lathe(k, [[R + 0.35, 0.72], [R - 0.35, 0.72], [R - 0.75, 0.4]], '#54565a', { from: a, to: b, sides: 3, matrix: k.at(0, rimY, 0) });
    lathe(k, [[R - 0.75, 0.4], [R - 0.85, 0], [R - 0.75, -0.4], [R - 0.35, -0.72], [R + 0.35, -0.72], [R + 0.75, -0.42]], DARK, { from: a, to: b, sides: 3, matrix: k.at(0, rimY, 0) });
    const m = (a + b) / 2;
    k.box(0.5, 0.1, 0.7, cos(m) * R, rimY + 0.76, -sin(m) * R, i % 3 ? METAL : STEEL, [0, m, 0]);
    k.box(0.12, 0.5, 1.1, cos(m) * (R - 0.86), rimY, -sin(m) * (R - 0.86), i % 2 ? '#3a3b3f' : METAL, [0, m, 0]);
    if (i % 2) for (const s of [-1, 1]) k.light(0.07, cos(m + s * 0.03) * (R + 0.96), rimY, -sin(m + s * 0.03) * (R + 0.96), WARM);
  }
  k.wheel(R, 0.09, 0, rimY + 0.86, 0, METAL, [PI / 2, 0, 0], 72); k.wheel(R + 0.3, 0.05, 0, rimY - 0.8, 0, STEEL, [PI / 2, 0, 0], 72);
  for (const s of [-1, 1]) {
    k.box(8.2, 0.7, 0.95, s * 6.2, rimY, 0, METAL); k.box(8.2, 0.16, 1.2, s * 6.2, rimY + 0.38, 0, STEEL); k.box(8.2, 0.16, 1.2, s * 6.2, rimY - 0.38, 0, DARK);
    for (let i = 0; i < 9; i++) { k.box(0.16, 0.95, 1.25, s * (2.6 + i * 0.9), rimY, 0, i % 3 ? DARK : STEEL); k.light(0.06, s * (3 + i * 0.9), rimY + 0.1, 0.52, WARM); }
    k.box(2.6, 1.9, 2.1, 0, rimY, s * R, METAL); k.box(2, 2.1, 1.3, 0, rimY, s * R, STEEL); k.box(3.2, 0.5, 1.5, 0, rimY + 0.8, s * R, DARK); k.box(0.7, 0.7, 2.6, 0, rimY, s * (R - 0.2), DARK);
    for (const e of [-1, 1]) { k.light(0.12, e * 1.3, rimY + 1, s * (R + 0.9), RED); k.beam([e * 1.2, rimY - 0.7, s * (R - 0.8)], [e * 0.4, 0.8, s * 1.2], 0.07, METAL); }
  }
  // Cone of beams to the works, then three arms of tanks and masts.
  for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, b = a + 0.5; k.beam([cos(a) * 1.1, 1.4, sin(a) * 1.1], [cos(b) * 2.6, -1.7, sin(b) * 2.6], 0.13, i % 2 ? METAL : STEEL); }
  for (const [r0, r1, h, y, c] of [[2.7, 2.7, 0.3, -1.8, DARK], [2.2, 2.4, 1.1, -2.5, METAL], [2.5, 2.5, 0.25, -3.2, STEEL], [1.5, 2, 1.5, -4.1, DARK]]) k.drum(r0, r1, h, 0, y, 0, c, [0, 0, 0], 12);
  for (let arm = 0; arm < 3; arm++) {
    const l = local(k, 0, -2.6, 0, (arm / 3) * PI * 2 + 0.35);
    l.box(6.4, 0.9, 1.5, 4.6, 0, 0, '#3c3d42'); l.box(4.4, 0.5, 2.1, 4, 0.62, 0, METAL); l.box(5.6, 0.2, 1.7, 4.8, -0.54, 0, STEEL); l.box(1.1, 0.12, 1.5, 3.2, 0.94, 0, YELLOW);
    for (let i = 0; i < 6; i++) {
      for (const s of [-1, 1]) { l.drum(0.3, 0.3, 1.5, 2.6 + i * 0.78, -0.1, s * 1.05, i % 3 ? STEEL : WHITE, 10); l.drum(0.2, 0.32, 0.22, 2.6 + i * 0.78, 0.75, s * 1.05, i % 2 ? PAINT : DARK, 10); l.drum(0.32, 0.2, 0.22, 2.6 + i * 0.78, -0.95, s * 1.05, DARK, 10); }
      l.box(0.12, 1.15, 1.7, 2.2 + i * 0.95, 0, 0, i % 2 ? DARK : METAL); l.light(0.06, 2.5 + i * 0.9, 0.35, 0.79, WARM);
    }
    for (let i = 0; i < 16; i++) l.box(0.2 + k.rnd() * 0.5, 0.2 + k.rnd() * 0.7, 0.2 + k.rnd() * 0.5, 1.8 + k.rnd() * 5.6, 1 + k.rnd() * 0.25, (k.rnd() - 0.5) * 1.7, [METAL, STEEL, DARK, '#4b4d52', YELLOW][i % 5]);
    l.box(2.2, 0.55, 0.7, 8.6, 0.1, 0, METAL); l.box(1.4, 0.3, 0.3, 10, 0.1, 0, STEEL);
    for (const [v, y, len] of [[0, 0.1, 3], [0.28, 0.32, 1.9], [-0.28, -0.1, 2.3]]) l.box(len, 0.07, 0.07, 10 + len / 2, y, v, METAL);
    l.light(0.12, 13.05, 0.1, 0, RED);
    // Landing deck at the root of the arm.
    l.box(2.4, 0.12, 2, 3.4, 0.35, -2.4, '#4b4d52'); l.box(2, 0.04, 0.12, 3.4, 0.43, -2.4, YELLOW); for (const u of [-1, 1]) for (const v of [-1, 1]) l.light(0.08, 3.4 + u * 1.1, 0.45, -2.4 + v * 0.9, BLUE);
  }
  // Neck, and the arcs that shield the barrel, on their struts.
  for (const [r0, r1, h, y, c] of [[0.95, 1.3, 1.2, -5.4, STEEL], [1.4, 1.4, 0.5, -6.1, WHITE], [1.15, 1.15, 1.6, -7.1, DARK], [1.45, 1.45, 0.5, -8.1, STEEL], [1, 1, 1.6, -9.1, METAL], [1.3, 1.3, 0.4, -10, YELLOW]]) k.drum(r0, r1, h, 0, y, 0, c, [0, 0, 0], 16);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + 0.7, y = i % 2 ? -7.4 : -9.4, r = i % 2 ? 4.3 : 5.2, bend = i % 2 ? 0.5 : 0.6;
    for (const [d0, d1, h, c] of [[0, 0.55, 0.9, STEEL], [-0.12, 0.05, 1.1, DARK], [0.5, 0.66, 0.6, WHITE]]) k.arc(r + d0, r + d1, a - bend, a + bend, y, h, c);
    for (const s of [-1, 1]) { const w = a + s * bend * 0.7; k.beam([cos(a) * 1.2, -8.1, sin(a) * 1.2], [cos(w) * r, y, sin(w) * r], 0.16, METAL); k.beam([cos(a) * 1, y - 0.2, sin(a) * 1], [cos(w) * r, y - 0.2, sin(w) * r], 0.09, STEEL); k.box(0.7, 1.2, 0.35, cos(a + s * bend) * (r + 0.25), y, sin(a + s * bend) * (r + 0.25), DARK, [0, -(a + s * bend), 0]); k.light(0.1, cos(a + s * bend) * (r + 0.72), y, sin(a + s * bend) * (r + 0.72), WARM); }
  }
  // Barrel: a long box with a yellow plate, side rails, coils and the muzzle.
  k.box(1.7, 8.2, 1.5, 0, -14.4, 0, '#3a3a3d'); k.box(1.2, 7.6, 1.9, 0, -14.5, 0, METAL);
  k.box(1.5, 5.6, 0.14, 0, -14.6, 1, YELLOW); k.box(1.5, 5.6, 0.14, 0, -14.6, -1, WHITE); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.box(1.56, 0.05, 0.18, 0, -12.2 - i * 0.95, s, DARK);
  for (const s of [-1, 1]) {
    k.box(0.22, 8.6, 0.6, s * 1.05, -14.4, 0, STEEL); k.box(0.34, 6.4, 0.3, s * 1.2, -14.2, 0.45, DARK); k.drum(0.12, 0.12, 7.4, s * 1.22, -14.2, -0.42, PAINT, [0, 0, 0], 8);
    for (let i = 0; i < 9; i++) { k.box(0.4, 0.34, 0.95, s * 1.12, -11 - i * 0.85, 0, i % 2 ? METAL : DARK); k.light(0.06, s * 1.34, -11.3 - i * 0.85, 0.1, WARM); }
  }
  k.drum(1.05, 1.25, 1.1, 0, -18.8, 0, WHITE, [0, 0, 0], 8); k.drum(0.7, 1, 0.8, 0, -19.6, 0, DARK, [0, 0, 0], 8);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + PI / 4; k.beam([cos(a) * 1.1, -18.6, sin(a) * 1.1], [cos(a) * 0.6, -EMITTER + 0.1, sin(a) * 0.6], 0.2, STEEL); }
  root.add(mesh(k.build(), material, lamp, false));
  // Lamps lit once it is powered.
  const signal = new THREE.MeshBasicMaterial({ color: '#3a2412', toneMapped: false }), ring = new Kit(2);
  for (let i = 0; i < 72; i++) { const a = (i / 72) * PI * 2; if (i % 9 < 6) ring.put(new THREE.BoxGeometry(0.08, 0.1, 0.8), '#ffffff', ring.at(cos(a) * (R - 0.45), rimY - 0.72, sin(a) * (R - 0.45), 0, -a, 0), ring.lights); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; ring.light(0.14, cos(a) * 2.34, 3.75, sin(a) * 2.34, '#ffffff'); ring.light(0.1, cos(a) * 1.32, -10, sin(a) * 1.32, '#ffffff'); }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) ring.put(new THREE.BoxGeometry(0.1, 0.5, 0.05), '#ffffff', ring.at(s * 0.88, -11.4 - i * 0.85, 0.98), ring.lights);
  const b = ring.build();
  b.lights.userData.shared = false; b.hull.dispose();
  root.add(new THREE.Mesh(b.lights, signal));
  return { root, signal };
}

export function dropNumbers() {
  for (const t of numbers.splice(0)) t?.dispose();
}
