// Stylized Anvil Asgard in Three.js, with the parts that show telemetry: shield, rear ramp,
// landing gear, engine glow, weapon tips, lights and hull damage.
//
// It is an original simplified shape, not the game's model (game assets are not licensed for reuse).
// A model the player provides (glTF/GLB, see useModel) can replace it.
// Axes: 1 unit = 1 m, nose toward +Z, up = +Y, right wing = +X. Drag to orbit, pinch to zoom.

import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from './vendor/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from './vendor/addons/environments/RoomEnvironment.js';

import { addTracks } from './tracks.js';
import { bleed, watch } from './bleed.js';
import { Exhaust, findNozzles, thrustOf } from './exhaust.js';
import { Gunfire } from './gunfire.js';
import { Shield, outline } from './shield.js';
import { Threat } from './threat.js';
import { ShipCamera, sideOf } from './ship-camera.js';

const COLORS = {
  engine: new THREE.Color(0.35, 0.7, 1),
  weapon: new THREE.Color(1, 0.45, 0.1),
  locked: new THREE.Color(0.9, 0.15, 0.1),
  unlocked: new THREE.Color(0.2, 0.85, 0.4),
  beacon: new THREE.Color(1, 0.95, 0.8),
  off: new THREE.Color(0, 0, 0),
  dim: new THREE.Color(0.15, 0.15, 0.15),
};

/** Deployed, or on its way there (landing gear, VTOL). */
const isOut = (state) => state === 'deployed' || state === 'deploying';
const known = (state) => !!state && state !== 'unknown';

/** Health of a quadrant whatever the ship's shield layout (1 bubble, 2 front/back, 4 quadrants). */
export function shieldValue(shields, quadrant) {
  const f = shields.faces ?? [];
  if (f.length === 0) return shields.level;
  if (f.length === 1) return f[0];
  if (f.length < 4) return quadrant === 'back' ? f[1] : f[0];
  return { front: f[0], back: f[1], left: f[2], right: f[3] }[quadrant];
}

/** Room taken by the moving parts of the stylized ship. */
const box3 = (...a) => [new THREE.Box3(new THREE.Vector3(...a.slice(0, 3)), new THREE.Vector3(...a.slice(3)))];
const STYLIZED_PARTS = { ramp: box3(-2.6, -3.5, -16.6, 2.6, 2.1, -11.9), gear: box3(-4, -5.5, -10, 4, -2, 10) };

