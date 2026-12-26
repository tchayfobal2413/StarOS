// Animated 3D Star Map of the Carte page, drawn from the UEX catalog (see explorer.js).
//
// Four levels, the one shown follows the folder open (navfocus.js): the universe (systems and jump lanes),
// a system (its star, planets on their orbits, stations at the Lagrange points, jump points), a planet
// (its moons, orbital stations, and places on the ground) and a moon. Tap a planet to fly into it.
//
// An original schematic drawing, not the game's map (its art isn't licensed for reuse). UEX gives no
// coordinates: orbits are spaced evenly and places sit where their name hashes to. Only the hierarchy and
// the order from the star are real. The worlds are painted in worlds.js, the stations modelled in stations.js.

import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';

import { LoadedModel, MODEL_SIZE, loadShip, studio } from './scene.js';
import { jumpPoint, stationMesh } from './stations.js';
import { Painter, globe, halo, hash, key, lookOf, lump, random, ringMesh, rocks, skyDome, starLook, sunMesh, unit } from './worlds.js';

// MARK: - Small tools

/** The favorites cover the bottom of the map: its center sits this many pixels higher. */
const LIFT = 36;
/** Ways to move: 'io' starts and stops gently; 'in' then 'out' join two moves without a stop between them. */
const EASE = {
  io: (t) => t * t * t * (t * (t * 6 - 15) + 10),
  in: (t) => t * t * (0.6 + 0.4 * t),
  out: (t) => 1 - (1 - t) ** 3,
};
const azimuth = (v) => Math.atan2(v.x, v.z);
/** Direction of the sun in the level of a planet. */
const SUN = new THREE.Vector3(-0.72, 0.34, 0.6).normalize();
const HOLO = '#4fa8ff';
const BODIES = new Set(['system', 'planet', 'moon']);

// MARK: - Looks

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

let streakTexture = null;
/** Thin horizontal streak of light, the reflection of a star in the projector's lens. */
function streak() {
  if (streakTexture) return streakTexture;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 32;
  const g = c.getContext('2d'), image = g.createImageData(512, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 512; x++) {
    const u = Math.abs(x - 255.5) / 256, v = Math.abs(y - 15.5) / 16;
    const a = (1 - u) ** 3 * Math.exp(-v * v * (8 + 60 * u));
    image.data.set([255, 255, 255, 255 * a * Math.max(0, 1 - v * v)], (y * 512 + x) * 4);
  }
  g.putImageData(image, 0, 0);
  streakTexture = new THREE.CanvasTexture(c);
  return streakTexture;
}

function flare(width) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: streak(), color: '#9cc8ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  sprite.scale.set(width, width * 0.045, 1);
  return sprite;
}

/** Line whose dashes run along it (the way out of a jump point): `time` moves them. */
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

const RIBBON = 64;
/**
 * Quantum route: a band of light with arrows running from `a` to `b`, the same width on screen at any distance.
 * The curve is worked out by the GPU, so moving the ends costs nothing. `size`: {value}, of the screen.
 * `ground` 1: it goes round the world at the center instead of through it. along() below is the same curve.
 */
function ribbon(color, size, { width = 5, arch = 0.15, arrows = 1 } = {}) {
  const at = new Float32Array((RIBBON + 1) * 6), index = [];
  for (let i = 0; i <= RIBBON; i++) {
    at.set([i / RIBBON, -1, 0, i / RIBBON, 1, 0], i * 6);
    if (i < RIBBON) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color) }, time: { value: 0 }, a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() },
      ground: { value: 0 }, arch: { value: arch }, width: { value: width }, size, arrows: { value: arrows },
    },
    vertexShader: `
      uniform vec3 a, b; uniform vec2 size; uniform float ground, arch, width;
      varying vec2 vAt; varying float vLength;
      vec4 along(float t) {
        vec3 p;
        if (ground > 0.0) {
          vec3 na = normalize(a), nb = normalize(b);
          float w = acos(clamp(dot(na, nb), -0.9999, 0.9999));
          p = (na * sin((1.0 - t) * w) + nb * sin(t * w)) / sin(w) * mix(length(a), length(b), t) * (1.02 + sin(3.14159 * t) * min(0.25, w * 0.15));
        } else {
          p = mix(a, b, t) + vec3(0.0, 2.0 * t * (1.0 - t) * distance(a, b) * arch, 0.0);
        }
        return projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
      void main() {
        float t = position.x;
        vec4 p = along(t), q = along(t < 0.5 ? t + 0.01 : t - 0.01);
        vec2 d = (q.xy / max(q.w, 0.01) - p.xy / max(p.w, 0.01)) * size * (t < 0.5 ? 1.0 : -1.0);
        d = length(d) > 1e-4 ? normalize(d) : vec2(1.0, 0.0);
        p.xy += vec2(-d.y, d.x) * position.y * width / size * 2.0 * p.w;
        vAt = vec2(t, position.y); vLength = distance(a, b);
        gl_Position = p;
      }`,
    fragmentShader: `
      uniform vec3 color; uniform float time, arrows;
      varying vec2 vAt; varying float vLength;
      void main() {
        float side = abs(vAt.y), count = clamp(vLength * 0.9, 8.0, 34.0);
        float f = fract(vAt.x * count - time * 1.1 + side * 0.35);
        float arrow = smoothstep(0.0, 0.12, f) * smoothstep(0.42, 0.3, f) * smoothstep(1.0, 0.8, side) * arrows;
        float core = exp(-side * side * 14.0) * (0.45 + 0.25 * (1.0 - arrows)), soft = (1.0 - side) * 0.12;
        float head = exp(-mod(time * 0.32 - vAt.x, 1.0) * 9.0) * (1.0 - side);
        float ends = smoothstep(0.0, 0.03, vAt.x) * smoothstep(1.0, 0.97, vAt.x);
        gl_FragColor = vec4(mix(color, vec3(1.0), clamp(head * 0.8 + arrow * 0.25, 0.0, 1.0)), clamp(core + soft + arrow * 0.8 + head, 0.0, 1.0) * ends);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** Point at `t` (0 to 1) of the curve drawn by a ribbon. */
function along({ a, b, ground, arch }, t, out) {
  const A = a.value, B = b.value;
  if (!ground.value) {
    out.lerpVectors(A, B, t);
    out.y += 2 * t * (1 - t) * A.distanceTo(B) * arch.value;
    return out;
  }
  const la = A.length(), lb = B.length(), w = Math.acos(THREE.MathUtils.clamp(A.dot(B) / (la * lb), -0.9999, 0.9999)), s = Math.sin(w);
  out.copy(A).multiplyScalar(Math.sin((1 - t) * w) / s / la).addScaledVector(B, Math.sin(t * w) / s / lb);
  return out.multiplyScalar((la + (lb - la) * t) * (1.02 + Math.sin(Math.PI * t) * Math.min(0.25, w * 0.15)));
}

/** The player's ship on its route while its model isn't there: a dart of light, in a group one ship long. */
function shipMark() {
  const group = new THREE.Group();
  const dart = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  dart.geometry.rotateX(Math.PI / 2); // points to +Z, where lookAt() turns it
  dart.scale.y = 0.45;
  const mark = new THREE.Group();
  mark.add(dart, glowSprite('#b478ff', 5.5, 0.9));
  mark.scale.setScalar(0.17);
  group.add(mark);
  group.userData.mark = mark;
  return group;
}

/** The plane the hologram stands on: spokes (and circles `step` apart) that fade out, and a wave going out from the middle. */
function holoPlane(reach, reveal, step) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(reach, 96), new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(HOLO) }, time: { value: 0 }, reach: { value: reach }, step1: { value: step }, reveal },
    vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 color; uniform float time, reach, step1, reveal; varying vec2 p;
      float thin(float x) { return 1.0 - smoothstep(0.0, 1.2, abs(fract(x - 0.5) - 0.5) / max(fwidth(x), 1e-5)); }
      void main() {
        float r = length(p), k = r / reach, a = atan(p.y, p.x) / 6.2831853 * 24.0;
        float spokes = abs(fwidth(a)) > 1.0 ? 0.0 : thin(a);
        float lines = max(step1 > 0.0 ? thin(r / max(step1, 1e-3)) : 0.0, spokes * smoothstep(0.08, 0.2, k));
        float wave = fract(time / 9.0) * 1.25, open = reveal * 1.3;
        float light = lines * 0.13 + 0.05 * exp(-abs(k - wave) * 26.0) * (0.4 + 3.0 * lines);
        light += (0.5 * lines + 0.12) * exp(-abs(k - open) * 14.0) * step(reveal, 0.999);
        gl_FragColor = vec4(color, light * smoothstep(1.0, 0.55, k) * smoothstep(open + 0.02, open - 0.05, k));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.02;
  mesh.renderOrder = -5;
  return mesh;
}

/** A name written flat on the plane, like the deck names of the ship maps. */
function floorText(text, width) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const g = c.getContext('2d'), letters = [...text.toUpperCase()].join('\u200a\u2009');
  g.font = '600 120px Rajdhani, "Helvetica Neue", Arial, sans-serif';
  const scale = Math.min(1, 980 / g.measureText(letters).width);
  g.setTransform(scale, 0, 0, scale, 512, 80);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText(letters, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.156), new THREE.MeshBasicMaterial({ map, color: HOLO, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true }));
  mesh.material.userData.map = map; // its own texture, freed with it
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/** Sparkling points of a belt, a pixel or two wide from any distance. */
function sparks(geometry, count, color, seed) {
  const rnd = random(seed), kind = new Float32Array(count);
  for (let i = 0; i < count; i++) kind[i] = rnd();
  geometry.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  return new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, time: { value: 0 } },
    vertexShader: `
      attribute float kind; uniform float time; varying float vLight;
      void main() {
        vLight = (0.12 + 0.7 * kind * kind * kind) * (0.7 + 0.3 * sin(time * (0.8 + kind * 2.0) + kind * 90.0));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = 1.5 + 1.8 * kind * kind * kind;
      }`,
    fragmentShader: `
      uniform vec3 color; varying float vLight;
      void main() { gl_FragColor = vec4(color, vLight); 
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}

