// Builds a hand-made ship model in headless Chromium and writes it to web/models/.
// Usage (from the repository root, needs the playwright package):
//   node tools/asgard/export.mjs            → web/models/anvil-asgard.glb (tools/asgard/asgard.js)
//   node tools/asgard/export.mjs polaris    → web/models/rsi-polaris.glb (tools/polaris/polaris.js)
//   node tools/asgard/export.mjs f7c        → web/models/f7c-hornet-mk-ii.glb (tools/f7c/f7c.js)
//   node tools/asgard/export.mjs f7a        → web/models/f7a-hornet-mk-ii.glb (tools/f7c/f7c.js, military version)
//   node tools/asgard/export.mjs f7cr|f7cs|f7cm → web/models/f7c-{r,s,m}-hornet-mk-ii.glb (tools/f7c/f7c.js, other civil versions)
//   node tools/asgard/export.mjs m80        → web/models/origin-m80.glb (tools/m80/m80.js)
//   node tools/asgard/export.mjs corsair    → web/models/drake-corsair.glb (tools/corsair/corsair.js)
//   node tools/asgard/export.mjs perseus    → web/models/rsi-perseus.glb (tools/perseus/perseus.js)
//   node tools/asgard/export.mjs aurora2    → web/models/aurora-mk-ii.glb (tools/aurora2/aurora2.js)
//   node tools/asgard/export.mjs pisces     → web/models/c8-pisces.glb (tools/pisces/pisces.js)
//   node tools/asgard/export.mjs c8r        → web/models/c8r-pisces.glb (tools/pisces/pisces.js, rescue livery)
//   node tools/asgard/export.mjs clipper    → web/models/drake-clipper.glb (tools/clipper/clipper.js)
//   node tools/asgard/export.mjs cutlass    → web/models/drake-cutlass-black.glb (tools/cutlass/cutlass.js)
//   node tools/asgard/export.mjs cutlass-{red,blue,steel} → web/models/drake-cutlass-….glb (tools/cutlass/cutlass.js, other versions)
//   node tools/asgard/export.mjs titan      → web/models/avenger-titan.glb (tools/titan/titan.js)
//   node tools/asgard/export.mjs gladius    → web/models/aegis-gladius.glb (tools/gladius/gladius.js)
//   node tools/asgard/export.mjs prospector → web/models/misc-prospector.glb (tools/prospector/prospector.js)
//   node tools/asgard/export.mjs freelancer → web/models/misc-freelancer.glb (tools/freelancer/freelancer.js)
//   node tools/asgard/export.mjs andromeda  → web/models/constellation-andromeda.glb (tools/andromeda/andromeda.js)
//   node tools/asgard/export.mjs mole       → web/models/argo-mole.glb (tools/mole/mole.js)
//   node tools/asgard/export.mjs shiv       → web/models/shiv.glb (tools/shiv/shiv.js)
//   node tools/asgard/export.mjs sabre      → web/models/sabre.glb (tools/sabre/sabre.js)
//   node tools/asgard/export.mjs vanguard   → web/models/vanguard.glb (tools/vanguard/vanguard.js)
//   node tools/asgard/export.mjs arrow      → web/models/arrow.glb (tools/arrow/arrow.js)
//   node tools/asgard/export.mjs {stalker,warlock} → web/models/avenger-….glb (tools/titan/titan.js, other holds)
//   node tools/asgard/export.mjs {aquila,taurus,phoenix,phoenix-emerald} → web/models/constellation-….glb (tools/andromeda/andromeda.js)
//   node tools/asgard/export.mjs cyclone → web/models/cyclone.glb (also cyclone-{tr,rn,rc,aa,mt}; tools/cyclone/cyclone.js)
//   node tools/asgard/export.mjs ballista → web/models/ballista.glb (also ballista-dunestalker, ballista-snowblind, centurion, spartan; tools/atlas/atlas.js)
//   node tools/asgard/export.mjs ursa → web/models/ursa.glb (also ursa-fortuna, ursa-medivac; tools/ursa/ursa.js)
//   node tools/asgard/export.mjs storm → web/models/storm.glb (also storm-aa; tools/storm/storm.js)
//   node tools/asgard/export.mjs nova → web/models/nova.glb (tools/nova/nova.js)
//   node tools/asgard/export.mjs glaive → web/models/glaive.glb (tools/glaive/glaive.js)
//   node tools/asgard/export.mjs prowler → web/models/prowler.glb (also prowler-utility; tools/prowler/prowler.js)
//   node tools/asgard/export.mjs stinger → web/models/stinger.glb (tools/stinger/stinger.js)
//   node tools/asgard/export.mjs blade → web/models/blade.glb (tools/blade/blade.js)
//   node tools/asgard/export.mjs talon → web/models/talon.glb (also talon-shrike; tools/talon/talon.js)
//   node tools/asgard/export.mjs marauder → web/models/marauder.glb (tools/marauder/marauder.js)
//   node tools/asgard/export.mjs ironclad → web/models/ironclad.glb (also ironclad-assault; tools/ironclad/ironclad.js)
//   node tools/asgard/export.mjs caterpillar → web/models/caterpillar.glb (also caterpillar-pirate, caterpillar-best-in-show; tools/caterpillar/caterpillar.js)
//   node tools/asgard/export.mjs pitbull → web/models/pitbull.glb (tools/pitbull/pitbull.js)
//   node tools/asgard/export.mjs herald → web/models/herald.glb (tools/herald/herald.js)
//   node tools/asgard/export.mjs buccaneer → web/models/buccaneer.glb (tools/buccaneer/buccaneer.js)
//   node tools/asgard/export.mjs golem → web/models/golem.glb (also golem-ox; tools/golem/golem.js)
//   node tools/asgard/export.mjs hercules-a2 → web/models/hercules-a2.glb (also hercules-c2, hercules-m2; tools/hercules/hercules.js)
//   node tools/asgard/export.mjs mercury → web/models/mercury.glb (tools/mercury/mercury.js)
//   node tools/asgard/export.mjs spirit-a1 | spirit-c1 → the same names in web/models (tools/spirit/spirit.js)
//   node tools/asgard/export.mjs ares-ion | ares-inferno → the same names in web/models (tools/ares/ares.js)
//   node tools/asgard/export.mjs intrepid → web/models/intrepid.glb (tools/intrepid/intrepid.js)
//   node tools/asgard/export.mjs carrack → web/models/carrack.glb (tools/carrack/carrack.js); carrack-expedition
//   node tools/asgard/export.mjs vulture → web/models/vulture.glb (tools/vulture/vulture.js)
//   node tools/asgard/export.mjs cutter → web/models/cutter.glb, also cutter-scout and cutter-rambler (tools/cutter/cutter.js)
//   node tools/asgard/export.mjs centaurus → web/models/centaurus.glb (tools/centaurus/centaurus.js)
//   node tools/asgard/export.mjs nomad      → web/models/nomad.glb (tools/nomad/nomad.js)
//   node tools/asgard/export.mjs mustang    → web/models/mustang.glb (tools/mustang/mustang.js)
//   node tools/asgard/export.mjs mustang-{vindicator,beta,gamma,delta,omega} → web/models/mustang-….glb (tools/mustang/mustang.js, other versions)
//   node tools/asgard/export.mjs zeus       → web/models/zeus.glb (tools/zeus/zeus.js)
//   node tools/asgard/export.mjs lightning  → web/models/lightning.glb (tools/lightning/lightning.js)
//   node tools/asgard/export.mjs eclipse    → web/models/eclipse.glb (tools/eclipse/eclipse.js)
//   node tools/asgard/export.mjs mantis     → web/models/mantis.glb (tools/mantis/mantis.js)
//   node tools/asgard/export.mjs redeemer   → web/models/redeemer.glb (tools/redeemer/redeemer.js)
//   node tools/asgard/export.mjs hull-a     → web/models/hull-a.glb (tools/hull-a/hull-a.js)
//   node tools/asgard/export.mjs retaliator → web/models/retaliator.glb (tools/retaliator/retaliator.js)
//   node tools/asgard/export.mjs reliant    → web/models/reliant.glb (tools/reliant/reliant.js)
//   node tools/asgard/export.mjs reliant-{mako,sen,tana} → web/models/reliant-….glb (tools/reliant/reliant.js, other versions)
//   node tools/asgard/export.mjs valkyrie   → web/models/valkyrie.glb (tools/valkyrie/valkyrie.js)
//   node tools/asgard/export.mjs starfarer  → web/models/starfarer.glb (tools/starfarer/starfarer.js, inachevé : réglages dans tools/starfarer/starfarer.json)
//   node tools/asgard/export.mjs defender   → web/models/defender.glb (tools/defender/defender.js, inachevé : réglages dans tools/defender/defender.json)
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = fileURLToPath(new URL('../..', import.meta.url));
const SHIPS = {
  asgard: { module: '/tools/asgard/asgard.js', build: 'buildAsgard', file: 'anvil-asgard.glb' },
  polaris: { module: '/tools/polaris/polaris.js', build: 'buildPolaris', file: 'rsi-polaris.glb' },
  f7c: { module: '/tools/f7c/f7c.js', build: 'buildF7C', file: 'f7c-hornet-mk-ii.glb' },
  f7a: { module: '/tools/f7c/f7c.js', build: 'buildF7A', file: 'f7a-hornet-mk-ii.glb' },
  f7cr: { module: '/tools/f7c/f7c.js', build: 'buildF7CR', file: 'f7c-r-hornet-mk-ii.glb' },
  f7cs: { module: '/tools/f7c/f7c.js', build: 'buildF7CS', file: 'f7c-s-hornet-mk-ii.glb' },
  f7cm: { module: '/tools/f7c/f7c.js', build: 'buildF7CM', file: 'f7c-m-hornet-mk-ii.glb' },
  m80: { module: '/tools/m80/m80.js', build: 'buildM80', file: 'origin-m80.glb' },
  corsair: { module: '/tools/corsair/corsair.js', build: 'buildCorsair', file: 'drake-corsair.glb' },
  perseus: { module: '/tools/perseus/perseus.js', build: 'buildPerseus', file: 'rsi-perseus.glb' },
  aurora2: { module: '/tools/aurora2/aurora2.js', build: 'buildAuroraMk2', file: 'aurora-mk-ii.glb' },
  pisces: { module: '/tools/pisces/pisces.js', build: 'buildC8Pisces', file: 'c8-pisces.glb' },
  c8r: { module: '/tools/pisces/pisces.js', build: 'buildC8RPisces', file: 'c8r-pisces.glb' },
  clipper: { module: '/tools/clipper/clipper.js', build: 'buildClipper', file: 'drake-clipper.glb' },
  cutlass: { module: '/tools/cutlass/cutlass.js', build: 'buildCutlassBlack', file: 'drake-cutlass-black.glb' },
  'cutlass-red': { module: '/tools/cutlass/cutlass.js', build: 'buildCutlassRed', file: 'drake-cutlass-red.glb' },
  'cutlass-blue': { module: '/tools/cutlass/cutlass.js', build: 'buildCutlassBlue', file: 'drake-cutlass-blue.glb' },
  'cutlass-steel': { module: '/tools/cutlass/cutlass.js', build: 'buildCutlassSteel', file: 'drake-cutlass-steel.glb' },
  titan: { module: '/tools/titan/titan.js', build: 'buildAvengerTitan', file: 'avenger-titan.glb' },
  stalker: { module: '/tools/titan/titan.js', build: 'buildAvengerStalker', file: 'avenger-stalker.glb' },
  warlock: { module: '/tools/titan/titan.js', build: 'buildAvengerWarlock', file: 'avenger-warlock.glb' },
  gladius: { module: '/tools/gladius/gladius.js', build: 'buildGladius', file: 'aegis-gladius.glb' },
  prospector: { module: '/tools/prospector/prospector.js', build: 'buildProspector', file: 'misc-prospector.glb' },
  freelancer: { module: '/tools/freelancer/freelancer.js', build: 'buildFreelancer', file: 'misc-freelancer.glb' },
  andromeda: { module: '/tools/andromeda/andromeda.js', build: 'buildAndromeda', file: 'constellation-andromeda.glb' },
  cyclone: { module: '/tools/cyclone/cyclone.js', build: 'buildCyclone', file: 'cyclone.glb' },
  'cyclone-tr': { module: '/tools/cyclone/cyclone.js', build: 'buildCycloneTR', file: 'cyclone-tr.glb' },
  'cyclone-rn': { module: '/tools/cyclone/cyclone.js', build: 'buildCycloneRN', file: 'cyclone-rn.glb' },
  'cyclone-rc': { module: '/tools/cyclone/cyclone.js', build: 'buildCycloneRC', file: 'cyclone-rc.glb' },
  'cyclone-aa': { module: '/tools/cyclone/cyclone.js', build: 'buildCycloneAA', file: 'cyclone-aa.glb' },
  'cyclone-mt': { module: '/tools/cyclone/cyclone.js', build: 'buildCycloneMT', file: 'cyclone-mt.glb' },
  'ballista': { module: '/tools/atlas/atlas.js', build: 'buildBallista', file: 'ballista.glb' },
  'ballista-dunestalker': { module: '/tools/atlas/atlas.js', build: 'buildDunestalker', file: 'ballista-dunestalker.glb' },
  'ballista-snowblind': { module: '/tools/atlas/atlas.js', build: 'buildSnowblind', file: 'ballista-snowblind.glb' },
  'centurion': { module: '/tools/atlas/atlas.js', build: 'buildCenturion', file: 'centurion.glb' },
  'spartan': { module: '/tools/atlas/atlas.js', build: 'buildSpartan', file: 'spartan.glb' },
  ursa: { module: '/tools/ursa/ursa.js', build: 'buildUrsa', file: 'ursa.glb' },
  'ursa-fortuna': { module: '/tools/ursa/ursa.js', build: 'buildUrsaFortuna', file: 'ursa-fortuna.glb' },
  'ursa-medivac': { module: '/tools/ursa/ursa.js', build: 'buildUrsaMedivac', file: 'ursa-medivac.glb' },
  storm: { module: '/tools/storm/storm.js', build: 'buildStorm', file: 'storm.glb' },
  'storm-aa': { module: '/tools/storm/storm.js', build: 'buildStormAA', file: 'storm-aa.glb' },
  nova: { module: '/tools/nova/nova.js', build: 'buildNova', file: 'nova.glb' },
  glaive: { module: '/tools/glaive/glaive.js', build: 'buildGlaive', file: 'glaive.glb' },
  prowler: { module: '/tools/prowler/prowler.js', build: 'buildProwler', file: 'prowler.glb' },
  'prowler-utility': { module: '/tools/prowler/prowler.js', build: 'buildProwlerUtility', file: 'prowler-utility.glb' },
  stinger: { module: '/tools/stinger/stinger.js', build: 'buildStinger', file: 'stinger.glb' },
  blade: { module: '/tools/blade/blade.js', build: 'buildBlade', file: 'blade.glb' },
  talon: { module: '/tools/talon/talon.js', build: 'buildTalon', file: 'talon.glb' },
  'talon-shrike': { module: '/tools/talon/talon.js', build: 'buildTalonShrike', file: 'talon-shrike.glb' },
  marauder: { module: '/tools/marauder/marauder.js', build: 'buildMarauder', file: 'marauder.glb' },
  ironclad: { module: '/tools/ironclad/ironclad.js', build: 'buildIronclad', file: 'ironclad.glb' },
  'ironclad-assault': { module: '/tools/ironclad/ironclad.js', build: 'buildIroncladAssault', file: 'ironclad-assault.glb' },
  caterpillar: { module: '/tools/caterpillar/caterpillar.js', build: 'buildCaterpillar', file: 'caterpillar.glb' },
  'caterpillar-pirate': { module: '/tools/caterpillar/caterpillar.js', build: 'buildCaterpillarPirate', file: 'caterpillar-pirate.glb' },
  'caterpillar-best-in-show': { module: '/tools/caterpillar/caterpillar.js', build: 'buildCaterpillarShow', file: 'caterpillar-best-in-show.glb' },
  pitbull: { module: '/tools/pitbull/pitbull.js', build: 'buildPitbull', file: 'pitbull.glb' },
  herald: { module: '/tools/herald/herald.js', build: 'buildHerald', file: 'herald.glb' },
  buccaneer: { module: '/tools/buccaneer/buccaneer.js', build: 'buildBuccaneer', file: 'buccaneer.glb' },
  golem: { module: '/tools/golem/golem.js', build: 'buildGolem', file: 'golem.glb' },
  'golem-ox': { module: '/tools/golem/golem.js', build: 'buildGolemOx', file: 'golem-ox.glb' },
  'hercules-a2': { module: '/tools/hercules/hercules.js', build: 'buildHerculesA2', file: 'hercules-a2.glb' },
  'hercules-c2': { module: '/tools/hercules/hercules.js', build: 'buildHerculesC2', file: 'hercules-c2.glb' },
  'hercules-m2': { module: '/tools/hercules/hercules.js', build: 'buildHerculesM2', file: 'hercules-m2.glb' },
  mercury: { module: '/tools/mercury/mercury.js', build: 'buildMercury', file: 'mercury.glb' },
  'spirit-a1': { module: '/tools/spirit/spirit.js', build: 'buildSpiritA1', file: 'spirit-a1.glb' },
  'spirit-c1': { module: '/tools/spirit/spirit.js', build: 'buildSpiritC1', file: 'spirit-c1.glb' },
  'ares-ion': { module: '/tools/ares/ares.js', build: 'buildAresIon', file: 'ares-ion.glb' },
  'ares-inferno': { module: '/tools/ares/ares.js', build: 'buildAresInferno', file: 'ares-inferno.glb' },
  intrepid: { module: '/tools/intrepid/intrepid.js', build: 'buildIntrepid', file: 'intrepid.glb' },
  carrack: { module: '/tools/carrack/carrack.js', build: 'buildCarrack', file: 'carrack.glb' },
  'carrack-expedition': { module: '/tools/carrack/carrack.js', build: 'buildCarrackExpedition', file: 'carrack-expedition.glb' },
  vulture: { module: '/tools/vulture/vulture.js', build: 'buildVulture', file: 'vulture.glb' },
  cutter: { module: '/tools/cutter/cutter.js', build: 'buildCutter', file: 'cutter.glb' },
  'cutter-scout': { module: '/tools/cutter/cutter.js', build: 'buildCutterScout', file: 'cutter-scout.glb' },
  'cutter-rambler': { module: '/tools/cutter/cutter.js', build: 'buildCutterRambler', file: 'cutter-rambler.glb' },
  centaurus: { module: '/tools/centaurus/centaurus.js', build: 'buildCentaurus', file: 'centaurus.glb' },
  aquila: { module: '/tools/andromeda/andromeda.js', build: 'buildAquila', file: 'constellation-aquila.glb' },
  taurus: { module: '/tools/andromeda/andromeda.js', build: 'buildTaurus', file: 'constellation-taurus.glb' },
  phoenix: { module: '/tools/andromeda/andromeda.js', build: 'buildPhoenix', file: 'constellation-phoenix.glb' },
  'phoenix-emerald': { module: '/tools/andromeda/andromeda.js', build: 'buildPhoenixEmerald', file: 'constellation-phoenix-emerald.glb' },
  mole: { module: '/tools/mole/mole.js', build: 'buildMole', file: 'argo-mole.glb' },
  shiv: { module: '/tools/shiv/shiv.js', build: 'buildShiv', file: 'shiv.glb' },
  sabre: { module: '/tools/sabre/sabre.js', build: 'buildSabre', file: 'sabre.glb' },
  vanguard: { module: '/tools/vanguard/vanguard.js', build: 'buildVanguard', file: 'vanguard.glb' },
  arrow: { module: '/tools/arrow/arrow.js', build: 'buildArrow', file: 'arrow.glb' },
  nomad: { module: '/tools/nomad/nomad.js', build: 'buildNomad', file: 'nomad.glb' },
  mustang: { module: '/tools/mustang/mustang.js', build: 'buildMustang', file: 'mustang.glb' },
  'mustang-vindicator': { module: '/tools/mustang/mustang.js', build: 'buildMustangVindicator', file: 'mustang-alpha-vindicator.glb' },
  'mustang-beta': { module: '/tools/mustang/mustang.js', build: 'buildMustangBeta', file: 'mustang-beta.glb' },
  'mustang-gamma': { module: '/tools/mustang/mustang.js', build: 'buildMustangGamma', file: 'mustang-gamma.glb' },
  'mustang-delta': { module: '/tools/mustang/mustang.js', build: 'buildMustangDelta', file: 'mustang-delta.glb' },
  'mustang-omega': { module: '/tools/mustang/mustang.js', build: 'buildMustangOmega', file: 'mustang-omega.glb' },
  zeus: { module: '/tools/zeus/zeus.js', build: 'buildZeus', file: 'zeus.glb' },
  lightning: { module: '/tools/lightning/lightning.js', build: 'buildLightning', file: 'lightning.glb' },
  eclipse: { module: '/tools/eclipse/eclipse.js', build: 'buildEclipse', file: 'eclipse.glb' },
  mantis: { module: '/tools/mantis/mantis.js', build: 'buildMantis', file: 'mantis.glb' },
  redeemer: { module: '/tools/redeemer/redeemer.js', build: 'buildRedeemer', file: 'redeemer.glb' },
  'hull-a': { module: '/tools/hull-a/hull-a.js', build: 'buildHullA', file: 'hull-a.glb' },
  retaliator: { module: '/tools/retaliator/retaliator.js', build: 'buildRetaliator', file: 'retaliator.glb' },
  reliant: { module: '/tools/reliant/reliant.js', build: 'buildReliant', file: 'reliant.glb' },
  'reliant-mako': { module: '/tools/reliant/reliant.js', build: 'buildReliantMako', file: 'reliant-mako.glb' },
  'reliant-sen': { module: '/tools/reliant/reliant.js', build: 'buildReliantSen', file: 'reliant-sen.glb' },
  'reliant-tana': { module: '/tools/reliant/reliant.js', build: 'buildReliantTana', file: 'reliant-tana.glb' },
  valkyrie: { module: '/tools/valkyrie/valkyrie.js', build: 'buildValkyrie', file: 'valkyrie.glb' },
  starfarer: { module: '/tools/starfarer/starfarer.js', build: 'buildStarfarer', file: 'starfarer.glb' },
  defender: { module: '/tools/defender/defender.js', build: 'buildDefender', file: 'defender.glb' },
};
const ship = SHIPS[process.argv[2] ?? 'asgard'];
if (!ship) throw new Error(`modèle inconnu : ${process.argv[2]} (${Object.keys(SHIPS).join(', ')})`);
const types = { '.js': 'text/javascript', '.html': 'text/html' };
const page = `<!doctype html><script type="importmap">{"imports":{
  "three":"/web/vendor/three.module.js","three/addons/":"/web/vendor/addons/"}}</script>
<script type="module">
  import * as THREE from 'three';
  import { GLTFExporter } from '/tools/asgard/GLTFExporter.js';
  import { ${ship.build} as build } from '${ship.module}';
  const scene = new THREE.Scene();
  scene.add(build(THREE));
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
  let s = ''; const bytes = new Uint8Array(glb);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  window.result = btoa(s);
</script>`;

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (path === '/') return res.end(page);
  try {
    res.setHeader('content-type', types[extname(path)] ?? 'application/octet-stream');
    res.end(await readFile(join(root, path)));
  } catch {
    res.statusCode = 404;
    res.end();
  }
}).listen(0);

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const tab = await browser.newPage();
tab.on('pageerror', (e) => console.error(e));
tab.on('console', (m) => /normalized normal/.test(m.text()) || console.log(m.text()));
await tab.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'commit' });
const base64 = await tab.waitForFunction(() => window.result, null, { timeout: 300000 }).then((h) => h.jsonValue());
await browser.close();
server.close();

const out = join(root, 'web/models', ship.file);
await mkdir(join(root, 'web/models'), { recursive: true });
await writeFile(out, Buffer.from(base64, 'base64'));
console.log(`${out}: ${Math.round(Buffer.from(base64, 'base64').length / 1024)} Ko`);
