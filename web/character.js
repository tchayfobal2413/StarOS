// Character view: shown when the player isn't seated in a vehicle (on foot, EVA, or on a chair).
// Laid out like the ship view: the character in 3D on the left, vitals and tracked contract on the
// right, plus the character actions the game offers (one per tap; CIG doesn't document them, so
// they come from the game's list).

import { h } from './vendor/preact.js';
import { useEffect, useRef, useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import * as F from './format.js';
import * as A from './actions.js';
import { CharacterScene } from './character3d.js';
import { LOW_OXYGEN, TOO_COLD, TOO_HOT, TOO_MANY_RAYS, dangers } from './character-alerts.js';
import { useTween } from './fx.js';
import { gearUsed } from './character-gear.js';
import { shortcutTiles } from './shortcuts.js';
import { Tile, ArrangedDeck, Context, Line } from './tiles.js';

const html = htm.bind(h);

const LOCOMOTION = { onFoot: 'À pied', eva: 'En EVA', seated: 'Assis', unknown: 'Hors vaisseau' };

const ratio = (level) => (level && level.max > 0 ? level.current / level.max : null);

/** Warnings, most urgent first. The 3D soldier plays them (character-alerts.js); these words are for screen readers. */
export function characterAlerts(snapshot) {
  const p = snapshot?.pilot;
  if (!p) return [];
  const alerts = [];
  const health = ratio(p.health);
  const oxygen = ratio(p.oxygen);
  if (health != null && health < 0.3) alerts.push(`Santé basse : ${F.percent(health)}`);
  if (oxygen != null && oxygen < LOW_OXYGEN) alerts.push(`Oxygène bas : ${F.percent(oxygen)}`);
  if (!p.breathableAtmosphere && snapshot.locomotion !== 'seated') alerts.push('Air non respirable : garde ton casque');
  if (p.radiationRate > TOO_MANY_RAYS) alerts.push(`Radiations : ${F.decimal(p.radiationRate, 2)} REM/s`);
  if (p.externalTemperature > TOO_HOT || p.externalTemperature < TOO_COLD) alerts.push(`Température extérieure : ${F.temperature(p.externalTemperature)}`);
  if (p.crimeStat > 0) alerts.push(`Crimestat ${p.crimeStat}`);
  return alerts;
}

/** Character actions: what the game offers outside the vehicle map (never firing). */
export function characterActions(actions, categories) {
  return [...actions]
    .filter((name) => !name.startsWith('v_') && !A.isNeverOffered(name))
    .filter((name) => !/spaceship|vehicle|turret|mining|salvage|tractor/i.test(categories.get(name) ?? ''))
    .sort();
}

/** Left side: the character in 3D, with health in large and the vitals over it (like the ship view). */
export function CharacterViewport({ state }) {
  const container = useRef(null);
  const scene = useRef(null);
  const s = state.snapshot;
  const p = s?.pilot ?? null;
  useEffect(() => {
    scene.current = new CharacterScene(container.current);
    return () => scene.current.dispose();
  }, []);
  const seated = s?.locomotion === 'seated';
  useEffect(() => scene.current?.update(p, seated), [p, seated]);
  const healing = state.nav?.healing ?? null;
  useEffect(() => scene.current?.heal(healing), [!!healing]);
  const alerts = characterAlerts(s), danger = dangers(p, seated);
  const health = ratio(p?.health);
  const shown = useTween(health == null ? null : Math.round(health * 100));
  const where = [LOCOMOTION[s?.locomotion] ?? LOCOMOTION.unknown, s?.seatName, p?.armisticeZone ? "Zone d'armistice" : null].filter(Boolean);
  return html`
    <section class="viewport ship-view">
      <div class="canvas" ref=${container} role="img" aria-label=${['Personnage', ...alerts].join('. ')}></div>
      ${p && html`
        <div class="hero-hud">
          <div class="tone-tag rv"><i></i>${where.join(' · ')}</div>
          <div class="hero rv"><b>${shown == null ? '—' : Math.round(shown)}</b><small>% Santé</small></div>
          <div class="vitals rv">
            <${Gauge} label="Oxygène" level=${p.oxygen} tone="health" />
            <${Gauge} label="Faim" level=${p.hunger} color="var(--cyan)" />
            <${Gauge} label="Soif" level=${p.thirst} color="var(--amber)" />
          </div>
          <div class="hero-sub rv">
            <div><span>Temp.</span><b>${p.bodyTemperature == null ? '—' : F.temperature(p.bodyTemperature)}</b></div>
            <div><span>Pouls</span><b>${p.heartRate ? Math.round(p.heartRate) : '—'}</b></div>
            ${danger.air > 0 && html`<div class="warn"><span>Air</span><b>Irrespirable</b></div>`}
            ${danger.frost + danger.heat > 0 && html`<div class="warn"><span>Extérieur</span><b>${F.temperature(p.externalTemperature)}</b></div>`}
            ${danger.rays > 0 && html`<div class="warn"><span>Radiations</span><b>${F.decimal(p.radiationRate, 1)} REM/s</b></div>`}
            ${p.intoxication > 0 && html`<div class="warn"><span>Intoxication</span><b>${p.intoxication}</b></div>`}
          </div>
        </div>`}
    </section>`;
}

/** Right column: tracked contract, where the character is, and the game's other character actions. */
export function CharacterContext({ state, onTrigger }) {
  const s = state.snapshot;
  const p = s?.pilot;
  if (!p) return html`<${Context} title="Personnage"><p class="muted">En attente du jeu…</p><//>`;
  const controls = A.characterControls(state.actions);
  const used = new Set([...controls.map((c) => c.action), A.viewResetAction(state.actions)]);
  const actions = characterActions(state.actions, state.categories ?? new Map()).filter((n) => !used.has(n));
  return html`
    <${Context} title="Contrat suivi">
      <${ContractCard} contract=${s.contract} />
      ${p.location?.length > 0 && html`<${Line} label="Lieu">${p.location.slice(-2).join(' · ')}<//>`}
      <${Line} label="Armistice" tone=${p.armisticeZone ? 'ok' : ''}>${p.armisticeZone ? 'Oui' : 'Non'}<//>
      ${p.crimeStat > 0 && html`<${Line} label="Crimestat" tone="warn">${p.crimeStat}<//>`}
      ${actions.length > 0 && html`<${ActionList} actions=${actions} onTrigger=${onTrigger} />`}
    <//>`;
}

/** Tiles under the character: equipment, the emergency heal (nav.rs), then the view reset. */
export function CharacterDeck({ state, connection, onTrigger, onViewReset }) {
  if (!state.snapshot?.pilot) return null;
  // The 3D soldier follows a control only once the game has accepted it.
  const press = async (c) => { if ((await onTrigger(c.action)) === true) gearUsed(c.id); };
  const tiles = Object.fromEntries(A.characterControls(state.actions).map((c) => [c.id, html`
    <${Tile} key=${c.id} label="Équipement" value=${c.label} enabled=${!!c.action} title=${c.action ?? 'Action non proposée par le jeu'}
             onPress=${() => press(c)} />`]));
  Object.assign(tiles, shortcutTiles(connection, state.nav));
  const { nav } = state;
  tiles.heal = html`<${Tile} key="heal" label="Soin d'urgence" value=${nav?.running ? 'Patiente…' : 'Se soigner'} care=${true}
    enabled=${!!nav && nav.driver !== 'unavailable' && !nav.running}
    title=${nav?.driver === 'unavailable' ? 'StarOS doit tourner sur le PC du jeu' : undefined}
    onPress=${() => connection.request('heal', {}, 'Soin terminé')} />`;
  tiles.view = html`<${Tile} key="view" label="Vue" value="Réinitialiser" enabled=${!!onViewReset} onPress=${onViewReset} />`;
  return html`<${ArrangedDeck} deck="foot" layout=${state.layout} tiles=${tiles} nav=${state.nav} connection=${connection} />`;
}

const LIST_OPEN = 'staros.characterActionsOpen';

/** The game's other character actions, in a list the player opens and closes (remembered). */
function ActionList({ actions, onTrigger }) {
  const [open, setOpen] = useState(() => localStorage.getItem(LIST_OPEN) === '1');
  const toggle = () => {
    localStorage.setItem(LIST_OPEN, open ? '0' : '1');
    setOpen(!open);
  };
  return html`
    <section class="panel">
      <button class="fold ${open ? 'open' : ''}" aria-expanded=${open} onClick=${toggle}>
        <h2>Actions personnage <span class="count">${actions.length}</span></h2>
      </button>
      ${open && html`
        <div class="chips">${actions.map((n) => html`<button class="mode" onClick=${() => onTrigger(n)}>${A.actionLabel(n)}</button>`)}</div>`}
    </section>`;
}

function Gauge({ label, level, tone, color }) {
  const value = ratio(level);
  const shown = useTween(value);
  const fill = tone === 'health' ? F.healthColor(value ?? 0) : color ?? 'var(--accent)';
  return html`
    <div class="bar gauge">
      <div class="row"><span>${label}</span><b>${F.percent(value)}</b></div>
      <div class="track"><div style=${{ width: `${(shown ?? 0) * 100}%`, background: fill, color: fill }}></div></div>
    </div>`;
}

function ContractCard({ contract: c }) {
  if (!c) return html`<p class="muted">Aucun contrat suivi.</p>`;
  const done = c.objectivesTotal > 0 ? c.objectivesCompleted / c.objectivesTotal : null;
  const left = c.endsAtMs ? (c.endsAtMs - Date.now()) / 1000 : null;
  return html`
    <div class="contract bracket">
      ${c.giver && html`<small>${c.giver}</small>`}
      <h3>${c.title}</h3>
      ${c.objective && html`<p>${c.objective}</p>`}
      <div class="row">
        ${done != null && html`<span>Objectifs ${c.objectivesCompleted} / ${c.objectivesTotal}</span>`}
        ${left != null && html`<b>${left > 0 ? F.duration(left) : 'expiré'}</b>`}
      </div>
      ${done != null && html`<div class="track"><div style=${{ width: `${done * 100}%`, background: 'var(--accent)', color: 'var(--accent)' }}></div></div>`}
    </div>`;
}