export class ShipScene {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.5, 500);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 120;

    this.scene.add(new THREE.HemisphereLight(0x9fb4e6, 0x1a1d24, 1.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(30, 40, 20);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x6688ff, 0.8);
    rim.position.set(-30, 10, -30);
    this.scene.add(rim);

    this.ship = new THREE.Group();
    this.scene.add(this.ship);
    this.build();
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.eye = new ShipCamera(this.camera, this.controls);
    this.fitShip();

    // Animated parts move toward these targets each frame.
    this.target = { ramp: 0, gear: 0, vtol: 0, thrust: 0 };
    this.state = { ramp: 0, gear: 0, vtol: 0, thrust: 0 };
    this.pace = { speed: 0, at: 0, gain: 0 };
    this.wait = 0; // parts wait for the camera

    this.resize = this.resize.bind(this);
    this.observer = watch(container, this.resize);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /**
   * Shows a glTF/GLB model in place of the stylized ship, or the stylized ship again with no url.
   * options (from the model's .json file, all optional):
   * - rotateX/rotateY/rotateZ: degrees to turn the model so its nose points away from the default camera
   * - ramp / gear: {node | nodes, axis: 'x'|'y'|'z', angle: degrees} rotates named parts when open/deployed
   *   (a list of these moves several parts, each its own way: gear legs and folding wings),
   *   or {clip: 'name'} plays an animation of the file; clips named like ramp/door or gear/landing
   *   are used on their own.
   * - vtol: the same, for engines that tilt; they follow the ship's VTOL state only, never the gear.
   * - guns: [[x, y, z, width, 'node'], …], the end of each barrel that fires toward +Z, in the file's own units
   *   (width of the gun; node: the part that carries it when it moves). [] when no gun is drawn; without the
   *   option, the shots leave from the nose.
   * - look: [x, y, z], where to see the main door from, when something hides it from the usual side.
   * Throws if the file can't be loaded.
   */
  async useModel(url, options = {}) {
    const token = (this.modelToken = (this.modelToken ?? 0) + 1);
    if (!url) {
      this.removeModel();
      return;
    }
    // The stylized ship doesn't need the reflections.
    this.environment ??= studio(this.renderer);
    const gltf = await loadShip(url);
    if (token !== this.modelToken) return; // another model was asked for meanwhile
    this.removeModel();
    this.model = new LoadedModel(gltf, options);
    this.gunfire = new Gunfire(this.model.muzzles(options.guns), this.model.root);
    this.ship.add(this.model.root);
    this.scene.environment = this.environment;
    this.scene.environmentIntensity = 0.6;
    this.stylized.visible = false;
    this.fitShip();
    this.update(this.vehicle);
  }

  removeModel() {
    if (!this.model) return;
    this.ship.remove(this.model.root);
    this.gunfire.dispose();
    this.gunfire = null;
    this.model.dispose();
    this.model = null;
    this.scene.environment = null;
    this.stylized.visible = true;
    this.fitShip();
  }

  /** Wraps the shield round the ship shown and frames it. */
  fitShip() {
    const pose = (gear) => {
      this.model?.animate({ ...this.state, ramp: 0, gear, vtol: 0 });
      return outline(this.model?.root ?? this.stylized, this.ship);
    };
    this.outlines = [pose(0), pose(1)];
    this.shield.fit(...this.outlines);
    this.threat.fit(this.outlines[0]);
    this.eye.setShip(this.outlines[this.target?.gear ?? 0]);
    this.box = new THREE.Box3().setFromPoints(this.outlines[0]);
    const { min, max } = this.box, nose = max.z;
    this.spot.position.set(0, (min.y + max.y) / 2, nose);
    this.spot.target.position.set(0, -6, nose + 22);
  }

  /** The player takes the controls: the camera comes to the ship. */
  board() { this.eye.board(); }

  /** Shows a part that starts to move: 'ramp', 'gear' or 'vtol'. */
  show(kind, opening) {
    const corners = (box) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
    const boxes = this.model ? this.model.reach(kind) : STYLIZED_PARTS[kind];
    let view;
    if (kind === 'ramp') {
      if (!boxes?.length) return;
      view = { points: corners(boxes[0]), direction: this.model?.look ?? sideOf(boxes[0], this.box), fill: 0.6 }; // the first one is the main door
    } else if (kind === 'gear') {
      view = { points: boxes?.length ? boxes.flatMap(corners) : this.eye.points, direction: new THREE.Vector3(0.75, -0.1, 0.65).normalize(), fill: 0.85 };
    } else {
      const right = boxes?.filter((b) => b.max.x > 0) ?? [];
      view = right.length ? { points: right.flatMap(corners), direction: new THREE.Vector3(0.9, 0.2, -0.38).normalize(), fill: 0.72 }
        : { points: this.eye.points, direction: new THREE.Vector3(0.8, -0.12, -0.55).normalize(), fill: 0.9 };
    }
    if (this.eye.look(view, opening ? 4500 : 2800)) this.wait = performance.now() + 800;
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.gunfire?.dispose();
    this.model?.dispose();
    this.shield.dispose();
    this.threat.dispose();
    this.observer.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  resize() {
    bleed(this.container, this.renderer, this.camera);
    this.eye.resized();
  }

  frame() {
    const ease = (from, to, rate) => from + (to - from) * rate;
    const now = performance.now(), beats = Math.min(12, (now - (this.beat ?? now)) / 16.7);
    this.beat = now;
    if (now > this.wait) {
      // The same pace whatever the frame rate.
      const part = (kind, rate) => { this.state[kind] = ease(this.state[kind], this.target[kind], 1 - (1 - rate) ** beats); };
      part('ramp', 0.035);
      part('gear', 0.045);
      part('vtol', 0.04);
    }
    // Engines flare while they tilt, and answer the throttle faster than they cool down.
    const tilting = this.state.thrust > 0.05 ? Math.min(0.25, Math.abs(this.target.vtol - this.state.vtol)) : 0;
    const thrust = Math.min(1.3, this.target.thrust + tilting);
    this.state.thrust = ease(this.state.thrust, thrust, thrust > this.state.thrust ? 0.07 : 0.03);
    this.rampHinge.rotation.x = -1.75 * this.state.ramp;
    if (this.model) this.model.animate(this.state);
    if (this.model?.rolls && !this.still) {
      // Slower than the real speed when it is high: the eye would see the wheels turn backward.
      const speed = this.vehicle?.instruments?.speed ?? 0;
      this.pace.shown = ease(this.pace.shown ?? 0, speed, 1 - 0.94 ** beats);
      this.rolled = (this.rolled ?? 0) + 7 * Math.tanh(this.pace.shown / 7) * Math.min(0.1, beats * 0.0167);
      this.model.roll(this.rolled);
    }
    for (const leg of this.gear) {
      const s = 0.2 + 0.8 * this.state.gear;
      leg.scale.setScalar(s);
      leg.visible = this.state.gear > 0.03;
    }
    const t = performance.now() / 1000;
    this.shield.animate(t, this.still, this.state.gear, !!this.eye.away);
    if (this.stylized.visible) this.jets.animate(this.state.thrust, this.state.vtol, t);
    (this.gunfire ?? this.stylizedFire).animate(t, this.still);
    this.threat.animate(t, this.still);
    this.eye.animate();
    this.renderer.render(this.scene, this.camera);
  }

  /** Applies a vehicle from a snapshot (or null when the player isn't in a vehicle). */
  update(vehicle) {
    const before = this.vehicle;
    this.vehicle = vehicle;
    this.ship.visible = !!vehicle;
    if (!vehicle) return;
    const power = vehicle.power;
    const shipOn = power ? power.powerplants : true;

    const damage = Math.max(0, 0.6 - (vehicle.health ?? 1)) * 1.2;
    this.hull.emissive.setRGB(damage, damage * 0.1, damage * 0.05);

    // The game has no shields in NAV.
    const shieldsOn = !!vehicle.shields && vehicle.masterMode !== 'navigation' && shipOn && (power ? power.shieldGenerators && power.shieldEmitters : true);
    this.shield.set(shieldsOn, (face) => shieldValue(vehicle.shields, face));

    const enginesOn = shipOn && !!power?.engines;
    for (const m of this.engineGlows) m.color.copy(enginesOn ? COLORS.engine : COLORS.off);
    this.model?.setEngines(enginesOn);
    this.target.thrust = thrustOf(vehicle, this.gain(vehicle));
    const weaponsOn = shipOn && !!power?.weapons;
    for (const m of this.weaponTips) m.color.copy(weaponsOn ? COLORS.weapon : COLORS.dim);

    if (vehicle.doors?.open != null) this.target.ramp = vehicle.doors.open ? 1 : 0;
    const locked = vehicle.doors?.locked;
    this.rampEdge.color.copy(locked == null ? COLORS.dim : locked ? COLORS.locked : COLORS.unlocked);

    this.target.gear = isOut(vehicle.gear) ? 1 : 0;
    this.target.vtol = isOut(vehicle.vtol) ? 1 : 0;
    this.eye.points = this.outlines[this.target.gear];
    // Something moves on this same ship: go and look.
    if (before && before !== vehicle && before.name === vehicle.name) {
      const door = vehicle.doors?.open;
      if (door != null && before.doors?.open != null && door !== before.doors.open) this.show('ramp', door);
      else if (known(before.vtol) && known(vehicle.vtol) && isOut(before.vtol) !== isOut(vehicle.vtol)) this.show('vtol', isOut(vehicle.vtol));
      else if (known(before.gear) && known(vehicle.gear) && isOut(before.gear) !== isOut(vehicle.gear)) this.show('gear', isOut(vehicle.gear));
    }

    this.spot.visible = !!vehicle.lightsOn;
    for (const m of this.beacons) m.color.copy(vehicle.lightsOn ? COLORS.beacon : COLORS.dim);
  }

  /** Recoil the game reports, 0..1: the guns fire on the ship shown. */
  fire(recoil) {
    if (this.vehicle) (this.gunfire ?? this.stylizedFire).set(recoil, performance.now() / 1000);
  }

  /** What threatens the ship: { missile, hits } (combat.js). */
  threaten(combat) {
    this.threat.set(combat, performance.now() / 1000);
  }

  /** How fast the speed changes, m/s², smoothed over a few snapshots. */
  gain(vehicle) {
    const speed = vehicle.instruments?.speed ?? 0;
    const now = performance.now() / 1000;
    const seconds = now - this.pace.at;
    if (seconds < 0.05) return this.pace.gain;
    const gain = seconds < 2 ? (speed - this.pace.speed) / seconds : 0;
    this.pace = { ...this.pace, speed, at: now, gain: this.pace.gain + (gain - this.pace.gain) * 0.3 };
    return this.pace.gain;
  }

  // MARK: - Construction

  build() {
    this.hull = new THREE.MeshStandardMaterial({ color: 0x8c8f96, metalness: 0.6, roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3d4047, metalness: 0.8, roughness: 0.5 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1a4059, emissive: 0x0d3348, metalness: 0.1, roughness: 0.05 });
    this.engineGlows = [];
    this.weaponTips = [];
    this.beacons = [];

    this.stylized = new THREE.Group();
    this.ship.add(this.stylized);
    const box = (w, h, l, r, material, x, y, z) => this.add(new RoundedBoxGeometry(w, h, l, 3, r), material, x, y, z);
    const cylinder = (radius, height, material, x, y, z) => {
      const mesh = this.add(new THREE.CylinderGeometry(radius, radius, height, 24), material, x, y, z);
      mesh.rotation.x = Math.PI / 2;
      return mesh;
    };

    // Fuselage (troop bay), cockpit section, nose, canopy and dorsal spine.
    box(7, 5, 22, 0.8, this.hull, 0, 0, -1);
    box(5.4, 3.8, 7, 1.2, this.hull, 0, 0.4, 12);
    box(4.2, 2.4, 3, 1, this.hull, 0, 0, 16.5);
    box(4, 0.4, 4.5, 0.2, glass, 0, 2.3, 12.8).rotation.x = 0.32;
    box(2.4, 1.2, 16, 0.5, dark, 0, 3, -2);

    for (const side of [-1, 1]) {
      box(10, 0.8, 7, 0.3, this.hull, side * 8, -0.6, -3).rotation.y = side * 0.18;
      cylinder(1.5, 8, dark, side * 13, -0.6, -4);
      this.glow(side * 13, -0.6, -8.1, 1.2);
      cylinder(0.25, 3, dark, side * 13, -0.6, 1.3);
      this.tip(side * 13, -0.6, 2.9);
      cylinder(0.22, 2.2, dark, side * 1.6, -1.5, 17.5);
      this.tip(side * 1.6, -1.5, 18.7);
      cylinder(1.1, 2.5, dark, side * 2.4, 1.6, -12.8);
      this.glow(side * 2.4, 1.6, -14.1, 0.9);
    }

    this.stylized.updateMatrixWorld(true);
    this.jets = new Exhaust(COLORS.engine);
    for (const [x, y, z, r] of [[13, -0.6, -8.2, 1.2], [2.4, 1.6, -14.2, 0.9]]) {
      for (const side of [-1, 1]) {
        this.jets.add(this.stylized, this.stylized, { position: new THREE.Vector3(side * x, y, z), direction: new THREE.Vector3(0, 0, -1), rx: r, ry: r });
      }
    }

    const muzzle = (x, y, z) => ({ parent: this.stylized, position: new THREE.Vector3(x, y, z), width: 0.25 });
    this.stylizedFire = new Gunfire([muzzle(-13, -0.6, 3.1), muzzle(13, -0.6, 3.1), muzzle(-1.6, -1.5, 18.9), muzzle(1.6, -1.5, 18.9)], this.stylized);

    // Rear ramp: hinge at the bottom of the rear opening; closed = vertical, open = lowered backward.
    this.rampHinge = new THREE.Group();
    this.rampHinge.position.set(0, -2.5, -12.1);
    const ramp = new THREE.Mesh(new RoundedBoxGeometry(5.2, 4.6, 0.35, 2, 0.1), this.hull);
    ramp.position.set(0, 2.3, 0);
    this.rampEdge = new THREE.MeshBasicMaterial({ color: COLORS.dim });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.25, 0.45), this.rampEdge);
    edge.position.set(0, 4.55, 0);
    this.rampHinge.add(ramp, edge);
    this.stylized.add(this.rampHinge);

    // Landing gear.
    const gearMaterial = new THREE.MeshStandardMaterial({ color: 0x4d4d4d, metalness: 0.5, roughness: 0.6 });
    this.gear = [[-2.6, 8], [2.6, 8], [-2.6, -8], [2.6, -8]].map(([x, z]) => {
      const leg = new THREE.Group();
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.4, 12), gearMaterial);
      const foot = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.3, 1.8, 2, 0.1), gearMaterial);
      foot.position.y = -1.2;
      leg.add(strut, foot);
      leg.position.set(x, -3.7, z);
      this.stylized.add(leg);
      return leg;
    });

    // Lights: nose spotlight and three beacons.
    this.spot = new THREE.SpotLight(0xffffff, 400, 80, 0.6, 0.4);
    this.spot.position.set(0, -1.2, 18);
    this.spot.target.position.set(0, -6, 40);
    this.ship.add(this.spot, this.spot.target);
    for (const [x, y, z] of [[-18, -0.6, -3], [18, -0.6, -3], [0, 3.7, -9]]) {
      const material = new THREE.MeshBasicMaterial({ color: COLORS.dim });
      this.beacons.push(material);
      this.add(new THREE.SphereGeometry(0.35, 12, 8), material, x, y, z);
    }

    this.shield = new Shield();
    this.ship.add(this.shield.mesh);
    this.threat = new Threat(this.ship);
  }

  add(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    this.stylized.add(mesh);
    return mesh;
  }

  glow(x, y, z, radius) {
    const material = new THREE.MeshBasicMaterial({ color: COLORS.off });
    this.engineGlows.push(material);
    this.add(new THREE.CylinderGeometry(radius, radius, 0.25, 24), material, x, y, z).rotation.x = Math.PI / 2;
  }

  tip(x, y, z) {
    const material = new THREE.MeshBasicMaterial({ color: COLORS.dim });
    this.weaponTips.push(material);
    this.add(new THREE.SphereGeometry(0.35, 12, 8), material, x, y, z);
  }
}

