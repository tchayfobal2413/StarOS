// Languages of the app. The code is written in French; the other languages are dictionaries that map each
// French text to its translation (web/i18n/<lang>.json, kept in step with the code by tools/i18n on each
// PROD build). Rather than wrapping every text of every page, the
// page is translated as it is drawn: each text node and label (placeholder, title, aria-label, alt) is
// looked up when Preact writes it, so the texts the bridge sends are translated too.
//
// A key is the French text with its numbers and inserted values as {0}, {1}…: "{0} vaisseaux",
// "Route vers {0}". A value inserted in a key is translated in its turn ("Énergie" in "{0} activé").
// A text missing from the dictionary stays in French: with localStorage['staros.i18n.missing'] = '1',
// the console lists them (window.staros_missing()).

export const LANGS = [['fr', 'Français'], ['en', 'English'], ['de', 'Deutsch'], ['es', 'Español'], ['zh', '中文']];
const KEY = 'staros.lang';

const known = (code) => LANGS.some(([c]) => c === code);
const chosen = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
const system = (navigator.language || 'fr').slice(0, 2).toLowerCase();
/** The language shown: the one chosen in the settings, else the iPad's, else English. */
export const lang = known(chosen) ? chosen : known(system) ? system : 'en';

/** The locale of numbers and dates: "1 250,5" in French, "1,250.5" in English. */
export const LOCALE = { fr: 'fr-FR', en: 'en-GB', de: 'de-DE', es: 'es-ES', zh: 'zh-CN' }[lang];

/** Changes the language; the page reloads to draw everything in it. */
export function setLang(code) {
  try { localStorage.setItem(KEY, code); } catch { /* private mode: the system language stays */ }
  location.reload();
}

let exact = null; // normalized French text -> translation
let patterns = []; // [regex, translation] for the keys with inserted values
/** Settles once the dictionary is read: boot.js waits for it before it loads the app. No `await` at the top of a
    module, which Safari has handled badly. */
export const ready = lang === 'fr' ? Promise.resolve() : (async () => {
  try {
    const response = await fetch(`./i18n/${lang}.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const dict = await response.json();
    exact = new Map();
    for (const [fr, tr] of Object.entries(dict)) {
      exact.set(fr, tr);
      if (fr === tr) continue; // a name kept as it is
      // A key made of inserted values only would match any text.
      if (/\{\d\}/.test(fr) && /[a-zA-ZÀ-ÿ]{2}/.test(fr.replace(/\{\d\}/g, ''))) patterns.push([compile(fr), tr]);
    }
    // The longest keys first: "Route vers {0} par {1}" before "Route vers {0}".
    patterns.sort((a, b) => b[0].source.length - a[0].source.length);
    document.documentElement.lang = lang;
  } catch (error) {
    console.warn('StarOS: dictionary not loaded, the app stays in French', error);
    return;
  }
  translatePage();
})();

function compile(key) {
  const parts = key.split(/(\{\d\})/);
  const order = [];
  const source = parts.map((p) => {
    const m = p.match(/^\{(\d)\}$/);
    if (m) { order.push(Number(m[1])); return '(.+?)'; }
    return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('');
  const re = new RegExp(`^${source}$`, 's');
  re.order = order;
  return re;
}

const NUMBER = /[-+−]?\d+(?:[ \u00a0\u202f.,]\d+)*/g;
const fill = (text, values) => text.replace(/\{(\d)\}/g, (all, i) => values[i] ?? all);
const missing = new Set();
const cache = new Map();

/** Translates one French text; what is not in the dictionary comes back as it is. */
export function tr(text) {
  if (!exact || typeof text !== 'string') return text;
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const lead = text.match(/^\s*/)[0], tail = text.slice(lead.length).match(/\s*$/)[0];
  const core = text.slice(lead.length, text.length - tail.length).replace(/\s+/g, ' ');
  let out = core && /[a-zA-ZÀ-ÿ]/.test(core) ? lookup(core) : core;
  if (out === undefined) {
    out = core;
    if (missing.size < 2000 && !missing.has(core)) missing.add(core);
  }
  const result = lead + out + tail;
  if (cache.size > 5000) cache.clear();
  cache.set(text, result);
  return result;
}

function lookup(core) {
  const direct = exact.get(core);
  if (direct !== undefined) return direct;
  // Numbers as {0}, {1}…
  const numbers = [];
  const normalized = core.replace(NUMBER, (n) => `{${numbers.push(n) - 1}}`);
  if (numbers.length && numbers.length < 10) {
    const t = exact.get(normalized);
    if (t !== undefined) return fill(t, numbers);
  }
  // Keys with inserted values, each value translated in its turn.
  for (const [re, t] of patterns) {
    const m = core.match(re);
    if (!m) continue;
    const values = [];
    re.order.forEach((index, i) => { values[index] = tr(m[i + 1]); });
    return fill(t, values);
  }
  // A punctuation mark at the end ("Réglages :", "Chargement…").
  const end = core.match(/^(.*?)(\s*[:…!?.]+)$/s);
  if (end && end[1]) {
    const t = lookup(end[1]);
    if (t !== undefined) return t + end[2];
  }
  // Parts joined by a separator ("Stanton · Hurston", "Alt G. + F5").
  const parts = core.split(/( · | — | – | \/ | › | \+ )/);
  if (parts.length > 1) {
    let any = false;
    const out = parts.map((p, i) => {
      if (i % 2) return p;
      const t = /[a-zA-ZÀ-ÿ]/.test(p) ? lookup(p) : undefined;
      if (t !== undefined) any = true;
      return t ?? p;
    }).join('');
    if (any) return out;
  }
  return undefined;
}

// ---- The page, translated as it is drawn ----

const ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE']);
const written = new WeakMap(); // text node -> what we wrote in it
const writtenAttr = new WeakMap(); // element -> {attribute: what we wrote}

function textNode(node) {
  const parent = node.parentNode;
  if (!parent || SKIP.has(parent.nodeName) || parent.closest?.('[translate="no"], [contenteditable="true"]')) return;
  const data = node.data;
  if (written.get(node) === data) return; // our own write
  const t = tr(data);
  if (t !== data) { written.set(node, t); node.data = t; } else written.delete(node);
}

function attributes(el) {
  if (el.closest('[translate="no"]')) return;
  let mine = writtenAttr.get(el);
  for (const name of ATTRIBUTES) {
    const value = el.getAttribute(name);
    if (value == null || mine?.[name] === value) continue;
    const t = tr(value);
    if (t !== value) {
      if (!mine) writtenAttr.set(el, (mine = {}));
      mine[name] = t;
      el.setAttribute(name, t);
    }
  }
}

function walk(root) {
  if (root.nodeType === 3) return textNode(root);
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  attributes(root);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = it.nextNode(); n; n = it.nextNode()) {
    if (n.nodeType === 3) textNode(n);
    else if (!SKIP.has(n.nodeName)) attributes(n);
  }
}

/** Translates the page, and what is drawn in it from then on. */
function translatePage() {
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') textNode(r.target);
      else if (r.type === 'attributes') attributes(r.target);
      else for (const n of r.addedNodes) walk(n);
    }
  });
  const start = () => {
    walk(document.body);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  document.title = tr(document.title);

  let debug = false;
  try { debug = localStorage.getItem('staros.i18n.missing') === '1'; } catch { /* no storage */ }
  window.staros_missing = () => [...missing];
  if (debug) setInterval(() => { if (missing.size) console.info('StarOS i18n, untranslated:', [...missing]); }, 30000);
}
