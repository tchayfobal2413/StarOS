// The player's character in 3D, shown in place of the ship when out of it: a realistic soldier from
// the Microsoft Rocketbox library (MIT, see characters/README.md), playing its idle clips. Nothing is
// taken from the game. Until it loads (or if it can't), a simple suit built from shapes stands in.
// The ring on the floor follows the vitals: its colour by health, a red pulse on low oxygen.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const CHARACTER = 'characters/military-male-03.glb';
const CLIPS = 'characters/anims-male.glb';
/** Idle variations played now and then over the base idle. */
const VARIATIONS = ['idle_look_around', 'idle_breathe'];

const SUIT = 0x2b313b;
const ARMOR = 0xc9ced6;
const TRIM = 0x5b6575;
const ACCENT = 0x4fc3ff;

const green = new THREE.Color(0x3ddc84);
const yellow = new THREE.Color(0xffcc4d);
const red = new THREE.Color(0xff5a5a);

/** Green when full, yellow at half, red when low (like the app's health bars). */
function vitalColor(ratio, out) {
  const v = Math.min(1, Math.max(0, ratio));
  return v > 0.5 ? out.copy(yellow).lerp(green, (v - 0.5) * 2) : out.copy(red).lerp(yellow, v * 2);
}

const ratio = (level) => (level && level.max > 0 ? level.current / level.max : 1);

