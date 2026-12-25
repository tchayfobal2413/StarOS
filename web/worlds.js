// Worlds of the Star Map: planets, moons, rings, suns, nebulae. Everything is painted by the GPU from
// noise, once per world, following hand-set looks (colors, seas, clouds, relief) chosen after seeing public
// pictures of each world. No game image or texture is used, and the maps are not the real geography.

import * as THREE from './vendor/three.module.js';

// MARK: - Small tools

/** FNV-1a: the same text always gives the same layout. */
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Final mix, so "i101" and "i102" land far apart.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const unit = (text) => hash(text) / 4294967296;
export const key = (text) => (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// MARK: - Looks

/**
 * One look per known world. `colors`: ground, low to high. `freq`, `stretch` (bands along the latitude),
 * `warp` (swirls), `contrast`, `rough` (fine relief), `bump`, `craters`: the ground. `sea`: [color, level
 * from -1 to 1]. `accent`: [color, amount] for patches. `cap`: polar ice. `clouds`: [color, cover, stretch].
 * `haze`: air over the whole disc. `atmo`: color of the rim. `city`, `lava`: lights. `ring`: see ringMesh.
 */
const LOOKS = {
  // Stanton
  hurston: { about: 'Super-Terre minière de Hurston Dynamics', colors: ['#3f3630', '#6b5b4c', '#8b7c69', '#a08468', '#b0593a'], freq: 1.5, contrast: 1.1, sea: ['#5d7470', -0.42], accent: ['#b4512f', 0.3], clouds: ['#f1ecd8', 0.4, 1.2], haze: 0.34, atmo: '#d8efe6', city: 0.25, size: 1.6 },
  crusader: { about: 'Géante gazeuse à l’air respirable en altitude', gas: true, colors: ['#96607f', '#c496ab', '#e8cfd0', '#f4ead8', '#fdf9ee'], freq: 1.25, stretch: 4.2, warp: 1.5, contrast: 1.25, bump: 0.35, haze: 0.08, atmo: '#8fd6ff', size: 2.5 },
  arccorp: { about: 'Planète entièrement urbanisée', colors: ['#2b3431', '#4a5752', '#66746e', '#84918a', '#a3a698'], freq: 2.2, contrast: 1, rough: 1.4, accent: ['#7a5240', 0.25], clouds: ['#d6dfd2', 0.4, 1], haze: 0.2, atmo: '#a5dcd6', city: 1, size: 1.5 },
  microtech: { about: 'Monde glacé au climat froid', colors: ['#b7c0cd', '#dfe3ea', '#f3efee', '#ffffff'], freq: 1.6, contrast: 1.3, sea: ['#486da2', -0.12], cap: 0.75, clouds: ['#fff6f0', 0.36, 1.2], haze: 0.12, atmo: '#c9e6ff', city: 0.2, size: 1.55 },
  arial: { about: 'Lune brûlante de Hurston', colors: ['#7a3c05', '#b8620a', '#dc8611', '#f3b022', '#ffdc55'], freq: 2.4, warp: 1.6, contrast: 1.5, haze: 0.12, atmo: '#ffa52e' },
  aberdeen: { about: 'Lune soufrée aux anciennes prairies mortes', colors: ['#86692b', '#b08f43', '#c9a855', '#dfc173'], freq: 3, contrast: 0.7, rough: 1.8, bump: 1.3, craters: 0.5, haze: 0.08, atmo: '#f0d36a' },
  magda: { about: 'Lune de Hurston aux roches roses', colors: ['#8d5a5c', '#a86a66', '#c4705c', '#d98a72', '#eab296'], freq: 1.5, warp: 1.9, contrast: 1.4, accent: ['#3fb2cf', 0.16], haze: 0.06, atmo: '#a9e6f0' },
  ita: { about: 'Lune de Hurston rayée de gris et de vert', colors: ['#4c4f4a', '#6f7a70', '#8ea394', '#c6cfb6', '#b3714f'], freq: 1.5, stretch: 2.1, warp: 1.3, contrast: 1.35, haze: 0.08, atmo: '#a9e8d0' },
  cellin: { about: 'Plus de cent volcans endormis', colors: ['#4e5a66', '#74838f', '#a3b1be', '#cfdae5', '#f0f5fa'], freq: 1.6, stretch: 1.6, warp: 1.1, contrast: 1.4, rough: 1.2, craters: 0.35, haze: 0.06, atmo: '#c5dcf0' },
  daymar: { about: 'Lune désertique de Crusader', colors: ['#84503f', '#a86c57', '#c18a74', '#d6a48e', '#ecc9b6'], freq: 1.9, stretch: 1.2, warp: 1.2, contrast: 1.3, craters: 0.25, haze: 0.06, atmo: '#f0c4b0' },
  yela: { about: 'Croûte de glace et anneau d’astéroïdes', colors: ['#40566c', '#5f7a94', '#8ba4ba', '#d6e2ec', '#ffffff'], freq: 1.3, stretch: 1.9, warp: 1.2, contrast: 1.7, rough: 1.2, haze: 0.05, atmo: '#b5d6f5', ring: { inner: 1.5, outer: 2.45, color: '#7f9cc4', density: 0.6, rocks: 900 } },
  lyria: { about: 'Glace sale et cryovolcans actifs', colors: ['#4870a8', '#7ba0d2', '#a0bfe6', '#c3d9f3', '#ffffff'], freq: 1.8, stretch: 2.1, warp: 1.9, contrast: 1.2, haze: 0.08, atmo: '#79b2ff' },
  wala: { about: 'Sol nu semé de géodes', colors: ['#34343f', '#565767', '#82839a', '#b3b2c6', '#e6e8f2'], freq: 2, stretch: 1.3, warp: 1.7, contrast: 1.7, rough: 1.4, accent: ['#bfe6e2', 0.16], haze: 0.03, atmo: '#8faee6' },
  calliope: { about: 'Vents violents et nuits glaciales', colors: ['#94b0cf', '#bcd3ea', '#d9e8f6', '#f3f9ff'], freq: 2, stretch: 1.5, warp: 2.2, contrast: 1.1, haze: 0.08, atmo: '#cfe8ff' },
  clio: { about: 'Océans liquides et montagnes enneigées', colors: ['#d0bcbc', '#e6d6d6', '#f3e9e7', '#ffffff'], freq: 1.3, contrast: 1.2, sea: ['#7f978c', -0.02], haze: 0.14, atmo: '#efe6e2' },
  euterpe: { about: 'Océans gelés, la plus petite lune de microTech', colors: ['#aab2d6', '#c8cee8', '#e0e4f4', '#ffffff'], freq: 1.6, stretch: 1.7, warp: 1.4, contrast: 1, haze: 0.12, atmo: '#d5dbff' },
  // Pyro
  pyroi: { about: 'Roche brûlée au ras des éruptions de l’étoile', colors: ['#0648b8', '#0b76e6', '#1f9dff', '#5cc0ff', '#c4ecff'], freq: 2.4, warp: 1.6, contrast: 1.1, rough: 1.3, haze: 0.16, atmo: '#1f86ff', size: 1.05 },
  monox: { about: 'Atmosphère de monoxyde de carbone', colors: ['#4a2a2a', '#7c4a44', '#a8675c', '#c98d7c', '#e2b9a8'], freq: 2, stretch: 1.4, warp: 1.3, contrast: 1.3, clouds: ['#f0c9b6', 0.24, 1.4], haze: 0.12, atmo: '#f7b7a5', size: 1.3 },
  bloom: { about: 'Monde glacé et habitable, repaire de hors-la-loi', colors: ['#3d5a66', '#6f8890', '#aab9b8', '#e8efef'], freq: 1.5, contrast: 1.2, sea: ['#1558b0', 0.18], cap: 0.86, clouds: ['#fff4ee', 0.5, 1.4], haze: 0.08, atmo: '#4ea4ff', size: 1.45 },
  pyroiv: { about: 'Protoplanète happée par Pyro V', colors: ['#8d4a2e', '#b9643c', '#d98a5c', '#efc3a0'], freq: 1.6, warp: 1.4, contrast: 1.2, sea: ['#1f9a98', -0.08], clouds: ['#fbeee4', 0.38, 1.4], haze: 0.05, atmo: '#7fe6dd', size: 1.2, ring: { inner: 1.35, outer: 1.95, color: '#c9b8a8', density: 0.1, thin: 1 } },
  pyrov: { about: 'Géante gazeuse jaune et verte', gas: true, colors: ['#5f9a45', '#a3c455', '#cfdb62', '#e4e67e', '#f7f3b0'], freq: 1.5, stretch: 2.4, warp: 2.4, contrast: 1, bump: 0.3, haze: 0.16, atmo: '#eaf07a', size: 2.3 },
  terminus: { about: 'Dernière planète de Pyro, cerclée d’anneaux', colors: ['#5a5049', '#857a72', '#a89d92', '#cdbfa6', '#7d7a92'], freq: 1.2, stretch: 2.6, warp: 2.3, contrast: 1.5, haze: 0.08, atmo: '#d9d2cc', size: 1.4, ring: { inner: 1.45, outer: 2.7, color: '#b7aca4', density: 0.13, thin: 1 } },
  ignis: { about: 'Canyons et rivières asséchées', colors: ['#6a3318', '#b85e23', '#e08838', '#f0ab62'], freq: 1.9, warp: 2, contrast: 1.3, accent: ['#5f8f78', 0.14], haze: 0.1, atmo: '#cfeccb' },
  vatra: { about: 'Lune pâle de Pyro V', colors: ['#66756a', '#90a094', '#b3bfb1', '#cfc6b8'], freq: 2.6, stretch: 1.5, contrast: 1, haze: 0.14, atmo: '#d8f0e2' },
  adir: { about: 'Cratères et coulée d’obsidienne de 700 km', colors: ['#2c2a2c', '#4a4343', '#c08e6e', '#dcab8a', '#ebc6a8'], freq: 1.5, warp: 1.4, contrast: 1.9, craters: 0.5, haze: 0.04, atmo: '#8fb4e0' },
  fairo: { about: 'Océan tout autour de l’équateur', colors: ['#6e2738', '#a02f3a', '#d23b2e', '#f0622c', '#a96a80'], freq: 1.5, stretch: 2.8, warp: 1.1, contrast: 1.5, haze: 0.08, atmo: '#ff9aa8' },
  fuego: { about: 'Croûte jaune et noire de sulfures de fer', colors: ['#a86f24', '#d2943a', '#e9b45a', '#f4cd84'], freq: 1.7, contrast: 1.1, clouds: ['#a5a19a', 0.56, 1.7], haze: 0.02, atmo: '#d8c79a' },
  vuur: { about: 'Lune pâle de Pyro V', colors: ['#a8b2ac', '#bfcac4', '#d2dad4', '#d3c0aa'], freq: 1.6, stretch: 2, warp: 1.8, contrast: 0.9, haze: 0.22, atmo: '#e4f2ec' },
  // Nyx
  nyxi: { about: 'Monde terraformé par Genesis', colors: ['#4a4a3c', '#66644e', '#7d7a5f', '#978c70', '#b9a98c'], freq: 1.5, warp: 1.3, contrast: 1.2, rough: 1.2, sea: ['#1c4a66', -0.14], accent: ['#c07a4c', 0.3], cap: 0.9, clouds: ['#dcdcf0', 0.4, 1.5], haze: 0.06, atmo: '#8fc4ff', size: 1.45 },
  nyxii: { about: 'Monde étouffant sous des nuages d’acide', colors: ['#7d681c', '#a68c2a', '#c0a63a', '#d8c25e'], freq: 1.4, stretch: 1.8, warp: 1.2, contrast: 0.8, clouds: ['#eee2b2', 0.22, 2], haze: 0.18, atmo: '#f0ea6a', size: 1.45 },
  nyxiii: { about: 'Géante de glace balayée par l’ammoniac', gas: true, colors: ['#2a5c80', '#4d8cac', '#7fb6cc', '#b8d6da', '#d8c0b0'], freq: 1.6, stretch: 2.6, warp: 1.8, contrast: 1.1, bump: 0.5, haze: 0.14, atmo: '#59b6ff', size: 2.1 },
  delamar: { about: 'Le plus gros astéroïde de l’anneau Glaciem', colors: ['#20262e', '#38434f', '#56646f', '#7f8d96'], freq: 2.4, contrast: 1.2, rough: 1.3, bump: 0.9, craters: 1.1, lumpy: 0.2, size: 0.9 },
};
const GENERIC = [
  { colors: ['#3b3631', '#665d52', '#938674', '#bcae97'], craters: 0.6 },
  { colors: ['#4a2f20', '#7d5032', '#a9774c', '#d5ab7a'], atmo: '#f0c48c', haze: 0.08, clouds: ['#f4e6d2', 0.25, 1.4] },
  { colors: ['#6f8aa5', '#a9bfd3', '#dbe6ef', '#ffffff'], atmo: '#cfe8ff', haze: 0.1, sea: ['#4d74a0', -0.15] },
  { colors: ['#36452f', '#5b7050', '#8a9a72', '#c0c69c'], atmo: '#bfe0ff', haze: 0.08, sea: ['#24557e', 0], clouds: ['#ffffff', 0.4, 1.3] },
  { colors: ['#1b1210', '#382019', '#523126', '#7a4a36'], lava: '#ff7a2a', craters: 0.3 },
];
const MOONS = [
  { colors: ['#4a4643', '#736d67', '#9a938b', '#c4bdb3'], craters: 0.9 },
  { colors: ['#4d3d30', '#7b6450', '#a68c72', '#cfb79d'], craters: 0.7 },
  { colors: ['#6a7f94', '#9fb3c5', '#d0dce6', '#f6fafd'], craters: 0.4, atmo: '#cfe8ff' },
];

/** Suns: color of the surface and of its light, and how stormy it is. */
const STARS = {
  stanton: { color: '#ffe2a0', storm: 0.35 },
  pyro: { color: '#ff7a36', storm: 1 },
  nyx: { color: '#dbe6ff', storm: 0.25 },
};
const OTHER_STARS = ['#ffd9a0', '#fff4e0', '#ffb07a', '#d8e4ff'];

/** Gas clouds in the sky of each system: two colors, and how much of the sky they fill. */
const SKIES = {
  stanton: { colors: ['#0f4a4c', '#2f8f86'], amount: 0.5 },
  pyro: { colors: ['#5c2408', '#c8641f'], amount: 0.75 },
  nyx: { colors: ['#0d3c66', '#3a8ec0'], amount: 0.8 },
  universe: { colors: ['#1a2a5c', '#6a4a94'], amount: 0.5 },
};

export function lookOf(node) {
  const known = LOOKS[key(node.name)];
  if (known) return { size: 1.3, ...known };
  const list = node.kind === 'moon' ? MOONS : GENERIC;
  return { size: 1.3, ...list[hash(node.id) % list.length] };
}
export function starLook(node) {
  return STARS[key(node.name)] ?? { color: OTHER_STARS[hash(node.id) % 4], storm: 0.4 };
}

// MARK: - Noise, on the GPU

const NOISE = `
  uint mixBits(ivec3 p, uint seed) {
    uvec3 q = uvec3(p + ivec3(32768)) * uvec3(1597334673u, 3812015801u, 2798796415u);
    uint n = (q.x ^ q.y ^ q.z ^ seed) * 1597334677u;
    n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16;
    return n;
  }
  vec3 rand3(ivec3 p, uint seed) {
    uint n = mixBits(p, seed);
    return vec3(uvec3(n, n >> 10, n >> 20) & 1023u) / 1023.0;
  }
  uniform uint seed;
  float corner(ivec3 i, vec3 f, ivec3 o) {
    return dot(rand3(i + o, seed) * 2.0 - 1.0, f - vec3(o));
  }
  float noise(vec3 p) {
    vec3 fl = floor(p); ivec3 i = ivec3(fl); vec3 f = p - fl;
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return 1.25 * mix(
      mix(mix(corner(i, f, ivec3(0,0,0)), corner(i, f, ivec3(1,0,0)), u.x), mix(corner(i, f, ivec3(0,1,0)), corner(i, f, ivec3(1,1,0)), u.x), u.y),
      mix(mix(corner(i, f, ivec3(0,0,1)), corner(i, f, ivec3(1,0,1)), u.x), mix(corner(i, f, ivec3(0,1,1)), corner(i, f, ivec3(1,1,1)), u.x), u.y), u.z);
  }
  float fbm(vec3 p, int octaves) {
    float sum = 0.0, amp = 0.55;
    for (int o = 0; o < octaves; o++) { sum += noise(p) * amp; amp *= 0.52; p = p * 2.03 + vec3(17.3, 5.1, 9.7); }
    return sum;
  }`;

const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Point of the unit sphere for a texture coordinate, the same as THREE.SphereGeometry. */
const SPHERE = `
  varying vec2 vUv;
  vec3 onSphere(vec2 uv) {
    float a = uv.x * 6.283185307, b = (1.0 - uv.y) * 3.141592654;
    return vec3(-cos(a) * sin(b), cos(b), sin(a) * sin(b));
  }`;

const GROUND = `
  ${NOISE}
  ${SPHERE}
  uniform vec3 pal[5], seaColor, accentColor;
  uniform float freq, stretch, warp, contrast, rough, craters, seaLevel, accent, cap, cloudCover, cloudStretch, city, gas;
  uniform vec3 lava;
  uniform vec4 spots[4];
  vec3 swirl(vec3 p) {
    vec3 q = p * vec3(freq, freq * stretch, freq);
    vec3 s = q * vec3(1.0, 0.6, 1.0);
    return q + warp * vec3(fbm(s + 3.1, 4), fbm(s + 17.7, 4) * 0.6, fbm(s + 31.3, 4));
  }
  /** Round craters: a bowl, a raised rim. */
  float bowls(vec3 p) {
    vec3 fl = floor(p), f = p - fl; float h = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      ivec3 o = ivec3(x, y, z); vec3 r = rand3(ivec3(fl) + o, seed + 7u);
      float size = 0.16 + 0.34 * r.x * r.y;
      float d = length(vec3(o) + 0.2 + 0.6 * r - f) / size;
      if (d < 1.5) h += size * (d < 1.0 ? d * d * 1.3 - 0.9 : 0.4 * smoothstep(1.5, 1.0, d));
    }
    return h;
  }
  float ground(vec3 p) {
    vec3 q = swirl(p);
    float e = fbm(q, 7) + rough * 0.16 * fbm(q * 7.0 + 40.0, 4);
    if (craters > 0.0) e += craters * (0.35 * bowls(p * 5.0) + 0.22 * bowls(p * 12.0 + 9.0));
    return e;
  }
  float level(float e) { return e * 2.0 * contrast; }
  vec3 palette(float t) {
    t = clamp(t, 0.0, 0.9999) * 4.0; int i = int(t);
    return mix(pal[i], pal[i + 1], smoothstep(0.0, 1.0, fract(t)));
  }`;

const COLOR_PASS = `
  ${GROUND}
  void main() {
    vec3 p = onSphere(vUv);
    float e = ground(p), l = level(e);
    vec3 c = palette(0.5 + 0.5 * l);
    c *= 1.0 + 0.35 * fbm(p * 24.0, 3) * (1.0 - 0.7 * gas);
    if (accent > 0.0) {
      float a = fbm(swirl(p) * 0.8 + 60.0, 5) * 1.6;
      c = mix(c, accentColor, smoothstep(0.62 - accent, 0.72 - accent, a) * 0.85);
    }
    float urban = city * smoothstep(-0.1, 0.35, fbm(p * 4.0 + 70.0, 4) + city * 0.4 - 0.2);
    c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.0, 0.98, 0.94), urban * 0.4);
    float wet = 1.0 - smoothstep(seaLevel - 0.015, seaLevel + 0.015, l);
    vec3 water = seaColor * mix(1.25, 0.6, smoothstep(seaLevel, seaLevel - 0.6, l));
    c = mix(c, water, wet);
    float ice = smoothstep(cap, cap + 0.05, abs(p.y) + 0.12 * fbm(p * 5.0, 4));
    c = mix(c, vec3(0.9, 0.94, 1.0), ice);
    gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), wet * (1.0 - ice));
  }`;

const RELIEF_PASS = `
  ${GROUND}
  uniform float texel;
  void main() {
    vec3 p = onSphere(vUv);
    vec3 east = normalize(vec3(p.z, 0.0, -p.x) + vec3(1e-5, 0.0, 0.0)), north = cross(p, east);
    float d = texel * 1.6;
    float e = ground(p), l = level(e);
    float dry = smoothstep(seaLevel - 0.01, seaLevel + 0.05, l);
    vec2 slope = vec2(ground(normalize(p + east * d)) - e, ground(normalize(p + north * d)) - e) / d * 0.05 * dry;
    // Lights: streets of the cities, cracks of lava, and the known cities.
    float light = 0.0;
    if (city > 0.0) {
      float where = smoothstep(0.32 - city * 0.4, 0.75 - city * 0.35, fbm(p * 4.0 + 70.0, 4) * 1.3 + 0.2);
      float street = smoothstep(0.80, 1.0, 1.0 - abs(fbm(p * 26.0, 3)) * 3.2);
      float dots = pow(rand3(ivec3(floor(p * 170.0)), seed).x, 7.0);
      light = where * dry * (street * 0.4 + dots * 1.1) * min(1.0, city * 1.6);
    }
    for (int i = 0; i < 4; i++) if (spots[i].w > 0.0) {
      float r = distance(p, spots[i].xyz) / spots[i].w;
      if (r < 1.0) light += (1.0 - r) * (1.0 - r) * (0.35 + 0.9 * rand3(ivec3(floor(p * 260.0)), seed).y);
    }
    if (lava.r > 0.0) light += smoothstep(0.07, 0.0, abs(fbm(p * 4.0 + 9.0, 5))) * smoothstep(-0.1, 0.4, fbm(p * 2.0, 3) + 0.2);
    float cloud = 0.0;
    if (cloudCover > 0.0) {
      vec3 q = p * vec3(2.0, 2.0 * cloudStretch, 2.0) + 90.0;
      q += 1.1 * vec3(fbm(q * 0.7, 4), fbm(q * 0.7 + 8.0, 4), fbm(q * 0.7 + 19.0, 4));
      float n = 0.5 + fbm(q, 7);
      cloud = smoothstep(1.0 - cloudCover - 0.13, 1.0 - cloudCover + 0.16, n);
    }
    gl_FragColor = vec4(clamp(slope, -1.0, 1.0) * 0.5 + 0.5, clamp(light, 0.0, 1.0), cloud);
  }`;

const SKY_PASS = `
  ${NOISE}
  ${SPHERE}
  uniform vec3 low, high;
  uniform float amount;
  void main() {
    vec3 p = onSphere(vUv), q = p * 1.5;
    vec3 w = vec3(fbm(q, 5), fbm(q + 11.0, 5), fbm(q + 23.0, 5));
    float n = fbm(q + 2.2 * w, 7) + 0.5;
    float mask = smoothstep(0.75 - amount * 0.55, 1.15 - amount * 0.35, fbm(p * 1.1 + 40.0, 4) + 0.55 + 0.25 * w.x);
    float veil = pow(clamp(n, 0.0, 1.0), 2.2) * mask;
    float dark = smoothstep(0.02, 0.35, fbm(q * 1.6 - 1.6 * w + 70.0, 6) + 0.12);
    vec3 c = mix(low, high, smoothstep(0.25, 0.75, n)) * veil * (0.35 + 0.65 * dark) + low * 0.035;
    c += (rand3(ivec3(gl_FragCoord.xy, 3), seed) - 0.5) / 300.0;
    gl_FragColor = vec4(sqrt(max(c, 0.0)), 1.0);
  }`;

const lin = (hex) => new THREE.Color(hex); // Three.js converts to linear light

/** Paints the textures of the worlds and of the sky, and keeps them for the life of the map. */
export class Painter {
  constructor(renderer) {
    this.renderer = renderer;
    this.kept = new Map();
    this.queue = [];
    this.scale = 1; // of the textures: less for a weak GPU
    this.camera = new THREE.Camera();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    // One material per pass, kept: a new one for each world would compile its shader again.
    this.passes = new Map();
  }

  material(fragmentShader, uniforms) {
    let material = this.passes.get(fragmentShader);
    if (material) {
      for (const [name, { value }] of Object.entries(uniforms)) material.uniforms[name].value = value;
    } else {
      material = new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms: { ...uniforms }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
      this.passes.set(fragmentShader, material);
    }
    return material;
  }

  /** Compiles the shaders ahead, without blocking when the browser can. */
  warm() {
    const jobs = [this.worldJob({ id: 'warm', name: 'warm' }, { colors: ['#000000', '#ffffff'] }, 16), this.skyJob('universe', 16)];
    const quads = new THREE.Scene();
    for (const job of jobs) for (const pass of job.passes) quads.add(new THREE.Mesh(this.quad.geometry, this.material(pass, job.uniforms)));
    // Compiled for a texture, not for the screen: the colors are not written the same way.
    const target = new THREE.WebGLRenderTarget(4, 4), previous = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(target);
    const done = this.renderer.compileAsync(quads, this.camera);
    this.renderer.setRenderTarget(previous);
    return done.finally(() => target.dispose());
  }

  worldJob(node, look, width, spots = []) {
    const pal = Array.from({ length: 5 }, (_, i) => {
      const f = (i / 4) * (look.colors.length - 1), k = Math.min(look.colors.length - 2, Math.floor(f));
      return lin(look.colors[k]).lerp(lin(look.colors[k + 1]), f - k);
    });
    const v = (value) => ({ value });
    return { width, passes: [COLOR_PASS, RELIEF_PASS], uniforms: {
      seed: v(hash(node.name)), pal: v(pal), freq: v(look.freq ?? 1.8), stretch: v(look.stretch ?? 1), warp: v(look.warp ?? 0.8),
      contrast: v(look.contrast ?? 1.2), rough: v(look.rough ?? 0.8), craters: v(look.craters ?? 0), gas: v(look.gas ? 1 : 0),
      seaColor: v(lin(look.sea?.[0] ?? '#000000')), seaLevel: v(look.sea?.[1] ?? -9),
      accentColor: v(lin(look.accent?.[0] ?? '#000000')), accent: v(look.accent?.[1] ?? 0), cap: v(look.cap ?? 9),
      cloudCover: v(look.clouds?.[1] ?? 0), cloudStretch: v(look.clouds?.[2] ?? 1), city: v(look.city ?? 0),
      lava: v(look.lava ? new THREE.Vector3(1, 1, 1) : new THREE.Vector3()), texel: v((Math.PI * 2) / (width * this.scale)),
      spots: v(Array.from({ length: 4 }, (_, i) => (spots[i] ? new THREE.Vector4(...spots[i][0].toArray(), spots[i][1]) : new THREE.Vector4()))),
    } };
  }

  skyJob(name, width) {
    const look = SKIES[name] ?? SKIES.universe;
    return { width, passes: [SKY_PASS], uniforms: {
      seed: { value: hash(`sky${name}`) }, low: { value: lin(look.colors[0]) }, high: { value: lin(look.colors[1]) }, amount: { value: look.amount },
    } };
  }

  /** Draws the next rows of a job; true once its textures are complete. */
  draw(job, rows) {
    const width = Math.max(8, Math.round(job.width * this.scale)), height = width / 2;
    job.targets ??= [];
    job.row ??= 0;
    const pass = job.passes[job.targets.length - (job.row ? 1 : 0)];
    if (!job.row) {
      job.targets.push(new THREE.WebGLRenderTarget(width, height, {
        depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 4,
      }));
    }
    const target = job.targets.at(-1), count = Math.min(rows, height - job.row);
    target.scissorTest = true;
    target.scissor.set(0, job.row, width, count);
    job.row += count;
    target.texture.generateMipmaps = job.row >= height; // once, with the last rows
    this.quad.material = this.material(pass, job.uniforms);
    const previous = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(previous);
    if (job.row < height) return false;
    job.row = 0;
    return job.targets.length === job.passes.length;
  }

  /** Puts finished textures on what shows them, in place of the smaller ones. */
  finishJob(job) {
    const { made } = job, old = made.targets;
    made.targets = job.targets;
    made.width = job.width;
    made.colorMap.value = job.targets[0].texture;
    if (job.targets[1]) made.reliefMap.value = job.targets[1].texture;
    for (const target of old) target.dispose();
  }

  /**
   * Textures of this size for `id`. A tiny version is there at once; the real one is painted by step(), a few
   * rows per frame, so that nothing stutters. `first`: before the others.
   */
  request(id, width, first, job) {
    let made = this.kept.get(id);
    if (made) {
      this.kept.delete(id); // back to the end: the last one used
    } else {
      made = { id, colorMap: { value: null }, reliefMap: { value: null }, width: 0, targets: [] };
      const small = { ...job(Math.min(width, 128)), made };
      while (!this.draw(small, 1e6));
      this.finishJob(small);
    }
    this.kept.set(id, made);
    let waiting = this.queue.find((j) => j.made === made && j.width >= width);
    if (made.width < width && !waiting) this.queue.push((waiting = { ...job(width), made }));
    if (waiting && first) this.queue.unshift(...this.queue.splice(this.queue.indexOf(waiting), 1));
    return made;
  }

  /** Paints for a moment: `units` of 131,000 pixels (a large world is 32). */
  step(units) {
    while (units > 0 && this.queue.length) {
      const job = this.queue[0], width = Math.max(8, Math.round(job.width * this.scale));
      const rows = Math.max(1, Math.min(Math.floor((units * 131072) / width), width / 2));
      units -= (rows * width) / 131072;
      if (!this.draw(job, rows)) continue;
      this.queue.shift();
      this.finishJob(job);
    }
  }

  /** {colorMap, reliefMap} of a world, uniforms to share. `spots`: [Vector3 on the unit sphere, size] of its cities. */
  world(node, look, width, spots = [], first = false) {
    return this.request(node.id, width, first, (w) => this.worldJob(node, look, w, spots));
  }

  sky(name) {
    return this.request(`sky:${name}`, 2048, false, (w) => this.skyJob(name, w)).colorMap;
  }

  /** Frees the oldest large textures; call it when none is on screen. */
  trim(most = 3) {
    const large = [...this.kept.values()].filter((made) => made.width >= 1024 && !made.id.startsWith('sky:'));
    for (const made of large.slice(0, Math.max(0, large.length - most))) this.drop(made);
  }

  drop(made) {
    for (const job of this.queue.filter((j) => j.made === made)) for (const target of job.targets ?? []) target.dispose();
    this.queue = this.queue.filter((j) => j.made !== made);
    for (const target of made.targets) target.dispose();
    this.kept.delete(made.id);
  }

  clear() {
    for (const made of [...this.kept.values()]) this.drop(made);
  }

  dispose() {
    this.clear();
    for (const material of this.passes.values()) material.dispose();
    this.quad.geometry.dispose();
  }
}

// MARK: - A world

const PLACE = `
  varying vec3 vWorld;
  varying vec3 vCenter;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vCenter = modelMatrix[3].xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/** Uneven shape of an asteroid: how far the ground is from the center, in a direction of the unit sphere. */
export function lump(look, p) {
  if (!look.lumpy) return 1;
  const s = Math.sin, k = look.lumpy;
  return 1 + k * (0.45 * s(p.x * 3.1 + p.y * 1.7 + 1) + 0.35 * s(p.y * 4.3 - p.z * 2.1 + 2) + 0.3 * s(p.z * 5.2 + p.x * 3.3) + 0.12 * s(p.x * 11 + p.z * 9) * s(p.y * 12));
}

/**
 * Globe of a world. `sun`: a Vector3, the place of its star. `fill`: light from the camera side, so a world seen
 * from its night side still shows. `holo`: strength of the hologram lines over it; `form`: {value}, how much of it is
 * projected so far (0 to 1). Set `material.uniforms.drift` to move the clouds.
 */
export function globe(radius, look, painted, sun, { fill = 0, segments = 96, holo = 0.4, form = { value: 1 } } = {}) {
  const geometry = new THREE.SphereGeometry(radius, segments, Math.round(segments * 0.7));
  if (look.lumpy) {
    const at = geometry.attributes.position, p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) {
      n.fromBufferAttribute(at, i).normalize();
      p.copy(n).multiplyScalar(radius * lump(look, n));
      at.setXYZ(i, p.x, p.y, p.z);
    }
    geometry.computeVertexNormals();
  }
  const material = new THREE.ShaderMaterial({
    uniforms: {
      colorMap: painted.colorMap, reliefMap: painted.reliefMap, holo: { value: holo }, form, sun: { value: sun },
      cloudColor: { value: lin(look.clouds?.[0] ?? '#ffffff') }, atmo: { value: lin(look.atmo ?? '#000000') },
      lightColor: { value: lin(look.lava ?? '#ffb765') }, haze: { value: look.haze ?? 0 }, bump: { value: look.bump ?? 0.7 },
      fill: { value: fill }, drift: { value: 0 }, air: { value: look.atmo ? 1 : 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW, vEast, vWorld;
      void main() {
        vUv = uv;
        mat3 m = mat3(modelMatrix);
        vNormalW = m * normal;
        vEast = m * vec3(position.z, 0.0, -position.x);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform sampler2D colorMap, reliefMap;
      uniform vec3 sun, cloudColor, atmo, lightColor;
      uniform float haze, bump, fill, drift, air, holo, form;
      varying vec2 vUv;
      varying vec3 vNormalW, vEast, vWorld;
      void main() {
        vec3 n = normalize(vNormalW), v = normalize(cameraPosition - vWorld), l = normalize(sun - vWorld);
        vec3 e = normalize(vEast + vec3(1e-5, 0.0, 0.0)), u = cross(n, e);
        vec4 ground = texture2D(colorMap, vUv), relief = texture2D(reliefMap, vUv);
        vec3 c = pow(ground.rgb, vec3(2.2));
        vec2 slope = (relief.rg - 0.5) * 2.0 * bump;
        vec3 b = normalize(n - e * slope.x - u * slope.y);
        float up = dot(n, l), day = smoothstep(-0.12, 0.25, up);
        float lit = max(dot(b, l), 0.0) * smoothstep(-0.05, 0.12, up);
        // Clouds turn a little faster than the ground, are shaded by their own thickness and cast a shadow.
        vec2 cloudUv = vUv + vec2(drift, 0.0);
        vec2 toSun = vec2(dot(l, e), dot(l, u)) * 0.0035;
        float cloud = texture2D(reliefMap, cloudUv).a, ahead = texture2D(reliefMap, cloudUv + toSun).a;
        float shade = 1.0 - 0.45 * ahead * (1.0 - cloud);
        vec3 color = c * (lit * 1.25 * shade + 0.03);
        vec3 h = normalize(l + v);
        color += vec3(1.0, 0.95, 0.85) * ground.a * pow(max(dot(n, h), 0.0), 60.0) * 0.55 * day * (1.0 - cloud);
        vec3 puffs = cloudColor * (max(up, 0.0) * 1.2 + 0.06 * day) * clamp(1.0 + (cloud - ahead) * 1.6, 0.45, 1.35);
        color = mix(color, puffs + cloudColor * 0.01, cloud * 0.93);
        // Light of the camera side.
        vec3 plain = mix(c, cloudColor, cloud * 0.9);
        color += plain * fill * max(dot(n, v), 0.0) * (1.0 - 0.7 * day);
        // Air: a veil over the disc, thicker toward the rim.
        float rim = 1.0 - max(dot(n, v), 0.0);
        float veil = air * clamp(haze * 0.6 + (0.25 + haze) * pow(rim, 2.2) + 0.55 * pow(rim, 6.0), 0.0, 0.95);
        color = mix(color, atmo * (max(up, 0.0) * 1.0 + 0.08 * day), veil * smoothstep(-0.2, 0.3, up));
        color += lightColor * relief.b * (1.0 - smoothstep(-0.15, 0.12, up)) * (1.0 - cloud * 0.75) * 1.7;
        color = 1.0 - exp(-color * 1.3);
        // Hologram: a bright thin edge, meridians and parallels, and the sweep that projects the world.
        vec2 at = vUv * vec2(24.0, 12.0), line = 1.0 - smoothstep(0.0, 1.3, abs(fract(at - 0.5) - 0.5) / max(fwidth(at), 1e-5));
        float grid = max(line.x * smoothstep(0.02, 0.1, min(vUv.y, 1.0 - vUv.y)), line.y);
        vec3 beam = mix(vec3(0.32, 0.68, 1.0), clamp(atmo * 1.4, 0.0, 1.0), air * 0.4);
        color += beam * holo * (grid * (0.05 + 0.09 * (1.0 - day)) + 0.75 * smoothstep(0.72, 1.0, rim) * smoothstep(0.72, 1.0, rim));
        float ahead2 = vUv.y - form * 1.1 + 0.05;
        if (form < 1.0) {
          vec3 frame = beam * (0.03 + grid * 0.4 + 0.5 * pow(rim, 3.0));
          color = mix(color, frame, step(0.0, ahead2)) + beam * 1.6 * exp(-abs(ahead2) * 45.0);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geometry, material);
}

/** Glow of the air around a world, on its lit side. */
export function halo(radius, look, sun, { fill = 0 } = {}) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.3, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { color: { value: lin(look.atmo) }, sun: { value: sun }, radius: { value: radius }, fill: { value: fill }, haze: { value: look.haze ?? 0 } },
      vertexShader: PLACE,
      fragmentShader: `
        uniform vec3 color, sun;
        uniform float radius, fill, haze;
        varying vec3 vWorld, vCenter;
        void main() {
          vec3 d = normalize(vWorld - cameraPosition), o = cameraPosition - vCenter;
          vec3 near = o - d * dot(o, d);
          float h = max(length(near) / radius - 1.0, 0.0);
          float glow = 0.95 * exp(-h * 70.0) + (0.12 + haze * 0.5) * exp(-h * 14.0);
          glow *= smoothstep(0.3, 0.12, h);
          float side = smoothstep(-0.45, 0.5, dot(normalize(near), normalize(sun - vCenter)));
          gl_FragColor = vec4(color * glow * max(side, fill), 1.0);
          #include <colorspace_fragment>
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
    }),
  );
}

