// Activités: the menu that opens Hathor or the executive hangar, their time left in the header, and the page of
// the hangar: red cards, contested zones with their 3D map, timers and steps (activities-data.js, zones-data.js).
// Hathor has its own page (hathor.js).

import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { GroupChip, GroupRow } from './online.js';
import { Card } from './settings-parts.js';
import { Portal } from './nav.js';
import { STEPS, timer as hathorTimer } from './hathor.js';
import { EXEC, PARTS, SIGHTS, hangarAt } from './activities-data.js';
import { ZONES } from './zones-data.js';
import { LOCALE } from './i18n.js';

const html = htm.bind(h);
const key = (id) => `${EXEC.id}/${id}`;

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
};
const at = (ms) => new Date(ms).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

/** Where a door or a machine stands, from the moment the player started its timer. */
function countdownAt(timer, since) {
  const open = timer.open ?? 0;
  return { open: since < open, left: since < open ? open - since : open + timer.length - since };
}

/** The timers that are running: what they wait for and the time left, soonest first. */
function running(data, now) {
  return PARTS.flatMap((part) => (part.timers ?? []).flatMap((timer) => {
    const started = data?.timers[key(timer.id)];
    if (started == null) return [];
    const since = Math.max(0, now - started);
    const cycle = timer.kind === 'hangar' ? hangarAt(since) : null;
    const { open, left } = cycle ? { open: cycle.phase === 'open', left: cycle.until } : countdownAt(timer, since);
    return left > 0 ? [{ id: EXEC.id, part: part.id, label: timer.chip[open ? 1 : 0], left }] : [];
  })).sort((a, b) => a.left - b.left);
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

const TABLETS = 7;
const tablet = (id) => `board-${id}`; // the name these steps have always had on the PC
const has = (data, step) => !!data?.done.includes(key(step));
const tabletsOf = (part) => ZONES[part.id]?.tablets.map((t) => t.id) ?? [];
const countOf = (data) => PARTS.flatMap(tabletsOf).filter((id) => has(data, tablet(id))).length;
const tabletCount = (n) => `${n} ${n > 1 ? 'tablettes' : 'tablette'} sur ${TABLETS}`;
/** Whether a part still has something to do. */
const unfinished = (part, data) => [...tabletsOf(part).map(tablet), ...(part.steps ?? []).map(([id]) => id)].some((id) => !has(data, id));

// MARK: - Header and menu

/** In the header: the timer that ends first, all activities together. A tap opens its page. */
export function ActivityTimer({ state, onOpen }) {
  const now = useNow() + (state.hathor?.offset ?? 0);
  const laser = hathorTimer(state.hathor);
  const all = running(state.activities, now);
  if (laser && !laser.done) all.push({ id: 'hathor', label: 'Hathor', left: laser.left, tone: laser.respawnIn <= 0 ? 'green' : '' });
  const first = all.sort((a, b) => a.left - b.left)[0] ?? (laser ? { id: 'hathor', label: 'Hathor', tone: 'orange' } : null);
  if (!first) return null;
  return html`
    <button class="ac-timer ${first.id} ${first.part ?? ''} ${first.tone ?? ''}" onClick=${() => onOpen(first.id, first.part)}>
      <span>${first.label}</span><b>${first.left ? clock(first.left) : 'fini'}</b>
    </button>`;
}

/** The activities, each with where the player stands. */
export function ActivityMenu({ state, current, onChoose, onGroup, onClose }) {
  const now = useNow() + (state.hathor?.offset ?? 0);
  const laser = hathorTimer(state.hathor);
  const aligned = state.hathor?.state?.steps.filter(Boolean).length ?? 0;
  const cards = [
    { id: 'hathor', name: 'Hathor', icon: 'hathor', short: 'Aligne les plateformes, tire le laser et mine la caverne.',
      status: !laser ? `${aligned} ${aligned > 1 ? 'étapes' : 'étape'} sur ${STEPS.length}` : laser.done ? 'Site refermé' : 'Site ouvert', left: laser?.left },
    { ...EXEC, status: tabletCount(countOf(state.activities)), left: running(state.activities, now)[0]?.left },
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
        <${GroupRow} online=${state.online} onOpen=${onGroup} />
      </div>
    <//>`;
}

// MARK: - The page

/** `part`: the tab to open, as { id }, or null for the first that is not finished. */
export function ActivityPage({ part: asked, connection, state, onMenu, onGroup, onClose }) {
  // The PC's clock, as the timers are started there.
  const now = useNow() + (state.hathor?.offset ?? 0);
  const data = state.activities;
  const [tab, setTab] = useState(asked?.id ?? null);
  useEffect(() => { if (asked) setTab(asked.id); }, [asked]);
  // Chosen once, when the relay has said what is done: ticking the last step must not change the page.
  useEffect(() => { if (data && !tab) setTab((PARTS.find((p) => unfinished(p, data)) ?? PARTS.at(-1)).id); }, [!data]);
  const part = PARTS.find((p) => p.id === tab);
  const tabs = useRef(null);
  useEffect(() => { tabs.current?.querySelector('button.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [tab]);
  const tick = (step, done, message) => connection.request('activityStep', { key: key(step), done }, message);
  const start = (timer) => (ago) => connection.request('activityTimer', { key: key(timer.id), ago }, ago == null ? 'Minuteur arrêté' : 'Minuteur lancé');
  const Page = ZONES[tab] ? ZonePart : StepsPart;
  return html`
    <section class="ac-page">
      <header>
        <button class="mode" onClick=${onMenu}>‹ Activités</button>
        <h1>${EXEC.name}</h1>
        ${data && html`<span class="cz-count">${tabletCount(countOf(data))}</span>`}
        <${GroupChip} online=${state.online} onOpen=${onGroup} />
        <button class="close" aria-label="Fermer l'activité" onClick=${onClose}>✕</button>
      </header>
      ${!data || !part ? html`<p class="muted">Connexion au relais…</p>` : html`
        <nav class="cz-tabs" ref=${tabs}>${PARTS.map((p) => html`
          <button key=${p.id} class=${p === part ? 'on' : ''} aria-current=${p === part ? 'page' : undefined} onClick=${() => setTab(p.id)}>
            <b>${p.name}</b>
            ${ZONES[p.id] && html`<em aria-hidden="true">${tabletsOf(p).map((id) => html`<i class=${has(data, tablet(id)) ? 'on' : ''}></i>`)}</em>`}
            <small>${tabNote(p, data, now)}</small>
          </button>`)}</nav>
        <${Page} key=${ZONES[tab] ? 'zone' : tab} part=${part} data=${data} now=${now} connection=${connection} tick=${tick} start=${start} group=${state.online?.group} />`}
    </section>`;
}

const list = (ids) => (ids.length > 1 ? `Tablettes ${ids.slice(0, -1).join(', ')} et ${ids.at(-1)}` : `Tablette ${ids[0]}`);
function tabNote(part, data, now) {
  if (ZONES[part.id]) return list(tabletsOf(part)) + (part.id === 'ruin' ? ' · Vault' : '');
  if (part.id === 'red') return `${part.steps.filter(([id]) => has(data, id)).length} sur ${part.steps.length}`;
  const started = data.timers[key('cycle')];
  if (started == null) return 'Cycle à indiquer';
  const { phase, until } = hangarAt(Math.max(0, now - started));
  return `${PHASES[phase][1]} ${clock(until)}`;
}

/** The red cards and the hangar: timers on the left, steps on the right. */
function StepsPart({ part, data, now, connection, tick, start, group }) {
  const count = part.steps.filter(([id]) => has(data, id)).length;
  return html`
    <div class="ac-cols">
      <div>
        ${part.timers.map((timer) => {
          const Timer = timer.kind === 'hangar' ? HangarCycle : Countdown;
          return html`<${Card} key=${timer.id} title=${timer.name} note=${timer.note}><${Timer} timer=${timer} started=${data.timers[key(timer.id)]} now=${now} onStart=${start(timer)} /><//>`;
        })}
      </div>
      <div>
        <${Card} title=${`Étapes · ${count} / ${part.steps.length}`}>
          <div>${part.steps.map(([step, label, tip]) => {
            const on = has(data, step);
            return html`<button key=${step} class="ac-step ${on ? 'on' : ''}" role="checkbox" aria-checked=${on} onClick=${() => tick(step, !on)}>
              <i>${on ? '✓' : ''}</i><span><b>${label}</b><small>${tip}</small></span></button>`;
          })}</div>
          ${part.id === 'pyam' && data.done.some((k) => k.startsWith(key(''))) && html`
            <button class="mode" onClick=${() => connection.request('activityReset', { activity: EXEC.id }, 'Tout est décoché')}><${Icon} name="refresh" /> Tout décocher, tablettes comprises${group ? ', pour le groupe' : ''}</button>`}
        <//>
        <${Card} title="Bon à savoir"><ul class="ac-tips">${part.tips.map((tip) => html`<li>${tip}</li>`)}</ul>
          <p class="muted small">D'après le <a href=${EXEC.source} target="_blank" rel="noopener noreferrer">Star Citizen Wiki</a>. ${EXEC.data} : une mise à jour du jeu peut avoir changé ces étapes et ces durées.</p>
        <//>
      </div>
    </div>`;
}

/** A contested zone: its 3D map, and on the right the tablet to fetch with what it takes and the way. */
function ZonePart({ part, data, now, tick, start }) {
  const zone = ZONES[part.id];
  const [picks, setPicks] = useState({}); // by zone
  const page = useRef(null);
  useEffect(() => { page.current.scrollTop = 0; }, [part.id]); // it scrolls on a phone
  const next = zone.tablets.find((t) => !has(data, tablet(t.id))) ?? zone.tablets[0];
  const chosen = zone.tablets.find((t) => t.id === picks[part.id]) ?? next;
  const pick = (id) => setPicks((all) => ({ ...all, [part.id]: id }));
  const got = has(data, tablet(chosen.id));
  const done = zone.tablets.map((t) => t.id).filter((id) => has(data, tablet(id)));
  const toggle = () => {
    // The next tablet of the zone comes up by itself once this one is taken.
    pick(got ? chosen.id : zone.tablets.find((t) => t !== chosen && !done.includes(t.id))?.id ?? chosen.id);
    tick(tablet(chosen.id), !got, got ? `Tablette ${chosen.id} décochée` : `Tablette ${chosen.id} récupérée`);
  };
  return html`
    <div class="cz-zone" ref=${page}>
      <${ZoneView} zone=${zone} chosen=${chosen} done=${done} onPick=${pick} />
      <div class="cz-side" key=${part.id}>
        <div class="cz-info"><div>
        <h2>Tablette à récupérer</h2>
        <div class="cz-pick">${zone.tablets.map((t) => html`<button key=${t.id} class=${t === chosen ? 'on' : ''} aria-pressed=${t === chosen} onClick=${() => pick(t.id)}>${done.includes(t.id) ? '✓ ' : ''}N° ${t.id}</button>`)}</div>
        ${part.timers?.map((timer) => html`<div class="cz-door" key=${timer.id}><h2>${timer.name}</h2><${Countdown} timer=${timer} started=${data.timers[key(timer.id)]} now=${now} onStart=${start(timer)} /></div>`)}
        ${chosen.need.length > 0 && html`
          <h2>À emporter</h2>
          <div class="cz-need">${chosen.need.map(([label, kind, card]) => html`<span class="cz-${kind}">${card && has(data, card) ? '✓ ' : ''}${label}</span>`)}</div>`}
        </div><div>
        <h2>Chemin</h2>
        <ol class="cz-steps">${chosen.steps.map(([kind, label, where]) => html`<li class="cz-${kind}"><i></i>${label}<small>${where}</small></li>`)}</ol>
        ${chosen.note && html`<p class="muted small">${chosen.note}</p>`}
        </div></div>
        <button class="cz-got ${got ? 'on' : ''}" onClick=${toggle}>${got ? `✓ Tablette ${chosen.id} récupérée · annuler` : `Tablette ${chosen.id} récupérée`}</button>
      </div>
    </div>`;
}

function ZoneView({ zone, chosen, done, onPick }) {
  const host = useRef(null), map = useRef(null), latest = useRef(null);
  latest.current = { zone, chosen, done, onPick };
  const [failed, setFailed] = useState(false);
  const push = () => map.current?.show(latest.current.zone, latest.current.chosen, latest.current.done);
  useEffect(() => {
    let gone = false;
    import('./zones3d.js').then(({ ZoneMap }) => {
      if (gone) return;
      map.current = new ZoneMap(host.current, (id) => latest.current.onPick(id));
      push();
    }).catch((e) => { console.warn('Zone 3D', e); if (!gone) setFailed(true); });
    return () => { gone = true; map.current?.dispose(); map.current = null; };
  }, []);
  useEffect(push, [zone, chosen, done.join()]);
  return html`
    <div class="cz-map">
      <div class="cz-stage" ref=${host}></div>
      ${failed && html`<p class="muted cz-failed">La carte 3D ne peut pas s'afficher sur cet appareil : suis le chemin écrit.</p>`}
      <button class="sm-btn cz-center" aria-label="Recentrer" onClick=${() => map.current?.recenter()}>⌖</button>
      <div class="cz-legend">
        <span class="cz-tablet"><i></i>Ton chemin</span><span class="cz-access"><i></i>Accès libre</span>
        <span class="cz-fuse"><${Icon} name="fuse" />Porte à fusible</span><span class="cz-print"><${Icon} name="print" />Imprimante de cartes</span>
        <span>Hauteurs estimées, d'après les <a href="https://old.reddit.com/r/starcitizen/comments/1i2kuib/" target="_blank" rel="noopener noreferrer">cartes de Terada</a></span>
      </div>
    </div>`;
}
