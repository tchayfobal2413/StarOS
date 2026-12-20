// StarOS web app: the ship in 3D, its state, and controls, over the bridge's WebSocket.
// Unofficial and independent: not affiliated with, endorsed or supported by Cloud Imperium Games.

import { h, render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import htm from 'htm';

import * as F from './format.js';
import * as A from './actions.js';
import { Connection, saveAccessCode } from './connection.js';
import { ShipScene, shieldValue } from './scene.js';
import { modelFor } from './models.js';
import { Icon } from './icons.js';
import { loadGroups, learnGroup, groupCount } from './presets.js';
import { CharacterViewport, CharacterSidebar } from './character.js';
import { NavPage, viewReset } from './nav.js';
import { StarMapView } from './mapview.js';
import { HathorView, HathorPanel, HathorButton, HathorAlert, useHathorAlert } from './hathor.js';
import { PowerView, PowerSide, PowerSummary, PowerShipSetup } from './power.js';
import { SettingsPage } from './settings.js';

const html = htm.bind(h);
const connection = new Connection();

function useConnection() {
  const [state, setState] = useState(connection.state);
  useEffect(() => connection.subscribe(setState), []);
  return state;
}

// MARK: - Root

function App() {
  const state = useConnection();
  const [page, setPage] = useState(() => {
    const saved = localStorage.getItem(PAGE_KEY);
    return PAGES.some(([id]) => id === saved) ? saved : 'ship';
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const choose = (id) => {
    setPage(id);
    try { localStorage.setItem(PAGE_KEY, id); } catch { /* private browsing */ }
  };
  const [hathorOpen, setHathorOpen] = useState(() => localStorage.getItem(HATHOR_KEY) === '1');
  const showHathor = (next) => {
    setHathorOpen(next);
    try { localStorage.setItem(HATHOR_KEY, next ? '1' : '0'); } catch { /* private browsing */ }
  };
  // Hathor and the settings each take the right column: opening one closes the other.
  const toggleHathor = () => { setSettingsOpen(false); showHathor(!hathorOpen); };
  const toggleSettings = () => { if (!settingsOpen) showHathor(false); setSettingsOpen(!settingsOpen); };
  const [alert, closeAlert] = useHathorAlert(state.hathor);
  if (state.link === 'needCode') return html`<${CodeScreen} />`;
  const vehicle = state.snapshot?.vehicle ?? null;
  // The game sends the vehicle only while the player sits at its controls: out of it, show the character.
  const onFoot = !vehicle && !!state.snapshot?.pilot;
  const left = hathorOpen ? html`<${HathorView} hathor=${state.hathor} />`
    : onFoot ? html`<${CharacterViewport} state=${state} onViewReset=${viewReset(connection, state.nav, state.actions)} />`
    : page === 'nav' ? html`<${StarMapView} state=${state} connection=${connection} />`
    : page === 'power' ? html`<${PowerView} connection=${connection} power=${state.power} nav=${state.nav} />`
    : html`<${Viewport} state=${state} vehicle=${vehicle} />`;
  // Each right column gets its own key, so it opens scrolled to the top.
  const right = settingsOpen ? html`
      <aside key="settings"><div class="panels">
        <button class="mode wide back" onClick=${toggleSettings}>‹ Retour</button>
        <${SettingsPage} connection=${connection} state=${state} />
      </div></aside>`
    : hathorOpen ? html`
      <aside key="hathor"><div class="panels">
        <${HathorPanel} hathor=${state.hathor} connection=${connection} onClose=${toggleHathor} />
      </div></aside>`
    : onFoot ? html`<${CharacterSidebar} state=${state} onTrigger=${(action) => connection.trigger(action)} />`
    : html`<${Sidebar} state=${state} vehicle=${vehicle} page=${page} choose=${choose} />`;
  return html`
    <div class="app">
      <${TopBar} state=${state} hathorOpen=${hathorOpen} onHathor=${toggleHathor}
                 settingsOpen=${settingsOpen} onSettings=${toggleSettings} />
      <${Banner} state=${state} />
      <main>${left}${right}</main>
      <${HathorAlert} alert=${alert} onClose=${closeAlert} />
      <${PowerShipSetup} power=${state.power} connection=${connection} />
      <${Toast} feedback=${state.feedback} />
    </div>`;
}

const PAGE_KEY = 'staros.page';
const HATHOR_KEY = 'staros.hathorOpen';
const PAGES = [['ship', 'Vaisseau', 'ship'], ['power', 'Énergie', 'power'], ['weapons', 'Armes', 'weapons'], ['nav', 'Nav', 'nav']];

/** Right column: one page at a time, so each control gets room and nothing needs scrolling. */
function Sidebar({ state, vehicle, page, choose }) {
  const { actions } = state;
  return html`
    <aside>
      <nav class="pages" role="tablist">
        ${PAGES.map(([id, label, icon]) => html`
          <button role="tab" aria-selected=${page === id} class=${page === id ? 'on' : ''} onClick=${() => choose(id)}>
            <${Icon} name=${icon} /><span>${label}</span>
          </button>`)}
      </nav>
      <div class="panels">
        ${state.link === 'open' && actions.size === 0 && state.status?.state === 'connected' && html`
          <p class="warning">Aucune action disponible : active « Game Telemetry Actions » dans le jeu pour utiliser les boutons.</p>`}
        ${page === 'ship' ? html`
          <${PowerPanel} vehicle=${vehicle} actions=${actions} />
          <${PowerSummary} power=${state.power} onOpen=${() => choose('power')} />
          <${ControlsPanel} vehicle=${vehicle} actions=${actions} onViewReset=${viewReset(connection, state.nav, actions)} />`
        : page === 'power' ? html`
          <${PowerSide} connection=${connection} power=${state.power} nav=${state.nav} />`
        : page === 'nav' ? html`
          <${NavPage} connection=${connection} nav=${state.nav} vehicle=${vehicle} catalogStatus=${state.catalog} />` : html`
          <${WeaponsPanel} weapons=${state.snapshot?.weapons ?? null} vehicle=${vehicle} actions=${actions} />`}
        <p class="legal">Projet non officiel, non affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.</p>
      </div>
    </aside>`;
}

function CodeScreen() {
  const [code, setCode] = useState('');
  const submit = (event) => {
    event.preventDefault();
    saveAccessCode(code);
    connection.connect();
  };
  return html`
    <form class="code-screen" onSubmit=${submit}>
      <h1>StarOS</h1>
      <p>Saisis le code d'accès affiché par le relais sur le PC.</p>
      <input inputmode="numeric" autocomplete="one-time-code" maxlength="12" value=${code}
             onInput=${(e) => setCode(e.target.value)} placeholder="123456" autofocus />
      <button type="submit" disabled=${!code.trim()}>Se connecter</button>
    </form>`;
}

// MARK: - Top bar, banner, toast

function linkLabel(state) {
  if (state.link === 'connecting') return ['Connexion au relais…', 'yellow'];
  if (state.link === 'closed') return ['Relais injoignable', 'red'];
  switch (state.status?.state) {
    case 'connected': return ['En direct', 'green'];
    case 'demo': return ['Démo', 'purple'];
    case 'wrongPassphrase': return ['Passphrase refusée', 'red'];
    case 'disconnected': return ['Jeu non connecté', 'orange'];
    default: return ['Connexion au jeu…', 'yellow'];
  }
}

function TopBar({ state, hathorOpen, onHathor, settingsOpen, onSettings }) {
  const vehicle = state.snapshot?.vehicle;
  const location = state.snapshot?.pilot?.location ?? [];
  const subtitle = location.length ? location.join(' › ') : vehicle?.manufacturer ?? state.snapshot?.seatName ?? 'En attente de la télémétrie';
  const [label, color] = linkLabel(state);
  return html`
    <header>
      <div>
        <h1>${vehicle?.name ?? (state.snapshot?.pilot ? state.snapshot.pilot.playerName || 'Personnage' : 'Aucun vaisseau')}</h1>
        <p>${subtitle}</p>
      </div>
      <div class="header-right">
        <${UpdateButton} app=${state.app} />
        <${AfkButton} afk=${state.nav?.afk} mapKey=${state.nav?.settings?.openKey ?? 'F2'} />
        <${HathorButton} hathor=${state.hathor} open=${hathorOpen} onToggle=${onHathor} />
        <button class="hbtn icon-only ${settingsOpen ? 'open' : ''}" aria-label="Réglages" aria-pressed=${settingsOpen}
                title="Réglages" onClick=${onSettings}><${Icon} name="settings" /></button>
        <span class="status ${color}"><i></i>${label}</span>
      </div>
    </header>`;
}

/** Shown when the PC app found a newer version: installing is done on the PC (Windows asks for consent). */
function UpdateButton({ app }) {
  const [open, setOpen] = useState(false);
  if (!app?.update) return null;
  return html`
    <div class="afk">
      <button class="hbtn update-btn" onClick=${() => setOpen(!open)} aria-expanded=${open}>
        <${Icon} name="refresh" /><span>Mise à jour ${app.update}</span>
      </button>
      ${open && html`
        <div class="afk-menu" role="dialog">
          <p>La version ${app.update} est disponible (tu as la ${app.version}).</p>
          <p>Sur le PC : ouvre StarOS depuis l'icône près de l'horloge, puis <b>Mettre à jour</b> et accepte la demande de Windows. StarOS redémarre et cette page se recharge toute seule.</p>
          <button class="mode" onClick=${() => setOpen(false)}>OK</button>
        </div>`}
    </div>`;
}

const AFK_DURATIONS = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']];

/** Anti-AFK while it runs (started from the Settings page): time left, extend or stop. */
function AfkButton({ afk, mapKey }) {
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  const active = !!afk?.until;
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => tick((n) => n + 1), 15000);
    return () => clearInterval(timer);
  }, [active]);
  if (!afk || !active) return null;
  const left = active ? Math.max(1, Math.ceil((afk.until - Date.now()) / 60000)) : 0;
  const start = (minutes) => { setOpen(false); connection.request('afkStart', { minutes }, `Anti-AFK : ${minutes} min`); };
  const stop = () => { setOpen(false); connection.request('afkStop', {}, 'Anti-AFK arrêté'); };
  return html`
    <div class="afk">
      <button class="hbtn ${afk.error ? 'orange' : 'green'}" onClick=${() => setOpen(!open)}
              aria-expanded=${open} title=${afk.error ?? ''}>
        <${Icon} name="refresh" /><span>AFK · ${left} min</span>
      </button>
      ${open && html`
        <div class="afk-menu" role="menu">
          <p>${active
            ? afk.error ? `En pause : ${afk.error}` : `Actif encore ${left} min. Ouvre et referme la mobiGlas (${mapKey}) toutes les 2 min.`
            : `Ouvre et referme la mobiGlas (${mapKey}) toutes les 2 min pour ne pas être déconnecté. Star Citizen doit rester au premier plan sur le PC.`}</p>
          <div class="afk-choices">
            ${AFK_DURATIONS.map(([m, label]) => html`<button class="mode" onClick=${() => start(m)}>${label}</button>`)}
          </div>
          ${active && html`<button class="mode afk-stop" onClick=${stop}>Arrêter</button>`}
          <small>Automatisme hors des règles de CIG : à utiliser à tes risques.</small>
        </div>`}
    </div>`;
}