/** Flat ring of dust round a world, with gaps, in its shadow on the far side of the sun. */
export function ringMesh(radius, ring, sun, seed) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(radius * ring.inner, radius * ring.outer, 160, 1),
    new THREE.ShaderMaterial({
      uniforms: {
        color: { value: lin(ring.color) }, sun: { value: sun }, radius: { value: radius }, density: { value: ring.density },
        edges: { value: new THREE.Vector2(ring.inner, ring.outer) }, thin: { value: ring.thin ?? 0 }, seed: { value: seed },
      },
      vertexShader: PLACE,
      fragmentShader: `
        ${NOISE}
        uniform vec3 color, sun;
        uniform vec2 edges;
        uniform float radius, density, thin;
        varying vec3 vWorld, vCenter;
        void main() {
          vec3 p = (vWorld - vCenter) / radius; float r = length(p), t = (r - edges.x) / (edges.y - edges.x);
          float bands = 0.5 + fbm(vec3(t * 9.0, 0.5, 0.5), 5) * 1.2;
          float lines = smoothstep(0.52, 0.72, bands);
          float a = mix(clamp(bands, 0.0, 1.0), lines + 0.06, thin) * smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.85, t);
          vec3 l = normalize(sun - vCenter); float along = dot(p, l);
          float shadow = along < 0.0 ? smoothstep(0.96, 1.03, length(p - l * along)) : 1.0;
          gl_FragColor = vec4(color * (0.12 + 0.95 * shadow), a * density);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

/** A sun: boiling surface and a corona of rays. Returns {group, tick(seconds)}. */
export function sunMesh(radius, look, seed) {
  const group = new THREE.Group();
  const color = { value: lin(look.color) }, time = { value: 0 }, storm = { value: look.storm }, size = { value: radius }, s = { value: seed };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 44), new THREE.ShaderMaterial({
    uniforms: { color, time, storm, seed: s },
    vertexShader: `
      varying vec3 vP, vN, vV;
      void main() {
        vP = normalize(position); vN = normalMatrix * normal;
        vec4 p = modelViewMatrix * vec4(position, 1.0); vV = -p.xyz; gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      ${NOISE}
      uniform vec3 color; uniform float time, storm;
      varying vec3 vP, vN, vV;
      void main() {
        vec3 q = vP * 5.0 + vec3(0.0, time * 0.05, 0.0);
        float n = fbm(q + 1.4 * fbm(q * 0.8 - time * 0.04, 2), 4);
        float cells = abs(noise(vP * 22.0 + time * 0.12));
        float spots = smoothstep(0.22, 0.42, fbm(vP * 2.4 + 9.0, 3)) * storm;
        float edge = pow(max(dot(normalize(vN), normalize(vV)), 0.0), 0.45);
        float heat = 0.95 + n * (0.7 + storm) - cells * 0.35 - spots * 0.8;
        vec3 c = mix(color * color * 0.8, mix(color, vec3(1.0), 0.8), clamp(heat * edge, 0.0, 1.0)) * (0.55 + 0.75 * clamp(heat, 0.0, 1.5));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  const corona = new THREE.Mesh(new THREE.SphereGeometry(radius * 3.4, 40, 28), new THREE.ShaderMaterial({
    uniforms: { color, time, storm, radius: size, seed: s },
    vertexShader: PLACE,
    fragmentShader: `
      ${NOISE}
      uniform vec3 color; uniform float time, storm, radius;
      varying vec3 vWorld, vCenter;
      void main() {
        vec3 d = normalize(vWorld - cameraPosition), o = cameraPosition - vCenter, near = o - d * dot(o, d);
        float h = max(length(near) / radius - 1.0, 0.0); vec3 a = normalize(near);
        float rays = 0.5 + fbm(a * 4.0 + vec3(0.0, 0.0, h * 0.5 - time * 0.06), 4);
        float glow = 0.75 * exp(-h * 5.0) + (0.12 + 0.5 * rays * rays * (0.5 + storm)) * exp(-h * 2.2);
        gl_FragColor = vec4(color * glow * smoothstep(2.3, 1.0, h), 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
  }));
  group.add(ball, corona);
  group.userData.ball = ball;
  return { group, tick: (t) => { time.value = t; } };
}

/** The sky all around: a dim nebula. Set `material.uniforms.map` to change it. */
export function skyDome() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 32), new THREE.ShaderMaterial({
    uniforms: { map: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }',
    fragmentShader: `
      uniform sampler2D map; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(map, vUv).rgb;
        gl_FragColor = vec4(c * c * 0.3 + vec3(0.0006, 0.0013, 0.0028), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

// MARK: - Rocks

let rockGeometry = null;
/** One rough stone, shared by every field of rocks. */
export function rockShape() {
  if (rockGeometry) return rockGeometry;
  const g = new THREE.IcosahedronGeometry(1, 1), at = g.attributes.position, seen = new Map(), rnd = random(11);
  for (let i = 0; i < at.count; i++) {
    const id = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!seen.has(id)) seen.set(id, 0.62 + rnd() * 0.6);
    const k = seen.get(id);
    at.setXYZ(i, at.getX(i) * k * 1.2, at.getY(i) * k * 0.8, at.getZ(i) * k);
  }
  g.computeVertexNormals(); // not indexed: flat faces
  g.userData.shared = true;
  rockGeometry = g;
  return g;
}

/** Many rocks in one draw. `place(rnd, position)` sets where one goes and returns its size. */
export function rocks(count, seed, color, place) {
  const rnd = random(seed), p = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), s = new THREE.Vector3(), c = new THREE.Color();
  const mesh = new THREE.InstancedMesh(rockShape(), new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), count);
  for (let i = 0; i < count; i++) {
    const size = place(rnd, p);
    q.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    mesh.setMatrixAt(i, m.compose(p, q, s.setScalar(size)));
    mesh.setColorAt(i, c.set(color).multiplyScalar(0.55 + rnd() * 0.75));
  }
  return mesh;
}
