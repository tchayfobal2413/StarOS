// Routes and favorites: « Tracer la route » asks the bridge to plot the route in the game's Star Map (see
// bridge/src/nav.rs: it replays the player's inputs, as set up in the wizard below). The favorites
// are kept on the PC, so every device sees the same ones. The Carte page itself is mapview.js.

import { h, render } from './vendor/preact.js';
import { useEffect, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { viewResetAction } from './actions.js';
import { KINDS, compact, isFolder } from './explorer.js';
import { offer } from './offer.js';
import { forgetTrip, plotted } from './trip.js';
import { onward } from './onward.js';
import { SIZES, TileRow } from './tiles.js';
import { useTileEdit } from './tile-edit.js';
import { keyLabel } from './keys.js';
const html = htm.bind(h);

export const SPEEDS = [[0.7, 'Rapide'], [1, 'Normale'], [1.5, 'Lente'], [2.5, 'Très lente']];
/** The two positions the macro clicks to plot a route, taught once in the wizard; cancelling one needs its own. */
export const POINTS = ['search', 'result'];

const DIRECT_KEY = 'staros.favDirect';
/** Whether a tap on a favorite plots the route at once, on this device; off, it only shows the place. */
export const directRoute = {
  get: () => { try { return localStorage.getItem(DIRECT_KEY) !== '0'; } catch { return true; } },
  set: (on) => { try { localStorage.setItem(DIRECT_KEY, on ? '1' : '0'); } catch { /* private browsing */ } },
};

const norm = (text) => (text ?? '').trim().toLowerCase();

/** Whether the game's current quantum destination is this shortcut. */
function isCurrent(destination, current) {
  const c = norm(current);
  if (!c) return false;
  const name = norm(destination.name);
  const query = norm(destination.query) || name;
  return c === name || c.includes(query) || name.includes(c);
}

/**
 * What the view reset button does, or null to hide it: the game's action if it has one, else the
 * bridge presses the shortcut on the PC (F4 + numpad * by default, set in the macro settings).
 */
export function viewReset(connection, nav, actions) {
  const action = viewResetAction(actions);
  if (action) return () => connection.trigger(action);
  if (nav && nav.driver !== 'unavailable') return () => connection.request('viewReset', {});
  return null;
}

/** The macro can plot a route now: on the PC, set up, and not already busy. */
export const routeReady = (nav) => !!nav && nav.driver !== 'unavailable' && POINTS.every((id) => nav.calibrated[id]) && !nav.running;

const bare = (name) => compact(name.replace(/ \([^)]*\)$/, ''));

/** Favorites (kept on the PC) seen from the catalog: is a place starred, star it, plot a route to it. */
export function favoriteTools(connection, nav, catalog, here = null) {
  const favorites = nav?.destinations ?? [];
  // Favorites added by hand (before the catalog) match by name, so they aren't added twice.
  const matches = (d, node) => d.node === node.id || (!d.node && [node.name, node.alias].some((n) => n && compact(n) === compact(d.name)));
  const isFavorite = (node) => favorites.some((d) => matches(d, node));
  const toggleFavorite = (node) => {
    const added = !isFavorite(node);
    const list = added
      ? [...favorites, { id: null, name: node.name, query: node.search ?? '', node: node.id, folder: !!catalog && isFolder(catalog, node) }]
      : favorites.filter((d) => !matches(d, node));
    connection.request('navSave', { destinations: list }, added ? `${node.name} ajouté aux favoris` : `${node.name} retiré des favoris`);
  };
  const via = (node) => (catalog && node ? catalog.via(here, node) : null);
  /**
   * Plots the route in the game, and shows the trip on the map. The game has no route to another system:
   * the one sent leads to the jump point, and the place itself is kept for once through it (onward.js).
   * `own` false: the place comes from the game, not from the player, so telling the group isn't offered.
   */
  const goPlace = async (node, own = true) => {
    const gate = via(node)?.gate;
    if (!gate) {
      const direct = connection.request('navGoPlace', { node: node.id }, `Route vers ${node.name} envoyée`);
      plotted(node, direct);
      if ((await direct)?.outcome === 'ok') { onward.clear(); if (own) offer.picked(node); }
      return;
    }
    const sent = connection.request('navGoPlace', { node: gate.id }, `Route vers ${gate.name} envoyée, pour ${node.name}`);
    plotted(gate, sent);
    if ((await sent)?.outcome !== 'ok') return;
    onward.set({ to: node.id, from: catalog.systemOf(here).id });
    if (own) offer.picked(node);
  };
  /** The same for a favorite: the text typed in the game is its own, which the player may have changed. */
  const goFavorite = (d) => {
    const node = placeOf(d);
    // Its name is the catalog's: that one knows how the game spells it.
    const plain = node && (d.query ? d.query === node.search : [node.name, ...(node.names ?? [])].some((n) => bare(n) === bare(d.name)));
    if (node && (d.folder || plain || via(node)?.gate)) return goPlace(node);
    onward.clear();
    const sent = connection.request('navGo', { destination: d.id }, `Route vers ${d.name} envoyée`);
    if (node) sent.then((reply) => { if (reply?.outcome === 'ok') offer.picked(node); });
    return plotted(node, sent);
  };
  /** The place of the catalog a favorite stands for; one typed by hand is looked up by its name. */
  const placeOf = (d) => (catalog ? catalog.byId.get(d.node) ?? catalog.find(d.name) ?? catalog.find(d.query) : null);
  return { favorites, isFavorite, toggleFavorite, goPlace, goFavorite, placeOf, via };
}

