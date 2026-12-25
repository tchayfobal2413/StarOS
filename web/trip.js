// The trip shown on the Star Map: a route just plotted from the app, or the quantum travel the game
// reports. The game gives no coordinates, only names, and the distance left while traveling: how far
// along the ship is comes from that distance. Runs whatever the page, so the map is always up to date.

import { useEffect, useState } from './vendor/preact-hooks.js';

import { focus } from './navfocus.js';
import { viewFor } from './starmap.js';

const BODIES = new Set(['system', 'planet', 'moon']);
/** Turning past a marker names it for an instant: wait before following it, or before giving up on one. */
const SETTLE_MS = 700;
const GIVE_UP_MS = 1500;

const AUTO_KEY = 'staros.autoNav';
/** Whether this device opens the Carte page by itself when a jump starts. */
export const autoNav = {
  get: () => { try { return localStorage.getItem(AUTO_KEY) === '1'; } catch { return false; } },
  set: (on) => { try { localStorage.setItem(AUTO_KEY, on ? '1' : '0'); } catch { /* private browsing */ } },
};

/** The levels of the map a node is part of, from the closest one: Lorville → Hurston, Stanton, the universe. */
function levels(catalog, id) {
  return [...catalog.path(id).filter((n) => BODIES.has(n.kind)).map((n) => n.id).reverse(), null];
}

/**
 * The level of the map that shows both ends of a trip, and its ends. `from` is null when the game only
 * says "around here" (in orbit of the world shown, or somewhere in the system). Null: no trip to draw.
 */
export function tripBetween(catalog, from, to) {
  const target = catalog?.byId.get(to), start = from ? catalog?.byId.get(from) : null;
  if (!target || target.kind === 'system' || from === to) return null;
  const goal = BODIES.has(target.kind) ? target.parent ?? null : viewFor(catalog, to);
  if (!start) return { from: null, to, view: goal };
  const around = levels(catalog, BODIES.has(start.kind) ? from : viewFor(catalog, from));
  if (around.includes(to)) return null; // already at this world
  const view = levels(catalog, goal).find((id) => around.includes(id));
  return { from: from === view ? null : from, to, view };
}

/** Follows the trips. No timer and no display in here: feed() gets what the game says, and the time. */
export class TripTracker {
  constructor() {
    this.trip = null; // { from, to, view, phase: 'planned' | 'aligning' | 'traveling', progress }
    this.goal = null; // place of the route plotted from the app
    this.here = null; // last place known, kept while traveling
    this.jump = null;
    this.seen = null; // destination being aligned to, not followed yet
  }

  /** A route was plotted to this place: its trip, or null when there is nothing to draw. */
  plan(catalog, to) {
    if (this.jump) return null;
    this.goal = to;
    this.trip = this.planned(catalog);
    return this.trip;
  }

  forget() {
    this.goal = null;
    if (!this.jump) this.trip = null;
  }

  planned(catalog) {
    this.origin = this.here;
    const trip = this.goal ? tripBetween(catalog, this.here, this.goal) : null;
    return trip && { ...trip, phase: 'planned', progress: 0 };
  }

  /** `here`: id of the place the game names. Gives what just happened: 'start', 'arrive' or null. */
  feed({ catalog, quantum, here, now }) {
    if (!catalog) return null;
    const state = quantum?.state, traveling = state === 'traveling';
    if (here && !traveling) this.here = here;
    const name = traveling || state === 'aligning' ? quantum.destination : null;
    if (name !== this.name || catalog !== this.map) {
      this.name = name;
      this.map = catalog;
      const system = catalog.path(this.here ?? here ?? '')[0]?.id;
      this.target = name ? catalog.target(quantum, system).node : null;
    }
    const to = this.target?.id ?? null;
    this.pending = false;

    if (to && to !== this.jump?.to) {
      if (this.seen?.to !== to) this.seen = { to, since: now };
      if (traveling || now - this.seen.since >= SETTLE_MS) return this.start(catalog, to, traveling, quantum);
      this.pending = true;
    } else this.seen = null;

    const jump = this.jump;
    if (!jump) {
      // The place planned is reached some other way, or the start has changed.
      if (this.goal && this.origin !== this.here) {
        this.trip = this.planned(catalog);
        if (!this.trip) this.goal = null;
      }
      return null;
    }
    if (traveling) {
      jump.lost = null;
      this.advance(quantum);
      return null;
    }
    if (jump.traveling) return this.end(catalog);
    if (state === 'aligning' && to === jump.to) jump.lost = null;
    else {
      jump.lost ??= now;
      if (now - jump.lost >= GIVE_UP_MS) this.stop(catalog);
      else this.pending = true;
    }
    return null;
  }

