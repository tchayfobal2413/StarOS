// The tracks of a tank: one link of the model (its node named in the .json), repeated along a closed path.
// "tracks" in the model's .json: { node, paths: [{ x, path: [[z, y, corner radius]…] }] }, metres; each path is
// drawn on both sides. The path runs so that its lower part goes backward when the vehicle moves forward.

/** Closed path with rounded corners: its length, and at(d) → [z, y, angle about X] at the distance d along it. */
export function trackPath(path) {
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // Top going forward: clockwise seen from port, z to the left… so the signed area tells which way to go round.
  const area = path.reduce((s, p, i) => { const q = path[(i + 1) % path.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const way = area > 0 ? [...path].reverse() : path, points = [];
  way.forEach((p, i) => {
    const a = way[(i + way.length - 1) % way.length], b = way[(i + 1) % way.length], da = far(a, p), db = far(b, p), r = Math.min(p[2] ?? 0.4, da * 0.48, db * 0.48);
    const from = mix(p, a, r / da), to = mix(p, b, r / db);
    for (let k = 0; k <= 8; k++) points.push(mix(mix(from, p, k / 8), mix(p, to, k / 8), k / 8));
  });
  const sum = [0];
  points.forEach((p, i) => sum.push(sum[i] + far(p, points[(i + 1) % points.length])));
  const length = sum.at(-1);
  const point = (d) => {
    const e = ((d % length) + length) % length;
    let low = 0, high = points.length - 1;
    while (low < high) { const m = (low + high + 1) >> 1; if (sum[m] <= e) low = m; else high = m - 1; }
    return mix(points[low], points[(low + 1) % points.length], (e - sum[low]) / (sum[low + 1] - sum[low] || 1));
  };
  const at = (d, half = 0.1) => { const a = point(d - half), b = point(d + half), p = point(d); return [...p, Math.atan2(a[1] - b[1], b[0] - a[0])]; };
  return { length, at };
}

/** Puts the tracks in `model` (a loaded glTF scene, before it is centered). Returns { roll(metres), dispose() }, or null. */
export function addTracks(THREE, model, options) {
  const link = options && model.getObjectByName(options.node);
  if (!link) return null;
  // Out of the model, back at the origin; the meshes keep their own scale (their points are packed as integers).
  link.removeFromParent();
  link.position.set(0, 0, 0);
  link.updateMatrixWorld(true);
  const parts = [];
  link.traverse((o) => { if (o.isMesh) parts.push(o); });
  const pitch = options.pitch ?? 0.25, belts = [];
  for (const { x, path } of options.paths) for (const s of [1, -1]) {
    const line = trackPath(path), n = Math.round(line.length / pitch);
    const meshes = parts.map((p) => {
      const m = new THREE.InstancedMesh(p.geometry, p.material, n);
      m.frustumCulled = false; m.name = 'Track'; m.userData.own = p.matrixWorld.clone();
      model.add(m);
      return m;
    });
    belts.push({ line, n, meshes, x: x * s });
  }
  const place = new THREE.Matrix4(), one = new THREE.Matrix4(), X = new THREE.Vector3(1, 0, 0);
  let done = NaN;
  const roll = (distance) => {
    if (distance === done) return;
    done = distance;
    for (const { line, n, meshes, x } of belts) {
      const step = line.length / n;
      for (let i = 0; i < n; i++) {
        const [z, y, turn] = line.at((i * step + (distance % step)), step / 2);
        place.makeRotationAxis(X, turn).setPosition(x, y, z);
        for (const m of meshes) m.setMatrixAt(i, one.multiplyMatrices(place, m.userData.own));
      }
      for (const m of meshes) { m.instanceMatrix.needsUpdate = true; m.boundingBox = null; }
    }
  };
  roll(0);
  return { roll, dispose: () => { for (const { meshes } of belts) for (const m of meshes) m.dispose(); } };
}
