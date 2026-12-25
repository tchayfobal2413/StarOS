// Settings page, over the whole screen: every setting of the app in one place, one section at a time
// (menu on the left), so the other pages only hold controls.

import { GroupSettingsPage } from './online.js';
import { h } from 'preact';
import { useRef, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { directRoute, SPEEDS, POINTS, FavoritesSettings, SetupWizard } from './nav.js';
import { POWER_SYSTEMS, MODELS, ShipLayout, Stepper, savePower } from './power.js';
import { KeyField, keyLabel } from './keys.js';
import { ShortcutEditor, ShortcutList } from './shortcuts.js';
import { DECK_NAMES, SHORTCUT_DECKS, SIZES, arrange, arrangement, stored } from './tiles.js';
import { autoNav } from './trip.js';
import { PlacesSettings } from './discover.js';
import { Card, Switch } from './settings-parts.js';
import { VoiceSettings, voiceStatus } from './voice.js';
import { GameKeys } from './game-keys.js';
import { showGear, useGear } from './character-gear.js';
import { LANGS, LOCALE, lang, setLang } from './i18n.js';

const html = htm.bind(h);

import { NEWS, NewsList } from './news.js';

const AFK_DURATIONS = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']];

/** Sends the Star Map macro settings: the bridge takes them all at once. */
const saveNav = (connection, nav, patch) => {
  const s = nav.settings;
  return connection.request('navSettings',
    { openKey: s.openKey, routeKey: s.routeKey, closeAfter: s.closeAfter, slowness: s.slowness, ...patch },
    'Réglage enregistré');
};

/** The sections of the page: id, name, icon, and in a few words how things stand. */
const SECTIONS = [
  ['display', 'Affichage', 'ship', () => 'Tuiles et leur ordre'],
  ['lang', 'Langue', 'planet', () => LANGS.find(([c]) => c === lang)?.[1]],
  ['character', 'Personnage', 'person', () => 'Casque et lampe du modèle 3D'],
  ['nav', 'Navigation', 'nav', ({ nav }) => (nav.driver === 'unavailable' ? 'Indisponible ici' : ready(nav) ? 'Prête' : 'À configurer')],
  ['power', 'Énergie', 'power', ({ power }) => { const n = Object.keys(power?.settings?.ships ?? {}).length; return n ? `${n} vaisseau${n > 1 ? 'x' : ''}` : 'Aucun vaisseau configuré'; }],
  ['keys', 'Touches du jeu', 'gimbal', ({ nav }) => { const n = nav.shortcuts?.length ?? 0; return n ? `${n} raccourci${n > 1 ? 's' : ''} à toi` : 'Raccourcis pressés sur le PC'; }],
  ['voice', 'Commande vocale', 'mic', ({ voice }) => voiceStatus(voice)[0]],
  ['gamekeys', 'Aide-mémoire', 'search', () => 'Retrouver une touche du jeu'],
  ['group', 'Groupe', 'group', ({ online }) => online?.group?.name ?? online?.me?.name ?? 'Amis, profil et serveur'],
  ['afk', 'Anti-AFK', 'refresh', ({ nav }) => (nav.afk?.until ? 'Actif' : 'Arrêté')],
  ['about', 'À propos', 'view', ({ app }) => (app?.update ? `Version ${app.update} disponible` : `Version ${app?.version ?? '—'}`)],
];
const ready = (nav) => POINTS.every((id) => nav.calibrated[id]);
let lastSection = 'display'; // reopened where it was left
export const openSection = (id) => { lastSection = id; };

/** The whole screen: the sections on the left, the one chosen on the right. */
export function SettingsPage({ connection, state, onClose }) {
  const [section, setSection] = useState(lastSection);
  const { nav } = state;
  const sections = SECTIONS.filter(([id]) => (id !== 'afk' || nav?.afk) && (id !== 'voice' || state.voice));
  const [id, name] = sections.find(([key]) => key === section) ?? sections[0];
  const choose = (key) => { lastSection = key; setSection(key); };
  const Body = BODIES[id];
  return html`
    <section class="settings">
      <nav class="set-menu" aria-label="Rubriques des réglages">
        ${nav && sections.map(([key, label, icon, about]) => html`
          <button key=${key} class=${key === id ? 'on' : ''} aria-current=${key === id ? 'page' : undefined} onClick=${() => choose(key)}>
            <${Icon} name=${icon} /><span>${label}<small>${about(state)}</small></span>
          </button>`)}
      </nav>
      <div class="set-body" key=${id}>
        <header><h1>${nav ? name : 'Réglages'}</h1><button class="close" aria-label="Fermer les réglages" onClick=${onClose}>✕</button></header>
        ${nav ? html`<${Body} connection=${connection} state=${state} />` : html`<p class="muted">Connexion au relais…</p>`}
      </div>
    </section>`;
}

function NavSettings({ connection, state: { nav, catalog: status, online } }) {
  const [wizard, setWizard] = useState(false);
  const [auto, setAuto] = useState(autoNav.get);
  const [direct, setDirect] = useState(directRoute.get);
  const usable = nav.driver !== 'unavailable', calibrated = ready(nav), s = nav.settings;
  return html`
    <div class="set-grid">
      <${Card} title="Tracer une route" note="StarOS cherche le lieu dans la Star Map du jeu à ta place : il doit savoir où cliquer.">
        ${!usable && html`<p class="warning">La macro ne fonctionne que si le relais tourne sur le PC Windows du jeu.</p>`}
        <div class="row setting">
          <span>Positions de la souris</span>
          <b class=${calibrated ? 'green-text' : 'orange'}>${calibrated ? '✓ Configurées' : 'À configurer'}</b>
        </div>
        <div class="row setting">
          <span>Bouton « annuler la route »</span>
          <b class=${nav.calibrated.cancel ? 'green-text' : 'orange'}>${nav.calibrated.cancel ? '✓ Configuré' : 'À configurer'}</b>
        </div>
        <button class="mode wide ${calibrated ? '' : 'on'}" disabled=${!usable || nav.running} onClick=${() => setWizard(true)}>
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
      <//>
      <${Card} title="Quantum">
        <${Switch} label="Ouvrir la carte au départ d'un quantum" hint="Sur cet iPad seulement" on=${auto}
                   onChange=${(v) => { autoNav.set(v); setAuto(v); }} />
        <p class="muted small">Dans tous les cas, la carte suit le trajet : elle est à jour quand tu ouvres la page Carte.</p>
      <//>
      <${Card} wide title="Favoris" note="Dans l'ordre de la rangée en bas de la page Carte. L'étoile d'un lieu, sur la carte, l'ajoute ou le retire. Sur la page, reste appuyé sur un favori pour le déplacer, changer sa taille ou le supprimer.">
        <${Switch} label="Tracer la route en touchant un favori" hint="Sur cet iPad seulement. Désactivé, un appui montre seulement le lieu." on=${direct}
                   onChange=${(v) => { directRoute.set(v); setDirect(v); }} />
        <${FavoritesSettings} nav=${nav} connection=${connection} />
      <//>
      <${Card} wide title="Lieux découverts" note="Quand un quantum t'amène à un lieu absent de la carte, ou que le jeu nomme autrement, StarOS te propose de la mettre à jour. Le jeu ne donne pas sa position exacte : seul l'astre le plus proche est connu.">
        <${PlacesSettings} status=${status} connection=${connection} online=${online} />
      <//>
    </div>
    ${wizard && html`<${SetupWizard} nav=${nav} connection=${connection} onClose=${() => setWizard(false)} />`}`;
}

function KeySettings({ connection, state }) {
  const { nav, power } = state;
  const s = nav.settings, p = power?.settings ?? null;
  const setPower = powerSaver(connection, p);
  const setKey = (list, i) => (v) => { const keys = [...p[list]]; keys[i] = v; setPower({ [list]: keys }); };
  return html`
    <p class="set-intro">StarOS presse ces touches sur le PC quand tu touches le bouton correspondant. Elles doivent être les mêmes que dans le jeu (Options › Contrôles). Touche une ligne pour la changer.</p>
    <div class="set-grid">
      <${Card} title="Star Map, vue et hangar">
        <${KeyField} label="Star Map / mobiGlas" value=${s.openKey} onSave=${(v) => saveNav(connection, nav, { openKey: v })} />
        <${KeyField} label="Tracer l'itinéraire" hint="Set Route, dans la Star Map" value=${s.routeKey} onSave=${(v) => saveNav(connection, nav, { routeKey: v })} />
        <${KeyField} label="Réinitialiser la vue" hint="Par défaut F4 + * du pavé numérique" value=${s.viewKey} onSave=${(v) => saveNav(connection, nav, { viewKey: v })} />
        <${KeyField} label="Demander l'accès au hangar" hint="Demande à atterrir ou à décoller. Par défaut Alt gauche + N" value=${s.hangarKey} onSave=${(v) => saveNav(connection, nav, { hangarKey: v })} />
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
      <${Card} wide title="Mes raccourcis" note="N'importe quel raccourci clavier du jeu, en tuile sur la page Vol, à pied, ou les deux. Un appui sur la tuile = un appui sur les touches.">
        <${ShortcutList} connection=${connection} state=${state} />
      <//>
    </div>`;
}

function GameKeysSettings({ connection, state }) {
  const use = ({ id, index, keys }) => {
    if (id in state.nav.settings) return saveNav(connection, state.nav, { [id]: keys });
    const p = state.power.settings;
    return powerSaver(connection, p)({ [id]: index == null ? keys : p[id].map((k, i) => (i === index ? keys : k)) });
  };
  return html`<${GameKeys} connection=${connection} state=${state} Card=${Card} onUse=${use} />`;
}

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
    <${Card} wide title="Signaler un bug" note="StarOS prépare un rapport (versions, état de la connexion, fin du journal), sans passphrase, code d'accès ni nom d'utilisateur. Tu le relis, tu le complètes, et c'est toi qui l'envoies.">
      ${text == null ? html`<button class="mode on" onClick=${prepare}>Préparer un rapport</button>` : html`
        <textarea class="bug-text" ref=${area} value=${text} spellcheck="false" aria-label="Rapport de bug" onInput=${(e) => setText(e.target.value)}></textarea>
        <div class="bug-actions">
          <a class="mode on" href=${issueUrl(text)} target="_blank" rel="noopener noreferrer">Ouvrir sur GitHub</a>
          <button class="mode" onClick=${copy}>Copier</button>
          <button class="mode" onClick=${() => setText(null)}>Fermer</button>
        </div>
        <p class="muted small">Sur GitHub (compte gratuit), la page est publique : relis avant d'envoyer. Sans compte, copie le rapport et transmets-le à l'équipe.</p>`}
    <//>`;
}