let loader = null;
/** The content of a ship's .glb file. */
export function loadShip(url) {
  loader ??= new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('vendor/draco/'));
  return loader.loadAsync(url);
}

/** Reflections for a model's metal and paint. */
export function studio(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  return texture;
}

/** Longest side of a loaded model, in scene units, so it fits the view like the stylized ship. */
export const MODEL_SIZE = 30;
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

/** A glTF model, centered and scaled to fit the view, with its moving parts. */
export class LoadedModel {
  constructor(gltf, options) {
    const deg = THREE.MathUtils.degToRad;
    const model = gltf.scene;
    this.tracks = addTracks(THREE, model, options.tracks);
    model.rotation.set(deg(options.rotateX ?? 0), deg(options.rotateY ?? 0), deg(options.rotateZ ?? 0));
    model.updateMatrixWorld(true);

    // Center it on the origin and scale it to MODEL_SIZE, whatever its units.
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = MODEL_SIZE / Math.max(size.x, size.y, size.z, 1e-6);
    this.box = box;
    this.scale = scale;
    this.content = model;
    this.root = new THREE.Group();
    const pivot = new THREE.Group();
    pivot.scale.setScalar(scale);
    model.position.sub(box.getCenter(new THREE.Vector3()));
    pivot.add(model);
    this.root.add(pivot);
    this.size = size.multiplyScalar(scale);

    model.traverse((o) => {
      if (o.isMesh) o.frustumCulled = false;
    });

    this.mixer = new THREE.AnimationMixer(model);
    const clips = gltf.animations ?? [];
    const part = (config, pattern) => {
      if (Array.isArray(config)) {
        // Several parts, each with its own nodes, axis and angle (e.g. gear legs and folding wings).
        const parts = config.map((c) => part(c, pattern)).filter((p) => p?.nodes);
        return parts.length ? { nodes: parts.flatMap((p) => p.nodes) } : null;
      }
      if (config?.clip || !config) {
        const clip = clips.find((c) => (config?.clip ? c.name === config.clip : pattern.test(c.name)));
        if (clip) {
          const action = this.mixer.clipAction(clip);
          action.play();
          action.paused = true;
          return { clip, action };
        }
        return null;
      }
      const names = config.nodes ?? (config.node ? [config.node] : []);
      const nodes = names.map((n) => model.getObjectByName(n)).filter(Boolean);
      if (!nodes.length) return null;
      const axis = AXES[config.axis ?? 'x'] ?? AXES.x;
      const angle = deg(config.angle ?? -90);
      return { nodes: nodes.map((n) => ({ n, base: n.quaternion.clone(), axis, angle })) };
    };
    // Engine exhausts: materials named like "EngineGlow" light up with engine power.
    this.glows = [];
    model.traverse((o) => {
      for (const m of o.isMesh ? [o.material].flat() : []) {
        if (/glow|exhaust/i.test(m.name) && !this.glows.includes(m)) this.glows.push(m);
      }
    });
    this.glowIntensity = this.glows.map((m) => m.emissiveIntensity);
    this.glowColor = this.glows.map((m) => m.color.clone());
    this.look = options.look ? new THREE.Vector3(...options.look).normalize() : null;
    this.ramp = part(options.ramp, /ramp|door|hatch|rampe|porte/i);
    this.gear = part(options.gear, /gear|landing|train/i);
    this.vtol = part(options.vtol, /vtol/i);
    this.turn = new THREE.Quaternion();
    // Wheels of a ground vehicle, turning about X; the distance travelled rolls them.
    this.wheels = (options.wheels ? [options.wheels].flat() : []).flatMap(({ nodes, radius }) =>
      nodes.map((n) => model.getObjectByName(n)).filter(Boolean).map((n) => ({ n, base: n.quaternion.clone(), radius })));
    this.rolls = !!this.tracks || this.wheels.length > 0;
    // Jets behind the nozzles, before any part moves.
    this.enginesOn = false;
    const nozzles = [];
    model.traverse((o) => { if (o.isMesh && [o.material].flat().some((m) => this.glows.includes(m))) nozzles.push(o); });
    this.root.updateMatrixWorld(true);
    this.exhaust = new Exhaust(this.glows[0]?.emissive ?? COLORS.engine);
    for (const nozzle of findNozzles(nozzles, this.root)) this.exhaust.add(nozzle.parent, this.root, nozzle);
  }

