// French display formatting for flight values.

export const SPEED_OF_LIGHT = 299_792_458;

const formatters = new Map();
function number(value, digits = 0) {
  if (!formatters.has(digits)) {
    formatters.set(digits, new Intl.NumberFormat('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits }));
  }
  return formatters.get(digits).format(value);
}

/** m/s below 10 km/s, km/s up to 1 % of c, then a fraction of c (quantum travel). */
export function speed(ms) {
  const v = Math.abs(ms ?? 0);
  if (v >= SPEED_OF_LIGHT / 100) return `${number(v / SPEED_OF_LIGHT, 2)} c`;
  if (v >= 10_000) return `${number(v / 1000, 1)} km/s`;
  return `${number(v)} m/s`;
}

/** m, km, Mm (thousands of km) or Gm (millions of km). */
export function distance(m) {
  const d = Math.abs(m ?? 0);
  if (d >= 1e9) return `${number(d / 1e9, 2)} Gm`;
  if (d >= 1e6) return `${number(d / 1e6, 1)} Mm`;
  if (d >= 10_000) return `${number(d / 1000, 1)} km`;
  return `${number(d)} m`;
}

/** "1:05:09", "4:07" or "0:42". */
export function duration(seconds) {
  const total = Math.max(0, Math.round(seconds ?? 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** "312° NO". */
export function heading(degrees) {
  const d = (((degrees ?? 0) % 360) + 360) % 360;
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return `${Math.round(d) % 360}° ${points[Math.round(d / 45) % 8]}`;
}

export function verticalSpeed(ms) {
  const r = Math.round(ms ?? 0);
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${number(Math.abs(r))} m/s`;
}

export const gForce = (g) => `${number(g ?? 0, 1)} G`;
export const temperature = (c) => `${number(c ?? 0, 1)} °C`;
export const uec = (amount) => `${number(amount ?? 0)} aUEC`;
export const percent = (ratio) => (ratio == null ? '—' : `${Math.round(ratio * 100)} %`);
export const decimal = (value, digits) => number(value ?? 0, digits);

/** Green (full) → yellow → red (empty), as an rgb() string. */
export function healthColor(value) {
  const v = Math.min(1, Math.max(0, value ?? 0));
  const [r, g, b] = v > 0.5 ? [(1 - v) * 2 * 0.9, 0.8, 0.3 * v] : [0.9, v * 2 * 0.8, 0.05];
  return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
}

/**
 * Readable weapon name from the game's internal one: KLWE_LaserRepeater_S3 → "Laser Repeater S3".
 * Names that already read well are kept.
 */
export function weaponName(raw) {
  if (!raw || !raw.includes('_')) return raw;
  const parts = raw.split('_').filter(Boolean);
  if (parts.length > 1 && /^[A-Z0-9]{3,5}$/.test(parts[0])) parts.shift(); // manufacturer code
  return parts.map((p) => p.replace(/([a-z])([A-Z])/g, '$1 $2')).join(' ');
}
