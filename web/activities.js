// Activités: the menu that opens Hathor, the executive hangar or the Vault, their time left in the header,
// and the page of the last two: steps to tick and timers (activities-data.js). Hathor has its own page (hathor.js).

import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { Card } from './settings.js';
import { Portal } from './nav.js';
import { STEPS, timer as hathorTimer } from './hathor.js';
import { ACTIVITIES, SIGHTS, hangarAt } from './activities-data.js';

const html = htm.bind(h);

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
};
const at = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** Where a door or a machine stands, from the moment the player started its timer. */
function countdownAt(timer, since) {
  const open = timer.open ?? 0;
  return { open: since < open, left: since < open ? open - since : open + timer.length - since };
}

/** The timers of an activity that are running: what they wait for and the time left, soonest first. */
function running(activity, data, now) {
  return activity.timers.flatMap((timer) => {
    const started = data?.timers[`${activity.id}/${timer.id}`];
    if (started == null) return [];
    const since = Math.max(0, now - started);
    const cycle = timer.kind === 'hangar' ? hangarAt(since) : null;
    const { open, left } = cycle ? { open: cycle.phase === 'open', left: cycle.until } : countdownAt(timer, since);
    return left > 0 ? [{ id: activity.id, label: timer.chip[open ? 1 : 0], left }] : [];
  }).sort((a, b) => a.left - b.left);
}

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
  const { open, left } = since == null ? { open: false, left: 0 } : countdownAt(timer, since);
  const [title, what] = open ? ['Ouverte', 'Ferme dans'] : left > 0 ? [timer.kind === 'vault' ? 'Fermée' : 'En attente', timer.kind === 'vault' ? 'Ouvre dans' : 'Prête dans'] : [timer.end ?? "Devrait s'être rouverte", timer.end ? '' : 'Relance au prochain passage'];
  return html`
    ${since != null && html`
      <div class="ac-clock ${open || left <= 0 ? 'open' : 'charging'}"><div><b>${title}</b><small>${what}</small></div>${left > 0 && html`<strong>${clock(left)}</strong>`}</div>`}
    <div class="bug-actions">
      <button class="mode ${since == null || left <= 0 ? 'on' : ''}" onClick=${() => onStart(0)}>${timer.start}</button>
      ${since != null && html`<button class="mode" onClick=${() => onStart(null)}>Arrêter</button>`}
    </div>`;
}

const stepsOf = (activity, data) => {
  const steps = activity.groups.flatMap(([, list]) => list);
  return [steps.filter(([id]) => data?.done.includes(`${activity.id}/${id}`)).length, steps.length];
};

// MARK: - Header and menu

/** In the header: the timer that ends first, all activities together. A tap opens its page. */
export function ActivityTimer({ state, onOpen }) {
  const now = useNow() + (state.hathor?.offset ?? 0);
  const laser = hathorTimer(state.hathor);
  const all = ACTIVITIES.flatMap((a) => running(a, state.activities, now));
  if (laser && !laser.done) all.push({ id: 'hathor', label: 'Hathor', left: laser.left, tone: laser.respawnIn <= 0 ? 'green' : '' });
  const first = all.sort((a, b) => a.left - b.left)[0] ?? (laser ? { id: 'hathor', label: 'Hathor', tone: 'orange' } : null);
  if (!first) return null;
  return html`
    <button class="ac-timer ${first.id} ${first.tone ?? ''}" onClick=${() => onOpen(first.id)}>
      <span>${first.label}</span><b>${first.left ? clock(first.left) : 'fini'}</b>
    </button>`;
}

