// What shows on the armour: soot and scratches when wounded, failing lamps, the torch, the wrist screen.

import * as THREE from './vendor/three.module.js';

const { damp, clamp } = THREE.MathUtils;
const WORN = ['Armour', 'Plate', 'Olive', 'Metal', 'Cloth', 'Suit', 'Webbing'];
const AMBER = new THREE.Color(0xff8a1c), ALARM = new THREE.Color(0xff1f14);

/** Soot, bare metal and scratches laid over a material as `uDamage` grows, rime as `uFrost` does, fixed to the body. */
function wear(material, uniform, frost, unit, plate) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDamage = uniform;
    shader.uniforms.uFrost = frost;
    shader.uniforms.uUnit = { value: unit };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBody; uniform float uUnit;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_SKINNING
          vBody = position * uUnit;
        #else
          vBody = position * length(modelMatrix[0].xyz) * 10.0 + vec3(0.0, 17.2, 0.4);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vBody; uniform float uDamage, uFrost;
        float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float lump(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float harm = 0.0;
        if (uDamage > 0.002) {
          float big = lump(vBody * 0.55 + 7.0) * 0.6 + lump(vBody * 1.7) * 0.27 + lump(vBody * 5.0) * 0.08 + lump(vBody * 19.0) * 0.05;
          float edge = 1.0 - uDamage * 0.5;
          harm = smoothstep(edge - 0.16, edge + 0.05, big);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.019, 0.017), harm * 0.86);
          ${plate ? `vec3 s = vBody * mat3(0.8, 0.5, -0.33, -0.55, 0.83, 0.05, 0.3, 0.14, 0.94);
          float line = smoothstep(0.86, 0.93, lump(vec3(s.x * 1.1, s.y * 13.0, s.z * 1.1))) * step(0.5, lump(s * 0.9 + 3.0));
          float chip = smoothstep(edge - 0.13, edge - 0.12, big) * (1.0 - smoothstep(edge - 0.115, edge - 0.09, big)) * step(0.5, lump(vBody * 11.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.48, 0.45), clamp(line * 0.75 + chip * 0.4, 0.0, 1.0) * min(1.0, uDamage * 1.6));` : ''}
        }
        if (uFrost > 0.002) {
          float ice = lump(vBody * 0.8 + 21.0) * 0.5 + lump(vBody * 3.1) * 0.3 + lump(vBody * 14.0) * 0.2;
          float rime = smoothstep(0.76 - uFrost * 0.26, 1.0 - uFrost * 0.2, ice);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.84, 0.92), rime * 0.62);
          harm = max(harm, rime * 0.7);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, harm);');
  };
  material.customProgramCacheKey = () => `wear-${plate}`;
}

