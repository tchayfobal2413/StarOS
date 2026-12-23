// The StarOS server: friends and groups, and the map players share. The relay does the talking
// (bridge/src/online.rs); in a group it shows the group's Hathor site and executive hangar in place
// of the player's own, so the pages of the activities work the same.

import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { Portal } from './nav.js';
import { Card, Switch } from './settings-parts.js';
import { STEPS } from './hathor.js';
import { EXEC, PARTS } from './activities-data.js';

const html = htm.bind(h);
const people = (n) => `${n} ${n > 1 ? 'joueurs' : 'joueur'}`;

// MARK: - What the others do

/** "exec/board-3" → "tablette 3": what a tick or a timer is about. */
function stepName(key) {
  const id = key.slice(key.indexOf('/') + 1);
  const board = /^board-(\d)$/.exec(id);
  if (board) return `tablette ${board[1]}`;
  for (const part of PARTS) {
    const step = part.steps?.find(([s]) => s === id), timer = part.timers?.find((t) => t.id === id);
    if (step || timer) return step ? step[1] : timer.name;
  }
  return id;
}

/** The last tap of the group, in words. */
export function tapText({ name, op }) {
  const what = {
    hathorStep: () => `${STEPS[op.step]?.label} ${op.done ? 'fait' : 'décoché'}`,
    hathorFire: () => 'laser tiré, minuteur lancé',
    hathorReset: () => 'Hathor remis à zéro',
    hathorSettings: () => 'réglages du site Hathor changés',
    step: () => `${stepName(op.key)} · ${op.done ? 'fait' : 'décoché'}`,
    timer: () => `${stepName(op.key)} · minuteur ${op.ago == null ? 'arrêté' : 'lancé'}`,
    reset: () => `${EXEC.name} remis à zéro`,
  }[op.op];
  return what ? `${name} : ${what()}` : null;
}

/** Tells what another member just ticked, and asks about an invitation. */
export function GroupNews({ state, connection }) {
  const online = state.online, group = online?.group;
  const seen = useRef(null);
  const [later, setLater] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const before = seen.current;
    seen.current = group ? { id: group.id, revision: group.revision } : null;
    if (!group?.last || before?.id !== group.id || group.revision <= before.revision || group.last.by === online.me.id) return;
    const text = tapText(group.last);
    if (text) connection.showFeedback(text, false);
  }, [group?.id, group?.revision]);
  const invite = !group && online?.invites?.find((i) => !later.includes(i.team));
  if (!invite) return null;
  const answer = async (type, done) => { setBusy(true); await connection.request(type, { team: invite.team }, done); setBusy(false); };
  return html`
    <section class="place-ask" role="dialog" aria-label="Invitation dans un groupe">
      <header>
        <${Icon} name="group" />
        <div><small>${invite.by} t'invite dans son groupe</small><b>${invite.name}</b></div>
        <button class="close" aria-label="Plus tard" onClick=${() => setLater([...later, invite.team])}>✕</button>
      </header>
      <p>Vous cocherez les étapes de Hathor et du hangar exécutif ensemble. Ta propre avancée t'attend quand tu quittes le groupe.</p>
      <footer>
        <button class="mode" disabled=${busy} onClick=${() => answer('inviteDecline', 'Invitation refusée')}>Refuser</button>
        <button class="mode on" disabled=${busy} onClick=${() => answer('inviteAccept', `Tu as rejoint ${invite.name}`)}>Rejoindre</button>
      </footer>
    </section>`;
}

/** The group, at the head of an activity: whose ticks these are. */
export function GroupChip({ online, onOpen }) {
  const group = online?.group;
  if (!group) return null;
  const others = group.members.filter((m) => m.online).length;
  const late = !online.connected;
  return html`
    <button class="grp-chip ${late ? 'late' : ''}" onClick=${onOpen}>
      <${Icon} name="group" /><b>${group.name}</b>
      <span>${late ? (online.waiting ? `Hors ligne · ${online.waiting} à envoyer` : 'Hors ligne') : `${others} / ${group.members.length} en ligne`}</span>
    </button>`;
}

/** In the menu of the activities: the group, or the way to one. */
export function GroupRow({ online, onOpen }) {
  if (!online) return null;
  const group = online.group;
  return html`
    <button class="grp-row" onClick=${onOpen}>
      <${Icon} name="group" />
      <span>${group ? html`<b>${group.name}</b><small>${group.members.map((m) => m.name).join(', ')}</small>`
        : html`<b>Jouer en groupe</b><small>Cochez les étapes et suivez les minuteurs ensemble</small>`}</span>
      <i>›</i>
    </button>`;
}

// MARK: - The first time

