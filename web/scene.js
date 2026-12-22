// Stylized Anvil Asgard in Three.js, with the parts that show telemetry: shield quadrants, rear ramp,
// landing gear, engine glow, weapon tips, lights and hull damage.
//
// It is an original simplified shape, not the game's model (game assets are not licensed for reuse).
// A model the player provides (glTF/GLB, see useModel) can replace it.
// Axes: 1 unit = 1 m, nose toward +Z, up = +Y, right wing = +X. Drag to orbit, pinch to zoom.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { bleed, watch } from './bleed.js';
import { Exhaust, findNozzles, thrustOf } from './exhaust.js';

const COLORS = {
  engine: new THREE.Color(0.35, 0.7, 1),
  weapon: new THREE.Color(1, 0.45, 0.1),
  locked: new THREE.Color(0.9, 0.15, 0.1),
  unlocked: new THREE.Color(0.2, 0.85, 0.4),
  beacon: new THREE.Color(1, 0.95, 0.8),
  off: new THREE.Color(0, 0, 0),
  dim: new THREE.Color(0.15, 0.15, 0.15),
};

function healthColor(value) {
  const v = Math.min(1, Math.max(0, value));
  return v > 0.5 ? new THREE.Color((1 - v) * 2 * 0.9, 0.8, 0.3 * v) : new THREE.Color(0.9, v * 2 * 0.8, 0.05);
}

// Quadrants by azimuth from +Z (front) toward +X (right).
const QUADRANTS = [
  ['front', -Math.PI / 4], ['right', Math.PI / 4], ['back', (3 * Math.PI) / 4], ['left', (5 * Math.PI) / 4],
];