function Banner({ state }) {
  let message = null;
  if (state.link === 'closed') message = "Le relais ne répond pas. Vérifie qu'il tourne sur le PC et que l'iPad est sur le même réseau.";
  else if (state.status?.state === 'wrongPassphrase') message = 'Le jeu refuse la passphrase. Le relais la relit automatiquement dans les réglages du jeu ; sinon renseigne-la dans staros-bridge.toml.';
  else if (state.status?.state === 'disconnected') message = `Le relais attend le jeu (Game Telemetry activé ?). ${state.status.error ?? ''}`;
  return message && html`<div class="banner"><${Icon} name="warning" /> ${message}</div>`;
}

function Toast({ feedback }) {
  return feedback && html`<div key=${feedback.id} class="toast ${feedback.isError ? 'error' : ''}">${feedback.text}</div>`;
}

// MARK: - 3D viewport and overlays

function Viewport({ state, vehicle }) {
  const container = useRef(null);
  const scene = useRef(null);
  useEffect(() => {
    scene.current = new ShipScene(container.current);
    return () => scene.current.dispose();
  }, []);
  useEffect(() => scene.current?.update(vehicle), [vehicle]);

  // A model from the bridge's models/ folder, when one matches the ship.
  const [model, setModel] = useState({ state: 'none' });
  const shipKey = vehicle ? `${vehicle.name}|${vehicle.className}` : '';
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const found = await modelFor(vehicle);
      if (cancelled) return;
      if (!found) {
        setModel({ state: 'none' });
        await scene.current.useModel(null);
        return;
      }
      setModel({ state: 'loading', file: found.file });
      try {
        await scene.current.useModel(found.url, found.options);
        if (!cancelled) setModel({ state: 'ready', file: found.file });
      } catch (error) {
        console.error(error);
        if (!cancelled) setModel({ state: 'error', file: found.file });
        await scene.current.useModel(null);
      }
    })();
    return () => { cancelled = true; };
  }, [shipKey]);

  const generic = vehicle && model.state !== 'ready' && !/asgard/i.test(`${vehicle.name} ${vehicle.className}`);
  return html`
    <section class="viewport">
      <div class="canvas" ref=${container}></div>
      ${!vehicle && html`<div class="empty"><${Icon} name="ship" className="big" /><br />${state.snapshot ? 'Installe-toi aux commandes de ton vaisseau' : 'En attente du jeu…'}</div>`}
      ${generic && html`<div class="generic">Modèle 3D générique (Asgard) : ${vehicle.name}</div>`}
      ${model.state === 'loading' && html`<div class="generic">Chargement du modèle 3D ${model.file}…</div>`}
      ${model.state === 'error' && html`<div class="generic warning">Impossible de charger ${model.file} : forme stylisée affichée.</div>`}
      ${vehicle?.shields && html`<${ShieldReadout} shields=${vehicle.shields} />`}
      ${vehicle && html`<${FlightHUD} instruments=${vehicle.instruments} />`}
      ${vehicle?.quantum && ['aligning', 'traveling'].includes(vehicle.quantum.state) && html`<${QuantumBanner} quantum=${vehicle.quantum} />`}
      ${vehicle && html`<${StatusStrip} vehicle=${vehicle} />`}
    </section>`;
}