const WELCOMED = 'staros.welcomed';

/** Whether to welcome the player: the first time StarOS is opened without a profile, once the server answers. */
export function useWelcome(online) {
  const [open, setOpen] = useState(false);
  const fresh = !!online?.usable && !online.profile && online.map.ready && !online.map.error;
  useEffect(() => { if (fresh && !localStorage.getItem(WELCOMED)) setOpen(true); }, [fresh]);
  return [open, () => {
    try { localStorage.setItem(WELCOMED, '1'); } catch { /* private browsing */ }
    setOpen(false);
  }];
}

/** A name, then friends. Both can wait: the Groupe page has the same. */
export function Welcome({ online, connection, onClose, onGroup }) {
  const [back, setBack] = useState(false);
  const send = (type, payload, done) => connection.request(type, payload, done);
  const named = online.profile;
  return html`
    <${Portal}>
      <div class="modal-backdrop">
        <div class="modal grp-welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
          <div class="modal-head">
            <h2 id="welcome-title"><${Icon} name="group" /> Bienvenue dans StarOS</h2>
            <button class="close" aria-label="Plus tard" onClick=${onClose}>✕</button>
          </div>
          <ol class="stepper">
            ${['Ton pseudo', 'Tes amis'].map((label, i) => html`
              <li class=${i === +named ? 'current' : i < +named ? 'done' : ''}><span>${i < +named ? '✓' : i + 1}</span><small>${label}</small></li>`)}
          </ol>
          ${!named ? html`
            <p>Choisis un pseudo pour jouer avec tes amis : vous cocherez les étapes de Hathor et du hangar exécutif ensemble. Ni mot de passe, ni compte RSI.</p>
            ${back ? html`<${RestoreField} send=${send} />` : html`<${NameField} send=${send} />`}`
          : online.me ? html`<p>Donne ton code à tes amis, ou entre le leur. Ils reçoivent ta demande dans StarOS.</p><${Friends} online=${online} send=${send} />`
          : html`<p class="muted">${online.error ?? 'Connexion au serveur StarOS…'}</p>`}
          <div class="modal-foot compact">
            ${named ? html`
              <button class="mode" onClick=${() => { onClose(); onGroup(); }}>Créer un groupe</button>
              <button class="mode on" onClick=${onClose}>Terminer</button>` : html`
              <button class="mode" onClick=${() => setBack(!back)}>${back ? 'Choisir un pseudo' : "J'ai déjà un profil"}</button>
              <button class="mode" onClick=${onClose}>Plus tard</button>`}
          </div>
        </div>
      </div>
    <//>`;
}

const NameField = ({ send }) => html`<${Field} label="Pseudo" button="Créer" placeholder="Ton pseudo" onSend=${(name) => send('profileCreate', { name }, 'Profil créé')} />`;
const RestoreField = ({ send }) => html`<${Field} label="Déjà un profil sur un autre PC\u00a0?" button="Retrouver" placeholder="Code de secours" max=${40} code onSend=${(key) => send('profileRestore', { key }, 'Profil retrouvé')} />`;

// MARK: - The page

/** A text to type and a button. `keep`: shows what is saved, instead of emptying once sent. */
function Field({ label, hint, button, value = '', placeholder, max = 24, code = false, keep = false, onSend }) {
  const [text, setText] = useState(value);
  const [busy, setBusy] = useState(false);
  useEffect(() => setText(value), [value]);
  const send = async (e) => {
    e.preventDefault();
    e.target.querySelector('input').blur();
    setBusy(true);
    const reply = await onSend(text.trim());
    setBusy(false);
    if (reply?.outcome === 'ok' && !keep) setText('');
  };
  return html`
    <form class="grp-field" onSubmit=${send}>
      <label><span>${label}</span>
        <input class=${code ? 'code' : ''} value=${text} placeholder=${placeholder} maxlength=${max} autocomplete="off" autocorrect="off" spellcheck=${false}
               autocapitalize=${code ? 'characters' : 'off'} onInput=${(e) => setText(e.target.value)} /></label>
      <button class="mode on" disabled=${busy || !text.trim() || text.trim() === value}>${button}</button>
      ${hint && html`<small>${hint}</small>`}
    </form>`;
}

/** Asks again before doing it. */
function Sure({ label, sure, children, onDo }) {
  const [asking, setAsking] = useState(false);
  return html`
    ${asking && html`<p class="warning">${children}</p>`}
    <div class="bug-actions">
      ${asking && html`<button class="mode" onClick=${() => setAsking(false)}>Annuler</button>`}
      <button class="mode danger" onClick=${() => { if (asking) onDo(); setAsking(!asking); }}>${asking ? sure : label}</button>
    </div>`;
}

