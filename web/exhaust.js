// Engine exhaust: jets behind each nozzle of a ship, that grow and brighten with its speed. They are
// attached to the part that carries the nozzle, so they turn with the engines that tilt for VTOL.
// Nozzles are found by themselves: every patch of the model's "EngineGlow" material that faces aft
// or down. Display only, drawn here: nothing comes from the game's files.

import * as THREE from './vendor/three.module.js';

const MAX_NOZZLES = 28;
const AFT = new THREE.Vector3(0, 0, -1);
const DOWN = new THREE.Vector3(0, -1, 0);

const VERTEX = `
  uniform float thrust;
  uniform float time;
  uniform float seed;
  varying float vAlong;
  varying float vFacing;
  varying vec2 vRing;
  void main() {
    // A tube along +Z, from the nozzle (0) to the tip (1): it swells a little, then closes.
    float t = position.z;
    float swell = 1.0 + 0.22 * thrust * sin(min(t * 4.0, 1.0) * 3.1416);
    float radius = swell * pow(max(1.0 - t, 0.0), 0.55);
    float flutter = 1.0 + 0.05 * sin(time * 31.0 + seed + t * 17.0) * t;
    vec4 view = modelViewMatrix * vec4(position.xy * radius * flutter, t, 1.0);
    vec3 n = normalize(normalMatrix * vec3(position.xy, 0.15));
    vFacing = abs(dot(n, normalize(-view.xyz)));
    vAlong = t;
    vRing = position.xy;
    gl_Position = projectionMatrix * view;
  }`;

const FRAGMENT = `
  uniform vec3 color;
  uniform float thrust;
  uniform float time;
  uniform float seed;
  uniform float core;
  varying float vAlong;
  varying float vFacing;
  varying vec2 vRing;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
  }
  void main() {
    // Soft edges: a tube is brightest where it faces the eye.
    float body = pow(vFacing, mix(2.2, 1.2, core));
    float fade = pow(1.0 - vAlong, mix(1.7, 1.1, core));
    float flow = noise(vec2(vRing.x * 2.0 + vRing.y * 1.3 + seed, vAlong * 7.0 - time * (4.0 + 8.0 * thrust)));
    // Shock diamonds in the core, once there is some thrust.
    float shocks = 1.0 + core * thrust * 0.7 * cos(vAlong * 34.0 - 0.6) * (1.0 - vAlong);
    float a = body * fade * shocks * mix(0.55 + 0.75 * flow, 1.0, core * 0.6);
    a *= mix(0.55, 0.95, core) * smoothstep(0.0, 0.12, thrust) * (0.6 + 0.65 * thrust);
    vec3 tint = mix(color, vec3(1.0), core * (0.75 - 0.5 * vAlong));
    gl_FragColor = vec4(tint, clamp(a, 0.0, 1.0));
    #include <colorspace_fragment>
  }`;

const HALO = `
  uniform vec3 color;
  uniform float thrust;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = pow(max(1.0 - d, 0.0), 2.4) * thrust * 0.75;
    gl_FragColor = vec4(mix(color, vec3(1.0), pow(max(1.0 - d, 0.0), 5.0)), a);
    #include <colorspace_fragment>
  }`;
