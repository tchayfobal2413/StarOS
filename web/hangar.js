// The Hangar page: the player's ships, where each was left and in what state (bridge/src/fleet.rs), and
// the crafting blueprints received (bridge/src/blueprints.rs). And the question asked the first time a
// ship is flown: is it yours? Nothing here is sent to the game.

import { h } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { Card } from './settings.js';
import { ago, useCatalog } from './explorer.js';
import { focus } from './navfocus.js';
import { Activities } from './activities.js';
import { Sessions } from './sessions.js';
import { GROUPS, merge, search } from './blueprint-match.js';

const html = htm.bind(h);

// MARK: - The question

const LATER = 'staros.shipLater';

/** The ship flown when it is neither the player's nor someone else's yet, and what puts the question off. */
export function useNewShip(fleet) {
  const [later, setLater] = useState(() => sessionStorage.getItem(LATER) ?? '');
  const ship = fleet?.known === 'new' && fleet.flown.id !== later ? fleet.flown : null;
  return [ship, () => {
    try { sessionStorage.setItem(LATER, ship.id); } catch { /* private browsing */ }
    setLater(ship.id);
  }];
}

export function ShipQuestion({ ship, connection, onLater }) {
  const answer = (type, done) => connection.request(type, { ship: ship.id, name: ship.name, manufacturer: ship.manufacturer }, done);
  return html`
    <div class="place-ask" role="dialog" aria-label="Nouveau vaisseau">
      <header>
        <${Icon} name="ship" />
        <div><small>Nouveau vaisseau</small><b>${ship.name}</b></div>
        <button class="close" aria-label="Plus tard" onClick=${onLater}>✕</button>
      </header>
      <p>Il est à toi ? StarOS peut l'ajouter à ton hangar et retenir où tu le laisses.</p>
      <footer>
        <button class="mode" onClick=${() => answer('shipIgnore', `${ship.name} : pas ajouté`)}>Pas à moi</button>
        <button class="mode on" onClick=${() => answer('shipAdd', `${ship.name} ajouté à ton hangar`)}>Ajouter</button>
      </footer>
    </div>`;
}

// MARK: - The page

let lastSection = 'ships'; // reopened where it was left
const plural = (n, word, many = `${word}s`) => `${n} ${n > 1 ? many : word}`;

export function HangarPage({ connection, state, onClose, onMap }) {
  const [section, setSection] = useState(lastSection);
  const choose = (id) => { lastSection = id; setSection(id); };
  const { fleet, blueprints, sessions, activities } = state;
  const names = blueprints?.channels?.[blueprints.channel];
  const sections = [
    ['ships', 'Vaisseaux', 'ship', fleet?.ships.length ? plural(fleet.ships.length, 'vaisseau', 'vaisseaux') : 'Où tu les as laissés'],
    ['blueprints', 'Blueprints', 'mobiglas', names ? plural(Object.keys(names).length, 'reçu') : 'Plans de fabrication'],
    ['activities', 'Activités', 'route', 'Étapes et minuteurs'],
    ['sessions', 'Sessions', 'refresh', 'Ton temps de jeu'],
  ];
  return html`
    <section class="settings hangar">
      <nav class="set-menu" aria-label="Rubriques du hangar">
        ${sections.map(([id, label, icon, about]) => html`
          <button key=${id} class=${id === section ? 'on' : ''} aria-current=${id === section ? 'page' : undefined} onClick=${() => choose(id)}>
            <${Icon} name=${icon} /><span>${label}<small>${about}</small></span>
          </button>`)}
      </nav>
      <div class="set-body" key=${section}>
        <header><h1>${{ ships: 'Mes vaisseaux', blueprints: 'Blueprints', activities: 'Activités', sessions: 'Sessions de jeu' }[section]}</h1><button class="close" aria-label="Fermer le hangar" onClick=${onClose}>✕</button></header>
        ${section === 'activities' ? (activities ? html`<${Activities} connection=${connection} data=${activities} skew=${state.hathor?.offset ?? 0} />` : html`<p class="muted">Connexion au relais…</p>`)
          : section === 'sessions' ? (sessions ? html`<${Sessions} connection=${connection} data=${sessions} />` : html`<p class="muted">Connexion au relais…</p>`)
          : section === 'ships' ? (fleet ? html`<${Ships} connection=${connection} fleet=${fleet} catalogStatus=${state.catalog} onMap=${onMap} />` : html`<p class="muted">Connexion au relais…</p>`)
          : blueprints ? html`<${Blueprints} connection=${connection} data=${blueprints} />` : html`<p class="muted">Connexion au relais…</p>`}
      </div>
    </section>`;
}

// MARK: - Ships

