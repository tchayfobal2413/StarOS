// Original Anvil F7C Hornet Mk II, modelled by hand from public reference views (above, below, side,
// front, rear, landed and cockpit, on the Star Citizen Wiki). No game asset is used: shapes, markings
// and textures are drawn here.
//
// Units: metres. Nose toward +Z, up = +Y, port = +X (starboard = −X). About 22.5 × 21 × 6 m landed.
// Named nodes for the app: "Canopy" (hinged at its aft edge), "Cargo_R/L" (the two leaves of the round
// dorsal hatch), "Gear_F/R/L" (stored = as built, +90° about X deploys them), "GearDoor_R/L" (nose bay),
// "Wing_R/L" (swept back for landing) and "Gun_R/L" (carried by the wings, kept pointing forward).
// Materials named "EngineGlow" light up with engine power.
//
// The same airframe gives the F7A Hornet Mk II (buildF7A): white and green livery, a manned turret in the
// dorsal ring instead of the hold ("Turret"), guns on the flanks of the nose. Its emblems are left out.
// So do the other civil versions: F7C-R (radar dish on the ring, aerials), F7C-S (stealth cowl on the ring,
// charcoal paint) and F7C-M (remote turret, guns under the nose, white and maroon).

import { panelTexture } from '../asgard/asgard.js';
import { detailKit, bake, curve, rounded, clamp } from '../asgard/detail.js';

// Outlines are written from measures of the reference views: 47 px a metre from above, 80.7 from the
// side, 44.35 from below; z = 11.25 at the nose, y = 0 on the engine's axis.

// MARK: - Markings: one drawn sheet, the ship from above, from the side, from below

const SHEET = 2048;
const K = 80; // pixels a metre
const SIDE = 856, BELOW = 1292; // first rows of the side view and of the view from below
const sheetAbove = (x, z) => [((11.4 - z) * K) / SHEET, 1 - (Math.min(Math.abs(x), 10.65) * K + 1) / SHEET];
const sheetSide = (y, z) => [((11.4 - z) * K) / SHEET, 1 - (SIDE + (3.2 - y) * K) / SHEET];
const sheetBelow = (x, z) => [((11.4 - z) * K) / SHEET, 1 - (BELOW + Math.min(Math.abs(x), 9.4) * K) / SHEET];

const INK = 'rgba(16,28,38,0.8)';

const CIVIL = { BASE: '#5b97b6', GREY: '#a3a8ad', DEEP: '#477f9d' };
const WHITE = '#dfe4e5', GREEN = '#4c5943', PALE = '#adc0c4', RED = '#b23a30';
const TRACKER = { BASE: '#7f939f', GREY: '#b9c0c4', DEEP: '#64767f' };
const GHOST = { BASE: '#45464a', GREY: '#8b8e92', DEEP: '#36373a' };
const SUPER = { BASE: '#dadcdc', GREY: '#3b3d40', DEEP: '#b4b7b8' };
const MAROON = '#5b2023', CORAL = '#b3352f';
const MILITARY = { BASE: WHITE, GREY: GREEN, DEEP: '#38432f' };

const PAINT = { c: CIVIL, a: MILITARY, r: TRACKER, s: GHOST, m: SUPER }; // F7C, F7A, F7C-R, F7C-S, F7C-M

/** Liveries are written in metres: [z, distance from the centre line] or [z, height]. */
const views = (area) => ({
  above: (p, color) => area(p.map(([z, x]) => [(11.4 - z) * K, x * K]), color),
  flank: (p, color) => area(p.map(([z, y]) => [(11.4 - z) * K, SIDE + (3.2 - y) * K]), color),
  below: (p, color) => area(p.map(([z, x]) => [(11.4 - z) * K, BELOW + x * K]), color),
});

/** F7C-R and F7C-S: red edges on a plain hull (the flaps and bands are separate parts, also red). */
function edged(area, base) {
  const { above, flank, below } = views(area);
  above([[2.0, 3.75], [0.9, 4.1], [-0.12, 4.44], [-0.6, 4.24], [-0.12, 4.22], [0.9, 3.92], [2.0, 3.58]], CORAL);
  above([[-9.9, 3.62], [-10.75, 3.0], [-11.4, 2.9], [-11.4, 4.2], [-9.9, 4.2]], CORAL);
  flank([[1.6, 0.6], [-0.6, 0.6], [-0.6, 0.4], [1.6, 0.4]], CORAL);
  flank([[-10.2, 3.2], [-11.4, 3.2], [-11.4, 2.3], [-10.6, 2.35], [-10.4, 2.62]], CORAL);
  flank([[8.15, -1.32], [7.45, -1.3], [7.4, -1.7], [8.15, -1.7]], CORAL);
  flank([[4.55, -0.05], [2.75, -0.05], [3.85, -0.98], [4.0, -0.85], [3.2, -0.19], [4.55, -0.19]], CORAL);
  below([[1.75, 0.95], [1.4, 1.5], [0.3, 1.75], [-0.2, 1.5], [0.4, 1.1]], CORAL);
  below([[8.1, 0.62], [7.4, 0.68], [7.4, 1.0], [8.1, 0.95]], CORAL);
  below([[10.24, 0], [10.24, 0.5], [9.6, 0.55], [9.6, 0]], base.DEEP);
}

/** F7C-M: maroon along the front edges, on the shoulders and around the crossbar. */
function heartseeker(area) {
  const { above, flank, below } = views(area);
  const wing = (face, w) => {
    face([[2.75, 3.3], [2.57, 3.6], [0.72, 8.2], [-0.45, 10.65], [-1.0, 10.65], [0.72 - w, 8.2], [2.0 - w, 4.95], [2.7 - w, 3.3]], MAROON);
    face([[1.7, 4.2], [1.5, 4.65], [0.4, 4.85], [-1.25, 4.6], [-1.25, 4.25], [0.35, 4.45], [1.0, 4.2]], MAROON);
  };
  wing(above, 0.5); wing(below, 0.55);
  above([[-0.05, 4.35], [-0.6, 4.35], [-1.3, 4.6], [-2.9, 6.3], [-2.5, 6.5]], MAROON);
  above([[-1.5, 3.85], [-4.5, 3.4], [-8.6, 3.46], [-4.5, 3.2], [-2.2, 3.4]], MAROON);
  above([[2.75, 3.52], [0.9, 4.1], [-0.12, 4.44], [-2.1, 3.66], [-2.7, 3.5], [-2.0, 3.4], [-0.3, 4.12], [0.9, 3.85], [2.75, 3.32]], MAROON);
  // Armour over the intakes: maroon behind a dark lip.
  above([[6.75, 1.36], [5.7, 1.36], [5.2, 2.0], [4.1, 2.8], [4.1, 3.3], [6.4, 3.3]], MAROON);
  above([[6.9, 1.36], [6.35, 1.36], [5.75, 2.2], [5.2, 3.2], [6.4, 3.3]], '#36383b');
  above([[-7.2, 2.2], [-7.9, 1.95], [-8.45, 1.5], [-9.0, 1.3], [-9.1, 0], [-9.8, 0], [-9.8, 2.75], [-8.5, 2.55]], MAROON);
  above([[-2.0, 1.05], [-2.6, 1.95], [-4.6, 1.6], [-4.6, 1.2], [-3.2, 1.05]], MAROON);
  flank([[2.6, 0.64], [2.6, 0.34], [-1.4, 0.4], [-2.9, 0.75], [-5.0, 1.5], [-8.6, 2.36], [-5.0, 1.8], [-2.9, 1.32], [-1.6, 0.98]], MAROON);
  flank([[-2.4, 0.75], [-4.7, 0.75], [-4.7, 0.3], [-3.3, 0.35]], MAROON);
  flank([[10.0, -0.42], [8.75, -0.02], [6.1, 0.34], [6.1, 0.1], [8.75, -0.17]], MAROON);
  flank([[8.6, -1.38], [6.3, -1.34], [6.3, -1.7], [8.6, -1.7]], MAROON);
  flank([[4.6, 0.45], [2.6, 0.45], [2.0, 0.1], [4.6, 0.1]], MAROON);
  flank([[4.35, -0.05], [2.75, -0.05], [3.75, -0.95], [3.9, -0.82], [3.15, -0.19], [4.35, -0.19]], MAROON);
  flank([[1.6, -0.95], [-0.6, -1.0], [-0.9, -1.7], [2.2, -1.7]], MAROON);
}

/** The F7A's colours. */
function military(area) {
  const { above, flank, below } = views(area);
  // Nose, then the neck behind the canopy and its two arms toward the shoulders.
  above([[10.2, 0], [10.2, 0.4], [8.85, 0.42], [8.85, 0]], GREEN);
  above([[5.6, 0], [5.6, 0.62], [5.5, 1.2], [5.1, 1.9], [4.3, 2.95], [3.75, 3.15], [4.1, 2.35], [4.35, 1.55], [4.15, 0.85], [3.7, 0]], GREEN);
  // Armour over the intakes, edged and crossed in white.
  above([[6.75, 1.36], [6.35, 1.36], [5.6, 2.1], [4.6, 2.95], [4.95, 3.0], [6.05, 2.75]], GREEN);
  above([[6.05, 1.36], [5.75, 1.36], [5.25, 2.0], [4.15, 2.75], [4.4, 2.85], [5.35, 2.18]], WHITE);
  // Shoulders: a pale panel, a red edge, green where the booms begin.
  above([[2.6, 2.75], [2.4, 3.35], [0.1, 3.75], [-0.35, 3.1], [0.5, 2.98]], PALE);
  above([[1.5, 3.9], [-0.15, 4.45], [-0.7, 4.2], [-0.15, 4.2], [1.5, 3.72]], RED);
  above([[-1.15, 2.7], [-0.75, 3.35], [-1.7, 3.75], [-3.9, 3.6], [-5.1, 2.95], [-5.9, 2.2], [-2.9, 2.1]], GREEN);
  above([[-5.9, 2.2], [-5.1, 2.95], [-6.7, 2.95], [-7.9, 2.7], [-7.9, 1.6], [-6.9, 2.0]], GREEN);
  above([[-10.6, 2.8], [-10.35, 3.3], [-10.5, 4.3], [-11.4, 4.3], [-11.4, 2.8]], RED);
  above([[-8.0, 1.5], [-8.0, 2.6], [-9.7, 2.6], [-9.4, 1.9], [-9.4, 1.5]], GREEN);
  // Rear hull.
  above([[-2.1, 1.0], [-2.1, 1.85], [-3.2, 1.7], [-3.7, 1.0]], GREEN);
  // Main wing: green root, white, a green sash. Aft wing: green leading half.
  above([[2.6, 3.5], [1.95, 5.1], [0.4, 5.0], [-1.2, 4.55], [-1.2, 3.6]], GREEN);
  above([[1.1, 6.9], [0.85, 7.7], [-1.2, 6.9], [-1.2, 6.1]], GREEN);
  above([[0.15, 9.3], [-0.1, 10.65], [-1.7, 10.65], [-1.7, 10.15]], PALE);
  above([[-1.55, 4.5], [-2.6, 6.7], [-3.6, 6.7], [-2.45, 4.6]], PALE);
  // Flanks: a green sash from the windscreen to the intake, the lower corner behind it.
  flank([[9.6, -0.5], [8.6, 0.1], [6.1, 0.6], [5.0, 0.6], [5.0, -0.42], [8.55, -0.62]], GREEN);
  flank([[7.35, -1.0], [5.2, -0.95], [5.2, -1.8], [7.35, -1.8]], GREEN);
  flank([[4.9, 0.4], [3.4, 0.4], [2.2, -0.55], [3.0, -1.4], [4.6, -1.4]], GREEN);
  flank([[2.95, 0.2], [2.7, 0.2], [1.3, -0.75], [2.4, -0.62], [2.4, -0.5], [1.75, -0.6]], RED);
  flank([[-0.6, 0.3], [-1.6, 0.3], [-3.0, -1.2], [-1.7, -1.2]], GREEN);
  flank([[3.5, 1.3], [4.4, 1.3], [4.4, 0.5], [3.3, 0.5]], GREEN);
  flank([[-0.8, 2.0], [-3.9, 2.4], [-5.2, 1.4], [-3.9, 0.6], [-1.6, 0.6]], GREEN);
  flank([[1.5, 0.66], [-0.4, 0.66], [-0.4, 0.3], [1.5, 0.3]], RED);
  flank([[-10.55, 3.2], [-11.4, 3.2], [-11.4, 1.8], [-10.2, 1.8]], RED);
  // Belly: green forward, white wings with the same sash.
  below([[10.2, 0], [10.2, 0.55], [8.9, 0.75], [5.4, 1.0], [5.4, 0]], GREEN);
  below([[4.6, 1.3], [4.6, 3.2], [2.2, 3.3], [0.9, 1.9], [0.9, 1.3]], GREEN);
  below([[1.1, 6.9], [0.85, 7.7], [-1.6, 6.9], [-1.6, 6.1]], GREEN);
  below([[-1.6, 2.2], [-1.6, 3.6], [-5.0, 3.5], [-6.0, 2.2]], GREEN);
}

