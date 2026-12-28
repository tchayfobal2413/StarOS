// The Carte page: the animated 3D Star Map (starmap.js) over the whole screen, with the search field at
// the top left, and at the bottom the card of the place picked above the favorites.

import { h } from './vendor/preact.js';
import { useEffect, useMemo, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { CatalogStatus, KINDS, PlaceSearch, ago, isFolder, routable, useCatalog } from './explorer.js';
import { focus, useFocus } from './navfocus.js';
import { FavoritesBar, SetupWizard, cancelRoute, directRoute, favoriteTools, routeReady, useWizard } from './nav.js';
import { forgetTrip, useTrip } from './trip.js';
import { modelFor } from './models.js';
import { forgetPlace } from './discover.js';
import { cancelMeet, meetNode, proposeMeet } from './meet.js';
import { hideMe, iAmAt, mateText, matesOnMap } from './whereabouts.js';
import { onward, useOnward } from './onward.js';
import { QuantumBanner } from './quantum.js';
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
  const at = useFocus();
  const { path, selected, trip: watching } = at;
  const [pick, setPick] = useState(null); // the favorite tapped: { id, at }, at: what the map showed then
  const trip = useTrip();
  const next = useOnward();
  const [paused, setPaused] = useState(() => localStorage.getItem(PAUSE_KEY) === '1');
  const nav = state.nav;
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
  const quantum = state.snapshot?.vehicle?.quantum;
  const destination = quantum?.destination ?? null;
  const tools = favoriteTools(connection, nav, catalog, here);
  const dest = useMemo(() => catalog?.target(quantum).node?.id ?? null, [catalog, destination, quantum?.destinationId]);
  const favorites = useMemo(
    () => new Set(catalog ? catalog.nodes.filter(tools.isFavorite).map((n) => n.id) : []),
    [catalog, nav?.destinations],
  );

  // The player's ships, at the last place known. The one flown is where the player is.
  const { ships, flown: aboard } = state.fleet ?? {};
  const parked = useMemo(() => {
    const places = new Map();
    for (const ship of ships ?? []) {
      const at = ship.id !== aboard?.id && ship.seen?.place.length ? catalog?.locate(ship.seen.place) : null;
      if (at) places.set(at.id, [...(places.get(at.id) ?? []), ship]);
    }
    return places;
  }, [catalog, ships, aboard?.id]);
  const fleet = useMemo(() => new Set(parked.keys()), [parked]);

  // The members of the group, where they said they are. The names only change with what is shown.
  const mates = useMemo(() => matesOnMap(catalog, state.online), [catalog, state.online]);
  const matesKey = JSON.stringify([...mates]);

  useEffect(() => map.current?.setCatalog(catalog), [catalog]);
  useEffect(() => {
    map.current?.update({ view, selected: picked, here, dest, favorites, fleet, mates, paused, trip, watching });
  }, [catalog, view, picked, here, dest, favorites, fleet, paused, trip?.from, trip?.to, trip?.view, trip?.phase, watching, matesKey]);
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
  // The favorite tapped stays chosen while its card is up: the card of its place, or one of its own when the
  // catalog doesn't know the place (until the map shows something else).
  const picking = pick && tools.favorites.find((d) => d.id === pick.id);
  const place = picking ? tools.placeOf(picking) : null;
  const chosen = picking && (place ? place.id === node?.id : pick.at === at) ? picking : null;
  const show = (n) => {
    const already = n.id === picked || (!selected && n.id === path);
    if (already && !watching) map.current?.recenter(); // the view may have been moved away since
    else focus.show(n);
  };
  /** To where the player is, close up; along with the ship during a jump. */
  const locate = () => {
    const at = here ? catalog.byId.get(here) : null;
    if (trip?.phase === 'traveling') {
      if (watching) map.current?.recenter();
      else focus.trip(trip.view);
    } else if (at) {
      setPick(null);
      map.current?.approach(at.id);
      show(at);
    } else {
      map.current?.recenter();
      connection.showFeedback("Le jeu ne donne pas ta position pour l'instant", true);
    }
  };
  const pickFavorite = (d, n) => {
    if (n) show(n);
    else focus.select(null);
    setPick({ id: d.id, at: focus.get() });
    // Not when it would do nothing: a system, the place where the player is, the route already set.
    const useful = !n || (routable(n) && n.id !== here && n.id !== dest);
    if (directRoute.get() && routeReady(nav) && useful) tools.goFavorite(d);
  };
  /** The card's button. Picking a place on the map or in the search never sends a route. */
  const route = () => {
    if (wizard.missing) { wizard.show(); return; }
    if (chosen) tools.goFavorite(chosen);
    else tools.goPlace(node);
    if (chosen && !place) setPick(null);
  };
  const then = catalog?.byId.get(next?.to) ?? null; // the place beyond the jump point
  // A route sent from here, or one the game reports: it can be cancelled until the jump.
  const routed = quantum?.state !== 'traveling' && (trip ? trip.phase !== 'traveling' : !!(destination || nav?.route));
  // The jump under way, with the time left. A route only plotted has its own note.
  const jump = quantum?.state === 'traveling' || (quantum?.state === 'aligning' && trip?.phase === 'aligning') ? quantum : null;
  const cancel = () => (wizard.missing || !nav.calibrated.cancel ? wizard.show() : cancelRoute(connection));
  // In a group, a place can be where everyone meets.
  const group = state.online?.connected ? state.online.group : null;
  const meeting = !!node && !!group?.meet && meetNode(catalog, group.meet)?.id === node.id;
  const onMeet = group && node && routable(node) ? () => (meeting ? cancelMeet(connection) : proposeMeet(connection, catalog, node)) : null;
  const around = (node && mates.get(node.id)) ?? [], standing = around.some((m) => m.me && !m.going);
  const onHere = group && node && routable(node) ? () => (standing ? hideMe(connection) : iAmAt(connection, catalog, node)) : null;
  const canRoute = !!nav && nav.driver !== 'unavailable' && !nav.running;

  return html`
    <section class="viewport starmap">
      <div class="canvas" ref=${container}></div>
      ${!catalog && html`
        <div class="empty">
          <${Icon} name="planet" className="big" /><br />
          ${state.catalog?.state === 'loading' ? 'Téléchargement de la Star Map…' : 'Star Map indisponible : StarOS n’a pas pu télécharger le catalogue UEX. Vérifie que le PC a accès à internet, puis actualise (en haut à droite).'}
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
        <button class="sm-btn" aria-label="Aller à ma position" onClick=${locate}>⌖</button>
      </div>
      <div class="sm-bottom">
        <div class="sm-above">
          ${chosen && !place ? html`<${FavoriteCard} favorite=${chosen} canRoute=${canRoute} onRoute=${route} onClose=${() => setPick(null)} />`
            : node && html`<${PlaceCard} catalog=${catalog} node=${node} tools=${tools} canRoute=${canRoute} onRoute=${route} here=${node.id === here} dest=${node.id === dest} ships=${parked.get(node.id)} world=${!picked} meeting=${meeting} onMeet=${onMeet} mates=${around} standing=${standing} onHere=${onHere}
                                       onForget=${node.mine && (() => { forgetPlace(connection, node); focus.select(null); })} />`}
          <div class="sm-notes">
            ${nav?.running && html`<p class="sm-note running">Macro en cours : ne touche ni la souris ni le clavier du PC.</p>`}
            ${nav?.driver === 'unavailable' && html`<p class="sm-note">Tracer une route demande que StarOS tourne sur le PC Windows du jeu.</p>`}
            ${jump ? html`
              <button class="sm-jump" disabled=${watching || !trip} onClick=${() => focus.trip(trip.view)}>
                <${QuantumBanner} quantum=${jump} />
                ${trip && !watching && html`<small>Voir le trajet ›</small>`}
              </button>`
              : trip ? html`
              <div class="sm-note dest">
                <button disabled=${watching} onClick=${() => focus.trip(trip.view)}>
                  ${PHASES[trip.phase]} <b>${catalog?.byId.get(trip.to)?.name}</b>${!watching && ' · Voir le trajet ›'}
                </button>
                ${trip.phase === 'planned' && html`<button class="x" aria-label="Effacer le trajet de la carte" onClick=${forgetTrip}>✕</button>`}
              </div>`
              : (destination || nav?.route) && html`<p class="sm-note dest">${destination ? 'Destination quantum' : 'Route vers'} <b>${destination ?? nav.route}</b></p>`}
            ${routed && html`<button class="sm-note cancel" disabled=${!canRoute} onClick=${cancel}>Annuler la route</button>`}
            ${then && html`
              <div class="sm-note dest">
                <button onClick=${() => show(then)}>Ensuite <b>${then.name}</b></button>
                <button class="x" aria-label="Oublier la suite du trajet" onClick=${onward.clear}>✕</button>
              </div>`}
            ${wizard.missing && html`<button class="sm-note setup" onClick=${wizard.show}>Navigation à configurer <b>Configurer ›</b></button>`}
          </div>
        </div>
        ${nav && html`<${FavoritesBar} tools=${tools} current=${destination} chosen=${chosen?.id} onPick=${pickFavorite} connection=${connection} />`}
      </div>
      ${wizard.open && nav && html`<${SetupWizard} nav=${nav} connection=${connection} onClose=${wizard.close} />`}
    </section>`;
}

/** The place picked: where it is, and what can be done with it. */
function PlaceCard({ catalog, node, tools, canRoute, onRoute, here, dest, ships, world, meeting, onMeet, mates, standing, onHere, onForget }) {
  const via = routable(node) ? tools.via(node) : null;
  const [asking, setAsking] = useState(null); // the place whose removal waits for a second tap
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
      ${(here || dest || ships || node.alias || meeting || mates.length > 0) && html`
        <div class="sm-badges">
          ${here && html`<span class="badge here">Vous êtes ici</span>`}
          ${dest && html`<span class="badge dest">Destination quantum</span>`}
          ${meeting && html`<span class="badge meet">Rendez-vous du groupe</span>`}
          ${mates.map((m) => html`<span class="badge mate" key=${m.name}>${mateText(m)}</span>`)}
          ${ships?.map((s) => html`<span class="badge fleet" key=${s.id}>${s.nickname || s.name} · ${ago(s.seen.at / 1000)}</span>`)}
          ${node.alias && html`<span class="badge">${node.alias}</span>`}
        </div>`}
      ${via && html`
        <p class="sm-via">Dans le système <b>${via.system.name}</b> : ${via.gate
          ? html`passe d'abord par <b>${via.gate.name}</b>${via.gate.gateway !== via.system.name && html` (vers ${via.gate.gateway})`}.`
          : "aucun portail connu depuis ton système."}</p>`}
      <div class="sm-card-actions">
        ${routable(node) && html`
          <button class="mode on" disabled=${!canRoute} onClick=${onRoute}>
            <${Icon} name="route" /> ${via?.gate ? 'Route vers le portail' : 'Tracer la route'}
          </button>`}
        ${folder && !world && html`<button class="mode" onClick=${() => focus.open(node.id)}>Ouvrir · ${catalog.below.get(node.id)}</button>`}
        <button class="mode star ${favorite ? 'on-star' : ''}" aria-pressed=${favorite} onClick=${() => tools.toggleFavorite(node)}>
          <${Icon} name=${favorite ? 'star-on' : 'star'} /> ${favorite ? 'Favori' : 'Ajouter'}
        </button>
        ${onMeet && html`<button class="mode ${meeting ? 'on-star' : ''}" onClick=${onMeet}><${Icon} name="group" /> ${meeting ? 'Annuler le rendez-vous' : 'Rendez-vous'}</button>`}
        ${onHere && html`<button class="mode ${standing ? 'on-star' : ''}" onClick=${onHere}><${Icon} name="pin" /> ${standing ? 'Ne plus afficher' : 'Je suis ici'}</button>`}
        ${onForget && html`
          <button class="mode place-drop" onClick=${() => (asking === node.id ? onForget() : setAsking(node.id))}>
            <${Icon} name="trash" /> ${asking === node.id ? 'Confirmer' : 'Retirer'}
          </button>`}
      </div>
    </div>`;
}

/** A favorite the catalog doesn't know: typed by hand, or no catalog yet. */
function FavoriteCard({ favorite, canRoute, onRoute, onClose }) {
  return html`
    <div class="sm-card">
      <div class="sm-card-head">
        <${Icon} name="pin" />
        <div>
          <b>${favorite.name}</b>
          <small>${favorite.query ? `Recherche dans la Star Map : ${favorite.query}` : 'Lieu absent du catalogue : pas de position sur la carte'}</small>
        </div>
        <button class="close" aria-label="Fermer" onClick=${onClose}>✕</button>
      </div>
      <div class="sm-card-actions">
        <button class="mode on" disabled=${!canRoute} onClick=${onRoute}><${Icon} name="route" /> Tracer la route</button>
      </div>
    </div>`;
}
