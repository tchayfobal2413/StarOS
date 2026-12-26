// Shared layout pieces of the cockpit look: action tiles along the bottom, and the context rows of
// the right column. Each tile sends at most one action, and only when tapped.

import { h } from './vendor/preact.js';
import { useEffect, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { EditBar, useTileEdit } from './tile-edit.js';

const html = htm.bind(h);

/**
 * A large action tile: a small label above (what it is, or its state), the action below.
 * `on` lights it (system running, door open…); `primary` fills it in the mode colour, for the
 * main action of the moment; `care` marks one that must not be tapped by mistake.
 */
export function Tile({ label, value, on = false, primary = false, care = false, enabled = true, title, onPress }) {
  return html`
    <button class="tile ${on ? 'on' : ''} ${primary ? 'primary' : ''} ${care ? 'care' : ''}" disabled=${!enabled} title=${title} onClick=${onPress}>
      <span>${on && html`<i></i>`}${label}</span><b>${value}</b>
    </button>`;
}

/**
 * The tiles of each row the player can arrange (hide, move, resize), by id. The relay keeps
 * the order, the hidden tiles and the sizes (layout.rs), the same for every iPad and every ship.
 */
export const DECK_TILES = {
  ship: [
    ['gear', "Train d'atterrissage"], ['hangar', 'Tour de contrôle'], ['doors', 'Portes'], ['lights', 'Lumières'],
    ['vtol', 'VTOL'], ['locks', 'Verrouillage des portes'], ['view', 'Réinitialiser la vue'], ['master', 'Alimentation'],
    ['weapons', 'Énergie armes'], ['thrusters', 'Énergie moteurs'], ['shields', 'Énergie boucliers'], ['mode', 'Mode SCM / NAV'],
  ],
  foot: [
    ['mobiglas', 'mobiGlas'], ['helmet', 'Casque'], ['visor', 'Essuyer visière'],
    ['flashlight', 'Lampe torche'], ['inventory', 'Inventaire'], ['heal', "Soin d'urgence"], ['view', 'Réinitialiser la vue'],
  ],
  power: [['weapons', 'Attaque'], ['thrusters', 'Fuite'], ['shields', 'Défense'], ['even', 'Équilibré']],
};
/** Off the page until the player adds them: the page shows them elsewhere. A row already arranged keeps what it had. */
const EXTRA = { ship: ['weapons', 'thrusters', 'shields', 'mode'] };
/** Where the tiles stood before that: a row arranged then still gets the ones it doesn't know in this order. */
const BEFORE = ['master', 'weapons', 'shields', 'thrusters', 'mode', 'view', 'doors', 'locks', 'gear', 'hangar', 'vtol', 'lights'];
/** The rows that can also show the player's own shortcuts (shortcuts.js). */
export const SHORTCUT_DECKS = [['ship', 'Vol'], ['foot', 'À pied']];
export const DECK_NAMES = [['ship', 'Vol'], ['foot', 'À pied'], ['power', 'Énergie']];

/**
 * A row's tiles in the player's order, `{id, name, shown, size}`: the saved ones it still knows, then
 * the others (tiles added since) at the end, shown; without a saved row, the default one. The player's `shortcuts` follow, hidden until
 * they choose where to show them; they carry their `keys`.
 */
export function arrange(deck, layout, shortcuts = []) {
  const own = SHORTCUT_DECKS.some(([id]) => id === deck) ? shortcuts ?? [] : [];
  const keys = new Map(own.map((s) => [s.id, s.key]));
  const known = new Map([...DECK_TILES[deck], ...own.map((s) => [s.id, s.name])]);
  const saved = (layout?.[deck] ?? []).filter((t) => known.has(t.id));
  const extra = layout?.[deck]?.length ? [] : EXTRA[deck] ?? [];
  const ids = new Set(saved.map((t) => t.id));
  const others = [...known].filter(([id]) => !ids.has(id));
  if (deck === 'ship' && !extra.length) others.sort(([a, , i = BEFORE.indexOf(a)], [b, , j = BEFORE.indexOf(b)]) => (i < 0 || j < 0 ? (i < 0) - (j < 0) : i - j)); // the shortcuts last
  return [
    ...saved.map((t) => ({ id: t.id, name: known.get(t.id), shown: t.shown !== false, size: t.size, keys: keys.get(t.id) })),
    ...others.map(([id, name]) => ({ id, name, shown: !keys.has(id) && !extra.includes(id), keys: keys.get(id) })),
  ];
}

/** A tile as the relay keeps it. */
export const stored = ({ id, shown, size }) => (size ? { id, shown, size } : { id, shown });

/** The sizes a tile can be given: columns and rows. Without one, it takes a column and what is left in its row. */
export const SIZES = [['small', 'Petit', 1, 1], ['wide', 'Large', 2, 1], ['large', 'Grand', 2, 2]];
const spanOf = (size) => SIZES.find(([id]) => id === size)?.slice(2) ?? [1, 1];

/**
 * Puts the tiles in `cols` columns, each in the first place it fits; those without a size (or wide ones) then
 * fill the holes of their row. `raise`: how many of the last large tiles go to the bottom right corner first, the
 * others flowing round them.
 */
function pack(list, cols, raise = 0) {
  const grid = [];
  const free = (r, c) => !grid[r]?.[c];
  const put = ({ size }, r, c) => {
    const [w, hh] = spanOf(size);
    if (![...Array(w * hh)].every((_, k) => free(r + Math.floor(k / w), c + (k % w)))) return null;
    const cell = { r, c, w, h: hh, grows: !size };
    for (let k = 0; k < w * hh; k++) (grid[r + Math.floor(k / w)] ??= [])[c + (k % w)] = cell;
    return cell;
  };
  const raised = new Map(), total = list.reduce((sum, t) => sum + spanOf(t.size)[0] * spanOf(t.size)[1], 0);
  for (const t of list.filter((x) => x.size === 'large').slice(-raise || list.length).reverse()) {
    let cell = null;
    for (let r = Math.max(0, Math.ceil(total / cols) - 2); r >= 0 && !cell; r--) for (let c = cols - 2; c >= 0 && !cell; c--) cell = put(t, r, c);
    if (cell) raised.set(t, cell);
  }
  const cells = list.map((t) => {
    if (raised.has(t)) return raised.get(t);
    const [w] = spanOf(t.size);
    for (let r = 0; ; r++) {
      for (let c = 0; c + w <= cols; c++) {
        const cell = put(t, r, c);
        if (cell) return cell;
      }
    }
  });
  let holes = 0, empty = 0; // before and after filling
  for (let r = 0; r < grid.length; r++) {
    // Each stretch of the row between two-row tiles is shared among its own tiles.
    for (let c = 0; c < cols; c++) {
      const from = c, inside = [];
      while (c < cols && (free(r, c) || grid[r][c].h === 1)) { if (!free(r, c) && !inside.includes(grid[r][c])) inside.push(grid[r][c]); c++; }
      let left = c - from - inside.reduce((sum, x) => sum + x.w, 0);
      holes += left;
      // The last ones first, as in a shorter last row; without any, the wide ones: a small tile stays small.
      const grow = (inside.some((x) => x.grows) ? inside.filter((x) => x.grows) : inside.filter((x) => x.w > 1)).reverse();
      if (!grow.length) empty += left;
      if (!left || !grow.length) continue;
      for (let k = 0; left > 0; k++, left--) grow[k % grow.length].w++;
      let at = from;
      for (const x of inside) { x.c = at; at += x.w; }
    }
  }
  return { cols, rows: grid.length, cells, cost: grid.length * 10000 + empty * 100 + holes + raise * 3 };
}

/**
 * Where each tile goes when the player gave a size to some, in at most `max` columns: the fewest rows,
 * then the fewest holes, then the closest to their order. Null when no tile has a size: they are spread evenly (see ArrangedDeck).
 */
export function place(list, max = 6) {
  if (!list.some((t) => t.size)) return null;
  let best = null;
  const large = list.filter((t) => t.size === 'large').length;
  for (let cols = Math.max(...list.map((t) => spanOf(t.size)[0])); cols <= max; cols++) {
    for (let raise = 0; raise <= large; raise++) {
      const plan = pack(list, cols, raise);
      if (!best || plan.cost < best.cost) best = plan;
    }
  }
  return best;
}

/** How a list of tiles is laid out: the class and style of the row, and the style of each tile. */
export function arrangement(list, max = 6) {
  const plan = place(list, max);
  if (plan) {
    return {
      kind: `sized ${plan.cols > 4 ? '' : 'roomy'}`, style: `--grid: ${plan.cols}`, rows: plan.rows,
      tile: (i) => { const x = plan.cells[i]; return `grid-area: ${x.r + 1} / ${x.c + 1} / span ${x.h} / span ${x.w}`; },
    };
  }
  // At most 6 a row (or `max`), spread evenly over the rows; the tiles of a shorter last row grow to fill it.
  const rows = Math.ceil(list.length / Math.max(6, max));
  const cols = Math.ceil(list.length / rows);
  return { kind: cols > 4 ? '' : 'roomy', style: `--cols: ${cols}`, rows: Math.ceil(list.length / max), tile: (i) => `order: ${i}` };
}

const NARROW = matchMedia('(max-width: 900px)'); // as in style.css
function useNarrow() {
  const [narrow, setNarrow] = useState(NARROW.matches);
  useEffect(() => {
    const change = () => setNarrow(NARROW.matches);
    NARROW.addEventListener('change', change);
    return () => NARROW.removeEventListener('change', change);
  }, []);
  return narrow;
}

/**
 * A row of tiles as the player arranged it: `tiles` maps each id to its tile. With a `connection`, a long
 * press on a tile lets them move, resize, take off and add tiles (tile-edit.js); `nav` holds their own shortcuts.
 */
export function ArrangedDeck({ deck, layout, tiles, nav, connection }) {
  const store = connection && ((next, done) => connection.request('layoutSave', { layout: { [deck]: next.map(stored) } }, done));
  const edit = useTileEdit({ list: arrange(deck, layout, nav?.shortcuts), source: layout, store });
  const shown = edit.list.filter((t) => t.shown && tiles[t.id]);
  if (!shown.length) return null;
  return html`<${TileRow} edit=${edit} shown=${shown} own=${{ deck, nav, layout, connection }} render=${(t) => tiles[t.id]} />`;
}

/** A row of tiles that can be edited: `render` gives each one's button. `max` tiles a row and `lines` before it scrolls, wide then narrow; `own`: see EditBar. */
export function TileRow({ edit, shown, render, own, kind = '', max = [6, 4], lines = [3, 5] }) {
  const narrow = Number(useNarrow());
  const plan = arrangement(shown, max[narrow]);
  const tall = plan.rows > lines[narrow]; // then the row scrolls, to leave room for the 3D view
  // While editing, the elements stay in the same order (a finger holds one): only their place changes.
  const items = edit.inOrder(shown.map((t, i) => ({ ...t, style: plan.tile(i) })));
  return html`
    ${edit.on && html`<${EditBar} edit=${edit} shown=${shown} own=${own} />`}
    <div class="deck ${kind} ${plan.kind} ${tall ? 'tall' : ''} ${edit.on ? 'editing' : ''}" style=${plan.style} ref=${edit.ref} ...${edit.handlers}>
      ${items.map((t, i) => html`
        <div key=${t.id} data-tile=${t.id} style=${`${t.style}; --i: ${i}`}
             class="tile-slot ${t.size ?? ''} ${edit.held === t.id ? 'held' : ''} ${edit.picked === t.id ? 'picked' : ''}">${render(t)}</div>`)}
    </div>`;
}

/** Right column of a screen: a heading in the mode colour, then rows (`big`: read at a glance in flight). */
export function Context({ title, big = false, children }) {
  return html`
    <aside class="context ${big ? 'big' : ''}">
      <div class="panels">
        ${title && html`<h2 class="context-title">${title}</h2>`}
        ${children}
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
