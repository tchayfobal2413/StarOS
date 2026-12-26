// The player's character in 3D, shown in place of the ship when out of it: a soldier in Antium armour
// modelled by hand (tools/antium/), playing idle clips from the Microsoft Rocketbox library (MIT, see
// characters/README.md). Nothing is taken from the game.
// Its posture and armour follow the vitals (character-pose.js, character-effects.js); it plays the dangers around the
// player (character-alerts.js); helmet and torch follow character-gear.js.
// The ring on the floor follows the vitals: its colour by health, a red pulse on low oxygen.

import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';
import { RoomEnvironment } from './vendor/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';

import { bleed, watch } from './bleed.js';
import { Pose, condition } from './character-pose.js';
import { Effects } from './character-effects.js';
import { Surroundings, dangers } from './character-alerts.js';
import { Healing } from './character-heal.js';
import { gear, onGear } from './character-gear.js';

const CHARACTER = 'characters/antium.glb';
/** Idle variations played now and then over the base idle. */
const VARIATIONS = ['idle_look_around', 'idle_breathe'];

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
    // From the front, a little to the side: the soldier fills the height of the view, pad included.
    this.camera.position.set(1.54, 1.2, 2.75);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.85, 0);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.4;
    this.controls.maxDistance = 7;
    this.controls.maxPolarAngle = Math.PI * 0.55;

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
    this.gear = gear();
    this.stopGear = onGear((shown, gesture) => {
      this.gear = shown;
      if (gesture === 'visor') this.pose?.playWipe();
      if (gesture === 'mobiglas') this.pose?.playWrist();
    });
    this.timer = new THREE.Timer();
    this.loadCharacter().catch((error) => console.warn('Personnage 3D indisponible', error));

    this.resize = this.resize.bind(this);
    this.observer = watch(container, this.resize);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // MARK: - Model

  /** The floor pad the character stands on, with its vitals ring. */
  build() {
    const add = (geometry, material, y) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = y;
      this.figure.add(mesh);
      return mesh;
    };
    // Floor pad, like a holo-table, with a slowly turning ring.
    const pad = add(new THREE.CylinderGeometry(0.62, 0.66, 0.04, 6), new THREE.MeshStandardMaterial({ color: 0x10151d, roughness: 0.9, metalness: 0.1, envMapIntensity: 0.2 }), 0.01);
    pad.rotation.y = Math.PI / 6;
    this.ringMaterial = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
    this.ring = add(new THREE.RingGeometry(0.66, 0.69, 6), this.ringMaterial, 0.035);
    this.ring.rotation.x = -Math.PI / 2;
  }

  /** Loads the character and starts its idle clips. */
  async loadCharacter() {
    const character = await new GLTFLoader().loadAsync(CHARACTER);
    if (this.disposed) return;
    const root = character.scene;
    root.traverse((o) => {
      if (o.isSkinnedMesh) o.frustumCulled = false; // its bounds don't follow the animation
    });
    this.figure.add(root);
    this.pose = new Pose(root);
    this.effects = new Effects(root, this.scene);
    this.surroundings = new Surroundings(this.scene);
    this.healing = new Healing(this.scene);
    this.mixer = new THREE.AnimationMixer(root);
    const clip = (name) => character.animations.find((c) => c.name === name);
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

  /** Applies the pilot part of a snapshot (vitals and what is around). */
  update(pilot, seated = false) {
    this.pilot = pilot;
    this.danger = dangers(pilot, seated);
    vitalColor(ratio(pilot?.health), this.health ?? (this.health = new THREE.Color()));
  }

  /** The bridge started the emergency heal (`waits`: its delays, ms), or it is over (null). */
  heal(waits) {
    const now = performance.now();
    if (waits) {
      const time = waits.take + waits.inject;
      this.healEnd = now + time;
      this.pose?.playHeal((time + 300) / 1000);
    } else if (now < (this.healEnd ?? 0) - 200) this.pose?.stopHeal(); // cut short: another window took the focus
  }

  frame() {
    this.timer.update();
    this.step(Math.min(this.timer.getDelta(), 0.1)); // no jump after a pause
    this.draw();
  }

  /** Moves everything on by dt seconds. */
  step(dt) {
    const t = performance.now() / 1000;
    if (this.mixer) {
      this.pose.restore();
      this.mixer.update(dt);
      const now = condition(this.pilot), danger = this.danger ?? dangers(null);
      // Looking around calmly is for the healthy.
      if (t > this.nextVariation && !now.hurt && !now.breathless && !this.pose.busy && !Object.values(danger).some(Boolean)) this.playVariation();
      this.pose.apply(now, this.gear.helmet, dt, danger);
      this.effects.update(this.pose, this.gear.light, this.pilot, t, dt, danger.frost);
      this.surroundings.update(this.pose, danger, t, dt, this.renderer.domElement.height);
      this.healing.update(this.pose, t, this.renderer.domElement.height);
    }
    this.ring.rotation.z = t * 0.2;
    const oxygen = ratio(this.pilot?.oxygen);
    // Floor ring: health colour, pulsing red when oxygen runs low.
    if (oxygen < 0.25) this.ringMaterial.color.copy(red).multiplyScalar(0.5 + 0.5 * Math.abs(Math.sin(t * 4)));
    else this.ringMaterial.color.copy(this.health ?? green);
  }

  draw() {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    bleed(this.container, this.renderer, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.stopGear();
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
