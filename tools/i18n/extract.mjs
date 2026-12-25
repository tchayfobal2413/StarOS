// Lists the French texts of the app: the web app (web/*.js), the texts the bridge sends (bridge/src/*.rs)
// and the PC window (bridge/src/desktop.html). Each text is a key of the dictionaries in web/i18n, with its
// inserted values as {0}, {1}… (see web/i18n.js).
import fs from 'node:fs';
import path from 'node:path';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';

// 3D models, shaders, icons and data that hold no text shown to the player.
const SKIP_FILES = new Set(['icons.js', 'ships-data.js', 'character-pose.js', 'character-alerts.js', 'tracks.js', 'hathor-models.js', 'models.js', 'scene.js',
  'shield.js', 'exhaust.js', 'fx.js', 'bleed.js', 'character3d.js', 'i18n.js', 'boot.js', 'ship-camera.js', 'navfocus.js', 'stations.js',
  'zones3d.js', 'squad3d.js', 'hathor3d.js']);
const FR = /[àâäéèêëîïôöùûüçœÀÂÉÈÊÎÔÙÛÇ’]|\b(le|la|les|des|du|de|un|une|et|ou|ton|ta|tes|ici|pas|est|sur|dans|avec|pour|sans|en|au|aux|à|vers|par|plus|tout|aucun|aucune|déjà)\b/i;