const percent = (v) => `${Math.round(Math.min(1, Math.max(0, v)) * 100)} %`;
const tone = (v) => (v >= 0.6 ? 'green-text' : v >= 0.3 ? 'orange' : 'red-text');

function Ships({ connection, fleet, catalogStatus, onMap }) {
  const catalog = useCatalog(catalogStatus);
  const [open, setOpen] = useState(null); // the ship whose place is being changed, or 'new'
  const { ships, ignored, flown } = fleet;
  const sorted = [...ships].sort((a, b) => (b.id === flown?.id) - (a.id === flown?.id) || (b.seen?.at ?? 0) - (a.seen?.at ?? 0) || a.name.localeCompare(b.name, 'fr'));
  return html`
    <p class="set-intro">Le jeu ne parle d'un vaisseau que quand tu es aux commandes : StarOS retient le dernier lieu et le dernier état vus, pas ce qui a pu lui arriver depuis.</p>
    <div class="set-grid">
      ${sorted.map((ship) => html`<${ShipCard} key=${ship.id} ship=${ship} aboard=${ship.id === flown?.id} catalog=${catalog} connection=${connection} onMap=${onMap}
                                              placing=${open === ship.id} onPlacing=${(on) => setOpen(on ? ship.id : null)} />`)}
      ${!ships.length && html`<${Card} wide title="Aucun vaisseau pour l'instant" note="Installe-toi aux commandes d'un vaisseau : StarOS te demandera s'il est à toi. Tu peux aussi en ajouter un à la main." />`}
      <${Card} wide title="Ajouter un vaisseau" note="Pour un vaisseau que tu n'as pas encore piloté avec StarOS : il sera reconnu à ton premier vol s'il porte le même nom que dans le jeu.">
        <${AddShip} connection=${connection} />
      <//>
      ${ignored.length > 0 && html`
        <${Card} wide title="Pas à toi" note="StarOS ne pose plus la question pour ces vaisseaux.">
          <div>${ignored.map((s) => html`
            <div class="set-item" key=${s.id}><span>${s.name}</span>
              <button class="mode hg-text" onClick=${() => connection.request('shipForget', { ship: s.id }, `${s.name} : la question sera reposée`)}>Redemander</button>
            </div>`)}</div>
        <//>`}
    </div>`;
}

function ShipCard({ ship, aboard, catalog, connection, onMap, placing, onPlacing }) {
  const [naming, setNaming] = useState(null);
  const [asking, setAsking] = useState(false);
  const { seen } = ship;
  const node = seen?.place.length ? catalog?.locate(seen.place) : null;
  const rename = async (e) => {
    e.preventDefault();
    const reply = await connection.request('shipRename', { ship: ship.id, nickname: naming }, 'Surnom enregistré');
    if (reply?.outcome === 'ok') setNaming(null);
  };
  return html`
    <section class="set-card hg-ship ${aboard ? 'aboard' : ''}">
      <header>
        <${Icon} name="ship" />
        <div><h2>${ship.nickname || ship.name}</h2><small>${[ship.nickname && ship.name, ship.manufacturer].filter(Boolean).join(' · ')}</small></div>
        <span class="hg-when">${aboard ? 'À bord' : seen ? ago(seen.at / 1000) : 'Jamais vu'}</span>
      </header>
      <div class="hg-where">
        <${Icon} name="pin" />
        <span>${seen?.place.length ? html`<b>${seen.place.at(-1)}</b><small>${[seen.place.slice(0, -1).join(' › '), seen.corrected && 'indiqué par toi'].filter(Boolean).join(' · ')}</small>` : html`<b>Lieu inconnu</b>`}</span>
      </div>
      ${seen && (seen.health != null || seen.hydrogen != null) && html`
        <div class="hg-state">
          ${[['Coque', seen.health], ['Hydrogène', seen.hydrogen], ['Quantum', seen.quantum]].filter(([, v]) => v != null)
            .map(([label, v]) => html`<div key=${label}><small>${label}</small><b class=${tone(v)}>${percent(v)}</b></div>`)}
          ${seen.landed != null && html`<div><small>État</small><b>${seen.landed ? 'Posé' : 'En vol'}</b></div>`}
        </div>`}
      ${placing && html`<${PlacePicker} catalog=${catalog} onPick=${async (n) => {
        const reply = await connection.request('shipPlace', { ship: ship.id, place: catalog.path(n.id).map((p) => p.name) }, `${ship.nickname || ship.name} : ${n.name}`);
        if (reply?.outcome === 'ok') onPlacing(false);
      }} />`}
      ${naming != null && html`
        <form class="hg-form" onSubmit=${rename}>
          <input value=${naming} maxlength="40" placeholder=${ship.name} aria-label="Surnom" onInput=${(e) => setNaming(e.target.value)} />
          <button class="mode on">Enregistrer</button>
        </form>`}
      <footer>
        <button class="mode" disabled=${!node} onClick=${() => { focus.show(node); onMap(); }}>Voir sur la carte</button>
        <button class="mode ${placing ? 'on' : ''}" onClick=${() => onPlacing(!placing)}>${placing ? 'Annuler' : 'Déplacer'}</button>
        <button class="mode" onClick=${() => setNaming(naming == null ? ship.nickname : null)}>${naming == null ? 'Surnom' : 'Annuler'}</button>
        <button class="mode place-drop" onClick=${() => (asking ? connection.request('shipForget', { ship: ship.id }, `${ship.name} retiré`) : setAsking(true))}>${asking ? 'Confirmer' : 'Retirer'}</button>
      </footer>
    </section>`;
}

/** Where a ship was put: a place of the Star Map. */
function PlacePicker({ catalog, onPick }) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => (query.trim().length > 1 && catalog ? catalog.lookup(query, 6) : []), [catalog, query]);
  return html`
    <div class="hg-pick">
      <label class="cat-search"><${Icon} name="search" />
        <input type="search" value=${query} placeholder=${catalog ? 'Où est-il ? (Area18, Everus…)' : 'Star Map indisponible'} aria-label="Lieu du vaisseau" disabled=${!catalog}
               autocomplete="off" autocorrect="off" spellcheck="false" onInput=${(e) => setQuery(e.target.value)} />
      </label>
      ${results.map((n) => html`<button class="mode" key=${n.id} onClick=${() => onPick(n)}><b>${n.name}</b><small>${catalog.path(n.id).slice(0, -1).map((p) => p.name).join(' › ')}</small></button>`)}
      ${query.trim().length > 1 && !results.length && html`<p class="muted small">Aucun lieu ne correspond.</p>`}
    </div>`;
}

function AddShip({ connection }) {
  const [name, setName] = useState('');
  const add = async (e) => {
    e.preventDefault();
    const text = name.trim();
    const reply = await connection.request('shipAdd', { ship: text, name: text }, `${text} ajouté à ton hangar`);
    if (reply?.outcome === 'ok') setName('');
  };
  return html`
    <form class="hg-form" onSubmit=${add}>
      <input value=${name} maxlength="80" placeholder="Drake Cutlass Black" aria-label="Nom du vaisseau" autocomplete="off" onInput=${(e) => setName(e.target.value)} />
      <button class="mode on" disabled=${name.trim().length < 2}>Ajouter</button>
    </form>`;
}

// MARK: - Blueprints

const shared = { revision: null, list: [], loading: null };
/** The full list, downloaded again when the bridge has another one. */
function useList(status) {
  const [list, setList] = useState(shared.list);
  useEffect(() => {
    if (shared.revision !== status.revision) {
      shared.revision = status.revision;
      shared.loading = fetch('/blueprints.json', { cache: 'no-store' }).then((r) => r.json()).then((l) => (shared.list = l))
        .catch((error) => { shared.revision = null; console.error('blueprints', error); return shared.list; });
    }
    let gone = false;
    shared.loading?.then((l) => { if (!gone) setList(l); });
    return () => { gone = true; };
  }, [status.revision]);
  return list;
}

const SHOW = [['all', 'Tous'], ['owned', 'Possédés'], ['missing', 'Manquants']];
const STEP = 80;
const duration = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : s >= 60 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`);
const amount = (n) => (n.scu != null ? `${n.scu.toLocaleString('fr')} SCU` : n.count != null ? `× ${n.count}` : '');
let kept = { show: 'all', group: 'all' };

