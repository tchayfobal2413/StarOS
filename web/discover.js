// Places missing from the map. The game names the destination of a quantum travel: when the catalog
// doesn't know it, the player is asked on arrival whether to add it, to link it to a place already
// there under another name, or to ignore it. The bridge keeps the answers (bridge/src/places.rs).
// Nothing is sent to the game, which gives no coordinates: only the world around is known.

import { h } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { KINDS, compact, useCatalog } from './explorer.js';

const html = htm.bind(h);
const WORLDS = new Set(['system', 'planet', 'moon']);
const CHOICES = [['station', 'Station'], ['outpost', 'Avant-poste'], ['poi', "Point d'intérêt"]];
/** The location the game gives can lag behind the arrival: it is refined for a while. */
const REFINE_MS = 45_000;
const ASK_MS = 3000;
const KEY = 'staros.discoveries';

/** The closest world (planet, moon, or the system) of the player's location. */
function worldOf(catalog, location) {
  const node = catalog.locate(location);
  return node ? catalog.path(node.id).filter((n) => WORLDS.has(n.kind)).pop() ?? null : null;
}

/** Notices the arrivals at unknown places. No display and no timer in here: feed() gets what the game says, and the time. */
export class Finder {
  constructor(found = []) {
    this.found = found; // { game, name, parent, at }
    this.jump = null;
  }

  /** Gives true when the list changed. */
  feed({ catalog, quantum, location, now }) {
    if (!catalog) return false;
    let changed = false;
    if (quantum?.state === 'traveling') {
      const { destination: name, destinationId, remainingDistance: left, etaSeconds: eta } = quantum;
      if (name) {
        const game = destinationId || compact(name);
        if (this.jump?.game !== game) this.jump = { game, name, id: destinationId, total: 0, close: false, from: worldOf(catalog, location)?.id ?? this.jump?.from ?? null };
      }
      if (this.jump && left != null) {
        this.jump.total = Math.max(this.jump.total, left);
        this.jump.close = left <= this.jump.total * 0.05 || (eta != null && eta < 2);
      }
    } else if (this.jump) {
      const { game, name, id, close, from } = this.jump;
      this.jump = null;
      // Dropped out on the way: where it is stays unknown.
      const system = from && catalog.path(from)[0]?.id;
      if (close && compact(name).length > 2 && !name.startsWith('@') && !catalog.target({ destination: name, destinationId: id }, system).sure) {
        this.found = [...this.found.filter((f) => f.game !== game), { game, name, parent: null, start: from, at: now }].slice(-8);
        changed = true;
      }
    }
    // Where it is: the most precise world named since the arrival.
    for (const f of this.found) {
      const age = now - f.at;
      if (age < 0 || age > REFINE_MS) continue;
      const world = worldOf(catalog, location);
      // Just out of the jump, the game may still name the world left behind.
      if (!world || world.id === f.parent || (world.id === f.start && age < ASK_MS * 2)) continue;
      const deeper = !f.parent || catalog.path(world.id).some((n) => n.id === f.parent);
      if (deeper) { f.parent = world.id; changed = true; }
    }
    return changed;
  }

  drop(game) { this.found = this.found.filter((f) => f.game !== game); }
}

const words = (text) => (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]s\b/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 1);

/** Places it could be under another name: those that share its rarest words, in the same system. */
export function lookalikes(catalog, name, near) {
  const system = near ? catalog.path(near)[0]?.id : null;
  const wanted = new Set(words(name));
  const places = catalog.nodes.filter((n) => !WORLDS.has(n.kind) && !n.mine && (!system || catalog.path(n.id)[0]?.id === system))
    .map((n) => [n, new Set(words([n.name, n.alias, ...(n.names ?? [])].join(' ')))]);
  const uses = new Map();
  for (const [, set] of places) for (const w of set) if (wanted.has(w)) uses.set(w, (uses.get(w) ?? 0) + 1);
  return places.map(([n, set]) => [n, [...set].reduce((sum, w) => sum + (uses.has(w) ? 1 / uses.get(w) : 0), 0)])
    .filter(([, score]) => score >= 0.2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n);
}