/** The three activities, each with where the player stands. */
export function ActivityMenu({ state, current, onChoose, onClose }) {
  const now = useNow() + (state.hathor?.offset ?? 0);
  const laser = hathorTimer(state.hathor);
  const aligned = state.hathor?.state?.steps.filter(Boolean).length ?? 0;
  const progress = (done, total) => `${done} ${done > 1 ? 'étapes' : 'étape'} sur ${total}`;
  const cards = [
    { id: 'hathor', name: 'Hathor', icon: 'hathor', short: 'Aligne les plateformes, tire le laser et mine la caverne.',
      status: !laser ? progress(aligned, STEPS.length) : laser.done ? 'Site refermé' : 'Site ouvert', left: laser?.left },
    ...ACTIVITIES.map((a) => ({ ...a, status: progress(...stepsOf(a, state.activities)), left: running(a, state.activities, now)[0]?.left })),
  ];
  return html`
    <${Portal}>
      <div class="ac-back" onClick=${onClose}></div>
      <div class="ac-menu" role="dialog" aria-modal="true" aria-label="Activités">
        <header><h1>Activités</h1><button class="close" aria-label="Fermer" onClick=${onClose}>✕</button></header>
        <div class="ac-cards">${cards.map((c) => html`
          <button key=${c.id} class="ac-card ${c.id}" aria-current=${c.id === current ? 'page' : undefined} onClick=${() => onChoose(c.id)}>
            <${Icon} name=${c.icon} /><b>${c.name}</b><p>${c.short}</p>
            <div><span>${c.status}</span>${c.left > 0 ? html`<strong>${clock(c.left)}</strong>` : html`<small>Aucun minuteur</small>`}</div>
          </button>`)}</div>
      </div>
    <//>`;
}

// MARK: - The page

export function ActivityPage({ id, connection, state, onMenu, onClose }) {
  // The PC's clock, as the timers are started there.
  const now = useNow() + (state.hathor?.offset ?? 0);
  const activity = ACTIVITIES.find((a) => a.id === id);
  const data = state.activities;
  const key = (part) => `${activity.id}/${part}`;
  const start = (timer) => (ago) => connection.request('activityTimer', { key: key(timer.id), ago }, ago == null ? 'Minuteur arrêté' : 'Minuteur lancé');
  const [count, total] = stepsOf(activity, data);
  return html`
    <section class="ac-page">
      <header>
        <button class="mode" onClick=${onMenu}>‹ Activités</button>
        <div><h1>${activity.name}</h1><p>${activity.place}</p></div>
        <button class="close" aria-label="Fermer l'activité" onClick=${onClose}>✕</button>
      </header>
      ${!data ? html`<p class="muted">Connexion au relais…</p>` : html`
      <div class="ac-cols">
        <div>
          ${activity.timers.map((timer) => {
            const Timer = timer.kind === 'hangar' ? HangarCycle : Countdown;
            return html`<${Card} key=${timer.id} title=${timer.name} note=${timer.note}><${Timer} timer=${timer} started=${data.timers[key(timer.id)]} now=${now} onStart=${start(timer)} /><//>`;
          })}
          <${Card} title="Bon à savoir"><p class="set-intro">${activity.about}</p><ul class="ac-tips">${activity.tips.map((tip) => html`<li>${tip}</li>`)}</ul>
            <p class="muted small">D'après le <a href=${activity.source} target="_blank" rel="noopener noreferrer">Star Citizen Wiki</a>. ${activity.data} : une mise à jour du jeu peut avoir changé ces étapes et ces durées.</p>
          <//>
        </div>
        <div>
          <${Card} title=${`Étapes · ${count} / ${total}`}>
            <div class="ac-groups">${activity.groups.map(([name, list]) => html`
              <section key=${name}><h3>${name}</h3>
                ${list.map(([step, label, tip]) => {
                  const on = data.done.includes(key(step));
                  return html`<button key=${step} class="ac-step ${on ? 'on' : ''}" role="checkbox" aria-checked=${on} onClick=${() => connection.request('activityStep', { key: key(step), done: !on })}>
                    <i>${on ? '✓' : ''}</i><span><b>${label}</b><small>${tip}</small></span></button>`;
                })}
              </section>`)}</div>
            ${count > 0 && html`<button class="mode" onClick=${() => connection.request('activityReset', { activity: activity.id }, 'Étapes décochées')}><${Icon} name="refresh" /> Tout décocher</button>`}
          <//>
        </div>
      </div>`}
    </section>`;
}
