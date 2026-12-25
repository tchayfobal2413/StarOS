// Helmet and torch as shown on the 3D soldier. Star Citizen's telemetry doesn't tell what the player
// wears: this follows the taps made in StarOS once the game accepted them, and can be put right by hand.
// Display only: nothing here sends anything to the game.

import { useEffect, useState } from './vendor/preact-hooks.js';

const KEY = 'staros.characterGear';

function load() {
  try {
    return { helmet: true, light: false, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { helmet: true, light: false };
  }
}

let shown = load();
const listeners = new Set();

export const gear = () => shown;

/** Changes what is shown: {helmet} or {light}. */
export function showGear(change) {
  shown = { ...shown, ...change };
  localStorage.setItem(KEY, JSON.stringify(shown));
  for (const f of listeners) f(shown, null);
}

/** The game accepted a character control (id of CHARACTER_CONTROLS): show it. */
export function gearUsed(id) {
  if (id === 'helmet') showGear({ helmet: !shown.helmet });
  else if (id === 'flashlight') showGear({ light: !shown.light });
  else if (id === 'visor' || id === 'mobiglas') for (const f of listeners) f(shown, id);
}

/** Calls f(gear, gesture) on each change; returns the way to stop. */
export function onGear(f) {
  listeners.add(f);
  return () => listeners.delete(f);
}

export function useGear() {
  const [value, set] = useState(shown);
  useEffect(() => { set(shown); return onGear((g) => set(g)); }, []);
  return value;
}