  /** The ends of the guns, in the root's space, for Gunfire (see useModel, `guns`). Ask before any part moves. */
  muzzles(guns) {
    const { min, max } = this.box;
    if (!guns) {
      const nose = new THREE.Vector3(0, (min.y + max.y) / 2, max.z).sub(this.box.getCenter(new THREE.Vector3())).multiplyScalar(this.scale);
      return [{ parent: this.root, position: nose, width: 0.3 }];
    }
    this.root.updateWorldMatrix(true, true);
    const toRoot = this.root.matrixWorld.clone().invert().multiply(this.content.matrixWorld);
    return guns.map(([x, y, z, width = 0.2, node]) => ({
      parent: (node && this.content.getObjectByName(node)) || this.root,
      position: new THREE.Vector3(x, y, z).applyMatrix4(toRoot), width: width * this.scale,
    }));
  }

  /** The room each moving part takes, closed and open: one box per node (legs only for 'gear', when they are named so). */
  reach(kind) {
    let nodes = this[kind]?.nodes;
    if (!nodes) return null;
    if (kind === 'gear' && nodes.some(({ n }) => /gear/i.test(n.name))) nodes = nodes.filter(({ n }) => /^gear(?!door)/i.test(n.name));
    const back = new THREE.Matrix4(), box = new THREE.Box3();
    const boxes = nodes.map(() => new THREE.Box3()), now = nodes.map(({ n }) => n.quaternion.clone());
    for (const value of [0, 1]) {
      for (const { n, base, axis, angle } of nodes) n.quaternion.copy(base).multiply(this.turn.setFromAxisAngle(axis, angle * value));
      this.root.updateWorldMatrix(true, true);
      back.copy(this.root.matrixWorld).invert();
      nodes.forEach(({ n }, i) => n.traverse((o) => {
        if (!o.isMesh || o.userData.effect) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        boxes[i].union(box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(back));
      }));
    }
    nodes.forEach(({ n }, i) => n.quaternion.copy(now[i]));
    this.root.updateWorldMatrix(true, true);
    return boxes;
  }

