// Nav page: destination shortcuts. One tap asks the bridge to plot the route in the game's Star Map
// (see bridge/src/nav.rs: it replays the player's inputs, as calibrated below). The list is kept on
// the PC, so every device sees the same one.

import { h } from 'preact';
import { useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';

const html = htm.bind(h);

const SPEEDS = [[0.7, 'Rapide'], [1, 'Normale'], [1.5, 'Lente'], [2.5, 'Très lente']];
const POINTS = [
  ['search', 'Champ de recherche', 'Ouvre la Star Map dans le jeu, place la souris sur le champ de recherche.'],
  ['result', 'Premier résultat', 'Tape un lieu dans la recherche, place la souris sur le premier résultat.'],
  ['route', 'Bouton Set Route', 'Clique ce résultat, place la souris sur le bouton « Set Route ».'],
];

const norm = (text) => (text ?? '').trim().toLowerCase();

/** Whether the game's current quantum destination is this shortcut. */
function isCurrent(destination, current) {
  const c = norm(current);
  if (!c) return false;
  const name = norm(destination.name);
  const query = norm(destination.query) || name;
  return c === name || c.includes(query) || name.includes(c);
}

export function NavPage({ connection, nav, vehicle }) {
  const [draft, setDraft] = useState(null);
  if (!nav) {
    return html`<section class="panel"><h2>Destinations</h2><p class="muted">Connexion au relais…</p></section>`;
  }
  const calibrated = POINTS.every(([id]) => nav.calibrated[id]);
  const usable = nav.driver !== 'unavailable';
  const current = vehicle?.quantum?.destination ?? null;
  const go = (d) => connection.request('navGo', { destination: d.id }, `Route vers ${d.name} envoyée`);

  return html`
    ${draft
      ? html`<${Editor} draft=${draft} setDraft=${setDraft} connection=${connection} />`
      : html`
        <section class="panel">
          <h2>Destinations</h2>
          ${!usable && html`<p class="warning">La macro ne fonctionne que si le relais tourne sur le PC Windows du jeu.</p>`}
          ${usable && !calibrated && html`<p class="hint">Avant la première route, calibre la macro (réglages en bas de la page).</p>`}
          ${nav.running && html`<p class="hint running">Macro en cours : ne touche ni la souris ni le clavier du PC.</p>`}
          ${current && html`<div class="row"><span>Destination quantum</span><b class="purple">${current}</b></div>`}
          ${nav.destinations.length === 0
            ? html`<p class="muted">Aucune destination. Appuie sur « Modifier » pour en ajouter.</p>`
            : html`
              <div class="grid dest-grid">
                ${nav.destinations.map((d) => html`
                  <button key=${d.id} class="system dest ${isCurrent(d, current) ? 'on' : ''}"
                          disabled=${!usable || !calibrated || nav.running} onClick=${() => go(d)}>
                    <${Icon} name="pin" /><span>${d.name}</span>
                  </button>`)}
              </div>`}
          <button class="mode wide" disabled=${nav.running}
                  onClick=${() => setDraft(nav.destinations.map((d) => ({ ...d })))}>
            <${Icon} name="edit" /> Modifier la liste
          </button>
        </section>`}
    <${MacroSettings} nav=${nav} connection=${connection} calibrated=${calibrated} usable=${usable} />`;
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
  const add = () => setDraft([...draft, { id: null, name: '', query: '' }]);
  const valid = draft.every((d) => d.name.trim());
  const save = async () => {
    setSaving(true);
    const list = draft.map(({ id, name, query }) => ({ id, name, query }));
    const reply = await connection.request('navSave', { destinations: list }, 'Destinations enregistrées');
    setSaving(false);
    if (reply?.outcome === 'ok') setDraft(null);
  };
  return html`
    <section class="panel">
      <h2>Modifier les destinations</h2>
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
      <button class="mode wide" disabled=${draft.length >= 48} onClick=${add}>+ Ajouter une destination</button>
      <div class="grid">
        <button class="mode" onClick=${() => setDraft(null)}>Annuler</button>
        <button class="mode on" disabled=${!valid || saving} onClick=${save}>Enregistrer</button>
      </div>
    </section>`;
}

/** Calibration and settings of the Star Map macro. */
function MacroSettings({ nav, connection, calibrated, usable }) {
  const s = nav.settings;
  const [key, setKey] = useState(s.openKey);
  // Opened at first when the macro isn't calibrated yet; then the player opens and closes it.
  const [open, setOpen] = useState(usable && !calibrated);
  const save = (patch) =>
    connection.request('navSettings', { openKey: s.openKey, closeAfter: s.closeAfter, slowness: s.slowness, ...patch });
  const capture = (id) => connection.request('navCalibrate', { point: id }, 'Position enregistrée');
  return html`
    <section class="panel">
      <details class="more macro" open=${open} onToggle=${(e) => setOpen(e.currentTarget.open)}>
        <summary>Réglages de la macro Star Map</summary>
        <div class="macro-body">
          <p class="muted small">Calibre une fois : pour chaque étape, place la souris au bon endroit dans le jeu, puis appuie sur Capturer sur l'iPad.</p>
          ${POINTS.map(([id, label, help], i) => html`
            <div class="step">
              <span class="step-num ${nav.calibrated[id] ? 'done' : ''}">${nav.calibrated[id] ? '✓' : i + 1}</span>
              <div><b>${label}</b><p class="muted small">${help}</p></div>
              <button class="mode" disabled=${!usable || nav.running} onClick=${() => capture(id)}>Capturer</button>
            </div>`)}
          <div class="row setting">
            <span>Touche Star Map</span>
            <input class="key" value=${key} maxlength="6" onInput=${(e) => setKey(e.target.value)}
                   onChange=${() => key.trim() && key !== s.openKey && save({ openKey: key })} />
          </div>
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
          <p class="muted small">Star Citizen doit être au premier plan sur le PC ; la macro s'arrête si une autre fenêtre prend la main. Si un clic tombe à côté, recalibre ou ralentis la macro.</p>
        </div>
      </details>
    </section>`;
}
