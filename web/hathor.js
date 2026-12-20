// Hathor tracker: the steps of a Hathor orbital laser site (PAF-I, II, III, the OLP, the control
// bunker), then a timer from the laser shot, with an alert when the first rocks mined come back and
// one before the end. The state lives on the PC (bridge/src/hathor.rs); the player ticks each step.
// The scene is an original 2D drawing (SVG + CSS animation), not taken from the game.

import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import htm from 'htm';
import { Icon } from './icons.js';

const html = htm.bind(h);

export const STEPS = [
  { id: 'paf1', label: 'PAF-I', hint: 'Antenne alignée' },
  { id: 'paf2', label: 'PAF-II', hint: 'Antenne alignée' },
  { id: 'paf3', label: 'PAF-III', hint: 'Antenne alignée' },
  { id: 'olp', label: 'OLP', hint: 'Batteries posées, carte d\'accès récupérée' },
  { id: 'bunker', label: 'Bunker', hint: 'Carte insérée au bunker de contrôle' },
];

// MARK: - Time

/** The PC's clock as seen from here (the iPad's clock may be off by a few seconds). */
function pcNow(hathor) {
  return Date.now() + (hathor?.offset ?? 0);
}

/** Where the timer is: null before the shot. */
export function timer(hathor) {
  const s = hathor?.state;
  if (!s?.firedAt) return null;
  const total = s.durationMin * 60_000;
  const elapsed = Math.max(0, pcNow(hathor) - s.firedAt);
  return {
    elapsed,
    total,
    left: Math.max(0, total - elapsed),
    respawnIn: s.respawnMin * 60_000 - elapsed,
    warnIn: total - s.warnMin * 60_000 - elapsed,
    done: elapsed >= total,
  };
}

export function clock(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const hh = Math.floor(t / 3600);
  const mm = Math.floor((t % 3600) / 60);
  const ss = t % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hh > 0 ? `${hh}:${pad(mm)}:${pad(ss)}` : `${mm}:${pad(ss)}`;
}

function at(ms) {
  return new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function useTick(ms, on = true) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    const t = setInterval(() => setTick((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms, on]);
}

// MARK: - Alerts (respawn, end soon), with a beep

let audio = null;
// Safari only plays sound after a tap: the first tap anywhere unlocks it.
document.addEventListener('pointerdown', () => {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* no Web Audio */ }
}, { once: false, passive: true });

function beep(times = 3) {
  if (!audio) return;
  const t0 = audio.currentTime + 0.05;
  for (let i = 0; i < times; i++) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'square';
    osc.frequency.value = i % 2 ? 660 : 880;
    gain.gain.setValueAtTime(0.0001, t0 + i * 0.32);
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.32 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.32 + 0.26);
    osc.connect(gain).connect(audio.destination);
    osc.start(t0 + i * 0.32);
    osc.stop(t0 + i * 0.32 + 0.28);
  }
}

const SEEN_KEY = 'staros.hathorAlerts';

/** Shows an alert (and beeps) when the respawn time or the end warning is reached. */
export function useHathorAlert(hathor) {
  const [alert, setAlert] = useState(null);
  const running = !!hathor?.state?.firedAt;
  useTick(1000, running);
  const t = timer(hathor);
  useEffect(() => {
    if (!t || t.done) return;
    const s = hathor.state;
    const due = [
      ['respawn', t.respawnIn, 'Respawn : les premiers cailloux minés réapparaissent', `${s.respawnMin} min depuis le tir du laser.`],
      ['warn', t.warnIn, `Plus que ${s.warnMin} min`, `Le site Hathor${s.site ? ` ${s.site}` : ''} se referme à ${at(s.firedAt + t.total)}.`],
    ];
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}'); } catch { /* reset */ }
    for (const [kind, inMs, title, text] of due) {
      const key = `${s.firedAt}:${kind}`;
      // Only right when it happens (not when the page opens an hour later).
      if (inMs <= 0 && inMs > -90_000 && !seen[key]) {
        seen = { [key]: true, ...Object.fromEntries(Object.entries(seen).slice(0, 20)) };
        try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* private browsing */ }
        setAlert({ kind, title, text, id: key });
        beep(kind === 'warn' ? 4 : 3);
      }
    }
  });
  return [alert, () => setAlert(null)];
}

export function HathorAlert({ alert, onClose }) {
  if (!alert) return null;
  return html`
    <div class="hx-alert ${alert.kind}" role="alert" onClick=${onClose}>
      <b>${alert.title}</b>
      <span>${alert.text}</span>
      <small>Touche pour fermer</small>
    </div>`;
}

// MARK: - Top bar button

export function HathorButton({ hathor, open, onToggle }) {
  const t = timer(hathor);
  useTick(1000, !!t && !t.done);
  const label = !t ? 'Hathor' : t.done ? 'Hathor · fini' : `Hathor · ${clock(t.left)}`;
  const tone = !t ? '' : t.done ? 'orange' : t.respawnIn <= 0 ? 'green' : 'purple';
  return html`
    <button class="hbtn ${tone} ${open ? 'open' : ''}" aria-pressed=${open} onClick=${onToggle}>
      <${Icon} name="hathor" /><span>${label}</span>
    </button>`;
}

