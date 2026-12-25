// Anti-AFK: every 2 minutes the bridge opens and closes the mobiGlas, for the time the player chose. It only ever
// starts on their tap: from its card in the activities, or from the settings.

import { h } from './vendor/preact.js';
import { useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

const html = htm.bind(h);

const DURATIONS = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']];
const CHOSEN = 'staros.afkMinutes'; // the relay only keeps when it ends

/** Whole minutes left, 0 when it is off. */
export const afkLeft = (afk) => (afk?.until ? Math.max(1, Math.ceil((afk.until - Date.now()) / 60000)) : 0);

/** One button per duration, the one that runs lit, then « Arrêter ». */
export function AfkButtons({ afk, connection }) {
  const [chosen, setChosen] = useState(() => Number(localStorage.getItem(CHOSEN)));
  const left = afkLeft(afk);
  const start = (minutes, label) => {
    try { localStorage.setItem(CHOSEN, minutes); } catch { /* private browsing */ }
    setChosen(minutes);
    connection.request('afkStart', { minutes }, `Anti-AFK : ${label}`);
  };
  return html`
    <div class="afk-buttons">
      ${DURATIONS.map(([m, label]) => {
        const on = left > 0 && chosen === m && left <= m;
        return html`<button key=${m} class="mode ${on ? 'on' : ''}" aria-pressed=${on} onClick=${() => start(m, label)}>${label}</button>`;
      })}
      <button class="mode" disabled=${!left} onClick=${() => connection.request('afkStop', {}, 'Anti-AFK arrêté')}>Arrêter</button>
    </div>`;
}
