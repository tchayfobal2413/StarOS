// The ship's energy shield: a skin of hexagonal cells that follows the shape of the hull.
//
// Nearly invisible at rest (a rim, a slow sweep), it lights up where it is hit, loses cells where it
// is weak, and builds up from nose to tail when it comes on. An original effect, driven by telemetry.

import * as THREE from './vendor/three.module.js';

const { PI, abs, min, max, sqrt, sin, cos } = Math;

/** How finely the skin is cut: 10 × DETAIL² cells. */
const DETAIL = 20;
/** Roundness of the skin: higher follows the hull more closely. */
const POWER = 18;
const HITS = 5;

/** Evenly spread directions. */
const DIRECTIONS = Array.from({ length: 420 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 420, r = sqrt(1 - y * y), a = i * PI * (3 - sqrt(5));
  return new THREE.Vector3(cos(a) * r, y, sin(a) * r);
});

/** The outermost points of an object, in the space of `root`: enough to know its outline from any side. */
export function outline(object, root) {
  const COLS = 64, ROWS = 32, far = new Float32Array(COLS * ROWS), best = new Array(COLS * ROWS);
  const into = new THREE.Matrix4(), copy = new THREE.Matrix4(), v = new THREE.Vector3();
  root.updateWorldMatrix(true, true);
  const back = new THREE.Matrix4().copy(root.matrixWorld).invert();
  object.traverse((o) => {
    const at = o.isMesh && !o.userData.effect && o.geometry.attributes.position;
    if (!at) return;
    // A repeated part (the links of a track) is where its copies are.
    const copies = o.isInstancedMesh ? o.count : 1, step = max(1, Math.floor((at.count * copies) / 40000));
    for (let i = 0; i < at.count * copies; i += step) {
      if (i < step || i % at.count < step) {
        into.multiplyMatrices(back, o.matrixWorld);
        if (o.isInstancedMesh) { o.getMatrixAt(Math.floor(i / at.count), copy); into.multiply(copy); }
      }
      v.fromBufferAttribute(at, i % at.count).applyMatrix4(into);
      const r = v.length();
      if (r < 1e-3) continue;
      const k = min(ROWS - 1, Math.floor((Math.acos(v.y / r) / PI) * ROWS)) * COLS + min(COLS - 1, Math.floor((Math.atan2(v.z, v.x) / (2 * PI) + 0.5) * COLS));
      if (r > far[k]) { far[k] = r; best[k] = v.clone(); }
    }
  });
  return best.filter(Boolean);
}

/** A smooth skin round these points: radius and normal in a given direction. */
function skin(points) {
  const reach = DIRECTIONS.map((n) => points.reduce((m, p) => max(m, p.dot(n)), 0));
  const least = max(...reach) * 0.2;
  const walls = reach.map((h) => max(h, least));
  const even = DIRECTIONS.length / (2 * (POWER + 1));
  const normal = new THREE.Vector3();
  const radius = (d) => {
    let sum = 0;
    normal.set(0, 0, 0);
    for (let i = 0; i < walls.length; i++) {
      const c = d.dot(DIRECTIONS[i]) / walls[i];
      if (c <= 0) continue;
      const w = c ** (POWER - 1);
      sum += w * c;
      normal.addScaledVector(DIRECTIONS[i], w / walls[i]);
    }
    normal.normalize();
    return (sum / even) ** (-1 / POWER);
  };
  // Nothing sticks out, and a little air between the two.
  const d = new THREE.Vector3();
  const grow = points.reduce((m, p) => max(m, p.length() / radius(d.copy(p).normalize())), 0.6) * 1.05;
  return (dir) => ({ r: radius(dir) * grow, normal });
}

const VERTEX = `
  attribute vec3 corner, seeds, landed, landedNormal;
  varying vec3 vCorner, vNormal2, vView, vDir;
  flat varying vec3 vSeeds;
  uniform float swell, gear;
  void main() {
    vCorner = corner; vSeeds = seeds; vDir = normalize(position);
    vec4 at = modelViewMatrix * vec4(mix(position, landed, gear) * swell, 1.0);
    vNormal2 = normalMatrix * mix(normal, landedNormal, gear); vView = -at.xyz;
    gl_Position = projectionMatrix * at;
  }`;