function ShieldReadout({ shields }) {
  const cell = (q) => {
    const v = shieldValue(shields, q);
    return html`<b style=${{ color: F.healthColor(v) }}>${F.percent(v)}</b>`;
  };
  return html`
    <div class="overlay shields">
      <small>BOUCLIERS</small>
      <div class="shield-grid">
        <span></span>${cell('front')}<span></span>
        ${cell('left')}<span class="ship-icon">▲</span>${cell('right')}
        <span></span>${cell('back')}<span></span>
      </div>
    </div>`;
}

function FlightHUD({ instruments: i }) {
  return html`
    <div class="overlay hud">
      <div class="speed">${F.speed(i.speed)}</div>
      <div><${Icon} name="heading" /> ${F.heading(i.heading)}${i.gForce != null && html` · <span class=${i.gForce > 5 ? 'orange' : ''}>${F.gForce(i.gForce)}</span>`}</div>
      ${i.altitude != null && html`<div><${Icon} name="altitude" /> ${F.distance(i.altitude)} · ${F.verticalSpeed(i.verticalSpeed)}</div>`}
      ${(i.boostEngaged || i.boostCritical) && html`<div class=${i.boostCritical ? 'red' : 'cyan'}><b>${i.boostCritical ? 'BOOST CRITIQUE' : 'BOOST'}</b></div>`}
    </div>`;
}

