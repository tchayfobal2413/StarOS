// Hathor tracker: the steps of a Hathor orbital laser site (PAF-I, II, III, the OLP, the control
// bunker), then a timer from the laser shot, with an alert when the first rocks mined come back and
// one before the end. The state lives on the PC (bridge/src/hathor.rs); the player ticks each step.
// The scene is an original 3D model (hathor3d.js), with a 2D drawing where WebGL is missing; nothing is taken from the game.

import { h } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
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

/** The tracker's button in the bottom bar: the time left once the laser was fired. */
export function HathorTab({ hathor, open, onToggle }) {
  const t = timer(hathor);
  useTick(1000, !!t && !t.done);
  const label = !t ? 'Hathor' : t.done ? 'Hathor · fini' : `Hathor · ${clock(t.left)}`;
  const tone = !t ? '' : t.done ? 'orange' : t.respawnIn <= 0 ? 'green' : 'purple';
  return html`
    <button class="${tone} ${open ? 'on' : ''}" aria-pressed=${open} onClick=${onToggle}><span>${label}</span></button>`;
}

// MARK: - Left: the site

/** What is said of each place, on its label and on its card. */
function placesOf(s, t, steps) {
  const paf = (i) => ({ on: steps[i], text: steps[i] ? 'Antenne alignée' : 'Antenne à aligner' });
  const field = !t ? { on: false, text: 'Pas encore ouvert' } : t.done ? { on: false, text: 'Site refermé' }
    : t.elapsed < SHOT_MS ? { on: true, text: 'Tir en cours' } : { on: true, text: t.respawnIn <= 0 ? 'Cailloux réapparus' : 'Cailloux à miner' };
  return {
    paf1: { name: 'PAF-I', kind: "Plateforme d'alignement", ...paf(0) },
    paf2: { name: 'PAF-II', kind: "Plateforme d'alignement", ...paf(1) },
    paf3: { name: 'PAF-III', kind: "Plateforme d'alignement", ...paf(2) },
    olp: { name: 'OLP', kind: 'Laser en orbite', on: steps[3], text: steps[3] ? 'Batteries posées' : 'Batteries à poser' },
    bunker: { name: 'Bunker', kind: 'Poste de contrôle', on: steps[4], text: steps[4] ? (t ? 'Laser tiré' : 'Laser prêt') : "Carte d'accès à insérer" },
    field: { name: 'Zone d’impact', kind: 'Caverne ouverte par le laser', ...field },
  };
}

const PAUSE_KEY = 'staros.hathorPaused';

const USED_KEY = 'staros.hathorUsed';
let loaded = null; // the site, kept between two visits of the page
const load = () => import('./hathor3d.js').then(({ hathorSite }) => (loaded = hathorSite()));

/** Gets the 3D site ready before it is asked for: only its code for a player who has never opened it. */
export function useHathorPreload(hathor) {
  const s = hathor?.state, wanted = !!s && (!!s.firedAt || s.steps.some(Boolean));
  useEffect(() => {
    const used = wanted || localStorage.getItem(USED_KEY);
    // Once the first page is up.
    const timer = setTimeout(() => (used ? load().then((site) => site.ready) : import('./hathor3d.js')).catch((e) => console.warn('Hathor 3D', e)), PRELOAD_MS);
    return () => clearTimeout(timer);
  }, [wanted]);
}
const PRELOAD_MS = 5000;

