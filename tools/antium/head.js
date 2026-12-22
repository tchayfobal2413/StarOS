// Head worn under the helmet: a generic face (nobody's likeness) in a padded hood with its headset.
// Drawn by hand like the armour. Units: decimetres, same axes as antium.js.

const EYE = 17.25; // height of the eyes
const EYES = 0.31; // half distance between them
const bell = (d, s) => Math.exp(-(d * d) / (2 * s * s));
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Point of the head from a direction around the face: `turn` from the front axis, `spin` around it (0 = left ear, 90° = crown). */
function skull(turn, spin, h = 0) {
  const x = Math.sin(turn) * Math.cos(spin), y = Math.sin(turn) * Math.sin(spin), z = Math.cos(turn);
  const e = 2.25, size = (Math.abs(x / 0.78) ** e + Math.abs(y / (y > 0 ? 1.14 : 1.12)) ** e + Math.abs(z / (z > 0 ? 0.93 : 1.0)) ** e) ** (-1 / e);
  const p = [x * size, y * size, z * size];
  const low = step(-0.1, -1.05, p[1]); // the jaw narrows to the chin
  p[0] *= 1 - 0.3 * low;
  if (p[2] > 0) p[2] *= 1 + 0.1 * low; else p[2] *= 1 - 0.35 * low;
  const n = Math.hypot(...p);
  return p.map((v) => v * (1 + h / n));
}

/** Relief of the face, seen from the front: how far each point comes forward. */
function relief(x, y) {
  const a = Math.abs(x), spot = (cx, cy, sx, sy, k) => k * bell(a - cx, sx) * bell(y - cy, sy);
  // Nose: a ridge from the brow to the tip, then a quick return to the lip.
  const ridge = y > 0.12 ? 0.05 * bell(y - 0.12, 0.09) : y > -0.36 ? 0.04 + 0.145 * step(0.12, -0.34, y) : 0.185 * (1 - step(-0.36, -0.52, y));
  return ridge * bell(x, 0.08 + 0.05 * step(0.1, -0.36, y))
    + spot(0.12, -0.4, 0.05, 0.05, 0.075)
    + spot(0.29, 0.21, 0.17, 0.06, 0.06) + spot(0, 0.2, 0.09, 0.06, 0.03) // brow
    - spot(0.12, 0.02, 0.05, 0.08, 0.05)
    - spot(EYES, 0, 0.14, 0.085, 0.13) // sockets
    + spot(0.44, -0.24, 0.13, 0.1, 0.05) - spot(0.42, -0.62, 0.12, 0.14, 0.05) // cheeks
    + spot(0, -0.66, 0.15, 0.03, 0.06) + spot(0, -0.775, 0.13, 0.036, 0.075) // lips
    - spot(0, -0.715, 0.2, 0.014, 0.045) - spot(0, -0.87, 0.16, 0.035, 0.035)
    + spot(0, -1.0, 0.16, 0.08, 0.08); // chin
}

