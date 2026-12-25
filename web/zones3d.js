// The 3D map of a contested zone (zones-data.js): rooms as glass boxes, the way to the chosen tablet lit up.
// One finger turns, two zoom and move. Loaded only when a zone is opened, released when it is left.

import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';

const SCALE = 0.1; // map units to scene units
const COLORS = { access: '#38f2a0', exit: '#38f2a0', lift: '#38f2a0', fuse: '#ffd166', red: '#ff3355', blue: '#3d7bff', gold: '#ffb000', timer: '#ffb000', print: '#3d9bff', tablet: '#ff4fd8', loot: '#dff9ff' };
const DOORS = ['red', 'blue', 'gold', 'timer'];
const HEIGHT = 0.93; // angle of the first view above the floor
const up = new THREE.Vector3(0, 1, 0);
// Where a label may go when its place is taken, in label sizes; the first free one wins.
const SPOTS = [0, 14, 26, 38, 52, 70].flatMap((k) => (k ? [[0, -k], [0, k], [-1.6 * k, 0], [1.6 * k, 0], [-1.4 * k, -k], [1.4 * k, -k], [-1.4 * k, k], [1.4 * k, k]] : [[0, 0]]));

export const MARKS = {
  fuse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 2 5 13.5h5.6L9.5 22 19 9.8h-6z"/></svg>',
  print: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M4 5h16v14H4zM4 10h16M7 15h5"/></svg>',
};

/** Many boxes in one mesh, each with its colour: [centre, size, colour]. `shape` gives the geometry of one. */
function merged(list, shape) {
  const position = [], color = [], c = new THREE.Color();
  for (const [[x, y, z], [w, h, d], tint] of list) {
    const g = shape(w, h, d), p = g.attributes.position;
    c.set(tint);
    for (let i = 0; i < p.count; i++) { position.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); color.push(c.r, c.g, c.b); }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return out;
}
const box = (w, h, d) => { const b = new THREE.BoxGeometry(w, h, d), g = b.toNonIndexed(); b.dispose(); return g; };
const edges = (w, h, d) => { const b = new THREE.BoxGeometry(w, h, d), g = new THREE.EdgesGeometry(b); b.dispose(); return g; };
/** The four walls, without floor or ceiling (the faces of a box go x, x, y, y, z, z). */
function walls(w, h, d) {
  const g = box(w, h, d), p = g.attributes.position.array;
  g.setAttribute('position', new THREE.Float32BufferAttribute([...p.slice(0, 36), ...p.slice(72)], 3));
  return g;
}
/** Lines of tiles on a floor. */
function tiles(w, h, d) {
  const nx = Math.max(1, Math.round(w / 2.2)), nz = Math.max(1, Math.round(d / 2.2)), p = [];
  for (let i = 1; i < nx; i++) p.push(-w / 2 + (w * i) / nx, h, -d / 2, -w / 2 + (w * i) / nx, h, d / 2);
  for (let i = 1; i < nz; i++) p.push(-w / 2, h, -d / 2 + (d * i) / nz, w / 2, h, -d / 2 + (d * i) / nz);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return g;
}

/** Whether a way goes through a room. */
function crosses(route, [x0, y0, x1, y1], lift) {
  for (let i = 1; i < route.length; i++) {
    const [ax, ay, az = 0] = route[i - 1], [bx, by, bz = 0] = route[i];
    for (let k = 0; k <= 60; k++) {
      const t = k / 60, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      if (x > x0 && x < x1 && y > y0 && y < y1 && Math.abs(az + (bz - az) * t - lift) < 1) return true;
    }
  }
  return false;
}

