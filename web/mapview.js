// The Nav page: the animated 3D Star Map (starmap.js) over the whole screen, with the search field at
// the top left, and at the bottom the card of the place picked above the favorites.

import { h } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { CatalogStatus, KINDS, PlaceSearch, isFolder, routable, useCatalog } from './explorer.js';
import { focus, useFocus } from './navfocus.js';
import { FavoritesBar, SetupWizard, favoriteTools, routeReady, useWizard } from './nav.js';
import { forgetTrip, useTrip } from './trip.js';
import { modelFor } from './models.js';
import { openMap, viewFor } from './starmap.js';
import { lookOf } from './worlds.js';

const html = htm.bind(h);
const BODIES = new Set(['system', 'planet', 'moon']);
const PHASES = { planned: 'Route vers', aligning: 'Alignement vers', traveling: 'En route vers' };
const PAUSE_KEY = 'staros.mapPaused';

export function StarMapView({ state, connection }) {
  const container = useRef(null);
  const map = useRef(null);
  const catalog = useCatalog(state.catalog);
  const latest = useRef(catalog);
  latest.current = catalog;
  const { path, selected, trip: watching } = useFocus();
  const trip = useTrip();
  const [paused, setPaused] = useState(() => localStorage.getItem(PAUSE_KEY) === '1');
  const nav = state.nav;
  const tools = favoriteTools(connection, nav, catalog);
  const wizard = useWizard(nav);

  useEffect(() => {
    map.current = openMap(container.current, {
      open: (id) => focus.open(id),
      select: (id) => focus.select(id ? latest.current?.byId.get(id) : null),
    });
    return () => map.current.detach();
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
    map.current?.update({ view, selected: picked, here, dest, favorites, paused, trip, watching });
  }, [catalog, view, picked, here, dest, favorites, paused, trip?.from, trip?.to, trip?.view, trip?.phase, watching]);
  // The ship flown, drawn on its route: loaded once there is a trip to show.
  const vehicle = state.snapshot?.vehicle;
  const flown = trip && vehicle ? `${vehicle.name}|${vehicle.className}` : null;
  useEffect(() => {
    let cancelled = false;
    if (flown) modelFor(vehicle).then((found) => { if (!cancelled) map.current?.setShip(found); });
    return () => { cancelled = true; };
  }, [flown]);
  useEffect(() => map.current?.advance(trip?.progress ?? 0), [trip?.progress]);

  const togglePause = () => {
    setPaused(!paused);
    try { localStorage.setItem(PAUSE_KEY, paused ? '0' : '1'); } catch { /* private browsing */ }
  };

  const viewNode = view ? catalog.byId.get(view) : null;
  const about = viewNode && viewNode.kind !== 'system' ? lookOf(viewNode).about : null;
  const trail = viewNode ? catalog.path(viewNode.id) : [];
  const up = () => focus.open(viewNode?.parent ?? null);
  // Inside a planet or a moon with nothing picked, the card is about that world: a route can go there too.
  const node = picked ? catalog?.byId.get(picked) : !watching && viewNode && viewNode.kind !== 'system' ? viewNode : null;
  const show = (n) => {
    const already = n.id === picked || (!selected && n.id === path);
    if (already && !watching) map.current?.recenter(); // the view may have been moved away since
    else focus.show(n);
  };

  return html`
    <section class="viewport starmap">
      <div class="canvas" ref=${container}></div>
      ${!catalog && html`
        <div class="empty">
          <${Icon} name="planet" className="big" /><br />
          ${state.catalog?.state === 'loading' ? 'Téléchargement de la Star Map…' : 'Star Map indisponible : le relais n’a pas pu télécharger le catalogue UEX. Vérifie que le PC a accès à internet, puis actualise (en haut à droite).'}
        </div>`}
      <div class="sm-top">
        <${PlaceSearch} catalog=${catalog} tools=${tools} canRoute=${routeReady(nav)} onShow=${show} />
        <div class="sm-place">
          ${viewNode && html`<button class="sm-btn" aria-label="Dézoomer" onClick=${up}>‹</button>`}
          <div class="sm-title">
            <small>${viewNode ? trail.slice(0, -1).map((n) => n.name).join(' › ') || 'Univers' : 'Star Map'}</small>
            <b>${viewNode ? viewNode.name : 'Univers connu'}</b>
            ${about && html`<p>${about}</p>`}
          </div>
        </div>
      </div>
      <div class="sm-tools">
        <${CatalogStatus} catalog=${catalog} status=${state.catalog} onRefresh=${() => connection.request('catalogRefresh', {})} />
        <button class="sm-btn" aria-label=${paused ? 'Relancer les orbites' : 'Figer les orbites'} onClick=${togglePause}>${paused ? '▶' : '❚❚'}</button>
        <button class="sm-btn" aria-label="Recentrer" onClick=${() => map.current?.recenter()}>⌖</button>
      </div>
      <div class="sm-bottom">
        <div class="sm-above">
          ${node && html`<${PlaceCard} catalog=${catalog} node=${node} tools=${tools} nav=${nav} here=${node.id === here} dest=${node.id === dest} world=${!picked} />`}
          <div class="sm-notes">
            ${nav?.running && html`<p class="sm-note running">Macro en cours : ne touche ni la souris ni le clavier du PC.</p>`}
            ${nav?.driver === 'unavailable' && html`<p class="sm-note">Tracer une route demande que le relais tourne sur le PC Windows du jeu.</p>`}
            ${trip ? html`
              <div class="sm-note dest">
                <button disabled=${watching} onClick=${() => focus.trip(trip.view)}>
                  ${PHASES[trip.phase]} <b>${catalog?.byId.get(trip.to)?.name}</b>${!watching && ' · Voir le trajet ›'}
                </button>
                ${trip.phase === 'planned' && html`<button class="x" aria-label="Effacer le trajet de la carte" onClick=${forgetTrip}>✕</button>`}
              </div>`
              : destination && html`<p class="sm-note dest">Destination quantum <b>${destination}</b></p>`}
            ${wizard.missing && html`<button class="sm-note setup" onClick=${wizard.show}>Navigation à configurer <b>Configurer ›</b></button>`}
          </div>
        </div>
        ${nav && html`<${FavoritesBar} nav=${nav} connection=${connection} tools=${tools} current=${destination} onShow=${show} />`}
      </div>
      ${wizard.open && nav && html`<${SetupWizard} nav=${nav} connection=${connection} onClose=${wizard.close} />`}
    </section>`;
}