/** Small screen of our own drawing, shown over the left wrist. */
function wristScreen() {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(30,120,190,0.28)'; g.fillRect(6, 6, 372, 244);
  g.strokeStyle = '#7fd6ff'; g.lineWidth = 3; g.strokeRect(6, 6, 372, 244);
  g.fillStyle = '#bfeaff';
  g.fillRect(24, 24, 120, 12);
  for (let i = 0; i < 5; i++) { g.globalAlpha = 0.45 + 0.1 * (i % 3); g.fillRect(24, 62 + i * 34, 90 + ((i * 47) % 80), 8); g.fillRect(24, 76 + i * 34, 50 + ((i * 31) % 60), 5); }
  g.globalAlpha = 0.9; g.lineWidth = 4;
  g.beginPath(); g.arc(285, 118, 62, 0, 7); g.stroke();
  g.globalAlpha = 0.5; g.lineWidth = 2;
  g.beginPath(); g.ellipse(285, 118, 62, 20, 0, 0, 7); g.stroke();
  g.beginPath(); g.ellipse(285, 118, 24, 62, 0, 0, 7); g.stroke();
  g.globalAlpha = 0.8; g.fillRect(215, 206, 140, 10); g.fillRect(215, 224, 86, 6);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export class Effects {
  constructor(root, scene) {
    this.damage = { value: 0 };
    this.frost = { value: 0 };
    const seen = new Set();
    // Size of the stored coordinates, in decimetres, read from the farthest point of the first mesh.
    let unit = 0;
    root.traverse((o) => {
      if (unit || !o.isSkinnedMesh) return;
      const p = o.geometry.attributes.position;
      let far = 0;
      for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(far)) far = i;
      const raw = new THREE.Vector3().fromBufferAttribute(p, far);
      unit = (o.applyBoneTransform(far, raw.clone()).applyMatrix4(o.matrixWorld).y * 10) / raw.y;
    });
    root.traverse((o) => {
      const m = o.material;
      if (!m || seen.has(m)) return;
      seen.add(m);
      if (WORN.includes(m.name)) wear(m, this.damage, this.frost, unit, !/Cloth|Suit|Webbing/.test(m.name));
      if (m.name === 'Amber') this.amber = m;
      if (m.name === 'Torch') this.torchGlass = m;
    });
    this.color = this.amber.color.clone();
    this.light = 0; this.lamp = 1; this.cut = 0;

    // Torch: a real light for what is in front, and a visible beam.
    this.torch = new THREE.SpotLight(0xdcefff, 0, 6, 0.34, 0.7, 1.2);
    this.beam = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.7, 48, 1, true).translate(0, -0.85, 0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { power: { value: 0 } },
      vertexShader: 'varying float far; varying vec3 n, e; void main() { far = position.z / 1.7; vec4 v = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying float far; varying vec3 n, e; uniform float power; void main() { float side = abs(dot(normalize(n), normalize(e))); float a = pow(1.0 - far, 1.7) * smoothstep(0.0, 0.75, side) * smoothstep(0.0, 0.03, far); gl_FragColor = vec4(0.72, 0.88, 1.0, a * power * 0.4); }',
    }));
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot(), color: 0xdcefff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.halo.scale.setScalar(0.16);
    // Wrist screen and its glow on the armour.
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.18), new THREE.MeshBasicMaterial({ map: wristScreen(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.glow = new THREE.PointLight(0x4fc3ff, 0, 1.1, 1.5);
    // Red light of the alarm, at the pace of the heart.
    this.alarm = new THREE.PointLight(0xff2a18, 0, 3, 1.4);
    this.alarm.position.set(-0.75, 1.5, 0.75);
    scene.add(this.torch, this.torch.target, this.beam, this.halo, this.screen, this.glow, this.alarm);
  }

  dot() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.2, 'rgba(255,255,255,0.55)'); f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  /** After the pose. `light`: torch on; `pilot`: vitals (pulse); `frost`: 0…1. */
  update(pose, light, pilot, t, dt, frost = 0) {
    this.frost.value = damp(this.frost.value, frost, 0.8, dt);
    const n = pose.now;
    this.damage.value = clamp(n.hurt * 0.5 + n.critical * 0.45, 0, 1);

    // Lamps fail by short cuts, more often as health falls; only a faint red is left when down.
    this.cut -= dt;
    if (this.cut < -0.12 && Math.random() < dt * (n.hurt * 0.5 + n.critical * 4) * (1 - n.down)) this.cut = 0.05 + Math.random() * 0.16;
    this.lamp = this.cut > 0 ? 0.12 : 1;
    const beat = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * clamp((pilot?.heartRate || 75) / 60, 0.8, 2.6));
    const alarm = Math.max(n.critical, n.breathless * 0.8);
    this.amber.emissive.copy(AMBER).lerp(ALARM, clamp(alarm * 1.3, 0, 1));
    this.amber.emissiveIntensity = (1.5 + alarm * (beat * 2.2 - 0.5)) * this.lamp * (1 - n.down * 0.75);
    this.amber.color.copy(this.color).multiplyScalar(1 - n.down * 0.6);
    this.alarm.intensity = (alarm * (0.25 + beat * 1.5) * (1 - n.down * 0.55)) * (0.4 + 0.6 * this.lamp);

    this.light = damp(this.light, light ? 1 : 0, 14, dt);
    const power = this.light * (0.25 + 0.75 * this.lamp), on = power > 0.01;
    const from = pose.on('Spine2', ...TORCH), ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(pose.turned('Spine2'));
    ahead.y = Math.max(ahead.y - 0.1, -0.32); // kept off the legs when bent over
    const aim = from.clone().add(ahead.normalize());
    this.torch.position.copy(from); this.torch.target.position.copy(aim); this.torch.target.updateMatrixWorld();
    this.torch.intensity = power * 8;
    this.beam.visible = this.halo.visible = on;
    this.beam.position.copy(from); this.beam.lookAt(aim); this.beam.material.uniforms.power.value = power;
    this.halo.position.copy(from).addScaledVector(aim.sub(from).normalize(), 0.012);
    this.halo.material.opacity = power;
    if (this.torchGlass) this.torchGlass.emissiveIntensity = 0.12 + power * 5;

    const glow = pose.wristGlow * (0.92 + 0.08 * Math.sin(t * 23));
    this.screen.visible = glow > 0.01;
    if (this.screen.visible) {
      const arm = pose.bones.L_Forearm.getWorldPosition(new THREE.Vector3()).lerp(pose.bones.L_Hand.getWorldPosition(new THREE.Vector3()), 0.6);
      const head = pose.bones.Head.getWorldPosition(new THREE.Vector3()); head.y += 0.1;
      this.screen.position.copy(arm).add(new THREE.Vector3(-0.02, 0.17, 0.05));
      this.screen.lookAt(head);
      this.screen.scale.set(1, pose.wristGlow, 1);
      this.screen.material.opacity = glow;
      this.glow.position.copy(this.screen.position);
    }
    this.glow.intensity = glow * 1.1;
  }
}

/** Place of the torch on the upright soldier, in metres. */
const TORCH = [0.165, 1.41, 0.262];
