// Routes and favorites: one tap asks the bridge to plot the route in the game's Star Map (see
// bridge/src/nav.rs: it replays the player's inputs, as set up in the wizard below). The favorites
// are kept on the PC, so every device sees the same ones. The Nav page itself is mapview.js.

import { h, render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { viewResetAction } from './actions.js';
import { KINDS, compact, isFolder, routable } from './explorer.js';
import { keyLabel } from './keys.js';
const html = htm.bind(h);

export const SPEEDS = [[0.7, 'Rapide'], [1, 'Normale'], [1.5, 'Lente'], [2.5, 'Très lente']];
/** The two positions the macro clicks, taught once in the wizard. */
export const POINTS = ['search', 'result'];
const SETUP_SEEN = 'staros.navSetupSeen';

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

/** Favorites (kept on the PC) seen from the catalog: is a place starred, star it, plot a route to it. */
export function favoriteTools(connection, nav, catalog) {
  const favorites = nav?.destinations ?? [];
  // Favorites added by hand (before the catalog) match by name, so they aren't added twice.
  const matches = (d, node) => d.node === node.id || (!d.node && [node.name, node.alias].some((n) => n && compact(n) === compact(d.name)));
  const isFavorite = (node) => favorites.some((d) => matches(d, node));
  const toggleFavorite = (node) => {
    const added = !isFavorite(node);
    const list = added
      ? [...favorites, { id: null, name: node.name, query: '', node: node.id, folder: !!catalog && isFolder(catalog, node) }]
      : favorites.filter((d) => !matches(d, node));
    connection.request('navSave', { destinations: list }, added ? `${node.name} ajouté aux favoris` : `${node.name} retiré des favoris`);
  };
  const goPlace = (node) => connection.request('navGoPlace', { node: node.id }, `Route vers ${node.name} envoyée`);
  /** The place of the catalog a favorite stands for; one typed by hand is looked up by its name. */
  const placeOf = (d) => (catalog ? catalog.byId.get(d.node) ?? catalog.find(d.name) ?? catalog.find(d.query) : null);
  return { favorites, isFavorite, toggleFavorite, goPlace, placeOf };
}

/** The setup wizard, opened once by itself on a device where the macro was never set up. */
export function useWizard(nav) {
  const [open, setOpen] = useState(false);
  const missing = !!nav && nav.driver !== 'unavailable' && !POINTS.every((id) => nav.calibrated[id]);
  useEffect(() => {
    if (missing && !localStorage.getItem(SETUP_SEEN)) setOpen(true);
  }, [!!nav]);
  const close = () => {
    try { localStorage.setItem(SETUP_SEEN, '1'); } catch { /* private browsing */ }
    setOpen(false);
  };
  return { open, missing, show: () => setOpen(true), close };
}

/** Favorites across the bottom of the map: one tap plots the route and shows the place. */
export function FavoritesBar({ nav, connection, tools, current, onShow }) {
  const canRoute = routeReady(nav);
  const press = (d) => {
    const node = tools.placeOf(d);
    if (node) onShow(node);
    if (!canRoute) return;
    // A starred planet or moon is a place too; a whole system can't be a route.
    if (!d.folder) connection.request('navGo', { destination: d.id }, `Route vers ${d.name} envoyée`);
    else if (node && routable(node)) tools.goPlace(node);
  };
  if (!tools.favorites.length) return html`<p class="fav-empty">Aucun favori : touche l'étoile d'un lieu pour l'ajouter ici.</p>`;
  return html`
    <div class="fav-bar" role="list" aria-label="Favoris">
      ${tools.favorites.map((d) => {
        const node = tools.placeOf(d);
        return html`
          <button key=${d.id} role="listitem" class="fav-tile ${isCurrent(d, current) ? 'on' : ''}" disabled=${!node && !canRoute} onClick=${() => press(d)}>
            <${Icon} name=${KINDS[node?.kind]?.icon ?? 'pin'} /><span>${d.name}</span>
          </button>`;
      })}
    </div>`;
}

/** Settings: the list of favorites, edited as a whole then saved. */
export function FavoritesSettings({ nav, connection }) {
  const [draft, setDraft] = useState(null);
  if (draft) return html`<${Editor} draft=${draft} setDraft=${setDraft} connection=${connection} />`;
  const count = nav.destinations.length;
  return html`
    <section class="panel">
      <h2>Favoris de la Star Map</h2>
      <p class="muted small">Pour ajouter ou retirer un lieu, touche son étoile sur la carte. Ici, tu peux renommer les favoris et changer leur ordre en bas de la page Nav.</p>
      <button class="mode wide" disabled=${nav.running} onClick=${() => setDraft(nav.destinations.map((d) => ({ ...d })))}>
        <${Icon} name="edit" /> Modifier les favoris (${count})
      </button>
    </section>`;
}

/** Add, rename, reorder and delete destinations; saved on the PC. */
function Editor({ draft, setDraft, connection }) {
  const [saving, setSaving] = useState(false);
  const update = (i, patch) => setDraft(draft.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const move = (i, by) => {
    const next = [...draft];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setDraft(next);
  };
  const remove = (i) => setDraft(draft.filter((_, j) => j !== i));
  const add = () => setDraft([...draft, { id: null, name: '', query: '', node: '', folder: false }]);
  const valid = draft.every((d) => d.name.trim());
  const save = async () => {
    setSaving(true);
    const list = draft.map(({ id, name, query, node, folder }) => ({ id, name, query, node: node ?? '', folder: !!folder }));
    const reply = await connection.request('navSave', { destinations: list }, 'Destinations enregistrées');
    setSaving(false);
    if (reply?.outcome === 'ok') setDraft(null);
  };
  return html`
    <section class="panel">
      <h2>Modifier les favoris</h2>
      <p class="muted small">Le nom s'affiche sur le bouton. La recherche est le texte tapé dans la Star Map (laisse vide pour utiliser le nom).</p>
      <div class="dest-edit">
        ${draft.map((d, i) => html`
          <div class="dest-row" key=${d.id ?? `new-${i}`}>
            <div class="dest-fields">
              <input value=${d.name} maxlength="48" placeholder="Nom (ex. Everus Harbor)"
                     onInput=${(e) => update(i, { name: e.target.value })} />
              <input value=${d.query} maxlength="64" placeholder="Recherche (facultatif)"
                     onInput=${(e) => update(i, { query: e.target.value })} />
            </div>
            <div class="dest-tools">
              <button class="mode" aria-label="Monter" disabled=${i === 0} onClick=${() => move(i, -1)}>▲</button>
              <button class="mode" aria-label="Descendre" disabled=${i === draft.length - 1} onClick=${() => move(i, 1)}>▼</button>
              <button class="mode danger" aria-label="Supprimer" onClick=${() => remove(i)}>✕</button>
            </div>
          </div>`)}
      </div>
      <button class="mode wide" disabled=${draft.length >= 48} onClick=${add}>+ Ajouter un lieu à la main</button>
      <div class="grid">
        <button class="mode" onClick=${() => setDraft(null)}>Annuler</button>
        <button class="mode on" disabled=${!valid || saving} onClick=${save}>Enregistrer</button>
      </div>
    </section>`;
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
];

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

export function SetupWizard({ nav, connection, onClose }) {
  const s = nav.settings;
  const [step, setStep] = useState(0);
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
    onClose();
  };

  return html`<${Portal}>
    <div class="modal-backdrop" onClick=${(e) => e.target === e.currentTarget && onClose()}>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="wizard-title">
        <div class="modal-head">
          <h2 id="wizard-title"><${Icon} name="nav" /> Configurer la navigation</h2>
          <button class="close" aria-label="Fermer" onClick=${onClose}>✕</button>
        </div>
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
              <h3>Étape ${step + 1} sur ${STEPS.length} : ${STEPS[step].title.toLowerCase()}</h3>
              <ol>${STEPS[step].lines(s).map((line) => html`<li>${line}</li>`)}</ol>
              <p class="muted small">La position est enregistrée par rapport à la fenêtre du jeu : Star Citizen doit être au premier plan sur le PC.</p>
            </div>
          </div>
          <div class="modal-foot">
            <button class="mode" onClick=${() => (step === 0 ? onClose() : setStep(step - 1))}>${step === 0 ? 'Plus tard' : 'Précédent'}</button>
            <button class="mode on primary" disabled=${busy || nav.running} onClick=${capture}>
              ${busy ? 'Capture…' : 'Capturer la position'}
            </button>
          </div>` : html`
          <div class="modal-body done">
            <div class="ready"><span>✓</span></div>
            <div class="instructions">
              <h3>C'est prêt !</h3>
              <p>Un appui sur une destination ouvre la Star Map, cherche le lieu, sélectionne le premier résultat puis appuie sur la touche itinéraire pour tracer la route.</p>
              <p class="muted small">Touches utilisées : Star Map <kbd>${keyLabel(s.openKey)}</kbd>, itinéraire <kbd>${keyLabel(s.routeKey)}</kbd>. Elles se changent dans les Réglages (engrenage en haut de l'écran).</p>
              <p class="muted small">Ferme la Star Map dans le jeu avant de tester : la macro l'ouvre elle-même.</p>
            </div>
          </div>
          <div class="modal-foot compact">
            <button class="mode" onClick=${() => setStep(0)}>Recommencer</button>
            ${first && html`<button class="mode" disabled=${nav.running} onClick=${test}>Tester : ${first.name}</button>`}
            <button class="mode on primary" onClick=${onClose}>Terminer</button>
          </div>`}
      </div>
    </div>
  <//>`;
}
