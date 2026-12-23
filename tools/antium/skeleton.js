// The character's skeleton and idle clips. The motion comes from Microsoft Rocketbox (MIT, see
// rocketbox/LICENSE-ROCKETBOX.md); the proportions are ours: wider shoulders, hips and stance, so the
// limbs clear the armour. Units: decimetres.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const DIR = '/tools/antium/rocketbox/';
const ARM = 6.5, LEG = 3; // degrees away from the body
const JOINTS = {
  Pelvis: [0, 9.15, 0], Spine: [0, 10.3, 0], Spine1: [0, 11.8, 0], Spine2: [0, 13.3, -0.1], Neck: [0, 15.6, -0.05], Head: [0, 16.2, 0.2],
  L_Clavicle: [0.75, 15, -0.2], L_UpperArm: [2.35, 14.6, -0.2], L_Thigh: [1.35, 9.1, 0.05],
};
const LENGTH = { L_Forearm: 2.6, L_Hand: 2.45, L_Calf: 4, L_Foot: 3.95 };
const CLIPS = { idle: 1, idle_look_around: 0.6, idle_breathe: 1 };
const RATE = 15; // keys a second

export async function loadSkeleton(THREE) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [body, clips] = await Promise.all(['military-male-03.glb', 'anims-male.glb'].map((f) => loader.loadAsync(DIR + f)));
  const source = body.scene;
  const keep = /^Bip01_(Pelvis|Spine\d?|Neck|Head|[LR]_(Clavicle|UpperArm|Forearm|Hand|Finger[0-4][12]?|Thigh|Calf|Foot|Toe0))$/;
  const bones = [];
  source.traverse((o) => { if (o.isBone && keep.test(o.name)) bones.push({ name: o.name, from: o, parent: null }); });
  const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
  for (const b of bones) { let p = b.from.parent; while (p && !byName[p.name]) p = p.parent; b.parent = p ? byName[p.name] : null; }
  const Q = () => new THREE.Quaternion(), V = (a = [0, 0, 0]) => new THREE.Vector3(...a);
  const spread = (name) => {
    const side = /_L_/.test(name) ? 1 : -1;
    const a = /UpperArm|Forearm|Hand|Finger/.test(name) ? ARM : /Thigh|Calf/.test(name) ? LEG : 0;
    return Q().setFromAxisAngle(V([0, 0, 1]), (side * a * Math.PI) / 180);
  };
  const read = (b) => ({ q: b.from.getWorldQuaternion(Q()), p: b.from.getWorldPosition(V()) });

  source.updateMatrixWorld(true);
  const rest = Object.fromEntries(bones.map((b) => [b.name, read(b)]));
  const mixer = new THREE.AnimationMixer(source);
  const pose = (clip, t) => { mixer.stopAllAction(); const a = mixer.clipAction(clip); a.reset().play(); mixer.setTime(t); source.updateMatrixWorld(true); };
  const clip = (name) => clips.animations.find((c) => c.name === name);
  pose(clip('idle'), 0);
  const idle = Object.fromEntries(bones.map((b) => [b.name, read(b)]));

  // Pose the armour is modelled in: trunk upright, left side as in the idle clip, right side mirrored.
  const M = new THREE.Matrix4().makeScale(-1, 1, 1);
  const design = {};
  const place = (b) => {
    if (design[b.name]) return design[b.name];
    const short = b.name.replace('Bip01_', '');
    if (/_R_/.test(b.name)) {
      const l = place(byName[b.name.replace('_R_', '_L_')]);
      const turn = (q) => new THREE.Matrix4().makeRotationFromQuaternion(q);
      // Which local axis the rig mirrors on the right side: read from the rest pose.
      const f = turn(rest[b.name.replace('_R_', '_L_')].q).premultiply(M).transpose().multiply(turn(rest[b.name].q));
      const sign = new THREE.Matrix4().makeScale(...[0, 5, 10].map((k) => Math.sign(f.elements[k])));
      return (design[b.name] = { p: V([-l.p.x, l.p.y, l.p.z]), q: Q().setFromRotationMatrix(turn(l.q).premultiply(M).multiply(sign)) });
    }
    const middle = !/_L_/.test(b.name);
    const q = middle ? rest[b.name].q.clone() : spread(b.name).multiply(idle[b.name].q);
    let p;
    if (JOINTS[short]) p = V(JOINTS[short]);
    else {
      const up = place(b.parent), d = idle[b.name].p.clone().sub(idle[b.parent.name].p).applyQuaternion(spread(b.parent.name));
      if (LENGTH[short]) d.setLength(LENGTH[short]); else d.multiplyScalar(10);
      p = up.p.clone().add(d);
    }
    return (design[b.name] = { p, q });
  };
  bones.forEach(place);

  // New bones, in that pose.
  const made = {};
  for (const b of bones) {
    const o = (made[b.name] = new THREE.Bone());
    o.name = b.name;
    const d = design[b.name];
    if (b.parent) {
      const u = design[b.parent.name], inv = u.q.clone().invert();
      o.position.copy(d.p).sub(u.p).applyQuaternion(inv);
      o.quaternion.copy(inv).multiply(d.q);
      made[b.parent.name].add(o);
    } else { o.position.copy(d.p); o.quaternion.copy(d.q); }
  }

  // Clips resampled with the arms and legs spread.
  const animations = [];
  const first = {};
  for (const [name, amount] of Object.entries(CLIPS)) {
    const c = clip(name), n = Math.round(c.duration * RATE), times = [], values = {}, move = [];
    for (let i = 0; i <= n; i++) {
      const t = Math.min((c.duration * i) / n, c.duration - 1e-4);
      pose(c, t);
      times.push((c.duration * i) / n);
      const world = {};
      for (const b of bones) {
        world[b.name] = spread(b.name).multiply(read(b).q);
        const q = b.parent ? world[b.parent.name].clone().invert().multiply(world[b.name]) : world[b.name].clone();
        first[b.name] ??= q.clone();
        if (/Clavicle|UpperArm|Forearm/.test(b.name) && amount < 1) q.slerp(first[b.name], 1 - amount);
        const list = (values[b.name] ??= []);
        if (list.length && q.x * list.at(-4) + q.y * list.at(-3) + q.z * list.at(-2) + q.w * list.at(-1) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        list.push(q.x, q.y, q.z, q.w);
      }
      const p = byName.Bip01_Pelvis.from.getWorldPosition(V()).sub(idle.Bip01_Pelvis.p).multiplyScalar(10).add(design.Bip01_Pelvis.p);
      move.push(p.x, p.y, p.z);
    }
    const tracks = [new THREE.VectorKeyframeTrack('Bip01_Pelvis.position', times, move)];
    for (const [bone, list] of Object.entries(values)) {
      let still = true;
      for (let i = 4; i < list.length && still; i++) still = Math.abs(list[i] - list[i % 4]) < 1e-4;
      tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, still ? [0] : times, still ? list.slice(0, 4) : list));
    }
    animations.push(new THREE.AnimationClip(name, c.duration, tracks));
  }
  return { bones: bones.map((b) => made[b.name]), root: made.Bip01_Pelvis, design, animations };
}