function QuantumBanner({ quantum: q }) {
  return html`
    <div class="overlay quantum">
      <div><b>${q.state === 'traveling' ? 'SAUT QUANTIQUE' : 'ALIGNEMENT QUANTIQUE'}</b>${q.destination && ` → ${q.destination}`}</div>
      ${q.state === 'traveling'
        ? html`<div class="eta">${q.etaSeconds != null && html`<b>${F.duration(q.etaSeconds)}</b>`} ${q.remainingDistance != null && F.distance(q.remainingDistance)}</div>`
        : html`<progress value=${q.calibration} max="1"></progress>`}
    </div>`;
}


/** Ship state under the 3D view: hull, shields, fuel and speed. */
function StatusStrip({ vehicle: v }) {
  return html`
    <div class="overlay status">
      <${Bar} label="Coque" value=${v.health} />
      <${Bar} label="Boucliers" value=${v.shields?.level} />
      <${Bar} label="Hydrogène" value=${v.hydrogenFuel} />
      <${Bar} label="Quantum" value=${v.quantumFuel} />
    </div>`;
}

// MARK: - Building blocks

function Panel({ title, children }) {
  return html`<section class="panel"><h2>${title}</h2>${children}</section>`;
}

function Bar({ label, value }) {
  const v = value == null ? null : Math.min(1, Math.max(0, value));
  return html`
    <div class="bar">
      <div class="row"><span>${label}</span><b>${F.percent(v)}</b></div>
      <div class="track"><div style=${{ width: `${(v ?? 0) * 100}%`, background: F.healthColor(v ?? 0) }}></div></div>
    </div>`;
}

