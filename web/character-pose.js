// How the soldier holds itself: wounds, breathing, cold, and the gestures (helmet, visor, mobiGlas, emergency heal).
// Everything is added over the idle clips, bone by bone, after the clips have been applied.
// Positions are written as on the soldier standing upright, in metres: +Z = front, +X = its left.

import * as THREE from './vendor/three.module.js';

import { Alarms, dangers } from './character-alerts.js';

const { clamp, damp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

/** Seconds of the helmet's way from the head to under the arm. */
const HELMET_TIME = 3.4;
/** Way of the helmet's middle: [time, x, y, z, pitch, yaw, roll]. */
const HELMET_WAY = [
  [0.95, 0, 1.76, 0.045, -0.14, 0, 0],
  [1.55, 0, 2.02, 0.07, -0.1, 0, 0],
  [2.05, -0.02, 1.88, 0.42, 0.12, 0, 0],
  [2.55, -0.1, 1.44, 0.5, 0.16, -0.1, 0],
  [HELMET_TIME, -0.36, 1.1, 0.2, 0.1, -0.35, 0.12],
];
/** Seconds to go down on the knees. */
const FALL_TIME = 1.7;
const WIPE_TIME = 1.9;
const WRIST_TIME = 6.5;
/** Way of the left hand that heals, from the belt to the thigh and back: [share of the time, x, y, z on the upright body]. */
const HEAL_WAY = [[0.13, 0.25, 0.98, 0.12], [0.3, 0.2, 1.2, 0.36], [0.38, 0.15, 0.86, 0.25], [0.68, 0.15, 0.86, 0.25], [0.88, 0.25, 0.98, 0.12]];

const ease = (a, b, t) => smoothstep(t, a, b);

/** Value of the helmet's way at a time, without a stop at the points in between. */
function way(t, k) {
  const W = HELMET_WAY, n = W.length;
  if (t <= W[0][0]) return W[0][k];
  if (t >= W[n - 1][0]) return W[n - 1][k];
  let i = 0;
  while (W[i + 1][0] < t) i++;
  const slope = (j) => (j <= 0 || j >= n - 1 ? 0 : (W[j + 1][k] - W[j - 1][k]) / (W[j + 1][0] - W[j - 1][0]));
  const span = W[i + 1][0] - W[i][0], u = (t - W[i][0]) / span, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * W[i][k] + (u3 - 2 * u2 + u) * slope(i) * span + (3 * u2 - 2 * u3) * W[i + 1][k] + (u3 - u2) * slope(i + 1) * span;
}

/** What the vitals do to the body, 0…1 each. Health: hurt from 60 % down, critical from 30 %, down at 0. */
export function condition(pilot) {
  const part = (l) => (l && l.max > 0 ? l.current / l.max : 1);
  const health = part(pilot?.health), oxygen = part(pilot?.oxygen);
  const heat = pilot?.bodyTemperature ?? 37, pulse = pilot?.heartRate || 75;
  return {
    hurt: health >= 0.6 ? 0 : clamp(0.45 + (0.6 - health) * 1.9, 0, 1),
    critical: health >= 0.3 ? 0 : clamp(0.6 + (0.3 - health) * 2.5, 0, 1),
    down: health <= 0.001 ? 1 : 0,
    breathless: clamp((0.3 - oxygen) / 0.2, 0, 1),
    cold: clamp((35.5 - heat) / 1.5, 0, 1),
    hot: clamp((heat - 38.3) / 1.7, 0, 1),
    effort: clamp((pulse - 80) / 90, 0, 1),
  };
}

export class Pose {
  constructor(root) {
    this.root = root;
    root.updateMatrixWorld(true);
    this.bones = {};
    this.rest = {};
    root.traverse((o) => {
      if (!o.isBone) return;
      const name = o.name.replace('Bip01_', '');
      this.bones[name] = o;
      this.rest[name] = { p: o.getWorldPosition(V()), q: o.getWorldQuaternion(Q()), back: o.getWorldQuaternion(Q()).invert() };
    });
    this.helmet = root.getObjectByName('Helmet');
    this.worn = { p: this.helmet.position.clone(), q: this.helmet.quaternion.clone() };
    this.face = [];
    root.traverse((o) => { if (o.material?.name === 'Skin' || o.material?.name === 'Eye') this.face.push(o); });
    // Each hand's own axes, read from its fingers: along them, then out of the palm.
    this.hands = {};
    for (const s of ['L', 'R']) {
      const p = (n) => this.rest[`${s}_${n}`].p, along = p('Finger2').clone().sub(p('Hand')).normalize();
      const side = p('Finger1').clone().sub(p('Finger4'));
      const palm = along.clone().cross(side).normalize().multiplyScalar(s === 'L' ? 1 : -1);
      this.hands[s] = { back: this.basis(along, palm).invert().multiply(this.rest[`${s}_Hand`].q) };
    }
    this.now = condition(null);
    this.offAt = null; // place of the helmet on its way: 0 on the head, HELMET_TIME under the arm
    this.wipe = this.wrist = Infinity;
    this.healing = { t: 0, time: 0, u: Infinity, weight: 0, off: 0, stopped: false }; // u: share of the time gone
    this.alarms = new Alarms();
    this.breath = 0;
    this.saved = new Map();
  }

  // MARK: - Tools

  basis(along, palm) {
    const z = along.clone().cross(palm).normalize();
    return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, z.clone().cross(along), z));
  }

  /** Where a point of the upright body is now, if it follows this bone. */
  on(bone, x, y, z) {
    const r = this.rest[bone], o = this.bones[bone];
    return V(x, y, z).sub(r.p).applyQuaternion(this.turned(bone)).add(o.getWorldPosition(V()));
  }

  turned(bone) {
    return this.bones[bone].getWorldQuaternion(Q()).multiply(this.rest[bone].back);
  }

  /** Gives a bone an orientation in the scene. */
  orient(bone, q) {
    const o = this.bones[bone] ?? bone;
    o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(q));
    o.updateMatrixWorld(true);
  }

  turn(bone, axis, angle) {
    if (Math.abs(angle) < 1e-5) return;
    this.orient(bone, this.bones[bone].getWorldQuaternion(Q()).premultiply(Q().setFromAxisAngle(axis, angle)));
  }

  /** Bends a limb of two bones so that its end comes to `target`; `pole`: where the elbow or knee points. */
  reach([upper, lower, end], target, pole, weight, q = null) {
    if (weight < 0.002) return;
    const [A, B, C] = [upper, lower, end].map((n) => this.bones[n]);
    const a = A.getWorldPosition(V()), b = B.getWorldPosition(V()), c = C.getWorldPosition(V());
    const before = C.getWorldQuaternion(Q()), l1 = a.distanceTo(b), l2 = b.distanceTo(c);
    const to = c.clone().lerp(target, weight).sub(a);
    const d = clamp(to.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.995);
    to.normalize();
    const bent = b.clone().sub(a).normalize().multiplyScalar(1 - weight).addScaledVector(pole.clone().normalize(), weight);
    bent.addScaledVector(to, -bent.dot(to)).normalize();
    const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const elbow = to.clone().multiplyScalar(cos * l1).addScaledVector(bent, Math.sqrt(1 - cos * cos) * l1);
    const swing = Q().setFromUnitVectors(b.sub(a).normalize(), elbow.clone().normalize());
    this.orient(upper, A.getWorldQuaternion(Q()).premultiply(swing));
    const m = B.getWorldPosition(V()), tip = C.getWorldPosition(V()).sub(m).normalize();
    const goal = a.addScaledVector(to, d).sub(m).normalize();
    this.orient(lower, B.getWorldQuaternion(Q()).premultiply(Q().setFromUnitVectors(tip, goal)));
    this.orient(end, q ? before.slerp(q, weight) : before);
  }

  /**
   * The same, but the limb swings from its joints instead of its end going straight to the target: for a hand that
   * comes close to the shoulder, where a straight way makes the elbow jump.
   */
  swing(limb, target, pole, weight, q) {
    if (weight < 0.002) return;
    const bones = limb.map((n) => this.bones[n]), from = bones.map((o) => o.quaternion.clone());
    this.reach(limb, target, pole, 1, q);
    bones.forEach((o, i) => o.quaternion.slerpQuaternions(from[i], o.quaternion.clone(), weight));
    bones[0].updateMatrixWorld(true);
  }

  /** Puts a palm on a point. `along`: direction of the fingers, `palm`: what the palm faces, `curl`: 0 flat … 1 closed, `move`: reach or swing. */
  hand(s, point, along, palm, pole, weight, curl = 0.3, move = 'reach') {
    if (weight < 0.002) return;
    along = along.clone().normalize();
    palm = palm.clone().addScaledVector(along, -palm.dot(along)).normalize();
    const wrist = point.clone().addScaledVector(along, -0.09).addScaledVector(palm, -0.035);
    this[move]([`${s}_UpperArm`, `${s}_Forearm`, `${s}_Hand`], wrist, pole, weight, this.basis(along, palm).multiply(this.hands[s].back));
    // Fingers: opened flat, then closed toward the palm.
    const k = along.clone().cross(palm);
    for (let f = 1; f < 5; f++) for (const j of ['', '1', '2']) {
      const o = this.bones[`${s}_Finger${f}${j}`];
      if (!o) continue;
      const now = V(1, 0, 0).applyQuaternion(o.getWorldQuaternion(Q()));
      const angle = curl * (j === '' ? 0.5 : j === '1' ? 1.4 : 2.1);
      const goal = along.clone().applyAxisAngle(k, angle).addScaledVector(k, (2.5 - f) * 0.05).normalize();
      this.orient(`${s}_Finger${f}${j}`, o.getWorldQuaternion(Q()).premultiply(Q().slerp(Q().setFromUnitVectors(now, goal), weight)));
    }
  }

  // MARK: - Gestures

  playWipe() { this.wipe = 0; }
  /** Raises the left wrist, or lowers it when already raised. */
  playWrist() { this.wrist = this.wrist < WRIST_TIME - 0.8 ? WRIST_TIME - 0.8 : 0; }
  /** Takes a pen at the belt, looks at it, plants it in the thigh, puts it back: all in `time` seconds. */
  playHeal(time) { this.healing = { t: 0, time, u: 0, weight: 0, off: 0, stopped: false }; }
  /** The game got no heal after all: the hand goes back. */
  stopHeal() { this.healing.stopped = true; }
  /** Where a closed hand holds something, and the way it points: out by the little finger. */
  grip(s) {
    const at = (n) => this.bones[`${s}_Finger${n}`].getWorldPosition(V());
    const p = at('2').add(at('22')).add(at('3')).add(at('32')).multiplyScalar(0.25);
    return { p, axis: at('4').sub(at('1')).normalize() };
  }
  /** 0…1: how much the wrist screen shows. */
  get wristGlow() { return ease(0.5, 1, this.wrist) * (1 - ease(WRIST_TIME - 0.9, WRIST_TIME - 0.4, this.wrist)); }
  /** True once the helmet has left the head. */
  get bare() { return this.offAt > 0.9; }

  /** True while a gesture is playing. */
  get busy() { return (this.offAt > 0 && this.offAt < HELMET_TIME) || this.wipe < WIPE_TIME || this.wrist < WRIST_TIME || this.healing.u < 1; }

  // MARK: - Frame

  /** Before the clips move on: gives the bones back as the clips left them. */
  restore() {
    for (const [o, { p, q }] of this.saved) { o.position.copy(p); o.quaternion.copy(q); }
  }

  /** After the clips: adds the posture. `goal`: condition() of the vitals; `helmetOn`: what to show; `danger`: dangers(). */
  apply(goal, helmetOn, dt, danger = dangers(null)) {
    for (const o of Object.values(this.bones)) {
      let s = this.saved.get(o);
      if (!s) this.saved.set(o, (s = { p: V(), q: Q() }));
      s.p.copy(o.position); s.q.copy(o.quaternion);
    }
    const first = this.offAt === null;
    const n = this.now;
    for (const k of Object.keys(goal)) n[k] = first ? goal[k] : damp(n[k], goal[k], 1.6, dt);
    // Going down on the knees, or getting up, takes a set time.
    this.fall = first ? goal.down : clamp(this.fall + (goal.down ? dt / FALL_TIME : -dt / FALL_TIME), 0, 1);
    n.down = smoothstep(this.fall, 0, 1);
    const aim = helmetOn ? 0 : HELMET_TIME;
    this.offAt = first ? aim : aim > this.offAt ? Math.min(aim, this.offAt + dt) : Math.max(aim, this.offAt - dt * 1.05);
    this.wipe += dt; this.wrist += dt;
    const heal = this.healing;
    if (heal.time) {
      heal.t += dt;
      heal.u = heal.t / heal.time;
      if (heal.stopped) heal.off = Math.min(1, heal.off + dt / 0.4);
      heal.weight = ease(0, 0.12, heal.u) * (1 - ease(0.88, 1, heal.u)) * (1 - ease(0, 1, heal.off));
    }
    const { alarms } = this, asked = heal.u < 1 || (this.offAt > 0 && this.offAt < HELMET_TIME) || this.wrist < WRIST_TIME;
    alarms.step(danger, helmetOn, !asked && !goal.down && goal.critical < 0.1, dt);
    // Cold and heat are felt between the gestures too.
    n.shiver = damp(n.shiver ?? 0, danger.frost * 0.75, 1.6, dt);
    n.sweat = damp(n.sweat ?? 0, danger.heat * 0.6, 1.6, dt);
    if (alarms.name === 'fan' && alarms.time === 0) this.wipe = 0;
    this.time = (this.time ?? 0) + dt;
    this.root.updateMatrixWorld(true);
    this.posture(n, dt);
    this.arms(n);
  }

  posture(n, dt) {
    const t = this.time, d = n.down, up = 1 - d;
    const h = n.hurt, c = n.critical, act = this.alarms.weights, since = this.alarms.time;
    const cold = Math.max(n.cold, n.shiver), hot = Math.max(n.hot, n.sweat);
    const cough = act.choke * Math.max(0, Math.sin(since * 7.5)) ** 4 * (Math.sin(since * 1.9) > -0.2 ? 1 : 0);
    const feet = ['L', 'R'].map((s) => ({ p: this.bones[`${s}_Foot`].getWorldPosition(V()), q: this.bones[`${s}_Foot`].getWorldQuaternion(Q()) }));

    // Breathing: pace by pulse, wounds and lack of air.
    const effort = Math.max(n.effort * 0.6, h * 0.45, c * 0.8, n.breathless, hot * 0.6, act.choke) * (1 - d * 0.6);
    this.breath += dt * (0.24 + effort * 0.42);
    const cycle = this.breath % 1, air = cycle < 0.42 ? ease(0, 0.42, cycle) : 1 - ease(0.42, 0.95, cycle);
    const lift = air * (0.006 + effort * 0.06);
    const shake = cold * up * (Math.sin(t * 61) * 0.6 + Math.sin(t * 47 + 1)) * (0.6 + 0.4 * Math.sin(t * 1.3)) * 0.011;
    const sway = (c * 0.5 + n.breathless * 0.35 + hot * 0.3 + act.choke * 0.6) * up;

    // Weight on the right leg, hips lower; on both knees when down.
    const hips = this.bones.Pelvis, place = hips.getWorldPosition(V());
    place.x += (-0.018 * h - 0.03 * c) * up + Math.sin(t * 0.9) * 0.014 * sway;
    place.y -= (0.012 * h + 0.045 * c + 0.012 * cold + 0.035 * act.choke + 0.02 * act.shield + 0.025 * act.watch) * up;
    place.z += Math.sin(t * 0.63 + 1) * 0.01 * sway - 0.03 * c * up;
    place.lerp(V(0, 0.475 + Math.sin(t * 0.8) * 0.003, -0.05), d);
    hips.position.copy(hips.parent.worldToLocal(place));
    hips.updateMatrixWorld(true);
    this.turn('Pelvis', Z, (0.035 * h + 0.03 * c) * up);
    this.turn('Pelvis', X, 0.05 * c * up + 0.05 * d);

    const stoop = 0.07 * h + 0.17 * c * up + 0.24 * d + 0.05 * hot + 0.05 * cold + 0.13 * act.choke + 0.05 * act.shield + 0.03 * act.watch + 0.09 * cough;
    this.turn('Spine', X, stoop + Math.sin(t * 0.7) * 0.02 * sway);
    this.turn('Spine1', X, stoop * 0.8);
    this.turn('Spine2', X, stoop * 0.7 - lift);
    for (const b of ['Spine', 'Spine1']) this.turn(b, Z, -(0.045 * h + 0.05 * c * up + 0.03 * d) + Math.sin(t * 0.9) * 0.012 * sway);
    this.turn('Spine1', Y, 0.05 * h + 0.06 * c * up + shake);
    this.turn('Neck', X, 0.05 * h + 0.09 * c * up + 0.2 * d + 0.06 * hot - 0.1 * n.breathless * up + lift * 0.6);
    this.turn('Head', X, 0.06 * h + 0.1 * c * up + 0.3 * d + 0.08 * hot - 0.1 * n.breathless * up + lift * 0.4 + 0.14 * act.choke + 0.12 * cough + 0.12 * act.shield);
    // Away from the rays; over one shoulder, then the other.
    const look = Math.tanh(Math.sin(since * 2.1) * 2.5) * act.watch * 0.95 - 0.5 * act.shield;
    this.turn('Spine1', Y, look * 0.3); this.turn('Neck', Y, look * 0.3); this.turn('Head', Y, look * 0.55);
    this.turn('Head', Z, Math.sin(since * 3.2) * 0.06 * act.seal);
    this.turn('Head', Z, -0.05 * c - 0.08 * d + shake * 1.5);
    for (const [s, k] of [['L', 1], ['R', -1]]) this.turn(`${s}_Clavicle`, Z, k * (lift * 1.6 + 0.1 * cold - 0.05 * h - 0.04 * d));

    // Feet stay where they were; the left leg is spared, set a little forward.
    [['L', 1], ['R', -1]].forEach(([s, k], i) => {
      const { p, q } = feet[i];
      if (k > 0) { p.z += (0.03 * h + 0.05 * c) * up; p.x += 0.02 * c * up; }
      const knee = V(k * 0.16, -0.25, 1).applyQuaternion(this.turned(`${s}_Foot`)).lerp(V(k * 0.22, -0.45, 1), d);
      p.lerp(V(k * 0.15, 0.13, -0.36 - k * 0.02), d);
      // On its knees, the toes point back.
      q.slerp(Q().setFromAxisAngle(X, 1.25).multiply(this.rest[`${s}_Foot`].q), d);
      this.reach([`${s}_Thigh`, `${s}_Calf`, `${s}_Foot`], p, knee, 1, q);
    });
  }

  arms(n) {
    const d = n.down, up = 1 - d, t = this.offAt;
    const off = t / HELMET_TIME, turn = this.turned('Spine2');
    const dir = (x, y, z) => V(x, y, z).applyQuaternion(turn);

    // The helmet: on the head, then along its way, on the ground beside when the soldier is down.
    const head = this.bones.Head, helmet = this.helmet;
    helmet.position.copy(this.worn.p); helmet.quaternion.copy(this.worn.q);
    if (t > 0.72) {
      helmet.updateWorldMatrix(true, false);
      const p = helmet.getWorldPosition(V()), q = helmet.getWorldQuaternion(Q()), go = ease(0.72, 1.05, t);
      const [x, y, z, a, b, c] = [1, 2, 3, 4, 5, 6].map((k) => way(t, k));
      const at = this.on('Spine2', x, y, z), q2 = turn.clone().multiply(Q().setFromEuler(new THREE.Euler(a, b, c)));
      const floor = d * ease(2.6, HELMET_TIME, t);
      at.lerp(V(-0.4, 0.2, 0.26), floor); q2.slerp(Q().setFromEuler(new THREE.Euler(-0.15, -0.4, 0.06)), floor);
      p.lerp(at, go); q.slerp(q2, go);
      helmet.position.copy(head.worldToLocal(p.clone()));
      helmet.quaternion.copy(head.getWorldQuaternion(Q()).invert().multiply(q));
    }
    helmet.updateMatrixWorld(true);
    for (const o of this.face) o.visible = this.bare;

    const hq = helmet.getWorldQuaternion(Q()), hp = helmet.getWorldPosition(V());
    const onHelmet = (x, y, z) => V(x, y, z).applyQuaternion(hq).add(hp);
    const inHelmet = (x, y, z) => V(x, y, z).applyQuaternion(hq);

    // Left arm: pressed on the wound, unless busy with a gesture.
    const lifting = ease(0, 0.72, t) * (1 - ease(2.5, 3.1, t));
    const both = lifting > 0 && off < 1;
    const wrist = ease(0, 0.7, this.wrist) * (1 - ease(WRIST_TIME - 0.8, WRIST_TIME, this.wrist)) * (1 - lifting);
    const wiping = ease(0, 0.4, this.wipe) * (1 - ease(WIPE_TIME - 0.45, WIPE_TIME, this.wipe)) * (1 - lifting);
    const act = this.alarms.weights, since = this.alarms.time, freeL = (1 - lifting) * (1 - wrist), freeR = 1 - ease(0, 0.6, t), cold = Math.max(n.cold, act.hug);
    const wound = Math.max(n.hurt * 0.9, n.critical, d) * (n.hurt > 0.02 ? 1 : 0);
    this.hand('L', this.on('Spine', 0.11, 1.195, 0.24), dir(-1, -0.12, 0.1), dir(-0.1, 0, -1), dir(1, -0.35, -0.35), ease(0.05, 0.75, wound) * (1 - lifting), 0.12);
    if (cold > 0.02) this.hand('L', this.on('Spine2', -0.04, 1.27, 0.27), dir(-1, 0.25, 0.05), dir(0, 0, -1), dir(1, -0.7, 0.2), cold * up * (1 - wound) * (1 - lifting), 0.2);
    this.hand('L', onHelmet(0.125, -0.06, 0.03), inHelmet(-0.1, 0.75, 0.65), inHelmet(-1, 0, 0), dir(1, -0.9, 0.35), lifting, 0.2);
    this.hand('L', this.on('Spine2', -0.05, 1.33, 0.42), dir(-1, 0.12, 0.12), dir(0, -1, -0.15), dir(1, -0.9, 0.1), wrist, 0.35);
    if (wrist > 0.01) { this.turn('Neck', X, 0.16 * wrist); this.turn('Head', X, 0.2 * wrist); this.turn('Head', Y, 0.1 * wrist); }

    // Right arm: leaning on the thigh in critical state, on the ground when down, round the helmet when it is off.
    const lean = ease(0.2, 0.9, n.critical) * up * (1 - ease(0, 0.6, t));
    this.hand('R', this.on('R_Thigh', -0.15, 0.73, 0.15), V(0.25, -0.75, 0.6), V(0.25, -0.35, -0.9), V(-1, 0.1, -0.4), lean, 0.25);
    this.hand('R', V(-0.27, 0.2, 0.3), V(0.1, -0.9, 0.45), V(0.4, -0.3, -0.8), V(-1, 0.2, -0.5), d, 0.4);
    if (cold > 0.02) this.hand('R', this.on('Spine2', 0.03, 1.2, 0.3), dir(1, 0.25, 0.05), dir(0, 0, -1), dir(-1, -0.7, 0.2), cold * up * (1 - lean) * (1 - ease(0, 0.6, t)), 0.2);
    const hold = ease(2.35, HELMET_TIME, t), grip = ease(0, 0.72, t) * (1 - d * ease(2.6, HELMET_TIME, t));
    if (grip > 0) {
      const side = onHelmet(-0.125, -0.06, 0.03), under = onHelmet(-0.125, -0.03, 0.1);
      const p = side.lerp(under, hold);
      const along = inHelmet(0.1, 0.75, 0.65).lerp(inHelmet(0.3, -0.7, 0.65), hold);
      const palm = inHelmet(1, 0, 0).lerp(inHelmet(1, 0, -0.35), hold);
      this.hand('R', p, along, palm, dir(-1, -0.9, 0.35 - hold * 1.5), grip, 0.2);
    }
    // The hands come close to the shoulders on the seal: elbows kept to the front, or the arms fold behind the back.
    // Dangers around: both hands on the seal of the helmet; at the throat; a palm against the rays; a hand for a fan.
    this.hand('L', onHelmet(0.13, -0.09, 0.07), inHelmet(-0.1, 0.8, 0.35), inHelmet(-1, 0, 0), dir(0.8, -0.8, 0.9), act.seal * freeL * freeR, 0.2, 'swing');
    this.hand('R', onHelmet(-0.13, -0.09, 0.07), inHelmet(0.1, 0.8, 0.35), inHelmet(1, 0, 0), dir(-0.8, -0.8, 0.9), act.seal * freeL * freeR, 0.2, 'swing');
    this.hand('L', this.on('Head', 0.02, this.bare ? 1.625 : 1.555, this.bare ? 0.15 : 0.2), dir(-0.85, 0.55, 0), dir(-0.1, 0, -1), dir(1, -0.8, 0.2), act.choke * freeL, 0.45);
    this.hand('L', this.on('Spine2', 0.1, 1.7, 0.42), dir(-0.35, 1, 0), dir(0.25, 0.05, 1), dir(1, -0.8, 0.1), act.shield * freeL, 0.08);
    const breeze = Math.sin(since * 10) * 0.4, fan = act.fan * ease(1.7, 2.3, since) * freeL;
    this.hand('L', this.on('Spine2', 0.25 + breeze * 0.06, 1.66, 0.3), dir(-0.2 - breeze * 0.3, 1, 0.15), dir(-1, breeze * 0.4, -0.55 + breeze * 0.8), dir(1, -0.9, 0.1), fan, 0.08);
    // Wiping: the free hand passes twice over the visor (or the face).
    if (wiping > 0 && !both) {
      const s = this.bare ? 'L' : 'R', k = s === 'R' ? -1 : 1, z = this.bare ? 0.17 : 0.225;
      const go = Math.sin(clamp((this.wipe - 0.4) / (WIPE_TIME - 0.85), 0, 1) * Math.PI * 2 - Math.PI / 2);
      const h2 = this.turned('Head');
      this.hand(s, this.on('Head', k * (0.02 - go * 0.09), 1.735 - Math.abs(go) * 0.015, z - Math.abs(go) * 0.03), V(-k * 0.75, 0.65, 0.05).applyQuaternion(h2), V(0, 0, -1).applyQuaternion(h2), dir(k, -0.8, 0.3), wiping, 0.08);
    }
    this.heal(dir, 1 - lifting);
  }

  /** The left hand, free even when the helmet is off: the fist holds the pen, its needle on the little finger's side. */
  heal(dir, free) {
    const { u, weight } = this.healing, w = weight * free;
    if (w < 0.002) return;
    let i = 0;
    while (i < HEAL_WAY.length - 2 && u > HEAL_WAY[i + 1][0]) i++;
    const [from, to] = [HEAL_WAY[i], HEAL_WAY[i + 1]], k = ease(from[0], to[0], u);
    // Chest while it is shown, thigh while it is used: each follows its own part of the body.
    const low = ease(0.3, 0.38, u) * (1 - ease(0.68, 0.8, u));
    const [x, y, z] = [1, 2, 3].map((n) => from[n] + (to[n] - from[n]) * k);
    const point = this.on('Spine', x, y, z).lerp(this.on('L_Thigh', x, y, z), low);
    const down = this.turned('L_Thigh');
    const along = dir(-0.25, -0.1, 1).lerp(V(-0.15, -0.85, 0.5).applyQuaternion(down), low);
    const palm = dir(-1, 0, -0.2).lerp(V(-1, 0.1, 0).applyQuaternion(down), low);
    this.turn('Neck', X, 0.14 * w); this.turn('Head', X, 0.22 * w); this.turn('Head', Y, 0.16 * w);
    this.hand('L', point, along, palm, dir(1, -0.3, -0.3), w, 0.85);
  }
}
