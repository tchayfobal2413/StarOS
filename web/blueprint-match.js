// Finds the blueprints of the full list under the names the game gives in its log. The list is in
// English; the game may name things in French. No display in here.

import { LOCALE } from './i18n.js';

const fold = (text) => (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const compact = (text) => fold(text).replace(/[^a-z0-9]/g, '');

/** Common words of item names, in French → in the list. The names proper stay the same. */
const WORDS = {
  casque: 'helmet', torse: 'core', plastron: 'core', buste: 'core', bras: 'arms', jambes: 'legs', jambieres: 'legs',
  sac: 'backpack', dos: '', combinaison: 'undersuit', pistolet: 'pistol', fusil: 'rifle', precision: 'sniper', pompe: 'shotgun',
  mitrailleuse: 'lmg', chargeur: 'magazine', batterie: 'battery', refroidisseur: 'cooler', bouclier: 'shield', generateur: 'generator',
  quantique: 'quantum', moteur: 'drive', canon: 'cannon', leger: 'light', legere: 'light', lourd: 'heavy', lourde: 'heavy', moyen: 'medium', moyenne: 'medium',
  tactique: 'tactical', couteau: 'knife', a: '', de: '', du: '', des: '', d: '', la: '', le: '', les: '', l: '', the: '', of: '',
};
const words = (name) => fold(name).split(/[^a-z0-9]+/).filter(Boolean)
  .map((w) => (Object.hasOwn(WORDS, w) ? WORDS[w] : w)).filter(Boolean).sort().join(' ');

const KINDS = [
  // [pattern on the kind, label, group]
  [/helmet/, 'Casque', 'armor'], [/undersuit/, 'Combinaison', 'armor'], [/backpack/, 'Sac à dos', 'armor'], [/torso|core/, 'Torse', 'armor'],
  [/arms?(?![a-z]*or)/, 'Bras', 'armor'], [/legs?/, 'Jambes', 'armor'], [/armou?r|clothing/, 'Tenue', 'armor'],
  [/magazine|ammo/, 'Chargeur', 'gear'], [/attachment|optic|barrel/, 'Accessoire', 'gear'], [/weaponpersonal|fps|pistol|rifle|shotgun|smg|lmg|sniper|melee|grenade/, 'Arme', 'weapon'],
  [/cooler/, 'Refroidisseur', 'ship'], [/shield/, 'Bouclier', 'ship'], [/quantum/, 'Moteur quantique', 'ship'], [/power ?plant/, 'Générateur', 'ship'],
  [/radar/, 'Radar', 'ship'], [/weapongun|weapon|missile|turret|mining|salvage|tractor/, 'Équipement de vaisseau', 'ship'],
];
export const GROUPS = [['all', 'Tout'], ['armor', 'Armures'], ['weapon', 'Armes'], ['gear', 'Accessoires'], ['ship', 'Vaisseau'], ['other', 'Autres']];

/** { label, group } of a blueprint: from its kind, else from its name. */
export function kindOf({ kind, name }) {
  for (const text of [(kind ?? '').toLowerCase().replace(/^char_armor_/, ''), words(name)]) {
    const hit = text && KINDS.find(([re]) => re.test(text));
    if (hit) return { label: hit[1], group: hit[2] };
  }
  return { label: 'Objet', group: 'other' };
}

/**
 * The rows to show: every blueprint of the list (those making the same thing in one row), then those
 * received that the list doesn't have. `names`: { name in the game: when, 0 if unknown }.
 * A row: { id in the list, missions (how many give it, null if unknown), name, label, group, seconds, needs, given, owned, at, names: [names in the game] }.
 */
export function merge(list, names) {
  const rows = new Map(), byWords = new Map();
  for (const entry of list ?? []) {
    const key = compact(entry.name);
    if (!key) continue;
    const known = rows.get(key);
    if (known) {
      known.given ||= entry.default;
      if ((entry.missions ?? 0) > (known.missions ?? 0)) { known.missions = entry.missions; known.id = entry.id; }
      continue;
    }
    const { label, group } = kindOf(entry);
    const row = { key, id: entry.id, missions: entry.missions ?? null, name: entry.name, label, group, seconds: entry.seconds, needs: entry.needs ?? [], given: !!entry.default, listed: true, owned: false, at: 0, names: [] };
    rows.set(key, row);
    const w = words(entry.name);
    byWords.set(w, byWords.has(w) ? null : row); // two things with the same words: neither is sure
  }
  for (const [name, at] of Object.entries(names ?? {})) {
    const key = compact(name) || name;
    let row = rows.get(key) ?? byWords.get(words(name));
    if (!row) {
      const { label, group } = kindOf({ name });
      row = { key, id: null, missions: null, name, label, group, seconds: null, needs: [], given: false, listed: false, owned: false, at: 0, names: [] };
      rows.set(key, row);
    }
    row.owned = true;
    row.names.push(name);
    row.at = Math.max(row.at, at);
  }
  for (const row of rows.values()) row.owned ||= row.given;
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, LOCALE, { numeric: true, sensitivity: 'base' }));
}

export const SORTS = {
  /** Latest received first; then those owned since an unknown date, and those missing. */
  recent: (a, b) => b.at - a.at || b.owned - a.owned || a.given - b.given,
  name: () => 0,
};

/** The rows that answer a search: every word typed is in the name (or in its kind). */
export function search(rows, query) {
  const parts = fold(query).split(/\s+/).filter(Boolean);
  return parts.length ? rows.filter((r) => { const text = fold(`${r.name} ${r.label}`); return parts.every((p) => text.includes(p)); }) : rows;
}
