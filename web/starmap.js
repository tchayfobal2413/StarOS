// Animated 3D Star Map of the Nav page, drawn from the UEX catalog (see explorer.js).
//
// Four levels, the one shown follows the explorer's folder: the universe (systems and jump lanes),
// a system (its star, planets on their orbits, stations at the Lagrange points, jump points), a planet
// (its moons, orbital stations, and places on the ground) and a moon. Tap a planet to fly into it.
//
// An original schematic drawing, not the game's map (its art isn't licensed for reuse). UEX gives no
// coordinates: orbits are spaced evenly, planets are textured from noise, places sit where their name
// hashes to. Only the hierarchy and the order from the star are real.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// MARK: - Small tools

/** FNV-1a: the same text always gives the same layout. */
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Final mix, so "i101" and "i102" land far apart.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const unit = (text) => hash(text) / 4294967296;
const key = (text) => (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const BODIES = new Set(['system', 'planet', 'moon']);

/** 3D value noise, smooth and seamless on a sphere. */
function noise(seed) {
  const rnd = random(seed);
  const perm = new Uint8Array(512);
  const values = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    perm[i] = i;
    values[i] = rnd();
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const at = (x, y, z) => values[perm[perm[perm[x & 255] + (y & 255)] + (z & 255)]];
  const fade = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  const one = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
    return mix(
      mix(mix(at(xi, yi, zi), at(xi + 1, yi, zi), u), mix(at(xi, yi + 1, zi), at(xi + 1, yi + 1, zi), u), v),
      mix(mix(at(xi, yi, zi + 1), at(xi + 1, yi, zi + 1), u), mix(at(xi, yi + 1, zi + 1), at(xi + 1, yi + 1, zi + 1), u), v),
      w,
    );
  };
  return (x, y, z, octaves = 5) => {
    let sum = 0, amp = 0.5, freq = 1, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += one(x * freq + o * 17.3, y * freq, z * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  };
}

// MARK: - Looks

/**
 * Colors of a world. Known worlds get a look close to how players picture them (dry Hurston,
 * banded Crusader, urban ArcCorp, icy microTech…); the others one picked from their name.
 */
const LOOKS = {
  hurston: { type: 'rock', colors: ['#3e2a1c', '#6d4c33', '#9b7650', '#c6a477'], atmo: '#e0a96d', size: 1.6 },
  crusader: { type: 'gas', colors: ['#a77b95', '#e3c3b8', '#8fa9cb', '#d6ab95', '#f2e3d9'], atmo: '#a9c8ff', size: 2.5 },
  arccorp: { type: 'city', colors: ['#2c110d', '#6e2617', '#a8432a', '#d87b47'], atmo: '#ff8d63', size: 1.5 },
  microtech: { type: 'ice', colors: ['#47678a', '#8fb0cf', '#d3e3f1', '#ffffff'], atmo: '#c4e6ff', size: 1.55 },
  delamar: { type: 'rock', colors: ['#2a2724', '#4b4640', '#6d665d', '#8f877b'], size: 1 },
  pyroi: { type: 'lava', colors: ['#1d0f0b', '#3b1c12', '#5c2c18', '#8a4a26'], size: 1, hot: '#ff6a1f' },
  monox: { type: 'rock', colors: ['#2e2b2a', '#555150', '#7d7774', '#a19a96'], atmo: '#d9d0c8', size: 1.3 },
  bloom: { type: 'rock', colors: ['#24331f', '#3f5a2e', '#6c7f3c', '#a7a35a'], atmo: '#cfe59a', size: 1.45 },
  pyroiv: { type: 'rock', colors: ['#3a2418', '#6a3b21', '#9a5a2f', '#c48a54'], size: 1.2 },
  pyrov: { type: 'gas', colors: ['#7a3a22', '#c0703f', '#e7a865', '#f4d3a1', '#94512c'], atmo: '#ffb27a', size: 2.3 },
  terminus: { type: 'ice', colors: ['#3d4a57', '#73879a', '#a9bccb', '#dfe9f0'], atmo: '#b7d3ff', size: 1.4 },
};
const GENERIC = [
  { type: 'rock', colors: ['#3b3631', '#665d52', '#938674', '#bcae97'] },
  { type: 'rock', colors: ['#4a2f20', '#7d5032', '#a9774c', '#d5ab7a'], atmo: '#f0c48c' },
  { type: 'ice', colors: ['#53687c', '#8aa2b8', '#c5d6e4', '#f4f8fb'], atmo: '#cfe8ff' },
  { type: 'rock', colors: ['#2d3a2c', '#4d6247', '#7a8e6a', '#b1bb93'], atmo: '#cde3a8' },
  { type: 'lava', colors: ['#1b1210', '#382019', '#523126', '#7a4a36'], hot: '#ff7a2a' },
];
const MOONS = [
  { type: 'rock', colors: ['#3a3735', '#625d58', '#8d8780', '#b8b1a8'] },
  { type: 'rock', colors: ['#3d3127', '#6b5643', '#9a8169', '#c4ad92'] },
  { type: 'ice', colors: ['#56687a', '#8b9fb2', '#c3d1dd', '#eef3f7'] },
  { type: 'rock', colors: ['#33302c', '#5b5248', '#857868', '#ad9f8a'], atmo: '#d8c7a8' },
];
const STARS = { stanton: '#ffe9b0', pyro: '#ff8048', nyx: '#cfdcff' };
const CYAN = new THREE.Color('#62c2ff');

function lookOf(node) {
  if (node.kind === 'moon') return MOONS[hash(node.id) % MOONS.length];
  return LOOKS[key(node.name)] ?? { size: 1.3, ...GENERIC[hash(node.id) % GENERIC.length] };
}

const starColor = (node) => STARS[key(node.name)] ?? ['#ffd9a0', '#fff4e0', '#ffb07a', '#d8e4ff'][hash(node.id) % 4];

function ramp(colors, t) {
  const c = colors.map((x) => new THREE.Color(x));
  const f = Math.min(0.9999, Math.max(0, t)) * (c.length - 1);
  const i = Math.floor(f);
  return c[i].clone().lerp(c[i + 1], f - i);
}

const textures = new Map();

/** Surface of a world, painted once from noise on the sphere (so it has no seam), then cached. */
function surface(node, look, width) {
  const id = `${node.id}:${width}`;
  if (textures.has(id)) return textures.get(id);
  const height = width / 2;
  const n = noise(hash(node.id));
  const color = document.createElement('canvas');
  color.width = width;
  color.height = height;
  const cx = color.getContext('2d');
  const image = cx.createImageData(width, height);
  const lights = look.type === 'city' || look.hot ? document.createElement('canvas') : null;
  let glow = null;
  if (lights) {
    lights.width = width;
    lights.height = height;
    glow = lights.getContext('2d').createImageData(width, height);
  }
  const palette = look.colors.map((x) => new THREE.Color(x));
  const pick = (t) => {
    const f = Math.min(0.9999, Math.max(0, t)) * (palette.length - 1);
    const i = Math.floor(f);
    return [palette[i], palette[i + 1], f - i];
  };
  const hot = look.hot ? new THREE.Color(look.hot) : new THREE.Color('#ffd38a');
  for (let y = 0; y < height; y++) {
    const lat = (0.5 - (y + 0.5) / height) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < width; x++) {
      const lon = ((x + 0.5) / width) * Math.PI * 2;
      const px = cl * Math.cos(lon), pz = cl * Math.sin(lon);
      let t;
      let light = 0;
      if (look.type === 'gas') {
        const turbulence = n(px * 2.2, sl * 2.2, pz * 2.2, 4);
        t = 0.5 + 0.5 * Math.sin(sl * 15 + turbulence * 5.5 + Math.sin(sl * 4.3) * 1.5);
        t = t * 0.85 + n(px * 9, sl * 30, pz * 9, 2) * 0.15;
      } else {
        const v = n(px * 2.6 + 3, sl * 2.6, pz * 2.6, 6);
        t = (v - 0.25) * 1.9;
        if (look.type === 'ice') {
          const cap = Math.max(0, Math.abs(sl) - 0.72) * 4;
          t = Math.min(1, t * 0.8 + 0.25 + cap);
        }
        if (look.type === 'city') {
          const grid = n(px * 40, sl * 40, pz * 40, 2);
          if (grid > 0.55 && v > 0.42) light = (grid - 0.55) * 4;
        }
        if (look.hot) {
          const crack = Math.abs(n(px * 5 + 9, sl * 5, pz * 5, 4) - 0.5);
          if (crack < 0.03) light = 1 - crack / 0.03;
        }
      }
      const [a, b, f] = pick(t);
      const o = (y * width + x) * 4;
      image.data[o] = (a.r + (b.r - a.r) * f) * 255;
      image.data[o + 1] = (a.g + (b.g - a.g) * f) * 255;
      image.data[o + 2] = (a.b + (b.b - a.b) * f) * 255;
      image.data[o + 3] = 255;
      if (glow) {
        const l = Math.min(1, light);
        glow.data[o] = hot.r * 255 * l;
        glow.data[o + 1] = hot.g * 255 * l;
        glow.data[o + 2] = hot.b * 255 * l;
        glow.data[o + 3] = 255;
      }
    }
  }
  cx.putImageData(image, 0, 0);
  const result = { map: new THREE.CanvasTexture(color), emissive: null };
  result.map.colorSpace = THREE.SRGBColorSpace;
  result.map.anisotropy = 4;
  if (glow) {
    lights.getContext('2d').putImageData(glow, 0, 0);
    result.emissive = new THREE.CanvasTexture(lights);
    result.emissive.colorSpace = THREE.SRGBColorSpace;
  }
  textures.set(id, result);
  return result;
}

