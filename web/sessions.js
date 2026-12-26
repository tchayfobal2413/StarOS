// Hangar › Sessions: the player's own play time, summed up on the PC (bridge/src/sessions.rs).

import { h } from './vendor/preact.js';
import { useMemo, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Card } from './settings-parts.js';
import { byDay, duration, money, net, totals } from './session-stats.js';
import { LOCALE } from './i18n.js';

const html = htm.bind(h);

const date = (at, options) => new Date(at).toLocaleDateString(LOCALE, options);
const hour = (at) => new Date(at).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
const DAY = { weekday: 'long', day: 'numeric', month: 'long' };

const plain = (n) => Math.abs(Math.round(n)).toLocaleString(LOCALE);
/** "+12 500 aUEC": a gain or a loss. */
const signed = (n) => `${Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : ''}${plain(n)} aUEC`;
const tone = (n) => (Math.round(n) > 0 ? 'green' : Math.round(n) < 0 ? 'red' : '');

/** What came in and went out, over the sessions or in one of them. */
const Sums = ({ of }) => html`
  <div class="row setting"><span>Reçu</span><b>${plain(of.earned)} aUEC</b></div>
  <div class="row setting"><span>Dépensé</span><b>${plain(of.spent)} aUEC</b></div>
  ${of.perHour != null && html`<div class="row setting"><span>Par heure de jeu</span><b class=${tone(of.perHour)}>${signed(of.perHour)}</b></div>`}`;

/** One bar a day; touch one to read it. */
function Days({ days }) {
  const [chosen, setChosen] = useState(null);
  const most = Math.max(...days.map((d) => d.played));
  // A round number of hours at the top.
  const top = Math.max(1, Math.ceil(most / 3600000));
  const day = days[chosen];
  return html`
    <div class="ss-chart">
      <p class="ss-read" aria-live="polite">${day
        ? html`<b>${date(day.at, DAY)}</b> ${day.played ? `${duration(day.played)} · ${day.sessions} session${day.sessions > 1 ? 's' : ''}` : 'pas joué'}`
        : html`<span class="muted">Touche un jour pour le détail</span>`}</p>
      <div class="ss-plot">
        <span class="ss-top">${top} h</span>
        <div class="ss-bars">
          ${days.map((d, i) => html`
            <button key=${d.at} class=${i === chosen ? 'on' : ''} aria-label=${`${date(d.at, DAY)} : ${duration(d.played)}`}
                    onClick=${() => setChosen(i === chosen ? null : i)} onPointerEnter=${(e) => e.pointerType === 'mouse' && setChosen(i)}>
              <i style=${`height: ${d.played ? Math.max(1.5, (d.played / (top * 3600000)) * 100) : 0}%`}></i>
            </button>`)}
        </div>
      </div>
      <div class="ss-axis"><span>${date(days[0].at, { day: 'numeric', month: 'short' })}</span><span>${date(days[15].at, { day: 'numeric', month: 'short' })}</span><span>aujourd'hui</span></div>
    </div>`;
}

const Times = ({ list, max = 8 }) => html`
  <ul class="ss-times">
    ${list.slice(0, max).map(({ name, ms }) => html`<li key=${name}><span>${name}</span><b>${duration(ms)}</b><i style=${`width: ${(ms / list[0].ms) * 100}%`}></i></li>`)}
  </ul>`;

const longest = (list) => [...list].sort((a, b) => b.ms - a.ms);

function Detail({ session: s }) {
  return html`
    <div class="ss-detail">
      ${s.money && html`<h3>aUEC</h3><div><${Sums} of=${money([s])} /></div>`}
      ${s.ships.length > 0 && html`<h3>Vaisseaux</h3><${Times} list=${longest(s.ships)} />`}
      ${s.places.length > 0 && html`<h3>Lieux</h3><${Times} list=${longest(s.places)} max=${12} />`}
      ${s.jumps.length > 0 && html`<h3>Sauts quantiques</h3><ul class="ss-jumps">${s.jumps.map((j) => html`<li key=${j.at}><span>${hour(j.at)}</span>${j.to || 'Destination inconnue'}</li>`)}</ul>`}
      ${s.hathor > 0 && html`<h3>Hathor</h3><p>${s.hathor} tir${s.hathor > 1 ? 's' : ''} de laser</p>`}
    </div>`;
}