export class ZoneMap {
  /** `onPick(id)`: the label of a tablet was tapped. Throws when the device has no WebGL. */
  constructor(host, onPick) {
    this.host = host; this.onPick = onPick;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.labels = document.createElement('div');
    this.labels.className = 'cz-labels';
    host.append(this.renderer.domElement, this.labels);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 1200);
    const c = (this.controls = new OrbitControls(this.camera, this.renderer.domElement));
    c.enableDamping = true; c.dampingFactor = 0.1; c.rotateSpeed = 0.6; c.zoomSpeed = 0.9; c.maxPolarAngle = 1.4;
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    c.addEventListener('start', () => { this.moved = true; });
    const grid = new THREE.GridHelper(320, 80, '#0d3344', '#0a2230');
    grid.position.y = -4;
    this.scene.add(grid);
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.v = new THREE.Vector3();
    this.watch = new ResizeObserver(() => this.resize());
    this.watch.observe(host);
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  /** `done`: the numbers of the tablets the player has. */
  show(zone, tablet, done) {
    const fresh = zone !== this.zone, key = `${tablet.id}|${done.join()}`;
    if (!fresh && key === this.key) return;
    this.key = key; this.zone = zone; this.route = tablet.route;
    const all = [...zone.rooms, ...zone.high];
    this.middle = [0, 1].map((k) => (Math.min(...all.map((r) => r[k])) + Math.max(...all.map((r) => r[k + 2]))) / 2);
    this.clear();
    this.build(tablet, done);
    if (fresh) this.recenter();
  }

  at(x, y, lift = 0, height = 0) { return new THREE.Vector3((x - this.middle[0]) * SCALE, lift * SCALE + height, (y - this.middle[1]) * SCALE); }

  // MARK: Building

  build(tablet, done) {
    const { zone } = this, group = (this.group = new THREE.Group());
    const floor = [], wall = [], line = [], tile = [];
    for (const [list, lift] of [[zone.rooms, 0], [zone.high, zone.lift]]) {
      for (const room of list) {
        const [x0, y0, x1, y1] = room, w = (x1 - x0) * SCALE - 0.12, d = (y1 - y0) * SCALE - 0.12, area = (x1 - x0) * (y1 - y0);
        const h = area > 12000 ? 5 : area > 3000 ? 3.6 : 2.4, hot = crosses(tablet.route, room, lift);
        const { x, y, z } = this.at((x0 + x1) / 2, (y0 + y1) / 2, lift);
        floor.push([[x, y - 0.15, z], [w, 0.3, d], hot ? '#1f7fa6' : area > 12000 ? '#135070' : '#0e3b55']);
        wall.push([[x, y + h / 2, z], [w, h, d], hot ? '#0b2a35' : '#06161d']);
        line.push([[x, y + h / 2, z], [w, h, d], hot ? '#a8f0ff' : '#266377']);
        tile.push([[x, y, z], [w, 0.02, d], '#1a5a78']);
      }
    }
    const material = (Kind, options) => new Kind({ vertexColors: true, ...options });
    group.add(
      new THREE.Mesh(merged(floor, box), material(THREE.MeshBasicMaterial)),
      new THREE.LineSegments(merged(tile, tiles), material(THREE.LineBasicMaterial)),
      new THREE.LineSegments(merged(line, edges), material(THREE.LineBasicMaterial)),
      new THREE.Mesh(merged(wall, walls), material(THREE.MeshBasicMaterial, { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })),
    );
    for (const way of zone.free) this.way(way, COLORS.access, 0.14, 0.38, 0.4);
    this.way(tablet.route, COLORS.tablet, 0.34, 1, 0.7);
    this.way(tablet.route, COLORS.tablet, 0.85, 0.16, 0.7);
    // A light runs along the way, from the entrance to the tablet.
    this.pulse = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    this.pulse.visible = !this.still;
    group.add(this.pulse);
    const path = tablet.route.map(([x, y, lift]) => this.at(x, y, lift, 0.7));
    this.legs = path.slice(1).map((b, i) => ({ a: path[i], b, length: path[i].distanceTo(b) }));
    this.length = this.legs.reduce((sum, leg) => sum + leg.length, 0);
    this.marks = [];
    for (const point of zone.points) this.mark(point, tablet, done);
    this.marks.sort((a, b) => a.rank - b.rank);
    this.scene.add(group);
  }