/** What the name tells of its kind, else a neutral point. */
function kindOf(name, world) {
  if (/station|harbou?r|\bport\b|gateway|transit|relais|\bL[1-5]\b/i.test(name)) return 'station';
  if (/outpost|avant-poste|mining|facility|complexe?|centre|exploitation|hdms|dépôt|depot/i.test(name)) return 'outpost';
  return world?.kind === 'system' ? 'station' : 'poi';
}

// MARK: - The question

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
// Found before the page was loaded again: still to be answered.
const finder = new Finder(load().map((f) => ({ ...f, at: -Infinity })));
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(finder.found.map(({ game, name, parent }) => ({ game, name, parent })))); } catch { /* private browsing */ } };
const later = new Set();

export const forgetPlace = (connection, node) => connection.request('placeForget', { game: node.game }, `${node.name} retiré de la carte`);

/** Asks about the places found, one at a time. */
export function Discovery({ state, connection }) {
  const catalog = useCatalog(state.catalog);
  const [, again] = useState(0);
  const pilot = state.snapshot?.pilot, quantum = state.snapshot?.vehicle?.quantum;
  const now = performance.now();
  useEffect(() => {
    if (finder.feed({ catalog, quantum, location: pilot?.location, now: performance.now() })) { store(); again((n) => n + 1); }
  });
  const places = state.catalog?.places;
  const decided = (f) => [...(places?.added ?? []), ...(places?.linked ?? []), ...(places?.ignored ?? [])].some((p) => p.game === f.game);
  const waiting = finder.found.find((f) => !later.has(f.game) && !decided(f));
  // The world is named a little after the arrival: a bit more time while it is unknown.
  const soon = waiting ? (waiting.parent ? ASK_MS : ASK_MS * 2.5) - (now - waiting.at) : 0;
  useEffect(() => {
    if (!(soon > 0)) return undefined;
    const timer = setTimeout(() => again((n) => n + 1), soon + 50);
    return () => clearTimeout(timer);
  }, [waiting?.game, soon > 0]);
  if (!catalog || !waiting || soon > 0) return null;
  const close = (done) => { if (done) { finder.drop(waiting.game); store(); } else later.add(waiting.game); again((n) => n + 1); };
  return html`<${Question} key=${waiting.game} place=${waiting} catalog=${catalog} connection=${connection} onClose=${close} />`;
}

function Question({ place, catalog, connection, onClose }) {
  const [kind, setKind] = useState(null);
  const [world, setWorld] = useState(null);
  const [busy, setBusy] = useState(false);
  const parent = world ?? place.parent ?? (place.start && catalog.path(place.start)[0]?.id) ?? null;
  const type = kind ?? kindOf(place.name, catalog.byId.get(parent));
  const alike = useMemo(() => lookalikes(catalog, place.name, parent), [catalog, place.name, parent]);
  const send = async (message, payload, done) => {
    setBusy(true);
    const reply = await connection.request(message, { game: place.game, name: place.name, ...payload }, done);
    setBusy(false);
    if (reply?.outcome === 'ok') onClose(true);
  };
  return html`
    <section class="place-ask" role="dialog" aria-label="Lieu inconnu de la carte">
      <header>
        <${Icon} name="pin" />
        <div><small>Lieu absent de la carte</small><b>${place.name}</b></div>
        <button class="close" aria-label="Plus tard" onClick=${() => onClose(false)}>✕</button>
      </header>
      <div class="place-row"><span>Autour de</span><${WorldSelect} catalog=${catalog} value=${parent} onChange=${setWorld} /></div>
      <div class="place-row"><span>Type</span>
        ${CHOICES.map(([id, label]) => html`<button class="mode ${id === type ? 'on' : ''}" aria-pressed=${id === type} onClick=${() => setKind(id)}>${label}</button>`)}
      </div>
      ${alike.length > 0 && html`
        <div class="place-row"><span>C'est déjà…</span>
          ${alike.map((n) => html`<button class="mode" disabled=${busy} onClick=${() => send('placeLink', { node: n.id }, `Relié à ${n.name}`)}>${n.name}</button>`)}
        </div>`}
      <footer>
        <button class="mode" disabled=${busy} onClick=${() => send('placeIgnore', {}, 'Lieu ignoré')}>Ignorer</button>
        <button class="mode on" disabled=${busy || !parent} onClick=${() => send('placeAdd', { kind: type, parent }, `${place.name} ajouté à la carte`)}>Ajouter à la carte</button>
      </footer>
    </section>`;
}

