// How the game runs: its server, the connection, this PC. Tells which one is to blame when it lags. The game
// sends these figures only once « Game Telemetry Debug Info » is on in its options, off by default.

import { h } from './vendor/preact.js';
import { useRef } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Card } from './settings-parts.js';

const html = htm.bind(h);

/** The figures by what they tell: [key, name, unit, orange from, red from]; `low`: the lower the worse. */
const PARTS = {
  server: [['fps', 'Images par seconde du serveur', 'FPS', 18, 10, 'low']],
  link: [['ping', 'Ping', 'ms', 150, 250], ['loss', 'Paquets perdus', '%', 1.5, 5]],
  pc: [['pcFps', 'Images par seconde du jeu', 'FPS', 40, 25, 'low']],
};
const LEVELS = ['green', 'orange', 'red'];

const grade = (value, [, , , warn, bad, low]) => {
  if (value == null) return null;
  const over = (limit) => (low ? value < limit : value > limit);
  return over(bad) ? 2 : over(warn) ? 1 : 0;
};
const worst = (server, part) => PARTS[part].reduce((n, row) => Math.max(n, grade(server[row[0]], row) ?? 0), 0);

/** { part, level }: the one that slows the game most; the server first, as it slows everyone. */
export function verdict(server) {
  const parts = Object.keys(PARTS).map((part) => ({ part, level: worst(server, part) }));
  return parts.reduce((a, b) => (b.level > a.level ? b : a));
}

const SAMPLES = 8;
/** The figures over the last seconds, the middle ones: a single bad second is no news. */
export class Steady {
  constructor() { this.list = []; this.last = 0; }
  feed(server, now) {
    if (!server) { this.list = []; return null; }
    if (server.shard !== this.list.at(-1)?.shard) this.list = [];
    if (now - this.last > 900 || !this.list.length) { this.list = [...this.list.slice(1 - SAMPLES), server]; this.last = now; }
    const middle = (key) => {
      const values = this.list.map((s) => s[key]).filter((v) => v != null).sort((a, b) => a - b);
      return values.length ? values[Math.floor(values.length / 2)] : null;
    };
    return { ...server, ...Object.fromEntries(['fps', 'ping', 'loss', 'pcFps', 'worstMs'].map((k) => [k, middle(k)])) };
  }
}

/** To be used once, by the app. */
export function useServerHealth(snapshot) {
  const steady = useRef(null), seen = useRef({});
  steady.current ??= new Steady();
  if (seen.current.snapshot !== snapshot) seen.current = { snapshot, server: steady.current.feed(snapshot?.server, performance.now()) };
  return seen.current.server;
}

const show = (value, unit) => (value == null ? '—' : `${Math.round(value * (unit === '%' ? 10 : 1)) / (unit === '%' ? 10 : 1)} ${unit}`);

/** In the top bar, when the game sends something. */
export function ServerChip({ server, onOpen }) {
  const [name, value, unit] = server?.fps != null ? ['Serveur', server.fps, 'FPS'] : server?.ping != null ? ['Ping', server.ping, 'ms'] : [];
  if (!name) return null;
  const { level } = verdict(server);
  return html`<button class="srv ${LEVELS[level]}" title="État du serveur" onClick=${onOpen}><i></i><span>${name}</span><b>${Math.round(value)}</b><small>${unit}</small></button>`;
}

const SAID = {
  server: ['Le serveur du jeu ralentit un peu', 'Le serveur du jeu rame', "Portes, ennemis et inventaire répondent en retard pour tout le monde. Changer de serveur peut aider : quitte vers le menu, puis reviens."],
  link: ['Ta connexion est un peu lente', 'Ta connexion est mauvaise', 'Regarde si un téléchargement tourne chez toi, et préfère un câble au Wi-Fi.'],
  pc: ['Ton PC peine un peu', 'Ton PC peine', 'Le serveur et la connexion vont bien. Baisse la qualité graphique ou ferme des programmes.'],
};
const NAMES = { server: 'Serveur du jeu', link: 'Ta connexion', pc: 'Ton PC' };

/** Réglages › Aide et à propos › État du serveur. */
export function ServerPage({ state }) {
  const server = state.server;
  if (!server) {
    return html`
      <p class="set-intro">StarOS peut dire si le jeu ralentit à cause du serveur, de ta connexion ou de ton PC. Le jeu n'envoie rien de cela pour l'instant.</p>
      <${Card} title="À activer dans le jeu" note="Une seule fois. Le jeu garde ce réglage.">
        <ol class="srv-steps">
          <li>Dans Star Citizen, ouvre les options, puis l'onglet qui contient <b>Game Telemetry</b> (Comms, FOIP, VR & Head Tracking).</li>
          <li>Passe <b>Game Telemetry Debug Info</b> sur <b>Yes</b>.</li>
          <li>Reviens en jeu : l'état du serveur s'affiche en haut de StarOS.</li>
        </ol>
      <//>`;
  }
  const { part, level } = verdict(server);
  return html`
    <div class="srv-say ${LEVELS[level]}"><i></i><span><b>${level ? SAID[part][level - 1] : 'Tout va bien'}</b><small>${level ? SAID[part][2] : "Ni le serveur, ni ta connexion, ni ton PC ne ralentit le jeu."}</small></span></div>
    <div class="set-grid">
      ${Object.entries(PARTS).map(([id, rows]) => html`
        <${Card} key=${id} title=${NAMES[id]}>
          ${rows.map((row) => html`<div class="row setting" key=${row[0]}><span>${row[1]}</span><b class=${LEVELS[grade(server[row[0]], row)] ?? ''}>${show(server[row[0]], row[2])}</b></div>`)}
          ${id === 'server' && server.worstMs != null && html`<div class="row setting"><span>Plus longue image</span><b>${show(server.worstMs, 'ms')}</b></div>`}
        <//>`)}
      <${Card} title="Shard" note="Le monde où tu joues. Compare ce nom avec celui de tes amis pour savoir si vous pouvez vous voir. StarOS ne l'envoie à personne.">
        <p class="srv-shard">${server.shard ?? 'Inconnu'}</p>
      <//>
    </div>`;
}
