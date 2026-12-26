// The meeting place of the group: a member picks it on the map, the others plot their own route with a tap.
// Shared through the StarOS server by its names (bridge/src/online.rs), never where anyone is.

import { h } from './vendor/preact.js';
import { useEffect, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { ago, routable, useCatalog } from './explorer.js';
import { favoriteTools, routeReady } from './nav.js';

const html = htm.bind(h);
const KEY = 'staros.meetSeen';
/** Older ones no longer pop up; they stay on the Groupe page. */
const FRESH_MS = 3 * 3600_000;

/** The place of this PC's map it stands for, or null. */
export function meetNode(catalog, meet) {
  if (!catalog || !meet) return null;
  const world = catalog.locate([meet.system, meet.parent]);
  return catalog.find(meet.name, world?.id ?? null);
}

/** A place by its names, for the others' maps. */
export const spot = (catalog, node) => {
  const path = catalog.path(node.id);
  return { name: node.name, parent: (path.at(-2) ?? path[0]).name, system: path[0].name };
};

export const proposeMeet = (connection, catalog, node) => connection.request('groupMeet', { place: spot(catalog, node) }, `Rendez-vous à ${node.name} proposé au groupe`);
export const cancelMeet = (connection) => connection.request('groupMeet', { place: null }, 'Rendez-vous annulé');

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
/** The same proposal: its time moves a little when the clocks are compared again. */
const same = (a, b) => !!a && !!b && a.name === b.name && Math.abs(a.at - b.at) < 10_000;

/** What the route to it needs, for the pop-up and the Groupe page. */
function useMeet(state, connection) {
  const catalog = useCatalog(state.catalog), meet = state.online?.group?.meet ?? null;
  const node = meetNode(catalog, meet), here = catalog?.locate(state.snapshot?.pilot?.location)?.id ?? null;
  const tools = favoriteTools(connection, state.nav, catalog, here);
  return { meet, node, there: !!node && node.id === here, gate: node && tools.via(node)?.gate, can: !!node && routable(node) && routeReady(state.nav), go: () => tools.goPlace(node) };
}

/** Another member proposes a place: asked once on this device, on any page. */
export function MeetAsk({ state, connection }) {
  const { meet, node, there, gate, can, go } = useMeet(state, connection);
  const [seen, setSeen] = useState(load);
  const { online } = state;
  // Refused by a server that doesn't know them: the one who tapped has to know.
  const error = useRef(online?.error);
  useEffect(() => {
    if (online?.error && online.error !== error.current && online.error.startsWith('Rendez-vous')) connection.showFeedback(online.error, true);
    error.current = online?.error;
  }, [online?.error]);
  if (!meet?.by || meet.by === online.me?.name || same(seen, meet) || Date.now() - meet.at > FRESH_MS || there) return null;
  const done = () => {
    const value = { name: meet.name, at: meet.at };
    try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* private browsing */ }
    setSeen(value);
  };
  return html`
    <section class="place-ask" role="dialog" aria-label="Rendez-vous du groupe">
      <header>
        <${Icon} name="group" />
        <div><small>${meet.by} propose un rendez-vous</small><b>${meet.name}</b><small>${[...new Set([meet.parent, meet.system])].join(' · ')}</small></div>
        <button class="close" aria-label="Plus tard" onClick=${done}>✕</button>
      </header>
      ${!node && html`<p>Ta carte ne connaît pas ce lieu : cherche-le dans la Star Map du jeu.</p>`}
      <footer>
        <button class="mode" onClick=${done}>Plus tard</button>
        ${node && html`<button class="mode on" disabled=${!can} onClick=${() => { done(); go(); }}>${gate ? 'Route vers le portail' : 'Tracer la route'}</button>`}
      </footer>
    </section>`;
}

/** On the Groupe page. */
export function MeetRow({ state, connection, onMap }) {
  const { meet, node, there, gate, can, go } = useMeet(state, connection);
  if (!meet) return html`
    <div class="sq-meet none"><${Icon} name="pin" /><span><b>Aucun rendez-vous</b><small>Choisis un lieu sur la carte, puis « Rendez-vous »</small></span>
      <button class="mode" onClick=${onMap}>Carte</button></div>`;
  return html`
    <div class="sq-meet"><${Icon} name="pin" /><span><b>${meet.name}</b><small>${there ? 'Tu y es' : [meet.by && `Proposé par ${meet.by}`, ago(meet.at / 1000)].filter(Boolean).join(' · ')}</small></span>
      ${!there && html`<button class="mode on" disabled=${!can} onClick=${go}>${gate ? 'Route vers le portail' : 'Tracer la route'}</button>`}
      <button class="mode" aria-label="Annuler le rendez-vous" onClick=${() => cancelMeet(connection)}>✕</button></div>`;
}
