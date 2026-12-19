// Shape helpers shared by the hand-made ship models (tools/polaris, tools/f7c).
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X).
// Node names ending in R / L only say which side of X they are on (R = +X), as in the .json files.

/** Helpers that add meshes to `root` (or to the `parent` given). */
export function shipKit(THREE, root) {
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
  /** Same, mirrored to the other side: points given for x > 0. */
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

  return { mesh, both, side, loft, plate, plates, box, cylinder, prism, coffin, bar };
}
