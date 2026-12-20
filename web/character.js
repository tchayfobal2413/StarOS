// Character view: shown when the player isn't seated in a vehicle (on foot, EVA, or on a chair).
// Laid out like the ship view: the character in 3D on the left, vitals and tracked contract on the
// right, plus the character actions the game offers (one per tap; CIG doesn't document them, so
// they come from the game's list).

import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import htm from 'htm';

import * as F from './format.js';
import * as A from './actions.js';
import { Icon } from './icons.js';
import { CharacterScene } from './character3d.js';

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

/** Left side: the character in 3D, with situation and alerts over it (like the ship view). */
export function CharacterViewport({ state, onTrigger }) {
  const container = useRef(null);
  const scene = useRef(null);
  const s = state.snapshot;
  const p = s?.pilot ?? null;
  useEffect(() => {
    scene.current = new CharacterScene(container.current);
    return () => scene.current.dispose();
  }, []);
  useEffect(() => scene.current?.update(p), [p]);
  const alerts = characterAlerts(s);
  const viewReset = A.viewResetAction(state.actions);
  return html`
    <section class="viewport">
      <div class="canvas" ref=${container}></div>
      ${p && html`
        <div class="overlay situation">
          <b>${LOCOMOTION[s.locomotion] ?? LOCOMOTION.unknown}</b>
          ${s.seatName && html`<span>${s.seatName}</span>`}
          ${p.armisticeZone && html`<span class="green">Zone d'armistice</span>`}
          ${p.crimeStat > 0 && html`<span class="yellow">Crimestat ${p.crimeStat}</span>`}
        </div>`}
      ${p && html`
        <button class="system view-reset" disabled=${!viewReset} title=${viewReset ?? 'Action non proposée par le jeu'}
                onClick=${() => onTrigger(viewReset)}>
          <${Icon} name="view" /><span>Réinit. vue</span>
        </button>`}
      ${alerts.length > 0 && html`
        <ul class="overlay alerts">${alerts.map(([level, text]) => html`<li class=${level}><${Icon} name="warning" />${text}</li>`)}</ul>`}
    </section>`;
}

/** Right side: vitals, tracked contract and character actions. */
export function CharacterSidebar({ state, onTrigger }) {
  const s = state.snapshot;
  const p = s?.pilot;
  if (!p) return null;
  const controls = A.characterControls(state.actions);
  const used = new Set([...controls.map((c) => c.action), A.viewResetAction(state.actions)]);
  const actions = characterActions(state.actions, state.categories ?? new Map()).filter((n) => !used.has(n));
  return html`
    <aside>
      <div class="panels">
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
          <h2>Contrat suivi</h2>
          <${ContractCard} contract=${s.contract} />
        </section>
        <section class="panel">
          <h2>Équipement</h2>
          <div class="grid">
            ${controls.map((c) => html`
              <button class="system" disabled=${!c.action} title=${c.action ?? 'Action non proposée par le jeu'}
                      onClick=${() => onTrigger(c.action)}>
                <${Icon} name=${c.icon} /><span>${c.label}</span>
              </button>`)}
          </div>
        </section>
        ${actions.length > 0 && html`<${ActionList} actions=${actions} onTrigger=${onTrigger} />`}
        <p class="legal">Projet non officiel, non affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.</p>
      </div>
    </aside>`;
}

const LIST_OPEN = 'staros.characterActionsOpen';

/** The game's other character actions, in a list the player opens and closes (remembered). */
function ActionList({ actions, onTrigger }) {
  const [open, setOpen] = useState(() => localStorage.getItem(LIST_OPEN) === '1');
  const toggle = () => {
    localStorage.setItem(LIST_OPEN, open ? '0' : '1');
    setOpen(!open);
  };
  return html`
    <section class="panel">
      <button class="fold ${open ? 'open' : ''}" aria-expanded=${open} onClick=${toggle}>
        <h2>Actions personnage <span class="count">${actions.length}</span></h2>
      </button>
      ${open && html`
        <div class="chips">${actions.map((n) => html`<button class="mode" onClick=${() => onTrigger(n)}>${A.actionLabel(n)}</button>`)}</div>`}
    </section>`;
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
