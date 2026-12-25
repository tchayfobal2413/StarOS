// Stations of the Star Map: one original low-detail model per family of stations, shaped after public
// pictures (towers and half rings of the harbors, wheels of Seraphim, long trusses of the rest stops,
// rusted spines of Pyro…). No game model is used. Each one fits in a sphere of radius 1.

import * as THREE from './vendor/three.module.js';
import { hash, key, random, rockShape } from './worlds.js';

const { PI, cos, sin } = Math;
const DARK = '#3b4148', STEEL = '#8b949c', PALE = '#c3cad0', ORANGE = '#d9772b', RUST = '#7a4a30', RUST_DARK = '#43291d', TAN = '#a08e76';
const WARM = '#ffc27a', WHITE = '#e8f4ff', RED = '#ff3b2f', BLUE = '#7fd0ff', EMBER = '#ff7a2a';

/** Collects simple shapes into one mesh of colored metal and one of lights. */
export class Kit {
  constructor(seed) {
    this.rnd = random(seed);
    this.hull = { at: [], normal: [], color: [] };
    this.stone = { at: [], normal: [], color: [] };
    this.lights = { at: [], normal: [], color: [] };
  }

  put(geometry, color, matrix, into = this.hull) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (matrix) g.applyMatrix4(matrix);
    const c = new THREE.Color(color), n = g.attributes.position.count;
    // One loop, not push(...array): long lists would overflow the stack.
    for (let i = 0; i < n * 3; i++) {
      into.at.push(g.attributes.position.array[i]);
      into.normal.push(g.attributes.normal.array[i]);
    }
    for (let i = 0; i < n; i++) into.color.push(c.r, c.g, c.b);
  }

  /** Turns the angles (radians) and place into a matrix. */
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  }

  box(w, h, d, x, y, z, color, turn = [0, 0, 0]) { this.put(new THREE.BoxGeometry(w, h, d), color, this.at(x, y, z, ...turn)); }
  drum(r0, r1, h, x, y, z, color, turn = [0, 0, 0], sides = 14) { this.put(new THREE.CylinderGeometry(r1, r0, h, sides), color, this.at(x, y, z, ...turn)); }
  ball(r, x, y, z, color) { this.put(new THREE.SphereGeometry(r, 12, 8), color, this.at(x, y, z)); }
  wheel(r, tube, x, y, z, color, turn = [PI / 2, 0, 0], sides = 40) { this.put(new THREE.TorusGeometry(r, tube, 6, sides), color, this.at(x, y, z, ...turn)); }
  light(size, x, y, z, color) { this.put(new THREE.BoxGeometry(size, size, size), color, this.at(x, y, z), this.lights); }

  /** Beam between two points. */
  beam(a, b, w, color, h = w) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), m = new THREE.Matrix4();
    const dir = to.clone().sub(from), len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize());
    m.compose(from.add(to).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    this.put(new THREE.BoxGeometry(w, h, len), color, m);
  }

  /** Lattice arm between two points: two rails and their crossings. */
  truss(a, b, w, color, steps = 8) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), side = B.clone().sub(A).normalize().cross(new THREE.Vector3(0, 1, 0));
    if (side.length() < 0.1) side.set(1, 0, 0);
    side.normalize().multiplyScalar(w / 2);
    for (const s of [-1, 1]) this.beam(A.clone().addScaledVector(side, s).toArray(), B.clone().addScaledVector(side, s).toArray(), w * 0.22, color);
    for (let i = 0; i < steps; i++) {
      const p = A.clone().lerp(B, i / steps).addScaledVector(side, i % 2 ? 1 : -1), q = A.clone().lerp(B, (i + 1) / steps).addScaledVector(side, i % 2 ? -1 : 1);
      this.beam(p.toArray(), q.toArray(), w * 0.14, color);
    }
  }

  /** Slab in the shape of an arc: half rings, docks. Angles in radians, flat at height y. */
  arc(r0, r1, from, to, y, h, color, turn = [0, 0, 0]) {
    const shape = new THREE.Shape(), n = Math.max(6, Math.round(Math.abs(to - from) * 9));
    for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; shape[i ? 'lineTo' : 'moveTo'](cos(a) * r1, sin(a) * r1); }
    for (let i = n; i >= 0; i--) { const a = from + ((to - from) * i) / n; shape.lineTo(cos(a) * r0, sin(a) * r0); }
    const b = h * 0.3, g = new THREE.ExtrudeGeometry(shape, { depth: h - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1 });
    this.put(g, color, this.at(0, y, 0, ...turn).multiply(new THREE.Matrix4().makeRotationX(PI / 2)).multiply(new THREE.Matrix4().makeTranslation(0, 0, -h / 2 + b)));
  }

  /** Small blocks scattered on an arc, with a few lit windows. */
  clutter(r0, r1, from, to, y, count, colors, size = 0.034, lit = WARM) {
    for (let i = 0; i < count; i++) {
      const a = from + (to - from) * this.rnd(), r = r0 + (r1 - r0) * this.rnd(), h = size * (0.2 + this.rnd() * 0.8);
      const x = cos(a) * r, z = sin(a) * r;
      this.box(size * (0.5 + this.rnd()), h, size * (0.5 + this.rnd() * 1.6), x, y + (y < 0 ? -h : h) / 2, z, colors[i % 7 === 3 ? colors.length - 1 : i % Math.max(1, colors.length - 1)], [0, -a, 0]);
      if (this.rnd() < 0.4) this.light(size * 0.16, x, y + (y < 0 ? -h : h) * 1.05, z, lit);
    }
  }

  /** Lamps around a circle. */
  lamps(r, y, count, size, color, from = 0, to = PI * 2) {
    for (let i = 0; i < count; i++) { const a = from + ((to - from) * (i + 0.5)) / count; this.light(size, cos(a) * r, y, sin(a) * r, color); }
  }

  /** Long arm with a pod on it and a mast at its end; ends at radius 1. */
  arm(angle, y0, y1, r0, r1, colors) {
    const p = (r) => { const t = (r - r0) / (1 - r0); return [cos(angle) * r, y0 + (y1 - y0) * t, sin(angle) * r]; };
    this.truss(p(r0), p(r1), 0.035, colors[0], 6);
    const m = p(r1);
    this.box(0.16, 0.045, 0.06, ...m, colors[1], [0, -angle, 0]);
    this.box(0.07, 0.03, 0.1, m[0], m[1] + 0.03, m[2], colors[2], [0, -angle, 0]);
    this.beam(m, p(1), 0.012, colors[0]);
    this.light(0.018, ...p(1), RED);
    this.light(0.016, m[0], m[1] + 0.055, m[2], WHITE);
  }

  build() {
    const make = ({ at, normal, color }) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      g.userData.shared = true;
      return g;
    };
    return { hull: make(this.hull), stone: this.stone.at.length ? make(this.stone) : null, lights: make(this.lights) };
  }
}