/** Cancels the route in the game, by the player's tap; the map and the next leg forget it too. */
export async function cancelRoute(connection) {
  const reply = await connection.request('navCancel', {}, 'Annulation envoyée au jeu');
  if (reply?.outcome !== 'ok') return;
  forgetTrip();
  onward.clear();
  offer.cancelled();
}

/** The setup wizard, for whoever skipped it at the first opening (start.js). */
export function useWizard(nav) {
  const [open, setOpen] = useState(false);
  const missing = !!nav && nav.driver !== 'unavailable' && !POINTS.every((id) => nav.calibrated[id]);
  return { open, missing, show: () => setOpen(true), close: () => setOpen(false) };
}

/** The favorites as the relay keeps them. */
const kept = ({ id, name, query, node, folder, size }) => ({ id, name, query: query ?? '', node: node ?? '', folder: !!folder, ...(size && { size }) });

/**
 * Favorites across the bottom of the map: a tap shows the place, and plots the route to it (directRoute).
 * Arranged like the tiles of the other pages: a long press, then drag, resize or remove (tile-edit.js).
 */
export function FavoritesBar({ tools, current, chosen, onPick, connection }) {
  const edit = useTileEdit({
    list: tools.favorites.map((d) => ({ ...d, shown: true })), source: tools.favorites, drop: true,
    store: (next, done) => connection.request('navSave', { destinations: next.map(kept) }, done),
  });
  useEffect(() => { if (edit.on && !edit.list.length) edit.leave(); }, [edit.on, edit.list.length]);
  if (!edit.list.length) return html`<p class="fav-empty">Aucun favori : touche l'étoile d'un lieu pour l'ajouter ici.</p>`;
  return html`
    <div class="fav-bar" role="group" aria-label="Favoris">
      <${TileRow} edit=${edit} shown=${edit.list} kind="favs" max=${[8, 4]} lines=${[3, 3]} render=${(d) => {
        const node = tools.placeOf(d);
        return html`
          <button class="tile fav-tile ${isCurrent(d, current) ? 'on' : ''} ${d.id === chosen ? 'sel' : ''}"
                  aria-pressed=${d.id === chosen} disabled=${!node && d.folder} onClick=${() => onPick(d, node)}>
            <${Icon} name=${KINDS[node?.kind]?.icon ?? 'pin'} /><b>${d.name}</b>
          </button>`;
      }} />
    </div>`;
}