/** The site in 3D. One touch on a place flies to it; it never ticks a step. */
export function HathorView({ hathor }) {
  const s = hathor?.state;
  const t = timer(hathor);
  useTick(1000, !!t && !t.done);
  const steps = s?.steps ?? [false, false, false, false, false];
  const host = useRef(null), site = useRef(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [build, setBuild] = useState(0); // goes up when the site has to be built again
  const [picked, setPicked] = useState(null);
  const [visited, setVisited] = useState(null); // the place of the step just ticked, while the camera shows it
  const [paused, setPaused] = useState(() => localStorage.getItem(PAUSE_KEY) === '1');
  const places = placesOf(s, t, steps);

  useEffect(() => {
    let gone = false;
    try { localStorage.setItem(USED_KEY, '1'); } catch { /* private browsing */ }
    const show = (s) => {
      if (gone) return undefined;
      site.current = s;
      s.attach(host.current, { select: setPicked, visit: setVisited, lost: () => { loaded = null; setReady(false); setBuild((n) => n + 1); } });
      push.current();
      return s.ready.then(() => { if (!gone) setReady(true); });
    };
    // Already there: shown in the same frame as the page.
    (loaded && !loaded.renderer.getContext().isContextLost() ? show(loaded) : load().then(show))?.catch((e) => { console.warn('Hathor 3D', e); if (!gone) setFailed(true); });
    return () => { gone = true; site.current?.detach(); site.current = null; };
  }, [build]);

  const push = useRef(null);
  push.current = () => site.current?.update({
    steps, shot: t ? t.elapsed / 1000 : null, done: !!t?.done, respawned: !!t && t.respawnIn <= 0, site: s?.site, paused, selected: picked, notes: places,
  });
  useEffect(() => push.current());

  const togglePause = () => {
    setPaused(!paused);
    try { localStorage.setItem(PAUSE_KEY, paused ? '0' : '1'); } catch { /* private browsing */ }
  };
  if (failed) return html`<${DrawnView} hathor=${hathor} />`;
  const place = places[visited ?? picked];
  return html`
    <section class="viewport hx-view hx-3d ${ready || loaded?.built ? 'ready' : ''} ${t && !t.done ? 'fired' : ''}">
      <div class="hx-stage" ref=${host}></div>
      <p class="hx-loading" aria-hidden=${ready}><i></i>Projection du site…</p>
      <${Hud} s=${s} t=${t} steps=${steps} back=${picked && (() => setPicked(null))} />
      <div class="hx-tools">
        <button class="sm-btn" aria-label=${paused ? 'Relancer le mouvement' : 'Figer le mouvement'} onClick=${togglePause}>${paused ? '▶' : '❚❚'}</button>
        <button class="sm-btn" aria-label="Recentrer" onClick=${() => site.current?.recenter()}>⌖</button>
      </div>
      ${place && html`
        <div class="hx-place ${place.on ? 'on' : ''}" key=${visited ?? picked}>
          <small>${place.kind}</small><b>${place.name}</b><span>${place.text}</span>
        </div>`}
    </section>`;
}

/** Title and timer ring over the scene. */
function Hud({ s, t, steps, back }) {
  const ringPct = t ? 1 - t.left / t.total : 0;
  const ringLen = 2 * Math.PI * 54;
  const charging = steps[4] && !t;
  return html`
    <div class="hx-hud">
      <div class="hx-head">
        ${back && html`<button class="sm-btn" aria-label="Vue d'ensemble" onClick=${back}>‹</button>`}
        <div class="hx-title">
          <small>HATHOR${s?.site ? ` · ${s.site.toUpperCase()}` : ''}</small>
          <b>${!t ? (charging ? 'Laser prêt' : `${steps.filter(Boolean).length} / ${STEPS.length} étapes`) : t.done ? 'Site refermé' : t.elapsed < SHOT_MS ? 'Tir en cours' : 'Laser tiré'}</b>
        </div>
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
    </div>`;
}

/** Without WebGL. Original 2D scene, drawn after public views of the sites (not taken from the game): a dusty moon
 *  under a banded gas giant, the orbital laser platform (spoked ring, emitter needle), the three
 *  alignment towers whose dishes swing onto the platform as they are ticked, the control bunker,
 *  and the shot: the emitter charges, the beam drops to the ground, then the rock field glows. */
function DrawnView({ hathor }) {
  const s = hathor?.state;
  const t = timer(hathor);
  useTick(1000, !!t && !t.done);
  const steps = s?.steps ?? [false, false, false, false, false];
  const fired = !!t && !t.done;
  // The shot sequence plays for its first seconds only (it picks up where it is if opened mid-way).
  const shooting = !!t && t.elapsed < SHOT_MS;
  const charging = steps[4] && !t;

  return html`
    <section class="viewport hx-view ${fired ? 'fired' : ''} ${t?.done ? 'closed' : ''} ${charging ? 'charging' : ''}">
      <svg class="hx-scene" viewBox="0 0 800 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="hx-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#06070c" /><stop offset="55%" stop-color="#17141c" /><stop offset="100%" stop-color="#4a3632" />
          </linearGradient>
          <linearGradient id="hx-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#8a6a5c" /><stop offset="25%" stop-color="#5e463d" /><stop offset="100%" stop-color="#1c1412" />
          </linearGradient>
          <linearGradient id="hx-dune" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6f5348" /><stop offset="100%" stop-color="#2a1e1a" />
          </linearGradient>
          <linearGradient id="hx-tower" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#b9b4ad" /><stop offset="55%" stop-color="#8f8a84" /><stop offset="56%" stop-color="#5f5b57" /><stop offset="100%" stop-color="#46423f" />
          </linearGradient>
          <linearGradient id="hx-dish" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#5a524c" /><stop offset="100%" stop-color="#231f1d" />
          </linearGradient>
          <radialGradient id="hx-giant-shade" cx="30%" cy="35%" r="75%">
            <stop offset="45%" stop-color="#000" stop-opacity="0" /><stop offset="100%" stop-color="#000" stop-opacity="0.85" />
          </radialGradient>
          <clipPath id="hx-giant-clip"><circle cx="118" cy="182" r="62" /></clipPath>
          <linearGradient id="hx-beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff6e0" /><stop offset="50%" stop-color="#ffb46b" /><stop offset="100%" stop-color="#ff5a2e" />
          </linearGradient>
          <radialGradient id="hx-hot" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fff3d6" /><stop offset="35%" stop-color="#ffa04a" /><stop offset="100%" stop-color="#ff4a1e" stop-opacity="0" />
          </radialGradient>
          <filter id="hx-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="7" /></filter>
          <filter id="hx-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" /></filter>
        </defs>

        <rect x="-200" width="1200" height="700" fill="url(#hx-sky)" />
        ${STARS.map(([x, y, r, d]) => html`<circle class="hx-star" cx=${x} cy=${y} r=${r} style=${{ animationDelay: `${d}s` }} />`)}

        <!-- banded gas giant -->
        <g class="hx-giant">
          <circle cx="118" cy="182" r="62" fill="#e7d6d4" />
          <g clip-path="url(#hx-giant-clip)" transform="rotate(-18 118 182)">
            ${BANDS.map(([y, h, c]) => html`<path d=${`M30 ${y + 64} Q80 ${y + 59} 120 ${y + 66} T210 ${y + 62} V${y + h + 64} Q160 ${y + h + 68} 120 ${y + h + 62} T30 ${y + h + 64} Z`} fill=${c} />`)}
          </g>
          <circle cx="118" cy="182" r="62" fill="url(#hx-giant-shade)" />
        </g>

        <!-- orbital laser platform -->
        <g class="hx-olp ${steps[3] ? 'on' : ''}" transform=${`translate(${OLP.x} ${OLP.y})`}>
          <g class="hx-olp-body">
            <path class="hx-olp-needle" d="M0 -118 V96" />
            <g transform="rotate(-24)">
              <ellipse class="hx-olp-ring" rx="82" ry="74" />
              <ellipse class="hx-olp-ring-lit" rx="82" ry="74" />
              <path class="hx-olp-spokes" d="M-80 0 H80 M0 -72 V72" />
            </g>
            <circle class="hx-olp-hub" r="13" />
            <g class="hx-olp-truss">
              <rect x="-9" y="14" width="18" height="16" /><rect x="-14" y="32" width="28" height="12" class="red" />
              <rect x="-8" y="46" width="16" height="22" /><path d="M-8 46 L8 68 M8 46 L-8 68" />
              <rect x="-30" y="34" width="14" height="6" /><rect x="16" y="34" width="14" height="6" />
              <rect x="-11" y="70" width="22" height="8" class="red" />
            </g>
            <path class="hx-olp-frame" d="M-26 66 A26 26 0 0 0 26 66" />
            <rect class="hx-olp-tip" x="-3" y="84" width="6" height="12" />
          </g>
          <circle class="hx-olp-charge" cy="98" r="9" />
          <circle class="hx-olp-charge halo" cy="98" r="20" filter="url(#hx-glow)" />
          <text y="-132">OLP</text>
        </g>

        <!-- distant ridges and dunes -->
        <path d="M-220 520 L-120 506 L-40 500 L50 512 L130 490 L220 506 L300 494 L370 510 L460 492 L540 508 L620 486 L700 504 L780 492 L880 508 L1020 500 V560 H-220 Z" fill="#3b2c2a" opacity="0.85" />
        <path d="M-220 552 Q-20 530 160 528 Q300 524 420 532 T1020 542 V720 H-220 Z" fill="url(#hx-ground)" />
        <path d="M-220 604 Q100 580 340 606 T1020 598 V720 H-220 Z" fill="url(#hx-dune)" opacity="0.8" />
        <path class="hx-rim" d="M-220 552 Q-20 530 160 528 Q300 524 420 532 T1020 542" />

        <!-- alignment beams from the dishes -->
        ${PAFS.map((p, i) => steps[i] && html`
          <line class="hx-link" x1=${p.fx} y1=${p.fy} x2=${OLP.x} y2=${OLP.y} style=${{ animationDelay: `${i * 0.3}s` }} />`)}

        <!-- rock field left by the laser -->
        <g class="hx-field">
          <ellipse class="hx-crater" cx=${IMPACT.x} cy=${IMPACT.y + 4} rx="62" ry="12" />
          ${ROCKS.map(([dx, dy, r], i) => html`
            <path class="hx-rock" d=${rock(IMPACT.x + dx, IMPACT.y + dy, r, i)} style=${{ animationDelay: `${(i % 5) * 0.4}s` }} />`)}
        </g>

        <!-- alignment towers -->
        ${PAFS.map((p, i) => html`
          <g class="hx-paf ${steps[i] ? 'on' : ''}" transform=${`translate(${p.x} ${p.y}) scale(${p.k})`}>
            ${BASE.map(([x, w, h]) => html`<g class="hx-bldg"><rect x=${x} y=${-h} width=${w} height=${h} />
              <rect class="hx-win" x=${x + 3} y=${-h + 4} width=${Math.max(3, w - 6)} height="2" /></g>`)}
            <path class="hx-tower" d="M-17 0 L-12 -104 H12 L17 0 Z" fill="url(#hx-tower)" />
            <path class="hx-tower-lines" d="M-16 -20 H16 M-15 -42 H15 M-14 -64 H14 M-13 -86 H13 M0 -104 V0" />
            <rect class="hx-head" x="-11" y="-121" width="22" height="18" rx="4" />
            <g transform="translate(0 -124)">
              <g class="hx-dish" style=${{ transform: `rotate(${steps[i] ? p.aim : p.aim + p.off}deg)` }}>
                <path class="hx-dish-bowl" d="M-36 -16 Q0 26 36 -16 Q0 0 -36 -16 Z" fill="url(#hx-dish)" />
                <path class="hx-dish-ribs" d="M-24 -5 L-22 -12 M-12 2 L-11 -8 M0 5 V-8 M12 2 L11 -8 M24 -5 L22 -12" />
                <path class="hx-dish-feed" d="M0 0 V-46 M-14 -10 L0 -46 L14 -10" />
                <circle class="hx-paf-light" cy="-47" r="3.5" />
              </g>
            </g>
            <text y="30">${p.label}</text>
          </g>`)}

        <!-- control bunker -->
        <g class="hx-bunker ${steps[4] ? 'on' : ''}" transform=${`translate(${BUNKER.x} ${BUNKER.y})`}>
          <path class="hx-bunker-mast" d="M30 -26 V-58 M24 -50 H36" />
          <circle class="hx-bunker-beacon" cx="30" cy="-60" r="3" />
          <path class="hx-bunker-body" d="M-46 0 L-40 -22 L-12 -30 H40 L46 0 Z" />
          <path class="hx-bunker-roof" d="M-40 -22 L-12 -30 H40" />
          <rect class="hx-bunker-door" x="-6" y="-16" width="16" height="16" />
          <rect class="hx-win" x="18" y="-20" width="16" height="3" />
          <text y="26">Bunker</text>
        </g>

        <!-- the shot -->
        ${shooting && html`
          <g class="hx-shot" key=${s.firedAt} style=${{ '--d': `${-t.elapsed / 1000}s` }}>
            <circle class="hx-shot-charge" cx=${OLP.x} cy=${OLP.y + 98} r="16" fill="url(#hx-hot)" />
            <polygon class="hx-shot-glow" points=${beam(9, 22)} filter="url(#hx-glow)" />
            <polygon class="hx-shot-core" points=${beam(2.5, 5)} fill="url(#hx-beam)" />
            <ellipse class="hx-shot-flash" cx=${IMPACT.x} cy=${IMPACT.y} rx="48" ry="18" fill="url(#hx-hot)" />
            <ellipse class="hx-shot-wave" cx=${IMPACT.x} cy=${IMPACT.y} rx="30" ry="8" />
            <ellipse class="hx-shot-wave two" cx=${IMPACT.x} cy=${IMPACT.y} rx="30" ry="8" />
            ${DEBRIS.map(([dx, h, d]) => html`
              <circle class="hx-shot-debris" cx=${IMPACT.x + dx} cy=${IMPACT.y} r="3"
                      style=${{ '--h': `${-h}px`, '--x': `${dx * 0.8}px`, animationDelay: `calc(var(--d) + ${6 + d}s)` }} />`)}
            <ellipse class="hx-shot-dust" cx=${IMPACT.x} cy=${IMPACT.y - 8} rx="60" ry="24" filter="url(#hx-soft)" />
          </g>`}
      </svg>

      <${Hud} s=${s} t=${t} steps=${steps} />
    </section>`;
}

// MARK: - Scene layout

/** How long the shot sequence lasts (charge, beam, impact, fade), in ms: one minute, as SHOT in hathor3d.js. */
const SHOT_MS = 60_000;
const OLP = { x: 420, y: 170 };
const IMPACT = { x: 420, y: 534 };
const BUNKER = { x: 580, y: 538 };
/** Towers: foot, scale (the middle one stands farther), and where the dish aims once aligned. */
const PAFS = [[120, 532, 0.95, 'PAF-I', 40], [275, 526, 0.68, 'PAF-II', -48], [705, 544, 1, 'PAF-III', -42]].map(([x, y, k, label, off]) => {
  const px = x, py = y - 124 * k; // dish pivot
  const aim = (Math.atan2(OLP.x - px, -(OLP.y - py)) * 180) / Math.PI;
  const r = (aim * Math.PI) / 180;
  return { x, y, k, label, off, aim, fx: px + Math.sin(r) * 47 * k, fy: py - Math.cos(r) * 47 * k };
});
/** Low buildings around each tower: x, width, height. */
const BASE = [[-58, 30, 14], [-36, 16, 22], [22, 26, 12], [44, 18, 18], [-80, 18, 9]];

/** A beam from the emitter to the ground, top and bottom half widths. */
function beam(top, bottom) {
  const y0 = OLP.y + 98;
  return `${OLP.x - top},${y0} ${OLP.x + top},${y0} ${IMPACT.x + bottom},${IMPACT.y} ${IMPACT.x - bottom},${IMPACT.y}`;
}

// A fixed sky, so it doesn't jump at each render.
const rand = (i, n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
const STARS = Array.from({ length: 90 }, (_, i) =>
  [Math.round(rand(i, 1) * 1200) - 200, Math.round(rand(i, 2) * 470), (0.4 + rand(i, 3) * 1.2).toFixed(1), (rand(i, 4) * 4).toFixed(1)]);
const BANDS = [[70, 14, '#c98f96'], [92, 8, '#f3e4e2'], [104, 18, '#b8737e'], [128, 7, '#ead2cf'], [140, 16, '#cf9aa0'],
  [162, 10, '#a86470'], [178, 14, '#e2c2c0'], [198, 9, '#bd7f88'], [214, 18, '#d9aeb0']];
const ROCKS = Array.from({ length: 16 }, (_, i) => [Math.round((rand(i, 5) - 0.5) * 120), Math.round((rand(i, 6) - 0.5) * 18), 4 + rand(i, 7) * 7]);
const DEBRIS = Array.from({ length: 14 }, (_, i) => [Math.round((rand(i, 8) - 0.5) * 100), 30 + rand(i, 9) * 90, rand(i, 10) * 0.5]);

/** An angular rock outline around a point. */
function rock(x, y, r, i) {
  const n = 6;
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * 2 * Math.PI + rand(i, k + 20);
    const d = r * (0.65 + rand(i, k + 30) * 0.45);
    return `${k ? 'L' : 'M'}${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d * 0.6).toFixed(1)}`;
  }).join(' ') + ' Z';
}

// MARK: - Over the scene, on the right: steps, laser, timer

export function HathorPanel({ hathor, connection, guide, onGuide, onClose }) {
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
      <button class="mode hx-guide ${guide ? 'on' : ''}" aria-pressed=${guide} onClick=${onGuide}>${guide ? 'Revenir au site en 3D' : 'Guide et minerais'}</button>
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
    </section>`;
}
