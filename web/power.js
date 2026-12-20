// Power distribution MFD: weapons / thrusters / shields points, like the game's power screen.
// The game reports none of it, so the levels are the bridge's estimate (see bridge/src/power.rs):
// they start at the base level when the ship powers on or after "Synchroniser" (the game's reset
// key), then follow each key the bridge presses. Every key press comes from a tap here.

import { h } from 'preact';
import htm from 'htm';

import { Icon } from './icons.js';

const html = htm.bind(h);

const SYSTEMS = [
  ['weapons', 'Armes', 'weapons'],
  ['thrusters', 'Moteurs', 'engines'],
  ['shields', 'Boucliers', 'shields'],
];
const PRESETS = [
  ['weapons', 'Attaque'],
  ['thrusters', 'Fuite'],
  ['shields', 'Défense'],
  [null, 'Équilibré'],
];

export function PowerMfd({ connection, power, nav }) {
  if (!power) return null;
  const { levels, synced, settings: s } = power;
  const busy = !!nav?.running;
  const send = (type, payload) => connection.request(type, payload);
  const pips = Array.from({ length: s.max }, (_, i) => s.max - i); // top to bottom

  return html`
    <section class="panel power-mfd">
      <h2>Répartition d'énergie</h2>
      <div class="pw-columns">
        ${SYSTEMS.map(([id, label, icon], i) => html`
          <div class="pw-col pw-${id}">
            <div class="pw-pips" role="group" aria-label=${`${label} : ${levels[i]} sur ${s.max}`}>
              ${pips.map((n) => html`
                <button class="pw-pip ${n <= levels[i] ? 'on' : ''}" disabled=${busy}
                        aria-label=${`${label} au niveau ${n}`} onClick=${() => send('powerLevel', { system: id, level: n })}></button>`)}
              <button class="pw-zero ${levels[i] === 0 ? 'on' : ''}" disabled=${busy}
                      aria-label=${`${label} au niveau 0`} onClick=${() => send('powerLevel', { system: id, level: 0 })}>0</button>
            </div>
            <b class="pw-value">${levels[i]}<small>/${s.max}</small></b>
            <button class="system pw-plus" disabled=${busy} onClick=${() => send('powerRaise', { system: id })}>
              <${Icon} name=${icon} /><span>${label} +</span><small>${s.keys[i]}</small>
            </button>
          </div>`)}
      </div>
      <div class="pw-presets">
        ${PRESETS.map(([system, label]) => html`
          <button class="mode" disabled=${busy} onClick=${() => send('powerPreset', { system })}>${label}</button>`)}
      </div>
      <div class="pw-sync ${synced ? '' : 'warn'}">
        <span>${synced
          ? 'Estimation : suit les appuis faits ici.'
          : 'Pas encore synchronisé : la jauge suppose la répartition par défaut.'}</span>
        <button class="mode ${synced ? '' : 'on'}" disabled=${busy} onClick=${() => send('powerReset', {})}>
          <${Icon} name="refresh" /> Synchroniser <small>${s.resetKey}</small>
        </button>
      </div>
      <p class="muted small">Le jeu ne donne pas les niveaux : StarOS envoie tes touches (${s.keys.join(', ')}, ${s.resetKey}) et compte. Si tu changes l'énergie au clavier, appuie sur Synchroniser.</p>
    </section>`;
}

/** Saves the power settings (keys, model, levels): the bridge takes the whole set. */
export const savePower = (connection, settings) =>
  connection.request('powerSettings', { settings }, 'Réglages enregistrés');

export const POWER_SYSTEMS = SYSTEMS;