/** Settings: the favorites, in the order of the Carte page. Each change is saved at once, on the PC. */
export function FavoritesSettings({ nav, connection }) {
  const list = nav.destinations;
  const [edit, setEdit] = useState(null); // { i, name, query }; i = list.length for a new one
  const save = (next, message) => connection.request('navSave',
    { destinations: next.map(kept) }, message);
  // Auto, then the sizes, one after the other.
  const resize = (i) => {
    const sizes = [undefined, ...SIZES.map(([id]) => id)];
    save(list.map((d, j) => (j === i ? { ...d, size: sizes[(sizes.indexOf(d.size ?? undefined) + 1) % sizes.length] } : d)), 'Taille enregistrée');
  };
  const move = (i, by) => {
    const next = [...list];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    save(next, 'Ordre enregistré');
  };
  const apply = async () => {
    const next = [...list];
    const old = list[edit.i], name = edit.name.trim();
    // Without a search text the name is what gets typed in the game: a new name keeps the old one as search text.
    const query = edit.query.trim() || (old && old.name !== name ? old.name : '');
    next[edit.i] = { id: null, node: '', folder: false, ...old, name, query };
    const reply = await save(next, 'Favori enregistré');
    if (reply?.outcome === 'ok') setEdit(null);
  };
  const form = () => html`
    <form class="set-form" onSubmit=${(e) => { e.preventDefault(); apply(); }}>
      <label><span>Nom affiché</span>
        <input value=${edit.name} maxlength="48" placeholder="Everus Harbor" onInput=${(e) => setEdit({ ...edit, name: e.target.value })} /></label>
      <label><span>Texte tapé dans la Star Map</span>
        <input value=${edit.query} maxlength="64" placeholder="Le nom, si vide" onInput=${(e) => setEdit({ ...edit, query: e.target.value })} /></label>
      <div class="set-actions">
        <button type="button" class="mode" onClick=${() => setEdit(null)}>Annuler</button>
        <button type="submit" class="mode on" disabled=${!edit.name.trim()}>Enregistrer</button>
      </div>
    </form>`;
  return html`
    ${list.length === 0 && html`<p class="muted small">Aucun favori : touche l'étoile d'un lieu sur la Star Map.</p>`}
    <ol class="set-list">
      ${list.map((d, i) => html`
        <li key=${d.id}>
          <div class="set-item">
            <span>${d.name}${d.query && html`<small>Recherche : ${d.query}</small>`}</span>
            <button class="mode" aria-label=${`Monter ${d.name}`} disabled=${i === 0 || nav.running} onClick=${() => move(i, -1)}>↑</button>
            <button class="mode" aria-label=${`Descendre ${d.name}`} disabled=${i === list.length - 1 || nav.running} onClick=${() => move(i, 1)}>↓</button>
            <button class="mode set-size" aria-label=${`Taille de ${d.name}`} disabled=${nav.running} onClick=${() => resize(i)}>${SIZES.find(([id]) => id === d.size)?.[1] ?? 'Auto'}</button>
            <button class="mode ${edit?.i === i ? 'on' : ''}" aria-label=${`Renommer ${d.name}`} disabled=${nav.running}
                    onClick=${() => setEdit(edit?.i === i ? null : { i, name: d.name, query: d.query ?? '' })}><${Icon} name="edit" /></button>
            <button class="mode danger" aria-label=${`Supprimer ${d.name}`} disabled=${nav.running}
                    onClick=${() => { setEdit(null); save(list.filter((_, j) => j !== i), `${d.name} retiré des favoris`); }}>✕</button>
          </div>
          ${edit?.i === i && form()}
        </li>`)}
    </ol>
    ${edit?.i === list.length ? form() : html`
      <button class="mode wide" disabled=${list.length >= 48 || nav.running} onClick=${() => setEdit({ i: list.length, name: '', query: '' })}>
        + Ajouter un lieu absent de la carte
      </button>`}`;
}

// MARK: - Setup wizard

const STEPS = [
  {
    point: 'search',
    title: 'Le champ de recherche',
    lines: (keys) => [
      html`Sur le PC, ouvre la Star Map (touche <kbd>${keyLabel(keys.openKey)}</kbd>).`,
      html`Place la souris sur le <b>champ de recherche</b>, sans cliquer.`,
      html`Appuie sur <b>Capturer la position</b> ci-dessous.`,
    ],
  },
  {
    point: 'result',
    title: 'Le premier résultat',
    lines: () => [
      html`Dans la recherche, tape un lieu (par exemple <b>Everus</b>).`,
      html`Place la souris sur le <b>premier résultat</b> de la liste, sans cliquer.`,
      html`Appuie sur <b>Capturer la position</b>.`,
    ],
  },
  {
    point: 'cancel',
    title: 'Annuler la route',
    optional: true,
    lines: (keys) => [
      html`Trace une route dans le jeu (touche <kbd>${keyLabel(keys.routeKey)}</kbd> sur un lieu), puis ferme et rouvre la Star Map.`,
      html`Place la souris sur le <b>bouton du jeu qui annule la route</b>, sans cliquer.`,
      html`Appuie sur <b>Capturer la position</b>.`,
    ],
  },
];
const CANCEL_STEP = STEPS.findIndex((s) => s.point === 'cancel');

/** Schematic Star Map with the zone of the current step lit, so the player knows where to point. */
function MapSketch({ step }) {
  return html`
    <div class="sketch" aria-hidden="true">
      <div class="sketch-search ${step === 0 ? 'lit' : ''}"><span>Rechercher…</span>${step === 0 && html`<i class="cursor"></i>`}</div>
      <div class="sketch-results ${step === 1 ? 'show' : ''}">
        <div class="sketch-result ${step === 1 ? 'lit' : ''}">Everus Harbor${step === 1 && html`<i class="cursor"></i>`}</div>
        <div class="sketch-result">Everus Harbor (Hurston)</div>
      </div>
      <div class="sketch-planet"></div>
      <div class="sketch-planet small"></div>
      ${step === CANCEL_STEP && html`<div class="sketch-cancel lit">Annuler la route<i class="cursor"></i></div>`}
    </div>`;
}

