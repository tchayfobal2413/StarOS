// The squadron in 3D: the ship each member of the group picked, in formation, turned with a finger.
// The ships are StarOS's own models (models/); one that has none yet is drawn as a plain hologram.

import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';

import { bleed, watch } from './bleed.js';
import { LoadedModel, MODEL_SIZE, loadShip, studio } from './scene.js';

const DOWN = -9; // the rings, under the ships
const MAX_MODELS = 10; // different ones at once: an iPad's memory is not endless
const FRAME = 1000 / 31;
const LIGHT = 0x5ff0ff;

/** Bigger ships look bigger, without a Polaris crushing a Gladius. */
const scaleOf = (length) => Math.max(0.5, (length / MODEL_SIZE) ** 0.42);
const radiusOf = (length) => 13 * scaleOf(length);

/** Where each ship goes, the first one in front: [x, z] for each radius. */
export function formation(radii, tall) {
  if (tall) {
    // Two columns behind the leader, three when there are many.
    const f = Math.max(1, ...radii.map((r) => r / 18)), columns = radii.length > 7 ? 3 : 2;
    return radii.map((_, i) => {
      if (!i) return [0, 42 * f];
      const row = Math.floor((i - 1) / columns), column = (i - 1) % columns;
      return column === 2 ? [0, (-38 - 86 * row) * f] : [(column ? 1 : -1) * (columns > 2 ? 84 : row ? 62 : 58) * f, (4 - 86 * row) * f];
    });
  }
  // A V of seven, then others behind it.
  const places = [];
  for (let start = 0, z = 0; start < radii.length; start += 7) {
    const wave = radii.slice(start, start + 7), depth = [z];
    places.push([0, z]);
    for (const side of [-1, 1]) {
      let x = 0, at = z, before = wave[0];
      for (let i = side < 0 ? 1 : 2; i < wave.length; i += 2) {
        const far = before + wave[i] + 24, far2 = i > 2 ? 0.8 : 0.82;
        x += far * far2; at -= far * Math.sqrt(1 - far2 * far2) * 0.95; before = wave[i];
        places[start + i] = [side * x, at];
        depth.push(at);
      }
    }
    z -= 2.6 * Math.max(...radii) + 45;
  }
  return places;
}

/** A plain shape for a ship without a model: not any ship in particular. */
function hologram() {
  const fill = new THREE.MeshBasicMaterial({ color: LIGHT, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const edge = new THREE.LineBasicMaterial({ color: LIGHT, transparent: true, opacity: 0.6 });
  const root = new THREE.Group();
  const add = (points, faces) => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat().flatMap((i) => points[i]), 3));
    shape.computeVertexNormals();
    root.add(new THREE.Mesh(shape, fill), new THREE.LineSegments(new THREE.EdgesGeometry(shape, 12), edge));
  };
  // Hull: a nose, a wide middle, a narrower stern.
  add([[0, -0.4, 15], [2.6, 0, 3], [0, 2.4, 1], [-2.6, 0, 3], [0, -1.8, 1], [2.2, 0, -13], [0, 1.8, -13], [-2.2, 0, -13], [0, -1.4, -13]],
    [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 8], [3, 8, 4], [4, 8, 5], [4, 5, 1], [5, 7, 6], [5, 8, 7]]);
  for (const s of [-1, 1]) add([[s * 2.4, 0, 1], [s * 12, -0.8, -9], [s * 12, -0.8, -12], [s * 2.2, 0, -11]], [[0, 1, 2], [0, 2, 3]]);
  return {
    root,
    dispose: () => { root.traverse((o) => o.geometry?.dispose()); fill.dispose(); edge.dispose(); },
  };
}

/** Its own copy: the same model can be there several times, lit or see-through. */
function copy(gltf) {
  const scene = gltf.scene.clone(true), made = new Map();
  const own = (m) => { if (!made.has(m)) made.set(m, m.clone()); return made.get(m); };
  scene.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); });
  return { scene, animations: gltf.animations };
}

