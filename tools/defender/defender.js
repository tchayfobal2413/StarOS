// Banu Defender of the web app, modelled by hand from public views of the ship: every outline below was
// measured in pixels on straight views, then turned into metres. No game asset, texture, logo or lettering
// is used; the inside is partly invented. Unofficial fan work.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). In flight the two arms reach forward:
// 35 m from their tips to the tail needles, 16 m wide. Landed, they slide back, rise and spread (24.5 m wide).
// Named nodes for the app (R = +X, L = −X):
//   "Ramp" (belly door with steps, hinged at its lower lip);
//   "ArmPitch_*" inside "ArmYaw_*" (the arms; the pitch pivot is far above, so that turn is also the slide),
//   "Link_*" (the bronze link between arm and shoulder), "Gear_*F" + "Foot_*" (strut and sole under the tip),
//   "GearSplay_*" + "Gear_*B" (clawed rear legs), "GearDoor_*". "EngineGlow" lights up with the engines.
import { detailKit, bake, clamp, smooth } from '../asgard/detail.js';

// MARK: - Measures

/** Smooth monotone curve through [[x, y]…], any order. */
function spline(points) {
  const p = [...points].sort((a, b) => a[0] - b[0]), n = p.length;
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0;
    while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, u = 1 - t;
    return p[i][1] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + p[i + 1][1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u;
  };
}
// View from above, 1920 px wide: 49.6 px a metre, axis on line 543. View from the side: 48 px a metre.
const zp = (px) => (955 - px) / 49.6;
const plan = (...points) => spline(points.map(([px, py]) => [zp(px), (543 - py) / 49.6]));
const zs = (px) => (967 - px) / 47.8;
const height = (...points) => spline(points.map(([px, py]) => [zs(px), (560 - py) / 48]));

const cubic = (a, b, c, d, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); };

/** Section of a rounded hull: a sloping top from the inner edge to the widest point, then a round belly. */
const tube = (m) => {
  const top = (z, t) => { const a = [m.xi(z), m.yt(z)], d = [m.xo(z), m.yw(z)]; return cubic(a, [a[0] + 0.62 * (d[0] - a[0]), a[1] - 0.1 * (a[1] - d[1])], [d[0], d[1] + 0.62 * (a[1] - d[1])], d, t); };
  const low = (z, t) => { const a = [m.xo(z), m.yw(z)], d = [m.xb(z), m.yb(z)]; return cubic(a, [a[0], a[1] - 0.6 * (a[1] - d[1])], [d[0] + 0.55 * (a[0] - d[0]), d[1]], d, t); };
  const solve = (f, goal, up) => { let a = 0, b = 1; for (let i = 0; i < 26; i++) { const c = (a + b) / 2; if ((f(c) < goal) === up) a = c; else b = c; } return (a + b) / 2; };
  return {
    ...m, top, low,
    at: (z, x) => solve((t) => top(z, t)[0], x, true),
    topY: (x, z) => top(z, solve((t) => top(z, t)[0], x, true))[1],
    sideX: (y, z) => (y > m.yw(z) ? top(z, solve((t) => top(z, t)[1], y, false))[0] : low(z, solve((t) => low(z, t)[1], y, false))[0]),
    // Texture coordinate around the tube, 0 at the inner top edge → 1 at the inner bottom edge.
    girth: (x, y, z) => { const a = Math.atan2(y - (m.yw(z) + 0.1), x - (m.xi(z) + 0.45 * (m.xo(z) - m.xi(z)))); return clamp((Math.PI * 0.97 - a) / (Math.PI * 1.94)); },
  };
};

const TIP = 17.05, REAR = -4.15;
const ARM = tube({
  xi: plan([105, 385], [250, 366], [350, 352], [450, 335], [550, 312], [680, 293], [800, 284], [1000, 278], [1160, 274]),
  xo: plan([105, 275], [150, 262], [250, 235], [350, 208], [450, 183], [550, 160], [620, 147], [690, 145], [800, 158], [900, 172], [1000, 189], [1100, 205], [1160, 214]),
  yt: height([145, 580], [250, 571], [400, 557], [500, 551], [650, 542], [750, 533], [850, 524], [950, 516], [1050, 507], [1170, 502]),
  yw: spline([[17.1, -1.1], [12, -0.95], [7, -1.05], [3, -0.85], [0, -0.35], [-4.2, 0.12]]),
  yb: height([145, 650], [400, 650], [500, 656], [600, 664], [700, 668], [800, 660], [850, 648], [950, 628], [1050, 610], [1170, 598]),
  xb: spline([[17.1, 4.3], [12, 4.9], [7, 6.0], [3, 6.2], [-1, 5.9], [-4.2, 5.7]]),
});
/** Inner edge of the lower shelf, and of the grey padded flap under the top edge. */
const SHELF = spline([[17.1, 3.2], [14, 3.5], [12, 3.8], [9, 4.45], [6, 4.85], [2, 5.0], [-1.5, 4.9], [-4.2, 4.85]]);
const FLAP = spline([[9.6, 4.15], [8.2, 4.1], [6, 4.32], [3, 4.62], [0, 4.76], [-2, 4.72], [-3.0, 4.95]]);
/** The first of the three steps that run along the arms, seen from above. */
const STEP = plan([110, 366], [153, 352], [250, 325], [347, 299], [450, 270], [507, 250], [547, 223], [593, 180], [633, 160], [690, 170], [747, 187], [913, 223], [1013, 243], [1160, 252]);

const POD = tube({
  xi: spline([[-5.3, 4.22], [-7, 4.15], [-9, 3.75], [-11, 2.95], [-12.6, 2.45]]),
  xo: spline([[-5.3, 5.42], [-7, 5.6], [-9, 5.58], [-10.8, 5.25], [-12, 4.65], [-12.6, 4.3]]),
  yt: spline([[-5.3, 1.35], [-7, 1.5], [-9, 1.55], [-11, 1.5], [-12.6, 1.4]]),
  yw: spline([[-5.3, 0.3], [-9, 0.35], [-12.6, 0.5]]),
  yb: spline([[-5.3, -0.78], [-7, -0.88], [-9, -0.85], [-11, -0.62], [-12.6, -0.3]]),
  xb: spline([[-5.3, 4.5], [-9, 4.3], [-12.6, 3.3]]),
});
const TAIL = tube({
  xi: spline([[-12.4, 2.95], [-13.5, 3.12], [-15, 3.3], [-16.4, 3.45]]),
  xo: spline([[-12.4, 4.32], [-13.2, 4.02], [-14.5, 3.88], [-16.4, 3.72]]),
  yt: spline([[-12.4, 1.36], [-14, 1.14], [-16.4, 0.82]]),
  yw: spline([[-12.4, 0.5], [-16.4, 0.42]]),
  yb: spline([[-12.4, -0.25], [-14, -0.12], [-16.4, 0.04]]),
  xb: spline([[-12.4, 3.4], [-16.4, 3.55]]),
});

// MARK: - Skins: colours and relief drawn on the unrolled arm and pod

const W = 2048, H = 1536; // upper two thirds: the arm; the rest: pod and tail
const ARM_H = 1024;
const armUv = (x, y, z) => [(17.3 - z) / 21.8, ARM.girth(x, y, z) * (ARM_H / H)];
const podUv = (x, y, z) => { const t = z < -12.55 ? TAIL : POD; return [(-5.1 - z) / 11.6, (ARM_H + 8 + t.girth(x, y, z) * (H - ARM_H - 16)) / H]; };

