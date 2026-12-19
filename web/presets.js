// Weapon groups learned by watching the game: it only says which weapons are in the *selected*
// group, so each group is recorded when it becomes active, and kept per ship in localStorage.
// Read-only: the groups themselves are set in the game's MFD.

const KEY = 'staros.weaponGroups.';

/** The weapon list's fingerprint: a new loadout starts the learning again. */
const loadoutOf = (weapons) => weapons.map((w) => w.name).join('|');

export function loadGroups(ship) {
  try {
    return JSON.parse(localStorage.getItem(KEY + ship)) ?? null;
  } catch {
    return null;
  }
}

/**
 * Records the selected group from a weapons frame. Returns the (possibly unchanged) memory:
 * { loadout, groups: { [index]: { name, members: [bool per weapon] } } }.
 */
export function learnGroup(memory, ship, weapons) {
  const loadout = loadoutOf(weapons.list);
  const base = memory?.loadout === loadout ? memory : { loadout, groups: {} };
  const group = { name: weapons.presetName, members: weapons.list.map((w) => w.inPreset) };
  const known = base.groups[weapons.presetIndex];
  if (known && known.name === group.name && known.members.join() === group.members.join()) return base;
  const next = { loadout, groups: { ...base.groups, [weapons.presetIndex]: group } };
  try {
    localStorage.setItem(KEY + ship, JSON.stringify(next));
  } catch {
    // Private browsing: the grid still works for this session.
  }
  return next;
}

/** Number of group columns to show (groups are numbered from 1): at least 4, more if the game has more. */
export const groupCount = (memory, current) =>
  Math.max(4, current, ...Object.keys(memory?.groups ?? {}).map(Number));