export class SquadScene {
  /** `label(id)`: the element to keep under each ship. */
  constructor(container, label) {
    this.container = container;
    this.label = label;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(34, 1, 1, 3000);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, enablePan: false, minPolarAngle: 0.15, maxPolarAngle: 1.45 });
    this.scene = new THREE.Scene();
    this.scene.environment = studio(this.renderer);
    this.scene.environmentIntensity = 0.6;
    this.scene.add(new THREE.HemisphereLight(0x9fb4e6, 0x1a1d24, 1.2));
    for (const [color, power, at] of [[0xffffff, 2.4, [30, 50, 40]], [0x66ccff, 1.4, [-30, 20, -50]]]) {
      const light = new THREE.DirectionalLight(color, power);
      light.position.set(...at);
      this.scene.add(light);
    }
    this.stars();
    this.lines = new THREE.Group();
    this.scene.add(this.lines);
    this.ships = new Map();
    this.files = new Map(); // url → what it loads
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.observer = watch(container, () => this.resize());
    this.resize();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  stars() {
    const points = [], v = new THREE.Vector3();
    for (let i = 0; i < 700; i++) {
      v.randomDirection().multiplyScalar(1500);
      points.push(v.x, v.y, v.z);
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.scene.add(new THREE.Points(shape, new THREE.PointsMaterial({ color: 0x9fdcea, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.5 })));
  }

  /** `list`: { id, length, model: { url, options } | null, ghost, me }, the leader first. */
  show(list) {
    const urls = [...new Set(list.map((s) => s.model?.url).filter(Boolean))].slice(0, MAX_MODELS);
    const wanted = list.map((s) => ({ ...s, model: urls.includes(s.model?.url) ? s.model : null }));
    const key = (s) => [s.length, s.model?.url, s.ghost, s.me].join('|');
    for (const [id, ship] of this.ships) {
      if (!wanted.some((s) => s.id === id && key(s) === ship.key)) this.remove(id);
    }
    for (const url of this.files.keys()) if (!urls.includes(url)) this.files.delete(url);
    for (const s of wanted) if (!this.ships.has(s.id)) this.add(s, key(s));
    this.order = wanted.map((s) => s.id);
    this.arrange();
  }

  add(s, key) {
    const group = new THREE.Group(), radius = radiusOf(s.length);
    const inside = s.me ? 0.975 : 0.985;
    const ring = new THREE.Mesh(new THREE.RingGeometry(inside, 1, 96),
      new THREE.MeshBasicMaterial({ color: LIGHT, transparent: true, opacity: s.ghost ? 0.14 : s.me ? 0.8 : 0.32, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(radius);
    const body = new THREE.Group();
    body.scale.setScalar(scaleOf(s.length));
    const shape = hologram();
    body.add(shape.root);
    group.add(ring, body);
    this.scene.add(group);
    const ship = { key, group, body, ring, radius, base: radius, shape, phase: this.ships.size * 1.9, gone: false };
    this.ships.set(s.id, ship);
    if (s.model) this.load(ship, s);
  }

  async load(ship, { model, ghost }) {
    try {
      if (!this.files.has(model.url)) this.files.set(model.url, loadShip(model.url));
      const gltf = await this.files.get(model.url);
      if (ship.gone) return;
      const loaded = new LoadedModel(copy(gltf), model.options);
      loaded.setEngines(!ghost);
      loaded.animate({ ramp: 0, gear: 0, vtol: 0, thrust: 0 });
      if (ghost) loaded.root.traverse((o) => {
        if (o.isMesh && !o.userData.effect) for (const m of [o.material].flat()) Object.assign(m, { transparent: true, opacity: 0.22, depthWrite: false });
      });
      ship.body.remove(ship.shape.root);
      ship.shape.dispose();
      ship.shape = loaded;
      ship.model = !ghost && loaded;
      ship.body.add(loaded.root);
    } catch (error) {
      this.files.delete(model.url);
      console.error('squad', model.url, error); // it stays a hologram
    }
  }

  remove(id) {
    const ship = this.ships.get(id);
    ship.gone = true;
    ship.shape.dispose();
    ship.ring.geometry.dispose();
    ship.ring.material.dispose();
    this.scene.remove(ship.group);
    this.ships.delete(id);
  }

  arrange() {
    const ships = (this.order ?? []).map((id) => this.ships.get(id));
    this.tall = this.box.width < 600 || this.box.width / this.box.height < 1.05;
    const places = formation(ships.map((s) => s.base), this.tall);
    // Little room for the ships on a phone, next to their names.
    const size = this.tall ? 1.4 : 1;
    ships.forEach((s, i) => {
      s.radius = s.base * size;
      s.group.scale.setScalar(size);
      s.group.position.set(places[i][0], 0, places[i][1]);
      s.ring.position.y = DOWN / size;
      s.body.rotation.y = this.tall ? 0.3 : 0.42;
    });
    for (const line of [...this.lines.children]) { line.geometry.dispose(); line.material.dispose(); this.lines.remove(line); }
    places.forEach(([x, z], i) => {
      if (!i) return;
      const to = places[!this.tall && i % 7 === 0 ? i - 7 : Math.max(0, i - (this.tall && places.length > 7 ? 3 : i % 7 === 1 && !this.tall ? 1 : 2))];
      const shape = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, DOWN, z), new THREE.Vector3(to[0], DOWN, to[1])]);
      const line = new THREE.Line(shape, new THREE.LineDashedMaterial({ color: LIGHT, transparent: true, opacity: 0.28, dashSize: 1.6, gapSize: 1.2 }));
      line.computeLineDistances();
      this.lines.add(line);
    });
    this.fit(ships);
  }

  /** Brings the camera to where every ship and its name are in the box. */
  fit(ships) {
    if (!ships.length) return;
    const { camera, controls } = this, { width, height } = this.box;
    const from = new THREE.Vector3(0, this.tall ? 165 : 65, this.tall ? 86 : 132).normalize();
    const spread = new THREE.Box3().setFromPoints(ships.map((s) => s.group.position));
    const target = spread.getCenter(new THREE.Vector3());
    let distance = 200;
    const right = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3().crossVectors(from, right), v = new THREE.Vector3();
    for (let turn = 0; turn < 14; turn++) {
      camera.position.copy(target).addScaledVector(from, distance);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      let [l, r, t, b] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const s of ships) {
        const { x, z } = s.group.position;
        for (const [dx, y, dz] of [[-1.2, DOWN, 0], [1.2, DOWN, 0], [0, 6, -0.9], [0, DOWN, 1]]) {
          const p = this.at(v.set(x + dx * s.radius, y, z + dz * s.radius));
          [l, r, t, b] = [Math.min(l, p.x), Math.max(r, p.x), Math.min(t, p.y), Math.max(b, dz === 1 ? p.y + 66 : p.y)];
        }
        const p = this.at(v.set(x, DOWN, z + s.radius));
        [l, r] = [Math.min(l, p.x - 66), Math.max(r, p.x + 66)];
      }
      const unit = (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / height;
      target.addScaledVector(right, ((l + r - width) / 2) * unit * 0.8).addScaledVector(up, (-(t + b - height) / 2) * unit * 0.8);
      distance = THREE.MathUtils.clamp(distance * Math.max((r - l) / width, (b - t) / height) ** 0.8, 105, 2000);
    }
    controls.target.copy(target);
    controls.minDistance = distance * 0.4;
    controls.maxDistance = distance * 1.5;
    controls.update();
  }

  /** Where a point is in the box, in pixels. */
  at(point) {
    const p = point.project(this.camera), { full, box } = this;
    return { x: ((p.x + 1) / 2) * full.width - (box.left - full.left), y: ((1 - p.y) / 2) * full.height - (box.top - full.top), behind: p.z > 1 };
  }

  resize() {
    const box = this.container.getBoundingClientRect();
    if (!box.width || !box.height) return;
    bleed(this.container, this.renderer, this.camera);
    this.box = box;
    this.full = (this.container.closest('.app') ?? this.container).getBoundingClientRect();
    if (this.ships.size) this.arrange();
  }

  frame(t) {
    if (t - (this.last ?? -1e9) < FRAME - 4) return;
    this.last = t;
    if (!this.box) return;
    this.controls.update();
    const eye = this.camera.position, v = new THREE.Vector3();
    for (const [id, s] of this.ships) {
      if (!this.still) {
        s.body.position.y = Math.sin(t / 1400 + s.phase) * 0.7;
        s.body.rotation.z = Math.sin(t / 2100 + s.phase) * 0.025;
      }
      if (s.model) s.model.animate({ ramp: 0, gear: 0, vtol: 0, thrust: this.still ? 0.4 : 0.42 + 0.06 * Math.sin(t / 700 + s.phase) });
      const label = this.label(id);
      if (!label) continue;
      // Under the ring, on the side of the camera.
      const { x, z } = s.group.position;
      v.set(eye.x - x, 0, eye.z - z).setLength(s.radius).add(s.group.position).setY(DOWN);
      const at = this.at(v);
      label.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translateX(-50%)`;
      label.style.visibility = at.behind ? 'hidden' : 'visible';
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    for (const id of [...this.ships.keys()]) this.remove(id);
    this.controls.dispose();
    this.scene.environment.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
