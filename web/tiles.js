// Shared layout pieces of the cockpit look: action tiles along the bottom, and the context rows of
// the right column. Each tile sends at most one action, and only when tapped.

import { h } from 'preact';
import htm from 'htm';

const html = htm.bind(h);

/**
 * A large action tile: a small label above (what it is, or its state), the action below.
 * `on` lights it (system running, door open…); `primary` fills it in the mode colour, for the
 * main action of the moment.
 */
export function Tile({ label, value, on = false, primary = false, enabled = true, title, onPress }) {
  return html`
    <button class="tile ${on ? 'on' : ''} ${primary ? 'primary' : ''}" disabled=${!enabled} title=${title} onClick=${onPress}>
      <span>${on && html`<i></i>`}${label}</span><b>${value}</b>
    </button>`;
}

/** Row of tiles under the main view. */
export function Deck({ children, columns }) {
  return html`<div class="deck" style=${columns ? `--cols: ${columns}` : ''}>${children}</div>`;
}

/**
 * The tiles of each row the player can arrange in the settings (hide, move), by id. The relay
 * keeps the order and the hidden tiles (layout.rs), the same for every iPad and every ship.
 */
export const DECK_TILES = {
  ship: [
    ['master', 'Alimentation'], ['weapons', 'Énergie armes'], ['shields', 'Énergie boucliers'],
    ['thrusters', 'Énergie moteurs'], ['mode', 'Mode SCM / NAV'], ['view', 'Réinitialiser la vue'],
    ['doors', 'Portes'], ['locks', 'Verrouillage des portes'], ['gear', "Train d'atterrissage"],
    ['vtol', 'VTOL'], ['lights', 'Lumières'],
  ],
  foot: [
    ['mobiglas', 'mobiGlas'], ['helmet', 'Casque'], ['visor', 'Essuyer visière'],
    ['flashlight', 'Lampe torche'], ['inventory', 'Inventaire'], ['view', 'Réinitialiser la vue'],
  ],
  power: [['weapons', 'Preset Attaque'], ['thrusters', 'Preset Fuite'], ['shields', 'Preset Défense'], ['even', 'Preset Équilibré']],
};
/** The rows that can also show the player's own shortcuts (shortcuts.js). */
export const SHORTCUT_DECKS = [['ship', 'Vol'], ['foot', 'À pied']];
export const DECK_NAMES = [['ship', 'Vol'], ['foot', 'À pied'], ['power', 'Énergie · presets']];

/**
 * A row's tiles in the player's order, `{id, name, shown}`: the saved ones it still knows, then
 * the others (tiles added since) at the end, shown. The player's `shortcuts` follow, hidden until
 * they choose where to show them; they carry their `keys`.
 */
export function arrange(deck, layout, shortcuts = []) {
  const own = SHORTCUT_DECKS.some(([id]) => id === deck) ? shortcuts ?? [] : [];
  const keys = new Map(own.map((s) => [s.id, s.key]));
  const known = new Map([...DECK_TILES[deck], ...own.map((s) => [s.id, s.name])]);
  const saved = (layout?.[deck] ?? []).filter((t) => known.has(t.id));
  const ids = new Set(saved.map((t) => t.id));
  return [
    ...saved.map((t) => ({ id: t.id, name: known.get(t.id), shown: t.shown !== false, keys: keys.get(t.id) })),
    ...[...known].filter(([id]) => !ids.has(id)).map(([id, name]) => ({ id, name, shown: !keys.has(id), keys: keys.get(id) })),
  ];
}

/**
 * A row of tiles as the player arranged it: `tiles` maps each id to its tile. At most 6 a row,
 * spread evenly over the rows; the tiles of a shorter last row grow to fill it.
 */
export function ArrangedDeck({ deck, layout, tiles, shortcuts }) {
  const shown = arrange(deck, layout, shortcuts).filter((t) => t.shown && tiles[t.id]);
  if (!shown.length) return null;
  const rows = Math.ceil(shown.length / 6);
  return html`<${Deck} columns=${Math.ceil(shown.length / rows)}>${shown.map((t) => tiles[t.id])}<//>`;
}

/** Right column of a screen: a heading in the mode colour, then rows. */
export function Context({ title, children }) {
  return html`
    <aside class="context">
      <div class="panels">
        ${title && html`<h2 class="context-title">${title}</h2>`}
        ${children}
        <p class="legal">Projet non officiel, non affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.</p>
      </div>
    </aside>`;
}

/** One line of the context column: name on the left, value on the right. */
export function Line({ label, children, tone = '', onPress }) {
  const body = html`<span>${label}</span><b class=${tone}>${children}</b>`;
  return onPress
    ? html`<button class="line link" onClick=${onPress}>${body}</button>`
    : html`<div class="line">${body}</div>`;
}

/** Slanted segments, lit up to `level` of `max`, in the colour `color`. */
export function Segments({ level, max, color }) {
  return html`
    <span class="segs" style=${`--x: ${color}`}>
      ${Array.from({ length: max }, (_, i) => html`<i class=${i < level ? 'on' : ''}></i>`)}
    </span>`;
}
