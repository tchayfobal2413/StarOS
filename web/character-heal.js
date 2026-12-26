// The emergency heal on the 3D soldier: the pen in its hand, then the healing that rises along the body.
// The gesture itself is in character-pose.js (playHeal); it plays while the bridge runs the sequence (nav.rs).

import * as THREE from './vendor/three.module.js';

import { specks } from './character-alerts.js';

const { clamp, smoothstep } = THREE.MathUtils;
const GREEN = 0x3dff9a;
const PEN = 0.17;

export class Healing {
  constructor(scene) {
    const part = (geometry, color, y, glow = false) => {
      const material = glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = y;
      return mesh;
    };
    // Along +Y, the needle at the end.
    this.pen = new THREE.Group();
    this.dose = part(new THREE.CylinderGeometry(0.0135, 0.0135, 0.05, 16), GREEN, -0.055, true);
    this.pen.add(
      part(new THREE.CylinderGeometry(0.012, 0.012, PEN * 0.8, 16), 0xe8eef2, 0),
      part(new THREE.CylinderGeometry(0.015, 0.015, 0.016, 16), 0x20262c, -PEN * 0.4),
      part(new THREE.CylinderGeometry(0.007, 0.015, 0.024, 16), 0x20262c, PEN * 0.4),
      this.dose,
    );
    this.pen.scale.setScalar(1.35); // a little larger than life: the view is small
    this.sparks = specks(150, GREEN, THREE.AdditiveBlending, `
      float f = fract(seed.y + t * (0.35 + 0.3 * seed.w)), w = seed.x * 6.283 + t * 0.6;
      p = vec3(cos(w) * (0.26 + 0.2 * seed.z), f * 1.95, sin(w) * (0.24 + 0.18 * seed.z));
      a = smoothstep(0.0, 0.12, f) * smoothstep(1.0, 0.6, f); s = 0.012 + 0.018 * seed.z;`);
    this.light = new THREE.PointLight(GREEN, 0, 4, 1.3);
    this.wave = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.005, 8, 72).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(this.pen, this.sparks, this.light, this.wave);
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** After the pose. `height`: of the drawing, in pixels. */
  update(pose, t, height) {
    const { u, weight } = pose.healing;
    this.pen.visible = weight > 0.5 && u > 0.13 && u < 0.88;
    if (this.pen.visible) {
      const { p, axis } = pose.grip('L');
      this.pen.position.copy(p).addScaledVector(axis, 0.02);
      this.pen.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
      this.dose.scale.y = Math.max(0.05, 1 - smoothstep(u, 0.4, 0.64)); // it empties
    }
    // From the injection on; goes on a little after the hand is back.
    const power = weight === 0 && u < 1 ? 0 : smoothstep(u, 0.38, 0.48) * (1 - smoothstep(u, 0.9, 1.2)) * (1 - pose.healing.off);
    this.sparks.visible = power > 0.01;
    const s = this.sparks.material.uniforms;
    s.power.value = power; s.px.value = height; s.t.value = this.calm ? t * 0.25 : t;
    const way = clamp((u - 0.42) / 0.5, 0, 1), y = 0.1 + way * (1.8 - 0.65 * pose.now.down);
    this.wave.visible = power > 0.01 && way < 1 && !this.calm;
    this.wave.position.y = y;
    this.wave.material.opacity = power * Math.sin(way * Math.PI) * 0.9;
    this.light.position.set(0.35, this.calm ? 1 : y, 0.75);
    this.light.intensity = power * 3;
  }
}
