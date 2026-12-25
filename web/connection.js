// WebSocket link to the bridge, with automatic reconnection, and the app state it feeds.

import { explain } from './actions.js';
import { tr } from './i18n.js';

const CODE_KEY = 'staros.accessCode';

/** The access code: from the URL (#k=123456, kept so a home-screen shortcut keeps it) or saved. */
export function accessCode() {
  const fromHash = new URLSearchParams(location.hash.slice(1)).get('k');
  if (fromHash) {
    localStorage.setItem(CODE_KEY, fromHash.trim());
    return fromHash.trim();
  }
  return localStorage.getItem(CODE_KEY) ?? '';
}

export function saveAccessCode(code) {
  localStorage.setItem(CODE_KEY, code.trim());
  // Keep it in the URL so "Add to Home Screen" saves it too.
  history.replaceState(null, '', `#k=${encodeURIComponent(code.trim())}`);
}

/** What a phrase said to the PC gave: « Sortir le train », « Route vers Everus Harbor envoyée »… */
export const heardResult = ({ label, message }) =>
  (label && message.startsWith(label) ? tr(message) : [label, message].filter(Boolean).map(tr).join(' : '));

/**
 * State shared with the UI:
 * - link: 'connecting' | 'open' | 'closed' | 'needCode'
 * - status: the bridge's link to the game ({state: 'connected' | 'connecting' | 'disconnected' |
 *   'wrongPassphrase' | 'demo', error?})
 * - actions: Set of action names the game accepts now
 * - snapshot: the latest frame (see bridge/src/model.rs), or null
 * - feedback: {text, isError, id} after an action, or null
 * - nav: destination shortcuts and Star Map macro state (see bridge/src/nav.rs), or null
 * - catalog: Star Map catalog status ({state, count, updatedAt, error}); the list is at /catalog.json
 * - mining: screen reading status, signatures read and table status (see bridge/src/mining.rs), or null
 * - online: friends, group and server (see bridge/src/online.rs)
 * - voice: voice commands: settings, phrases, last one heard (see bridge/src/voice.rs)
 * - fleet, blueprints: the player's ships and blueprints (see bridge/src/fleet.rs, blueprints.rs)
 */
export class Connection {
  constructor() {
    this.state = { link: 'connecting', status: null, actions: new Set(), snapshot: null, feedback: null, nav: null, catalog: null, power: null, mining: null };
    this.listeners = new Set();
    this.pending = new Map();
    this.nextId = 1;
    this.retryDelay = 500;
    /** Set by fx.js: called on each send, returns a function taking the outcome (true = ok). */
    this.tracker = null;
    this.connect();
    document.addEventListener('visibilitychange', () => {
      // iPadOS freezes background tabs: reconnect at once when the app comes back.
      if (document.visibilityState === 'visible' && this.state.link === 'closed') this.connect();
    });
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  set(patch) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }

  connect() {
    clearTimeout(this.retryTimer);
    const code = accessCode();
    if (!code) {
      this.set({ link: 'needCode' });
      return;
    }
    this.socket?.close();
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${scheme}://${location.host}/ws?k=${encodeURIComponent(code)}`);
    this.socket = socket;
    this.set({ link: 'connecting' });
    socket.onmessage = (event) => this.receive(JSON.parse(event.data));
    socket.onclose = () => {
      if (this.socket !== socket) return;
      if (this.state.link === 'needCode') return;
      this.set({ link: 'closed', snapshot: null });
      this.retryTimer = setTimeout(() => this.connect(), this.retryDelay);
      this.retryDelay = Math.min(this.retryDelay * 2, 5000);
      for (const [, resolve] of this.pending) resolve({ outcome: 'notConnected', message: '' });
      this.pending.clear();
    };
  }

