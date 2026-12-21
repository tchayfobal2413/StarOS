// Original low-poly Argo MOLE, modelled by hand from public reference views (above, below, front,
// port, rear and isometric renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 45 × 25 × 15 m.
// Named nodes for the app:
// - "Ramp": the lifting arms of the octagonal belly elevator behind the ore pods, hinged at their aft
//   end (turning +X lowers them); "RampPlatform", at their front end, turns the other way by the same
//   angle, so the platform stays level all the way down.
// - "Gear_*": landing legs, folded = as stored; turning +90° about X deploys them. The rear legs are
//   carried by the lower nacelles.
// - "Nacelle*" (the four main engines, in an X in flight) turn 60° about Z to lie flat for landing, and
//   "EnginePod*" (the four side engines) turn −90° about X to stand upright.
// - "MiningArm*" / "MiningHead*": the three mining lasers (belly, port, starboard).
// Materials named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

export function buildMole(THREE) {
  const panels = panelTexture(THREE);
  // One 4 m tile; UVs are stored in centimetres (see mergeByMaterial).
  panels.repeat.set(1 / 400, 1 / 400);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    orange: mat('Hull', 0xc4480a, { map: panels, metalness: 0.15, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    grey: mat('Grey', 0x55585c, { map: panels, metalness: 0.5, roughness: 0.5 }),
    dark: mat('Dark', 0x303337, { map: panels, metalness: 0.5, roughness: 0.55 }),
    black: mat('Black', 0x121416, { metalness: 0.5, roughness: 0.7 }),
    steel: mat('Steel', 0x9a9da1, { map: panels, metalness: 0.75, roughness: 0.38 }),
    pod: mat('OrePod', 0x24272f, { map: panels, metalness: 0.4, roughness: 0.6 }),
    white: mat('White', 0xd4d5d3, { metalness: 0.2, roughness: 0.55 }),
    yellow: mat('Yellow', 0xe0a820, { metalness: 0.2, roughness: 0.55 }),
    lamp: mat('Lamp', 0xb8bec4, { emissive: 0xbfd4e8, emissiveIntensity: 0.3, metalness: 0.1, roughness: 0.3 }),
    laser: mat('LaserLens', 0xffa040, { emissive: 0xff7a18, emissiveIntensity: 1.1 }),
    glass: mat('Glass', 0x0b1620, { metalness: 0.6, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x07151f }),
    glow: mat('EngineGlow', 0x3f7fe0, { emissive: 0x1f6cf0, emissiveIntensity: 1.1 }),
    gear: mat('Gear', 0x4a4d52, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'ArgoMOLE';
  const { mesh, both, side, loft, box, cylinder, prism, coffin, bar } = shipKit(THREE, root);
  const RAD = Math.PI / 180;
  const group = (name, x, y, z, parent = root) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  // MARK: Helpers of this ship.
  /** A solid through closed loops of [x, y, z] points (same count, may be concave), faces outward; caps = false when its ends are hidden. */
  const skin = (rings, material, parent, caps = true) => {
    const tris = [];
    const n = rings[0].length;
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let j = 0; j < n; j++) {
        const a = rings[i][j], b = rings[i][(j + 1) % n], c = rings[i + 1][(j + 1) % n], d = rings[i + 1][j];
        tris.push([a, b, c], [a, c, d]);
      }
    }
    const area = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    for (const [ring, flip] of caps ? [[rings[0], true], [rings.at(-1), false]] : []) {
      // Flatten the loop on the plane it spans best.
      const spread = [0, 1, 2].map((k) => Math.max(...ring.map((p) => p[k])) - Math.min(...ring.map((p) => p[k])));
      const drop = spread.indexOf(Math.min(...spread));
      const [u, v] = [0, 1, 2].filter((k) => k !== drop);
      const flat = ring.map((p) => new THREE.Vector2(p[u], p[v]));
      const sign = Math.sign(THREE.ShapeUtils.area(flat));
      for (const f of THREE.ShapeUtils.triangulateShape(flat, [])) {
        const along = Math.sign(area(...f.map((k) => flat[k]))) === sign;
        const t = f.map((k) => ring[k]);
        tris.push(along === flip ? [t[0], t[2], t[1]] : t);
      }
    }
    const volume = tris.reduce((sum, [a, b, c]) => sum
      + a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]), 0);
    return facets(volume < 0 ? tris.map(([a, b, c]) => [a, c, b]) : tris, material, parent);
  };
  /** Flat triangles [[x, y, z] × 3], with box-mapped UVs in metres. */
  const facets = (tris, material, parent) => {
    const pos = [], uv = [];
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    for (const [a, b, c] of tris) {
      e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      e1.cross(e2);
      if (e1.lengthSq() < 1e-10) continue;
      const [nx, ny, nz] = [Math.abs(e1.x), Math.abs(e1.y), Math.abs(e1.z)];
      for (const p of [a, b, c]) {
        pos.push(...p);
        uv.push(...(ny > nx && ny > nz ? [p[0], p[2]] : nx > nz ? [p[2], p[1]] : [p[0], p[1]]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return mesh(g, material, null, parent);
  };
  /** A flat rectangle (slat, vent, marking) laid just over a surface; w × h in the plane facing sign·axis. */
  const tile = (axis, sign, w, h, x, y, z, material, parent) => {
    const m = mesh(new THREE.PlaneGeometry(w, h), material, null, parent);
    if (axis === 'x') m.rotation.y = (sign * Math.PI) / 2;
    if (axis === 'y') m.rotation.x = (-sign * Math.PI) / 2;
    if (axis === 'z' && sign < 0) m.rotation.y = Math.PI;
    m.position.set(x, y, z);
    return m;
  };
  /** Roof sections, nose first: [z, half width of the flat top, half width at the edge, top, edge top, bottom]. */
  const roof = (stations, material) => skin(stations.map(([z, w1, w2, yt, ye, yb]) =>
    [[w2, yb, z], [w2, ye, z], [w1, yt, z], [-w1, yt, z], [-w2, ye, z], [-w2, yb, z]]), material);
  /** Cab levels, top first: [y, front z, front half width, back z, back half width]. */
  const cab = (levels, material) => skin(levels.map(([y, zf, wf, zb, wb]) =>
    [[wf, y, zf], [-wf, y, zf], [-wb, y, zb], [wb, y, zb]]), material);
  /** A slab seen from the side: polygon of [z, y] points between two x. */
  const slab = (points, x0, x1, material, parent) =>
    skin([x0, x1].map((x) => points.map(([z, y]) => [x, y, z])), material, parent);
  /**
   * A shield plate bent like a C, open toward the middle of the ship. Stations along z:
   * [z, depth of the top lip, depth of the bottom lip]; outer face at x = 0 (out: moved outward by that much), half height h, plate thickness t.
   */
  const shield = (s, stations, h, chamfer, t, material, parent, out = 0) => skin(stations.map(([z, a, b]) => {
    const [cx, cy] = chamfer;
    const outer = [[-a, h], [-cx, h], [0, h - cy], [0, -h + cy], [-cx, -h], [-b, -h]];
    const inner = [[-b, -h + t], [-cx - t * 0.4, -h + t], [-t, -h + cy + t * 0.4], [-t, h - cy - t * 0.4], [-cx - t * 0.4, h - t], [-a, h - t]];
    return [...outer, ...inner].map(([x, y]) => [(x + out) * s, y, z]);
  }), material, parent);
  const pipe = (points, r, material, parent, segments = 6) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const a = new THREE.Vector3(...points[i]), b = new THREE.Vector3(...points[i + 1]);
      const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b) + r * 0.6, segments, 1, true), material, null, parent);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    }
  };
  /** A capsule-shaped engine mouth facing dir (±z): steel rim, black throat, slats; lit when it is an exhaust. */
  const mouth = (w, h, x, y, z, dir, lit, parent) => {
    const wide = w > h, r = Math.min(w, h) / 2, l = Math.abs(w - h) / 2;
    // Each layer is a capsule-shaped lid with its rim, open at the back where nothing shows.
    const layer = (inset, depth, material) => {
      const q = r - inset, n = 4;
      const loop = Array.from({ length: 2 * n + 2 }, (_, i) => {
        const end = i <= n ? 1 : -1;
        const a = ((i <= n ? i : i - 1) / n) * Math.PI - (wide ? Math.PI / 2 : 0);
        return [q * Math.cos(a) + (wide ? l * end : 0), q * Math.sin(a) + (wide ? 0 : l * end)];
      });
      const at = ([px, py], d) => [x + px, y + py, z + d * dir];
      const faces = loop.flatMap((p, i) => {
        const o = loop[(i + 1) % loop.length];
        return [[at(p, 0), at(o, 0), at(o, depth)], [at(p, 0), at(o, depth), at(p, depth)]];
      });
      for (let i = 1; i + 1 < loop.length; i++) faces.push([at(loop[0], depth), at(loop[i], depth), at(loop[i + 1], depth)]);
      facets(dir < 0 ? faces.map(([a, b, c]) => [a, c, b]) : faces, material, parent);
    };
    layer(0, 0.16, M.steel);
    layer(r * 0.28, 0.2, M.black);
    layer(r * 0.5, 0.24, lit ? M.glow : M.gear);
    const count = 5;
    for (let i = 0; i < count; i++) {
      const at = ((i + 0.5) / count - 0.5) * 2 * (l + r * 0.4);
      tile('z', dir, wide ? 0.06 : r * 1.05, wide ? r * 1.05 : 0.06, x + (wide ? at : 0), y + (wide ? 0 : at), z + 0.27 * dir, M.black, parent);
    }
  };
  /** Floodlights: `rows` lamps in a black housing facing forward. */
  const flood = (w, h, x, y, z, rows, parent) => {
    box(w, h, 0.5, x, y, z, M.black, null, parent);
    for (let i = 0; i < rows; i++) {
      mesh(new THREE.CircleGeometry(w * 0.3, 8), M.lamp, null, parent).position.set(x, y + ((i + 0.5) / rows - 0.5) * h * 0.92, z + 0.27);
    }
  };

  // MARK: Roof: the long orange shell, wide at mid-length, with a second layer on top.
  roof([
    [21.9, 2.05, 2.4, 3.45, 3.1, 2.7],
    [17.2, 2.5, 3.4, 3.6, 3.1, 2.55],
    [15.9, 2.6, 4.55, 3.65, 2.85, 2.1],
    [5.0, 3.9, 6.7, 3.85, 2.55, 1.55],
    [3.4, 4.0, 6.7, 3.85, 2.55, 1.55],
    [-0.4, 4.0, 5.05, 3.75, 3.0, 2.1],
    [-7.6, 4.0, 5.0, 3.7, 3.0, 2.2],
    [-8.4, 3.8, 4.3, 3.65, 3.1, 2.4],
    [-15.3, 3.8, 4.2, 3.6, 3.1, 2.5],
  ], M.orange);
  roof([
    [16.6, 1.5, 1.95, 3.8, 3.6, 3.3],
    [7.2, 3.2, 3.9, 4.5, 4.15, 3.4],
    [4.4, 3.4, 4.05, 4.5, 4.15, 3.4],
    [3.3, 2.7, 3.1, 4.45, 4.15, 3.4],
  ], M.orange);
  // Dark lip and roof rack over the cockpit.
  box(4.9, 0.22, 0.35, 0, 3.35, 21.95, M.black);
  box(5.6, 0.12, 0.4, 0, 3.7, 19.0, M.dark);
  both((s) => {
    bar([2.42 * s, 2.98, 21.8], [3.45 * s, 3.0, 17.2], 0.14, M.white);
    box(1.1, 0.5, 0.75, 1.75 * s, 3.95, 19.4, M.black);
    both((t) => mesh(new THREE.CircleGeometry(0.17, 8), M.lamp).position.set((1.75 + 0.27 * t) * s, 3.97, 19.79));
    box(0.7, 0.1, 1.9, 1.75 * s, 3.7, 18.2, M.dark);
    box(0.12, 0.12, 2.6, 1.0 * s, 3.62, 20.5, M.black);
    // Black band where the cockpit roof meets the hull.
    bar([3.45 * s, 3.15, 17.15], [4.6 * s, 2.9, 15.85], 0.3, M.dark);
    // VTOL slots in the roof, fore and aft.
    for (const [x, y, z, l] of [[4.05, 3.3, 14.6, 1.7], [4.05, 3.35, -13.7, 1.5]]) {
      const g = group(`RoofSlot${side(s)}${z > 0 ? 'F' : 'B'}`, x * s, y, z);
      g.rotation.set(-Math.PI / 2, 0, 0);
      g.rotation.order = 'ZXY';
      g.rotation.z = -0.36 * s;
      box(0.95, l + 0.2, 0.1, 0, 0, -0.02, M.dark, null, g);
      mouth(0.55, l - 0.3, 0, 0, 0, 1, true, g);
    }
    // Vents and markings on the shell.
    for (let i = 0; i < 5; i++) box(0.62, 0.06, 0.12, 2.9 * s, 3.79, 13.5 - i * 0.26, M.black);
    for (let i = 0; i < 5; i++) tile('y', 1, 0.75, 0.14, 2.7 * s, 4.53, 6.0 - i * 0.28, M.black);
    box(0.06, 0.35, 2.6, 5.35 * s, 2.35, 13.2, M.steel).rotation.y = 0.19 * s;
    for (let i = 0; i < 2; i++) box(0.12, 0.75, 0.6, 6.62 * s, 2.0, 4.7 - i * 1.0, M.black);
  });
  // Dark frame pointing at the nose, and the sensor dome with its light and crossbar.
  roof([[14.8, 0.95, 1.05, 4.07, 4.0, 3.7], [9.0, 1.55, 1.75, 4.52, 4.45, 3.9], [5.6, 2.0, 2.2, 4.66, 4.55, 4.0], [3.2, 2.5, 2.65, 4.66, 4.5, 4.0]], M.dark);
  roof([[12.6, 0.3, 0.35, 4.3, 4.27, 4.0], [9.8, 0.95, 1.0, 4.54, 4.5, 4.2]], M.orange);
  cylinder(1.95, 0.5, 0, 4.62, 7.6, M.grey, 'y', null, root, 20);
  cylinder(1.6, 0.16, 0, 4.92, 7.6, M.black, 'y', null, root, 20);
  cylinder(1.35, 0.2, 0, 4.96, 7.6, M.gear, 'y', null, root, 20);
  mesh(new THREE.SphereGeometry(0.3, 10, 6), M.navWhite).position.set(0, 5.02, 8.55);
  box(5.4, 0.22, 1.15, 0, 5.12, 7.2, M.dark);
  both((s) => box(0.5, 0.75, 1.15, 2.65 * s, 4.75, 7.2, M.dark));
  for (let i = 0; i < 7; i++) box(0.12, 0.08, 1.9, -0.9 + i * 0.3, 4.7, 4.4, M.steel);

  // MARK: Dorsal spine: dark, rising toward the stern between two rails.
  roof([
    [3.4, 2.4, 2.6, 4.35, 4.2, 3.4],
    [-0.8, 2.4, 2.65, 4.35, 4.2, 3.4],
    [-5.4, 2.4, 2.7, 5.25, 5.05, 3.4],
    [-18.3, 2.4, 2.7, 5.25, 5.05, 3.4],
    [-18.7, 2.3, 2.6, 4.9, 4.8, 3.4],
  ], M.dark);
  both((s) => {
    skin([[-0.6, 4.3], [-5.4, 5.25], [-7.8, 5.3], [-9.0, 5.55], [-18.2, 5.55], [-19.1, 5.1]].map(([z, y]) =>
      [[1.75 * s, y - 0.6, z], [2.75 * s, y - 0.75, z], [2.75 * s, y + 0.02, z], [2.55 * s, y + 0.2, z], [1.95 * s, y + 0.2, z], [1.75 * s, y, z]]), M.grey);
    box(0.3, 0.1, 1.5, 2.25 * s, 5.76, -11.5, M.black);
    box(0.3, 0.1, 1.5, 2.25 * s, 5.76, -15.0, M.black);
    mesh(new THREE.SphereGeometry(0.1, 8, 6), M.navRed).position.set(2.25 * s, 5.8, -17.4);
    for (const z of [2.0, 0.4]) box(1.3, 0.06, 1.0, 1.2 * s, 4.37, z, M.grey);
    // Pipes along both sides of the spine.
    pipe([[3.35 * s, 4.0, 3.6], [3.35 * s, 4.0, 0.9], [4.1 * s, 4.0, -0.2], [4.1 * s, 4.0, -4.4], [3.4 * s, 4.0, -5.4], [3.4 * s, 4.0, -13.0]], 0.17, M.steel);
    pipe([[3.7 * s, 3.9, 3.0], [3.75 * s, 3.9, 0.8], [4.55 * s, 3.65, -0.8], [4.55 * s, 3.65, -5.4], [3.85 * s, 3.85, -6.6], [3.85 * s, 3.85, -11.6]], 0.1, M.gear);
    for (const z of [2.2, -2.4, -7.0, -9.8]) box(0.5, 0.4, 0.45, (z === -2.4 ? 4.1 : 3.4) * s, 3.98, z, M.dark);
  });
  for (let i = 0; i < 9; i++) bar([-1.0 + i * 0.25, 4.47, -1.2], [-1.0 + i * 0.25, 5.27, -5.3], 0.12, M.steel);
  box(2.9, 0.08, 2.0, 0, 5.28, -9.8, M.grey);
  box(2.9, 0.08, 1.6, 0, 5.28, -12.6, M.black);
  box(2.9, 0.08, 2.4, 0, 5.28, -15.6, M.grey);

  // MARK: Cockpit: wide wraparound window under the roof, orange sill, tubular bumper.
  cab([[2.72, 21.35, 2.2, 16.8, 3.3], [0.35, 20.55, 1.9, 16.8, 2.9]], M.glass);
  cab([[0.45, 20.72, 2.02, 16.7, 3.05], [0.0, 20.62, 1.98, 16.7, 2.95], [-0.15, 20.4, 1.85, 16.7, 2.8]], M.orange);
  both((s) => {
    bar([2.2 * s, 2.72, 21.33], [1.92 * s, 0.4, 20.57], 0.16, M.black);
    bar([3.1 * s, 2.7, 17.6], [2.72 * s, 0.4, 17.6], 0.5, M.dark);
    // Bumper.
    pipe([[0.75 * s, -0.4, 21.05], [2.05 * s, -0.4, 21.05], [2.2 * s, -0.75, 20.6], [2.75 * s, -0.75, 17.0]], 0.09, M.steel);
    bar([1.2 * s, -0.4, 21.0], [1.2 * s, -0.5, 19.9], 0.12, M.black);
    flood(0.75, 0.4, 1.45 * s, -0.72, 20.2, 1);
    box(0.3, 0.14, 1.1, 0.55 * s, -0.62, 19.75, M.steel).rotation.x = 0.6;
  });
  pipe([[-0.75, -0.4, 21.05], [0.75, -0.4, 21.05]], 0.1, M.orange);
  box(3.6, 0.16, 0.12, 0, 2.93, 21.94, M.steel);
  // Chin under the cockpit.
  cab([[-0.15, 20.35, 1.8, 15.5, 2.7], [-0.6, 19.9, 1.75, 15.5, 2.6], [-1.75, 17.9, 1.5, 15.5, 1.9]], M.dark);

  // MARK: Core: crew deck under the roof, its flanks, and the lower front structure.
  loft([
    { z: 17.0, w: 3.3, top: 2.8, bottom: -0.4, a: 0.9, b: 0.85, c: 0.1, d: 0.2 },
    { z: 15.6, w: 4.0, top: 2.8, bottom: -0.7, a: 0.9, b: 0.85, c: 0.1, d: 0.2 },
    { z: 7.0, w: 4.6, top: 2.8, bottom: -0.9, a: 0.9, b: 0.85, c: 0.1, d: 0.2 },
    { z: -1.0, w: 4.6, top: 2.8, bottom: -0.9, a: 0.9, b: 0.85, c: 0.1, d: 0.2 },
    { z: -9.6, w: 4.0, top: 2.8, bottom: -0.9, a: 0.9, b: 0.85, c: 0.1, d: 0.2 },
  ], M.dark);
  // Wide underside at mid-length.
  loft([
    { z: 8.4, w: 4.4, top: 1.7, bottom: -0.6, a: 0.95, b: 0.8, c: 0.1, d: 0.5 },
    { z: 5.6, w: 6.2, top: 1.7, bottom: -1.0, a: 0.95, b: 0.75, c: 0.1, d: 0.5 },
    { z: 3.2, w: 6.2, top: 1.7, bottom: -1.0, a: 0.95, b: 0.75, c: 0.1, d: 0.5 },
    { z: -0.8, w: 5.0, top: 1.7, bottom: -0.95, a: 0.95, b: 0.75, c: 0.1, d: 0.5 },
  ], M.grey);
  loft([
    { z: 17.4, w: 1.5, top: -1.0, bottom: -3.7, a: 0.95, b: 0.95, c: 0.1, d: 0.1 },
    { z: 15.6, w: 2.2, top: -0.4, bottom: -4.1, a: 0.95, b: 0.95, c: 0.1, d: 0.1 },
    { z: 6.4, w: 2.4, top: -0.4, bottom: -4.1, a: 0.95, b: 0.95, c: 0.1, d: 0.1 },
  ], M.grey);
  box(2.2, 1.3, 0.3, 0, -3.0, 17.45, M.dark);
  both((s) => {
    flood(0.36, 0.7, 0.85 * s, -2.75, 17.6, 2);
    box(0.4, 0.18, 0.06, 0.85 * s, -3.4, 17.62, M.yellow);
    // Side intakes in their orange surrounds.
    const g = group(`Intake${side(s)}`, 2.45 * s, -2.55, 0);
    prism(coffin(1.45, 3.1), 15.4, 17.5, M.orange, null, 0.08, g);
    prism(coffin(1.2, 2.8), 17.4, 17.62, M.black, null, 0.04, g);
    mouth(0.9, 2.3, 0, 0, 17.6, 1, false, g);
    // Floodlights beside the cockpit and beside the intakes.
    flood(0.62, 0.62, 3.85 * s, 2.3, 17.15, 1);
    flood(0.62, 1.1, 3.5 * s, 1.35, 17.0, 2);
    flood(0.62, 1.1, 4.25 * s, 1.35, 16.4, 2);
    flood(0.55, 0.35, 3.5 * s, 0.5, 17.0, 1);
    flood(0.55, 0.35, 4.25 * s, 0.5, 16.4, 1);
    flood(0.5, 0.95, 3.45 * s, -2.1, 16.0, 2);
    flood(0.5, 0.95, 4.0 * s, -2.6, 15.6, 2);
    box(1.9, 1.7, 1.5, 3.5 * s, -2.3, 14.8, M.dark);
    // Nose guns.
    cylinder(0.12, 2.0, 4.95 * s, 1.55, 16.3, M.black, 'z', null, root, 6);
    box(0.4, 0.45, 1.1, 4.9 * s, 1.55, 15.0, M.gear);
    // Flank details: ledge, panels, capsule tanks.
    box(0.3, 1.0, 5.4, 4.5 * s, 0.7, 12.0, M.grey);
    box(0.12, 0.35, 2.6, 4.69 * s, 0.75, 12.2, M.white);
    for (const y of [0.85, -0.5]) {
      const g2 = group(`Tank${side(s)}${y > 0 ? 'T' : 'B'}`, 5.0 * s, y, 7.8);
      cylinder(0.45, 2.6, 0, 0, 0, M.steel, 'z', null, g2, 10);
      box(0.2, 0.3, 2.0, 0.42 * s, 0, 0, M.white, null, g2);
    }
    // Truss under the roof, behind the widest point.
    for (let i = 0; i < 4; i++) {
      const z = 0.4 - i * 1.0;
      bar([4.95 * s, 1.9, z], [4.95 * s, 0.3, z - 0.5], 0.13, M.steel);
      bar([4.95 * s, 0.3, z - 0.5], [4.95 * s, 1.9, z - 1.0], 0.13, M.steel);
    }
    // Orange strakes running back to the ore pods.
    slab([[16.4, -4.0], [16.4, -4.6], [15.7, -5.0], [9.3, -5.0], [6.3, -2.4], [6.3, -1.3], [9.6, -4.1]], 2.42 * s, 2.85 * s, M.orange);
    // Belly VTOL slots at the front.
    const v = group(`BellySlot${side(s)}F`, 3.8 * s, -0.95, 13.2);
    v.rotation.x = Math.PI / 2;
    box(1.1, 2.6, 0.5, 0, 0, -0.25, M.grey, null, v);
    mouth(0.6, 1.6, 0, 0, 0, 1, true, v);
    for (let i = 0; i < 5; i++) box(1.0, 0.1, 0.16, 5.4 * s, -1.02, 6.6 - i * 0.9, M.steel);
  });

  // MARK: Belly mining cab, under the nose, and the body behind it.
  cab([[-4.45, 18.75, 1.5, 15.6, 1.62], [-5.2, 18.75, 1.5, 15.6, 1.6], [-7.0, 17.75, 1.1, 15.6, 1.3]], M.glass);
  cab([[-4.25, 18.8, 1.55, 14.2, 1.75], [-4.5, 18.85, 1.56, 14.2, 1.75]], M.orange);
  cab([[-6.98, 17.8, 1.14, 14.2, 1.5], [-7.22, 17.6, 1.05, 14.2, 1.45]], M.orange);
  cab([[-4.45, 16.1, 1.68, 14.2, 1.72], [-7.0, 15.8, 1.42, 14.2, 1.5]], M.orange);
  both((s) => {
    pipe([[1.5 * s, -4.45, 18.78], [1.5 * s, -5.2, 18.78], [1.1 * s, -7.0, 17.78]], 0.11, M.orange, root, 6);
    flood(0.55, 1.0, 2.05 * s, -6.1, 15.2, 2);
    box(0.4, 0.4, 0.8, 1.75 * s, -6.1, 14.9, M.dark);
  });
  loft([
    { z: 14.3, w: 1.75, top: -3.9, bottom: -7.2, a: 0.95, b: 0.8, c: 0.05, d: 0.15 },
    { z: 9.0, w: 1.85, top: -3.9, bottom: -7.2, a: 0.95, b: 0.8, c: 0.05, d: 0.15 },
    { z: 6.3, w: 1.85, top: -3.9, bottom: -7.2, a: 0.95, b: 0.8, c: 0.05, d: 0.15 },
  ], M.grey);
  box(2.3, 0.16, 4.8, 0, -7.24, 12.2, M.dark);
  both((s) => {
    box(0.95, 0.16, 3.3, 0.6 * s, -7.24, 8.05, M.dark);
    box(0.25, 0.04, 0.35, 0.95 * s, -7.33, 6.8, M.yellow);
    box(0.12, 1.7, 3.4, 1.87 * s, -5.9, 12.0, M.steel);
    box(0.14, 1.1, 2.2, 1.92 * s, -5.9, 12.0, M.dark);
    for (const z of [13.9, 10.0, 9.6]) box(0.16, 2.2, 0.16, 1.92 * s, -5.6, z, M.steel);
    slab([[9.0, -6.9], [7.9, -6.9], [6.4, -5.4], [6.4, -4.6], [7.4, -4.6], [9.0, -6.2]], 1.8 * s, 2.02 * s, M.dark);
  });

  // MARK: Mining arms. Built toward +z from their shoulder: housing, elbow, wrist, ring-shaped head.
  const miningArm = (name, x, y, z, reach, parent = root) => {
    const g = group(`MiningArm${name}`, x, y, z, parent);
    const k = reach / 6.4;
    box(0.75, 0.7, 2.2 * k, 0, 0, 1.0 * k, M.orange, null, g);
    box(0.85, 0.3, 1.2 * k, 0, 0.1, 0.8 * k, M.black, null, g);
    both((s) => {
      cylinder(0.55, 0.24, 0.5 * s, 0, 0, M.gear, 'x', null, g, 16);
      cylinder(0.28, 0.28, 0.52 * s, 0, 0, M.steel, 'x', null, g, 12);
      // Hydraulic rams on both sides of the boom.
      cylinder(0.17, 1.7 * k, 0.52 * s, 0.22, 1.7 * k, M.steel, 'z', null, g, 10);
      cylinder(0.09, 1.2 * k, 0.52 * s, 0.22, 3.0 * k, M.white, 'z', null, g, 8);
      bar([0.34 * s, 0.06, 2.0 * k], [0.26 * s, 0.24, 3.8 * k], 0.24, M.white, null, g);
      cylinder(0.36, 0.2, 0.36 * s, 0.24, 3.8 * k, M.gear, 'x', null, g, 14);
      bar([0.24 * s, 0.24, 3.8 * k], [0.18 * s, -0.02, 5.2 * k], 0.2, M.white, null, g);
    });
    for (let i = 0; i < 4; i++) pipe([[-0.18 + i * 0.12, 0.4, 1.8 * k], [-0.18 + i * 0.12, 0.62, 3.2 * k], [-0.18 + i * 0.12, 0.3, 4.9 * k]], 0.045, M.black, g, 5);
    box(0.4, 0.3, 1.5 * k, 0, 0.12, 4.4 * k, M.dark, null, g);
    box(0.62, 0.55, 0.5, 0, 0, 5.25 * k, M.gear, null, g);

    const h = group(`MiningHead${name}`, 0, 0, reach - 0.85, g);
    cylinder(0.3, 0.5, 0, 0, 0.0, M.steel, 'z', null, h, 14);
    cylinder(0.42, 0.28, 0, 0, 0.3, M.dark, 'z', null, h, 16);
    cylinder(0.27, 0.1, 0, 0, 0.48, M.steel, 'z', null, h, 16);
    cylinder(0.15, 0.08, 0, 0, 0.55, M.laser, 'z', null, h, 12);
    mesh(new THREE.TorusGeometry(0.78, 0.07, 5, 18), M.steel, null, h).position.z = 0.62;
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 6 + (i * 2 * Math.PI) / 3;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      bar([0.36 * c, 0.36 * d, 0.3], [0.78 * c, 0.78 * d, 0.62], 0.1, M.yellow, null, h);
      cylinder(0.11, 0.42, 0.88 * c, 0.88 * d, 0.62, M.black, 'z', null, h, 8);
      cylinder(0.07, 0.04, 0.88 * c, 0.88 * d, 0.84, M.lamp, 'z', null, h, 8);
    }
    return g;
  };
  miningArm('Belly', 0, -3.95, 16.1, 6.4);
  both((s) => miningArm(side(s), 7.95 * s, -1.0, -0.6, 6.4));

  // MARK: Side turrets: corridor box, operator cab, and the big orange shield around the arm.
  both((s) => {
    skin([[-1.3, 0.35], [-1.8, 0], [-9.2, 0], [-9.5, 0.3]].map(([z, i]) =>
      [[2.8, -0.5 - i], [6.6 - i, -0.5 - i], [7.0 - i, -1.0 - i], [7.0 - i, -3.9 + i], [6.2 - i, -4.8 + i], [2.8, -4.8 + i]].map(([x, y]) => [x * s, y, z])), M.grey);
    box(3.3, 0.14, 2.2, 4.75 * s, -4.82, -3.3, M.steel);
    for (let i = 0; i < 3; i++) box(3.6, 0.18, 0.55, 4.7 * s, -4.86, -6.2 - i * 0.85, M.dark);
    for (const y of [-1.4, -3.2]) box(1.5, 1.0, 0.3, 5.3 * s, y, -1.4, M.black);
    // Operator cab, open framed, beside the corridor.
    const g = group(`Turret${side(s)}`, 7.9 * s, -2.1, -4.0);
    box(1.0, 2.9, 5.2, -0.1 * s, -0.4, -2.0, M.grey, null, g);
    box(0.9, 1.9, 1.3, 0, -0.95, 1.1, M.glass, null, g);
    for (const y of [0.05, -1.95]) box(1.06, 0.18, 1.5, 0, y, 1.1, M.orange, null, g);
    both((t) => bar([0.48 * t, 0, 1.78], [0.48 * t, -1.9, 1.78], 0.16, M.orange, null, g));
    box(0.95, 0.8, 4.6, 0, 1.2, -1.6, M.steel, null, g);
    cylinder(0.42, 1.4, 0, -0.9, -5.0, M.black, 'z', null, g, 14);
    pipe([[0.35 * s, 0.4, -4.4], [0.45 * s, -1.6, -4.9], [0.2 * s, -2.0, -3.0]], 0.09, M.steel, g);

    const p = group(`TurretShield${side(s)}`, 10.5 * s, -0.75, 0);
    const c = [0.95, 1.0];
    shield(s, [[5.0, 1.05, 1.9], [4.6, 1.05, 1.9], [2.0, 1.15, 1.9], [0.8, 1.95, 1.9], [-5.8, 1.95, 1.9]], 3.45, c, 0.22, M.orange, p);
    shield(s, [[5.35, 1.1, 1.95], [4.95, 1.1, 1.95]], 3.52, c, 0.36, M.dark, p, 0.05);
    shield(s, [[-6.6, 1.95, 1.9], [-8.2, 1.95, 1.9], [-8.7, 1.5, 1.5]], 3.45, c, 0.22, M.orange, p);
    shield(s, [[-5.7, 1.7, 1.7], [-6.7, 1.7, 1.7]], 3.2, c, 0.2, M.black, p, -0.06);
    // Dark trim along the cut of the top lip.
    bar([-1.05 * s, 3.42, 4.9], [-1.15 * s, 3.42, 2.0], 0.2, M.dark, null, p);
    bar([-1.15 * s, 3.42, 2.0], [-1.95 * s, 3.42, 0.8], 0.2, M.dark, null, p);
    for (let i = 0; i < 5; i++) box(0.16, 0.12, 1.0, -0.02 * s, -1.7 + i * 0.85, -6.2, M.steel, null, p);
    // Recessed straps, louvres, warning strip and hull number.
    box(0.08, 1.3, 2.0, 0.0, 1.75, -3.2, M.black, null, p);
    for (const z of [-2.8, -3.6]) {
      box(0.16, 3.6, 0.26, 0.05 * s, 0.1, z, M.steel, null, p);
      box(0.1, 1.2, 0.6, 0.0, -1.25, z, M.dark, null, p);
    }
    for (const [z, y, l] of [[3.3, 0.9, 2.0], [-1.5, 0.9, 1.6], [-4.8, 0.9, 1.3], [1.2, -0.1, 1.1]]) {
      for (let i = 0; i < 5; i++) tile('x', s, l, 0.06, 0.03 * s, y - i * 0.17, z, M.black, p);
    }
    for (let i = 0; i < 6; i++) tile('x', s, 1.0, 0.06, 0.03 * s, 0.9 - i * 0.2, -7.4, M.black, p);
    for (let i = 0; i < 9; i++) tile('x', s, 0.22, 0.13, 0.08 * s, 2.0 - i * 0.5, 5.12, M.white, p);
    box(0.06, 1.3, 2.7, 0.0, -1.45, -0.6, M.dark, null, p);
    const digit = (z, parts) => {
      for (const [y, dz, h, l] of parts) tile('x', s, l, h, 0.06 * s, -1.45 + y, z - dz * s, M.white, p);
    };
    const eight = [[0.42, 0, 0.18, 0.95], [-0.42, 0, 0.18, 0.95], [0, 0.39, 0.7, 0.18], [0, -0.39, 0.7, 0.18]];
    digit(-0.6 + 0.62 * s, eight);
    digit(-0.6 - 0.62 * s, [...eight, [0, 0, 0.16, 0.62]]);
    bar([0.01 * s, -1.75, -0.6 + 0.62 * s + 0.26 * s], [0.01 * s, -1.15, -0.6 + 0.62 * s - 0.26 * s], 0.12, M.white, null, p);
    // Struts that carry the shield.
    box(5.4, 0.8, 2.2, 7.2 * s, 1.5, -3.6, M.steel);
    box(1.6, 0.2, 1.6, 6.0 * s, 1.95, -3.6, M.grey);
    both((t) => box(2.0, 0.35, 0.5, 8.4 * s, 1.95, -3.6 + 0.8 * t, M.dark));
    slab([[-1.0, 1.7], [-2.6, 1.7], [-2.6, 1.2], [-2.0, 1.2]], 4.4 * s, 7.6 * s, M.steel);
    box(2.45, 0.7, 0.7, 9.1 * s, -1.0, -7.7, M.dark);
    for (const z of [-6.4, -7.6]) pipe([[4.4 * s, 1.4, z], [6.0 * s, 1.4, z], [6.6 * s, 0.6, z], [6.6 * s, -0.8, z]], 0.22, M.steel);
    box(1.7, 2.6, 2.6, 5.6 * s, 0.4, -7.2, M.dark);
  });

  // MARK: Ore pods: eight octagonal containers hanging under the hull in two rows.
  box(5.7, 0.7, 12.4, 0, -1.4, 0.0, M.black);
  box(0.5, 3.4, 12.2, 0, -2.6, 0.0, M.black);
  const octagon = (r) => Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  [4.45, 1.45, -1.55, -4.55].forEach((z, i) => both((s) => {
    const g = group(`OrePod${side(s)}${i + 1}`, 1.6 * s, 0, z);
    const drum = (r0, r1, y0, y1, material, caps = false) =>
      skin([[r0, y0], [r1, y1]].map(([r, y]) => octagon(r).map(([x, zz]) => [x, y, zz])), material, g, caps);
    drum(1.38, 1.38, -1.7, -4.5, M.pod);
    drum(1.5, 1.5, -4.5, -4.78, M.steel, true);
    drum(1.32, 1.46, -4.78, -6.5, M.pod);
    drum(1.5, 1.5, -6.5, -6.7, M.gear, true);
    drum(1.46, 1.3, -6.7, -7.0, M.pod, true);
    drum(0.95, 0.9, -7.0, -7.08, M.steel, true);
    drum(0.84, 0.8, -7.08, -7.12, M.pod, true);
    tile('y', -1, 0.24, 0.24, 0.35, -7.14, -0.35, M.yellow, g);
    tile('y', -1, 0.9, 0.16, 0, -7.14, 0.1, M.gear, g);
    tile('x', s, 0.3, 0.3, 1.36 * s, -6.1, -0.35, M.yellow, g);
  }));

  // MARK: Rear body, with the belly elevator well at its front.
  loft([
    { z: -9.3, w: 2.8, top: 4.2, bottom: -4.9, a: 0.9, b: 0.93, c: 0.06, d: 0.03 },
    { z: -17.6, w: 2.8, top: 4.2, bottom: -4.9, a: 0.9, b: 0.93, c: 0.06, d: 0.03 },
    { z: -18.8, w: 2.6, top: 4.2, bottom: -4.6, a: 0.9, b: 0.93, c: 0.06, d: 0.03 },
  ], M.grey);
  box(5.8, 3.4, 3.4, 0, -2.6, -7.7, M.dark); // ceiling and walls of the well, above y = −4.3
  const well = (k) => [[-2.0, 1.45], [2.0, 1.45], [2.7, 0.75], [2.7, -0.75], [2.0, -1.45], [-2.0, -1.45], [-2.7, -0.75], [-2.7, 0.75]].map(([x, z]) => [x * k, z * k]);
  {
    // Frame around the opening: the ring between two octagons, as eight solid segments.
    const outer = [[-2.2, 1.75], [2.2, 1.75], [3.0, 0.95], [3.0, -0.95], [2.2, -1.75], [-2.2, -1.75], [-3.0, -0.95], [-3.0, 0.95]];
    const inner = well(1);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const quad = [outer[i], outer[j], inner[j], inner[i]];
      skin([-4.2, -5.02].map((y) => quad.map(([x, z]) => [x, y, z - 7.8])), M.steel);
    }
    box(4.2, 0.06, 0.5, 0, -4.32, -7.8, M.lamp);
    for (const [x, z] of [[2.75, -6.25], [-2.75, -6.25], [2.75, -9.35], [-2.75, -9.35]]) box(0.5, 0.5, 0.5, x, -4.6, z, M.steel);
  }
  // Elevator: two arms along the belly, hinged aft, carrying the platform.
  {
    const arm = 4.9;
    const pivot = group('Ramp', 0, -4.98, -7.8 - arm);
    both((s) => {
      box(0.3, 0.2, arm - 1.0, 2.2 * s, -0.04, (arm - 1.0) / 2, M.steel, null, pivot);
      bar([2.2 * s, -0.04, arm - 1.1], [2.2 * s, -0.04, arm], 0.2, M.steel, null, pivot);
      cylinder(0.24, 0.5, 2.2 * s, 0, 0, M.gear, 'x', null, pivot, 12);
    });
    const lift = group('RampPlatform', 0, 0, arm, pivot);
    skin([0.12, -0.12].map((y) => well(0.97).map(([x, z]) => [x, y, z])), M.dark, lift);
    skin([-0.12, -0.17].map((y) => well(0.8).map(([x, z]) => [x, y, z])), M.white, lift);
    for (const x of [-1.2, 1.2]) for (const z of [-0.55, 0.55]) box(1.1, 0.04, 0.7, x, -0.18, z, M.grey, null, lift);
    for (const x of [-0.15, 0.15]) box(0.14, 0.05, 0.14, x, -0.18, 0, M.yellow, null, lift);
    // Low guard rail on the deck, hidden in the well when closed.
    both((s) => pipe([[1.7 * s, 0.1, -1.2], [1.7 * s, 0.5, -1.2], [2.4 * s, 0.5, -0.6], [2.4 * s, 0.5, 0.6], [2.4 * s, 0.1, 0.6]], 0.05, M.orange, lift, 6));
  }
  // Belly of the rear body: ribs, rails, aft VTOL slots.
  for (let i = 0; i < 7; i++) box(3.4, 0.14, 0.18, 0, -4.95, -12.4 - i * 0.62, M.steel);
  box(3.0, 0.08, 4.4, 0, -4.92, -14.2, M.black);
  both((s) => {
    box(0.7, 0.3, 1.3, 1.2 * s, -4.9, -17.4, M.dark);
    for (const z of [-13.4, -15.0]) cylinder(0.16, 0.12, 2.2 * s, -4.96, z, M.steel, 'y', null, root, 10);
    const v = group(`BellySlot${side(s)}B`, 2.35 * s, -4.95, -16.9);
    v.rotation.x = Math.PI / 2;
    box(0.95, 1.7, 0.4, 0, 0, -0.18, M.dark, null, v);
    mouth(0.5, 1.2, 0, 0, 0, 1, true, v);
    // Stern: two columns of hatches, cylinders at the corners, grab rails.
    for (const y of [3.0, 0.9]) {
      box(1.75, 1.75, 0.3, 1.45 * s, y, -18.8, M.dark);
      box(1.25, 1.25, 0.1, 1.45 * s, y - 0.05, -18.98, M.grey);
      box(0.6, 0.08, 0.08, 1.45 * s, y, -19.05, M.white);
      tile('z', -1, 0.6, 0.1, 1.45 * s, y - 0.55, -19.05, M.yellow);
    }
    box(0.14, 4.4, 0.3, 0.42 * s, 1.95, -18.85, M.steel);
    for (const y of [-0.9, -3.0]) {
      cylinder(0.5, 0.5, 2.15 * s, y, -18.95, M.gear, 'z', null, root, 12);
      pipe([[2.5 * s, y + 0.1, -19.1], [2.4 * s, y - 0.55 * Math.sign(y + 2), -19.35], [1.5 * s, y - 0.55 * Math.sign(y + 2), -19.35]], 0.06, M.steel);
    }
    box(0.7, 0.9, 0.7, 0.9 * s, -4.3, -18.8, M.dark);
    pipe([[1.4 * s, -1.35, -18.9], [1.1 * s, -1.75, -19.2], [0, -1.75, -19.2]], 0.07, M.steel);
    pipe([[1.4 * s, -2.55, -18.9], [1.1 * s, -2.15, -19.2], [0, -2.15, -19.2]], 0.07, M.steel);
  });
  for (let i = 0; i < 5; i++) box(0.09, 4.3, 0.3, -0.24 + i * 0.12, 1.95, -18.85, M.gear);
  box(5.7, 3.4, 0.6, 0, -1.95, -18.65, M.dark);
  // Grey ceiling that closes the aft roof from below.
  box(8.5, 0.3, 6.8, 0, 2.3, -12.0, M.grey);
  for (const y of [-1.3, -2.6]) box(1.9, 0.42, 0.1, 0, y, -19.0, M.white);
  box(0.8, 0.3, 0.12, 0, 1.95, -19.05, M.yellow);
  mesh(new THREE.SphereGeometry(0.12, 8, 6), M.navWhite).position.set(0, 4.5, -18.76);

  // MARK: Side engines: an engine block with two stacked mouths behind a bent armour plate.
  const enginePod = (name, s, x, y, z, half, h, material) => {
    // The pod turns about the end of its arm.
    const g = group(name, x * s, y, z);
    const c = [0.95, 1.15];
    shield(s, [[half, 1.75, 1.75], [half * 0.3 + 0.12, 1.75, 1.75]], h + 0.12, c, 0.25, material, g);
    shield(s, [[half * 0.3 - 0.12, 1.65, 1.65], [-half, 1.65, 1.65]], h, c, 0.25, material, g);
    shield(s, [[half * 0.3 + 0.2, 1.4, 1.4], [half * 0.3 - 0.2, 1.4, 1.4]], h - 0.08, c, 0.2, M.black, g, -0.06);
    // Ribbed black band along the outer face.
    box(0.08, 1.25, half * 1.2, 0.0, 0, -half * 0.36, M.black, null, g);
    for (let i = 0; i < 5; i++) tile('x', s, half * 1.2, 0.1, 0.06 * s, -0.48 + i * 0.24, -half * 0.36, M.gear, g);
    for (let i = 0; i < 7; i++) tile('x', s, 0.18, 0.12, 0.03 * s, (i - 3) * 0.42, half - 0.2, M.white, g);
    both((t) => {
      prism(coffin(1.35, h * 0.68).map(([px, py]) => [px - 1.1 * s, py + h * 0.36 * t]), -half + 0.45, half - 0.45, M.black, null, 0.18, g);
      mouth(0.72, h * 0.54, -1.1 * s, h * 0.36 * t, half - 0.45, 1, false, g);
      mouth(0.72, h * 0.54, -1.1 * s, h * 0.36 * t, -half + 0.45, -1, true, g);
      // Bare metal lips fore and aft.
      slab([[(half - 0.1) * t, -h + 0.9], [(half - 0.1) * t, h - 0.9], [(half + 0.3) * t, h - 1.5], [(half + 0.3) * t, -h + 1.5]], -0.12 * s, -0.3 * s, M.steel, g);
      box(0.06, 0.22, 0.4, 0.02 * s, (h - 1.35) * t, half * 0.1, M.yellow, null, g);
    });
    box(0.45, h * 1.2, half * 1.15, -1.95 * s, 0, 0, M.grey, null, g);
    cylinder(0.75, 0.6, -2.35 * s, 0, 0, M.gear, 'x', null, g, 14);
    pipe([[-2.3 * s, 0, 0], [-3.1 * s, 0, 0]], 0.45, M.steel, g, 12);
    return g;
  };
  both((s) => {
    enginePod(`EnginePod${side(s)}F`, s, 7.7, -1.65, 12.0, 3.4, 2.9, M.orange);
    const rear = enginePod(`EnginePod${side(s)}B`, s, 12.45, 0.4, -15.6, 4.3, 3.2, M.dark);
    mesh(new THREE.SphereGeometry(0.14, 8, 6), s > 0 ? M.navRed : M.navGreen, null, rear).position.set(0.04 * s, 1.6, -3.9);
    // Front pod axle.
    pipe([[2.6 * s, -1.65, 12.0], [5.2 * s, -1.65, 12.0]], 0.55, M.steel, root, 14);
    // Rear arm: a tapered beam, then the fork that holds the pod.
    skin([[2.5, 1.0, 1.5], [6.6, 0.85, 1.3], [7.6, 0.6, 1.0]].map(([x, hy, hz]) =>
      [[-hy * 0.6, -hz], [-hy, -hz * 0.7], [-hy, hz * 0.7], [-hy * 0.6, hz], [hy * 0.6, hz], [hy, hz * 0.7], [hy, -hz * 0.7], [hy * 0.6, -hz]].map(([y, z]) => [x * s, 0.4 + y, z - 15.6])), M.grey);
    tile('z', -1, 1.2, 0.4, 5.0 * s, 0.4, -17.09, M.yellow);
    both((t) => pipe([[7.2 * s, 0.4 + 0.45 * t, -15.6], [9.4 * s, 0.4 + 0.45 * t, -15.6]], 0.2, M.steel, root, 8));
    box(0.9, 1.5, 1.6, 9.2 * s, 0.4, -15.6, M.dark);
  });

  // MARK: Main engines: four flat nacelles in an X, built lying flat (their landed attitude).
  for (const t of [1, -1]) both((s) => {
    const g = group(`Nacelle${t > 0 ? 'Top' : 'Bottom'}${side(s)}`, 6.85 * s, 0.4 + 4.25 * t, 0);
    g.rotation.z = 60 * RAD * s * t;
    const rect = (w, h, c) => [[-w / 2 + c, h / 2], [w / 2 - c, h / 2], [w / 2, h / 2 - c], [w / 2, -h / 2 + c], [w / 2 - c, -h / 2], [-w / 2 + c, -h / 2], [-w / 2, -h / 2 + c], [-w / 2, h / 2 - c]];
    const tube = (stations, material) => skin(stations.map(([z, w, h, c, y = 0]) => rect(w, h, c).map(([x, yy]) => [x, yy + y, z])), material, g);
    // Dark intake section, narrowing into the orange cowl.
    tube([[-10.0, 3.9, 1.9, 0.4], [-10.4, 4.3, 2.3, 0.45], [-12.9, 4.3, 2.3, 0.45], [-14.8, 3.9, 2.0, 0.4]], M.dark);
    tube([[-9.8, 3.2, 1.2, 0.3], [-10.1, 3.2, 1.2, 0.3]], M.black);
    for (let i = 0; i < 4; i++) tile('z', 1, 2.8, 0.09, 0, -0.36 + i * 0.24, -9.78, M.gear, g);
    tube([[-13.9, 3.6, 2.35, 0.3], [-14.9, 4.5, 2.55, 0.16], [-21.0, 4.5, 2.55, 0.16], [-21.5, 4.3, 2.4, 0.16]], M.orange);
    tube([[-20.2, 4.7, 2.75, 0.2], [-21.3, 4.7, 2.75, 0.2]], M.orange);
    tube([[-21.3, 4.3, 2.3, 0.5], [-21.9, 4.1, 2.1, 0.5]], M.dark);
    tube([[-21.8, 3.5, 1.45, 0.4], [-22.1, 3.4, 1.35, 0.4]], M.black);
    both((k) => mouth(1.45, 0.75, 0.88 * k, 0, -22.08, -1, true, g));
    // Cowl details on both flat faces: raised panel, louvres, side duct, hatch.
    both((k) => {
      box(2.9, 0.16, 3.0, -0.35 * s, 1.3 * k, -16.8, M.orange, null, g);
      for (let i = 0; i < 6; i++) tile('y', k, 1.8, 0.11, -0.35 * s, 1.4 * k, -15.8 - i * 0.24, M.black, g);
      box(1.0, 0.08, 1.0, -0.35 * s, 1.37 * k, -19.3, M.dark, null, g);
      box(0.4, 0.05, 0.4, -0.35 * s, 1.42 * k, -19.3, M.yellow, null, g);
      box(3.0, 0.14, 1.4, 0, 1.18 * k, -11.7, M.grey, null, g);
      box(0.24, 0.05, 0.24, 1.5 * k, 1.17 * t, -12.6, M.yellow, null, g);
    });
    pipe([[1.75 * s, 1.35 * t, -20.2], [1.75 * s, 1.35 * t, -15.0], [1.55 * s, 1.15 * t, -13.4]], 0.2, M.orange, g, 9);
    slab([[-14.6, -0.35], [-14.6, 0.35], [-20.2, 0.35], [-20.2, -0.35]], 2.2 * s, 2.34 * s, M.dark, g);
    for (let i = 0; i < 5; i++) tile('x', s, 0.1, 0.9, 2.37 * s, 0, -20.4 - i * 0.17, M.white, g);
    // Strut to the hull, on the axis the nacelle turns about.
    bar([2.4 * s, 0.4 + 2.6 * t, -16.4], [6.6 * s, 0.4 + 4.1 * t, -16.4], 0.85, M.gear);
    if (t < 0) {
      // Gear housing under the lower nacelles, with its leg folded inside.
      tube([[-10.6, 3.0, 1.0, 0.3, -1.45], [-11.4, 3.7, 1.5, 0.5, -1.65], [-19.2, 3.7, 1.5, 0.5, -1.65], [-20.4, 2.8, 0.8, 0.3, -1.4]], M.dark);
      box(2.2, 0.08, 6.0, 0, -2.42, -15.2, M.black, null, g);
      for (const x of [-1.25, 1.25]) for (const z of [-12.2, -18.4]) box(0.4, 0.14, 0.7, x, -2.42, z, M.grey, null, g);
    }
  });

  // MARK: Landing gear: two legs in the belly body, one in each lower nacelle, down to one ground level.
  const ground = -9.3;
  const leg = (name, x, y, z, length, size, parent) => {
    const g = group(name, x, y, z, parent);
    g.rotation.x = -Math.PI / 2;
    box(0.62 * size, length * 0.6, 0.55 * size, 0, -length * 0.3, 0, M.gear, null, g);
    pipe([[0, -length * 0.5, 0], [0, -length + 0.3, 0]], 0.2 * size, M.steel, g, 10);
    bar([0, -length * 0.45, 0.3 * size], [0, -length + 0.25, 0.55 * size], 0.14 * size, M.steel, null, g);
    box(0.7 * size, 0.24, 0.9 * size, 0, -length + 0.3, 0, M.gear, null, g);
    box(1.0 * size, 0.18, 1.2 * size, 0, -length + 0.09, 0, M.steel, null, g);
  };
  both((s) => {
    leg(`Gear_${side(s)}F`, 0.75 * s, -6.55, 7.6, -6.55 - ground, 0.95, root);
    const nacelle = root.getObjectByName(`NacelleBottom${side(s)}`);
    leg(`Gear_${side(s)}B`, 0, -1.6, -17.4, nacelle.position.y - 1.6 - ground, 1.25, nacelle);
  });

  // Only the parts worth a name keep their own node; the rest is one mesh per material.
  // Only the parts worth a name keep their own node; the rest is one mesh per material.
  mergeByMaterial(THREE, root, /^(Ramp|Gear_|Nacelle|EnginePod|MiningArm|MiningHead)/);
  // Identical parts share their geometry in the file: the three arms as they are, engines mirrored.
  const share = (from, to, mirror) => {
    const meshes = (name) => root.getObjectByName(name).children.filter((c) => c.isMesh);
    const source = meshes(from);
    meshes(to).forEach((m, i) => {
      m.geometry = source[i].geometry;
      if (mirror) m.scale.x *= -1;
    });
  };
  for (const n of ['R', 'L']) for (const part of ['MiningArm', 'MiningHead']) share(`${part}Belly`, part + n);
  for (const part of ['NacelleTop#', 'NacelleBottom#', 'EnginePod#F', 'EnginePod#B']) share(part.replace('#', 'R'), part.replace('#', 'L'), true);
  return root;
}

