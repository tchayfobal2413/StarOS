// What threatens the ship, drawn around it: a missile circling closer while the game warns of one, and a
// burst of sparks where the hull is hit. The game gives neither the direction of the missile nor the place
// of the hit: the circle and the point of impact are only a picture. Display only.

import * as THREE from './vendor/three.module.js';

const { PI, sin, cos, min, max } = Math;
const TRAIL = 26, SPARKS = 34, IMPACTS = 3, LIFE = 0.9;
const RED = 0xff3b4a, HOT = 0xffb36b;

/** A soft dot. */
function dot() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d'), fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, '#fff'); fill.addColorStop(0.35, 'rgba(255,255,255,0.55)'); fill.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fill;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

const points = (count, size, color, map) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const mesh = new THREE.Points(geometry, new THREE.PointsMaterial({ size, map, color, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.userData.effect = true;
  return mesh;
};

export class Threat {
  constructor(ship) {
    this.group = new THREE.Group();
    ship.add(this.group);
    const map = dot();
    const flat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 96).rotateX(-PI / 2), flat(RED));
    this.missile = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: 0xd9dde2, emissive: RED, emissiveIntensity: 0.5, metalness: 0.4, roughness: 0.5 });
    this.missile.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2, 12).rotateX(PI / 2), body), new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 12).rotateX(PI / 2).translate(0, 0, 1.35), body));
    this.missile.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.5).translate(0, 0, -0.8), body), new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.5).translate(0, 0, -0.8), body));
    this.trail = points(TRAIL, 1.5, HOT, map);
    // Always there, dark: a light that comes and goes would rebuild every material.
    this.light = new THREE.PointLight(HOT, 0, 34, 1.5);
    this.impacts = Array.from({ length: IMPACTS }, () => ({ mesh: points(SPARKS, 1, 0xffffff, map), at: -9, from: new THREE.Vector3(), speeds: [] }));
    this.group.add(this.ring, this.missile, this.trail, this.light, ...this.impacts.map((i) => i.mesh));
    this.group.traverse((o) => { o.userData.effect = true; o.frustumCulled = false; });
    this.power = 0;
    this.since = null;
    this.next = 0;
    this.hits = null;
    this.size = new THREE.Vector3(12, 5, 15);
  }

  /** The hull, from its outermost points. */
  fit(outline) {
    this.outline = outline;
    const box = new THREE.Box3().setFromPoints(outline);
    this.group.position.copy(box.getCenter(new THREE.Vector3()));
    box.getSize(this.size).multiplyScalar(0.5);
  }

  /** missile: one is on its way; hits: counts the hits taken so far. */
  set({ missile, hits }, time) {
    this.on = missile;
    if (this.hits != null && hits > this.hits && this.outline?.length) this.hit(time);
    this.hits = hits;
  }

  hit(time) {
    const impact = this.impacts[this.next++ % IMPACTS], up = new THREE.Vector3();
    impact.at = time;
    impact.from.copy(this.outline[Math.floor(Math.random() * this.outline.length)]).sub(this.group.position);
    up.copy(impact.from).normalize();
    impact.speeds = Array.from({ length: SPARKS }, () => new THREE.Vector3().randomDirection().addScaledVector(up, 1.1).multiplyScalar(4 + 11 * Math.random()));
    this.light.position.copy(impact.from).addScaledVector(up, 1.5);
  }

  /** On the circle, `a` radians round. */
  path(a, reach, into) {
    return into.set(cos(a) * reach, sin(a * 1.7) * this.size.y * 0.7 + 1, sin(a) * reach);
  }

  animate(time, still = false) {
    const dt = min(0.1, time - (this.beat ?? time));
    this.beat = time;
    this.power += ((this.on ? 1 : 0) - this.power) * (1 - Math.exp(-dt * 7));
    const p = this.power, shown = p > 0.02;
    if (!shown) this.since = null; else this.since ??= time;
    this.ring.visible = shown;
    this.missile.visible = this.trail.visible = shown && !still;
    if (shown) {
      const wide = max(this.size.x, this.size.z) + 2;
      const beat = still ? 0.5 : (time * 1.3) % 1;
      this.ring.scale.setScalar(wide * (still ? 1 : 1.3 - 0.35 * beat));
      this.ring.material.opacity = p * (still ? 0.7 : sin(beat * PI));
      if (!still) {
        const reach = wide * (1.02 + 0.3 * Math.exp(-(time - this.since) / 2.5)), a = -(time - this.since) * 2.1 - 0.6;
        const ahead = new THREE.Vector3(), at = this.trail.geometry.attributes.position, color = this.trail.geometry.attributes.color, v = new THREE.Vector3();
        this.path(a, reach, this.missile.position);
        this.group.localToWorld(this.path(a - 0.05, reach, ahead));
        this.group.updateWorldMatrix(true, false);
        this.missile.lookAt(ahead);
        for (let i = 0; i < TRAIL; i++) {
          this.path(a + 0.07 + i * 0.032, reach, v);
          at.setXYZ(i, v.x, v.y, v.z);
          const f = p * (1 - i / TRAIL) ** 1.6;
          color.setXYZ(i, f, f * (0.75 - 0.5 * (i / TRAIL)), f * 0.6 * (1 - i / TRAIL));
        }
        at.needsUpdate = color.needsUpdate = true;
      }
    }
    let bright = 0;
    for (const { mesh, at, from, speeds } of this.impacts) {
      const age = time - at;
      mesh.visible = age < LIFE && age >= 0;
      if (!mesh.visible) continue;
      const f = 1 - age / LIFE, position = mesh.geometry.attributes.position, color = mesh.geometry.attributes.color;
      speeds.forEach((s, i) => {
        const d = still ? 0.12 : (1 - Math.exp(-age * 3)) / 3;
        position.setXYZ(i, from.x + s.x * d, from.y + s.y * d - (still ? 0 : age * age * 2), from.z + s.z * d);
        color.setXYZ(i, f, f * (0.35 + 0.5 * f), f * f * 0.5);
      });
      position.needsUpdate = color.needsUpdate = true;
      mesh.material.size = 0.7 + 2.4 * max(0, 1 - age / 0.14);
      bright = max(bright, still ? 0.3 * f : f ** 3);
    }
    this.light.intensity = 260 * bright;
  }

  dispose() {
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    this.group.removeFromParent();
  }
}