function hullSheet(THREE, kind) {
  const a7 = kind === 'a', { BASE, GREY, DEEP } = PAINT[kind];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d');
  let seed = 5;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = BASE;
  g.fillRect(0, 0, SHEET, SHEET);
  const path = (p, close) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
  const line = (p, w = 0.8, color = INK, close = false) => { g.strokeStyle = color; g.lineWidth = w; path(p, close); g.stroke(); };
  const fill = (p, color) => { g.fillStyle = color; path(p, true); g.fill(); };
  const pill = (x, y, w, h, r = 2, inner, stroke = INK, lw = 0.6) => {
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r);
    if (inner) { g.fillStyle = inner; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  };
  const dot = (x, y, r = 0.9, color = INK) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const ring = (x, y, r) => { g.strokeStyle = INK; g.lineWidth = r * 0.28; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); dot(x, y, r * 0.4); };
  const rivets = (p, step = 4, r = 0.35) => p.slice(1).forEach((q, i) => {
    const a = p[i], n = Math.max(1, Math.floor(Math.hypot(q[0] - a[0], q[1] - a[1]) / step));
    for (let k = 0; k <= n; k++) dot(a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n, r, 'rgba(16,28,38,0.55)');
  });
  /** Light wear: barely visible tone changes between panels, then fine scratches. */
  const wear = (x, y, w, h, n) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.02 + rnd() * 0.05})` : `rgba(10,30,45,${0.02 + rnd() * 0.05})`;
      g.fillRect(x + rnd() * w, y + rnd() * h, 14 + rnd() * 90, 8 + rnd() * 46);
    }
    for (let i = 0; i < n * 3; i++) {
      const a = x + rnd() * w, b = y + rnd() * h;
      line([[a, b], [a + 4 + rnd() * 20, b + (rnd() - 0.5) * 3]], 0.5, `rgba(235,245,250,${rnd() * 0.16})`);
    }
  };
  if (a7) military(fill);
  if (kind === 'm') heartseeker(fill);
  if (kind === 'r' || kind === 's') edged(fill, PAINT[kind]);
  wear(0, 0, 1830, 850, 220); wear(0, SIDE, 1830, 430, 130); wear(0, BELOW, 1830, 750, 190);

  // From above: (reference pixels along, pixels off the centre line).
  const s = K / 47;
  g.setTransform(s, 0, 0, s, 12 - 432 * s, 0);
  // Nose.
  line([[466, 30], [466, 0]]); line([[536, 44], [536, 0]]); line([[540, 47], [498, 40], [470, 36]]);
  pill(486, 10, 12, 26, 3); line([[499, 0], [499, 14], [520, 14], [520, 24]]); line([[470, 22], [496, 25], [534, 28]]);
  for (const y of [4, 11, 18]) pill(467, y, 5, 4, 0.5, '#27313a');
  for (const [x, y] of [[475, 27], [508, 30], [530, 24], [528, 6], [505, 8]]) dot(x, y, 0.8);
  // Neck behind the canopy.
  line([[726, 24], [790, 24]]); line([[762, 0], [762, 24]]); rivets([[728, 21], [760, 21]], 4);
  for (const y of [6, 19]) pill(755, y, 17, 2.2, 0.6, '#1c2227');
  pill(757, 12, 9, 5, 2, DEEP); pill(741, 1, 4, 4, 1, '#c9502a');
  // Grey armour over the intakes, two plates split by a blue line.
  if (kind === 'c') {
    fill([[647, 73], [664, 73], [697, 104], [742, 136], [697, 138], [682, 132]], GREY);
    fill([[683, 62], [716, 62], [740, 92], [784, 122], [781, 139], [740, 136], [702, 100]], GREY);
  }
  line([[676, 66], [700, 101], [746, 139]], 2.2, BASE); line([[683, 62], [702, 100], [742, 138]], 0.7);
  line([[683, 62], [716, 62], [740, 92], [784, 122]], 0.7); ring(766, 129, 2.2); ring(687, 68, 1.5); rivets([[690, 78], [745, 129]], 5);
  // Shoulders.
  line([[722, 66], [752, 98], [796, 112], [838, 158]]); line([[752, 98], [752, 60], [776, 44]]); line([[776, 44], [796, 28]]);
  line([[838, 170], [860, 150], [900, 146]]); line([[900, 146], [900, 176], [905, 200]]); line([[900, 146], [968, 146], [1010, 128]]);
  line([[968, 146], [972, 200]], 0.7); line([[1010, 128], [1040, 158]]); line([[846, 160], [905, 180], [968, 206]], 0.6);
  line([[905, 172], [1004, 168], [1012, 132]], 0.7); line([[832, 120], [838, 158]], 0.7);
  rivets([[756, 100], [796, 115], [836, 154]], 4); rivets([[902, 149], [966, 149], [1006, 131]], 5); rivets([[842, 172], [903, 196], [966, 209]], 5);
  pill(915, 153, 9, 8, 1.5, DEEP); pill(927, 156, 6, 9, 2.5, GREY); pill(951, 174, 26, 6, 2); pill(808, 128, 8, 5, 1.5, DEEP);
  pill(870, 184, 22, 6, 1); for (let i = 0; i < 6; i++) line([[863 + i * 3, 186], [866 + i * 3, 182]], 1, '#1c2227');
  pill(884, 158, 16, 7, 2); pill(842, 142, 12, 9, 2); pill(985, 188, 14, 9, 2); pill(1024, 138, 9, 14, 2);
  for (const [x, y] of [[757, 74], [790, 100], [812, 112], [848, 150], [893, 151], [935, 168], [990, 152], [1003, 178], [978, 196], [1018, 118], [1026, 146], [920, 190], [728, 76], [772, 58]]) dot(x, y);
  // Main wing.
  line([[866, 176], [972, 218], [1014, 226]]); line([[862, 236], [905, 238], [985, 252]], 0.7); line([[905, 238], [932, 300], [985, 330]], 0.6);
  line([[930, 398], [1010, 408]], 0.7); line([[920, 370], [1004, 378]], 0.5); line([[952, 470], [1016, 476]]);
  line([[950, 300], [998, 306]], 0.6); line([[885, 200], [965, 470]], 0.7); line([[958, 250], [992, 480]], 0.7);
  rivets([[888, 200], [968, 470]], 4); rivets([[961, 252], [994, 474]], 5); rivets([[933, 401], [1008, 411]], 4);
  pill(951, 227, 12, 12, 4); pill(930, 246, 12, 7, 2, DEEP); pill(988, 405, 8, 3, 1, '#1c2227'); pill(975, 350, 13, 6, 2); pill(985, 440, 10, 14, 2);
  ring(914, 248, 3.6); ring(972, 448, 2); for (const [x, y] of [[902, 222], [925, 285], [948, 340], [960, 390], [980, 300], [1000, 350], [990, 480], [975, 490], [896, 262], [940, 268]]) dot(x, y);
  // Aft wing.
  line([[985, 214], [1050, 252], [1092, 300]], 0.6); line([[1020, 190], [1075, 290]], 0.7); pill(1026, 222, 8, 8, 3); rivets([[1022, 194], [1074, 288]], 4); line([[1052, 268], [1078, 262]], 0.6);
  // Booms and crossbar.
  line([[1046, 157], [1060, 122], [1068, 88]]); line([[1072, 128], [1240, 142], [1420, 158]], 0.6); line([[1190, 104], [1190, 158]], 0.5);
  line([[1330, 108], [1330, 168]]); line([[1337, 110], [1337, 170]], 0.6); line([[1255, 106], [1255, 165]], 0.6); line([[1396, 122], [1396, 178]], 0.6);
  pill(1078, 100, 15, 7, 2.5, DEEP); pill(1125, 121, 24, 8, 2.5); pill(1158, 116, 7, 6, 1, '#26323b'); pill(1280, 128, 22, 10, 2); pill(1370, 150, 12, 10, 3); pill(1318, 126, 8, 6, 1.5); pill(1329, 126, 7, 6, 1.5);
  fill([[1248, 152], [1254, 152], [1251, 157]], '#c98a4a'); pill(1336, 104, 20, 3.4, 0.8, '#1c2227'); rivets([[1062, 156], [1240, 166], [1420, 178]], 6);
  fill([[1398, 170], [1424, 160], [1412, 176]], '#1e2830'); fill([[1403, 158], [1424, 156], [1398, 167]], '#1e2830');
  line([[1346, 104], [1346, 0]], 0.7); line([[1392, 100], [1390, 0]], 0.6); pill(1360, 0, 12, 12, 3); pill(1381, 52, 11, 24, 3); line([[1346, 76], [1396, 76]], 0.6);
  for (const [x, y] of [[1365, 70], [1388, 88], [1376, 24], [1100, 100], [1140, 110], [1210, 118], [1295, 145], [1350, 160], [1410, 145]]) dot(x, y);
  // Rear hull.
  line([[1062, 84], [1190, 60]]); line([[1140, 44], [1140, 82]], 0.6); line([[1100, 46], [1180, 38]], 0.6); pill(1162, 62, 8, 7, 1, '#26323b'); rivets([[1070, 80], [1186, 57]], 4);

  // From the side: (reference pixels).
  const t = K / 80.7;
  g.setTransform(t, 0, 0, t, 12 - 47 * t, SIDE + 3.2 * K - 555 * t);
  if (kind === 'c') fill([[212, 597], [232, 581], [330, 566], [402, 552], [446, 622], [396, 616], [330, 600]], GREY);
  line([[212, 597], [232, 581], [330, 566]], 0.8); line([[212, 597], [330, 600], [396, 616]], 0.8);
  line([[148, 580], [146, 682]]); line([[334, 560], [334, 686]]); line([[334, 578], [396, 570]], 0.7); line([[396, 575], [396, 645], [340, 645]], 0.7);
  line([[150, 660], [230, 664], [330, 668]], 0.7); line([[230, 664], [230, 690]], 0.7); line([[205, 600], [205, 632], [240, 632]], 0.6);
  pill(219, 612, 24, 16, 2); pill(233, 632, 14, 8, 1.5); pill(311, 604, 7, 7, 2); pill(347, 639, 8, 7, 1.5, DEEP); pill(415, 608, 10, 5, 2, DEEP); pill(262, 590, 30, 3, 1, '#7fd3e6', null);
  dot(251, 615, 3.4, '#1e2830'); dot(250, 614, 1.6, '#c0392b'); line([[253, 628], [270, 618]], 2.4, '#d2996a'); fill([[272, 616], [264, 617], [269, 624]], '#d2996a');
  fill([[363, 550], [374, 550], [368, 563]], '#c9a58a'); pill(130, 612, 14, 4, 2, DEEP);
  rivets([[150, 586], [330, 566]], 5); rivets([[338, 652], [500, 655]], 5);
  for (const [x, y] of [[155, 600], [180, 640], [290, 640], [320, 610], [320, 660], [342, 590], [388, 655], [410, 640]]) dot(x, y);
  // Nacelle flank.
  line([[520, 585], [512, 560], [560, 552], [620, 556]]); line([[618, 556], [650, 640]], 0.7); line([[540, 562], [580, 602], [596, 602], [560, 562]], 0.6);
  line([[618, 586], [718, 588], [700, 622], [630, 620]], 0.7); rivets([[622, 590], [714, 592]], 3); rivets([[640, 612], [708, 614]], 3);
  line([[780, 570], [776, 640]]); line([[860, 560], [860, 660]], 0.7); pill(757, 591, 10, 9, 2); pill(720, 650, 24, 10, 2);
  fill([[530, 562], [566, 566], [566, 570], [532, 567]], '#c79079'); fill([[560, 598], [580, 592], [582, 596], [562, 603]], '#c79079');
  for (const [x, y] of [[717, 588], [778, 578], [540, 590], [545, 590], [712, 608], [640, 575], [830, 600], [900, 580], [660, 640]]) dot(x, y, 1);
  // Shell flank.
  line([[640, 512], [735, 516], [735, 472]]); line([[735, 486], [1060, 480]], 0.7); line([[846, 440], [840, 470], [980, 470]], 0.7); line([[1040, 440], [1044, 480]], 0.7); line([[700, 440], [660, 500]], 0.7);
  pill(910, 457, 42, 9, 3); pill(720, 446, 30, 10, 2); pill(870, 443, 12, 6, 1.5, DEEP); pill(980, 448, 8, 7, 2); rivets([[845, 466], [1036, 466]], 5); rivets([[738, 490], [1000, 486]], 6);
  // Rear hull.
  line([[1110, 512], [1110, 660]]); line([[1210, 470], [1206, 680]], 0.7); line([[1110, 604], [1300, 600]]); line([[1215, 630], [1262, 626], [1240, 670]], 0.7); line([[1300, 480], [1312, 620], [1260, 684]], 0.7);
  pill(1230, 574, 26, 18, 2); pill(1160, 640, 32, 14, 3); ring(1095, 579, 4.4); fill([[1190, 570], [1196, 576], [1190, 580]], '#d2996a');
  rivets([[1114, 520], [1300, 520]], 5); rivets([[1114, 608], [1300, 604]], 5); for (const [x, y] of [[1125, 540], [1140, 590], [1180, 540], [1200, 590], [1280, 560], [1290, 590], [1240, 610]]) dot(x, y);
  // Boom flank.
  line([[1290, 420], [1286, 450]], 0.7); line([[1500, 372], [1496, 410]], 0.7); line([[1622, 342], [1630, 380]]); line([[1640, 340], [1650, 376]], 0.7); line([[1762, 318], [1740, 350]], 0.7);
  pill(1424, 401, 26, 11, 3); pill(1592, 366, 40, 12, 3); pill(1676, 356, 18, 10, 3); dot(1448, 398, 4, '#d2996a'); fill([[1705, 328], [1740, 322], [1722, 346]], '#1e2830');
  rivets([[1100, 460], [1780, 335]], 7);

  // From below: (pixels along, off the centre line).
  const b = K / 44.35;
  g.setTransform(b, 0, 0, b, 12 - 487 * b, BELOW);
  line([[534, 30], [534, 0]]); line([[600, 40], [600, 0]]); pill(565, 26, 18, 2.4, 1, GREY); pill(587, 26, 9, 4, 2, DEEP);
  line([[752, 60], [752, 140]]); line([[800, 86], [796, 146]], 0.7); line([[752, 118], [800, 120]], 0.7); line([[862, 80], [872, 140]]);
  fill([[862, 80], [894, 82], [896, 52], [886, 50]], GREY); fill([[930, 58], [1008, 82], [990, 88], [936, 72]], GREY); fill([[894, 82], [930, 58], [900, 52]], GREY);
  line([[862, 104], [1000, 112], [1040, 128]], 0.7); line([[1000, 84], [1042, 124], [1090, 110]]); line([[940, 80], [990, 88]], 0.6); line([[1090, 60], [1096, 106]], 0.7);
  for (let i = 0; i < 5; i++) pill(836 + i * 3, 118, 1.6, 11, 0.4, '#1c2227', null);
  fill([[828, 142], [852, 142], [852, 140], [828, 140]], '#8c3b30');
  rivets([[756, 64], [756, 138]], 4); rivets([[866, 100], [1000, 108]], 5); pill(932, 74, 9, 9, 1, DEEP); pill(780, 104, 18, 12, 2); pill(970, 98, 22, 8, 2);
  line([[866, 176], [970, 208], [1036, 246]], 0.8); line([[900, 170], [975, 470]], 0.6); line([[960, 240], [1010, 440]], 0.6); line([[925, 300], [1030, 310]], 0.6); line([[950, 392], [1040, 396]], 0.6);
  rivets([[884, 180], [975, 440]], 4); ring(950, 263, 3.6); pill(960, 220, 10, 16, 3); ring(890, 184, 2); pill(985, 360, 14, 7, 2);
  line([[1086, 150], [1200, 146], [1400, 156]], 0.6); line([[1100, 96], [1280, 120], [1400, 130]], 0.6); pill(1150, 126, 30, 10, 2.5); pill(1272, 136, 12, 6, 2.5, GREY); pill(1255, 138, 7, 7, 2);
  for (let i = 0; i < 9; i++) if (i !== 4) fill([[1142 + i * 3.4, 94], [1144 + i * 3.4, 94], [1146 + i * 3.4, 101], [1144 + i * 3.4, 101]], '#1c2227');
  line([[1230, 128], [1230, 152]], 0.6); line([[1330, 130], [1330, 156]], 0.6); rivets([[1100, 152], [1400, 166]], 6);
  line([[1354, 70], [1354, 0]], 0.7); pill(1382, 20, 11, 26, 3); ring(1363, 60, 2.6); ring(1355, 0, 2);
  line([[1090, 40], [1168, 44]], 0.6); line([[1150, 36], [1150, 0]], 0.6); pill(1155, 28, 11, 5, 2, DEEP); rivets([[1092, 30], [1150, 32]], 4);
  for (const [x, y] of [[770, 80], [790, 132], [848, 60], [905, 118], [960, 110], [1020, 130], [1060, 118], [1080, 90], [1125, 48], [1140, 70], [1190, 150], [1300, 140], [1370, 90], [920, 240], [980, 300], [1000, 420]]) dot(x, y);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Stencils and dash faces, one 512 px atlas: [x, y, w, h] in pixels. */
const DECALS = {
  reg: [0, 0, 256, 44], danger: [0, 48, 256, 40], keep: [0, 92, 300, 52], caution: [0, 148, 256, 40], tri: [320, 0, 80, 80], mfdA: [0, 200, 240, 170], mfdB: [250, 200, 240, 170],
  keys: [0, 380, 240, 120], keysB: [250, 380, 240, 120], arrow: [410, 0, 90, 40], name: [320, 90, 180, 76],
};
function decalSheet(THREE, kind) {
  const a7 = kind === 'a';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  const text = (t, x, y, size, color, font = '"Arial Narrow", Arial, sans-serif') => { g.fillStyle = color; g.font = `700 ${size}px ${font}`; g.fillText(t, x, y, 248); };
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  if (a7) text('F7A', 324, 154, 84, '#1b2226', '"Liberation Sans Narrow", "Arial Narrow", Arial, sans-serif');
  text({ a: 'OS-7132-MA', c: 'OS-4207-FV', r: 'OS-5518-RT', s: 'OS-6640-GS', m: 'OS-8023-HM' }[kind], 4, 34, 36, '#14202a', '"Liberation Sans Narrow", "Arial Narrow", Arial, sans-serif');
  text('DANGER  INTAKE', 4, 80, 30, '#b06a50');
  rect(4, 96, 50, 42, '#e08a2c');
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(12, 130); g.lineTo(44, 104); g.stroke();
  text('KEEP CLEAR OF', 64, 114, 20, '#e9eef0'); text('LOADING ARM', 64, 136, 20, '#e9eef0');
  text('CAUTION', 4, 180, 32, '#8c3b30');
  // A plain chevron, no maker's emblem.
  g.fillStyle = '#17212a'; g.beginPath(); g.moveTo(322, 6); g.lineTo(398, 6); g.lineTo(360, 76); g.closePath(); g.fill();
  g.fillStyle = PAINT[kind].BASE; g.beginPath(); g.moveTo(342, 18); g.lineTo(378, 18); g.lineTo(360, 52); g.closePath(); g.fill();
  g.fillStyle = '#d2996a'; g.beginPath(); g.moveTo(410, 12); g.lineTo(460, 12); g.lineTo(460, 0); g.lineTo(498, 20); g.lineTo(460, 40); g.lineTo(460, 28); g.lineTo(410, 28); g.fill();
  // Screens: made-up flight pages.
  for (const [x0, hue] of [[0, '#63e0ff'], [250, '#7dffc4']]) {
    rect(x0, 200, 240, 170, '#04141c');
    g.strokeStyle = hue; g.fillStyle = hue; g.lineWidth = 2.5;
    g.strokeRect(x0 + 8, 208, 224, 154);
    rect(x0 + 14, 214, 212, 14, 'rgba(90,200,230,0.35)');
    g.fillStyle = hue; g.font = '700 12px Arial'; g.fillText(x0 ? 'WEAPONS   SHIELDS' : 'POWER   THERMAL', x0 + 18, 226);
    if (x0) {
      g.beginPath(); g.arc(x0 + 80, 292, 46, 0, 7); g.moveTo(x0 + 116, 292); g.arc(x0 + 80, 292, 36, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(x0 + 80, 262); g.lineTo(x0 + 88, 290); g.lineTo(x0 + 112, 302); g.lineTo(x0 + 86, 302); g.lineTo(x0 + 80, 318); g.lineTo(x0 + 74, 302); g.lineTo(x0 + 48, 302); g.lineTo(x0 + 72, 290); g.closePath(); g.fill();
      for (let i = 0; i < 6; i++) { g.strokeRect(x0 + 146, 240 + i * 19, 76, 12); g.fillRect(x0 + 146, 240 + i * 19, 20 + ((i * 37) % 56), 12); }
    } else {
      for (let i = 0; i < 9; i++) { const h = 24 + ((i * 53) % 74); g.fillStyle = i === 6 ? '#ffb04a' : hue; g.fillRect(x0 + 22 + i * 15, 350 - h, 10, h); }
      g.beginPath(); g.arc(x0 + 194, 290, 28, 0.8, 5.6); g.stroke(); g.fillStyle = hue; g.font = '700 22px Arial'; g.fillText('87', x0 + 182, 298);
      for (let i = 0; i < 3; i++) g.fillRect(x0 + 164, 330 + i * 9, 60 - i * 14, 4);
    }
  }
  // Console tops: keys, dials, guarded switches.
  for (const x0 of [0, 250]) {
    rect(x0, 380, 240, 120, '#24282d');
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) rect(x0 + 10 + i * 20, 390 + j * 18, 15, 12, (i + j * 2 + x0) % 5 ? '#59616a' : '#cfd6da');
    for (let i = 0; i < 4; i++) rect(x0 + 140 + i * 24, 390, 17, 24, i % 2 ? '#e2582a' : '#3a4048');
    g.strokeStyle = '#8b949c'; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x0 + 26 + i * 34, 456, 11, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x0 + 26 + i * 34, 456); g.lineTo(x0 + 32 + i * 34, 447); g.stroke(); }
    rect(x0 + 150, 428, 78, 56, '#08222b'); g.strokeStyle = '#5fd6ee'; g.strokeRect(x0 + 154, 432, 70, 48);
    for (let i = 0; i < 4; i++) rect(x0 + 160, 440 + i * 9, 20 + ((i * 29) % 38), 4, i === 2 ? '#ffb04a' : '#5fd6ee');
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// MARK: - The ship

export const buildF7A = (THREE) => buildF7C(THREE, 'a');
export const buildF7CR = (THREE) => buildF7C(THREE, 'r');
export const buildF7CS = (THREE) => buildF7C(THREE, 's');
export const buildF7CM = (THREE) => buildF7C(THREE, 'm');

export function buildF7C(THREE, kind = 'c') {
  const a7 = kind === 'a', civil = kind === 'c', red = kind === 'r' || kind === 's';
  const panels = panelTexture(THREE);
  const mat = (name, color, extra = {}) =>
    new THREE.MeshStandardMaterial({ name, color, metalness: 0.3, roughness: 0.55, ...extra });
  const decals = decalSheet(THREE, kind);
  const M = {
    hull: mat('Hull', 0xc4c6c8, { map: hullSheet(THREE, kind), metalness: 0.12, roughness: 0.42 }),
    light: mat('Light', { a: 0xa9b1b3, c: 0x85898d, r: 0x7d8f99, s: 0x5a5c60, m: 0xaeb1b2 }[kind], { metalness: 0.3, roughness: 0.45 }),
    dark: mat('Dark', 0x36373a, { map: panels, metalness: 0.35, roughness: 0.55 }),
    black: mat('Black', 0x17181a, { metalness: 0.4, roughness: 0.6 }),
    edge: mat('Edge', 0x54575b, { metalness: 0.45, roughness: 0.45 }),
    steel: mat('Steel', 0x8f9296, { metalness: 0.85, roughness: 0.36 }),
    olive: mat('Olive', 0x4a4d45, { map: panels, metalness: 0.5, roughness: 0.5 }),
    copper: mat('Copper', 0xb5562c, { metalness: 0.7, roughness: 0.4 }),
    seat: mat('Seat', 0x1d2024, { roughness: 0.75, metalness: 0.05 }),
    frame: mat('SeatFrame', 0xb9bec2, { roughness: 0.5, metalness: 0.2 }),
    console: mat('Console', 0x41454b, { roughness: 0.65, metalness: 0.2 }),
    orange: mat('Switch', 0xe2582a, { emissive: 0x7a2408, emissiveIntensity: 0.6 }),
    crate: mat('Crate', 0x4f9a35, { roughness: 0.6, metalness: 0.1 }),
    glass: mat('Glass', 0x14262b, { metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.34 }),
    decal: mat('Decal', 0xffffff, { map: decals, metalness: 0.05, roughness: 0.6, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    screen: mat('Screen', 0xffffff, { map: decals, emissive: 0xffffff, emissiveMap: decals, emissiveIntensity: 0.9, roughness: 0.3 }),
    lamp: mat('Lamp', 0xffffff, { emissive: 0xfff0cc, emissiveIntensity: 1.6 }),
    cyan: mat('Strip', 0xbdf3ff, { emissive: 0x7fe4ff, emissiveIntensity: 1.5 }),
    glow: mat('EngineGlow', 0x4f9be0, { emissive: 0x2676e8, emissiveIntensity: 1.7 }),
    navRed: mat('NavRed', 0xff3030, { emissive: 0xff2020, emissiveIntensity: 2 }),
    navGreen: mat('NavGreen', 0x30ff60, { emissive: 0x20ff50, emissiveIntensity: 2 }),
  };
  M.band = red ? mat('Band', 0xa8332d, { metalness: 0.15, roughness: 0.45 }) : kind === 'm' ? M.hull : M.light; // flaps, booms' edges, winglets
  const root = new THREE.Group();
  root.name = `Anvil${{ a: 'F7A', c: 'F7C', r: 'F7CR', s: 'F7CS', m: 'F7CM' }[kind]}HornetMkII`;
  const { soup, shell, skin: plainSkin, box, slab, prism, lathe, cylinder, bar, group } = detailKit(THREE, root);
  /** Skin whose long edges carry a thin chamfer, so that they catch the light. */
  const skin = (rings, material, { chamfer = 0, ...options } = {}) => plainSkin(!chamfer ? rings : rings.map((ring) => ring.flatMap((p, i) => {
    const n = ring.length;
    return [ring[(i + n - 1) % n], ring[(i + 1) % n]].map((q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1, k = Math.min(chamfer, l * 0.3) / l;
      return p.map((v, j) => v + (q[j] - v) * k);
    });
  })), material, options);
  const both = (fn) => { fn(1); fn(-1); };
  const side = (s) => (s > 0 ? 'R' : 'L');
  const flip = (p, s) => p.map(([x, ...rest]) => [x * s, ...rest]);
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  /** Whole ring from its port half, top to bottom: [x, y, z?]. */
  const sym = (half, z) => { const h = half.map(([x, y, w]) => [x, y, w ?? z]); return [...h, ...flip(h, -1).reverse()]; };
  /** Ring moved toward its middle by a share k, and by dz. */
  const shrink = (ring, k, dz = 0) => { const m = [0, 1, 2].map((i) => ring.reduce((a, p) => a + p[i], 0) / ring.length); return ring.map((p) => [p[0] + (m[0] - p[0]) * k, p[1] + (m[1] - p[1]) * k, p[2] + dz]); };
  /** Group whose Z leaves the surface at p along n, and whose X follows `along`. */
  const place = (p, n, along, parent = root) => {
    const z = new THREE.Vector3(...n).normalize(), x = new THREE.Vector3(...along);
    x.addScaledVector(z, -x.dot(z)).normalize();
    const g = group('', ...p, parent);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    return g;
  };
  const targets = [];
  const solid = (m) => { targets.push(m); return m; };
  const ray = new THREE.Raycaster();
  /** Where a ray meets the hull: a group standing on that face. */
  const hit = (from, dir, along) => {
    root.updateMatrixWorld(true);
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize());
    const h = ray.intersectObjects(targets, false)[0];
    if (!h) { console.log(`rien sous ${from}`); return group('', 0, 0, 0); }
    const g = place(h.point.toArray(), h.face.normal.clone().transformDirection(h.object.matrixWorld).toArray(), along);
    if (h.object.parent !== root) h.object.parent.attach(g); // what stands on a wing moves with it
    return g;
  };
  const onTop = (x, z, along = [0, 0, -1]) => hit([x, 9, z], [0, -1, 0], along);
  const onSide = (s, y, z) => hit([14 * s, y, z], [-s, 0, 0], [0, 0, -s]);
  const onBelly = (x, z) => hit([x, -9, z], [0, 1, 0], [0, 0, -1]);

  const marks = []; // decals: their plane and their place in the atlas
  const decal = (g, id, w, y = 0, x = 0, material = M.decal, lift = 0.012) => {
    const [, , pw, ph] = DECALS[id];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * ph) / pw), material);
    m.position.set(x, y, lift);
    g.add(m);
    marks.push({ m, w, h: (w * ph) / pw, rect: DECALS[id], material });
    return m;
  };
  const vent = (g, w, h, n, material = M.black) => {
    box(w, h, 0.02, 0, 0, 0.0, material, { parent: g });
    for (let i = 0; i < n; i++) box((w / n) * 0.45, h * 0.86, 0.035, -w / 2 + (w * (i + 0.5)) / n, 0, 0.012, M.dark, { parent: g, turn: [0, 0.5, 0] });
  };
  const bolt = (g, x, y, r = 0.03, material = M.black) => cylinder(r, 0.03, x, y, 0, material, 'z', { parent: g, segments: 6 });
  /** Round manoeuvring thruster: black ring and its swivelling nozzle. */
  const thruster = (g, r = 0.4) => {
    lathe([[r * 1.18, -0.12], [r * 1.18, 0.03], [r * 1.08, 0.07], [r, 0.05], [r * 0.95, -0.1]], 0, 0, 0, M.black, 'z', { parent: g, segments: 20 });
    lathe([[r * 0.97, -0.1], [r * 0.9, 0.02], [r * 0.55, 0.1], [0, 0.1]], 0, 0, 0, M.dark, 'z', { parent: g, segments: 16 });
    box(r * 1.05, r * 0.66, 0.2, -r * 0.12, 0, 0.13, M.dark, { parent: g, bevel: 0.05 });
    box(r * 0.62, r * 0.5, 0.05, -r * 0.2, 0, 0.24, M.black, { parent: g });
    for (const y of [-0.16, 0, 0.16]) box(r * 0.5, 0.025, 0.06, -r * 0.2, y * r * 1.1, 0.25, M.steel, { parent: g });
  };

  // MARK: Nose: a dark radome, open at the tip on the sensor, then the blue nose.
  const tip = sym([[0.42, -0.58, 11.25], [0.55, -0.8, 11.2], [0.53, -1.13, 11.02], [0.42, -1.36, 10.87]]);
  const noseBase = sym([[0.46, -0.3], [0.74, -0.68], [0.72, -1.12], [0.5, -1.47]], 10.28);
  skin([noseBase, shrink(tip, -0.02, -0.06), tip, shrink(tip, 0.1, 0.02), shrink(tip, 0.14, -0.05), shrink(tip, 0.2, -0.4)], kind === 's' ? M.hull : M.dark, { name: 'Radome', chamfer: 0.035, crease: 42, caps: [true, true] });
  if (kind === 'r') {
    // Red sensor frame under the radome, its turning eye, and two probes.
    skin([sym([[0.6, -1.0], [0.62, -1.25], [0.5, -1.5]], 10.3), sym([[0.52, -1.02], [0.5, -1.24], [0.4, -1.42]], 11.02)], M.band, { crease: 20 });
    cylinder(0.16, 0.36, 0, -1.5, 10.62, M.band, 'x', { segments: 16 }); cylinder(0.1, 0.05, 0, -1.56, 10.76, M.black, 'z', { segments: 14 }); cylinder(0.07, 0.02, 0, -1.56, 10.79, M.glow, 'z', { segments: 12 });
    both((s) => { box(0.08, 0.1, 0.5, 0.64 * s, -0.72, 10.4, M.dark, { bevel: 0.02 }); cylinder(0.018, 1.5, 0.66 * s, -0.72, 11.35, M.steel, 'z', { segments: 6 }); });
  }
  for (const s of [-1, 0, 1]) box(s ? 0.24 : 0.19, 0.34, 0.05, s * 0.24, -0.82, 11.02, M.steel, { turn: [-0.4, s * 0.25, 0], bevel: 0.015 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(0.24, 0.025, 0.06, s * 0.24, -1.04 - i * 0.055, 10.95 - i * 0.02, M.steel);
  box(0.12, 0.12, 0.1, 0, -1.1, 11.0, M.black);
  cylinder(0.02, 0.03, 0, -1.41, 10.7, M.navRed, 'y', { segments: 6 });
  const noseA = sym([[0.47, -0.28], [0.75, -0.66], [0.73, -1.12], [0.51, -1.46]], 10.26);
  const noseB = sym([[0.47, 0.27], [0.97, -0.2], [0.95, -1.15], [0.68, -1.55]], 8.85);
  solid(skin([shrink(noseA, 0.03), shrink(noseA, 0, -0.03), noseB], M.hull, { name: 'Nose', chamfer: 0.035, crease: 42 }));

  // MARK: Cockpit tub: the hull from the nose to the shoulders, open under the canopy.
  const sill = curve([[8.85, 0.0], [8.72, -0.03], [6.15, 0.38], [4.9, 0.4]]), sillX = curve([[8.85, 0.72], [8.72, 0.76], [6.15, 1.13], [4.9, 1.13]]);
  const tub = [8.85, 8.0, 7.1, 6.15, 4.9].map((z) => {
    const w = curve([[8.85, 0.97], [7.1, 1.2], [6.15, 1.25], [4.9, 1.25]])(z), x = sillX(z), y = sill(z), wb = 0.68 + (8.85 - z) * 0.06;
    return sym([[x - 0.16, -0.95], [x - 0.13, y - 0.1], [x - 0.07, y], [x, y], [w, -0.2 + (8.85 - z) * 0.07], [w - 0.02, -1.13], [wb, -1.55 - (8.85 - z) * 0.015]], z);
  });
  solid(skin(tub, M.hull, { name: 'Forebody', chamfer: 0.035, crease: 42, caps: [false, false] }));
  // Core of the ship, behind and below the shell.
  solid(skin([sym([[1.1, 0.38], [1.25, 0.1], [1.23, -1.1], [0.9, -1.6]], 4.95), sym([[1.1, 0.3], [1.3, 0.1], [1.3, -1.2], [1, -1.75]], -2.4)], M.hull, { name: 'Core', chamfer: 0.035, crease: 42 }));

  // MARK: Upper shell: facets around the dorsal ring. Three outlines with matching corners: the deck's
  // edge, the waist where the flank ends, the brim; each step between corners is cut `cuts` times.
  const RING = 1.04, HOLE = 2.5;
  const deckLine = [[0, 1.46, 3.75], [0.5, 1.46, 3.75], [0.9, 1.42, 3.93], [1.2, 1.39, 4.05], [1.4, 1.38, 4.1], [1.95, 1.37, 3.95], [2.4, 1.36, 3.5], [2.55, 1.5, 2.3], [2.85, 1.87, 1.1], [2.85, 1.87, -0.1], [2.62, 1.5, -1.3], [2.35, 1.38, -2.05], [1.4, 1.32, -2.6], [0, 1.28, -2.7]];
  const waistLine = [[0, 1.31, 4.98], [0.5, 1.31, 4.98], [0.78, 0.92, 5.32], [1.1, 0.56, 5.4], [1.32, 0.55, 5.12], [2.04, 0.54, 4.5], [2.96, 0.5, 3.6], [3.45, 0.5, 2.7], [4.01, 0.5, 0.9], [4.32, 0.5, -0.1], [3.5, 0.78, -2.0], [2.75, 0.89, -2.48], [2.0, 1.0, -2.95], [0, 1.18, -3.1]];
  const brimLine = [[0, 1.27, 5.08], [0.5, 1.27, 5.08], [0.8, 0.88, 5.48], [1.13, 0.42, 6.1], [1.34, 0.42, 5.85], [1.87, 0.42, 5.4], [2.96, 0.42, 3.72], [3.5, 0.42, 2.75], [4.09, 0.42, 0.9], [4.42, 0.42, -0.12], [3.6, 0.66, -2.1], [2.8, 0.78, -2.58], [2.0, 0.9, -3.05], [0, 1.1, -3.2]];
  const cuts = [2, 2, 1, 1, 2, 2, 3, 3, 3, 3, 2, 3, 4];
  const steps = cuts.flatMap((n, i) => Array.from({ length: n }, (_, k) => [i, k / n])).concat([[cuts.length - 1, 1]]);
  const on = (line) => ([i, t]) => lerp(line[i], line[i + 1], t);
  const deck = on(deckLine), waist = on(waistLine), brim = on(brimLine);
  const rim = (r, dy) => (u) => { const p = deck(u), a = Math.atan2(p[0], p[2] - RING); return [Math.sin(a) * r, p[1] + dy, Math.cos(a) * r + RING]; };
  const level = (f, y) => (u) => { const p = f(u); return [p[0], y, p[2]]; };
  const around = (f) => { const half = steps.map(f); return [...half, ...flip(half.slice(1, -1), -1).reverse()]; };
  const toward = (p, d, dy = 0) => { const l = Math.hypot(p[0], p[2] - RING) || 1; return [p[0] * (1 - d / l), p[1] + dy, RING + (p[2] - RING) * (1 - d / l)]; };
  const jamb = (u) => u[0] < 3; // along the canopy
  const chain = [
    level(rim(HOLE - 0.05, 0), 1.05), rim(HOLE - 0.03, -0.05), rim(HOLE + 0.03, 0),
    (u) => toward(deck(u), 0.03), ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => (u) => lerp(toward(deck(u), -0.03, -0.025), toward(waist(u), 0.04, 0.02), t)), (u) => toward(waist(u), -0.02),
    (u) => toward(brim(u), 0.03), (u) => toward(brim(u), 0, -0.03), (u) => toward(brim(u), 0, -0.17),
    (u) => { const p = toward(brim(u), jamb(u) ? 0.25 : 0.7); return [p[0], jamb(u) ? p[1] - 0.25 : 0.12, p[2]]; }, level(rim(1.9, 0), 0.1),
  ];
  const shellSkin = [];
  const loops = chain.map(around);
  for (let i = 0; i + 1 < loops.length; i++) {
    for (let j = 0, n = loops[i].length; j < n; j++) {
      const k = (j + 1) % n, [a, b, c, d] = [loops[i][j], loops[i][k], loops[i + 1][k], loops[i + 1][j]];
      shellSkin.push([a, c, b], [a, d, c]);
    }
  }
  solid(soup(shellSkin, M.hull, 'Shell', root, 30));

  // MARK: Dorsal ring: recessed dark collar, then the round cargo hatch in two leaves over its hold.
  const turned = (profile, material, segments = 48, crease = 30) => lathe(profile, 0, 0, RING, material, 'y', { segments, crease });
  turned([[HOLE, 1.05], [HOLE - 0.05, 1.12], [2.12, 1.14], [2.05, 1.2], [1.86, 1.2], [1.82, 1.32], [1.76, 1.38], [1.62, 1.4], [1.58, 1.36], [1.55, 1.36], [1.55, 0.42]], M.dark);
  turned([[1.55, 0.42], [0, 0.42]], M.black, 32);
  turned([[1.79, 1.35], [1.8, 1.39], [1.74, 1.42], [1.7, 1.39]], M.steel);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    if (Math.abs(Math.sin(a)) < 0.42) continue;
    cylinder(0.025, 0.03, Math.sin(a) * 2.02, 1.21, RING + Math.cos(a) * 2.02, M.black, 'y', { segments: 6 });
  }
  // Curved armour segments and lights in the collar.
  both((s) => {
    for (const [a0, a1, m, y] of [[0.75, 1.3, M.dark, 1.3], [1.38, 1.62, M.steel, 1.28], [1.7, 2.45, M.light, 1.3]]) {
      const n = 8, ring = (r, y1) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.sin(a) * r * s, y1, RING + Math.cos(a) * r]; });
      const outer = ring(2.44, y + 0.05), inner = ring(2.16, y - 0.06), tris = [];
      for (let i = 0; i < n; i++) {
        const down = (p) => [p[0], 1.1, p[2]];
        for (const [p, q, r, t] of [[outer[i], outer[i + 1], inner[i + 1], inner[i]], [inner[i], inner[i + 1], down(inner[i + 1]), down(inner[i])]]) tris.push(...(s > 0 ? [[p, q, r], [p, r, t]] : [[p, r, q], [p, t, r]]));
      }
      soup(tris.map((t) => [...t]), m, null, root, 30);
      if (m === M.light) for (let i = 0; i < 12; i++) for (const r of [2.24, 2.34]) { const a = a0 + ((a1 - a0) * (i + 0.5)) / 12; cylinder(0.018, 0.02, Math.sin(a) * r * s, y + (r - 2.3) * 0.4 + 0.006, RING + Math.cos(a) * r, M.black, 'y', { segments: 5 }); }
    }
    cylinder(0.05, 0.04, 2.3 * s, 1.3, RING + 0.02, M.lamp, 'y', { segments: 8 });
    box(0.3, 0.1, 0.5, 1.15 * s, 1.27, 3.05, M.dark); box(0.16, 0.06, 0.3, 1.5 * s, 1.24, 2.86, M.steel, { turn: [0, 0.5 * s, 0] });
    box(0.14, 0.05, 0.05, 2.62 * s, 1.75, -0.62, M.navRed, { turn: [0, 0.2 * s, 0] });
  });
  for (const x of [-0.5, 0, 0.5]) box(0.44, 0.1, 0.4, x, 1.24, 3.2, M.black);
  // The two leaves, each with its half of the raised plates.
  if (civil) both((s) => {
    const leaf = group(`Cargo_${side(s)}`, 1.5 * s, 1.37, RING);
    const arc = [];
    for (let i = 0; i <= 18; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 18; arc.push([(Math.cos(a) * 1.56 + 0.006) * s - 1.5 * s, Math.sin(a) * 1.56]); }
    shell(arc, 0.05, -0.06, M.dark, { parent: leaf, cell: 0.8, round: 0.03 });
    const plate = (pts, h, m) => shell(pts.map(([x, z]) => [(x - 1.5) * s, z]), h, 0.03, m, { parent: leaf, cell: 0.8, round: 0.02 });
    plate([[0.03, 0.42], [0.72, 0.42], [0.36, 0.98], [0.03, 0.98]], 0.1, M.dark);
    plate([[0.05, 0.5], [0.56, 0.5], [0.3, 0.88], [0.05, 0.88]], 0.115, M.light);
    plate([[0.02, 0.38], [1.38, 0.38], [1.1, -0.95], [0.02, -1.35]], 0.075, M.dark);
    for (const x of [0.2, 0.45]) for (const z of [0.12, -0.5]) box(0.05, 0.03, 0.4, (x - 1.5) * s, 0.09, z, M.black, { parent: leaf });
    for (const [x, z] of [[0.8, 0.2], [0.8, -0.7]]) box(0.05, 0.02, 0.05, (x - 1.5) * s, 0.09, z, M.orange, { parent: leaf });
    box(0.16, 0.06, 0.3, -0.12 * s, 0.08, 0, M.steel, { parent: leaf });
    for (let i = 0; i < 5; i++) box(0.9, 0.05, 0.08, -0.72 * s, -0.08, -0.7 + i * 0.35, M.black, { parent: leaf });
  });
  // One crate in the hold.
  if (civil) box(1.25, 0.62, 1.25, 0, 0.76, RING, M.crate, { bevel: 0.07 });
  if (civil) both((s) => { for (const z of [-0.5, 0.5]) { box(0.1, 0.7, 0.1, 0.62 * s, 0.77, RING + z, M.dark); box(0.1, 0.06, 0.8, 0.3 * s, 1.1, RING, M.dark); } });
  if (civil) box(0.4, 0.16, 0.05, 0, 0.8, RING + 0.64, M.black);
  if (a7 || kind === 'm') turret();
  if (kind === 'r') dish();
  if (kind === 's') cowl();
  /** F7C-R: the radar, a lens on a dark foot, held by a clamp on each side. */
  function dish() {
    turned([[1.9, 1.1], [1.9, 1.3], [1.5, 1.45], [1.45, 1.72]], M.black, 40);
    turned([[1.45, 1.66], [1.95, 1.72], [2.2, 1.86]], M.dark, 64);
    turned([[2.17, 1.84], [2.27, 1.87], [2.3, 1.93], [2.26, 1.99], [2.1, 2.07], [1.9, 2.11]], M.hull, 72, 24);
    turned([[1.9, 2.11], [1.89, 2.095], [1.86, 2.095], [1.85, 2.118]], M.black, 72);
    turned([[1.85, 2.118], [1.4, 2.2], [0.8, 2.27], [0, 2.3]], M.light, 72, 40);
    // A raised drop-shaped housing, its cap, and access plates.
    const drop = [];
    for (let i = 0; i <= 16; i++) { const a = -Math.PI * 0.62 + (Math.PI * 1.24 * i) / 16; drop.push([Math.sin(a) * 0.72, RING - 0.75 - Math.cos(a) * 0.72]); }
    drop.push([0.2, RING + 1.1], [0, RING + 1.18], [-0.2, RING + 1.1]);
    const dome = (x, z) => 2.3 - 0.052 * (x * x + (z - RING) ** 2);
    shell(drop, (x, z) => dome(x, z) + 0.05, (x, z) => dome(x, z) - 0.05, M.hull, { cell: 0.35, round: 0.04 });
    const cap = rounded([[0.26, 0.05], [0.42, -0.2], [0.42, -0.6], [0.2, -0.85], [-0.2, -0.85], [-0.42, -0.6], [-0.42, -0.2], [-0.26, 0.05]].map(([x, z]) => [x, z + RING - 0.55]), 0.08, 3);
    shell(cap, (x, z) => dome(x, z) + 0.09, (x, z) => dome(x, z), M.light, { cell: 0.4, round: 0.02 });
    both((s) => {
      for (const [x, z] of [[1.25, 0.9], [1.3, -0.55], [0.95, -1.35]]) shell(rounded([[x - 0.24, z - 0.15], [x + 0.24, z - 0.15], [x + 0.24, z + 0.15], [x - 0.24, z + 0.15]].map(([a, b]) => [a * s, b + RING]), 0.05, 2), (a, b) => dome(a, b) + 0.012, (a, b) => dome(a, b) - 0.03, M.hull, { cell: 0.5, round: 0.008 });
      for (const [a, r] of [[0.75, 1.98], [2.3, 1.98]]) box(0.16, 0.09, 0.16, Math.sin(a) * r * s, 2.1, RING + Math.cos(a) * r, M.edge, { turn: [0, a * s, 0], bevel: 0.02 });
      // Clamp: a stout forked arm from the shoulder over the rim.
      slab([[RING - 0.55, 1.5], [RING + 0.55, 1.5], [RING + 0.42, 2.02], [RING - 0.42, 2.02]], 2.3 * s, 2.62 * s, M.dark, { bevel: 0.05 });
      shell([[2.02, 0.36], [2.62, 0.36], [2.75, 0.7], [3.15, 0.62], [3.15, -0.62], [2.75, -0.7], [2.62, -0.36], [2.02, -0.36]].map(([x, z]) => [x * s, z + RING - 0.1]), (x) => 2.14 - Math.max(0, Math.abs(x) - 2.5) * 0.4, (x) => 1.96 - Math.max(0, Math.abs(x) - 2.5) * 0.55, M.dark, { cell: 0.5, round: 0.04 });
      for (const z of [-0.2, 0.2]) box(0.5, 0.03, 0.06, 2.36 * s, 2.15, RING - 0.1 + z, M.black); box(0.12, 0.05, 0.05, 2.0 * s, 2.13, RING - 0.1, M.navRed);
      cylinder(0.12, 0.5, 2.66 * s, 1.92, RING - 0.1, M.steel, 'z', { segments: 12 });
    });
  }
  /** F7C-S: the ring closed by a low cowl that rises toward the engine. */
  function cowl() {
    turned([[2.47, 1.1], [2.46, 1.38], [2.38, 1.46], [1.9, 1.56], [1.2, 1.62], [0, 1.62]], M.hull, 48, 24);
    const body = [[3.05, 0.42, 0.62, 1.4, 1.5], [2.45, 0.72, 1.12, 1.48, 1.66], [1.6, 0.7, 1.08, 1.5, 1.82], [0.7, 0.72, 1.28, 1.52, 2.0], [-0.2, 0.68, 1.36, 1.5, 2.13], [-1.0, 0.6, 1.25, 1.45, 2.18], [-1.75, 0.5, 1.08, 1.4, 2.1], [-2.35, 0.44, 1.0, 1.3, 1.9]];
    skin(body.map(([z, a, w, yb, y]) => sym([[a, y], [a + (w - a) * 0.75, y - (y - yb) * 0.45], [w, yb + 0.05], [w + 0.02, yb - 0.25]], z)), M.hull, { name: 'Cowl', chamfer: 0.035, crease: 24 });
    // Lighter chevron at the front, seam lines, the round cap and the louvred grille behind it.
    both((s) => {
      shell(flip([[0, 2.98], [0.4, 2.98], [0.88, 2.42], [0.88, 2.0], [0.72, 2.0], [0.68, 2.36], [0.34, 2.72], [0, 2.72]], s), (x, z) => 1.52 + (3 - z) * 0.21 + 0.03, (x, z) => 1.4 + (3 - z) * 0.2, M.light, { cell: 0.4, round: 0.015 });
      bar([0.5 * s, 1.9, 1.35], [0.56 * s, 2.165, -0.2], 0.02, 0.02, M.black); bar([0.5 * s, 1.9, 1.35], [0.2 * s, 1.83, 1.7], 0.02, 0.02, M.black);
      // Raised side covers and their long slots.
      shell(flip([[1.36, 1.15], [1.72, 0.9], [1.82, 0.3], [1.72, -0.35], [1.4, -0.6]], s), 1.72, 1.5, M.hull, { cell: 0.5, round: 0.05 });
      shell(flip([[1.35, 2.3], [2.02, 1.6], [2.2, 0.9], [2.2, -0.5], [1.85, -1.1], [1.75, -0.95], [1.98, -0.4], [1.98, 0.9], [1.82, 1.5], [1.25, 2.08]], s), 1.66, 1.46, M.hull, { cell: 0.5, round: 0.04 });
      shell(flip([[1.62, 1.5], [1.9, 1.2], [1.94, -0.35], [1.84, -0.35], [1.84, 1.1], [1.6, 1.36]], s), 1.6, 1.48, M.black, { cell: 0.6, round: 0.01 });
      box(0.05, 0.08, 0.2, 1.88 * s, 1.63, 0.1, M.light); box(0.03, 0.02, 0.05, 1.88 * s, 1.68, 0.1, M.lamp);
    });
    lathe([[0.36, 0], [0.36, 0.05], [0.3, 0.07], [0.28, 0.04], [0.22, 0.04], [0.18, 0.08], [0, 0.09]], 0, 2.13, -0.62, M.light, 'y', { segments: 28, crease: 30 });
    box(0.86, 0.06, 0.8, 0, 2.15, -1.5, M.dark, { bevel: 0.02, turn: [-0.07, 0, 0] });
    for (let i = 0; i < 7; i++) box(0.72, 0.05, 0.05, 0, 2.19 - i * 0.008, -1.2 - i * 0.1, M.steel, { turn: [0.5, 0, 0] });
  }
  /** The F7A's manned turret: a turntable in the ring, a faceted house, a gun on each side. */
  function turret() {
    const T = group('Turret', 0, 0, RING), P = { parent: T };
    lathe([[1.53, 0.95], [1.53, 1.14], [1.46, 1.18], [1.28, 1.18], [1.25, 1.1], [0, 1.1]], 0, 0, 0, M.dark, 'y', { ...P, segments: 48, crease: 30 });
    lathe([[1.5, 1.17], [1.5, 1.21], [1.42, 1.21], [1.42, 1.17]], 0, 0, 0, M.steel, 'y', { ...P, segments: 48, crease: 30 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; box(0.05, 0.03, 0.12, Math.sin(a) * 1.35, 1.19, Math.cos(a) * 1.35, M.black, { ...P, turn: [0, a, 0] }); }
    // House: sloped front with its window, flat roof, louvred stern.
    const house = [[1.22, 0.34, 1.32, 0.52, 1.24, 0.62], [1.12, 0.36, 1.5, 0.58, 1.34, 0.7], [0.62, 0.36, 2.2, 0.56, 1.98, 0.8], [0.42, 0.36, 2.3, 0.56, 2.08, 0.82], [-0.5, 0.36, 2.3, 0.56, 2.08, 0.82], [-0.95, 0.32, 2.02, 0.52, 1.8, 0.76], [-1.25, 0.28, 1.42, 0.46, 1.3, 0.62]];
    if (kind === 'm') return mount(T, P);
    skin(house.map(([z, a, y, b, yb, c]) => sym([[a, y], [b, yb], [c, 1.12]], z)), M.dark, { ...P, name: 'TurretHouse', chamfer: 0.03, crease: 30 });
    const front = place([0, 1.87, 0.885], [0, 0.5, 0.7], [1, 0, 0], T);
    box(0.6, 0.62, 0.05, 0, 0, 0, M.black, { parent: front, bevel: 0.02 }); box(0.5, 0.5, 0.02, 0, 0, 0.03, M.glass, { parent: front });
    for (const x of [-0.29, 0.29]) box(0.05, 0.66, 0.07, x, 0, 0.01, M.edge, { parent: front }); for (const y of [-0.32, 0.32]) box(0.63, 0.05, 0.07, 0, y, 0.01, M.edge, { parent: front });
    // Roof: sight, access hatch, louvres.
    box(0.36, 0.12, 0.34, 0, 2.35, 0.22, M.black, { ...P, bevel: 0.03 }); box(0.2, 0.06, 0.03, 0, 2.36, 0.4, M.lamp, P);
    box(0.46, 0.04, 0.42, 0, 2.31, -0.2, M.olive, { ...P, bevel: 0.015 }); for (const x of [-0.17, 0.17]) for (const z of [-0.36, -0.04]) cylinder(0.016, 0.02, x, 2.335, z, M.steel, 'y', { ...P, segments: 6 });
    for (let i = 0; i < 5; i++) box(0.44, 0.03, 0.035, 0, 1.96 - i * 0.12, -1.0 - i * 0.06, M.black, P);
    both((s) => {
      // Cheek armour, standing off the house, and the trunnion that carries the gun.
      slab([[1.3, 1.2], [0.82, 1.92], [0.3, 1.98], [0.12, 1.2]], 0.86 * s, 0.93 * s, M.edge, { ...P, bevel: 0.02 });
      slab([[0.0, 1.2], [0.1, 1.9], [-0.62, 1.9], [-1.0, 1.2]], 0.84 * s, 0.91 * s, M.dark, { ...P, bevel: 0.02 });
      for (const [y, z] of [[1.34, 1.05], [1.34, 0.3], [1.82, 0.42], [1.8, 0.72], [1.34, -0.72], [1.34, -0.1], [1.78, -0.05], [1.78, -0.5]]) cylinder(0.022, 0.03, 0.935 * s, y, z, M.steel, 'x', { ...P, segments: 6 });
      bar([0.8 * s, 1.35, 1.0], [0.9 * s, 1.35, 1.0], 0.3, 0.1, M.black, P);
      cylinder(0.17, 0.5, 0.72 * s, 2.16, 0.0, M.steel, 'x', { ...P, segments: 16 }); cylinder(0.22, 0.12, 0.66 * s, 2.16, 0.0, M.black, 'x', { ...P, segments: 16 });
      feed(T, s, 2.3);
    });
  }
  /** F7C-M: remote mount, a low wedge under the guns, a sight between them. */
  function mount(T, P) {
    skin([[1.15, 0.2, 1.2], [0.75, 0.42, 1.42], [0.1, 0.5, 1.86], [-0.55, 0.5, 1.88], [-1.15, 0.4, 1.4]].map(([z, w, y]) => sym([[w * 0.8, y], [w, y - 0.08], [w + 0.05, 1.1]], z)), M.dark, { ...P, name: 'TurretHouse', chamfer: 0.03, crease: 30 });
    box(0.62, 0.34, 0.5, 0, 2.02, 0.1, M.black, { ...P, bevel: 0.05 }); box(0.7, 0.06, 0.6, 0, 2.21, 0.05, M.edge, { ...P, bevel: 0.02 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) cylinder(0.045, 0.03, -0.21 + i * 0.14, 1.91 + j * 0.11, 0.36, j ? M.steel : M.cyan, 'z', { ...P, segments: 10 });
    for (let i = 0; i < 5; i++) box(0.4, 0.03, 0.05, 0, 2.25, -0.16 + i * 0.09, M.steel, P);
    both((s) => {
      // Sloped cheeks that carry the trunnions, dark with bright screws.
      slab([[1.05, 1.18], [0.55, 1.72], [0.15, 2.02], [-0.35, 2.02], [-0.95, 1.62], [-1.15, 1.18]], 0.62 * s, 0.76 * s, M.dark, { ...P, bevel: 0.03 });
      slab([[0.75, 1.24], [0.4, 1.62], [-0.1, 1.62], [-0.35, 1.24]], 0.76 * s, 0.79 * s, M.edge, { ...P, bevel: 0.01 });
      for (const [y, z] of [[1.3, 0.55], [1.3, -0.2], [1.55, 0.36], [1.55, -0.05], [1.3, -0.85], [1.8, 0.2], [1.8, -0.3]]) cylinder(0.022, 0.03, (z < -0.8 || y > 1.7 ? 0.765 : 0.795) * s, y, z, M.steel, 'x', { ...P, segments: 6 });
      cylinder(0.13, 0.5, 0.78 * s, 2.0, -0.05, M.steel, 'x', { ...P, segments: 16 });
      cylinder(0.04, 0.9, 0.5 * s, 1.55, 0.7, M.steel, 'z', { ...P, segments: 8 });
      feed(T, s, 2.12);
    });
  }
  /** One gun of a turret: feed block, receiver, vented sleeve, long barrel and its brake. */
  function feed(T, s, Y) {
    const P = { parent: T };
    const X = 1.02 * s;
    const oct = (w, h, c) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].map(([x, y]) => [x + X, y + Y]);
    prism(oct(0.17, 0.2, 0.06), -0.95, 0.25, M.olive, { ...P, bevel: 0.03 }); prism(oct(0.19, 0.22, 0.07), -0.35, 0.0, M.dark, { ...P, bevel: 0.02 });
    box(0.24, 0.3, 0.22, X, Y - 0.02, -1.02, M.black, { ...P, bevel: 0.04 }); for (let i = 0; i < 4; i++) box(0.2, 0.025, 0.03, X, Y + 0.08 - i * 0.07, -1.14, M.steel, P);
    prism(oct(0.13, 0.15, 0.06), 0.25, 1.35, M.dark, { ...P, bevel: 0.025 });
    for (let i = 0; i < 6; i++) for (const e of [1, -1]) { box(0.03, 0.07, 0.1, X + e * 0.13, Y, 0.36 + i * 0.17, M.black, P); box(0.09, 0.03, 0.1, X, Y + e * 0.15, 0.36 + i * 0.17, M.black, P); }
    cylinder(0.085, 0.1, X, Y, 1.38, M.steel, 'z', { ...P, segments: 12 }); cylinder(0.06, 1.1, X, Y, 1.9, M.steel, 'z', { ...P, segments: 12 });
    for (let i = 0; i < 4; i++) cylinder(0.078, 0.05, X, Y, 1.56 + i * 0.2, M.edge, 'z', { ...P, segments: 12 });
    cylinder(0.095, 0.34, X, Y, 2.55, M.dark, 'z', { ...P, segments: 12 }); cylinder(0.045, 0.02, X, Y, 2.722, M.black, 'z', { ...P, segments: 10 });
    for (const z of [2.47, 2.6]) box(0.205, 0.05, 0.06, X, Y, z, M.black, P);
    // Recuperator above, cable below, ammunition chute to the house.
    cylinder(0.05, 1.15, X, Y + 0.2, 0.72, M.steel, 'z', { ...P, segments: 10 }); box(0.14, 0.1, 0.12, X, Y + 0.19, 1.28, M.dark, P);
    bar([X, Y - 0.22, -0.5], [X, Y - 0.19, 1.2], 0.035, 0.035, M.black, P);
    bar([0.5 * s, 2.05, -0.6], [X - 0.08 * s, Y - 0.08, -0.55], 0.26, 0.12, M.edge, P); box(0.02, 0.06, 0.22, X + 0.172 * s, Y + 0.05, -0.1, M.orange, P);
  }

  // MARK: Thrusters around the ring, above and below.
  both((s) => {
    for (const z of [3.36, -1.55]) {
      const g = onTop(1.8 * s, z, [0, 0, -1]);
      lathe([[0.62, -0.1], [0.6, 0.03], [0.54, 0.05], [0.46, 0.02]], 0, 0, 0, M.hull, 'z', { parent: g, segments: 8, crease: 20 });
      thruster(place([1.8 * s, g.position.y + 0.02, z], [0, 1, 0], [0, 0, -1]), 0.4);
    }
  });

  // MARK: F7A, F7C-M: over-and-under guns on the lower edge of the nose, clear of the wheel doors.
  if (a7 || kind === 'm') both((s) => {
    const X = 0.99 * s, Y = -1.6, first = root.children.length;
    box(0.2, 0.34, 1.5, X, Y + 0.02, 7.0, M.dark, { bevel: 0.04 }); box(0.24, 0.24, 0.5, X, Y + 0.02, 6.1, M.black, { bevel: 0.04 }); box(0.22, 0.16, 0.9, X - 0.05 * s, Y + 0.24, 7.0, M.edge, { bevel: 0.03 });
    for (let i = 0; i < 6; i++) box(0.03, 0.2, 0.06, X + 0.1 * s, Y + 0.02, 6.5 + i * 0.16, M.black);
    box(0.02, 0.05, 0.2, X + 0.105 * s, Y + 0.12, 7.6, M.orange);
    for (const y of [0.1, -0.1]) {
      cylinder(0.07, 0.7, X, Y + y, 8.05, M.olive, 'z', { segments: 10 }); cylinder(0.045, 0.7, X, Y + y, 8.6, M.steel, 'z', { segments: 10 });
      cylinder(0.068, 0.26, X, Y + y, 8.95, M.dark, 'z', { segments: 10 }); cylinder(0.034, 0.02, X, Y + y, 9.085, M.black, 'z', { segments: 8 });
      for (let i = 0; i < 3; i++) cylinder(0.078, 0.04, X, Y + y, 7.85 + i * 0.2, M.black, 'z', { segments: 10 });
    }
    box(0.1, 0.32, 0.08, X, Y, 8.36, M.dark);
    if (kind === 'm') { root.children.slice(first).forEach((m) => { m.position.z += 1.05; }); box(0.4, 0.14, 0.5, 0.82 * s, -1.38, 7.9, M.dark, { bevel: 0.03 }); }
  });

  // MARK: Air intakes and the long nacelles behind them.
  both((s) => {
    const R = (p, z) => flip(p.map(([x, y, w]) => [x, y, w ?? z]), s);
    const mouth = R([[1.3, 0.26, 6.85], [2.72, 0.28, 6.2], [3.02, 0.02, 6.05], [2.95, -0.8, 5.42], [2.05, -0.98, 5.42], [1.32, -1.12, 5.5]]);
    const rear = R([[0.7, 0.95], [1.2, 0.95], [1.5, 0.35], [1.42, -0.6], [1.1, -1.12], [0.6, -1.4]], -4.5);
    solid(skin([
      mouth, R([[1.3, 0.34, 6.6], [2.78, 0.36, 5.95], [3.12, 0.05, 5.8], [3.05, -0.86, 5.15], [2.1, -1.06, 5.15], [1.3, -1.2, 5.2]]),
      R([[1.2, 0.34], [3.05, 0.34], [3.3, 0.02], [3.25, -0.8], [2.25, -1.15], [1.2, -1.32]], 3.6), R([[1, 0.32], [3.0, 0.32], [3.25, 0], [3.16, -0.8], [2.3, -1.2], [1, -1.42]], 2.4),
      R([[1, 0.42], [2.7, 0.42], [2.95, 0.02], [2.85, -0.75], [2.35, -1.25], [1, -1.5]], -0.2), R([[0.9, 0.7], [2.1, 0.7], [2.32, 0.1], [2.15, -0.78], [1.85, -1.22], [0.9, -1.5]], -2.3), rear,
    ], M.hull, { name: `Nacelle${side(s)}`, chamfer: 0.035, crease: 42, caps: [false, true] }));
    // Dark lip, then the duct.
    const inner = shrink(mouth, 0.09, -0.02), deep = shrink(mouth, 0.14, -1.3);
    skin([mouth, shrink(mouth, 0.05, 0.02), inner, deep], M.black, { crease: 20, caps: [false, true] });
    // Splitter plate on the fuselage side: grey, with its two screws.
    const plate = [[1.41, 0.17, 6.74], [1.41, -1.02, 5.5], [1.41, -1.02, 4.7], [1.41, 0.17, 5.75]].map((p) => [p[0] * s, p[1], p[2]]);
    const off = plate.map((p) => [p[0] + 0.07 * s, p[1], p[2]]);
    skin([plate, off], M.frame, { crease: 20 });
    for (const [y, z] of [[0.0, 6.36], [-0.82, 5.5]]) lathe([[0.08, 0.02], [0.06, 0.025], [0.06, 0.01], [0.03, 0.01], [0.03, 0.02], [0, 0.02]], 0, 0, 0, M.black, 'z', { parent: place([1.49 * s, y, z], [s, 0, 0], [0, 0, -s]), segments: 12 });
    // Louvres and the ribbed inner wall.
    for (let i = 0; i < 8; i++) {
      const y = -0.86 + i * 0.13, z = 4.55 + (y + 1) * 0.62;
      bar([1.5 * s, y, z + 0.2], [2.84 * s, y + 0.02, z - 0.02], 0.2, 0.03, M.dark, { bevel: 0.01 });
    }
    for (const x of [1.95, 2.45]) bar([x * s, -0.9, 4.5], [x * s, 0.18, 5.17], 0.04, 0.05, M.dark);
    for (let i = 0; i < 12; i++) { const y = -0.95 + i * 0.095, z = 4.85 + (y + 1.05) * 0.85; box(0.05, 0.05, 0.4, 1.5 * s, y, z - 0.05, M.steel); }
    // Vertical fillet between the nacelle and the shell, with its pair of round lights.
    solid(skin([R([[2.7, 0.5], [3.25, 0.5], [3.12, 0.1], [2.7, 0.1]], 3.95), R([[2.7, 0.5], [3.58, 0.48], [3.36, 0], [2.7, -0.05]], 3.15), R([[2.7, 0.5], [3.95, 0.45], [3.3, 0.3], [2.7, 0.25]], 2.0)], M.hull, { crease: 20 }));
    for (const z of [3.42, 3.24]) { const g = onSide(s, 0.22, z); lathe([[0.08, 0], [0.07, 0.02], [0.05, 0.005], [0, 0.005]], 0, 0, 0, M.black, 'z', { parent: g, segments: 12 }); }
    // Small blades: cheek, chin and belly.
    const blade = (a, b, c, d, m = M.hull) => { // root edge a→b, tip edge d→c
      const n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...d).sub(new THREE.Vector3(...a))).normalize().multiplyScalar(0.025).toArray();
      const q = flip([a, b, c, d], s), o = [n[0] * s, n[1], n[2]];
      skin([q.map((p) => p.map((v, i) => v + o[i])), q.map((p) => p.map((v, i) => v - o[i]))], m, { crease: 15 });
    };
    blade([3.2, -0.35, 3.75], [3.2, -0.38, 3.05], [3.82, -0.62, 3.15], [3.78, -0.6, 3.5]);
    blade([1.2, -1.2, 5.75], [1.2, -1.25, 5.1], [1.68, -1.6, 5.05], [1.66, -1.58, 5.4]);
    blade([1.85, -0.95, -2.85], [1.7, -0.95, -3.9], [2.15, -1.35, -3.95], [2.2, -1.3, -3.2]);
    // Dark steel petal under the rear hull, and lights along the sill.
    box(0.5, 0.05, 0.75, 1.72 * s, -1.0, -3.1, M.steel, { turn: [0.1, 0.1 * s, -0.75 * s] });
    for (const z of [-3.45, -3.7, -3.95]) box(0.22, 0.035, 0.03, 0, 0, 0.01, M.cyan, { parent: onSide(s, -0.42, z) });
    for (const z of [7.55, 7.25, 6.95]) box(0.24, 0.035, 0.03, 0, 0, 0.01, M.cyan, { parent: onSide(s, -1.05, z) });
  });

  // MARK: Belly: dark nose bay, grey chin, loading hatch, keel.
  shell([[-0.72, 5.25], [0.72, 5.25], [0.62, 7.0], [0.62, 8.1], [-0.62, 8.1], [-0.62, 7.0]], -1.3, (x, z) => -1.6 - (8.1 - z) * 0.02, M.black, { round: 0.02, cell: 1 });
  both((s) => {
    const door = group(`GearDoor_${side(s)}`, 0.72 * s, -1.63, 6.75);
    prism([[0, -0.02], [-0.715 * s, -0.02], [-0.7 * s, -0.07], [-0.05 * s, -0.09]], -1.45, 1.6, M.dark, { parent: door, bevel: 0.02 });
    for (const z of [-0.4, 0.1]) box(0.24, 0.02, 0.4, -0.28 * s, -0.09, z, M.black, { parent: door });
    for (const z of [-1.0, 0.9]) box(0.06, 0.03, 0.12, -0.6 * s, -0.09, z, M.steel, { parent: door });
  });
  cylinder(0.11, 0.06, 0, -1.6, 8.32, M.black, 'y', { segments: 14 });
  const chin = [[5.3, 0.92, 1.0, -1.3, -1.62], [4.95, 0.95, 1.3, -1.3, -1.84], [3.6, 1.05, 1.38, -1.3, -1.92], [2.75, 0.72, 1.1, -1.4, -1.95], [2.45, 0.7, 0.95, -1.4, -1.8]];
  solid(skin(chin.map(([z, wb, wt, yt, yb]) => sym([[wt, yt], [wt, yt - 0.12], [wb, yb]], z)), M.light, { name: 'Chin', chamfer: 0.035, crease: 42 }));
  box(0.5, 0.06, 0.7, 0, -1.93, 2.75, M.dark, { bevel: 0.03 }); for (const x of [-0.14, 0, 0.14]) box(0.05, 0.03, 0.5, x, -1.965, 2.75, M.black);
  // Blue rails with the hatch between them, dropping to the deepest point of the keel.
  solid(skin([[2.35, 0.95, -1.95], [1.9, 1.02, -2.02], [-0.2, 1.02, -2.12], [-1.25, 0.98, -2.22], [-1.35, 0.95, -1.75]].map(([z, w, y]) => sym([[w + 0.2, -1.3], [w + 0.1, y + 0.18], [w - 0.06, y]], z)), M.hull, { name: 'Keel', chamfer: 0.035, crease: 42 }));
  box(2.0, 0.5, 0.05, 0, -1.92, -1.37, M.dark, { bevel: 0.02 });
  shell([[-0.78, 2.0], [0.78, 2.0], [0.78, -0.25], [-0.78, -0.25]], -1.9, (x, z) => -2.055 - (2 - z) * 0.045, M.dark, { round: 0.03, cell: 1 });
  for (const x of [-0.25, 0.25]) for (const z of [1.4, 0.35]) box(0.05, 0.03, 0.62, x, -2.07 - (2 - z) * 0.045, z, M.black);
  both((s) => { for (const z of [1.85, 0.9, -0.1]) box(0.1, 0.03, 0.04, 0.7 * s, -2.07 - (2 - z) * 0.045, z, M.orange); });
  shell([[-0.62, -0.32], [0.62, -0.32], [0.7, -1.28], [-0.7, -1.28]], -1.9, (x, z) => -2.17 - (-0.32 - z) * 0.09, M.light, { round: 0.03, cell: 1 });
  box(0.24, 0.04, 0.24, 0, -2.2, -0.62, M.black); box(0.16, 0.05, 0.16, 0, -2.21, -0.62, M.dark); box(0.6, 0.03, 0.16, 0, -2.25, -1.05, M.dark);
  solid(skin([sym([[1.12, -1.2], [1.05, -1.6], [0.72, -1.82]], -1.3), sym([[1.1, -1.1], [1.0, -1.5], [0.66, -1.66]], -4.55)], M.hull, { name: 'RearBelly', chamfer: 0.035, crease: 42 }));
  box(0.05, 0.3, 0.26, 0, -1.9, -2.95, M.light, { turn: [-0.35, 0, 0] });
  both((s) => {
    for (const z of [3.3, -1.62]) { const g = onBelly(1.8 * s, z); thruster(place(g.position.toArray().map((v, i) => v - (i === 1 ? 0.04 : 0)), [0, -1, 0], [0, 0, -1]), 0.4); }
    bar([1.35 * s, -1.42, 2.2], [1.95 * s, -1.25, 0.2], 0.05, 0.2, M.light); // grey wedge along the rail
  });

  // MARK: Rear hull, dorsal fairing and engine.
  solid(skin([sym([[0.95, 1.18], [1.8, 0.95], [2.0, 0.3], [1.8, -0.7], [1.1, -1.4]], -1.9), sym([[0.9, 1.2], [1.65, 0.92], [1.82, 0.25], [1.6, -0.75], [1.0, -1.4]], -3.4), sym([[0.78, 1.14], [1.24, 0.8], [1.4, 0.1], [1.25, -0.82], [0.8, -1.38]], -4.72)], M.hull, { name: 'RearHull', chamfer: 0.035, crease: 42 }));
  skin([sym([[0.8, 1.2], [0.95, 1.1], [0.95, 0.9]], -2.7), sym([[0.78, 1.26], [0.92, 1.16], [0.92, 0.9]], -3.0), sym([[0.6, 1.2], [0.75, 1.1], [0.75, 0.8]], -4.68)], M.band, { crease: 18 });
  both((s) => {
    const g = onTop(0.52 * s, -4.2); vent(g, 0.45, 0.32, 7);
    const h = onTop(1.42 * s, -3.0); box(0.95, 0.3, 0.05, 0.1, 0, 0, M.black, { parent: h, bevel: 0.02 }); box(0.8, 0.03, 0.05, 0.1, 0.09, 0.02, M.steel, { parent: h }); box(0.8, 0.03, 0.05, 0.1, -0.05, 0.02, M.dark, { parent: h });
    // Twin rear lamps in their frame.
    const l = onTop(1.22 * s, -4.15, [s, 0, 0]);
    box(0.3, 0.55, 0.05, 0, 0, 0, M.black, { parent: l }); for (const y of [0.18, 0]) box(0.2, 0.13, 0.05, 0, y, 0.05, M.steel, { parent: l }); box(0.24, 0.1, 0.05, 0, -0.2, 0.05, M.lamp, { parent: l });
  });
  const fairing = [[-0.52, 0.5, 1.5, 0.98, 1.32], [-0.75, 0.52, 1.62, 1.04, 1.4], [-1.5, 0.5, 1.76, 1.02, 1.45], [-2.5, 0.46, 1.72, 0.98, 1.38], [-3.3, 0.42, 1.55, 0.88, 1.26], [-3.95, 0.38, 1.4, 0.7, 1.2]];
  skin(fairing.map(([z, a, y, w, yb]) => sym([[a, y], [w - 0.12, yb], [w, yb - 0.1], [w + 0.03, 1.0]], z)), M.dark, { name: 'EngineFairing', chamfer: 0.035, crease: 42 });
  skin([[-0.95, 0.34, 1.68], [-1.3, 0.36, 1.84], [-1.9, 0.38, 1.86], [-2.9, 0.36, 1.74], [-3.8, 0.3, 1.52]].map(([z, w, y]) => sym([[w - 0.08, y], [w, y - 0.07], [w + 0.02, y - 0.35]], z)), M.dark, { crease: 18 });
  box(0.6, 0.03, 0.34, 0, 1.86, -1.6, M.steel, { turn: [-0.03, 0, 0] });
  box(0.05, 0.05, 1.5, 0, 1.8, -2.75, M.black, { turn: [-0.14, 0, 0] });
  both((s) => {
    box(0.34, 0.2, 0.06, 0.74 * s, 1.44, -0.58, M.black, { turn: [-0.5, 0, -0.35 * s] }); for (const y of [0, 0.07]) box(0.28, 0.02, 0.05, 0.74 * s, 1.41 + y, -0.55 - y * 0.4, M.steel, { turn: [-0.5, 0, -0.35 * s] });
    box(0.2, 0.03, 0.2, 0.68 * s, 1.61, -1.7, M.black, { turn: [0, 0, -0.62 * s] });
    for (let i = 0; i < 5; i++) box(0.24, 0.03, 0.04, 0.68 * s, 1.58, -2.1 - i * 0.08, M.black, { turn: [0, 0, -0.62 * s] });
  });
  // Dark engine block: a ribbed drum, then the nozzle with its turning rings, lit from inside.
  skin([sym([[0.72, 1.1], [1.2, 0.76], [1.36, 0.1], [1.2, -0.82], [0.75, -1.4]], -4.68), sym([[0.62, 1.16], [1.14, 0.68], [1.26, 0], [1.1, -0.78], [0.66, -1.42]], -4.96)], M.dark, { name: 'EngineBlock', crease: 18 });
  const Zl = (profile, material, segments = 48, crease = 30) => lathe([...profile].reverse(), 0, 0, 0, material, 'z', { segments, crease });
  Zl([[1.1, -4.94], [1.24, -5.18], [1.24, -5.34], [1.2, -5.38], [1.24, -5.42], [1.22, -5.56], [1.15, -5.6], [1.08, -5.56], [1.04, -5.3]], M.dark);
  Zl([[1.1, -5.6], [1.06, -5.62], [1.02, -5.56]], M.steel);
  Zl([[1.04, -5.3], [0.94, -5.2], [0.86, -5.22]], M.glow);
  Zl([[0.86, -5.22], [0.62, -5.1], [0.6, -5.16], [0.55, -5.16], [0.53, -5.02]], M.steel);
  Zl([[0.53, -5.02], [0.4, -5.0]], M.glow);
  Zl([[0.4, -5.0], [0.4, -5.12], [0.34, -5.12], [0.26, -4.98]], M.steel, 24);
  Zl([[0.26, -4.98], [0.16, -5.06], [0, -5.1]], M.glow, 16);
  for (let i = 0; i < 48; i++) { // fine radial fins
    const a = (i / 48) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a);
    bar([c * 0.63, n * 0.63, -5.13], [c * 0.86, n * 0.86, -5.25], 0.02, 0.03, M.dark);
    if (i % 3 === 0) { bar([c * 0.4, n * 0.4, -5.03], [c * 0.54, n * 0.54, -5.05], 0.03, 0.03, M.steel); bar([c * 0.86, n * 0.86, -5.24], [c * 1.05, n * 1.05, -5.32], 0.035, 0.05, M.steel); }
    if (i % 4 === 0) box(0.13, 0.05, 0.3, c * 1.24, n * 1.24, -5.3, M.black, { turn: [0, 0, a + Math.PI / 2] });
  }
  // Three steering vanes around the nozzle: two on the flanks, one below.
  for (const [i, turn] of [[0, Math.PI * 0.367], [1, -Math.PI * 0.367], [2, 0]]) {
    const v = group('', 0, 0, 0);
    v.rotation.z = turn;
    const out = i === 2 ? 1.28 : 1.42;
    shell(rounded([[-0.62, -5.25], [0.62, -5.25], [0.6, -5.6], [0.36, -7.25], [-0.36, -7.25], [-0.6, -5.6]].map(([x, z]) => [x, z]), 0.05, 2), (x, z) => -out + 0.02 + (z + 5.25) * -0.05, (x, z) => -out - 0.24 + (-5.25 - z) * 0.09, M.dark, { parent: v, cell: 0.6, round: 0.03 });
    shell([[-0.4, -5.5], [0.4, -5.5], [0.22, -7.0], [-0.22, -7.0]], -out - 0.1, (x, z) => -out - 0.27 + (-5.25 - z) * 0.09, M.black, { parent: v, cell: 0.7, round: 0.02 });
    for (let k = 0; k < 6; k++) box(0.6 - k * 0.055, 0.03, 0.05, 0, -out - 0.27 + (0.45 + k * 0.24) * 0.09, -5.7 - k * 0.24, i === 2 ? M.steel : M.dark, { parent: v });
    box(0.2, 0.05, 0.34, 0, -out - 0.25, -5.72, M.steel, { parent: v });
    // Inner face, toward the exhaust: ribs, a bright heat plate.
    const inside = (z) => -out + 0.02 + (z + 5.25) * -0.05;
    shell([[-0.46, -5.45], [0.46, -5.45], [0.28, -7.05], [-0.28, -7.05]], (x, z) => inside(z) + 0.02, (x, z) => inside(z) - 0.03, M.steel, { parent: v, cell: 0.8, round: 0.01 });
    for (const x of [-0.2, 0, 0.2]) bar([x, inside(-5.6) + 0.03, -5.6], [x * 0.7, inside(-6.9) + 0.03, -6.9], 0.03, 0.04, M.black, { parent: v });
    // Hinge and rams on the engine block.
    cylinder(0.09, 1.15, 0, -out - 0.06, -5.2, M.steel, 'x', { parent: v, segments: 10 });
    for (const x of [-0.45, 0.45]) { box(0.16, 0.34, 0.6, x, -out + 0.02, -4.95, M.black, { parent: v }); cylinder(0.05, 0.8, x * 0.55, -out + 0.1, -5.3, M.steel, 'z', { parent: v, segments: 8 }); }
    for (let k = 0; k < 5; k++) box(0.07, 0.05, 0.16, -0.4 + k * 0.2, -out - 0.2, -5.16, M.steel, { parent: v });
  }
  box(0.9, 0.22, 0.4, 0, 1.22, -4.95, M.black, { bevel: 0.06 }); for (const x of [-0.5, 0.5]) cylinder(0.08, 0.4, x, 1.2, -5.05, M.steel, 'z', { segments: 10 });
  for (const x of [-0.25, -0.08, 0.08, 0.25]) box(0.06, 0.08, 0.34, x, 1.34, -5.0, M.steel);
  shell([[-0.95, -4.55], [0.95, -4.55], [0.72, -5.15], [-0.72, -5.15]], -1.3, -1.72, M.dark, { round: 0.05, cell: 1 });
  for (let i = 0; i < 6; i++) box(0.45, 0.03, 0.04, 0, -1.73, -4.65 - i * 0.07, M.black);

  // MARK: Tail booms, wedge-shaped, rising aft; the crossbar joins them.
  const rise = (z) => 1.42 + (-1.65 - z) * 0.1634;
  const boomRing = (z) => {
    const t = clamp((-2 - z) / 8.3), y = rise(z), x2 = 3.42 + 0.4 * t, low = 0.45 + 0.4 * clamp((-1.6 - z) / 5) - 0.12 * clamp((-7 - z) / 3);
    return [[x2 - 0.16, y - 0.74 + 0.3 * t], [x2, y - 0.4 + 0.24 * t], [x2 - 0.32, y - 0.03], [2.4 + 0.42 * t, y], [2.14 + 0.06 * t, y - low], [2.34 + 0.1 * t, y - low - 0.14]].map(([x, h]) => [x, h, z]);
  };
  both((s) => {
    const rings = [-1.3, -2.4, -3.6, -6, -8.2, -10.2].map(boomRing);
    const last = boomRing(-10.2), y = rise(-10.2);
    // The deep inner edge stops short, only the upper beam reaches the tail.
    const cut = last.map((p) => [...p]); cut[4] = [2.74, y - 0.4, -10.38]; cut[5] = [2.84, y - 0.5, -10.38]; for (const i of [0, 1, 2, 3]) cut[i][2] = -10.3;
    const end = [[3.62, y - 0.3, -11.08], [3.8, y - 0.1, -11.22], [3.5, y + 0.1, -11.25], [2.95, y + 0.06, -10.62], [2.86, y - 0.26, -10.5], [2.98, y - 0.34, -10.55]];
    solid(skin([...rings, cut, end].map((r) => flip(r, s)), M.hull, { name: `Boom${side(s)}`, chamfer: 0.035, crease: 42 }));
    // Grey band along the outer edge, thinner toward the tail.
    const band = [-1.75, -2.3, -4, -7, -9.9].map((z, i) => {
      const r = boomRing(z), h = [0.15, 0.95, 0.85, 0.7, 0.45][i], a = r[0], b = lerp(r[0], r[1], h);
      return [[a[0] - 0.05, a[1] - 0.02, z], [a[0] + 0.03, a[1] - 0.01, z], [b[0] + 0.03, b[1], z], [b[0] - 0.05, b[1], z]];
    });
    if (kind !== 'm') skin(band.map((r) => flip(r, s)), M.band, { crease: 20 });
    // Winglet and position light at the tail.
    skin([[[3.66, 2.52, -9.75], [3.66, 2.52, -10.75], [3.66, 2.46, -10.75], [3.66, 2.46, -9.75]], [[4.24, 2.72, -10.15], [4.24, 2.72, -10.72], [4.24, 2.69, -10.72], [4.24, 2.69, -10.15]]].map((r) => flip(r, s)), M.band, { crease: 15 });
    box(0.05, 0.1, 0.3, 3.77 * s, y - 0.16, -10.98, M.cyan, { turn: [0.15, 0.12 * s, 0] });
    vent(onTop(3.25 * s, -7.7), 0.42, 0.3, 6);
    for (const [z, x] of [[-4.6, 2.9], [-6.3, 3.1], [-9.1, 3.2]]) { const g = onTop(x * s, z); bolt(g, 0, 0); bolt(g, 0.12, 0.1); }
    for (const z of [-3.2, -5.2, -7.4, -9.4]) box(0.03, 0.03, 0.16, 3.0 * s, rise(z) + 0.0, z, M.steel);
    // Dark plate under the root of the boom, seen from below.
    shell(flip([[2.5, 0.2], [3.4, -0.1], [3.42, -1.3], [2.7, -1.9]], s), 0.62, (x, z) => 0.36 + clamp(-z - 0.8) * 0.1, M.dark, { round: 0.03, cell: 1 });
  });
  // Crossbar: its front corners sweep forward into the booms' inner edges.
  const lead = curve([[0, -8.28], [1.55, -8.25], [1.85, -8.08], [2.05, -7.75], [2.2, -7.2], [2.45, -6.7]]), trail = curve([[0, -9.32], [1.8, -9.38], [2.75, -9.62]]);
  const spanX = [2.45, 2.2, 2.05, 1.85, 1.55, 0.8, 0], xs = [...spanX, ...spanX.slice(0, -1).reverse().map((x) => -x)];
  const cross = xs.map((x) => {
    const a = Math.abs(x), f = lead(a), r = trail(a), t = 2.62 - Math.max(0, a - 1.7) * 0.28, k = clamp((a - 1.5) / 0.9);
    return [[x, t - 0.1 - k * 0.42, f], [x, t - 0.03 - k * 0.3, f - 0.08], [x, t, f - 0.35], [x, t, r + 0.3], [x, t - 0.12, r], [x, t - 0.2, r], [x, t - 0.42, r + 0.45], [x, t - 0.4 - k * 0.35, f - 0.2], [x, t - 0.26 - k * 0.42, f]];
  });
  solid(skin(cross, M.hull, { name: 'Crossbar', crease: 25 }));
  const strip = [1.7, 1.55, 0.8, 0, -0.8, -1.55, -1.7].map((x) => { const f = lead(Math.abs(x)); return [[x, 2.56, f - 0.02], [x, 2.52, f + 0.03], [x, 2.35, f + 0.03], [x, 2.3, f - 0.02]]; });
  skin(strip, civil || a7 ? M.light : M.dark, { crease: 20 });
  cylinder(0.05, 0.05, 0, 2.22, -8.9, M.lamp, 'y', { segments: 8 });

  // MARK: Wings: thin, drooping, their tips curled under; they swing back for landing.
  const wingY = curve([[1.8, 0.3], [3.3, 0.25], [5.2, 0.06], [7.7, -0.28], [9.4, -0.55], [10.05, -0.67]]);
  const LE = (x) => 2.57 - ((x - 3.6) * 2.81) / 7, TE = (x) => -1.1 - (x - 3.6) * 0.056;
  const spar = [...[1.9, 3.3, 5.2, 7, 8.6, 10.0].map((x) => ({ x, y: wingY(x), f: LE(x), r: TE(x) })),
    { x: 10.24, y: -0.73, f: -0.08, r: -1.46 }, { x: 10.42, y: -0.86, f: -0.1, r: -1.47 }, { x: 10.48, y: -1.05, f: -0.1, r: -1.48 }, { x: 10.42, y: -1.3, f: -0.12, r: -1.5 }, { x: 10.2, y: -1.68, f: -0.14, r: -1.52 }, { x: 10.05, y: -1.83, f: -0.15, r: -1.53 }, { x: 9.85, y: -1.89, f: -0.16, r: -1.54 }, { x: 9.2, y: -1.91, f: -0.2, r: -1.55 }, { x: 8.7, y: -1.91, f: -0.42, r: -1.55 }];
  spar.forEach((p, i) => { // outward normal of the bent wing, seen from the front
    const a = spar[Math.max(0, i - 1)], b = spar[Math.min(spar.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y);
    p.n = [-(b.y - a.y) / l, (b.x - a.x) / l];
    p.t = i < 6 ? 0.3 - i * 0.026 : i < 13 ? 0.15 : 0.08;
  });
  const PIVOT = [4.3, 0, 4.08];
  const sweep = {};
  both((s) => {
    const wing = group(`Wing_${side(s)}`, PIVOT[0] * s, PIVOT[1], PIVOT[2]);
    const w = group('', -PIVOT[0] * s, -PIVOT[1], -PIVOT[2], wing);
    sweep[s] = { wing, w };
    const at = (p, c, h) => { const z = p.f + (p.r - p.f) * c; return [(p.x + p.n[0] * h) * s, p.y + p.n[1] * h, z]; };
    const rib = (p) => [[0, 0], [0.03, 0.34], [0.12, 0.5], [0.4, 0.5], [0.8, 0.26], [1, 0.08], [1, -0.08], [0.8, -0.26], [0.4, -0.5], [0.12, -0.5], [0.03, -0.34]].map(([c, h]) => at(p, c, h * p.t));
    solid(skin(spar.map(rib), M.hull, { parent: w, name: `WingSkin${side(s)}`, crease: 24 }));
    // Dark rounded leading edge, all the way round the tip.
    const from = spar.slice(1);
    skin(from.map((p) => Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2, r = p.t * 0.42 + 0.015; return [(p.x + p.n[0] * Math.sin(a) * r) * s, p.y + p.n[1] * Math.sin(a) * r, p.f - 0.02 + Math.cos(a) * r * 1.3]; })), M.edge, { parent: w, crease: 50 });
    // Grey flap.
    const mid = [4.95, 6, 7.4, 8.6, 9.85].map((x) => { const p = { x, y: wingY(x), f: LE(x), r: TE(x), n: [0.16, 0.987] }, c = 1 - curve([[4.95, 0.7], [9.85, 0.42]])(x) / (p.f - p.r); return [[c, 0.19 * (0.3 - x * 0.012) + 0.05], [1.015, 0.03], [1.015, -0.03], [c, -0.19 * (0.3 - x * 0.012) - 0.05]].map(([q, h]) => at(p, q, h)); });
    skin(mid, M.band, { parent: w, crease: 20 });
    skin(spar.slice(10, 12).map((p) => [at(p, 0.02, 0.1), at(p, 1.0, 0.1), at(p, 1.0, 0.07), at(p, 0.02, 0.07)]), M.dark, { parent: w, crease: 20 });
    for (const x of [6.2, 7.5, 8.8]) box(0.02, 0.02, 0.5, x * s, wingY(x) + 0.075, TE(x) + 0.36, M.black, { parent: w });
    // Static wicks, track rails and tip lights.
    for (const x of [5.4, 6.6, 7.8, 9, 9.7]) { bar([x * s, wingY(x) + 0.02, TE(x) + 0.35], [x * s, wingY(x), TE(x) - 0.2], 0.025, 0.035, M.steel, { parent: w }); }
    const lamp = s > 0 ? M.navRed : M.navGreen;
    skin(spar.slice(6, 9).map((p) => [at(p, 0.96, 0.09), at(p, 1.025, 0.05), at(p, 1.025, -0.05), at(p, 0.96, -0.09)]), lamp, { parent: w });
    for (const c of [0.35, 0.7]) cylinder(0.045, 0.03, 10.4 * s, -1.42, -0.12 - 1.4 * c, M.black, 'x', { parent: w, segments: 10 });
    box(0.03, 0.05, 0.2, 10.36 * s, -1.42, -0.86, M.lamp, { parent: w });
    // Pylon.
    box(0.16, 0.5, 0.7, 7.68 * s, -0.6, 0.0, M.steel, { parent: w }); cylinder(0.16, 0.12, 7.68 * s, -0.86, 0.0, M.black, 'y', { parent: w, segments: 14 }); box(0.22, 0.1, 1.0, 7.68 * s, -0.4, 0, M.hull, { parent: w });

    // The size 4 gun: triple muzzle, sleeve, open receiver on its coils, feed block. It hangs from the
    // pylon by a pivot, so it keeps pointing forward when the wing sweeps.
    const gun = group(`Gun_${side(s)}`, (7.68 - PIVOT[0]) * s, -0.9 - PIVOT[1], -PIVOT[2], wing);
    const G = { parent: gun }, X = 0.24 * s, Y = -0.42; // axis of the barrels
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * Math.PI * 2) / 3, c = Math.cos(a) * 0.17, n = Math.sin(a) * 0.17;
      cylinder(0.055, 0.8, X + c, Y + n, 4.3, M.steel, 'z', { ...G, segments: 10 }); cylinder(0.08, 0.22, X + c, Y + n, 4.6, M.dark, 'z', { ...G, segments: 10 }); cylinder(0.04, 0.02, X + c, Y + n, 4.715, M.black, 'z', { ...G, segments: 8 });
      bar([X, Y, 4.42], [X + c, Y + n, 4.42], 0.07, 0.1, M.olive, G);
    }
    const oct = (w1, h1, c) => [[-w1 + c, -h1], [w1 - c, -h1], [w1, -h1 + c], [w1, h1 - c], [w1 - c, h1], [-w1 + c, h1], [-w1, h1 - c], [-w1, -h1 + c]].map(([x, y]) => [x + X, y + Y]);
    prism(oct(0.19, 0.22, 0.09), 1.7, 4.15, M.olive, { ...G, bevel: 0.04 });
    prism(oct(0.22, 0.25, 0.09), 2.75, 3.1, M.dark, { ...G, bevel: 0.03 }); prism(oct(0.23, 0.26, 0.09), 1.55, 1.9, M.dark, { ...G, bevel: 0.03 });
    for (let k = 0; k < 6; k++) for (const e of [1, -1]) box(0.05, 0.05, 0.18, X, Y + e * 0.235, 2.05 + k * 0.33 + (e < 0 ? 0.1 : 0), M.black, G);
    for (const e of [1, -1]) { box(0.02, 0.16, 0.42, X + e * 0.195, Y + 0.02, 2.4, M.light, G); box(0.02, 0.06, 0.2, X + e * 0.196, Y, 3.6, M.orange, G); }
    // Receiver.
    cylinder(0.13, 1.7, X, Y, 0.75, M.copper, 'z', { ...G, segments: 14 });
    for (let k = 0; k < 8; k++) cylinder(0.165, 0.08, X, Y, 0.12 + k * 0.18, k % 3 ? M.steel : M.black, 'z', { ...G, segments: 14 });
    box(0.42, 0.1, 1.75, X * 0.6, Y + 0.24, 0.75, M.olive, G); box(0.42, 0.1, 1.6, X * 0.6, Y - 0.24, 0.72, M.olive, G);
    for (const e of [1, -1]) for (let k = 0; k < 4; k++) { const z = 0.1 + k * 0.38; bar([X + e * 0.19, Y - 0.22, z], [X + e * 0.19, Y + 0.22, z + 0.34], 0.03, 0.06, M.dark, G); bar([X + e * 0.19, Y - 0.22, z + 0.36], [X + e * 0.19, Y + 0.22, z + 0.02], 0.03, 0.06, M.dark, G); }
    box(0.44, 0.62, 0.7, X * 0.3, Y - 0.02, -0.5, M.olive, { ...G, bevel: 0.07 }); box(0.36, 0.5, 0.3, X * 0.3, Y - 0.06, -0.95, M.dark, { ...G, bevel: 0.06 });
    for (let k = 0; k < 5; k++) box(0.28, 0.03, 0.05, X * 0.3, Y + 0.1 - k * 0.09, -1.11, M.black, G);
    box(0.3, 0.26, 1.1, -0.02 * s, Y - 0.42, 0.05, M.olive, { ...G, bevel: 0.05 }); box(0.34, 0.12, 0.55, -0.02 * s, Y - 0.6, -0.2, M.light, { ...G, bevel: 0.03 }); box(0.32, 0.05, 0.4, -0.02 * s, Y - 0.42, 0.35, M.orange, G);
    box(0.24, 0.3, 0.8, 0, -0.08, 0, M.dark, G); cylinder(0.15, 0.1, 0, 0.06, 0, M.steel, 'y', { ...G, segments: 14 });
    for (const y of [0.08, 0.18]) bar([X * 1.4, Y + y, -0.2], [X * 1.6, Y + y - 0.1, 1.6], 0.035, 0.035, M.black, G);
  });

  // MARK: Small upper wings, fixed, just above the main ones.
  both((s) => {
    const rib = (x, y, f, r, t) => flip([[x, y, f], [x, y + t * 0.5, f - 0.1], [x, y + t * 0.5, (f + r) / 2], [x, y + 0.015, r], [x, y - 0.015, r], [x, y - t * 0.5, (f + r) / 2], [x, y - t * 0.5, f - 0.1]], s);
    solid(skin([rib(2.9, 0.62, 0.75, -2.15, 0.2), rib(4.4, 0.5, -0.12, -2.45, 0.17), rib(6.45, 0.33, -2.45, -3.42, 0.1), rib(6.72, 0.31, -2.72, -3.5, 0.07), rib(6.78, 0.305, -2.95, -3.38, 0.04)], M.hull, { name: `AftWing${side(s)}`, crease: 24 }));
    skin([[4.05, -1.72, -2.42, 0.53], [6.35, -2.98, -3.44, 0.34], [6.74, -3.0, -3.5, 0.305]].map(([x, f, r, y]) => flip([[x, y + 0.085 - (x > 6 ? 0.03 : 0), f], [x, y + 0.03, r - 0.02], [x, y - 0.03, r - 0.02], [x, y - 0.085 + (x > 6 ? 0.03 : 0), f]], s)), M.band, { crease: 20 });
    bar([4.45 * s, 0.5, -0.14], [6.45 * s, 0.33, -2.43], 0.07, 0.09, M.dark); bar([5.5 * s, 0.42, -1.38], [6.72 * s, 0.31, -2.74], 0.1, 0.12, M.black);
    for (const x of [5.9, 6.4]) bar([x * s, 0.36, -1.9 - (x - 5.9)], [(x + 0.12) * s, 0.36, -1.62 - (x - 5.9)], 0.025, 0.025, M.black);
  });

  // MARK: Shell fittings: slotted lamps, vents, stencils.
  both((s) => {
    const g = hit([2.3 * s, 9, 4.05], [0, -1, 0], [s, 0, -0.75]);
    prism([[-0.34, -0.13], [0.34, -0.13], [0.24, 0.13], [-0.14, 0.13]].map(([x, y]) => [x, y * s]), -0.02, 0.02, M.black, { parent: g });
    for (const [y, w] of [[-0.05, 0.42], [0.05, 0.24]]) box(w, 0.05, 0.03, 0.03, y * s, 0.02, M.lamp, { parent: g });
    vent(onTop(3.62 * s, 0.35), 0.3, 0.28, 6); vent(onSide(s, 1.3, -0.45), 0.42, 0.2, 7); vent(onSide(s, 0.7, -4.0), 0.3, 0.32, 7);
    vent(onTop(3.15 * s, 2.1), 0.2, 0.16, 5);
    for (const [x, z] of [[1.6, 4.55], [2.4, 4.5], [3.0, 3.2], [3.3, 1.9], [3.9, 0.8], [3.2, 0.2], [3.9, -0.6]]) bolt(onTop(x * s, z), 0, 0, 0.035);
    if (a7) { decal(onSide(s, -0.78, 9.72), 'name', 0.72); decal(onSide(s, -1.12, 9.68), 'reg', 0.5); decal(onSide(s, rise(-9.4) - 0.22, -9.4), 'name', 0.62); }
    else { decal(onSide(s, -1.13, 9.75), 'reg', 0.66); decal(onSide(s, -0.72, 9.7), 'tri', 0.42); }
    decal(onSide(s, 1.02, 1.55), 'reg', 0.5, 0, 0, M.decal, 0.03); decal(onSide(s, rise(-6.9) - 0.32, -6.9), 'reg', 0.7);
    decal(onSide(s, -0.35, 4.75), 'danger', 0.8); decal(onSide(s, -1.98, 1.15), 'keep', 1.1); decal(onSide(s, -0.62, 8.65), 'arrow', 0.24);
  });
  if (kind === 'r') both((s) => {
    // Long aerials lying on the booms: dark well, red mount, thin rod past the tail.
    const lie = (x, z, h) => [x * s, rise(z) + h, z];
    bar(lie(2.56, -5.2, 0), lie(2.68, -6.5, 0.01), 0.24, 0.05, M.dark, { bevel: 0.01 });
    bar(lie(2.6, -6.2, 0.09), lie(2.76, -7.9, 0.1), 0.1, 0.12, M.band, { bevel: 0.02 }); for (const z of [-6.4, -7.0, -7.7]) bar(lie(2.5, z, 0.08), lie(2.84, z, 0.08), 0.12, 0.16, z === -7.0 ? M.black : M.band, { bevel: 0.02 });
    cylinder(0.05, 0.3, 2.77 * s, rise(-8) + 0.1, -8.0, M.black, 'z', { segments: 8 });
    bar(lie(2.78, -8.0, 0.1), lie(3.05, -11.9, 0.24), 0.035, 0.035, M.steel);
  });
  const hatch = (g, w, h, material = M.hull) => {
    prism(rounded([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0.05, 2), -0.02, 0.014, material, { parent: g, bevel: 0.01 });
    for (const x of [-1, 1]) for (const y of [-1, 1]) cylinder(0.012, 0.012, x * (w / 2 - 0.045), y * (h / 2 - 0.045), 0.016, M.black, 'z', { parent: g, segments: 6 });
  };
  both((s) => {
    for (const [y, z, w, h] of [[-0.75, 7.0, 0.5, 0.42], [-0.8, 8.3, 0.4, 0.26], [-0.45, 2.9, 0.62, 0.36], [-0.4, 0.9, 0.5, 0.4], [-0.35, -1.95, 0.45, 0.3], [-0.2, -2.85, 0.6, 0.42], [0.02, -3.65, 0.4, 0.26]]) hatch(onSide(s, y, z), w, h);
    for (const [x, z, w, h] of [[2.75, -5.6, 0.7, 0.3], [2.95, -7.0, 0.5, 0.28], [3.3, -9.5, 0.6, 0.26], [2.2, 4.9, 0.4, 0.3], [2.15, 5.55, 0.5, 0.22], [1.2, -8.75, 0.5, 0.5], [5.2, 0.75, 0.6, 0.4], [6.6, 0.3, 0.5, 0.36], [8.3, -0.1, 0.5, 0.3], [4.9, -1.35, 0.4, 0.26], [0.0, 9.55, 0.62, 0.42]]) if (x || s > 0) hatch(onTop(x * s, z), w, h);
    for (const [x, z, w, h] of [[2.45, 4.4, 0.5, 0.34], [2.7, 1.6, 0.6, 0.36], [2.2, 0.35, 0.45, 0.3], [5.6, 0.5, 0.6, 0.34], [2.8, -5.2, 0.6, 0.3], [2.9, -7.6, 0.6, 0.28], [0.45, -3.6, 0.4, 0.3], [0.32, 9.2, 0.34, 0.3]]) hatch(onBelly(x * s, z), w, h);
    // Small round reaction jets on the nose and the tail.
    for (const g of [onSide(s, -0.42, 9.35), onSide(s, 0.05, -4.2)]) for (const x of [-0.09, 0.09]) lathe([[0.075, 0], [0.065, 0.025], [0.05, 0.01], [0, 0.0]], x, 0, 0, M.black, 'z', { parent: g, segments: 12 });
    // Wing fences and hinge covers.
    for (const x of [5.1, 6.3, 7.5, 8.7]) { const w = sweep[s].w; box(0.07, 0.05, 0.42, x * s, wingY(x) - 0.12, TE(x) + 0.42, M.hull, { parent: w }); }
  });
  slab([[4.62, 1.3], [4.25, 1.31], [4.16, 1.58], [4.24, 1.58]], -0.02, 0.02, M.light, { bevel: 0.005 }); // antenna
  for (const x of [-0.18, 0.18]) box(0.05, 0.06, 0.3, x, 1.37, 4.6, M.black);

  // MARK: Canopy: faceted, hinged at its aft edge; the panes sit in a dark frame.
  const HINGE = [0, 1.26, 5.06];
  const canopy = group('Canopy', ...HINGE);
  const c0 = group('', -HINGE[0], -HINGE[1], -HINGE[2], canopy);
  const V3 = (p) => new THREE.Vector3(...p);
  /** A pane: dark frame between the outline and the same outline moved in by `rim`, glass inside. */
  const pane = (points, rim, depth = 0.07) => {
    const n = points.length, P = points.map(V3), normal = new THREE.Vector3(), mid = new THREE.Vector3();
    P.forEach((p, i) => { const q = P[(i + 1) % n]; normal.add(new THREE.Vector3().crossVectors(p, q)); mid.addScaledVector(p, 1 / n); });
    normal.normalize();
    if (normal.dot(mid.clone().sub(new THREE.Vector3(0, 0, 6.8))) < 0) { normal.negate(); }
    const inset = (d) => P.map((p, i) => {
      const a = P[(i + n - 1) % n].clone().sub(p).normalize(), b = P[(i + 1) % n].clone().sub(p).normalize();
      const sin = Math.max(0.3, new THREE.Vector3().crossVectors(a, b).length());
      return p.clone().add(a.add(b).multiplyScalar(d / sin));
    });
    const lift = (ps, h) => ps.map((p) => p.clone().addScaledVector(normal, h).toArray());
    const I = inset(rim), I2 = inset(rim + 0.03), loops2 = [lift(P, -depth), lift(P, 0.0), lift(I, 0.0), lift(I2, -0.025), lift(I2, -depth), lift(P, -depth)], tris = [];
    const push = (a, b, c, dir) => { const m = new THREE.Vector3().crossVectors(V3(b).sub(V3(a)), V3(c).sub(V3(a))); tris.push(m.dot(dir) < 0 ? [a, c, b] : [a, b, c]); };
    const centre = V3(I.reduce((s2, p) => s2.map((v, k) => v + p.getComponent(k) / n), [0, 0, 0]));
    for (let k = 0; k + 1 < loops2.length; k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [a, b, c, d] = [loops2[k][i], loops2[k][j], loops2[k + 1][j], loops2[k + 1][i]];
      const m = V3(a).add(V3(c)).multiplyScalar(0.5);
      const dir = k === 0 ? m.sub(centre) : k === 1 || k === 2 ? normal : k === 3 ? centre.clone().sub(m) : normal.clone().negate();
      push(a, b, c, dir); push(a, c, d, dir);
    }
    soup(tris, M.dark, null, c0, 20);
    const u = P[1].clone().sub(P[0]).normalize(), v = new THREE.Vector3().crossVectors(normal, u);
    const flat = I2.map((p) => new THREE.Vector2(p.dot(u), p.dot(v))), glass = lift(I2, -0.03), g = [];
    for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) { const [a, b, c] = t.map((i) => glass[i]); const m = new THREE.Vector3().crossVectors(V3(b).sub(V3(a)), V3(c).sub(V3(a))); g.push(m.dot(normal) < 0 ? [a, c, b] : [a, b, c]); }
    soup(g, M.glass, null, c0, 20);
  };
  const A = [0.47, 0.3, 8.85], A1 = [0.76, -0.02, 8.72], B = [0.47, 1.12, 7.1], Bs = [1.13, 0.39, 6.15], C = [0.5, 1.28, 5.08], Cs = [0.8, 0.88, 5.48];
  const W1 = lerp(Bs, Cs, 0.5), W2 = lerp(B, C, 0.62), T1 = lerp(B, C, 0.6);
  const m1 = (p) => [-p[0], p[1], p[2]];
  pane([m1(A), A, B, m1(B)], 0.07); pane([m1(B), B, T1, m1(T1)], 0.07); pane([m1(T1), T1, C, m1(C)], 0.09);
  both((s) => { pane(flip([A, A1, Bs, W1, W2, B], s), 0.085); pane(flip([W2, W1, Cs, C], s), 0.11); });
  both((s) => {
    for (let i = 0; i < 9; i++) { const p = lerp(A, B, (i + 0.5) / 9); box(0.03, 0.03, 0.03, (p[0] - 0.035) * s, p[1] + 0.01, p[2], M.black, { parent: c0 }); }
    box(0.14, 0.09, 0.18, 0.36 * s, 1.28, 5.05, M.dark, { parent: c0 });
    // Handles and lamps inside the arch.
    bar([0.2 * s, 1.07, 6.99], [0.36 * s, 1.07, 6.99], 0.02, 0.02, M.steel, { parent: c0 }); box(0.05, 0.02, 0.03, 0.12 * s, 1.03, 7.0, M.lamp, { parent: c0 });
    box(0.2, 0.09, 0.05, 0.13 * s, 1.09, 6.95, M.black, { parent: c0 });
  });

  // MARK: Cockpit, laid out as in the public interior views: ejection seat with its pale frame, stick on a
  // central column, throttle on the port console, two wide screens below the coaming, pedals.
  const In = {};
  box(1.9, 0.06, 3.9, 0, -0.92, 6.9, M.dark, In); // floor
  prism([[-1.02, -0.9], [1.02, -0.9], [1.02, 0.4], [0.72, 0.84], [0.44, 1.16], [-0.44, 1.16], [-0.72, 0.84], [-1.02, 0.4]], 5.02, 5.1, M.black, In); // rear wall
  both((s) => {
    box(0.5, 0.42, 0.07, 0.62 * s, 0.32, 5.13, M.console, { ...In, bevel: 0.03 }); box(0.42, 0.3, 0.07, 0.5 * s, 0.82, 5.13, M.console, { ...In, bevel: 0.03 }); box(0.18, 0.3, 0.12, 0.6 * s, 0.36, 5.18, M.black, { ...In, bevel: 0.04 });
    box(0.02, 0.24, 0.03, 0.4 * s, 0.4, 5.18, M.cyan); for (const y of [-0.05, 0.0]) cylinder(0.03, 0.5, 0.62 * s, y, 5.16, M.black, 'x', { segments: 8 });
    // Jamb behind the canopy line, so that nothing shows hollow once it is open.
    skin([flip([[0.5, 1.2, 5.12], [0.8, 0.8, 5.5], [1.12, 0.34, 6.12]].flatMap((p) => [p]), s).concat(flip([[1.05, 0.3, 5.05], [0.75, 0.75, 5.05], [0.45, 1.15, 5.05]], s)), flip([[0.44, 1.15, 5.12], [0.72, 0.75, 5.45], [1.02, 0.3, 6.05]], s).concat(flip([[1.0, 0.28, 5.05], [0.7, 0.7, 5.05], [0.4, 1.1, 5.05]], s))], M.black, { crease: 20 });
    // Side consoles, stepped, with an angled panel against the wall.
    slab([[5.15, -0.9], [5.15, -0.12], [6.9, -0.18], [7.25, -0.3], [7.25, -0.9]], 0.44 * s, 0.98 * s, M.console, { bevel: 0.03 });
    const top = place([0.62 * s, -0.135, 6.2], [0, 1, 0.034], [1, 0, 0]); decal(top, s > 0 ? 'keys' : 'keysB', 0.34, 0, 0, M.decal, 0.006); decal(top, s > 0 ? 'keysB' : 'keys', 0.34, 0.3, 0, M.decal, 0.006);
    const wall = place([0.9 * s, 0.05, 6.3], [-s, 0.75, 0], [0, 0, s]); // tilted side panel
    box(1.7, 0.42, 0.08, 0, 0, 0, M.console, { parent: wall, bevel: 0.03 }); box(0.42, 0.28, 0.03, 0.1, 0, 0.05, M.black, { parent: wall }); decal(wall, s > 0 ? 'mfdA' : 'mfdB', 0.34, 0, 0.1, M.screen, 0.068);
    for (let i = 0; i < 6; i++) box(0.035, 0.2, 0.03, -0.62 + i * 0.05, 0, 0.045, M.black, { parent: wall });
    for (let i = 0; i < 4; i++) box(0.05, 0.05, 0.03, 0.42 + i * 0.08, 0.08, 0.05, i === 1 ? M.orange : M.frame, { parent: wall }); for (let i = 0; i < 3; i++) cylinder(0.03, 0.05, 0.45 + i * 0.1, -0.08, 0.05, M.black, 'z', { parent: wall, segments: 10 });
    for (const [x, z] of [[0.52, 5.75], [0.62, 5.75], [0.72, 5.75]]) box(0.05, 0.05, 0.08, x * s, -0.1, z, M.orange);
    for (const [x, z] of [[0.52, 6.75], [0.64, 6.75]]) { cylinder(0.035, 0.06, x * s, -0.14, z, M.black, 'y', { segments: 10 }); }
    // Rail along the sill.
    bar([1.0 * s, 0.34, 6.1], [0.66 * s, -0.06, 8.6], 0.05, 0.05, M.console); bar([0.96 * s, 0.3, 6.1], [0.62 * s, -0.1, 8.6], 0.025, 0.025, M.steel);
    // Wide screen on its arm, turned toward the pilot.
    const scr = place([0.36 * s, 0.02, 7.42], [-0.42 * s, 0.32, -1], [-1, 0, 0]);
    box(0.62, 0.42, 0.1, 0, 0, -0.06, M.console, { parent: scr, bevel: 0.03 }); box(0.56, 0.36, 0.03, 0, 0.0, 0, M.black, { parent: scr }); decal(scr, s > 0 ? 'mfdB' : 'mfdA', 0.48, 0, 0, M.screen, 0.02);
    for (let i = 0; i < 7; i++) box(0.05, 0.025, 0.03, -0.2 + i * 0.066, -0.19, 0.01, i % 3 ? M.frame : M.cyan, { parent: scr });
    bar([0.4 * s, -0.1, 7.55], [0.5 * s, -0.8, 7.7], 0.14, 0.12, M.console);
    // Pedals.
    box(0.2, 0.32, 0.04, 0.22 * s, -0.68, 7.35, M.frame, { turn: [0.6, 0, 0] }); for (let i = 0; i < 5; i++) box(0.17, 0.02, 0.05, 0.22 * s, -0.78 + i * 0.05, 7.32 + i * 0.033 - 0.02, M.black, { turn: [0.6, 0, 0] });
    bar([0.22 * s, -0.72, 7.4], [0.22 * s, -0.85, 7.75], 0.06, 0.06, M.steel);
  });
  both((s) => {
    const wall = [8.8, 8.0, 7.1, 6.15, 5.05].map((z) => { const x = sillX(z), y = sill(z); return flip([[x - 0.07, y - 0.012, z], [x - 0.15, y - 0.08, z], [x - 0.2, -0.94, z], [x - 0.1, -0.94, z]], s); });
    skin(wall, M.console, { crease: 20 });
    // Hood panels: louvres, access plates, screws.
    const flank = place([0.625 * s, 0.05, 8.1], [s, 0.42, 0.1], [0, 0, -s]);
    box(0.7, 0.2, 0.02, 0, 0, 0.0, M.dark, { parent: flank }); for (let i = 0; i < 8; i++) box(0.03, 0.15, 0.03, -0.28 + i * 0.05, 0, 0.012, M.black, { parent: flank });
    for (const [x, y] of [[0.12, 0.07], [0.32, 0.07], [0.12, -0.07], [0.32, -0.07]]) bolt(flank, x, y, 0.012, M.steel);
    const roof = place([0.4 * s, 0.235, 8.15], [0.22 * s, 1, 0.18], [1, 0, 0]);
    box(0.26, 0.5, 0.02, 0, 0, 0.0, M.dark, { parent: roof }); for (const x of [-0.1, 0.1]) for (const y of [-0.21, 0, 0.21]) bolt(roof, x, y, 0.012, M.steel);
    bar([0.12 * s, 0.33, 7.5], [0.6 * s, 0.2, 7.5], 0.03, 0.06, M.black);
  });
  box(0.3, 0.02, 0.42, 0, 0.27, 8.42, M.dark, { turn: [0.16, 0, 0] }); for (const x of [-0.12, 0.12]) for (const z of [8.26, 8.58]) cylinder(0.012, 0.03, x, 0.285 - (z - 8.42) * 0.17, z, M.steel, 'y', { segments: 6 });
  // Coaming: grey hood over the instruments, down to the windscreen.
  skin([sym([[0.2, 0.3], [0.62, 0.2], [0.7, -0.1], [0.5, -0.3]], 7.52), sym([[0.2, 0.36], [0.6, 0.22], [0.68, -0.1], [0.5, -0.4]], 7.75), sym([[0.24, 0.2], [0.6, 0.02], [0.62, -0.2], [0.5, -0.5]], 8.72)], M.console, { name: 'Coaming', chamfer: 0.035, crease: 42 });
  box(0.32, 0.14, 0.4, 0, 0.36, 7.85, M.dark, { bevel: 0.04, turn: [0.12, 0, 0] });
  { const hud = place([0, 0.52, 7.7], [0, 0.3, -1], [-1, 0, 0]); box(0.34, 0.2, 0.012, 0, 0, 0, M.glass, { parent: hud }); for (const e of [-1, 1]) box(0.015, 0.22, 0.02, e * 0.175, 0, 0, M.black, { parent: hud }); }
  both((s) => { for (let i = 0; i < 6; i++) box(0.02, 0.1, 0.05, 0.6 * s, 0.04, 7.95 + i * 0.08, M.black, { turn: [0, 0, 0.4 * s] }); });
  // Central column and stick.
  slab([[7.5, -0.9], [7.5, -0.35], [6.95, -0.22], [6.78, -0.24], [6.78, -0.36], [7.1, -0.55], [7.2, -0.9]], -0.1, 0.1, M.console, { bevel: 0.03 });
  lathe([[0.075, 0], [0.06, 0.03], [0.065, 0.05], [0.05, 0.08], [0.055, 0.1], [0.035, 0.13]], 0, -0.23, 6.87, M.black, 'y', { segments: 12 });
  cylinder(0.028, 0.2, 0, -0.02, 6.86, M.black, 'y', { segments: 10 }); box(0.065, 0.17, 0.08, 0, 0.08, 6.85, M.seat, { bevel: 0.02, turn: [-0.15, 0, 0] }); box(0.09, 0.07, 0.07, 0, 0.18, 6.85, M.frame, { turn: [-0.3, 0, 0] });
  for (const x of [-0.025, 0.025]) box(0.02, 0.025, 0.02, x, 0.21, 6.825, M.orange); box(0.02, 0.05, 0.03, 0, 0.1, 6.905, M.orange);
  // Throttle on the port side.
  box(0.16, 0.06, 0.4, 0.56, -0.12, 6.45, M.black); bar([0.56, -0.1, 6.5], [0.56, 0.1, 6.55], 0.035, 0.05, M.steel); box(0.1, 0.1, 0.15, 0.56, 0.12, 6.56, M.seat, { bevel: 0.03 }); box(0.03, 0.03, 0.03, 0.52, 0.18, 6.55, M.orange);
  // Seat.
  const seat = group('', 0, -0.42, 5.98);
  const S = { parent: seat };
  box(0.5, 0.18, 0.62, 0, -0.1, 0.12, M.frame, { ...S, bevel: 0.05 }); box(0.44, 0.13, 0.6, 0, 0.04, 0.12, M.seat, { ...S, bevel: 0.05, turn: [-0.1, 0, 0] }); box(0.36, 0.05, 0.22, 0, 0.115, 0.27, M.seat, { ...S, turn: [-0.1, 0, 0] });
  const back = group('', 0, 0.06, -0.2, seat);
  back.rotation.x = -0.22;
  const K2 = { parent: back };
  slab([[0.0, 0.0], [0.09, 0.05], [0.1, 0.28], [0.05, 0.62], [0.06, 0.78], [-0.02, 0.78], [-0.04, 0.0]], -0.22, 0.22, M.seat, { ...K2, bevel: 0.035 });
  slab([[0.05, 0.84], [0.12, 0.9], [0.12, 1.08], [0.05, 1.16], [-0.04, 1.14], [-0.04, 0.84]], -0.16, 0.16, M.seat, { ...K2, bevel: 0.035 });
  for (const y of [0.18, 0.34, 0.5]) box(0.34, 0.015, 0.03, 0, y, 0.085, M.black, K2);
  for (const x of [-0.12, 0.12]) { box(0.05, 0.62, 0.02, x, 0.42, 0.1, M.console, { ...K2, turn: [-0.06, 0, 0] }); box(0.07, 0.05, 0.03, x, 0.36, 0.11, M.steel, K2); }
  both((s) => {
    slab([[-0.14, -0.1], [0.05, -0.1], [0.1, 0.3], [0.02, 0.8], [0.06, 1.0], [-0.02, 1.2], [-0.16, 1.2], [-0.2, 0.6]], 0.225 * s, 0.275 * s, M.frame, { ...K2, bevel: 0.015 });
    box(0.07, 0.2, 0.14, 0.19 * s, 1.0, 0.07, M.seat, { ...K2, bevel: 0.03, turn: [0, 0.35 * s, 0] }); cylinder(0.045, 0.7, 0.32 * s, 0.4, -0.1, M.steel, 'y', { ...K2, segments: 10 }); cylinder(0.055, 0.1, 0.32 * s, 0.6, -0.1, M.black, 'y', { ...K2, segments: 10 });
    slab([[-0.25, -0.02], [0.42, -0.06], [0.46, 0.06], [0.2, 0.14], [-0.25, 0.2]], 0.24 * s, 0.29 * s, M.frame, { ...S, bevel: 0.015 });
    box(0.03, 0.05, 0.06, 0.1 * s, 0.13, 0.42, M.orange, S);
  });
  box(0.2, 0.3, 0.12, 0, 1.0, -0.12, M.console, K2); box(0.1, 0.05, 0.08, 0, 0.16, 0.22, M.steel, S); box(0.4, 0.8, 0.14, 0, 0.45, -0.13, M.black, { ...K2, bevel: 0.04 });

  // MARK: Landing gear, built down as when landed, then stored forward (−90° about its own X).
  const GROUND = -3.08;
  const leg = (name, top, foot, store, build) => {
    // Axes when deployed: −Y down the leg, Z where the leg lies once stored.
    const d = V3(foot).sub(V3(top)), length = d.length(), y = d.clone().normalize().negate(), z = V3(store).addScaledVector(y, -V3(store).dot(y)).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
    const g = group(name, ...top);
    g.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
    const level = group('', 0, -length, 0, g); // the foot stays flat on the ground
    level.quaternion.copy(q).invert();
    build(g, length, level);
  };
  const shoe = (f, w, l, off) => {
    box(w, 0.09, l, 0, 0.045, off, M.black, { parent: f, bevel: 0.03 }); box(w * 0.7, 0.1, l * 0.66, 0, 0.13, off, M.steel, { parent: f, bevel: 0.03 });
    for (const e of [-1, 1]) { box(w * 0.9, 0.07, 0.1, 0, 0.1, off + e * l * 0.42, M.dark, { parent: f }); box(0.05, 0.1, l * 0.9, e * w * 0.4, 0.1, off, M.dark, { parent: f }); }
    cylinder(0.1, w * 0.8, 0, 0.22, 0, M.dark, 'x', { parent: f, segments: 12 });
  };
  leg('Gear_F', [0, -1.2, 7.0], [0, GROUND, 7.0], [0, 0, 1], (g, L, f) => {
    const P = { parent: g };
    cylinder(0.14, 0.34, 0, 0, 0, M.dark, 'x', { ...P, segments: 14 }); box(0.26, 0.75, 0.24, 0, -0.42, 0, M.frame, { ...P, bevel: 0.05 }); cylinder(0.08, 1.0, 0, -L + 0.7, 0, M.steel, 'y', { ...P, segments: 14 });
    lathe([[0.13, 0], [0.15, 0.05], [0.13, 0.12], [0.1, 0.14]], 0, -0.9, 0, M.black, 'y', { ...P, segments: 14 });
    for (const x of [-0.12, 0.12]) bar([x, -0.25, 0.13], [x * 0.8, -1.35, 0.08], 0.05, 0.06, M.light, P);
    bar([0, -0.95, -0.12], [0, -1.35, -0.16], 0.08, 0.06, M.frame, P); bar([0, -1.35, -0.16], [0, -L + 0.28, -0.02], 0.08, 0.06, M.frame, P);
    cylinder(0.09, 0.1, 0, -0.72, 0.15, M.black, 'z', { ...P, segments: 14 }); cylinder(0.07, 0.02, 0, -0.72, 0.205, M.lamp, 'z', { ...P, segments: 12 });
    cylinder(0.02, 1.2, 0.09, -0.85, -0.1, M.black, 'y', { ...P, segments: 6 });
    shoe(f, 0.44, 0.68, 0);
  });
  both((s) => leg(`Gear_${side(s)}`, [2.35 * s, -0.72, 0.05], [3.1 * s, GROUND, 0.05], [-0.12 * s, 0.0, 1], (g, L, f) => {
    const P = { parent: g };
    cylinder(0.17, 0.5, 0, 0, 0, M.dark, 'x', { ...P, segments: 14 }); box(0.32, 1.15, 0.28, 0, -0.62, 0, M.frame, { ...P, bevel: 0.06 }); box(0.2, 0.7, 0.05, 0, -0.7, 0.15, M.dark, P);
    cylinder(0.105, 1.3, 0, -L + 0.85, 0, M.steel, 'y', { ...P, segments: 14 });
    lathe([[0.16, 0], [0.18, 0.06], [0.16, 0.15], [0.12, 0.17]], 0, -1.32, 0, M.black, 'y', { ...P, segments: 14 });
    for (const x of [-0.15, 0.15]) { bar([x, -0.3, -0.12], [x * 0.9, -1.75, -0.1], 0.05, 0.08, M.frame, P); cylinder(0.022, 1.7, x * 0.8, -1.1, 0.12, M.black, 'y', { ...P, segments: 6 }); }
    bar([0, -1.35, 0.14], [0, -1.8, 0.24], 0.1, 0.07, M.light, P); bar([0, -1.8, 0.24], [0, -L + 0.3, 0.04], 0.1, 0.07, M.light, P); cylinder(0.05, 0.18, 0, -1.8, 0.24, M.steel, 'x', { ...P, segments: 10 });
    box(0.52, 1.8, 0.05, 0, -1.02, -0.46, M.hull, { ...P, bevel: 0.015 }); for (const y of [-0.5, -1.5]) box(0.08, 0.08, 0.36, 0, y, -0.28, M.steel, P); // the door it carries
    shoe(f, 0.56, 0.86, 0.1);
  }));

  // MARK: - Finish
  root.updateMatrixWorld(true);
  for (const d of marks) d.inverse = d.m.matrixWorld.clone().invert();
  const P3 = new THREE.Vector3();
  const boxMap = (p, n) => {
    const [x, y, z] = n.map(Math.abs);
    return (y > x && y > z ? [p[0], p[2]] : x > z ? [p[2], p[1]] : [p[0], p[1]]).map((v) => v / 4.4 + 0.33);
  };
  const moving = ['Canopy', 'Gear_F'];
  if (a7 || kind === 'm') moving.push('Turret');
  if (civil) moving.push('Cargo_R', 'Cargo_L');
  for (const s of ['R', 'L']) moving.push(`Gear_${s}`, `GearDoor_${s}`, `Wing_${s}`, `Gun_${s}`);
  return bake(THREE, root, {
    moving,
    keep: (x, y, z) => (Math.abs(x) < 1.1 && y > -1 && z > 4.9 && z < 8.9) || (!red && Math.hypot(x, z - RING) < 1.7) || (Math.abs(x) < 0.8 && y < -1.2 && z > 5 && z < 8.4),
    noShadow: ['Glass', 'Lamp', 'Strip', 'NavRed', 'NavGreen', 'Decal', 'Screen', 'EngineGlow'],
    uv: (material, p, n) => {
      if (material === M.decal || material === M.screen) {
        let best = null, miss = 1e9;
        for (const d of marks) {
          if (d.material !== material) continue;
          P3.set(...p).applyMatrix4(d.inverse);
          const e = Math.abs(P3.z) * 4 + Math.max(0, Math.abs(P3.x) - d.w / 2) + Math.max(0, Math.abs(P3.y) - d.h / 2);
          if (e < miss) { miss = e; best = [(d.rect[0] + clamp(P3.x / d.w + 0.5) * d.rect[2]) / 512, 1 - (d.rect[1] + clamp(0.5 - P3.y / d.h) * d.rect[3]) / 512]; }
        }
        return best;
      }
      if (material.name !== 'Hull') return boxMap(p, n);
      const up = n[1] / (Math.hypot(...n) || 1);
      return up > (p[2] > 3.4 && p[2] < 6.2 && p[1] > 0.45 ? 0.1 : 0.42) ? sheetAbove(p[0], p[2]) : up < -0.55 ? sheetBelow(p[0], p[2]) : sheetSide(p[1], p[2]);
    },
  });
}
