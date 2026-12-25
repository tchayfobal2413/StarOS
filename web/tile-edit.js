// Moving and resizing the tiles on the page itself, like the iPad's home screen: a long press on a tile makes
// them float; one is then dragged to its new place, or tapped to choose its size or take it off. Nothing is ever sent to the
// game meanwhile: the tiles' own buttons are out of reach (style.css) and every click in the row is stopped here.
// Each change is saved on the PC with the rest of the layout (layout.rs), or with the favorites (nav.js).

import { h } from './vendor/preact.js';
import { useEffect, useLayoutEffect, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Portal } from './nav.js';
import { SIZES } from './tiles.js';
import { MAX_SHORTCUTS, ShortcutEditor } from './shortcuts.js';
import { Icon } from './icons.js';

const html = htm.bind(h);

const HOLD_MS = 500;
const SLOP = 10; // px a finger may move and still be holding or tapping
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** Stops the click that follows the current touch, wherever it lands. */
function swallowClick() {
  const stop = (event) => { event.stopPropagation(); event.preventDefault(); off(); };
  const off = () => { window.removeEventListener('click', stop, true); window.removeEventListener('pointerdown', off, true); clearTimeout(timer); };
  window.addEventListener('click', stop, true);
  window.addEventListener('pointerdown', off, true); // the next touch is another tap (no click follows a drag)
  const timer = setTimeout(off, 1500);
}

