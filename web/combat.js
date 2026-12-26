// Combat alerts: a missile on its way, a hit, something close by. From the warning lights the game sends
// (annunciators) and the state of the hull. Nothing is sent to the game: the countermeasures leave on a tap.

import { h } from './vendor/preact.js';
import { useEffect, useMemo, useRef } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { weaponActions } from './actions.js';
import { Icon } from './icons.js';
import { play } from './sound.js';

const html = htm.bind(h);

const kept = (key) => ({
  get: () => { try { return localStorage.getItem(key) !== '0'; } catch { return true; } },
  set: (on) => { try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* private browsing */ } },
});
/** On this device: the alerts, and their sound. */
export const combatAlerts = kept('staros.combatAlerts'), combatSound = kept('staros.combatSound');

/** A light that calls for the pilot. A steady minor one is a mere state: nothing says what it means. */
const lit = (light) => !!light && (light.level === 'major' || (light.level === 'minor' && light.flashing));

/** Seconds an alert stays once its light is out: a flashing light goes out too. */
const HOLD = { missile: 0.8, hit: 2, near: 1 };
/** Hull lost between two frames that is a hit. */
const DENT = 0.002;
/** Slower than this, or with the gear out, being close to something is landing. */
const FAST = 25;

/** Follows the frames. No timer and no display in here: feed() gets the vehicle and the time, in seconds. */
export class CombatWatch {
  constructor() { this.until = {}; this.hits = 0; }

  feed(vehicle, now) {
    if (!vehicle || vehicle.name !== this.name) {
      this.name = vehicle?.name;
      this.health = vehicle?.health ?? null;
      this.hurt = false;
      this.until = {};
      if (!vehicle) return this.now(now);
    }
    if (vehicle.quantum?.state === 'traveling') { this.until = {}; this.health = vehicle.health; return this.now(now); }
    const { MISL, HIT, PROX } = vehicle.annunciators ?? {};
    const dent = this.health != null && vehicle.health != null && this.health - vehicle.health > DENT;
    // Slow damage adds up until it counts; a repair starts again from there.
    if (dent || !(vehicle.health < this.health)) this.health = vehicle.health ?? null;
    const hurt = lit(HIT);
    if (dent || (hurt && !this.hurt)) this.hits++;
    this.hurt = hurt;
    const flying = !vehicle.landed && !['deployed', 'deploying'].includes(vehicle.gear) && Math.abs(vehicle.instruments?.speed ?? 0) > FAST;
    if (lit(MISL)) this.until.missile = now + HOLD.missile;
    if (dent || hurt) this.until.hit = now + HOLD.hit;
    if (flying && lit(PROX)) this.until.near = now + HOLD.near;
    return this.now(now);
  }

  now(now) {
    const on = (kind) => now < (this.until[kind] ?? 0);
    return { missile: on('missile'), hit: on('hit'), near: on('near'), hits: this.hits };
  }
}

const CALM = { missile: false, hit: false, near: false, hits: 0 };
/** Sounds: how long before the same one again, in seconds. */
const SOUNDS = {
  missile: [1.1, () => play([1320, 990, 1320], { length: 0.11, gap: 0.04 })],
  hit: [2.5, () => play([150, 95], { length: 0.16, gap: 0, type: 'sawtooth' })],
  near: [6, () => play([620, 620], { length: 0.14, gap: 0.08, volume: 0.18 })],
};

/** What threatens the ship now, with its sound. To be used once, by the app. */
export function useCombat(vehicle) {
  const watch = useRef(null);
  watch.current ??= new CombatWatch();
  const now = performance.now() / 1000;
  const seen = useRef({ vehicle: undefined, combat: CALM });
  if (seen.current.vehicle !== vehicle) seen.current = { vehicle, combat: watch.current.feed(vehicle, now) };
  const combat = combatAlerts.get() ? seen.current.combat : CALM;
  const played = useRef({});
  useEffect(() => {
    if (!combatSound.get()) return;
    const kind = ['missile', 'hit', 'near'].find((k) => combat[k]);
    if (!kind || now - (played.current[kind] ?? -99) < SOUNDS[kind][0]) return;
    played.current[kind] = now;
    SOUNDS[kind][1]();
  });
  return combat;
}

/** Over every page. The missile comes with the countermeasures the game offers. */
export function CombatAlert({ combat, vehicle, weapons, actions, connection }) {
  const { controls } = useMemo(() => weaponActions(actions), [actions]);
  const kind = ['missile', 'hit', 'near'].find((k) => combat[k]);
  if (!kind) return null;
  const hull = vehicle?.health == null ? null : Math.round(vehicle.health * 100);
  const [title, text] = {
    missile: ['Missile en approche', 'Largue tes contre-mesures et manœuvre'],
    hit: ['Touché', hull == null ? null : `Coque à ${hull} %`],
    near: ['Collision proche', 'Ralentis ou change de cap'],
  }[kind];
  const launch = [['decoy', 'Leurres', weapons?.decoys], ['noise', 'Brouilleurs', weapons?.noise]].filter(([id]) => controls[id]);
  return html`
    <div class="cb ${kind}">
      <div class="cb-edge" aria-hidden="true"></div>
      <section class="cb-card">
        <div class="cb-head" role="alert"><${Icon} name="warning" /><span><b>${title}</b>${text && html`<small>${text}</small>`}</span></div>
        ${kind === 'missile' && launch.length > 0 && html`
          <div class="cb-launch">${launch.map(([id, label, left]) => html`
            <button key=${id} disabled=${left === 0} onClick=${() => connection.trigger(controls[id])}><${Icon} name=${id} /><b>${label}</b>${left != null && html`<em>${left}</em>`}</button>`)}</div>`}
      </section>
    </div>`;
}
