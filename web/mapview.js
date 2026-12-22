// Left side of the Nav page: the animated 3D Star Map (starmap.js) with its title, controls and the
// card of the place picked. It follows the same focus as the explorer on the right (navfocus.js).

import { h } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { KINDS, isFolder, routable, useCatalog } from './explorer.js';
import { focus, useFocus } from './navfocus.js';
import { favoriteTools, routeReady } from './nav.js';
import { StarMap, viewFor } from './starmap.js';
import { lookOf } from './worlds.js';

const html = htm.bind(h);
const BODIES = new Set(['system', 'planet', 'moon']);
const PAUSE_KEY = 'staros.mapPaused';

export function StarMapView({ state, connection }) {
  const container = useRef(null);
  const map = useRef(null);
  const catalog = useCatalog(state.catalog);
  const latest = useRef(catalog);
  latest.current = catalog;
  const { path, selected } = useFocus();
  const [paused, setPaused] = useState(() => localStorage.getItem(PAUSE_KEY) === '1');
  const nav = state.nav;
  const tools = favoriteTools(connection, nav, catalog);

  useEffect(() => {
    map.current = new StarMap(container.current, {
      open: (id) => focus.open(id),
      select: (id) => focus.select(id ? latest.current?.byId.get(id) : null),
    });
    return () => map.current.dispose();
  }, []);

  const pathNode = catalog && path ? catalog.byId.get(path) : null;
  // A folder that is a place (an outpost with its points of interest) is shown as picked.
  const picked = selected ?? (pathNode && !BODIES.has(pathNode.kind) ? path : null);
  const view = catalog ? viewFor(catalog, picked) ?? viewFor(catalog, path) : null;
  const location = state.snapshot?.pilot?.location;
  const here = useMemo(() => catalog?.locate(location)?.id ?? null, [catalog, location?.join('|')]);
  const destination = state.snapshot?.vehicle?.quantum?.destination ?? null;
  const dest = useMemo(() => (catalog && destination ? catalog.find(destination)?.id ?? null : null), [catalog, destination]);
  const favorites = useMemo(
    () => new Set(catalog ? catalog.nodes.filter(tools.isFavorite).map((n) => n.id) : []),
    [catalog, nav?.destinations],
  );

  useEffect(() => map.current?.setCatalog(catalog), [catalog]);
  useEffect(() => {
    map.current?.update({ view, selected: picked, here, dest, favorites, paused });
  }, [catalog, view, picked, here, dest, favorites, paused]);

  const togglePause = () => {
    setPaused(!paused);
    try { localStorage.setItem(PAUSE_KEY, paused ? '0' : '1'); } catch { /* private browsing */ }
  };

  const viewNode = view ? catalog.byId.get(view) : null;
  const about = viewNode && viewNode.kind !== 'system' ? lookOf(viewNode).about : null;
  const trail = viewNode ? catalog.path(viewNode.id) : [];
  const up = () => focus.open(viewNode?.parent ?? null);
  const node = picked ? catalog?.byId.get(picked) : null;

  return html`
    <section class="viewport starmap">
      <div class="canvas" ref=${container}></div>
      <div class="sm-top">
        ${viewNode && html`<button class="sm-btn" aria-label="Dézoomer" onClick=${up}>‹</button>`}
        <div class="sm-title">
          <small>${viewNode ? trail.slice(0, -1).map((n) => n.name).join(' › ') || 'Univers' : 'Star Map'}</small>
          <b>${viewNode ? viewNode.name : 'Univers connu'}</b>
          ${about && html`<p>${about}</p>`}
        </div>
      </div>
      <div class="sm-tools">
        <button class="sm-btn" aria-label=${paused ? 'Relancer les orbites' : 'Figer les orbites'} onClick=${togglePause}>${paused ? '▶' : '❚❚'}</button>
        <button class="sm-btn" aria-label="Recentrer" onClick=${() => map.current?.recenter()}>⌖</button>
      </div>
      ${!catalog && html`
        <div class="empty">
          <${Icon} name="planet" className="big" /><br />
          ${state.catalog?.state === 'loading' ? 'Téléchargement de la Star Map…' : 'Star Map indisponible : le relais n’a pas pu télécharger le catalogue UEX.'}
        </div>`}
      ${node ? html`<${PlaceCard} catalog=${catalog} node=${node} tools=${tools} canRoute=${routeReady(nav)}
                          here=${node.id === here} dest=${node.id === dest} />`
        : catalog && html`
          <p class="sm-hint">
            ${!viewNode ? 'Touche un système pour y entrer' : viewNode.kind === 'system' ? 'Touche une planète pour zoomer, une station pour la choisir' : 'Touche un lieu pour le choisir'}
            <span>Positions schématiques · données UEX</span>
          </p>`}
    </section>`;
}

/** The place picked: where it is, and what can be done with it. */
function PlaceCard({ catalog, node, tools, canRoute, here, dest }) {
  const kind = KINDS[node.kind] ?? KINDS.poi;
  const where = catalog.path(node.id).slice(0, -1).reverse().map((n) => n.name).join(' · ');
  const favorite = tools.isFavorite(node);
  const folder = isFolder(catalog, node);
  return html`
    <div class="sm-card">
      <div class="sm-card-head">
        <${Icon} name=${kind.icon} />
        <div>
          <b>${node.name}</b>
          <small>${[node.detail || kind.label, node.lagrange && `Point de Lagrange L${node.lagrange}`, where].filter(Boolean).join(' · ')}</small>
        </div>
        <button class="close" aria-label="Fermer" onClick=${() => focus.select(null)}>✕</button>
      </div>
      ${(here || dest || node.alias) && html`
        <div class="sm-badges">
          ${here && html`<span class="badge here">Vous êtes ici</span>`}
          ${dest && html`<span class="badge dest">Destination quantum</span>`}
          ${node.alias && html`<span class="badge">${node.alias}</span>`}
        </div>`}
      <div class="sm-card-actions">
        ${routable(node) && html`
          <button class="mode on" disabled=${!canRoute} onClick=${() => tools.goPlace(node)}>
            <${Icon} name="route" /> Tracer la route
          </button>`}
        ${folder && html`<button class="mode" onClick=${() => focus.open(node.id)}>Ouvrir · ${catalog.below.get(node.id)}</button>`}
        <button class="mode star ${favorite ? 'on-star' : ''}" aria-pressed=${favorite} onClick=${() => tools.toggleFavorite(node)}>
          <${Icon} name=${favorite ? 'star-on' : 'star'} /> ${favorite ? 'Favori' : 'Ajouter'}
        </button>
      </div>
      ${routable(node) && !canRoute && html`<p class="muted small">La route se trace depuis le PC Windows une fois la macro configurée (page Nav).</p>`}
    </div>`;
}
