// Settings page: every setting of the app in one place (keyboard shortcuts, Star Map macro, power
// estimate, anti-AFK, version), so the Ship and Nav pages only hold controls.

import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import htm from 'htm';

import { Icon } from './icons.js';
import { SPEEDS, POINTS, SetupWizard } from './nav.js';
import { POWER_SYSTEMS, savePower } from './power.js';

const html = htm.bind(h);

const AFK_DURATIONS = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']];

/** Sends the Star Map macro settings: the bridge takes them all at once. */
const saveNav = (connection, nav, patch) => {
  const s = nav.settings;
  return connection.request('navSettings',
    { openKey: s.openKey, routeKey: s.routeKey, closeAfter: s.closeAfter, slowness: s.slowness, ...patch },
    'Réglage enregistré');
};

const same = (typed, saved) => typed.replace(/\s/g, '').toUpperCase() === (saved ?? '');

/** A key field saved when it loses the focus, if it changed. */
function KeyField({ label, hint, value, maxLength = 6, onSave }) {
  const [text, setText] = useState(value ?? '');
  useEffect(() => setText(value ?? ''), [value]);
  const commit = () => {
    if (text.trim() && !same(text, value)) onSave(text.replace(/\s/g, '').toUpperCase());
    else setText(value ?? '');
  };
  return html`
    <label class="row setting">
      <span>${label}${hint && html`<small>${hint}</small>`}</span>
      <input class="key ${maxLength > 6 ? "wide" : ""}" value=${text} maxlength=${maxLength} autocapitalize="characters" spellcheck="false"
             onInput=${(e) => setText(e.target.value)} onChange=${commit} />
    </label>`;
}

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
  const setPower = (patch) => savePower(connection, { ...p, ...patch });

  return html`
    <section class="panel">
      <h2>Raccourcis clavier du jeu</h2>
      <p class="muted small">StarOS presse ces touches sur le PC quand tu touches le bouton correspondant. Ils doivent être les mêmes que dans les options du jeu.</p>
      <${KeyField} label="Star Map / mobiGlas" value=${s.openKey} onSave=${(v) => saveNav(connection, nav, { openKey: v })} />
      <${KeyField} label="Tracer l'itinéraire" hint="Set Route, dans la Star Map" value=${s.routeKey}
                   onSave=${(v) => saveNav(connection, nav, { routeKey: v })} />
      <${KeyField} label="Réinitialiser la vue" hint="Touches jointes par +, * = pavé numérique" value=${s.viewKey}
                   maxLength=${16} onSave=${(v) => saveNav(connection, nav, { viewKey: v })} />
      ${p && POWER_SYSTEMS.map(([, label], i) => html`
        <${KeyField} label=${`Énergie : ${label.toLowerCase()} +`} value=${p.keys[i]}
                     onSave=${(v) => { const keys = [...p.keys]; keys[i] = v; setPower({ keys }); }} />`)}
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

    ${p && html`<${PowerTuning} settings=${p} save=${setPower} />`}
    ${nav.afk && html`<${AfkSettings} afk=${nav.afk} mapKey=${s.openKey} connection=${connection} />`}

    <section class="panel">
      <h2>Application</h2>
      <div class="row setting"><span>Version du relais</span><b>${app?.version ?? '—'}</b></div>
      ${app?.update && html`
        <p class="hint">La version ${app.update} est disponible : sur le PC, ouvre StarOS depuis l'icône près de l'horloge puis <b>Mettre à jour</b>.</p>`}
    </section>
    ${wizard && html`<${SetupWizard} nav=${nav} connection=${connection} onClose=${() => setWizard(false)} />`}`;
}

/** How the power estimate follows the keys: model and levels. The keys are with the other shortcuts. */
function PowerTuning({ settings: p, save }) {
  const number = (label, field, min, max) => html`
    <label class="pw-field"><span>${label}</span>
      <input type="number" inputmode="numeric" min=${min} max=${max} value=${p[field]}
             onChange=${(e) => save({ [field]: Math.max(min, Math.min(max, parseInt(e.target.value, 10) || min)) })} />
    </label>`;
  return html`
    <section class="panel">
      <h2>Répartition d'énergie</h2>
      <div class="pw-field">
        <span>Quand un système monte</span>
        <div class="segmented two">
          <button class="mode ${p.model === 'triangle' ? 'on' : ''}" onClick=${() => save({ model: 'triangle' })}>Prend aux autres</button>
          <button class="mode ${p.model === 'independent' ? 'on' : ''}" onClick=${() => save({ model: 'independent' })}>Indépendant</button>
        </div>
      </div>
      <div class="pw-keys">
        ${number('Niveau de base', 'base', 0, 10)}
        ${number('Niveau max', 'max', 1, 10)}
        ${number('Pause (ms)', 'intervalMs', 40, 1000)}
      </div>
      <p class="muted small">« Prend aux autres » si monter les armes baisse moteurs et boucliers dans ton vaisseau, sinon « Indépendant ». Le niveau de base est celui après un appui sur ${p.resetKey} ou à l'allumage.</p>
    </section>`;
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
