// The Groupe page: the members of the group in squadron, each in the ship they picked. StarOS never
// tells the others what is flown: the player picks what the group sees, tap by tap. When another ship
// is boarded, a reminder shows on this device only.

import { h } from './vendor/preact.js';
import { useEffect, useMemo, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { baseShip, modelFor, shipWords } from './models.js';
import { Portal } from './nav.js';
import { MeetRow } from './meet.js';
import { pending } from './online.js';
import { WhereRows, placeOf } from './whereabouts.js';
import { SHIPS } from './ships-data.js';

const html = htm.bind(h);
const compact = (text) => (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const words = (name) => shipWords(name).sort().join(' ');
const LIST = SHIPS.map(([name, length]) => ({ name, length, key: compact(name), words: words(name) }));

/** The ship of the list that has this name: "Asgard" → Anvil Asgard, "Corsair PYAM Exec" → Drake Corsair. */
function known(given, maker = '') {
  const name = LIST.some((s) => s.key === compact(given)) ? given : baseShip(given);
  const key = compact(name), full = compact(maker) + key;
  if (key.length < 3) return null;
  return LIST.find((s) => s.key === key || s.key === full)
    ?? LIST.find((s) => s.words === words(name))
    ?? LIST.filter((s) => s.key.endsWith(key)).sort((a, b) => a.key.length - b.key.length)[0]
    ?? LIST.filter((s) => key.endsWith(s.key)).sort((a, b) => b.key.length - a.key.length)[0] ?? null;
}
/** Whether two names are the same ship, however the game and the list write it. */
const same = (a, b) => { const [x, y] = [a, b].map((n) => known(n)?.key ?? compact(n)); return x === y; };
const fullName = (ship) => known(ship.name, ship.manufacturer)?.name ?? ship.name.slice(0, 60);

const shipOf = (m) => (m?.aboard?.in === 'ship' ? m.aboard.name : null);

/** What a member shows, in words. */
function whereText(m, members) {
  if (shipOf(m)) return shipOf(m);
  if (m?.aboard?.in === 'crew') return `À bord avec ${members.find((p) => p.id === m.aboard.player)?.name}`;
  return m?.aboard?.in === 'foot' ? 'À pied' : null;
}

const showShip = (connection, aboard, done) => connection.request('squadShow', { aboard }, done);

// MARK: - The page

export function SquadPage({ connection, state, picking, onPick, onSettings, onMap }) {
  const { online } = state, group = online?.group;
  if (!group) return html`<${Alone} online=${online} onSettings=${onSettings} />`;
  const members = group.members, me = members.find((m) => m.id === online.me.id);
  // In front: the ship this player is in.
  const mine = shipOf(me) ? me.id : me?.aboard?.player;
  const pilots = members.filter(shipOf).sort((a, b) => (b.id === mine) - (a.id === mine));
  const others = members.filter((m) => m !== me && !shipOf(m) && m.aboard?.in !== 'crew');
  const lit = members.filter((m) => m.online).length, asks = pending(online);
  return html`
    <section class="viewport sq">
      ${pilots.length > 0 && html`<${Formation} pilots=${pilots} members=${members} mine=${mine} me=${me} onPick=${() => onPick(true)} />`}
      <header class="sq-head">
        <div><small>Escadre</small><h1>${group.name}</h1>
          <p>${online.connected ? html`<b>${lit} en ligne</b>` : html`<b class="orange">Liaison coupée</b>`} · ${members.length > 1 ? `${members.length} joueurs` : '1 joueur'}</p></div>
        <button class="mode" onClick=${onSettings}><span class="wide-only">Réglages du groupe</span><span class="tall-only">Réglages</span>${asks > 0 && html`<em>${asks}</em>`}</button>
      </header>
      ${!pilots.length && html`<div class="sq-empty"><${Icon} name="ship" /><p>Personne n'affiche encore de vaisseau. Choisis le tien pour former l'escadre.</p></div>`}
      <footer class="sq-foot">
        <div class="sq-out">${others.map((m) => html`
          <div key=${m.id}><i class="grp-dot ${m.online ? 'on' : ''}"></i>${m.name}<small>${!m.online ? 'Hors ligne' : m.aboard ? 'À pied' : 'Sans vaisseau'}</small></div>`)}</div>
        <div class="sq-right"><${WhereRows} state=${state} connection=${connection} onMap=${onMap} /><${MeetRow} state=${state} connection=${connection} onMap=${onMap} />
        <div class="sq-mine">
          <span><small>${me?.aboard?.in === 'crew' ? 'Ta place' : 'Ton vaisseau'}</small><b>${whereText(me, members) ?? 'Aucun affiché'}</b></span>
          <button class="mode on" disabled=${!online.connected} onClick=${() => onPick(true)}>${me?.aboard ? 'Changer' : 'Choisir'}</button>
        </div></div>
      </footer>
      ${picking && html`<${Picker} connection=${connection} fleet=${state.fleet} members=${members} me=${me} onClose=${() => onPick(false)} />`}
    </section>`;
}

/** No group yet: how to get one. */
function Alone({ online, onSettings }) {
  const [title, text, button] = !online ? ['Connexion au PC…']
    : !online.usable ? ['Serveur StarOS coupé', "L'escadre passe par le serveur StarOS. Tu peux le rallumer dans les réglages.", 'Ouvrir les réglages']
    : !online.me ? (online.profile ? [online.error ?? 'Connexion au serveur StarOS…', null, 'Ouvrir les réglages']
      : ['Forme ton escadre', 'Choisis un pseudo, ajoute tes amis et créez un groupe : vos vaisseaux voleront ici en formation.', 'Créer mon profil'])
    : pending(online) ? ['On t\'attend', 'Une demande d\'ami ou une invitation à un groupe attend ta réponse.', 'Voir les demandes']
    : ['Forme ton escadre', 'Crée un groupe et invite tes amis : vos vaisseaux voleront ici en formation.', 'Créer ou rejoindre un groupe'];
  return html`
    <section class="viewport sq">
      <div class="sq-empty"><${Icon} name="group" /><h1>${title}</h1>${text && html`<p>${text}</p>`}
        ${button && html`<button class="mode on" onClick=${onSettings}>${button}</button>`}</div>
    </section>`;
}

/** The ships and the names under them. */
function Formation({ pilots, members, mine, me, onPick }) {
  const host = useRef(null), labels = useRef(new Map()), scene = useRef(null);
  const [failed, setFailed] = useState(false);
  // What the drawing depends on: the views come often, mostly for something else.
  const list = pilots.map((m) => ({ id: m.id, name: shipOf(m), ghost: !m.online, me: m.id === mine }));
  const key = JSON.stringify(list);
  useEffect(() => {
    let gone = false;
    import('./squad3d.js').then(({ SquadScene }) => {
      if (gone) return;
      scene.current = new SquadScene(host.current, (id) => labels.current.get(id));
      draw();
    }).catch((error) => { console.error(error); if (!gone) setFailed(true); });
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, []);
  const latest = useRef(list);
  latest.current = list;
  const draw = async () => {
    const asked = latest.current;
    const ships = await Promise.all(asked.map(async (s) => ({ ...s, length: known(s.name)?.length ?? 30, model: await modelFor({ name: known(s.name)?.name ?? s.name }) })));
    if (latest.current === asked || JSON.stringify(latest.current) === JSON.stringify(asked)) scene.current?.show(ships);
  };
  useEffect(() => { if (scene.current) draw(); }, [key]);
  return html`
    <div class="canvas ${failed ? 'failed' : ''} ${pilots.length > 6 ? 'many' : ''}" ref=${host}>
      ${pilots.map((m) => {
        const crew = members.filter((p) => p.aboard?.in === 'crew' && p.aboard.player === m.id).map((p) => (p === me ? 'toi' : p.name));
        const text = html`<b>${m.name}${m === me ? ' · toi' : ''}</b><span>${shipOf(m)}</span>${crew.length > 0 && html`<i>Avec ${crew.join(', ')} à bord</i>`}${placeOf(m) && html`<i>${placeOf(m).going ? '→ ' : ''}${placeOf(m).name}</i>`}${!m.online && html`<i>Hors ligne</i>`}`;
        const props = { key: m.id, ref: (el) => (el ? labels.current.set(m.id, el) : labels.current.delete(m.id)), class: `sq-tag ${m.id === mine ? 'me' : ''} ${m.online ? '' : 'off'}` };
        return m === me ? html`<button ...${props} onClick=${onPick}>${text}</button>` : html`<div ...${props}>${text}</div>`;
      })}
    </div>`;
}

// MARK: - Picking

function Picker({ connection, fleet, members, me, onClose }) {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const show = async (aboard, done) => {
    setBusy(true);
    const reply = await showShip(connection, aboard, done);
    setBusy(false);
    if (reply?.outcome === 'ok') onClose();
  };
  const now = shipOf(me);
  const found = useMemo(() => {
    const words = query.split(/\s+/).map(compact).filter(Boolean);
    return words.length ? LIST.filter((s) => words.every((w) => s.key.includes(w))).slice(0, 8) : [];
  }, [query]);
  const typed = query.trim().replace(/\s+/g, ' ');
  const row = (name, note, on, action, tag) => html`
    <button class="sq-row ${on ? 'on' : ''}" key=${name} disabled=${busy} onClick=${action}><span>${name}${note && html`<small>${note}</small>`}</span><em>${on ? '✓ Affiché' : tag}</em></button>`;
  const ship = (name, note) => row(name, note, !!now && same(now, name), () => show({ in: 'ship', name }, `${name} affiché dans l'escadre`));
  const mine = [...new Map((fleet?.ships ?? []).map((s) => [fullName(s), s])).entries()];
  const hosts = members.filter((m) => m !== me && shipOf(m));
  return html`
    <${Portal}>
      <div class="sq-pick" onClick=${(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div class="sq-sheet" role="dialog" aria-modal="true" aria-label="Ton vaisseau">
          <header><h2>Ton vaisseau</h2><button class="close" aria-label="Fermer" onClick=${onClose}>✕</button></header>
          <p class="muted small">Ton groupe voit ce que tu choisis ici, rien d'autre.</p>
          ${now && !mine.some(([name]) => same(name, now)) && ship(now)}
          ${mine.length > 0 && html`<h3>Dans ton hangar</h3>${mine.map(([name, s]) => ship(name, s.nickname))}`}
          <h3>${mine.length ? 'Un autre vaisseau' : 'Choisir un vaisseau'}</h3>
          <label class="cat-search"><${Icon} name="search" />
            <input type="search" value=${query} placeholder="Chercher un vaisseau…" aria-label="Chercher un vaisseau" maxlength="60" autocomplete="off" autocorrect="off" spellcheck=${false} onInput=${(e) => setQuery(e.target.value)} /></label>
          ${found.map((s) => ship(s.name))}
          ${typed.length > 2 && !found.length && row(typed, "Absent de la liste : il s'affichera en silhouette", false, () => show({ in: 'ship', name: typed }, `${typed} affiché dans l'escadre`), 'Afficher')}
          ${hosts.length > 0 && html`<h3>À bord d'un autre</h3>${hosts.map((m) => row(m.name, shipOf(m), me?.aboard?.player === m.id, () => show({ in: 'crew', player: m.id }, `À bord avec ${m.name}`), 'Monter à bord'))}`}
          <div class="sq-two">
            <button class="mode ${me?.aboard?.in === 'foot' ? 'on' : ''}" disabled=${busy} onClick=${() => show({ in: 'foot' }, 'Tu es affiché à pied')}>Je suis à pied</button>
            <button class="mode" disabled=${busy || !me?.aboard} onClick=${() => show(null, "Tu n'affiches plus rien")}>Ne rien afficher</button>
          </div>
        </div>
      </div>
    <//>`;
}

// MARK: - The reminder

const ASKED = 'staros.squadAsked';

/** On this device only: another ship is flown than the one the group sees. The player picks what to show. */
export function SquadReminder({ state, wait, open, onPick }) {
  const { online, snapshot } = state, group = online?.group;
  const [asked, setAsked] = useState(() => localStorage.getItem(ASKED) ?? '');
  const flown = snapshot?.vehicle, id = flown?.className || flown?.name || '';
  const me = group?.members.find((m) => m.id === online.me.id), shown = shipOf(me);
  const right = !!shown && !!flown && same(shown, flown.name);
  const answered = (key) => {
    try { localStorage.setItem(ASKED, key); } catch { /* private browsing */ }
    setAsked(key);
  };
  // What is picked while this ship is flown is the player's answer for it.
  const choice = JSON.stringify(me?.aboard ?? null), before = useRef(null);
  useEffect(() => {
    if (!group || !id) return;
    if (right && asked) answered('');
    else if (before.current !== null && before.current !== choice) answered(id);
    before.current = choice;
  }, [choice, right, id, !!group]);
  if (!group || !online.connected || !flown || right || wait || asked === id) return null;
  const text = whereText(me, group.members);
  if (open && !text) return null; // the page already offers it
  return html`
    <section class="place-ask" role="dialog" aria-label="Escadre">
      <header>
        <${Icon} name="group" />
        <div><small>Escadre · ${group.name}</small><b>${text ? 'Tu as changé de vaisseau ?' : 'Montrer ton vaisseau au groupe ?'}</b></div>
        <button class="close" aria-label="Laisser" onClick=${() => answered(id)}>✕</button>
      </header>
      <p>${text ? html`Ton groupe te voit encore ainsi : <b>${text}</b>.` : "Ton groupe ne voit pas encore ton vaisseau."} Rien n'est envoyé sans ton appui.</p>
      <footer>
        <button class="mode" onClick=${() => answered(id)}>${text ? 'Laisser' : 'Non merci'}</button>
        <button class="mode on" onClick=${() => { answered(id); onPick(); }}>Choisir mon vaisseau</button>
      </footer>
    </section>`;
}