/** The place picked: where it is, and what can be done with it. */
function PlaceCard({ catalog, node, tools, nav, here, dest, world }) {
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
        ${!world && html`<button class="close" aria-label="Fermer" onClick=${() => focus.select(null)}>✕</button>`}
      </div>
      ${(here || dest || node.alias) && html`
        <div class="sm-badges">
          ${here && html`<span class="badge here">Vous êtes ici</span>`}
          ${dest && html`<span class="badge dest">Destination quantum</span>`}
          ${node.alias && html`<span class="badge">${node.alias}</span>`}
        </div>`}
      <div class="sm-card-actions">
        ${routable(node) && html`
          <button class="mode on" disabled=${!routeReady(nav)} onClick=${() => tools.goPlace(node)}>
            <${Icon} name="route" /> Tracer la route
          </button>`}
        ${folder && !world && html`<button class="mode" onClick=${() => focus.open(node.id)}>Ouvrir · ${catalog.below.get(node.id)}</button>`}
        <button class="mode star ${favorite ? 'on-star' : ''}" aria-pressed=${favorite} onClick=${() => tools.toggleFavorite(node)}>
          <${Icon} name=${favorite ? 'star-on' : 'star'} /> ${favorite ? 'Favori' : 'Ajouter'}
        </button>
      </div>
    </div>`;
}
