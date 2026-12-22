// Settings page: every setting of the app in one place (keyboard shortcuts, Star Map macro, power
// estimate, anti-AFK, version), so the Ship and Nav pages only hold controls.

import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { SPEEDS, POINTS, FavoritesSettings, SetupWizard } from './nav.js';
import { POWER_SYSTEMS, MODELS, ShipLayout, Stepper, savePower } from './power.js';
import { KeyField } from './keys.js';
import { DECK_NAMES, arrange } from './tiles.js';

const html = htm.bind(h);

const AFK_DURATIONS = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']];

/** Sends the Star Map macro settings: the bridge takes them all at once. */
const saveNav = (connection, nav, patch) => {
  const s = nav.settings;
  return connection.request('navSettings',
    { openKey: s.openKey, routeKey: s.routeKey, closeAfter: s.closeAfter, slowness: s.slowness, ...patch },
    'Réglage enregistré');
};

export function SettingsPage({ connection, state }) {
  const { nav, power, app } = state;
  const [wizard, setWizard] = useState(false);
  if (!nav) {
    return html`<section class="panel"><h2>Réglages</h2><p class="muted">Connexion au relais…</p></section>`;
  }
  const usable = nav.driver !== 'unavailable';
  const calibrated = POINTS.every((id) => nav.calibrated[id]);
  const s = nav.settings;
  const p = power?.settings ?? null;
  const setPower = (patch) => {
    const { ships, ...rest } = p; // the ships are saved one by one (powerShip)
    return savePower(connection, { ...rest, ...patch });
  };

  return html`
    <${TileSettings} connection=${connection} layout=${state.layout} />
    <${FavoritesSettings} nav=${nav} connection=${connection} />

    <section class="panel">
      <h2>Raccourcis clavier du jeu</h2>
      <p class="muted small">StarOS presse ces touches sur le PC quand tu touches le bouton correspondant. Elles doivent être les mêmes que dans les options du jeu (Options › Contrôles) ; touche une ligne pour la changer, combinaisons comprises (Alt G. + F5…).</p>
      <${KeyField} label="Star Map / mobiGlas" value=${s.openKey} onSave=${(v) => saveNav(connection, nav, { openKey: v })} />
      <${KeyField} label="Tracer l'itinéraire" hint="Set Route, dans la Star Map" value=${s.routeKey}
                   onSave=${(v) => saveNav(connection, nav, { routeKey: v })} />
      <${KeyField} label="Réinitialiser la vue" hint="Par défaut F4 + * du pavé numérique" value=${s.viewKey}
                   onSave=${(v) => saveNav(connection, nav, { viewKey: v })} />
      ${p && POWER_SYSTEMS.map(([, label], i) => html`
        <${KeyField} label=${`Énergie : ${label.toLowerCase()} +`} value=${p.keys[i]}
                     onSave=${(v) => { const keys = [...p.keys]; keys[i] = v; setPower({ keys }); }} />
        <${KeyField} label=${`Énergie : ${label.toLowerCase()} −`} hint="Aucune = réinitialiser puis remonter"
                     value=${p.downKeys[i]} optional=${true}
                     onSave=${(v) => { const downKeys = [...p.downKeys]; downKeys[i] = v; setPower({ downKeys }); }} />`)}
      ${p && html`<${KeyField} label="Énergie : réinitialiser" value=${p.resetKey} onSave=${(v) => setPower({ resetKey: v })} />`}
    </section>

    <section class="panel">
      <h2>Macro Star Map</h2>
      ${!usable && html`<p class="warning">La macro ne fonctionne que si le relais tourne sur le PC Windows du jeu.</p>`}
      <div class="row setting">
        <span>Positions de la souris</span>
        <b class=${calibrated ? 'green-text' : 'orange'}>${calibrated ? 'Configurées' : 'À configurer'}</b>
      </div>
      <button class="mode wide" disabled=${!usable || nav.running} onClick=${() => setWizard(true)}>
        ${calibrated ? "Relancer l'assistant de configuration" : "Lancer l'assistant de configuration"}
      </button>
      <div class="row setting">
        <span>Fermer la Star Map à la fin</span>
        <button class="mode ${s.closeAfter ? 'on' : ''}" onClick=${() => saveNav(connection, nav, { closeAfter: !s.closeAfter })}>
          ${s.closeAfter ? 'Oui' : 'Non'}
        </button>
      </div>
      <div class="setting">
        <span class="muted">Vitesse de la macro</span>
        <div class="chips">
          ${SPEEDS.map(([value, label]) => html`
            <button class="mode ${Math.abs(s.slowness - value) < 0.01 ? 'on' : ''}"
                    onClick=${() => saveNav(connection, nav, { slowness: value })}>${label}</button>`)}
        </div>
      </div>
      <p class="muted small">Star Citizen doit être au premier plan sur le PC ; la macro s'arrête si une autre fenêtre prend la main. Si un clic tombe à côté, relance l'assistant ou ralentis la macro.</p>
    </section>

    ${p && html`<${PowerTuning} settings=${p} save=${setPower} connection=${connection} />`}
    ${nav.afk && html`<${AfkSettings} afk=${nav.afk} mapKey=${s.openKey} connection=${connection} />`}

    <section class="panel">
      <h2>Application</h2>
      <div class="row setting"><span>Version du relais</span><b>${app?.version ?? '—'}</b></div>
      ${app?.update && html`
        <p class="hint">La version ${app.update} est disponible : sur le PC, ouvre StarOS depuis l'icône près de l'horloge puis <b>Mettre à jour</b>.</p>`}
    </section>
    ${wizard && html`<${SetupWizard} nav=${nav} connection=${connection} onClose=${() => setWizard(false)} />`}`;
}

