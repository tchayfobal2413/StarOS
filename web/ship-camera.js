// The camera of the 3D ship: frames it in full, flies to it when the player boards, and goes and
// looks at what moves (doors, landing gear, engines), then comes back. It only follows the
// telemetry: it never sends anything to the game. A finger on the screen always takes over.

import * as THREE from './vendor/three.module.js';

const { PI, abs, min, max } = Math;
/** Where the ship is seen from: nose and side, so the jets show. */
const MAIN = new THREE.Vector3(47, 18, 18).normalize();
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class ShipCamera {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.points = [];
    this.flight = null;
    this.away = null;      // looking at a part: { until, home }
    this.moved = false;    // the player chose the view
    this.fingers = 0;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    controls.addEventListener('start', () => { this.fingers = 1; this.flight = null; controls.enabled = true; if (!this.away) this.moved = true; });
    controls.addEventListener('end', () => { this.fingers = 0; if (this.away) this.away.until = performance.now() + 6000; });
  }

  /** The ship to frame, from its outermost points. */
  setShip(points) { this.points = points; this.away = null; this.moved = false; this.home(); }

  /** Where to stand to see `points` whole from `direction`, taking `fill` of the view. */
  frame(points, direction, fill) {
    const box = new THREE.Box3().setFromPoints(points), target = box.getCenter(new THREE.Vector3());
    const tall = Math.tan((this.camera.fov * PI) / 360) * fill, wide = tall * this.camera.aspect;
    const right = new THREE.Vector3(0, 1, 0).cross(direction).normalize(), up = new THREE.Vector3().crossVectors(direction, right);
    const v = new THREE.Vector3();
    let distance = 0;
    // What is near looks larger: aim at the middle of the picture, not of the ship.
    for (let round = 0; round < 5; round++) {
      distance = 0;
      let near = -Infinity, far = Infinity;
      for (const p of points) {
        v.subVectors(p, target);
        near = max(near, v.dot(direction)); far = min(far, v.dot(direction));
        distance = max(distance, v.dot(direction) + max(abs(v.dot(right)) / wide, abs(v.dot(up)) / tall));
      }
      // Not with the nose on a wing tip: the far end is at most 5 times farther than the near one.
      distance = max(distance, near + (near - far) / 4);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of points) {
        v.subVectors(p, target);
        const depth = max(1, distance - v.dot(direction)), x = v.dot(right) / depth, y = v.dot(up) / depth;
        x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y);
      }
      target.addScaledVector(right, ((x0 + x1) / 2) * distance * 0.8).addScaledVector(up, ((y0 + y1) / 2) * distance * 0.8);
    }
    return { target, offset: direction.clone().multiplyScalar(max(9, distance)) };
  }

  main() { return this.frame(this.points, MAIN, 0.96); }

  put({ target, offset }) {
    this.flight = null;
    this.controls.enabled = true;
    this.controls.target.copy(target);
    this.camera.position.copy(target).add(offset);
    this.controls.update();
  }

  home() { if (this.points.length) this.put(this.main()); }

  /** The view changed size: same framing, unless the player chose another one. */
  resized() { if (!this.moved && !this.away && !this.flight) this.home(); }

  pose() { return { target: this.controls.target.clone(), offset: this.camera.position.clone().sub(this.controls.target) }; }

  /** The player sits at the controls: from far behind, round to the side, up close. */
  board() {
    this.away = null; this.moved = false;
    if (this.still) { this.home(); return; }
    const end = this.main(), s = new THREE.Spherical().setFromVector3(end.offset);
    s.radius *= 3; s.theta += 2.3; s.phi = max(0.5, s.phi - 0.35);
    this.put({ target: end.target, offset: new THREE.Vector3().setFromSpherical(s) });
    this.fly(end, 2800);
  }

  /** Goes and looks at a part for a while. `view`: { points, direction, fill }. */
  look(view, ms) {
    if (this.still || this.fingers) return false;
    // Where to come back to: the view before the first of several parts in a row.
    const home = this.away?.home ?? (this.moved ? this.pose() : null);
    this.away = { until: performance.now() + 1500 + ms, home };
    this.fly(this.frame(view.points, view.direction, view.fill), 1500);
    return true;
  }

  fly(end, ms) {
    const from = new THREE.Spherical().setFromVector3(this.pose().offset), to = new THREE.Spherical().setFromVector3(end.offset);
    let turn = to.theta - from.theta;
    while (turn > PI) turn -= 2 * PI;
    while (turn < -PI) turn += 2 * PI;
    this.controls.enabled = true;
    this.flight = { t0: performance.now(), ms, from, to, turn, start: this.controls.target.clone(), end: end.target, s: new THREE.Spherical() };
  }

  animate() {
    const now = performance.now(), f = this.flight;
    if (this.away && !f && !this.fingers && now > this.away.until) {
      const { home } = this.away;
      this.away = null;
      this.fly(home ?? this.main(), 1700);
    }
    if (!this.flight) { this.controls.update(); return; }
    const w = this.flight, t = min(1, (now - w.t0) / w.ms), e = ease(t);
    // Goes round the ship, not through it.
    const clear = 1 + 0.35 * Math.sin(PI * e) * min(1, abs(w.turn) / 2);
    w.s.set(w.from.radius * (w.to.radius / w.from.radius) ** e * clear, w.from.phi + (w.to.phi - w.from.phi) * e, w.from.theta + w.turn * e);
    this.controls.target.lerpVectors(w.start, w.end, e);
    this.camera.position.setFromSpherical(w.s).add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    if (t >= 1) { this.flight = null; this.controls.update(); }
  }
}

/** From which side to look at a part of the ship, given its box and the ship's. */
export function sideOf(box, ship) {
  const at = box.getCenter(new THREE.Vector3()), c = ship.getCenter(new THREE.Vector3()), half = ship.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const x = (at.x - c.x) / half.x, y = (at.y - c.y) / half.y, z = (at.z - c.z) / half.z;
  const angle = abs(x) > 0.25 && abs(x) > abs(z) * 0.7 ? (x > 0 ? 1.15 : -1.15) : z >= 0 ? 0.6 : PI - 0.6; // azimuth from the nose toward the right wing
  const lift = y > 0.35 ? 0.55 : y < -0.2 ? 0.06 : 0.2;
  return new THREE.Vector3(Math.sin(angle) * Math.cos(lift), Math.sin(lift), Math.cos(angle) * Math.cos(lift));
}
