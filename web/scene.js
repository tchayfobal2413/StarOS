// Stylized Anvil Asgard in Three.js, with the parts that show telemetry: shield quadrants, rear ramp,
// landing gear, engine glow, weapon tips, lights and hull damage.
//
// It is an original simplified shape, not the game's model (game assets are not licensed for reuse).
// Axes: 1 unit = 1 m, nose toward +Z, up = +Y, right wing = +X. Drag to orbit, pinch to zoom.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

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
        float glow = 0.04 + 0.6 * pow(rim, 3.0);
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
    this.camera.position.set(34, 20, 40);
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
    this.target = { ramp: 0, gear: 0 };
    this.state = { ramp: 0, gear: 0 };

    this.resize = this.resize.bind(this);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(container);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  frame() {
    const ease = (from, to, rate) => from + (to - from) * rate;
    this.state.ramp = ease(this.state.ramp, this.target.ramp, 0.06);
    this.state.gear = ease(this.state.gear, this.target.gear, 0.08);
    this.rampHinge.rotation.x = -1.75 * this.state.ramp;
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
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  /** Applies a vehicle from a snapshot (or null when the player isn't in a vehicle). */
  update(vehicle) {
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
    const weaponsOn = shipOn && !!power?.weapons;
    for (const m of this.weaponTips) m.color.copy(weaponsOn ? COLORS.weapon : COLORS.dim);

    if (vehicle.doors?.open != null) this.target.ramp = vehicle.doors.open ? 1 : 0;
    const locked = vehicle.doors?.locked;
    this.rampEdge.color.copy(locked == null ? COLORS.dim : locked ? COLORS.locked : COLORS.unlocked);

    this.target.gear = vehicle.gear === 'deployed' || vehicle.gear === 'deploying' ? 1 : 0;

    this.spot.visible = !!vehicle.lightsOn;
    for (const m of this.beacons) m.color.copy(vehicle.lightsOn ? COLORS.beacon : COLORS.dim);
  }

  // MARK: - Construction

  build() {
    this.hull = new THREE.MeshStandardMaterial({ color: 0x8c8f96, metalness: 0.6, roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3d4047, metalness: 0.8, roughness: 0.5 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1a4059, emissive: 0x0d3348, metalness: 0.1, roughness: 0.05 });
    this.engineGlows = [];
    this.weaponTips = [];
    this.beacons = [];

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

    // Rear ramp: hinge at the bottom of the rear opening; closed = vertical, open = lowered backward.
    this.rampHinge = new THREE.Group();
    this.rampHinge.position.set(0, -2.5, -12.1);
    const ramp = new THREE.Mesh(new RoundedBoxGeometry(5.2, 4.6, 0.35, 2, 0.1), this.hull);
    ramp.position.set(0, 2.3, 0);
    this.rampEdge = new THREE.MeshBasicMaterial({ color: COLORS.dim });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.25, 0.45), this.rampEdge);
    edge.position.set(0, 4.55, 0);
    this.rampHinge.add(ramp, edge);
    this.ship.add(this.rampHinge);

    // Landing gear.
    const gearMaterial = new THREE.MeshStandardMaterial({ color: 0x4d4d4d, metalness: 0.5, roughness: 0.6 });
    this.gear = [[-2.6, 8], [2.6, 8], [-2.6, -8], [2.6, -8]].map(([x, z]) => {
      const leg = new THREE.Group();
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.4, 12), gearMaterial);
      const foot = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.3, 1.8, 2, 0.1), gearMaterial);
      foot.position.y = -1.2;
      leg.add(strut, foot);
      leg.position.set(x, -3.7, z);
      this.ship.add(leg);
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
    this.ship.add(mesh);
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
