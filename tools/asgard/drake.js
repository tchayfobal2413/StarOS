// Parts shared by the Drake ships, on top of the hull kit (tools/andromeda/andromeda.js): square
// manoeuvring jets, louvres, round engines, tall intakes, guns. All drawn here; no game asset is used.

export function drake(THREE, K, M) {
  const at = (x, y, z, turn = [0, 0, 0], parent) => { const g = K.group('', x, y, z); g.rotation.set(...turn); if (parent) parent.add(g); return g; };
  /** Rotation that turns the +Y face of a part toward a side. */
  const FACE = { up: [0, 0, 0], down: [Math.PI, 0, 0], port: [0, 0, -Math.PI / 2], starboard: [0, 0, Math.PI / 2], front: [Math.PI / 2, 0, 0], back: [-Math.PI / 2, 0, 0] };
  const sideFace = (s) => (s > 0 ? FACE.port : FACE.starboard);
  /** Square manoeuvring jet of half-width w. */
  const jet = (x, y, z, w, turn = FACE.up, parent) => { const g = at(x, y, z, turn, parent), o = { parent: g }; K.box(w * 2.3, 0.05, w * 2.3, 0, 0, 0, M.dark, { ...o, bevel: 0.015 }); K.box(w * 1.9, 0.07, w * 1.9, 0, 0, 0, M.mark ?? M.trim, o); K.box(w * 1.65, 0.09, w * 1.65, 0, 0, 0, M.black, o); K.cylinder(w * 0.55, 0.12, 0, 0, 0, M.steel, 'y', { ...o, segments: 14 }); K.cylinder(w * 0.34, 0.135, 0, 0, 0, M.black, 'y', { ...o, segments: 14 }); return g; };
  /** Louvre w × l with n slats across its length. */
  const louvre = (x, y, z, w, l, n, turn = FACE.up, slat = M.shade, parent) => { const g = at(x, y, z, turn, parent), o = { parent: g }; K.box(w, 0.03, l, 0, 0, 0, M.black, o); for (let i = 0; i < n; i++) K.box(w * 0.92, 0.05, (l / n) * 0.5, 0, 0.01, -l / 2 + ((i + 0.5) * l) / n, slat, o); return g; };
  /** Round engine looking aft: lip, dark petals, hot ring, exhaust. */
  const engine = (x, y, z, r, { length = r * 0.7, parent } = {}) => {
    const g = at(x, y, z, [0, 0, 0], parent), o = { parent: g, segments: 32, crease: 25 };
    K.lathe([[r * 0.86, 0], [r, 0], [r, length], [r * 0.86, length], [r * 0.86, 0]], 0, 0, -length, M.steel, 'z', o); K.lathe([[r * 0.85, 0], [r * 0.87, 0], [r * 0.87, length], [r * 0.85, length]], 0, 0, -length, M.dark, 'z', o);
    K.lathe([[0, 0], [0, 0.04], [r * 0.9, 0.04], [r * 0.9, 0]], 0, 0, -length * 0.35, M.black, 'z', o); K.lathe([[r * 0.5, 0], [r * 0.5, 0.05], [r * 0.6, 0.05], [r * 0.6, 0]], 0, 0, -length * 0.55, M.hot, 'z', o);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; K.bar([Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, -length * 0.42], [Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84, -length * 0.85], r * 0.05, r * 0.03, M.shade, { parent: g }); }
    const e = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.48, r * 0.48, 0.05, 24), M.glow); e.rotation.x = Math.PI / 2; e.position.z = -length * 0.5; g.add(e); K.cylinder(r * 0.16, 0.1, 0, 0, -length * 0.55, M.steel, 'z', { parent: g, segments: 14 });
    return g;
  };
  /** Ring of nozzle petals in two rows, from z to z − length, radius r narrowing to r · taper. */
  const petals = (x, y, z, r, { n = 16, length = r * 1.6, taper = 0.75, a = M.shade, b = M.dark, rib = M.steel } = {}) => {
    const w = (Math.PI * r) / n * 0.86, mid = z - length * 0.45;
    K.lathe([[r * taper * 0.95, 0], [r * taper, 0], [r * 0.97, length], [r * 0.92, length], [r * taper * 0.95, 0]], x, y, z - length, b, 'z', { segments: 40, crease: 25 }); // lining, seen from behind
    for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), P = (d, zz, e) => [x + c * d - q * w * e, y + q * d + c * w * e, zz], low = 0.5 + taper * 0.5; K.raise([P(r, z, 1), P(r, z, -1), P(r * 0.98, mid, -1), P(r * 0.98, mid, 1)], [c, q, 0], r * 0.06, k % 2 ? a : b, { bevel: r * 0.015 }); K.raise([P(r * 0.95, mid + 0.06, 0.92), P(r * 0.95, mid + 0.06, -0.92), P(r * taper, z - length, -taper), P(r * taper, z - length, taper)], [c, q, 0], r * 0.045, k % 2 ? b : a, { bevel: r * 0.01 }); K.bar([x + c * r * 1.06, y + q * r * 1.06, z - length * 0.2], [x + c * r * low, y + q * r * low, z - length * 0.72], r * 0.05, r * 0.05, rib); }
  };
  /** Tall intake looking forward: pale rim, black mouth, lit coil and ribs. */
  const mouth = (x, y, z, w, h, { parent, rim = M.steel, ribs = 9 } = {}) => {
    const g = at(x, y, z, [0, 0, 0], parent), o = { parent: g }, c = Math.min(w, h) * 0.22, ring = (k) => { const a = (w / 2) * k, b = h / 2 - (w / 2) * (1 - k), d = c * k; return [[-a + d, b], [a - d, b], [a, b - d], [a, -b + d], [a - d, -b], [-a + d, -b], [-a, -b + d], [-a, b - d]]; };
    K.raise(ring(1).map(([p, q]) => [p, q, 0]), [0, 0, 1], 0.06, rim, { ...o, bevel: 0.02 }); K.raise(ring(0.84).map(([p, q]) => [p, q, 0.06]), [0, 0, 1], 0.012, M.dark, { ...o, bevel: 0 }); K.raise(ring(0.7).map(([p, q]) => [p, q, 0.07]), [0, 0, 1], 0.012, M.black, { ...o, bevel: 0 });
    for (let i = 0; i < ribs; i++) K.box(w * 0.5, h * 0.018, 0.04, 0, -h * 0.36 + (i * h * 0.72) / (ribs - 1), 0.1, M.shade, o); K.box(w * 0.14, h * 0.74, 0.06, 0, 0, 0.11, M.steel, { ...o, bevel: 0.01 }); K.box(w * 0.05, h * 0.68, 0.07, 0, 0, 0.12, M.glow, o);
    return g;
  };
  /** Gun of length l looking forward, body behind (x, y, z). */
  const gun = (x, y, z, l, k = 1, parent) => { const g = at(x, y, z, [0, 0, 0], parent), o = { parent: g }; K.box(0.2 * k, 0.24 * k, l * 0.42, 0, 0, -l * 0.05, M.shade, { ...o, bevel: 0.02 }); K.box(0.12 * k, 0.1 * k, l * 0.3, 0, 0.14 * k, 0, M.dark, { ...o, bevel: 0.02 }); for (const e of [-1, 1]) K.cylinder(0.035 * k, l * 0.62, e * 0.05 * k, 0, l * 0.45, M.steel, 'z', { ...o, segments: 10 }); K.box(0.17 * k, 0.09 * k, l * 0.12, 0, 0, l * 0.6, M.dark, { ...o, bevel: 0.01 }); return g; };
  /** Slanted warning stripes laid on a level band x0…x1, z0…z1 at height y (up to `n`). */
  const slashes = (x0, x1, z0, z1, f, n, m, C, options = {}) => { const w = (z0 - z1) / n; for (let i = 0; i < n; i++) { const a = z0 - i * w; C.lay([[x0, a], [x0, a - w * 0.45], [x1, a - w * 0.9], [x1, a - w * 0.45]], f, 0.012, m, options); } };
  return { at, FACE, sideFace, jet, louvre, engine, petals, mouth, gun, slashes };
}
