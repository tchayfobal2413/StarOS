// Motion layer: screen sweep, mode colour wave, tap flash and send confirmation, animated numbers.
// Display only: nothing here sends anything to the game.

import { useEffect, useRef, useState } from './vendor/preact-hooks.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A fixed element under <body>, created once. */
function layer(id) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    document.body.appendChild(el);
  }
  return el;
}

/** Restarts a CSS animation by removing and re-adding its class. */
function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** HUD line sweeping down the screen, when the page changes. */
export function sweep() {
  if (reduced()) return;
  replay(layer('fx-sweep'), 'go');
}

/** A ring in the new mode colour, spreading from (x, y): the master mode changed. */
export function wave(x, y) {
  if (reduced()) return;
  const el = layer('fx-wave');
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  replay(el, 'go');
}

/** Centre of the first element matching `selector`, or the middle of the screen. */
export function centerOf(selector) {
  const r = document.querySelector(selector)?.getBoundingClientRect();
  return r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2];
}

/**
 * Number easing towards `value` (ease-out), for speeds, percentages and levels.
 * Returns `value` itself while it is not a number.
 */
export function useTween(value, ms = 600) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (typeof value !== 'number' || typeof from.current !== 'number' || reduced()) {
      from.current = value;
      setShown(value);
      return undefined;
    }
    const start = from.current;
    const t0 = performance.now();
    let frame;
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms)); // the frame may have begun before t0
      const v = start + (value - start) * (1 - (1 - k) ** 3);
      from.current = v;
      setShown(v);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}

// MARK: - Taps

let lastTap = null;

/**
 * Ripple at the touch point of every button, and remembers the button so the reply to what it
 * sends can be shown on it (sending, then OK or refused).
 */
export function installTapFx(connection) {
  document.addEventListener('pointerdown', (event) => {
    const button = event.target.closest?.('button');
    if (!button || button.disabled || reduced()) return;
    const burst = document.createElement('i');
    burst.className = 'fx-burst';
    burst.style.left = `${event.clientX}px`;
    burst.style.top = `${event.clientY}px`;
    burst.addEventListener('animationend', () => burst.remove());
    document.body.appendChild(burst);
  }, true);
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('button');
    lastTap = button ? { button, at: performance.now() } : null;
  }, true);
  connection.tracker = track;
}

/**
 * Called by the connection when it sends something: returns a function to call with the outcome.
 * Only a send that follows a tap within a moment is shown, on the tapped button.
 */
function track() {
  const tap = lastTap;
  lastTap = null;
  if (!tap || performance.now() - tap.at > 600 || !tap.button.isConnected) return () => {};
  const frame = document.createElement('div');
  frame.className = 'fx-frame sending';
  frame.innerHTML = '<i></i><em>Envoi…</em>';
  const place = () => {
    const r = tap.button.getBoundingClientRect();
    Object.assign(frame.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  };
  place();
  document.body.appendChild(frame);
  const started = performance.now();
  return (ok) => {
    // Leave the progress bar a moment on screen, even for an instant reply.
    const wait = Math.max(0, 350 - (performance.now() - started));
    setTimeout(() => {
      if (!tap.button.isConnected) { frame.remove(); return; } // the tap led to another screen
      place();
      frame.className = `fx-frame ${ok ? 'ok' : 'fail'}`;
      frame.querySelector('em').textContent = ok ? '✓ OK' : '✕ Refusé';
      if (!ok && !reduced()) replay(tap.button, 'fx-shake');
      setTimeout(() => {
        frame.remove();
        tap.button.classList.remove('fx-shake');
      }, 1100);
    }, wait);
  };
}

/** A whole number that counts up or down to its new value. */
export function Count({ value, ms = 450 }) {
  const shown = useTween(value, ms);
  return typeof shown === 'number' ? Math.round(shown) : shown;
}