let glowTexture = null;
/** Soft round light, for stars and glows. */
function glow() {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

function glowSprite(color, scale, opacity = 1) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glow(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sprite.scale.setScalar(scale);
  return sprite;
}

/** Thin glowing shell around a world, brighter at its rim. */
function atmosphere(radius, color, strength = 1) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.045, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) }, strength: { value: strength } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-p.xyz);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform vec3 color;
        uniform float strength;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          float rim = 1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0);
          gl_FragColor = vec4(color * pow(rim, 3.0) * 1.3 * strength, 1.0);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
}

/** Line whose dashes run along it (jump lanes, the route): `time` moves them. */
function flowMaterial(color, { dash = 1.2, gap = 0.8, speed = 2, opacity = 0.9 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color) }, time: { value: 0 },
      dash: { value: dash }, gap: { value: gap }, speed: { value: speed }, opacity: { value: opacity },
    },
    vertexShader: `
      attribute float lineDistance;
      varying float vDistance;
      void main() {
        vDistance = lineDistance;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 color;
      uniform float time, dash, gap, speed, opacity;
      varying float vDistance;
      void main() {
        if (mod(vDistance - time * speed, dash + gap) > dash) discard;
        gl_FragColor = vec4(color, opacity);
      }`,
    transparent: true, depthWrite: false,
  });
}

function ring(radius, color = CYAN, opacity = 0.22, segments = 160) {
  const points = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  );
}

/** A small station, original shape: a hub inside a ring. */
function stationMesh(scale = 1, color = '#9fd3ff') {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: '#c9d4e2', metalness: 0.5, roughness: 0.45, emissive: color, emissiveIntensity: 0.35 });
  group.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.32 * scale), material));
  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.62 * scale, 0.07 * scale, 8, 32), material);
  torus.rotation.x = Math.PI / 2;
  group.add(torus);
  return group;
}

// MARK: - Layout helpers

/** Where systems sit in the universe view. Known ones keep their place relative to each other. */
const UNIVERSE = { stanton: [0, 0, 0], pyro: [-38, 4, 14], nyx: [26, -4, 28], terra: [16, 3, -32], magnus: [-26, -2, -30] };

function universePosition(name) {
  const known = UNIVERSE[key(name)];
  if (known) return new THREE.Vector3(...known);
  const a = unit(name) * Math.PI * 2;
  return new THREE.Vector3(Math.cos(a) * 52, (unit(`${name}y`) - 0.5) * 10, Math.sin(a) * 52);
}

