// Soldier in Antium armour, modelled by hand from public images (nothing comes from the game files):
// dark padded cloth, grey plates, amber lights. The left side is drawn, the right side is its mirror.
// Units: decimetres while modelling. +Z = front, +Y = up, +X = the character's left.
import { bake, rounded, smooth } from '../asgard/detail.js';
import { around, globe, folds, bodyKit } from './shapes.js';
import { loadSkeleton } from './skeleton.js';
import { buildHead, faceUV, eyeUV, paintFace, paintEye } from './head.js';

// MARK: - Materials

function random(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

function canvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return c;
}

/** Canvas normal map from a height function (0…1) that repeats over the tile. */
function normalMap(size, height, strength) {
  return canvas(size, (g) => {
    const im = g.createImageData(size, size);
    const h = (x, y) => height(((x + size) % size) / size, ((y + size) % size) / size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const n = [(h(x - 1, y) - h(x + 1, y)) * strength, (h(x, y + 1) - h(x, y - 1)) * strength, 1], l = Math.hypot(...n);
      im.data.set([...n.map((v) => 127.5 + (v / l) * 127.5), 255], (y * size + x) * 4);
    }
    g.putImageData(im, 0, 0);
  });
}

function materials(THREE) {
  const texture = (c, color) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.userData.mimeType = 'image/webp';
    return t;
  };
  const wrapBlot = (g, s, x, y, r, style) => {
    for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) {
      const f = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      f.addColorStop(0, style); f.addColorStop(1, style.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = f; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  };
  // Cloth: faint stains, ribbed weave.
  const clothMap = texture(canvas(256, (g, s) => {
    const r = random(7);
    g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) wrapBlot(g, s, r() * s, r() * s, 14 + r() * 46, r() < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(90,90,90,0.13)');
    for (let y = 0; y < s; y += 4) { g.fillStyle = `rgba(0,0,0,${0.09 + r() * 0.06})`; g.fillRect(0, y, s, 1.4); }
  }), true);
  const clothNormal = texture(normalMap(256, (u, v) => {
    const row = Math.floor(v * 64), rib = Math.abs(Math.sin(v * 64 * Math.PI));
    return 0.75 * Math.sqrt(rib) + 0.25 * Math.abs(Math.sin((u * 64 + (row % 2) / 2) * Math.PI));
  }, 1.3));
  // Painted metal: worn patches, fine scratches.
  const plateMap = texture(canvas(512, (g, s) => {
    const r = random(23);
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) wrapBlot(g, s, r() * s, r() * s, 16 + r() * 80, r() < 0.45 ? 'rgba(255,255,255,0.14)' : 'rgba(80,76,70,0.12)');
    for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(30,30,30,0.10)'; g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 46; i++) {
      const x = 20 + r() * (s - 60), y = 20 + r() * (s - 60), a = r() * 6.3, l = 5 + r() * 26;
      g.strokeStyle = r() < 0.6 ? 'rgba(255,255,255,0.30)' : 'rgba(40,40,40,0.30)'; g.lineWidth = 0.6 + r() * 0.7;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }), true);
  const make = (name, color, roughness, metalness, more = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
    m.name = name;
    return m;
  };
  const cloth = (name, color) => make(name, color, 0.92, 0, { map: clothMap, normalMap: clothNormal, normalScale: new THREE.Vector2(0.55, 0.55) });
  const paint = (size, draw) => { const t = texture(canvas(size, draw), true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.flipY = false; return t; };
  const plate = (name, color, roughness, metalness) => make(name, color, roughness, metalness, { map: plateMap });
  return {
    navy: cloth('Cloth', 0x3b434a),
    suit: cloth('Suit', 0x7b7875),
    web: cloth('Webbing', 0x30373d),
    armour: plate('Armour', 0x585d5d, 0.48, 0.45),
    light: plate('Plate', 0x87847f, 0.46, 0.4),
    metal: plate('Metal', 0x71706d, 0.42, 0.6),
    olive: plate('Olive', 0x566058, 0.6, 0.15),
    steel: make('Steel', 0xb4b1aa, 0.3, 0.9),
    dark: make('Rubber', 0x14171a, 0.7, 0.1),
    amber: make('Amber', 0xb05a10, 0.4, 0, { emissive: 0xff8a1c, emissiveIntensity: 1.5 }),
    white: make('Lamp', 0xe8f6ff, 0.4, 0, { emissive: 0xbfe6ff, emissiveIntensity: 1.1 }),
    yellow: make('MarkYellow', 0xb9a52c, 0.7, 0),
    red: make('MarkRed', 0x6e2f30, 0.7, 0),
    torch: make('Torch', 0x9fb0ba, 0.2, 0.1, { emissive: 0xdcefff, emissiveIntensity: 0.12 }),
    skin: make('Skin', 0xffffff, 0.62, 0, { map: paint(512, (g, s) => paintFace(g, s, random)) }),
    eye: make('Eye', 0xffffff, 0.18, 0, { map: paint(128, paintEye) }),
  };
}

// MARK: - Model

const mirror = (points) => [...points, ...[...points].reverse().map(([a, b]) => [-a, b])];

