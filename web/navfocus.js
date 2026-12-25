// What the Star Map is looking at: the folder open (a system, a planet…) and the place picked. The
// map, its search field and the favorites all go through it.

import { useEffect, useState } from './vendor/preact-hooks.js';

const KEY = 'staros.navPath';

function stored() {
  try { return localStorage.getItem(KEY) || null; } catch { return null; }
}

/** `trip`: the map frames the trip (trip.js) rather than the level; any other move ends that. */
let state = { path: stored(), selected: null, trip: false };

const BODIES = new Set(['system', 'planet', 'moon']);
const listeners = new Set();

function set(next) {
  if (next.path === state.path && next.selected === state.selected && next.trip === state.trip) return;
  state = next;
  try {
    if (state.path) localStorage.setItem(KEY, state.path);
    else localStorage.removeItem(KEY);
  } catch { /* private browsing */ }
  listeners.forEach((fn) => fn(state));
}

export const focus = {
  get: () => state,
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** Opens a folder (null: the whole universe). */
  open: (path) => set({ path: path ?? null, selected: null, trip: false }),
  /** Picks a place, in the folder it is in. */
  select(node) {
    if (!node) set({ ...state, selected: null });
    else set({ path: node.parent ?? null, selected: node.id, trip: false });
  },
  /** Centers the map on a place: enters a world, points at anything else. */
  show: (node) => (BODIES.has(node.kind) ? focus.open(node.id) : focus.select(node)),
  /** Shows the trip, in the level that holds both its ends. */
  trip: (view) => set({ path: view ?? null, selected: null, trip: true }),
};

export function useFocus() {
  const [value, setValue] = useState(state);
  useEffect(() => focus.subscribe(setValue), []);
  return value;
}
