// Original low-poly RSI Polaris, modelled by hand from public reference views (top, side, front and
// rear line drawings and renders on the Star Citizen Wiki). No game asset is used.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 166 × 82 × 35 m.
// Named nodes for the app: "Ramp" (the belly cargo ramp, hinged at its aft edge: turning +X lowers
// its front end), "SideDoorR/L" (the side doors under the hull, hinged at their lower edge: turning
// about their own Z swings them down to the ground, −110° for R, +110° for L), "HangarDoorR/L" (the
// two halves of the dorsal hangar door, hinged at their outer edge: −195° for R, +195° for L) and "Gear_*" (folded = as stored; turning +90° about X deploys them). Materials
// named "EngineGlow" light up with engine power.

import { panelTexture } from '../asgard/asgard.js';
import { shipKit } from '../asgard/kit.js';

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
    bay: mat('Bay', 0x15191f, { emissive: 0x06101e, metalness: 0.3, roughness: 0.9 }),
    bayLight: mat('BayLight', 0xe8f0ff, { emissive: 0xd8e6ff, emissiveIntensity: 1.4 }),
    marking: mat('Marking', 0xd9a520, { emissive: 0x3a2a00, metalness: 0.2, roughness: 0.6 }),
  };

  const root = new THREE.Group();
  root.name = 'RSIPolaris';

  const { mesh, both, side, loft, plate, plates, box, cylinder, prism, coffin, bar } = shipKit(THREE, root);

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
  // Primary turret mount on the spine, ahead of the hangar.
  cylinder(3.0, 0.5, 0, 9.7, 18, M.black, 'y', 'PrimaryTurretRing', root, 24);
  box(4.2, 1.8, 5.2, 0, 10.8, 18, M.plate, 'PrimaryTurret');
  both((s) => cylinder(0.3, 8, 1.1 * s, 10.9, 23, M.steel, 'z', null, root, 10));

  // Navigation lights.
  both((s) => mesh(new THREE.SphereGeometry(0.45, 10, 6), s > 0 ? M.navRed : M.navGreen, `NavLight${side(s)}`)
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

  // MARK: Side doors: one on each lower flank, between the belly and the sponson, hinged along the
  // belly edge. Opened, they swing down and out to the ground like ramps, showing a lit bay.
  // The hull section at a given z, as the hull loft gives it: inner belly corner and outer side corner.
  const hullAt = (z) => {
    const rings = [[28, 13.6, 8.2, -8.2, 0.55], [8, 16.0, 8.9, -9.7, 0.5], [-22, 18.4, 9.6, -10.8, 0.5]];
    const i = z > 8 ? 0 : 1;
    const [z0, w0, t0, b0, f0] = rings[i], [z1, w1, t1, b1, f1] = rings[i + 1];
    const t = (z - z0) / (z1 - z0), lerp = (a, b) => a + (b - a) * t;
    const w = lerp(w0, w1), top = lerp(t0, t1), bottom = lerp(b0, b1), flat = lerp(f0, f1);
    return { inner: [w * flat, bottom], outer: [w, bottom + 0.3 * (top - bottom)] };
  };
  const doorFore = 18, doorAft = -4;
  both((s) => {
    const fore = hullAt(doorFore), aft = hullAt(doorAft), mid = hullAt((doorFore + doorAft) / 2);
    const v = ([x, y], z) => new THREE.Vector3(x * s, y, z);
    const hingeFore = v(fore.inner, doorFore), hingeAft = v(aft.inner, doorAft);
    // Door frame: z along the hinge (toward the nose), x across the flank toward the outer corner.
    const ez = hingeFore.clone().sub(hingeAft).normalize();
    const origin = hingeFore.clone().add(hingeAft).multiplyScalar(0.5);
    const across = v(mid.outer, (doorFore + doorAft) / 2).sub(origin);
    const ex = across.clone().addScaledVector(ez, -across.dot(ez)).normalize();
    const ey = new THREE.Vector3().crossVectors(ez, ex);
    const local = (p) => { const d = p.clone().sub(origin); return [d.dot(ex), d.dot(ez)]; };
    const outline = [hingeAft, hingeFore, v(fore.outer, doorFore), v(aft.outer, doorAft)].map(local);
    const inset = outline.map(([x, z], k) => [k < 2 ? x + 0.6 : x - 0.6, z + (k === 0 || k === 3 ? 0.6 : -0.6)]);
    const out = -s; // the hull's outside is toward −y on the R side, +y on the L side
    const span = (a, b) => [Math.min(a * out, b * out), Math.max(a * out, b * out)];
    const frame = (name) => {
      const g = new THREE.Group();
      g.name = name;
      g.position.copy(origin);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez));
      root.add(g);
      return g;
    };
    // The bay behind the door: dark, with a lit frame, seen once the door is down.
    const bay = frame(`SideBay${side(s)}`);
    plate(inset, ...span(0.02, 0.12), M.bay, null, 0.02, bay);
    const length = outline[1][1] - outline[0][1];
    for (const x of [1.2, 7.2]) box(0.25, 0.08, length - 2.4, x, 0.16 * out, 0, M.bayLight, null, bay);
    for (let i = 0; i < 4; i++) box(0.12, 0.06, length - 4, 2.6 + i * 1.3, 0.14 * out, 0, M.marking, null, bay);
    // The door itself, with ribs on its outer face (the ramp's treads once it is down).
    const door = frame(`SideDoor${side(s)}`);
    plate(outline, ...span(0.15, 0.55), M.plate, 'SideDoorPanel', 0.12, door);
    for (let i = 0; i < 5; i++) box(0.3, 0.12, length - 3, 1.4 + i * 1.6, 0.6 * out, 0, M.panel, null, door);
    box(0.25, 0.1, length - 1.5, (outline[2][0] + outline[3][0]) / 2 - 0.4, 0.58 * out, 0, M.blue, null, door);
  });

  // MARK: Dorsal hangar door: two halves on the raised deck, hinged at their outer edges. Opened,
  // they fold out over the flanks and show the lit hangar below.
  const deckSlope = Math.atan2(12.8 - 11.4, 34);
  const deckAt = (z) => 11.4 + (-10 - z) * Math.tan(deckSlope);
  const hingeX = 11.9, hingeZ = -27;
  // Opening, in the deck's frame (x across, z along, from the hinge line's middle).
  const opening = [[0.15, -5], [6.5, -5], [11.6, -12], [11.9, -42], [6.5, -48.5], [0.15, -48.5]];
  const well = new THREE.Group();
  well.name = 'HangarWell';
  well.position.set(0, deckAt(hingeZ), hingeZ);
  well.rotation.x = deckSlope;
  root.add(well);
  const wellOutline = [...opening.map(([x, z]) => [x - 0.4, z]), ...opening.map(([x, z]) => [-x + 0.4, z]).reverse()]
    .map(([x, z]) => [x, z - hingeZ]);
  plate(wellOutline, 0.05, 0.15, M.bay, 'HangarFloor', 0.02, well);
  both((s) => {
    box(0.3, 0.08, 26, 10.4 * s, 0.2, -27 - hingeZ, M.bayLight, null, well);
    box(0.2, 0.06, 22, 4.2 * s, 0.18, -27 - hingeZ, M.marking, null, well);
  });
  box(8.6, 0.06, 0.2, 0, 0.18, -16 - hingeZ, M.marking, null, well);
  box(8.6, 0.06, 0.2, 0, 0.18, -38 - hingeZ, M.marking, null, well);
  // The raised coaming round the opening, that the closed door rests on.
  const rim = opening.map(([x, z]) => [x + 0.5, z - hingeZ + (z > -27 ? 0.5 : -0.5)]);
  both((s) => {
    for (let i = 0; i + 1 < rim.length; i++) {
      bar([rim[i][0] * s, 0.5, rim[i][1]], [rim[i + 1][0] * s, 0.5, rim[i + 1][1]], 0.9, M.plate, null, well);
    }
  });
  for (const k of [0, rim.length - 1]) bar([rim[k][0], 0.5, rim[k][1]], [-rim[k][0], 0.5, rim[k][1]], 0.9, M.plate, null, well);
  // A docked snub craft, as a dark silhouette in the hangar.
  const snub = new THREE.Group();
  snub.position.set(0, 0.2, -26 - hingeZ);
  well.add(snub);
  plate([[0, 7], [1.6, 3], [5.2, -3.5], [5, -5], [1.4, -4], [0, -5], [-1.4, -4], [-5, -5], [-5.2, -3.5], [-1.6, 3]], 0, 0.55, M.panel, 'HangarCraft', 0.2, snub);
  box(1.4, 0.3, 3, 0, 0.6, 1.5, M.glass, null, snub);
  both((s) => {
    const half = new THREE.Group();
    half.name = `HangarDoor${side(s)}`;
    half.position.set(hingeX * s, deckAt(hingeZ) + 1.0, hingeZ);
    half.rotation.x = deckSlope;
    root.add(half);
    const pts = opening.map(([x, z]) => [(x - hingeX) * s, z - hingeZ]);
    plate(s > 0 ? pts : pts.reverse(), 0, 0.45, M.hull, 'HangarDoorPanel', 0.12, half);
    // The hatch panels and seams on top of each half.
    const panel = (p, y) => plate(p.map(([x, z]) => [(x - hingeX) * s, z - hingeZ])[s > 0 ? 'slice' : 'reverse'](), y, y + 0.3, M.plate, null, 0.08, half);
    panel([[3, -12], [10, -14], [10, -26], [3, -26]], 0.4);
    panel([[3, -29], [10.6, -29], [10.6, -41], [3, -43]], 0.4);
    box(0.2, 0.12, 42, (0.3 - hingeX) * s, 0.47, -27 - hingeZ, M.black, null, half);
  });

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
