// The player's own shortcuts: a name and the keys the PC presses in the game, shown as tiles on the
// Vol page, on foot, or both. The relay keeps the list (nav.rs); which rows show each one, and where,
// is part of the tiles' layout (tiles.js). One tap = one press.

import { h } from './vendor/preact.js';
import { useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Portal } from './nav.js';
import { KeyPicker, keyLabel, keyProblem } from './keys.js';
import { Tile, SHORTCUT_DECKS, arrange, stored } from './tiles.js';

const html = htm.bind(h);

export const MAX_SHORTCUTS = 24;
const PRESSES = [[false, 'Court'], [true, 'Long (1 s)']];

/** A tile for each shortcut, by id, to add to a row's own tiles. */
export function shortcutTiles(connection, nav) {
  return Object.fromEntries((nav?.shortcuts ?? []).map((s) => [s.id, html`
    <${Tile} key=${s.id} label=${keyLabel(s.key)} value=${s.name} enabled=${nav.driver !== 'unavailable'}
             title=${nav.driver === 'unavailable' ? 'StarOS doit tourner sur le PC du jeu' : undefined}
             onPress=${() => connection.request('shortcut', { shortcut: s.id })} />`]));
}

/** The rows a shortcut is shown on. */
const decksOf = (id, layout, shortcuts) =>
  SHORTCUT_DECKS.map(([deck]) => deck).filter((deck) => arrange(deck, layout, shortcuts).some((t) => t.id === id && t.shown));

/** Settings: the list of shortcuts; a tap edits one. */
export function ShortcutList({ connection, state: { nav, layout } }) {
  const [editing, setEditing] = useState(null);
  const list = nav.shortcuts ?? [];
  return html`
    ${list.length === 0
      ? html`<p class="muted small">Aucun pour l'instant. Exemples : scanner, freins spatiaux, une emote…</p>`
      : html`
        <ul class="set-list two">
          ${list.map((s) => {
            const on = decksOf(s.id, layout, list);
            const where = SHORTCUT_DECKS.filter(([deck]) => on.includes(deck)).map(([, label]) => label).join(' · ');
            return html`
              <li key=${s.id}>
                <button class="sc-row" onClick=${() => setEditing(s)}>
                  <span>${s.name}<small>${where || 'Masqué'}${s.long ? ' · appui long' : ''}</small></span>
                  <b>${keyLabel(s.key)}</b>
                </button>
              </li>`;
          })}
        </ul>`}
    <button class="mode" disabled=${list.length >= MAX_SHORTCUTS} onClick=${() => setEditing({})}>Ajouter un raccourci</button>
    ${editing && html`<${ShortcutEditor} shortcut=${editing} connection=${connection} nav=${nav} layout=${layout} onClose=${() => setEditing(null)} />`}`;
}

/** Creates or changes a shortcut: name, keys, how long to press, and the rows that show it. `deck`: the row ticked for a new one. */
export function ShortcutEditor({ shortcut, deck = 'ship', connection, nav, layout, onClose }) {
  const isNew = !shortcut.id;
  const all = nav.shortcuts ?? [];
  const [name, setName] = useState(shortcut.name ?? '');
  const [key, setKey] = useState(shortcut.key ?? '');
  const [long, setLong] = useState(!!shortcut.long);
  const [decks, setDecks] = useState(() => (isNew ? [deck] : decksOf(shortcut.id, layout, all)));
  const [busy, setBusy] = useState(false);
  const problem = !name.trim() ? 'Donne un nom au raccourci.' : keyProblem(key);
  const toggle = (id) => setDecks(decks.includes(id) ? decks.filter((d) => d !== id) : [...decks, id]);

  /** Saves the list, then the rows where showing it changes. */
  const save = async (list, id, shownOn) => {
    setBusy(true);
    const reply = await connection.request('shortcutsSave', { shortcuts: list });
    if (reply?.outcome === 'ok') {
      const rows = {};
      for (const [row] of SHORTCUT_DECKS) {
        const tiles = arrange(row, layout, list);
        const now = tiles.find((t) => t.id === id);
        const saved = layout?.[row]?.some((t) => t.id === id);
        if (now ? now.shown !== shownOn.includes(row) : saved) {
          rows[row] = tiles.map((t) => stored(t.id === id ? { ...t, shown: shownOn.includes(row) } : t));
        }
      }
      if (Object.keys(rows).length) await connection.request('layoutSave', { layout: rows });
      connection.showFeedback(!list.some((s) => s.id === id) ? 'Raccourci supprimé' : 'Raccourci enregistré', false);
      onClose();
    }
    setBusy(false);
  };
  const submit = () => {
    const id = shortcut.id ?? `k${Date.now().toString(36)}`;
    const next = { id, name: name.trim(), key, long };
    save(isNew ? [...all, next] : all.map((s) => (s.id === id ? next : s)), id, decks);
  };
  const remove = () => save(all.filter((s) => s.id !== shortcut.id), shortcut.id, []);

  return html`
    <${Portal}>
      <div class="modal-backdrop" onClick=${(e) => e.target === e.currentTarget && onClose()}>
        <div class="modal key-modal sc-modal" role="dialog" aria-modal="true" aria-label="Raccourci">
          <div class="modal-head">
            <h2>${isNew ? 'Nouveau raccourci' : 'Modifier le raccourci'}</h2>
            <button class="close" aria-label="Fermer" onClick=${onClose}>✕</button>
          </div>
          <label class="sc-name"><span>Nom de la tuile</span>
            <input value=${name} maxlength="28" placeholder="Scanner" autocomplete="off" onInput=${(e) => setName(e.target.value)} />
          </label>
          <${KeyPicker} value=${key} onChange=${setKey} />
          <div class="sc-choices">
            <div><span>Appui</span>
              <div class="segmented">${PRESSES.map(([value, label]) => html`
                <button class="mode ${long === value ? 'on' : ''}" aria-pressed=${long === value} onClick=${() => setLong(value)}>${label}</button>`)}</div>
            </div>
            <div><span>Afficher sur</span>
              <div class="segmented">${SHORTCUT_DECKS.map(([id, label]) => html`
                <button class="mode ${decks.includes(id) ? 'on' : ''}" aria-pressed=${decks.includes(id)} onClick=${() => toggle(id)}>${label}</button>`)}</div>
            </div>
          </div>
          <div class="modal-foot compact">
            ${!isNew && html`<button class="mode danger" disabled=${busy} onClick=${remove}>Supprimer</button>`}
            <button class="mode" onClick=${onClose}>Annuler</button>
            <button class="mode on primary" disabled=${!!problem || busy} title=${problem ?? undefined} onClick=${submit}>Enregistrer</button>
          </div>
        </div>
      </div>
    <//>`;
}