/**
 * Draws its children at the end of <body>, above everything. Inside the right column, iPad Safari
 * kept the wizard under the 3D Star Map (the scrolling column traps it in its own layer).
 */
export function Portal({ children }) {
  const host = useRef(null);
  if (!host.current) {
    host.current = document.createElement('div');
    host.current.className = 'portal';
  }
  useEffect(() => {
    document.body.appendChild(host.current);
    return () => {
      render(null, host.current);
      host.current.remove();
    };
  }, []);
  useEffect(() => render(children, host.current));
  return null;
}

export function SetupWizard({ nav, connection, inline = false, onClose, onDone = onClose }) {
  const s = nav.settings;
  // Set up before the last step existed: straight to it.
  const [step, setStep] = useState(() => (POINTS.every((id) => nav.calibrated[id]) && !nav.calibrated.cancel ? CANCEL_STEP : 0));
  const [busy, setBusy] = useState(false);
  const done = step >= STEPS.length;
  const first = nav.destinations[0];

  const capture = async () => {
    setBusy(true);
    const reply = await connection.request('navCalibrate', { point: STEPS[step].point });
    setBusy(false);
    if (reply?.outcome === 'ok') setStep(step + 1);
  };
  const test = () => {
    connection.request('navGo', { destination: first.id }, `Route vers ${first.name} envoyée`);
    onDone();
  };

  const steps = html`
        <ol class="stepper">
          ${[...STEPS.map((x) => x.title), 'Prêt'].map((label, i) => html`
            <li class="${i < step ? 'done' : ''} ${i === step ? 'current' : ''}">
              <span>${i < step ? '✓' : i + 1}</span><small>${label}</small>
            </li>`)}
        </ol>
        ${!done ? html`
          <div class="modal-body">
            <${MapSketch} step=${step} />
            <div class="instructions">
              <h3>${`Étape ${step + 1} sur ${STEPS.length}`} · ${STEPS[step].title}</h3>
              <ol>${STEPS[step].lines(s).map((line) => html`<li>${line}</li>`)}</ol>
              <p class="muted small">La position est enregistrée par rapport à la fenêtre du jeu : Star Citizen doit être au premier plan sur le PC.</p>
            </div>
          </div>
          <div class="modal-foot">
            <button class="mode" onClick=${() => (step === 0 ? onClose() : setStep(step - 1))}>${step === 0 ? 'Plus tard' : 'Précédent'}</button>
            ${(STEPS[step].optional || inline) && html`<button class="mode" onClick=${() => (STEPS[step].optional ? setStep(step + 1) : onDone())}>Passer</button>`}
            <button class="mode on primary" disabled=${busy || nav.running} onClick=${capture}>
              ${busy ? 'Capture…' : 'Capturer la position'}
            </button>
          </div>` : html`
          <div class="modal-body done">
            <div class="ready"><span>✓</span></div>
            <div class="instructions">
              <h3>C'est prêt !</h3>
              <p>Un appui sur une destination ouvre la Star Map, cherche le lieu, sélectionne le premier résultat puis appuie sur la touche itinéraire pour tracer la route.</p>
              <p class="muted small">Touches utilisées : Star Map <kbd>${keyLabel(s.openKey)}</kbd>, itinéraire <kbd>${keyLabel(s.routeKey)}</kbd> <span>Elles se changent dans Réglages, Touches et voix.</span></p>
              <p class="muted small">Ferme la Star Map dans le jeu avant de tester : la macro l'ouvre elle-même.</p>
            </div>
          </div>
          <div class="modal-foot compact">
            <button class="mode" onClick=${() => setStep(0)}>Recommencer</button>
            ${first && html`<button class="mode" disabled=${nav.running} onClick=${test}>Tester : ${first.name}</button>`}
            <button class="mode on primary" onClick=${onDone}>${inline ? 'Continuer' : 'Terminer'}</button>
          </div>`}`;
  if (inline) return html`<div class="ob-wizard">${steps}</div>`;
  return html`<${Portal}>
    <div class="modal-backdrop" onClick=${(e) => e.target === e.currentTarget && onClose()}>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="wizard-title">
        <div class="modal-head">
          <h2 id="wizard-title"><${Icon} name="nav" /> Configurer la navigation</h2>
          <button class="close" aria-label="Fermer" onClick=${onClose}>✕</button>
        </div>
        ${steps}
      </div>
    </div>
  <//>`;
}
