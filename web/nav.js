// Nav page: destination shortcuts. One tap asks the bridge to plot the route in the game's Star Map
// (see bridge/src/nav.rs: it replays the player's inputs, as set up in the wizard below). The list
// is kept on the PC, so every device sees the same one.

import { h, render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { viewResetAction } from './actions.js';
import { Explorer, KINDS, compact, isFolder, useCatalog } from './explorer.js';
import { focus, useFocus } from './navfocus.js';

const html = htm.bind(h);

const SPEEDS = [[0.7, 'Rapide'], [1, 'Normale'], [1.5, 'Lente'], [2.5, 'Très lente']];
/** The two positions the macro clicks, taught once in the wizard. */
const POINTS = ['search', 'result'];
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

/** The macro can plot a route now: on the PC, set up, and not already busy. */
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
  return { favorites, isFavorite, toggleFavorite, goPlace };
}

function remember(key) {
  try { localStorage.setItem(key, '1'); } catch { /* private browsing */ }
}

export function NavPage({ connection, nav, vehicle, catalogStatus }) {
  const [draft, setDraft] = useState(null);
  const [wizard, setWizard] = useState(false);
  const { path, selected } = useFocus();
  const catalog = useCatalog(catalogStatus);
  const usable = nav?.driver !== 'unavailable';
  const calibrated = !!nav && POINTS.every((id) => nav.calibrated[id]);

  // First visit with an unconfigured macro: open the wizard once on this device.
  useEffect(() => {
    if (nav && usable && !calibrated && !localStorage.getItem(SETUP_SEEN)) setWizard(true);
  }, [!!nav]);

  if (!nav) {
    return html`<section class="panel"><h2>Favoris</h2><p class="muted">Connexion au relais…</p></section>`;
  }
  const current = vehicle?.quantum?.destination ?? null;
  const canRoute = usable && calibrated && !nav.running;
  const go = (d) => connection.request('navGo', { destination: d.id }, `Route vers ${d.name} envoyée`);
  const closeWizard = () => {
    remember(SETUP_SEEN);
    setWizard(false);
  };

  const { favorites, isFavorite, toggleFavorite, goPlace } = favoriteTools(connection, nav, catalog);
  const openFolder = (d) => {
    focus.open(d.node);
    document.getElementById('explorer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  /** Where a favorite from the catalog sits, e.g. "Hurston · Stanton". */
  const where = (d) => {
    if (!catalog || !d.node || !catalog.byId.has(d.node)) return null;
    return catalog.path(d.node).slice(0, -1).reverse().slice(0, 2).map((n) => n.name).join(' · ') || null;
  };

  return html`
    ${draft
      ? html`<${Editor} draft=${draft} setDraft=${setDraft} connection=${connection} />`
      : html`
        <section class="panel">
          <h2>Favoris</h2>
          ${!usable && html`<p class="warning">La macro ne fonctionne que si le relais tourne sur le PC Windows du jeu.</p>`}
          ${usable && !calibrated && html`
            <div class="setup-cta">
              <p>La navigation n'est pas encore configurée : 2 étapes, une minute.</p>
              <button class="mode on" onClick=${() => setWizard(true)}>Configurer</button>
            </div>`}
          ${nav.running && html`<p class="hint running">Macro en cours : ne touche ni la souris ni le clavier du PC.</p>`}
          ${current && html`<div class="row"><span>Destination quantum</span><b class="purple">${current}</b></div>`}
          ${favorites.length === 0
            ? html`<p class="muted">Aucun favori. Touche l'étoile d'un lieu dans la Star Map ci-dessous pour l'ajouter ici.</p>`
            : html`
              <div class="grid dest-grid">
                ${favorites.map((d) => d.folder ? html`
                  <button key=${d.id} class="system dest folder" onClick=${() => openFolder(d)}>
                    <${Icon} name=${KINDS[catalog?.byId.get(d.node)?.kind]?.icon ?? 'planet'} />
                    <span>${d.name}<small>Dossier${where(d) ? ` · ${where(d)}` : ''}</small></span>
                  </button>` : html`
                  <button key=${d.id} class="system dest ${isCurrent(d, current) ? 'on' : ''}"
                          disabled=${!canRoute} onClick=${() => go(d)}>
                    <${Icon} name="pin" /><span>${d.name}${where(d) && html`<small>${where(d)}</small>`}</span>
                  </button>`)}
              </div>`}
          ${favorites.length > 0 && html`
            <button class="mode wide" disabled=${nav.running}
                    onClick=${() => setDraft(favorites.map((d) => ({ ...d })))}>
              <${Icon} name="edit" /> Modifier les favoris
            </button>`}
        </section>`}
    ${!draft && html`
      <${Explorer} catalog=${catalog} status=${catalogStatus} path=${path} setPath=${focus.open}
        selected=${selected} onSelect=${focus.select}
        isFavorite=${isFavorite} onStar=${toggleFavorite} onRoute=${goPlace} canRoute=${canRoute}
        onRefresh=${() => connection.request('catalogRefresh', {})} />`}
    <${MacroSettings} nav=${nav} connection=${connection} calibrated=${calibrated} usable=${usable}
                      onSetup=${() => setWizard(true)} />
    ${wizard && html`<${SetupWizard} nav=${nav} connection=${connection} onClose=${closeWizard} />`}`;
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

/** The macro's keys and the view reset shortcut, as small inputs saved when they change. */
function KeyFields({ nav, save }) {
  const s = nav.settings;
  const [open, setOpen] = useState(s.openKey);
  const [route, setRoute] = useState(s.routeKey);
  const [view, setView] = useState(s.viewKey ?? '');
  useEffect(() => { setOpen(s.openKey); setRoute(s.routeKey); setView(s.viewKey ?? ''); }, [s.openKey, s.routeKey, s.viewKey]);
  const commit = () => {
    if (!open.trim() || !route.trim() || !view.trim()) return;
    const same = (a, b) => a.replace(/\s/g, '').toUpperCase() === b;
    if (!same(open, s.openKey) || !same(route, s.routeKey) || !same(view, s.viewKey ?? '')) {
      save({ openKey: open, routeKey: route, viewKey: view });
    }
  };
  return html`
    <div class="row setting">
      <span>Touche Star Map</span>
      <input class="key" value=${open} maxlength="6" onInput=${(e) => setOpen(e.target.value)} onChange=${commit} />
    </div>
    <div class="row setting">
      <span>Touche itinéraire (Set Route)</span>
      <input class="key" value=${route} maxlength="6" onInput=${(e) => setRoute(e.target.value)} onChange=${commit} />
    </div>
    <div class="row setting">
      <span>Réinit. vue (* = pavé numérique)</span>
      <input class="key" value=${view} maxlength="16" onInput=${(e) => setView(e.target.value)} onChange=${commit} />
    </div>`;
}

const settingsSaver = (nav, connection) => (patch) => {
  const s = nav.settings;
  return connection.request('navSettings',
    { openKey: s.openKey, routeKey: s.routeKey, closeAfter: s.closeAfter, slowness: s.slowness, ...patch });
};

/** Settings of the Star Map macro; calibration itself is done in the wizard. */
function MacroSettings({ nav, connection, calibrated, usable, onSetup }) {
  const s = nav.settings;
  const save = settingsSaver(nav, connection);
  return html`
    <section class="panel">
      <details class="more macro">
        <summary>Réglages de la macro Star Map</summary>
        <div class="macro-body">
          <div class="row setting">
            <span>Positions de la souris</span>
            <b class=${calibrated ? 'green-text' : 'orange'}>${calibrated ? 'Configurées' : 'À configurer'}</b>
          </div>
          <button class="mode wide" disabled=${!usable || nav.running} onClick=${onSetup}>
            ${calibrated ? "Relancer l'assistant de configuration" : "Lancer l'assistant de configuration"}
          </button>
          <${KeyFields} nav=${nav} save=${save} />
          <div class="row setting">
            <span>Fermer la Star Map à la fin</span>
            <button class="mode ${s.closeAfter ? 'on' : ''}" onClick=${() => save({ closeAfter: !s.closeAfter })}>
              ${s.closeAfter ? 'Oui' : 'Non'}
            </button>
          </div>
          <div class="setting">
            <span class="muted">Vitesse de la macro</span>
            <div class="chips">
              ${SPEEDS.map(([value, label]) => html`
                <button class="mode ${Math.abs(s.slowness - value) < 0.01 ? 'on' : ''}" onClick=${() => save({ slowness: value })}>${label}</button>`)}
            </div>
          </div>
          <p class="muted small">Star Citizen doit être au premier plan sur le PC ; la macro s'arrête si une autre fenêtre prend la main. Si un clic tombe à côté, relance l'assistant ou ralentis la macro.</p>
        </div>
      </details>
    </section>`;
}

// MARK: - Setup wizard

const STEPS = [
  {
    point: 'search',
    title: 'Le champ de recherche',
    lines: (keys) => [
      html`Sur le PC, ouvre la Star Map (touche <kbd>${keys.openKey}</kbd>).`,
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
function Portal({ children }) {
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

function SetupWizard({ nav, connection, onClose }) {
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
              <${KeyFields} nav=${nav} save=${settingsSaver(nav, connection)} />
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
