// Game actions used by the controls.
//
// The names come from the list the game returns (seen in 5.0.205), not from CIG's documentation,
// which doesn't list them. The app only enables a control when the game currently offers its action.

export const POWER_GROUPS = [
  { id: 'ship', label: 'Vaisseau', icon: 'power', on: 'v_power_set_on', off: 'v_power_set_off', toggle: 'v_power_toggle',
    isOn: (p) => p.powerplants },
  { id: 'weapons', label: 'Armes', icon: 'weapons', on: 'v_power_set_weapons_on', off: 'v_power_set_weapons_off',
    toggle: 'v_power_toggle_weapons', isOn: (p) => p.weapons },
  { id: 'shields', label: 'Boucliers', icon: 'shields', on: 'v_power_set_shields_on', off: 'v_power_set_shields_off',
    toggle: 'v_power_toggle_shields', isOn: (p) => p.shieldGenerators && p.shieldEmitters },
  { id: 'thrusters', label: 'Moteurs', icon: 'engines', on: 'v_power_set_thrusters_on', off: 'v_power_set_thrusters_off',
    toggle: 'v_power_toggle_thrusters', isOn: (p) => p.engines },
];

export const DOORS = { on: 'v_open_all_doors', off: 'v_close_all_doors', toggle: 'v_toggle_all_doors' };
export const DOOR_LOCKS = { on: 'v_lock_all_doors', off: 'v_unlock_all_doors', toggle: 'v_toggle_all_doorlocks' };
export const GEAR = { on: 'v_deploy_landing_system', off: 'v_retract_landing_system', toggle: 'v_toggle_landing_system' };
export const LIGHTS = { on: 'v_lights_on', off: 'v_lights_off', toggle: 'v_lights' };
export const FLIGHT_READY = 'v_flightready';

/**
 * Camera reset (F4 + * on the keyboard in game). The game's list (seen in 4.x) doesn't offer it, so
 * the bridge presses the shortcut instead (see viewReset in nav.js); this action is used first if a
 * later version adds one about the view or camera that resets it.
 */
export function viewResetAction(available) {
  const names = [...available].filter((n) => /view|cam(era)?/i.test(n) && /reset|recenter|default/i.test(n));
  return names.find((n) => /^(v_)?view_reset$/i.test(n)) ?? names.sort((a, b) => a.length - b.length)[0] ?? null;
}

/**
 * VTOL: CIG doesn't document its action names, so they are found in the game's list. An explicit
 * on/off pair is used when the game has one, else a toggle.
 */
export function vtolControl(available) {
  const names = [...available].filter((n) => /vtol/i.test(n));
  const find = (re) => names.find((n) => re.test(n)) ?? null;
  const on = find(/(^|_)(on|enable|deploy|activate)(_|$)/);
  const off = find(/(^|_)(off|disable|retract|deactivate)(_|$)/);
  const toggle = find(/toggle/) ?? names.find((n) => n !== on && n !== off) ?? null;
  return { on, off, toggle };
}

/**
 * Master switch: one game action per tap. On = Flight Ready (power, systems and engines up, or
 * plain power on when the game doesn't offer it); off = ship power off, which shuts every system.
 */
export function masterAction(wantOn, available) {
  if (wantOn && available.has(FLIGHT_READY)) return FLIGHT_READY;
  return resolve(POWER_GROUPS[0], wantOn, available);
}
export const MASTER_MODES = { navigation: 'v_master_mode_set_nav', scm: 'v_master_mode_set_scm' };

// MARK: - Weapons
//
// CIG doesn't document the weapon action names, so they are found in the list the game sends:
// each control takes the first action whose name matches. Firing is never offered.

const NEVER = /attack|fire|shoot|trigger|missile_launch|launch_missile|eject|self_destruct|selfdestruct/;
// Weapon power stays in the Énergie panel.
/** Actions the app never offers: firing, ejecting, self-destruct. */
export const isNeverOffered = (name) => NEVER.test(name);
const isWeaponAction = (name) =>
  /weapon|gimbal|countermeasure|decoy|noise|preset/.test(name) && !NEVER.test(name) && !name.startsWith('v_power');

