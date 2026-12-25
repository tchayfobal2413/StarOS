// Game shortcuts as the bridge stores them ("LALT+F5", "F4+*") and as the app shows them
// ("Alt G. + F5"), plus the editor used on the settings page: modifiers to hold, then the key.

import { h } from './vendor/preact.js';
import { useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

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
  ['NUM/', '/ pavé'], ['NUMPLUS', '+ pavé'], ['NUMENTER', 'Entrée pavé'], ['SPACE', 'Espace'], ['ENTER', 'Entrée'], ['ESC', 'Échap'], ['TAB', 'Tab'],
  ['BACKSPACE', '⌫'], ['INS', 'Inser'], ['DEL', 'Suppr'], ['HOME', 'Début'], ['END', 'Fin'], ['PGUP', 'Page ↑'], ['PGDN', 'Page ↓'],
  ['UP', '↑'], ['DOWN', '↓'], ['LEFT', '←'], ['RIGHT', '→']]);

const keyName = (k) => NAMES[k] ?? (/^NUM\d$/.test(k) ? `${k.slice(3)} pavé` : k);

/** "LALT+F5" → "Alt G. + F5"; empty → "—". */
export const keyLabel = (combo) => combo ? combo.split('+').map(keyName).join(' + ') : '—';

const split = (combo) => {
  const parts = (combo ?? '').split('+').filter(Boolean);
  return { mods: parts.filter((k) => MOD_IDS.has(k)), key: parts.filter((k) => !MOD_IDS.has(k)).join('+') };
};
const join = (mods, key) => {
  const typed = key.replace(/\s/g, '').toUpperCase();
  const k = typed === '+' ? 'NUMPLUS' : typed; // "+" separates the keys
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

/** Keys an iPad keyboard doesn't have, by group; letters, digits and punctuation are typed. */
const PADS = [
  ['F1 – F12', Array.from({ length: 12 }, (_, i) => `F${i + 1}`)],
  ['Spéciales', ['TAB', 'SPACE', 'ENTER', 'ESC', 'BACKSPACE', 'INS', 'HOME', 'PGUP', 'UP', 'DOWN', 'DEL', 'END', 'PGDN', 'LEFT', 'RIGHT']],
  ['Pavé num.', ['NUM7', 'NUM8', 'NUM9', 'NUM/', '*', 'NUM4', 'NUM5', 'NUM6', 'NUM-', 'NUMPLUS', 'NUM1', 'NUM2', 'NUM3', 'NUM.', 'NUMENTER', 'NUM0']],
];
const SPECIAL = new Set(PADS.flatMap(([, keys]) => keys));

/** Why these keys can't be used, or null. The relay checks them again (chord in nav.rs). */
export function keyProblem(combo) {
  const { mods, key } = split(combo);
  if (!key) return 'Choisis une touche.';
  const keys = key.split('+');
  const known = (k) => SPECIAL.has(k) || /^F([1-9]|1\d|2[0-4])$/.test(k) || /^[^\s+]$/.test(k);
  if (!keys.every(known)) return `Touche inconnue : « ${key} ».`;
  if (mods.length + keys.length > 3 || new Set(keys).size < keys.length) return 'Trois touches différentes au maximum.';
  const held = (...ids) => ids.some((id) => mods.includes(id));
  if ((held('LALT', 'RALT') && keys.some((k) => ['F4', 'TAB', 'ESC', 'SPACE'].includes(k))) || (held('LCTRL', 'RCTRL') && keys.includes('ESC'))) {
    return 'Réservé à Windows : ce raccourci fermerait ou quitterait le jeu.';
  }
  return null;
}

/** Chooses a shortcut: the modifiers to hold, then the key, typed or picked. Gives '' while there is no key. */
export function KeyPicker({ value, onChange }) {
  const [{ mods, key }, set] = useState(() => split(value));
  const [pad, setPad] = useState(() => Math.max(0, PADS.findIndex(([, keys]) => keys.includes(split(value).key))));
  const change = (next) => { set(next); onChange(join(next.mods, next.key)); };
  const setKey = (k) => change({ mods, key: k });
  const toggle = (id) => change({ mods: mods.includes(id) ? mods.filter((m) => m !== id) : [...mods, id], key });
  // With a hardware keyboard, pressing the key fills the field (F keys, arrows and the numpad included).
  const onKeyDown = (e) => {
    const k = /^F\d{1,2}$/.test(e.key) ? e.key : CODES[e.code] ?? (/^Numpad\d$/.test(e.code) ? `NUM${e.code.slice(6)}` : null);
    if (k) { e.preventDefault(); setKey(k); }
  };
  const combo = join(mods, key);
  const problem = combo ? keyProblem(combo) : null;
  const picked = key.toUpperCase();
  // A key with a name (Tab, Page ↑…) shows in the grid and the preview, not in the field for typed ones.
  const byName = SPECIAL.has(picked) && !/^(F\d+|\*)$/.test(picked);
  return html`
    <div class="key-picker">
      <div class="key-mods">
        ${MODIFIERS.map(([id, name]) => html`
          <button class="mode ${mods.includes(id) ? 'on' : ''}" aria-pressed=${mods.includes(id)} onClick=${() => toggle(id)}>${name}</button>`)}
      </div>
      <label class="key-main">
        <span>Lettre, chiffre ou signe<small>ou une touche ci-dessous</small></span>
        <input class="key wide" value=${byName ? '' : key} maxlength="12" autocapitalize="characters" spellcheck="false" autocomplete="off"
               placeholder="—" onFocus=${(e) => e.target.select()} onInput=${(e) => setKey(e.target.value)} onKeyDown=${onKeyDown} />
      </label>
      <div class="segmented key-tabs">
        ${PADS.map(([label], i) => html`<button class="mode ${pad === i ? 'on' : ''}" aria-pressed=${pad === i} onClick=${() => setPad(i)}>${label}</button>`)}
      </div>
      <div class="key-pad" style=${`--cols: ${pad === 0 ? 6 : 5}`}>
        ${PADS[pad][1].map((k) => html`
          <button key=${k} class="mode ${picked === k ? 'on' : ''}" aria-pressed=${picked === k} onClick=${() => setKey(k)}>${pad === 2 ? keyName(k).replace(' pavé', '') : keyName(k)}</button>`)}
      </div>
      <p class="key-preview ${problem ? 'bad' : ''}">${problem ?? keyLabel(combo)}</p>
    </div>`;
}

/** Keys of a hardware keyboard by position, when their character doesn't tell them. Tab, Enter and Esc keep their use on the page. */
const CODES = {
  NumpadMultiply: '*', NumpadDivide: 'NUM/', NumpadSubtract: 'NUM-', NumpadAdd: 'NUMPLUS', NumpadDecimal: 'NUM.', NumpadEnter: 'NUMENTER',
  ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', PageUp: 'PGUP', PageDown: 'PGDN', Home: 'HOME', End: 'END', Insert: 'INS',
};

function KeyEditor({ label, value, optional, onClose, onSave }) {
  const [combo, setCombo] = useState(value ?? '');
  return html`
    <${Portal}>
      <div class="modal-backdrop" onClick=${(e) => e.target === e.currentTarget && onClose()}>
        <div class="modal key-modal" role="dialog" aria-modal="true" aria-label=${label}>
          <div class="modal-head">
            <h2>${label}</h2>
            <button class="close" aria-label="Fermer" onClick=${onClose}>✕</button>
          </div>
          <p class="muted small">Comme dans les options de contrôle du jeu : les touches à maintenir, puis la touche. Deux touches s'écrivent F4+*.</p>
          <${KeyPicker} value=${value} onChange=${setCombo} />
          <div class="modal-foot compact">
            ${optional && html`<button class="mode" onClick=${() => onSave('')}>Aucune</button>`}
            <button class="mode" onClick=${onClose}>Annuler</button>
            <button class="mode on primary" disabled=${!!keyProblem(combo)} onClick=${() => onSave(combo)}>Enregistrer</button>
          </div>
        </div>
      </div>
    <//>`;
}
