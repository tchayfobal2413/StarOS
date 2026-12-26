// The place the player just plotted a route to from StarOS, waiting for « Dire que tu vas à … ? » (whereabouts.js).
// Kept apart: the route tools set it, and whereabouts.js needs them.

import { useEffect, useState } from './vendor/preact-hooks.js';

const KEY = 'staros.offerPlace';
const listeners = new Set();
let value = null; // { to: node id, at } or { cancelled: when }
const put = (next) => { value = next; listeners.forEach((fn) => fn(next)); };

export const offer = {
  picked: (node) => put({ to: node.id, at: Date.now() }),
  cancelled: () => put({ cancelled: Date.now() }),
  clear: () => { if (value) put(null); },
  /** On this device: whether to ask at all. */
  enabled: () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } },
  enable: (on) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private browsing */ } },
};

export function useOffer() {
  const [now, set] = useState(value);
  useEffect(() => { listeners.add(set); set(value); return () => listeners.delete(set); }, []);
  return now;
}
