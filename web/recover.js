// After a death: where it happened (bridge/src/life.rs), and the route back for the equipment. The route waits
// for the player to be in a ship, and leaves on a tap only.

import { h } from './vendor/preact.js';
import { useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { ago, routable, useCatalog } from './explorer.js';
import { favoriteTools, routeReady } from './nav.js';

const html = htm.bind(h);
const KEY = 'staros.deathSeen';

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };

export function Recover({ state, connection }) {
  const [seen, setSeen] = useState(load); // { at: the death, was: 'later' | 'done' }
  const catalog = useCatalog(state.catalog);
  const death = state.snapshot?.death, vehicle = state.snapshot?.vehicle;
  if (!death) return null;
  const was = seen.at === death.at ? seen.was : null;
  if (was === 'done' || (was === 'later' && !vehicle) || state.nav?.running || vehicle?.quantum?.state === 'traveling') return null;
  const answer = (next) => {
    const value = { at: death.at, was: next };
    try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* private browsing */ }
    setSeen(value);
  };
  const node = catalog?.locate(death.place) ?? null, here = catalog?.locate(state.snapshot.pilot?.location)?.id ?? null;
  const tools = favoriteTools(connection, state.nav, catalog, here), gate = node && tools.via(node)?.gate;
  const can = !!node && routable(node) && node.id !== here;
  const name = death.place.at(-1), around = death.place.slice(0, -1).reverse().join(' · ');
  const go = async () => { answer('done'); await tools.goPlace(node, false); };
  return html`
    <section class="place-ask" role="dialog" aria-label="Retrouver ton équipement">
      <header>
        <${Icon} name="pin" />
        <div><small>Tu es mort ici · ${ago(death.at / 1000)}</small><b>${name}</b>${around && html`<small>${around}</small>`}</div>
        <button class="close" aria-label="Oublier" onClick=${() => answer('done')}>✕</button>
      </header>
      <p>${!can ? 'La carte ne connaît pas ce lieu : StarOS ne peut pas y tracer de route.'
        : vehicle ? 'Ton équipement y est peut-être encore. La route mène au lieu connu le plus proche.'
        : 'Ton équipement y est peut-être encore. StarOS te proposera la route quand tu seras dans un vaisseau.'}</p>
      <footer>
        <button class="mode" onClick=${() => answer('done')}>Oublier</button>
        ${can && (vehicle ? html`<button class="mode on" disabled=${!routeReady(state.nav)} onClick=${go}>${gate ? 'Route vers le portail' : 'Tracer la route'}</button>`
          : html`<button class="mode on" onClick=${() => answer('later')}>D'accord</button>`)}
      </footer>
    </section>`;
}
