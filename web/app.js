// StarOS web app: the ship in 3D, its state, and controls, over the bridge's WebSocket.
// Unofficial and independent: not affiliated with, endorsed or supported by Cloud Imperium Games.

// First: the dictionary of the language is loaded before anything is drawn.
import './i18n.js';
import { h, render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import htm from 'htm';

import * as F from './format.js';
import * as A from './actions.js';
import { Connection, saveAccessCode } from './connection.js';
import { ShipScene } from './scene.js';
import { modelFor } from './models.js';
import { Icon } from './icons.js';
import { CharacterViewport, CharacterContext, CharacterDeck } from './character.js';
import { Portal, viewReset } from './nav.js';
import { Discovery } from './discover.js';
import { Onward } from './onward.js';
import { StarMapView } from './mapview.js';
import { useCatalog } from './explorer.js';
import { autoNav, useTripTracking } from './trip.js';
import { HathorGuide } from './hathor-wiki.js';
import { HathorView, HathorPanel, HathorAlert, useHathorAlert, useHathorPreload } from './hathor.js';
import { ActivityMenu, ActivityPage, ActivityTimer } from './activities.js';
import { PowerView, PowerContext, PowerDeck, PowerShipSetup } from './power.js';
import { News, useNews } from './news.js';
import { GroupNews, Welcome, pending, useWelcome } from './online.js';
import { SettingsPage, openSection } from './settings.js';
import { SquadPage, SquadReminder } from './squad.js';
import { HangarPage, ShipQuestion, useNewShip } from './hangar.js';
import { sweep, wave, centerOf, useTween, installTapFx } from './fx.js';
import { shortcutTiles } from './shortcuts.js';
import { Tile, ArrangedDeck, Context, Line, Segments } from './tiles.js';
import { MicButton } from './voice.js';
import { MiningView, MiningPage } from './mining.js';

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
  const state = useConnection();
  const [page, setPage] = useState(() => {
    const saved = localStorage.getItem(PAGE_KEY);
    return PAGES.some(([id]) => id === saved) ? saved : 'ship';
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hangarOpen, setHangarOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [picking, setPicking] = useState(false); // the ship to show the group
  const [welcome, endWelcome] = useWelcome(state.online);
  const [news, endNews] = useNews();
  const [newShip, askLater] = useNewShip(state.fleet);
  const choose = (id) => {
    setPage(id);
    try { localStorage.setItem(PAGE_KEY, id); } catch { /* private browsing */ }
  };
  // The activity on screen: 'hathor', 'exec' (activities.js), or null; and the part of 'exec' to open, as { id }.
  const [activity, setActivity] = useState(() => (localStorage.getItem(HATHOR_KEY) === '1' ? 'hathor' : null));
  const [part, setPart] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const hathorOpen = activity === 'hathor';
  const [guideOpen, setGuideOpen] = useState(false);
  const showActivity = (next) => {
    setMenuOpen(false);
    setGuideOpen(false);
    setActivity(next);
    try { localStorage.setItem(HATHOR_KEY, next === 'hathor' ? '1' : '0'); } catch { /* private browsing */ }
  };
  // The group, an activity, the hangar and the settings: opening one closes the others.
  const closeAll = () => { setSettingsOpen(false); setHangarOpen(false); setGroupOpen(false); setPicking(false); showActivity(null); };
  const openActivity = (id, at) => { closeAll(); setPart(at ? { id: at } : null); showActivity(id); };
  const closeActivity = () => showActivity(null);
  const openMenu = () => setMenuOpen(true);
  const toggleHangar = () => { closeAll(); setHangarOpen(!hangarOpen); };
  const toggleSettings = () => { closeAll(); setSettingsOpen(!settingsOpen); };
  const toggleGroup = () => { closeAll(); setGroupOpen(!groupOpen); };
  const groupSettings = () => { closeAll(); openSection('group'); setSettingsOpen(true); };
  // The squadron, or the way to a group.
  const openGroup = () => { if (!state.online?.group) return groupSettings(); closeAll(); setGroupOpen(true); };
  const pickShip = () => { closeAll(); setGroupOpen(true); setPicking(true); };
  const wide = settingsOpen || hangarOpen || groupOpen || (activity && !hathorOpen); // they take the whole width
  const [alert, closeAlert] = useHathorAlert(state.hathor);
  // Opens the Mining page when the player takes the mining or scanning seat (only on the change, so
  // the player can still leave it).
  const seat = state.snapshot?.operatorMode ?? null;
  const lastSeat = useRef(seat);
  useEffect(() => {
    const was = lastSeat.current;
    lastSeat.current = seat;
    const mining = (s) => s === 'mining' || s === 'scanning';
    if (mining(seat) && !mining(was) && state.mining?.mode !== 'off') { setSettingsOpen(false); setHangarOpen(false); showHathor(false); choose('mining'); }
  }, [seat]);
  useHathorPreload(state.hathor);
  const vehicle = state.snapshot?.vehicle ?? null;
  // The game sends the vehicle only while the player sits at its controls: out of it, show the character.
  const onFoot = !vehicle && !!state.snapshot?.pilot;
  if (onFoot) boarded = null;
  // Tabs close all of them: the tab bar stays the way to every page.
  const openPage = (id) => { closeAll(); choose(id); };
  // A jump starts: the map follows it (trip.js); this device may also open the Nav page by itself.
  useTripTracking(state, useCatalog(state.catalog), () => { if (autoNav.get() && !wide) openPage('nav'); });
  // On foot the pages are the character and the Star Map.
  const person = onFoot && page !== 'nav';
  const tone = hathorOpen ? 'hx' : onFoot ? 'foot' : vehicle?.masterMode === 'scm' ? 'scm' : 'nav';
  useTone(tone);
  const screen = activity ?? (settingsOpen ? 'settings' : hangarOpen ? 'hangar' : groupOpen ? 'group' : person ? 'foot' : page);
  useSweep(screen);
  if (state.link === 'needCode') return html`<${CodeScreen} />`;
  const actions = state.actions;
  const reset = viewReset(connection, state.nav, actions);
  const trigger = (action) => connection.trigger(action);
  // Left: the big view of the screen. Below it, the screen's action tiles.
  const left = settingsOpen ? html`<${SettingsPage} key="settings" connection=${connection} state=${state} onClose=${toggleSettings} />`
    : hangarOpen ? html`<${HangarPage} key="hangar" connection=${connection} state=${state} onClose=${toggleHangar} onMap=${() => openPage('nav')} />`
    : groupOpen ? html`<${SquadPage} key="group" connection=${connection} state=${state} picking=${picking} onPick=${setPicking} onSettings=${groupSettings} />`
    : activity && !hathorOpen ? html`<${ActivityPage} key="exec" part=${part} connection=${connection} state=${state} onMenu=${openMenu} onGroup=${openGroup} onClose=${closeActivity} />`
    : hathorOpen && guideOpen ? html`<${HathorGuide} key="guide" onClose=${() => setGuideOpen(false)} />`
    : hathorOpen ? html`<${HathorView} key="hathor" hathor=${state.hathor} />`
    : person ? html`<${CharacterViewport} key="foot" state=${state} />`
    : page === 'nav' ? html`<${StarMapView} key="nav" state=${state} connection=${connection} />`
    : page === 'power' ? html`<${PowerView} key="power" connection=${connection} power=${state.power} nav=${state.nav} vehicle=${vehicle} />`
    : page === 'mining' ? html`<${MiningView} key="mining" state=${state} connection=${connection} />`
    : html`<${Viewport} key="ship" state=${state} vehicle=${vehicle} />`;
  const deck = hathorOpen || wide ? null
    : person ? html`<${CharacterDeck} key="foot" state=${state} connection=${connection} onTrigger=${trigger} onViewReset=${reset} />`
    : page === 'power' ? html`<${PowerDeck} key="power" connection=${connection} power=${state.power} nav=${state.nav} layout=${state.layout} />`
    : page === 'ship' ? html`<${ShipDeck} key="ship" vehicle=${vehicle} actions=${actions} layout=${state.layout} nav=${state.nav} onViewReset=${reset} />`
    : null;
  // Right: the context column. Each gets its own key, so it opens scrolled to the top.
  const right = wide ? null
    : hathorOpen ? html`
      <${Context} key="hathor">
        <${HathorPanel} hathor=${state.hathor} online=${state.online} onGroup=${openGroup} connection=${connection} guide=${guideOpen} onGuide=${() => setGuideOpen(!guideOpen)} onMenu=${openMenu} onClose=${closeActivity} />
      <//>`
    : person ? html`<${CharacterContext} key="foot" state=${state} onTrigger=${trigger} />`
    : page === 'power' ? html`<${PowerContext} key="power" connection=${connection} power=${state.power} nav=${state.nav} />`
    : page === 'nav' ? null // the map takes the whole width
    : page === 'mining' ? html`
      <${Context} key="mining">
        <${MiningPage} connection=${connection} mining=${state.mining} />
      <//>`
    : html`<${ShipContext} key="ship" state=${state} vehicle=${vehicle} onPower=${() => choose('power')} />`;
  return html`
    <div class="app">
      <${TopBar} state=${state} connection=${connection} onActivity=${openActivity} />
      <${Banner} state=${state} />
      ${state.link === 'open' && actions.size === 0 && state.status?.state === 'connected' && html`
        <p class="banner">Aucune action disponible : active « Game Telemetry Actions » dans le jeu pour utiliser les boutons.</p>`}
      <main class=${hathorOpen ? 'floating' : ''}>${left}${right}</main>
      ${deck}
      <${TabBar} state=${state} screen=${screen} onPage=${openPage} vehicle=${vehicle} actions=${actions} onFoot=${onFoot}
                 activity=${activity} onGroup=${toggleGroup} onActivities=${openMenu} onHangar=${toggleHangar} onSettings=${toggleSettings} />
      ${menuOpen && html`<${ActivityMenu} state=${state} current=${activity} onChoose=${openActivity} onGroup=${openGroup} onClose=${() => setMenuOpen(false)} />`}
      <${HathorAlert} alert=${alert} onClose=${closeAlert} />
      ${!welcome && !news.length && html`<div class="asks">
        ${newShip && html`<${ShipQuestion} key=${newShip.id} ship=${newShip} connection=${connection} onLater=${askLater} />`}
        <${GroupNews} state=${state} connection=${connection} />
        <${SquadReminder} state=${state} wait=${!!newShip || picking || !!activity || settingsOpen} open=${groupOpen} onPick=${pickShip} />
        <${Onward} state=${state} connection=${connection} />
        <${Discovery} state=${state} connection=${connection} />
      </div>`}
      <${PowerShipSetup} power=${state.power} connection=${connection} wait=${!!newShip || welcome || !!news.length} />
      ${!welcome && news.length > 0 && html`<${News} entries=${news} version=${state.app?.version} onClose=${endNews} />`}
      ${welcome && html`<${Welcome} online=${state.online} connection=${connection} onClose=${endWelcome} onGroup=${groupSettings} />`}
      <${Toast} feedback=${state.feedback} />
    </div>`;
}

const PAGE_KEY = 'staros.page';
const HATHOR_KEY = 'staros.hathorOpen';
const PAGES = [['ship', 'Vol', 'ship'], ['power', 'Énergie', 'power'], ['nav', 'Nav', 'nav'], ['mining', 'Minage', 'mining']];
const FOOT_PAGES = [['foot', 'Personnage'], ['nav', 'Nav']];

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

/** Bottom bar: the pages, then the group, the activities, the hangar, the anti-AFK and the settings, with a sliding marker; the SCM / NAV selector. */
function TabBar({ state, screen, onPage, vehicle, actions, onFoot, activity, onGroup, onActivities, onHangar, onSettings }) {
  const pages = onFoot ? FOOT_PAGES : PAGES, asks = pending(state.online);
  const tabs = useRef(null);
  // The marker takes the place and the width of the open tab: labels change (timers), so it is measured.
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
        ${pages.map(([id, label]) => html`
          <button key=${id} aria-current=${screen === id ? 'page' : undefined} class=${screen === id ? 'on' : ''} onClick=${() => onPage(id === 'foot' ? 'ship' : id)}>
            <span>${label}</span>
          </button>`)}
        <i class="tab-split"></i>
        <button class=${screen === 'group' ? 'on' : ''} aria-pressed=${screen === 'group'} onClick=${onGroup}><span>Groupe</span>${asks > 0 && html`<em aria-label="en attente">${asks}</em>`}</button>
        <button class=${activity ? 'on' : ''} aria-haspopup="dialog" onClick=${onActivities}><span>Activités</span></button>
        <button class=${screen === 'hangar' ? 'on' : ''} aria-pressed=${screen === 'hangar'} onClick=${onHangar}><span>Hangar</span></button>
        <${AfkTab} afk=${state.nav?.afk} mapKey=${state.nav?.settings?.openKey ?? 'F2'} />
        <button class=${screen === 'settings' ? 'on' : ''} aria-pressed=${screen === 'settings'} onClick=${onSettings}><span>Réglages</span></button>
        <span class="tab-marker"></span>
      </nav>
      ${vehicle && html`<${ModeSwitch} vehicle=${vehicle} actions=${actions} />`}
    </footer>`;
}

const ESSENTIAL = { scm: 'En combat · L\u2019essentiel', navigation: 'En voyage · L\u2019essentiel' };
const SYSTEM_COLORS = ['var(--weapons)', 'var(--cyan)', 'var(--green)'];
const SYSTEM_NAMES = ['armes', 'moteurs', 'boucliers'];

/** Tone of a 0–1 gauge: green when full, orange then red as it drops. */
const level = (v) => (v == null ? '' : v >= 0.6 ? 'ok' : v >= 0.3 ? 'warn' : 'bad');

/** Right column of the Vol page: the few numbers that matter, the energy split (tap for the Énergie tab). */
function ShipContext({ state, vehicle: v, onPower }) {
  const power = state.power;
  if (!v) {
    return html`<${Context} title="Vaisseau"><p class="muted">${state.snapshot ? 'Installe-toi aux commandes de ton vaisseau.' : 'En attente du jeu…'}</p><//>`;
  }
  return html`
    <${Context} title=${ESSENTIAL[v.masterMode] ?? 'Vaisseau · L\u2019essentiel'}>
      <${Line} label="Boucliers" tone=${level(v.shields?.level)}><${Percent} value=${v.shields?.level} /><//>
      <${Line} label="Coque" tone=${level(v.health)}><${Percent} value=${v.health} /><//>
      ${power && SYSTEM_NAMES.map((name, i) => html`
        <${Line} label=${`Énergie ${name}`} onPress=${onPower}>
          <${Segments} level=${power.levels[i]} max=${power.max[i]} color=${SYSTEM_COLORS[i]} />
        <//>`)}
      ${power && !power.synced && html`<${Line} label="Répartition" tone="warn" onPress=${onPower}>À synchroniser ›<//>`}
      <${Line} label="Hydrogène" tone=${level(v.hydrogenFuel)}><${Percent} value=${v.hydrogenFuel} /><//>
      <${Line} label="Quantum" tone=${level(v.quantumFuel)}><${Percent} value=${v.quantumFuel} /><//>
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
    master: html`<${Tile} key="master" label="Alimentation" value=${master ? 'Tout éteindre' : 'Allumer'} on=${!!master}
      primary=${master === false && !!masterAction} enabled=${!!masterAction} onPress=${() => connection.trigger(masterAction)} />`,
    ...groups,
    mode: html`<${Tile} key="mode" label="Mode" value=${v?.masterMode === 'scm' ? 'Passer en NAV' : 'Passer en SCM'}
      enabled=${!!modeTarget && actions.has(modeTarget)} onPress=${() => connection.trigger(modeTarget)} />`,
    view: html`<${Tile} key="view" label="Vue" value="Réinitialiser" enabled=${!!onViewReset} onPress=${onViewReset} />`,
    doors: html`<${Tile} key="doors" label=${open ? 'Portes ouvertes' : 'Portes fermées'} value=${open ? 'Fermer' : 'Ouvrir'} on=${!!open}
      enabled=${!!v?.doors && A.canUse(A.DOORS, actions)} onPress=${two(A.DOORS, open)} />`,
    locks: html`<${Tile} key="locks" label=${locked ? 'Verrouillées' : 'Déverrouillées'} value=${locked ? 'Déverrouiller' : 'Verrouiller'} on=${!!locked}
      enabled=${!!v?.doors && A.canUse(A.DOOR_LOCKS, actions)} onPress=${two(A.DOOR_LOCKS, locked)} />`,
    gear: html`<${Tile} key="gear" label=${gearOut ? 'Train sorti' : 'Train rentré'} value=${gearOut ? 'Rentrer le train' : 'Sortir le train'} on=${!!gearOut}
      enabled=${!!v && A.canUse(A.GEAR, actions)} onPress=${two(A.GEAR, gearOut)} />`,
    hangar: html`<${Tile} key="hangar" label="Hangar" value="Appeler" title="Demander à atterrir ou à décoller" enabled=${!!nav && nav.driver !== 'unavailable'}
      onPress=${() => connection.request('hangarCall', {}, 'Demande envoyée à la tour')} />`,
    vtol: html`<${Tile} key="vtol" label=${v ? VTOL_LABELS[v.vtol] ?? 'VTOL' : 'VTOL'}
      value=${v && !hasVtol ? 'Non équipé' : vtolOn ? 'Désactiver' : 'Activer'} on=${!!vtolOn}
      enabled=${hasVtol && A.canUse(vtol, actions)} onPress=${two(vtol, vtolOn)} />`,
    lights: html`<${Tile} key="lights" label=${lights ? 'Lumières allumées' : 'Lumières éteintes'} value=${lights ? 'Éteindre' : 'Allumer'} on=${!!lights}
      enabled=${!!v && A.canUse(A.LIGHTS, actions)} onPress=${two(A.LIGHTS, lights)} />`,
  };
  return html`<${ArrangedDeck} deck="ship" layout=${layout} tiles=${tiles} shortcuts=${nav?.shortcuts} connection=${connection} />`;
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

function TopBar({ state, connection, onActivity }) {
  const vehicle = state.snapshot?.vehicle;
  const location = state.snapshot?.pilot?.location ?? [];
  const subtitle = location.length ? location.join(' › ') : vehicle?.manufacturer ?? state.snapshot?.seatName ?? 'En attente de la télémétrie';
  const [label, color] = linkLabel(state);
  return html`
    <header>
      <div class="title">
        <h1>${vehicle?.name ?? (state.snapshot?.pilot ? state.snapshot.pilot.playerName || 'Personnage' : 'Aucun vaisseau')}</h1>
        <p>${subtitle}</p>
      </div>
      <div class="header-right">
        <${UpdateButton} app=${state.app} />
        <${ActivityTimer} state=${state} onOpen=${onActivity} />
        ${state.status?.state === 'demo' && html`<${DemoSwitch} state=${state} connection=${connection} />`}
        <${MicButton} connection=${connection} voice=${state.voice} />
        <span class="status ${color}"><i></i>${label}</span>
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

const AFK_DURATIONS = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']];

/** The anti-AFK in the bottom bar: a tap opens its menu (start, time left, stop). */
function AfkTab({ afk, mapKey }) {
  const [left, setLeft] = useState(null); // where the open menu stands, null when closed
  const [, tick] = useState(0);
  const active = !!afk?.until;
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => tick((n) => n + 1), 15000);
    return () => clearInterval(timer);
  }, [active]);
  if (!afk) return null;
  const minutes = active ? Math.max(1, Math.ceil((afk.until - Date.now()) / 60000)) : 0;
  const close = () => setLeft(null);
  const toggle = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    setLeft(left == null ? Math.max(12, Math.min(box.left - 14, window.innerWidth - 332)) : null);
  };
  const start = (m, label) => { close(); connection.request('afkStart', { minutes: m }, `Anti-AFK : ${label}`); };
  const stop = () => { close(); connection.request('afkStop', {}, 'Anti-AFK arrêté'); };
  return html`
    <button class=${!active ? '' : afk.error ? 'orange' : 'green'} aria-expanded=${left != null} title=${afk.error ?? undefined} onClick=${toggle}>
      <span>${active ? `AFK · ${minutes} min` : 'Anti-AFK'}</span>
    </button>
    ${left != null && html`
      <${Portal}>
        <div class="afk-back" onClick=${close}></div>
        <div class="afk-menu" role="dialog" aria-label="Anti-AFK" style=${`left: ${left}px`}>
          <p>${!active ? `Ouvre et referme la mobiGlas (${mapKey}) toutes les 2 min pour ne pas être déconnecté. Star Citizen doit rester au premier plan sur le PC.`
            : afk.error ? `En pause : ${afk.error}` : `Actif encore ${minutes} min. Ouvre et referme la mobiGlas (${mapKey}) toutes les 2 min.`}</p>
          <div class="afk-choices">
            ${AFK_DURATIONS.map(([m, label]) => html`<button class="mode" onClick=${() => start(m, label)}>${label}</button>`)}
          </div>
          ${active && html`<button class="mode afk-stop" onClick=${stop}>Arrêter</button>`}
          <small>Automatisme hors des règles de CIG : à utiliser à tes risques.</small>
        </div>
      <//>`}`;
}

function Banner({ state }) {
  let message = null;
  if (state.link === 'closed') message = "Le relais ne répond pas. Vérifie qu'il tourne sur le PC et que l'iPad est sur le même réseau.";
  else if (state.status?.state === 'wrongPassphrase') message = 'Le jeu refuse la passphrase. Le relais la relit automatiquement dans les réglages du jeu ; sinon renseigne-la dans staros-bridge.toml.';
  else if (state.status?.state === 'disconnected') message = `Le relais attend le jeu (Game Telemetry activé ?). ${state.status.error ?? ''}`;
  return message && html`<div class="banner"><${Icon} name="warning" /> ${message}</div>`;
}

function Toast({ feedback }) {
  return feedback && html`<div key=${feedback.id} class="toast ${feedback.isError ? 'error' : ''}">${feedback.text}</div>`;
}

// MARK: - 3D viewport and overlays

/** The ship the camera already flew to: it does again after a walk, or in another ship. */
let boarded = null;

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
  const arrive = () => {
    if (!shipKey || boarded === shipKey) return;
    boarded = shipKey;
    scene.current.board();
  };
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const found = await modelFor(vehicle);
      if (cancelled) return;
      if (!found) {
        setModel({ state: 'none' });
        await scene.current.useModel(null);
        arrive();
        return;
      }
      setModel({ state: 'loading', file: found.file });
      try {
        await scene.current.useModel(found.url, found.options);
        if (!cancelled) { setModel({ state: 'ready', file: found.file }); arrive(); }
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
