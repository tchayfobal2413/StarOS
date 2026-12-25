// The mining, one of the activities: what a scanned rock is, from the signature the bridge reads on the game's screen.
// The HUD shows one rock's signature × the rocks in the cluster (4 Iron rocks: 4 × 4270 = 17 080), so
// each value is decoded back to a rock type and a count with the wiki's table (/mining.json, see
// bridge/src/mining.rs). Where to sell or refine comes from UEX, asked through the bridge.

import { h } from './vendor/preact.js';
import { useEffect, useMemo, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { Icon } from './icons.js';
import { LOCALE } from './i18n.js';

const html = htm.bind(h);

// MARK: - Table and decoding

let tablePromise = null;
let tableStamp = null;

/** The signature table, fetched again when the bridge downloads a newer one. */
export function useMiningTable(updatedAt) {
  const [table, setTable] = useState(null);
  useEffect(() => {
    let cancelled = false;
    if (!tablePromise || tableStamp !== updatedAt) {
      tableStamp = updatedAt;
      tablePromise = fetch('/mining.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    }
    tablePromise.then((t) => { if (!cancelled) setTable(t && Array.isArray(t.deposits) ? t : null); });
    return () => { cancelled = true; };
  }, [updatedAt]);
  return table;
}

/**
 * Every rock type and count giving exactly `value`, likeliest first (ship rocks, then fewer
 * rocks). Mirrors Table::decode in the bridge.
 */
export function decode(table, value) {
  if (!table || !Number.isInteger(value) || value <= 0) return [];
  const found = [];
  for (const deposit of table.deposits) {
    if (!deposit.signature || value % deposit.signature !== 0) continue;
    const count = value / deposit.signature;
    if (count >= 1 && count <= Math.max(1, deposit.clusterMax)) found.push({ deposit, count });
  }
  const rank = (m) => (m.deposit.method === 'ship' ? 0 : 1);
  found.sort((a, b) => rank(a) - rank(b) || a.count - b.count);
  return found;
}

// MARK: - Shared selection (left view and right list show the same signature)

// A value typed by hand stays until cleared; one tapped in a list gives way to the next rock read.
let selected = null;
let typed = false;
const listeners = new Set();
const selection = {
  get: () => selected,
  set(value, byHand = false) {
    typed = value != null && byHand;
    if (value === selected) return;
    selected = value;
    listeners.forEach((fn) => fn(selected));
  },
  /** A new rock was read on screen. */
  live() {
    if (!typed) selection.set(null);
  },
};

function useSelection() {
  const [value, setValue] = useState(selected);
  useEffect(() => {
    listeners.add(setValue);
    return () => listeners.delete(setValue);
  }, []);
  return value;
}

// MARK: - Labels

const RARITY = {
  common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire',
};
const METHOD = { ship: 'Vaisseau (MOLE, Prospector…)', vehicle: 'Véhicule (ROC)', fps: 'À la main (multitool)' };
const METHOD_SHORT = { ship: 'Vaisseau', vehicle: 'ROC', fps: 'À la main' };
const TERRAIN = { asteroid: 'Astéroïde', surface: 'Surface' };
const READER = {
  off: ['Lecture en pause', 'muted'],
  waiting: ['En attente du jeu', 'yellow'],
  reading: ['Lecture de l\'écran active', 'green'],
  unavailable: ['Lecture indisponible', 'orange'],
  error: ['Erreur de lecture', 'red'],
};
const SEAT = {
  mining: 'Laser de minage', scanning: 'Mode scan', flight: 'Pilotage', combat: 'Combat', turret: 'Tourelle',
  missile: 'Missiles', quantum: 'Quantum', refuel: 'Ravitaillement', salvage: 'Récupération', inactive: 'Inactif', other: 'Autre',
};

const nf = new Intl.NumberFormat(LOCALE);
const nf1 = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const sig = (v) => nf.format(v);

function tone(deposit) {
  return deposit.method === 'ship' ? deposit.rarity || 'common' : 'other';
}

/** A short main-mineral name: "Quantainium (Raw)" → "Quantainium". */
function shortName(name) {
  return name.replace(/\s*\((raw|ore|r)\)$/i, '').replace(/^raw\s+/i, '');
}

function ago(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `il y a ${s} s`;
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  return `il y a ${Math.round(s / 3600)} h`;
}

/** Rough reading of the game's numbers (resistance: −1 … 1, instability: 0 … 1000). */
function resistanceLabel(r) {
  if (r >= 0.6) return ['Très résistant', 'red'];
  if (r >= 0.3) return ['Résistant', 'orange'];
  if (r >= 0) return ['Résistance moyenne', 'yellow'];
  return ['Tendre', 'green'];
}
function instabilityLabel(i) {
  if (i >= 800) return ['Très instable', 'red'];
  if (i >= 400) return ['Instable', 'orange'];
  if (i >= 100) return ['Assez stable', 'yellow'];
  return ['Stable', 'green'];
}

function advice(deposit) {
  const main = deposit.minerals[0];
  if (!main || deposit.method !== 'ship') {
    return deposit.method === 'vehicle' ? 'Gemmes pour le ROC : pas pour le MOLE.' : deposit.method === 'fps' ? 'Gemmes à miner à la main (multitool) : pas pour le MOLE.' : null;
  }
  const tips = [];
  if (main.resistance >= 0.6) tips.push('roche dure : mets les trois têtes du MOLE sur le même rocher, ou des modules de puissance');
  if (main.instability >= 800) tips.push('très instable : monte la charge doucement et reste dans la zone verte');
  else if (main.instability >= 400) tips.push('instable : évite les à-coups de puissance');
  if (main.resistance < 0 && main.instability < 100) tips.push('facile à casser, même avec une seule tête');
  return tips.length ? tips.join(' ; ').replace(/^./, (c) => c.toUpperCase()) + '.' : null;
}

// MARK: - Market (asked to the bridge, cached for the session)

const markets = new Map();
function marketFor(connection, mineral) {
  const key = shortName(mineral).toLowerCase();
  if (!markets.has(key)) {
    const promise = connection.ask('miningMarket', { mineral }).then((reply) => {
      if (!reply || reply.error || !reply.data) markets.delete(key);
      return reply;
    });
    markets.set(key, promise);
  }
  return markets.get(key);
}

function useMarket(connection, mineral) {
  const [state, setState] = useState({ state: 'idle' });
  useEffect(() => {
    if (!mineral) return undefined;
    let cancelled = false;
    setState({ state: 'loading' });
    marketFor(connection, mineral).then((reply) => {
      if (cancelled) return;
      if (!reply) setState({ state: 'error', error: 'PC non connecté' });
      else if (reply.error) setState({ state: 'error', error: reply.error });
      else setState({ state: 'ready', market: reply.data });
    });
    return () => { cancelled = true; };
  }, [mineral]);
  return state;
}

// MARK: - Left: the rock being looked at

/** The latest signature read (or the one picked in the list), decoded, with what to do with it. */
// Ships and vehicles with a mining laser (name or class): Prospector, MOLE, Golem (the Ox carries cargo), ROC.
const MINER = /\b(prospector|mole|golem(?! ox)|roc)\b/i;
const minerOf = (vehicle) => MINER.test(`${vehicle.name ?? ''} ${vehicle.className ?? ''}`.replaceAll('_', ' '));
/** The mode must last this long: the game goes through others while the player sits down or gets up. */
const SETTLE = 1500;

/**
 * Opens the mining when the player takes a mining seat (only on the change, so they can still leave it).
 * Turrets and co-pilot seats of any ship have a scanning mode, so the mode alone isn't enough: the ship must be
 * a mining one. The game names the ship only at its controls; elsewhere aboard, the last one named counts.
 */
export function useMiningSeat(state, open) {
  const { operatorMode, vehicle, locomotion, seatName } = state.snapshot ?? {};
  const ship = useRef(null); // does the last ship named mine? null: none named yet
  if (vehicle) ship.current = minerOf(vehicle);
  else if (seatName && minerOf({ name: seatName })) ship.current = true; // a mining turret: the seat names the ship too
  const seated = locomotion !== 'onFoot' && locomotion !== 'eva';
  const mines = seated && (operatorMode === 'mining' ? ship.current !== false : operatorMode === 'scanning' && ship.current === true);
  const last = useRef(mines);
  useEffect(() => {
    if (!mines) { last.current = false; return undefined; }
    if (last.current) return undefined;
    const timer = setTimeout(() => { last.current = true; if (state.mining?.mode !== 'off') open(); }, SETTLE);
    return () => clearTimeout(timer);
  }, [mines]);
}

export function MiningView({ state, connection }) {
  const mining = state.mining;
  const table = useMiningTable(mining?.table?.updatedAt);
  const picked = useSelection();
  const latest = mining?.readings?.[0] ?? null;

  // A new rock on screen takes over from a value picked by hand.
  useEffect(() => { if (latest) selection.live(); }, [latest?.value, latest?.firstSeen]);

  const value = picked ?? latest?.value ?? null;
  const matches = useMemo(() => decode(table, value), [table, value]);
  const [choice, setChoice] = useState(0);
  useEffect(() => setChoice(0), [value]);
  const match = matches[choice] ?? matches[0];

  if (value == null) {
    return html`
      <section class="viewport mining-view">
        <div class="mv-empty">
          <${Icon} name="mining" className="big" />
          <h2>Scanne un rocher</h2>
          <p>Au poste de minage, la signature qui s'affiche près du réticule (ex. <b>17 080</b>) est lue sur l'écran du PC et décodée ici : type de roche, nombre de rochers, composition, où vendre.</p>
          <${ReaderLine} mining=${mining} />
        </div>
      </section>`;
  }

  return html`
    <section class="viewport mining-view">
      <div class="mv-scroll">
        <div class="mv-signature">
          <small>${picked != null ? 'SIGNATURE SAISIE' : 'DERNIÈRE SIGNATURE LUE'}${latest && picked == null ? ` · ${ago(latest.lastSeen)}` : ''}</small>
          <b>${sig(value)}</b>
        </div>
        ${!match ? html`
          <div class="mv-unknown">
            <p><b>Signature inconnue.</b> Elle ne correspond à aucun rocher de la table (version ${table?.gameVersion ?? '?'}).</p>
            <p class="muted small">Vérifie le nombre, ou actualise la table : un patch a peut-être changé les signatures.</p>
          </div>` : html`
          <div class="mv-answer tone-${tone(match.deposit)}">
            <span class="mv-count">${match.count}×</span>
            <div>
              <h2>${match.deposit.name}</h2>
              <p>${match.count > 1 ? `${match.count} rochers` : '1 rocher'} · ${match.deposit.method === 'ship' ? RARITY[match.deposit.rarity] ?? '' : METHOD_SHORT[match.deposit.method]} · ${sig(match.deposit.signature)} par rocher</p>
            </div>
          </div>
          ${matches.length > 1 && html`
            <div class="mv-alts">
              <span class="muted small">Autre lecture possible :</span>
              ${matches.map((m, i) => html`
                <button class="mode ${i === choice ? 'on' : ''}" onClick=${() => setChoice(i)}>${m.count} × ${m.deposit.name} <small>${METHOD_SHORT[m.deposit.method]}</small></button>`)}
            </div>`}
          <${DepositDetails} deposit=${match.deposit} />
          <${MarketPanel} connection=${connection} deposit=${match.deposit} />`}
      </div>
    </section>`;
}

function DepositDetails({ deposit }) {
  const main = deposit.minerals[0];
  const tip = advice(deposit);
  const [rLabel, rTone] = main ? resistanceLabel(main.resistance) : [];
  const [iLabel, iTone] = main ? instabilityLabel(main.instability) : [];
  return html`
    <div class="mv-grid">
      <section class="panel">
        <h2>Composition</h2>
        <div class="mv-minerals">
          ${deposit.minerals.map((m) => html`
            <div class="mv-mineral">
              <div class="row"><span>${shortName(m.name)}</span><b>${nf1.format(m.minPercent)} – ${nf1.format(m.maxPercent)} %</b></div>
              <div class="mv-range"><i style=${{ left: `${m.minPercent}%`, width: `${Math.max(1, m.maxPercent - m.minPercent)}%` }}></i></div>
              <small class="muted">Qualité ${m.qualityMin} – ${m.qualityMax}</small>
            </div>`)}
        </div>
        <p class="muted small">Fourchettes possibles d'après les données du jeu : le scan du rocher donne la valeur exacte.</p>
      </section>
      <section class="panel">
        <h2>Fiche</h2>
        <dl class="mv-facts">
          <dt>Extraction</dt><dd>${METHOD[deposit.method] ?? deposit.method}</dd>
          ${deposit.rarity && html`<dt>Rareté</dt><dd class="tone-${tone(deposit)}">${RARITY[deposit.rarity] ?? deposit.rarity}</dd>`}
          ${deposit.terrains.length > 0 && html`<dt>Terrain</dt><dd>${deposit.terrains.map((t) => TERRAIN[t] ?? t).join(', ')}</dd>`}
          <dt>Par groupe</dt><dd>${deposit.clusterMin && deposit.clusterMin !== deposit.clusterMax ? `${deposit.clusterMin} à ${deposit.clusterMax}` : deposit.clusterMax} rochers</dd>
          ${main && html`<dt>Résistance</dt><dd class=${rTone}>${rLabel}</dd>`}
          ${main && html`<dt>Instabilité</dt><dd class=${iTone}>${iLabel}</dd>`}
        </dl>
        ${tip && html`<p class="hint">${tip}</p>`}
        ${deposit.places.length > 0 && html`
          <h3 class="mv-sub">Trouvé notamment à</h3>
          <div class="mv-places">${deposit.places.map((p) => html`<span>${p}</span>`)}</div>`}
      </section>
    </div>`;
}

function Offers({ title, list, unit }) {
  return html`
    <div class="mv-offers">
      <h3 class="mv-sub">${title}</h3>
      ${list.length === 0 ? html`<p class="muted small">Aucune donnée UEX.</p>` : html`
        <ol>${list.map((o) => html`
          <li><span>${o.terminal}<small>${o.system}</small></span><b>${unit(o.value)}</b></li>`)}
        </ol>`}
    </div>`;
}

function MarketPanel({ connection, deposit }) {
  const mineral = deposit.minerals[0]?.name ?? deposit.name;
  const market = useMarket(connection, mineral);
  const price = (v) => `${nf.format(Math.round(v))} aUEC`;
  const bonus = (v) => `${v > 0 ? '+' : ''}${nf1.format(v)} %`;
  return html`
    <section class="panel mv-market">
      <h2>Raffiner et vendre · ${shortName(mineral)}</h2>
      ${market.state === 'loading' && html`<p class="muted small">Prix UEX en cours de chargement…</p>`}
      ${market.state === 'error' && html`<p class="warning">Prix indisponibles : ${market.error}</p>`}
      ${market.state === 'ready' && html`
        <div class="mv-market-grid">
          <${Offers} title="Meilleures raffineries (rendement)" list=${market.market.refineries} unit=${bonus} />
          <${Offers} title=${`Vendre raffiné${market.market.refined ? ` (${market.market.refined})` : ''} · par SCU`} list=${market.market.sell} unit=${price} />
          ${market.market.sellRaw.length > 0 && html`<${Offers} title="Vendre brut · par SCU" list=${market.market.sellRaw} unit=${price} />`}
        </div>
        <p class="muted small">Données communautaires UEX (prix déclarés par les joueurs) : ils bougent, vérifie au terminal.</p>`}
    </section>`;
}

function ReaderLine({ mining }) {
  if (!mining) return html`<p class="muted small">En attente du PC…</p>`;
  const [label, color] = READER[mining.reader?.state] ?? READER.off;
  return html`
    <p class="mv-reader"><span class="pill ${color}">● ${label}</span>
      ${mining.reader?.message && html`<small>${mining.reader.message}</small>`}</p>`;
}

// MARK: - Right: reading status, history, reference

export function MiningPage({ connection, mining, onMenu, onClose }) {
  const table = useMiningTable(mining?.table?.updatedAt);
  const picked = useSelection();
  const readings = mining?.readings ?? [];
  const current = picked ?? readings[0]?.value ?? null;
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(timer);
  }, []);

  return html`
    <div class="hx-head">
      <button class="mode" onClick=${onMenu}>‹ Activités</button>
      <h2>Minage</h2>
      <button class="close" aria-label="Fermer le minage" onClick=${onClose}>✕</button>
    </div>
    <${ReaderPanel} connection=${connection} mining=${mining} />
    <${TestPanel} table=${table} />
    <section class="panel">
      <h2>Derniers scans</h2>
      ${readings.length === 0 ? html`
        <p class="muted small">Aucune signature lue pour l'instant. Elles s'ajoutent ici au fil des scans.</p>` : html`
        <div class="mn-list">
          ${readings.map((r) => {
            const m = decode(table, r.value)[0];
            return html`
              <button class="mn-row ${r.value === current ? 'selected' : ''}" onClick=${() => selection.set(r.value)}>
                <b>${sig(r.value)}</b>
                <span class="tone-${m ? tone(m.deposit) : 'other'}">${m ? `${m.count} × ${m.deposit.name}` : '?'}</span>
                <small>${ago(r.lastSeen)}</small>
              </button>`;
          })}
        </div>
        <button class="mode" onClick=${() => { selection.set(null); connection.request('miningClear', {}); }}>Effacer la liste</button>`}
    </section>
    <${ReferencePanel} table=${table} status=${mining?.table} connection=${connection} current=${current} />`;
}

function ReaderPanel({ connection, mining }) {
  const mode = mining?.mode ?? 'auto';
  const set = (next) => connection.request('miningMode', { mode: next });
  const seat = mining?.operatorMode;
  return html`
    <section class="panel">
      <h2>Lecture automatique</h2>
      <${ReaderLine} mining=${mining} />
      <div class="row"><span>Poste</span><b>${seat ? SEAT[seat] ?? seat : '—'}</b></div>
      <div class="segmented" role="radiogroup" aria-label="Lecture de l'écran">
        ${[['auto', 'Auto'], ['on', 'Toujours'], ['off', 'Arrêt']].map(([id, label]) => html`
          <button role="radio" aria-checked=${mode === id} class="mode ${mode === id ? 'on' : ''}" onClick=${() => set(id)}>${label}</button>`)}
      </div>
      <p class="muted small">
        ${mode === 'auto' ? 'Auto : le PC lit l\'écran seulement quand tu es en mode minage ou scan.'
          : mode === 'on' ? 'Toujours : le PC lit l\'écran dès que Star Citizen est au premier plan.'
          : 'Arrêt : rien n\'est lu. Tu peux toujours taper une signature ci-dessous.'}
        ${' '}Lecture d'écran seulement (comme les overlays communautaires) : rien n'est envoyé au jeu.
      </p>
    </section>`;
}

function TestPanel({ table }) {
  const [text, setText] = useState('');
  const value = parseInt(text.replace(/\D/g, ''), 10);
  const matches = Number.isFinite(value) ? decode(table, value) : [];
  return html`
    <section class="panel">
      <h2>Tester une signature</h2>
      <label class="cat-search">
        <${Icon} name="search" />
        <input inputmode="numeric" value=${text} placeholder="Ex. 17080"
               onInput=${(e) => { setText(e.target.value); const v = parseInt(e.target.value.replace(/\D/g, ''), 10); selection.set(Number.isFinite(v) && v >= 1000 ? v : null, true); }} />
        ${text && html`<button class="clear" aria-label="Effacer" onClick=${() => { setText(''); selection.set(null); }}>✕</button>`}
      </label>
      ${Number.isFinite(value) && value >= 1000 && html`
        <p class="small">${matches.length === 0 ? html`<span class="orange">Aucun rocher ne donne ${sig(value)}.</span>`
          : matches.map((m, i) => html`${i > 0 && ' ou '}<b class="tone-${tone(m.deposit)}">${m.count} × ${m.deposit.name}</b>`)}</p>`}
    </section>`;
}

function ReferencePanel({ table, status, connection, current }) {
  const refreshing = status?.state === 'loading';
  const ship = table?.deposits.filter((d) => d.method === 'ship') ?? [];
  const others = table?.deposits.filter((d) => d.method !== 'ship') ?? [];
  const updated = status?.updatedAt ? new Date(status.updatedAt * 1000).toLocaleDateString(LOCALE) : null;
  const currentKind = current != null ? decode(table, current)[0]?.deposit : null;
  return html`
    <section class="panel">
      <h2>Signatures de référence</h2>
      <div class="cat-status">
        <span>${refreshing ? 'Téléchargement de la table…' : table ? `Wiki SC · ${table.gameVersion || 'version ?'}${updated ? ` · ${updated}` : ''}` : 'Table indisponible'}</span>
        <button class="mode small-btn" disabled=${refreshing} onClick=${() => connection.request('miningRefresh', {}, 'Table des signatures à jour')} aria-label="Actualiser la table">
          <${Icon} name="refresh" />
        </button>
      </div>
      ${status?.error && html`<p class="warning">${status.error}</p>`}
      <p class="muted small">Signature d'un rocher seul. Le scan affiche signature × nombre de rochers.</p>
      <div class="mn-ref">
        ${ship.map((d) => html`
          <button class="tone-${tone(d)} ${currentKind === d ? 'selected' : ''}" onClick=${() => selection.set(d.signature)}>
            <b>${sig(d.signature)}</b><span>${d.name}</span>
          </button>`)}
      </div>
      ${others.length > 0 && html`
        <details class="more">
          <summary>ROC et minage à la main (${others.length})</summary>
          <div class="mn-ref">
            ${others.map((d) => html`
              <button class="tone-other" onClick=${() => selection.set(d.signature)}><b>${sig(d.signature)}</b><span>${d.name} · ${METHOD_SHORT[d.method]}</span></button>`)}
          </div>
        </details>`}
    </section>`;
}