/** The node a place is drawn in: its planet or moon, or the system for the Lagrange points and jump points. */
export function viewFor(catalog, id) {
  for (let n = id ? catalog.byId.get(id) : null; n; n = catalog.byId.get(n.parent)) {
    if (BODIES.has(n.kind)) return n.id;
    if (n.kind === 'station' && (n.lagrange || n.gateway)) {
      return catalog.path(n.id).find((p) => p.kind === 'system')?.id ?? null;
    }
  }
  return null;
}

/** The short name of a Lagrange station ("HUR-L1 Green Glade Station" → "HUR-L1"). */
function shortName(node) {
  const code = /^([A-Z]{3}-L\d)\b/.exec(node.name);
  return code ? code[1] : node.alias || node.name;
}

/** Belts drawn when the catalog names them: planet order they lie outside of. */
const BELTS = { aaronhalo: 2 };
const UP = new THREE.Vector3(0, 1, 0);

/** A ring of rocks, thicker in the middle. */
function asteroidBelt(radius, width, seed) {
  const rnd = random(seed);
  const count = 1800;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const r = radius + (rnd() + rnd() + rnd() - 1.5) * width;
    positions.set([Math.cos(a) * r, (rnd() - 0.5) * width * 0.25, Math.sin(a) * r], i * 3);
    const shade = 0.35 + rnd() * 0.45;
    colors.set([shade * 1.05, shade, shade * 0.9], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.18, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
}

const PRIORITY = { system: 9, planet: 8, moon: 7, city: 6, belt: 6, station: 5, gateway: 5, outpost: 3, poi: 1 };

// MARK: - The map

export class StarMap {
  /**
   * @param {HTMLElement} container where the canvas and the labels go
   * @param {{open(id): void, select(id|null): void}} handlers what a tap on the map does
   */
  constructor(container, handlers) {
    this.container = container;
    this.handlers = handlers;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setClearColor('#03060c');
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);
    this.labels = document.createElement('div');
    this.labels.className = 'sm-labels';
    container.appendChild(this.labels);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 4000);
    this.camera.position.set(0, 60, 90);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    // One finger turns, two fingers pinch to zoom and slide to move (right button with a mouse).
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.rotateSpeed = 0.6;
    this.controls.zoomSpeed = 0.9;
    this.controls.addEventListener('start', () => {
      this.follow = null; // the player takes the camera
      this.tween = null;
    });
    this.scene.add(this.starfield());

    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.items = [];
    this.byId = new Map();
    this.time = 0;
    this.paused = false;
    this.state = {};
    this.clock = new THREE.Clock();
    this.tmp = new THREE.Vector3();
    this.tmpReach = new THREE.Vector3();

    this.routeLine = null;
    this.onPointerDown = (e) => { this.down = { x: e.clientX, y: e.clientY }; };
    this.onPointerUp = (e) => this.tap(e);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.resize = this.resize.bind(this);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(container);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.clear();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labels.remove();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.size = { w, h };
  }

  /** Thousands of faint stars far away, a few tinted. */
  starfield() {
    const rnd = random(7);
    const count = 2600;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const tints = ['#ffffff', '#cfe0ff', '#ffe6c4', '#a9c8ff'].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = 900 + rnd() * 600;
      const s = Math.sqrt(1 - u * u);
      positions.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3);
      const c = tints[Math.floor(rnd() * tints.length)].clone().multiplyScalar(0.35 + rnd() * 0.65);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return new THREE.Points(geometry, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
  }

  // MARK: State from the app

  setCatalog(catalog) {
    if (catalog === this.catalog) return;
    this.catalog = catalog;
    this.viewId = undefined;
    this.update(this.state);
  }

  /**
   * view: node shown (null: universe); selected: place picked; here: where the player is;
   * dest: the quantum destination; favorites: Set of starred ids; paused: orbits stopped.
   */
  update(state) {
    const previous = this.state;
    this.state = state;
    this.paused = !!state.paused;
    if (!this.catalog) return;
    if (state.view !== this.viewId) this.go(state.view ?? null);
    else if (state.selected !== previous.selected) this.aim();
    this.mark();
  }

  /** Recenters the camera on the current view. */
  recenter() {
    this.follow = null;
    if (this.view) this.fly(this.frameOf(), 900);
    if (this.state.selected) this.aim();
  }

  // MARK: Levels

  clear() {
    this.world.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && !o.isSprite) o.material.dispose();
    });
    this.world.clear();
    this.labels.replaceChildren();
    this.items = [];
    this.byId = new Map();
    this.routeLine = null;
    this.flows = [];
    this.spinners = [];
  }

  /** Goes to another level: flies into the planet tapped, or back out of it. */
  go(viewId) {
    this.labels.classList.remove('moving');
    const from = this.view;
    const into = from && viewId ? this.byId.get(viewId) : null;
    this.viewId = viewId;
    if (into?.radius) {
      // Fly to the world in this level, then swap to its own level, the camera as close as it was.
      const target = into.pos(new THREE.Vector3());
      const dir = this.camera.position.clone().sub(this.controls.target).normalize();
      const end = { target, position: target.clone().add(dir.multiplyScalar(into.radius * 3.2)) };
      this.labels.classList.add('moving');
      this.fly(end, 700, () => {
        const ratio = this.camera.position.distanceTo(this.controls.target) / into.radius;
        this.build(viewId);
        const frame = this.frameOf();
        const d = frame.position.clone().sub(frame.target).normalize();
        this.place({ target: frame.target, position: frame.target.clone().add(d.multiplyScalar(this.view.radius * ratio)) });
        this.fly(frame, 1100);
        this.labels.classList.remove('moving');
        this.aim();
      });
      return;
    }
    const old = from?.id;
    this.build(viewId);
    const back = old ? this.byId.get(old) : null;
    const frame = this.frameOf();
    if (back?.radius && from.radius) {
      // Back out: start right at the world we leave, then pull away.
      const ratio = this.camera.position.distanceTo(this.controls.target) / from.radius;
      const p = back.pos(new THREE.Vector3());
      const d = frame.position.clone().sub(frame.target).normalize();
      this.place({ target: p, position: p.clone().add(d.multiplyScalar(back.radius * Math.min(ratio, 6))) });
      this.fly(frame, 1200);
    } else {
      const d = frame.position.clone().sub(frame.target);
      this.place({ target: frame.target, position: frame.target.clone().add(d.multiplyScalar(1.7)) });
      this.fly(frame, 1300);
    }
    this.aim();
  }

  build(viewId) {
    this.clear();
    const node = viewId ? this.catalog.byId.get(viewId) : null;
    if (!node) this.view = this.universe();
    else if (node.kind === 'system') this.view = this.system(node);
    else this.view = this.body(node);
    this.view.id = viewId;
    this.view.update(this.time, 0); // positions right away, for the camera
    this.measure = true;
    this.mark();
  }

  kids(id, kind) {
    return (this.catalog.children.get(id) ?? []).filter((n) => !kind || n.kind === kind);
  }

  /** A tappable thing of the level, with its label. */
  add(node, { pos, kind = node.kind, label = node.name, sub = '', radius = 0, surface = null, pick = null, action = 'select', ghost = false }) {
    const el = document.createElement('button');
    el.className = `sm-mark k-${kind}${ghost ? ' ghost' : ''}`;
    el.innerHTML = '<i class="sm-dot"></i><span class="lbl"><b></b><small></small></span>';
    el.querySelector('b').textContent = label;
    el.querySelector('small').textContent = sub;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!ghost) this.activate(item);
    });
    this.labels.appendChild(el);
    const item = { id: node?.id ?? `ghost:${label}`, node, kind, pos, radius, surface, action, el, ghost, width: 0, shown: null, text: null, flags: '' };
    if (pick) {
      pick.traverse((o) => { o.userData.item = item; });
      item.pick = pick;
    }
    this.items.push(item);
    if (node) this.byId.set(node.id, item);
    return item;
  }

  activate(item) {
    if (item.action === 'open') this.handlers.open(item.id);
    else this.handlers.select(item.id);
  }

  /** Systems as stars, joined by their jump lanes. */
  universe() {
    const systems = this.kids(null, 'system');
    const where = new Map();
    const grid = new THREE.PolarGridHelper(80, 12, 6, 96, 0x1c3550, 0x10233a);
    grid.material.transparent = true;
    grid.material.opacity = 0.5;
    grid.position.y = -8;
    this.world.add(grid);
    const lanes = new Set();
    const ghosts = new Map();
    for (const sys of systems) {
      const p = universePosition(sys.name);
      where.set(key(sys.name), p);
      const color = starColor(sys);
      const star = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 16), new THREE.MeshBasicMaterial({ color }));
      star.position.copy(p);
      const halo = glowSprite(color, 16, 0.9);
      halo.position.copy(p);
      this.world.add(star, halo);
      this.spinners.push({ pulse: halo, base: 16, phase: unit(sys.id) * 6 });
      const planets = this.kids(sys.id, 'planet').length;
      this.add(sys, { pos: (v) => v.copy(p), sub: `${planets} planète${planets > 1 ? 's' : ''} · ${this.catalog.below.get(sys.id)} lieux`, radius: 1.6, pick: star, action: 'open' });
      for (const gate of this.kids(sys.id, 'station').filter((n) => n.gateway)) {
        lanes.add([key(sys.name), key(gate.gateway)].sort().join('|'));
        if (!systems.some((s) => key(s.name) === key(gate.gateway))) ghosts.set(key(gate.gateway), gate.gateway);
      }
    }
    for (const [k, name] of ghosts) {
      // Reached by a jump point but not in the game's catalog yet (e.g. Terra): drawn dim.
      const p = universePosition(name);
      where.set(k, p);
      const star = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#56657a' }));
      star.position.copy(p);
      const halo = glowSprite('#56657a', 8, 0.5);
      halo.position.copy(p);
      this.world.add(star, halo);
      this.add(null, { pos: (v) => v.copy(p), kind: 'system', label: name, sub: 'Pas encore dans le jeu', ghost: true });
    }
    for (const lane of lanes) {
      const [a, b] = lane.split('|').map((k) => where.get(k));
      if (!a || !b) continue;
      const mid = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, a.distanceTo(b) * 0.12, 0));
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(64));
      const base = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: '#2f6f9f', transparent: true, opacity: 0.35 }));
      const flow = new THREE.Line(geometry.clone(), flowMaterial('#7fd0ff', { dash: 1.4, gap: 2.2, speed: 3 }));
      flow.computeLineDistances();
      this.world.add(base, flow);
      this.flows.push(flow.material);
    }
    const all = [...where.values()];
    const center = all.reduce((c, p) => c.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, all.length));
    const reach = Math.max(20, ...all.map((p) => p.distanceTo(center))) + 8;
    return { radius: 0, fit: { center, reach, elevation: 0.62 }, min: 25, max: 300, update() {} };
  }

  /** A star with its planets on their orbits, the Lagrange stations and the jump points. */
  system(sys) {
    const color = new THREE.Color(starColor(sys));
    const star = new THREE.Mesh(new THREE.SphereGeometry(3.2, 48, 32), new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color('#ffffff'), 0.35) }));
    const inner = glowSprite(color, 22, 1);
    const corona = glowSprite(color, 70, 0.28);
    this.world.add(star, inner, corona, new THREE.AmbientLight('#5a6c90', 0.9));
    const light = new THREE.PointLight(color, 3.2, 0, 0);
    this.world.add(light);
    this.spinners.push({ pulse: inner, base: 22, phase: 0 }, { pulse: corona, base: 70, phase: 2 });
    this.add(sys, { pos: (v) => v.set(0, 0, 0), kind: 'star', label: sys.name, sub: 'Étoile', radius: 3.2, pick: star, action: 'none' });

    const planets = this.kids(sys.id, 'planet');
    const orbits = [];
    planets.forEach((planet, i) => {
      const r = 18 + i * 11;
      const look = lookOf(planet);
      const size = look.size ?? 1.3;
      const { map, emissive } = surface(planet, look, 256);
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(size, 48, 32),
        new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0, emissiveMap: emissive, emissive: emissive ? '#ffffff' : '#000000', emissiveIntensity: emissive ? 0.8 : 0 }),
      );
      pivot.add(mesh);
      if (look.atmo) pivot.add(atmosphere(size, look.atmo, 0.9));
      // Its moons as small dots going round it (they get names one level down).
      const moons = this.kids(planet.id, 'moon');
      const moonDots = moons.map((m, j) => {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: lookOf(m).colors[2], roughness: 1 }));
        pivot.add(dot);
        return { dot, r: size + 1.1 + j * 0.55, w: 1.4 / (1 + j * 0.5), a: unit(m.id) * 6.28 };
      });
      this.world.add(pivot);
      const ringLine = ring(r);
      this.world.add(ringLine);
      const orbit = { r, a: unit(planet.id) * Math.PI * 2, w: (Math.PI * 2) / (70 * (r / 18) ** 1.5), pivot, mesh, moonDots, ring: ringLine };
      orbits.push(orbit);
      const lands = this.catalog.below.get(planet.id);
      this.add(planet, {
        pos: (v) => v.copy(pivot.position), sub: `${moons.length ? `${moons.length} lune${moons.length > 1 ? 's' : ''} · ` : ''}${lands} lieux`,
        radius: size, pick: pivot, action: 'open',
      });
      this.byId.get(planet.id).orbit = orbit;

      // Lagrange stations, grouped by point.
      const byPoint = new Map();
      for (const st of this.kids(planet.id, 'station').filter((n) => n.lagrange)) {
        if (!byPoint.has(st.lagrange)) byPoint.set(st.lagrange, []);
        byPoint.get(st.lagrange).push(st);
      }
      for (const [point, list] of byPoint) {
        const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), new THREE.MeshBasicMaterial({ color: '#62c2ff', wireframe: true, transparent: true, opacity: 0.5 }));
        this.world.add(marker);
        orbit.points ??= [];
        orbit.points.push({ point, marker });
        list.forEach((st, k) => {
          const mesh3 = stationMesh(0.9);
          this.world.add(mesh3);
          const offset = list.length > 1 ? (k / list.length) * Math.PI * 2 : 0;
          const spot = { point, mesh: mesh3, offset, spread: list.length > 1 ? 1.3 : 0 };
          orbit.stations ??= [];
          orbit.stations.push(spot);
          this.add(st, { pos: (v) => v.copy(mesh3.position), kind: 'station', label: shortName(st), sub: `L${point} · ${planet.name}`, radius: 0.6, pick: mesh3 });
        });
      }
    });
    const outer = 18 + Math.max(0, planets.length - 1) * 11;

    // Jump points at the edge, toward the system they lead to.
    const here = universePosition(sys.name);
    for (const gate of this.kids(sys.id, 'station').filter((n) => n.gateway)) {
      const d = universePosition(gate.gateway).sub(here);
      const a = Math.atan2(d.z, d.x);
      const r = outer + 18;
      const p = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      const portal = new THREE.Group();
      const torus = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 12, 48), new THREE.MeshBasicMaterial({ color: '#8fd8ff' }));
      const inner2 = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), new THREE.MeshBasicMaterial({ color: '#1b4f8f', transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      portal.add(torus, inner2, glowSprite('#5fb8ff', 7, 0.6));
      portal.position.copy(p);
      portal.lookAt(0, 0, 0);
      this.world.add(portal);
      this.spinners.push({ spin: torus, speed: 0.6 });
      const lane = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([p.clone().multiplyScalar(0.72), p.clone().multiplyScalar(1.6)]),
        flowMaterial('#7fd0ff', { dash: 0.8, gap: 1.4, speed: 2.5, opacity: 0.6 }),
      );
      lane.computeLineDistances();
      this.world.add(lane);
      this.flows.push(lane.material);
      this.add(gate, { pos: (v) => v.copy(p), kind: 'gateway', label: `Portail ${gate.gateway}`, sub: 'Point de saut', radius: 1.5, pick: portal });
    }

    // Asteroid belts named in the catalog (Aaron Halo, between Crusader and ArcCorp).
    const loose = this.kids(sys.id).filter((n) => !BODIES.has(n.kind) && !n.gateway);
    const belts = [];
    for (const n of loose) {
      const inner = BELTS[key(n.name)];
      if (!inner || planets.length <= inner) continue;
      const r = 18 + (inner - 0.5) * 11;
      const belt = asteroidBelt(r, 3.2, hash(n.id));
      this.world.add(belt);
      belts.push(belt);
      const a = unit(n.id) * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      this.add(n, { pos: (v) => v.copy(p).applyAxisAngle(UP, belt.rotation.y), kind: 'belt', sub: 'Ceinture d’astéroïdes', radius: 1 });
    }

    // Other places of the system without a planet (deep-space stations, Levski…), on a ring of their own.
    const others = loose.filter((n) => !BELTS[key(n.name)]);
    if (others.length) this.world.add(ring(outer + 8, CYAN, 0.08));
    others.forEach((n) => {
      const a = unit(n.id) * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * (outer + 8), (unit(`${n.id}y`) - 0.5) * 3, Math.sin(a) * (outer + 8));
      const mesh = stationMesh(0.8, '#ffd38a');
      mesh.position.copy(p);
      this.world.add(mesh);
      this.add(n, { pos: (v) => v.copy(p), sub: n.detail || '', radius: 0.6, pick: mesh }).minor = true;
    });

    const spot = new THREE.Vector3();
    const span = outer + (this.kids(sys.id, 'station').some((n) => n.gateway) ? 22 : 10);
    return {
      radius: 3.2,
      fit: { center: new THREE.Vector3(0, 0, 0), reach: span, elevation: 0.72 },
      min: 8, max: span * 5,
      near: 30,
      update: (t, dt) => {
        for (const b of belts) b.rotation.y = -t * 0.004;
        for (const o of orbits) {
          const a = o.a + o.w * t;
          o.pivot.position.set(Math.cos(a) * o.r, 0, Math.sin(a) * o.r);
          o.mesh.rotation.y += dt * 0.25;
          for (const m of o.moonDots) {
            const b = m.a + m.w * t;
            m.dot.position.set(Math.cos(b) * m.r, Math.sin(b * 0.7) * 0.15, Math.sin(b) * m.r);
          }
          const at = (point, v) => {
            const angle = { 1: a, 2: a, 3: a + Math.PI, 4: a + Math.PI / 3, 5: a - Math.PI / 3 }[point];
            const r = point === 1 ? o.r - 4 : point === 2 ? o.r + 4 : o.r;
            return v.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
          };
          for (const p of o.points ?? []) {
            at(p.point, p.marker.position);
            p.marker.rotation.y = t * 0.5;
          }
          for (const s of o.stations ?? []) {
            at(s.point, spot);
            s.mesh.position.set(spot.x + Math.cos(s.offset + t * 0.2) * s.spread, spot.y + (s.spread ? 0.4 : 0), spot.z + Math.sin(s.offset + t * 0.2) * s.spread);
            s.mesh.rotation.y = t * 0.4;
          }
        }
      },
    };
  }

  /** A planet or a moon: the world turning, its moons, its stations, and its places on the ground. */
  body(node) {
    const look = lookOf(node);
    const moon = node.kind === 'moon';
    const R = moon ? 3.4 : look.type === 'gas' ? 5.8 : 5;
    const sun = new THREE.Vector3(-0.5, 0.38, 0.78).normalize();
    const light = new THREE.DirectionalLight('#fff3df', 2.6);
    light.position.copy(sun).multiplyScalar(100);
    this.world.add(light, new THREE.AmbientLight('#5a6a8c', 0.32), new THREE.HemisphereLight('#2a3d5c', '#05070c', 0.25));
    // The system's star, far away in the direction of the light.
    const system = this.catalog.path(node.id).find((p) => p.kind === 'system');
    if (system) {
      const s = glowSprite(starColor(system), 120, 0.85);
      s.position.copy(sun).multiplyScalar(700);
      this.world.add(s);
    }

    const tilt = new THREE.Group();
    tilt.rotation.z = (unit(`${node.id}tilt`) - 0.5) * 0.5;
    const spin = new THREE.Group();
    tilt.add(spin);
    const { map, emissive } = surface(node, look, 1024);
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(R, 128, 96),
      new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, emissiveMap: emissive, emissive: emissive ? '#ffffff' : '#000000', emissiveIntensity: emissive ? 1 : 0 }),
    );
    spin.add(globe);
    if (look.atmo) tilt.add(atmosphere(R, look.atmo, 1.1));
    if (look.type === 'gas' && !moon) {
      // A faint ring for the gas giants.
      const band = new THREE.Mesh(
        new THREE.RingGeometry(R * 1.35, R * 1.9, 128),
        new THREE.MeshBasicMaterial({ color: look.colors[3], transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
      );
      band.rotation.x = Math.PI / 2;
      tilt.add(band);
    }
    this.world.add(tilt);
    this.add(node, { pos: (v) => v.set(0, 0, 0), kind: `${node.kind} self`, sub: '', radius: R, pick: globe, action: 'none' });

    // Places on the ground. A place under another (a point of interest of an outpost) sits next to it.
    const ground = [];
    const coords = new Map();
    const visit = (parent) => {
      for (const n of this.catalog.children.get(parent) ?? []) {
        if (BODIES.has(n.kind) || n.kind === 'station') continue;
        let lat, lon;
        const near = coords.get(parent);
        if (near) {
          const a = unit(n.id) * Math.PI * 2;
          lat = near.lat + Math.sin(a) * 0.05;
          lon = near.lon + Math.cos(a) * 0.05 / Math.max(0.3, Math.cos(near.lat));
        } else {
          lat = Math.asin(unit(`${n.id}lat`) * 1.7 - 0.85);
          lon = unit(`${n.id}lon`) * Math.PI * 2;
        }
        coords.set(n.id, { lat, lon });
        ground.push(n);
        visit(n.id);
      }
    };
    visit(node.id);
    for (const n of ground) {
      const { lat, lon } = coords.get(n.id);
      const anchor = new THREE.Object3D();
      anchor.position.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).multiplyScalar(R * 1.004);
      spin.add(anchor);
      if (n.kind === 'city') {
        // Cities glow on the ground, so they show on the night side too.
        const g = glowSprite('#ffcf7a', 1.6, 0.9);
        anchor.add(g);
      }
      const normal = new THREE.Vector3();
      this.add(n, {
        pos: (v) => anchor.getWorldPosition(v),
        sub: n.detail || '',
        surface: (v) => normal.copy(anchor.getWorldPosition(v)).normalize(),
      });
    }

    // Stations in orbit (Everus Harbor, Grim HEX…).
    const stations = this.kids(node.id, 'station').filter((n) => !n.lagrange && !n.gateway);
    const orbiters = stations.map((st, i) => {
      const plane = new THREE.Group();
      plane.rotation.x = (unit(`${st.id}inc`) - 0.5) * 0.9;
      plane.rotation.y = unit(`${st.id}node`) * Math.PI;
      const r = R * 1.45 + i * 0.9;
      plane.add(ring(r, CYAN, 0.16, 96));
      const mesh = stationMesh(1.1);
      plane.add(mesh);
      this.world.add(plane);
      this.add(st, { pos: (v) => mesh.getWorldPosition(v), sub: 'Station orbitale', radius: 0.7, pick: mesh });
      return { mesh, r, a: unit(st.id) * 6.28, w: (Math.PI * 2) / (40 + i * 12) };
    });

    // Moons.
    const moons = this.kids(node.id, 'moon').map((m, j) => {
      const r = R * 1.95 + j * 2.8;
      const ml = lookOf(m);
      const size = 0.9 + unit(m.id) * 0.45;
      const plane = new THREE.Group();
      plane.rotation.x = (unit(`${m.id}inc`) - 0.5) * 0.18;
      plane.add(ring(r, CYAN, 0.2));
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 40, 28), new THREE.MeshStandardMaterial({ map: surface(m, ml, 256).map, roughness: 1 }));
      plane.add(mesh);
      if (ml.atmo) mesh.add(atmosphere(size, ml.atmo, 0.8));
      this.world.add(plane);
      this.add(m, { pos: (v) => mesh.getWorldPosition(v), sub: `${this.catalog.below.get(m.id)} lieux`, radius: size, pick: mesh, action: 'open' });
      return { mesh, r, a: unit(m.id) * 6.28, w: (Math.PI * 2) / (90 * (r / (R * 1.95)) ** 1.5) };
    });
    const outer = moons.length ? moons[moons.length - 1].r + 1.5 : R * 1.45 + stations.length * 0.9 + 1;
    return {
      radius: R,
      spin,
      fit: { center: new THREE.Vector3(0, 0, 0), reach: Math.max(R * 1.7, outer * 0.85), elevation: 0.42, side: 0.25 },
      min: R * 1.35, max: Math.max(outer * 5, R * 12),
      update: (t, dt) => {
        spin.rotation.y += dt * ((Math.PI * 2) / 300);
        for (const o of orbiters) {
          const a = o.a + o.w * t;
          o.mesh.position.set(Math.cos(a) * o.r, 0, Math.sin(a) * o.r);
          o.mesh.rotation.y = t * 0.6;
        }
        for (const m of moons) {
          const a = m.a + m.w * t;
          m.mesh.position.set(Math.cos(a) * m.r, 0, Math.sin(a) * m.r);
          m.mesh.rotation.y += dt * 0.1;
        }
      },
    };
  }

  // MARK: Camera

  /** Camera that fits the whole level on screen, whatever the shape of the screen. */
  frameOf() {
    const { center, reach, elevation, side = 0 } = this.view.fit;
    const half = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const fit = Math.min(half, Math.atan(Math.tan(half) * this.camera.aspect));
    const dist = (reach / Math.sin(fit)) * 0.92;
    const dir = new THREE.Vector3(side, Math.sin(elevation), Math.cos(elevation)).normalize();
    return { target: center.clone(), position: center.clone().add(dir.multiplyScalar(dist)) };
  }

  /** Moving with two fingers stops a little past the edge of the level, so it can't get lost. */
  keepInReach() {
    const fit = this.view?.fit;
    if (!fit) return;
    const offset = this.tmpReach.copy(this.controls.target).sub(fit.center);
    const limit = fit.reach * 1.5;
    const over = offset.length() - limit;
    if (over <= 0) return;
    offset.setLength(-over);
    this.controls.target.add(offset);
    this.camera.position.add(offset);
  }

  place({ target, position }) {
    this.controls.target.copy(target);
    this.camera.position.copy(position);
    this.controls.minDistance = this.view?.min ?? 1;
    this.controls.maxDistance = this.view?.max ?? 1000;
    this.controls.update();
  }

  /** Eases the camera to a target and position. */
  fly(end, ms, done) {
    this.controls.minDistance = 0.1;
    this.controls.maxDistance = 1e5;
    this.tween = {
      from: { target: this.controls.target.clone(), position: this.camera.position.clone() },
      end, ms, start: performance.now(), done,
    };
  }

  /** Brings the place picked into view (and keeps it there while it moves). */
  aim() {
    const item = this.state.selected ? this.byId.get(this.state.selected) : null;
    if (!item || !this.view) {
      this.follow = null;
      return;
    }
    const p = item.pos(new THREE.Vector3());
    if (item.surface) {
      // On the ground: turn round the world to face it.
      const dist = this.view.radius * 2.6;
      const n = item.surface(new THREE.Vector3());
      const up = new THREE.Vector3(0, 1, 0);
      const dir = n.clone().multiplyScalar(0.92).add(up.multiplyScalar(0.25)).normalize();
      this.follow = null;
      this.fly({ target: new THREE.Vector3(0, 0, 0), position: dir.multiplyScalar(dist) }, 1100);
      return;
    }
    if (item.kind === 'star' || item.id === this.view.id) return;
    const dist = Math.max(item.radius * 12, this.view.radius * 4, 14);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    dir.y = Math.max(dir.y, 0.35);
    dir.normalize();
    this.fly({ target: p, position: p.clone().add(dir.multiplyScalar(dist)) }, 1000, () => { this.follow = item; });
  }

  // MARK: Marks (selected, here, destination, favorites)

  mark() {
    const s = this.state;
    const rep = (id) => {
      // The thing of this level that stands for a place (Lorville → Hurston in the system view).
      for (let n = id ? this.catalog.byId.get(id) : null; n; n = this.catalog.byId.get(n.parent)) {
        // Only "in this system" (in quantum travel): too vague to mark the star.
        if (n.id === this.view?.id && n.kind === 'system') return null;
        if (this.byId.has(n.id)) return n.id;
      }
      return null;
    };
    const here = rep(s.here);
    const dest = rep(s.dest);
    this.marks = { here, dest };
    for (const item of this.items) {
      const flags = [
        item.id === s.selected && 'sel',
        item.id === here && 'here',
        item.id === dest && 'dest',
        item.node && s.favorites?.has(item.id) && 'fav',
      ].filter(Boolean).join(' ');
      if (flags !== item.flags) {
        item.el.className = `sm-mark k-${item.kind}${item.ghost ? ' ghost' : ''} ${flags}`;
        item.flags = flags;
        item.width = 0; // a badge changes its width
      }
      item.priority = (PRIORITY[item.kind.split(' ')[0]] ?? 2)
        + (item.id === s.selected ? 100 : 0) + (item.id === here || item.id === dest ? 50 : 0) + (flags.includes('fav') ? 10 : 0);
    }
    this.sorted = [...this.items].sort((a, b) => b.priority - a.priority);
    // The route to the quantum destination, when both ends are in this level.
    if (this.routeLine) {
      this.world.remove(this.routeLine, this.routeLine.userData.comet);
      this.routeLine.geometry.dispose();
      this.routeLine.material.dispose();
      this.routeLine = null;
    }
    if (here && dest && here !== dest) {
      const line = new THREE.Line(new THREE.BufferGeometry(), flowMaterial('#c792ff', { dash: 0.6, gap: 0.45, speed: 1.6, opacity: 0.95 }));
      line.frustumCulled = false;
      // A light running along it, from here to the destination.
      const comet = glowSprite('#d9b8ff', 1, 1);
      line.userData = { from: this.byId.get(here), to: this.byId.get(dest), comet };
      this.routeLine = line;
      this.world.add(line, comet);
    }
  }

  updateRoute() {
    const line = this.routeLine;
    if (!line) return;
    const { from, to } = line.userData;
    const a = from.pos(new THREE.Vector3());
    const b = to.pos(new THREE.Vector3());
    const points = [];
    if (from.surface && to.surface) {
      // Both on the ground: follow the curve of the world.
      const r = this.view.radius * 1.02;
      const na = a.clone().normalize(), nb = b.clone().normalize();
      const angle = na.angleTo(nb);
      const lift = Math.min(0.25, angle * 0.15);
      for (let i = 0; i <= 48; i++) {
        const t = i / 48;
        const p = na.clone().lerp(nb, t).normalize();
        points.push(p.multiplyScalar(r * (1 + Math.sin(Math.PI * t) * lift)));
      }
    } else {
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y += a.distanceTo(b) * 0.15;
      points.push(...new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(40));
    }
    line.geometry.setFromPoints(points);
    line.computeLineDistances();
    const k = ((performance.now() / 2600) % 1) * (points.length - 1);
    const i = Math.floor(k);
    const comet = line.userData.comet;
    comet.position.lerpVectors(points[i], points[Math.min(i + 1, points.length - 1)], k - i);
    comet.scale.setScalar(Math.max(0.6, a.distanceTo(b) * 0.06));
    comet.material.opacity = Math.sin((k / (points.length - 1)) * Math.PI);
  }

  // MARK: Taps

  tap(e) {
    if (!this.down || Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 8) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    // Nearest mark on screen first (easier with a finger), then the 3D shapes.
    let best = null, bestD = 26;
    for (const item of this.items) {
      if (!item.shown || item.ghost) continue;
      const d = Math.hypot(item.sx - x, item.sy - y);
      if (d < bestD) { best = item; bestD = d; }
    }
    if (!best) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1), this.camera);
      const picks = this.items.filter((i) => i.pick).map((i) => i.pick);
      const hit = ray.intersectObjects(picks, true).find((h) => h.object.userData.item);
      best = hit?.object.userData.item ?? null;
    }
    if (best && best.action !== 'none') this.activate(best);
    else this.handlers.select(null);
  }

  // MARK: Frame

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.paused) this.time += dt;
    const now = performance.now();
    if (this.view) this.view.update(this.time, this.paused ? 0 : dt);
    for (const f of this.flows ?? []) f.uniforms.time.value = now / 1000;
    for (const s of this.spinners ?? []) {
      if (s.pulse) s.pulse.scale.setScalar(s.base * (1 + Math.sin(now / 900 + s.phase) * 0.04));
      if (s.spin) s.spin.rotation.z += dt * s.speed;
    }

    if (this.tween) {
      const tw = this.tween;
      const k = Math.min(1, (now - tw.start) / tw.ms);
      const e = ease(k);
      this.controls.target.lerpVectors(tw.from.target, tw.end.target, e);
      this.camera.position.lerpVectors(tw.from.position, tw.end.position, e);
      if (k >= 1) {
        this.tween = null;
        this.controls.minDistance = this.view?.min ?? 1;
        this.controls.maxDistance = this.view?.max ?? 1000;
        tw.done?.();
      }
    } else if (this.follow && this.byId.get(this.follow.id) === this.follow) {
      // Keep a moving station in the middle.
      const p = this.follow.pos(this.tmp);
      const delta = p.clone().sub(this.controls.target);
      this.controls.target.add(delta);
      this.camera.position.add(delta);
    }
    if (!this.tween) this.keepInReach();
    this.controls.update();
    this.updateRoute();
    this.renderer.render(this.scene, this.camera);
    this.layout();
  }

  /** Puts each label over its thing; hides those behind a world or in the way of a more important one. */
  layout() {
    if (!this.size || !this.sorted) return;
    const { w, h } = this.size;
    if (this.measure) {
      for (const item of this.items) item.width = 0;
      this.measure = false;
    }
    const placed = [];
    const v = new THREE.Vector3();
    const toCamera = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const center = this.view?.id ? this.byId.get(this.view.id) : null;
    for (const item of this.sorted) {
      item.pos(v);
      let visible = true;
      if (item.surface) {
        item.surface(normal);
        toCamera.copy(this.camera.position).sub(v).normalize();
        visible = normal.dot(toCamera) > 0.08;
      }
      v.project(this.camera);
      if (v.z > 1 || v.z < -1) visible = false;
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      if (x < -40 || x > w + 40 || y < -20 || y > h + 20) visible = false;
      if (item === center) visible = false; // the world of this level is named by the map's title
      if (visible !== item.shown) {
        item.el.style.display = visible ? '' : 'none';
        item.shown = visible;
      }
      if (!visible) continue;
      item.sx = x;
      item.sy = y;
      item.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (!item.width) item.width = item.el.querySelector('.lbl').offsetWidth || 60;
      const box = { x: x + 7, y: y - 9, w: item.width, h: 18 };
      const must = item.priority >= 50 || item.flags.includes('fav');
      if (item.minor && !must && this.camera.position.distanceTo(this.tmp.copy(item.pos(this.tmp))) > (this.view.near ?? Infinity)) {
        if (item.text !== false) {
          item.el.classList.add('nolabel');
          item.text = false;
        }
        continue;
      }
      const free = !placed.some((b) => box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y);
      const text = must || free;
      if (text) placed.push(box);
      if (text !== item.text) {
        item.el.classList.toggle('nolabel', !text);
        item.text = text;
      }
    }
  }
}