export class CharacterScene {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.6;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    this.camera.position.set(2.4, 1.5, 3.6);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.95, 0);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.2;
    this.controls.maxDistance = 7;
    this.controls.maxPolarAngle = Math.PI * 0.55;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.8;
    // Stop turning by itself once the player handles the view.
    this.controls.addEventListener('start', () => (this.controls.autoRotate = false));

    this.scene.add(new THREE.HemisphereLight(0x9fb4e6, 0x1a1d24, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 5, 4);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x6688ff, 1.2);
    rim.position.set(-3, 2, -4);
    this.scene.add(rim);

    this.figure = new THREE.Group();
    this.scene.add(this.figure);
    this.build();
    this.pilot = null;
    this.clock = new THREE.Clock();
    this.loadCharacter().catch((error) => console.warn('Personnage 3D indisponible', error));

    this.resize = this.resize.bind(this);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(container);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // MARK: - Model

  build() {
    const mat = {
      suit: new THREE.MeshStandardMaterial({ color: SUIT, roughness: 0.85, metalness: 0.1 }),
      armor: new THREE.MeshPhysicalMaterial({ color: ARMOR, roughness: 0.45, metalness: 0.3, clearcoat: 0.4 }),
      trim: new THREE.MeshStandardMaterial({ color: TRIM, roughness: 0.5, metalness: 0.7 }),
      visor: new THREE.MeshPhysicalMaterial({ color: 0x0b1420, roughness: 0.05, metalness: 0.9, clearcoat: 1 }),
      glow: new THREE.MeshBasicMaterial({ color: ACCENT }),
    };
    this.chestLight = new THREE.MeshBasicMaterial({ color: green });
    this.visorRim = new THREE.MeshBasicMaterial({ color: ACCENT });

    const add = (geometry, material, x, y, z, parent = this.figure) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    const box = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, r);
    const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 16);

    // Torso: suit underlayer, chest and abdomen plates, belt.
    this.torso = new THREE.Group();
    this.torso.position.y = 1.05;
    this.figure.add(this.torso);
    add(box(0.44, 0.58, 0.26, 0.08), mat.suit, 0, 0.12, 0, this.torso);
    add(box(0.46, 0.3, 0.28, 0.06), mat.armor, 0, 0.26, 0.02, this.torso);
    add(box(0.36, 0.14, 0.24, 0.04), mat.armor, 0, 0.02, 0.03, this.torso);
    add(box(0.42, 0.07, 0.28, 0.02), mat.trim, 0, -0.1, 0, this.torso);
    add(new THREE.BoxGeometry(0.06, 0.03, 0.01), this.chestLight, 0.12, 0.31, 0.165, this.torso);
    for (const x of [-0.08, 0.08]) add(new THREE.BoxGeometry(0.1, 0.012, 0.01), mat.glow, x, 0.19, 0.165, this.torso);

    // Backpack: life support with two tanks.
    add(box(0.36, 0.42, 0.14, 0.04), mat.trim, 0, 0.16, -0.19, this.torso);
    for (const x of [-0.09, 0.09]) {
      const tank = add(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 20), mat.armor, x, 0.16, -0.27, this.torso);
      tank.castShadow = false;
    }
    add(new THREE.BoxGeometry(0.22, 0.015, 0.01), mat.glow, 0, 0.36, -0.265, this.torso);

    // Head: collar ring, helmet, visor and its rim light.
    this.head = new THREE.Group();
    this.head.position.y = 0.52;
    this.torso.add(this.head);
    add(new THREE.TorusGeometry(0.13, 0.035, 12, 32), mat.trim, 0, -0.06, 0, this.head).rotation.x = Math.PI / 2;
    const helmet = add(new THREE.SphereGeometry(0.16, 32, 24), mat.armor, 0, 0.1, 0, this.head);
    helmet.scale.set(1, 1.08, 1.05);
    // Visor: a slice of sphere facing forward (+z), with a light strip under it.
    const visor = add(new THREE.SphereGeometry(0.166, 40, 16, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.3), mat.visor, 0, 0.1, 0.004, this.head);
    visor.scale.set(1, 1.08, 1.05);
    const rim = add(new THREE.TorusGeometry(0.15, 0.006, 6, 40, Math.PI * 0.62), this.visorRim, 0, 0.03, 0.03, this.head);
    rim.rotation.set(Math.PI / 2, 0, Math.PI * 0.19);
    for (const x of [-0.165, 0.165]) add(box(0.03, 0.08, 0.08, 0.01), mat.trim, x, 0.1, 0, this.head);

    // Arms: shoulder pads, upper and lower arm, elbow pad, glove.
    this.arms = [-1, 1].map((side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.29, 0.32, 0);
      shoulder.rotation.z = side * 0.1;
      this.torso.add(shoulder);
      add(box(0.18, 0.1, 0.2, 0.04), mat.armor, side * 0.02, 0.04, 0, shoulder);
      add(capsule(0.06, 0.2), mat.suit, 0, -0.14, 0, shoulder);
      const elbow = new THREE.Group();
      elbow.position.y = -0.3;
      elbow.rotation.x = -0.25;
      shoulder.add(elbow);
      add(new THREE.SphereGeometry(0.055, 16, 12), mat.trim, 0, 0, 0, elbow);
      add(capsule(0.055, 0.18), mat.suit, 0, -0.14, 0, elbow);
      add(box(0.12, 0.12, 0.13, 0.03), mat.armor, 0, -0.12, 0.01, elbow);
      add(box(0.08, 0.1, 0.06, 0.02), mat.trim, 0, -0.3, 0, elbow);
      return shoulder;
    });

    // Legs: hip, thigh, knee pad, shin armor, boot.
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.12, 0.88, 0);
      this.figure.add(hip);
      add(capsule(0.08, 0.28), mat.suit, 0, -0.2, 0, hip);
      add(box(0.16, 0.2, 0.18, 0.04), mat.armor, 0, -0.14, 0.01, hip);
      add(box(0.13, 0.1, 0.1, 0.03), mat.trim, 0, -0.42, 0.05, hip);
      add(capsule(0.07, 0.28), mat.suit, 0, -0.62, 0, hip);
      add(box(0.15, 0.26, 0.16, 0.04), mat.armor, 0, -0.62, 0.02, hip);
      add(box(0.15, 0.1, 0.26, 0.04), mat.trim, 0, -0.83, 0.04, hip);
    }

    this.stylized = [...this.figure.children];

    // Floor pad, like a holo-table, with a slowly turning ring.
    const pad = add(new THREE.CylinderGeometry(0.62, 0.66, 0.04, 6), new THREE.MeshStandardMaterial({ color: 0x10151d, roughness: 0.9, metalness: 0.1, envMapIntensity: 0.2 }), 0, 0.01, 0);
    pad.rotation.y = Math.PI / 6;
    this.ringMaterial = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
    this.ring = add(new THREE.RingGeometry(0.66, 0.69, 6), this.ringMaterial, 0, 0.035, 0);
    this.ring.rotation.x = -Math.PI / 2;
  }

  /** Swaps the stand-in suit for the realistic character and starts its idle clips. */
  async loadCharacter() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [character, clips] = await Promise.all([loader.loadAsync(CHARACTER), loader.loadAsync(CLIPS)]);
    if (this.disposed) return;
    const root = character.scene;
    root.traverse((o) => {
      if (o.isSkinnedMesh) o.frustumCulled = false; // its bounds don't follow the animation
    });
    this.figure.add(root);
    for (const part of this.stylized) part.visible = false;
    this.mixer = new THREE.AnimationMixer(root);
    const clip = (name) => clips.animations.find((c) => c.name === name);
    this.idle = this.mixer.clipAction(clip('idle'));
    this.idle.play();
    this.variations = VARIATIONS.map(clip).filter(Boolean).map((c) => {
      const action = this.mixer.clipAction(c);
      action.setLoop(THREE.LoopOnce, 1);
      return action;
    });
    // Back to the base idle after each variation.
    this.mixer.addEventListener('finished', (event) => {
      event.action.fadeOut(0.6);
      this.idle.reset().fadeIn(0.6).play();
      this.nextVariation = performance.now() / 1000 + 8 + Math.random() * 10;
    });
    this.nextVariation = performance.now() / 1000 + 6;
  }

  playVariation() {
    const action = this.variations[Math.floor(Math.random() * this.variations.length)];
    if (!action) return;
    this.nextVariation = Infinity;
    this.idle.fadeOut(0.6);
    action.reset().fadeIn(0.6).play();
  }

  // MARK: - State

  /** Applies the pilot part of a snapshot (vitals). */
  update(pilot) {
    this.pilot = pilot;
    vitalColor(ratio(pilot?.health), this.chestLight.color);
    vitalColor(ratio(pilot?.health), this.health ?? (this.health = new THREE.Color()));
  }

  frame() {
    const t = performance.now() / 1000;
    const dt = this.clock.getDelta();
    if (this.mixer) {
      this.mixer.update(dt);
      if (t > this.nextVariation) this.playVariation();
    }
    // Idle: breathing, a slight weight shift and head movement.
    const breath = Math.sin(t * 1.6);
    this.torso.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.012);
    this.torso.rotation.z = Math.sin(t * 0.5) * 0.015;
    this.head.rotation.y = Math.sin(t * 0.35) * 0.25;
    this.head.rotation.x = Math.sin(t * 0.6) * 0.04;
    this.arms.forEach((arm, i) => (arm.rotation.x = Math.sin(t * 1.6 + i) * 0.03));
    this.ring.rotation.z = t * 0.2;
    // Visor rim: calm blue, pulsing red when oxygen runs low.
    const oxygen = ratio(this.pilot?.oxygen);
    if (oxygen < 0.25) this.visorRim.color.copy(red).multiplyScalar(0.6 + 0.4 * Math.abs(Math.sin(t * 4)));
    else this.visorRim.color.setHex(ACCENT);
    // Floor ring: health colour, pulsing red when oxygen runs low.
    if (oxygen < 0.25) this.ringMaterial.color.copy(red).multiplyScalar(0.5 + 0.5 * Math.abs(Math.sin(t * 4)));
    else this.ringMaterial.color.copy(this.health ?? green);

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.disposed = true;
    this.mixer?.stopAllAction();
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose?.();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
