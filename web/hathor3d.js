// The Hathor site in 3D: camera, sky, light, beams and the laser shot around the models of
// hathor-models.js. It only shows the state it is given (update) and tells which place was touched
// (handlers.select): it never ticks a step nor starts the timer.

import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';
import { RoomEnvironment } from './vendor/addons/environments/RoomEnvironment.js';
import { BUNKER, EMITTER, FEED, JOINT, LIVERY, MOON, OLP_AT, PAFS, PIT, bunker, deposit, grainTexture, ground, groundGeometry, paf, platform, stones } from './hathor-models.js';

const { PI, abs, atan2, cos, exp, hypot, max, min, sin } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Seconds: the emitter charges until HIT, the beam is down until CUT, the site calms down until SHOT. One minute, as in the game. */
export const HIT = 6, CUT = 56, SHOT = 60;
/** Seconds a dish takes: it turns, then rises, then opens its petals (one alignment blade each). */
const ALIGN = 9, REST = 4;
/** Where the camera goes during the shot when it is left alone: [second, place, from, distance]. */
const FILM = [
  [0, [0, 53, 0], [0.62, 0.05, 0.78], 27], [5.2, [0, 27, 0], [0.8, 0.02, 0.6], 92], [13, [0, 3, 0], [0.5, 0.3, 0.82], 36], [23, [-30, 13, 4], [-0.55, 0.12, 0.83], 46],
  [32, [0, 62, 0], [-0.4, 0.55, 0.74], 58], [41, [0, 34, 0], [-0.82, 0.12, 0.55], 128], [51, [0, 2, 0], [0.2, 0.5, 0.84], 34],
];

// Two moons carry these sites. Colors after public pictures of each.
const DAYMAR = {
  zenith: '#1b1f2b', horizon: '#b39a8c', low: '#8a7267', space: '#04060b', dust: '#a57f69', rock: '#6f4f42', dark: '#3a2822', stone: '#9a7a68',
  sun: '#ffe2c4', sky: '#8d92a6', bounce: '#5d4236', clouds: 0.18, cloud: '#c9b2a4', giant: ['#ecd3d2', '#c98a96', '#f6e9e4', '#a8606f'], giantSize: 0.2, giantLight: 1,
};
const ABERDEEN = {
  zenith: '#5c4d1f', horizon: '#c9a24c', low: '#8d6f30', space: '#080703', dust: '#a98235', rock: '#6b5426', dark: '#2f2912', stone: '#8f7338',
  sun: '#ffe0a0', sky: '#a08a4c', bounce: '#5a4718', clouds: 0.85, cloud: '#d9b562', giant: ['#8c7763', '#5d5146', '#a28d74', '#4a4a52'], giantSize: 0.14, giantLight: 0.4,
};
/** The moon a site name belongs to, as typed by the player; Daymar's look when unknown. */
const moonOf = (site) => (/ruptura|vivere|aberdeen/i.test(site ?? '') ? ABERDEEN : DAYMAR);

/** The place of each step, and how long the camera still looks at it once it has come alive. */
const STEP_PLACES = ['paf1', 'paf2', 'paf3', 'olp', 'bunker'];
const VISIT_MS = 1800, VISIT_MAX_MS = 11000;

const HOME = { x: 0, y: 36, z: 0, from: [0.5, 0.13, 0.86], distance: 134 };

const BEAM_VERTEX = `
  uniform vec3 a, b; uniform float width, end;
  varying vec2 p; varying float len;
  void main() {
    vec3 va = (viewMatrix * vec4(a, 1.0)).xyz, vb = (viewMatrix * vec4(mix(a, b, end), 1.0)).xyz;
    vec3 at = mix(va, vb, position.y), side = normalize(cross(vb - va, at));
    p = vec2(position.x * 2.0, position.y); len = distance(a, b) * end;
    gl_Position = projectionMatrix * vec4(at + side * position.x * 2.0 * width, 1.0);
  }`;
const BEAM_FRAGMENT = `
  uniform vec3 color; uniform float power, time, core, wisp;
  varying vec2 p; varying float len;
  float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
  float cloud(vec2 q) { return soft(q) * 0.55 + soft(q * 2.1 + 3.7) * 0.3 + soft(q * 4.3 + 9.1) * 0.15; }
  void main() {
    if (wisp > 0.5) { // light in the air over a dish: a blue smoke that streams up and thins out
      float y = p.y * len, sway = (cloud(vec2(y * 0.16 - time * 0.7, 2.0)) - 0.5) * 0.9 * min(1.0, y * 0.12), d = abs(p.x - sway);
      float smoke = smoothstep(0.25, 0.8, cloud(vec2(p.x * 1.6 + 5.0, y * 0.42 - time * 2.1))) * pow(max(0.0, 1.0 - d), 1.8);
      float thread = exp(-d * d * 60.0) * (0.35 + 0.65 * cloud(vec2(y * 0.8 - time * 5.0, 7.0)));
      float fade = exp(-y * 0.018) * smoothstep(0.0, 0.01, p.y) * smoothstep(1.0, 0.9, p.y);
      gl_FragColor = vec4((color * smoke * 0.95 + mix(color, vec3(1.0), 0.45) * thread * 0.8) * power * fade, 1.0);
      return;
    }
    if (core > 0.0) { // the laser: a white heart that boils, a sheath of fire, knots of energy that fall
      float y = p.y * len, wob = (cloud(vec2(y * 0.5 - time * 7.0, 1.0)) - 0.5) * 0.05, d = abs(p.x + wob);
      float knot = pow(0.5 + 0.5 * sin(y * 0.55 + time * 9.0), 8.0), boil = cloud(vec2(p.x * 5.0, y * 0.35 + time * 6.0));
      float w = core * (0.85 + 0.35 * knot + 0.3 * (boil - 0.5));
      float hot = smoothstep(w, w * 0.4, d), sheath = pow(max(0.0, 1.0 - d / (core * 3.6)), 1.6) * (0.55 + 0.7 * boil), haze = pow(1.0 - min(1.0, d), 3.0) * 0.3;
      float twist = smoothstep(0.07, 0.0, abs(p.x - core * 1.9 * sin(y * 0.7 + time * 8.0))) + smoothstep(0.07, 0.0, abs(p.x + core * 1.9 * sin(y * 0.7 + time * 8.0)));
      float ends = smoothstep(0.0, 0.01, p.y) * smoothstep(1.0, 0.985, p.y);
      gl_FragColor = vec4((color * (haze + sheath + twist * 0.35 * (0.5 + boil)) + mix(color, vec3(1.0, 0.96, 0.88), 0.85) * hot * 1.6) * power * ends, 1.0);
      return;
    }
    float d = abs(p.x), y = p.y * len;
    float flow = 0.75 + 0.25 * sin(y * 1.7 - time * 9.0) * sin(y * 0.43 - time * 4.0);
    float glow = pow(1.0 - d, 3.0) * 0.5 * flow, hot = smoothstep(core, core * 0.35, d);
    float ends = smoothstep(0.0, 0.04, p.y) * smoothstep(1.0, 0.95, p.y);
    gl_FragColor = vec4((color * glow + mix(color, vec3(1.0), 0.75) * hot) * power * ends, 1.0);
  }`;