/** Drawn colours of the face: x and y in decimetres around the nose bridge, mapped on 0…1. */
export const faceUV = (x, y) => [x / 2.2 + 0.5, (EYE - y) / 2.6 + 0.48];
export function paintFace(g, s, random) {
  const r = random(41), X = (x) => (x / 2.2 + 0.5) * s, Y = (y) => (-y / 2.6 + 0.48) * s;
  g.fillStyle = '#a97657'; g.fillRect(0, 0, s, s);
  const blot = (x, y, w, h, color) => {
    g.save(); g.translate(X(x), Y(y)); g.scale(w / 2.2, h / 2.6);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, s); f.addColorStop(0, color); f.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = f; g.fillRect(-s, -s, 2 * s, 2 * s); g.restore();
  };
  for (let i = 0; i < 260; i++) blot(r() * 2 - 1, r() * 2.4 - 1.3, 0.05 + r() * 0.1, 0.05 + r() * 0.1, r() < 0.5 ? 'rgba(220,170,140,0.13)' : 'rgba(120,70,50,0.12)');
  blot(0, -0.42, 0.24, 0.16, 'rgba(176,84,66,0.35)');
  for (const k of [1, -1]) {
    blot(k * 0.45, -0.3, 0.3, 0.24, 'rgba(178,88,68,0.3)');
    blot(k * EYES, -0.02, 0.24, 0.17, 'rgba(92,52,44,0.5)');
    blot(k * 0.115, -0.47, 0.045, 0.03, 'rgba(50,22,18,0.8)');
  }
  // Short beard shade: many small strokes on the jaw, lighter around the mouth.
  for (let i = 0; i < 5200; i++) {
    const x = r() * 1.6 - 0.8, y = -0.42 - r() * 0.85;
    const lip = ((x / 0.27) ** 2 + ((y + 0.72) / 0.12) ** 2) < 1, edge = y > -0.62 - 0.25 * bell(x, 0.13) + 0.55 * step(0.3, 0.75, Math.abs(x));
    if (lip || (edge && Math.abs(x) > 0.24)) continue;
    g.strokeStyle = `rgba(48,34,28,${0.2 + r() * 0.3})`; g.lineWidth = s / 700;
    g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x + (r() - 0.5) * 0.02), Y(y - 0.03)); g.stroke();
  }
  g.fillStyle = 'rgba(148,78,68,0.75)';
  g.beginPath(); g.moveTo(X(-0.25), Y(-0.715)); g.quadraticCurveTo(X(-0.1), Y(-0.61), X(0), Y(-0.645)); g.quadraticCurveTo(X(0.1), Y(-0.61), X(0.25), Y(-0.715)); g.quadraticCurveTo(X(0), Y(-0.89), X(-0.25), Y(-0.715)); g.fill();
  g.strokeStyle = 'rgba(70,28,26,0.85)'; g.lineWidth = s / 190;
  g.beginPath(); g.moveTo(X(-0.25), Y(-0.715)); g.quadraticCurveTo(X(0), Y(-0.735), X(0.25), Y(-0.715)); g.stroke();
  // Eyebrows, hair by hair.
  for (const k of [1, -1]) for (let i = 0; i < 420; i++) {
    const t = r(), x = 0.13 + t * 0.36, y = 0.185 + 0.055 * Math.sin(t * 2.5) + (r() - 0.5) * 0.055 * (1 - t * 0.5);
    g.strokeStyle = `rgba(38,26,20,${0.45 + r() * 0.4})`; g.lineWidth = s / 420;
    g.beginPath(); g.moveTo(X(k * x), Y(y)); g.lineTo(X(k * (x + 0.05)), Y(y + 0.022 - t * 0.03)); g.stroke();
  }
}

/** Iris and pupil on the white of the eye, seen from the front. */
export const eyeUV = (x, y) => [(Math.abs(x) - EYES) / 0.3 + 0.5, (EYE - y) / 0.3 + 0.5];
export function paintEye(g, s) {
  g.fillStyle = '#d9d2cb'; g.fillRect(0, 0, s, s);
  const disc = (r, color) => { g.fillStyle = color; g.beginPath(); g.arc(s / 2, s / 2, r * s, 0, 7); g.fill(); };
  disc(0.215, '#2b211b'); disc(0.19, '#5c4532'); disc(0.14, '#6f553c'); disc(0.09, '#0b0908');
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(s * 0.56, s * 0.42, s * 0.035, 0, 7); g.fill();
}