export async function buildAntium(THREE) {
  const root = new THREE.Group();
  root.name = 'Antium';
  const rig = await loadSkeleton(THREE);
  const K = bodyKit(THREE, root);
  const { wrap, sleeve, tube, stand, bolt, webbing, pad, box, lathe, cylinder, prism, group } = K;
  const M = materials(THREE);
  const at = (name) => rig.design[`Bip01_${name}`];
  const moving = [], weights = {};
  /** Set of parts that follows one bone, or several with a weight function p → [[bone, weight]…]. */
  const part = (name, follow) => { const g = group(name, 0, 0, 0); moving.push(name); weights[name] = follow; return g; };
  /** Axes along a limb: origin at joint `a`, −Y toward joint `b`, Z kept to the front. */
  const limb = (parent, a, b) => {
    const g = new THREE.Group(), o = at(a).p, y = o.clone().sub(at(b).p).normalize();
    const z = new THREE.Vector3(0, 0, 1); z.addScaledVector(y, -z.dot(y)).normalize();
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
    g.position.copy(o);
    parent.add(g);
    return g;
  };
  const chain = (steps) => (p) => {
    // steps: [bone, y of its start, half width of the blend]… from top to bottom.
    let rest = 1; const out = [];
    for (let i = 0; i < steps.length; i++) {
      const next = steps[i + 1];
      const go = next ? smooth(next[1] + next[2], next[1] - next[2], p.y) : 0;
      if (rest * (1 - go) > 0.002) out.push([steps[i][0], rest * (1 - go)]);
      rest *= go;
    }
    return out;
  };

  // MARK: Trunk

  const trunkFolds = folds((y) => (y > 13.2 || y < 9.4 ? 0.012 : 0.05), { tight: 4.4, seed: 1 });
  const torso = around([
    { y: 8.45, z: 0.25, rx: 0.6, f: 0.75, b: 0.8 },
    { y: 9.0, z: 0.25, rx: 1.35, f: 1.15, b: 1.2 },
    { y: 9.8, z: 0.3, rx: 1.78, f: 1.45, b: 1.42, e: 2.2 },
    { y: 10.7, z: 0.35, rx: 1.86, f: 1.5, b: 1.25, e: 2.4 },
    { y: 11.6, z: 0.35, rx: 1.82, f: 1.5, b: 1.15, e: 2.4 },
    { y: 12.6, z: 0.3, rx: 1.9, f: 1.72, b: 1.2, e: 2.4 },
    { y: 13.7, z: 0.2, rx: 1.98, f: 1.85, b: 1.35, e: 2.5 },
    { y: 14.8, z: 0.1, rx: 1.95, f: 1.6, b: 1.35, e: 2.4 },
    { y: 15.5, z: 0.05, rx: 1.35, f: 1.05, b: 1.1 },
  ], { fold: trunkFolds });
  const trunk = part('Trunk', chain([['Spine2', 99, 0], ['Spine1', 13.2, 0.7], ['Spine', 11.8, 0.7], ['Pelvis', 10.6, 0.6]]));
  sleeve(torso, 8.45, 14.9, M.suit, { parent: trunk, sides: 40 });
  sleeve(torso, 14.7, 15.5, M.dark, { parent: trunk, sides: 32, h: 0.04 });
  const neck = part('NeckRing', chain([['Head', 99, 0], ['Neck', 16.1, 0.3], ['Spine2', 15.6, 0.3]]));
  sleeve(around([{ y: 15.1, z: 0.05, rx: 0.95, f: 0.95, b: 0.95 }, { y: 15.8, z: 0.15, rx: 0.78, f: 0.78, b: 0.78 }, { y: 16.2, z: 0.2, rx: 0.74, f: 0.74, b: 0.78 }], { fold: (a, y) => 0.03 * Math.sin(y * 24) }), 15.1, 16.12, M.dark, { parent: neck, step: 0.06, sides: 32 });

  // Belly plate and its frame, spine plate behind.
  const belly = part('Belly', chain([['Spine1', 99, 0], ['Spine', 11.8, 0.6]]));
  const bellyLine = (g, dy = 0) => mirror([[27 - g, 13.35 - g * 0.05 + dy], [41 - g, 12.55], [35 - g, 11.6], [28 - g, 10.95]]);
  wrap(torso, bellyLine(0), -0.05, 0.12, M.light, { parent: belly, round: 0.06 });
  wrap(torso, bellyLine(5), 0.05, 0.17, M.dark, { parent: belly, round: 0.02 });
  wrap(torso, bellyLine(7), 0.05, 0.27, M.olive, { parent: belly, round: 0.12 });
  for (const s of [1, -1]) for (const [a, y] of [[36, 12.45], [31.5, 11.6], [25, 13.05]]) bolt(torso, s * a, y, 0.13, M.steel, belly, 0.04);
  const spineLine = (g) => [[180 - 15 + g, 13.4 - g * 0.05], [180 - 36 + g, 11.4], [180 - 30 + g, 10.9], [180 + 30 - g, 10.9], [180 + 36 - g, 11.4], [180 + 15 - g, 13.4 - g * 0.05]];
  wrap(torso, spineLine(-6), -0.05, 0.1, M.light, { parent: belly });
  wrap(torso, spineLine(0), 0.02, 0.15, M.dark, { parent: belly, round: 0.02 });
  wrap(torso, spineLine(2), 0.02, 0.24, M.olive, { parent: belly, round: 0.1 });

  // MARK: Pelvis and belt

  const hips = part('Hips', 'Pelvis');
  const pubis = mirror([[22, 10.95], [22, 10.1], [16, 9.3], [9, 8.95]]);
  wrap(torso, pubis.map(([a, y]) => [a * 1.18, y - (y < 9.5 ? 0.06 : 0)]), -0.05, 0.1, M.light, { parent: hips });
  wrap(torso, pubis, 0.05, 0.22, M.olive, { parent: hips, round: 0.1 });
  wrap(torso, mirror([[19, 9.92], [19, 9.86]]), 0.18, 0.235, M.dark, { parent: hips, round: 0 });
  pad(torso, [[132, 10.6], [136, 9.9], [150, 9.2], [166, 8.85], [194, 8.85], [210, 9.2], [224, 9.9], [228, 10.6]], -0.1, (a, y) => 0.12 + 0.14 * smooth(9.9, 9.2, y), M.suit, { parent: hips, round: 0.1 });
  const seat = [[180 - 34, 10.95], [180 - 22, 10.25], [180 - 12, 9.95], [180 + 12, 9.95], [180 + 22, 10.25], [180 + 34, 10.95]];
  wrap(torso, seat.map(([a, y]) => [180 + (a - 180) * 1.25, y - 0.13]), -0.04, 0.19, M.light, { parent: hips });
  wrap(torso, seat, 0.1, 0.27, M.olive, { parent: hips, round: 0.08 });
  for (const s of [1, -1]) for (const a of [14, 22]) bolt(torso, 180 + s * a, a === 14 ? 10.0 : 10.35, 0.19, M.steel, hips, 0.035);

  const belt = around([{ y: 10.4, z: 0.38, rx: 1.93, f: 1.6, b: 1.3, e: 2.4 }, { y: 11.8, z: 0.38, rx: 1.93, f: 1.6, b: 1.3, e: 2.4 }]);
  const band = (a0, a1, y0, y1) => [[a0, y0], [a1, y0], [a1, y1], [a0, y1]];
  wrap(belt, band(-60, 60, 10.72, 11.42), -0.02, 0.14, M.light, { parent: hips, round: 0.04 });
  wrap(belt, band(140, 220, 10.7, 11.45), -0.02, 0.27, M.light, { parent: hips, round: 0.04 });
  // Buckle, its two keepers and the slots.
  wrap(belt, band(-8, 8, 10.62, 11.52), 0.1, 0.4, M.light, { parent: hips, round: 0.06 });
  wrap(belt, band(-5.5, 5.5, 10.74, 11.4), 0.36, 0.45, M.armour, { parent: hips, round: 0.03 });
  for (const s of [1, -1]) {
    wrap(belt, band(s * 9.5, s * 19, 10.6, 11.54), 0.1, 0.36, M.light, { parent: hips, round: 0.07 });
    wrap(belt, band(s * 13.2, s * 15.4, 10.86, 11.56), 0.3, 0.375, M.dark, { parent: hips, round: 0 });
    wrap(belt, band(s * 27, s * 28.6, 10.78, 11.36), 0.1, 0.155, M.yellow, { parent: hips, round: 0 });
    for (let i = 0; i < 4; i++) wrap(belt, [[s * 29.4, 10.8 + i * 0.15], [s * 31.6, 10.88 + i * 0.15], [s * 31.6, 10.94 + i * 0.15], [s * 29.4, 10.86 + i * 0.15]], 0.1, 0.155, M.yellow, { parent: hips, round: 0 });
    // Padded hip pouches, front to back.
    const pouch = [[s * 37, 10.62], [s * 40, 11.6], [s * 44, 11.68], [s * 100, 11.7], [s * 146, 11.66], [s * 153, 11.4], [s * 162, 10.72], [s * 158, 10.58], [s * 100, 10.52], [s * 44, 10.5]];
    pad(belt, pouch, 0.02, 0.3, M.navy, { parent: hips });
    const inner = [[s * 43, 10.75], [s * 46, 11.45], [s * 74, 11.5], [s * 78, 11.4], [s * 78, 10.72], [s * 74, 10.65]];
    pad(belt, inner, 0.2, 0.4, M.navy, { parent: hips, round: 0.1 });
    pad(belt, [[s * 84, 10.72], [s * 84, 11.5], [s * 128, 11.5], [s * 128, 10.72]], 0.2, 0.37, M.navy, { parent: hips, round: 0.08 });
    pad(belt, [[s * 133, 10.8], [s * 133, 11.48], [s * 144, 11.45], [s * 153, 10.8]], 0.2, 0.36, M.navy, { parent: hips, round: 0.07 });
    wrap(belt, [[s * 54, 10.68], [s * 58, 11.48], [s * 61, 11.48], [s * 57, 10.68]], 0.3, 0.425, M.web, { parent: hips, round: 0.01 });
  }

  // MARK: Chest

  const chest = part('Chest', 'Spine2');
  const front = around([
    { y: 12.4, z: 0, p: [[0, 1.98], [0.95, 1.98], [1.85, 1.35], [2.12, 0.5], [2.1, -0.5], [1.2, -1.2], [0, -1.3]] },
    { y: 13.3, z: 0, p: [[0, 2.26], [1.0, 2.26], [1.9, 1.5], [2.16, 0.55], [2.14, -0.5], [1.2, -1.3], [0, -1.4]] },
    { y: 14.5, z: 0, p: [[0, 2.24], [1.08, 2.24], [1.9, 1.52], [2.14, 0.6], [2.12, -0.5], [1.2, -1.3], [0, -1.4]] },
    { y: 15.0, z: 0, p: [[0, 1.95], [1.02, 1.95], [1.84, 1.38], [2.08, 0.55], [2.06, -0.5], [1.2, -1.3], [0, -1.4]] },
    { y: 15.5, z: 0, p: [[0, 1.5], [0.8, 1.5], [1.6, 1.1], [1.92, 0.45], [1.9, -0.5], [1.2, -1.3], [0, -1.4]] },
    { y: 15.9, z: 0, p: [[0, 1.2], [0.55, 1.2], [1.3, 0.9], [1.72, 0.35], [1.7, -0.5], [1.1, -1.2], [0, -1.3]] },
  ], { flat: true, size: 2.2 });
  const breast = mirror([[23, 14.52], [44, 14.92], [54, 15.12], [66, 14.9], [70, 14.2], [68, 13.4], [57, 12.98], [47, 12.72], [38, 12.72], [31, 13.3], [24, 13.58]]);
  wrap(front, breast, -0.12, 0.14, M.armour, { parent: chest, round: 0.05, cell: 0.2 });
  // Lower lip and the flaps beside the belly plate.
  wrap(front, mirror([[25, 13.72], [32, 13.42], [40, 12.84], [44, 12.86], [35, 13.55], [27, 13.86]]), 0.12, 0.2, M.armour, { parent: chest, round: 0.03 });
  for (const s of [1, -1]) {
    wrap(front, [[s * 41, 12.62], [s * 55, 12.9], [s * 55, 13.42], [s * 46, 13.6], [s * 37, 13.12]], 0.1, 0.19, M.armour, { parent: chest, round: 0.04 });
    webbing(front, s * 38, s * 61, 14.5, 0.36, 2, M.navy, { h: 0.14, parent: chest });
    webbing(front, s * 38.5, s * 60, 13.98, 0.36, 2, M.navy, { h: 0.14, parent: chest });
    wrap(front, [[s * 50, 13.52], [s * 61, 13.62], [s * 61, 13.7], [s * 50, 13.6]], 0.13, 0.155, M.yellow, { parent: chest, round: 0 });
    for (let i = 0; i < 3; i++) wrap(front, [[s * 50, 13.42 - i * 0.07], [s * (60 - i * 2), 13.51 - i * 0.07], [s * (60 - i * 2), 13.54 - i * 0.07], [s * 50, 13.45 - i * 0.07]], 0.13, 0.15, M.light, { parent: chest, round: 0 });
    for (const [a, y] of [[21, 14.36], [48, 14.86], [66, 14.7], [65, 13.5], [36, 13.0]]) bolt(front, s * a, y, 0.14, M.steel, chest, 0.06);
    // Thin joint line in the plate.
    wrap(front, [[s * 27, 13.95], [s * 27, 14.45], [s * 27.7, 14.45], [s * 27.7, 13.95]], 0.12, 0.146, M.dark, { parent: chest, round: 0 });
    // Strap of metal from the breast plate over the armhole to the backpack.
    tube([[1.72, 14.75, 1.42], [1.95, 15.25, 0.95], [1.92, 15.62, 0.3], [1.85, 15.72, -0.35], [1.7, 15.45, -1.05]].map(([x, y, z]) => [s * x, y, z]), 0.24, M.armour, { parent: chest, flat: [0.95, 0.42], sides: 10, dome: false, crease: 30 });
    bolt(around([{ y: 14, rx: 2.06, f: 2, b: 2 }, { y: 17, rx: 2.06, f: 2, b: 2 }]), s * 92, 15.7, -0.02, M.steel, chest, 0.07);
    // Padded collar roll, from the throat over the shoulder to the back.
    tube([[0.72, 14.85, 1.62], [1.02, 15.4, 1.3], [1.22, 15.85, 0.75], [1.3, 16.08, 0.05], [1.2, 16.1, -0.7], [0.8, 15.95, -1.2]].map(([x, y, z]) => [s * x, y, z]), (t) => 0.36 + 0.07 * Math.sin(t * Math.PI), M.navy, { parent: chest, wrinkle: 0.035, sides: 14 });
  }
  // Collar plate with its tag and grip.
  const collar = mirror([[31, 14.62], [34, 15.0], [27, 15.42]]);
  wrap(front, collar, -0.1, 0.24, M.armour, { parent: chest, round: 0.06, cell: 0.15 });
  wrap(front, mirror([[19, 14.72], [23, 15.0], [20, 15.3]]), 0.2, 0.31, M.armour, { parent: chest, round: 0.04, cell: 0.15 });
  wrap(front, mirror([[17, 14.72], [15, 14.86]]), 0.28, 0.4, M.armour, { parent: chest, round: 0.03 });
  for (let i = 0, a = -8; i < 13; i++) { const w = [0.5, 0.9, 0.4, 0.7][i % 4]; wrap(front, band(a, a + w, 15.1, 15.22), 0.3, 0.318, M.suit, { parent: chest, round: 0 }); a += w + 0.55; }
  wrap(front, band(-5, 5, 15.0, 15.05), 0.3, 0.318, M.yellow, { parent: chest, round: 0 });
  for (const s of [1, -1]) for (const [a, y] of [[19, 14.8], [18, 15.24], [29, 14.95]]) bolt(front, s * a, y, a > 25 ? 0.24 : 0.31, M.steel, chest, 0.045);

  // Lamps on the ribs, with their pod and the hoses to the back.
  for (const s of [1, -1]) {
    const pod = stand(torso, s * 53, 12.45, 0.08, belly, s * 0.16);
    const oct = (w, h, c) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];
    prism(oct(0.52, 0.62, 0.14), -0.25, 0.42, M.light, { parent: pod, bevel: 0.1, radius: 0.05 });
    prism(oct(0.34, 0.44, 0.07).map(([x, y]) => [x + s * 0.1, y]), 0.38, 0.47, M.light, { parent: pod, bevel: 0.03 });
    for (const y of [0.36, -0.36]) cylinder(0.035, 0.05, s * 0.1, y, 0.47, M.steel, 'z', { parent: pod, segments: 8 });
    // Lamp on the inner edge, looking forward.
    const lamp = new THREE.Group();
    lamp.position.set(s * -0.5, 0, 0.22); lamp.rotation.y = s * -0.72;
    pod.add(lamp);
    prism(oct(0.23, 0.62, 0.14), -0.16, 0.13, M.dark, { parent: lamp, bevel: 0.04 });
    prism(oct(0.17, 0.56, 0.11), 0.05, 0.17, M.amber, { parent: lamp, bevel: 0.03 });
    for (const y of [0.33, -0.33]) box(0.42, 0.05, 0.05, 0, y, 0.17, M.dark, { parent: lamp, turn: [0, 0, s * 0.6] });
    for (const [y, r] of [[12.95, 0.06], [12.78, 0.1], [12.56, 0.1], [12.34, 0.1], [12.17, 0.06]]) {
      tube(Array.from({ length: 6 }, (_, i) => torso.at(s * (62 + i * 11), y + i * 0.05, 0.08)), r, r < 0.08 ? M.steel : M.dark, { parent: belly, sides: 8, step: 0.2, wrinkle: 0 });
    }
  }

  // Torch on the left of the chest, lit from the app.
  {
    const torch = group('', 1.65, 14.1, 0, chest);
    cylinder(0.2, 0.62, 0, 0, 2.2, M.dark, 'z', { parent: torch, segments: 20 });
    for (const z of [2.0, 2.16, 2.32]) cylinder(0.225, 0.06, 0, 0, z, M.steel, 'z', { parent: torch, segments: 20 });
    lathe([[0.15, 2.5], [0.2, 2.62], [0.24, 2.6], [0.24, 2.44], [0.19, 2.4]].reverse(), 0, 0, 0, M.armour, 'z', { parent: torch, segments: 24, crease: 30 });
    cylinder(0.17, 0.06, 0, 0, 2.55, M.torch, 'z', { parent: torch, segments: 24 });
    box(0.3, 0.16, 0.4, 0, -0.22, 2.05, M.armour, { parent: torch });
  }

  // MARK: Backpack

  const pack = around([
    { y: 12.15, z: -0.6, p: [[0, 0.1], [1.2, 0.1], [1.55, -0.6], [1.35, -1.1], [0.75, -1.35], [0, -1.4]] },
    { y: 12.9, z: -0.6, p: [[0, 0.1], [1.7, 0.1], [2.15, -0.6], [1.6, -1.4], [0.8, -1.76], [0, -1.8]] },
    { y: 13.8, z: -0.6, p: [[0, 0.1], [1.75, 0.1], [2.18, -0.6], [1.6, -1.6], [0.85, -2.06], [0, -2.1]] },
    { y: 14.4, z: -0.6, p: [[0, 0.1], [1.7, 0.1], [2.08, -0.6], [1.55, -1.62], [0.85, -2.1], [0, -2.15]] },
    { y: 15.4, z: -0.6, p: [[0, 0], [1.6, 0], [1.88, -0.65], [1.42, -1.4], [0.8, -1.82], [0, -1.87]] },
    { y: 16.2, z: -0.7, p: [[0, -0.35], [1.2, -0.35], [1.45, -0.75], [1.1, -1.2], [0.66, -1.52], [0, -1.58]] },
    { y: 16.75, z: -0.85, p: [[0, -0.7], [0.6, -0.7], [0.75, -0.9], [0.6, -1.12], [0.36, -1.3], [0, -1.34]] },
  ], { flat: false, size: 1.7 });
  sleeve(pack, 13.42, 16.75, M.armour, { parent: chest, sides: 56, step: 0.14, crease: 45 });
  for (const s of [1, -1]) {
    // Lower wings around the spine plate.
    wrap(pack, [[180 - s * 13, 13.5], [180 - s * 34, 12.2], [180 - s * 62, 12.2], [180 - s * 88, 12.9], [180 - s * 88, 13.5]], -0.5, 0.0, M.armour, { parent: chest, round: 0.06, cell: 0.2 });
    wrap(pack, [[180 - s * 15, 13.38], [180 - s * 35, 12.32], [180 - s * 41, 12.34], [180 - s * 22, 13.38]], -0.03, 0.07, M.armour, { parent: chest, round: 0.03 });
    wrap(pack, [[180 - s * 17, 14.0], [180 - s * 45, 14.0], [180 - s * 54, 14.3], [180 - s * 62, 15.3], [180 - s * 66, 15.3], [180 - s * 60, 14.1], [180 - s * 47, 13.72], [180 - s * 24, 13.72]], -0.03, 0.12, M.armour, { parent: chest, round: 0.04, cell: 0.15 });
    for (const [a, y, h] of [[28, 13.2, 0.0], [41, 12.55, 0.0], [52, 14.02, 0.12], [64, 15.2, 0.12], [24, 13.85, 0.12], [72, 13.3, 0]]) bolt(pack, 180 - s * a, y, h, M.steel, chest, 0.06);
    wrap(pack, [[180 - s * 46, 12.6], [180 - s * 47.2, 12.6], [180 - s * 35, 13.3], [180 - s * 33.8, 13.3]], -0.02, 0.018, M.suit, { parent: chest, round: 0 });
    pad(pack, [[180 - s * 74, 15.25], [180 - s * 92, 15.25], [180 - s * 92, 15.65], [180 - s * 74, 15.65]], -0.1, 0.18, M.navy, { parent: chest, round: 0.12 });
  }
  // Raised middle, wider at the top; handle slot, plain triangle mark.
  const hump = [[180 - 26, 14.12], [180 - 21, 14.0], [180 + 21, 14.0], [180 + 26, 14.12], [180 + 45, 15.8], [180 + 40, 16.55], [180 - 40, 16.55], [180 - 45, 15.8]];
  wrap(pack, hump, -0.05, 0.13, M.armour, { parent: chest, round: 0.1, cell: 0.13, crease: 55 });
  const slot = (g) => [[180 - 18 + g * 6, 15.98 + g * 0.1], [180 + 18 - g * 6, 15.98 + g * 0.1], [180 + 23 - g * 6, 16.12], [180 + 18 - g * 6, 16.32 - g * 0.1], [180 - 18 + g * 6, 16.32 - g * 0.1], [180 - 23 + g * 6, 16.12]];
  wrap(pack, slot(0), 0.1, 0.18, M.armour, { parent: chest, round: 0.03, cell: 0.15 });
  wrap(pack, slot(0.5), 0.15, 0.187, M.dark, { parent: chest, round: 0, cell: 0.15 });
  const stroke = (p, q, w) => { const d = [(q[0] - p[0]) / 34, q[1] - p[1]], l = Math.hypot(...d), n = [(-d[1] / l) * w * 34, (d[0] / l) * w]; return [[p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]]; };
  for (const [p, q] of [[[180, 15.72], [192.5, 15.02]], [[180, 15.72], [167.5, 15.02]], [[169, 15.0], [177, 15.0]], [[183, 15.0], [191, 15.0]]]) wrap(pack, stroke(p, q, 0.03), 0.1, 0.142, M.red, { parent: chest, round: 0, cell: 0.12 });
  wrap(pack, [[180 - 12, 13.62], [180 + 12, 13.62], [180 + 9, 13.8], [180 - 9, 13.8]], 0, 0.1, M.armour, { parent: chest, round: 0.03 });
  for (let i = 0, a = 172; i < 13; i++) { const w = [0.6, 1.1, 0.5, 0.8][i % 4]; wrap(pack, band(a, a + w, 13.48, 13.57), -0.01, 0.015, M.suit, { parent: chest, round: 0 }); a += w + 0.6; }

  // MARK: Helmet

  const helmet = part('Helmet', 'Head');
  const C = [0, 17.35, 0.42];
  const skull = globe({ c: C, rx: 1.02, up: 1.14, down: 1.35, front: 1.4, back: 1.28, e: 2.25 });
  const grid = (g, l0, l1, s0, s1) => [[l0, s0], [l1, s0], [l1, s1], [l0, s1]];
  // Inner shell.
  {
    const rings = [];
    for (let i = 0; i <= 16; i++) { const s = -84 + (168 * i) / 16; rings.push(Array.from({ length: 28 }, (_, j) => skull.at((j / 28) * 360, s, -0.06))); }
    K.skin(rings, M.dark, { parent: helmet, crease: 60 });
  }
  // Forehead dome, lower edge arched over the nose.
  const both = (p) => [...p, ...[...p].reverse().map(([l, s]) => [l, -s])];
  const domeLine = both([[4, 5], [-1, 10], [-10, 17], [-17, 28], [-19, 42], [-14, 55], [2, 63], [20, 66], [44, 62], [66, 52], [82, 38], [90, 22]]);
  wrap(skull, domeLine, 0.0, 0.13, M.armour, { parent: helmet, cell: 0.1, round: 0.05, crease: 50 });
  // Rim folded under the dome's lower edge.
  for (const s of [1, -1]) {
    wrap(skull, [[2, s * 4], [-3, s * 10], [-12, s * 17], [-19, s * 28], [-21, s * 42], [-16, s * 56], [-9, s * 56], [-13, s * 42], [-11, s * 28], [-4, s * 17], [4, s * 11], [9, s * 4]], 0.08, 0.17, M.armour, { parent: helmet, cell: 0.1, round: 0.03 });
    for (const [l, d] of [[60, 53], [22, 63], [-10, 52], [-2, 14]]) bolt(skull, l, s * d, 0.13, M.steel, helmet, 0.035);
  }
  // Three light slits, set in dark wells.
  const slit = (l0, s0, l1, s1, w, mat, h0, h1) => { const d = [l1 - l0, s1 - s0], n = Math.hypot(...d), u = [(-d[1] / n) * w, (d[0] / n) * w], e = [(d[0] / n) * w, (d[1] / n) * w]; wrap(skull, [[l0 - u[0], s0 - u[1]], [l0 - e[0], s0 - e[1]], [l0 + u[0], s0 + u[1]], [l1 + u[0], s1 + u[1]], [l1 + e[0], s1 + e[1]], [l1 - u[0], s1 - u[1]]], h0, h1, mat, { parent: helmet, cell: 0.1, round: 0 }); };
  for (const [a, b, c, d] of [[25, 0, 39, 0], [16, 6, 10.5, 15], [16, -6, 10.5, -15]]) {
    slit(a, b, c, d, 1.9, M.dark, 0.08, 0.138);
    slit(a + (c - a) * 0.1, b + (d - b) * 0.1, c - (c - a) * 0.1, d - (d - b) * 0.1, 1.05, M.amber, 0.1, 0.152);
  }
  // Crest from the forehead to the fin at the back, yellow line along it.
  wrap(skull, both([[62, 9], [68, 12], [112, 13], [118, 10]]), 0.1, 0.24, M.armour, { parent: helmet, cell: 0.12, round: 0.05 });
  for (const s of [1, -1]) wrap(skull, [[59, s * 10], [66, s * 13.6], [100, s * 14.6], [100, s * 13.4], [67, s * 12.4], [60.5, s * 9.4]], 0.11, 0.15, M.yellow, { parent: helmet, cell: 0.12, round: 0 });
  wrap(skull, both([[58.5, 9.6], [60.5, 9.6]]), 0.11, 0.15, M.yellow, { parent: helmet, cell: 0.12, round: 0 });
  {
    const [x, y, z] = skull.at(116, 0, 0.27);
    const fin = group('', x, y, z, helmet); fin.rotation.x = -0.1;
    prism([[-0.3, -0.16], [0.3, -0.16], [0.24, 0.1], [0.14, 0.16], [-0.14, 0.16], [-0.24, 0.1]], -0.16, 0.36, M.armour, { parent: fin, bevel: 0.05 });
    box(0.36, 0.14, 0.05, 0, -0.03, -0.17, M.dark, { parent: fin });
    cylinder(0.07, 0.44, 0, -0.04, -0.2, M.steel, 'x', { parent: fin, segments: 12 });
    for (const s of [1, -1]) cylinder(0.09, 0.06, s * 0.27, 0.0, -0.05, M.steel, 'x', { parent: fin, segments: 12 });
  }
  // Rear shell: a thick light band over a dark nape guard.
  {
    // Profile seen from the side, [z, y], drawn across the head and closed at the ears.
    const profile = [[0.62, 18.22, 0.1], [0.1, 18.47, 0.3], [-0.55, 18.36, 0.3], [-0.98, 18.0, 0.18], [-0.9, 17.6, 0.12], [-0.3, 17.5, 0.2], [0.34, 17.34, 0.12], [0.56, 17.62, 0.12]];
    const cut = (x, k, dy, back = 0) => rounded(profile.map(([z, y, r]) => [(-0.1 + (z + 0.1) * k) * 1 + back, 17.85 + (y - 17.85) * k + dy, r * k]), 0.1, 3).map(([z, y]) => [x, y, z]);
    const steps = [[1.33, 0.4, -0.16, 0.05], [1.31, 0.58, -0.14, 0.05], [1.24, 0.76, -0.1, 0.04], [1.08, 0.9, -0.04, 0.02], [0.8, 0.99, 0.02, 0], [0.42, 1.04, 0.07, 0], [0, 1.05, 0.09, 0]];
    K.skin([...steps, ...steps.slice(0, -1).reverse().map(([x, ...o]) => [-x, ...o])].map((o) => cut(...o)), M.light, { parent: helmet, crease: 62 });
  }
  wrap(skull, both([[171, 14], [169, 42], [158, 66], [160, 76], [186, 74], [205, 56], [214, 30], [216, 10]]), 0.0, 0.15, M.armour, { parent: helmet, cell: 0.13, round: 0.05 });
  wrap(skull, both([[164, 11], [174, 13], [174, 9]]), 0.1, 0.24, M.dark, { parent: helmet, round: 0.02 });
  wrap(skull, [[184, -6], [184, 6], [194, 0]].map(([l, s]) => [l, s]), 0.13, 0.165, M.yellow, { parent: helmet, round: 0, cell: 0.1 });
  for (let i = 0; i < 3; i++) wrap(skull, grid(0, 176 + i * 2.2, 177.1 + i * 2.2, -7 + i, 7 - i), 0.13, 0.158, M.suit, { parent: helmet, round: 0 });
  for (const s of [1, -1]) {
    for (const [l, d] of [[150, 64], [146, 67]]) wrap(skull, grid(0, l - 1.2, l + 1.2, s * d, s * (d + 1.8)), 0.2, 0.33, M.dark, { parent: helmet, round: 0 });
    bolt(skull, 176, s * 30, 0.15, M.steel, helmet, 0.035);
    // Soft triangular ports low on the nape.
    pad(skull, [[188, s * 40], [186, s * 58], [200, s * 52], [208, s * 40], [204, s * 32]], 0.1, 0.23, M.light, { parent: helmet, round: 0.07 });
  }

  // Lower mask: jaw shells, dark breather, chin cap.
  const jaw = globe({ c: [0, 16.75, 0.5], rx: 1.14, up: 1, down: 1.0, front: 1.18, back: 1.2, e: 2.3, shape: (l, s) => 1 + 0.17 * Math.max(0, Math.cos((s * Math.PI) / 70)) * (Math.abs(s) < 35 ? 1 : 0) * smooth(-75, -45, l) * smooth(30, 0, l) });
  {
    const rings = [];
    for (let i = 0; i <= 16; i++) { const s = -82 + (164 * i) / 16; rings.push(Array.from({ length: 28 }, (_, j) => jaw.at((j / 28) * 360, s, -0.09))); }
    K.skin(rings, M.dark, { parent: helmet, crease: 60 });
  }
  for (const s of [1, -1]) {
    // Jaw side, rising to the ear.
    wrap(jaw, [[-62, s * 8], [-50, s * 14], [-40, s * 16], [-31, s * 21], [-26, s * 31], [-16, s * 44], [-1, s * 55], [14, s * 66], [30, s * 76], [-20, s * 80], [-70, s * 74], [-88, s * 50], [-86, s * 20], [-74, s * 7]], -0.08, 0.09, M.light, { parent: helmet, cell: 0.12, round: 0.06 });
    wrap(jaw, [[-56, s * 30], [-42, s * 36], [-32, s * 48], [-40, s * 58], [-60, s * 50], [-66, s * 36]], 0.05, 0.14, M.armour, { parent: helmet, cell: 0.12, round: 0.03 });
    wrap(jaw, [[-49, s * 41], [-43.5, s * 45], [-49, s * 48]], 0.13, 0.158, M.yellow, { parent: helmet, round: 0 });
    // Ear pad: a long shallow dish over the side.
    const ear = group('', s * 1.1, 16.98, 0.12, helmet);
    ear.rotation.set(0.62, s * -0.12, s * -0.06, 'YXZ');
    const dish = lathe([[0, 0.17], [0.32, 0.16], [0.47, 0.12], [0.55, 0.04], [0.57, -0.06], [0.57, -0.2]].reverse(), 0, 0, 0, M.armour, 'x', { parent: ear, segments: 36, crease: 60 });
    dish.scale.set(1.0, s, 1.55);
    const rim = lathe([[0.57, -0.2], [0.63, -0.18], [0.66, -0.08], [0.63, 0.02], [0.57, 0.03]], 0, 0, 0, M.light, 'x', { parent: ear, segments: 36, crease: 60 });
    rim.scale.set(1.0, s, 1.5);
    for (const [y, z] of [[0.1, 0.62], [-0.2, 0.2], [0.24, -0.5]]) cylinder(0.035, 0.06, s * 0.15, y, z, M.steel, 'x', { parent: ear, segments: 8 });
    // Piston along the cheek, under the dome.
    const from = skull.at(-31, s * 27, 0.14), to = skull.at(-12, s * 62, 0.12);
    const mid = (t) => from.map((v, i) => v + (to[i] - v) * t);
    tube([from, to], 0.075, M.dark, { parent: helmet, straight: true, sides: 12 });
    tube([mid(0.2), mid(0.52)], 0.115, M.steel, { parent: helmet, straight: true, sides: 14, dome: false });
    tube([mid(0.3), mid(0.34)], 0.12, M.yellow, { parent: helmet, straight: true, sides: 14, dome: false, step: 0.03 });
    tube([mid(0.6), mid(0.68)], 0.12, M.light, { parent: helmet, straight: true, sides: 14, dome: false, step: 0.05 });
    tube([mid(0.75), mid(0.95)], 0.1, M.armour, { parent: helmet, straight: true, sides: 14, dome: false });
    // Cheek light and valve.
    wrap(jaw, [[16, s * 14], [12, s * 26], [4, s * 40], [-6, s * 47], [-17, s * 41], [-28, s * 27], [-32, s * 16], [-10, s * 12.5]], -0.06, 0.05, M.metal, { parent: helmet, cell: 0.12, round: 0.03 });
    wrap(jaw, [[-5, s * 15], [2, s * 26], [-15, s * 28], [-20, s * 20]], 0.02, 0.12, M.armour, { parent: helmet, round: 0.02, cell: 0.1 });
    wrap(jaw, [[-7.5, s * 17.5], [-2.5, s * 24.5], [-12.5, s * 25.5], [-16, s * 20.5]], 0.09, 0.145, M.amber, { parent: helmet, round: 0, cell: 0.1 });
    const valve = stand(jaw, -31, s * 19, 0.06, helmet);
    lathe([[0, 0.05], [0.06, 0.05], [0.06, 0.11], [0.1, 0.11], [0.12, 0.05], [0.12, -0.06]].reverse(), 0, 0, 0, M.steel, 'z', { parent: valve, segments: 16 });
    // Breather ribs beside the nose.
    for (let i = 0; i < 4; i++) wrap(jaw, [[20 - i * 11, s * (3.5 + i * 0.5)], [17 - i * 11, s * (10 + i * 0.6)], [13 - i * 11, s * (10 + i * 0.6)], [15 - i * 11, s * (3.5 + i * 0.5)]], -0.06, 0.03, M.armour, { parent: helmet, round: 0.015, cell: 0.1 });
  }
  wrap(jaw, both([[34, 2.4], [-20, 3.2], [-26, 4.5]]), -0.05, 0.12, M.armour, { parent: helmet, round: 0.04, cell: 0.1 });
  // Chin cap.
  wrap(jaw, both([[-26, 5], [-34, 11], [-40, 18], [-60, 18], [-76, 13]]), -0.05, 0.15, M.light, { parent: helmet, round: 0.06, cell: 0.1 });
  wrap(jaw, both([[-42, 12], [-57, 13], [-66, 9]]), 0.12, 0.2, M.light, { parent: helmet, round: 0.04, cell: 0.1 });
  wrap(jaw, both([[-37, 8], [-39, 8]]), 0.13, 0.156, M.dark, { parent: helmet, round: 0 });

  // MARK: Head

  buildHead(K, M, part('Face', 'Head'), neck, { around });

  // MARK: Arm

  const sleeveL = part('SleeveL', (p) => {
    // Along the arm: trunk above the shoulder, then upper arm, forearm.
    const a = at('L_UpperArm').p, b = at('L_Forearm').p, d = b.clone().sub(a), t = p.clone().sub(a).dot(d) / d.length();
    const l = d.length(), low = smooth(l - 0.45, l + 0.45, t), high = smooth(0.5, -0.5, t);
    return [['L_Forearm', low], ['L_Clavicle', high * (1 - low)], ['L_UpperArm', (1 - high) * (1 - low)]].filter((w) => w[1] > 0.002);
  });
  {
    const g = limb(sleeveL, 'L_UpperArm', 'L_Forearm');
    const arm = around([
      { y: -2.95, x: 0.02, z: 0.02, rx: 0.58, f: 0.6, b: 0.6 }, { y: -2.3, x: -0.02, z: -0.04, rx: 0.7, f: 0.68, b: 0.74 },
      { y: -1.5, x: -0.02, rx: 0.68, f: 0.7, b: 0.72 }, { y: -0.6, x: 0, rx: 0.76, f: 0.82, b: 0.82 },
      { y: 0.2, x: -0.05, rx: 0.78, f: 0.88, b: 0.88 }, { y: 0.75, x: -0.25, rx: 0.55, f: 0.6, b: 0.6 },
    ], { fold: folds((y) => 0.04 + 0.05 * smooth(-1.2, -2.3, y), { tight: 6.5, seed: 4 }), size: 0.75 });
    sleeve(arm, -2.95, 0.75, M.suit, { parent: g, sides: 36, step: 0.09 });
  }
  const armL = part('ShoulderL', 'L_UpperArm');
  {
    const g = limb(armL, 'L_UpperArm', 'L_Forearm');
    // Inner cushion: a thick roll over the shoulder, from the front to the back.
    tube([[0.18, -0.75, 0.62], [0.2, -0.25, 0.92], [0.12, 0.5, 0.86], [0.02, 1.08, 0.35], [0.02, 1.1, -0.35], [0.12, 0.55, -0.86], [0.24, -0.25, -0.95], [0.26, -0.85, -0.72]], (t) => 0.34 + 0.05 * Math.sin(t * Math.PI), M.navy, { parent: g, wrinkle: 0.03, sides: 14, up: [1, 0, 0] });
    // Outer padded loop, open at the bottom, held around the actuator.
    const loop = [[1.05, -0.72, 0.36], [1.0, -0.5, 0.72], [0.92, 0.05, 0.98], [0.82, 0.95, 0.96], [0.68, 1.62, 0.74], [0.58, 2.05, 0.4], [0.56, 2.12, 0], [0.58, 2.05, -0.4], [0.68, 1.62, -0.74], [0.82, 0.95, -0.96], [0.92, 0.05, -0.98], [1.0, -0.5, -0.72], [1.05, -0.72, -0.36]];
    tube(loop, 0.27, M.navy, { parent: g, wrinkle: 0.04, sides: 14, up: [1, 0, 0], step: 0.1 });
    // Actuator housing: faceted plate leaning with the loop.
    const plate = group('', 1.12, 0.62, 0, g); plate.rotation.set(0, 0, 0.13);
    const face = (pts, x0, x1, mat, o = {}) => { const m = prism(pts.map(([z, y]) => [-z, y]), x0, x1, mat, { parent: plate, ...o }); m.rotation.y = Math.PI / 2; return m; };
    const sym = (p) => [...p, ...[...p].reverse().map(([z, y]) => [-z, y])];
    face(sym([[0.26, 1.28], [0.3, 0.95], [0.58, 0.62], [0.6, -0.55], [0.34, -1.12], [0.3, -1.3]]), -0.34, 0.16, M.armour, { bevel: 0.08 });
    face(sym([[0.2, 0.78], [0.33, 0.62], [0.36, -0.52], [0.3, -0.6]]), 0.12, 0.3, M.armour, { bevel: 0.05, radius: 0.08 });
    face(sym([[0.25, 0.5], [0.27, -0.4]]), 0.28, 0.33, M.light, { bevel: 0.02, radius: 0.04 });
    face(sym([[0.24, 1.36], [0.22, 1.0], [0.12, 0.9]]), 0.1, 0.24, M.light, { bevel: 0.04, radius: 0.05 });
    for (const s of [1, -1]) {
      face([[s * 0.3, 0.98], [s * 0.52, 0.74], [s * 0.44, 0.52], [s * 0.24, 0.72]], 0.1, 0.26, M.armour, { bevel: 0.05, radius: 0.06 });
      face([[s * 0.42, 0.34], [s * 0.56, 0.34], [s * 0.56, -0.5], [s * 0.42, -0.62]], 0.12, 0.24, M.armour, { bevel: 0.03, radius: 0.04 });
      for (const y of [0.2, -0.08]) cylinder(0.085, 0.16, 0.2, y, s * 0.5, M.steel, 'x', { parent: plate, segments: 14 });
      for (const [y, z] of [[0.42, 0.3], [-0.42, 0.31], [-0.3, 0.5], [1.22, 0.19]]) cylinder(0.04, 0.06, y > 1 ? 0.25 : 0.29, y, s * z, M.steel, 'x', { parent: plate, segments: 8 });
      box(0.03, 0.26, 0.05, 0.245, -0.38, s * 0.49, M.dark, { parent: plate });
    }
    // Generic marks: a yellow tag, two lines.
    box(0.012, 0.05, 0.3, 0.334, -0.26, 0, M.yellow, { parent: plate });
    for (const y of [-0.32, -0.355]) box(0.01, 0.015, 0.3, 0.334, y, 0, M.dark, { parent: plate });
    // Strut down to the elbow pivot.
    face(sym([[0.27, -0.9], [0.2, -1.4], [0.2, -2.35], [0.3, -2.6]]), -0.22, 0.02, M.armour, { bevel: 0.05 });
    face(sym([[0.1, -0.85], [0.085, -2.45]]), 0.0, 0.1, M.light, { bevel: 0.03, radius: 0.03 });
    const pivot = group('', -0.06, -2.72, 0, plate);
    lathe([[0, 0.15], [0.12, 0.15], [0.14, 0.1], [0.27, 0.1], [0.31, 0.06], [0.42, 0.05], [0.45, 0], [0.45, -0.2], [0, -0.2]].reverse(), 0, 0, 0, M.armour, 'x', { parent: pivot, segments: 32, crease: 30 });
    cylinder(0.11, 0.1, 0.17, 0, 0, M.steel, 'x', { parent: pivot, segments: 18 });
    // Hose coupling behind the cushion.
    tube([[0.3, -1.1, -0.74], [0.34, -1.62, -0.78]], 0.2, M.steel, { parent: g, straight: true, sides: 18, dome: false, step: 0.6 });
    for (const y of [-1.16, -1.3, -1.52, -1.6]) tube([[0.305 + (-1.1 - y) * 0.077, y, -0.742 + (y + 1.1) * 0.077], [0.31 + (-1.1 - y) * 0.077, y - 0.06, -0.746 + (y + 1.1) * 0.077]], 0.235, M.steel, { parent: g, straight: true, sides: 18, dome: false, step: 0.05 });
  }
  const foreL = part('ForearmL', 'L_Forearm');
  const armA = limb(foreL, 'L_Forearm', 'L_Hand');
  {
    const g = armA;
    const fore = around([
      { y: -2.45, x: 0.02, rx: 0.46, f: 0.48, b: 0.46 }, { y: -2.0, x: 0.06, rx: 0.56, f: 0.56, b: 0.54 }, { y: -1.2, x: 0.08, rx: 0.68, f: 0.68, b: 0.68 },
      { y: -0.3, x: 0.02, rx: 0.8, f: 0.78, b: 0.8 }, { y: 0.3, x: 0, rx: 0.78, f: 0.76, b: 0.78 },
    ], { fold: folds(0.025, { tight: 5, seed: 9 }), size: 0.8 });
    sleeve(fore, -2.45, 0.3, M.navy, { parent: g, sides: 36, step: 0.1 });
    tube(Array.from({ length: 16 }, (_, i) => fore.at(i * 22.5, 0.28, -0.03)), 0.07, M.navy, { parent: g, closed: true, sides: 10 });
    // Stiff padded cover on the outside, notched for the elbow pivot, flaring at the cuff.
    const cover = around([
      { y: -2.3, x: 0.16, rx: 0.68, f: 0.68, b: 0.64 }, { y: -1.7, x: 0.18, rx: 0.72, f: 0.74, b: 0.72 }, { y: -0.8, x: 0.28, rx: 0.82, f: 0.86, b: 0.84 },
      { y: 0.1, x: 0.4, rx: 0.88, f: 0.94, b: 0.92 }, { y: 0.5, x: 0.44, rx: 0.88, f: 0.94, b: 0.92 },
    ], { size: 0.85 });
    const edge = [[-12, 0.05], [6, 0.34], [38, 0.42], [58, 0.3], [74, -0.12], [90, -0.24], [106, -0.12], [122, 0.3], [146, 0.4], [172, 0.26], [184, 0.0]];
    pad(cover, [...edge, [178, -1.0], [166, -2.1], [150, -2.22], [30, -2.3], [14, -2.15], [-4, -1.0]], -0.1, 0.1, M.navy, { parent: g, round: 0.09, cell: 0.16 });
    tube(edge.map(([a, y]) => cover.at(a, y, 0.02)), 0.15, M.navy, { parent: g, wrinkle: 0.03, sides: 14, step: 0.09 });
    // Sewn seams and the two pleats above the cuff light.
    for (const pts of [[[20, 0.1], [24, -1.0], [36, -1.9]], [[160, 0.1], [156, -1.0], [146, -1.9]]]) tube(pts.map(([a, y]) => cover.at(a, y, 0.1)), 0.022, M.web, { parent: g, sides: 6, step: 0.12 });
    for (const s of [1, -1]) tube([[90 + s * 13, -1.15], [90 + s * 15, -1.6], [90 + s * 11, -1.85]].map(([a, y]) => cover.at(a, y, 0.1)), 0.035, M.web, { parent: g, sides: 8 });
    const lamp = stand(cover, 90, -2.02, 0.1, g);
    prism([[-0.34, -0.06], [-0.28, -0.12], [0.28, -0.12], [0.34, -0.06], [0.4, 0.14], [0.27, 0.1], [-0.27, 0.1], [-0.4, 0.14]], -0.05, 0.05, M.light, { parent: lamp, bevel: 0.02 });
    prism([[-0.22, -0.07], [0.22, -0.07], [0.22, 0.05], [-0.22, 0.05]], 0.03, 0.07, M.white, { parent: lamp, bevel: 0.01 });
    // Hose fitting at the back.
    const fit = stand(cover, 196, -1.05, -0.05, g);
    lathe([[0, 0.34], [0.13, 0.34], [0.17, 0.3], [0.17, 0.2], [0.14, 0.18], [0.14, 0.1], [0.19, 0.08], [0.19, -0.1]].reverse(), 0, 0, 0, M.steel, 'z', { parent: fit, segments: 18, crease: 30 });
  }
  {
    // Hose between them: bends with the elbow.
    root.updateMatrixWorld(true);
    const hose = part('HoseL', (p) => { const t = smooth(elbowY + 0.6, elbowY - 0.6, p.y); return [['L_UpperArm', 1 - t], ['L_Forearm', t]].filter((w) => w[1] > 0.002); });
    const elbowY = at('L_Forearm').p.y;
    const u = sleeveL.children[0], put = (g, p) => new THREE.Vector3(...p).applyMatrix4(g.matrixWorld).toArray();
    tube([put(u, [0.34, -1.5, -0.78]), put(u, [0.4, -2.0, -0.95]), put(armA, [0.42, 0.25, -1.3]), put(armA, [0.36, -0.5, -1.5]), put(armA, [0.2, -1.0, -1.3]), put(armA, [0.0, -1.06, -0.95])], 0.15, M.navy, { parent: hose, wrinkle: 0.05, sides: 14, step: 0.08 });
  }

  // MARK: Hand

  const handL = part('HandL', 'L_Hand');
  {
    const wrist = at('L_Hand').p, knuckle = at('L_Finger2').p, index = at('L_Finger1').p, small = at('L_Finger4').p;
    const y = wrist.clone().sub(knuckle).normalize(), z = index.clone().sub(small); z.addScaledVector(y, -z.dot(y)).normalize();
    const x = y.clone().cross(z); // back of the hand, outward
    const g = new THREE.Group();
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); g.position.copy(wrist); handL.add(g);
    const l = wrist.distanceTo(knuckle);
    const palm = around([
      { y: -l - 0.12, z: 0.0, rx: 0.17, f: 0.42, b: 0.44, e: 2.6 }, { y: -l * 0.7, z: 0.0, rx: 0.25, f: 0.48, b: 0.48, e: 2.6 }, { y: -l * 0.3, rx: 0.28, f: 0.46, b: 0.43, e: 2.4 },
      { y: 0.0, rx: 0.31, f: 0.36, b: 0.36 }, { y: 0.5, rx: 0.42, f: 0.44, b: 0.44 },
    ], { size: 0.4, fold: folds(0.008, { tight: 9 }) });
    sleeve(palm, -l - 0.12, 0.5, M.suit, { parent: g, sides: 28, step: 0.07 });
    wrap(palm, [[-179, -0.02], [179, -0.02], [179, 0.24], [-179, 0.24]], -0.02, 0.06, M.web, { parent: g, round: 0.03, cell: 0.12 });
    // Hand guard: a bent metal plate with a cartridge on it.
    const guard = group('', 0.3, -l * 0.52, 0, g); guard.rotation.z = -0.05;
    const G = around([{ y: -0.8, x: -0.7, rx: 0.86, f: 0.9, b: 0.9 }, { y: -0.45, x: -0.7, rx: 0.78, f: 0.9, b: 0.9 }, { y: 0.6, x: -0.7, rx: 0.74, f: 0.85, b: 0.85 }], { size: 0.85 });
    wrap(G, [[56, -0.62], [62, -0.7], [118, -0.7], [124, -0.62], [122, -0.36], [112, 0.12], [101, 0.4], [79, 0.4], [68, 0.12], [58, -0.36]], 0.02, 0.1, M.armour, { parent: guard, round: 0.03, cell: 0.1 });
    wrap(G, [[62, -0.66], [118, -0.66], [116, -0.46], [64, -0.46]], 0.08, 0.14, M.armour, { parent: guard, round: 0.02, cell: 0.1 });
    wrap(G, [[83, -0.22], [97, -0.22], [97, 0.44], [83, 0.44]], 0.08, 0.112, M.dark, { parent: guard, round: 0, cell: 0.1 });
    lathe([[0, 0.33], [0.075, 0.33], [0.09, 0.3], [0.09, -0.2], [0.07, -0.25], [0, -0.25]].reverse(), 0.17, 0.12, 0, M.steel, 'y', { parent: guard, segments: 18, crease: 30 });
    for (const v of [0.32, -0.06]) lathe([[0.093, 0.02], [0.093, -0.02]].reverse(), 0.17, 0.12 + v * 0.7, 0, M.yellow, 'y', { parent: guard, segments: 18 });
    wrap(G, [[106, -0.36], [112, -0.36], [109, -0.26]], 0.09, 0.115, M.yellow, { parent: guard, round: 0 });
    for (const a of [66, 114]) bolt(G, a, -0.36, 0.1, M.steel, guard, 0.03);
  }
  const fingers = [];
  for (let f = 0; f < 5; f++) for (const j of ['', '1', '2']) {
    const name = `L_Finger${f}${j}`, d = at(name);
    if (!d) continue;
    const g = part(`Finger${f}${j || '0'}L`, name);
    fingers.push(g.name);
    const next = at(`L_Finger${f}${j ? '2' : '1'}`);
    const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(d.q);
    const length = j === '2' ? (f === 0 ? 0.3 : 0.24) : next.p.distanceTo(d.p);
    const r = ([0.155, 0.128, 0.132, 0.125, 0.112][f]) * (j === '' ? 1.08 : j === '1' ? 1 : 0.92);
    const p = (t) => d.p.clone().addScaledVector(axis, t * length).toArray();
    tube([p(0), p(0.5), p(1)], (t) => r * (1 - 0.1 * Math.sin(t * Math.PI)), M.suit, { parent: g, sides: 12, step: 0.09 });
    if (f && j !== '2') tube([p(0.28), p(0.72)], r * 1.09, M.web, { parent: g, sides: 12, straight: true, dome: false, step: 0.1 });
    if (f === 0 && j === '1') {
      // Small guard over the thumb.
      const S = around([{ y: -0.5, rx: 0.2, f: 0.2, b: 0.2 }, { y: 0.5, rx: 0.2, f: 0.2, b: 0.2 }], { size: 0.2 });
      const h = group('', ...p(0.45), g), back = new THREE.Vector3(0.75, 0.1, 0.65);
      const y = axis.clone().negate(); back.addScaledVector(y, -back.dot(y)).normalize();
      h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(back), y, back));
      wrap(S, [[-75, -0.18], [75, -0.18], [60, 0.24], [0, 0.34], [-60, 0.24]], 0, 0.06, M.armour, { parent: h, round: 0.02, cell: 0.09 });
    }
  }

  // MARK: Leg

  const softLeg = (p) => {
    const hip = at('L_Thigh').p.y, knee = at('L_Calf').p.y, foot = at('L_Foot').p.y;
    const a = smooth(knee + 0.5, knee - 0.5, p.y), b = smooth(foot + 0.35, foot - 0.25, p.y), c = smooth(hip + 0.3, hip + 1.3, p.y);
    return [['Pelvis', c], ['L_Thigh', (1 - c) * (1 - a)], ['L_Calf', a * (1 - b)], ['L_Foot', b]].filter((w) => w[1] > 0.002);
  };
  const legL = part('LegL', softLeg);
  const thighL = part('ThighL', 'L_Thigh'), calfL = part('CalfL', 'L_Calf');
  const hipG = limb(legL, 'L_Thigh', 'L_Calf');
  // Trouser leg, from the hip to the knee, tight under the kneepad.
  const thigh = around([
    { y: -4.6, x: 0.02, z: 0.18, rx: 0.86, f: 0.8, b: 0.9 }, { y: -4.0, x: 0, z: 0.16, rx: 0.88, f: 0.86, b: 0.92 },
    { y: -3.5, x: 0.02, z: 0.22, rx: 0.98, f: 1.0, b: 1.0, e: 2.2 }, { y: -2.4, x: 0.08, z: 0.28, rx: 1.12, f: 1.2, b: 1.12, e: 2.2 },
    { y: -1.0, x: 0.08, z: 0.3, rx: 1.2, f: 1.32, b: 1.2, e: 2.2 }, { y: 0.2, x: -0.04, z: 0.28, rx: 1.04, f: 1.28, b: 1.22, e: 2.2 }, { y: 1.45, x: -0.38, z: 0.3, rx: 0.82, f: 1.2, b: 1.12 },
  ], { fold: folds((y) => 0.042 + 0.05 * smooth(-3.2, -3.9, y), { tight: 4.2, seed: 2 }), size: 1.2 });
  sleeve(thigh, -4.6, 1.45, M.navy, { parent: hipG, sides: 36, step: 0.11 });
  {
    const g = limb(thighL, 'L_Thigh', 'L_Calf');
    // Stiff chaps around the front and the outside, with a rolled hem.
    const flap = [[-34, -3.3], [-30, -2.0], [-20, -0.6], [0, 0.5], [40, 1.2], [110, 1.25], [150, 0.6], [160, -0.6], [160, -3.3], [100, -3.42], [40, -3.42]];
    pad(thigh, flap, -0.02, 0.13, M.navy, { parent: g, round: 0.1 });
    tube([[-32, -3.28], [0, -3.38], [40, -3.42], [100, -3.42], [158, -3.3]].flatMap((p, i, all) => (i ? [[(p[0] + all[i - 1][0]) / 2, (p[1] + all[i - 1][1]) / 2], p] : [p])).map(([a, y]) => thigh.at(a, y, 0.06)), 0.1, M.navy, { parent: g, sides: 12, wrinkle: 0.04 });
    tube([[-31, -3.2], [-27, -2.0], [-16, -0.6], [4, 0.36]].map(([a, y]) => thigh.at(a, y, 0.12)), 0.03, M.web, { parent: g, sides: 6 });
    tube([[154, -3.2], [154, -2.0], [152, -0.6]].map(([a, y]) => thigh.at(a, y, 0.12)), 0.03, M.web, { parent: g, sides: 6 });
    // Two padded pouches with webbing: two rows, then three.
    const pouch = (y0, y1, a0, a1, h, rows) => {
      pad(thigh, [[a0, y0 + 0.12], [a0 + 4, y0], [a1 - 4, y0], [a1, y0 + 0.12], [a1, y1 - 0.16], [a1 - 6, y1], [a0 + 6, y1], [a0, y1 - 0.16]], 0.05, h, M.navy, { parent: g, round: 0.15, cell: 0.16 });
      tube([[a0 + 3, y0 + 0.15], [a0 + 3, y1 - 0.18], [a0 + 8, y1 - 0.08], [a1 - 8, y1 - 0.08], [a1 - 3, y1 - 0.18], [a1 - 3, y0 + 0.15]].map(([a, y]) => thigh.at(a, y, h - 0.05)), 0.035, M.web, { parent: g, sides: 6 });
      for (const y of rows) webbing(thigh, a0 + 12, a1 - 10, y, 0.24, 4, M.web, { h: h + 0.02, parent: g });
    };
    pouch(-1.42, 0.12, 28, 128, 0.34, [-0.4, -0.86]);
    pouch(-3.18, -1.56, 24, 126, 0.44, [-1.94, -2.38, -2.82]);
    // Strap and buckle around the inside.
    wrap(thigh, [[158, -1.5], [326, -1.5], [326, -1.28], [158, -1.28]], -0.03, 0.05, M.web, { parent: g, round: 0.015 });
    const buckle = stand(thigh, 318, -1.39, 0.05, g);
    prism([[-0.2, -0.15], [0.2, -0.15], [0.2, 0.15], [-0.2, 0.15]], -0.02, 0.08, M.light, { parent: buckle, bevel: 0.03, radius: 0.04 });
    box(0.2, 0.18, 0.03, 0, 0, 0.09, M.dark, { parent: buckle });
  }
  {
    const g = limb(legL, 'L_Calf', 'L_Foot');
    const calf = around([
      { y: -4.05, x: 0, z: 0.1, rx: 0.62, f: 0.66, b: 0.6 }, { y: -3.7, z: 0.02, rx: 0.72, f: 0.74, b: 0.7, e: 2.2 }, { y: -3.2, z: 0.0, rx: 0.8, f: 0.76, b: 0.84, e: 2.2 }, { y: -2.3, z: -0.02, rx: 0.9, f: 0.78, b: 1.0, e: 2.2 },
      { y: -1.5, z: -0.02, rx: 0.98, f: 0.84, b: 1.06, e: 2.2 }, { y: -0.8, z: 0.04, rx: 0.94, f: 0.86, b: 0.94 }, { y: 0.35, z: 0.1, rx: 0.88, f: 0.84, b: 0.86 },
    ], { fold: folds((y) => 0.034 + 0.05 * smooth(-1.0, -0.4, y) + 0.03 * smooth(-3.0, -3.8, y), { tight: 4.6, seed: 6 }), size: 0.95 });
    sleeve(calf, -4.05, 0.35, M.navy, { parent: g, sides: 34, step: 0.11 });
    const c = limb(calfL, 'L_Calf', 'L_Foot');
    // Shin cover with a flared, split hem and its strap.
    pad(calf, [[-172, -1.15], [172, -1.15], [172, -3.5], [120, -3.62], [38, -3.5], [22, -3.1], [-22, -3.1], [-38, -3.5], [-120, -3.62], [-172, -3.5]], 0.0, (a, y) => 0.09 + 0.1 * smooth(-2.9, -3.6, y), M.navy, { parent: c, round: 0.05, cell: 0.16 });
    tube([[-120, -3.6], [-75, -3.56], [-38, -3.46], [-22, -3.08], [0, -3.04], [22, -3.08], [38, -3.46], [75, -3.56], [120, -3.6]].map(([a, y]) => calf.at(a, y, 0.1)), 0.055, M.navy, { parent: c, sides: 8 });
    wrap(calf, mirror([[19, -3.62], [15, -3.12]]), 0.0, 0.12, M.olive, { parent: c, round: 0.04 });
    wrap(calf, [[70, -3.3], [170, -3.3], [170, -3.08], [70, -3.08]], 0.08, 0.19, M.web, { parent: c, round: 0.02 });
    // Upper cuff pad and its side buckle.
    pad(calf, [[-62, -1.0], [-58, -0.92], [58, -0.92], [64, -1.0], [66, -1.75], [60, -1.88], [-58, -1.88], [-64, -1.75]], 0.04, 0.24, M.navy, { parent: c, round: 0.12, cell: 0.16 });
    wrap(calf, [[60, -1.05], [300, -1.05], [300, -1.62], [60, -1.62]], 0.0, 0.14, M.navy, { parent: c, round: 0.05 });
    const b = stand(calf, 92, -1.32, 0.12, c, -0.08);
    prism([[-0.3, -0.42], [0.3, -0.42], [0.3, 0.42], [-0.3, 0.42]], -0.05, 0.12, M.light, { parent: b, bevel: 0.05, radius: 0.06 });
    prism([[-0.17, -0.3], [0.17, -0.3], [0.17, 0.22], [-0.17, 0.22]], 0.08, 0.16, M.dark, { parent: b, bevel: 0.02 });
    for (const x of [-0.09, 0.09]) box(0.06, 0.4, 0.05, x, -0.04, 0.16, M.light, { parent: b });
    // Kneepad: follows the shin, a plate with a tongue hinged on top.
    const knee = around([
      { y: -1.0, z: 0.12, p: [[0, 1.0], [0.3, 0.98], [0.62, 0.75], [0.85, 0.3], [0.9, -0.2], [0, -0.9]] }, { y: -0.2, z: 0.12, p: [[0, 1.24], [0.42, 1.2], [0.86, 0.86], [1.0, 0.3], [0.95, -0.2], [0, -0.9]] },
      { y: 0.72, z: 0.12, p: [[0, 1.16], [0.48, 1.12], [0.9, 0.82], [1.04, 0.3], [0.95, -0.2], [0, -0.9]] },
    ], { size: 1.05 });
    wrap(knee, mirror([[30, 0.66], [62, 0.6], [80, 0.52], [82, 0.2], [70, -0.1], [48, -0.62], [32, -0.98], [16, -1.08]]), -0.05, 0.1, M.metal, { parent: c, round: 0.05, cell: 0.13 });
    wrap(knee, mirror([[22, 0.4], [20, -0.2], [16, -0.84], [10, -0.92]]), 0.06, 0.17, M.metal, { parent: c, round: 0.05, cell: 0.12 });
    wrap(knee, mirror([[20, 0.66], [22, 0.48]]), 0.05, 0.2, M.armour, { parent: c, round: 0.04, cell: 0.1 });
    tube([knee.at(-17, 0.56, 0.2), knee.at(17, 0.56, 0.2)], 0.06, M.steel, { parent: c, straight: true, sides: 12 });
    const T = (p, q) => { const d = [(q[0] - p[0]) / 55, q[1] - p[1]], l = Math.hypot(...d), n = [(-d[1] / l) * 0.012 * 55, (d[0] / l) * 0.012]; return [[p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]]; };
    for (const [p, q] of [[[0, -0.42], [7, -0.66]], [[0, -0.42], [-7, -0.66]], [[-6, -0.68], [6, -0.68]]]) wrap(knee, T(p, q), 0.15, 0.178, M.dark, { parent: c, round: 0 });
    for (const s of [1, -1]) for (const y of [0.36, 0.1]) { wrap(knee, [[s * 66, y - 0.07], [s * 78, y - 0.07], [s * 78, y + 0.07], [s * 66, y + 0.07]], 0.08, 0.15, M.armour, { parent: c, round: 0.02 }); bolt(knee, s * 72, y, 0.15, M.steel, c, 0.045); }
    const strap = around([{ y: 0, z: 0.1, rx: 1.02, f: 1.0, b: 1.06 }, { y: 0.8, z: 0.12, rx: 1.02, f: 1.0, b: 1.08 }], { size: 1 });
    wrap(strap, [[74, 0.55], [286, 0.55], [286, 0.2], [74, 0.2]], -0.12, 0.02, M.olive, { parent: c, round: 0.02 });
  }

  // MARK: Boot

  const footL = part('FootL', (p) => { const z = at('L_Toe0').p.z, t = smooth(z - 0.35, z + 0.35, p.z); return [['L_Foot', 1 - t], ['L_Toe0', t]].filter((w) => w[1] > 0.002); });
  {
    const g = group('', at('L_Foot').p.x, 0, at('L_Foot').p.z, footL); g.rotation.y = 0.12;
    const cut = (z, w, y0, y1, e = 0.55, x = 0) => ({ z, p: [[x - w, y0], [x + w, y0], [x + w, y0 + (y1 - y0) * e], [x + w * 0.62, y1], [x - w * 0.62, y1], [x - w, y0 + (y1 - y0) * e]] });
    const L = (list, mat, radius) => K.loft(list, mat, { parent: g, radius, steps: 4, crease: 45 });
    // Sole with a raised heel, then the shell of the boot and its toe cap.
    L([cut(2.36, 0.34, 0.12, 0.3, 0.7), cut(2.2, 0.56, 0.05, 0.34, 0.7), cut(1.7, 0.7, 0, 0.32, 0.8), cut(1.0, 0.7, 0, 0.3, 0.8), cut(0.5, 0.6, 0.06, 0.32, 0.8)], M.dark, 0.05);
    L([cut(0.3, 0.58, 0.02, 0.36, 0.8), cut(-0.4, 0.62, 0, 0.36, 0.8), cut(-0.8, 0.56, 0.02, 0.38, 0.8), cut(-0.98, 0.42, 0.1, 0.4, 0.8)], M.dark, 0.05);
    for (let i = 0; i < 5; i++) box(1.44, 0.1, 0.12, 0, 0.05, 1.95 - i * 0.26, M.dark, { parent: g });
    for (let i = 0; i < 3; i++) box(1.28, 0.1, 0.12, 0, 0.05, 0.12 - i * 0.32, M.dark, { parent: g });
    L([cut(2.28, 0.3, 0.26, 0.5), cut(2.14, 0.52, 0.24, 0.74), cut(1.85, 0.64, 0.24, 0.92), cut(1.4, 0.68, 0.24, 1.02), cut(0.8, 0.62, 0.24, 1.2), cut(0.2, 0.58, 0.26, 1.42), cut(-0.4, 0.58, 0.28, 1.4), cut(-0.78, 0.5, 0.3, 1.25), cut(-0.93, 0.36, 0.32, 1.05)], M.metal, 0.2);
    L([cut(2.35, 0.32, 0.24, 0.5), cut(2.2, 0.56, 0.22, 0.79), cut(1.88, 0.68, 0.22, 0.97), cut(1.5, 0.715, 0.22, 1.05), cut(1.44, 0.7, 0.24, 1.03)], M.metal, 0.2);
    L([cut(-0.28, 0.63, 0.26, 0.86, 0.75), cut(-0.6, 0.62, 0.26, 0.98, 0.75), cut(-0.88, 0.5, 0.26, 1.0, 0.75), cut(-1.02, 0.36, 0.28, 0.92, 0.75)], M.metal, 0.12);
    for (const s of [1, -1]) {
      box(0.06, 0.3, 0.5, s * 0.62, 0.62, 0.45, M.armour, { parent: g, turn: [0.3, 0, 0] });
      box(0.07, 0.62, 0.2, s * 0.665, 0.6, -0.02, M.web, { parent: g, turn: [0.22, 0, s * 0.03] });
      cylinder(0.05, 0.08, s * 0.65, 0.62, 0.62, M.steel, 'x', { parent: g, segments: 10 });
    }
    // Spat over the instep, laces under it.
    const gaiter = around([{ y: 0.85, z: 0.3, rx: 0.6, f: 0.8, b: 0.8 }, { y: 1.15, z: 0.12, rx: 0.68, f: 0.86, b: 0.84 }, { y: 1.75, z: 0.05, rx: 0.68, f: 0.72, b: 0.72 }], { fold: folds(0.03, { tight: 7, seed: 5 }), size: 0.75 });
    sleeve(gaiter, 1.0, 1.75, M.navy, { parent: g, sides: 36, step: 0.08 });
    L([cut(1.02, 0.6, 0.72, 1.2), cut(0.95, 0.67, 0.66, 1.25), cut(0.6, 0.675, 0.6, 1.36), cut(0.2, 0.65, 0.58, 1.5), cut(-0.3, 0.64, 0.62, 1.5), cut(-0.38, 0.6, 0.66, 1.46)], M.navy, 0.2);
  }

  // MARK: Right side

  for (const name of moving.filter((n) => /L$/.test(n))) {
    const twin = name.replace(/L$/, 'R'), left = weights[name];
    const swap = (b) => b.replace(/^L_/, 'R_');
    const g = part(twin, typeof left === 'string' ? swap(left) : (p) => left(new THREE.Vector3(-p.x, p.y, p.z)).map(([b, w]) => [swap(b), w]));
    const m = root.getObjectByName(name).clone(true);
    m.name = ''; m.scale.x = -1;
    g.add(m);
  }

  // MARK: Finish

  // The helmet comes off: it is finished on its own, and stays a separate node on the head bone.
  const shell = new THREE.Group();
  shell.add(helmet);
  const finish = {
    moving, maxEdge: 0.7, directions: 200, resolution: 900, strength: 0.9, noShadow: ['Amber', 'Lamp', 'Torch'],
    uv: (material, [x, y, z], n) => {
      if (material.name === 'Skin') return faceUV(x, y);
      if (material.name === 'Eye') return eyeUV(x, y);
      const s = /Cloth|Suit|Webbing/.test(material.name) ? 1 / 1.7 : 1 / 4;
      // Trunk and head: turned around the body, so the wear runs on without a joint.
      if (s < 0.2 && y > 10 && Math.abs(x) < 2.25) return [Math.atan2(Math.abs(x), z - 0.3) * 0.42, (y - 0.6 * Math.hypot(x, z - 0.3)) * s];
      const [ax, ay, az] = n.map(Math.abs);
      if (ay > ax && ay > az) return [x * s, z * s];
      return ax > az ? [z * s, y * s] : [x * s, y * s];
    },
  };
  bake(THREE, root, finish);
  bake(THREE, shell, finish);
  return assemble(THREE, root, rig, weights, shell);
}