function random(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

function skins(THREE) {
  const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const colour = make(), relief = make();
  const g = colour.getContext('2d'), h = relief.getContext('2d');
  const rnd = random(11);
  h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);

  /** Dull patina: many soft irregular stains. */
  const stains = (n, y0, y1, tones, r0, r1) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * W, y = y0 + rnd() * (y1 - y0), r = r0 + rnd() * rnd() * (r1 - r0);
      g.fillStyle = tones[Math.floor(rnd() * tones.length)];
      g.beginPath();
      for (let k = 0; k <= 9; k++) { const a = (k / 9) * 2 * Math.PI, q = r * (0.55 + rnd() * 0.7); g.lineTo(x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q); }
      g.fill();
    }
  };
  const BRONZE = '#85765a', GOLD = '#c9a768', GREY = '#6d6a66';
  const px = (uv) => [uv[0] * W, uv[1] * H];

  for (const [t, uv, z0, z1, y0, y1] of [[ARM, armUv, 17.3, -4.5, 0, ARM_H], [POD, podUv, -5.1, -12.55, ARM_H, H], [TAIL, podUv, -12.55, -16.7, ARM_H, H]]) {
    const x0 = uv(4, 0, z0)[0] * W, x1 = uv(4, 0, z1)[0] * W;
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    g.fillStyle = BRONZE; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    stains(1500, y0, y1, ['rgba(52,46,36,0.22)', 'rgba(60,54,42,0.16)', 'rgba(178,158,118,0.15)'], 5, 34);
    // The belly is dark grey, from a line under the widest point.
    const N = 90, line = [];
    for (let i = 0; i <= N; i++) {
      const z = z0 + ((z1 - z0) * i) / N;
      const y = t === ARM ? t.yw(z) - 0.42 * (t.yw(z) - t.yb(z)) : t.yw(z) - (t === TAIL ? 0.3 : 0.12);
      line.push(px(uv(t.sideX(y, z), y, z)));
    }
    g.fillStyle = GREY; g.beginPath(); line.forEach((p) => g.lineTo(...p)); g.lineTo(x1, y1); g.lineTo(x0, y1); g.fill();
    for (const c of [g, h]) { c.strokeStyle = c === g ? '#2c2925' : '#404040'; c.lineWidth = 4; c.beginPath(); line.forEach((p) => c.lineTo(...p)); c.stroke(); }
    g.restore();
  }

  // Gold plates: closed outlines of [z, x on top] or [z, null, y on the side], filled and engraved.
  const onArm = ([z, x, y]) => px(armUv(y === undefined ? x : ARM.sideX(y, z), y === undefined ? ARM.topY(x, z) : y, z));
  const onPod = ([z, x, y]) => { const t = z < -12.55 ? TAIL : POD; return px(podUv(y === undefined ? x : t.sideX(y, z), y === undefined ? t.topY(x, z) : y, z)); };
  /** Hexagons and fish scales, in rows. */
  const ornament = (x0, y0, x1, y1, sx, sy, slope) => {
    const stroke = (path, w, mode) => {
      g.lineWidth = w; h.lineWidth = w * 1.6;
      g.strokeStyle = 'rgba(255,232,178,0.55)'; g.save(); g.translate(0, w * 0.8); path(g); g.stroke(); g.restore();
      g.strokeStyle = 'rgba(66,48,20,0.8)'; path(g); g.stroke();
      h.strokeStyle = mode ? '#d8d8d8' : '#303030'; path(h); h.stroke();
    };
    let row = 0;
    for (let y = y0; y < y1 + sy; y += sy * 0.5, row++) {
      for (let x = x0 - (row % 2) * sx * 0.5; x < x1 + sx; x += sx) {
        const yy = y + (x - x0) * slope;
        // Scales fanning on both ends of each hexagon.
        for (const e of [-1, 1]) {
          for (let q = 0; q < 3; q++) stroke((c) => { c.beginPath(); c.arc(x + e * sx * 0.25, yy + (q - 1) * sy * 0.23, sy * 0.17, e > 0 ? -1.35 : 1.8, e > 0 ? 1.35 : 4.5); }, 1.6);
          for (let q = 1; q < 5; q++) stroke((c) => { c.beginPath(); c.moveTo(x + e * sx * (0.265 + 0.004 * q), yy - sy * 0.3 + q * sy * 0.035); c.lineTo(x + e * sx * (0.3 + 0.008 * q), yy - sy * 0.3 + q * sy * 0.05); }, 1.1);
        }
        const hexagon = (k) => (c) => { const a = sx * 0.2 * k, b = sy * 0.2 * (k > 0.8 ? k : k * 0.8); c.beginPath(); for (const [i, j] of [[-1, 0], [-0.72, -1], [0.72, -1], [1, 0], [0.72, 1], [-0.72, 1]]) c.lineTo(x + i * a, yy + j * b); c.closePath(); };
        g.fillStyle = 'rgba(96,72,34,0.28)'; hexagon(0.72)(g); g.fill();
        h.fillStyle = '#6a6a6a'; hexagon(0.72)(h); h.fill();
        stroke(hexagon(1), 2.2); stroke(hexagon(0.72), 1.7);
      }
    }
  };
  const plate = (points, on, sx, sy, slope = 0) => {
    const p = points.map(on), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    const path = (c) => { c.beginPath(); p.forEach((q) => c.lineTo(...q)); c.closePath(); };
    for (const c of [g, h]) { c.save(); path(c); c.clip(); }
    g.fillStyle = GOLD; path(g); g.fill();
    stains(160, Math.min(...ys), Math.max(...ys), ['rgba(110,84,40,0.12)', 'rgba(238,214,160,0.14)'], 10, 60);
    ornament(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), sx, sy, slope);
    for (const c of [g, h]) c.restore();
    g.strokeStyle = '#3a2f1c'; g.lineWidth = 4; path(g); g.stroke();
    h.strokeStyle = '#282828'; h.lineWidth = 6; path(h); h.stroke();
  };
  const range = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(a + ((b - a) * i) / n));
  const low = (z) => ARM.yw(z) - 0.4 * (ARM.yw(z) - ARM.yb(z));
  // Arm, front plate: outside the steps, down to the dark belly, closed by a swept curve at the bend.
  plate([
    ...range(17.2, 9.9, 24, (z) => [z, Math.min(STEP(z) + 0.16, ARM.xo(z) - 0.1)]),
    [9.2, STEP(9.2) + 0.3], [8.6, STEP(8.6) + 0.62], [8.1, 0, ARM.yw(8.1) + 0.35], [7.2, 0, ARM.yw(7.2) - 0.12], [6.0, 0, low(6) + 0.1], [5.2, 0, low(5.2)],
    ...range(5.2, 17.2, 30, (z) => [z, 0, low(z)]),
  ], onArm, 235, 215);
  // Arm, rear plate.
  plate([[5.0, 0, low(5) + 0.02], [4.4, 0, ARM.yw(4.4)], [3.4, 0, ARM.yw(3.4) + 0.45], [2.2, 0, ARM.yw(2.2) + 0.8], [0.8, 0, ARM.yw(0.8) + 0.98], [-0.9, 6.7], [-2.5, 6.0], [-3.0, 6.35], [-3.3, 0, 0.5], ...range(-3.3, 5.0, 24, (z) => [z, 0, low(z)])], onArm, 235, 215);
  g.strokeStyle = 'rgba(58,46,26,0.9)'; g.lineWidth = 3; g.beginPath(); for (const p of range(ARM.yw(-2.5) + 0.75, low(-2.5), 12, (y) => onArm([-2.5, 0, y]))) g.lineTo(...p); g.stroke();
  // Pod: gold band along the top, red strip on its inner edge, gold on the side of the tail.
  const gi = plan([1230, 325], [1300, 330], [1400, 352], [1500, 390], [1558, 417]), go = plan([1226, 299], [1300, 302], [1400, 315], [1500, 350], [1577, 376]);
  plate([...range(-5.3, -12.1, 24, (z) => [z, Math.max(gi(z), POD.xi(z) + 0.02)]), ...range(-12.45, -5.3, 24, (z) => [z, go(z)])], onPod, 270, 150, 0);
  const strip = [...range(-5.6, -9.0, 14, (z) => [z, POD.xi(z) + 0.015]), ...range(-8.75, -5.6, 14, (z) => [z, POD.xi(z) + 0.2])].map(onPod);
  g.fillStyle = '#8f2526'; g.beginPath(); strip.forEach((p) => g.lineTo(...p)); g.fill(); g.strokeStyle = '#33211b'; g.lineWidth = 2.5; g.stroke();
  plate([...range(-12.75, -16.4, 12, (z) => [z, 0, TAIL.yw(z) + 0.24]), ...range(-16.4, -12.75, 12, (z) => [z, 0, TAIL.yw(z) - 0.27])], onPod, 230, 120);
  // Panel lines of the bronze and grey parts.
  const seam = (points, on, w = 2.5) => { for (const c of [g, h]) { c.strokeStyle = c === g ? 'rgba(30,26,20,0.85)' : '#383838'; c.lineWidth = w; c.beginPath(); points.map(on).forEach((p) => c.lineTo(...p)); c.stroke(); } };
  seam([[-5.4, 0, 0.95], [-7.5, 0, 0.75], [-9.5, 0, 0.95], [-11, 0, 1.05], [-12.4, 0, 0.9]], onPod);
  seam([[-5.4, 0, 0.6], [-7.5, 0, 0.35], [-9.5, 0, 0.3], [-12.4, 0, 0.35]], onPod);
  const under = (z, f) => [z, 0, ARM.yw(z) - f * (ARM.yw(z) - ARM.yb(z))];
  seam([under(6.8, 0.55), under(4, 0.7), under(2.4, 0.85), under(1.7, 0.97)], onArm, 3); seam([under(7, 0.62), under(4.4, 0.78), under(2.9, 0.97)], onArm, 3);
  seam([under(1.8, 0.8), under(-3.9, 0.8)], onArm); seam([under(-1.7, 0.45), under(-1.7, 0.98)], onArm); seam([under(-2.7, 0.45), under(-2.7, 0.98)], onArm);
  // Fine dotted weave on the grey bellies.
  g.fillStyle = 'rgba(20,20,22,0.20)';
  for (let y = 700; y < ARM_H; y += 7) for (let x = (y % 2) * 4; x < W; x += 8) g.fillRect(x, y, 3, 3);
  for (let y = 1360; y < H; y += 7) for (let x = (y % 2) * 4; x < W; x += 8) g.fillRect(x, y, 3, 3);
  // Round sensors.
  for (const p of [onArm([11.95, 5.5]), onArm([12.2, 0, -0.9])]) for (const [r, c] of [[13, '#3b352a'], [9, '#15171a'], [4, '#8c98a4']]) { g.fillStyle = c; g.beginPath(); g.arc(...p, r, 0, 7); g.fill(); }

  const texture = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8; t.userData.mimeType = 'image/jpeg';
    return t;
  };
  // Relief → normals, at half size.
  const small = document.createElement('canvas'); small.width = W / 2; small.height = H / 2;
  const s = small.getContext('2d'); s.filter = 'blur(0.8px)'; s.drawImage(relief, 0, 0, W / 2, H / 2);
  const src = s.getImageData(0, 0, W / 2, H / 2), out = s.createImageData(W / 2, H / 2);
  const v = (x, y) => src.data[(clamp(y, 0, H / 2 - 1) * (W / 2) + clamp(x, 0, W / 2 - 1)) * 4] / 255;
  for (let y = 0; y < H / 2; y++) for (let x = 0; x < W / 2; x++) {
    const a = (v(x - 1, y) - v(x + 1, y)) * 1.6, b = (v(x, y + 1) - v(x, y - 1)) * 1.6, l = Math.hypot(a, b, 1), i = (y * (W / 2) + x) * 4;
    out.data.set([127.5 + (127.5 * a) / l, 127.5 + (127.5 * b) / l, 127.5 + 127.5 / l, 255], i);
  }
  s.filter = 'none'; s.putImageData(out, 0, 0);
  return { map: texture(colour, true), normalMap: texture(small, false) };
}

/** Tiles: patina for the bronze, fine weave and seams for the greys. */
function tile(THREE, kind) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), rnd = random(kind === 'bronze' ? 3 : 5);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  const blot = (n, tones, r0, r1) => { for (let i = 0; i < n; i++) {
    const x = rnd() * S, y = rnd() * S, r = r0 + rnd() * rnd() * (r1 - r0), q = Array.from({ length: 9 }, () => 0.5 + rnd() * 0.8);
    g.fillStyle = tones[i % tones.length];
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { if (x + dx < -80 || x + dx > S + 80 || y + dy < -80 || y + dy > S + 80) continue; g.beginPath(); q.forEach((k, j) => g.lineTo(x + dx + Math.cos((j / 9) * 6.283) * r * k, y + dy + Math.sin((j / 9) * 6.283) * r * k)); g.fill(); }
  } };
  if (kind === 'bronze') blot(420, ['rgba(70,62,48,0.26)', 'rgba(110,98,76,0.18)', 'rgba(255,250,235,0.2)'], 6, 44);
  else {
    blot(60, ['rgba(120,104,88,0.10)', 'rgba(60,64,72,0.10)'], 20, 80);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < S; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < S; x += 8) g.fillRect(x, y, 3, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.mimeType = 'image/jpeg';
  return t;
}

// MARK: - The ship

/** Slide of the arms: turns in degrees, pivots [x, y, z]. Kept with the .json. */
const POSE = { pitch: 14, pitchAt: [0, 53, 10.5], yaw: 11.5, yawAt: [6.0, 0, -4.6] };

