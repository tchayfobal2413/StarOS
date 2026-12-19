// Original low-poly RSI Polaris, modelled by hand from public reference views (top, side, front and
// rear line drawings and renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, starboard = +X. About 166 × 82 × 35 m.
// Named nodes for the app: "Ramp" (the belly cargo ramp, hinged at its aft edge: turning +X lowers
// its front end) and "Gear_*" (folded = as stored; turning +90° about X deploys them). Materials
// named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';

export function buildPolaris(THREE) {
  const panels = panelTexture(THREE);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0x50555d, { map: panels, metalness: 0.35, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    plate: mat('Plate', 0x3d4148, { map: panels, metalness: 0.4, roughness: 0.55 }),
    panel: mat('Panel', 0x24272c, { map: panels, metalness: 0.55, roughness: 0.6 }),
    black: mat('Black', 0x141619, { metalness: 0.5, roughness: 0.75 }),
    steel: mat('Steel', 0x9aa0a8, { metalness: 0.9, roughness: 0.35 }),
    blue: mat('Accent', 0x2f6dff, { emissive: 0x1a4cff, emissiveIntensity: 0.6, metalness: 0.2, roughness: 0.4 }),
    glass: mat('Glass', 0x0b1824, { metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x061624 }),
    glow: mat('EngineGlow', 0xa8d8ff, { emissive: 0x4aa8ff, emissiveIntensity: 1.6 }),
    gear: mat('Gear', 0x45484e, { metalness: 0.7, roughness: 0.45 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
    navWhite: mat('NavWhite', 0xffffff, { emissive: 0xfff4e0, emissiveIntensity: 2 }),
  };

  const root = new THREE.Group();
  root.name = 'RSIPolaris';

  const mesh = (geometry, material, name, parent = root) => {
    const m = new THREE.Mesh(geometry, material);
    if (name) m.name = name;
    parent.add(m);
    return m;
  };
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');

  /**
   * A hull section lofted through octagonal rings, nose first: {z, w (half width), top, bottom,
   * a (top flat, fraction of w), b (bottom flat), c (top chamfer, fraction of height), d (bottom)}.
   * Faceted, with box-mapped UVs in metres for the panel texture.
   */
  const loft = (sections, material, name, parent) => {
    const ring = (s) => {
      const h = s.top - s.bottom;
      const a = s.a ?? 0.55, b = s.b ?? 0.6, c = (s.c ?? 0.28) * h, d = (s.d ?? 0.3) * h;
      return [
        [-s.w * a, s.top], [s.w * a, s.top], [s.w, s.top - c], [s.w, s.bottom + d],
        [s.w * b, s.bottom], [-s.w * b, s.bottom], [-s.w, s.bottom + d], [-s.w, s.top - c],
      ].map(([x, y]) => new THREE.Vector3(x + (s.x ?? 0), y, s.z));
    };
    const rings = sections.map(ring);
    const pos = [];
    const uv = [];
    const n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), mid = new THREE.Vector3();
    const tri = (p, q, r, outward) => {
      e1.subVectors(q, p);
      e2.subVectors(r, p);
      n.crossVectors(e1, e2);
      mid.copy(p).add(q).add(r).divideScalar(3);
      if (n.dot(outward(mid)) < 0) [q, r] = [r, q];
      n.crossVectors(e1.subVectors(q, p), e2.subVectors(r, p)).normalize();
      for (const v of [p, q, r]) {
        pos.push(v.x, v.y, v.z);
        if (Math.abs(n.y) > Math.abs(n.x) && Math.abs(n.y) > Math.abs(n.z)) uv.push(v.x, v.z);
        else if (Math.abs(n.x) > Math.abs(n.z)) uv.push(v.z, v.y);
        else uv.push(v.x, v.y);
      }
    };
    const away = (axis) => (m) => new THREE.Vector3(m.x - axis.x, m.y - axis.y, 0);
    for (let i = 0; i + 1 < rings.length; i++) {
      const s0 = sections[i], s1 = sections[i + 1];
      const axis = new THREE.Vector3(((s0.x ?? 0) + (s1.x ?? 0)) / 2, (s0.top + s0.bottom + s1.top + s1.bottom) / 4, 0);
      for (let j = 0; j < 8; j++) {
        const a = rings[i][j], b = rings[i][(j + 1) % 8], c = rings[i + 1][(j + 1) % 8], d = rings[i + 1][j];
        tri(a, b, c, away(axis));
        tri(a, c, d, away(axis));
      }
    }
    for (const [r, dir] of [[rings[0], 1], [rings.at(-1), -1]]) {
      for (let j = 1; j < 7; j++) tri(r[0], r[j], r[j + 1], () => new THREE.Vector3(0, 0, dir));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return mesh(g, material, name, parent);
  };

  /** A plate seen from above: polygon of [x, z] points, from height y0 to y1, chamfered edges. */
  const plate = (points, y0, y1, material, name, bevel = 0.3, parent) => {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const b = Math.min(bevel, (y1 - y0) / 3);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(y1 - y0 - 2 * b, 0.01), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, y0 + b, 0);
    return mesh(g, material, name, parent);
  };
  /** Same, mirrored for the port side: points given for starboard (x > 0). */
  const plates = (points, y0, y1, material, name, bevel) =>
    both((s) => plate(points.map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse'](), y0, y1, material, name && name + side(s), bevel));

  const box = (w, h, l, x, y, z, material, name, parent) => {
    const m = mesh(new THREE.BoxGeometry(w, h, l), material, name, parent);
    m.position.set(x, y, z);
    return m;
  };
  const cylinder = (r, length, x, y, z, material, axis = 'z', name, parent, segments = 16) => {
    const m = mesh(new THREE.CylinderGeometry(r, r, length, segments), material, name, parent);
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z);
    return m;
  };
  /** A section seen from the front: polygon of [x, y] points, extruded along z from z0 to z1. */
  const prism = (points, z0, z1, material, name, bevel = 0.3, parent) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const b = Math.min(bevel, (z1 - z0) / 3);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(z1 - z0 - 2 * b, 0.01), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1,
    });
    g.translate(0, 0, z0 + b);
    return mesh(g, material, name, parent);
  };
  const coffin = (w, h) => [
    [-w * 0.32, h / 2], [w * 0.32, h / 2], [w / 2, h * 0.2], [w / 2, -h * 0.2],
    [w * 0.32, -h / 2], [-w * 0.32, -h / 2], [-w / 2, -h * 0.2], [-w / 2, h * 0.2],
  ];
  /** A straight bar from a to b ([x, y, z]), square section. */
  const bar = (a, b, size, material, name, parent) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const m = mesh(new THREE.BoxGeometry(size, size, from.distanceTo(to)), material, name, parent);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
    return m;
  };

  // MARK: Main hull: a long wedge, octagonal in section, from the nose to the engine block.
  loft([
    { z: 80.5, w: 0.5, top: 1.7, bottom: 0.7 },
    { z: 77.5, w: 2.0, top: 2.8, bottom: -0.3 },
    { z: 72, w: 4.8, top: 4.6, bottom: -1.9 },
    { z: 63, w: 7.6, top: 6.0, bottom: -3.8 },
    { z: 48, w: 10.4, top: 7.2, bottom: -5.8 },
    { z: 28, w: 13.6, top: 8.2, bottom: -8.2, b: 0.55 },
    { z: 8, w: 16.0, top: 8.9, bottom: -9.7, b: 0.5 },
    { z: -22, w: 18.4, top: 9.6, bottom: -10.8, b: 0.5 },
    { z: -52, w: 19.4, top: 10.2, bottom: -11.2, b: 0.5 },
    { z: -74, w: 19.2, top: 10.0, bottom: -10.8, b: 0.5 },
    { z: -82.4, w: 17.4, top: 8.8, bottom: -9.6, b: 0.5 },
  ], M.hull, 'Hull');

  // Dorsal spine from behind the bridge to the raised deck, and the raised deck itself.
  loft([
    { z: 56, w: 2.2, top: 7.6, bottom: 5.8, a: 0.6 },
    { z: 40, w: 5.0, top: 8.6, bottom: 6.6, a: 0.6 },
    { z: 10, w: 7.4, top: 9.9, bottom: 7.8, a: 0.6 },
    { z: -2, w: 8.2, top: 10.4, bottom: 8.2, a: 0.6 },
  ], M.plate, 'Spine');
  loft([
    { z: -2, w: 7.0, top: 10.6, bottom: 8.2, a: 0.7 },
    { z: -10, w: 14.4, top: 11.4, bottom: 8.6, a: 0.8, c: 0.2 },
    { z: -44, w: 15.6, top: 12.8, bottom: 9.0, a: 0.8, c: 0.2 },
    { z: -56, w: 10.0, top: 12.6, bottom: 9.0, a: 0.7 },
    { z: -62, w: 6.0, top: 12.0, bottom: 9.0, a: 0.6 },
  ], M.hull, 'UpperDeck');
  // Hatches on the deck.
  both((s) => {
    plate([[3, -12], [10, -14], [10, -26], [3, -26]].map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse'](), 11.7, 12.1, M.plate, null, 0.1);
    plate([[3, -29], [10.6, -29], [10.6, -41], [3, -43]].map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse'](), 12.3, 12.7, M.plate, null, 0.1);
  });
  // Keel: a flat band under the belly.
  loft([
    { z: 60, w: 2.6, top: -3.0, bottom: -4.4, a: 1, b: 0.8 },
    { z: 20, w: 7.0, top: -7.5, bottom: -9.0, a: 1, b: 0.8 },
    { z: -20, w: 9.0, top: -10.2, bottom: -11.6, a: 1, b: 0.85 },
    { z: -72, w: 9.0, top: -10.4, bottom: -11.7, a: 1, b: 0.85 },
  ], M.plate, 'Keel');

  // MARK: Broad side sponsons, the wide flat wings of the wedge, with blue edge lights.
  const sponson = [[12, 30], [18.4, 26], [21.2, 19], [33.5, -41], [33.0, -50], [19, -53], [12, -53]];
  plates(sponson, -3.6, 3.8, M.plate, 'Sponson', 0.6);
  plates([[16, 18], [20.4, 17], [31.6, -38.5], [31.2, -46], [16, -46]], 3.6, 5.0, M.hull, null, 0.35);
  plates([[15, 14], [19.6, 13], [30.5, -40], [30, -48], [15, -48]], -5.0, -3.4, M.panel, null, 0.35);
  both((s) => {
    const edge = box(0.35, 0.35, 61.2, 28.05 * s, 0.4, -11, M.blue);
    edge.rotation.y = -0.202 * s;
    const lower = box(0.3, 0.3, 50, 26.6 * s, -4.2, -14, M.blue);
    lower.rotation.y = -0.202 * s;
    // Torpedo and missile hatches along the side.
    for (let i = 0; i < 6; i++) box(0.25, 2.2, 3.2, (14.8 + i * 0.55) * s, -2.5, 20 - i * 6.5, M.black);
    // Blue stripe along the forward hull.
    const stripe = box(0.25, 0.3, 40, 9.1 * s, 1.6, 52, M.blue);
    stripe.rotation.y = -0.11 * s;
  });

  // Forward cheeks carrying the forward turrets, and the small swept blades in front of the sponsons.
  plates([[6.5, 67], [12.5, 63], [16.2, 58.5], [16.6, 45], [14.2, 37], [7, 35]], -2.8, 4.0, M.plate, 'Cheek', 0.5);
  plates([[7.8, 64], [12.0, 61.5], [14.6, 58], [14.8, 47], [8, 45]], 3.9, 4.8, M.panel, null, 0.2);
  both((s) => {
    const blade = plate([[15.5, 43], [17.5, 42], [24.2, 32.5], [22.6, 33], [16, 38]].map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse'](), 0.6, 1.2, M.hull, null, 0.1);
    blade.rotation.z = 0.12 * s;
    box(0.25, 0.25, 9.5, 20.4 * s, 1.25, 37.6, M.blue).rotation.y = -0.6 * s;
  });

  // MARK: Rear corner fins, swept back and out from the sponsons.
  both((s) => {
    const fin = new THREE.Group();
    fin.name = `Fin${side(s)}`;
    fin.position.set(0, 1.8, 0);
    fin.rotation.z = 0.18 * s;
    root.add(fin);
    plate([[30, -33], [34.5, -35], [42, -46.5], [38.4, -45], [31.5, -42]].map(([x, z]) => [x * s, z])[s > 0 ? 'slice' : 'reverse'](), -0.35, 0.35, M.hull, null, 0.1, fin);
    box(0.3, 0.3, 9, 38.4 * s, 0.4, -40.8, M.blue, null, fin).rotation.y = -0.58 * s;
  });

  // MARK: Bridge: glazed nose top, its frame, and the sensor spike at the very nose.
  const canopy = new THREE.Shape([[64.5, 5.2], [76.5, 2.6], [77, 3.2], [68.5, 6.2], [64.5, 6.6]].map(([z, y]) => new THREE.Vector2(-z, y)));
  const canopyGeo = new THREE.ExtrudeGeometry(canopy, { depth: 5.4, bevelEnabled: false });
  canopyGeo.rotateY(Math.PI / 2);
  canopyGeo.translate(-2.7, 0, 0);
  mesh(canopyGeo, M.glass, 'Canopy');
  for (const x of [-2.75, 0, 2.75]) {
    const strut = box(0.22, 0.22, 12.6, x, 4.55, 70.6, M.black);
    strut.rotation.x = 0.26;
  }
  box(5.8, 0.25, 0.3, 0, 4.0, 72.5, M.black);
  cylinder(0.12, 4, 0, 1.3, 82.5, M.steel, 'z', 'NoseSpike', root, 6);
  both((s) => cylinder(0.08, 3, 0.9 * s, 2.0, 81.2, M.steel, 'z', null, root, 6));
  // Chin sensor and the forward torpedo doors under the nose.
  box(3.2, 1.2, 4, 0, -2.6, 66, M.black, 'ChinSensor');
  both((s) => box(2.2, 0.4, 7, 3.1 * s, -4.3, 58, M.panel));

  // MARK: Engine block: side nacelles, four pods on an X frame, exhausts at the back.
  both((s) => {
    const g = new THREE.Group();
    g.name = `Nacelle${side(s)}`;
    g.position.set(27.4 * s, 0, 0);
    root.add(g);
    prism(coffin(17, 10.8), -83, -50.5, M.plate, null, 0.4, g);
    prism(coffin(17.4, 4.2).map(([x, y]) => [x, y + 3.6]), -79, -56, M.panel, null, 0.1, g);
    prism(coffin(15.6, 9.2), -83.6, -82.6, M.black, null, 0.1, g);
    box(12.4, 5.2, 0.3, 0, 0, -83.7, M.glow, 'Exhaust', g);
    for (let i = 0; i < 4; i++) box(12.8, 0.25, 0.5, 0, -1.9 + i * 1.25, -83.9, M.black, null, g);
    box(0.3, 0.3, 26, 8.6 * s, 0, -66, M.blue, null, g);
    // Side antenna.
    bar([8.2 * s, 1.2, -60], [14.5 * s, 4.4, -62], 0.35, M.steel, null, g);
  });
  // The X frame across the stern (seen from behind), between the pods.
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    bar([0, 0, -83.5], [24 * sx, 13 * sy, -83.5], 1.6, M.panel);
    bar([0, 0, -83.9], [24 * sx, 13 * sy, -83.9], 0.4, M.steel);
  }
  box(18, 3.2, 0.6, 0, 0, -83.4, M.panel, 'SternTruss');
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const pod = new THREE.Group();
    pod.name = `Pod${sy > 0 ? 'Top' : 'Bottom'}${side(sx)}`;
    pod.position.set(25.5 * sx, 12.2 * sy, 0);
    pod.rotation.z = -0.87 * sx * sy;
    root.add(pod);
    prism(coffin(8.2, 8.2), -82, -54, M.plate, null, 0.35, pod);
    prism(coffin(8.6, 3), -76, -60, M.panel, null, 0.1, pod);
    box(5.2, 5.2, 0.4, 0, 0, -82.3, M.glow, 'Exhaust', pod);
    box(5.8, 0.3, 0.5, 0, 0, -82.5, M.black, null, pod);
    // Boom pointing outward, with its blue band.
    bar([0, 4.2 * sy, -68], [0, 13.5 * sy, -71], 0.7, M.steel, null, pod);
    bar([0, 8 * sy, -69.2], [0, 11.5 * sy, -70.3], 0.85, M.blue, null, pod);
    // Strut back to the hull.
    bar([-5 * sx, -6 * sy, -66], [0, 0, -66], 2.4, M.panel, null, pod);
  }

  // MARK: Turrets: two forward on the cheeks, one on the spine, one aft, and two under the belly.
  const turret = (name, x, y, z, flip = 1) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    if (flip < 0) g.rotation.z = Math.PI;
    root.add(g);
    cylinder(1.9, 0.6, 0, 0.2, 0, M.black, 'y', null, g, 20);
    box(2.6, 1.3, 2.8, 0, 1.0, 0, M.plate, null, g);
    box(1.4, 0.6, 1.0, 0, 1.4, 0.9, M.glass, null, g);
    both((s) => cylinder(0.16, 4.5, 0.75 * s, 1.0, 3.4, M.black, 'z', null, g, 8));
  };
  both((s) => turret(`TurretFwd${side(s)}`, 11.5 * s, 4.8, 52));
  turret('TurretSpine', 0, 10.4, 4);
  turret('TurretAft', 0, 12.6, -54);
  both((s) => turret(`TurretBelly${side(s)}`, 8 * s, -11.0, -28, -1));
  // Primary turret mount on the deck.
  cylinder(3.0, 0.5, 0, 12.9, -38, M.black, 'y', 'PrimaryTurretRing', root, 24);
  box(4.2, 1.8, 5.2, 0, 14.0, -38, M.plate, 'PrimaryTurret');
  both((s) => cylinder(0.3, 8, 1.1 * s, 14.1, -33, M.steel, 'z', null, root, 10));

  // Navigation lights.
  both((s) => mesh(new THREE.SphereGeometry(0.45, 10, 6), s > 0 ? M.navGreen : M.navRed, `NavLight${side(s)}`)
    .position.set(33.8 * s, 0.4, -45));
  mesh(new THREE.SphereGeometry(0.4, 10, 6), M.navWhite, 'NavLightTail').position.set(0, 12.8, -61.5);

  // MARK: Belly cargo ramp, hinged at its aft edge; closed it lies flush with the belly.
  const ramp = new THREE.Group();
  ramp.name = 'Ramp';
  ramp.position.set(0, -10.3, 2);
  ramp.rotation.x = -0.062;
  root.add(ramp);
  box(7.2, 0.5, 22, 0, 0, 11, M.panel, 'RampDoor', ramp);
  for (let i = 0; i < 7; i++) box(6.2, 0.12, 0.4, 0, -0.3, 2 + i * 3, M.black, null, ramp);
  box(7.4, 0.2, 22.2, 0, 0.3, 11, M.black, 'CargoBay', ramp);

  // MARK: Landing gear: four legs folded into the belly.
  const legs = [[6.5, 36], [-6.5, 36], [11, -40], [-11, -40]];
  const ground = -19.6;
  for (const [x, z] of legs) {
    const top = z > 0 ? -7.6 : -10.9;
    const length = top - ground;
    const leg = new THREE.Group();
    leg.name = `Gear_${x > 0 ? 'R' : 'L'}${z > 0 ? 'F' : 'B'}`;
    leg.position.set(x, top, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.9, length * 0.65, 0, -length * 0.325, 0, M.gear, 'y', null, leg, 12);
    cylinder(0.55, length * 0.4, 0, -length * 0.75, 0, M.steel, 'y', null, leg, 10);
    box(3.6, 0.7, 3.0, 0, -length + 0.35, 0, M.gear, null, leg);
  }

  return root;
}
