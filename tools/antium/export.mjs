// Builds the soldier in headless Chromium and writes web/characters/antium.glb (model, skeleton and
// idle clips). From the repository root: node tools/antium/export.mjs
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = fileURLToPath(new URL('../..', import.meta.url));
const page = `<!doctype html><script type="importmap">{"imports":{
  "three":"/web/vendor/three.module.js","three/addons/":"/web/vendor/addons/"}}</script>
<script type="module">
  import * as THREE from 'three';
  import { GLTFExporter } from '/tools/asgard/GLTFExporter.js';
  import { buildAntium } from '/tools/antium/antium.js';
  const { scene, animations } = await buildAntium(THREE);
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations });
  let s = ''; const bytes = new Uint8Array(glb);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  window.result = btoa(s);
</script>`;
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (path === '/') return res.setHeader('content-type', 'text/html').end(page);
  try {
    const data = await readFile(join(root, path));
    res.setHeader('content-type', extname(path) === '.js' ? 'text/javascript' : 'application/octet-stream').end(data);
  } catch {
    res.statusCode = 404;
    res.end();
  }
}).listen(0);
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const tab = await browser.newPage();
let failed;
tab.on('pageerror', (e) => { failed = e; console.error(e); });
tab.on('console', (m) => /normalized normal|No target node|DRACO/.test(m.text()) || console.log(m.text()));
await tab.goto(`http://127.0.0.1:${server.address().port}/`);
while (!failed && !(await tab.evaluate(() => !!window.result))) await new Promise((r) => setTimeout(r, 300));
if (!failed) {
  const data = Buffer.from(await tab.evaluate(() => window.result), 'base64');
  await writeFile(join(root, 'web/characters/antium.glb'), data);
  console.log(`web/characters/antium.glb : ${Math.round(data.length / 1024)} Ko`);
}
await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