// MARK: - Left: the animated site

/** Original 2D scene: the planet, the three antennas, the bunker, the platform in orbit, the laser. */
export function HathorView({ hathor }) {
  const s = hathor?.state;
  const t = timer(hathor);
  useTick(1000, !!t && !t.done);
  const steps = s?.steps ?? [false, false, false, false, false];
  const fired = !!t && !t.done;
  const pafs = [[210, 'PAF-I'], [500, 'PAF-II'], [790, 'PAF-III']];
  const ringPct = t ? 1 - t.left / t.total : 0;
  const ringLen = 2 * Math.PI * 54;

  return html`
    <section class="viewport hx-view ${fired ? 'fired' : ''} ${t?.done ? 'closed' : ''}">
      <svg class="hx-scene" viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="hx-planet" cx="50%" cy="0%" r="90%">
            <stop offset="0%" stop-color="#5a3a2a" /><stop offset="55%" stop-color="#2a1a16" /><stop offset="100%" stop-color="#0b0708" />
          </radialGradient>
          <linearGradient id="hx-beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff" /><stop offset="40%" stop-color="#ff9a3d" /><stop offset="100%" stop-color="#ff3d2e" />
          </linearGradient>
          <filter id="hx-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
        </defs>

        <!-- stars -->
        ${STARS.map(([x, y, r, d]) => html`<circle class="hx-star" cx=${x} cy=${y} r=${r} style=${{ animationDelay: `${d}s` }} />`)}

        <!-- orbit and platform -->
        <ellipse class="hx-orbit" cx="500" cy="150" rx="430" ry="46" />
        <g class="hx-olp ${steps[3] ? 'on' : ''}" transform="translate(500 120)">
          <circle class="hx-olp-halo" r="58" />
          <g class="hx-olp-ring"><circle r="38" /><path d="M-38 0 H-52 M38 0 H52 M0 -38 V-50 M0 38 V50" /></g>
          <rect x="-16" y="-16" width="32" height="32" transform="rotate(45)" />
          <path class="hx-olp-emitter" d="M-9 22 L0 40 L9 22 Z" />
          <text y="-66">OLP</text>
        </g>

        <!-- alignment links from the antennas -->
        ${pafs.map(([x], i) => steps[i] && html`
          <line class="hx-link" x1=${x} y1="520" x2="500" y2="152" style=${{ animationDelay: `${i * 0.3}s` }} />`)}

        <!-- laser -->
        <g class="hx-laser">
          <polygon class="hx-laser-glow" points="478,160 522,160 560,560 440,560" filter="url(#hx-glow)" />
          <polygon class="hx-laser-core" points="494,160 506,160 512,560 488,560" fill="url(#hx-beam)" />
          <circle class="hx-impact" cx="500" cy="560" r="30" />
          <circle class="hx-shock" cx="500" cy="560" r="20" />
          <circle class="hx-shock two" cx="500" cy="560" r="20" />
        </g>

        <!-- planet -->
        <path class="hx-ground" d="M-20 560 Q500 470 1020 560 L1020 720 L-20 720 Z" fill="url(#hx-planet)" />
        <path class="hx-rim" d="M-20 560 Q500 470 1020 560" />
        <path class="hx-crater" d="M440 538 Q500 560 560 538 Q500 600 440 538 Z" />

        <!-- antennas -->
        ${pafs.map(([x, label], i) => html`
          <g class="hx-paf ${steps[i] ? 'on' : ''}" transform=${`translate(${x} ${x === 500 ? 515 : 548})`}>
            <path class="hx-paf-mast" d="M-14 0 L0 -44 L14 0 M-8 -18 H8" />
            <path class="hx-paf-dish" d="M-22 -54 Q0 -30 22 -54" transform="rotate(-12 0 -48)" />
            <circle class="hx-paf-light" cx="0" cy="-46" r="4" />
            <text y="26">${label}</text>
          </g>`)}

        <!-- bunker -->
        <g class="hx-bunker ${steps[4] ? 'on' : ''}" transform="translate(690 538)">
          <path d="M-26 6 L-18 -12 H18 L26 6 Z" />
          <rect x="-6" y="-6" width="12" height="12" class="hx-bunker-door" />
          <text y="30">Bunker</text>
        </g>
      </svg>

      <div class="hx-hud">
        <div class="hx-title">
          <small>HATHOR${s?.site ? ` · ${s.site.toUpperCase()}` : ''}</small>
          <b>${!t ? `${steps.filter(Boolean).length} / ${STEPS.length} étapes` : t.done ? 'Site refermé' : 'Laser tiré'}</b>
        </div>
        ${t && html`
          <div class="hx-timer">
            <svg viewBox="0 0 120 120">
              <circle class="hx-timer-track" cx="60" cy="60" r="54" />
              <circle class="hx-timer-fill" cx="60" cy="60" r="54"
                      style=${{ strokeDasharray: ringLen, strokeDashoffset: ringLen * (1 - ringPct) }} />
              ${[s.respawnMin / s.durationMin, 1 - s.warnMin / s.durationMin].map((f, i) => {
                const a = f * 2 * Math.PI - Math.PI / 2;
                return html`<circle class="hx-mark ${i ? 'warn' : 'respawn'}" cx=${60 + 54 * Math.cos(a)} cy=${60 + 54 * Math.sin(a)} r="4" />`;
              })}
            </svg>
            <div><b>${clock(t.left)}</b><small>${t.done ? 'terminé' : `fin à ${at(s.firedAt + t.total)}`}</small></div>
          </div>`}
      </div>
    </section>`;
}