export function buildHead(K, M, parent, neck, tools) {
  const { skin, lathe, tube, sleeve } = K, { around } = tools;
  const at = [0, EYE, 0.3], RAD = Math.PI / 180;
  const put = (p) => [p[0] + at[0], p[1] + at[1], p[2] + at[2]];
  const ring = (turn, h, face, n = 96) => Array.from({ length: n }, (_, j) => {
    const spin = (j / n) * Math.PI * 2, p = skull(typeof turn === 'function' ? turn(spin) : turn, spin, h);
    if (face) p[2] += relief(p[0], p[1]);
    return put(p);
  });
  // Face: rings growing from the nose, out to where the hood covers it.
  skin(Array.from({ length: 40 }, (_, i) => ring((0.6 + i * 1.95) * RAD, 0, true)), M.skin, { parent, crease: 180, caps: [true, false] });
  for (const s of [1, -1]) {
    const c = [s * EYES, EYE, 0], z = skull(Math.atan2(EYES, 0.86), s > 0 ? 0 : Math.PI)[2] + at[2] - 0.2;
    c[2] = z;
    const globe = (r, squash = 1) => (a, b) => [c[0] + r * Math.sin(a) * Math.cos(b), c[1] + r * squash * Math.sin(b), c[2] + r * Math.cos(a) * Math.cos(b)];
    const ball = globe(0.14), n = 20;
    skin(Array.from({ length: 11 }, (_, i) => Array.from({ length: n }, (_, j) => { const t = (3 + i * 9) * RAD, u = (j / n) * 2 * Math.PI; return ball(Math.atan2(Math.sin(t) * Math.cos(u), Math.cos(t)), Math.asin(Math.sin(t) * Math.sin(u))); })), M.eye, { parent, crease: 180, caps: [true, false] });
    // Lids: two shells over the ball, leaving an almond.
    for (const up of [1, -1]) {
      const edge = (a) => (up > 0 ? 0.13 : -0.25) * Math.cos((a / 82) * 90 * RAD) ** 0.8 - 0.04 + 0.03 * s * Math.sin(a * RAD);
      const row = (k, r) => Array.from({ length: 19 }, (_, j) => { const a = -80 + j * (160 / 18), b = edge(a); return globe(r)(a * RAD, b + (up * 1.25 - b) * k); });
      const outer = [0, 0.12, 0.35, 0.65, 1].map((k) => row(k, 0.158)), inner = row(0, 0.138);
      const loop = [inner, ...outer].map((r) => r);
      const tris = [];
      for (let i = 0; i + 1 < loop.length; i++) for (let j = 0; j < 18; j++) {
        const q = [loop[i][j], loop[i][j + 1], loop[i + 1][j + 1], loop[i + 1][j]];
        tris.push(...(up > 0 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]));
      }
      K.soup(tris, M.skin, undefined, parent, 180);
    }
  }
  // Hood: from the edge of the face to the nape, with a stitched rim and seams.
  const open = (spin) => { const y = Math.sin(spin), x = Math.abs(Math.cos(spin)); return (50 + (y > 0 ? -12 : 13) * Math.abs(y) - 5 * x * (y > 0 ? 1 : 0.4)) * RAD; };
  const wave = (spin, k) => 0.012 * Math.sin(spin * 5 + k * 9) * step(0.1, 0.4, k) + 0.01 * Math.sin(spin * 11 - k * 6);
  const hood = [[0, -0.02], [0, 0.05], [0.02, 0.075], [0.05, 0.08], [0.07, 0.06]].concat(Array.from({ length: 22 }, (_, i) => [0.09 + i * 0.041, 0.07]));
  skin(hood.map(([k, h]) => Array.from({ length: 72 }, (_, j) => {
    const spin = (j / 72) * Math.PI * 2, a = open(spin);
    return put(skull(a + (Math.PI * 0.985 - a) * k, spin, h + wave(spin, k)));
  })), M.navy, { parent, crease: 70, caps: [false, true] });
  for (const x of [-0.24, 0.24]) {
    const line = [];
    for (let i = 0; i <= 10; i++) { const a = (58 + i * 11) * RAD; const spin = 90 * RAD - (x / Math.max(0.35, Math.sin(a) * 1.1)); line.push(put(skull(a, spin, 0.085))); }
    tube(line, 0.018, M.web, { parent, sides: 6, step: 0.14 });
  }
  // Headset: a cup over each ear, a band over the crown, the microphone on the left.
  for (const s of [1, -1]) {
    const cup = K.group('', s * 0.8, EYE - 0.12, 0.22, parent); cup.rotation.set(0, s * -0.08, s * 0.05);
    const dish = lathe([[0, 0.16], [0.2, 0.16], [0.27, 0.12], [0.31, 0.03], [0.33, -0.1]].reverse(), 0, 0, 0, M.armour, 'x', { parent: cup, segments: 28, crease: 40 });
    dish.scale.set(1, s, 1);
    const pad = lathe([[0.3, -0.12], [0.36, -0.1], [0.38, -0.03], [0.35, 0.04], [0.3, 0.05]], 0, 0, 0, M.dark, 'x', { parent: cup, segments: 28, crease: 60 });
    pad.scale.set(1, s, 1);
    const dot = lathe([[0, 0.175], [0.05, 0.175], [0.055, 0.15]].reverse(), 0, 0, 0, M.amber, 'x', { parent: cup, segments: 12 }); dot.scale.set(1, s, 1);
  }
  const over = []; for (let i = 0; i <= 14; i++) { const a = (-4 + i * (188 / 14)) * RAD; over.push([Math.cos(a) * 0.87, EYE + 0.02 + Math.sin(a) * 1.23, 0.2]); }
  tube(over, 0.045, M.dark, { parent, sides: 10, flat: [1, 2.2], up: [0, 0, 1] });
  tube([[0.88, EYE - 0.2, 0.42], [0.84, EYE - 0.48, 0.78], [0.62, EYE - 0.72, 1.12], [0.36, EYE - 0.78, 1.34]], 0.022, M.dark, { parent, sides: 8 });
  tube([[0.4, EYE - 0.77, 1.32], [0.24, EYE - 0.785, 1.4]], 0.052, M.dark, { parent, sides: 10, straight: true });
  // Neck of the hood, tucked in the collar.
  const collar = around([{ y: 15.4, z: 0.1, rx: 0.72, f: 0.72, b: 0.72 }, { y: 15.95, z: 0.14, rx: 0.63, f: 0.62, b: 0.66 }, { y: 16.45, z: 0.18, rx: 0.6, f: 0.62, b: 0.72 }, { y: 16.8, z: 0.2, rx: 0.62, f: 0.6, b: 0.8 }], { fold: (a, y) => 0.022 * Math.sin(y * 17 + Math.sin(a * RAD * 2) * 1.6) });
  sleeve(collar, 15.4, 16.8, M.navy, { parent: neck, sides: 40, step: 0.05 });
}
