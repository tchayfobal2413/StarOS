// Original line icons in a cockpit-display style: 24 × 24, angular strokes, drawn in currentColor.
// (Not taken from the game: its icons aren't licensed for reuse.)

import { h } from 'preact';
import htm from 'htm';

const html = htm.bind(h);

const PATHS = {
  power: 'M8 5.5 L4.5 9 V15.5 L8.5 19.5 H15.5 L19.5 15.5 V9 L16 5.5 M12 3 V11',
  weapons: 'M12 2 V7 M12 17 V22 M2 12 H7 M17 12 H22 M12 8.5 L15.5 12 L12 15.5 L8.5 12 Z M12 11.4 V12.6',
  shields: 'M12 2.5 L19.5 5.5 V13 L12 21.5 L4.5 13 V5.5 Z M8.5 10.5 L12 13.5 L15.5 10.5 M8.5 7.5 L12 10.5 L15.5 7.5',
  engines: 'M8 3 H16 V7.5 L19 13 H5 L8 7.5 Z M9.5 16 L8.5 20.5 M12 16 V22 M14.5 16 L15.5 20.5',
  doors: 'M3 21.5 V6 L6 3 H18 L21 6 V21.5 M7 21.5 V7.5 H10.8 V21.5 M13.2 21.5 V7.5 H17 V21.5 M2 21.5 H22',
  lock: 'M5.5 11 H18.5 V21 H5.5 Z M8 11 V7 L10 4 H14 L16 7 V11 M12 14.5 V17.5',
  unlock: 'M5.5 11 H18.5 V21 H5.5 Z M8 11 V7 L10 4 H14 L16 6 M12 14.5 V17.5',
  gear: 'M4 3.5 H20 M12 3.5 V13 M7.5 3.5 L12 8.5 L16.5 3.5 M12 13 L9.5 18 M5.5 20.5 H13.5 M9.5 18 V20.5',
  lights: 'M3 8.5 L9 6 V14 L3 11.5 Z M12 6.5 L21 3.5 M12 10 H21.5 M12 13.5 L21 16.5',
  heading: 'M12 3 L17.5 20.5 L12 16.5 L6.5 20.5 Z',
  altitude: 'M2.5 20 L9 9.5 L13 15 L16 11 L21.5 20 Z',
  warning: 'M12 3 L22 20.5 H2 Z M12 9.5 V14.5 M12 17 V17.6',
  preset: 'M4 6 H16 L19 3 M16 6 L19 9 M20 18 H8 L5 15 M8 18 L5 21 M7 10.5 H17 V13.5 H7 Z',
  gimbal: 'M12 4 A8 8 0 1 0 12.01 4 M12 1.5 V6.5 M12 17.5 V22.5 M1.5 12 H6.5 M17.5 12 H22.5 M10 12 H14',
  decoy: 'M12 21 V13 M12 13 L6 4 M12 13 L18 4 M12 13 L12 3 M4.5 2.5 H7.5 M10.5 1.5 H13.5 M16.5 2.5 H19.5',
  noise: 'M2 12 H5 L7 6 L10 18 L12 9 L14 15 L16 8 L18 16 L19.5 12 H22',
  nav: 'M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z M12 10.5 V13.5',
  pin: 'M12 21.5 L5.5 12 V7 L9 3 H15 L18.5 7 V12 Z M12 7 L14.5 9.5 L12 12 L9.5 9.5 Z',
  edit: 'M4 20 L4.8 15.8 L15.5 5 L19 8.5 L8.2 19.2 Z M13 7.5 L16.5 11 M14 20 H20',
  ship: 'M12 2.5 L15 8 V13 L21 17 V19.5 L15 18 L13.5 21.5 H10.5 L9 18 L3 19.5 V17 L9 13 V8 Z',
};

/** <Icon name="shields" /> — an inline SVG icon, sized by CSS (1em by default). */
export function Icon({ name, className = '' }) {
  return html`
    <svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
         stroke-width="1.6" stroke-linejoin="miter" stroke-linecap="square">
      <path d=${PATHS[name] ?? PATHS.ship} />
    </svg>`;
}