/** Two tall slabs side by side, with orange ends. */
function tower(k, y0, y1, w, c, edge) {
  const h = y1 - y0, y = (y0 + y1) / 2;
  for (const s of [-1, 1]) {
    k.box(w * 0.42, h, w * 0.7, s * w * 0.33, y, 0, c);
    k.box(w * 0.1, h * 0.96, w * 0.74, s * w * 0.5, y, 0, DARK);
    for (const e of [y0 + h * 0.05, y1 - h * 0.05]) k.box(w * 0.45, h * 0.09, w * 0.73, s * w * 0.33, e, 0, edge);
    for (let i = 0; i < 14; i++) k.light(0.009, s * w * 0.33, y0 + h * (0.14 + i * 0.052), w * 0.36, WARM);
  }
  k.box(w * 0.2, h * 0.9, w * 0.4, 0, y, 0, DARK);
  k.drum(0.006, 0.002, 0.14, w * 0.2, y1 + 0.07, 0, STEEL, [0, 0, 0], 5);
  k.light(0.016, w * 0.2, y1 + 0.14, 0, RED);
}

const MODELS = {
  /** Everus Harbor: two staggered half rings on a spine, a tower above, tanks below. */
  harbor(k, colors = [STEEL, DARK, PALE], edge = ORANGE) {
    const [a, b, c] = colors;
    k.drum(0.045, 0.045, 1.05, 0, -0.2, 0, b);
    tower(k, 0.16, 0.92, 0.17, a, edge);
    k.arc(0.26, 0.5, 0.25, PI + 0.5, 0.12, 0.06, a); k.arc(0.3, 0.44, 0.35, PI + 0.4, 0.165, 0.04, b);
    k.arc(0.22, 0.46, PI + 0.1, PI * 2 - 0.1, -0.12, 0.06, a); k.arc(0.26, 0.4, PI + 0.2, PI * 2 - 0.2, -0.165, 0.04, b);
    k.clutter(0.28, 0.48, 0.3, PI + 0.4, 0.15, 60, [a, b, c, edge]); k.clutter(0.24, 0.44, PI + 0.2, PI * 2 - 0.2, -0.09, 40, [a, b, c, edge]);
    k.lamps(0.5, 0.12, 18, 0.012, WARM, 0.3, PI + 0.4); k.lamps(0.46, -0.12, 14, 0.012, WARM, PI + 0.2, PI * 2 - 0.2);
    for (const t of [0.5, 1.6, 2.7]) k.beam([0, 0.1, 0], [cos(t) * 0.3, 0.12, sin(t) * 0.3], 0.035, b);
    for (const t of [3.7, 4.7, 5.7]) k.beam([0, -0.1, 0], [cos(t) * 0.28, -0.12, sin(t) * 0.28], 0.035, b);
    k.wheel(0.16, 0.018, 0, -0.32, 0, a); k.beam([-0.16, -0.32, 0], [0.16, -0.32, 0], 0.016, b); k.beam([0, -0.32, -0.16], [0, -0.32, 0.16], 0.016, b);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.ball(0.042, s * 0.06, -0.47 - i * 0.075, 0, c);
    k.drum(0.02, 0.008, 0.24, 0, -0.86, 0, b, [0, 0, 0], 6); k.light(0.018, 0, -0.98, 0, RED);
    k.arm(0.4, 0.12, 0.14, 0.48, 0.74, colors); k.arm(PI * 0.98, 0.14, 0.22, 0.48, 0.78, colors);
    k.arm(4.1, -0.12, -0.16, 0.45, 0.72, colors); k.arm(5.2, -0.12, -0.2, 0.45, 0.76, colors); k.arm(5.95, -0.1, -0.12, 0.45, 0.68, colors);
  },

  /** Port Tressler: a very tall tower, two dock wings, a cargo block and a clawed mast. */
  tressler(k) {
    tower(k, 0.1, 0.95, 0.2, PALE, ORANGE);
    k.drum(0.05, 0.05, 0.5, 0, -0.1, 0, DARK);
    for (const s of [0, PI]) {
      k.arc(0.2, 0.52, s + 0.45, s + PI - 0.75, 0.0, 0.06, STEEL); k.arc(0.27, 0.42, s + 0.5, s + PI - 0.8, 0.04, 0.04, DARK);
      k.clutter(0.24, 0.5, s + 0.5, s + PI - 0.8, 0.03, 34, [PALE, STEEL, DARK, ORANGE]);
      k.lamps(0.52, 0, 14, 0.012, WHITE, s + 0.5, s + PI - 0.8);
      k.wheel(0.09, 0.014, cos(s + 1.2) * 0.13, 0, sin(s + 1.2) * 0.13, STEEL);
      for (const t of [0.7, 1.3, 1.9]) k.beam([0, 0, 0], [cos(s + t) * 0.24, 0, sin(s + t) * 0.24], 0.03, DARK);
      for (const t of [0.6, 2.2]) k.drum(0.02, 0.004, 0.12, cos(s + t) * 0.56, 0, sin(s + t) * 0.56, STEEL, [0, -(s + t), -PI / 2], 6);
    }
    for (const s of [-1, 1]) { k.box(0.13, 0.24, 0.15, s * 0.09, -0.3, 0, STEEL); k.box(0.11, 0.1, 0.012, s * 0.09, -0.32, 0.08, '#e8b04a'); for (let i = 0; i < 6; i++) k.light(0.02, s * 0.09 - 0.04 + (i % 3) * 0.04, -0.3 - (i > 2 ? 0.05 : 0), 0.088, WARM); }
    k.beam([0, -0.4, 0], [0, -0.82, 0], 0.016, DARK);
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + 0.4; k.beam([0, -0.84, 0], [cos(a) * 0.13, -0.86, sin(a) * 0.13], 0.03, STEEL); k.beam([cos(a) * 0.13, -0.86, sin(a) * 0.13], [cos(a) * 0.15, -0.98, sin(a) * 0.15], 0.018, STEEL); }
    k.light(0.018, 0, -0.9, 0, RED);
  },

  /** Baijini Point: one great bevelled ring with docks on its rim and two long masts. */
  baijini(k) {
    const profile = [[0.42, -0.07], [0.6, -0.1], [0.78, -0.03], [0.8, 0.02], [0.62, 0.1], [0.46, 0.09], [0.42, 0.05], [0.42, -0.07]];
    k.put(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 56).toNonIndexed(), '#6d6f6e', null);
    k.wheel(0.44, 0.02, 0, 0.1, 0, PALE, undefined, 56); k.wheel(0.79, 0.014, 0, 0, 0, DARK, undefined, 56);
    k.clutter(0.47, 0.6, 0, PI * 2, 0.09, 90, [STEEL, DARK, '#5b5148', PALE], 0.045); k.clutter(0.5, 0.7, 0, PI * 2, -0.085, 50, [DARK, STEEL], 0.05);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * PI * 2; k.beam([cos(a) * 0.62, 0.103, sin(a) * 0.62], [cos(a) * 0.785, 0.03, sin(a) * 0.785], 0.008, DARK); }
    k.lamps(0.425, 0.0, 40, 0.012, WHITE); k.lamps(0.805, 0.0, 30, 0.013, WARM);
    for (const a of [0.7, 0.95, 2.4, 3.9, 5.2]) { k.box(0.14, 0.05, 0.08, cos(a) * 0.82, -0.01, sin(a) * 0.82, STEEL, [0, -a, 0]); k.light(0.02, cos(a) * 0.9, 0, sin(a) * 0.9, a > 5 ? ORANGE : RED); }
    k.truss([cos(3.1) * 0.78, 0, sin(3.1) * 0.78], [cos(3.1), 0.08, sin(3.1)], 0.04, STEEL, 5); k.truss([cos(3.4) * 0.78, 0, sin(3.4) * 0.78], [cos(3.35), 0.02, sin(3.35)], 0.03, STEEL, 5);
  },

  /** Seraphim, and Port Olisar before it: three big wheels on one long axle. */
  wheels(k) {
    const X = [0, 0, PI / 2];
    k.drum(0.05, 0.05, 1.3, 0, 0, 0, DARK, X);
    for (const [x, r] of [[-0.46, 0.33], [-0.16, 0.36], [0.16, 0.36], [0.42, 0.13]]) {
      k.wheel(r, 0.024, x, 0, 0, r > 0.2 ? TAN : STEEL, [0, PI / 2, 0], 48); k.wheel(r, 0.012, x + 0.03, 0, 0, DARK, [0, PI / 2, 0], 48);
      for (let i = 0; i < (r > 0.2 ? 3 : 2); i++) { const a = i * (PI / 3) + x * 3; k.beam([x, cos(a) * r, sin(a) * r], [x, -cos(a) * r, -sin(a) * r], 0.024, STEEL); }
      for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; k.light(0.011, x, cos(a) * (r + 0.024), sin(a) * (r + 0.024), i % 6 ? WARM : WHITE); }
    }
    for (let i = 0; i < 70; i++) {
      const x = -0.62 + k.rnd() * 0.86, a = k.rnd() * PI * 2, r = 0.06 + k.rnd() * 0.1;
      k.box(0.05 + k.rnd() * 0.09, 0.03 + k.rnd() * 0.04, 0.03 + k.rnd() * 0.05, x, cos(a) * r, sin(a) * r, [STEEL, DARK, TAN, PALE, ORANGE][i % 5], [a, 0, 0]);
    }
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.drum(0.02, 0.02, 0.09, 0.3 + i * 0.02, s * (0.06 + 0.02 * (i % 2)), (i - 2) * 0.035, PALE, X, 8);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) k.drum(0.018, 0.018, 0.13, -0.74, (i - 1) * 0.045, (j - 1) * 0.045, STEEL, X, 7);
    k.drum(0.02, 0.01, 0.4, 0.78, 0, 0, STEEL, X, 7);
    for (const s of [-1, 1]) for (const z of [-0.02, 0.02]) k.beam([0.74, s * 0.18, z], [0.96, s * -0.14, z], 0.01, DARK);
    k.light(0.02, 0.98, 0, 0, RED); k.light(0.02, -0.82, 0, 0, RED);
  },

  /** Rest stops of the Lagrange points: a dock ring and very long lattice arms. Three shapes. */
  rest(k, variant, colors = [STEEL, DARK, PALE], edge = ORANGE) {
    const [a, b, c] = colors, end = [PI * 2, PI * 1.62, PI * 1.75][variant];
    k.arc(0.2, 0.36, 0, end, 0.1, 0.045, a); k.arc(0.24, 0.32, 0.05, end - 0.05, 0.135, 0.03, b);
    k.clutter(0.21, 0.35, 0.05, end - 0.05, 0.125, 60, [a, b, c, edge], 0.03); k.clutter(0.21, 0.35, 0.05, end - 0.05, 0.075, 30, [b, a], 0.03);
    k.lamps(0.362, 0.1, 22, 0.011, WARM, 0.05, end - 0.05);
    k.drum(0.035, 0.035, 0.62, 0, 0, 0, b); k.drum(0.07, 0.05, 0.12, 0, 0.02, 0, a); k.drum(0.05, 0.07, 0.08, 0, -0.2, 0, c);
    for (let i = 0; i < 3; i++) k.beam([0, 0.08, 0], [cos(i * 2.1 + 0.4) * 0.22, 0.1, sin(i * 2.1 + 0.4) * 0.22], 0.025, b);
    if (variant === 2) tower(k, 0.16, 0.86, 0.13, a, edge); else { k.drum(0.012, 0.003, 0.4, 0, 0.45, 0, a, [0, 0, 0], 6); k.light(0.016, 0, 0.66, 0, RED); }
    const arms = [[0.3, 1.5, 2.6, 3.9, 5.2], [0.2, 2.9], [0.6, 2.7, 4.6]][variant];
    arms.forEach((t, n) => {
      const y = variant === 1 && !n ? -0.45 : -0.05 - (n % 3) * 0.07, p = (r) => [cos(t) * r, -0.05 + (y + 0.05) * r, sin(t) * r];
      k.truss(p(0.05), p(0.86), 0.034, b, 14); k.beam(p(0.86), p(1), 0.01, a);
      k.light(0.016, ...p(1), RED);
      const pods = 2 + ((n + variant) % 3);
      for (let i = 0; i < pods; i++) {
        const q = p(0.46 + i * 0.15);
        k.box(0.1, 0.05, 0.07, q[0], q[1] - 0.035, q[2], [a, c, b][i % 3], [0, -t, 0]); k.box(0.05, 0.03, 0.1, q[0], q[1] + 0.03, q[2], [b, edge][i % 2], [0, -t, 0]);
        for (const s of [-1, 1]) k.drum(0.02, 0.02, 0.08, q[0] - sin(t) * s * 0.055, q[1] - 0.02, q[2] + cos(t) * s * 0.055, c, [0, 0, 0], 8);
        k.light(0.013, q[0], q[1] + 0.052, q[2], i % 2 ? BLUE : WARM);
      }
    });
    if (variant === 1) for (let i = 0; i < 4; i++) k.box(0.16, 0.012, 0.06, 0, -0.32 - i * 0.05, 0, c, [0, i * 0.5, 0]);
  },

  /** Old Pyrotechnic Amalgamated platforms of Pyro: a glowing disc, a stepped spire, broken spines. */
  outlaw(k, variant) {
    const tones = [RUST, RUST_DARK, '#5c4636', '#8d6a4c', '#39403c'];
    k.drum(0.24, 0.22, 0.05, 0, 0.03, 0, RUST_DARK, [0, 0, 0], 30); k.drum(0.17, 0.12, 0.05, 0, 0.07, 0, RUST, [0, 0, 0], 26); k.drum(0.08, 0.05, 0.04, 0, 0.11, 0, '#8d6a4c');
    k.put(new THREE.TorusGeometry(0.19, 0.008, 5, 40), EMBER, k.at(0, 0.06, 0, PI / 2, 0, 0), k.lights); k.put(new THREE.TorusGeometry(0.1, 0.006, 5, 30), EMBER, k.at(0, 0.1, 0, PI / 2, 0, 0), k.lights);
    // Spire on one side.
    for (let i = 0; i < 6; i++) { const w = 0.2 - i * 0.03; k.box(w, 0.07, w * 0.7, -0.05, 0.12 + i * 0.065, -0.17, tones[i % 4], [0, i * 0.18, 0]); k.light(0.014, -0.05 + w * 0.5, 0.12 + i * 0.065, -0.14, EMBER); }
    k.drum(0.01, 0.002, 0.2, -0.05, 0.58, -0.17, RUST_DARK, [0, 0, 0], 5);
    const spines = [[[0.1, 1], [2.75, 0.95], [4.4, 0.6]], [[0.5, 0.95], [3.4, 1], [1.9, 0.5], [5.1, 0.45]], [[0, 1], [3.3, 0.85], [2.2, 0.7]]][variant];
    for (const [t, len] of spines) {
      const steps = Math.round(len * 26), droop = (k.rnd() - 0.6) * 0.25;
      for (let i = 0; i < steps; i++) {
        const u = i / steps, r = 0.14 + (len - 0.14) * u, w = (1 - u) ** 1.3 * 0.2 + 0.015, side = (k.rnd() - 0.5) * w * 0.7;
        const x = cos(t) * r - sin(t) * side, z = sin(t) * r + cos(t) * side, y = droop * u * u + (k.rnd() - 0.5) * w * 0.35;
        k.box(0.08 + k.rnd() * 0.1, 0.014 + k.rnd() * w * 0.32, 0.02 + k.rnd() * w * 0.7, x, y, z, tones[Math.floor(k.rnd() * 5)], [0, -t + (k.rnd() - 0.5) * 0.3, (k.rnd() - 0.5) * 0.2]);
        if (k.rnd() < 0.3) k.box(0.014, 0.05 + k.rnd() * 0.12 * (1 - u), 0.014, x, y - 0.06, z, tones[1]);
        if (k.rnd() < 0.55) k.light(0.011, x, y + w * 0.2 + 0.01, z, k.rnd() < 0.8 ? EMBER : WARM);
      }
      k.beam([cos(t) * 0.2, 0, sin(t) * 0.2], [cos(t) * len, droop, sin(t) * len], 0.014, RUST_DARK);
    }
    for (let i = 0; i < 16; i++) { const t = k.rnd() * PI * 2, l = 0.28 + k.rnd() * 0.2; k.beam([cos(t) * 0.18, 0, sin(t) * 0.18], [cos(t) * l, (k.rnd() - 0.5) * 0.16, sin(t) * l], 0.016 + k.rnd() * 0.02, tones[i % 5]); }
    for (let i = 0; i < 14; i++) k.box(0.02 + k.rnd() * 0.04, 0.08 + k.rnd() * 0.18, 0.02 + k.rnd() * 0.04, (k.rnd() - 0.5) * 0.34, -0.06, (k.rnd() - 0.5) * 0.34, tones[i % 5]);
  },

  /** INS Jericho: a flat armoured base, three long decks and an island on top. */
  navy(k) {
    const c = ['#8a8780', '#6f6d68', '#55544f', '#a19c90'];
    k.box(1.0, 0.09, 0.3, 0, 0, 0, c[0]); k.box(0.78, 0.07, 0.42, -0.05, 0.03, 0, c[1]); k.box(0.52, 0.08, 0.26, -0.08, 0.09, 0, c[0]); k.box(0.3, 0.06, 0.16, -0.1, 0.15, 0, c[3]);
    k.box(0.85, 0.05, 0.13, 0.42, -0.01, 0.23, c[3]); k.box(0.7, 0.05, 0.1, 0.62, 0.0, -0.24, c[0]); k.box(0.5, 0.05, 0.09, -0.72, 0.03, 0.02, c[1]);
    k.box(0.44, 0.14, 0.24, -0.08, -0.09, 0, c[2]); k.box(0.2, 0.08, 0.14, 0.2, -0.1, 0, c[1]);
    k.box(0.05, 0.12, 0.05, -0.12, 0.22, 0, c[2]); k.box(0.16, 0.04, 0.09, -0.12, 0.29, 0, c[3]); k.box(0.09, 0.03, 0.06, -0.12, 0.325, 0, c[1]);
    for (const [x, z] of [[-0.16, 0], [-0.08, 0.02], [0.1, -0.05]]) { k.drum(0.005, 0.002, 0.16, x, 0.38, z, c[2], [0, 0, 0], 5); k.light(0.012, x, 0.46, z, RED); }
    k.beam([-0.05, -0.15, 0], [-0.05, -0.36, 0], 0.008, c[2]);
    for (let i = 0; i < 110; i++) { const x = (k.rnd() - 0.5) * 0.9, z = (k.rnd() - 0.5) * 0.36, y = Math.abs(x + 0.05) < 0.25 && Math.abs(z) < 0.12 ? 0.135 : 0.065; k.box(0.03 + k.rnd() * 0.08, 0.02, 0.015 + k.rnd() * 0.05, x, y, z, c[i % 4]); }
    for (let i = 0; i < 24; i++) for (const z of [0.297, -0.292]) k.light(0.009, 0.02 + i * 0.034, -0.005, z, i % 4 ? WARM : BLUE);
    for (let i = 0; i < 20; i++) k.light(0.009, -0.45 + i * 0.04, 0.0, 0.212, WARM);
  },

  /** Bases dug into an asteroid, like Grim HEX. */
  asteroid(k) {
    const m = new THREE.Matrix4().makeScale(0.6, 0.4, 0.52);
    const rock = new THREE.SphereGeometry(1, 48, 32), at = rock.attributes.position, p = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i);
      const f = 1 + 0.16 * sin(p.x * 4 + p.y * 3) * cos(p.z * 5 - 1) + 0.08 * sin(p.y * 11 + p.z * 7) * sin(p.x * 9) + 0.035 * sin(p.x * 23 + 2) * sin(p.z * 21) * sin(p.y * 19);
      at.setXYZ(i, p.x * f, p.y * f, p.z * f);
    }
    rock.computeVertexNormals();
    k.put(rock, '#5d5953', m, k.stone);
    for (let i = 0; i < 9; i++) { const a = k.rnd() * PI * 2, r = 0.35 + k.rnd() * 0.2, g = rockShape().clone(); g.userData = {}; k.put(g, '#6b665e', new THREE.Matrix4().compose(new THREE.Vector3(cos(a) * r, (k.rnd() - 0.6) * 0.4, sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(a, a * 2, 0)), new THREE.Vector3().setScalar(0.12 + k.rnd() * 0.14)), k.stone); }
    k.box(0.5, 0.08, 0.34, 0.1, 0.36, 0.1, '#6d6a63'); k.box(0.3, 0.1, 0.2, 0, 0.43, 0.05, '#83796a'); k.box(0.14, 0.03, 0.4, 0.42, 0.33, 0.2, '#58534b');
    for (let i = 0; i < 4; i++) k.drum(0.05, 0.05, 0.4, 0.05, 0.42, -0.02 + i * 0.09, '#7c7468', [0, 0, PI / 2], 12);
    k.drum(0.05, 0.045, 0.34, -0.14, 0.58, 0.02, '#8b8172'); k.drum(0.07, 0.07, 0.04, -0.14, 0.7, 0.02, '#5a4438'); k.drum(0.03, 0.03, 0.26, -0.24, 0.52, 0.1, '#6d6a63');
    for (const [x, z] of [[0.36, 0.3], [0.44, 0.08]]) { k.drum(0.09, 0.09, 0.02, x, 0.38, z, '#4a4641', [0, 0, 0], 20); k.put(new THREE.TorusGeometry(0.075, 0.005, 4, 24), RED, k.at(x, 0.395, z, PI / 2, 0, 0), k.lights); }
    for (let i = 0; i < 40; i++) { const x = -0.15 + k.rnd() * 0.5, z = -0.05 + k.rnd() * 0.32; k.box(0.03 + k.rnd() * 0.05, 0.03 + k.rnd() * 0.05, 0.03 + k.rnd() * 0.05, x, 0.42, z, ['#7c7468', '#5a4438', '#8b8172'][i % 3]); k.light(0.012, x, 0.41 + k.rnd() * 0.06, 0.275, i % 3 ? WARM : EMBER); }
    k.beam([-0.4, 0.2, 0.1], [-0.55, 0.85, 0.05], 0.018, '#4a4641'); k.light(0.02, -0.55, 0.86, 0.05, RED); k.light(0.05, -0.38, 0.26, 0.12, EMBER);
  },

  /** Anything else in deep space: a small relay with its panels. */
  relay(k) {
    k.drum(0.1, 0.1, 0.5, 0, 0, 0, STEEL); k.drum(0.16, 0.1, 0.1, 0, 0.28, 0, PALE); k.drum(0.1, 0.05, 0.12, 0, -0.3, 0, DARK);
    for (const s of [-1, 1]) { k.beam([0, 0.02, 0], [s * 0.4, 0.02, 0], 0.024, DARK); for (let i = 0; i < 3; i++) k.box(0.17, 0.012, 0.34, s * (0.36 + i * 0.2), 0.02, 0, i % 2 ? '#2a4870' : '#34588a', [0.3, 0, 0]); }
    k.drum(0.02, 0.16, 0.07, 0, 0.42, 0, PALE); k.drum(0.008, 0.003, 0.5, 0, 0.62, 0, STEEL, [0, 0, 0], 5);
    k.light(0.022, 0, 0.88, 0, RED); k.lamps(0.104, 0.1, 8, 0.016, WARM); k.lamps(0.104, -0.1, 8, 0.016, BLUE);
  },
};