/**
 * Which tiles each row shows, and in what order. Saved on the PC (same for every iPad and every
 * ship); hiding a tile only changes the screen, it never presses a key.
 */
function TileSettings({ connection, layout }) {
  const [deck, setDeck] = useState('ship');
  const tiles = arrange(deck, layout);
  const save = (list) => connection.request('layoutSave',
    { layout: { [deck]: list.map(({ id, shown }) => ({ id, shown })) } }, 'Tuiles enregistrées');
  const move = (i, by) => {
    const list = [...tiles];
    [list[i], list[i + by]] = [list[i + by], list[i]];
    save(list);
  };
  const toggle = (i) => save(tiles.map((t, j) => (j === i ? { ...t, shown: !t.shown } : t)));
  const visible = tiles.filter((t) => t.shown).length;
  return html`
    <section class="panel">
      <h2>Tuiles affichées</h2>
      <p class="muted small">Choisis les tuiles du bas de l'écran et leur ordre ; les tuiles restantes s'agrandissent pour remplir la rangée. Le réglage est gardé sur le PC, le même pour tous les iPad et tous les vaisseaux (une action que le vaisseau ne propose pas reste grisée).</p>
      <div class="chips">
        ${DECK_NAMES.map(([id, label]) => html`
          <button class="mode ${deck === id ? 'on' : ''}" aria-pressed=${deck === id} onClick=${() => setDeck(id)}>${label}</button>`)}
      </div>
      <ol class="tile-list">
        ${tiles.map((t, i) => html`
          <li key=${t.id} class="row setting tile-row ${t.shown ? '' : 'hidden'}">
            <span>${t.name}</span>
            <div class="tile-row-tools">
              <button class="mode" aria-label=${`Monter ${t.name}`} disabled=${i === 0} onClick=${() => move(i, -1)}>↑</button>
              <button class="mode" aria-label=${`Descendre ${t.name}`} disabled=${i === tiles.length - 1} onClick=${() => move(i, 1)}>↓</button>
              <button class="mode toggle ${t.shown ? 'on' : ''}" role="switch" aria-checked=${t.shown} aria-label=${`Afficher ${t.name}`}
                      disabled=${t.shown && visible === 1} onClick=${() => toggle(i)}>${t.shown ? 'Affichée' : 'Masquée'}</button>
            </div>
          </li>`)}
      </ol>
      <button class="mode wide" disabled=${!layout?.[deck]} onClick=${() => connection.request('layoutSave', { layout: { [deck]: [] } }, 'Tuiles par défaut')}>
        Rétablir l'ordre par défaut
      </button>
    </section>`;
}

/** How the power estimate follows the keys: base level, pause, defaults and each configured ship. */
function PowerTuning({ settings: p, save, connection }) {
  const ships = Object.entries(p.ships ?? {});
  return html`
    <section class="panel">
      <h2>Répartition d'énergie</h2>
      <div class="row setting">
        <span>Niveau après réinitialisation<small>Et à l'allumage du vaisseau</small></span>
        <${Stepper} label="Niveau de base" value=${p.base} min=${0} max=${10} onChange=${(base) => save({ base })} />
      </div>
      <div class="row setting">
        <span>Pause entre deux touches<small>Augmente si le jeu en rate</small></span>
        <${Stepper} label="Pause (×20 ms)" value=${Math.round(p.intervalMs / 20)} min=${2} max=${50}
                    onChange=${(v) => save({ intervalMs: v * 20 })} />
      </div>
      <p class="muted small">Pause : ${p.intervalMs} ms.</p>
      <h3 class="pw-sub">Vaisseaux configurés</h3>
      ${ships.length === 0
        ? html`<p class="muted small">Aucun pour l'instant : la configuration s'ouvre la première fois que tu pilotes un vaisseau.</p>`
        : ships.map(([id, ship]) => html`<${ShipRow} key=${id} id=${id} ship=${ship} connection=${connection} />`)}
      <details class="more">
        <summary>Vaisseau non configuré (valeurs par défaut)</summary>
        <div class="row setting">
          <span>Slots par système</span>
          <${Stepper} label="Slots par défaut" value=${p.max} min=${1} max=${10} onChange=${(max) => save({ max })} />
        </div>
        <div class="segmented two">
          ${MODELS.map(([id, label]) => html`
            <button class="mode ${p.model === id ? 'on' : ''}" onClick=${() => save({ model: id })}>${label}</button>`)}
        </div>
      </details>
    </section>`;
}

/** One configured ship: its slots and model, editable, or forgotten (asked again next flight). */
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
function AfkSettings({ afk, mapKey, connection }) {
  const active = !!afk.until;
  const left = active ? Math.max(1, Math.ceil((afk.until - Date.now()) / 60000)) : 0;
  return html`
    <section class="panel">
      <h2>Anti-AFK</h2>
      <p class="muted small">Ouvre et referme la mobiGlas (${mapKey}) toutes les 2 min pour ne pas être déconnecté. Star Citizen doit rester au premier plan sur le PC.</p>
      ${active && html`
        <div class="row setting">
          <span>${afk.error ? `En pause : ${afk.error}` : 'Actif'}</span>
          <b class=${afk.error ? 'orange' : 'green-text'}>encore ${left} min</b>
        </div>`}
      <div class="chips">
        ${AFK_DURATIONS.map(([m, label]) => html`
          <button class="mode" onClick=${() => connection.request('afkStart', { minutes: m }, `Anti-AFK : ${label}`)}>${label}</button>`)}
      </div>
      ${active && html`<button class="mode wide" onClick=${() => connection.request('afkStop', {}, 'Anti-AFK arrêté')}>
        <${Icon} name="power" /> Arrêter</button>`}
      <p class="warning small">Automatisme hors des règles de CIG : à utiliser à tes risques.</p>
    </section>`;
}
