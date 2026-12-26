// Settings page, over the whole screen: every setting of the app in one place, so the other pages only hold controls.
// Six sections (menu on the left); each opens on what matters most, and its rows open the rest. A field finds any
// setting by its name (settings-search.js).

import { GroupSettingsPage } from './online.js';
import { h } from './vendor/preact.js';
import { useEffect, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { directRoute, SPEEDS, POINTS, FavoritesSettings, SetupWizard } from './nav.js';
import { POWER_SYSTEMS, MODELS, ShipLayout, Stepper, savePower } from './power.js';
import { KeyField, keyLabel } from './keys.js';
import { ShortcutEditor, ShortcutList } from './shortcuts.js';
import { DECK_NAMES, SHORTCUT_DECKS, SIZES, arrange, arrangement, stored } from './tiles.js';
import { autoNav } from './trip.js';
import { combatAlerts, combatSound } from './combat.js';
import { ServerPage } from './server-health.js';
import { PlacesSettings } from './discover.js';
import { Card, Row, Switch } from './settings-parts.js';
import { BetterVoice, VoiceHome, VoiceMore, VoiceSay, VoiceTrigger } from './voice.js';
import { GameKeys, KeyOffers, useGameKeys } from './game-keys.js';
import { AfkButtons, afkLeft } from './afk.js';
import { ConnectSteps, stepOf } from './connect.js';
import { startDone } from './start.js';
import { showGear, useGear } from './character-gear.js';
import { LANGS, LOCALE, lang, setLang, tr } from './i18n.js';
import { NEWS, NewsList } from './news.js';
import { search } from './settings-search.js';

const html = htm.bind(h);

/** Sends the Star Map macro settings: the bridge takes them all at once. */
const saveNav = (connection, nav, patch) => {
  const s = nav.settings;
  return connection.request('navSettings',
    { openKey: s.openKey, routeKey: s.routeKey, closeAfter: s.closeAfter, slowness: s.slowness, ...patch },
    'Réglage enregistré');
};

/** How long the emergency heal waits between its steps (HealSpeed in nav.rs), and the whole time it takes. */
const HEAL_SPEEDS = [['fast', 'Rapide', 1.8], ['medium', 'Moyen', 3], ['slow', 'Lent', 4.8]];

const ready = (nav) => POINTS.every((id) => nav.calibrated[id]);
/** The route macro still has to be shown where to click. */
const toSetUp = (nav) => !!nav && nav.driver !== 'unavailable' && !ready(nav);

/** The sections: id, name, icon, how things stand (orange when something is missing). */
const SECTIONS = [
  ['screen', 'Écran', 'view', () => 'Tuiles, langue, personnage'],
  ['flight', 'Vol et énergie', 'ship', ({ power }) => { const n = Object.keys(power?.settings?.ships ?? {}).length; return n ? (n > 1 ? `${n} vaisseaux réglés` : '1 vaisseau réglé') : 'Aucun vaisseau réglé'; }],
  ['map', 'Carte et routes', 'nav', ({ nav }) => (!nav ? '' : nav.driver === 'unavailable' ? 'Indisponible ici' : ready(nav) ? 'Prête' : 'À configurer'), ({ nav }) => toSetUp(nav)],
  ['keys', 'Touches et voix', 'mic', ({ voice }) => (!voice ? 'Raccourcis pressés sur le PC' : voice.settings.enabled ? 'Voix activée' : 'Voix désactivée')],
  ['group', 'Groupe et amis', 'group', ({ online }) => online?.group?.name ?? online?.me?.name ?? 'Amis, profil et serveur'],
  ['help', 'Aide et à propos', 'search', ({ app }) => (app?.update ? `Version ${app.update} disponible` : 'Connexion, nouveautés, bug')],
];
const OFFLINE = ['screen', 'help', 'link', 'news']; // these make sense before the PC answers

let last = { section: 'screen', page: null }; // reopened where it was left
export const openSection = (section, page = null) => { last = { section, page }; };

/** The whole screen: the search and the sections on the left, the one chosen on the right. */
export function SettingsPage({ connection, state, onStart, onClose }) {
  const [at, setAt] = useState(last);
  const [query, setQuery] = useState('');
  const [wizard, setWizard] = useState(false);
  const [found, setFound] = useState(null); // the setting to point at, from the search
  const body = useRef(null);
  const { nav } = state;
  const { section, page } = at;
  const name = SECTIONS.find(([id]) => id === section)[1];
  const open = (to, sub = null) => { last = { section: to, page: sub }; setAt(last); setQuery(''); setFound(null); };
  const openPage = (id) => open(PAGES[id][0], id);
  const pick = (result) => { if (result.page) openPage(result.page); else open(result.section); setFound({ name: result.at ?? result.name }); };
  usePointer(body, found);
  const Body = page ? PAGES[page][2] : HOMES[section];
  const results = query.trim() ? search(query, state) : null;
  return html`
    <section class="settings">
      <div class="set-side">
        <label class="cat-search"><${Icon} name="search" />
          <input type="search" placeholder="Chercher un réglage" aria-label="Chercher un réglage" autocomplete="off" autocorrect="off" spellcheck="false" value=${query} onInput=${(e) => setQuery(e.target.value)} />
          ${query && html`<button class="clear" aria-label="Effacer" onClick=${() => setQuery('')}>✕</button>`}
        </label>
        <nav class="set-menu" aria-label="Rubriques des réglages">
          ${SECTIONS.map(([id, label, icon, about, missing]) => html`
            <button key=${id} class=${id === section && !results ? 'on' : ''} aria-current=${id === section ? 'page' : undefined} onClick=${() => open(id)}>
              <${Icon} name=${icon} /><span>${label}<small class=${missing?.(state) ? 'orange' : ''}>${about(state)}</small></span>
            </button>`)}
        </nav>
      </div>
      <div class="set-body" key=${results ? 'search' : page ?? section} ref=${body}>
        <header>
          ${page && !results && html`<button class="mode set-back" onClick=${() => open(section)}><b aria-hidden="true">‹</b> <span>${name}</span></button>`}
          <h1>${results ? 'Résultats' : page ? PAGES[page][1] : name}</h1>
          <button class="close" aria-label="Fermer les réglages" onClick=${onClose}>✕</button>
        </header>
        ${results ? html`<${Results} results=${results} onPick=${pick} />`
          : !nav && !OFFLINE.includes(page ?? section) ? html`<p class="muted">Connexion au PC…</p>`
          : html`
            ${!page && toSetUp(nav) && html`
              <div class="set-todo"><${Icon} name="nav" />
                <span>Il te reste une étape : tracer une route d'un appui<small>Deux positions à montrer à StarOS, environ une minute</small></span>
                <button class="mode on" disabled=${nav.running} onClick=${() => setWizard(true)}>Configurer</button>
              </div>`}
            <${Body} connection=${connection} state=${state} onOpen=${openPage} onWizard=${() => setWizard(true)} onStart=${onStart} />`}
      </div>
      ${wizard && nav && html`<${SetupWizard} nav=${nav} connection=${connection} onClose=${() => setWizard(false)} />`}
    </section>`;
}

function Results({ results, onPick }) {
  if (!results.length) return html`<p class="muted">Aucun réglage ne correspond. Essaie un autre mot, ou ouvre une rubrique.</p>`;
  const place = ({ section, page }) => `${SECTIONS.find(([id]) => id === section)[1]}${page ? ` › ${PAGES[page][1]}` : ''}`;
  return html`<section class="set-card"><div class="rows">
    ${results.map((x) => html`<${Row} key=${`${x.section}/${x.page}/${x.name}`} label=${x.name} hint=${place(x)} onPress=${() => onPick(x)} />`)}
  </div></section>`;
}

/** Brings the setting found into view and lights it for a moment. */
function usePointer(body, found) {
  useEffect(() => {
    if (!found) return undefined;
    let row = null;
    const wanted = tr(found.name);
    const timer = setTimeout(() => {
      const it = document.createTreeWalker(body.current, NodeFilter.SHOW_TEXT);
      for (let n = it.nextNode(); n && !row; n = it.nextNode()) {
        if (n.data.trim() === wanted && !n.parentNode.closest('header')) row = n.parentNode.closest('.row-item, .set-switch, .row.setting, .set-field, .keyrow, li, .set-card') ?? n.parentNode;
      }
      row ??= body.current.querySelector('.set-card'); // the page itself is what was looked for
      row?.scrollIntoView({ block: 'center' });
      row?.classList.add('found');
    }, 60);
    const off = setTimeout(() => row?.classList.remove('found'), 2600);
    return () => { clearTimeout(timer); clearTimeout(off); row?.classList.remove('found'); };
  }, [found]);
}

// ---- What each section opens on ----

function ScreenHome({ state, onOpen }) {
  return html`
    <div class="set-grid">
      <${Card} title="Tuiles">
        <div class="rows"><${Row} label="Tuiles du bas de l'écran" hint="Leur ordre, leur taille, celles à montrer" onPress=${() => onOpen('tiles')} /></div>
        <p class="muted small">Plus rapide : reste appuyé sur une tuile de la page Vol.</p>
      <//>
      <${LanguageCard} />
      <${CharacterCard} />
    </div>`;
}

function FlightHome({ connection, state: { power }, onOpen }) {
  if (!power?.settings) return html`<p class="muted">En attente du PC…</p>`;
  const ships = Object.entries(power.settings.ships ?? {});
  return html`
    <div class="set-grid">
      <${Card} wide title="Mes vaisseaux" note="Crans armes / moteurs / boucliers. Touche un vaisseau pour le modifier.">
        ${ships.length === 0
          ? html`<p class="muted small">Aucun pour l'instant : StarOS te le demande la première fois que tu pilotes un vaisseau.</p>`
          : ships.map(([id, ship]) => html`<${ShipRow} key=${id} id=${id} ship=${ship} connection=${connection} />`)}
      <//>
      <${Card} wide title="Énergie">
        <div class="rows">
          <${Row} label="Réglages fins" hint="Pause entre deux crans, niveau de départ, vaisseau non réglé" onPress=${() => onOpen('tuning')} />
          <${Row} label="Touches de l'énergie" hint="Celles que StarOS presse sur le PC" onPress=${() => onOpen('used')} />
        </div>
      <//>
      <${CombatCard} />
    </div>`;
}

function CombatCard() {
  const [on, setOn] = useState(combatAlerts.get), [sound, setSound] = useState(combatSound.get);
  return html`
    <${Card} wide title="Alertes de combat" note="Missile en approche, impact, collision proche : sur cet appareil, quelle que soit la page.">
      <${Switch} label="Afficher les alertes" on=${on} onChange=${(v) => { combatAlerts.set(v); setOn(v); }} />
      <${Switch} label="Son des alertes" hint="Touche l'écran une fois après l'ouverture de StarOS pour l'autoriser" on=${on && sound} disabled=${!on} onChange=${(v) => { combatSound.set(v); setSound(v); }} />
    <//>`;
}