/** One skinned mesh per material, every vertex tied to its bones; 1 unit = 1 m at the end. */
function assemble(THREE, model, rig, weights, shell) {
  const root = new THREE.Group();
  root.name = 'Antium';
  root.add(rig.root);
  root.updateMatrixWorld(true);
  const index = Object.fromEntries(rig.bones.map((b, i) => [b.name, i]));
  const by = new Map();
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh) return;
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material).push(o);
  });
  let reach = 0;
  const v = new THREE.Vector3();
  for (const list of by.values()) for (const o of list) for (let i = 0; i < o.geometry.attributes.position.count; i++) {
    v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld);
    reach = Math.max(reach, Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
  }
  const skeleton = new THREE.Skeleton(rig.bones);
  let triangles = 0;
  for (const [material, list] of by) {
    const n = list.reduce((s, o) => s + o.geometry.attributes.position.count, 0);
    const pos = new Int16Array(n * 3), nrm = new Int8Array(n * 3), col = new Uint8Array(n * 4), joint = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
    const uv = material.map ? new Float32Array(n * 2) : null, tri = [];
    let at = 0;
    for (const o of list) {
      const g = o.geometry, follow = weights[o.parent.name], turn = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < g.attributes.position.count; i++) {
        const k = at + i;
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld);
        const w = typeof follow === 'string' ? [[follow, 1]] : follow(v);
        let left = 255;
        w.sort((a, b) => b[1] - a[1]);
        for (let j = w.length - 1; j >= 0; j--) {
          const q = j ? Math.round(w[j][1] * 255) : left;
          left -= q;
          if (index[`Bip01_${w[j][0]}`] === undefined) throw new Error(`os inconnu ${w[j][0]}`);
          joint[k * 4 + j] = index[`Bip01_${w[j][0]}`]; weight[k * 4 + j] = q;
        }
        pos.set([v.x, v.y, v.z].map((x) => Math.round((x / reach) * 32767)), k * 3);
        v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(turn).normalize();
        nrm.set([v.x, v.y, v.z].map((x) => Math.round(x * 127)), k * 3);
        col.set([0, 1, 2, 3].map((c) => g.attributes.color.array[i * 4 + c]), k * 4);
        if (uv) uv.set([g.attributes.uv.getX(i), g.attributes.uv.getY(i)], k * 2);
      }
      for (const i of g.index.array) tri.push(i + at);
      at += g.attributes.position.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(joint, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
    g.setIndex(n < 65536 ? new THREE.Uint16BufferAttribute(tri, 1) : new THREE.Uint32BufferAttribute(tri, 1));
    const m = new THREE.SkinnedMesh(g, material);
    m.name = material.name;
    root.add(m);
    m.bind(skeleton, new THREE.Matrix4().makeScale(reach / 32767, reach / 32767, reach / 32767));
    triangles += tri.length / 3;
    console.log(`  ${material.name} : ${Math.round(tri.length / 3)}`);
  }
  // Helmet: plain meshes in a node at the head bone, so the app can take it off.
  {
    const head = rig.bones[index.Bip01_Head], helmet = new THREE.Group(), v = new THREE.Vector3();
    helmet.name = 'Helmet';
    head.add(helmet);
    // Its axes are the body's, its origin the middle of the helmet.
    const middle = new THREE.Vector3(0, 17.2, 0.4);
    helmet.applyMatrix4(head.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeTranslation(middle)));
    shell.updateMatrixWorld(true);
    shell.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry, n = g.attributes.position.count, pos = new Int16Array(n * 3), nrm = new Int8Array(n * 3), turn = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld).sub(middle);
        pos.set(v.toArray().map((x) => Math.round((x / 3) * 32767)), i * 3);
        v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(turn).normalize();
        nrm.set(v.toArray().map((x) => Math.round(x * 127)), i * 3);
      }
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      q.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
      q.setAttribute('color', g.attributes.color.clone());
      if (o.material.map) q.setAttribute('uv', g.attributes.uv.clone());
      q.setIndex(g.index.clone());
      const m = new THREE.Mesh(q, o.material);
      m.name = `Helmet${o.material.name}`;
      m.scale.setScalar(3 / 32767);
      helmet.add(m);
      triangles += g.index.count / 3;
    });
  }
  root.scale.setScalar(0.1);
  console.log(`soldat : ${triangles} triangles`);
  return { scene: root, animations: rig.animations };
}