/** Which model stands for a station, from its name and the system it is in. */
function modelOf(node, system) {
  const name = key(node.name), nick = key(node.alias), v = hash(node.id) % 3;
  if (/everus/.test(name)) return ['harbor'];
  if (/tressler/.test(name)) return ['tressler'];
  if (/baijini/.test(name)) return ['baijini'];
  if (/seraphim|olisar/.test(name)) return ['wheels'];
  if (/greenimperial|grimhex/.test(name + nick)) return ['asteroid'];
  if (/^ins|navy|jericho/.test(name)) return ['navy'];
  const rusty = [[RUST, RUST_DARK, '#8d6a4c'], '#39403c'], cold = [['#5f7488', '#2c3845', '#8fa3b5'], '#3f6f96'];
  if (node.gateway) return system === 'pyro' ? ['harbor', ...rusty] : system === 'nyx' ? ['harbor', ...cold] : ['harbor'];
  if (node.kind !== 'station') return ['relay'];
  if (system === 'pyro') return ['outlaw', v];
  if (system === 'nyx') return /servicestation|peoples/.test(name) ? ['asteroid'] : ['rest', v, ...cold];
  return node.lagrange ? ['rest', { hurl1: 1, crul1: 0, micl1: 2 }[name.slice(0, 5)] ?? v] : ['rest', v];
}

