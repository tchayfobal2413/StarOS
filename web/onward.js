// A place in another system: the game only plots a route to the jump point. The place is kept here and
// offered again once the player is through. Nothing is sent without a tap.

import { h } from './vendor/preact.js';
import { useEffect, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { useCatalog } from './explorer.js';
import { favoriteTools, routeReady } from './nav.js';

const html = htm.bind(h);
const KEY = 'staros.onward';
const FORGET_MS = 6 * 3600_000;

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const listeners = new Set();
let goal = load(); // { to, from: the system the last route was sent in, at }

function put(next) {
  goal = next;
  try { if (next) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY); } catch { /* private browsing */ }
  listeners.forEach((fn) => fn(next));
}

export const onward = {
  set: ({ to, from }) => put({ to, from, at: Date.now() }),
  clear: () => { if (goal) put(null); },
};

export function useOnward() {
  const [value, setValue] = useState(goal);
  useEffect(() => {
    listeners.add(setValue);
    setValue(goal);
    return () => listeners.delete(setValue);
  }, []);
  return value && Date.now() - value.at < FORGET_MS ? value : null;
}

/** Through the jump point: offers the next leg, on any page. */
export function Onward({ state, connection }) {
  const next = useOnward();
  const catalog = useCatalog(state.catalog);
  const here = next && catalog ? catalog.locate(state.snapshot?.pilot?.location)?.id ?? null : null;
  const node = next && catalog ? catalog.byId.get(next.to) : null;
  const system = here ? catalog.systemOf(here) : null;
  const there = node && here && catalog.path(here).some((n) => n.id === node.id);
  useEffect(() => { if (there) onward.clear(); }, [there]);
  // While the macro plots the route, the question is already answered.
  if (!node || !system || there || system.id === next.from || state.nav?.running || state.snapshot?.vehicle?.quantum?.state === 'traveling') return null;
  const tools = favoriteTools(connection, state.nav, catalog, here), gate = tools.via(node)?.gate;
  return html`
    <section class="place-ask" role="dialog" aria-label="Suite du trajet">
      <header>
        <${Icon} name="route" />
        <div><small>Tu es dans le système ${system.name}</small><b>Continuer vers ${node.name} ?</b></div>
      </header>
      ${gate && html`<p>Prochaine étape : <b>${gate.name}</b>.</p>`}
      <footer>
        <button class="mode" onClick=${onward.clear}>Arrêter là</button>
        <button class="mode on" disabled=${!routeReady(state.nav)} onClick=${() => tools.goPlace(node)}>${gate ? 'Route vers le portail' : 'Tracer la route'}</button>
      </footer>
    </section>`;
}
