// « Nouveautés »: what each update brings, shown once per device after the update, then kept in
// Réglages › Aide et à propos. To announce something, add an entry at the TOP of NEWS with the next id:
// a few items the player will notice, in plain words, no technical detail.
import { h } from './vendor/preact.js';
import { useState } from './vendor/preact-hooks.js';
import htm from './vendor/htm.js';
import { Icon } from './icons.js';
import { Portal } from './nav.js';
import { LOCALE } from './i18n.js';

const html = htm.bind(h);

/** Newest first. `items`: icon (icons.js), title, one or two sentences. */
export const NEWS = [
  {
    id: 12,
    date: '2026-12-28',
    items: [
      ['nav', 'Le temps de saut sur la carte', "Pendant un saut quantique, la carte affiche le temps et la distance qu'il reste, comme sur la page Vol."],
    ],
  },
  {
    id: 11,
    date: '2026-12-27',
    items: [
      ['mic', 'Deux voix de plus', "Jessica et Pierre rejoignent les dix voix de StarOS, dans Réglages › Touches et voix › Voix améliorée. Les réponses sont aussi plus naturelles : « Je sors le train »."],
    ],
  },
  {
    id: 10,
    date: '2026-12-27',
    items: [
      ['print', 'Des images en plus', "Bien plus de blueprints ont leur image. Quand elle montre une autre couleur ou l'ensemble complet, c'est écrit à côté."],
    ],
  },
  {
    id: 9,
    date: '2026-12-27',
    items: [
      ['print', 'Tes blueprints en images', "Chaque blueprint montre son image. La liste tient sur une seule colonne et commence par les derniers reçus."],
    ],
  },
  {
    id: 8,
    date: '2026-12-26',
    items: [
      ['pin', 'La carte te retrouve', "Le bouton ⌖ de la carte va maintenant jusqu'à l'endroit où tu es et zoome dessus."],
      ['mic', 'Voix améliorée réparée', "Son téléchargement s'arrêtait à la fin. Relance-le dans Réglages, Touches et voix : ce qui est déjà téléchargé est gardé."],
    ],
  },
  {
    id: 7,
    date: '2026-12-26',
    items: [
      ['warning', 'Alertes de combat', "Missile en approche, impact, collision proche : StarOS te prévient en grand et avec un son, et ton vaisseau 3D le montre. Tes leurres et tes brouilleurs sont à portée de doigt."],
      ['power', 'Qui fait ramer le jeu ?', "Le serveur, ta connexion ou ton PC : la réponse est en haut de l'écran. À activer une fois dans le jeu, voir Réglages › Aide et à propos › État du serveur."],
      ['refresh', 'Tes gains par session', "Hangar › Sessions montre les aUEC reçus et dépensés, ton gain par heure et tes meilleures sessions. Rien ne quitte ton PC."],
      ['pin', 'Retrouver ton équipement', "Après une mort, StarOS te montre où c'est arrivé et te propose la route quand tu reprends un vaisseau."],
      ['nav', 'Où sont tes amis', "Trace une route et dis à ton groupe où tu vas, ou touche ton lieu sur la carte puis « Je suis ici ». Chacun voit les autres sur la carte et les rejoint d'un appui."],
      ['group', 'Rendez-vous de groupe', "Choisis un lieu sur la carte et propose-le à ton groupe : chacun trace sa route d'un appui."],
    ],
  },
  {
    id: 6,
    date: '2026-12-26',
    items: [
      ['weapons', 'Ton vaisseau 3D tire avec toi', "Quand tu tires en jeu, des flammes et des traînées partent des canons de ton vaisseau dans StarOS. Le jeu indique seulement le recul : tous les canons s'animent ensemble, sans compter les tirs."],
    ],
  },
  {
    id: 5,
    date: '2026-12-26',
    items: [
      ['helmet', "Soin d'urgence en un appui", "Une nouvelle tuile à pied prend ta seringue (touche 4), l'utilise et reprend ton arme (touche 1). Ton personnage 3D fait le geste en même temps. Le délai se règle dans Réglages › Touches et voix : rapide, moyen ou lent."],
    ],
  },
  {
    id: 4,
    date: '2026-12-25',
    items: [
      ['ship', "L'Ursa s'affiche quand tu conduis", "Pour certains véhicules, le jeu n'envoie rien à StarOS : il les reconnaît maintenant à leur siège et affiche leur modèle 3D. La vitesse et l'état restent inconnus."],
      ['helmet', 'Ton personnage vérifie bien son casque', "Quand l'air est irrespirable, ses bras ne passent plus dans son dos : les deux mains viennent tenir le bas du casque."],
    ],
  },
  {
    id: 3,
    date: '2026-12-25',
    items: [
      ['ship', 'Cinq blindés Anvil en 3D', "Les Ballista (standard, Dunestalker et Snowblind), le Centurion et le Spartan : les huit roues tournent quand tu roules, la porte arrière du Spartan s'abaisse en rampe."],
      ['mining', "Le Minage s'ouvre au bon moment", "La page ne s'affiche plus toute seule quand tu quittes ton siège, en tourelle ou en copilote : seulement au poste d'un vaisseau ou véhicule de minage."],
    ],
  },
  {
    id: 2,
    date: '2026-12-25',
    items: [
      ['person', 'Ton personnage réagit au danger', "Fini les encarts d'alerte : froid, chaleur, radiations, air irrespirable, manque d'oxygène ou crimestat, c'est le personnage qui te le montre."],
      ['ship', 'Premiers véhicules terrestres en 3D', "Les Tumbril (six Cyclone, Nova, Storm et Storm AA) et les trois Ursa de RSI : roues et chenilles tournent quand tu roules, la porte arrière s'abaisse."],
    ],
  },
  {
    id: 1,
    date: '2026-12-24',
    items: [
      ['settings', 'StarOS mieux rangé', "Tout est dans la barre du bas. Activités réunit Hathor, le hangar exécutif, le minage, l'anti-AFK et leurs minuteurs. Les réglages tiennent en 6 rubriques, avec une recherche."],
      ['ship', 'La page Vol plus simple', "Huit grandes tuiles, et l'énergie en un appui à droite. Reste appuyé sur une tuile pour ranger, agrandir ou ajouter les tiennes. Si tu l'avais déjà fait, rien ne bouge."],
      ['nav', 'Des mots qui changent', "La page Nav s'appelle Carte : NAV ne désigne plus que le mode de vol. Les slots d'énergie s'appellent des crans."],
      ['mic', 'StarOS te comprend mieux', "Installe la voix améliorée dans Réglages, Touches et voix : tes phrases n'ont plus besoin d'être exactes, et dix voix agréables te répondent."],
      ['mic', "Micro en haut de l'écran", 'Touche-le pour activer ou couper la commande vocale, sans passer par les réglages.'],
      ['ship', 'Origin M80 en 3D', "Son escalier descend avec les portes, son train sort avec ses trappes et ses réacteurs s'allument."],
      ['ship', 'Vingt et une variantes en 3D', 'Les Cutlass Red, Blue et Steel, les Avenger Stalker et Warlock, toute la famille Constellation (Centaurus compris), les F7C Hornet Mk II, les Mustang et les Reliant ont chacun leur modèle.'],
      ['ship', 'Cutter, Vulture et Carrack en 3D', 'Le Cutter avec ses versions Scout et Rambler, le Vulture, le Carrack et le Carrack Expedition : portes, trains et moteurs bougent avec ton vaisseau.'],
      ['ship', 'Neuf vaisseaux Crusader en 3D', 'Intrepid, Ares Ion et Inferno, Spirit A1 et C1, Mercury Star Runner, Hercules A2, C2 et M2 : rampes, trains et moteurs bougent avec ton vaisseau.'],
      ['ship', 'Neuf vaisseaux Drake en 3D', 'Golem et Golem OX, Buccaneer, Herald, Pitbull, Caterpillar, Ironclad et Ironclad Assault, Marauder : portes, trains et moteurs bougent avec ton vaisseau.'],
      ['ship', 'Sept vaisseaux Esperia en 3D', 'Talon et Talon Shrike, Blade, Glaive, Stinger, Prowler et Prowler Utility : trains, ailes du Glaive et moteurs du Prowler bougent avec ton vaisseau.'],
      ['person', 'Le personnage en mode démo', "En démo, un bouton en haut de l'écran passe du vaisseau au personnage."],
      ['view', 'Cette fenêtre', 'Elle résume ce qui change à chaque mise à jour. Retrouve-la dans Réglages, Aide et à propos.'],
    ],
  },
];

