// Where the members of the group are, on the map and the Groupe page. The licence of the game's SDK keeps the
// telemetry on the player's PC: what is shared is always a place the player picked in StarOS (a route plotted
// from the app, or « Je suis ici » on the map), and only on a tap. What the game says stays on this device: it
// only decides when to ask « Tu y es ? ».

import { h } from './vendor/preact.js';
import { useEffect, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { ago, routable, useCatalog } from './explorer.js';
import { meetNode, spot } from './meet.js';
import { favoriteTools, routeReady } from './nav.js';
import { offer, useOffer } from './offer.js';

const html = htm.bind(h);
/** Like on the server, which tells nobody when the time comes. */
const FORGET_MS = 2 * 3600_000;
/** A route plotted longer ago isn't asked about. */
const FRESH_MS = 10 * 60_000;

const current = (place) => (place && Date.now() - place.at < FORGET_MS ? place : null);
export const placeOf = (member) => current(member?.place);
const myself = (online) => online?.group?.members.find((m) => m.id === online.me?.id) ?? null;

const send = (connection, place, done) => connection.request('placeShow', { place }, done);
export const goingTo = (connection, catalog, node) => send(connection, { ...spot(catalog, node), going: true }, `Ton groupe voit que tu vas à ${node.name}`);
export const iAmAt = (connection, catalog, node) => send(connection, { ...spot(catalog, node), going: false }, `Ton groupe te voit à ${node.name}`);
export const hideMe = (connection) => send(connection, null, 'Ton groupe ne voit plus où tu es');

/** The members at a place of this PC's map, this player included: Map of node id → [{ name, going, at, me }]. */
export function matesOnMap(catalog, online) {
  const places = new Map();
  for (const m of catalog && online?.connected ? online.group?.members ?? [] : []) {
    const place = placeOf(m), node = meetNode(catalog, place);
    if (node) places.set(node.id, [...(places.get(node.id) ?? []), { name: m.name, going: place.going, at: place.at, me: m.id === online.me?.id }]);
  }
  return places;
}

/** "Ada est ici · il y a 5 min", on the card of a place. */
export const mateText = ({ name, going, at, me }) => [me ? (going ? 'Tu y vas' : 'Ton groupe te voit ici') : going ? `${name} y va` : `${name} est ici`, ago(at / 1000)].join(' · ');

const inside = (catalog, here, node) => !!here && !!node && catalog.path(here).some((n) => n.id === node.id);

/** The questions, on any page and one at a time; and a word when another member moves. */
export function WhereAsk({ state, connection }) {
  const { online } = state, group = online?.connected ? online.group : null;
  const catalog = useCatalog(state.catalog);
  const wish = useOffer();
  const [passed, setPassed] = useState(null); // the question put aside: 'at' or 'left', then which place
  const been = useRef(null); // the place shown where the game has seen the player since
  const mine = placeOf(myself(online)), shown = meetNode(catalog, mine);
  const here = catalog?.locate(state.snapshot?.pilot?.location)?.id ?? null;
  const there = inside(catalog, here, shown);
  const key = mine ? `${mine.name}|${Math.round(mine.at / 60_000)}` : null;
  if (there) been.current = mine.name;
  else if (been.current !== mine?.name) been.current = null;

  const others = useRef(null);
  useEffect(() => {
    const before = others.current;
    others.current = group ? new Map(group.members.map((m) => [m.id, placeOf(m)])) : null;
    if (!before || !group) return;
    for (const m of group.members) {
      const now = placeOf(m), was = before.get(m.id);
      if (m.id === online.me?.id || !now || !before.has(m.id) || (was?.name === now.name && was.going === now.going)) continue;
      connection.showFeedback(now.going ? `${m.name} va à ${now.name}` : `${m.name} est à ${now.name}`, false);
    }
  }, [group]);

  // The route was cancelled in StarOS: the player doesn't go there any more.
  useEffect(() => {
    if (!wish?.cancelled) return;
    offer.clear();
    if (group && mine?.going) hideMe(connection);
  }, [wish?.cancelled]);

  if (!group || !catalog) return null;
  const goal = wish?.to && Date.now() - wish.at < FRESH_MS ? catalog.byId.get(wish.to) : null;
  if (goal && goal.id !== shown?.id && offer.enabled()) {
    return html`<${Ask} icon="group" small=${`Groupe · ${group.name}`} title=${`Dire que tu vas à ${goal.name} ?`} text=${"Ton groupe le verra sur la carte et pourra te rejoindre."}
      no=${"Non"} yes=${"Oui"} onNo=${offer.clear} onYes=${() => { offer.clear(); goingTo(connection, catalog, goal); }} />`;
  }
  if (mine?.going && there && passed !== 'at' + key) {
    return html`<${Ask} icon="pin" small=${`Groupe · ${group.name}`} title=${`Tu es à ${shown.name} ?`} text=${"Ton groupe voit encore que tu y vas."}
      no=${"Pas encore"} yes=${"Oui, j'y suis"} onNo=${() => setPassed('at' + key)} onYes=${() => iAmAt(connection, catalog, shown)} />`;
  }
  if (mine && !mine.going && here && !there && been.current === mine.name && passed !== 'left' + key) {
    return html`<${Ask} icon="pin" small=${`Groupe · ${group.name}`} title=${`Tu as quitté ${mine.name} ?`} text=${"Ton groupe te voit encore là-bas. Pour montrer ton nouveau lieu, touche-le sur la carte puis « Je suis ici »."}
      no=${"Laisser"} yes=${"Ne plus afficher"} onNo=${() => setPassed('left' + key)} onYes=${() => hideMe(connection)} />`;
  }
  return null;
}

function Ask({ icon, small, title, text, no, yes, onNo, onYes }) {
  return html`
    <section class="place-ask" role="dialog" aria-label=${title}>
      <header><${Icon} name=${icon} /><div><small>${small}</small><b>${title}</b></div></header>
      <p>${text}</p>
      <footer><button class="mode" onClick=${onNo}>${no}</button><button class="mode on" onClick=${onYes}>${yes}</button></footer>
    </section>`;
}

/** On the Groupe page: where this player is shown, then the others, each with the route to them. */
export function WhereRows({ state, connection, onMap }) {
  const { online, nav, snapshot } = state, catalog = useCatalog(state.catalog);
  const here = catalog?.locate(snapshot?.pilot?.location)?.id ?? null;
  const tools = favoriteTools(connection, nav, catalog, here);
  const me = myself(online), mine = placeOf(me);
  const others = online.group.members.filter((m) => m !== me && placeOf(m));
  return html`
    <div class="sq-where">
      ${others.map((m) => {
        const place = placeOf(m), node = meetNode(catalog, place);
        const text = place.going ? `Va à ${place.name}` : `Est à ${place.name}`;
        return html`<div class="sq-meet" key=${m.id}><${Icon} name=${place.going ? 'route' : 'pin'} /><span><b>${m.name}</b><small>${text} · ${ago(place.at / 1000)}</small></span>
          ${node && routable(node) && node.id !== here && html`<button class="mode on" disabled=${!routeReady(nav)} onClick=${() => tools.goPlace(node)}>${tools.via(node)?.gate ? 'Route vers le portail' : 'Rejoindre'}</button>`}</div>`;
      })}
      ${mine ? html`<div class="sq-meet"><${Icon} name=${mine.going ? 'route' : 'pin'} /><span><b>Toi</b><small>${mine.going ? `Tu vas à ${mine.name}` : `Tu es à ${mine.name}`} · ${ago(mine.at / 1000)}</small></span>
          <button class="mode" aria-label="Ne plus afficher où je suis" onClick=${() => hideMe(connection)}>✕</button></div>`
        : html`<div class="sq-meet none"><${Icon} name="pin" /><span><b>Ton groupe ne voit pas où tu es</b><small>Touche ton lieu sur la carte, puis « Je suis ici »</small></span>
          <button class="mode" onClick=${onMap}>Carte</button></div>`}
    </div>`;
}
