// Character view: shown when the player isn't seated in a vehicle (on foot, EVA, or on a chair).
// Vitals, surroundings, situation and tracked contract from the game, plus the character actions
// the game offers (one per tap; CIG doesn't document them, so they come from the game's list).

import { h } from 'preact';
import htm from 'htm';

import * as F from './format.js';
import * as A from './actions.js';
import { Icon } from './icons.js';

const html = htm.bind(h);

const LOCOMOTION = { onFoot: 'À pied', eva: 'En EVA', seated: 'Assis', unknown: 'Hors vaisseau' };

const ratio = (level) => (level && level.max > 0 ? level.current / level.max : null);

/** Warnings worth a glance, most urgent first: [level, text]. */
export function characterAlerts(snapshot) {
  const p = snapshot?.pilot;
  if (!p) return [];
  const alerts = [];
  const health = ratio(p.health);
  const oxygen = ratio(p.oxygen);
  if (health != null && health < 0.3) alerts.push(['red', `Santé basse : ${F.percent(health)}`]);
  if (oxygen != null && oxygen < 0.25) alerts.push(['red', `Oxygène bas : ${F.percent(oxygen)}`]);
  if (!p.breathableAtmosphere && snapshot.locomotion !== 'seated') alerts.push(['orange', 'Air non respirable : garde ton casque']);
  if (p.radiationRate > 1) alerts.push(['orange', `Radiations : ${F.decimal(p.radiationRate, 2)} REM/s`]);
  if (p.externalTemperature > 60 || p.externalTemperature < -30) alerts.push(['orange', `Température extérieure : ${F.temperature(p.externalTemperature)}`]);
  if (p.crimeStat > 0) alerts.push(['yellow', `Crimestat ${p.crimeStat}`]);
  return alerts;
}

/** Character actions: what the game offers outside the vehicle map (never firing). */
export function characterActions(actions, categories) {
  return [...actions]
    .filter((name) => !name.startsWith('v_') && !A.isNeverOffered(name))
    .filter((name) => !/spaceship|vehicle|turret|mining|salvage|tractor/i.test(categories.get(name) ?? ''))
    .sort();
}

export function CharacterView({ state, onTrigger }) {
  const s = state.snapshot;
  const p = s?.pilot;
  if (!p) return null;
  const alerts = characterAlerts(s);
  const actions = characterActions(state.actions, state.categories ?? new Map());
  return html`
    <div class="character">
      <section class="hero panel">
        <div class="hero-id">
          <${Icon} name="person" className="big" />
          <div>
            <h2 class="hero-name">${p.playerName || 'Personnage'}</h2>
            <p class="muted">${LOCOMOTION[s.locomotion] ?? LOCOMOTION.unknown}${s.seatName ? ` · ${s.seatName}` : ''}</p>
          </div>
        </div>
        <div class="badges">
          ${p.armisticeZone && html`<span class="badge green">Zone d'armistice</span>`}
          ${p.jurisdiction && html`<span class="badge">${p.jurisdiction}</span>`}
          <span class="badge ${p.crimeStat > 0 ? 'yellow' : ''}">Crimestat ${p.crimeStat}</span>
          <span class="badge">${F.uec(p.uec)}</span>
        </div>
        ${alerts.length > 0 && html`
          <ul class="alerts">${alerts.map(([level, text]) => html`<li class=${level}><${Icon} name="warning" />${text}</li>`)}</ul>`}
      </section>

      <section class="panel">
        <h2>Constantes</h2>
        <${Gauge} label="Santé" level=${p.health} tone="health" />
        <${Gauge} label="Oxygène" level=${p.oxygen} tone="health" />
        <${Gauge} label="Faim" level=${p.hunger} />
        <${Gauge} label="Soif" level=${p.thirst} />
        <div class="facts">
          <${Fact} label="Température corporelle" value=${p.bodyTemperature == null ? '—' : F.temperature(p.bodyTemperature)} />
          <${Fact} label="Rythme cardiaque" value=${p.heartRate ? `${Math.round(p.heartRate)} bpm` : '—'} />
          ${p.intoxication > 0 && html`<${Fact} label="Intoxication" value=${`Niveau ${p.intoxication}`} warn />`}
        </div>
      </section>

      <section class="panel">
        <h2>Environnement</h2>
        <div class="facts">
          <${Fact} label="Air" value=${p.breathableAtmosphere ? 'Respirable' : 'Non respirable'} warn=${!p.breathableAtmosphere} />
          <${Fact} label="Température extérieure" value=${F.temperature(p.externalTemperature)} />
          <${Fact} label="Radiations" value=${`${F.decimal(p.radiationRate, 2)} REM/s`} warn=${p.radiationRate > 1} />
          <${Fact} label="Gravité" value=${F.gForce(p.gravity)} />
        </div>
        <p class="place"><${Icon} name="pin" />${p.location.length ? p.location.join(' › ') : 'Lieu inconnu'}</p>
      </section>

      <section class="panel">
        <h2>Contrat suivi</h2>
        <${ContractCard} contract=${s.contract} />
      </section>

      <section class="panel wide">
        <h2>Actions personnage</h2>
        ${actions.length > 0 ? html`
          <div class="chips">${actions.map((n) => html`<button class="mode" onClick=${() => onTrigger(n)}>${A.actionLabel(n)}</button>`)}</div>`
        : html`<p class="muted">Le jeu ne propose pas encore d'action pour le personnage hors vaisseau. Elles apparaîtront ici dès qu'il en proposera.</p>`}
      </section>
    </div>`;
}

function Gauge({ label, level, tone }) {
  const value = ratio(level);
  const color = tone === 'health' ? F.healthColor(value ?? 0) : 'var(--accent)';
  return html`
    <div class="bar gauge">
      <div class="row"><span>${label}</span><b>${F.percent(value)}</b></div>
      <div class="track"><div style=${{ width: `${(value ?? 0) * 100}%`, background: color }}></div></div>
    </div>`;
}

function Fact({ label, value, warn = false }) {
  return html`<div class="fact ${warn ? 'warn' : ''}"><span>${label}</span><b>${value}</b></div>`;
}

function ContractCard({ contract: c }) {
  if (!c) return html`<p class="muted">Aucun contrat suivi.</p>`;
  const done = c.objectivesTotal > 0 ? c.objectivesCompleted / c.objectivesTotal : null;
  const left = c.endsAtMs ? (c.endsAtMs - Date.now()) / 1000 : null;
  return html`
    <div class="contract">
      <h3>${c.title}</h3>
      ${c.giver && html`<p class="muted small">${c.giver}</p>`}
      ${c.objective && html`<p class="objective"><${Icon} name="heading" />${c.objective}</p>`}
      ${done != null && html`
        <div class="bar">
          <div class="row"><span>Objectifs</span><b>${c.objectivesCompleted} / ${c.objectivesTotal}</b></div>
          <div class="track"><div style=${{ width: `${done * 100}%`, background: 'var(--accent)' }}></div></div>
        </div>`}
      ${left != null && html`<p class="muted small">Temps restant : ${left > 0 ? F.duration(left) : 'expiré'}</p>`}
    </div>`;
}