/**
 * Merges the meshes of each group that share a material, after folding the groups that `keep` doesn't
 * match into their parent: a lighter file and far fewer draw calls. Vertices are stored as integers
 * (positions in mm, UVs in cm, 8-bit normals; KHR_mesh_quantization, which three.js reads as is).
 */
function mergeByMaterial(THREE, group, keep) {
  group.updateMatrix();
  for (const child of group.children.filter((c) => c.isGroup)) {
    if (keep.test(child.name)) mergeByMaterial(THREE, child, keep);
    else fold(child, group);
  }
  const byMaterial = new Map();
  for (const m of group.children.filter((c) => c.isMesh)) {
    byMaterial.set(m.material, [...(byMaterial.get(m.material) ?? []), m]);
  }
  for (const [material, meshes] of byMaterial) {
    const position = [], normal = [], uv = [], index = [];
    const seen = new Map();
    for (const m of meshes) {
      m.updateMatrix();
      const g = m.geometry.clone().applyMatrix4(m.matrix);
      const { position: p, normal: n, uv: t } = g.attributes;
      const vertex = (i) => {
        const v = [p.getX(i), p.getY(i), p.getZ(i)].map((k) => Math.round(k * 1000));
        const d = [n.getX(i), n.getY(i), n.getZ(i)].map((k) => Math.round(k * 127));
        const w = material.map ? [t.getX(i), t.getY(i)].map((k) => Math.round(k * 100)) : [];
        const key = [...v, ...d, ...w].join();
        if (!seen.has(key)) {
          seen.set(key, position.length / 3);
          position.push(...v);
          normal.push(...d);
          uv.push(...w);
        }
        return seen.get(key);
      };
      const count = g.index?.count ?? p.count;
      for (let i = 0; i < count; i += 3) {
        const tri = [0, 1, 2].map((k) => vertex(g.index ? g.index.getX(i + k) : i + k));
        if (new Set(tri).size === 3) index.push(...tri);
      }
      group.remove(m);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Int16BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Int8BufferAttribute(normal, 3, true));
    if (material.map) g.setAttribute('uv', new THREE.Int16BufferAttribute(uv, 2));
    g.setIndex(index);
    const merged = new THREE.Mesh(g, material);
    merged.scale.setScalar(0.001);
    group.add(merged);
  }
}

/** Moves the meshes of `group` (and of its subgroups) up into `parent`. */
function fold(group, parent) {
  group.updateMatrix();
  for (const child of [...group.children]) {
    child.updateMatrix();
    child.applyMatrix4(group.matrix);
    if (child.isGroup) fold(child, parent);
    else parent.add(child);
  }
  group.removeFromParent();
}
