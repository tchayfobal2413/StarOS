// Keeps the dictionaries of web/i18n in step with the French texts of the code.
//
//   node sync.mjs           adds the missing translations (with ANTHROPIC_API_KEY), drops the texts gone from the code
//   node sync.mjs --check   only reports the missing texts; exits 1 if there are any
//
// The PROD build runs it on each push (.github/workflows/bridge.yml): a new French text gets its English,
// German, Spanish and Chinese translations in the same build. Without the key, the build only lists them
// and the app shows them in French.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { extract } from './extract.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROOT, 'web/i18n');
// Must match LANGS in web/i18n.js.
const LANGS = {
  en: 'English (casual, second person "you", British spelling is fine)',
  de: 'German (informal "du", like a game companion app)',
  es: 'Spanish (informal "tú", neutral international Spanish)',
  zh: 'Simplified Chinese (zh-CN, concise UI wording)',
};
const check = process.argv.includes('--check');
const BATCH = 60;

const keys = [...extract(ROOT).keys()];
const placeholders = (s) => (s.match(/\{\d\}/g) || []).sort().join('');

const client = !check && (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) ? new Anthropic() : null;
const report = [];
let missingTotal = 0;

for (const [lang, style] of Object.entries(LANGS)) {
  const file = path.join(DIR, `${lang}.json`);
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const dict = {};
  for (const k of keys) if (k in old) dict[k] = old[k];
  const dropped = Object.keys(old).length - Object.keys(dict).length;
  let missing = keys.filter((k) => !(k in dict));
  let added = 0;
  if (client && missing.length) {
    for (let i = 0; i < missing.length; i += BATCH) {
      const batch = missing.slice(i, i + BATCH);
      try {
        const got = await translate(lang, style, batch, dict);
        for (const [fr, text] of Object.entries(got)) {
          if (batch.includes(fr) && typeof text === 'string' && text.trim() && placeholders(fr) === placeholders(text)) {
            dict[fr] = text;
            added++;
          }
        }
      } catch (error) {
        console.error(`${lang}: translation failed (${error.message}); these texts stay in French for now`);
      }
    }
    missing = keys.filter((k) => !(k in dict));
  }
  if (!check) {
    const ordered = Object.fromEntries(keys.filter((k) => k in dict).map((k) => [k, dict[k]]));
    fs.writeFileSync(file, `${JSON.stringify(ordered, null, 1)}\n`);
  }
  missingTotal += missing.length;
  report.push(`| ${lang} | ${keys.length - missing.length}/${keys.length} | ${added} | ${dropped} | ${missing.length} |`);
  if (missing.length) console.log(`${lang}: ${missing.length} untranslated\n  ${missing.slice(0, 30).join('\n  ')}`);
}

const summary = ['| Langue | Traduits | Ajoutés | Retirés | Manquants |', '|---|---|---|---|---|', ...report].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) {
  const note = client || check ? '' : '\n\nPas de secret `ANTHROPIC_API_KEY` : les nouveaux textes restent en français dans l\'app.';
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Traductions\n\n${summary}${note}\n`);
}
if (check && missingTotal) process.exit(1);

async function translate(lang, style, batch, dict) {
  // A sample of the existing dictionary keeps the vocabulary the same across the app.
  const sample = Object.entries(dict).slice(0, 300).map(([fr, t]) => `${fr}\t${t}`).join('\n');
  const schema = {
    type: 'object',
    properties: {
      translations: {
        type: 'array',
        items: { type: 'object', properties: { fr: { type: 'string' }, text: { type: 'string' } }, required: ['fr', 'text'], additionalProperties: false },
      },
    },
    required: ['translations'],
    additionalProperties: false,
  };
  const response = await client.messages.parse({
    model: 'claude-opus-5-6',
    max_tokens: 16000,
    output_config: { effort: 'low', format: jsonSchemaOutputFormat(schema) },
    system: [{
      type: 'text',
      cache_control: { type: 'ephemeral' },
      text: `You translate the interface of StarOS, a free, unofficial companion app for the game Star Citizen (iPad and PC), from French into ${style}.
Rules:
- Keep every placeholder such as {0} or {1} exactly, once each.
- Keep game names and terms as the game uses them in English: Star Map, Quantum, SCM, NAV, mobiGlas, Crimestat, aUEC, SCU, ship, place and item names, key names (LALT, F4…).
- Keep leading or trailing punctuation and spaces: a text that starts with ", " or ends with "(" is a piece of a sentence; translate it so the pieces still join.
- Short labels stay short. Return every French text given, with its translation.
Existing translations, for consistent vocabulary (French<TAB>translation):
${sample}`,
    }],
    messages: [{ role: 'user', content: JSON.stringify(batch) }],
  });
  if (response.stop_reason !== 'end_turn' || !response.parsed_output) throw new Error(`no usable output (${response.stop_reason})`);
  return Object.fromEntries(response.parsed_output.translations.map((t) => [t.fr, t.text]));
}