/** Plates of slightly different greys, with seams, over the whole hull. */
function plates(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlate;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlate = position;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlate;').replace('#include <color_fragment>', `#include <color_fragment>
    vec3 cell = vPlate * vec3(23.0, 31.0, 23.0) + 0.37, id = floor(cell), edge = abs(fract(cell) - 0.5);
    float tone = fract(sin(dot(id, vec3(12.99, 78.23, 37.72))) * 43758.55);
    float soft = clamp(1.2 - fwidth(cell.x + cell.y + cell.z) * 1.2, 0.0, 1.0); // none from afar, where it would shimmer
    diffuseColor.rgb *= mix(1.0, (0.72 + 0.5 * tone) * (1.0 - 0.4 * smoothstep(0.45, 0.49, max(edge.x, max(edge.y, edge.z)))), soft);`);
}

const built = new Map();
/** Model of a station, `size` its radius. The shapes are shared by every station of the same family. */
export function stationMesh(node, system, size = 1) {
  const [name, ...options] = modelOf(node, system), id = JSON.stringify([name, options]);
  if (!built.has(id)) {
    const kit = new Kit(hash(id));
    MODELS[name](kit, ...options);
    built.set(id, kit.build());
  }
  const { hull, stone, lights } = built.get(id);
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.15, roughness: 0.6 });
  metal.onBeforeCompile = plates;
  group.add(new THREE.Mesh(hull, metal));
  if (stone) group.add(new THREE.Mesh(stone, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  group.add(new THREE.Mesh(lights, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  group.scale.setScalar(size);
  return group;
}

/** Jump point: a swirling well of light in a thin ring. `time` moves it. */
export function jumpPoint(radius) {
  return new THREE.Mesh(new THREE.CircleGeometry(radius, 64), new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 p; void main() { p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float time; varying vec2 p;
      void main() {
        float r = length(p), a = atan(p.y, p.x), t = time * 0.8;
        float arms = 0.5 + 0.5 * sin(a * 3.0 + 7.0 / (r + 0.22) - t * 2.2);
        float fine = 0.5 + 0.5 * sin(a * 7.0 - 11.0 / (r + 0.3) + t * 3.1);
        float ring = exp(-abs(r - 0.78) * 26.0);
        float well = smoothstep(0.8, 0.3, r) * (0.35 + 0.65 * arms) + 0.8 * exp(-r * 7.0);
        vec3 c = mix(vec3(0.03, 0.2, 0.5), vec3(0.55, 0.9, 1.0), arms * 0.6 + fine * 0.25) * well + vec3(0.6, 0.92, 1.0) * ring * (0.7 + 0.5 * fine);
        c += vec3(0.1, 0.45, 0.8) * exp(-r * 2.4) * 0.5;
        gl_FragColor = vec4(c * smoothstep(1.0, 0.82, r), 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
}
