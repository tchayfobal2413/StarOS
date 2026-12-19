// Star Map explorer: the catalog the bridge downloads from UEX (see bridge/src/catalog.rs), browsed
// as System › Planet › Moon › Place, with a search field. Any place or folder can be starred: it
// then shows in the favorites at the top of the Nav page.

import { h } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';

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
const ORDER = ['system', 'planet', 'moon', 'city', 'station', 'outpost', 'poi'];
const MAX_RESULTS = 60;

const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** For comparing names: "Area18" and "Area 18" are the same place. */
export const compact = (text) => fold(text ?? '').replace(/[^a-z0-9]/g, '');
const byName = (a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true, sensitivity: 'base' });

/** Lookup tables for the flat list of nodes: by id, children, and places below each folder. */
export function indexCatalog(raw) {
  const byId = new Map(raw.nodes.map((n) => [n.id, n]));
  const children = new Map();
  for (const n of raw.nodes) {
    const key = n.parent ?? null;
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(n);
  }
  for (const list of children.values()) list.sort(byName);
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
  const search = raw.nodes.map((n) => [fold(n.alias ? `${n.name} ${n.alias}` : n.name), n]);
  return { ...raw, byId, children, below, path, search };
}

/** Downloads /catalog.json again whenever the bridge has a new version. */
export function useCatalog(status) {
  const [catalog, setCatalog] = useState(null);
  const version = status && status.count > 0 ? `${status.updatedAt}:${status.count}` : null;
  useEffect(() => {
    if (!version) return;
    let cancelled = false;
    fetch('/catalog.json', { cache: 'no-store' })
      .then((r) => r.json())
      .then((raw) => !cancelled && setCatalog(indexCatalog(raw)))
      .catch((error) => console.error('catalog', error));
    return () => { cancelled = true; };
  }, [version]);
  return catalog;
}

export const isFolder = (catalog, node) => (catalog.children.get(node.id)?.length ?? 0) > 0;
/** A route can't target a whole system: it needs a jump first. */
export const routable = (node) => node.kind !== 'system';

function ago(seconds) {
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

/** One line of the explorer: a folder opens, a place has its route button. */
function Row({ catalog, node, subtitle, isFavorite, onStar, onOpen, onRoute, canRoute }) {
  const folder = isFolder(catalog, node);
  const kind = KINDS[node.kind] ?? KINDS.poi;
  const sub = subtitle ?? [node.detail || kind.label, folder && `${catalog.below.get(node.id)} lieux`].filter(Boolean).join(' · ');
  return html`
    <div class="cat-row ${folder ? 'folder' : ''}">
      <button class="cat-main" disabled=${!folder} onClick=${() => folder && onOpen(node.id)}>
        <${Icon} name=${kind.icon} />
        <span class="cat-text"><b>${node.name}${node.alias && html` <em>${node.alias}</em>`}</b><small>${sub}</small></span>
        ${folder && html`<span class="chevron">›</span>`}
      </button>
      ${routable(node) && html`<${RouteButton} node=${node} canRoute=${canRoute} onRoute=${onRoute} />`}
      <${Star} on=${isFavorite(node)} label=${node.name} onPress=${() => onStar(node)} />
    </div>`;
}

export function Explorer({ catalog, status, path, setPath, isFavorite, onStar, onRoute, canRoute, onRefresh }) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const q = fold(query.trim());
    if (!catalog || q.length < 2) return null;
    const hits = catalog.search.filter(([name]) => name.includes(q))
      .map(([name, n]) => [name.startsWith(q) || fold(n.alias ?? '').startsWith(q) ? 0 : 1, n]);
    hits.sort((a, b) => a[0] - b[0] || byName(a[1], b[1]));
    return hits.slice(0, MAX_RESULTS).map(([, n]) => n);
  }, [catalog, query]);

  const refreshing = status?.state === 'loading';
  const header = html`
    <div class="cat-status">
      <span>
        ${refreshing ? 'Téléchargement du catalogue…'
          : catalog ? `UEX · ${catalog.nodes.length} lieux · ${ago(catalog.updatedAt)}`
          : 'Catalogue indisponible'}
      </span>
      <button class="mode small-btn" disabled=${refreshing} onClick=${onRefresh} aria-label="Actualiser le catalogue">
        <${Icon} name="refresh" />
      </button>
    </div>
    ${status?.error && html`<p class="warning">${status.error}${catalog ? ' (copie enregistrée utilisée)' : ''}</p>`}`;

  if (!catalog) {
    return html`
      <section class="panel" id="explorer">
        <h2>Star Map</h2>
        ${header}
        ${!refreshing && html`<p class="muted small">Le relais télécharge la liste des lieux depuis UEX au démarrage. Vérifie que le PC a accès à internet, puis actualise.</p>`}
      </section>`;
  }

  const current = path ? catalog.byId.get(path) : null;
  const trail = current ? catalog.path(current.id) : [];
  const kids = catalog.children.get(current?.id ?? null) ?? [];
  const groups = ORDER.map((kind) => [kind, kids.filter((n) => n.kind === kind)]).filter(([, list]) => list.length);
  const rowProps = { catalog, isFavorite, onStar, onRoute, canRoute, onOpen: (id) => { setQuery(''); setPath(id); } };

  return html`
    <section class="panel" id="explorer">
      <h2>Star Map</h2>
      ${header}
      <label class="cat-search">
        <${Icon} name="search" />
        <input type="search" value=${query} placeholder="Rechercher un lieu (ex. Everus, HDMS…)"
               onInput=${(e) => setQuery(e.target.value)} />
        ${query && html`<button class="clear" aria-label="Effacer" onClick=${() => setQuery('')}>✕</button>`}
      </label>
      ${results ? html`
        <div class="cat-list">
          ${results.length === 0 && html`<p class="muted small">Aucun lieu ne correspond.</p>`}
          ${results.map((n) => html`
            <${Row} key=${n.id} node=${n} ...${rowProps}
              subtitle=${[KINDS[n.kind]?.label, ...catalog.path(n.id).slice(0, -1).map((p) => p.name)].filter(Boolean).join(' · ')} />`)}
        </div>` : html`
        <nav class="crumbs" aria-label="Emplacement">
          <button onClick=${() => setPath(null)} class=${current ? '' : 'here'}>Univers</button>
          ${trail.map((n, i) => html`<span>›</span><button class=${i === trail.length - 1 ? 'here' : ''} onClick=${() => setPath(n.id)}>${n.name}</button>`)}
        </nav>
        ${current && html`
          <div class="cat-head">
            <${Icon} name=${KINDS[current.kind]?.icon ?? 'pin'} />
            <div><b>${current.name}</b><small>${KINDS[current.kind]?.label} · ${catalog.below.get(current.id)} lieux</small></div>
            ${routable(current) && html`<${RouteButton} node=${current} canRoute=${canRoute} onRoute=${onRoute} />`}
            <${Star} on=${isFavorite(current)} label=${current.name} onPress=${() => onStar(current)} />
          </div>`}
        ${groups.map(([kind, list]) => html`
          <div class="cat-group">
            <h3>${KINDS[kind].plural} <small>${list.length}</small></h3>
            <div class="cat-list">${list.map((n) => html`<${Row} key=${n.id} node=${n} ...${rowProps} />`)}</div>
          </div>`)}`}
      <p class="muted small">Données communautaires UEX : un lieu récent peut manquer ou porter un autre nom dans le jeu.</p>
    </section>`;
}
