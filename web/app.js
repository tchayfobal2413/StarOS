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
  const [tab, setTab] = useState('ship');
  if (state.link === 'needCode') return html`<${CodeScreen} />`;
  const vehicle = state.snapshot?.vehicle ?? null;
  return html`
    <div class="app">
      <${TopBar} state=${state} />
      <${Banner} state=${state} />
      <main>
        <${Viewport} state=${state} vehicle=${vehicle} />
        <aside>
          <nav class="tabs">
            ${[['ship', 'Vaisseau'], ['flight', 'Vol'], ['pilot', 'Pilote']].map(([id, label]) => html`
              <button class=${tab === id ? 'active' : ''} onClick=${() => setTab(id)}>${label}</button>`)}
          </nav>
          <div class="panels">
            ${tab === 'ship' && html`
              <${StatusPanel} vehicle=${vehicle} />
              <${PowerPanel} vehicle=${vehicle} actions=${state.actions} />
              <${ControlsPanel} vehicle=${vehicle} actions=${state.actions} />
              ${state.link === 'open' && state.actions.size === 0 && state.status?.state === 'connected' && html`
                <p class="warning">Aucune action disponible : active « Game Telemetry Actions » dans le jeu pour utiliser les boutons.</p>`}`}
            ${tab === 'flight' && html`
              <${QuantumPanel} vehicle=${vehicle} />
              <${InstrumentsPanel} vehicle=${vehicle} />
              <${AssistsPanel} vehicle=${vehicle} />`}
            ${tab === 'pilot' && html`
              <${ContractPanel} contract=${state.snapshot?.contract} />
              <${PilotPanel} pilot=${state.snapshot?.pilot} />
              <${LocationPanel} pilot=${state.snapshot?.pilot} />`}
            <p class="legal">Projet non officiel, non affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.</p>
          </div>
        </aside>
      </main>
      <${Toast} feedback=${state.feedback} />
    </div>`;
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

function TopBar({ state }) {
  const vehicle = state.snapshot?.vehicle;
  const location = state.snapshot?.pilot?.location ?? [];
  const subtitle = location.length ? location.join(' › ') : vehicle?.manufacturer ?? state.snapshot?.seatName ?? 'En attente de la télémétrie';
  const [label, color] = linkLabel(state);
  return html`
    <header>
      <div>
        <h1>${vehicle?.name ?? 'Aucun vaisseau'}</h1>
        <p>${subtitle}</p>
      </div>
      <span class="pill ${color}">● ${label}</span>
    </header>`;
}