/** A two-state control: lit when on. Sends an action only when tapped. */
function SystemButton({ icon, label, on, enabled, onPress }) {
  return html`
    <button class="system ${on ? 'on' : ''} ${on == null ? 'unknown' : ''}" disabled=${!enabled} onClick=${onPress}>
      <${Icon} name=${icon} /><span>${label}</span>
    </button>`;
}

/**
 * A two-position switch that fills its whole button: the knob covers the active half.
 * `options` are [left, right] as { label, hint }; `side` is 0, 1 or null (unknown). One tap = one action.
 */
function Slider({ options, side, tone = 'accent', busy = false, enabled, label, onPress }) {
  return html`
    <button class="slider ${tone} ${side === 1 ? 'right' : ''} ${side == null ? 'unknown' : ''} ${busy ? 'busy' : ''}"
            role="switch" aria-checked=${side === 1} aria-label=${label} disabled=${!enabled} onClick=${onPress}>
      <span class="slider-knob"></span>
      ${options.map((o, i) => html`
        <span class="slider-opt ${side === i ? 'active' : ''}">${o.label}${o.hint && html`<small>${o.hint}</small>`}</span>`)}
    </button>`;
}

/** Master power switch: lights up the whole ship, or shuts it all down. */
function MasterSwitch({ on, actions }) {
  const action = on == null ? null : A.masterAction(!on, actions);
  return html`
    <${Slider} tone="power" side=${on == null ? null : on ? 1 : 0} enabled=${!!action}
      label=${on ? 'Tout éteindre' : 'Tout allumer'}
      options=${[{ label: 'Éteint', hint: on ? 'Tout éteindre' : null }, { label: 'Sous tension', hint: on ? null : 'Flight Ready' }]}
      onPress=${() => connection.trigger(action)} />`;
}