/** A bar of light between two points, always facing the viewer. */
function beamMesh(color, width, core, wisp = 0) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 48).translate(0, 0.5, 0);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, width: { value: width }, core: { value: core }, wisp: { value: wisp }, end: { value: 1 }, power: { value: 0 }, time: { value: 0 }, color: { value: new THREE.Color(color) } },
    vertexShader: BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5;
  return mesh;
}

/** Round glow, always facing the viewer. */
function glowSprite(map, color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  s.scale.setScalar(size); s.renderOrder = 6;
  return s;
}
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [[0, 1], [0.12, 0.72], [0.3, 0.27], [0.6, 0.06], [1, 0]]) r.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** Dust and debris the beam throws up for as long as it is down: everything moves in the shader, from the time since the hit. */
function plume() {
  const n = 1100, seed = new Float32Array(n * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, hold: { value: CUT - HIT }, scale: { value: 400 }, dust: { value: new THREE.Color() } },
    vertexShader: `
      attribute vec4 seed; uniform float t, scale, hold; varying float alpha, hot;
      void main() {
        bool stone = seed.z > 0.72; float life = stone ? 3.4 + seed.x : 11.0 + seed.x * 3.0;
        // Each grain is thrown again and again until the beam stops; the first wave leaves all at once.
        float first = seed.w * (stone ? life : 7.0) * seed.w, k = floor(max(0.0, t - first) / life), born = first + k * life, age = t - born;
        float grown = 0.45 + 0.55 * smoothstep(0.0, 22.0, t), a = (seed.x + k * 0.37) * 6.2832;
        vec3 p; float size;
        if (age < 0.0 || born > hold) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; alpha = hot = 0.0; return; }
        if (stone) { // debris: thrown, then falls
          float v = 6.0 + seed.y * 13.0;
          p = vec3(cos(a) * v * 0.5 * age, v * 1.35 * age - 4.2 * age * age, sin(a) * v * 0.5 * age);
          size = 0.16 + seed.w * 0.3; hot = 1.0; alpha = p.y > -4.0 ? 1.0 - smoothstep(1.6, life, age) : 0.0;
        } else if (seed.y > 0.62) { // column that climbs along the beam
          float r = 1.6 + age * (0.35 + seed.z * 0.55);
          p = vec3(cos(a + age * 0.5) * r, age * (1.2 + seed.y * 1.9) * grown, sin(a + age * 0.5) * r);
          size = 2.6 + age * 0.85; hot = exp(-age * 0.55); alpha = smoothstep(0.0, 0.8, age) * (1.0 - smoothstep(life * 0.45, life, age)) * 0.2;
        } else { // skirt that rolls outward
          float r = (3.0 + seed.y * 17.0 * grown) * (1.0 - exp(-age * 0.55)) + age * 0.5;
          p = vec3(cos(a) * r, (0.4 + seed.z * 5.5) * (1.0 - exp(-age * 0.4)), sin(a) * r);
          size = 2.2 + age * 0.95; hot = exp(-age * 1.8) * (1.0 - seed.y); alpha = smoothstep(0.0, 0.5, age) * (1.0 - smoothstep(life * 0.4, life, age)) * 0.24;
        }
        vec4 at = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * at; gl_PointSize = min(size * scale / -at.z, 300.0);
        alpha *= smoothstep(3.0, 14.0, -at.z); // no wall of dust in front of the eye
      }`,
    fragmentShader: `
      uniform vec3 dust; varying float alpha, hot;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || alpha <= 0.0) discard;
        gl_FragColor = vec4(mix(dust, vec3(1.0, 0.62, 0.25), hot), min(1.0, alpha * (1.0 - d) * (1.0 - d * 0.4) * (1.0 + hot)));
      }`,
    transparent: true, depthWrite: false,
  }));
  points.frustumCulled = false; points.visible = false; points.renderOrder = 4;
  return points;
}

/** Fine dust that drifts with the wind near the ground. */
function drift() {
  const n = 260, seed = new Float32Array(n * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, scale: { value: 400 }, dust: { value: new THREE.Color() }, eye: { value: new THREE.Vector3() }, power: { value: 1 } },
    vertexShader: `
      uniform float time, scale; uniform vec3 eye; varying float alpha;
      void main() {
        vec3 p = position * vec3(70.0, 9.0, 70.0) + vec3(time * (1.2 + position.y), sin(time * 0.4 + position.x * 40.0) * 0.4, time * 0.5);
        p.xz = mod(p.xz - eye.xz, 70.0) - 35.0 + eye.xz; // follows the viewer
        p.y -= 0.5;
        vec4 at = viewMatrix * vec4(p, 1.0);
        float far = -at.z;
        alpha = smoothstep(1.0, 5.0, far) * (1.0 - smoothstep(22.0, 35.0, far)) * (1.0 - position.y) * 0.5;
        gl_Position = projectionMatrix * at; gl_PointSize = clamp(0.09 * scale / far, 1.0, 9.0);
      }`,
    fragmentShader: 'uniform vec3 dust; uniform float power; varying float alpha; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(dust * 1.3, alpha * power * max(0.0, 1.0 - d)); }',
    transparent: true, depthWrite: false,
  }));
  points.frustumCulled = false;
  return points;
}