// A fixed sky, so it doesn't jump at each render.
const STARS = Array.from({ length: 70 }, (_, i) => {
  const r = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return [Math.round(r(1) * 1000), Math.round(r(2) * 450), (0.5 + r(3) * 1.3).toFixed(1), (r(4) * 4).toFixed(1)];
});

// MARK: - Right: steps, laser, timer, settings

export function HathorPanel({ hathor, connection, onClose }) {
  const s = hathor?.state;
  const t = timer(hathor);
  useTick(1000, !!t && !t.done);
  const [confirmReset, setConfirmReset] = useState(false);
  if (!s) return html`<section class="panel"><h2>Hathor</h2><p class="muted small">En attente du relais…</p></section>`;
  const send = (type, payload = {}, ok = null) => connection.request(type, payload, ok);
  const done = s.steps.filter(Boolean).length;
  const ready = done === STEPS.length;

  return html`
    <section class="panel hx-panel">
      <div class="hx-head">
        <h2>Suivi Hathor</h2>
        <button class="close" aria-label="Fermer le suivi Hathor" onClick=${onClose}>✕</button>
      </div>
      <ol class="hx-steps">
        ${STEPS.map((step, i) => html`
          <li>
            <button class="hx-step ${s.steps[i] ? 'on' : ''}" aria-pressed=${s.steps[i]} disabled=${!!t}
                    onClick=${() => send('hathorStep', { step: i, done: !s.steps[i] })}>
              <span class="hx-check">${s.steps[i] ? '✓' : i + 1}</span>
              <span><b>${step.label}</b><small>${step.hint}</small></span>
            </button>
          </li>`)}
      </ol>
      ${!t ? html`
        <button class="hx-fire ${ready ? 'ready' : ''}" onClick=${() => send('hathorFire', {}, 'Laser tiré : minuteur lancé')}>
          <span>Laser tiré</span><small>${ready ? `Lance le minuteur de ${s.durationMin} min` : `${STEPS.length - done} étape(s) non cochée(s), lance quand même le minuteur`}</small>
        </button>` : html`
        <div class="hx-status">
          <div class="row"><span>Temps restant</span><b class="hx-big">${clock(t.left)}</b></div>
          <div class="row"><span>Respawn des cailloux (${s.respawnMin} min)</span>
            <b class=${t.respawnIn <= 0 ? 'green' : ''}>${t.respawnIn <= 0 ? 'commencé' : `dans ${clock(t.respawnIn)}`}</b></div>
          <div class="row"><span>Fermeture</span><b>${at(s.firedAt + t.total)}</b></div>
        </div>`}
      <div class="hx-actions">
        ${confirmReset ? html`
          <button class="mode" onClick=${() => setConfirmReset(false)}>Annuler</button>
          <button class="mode hx-danger" onClick=${() => { setConfirmReset(false); send('hathorReset', {}, 'Suivi Hathor remis à zéro'); }}>Confirmer</button>` : html`
          <button class="mode" onClick=${() => setConfirmReset(true)}>Nouveau site / remettre à zéro</button>`}
      </div>
    </section>
    <${HathorSettings} state=${s} send=${send} />`;
}

function HathorSettings({ state, send }) {
  const [draft, setDraft] = useState(state);
  useEffect(() => setDraft(state), [state.site, state.durationMin, state.respawnMin, state.warnMin]);
  const save = (next) => {
    setDraft(next);
    send('hathorSettings', { site: next.site, durationMin: next.durationMin, respawnMin: next.respawnMin, warnMin: next.warnMin });
  };
  const num = (label, field, min, max) => html`
    <label class="hx-field"><span>${label}</span>
      <input type="number" inputmode="numeric" min=${min} max=${max} value=${draft[field]}
             onChange=${(e) => save({ ...draft, [field]: Math.max(min, Math.min(max, parseInt(e.target.value, 10) || min)) })} />
    </label>`;
  return html`
    <section class="panel">
      <h2>Réglages</h2>
      <label class="hx-field"><span>Site</span>
        <input value=${draft.site} maxlength="40" placeholder="Ex. Ruptura, Attritus…" onChange=${(e) => save({ ...draft, site: e.target.value })} />
      </label>
      <div class="hx-nums">
        ${num('Durée (min)', 'durationMin', 5, 600)}
        ${num('Respawn (min)', 'respawnMin', 1, 600)}
        ${num('Alerte avant fin (min)', 'warnMin', 1, 120)}
      </div>
      <p class="muted small">Durées à ajuster selon ce que tu observes en jeu. Le bip a besoin que StarOS reste ouvert sur l'iPad.</p>
    </section>`;
}