/** `id` put where `target` is, the ones between moving by one place. */
function moved(list, id, target) {
  const from = list.findIndex((t) => t.id === id), to = list.findIndex((t) => t.id === target);
  if (from < 0 || to < 0 || from === to) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/**
 * `list`: the tiles, `{id, name, shown, size}`; `source`: changes when the relay sends them again. `store(list, done)`
 * saves them, showing the message `done`; without it the tiles stay put. `drop`: removing one takes it out of the list for good, and the last one can go.
 */
export function useTileEdit({ list: saved, source, store, drop = false }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  const [held, setHeld] = useState(null); // the tile under the finger, following it
  const [picked, setPicked] = useState(null); // the tile whose sizes are offered
  const [draft, setDraft] = useState(null); // the player's changes, until the relay sends them back
  const saving = useRef(0);
  const press = useRef(null);
  const places = useRef(new Map());
  const order = useRef([]);
  const list = draft ?? saved;
  const now = useRef(null);
  now.current = { list, on, held };

  useEffect(() => { if (!saving.current && !press.current?.lifted) setDraft(null); }, [source]);

  const save = async (next, done) => {
    setDraft(next);
    saving.current += 1;
    await store(next, done);
    saving.current -= 1;
    if (!saving.current && !press.current?.lifted) setDraft(null); // what the relay has, saved or refused
  };
  const leave = () => { letGo(); setOn(false); setPicked(null); };
  const slotOf = (id) => ref.current?.querySelector(`[data-tile="${id}"]`);

  const follow = () => {
    const p = press.current, slot = p?.lifted && slotOf(p.id);
    if (!slot) return;
    const box = ref.current.getBoundingClientRect();
    // Held at the same spot of the tile, even when its new place makes it wider or narrower.
    p.dx = p.x - box.left - p.grabX * slot.offsetWidth - slot.offsetLeft;
    p.dy = p.y - box.top + ref.current.scrollTop - p.grabY * slot.offsetHeight - slot.offsetTop;
    slot.style.transform = `translate(${p.dx}px, ${p.dy}px)`;
  };

  /** The held tile takes the place of the one under the finger. */
  const makeRoom = () => {
    const p = press.current, box = ref.current.getBoundingClientRect();
    const x = p.x - box.left, y = p.y - box.top + ref.current.scrollTop;
    const over = [...ref.current.children].find((s) => x >= s.offsetLeft && x <= s.offsetLeft + s.offsetWidth && y >= s.offsetTop && y <= s.offsetTop + s.offsetHeight)?.dataset.tile ?? null;
    if (over === p.over) return; // tiles of different sizes: the same one again only after leaving it
    p.over = over;
    if (!over || over === p.id) return;
    const next = moved(now.current.list, p.id, over);
    p.changed = true;
    now.current.list = next;
    setDraft(next);
  };

  const lift = () => {
    const p = press.current, slot = slotOf(p.id);
    if (!slot) return;
    clearTimeout(p.timer);
    const box = ref.current.getBoundingClientRect();
    p.lifted = true;
    p.over = p.id;
    p.grabX = (p.startX - box.left - slot.offsetLeft) / slot.offsetWidth;
    p.grabY = (p.startY - box.top + ref.current.scrollTop - slot.offsetTop) / slot.offsetHeight;
    try { ref.current.setPointerCapture(p.pointer); } catch { /* the finger is already up */ }
    if (!now.current.on) {
      order.current = [...ref.current.children].map((s) => s.dataset.tile);
      setOn(true);
    }
    setHeld(p.id);
    setPicked(null);
    // Near an edge of a row that scrolls, it scrolls.
    p.scroller = setInterval(() => {
      const el = ref.current;
      if (!el || el.scrollHeight <= el.clientHeight) return;
      const b = el.getBoundingClientRect();
      const by = p.y < b.top + 30 ? -8 : p.y > b.bottom - 30 ? 8 : 0;
      if (by) { el.scrollTop += by; follow(); makeRoom(); }
    }, 30);
  };

  /** Ends the current touch; the held tile slides into its place. */
  const letGo = () => {
    const p = press.current;
    press.current = null;
    if (!p) return null;
    clearTimeout(p.timer);
    clearInterval(p.scroller);
    if (p.lifted) {
      const slot = slotOf(p.id);
      if (slot) {
        slot.style.transform = '';
        if (!still.matches && (p.dx || p.dy)) slot.animate([{ transform: `translate(${p.dx}px, ${p.dy}px)`, zIndex: 3 }, { transform: 'none', zIndex: 3 }], { duration: 180, easing: 'ease-out' });
      }
      setHeld(null);
    }
    return p;
  };

  const handlers = !store ? {} : {
    onPointerDown: (e) => {
      const id = e.target.closest?.('.tile-slot')?.dataset.tile;
      if (!id || press.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const p = { id, pointer: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY };
      press.current = p;
      // Already editing: a move is enough to lift, and a tap offers the sizes.
      if (!now.current.on) p.timer = setTimeout(lift, HOLD_MS);
    },
    onPointerMove: (e) => {
      const p = press.current;
      if (!p || e.pointerId !== p.pointer) return;
      p.x = e.clientX;
      p.y = e.clientY;
      const far = Math.hypot(p.x - p.startX, p.y - p.startY) > SLOP;
      if (far) p.far = true;
      if (!p.lifted) {
        if (!far) return;
        if (!now.current.on) { letGo(); return; } // scrolling, not holding
        lift();
      }
      follow();
      if (p.far) makeRoom();
    },
    onPointerUp: (e) => {
      if (press.current?.pointer !== e.pointerId) return;
      const p = letGo();
      if (!p.lifted && !now.current.on) return; // a normal tap: the tile's own button does its work
      swallowClick();
      if (p.changed) save(now.current.list);
      else if (!p.far) setPicked((id) => (id === p.id ? null : p.id));
    },
    onPointerCancel: (e) => {
      if (press.current?.pointer !== e.pointerId) return;
      const p = letGo();
      if (p.changed) save(now.current.list);
    },
    onClickCapture: (e) => { if (now.current.on) { e.stopPropagation(); e.preventDefault(); } },
    onContextMenu: (e) => e.preventDefault(),
  };

  // Once a tile is held, the finger moves it instead of scrolling the page.
  const present = !!ref.current;
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const block = (e) => { if ((press.current?.lifted || now.current.on) && e.cancelable) e.preventDefault(); };
    el.addEventListener('touchmove', block, { passive: false });
    return () => el.removeEventListener('touchmove', block);
  }, [present, !store]);
  useEffect(() => () => { clearTimeout(press.current?.timer); clearInterval(press.current?.scroller); }, []);

  // A tap outside the tiles ends the mode, and does only that (except on the tabs).
  useEffect(() => {
    if (!on) return undefined;
    const outside = (e) => {
      if (e.target.closest?.('.deck, .tile-bar, .tile-tray, .tile-sizes, .modal-backdrop')) return;
      if (!e.target.closest?.('.tabs')) swallowClick();
      leave();
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [on]);

  // The tiles that make room slide to their new place.
  useLayoutEffect(() => {
    const before = places.current, after = new Map();
    for (const slot of ref.current?.children ?? []) {
      const id = slot.dataset.tile, at = [slot.offsetLeft, slot.offsetTop];
      after.set(id, at);
      const was = before.get(id);
      if (on && was && id !== held && !still.matches && (was[0] !== at[0] || was[1] !== at[1])) {
        slot.animate([{ transform: `translate(${was[0] - at[0]}px, ${was[1] - at[1]}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      }
    }
    places.current = after;
    follow();
  });

  const resize = (id, size) => save(now.current.list.map((t) => (t.id === id ? { ...t, size: t.size === size ? undefined : size } : t)));
  /** Puts a tile back on the page, after the others. */
  const add = (id) => save([...now.current.list.filter((t) => t.id !== id), { ...now.current.list.find((t) => t.id === id), shown: true }]);
  /** Takes a tile off the page; it is then among those to add. */
  const remove = (tile) => {
    setPicked(null);
    if (drop) { save(now.current.list.filter((t) => t.id !== tile.id), `${tile.name} retiré des favoris`); return; }
    save(now.current.list.map((t) => (t.id === tile.id ? { ...t, shown: false } : t)), `Tuile « ${tile.name} » retirée : elle reste dans « Ajouter une tuile »`);
  };
  const inOrder = (items) => {
    if (!on) return items;
    const rank = (t) => { const i = order.current.indexOf(t.id); return i < 0 ? order.current.length : i; };
    return [...items].sort((a, b) => rank(a) - rank(b));
  };
  return { ref, on, held, picked, list, handlers, inOrder, leave, resize, add, remove, slotOf, drop };
}

/**
 * Above the tiles while they float: what to do, « Terminé », and the sizes of the tile tapped. With `own` ({deck, nav,
 * layout, connection}), also the tiles that can be added, and a new shortcut.
 */
export function EditBar({ edit, shown, own }) {
  const done = useRef(null);
  const [making, setMaking] = useState(false);
  const tile = shown.find((t) => t.id === edit.picked);
  const end = html`<button class="mode on" ref=${done} onClick=${edit.leave}>Terminé</button>`;
  return html`
    ${own ? html`
      <div class="tile-tray">
        <div>
          <header><p>Ajouter une tuile<small>Glisse une tuile pour la déplacer, touche-la pour sa taille ou la retirer.</small></p>${end}</header>
          <div class="tile-adds">
            ${edit.list.filter((t) => !t.shown).map((t) => html`<button key=${t.id} class="mode" onClick=${() => edit.add(t.id)}><i>+</i>${t.name}</button>`)}
            ${own.nav && html`<button key="new" class="mode" disabled=${(own.nav.shortcuts ?? []).length >= MAX_SHORTCUTS} onClick=${() => setMaking(true)}><i>+</i>Mon raccourci…</button>`}
          </div>
        </div>
      </div>
      ${making && html`<${ShortcutEditor} shortcut=${{}} ...${own} onClose=${() => setMaking(false)} />`}`
    : html`
      <div class="tile-bar">
        <div>
          <p class=${tile ? 'gone' : ''}>Glisse une tuile pour la déplacer, touche-la pour sa taille ou la retirer.</p>
          ${end}
        </div>
      </div>`}
    ${tile && html`<${Portal}><${SizeMenu} tile=${tile} edit=${edit} done=${done} last=${shown.length === 1 && !edit.drop} /><//>`}`;
}

function SizeMenu({ tile, edit, done, last }) {
  const menu = useRef(null);
  // Over its tile, inside the screen and clear of « Terminé » and of the tiles to add.
  useLayoutEffect(() => {
    const slot = edit.slotOf(tile.id), row = edit.ref.current, el = menu.current;
    if (!slot || !el) return;
    const box = row.getBoundingClientRect(), end = done.current.getBoundingClientRect();
    const tray = done.current.closest('.tile-tray > div')?.getBoundingClientRect().top ?? Infinity;
    const top = Math.max(8, Math.min(tray, box.top + slot.offsetTop - row.scrollTop) - el.offsetHeight - 8);
    const right = top < end.bottom && top + el.offsetHeight > end.top ? end.left - 10 : window.innerWidth - 12;
    const middle = box.left + slot.offsetLeft + slot.offsetWidth / 2;
    el.style.top = `${top}px`;
    el.style.left = `${Math.max(12, Math.min(middle - el.offsetWidth / 2, right - el.offsetWidth))}px`;
  });
  return html`
    <div class="tile-sizes" ref=${menu} role="group" aria-label=${`${tile.name} : taille, retirer`}>
      ${SIZES.map(([id, label]) => html`
        <button key=${id} class="mode ${tile.size === id ? 'on' : ''}" aria-pressed=${tile.size === id} onClick=${() => edit.resize(tile.id, id)}>
          <i class=${`shape ${id}`}></i>${label}
        </button>`)}
      <button class="mode tile-remove" disabled=${last} onClick=${() => edit.remove(tile)}><${Icon} name="trash" /> Retirer</button>
    </div>`;
}
