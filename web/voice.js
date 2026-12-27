// Voice commands: their part of the settings page. The PC listens (bridge/src/voice.rs) and runs the same macros as
// the tiles; here the player turns it on, sees what it understood and chooses the phrases.

import { h } from './vendor/preact.js';
import { useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';

import { heardResult } from './connection.js';
import { Portal } from './nav.js';
import { Icon } from './icons.js';
import { KeyField, keyLabel } from './keys.js';
import { Card, Row, Switch } from './settings-parts.js';

const html = htm.bind(h);

const TRIGGERS = [['word', "Mot d'appel"], ['key', 'Touche à maintenir']];
const STRICTNESS = [['loose', 'Souple'], ['normal', 'Normale'], ['strict', 'Stricte']];
// Said to the PC, which only recognises French: shown as they are in every language (translate=${false}:
// Preact sets the property, and the text "no" would turn it on).
const EXAMPLE = 'lance la navigation vers Everus'; // i18n: off
const OTHER_WAYS = '« navigation vers », « trace la route vers », « cap sur », « direction », « emmène-moi à »…'; // i18n: off
const TONES = { ok: 'green-text', failed: 'orange', unsure: 'orange' };

/** How the listening stands: text and colour. */
export function voiceStatus(voice) {
  if (!voice) return ['Indisponible ici', ''];
  if (voice.state === 'unavailable') return ['Indisponible ici', 'orange'];
  if (!voice.settings.enabled) return ['Désactivée', ''];
  if (voice.state === 'error') return ['Micro ou voix à régler', 'orange'];
  if (voice.state === 'demo') return ['Démo', 'green-text'];
  return voice.state === 'listening' ? ["À l'écoute", 'green-text'] : ['Démarrage…', ''];
}

/** Voice commands on or off, in the top bar. Only on a PC that can listen. */
export function MicButton({ connection, voice }) {
  if (!voice || voice.state === 'unavailable') return null;
  const on = voice.settings.enabled;
  const [status] = voiceStatus(voice);
  return html`
    <button class="mic-switch ${on ? 'on' : ''} ${on && voice.state === 'error' ? 'fault' : ''}" role="switch" aria-checked=${on}
            aria-label="Commande vocale" title=${status}
            onClick=${() => connection.request('voiceSettings', { settings: { ...voice.settings, enabled: !on } }, on ? 'Micro coupé' : 'Micro activé')}>
      <${Icon} name=${on ? 'mic' : 'micOff'} />
    </button>`;
}

const saver = (connection, voice) => (patch) => connection.request('voiceSettings', { settings: { ...voice.settings, ...patch } }, 'Réglage enregistré');
const said = (voice) => (voice.settings.trigger === 'word' ? `${voice.settings.word}, ` : ''); // before each command

/** The card of the section: on or off, what it last heard, and the rows that open the rest (settings.js). */
export function VoiceHome({ connection, voice, onOpen }) {
  const s = voice.settings, { heard, better } = voice;
  const [status, tone] = voiceStatus(voice);
  const phrases = voice.commands.reduce((n, c) => n + c.phrases.length, 0);
  return html`
    <${Card} title="Commande vocale">
      <div class="rows">
        <${Switch} label="Activée" hint=${s.enabled && voice.state !== 'listening' ? html`<span class=${tone}>${status}</span>` : 'Le micro du PC écoute'} on=${s.enabled} disabled=${voice.state === 'unavailable'}
                   onChange=${(enabled) => saver(connection, voice)({ enabled })} />
        <${Row} label="Avant chaque commande" value=${s.trigger === 'word' ? html`dis <span translate=${false}>« ${s.word} »</span>` : html`maintiens <span>${keyLabel(s.key)}</span>`} onPress=${() => onOpen('trigger')} />
        <${Row} label="Ce que tu peux dire" value=${`${phrases} phrases`} onPress=${() => onOpen('say')} />
        <${Row} label="Voix améliorée" hint="Comprend mieux, répond mieux" value=${better.state === 'ready' ? '✓ Installée' : better.state === 'downloading' ? `${better.progress} %` : `${voice.betterSize} Mo`} tone=${better.state === 'ready' ? 'green' : ''} onPress=${() => onOpen('better')} />
        <${Row} label="Avancé" hint="Exigence, réponse à voix haute" onPress=${() => onOpen('more')} />
      </div>
      ${voice.state === 'unavailable' && html`<p class="warning small">StarOS doit tourner sur le PC Windows du jeu.</p>`}
      ${s.enabled && voice.error && html`<p class="warning small">${voice.error}</p>`}
      ${heard && html`
        <div class="row setting">
          <span><span translate=${false}>« ${heard.text} »</span><small>${heardResult(heard)}</small></span>
          <b class=${TONES[heard.outcome] ?? ''}>${heard.confidence} %</b>
        </div>`}
      ${voice.state === 'demo' && s.enabled && html`<${Simulator} connection=${connection} example=${said(voice) + EXAMPLE} />`}
      <p class="muted small">Le micro du PC écoute, pas celui de l'iPad. Tout se passe sur le PC, en français : rien n'est enregistré ni envoyé sur Internet.</p>
    <//>`;
}

export function VoiceTrigger({ connection, state: { voice } }) {
  const s = voice.settings, save = saver(connection, voice);
  return html`
    <p class="set-intro">Pour qu'une discussion sur Discord ne lance rien.</p>
    <section class="set-card">
      <div class="segmented">
        ${TRIGGERS.map(([id, label]) => html`<button class="mode ${s.trigger === id ? 'on' : ''}" aria-pressed=${s.trigger === id} onClick=${() => save({ trigger: id })}>${label}</button>`)}
      </div>
      ${s.trigger === 'word'
        ? html`<${WordField} key=${s.word} value=${s.word} onSave=${(word) => save({ word })} />`
        : html`<${KeyField} label="Touche à maintenir en parlant" hint="Choisis-en une que le jeu n'utilise pas" value=${s.key} onSave=${(key) => save({ key })} />`}
    </section>`;
}

export function VoiceMore({ connection, state: { voice } }) {
  const s = voice.settings, save = saver(connection, voice);
  return html`
    <section class="set-card">
      <div class="set-field">
        <span>Exigence<small>Stricte si des commandes partent toutes seules, souple s'il faut répéter</small></span>
        <div class="segmented">
          ${STRICTNESS.map(([id, label]) => html`<button class="mode ${s.strictness === id ? 'on' : ''}" aria-pressed=${s.strictness === id} onClick=${() => save({ strictness: id })}>${label}</button>`)}
        </div>
      </div>
      <${Switch} label="Le PC répond à voix haute" on=${s.speak} onChange=${(speak) => save({ speak })} />
    </section>`;
}

export function VoiceSay({ connection, state: { voice } }) {
  const [editing, setEditing] = useState(null);
  const groups = [...new Set(voice.commands.map((c) => c.group))];
  return html`
    <div class="set-grid">
      <${Card} wide title="Naviguer" note="N'importe quelle ville, station, planète ou lune de la Star Map, par son nom complet ou court. Vers un autre système, StarOS trace d'abord la route du portail.">
        <p class="voice-say" translate=${false}>« ${said(voice)}${EXAMPLE} »</p>
        <p class="muted small">Marche aussi avec <span translate=${false}>${OTHER_WAYS}</span></p>
      <//>
      <${Card} wide title="Phrases" note="Une phrase = une action, la même que la tuile. Touche une ligne pour choisir tes propres phrases.">
        ${groups.map((group) => html`
          <h3 key=${group}>${group}</h3>
          <ul class="set-list two">
            ${voice.commands.filter((c) => c.group === group).map((c) => html`
              <li key=${c.id}>
                <button class="sc-row" onClick=${() => setEditing(c)}>
                  <span>${c.label}${c.phrases.length
                    ? html`<small translate=${false}>${c.phrases.map((p) => `« ${p} »`).join(' · ')}</small>`
                    : html`<small>Désactivée</small>`}</span>
                  ${c.custom && html`<b>Perso</b>`}
                </button>
              </li>`)}
          </ul>`)}
        <p class="muted small">Pour une autre touche du jeu (leurres, scanner…), crée un raccourci dans « Mes raccourcis » : il apparaît ici, et son nom devient la phrase.</p>
      <//>
    </div>
    ${editing && html`<${PhraseEditor} command=${editing} connection=${connection} onClose=${() => setEditing(null)} />`}`;
}

/** The voice and the recognition downloaded on demand (see bridge/src/speech.rs), instead of Windows' own. */
export function BetterVoice({ connection, state: { voice } }) {
  const onPick = (n) => saver(connection, voice)({ voice: n });
  const { state, progress, error } = voice.better;
  const { more } = voice;
  const at = voice.settings.voice;
  const ready = state === 'ready';
  return html`
    <p class="set-intro">${ready
      ? "StarOS te comprend même si la phrase n'est pas exacte, et répond avec la voix de ton choix."
      : "Remplace la reconnaissance et la voix de Windows par de bien meilleures, qui tournent aussi sur le PC. À télécharger une seule fois."}</p>
    <section class="set-card">
      ${state === 'downloading' ? html`
        <div class="voice-load" role="progressbar" aria-valuenow=${progress} aria-valuemin="0" aria-valuemax="100"><i style=${`width: ${progress}%`}></i></div>
        <p class="muted small">${progress < 100 ? `Téléchargement : ${progress} %` : 'Installation, encore une minute…'}</p>`
      : ready ? html`
        <div class="voice-pick" role="radiogroup" aria-label="Voix de StarOS">
          ${Array.from({ length: voice.voices }, (_, n) => html`
            <button key=${n} class="mode ${n === at ? 'on' : ''}" role="radio" aria-checked=${n === at} onClick=${() => n !== at && onPick(n)}>Voix ${n + 1}<small>${n < 5 ? 'Féminine' : 'Masculine'}</small></button>`)}
          ${voice.moreVoices.map((name, i) => {
            const n = voice.voices + i;
            // Downloaded together, the first time one of them is chosen.
            const pick = () => (more.state === 'ready' ? n !== at && onPick(n) : connection.request('voiceMore', { voice: n }));
            const on = n === at && more.state === 'ready';
            return html`
            <button key=${n} class="mode ${on ? 'on' : ''}" role="radio" aria-checked=${on} disabled=${more.state === 'downloading'} onClick=${pick}><span translate=${false}>${name}</span><small>${i ? 'Masculine' : 'Féminine'}${more.state !== 'ready' && ` · ${voice.moreSize} Mo`}</small></button>`;
          })}
        </div>
        ${more.state === 'downloading' && html`
          <div class="voice-load" role="progressbar" aria-valuenow=${more.progress} aria-valuemin="0" aria-valuemax="100"><i style=${`width: ${more.progress}%`}></i></div>
          <p class="muted small">${more.progress < 100 ? `Téléchargement : ${more.progress} %` : 'Installation, encore une minute…'}</p>`}
        ${more.error && html`<p class="warning small">${more.error}</p>`}
        ${more.state === 'absent' && html`<p class="muted small">Jessica et Pierre se téléchargent ensemble, une seule fois.</p>`}
        <button class="mode voice-try" onClick=${() => connection.request('voiceTry', {}, 'Écoute le PC')}>Écouter cette voix</button>`
      : html`
        ${error && html`<p class="warning small">${error}</p>`}
        <button class="mode on" disabled=${voice.state === 'unavailable'} onClick=${() => connection.request('voiceInstall', {})}>${state === 'failed' ? 'Réessayer' : `Installer (${voice.betterSize} Mo)`}</button>`}
    </section>`;
}

function WordField({ value, onSave }) {
  const [word, setWord] = useState(value);
  const submit = (e) => { e.preventDefault(); if (word.trim() && word.trim() !== value) onSave(word.trim()); };
  return html`
    <form class="voice-form" onSubmit=${submit}>
      <label class="sc-name"><span>À dire avant chaque commande</span>
        <input value=${word} maxlength="28" placeholder="OK" autocomplete="off" onInput=${(e) => setWord(e.target.value)} />
      </label>
      <button class="mode" disabled=${!word.trim() || word.trim() === value}>Enregistrer</button>
    </form>`;
}

/** Demo only: the PC has no microphone there, so the phrase is typed. */
function Simulator({ connection, example }) {
  const [text, setText] = useState(example);
  return html`
    <form class="voice-form" onSubmit=${(e) => { e.preventDefault(); connection.request('voiceSay', { text }); }}>
      <label class="sc-name"><span>Simuler une phrase</span>
        <input value=${text} autocomplete="off" onInput=${(e) => setText(e.target.value)} />
      </label>
      <button class="mode">Dire</button>
    </form>`;
}

/** The phrases of a command, one a line. */
function PhraseEditor({ command, connection, onClose }) {
  const [text, setText] = useState(command.phrases.join('\n'));
  const save = async (phrases, done) => {
    const reply = await connection.request('voicePhrases', { command: command.id, phrases }, done);
    if (reply?.outcome === 'ok') onClose();
  };
  return html`
    <${Portal}>
      <div class="modal-backdrop" onClick=${(e) => e.target === e.currentTarget && onClose()}>
        <div class="modal key-modal" role="dialog" aria-modal="true" aria-label=${command.label}>
          <div class="modal-head">
            <h2>${command.label}</h2>
            <button class="close" aria-label="Fermer" onClick=${onClose}>✕</button>
          </div>
          <label class="sc-name"><span>${command.group === 'Favoris' ? 'Noms du lieu, un par ligne' : 'Phrases, une par ligne'}</span>
            <textarea class="voice-phrases" rows="5" value=${text} onInput=${(e) => setText(e.target.value)}></textarea>
          </label>
          <p class="muted small">Écris-les comme elles se prononcent. Des phrases de deux ou trois mots sont mieux reconnues. Vide : la commande est désactivée.</p>
          <div class="modal-foot compact">
            ${command.custom && html`<button class="mode" onClick=${() => save(null, "Phrases d'origine rétablies")}>Rétablir</button>`}
            <button class="mode" onClick=${onClose}>Annuler</button>
            <button class="mode on primary" onClick=${() => save(text.split('\n').filter((l) => l.trim()), 'Phrases enregistrées')}>Enregistrer</button>
          </div>
        </div>
      </div>
    <//>`;
}