/** The worlds of the system the place is in (of all of them while it is unknown). */
function WorldSelect({ catalog, value, onChange }) {
  const system = value ? catalog.path(value)[0]?.id : null;
  const worlds = [];
  const visit = (id, depth) => {
    for (const n of catalog.children.get(id) ?? []) if (WORLDS.has(n.kind)) { worlds.push([n, depth]); visit(n.id, depth + 1); }
  };
  if (system) { worlds.push([catalog.byId.get(system), 0]); visit(system, 1); } else visit(null, 0);
  return html`
    <select class="place-sel" aria-label="Autour de" value=${value ?? ''} onChange=${(e) => onChange(e.target.value)}>
      ${!value && html`<option value="">Choisir…</option>`}
      ${worlds.map(([n, depth]) => html`<option value=${n.id} selected=${n.id === value}>${'\u00a0\u00a0'.repeat(depth)}${n.kind === 'system' ? `Système ${n.name}` : n.name}</option>`)}
    </select>`;
}

// MARK: - In the settings

/** What was added, linked or ignored; each can be put right or taken back. */
export function PlacesSettings({ status, connection }) {
  const catalog = useCatalog(status);
  const { added = [], linked = [], ignored = [] } = status?.places ?? {};
  if (!added.length && !linked.length && !ignored.length) return html`<p class="muted small">Aucun lieu pour l'instant.</p>`;
  const forget = (p, done) => html`
    <button class="mode place-drop" aria-label=${`Oublier ${p.name}`} onClick=${() => connection.request('placeForget', { game: p.game }, done)}><${Icon} name="trash" /></button>`;
  const save = (p, change) => connection.request('placeAdd', { game: p.game, name: p.name, kind: p.kind, parent: p.parent, ...change }, `${p.name} modifié`);
  return html`
    <div class="place-list">
      ${added.map((p) => html`
        <div class="set-item" key=${p.game}>
          <span>${p.name}<small>Ajouté</small></span>
          ${catalog && html`<${WorldSelect} catalog=${catalog} value=${catalog.byId.has(p.parent) ? p.parent : null} onChange=${(parent) => save(p, { parent })} />`}
          <select class="place-sel" aria-label=${`Type de ${p.name}`} value=${p.kind} onChange=${(e) => save(p, { kind: e.target.value })}>
            ${CHOICES.map(([id]) => html`<option value=${id} selected=${id === p.kind}>${KINDS[id].label}</option>`)}
          </select>
          ${forget(p, `${p.name} retiré de la carte`)}
        </div>`)}
      ${linked.map((p) => html`<div class="set-item" key=${p.game}><span>${p.name}<small>Relié à ${p.nodeName}</small></span>${forget(p, 'Lien supprimé')}</div>`)}
      ${ignored.map((p) => html`<div class="set-item" key=${p.game}><span>${p.name}<small>Ignoré : la corbeille permet d'être à nouveau interrogé</small></span>${forget(p, `${p.name} : la question sera reposée`)}</div>`)}
    </div>`;
}