  setEngines(on) {
    this.enginesOn = on;
    this.glows.forEach((m, i) => {
      m.emissiveIntensity = on ? this.glowIntensity[i] : 0;
      if (on) m.color.copy(this.glowColor[i]);
      else m.color.setScalar(0.08);
    });
  }

  /** Wheels and tracks after `distance` metres. */
  roll(distance) {
    for (const { n, base, radius } of this.wheels) n.quaternion.copy(base).multiply(this.turn.setFromAxisAngle(AXES.x, (distance / radius) % (2 * Math.PI)));
    this.tracks?.roll(distance);
  }

  animate(state) {
    let changed = false;
    for (const [moving, value = 0] of [[this.ramp, state.ramp], [this.gear, state.gear], [this.vtol, state.vtol]]) {
      if (!moving) continue;
      if (moving.action) {
        moving.action.time = value * moving.clip.duration;
        changed = true;
      } else {
        for (const { n, base, axis, angle } of moving.nodes) {
          n.quaternion.copy(base).multiply(this.turn.setFromAxisAngle(axis, angle * value));
        }
      }
    }
    if (changed) this.mixer.update(0);
    const thrust = state.thrust ?? 0;
    this.exhaust.animate(thrust, state.vtol ?? 0, performance.now() / 1000);
    // The nozzles themselves heat up too.
    if (this.enginesOn) this.glows.forEach((m, i) => { m.emissiveIntensity = this.glowIntensity[i] * (0.7 + 0.9 * thrust); });
  }

  dispose() {
    this.mixer.stopAllAction();
    this.exhaust.dispose();
    this.tracks?.dispose();
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) {
        for (const value of Object.values(m)) if (value?.isTexture) value.dispose();
        m.dispose();
      }
    });
  }
}