function Person({ person, note, children }) {
  return html`<div class="set-item" key=${person.id}><i class="grp-dot ${person.online ? 'on' : ''}"></i>
    <span>${person.name}<small>${note ?? (person.online ? 'En ligne' : 'Hors ligne')}</small></span>${children}</div>`;
}

/** What waits for an answer: shown on the tab. */
export const pending = (online) => (online?.asks?.length ?? 0) + (online?.group ? 0 : online?.invites?.length ?? 0);

/** The Groupe page: the group, the friends, the profile and the server. */
export function GroupPage({ connection, state: { online }, onClose }) {
  return html`
    <section class="settings">
      <div class="set-body">
        <header><h1>Groupe</h1><button class="close" aria-label="Fermer la page Groupe" onClick=${onClose}>✕</button></header>
        ${online ? html`<${Cards} connection=${connection} online=${online} />` : html`<p class="muted">Connexion au relais…</p>`}
      </div>
    </section>`;
}

function Cards({ connection, online }) {
  const send = (type, payload, done) => connection.request(type, payload, done);
  return html`
    <div class="set-grid">
      ${online.usable && (online.me ? html`
        <${GroupSettings} online=${online} send=${send} />
        <${FriendSettings} online=${online} send=${send} />
        <${ProfileSettings} online=${online} send=${send} />`
        : online.profile ? html`<${Card} title="Mon profil"><p class="muted small">${online.error ?? 'Connexion au serveur StarOS…'}</p><${Forget} send=${send} /><//>`
        : html`<${NewProfile} send=${send} />`)}
      <${ServerSettings} online=${online} send=${send} />
    </div>`;
}

function NewProfile({ send }) {
  return html`
    <${Card} title="Créer mon profil" note="Un pseudo suffit : ni mot de passe, ni compte RSI. Il sert à ajouter tes amis et à jouer en groupe.">
      <${NameField} send=${send} />
      <${RestoreField} send=${send} />
    <//>`;
}