export function Sessions({ connection, data }) {
  const [open, setOpen] = useState(null);
  const [all, setAll] = useState(false);
  const [erasing, setErasing] = useState(false);
  const { list, record } = data;
  const days = useMemo(() => byDay(list, Date.now()), [list]);
  const ships = useMemo(() => totals(list, 'ships'), [list]);
  const month = days.reduce((sum, d) => sum + d.played, 0);
  const newest = [...list].reverse();
  const shown = all ? newest : newest.slice(0, 10);
  const jumps = list.reduce((n, s) => n + s.jumps.length, 0);
  const cash = useMemo(() => money(list), [list]);
  const shots = list.reduce((n, s) => n + s.hathor, 0);
  return html`
    <div class="set-grid">
      ${list.length > 0 && html`
        <${Card} wide title="30 derniers jours">
          <p class="hg-count"><b>${duration(month)}</b> <span class="muted">de jeu</span></p>
          <${Days} days=${days} />
        <//>
        <${Card} title="Par vaisseau">${ships.length ? html`<${Times} list=${ships} />` : html`<p class="muted small">Aucun vol pour l'instant.</p>`}<//>
        <${Card} title="Depuis le début">
          <div class="row setting"><span>Sessions</span><b>${list.length}</b></div>
          <div class="row setting"><span>Temps de jeu</span><b>${duration(list.reduce((n, s) => n + s.played, 0))}</b></div>
          <div class="row setting"><span>Sauts quantiques</span><b>${jumps}</b></div>
          <div class="row setting"><span>Tirs Hathor</span><b>${shots}</b></div>
        <//>
        ${cash && html`
          <${Card} title="Gains" note="D'après ton solde d'aUEC, depuis que StarOS le suit. Un virement à un ami compte comme une dépense.">
            <p class="hg-count"><b class=${tone(cash.net)}>${signed(cash.net)}</b></p>
            <${Sums} of=${cash} />
          <//>
          ${cash.best.length > 0 && html`
            <${Card} title="Meilleures sessions">
              <ul class="ss-times">${cash.best.map((s) => html`<li key=${s.start}><span>${date(s.start, DAY)} · ${duration(s.played)}</span><b>${signed(net(s))}</b><i style=${`width: ${(net(s) / net(cash.best[0])) * 100}%`}></i></li>`)}</ul>
            <//>`}`}`}
      <${Card} wide title=${list.length ? 'Sessions' : "Aucune session pour l'instant"} note=${list.length ? '' : 'Elles apparaissent ici après une minute de jeu, tant que StarOS tourne sur le PC.'}>
        ${shown.map((s) => html`
          <div class="ss-session" key=${s.start}>
            <button aria-expanded=${open === s.start} onClick=${() => setOpen(open === s.start ? null : s.start)}>
              <span><b>${date(s.start, DAY)}</b><small>${hour(s.start)} – ${hour(s.end)}${s.ships.length ? ` · ${longest(s.ships).slice(0, 2).map((x) => x.name).join(', ')}` : ''}</small></span>
              <b>${duration(s.played)}${s.money && html`<small class=${tone(net(s))}>${signed(net(s))}</small>`}</b>
            </button>
            ${open === s.start && html`<${Detail} session=${s} />`}
          </div>`)}
        ${!all && newest.length > shown.length && html`<button class="mode" onClick=${() => setAll(true)}>Voir les ${newest.length} sessions</button>`}
      <//>
      <${Card} wide title="Enregistrement" note="Un résumé par session, gardé sur ton PC dans le dossier « sessions » des réglages. Rien n'est envoyé en ligne.">
        <div class="bug-actions">
          <button class="mode ${record ? 'on' : ''}" aria-pressed=${record} onClick=${() => connection.request('sessionsRecord', { on: !record }, record ? 'Enregistrement arrêté' : 'Enregistrement activé')}>${record ? 'Enregistrement activé' : 'Enregistrement arrêté'}</button>
          ${list.length > 0 && (erasing ? html`
            <button class="mode red-text" onClick=${() => { setErasing(false); connection.request('sessionsErase', {}, 'Historique effacé'); }}>Tout effacer, définitivement</button>
            <button class="mode" onClick=${() => setErasing(false)}>Annuler</button>`
            : html`<button class="mode" onClick=${() => setErasing(true)}>Effacer l'historique</button>`)}
        </div>
      <//>
    </div>`;
}