function Banner({ state }) {
  let message = null;
  if (state.link === 'closed') message = "Le relais ne répond pas. Vérifie qu'il tourne sur le PC et que l'iPad est sur le même réseau.";
  else if (state.status?.state === 'wrongPassphrase') message = 'Le jeu refuse la passphrase. Le relais la relit automatiquement dans les réglages du jeu ; sinon renseigne-la dans staros-bridge.toml.';
  else if (state.status?.state === 'disconnected') message = `Le relais attend le jeu (Game Telemetry activé ?). ${state.status.error ?? ''}`;
  return message && html`<div class="banner">⚠️ ${message}</div>`;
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
      ${!vehicle && html`<div class="empty">🛫<br />${state.snapshot ? 'Installe-toi aux commandes de ton vaisseau' : 'En attente du jeu…'}</div>`}
      ${generic && html`<div class="generic">Modèle 3D générique (Asgard) : ${vehicle.name}</div>`}
      ${model.state === 'loading' && html`<div class="generic">Chargement du modèle 3D ${model.file}…</div>`}
      ${model.state === 'error' && html`<div class="generic warning">Impossible de charger ${model.file} : forme stylisée affichée.</div>`}
      ${vehicle?.shields && html`<${ShieldReadout} shields=${vehicle.shields} />`}
      ${vehicle && html`<${FlightHUD} instruments=${vehicle.instruments} />`}
      ${vehicle?.quantum && ['aligning', 'traveling'].includes(vehicle.quantum.state) && html`<${QuantumBanner} quantum=${vehicle.quantum} />`}
      ${vehicle && html`<${Annunciators} lights=${vehicle.annunciators} />`}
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
      <div>🧭 ${F.heading(i.heading)}${i.gForce != null && html` · <span class=${i.gForce > 5 ? 'orange' : ''}>${F.gForce(i.gForce)}</span>`}</div>
      ${i.altitude != null && html`<div>⛰ ${F.distance(i.altitude)} · ${F.verticalSpeed(i.verticalSpeed)}</div>`}
      ${(i.boostEngaged || i.boostCritical) && html`<div class=${i.boostCritical ? 'red' : 'cyan'}><b>${i.boostCritical ? 'BOOST CRITIQUE' : 'BOOST'}</b></div>`}
    </div>`;
}

function QuantumBanner({ quantum: q }) {
  return html`
    <div class="overlay quantum">
      <div><b>✨ ${q.state === 'traveling' ? 'SAUT QUANTIQUE' : 'ALIGNEMENT QUANTIQUE'}</b>${q.destination && ` → ${q.destination}`}</div>
      ${q.state === 'traveling'
        ? html`<div class="eta">${q.etaSeconds != null && html`<b>${F.duration(q.etaSeconds)}</b>`} ${q.remainingDistance != null && F.distance(q.remainingDistance)}</div>`
        : html`<progress value=${q.calibration} max="1"></progress>`}
    </div>`;
}

const LAMPS = ['PWR', 'WPN', 'THR', 'SHLD', 'COOL', 'QDRV', 'RADR', 'PROX', 'HIT', 'MISL'];
function Annunciators({ lights }) {
  return html`
    <div class="overlay lamps">
      ${LAMPS.map((name) => {
        const light = lights?.[name];
        return html`<span class="lamp ${light?.level ?? 'unknown'} ${light?.flashing ? 'flashing' : ''}">${name}</span>`;
      })}
    </div>`;
}

// MARK: - Building blocks

function Panel({ title, children }) {
  return html`<section class="panel"><h2>${title}</h2>${children}</section>`;
}

function Row({ label, value }) {
  return html`<div class="row"><span>${label}</span><b>${value}</b></div>`;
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
      <span class="icon">${icon}</span><span>${label}</span>
    </button>`;
}

const NoVehicle = () => html`<p class="muted">Installe-toi aux commandes d'un véhicule.</p>`;

// MARK: - "Vaisseau" tab

function StatusPanel({ vehicle: v }) {
  return html`
    <${Panel} title="État">
      <${Bar} label="Coque" value=${v?.health} />
      <${Bar} label="Boucliers" value=${v?.shields?.level} />
      <${Bar} label="Hydrogène" value=${v?.hydrogenFuel} />
      <${Bar} label="Quantum" value=${v?.quantumFuel} />
      <${Row} label="Vitesse" value=${F.speed(v?.instruments?.speed)} />
    <//>`;
}

function PowerPanel({ vehicle: v, actions }) {
  const power = v?.power;
  return html`
    <${Panel} title="Énergie">
      <div class="grid">
        ${A.POWER_GROUPS.map((g) => {
          const on = power ? g.isOn(power) : null;
          return html`<${SystemButton} icon=${g.icon} label=${g.label} on=${on} enabled=${on != null && A.canUse(g, actions)}
                        onPress=${() => connection.trigger(A.resolve(g, !on, actions))} />`;
        })}
      </div>
      ${actions.has(A.FLIGHT_READY) && html`<button class="wide" onClick=${() => connection.trigger(A.FLIGHT_READY)}>⚡ Flight Ready</button>`}
      <p class="muted small">Le jeu n'expose que l'allumage et l'extinction par système, pas la répartition fine de l'énergie.</p>
    <//>`;
}

