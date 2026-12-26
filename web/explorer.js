// The catalog of places the bridge downloads from UEX (see bridge/src/catalog.rs): lookup tables for
// the map, and the search field shown over it. Moving around is done on the 3D map itself.

import { h } from './vendor/preact.js';
import { useEffect, useMemo, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { LOCALE } from './i18n.js';

const html = htm.bind(h);

export const KINDS = {
  system: { label: 'Système', plural: 'Systèmes', icon: 'nav' },
  planet: { label: 'Planète', plural: 'Planètes', icon: 'planet' },
  moon: { label: 'Lune', plural: 'Lunes', icon: 'moon' },
  city: { label: 'Ville', plural: 'Villes', icon: 'city' },
  station: { label: 'Station', plural: 'Stations', icon: 'station' },
  outpost: { label: 'Avant-poste', plural: 'Avant-postes', icon: 'outpost' },
  poi: { label: "Point d'intérêt", plural: "Points d'intérêt", icon: 'pin' },
};
const MAX_RESULTS = 60;
const WORLDS = new Set(['system', 'planet', 'moon']);

const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** For comparing names: "Area18" and "Area 18" are the same place. */
export const compact = (text) => fold(text ?? '').replace(/[^a-z0-9]/g, '');
const byName = (a, b) => a.name.localeCompare(b.name, LOCALE, { numeric: true, sensitivity: 'base' });
/** Planets and moons in their order from the star (Hurston, Crusader…), the rest by name. */
const byOrder = (a, b) => (a.order || 99) - (b.order || 99) || byName(a, b);

/** Lookup tables for the flat list of nodes: by id, children, and places below each folder. */
export function indexCatalog(raw) {
  const byId = new Map(raw.nodes.map((n) => [n.id, n]));
  const children = new Map();
  for (const n of raw.nodes) {
    const key = n.parent ?? null;
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(n);
  }
  for (const list of children.values()) list.sort(byOrder);
  const below = new Map();
  const count = (id) => {
    if (below.has(id)) return below.get(id);
    const kids = children.get(id) ?? [];
    const total = kids.reduce((sum, k) => sum + 1 + count(k.id), 0);
    below.set(id, total);
    return total;
  };
  raw.nodes.forEach((n) => count(n.id));
  const path = (id) => {
    const out = [];
    for (let n = byId.get(id); n; n = byId.get(n.parent)) out.unshift(n);
    return out;
  };
  const search = raw.nodes.map((n) => [fold([n.name, n.alias, ...(n.names ?? [])].filter(Boolean).join(' ')), n]);

  /** The places whose name holds what is typed, those starting with it first. */
  const lookup = (query, max) => {
    const q = fold(query.trim());
    const hits = search.filter(([name]) => name.includes(q)).map(([name, n]) => [name.startsWith(q) || fold(n.alias ?? '').startsWith(q) ? 0 : 1, n]);
    hits.sort((a, b) => a[0] - b[0] || byName(a[1], b[1]));
    return hits.slice(0, max).map(([, n]) => n);
  };

  // By name, to find the places the game names (location, quantum destination).
  const byKey = new Map();
  for (const n of raw.nodes) {
    for (const name of [n.name, n.alias, ...(n.names ?? [])]) {
      const key = compact(name);
      if (!key) continue;
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(n);
    }
  }
  const isUnder = (node, ancestor) => {
    for (let n = byId.get(node.parent); n; n = byId.get(n.parent)) if (n.id === ancestor) return true;
    return false;
  };
  /** The place a name from the game means, within `within` when given. */
  const find = (name, within = null) => {
    const key = compact(name);
    if (key.length < 3) return null;
    const ok = (n) => !within || isUnder(n, within);
    const exact = (byKey.get(key) ?? []).find(ok);
    if (exact) return exact;
    // "Everus Harbor (Hurston)" or "ARC-L1" alone: a name starting with the other.
    let best = null;
    for (const [k, list] of byKey) {
      if (k.length < 4 || !(key.startsWith(k) || k.startsWith(key))) continue;
      const n = list.find(ok);
      if (n && (!best || compact(best.name).length < k.length)) best = n;
    }
    return best;
  };
  /**
   * The place a quantum destination is: by the game's id, else by name, in the player's system first.
   * `sure`: false when only the start of a name matches a whole world ("Hurston Wreck" is not Hurston).
   */
  const byGame = new Map(raw.nodes.filter((n) => n.game).map((n) => [n.game, n]));
  const target = (quantum, system = null) => {
    const { destination: name, destinationId: game } = quantum ?? {};
    if (!name) return { node: null, sure: true };
    if (game && byGame.has(game)) return { node: byGame.get(game), sure: true };
    const node = (system && find(name, system)) || find(name), key = compact(name);
    const same = node && [node.name, node.alias, ...(node.names ?? [])].some((n) => compact(n) === key);
    return { node, sure: !!node && (same || !WORLDS.has(node.kind)) };
  };
  const systemOf = (id) => (id ? path(id)[0] ?? null : null);
  /**
   * The way to a place in another system: { system, gate }, the first jump point to take from where the
   * player is (null when none is known). Null: same system, or it isn't known where the player is.
   */
  const via = (here, node) => {
    const from = systemOf(here), system = systemOf(node?.id);
    if (!from || !system || from.kind !== 'system' || from.id === system.id) return null;
    const systems = new Map(raw.nodes.filter((n) => n.kind === 'system').map((n) => [compact(n.name), n]));
    const seen = new Set([from.id]);
    for (let queue = [[from, null]]; queue.length;) {
      const [at, first] = queue.shift();
      for (const gate of children.get(at.id) ?? []) {
        const next = gate.gateway ? systems.get(compact(gate.gateway)) : null;
        if (!next || seen.has(next.id)) continue;
        if (next.id === system.id) return { system, gate: first ?? gate };
        seen.add(next.id);
        queue.push([next, first ?? gate]);
      }
    }
    return { system, gate: null };
  };
  /** The most precise place of the player's location (["Stanton", "Hurston", "Lorville"]). */
  const locate = (names) => {
    let found = null;
    for (const name of names ?? []) {
      // The star has its system's name ("Nyx", "Nyx", "Nyx I"): still the same place.
      if (found && compact(name) === compact(found.name)) continue;
      const hit = find(name, found?.id ?? null);
      if (hit) found = hit;
    }
    return found;
  };
  return { ...raw, byId, children, below, path, lookup, find, target, locate, systemOf, via };
}

// One download per version, shared by the map and the explorer.
const shared = { version: null, catalog: null, loading: null };

/** Downloads /catalog.json again whenever the bridge has a new version. */
export function useCatalog(status) {
  const [catalog, setCatalog] = useState(shared.catalog);
  const version = status && status.count > 0 ? `${status.updatedAt}:${status.count}:${status.revision}` : null;
  useEffect(() => {
    if (!version) return;
    if (shared.version !== version) {
      shared.version = version;
      shared.loading = fetch('/catalog.json', { cache: 'no-store' })
        .then((r) => r.json())
        .then((raw) => (shared.catalog = indexCatalog(raw)))
        .catch((error) => {
          shared.version = null;
          console.error('catalog', error);
          return shared.catalog;
        });
    }
    let cancelled = false;
    shared.loading.then((c) => !cancelled && c && setCatalog(c));
    return () => { cancelled = true; };
  }, [version]);
  return catalog;
}

export const isFolder = (catalog, node) => (catalog.children.get(node.id)?.length ?? 0) > 0;
/** A route can't target a whole system: it needs a jump first. */
export const routable = (node) => node.kind !== 'system';

export function ago(seconds) {
  if (!seconds) return '';
  const minutes = Math.max(0, Math.round((Date.now() / 1000 - seconds) / 60));
  if (minutes < 2) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `il y a ${hours} h` : `il y a ${Math.round(hours / 24)} j`;
}

function Star({ on, onPress, label }) {
  return html`
    <button class="star-btn ${on ? 'on' : ''}" aria-pressed=${on} aria-label=${on ? `Retirer ${label} des favoris` : `Ajouter ${label} aux favoris`}
            onClick=${(e) => { e.stopPropagation(); onPress(); }}>
      <${Icon} name=${on ? 'star-on' : 'star'} />
    </button>`;
}

function RouteButton({ node, canRoute, onRoute }) {
  return html`
    <button class="route-btn" disabled=${!canRoute} aria-label=${`Tracer la route vers ${node.name}`}
            onClick=${(e) => { e.stopPropagation(); onRoute(node); }}>
      <${Icon} name="route" />
    </button>`;
}

/** One result: a tap shows it on the map; its route and its star are at hand. */
function Result({ catalog, node, tools, canRoute, onShow }) {
  const kind = KINDS[node.kind] ?? KINDS.poi;
  const gate = routable(node) ? tools.via(node)?.gate : null;
  const where = [kind.label, ...catalog.path(node.id).slice(0, -1).map((p) => p.name), gate && `via ${gate.name}`].filter(Boolean).join(' · ');
  return html`
    <div class="cat-row ${isFolder(catalog, node) ? 'folder' : ''}">
      <button class="cat-main" onClick=${() => onShow(node)}>
        <${Icon} name=${kind.icon} />
        <span class="cat-text"><b>${node.name}${node.alias && html` <em>${node.alias}</em>`}</b><small>${where}</small></span>
      </button>
      ${routable(node) && html`<${RouteButton} node=${node} canRoute=${canRoute} onRoute=${(n) => tools.goPlace(n)} />`}
      <${Star} on=${tools.isFavorite(node)} label=${node.name} onPress=${() => tools.toggleFavorite(node)} />
    </div>`;
}

/** Search field over the map; the places found open under it. */
export function PlaceSearch({ catalog, tools, canRoute, onShow }) {
  const [query, setQuery] = useState('');
  const input = useRef(null);
  const results = useMemo(() => {
    if (!catalog || query.trim().length < 2) return null;
    return catalog.lookup(query, MAX_RESULTS);
  }, [catalog, query]);
  const close = () => { setQuery(''); input.current?.blur(); };
  const show = (node) => { close(); onShow(node); };
  return html`
    <div class="sm-search">
      <label class="cat-search">
        <${Icon} name="search" />
        <input ref=${input} type="search" value=${query} placeholder="Rechercher un lieu" aria-label="Rechercher un lieu"
               autocomplete="off" autocorrect="off" spellcheck="false" disabled=${!catalog}
               onInput=${(e) => setQuery(e.target.value)}
               onKeyDown=${(e) => { if (e.key === 'Escape') close(); else if (e.key === 'Enter' && results?.length) show(results[0]); }} />
        ${query && html`<button class="clear" aria-label="Effacer" onClick=${close}>✕</button>`}
      </label>
      ${results && html`
        <div class="cat-list sm-results">
          ${results.length === 0 && html`<p class="muted small">Aucun lieu ne correspond.</p>`}
          ${results.map((n) => html`<${Result} key=${n.id} catalog=${catalog} node=${n} tools=${tools} canRoute=${canRoute} onShow=${show} />`)}
        </div>`}
    </div>`;
}

/** Age of the catalog, its refresh button, and what went wrong with the last download (tap to read it). */
export function CatalogStatus({ catalog, status, onRefresh }) {
  const [open, setOpen] = useState(false);
  const refreshing = status?.state === 'loading';
  const failed = !refreshing && status?.error;
  const text = refreshing ? 'Téléchargement du catalogue…'
    : failed ? (catalog ? 'UEX injoignable · copie enregistrée' : 'UEX injoignable')
    : catalog ? `UEX · ${catalog.nodes.length} lieux · ${ago(catalog.updatedAt)}` : 'Catalogue indisponible';
  return html`
    <div class="sm-status">
      ${failed ? html`<button class="failed" aria-expanded=${open} onClick=${() => setOpen(!open)}>${text}</button>` : html`<span>${text}</span>`}
      ${failed && open && html`<p>${status.error}</p>`}
    </div>
    <button class="sm-btn" disabled=${refreshing} onClick=${onRefresh} aria-label="Actualiser le catalogue"><${Icon} name="refresh" /></button>`;
}