  start(catalog, to, traveling, quantum) {
    this.seen = null;
    this.jump = { to, traveling: false, total: 0, lost: null };
    const trip = tripBetween(catalog, this.here, to);
    this.trip = trip && { ...trip, phase: 'aligning', progress: 0 };
    if (traveling) this.advance(quantum);
    return 'start';
  }

  advance({ remainingDistance: left, etaSeconds: eta }) {
    const jump = this.jump;
    jump.traveling = true;
    let progress = this.trip?.progress ?? 0;
    if (left != null) {
      jump.total = Math.max(jump.total, left);
      jump.close = left <= jump.total * 0.05 || (eta != null && eta < 2);
      progress = jump.total > 0 ? 1 - left / jump.total : 0;
    }
    if (this.trip) this.trip = { ...this.trip, phase: 'traveling', progress };
  }

  end(catalog) {
    const { to, close } = this.jump;
    if (!close) { // dropped out on the way
      this.stop(catalog);
      return null;
    }
    this.arrived = to;
    this.here = to;
    if (this.goal === to) this.goal = null;
    this.stop(catalog);
    return 'arrive';
  }

  stop(catalog) {
    this.jump = null;
    this.trip = this.planned(catalog);
  }
}

// MARK: - In the app

const tracker = new TripTracker();
const listeners = new Set();
let latest = null; // the catalog
let shown = null;

function changed() {
  if (shown === tracker.trip) return;
  shown = tracker.trip;
  listeners.forEach((fn) => fn(shown));
}

/** Shows the whole trip, or the place itself when there is no trip to draw. */
function present(to) {
  if (tracker.trip?.to === to) focus.trip(tracker.trip.view);
  else focus.show(latest.byId.get(to));
}

/** A route is being plotted to `node`; `sent` tells whether the bridge took it. */
export async function plotted(node, sent) {
  if (!latest || !node) return;
  tracker.plan(latest, node.id);
  changed();
  present(node.id);
  const reply = await sent;
  if (reply?.outcome === 'ok' || tracker.goal !== node.id) return;
  const watching = focus.get().trip;
  tracker.forget();
  changed();
  if (watching) focus.show(node);
}

export const forgetTrip = () => { tracker.forget(); changed(); };

/** Keeps the trip in step with the game; `onStart`: a jump begins. To be used once, by the app. */
export function useTripTracking(state, catalog, onStart) {
  const [, again] = useState(0);
  const pilot = state.snapshot?.pilot, quantum = state.snapshot?.vehicle?.quantum;
  useEffect(() => {
    latest = catalog;
    const event = tracker.feed({ catalog, quantum, here: catalog?.locate(pilot?.location)?.id ?? null, now: performance.now() });
    changed();
    if (event === 'start') {
      present(tracker.jump.to);
      onStart();
    } else if (event === 'arrive' && focus.get().trip) focus.show(catalog.byId.get(tracker.arrived));
    if (!tracker.pending) return undefined;
    // The game may say nothing new until then.
    const timer = setTimeout(() => again((n) => n + 1), 300);
    return () => clearTimeout(timer);
  });
}

export function useTrip() {
  const [trip, setTrip] = useState(shown);
  useEffect(() => {
    listeners.add(setTrip);
    setTrip(shown);
    return () => listeners.delete(setTrip);
  }, []);
  return trip;
}
