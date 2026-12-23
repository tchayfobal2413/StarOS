// Hangar › Activités: steps to tick and timers of the game's long activities (activities-data.js).

import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { Card } from './settings.js';
import { ACTIVITIES, SIGHTS, hangarAt } from './activities-data.js';

const html = htm.bind(h);
let lastActivity = ACTIVITIES[0].id; // reopened where it was left

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
};
const at = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, []);
  return now;
}

const PHASES = { charging: ['Fermé, en charge', "Ouvre dans"], open: ['Ouvert', 'Ferme dans'], rest: ['Éteint', 'Ouvre dans'] };

function HangarCycle({ timer, started, now, onStart }) {
  const [asking, setAsking] = useState(false);
  const state = started != null ? hangarAt(Math.max(0, now - started)) : null;
  return html`
    ${state && html`
      <div class="ac-clock ${state.phase}">
        <div><b>${PHASES[state.phase][0]}</b><small>${PHASES[state.phase][1]}</small></div>
        <strong>${clock(state.until)}</strong>
      </div>
      <div class="ac-lights" role="img" aria-label=${`Lumières : ${state.lights.map((l) => ({ green: 'verte', red: 'rouge', off: 'éteinte' }[l])).join(', ')}`}>${state.lights.map((l) => html`<i class=${l}></i>`)}</div>
      <p class="muted small">Prochain changement de lumière dans ${clock(state.next)} (${at(now + state.next)}). Estimation : recale-la si tu vois autre chose.</p>`}
    ${asking ? html`
      <div class="ac-sights">${SIGHTS.map(([label, ago]) => html`<button class="mode" onClick=${() => { setAsking(false); onStart(ago); }}>${label}</button>`)}</div>
      <button class="mode" onClick=${() => setAsking(false)}>Annuler</button>`
      : html`<div class="bug-actions">
          <button class="mode ${state ? '' : 'on'}" onClick=${() => setAsking(true)}>${state ? 'Recaler' : 'Indiquer les lumières'}</button>
          ${state && html`<button class="mode" onClick=${() => onStart(null)}>Arrêter</button>`}
        </div>`}`;
}

function Countdown({ timer, started, now, onStart }) {
  const since = started != null ? Math.max(0, now - started) : null;
  const open = timer.open ?? 0;
  const left = since == null ? 0 : since < open ? open - since : open + timer.length - since;
  const [title, what] = since < open ? ['Ouverte', 'Ferme dans'] : left > 0 ? [timer.kind === 'vault' ? 'Fermée' : 'En attente', timer.kind === 'vault' ? 'Ouvre dans' : 'Prête dans'] : [timer.end ?? "Devrait s'être rouverte", timer.end ? '' : 'Relance au prochain passage'];
  return html`
    ${since != null && html`
      <div class="ac-clock ${since < open || left <= 0 ? 'open' : 'charging'}"><div><b>${title}</b><small>${what}</small></div>${left > 0 && html`<strong>${clock(left)}</strong>`}</div>`}
    <div class="bug-actions">
      <button class="mode ${since == null || left <= 0 ? 'on' : ''}" onClick=${() => onStart(0)}>${timer.start}</button>
      ${since != null && html`<button class="mode" onClick=${() => onStart(null)}>Arrêter</button>`}
    </div>`;
}

export function Activities({ connection, data, skew }) {
  const [chosen, setChosen] = useState(lastActivity);
  // The PC's clock, as the timers are started there.
  const now = useNow() + skew;
  const activity = ACTIVITIES.find((a) => a.id === chosen);
  const key = (id) => `${activity.id}/${id}`;
  const done = new Set(data.done);
  const steps = activity.groups.flatMap(([, list]) => list);
  const count = steps.filter(([id]) => done.has(key(id))).length;
  const start = (timer) => (ago) => connection.request('activityTimer', { key: key(timer.id), ago }, ago == null ? 'Minuteur arrêté' : 'Minuteur lancé');
  return html`
    <div class="ac-tabs">${ACTIVITIES.map((a) => html`
      <button key=${a.id} class="mode ${a.id === chosen ? 'on' : ''}" aria-pressed=${a.id === chosen} onClick=${() => { lastActivity = a.id; setChosen(a.id); }}>${a.name}</button>`)}</div>
    <p class="set-intro">${activity.about}<br /><b>${activity.place}</b></p>
    <div class="set-grid" key=${activity.id}>
      ${activity.timers.map((timer) => {
        const Timer = timer.kind === 'hangar' ? HangarCycle : Countdown;
        return html`<${Card} key=${timer.id} wide=${activity.timers.length === 1} title=${timer.name} note=${timer.note}><${Timer} timer=${timer} started=${data.timers[key(timer.id)]} now=${now} onStart=${start(timer)} /><//>`;
      })}
      <${Card} wide title=${`Étapes · ${count} / ${steps.length}`}>
        <div class="ac-groups">${activity.groups.map(([name, list]) => html`
          <section key=${name}><h3>${name}</h3>
            ${list.map(([id, label, tip]) => {
              const on = done.has(key(id));
              return html`<button key=${id} class="ac-step ${on ? 'on' : ''}" role="checkbox" aria-checked=${on} onClick=${() => connection.request('activityStep', { key: key(id), done: !on })}>
                <i>${on ? '✓' : ''}</i><span><b>${label}</b><small>${tip}</small></span></button>`;
            })}
          </section>`)}</div>
        ${count > 0 && html`<button class="mode" onClick=${() => connection.request('activityReset', { activity: activity.id }, 'Étapes décochées')}><${Icon} name="refresh" /> Tout décocher</button>`}
      <//>
      <${Card} wide title="Bon à savoir"><ul class="ac-tips">${activity.tips.map((t) => html`<li>${t}</li>`)}</ul>
        <p class="muted small">D'après le <a href=${activity.source} target="_blank" rel="noopener noreferrer">Star Citizen Wiki</a>. ${activity.data} : une mise à jour du jeu peut avoir changé ces étapes et ces durées.</p>
      <//>
    </div>`;
}
