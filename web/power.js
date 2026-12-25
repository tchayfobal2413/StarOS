// Power distribution MFD: weapons / thrusters / shields points, like the game's power screen.
// The game reports none of it, so the levels are the bridge's estimate (see bridge/src/power.rs):
// they start at the base level when the ship powers on or after "Synchroniser" (the game's reset
// key), then follow each key the bridge presses. Every key press comes from a tap here.
// Each ship has its own steps per system and sharing model, asked once in PowerShipSetup.

import { h } from './vendor/preact.js';
import { useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { Portal } from './nav.js';
import { keyLabel } from './keys.js';
import { Count } from './fx.js';
import { ArrangedDeck, Context } from './tiles.js';
import { Row } from './settings-parts.js';

const html = htm.bind(h);

const SYSTEMS = [
  ['weapons', 'Armes', 'weapons'],
  ['thrusters', 'Moteurs', 'engines'],
  ['shields', 'Boucliers', 'shields'],
];
const IS_ON = { weapons: (p) => p.weapons, thrusters: (p) => p.engines, shields: (p) => p.shieldGenerators && p.shieldEmitters };
const PRESETS = [
  ['weapons', 'Attaque', 'Armes au maximum', 'weapons'],
  ['thrusters', 'Fuite', 'Moteurs au maximum', 'engines'],
  ['shields', 'Défense', 'Boucliers au maximum', 'shields'],
  [null, 'Équilibré', 'Tout au même niveau', 'refresh'],
];

/** Whether the levels are the ones a preset gives: everything at the base level, or one system full and the others not above it. */
function isPreset(system, { levels, max, settings }) {
  const even = levels.every((n, i) => n === Math.min(settings.base, max[i]));
  if (!system) return even;
  const k = SYSTEMS.findIndex(([id]) => id === system);
  return !even && levels.every((n, i) => (i === k ? n === max[i] : n <= settings.base));
}
const MODE_LABEL = { scm: 'SCM', nav: 'NAV' };
export const MODELS = [
  ['triangle', 'Prend aux autres', 'Monter un système en baisse un autre (le total reste le même).'],
  ['independent', 'Indépendant', 'Chaque système monte et descend seul.'],
];

const sender = (connection) => (type, payload) => connection.request(type, payload);

/** Left area of the Énergie tab: one tall column per system, tap a step to go to that level. */
export function PowerView({ connection, power, nav, vehicle }) {
  if (!power) {
    return html`<section class="viewport pw-view"><p class="pw-empty muted">En attente du PC…</p></section>`;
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
          ? `${power.ship.name} · ${max.join(' / ')} crans`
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

/** Right column of the Énergie page: whether the levels can be trusted, Synchroniser, and the rest behind a tap. */
export function PowerContext({ connection, power, nav, onSettings }) {
  const [open, setOpen] = useState(null); // 'ship' or 'how'
  if (!power) return html`<${Context} title="Énergie"><p class="muted">En attente du PC…</p><//>`;
  const { synced, settings: s, model, max, ship } = power;
  const working = (!!nav?.running && !power.pending) || power.pending;
  const layout = () => (ship ? setOpen('ship') : onSettings());
  return html`
    <${Context} title=${ship?.name ?? 'Aucun vaisseau'}>
      <p class="pw-say">${working ? 'Envoi des touches…' : synced ? "Le jeu et l'iPad sont d'accord. Si tu changes l'énergie au clavier, synchronise." : 'Les niveaux affichés sont à vérifier : le jeu ne les donne pas.'}</p>
      <button class="tile wide pw-sync ${synced ? '' : 'primary'}" disabled=${!!nav?.running && !power.pending} onClick=${() => connection.request('powerReset', {})}>
        <span>${`Remet le jeu et l'iPad d'accord · ${keyLabel(s.resetKey)}`}</span><b>Synchroniser</b>
      </button>
      <div class="rows">
        <${Row} label="Crans par système" hint=${ship?.configured ? null : 'Valeurs par défaut'} value=${max.join(' / ')} onPress=${layout} />
        <${Row} label="Quand un système monte" value=${MODELS.find(([id]) => id === model)?.[1]} onPress=${layout} />
        <${Row} label="Comment ça marche ?" onPress=${() => setOpen('how')} />
      </div>
    <//>
    ${open === 'ship' && ship && html`<${ShipDialog} key=${ship.id} ship=${ship} power=${power} connection=${connection} onClose=${() => setOpen(null)} />`}
    ${open === 'how' && html`
      <${Portal}>
        <div class="modal-backdrop" onClick=${(e) => e.target === e.currentTarget && setOpen(null)}>
          <div class="modal pw-modal" role="dialog" aria-modal="true" aria-label="Comment ça marche ?">
            <div class="modal-head"><h2><${Icon} name="power" /> Comment ça marche ?</h2><button class="close" aria-label="Fermer" onClick=${() => setOpen(null)}>✕</button></div>
            <ul class="pw-how">
              <li>Le jeu ne donne pas les niveaux d'énergie : StarOS envoie tes touches et compte. Si le compte n'est plus bon, appuie sur Synchroniser.</li>
              <li>Le jeu garde une répartition pour le mode SCM et une pour le mode NAV. StarOS montre celle du mode en cours, et Synchroniser ne remet à zéro que celle-ci.</li>
              <li>À 0, le système est éteint dans le jeu. Il se rallume quand tu le remontes.</li>
              <li>${`Sous le bouton moins, « auto » veut dire qu'aucune touche ne diminue ce système : StarOS réinitialise (${keyLabel(s.resetKey)}) puis remonte.`}</li>
            </ul>
            <div class="modal-foot compact">
              <button class="mode" onClick=${onSettings}>Réglages de l'énergie</button>
              <button class="mode on primary" onClick=${() => setOpen(null)}>OK</button>
            </div>
          </div>
        </div>
      <//>`}`;
}

/** Tiles of the Énergie page: the four presets. */
export function PowerDeck({ connection, power, nav, layout }) {
  const busy = !power || (!!nav?.running && !power.pending);
  const tiles = Object.fromEntries(PRESETS.map(([system, label, text, icon]) => {
    const id = system ?? 'even';
    return [id, html`
      <button key=${id} class="tile preset pw-${id} ${power && isPreset(system, power) ? 'on' : ''}" disabled=${busy} onClick=${() => connection.request('powerPreset', { system })}>
        <${Icon} name=${icon} /><b>${label}</b><span>${text}</span>
      </button>`];
  }));
  return html`<${ArrangedDeck} deck="power" layout=${layout} tiles=${tiles} />`;
}

/** The four presets in small, on the Vol page. */
export function PresetButtons({ connection, power, nav }) {
  const busy = !!nav?.running && !power.pending;
  return html`
    <div class="nrj-presets">
      ${PRESETS.map(([system, label]) => {
        const on = isPreset(system, power);
        return html`<button key=${label} class="mode ${on ? 'on' : ''}" aria-pressed=${on} disabled=${busy} onClick=${() => connection.request('powerPreset', { system })}>${label}</button>`;
      })}
    </div>`;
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

/** Steps per system and sharing model: the setup dialog's body, also used in the settings. */
export function ShipLayout({ max, model, onChange }) {
  return html`
    <div class="pw-layout">
      ${SYSTEMS.map(([, label, icon], i) => html`
        <div class="row setting pw-layout-row pw-${SYSTEMS[i][0]}">
          <span><${Icon} name=${icon} /> ${label}</span>
          <${Stepper} label=${`Crans ${label}`} value=${max[i]} min=${1} max=${10}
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

/** The ship's steps are asked again at the next opening, not before. */
export const skipShipSetup = (id) => { try { if (id) sessionStorage.setItem(DISMISSED, id); } catch { /* private browsing */ } };

/**
 * Opens by itself the first time the player flies a ship whose power isn't configured, to set its
 * steps per system. "Plus tard" closes it for this ship until the app is reopened.
 */
export function PowerShipSetup({ power, connection, wait }) {
  const ship = power?.ship;
  const [later, setLater] = useState(() => sessionStorage.getItem(DISMISSED) ?? '');
  if (wait || !ship || ship.configured || later === ship.id) return null;
  const close = () => {
    skipShipSetup(ship.id);
    setLater(ship.id);
  };
  return html`<${ShipDialog} key=${ship.id} ship=${ship} power=${power} connection=${connection} onClose=${close} first />`;
}

/** The steps and the sharing model of the ship flown; `first`: it was never set. */
function ShipDialog({ ship, power, connection, onClose, first = false }) {
  const [draft, setDraft] = useState({ max: [...power.max], model: power.model });
  const save = async () => {
    const reply = await saveShip(connection, ship, draft);
    if (reply?.outcome === 'ok') onClose();
  };
  return html`
    <${Portal}>
      <div class="modal-backdrop">
        <div class="modal pw-modal" role="dialog" aria-modal="true" aria-labelledby="pw-setup-title">
          <div class="modal-head">
            <h2 id="pw-setup-title"><${Icon} name="power" /> Énergie du ${ship.name}</h2>
            <button class="close" aria-label=${first ? 'Plus tard' : 'Fermer'} onClick=${onClose}>✕</button>
          </div>
          <p>${first ? "Premier vol avec ce vaisseau : indique les crans d'énergie de chaque système, comme sur l'écran d'énergie du jeu. StarOS s'en souvient."
            : "Lis les crans sur l'écran d'énergie du jeu. StarOS s'en souvient pour ce vaisseau."}</p>
          <${ShipLayout} max=${draft.max} model=${draft.model} onChange=${setDraft} />
          <div class="modal-foot compact">
            <button class="mode" onClick=${onClose}>${first ? 'Plus tard' : 'Annuler'}</button>
            <button class="mode on primary" onClick=${save}>Enregistrer</button>
          </div>
        </div>
      </div>
    <//>`;
}

/** Keeps a ship's steps and sharing model on the PC. */
export const saveShip = (connection, ship, layout) =>
  connection.request('powerShip', { ship: ship.id, name: ship.name, ...layout }, `Énergie du ${ship.name} enregistrée`);

/** Saves the power settings (keys, defaults): the bridge takes the whole set and keeps the ships. */
export const savePower = (connection, settings) =>
  connection.request('powerSettings', { settings }, 'Réglages enregistrés');

export const POWER_SYSTEMS = SYSTEMS;