const FRAGMENT = `
  uniform float time, on, rising, power;
  uniform vec4 faces;            // front, right, back, left
  uniform vec4 hits[${HITS}];    // direction, seconds since
  uniform float force[${HITS}];
  varying vec3 vCorner, vNormal2, vView, vDir;
  flat varying vec3 vSeeds;

  float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  /** Blue when strong, amber when it weakens, red when it gives way. */
  vec3 tint(float v) {
    return v > 0.55 ? mix(vec3(0.35, 0.72, 0.85), vec3(0.10, 0.52, 1.0), (v - 0.55) / 0.45)
      : v > 0.3 ? mix(vec3(1.0, 0.5, 0.08), vec3(0.35, 0.72, 0.85), (v - 0.3) / 0.25) : mix(vec3(1.0, 0.07, 0.05), vec3(1.0, 0.5, 0.08), v / 0.3);
  }
  void main() {
    // The cell: the nearest corner of the triangle; its edge: where two corners are as near.
    vec3 c = vCorner;
    float high = max(c.x, max(c.y, c.z)), low = min(c.x, min(c.y, c.z)), second = 1.0 - high - low;
    float seed = high == c.x ? vSeeds.x : high == c.y ? vSeeds.y : vSeeds.z;
    float gap = high - second, px = fwidth(gap);
    float edge = 1.0 - smoothstep(0.02, 0.035 + px * 1.5, gap);
    float inner = 1.0 - smoothstep(0.0, 0.42, gap);
    float crisp = 1.0 - smoothstep(0.25, 0.7, px);   // far cells melt into a glow

    // Health there: the four faces blend into each other.
    vec2 flat2 = normalize(vDir.xz + 1e-4);
    vec4 near = pow(max(vec4(flat2.y, flat2.x, -flat2.y, -flat2.x), 0.0), vec4(3.0));
    float health = dot(near, faces) / dot(near, vec4(1.0));

    // It builds up from the nose.
    float along = 0.5 - 0.5 * vDir.z, front = on * 1.35 - along - seed * 0.16;
    float built = smoothstep(0.0, 0.05, front), birth = built * (1.0 - smoothstep(0.03, 0.2, front)) * (1.0 - smoothstep(0.96, 1.0, on));

    // A weak side loses cells, the others flicker.
    float weak = 1.0 - smoothstep(0.15, 0.7, health);
    float alive = smoothstep(-0.04, 0.06, health * 1.25 - seed * 0.8 * weak - 0.02);
    alive *= 1.0 - weak * 0.5 * step(0.72, fract(seed * 7.0 + floor(time * (5.0 + seed * 6.0)) * 0.37));

    float facing = abs(dot(normalize(vNormal2), normalize(vView)));
    float rim = pow(1.0 - facing, 3.2), halo = pow(1.0 - facing, 1.4);
    float mist = noise(vDir * 5.0 + vec3(0.0, time * 0.12, time * 0.3)), veins = pow(1.0 - abs(mist * 2.0 - 1.0), 7.0);
    float twinkle = smoothstep(0.93, 1.0, sin(time * (0.5 + seed) + seed * 40.0));

    // A band of light runs along it, faster while it charges.
    float run = fract(time * mix(0.11, 0.42, rising)) * 1.5 - 0.25;
    float band = exp(-pow((along - run) * 13.0, 2.0)) * mix(0.55, 1.0, rising);

    float glow = rim * (0.55 + 0.45 * mist) + halo * veins * 0.16;
    float lines = edge * crisp * (0.05 + 0.34 * halo * (0.4 + mist) + 0.6 * band + 0.3 * weak);
    float fill = inner * (0.01 + 0.06 * halo + 0.1 * band + 0.05 * weak) + twinkle * inner * 0.12;
    vec3 color = tint(health) * (glow + lines + fill) * alive;

    // Hits: the cells flash, and a wave leaves the point.
    for (int i = 0; i < ${HITS}; i++) {
      float t = hits[i].w;
      if (t > 2.2) continue;
      float d = acos(clamp(dot(vDir, hits[i].xyz), -1.0, 1.0)), fade = exp(-t * 2.1) * force[i];
      float ring = exp(-pow((d - t * 0.95) * 12.0, 2.0)), core = exp(-d * d * 26.0) * exp(-t * 3.0);
      float cells = 0.12 + 0.8 * edge + 0.35 * step(0.55, fract(seed * 13.0 + t));
      color += (mix(tint(health), vec3(1.0), 0.35) * ring * cells * 1.0 + vec3(0.85, 0.95, 1.0) * core * (0.45 + edge) * force[i]) * fade;
    }
    color += vec3(0.45, 0.8, 1.0) * birth * (0.35 + 1.3 * edge + 0.5 * inner);
    if (!gl_FrontFacing) color *= 0.35;
    color *= built * power;
    gl_FragColor = vec4(color, min(1.0, max(color.r, max(color.g, color.b)))); // light added to the picture, whatever is behind it
  }`;

/** Shared cut of the sphere: directions, corners of each triangle and a random number per cell. */
let cut = null;
function cells() {
  if (cut) return cut;
  const ball = new THREE.IcosahedronGeometry(1, DETAIL - 1), at = ball.attributes.position, n = at.count;
  const dirs = [], corner = new Float32Array(n * 3), seeds = new Float32Array(n * 3), known = new Map();
  for (let i = 0; i < n; i++) dirs.push(new THREE.Vector3().fromBufferAttribute(at, i).normalize());
  const seed = (d) => {
    const key = `${Math.round(d.x * 500)},${Math.round(d.y * 500)},${Math.round(d.z * 500)}`;
    if (!known.has(key)) known.set(key, Math.random());
    return known.get(key);
  };
  for (let i = 0; i < n; i += 3) {
    const three = [seed(dirs[i]), seed(dirs[i + 1]), seed(dirs[i + 2])];
    for (let k = 0; k < 3; k++) { corner[(i + k) * 3 + k] = 1; seeds.set(three, (i + k) * 3); }
  }
  ball.dispose();
  return (cut = { dirs, corner, seeds });
}

