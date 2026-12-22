// What the Star Map is looking at: the folder open (a system, a planet…) and the place picked. The
// map, its search field and the favorites all go through it.

import { useEffect, useState } from 'preact/hooks';

const KEY = 'staros.navPath';

function stored() {
  try { return localStorage.getItem(KEY) || null; } catch { return null; }
}

let state = { path: stored(), selected: null };
const listeners = new Set();

function set(next) {
  if (next.path === state.path && next.selected === state.selected) return;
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
  open: (path) => set({ path: path ?? null, selected: null }),
  /** Picks a place, in the folder it is in. */
  select(node) {
    if (!node) set({ ...state, selected: null });
    else set({ path: node.parent ?? null, selected: node.id });
  },
};

export function useFocus() {
  const [value, setValue] = useState(state);
  useEffect(() => focus.subscribe(setValue), []);
  return value;
}
