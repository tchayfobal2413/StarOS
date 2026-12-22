// Game shortcuts as the bridge stores them ("LALT+F5", "F4+*") and as the app shows them
// ("Alt G. + F5"), plus the editor used on the settings page: modifiers to hold, then the key.

import { h } from 'preact';
import { useState } from 'preact/hooks';
import htm from 'htm';

import { Portal } from './nav.js';

const html = htm.bind(h);

/** Modifiers held while the key is tapped, in the order they're pressed. */
export const MODIFIERS = [
  ['LALT', 'Alt G.'], ['RALT', 'Alt D.'],
  ['LCTRL', 'Ctrl G.'], ['RCTRL', 'Ctrl D.'],
  ['LSHIFT', 'Maj G.'], ['RSHIFT', 'Maj D.'],
];
const MOD_IDS = new Set(MODIFIERS.map(([id]) => id));
const NAMES = Object.fromEntries([...MODIFIERS, ['*', '* pavé'], ['NUM-', '- pavé'], ['NUM.', '. pavé'],
  ['NUM/', '/ pavé'], ['SPACE', 'Espace'], ['ENTER', 'Entrée'], ['ESC', 'Échap'], ['TAB', 'Tab']]);

const keyName = (k) => NAMES[k] ?? (/^NUM\d$/.test(k) ? `${k.slice(3)} pavé` : k);

/** "LALT+F5" → "Alt G. + F5"; empty → "—". */
export const keyLabel = (combo) => combo ? combo.split('+').map(keyName).join(' + ') : '—';

const split = (combo) => {
  const parts = (combo ?? '').split('+').filter(Boolean);
  return { mods: parts.filter((k) => MOD_IDS.has(k)), key: parts.filter((k) => !MOD_IDS.has(k)).join('+') };
};
const join = (mods, key) => {
  const k = key.replace(/\s/g, '').toUpperCase();
  return k ? [...MODIFIERS.map(([id]) => id).filter((id) => mods.includes(id)), k].join('+') : '';
};

/** A setting row showing the shortcut; a tap opens the editor. `bare`: the shortcut alone. */
export function KeyField({ label, hint, value, optional = false, bare = false, onSave }) {
  const [open, setOpen] = useState(false);
  return html`
    <div class=${bare ? '' : 'row setting'}>
      ${!bare && html`<span>${label}${hint && html`<small>${hint}</small>`}</span>`}
      <button class="mode keycombo ${value ? '' : 'empty'}" aria-label=${bare ? `${label} : ${keyLabel(value)}` : undefined} onClick=${() => setOpen(true)}>${keyLabel(value)}</button>
      ${open && html`<${KeyEditor} label=${label} value=${value} optional=${optional}
                       onClose=${() => setOpen(false)} onSave=${(v) => { setOpen(false); if (v !== (value ?? '')) onSave(v); }} />`}
    </div>`;
}

function KeyEditor({ label, value, optional, onClose, onSave }) {
  const start = split(value);
  const [mods, setMods] = useState(start.mods);
  const [key, setKey] = useState(start.key);
  const combo = join(mods, key);
  const toggle = (id) => setMods(mods.includes(id) ? mods.filter((m) => m !== id) : [...mods, id]);
  // With a hardware keyboard, pressing the key fills the field (F keys and the numpad included).
  const onKeyDown = (e) => {
    const k = /^F\d{1,2}$/.test(e.key) ? e.key
      : e.code === 'NumpadMultiply' ? '*'
      : /^Numpad\d$/.test(e.code) ? `NUM${e.code.slice(6)}`
      : null;
    if (k) { e.preventDefault(); setKey(k); }
  };
  return html`
    <${Portal}>
      <div class="modal-backdrop" onClick=${(e) => e.target === e.currentTarget && onClose()}>
        <div class="modal key-modal" role="dialog" aria-modal="true" aria-label=${label}>
          <div class="modal-head">
            <h2>${label}</h2>
            <button class="close" aria-label="Fermer" onClick=${onClose}>✕</button>
          </div>
          <p class="muted small">Comme dans les options de contrôle du jeu : les touches à maintenir, puis la touche.</p>
          <div class="key-mods">
            ${MODIFIERS.map(([id, name]) => html`
              <button class="mode ${mods.includes(id) ? 'on' : ''}" aria-pressed=${mods.includes(id)} onClick=${() => toggle(id)}>${name}</button>`)}
          </div>
          <label class="key-main">
            <span>Touche</span>
            <input class="key wide" value=${key} maxlength="12" autocapitalize="characters" spellcheck="false" autocomplete="off"
                   placeholder="F5" onInput=${(e) => setKey(e.target.value)} onKeyDown=${onKeyDown} />
          </label>
          <p class="muted small">F1 à F24, une lettre ou un chiffre, NUM0 à NUM9 ou * pour le pavé numérique, TAB, SPACE, ENTER. Deux touches : F4+*.</p>
          <p class="key-preview">${keyLabel(combo)}</p>
          <div class="modal-foot compact">
            ${optional && html`<button class="mode" onClick=${() => onSave('')}>Aucune</button>`}
            <button class="mode" onClick=${onClose}>Annuler</button>
            <button class="mode on primary" disabled=${!combo} onClick=${() => onSave(combo)}>Enregistrer</button>
          </div>
        </div>
      </div>
    <//>`;
}