export function buildDefender(THREE) {
  const root = new THREE.Group();
  root.name = 'BanuDefender';
  const K = detailKit(THREE, root);
  const mat = (name, color, extra = {}) => new THREE.MeshStandardMaterial({ name, color, metalness: 0.45, roughness: 0.5, ...extra });
  const sheet = skins(THREE), patina = tile(THREE, 'bronze'), weave = tile(THREE, 'grey');
  const M = {
    skin: mat('Skin', 0xffffff, { ...sheet, metalness: 0.62, roughness: 0.42 }),
    bronze: mat('Bronze', 0x9a8a6b, { map: patina, metalness: 0.65, roughness: 0.38 }),
    grey: mat('Grey', 0x74767b, { map: weave, metalness: 0.4, roughness: 0.55 }),
    belly: mat('Belly', 0x57585b, { map: weave, metalness: 0.45, roughness: 0.5 }),
    dark: mat('Dark', 0x303236, { metalness: 0.4, roughness: 0.6 }),
    black: mat('Black', 0x131417, { metalness: 0.3, roughness: 0.75 }),
    steel: mat('Steel', 0x9a9ca0, { metalness: 0.85, roughness: 0.3 }),
    bone: mat('Bone', 0x8d8370, { metalness: 0.05, roughness: 0.75 }),
    glass: mat('Glass', 0x1c6f96, { metalness: 0.3, roughness: 0.06, transparent: true, opacity: 0.42 }),
    lens: mat('Lens', 0x1d8fd0, { emissive: 0x1a86d8, emissiveIntensity: 0.9, roughness: 0.12 }),
    screen: mat('Screen', 0x24b9e8, { emissive: 0x17a5e0, emissiveIntensity: 1.3 }),
    cyan: mat('Lamp', 0x39d6ea, { emissive: 0x18c4e0, emissiveIntensity: 1.8 }),
    glow: mat('EngineGlow', 0xa6ffe0, { emissive: 0x3df0b0, emissiveIntensity: 2.2 }),
  };

  /** Surface through a grid of points, faces turned away from `from(i)`; `inside` turns them toward it. */
  const surf = (grid, material, { parent, from, inside = false, crease = 38, closed = false } = {}) => {
    const tris = [];
    for (let i = 0; i + 1 < grid.length; i++) {
      const c = from(i), n = grid[i].length;
      for (let j = 0; j + (closed ? 0 : 1) < n; j++) {
        const k = (j + 1) % n, [a, b, d, e] = [grid[i][j], grid[i][k], grid[i + 1][k], grid[i + 1][j]];
        for (const t of [[a, b, d], [a, d, e]]) {
          const u = t[1].map((x, q) => x - t[0][q]), w = t[2].map((x, q) => x - t[0][q]);
          const nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
          const o = nn[0] * (t[0][0] + t[1][0] + t[2][0] - 3 * c[0]) + nn[1] * (t[0][1] + t[1][1] + t[2][1] - 3 * c[1]) + nn[2] * (t[0][2] + t[1][2] + t[2][2] - 3 * c[2]);
          tris.push(o > 0 !== inside ? t : [t[0], t[2], t[1]]);
        }
      }
    }
    return K.soup(tris, material, undefined, parent, crease);
  };
  /** Flat face across z, from an outline of [x, y]. */
  const face = (points, z, dir, material, parent) => {
    const tris = [];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(points.map((p) => new THREE.Vector2(...p)), [])) {
      const t = [a, b, c].map((i) => [points[i][0], points[i][1], z]);
      const o = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]);
      tris.push(o > 0 === dir > 0 ? t : [t[0], t[2], t[1]]);
    }
    return K.soup(tris, material, undefined, parent, 20);
  };
  const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  /** Rounded tube along a list of points. */
  const pipe = (points, r, material, parent, segments = 8) => {
    const rings = points.map((p, i) => {
      const a = new THREE.Vector3(...points[Math.max(0, i - 1)]), b = new THREE.Vector3(...points[Math.min(points.length - 1, i + 1)]);
      const d = b.sub(a).normalize(), u = new THREE.Vector3(0, 1, 0).cross(d);
      if (u.length() < 0.1) u.set(1, 0, 0);
      u.normalize(); const w = d.clone().cross(u), q = typeof r === 'function' ? r(i / (points.length - 1)) : r;
      return Array.from({ length: segments }, (_, k) => { const t = (k / segments) * 2 * Math.PI; return [0, 1, 2].map((m) => p[m] + (u.getComponent(m) * Math.cos(t) + w.getComponent(m) * Math.sin(t)) * q); });
    });
    return K.skin(rings, material, { parent, crease: 50 });
  };
  /** Superellipse ring in the plane z: centre, half sizes above and below, squareness. */
  const oval = (z, cx, cy, rx, up, down, n = 28, e = 2.4) => Array.from({ length: n }, (_, k) => {
    const t = (k / n) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), f = (v) => Math.sign(v) * Math.abs(v) ** (2 / e);
    return [cx + rx * f(c), cy + (s > 0 ? up : down) * f(s), z];
  });
  /** Holder whose children are given in the ship's axes for port; mirrored for starboard. */
  const holder = (s, parent = root) => {
    const h = new THREE.Group();
    parent.updateWorldMatrix(true, false);
    h.applyMatrix4(parent.matrixWorld.clone().invert());
    h.scale.x *= s;
    parent.add(h);
    return h;
  };

  // MARK: Arms

  const arm = (s) => {
    const n = s > 0 ? 'R' : 'L';
    const yaw = K.group(`ArmYaw_${n}`, POSE.yawAt[0] * s, POSE.yawAt[1], POSE.yawAt[2]);
    const pitch = K.group(`ArmPitch_${n}`, (POSE.pitchAt[0] - POSE.yawAt[0]) * s, POSE.pitchAt[1] - POSE.yawAt[1], POSE.pitchAt[2] - POSE.yawAt[2], yaw);
    const h = holder(s, pitch), Q = { parent: h };
    const zs2 = [TIP, 16.9, ...steps(16.5, REAR + 0.15, 74), REAR];
    // Outer skin, with three real steps along STEP.
    const outer = zs2.map((z) => {
      const deep = 0.075 * smooth(16.6, 15.6, z) * smooth(-1.6, 1.5, z), xi = ARM.xi(z), row = [];
      const end = z > 16.8 ? 0.05 : z < REAR + 0.1 ? 0.03 : 0;
      const lines = [0.62, 0.34, 0.06].map((o) => Math.max(STEP(z) - o * smooth(17, 14, z) - 0.02, xi + 0.12 + (0.62 - o) * 0.35));
      const put = (t, drop) => { const p = ARM.top(z, t); row.push([p[0], p[1] - drop - end, z]); };
      let t0 = 0, drop = 0;
      const lift = 3 * deep;
      lines.forEach((x, i) => {
        const t1 = ARM.at(z, x), t2 = ARM.at(z, x + 0.05);
        for (const k of i ? [0.02, 0.5] : [0, 0.12, 0.35, 0.6, 0.85]) put(t0 + (t1 - t0) * k, drop - lift);
        put(t1, drop - lift); drop += deep; put(t2, drop - lift); t0 = t2;
      });
      for (const k of [0.12, 0.3, 0.45, 0.6, 0.72, 0.84, 0.93, 1]) put(t0 + (1 - t0) * k, drop - lift);
      for (const k of [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.84, 1]) { const p = ARM.low(z, k); row.push([p[0], p[1] + end, z]); }
      const x = Math.min(SHELF(z), ARM.xb(z) - 0.2), yb = ARM.yb(z);
      row.push([(x + ARM.xb(z)) / 2, yb + 0.02 + end, z], [x, yb + 0.1 + end, z]);
      return row;
    });
    const mid = (z) => [(ARM.xi(z) + ARM.xo(z)) / 2, (ARM.yt(z) + ARM.yb(z)) / 2, z];
    surf(outer, M.skin, { ...Q, from: (i) => mid(zs2[i]), crease: 33 });
    // Lining: from the lower lip, round the hollow, back to the top edge.
    const lining = zs2.map((z, i) => {
      const a = outer[i][0], b = outer[i].at(-1), xo = ARM.xo(z), deepX = xo - 0.42, y1 = ARM.topY(Math.min(deepX, xo - 0.1), z) - 0.18, y0 = ARM.yb(z) + 0.34;
      return [b, [b[0], b[1] + 0.16, z], [b[0] + 0.3, y0, z], [deepX - 0.5, y0, z], [deepX - 0.1, y0 + 0.3, z], [deepX, (y0 + y1) / 2, z], [deepX - 0.1, y1 - 0.15, z], [deepX - 0.5, Math.min(y1 + 0.12, a[1] - 0.25), z], [a[0] + 0.25, a[1] - 0.2, z], [a[0], a[1] - 0.12, z], a];
    });
    surf(lining, M.dark, { ...Q, from: (i) => mid(zs2[i]), inside: true, crease: 45 });
    for (const [i, dir] of [[0, 1], [zs2.length - 1, -1]]) face([...outer[i], ...lining[i].slice(1, -1)].map(([x, y]) => [x, y]), zs2[i], dir, dir > 0 ? M.grey : M.steel, h);
    // Bright rim round the open rear end.
    pipe(outer.at(-1).filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, REAR - 0.01]), 0.045, M.steel, h, 6);

    // Padded flap along the hollow, with rows of bumps.
    const fz = steps(9.6, -3.0, 36);
    const flap = fz.map((z) => {
      const a = [ARM.xi(z) + 0.12, ARM.topY(ARM.xi(z) + 0.12, z)], x = Math.min(FLAP(z), a[0] - 0.12), w = a[0] - x;
      return [[a[0], a[1] - 0.09, z], [a[0] - w * 0.4, a[1] - 0.14, z], [x + 0.04, a[1] - 0.26, z], [x, a[1] - 0.34, z], [x + 0.05, a[1] - 0.42, z], [a[0] - w * 0.4, a[1] - 0.32, z], [a[0], a[1] - 0.24, z]];
    });
    K.skin(flap, M.grey, { ...Q });
    for (const z of steps(7.4, -2.4, 26)) {
      const x = FLAP(z), w = ARM.xi(z) - x;
      if (w > 0.25) K.lathe([[0.1, 0], [0.085, 0.03], [0.05, 0.045], [0, 0.05]], x + w * 0.5, ARM.topY(ARM.xi(z) + 0.12, z) - 0.21, z, M.belly, 'y', { ...Q, segments: 8 });
    }
    // Ribs across the hollow, toward the tip.
    for (let i = 0; i < 7; i++) {
      const z = 14.0 - i * 0.86, a = ARM.xi(z), top = ARM.yt(z) - 0.1, zb = z - 0.62, b = Math.min(SHELF(zb), 5) , y = ARM.yb(zb) + 0.2;
      K.skin(steps(0, 1, 7).map((t) => {
        const x = a + 0.12 + (b - a) * t - 0.1 * Math.sin(t * Math.PI), yy = top + (y - top) * t, zz = z + (zb - z) * t * t, w = 0.13 + 0.17 * Math.sin(t * Math.PI) ** 0.7;
        return [[x - 0.05, yy, zz + w], [x + 0.02, yy, zz + w * 0.7], [x + 0.13, yy, zz], [x + 0.02, yy, zz - w * 0.7], [x - 0.05, yy, zz - w]];
      }), M.grey, { ...Q, crease: 50 });
    }
    // Slats, rail and lights in the hollow.
    for (const f of [0.18, 0.36, 0.54, 0.72]) pipe(steps(13.5, -3.9, 22).map((z) => { const y0 = ARM.yb(z) + 0.4, y1 = ARM.topY(ARM.xo(z) - 0.5, z) - 0.25; return [ARM.xo(z) - 0.5 - 0.12 * Math.abs(f - 0.45), y0 + (y1 - y0) * f, z]; }), 0.055, M.belly, h, 6);
    pipe(steps(8.0, -3.8, 18).map((z) => [ARM.xo(z) - 0.95, ARM.yb(z) + 0.42, z]), 0.1, M.steel, h, 8);
    for (const z of steps(7.2, -3.2, 13)) K.box(0.6, 0.05, 0.09, ARM.xo(z) - 1.0, ARM.yb(z) + 0.4, z, M.belly, Q);
    for (const [z0, z1] of [[6.2, 4.4], [1.6, -0.2], [-2.0, -3.4], [13.6, 12.6]]) pipe(steps(z0, z1, 5).map((z) => [ARM.xo(z) - 0.58, ARM.topY(ARM.xo(z) - 0.55, z) - 0.32, z]), 0.05, M.cyan, h, 6);
    // Bone-like lattice seen through the gap from below.
    for (let i = 0; i < 9; i++) { const z = 7.3 - i * 0.55; pipe([[FLAP(z) + 0.1, ARM.yt(z) - 0.5, z], [SHELF(z) - 0.02, ARM.yb(z) + 0.75, z - 0.3 - (i % 2) * 0.35], [SHELF(z) + 0.2, ARM.yb(z) + 0.3, z - (i % 3) * 0.3]], 0.04, M.bone, h, 5); }

    // Ribbed band under the belly, beside the hollow.
    for (let i = 0; i < 6; i++) pipe(steps(12.4, 1.9, 20).map((z) => { const x = SHELF(z) + 0.14 + i * 0.11; return [x, ARM.yb(z) + 0.035 - 0.012 * i, z]; }), 0.036, M.dark, h, 5);
    // Intake in the bend of the steps: rim, dark well, slats.
    const eye = Array.from({ length: 26 }, (_, i) => { const t = (i / 26) * 2 * Math.PI, c = Math.cos(t); return [6.62 - 0.38 * Math.sin(t) * (c > 0 ? 1 : 1 - 0.75 * c * c) + 0.12 * Math.max(0, -c), 6.2 + (c > 0 ? 0.62 : 1.25) * c]; });
    const lay = (x, z, up) => { const xx = Math.min(x, ARM.xo(z) - 0.03); return [x, ARM.topY(xx, z) + up, z]; };
    const c0 = [6.6, 5.95], ring = (k, up) => eye.map(([x, z]) => lay(c0[0] + (x - c0[0]) * k, c0[1] + (z - c0[1]) * k, up));
    K.skin([ring(1.12, 0.1), ring(1.06, 0.29), ring(0.94, 0.27), ring(0.88, 0.16)], M.bronze, { ...Q, caps: [false, false], crease: 60 });
    K.skin([ring(0.93, 0.12), ring(0.93, 0.19)], M.black, Q);
    for (const z of steps(6.35, 5.3, 6)) K.bar(lay(6.42, z, 0.215), lay(6.82 - (6.35 - z) * 0.1, z, 0.215), 0.06, 0.04, M.steel, Q);
    // Long slit at the rear and the line that crosses the steps.
    pipe([[7.18, 0.4], [7.12, -0.1], [6.98, -0.7], [6.8, -1.2], [6.68, -1.5]].map(([x, z]) => lay(x, z, 0.02)), (t) => 0.13 * Math.sin(Math.PI * clamp(t + 0.12)) + 0.02, M.black, h, 10);
    pipe([[7.33, 0.45], [7.27, -0.1], [7.12, -0.8], [6.95, -1.35], [6.72, -1.68], [6.58, -1.5], [6.72, -1.0], [6.9, -0.4], [7.05, 0.35]].map(([x, z]) => lay(x, z, 0.01)), 0.055, M.bronze, h, 7);
    pipe(steps(0, 1, 12).map((t) => { const z = 5.5 - 4.9 * t, x = 5.12 + 1.95 * t ** 0.9; return lay(x, z, 0.23 * (1 - smooth(0.35, 0.75, t)) + 0.03); }), 0.03, M.bronze, h, 6);
    // Keel fin on the outside, with its lamp.
    K.skin(steps(0, 1, 9).map((t) => { const z = 6.6 - 4.6 * t, y = ARM.yw(z) - 0.85 * (ARM.yw(z) - ARM.yb(z)), x = ARM.sideX(y, z) - 0.08, w = 0.42 * Math.sin(Math.PI * t) ** 0.8 + 0.01; return [[x - 0.05, y + 0.06, z], [x + w * 0.45, y - w * 0.75 + 0.02, z], [x + w * 0.42, y - w * 0.85, z], [x - 0.15, y - 0.02, z]]; }), M.bronze, { ...Q });
    for (const [z, f] of [[2.0, 0.45], [6.9, 0.55]]) { const y = ARM.yw(z) - f * (ARM.yw(z) - ARM.yb(z)); K.box(0.09, 0.07, 0.3, ARM.sideX(y, z) + 0.0, y, z, M.cyan, Q); }

    // MARK: Tip: plate, eye, drum, cannon
    K.slab([[16.3, -0.62], [16.3, -1.6], [16.75, -1.6], [16.75, -0.62]], 3.4, 4.9, M.dark, Q);
    K.prism([[3.25, -0.6], [4.5, -0.62], [5.05, -0.78], [5.3, -1.1], [5.1, -1.5], [4.75, -1.72], [4.35, -1.5], [4.15, -1.1], [3.25, -0.86]], 16.7, 17.0, M.grey, { ...Q, bevel: 0.04 });
    K.lathe([[0.45, 0], [0.45, 0.14], [0.4, 0.18], [0.33, 0.15], [0.33, 0.02]], 4.78, -1.12, 16.96, M.steel, 'z', { ...Q, segments: 32 });
    K.lathe([[0.33, 0], [0.3, 0.07], [0.2, 0.12], [0, 0.15]], 4.78, -1.12, 16.96, M.lens, 'z', { ...Q, segments: 28 });
    for (let i = 0; i < 3; i++) K.box(0.05, 0.16, 0.05, 3.95 + i * 0.1, -0.83, 17.01, M.black, Q);
    K.cylinder(0.07, 0.08, 3.5, -0.73, 17.0, M.steel, 'z', { ...Q, segments: 12 }); K.bar([3.55, -0.72, 17.0], [3.95, -0.68, 17.0], 0.05, 0.05, M.dark, Q);
    for (const [x, y] of [[4.35, -0.7], [4.6, -0.68], [5.15, -1.35], [4.95, -1.58], [4.3, -1.35], [4.25, -0.95]]) K.cylinder(0.03, 0.05, x, y, 17.01, M.black, 'z', { ...Q, segments: 8 });
    K.lathe([[0, -0.62], [0.2, -0.62], [0.27, -0.52], [0.27, -0.2], [0.24, -0.17], [0.24, 0.17], [0.27, 0.2], [0.27, 0.52], [0.2, 0.62], [0, 0.62]], 3.85, -1.42, 16.6, M.steel, 'x', { ...Q, segments: 20 });
    // Cannon along the inner side of the tip.
    K.lathe([[0, -0.9], [0.12, -0.9], [0.2, -0.7], [0.21, 0], [0.15, 0.25], [0.12, 0.3], [0, 0.3]], 3.3, -1.02, 15.5, M.dark, 'z', { ...Q, segments: 14 });
    for (let i = 0; i < 3; i++) K.lathe([[0.2, 0], [0.25, 0.04], [0.25, 0.12], [0.2, 0.16]], 3.3, -1.02, 14.9 + i * 0.32, M.steel, 'z', { ...Q, segments: 14 });
    for (const e of [-1, 1]) K.skin([[15.7, 0.07], [16.4, 0.075], [17.1, 0.05], [17.42, 0.025]].map(([z, r]) => [[3.3 - r, -1.02 + e * 0.03, z], [3.3 - r * 0.6, -1.02 + e * (0.05 + r), z], [3.3 + r * 0.6, -1.02 + e * (0.05 + r), z], [3.3 + r, -1.02 + e * 0.03, z]]), M.steel, { ...Q, crease: 20 });
    pipe([[5.35, -0.85, 16.9], [5.42, -0.85, 17.9]], 0.012, M.steel, h, 5);

    // MARK: Front foot: strut then sole
    const P = [3.85, -1.45, 15.05], E = [3.85, -1.62, 16.25];
    const strut = K.group(`Gear_${n}F`, (P[0] - POSE.pitchAt[0]) * s, P[1] - POSE.pitchAt[1], P[2] - POSE.pitchAt[2], pitch);
    const u = { parent: holder(s, strut) };
    K.cylinder(0.24, 0.95, ...P, M.steel, 'x', { ...u, segments: 20 }); K.cylinder(0.2, 1.0, ...E, M.steel, 'x', { ...u, segments: 20 });
    for (const e of [-0.3, 0.3]) K.bar([P[0] + e, P[1], P[2]], [E[0] + e, E[1], E[2]], 0.24, 0.36, M.grey, { ...u, bevel: 0.07 });
    K.bar([P[0], P[1] + 0.1, P[2] + 0.1], [E[0], E[1] + 0.12, E[2] - 0.1], 0.16, 0.14, M.steel, u);
    const foot = K.group(`Foot_${n}`, (E[0] - P[0]) * s, E[1] - P[1], E[2] - P[2], strut);
    const f = { parent: holder(s, foot) };
    const sole = [[3.0, 17.3], [4.62, 17.3], [4.78, 12.6], [4.45, 12.05], [3.72, 13.0], [3.15, 14.0]];
    K.shell(sole, -1.94, -2.02, M.grey, { ...f, round: 0.03, cell: 0.8 });
    K.shell(sole.map(([x, z]) => [3.88 + (x - 3.88) * 0.95, 14.7 + (z - 14.7) * 0.985]), -2.0, -2.1, M.dark, { ...f, round: 0.02, cell: 0.8 });
    K.shell(sole.map(([x, z]) => [3.88 + (x - 3.88) * 0.9, 14.7 + (z - 14.7) * 0.97]), -2.08, -2.17, M.belly, { ...f, round: 0.03, cell: 0.8 });
    sole.forEach((p, i) => { const q = sole[(i + 1) % sole.length]; K.bar([p[0], -1.92, p[1]], [q[0], -1.92, q[1]], 0.08, 0.1, M.steel, f); });
    for (const z of steps(16.6, 13.2, 6)) K.bar([3.3 + (17 - z) * 0.09, -1.93, z], [4.55, -1.93, z - 0.45], 0.07, 0.05, M.dark, f);
    for (const x of [3.3, 4.4]) { K.box(0.12, 0.34, 0.8, x, -1.8, 16.25, M.grey, f); K.cylinder(0.17, 0.16, x, -1.72, 15.75, M.steel, 'x', { ...f, segments: 14 }); }

    // MARK: Link to the shoulder
    const L = [4.87, 0.33, -5.05];
    const link = K.group(`Link_${n}`, L[0] * s, L[1], L[2]);
    const l = { parent: holder(s, link) };
    const beam = [[4.95, -4.75, 0.34, 0.34], [5.15, -4.35, 0.33, 0.36], [5.45, -3.7, 0.4, 0.3], [5.58, -3.35, 0.36, 0.24]];
    const sq = ([x, z, w, y], k, dy = 0) => { const a = 0.4; return [[-1, -0.7], [-0.8, -1], [0.8, -1], [1, -0.7], [1, 0.7], [0.8, 1], [-0.8, 1], [-1, 0.7]].map(([i, j]) => [x + i * w * k * Math.cos(a), L[1] + dy + j * y * k, z - i * w * k * Math.sin(a)]); };
    K.skin(beam.map((b) => sq(b, 1)), M.grey, { ...l, crease: 30 });
    K.skin(beam.slice(1).map((b, i) => sq([b[0], b[1], b[2] * 0.8, b[3] * 0.25], 1, b[3] * 0.8 + 0.02 * (i < 9))), M.bronze, { ...l, crease: 30 });
    K.cylinder(0.3, 0.75, 5.6, L[1], -3.3, M.steel, 'y', { ...l, segments: 20 }); K.cylinder(0.18, 0.95, 5.6, L[1], -3.3, M.dark, 'y', { ...l, segments: 16 });
  };
  arm(1); arm(-1);

  // MARK: Side pods and tails

  const half = (s) => {
    const n = s > 0 ? 'R' : 'L', h = holder(s), Q = { parent: h };
    for (const [t, zz] of [[POD, steps(-5.3, -12.55, 30)], [TAIL, steps(-12.45, -16.4, 16)]]) {
      const rows = zz.map((z) => [...steps(0, 1, 13).map((k) => [...t.top(z, k), z]), ...steps(0, 1, 11).slice(1).map((k) => [...t.low(z, k), z]), [t.xi(z) + 0.12, t.yb(z) + 0.3, z], [t.xi(z) + 0.02, t.yt(z) - 0.25, z]]);
      surf(rows, M.skin, { ...Q, from: (i) => [(t.xi(zz[i]) + t.xo(zz[i])) / 2, t.yw(zz[i]), zz[i]], closed: true, crease: 40 });
      face(rows[0].map(([x, y]) => [x, y]), zz[0], 1, M.dark, h); face(rows.at(-1).map(([x, y]) => [x, y]), zz.at(-1), -1, M.dark, h);
    }
    // Ring where the tail meets the pod.
    K.skin([[-12.3, 1.0], [-12.36, 1.025], [-12.62, 1.02], [-12.7, 0.97]].map(([z, k]) => { const t = POD, zz = Math.max(z, -12.55), cx = 3.4, cy = 0.5; return [...steps(0, 1, 10).map((q) => t.top(zz, q)), ...steps(0, 1, 8).slice(1).map((q) => t.low(zz, q))].map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k, z]); }), M.grey, Q);
    // Shoulder: ribbed barrel the link turns on.
    const L = [4.87, 0.33, -5.05];
    K.lathe([[0, -1.02], [0.52, -1.02], [0.66, -0.9], [0.68, -0.3], [0.6, -0.27], [0.6, 0.27], [0.68, 0.3], [0.7, 0.42], [0.66, 0.45], [0.7, 0.48], [0.7, 0.6], [0.66, 0.63], [0.68, 0.66], [0.66, 0.8], [0.5, 0.95], [0.3, 1.0], [0, 1.0]], ...L, M.grey, 'y', { ...Q, segments: 36 });
    K.cylinder(0.48, 0.1, L[0], -0.72, L[2], M.belly, 'y', { ...Q, segments: 28 });
    // Tail blades and needles.
    for (const [y0, y1, len, m] of [[0.62, 0.72, 1.0, M.grey], [0.42, 0.52, 1.25, M.belly], [0.2, 0.3, 0.8, M.grey]]) K.slab([[-16.2, y0 - 0.05], [-16.2, y1 + 0.06], [-16.4 - len * 0.8, y1], [-16.4 - len, y0 + 0.03], [-16.4 - len * 0.7, y0]], 3.5, 3.68, m, { ...Q, bevel: 0.03 });
    pipe([[3.59, 0.47, -17.4], [3.59, 0.47, -18.1]], 0.012, M.steel, h, 5); K.cylinder(0.05, 0.4, 3.59, 0.47, -17.55, M.steel, 'z', { ...Q, segments: 8 });
    K.box(0.04, 0.14, 0.2, 3.74, 0.42, -16.3, mat('NavRed', 0xa02020, { emissive: 0xff2020, emissiveIntensity: 0.8 }), Q);
    // Slits on the outer side.
    pipe(steps(-9.7, -11.6, 9).map((z) => [POD.sideX(0.62, z) + 0.0, 0.62, z]), (t) => 0.02 + 0.09 * Math.sin(Math.PI * t), M.black, h, 8);
    pipe(steps(-9.5, -11.85, 9).map((z) => [POD.sideX(0.74, z) + 0.01, 0.74, z]), 0.03, M.bronze, h, 6); pipe(steps(-9.5, -11.85, 9).map((z) => [POD.sideX(0.5, z) + 0.01, 0.5, z]), 0.03, M.bronze, h, 6);
    for (const [x, z] of [[4.62, -8.5]]) { K.cylinder(0.13, 0.08, x, POD.topY(x, z), z, M.dark, 'y', { ...Q, segments: 18 }); K.lathe([[0.09, 0], [0.06, 0.05], [0, 0.07]], x, POD.topY(x, z) + 0.03, z, M.steel, 'y', { ...Q, segments: 14 }); }

    // MARK: Cockpit nacelle
    const cx = 2.5;
    const nac = [[-2.35, 2.5, 0.12, 0.6, 0.25, 0.35], [-2.6, 2.5, 0.1, 0.92, 0.36, 0.62], [-3.4, 2.52, 0, 1.18, 0.46, 1.0], [-4.6, 2.5, -0.1, 1.36, 0.56, 1.38], [-6.0, 2.45, -0.1, 1.42, 0.62, 1.62], [-6.6, 2.42, -0.05, 1.42, 1.15, 1.68], [-8.0, 2.32, 0, 1.4, 1.4, 1.62], [-9.6, 2.12, 0.1, 1.3, 1.35, 1.45], [-11.2, 1.85, 0.25, 1.2, 1.2, 1.25], [-12.4, 1.62, 0.33, 1.12, 1.08, 1.1], [-12.9, 1.54, 0.35, 1.08, 1.05, 1.06]];
    const NC = [1, 2, 3, 4, 5].map((k) => spline(nac.map((r) => [r[0], r[k]])));
    K.skin(steps(-2.35, -12.9, 34).map((z) => oval(z, NC[0](z), NC[1](z), NC[2](z), NC[3](z), NC[4](z), 40, 2.15)), M.belly, Q);
    // Flowing ribs along its belly, toward the engine.
    for (const [a0, a1, r] of [[-0.55, -1.0, 0.07], [-0.95, -1.25, 0.06], [-1.85, -1.45, 0.06], [-2.25, -1.75, 0.07], [-2.6, -2.1, 0.05]]) pipe(steps(-6.9, -12.3, 14).map((z) => { const t = (-6.9 - z) / 5.4, a = a0 + (a1 - a0) * t; const c = Math.cos(a), q = Math.sin(a), e = 2 / 2.15; return [NC[0](z) + NC[2](z) * Math.sign(c) * Math.abs(c) ** e, NC[1](z) + NC[4](z) * Math.sign(q) * Math.abs(q) ** e, z]; }), (t) => 0.015 + r * Math.sin(Math.PI * t), M.grey, h, 7);
    // Belly thruster lenses and vents.
    for (const [x, y, z, r] of [[3.32, -0.75, -4.35, 0.17], [1.5, -0.95, -4.6, 0.24]]) { K.lathe([[r + 0.08, 0], [r + 0.06, 0.1], [r, 0.12], [r - 0.03, 0.03]], x, y, z, M.grey, 'z', { ...Q, segments: 22 }); K.cylinder(r, 0.12, x, y, z, M.black, 'z', { ...Q, segments: 18 }); }

    // Canopy: a drop-shaped bubble; the bronze fairing carries on behind it.
    const w = spline([[-2.22, 0.02], [-2.3, 0.3], [-2.5, 0.55], [-2.9, 0.76], [-3.6, 0.87], [-4.6, 0.9], [-6, 0.84], [-7.4, 0.72], [-8.6, 0.6]]);
    const y1 = spline([[-2.22, 0.86], [-2.3, 1.1], [-2.5, 1.36], [-2.9, 1.64], [-3.6, 1.85], [-4.5, 1.93], [-6, 1.86], [-7.4, 1.72], [-8.6, 1.55]]);
    const bubble = (z, v, k = 1) => { const a = v * Math.PI, c = Math.cos(a), q = Math.sin(a); return [cx + w(z) * k * Math.sign(c) * Math.abs(c) ** 0.9, 0.66 + (y1(z) - 0.66) * k * q ** 0.82, z]; };
    const edge = (v) => -5.35 - 0.95 * Math.abs(2 * v - 1) ** 1.3; // where glass gives way to bronze
    const vs = steps(0, 1, 22), mid = () => [cx, 0.7, -5];
    surf(vs.map((v) => [...[0, 0.012, 0.03, 0.07, 0.13, 0.2, 0.3, 0.4, 0.5, 0.62, 0.75, 0.88, 1].map((u) => bubble(-2.22 + (edge(v) + 2.22) * u, v))]), M.glass, { ...Q, from: mid });
    surf(vs.map((v) => steps(0, 1, 10).map((u) => bubble(edge(v) + 0.02 + (-8.4 - edge(v)) * u, v, 1.025))), M.bronze, { ...Q, from: () => [cx, 0.2, -6.8] });
    const rib = (points, r = 0.028) => pipe(points, r, M.dark, h, 6);
    rib(vs.map((v) => bubble(edge(v), v, 1.02)), 0.035);
    rib(vs.map((v) => bubble(-4.15 + 0.35 * Math.sin(v * Math.PI) - 0.35, v, 1.01)));
    rib(steps(-4.15, -5.35, 6).map((z) => bubble(z, 0.5, 1.01)));
    // Cockpit: tub, seat, console, stick, lit ribs behind.
    K.shell([[1.75, -2.75], [3.25, -2.75], [3.3, -5.9], [1.7, -5.9]], 0.52, 0.44, M.dark, { ...Q, round: 0.03, cell: 0.8 });
    for (const e of [-1, 1]) pipe(steps(-2.7, -6.0, 8).map((z) => [cx + e * (w(z) * 0.94), 0.7, z]), 0.11, M.bone, h, 8);
    K.skin([[0.86, -3.75, 0.2], [0.72, -4.05, 0.27], [0.7, -4.4, 0.28], [0.86, -4.62, 0.27], [1.2, -4.8, 0.25], [1.5, -4.95, 0.2], [1.72, -5.02, 0.12]].map(([y, z, r]) => { const b = y > 0.8 && z < -4.5; return [[cx - r, y + 0.05, z + (b ? 0.05 : 0)], [cx - r * 0.5, y, z], [cx + r * 0.5, y, z], [cx + r, y + 0.05, z + (b ? 0.05 : 0)], [cx + r * 0.9, y - (b ? 0.02 : 0.13), z - (b ? 0.14 : 0)], [cx - r * 0.9, y - (b ? 0.02 : 0.13), z - (b ? 0.14 : 0)]]; }), M.steel, { ...Q, crease: 50 });
    K.cylinder(0.12, 0.3, cx, 0.6, -4.35, M.dark, 'y', { ...Q, segments: 12 });
    K.box(0.9, 0.3, 0.3, cx, 0.8, -2.95, M.dark, { ...Q, bevel: 0.08, turn: [0.5, 0, 0] });
    for (const [x, y, z, a] of [[cx, 1.02, -3.12, 0], [cx - 0.36, 0.93, -3.2, 0.5], [cx + 0.36, 0.93, -3.2, -0.5]]) K.box(0.3, 0.2, 0.02, x, y, z, M.screen, { ...Q, turn: [-0.35, Math.PI + a, 0] });
    for (const e of [-1, 1]) { K.bar([cx + e * 0.4, 0.6, -3.8], [cx + e * 0.38, 0.92, -3.7], 0.06, 0.06, M.dark, Q); K.box(0.2, 0.05, 0.7, cx + e * 0.55, 0.78, -4.0, M.bone, Q); }
    for (let i = 0; i < 7; i++) { const a = (0.14 + i * 0.12) * Math.PI; pipe([[cx + 0.68 * Math.cos(a), 0.7 + 0.95 * Math.sin(a), -5.1], [cx + 0.4 * Math.cos(a), 0.7 + 0.55 * Math.sin(a), -5.75]], 0.028, M.screen, h, 5); }
    K.prism(vs.map((v) => { const p = bubble(-5.9, v, 0.94); return [p[0], p[1]]; }), -6.0, -5.86, M.dark, Q);

    // Grey frames under the bubble: twin boxes in front, rails along the sides.
    K.prism([[2.78, 0.2], [2.78, 0.76], [3.2, 0.8], [3.55, 0.66], [3.5, 0.3], [3.2, 0.16]], -3.05, -2.05, M.grey, { ...Q, bevel: 0.07 });
    K.prism([[1.52, 0.3], [1.5, 0.66], [1.8, 0.8], [2.28, 0.76], [2.28, 0.2], [1.8, 0.16]], -3.05, -2.05, M.grey, { ...Q, bevel: 0.07 });
    K.prism([[2.2, 0.25], [2.2, 0.62], [2.85, 0.62], [2.85, 0.25]], -3.0, -2.25, M.dark, Q);
    for (const [x, y] of [[3.0, 0.52], [3.0, 0.4], [2.05, 0.52], [2.05, 0.4]]) K.cylinder(0.03, 0.03, x, y, -2.05, M.steel, 'z', { ...Q, segments: 10 });
    const outerRail = steps(-2.35, -8.0, 14).map((z) => { const x = cx + w(z) + 0.05 + 0.5 * smooth(-4.0, -5.0, z), k = 0.24 + 0.55 * smooth(-3.2, -5.0, z) * (1 - 0.35 * smooth(-5.4, -7.5, z)); return [[x - 0.12, 0.92, z], [x + k * 0.5, 0.95 + 0.12 * smooth(-3.5, -5, z), z], [x + k, 0.85 + 0.2 * smooth(-3.5, -5, z), z], [x + k, 0.55, z], [x, 0.4, z], [x - 0.12, 0.6, z]]; });
    K.skin(outerRail, M.grey, { ...Q, crease: 35 });
    K.skin(steps(-2.35, -8.0, 14).map((z) => { const x = cx - w(z) - 0.02, k = 0.16 + 0.12 * smooth(-3, -6, z); return [[x + 0.1, 0.9, z], [x - k * 0.5, 1.0, z], [x - k, 0.9, z], [x - k, 0.6, z], [x + 0.1, 0.6, z]]; }), M.grey, { ...Q, crease: 35 });
    K.slab([[-4.7, 0.1], [-4.7, 0.9], [-5.6, 1.12], [-8.4, 1.25], [-11.5, 1.1], [-11.5, 0], [-8, -0.5], [-5.6, -0.2]], 3.3, 4.25, M.belly, { ...Q, bevel: 0.15 });
    for (let i = 0; i < 3; i++) K.box(0.05, 0.03, 0.16, 3.72 + i * 0.09, 1.09, -5.15 - i * 0.03, M.black, Q);
    // Pipes and joints between pod and back plate.
    pipe([[3.95, 1.42, -8.2], [3.7, 1.5, -9.2], [3.2, 1.52, -10.4], [2.7, 1.5, -11.4], [2.3, 1.42, -12.3], [2.05, 1.35, -13.1]], 0.085, M.grey, h, 9);
    pipe([[3.8, 1.35, -8.0], [3.45, 1.42, -9.2], [2.95, 1.45, -10.4], [2.45, 1.42, -11.5], [2.2, 1.3, -12.4]], 0.05, M.dark, h, 7);
    for (const [x, z] of [[3.5, -9.75], [3.2, -10.4], [2.55, -11.75]]) { K.cylinder(0.14, 0.42, x, 1.52, z, M.steel, 'z', { ...Q, segments: 14 }).rotation.y = 0.45; }
    K.cylinder(0.13, 0.12, 3.62, 1.62, -9.45, M.steel, 'y', { ...Q, segments: 18 }); K.cylinder(0.08, 0.05, 3.62, 1.7, -9.45, M.lens, 'y', { ...Q, segments: 14 });

    // MARK: Belly cannon
    const G = [2.12, -1.86, -6.2];
    K.lathe([[0.5, 0], [0.5, 0.08], [0.42, 0.12], [0.3, 0.06], [0, 0.06]], G[0], -1.62, -6.85, M.dark, 'y', { ...Q, segments: 24 }).scale.set(0.75, -1.4, 1.35);
    K.lathe([[0, -0.75], [0.1, -0.75], [0.17, -0.55], [0.18, -0.1], [0.12, 0.15], [0, 0.15]], ...G, M.steel, 'z', { ...Q, segments: 14 });
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; K.bar([G[0] + 0.17 * Math.cos(a), G[1] + 0.17 * Math.sin(a), G[2] - 0.5], [G[0] + 0.1 * Math.cos(a), G[1] + 0.1 * Math.sin(a), G[2] + 0.3], 0.07, 0.05, M.dark, Q); }
    for (const e of [-1, 1]) K.bar([G[0], G[1] + e * 0.05, G[2]], [G[0], G[1] + e * 0.04, G[2] + 1.35], 0.07, 0.055, M.steel, Q);
    K.bar([G[0], -1.5, G[2] - 0.5], [G[0], G[1], G[2] - 0.35], 0.16, 0.2, M.dark, Q);

    // MARK: Engine
    const E = [1.54, 0.35];
    K.lathe([[0.95, -0.3], [1.08, 0], [1.1, 0.35], [1.02, 0.4], [1.02, 0.62], [1.14, 0.68], [1.16, 1.02], [1.08, 1.1], [1.1, 1.16], [1.1, 1.36], [1.04, 1.44], [0.92, 1.4], [0.88, 1.1], [0.88, 0.7]].map(([r, z]) => [r, z]), ...E, -12.6, M.belly, 'z', { ...Q, segments: 48 }).rotation.x = -Math.PI / 2;
    const ez = (d) => -12.6 - d;
    K.lathe([[1.17, 0], [1.19, 0.03], [1.19, 0.3], [1.15, 0.34]], ...E, ez(0.68), M.bronze, 'z', { ...Q, segments: 48 }).rotation.x = -Math.PI / 2;
    K.lathe([[1.0, 0], [1.06, 0.04], [1.02, 0.08], [0.95, 0.03]], ...E, ez(1.42), M.steel, 'z', { ...Q, segments: 48 }).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * Math.PI, g = K.group('Tooth', E[0], E[1], 0, h); g.rotation.z = a; K.box(0.17, 0.16, 0.42, 0, 0.83, ez(1.2), M.dark, { parent: g, bevel: 0.03 }); if (i % 2) K.box(0.1, 0.05, 0.1, 0, 0.79, ez(1.42), M.steel, { parent: g }); K.box(0.26, 0.05, 0.2, 0, 1.12, ez(0.18), i % 3 ? M.grey : M.dark, { parent: g }); }
    K.lathe([[0.9, 0], [0.62, 0.04], [0.6, 0.16], [0.54, 0.18], [0.52, 0.06], [0, 0.06]], ...E, ez(1.0), M.dark, 'z', { ...Q, segments: 36 }).rotation.x = -Math.PI / 2;
    K.lathe([[0.57, 0], [0.585, 0.03], [0.57, 0.05], [0.55, 0.03]], ...E, ez(1.17), M.steel, 'z', { ...Q, segments: 40 }).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 10; i++) { const g = K.group('Petal', E[0], E[1], 0, h); g.rotation.z = (i / 10) * 2 * Math.PI; K.prism([[-0.03, 0.2], [0.03, 0.2], [0.055, 0.38], [0.02, 0.48], [-0.02, 0.48], [-0.055, 0.38]], ez(1.13), ez(1.05), M.glow, { parent: g, bevel: 0.01 }); }
    K.lathe([[0.17, 0], [0.16, 0.08], [0.1, 0.14], [0, 0.16]], ...E, ez(1.05), M.glow, 'z', { ...Q, segments: 24 }).rotation.x = -Math.PI / 2;
    K.prism([[1.22, 1.38], [1.32, 1.6], [1.76, 1.6], [1.86, 1.38]], ez(1.1), ez(0.2), M.bronze, { ...Q, bevel: 0.05 }); K.box(0.22, 0.06, 0.55, 1.54, 1.61, ez(0.75), M.dark, Q);
    // Small outboard thruster in its fairing.
    K.skin([[-12.2, 0.75, 0.62], [-12.9, 0.62, 0.52], [-13.6, 0.44, 0.42]].map(([z, a, b]) => oval(z, 3.0, 0.42, a * 0.75, b, b, 24)), M.grey, Q);
    K.lathe([[0.26, 0], [0.36, 0], [0.38, 0.1], [0.36, 0.32], [0.3, 0.34], [0.26, 0.1], [0.15, 0.06], [0.13, 0.12], [0, 0.12]], 3.02, 0.42, -13.55, M.steel, 'z', { ...Q, segments: 28 }).rotation.x = -Math.PI / 2;

    // MARK: Rear leg (drawn standing) and its door
    const HIP = [4.1, 0.3, -9.7], splay = K.group(`GearSplay_${n}`, HIP[0] * s, HIP[1], HIP[2]), leg = K.group(`Gear_${n}B`, 0, 0, 0, splay);
    const d = new THREE.Group(); d.scale.x = s; leg.add(d); leg.rotation.x = STOW;
    const q = { parent: d };
    K.cylinder(0.2, 0.7, 0, 0, 0, M.steel, 'x', { ...q, segments: 18 });
    for (const e of [-0.2, 0.2]) K.bar([e, 0, 0], [e * 0.9, -1.45, -0.55], 0.14, 0.34, M.grey, { ...q, bevel: 0.05 });
    K.bar([0, -0.2, 0.05], [0, -1.3, -0.35], 0.16, 0.16, M.steel, q);
    K.cylinder(0.2, 0.56, 0, -1.5, -0.58, M.steel, 'x', { ...q, segments: 18 });
    K.skin([[-1.45, -0.5, 0.17, 0.2], [-1.9, -0.95, 0.2, 0.24], [-2.4, -1.5, 0.15, 0.17], [-2.95, -2.05, 0.1, 0.11]].map(([y, z, a, b]) => Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * 2 * Math.PI; return [a * Math.cos(t), y + b * 0.65 * Math.sin(t), z + b * 0.75 * Math.sin(t)]; })), M.belly, { ...q, crease: 50 });
    pipe([[0, -1.3, -0.75], [0, -2.1, -1.55], [0, -2.8, -2.1]], 0.06, M.steel, d, 8);
    K.lathe([[0, -0.14], [0.16, -0.14], [0.24, -0.04], [0.2, 0.1], [0, 0.16]], 0, -3.02, -2.12, M.steel, 'y', { ...q, segments: 16 });
    for (const a of [-0.5, 0, 0.5, Math.PI]) { const t = K.group('Toe', 0, 0, 0, d); t.position.set(0, -3.02, -2.12); t.rotation.y = a + Math.PI; K.skin([[0.1, 0.1, 0.09, 0], [0.36, 0.1, 0.1, 0.03], [0.55, 0.03, 0.09, -0.02], [0.74, -0.06, 0.05, -0.06]].map(([z, y, r]) => [[-r, -0.17, z], [r, -0.17, z], [r * 0.8, y, z], [0, y + r * 0.5, z], [-r * 0.8, y, z]]), M.dark, { parent: t, crease: 35 }); }
    // Door: a drop-shaped plate under the pod.
    const hinge = [4.95, -0.62, -10.4], door = K.group(`GearDoor_${n}`, hinge[0] * s, hinge[1], hinge[2]);
    const o = { parent: holder(s, door) };
    const drop = [[4.9, -9.1, 0.3], [4.4, -8.75, 0.3], [3.85, -9.1, 0.4], [3.55, -10.2, 0.6], [3.3, -11.4, 0.4], [3.35, -12.3, 0.2], [3.95, -12.25, 0.3], [4.6, -11.4, 0.6]];
    const rounded = drop.flatMap((p, i) => { const b = drop[(i + 1) % drop.length], a = drop[(i + drop.length - 1) % drop.length], c = drop[(i + 2) % drop.length]; return [0, 0.33, 0.66].map((t) => [0, 1].map((k) => 0.5 * (2 * p[k] + (b[k] - a[k]) * t + (2 * a[k] - 5 * p[k] + 4 * b[k] - c[k]) * t * t + (3 * p[k] - a[k] - 3 * b[k] + c[k]) * t ** 3))); });
    const under = (x, z) => POD.yb(z) - 0.03 + 0.32 * Math.max(0, x - POD.xb(z)) ** 2 / Math.max(0.4, POD.xo(z) - POD.xb(z));
    K.shell(rounded, (x, z) => under(x, z) + 0.05, (x, z) => under(x, z) - 0.07, M.steel, { ...o, round: 0.05, cell: 0.3 });
  };
  half(1); half(-1);

  // MARK: Centre: snout, dome, back plate, keel

  const dome = [[-0.0, -2.02], [0.55, -2.06], [1.0, -2.25], [1.32, -2.7], [1.43, -3.4], [1.36, -4.4], [1.12, -5.6], [0.82, -6.6], [0.45, -7.15], [0, -7.28]];
  const full = [...dome, ...dome.slice(1, -1).reverse().map(([x, z]) => [-x, z])];
  const wide = spline(dome.map(([x, z]) => [z, x]).filter((_, i) => i > 0 && i < 9));
  const domeY = (x, z) => { const u = clamp(Math.abs(x) / Math.max(0.3, wide(z) + 0.05)), along = spline([[-7.28, 1.62], [-6.4, 1.86], [-5, 2.0], [-4, 1.96], [-3, 1.68], [-2.4, 1.28], [-2.02, 0.8]])(z); return along - 0.7 * smooth(-7.3, -4.6, z) * u ** 2.6 - 0.12 * u * u; };
  K.shell(full, domeY, (x, z) => Math.min(domeY(x, z) - 0.1, 0.75), M.bronze, { cell: 0.25, round: 0.06, crease: 50 });
  // Grey collar round the dome.
  K.shell([[0, -2.2], [1.25, -2.45], [1.62, -3.2], [1.6, -4.6], [1.45, -6.2], [1.3, -8.3], [-1.3, -8.3], [-1.45, -6.2], [-1.6, -4.6], [-1.62, -3.2], [-1.25, -2.45]], (x, z) => 0.95 + 0.62 * smooth(-3.6, -6.8, z) - 0.05 * x * x, 0.55, M.grey, { cell: 0.35, round: 0.1 });
  for (const s of [1, -1]) {
    const h = holder(s), Q = { parent: h };
    // Small bronze shells behind the dome.
    const c = [0.98, -7.35], ring = (k, y) => Array.from({ length: 22 }, (_, i) => { const t = (i / 22) * 2 * Math.PI, q = Math.cos(t); return [c[0] + 0.42 * k * Math.sin(t) + 0.12 * q, y, c[1] + 0.95 * k * q]; });
    K.skin([ring(1, 1.5), ring(0.96, 1.66), ring(0.8, 1.8), ring(0.5, 1.89), ring(0.15, 1.92)], M.bronze, { ...Q, crease: 60 });
    K.box(0.18, 0.3, 0.5, 0.8, 1.88, -8.1, M.grey, { ...Q, bevel: 0.05 });
    // Snout: brow, cheeks, eyes.
    K.skin(steps(0, 1, 8).map((t) => { const x = 1.55 * t, z = -1.98 - 0.75 * t ** 2.2, y = 0.45 + 0.22 * t; return [[x, y + 0.2, z], [x, y + 0.08, z + 0.07], [x, y - 0.16 - 0.1 * t, z - 0.02], [x, y - 0.24, z - 0.35], [x, y + 0.2, z - 0.5]]; }), M.grey, { ...Q, crease: 35 });
    K.bar([1.3, 0.72, -2.22], [0.95, 0.66, -2.02], 0.08, 0.06, M.dark, Q); K.cylinder(0.07, 0.06, 1.32, 0.7, -2.2, M.cyan, 'z', { ...Q, segments: 14 });
    K.bar([0.35, 0.28, -2.02], [0.95, 0.12, -2.3], 0.07, 0.05, M.cyan, Q);
    pipe([[1.62, 0.9, -2.9], [1.5, 0.85, -2.6], [1.52, 0.55, -2.5]], 0.07, M.dark, h, 8);
    K.skin(steps(0, 1, 7).map((t) => { const x = 0.16 + 1.25 * t, y0 = 0.2 - 0.12 * t, z = -2.15 - 0.5 * t; return [[x, y0, z], [x, y0 - 0.34 - 0.1 * Math.sin(t * 3), z - 0.1], [x, y0 - 0.5, z - 0.35], [x, y0, z - 0.6]]; }), M.belly, { ...Q, crease: 45 });
    // Cheeks: the walls either side of the door, down to the lip.
    const low = spline([[-2.7, -0.25], [-3.4, -0.72], [-4.4, -1.5], [-5.4, -2.12], [-5.8, -2.3], [-7.4, -2.36]]);
    const wall = (y) => 0.6 + 0.5 * smooth(-2.25, -0.6, y);
    K.skin(steps(-2.7, -7.4, 16).map((z) => { const b = low(z), t = 0.7; return [0, 0.25, 0.5, 0.75, 1].map((k) => { const y = b + (t - b) * k; return [wall(y), y, z]; }).concat([1, 0.8, 0.6, 0.4, 0.2, 0.06].map((k) => { const y = b + (t - b) * k; return [wall(y) + 0.2 + 0.32 * Math.sin(Math.PI * clamp(k + 0.05)) * smooth(-2.4, -4, z), y, z]; })); }), M.belly, { ...Q, crease: 45 });
    // Rubbed edge and lights round the doorway.
    pipe(steps(-2.75, -5.5, 10).map((z) => [wall(low(z)) + 0.05, low(z) - 0.0, z + 0.02]), 0.055, M.grey, h, 7);
  }
  // Nose divider and chin.
  K.prism([[-0.12, 0.62], [0.12, 0.62], [0.09, -0.05], [0.16, -0.2], [-0.16, -0.2], [-0.09, -0.05]], -2.6, -1.9, M.grey, { bevel: 0.05 });
  K.prism([[-1.2, 0.0], [1.2, 0.0], [1.15, -0.32], [0.9, -0.42], [-0.9, -0.42], [-1.15, -0.32]], -3.3, -2.3, M.dark, { bevel: 0.08 });

  // Back plate: a peak at the front that falls back into a ridge, two broad plates down to the pods.
  const ridge = spline([[-7.95, 2.98], [-8.4, 2.94], [-9, 2.7], [-9.8, 2.35], [-10.6, 2.08], [-11.6, 1.86], [-12.4, 1.72]]);
  const backY = (x, z) => { const a = Math.abs(x), side = 1.92 - 0.06 * a - 0.055 * a * a - 0.1 * smooth(-10, -12, z); return side + (ridge(z) - side) * (a < 0.2 ? 1 - a * a : 0.96 * Math.exp(-(((a - 0.2) / 0.5) ** 1.35))); };
  const back = [[0, -8.0], [0.5, -7.98], [1.4, -7.95], [2.6, -7.92], [3.42, -7.9], [3.4, -8.8], [3.1, -9.8], [2.55, -10.7], [1.85, -11.45], [1.1, -11.95], [0.95, -11.7], [0.5, -11.75], [0.42, -12.3], [0, -12.35]];
  K.shell([...back, ...back.slice(1, -1).reverse().map(([x, z]) => [-x, z])], backY, (x, z) => backY(x, z) - 0.13, M.bronze, { cell: 0.2, round: 0.05, crease: 50 });
  // Front lip of the plate, the throat under the peak and its slats.
  pipe(steps(-3.42, 3.42, 40).map((x) => [x, backY(x, -7.97) - 0.05, -7.97 + 0.02 * Math.abs(x)]), 0.06, M.steel, root, 7);
  K.prism([[-0.75, 1.4], [0.75, 1.4], [0.45, 2.1], [0.22, 2.75], [-0.22, 2.75], [-0.45, 2.1]], -8.9, -8.6, M.black, { bevel: 0.02 });
  for (let i = 0; i < 11; i++) { const y = 1.7 + i * 0.1, w = 0.16 + 0.42 * (1 - i / 10) ** 1.4; K.box(w * 2, 0.045, 0.3, 0, y, -8.4 + i * 0.012, M.grey, { turn: [0.5, 0, 0] }); }
  for (const s of [1, -1]) {
    const Q = { parent: holder(s) };
    // Windows and slots of the plate.
    K.shell([[0.72, -10.75], [1.4, -10.72], [1.32, -11.35], [0.95, -11.5], [0.72, -11.45]], (x, z) => backY(x, z) + 0.035, (x, z) => backY(x, z) - 0.02, M.dark, { ...Q, cell: 0.25, round: 0.02 });
    K.shell([[0.79, -10.82], [1.33, -10.79], [1.26, -11.31], [0.95, -11.42], [0.79, -11.39]], (x, z) => backY(x, z) + 0.05, (x, z) => backY(x, z), M.lens, { ...Q, cell: 0.25, round: 0 });
    pipe([[1.55, -8.05], [1.52, -8.4], [1.5, -8.8], [1.5, -9.1]].map(([x, z]) => [x, backY(x, z) + 0.0, z]), (t) => 0.02 + 0.06 * Math.sin(Math.PI * t), M.black, Q.parent, 7);
    // Deck between plate and engines.
    K.shell([[0.4, -11.4], [1.6, -11.2], [2.6, -10.6], [2.9, -11.4], [2.75, -12.6], [0.4, -12.7]], (x, z) => 1.5 - 0.1 * (x - 1.5) ** 2, 0.6, M.grey, { ...Q, cell: 0.4, round: 0.08 });
    for (let i = 0; i < 5; i++) K.box(0.04, 0.03, 0.55, 1.15 + i * 0.2, 1.52 - 0.1 * (i * 0.2 - 0.35) ** 2, -12.2, M.black, Q);
    K.cylinder(0.16, 0.22, 0.52, 1.5, -12.75, M.steel, 'y', { ...Q, segments: 18 }); K.cylinder(0.12, 0.26, 0.95, 1.55, -12.1, M.dark, 'y', { ...Q, segments: 16 });
  }
  // Two centre thrusters, one above the other, and the bright spine between them.
  for (const [y, k] of [[1.28, 1], [-0.1, 0.95]]) {
    K.lathe([[0, -0.6], [0.5 * k, -0.6], [0.5 * k, 0], [0.45 * k, 0.05], [0.44 * k, 0.75], [0.37 * k, 0.78], [0.33 * k, 0.5], [0.3 * k, 0.45]], 0, y, -12.85, y > 0 ? M.steel : M.grey, 'z', { segments: 36 }).rotation.x = -Math.PI / 2;
    K.lathe([[0.36 * k, 0], [0.26 * k, 0.05], [0.24 * k, 0.12], [0.19 * k, 0.12], [0.18 * k, 0.04], [0, 0.04]], 0, y, -13.28, M.dark, 'z', { segments: 30 }).rotation.x = -Math.PI / 2;
    K.lathe([[0.17 * k, 0], [0.1 * k, 0.06], [0, 0.08]], 0, y, -13.32, M.glow, 'z', { segments: 20 }).rotation.x = -Math.PI / 2;
  }
  K.prism([[-0.28, 0.95], [0.28, 0.95], [0.12, 0.6], [0.28, 0.25], [-0.28, 0.25], [-0.12, 0.6]], -13.2, -12.3, M.steel, { bevel: 0.05 });
  K.prism([[-2.9, 1.0], [-1.5, 1.45], [1.5, 1.45], [2.9, 1.0], [2.9, -0.3], [1.4, -0.9], [-1.4, -0.9], [-2.9, -0.3]], -12.7, -8.2, M.belly, { bevel: 0.15 });

  // Keel behind the cabin.
  const keel = [[-7.3, 1.08, 0.7, 2.36], [-8.2, 1.05, 0.7, 2.38], [-9.3, 0.95, 0.7, 2.3], [-10.4, 0.82, 0.7, 2.0], [-11.4, 0.68, 0.7, 1.5], [-12.2, 0.55, 0.7, 0.95], [-12.8, 0.4, 0.6, 0.55]];
  const KW = [1, 2, 3].map((k) => spline(keel.map((r) => [r[0], r[k]])));
  K.skin(steps(-7.3, -12.8, 20).map((z) => { const w = KW[0](z), b = -KW[2](z), t = KW[1](z); return [[w * 1.15, t], [w * 1.2, t * 0.3 + b * 0.25], [w * 1.0, b * 0.6], [w * 0.75, b * 0.85], [w * 0.58, b * 0.97], [w * 0.4, b], [0, b - 0.02]].flatMap(([x, y], i, all) => { const q = all[i + 1]; return q ? [[x, y, z], [(x + q[0]) / 2 + 0.02, (y + q[1]) / 2, z]] : [[x, y, z]]; }).concat([[w * 0.4, b], [w * 0.58, b * 0.97], [w * 0.75, b * 0.85], [w * 1.0, b * 0.6], [w * 1.2, t * 0.3 + b * 0.25], [w * 1.15, t]].map(([x, y]) => [-x, y, z])); }), M.belly, { crease: 50 });
  K.shell([[-0.36, -8.35], [0.36, -8.35], [0.3, -9.4], [0.2, -10.9], [-0.2, -10.9], [-0.3, -9.4]], (x, z) => -KW[2](z) + 0.02, (x, z) => -KW[2](z) - 0.05, M.dark, { cell: 0.3, round: 0.03 });
  K.shell([[-0.2, -11.0], [0.2, -11.0], [0.16, -12.1], [-0.16, -12.1]], (x, z) => -KW[2](z) + 0.05, (x, z) => -KW[2](z) - 0.05, M.grey, { cell: 0.3, round: 0.03 });
  // Lower lip with its lamps, where the door hinges.
  K.prism([[-0.62, -2.05], [0.62, -2.05], [0.58, -2.3], [0.42, -2.4], [-0.42, -2.4], [-0.58, -2.3]], -7.5, -5.62, M.grey, { bevel: 0.07 });
  for (const x of [-0.3, -0.15, 0.15, 0.3]) K.box(0.09, 0.07, 0.04, x, -2.27, -5.6, M.black);
  K.box(0.1, 0.05, 0.05, 0, -2.18, -5.6, M.cyan);

  // MARK: Cabin seen through the door
  K.shell([[-1.0, -5.5], [1.0, -5.5], [1.0, -8.2], [-1.0, -8.2]], -1.98, -2.06, M.dark, { round: 0.02, cell: 0.6 });
  K.box(2.1, 2.7, 0.12, 0, -0.65, -8.1, M.dark); K.box(2.0, 0.08, 4.9, 0, 0.66, -5.6, M.dark);
  for (const s of [1, -1]) {
    const Q = { parent: holder(s) };
    for (const z of [-5.9, -6.9, -7.9]) pipe([[0.62, -1.95, z], [0.86, -1.4, z], [0.92, -0.6, z], [0.78, 0.1, z], [0.4, 0.5, z], [0, 0.6, z]], (t) => 0.09 - 0.03 * t, M.bone, Q.parent, 8);
    pipe([[0.18, 0.4, -8.0], [0.24, -0.4, -7.98], [0.2, -1.1, -7.98], [0.42, -1.95, -7.95]], 0.07, M.bone, Q.parent, 8);
    pipe([[0.34, 0.35, -7.98], [0.42, -0.2, -7.96], [0.36, -0.9, -7.96]], 0.03, M.cyan, Q.parent, 6);
    pipe([[0.7, -1.9, -5.7], [0.72, -1.9, -7.9]], 0.03, M.cyan, Q.parent, 6);
  }
  K.box(0.24, 0.5, 0.04, 0, -0.8, -8.02, M.screen);

  // MARK: Door: outside a smooth plate, inside the steps. Hinged at the lip.
  const J = [0, -2.16, -5.5], top = [0, -0.3, -2.62];
  const ramp = K.group('Ramp', ...J), R = { parent: ramp };
  const span = Math.hypot(top[1] - J[1], top[2] - J[2]), lean = Math.atan2(top[1] - J[1], top[2] - J[2]);
  const board = new THREE.Group(); board.rotation.x = -lean; ramp.add(board); // along +z of the board: from hinge to top
  const B = { parent: board };
  const bw = (t) => 0.6 + 0.5 * smooth(0, 0.85, t);
  K.skin(steps(0, 1, 12).map((t) => { const w = bw(t) - 0.02, z = 0.05 + (span - 0.05) * t, sag = 0.16 * Math.sin(Math.PI * clamp(t * 0.95 + 0.05)); return [[-w, 0, z], [-w, -0.08, z], [-w * 0.8, -0.1 - sag, z], [-w * 0.3, -0.12 - sag * 1.15, z], [w * 0.3, -0.12 - sag * 1.15, z], [w * 0.8, -0.1 - sag, z], [w, -0.08, z], [w, 0, z]]; }), M.belly, { ...B, crease: 30 });
  K.shell([[-0.55, 0.9], [0.55, 0.9], [0.66, 2.0], [0.6, 2.7], [-0.6, 2.7], [-0.66, 2.0]], -0.2, (x, z) => -0.15 - 0.19 * Math.sin(Math.PI * clamp((z / span) * 0.95 + 0.05)), M.grey, { ...B, cell: 0.4, round: 0.04 });
  for (const t of steps(0.08, 0.95, 8)) { K.box(bw(t) * 1.75, 0.07, 0.24, 0, 0.05, span * t, M.dark, { ...B, turn: [lean * 0.35, 0, 0] }); K.box(bw(t) * 1.7, 0.03, 0.03, 0, 0.09, span * t + 0.12, M.steel, B); }
  for (const s of [1, -1]) { pipe(steps(0.03, 0.97, 8).map((t) => [s * (bw(t) - 0.05), 0.05, span * t]), 0.035, M.cyan, board, 6); K.cylinder(0.1, 0.12, s * 0.6, 0, 0.02, M.steel, 'x', { ...B, segments: 14 }); }

  const pair = (name) => [`${name}_R`, `${name}_L`];
  return bake(THREE, root, {
    moving: ['Ramp', ...['ArmYaw', 'ArmPitch', 'Foot', 'Link', 'GearSplay', 'GearDoor'].flatMap(pair), 'Gear_RF', 'Gear_LF', 'Gear_RB', 'Gear_LB'],
    keep: (x, y, z) => Math.abs(x) < 1.2 && y > -2.1 && y < 0.8 && z < -2.6 && z > -8.2,
    noShadow: ['Glass', 'Lamp', 'Screen', 'Lens', 'EngineGlow', 'NavRed'],
    maxEdge: 1.6,
    uv: (material, p, n) => {
      if (material.name === 'Skin') { const [u, v] = p[2] > -4.7 ? armUv(Math.abs(p[0]), p[1], p[2]) : podUv(Math.abs(p[0]), p[1], p[2]); return [u, 1 - v]; }
      const [x, y, z] = n.map(Math.abs), k = material.name === 'Bronze' ? 3 : 1.6;
      return (y > x && y > z ? [p[2], p[0]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / k);
    },
  });
}
/** Stowed turn of the rear legs, radians: laid back inside the pods. */
const STOW = 0.9;
