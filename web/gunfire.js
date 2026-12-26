// Gunfire: flashes at the end of the ship's guns and short tracers ahead of them, while the game
// reports recoil. The game says that something fires and how hard it kicks, not which gun nor how many
// shots: every gun drawn on the model takes part, at a pace of its own. Display only, drawn here.

import * as THREE from './vendor/three.module.js';

const MAX_GUNS = 14;
const TRACERS = 3; // in flight at once, per gun
const SPEED = 75, RANGE = 26, LENGTH = 4.2; // a model is 30 long
const HOLD = 0.2; // seconds: a single kick still shows on every gun
const FAINT = 0.02; // recoil under this is noise
const AMBER = new THREE.Color(1, 0.56, 0.18);

const FLASH_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 view = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    view.xy += position.xy * length(modelViewMatrix[0].xyz);
    gl_Position = projectionMatrix * view;
  }`;
// A hot core with a few uneven spikes, turned another way at each shot.
const FLASH = `
  uniform vec3 color;
  uniform float power;
  uniform float turn;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p), a = atan(p.y, p.x) + turn;
    float spikes = 0.55 + 0.3 * cos(a * 3.0) + 0.15 * cos(a * 5.0 + turn);
    float body = 1.3 * pow(max(1.0 - d, 0.0), 2.4) + 0.8 * pow(max(1.0 - d / max(spikes, 0.1), 0.0), 1.5);
    gl_FragColor = vec4(mix(color, vec3(1.0), clamp(body * 0.8 - 0.1, 0.0, 1.0)), clamp(body, 0.0, 1.0) * power);
    #include <colorspace_fragment>
  }`;
const BEAM_VERTEX = `
  varying float vAlong;
  varying float vFacing;
  void main() {
    vAlong = position.z;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vFacing = abs(dot(normalize(normalMatrix * vec3(position.xy, 0.0)), normalize(-view.xyz)));
    gl_Position = projectionMatrix * view;
  }`;
// Bright at the head, trailing off behind.
const BEAM = `
  uniform vec3 color;
  uniform float power;
  varying float vAlong;
  varying float vFacing;
  void main() {
    float a = vAlong * (0.4 + 0.6 * vFacing);
    gl_FragColor = vec4(mix(color, vec3(1.0), 0.6 * vAlong * vFacing), a * power);
    #include <colorspace_fragment>
  }`;

let plane = null, beam = null;
/** Shapes shared by every ship: never disposed. */
function shapes() {
  plane ??= new THREE.PlaneGeometry(2, 2);
  beam ??= new THREE.CylinderGeometry(1, 0.35, 1, 10, 4, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
}

const glow = (vertexShader, fragmentShader, uniforms = {}) => new THREE.ShaderMaterial({
  uniforms: { color: { value: AMBER }, power: { value: 0 }, ...uniforms }, vertexShader, fragmentShader,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
});

/** The guns of one ship. */
export class Gunfire {
  /**
   * muzzles: [{parent, position, width}], the ends of the barrels in `space` (an ancestor of every
   * parent), which all point to its +Z. Made before any part moves; each one then follows its parent.
   */
  constructor(muzzles, space) {
    shapes();
    space.updateWorldMatrix(true, true);
    this.level = 0;
    this.until = 0; // firing until then
    this.guns = muzzles.slice(0, MAX_GUNS).map(({ parent, position, width }, i) => {
      const group = new THREE.Group();
      const world = new THREE.Matrix4().makeTranslation(position).premultiply(space.matrixWorld);
      new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(world).decompose(group.position, group.quaternion, group.scale);
      const add = (geometry, material) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.frustumCulled = false;
        mesh.userData.effect = true; // not part of the hull
        mesh.renderOrder = 5; // under the shield bubble
        mesh.visible = false;
        group.add(mesh);
        return mesh;
      };
      const flash = add(plane, glow(FLASH_VERTEX, FLASH, { turn: { value: 0 } }));
      const size = Math.min(2.6, Math.max(1.35, width * 5)); // small guns still show from afar
      flash.position.z = size * 0.12;
      const tracers = Array.from({ length: TRACERS }, () => ({ mesh: add(beam, glow(BEAM_VERTEX, BEAM)), at: Infinity }));
      parent.add(group);
      // A big gun fires more slowly; neighbours never fire together.
      return { group, flash, tracers, size, pace: width > 0.35 ? 0.34 : 0.15, offset: (i * 0.618) % 1, next: 0, shot: -1, count: 0 };
    });
    // Always there, dark: a light that comes and goes would rebuild every material.
    this.light = new THREE.PointLight(AMBER, 0, 30, 1.6);
    if (muzzles.length) {
      for (const { position } of muzzles) this.light.position.add(position);
      this.light.position.divideScalar(muzzles.length).add(new THREE.Vector3(0, 0.8, 1.5));
    }
    space.add(this.light);
  }

  /** Recoil of the latest frame, 0..1. */
  set(recoil, time) {
    if (!(recoil > FAINT)) return;
    if (time > this.until) for (const gun of this.guns) gun.next = time + gun.offset * Math.min(gun.pace, HOLD * 0.9);
    this.level = Math.min(1, recoil);
    this.until = time + HOLD;
  }

  /** time: seconds; still: no motion, a steady glow in place of the flashes. */
  animate(time, still = false) {
    const firing = time < this.until;
    const force = 0.65 + 0.35 * this.level;
    let lit = 0;
    for (const gun of this.guns) {
      if (still) {
        gun.flash.visible = firing;
        gun.flash.scale.setScalar(gun.size);
        gun.flash.material.uniforms.power.value = 0.55;
        continue;
      }
      if (firing && time >= gun.next) {
        gun.next = time + gun.pace * (0.9 + 0.2 * Math.random());
        gun.shot = time;
        gun.flash.material.uniforms.turn.value = Math.random() * 6.3;
        gun.tracers[gun.count++ % TRACERS].at = time;
      }
      const age = (time - gun.shot) / 0.09;
      gun.flash.visible = age < 1;
      if (age < 1) {
        gun.flash.scale.setScalar(gun.size * force * (0.75 + 0.5 * age));
        gun.flash.material.uniforms.power.value = 1 - age * age;
        lit = Math.max(lit, 1 - age);
      }
      for (const { mesh, at } of gun.tracers) {
        const head = (time - at) * SPEED;
        mesh.visible = head > 0 && head < RANGE;
        if (!mesh.visible) continue;
        const length = Math.min(head, LENGTH);
        mesh.position.z = head - length;
        mesh.scale.set(gun.size * 0.07, gun.size * 0.07, length);
        mesh.material.uniforms.power.value = Math.min(1, 1.6 * (1 - head / RANGE));
      }
    }
    this.light.intensity = 90 * lit * force;
  }

  dispose() {
    this.light.removeFromParent();
    for (const { group, flash, tracers } of this.guns) {
      group.removeFromParent();
      for (const mesh of [flash, ...tracers.map((t) => t.mesh)]) mesh.material.dispose();
    }
    this.guns = [];
  }
}
