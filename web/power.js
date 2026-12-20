// Power distribution MFD: weapons / thrusters / shields points, like the game's power screen.
// The game reports none of it, so the levels are the bridge's estimate (see bridge/src/power.rs):
// they start at the base level when the ship powers on or after "Synchroniser" (the game's reset
// key), then follow each key the bridge presses. Every key press comes from a tap here.
// Each ship has its own slots per system and sharing model, asked once in PowerShipSetup.

import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { Portal } from './nav.js';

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
export const MODELS = [
  ['triangle', 'Prend aux autres', 'Monter un système en baisse un autre (le total reste le même).'],
  ['independent', 'Indépendant', 'Chaque système monte et descend seul.'],
];

export function PowerMfd({ connection, power, nav }) {
  if (!power) return null;
  const { levels, synced, settings: s, max } = power;
  const busy = !!nav?.running;
  const send = (type, payload) => connection.request(type, payload);
  const top = Math.max(...max);

  return html`
    <section class="panel power-mfd">
      <h2>Répartition d'énergie</h2>
      ${power.ship && html`<p class="pw-ship muted small">${power.ship.name} · ${max.join(' / ')} slots</p>`}
      <div class="pw-columns">
        ${SYSTEMS.map(([id, label, icon], i) => html`
          <div class="pw-col pw-${id}">
            <div class="pw-pips" role="group" aria-label=${`${label} : ${levels[i]} sur ${max[i]}`}>
              ${Array.from({ length: top }, (_, k) => top - k).map((n) => n > max[i]
                ? html`<span class="pw-pip none"></span>`
                : html`<button class="pw-pip ${n <= levels[i] ? 'on' : ''}" disabled=${busy}
                          aria-label=${`${label} au niveau ${n}`} onClick=${() => send('powerLevel', { system: id, level: n })}></button>`)}
              <button class="pw-zero ${levels[i] === 0 ? 'on' : ''}" disabled=${busy}
                      aria-label=${`${label} au niveau 0`} onClick=${() => send('powerLevel', { system: id, level: 0 })}>0</button>
            </div>
            <b class="pw-value">${levels[i]}<small>/${max[i]}</small></b>
            <div class="pw-label"><${Icon} name=${icon} /><span>${label}</span></div>
            <div class="pw-step">
              <button class="system pw-btn" disabled=${busy} aria-label=${`${label} moins`}
                      onClick=${() => send('powerLower', { system: id })}>−<small>${s.downKeys[i] || 'auto'}</small></button>
              <button class="system pw-btn" disabled=${busy} aria-label=${`${label} plus`}
                      onClick=${() => send('powerRaise', { system: id })}>+<small>${s.keys[i]}</small></button>
            </div>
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
      <p class="muted small">Le jeu ne donne pas les niveaux : StarOS envoie tes touches et compte. « auto » : pas de touche « diminuer » renseignée, StarOS réinitialise (${s.resetKey}) puis remonte. Si tu changes l'énergie au clavier, appuie sur Synchroniser.</p>
    </section>`;
}

/** − value + : big targets for the iPad, no keyboard. */
export function Stepper({ value, min, max, onChange, label }) {
  return html`
    <div class="stepper-num" role="group" aria-label=${label}>
      <button class="mode" disabled=${value <= min} aria-label=${`${label} moins`} onClick=${() => onChange(value - 1)}>−</button>
      <b>${value}</b>
      <button class="mode" disabled=${value >= max} aria-label=${`${label} plus`} onClick=${() => onChange(value + 1)}>+</button>
    </div>`;
}

/** Slots per system and sharing model: the setup dialog's body, also used in the settings. */
export function ShipLayout({ max, model, onChange }) {
  return html`
    <div class="pw-layout">
      ${SYSTEMS.map(([, label, icon], i) => html`
        <div class="row setting pw-layout-row pw-${SYSTEMS[i][0]}">
          <span><${Icon} name=${icon} /> ${label}</span>
          <${Stepper} label=${`Slots ${label}`} value=${max[i]} min=${1} max=${10}
                      onChange=${(v) => { const next = [...max]; next[i] = v; onChange({ max: next, model }); }} />
        </div>`)}
      <div class="pw-field">
        <span>Quand un système monte</span>
        <div class="segmented two">
          ${MODELS.map(([id, label]) => html`
            <button class="mode ${model === id ? 'on' : ''}" onClick=${() => onChange({ max, model: id })}>${label}</button>`)}
        </div>
        <small class="muted">${MODELS.find(([id]) => id === model)?.[2]}</small>
      </div>
    </div>`;
}

const DISMISSED = 'staros.powerSetupLater';

/**
 * Opens by itself the first time the player flies a ship whose power isn't configured, to set its
 * slots per system. "Plus tard" closes it for this ship until the app is reopened.
 */
export function PowerShipSetup({ power, connection }) {
  const ship = power?.ship;
  const [later, setLater] = useState(() => sessionStorage.getItem(DISMISSED) ?? '');
  const [draft, setDraft] = useState(null);
  useEffect(() => {
    if (ship && !ship.configured) setDraft({ max: [...power.max], model: power.model });
  }, [ship?.id, ship?.configured]);
  if (!ship || ship.configured || later === ship.id || !draft) return null;
  const close = () => {
    try { sessionStorage.setItem(DISMISSED, ship.id); } catch { /* private browsing */ }
    setLater(ship.id);
  };
  const save = async () => {
    const reply = await connection.request('powerShip', { ship: ship.id, name: ship.name, ...draft }, `Énergie du ${ship.name} enregistrée`);
    if (reply?.outcome === 'ok') setDraft(null);
  };
  return html`
    <${Portal}>
      <div class="modal-backdrop">
        <div class="modal pw-modal" role="dialog" aria-modal="true" aria-labelledby="pw-setup-title">
          <div class="modal-head">
            <h2 id="pw-setup-title"><${Icon} name="power" /> Énergie du ${ship.name}</h2>
            <button class="close" aria-label="Plus tard" onClick=${close}>✕</button>
          </div>
          <p>Premier vol avec ce vaisseau : indique le nombre de slots d'énergie de chaque système, comme sur l'écran d'énergie du jeu. StarOS le garde pour ce vaisseau.</p>
          <${ShipLayout} max=${draft.max} model=${draft.model} onChange=${setDraft} />
          <div class="modal-foot compact">
            <button class="mode" onClick=${close}>Plus tard</button>
            <button class="mode on primary" onClick=${save}>Enregistrer</button>
          </div>
        </div>
      </div>
    <//>`;
}

/** Saves the power settings (keys, defaults): the bridge takes the whole set and keeps the ships. */
export const savePower = (connection, settings) =>
  connection.request('powerSettings', { settings }, 'Réglages enregistrés');

export const POWER_SYSTEMS = SYSTEMS;
