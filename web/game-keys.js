// Settings › Touches et voix › Aide-mémoire: the keys the player changed in the game (read by the bridge, gamekeys.rs)
// and the game's default ones, to look up. Nothing here presses a key or changes the game.

import { h } from './vendor/preact.js';
import { useEffect, useMemo, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { keyLabel } from './keys.js';
import { Card } from './settings-parts.js';
import { DEFAULT_KEYS, differences, readable } from './game-keys-data.js';

const html = htm.bind(h);

const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** "~F4+PGUP / PGDN" → "Maintenir F4 + Page ↑ / Page ↓". */
const show = (keys) => {
  if (!keys) return 'Aucune touche';
  const held = keys.startsWith('~');
  const text = keys.replace('~', '').split(' / ').map((part) => part.split(' + ').map(keyLabel).join(' + ')).join(' / ');
  return held ? `Maintenir ${text}` : text;
};

/** The keys changed in the game, and those StarOS should change too. */
export function useGameKeys(connection, state) {
  const [game, setGame] = useState(null);
  const read = async (tapped) => {
    const reply = await connection.request('gameKeys', {}, null, !tapped);
    try { setGame(JSON.parse(reply.message)); } catch { setGame({ found: false, binds: [], others: 0 }); }
  };
  useEffect(() => { read(false); }, []);
  return { game, read, offers: game ? differences(game.binds, state.nav.settings, state.power?.settings) : [] };
}

/** One button per key StarOS still presses the old way. */
export const KeyOffers = ({ offers, onUse }) => offers.length > 0 && html`
  <${Card} wide title="À accorder avec StarOS" note="Tu as changé ces touches dans le jeu, mais StarOS presse encore l'ancienne. Vérifie avant d'accepter.">
    ${offers.map((o) => html`
      <div class="row setting" key=${o.label}>
        <span>${o.label}<small>StarOS : ${keyLabel(o.now)} · Jeu : ${keyLabel(o.keys)}</small></span>
        <button class="mode on" onClick=${() => onUse(o)}>Utiliser ${keyLabel(o.keys)}</button>
      </div>`)}
  <//>`;

export function GameKeys({ connection, state, onUse }) {
  const { game, read, offers } = useGameKeys(connection, state);
  const [query, setQuery] = useState('');
  const words = plain(query).split(/\s+/).filter(Boolean);
  const matches = (...texts) => words.every((w) => plain(texts.join(' ')).includes(w));
  const groups = useMemo(() => DEFAULT_KEYS
    .map(([name, list]) => [name, list.filter(([label, keys]) => matches(name, label, show(keys)))])
    .filter(([, list]) => list.length), [query]);
  const mine = (game?.binds ?? []).filter((b) => matches(readable(b.action), b.map, b.keys ? keyLabel(b.keys) : b.input));
  return html`
    <p class="set-intro">Les touches de Star Citizen, par défaut et changées par toi. Cette page ne presse rien et ne modifie pas le jeu ; les touches pressées par StarOS se règlent dans « Touches utilisées par StarOS ».</p>
    <div class="set-grid">
      <${KeyOffers} offers=${offers} onUse=${onUse} />
      <label class="cat-search gk-search"><${Icon} name="search" />
        <input type="search" placeholder="Rechercher une action ou une touche" aria-label="Rechercher une action ou une touche" autocomplete="off" autocorrect="off" spellcheck="false" value=${query} onInput=${(e) => setQuery(e.target.value)} />
        ${query && html`<button class="clear" aria-label="Effacer" onClick=${() => setQuery('')}>✕</button>`}
      </label>
      <${Card} wide title="Changées par toi" note=${!game ? 'Lecture des réglages du jeu…'
        : !game.channel ? "Dossier du jeu introuvable : indique-le dans la fenêtre StarOS du PC."
        : !game.found ? `Aucun raccourci personnel trouvé dans ${game.channel}.`
        : `Lu dans ${game.channel}, avec les noms internes du jeu${game.others ? ` ; joystick et manette non affichés (${game.others})` : ''}.`}>
        ${mine.length > 0 && html`<ul class="gk-list">${mine.map((b, i) => html`<li key=${i}><span>${readable(b.action)}</span><b>${b.keys ? keyLabel(b.keys) : b.input || 'Aucune touche'}</b></li>`)}</ul>`}
        ${game?.found && !mine.length && html`<p class="muted small">${query ? 'Rien ne correspond.' : 'Tu utilises les touches par défaut.'}</p>`}
        <button class="mode" onClick=${() => read(true)}>Relire</button>
      <//>
      ${groups.map(([name, list]) => html`
        <${Card} key=${name} title=${name}>
          <ul class="gk-list">${list.map(([label, keys]) => html`<li key=${label}><span>${label}</span><b class=${keys ? '' : 'muted'}>${show(keys)}</b></li>`)}</ul>
        <//>`)}
      ${!groups.length && html`<p class="muted">Aucune touche par défaut ne correspond.</p>`}
    </div>
    <p class="muted small">Touches par défaut du jeu sur clavier QWERTY, d'après le <a href="https://starcitizen.tools/Guide:Controls" target="_blank" rel="noopener noreferrer">Star Citizen Wiki</a> (page du 13 juillet 2026) : une mise à jour du jeu peut les avoir changées.</p>`;
}
