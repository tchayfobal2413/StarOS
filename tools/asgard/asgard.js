// Original low-poly Anvil Asgard, modelled by hand from public reference views
// (top, side, front and rear renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, starboard = +X. About 48.7 × 34.1 × 12.1 m.
// Named nodes for the app: "Ramp" (hinged at its bottom edge, closed = upright) and
// "Gear_*" (folded = as stored; turning +90° about X deploys them). Materials named
// "EngineGlow" light up with engine power.

export function buildAsgard(THREE) {
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.35, roughness: 0.55, ...extra });
  const M = {
    hull: mat('Hull', 0xdcdcd6),
    panel: mat('Panel', 0x3a3d42, { metalness: 0.5, roughness: 0.6 }),
    black: mat('Black', 0x16181b, { metalness: 0.4, roughness: 0.7 }),
    gold: mat('Trim', 0xc9a24a, { metalness: 0.8, roughness: 0.3 }),
    glass: mat('Glass', 0x10202c, { metalness: 0.2, roughness: 0.05, emissive: 0x0a2233 }),
    glow: mat('EngineGlow', 0x9fe8ff, { emissive: 0x5ad7ff, emissiveIntensity: 1.5 }),
    gear: mat('Gear', 0x4a4d52, { metalness: 0.6, roughness: 0.5 }),
  };

  const root = new THREE.Group();
  root.name = 'AnvilAsgard';

  const mesh = (geometry, material, name, parent = root) => {
    const m = new THREE.Mesh(geometry, material);
    if (name) m.name = name;
    parent.add(m);
    return m;
  };

  /** A plate seen from above: polygon of [x, z] points, from height y0 to y1, chamfered edges. */
  const plate = (points, y0, y1, material, name, bevel = 0.18, parent) => {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const b = Math.min(bevel, (y1 - y0) / 3);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(y1 - y0 - 2 * b, 0.01), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, y0 + b, 0);
    return mesh(g, material, name, parent);
  };

  /** A slab seen from the side: polygon of [z, y] points, extruded across x from -w to +w. */
  const profile = (points, w, material, name, bevel = 0.25, x = 0, parent) => {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y)));
    const b = Math.min(bevel, w / 3);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(2 * w - 2 * b, 0.01), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1,
    });
    g.rotateY(Math.PI / 2);
    g.translate(x - w + b, 0, 0);
    return mesh(g, material, name, parent);
  };

  const box = (w, h, l, x, y, z, material, name, parent) => {
    const m = mesh(new THREE.BoxGeometry(w, h, l), material, name, parent);
    m.position.set(x, y, z);
    return m;
  };
  const cylinder = (r, length, x, y, z, material, axis = 'z', name, parent, segments = 20) => {
    const m = mesh(new THREE.CylinderGeometry(r, r, length, segments), material, name, parent);
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z);
    return m;
  };
  const mirror = (points) => points.map(([a, b]) => [-a, b]).reverse();
  const both = (fn) => { fn(1); fn(-1); };

  // MARK: Fuselage core: side profile, belly rising toward the rear ramp.
  profile([
    [20.5, -3.0], [21.2, -0.4], [19.5, 1.6], [16, 2.9], [-13, 3.1], [-19.5, 2.4], [-21.6, 1.6],
    [-21.6, -2.4], [-14, -3.4], [-6, -4.1], [9, -4.2], [17, -3.9],
  ], 5.6, M.hull, 'Fuselage');
  // Dark belly and keel.
  plate([[-4.6, 17], [4.6, 17], [4.6, -12], [-4.6, -12]], -4.45, -3.9, M.panel, 'Belly', 0.1);

  // MARK: Forward side pods with their big intakes, and the swept upper armour.
  both((s) => {
    const pts = [[5, 21.3], [7.6, 20.6], [9.6, 17.5], [9.6, 1.5], [8.8, -2.5], [5, -2.5]].map(([x, z]) => [x * s, z]);
    plate(s > 0 ? pts : pts.reverse(), -3.7, 1.7, M.hull, `ForwardPod${s > 0 ? 'R' : 'L'}`, 0.3);
    box(4.0, 2.6, 0.5, 7.3 * s, -0.9, 20.75, M.black, `Intake${s > 0 ? 'R' : 'L'}`);
    box(4.3, 0.18, 0.55, 7.3 * s, 0.45, 20.8, M.gold);
    box(4.3, 0.18, 0.55, 7.3 * s, -2.25, 20.8, M.gold);
    for (let i = 0; i < 3; i++) box(3.6, 0.12, 0.6, 7.3 * s, -0.1 - i * 0.65, 20.9, M.panel);
    // Lower side armour, dark.
    box(0.4, 2.2, 15, 9.7 * s, -2.4, 8.5, M.panel);
  });
  const armour = [[0, 18.4], [5.5, 17.6], [9.0, 14.5], [9.0, -1.5], [6.5, -4.5], [0, -4.5]];
  plate([...mirror(armour.slice(1)), ...armour.slice(1)].reverse().concat(), 1.5, 3.5, M.hull, 'UpperArmour', 0.35);
  // Gold stripes on the armour.
  both((s) => {
    const stripe = box(0.25, 0.1, 6, 4.6 * s, 3.52, -0.5, M.gold);
    stripe.rotation.y = -0.6 * s;
  });

  // MARK: Swept mid wings.
  both((s) => {
    const wing = [[8.5, 7.0], [15.4, 4.6], [15.6, 0.8], [8.5, -3.0]].map(([x, z]) => [x * s, z]);
    plate(s > 0 ? wing : wing.reverse(), 1.4, 2.3, M.hull, `Wing${s > 0 ? 'R' : 'L'}`, 0.15);
    const flap = [[11, 2.2], [15.3, 0.9], [15.3, 0.1], [11, 0.6]].map(([x, z]) => [x * s, z]);
    plate(s > 0 ? flap : flap.reverse(), 2.25, 2.45, M.panel, null, 0.05);
  });

  // MARK: Rear body: wide dark-panelled section with the cargo deck.
  const rear = [[0, -1.0], [6.2, -1.0], [8.6, -4.5], [8.6, -20.0], [7.2, -21.6], [0, -21.6]];
  plate([...mirror(rear.slice(1)), ...rear.slice(1)].reverse(), -1.6, 2.4, M.hull, 'RearBody', 0.3);
  both((s) => box(0.35, 3.0, 14, 8.75 * s, 0.4, -12.5, M.panel));
  plate([[-3.3, -1.5], [3.3, -1.5], [3.3, -21.2], [-3.3, -21.2]], 2.3, 3.3, M.black, 'CargoDeck', 0.2);
  box(2.2, 0.5, 4, 0, 3.4, -9, M.panel, 'DeckHatch');
  box(0.15, 0.55, 4, 0.8, 3.4, -9, M.gold);

  // MARK: Rear wing roots carrying the rear engine pods.
  both((s) => {
    const root2 = [[6, -1.5], [13.2, -4.5], [13.2, -8.5], [8.4, -12.5], [6, -12.5]].map(([x, z]) => [x * s, z]);
    plate(s > 0 ? root2 : root2.reverse(), 1.2, 2.6, M.hull, `RearWing${s > 0 ? 'R' : 'L'}`, 0.2);
    plate([[9 * s, -5], [12.4 * s, -6], [12.4 * s, -9], [9 * s, -11]][s > 0 ? 'slice' : 'reverse'](), 2.55, 2.85, M.black, null, 0.05);
  });

  // MARK: Tail fins (angled up and out), gold tips.
  both((s) => {
    const fin = new THREE.Group();
    fin.name = `TailFin${s > 0 ? 'R' : 'L'}`;
    fin.position.set(6.4 * s, 1.6, 0);
    fin.rotation.z = 0.32 * s;
    root.add(fin);
    const pts = [[0, -18.6], [7.6, -19.6], [7.6, -24.3], [0, -22.8]].map(([x, z]) => [x * s, z]);
    plate(s > 0 ? pts : pts.reverse(), -0.3, 0.3, M.hull, null, 0.1, fin);
    box(0.4, 0.7, 4.9, 7.6 * s, 0, -21.95, M.gold, null, fin);
  });

  // MARK: Cockpit, canopy and chin gun.
  profile([[18, -1.4], [24.3, -0.9], [24.3, 1.3], [22.5, 2.6], [17.5, 3.0]], 2.1, M.black, 'Cockpit', 0.25);
  profile([[22.6, 1.05], [24.35, -0.4], [24.35, 1.1], [22.7, 2.45]], 1.5, M.glass, 'Canopy', 0.05);
  plate([[-1.4, 22.2], [1.4, 22.2], [1.4, 19.4], [-1.4, 19.4]], 2.9, 3.15, M.glass, 'CanopyTop', 0.05);
  const chin = new THREE.Group();
  chin.name = 'ChinTurret';
  chin.position.set(0, -4.6, 18.6);
  root.add(chin);
  mesh(new THREE.SphereGeometry(0.9, 16, 10), M.black, null, chin);
  both((s) => cylinder(0.12, 3.2, 0.35 * s, -0.1, 1.9, M.black, 'z', null, chin, 8));

  // MARK: Dorsal turret ring.
  cylinder(4.0, 0.35, 0, 3.55, 2.9, M.black, 'y', 'TurretRing', root, 40);
  cylinder(3.6, 0.2, 0, 3.75, 2.9, M.hull, 'y', null, root, 40);
  const turret = new THREE.Group();
  turret.name = 'DorsalTurret';
  turret.position.set(0, 4.3, 2.9);
  root.add(turret);
  box(2.6, 1.1, 2.6, 0, 0.2, 0, M.panel, null, turret);
  box(1.6, 0.7, 1.2, 0, 0.6, 0.6, M.glass, null, turret);
  both((s) => cylinder(0.14, 3.4, 1.0 * s, 0.25, 2.6, M.black, 'z', null, turret, 8));

  // MARK: Nose guns on the forward pods.
  both((s) => cylinder(0.18, 3.0, 3.4 * s, -3.0, 21.6, M.black, 'z', null, root, 8));

  // MARK: Four VTOL engine pods on pylons, exhausts facing aft.
  const pod = (name, x, y, z, w, h, l) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    root.add(g);
    const half = [[0, l / 2], [w / 2 - 0.4, l / 2], [w / 2, l / 2 - 0.8], [w / 2, -l / 2], [0, -l / 2]];
    plate([...mirror(half.slice(1)), ...half.slice(1)].reverse(), -h / 2, h / 2, M.hull, null, 0.3, g);
    // Black intake grille at the front and dark side panels.
    box(w * 0.8, h * 0.75, 0.4, 0, 0, l / 2 + 0.05, M.black, null, g);
    for (let i = 0; i < 4; i++) box(w * 0.66, 0.12, 0.45, 0, -h * 0.25 + i * (h * 0.17), l / 2 + 0.12, M.panel, null, g);
    box(w + 0.1, h * 0.45, l * 0.45, 0, -h * 0.15, -l * 0.12, M.panel, null, g);
    // Two exhaust rings at the back.
    box(w * 0.9, h * 0.8, 0.6, 0, 0, -l / 2 - 0.2, M.black, null, g);
    for (const ey of [-h * 0.2, h * 0.2]) {
      cylinder(0.75, 0.3, 0, ey, -l / 2 - 0.55, M.glow, 'z', 'Exhaust', g, 20);
      cylinder(0.45, 0.32, 0, ey, -l / 2 - 0.57, M.black, 'z', null, g, 16);
    }
    return g;
  };
  both((s) => {
    const side = s > 0 ? 'R' : 'L';
    pod(`EngineFront${side}`, 11.5 * s, 0.9, 10.5, 3.6, 4.4, 8.6);
    cylinder(0.55, 2.4, 9.6 * s, 0.9, 10.5, M.panel, 'x');
    pod(`EngineRear${side}`, 15.3 * s, 4.6, -7.4, 4.0, 5.4, 9.0);
    // Pylon from the rear wing up to the pod.
    const pylon = box(1.0, 3.4, 2.0, 13.9 * s, 2.9, -7.4, M.panel);
    pylon.rotation.z = 0.25 * s;
  });

  // MARK: Main thrusters on the rear deck.
  both((s) => {
    box(2.2, 1.4, 1.2, 4.2 * s, 2.6, -21.5, M.black);
    for (const dx of [-0.5, 0.5]) cylinder(0.42, 0.2, (4.2 + dx) * s, 2.6, -22.15, M.glow, 'z', 'Exhaust', root, 16);
  });

  // MARK: Rear ramp, hinged at its bottom edge.
  const ramp = new THREE.Group();
  ramp.name = 'Ramp';
  ramp.position.set(0, -2.3, -21.7);
  root.add(ramp);
  box(12.4, 4.2, 0.4, 0, 2.1, 0, M.panel, 'RampDoor', ramp);
  box(12.6, 0.25, 0.5, 0, 4.15, 0, M.gold, null, ramp);
  for (let i = 0; i < 4; i++) box(10.5, 0.1, 0.45, 0, 0.6 + i * 0.9, -0.05, M.black, null, ramp);
  // Dark cargo bay behind the ramp (seen when it opens).
  box(12, 4, 0.08, 0, -0.25, -21.66, M.black, 'CargoBay');

  // MARK: Landing gear (four legs, folded forward into the belly).
  const legs = [[3.2, 13], [-3.2, 13], [5.8, -9], [-5.8, -9]];
  for (const [x, z] of legs) {
    const leg = new THREE.Group();
    leg.name = `Gear_${x > 0 ? 'R' : 'L'}${z > 0 ? 'F' : 'B'}`;
    leg.position.set(x, -3.7, z);
    leg.rotation.x = -Math.PI / 2;
    root.add(leg);
    cylinder(0.32, 2.6, 0, -1.3, 0, M.gear, 'y', null, leg, 12);
    box(1.5, 0.35, 1.2, 0, -2.6, 0, M.gear, null, leg);
  }

  return root;
}