function GroupSettings({ online, send }) {
  const { group, me, friends } = online;
  if (!group) return html`
    <${Card} title="Groupe" note="Dès qu'un membre coche un PAF, une tablette ou lance un minuteur, c'est fait chez tous les autres. Rien n'est envoyé au jeu.">
      ${online.invites.map((i) => html`
        <div class="set-item" key=${i.team}><span>${i.name}<small>Invitation de ${i.by}</small></span>
          <button class="mode wide-btn" onClick=${() => send('inviteDecline', { team: i.team }, 'Invitation refusée')}>Refuser</button>
          <button class="mode on wide-btn" onClick=${() => send('inviteAccept', { team: i.team }, `Tu as rejoint ${i.name}`)}>Rejoindre</button></div>`)}
      <${Field} label="Créer un groupe" button="Créer" placeholder="Nom du groupe" hint="Il démarre avec ce que tu as déjà coché." onSend=${(name) => send('groupCreate', { name }, 'Groupe créé')} />
      <${Field} label="Rejoindre avec un code" button="Rejoindre" placeholder="ABCD-EFGH" max=${12} code onSend=${(code) => send('groupJoin', { code }, 'Groupe rejoint')} />
    <//>`;
  const outside = friends.filter((f) => !group.members.some((m) => m.id === f.id));
  return html`
    <${Card} title=${`Groupe · ${group.name}`} note=${`${people(group.members.length)}. Les étapes et les minuteurs de Hathor et du hangar exécutif sont communs.`}>
      <div class="grp-list">${group.members.map((m) => html`
        <${Person} person=${m} note=${[m.id === me.id && 'Toi', m.id === group.owner && 'Chef du groupe'].filter(Boolean).join(' · ') || undefined}>
          ${group.owner === me.id && m.id !== me.id && html`<button class="mode wide-btn" onClick=${() => send('groupRemove', { player: m.id }, `${m.name} retiré du groupe`)}>Retirer</button>`}
        <//>`)}</div>
      ${outside.length > 0 && html`<h3>Inviter</h3><div class="grp-list">${outside.map((f) => html`
        <${Person} person=${f}><button class="mode wide-btn" onClick=${() => send('groupInvite', { player: f.id }, `Invitation envoyée à ${f.name}`)}>Inviter</button><//>`)}</div>`}
      <div class="row setting"><span>Code du groupe</span><b class="grp-code">${group.code}</b></div>
      <${Sure} label="Quitter le groupe" sure="Quitter" onDo=${() => send('groupLeave', {}, 'Tu as quitté le groupe')}>
        Tu retrouveras ton suivi d'avant le groupe.${group.members.length === 1 ? ' Tu es seul dedans : il sera supprimé.' : ''}<//>
    <//>`;
}

const FriendSettings = (props) => html`<${Card} title="Amis"><${Friends} ...${props} /><//>`;

/** The player's code to give, the field for a friend's, and who is a friend or about to be. */
function Friends({ online: { me, friends, asks, sent }, send }) {
  const [dropping, setDropping] = useState(null);
  return html`
      <div class="row setting"><span>Mon code ami</span><b class="grp-code">${me.code}</b></div>
      <${Field} label="Ajouter un ami" button="Ajouter" placeholder="Son code ami" max=${12} code onSend=${(code) => send('friendAdd', { code }, 'Demande envoyée')} />
      <div class="grp-list">
        ${asks.map((p) => html`<${Person} person=${p} note="Veut être ton ami">
          <button class="mode wide-btn" onClick=${() => send('friendRemove', { player: p.id }, 'Demande refusée')}>Refuser</button>
          <button class="mode on wide-btn" onClick=${() => send('friendAccept', { player: p.id }, `${p.name} est ton ami`)}>Accepter</button><//>`)}
        ${friends.map((p) => html`<${Person} person=${p}>
          <button class="mode place-drop ${dropping === p.id ? 'wide-btn' : ''}" aria-label=${`Retirer ${p.name}`} onClick=${() => { if (dropping === p.id) send('friendRemove', { player: p.id }, `${p.name} retiré`); setDropping(dropping === p.id ? null : p.id); }}>
            ${dropping === p.id ? 'Retirer ?' : html`<${Icon} name="trash" />`}</button><//>`)}
        ${sent.map((p) => html`<${Person} person=${p} note="N'a pas encore répondu">
          <button class="mode wide-btn" onClick=${() => send('friendRemove', { player: p.id }, 'Demande annulée')}>Annuler</button><//>`)}
      </div>`;
}

function Forget({ send }) {
  return html`<${Sure} label="Supprimer mon profil" sure="Supprimer" onDo=${() => send('profileDelete', {}, 'Profil supprimé')}>
    Ton pseudo, tes amis et ton groupe seront effacés du serveur. C'est définitif.<//>`;
}

function ProfileSettings({ online, send }) {
  const [key, setKey] = useState(null);
  return html`
    <${Card} title="Mon profil" note="Tes amis et ton groupe voient ton pseudo et si StarOS est ouvert. Jamais ta position, ton vaisseau ni ton compte RSI.">
      <${Field} label="Pseudo" keep button="Changer" value=${online.me.name} onSend=${(name) => send('profileRename', { name }, 'Pseudo changé')} />
      ${key ? html`<div class="set-field"><span>Code de secours<small>Note-le et ne le donne à personne : il ouvre ton profil sur un autre PC.</small></span><b class="grp-code key">${key}</b></div>`
        : html`<button class="mode" onClick=${async () => { const reply = await send('profileKey', {}); if (reply?.outcome === 'ok') setKey(reply.message); }}>Voir mon code de secours</button>`}
      <${Forget} send=${send} />
    <//>`;
}

function ServerSettings({ online, send }) {
  const map = online.map;
  const save = (change) => send('onlineSettings', { server: online.server, off: online.off, ...change }, 'Réglage enregistré');
  const address = online.server || online.default;
  const link = online.error ?? (online.connected ? 'Connecté' : online.profile ? 'Connexion…' : null);
  return html`
    <${Card} title="Serveur StarOS" note=${address ? "Il réunit la carte partagée, les amis et les groupes. StarOS marche aussi sans lui." : "Aucun serveur pour l'instant : colle l'adresse que l'on t'a donnée. StarOS marche aussi sans lui."}>
      ${address && html`<${Switch} label="Utiliser le serveur" on=${!online.off} onChange=${(on) => save({ off: !on })} />`}
      ${online.usable && html`
        ${link && html`<div class="row setting"><span>Liaison</span><b class=${online.connected && !online.error ? 'green-text' : 'orange'}>${link}</b></div>`}
        <div class="row setting"><span>Carte partagée</span><b class=${map.error ? 'orange' : ''}>${map.error ?? (map.ready ? `${map.count} ${map.count > 1 ? 'lieux' : 'lieu'}` : 'Chargement…')}</b></div>`}
      <${Field} label="Adresse" keep button="Utiliser" value=${address} placeholder="https://…" max=${200} onSend=${(server) => save({ server })} />
      ${online.usable && html`<p class="muted small"><a href=${`${address}/privacy`} target="_blank" rel="noopener noreferrer">Ce que le serveur garde</a></p>`}
    <//>`;
}
