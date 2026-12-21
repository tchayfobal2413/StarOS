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
