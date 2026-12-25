// Original line icons in a cockpit-display style: 24 × 24, angular strokes, drawn in currentColor.
// (Not taken from the game: its icons aren't licensed for reuse.)

import { h } from './vendor/preact.js';
import htm from './vendor/htm.js';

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
  view: 'M3 8 V4 H7 M17 4 H21 V8 M21 16 V20 H17 M7 20 H3 V16 M12 8.5 A3.5 3.5 0 1 0 12.01 8.5 M12 11.2 V12.8 M11.2 12 H12.8',
  vtol: 'M3 13 H21 M7 13 V9 H17 V13 M12 9 V5 M9 5 H15 M7 16 L5 21 M17 16 L19 21 M12 16 V21',
  person: 'M9.5 3 H14.5 V8 L13 9.5 H11 L9.5 8 Z M7 11.5 H17 L18 18 H15.5 V22 H8.5 V18 H6 Z',
  mobiglas: 'M4 8 H20 V16 H4 Z M7 8 V5 H17 V8 M7 16 V19 H17 V16 M7 11 H13 M7 13.5 H11 M16 11 V13.5',
  group: 'M9 4.5 A3 3 0 1 0 9.01 4.5 M2.5 20 V16.5 L5.5 13 H12.5 L15.5 16.5 V20 M15.5 5 A2.8 2.8 0 1 1 15.4 10.5 M17.5 13 H18.5 L21.5 16.5 V20',
  helmet: 'M4 15 V10 L7 5 H17 L20 10 V15 L18 19 H6 Z M7 10.5 H17 V14 L15.5 15.5 H8.5 L7 14 Z',
  wipe: 'M3 17 L12 6 L21 17 M12 21 L12 6 M7 21 H17 M5 13 H8 M16 13 H19',
  flashlight: 'M3 10 H12 L16 7 V17 L12 14 H3 Z M18.5 8 L21.5 6 M19 12 H22 M18.5 16 L21.5 18',
  inventory: 'M6 8 H18 L19.5 10 V20.5 H4.5 V10 Z M9 8 V5 H15 V8 M4.5 13 H19.5 M10.5 13 V15.5 H13.5 V13',
  pin: 'M12 22 L6 13 V8 L9 4 H15 L18 8 V13 Z M10 9 H14 V12 H10 Z',
  nav: 'M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z M12 10.5 V13.5',
  edit: 'M4 20 L4.8 15.8 L15.5 5 L19 8.5 L8.2 19.2 Z M13 7.5 L16.5 11 M14 20 H20',
  planet: 'M12 5.5 A6.5 6.5 0 1 0 12.01 5.5 M2.5 15 C5 18.5 19 11.5 21.5 8.5 C20.5 7 17.5 8 16 8.6',
  moon: 'M15.5 3.5 A8.5 8.5 0 1 0 20.5 15 A7 7 0 0 1 15.5 3.5 Z',
  station: 'M12 3 V21 M3 12 H21 M8.5 8.5 H15.5 V15.5 H8.5 Z M3 9.5 V14.5 M21 9.5 V14.5 M9.5 3 H14.5 M9.5 21 H14.5',
  city: 'M3 21 H21 M5 21 V11 H9 V21 M9 21 V5 L12 3 L15 5 V21 M15 21 V9 H19 V21',
  outpost: 'M3 20 H21 M5 20 V12 L12 7 L19 12 V20 M10 20 V15 H14 V20 M12 7 V3 L15 4.5 L12 6',
  star: 'M12 3 L14.6 9 L21 9.4 L16.1 13.6 L17.6 20 L12 16.6 L6.4 20 L7.9 13.6 L3 9.4 L9.4 9 Z',
  'star-on': 'M12 3 L14.6 9 L21 9.4 L16.1 13.6 L17.6 20 L12 16.6 L6.4 20 L7.9 13.6 L3 9.4 L9.4 9 Z',
  route: 'M5 19 A2 2 0 1 0 5.01 19 M19 3.5 L19 9.5 M16 6.5 L19 3.5 L22 6.5 M6.5 17.5 C11 13 13 16 19 9.5',
  trash: 'M4 6.5 H20 M9 6.5 V4 H15 V6.5 M6.5 6.5 L7.5 20 H16.5 L17.5 6.5 M10 10 V16.5 M14 10 V16.5',
  refresh: 'M20 12 A8 8 0 1 1 17.7 6.3 M20 3.5 V8.5 H15',
  search: 'M10.5 4 A6.5 6.5 0 1 0 10.51 4 M15.2 15.2 L21 21',
  hathor: 'M12 11 V21.5 M8 21.5 H16 M9.5 21.5 L12 15 L14.5 21.5 M7.5 4 A6.4 6.4 0 0 0 16.5 4 M12 11 L12 6.8 M18.5 2.5 L15 6 M5.5 2.5 L9 6',
  hangar: 'M3 21 V8 L12 3 L21 8 V21 M6.5 21 V11 H17.5 V21 M6.5 14 H17.5 M6.5 17 H17.5',
  fuse: 'M13.5 2.5 L5.5 13.5 H11 L9.8 21.5 L18.5 10 H13 Z',
  print: 'M4 5 H20 V19 H4 Z M4 10 H20 M7 15 H12',
  settings: 'M12 9 L14.6 10.5 V13.5 L12 15 L9.4 13.5 V10.5 Z M10.4 2.5 H13.6 L14.3 5.3 L16.8 6.7 L19.5 5.9 L21.1 8.7 L19 10.6 V13.4 L21.1 15.3 L19.5 18.1 L16.8 17.3 L14.3 18.7 L13.6 21.5 H10.4 L9.7 18.7 L7.2 17.3 L4.5 18.1 L2.9 15.3 L5 13.4 V10.6 L2.9 8.7 L4.5 5.9 L7.2 6.7 L9.7 5.3 Z',
  mic: 'M9 3 H15 V13 H9 Z M5.5 10.5 V13 L8.5 16.5 H15.5 L18.5 13 V10.5 M12 16.5 V21 M8.5 21 H15.5',
  micOff: 'M9 3 H15 V13 H9 Z M5.5 10.5 V13 L8.5 16.5 H15.5 L18.5 13 V10.5 M12 16.5 V21 M8.5 21 H15.5 M3.5 2.5 L20.5 19.5',
  mining: 'M2.5 3.5 L10 11 M6.5 2.5 L3.5 5.5 M10 11 L12.5 13.5 M12 14 L15.5 10.5 L21 12.5 L22 18.5 L17.5 22 L11.5 20.5 L10.5 16 Z M15 15 L17.5 17',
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
