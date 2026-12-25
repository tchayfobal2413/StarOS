// The Hathor guide: how a site is opened, what the cave holds, what it is worth and what Wikelo takes, the four sites,
// what is found in the facilities. Written from public sources, listed at the end of the page; each fact says how sure
// it is. Prices and contracts are a snapshot (CHECKED), not a live feed.

import { h } from './vendor/preact.js';
import { useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';
import { LOCALE } from './i18n.js';

const html = htm.bind(h);

/** When the figures were read, and the game versions they were given for. */
const CHECKED = '22/12/2026';

const TABS = [['run', 'Déroulé'], ['ores', 'Minerais'], ['wikelo', 'Wikelo'], ['sites', 'Sites'], ['loot', 'Matériel et butin'], ['sources', 'Sources']];

const PHASES = [
  { title: 'Aligner les 3 PAF', where: 'Au sol, une antenne par PAF', steps: [
    ['Fouille les bâtiments extérieurs : cartes bleues de maintenance.', 'guide'],
    ['Une carte bleue dans une borne imprime une carte rouge de sécurité, à usage unique.', 'guide'],
    ['Les cartes rouges ouvrent les salles de sécurité : prends-y 3 lames d’alignement.', 'wiki'],
    ['Insère les lames une par une dans la console. L’antenne bouge après chacune ; attends qu’elle ait fini avant la suivante.', 'wiki'],
    ['Chaque mouvement fait sortir des Valakkar juvéniles. Garde ton arme prête.', 'wiki'],
    ['Après la 3e lame, le garage devant l’antenne s’ouvre : prends la batterie industrielle GP-XP.', 'wiki'],
  ] },
  { title: 'Charger l’OLP', where: 'En orbite basse, au-dessus du site', steps: [
    ['Pose les 3 batteries GP-XP dans les réceptacles près des pads d’atterrissage.', 'wiki'],
    ['Dans le bâtiment principal, appuie sur le bouton d’amorçage : la borne à côté imprime la carte d’activation du laser.', 'wiki'],
  ] },
  { title: 'Tirer depuis le bunker', where: 'Au sol, à l’écart de la zone de tir', steps: [
    ['Le bunker n’est pas indiqué ; les joueurs le situent à environ 1 km de l’impact.', 'joueurs'],
    ['Insère la carte : le bouton de tir se découvre. Appuie dessus.', 'wiki'],
    ['Le tir dure environ 1 minute. N’approche pas avant qu’il s’arrête.', 'joueurs'],
  ] },
  { title: 'Miner la caverne', where: 'Ouverte 2 h', steps: [
    ['D’autres Valakkar juvéniles attendent à l’intérieur.', 'wiki'],
    ['Au bout de 2 h, la caverne s’effondre : joueurs tués, vaisseaux et véhicules détruits. Sors avant.', 'wiki'],
    ['Des cailloux réapparaissent, mais le délai varie selon les joueurs : 30 à 45 min. L’alerte de StarOS est réglée sur 45.', 'joueurs'],
  ] },
];
const TRUST = { wiki: 'Wiki', guide: 'Guide', joueurs: 'Joueurs' };

/** Price: best sale seen, per SCU. mass: kg per SCU. instability and resistance as in the game's data. */
const ORES = [
  { name: 'Carinite (Pure)', color: '#ff3b4e', rare: 'Très rare', mass: 650, instability: 300, resistance: 0.5, only: true,
    about: 'Veine pure à plus de 90 %. À ne pas confondre avec une Carinite de haute qualité : ce sont deux objets différents.', use: 'Sert uniquement aux échanges Wikelo. À garder.' },
  { name: 'Carinite', color: '#c8283c', rare: 'Cible principale', mass: 650, instability: 300, resistance: 0.5, only: true,
    about: 'Minéral rouge sombre, trouvé seulement dans les cavernes Hathor d’Aberdeen et de Daymar.', use: 'Wikelo : 50 contre 1 Wikelo Favor. Demandée aussi pour les fusils Parallax et les SMG Quartz.' },
  { name: 'Saldynium (Ore)', color: '#7fa7c9', mass: 2200, instability: 100, resistance: 0, price: 34000000, where: 'ArcCorp 045 (Wala)', few: '1 seul terminal relevé',
    about: 'Minerai de métal non volatil, le plus cher de la liste.', use: 'Wikelo, et canons à masse Sledge et Strife.' },
  { name: 'Jaclium (Ore)', color: '#c9a36a', mass: 1200, instability: 100, resistance: 0.5, price: 23000000, where: 'HDMS-Norgaard, HDMS-Anderson', few: '3 terminaux relevés',
    about: 'Forme rare du jahlium, pour des alliages très résistants.', use: 'Wikelo : armes, Ursa, Prospector.' },
  { name: 'Janalite', color: '#f2c14e', mass: 1400, instability: 300, resistance: 0.3, price: 1800000, where: 'HDMS-Hadley, HDMS-Stanhope, Seraphim',
    about: 'Précurseur d’antimatière, instable et coriace. Existe aussi hors Hathor, mais très rare.', use: 'Vente.' },
  { name: 'Hadanite', color: '#d77be0', mass: 2200, instability: 200, resistance: 0, price: 600000, where: 'Avant-postes Shubin, ArcCorp, HDMS',
    about: 'Cristal rose violacé.', use: 'Vente et fabrication (canons FL, fusils de précision).' },
  { name: 'Dolivine', color: '#7fbf6a', mass: 1400, instability: 0, resistance: 0.1, price: 160000, where: 'Shubin SM0-10 à SM0-22, ArcCorp 141 et 157',
    about: 'Gemme vert mat, facile à casser.', use: 'Vente et fabrication (optiques d’armes).' },
  { name: 'Aphorite', color: '#8fd0e8', mass: 1200, instability: 0, resistance: 0, price: 110000, where: 'Avant-postes Shubin, ArcCorp, HDMS, Rayari',
    about: 'Cristal décoratif aux teintes multiples, le plus facile à miner.', use: 'Vente et fabrication. À laisser si ton sac est plein.' },
];

/** What Wikelo gives, and the cave's share of what he asks: pure, carinite, saldynium, jaclium; then the rest. */
const DEALS = [
  ['Monnaie', [['1 Wikelo Favor', 0, 50, 0, 0, '']]],
  ['Véhicules', [
    ['Argo ATLS « Cool Metal »', 1, 0, 0, 0, '1 Favor, 1 ATLS'],
    ['RSI Ursa Medivac', 0, 0, 20, 20, '4 Favor'],
  ]],
  ['Vaisseaux', [
    ['MISC Fortune', 1, 0, 0, 0, '3 Favor'],
    ['MISC Prospector', 1, 20, 30, 40, '6 Favor'],
    ['RSI Zeus Mk II CL', 2, 15, 0, 0, '20 Favor, 10 casques Ace Interceptor'],
    ['RSI Constellation Taurus', 3, 0, 0, 0, '30 Favor, 3 perles AAA, 3 médailles cartographie'],
    ['MISC Starlancer MAX', 3, 0, 0, 0, '30 Favor, 10 casques Ace, 3 perles AAA'],
    ['Esperia Prowler Utility', 3, 0, 0, 0, '40 Favor, 3 perles AAA, 10 langues et 20 yeux de Yormandi'],
    ['Anvil F8C (Sneak)', 3, 0, 0, 0, '40 Favor, 15 DCHS-05, 3 perles AAA'],
    ['Anvil F8C (War)', 4, 0, 0, 0, '40 Favor, 4 perles AAA, 4 marqueurs tevarin'],
    ['MISC Starlancer TAC', 3, 0, 0, 0, '50 Favor, 15 casques Ace, 30 ASD Secure Drive, 3 DCHS-05, 3 perles AAA, 3 marqueurs tevarin'],
    ['Crusader A2 Hercules', 6, 0, 0, 0, '50 Favor, 20 Polaris Bit, 20 MG Scrip, 6 ASD, 6 DCHS-05, 6 perles AAA, 6 marqueurs tevarin'],
    ['RSI Polaris', 15, 20, 0, 0, '50 Favor, 15 Polaris Bit et beaucoup d’autres pièces'],
    ['Aegis Idris-P', 30, 50, 0, 0, '50 Favor, 50 Polaris Bit et beaucoup d’autres pièces ; rang « Very Best Customer »'],
  ]],
  ['Armes et armures', [
    ['F55 « Shadowflux »', 0, 0, 0, 20, '1 F55, 5 Vanduul Metal'],
    ['Parallax « Kopion Skull »', 0, 10, 15, 20, '1 Parallax, 20 cornes de Kopion de toundra'],
    ['Parallax « Military Skull »', 0, 10, 15, 20, '1 Parallax, 20 crocs de Valakkar juvénile irradiés'],
    ['Tripledown « Heatwave »', 0, 20, 0, 0, '1 Tripledown, 20 Bluemoon Fungus'],
    ['Strata Heatwave', 0, 30, 0, 0, '1 armure Strata complète, 4 RCMBNT-PWL-1, 2 et 3'],
    ['Monolith Shadowflux', 0, 0, 25, 0, '1 armure Monolith complète, 10 Vanduul Metal'],
  ]],
];

const SITES = [
  ['Attritus', 'Daymar', 'Le plus simple pour débuter : pas de chaleur extrême.'],
  ['Lamina', 'Daymar', 'Mêmes conditions qu’Attritus.'],
  ['Ruptura', 'Aberdeen', 'Chaleur extrême : armure Pembroke conseillée.'],
  ['Vivere', 'Aberdeen', 'Chaleur extrême : armure Pembroke conseillée.'],
];

const KIT = [
  ['Pyro RYT + OreBit', 'Pour casser les petits gisements à la main.'],
  ['Faisceau tracteur MaxLift', 'Pour les 3 batteries GP-XP.'],
  ['Vaisseau avec soute accessible', 'Pour porter les batteries des PAF à l’OLP. Un vaisseau de minage (MOLE, Prospector) n’aide pas ici.'],
  ['ROC ou ATLS GEO', 'En option, pour les gros gisements au sol.'],
  ['Sac, soins, munitions', 'Nine Tails, Valakkar et autres joueurs : la zone est PvPvE.'],
];

const LOOT = [
  ['Armes', 'S71 « Justified », C54 « Luckbringer » et « Justified », Karna « Rager », Custodian « Executive Edition », Parallax « Sanguine », Killshot, Pulverizer (et « Hemlock Camo »), ParaMed « Amalgam »'],
  ['Armures', 'Antium, Morningstar, Aztalan, Morozov-SH, Strata Lodestar, Pembroke, OMNI AFS, Novikov, Overlord, Deadhead'],
  ['Composants S1', 'Boucliers Forcewall, Allstop, Veil ; refroidisseurs Heatsafe, Bracer ; quantum Drift, Beacon ; générateurs Soniclite, Regulus, FierellCascade, DynaFlux'],
  ['Composant S2', 'Refroidisseur Arctic, dans le dernier garage'],
];

const SOURCES = [
  ['Align & Mine', 'https://starcitizen.tools/Align_%26_Mine', 'Wiki : déroulé, minerais, effondrement à 2 h'],
  ['Planetary alignment facilities', 'https://starcitizen.tools/Planetary_alignment_facilities', 'Wiki : butin des PAF'],
  ['Hathor Group', 'https://starcitizen.tools/Hathor_Group', 'Wiki : histoire'],
  ['Wikelo', 'https://starcitizen.tools/Wikelo', 'Wiki : contrats, données du jeu 4.10.3'],
  ['API Star Citizen Wiki', 'https://api.star-citizen.wiki', 'Masse, instabilité, résistance'],
  ['UEX', 'https://uexcorp.space', `Prix relevés par les joueurs, versions 4.10.3 et 5.0, lus le ${CHECKED}`],
  ['Guide Carinite ExpCarry', 'https://expcarry.com/star-citizen-carinite-farming-guide', 'Guide commercial, version 4.10.3 : cartes bleues, matériel, délais de respawn'],
];

const money = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString(LOCALE)} M` : n.toLocaleString(LOCALE));

const Gem = ({ color }) => html`
  <svg class="hw-gem" viewBox="0 0 40 44" aria-hidden="true">
    <path d="M20 2 L34 14 L29 36 L20 42 L11 36 L6 14 Z" fill=${color} opacity="0.55" />
    <path d="M20 2 L34 14 L20 20 Z" fill="#fff" opacity="0.4" /><path d="M20 20 L34 14 L29 36 Z" fill=${color} /><path d="M20 20 L20 42 L11 36 L6 14 Z" fill="#000" opacity="0.28" />
  </svg>`;

const Bar = ({ label, value, max, text }) => html`
  <div class="hw-bar"><span>${label}</span><i><b style=${{ width: `${Math.max(2, (value / max) * 100)}%` }}></b></i><em>${text}</em></div>`;

const views = {
  run: () => html`
    <p class="hw-lead">Trois antennes au sol visent un laser en orbite, le laser ouvre une caverne, et tu as 2 h pour la vider.</p>
    <ol class="hw-phases">${PHASES.map((p, i) => html`
      <li><header><b>${i + 1}</b><div><h3>${p.title}</h3><small>${p.where}</small></div></header>
        <ul>${p.steps.map(([text, from]) => html`<li><span>${text}</span><em class=${`hw-trust ${from}`}>${TRUST[from]}</em></li>`)}</ul></li>`)}</ol>
    <p class="hw-tip">Avant de tout lancer, survole les autres sites : une caverne déjà ouverte t’évite les phases 1 à 3, mais tu ne sais pas combien de temps il lui reste.</p>`,
  ores: () => html`
    <p class="hw-lead">Huit minerais dans la caverne. Prix : meilleure vente relevée par SCU sur UEX le ${CHECKED}, à vérifier avant de voler.</p>
    <div class="hw-ores">${ORES.map((o) => html`
      <article style=${{ '--gem': o.color }}>
        <header><${Gem} color=${o.color} /><div><h3>${o.name}</h3>${(o.rare || o.only) && html`<small>${[o.rare, o.only && 'Hathor uniquement'].filter(Boolean).join(' · ')}</small>`}</div>
          <strong>${o.price ? money(o.price) : '—'}<small>${o.price ? 'aUEC / SCU' : 'pas de prix relevé'}</small></strong></header>
        <p>${o.about}</p>
        <${Bar} label="Instabilité" value=${o.instability} max=${300} text=${o.instability} />
        <${Bar} label="Résistance" value=${o.resistance} max=${1} text=${`${Math.round(o.resistance * 100)} %`} />
        <dl><dt>Masse</dt><dd>${o.mass.toLocaleString(LOCALE)} kg / SCU</dd>
          ${o.where && html`<dt>Vente</dt><dd>${o.where}${o.few && html` <em>(${o.few})</em>`}</dd>`}
          <dt>Usage</dt><dd>${o.use}</dd></dl>
      </article>`)}</div>`,
  wikelo: () => html`
    <p class="hw-lead">Ce que Wikelo donne contre les minerais Hathor. Quantités en unités, données du jeu 4.10.3 ; vérifie le contrat sur place avant de livrer.</p>
    ${DEALS.map(([group, rows]) => html`
      <h3 class="hw-group">${group}</h3>
      <table class="hw-table"><thead><tr><th>Récompense</th><th>Pure</th><th>Carinite</th><th>Saldynium</th><th>Jaclium</th><th>Et aussi</th></tr></thead>
        <tbody>${rows.map(([name, ...r]) => html`<tr><th>${name}</th>${r.slice(0, 4).map((n) => html`<td class=${n ? 'n' : 'z'}>${n || '·'}</td>`)}<td class="x">${r[4]}</td></tr>`)}</tbody></table>`)}`,
  sites: () => html`
    <p class="hw-lead">Quatre lasers en orbite basse, chacun avec ses trois PAF au sol. Aucune source ne montre qu’un site donne plus de Carinite pure qu’un autre.</p>
    <div class="hw-sites">${SITES.map(([name, moon, text]) => html`<article class=${moon.toLowerCase()}><small>${moon}</small><h3>${name}</h3><p>${text}</p><span>OLP · PAF-I · PAF-II · PAF-III</span></article>`)}</div>
    <h3 class="hw-group">Hathor Group</h3>
    <p>Société minière fondée en 2399, connue pour avoir laissé des planètes dévastées, dont Lago dans le système Nexus. Elle met ses derniers fonds dans Stanton en 2853 et disparaît en 2864. Ses installations sont abandonnées depuis. En jeu, l’activité existe depuis l’Alpha 4.1.</p>`,
  loot: () => html`
    <h3 class="hw-group">À emporter</h3><dl class="hw-list">${KIT.map(([a, b]) => html`<dt>${a}</dt><dd>${b}</dd>`)}</dl>
    <h3 class="hw-group">À trouver dans les PAF</h3><p class="hw-lead">Liste tenue par les joueurs sur le wiki, sans taux d’apparition.</p>
    <dl class="hw-list">${LOOT.map(([a, b]) => html`<dt>${a}</dt><dd>${b}</dd>`)}</dl>`,
  sources: () => html`
    <p class="hw-lead">Page relue le ${CHECKED}. Les prix et contrats sont une copie à cette date : ils ne se mettent pas à jour seuls.</p>
    <dl class="hw-list">${SOURCES.map(([name, url, text]) => html`<dt><a href=${url} target="_blank" rel="noreferrer">${name}</a></dt><dd>${text}</dd>`)}</dl>
    <h3 class="hw-group">Ce qui n’est pas confirmé</h3>
    <ul class="hw-open"><li>La durée du tir (1 minute) : donnée par un joueur, aucune source écrite trouvée.</li><li>Le délai de respawn : 30 à 45 min selon les joueurs, rien d’officiel.</li>
      <li>La distance du bunker : environ 1 km d’après les guides.</li><li>Les fabrications à la Carinite et au Saldynium : les fiches d’armes les citent, la fiche des minerais dit qu’il n’y en a pas.</li></ul>`,
};

/** The guide, in place of the 3D view. */
export function HathorGuide({ onClose }) {
  const [tab, setTab] = useState('run');
  return html`
    <section class="viewport hw">
      <div class="hw-top"><button class="sm-btn" aria-label="Revenir au site en 3D" onClick=${onClose}>‹</button><h2>Guide Hathor</h2></div>
      <nav class="hw-tabs" role="tablist">${TABS.map(([id, label]) => html`<button role="tab" aria-selected=${tab === id} class=${tab === id ? 'on' : ''} onClick=${() => setTab(id)}>${label}</button>`)}</nav>
      <div class="hw-body" key=${tab} role="tabpanel">${views[tab]()}</div>
    </section>`;
}