function ControlsPanel({ vehicle: v, actions }) {
  const open = v?.doors?.open ?? null;
  const locked = v?.doors?.locked ?? null;
  const gearOut = v ? v.gear === 'deployed' || v.gear === 'deploying' : null;
  const lights = v ? v.lightsOn : null;
  const two = (control, current) => () => connection.trigger(A.resolve(control, !current, actions));
  return html`
    <${Panel} title="Commandes">
      <div class="grid">
        <${SystemButton} icon="🚪" label=${open ? 'Fermer portes' : 'Ouvrir portes'} on=${open}
          enabled=${!!v?.doors && A.canUse(A.DOORS, actions)} onPress=${two(A.DOORS, open)} />
        <${SystemButton} icon=${locked ? '🔒' : '🔓'} label=${locked ? 'Déverrouiller' : 'Verrouiller'} on=${locked}
          enabled=${!!v?.doors && A.canUse(A.DOOR_LOCKS, actions)} onPress=${two(A.DOOR_LOCKS, locked)} />
        <${SystemButton} icon="🛬" label="Train" on=${gearOut} enabled=${!!v && A.canUse(A.GEAR, actions)} onPress=${two(A.GEAR, gearOut)} />
        <${SystemButton} icon="💡" label="Lumières" on=${lights} enabled=${!!v && A.canUse(A.LIGHTS, actions)} onPress=${two(A.LIGHTS, lights)} />
      </div>
      <div class="modes">
        <span class="muted">Mode</span>
        ${[['navigation', 'NAV'], ['scm', 'SCM']].map(([mode, label]) => {
          const current = v?.masterMode === mode;
          const spooling = current && v?.masterModeSpooled === false;
          return html`<button class="mode ${current ? 'on' : ''}" disabled=${!v || current || !actions.has(A.MASTER_MODES[mode])}
                        onClick=${() => connection.trigger(A.MASTER_MODES[mode])}>${label}${spooling ? '…' : ''}</button>`;
        })}
      </div>
    <//>`;
}

// MARK: - "Vol" tab

const QUANTUM_LABELS = { off: 'Éteint', idle: 'Prêt', aligning: 'Alignement', traveling: 'En saut', cooldown: 'Refroidissement', unknown: '—' };

function QuantumPanel({ vehicle: v }) {
  const q = v?.quantum;
  if (!q) return html`<${Panel} title="Quantique"><p class="muted">${v ? 'Pas de moteur quantique sur ce véhicule.' : "Installe-toi aux commandes d'un véhicule."}</p><//>`;
  return html`
    <${Panel} title="Quantique">
      <${Row} label="État" value=${QUANTUM_LABELS[q.state] ?? q.state} />
      ${q.destination && html`<${Row} label="Destination" value=${q.destination} />`}
      ${q.state === 'aligning' && html`<${Bar} label="Spool" value=${q.spool} /><${Bar} label="Calibration" value=${q.calibration} />`}
      ${q.state === 'traveling' && q.etaSeconds != null && html`<${Row} label="Arrivée dans" value=${F.duration(q.etaSeconds)} />`}
      ${q.state === 'traveling' && q.remainingDistance != null && html`<${Row} label="Distance restante" value=${F.distance(q.remainingDistance)} />`}
      <${Bar} label="Carburant quantique" value=${v.quantumFuel} />
    <//>`;
}

function InstrumentsPanel({ vehicle: v }) {
  const i = v?.instruments;
  if (!i) return html`<${Panel} title="Instruments"><${NoVehicle} /><//>`;
  return html`
    <${Panel} title="Instruments">
      <${Row} label="Vitesse" value=${F.speed(i.speed)} />
      <${Row} label="Cap" value=${F.heading(i.heading)} />
      ${i.altitude != null
        ? html`<${Row} label="Altitude" value=${F.distance(i.altitude)} />
               <${Row} label="Hauteur sol" value=${F.distance(i.radarAltitude)} />
               <${Row} label="Vitesse verticale" value=${F.verticalSpeed(i.verticalSpeed)} />
               <${Row} label="Densité atmosphère" value=${`${F.decimal(i.atmosphericDensity, 2)} kg/m³`} />`
        : html`<${Row} label="Altitude" value="Espace" />`}
      ${i.gForce != null && html`<${Row} label="Facteur de charge" value=${`${F.gForce(i.gForce)} (max ${F.gForce(i.gPeak ?? i.gForce)})`} />`}
      <${Bar} label=${i.boostCritical ? 'Boost (critique)' : 'Réserve de boost'} value=${i.boostReserves} />
      <${Bar} label="Hydrogène" value=${v.hydrogenFuel} />
    <//>`;
}