/** Middle of each face, by azimuth from +Z (front) toward +X (right). */
const FACES = [['front', 0], ['right', PI / 2], ['back', PI], ['left', -PI / 2]];

export class Shield {
  constructor() {
    const { corner, seeds } = cells();
    this.geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'landed', 'landedNormal']) this.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(corner.length), 3));
    this.geometry.setAttribute('corner', new THREE.BufferAttribute(corner, 3));
    this.geometry.setAttribute('seeds', new THREE.BufferAttribute(seeds, 3));
    this.uniforms = {
      time: { value: 0 }, on: { value: 0 }, rising: { value: 0 }, power: { value: 1 }, swell: { value: 1 }, gear: { value: 0 },
      faces: { value: new THREE.Vector4(1, 1, 1, 1) },
      hits: { value: Array.from({ length: HITS }, () => new THREE.Vector4(0, 0, 1, 99)) },
      force: { value: new Array(HITS).fill(0) },
    };
    this.mesh = new THREE.Mesh(this.geometry, new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, premultipliedAlpha: true,
    }));
    this.mesh.renderOrder = 10;
    this.mesh.frustumCulled = false;
    this.mesh.userData.effect = true;
    this.mesh.visible = false;
    this.want = { on: false, faces: null };
    this.next = 0;
    this.charging = 0;
    this.last = null;
  }

  /** Wraps the skin round the ship in flight, and as it stands on its gear (some fold their wings). */
  fit(flying, landed) {
    this.wrap(flying, 'position', 'normal');
    this.wrap(landed, 'landed', 'landedNormal');
  }

  wrap(points, place, side) {
    const wrap = skin(points), { dirs } = cells(), at = this.geometry.attributes[place], normals = this.geometry.attributes[side];
    const done = new Map(); // corners are shared by several triangles
    dirs.forEach((d, i) => {
      const key = `${d.x.toFixed(4)},${d.y.toFixed(4)},${d.z.toFixed(4)}`;
      let one = done.get(key);
      if (!one) { const { r, normal } = wrap(d); done.set(key, (one = [d.x * r, d.y * r, d.z * r, normal.x, normal.y, normal.z])); }
      at.setXYZ(i, one[0], one[1], one[2]);
      normals.setXYZ(i, one[3], one[4], one[5]);
    });
    at.needsUpdate = normals.needsUpdate = true;
  }

  /** `value(face)`: health 0…1 of 'front', 'right', 'back' and 'left'. */
  set(on, value) {
    const was = this.want;
    if (!on) { this.want = { on, faces: null }; return; }
    const faces = FACES.map(([name]) => max(0, min(1, value(name) ?? 1)));
    if (was.faces) {
      // One hit for faces that share a value (bubble, front/back).
      const lost = faces.map((v, i) => was.faces[i] - v), worst = max(...lost);
      if (worst > 0.004) {
        const struck = lost.map((v, i) => [v, i]).filter(([v]) => v > worst * 0.6);
        this.hit(FACES[struck[Math.floor(Math.random() * struck.length)][1]][1], worst);
      }
      if (faces.some((v, i) => v > was.faces[i] + 1e-4)) this.charging = 1.2;
    }
    this.want = { on, faces };
  }

  /** Something struck the shield around this azimuth, taking `loss` of its strength. */
  hit(azimuth, loss) {
    const a = azimuth + (Math.random() - 0.5) * 1.1, y = Math.random() * 0.8 - 0.25, r = sqrt(1 - y * y), i = this.next++ % HITS;
    this.uniforms.hits.value[i].set(sin(a) * r, y, cos(a) * r, 0);
    this.uniforms.force.value[i] = min(1.5, 0.55 + loss * 9);
  }

  /** gear: 0…1; quiet: fainter, to show what is behind it. */
  animate(seconds, still, gear, quiet) {
    const dt = min(0.1, seconds - (this.last ?? seconds)), u = this.uniforms;
    this.last = seconds;
    const want = this.want.on ? 1 : 0;
    u.on.value = still ? want : want > u.on.value ? min(1, u.on.value + dt / 1.7) : max(0, u.on.value - dt / 0.9);
    this.mesh.visible = u.on.value > 0;
    if (!this.mesh.visible) return;
    u.gear.value = gear;
    u.power.value += ((quiet ? 0.3 : 1) - u.power.value) * min(1, dt * 3);
    if (!still) u.time.value += dt;
    if (this.want.faces) {
      const now = u.faces.value.toArray(), k = 1 - Math.exp(-dt * 5);
      u.faces.value.fromArray(now.map((v, i) => v + (this.want.faces[i] - v) * k));
    }
    this.charging = max(0, this.charging - dt);
    u.rising.value = this.charging > 0 ? 1 : 0;
    for (const h of u.hits.value) h.w = min(99, h.w + dt);
    u.swell.value = 1 + (still ? 0 : 0.004 * sin(u.time.value * 1.3)) - 0.05 * (1 - u.on.value);
  }

  dispose() { this.geometry.dispose(); this.mesh.material.dispose(); }
}