/** NAV / SCM switch: each tap asks for the other mode. */
function ModeSwitch({ vehicle: v, actions }) {
  const modes = ['navigation', 'scm'];
  const index = modes.indexOf(v?.masterMode);
  const side = index < 0 ? null : index;
  const target = side == null ? null : A.MASTER_MODES[modes[1 - side]];
  const busy = side != null && v?.masterModeSpooled === false;
  return html`
    <${Slider} side=${side} busy=${busy} enabled=${!!target && actions.has(target)}
      label=${side === 1 ? 'Passer en NAV' : 'Passer en SCM'}
      options=${[{ label: 'NAV', hint: 'Navigation' }, { label: 'SCM', hint: 'Combat' }]}
      onPress=${() => connection.trigger(target)} />`;
}

// MARK: - Ship panels

function PowerPanel({ vehicle: v, actions }) {
  const power = v?.power;
  return html`
    <${Panel} title="Énergie">
      <div class="grid">
        ${A.POWER_GROUPS.map((g) => {
          // With the main power off, every other system is off too, whatever its own switch.
          const on = power ? g.isOn(power) && (g.id === 'ship' || power.powerplants) : null;
          return html`<${SystemButton} icon=${g.icon} label=${g.label} on=${on} enabled=${on != null && A.canUse(g, actions)}
                        onPress=${() => connection.trigger(A.resolve(g, !on, actions))} />`;
        })}
      </div>
      <${MasterSwitch} on=${power ? power.powerplants : null} actions=${actions} />
    <//>`;
}

function ControlsPanel({ vehicle: v, actions, onViewReset }) {
  const open = v?.doors?.open ?? null;
  const locked = v?.doors?.locked ?? null;
  const gearOut = v ? v.gear === 'deployed' || v.gear === 'deploying' : null;
  const lights = v ? v.lightsOn : null;
  const vtol = A.vtolControl(actions);
  const vtolOn = v && v.vtol !== 'unknown' ? v.vtol === 'deployed' || v.vtol === 'deploying' : null;
  const two = (control, current) => () => connection.trigger(A.resolve(control, !current, actions));
  return html`
    <${Panel} title="Commandes">
      <div class="grid">
        <${SystemButton} icon="doors" label=${open ? 'Fermer portes' : 'Ouvrir portes'} on=${open}
          enabled=${!!v?.doors && A.canUse(A.DOORS, actions)} onPress=${two(A.DOORS, open)} />
        <${SystemButton} icon=${locked ? 'lock' : 'unlock'} label=${locked ? 'Déverrouiller' : 'Verrouiller'} on=${locked}
          enabled=${!!v?.doors && A.canUse(A.DOOR_LOCKS, actions)} onPress=${two(A.DOOR_LOCKS, locked)} />
        <${SystemButton} icon="gear" label="Train" on=${gearOut} enabled=${!!v && A.canUse(A.GEAR, actions)} onPress=${two(A.GEAR, gearOut)} />
        <${SystemButton} icon="vtol" label="VTOL" on=${vtolOn} enabled=${!!v && A.canUse(vtol, actions)} onPress=${two(vtol, vtolOn)} />
        <${SystemButton} icon="lights" label="Lumières" on=${lights} enabled=${!!v && A.canUse(A.LIGHTS, actions)} onPress=${two(A.LIGHTS, lights)} />
        ${onViewReset && html`<${SystemButton} icon="view" label="Réinit. vue" on=${false} enabled=${true} onPress=${onViewReset} />`}
      </div>
      <${ModeSwitch} vehicle=${v} actions=${actions} />
    <//>`;
}

/** Learns the weapon groups as the player cycles through them (see presets.js). */
function useWeaponGroups(ship, weapons) {
  const [memory, setMemory] = useState(() => loadGroups(ship));
  useEffect(() => setMemory(loadGroups(ship)), [ship]);
  useEffect(() => {
    if (weapons && weapons.list.length > 0) setMemory((m) => learnGroup(m, ship, weapons));
  }, [ship, weapons]);
  return memory;
}

