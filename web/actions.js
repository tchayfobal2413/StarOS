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
 * Master switch: one game action per tap. On = Flight Ready (power, systems and engines up, or
 * plain power on when the game doesn't offer it); off = ship power off, which shuts every system.
 */
export function masterAction(wantOn, available) {
  if (wantOn && available.has(FLIGHT_READY)) return FLIGHT_READY;
  return resolve(POWER_GROUPS[0], wantOn, available);
}
export const MASTER_MODES = { navigation: 'v_master_mode_set_nav', scm: 'v_master_mode_set_scm' };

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
  available.has(control.on) || available.has(control.off) || (control.toggle && available.has(control.toggle));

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