function Blueprints({ connection, data }) {
  const [channel, setChannel] = useState(null);
  const [{ show, group }, setFilter] = useState(kept);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(STEP);
  const [open, setOpen] = useState(null);
  const list = useList(data.list);
  const channels = Object.keys(data.channels).filter((c) => Object.keys(data.channels[c]).length);
  const current = channel ?? data.channel ?? channels[0] ?? 'LIVE';
  const names = data.channels[current];
  const rows = useMemo(() => merge(list, names), [list, names]);
  const filter = (patch) => { kept = { show, group, ...patch }; setFilter(kept); setLimit(STEP); };
  const inGroup = group === 'all' ? rows : rows.filter((r) => r.group === group);
  const owned = inGroup.filter((r) => r.owned).length;
  const found = search(show === 'all' ? inGroup : inGroup.filter((r) => r.owned === (show === 'owned')), query);
  const full = data.list.count > 0;
  const groups = GROUPS.filter(([id]) => id === 'all' || rows.some((r) => r.group === id));
  const mark = (row) => connection.request('blueprintMark',
    { channel: current, names: [...new Set([...row.names, row.name])], owned: !row.owned }, `${row.name} : ${row.owned ? 'retiré' : 'ajouté'}`);
  return html`
    <p class="set-intro">StarOS lit le journal texte du jeu (Game.log) sur le PC pour y trouver les blueprints reçus. Ceux reçus avant le plus ancien journal conservé n'y sont pas : coche-les ici.</p>
    ${!data.folder && data.scanned && html`<p class="warning">Dossier du jeu introuvable : indique-le dans la fenêtre StarOS du PC (Réglages) pour lire tes blueprints.</p>`}
    ${data.left > 0 && html`<p class="muted small">Lecture des anciens journaux… encore ${data.left}</p>`}
    ${!full && html`<p class="warning">${data.list.loading ? 'Téléchargement de la liste complète…' : 'La liste complète (Star Citizen Wiki) est injoignable : seuls tes blueprints reçus sont affichés.'}</p>`}
    <div class="bp-top">
      <div class="bp-count"><b>${owned}</b>${full && html`<span>/ ${inGroup.length}</span>`}<small>${group === 'all' ? 'blueprints possédés' : `${GROUPS.find(([id]) => id === group)[1].toLowerCase()} : possédés`}</small>
        ${full && html`<i style=${`--p: ${inGroup.length ? owned / inGroup.length : 0}`}></i>`}</div>
      <label class="cat-search"><${Icon} name="search" />
        <input type="search" value=${query} placeholder="Rechercher un blueprint" aria-label="Rechercher un blueprint" autocomplete="off" autocorrect="off" spellcheck="false"
               onInput=${(e) => { setQuery(e.target.value); setLimit(STEP); }} />
        ${query && html`<button class="clear" aria-label="Effacer" onClick=${() => setQuery('')}>✕</button>`}
      </label>
    </div>
    <div class="bp-filters">
      ${full && html`<div class="bp-row">${SHOW.map(([id, label]) => html`<button key=${id} class="mode ${show === id ? 'on' : ''}" aria-pressed=${show === id} onClick=${() => filter({ show: id })}>${label}</button>`)}</div>`}
      <div class="bp-row">${groups.map(([id, label]) => html`<button key=${id} class="mode ${group === id ? 'on' : ''}" aria-pressed=${group === id} onClick=${() => filter({ group: id })}>${label}</button>`)}</div>
      ${channels.length > 1 && html`<div class="bp-row">${channels.map((c) => html`<button key=${c} class="mode ${c === current ? 'on' : ''}" onClick=${() => setChannel(c)}>${c}</button>`)}</div>`}
    </div>
    <div class="bp-list">
      ${found.slice(0, limit).map((r) => html`
        <div class="bp-item ${r.owned ? 'owned' : ''}" key=${r.key}>
          <button class="bp-main" aria-expanded=${open === r.key} disabled=${!r.needs.length} onClick=${() => setOpen(open === r.key ? null : r.key)}>
            <b>${r.name}</b>
            <small>${[r.label, r.seconds ? duration(r.seconds) : null, r.given ? 'fourni à tous' : r.at ? `reçu ${ago(r.at / 1000)}` : r.owned ? 'coché par toi' : null, full && !r.listed && 'hors liste'].filter(Boolean).join(' · ')}</small>
          </button>
          <button class="bp-check" role="checkbox" aria-checked=${r.owned} aria-label=${`Je possède ${r.name}`} disabled=${r.given} onClick=${() => mark(r)}><i></i></button>
          ${open === r.key && html`<p class="bp-needs">${r.needs.map((n) => html`<span key=${n.name}>${n.name} <b>${amount(n)}</b></span>`)}</p>`}
        </div>`)}
      ${!found.length && html`<p class="muted">${rows.length ? 'Aucun blueprint ne correspond.' : data.scanned ? 'Aucun blueprint trouvé dans les journaux du jeu.' : 'Lecture des journaux du jeu…'}</p>`}
    </div>
    ${found.length > limit && html`<button class="mode" onClick=${() => setLimit(limit + STEP * 2)}>Afficher plus (${found.length - limit})</button>`}
    <div class="bp-row bp-end">
      <button class="mode" onClick=${() => connection.request('blueprintScan', {}, 'Relecture des journaux du jeu')}>Relire les journaux</button>
      <button class="mode" disabled=${data.list.loading} onClick=${() => connection.request('blueprintList', {})}>Actualiser la liste</button>
      <small class="muted">${full ? `Liste : Star Citizen Wiki, ${ago(data.list.updatedAt)}` : data.list.error ?? ''}</small>
    </div>`;
}