function WeaponsPanel({ weapons: w, vehicle: v, actions }) {
  const memory = useWeaponGroups(v?.className || v?.name || 'ship', w);
  const { controls, others } = A.weaponActions(actions);
  const press = (action) => () => connection.trigger(action);
  return html`
    <${Panel} title="Config. d'armements">
      ${!w ? html`
        <div class="empty-note"><${Icon} name="weapons" className="big" />
          <p>Les armes apparaissent quand tu es assis au poste de pilotage.</p></div>`
      : w.list.length === 0 ? html`<p class="muted">Aucune arme pilotable sur ce poste.</p>`
      : html`<${WeaponGrid} weapons=${w} memory=${memory} />`}
      <${SystemButton} icon="preset" label="Groupe suivant" on=${false} enabled=${!!controls.preset} onPress=${press(controls.preset)} />
    <//>
    <${Panel} title="Visée et défense">
      <div class="tiles">
        <button class="tile ${w?.gimbalsLocked ? 'on' : ''}" disabled=${!controls.gimbal} onClick=${press(controls.gimbal)}>
          <${Icon} name="gimbal" /><b>${w ? (w.gimbalsLocked ? 'Fixes' : 'Libres') : '—'}</b><small>Gimbals</small>
        </button>
        ${[['decoy', 'Leurres', w?.decoys], ['noise', 'Brouilleurs', w?.noise]].map(([id, label, count]) => html`
          <button class="tile" disabled=${!controls[id] || count === 0} onClick=${press(controls[id])}>
            <${Icon} name=${id} /><b>${count ?? '—'}</b><small>${label}</small>
          </button>`)}
      </div>
      ${others.length > 0 && html`
        <details class="more">
          <summary>Autres actions armes du jeu (${others.length})</summary>
          <div class="chips">${others.map((n) => html`<button class="mode" onClick=${press(n)}>${A.actionLabel(n)}</button>`)}</div>
        </details>`}
    <//>`;
}

/** MFD-style grid: one row per weapon, one column per group; filled as groups are seen. */
function WeaponGrid({ weapons: w, memory }) {
  const count = groupCount(memory, w.presetIndex);
  const columns = Array.from({ length: count }, (_, i) => i + 1); // the game numbers groups from 1
  const groups = memory?.groups ?? {};
  const missing = columns.filter((i) => !groups[i]).length;
  const status = (x) => (x.ready ? 'ready' : x.powered ? 'powered' : 'off');
  const statusText = { ready: 'Prête', powered: 'Alimentée', off: 'Éteinte' };
  return html`
    <div class="mfd">
      <div class="mfd-title"><span>${w.presetIndex}</span><b>${w.presetName || 'Groupe ' + w.presetIndex}</b></div>
      <table>
        <thead><tr><th></th>${columns.map((i) => html`<th class=${i === w.presetIndex ? 'current' : ''}>${i}</th>`)}</tr></thead>
        <tbody>
          ${w.list.map((x, row) => html`
            <tr class=${x.inPreset ? 'in' : ''}>
              <td class="wname"><div><i class="dot ${status(x)}" title=${statusText[status(x)]}></i><span title=${x.name}>${F.weaponName(x.name)}</span></div></td>
              ${columns.map((i) => {
                const g = groups[i];
                const cls = i === w.presetIndex ? 'current' : '';
                return html`<td class="cell ${cls}">${g ? html`<i class=${g.members[row] ? 'yes' : 'no'}></i>` : html`<i class="unknown"></i>`}</td>`;
              })}
            </tr>`)}
        </tbody>
      </table>
      <p class="mfd-legend">
        <span><i class="dot ready"></i>Prête</span><span><i class="dot powered"></i>Alimentée</span><span><i class="dot off"></i>Éteinte</span>
      </p>
      ${missing > 0 && html`<p class="hint">Passe sur chaque groupe pour compléter la grille (${count - missing}/${count} connus).</p>`}
    </div>`;
}

render(html`<${App} />`, document.getElementById('app'));
