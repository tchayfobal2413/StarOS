// What threatens the player around them, played by the 3D soldier instead of written in a banner: unbreathable air,
// cold, heat, radiation, a crime stat. Two halves: Alarms says which gesture plays now (character-pose.js draws it),
// Surroundings draws what is in the air and the lights.

import * as THREE from './vendor/three.module.js';

const { clamp, damp, smoothstep } = THREE.MathUtils;

/** Outside temperature a suit is comfortable in, °C. */
export const TOO_COLD = -30, TOO_HOT = 60;
/** Share of the oxygen left. */
export const LOW_OXYGEN = 0.25;
/** Radiation worth a warning, REM/s. */
export const TOO_MANY_RAYS = 1;

/** Dangers around the player, 0…1 each. */
export function dangers(pilot, seated = false) {
  const oxygen = pilot?.oxygen?.max > 0 ? pilot.oxygen.current / pilot.oxygen.max : 1;
  const outside = pilot?.externalTemperature ?? 20, rays = pilot?.radiationRate ?? 0, crime = pilot?.crimeStat ?? 0;
  return {
    gasp: oxygen < LOW_OXYGEN ? 1 : 0,
    air: pilot && !pilot.breathableAtmosphere && !seated ? 1 : 0,
    frost: outside < TOO_COLD ? clamp(0.5 + (TOO_COLD - outside) / 140, 0, 1) : 0,
    heat: outside > TOO_HOT ? clamp(0.5 + (outside - TOO_HOT) / 140, 0, 1) : 0,
    rays: rays > TOO_MANY_RAYS ? clamp(0.5 + rays / 20, 0, 1) : 0,
    wanted: crime > 0 ? clamp(0.5 + crime / 10, 0, 1) : 0,
  };
}

/** Gestures: seconds each lasts, and when it is wanted. The most urgent first. */
const ACTS = {
  choke: [6, (d, helmet) => d.gasp > 0 || (d.air > 0 && !helmet)],
  shield: [5, (d) => d.rays > 0],
  seal: [4.2, (d, helmet) => d.air > 0 && helmet],
  hug: [6.5, (d) => d.frost > 0],
  fan: [6, (d) => d.heat > 0],
  watch: [6, (d) => d.wanted > 0],
};
/** Rest between two gestures. */
const REST = 3;

/** Plays the gestures of the present dangers one after the other. */
export class Alarms {
  constructor() {
    this.weights = Object.fromEntries(Object.keys(ACTS).map((k) => [k, 0]));
    this.name = null;
    this.time = 0;
    this.last = null;
    this.rest = 0.6;
  }

  /** `free`: nothing more pressing holds the soldier (wounds, a gesture asked by the player). */
  step(danger, helmet, free, dt) {
    const names = Object.keys(ACTS), wanted = names.filter((k) => ACTS[k][1](danger, helmet));
    this.time += dt;
    if (this.name && (!free || !wanted.includes(this.name) || this.time > ACTS[this.name][0])) {
      this.last = this.name;
      this.name = null;
      this.rest = free ? REST : 1;
    }
    if (!this.name) this.rest -= dt;
    if (!this.name && free && wanted.length && (this.rest <= 0 || !wanted.includes(this.last))) {
      this.name = wanted[(wanted.indexOf(this.last) + 1) % wanted.length];
      this.time = 0;
    }
    for (const k of names) this.weights[k] = damp(this.weights[k], k === this.name ? 1 : 0, 4.5, dt);
  }
}

/** Specks in the air round the soldier, moved by the graphics card. `move` sets p (metres), a (opacity) and s (size). */
export function specks(count, color, blending, move) {
  const seeds = new Float32Array(count * 4).map(() => Math.random());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending,
    uniforms: { t: { value: 0 }, power: { value: 0 }, px: { value: 800 }, color: { value: new THREE.Color(color) } },
    vertexShader: `attribute vec4 seed; uniform float t, power, px; varying float vA;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        vec3 p; float a, s; ${move}
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        vA = a * power * step(seed.w, power * 1.2);
        gl_Position = projectionMatrix * v; gl_PointSize = s * px * projectionMatrix[1][1] * 0.5 / -v.z;
      }`,
    fragmentShader: `uniform vec3 color; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(color, vA * smoothstep(1.0, 0.1, d)); }`,
  }));
  points.frustumCulled = false;
  points.visible = false;
  return points;
}

