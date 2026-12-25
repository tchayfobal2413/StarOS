// Pipes, ribbed hoses and hazard bands, on top of the hull kit (tools/andromeda/andromeda.js).
// `kit` defaults to the kit given here; pass another one to build inside its group.

export function pipes(THREE, K, M) {
  /** Round pipe through points, elbows filled with balls. */
  const pipe = (points, r, material, kit = K, n = 10) => points.forEach((q, i) => {
    if (i) { const p = points[i - 1], d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), m = kit.cylinder(r, d, 0, 0, 0, material, 'z', { segments: n }); m.position.set(...K.mix(p, q, 0.5)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize()); }
    if (i && i < points.length - 1) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, n, 6), material); b.position.set(...q); kit.group('', 0, 0, 0).add(b); }
  });
  /** Ribbed hose: a pipe with rings. */
  const hose = (points, r, material, kit = K) => { pipe(points, r, material, kit); points.forEach((q, i) => { if (!i) return; const p = points[i - 1], d = Math.hypot(...q.map((e, k) => e - p[k])), n = Math.floor(d / 0.16); for (let k = 1; k < n; k++) { const m = kit.cylinder(r * 1.16, 0.05, 0, 0, 0, material, 'z', { segments: 10 }); m.position.set(...K.mix(p, q, k / n)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...q.map((e, k2) => e - p[k2])).normalize()); } }); };
  /** Hazard band: short slanted bars between a and b, on the plane facing `out`. */
  const hazard = (a, b, up, out, n) => { const back = K.raise([a, b, b.map((e, i) => e + up[i]), a.map((e, i) => e + up[i])], out, 0.008, M.black, { base: 0.01, bevel: 0 }); for (let i = 0; i < n; i++) { const p = K.mix(a, b, (i + 0.1) / n), q = K.mix(a, b, (i + 0.55) / n), k = (b.map((e, j) => (e - a[j]) / n * 0.35)); K.raise([p, q, q.map((e, j) => e + up[j] + k[j]), p.map((e, j) => e + up[j] + k[j])], out, 0.014, M.hazard, { base: 0, bevel: 0 }); } return back; };
  return { pipe, hose, hazard };
}