const ASSISTS = [
  ['coupled', 'Couplé'], ['gSafe', 'G-Safe'], ['esp', 'ESP'], ['gravityCompensation', 'Compensation G'],
  ['cruise', 'Croisière'], ['speedLimiter', 'Limiteur'], ['proximityAssist', 'Anticollision'],
  ['stability', 'Stabilité'], ['core', 'IFCS'],
];

function AssistsPanel({ vehicle: v }) {
  const a = v?.assists;
  return html`
    <${Panel} title="Assistances de vol">
      ${a ? html`
        <div class="assists">
          ${ASSISTS.map(([key, label]) => html`
            <span class="assist ${a[key].active ? 'active' : ''} ${a[key].available ? '' : 'unavailable'}">● ${label}</span>`)}
        </div>
        <p class="muted small">Affichage seulement pour l'instant.</p>` : html`<${NoVehicle} />`}
    <//>`;
}

// MARK: - "Pilote" tab

function ContractPanel({ contract: c }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!c) return html`<${Panel} title="Contrat suivi"><p class="muted">Aucun contrat suivi. Suis un contrat dans le mobiGlas pour l'afficher ici.</p><//>`;
  const left = c.endsAtMs != null ? (c.endsAtMs - Date.now()) / 1000 : null;
  return html`
    <${Panel} title="Contrat suivi">
      <h3>${c.title}</h3>
      ${c.giver && html`<p class="muted small">${c.giver}</p>`}
      ${c.objective && html`<p>🎯 ${c.objective}</p>`}
      ${c.objectivesTotal > 0 && html`<${Bar} label=${`Objectifs ${c.objectivesCompleted}/${c.objectivesTotal}`} value=${c.objectivesCompleted / c.objectivesTotal} />`}
      ${left != null && html`<${Row} label="Temps restant" value=${F.duration(left)} />`}
    <//>`;
}

function PilotPanel({ pilot: p }) {
  if (!p) return html`<${Panel} title="Pilote"><p class="muted">Pas encore de données sur le personnage.</p><//>`;
  const ratio = (l) => (l && l.max > 0 ? l.current / l.max : null);
  return html`
    <${Panel} title="Pilote">
      ${p.playerName && html`<${Row} label="Nom" value=${p.playerName} />`}
      <${Bar} label="Santé" value=${ratio(p.health)} />
      <${Bar} label="Oxygène" value=${ratio(p.oxygen)} />
      <${Bar} label="Faim" value=${ratio(p.hunger)} />
      <${Bar} label="Soif" value=${ratio(p.thirst)} />
      <${Row} label="Rythme cardiaque" value=${`${Math.round(p.heartRate)} bpm`} />
      ${p.bodyTemperature != null && html`<${Row} label="Température corporelle" value=${F.temperature(p.bodyTemperature)} />`}
      <${Row} label="Température extérieure" value=${F.temperature(p.externalTemperature)} />
      <${Row} label="Gravité" value=${F.gForce(p.gravity)} />
      <${Row} label="Air respirable" value=${p.breathableAtmosphere ? 'Oui' : 'Non'} />
      ${p.radiationRate > 0 && html`<${Row} label="Radiations" value=${F.decimal(p.radiationRate, 2)} />`}
      <${Row} label="Solde" value=${F.uec(p.uec)} />
    <//>`;
}

function LocationPanel({ pilot: p }) {
  if (!p) return html`<${Panel} title="Position et loi"><p class="muted">Position inconnue.</p><//>`;
  return html`
    <${Panel} title="Position et loi">
      <${Row} label="Lieu" value=${p.location.length ? p.location.join(' › ') : 'Inconnu'} />
      <${Row} label="Juridiction" value=${p.jurisdiction ?? 'Aucune'} />
      <${Row} label="Zone d'armistice" value=${p.armisticeZone ? 'Oui' : 'Non'} />
      <div class="row"><span>CrimeStat</span><b class="stars">${[1, 2, 3, 4, 5].map((n) => html`<i class=${n <= p.crimeStat ? 'lit' : ''}>★</i>`)}</b></div>
      <p class="muted small">La télémétrie donne des noms de lieux, pas de coordonnées.</p>
    <//>`;
}

render(html`<${App} />`, document.getElementById('app'));