export class Surroundings {
  constructor(scene) {
    const add = THREE.AdditiveBlending, normal = THREE.NormalBlending;
    this.clouds = {
      frost: specks(320, 0xe6f3ff, normal, `
        float f = fract(seed.y - t * (0.05 + 0.05 * seed.w));
        p = vec3((fract(seed.x + t * 0.05) - 0.5) * 2.6 + sin(t + seed.w * 20.0) * 0.05, f * 2.2, (seed.z - 0.5) * 2.2);
        a = 0.85 * smoothstep(0.0, 0.1, f) * smoothstep(1.0, 0.85, f); s = 0.012 + 0.016 * seed.x;`),
      heat: specks(260, 0xffa04a, add, `
        float f = fract(seed.y + t * (0.1 + 0.16 * seed.w));
        p = vec3((seed.x - 0.5) * 1.7 + sin(t * 1.4 + seed.w * 30.0 + f * 5.0) * 0.07, f * 2.1, (seed.z - 0.5) * 1.6);
        a = smoothstep(0.0, 0.06, f) * (1.0 - f) * (0.65 + 0.35 * sin(t * 9.0 + seed.x * 40.0)); s = 0.014 + 0.018 * seed.z;`),
      rays: specks(170, 0xc8ff4a, add, `
        float k = t * (0.9 + seed.w) + seed.x * 9.0, n = floor(k), f = fract(k);
        p = vec3((hash(n + seed.x * 91.0) - 0.5) * 1.9 - f * 0.22, hash(n + seed.y * 73.0) * 2.0 + 0.05, (hash(n + seed.z * 57.0) - 0.4) * 1.7);
        a = smoothstep(0.0, 0.05, f) * smoothstep(0.55, 0.1, f); s = 0.012 + 0.02 * seed.z;`),
      air: specks(46, 0xa9a47c, normal, `
        float f = fract(seed.y + t * 0.025), w = seed.x * 6.283 + t * 0.09;
        p = vec3(cos(w) * (0.45 + 0.35 * seed.z), f * 1.7, sin(w) * (0.4 + 0.3 * seed.z));
        a = 0.13 * smoothstep(0.0, 0.25, f) * smoothstep(1.0, 0.5, f); s = 0.45 + 0.5 * seed.z;`),
    };
    this.now = Object.fromEntries(Object.keys(dangers(null)).map((k) => [k, 0]));
    const light = (color, x, y, z) => { const l = new THREE.PointLight(color, 0, 4, 1.3); l.position.set(x, y, z); return l; };
    this.glow = light(0xff6a20, 0.1, 0.25, 0.95);
    this.rays = light(0xb6ff3a, 0.95, 1.6, 0.85);
    this.red = light(0xff1c1c, -1.1, 1.75, 0.55);
    this.blue = light(0x2a5cff, 1.1, 1.75, 0.55);
    // The seal of the helmet, checked from the collar up.
    this.seal = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.0045, 8, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x62e6ff, transparent: true, opacity: 0, blending: add, depthWrite: false }));
    this.breath = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: 0xdcecf8, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(...Object.values(this.clouds), this.glow, this.rays, this.red, this.blue, this.seal, this.breath);
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** After the pose. `height`: of the drawing, in pixels. */
  update(pose, danger, t, dt, height) {
    const n = this.now, act = pose.alarms;
    for (const k of Object.keys(n)) n[k] = damp(n[k], danger[k], 1.5, dt);
    for (const [k, cloud] of Object.entries(this.clouds)) {
      cloud.visible = n[k] > 0.01;
      const u = cloud.material.uniforms;
      u.power.value = n[k]; u.px.value = height; u.t.value = this.calm ? t * 0.25 : t;
    }
    this.glow.intensity = n.heat * (4.6 + (this.calm ? 0 : 0.5 * Math.sin(t * 7) + 0.3 * Math.sin(t * 17)));
    this.rays.intensity = n.rays * (this.calm ? 1 : 0.7 + 0.8 * Math.max(0, Math.sin(t * 5)) ** 3);
    // Turning lights of the police, red then blue, slow enough not to flash.
    const turn = (p) => (this.calm ? 0.5 : Math.max(0, Math.sin(t * 4.2 + p)) ** 2);
    this.red.intensity = n.wanted * 5 * turn(0);
    this.blue.intensity = n.wanted * 7 * turn(Math.PI);

    const scan = act.weights.seal * (pose.bare ? 0 : 1);
    this.seal.visible = scan > 0.02;
    if (this.seal.visible) {
      const up = 0.5 - 0.5 * Math.cos(clamp((act.time - 0.8) / 2.6, 0, 1) * Math.PI * 2);
      pose.helmet.getWorldQuaternion(this.seal.quaternion);
      this.seal.position.set(0, -0.13 + up * 0.22, 0).applyQuaternion(this.seal.quaternion).add(pose.helmet.getWorldPosition(new THREE.Vector3()));
      this.seal.scale.setScalar(1 - 0.22 * up * up);
      this.seal.material.opacity = scan * 0.95;
    }
    // Breath in the cold, in front of the mouth or the breather of the helmet.
    const c = pose.breath % 1, out = smoothstep(c, 0.42, 0.55) * (1 - smoothstep(c, 0.7, 1));
    const frost = Math.max(n.frost, 0) * (1 - pose.now.down * 0.5);
    this.breath.visible = frost * out > 0.01;
    this.breath.position.copy(pose.on('Head', 0.01, 1.655 - (c - 0.42) * 0.05, 0.25 + (c - 0.42) * 0.28));
    this.breath.scale.setScalar(0.08 + (c - 0.42) * 0.42);
    this.breath.material.opacity = frost * out * 0.5;
  }
}

function puff() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, 'rgba(255,255,255,0.8)'); f.addColorStop(0.5, 'rgba(255,255,255,0.3)'); f.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