/** Bubble that glows at its rim and stays see-through in the middle, so the ship shows. */
function shieldMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: healthColor(1) }, opacity: { value: 1 } },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 world = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-world.xyz);
        gl_Position = projectionMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 color;
      uniform float opacity;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
        float glow = 0.025 + 0.45 * pow(rim, 4.0);
        gl_FragColor = vec4(color * glow * opacity, 1.0);
      }`,
    transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
}

/** Health of a quadrant whatever the ship's shield layout (1 bubble, 2 front/back, 4 quadrants). */
export function shieldValue(shields, quadrant) {
  const f = shields.faces ?? [];
  if (f.length === 0) return shields.level;
  if (f.length === 1) return f[0];
  if (f.length < 4) return quadrant === 'back' ? f[1] : f[0];
  return { front: f[0], back: f[1], left: f[2], right: f[3] }[quadrant];
}

export class ShipScene {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.5, 500);
    this.camera.position.set(47, 18, 18); // nose and side, so the jets show
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 25;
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

    // Animated parts move toward these targets each frame.
    this.target = { ramp: 0, gear: 0, vtol: 0, thrust: 0 };
    this.state = { ramp: 0, gear: 0, vtol: 0, thrust: 0 };
    this.pace = { speed: 0, at: 0, gain: 0 };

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
    this.ship.add(this.model.root);
    this.scene.environment = this.environment;
    this.scene.environmentIntensity = 0.6;
    this.stylized.visible = false;
    this.fitShields(this.model.size);
    this.update(this.vehicle);
  }

  removeModel() {
    if (!this.model) return;
    this.ship.remove(this.model.root);
    this.model.dispose();
    this.model = null;
    this.scene.environment = null;
    this.stylized.visible = true;
    this.fitShields(null);
  }

  /** Sizes the shield bubble around the model (half extents in m), or back to the stylized ship. */
  fitShields(size) {
    for (const mesh of Object.values(this.shieldMeshes)) {
      if (size) {
        // An ellipsoid around a box needs about √3 × its half extents; real hulls are rounder.
        mesh.scale.set(size.x * 0.8, Math.max(size.y * 0.8, size.x * 0.22), size.z * 0.8);
        mesh.position.y = 0;
      } else {
        mesh.scale.set(17, 7.5, 21);
        mesh.position.y = 0.3;
      }
    }
    if (size) {
      this.spot.position.set(0, 0, size.z / 2);
      this.spot.target.position.set(0, -6, size.z / 2 + 22);
    } else {
      this.spot.position.set(0, -1.2, 18);
      this.spot.target.position.set(0, -6, 40);
    }
  }

  dispose() {
    this.removeModel();
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  resize() {
    bleed(this.container, this.renderer, this.camera);
  }

  frame() {
    const ease = (from, to, rate) => from + (to - from) * rate;
    this.state.ramp = ease(this.state.ramp, this.target.ramp, 0.06);
    this.state.gear = ease(this.state.gear, this.target.gear, 0.08);
    this.state.vtol = ease(this.state.vtol, this.target.vtol, 0.05);
    // Engines flare while they tilt, and answer the throttle faster than they cool down.
    const tilting = this.state.thrust > 0.05 ? Math.min(0.25, Math.abs(this.target.vtol - this.state.vtol)) : 0;
    const thrust = Math.min(1.3, this.target.thrust + tilting);
    this.state.thrust = ease(this.state.thrust, thrust, thrust > this.state.thrust ? 0.07 : 0.03);
    this.rampHinge.rotation.x = -1.75 * this.state.ramp;
    if (this.model) this.model.animate(this.state);
    for (const leg of this.gear) {
      const s = 0.2 + 0.8 * this.state.gear;
      leg.scale.setScalar(s);
      leg.visible = this.state.gear > 0.03;
    }
    // Slow shield shimmer.
    const t = performance.now() / 1000;
    for (const [i, mesh] of Object.values(this.shieldMeshes).entries()) {
      mesh.material.uniforms.opacity.value = mesh.userData.baseOpacity * (0.85 + 0.15 * Math.sin(t * 2 + i));
    }
    if (this.stylized.visible) this.jets.animate(this.state.thrust, this.state.vtol, t);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  /** Applies a vehicle from a snapshot (or null when the player isn't in a vehicle). */
  update(vehicle) {
    this.vehicle = vehicle;
    this.ship.visible = !!vehicle;
    if (!vehicle) return;
    const power = vehicle.power;
    const shipOn = power ? power.powerplants : true;

    const damage = Math.max(0, 0.6 - (vehicle.health ?? 1)) * 1.2;
    this.hull.emissive.setRGB(damage, damage * 0.1, damage * 0.05);

    const shieldsOn = shipOn && (power ? power.shieldGenerators && power.shieldEmitters : true);
    for (const [quadrant, mesh] of Object.entries(this.shieldMeshes)) {
      if (vehicle.shields && shieldsOn) {
        const value = shieldValue(vehicle.shields, quadrant);
        mesh.visible = true;
        mesh.material.uniforms.color.value.copy(healthColor(value));
        mesh.userData.baseOpacity = 0.25 + 0.75 * value;
      } else {
        mesh.visible = false;
      }
    }

    const enginesOn = shipOn && !!power?.engines;
    for (const m of this.engineGlows) m.color.copy(enginesOn ? COLORS.engine : COLORS.off);
    this.model?.setEngines(enginesOn);
    this.target.thrust = thrustOf(vehicle, this.gain(vehicle));
    const weaponsOn = shipOn && !!power?.weapons;
    for (const m of this.weaponTips) m.color.copy(weaponsOn ? COLORS.weapon : COLORS.dim);

    if (vehicle.doors?.open != null) this.target.ramp = vehicle.doors.open ? 1 : 0;
    const locked = vehicle.doors?.locked;
    this.rampEdge.color.copy(locked == null ? COLORS.dim : locked ? COLORS.locked : COLORS.unlocked);

    this.target.gear = vehicle.gear === 'deployed' || vehicle.gear === 'deploying' ? 1 : 0;
    this.target.vtol = vehicle.vtol === 'deployed' || vehicle.vtol === 'deploying' ? 1 : 0;

    this.spot.visible = !!vehicle.lightsOn;
    for (const m of this.beacons) m.color.copy(vehicle.lightsOn ? COLORS.beacon : COLORS.dim);
  }

  /** How fast the speed changes, m/s², smoothed over a few snapshots. */
  gain(vehicle) {
    const speed = vehicle.instruments?.speed ?? 0;
    const now = performance.now() / 1000;
    const seconds = now - this.pace.at;
    if (seconds < 0.05) return this.pace.gain;
    const gain = seconds < 2 ? (speed - this.pace.speed) / seconds : 0;
    this.pace = { speed, at: now, gain: this.pace.gain + (gain - this.pace.gain) * 0.3 };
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

    // Shields: one ellipsoid quadrant per face.
    this.shieldMeshes = {};
    for (const [name, from] of QUADRANTS) {
      const geometry = new THREE.SphereGeometry(1, 32, 20, from + Math.PI / 2 + 0.02, Math.PI / 2 - 0.04);
      const material = shieldMaterial();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.scale.set(17, 7.5, 21);
      mesh.position.y = 0.3;
      mesh.renderOrder = 10;
      mesh.userData.baseOpacity = 0.3;
      this.ship.add(mesh);
      this.shieldMeshes[name] = mesh;
    }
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
    model.rotation.set(deg(options.rotateX ?? 0), deg(options.rotateY ?? 0), deg(options.rotateZ ?? 0));
    model.updateMatrixWorld(true);

    // Center it on the origin and scale it to MODEL_SIZE, whatever its units.
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = MODEL_SIZE / Math.max(size.x, size.y, size.z, 1e-6);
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
    this.ramp = part(options.ramp, /ramp|door|hatch|rampe|porte/i);
    this.gear = part(options.gear, /gear|landing|train/i);
    this.vtol = part(options.vtol, /vtol/i);
    this.turn = new THREE.Quaternion();
    // Jets behind the nozzles, before any part moves.
    this.enginesOn = false;
    const nozzles = [];
    model.traverse((o) => { if (o.isMesh && [o.material].flat().some((m) => this.glows.includes(m))) nozzles.push(o); });
    this.root.updateMatrixWorld(true);
    this.exhaust = new Exhaust(this.glows[0]?.emissive ?? COLORS.engine);
    for (const nozzle of findNozzles(nozzles, this.root)) this.exhaust.add(nozzle.parent, this.root, nozzle);
  }

  setEngines(on) {
    this.enginesOn = on;
    this.glows.forEach((m, i) => {
      m.emissiveIntensity = on ? this.glowIntensity[i] : 0;
      if (on) m.color.copy(this.glowColor[i]);
      else m.color.setScalar(0.08);
    });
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