/** The sky, from the ground up to space: haze, clouds, stars, the giant the moon turns round, the sun. */
function skyMesh(grain) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    uniforms: {
      grain: { value: grain }, zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, space: { value: new THREE.Color() }, cloud: { value: new THREE.Color() },
      c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() },
      sun: { value: new THREE.Vector3() }, giant: { value: new THREE.Vector3() }, giantSize: { value: 0.3 }, giantLight: { value: 1 }, up: { value: 0 }, dip: { value: 0 }, clouds: { value: 0 }, time: { value: 0 },
    },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }',
    fragmentShader: `
      uniform sampler2D grain; uniform vec3 zenith, horizon, space, cloud, c0, c1, c2, c3, sun, giant;
      uniform float giantSize, giantLight, up, dip, clouds, time; varying vec3 d;
      float hash(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
      void main() {
        vec3 v = normalize(d);
        float el = asin(clamp(v.y, -1.0, 1.0)) + dip, thin = mix(0.62, 0.07, up);
        float air = exp(-max(el, 0.0) / thin);                       // how much haze is crossed
        vec3 base = mix(zenith, space, up * 0.94), c = base;
        // Stars, on a grid over the sphere.
        vec3 cell = v * 170.0, id = floor(cell);
        float star = step(0.9965, hash(id)) * smoothstep(0.5, 0.0, length(fract(cell) - 0.5)) * (0.35 + hash(id + 7.0));
        c += star * vec3(0.85, 0.92, 1.0) * mix(0.35, 1.0, up) * (1.0 - air) * (1.0 - clouds * (1.0 - up));
        // The giant: a banded ball, lit by the same sun.
        float m = dot(v, giant);
        if (m > 0.0) {
          vec3 x = normalize(cross(vec3(0.42, 0.9, 0.1), giant)), y = cross(giant, x);
          vec2 q = vec2(dot(v, x), dot(v, y)) / m / tan(giantSize);
          float r2 = dot(q, q), edge = fwidth(length(q)) * 1.5;
          vec3 halo = c0 * 0.22 * exp(-max(0.0, sqrt(r2) - 1.0) * 14.0) * step(1.0, r2);
          if (r2 < 1.1) {
            float z = sqrt(max(0.0, 1.0 - r2)); vec3 n = normalize(x * q.x + y * q.y - giant * z);
            float lat = q.y, lon = atan(q.x, z);
            float swirl = texture2D(grain, vec2(lon * 0.35 + time * 0.0006, lat * 0.9)).b - 0.5, fine = texture2D(grain, vec2(lon * 0.5 + 0.3, lat * 3.1)).b - 0.5;
            float b = lat * 7.5 + swirl * 1.5 + fine * 0.5;
            vec3 band = mix(c0, c1, smoothstep(-0.25, 0.55, sin(b))); band = mix(band, c2, smoothstep(0.35, 0.95, sin(b * 1.73 + 1.2))); band = mix(band, c3, smoothstep(0.7, 1.0, sin(b * 0.61 + 2.0)) * 0.7);
            band *= 0.92 + 0.35 * fine;
            float lit = smoothstep(-0.12, 0.55, dot(n, sun)); band *= mix(0.03, 1.0, lit) * mix(0.72, 1.0, z);
            float seen = giantLight * mix(0.8, 1.0, up);
            c = mix(c, mix(base * 0.55, band, seen), smoothstep(1.0, 1.0 - max(edge * 2.0, 0.002), sqrt(r2)));
          }
          c += halo * giantLight;
        }
        // Haze over it all, then clouds, then the sun's glow through the haze.
        c = mix(c, horizon, air * mix(1.0, 0.75, up));
        if (clouds * (1.0 - up) > 0.01 && el > 0.0) {
          vec2 w = v.xz / (v.y + 0.22);
          float k = texture2D(grain, w * 0.16 + time * 0.0012).b * 0.62 + texture2D(grain, w * 0.43 - time * 0.0016).b * 0.38;
          c = mix(c, cloud * (0.62 + 0.5 * k), smoothstep(0.62 - clouds * 0.42, 0.9 - clouds * 0.2, k) * clouds * (1.0 - up) * (1.0 - air * 0.5));
        }
        float s = max(0.0, dot(v, sun));
        c += horizon * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.3) * mix(1.0, 0.4, up) + vec3(1.0, 0.95, 0.88) * smoothstep(0.99955, 0.9998, s) * 1.2;
        c += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 160.0;       // no visible steps in the gradient
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false,
  }));
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}

/** Colors shown as they are (sky and haze are not tone mapped). */
const display = (target, hex) => target.setStyle(hex, THREE.LinearSRGBColorSpace);

class HathorSite {
  constructor() {
    this.handlers = {};
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    this.ratio = min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(this.ratio);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // only when a dish moves or the cave opens
    renderer.info.autoReset = true;
    this.layer = document.createElement('div');
    this.layer.className = 'sm-labels hx-labels';
    this.reticle = document.createElement('i');
    this.reticle.className = 'sm-reticle';
    this.layer.append(this.reticle);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#000', 0.004);
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.3, 1200);
    const c = (this.controls = new OrbitControls(this.camera, renderer.domElement));
    c.enableDamping = true; c.dampingFactor = 0.08; c.rotateSpeed = 0.6; c.zoomSpeed = 0.9; c.screenSpacePanning = true;
    c.minDistance = 5; c.maxDistance = 170; c.maxPolarAngle = PI * 0.97;
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.state = null; this.wanted = null; this.moon = null; this.selected = null; this.visit = null; this.shot = null; this.view = null; this.tween = null;
    this.film = -1; this.shake = 0; this.spin = 0;
    this.time = 0; this.open = 0; this.charge = 0; this.busy = 0; this.slow = 0; this.count = 0; this.touched = 0;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.v = new THREE.Vector3(); this.w = new THREE.Vector3();
    this.watch = new ResizeObserver(() => this.resize());
    this.ready = this.prepare();
  }

  // MARK: In and out of the page

  /** Builds the site in short steps, so that the screen never freezes meanwhile, then warms the GPU up. */
  async prepare() {
    await this.build();
    this.listen();
    this.place(HOME);
    this.dress('');
    await this.breathe();
    await Promise.race([this.renderer.compileAsync(this.scene, this.camera), new Promise((done) => { setTimeout(done, 5000); })]);
    this.built = true;
    if (this.host) { this.resize(); this.start(); return; }
    // Not shown yet: a first picture, tiny, sends the shapes, the textures and the shadows to the GPU.
    this.paint(DAYMAR); this.pose();
    this.renderer.setSize(16, 16);
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }
  /** Lets the page draw between two steps; with nobody waiting, it takes its time. */
  breathe() { return new Promise((done) => { setTimeout(done, this.host ? 0 : 50); }); }

  /** Puts the site in the page; detach() takes it out and keeps it, so that it comes back at once. */
  attach(host, handlers) {
    this.host = host;
    this.handlers = handlers;
    host.append(this.renderer.domElement, this.layer);
    this.state = this.wanted = null; this.shot = null; this.fingers = 0; this.down = null; this.visit = null; this.tween = null; this.film = -1; this.shake = 0;
    this.controls.enabled = true;
    this.watch.observe(host);
    if (this.built) { this.resize(); this.start(); }
  }
  start() {
    this.last = performance.now(); this.slow = this.count = 0;
    if (this.wanted) this.update(this.wanted);
    this.renderer.setAnimationLoop(() => this.frame());
  }
  detach() {
    this.renderer.setAnimationLoop(null);
    this.watch.disconnect();
    this.renderer.domElement.remove(); this.layer.remove();
    this.host = null; this.handlers = {};
    if (this.built) this.renderer.setSize(16, 16); // gives the memory of the picture back
  }

  // MARK: Scene

  async build() {
    const { scene } = this, grain = (this.grain = grainTexture());
    this.sunDir = new THREE.Vector3(0.78, 0.5, 0.36).normalize();
    this.sky = skyMesh(grain);
    this.sky.material.uniforms.sun.value.copy(this.sunDir);
    this.sky.material.uniforms.giant.value.set(-0.78, 0.24, -0.62).normalize();
    this.sun = new THREE.DirectionalLight('#fff', 3.1);
    this.sun.position.copy(this.sunDir).multiplyScalar(140);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    s.mapSize.set(2048, 2048); s.camera.left = s.camera.bottom = -62; s.camera.right = s.camera.top = 62; s.camera.near = 40; s.camera.far = 250; s.bias = -0.0006; s.normalBias = 0.06;
    this.hemi = new THREE.HemisphereLight('#fff', '#000', 2.3);
    this.fire = new THREE.PointLight('#ff8a3a', 0, 70, 1.6);
    this.fire.position.set(0, 3, 0);
    scene.add(this.sky, this.sun, this.hemi, this.fire);

    await this.breathe();
    // Ground: relief from the mesh, grain, strata and burns from the shader.
    const g = (this.groundUniforms = { grain: { value: grain }, opened: { value: 0 }, heat: { value: 0 }, wave: { value: -1 }, time: { value: 0 }, dust: { value: new THREE.Color() }, rock: { value: new THREE.Color() }, dark: { value: new THREE.Color() } });
    const soil = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    soil.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, g);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float low; attribute vec3 normal2; uniform float opened; varying vec3 vAt; varying vec3 vUp;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(normal, normal2, opened)); vUp = objectNormal;')
        .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, mix(position.y, low, opened), position.z); vAt = transformed;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D grain; uniform float opened, heat, wave, time; uniform vec3 dust, rock, dark; varying vec3 vAt; varying vec3 vUp;
        vec3 grainAt(float s) { vec3 w = pow(abs(normalize(vUp)), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(grain, vAt.xz * s).rgb * w.y + texture2D(grain, vAt.zy * s).rgb * w.x + texture2D(grain, vAt.xy * s).rgb * w.z; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 g0 = grainAt(0.021), g1 = grainAt(0.11), g2 = grainAt(0.55);
        float far = length(vAt.xz), steep = 1.0 - normalize(vUp).y, near = 1.0 - smoothstep(20.0, 90.0, length(vViewPosition));
        float strata = 0.5 + 0.5 * sin((vAt.y + far * far / ${(2 * MOON).toFixed(1)}) * 3.1 + g1.b * 5.0);
        float bare = smoothstep(0.1, 0.42, steep + (g1.b - 0.5) * 0.28 + (g2.b - 0.5) * 0.12 * near);
        vec3 soilColor = dust * (0.72 + 0.5 * g0.b) * (0.8 + 0.4 * g1.b);
        // Ripples of sand, and pale slabs breaking through.
        soilColor *= 1.0 + 0.07 * sin(dot(vAt.xz, vec2(5.2, 2.1)) + g1.b * 9.0 + g0.b * 14.0) * near * smoothstep(0.35, 0.6, g0.b);
        soilColor = mix(soilColor, dust * 1.22, smoothstep(0.62, 0.72, g1.b * 0.7 + g2.b * 0.3) * 0.5);
        soilColor = mix(soilColor, mix(rock, dark, strata * 0.6) * (0.7 + 0.6 * g2.b), bare);
        float speck = smoothstep(0.72, 0.8, grainAt(1.9).b) * near; soilColor = mix(soilColor, dark * 1.4, speck * 0.25);
        float burnt = (1.0 - smoothstep(6.0, 19.0, far + (g1.b - 0.5) * 9.0)) * max(opened, min(1.0, heat));
        soilColor = mix(soilColor, dark * 0.45, burnt * 0.85);
        diffuseColor.rgb = soilColor;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 bump = (g1.rg - 0.5) * 1.1 + (g2.rg - 0.5) * 1.3 * near + (g0.rg - 0.5) * 0.6;
        normal = normalize(normal - (viewMatrix * vec4(bump.x, 0.0, bump.y, 0.0)).xyz * (1.0 + bare));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float crack = smoothstep(0.035, 0.0, abs(g1.b * 0.7 + g2.b * 0.3 - 0.5)), hole = 1.0 - smoothstep(1.0, ${(PIT + 3.5).toFixed(1)}, far);
        totalEmissiveRadiance += vec3(1.0, 0.3, 0.06) * heat * (hole * (0.15 + crack * 2.6 * (0.8 + 0.2 * sin(time * 2.0 + far))) + exp(-far * 0.7) * 0.8);
        if (wave >= 0.0) totalEmissiveRadiance += vec3(1.0, 0.55, 0.22) * (exp(-pow((far - wave) * 0.7, 2.0)) + 0.4 * exp(-pow((far - wave * 0.55) * 0.9, 2.0))) * exp(-wave * 0.05) * 1.6;`);
    };
    const relief = groundGeometry();
    await this.breathe();
    const land = new THREE.Mesh(relief, soil);
    land.receiveShadow = land.castShadow = true; land.frustumCulled = false;
    const stone = (this.stone = new THREE.MeshStandardMaterial({ roughness: 1 }));
    stone.onBeforeCompile = (shader) => {
      shader.uniforms.grain = { value: grain };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = (instanceMatrix * vec4(position, 1.0)).xyz; vFace = mat3(instanceMatrix) * normal;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grain; varying vec3 vOn, vFace;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 w = pow(abs(normalize(vFace)), vec3(4.0)); w /= w.x + w.y + w.z;
        vec3 g1 = texture2D(grain, vOn.xz * 0.35).rgb * w.y + texture2D(grain, vOn.zy * vec2(0.35, 0.8)).rgb * w.x + texture2D(grain, vOn.xy * vec2(0.35, 0.8)).rgb * w.z;
        diffuseColor.rgb *= (0.55 + 0.75 * g1.b) * (0.85 + 0.35 * max(0.0, normalize(vFace).y)); // dust lies on top`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - (viewMatrix * vec4(g1.r - 0.5, 0.0, g1.g - 0.5, 0.0)).xyz * 1.5);');
    };
    scene.add(land, ...stones(stone));

    await this.breathe();
    // What the laser opens.
    const { blocks, crystals } = deposit(stone);
    this.cave = new THREE.Group(); this.cave.add(blocks, crystals); this.cave.visible = false;
    this.crystals = crystals;
    scene.add(this.cave);

    await this.breathe();
    // Buildings: concrete with stains and joints, metal with plates.
    const wear = (scale, fogged) => {
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.05, side: THREE.DoubleSide, fog: fogged });
      m.onBeforeCompile = (shader) => {
        shader.uniforms.grain = { value: grain };
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = position; vFace = normal;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grain; varying vec3 vOn, vFace;')
          .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 w = abs(vFace); vec2 q = w.y > 0.7 ? vOn.xz : w.x > w.z ? vOn.zy : vOn.xy;
          float soft = 1.0 - smoothstep(18.0, 70.0, length(vViewPosition) * ${scale.toFixed(2)});
          float stain = texture2D(grain, q * vec2(0.21, 0.07) * ${scale.toFixed(2)}).b, fine = texture2D(grain, q * 0.9 * ${scale.toFixed(2)}).b;
          diffuseColor.rgb *= 0.66 + 0.5 * stain + 0.22 * (fine - 0.5) * soft;
          vec2 plate = q * ${scale.toFixed(2)} * vec2(1.6, 1.15), slot = abs(fract(plate) - 0.5);
          float tone = fract(sin(dot(floor(plate), vec2(12.99, 78.23))) * 43758.55);
          diffuseColor.rgb *= mix(1.0, (0.9 + 0.2 * tone) * (1.0 - 0.35 * smoothstep(0.47, 0.49, max(slot.x, slot.y))), soft);`);
      };
      m.customProgramCacheKey = () => `hx${scale}`;
      return m;
    };
    const lamp = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), spaceLamp = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
    const concrete = wear(1, true), metal = wear(1.3, true), hull = wear(0.8, false);
    // Something to reflect: metal without it looks like card.
    const maker = new THREE.PMREMGenerator(this.renderer), room = new RoomEnvironment();
    this.mirror = maker.fromScene(room, 0.05); maker.dispose(); room.dispose();
    metal.envMap = hull.envMap = this.mirror.texture; metal.envMapIntensity = 0.35; hull.envMapIntensity = 0.5;
    metal.metalness = 0.35; metal.roughness = 0.62; hull.metalness = 0.5; hull.roughness = 0.5;
    this.hull = hull; this.spaceLamp = spaceLamp;
    this.concrete = concrete;
    const glow = (this.glow = glowTexture());
    this.pafs = [];
    for (const [i, [x, z, yaw, tilt]] of PAFS.entries()) {
      await this.breathe();
      const y = ground(x, z), base = (u, v) => ground(x + u, z + v) - y;
      const model = paf(i, concrete, metal, lamp, base);
      model.root.position.set(x, y, z);
      scene.add(model.root);
      const dx = OLP_AT.x - x, dz = OLP_AT.z - z, dy = OLP_AT.y + 1 - (y + JOINT);
      let aim = atan2(dx, dz); while (aim - yaw > PI) aim -= PI * 2; while (aim - yaw < -PI) aim += PI * 2;
      const beam = beamMesh('#4f9dff', 1.7, 0, 1), tip = glowSprite(glow, '#7cc4ff', 5);
      beam.material.uniforms.b.value.set(OLP_AT.x, OLP_AT.y + 1.4, OLP_AT.z);
      scene.add(beam, tip);
      this.pafs.push({ ...model, id: `paf${i + 1}`, yaw, tilt, aim, lean: atan2(hypot(dx, dz), dy), value: 0, want: 0, beam, tip, x, y, z });
    }
    await this.breathe();
    const [bx, bz] = BUNKER, by = ground(bx, bz), face = 0.35;
    this.bunker = bunker(concrete, lamp, (u, v) => ground(bx + u * cos(face) + v * sin(face), bz - u * sin(face) + v * cos(face)) - by);
    this.bunker.root.position.set(bx, by, bz); this.bunker.root.rotation.y = face;
    this.beacon = glowSprite(glow, '#ff5030', 3); this.beacon.position.set(bx, by + 2.4, bz);
    await this.breathe();
    this.station = new THREE.Group(); this.station.position.copy(OLP_AT); this.station.rotation.y = 0.5;
    scene.add(this.bunker.root, this.beacon, this.station);

    await this.breathe();
    // The laser.
    this.muzzle = new THREE.Vector3(OLP_AT.x, OLP_AT.y - EMITTER, OLP_AT.z);
    this.laser = beamMesh('#ff7a24', 5, 0.14);
    // Rings of light that slide down the beam.
    this.hoops = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.05, 6, 40).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb066', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), 9);
    this.hoops.frustumCulled = false; this.hoops.visible = false; this.hoops.renderOrder = 5;
    this.hoopAt = new THREE.Matrix4();
    this.laser.material.uniforms.a.value.copy(this.muzzle); this.laser.material.uniforms.b.value.set(0, ground(0, 0), 0);
    this.flare = glowSprite(glow, '#ffa552', 10); this.flare.position.copy(this.muzzle);
    this.burst = glowSprite(glow, '#ffb060', 40); this.burst.position.set(0, 1, 0); this.burst.material.depthTest = false; // no hard cut where it meets the ground
    this.plume = plume(); this.plume.position.y = ground(0, 0);
    this.drift = drift();
    scene.add(this.laser, this.hoops, this.flare, this.burst, this.plume, this.drift);

    // Places that can be visited.
    const near = (x, y, z, from, distance, size) => ({ x, y, z, from, distance, size });
    this.items = [
      ...this.pafs.map((p, i) => {
        const from = [[0.86, 0.3, 0.55], [0.72, 0.3, 0.75], [0.12, 0.32, 0.95]][i]; // the side the sun and the dish are on
        return { id: `paf${i + 1}`, name: `PAF-${'I'.repeat(i + 1)}`, at: new THREE.Vector3(p.x, p.y + 22.5, p.z), object: p.root,
          view: near(p.x, p.y + 10, p.z, from, 37, 9) };
      }),
      { id: 'olp', name: 'OLP', at: new THREE.Vector3(0, OLP_AT.y + 9, 0), object: this.station, view: near(0, OLP_AT.y - 1, 0, [0.62, 0.36, 0.7], 56, 16) },
      { id: 'bunker', name: 'Bunker', at: new THREE.Vector3(bx, by + 6.6, bz), object: this.bunker.root, view: near(bx, by + 1.4, bz, [sin(face + 0.55), 0.3, cos(face + 0.55)], 13.5, 4) },
      { id: 'field', name: 'Impact', at: new THREE.Vector3(0, 4.5, 0), object: this.cave, view: near(0, -1.5, 0, [0.55, 0.62, 0.72], 27, 8) },
    ];
    for (const item of this.items) {
      const el = document.createElement('button');
      el.className = `sm-mark hx-mark3 k-${item.id}`;
      el.innerHTML = '<span class="sm-dot"></span><span class="lbl"><b></b><small></small></span>';
      el.querySelector('b').textContent = item.name;
      item.small = el.querySelector('small');
      el.addEventListener('click', () => this.handlers.select(item.id));
      this.layer.append(el);
      item.el = el;
    }
  }

  paint(moon) {
    if (moon === this.moon) return;
    this.moon = moon;
    const u = this.sky.material.uniforms, g = this.groundUniforms;
    for (const k of ['zenith', 'horizon', 'space', 'cloud']) display(u[k].value, moon[k]);
    moon.giant.forEach((c, i) => display(u[`c${i}`].value, c));
    u.giantSize.value = moon.giantSize; u.giantLight.value = moon.giantLight; u.clouds.value = moon.clouds;
    for (const k of ['dust', 'rock', 'dark']) g[k].value.set(moon[k]);
    this.sun.color.set(moon.sun); this.hemi.color.set(moon.sky); this.hemi.groundColor.set(moon.bounce);
    this.scene.fog.color.set(moon.horizon);
    this.stone.color.set(moon.stone);
    display(this.plume.material.uniforms.dust.value, moon.horizon); display(this.drift.material.uniforms.dust.value, moon.horizon);
  }

  /** The platform wears the colors of its site. */
  dress(site) {
    const name = Object.keys(LIVERY).find((n) => (site ?? '').toLowerCase().includes(n)) ?? 'lamina';
    if (name === this.livery) return;
    this.livery = name;
    if (this.olp) { this.station.remove(this.olp.root); this.olp.root.traverse((o) => o.geometry?.dispose()); this.olp.signal.dispose(); this.olp.heat.dispose(); }
    this.olp = platform(this.hull, this.spaceLamp, LIVERY[name]);
    this.station.add(this.olp.root);
  }

  // MARK: State

  /** `shot`: seconds since the shot, or null. Places move to their new state; at first they are simply there. */
  update(next) {
    this.wanted = next;
    if (!this.built || !this.host) return;
    const { steps, shot, done, respawned, site, paused, selected, notes } = next;
    const first = !this.state, before = this.state?.steps;
    this.paint(moonOf(site)); this.dress(site);
    this.paused = paused;
    this.state = { steps, done, respawned };
    const now = performance.now();
    if (shot === null) { this.shot = null; if (this.film >= 0) this.cut(); }
    else if (this.shot === null || abs((now - this.shot) / 1000 - shot) > 0.6) { if (!first && shot < 3 && this.shot === null && !this.still && !paused) { this.film = 0; this.touched = 0; } this.shot = now - shot * 1000; }
    // A step just ticked: the camera goes and sees its place come alive, then steps back.
    const ticked = before && shot === null ? STEP_PLACES.findLast((id, i) => steps[i] && !before[i]) : null;
    if (first || selected !== this.selected) { this.selected = selected; this.visit = null; if (selected !== this.view || first) this.go(selected, first); }
    if (this.visit && shot !== null) { this.visit = null; this.handlers.visit?.(null); } // the shot has its own film
    if (this.visit && !steps[STEP_PLACES.indexOf(this.visit.id)]) this.leave();
    if (ticked) this.visitTo(ticked);
    this.pafs.forEach((p, i) => { p.want = steps[i] ? 1 : 0; if (first) p.value = p.want; });
    for (const item of this.items) {
      const note = notes[item.id];
      if (item.small.textContent !== note.text) item.small.textContent = note.text;
      item.el.classList.toggle('done', note.on);
    }
    if (first) { this.open = this.wantOpen(); this.power = steps[3] ? 1 : 0; this.renderer.shadowMap.needsUpdate = true; this.pose(); }
    if (first) this.frame(); // the first picture is there at once
  }

  elapsed() { return this.shot === null ? null : (performance.now() - this.shot) / 1000; }
  wantOpen() { const t = this.elapsed(); return t === null || this.state.done ? 0 : smooth(HIT + 3, CUT - 8, t); }

  /** Dishes at their current angles. */
  pose() {
    for (const p of this.pafs) {
      // Three moves with a rest between them, one for each blade put in the console.
      const [turn, rise, bloom] = [0, 0.34, 0.68].map((from) => ease(clamp((p.value - from) / 0.29, 0, 1))), angle = p.tilt + (p.lean - p.tilt) * rise;
      const yaw = (p.fork.rotation.y = p.yaw + (p.aim - p.yaw) * turn);
      p.head.rotation.x = angle;
      for (const leaf of p.petals) { leaf.rotation.x = -1.14 * (1 - bloom); leaf.children[0].morphTargetInfluences[0] = 1 - bloom; }
      const s = sin(angle) * FEED, a = p.beam.material.uniforms.a.value.set(p.x + s * sin(yaw), p.y + JOINT + cos(angle) * FEED, p.z + s * cos(yaw));
      p.tip.position.copy(a);
      p.signal.color.set('#ff3b2f').lerp(this.lit ??= new THREE.Color('#58ff9a'), bloom);
    }
  }

  // MARK: Camera

  frameOf(place) {
    // Narrow panels see less in width: step back.
    const k = max(1, (place === HOME ? 1.12 : 1) / this.camera.aspect);
    return { target: new THREE.Vector3(place.x, place.y, place.z), offset: new THREE.Vector3(...place.from).normalize().multiplyScalar(place.distance * k) };
  }
  place(place) {
    const { target, offset } = this.frameOf(place);
    this.tween = null;
    this.controls.target.copy(target); this.camera.position.copy(target).add(offset);
    this.controls.update();
  }
  go(id, at) {
    this.view = id; this.film = -1;
    const place = this.items.find((i) => i.id === id)?.view ?? HOME;
    this.reticle.classList.remove('on');
    if (at || this.still) this.place(place); else this.fly(place);
    this.touched = performance.now();
  }
  recenter() { this.film = -1; this.go(this.view, false); }

  /** Follows the shot for a minute, one framing after the other, until the player takes over. */
  direct(t) {
    if (this.film < 0) return;
    if (t === null || t > SHOT + 2) { this.cut(); this.go('field', false); this.handlers.select('field'); return; }
    const next = FILM[this.film];
    if (!next || t < next[0]) return;
    while (FILM[this.film + 1] && t >= FILM[this.film + 1][0]) this.film++;
    const [, [x, y, z], from, distance] = FILM[this.film++];
    this.reticle.classList.remove('on');
    this.fly({ x, y, z, from, distance });
  }
  cut() { this.film = -1; if (this.tween) { this.tween = null; this.controls.enabled = true; } }

  /** Shows the place of the step just ticked, until it has come alive (`from`: the arrival). */
  visitTo(id) {
    this.visit = { id, from: null, until: null };
    if (this.view !== id) this.go(id, false);
    this.handlers.visit?.(id);
  }
  /** What the step moves there is in place. */
  settled(id) {
    const paf = this.pafs.find((p) => p.id === id);
    return paf ? paf.value === paf.want : id !== 'olp' || this.power >= 1;
  }
  /** Back to where the camera was: the whole site, or the place the player had chosen. */
  leave() {
    this.visit = null;
    if (this.view !== this.selected) this.go(this.selected, false);
    this.handlers.visit?.(null);
  }
  /** The player takes over during a visit: the camera stays there. */
  stay() {
    const { id } = this.visit;
    this.visit = null; this.selected = id;
    this.handlers.visit?.(null);
    this.handlers.select(id);
  }

  /** Turns round, slides and zooms at once; high in between when it goes from one place on the ground to another. */
  fly(place) {
    const end = this.frameOf(place), start = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const from = new THREE.Spherical().setFromVector3(start), to = new THREE.Spherical().setFromVector3(end.offset);
    let turn = to.theta - from.theta; while (turn > PI) turn -= PI * 2; while (turn < -PI) turn += PI * 2;
    const way = this.controls.target.distanceTo(end.target), wide = max(from.radius, to.radius);
    this.controls.enabled = false;
    this.tween = { t0: performance.now(), ms: clamp(1100 + way * 14 + abs(Math.log(to.radius / from.radius)) * 350, 1200, 2600), from, to, turn, start: this.controls.target.clone(), end: end.target, rise: max(0, way * 0.55 - wide * 0.35), s: new THREE.Spherical() };
  }
  travel(now) {
    const w = this.tween, t = min(1, (now - w.t0) / w.ms), e = ease(t);
    w.s.radius = w.from.radius * exp(Math.log(w.to.radius / w.from.radius) * e) + w.rise * sin(PI * e);
    w.s.phi = w.from.phi + (w.to.phi - w.from.phi) * e - (w.rise ? 0.25 * sin(PI * e) : 0); w.s.phi = clamp(w.s.phi, 0.05, 3);
    w.s.theta = w.from.theta + w.turn * e;
    this.controls.target.lerpVectors(w.start, w.end, e);
    this.camera.position.setFromSpherical(w.s).add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    if (t >= 1) { this.tween = null; this.controls.enabled = true; this.controls.update(); if (this.view) { this.reticle.classList.add('on'); this.seen = now; } }
  }
  /** Stays over the ground, near the site. */
  keepIn() {
    const t = this.controls.target, p = this.camera.position, r = hypot(t.x, t.z);
    this.v.copy(t);
    if (r > 60) { t.x *= 60 / r; t.z *= 60 / r; }
    t.y = clamp(t.y, ground(t.x, t.z, this.open > 0.5), OLP_AT.y + 22);
    p.add(this.v.subVectors(t, this.v));
    const far = hypot(p.x, p.z); if (far > 165) { p.x *= 165 / far; p.z *= 165 / far; }
    p.y = clamp(p.y, ground(p.x, p.z) + 1.3, 150);
    this.camera.lookAt(t);
  }

  listen() {
    const el = this.renderer.domElement;
    this.off = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: this.off.signal });
    on(el, 'pointerdown', (e) => { this.fingers++; if (this.film >= 0) this.cut(); this.touched = performance.now(); if (this.visit && !this.tween) this.stay(); this.down = this.fingers === 1 ? { x: e.clientX, y: e.clientY } : null; });
    on(window, 'pointerup', (e) => { this.fingers = max(0, this.fingers - 1); this.touched = performance.now(); if (e.target === el) this.tap(e); this.down = null; });
    on(window, 'pointercancel', () => { this.fingers = max(0, this.fingers - 1); this.down = null; });
    on(el, 'wheel', () => { if (this.film >= 0) this.cut(); this.touched = performance.now(); if (this.visit && !this.tween) this.stay(); });
    // iPadOS took the GPU back while the page was away: some of the pictures drawn at the start are lost, so it is built again.
    on(el, 'webglcontextlost', () => { if (kept === this) kept = null; this.handlers.lost?.(); });
    this.ray = new THREE.Raycaster();
  }
  tap(e) {
    if (!this.down || this.tween || hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 8) return;
    const rect = this.renderer.domElement.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
    let best = null, d = 30;
    for (const i of this.items) { const n = i.shown ? hypot(i.sx - x, i.sy - y) : 99; if (n < d) { best = i; d = n; } }
    if (!best) {
      // The ball round each place is enough: no need to test every triangle.
      this.ray.setFromCamera(this.v.set((x / rect.width) * 2 - 1, 1 - (y / rect.height) * 2, 0), this.camera);
      let near = Infinity;
      for (const i of this.items) {
        this.w.set(i.view.x, i.view.y, i.view.z);
        const far = this.w.distanceTo(this.camera.position);
        if (far > i.view.size && this.ray.ray.distanceToPoint(this.w) < i.view.size && far < near) { near = far; best = i; }
      }
    }
    if (best) this.handlers.select(best.id);
  }
  resize() {
    if (!this.host || !this.built) return;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    const before = this.camera.aspect;
    // The panel floats over the right of the scene: the picture is composed in what it leaves free.
    const panel = parseFloat(getComputedStyle(this.host).getPropertyValue('--panel')) || 0;
    this.width = w; this.height = h; this.free = max(w * 0.4, w - panel);
    this.renderer.setSize(w, h);
    this.camera.aspect = this.free / h;
    this.wide ??= this.camera.fov;
    this.camera.fov = this.wide * (1 + 0.22 * clamp((0.95 - this.camera.aspect) / 0.4, 0, 1)); // narrow: see more
    this.camera.setViewOffset(this.free, h, 0, 0, w, h); // also updates the projection
    const scale = (h * this.renderer.getPixelRatio()) / (2 * Math.tan((this.camera.fov * PI) / 360));
    this.plume.material.uniforms.scale.value = this.drift.material.uniforms.scale.value = scale;
    // Turned: frame the same place again.
    if (this.state && (before < 1.1) !== (this.camera.aspect < 1.1)) this.place(this.items.find((i) => i.id === this.view)?.view ?? HOME);
  }

  // MARK: Frame

  frame() {
    const now = performance.now(), dt = min(0.05, (now - this.last) / 1000);
    this.pace(now - this.last);
    this.last = now;
    if (!this.state) return;
    if (!this.paused) this.time += dt;
    if (this.tween) this.travel(now);
    else {
      this.controls.autoRotate = !this.paused && !this.still && !this.fingers && now - this.touched > 5000;
      this.controls.autoRotateSpeed = this.film >= 0 ? 0.9 : this.view ? 0.35 : 0.22;
      this.controls.update(dt);
    }
    if (this.visit && !this.tween) {
      this.visit.from ??= now;
      if (this.settled(this.visit.id)) this.visit.until ??= now + VISIT_MS;
      if (now > (this.visit.until ?? this.visit.from + VISIT_MAX_MS)) this.leave();
    }
    this.direct(this.elapsed());
    this.keepIn();
    this.animate(dt);
    this.air();
    this.mark();
    // The ground shakes under the eye, not the camera's own place.
    const k = this.shake * 0.5 / (1 + this.camera.position.distanceTo(this.burst.position) * 0.035), q = this.time * 31, c = this.camera.position;
    const dx = k * sin(q * 1.7) * sin(q * 0.31), dy = k * sin(q * 1.3 + 2) * sin(q * 0.43 + 1), dz = k * sin(q * 1.1 + 4) * 0.6;
    c.x += dx; c.y += dy; c.z += dz;
    this.renderer.render(this.scene, this.camera);
    c.x -= dx; c.y -= dy; c.z -= dz;
  }

  /** Less sharp rather than jerky. */
  pace(ms) {
    if (ms > 400) return;
    this.slow += ms; this.count++;
    if (this.count < 90) return;
    const mean = this.slow / this.count;
    this.slow = this.count = 0;
    if (mean > 27 && this.ratio > 1) { this.ratio = max(1, this.ratio - 0.25); this.renderer.setPixelRatio(this.ratio); this.resize(); }
  }

  animate(dt) {
    const { steps, done, respawned } = this.state, time = this.time, t = this.elapsed();
    let moved = false;
    for (const p of this.pafs) {
      const wait = this.tween && this.visit?.id === p.id && performance.now() - this.tween.t0 < this.tween.ms * 0.4; // seen from close
      if (p.value !== p.want && !wait) { p.value = this.still ? p.want : p.want > p.value ? min(p.want, p.value + dt / ALIGN) : max(p.want, p.value - dt / REST); moved = true; }
      const lit = smooth(0.94, 1, p.value) * (done ? 0 : 1), u = p.beam.material.uniforms;
      p.beam.visible = p.tip.visible = lit > 0;
      u.end.value = max(0.02, lit); u.time.value = time; u.power.value = lit * (1.1 + 0.15 * sin(time * 2 + p.x)) * (1 + 0.9 * this.charge);
      p.tip.material.opacity = lit * 0.8;
    }
    if (moved) this.pose();
    // Cave.
    const want = this.wantOpen(), open = abs(want - this.open) < 0.002 ? want : this.open + clamp(want - this.open, -dt * 0.5, dt * 1.2);
    if (open !== this.open) { this.open = open; moved = true; }
    const g = this.groundUniforms;
    g.opened.value = open; g.time.value = time;
    this.cave.visible = open > 0.02; this.cave.position.y = -(1 - open) * 4;
    // Platform and laser.
    if (!(this.tween && this.visit?.id === 'olp')) this.power += clamp((steps[3] ? 1 : 0) - this.power, -dt, dt * 0.7);
    const ready = steps[4] && t === null, live = t !== null && !done, shooting = live && t < SHOT && !this.still;
    // The charge climbs in surges, the beam comes down thin, then opens; it thins out before it stops.
    const load = shooting ? smooth(0, HIT, t) * (1 - smooth(CUT, SHOT, t)) : ready ? 0.22 + 0.1 * sin(time * 3) : 0;
    const beam = shooting ? smooth(HIT - 0.12, HIT, t) * (1 - smooth(CUT - 1, CUT + 0.3, t)) : 0;
    const width = beam * (0.3 + 0.7 * smooth(HIT + 0.4, HIT + 4, t ?? 0)) * (1 - 0.55 * smooth(CUT - 5, CUT, t ?? 0));
    this.charge = load;
    this.olp.signal.color.set('#3a2412').lerp(this.amber ??= new THREE.Color('#ffb04a'), done ? 0.1 : this.power * (0.8 + 0.2 * sin(time * (2.4 + load * 9))));
    this.olp.heat.color.set('#1c1210').lerp(this.ember ??= new THREE.Color('#ff7a2a'), min(1, load * (0.75 + 0.25 * sin(time * 22)))).multiplyScalar(1 + load * 1.4);
    if (!this.paused && !this.still) this.olp.wheel.rotation.y += dt * (0.02 + 0.05 * this.power + 0.3 * load);
    const surge = load * (beam ? 1 : 0.7 + 0.3 * sin(t === null ? 0 : t * t * 3.2));
    this.flare.visible = load > 0; this.flare.material.opacity = min(1, surge * 1.2); this.flare.scale.setScalar(3 + surge * 11 + (beam ? sin(time * 40) * 0.6 : 0));
    const u = this.laser.material.uniforms;
    this.laser.visible = beam > 0; u.power.value = beam * (1 + 0.1 * sin(time * 37)); u.time.value = time; u.end.value = shooting ? max(0.02, smooth(HIT - 0.12, HIT + 0.18, t)) : 1; u.width.value = 1 + width * 6.5;
    const floor = ground(0, 0) - 8.5 * open; u.b.value.y = floor - 0.5; this.burst.position.y = floor + 1.2; this.plume.position.y = floor + 0.4;
    this.hoops.visible = width > 0.05; this.hoops.material.opacity = beam * 0.5;
    if (this.hoops.visible) for (let i = 0; i < 9; i++) {
      const f = (time * 0.42 + i / 9) % 1, size = (0.9 + width * 1.5) * (0.8 + f * 0.7) * smooth(0, 0.06, f);
      this.hoops.setMatrixAt(i, this.hoopAt.makeScale(size, 1, size).setPosition(this.muzzle.x, this.muzzle.y + (floor - this.muzzle.y) * f * f, this.muzzle.z));
    }
    this.hoops.instanceMatrix.needsUpdate = this.hoops.visible;
    // Impact: the flash, then waves for as long as it digs, and embers that cool down.
    const hit = live && t < SHOT + 16 && !this.still ? max(0, t - HIT) : 0, flash = hit > 0 ? exp(-hit * 1.6) : 0, warm = live ? open * (0.3 + 0.9 * exp(-max(0, t - CUT) / 25)) : 0;
    this.shake = beam * (0.35 + 0.65 * width) + flash * 1.6;
    this.burst.visible = beam > 0.01 || flash > 0.01; this.burst.material.opacity = min(1, flash * 0.9 + beam * (0.5 + 0.08 * sin(time * 27))); this.burst.scale.setScalar(9 + flash * 34 + width * 11);
    const pulse = hit % 5.5;
    g.wave.value = hit > 0 && (hit < 4 || beam > 0.5) && pulse < 4 ? pulse * 22 : -1;
    g.heat.value = max(warm, beam * (0.45 + 0.45 * width));
    this.fire.intensity = beam * (70 + 90 * width + 14 * sin(time * 31)) + flash * 320 + warm * 90; this.fire.position.y = beam > 0 ? 5 : 1.2;
    this.plume.visible = hit > 0; this.plume.material.uniforms.t.value = hit;
    this.crystals.material.emissiveIntensity = (respawned ? 0.42 : 0.24) + 0.14 * sin(time * 1.6) * (respawned ? 1 : 0.5) + beam;
    // Bunker: red lamp, green door light once the card is in.
    const on = steps[4], blink = on ? 1 : 0.35 + 0.65 * max(0, sin(time * 3));
    this.bunker.beacon.color.set(on ? '#58ff9a' : '#ff3b2f').multiplyScalar(0.4 + 0.6 * blink); this.bunker.door.color.set(on ? '#58ff9a' : '#b04a18');
    this.beacon.material.color.set(on ? '#58ff9a' : '#ff5030'); this.beacon.material.opacity = blink * 0.55;
    if (moved) this.renderer.shadowMap.needsUpdate = true;
    this.drift.material.uniforms.time.value = time; this.drift.material.uniforms.eye.value.copy(this.camera.position);
    this.sky.material.uniforms.time.value = time;
  }

  /** From the ground to orbit, the haze thins and the sky turns to space. */
  air() {
    const h = max(0, this.camera.position.y), up = smooth(26, 92, h), u = this.sky.material.uniforms;
    u.up.value = up; u.dip.value = Math.acos(MOON / (MOON + h));
    this.scene.fog.density = 0.0052 - 0.0031 * up;
    this.drift.visible = up < 0.3; this.drift.material.uniforms.power.value = 1 - up / 0.3;
  }

  /** Labels over their places; brackets round the one visited. */
  mark() {
    for (const item of this.items) {
      const p = this.v.copy(item.at);
      if (item.id !== 'olp' && item.id !== 'field' && item.id !== 'bunker') { const q = this.pafs[+item.id[3] - 1]; p.y = max(p.y, q.y + JOINT + q.head.position.y + cos(q.head.rotation.x) * FEED + 1.5); }
      p.project(this.camera);
      const x = (p.x * 0.5 + 0.5) * this.width, y = (0.5 - p.y * 0.5) * this.height;
      const shown = p.z < 1 && item.id !== this.view && x > 8 && x < this.free - 40 && y > 8 && y < this.height - 8;
      if (shown !== item.shown) { item.shown = shown; item.el.classList.toggle('off', !shown); }
      item.sx = x; item.sy = y;
      const left = x > this.free - 165;
      if (left !== item.left) { item.left = left; item.el.classList.toggle('left', left); }
      if (shown) item.el.style.transform = left ? `translate(calc(${x.toFixed(1)}px - 100% + 14px),${y.toFixed(1)}px)` : `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
    const here = this.view && this.items.find((i) => i.id === this.view);
    if (here && this.reticle.classList.contains('on')) {
      const { x, y, z, size } = here.view, far = this.w.set(x, y, z).distanceTo(this.camera.position);
      this.w.project(this.camera);
      const r = min(this.height * 0.46, (size * 1.25 / far) * (this.height / (2 * Math.tan((this.camera.fov * PI) / 360))));
      const css = this.reticle.style;
      css.width = css.height = `${(r * 2).toFixed(0)}px`;
      css.transform = `translate(${((this.w.x * 0.5 + 0.5) * this.width - r).toFixed(1)}px,${((0.5 - this.w.y * 0.5) * this.height - r).toFixed(1)}px)`;
      css.opacity = this.w.z < 1 ? 1 - smooth(1800, 2600, performance.now() - this.seen) : 0; // shows where it landed, then gets out of the way
    }
  }
}

// MARK: - One site for the life of the page

let kept = null;
/** The site, built once: leaving the Hathor page and coming back shows it at once. */
export const hathorSite = () => (kept ??= new HathorSite());
