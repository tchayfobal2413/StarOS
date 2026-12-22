// Animated 3D Star Map of the Nav page, drawn from the UEX catalog (see explorer.js).
//
// Four levels, the one shown follows the explorer's folder: the universe (systems and jump lanes),
// a system (its star, planets on their orbits, stations at the Lagrange points, jump points), a planet
// (its moons, orbital stations, and places on the ground) and a moon. Tap a planet to fly into it.
//
// An original schematic drawing, not the game's map (its art isn't licensed for reuse). UEX gives no
// coordinates: orbits are spaced evenly and places sit where their name hashes to. Only the hierarchy and
// the order from the star are real. The worlds are painted in worlds.js, the stations modelled in stations.js.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { jumpPoint, stationMesh } from './stations.js';
import { Painter, globe, halo, hash, key, lookOf, lump, random, ringMesh, rocks, skyDome, starLook, sunMesh, unit } from './worlds.js';

// MARK: - Small tools

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const BODIES = new Set(['system', 'planet', 'moon']);

// MARK: - Looks

const CYAN = new THREE.Color('#62c2ff');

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

/** Orbit whose line is brighter just behind the planet and fades along its way. `material.uniforms.head`: where it is. */
function orbitLine(radius, color, strength = 1) {
  const points = [];
  for (let i = 0; i <= 200; i++) {
    const a = (i / 200) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, head: { value: 0 }, strength: { value: strength } },
    vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 color; uniform float head, strength; varying vec3 p;
      void main() {
        float behind = mod(head - atan(p.z, p.x), 6.2831853) / 6.2831853;
        gl_FragColor = vec4(color, strength * (0.14 + 0.75 * exp(-behind * 5.0)));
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
/** Radius of an orbit from its rank (0: the closest). */
const ORBIT = (i) => 18 + i * 11;
const UP = new THREE.Vector3(0, 1, 0);

/** A ring of tumbling rocks in a haze of dust, thicker in the middle. */
function asteroidBelt(radius, width, seed, color) {
  const group = new THREE.Group();
  const around = (rnd, p) => {
    const a = rnd() * Math.PI * 2;
    const r = radius + (rnd() + rnd() + rnd() - 1.5) * width;
    p.set(Math.cos(a) * r, (rnd() + rnd() - 1) * width * 0.2, Math.sin(a) * r);
  };
  group.add(rocks(1000, seed, color, (rnd, p) => { around(rnd, p); return 0.035 + 0.13 * rnd() ** 4; }));
  const count = 5000, at = new Float32Array(count * 3), p = new THREE.Vector3(), rnd = random(seed + 1);
  for (let i = 0; i < count; i++) {
    around(rnd, p);
    p.toArray(at, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.07, color, transparent: true, opacity: 0.55, depthWrite: false })));
  return group;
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
    // The player takes the camera; a station being followed stays the center of its moves.
    this.controls.addEventListener('start', () => {
      if (this.tween?.done) return; // on the way into a planet
      if (this.tween?.item) this.track(this.tween.item);
      this.tween = null;
    });
    this.painter = new Painter(this.renderer);
    this.sky = skyDome();
    this.scene.add(this.sky, this.starfield());

    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.old = [];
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
    for (const world of this.old.splice(0)) this.free(world);
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    this.painter.dispose();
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
    this.track(null);
    if (this.view) this.fly(this.frameOf(), 900);
    if (this.state.selected) this.aim();
  }

  // MARK: Levels

  clear() {
    // The old level is freed once the new one is drawn: until then its shaders are shared, not compiled again.
    const old = new THREE.Group();
    while (this.world.children.length) old.add(this.world.children[0]);
    this.old.push(old);
    this.follow = null;
    this.labels.replaceChildren();
    this.items = [];
    this.byId = new Map();
    this.routeLine = null;
    this.flows = [];
    this.spinners = [];
    this.suns = [];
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
      if (o.material) o.material.dispose(); // the glow texture and the painted ones stay
      if (o.isInstancedMesh) o.dispose();
    });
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
    this.painter.trim();
    const node = viewId ? this.catalog.byId.get(viewId) : null;
    this.sky.material.uniforms.map.value = this.painter.sky(node ? this.systemOf(node) : 'universe');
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
  add(node, { pos, kind = node.kind, label = node.name, sub = '', radius = 0, surface = null, pick = null, action = 'select', ghost = false, orbits = false }) {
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
    const item = { id: node?.id ?? `ghost:${label}`, node, kind, pos, radius, surface, action, el, ghost, orbits, width: 0, shown: null, text: null, flags: '' };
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
      this.world.add(star, shine);
      this.spinners.push({ pulse: shine, base: 13, phase: unit(sys.id) * 6 });
      const worlds = this.kids(sys.id, 'planet'), planets = worlds.length;
      // Its planets in miniature, in their real order and colors.
      const disc = new THREE.Group();
      disc.position.copy(p);
      disc.rotation.set((unit(`${sys.id}x`) - 0.5) * 0.5, 0, (unit(`${sys.id}z`) - 0.5) * 0.5);
      this.world.add(disc);
      worlds.forEach((w, i) => {
        const r = 3.4 + i * 1.15, look = lookOf(w), a = unit(w.id) * Math.PI * 2;
        const line = orbitLine(r, color, 0.55);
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
    this.world.add(star, corona, new THREE.AmbientLight('#8fa2c8', 1.1));
    const light = new THREE.PointLight(color.clone().lerp(new THREE.Color('#ffffff'), 0.5), 4.4, 0, 0);
    this.world.add(light);
    this.spinners.push({ pulse: corona, base: 46, phase: 2 });
    this.add(sys, { pos: (v) => v.set(0, 0, 0), kind: 'star', label: sys.name, sub: 'Étoile', radius: 3.2, pick: star, action: 'none' });
    const center = new THREE.Vector3(0, 0, 0);

    const planets = this.kids(sys.id, 'planet');
    const orbits = [];
    const ranked = planets.filter((p) => !lookOf(p).lumpy);
    planets.forEach((planet) => {
      // Delamar is an asteroid of the Glaciem Ring, not a planet of its own rank.
      const r = ORBIT(lookOf(planet).lumpy ? BELTS.glaciemring - 0.5 : ranked.indexOf(planet));
      const size = lookOf(planet).size * 1.25;
      const pivot = new THREE.Group();
      const { group, spin } = this.worldGroup(planet, size, 512, center, { fill: 0.4, segments: 64 });
      group.rotation.z = (unit(`${planet.id}tilt`) - 0.5) * 0.5;
      pivot.add(group);
      // Its moons going round it (they get names one level down).
      const moons = this.kids(planet.id, 'moon');
      const moonDots = moons.map((m, j) => {
        const dot = this.worldGroup(m, 0.24, 256, center, { fill: 0.4, segments: 24 }).group;
        pivot.add(dot);
        return { dot, r: size * (lookOf(planet).ring?.outer ?? 1) + 0.9 + j * 0.55, w: 1.4 / (1 + j * 0.5), a: unit(m.id) * 6.28 };
      });
      this.world.add(pivot);
      const ringLine = orbitLine(r, '#7cc8ff');
      this.world.add(ringLine);
      const orbit = { r, near: Math.max(4, size + 1.8), a: unit(sys.id) * Math.PI * 2 + ranked.indexOf(planet) * 2.4, w: (Math.PI * 2) / (170 * (r / 18) ** 1.5), pivot, mesh: spin, moonDots, ring: ringLine };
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
          this.add(st, { pos: (v) => v.copy(mesh3.position), kind: 'station', label: shortName(st), sub: `L${point} · ${planet.name}`, radius: 0.85, pick: mesh3 });
        });
      }
    });
    const outer = ORBIT(Math.max(0, ranked.length - 1));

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
      this.add(gate, { pos: (v) => v.copy(p), kind: 'gateway', label: `Portail ${gate.gateway}`, sub: 'Point de saut', radius: 2.4, pick: portal });
    }

    // Asteroid belts named in the catalog (Aaron Halo, between Crusader and ArcCorp).
    const loose = this.kids(sys.id).filter((n) => !BODIES.has(n.kind) && !n.gateway);
    const belts = [];
    for (const n of loose) {
      const inner = BELTS[key(n.name)];
      if (!inner || ranked.length < inner) continue;
      const r = ORBIT(inner - 0.5);
      const belt = asteroidBelt(r, 3.2, hash(n.id), system === 'nyx' ? '#7fa6c4' : '#b0a08a');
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
      const mesh = stationMesh(n, system, 0.8);
      mesh.position.copy(p);
      this.world.add(mesh);
      this.add(n, { pos: (v) => v.copy(p), sub: n.detail || '', radius: 0.8, pick: mesh }).minor = true;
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

  /** A planet or a moon: the world turning, its moons, its stations, and its places on the ground. */
  body(node) {
    const look = lookOf(node);
    const moon = node.kind === 'moon';
    const R = moon ? 3.4 : look.gas ? 5.8 : look.lumpy ? 4 : 5;
    const sun = new THREE.Vector3(-0.72, 0.34, 0.6).normalize();
    const far = sun.clone().multiplyScalar(1000);
    const systemName = this.systemOf(node);
    const light = new THREE.DirectionalLight('#fff3df', 3.2);
    light.position.copy(sun).multiplyScalar(100);
    this.world.add(light, new THREE.AmbientLight('#7f93b8', 0.7));
    // The system's star, far away in the direction of the light.
    const system = this.catalog.path(node.id).find((p) => p.kind === 'system');
    if (system) {
      const s = this.sun(system, 9);
      const shine = glowSprite(starLook(system).color, 150, 0.7);
      s.position.copy(sun).multiplyScalar(700);
      shine.position.copy(s.position);
      this.world.add(s, shine);
    }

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
    const direction = (id) => {
      const { lat, lon } = coords.get(id);
      return new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    };
    const cities = ground.filter((n) => n.kind === 'city');

    // Cities light the ground around them; the floating ones of a gas giant only have their own glow.
    const { group: tilt, spin, ball } = this.worldGroup(node, R, 2048, far, { fill: 0.05, segments: 160, spots: look.gas ? [] : cities.slice(0, 4).map((n) => [direction(n.id), 0.1]) });
    tilt.rotation.z = look.ring ? 0.3 : (unit(`${node.id}tilt`) - 0.5) * 0.5;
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
      const r = R * (look.ring && !look.ring.thin ? 1.75 : 1.45) + i * 1.1;
      plane.add(ring(r, CYAN, 0.16, 96));
      const mesh = stationMesh(st, systemName, 0.8);
      plane.add(mesh);
      this.world.add(plane);
      this.add(st, { pos: (v) => mesh.getWorldPosition(v), sub: 'Station orbitale', radius: 0.8, pick: mesh, orbits: true });
      return { mesh, r, a: unit(st.id) * 6.28, w: (Math.PI * 2) / (150 + i * 40) };
    });

    // Moons.
    const moons = this.kids(node.id, 'moon').map((m, j) => {
      const r = R * Math.max(1.95, (look.ring?.outer ?? 0) + 0.25) + j * 2.8;
      const size = 0.9 + unit(m.id) * 0.45;
      const plane = new THREE.Group();
      plane.rotation.x = (unit(`${m.id}inc`) - 0.5) * 0.18;
      plane.add(ring(r, CYAN, 0.2));
      const { group: mesh, spin: turn } = this.worldGroup(m, size, 512, far, { fill: 0.12, segments: 64 });
      mesh.rotation.z = lookOf(m).ring ? 0.3 : 0;
      plane.add(mesh);
      this.world.add(plane);
      this.add(m, { pos: (v) => mesh.getWorldPosition(v), sub: `${this.catalog.below.get(m.id)} lieux`, radius: size, pick: mesh, action: 'open' });
      return { mesh, turn, r, a: unit(m.id) * 6.28, w: (Math.PI * 2) / (240 * (r / (R * 1.95)) ** 1.5) };
    });
    const outer = moons.length ? moons[moons.length - 1].r + 1.5 : Math.max(R * (look.ring?.outer ?? 0), R * 1.45 + stations.length * 1.1 + 1);
    return {
      radius: R,
      spin,
      fit: { center: new THREE.Vector3(0, 0, 0), reach: Math.max(R * 1.7, outer * 0.85), elevation: 0.42, side: 0.25 },
      min: R * 1.35, max: Math.max(outer * 5, R * 12),
      update: (t, dt) => {
        spin.rotation.y += dt * ((Math.PI * 2) / 400);
        ball.material.uniforms.drift.value = -t * 0.0004;
        for (const o of orbiters) {
          const a = o.a + o.w * t;
          o.mesh.position.set(Math.cos(a) * o.r, 0, Math.sin(a) * o.r);
          o.mesh.rotation.y = -a + t * 0.02;
        }
        for (const m of moons) {
          const a = m.a + m.w * t;
          m.mesh.position.set(Math.cos(a) * m.r, 0, Math.sin(a) * m.r);
          m.turn.rotation.y += dt * 0.05;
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
      // Nothing picked any more: back from the station to the whole level.
      if (this.follow && this.view) this.fly(this.frameOf(), 900);
      this.track(null);
      return;
    }
    const p = item.pos(new THREE.Vector3());
    if (item.surface) {
      // On the ground: turn round the world to face it.
      const dist = this.view.radius * 2.6;
      const n = item.surface(new THREE.Vector3());
      const up = new THREE.Vector3(0, 1, 0);
      const dir = n.clone().multiplyScalar(0.92).add(up.multiplyScalar(0.25)).normalize();
      this.track(null);
      this.fly({ target: new THREE.Vector3(0, 0, 0), position: dir.multiplyScalar(dist) }, 1100);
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
    this.fly({ target: p, position: p.clone().add(dir.multiplyScalar(dist)) }, 1300);
    this.tween.item = item;
    this.tween.last = p.clone();
  }

  /** Keeps a moving thing in the middle from now on (null: stop). */
  track(item) {
    this.follow = item;
    this.last = item ? item.pos(new THREE.Vector3()) : null;
    this.limits();
  }

  limits() {
    this.controls.minDistance = this.follow ? this.follow.radius * 1.6 : this.view?.min ?? 1;
    this.controls.maxDistance = this.view?.max ?? 1000;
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
        item.close = false;
        item.text = null;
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
      if (s.turn && !this.paused) s.turn.rotation.y -= dt * s.speed;
    }
    for (const s of this.suns ?? []) s.tick(now / 1000);

    if (this.tween) {
      const tw = this.tween;
      if (tw.item) {
        // Aim at where it is now, not where it was at the start.
        const p = tw.item.pos(this.tmp);
        const delta = p.clone().sub(tw.last);
        tw.end.target.add(delta);
        tw.end.position.add(delta);
        tw.last.copy(p);
      }
      const k = Math.min(1, (now - tw.start) / tw.ms);
      const e = ease(k);
      this.controls.target.lerpVectors(tw.from.target, tw.end.target, e);
      this.camera.position.lerpVectors(tw.from.position, tw.end.position, e);
      if (k >= 1) {
        this.tween = null;
        if (tw.item) this.track(tw.item);
        else this.limits();
        tw.done?.();
      }
    } else if (this.follow) {
      // The camera goes with the station; round a world it turns with it, or the world would end up in between.
      const p = this.follow.pos(this.tmp);
      if (this.follow.orbits) {
        const turn = new THREE.Quaternion().setFromUnitVectors(this.last.clone().normalize(), p.clone().normalize());
        this.camera.position.sub(this.last).applyQuaternion(turn).add(p);
        this.controls.target.sub(this.last).applyQuaternion(turn).add(p);
      } else {
        const delta = p.clone().sub(this.last);
        this.controls.target.add(delta);
        this.camera.position.add(delta);
      }
      this.last.copy(p);
    }
    if (!this.tween) this.keepInReach();
    this.controls.update();
    this.updateRoute();
    this.renderer.render(this.scene, this.camera);
    for (const world of this.old.splice(0)) this.free(world);
    this.layout();
  }

  /** Whether the world of this level (at the center) is between the camera and a point. */
  hidden(point) {
    const c = this.camera.position, d = point.clone().sub(c), len = d.length();
    d.divideScalar(len);
    const along = -c.dot(d);
    return along > 0 && along < len && c.clone().addScaledVector(d, along).length() < this.view.radius * 0.97;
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
        item.el.style.display = visible ? '' : 'none';
        item.shown = visible;
      }
      if (!visible) continue;
      // Seen from close, the model speaks for itself: no dot over it, and its name beside it.
      const across = item.pick && !item.surface ? (item.radius / away) * (h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)))) : 0;
      const close = across > 22;
      if (close !== !!item.close) {
        item.el.classList.toggle('close', close);
        item.close = close;
      }
      const beside = close ? Math.min(across * 0.72, w * 0.22) : 0;
      item.sx = x;
      item.sy = y;
      item.el.style.transform = `translate3d(${(x + beside).toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (!item.width) item.width = item.el.querySelector('.lbl').offsetWidth || 60;
      const box = { x: x + beside + 7, y: y - 9, w: item.width, h: 18 };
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