/** The language of the app, chosen on each iPad; the page reloads in it. */
function LanguageSettings() {
  return html`
    <div class="set-grid">
      <${Card} title="Langue de l'application">
        <div class="segmented lang-pick" translate=${false}>
          ${LANGS.map(([code, name]) => html`
            <button class="mode ${code === lang ? 'on' : ''}" lang=${code} onClick=${() => code !== lang && setLang(code)}>${name}</button>`)}
        </div>
        <p class="muted small">Le choix est gardé sur cet appareil. Les noms du jeu (lieux, vaisseaux, objets) restent tels que le jeu les écrit.</p>
      <//>
    </div>`;
}

function About({ connection, state: { app } }) {
  return html`
    <div class="set-grid">
      <${Card} title="Application">
        <div class="row setting"><span>Version du relais</span><b>${app?.version ?? '—'}</b></div>
        ${app?.update
          ? html`<p class="hint">La version ${app.update} est disponible : sur le PC, ouvre StarOS depuis l'icône près de l'horloge puis <b>Mettre à jour</b>.</p>`
          : html`<p class="muted small">StarOS est à jour.</p>`}
      <//>
      <${Card} title="Projet non officiel">
        <p class="muted small">StarOS est gratuit et n'est pas affilié à Cloud Imperium Games. Star Citizen est une marque de Cloud Imperium Games.</p>
        <p class="muted small">La télémétrie reste entre ton PC et tes iPad. Les lieux viennent de la base communautaire UEX, les blueprints du Star Citizen Wiki.</p>
      <//>
      <${Card} wide title="Nouveautés"><${NewsList} entries=${NEWS} /><//>
      <${BugReport} connection=${connection} />
    </div>`;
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
    <p class="set-intro">Choisis les tuiles du bas de l'écran et leur ordre.${canAdd && " Sur la page, reste appuyé sur une tuile : elles se mettent à flotter, glisse-les pour les déplacer ou touche-en une pour changer sa taille ou la supprimer."} Le réglage est gardé sur le PC, le même pour tous tes iPad et tous tes vaisseaux.</p>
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
function CharacterSettings() {
  const shown = useGear();
  return html`
    <div class="set-grid">
      <${Card} wide title="Image du personnage" note="Le jeu ne dit pas à StarOS si ton casque est mis ou ta lampe allumée : le personnage suit les tuiles de l'iPad. Si tu passes par le clavier, remets-le d'accord ici. Rien n'est envoyé au jeu.">
        <${Switch} label="Casque mis" on=${shown.helmet} onChange=${(helmet) => showGear({ helmet })} />
        <${Switch} label="Lampe torche allumée" on=${shown.light} onChange=${(light) => showGear({ light })} />
      <//>
    </div>`;
}

/** How the power estimate follows the keys: base level, pause, defaults and each configured ship. */
function PowerTuning({ connection, state: { power } }) {
  const p = power?.settings;
  if (!p) return html`<p class="muted">En attente du relais…</p>`;
  const save = powerSaver(connection, p);
  const ships = Object.entries(p.ships ?? {});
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
      <${Card} title="Vaisseau non configuré" note="Valeurs utilisées tant qu'un vaisseau n'a pas les siennes.">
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
      <${Card} wide title="Mes vaisseaux" note="Crans armes / moteurs / boucliers. Touche un vaisseau pour le modifier.">
        ${ships.length === 0
          ? html`<p class="muted small">Aucun pour l'instant : la configuration s'ouvre la première fois que tu pilotes un vaisseau.</p>`
          : ships.map(([id, ship]) => html`<${ShipRow} key=${id} id=${id} ship=${ship} connection=${connection} />`)}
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

/** Anti-AFK: every 2 minutes the bridge opens and closes the mobiGlas, for the chosen time. */
function AfkSettings({ connection, state: { nav } }) {
  const { afk } = nav;
  const active = !!afk.until;
  const left = active ? Math.max(1, Math.ceil((afk.until - Date.now()) / 60000)) : 0;
  return html`
    <div class="set-grid">
      <${Card} wide title="Rester connecté" note=${`Ouvre et referme la mobiGlas (${nav.settings.openKey}) toutes les 2 min pour ne pas être déconnecté. Star Citizen doit rester au premier plan sur le PC.`}>
        <div class="row setting">
          <span>${!active ? 'État' : afk.error ? `En pause : ${afk.error}` : 'Actif'}</span>
          <b class=${!active ? '' : afk.error ? 'orange' : 'green-text'}>${active ? `encore ${left} min` : 'Arrêté'}</b>
        </div>
        <div class="set-field">
          <span>${active ? 'Changer la durée' : 'Lancer pour'}</span>
          <div class="segmented">
            ${AFK_DURATIONS.map(([m, label]) => html`
              <button class="mode" onClick=${() => connection.request('afkStart', { minutes: m }, `Anti-AFK : ${label}`)}>${label}</button>`)}
          </div>
        </div>
        ${active && html`<button class="mode wide" onClick=${() => connection.request('afkStop', {}, 'Anti-AFK arrêté')}>
          <${Icon} name="power" /> Arrêter</button>`}
        <p class="warning small">Automatisme hors des règles de CIG : à utiliser à tes risques.</p>
      <//>
    </div>`;
}

const BODIES = { display: TileSettings, lang: LanguageSettings, character: CharacterSettings, nav: NavSettings, power: PowerTuning, keys: KeySettings, voice: VoiceSettings, gamekeys: GameKeysSettings, afk: AfkSettings, about: About, group: GroupSettingsPage };