  receive(message) {
    switch (message.type) {
      case 'auth':
        if (message.ok) {
          this.retryDelay = 500;
          this.set({ link: 'open' });
        } else {
          this.set({ link: 'needCode' });
        }
        break;
      case 'status':
        this.set({ status: message.data });
        break;
      case 'app':
        // The PC was updated while this page stayed open: load the new page.
        if (this.state.app && this.state.app.version !== message.data.version) {
          location.reload();
          return;
        }
        this.set({ app: message.data });
        break;
      case 'actions':
        this.set({
          actions: new Set(message.data.map((a) => a.name)),
          categories: new Map(message.data.map((a) => [a.name, a.category])),
        });
        break;
      case 'snapshot':
        this.set({ snapshot: message.data });
        break;
      case 'nav':
        this.set({ nav: message.data });
        break;
      case 'power':
        this.set({ power: message.data });
        break;
      case 'hathor':
        // Offset between the PC's clock and this device's, for the timer.
        this.set({ hathor: { ...message.data, offset: message.data.now - Date.now() } });
        break;
      case 'activities':
        this.set({ activities: message.data });
        break;
      case 'sessions':
        this.set({ sessions: message.data });
        break;
      case 'fleet':
        this.set({ fleet: message.data });
        break;
      case 'blueprints':
        this.set({ blueprints: message.data });
        break;
      case 'layout':
        this.set({ layout: message.data });
        break;
      case 'voice': {
        // A phrase said to the PC: what it runs, then how it went. Not the one from before this page opened.
        const was = this.state.voice, heard = message.data.heard;
        this.set({ voice: message.data });
        // Turned on from the top bar, the reason of a microphone that doesn't open shows at once.
        if (was && message.data.settings.enabled && message.data.state === 'error' && was.state !== 'error' && message.data.error) {
          this.showFeedback(tr(message.data.error), true);
        }
        if (was && heard && (heard.n !== was.heard?.n || heard.outcome !== was.heard.outcome)) {
          const text = heard.outcome === 'unsure' ? `« ${heard.text} » : ${tr(heard.message)}` : heardResult(heard);
          this.showFeedback(text, heard.outcome === 'failed' || heard.outcome === 'unsure');
        }
        break;
      }
      case 'online':
        this.set({ online: message.data });
        break;
      case 'catalog':
        this.set({ catalog: message.data });
        break;
      case 'mining':
        this.set({ mining: message.data });
        break;
      case 'miningMarket': {
        const resolve = this.pending.get(message.id);
        this.pending.delete(message.id);
        resolve?.(message);
        break;
      }
      case 'result': {
        const resolve = this.pending.get(message.id);
        this.pending.delete(message.id);
        resolve?.(message.data);
        break;
      }
    }
  }

  /**
   * Sends one action to the game. Only call it from a control the player taps: CIG's licence
   * requires every action to come from a deliberate player input, never from telemetry updates.
   */
  async trigger(action) {
    const done = this.tracker?.() ?? (() => {});
    if (!action) {
      this.showFeedback('Action non disponible dans cette version du jeu', true);
      done(false);
      return false;
    }
    if (this.socket?.readyState !== WebSocket.OPEN) {
      this.showFeedback('PC non connecté', true);
      done(false);
      return false;
    }
    const id = this.nextId++;
    const reply = new Promise((resolve) => this.pending.set(id, resolve));
    this.socket.send(JSON.stringify({ type: 'trigger', id, action }));
    const { outcome, message } = await reply;
    if (outcome !== 'ok') this.showFeedback(explain(outcome, message), true);
    done(outcome === 'ok');
    return outcome === 'ok';
  }

  /**
   * Sends a destination message (navGo, navSave, navSettings, navCalibrate) and shows the answer.
   * Like trigger(), only from a control the player taps; `quiet` for a mere reading, which shows nothing on the last button touched. Returns the reply, or null when offline.
   */
  async request(type, payload, success = null, quiet = false) {
    const done = (quiet ? null : this.tracker?.()) ?? (() => {});
    if (this.socket?.readyState !== WebSocket.OPEN) {
      this.showFeedback('PC non connecté', true);
      done(false);
      return null;
    }
    const id = this.nextId++;
    const reply = new Promise((resolve) => this.pending.set(id, resolve));
    this.socket.send(JSON.stringify({ type, id, ...payload }));
    const result = await reply;
    if (result.outcome !== 'ok') this.showFeedback(result.message || explain(result.outcome, ''), true);
    else if (success) this.showFeedback(result.message || success, false);
    done(result.outcome === 'ok');
    return result;
  }

  /** Asks the bridge for data (no game action); resolves with the whole reply, or null when offline. */
  async ask(type, payload) {
    if (this.socket?.readyState !== WebSocket.OPEN) return null;
    const id = this.nextId++;
    const reply = new Promise((resolve) => this.pending.set(id, resolve));
    this.socket.send(JSON.stringify({ type, id, ...payload }));
    const result = await reply;
    return result?.type === 'miningMarket' ? result : null;
  }

  showFeedback(text, isError) {
    clearTimeout(this.feedbackTimer);
    const feedback = { text, isError, id: Date.now() };
    this.set({ feedback });
    this.feedbackTimer = setTimeout(() => {
      if (this.state.feedback === feedback) this.set({ feedback: null });
    }, 3000);
  }
}