// Text between tags is shown as it is: only the code-looking strings are filtered out.
function human(s, text = false) {
  const t = s.trim();
  if (t.length < 2 || !/[a-zA-ZÀ-ÿ]{2}/.test(t.replace(/\{\d\}/g, ''))) return false;
  if (text) return !/^[<.]/.test(t) && !/=\{\d\}|class=|onClick/.test(t);
  if (/^(https?:|\.\/|\/|#|data:|M\d)/.test(t) || /gl_|void main|uniform |varying |vec3 |smoothstep\(/.test(t)) return false;
  if (/^[a-z][a-zA-Z0-9_.-]*$/.test(t) || /^[A-Z0-9_]+$/.test(t)) return false;
  if (/^[\w.-]+\.(js|json|glb|png|svg|css|toml|txt|webp)$/.test(t)) return false;
  if (/^(rgba?|hsl|var|calc|translate|rotate|scale|cubic-bezier)\(/.test(t)) return false;
  if (/^[a-z0-9-]+( [a-z0-9-]+)+$/.test(t) && !FR.test(t)) return false; // class lists
  if (/^\(.*\)$/.test(t) && /:/.test(t)) return false; // media queries
  if (/^[<.]/.test(t) || /=\{\d\}/.test(t) || /^[a-z-]+: /.test(t) || /class=|onClick/.test(t)) return false;
  if (/^[a-z]+-\{\d\}$/.test(t) || /^[a-z]+\{\d\}$/.test(t) || /^\{\d\}[a-z]+$/.test(t) || t === "{0} self") return false; // ids such as board-{0}
  if (/^[a-z]+(-[a-z]+)* [a-z]-\{\d\}/.test(t) || /^[a-z]+:\{\d\}$/.test(t) || /\d+px|^translate3d\(/.test(t)) return false; // classes, keys, CSS
  return true;
}

// A line ending with this comment holds no text to translate. The voice commands use it: the PC only
// recognises French, so the phrases to say must stay as they are.
const OFF = /\/\/ i18n: off\s*$/;

export function extract(root) {
  const out = new Map();
  const add = (s, file, text = false) => {
    s = s.replace(/\s+/g, ' ').trim();
    if (!human(s, text)) return;
    if (!out.has(s)) out.set(s, new Set());
    out.get(s).add(file);
  };
  webTexts(path.join(root, 'web'), add);
  const page = fs.readFileSync(path.join(root, 'web/index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '');
  for (const [, t] of page.matchAll(/>([^<>]+)</g)) add(t, 'index.html', true);
  bridgeTexts(path.join(root, 'bridge/src'), add);
  const extra = path.join(path.dirname(new URL(import.meta.url).pathname), 'extra.json');
  if (fs.existsSync(extra)) for (const k of JSON.parse(fs.readFileSync(extra, 'utf8')).keys) add(k, 'extra.json', true);
  return out;
}

// ---- Web app ----

const alts = (e, depth = 0) => {
  if (depth > 3) return null;
  if (e.type === 'Literal' && typeof e.value === 'string') return [e.value];
  if (e.type === 'ConditionalExpression') {
    const a = alts(e.consequent, depth + 1), b = alts(e.alternate, depth + 1);
    return a && b ? [...a, ...b] : null;
  }
  if (e.type === 'LogicalExpression' && e.operator === '&&') { const b = alts(e.right, depth + 1); return b ? ['', ...b] : null; }
  if (e.type === 'TemplateLiteral' && e.expressions.length === 0) return [e.quasis[0].value.cooked];
  return null;
};

function templateKeys(tl) {
  let keys = [{ s: '', n: 0 }];
  tl.quasis.forEach((q, i) => {
    keys = keys.map((k) => ({ s: k.s + q.value.cooked, n: k.n }));
    if (i < tl.expressions.length) {
      const a = alts(tl.expressions[i]);
      if (a && a.length <= 4 && keys.length * a.length <= 16) {
        const next = [];
        for (const k of keys) for (const v of a) next.push({ s: k.s + v, n: k.n });
        keys = next;
      } else keys = keys.map((k) => ({ s: `${k.s}{${k.n}}`, n: k.n + 1 }));
    }
  });
  return keys.map((k) => k.s);
}

const NOT_TEXT_CALLS = new Set(['querySelector', 'getItem', 'setItem', 'removeItem', 'request', 'send', 'closest', 'getAttribute',
  'setAttribute', 'startsWith', 'endsWith', 'includes', 'split', 'replace', 'match', 'test', 'addEventListener',
  'removeEventListener', 'getElementById', 'getObjectByName', 'postMessage']);

function webTexts(dir, add) {
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js') && !SKIP_FILES.has(f)).sort()) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8').split('\n').map((l) => (OFF.test(l) ? l.replace(/'[^']*'/g, "''") : l)).join('\n');
    const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' });
    const skip = new Set();
    walk.full(ast, (n) => {
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'console') walk.full(n, (m) => skip.add(m));
      if (n.type === 'ImportDeclaration' || n.type === 'ImportExpression' || (n.type === 'ExportNamedDeclaration' && n.source)) walk.full(n, (m) => skip.add(m));
      if (n.type === 'Property' && !n.computed) skip.add(n.key);
      if (n.type === 'MemberExpression' && n.computed) skip.add(n.property);
      if (n.type === 'BinaryExpression' && /[=!]==?/.test(n.operator)) { skip.add(n.left); skip.add(n.right); }
      if (n.type === 'SwitchCase' && n.test) skip.add(n.test);
      if (n.type === 'TaggedTemplateExpression') skip.add(n.quasi);
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && NOT_TEXT_CALLS.has(n.callee.property.name)) skip.add(n.arguments[0]);
    });
    walk.full(ast, (n) => {
      if (skip.has(n)) return;
      if (n.type === 'Literal' && typeof n.value === 'string') add(n.value, f);
      if (n.type === 'TaggedTemplateExpression' && n.tag.name === 'html') {
        let inTag = false, buf = '';
        const flush = () => { if (buf) add(buf, f, true); buf = ''; };
        for (const q of n.quasi.quasis) {
          const s = q.value.cooked;
          for (let i = 0; i < s.length; i++) {
            const c = s[i];
            if (!inTag) { if (c === '<') { flush(); inTag = true; } else buf += c; }
            else if (c === '>') inTag = false;
            else {
              const m = s.slice(i).match(/^(placeholder|title|aria-label|alt|label|note|hint|button)=(?:"([^"]*)"|'([^']*)')/);
              if (m) { add(m[2] ?? m[3], f); i += m[0].length - 1; }
            }
          }
          flush();
        }
        walk.full(n.quasi, (m) => skip.add(m));
        for (const e of n.quasi.expressions) walk.full(e, (m) => skip.delete(m));
      }
      if (n.type === 'TemplateLiteral' && !skip.has(n)) {
        for (const k of templateKeys(n)) add(k, f);
        walk.full(n, (m) => { if (m !== n && m.type === 'Literal') skip.add(m); });
      }
    });
  }
}

// ---- Bridge ----

const RS_FR = /[àâäéèêëîïôöùûüçœÀÂÉÈÊÎÔÙÛÇ’]|\b(le|la|les|des|du|un|une|et|ton|ta|tes|pas|est|sur|dans|avec|pour|sans|aucun|aucune|de|en|au|vers|par)\b/i;

function bridgeTexts(dir, add) {
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.rs')).sort()) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8').split('#[cfg(test)]')[0];
    for (const full of src.split('\n')) {
      if (OFF.test(full)) continue;
      const line = /\bspec\("/.test(full) ? full.replace(/&\[.*\]/, '') : full; // the phrases of a voice command
      // Logs stay in French: they are for the developers.
      if (/\b(tracing::)?(info|warn|debug|error|trace)!\(|eprintln!|println!|log::/.test(line)) continue;
      // Texts passed to i18n::tr() are always taken, the others when they read as French.
      for (const [all, lit] of line.matchAll(/(?:\btr\(\s*)?"((?:[^"\\]|\\.)*)"/g)) {
        if (!all.startsWith('tr(') && (!RS_FR.test(lit) || !/[a-zA-Z]{3}/.test(lit))) continue;
        let n = 0;
        const s = lit.replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\n/g, ' ')
          .replace(/\{\{|\}\}|\{[^{}]*\}/g, (m) => (m === '{{' || m === '}}' ? m[0] : `{${n++}}`));
        add(s, `rs:${f}`);
      }
    }
  }
  const html = fs.readFileSync(path.join(dir, 'desktop.html'), 'utf8');
  const body = html.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, '');
  for (const [, t] of body.matchAll(/>([^<>]+)</g)) add(t, 'desktop.html');
  for (const [, t] of body.matchAll(/(?:placeholder|title|aria-label)="([^"]*)"/g)) add(t, 'desktop.html');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n')
    .split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  for (const m of script.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`([^`]*)`/g)) {
    const lit = (m[1] ?? m[2] ?? m[3]).replace(/\\(['"\\])/g, '$1');
    if (!FR.test(lit) || !/[a-zA-Z]{3}/.test(lit) || /[{}]|&&|\|\|/.test(lit.replace(/\$\{[^}]*\}|\{\d\}/g, ''))) continue;
    let n = 0;
    add(lit.replace(/\$\{[^}]*\}/g, () => `{${n++}}`), 'desktop.html');
  }
}