/** Copy of the last picture, that fades over the next level while it keeps growing: the change can't be seen. */
function veil() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, zoom: { value: 1 }, opacity: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D map; uniform float zoom, opacity; varying vec2 vUv;
      void main() {
        vec2 at = (vUv - 0.5) / zoom + 0.5, edge = smoothstep(vec2(0.5), vec2(zoom < 0.999 ? 0.25 : 0.4999), abs(at - 0.5)); // no hard border once smaller than the screen
        gl_FragColor = vec4(texture2D(map, at).rgb, opacity * edge.x * edge.y);
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  }));
  mesh.renderOrder = 1000;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

/**
 * Orbit: a thin full circle, brighter just behind what goes round it. `material.uniforms.head`: where that is.
 * `reveal`: {value}, how much of it is drawn so far (0 to 1).
 */
function orbitLine(radius, color, strength, reveal, segments = 200) {
  const at = new Float32Array((segments + 1) * 3);
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    at.set([Math.cos(a) * radius, 0, Math.sin(a) * radius], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  return new THREE.Line(geometry, new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, head: { value: 0 }, strength: { value: strength }, reveal },
    vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 color; uniform float head, strength, reveal; varying vec3 p;
      void main() {
        float behind = mod(head - atan(p.z, p.x), 6.2831853) / 6.2831853;
        float drawing = 1.0 - step(1.0, reveal);
        if (behind > reveal + 0.001) discard;
        gl_FragColor = vec4(color, strength * (0.34 + 0.66 * exp(-behind * 5.0)) + drawing * exp(-(reveal - behind) * 40.0));
      }`,
    transparent: true, depthWrite: false,
  }));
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
const BELTS = { aaronhalo: 2, glaciemring: 2, keegerbelt: 3 };
/** Radius of a belt among `count` planets: Nyx may have only its first, both belts are then outside it. */
const beltRadius = (name, count) => ORBIT(Math.min(BELTS[name], count + (name === 'keegerbelt' ? 1 : 0)) - 0.5);
/** Radius of an orbit from its rank (0: the closest). */
const ORBIT = (i) => 18 + i * 11;
const UP = new THREE.Vector3(0, 1, 0);
/** Tilt of a world's axis, the same in every level. */
const tiltOf = (node) => (lookOf(node).ring ? 0.3 : (unit(`${node.id}tilt`) - 0.5) * 0.5);

/** A ring of tumbling rocks in a haze of dust, thicker in the middle. */
function asteroidBelt(radius, width, seed, color) {
  const group = new THREE.Group();
  const around = (rnd, p) => {
    const a = rnd() * Math.PI * 2;
    const r = radius + (rnd() + rnd() + rnd() - 1.5) * width;
    p.set(Math.cos(a) * r, (rnd() + rnd() - 1) * width * 0.2, Math.sin(a) * r);
  };
  group.add(rocks(1000, seed, color, (rnd, p) => { around(rnd, p); return 0.035 + 0.13 * rnd() ** 4; }));
  const count = 1700, at = new Float32Array(count * 3), p = new THREE.Vector3(), rnd = random(seed + 1);
  for (let i = 0; i < count; i++) {
    around(rnd, p);
    p.toArray(at, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  const dust = sparks(geometry, count, new THREE.Color(color).lerp(new THREE.Color('#58c8ff'), 0.6), seed + 2);
  group.add(dust);
  return { group, dust };
}

const PRIORITY = { system: 9, planet: 8, moon: 7, city: 6, belt: 6, station: 5, gateway: 5, outpost: 3, poi: 1 };

// MARK: - The map

export class StarMap {
  /**
   * @param {HTMLElement} container where the canvas and the labels go
   * @param {{open(id): void, select(id|null): void}} handlers what a tap on the map does
   */
  constructor(container, handlers) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setClearColor('#03060c');
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.labels = document.createElement('div');
    this.labels.className = 'sm-labels';
    this.reticle = document.createElement('i'); // round the place picked
    this.reticle.className = 'sm-reticle';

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
    // The player takes the camera; a station being followed stays the center of its moves.
    this.controls.addEventListener('start', () => {
      const now = performance.now();
      if (now - (this.gestureEnd ?? -1e4) > 600) this.gestureFrom = this.controls.getDistance();
      this.gestureEnd = Infinity;
      if (this.tween?.done) return; // on the way into a planet
      if (this.tween?.item) this.track(this.tween.item);
      this.tween = null;
    });
    this.controls.addEventListener('end', () => { this.gestureEnd = performance.now(); });
    this.painter = new Painter(this.renderer);
    this.sky = skyDome();
    this.veil = veil();
    // The same lamps in every level: their number is part of the shaders, which then never change.
    this.lamps = { ambient: new THREE.AmbientLight('#8fa2c8', 0), star: new THREE.PointLight('#ffffff', 0, 0, 0), sun: new THREE.DirectionalLight('#fff3df', 0) };
    this.lamps.sun.position.copy(SUN).multiplyScalar(100);
    this.scene.add(this.sky, this.starfield(), this.veil, ...Object.values(this.lamps));
    this.screen = { value: new THREE.Vector2(1, 1) };
    this.reveal = { value: 1 }; // how much of the level is projected so far

    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.old = [];
    this.pops = [];
    this.items = [];
    this.byId = new Map();
    this.time = 0;
    this.paused = false;
    this.state = {};
    this.clock = new THREE.Clock();
    this.tmp = new THREE.Vector3();
    this.tmpReach = new THREE.Vector3();
    this.tmpA = new THREE.Vector3();
    this.tmpB = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.rate = { ratio: this.renderer.getPixelRatio(), mean: 16, count: 0 };

    this.routeLine = null;
    this.onPointerDown = (e) => { this.down = { x: e.clientX, y: e.clientY }; };
    this.onPointerUp = (e) => this.tap(e);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    // iPadOS can take the GPU back from a page left in the background: paint everything again.
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.painter.clear();
      this.viewId = undefined;
      this.update(this.state);
    });
    this.observer = new ResizeObserver(() => this.resize());
    this.attach(container, handlers);
    this.warm();
  }

  /** Puts the map in the page; detach() takes it out and keeps it, so that it comes back at once. */
  attach(container, handlers) {
    this.container = container;
    this.handlers = handlers;
    container.append(this.renderer.domElement, this.labels);
    this.observer.observe(container);
    this.resize();
    this.measure = true;
    this.clock.getDelta();
    this.rate.last = null;
    this.renderer.setAnimationLoop(() => this.frame());
  }

  detach() {
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.renderer.domElement.remove();
    this.labels.remove();
  }

  /** Compiles every shader of the map before the first level shows, in the background when the browser can. */
  async warm() {
    const all = new THREE.Group(), none = this.reveal, spot = new THREE.Vector3();
    const look = { colors: ['#000000', '#ffffff'], atmo: '#ffffff', size: 1 }, blank = { colorMap: { value: null }, reliefMap: { value: null } };
    const line = new THREE.Line(new THREE.BufferGeometry(), flowMaterial(HOLO));
    all.add(
      globe(1, look, blank, spot, { segments: 6 }), halo(1, look, spot), ringMesh(1, { inner: 1, outer: 2, color: '#ffffff', density: 1 }, spot, 1),
      sunMesh(1, starLook({ name: '', id: '' }), 1).group, rocks(1, 1, '#ffffff', () => 1), jumpPoint(1), orbitLine(1, HOLO, 1, none, 3),
      stationMesh({ id: 'a', name: 'a', kind: 'station', lagrange: 1 }, 'stanton'), stationMesh({ id: 'b', name: 'peoples', kind: 'station' }, 'nyx'),
      ribbon(HOLO, this.screen), holoPlane(1, none, 1), floorText('a', 1), asteroidBelt(1, 1, 1, HOLO).group, veil(), glowSprite(HOLO, 1), flare(1), line,
      new THREE.Mesh(new THREE.SphereGeometry(1, 4, 3), new THREE.MeshBasicMaterial()),
    );
    this.warmed = all; // never freed before the map: its shaders stay compiled
    const late = new Promise((done) => { setTimeout(done, 5000); });
    try {
      await Promise.race([Promise.all([this.painter.warm(), this.renderer.compileAsync(all, this.camera, this.scene)]), late]);
    } catch (error) {
      console.warn('starmap', error);
    }
    if (this.disposed) return;
    this.ready = true;
    this.update(this.state);
  }

  dispose() {
    this.disposed = true;
    this.detach();
    this.setShip(null);
    this.studio?.dispose();
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.clear();
    for (const world of [...this.old.splice(0), this.warmed]) this.free(world);
    this.free(this.scene);
    this.shot?.dispose();
    this.painter.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, 0, LIFT, w, h); // also updates the projection
    this.size = { w, h };
    this.screen.value.set(w, h);
    this.controls.update();
    if (this.view) this.limits();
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
    if (!catalog || catalog === this.catalog) return;
    this.catalog = catalog;
    this.viewId = undefined;
    this.update(this.state);
  }

  /**
   * view: node shown (null: universe); selected: place picked; here: where the player is;
   * dest: the quantum destination; favorites: Set of starred ids; fleet: Set of the places where the player left ships;
   * mates: Map of the places where members of the group are, or go ([{ name, going }]); paused: orbits stopped;
   * trip: the trip of trip.js; watching: the camera frames it.
   */
  update(state) {
    const previous = this.state;
    this.state = state;
    this.paused = !!state.paused;
    if (!this.catalog || !this.ready) return;
    const now = state.trip, before = previous.trip;
    const other = state.watching && (!previous.watching || now?.to !== before?.to || now?.from !== before?.from || now?.phase !== before?.phase);
    const moved = state.view !== this.viewId;
    if (moved) this.go(state.view ?? null);
    this.mark();
    if (!moved && (other || state.selected !== previous.selected)) this.aim();
  }

  /** The model that stands for the player's ship on its route ({url, options}; null: the dart of light). */
  async setShip(found) {
    if (found?.url === this.shipUrl) return;
    this.shipUrl = found?.url;
    if (this.hull) {
      this.hull.root.removeFromParent();
      this.hull.dispose();
      this.hull = null;
      this.dress();
    }
    if (!found) return;
    try {
      const gltf = await loadShip(found.url);
      if (this.shipUrl !== found.url) return;
      const hull = new LoadedModel(gltf, found.options);
      hull.animate({ ramp: 0, gear: 0, vtol: 0 }); // in flight: all closed, engines lit
      hull.setEngines(true);
      hull.root.scale.setScalar(1 / MODEL_SIZE);
      this.studio ??= studio(this.renderer);
      const dimmed = new Set();
      hull.root.traverse((o) => {
        for (const m of o.isMesh ? [o.material].flat() : []) if (m.isMeshStandardMaterial) {
          m.envMap = this.studio;
          m.envMapIntensity = 0.4;
          if (!/glow|exhaust/i.test(m.name) && !dimmed.has(m)) m.color.multiplyScalar(0.5); // the map's lamps are strong
          dimmed.add(m);
        }
      });
      await this.renderer.compileAsync(hull.root, this.camera, this.scene).catch(() => {});
      if (this.shipUrl !== found.url) return hull.dispose();
      this.hull = hull;
      this.dress();
    } catch (error) {
      console.warn('Modèle 3D du vaisseau indisponible sur la carte', error);
      if (this.shipUrl === found.url) this.shipUrl = undefined; // asked for again on the next trip
    }
  }

  /** Puts the ship's model on the route in place of the dart and its name. */
  dress() {
    if (!this.ship) return;
    const { group, el } = this.ship;
    if (this.hull) group.add(this.hull.root);
    group.userData.mark.visible = !this.hull;
    el.style.display = this.hull ? 'none' : '';
  }

  /** How far along the trip the ship is, 0 to 1. */
  advance(progress) {
    this.progress = progress;
  }

  /** Recenters the camera on the current view. */
  recenter() {
    this.track(null);
    if (this.view) this.fly(this.frameOf(), 1000);
    if (this.state.selected || this.state.watching) this.aim();
  }

  // MARK: Levels

  clear() {
    // The old level is freed once the new one is drawn: until then its shaders are shared, not compiled again.
    const old = new THREE.Group();
    this.hull?.root.removeFromParent(); // kept for the next level
    while (this.world.children.length) old.add(this.world.children[0]);
    this.old.push(old);
    this.follow = null;
    this.labels.replaceChildren();
    this.items = [];
    this.byId = new Map();
    this.routeLine = null;
    this.ship = null;
    this.flows = [];
    this.spinners = [];
    this.suns = [];
    this.pops = [];
    this.labels.append(this.reticle);
    this.reticle.className = 'sm-reticle';
    this.framed = null;
  }

  /** A sun of the level, kept boiling by frame(). */
  sun(node, radius) {
    const sun = sunMesh(radius, starLook(node), hash(node.id));
    this.suns.push(sun);
    return sun.group;
  }

  /** Globe, air and ring of a world in one group; `spin` holds what turns with the ground. */
  worldGroup(node, radius, width, sun, options = {}) {
    const look = lookOf(node);
    options = { form: node.id === this.from ? { value: 1 } : this.reveal, ...options };
    const group = new THREE.Group(), spin = new THREE.Group();
    const ball = globe(radius, look, this.painter.world(node, look, width, options.spots), sun, options);
    spin.add(ball);
    group.add(spin);
    if (look.atmo) group.add(halo(radius, look, sun, options));
    if (look.ring) group.add(ringMesh(radius, look.ring, sun, hash(node.id)));
    return { group, spin, ball, look };
  }

  /** Name of the system a node is in, for its colors ('stanton', 'pyro'…). */
  systemOf(node) {
    return key(this.catalog.path(node.id).find((p) => p.kind === 'system')?.name);
  }

  free(world) {
    world.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      o.material?.userData.map?.dispose();
      if (o.material) o.material.dispose(); // the glow texture and the painted ones stay
      if (o.isInstancedMesh) o.dispose();
    });
  }

  /** Goes to another level: flies into the planet tapped, or back out of it, in one move. */
  go(viewId) {
    const from = this.view;
    const into = from && viewId ? this.byId.get(viewId) : null;
    this.viewId = viewId;
    this.gestureFrom = null; // one level per pinch
    if (into?.radius && into.action === 'open') {
      // Its detailed ground is painted on the way.
      if (into.node.kind !== 'system') this.painter.world(into.node, lookOf(into.node), 2048, this.groundOf(into.node).spots, true);
      const target = into.pos(new THREE.Vector3());
      const yaw = this.yawInto(into, target);
      // Half of the turn to where the next level is seen from is done on the way, the other half after the change.
      const goal = into.node.kind === 'system' ? { side: 0, elevation: 0.72 } : { side: 0.25, elevation: 0.42 };
      const dir = new THREE.Vector3(goal.side, Math.sin(goal.elevation), Math.cos(goal.elevation)).applyAxisAngle(UP, -yaw).normalize();
      const turn = azimuth(this.camera.position.clone().sub(this.controls.target)) - azimuth(dir);
      dir.applyAxisAngle(UP, Math.atan2(Math.sin(turn), Math.cos(turn)) / 2);
      this.track(null);
      this.fly({ target, position: target.clone().add(dir.multiplyScalar(into.radius * 3.4)) }, 950, { ease: 'in', item: into, done: () => this.change(viewId, into, yaw) });
      this.labels.classList.add('moving');
      return;
    }
    this.change(viewId, null, 0);
  }

  /** How much the next level is turned from this one, for the sun to light the world from the same side in both. */
  yawInto(item, position) {
    return this.view.sunny || item.node.kind === 'system' ? 0 : azimuth(SUN) - azimuth(position.clone().negate());
  }

  /** Swaps the levels. `into`: the world of this level the camera has come to, if it goes into it. */
  change(viewId, into, yaw) {
    const from = this.view;
    if (from) this.capture();
    this.labels.classList.remove('moving');
    const dir = this.camera.position.clone().sub(this.controls.target), away = dir.length();
    dir.divideScalar(away);
    const angle = (into ? into.spin : from?.spin)?.rotation.y ?? 0;
    this.from = into ? viewId : from?.id;
    this.build(viewId);
    const frame = this.frameOf();
    const back = !into && from?.id ? this.byId.get(from.id) : null;
    if (into && this.view.radius) {
      if (this.view.spin) this.view.spin.rotation.y = angle + yaw;
      dir.applyAxisAngle(UP, yaw).multiplyScalar((this.view.radius * away) / into.radius);
      this.place({ target: frame.target, position: frame.target.clone().add(dir) });
      this.fly(frame, 1300, { ease: 'out' });
    } else if (back?.radius && from.radius) {
      // Back out: start right at the world we leave, then pull away.
      const p = back.pos(new THREE.Vector3()), turn = this.yawInto(back, p);
      if (back.spin) back.spin.rotation.y = angle - turn;
      dir.applyAxisAngle(UP, -turn).multiplyScalar(back.radius * Math.min(away / from.radius, 6));
      this.place({ target: p, position: p.clone().add(dir) });
      this.fly(frame, 1500);
    } else {
      const d = frame.position.clone().sub(frame.target);
      this.place({ target: frame.target, position: frame.target.clone().add(d.multiplyScalar(1.9)) });
      this.fly(frame, 1500, { ease: 'out' });
    }
    this.view.update(this.time, 0);
    this.aim('out');
  }

  /** Keeps the picture on screen, to fade it over the next level. */
  capture() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    if (!size.x || !size.y) return;
    if (this.shot?.image.width !== size.x || this.shot?.image.height !== size.y) {
      this.shot?.dispose();
      this.shot = new THREE.FramebufferTexture(size.x, size.y);
    }
    this.veil.visible = false;
    this.renderer.render(this.scene, this.camera);
    this.renderer.copyFramebufferToTexture(this.shot);
    this.veil.material.uniforms.map.value = this.shot;
    this.fade = null; // starts with the next frame, once the level is built
    this.veil.visible = true;
  }

  build(viewId) {
    this.clear();
    this.painter.trim();
    this.shown = null;
    this.reveal.value = 0;
    const node = viewId ? this.catalog.byId.get(viewId) : null;
    this.sky.material.uniforms.map = this.painter.sky(node ? this.systemOf(node) : 'universe');
    this.lamps.ambient.intensity = this.lamps.star.intensity = this.lamps.sun.intensity = 0;
    if (!node) this.view = this.universe();
    else if (node.kind === 'system') this.view = this.system(node);
    else this.view = this.body(node);
    this.view.id = viewId;
    this.view.update(this.time, 0); // positions right away, for the camera
    this.mark();
  }

  kids(id, kind) {
    return (this.catalog.children.get(id) ?? []).filter((n) => !kind || n.kind === kind);
  }

  /** A tappable thing of the level, with its label. */
  add(node, { pos, kind = node.kind, label = node.name, sub = '', radius = 0, surface = null, pick = null, action = 'select', ghost = false, orbits = false, spin = null }) {
    const el = document.createElement('button');
    el.className = `sm-mark k-${kind}${ghost ? ' ghost' : ''}`;
    if (node?.detail === 'Hathor') el.dataset.hathor = '';
    el.innerHTML = '<i class="sm-dot"></i><span class="lbl"><b></b><small></small><em class="sm-mates"></em></span>';
    el.querySelector('b').textContent = label;
    el.querySelector('small').textContent = sub;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!ghost) this.activate(item);
    });
    this.labels.appendChild(el);
    const item = { id: node?.id ?? `ghost:${label}`, node, kind, pos, radius, surface, action, el, ghost, orbits, spin, lbl: el.querySelector('.lbl'), width: 60, across: 0, shown: null, text: null, flags: '' };
    if (pick) {
      pick.traverse((o) => { o.userData.item = item; });
      item.pick = pick;
    }
    this.items.push(item);
    if (node) this.byId.set(node.id, item);
    return item;
  }

  activate(item) {
    if (item.action === 'none') return;
    if (item.action === 'open') this.handlers.open(item.id);
    else this.handlers.select(item.id);
  }

  /** Systems as stars, joined by their jump lanes. */
  universe() {
    const systems = this.kids(null, 'system');
    const where = new Map();
    const grid = holoPlane(110, this.reveal, 13);
    grid.position.y = -8;
    this.world.add(grid);
    this.flows.push(grid.material);
    this.minis = [];
    const lanes = new Set();
    const ghosts = new Map();
    for (const sys of systems) {
      const p = universePosition(sys.name);
      where.set(key(sys.name), p);
      const color = starLook(sys).color;
      const star = this.sun(sys, 1.6);
      star.position.copy(p);
      const shine = glowSprite(color, 13, 0.45);
      shine.position.copy(p);
      const lens = flare(17);
      lens.position.copy(p);
      this.world.add(star, shine, lens);
      this.spinners.push({ pulse: shine, base: 13, phase: unit(sys.id) * 6 });
      const worlds = this.kids(sys.id, 'planet'), planets = worlds.length;
      // Its planets in miniature, in their real order and colors.
      const disc = new THREE.Group();
      disc.position.copy(p);
      disc.rotation.set((unit(`${sys.id}x`) - 0.5) * 0.5, 0, (unit(`${sys.id}z`) - 0.5) * 0.5);
      this.world.add(disc);
      worlds.forEach((w, i) => {
        const r = 3.4 + i * 1.15, look = lookOf(w), a = unit(w.id) * Math.PI * 2;
        const line = orbitLine(r, color, 0.6, this.reveal, 96);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14 + look.size * 0.09, 16, 12), new THREE.MeshBasicMaterial({ color: look.sea?.[0] ?? look.colors[2] }));
        disc.add(line, dot);
        this.minis.push({ line, dot, r, a, w: 0.35 / (1 + i * 0.6) });
      });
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
      const shine = glowSprite('#56657a', 8, 0.5);
      shine.position.copy(p);
      this.world.add(star, shine);
      this.add(null, { pos: (v) => v.copy(p), kind: 'system', label: name, sub: 'Pas encore dans le jeu', ghost: true });
    }
    for (const lane of lanes) {
      const [a, b] = lane.split('|').map((k) => where.get(k));
      if (!a || !b) continue;
      const line = ribbon('#58b8ff', this.screen, { width: 3, arch: 0.24, arrows: 0.3 });
      line.material.uniforms.a.value.copy(a);
      line.material.uniforms.b.value.copy(b);
      this.world.add(line);
      this.flows.push(line.material);
    }
    const all = [...where.values()];
    const center = all.reduce((c, p) => c.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, all.length));
    const reach = Math.max(20, ...all.map((p) => p.distanceTo(center))) + 8;
    return { radius: 0, fit: { center, reach, elevation: 0.62 }, min: 25, max: 300, update: (t) => {
      for (const m of this.minis) {
        const a = m.a + m.w * t;
        m.dot.position.set(Math.cos(a) * m.r, 0, Math.sin(a) * m.r);
        m.line.material.uniforms.head.value = a;
      }
    } };
  }

  /** A star with its planets on their orbits, the Lagrange stations and the jump points. */
  system(sys) {
    const color = new THREE.Color(starLook(sys).color);
    const system = key(sys.name);
    const star = this.sun(sys, 3.2);
    const corona = glowSprite(color, 46, 0.3);
    this.world.add(star, corona, flare(62));
    this.lamps.ambient.color.set('#8fa2c8');
    this.lamps.ambient.intensity = 1.1;
    this.lamps.star.color.copy(color).lerp(new THREE.Color('#ffffff'), 0.5);
    this.lamps.star.intensity = 4.4;
    this.spinners.push({ pulse: corona, base: 46, phase: 2 });
    this.add(sys, { pos: (v) => v.set(0, 0, 0), kind: 'star', label: sys.name, sub: 'Étoile', radius: 3.2, pick: star, action: 'none' });
    const center = new THREE.Vector3(0, 0, 0);

    const planets = this.kids(sys.id, 'planet');
    const orbits = [];
    const ranked = planets.filter((p) => !lookOf(p).lumpy);
    planets.forEach((planet) => {
      // Delamar is an asteroid of the Glaciem Ring, not a planet of its own rank.
      const r = lookOf(planet).lumpy ? beltRadius('glaciemring', ranked.length) : ORBIT(ranked.indexOf(planet));
      const size = lookOf(planet).size * 1.25;
      const pivot = new THREE.Group();
      const { group, spin } = this.worldGroup(planet, size, 512, center, { fill: 0.4, segments: 64, holo: 0.9 });
      group.rotation.z = tiltOf(planet);
      pivot.add(group);
      // Its moons going round it (they get names one level down).
      const moons = this.kids(planet.id, 'moon');
      const moonDots = moons.map((m, j) => {
        const dot = this.worldGroup(m, 0.24, 256, center, { fill: 0.4, segments: 24, holo: 0.7 }).group;
        pivot.add(dot);
        return { dot, r: size * (lookOf(planet).ring?.outer ?? 1) + 0.9 + j * 0.55, w: 1.4 / (1 + j * 0.5), a: unit(m.id) * 6.28 };
      });
      this.world.add(pivot);
      const ringLine = orbitLine(r, HOLO, 0.85, this.reveal);
      this.world.add(ringLine);
      const orbit = { r, near: Math.max(4, size + 1.8), a: unit(sys.id) * Math.PI * 2 + ranked.indexOf(planet) * 2.4, w: (Math.PI * 2) / (170 * (r / 18) ** 1.5), pivot, mesh: spin, moonDots, ring: ringLine };
      orbits.push(orbit);
      const lands = this.catalog.below.get(planet.id);
      this.add(planet, {
        pos: (v) => v.copy(pivot.position), sub: `${moons.length ? `${moons.length} lune${moons.length > 1 ? 's' : ''} · ` : ''}${lands ? `${lands} lieu${lands > 1 ? 'x' : ''}` : ''}`.replace(/ · $/, ''),
        radius: size, pick: pivot, action: 'open', spin,
      });
      if (planet.id !== this.from) this.pops.push({ group: pivot, late: 0.12 * orbits.length });
      this.byId.get(planet.id).orbit = orbit;

      // Lagrange stations, grouped by point.
      const byPoint = new Map();
      for (const st of this.kids(planet.id, 'station').filter((n) => n.lagrange)) {
        if (!byPoint.has(st.lagrange)) byPoint.set(st.lagrange, []);
        byPoint.get(st.lagrange).push(st);
      }
      for (const [point, list] of byPoint) {
        list.forEach((st, k) => {
          const mesh3 = stationMesh(st, system, 0.85);
          this.world.add(mesh3);
          // A few rocks drift at the Lagrange points.
          const drift = rocks(26, hash(st.id), system === 'pyro' ? '#8a6a52' : '#8c8a86', (rnd, p) => {
            p.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(1.1 + rnd() * 1.1);
            return 0.012 + 0.05 * rnd() ** 3;
          });
          mesh3.add(drift);
          const offset = list.length > 1 ? (k / list.length) * Math.PI * 2 : 0;
          const spot = { point, mesh: mesh3, offset, spread: list.length > 1 ? 1.6 : 0 };
          orbit.stations ??= [];
          orbit.stations.push(spot);
          this.pops.push({ group: mesh3, late: 0.35 + 0.04 * point, size: 0.85 });
          this.add(st, { pos: (v) => v.copy(mesh3.position), kind: 'station lag', label: shortName(st), sub: `L${point} · ${planet.name}`, radius: 0.85, pick: mesh3 });
        });
      }
    });
    const loose = this.kids(sys.id).filter((n) => !BODIES.has(n.kind) && !n.gateway);
    const outer = Math.max(ORBIT(Math.max(0, ranked.length - 1)), ...(ranked.length ? loose : []).filter((n) => BELTS[key(n.name)]).map((n) => beltRadius(key(n.name), ranked.length)));

    // Jump points at the edge, toward the system they lead to.
    const here = universePosition(sys.name);
    for (const gate of this.kids(sys.id, 'station').filter((n) => n.gateway)) {
      const d = universePosition(gate.gateway).sub(here);
      const a = Math.atan2(d.z, d.x);
      const r = outer + 18;
      const p = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      const portal = new THREE.Group();
      const well = jumpPoint(2.6);
      const post = stationMesh(gate, system, 1);
      post.position.set(3.1, -0.4, 0.6);
      this.pops.push({ group: portal, late: 0.45 });
      portal.add(well, glowSprite('#5fb8ff', 9, 0.35), post);
      portal.position.copy(p);
      portal.lookAt(0, 6, 0);
      this.world.add(portal);
      this.flows.push(well.material);
      const lane = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([p.clone().multiplyScalar(0.72), p.clone().multiplyScalar(1.6)]),
        flowMaterial('#7fd0ff', { dash: 0.8, gap: 1.4, speed: 2.5, opacity: 0.6 }),
      );
      lane.computeLineDistances();
      this.world.add(lane);
      this.flows.push(lane.material);
      this.add(gate, { pos: (v) => v.copy(p), kind: 'gateway', label: gate.name, sub: `Portail vers ${gate.gateway}`, radius: 2.4, pick: portal });
    }

    // Asteroid belts named in the catalog (Aaron Halo, between Crusader and ArcCorp).
    const belts = [];
    for (const n of loose) {
      if (!BELTS[key(n.name)] || !ranked.length) continue;
      const r = beltRadius(key(n.name), ranked.length);
      const { group: belt, dust } = asteroidBelt(r, 3.2, hash(n.id), system === 'nyx' ? '#7fa6c4' : '#b0a08a');
      this.flows.push(dust.material);
      this.world.add(belt);
      belts.push(belt);
      const a = unit(n.id) * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      this.add(n, { pos: (v) => v.copy(p).applyAxisAngle(UP, belt.rotation.y), kind: 'belt', sub: 'Ceinture d’astéroïdes', radius: 1 });
    }

    // Other places of the system without a planet (deep-space stations, Levski…), on a ring of their own.
    const others = loose.filter((n) => !BELTS[key(n.name)]);
    if (others.length) this.world.add(orbitLine(outer + 8, HOLO, 0.25, this.reveal));
    others.forEach((n, i) => {
      // Spread around the star, so that they don't bunch up.
      const a = ((i + 0.5 * unit(n.id)) / others.length + unit(sys.id)) * Math.PI * 2;
      // Nyx's transit points are in the Glaciem Ring.
      const r = system === 'nyx' && /glaciem/i.test(n.name) && ranked.length ? beltRadius('glaciemring', ranked.length) : outer + 8;
      const p = new THREE.Vector3(Math.cos(a) * r, (unit(`${n.id}y`) - 0.5) * 3, Math.sin(a) * r);
      const mesh = stationMesh(n, system, 0.8);
      mesh.position.copy(p);
      this.world.add(mesh);
      this.add(n, { pos: (v) => v.copy(p), sub: n.detail || '', radius: 0.8, pick: mesh }).minor = true;
    });

    const spot = new THREE.Vector3();
    const span = outer + (this.kids(sys.id, 'station').some((n) => n.gateway) ? 22 : 10);
    const plane = holoPlane(span * 1.15, this.reveal, 0);
    this.flows.push(plane.material);
    const title = floorText(sys.name, outer * 1.1);
    title.position.set(0, 0, outer + 9);
    this.world.add(plane, title);
    return {
      radius: 3.2,
      fit: { center: new THREE.Vector3(0, 0, 0), reach: span, elevation: 0.72 },
      min: 6,
      near: 30,
      update: (t, dt) => {
        for (const b of belts) b.rotation.y = -t * 0.004;
        for (const o of orbits) {
          const a = o.a + o.w * t;
          o.pivot.position.set(Math.cos(a) * o.r, 0, Math.sin(a) * o.r);
          o.ring.material.uniforms.head.value = a;
          o.mesh.rotation.y += dt * 0.12;
          for (const m of o.moonDots) {
            const b = m.a + m.w * t;
            m.dot.position.set(Math.cos(b) * m.r, Math.sin(b * 0.7) * 0.15, Math.sin(b) * m.r);
          }
          const at = (point, v) => {
            const angle = { 1: a, 2: a, 3: a + Math.PI, 4: a + Math.PI / 3, 5: a - Math.PI / 3 }[point];
            const r = point === 1 ? o.r - o.near : point === 2 ? o.r + o.near : o.r;
            return v.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
          };
          for (const s of o.stations ?? []) {
            at(s.point, spot);
            s.mesh.position.set(spot.x + Math.cos(s.offset + t * 0.2) * s.spread, spot.y + (s.spread ? 0.4 : 0), spot.z + Math.sin(s.offset + t * 0.2) * s.spread);
            s.mesh.rotation.y = s.offset + t * 0.06;
          }
        }
      },
    };
  }

  groundOf(node) {
    // Places on the ground. A place under another (a point of interest of an outpost) sits next to it.
    const ground = [];
    const coords = new Map();
    const visit = (parent) => {
      for (const n of this.catalog.children.get(parent) ?? []) {
        if (BODIES.has(n.kind) || n.kind === 'station') continue;
        let lat, lon;
        const near = coords.get(parent);
        if (n.at) {
          // Known position. Seen from outside with north up, east is to the right: the other way round our axes.
          lat = n.at[0] * Math.PI / 180;
          lon = -n.at[1] * Math.PI / 180;
        } else if (near) {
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
    const direction = (id) => {
      const { lat, lon } = coords.get(id);
      return new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    };
    // Cities light the ground around them; the floating ones of a gas giant only have their own glow.
    const spots = lookOf(node).gas ? [] : ground.filter((n) => n.kind === 'city').slice(0, 4).map((n) => [direction(n.id), 0.1]);
    return { ground, direction, spots };
  }

  /** A planet or a moon: the world turning, its moons, its stations, and its places on the ground. */
  body(node) {
    const look = lookOf(node);
    const moon = node.kind === 'moon';
    const R = moon ? 3.4 : look.gas ? 5.8 : look.lumpy ? 4 : 5;
    const far = SUN.clone().multiplyScalar(1000);
    const systemName = this.systemOf(node);
    this.lamps.sun.intensity = 3.2;
    this.lamps.ambient.color.set('#7f93b8');
    this.lamps.ambient.intensity = 0.7;
    // The system's star, far away in the direction of the light.
    const system = this.catalog.path(node.id).find((p) => p.kind === 'system');
    if (system) {
      const s = this.sun(system, 9);
      const shine = glowSprite(starLook(system).color, 150, 0.7);
      s.position.copy(SUN).multiplyScalar(700);
      shine.position.copy(s.position);
      const lens = flare(520);
      lens.position.copy(s.position);
      this.world.add(s, shine, lens);
    }

    const { ground, direction, spots } = this.groundOf(node);

    const { group: tilt, spin, ball } = this.worldGroup(node, R, 2048, far, { fill: 0.05, segments: 160, holo: 0.45, spots });
    tilt.rotation.z = tiltOf(node);
    if (look.ring?.rocks) {
      const { inner, outer: edge, color, rocks: count } = look.ring;
      const belt = rocks(count, hash(node.id), color, (rnd, p) => {
        const a = rnd() * Math.PI * 2, r = R * (inner + (edge - inner) * Math.sqrt(rnd()));
        p.set(Math.cos(a) * r, (rnd() - 0.5) * 0.16, Math.sin(a) * r);
        return 0.012 + 0.05 * rnd() ** 4;
      });
      tilt.add(belt);
      this.spinners.push({ turn: belt, speed: 0.012 });
    }
    this.world.add(tilt);
    this.add(node, { pos: (v) => v.set(0, 0, 0), kind: `${node.kind} self`, sub: '', radius: R, pick: ball, action: 'none' });

    for (const n of ground) {
      const anchor = new THREE.Object3D();
      const way = direction(n.id);
      anchor.position.copy(way).multiplyScalar(R * lump(look, way) * 1.004);
      spin.add(anchor);
      if (n.kind === 'city') {
        // Cities glow on the ground, so they show on the night side too.
        const g = glowSprite('#ffcf7a', 0.9, 0.55);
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
      // Nyx I's service station is far out on the game's map; the others are close to their world.
      const r = R * (/service station delta/i.test(st.name) ? 2.6 : look.ring && !look.ring.thin ? 1.75 : 1.45) + i * 1.1;
      const path = orbitLine(r, HOLO, 0.6, this.reveal, 128);
      plane.add(path);
      const mesh = stationMesh(st, systemName, 0.8);
      plane.add(mesh);
      this.world.add(plane);
      this.add(st, { pos: (v) => mesh.getWorldPosition(v), sub: 'Station orbitale', radius: 0.8, pick: mesh, orbits: true });
      this.pops.push({ group: mesh, late: 0.4, size: 0.8 });
      return { mesh, path, r, a: unit(st.id) * 6.28, w: (Math.PI * 2) / (150 + i * 40) };
    });

    // Moons.
    const moons = this.kids(node.id, 'moon').map((m, j) => {
      const r = R * Math.max(1.95, (look.ring?.outer ?? 0) + 0.25) + j * 2.8;
      const size = 0.9 + unit(m.id) * 0.45;
      const plane = new THREE.Group();
      plane.rotation.x = (unit(`${m.id}inc`) - 0.5) * 0.18;
      const path = orbitLine(r, HOLO, 0.7, this.reveal);
      plane.add(path);
      const { group: mesh, spin: turn } = this.worldGroup(m, size, 512, far, { fill: 0.12, segments: 64, holo: 0.7 });
      mesh.rotation.z = tiltOf(m);
      plane.add(mesh);
      this.world.add(plane);
      this.add(m, { pos: (v) => mesh.getWorldPosition(v), sub: `${this.catalog.below.get(m.id)} lieux`, radius: size, pick: mesh, action: 'open', spin: turn });
      if (m.id !== this.from) this.pops.push({ group: mesh, late: 0.15 + 0.1 * j });
      return { mesh, turn, path, r, a: unit(m.id) * 6.28, w: (Math.PI * 2) / (240 * (r / (R * 1.95)) ** 1.5) };
    });
    const outer = moons.length ? moons[moons.length - 1].r + 1.5 : Math.max(R * (look.ring?.outer ?? 0), R * 1.45 + stations.length * 1.1 + 1, ...orbiters.map((o) => o.r + 1));
    const floor = holoPlane(outer * 1.35, this.reveal, 0);
    this.flows.push(floor.material);
    this.world.add(floor);
    return {
      sunny: true,
      radius: R,
      spin,
      fit: { center: new THREE.Vector3(0, 0, 0), reach: Math.max(R * 1.7, outer * 0.85), elevation: 0.42, side: 0.25 },
      min: R * 1.35,
      update: (t, dt) => {
        spin.rotation.y += dt * ((Math.PI * 2) / 400);
        ball.material.uniforms.drift.value = -t * 0.0004;
        for (const o of orbiters) {
          const a = o.a + o.w * t;
          o.mesh.position.set(Math.cos(a) * o.r, 0, Math.sin(a) * o.r);
          o.mesh.rotation.y = -a + t * 0.02;
          o.path.material.uniforms.head.value = a;
        }
        for (const m of moons) {
          const a = m.a + m.w * t;
          m.mesh.position.set(Math.cos(a) * m.r, 0, Math.sin(a) * m.r);
          m.turn.rotation.y += dt * 0.05;
          m.path.material.uniforms.head.value = a;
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
    this.limits();
    this.controls.update();
  }

  /**
   * Eases the camera to a target and position. It turns round what it looks at, and distances are multiplied rather
   * than added: a zoom keeps the same pace from far to close. `item`: what the target follows meanwhile.
   */
  fly(end, ms, { ease = 'io', item = null, done = null } = {}) {
    this.controls.minDistance = 0.1;
    this.controls.maxDistance = 1e5;
    const from = new THREE.Spherical().setFromVector3(this.tmpA.copy(this.camera.position).sub(this.controls.target));
    const to = new THREE.Spherical().setFromVector3(this.tmpA.copy(end.position).sub(end.target));
    to.theta = from.theta + Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta)); // the short way
    this.tween = {
      from, to, start: performance.now(), ms, ease: EASE[ease], item, done, startTarget: this.controls.target.clone(),
      target: end.target.clone(), last: item ? item.pos(new THREE.Vector3()) : null, now: new THREE.Spherical(),
    };
  }

  /** One frame of the move started by fly(). */
  travel(now) {
    const tw = this.tween;
    if (tw.item) {
      // Aim at where it is now, not where it was at the start.
      const p = tw.item.pos(this.tmpA);
      tw.target.add(p).sub(tw.last);
      tw.last.copy(p);
    }
    const k = Math.min(1, (now - tw.start) / tw.ms), e = tw.ease(k);
    const zoom = Math.log(tw.to.radius / tw.from.radius);
    // The target moves in step with the distance, so what the camera goes to crosses the screen steadily.
    const slide = Math.abs(zoom) < 1e-3 ? e : (Math.exp(zoom * e) - 1) / (Math.exp(zoom) - 1);
    tw.now.set(tw.from.radius * Math.exp(zoom * e), tw.from.phi + (tw.to.phi - tw.from.phi) * e, tw.from.theta + (tw.to.theta - tw.from.theta) * e);
    this.controls.target.lerpVectors(tw.startTarget, tw.target, slide);
    this.camera.position.setFromSpherical(tw.now).add(this.controls.target);
    if (k < 1) return;
    this.tween = null;
    if (tw.done) tw.done();
    else if (tw.item) this.track(tw.item);
    else this.limits();
  }

  /** The next aim at this place comes close to it, even on the ground. */
  approach(id) { this.closeTo = id; }

  /** Brings the place picked into view (and keeps it there while it moves). */
  aim(ease) {
    if (this.state.watching && this.view && this.aimTrip(ease)) return;
    // A place inside another one isn't drawn: the one it is in stands for it.
    let item = null;
    for (let n = this.catalog?.byId.get(this.state.selected); n && !item; n = this.catalog.byId.get(n.parent)) item = this.byId.get(n.id) ?? null;
    if (!item || !this.view) {
      // Nothing picked any more: back from the station to the whole level.
      if (this.follow && this.view) this.fly(this.frameOf(), 1500);
      this.follow = null;
      return;
    }
    const p = item.pos(new THREE.Vector3());
    if (item.surface) {
      // On the ground: turn round the world to face it.
      const close = this.closeTo === this.state.selected;
      const dist = this.view.radius * (close ? 1.7 : 2.6);
      const n = item.surface(new THREE.Vector3());
      const up = new THREE.Vector3(0, 1, 0);
      const dir = n.clone().multiplyScalar(0.92).add(up.multiplyScalar(close ? 0.03 : 0.25)).normalize();
      this.track(null);
      this.fly({ target: new THREE.Vector3(0, 0, 0), position: dir.multiplyScalar(dist) }, 1400, { ease });
      return;
    }
    if (item.kind === 'star' || item.id === this.view.id) return;
    this.track(null);
    const wide = Math.min(1, this.camera.aspect); // further on a narrow screen
    const dist = (item.radius * (item.pick ? 3.3 : 10)) / wide;
    const dir = this.camera.position.clone().sub(p).normalize();
    if (item.orbits) {
      // Outside the station, on its sunny side, the world behind it.
      const out = p.clone().normalize();
      dir.copy(out).multiplyScalar(1.1).add(new THREE.Vector3(-0.5, 0.45, 0.4));
    } else {
      // Its lit side: the camera stands between it and the star, a little aside.
      const out = p.clone().setY(0).normalize();
      dir.copy(out).multiplyScalar(-0.8).add(new THREE.Vector3(-out.z, 0.42, out.x));
    }
    dir.normalize();
    this.fly({ target: p, position: p.clone().add(dir.multiplyScalar(dist)) }, 1800, { ease, item });
  }

  /** Frames the whole trip; while traveling, goes along with the ship. */
  aimTrip(ease) {
    if (!this.routeLine) return false;
    this.updateRoute();
    const u = this.routeLine.material.uniforms, a = u.a.value, b = u.b.value, round = u.ground.value > 0;
    this.track(null);
    if (this.ship) {
      const p = this.ship.pos(new THREE.Vector3()), way = this.ship.way.clone();
      const dist = this.shipView() / Math.min(1, this.camera.aspect);
      // Behind and above it, the destination ahead; round a world, from outside.
      const dir = round ? p.clone().normalize().multiplyScalar(1.3).addScaledVector(way, -0.6) : way.multiplyScalar(-0.75);
      dir.add(new THREE.Vector3(0, 0.55, 0)).normalize();
      this.fly({ target: p, position: p.clone().addScaledVector(dir, dist) }, 2000, { ease, item: this.ship });
      return true;
    }
    const half = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const fit = Math.min(half, Math.atan(Math.tan(half) * this.camera.aspect));
    const target = new THREE.Vector3(), dir = new THREE.Vector3();
    let reach;
    if (round) {
      reach = Math.max(this.view.radius * 1.5, a.length() * 1.15, b.length() * 1.15);
      dir.copy(a).normalize().add(this.tmpB.copy(b).normalize());
      if (dir.length() < 0.3) dir.crossVectors(b, UP);
      dir.normalize().add(new THREE.Vector3(0, 0.3, 0));
    } else {
      target.lerpVectors(a, b, 0.5);
      reach = Math.max(9, a.distanceTo(b) * 0.62);
      // From the side the camera is on, so that the route crosses the screen.
      dir.subVectors(b, a).setY(0).normalize().cross(UP);
      if (dir.dot(this.tmpB.copy(this.camera.position).sub(target)) < 0) dir.negate();
      dir.multiplyScalar(0.8).add(new THREE.Vector3(0, 0.62, 0));
    }
    this.fly({ target: target.clone(), position: target.clone().addScaledVector(dir.normalize(), reach / Math.sin(fit)) }, 1700, { ease });
    return true;
  }

  /** How far from the ship the camera goes along with it. */
  shipView() {
    const { a, b, ground } = this.routeLine.material.uniforms, long = a.value.distanceTo(b.value);
    return ground.value ? Math.max(this.view.radius * 1.1, long * 0.7) : THREE.MathUtils.clamp(long * 0.55, 16, 48);
  }

  /** Keeps a moving thing in the middle from now on (null: stop). */
  track(item) {
    this.follow = item;
    this.last = item ? item.pos(new THREE.Vector3()) : null;
    this.limits();
  }

  limits() {
    this.controls.minDistance = this.follow ? this.follow.radius * 1.6 : this.view?.min ?? 1;
    this.controls.maxDistance = this.view ? this.view.max ?? this.farthest() : 1000;
    // Pinching goes toward the fingers; not round a world or a station, which stay in the middle.
    this.controls.zoomToCursor = !this.follow && !!this.view && !this.view.sunny;
  }

  farthest() {
    const { target, position } = this.frameOf();
    return position.distanceTo(target) * 1.5;
  }

  /** Pinching goes through the levels, like a tap: into the world the camera comes close to, or out of this one. */
  pinched(now) {
    if (this.gestureFrom == null || this.tween || !this.view || now - (this.gestureEnd ?? -1e4) > 500) return;
    const d = this.controls.getDistance();
    if (this.view.id && d > this.gestureFrom * 1.08 && d >= this.controls.maxDistance * 0.99) {
      this.gestureFrom = null;
      this.handlers.open(this.catalog.byId.get(this.view.id)?.parent ?? null);
      return;
    }
    if (d > this.gestureFrom * 0.8) return;
    const { w, h } = this.size;
    const near = this.items.find((i) => i.action === 'open' && !i.ghost && i.shown && i.across > Math.min(w, h) * 0.15
      && Math.abs(i.sx - w / 2) < w * 0.32 && Math.abs(i.sy - h / 2) < h * 0.32);
    if (!near) return;
    this.gestureFrom = null;
    this.handlers.open(near.id);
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
    const trip = s.trip?.view === (this.view?.id ?? null) ? s.trip : null;
    const traveling = trip?.phase === 'traveling';
    const here = traveling ? null : rep(s.here);
    const dest = rep(s.trip?.to ?? s.dest);
    this.route(trip ? rep(trip.from) : here, dest, !!trip, traveling);
    this.marks = { here, dest };
    const fleet = new Set([...(s.fleet ?? [])].map(rep));
    const mates = new Map();
    for (const [id, list] of s.mates ?? []) {
      const at = rep(id), names = list.filter((m) => !m.me).map((m) => (m.going ? `→ ${m.name}` : m.name));
      if (at && names.length) mates.set(at, [...(mates.get(at) ?? []), ...names]);
    }
    for (const item of this.items) {
      const flags = [
        item.id === s.selected && 'sel',
        item.id === here && 'here',
        item.id === dest && 'dest',
        item.node && s.favorites?.has(item.id) && 'fav',
        fleet.has(item.id) && 'fleet',
        mates.has(item.id) && 'mates',
      ].filter(Boolean).join(' ');
      const names = mates.get(item.id)?.join(' · ') ?? '';
      if (names !== (item.names ?? '')) {
        item.el.querySelector('.sm-mates').textContent = item.names = names;
        this.measure = true;
      }
      if (flags !== item.flags) {
        item.el.className = `sm-mark k-${item.kind}${item.ghost ? ' ghost' : ''} ${flags}`;
        item.flags = flags;
        item.close = false;
        item.text = item.shown = null;
        this.measure = true; // a badge changes its width
      }
      item.priority = (PRIORITY[item.kind.split(' ')[0]] ?? 2)
        + (item.id === s.selected || item === this.ship ? 100 : 0) + (item.id === here || item.id === dest ? 50 : 0) + (flags.includes('fav') ? 10 : 0) + (names ? 60 : 0);
    }
    this.sorted = [...this.items].sort((a, b) => b.priority - a.priority);
    if (this.byId.get(s.selected) !== this.framed) {
      this.framed = this.byId.get(s.selected) ?? null;
      this.reticle.className = 'sm-reticle';
      if (this.framed) {
        void this.reticle.offsetWidth; // plays its closing-in again
        this.reticle.className = 'sm-reticle on';
      }
    }
  }

  /** The route between two things of this level, and the ship on it. `vague`: the start may be unknown. */
  route(here, dest, vague, traveling) {
    const drawn = dest && here !== dest && (here || vague) ? `${here}>${dest}` : null;
    if (this.routeLine && this.routeLine.userData.key !== drawn) {
      this.world.remove(this.routeLine);
      this.free(this.routeLine);
      this.routeLine = null;
    }
    if (drawn && !this.routeLine) {
      const line = ribbon('#b478ff', this.screen, { width: 6 });
      line.userData = { key: drawn, from: here ? this.byId.get(here) : null, to: this.byId.get(dest) };
      line.material.uniforms.ground.value = this.view.sunny ? 1 : 0;
      this.routeLine = line;
      this.world.add(line);
      this.updateRoute();
    }
    const sails = !!this.routeLine && traveling;
    if (this.ship && !sails) {
      this.world.remove(this.ship.group);
      this.hull?.root.removeFromParent();
      this.free(this.ship.group);
      this.ship.el.remove();
      this.items = this.items.filter((i) => i !== this.ship);
      if (this.follow === this.ship) this.follow = null;
      if (this.tween?.item === this.ship) this.tween = null;
      this.ship = null;
    } else if (sails && !this.ship) {
      const group = shipMark(), way = new THREE.Vector3(0, 0, 1);
      this.world.add(group);
      const item = this.add(null, { pos: (v) => v.copy(group.position), kind: 'ship', label: 'Votre vaisseau', radius: 0.5, action: 'none', orbits: !!this.view.sunny });
      this.ship = Object.assign(item, { group, way });
      this.sailed = this.progress ?? 0;
      this.dress();
      this.updateRoute();
    }
  }

  updateRoute(dt = 0) {
    if (!this.routeLine) return;
    const { from, to } = this.routeLine.userData, u = this.routeLine.material.uniforms, a = u.a.value, b = u.b.value;
    to.pos(b);
    if (from) from.pos(a);
    else if (this.view.sunny) a.copy(b).applyAxisAngle(UP, 1.3).setY(b.y * 0.4).setLength(this.view.radius * 2); // somewhere in orbit
    else a.copy(b).setY(0).applyAxisAngle(UP, 1.1).setLength(this.view.fit.reach * 0.8); // somewhere in the system
    u.time.value = this.seconds ?? 0;
    if (!this.ship) return;
    // The distance left comes a few times a second: glide in between.
    this.sailed += ((this.progress ?? 0) - this.sailed) * (1 - Math.exp(-dt * 5));
    const { group, way } = this.ship, t = Math.min(0.995, this.sailed);
    along(u, t, group.position);
    along(u, t + 0.005, way);
    if (u.ground.value) group.up.copy(group.position).normalize(); // belly to the ground
    group.lookAt(way);
    way.sub(group.position).normalize();
    // A size of its own, so that zooming in shows it better, but never lost from afar.
    const length = Math.max(this.shipView() * 0.2, this.camera.position.distanceTo(group.position) * 0.07);
    group.scale.setScalar(length);
    this.ship.radius = length * 0.5;
    this.hull?.exhaust.animate(1.3, 0, this.seconds ?? 0);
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
    this.pace(now);
    this.painter.step(this.rate.slow ? 1.5 : 3);
    this.seconds = (now / 1000) % 3600; // kept small: the GPU's numbers are short
    if (this.view) this.view.update(this.time, this.paused ? 0 : dt);
    this.updateRoute(dt);
    for (const f of this.flows ?? []) f.uniforms.time.value = this.seconds;
    for (const s of this.spinners ?? []) {
      if (s.pulse) s.pulse.scale.setScalar(s.base * (1 + Math.sin(now / 900 + s.phase) * 0.04));
      if (s.turn && !this.paused) s.turn.rotation.y -= dt * s.speed;
    }
    for (const s of this.suns ?? []) s.tick(this.seconds);
    this.project(now);

    if (this.tween) this.travel(now);
    else if (this.follow) {
      // The camera goes with the station; round a world it turns with it, or the world would end up in between.
      const p = this.follow.pos(this.tmp);
      this.camera.position.sub(this.last);
      this.controls.target.sub(this.last);
      if (this.follow.orbits) {
        this.turn.setFromUnitVectors(this.tmpA.copy(this.last).normalize(), this.tmpB.copy(p).normalize());
        this.camera.position.applyQuaternion(this.turn);
        this.controls.target.applyQuaternion(this.turn);
      }
      this.camera.position.add(p);
      this.controls.target.add(p);
      this.last.copy(p);
    }
    if (!this.tween) this.keepInReach();
    this.controls.update();
    this.pinched(now);
    this.renderer.render(this.scene, this.camera);
    for (const world of this.old.splice(0)) this.free(world);
    this.layout();
  }

  /** Opening of a level: orbits draw themselves, worlds are projected, and the last picture fades away. */
  project(now) {
    if (this.shown == null) this.shown = now; // from the first frame, however long the level took to build
    const t = (now - this.shown) / 1000;
    if (this.reveal.value < 1 || this.pops.length) {
      this.reveal.value = Math.min(1, EASE.io(Math.min(1, t / 1.5)) + 1e-3);
      for (const { group, late, size = 1 } of this.pops) {
        const k = THREE.MathUtils.clamp((t - late) / 0.6, 0.001, 1);
        group.scale.setScalar(size * (1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2)); // a little past, then back
      }
      if (t > 2) this.pops = [];
    }
    if (!this.veil.visible) return;
    this.fade ??= { start: now, distance: this.controls.getDistance() };
    const k = Math.min(1, (now - this.fade.start) / 420), { opacity, zoom } = this.veil.material.uniforms;
    opacity.value = 1 - k * k * (3 - 2 * k);
    zoom.value = this.fade.distance / this.controls.getDistance();
    if (k >= 1) this.veil.visible = false;
  }

  /** Draws fewer pixels when the iPad can't keep up, unless that turns out not to help (low power mode). */
  pace(now) {
    const rate = this.rate, ms = now - (rate.last ?? now);
    rate.last = now;
    if (ms <= 0 || ms > 200 || this.painter.queue.length || rate.settled) return;
    rate.mean += (ms - rate.mean) * 0.04;
    if (++rate.count < 90) return;
    if (rate.before) {
      if (rate.mean > rate.before * 0.93) {
        // No faster: something else holds it back. Sharp again, for good.
        this.renderer.setPixelRatio(rate.ratio);
        rate.settled = true;
        return;
      }
      rate.ratio = this.renderer.getPixelRatio();
      rate.before = null;
    }
    if (rate.mean < 21 || rate.ratio <= 1) return;
    rate.before = rate.mean;
    rate.slow = true;
    rate.count = 0;
    this.renderer.setPixelRatio(Math.max(1, rate.ratio - 0.3));
  }

  /** Whether the world of this level (at the center) is between the camera and a point. */
  hidden(point) {
    const c = this.camera.position, d = this.tmpA.copy(point).sub(c), len = d.length();
    d.divideScalar(len);
    const along = -c.dot(d);
    return along > 0 && along < len && d.multiplyScalar(along).add(c).length() < this.view.radius * 0.97;
  }

  /** Puts each label over its thing; hides those behind a world or in the way of a more important one. */
  layout() {
    if (!this.size || !this.sorted) return;
    const { w, h } = this.size;
    if (this.measure) {
      // All at once, before anything is moved: each reading after a change would lay the page out again.
      for (const item of this.items) item.width = item.lbl.offsetWidth || 60;
      this.measure = false;
    }
    const now = performance.now();
    const placed = [];
    const v = this.tmp, toCamera = this.tmpA, normal = this.tmpB;
    const perUnit = h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    const center = this.view?.id ? this.byId.get(this.view.id) : null;
    for (const item of this.sorted) {
      item.pos(v);
      let visible = true;
      if (item.surface) {
        item.surface(normal);
        toCamera.copy(this.camera.position).sub(v).normalize();
        visible = normal.dot(toCamera) > 0.08;
      } else if (center && item !== center && this.hidden(v)) {
        visible = false; // behind the world
      }
      const away = this.camera.position.distanceTo(v);
      v.project(this.camera);
      if (v.z > 1 || v.z < -1) visible = false;
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      if (x < -40 || x > w + 40 || y < -20 || y > h + 20) visible = false;
      if (item === center) visible = false; // the world of this level is named by the map's title
      if (visible !== item.shown) {
        item.el.classList.toggle('off', !visible);
        item.shown = visible;
      }
      if (!visible) continue;
      // Seen from close, the model speaks for itself: no dot over it, and its name beside it.
      const across = item.pick && !item.surface ? (item.radius / away) * perUnit : 0;
      item.across = across;
      const close = across > (item.close ? 20 : 24);
      if (close !== !!item.close) {
        item.el.classList.toggle('close', close);
        item.close = close;
      }
      const beside = close ? Math.min(across * 0.72, w * 0.22) : 0;
      item.sx = x;
      item.sy = y;
      const move = `translate3d(${(x + beside).toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (move !== item.move) item.el.style.transform = item.move = move;
      const box = { x: x + beside + 7, y: y - 9, w: item.width, h: 18 };
      const must = item.priority >= 50 || item.flags.includes('fav');
      if (item.minor && !must && away > (this.view.near ?? Infinity)) {
        if (item.text !== false) {
          item.el.classList.add('nolabel');
          item.text = false;
        }
        continue;
      }
      const free = !placed.some((b) => box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y);
      // A name comes back only after a moment, or it would blink when two of them brush past each other.
      if (!free) item.blocked = now;
      const text = must || (free && (item.text !== false || now - (item.blocked ?? -1e4) > 350));
      if (text) placed.push(box);
      if (text !== item.text) {
        item.el.classList.toggle('nolabel', !text);
        item.text = text;
      }
    }
    // Brackets round the place picked, as large as it is on screen.
    const pick = this.framed;
    if (pick) {
      this.reticle.style.visibility = pick.shown && pick.sx != null ? '' : 'hidden';
      const size = Math.round(Math.min(2 * Math.max(15, pick.across * 1.05), Math.min(w, h) * 0.66));
      if (size !== this.reticle.size) this.reticle.style.width = this.reticle.style.height = `${(this.reticle.size = size)}px`;
      this.reticle.style.transform = `translate3d(${(pick.sx - size / 2).toFixed(1)}px, ${(pick.sy - size / 2).toFixed(1)}px, 0)`;
    }
  }
}

// MARK: - One map for the life of the page

let kept = null;
/** The map, in this element. Built once: leaving the Carte page and coming back shows it at once. */
export function openMap(container, handlers) {
  if (kept) kept.attach(container, handlers);
  else kept = new StarMap(container, handlers);
  return kept;
}
