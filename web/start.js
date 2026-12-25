// The first opening: the connection, the ship, the map, the friends, on one screen the player can leave and take up
// again (Réglages › Aide et à propos). A device that already had StarOS never sees it, nor a new one whose PC is set up.

import { h } from './vendor/preact.js';
import { useEffect, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { ConnectSteps, Legal, stepOf } from './connect.js';
import { POINTS, SetupWizard } from './nav.js';
import { firstLaunch } from './news.js';
import { FriendsStart } from './online.js';
import { MODELS, POWER_SYSTEMS, Stepper, saveShip, skipShipSetup } from './power.js';
import { useShipModel } from './ship-model.js';

const html = htm.bind(h);

const KEY = 'staros.start'; // the step under way, or 'done'
const read = () => { try { return localStorage.getItem(KEY); } catch { return 'done'; } };
const write = (value) => { try { localStorage.setItem(KEY, value); } catch { /* private browsing */ } };

const configured = (power) => Object.keys(power?.settings?.ships ?? {}).length > 0;
const calibrated = (nav) => !!nav && POINTS.every((id) => nav.calibrated[id]);
/** What is already done: the connection, a ship, the map, the friends. */
export const startDone = (state) => [stepOf(state) > 2, configured(state.power), calibrated(state.nav), !!state.online?.profile];

/** The step on screen (null: none), and how to change it: a number, or null to leave. */
export function useStart(state) {
  const [step, setStep] = useState(() => (/^[0-3]$/.test(read() ?? '') ? Number(read()) : null));
  const undecided = useRef(firstLaunch && read() == null);
  useEffect(() => {
    if (!undecided.current || !state.nav || !state.power) return undefined;
    // The PC's messages come together: once they are here, whether it was already set up is known.
    const timer = setTimeout(() => {
      undecided.current = false;
      const [linked, ...rest] = startDone(state);
      if (rest.some(Boolean)) { write('done'); return; }
      write('0');
      setStep(linked ? 1 : 0);
    }, 300);
    return () => clearTimeout(timer);
  }, [state.nav, state.power, state.online]);
  return [step, (next) => { write(next ?? 'done'); setStep(next); }];
}

const STEPS = [['Connexion', 'Relier le jeu'], ['Ton vaisseau', 'Environ 30 secondes'], ['Ta carte', "Tracer une route d'un appui"], ['Tes amis', 'Facultatif']];

export function StartScreen({ state, connection, step, onStep, onShipLater, onGroup }) {
  const done = startDone(state);
  const next = () => onStep(step < 3 ? step + 1 : null);
  const later = () => { onShipLater(); skipShipSetup(state.power?.ship?.id); onStep(null); };
  // The connection moves on by itself.
  useEffect(() => { if (step === 0 && done[0]) onStep(1); }, [step, done[0]]);
  const Step = [LinkStep, ShipStep, MapStep, FriendStep][step];
  return html`
    <section class="ob">
      <nav aria-label="Première ouverture">
        <h1>Bienvenue dans StarOS</h1>
        <p>Trois étapes. Tu peux t'arrêter et reprendre quand tu veux.</p>
        ${STEPS.map(([name, about], i) => html`
          <button key=${name} class="${i === step ? 'now' : ''} ${done[i] ? 'ok' : ''}" aria-current=${i === step ? 'step' : undefined} onClick=${() => onStep(i)}>
            <i>${done[i] ? '✓' : i || '·'}</i><span>${name}<small>${i === 0 && done[0] ? 'iPad, PC et jeu reliés' : about}</small></span>
          </button>`)}
        <${Legal} />
      </nav>
      <${Step} key=${step} state=${state} connection=${connection} onNext=${next} onLater=${later} onGroup=${() => { onStep(null); onGroup(); }} />
    </section>`;
}

const Foot = ({ onLater, note, label = 'Continuer', busy = false, onNext }) => html`
  <footer class="ob-foot"><button class="mode" onClick=${onLater}>Plus tard</button><span>${note}</span><button class="mode on" disabled=${busy} onClick=${onNext}>${label}</button></footer>`;

function LinkStep({ state, onNext, onLater }) {
  return html`
    <div class="ob-step"><div class="ob-body">
      <h2>Connexion</h2>
      <p class="ob-sub">Rien à recharger : cet écran avance tout seul.</p>
      <${ConnectSteps} state=${state} />
    </div><${Foot} onLater=${onLater} onNext=${onNext} label="Passer" /></div>`;
}

/** The ship flown: whether it is theirs, and its energy steps; nothing leaves for the game. */
function ShipStep({ state: { snapshot, power, fleet }, connection, onNext, onLater }) {
  const vehicle = snapshot?.vehicle, ship = power?.ship;
  if (!vehicle || !ship) {
    return html`
      <div class="ob-step"><div class="ob-body">
        <h2>Ton vaisseau</h2>
        <p class="ob-sub">Installe-toi aux commandes de ton vaisseau : il apparaît ici tout seul.</p>
        <div class="ob-wait"><${Icon} name="ship" /></div>
      </div><${Foot} onLater=${onLater} onNext=${onNext} label="Passer" note="StarOS te le redemandera à ton premier vol" /></div>`;
  }
  return html`<${ShipForm} key=${ship.id} vehicle=${vehicle} ship=${ship} power=${power} fleet=${fleet} connection=${connection} onNext=${onNext} onLater=${onLater} />`;
}

const CRANS = ["Crans d'énergie, armes", "Crans d'énergie, moteurs", "Crans d'énergie, boucliers"];

function ShipForm({ vehicle, ship, power, fleet, connection, onNext, onLater }) {
  const canvas = useRef(null);
  const [draft, setDraft] = useState({ max: [...power.max], model: power.model });
  const [busy, setBusy] = useState(false);
  useShipModel(canvas, vehicle);
  const flown = fleet?.flown, known = fleet?.known;
  const answer = (type, done) => connection.request(type, { ship: flown.id, name: flown.name, manufacturer: flown.manufacturer }, done);
  const save = async () => {
    setBusy(true);
    const reply = await saveShip(connection, ship, draft);
    setBusy(false);
    if (reply?.outcome === 'ok') onNext();
  };
  return html`
    <div class="ob-step"><div class="ob-body">
      <h2>${ship.name}</h2>
      <p class="ob-sub">Tu es aux commandes : on le règle une fois, StarOS s'en souvient.</p>
      <div class="ob-ship"><div class="canvas" ref=${canvas}></div></div>
      ${known && html`
        <div class="ob-row"><span>Il est à toi ?<small>StarOS retient alors où tu le laisses</small></span>
          <button class="mode ${known === 'ignored' ? 'on' : ''}" aria-pressed=${known === 'ignored'} onClick=${() => answer('shipIgnore', `${flown.name} : pas ajouté`)}>Pas à moi</button>
          <button class="mode ${known === 'ignored' ? '' : 'on'}" aria-pressed=${known === 'owned'} disabled=${known === 'owned'} onClick=${() => answer('shipAdd', `${flown.name} ajouté à ton hangar`)}>${known === 'owned' ? '✓ Dans ton hangar' : "Oui, l'ajouter"}</button>
        </div>`}
      ${POWER_SYSTEMS.map(([id, , icon], i) => html`
        <div key=${id} class="ob-row pw-${id}"><${Icon} name=${icon} /><span>${CRANS[i]}</span>
          <${Stepper} label=${CRANS[i]} value=${draft.max[i]} min=${1} max=${10} onChange=${(v) => setDraft({ ...draft, max: draft.max.map((m, k) => (k === i ? v : m)) })} />
        </div>`)}
      <div class="ob-row"><span>Quand un système monte<small>${MODELS.find(([id]) => id === draft.model)?.[2]}</small></span>
        ${MODELS.map(([id, label]) => html`<button key=${id} class="mode ${draft.model === id ? 'on' : ''}" aria-pressed=${draft.model === id} onClick=${() => setDraft({ ...draft, model: id })}>${label}</button>`)}
      </div>
    </div><${Foot} onLater=${onLater} onNext=${save} busy=${busy} note="Lis les crans sur l'écran d'énergie du jeu" /></div>`;
}

function MapStep({ state: { nav }, connection, onNext, onLater }) {
  const usable = nav && nav.driver !== 'unavailable';
  const [was] = useState(() => calibrated(nav)); // else the end of the assistant would never show
  return html`
    <div class="ob-step"><div class="ob-body">
      <h2>Ta carte</h2>
      <p class="ob-sub">Touche un lieu sur l'iPad : StarOS trace la route dans la Star Map du jeu. Montre-lui où cliquer, une seule fois.</p>
      ${usable && !was ? html`<${SetupWizard} inline nav=${nav} connection=${connection} onClose=${onLater} onDone=${onNext} />`
        : html`<p class="ob-done ${was ? 'ok' : ''}">${was ? "✓ C'est déjà fait." : 'Tracer une route demande que StarOS tourne sur le PC Windows du jeu.'}</p>`}
    </div>${(!usable || was) && html`<${Foot} onLater=${onLater} onNext=${onNext} />`}</div>`;
}

function FriendStep({ state: { online }, connection, onNext, onLater, onGroup }) {
  return html`
    <div class="ob-step"><div class="ob-body">
      <h2>Tes amis</h2>
      <${FriendsStart} online=${online} connection=${connection} onGroup=${onGroup} />
    </div><${Foot} onLater=${onLater} onNext=${onNext} label="Terminer" note="Tout se retrouve dans Réglages" /></div>`;
}