export const WEAPON_CONTROLS = [
  { id: 'preset', label: 'Groupe suivant', icon: 'preset', match: /preset|weapon_group|group_cycle|cycle_group/ },
  { id: 'gimbal', label: 'Gimbals', icon: 'gimbal', match: /gimbal/ },
  { id: 'decoy', label: 'Leurres', icon: 'decoy', match: /decoy|flare/ },
  { id: 'noise', label: 'Brouilleurs', icon: 'noise', match: /noise|chaff/ },
];

/** The game's weapon actions: `controls` maps a control id to its action, `others` lists the rest. */
export function weaponActions(available) {
  const names = [...available].filter(isWeaponAction).sort();
  const controls = {};
  for (const control of WEAPON_CONTROLS) {
    // Prefer the forward/next action when the game has a pair (next/previous).
    const candidates = names.filter((n) => control.match.test(n) && !Object.values(controls).includes(n));
    controls[control.id] = candidates.find((n) => !/prev|back|rev/.test(n)) ?? candidates[0] ?? null;
  }
  const used = new Set(Object.values(controls));
  return { controls, others: names.filter((n) => !used.has(n)) };
}

/** Readable label for a raw action name: v_weapon_cycle_aim → "weapon cycle aim". */
export const actionLabel = (name) => name.replace(/^v_/, '').replaceAll('_', ' ');

/**
 * Picks the action for a two-state control: the explicit on/off action matching the wanted state
 * (so a tap does what the button shows even if the state shown is a frame late), else the toggle.
 */
export function resolve(control, wantOn, available) {
  const explicit = wantOn ? control.on : control.off;
  if (available.has(explicit)) return explicit;
  if (control.toggle && available.has(control.toggle)) return control.toggle;
  return null;
}

export const canUse = (control, available) =>
  [control.on, control.off, control.toggle].some((name) => name && available.has(name));

/** French explanation of a trigger outcome. */
export function explain(outcome, message) {
  switch (outcome) {
    case 'ok': return null;
    case 'unknownAction': return "Action inconnue de cette version du jeu";
    case 'mapInactive': return "Action indisponible dans la situation actuelle (siège, mode…)";
    case 'rateLimited': return 'Trop rapide : réessaie dans un instant';
    case 'failed': return "Le jeu n'a pas pu exécuter l'action";
    case 'holdNotAllowed': return 'Cette action ne peut pas être maintenue';
    case 'filtered': return 'Le jeu bloque cette action en ce moment (menu, cinématique…)';
    case 'notConnected': return "Le jeu n'est pas connecté";
    default: return message || 'Réponse inattendue du jeu';
  }
}

/**
 * Character equipment buttons, with the names the game uses (seen in game); the pattern finds them
 * if the game spells them differently. One tap = one action.
 */
export const CHARACTER_CONTROLS = [
  { id: 'mobiglas', label: 'mobiGlas', icon: 'mobiglas', name: 'mobiglas', match: /mobi_?glas/i },
  { id: 'helmet', label: 'Casque', icon: 'helmet', name: 'toggleEquipHelmet', match: /helmet/i },
  { id: 'visor', label: 'Essuyer visière', icon: 'wipe', name: 'visor_wipe', match: /visor_?wipe/i },
  { id: 'flashlight', label: 'Lampe torche', icon: 'flashlight', name: 'toggle_flashlight', match: /flashlight/i },
  { id: 'inventory', label: 'Inventaire', icon: 'inventory', name: 'pc_pit_inventory', match: /inventory/i },
];

/** The character controls with the action found for each (null if the game doesn't offer it). */
export function characterControls(available) {
  const names = [...available];
  return CHARACTER_CONTROLS.map((c) => ({
    ...c,
    action: available.has(c.name) ? c.name : names.find((n) => !n.startsWith('v_') && c.match.test(n)) ?? null,
  }));
}
