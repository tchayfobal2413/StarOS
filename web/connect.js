// The way to the game, one step at a time: the PC answers, Star Citizen answers, the buttons work. It takes the place of
// the Vol page until then, and says what works without the game meanwhile. The first opening shows the same steps.

import { h } from './vendor/preact.js';
import { useEffect, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';

const html = htm.bind(h);

/** Shown where the player starts: here, on the code's screen, at the first opening, and in Réglages › Aide et à propos. */
export const Legal = () => html`<p class="legal">Projet non officiel, non affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.</p>`;

/** The step the connection stands at: 1 the PC, 2 the game, 3 the buttons, 4 everything works. */
export function stepOf({ link, status, snapshot }) {
  if (link !== 'open') return 1;
  if (status?.state === 'demo') return 4;
  if (status?.state !== 'connected') return 2;
  return snapshot ? 4 : 3;
}

/** Whether to show the steps: not for the moment a page takes to load, nor for a short cut in the network. */
export function useWaiting(state) {
  const missing = stepOf(state) < 4;
  const [waiting, setWaiting] = useState(false);
  const live = useRef(false);
  useEffect(() => {
    if (!missing) { live.current = true; setWaiting(false); return undefined; }
    const timer = setTimeout(() => setWaiting(true), live.current ? 4000 : 800);
    return () => clearTimeout(timer);
  }, [missing]);
  return waiting && missing;
}

const TITLES = { 1: 'On cherche ton PC', 2: 'On attend Star Citizen', 3: 'Star Citizen est relié', 4: 'Tout est relié' };

/** What to do on the PC when the game refuses the passphrase: StarOS reads it again by itself. */
const REFUSED = html`
  <li><span>Attends quelques secondes : StarOS relit la passphrase dans les réglages du jeu.</span></li>
  <li><span>Si rien ne change, recopie-la dans les réglages de la fenêtre StarOS, sur le PC.</span></li>`;
const LAUNCH = html`
  <li><span>Lance Star Citizen.</span></li>
  <li><span>Dans les options du jeu, active <b>Game Telemetry</b> et <b>Game Telemetry Actions</b>.</span></li>
  <li><span>Laisse l'accès sur <b>Local Only</b> : StarOS n'a pas besoin de plus.</span></li>`;
const FIND = html`
  <li><span>Ouvre StarOS : son icône est près de l'horloge.</span></li>
  <li><span>Vérifie que l'iPad est sur le même réseau Wi-Fi que le PC.</span></li>`;
const SIT = html`
  <li><span>Installe-toi aux commandes de ton vaisseau.</span></li>
  <li><span>Si les tuiles restent éteintes, active <b>Game Telemetry Actions</b> dans les options du jeu.</span></li>`;

function Step({ n, now, title, text, children }) {
  const kind = n < now ? 'ok' : n === now ? 'now' : 'later';
  return html`
    <li class="cx-step ${kind}" aria-current=${kind === 'now' ? 'step' : undefined}>
      <i>${n < now ? '✓' : n}</i>
      <div><b>${title}</b>${text && html`<p>${text}</p>`}${children}</div>
    </li>`;
}

/** The three steps, the current one with what to do on the PC. */
export function ConnectSteps({ state }) {
  const [open, setOpen] = useState(false);
  const now = stepOf(state), refused = state.status?.state === 'wrongPassphrase';
  const help = (list) => html`
    <p>Sur le PC :</p>
    <ol class="cx-how bracket">${list}</ol>
    <button class="cx-more" aria-expanded=${open} onClick=${() => setOpen(!open)}>${open ? 'Détail technique ▾' : 'Toujours bloqué ? Détail technique ▸'}</button>
    ${open && html`<p class="cx-detail">${detail(state)}</p>`}`;
  return html`
    <ol class="cx-steps">
      <${Step} n=${1} now=${now} title=${now > 1 ? 'iPad relié au PC' : 'Ton PC ne répond pas encore'} text=${now > 1 ? 'StarOS répond sur ton PC.' : null}>${now === 1 && help(FIND)}<//>
      <${Step} n=${2} now=${now} title=${now > 2 ? 'Star Citizen relié' : now < 2 ? 'Star Citizen' : refused ? 'Star Citizen refuse la connexion' : 'Star Citizen ne répond pas encore'}
               text=${now > 2 ? 'Le jeu parle à StarOS.' : now < 2 ? 'StarOS se relie au jeu dès que le PC répond.' : null}>${now === 2 && help(refused ? REFUSED : LAUNCH)}<//>
      <${Step} n=${3} now=${now} title="Boutons prêts" text=${now === 3 ? null : "Tes tuiles s'allument dès que le jeu les accepte."}>${now === 3 && help(SIT)}<//>
    </ol>`;
}

/** For someone who helps the player: the address used and the last error. */
function detail({ link, status, app }) {
  const parts = [`Adresse du PC : ${location.host}`];
  if (link !== 'open') parts.push('Le PC ne répond pas à cette adresse.');
  else parts.push(`Version ${app?.version ?? '—'}`, status?.state === 'wrongPassphrase' ? 'Passphrase refusée par le jeu.' : status?.error ?? 'Aucune réponse du jeu.');
  return parts.map((text, i) => html`${i > 0 && ' · '}<span>${text}</span>`);
}

/** The whole screen: the steps, and beside them what can be done without the game. `onOpen`: opens a page of the app. */
export function ConnectScreen({ state, onOpen }) {
  const now = stepOf(state);
  const pc = state.link === 'open'; // the rest needs the PC
  const go = (page, icon, title, text) => html`
    <button class="mode cx-go" disabled=${!pc} onClick=${() => onOpen(page)}><${Icon} name=${icon} /><span>${title}<small>${text}</small></span></button>`;
  return html`
    <section class="cx">
      <div>
        <div class="tone-tag"><i></i>${`Connexion · étape ${Math.min(3, now)} sur 3`}</div>
        <h1>${TITLES[now]}</h1>
        <p class="cx-lead">Rien à recharger : cet écran avance tout seul.</p>
        <${ConnectSteps} state=${state} />
      </div>
      <aside>
        <h2 class="context-title">En attendant, sans le jeu</h2>
        ${go('nav', 'nav', 'Parcourir la carte', 'Chercher un lieu, choisir tes favoris')}
        ${go('activities', 'hathor', 'Préparer une activité', 'Hathor, hangar exécutif, minage')}
        ${go('blueprints', 'print', 'Voir mes blueprints', 'Ceux que tu as, comment avoir les autres')}
        ${go('settings', 'settings', 'Finir les réglages', 'Tuiles, touches, voix')}
        <${Legal} />
      </aside>
    </section>`;
}
