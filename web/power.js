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
import { keyLabel } from './keys.js';
import { Count } from './fx.js';
import { Tile, ArrangedDeck, Context, Line } from './tiles.js';

const html = htm.bind(h);

const SYSTEMS = [
  ['weapons', 'Armes', 'weapons'],
  ['thrusters', 'Moteurs', 'engines'],
  ['shields', 'Boucliers', 'shields'],
];
const IS_ON = { weapons: (p) => p.weapons, thrusters: (p) => p.engines, shields: (p) => p.shieldGenerators && p.shieldEmitters };
const PRESETS = [
  ['weapons', 'Attaque'],
  ['thrusters', 'Fuite'],
  ['shields', 'Défense'],
  [null, 'Équilibré'],
];
const MODE_LABEL = { scm: 'SCM', nav: 'NAV' };
export const MODELS = [
  ['triangle', 'Prend aux autres', 'Monter un système en baisse un autre (le total reste le même).'],
  ['independent', 'Indépendant', 'Chaque système monte et descend seul.'],
];

const sender = (connection) => (type, payload) => connection.request(type, payload);

/** Left area of the Énergie tab: one tall column per system, tap a slot to go to that level. */
export function PowerView({ connection, power, nav, vehicle }) {
  if (!power) {
    return html`<section class="viewport pw-view"><p class="pw-empty muted">En attente du relais…</p></section>`;
  }
  const { levels, settings: s, max } = power;
  const busy = !!nav?.running && !power.pending; // another macro has the keyboard
  const send = sender(connection);
  const top = Math.max(...max);

  return html`
    <section class="viewport pw-view ${busy || power.pending ? 'busy' : ''}">
      <header class="pw-head rv">
        <div class="tone-tag"><i></i>${MODE_LABEL[power.mode] ?? 'SCM'} · Répartition d'énergie</div>
        <p>${power.ship
          ? html`${power.ship.name} · ${max.join(' / ')} slots${power.ship.configured ? '' : ' (valeurs par défaut)'}`
          : 'Aucun vaisseau piloté : valeurs par défaut'}</p>
      </header>
      <div class="pw-columns" style=${`--n: ${top}`}>
        ${SYSTEMS.map(([id, label, icon], i) => {
          const off = id === 'shields' && power.mode === 'nav'; // the game has no shields in NAV
          // At 0 its component is turned off in the game (power.rs); + turns it back on.
          const down = !off && (levels[i] === 0 || (vehicle?.power?.powerplants && !IS_ON[id](vehicle.power)));
          return html`
          <div class="pw-col pw-${id} ${off || down ? 'off' : ''}">
            <div class="pw-label"><${Icon} name=${icon} /><span>${label}</span></div>
            ${off ? html`<b class="pw-value">Désactivés<small>en mode NAV</small></b>`
              : down ? html`<b class="pw-value">${id === 'weapons' ? 'Éteintes' : 'Éteints'}<small>${levels[i]}/${max[i]}</small></b>`
              : html`<b class="pw-value"><${Count} value=${levels[i]} /><small>/${max[i]}</small></b>`}
            <div class="pw-pips" role="group" aria-label=${off ? `${label} : désactivés en mode NAV` : `${label} : ${levels[i]} sur ${max[i]}`}>
              ${Array.from({ length: top }, (_, k) => top - k).map((n) => n > max[i]
                ? html`<span class="pw-pip none"></span>`
                : html`<button class="pw-pip ${!off && n <= levels[i] ? 'on' : ''}" disabled=${busy || off}
                          aria-label=${`${label} au niveau ${n}`} onClick=${() => send('powerLevel', { system: id, level: n })}></button>`)}
              <button class="pw-zero ${!off && levels[i] === 0 ? 'on' : ''}" disabled=${busy || off}
                      aria-label=${`${label} au niveau 0`} onClick=${() => send('powerLevel', { system: id, level: 0 })}>0</button>
            </div>
            <div class="pw-step">
              <button class="system pw-btn" disabled=${busy || off} aria-label=${`${label} moins`}
                      onClick=${() => send('powerLower', { system: id })}>−<small>${s.downKeys[i] ? keyLabel(s.downKeys[i]) : 'auto'}</small></button>
              <button class="system pw-btn" disabled=${busy || off} aria-label=${`${label} plus`}
                      onClick=${() => send('powerRaise', { system: id })}>+<small>${keyLabel(s.keys[i])}</small></button>
            </div>
          </div>`;
        })}
      </div>
    </section>`;
}

/** Right column of the Énergie tab: the ship, the state of the estimate, and Synchroniser. */
export function PowerContext({ connection, power, nav }) {
  if (!power) return html`<${Context} title="Énergie"><p class="muted">En attente du relais…</p><//>`;
  const { synced, settings: s, model, max } = power;
  const busy = !!nav?.running && !power.pending; // another macro has the keyboard
  const send = sender(connection);
  const behaviour = MODELS.find(([id]) => id === model);
  return html`
    <${Context} title=${power.ship ? `Vaisseau · ${power.ship.name}` : 'Vaisseau'}>
      <${Line} label="Slots">${max.join(' / ')}<//>
      <${Line} label="Comportement">${behaviour?.[1]}<//>
      <${Line} label="Estimation" tone=${busy || power.pending ? '' : synced ? 'ok' : 'warn'}>${busy || power.pending ? 'Envoi des touches…' : synced ? 'À jour' : 'À synchroniser'}<//>
      <button class="tile wide ${synced ? '' : 'primary'}" disabled=${busy} onClick=${() => send('powerReset', {})}>
        <span>Réinitialiser · ${keyLabel(s.resetKey)}</span><b>Synchroniser</b>
      </button>
      <p class="muted small">Si tu changes l'énergie au clavier dans le jeu, appuie sur Synchroniser.</p>
      <p class="muted small">${behaviour?.[1]} : ${behaviour?.[2]} Le jeu garde une répartition pour le mode SCM et une pour le mode NAV : StarOS suit le mode du vaisseau et affiche celle du mode en cours (Synchroniser ne remet à zéro que celle-ci).</p>
      <p class="muted small">Le jeu ne donne pas les niveaux : StarOS envoie tes touches et compte. « auto » : pas de touche « diminuer », StarOS réinitialise (${keyLabel(s.resetKey)}) puis remonte. Slots, touches et comportement se règlent dans les Réglages. Les slots changent un par un ; à 0, le composant est éteint dans le jeu, et rallumé quand il remonte.</p>
    <//>`;
}

/** Tiles of the Énergie tab: the four presets. */
export function PowerDeck({ connection, power, nav, layout }) {
  const busy = !power || (!!nav?.running && !power.pending);
  const send = sender(connection);
  const tiles = Object.fromEntries(PRESETS.map(([system, label]) => [system ?? 'even', html`
    <${Tile} key=${system ?? 'even'} label="Preset" value=${label} enabled=${!busy} onPress=${() => send('powerPreset', { system })} />`]));
  return html`<${ArrangedDeck} deck="power" layout=${layout} tiles=${tiles} />`;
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
export function PowerShipSetup({ power, connection, wait }) {
  const ship = power?.ship;
  const [later, setLater] = useState(() => sessionStorage.getItem(DISMISSED) ?? '');
  const [draft, setDraft] = useState(null);
  useEffect(() => {
    if (ship && !ship.configured) setDraft({ max: [...power.max], model: power.model });
  }, [ship?.id, ship?.configured]);
  if (wait || !ship || ship.configured || later === ship.id || !draft) return null;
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