const KEY = 'staros.news';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = () => { try { localStorage.setItem(KEY, String(NEWS[0].id)); } catch { /* private mode: shown again next time */ } };

/** Nothing was ever kept on this device: StarOS opens there for the first time (start.js). */
export const firstLaunch = (() => { try { return !Object.keys(localStorage).some((k) => k.startsWith('staros.')); } catch { return false; } })();

/** What this device has not seen: nothing on its very first launch, the last update when it never kept count. */
function unseen() {
  const seen = read();
  if (seen != null) return NEWS.filter((n) => n.id > Number(seen));
  if (!firstLaunch) return NEWS.slice(0, 1);
  write();
  return [];
}
// Worked out once, before the app keeps anything on the device.
const fresh = unseen();

/** The entries to show now, and what to call once read. */
export function useNews() {
  const [entries, setEntries] = useState(fresh);
  return [entries, () => { write(); setEntries([]); }];
}

const day = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });

export const NewsList = ({ entries }) => entries.map((entry) => html`
  <section class="news-entry" key=${entry.id}>
    <h3 translate=${false}>${day(entry.date)}</h3>
    <ul>${entry.items.map(([icon, title, text]) => html`
      <li key=${title}><${Icon} name=${icon} /><div><b>${title}</b><p>${text}</p></div></li>`)}
    </ul>
  </section>`);

export function News({ entries, version, onClose }) {
  return html`
    <${Portal}>
      <div class="modal-backdrop">
        <div class="modal news" role="dialog" aria-modal="true" aria-labelledby="news-title">
          <div class="modal-head">
            <h2 id="news-title">Nouveautés</h2>
            ${version && html`<small translate=${false}>StarOS ${version}</small>`}
          </div>
          <div class="news-body"><${NewsList} entries=${entries} /></div>
          <div class="modal-foot compact"><button class="mode on primary" onClick=${onClose}>C'est parti</button></div>
        </div>
      </div>
    <//>`;
}
