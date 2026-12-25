// The blocks the settings pages are made of.

import { h } from './vendor/preact.js';
import htm from './vendor/htm.js';

const html = htm.bind(h);

/** A block of settings: a title, what it is for, its rows. */
export function Card({ title, note, wide = false, children }) {
  return html`
    <section class="set-card ${wide ? 'wide' : ''}">
      <h2>${title}</h2>
      ${note && html`<p class="muted small">${note}</p>`}
      ${children}
    </section>`;
}

/** A row with an on/off switch; the whole row can be tapped. */
export function Switch({ label, hint, on, disabled = false, onChange }) {
  return html`
    <button class="set-switch ${on ? 'on' : ''}" role="switch" aria-checked=${on} disabled=${disabled} onClick=${() => onChange(!on)}>
      <span>${label}${hint && html`<small>${hint}</small>`}</span><i></i>
    </button>`;
}

/** A row that opens something (or says a value, without `onPress`): `value` on the right, in the colour of `tone`. */
export function Row({ label, hint, value, tone = '', open, onPress }) {
  const body = html`<span>${label}${hint && html`<small>${hint}</small>`}</span>${value != null && html`<em class=${tone}>${value}</em>`}`;
  return onPress
    ? html`<button class="row-item" aria-expanded=${open} onClick=${onPress}>${body}<u aria-hidden="true">${open ? '▾' : '›'}</u></button>`
    : html`<div class="row-item">${body}</div>`;
}