function MapHome({ connection, state: { nav, catalog }, onOpen, onWizard }) {
  const [auto, setAuto] = useState(autoNav.get);
  const [direct, setDirect] = useState(directRoute.get);
  const usable = nav.driver !== 'unavailable', calibrated = ready(nav);
  const { added = [], linked = [], ignored = [] } = catalog?.places ?? {};
  return html`
    ${!usable && html`<p class="warning">La macro ne fonctionne que si StarOS tourne sur le PC Windows du jeu.</p>`}
    <div class="set-grid">
      <${Card} title="Tracer une route">
        <div class="rows">
          <${Row} label="Positions de la souris" hint="Où StarOS doit cliquer dans la Star Map du jeu" value=${calibrated ? '✓ Configurées' : 'À configurer'} tone=${calibrated ? 'green' : 'orange'}
                  onPress=${usable && !nav.running ? onWizard : undefined} />
          <${Switch} label="Tracer la route en touchant un favori" hint="Sur cet iPad seulement. Désactivé, un appui montre seulement le lieu." on=${direct}
                     onChange=${(v) => { directRoute.set(v); setDirect(v); }} />
          <${Row} label="Vitesse et autres réglages" hint="Annuler la route, fermer la Star Map" onPress=${() => onOpen('route')} />
        </div>
      <//>
      <${Card} title="Carte">
        <div class="rows">
          <${Switch} label="Ouvrir la carte au départ d'un quantum" hint="Sur cet iPad seulement" on=${auto}
                     onChange=${(v) => { autoNav.set(v); setAuto(v); }} />
          <${Row} label="Favoris" hint="Leur ordre, leur nom, leur taille" value=${nav.destinations.length} onPress=${() => onOpen('favorites')} />
          <${Row} label="Lieux découverts" hint="Ceux que tu as ajoutés à la carte" value=${added.length + linked.length + ignored.length} onPress=${() => onOpen('places')} />
        </div>
        <p class="muted small">Dans tous les cas, la carte suit le trajet : elle est à jour quand tu ouvres la page Carte.</p>
      <//>
    </div>`;
}