// Always faces the camera, with the size of its parent.
const HALO_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 view = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 size = vec2(length(modelViewMatrix[0].xyz), length(modelViewMatrix[1].xyz));
    view.xy += position.xy * size;
    gl_Position = projectionMatrix * view;
  }`;

let tube = null;
let plane = null;
/** Shapes shared by every ship: never disposed. */
function shapes() {
  if (tube) return;
  tube = new THREE.CylinderGeometry(1, 1, 1, 20, 14, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  plane = new THREE.PlaneGeometry(2, 2);
}

/** The thrust to show, 0..1.3, from a vehicle of the snapshot; `gain`: how fast its speed rises, m/s². */
export function thrustOf(vehicle, gain = 0) {
  const power = vehicle?.power;
  if (!vehicle || !power?.engines || power.powerplants === false) return 0;
  if (vehicle.quantum?.state === 'traveling') return 1.3;
  const { speed = 0, boostEngaged } = vehicle.instruments ?? {};
  // Idle, then up with speed: half of it at about 125 m/s, nearly all past 600.
  let thrust = 0.1 + 0.8 * (1 - Math.exp(-Math.max(0, speed) / 180));
  if (vehicle.vtol === 'deployed' || vehicle.vtol === 'deploying') thrust = Math.max(thrust, vehicle.landed ? 0.2 : 0.5);
  thrust += 0.25 * Math.min(1, Math.max(-0.6, gain / 25)); // accelerating flares, braking eases off
  if (boostEngaged) thrust += 0.35;
  return Math.min(1.3, Math.max(0.08, thrust));
}

/** The jets of one ship. */
export class Exhaust {
  /** color: THREE.Color of the engines. */
  constructor(color) {
    shapes();
    this.jets = [];
    this.color = color.clone();
    const peak = Math.max(color.r, color.g, color.b, 1e-3);
    this.color.multiplyScalar(1 / peak);
  }

  /**
   * Adds a jet to `parent`. position and direction are in `space` (an ancestor); rx, ry: half sizes
   * of the nozzle. `lift`: only fires in VTOL.
   */
  add(parent, space, { position, direction, rx, ry, lift = false }) {
    const seed = this.jets.length * 2.399;
    const uniforms = { color: { value: this.color }, thrust: { value: 0 }, time: { value: 0 }, seed: { value: seed } };
    const material = (core) => new THREE.ShaderMaterial({
      uniforms: { ...uniforms, core: { value: core } }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const group = new THREE.Group();
    const outer = new THREE.Mesh(tube, material(0));
    const core = new THREE.Mesh(tube, material(1));
    const halo = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      uniforms, vertexShader: HALO_VERTEX, fragmentShader: HALO,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    for (const mesh of [outer, core, halo]) {
      mesh.frustumCulled = false;
      mesh.userData.effect = true; // not part of the hull
      mesh.renderOrder = 5; // under the shield bubble
      group.add(mesh);
    }
    // Placed in the ship's space, then given to the part, so it follows it.
    const up = Math.abs(direction.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const x = new THREE.Vector3().crossVectors(up, direction).normalize();
    const y = new THREE.Vector3().crossVectors(direction, x);
    const world = new THREE.Matrix4().makeBasis(x, y, direction).setPosition(position).premultiply(space.matrixWorld);
    new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(world).decompose(group.position, group.quaternion, group.scale);
    parent.add(group);
    const size = Math.max(0.3, Math.sqrt(rx * ry)); // small nozzles still show from afar
    halo.position.z = size * 0.15;
    this.jets.push({ group, outer, core, halo, uniforms, rx, ry, size, lift });
  }

  /** thrust: 0..1.3; lift: 0..1, how far the ship is in VTOL. */
  animate(thrust, lift, time) {
    for (const jet of this.jets) {
      const power = jet.lift ? thrust * lift : thrust;
      jet.group.visible = power > 0.02;
      if (!jet.group.visible) continue;
      const flicker = 1 + 0.05 * Math.sin(time * 23 + jet.uniforms.seed.value) + 0.03 * Math.sin(time * 57 + jet.uniforms.seed.value * 3);
      const length = Math.min(13, jet.size * (0.8 + 17 * Math.pow(power, 1.15))) * flicker;
      jet.uniforms.thrust.value = power;
      jet.uniforms.time.value = time;
      jet.outer.scale.set(jet.rx * 1.05, jet.ry * 1.05, length);
      jet.core.scale.set(jet.rx * 0.55, jet.ry * 0.55, length * 0.62);
      const halo = 1.5 + 1.1 * power;
      jet.halo.scale.set(jet.rx * halo, jet.ry * halo, 1);
    }
  }

  dispose() {
    for (const { group, outer, core, halo } of this.jets) {
      group.removeFromParent();
      for (const mesh of [outer, core, halo]) mesh.material.dispose();
    }
    this.jets = [];
  }
}

/**
 * The nozzles of a model: patches of glowing material that face aft (−Z in `space`), or down under
 * the hull. Gives [{parent, position, direction, rx, ry, lift}], the biggest first.
 */
export function findNozzles(meshes, space) {
  const toSpace = new THREE.Matrix4().copy(space.matrixWorld).invert();
  const patches = meshes.flatMap((mesh) =>
    patchesOf(mesh.geometry, new THREE.Matrix4().multiplyMatrices(toSpace, mesh.matrixWorld)).map((p) => ({ ...p, parent: mesh.parent })));
  const rear = Math.min(...patches.map((p) => p.box.min.z));
  const belly = new THREE.Box3().setFromObject(space).applyMatrix4(toSpace).min.y;
  const found = [];
  for (const parent of new Set(patches.map((p) => p.parent))) {
    const own = patches.filter((p) => p.parent === parent);
    const aft = merge(own.filter((p) => facesAft(p, rear)).map((p) => p.box), 'y');
    const down = merge(own.filter((p) => facesDown(p, belly)).map((p) => p.box), 'z');
    for (const box of aft) found.push(...nozzles(box, AFT).map((n) => ({ ...n, parent })));
    for (const box of down) found.push(...nozzles(box, DOWN).map((n) => ({ ...n, parent, lift: true })));
  }
  const biggest = Math.max(0, ...found.filter((n) => !n.lift).map((n) => n.rx * n.ry));
  return found
    .filter((n) => n.rx * n.ry > biggest * 0.04 && Math.min(n.rx, n.ry) > 0.04)
    .sort((a, b) => b.rx * b.ry - a.rx * a.ry)
    .slice(0, MAX_NOZZLES);
}

/** The pieces of a geometry whose triangles touch, in `matrix` space: box, and share of the area facing each way. */
function patchesOf(geometry, matrix) {
  const { index, attributes: { position } } = geometry;
  const flip = matrix.determinant() < 0 ? -1 : 1; // mirrored parts are inside out
  const points = [];
  const welded = new Map();
  const ids = [];
  for (let i = 0; i < position.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(matrix);
    const key = `${Math.round(p.x * 200)},${Math.round(p.y * 200)},${Math.round(p.z * 200)}`;
    if (!welded.has(key)) { welded.set(key, points.length); points.push(p); }
    ids.push(welded.get(key));
  }
  const root = points.map((_, i) => i);
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  const triangles = [];
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const t = [0, 1, 2].map((k) => ids[index ? index.getX(i + k) : i + k]);
    triangles.push(t);
    root[find(t[1])] = find(t[0]);
    root[find(t[2])] = find(t[0]);
  }
  const patches = new Map();
  const n = new THREE.Vector3();
  const edge = new THREE.Vector3();
  for (const t of triangles) {
    const key = find(t[0]);
    if (!patches.has(key)) patches.set(key, { box: new THREE.Box3(), area: 0, side: 0, up: 0, down: 0, aft: 0 });
    const patch = patches.get(key);
    const [a, b, c] = t.map((i) => points[i]);
    n.subVectors(b, a).cross(edge.subVectors(c, a)).multiplyScalar(flip);
    patch.area += n.length();
    patch.side += Math.abs(n.x) / 2;
    patch.up += Math.max(0, n.y);
    patch.down += Math.max(0, -n.y);
    patch.aft += Math.max(0, -n.z);
    patch.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
  }
  return [...patches.values()];
}

/** Whether a patch is a nozzle seen from behind: mostly turned aft, or a long slit at the very back. */
function facesAft({ box, area, side, up, down, aft }, rear) {
  if (aft >= area * 0.24 && aft >= Math.max(side, (up + down) / 2) * 0.8) return true;
  return box.max.x - box.min.x > 8 * (box.max.y - box.min.y) && aft > area * 0.1 && box.min.z < rear + 1.5;
}

/** Whether a patch is a lift thruster: flat, turned down, under the hull. */
function facesDown({ box, area, side, down, aft }, belly) {
  return down >= area * 0.3 && down > Math.max(side, aft) * 2 && box.max.y < belly * 0.3;
}

/** One box per group of patches that overlap seen along the jet (rings, vanes), or that stack up as slits. */
function merge(list, v) {
  const boxes = list.map((box) => box.clone());
  const depth = v === 'y' ? 'z' : 'y';
  const size = (box, axis) => box.max[axis] - box.min[axis];
  const gap = (a, b, axis) => Math.max(a.min[axis], b.min[axis]) - Math.min(a.max[axis], b.max[axis]);
  const slit = (box) => size(box, 'x') > 4 * size(box, v);
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = boxes.length - 1; j > i; j--) {
        const [a, b] = [boxes[i], boxes[j]];
        const stack = slit(a) || slit(b) ? 0.4 * Math.min(size(a, 'x'), size(b, 'x')) : 0;
        if (gap(a, b, 'x') < 0 && gap(a, b, v) < stack && gap(a, b, depth) < 2) {
          a.union(b);
          boxes.splice(j, 1);
          changed = true;
        }
      }
    }
  }
  return boxes;
}

/** The jets of an opening: several side by side when it is wide. */
function nozzles(box, direction) {
  const c = box.getCenter(new THREE.Vector3());
  const s = box.getSize(new THREE.Vector3());
  const height = direction === AFT ? s.y : s.z;
  const count = Math.min(5, Math.max(1, Math.round(s.x / Math.max(height, 0.1) / 1.6)));
  return Array.from({ length: count }, (_, i) => {
    const x = box.min.x + (s.x * (i + 0.5)) / count;
    return {
      position: direction === AFT ? new THREE.Vector3(x, c.y, box.min.z) : new THREE.Vector3(x, box.min.y, c.z),
      direction, rx: s.x / count / 2, ry: height / 2,
    };
  });
}
