// Power distribution MFD: weapons / thrusters / shields points, like the game's power screen.
// The game reports none of it, so the levels are the bridge's estimate (see bridge/src/power.rs):
// they start at the base level when the ship powers on or after "Synchroniser" (the game's reset
// key), then follow each key the bridge presses. Every key press comes from a tap here.

import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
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
  const [settingsOpen, setSettingsOpen] = useState(false);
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
      <details class="more" open=${settingsOpen} onToggle=${(e) => setSettingsOpen(e.target.open)}>
        <summary>Réglages de l'énergie</summary>
        ${settingsOpen && html`<${PowerSettings} settings=${s} connection=${connection} />`}
      </details>
    </section>`;
}

function PowerSettings({ settings, connection }) {
  const [draft, setDraft] = useState(settings);
  useEffect(() => setDraft(settings), [JSON.stringify(settings)]);
  const save = (next) => {
    setDraft(next);
    connection.request('powerSettings', { settings: next }, 'Réglages enregistrés');
  };
  const key = (value, change) => html`
    <input class="key-input" maxlength="6" value=${value} onChange=${(e) => change(e.target.value.trim().toUpperCase())} />`;
  const number = (label, field, min, max) => html`
    <label class="pw-field"><span>${label}</span>
      <input type="number" inputmode="numeric" min=${min} max=${max} value=${draft[field]}
             onChange=${(e) => save({ ...draft, [field]: Math.max(min, Math.min(max, parseInt(e.target.value, 10) || min)) })} />
    </label>`;
  return html`
    <div class="pw-settings">
      <div class="pw-keys">
        ${SYSTEMS.map(([, label], i) => html`
          <label class="pw-field"><span>${label} +</span>
            ${key(draft.keys[i], (v) => { const keys = [...draft.keys]; keys[i] = v; save({ ...draft, keys }); })}
          </label>`)}
        <label class="pw-field"><span>Réinitialiser</span>${key(draft.resetKey, (v) => save({ ...draft, resetKey: v }))}</label>
      </div>
      <div class="pw-field">
        <span>Quand un système monte</span>
        <div class="segmented two">
          <button class="mode ${draft.model === 'triangle' ? 'on' : ''}" onClick=${() => save({ ...draft, model: 'triangle' })}>Prend aux autres</button>
          <button class="mode ${draft.model === 'independent' ? 'on' : ''}" onClick=${() => save({ ...draft, model: 'independent' })}>Indépendant</button>
        </div>
      </div>
      <div class="pw-keys">
        ${number('Niveau de base', 'base', 0, 10)}
        ${number('Niveau max', 'max', 1, 10)}
        ${number('Pause (ms)', 'intervalMs', 40, 1000)}
      </div>
      <p class="muted small">Règle ces valeurs pour coller à ton vaisseau : « Prend aux autres » si monter les armes baisse moteurs et boucliers dans le jeu, sinon « Indépendant ». Le niveau de base est celui après un appui sur ${draft.resetKey} ou à l'allumage.</p>
    </div>`;
}