function KeysHome({ connection, state, onOpen }) {
  const { nav, voice } = state;
  const { game, offers } = useGameKeys(connection, state);
  const left = afkLeft(nav.afk);
  return html`
    <div class="set-grid">
      ${voice && html`<${VoiceHome} connection=${connection} voice=${voice} onOpen=${onOpen} />`}
      <div class="set-stack">
        <${Card} title="Clavier">
          <div class="rows">
            <${Row} label="Touches utilisées par StarOS" hint="Les mêmes que dans le jeu" value=${offers.length ? `${offers.length} à accorder` : game?.found ? '✓ À jour' : null} tone=${offers.length ? 'orange' : 'green'} onPress=${() => onOpen('used')} />
            <${Row} label="Mes raccourcis" hint="Une touche du jeu en tuile" value=${nav.shortcuts?.length ?? 0} onPress=${() => onOpen('shortcuts')} />
            <${Row} label="Aide-mémoire" hint="Retrouver une touche du jeu" onPress=${() => onOpen('gamekeys')} />
          </div>
        <//>
        ${nav.afk && html`
          <${Card} title="Rester connecté">
            <div class="rows"><${Row} label="Anti-AFK" hint="Se lance aussi depuis la page Activités" value=${!left ? 'Arrêté' : nav.afk.error ? 'En pause' : `encore ${left} min`} tone=${!left ? '' : nav.afk.error ? 'orange' : 'green'} onPress=${() => onOpen('afk')} /></div>
          <//>`}
      </div>
    </div>`;
}

const LINKED = { 1: ['PC injoignable', 'orange'], 2: ['En attente du jeu', 'orange'], 3: ['En attente du vaisseau', 'orange'], 4: ['✓ Tout est relié', 'green'] };

function HelpHome({ state, onOpen, onStart }) {
  const made = startDone(state).slice(1).filter(Boolean).length;
  const { app, status } = state;
  const [link, tone] = status?.state === 'demo' ? ['Démo', ''] : LINKED[stepOf(state)];
  return html`
    <div class="set-grid">
      <${Card} title="Aide">
        <div class="rows">
          <${Row} label="Connexion" hint="iPad, PC et jeu : où ça bloque" value=${link} tone=${tone} onPress=${() => onOpen('link')} />
          <${Row} label="État du serveur" hint="Serveur, connexion ou PC : ce qui ralentit le jeu" value=${state.server ? null : 'À activer'} onPress=${() => onOpen('server')} />
          <${Row} label="Première ouverture" hint="Ton vaisseau, ta carte, tes amis" value=${made === 3 ? '✓ Terminée' : `${made} sur 3`} tone=${made === 3 ? 'green' : ''} onPress=${onStart} />
          <${Row} label="Nouveautés" hint="Ce que les mises à jour apportent" onPress=${() => onOpen('news')} />
          <${Row} label="Signaler un bug" hint="Prépare un rapport que tu relis avant de l'envoyer" onPress=${() => onOpen('bug')} />
        </div>
      <//>
      <div class="set-stack">
        <${Card} title="Application">
          <div class="row setting"><span>Version de StarOS</span><b>${app?.version ?? '—'}</b></div>
          ${app?.update
            ? html`<p class="hint">La version ${app.update} est disponible : sur le PC, ouvre StarOS depuis l'icône près de l'horloge puis <b>Mettre à jour</b>.</p>`
            : html`<p class="muted small">StarOS est à jour.</p>`}
        <//>
        <${Card} title="Projet non officiel">
          <p class="muted small">StarOS est gratuit et n'est pas affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.</p>
          <p class="muted small">La télémétrie reste entre ton PC et tes iPad. Les lieux viennent de la base communautaire UEX, les blueprints du Star Citizen Wiki.</p>
        <//>
      </div>
    </div>`;
}

// ---- What the rows open ----

const LinkPage = ({ state }) => html`<${Card} wide title="Les trois étapes"><${ConnectSteps} state=${state} /><//>`;
const NewsPage = () => html`<section class="set-card"><${NewsList} entries=${NEWS} /></section>`;
const FavoritesPage = ({ connection, state: { nav } }) => html`
  <p class="set-intro">Dans l'ordre de la rangée en bas de la page Carte. L'étoile d'un lieu, sur la carte, l'ajoute ou le retire. Sur la page, reste appuyé sur un favori pour le déplacer, changer sa taille ou le retirer.</p>
  <section class="set-card"><${FavoritesSettings} nav=${nav} connection=${connection} /></section>`;
const PlacesPage = ({ connection, state: { catalog, online } }) => html`
  <p class="set-intro">Quand un quantum t'amène à un lieu absent de la carte, ou que le jeu nomme autrement, StarOS te propose de la mettre à jour. Le jeu ne donne pas sa position exacte : seul l'astre le plus proche est connu.</p>
  <section class="set-card"><${PlacesSettings} status=${catalog} connection=${connection} online=${online} /></section>`;
const ShortcutsPage = ({ connection, state }) => html`
  <p class="set-intro">N'importe quel raccourci clavier du jeu, en tuile sur la page Vol, à pied, ou les deux. Un appui sur la tuile = un appui sur les touches.</p>
  <section class="set-card"><${ShortcutList} connection=${connection} state=${state} /></section>`;

function RouteSettings({ connection, state: { nav }, onWizard }) {
  const usable = nav.driver !== 'unavailable', calibrated = ready(nav), s = nav.settings;
  return html`
    <p class="set-intro">StarOS cherche le lieu dans la Star Map du jeu à ta place : il doit savoir où cliquer.</p>
    <section class="set-card">
        ${!usable && html`<p class="warning">La macro ne fonctionne que si StarOS tourne sur le PC Windows du jeu.</p>`}
        <div class="row setting">
          <span>Positions de la souris</span>
          <b class=${calibrated ? 'green-text' : 'orange'}>${calibrated ? '✓ Configurées' : 'À configurer'}</b>
        </div>
        <div class="row setting">
          <span>Bouton « annuler la route »</span>
          <b class=${nav.calibrated.cancel ? 'green-text' : 'orange'}>${nav.calibrated.cancel ? '✓ Configuré' : 'À configurer'}</b>
        </div>
        <button class="mode wide ${calibrated ? '' : 'on'}" disabled=${!usable || nav.running} onClick=${onWizard}>
          ${!calibrated ? 'Configurer (3 étapes)' : nav.calibrated.cancel ? "Relancer l'assistant" : 'Configurer l’annulation'}
        </button>
        <div class="set-field">
          <span>Vitesse<small>Ralentis si un clic tombe à côté</small></span>
          <div class="segmented">
            ${SPEEDS.map(([value, label]) => html`
              <button class="mode ${Math.abs(s.slowness - value) < 0.01 ? 'on' : ''}" onClick=${() => saveNav(connection, nav, { slowness: value })}>${label}</button>`)}
          </div>
        </div>
        <${Switch} label="Fermer la Star Map du jeu à la fin" on=${s.closeAfter} onChange=${(v) => saveNav(connection, nav, { closeAfter: v })} />
        <p class="muted small">Star Citizen doit être au premier plan sur le PC ; la macro s'arrête si une autre fenêtre prend la main.</p>
    </section>`;
}

function KeySettings({ connection, state }) {
  const { nav, power } = state;
  const s = nav.settings, p = power?.settings ?? null;
  const setPower = powerSaver(connection, p);
  const { offers } = useGameKeys(connection, state);
  const setKey = (list, i) => (v) => { const keys = [...p[list]]; keys[i] = v; setPower({ [list]: keys }); };
  return html`
    <p class="set-intro">StarOS presse ces touches sur le PC quand tu touches le bouton correspondant. Elles doivent être les mêmes que dans le jeu (Options › Contrôles). Touche une ligne pour la changer.</p>
    <div class="set-grid">
      <${KeyOffers} offers=${offers} onUse=${keyUser(connection, state)} />
      <${Card} title="Star Map, vue et hangar">
        <${KeyField} label="Star Map / mobiGlas" value=${s.openKey} onSave=${(v) => saveNav(connection, nav, { openKey: v })} />
        <${KeyField} label="Tracer l'itinéraire" hint="Set Route, dans la Star Map" value=${s.routeKey} onSave=${(v) => saveNav(connection, nav, { routeKey: v })} />
        <${KeyField} label="Réinitialiser la vue" hint="Par défaut F4 + * du pavé numérique" value=${s.viewKey} onSave=${(v) => saveNav(connection, nav, { viewKey: v })} />
        <${KeyField} label="Demander l'accès au hangar" hint="Demande à atterrir ou à décoller. Par défaut Alt gauche + N" value=${s.hangarKey} onSave=${(v) => saveNav(connection, nav, { hangarKey: v })} />
      <//>
      <${Card} title="Soin d'urgence" note="La tuile de la page À pied presse la touche 4 (ta seringue), clique, puis presse la touche 1 (ton arme). Mets un soin sur la touche 4 : sans lui, le clic peut tirer.">
        <div class="set-field">
          <span>Délai entre les actions</span>
          <div class="segmented">
            ${HEAL_SPEEDS.map(([id, label]) => html`
              <button class="mode ${s.healSpeed === id ? 'on' : ''}" aria-pressed=${s.healSpeed === id} onClick=${() => connection.request('healSpeed', { speed: id }, 'Réglage enregistré')}>${label}</button>`)}
          </div>
        </div>
        <p class="muted small">${`Environ ${(HEAL_SPEEDS.find(([id]) => id === s.healSpeed)?.[2] ?? 3).toLocaleString(LOCALE)} s en tout. Choisis plus lent si le jeu saute une étape.`}</p>
      <//>
      ${p && html`
        <${Card} title="Énergie" note="Sans touche « diminuer », StarOS réinitialise puis remonte.">
          <div class="set-keys">
            <span></span><small>Augmenter</small><small>Diminuer</small>
            ${POWER_SYSTEMS.map(([, label], i) => html`
              <span>${label}</span>
              <${KeyField} bare label=${`${label} : augmenter`} value=${p.keys[i]} onSave=${setKey('keys', i)} />
              <${KeyField} bare label=${`${label} : diminuer`} value=${p.downKeys[i]} optional=${true} onSave=${setKey('downKeys', i)} />`)}
          </div>
          <${KeyField} label="Réinitialiser" value=${p.resetKey} onSave=${(v) => setPower({ resetKey: v })} />
        <//>`}
    </div>`;
}

/** Gives StarOS the key the player chose in the game. */
const keyUser = (connection, state) => ({ id, index, keys }) => {
  if (id in state.nav.settings) return saveNav(connection, state.nav, { [id]: keys });
  const p = state.power.settings;
  return powerSaver(connection, p)({ [id]: index == null ? keys : p[id].map((k, i) => (i === index ? keys : k)) });
};

const GameKeysSettings = ({ connection, state }) => html`<${GameKeys} connection=${connection} state=${state} onUse=${keyUser(connection, state)} />`;

const powerSaver = (connection, settings) => (patch) => {
  const { ships, ...rest } = settings; // the ships are saved one by one (powerShip)
  return savePower(connection, { ...rest, ...patch });
};

const NEW_ISSUE = 'https://github.com/tchayfobal2413/StarOS/issues/new?title=&body=';
/** GitHub refuses longer addresses. */
const MAX_URL = 7000;

/** A new issue filled in with the report: the oldest lines of the log go when it is too long. */
export function issueUrl(text) {
  const [head, log = ''] = text.split('```text\n');
  const lines = log.split('\n');
  const url = () => NEW_ISSUE + encodeURIComponent(log ? `${head}\`\`\`text\n${lines.join('\n')}` : head);
  while (url().length > MAX_URL && lines.length > 4) lines.shift();
  return url().length > MAX_URL ? NEW_ISSUE + encodeURIComponent(head.slice(0, 1500)) : url();
}

function BugReport({ connection }) {
  const [text, setText] = useState(null);
  const area = useRef(null);
  const prepare = async () => {
    const reply = await connection.request('bugReport', {});
    if (reply?.outcome === 'ok') setText(reply.message);
  };
  // The page is served over plain HTTP: the modern clipboard isn't available there.
  const copy = () => {
    area.current.focus();
    area.current.setSelectionRange(0, text.length);
    connection.showFeedback(document.execCommand('copy') ? 'Rapport copié' : 'Copie impossible : sélectionne le texte', false);
  };
  return html`
    <p class="set-intro">StarOS prépare un rapport (versions, état de la connexion, fin du journal), sans passphrase, code d'accès ni nom d'utilisateur. Tu le relis, tu le complètes, et c'est toi qui l'envoies.</p>
    <section class="set-card">
      ${text == null ? html`<button class="mode on" onClick=${prepare}>Préparer un rapport</button>` : html`
        <textarea class="bug-text" ref=${area} value=${text} spellcheck="false" aria-label="Rapport de bug" onInput=${(e) => setText(e.target.value)}></textarea>
        <div class="bug-actions">
          <a class="mode on" href=${issueUrl(text)} target="_blank" rel="noopener noreferrer">Ouvrir sur GitHub</a>
          <button class="mode" onClick=${copy}>Copier</button>
          <button class="mode" onClick=${() => setText(null)}>Fermer</button>
        </div>
        <p class="muted small">Sur GitHub (compte gratuit), la page est publique : relis avant d'envoyer. Sans compte, copie le rapport et transmets-le à l'équipe.</p>`}
    </section>`;
}

/** The language of the app, chosen on each iPad; the page reloads in it. */
function LanguageCard() {
  return html`
      <${Card} title="Langue de l'application">
        <div class="segmented lang-pick" translate=${false}>
          ${LANGS.map(([code, name]) => html`
            <button class="mode ${code === lang ? 'on' : ''}" lang=${code} onClick=${() => code !== lang && setLang(code)}>${name}</button>`)}
        </div>
        <p class="muted small">Le choix est gardé sur cet appareil. Les noms du jeu (lieux, vaisseaux, objets) restent tels que le jeu les écrit.</p>
      <//>`;
}

/**
 * Which tiles each row shows, and in what order. Saved on the PC (same for every iPad and every
 * ship); hiding a tile only changes the screen, it never presses a key.
 */
function TileSettings({ connection, state: { layout, nav } }) {
  const [deck, setDeck] = useState('ship');
  const [adding, setAdding] = useState(false);
  const tiles = arrange(deck, layout, nav.shortcuts);
  const canAdd = SHORTCUT_DECKS.some(([id]) => id === deck);
  const save = (list) => connection.request('layoutSave',
    { layout: { [deck]: list.map(stored) } }, 'Tuiles enregistrées');
  const move = (i, by) => {
    const list = [...tiles];
    [list[i], list[i + by]] = [list[i + by], list[i]];
    save(list);
  };
  const toggle = (i) => save(tiles.map((t, j) => (j === i ? { ...t, shown: !t.shown } : t)));
  const visible = tiles.filter((t) => t.shown);
  // Auto, then the sizes, one after the other.
  const resize = (i) => {
    const sizes = [undefined, ...SIZES.map(([id]) => id)];
    save(tiles.map((t, j) => (j === i ? { ...t, size: sizes[(sizes.indexOf(t.size) + 1) % sizes.length] } : t)));
  };
  const plan = arrangement(visible); // as on the page, in landscape
  return html`
    <p class="set-intro">Choisis les tuiles du bas de l'écran et leur ordre.${canAdd && " Sur la page, reste appuyé sur une tuile : elles se mettent à flotter, glisse-les pour les déplacer, touche-en une pour changer sa taille ou la retirer, et ajoute celles qui manquent."} Le réglage est gardé sur le PC, le même pour tous tes iPad et tous tes vaisseaux.</p>
    <div class="segmented set-decks">
      ${DECK_NAMES.map(([id, label]) => html`
        <button class="mode ${deck === id ? 'on' : ''}" aria-pressed=${deck === id} onClick=${() => setDeck(id)}>${label}</button>`)}
    </div>
    <${Card} title="Aperçu">
      <div class="set-preview ${plan.kind}" style=${plan.style}>${visible.map((t, i) => html`<span key=${t.id} style=${plan.tile(i)}>${t.name}</span>`)}</div>
    <//>
    <${Card} title="Tuiles">
      <ol class="set-list two">
        ${tiles.map((t, i) => html`
          <li key=${t.id} class="set-item ${t.shown ? '' : 'hidden'}">
            <button class="mode" aria-label=${`Monter ${t.name}`} disabled=${i === 0} onClick=${() => move(i, -1)}>↑</button>
            <button class="mode" aria-label=${`Descendre ${t.name}`} disabled=${i === tiles.length - 1} onClick=${() => move(i, 1)}>↓</button>
            <${Switch} label=${t.name} hint=${t.keys && `Raccourci : ${keyLabel(t.keys)}`} on=${t.shown} disabled=${t.shown && visible.length === 1} onChange=${() => toggle(i)} />
            ${canAdd && html`<button class="mode set-size" aria-label=${`Taille de ${t.name}`} disabled=${!t.shown} onClick=${() => resize(i)}>${SIZES.find(([id]) => id === t.size)?.[1] ?? 'Auto'}</button>`}
          </li>`)}
      </ol>
      ${canAdd && html`<button class="mode" onClick=${() => setAdding(true)}>Ajouter un raccourci clavier</button>`}
      <button class="mode" disabled=${!layout?.[deck]} onClick=${() => connection.request('layoutSave', { layout: { [deck]: [] } }, 'Tuiles par défaut')}>
        Rétablir l'ordre et les tailles par défaut
      </button>
    <//>
    ${adding && html`<${ShortcutEditor} shortcut=${{}} deck=${deck} connection=${connection} nav=${nav} layout=${layout} onClose=${() => setAdding(false)} />`}`;
}

/** What the 3D soldier wears: the game doesn't tell, so this puts it right (key pressed on the PC, respawn…). */
function CharacterCard() {
  const shown = useGear();
  return html`
      <${Card} wide title="Image du personnage" note="Le jeu ne dit pas à StarOS si ton casque est mis ou ta lampe allumée : le personnage suit les tuiles de l'iPad. Si tu passes par le clavier, remets-le d'accord ici. Rien n'est envoyé au jeu.">
        <${Switch} label="Casque mis" on=${shown.helmet} onChange=${(helmet) => showGear({ helmet })} />
        <${Switch} label="Lampe torche allumée" on=${shown.light} onChange=${(light) => showGear({ light })} />
      <//>`;
}

/** How the power estimate follows the keys: base level, pause, and what a ship without its own values gets. */
function PowerTuning({ connection, state: { power } }) {
  const p = power?.settings;
  if (!p) return html`<p class="muted">En attente du PC…</p>`;
  const save = powerSaver(connection, p);
  return html`
    <div class="set-grid">
      <${Card} title="Comportement">
        <div class="row setting">
          <span>Niveau après réinitialisation<small>Et à l'allumage du vaisseau</small></span>
          <${Stepper} label="Niveau de base" value=${p.base} min=${0} max=${10} onChange=${(base) => save({ base })} />
        </div>
        <div class="row setting">
          <span>Pause entre deux crans<small>${(p.intervalMs / 1000).toLocaleString(LOCALE)} s ; augmente si le jeu en rate</small></span>
          <${Stepper} label="Pause (dixièmes de seconde)" value=${Math.round(p.intervalMs / 100)} min=${1} max=${30}
                      onChange=${(v) => save({ intervalMs: v * 100 })} />
        </div>
      <//>
      <${Card} title="Vaisseau non réglé" note="Valeurs utilisées tant qu'un vaisseau n'a pas les siennes.">
        <div class="row setting">
          <span>Crans par système</span>
          <${Stepper} label="Crans par défaut" value=${p.max} min=${1} max=${10} onChange=${(max) => save({ max })} />
        </div>
        <div class="set-field">
          <span>Quand un système monte</span>
          <div class="segmented two">
            ${MODELS.map(([id, label]) => html`
              <button class="mode ${p.model === id ? 'on' : ''}" onClick=${() => save({ model: id })}>${label}</button>`)}
          </div>
        </div>
      <//>
    </div>`;
}

/** One configured ship: its steps and model, editable, or forgotten (asked again next flight). */
function ShipRow({ id, ship, connection }) {
  const [open, setOpen] = useState(false);
  const update = (layout) => connection.request('powerShip', { ship: id, name: ship.name, ...layout });
  return html`
    <div class="pw-shiprow">
      <button class="row setting pw-shiphead" onClick=${() => setOpen(!open)} aria-expanded=${open}>
        <span>${ship.name}</span><b>${ship.max.join(' / ')} ${open ? '▴' : '▾'}</b>
      </button>
      ${open && html`
        <${ShipLayout} max=${ship.max} model=${ship.model} onChange=${update} />
        <button class="mode wide" onClick=${() => connection.request('powerShipForget', { ship: id }, `${ship.name} oublié`)}>
          Oublier ce vaisseau (redemandé au prochain vol)
        </button>`}
    </div>`;
}

/** Anti-AFK: every 2 minutes the bridge opens and closes the mobiGlas, for the chosen time (afk.js). */
function AfkSettings({ connection, state: { nav } }) {
  const { afk } = nav, left = afkLeft(afk);
  return html`
    <p class="set-intro">${`Ouvre et referme la mobiGlas (${keyLabel(nav.settings.openKey)}) toutes les 2 min pour ne pas être déconnecté. Star Citizen doit rester au premier plan sur le PC.`}</p>
    <section class="set-card">
      <div class="row setting">
        <span>${!left ? 'État' : afk.error ? `En pause : ${afk.error}` : 'Actif'}</span>
        <b class=${!left ? '' : afk.error ? 'orange' : 'green-text'}>${left ? `encore ${left} min` : 'Arrêté'}</b>
      </div>
      <div class="set-field"><span>${left ? 'Changer la durée' : 'Lancer pour'}</span><${AfkButtons} afk=${afk} connection=${connection} /></div>
      <p class="warning small">Automatisme hors des règles de CIG : à utiliser à tes risques.</p>
    </section>`;
}

/** What the rows of the sections open: section, title, content. */
const PAGES = {
  tiles: ['screen', "Tuiles du bas de l'écran", TileSettings],
  tuning: ['flight', 'Réglages fins', PowerTuning],
  route: ['map', 'Tracer une route', RouteSettings],
  favorites: ['map', 'Favoris', FavoritesPage],
  places: ['map', 'Lieux découverts', PlacesPage],
  trigger: ['keys', 'Avant chaque commande', VoiceTrigger],
  say: ['keys', 'Ce que tu peux dire', VoiceSay],
  better: ['keys', 'Voix améliorée', BetterVoice],
  more: ['keys', 'Réglages fins de la voix', VoiceMore],
  used: ['keys', 'Touches utilisées par StarOS', KeySettings],
  shortcuts: ['keys', 'Mes raccourcis', ShortcutsPage],
  gamekeys: ['keys', 'Aide-mémoire', GameKeysSettings],
  afk: ['keys', 'Anti-AFK', AfkSettings],
  link: ['help', 'Connexion', LinkPage],
  server: ['help', 'État du serveur', ServerPage],
  news: ['help', 'Nouveautés', NewsPage],
  bug: ['help', 'Signaler un bug', BugReport],
};
const HOMES = { screen: ScreenHome, flight: FlightHome, map: MapHome, keys: KeysHome, group: GroupSettingsPage, help: HelpHome };
