// The field « Chercher un réglage »: every setting by the name it has on its page (in the player's language), with the
// other words one may look for. A new setting on a page goes here too.

import { DECK_TILES } from './tiles.js';
import { POWER_SYSTEMS } from './power.js';
import { tr } from './i18n.js';

/** Section, page (see settings.js; null: the section itself), then the settings there: name, other words, and the text to
 *  point at when it isn't the name. */
const INDEX = [
  ['screen', null, [
    ["Tuiles du bas de l'écran", 'boutons, ordre, affichage'], ["Langue de l'application", 'traduction, français, anglais'],
    ['Casque mis', 'personnage, image'], ['Lampe torche allumée', 'personnage, image'],
  ]],
  ['screen', 'tiles', [
    ['Aperçu', 'tuile, bouton'], ['Afficher ou masquer une tuile', 'bouton, retirer, ajouter', 'Tuiles'], ['Taille et ordre des tuiles', 'déplacer, agrandir', 'Tuiles'],
    ['Ajouter un raccourci clavier', 'touche, clavier'], ["Rétablir l'ordre et les tailles par défaut", 'réinitialiser les tuiles'],
  ]],
  ['flight', null, [['Mes vaisseaux', 'crans, énergie, oublier'], ['Réglages fins', 'énergie'], ["Touches de l'énergie", 'touche, clavier'],
    ['Afficher les alertes', 'combat, missile, impact, collision'], ['Son des alertes', 'combat, missile, bruit, muet']]],
  ['flight', 'tuning', [
    ['Niveau après réinitialisation', 'énergie, allumage'], ['Pause entre deux crans', 'énergie, vitesse, délai'],
    ['Crans par système', 'énergie, vaisseau non réglé'], ['Quand un système monte', 'énergie, prend aux autres'],
  ]],
  ['map', null, [
    ['Positions de la souris', 'route, assistant, configurer, calibrer'], ['Tracer la route en touchant un favori', 'un appui, navigation'],
    ["Ouvrir la carte au départ d'un quantum", 'saut, voyage'], ['Vitesse et autres réglages', 'route, délai'],
  ]],
  ['map', 'route', [
    ['Bouton « annuler la route »', 'assistant, configurer'], ['Vitesse', 'route, souris, ralentir'], ['Fermer la Star Map du jeu à la fin', 'route, mobiGlas'],
  ]],
  ['map', 'favorites', [['Favoris', 'lieux, ordre, renommer, supprimer, destinations'], ['Ajouter un lieu absent de la carte', 'favori', '+ Ajouter un lieu absent de la carte']]],
  ['map', 'places', [['Lieux découverts', 'carte, partager, oublier']]],
  ['keys', null, [['Commande vocale', 'micro, parler, écouter, activer'], ['Touches utilisées par StarOS', 'clavier, accorder']]],
  ['keys', 'trigger', [["Mot d'appel", 'voix, micro, OK'], ['Touche à maintenir', 'voix, micro, parler']]],
  ['keys', 'say', [['Ce que tu peux dire', 'voix, phrases, commandes', 'Phrases'], ['Naviguer', 'voix, phrases, destination']]],
  ['keys', 'better', [['Voix améliorée', 'reconnaissance, télécharger, installer, féminine, masculine, Jessica, Pierre']]],
  ['keys', 'more', [['Exigence', 'voix, micro, stricte, souple'], ['Le PC répond à voix haute', 'voix, son']]],
  ['keys', 'used', [
    ['Star Map / mobiGlas', 'touche, clavier'], ["Tracer l'itinéraire", 'touche, clavier, route'], ['Réinitialiser la vue', 'touche, caméra'],
    ["Demander l'accès au hangar", 'touche, atterrir, décoller, tour de contrôle'], ['Réinitialiser', 'touche, énergie, synchroniser'],
    ["Soin d'urgence", 'soigner, seringue, délai, rapide, lent, macro'],
  ]],
  ['keys', 'shortcuts', [['Mes raccourcis', 'touche, clavier, tuile'], ['Ajouter un raccourci', 'touche, clavier, tuile']]],
  ['keys', 'gamekeys', [['Aide-mémoire', 'touches du jeu, clavier, chercher'], ['Changées par toi', 'touches du jeu, relire']]],
  ['keys', 'afk', [['Anti-AFK', 'déconnecté, inactif, rester connecté']]],
  ['group', null, [
    ['Groupe', 'créer, rejoindre, inviter, quitter'], ['Proposer de dire où je vais', 'position, lieu, carte, amis'], ['Amis', 'ajouter, code, demandes'], ['Mon profil', 'pseudo, code de secours, supprimer'],
    ['Serveur StarOS', 'adresse, en ligne, confidentialité, carte partagée'],
  ]],
  ['help', null, [['Connexion', 'bloqué, télémétrie, jeu, relier'], ['État du serveur', 'FPS, ping, shard, lag, ralentit'], ['Première ouverture', 'reprendre, étapes, bienvenue'], ['Nouveautés', 'mise à jour'], ['Signaler un bug', 'problème, rapport'], ['Version de StarOS', 'mise à jour'], ['Projet non officiel', 'à propos, CIG']]],
];

const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').toLowerCase();

/** The settings whose name, other words or place hold every word typed; those whose name does come first. */
export function search(query, state) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const list = INDEX.flatMap(([section, page, items]) => items.map(([name, more = '', at]) => ({ section, page, name, more, at })));
  // The player's own things, and what each row of tiles or list of phrases holds.
  for (const [name] of new Map(Object.values(DECK_TILES).flat().map(([, n]) => [n]))) list.push({ section: 'screen', page: 'tiles', name, more: 'tuile, bouton' });
  for (const [, name] of POWER_SYSTEMS) list.push({ section: 'keys', page: 'used', name, more: 'touche, énergie, augmenter, diminuer' });
  for (const c of state.voice?.commands ?? []) list.push({ section: 'keys', page: 'say', name: c.label, more: 'voix, phrase' });
  for (const s of state.nav?.shortcuts ?? []) list.push({ section: 'keys', page: 'shortcuts', name: s.name, more: 'raccourci, touche' });
  for (const s of Object.values(state.power?.settings?.ships ?? {})) list.push({ section: 'flight', page: null, name: s.name, more: 'vaisseau, crans' });
  for (const d of state.nav?.destinations ?? []) list.push({ section: 'map', page: 'favorites', name: d.name, more: 'favori, lieu' });
  const score = (item) => {
    const name = plain(tr(item.name)), all = `${name} ${plain(tr(item.more))}`;
    if (!words.every((w) => all.includes(w))) return 0;
    return name.startsWith(words.join(' ')) ? 3 : words.every((w) => name.includes(w)) ? 2 : 1;
  };
  return list.map((item) => ({ ...item, score: score(item) })).filter((item) => item.score
    && !((item.page === 'afk' && !state.nav?.afk) || (['trigger', 'say', 'better', 'more'].includes(item.page) && !state.voice) || (item.name === 'Commande vocale' && !state.voice)))
    .sort((a, b) => b.score - a.score).slice(0, 30);
}