  way(points, color, radius, opacity, height) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]].map(([x, y, lift]) => this.at(x, y, lift, height)), length = a.distanceTo(b);
      if (length < 0.01) continue;
      const tube = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), material);
      tube.position.copy(a).lerp(b, 0.5);
      tube.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
      this.group.add(tube);
    }
  }

  mark([kind, x, y, text, across, lift = 0], tablet, done) {
    const color = COLORS[kind], p = this.at(x, y, lift), add = (geometry, options) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, ...options }));
      mesh.position.copy(p); this.group.add(mesh); return mesh;
    };
    const onWay = crosses(tablet.route, [x - 12, y - 12, x + 12, y + 12], lift);
    if (kind === 'tablet') {
      const on = text === tablet.id, got = done.includes(text);
      add(new THREE.BoxGeometry(2, 2.8, 0.3), on ? {} : { transparent: true, opacity: got ? 0.25 : 0.6 }).position.y += 3.4;
      add(new THREE.CylinderGeometry(0.1, 0.1, 3, 8)).position.y += 1;
      const ring = add(new THREE.RingGeometry(1.7, 2.1, 40), { side: THREE.DoubleSide });
      ring.rotation.x = -Math.PI / 2; ring.position.y += 0.12;
      this.label(p.setY(p.y + 7.2), `tablet ${on ? 'on' : ''}`, `${got ? '✓ ' : ''}Tablette ${text}`, on ? 0 : 1, text);
    } else if (DOORS.includes(kind)) {
      add(across ? new THREE.BoxGeometry(0.5, 4, 4.2) : new THREE.BoxGeometry(4.2, 4, 0.5), { transparent: true, opacity: 0.55 }).position.y += 2;
      this.label(p.setY(p.y + 5.2), kind, text, onWay ? 2 : 4);
    } else if (kind === 'fuse' || kind === 'print') {
      this.label(p.setY(p.y + 2.6), kind, MARKS[kind] + (text ?? ''), onWay ? 2 : 5);
    } else {
      add(new THREE.OctahedronGeometry(0.8)).position.y += 1.4;
      this.label(p.setY(p.y + 4), kind, text, kind === 'access' ? 3 : 5);
    }
  }

  label(place, kind, content, rank, tablet) {
    const el = document.createElement(tablet ? 'button' : 'span');
    el.className = `cz-l ${kind}`; el.innerHTML = content; // our own data (zones-data.js)
    if (tablet) el.addEventListener('click', () => this.onPick(tablet));
    const lead = document.createElement('i');
    this.labels.append(lead, el);
    this.marks.push({ el, lead, place, rank, spot: 0, w: el.offsetWidth + 6, h: el.offsetHeight + 4 });
  }

  clear() {
    this.labels.replaceChildren();
    if (!this.group) return;
    this.scene.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.group = null;
  }

  // MARK: View

  resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (!this.moved && this.zone) this.recenter();
    this.seen = null;
  }

  /** The whole zone in view, seen from its usual side. */
  recenter() {
    this.moved = false;
    if (!this.w) return; // resize() comes back here
    const { camera, controls, zone } = this, target = new THREE.Vector3(), azimuth = zone.view, height = HEIGHT;
    const away = new THREE.Vector3(Math.sin(azimuth) * Math.cos(height), Math.sin(height), Math.cos(azimuth) * Math.cos(height));
    const corners = [[zone.rooms, 0], [zone.high, zone.lift]].flatMap(([list, lift]) => list.flatMap(([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => this.at(x, y, lift))));
    for (const [, x, y, , , lift] of zone.points) corners.push(this.at(x, y, lift));
    const fit = { x: 1 - 90 / this.w, y: 1 - 90 / this.h };
    const ray = new THREE.Raycaster(), ground = new THREE.Plane(up, 0);
    controls.enableDamping = false; controls.update(); controls.enableDamping = true; // no leftover spin
    let distance = 60;
    for (; distance < 700; distance += 4) {
      let half = null;
      for (let turn = 0; turn < 3; turn++) {
        camera.position.copy(target).addScaledVector(away, distance);
        camera.lookAt(target); camera.updateMatrixWorld();
        const e = [Infinity, Infinity, -Infinity, -Infinity];
        for (const corner of corners) { const p = this.v.copy(corner).project(camera); e[0] = Math.min(e[0], p.x); e[1] = Math.min(e[1], p.y); e[2] = Math.max(e[2], p.x); e[3] = Math.max(e[3], p.y); }
        half = [(e[2] - e[0]) / 2, (e[3] - e[1]) / 2];
        ray.setFromCamera(new THREE.Vector2((e[0] + e[2]) / 2, (e[1] + e[3]) / 2), camera);
        ray.ray.intersectPlane(ground, target);
      }
      if (half[0] <= fit.x && half[1] <= fit.y) break;
    }
    camera.position.copy(target).addScaledVector(away, distance);
    controls.target.copy(target);
    for (const m of this.marks) m.spot = 0;
    controls.minDistance = distance * 0.2; controls.maxDistance = distance * 1.3;
    controls.update();
  }

  frame(now) {
    if (!this.group || !this.w) return;
    this.controls.update();
    if (this.pulse.visible) {
      let left = ((now / 1000) * 22) % (this.length + 12);
      const leg = this.legs.find((l) => (left <= l.length ? true : ((left -= l.length), false)));
      if (leg) this.pulse.position.copy(leg.a).lerp(leg.b, leg.length ? left / leg.length : 0); else this.pulse.position.copy(this.legs.at(-1).b);
    }
    this.renderer.render(this.scene, this.camera);
    const seen = [...this.camera.position, ...this.camera.quaternion].map((n) => n.toFixed(3)).join() + this.key;
    if (seen !== this.seen) { this.seen = seen; this.lay(); }
  }

  /** Puts the labels side by side; those that matter less give way, or go when there is no room. */
  lay() {
    const placed = [];
    for (const m of this.marks) {
      const p = this.v.copy(m.place).project(this.camera), x0 = ((p.x + 1) / 2) * this.w, y0 = ((1 - p.y) / 2) * this.h;
      const free = (i) => {
        const x = x0 + SPOTS[i][0], y = y0 + SPOTS[i][1];
        return x > m.w / 2 && x < this.w - m.w / 2 && y > m.h / 2 && y < this.h - m.h / 2 && !placed.some((o) => Math.abs(o.x - x) < (o.w + m.w) / 2 && Math.abs(o.y - y) < (o.h + m.h) / 2);
      };
      const inside = p.z < 1 && x0 > 0 && x0 < this.w && y0 > 0 && y0 < this.h;
      // It keeps its last spot while it can, so that labels do not jump as the map turns.
      const spot = !inside ? -1 : m.spot >= 0 && free(m.spot) ? m.spot : SPOTS.findIndex((_, i) => free(i));
      m.spot = spot;
      m.el.style.visibility = spot < 0 ? 'hidden' : '';
      const [dx, dy] = SPOTS[spot] ?? [0, 0], far = Math.hypot(dx, dy);
      m.lead.style.width = far > 20 ? `${far}px` : '0';
      if (spot < 0) continue;
      placed.push({ x: x0 + dx, y: y0 + dy, w: m.w, h: m.h });
      m.el.style.transform = `translate(${x0 + dx}px, ${y0 + dy}px) translate(-50%, -50%)`;
      if (far > 20) m.lead.style.transform = `translate(${x0}px, ${y0}px) rotate(${Math.atan2(dy, dx)}rad)`;
    }
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.watch.disconnect();
    this.clear();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.host.replaceChildren();
  }
}
