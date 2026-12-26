// StarOS web app: the ship in 3D, its state, and controls, over the bridge's WebSocket.
// Unofficial and independent: not affiliated with, endorsed or supported by Cloud Imperium Games.

import './i18n.js';
import { h, render } from './vendor/preact.js';
import { useEffect, useLayoutEffect, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import * as F from './format.js';
import * as A from './actions.js';
import { Connection, saveAccessCode } from './connection.js';
import { leaveShip, useShipModel } from './ship-model.js';
import { StartScreen, startDone, useStart } from './start.js';
import { Icon } from './icons.js';
import { CharacterViewport, CharacterContext, CharacterDeck } from './character.js';
import { viewReset } from './nav.js';
import { Discovery } from './discover.js';
import { Onward } from './onward.js';
import { StarMapView } from './mapview.js';
import { useCatalog } from './explorer.js';
import { autoNav, useTripTracking } from './trip.js';
import { CombatAlert, useCombat } from './combat.js';
import { ServerChip, useServerHealth } from './server-health.js';
import { Recover } from './recover.js';
import { MeetAsk } from './meet.js';
import { WhereAsk } from './whereabouts.js';
import { HathorGuide } from './hathor-wiki.js';
import { HathorView, HathorPanel, HathorAlert, useHathorAlert, useHathorPreload } from './hathor.js';
import { ActivityList, ActivityPage, ActivityTimer } from './activities.js';
import { POWER_SYSTEMS, PowerView, PowerContext, PowerDeck, PowerShipSetup, PresetButtons } from './power.js';
import { News, useNews } from './news.js';
import { GroupNews, pending } from './online.js';
import { SettingsPage, openSection } from './settings.js';
import { SquadPage, SquadReminder } from './squad.js';
import { HangarPage, ShipQuestion, openHangar, useNewShip } from './hangar.js';
import { ConnectScreen, Legal, useWaiting } from './connect.js';
import { sweep, wave, centerOf, useTween, installTapFx } from './fx.js';
import { shortcutTiles } from './shortcuts.js';
import { Tile, ArrangedDeck, Context, Line, Segments } from './tiles.js';
import { MicButton } from './voice.js';
import { MiningView, MiningPage, useMiningSeat } from './mining.js';

const html = htm.bind(h);
const connection = new Connection();
installTapFx(connection);

function useConnection() {
  const [state, setState] = useState(connection.state);
  useEffect(() => connection.subscribe(setState), []);
  return state;
}

// MARK: - Root

function App() {
  const link = useConnection();
  const state = { ...link, server: useServerHealth(link.snapshot) };
  const [page, setPage] = useState(savedPage);
  // The activity on screen when the page is « activities »: 'hathor', 'exec', 'mining' (ACTIVITIES), or null for the
  // list; and the part of 'exec' to open, as { id }.
  const [opened, setOpened] = useState(savedActivity);
  const [part, setPart] = useState(null);
  const [picking, setPicking] = useState(false); // the ship to show the group
  const [start, setStart] = useStart(state); // the first opening
  const [news, endNews] = useNews();
  const [newShip, askLater] = useNewShip(state.fleet);
  const [guideOpen, setGuideOpen] = useState(false); // Hathor's
  const activity = page === 'activities' ? opened : null;
  const hathorOpen = activity === 'hathor';
  // Every entry of the bottom bar is a page: opening one leaves the others.
  const last = useRef('ship'); // the page the crosses go back to
  if (BACK.includes(page)) last.current = page;
  const openPage = (id, sub = null, at = null) => {
    setPage(id);
    setOpened(sub);
    setPart(at ? { id: at } : null);
    setGuideOpen(false);
    setPicking(false);
    keep(id, sub);
  };
  const openActivity = (id, at) => openPage('activities', id, at);
  const back = () => openPage(last.current);
  const groupSettings = () => { openSection('group'); openPage('settings'); };
  // The squadron, or the way to a group.
  const openGroup = () => (state.online?.group ? openPage('group') : groupSettings());
  const pickShip = () => { openPage('group'); setPicking(true); };
  const wide = ['settings', 'hangar', 'group'].includes(page) || (page === 'activities' && !hathorOpen && activity !== 'mining'); // they take the whole width
  const [alert, closeAlert] = useHathorAlert(state.hathor);
  useMiningSeat(state, () => openActivity('mining'));
  useHathorPreload(state.hathor);
  const waiting = useWaiting(state);
  const vehicle = state.snapshot?.vehicle ?? null;
  // The game sends the vehicle only while the player sits at its controls: out of it, show the character.
  // `fromSeat`: the game left it out and the bridge read it from the seat's name; nothing else is known about it.
  const onFoot = !vehicle && !!state.snapshot?.pilot;
  if (onFoot) leaveShip();
  const combat = useCombat(vehicle);
  // A jump starts: the map follows it (trip.js); this device may also open the map by itself.
  useTripTracking(state, useCatalog(state.catalog), () => { if (autoNav.get() && !wide) openPage('nav'); });
  // On foot the character takes the place of the ship, which has no energy to share either.
  const person = onFoot && (page === 'ship' || page === 'power');
  const tone = hathorOpen ? 'hx' : onFoot ? 'foot' : vehicle?.masterMode === 'scm' ? 'scm' : 'nav';
  useTone(tone);
  const linking = waiting && page === 'ship';
  const screen = person ? 'foot' : linking ? 'linking' : activity ?? page;
  useSweep(screen);
  if (state.link === 'needCode') return html`<${CodeScreen} />`;
  if (start != null) {
    return html`
      <div class="app">
        <${TopBar} state=${state} connection=${connection} first onLink=${() => setStart(0)} />
        <main><${StartScreen} state=${state} connection=${connection} step=${start} onStep=${setStart} onShipLater=${askLater} onGroup=${groupSettings} /></main>
        <${Toast} feedback=${state.feedback} />
      </div>`;
  }
  const actions = state.actions;
  const reset = viewReset(connection, state.nav, actions);
  const trigger = (action) => connection.trigger(action);
  // Left: the big view of the screen. Below it, the screen's action tiles.
  const left = page === 'settings' ? html`<${SettingsPage} key="settings" connection=${connection} state=${state} onStart=${() => setStart(Math.max(1, startDone(state).indexOf(false)))} onClose=${back} />`
    : page === 'hangar' ? html`<${HangarPage} key="hangar" connection=${connection} state=${state} onClose=${back} onMap=${() => openPage('nav')} />`
    : page === 'group' ? html`<${SquadPage} key="group" connection=${connection} state=${state} picking=${picking} onPick=${setPicking} onSettings=${groupSettings} onMap=${() => openPage('nav')} />`
    : activity === 'exec' ? html`<${ActivityPage} key="exec" part=${part} connection=${connection} state=${state} onMenu=${() => openActivity(null)} onGroup=${openGroup} onClose=${back} />`
    : hathorOpen && guideOpen ? html`<${HathorGuide} key="guide" onClose=${() => setGuideOpen(false)} />`
    : hathorOpen ? html`<${HathorView} key="hathor" hathor=${state.hathor} />`
    : activity === 'mining' ? html`<${MiningView} key="mining" state=${state} connection=${connection} />`
    : page === 'activities' ? html`<${ActivityList} key="activities" connection=${connection} state=${state} onOpen=${openActivity} onGroup=${openGroup} />`
    : person ? html`<${CharacterViewport} key="foot" state=${state} />`
    : page === 'nav' ? html`<${StarMapView} key="nav" state=${state} connection=${connection} />`
    : page === 'power' ? html`<${PowerView} key="power" connection=${connection} power=${state.power} nav=${state.nav} vehicle=${vehicle} />`
    : linking ? html`<${ConnectScreen} key="linking" state=${state} onOpen=${(id) => { if (id === 'blueprints') openHangar(id); openPage(id === 'blueprints' ? 'hangar' : id); }} />`
    : html`<${Viewport} key="ship" state=${state} vehicle=${vehicle} combat=${combat} />`;
  const deck = person ? html`<${CharacterDeck} key="foot" state=${state} connection=${connection} onTrigger=${trigger} onViewReset=${reset} />`
    : page === 'power' ? html`<${PowerDeck} key="power" connection=${connection} power=${state.power} nav=${state.nav} layout=${state.layout} />`
    : page === 'ship' && !linking ? html`<${ShipDeck} key="ship" vehicle=${vehicle} actions=${actions} layout=${state.layout} nav=${state.nav} onViewReset=${reset} />`
    : null;
  // Right: the context column. Each gets its own key, so it opens scrolled to the top.
  const right = wide || page === 'nav' || linking ? null // the map takes the whole width
    : hathorOpen ? html`
      <${Context} key="hathor">
        <${HathorPanel} hathor=${state.hathor} online=${state.online} onGroup=${openGroup} connection=${connection} guide=${guideOpen} onGuide=${() => setGuideOpen(!guideOpen)} onMenu=${() => openActivity(null)} onClose=${back} />
      <//>`
    : activity === 'mining' ? html`
      <${Context} key="mining">
        <${MiningPage} connection=${connection} mining=${state.mining} onMenu=${() => openActivity(null)} onClose=${back} />
      <//>`
    : person ? html`<${CharacterContext} key="foot" state=${state} onTrigger=${trigger} />`
    : page === 'power' ? html`<${PowerContext} key="power" connection=${connection} power=${state.power} nav=${state.nav} onSettings=${() => { openSection('flight'); openPage('settings'); }} />`
    : html`<${ShipContext} key="ship" state=${state} vehicle=${vehicle} onPower=${() => openPage('power')} />`;
  return html`
    <div class="app">
      <${TopBar} state=${state} connection=${connection} onActivity=${openActivity} onLink=${() => openPage('ship')} onServer=${() => { openSection('help', 'server'); openPage('settings'); }} />
      ${!linking && state.link === 'open' && actions.size === 0 && state.status?.state === 'connected' && html`
        <p class="banner">Aucune action disponible : active « Game Telemetry Actions » dans le jeu pour utiliser les boutons.</p>`}
      <main class=${hathorOpen ? 'floating' : ''}>${left}${right}</main>
      ${deck}
      <${TabBar} state=${state} page=${person ? 'ship' : page} onPage=${openPage} vehicle=${vehicle} actions=${actions} onFoot=${onFoot} />
      <${HathorAlert} alert=${alert} onClose=${closeAlert} />
      <${CombatAlert} combat=${combat} vehicle=${vehicle} weapons=${state.snapshot?.weapons} actions=${actions} connection=${connection} />
      ${!news.length && !linking && html`<div class="asks">
        ${newShip && page === 'ship' && html`<${ShipQuestion} key=${newShip.id} ship=${newShip} connection=${connection} onLater=${askLater} />`}
        <${GroupNews} state=${state} connection=${connection} />
        <${Recover} state=${state} connection=${connection} />
        <${MeetAsk} state=${state} connection=${connection} />
        <${WhereAsk} state=${state} connection=${connection} />
        <${SquadReminder} state=${state} wait=${!!newShip || picking || !!activity || page === 'settings'} open=${page === 'group'} onPick=${pickShip} />
        <${Onward} state=${state} connection=${connection} />
        <${Discovery} state=${state} connection=${connection} />
      </div>`}
      <${PowerShipSetup} power=${state.power} connection=${connection} wait=${!!newShip || !!news.length || linking} />
      ${news.length > 0 && html`<${News} entries=${news} version=${state.app?.version} onClose=${endNews} />`}
      <${Toast} feedback=${state.feedback} />
    </div>`;
}

/** The entries of the bottom bar. On foot the first one is the character and the energy is off: each keeps its place. */
const PAGES = [
  ['ship', 'Vol', 'ship'], ['power', 'Énergie', 'power'], ['nav', 'Carte', 'nav'], ['activities', 'Activités', 'gimbal'],
  ['group', 'Groupe', 'group'], ['hangar', 'Hangar', 'hangar'], ['settings', 'Réglages', 'settings'],
];
const BACK = ['ship', 'power', 'nav'];

// The page open on this device, found again when StarOS is reopened. The mining used to be a page of its own, and
// Hathor was kept apart.
const PAGE_KEY = 'staros.page', ACTIVITY_KEY = 'staros.activity', HATHOR_KEY = 'staros.hathorOpen';
const ACTIVITIES = ['hathor', 'exec', 'mining'];
const wasMining = () => localStorage.getItem(PAGE_KEY) === 'mining';
function savedPage() {
  const saved = localStorage.getItem(PAGE_KEY);
  if (localStorage.getItem(HATHOR_KEY) === '1' || saved === 'mining') return 'activities';
  return [...BACK, 'activities'].includes(saved) ? saved : 'ship';
}
function savedActivity() {
  if (localStorage.getItem(HATHOR_KEY) === '1') return 'hathor';
  const saved = localStorage.getItem(ACTIVITY_KEY);
  return wasMining() ? 'mining' : ACTIVITIES.includes(saved) ? saved : null;
}
/** The group, the hangar and the settings aren't kept: the app reopens where it was before them. */
function keep(page, activity) {
  try {
    localStorage.removeItem(HATHOR_KEY);
    if (![...BACK, 'activities'].includes(page)) return;
    localStorage.setItem(PAGE_KEY, page);
    localStorage.setItem(ACTIVITY_KEY, activity ?? '');
  } catch { /* private browsing */ }
}

/** The colour of the whole app follows the master mode; a ring spreads from the selector when it changes. */
function useTone(tone) {
  const previous = useRef(null);
  useEffect(() => {
    document.body.dataset.tone = tone;
    if (previous.current && previous.current !== tone) {
      const [x, y] = centerOf(tone === 'scm' || tone === 'nav' ? '.modesw' : '.tabbar');
      wave(x, y);
    }
    previous.current = tone;
  }, [tone]);
}

/** HUD sweep when the screen changes (not on the first display). */
function useSweep(screen) {
  const previous = useRef(screen);
  useEffect(() => {
    if (previous.current !== screen) sweep();
    previous.current = screen;
  }, [screen]);
}

/** Bottom bar: one entry per page, with a sliding marker, then the SCM / NAV selector. */
function TabBar({ state, page, onPage, vehicle, actions, onFoot }) {
  const asks = pending(state.online);
  const tabs = useRef(null);
  // The marker takes the place and the width of the open entry.
  useLayoutEffect(() => {
    const place = () => {
      const on = tabs.current?.querySelector('button.on');
      if (!on) return;
      tabs.current.style.setProperty('--x', `${on.offsetLeft}px`);
      tabs.current.style.setProperty('--w', `${on.offsetWidth}px`);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  });
  return html`
    <footer class="tabbar">
      <nav class="tabs" ref=${tabs}>
        ${PAGES.map(([id, label, icon]) => {
          const [name, sign] = onFoot && id === 'ship' ? ['Personnage', 'person'] : [label, icon];
          return html`
            <button key=${id} aria-current=${page === id ? 'page' : undefined} class=${page === id ? 'on' : ''} disabled=${onFoot && id === 'power'} onClick=${() => onPage(id)}>
              <${Icon} name=${sign} /><span>${name}</span>${id === 'group' && asks > 0 && html`<em aria-label="en attente">${asks}</em>`}
            </button>`;
        })}
        <span class="tab-marker"></span>
      </nav>
      ${vehicle && !vehicle.fromSeat && html`<${ModeSwitch} vehicle=${vehicle} actions=${actions} />`}
    </footer>`;
}

const ESSENTIAL = { scm: 'En combat · L\u2019essentiel', navigation: 'En voyage · L\u2019essentiel' };
const SYSTEM_COLORS = ['var(--weapons)', 'var(--cyan)', 'var(--green)'];

/** Tone of a 0–1 gauge: green when full, orange then red as it drops. */
const level = (v) => (v == null ? '' : v >= 0.6 ? 'ok' : v >= 0.3 ? 'warn' : 'bad');

/** Right column of the Vol page: the few numbers that matter, then the energy, set in one tap (tap its title for the whole page). */
function ShipContext({ state, vehicle: v, onPower }) {
  const { power, nav } = state;
  if (!v) {
    return html`<${Context} title="Vaisseau"><p class="muted">${state.snapshot ? 'Installe-toi aux commandes de ton vaisseau.' : 'En attente du jeu…'}</p><//>`;
  }
  return html`
    <${Context} title=${ESSENTIAL[v.masterMode] ?? 'Vaisseau · L\u2019essentiel'} big>
      <${Line} label="Boucliers" tone=${level(v.shields?.level)}><${Percent} value=${v.shields?.level} /><//>
      <${Line} label="Coque" tone=${level(v.health)}><${Percent} value=${v.health} /><//>
      <${Line} label="Hydrogène" tone=${level(v.hydrogenFuel)}><${Percent} value=${v.hydrogenFuel} /><//>
      <${Line} label="Quantum" tone=${level(v.quantumFuel)}><${Percent} value=${v.quantumFuel} /><//>
      ${power && html`
        <section class="nrj">
          <button class="nrj-top" onClick=${onPower}><h2 class="context-title">Énergie</h2><b class=${power.synced ? '' : 'warn'}>${power.synced ? 'Régler ›' : 'À synchroniser ›'}</b></button>
          ${POWER_SYSTEMS.map(([id, label], i) => html`
            <div key=${id} class="nrj-row"><span>${label}</span><${Segments} level=${power.levels[i]} max=${power.max[i]} color=${SYSTEM_COLORS[i]} /></div>`)}
          <${PresetButtons} connection=${connection} power=${power} nav=${nav} />
        </section>`}
    <//>`;
}

/** A percentage that counts to its new value. */
function Percent({ value }) {
  const shown = useTween(value == null ? null : Math.round(Math.min(1, Math.max(0, value)) * 100), 600);
  return shown == null ? '—' : `${Math.round(shown)} %`;
}

const VTOL_LABELS = { deploying: 'VTOL · Déploiement…', deployed: 'VTOL actif', retracting: 'VTOL · Rétraction…', retracted: 'VTOL inactif' };

/** Tiles of the Vol page: power, then the ship's controls. One action per tap. */
function ShipDeck({ vehicle: v, actions, layout, nav, onViewReset }) {
  const power = v?.power;
  const master = power ? power.powerplants : null;
  const masterAction = master == null ? null : A.masterAction(!master, actions);
  const open = v?.doors?.open ?? null;
  const locked = v?.doors?.locked ?? null;
  const gearOut = v ? v.gear === 'deployed' || v.gear === 'deploying' : null;
  const lights = v ? v.lightsOn : null;
  const vtol = A.vtolControl(actions);
  // The game sends no VTOL state for ships that have none.
  const hasVtol = !!v && v.vtol !== 'unknown';
  const vtolOn = hasVtol ? v.vtol === 'deployed' || v.vtol === 'deploying' : null;
  const two = (control, current) => () => connection.trigger(A.resolve(control, !current, actions));
  const modes = { scm: 'navigation', navigation: 'scm' };
  const modeTarget = A.MASTER_MODES[modes[v?.masterMode]] ?? null;
  const groups = Object.fromEntries(A.POWER_GROUPS.slice(1).map((g) => {
    // With the main power off, every other system is off too, whatever its own switch.
    const on = power ? g.isOn(power) && power.powerplants : null;
    return [g.id, html`<${Tile} key=${g.id} label="Énergie" value=${g.label} on=${!!on} enabled=${on != null && A.canUse(g, actions)}
                     onPress=${() => connection.trigger(A.resolve(g, !on, actions))} />`];
  }));
  const tiles = {
    ...shortcutTiles(connection, nav),
    master: html`<${Tile} key="master" label="Alimentation" value=${master ? 'Tout éteindre' : 'Allumer'} 
      care=${!!master} primary=${master === false && !!masterAction} enabled=${!!masterAction} onPress=${() => connection.trigger(masterAction)} />`,
    ...groups,
    mode: html`<${Tile} key="mode" label="Mode" value=${v?.masterMode === 'scm' ? 'Passer en NAV' : 'Passer en SCM'}
      enabled=${!!modeTarget && actions.has(modeTarget)} onPress=${() => connection.trigger(modeTarget)} />`,
    view: html`<${Tile} key="view" label="Vue" value="Réinitialiser" enabled=${!!onViewReset} onPress=${onViewReset} />`,
    doors: html`<${Tile} key="doors" label=${open ? 'Portes ouvertes' : 'Portes fermées'} value=${open ? 'Fermer' : 'Ouvrir'} on=${!!open}
      enabled=${!!v?.doors && A.canUse(A.DOORS, actions)} onPress=${two(A.DOORS, open)} />`,
    locks: html`<${Tile} key="locks" label=${locked ? 'Verrouillées' : 'Déverrouillées'} value=${locked ? 'Déverrouiller' : 'Verrouiller'} on=${!!locked}
      enabled=${!!v?.doors && A.canUse(A.DOOR_LOCKS, actions)} onPress=${two(A.DOOR_LOCKS, locked)} />`,
    gear: html`<${Tile} key="gear" label=${gearOut ? 'Train sorti' : 'Train rentré'} value=${gearOut ? 'Rentrer le train' : 'Sortir le train'} on=${!!gearOut}
      enabled=${!!v && !v.fromSeat && A.canUse(A.GEAR, actions)} onPress=${two(A.GEAR, gearOut)} />`,
    hangar: html`<${Tile} key="hangar" label="Tour de contrôle" value=${"Demander l'accès"} title="Demander à atterrir ou à décoller" enabled=${!!nav && nav.driver !== 'unavailable'}
      onPress=${() => connection.request('hangarCall', {}, 'Demande envoyée à la tour')} />`,
    vtol: html`<${Tile} key="vtol" label=${v ? VTOL_LABELS[v.vtol] ?? 'VTOL' : 'VTOL'}
      value=${v && !hasVtol ? 'Non équipé' : vtolOn ? 'Désactiver' : 'Activer'} on=${!!vtolOn}
      enabled=${hasVtol && A.canUse(vtol, actions)} onPress=${two(vtol, vtolOn)} />`,
    // Their state unknown, only the game's switch goes both ways.
    lights: v?.fromSeat ? html`<${Tile} key="lights" label="Lumières" value="Allumer ou éteindre"
      enabled=${actions.has(A.LIGHTS.toggle)} onPress=${() => connection.trigger(A.LIGHTS.toggle)} />` : html`<${Tile} key="lights" label=${lights ? 'Lumières allumées' : 'Lumières éteintes'} value=${lights ? 'Éteindre' : 'Allumer'} on=${!!lights}
      enabled=${!!v && A.canUse(A.LIGHTS, actions)} onPress=${two(A.LIGHTS, lights)} />`,
  };
  return html`<${ArrangedDeck} deck="ship" layout=${layout} tiles=${tiles} nav=${nav} connection=${connection} />`;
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
      <p>Saisis le code affiché par StarOS sur ton PC.</p>
      <input inputmode="numeric" autocomplete="one-time-code" maxlength="12" value=${code}
             onInput=${(e) => setCode(e.target.value)} placeholder="123456" autofocus />
      <button type="submit" disabled=${!code.trim()}>Se connecter</button>
      <${Legal} />
    </form>`;
}

// MARK: - Top bar, toast

function linkLabel(state) {
  if (state.link === 'connecting') return ['Connexion au PC…', 'yellow'];
  if (state.link === 'closed') return ['PC injoignable', 'red'];
  switch (state.status?.state) {
    case 'connected': return ['En direct', 'green'];
    case 'demo': return ['Démo', 'purple'];
    case 'wrongPassphrase': return ['Connexion refusée', 'red'];
    case 'disconnected': return ['Jeu non connecté', 'orange'];
    default: return ['Connexion au jeu…', 'yellow'];
  }
}

/** `first`: at the first opening, nothing but the connection. */
function TopBar({ state, connection, first = false, onActivity, onLink, onServer }) {
  const vehicle = state.snapshot?.vehicle;
  const location = state.snapshot?.pilot?.location ?? [];
  const subtitle = location.length ? location.join(' › ') : vehicle?.manufacturer ?? state.snapshot?.seatName ?? '';
  const [label, color] = linkLabel(state);
  return html`
    <header>
      <div class="title">
        <h1>${first ? 'StarOS' : vehicle?.name ?? (state.snapshot?.pilot ? state.snapshot.pilot.playerName || 'Personnage' : 'StarOS')}</h1>
        <p>${first ? 'Première ouverture' : subtitle}</p>
      </div>
      <div class="header-right">
        <${UpdateButton} app=${state.app} />
        ${!first && html`<${ActivityTimer} state=${state} onOpen=${onActivity} />`}
        ${!first && html`<${ServerChip} server=${state.server} onOpen=${onServer} />`}
        ${state.status?.state === 'demo' && html`<${DemoSwitch} state=${state} connection=${connection} />`}
        <${MicButton} connection=${connection} voice=${state.voice} />
        ${color === 'green' || color === 'purple' ? html`<span class="status ${color}"><i></i>${label}</span>`
          : html`<button class="status ${color}" title="Voir où en est la connexion" onClick=${onLink}><i></i>${label}</button>`}
      </div>
    </header>`;
}

/** Demo only: aboard the ship, or the character on foot. The game itself decides otherwise. */
function DemoSwitch({ state, connection }) {
  if (!state.snapshot) return null;
  const onFoot = !state.snapshot.vehicle;
  const pick = (foot) => foot !== onFoot && connection.trigger(foot ? 'demo_on_foot' : 'demo_aboard');
  return html`
    <div class="demo-switch" role="group" aria-label="Voir en démo">
      ${[[false, 'Vaisseau', 'ship'], [true, 'Personnage', 'person']].map(([foot, label, icon]) => html`
        <button key=${icon} class=${foot === onFoot ? 'on' : ''} aria-pressed=${foot === onFoot} aria-label=${label} onClick=${() => pick(foot)}><${Icon} name=${icon} /><span>${label}</span></button>`)}
    </div>`;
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

function Toast({ feedback }) {
  return feedback && html`<div key=${feedback.id} class="toast ${feedback.isError ? 'error' : ''}">${feedback.text}</div>`;
}

// MARK: - 3D viewport and overlays

function Viewport({ state, vehicle, combat }) {
  const container = useRef(null);
  const model = useShipModel(container, vehicle, state.snapshot, combat);
  const generic = vehicle && model.state !== 'ready' && !/asgard/i.test(`${vehicle.name} ${vehicle.className}`);
  return html`
    <section class="viewport ship-view">
      <div class="canvas" ref=${container}></div>
      ${!vehicle && html`<div class="empty"><${Icon} name="ship" className="big" /><br />${state.snapshot ? 'Installe-toi aux commandes de ton vaisseau' : 'En attente du jeu…'}</div>`}
      ${generic && html`<div class="generic">Modèle 3D générique (Asgard) : ${vehicle.name}</div>`}
      ${model.state === 'loading' && html`<div class="generic">Chargement du modèle 3D ${model.file}…</div>`}
      ${model.state === 'error' && html`<div class="generic warning">Impossible de charger ${model.file} : forme stylisée affichée.</div>`}
      ${vehicle && html`<${FlightHero} vehicle=${vehicle} />`}
      ${vehicle && html`<${FuelAlerts} vehicle=${vehicle} />`}
    </section>`;
}

const MODE_TAG = { scm: 'SCM · Combat', navigation: 'NAV · Navigation' };

/** Number and unit of a formatted value: "1 234 m/s" → ["1 234", "m/s"]. */
function split(text) {
  const at = text.lastIndexOf(' ');
  return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at + 1)];
}

/** Top left of the 3D view: the mode, the speed in large, then heading, altitude and G. */
function FlightHero({ vehicle: v }) {
  const i = v.instruments;
  const [value, unit] = split(F.speed(useTween(Math.abs(i.speed ?? 0), 500)));
  if (v.fromSeat) {
    return html`
      <div class="hero-hud">
        <div class="tone-tag rv"><i></i>Aux commandes</div>
        <p class="hero-note rv">Le jeu n'envoie ni la vitesse ni l'état de ce véhicule.</p>
      </div>`;
  }
  const q = v.quantum;
  return html`
    <div class="hero-hud">
      <div class="tone-tag rv"><i></i>${MODE_TAG[v.masterMode] ?? 'Mode inconnu'}</div>
      <div class="hero rv"><b>${value}</b><small>${unit}</small></div>
      <div class="hero-sub rv">
        <div><span>Cap</span><b>${F.heading(i.heading)}</b></div>
        ${i.altitude != null && html`
          <div><span>Altitude</span><b>${F.distance(i.altitude)}</b></div>
          <div><span>Vertical</span><b>${F.verticalSpeed(i.verticalSpeed)}</b></div>`}
        ${i.gForce != null && html`<div class=${i.gForce > 5 ? 'warn' : ''}><span>Force G</span><b>${F.gForce(i.gForce)}</b></div>`}
      </div>
      ${(i.boostEngaged || i.boostCritical) && html`<div class="hero-flag ${i.boostCritical ? 'red' : ''}">${i.boostCritical ? 'Boost critique' : 'Boost'}</div>`}
      ${q && ['aligning', 'traveling'].includes(q.state) && html`<${QuantumBanner} quantum=${q} />`}
    </div>`;
}

const FUEL_LOW = 0.25, FUEL_CRITICAL = 0.1;
const fuelSeen = {}; // the alerts closed: ship and fuel → the level of alert closed (1 low, 2 critical)

/** Pop-ups of the Vol page when a tank runs low. A tap closes one until it gets critical, or until the next time. */
function FuelAlerts({ vehicle: v }) {
  const [, redraw] = useState(0);
  // Without instruments the bridge gives 0 hydrogen and no quantum fuel: that isn't an empty tank.
  const hydrogen = v.hydrogenFuel === 0 && v.quantumFuel == null ? null : v.hydrogenFuel;
  const low = [['Quantum', v.quantumFuel], ['Hydrogène', hydrogen]].filter(([name, value]) => {
    const key = `${v.name}|${name}`;
    if (value == null) return false;
    if (value > FUEL_LOW + 0.02) delete fuelSeen[key]; // refuelled
    return value <= FUEL_LOW && (fuelSeen[key] ?? 0) < (value <= FUEL_CRITICAL ? 2 : 1);
  });
  const close = (name, value) => { fuelSeen[`${v.name}|${name}`] = value <= FUEL_CRITICAL ? 2 : 1; redraw((n) => n + 1); };
  if (!low.length) return null;
  return html`
    <div class="fuel-pops" role="alert">
      ${low.map(([name, value]) => html`
        <button key=${name} class="fuel-pop ${value <= FUEL_CRITICAL ? 'critical' : ''}" aria-label=${`${name} bas, fermer l'alerte`} onClick=${() => close(name, value)}>
          <${Icon} name="warning" />
          <span><b>${name} ${value <= FUEL_CRITICAL ? 'critique' : 'bas'} : ${F.percent(value)}</b><small>Pense à faire le plein</small></span>
          <i>✕</i>
        </button>`)}
    </div>`;
}

function QuantumBanner({ quantum: q }) {
  return html`
    <div class="quantum">
      <div><b>${q.state === 'traveling' ? 'SAUT QUANTIQUE' : 'ALIGNEMENT QUANTIQUE'}</b>${q.destination && ` → ${q.destination}`}</div>
      ${q.state === 'traveling'
        ? html`<div class="eta">${q.etaSeconds != null && html`<b>${F.duration(q.etaSeconds)}</b>`} ${q.remainingDistance != null && F.distance(q.remainingDistance)}</div>`
        : html`<progress value=${q.calibration} max="1"></progress>`}
    </div>`;
}


// MARK: - Building blocks

/** SCM / NAV selector in the tab bar: each tap asks the game for the other mode (one action). */
function ModeSwitch({ vehicle: v, actions }) {
  const current = v?.masterMode === 'scm' ? 'scm' : v?.masterMode === 'navigation' ? 'nav' : null;
  const target = current == null ? null : A.MASTER_MODES[current === 'scm' ? 'navigation' : 'scm'];
  const busy = current != null && v?.masterModeSpooled === false;
  return html`
    <button class="modesw ${current ?? 'unknown'} ${busy ? 'busy' : ''}" role="switch" aria-checked=${current === 'nav'}
            aria-label=${current === 'scm' ? 'Passer en NAV' : 'Passer en SCM'} disabled=${!target || !actions.has(target)}
            onClick=${() => connection.trigger(target)}>
      <i class="modesw-knob"></i><span>SCM</span><span>NAV</span>
    </button>`;
}

render(html`<${App} />`, document.getElementById('app'));
window.starosStarted?.();
