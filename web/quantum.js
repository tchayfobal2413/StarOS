// The quantum jump as the game reports it: where to, the time and the distance left. On Vol and on Carte.

import { h } from './vendor/preact.js';
import htm from './vendor/htm.js';

import * as F from './format.js';

const html = htm.bind(h);

export function QuantumBanner({ quantum: q }) {
  return html`
    <div class="quantum">
      <div><b>${q.state === 'traveling' ? 'SAUT QUANTIQUE' : 'ALIGNEMENT QUANTIQUE'}</b>${q.destination && ` → ${q.destination}`}</div>
      ${q.state === 'traveling'
        ? html`<div class="eta">${q.etaSeconds != null && html`<b>${F.duration(q.etaSeconds)}</b>`} ${q.remainingDistance != null && F.distance(q.remainingDistance)}</div>`
        : html`<progress value=${q.calibration} max="1"></progress>`}
    </div>`;
}
