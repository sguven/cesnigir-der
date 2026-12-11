// v1.41: bakes the old-draft pruning into the map model, so the phone no longer downloads and then throws away the
// v0.6 village that the procedural village replaced.
//
// The base model (v0.6 survey: terrain, old houses, roads, trees, rocks) still holds the old draft of the village
// centre. Every visit used to download it, decode it, and then drop most of it again on the phone: pruneOldVillage
// (houses, roads, mosques, tree triangles inside the rebuilt region), pruneCesnigir (old deck and pier, boulders in the
// park) and pruneRocks (boulders on streets and plots). This tool runs the page once in headless Chromium, lets those
// functions run as they always do, records what they removed (glTF nodes, and the triangles of the tree and rock
// meshes), and writes a model without it. Nothing that was drawn before is lost: at run time the same functions run
// again and find nothing more to remove (each decision depends only on the piece itself).
//
// Output: model/map.glb (meshopt, for browsers without DecompressionStream) and model/map.glb.gz (gzip of the same
// bytes; GitHub Pages sends .glb as it is, uncompressed, so the page fetches the .gz and unpacks it itself).
//
// Usage (in 3d/app):
//   npm i --no-save three@0.170.0 @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 meshoptimizer
//   node tools/bake_model.mjs <source>
// <source> is the unpruned model: a .glb, or the old model4.js (base64 GLB, removed in v1.41: `git show 49c809f:3d/app/model4.js > /tmp/model4.js`).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { chromium } from 'playwright';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, compactPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const REPO = new URL('..', import.meta.url).pathname, THREE_DIR = path.join(REPO, 'node_modules/three');
const src = process.argv[2]; if (!src) { console.error('usage: node tools/bake_model.mjs <unpruned .glb or model4.js>'); process.exit(1); }
let glb = fs.readFileSync(src);
if (src.endsWith('.js')) { const s = glb.toString(); glb = Buffer.from(s.slice(s.indexOf('"') + 1, s.lastIndexOf('"')), 'base64'); }

// ---- 1. run the page on the unpruned model and record what the prune functions remove
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.webp': 'image/webp', '.m4a': 'audio/mp4' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/model/map.glb' || p === '/model/map.glb.gz') { res.writeHead(200, { 'content-type': 'model/gltf-binary' }); res.end(glb); return; }   // the unpruned source stands in for the model
  const file = p.startsWith('/three/') ? path.join(THREE_DIR, p.slice(7)) : path.join(REPO, p === '/' ? 'index.html' : p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  let body = fs.readFileSync(file);
  if (file.endsWith('index.html')) body = Buffer.from(body.toString()
    .replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', '/three/build/three.module.js')
    .replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', '/three/examples/jsm/')
    .replace('if (FULL_VILLAGE) pruneRocks(m, VILLAGE);', 'if (FULL_VILLAGE) pruneRocks(m, VILLAGE); window.__bake(gltf, m);'));
  res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' }); res.end(body);
});
await new Promise(r => server.listen(0, r));
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.addInitScript(() => {
  for (const C of [self.WebGL2RenderingContext, self.WebGLRenderingContext]) { if (!C) continue; for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear']) if (C.prototype[f]) C.prototype[f] = function () {}; }
  self.__bake = (gltf, root) => {
    const inScene = (o) => { for (let p = o; p; p = p.parent) if (p === root) return true; return false; };
    const removed = [], indices = {};
    for (const [obj, a] of gltf.parser.associations) {
      if (a.nodes === undefined) continue;
      if (!inScene(obj)) removed.push(a.nodes);
      else if (obj.isMesh && /^(Agaclar_Yaprak|Agaclar_Govde|Granit_Kayalar)$/.test(obj.name)) indices[a.nodes] = Array.from(obj.geometry.index.array);
    }
    self.__bakeOut = { removed, indices };
  };
});
page.on('pageerror', e => console.error('[page]', e.message));
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => self.__bakeOut, null, { timeout: 600000, polling: 500 });
const { removed, indices } = await page.evaluate(() => self.__bakeOut);
await browser.close(); server.close();

// ---- 2. write the model without it
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.readBinary(new Uint8Array(glb));
const nodes = doc.getRoot().listNodes();
let tris0 = 0, tris1 = 0;
for (const [ni, idx] of Object.entries(indices)) {
  const prim = nodes[+ni].getMesh().listPrimitives()[0], old = prim.getIndices();
  tris0 += old.getCount() / 3; tris1 += idx.length / 3;
  const acc = doc.createAccessor().setType('SCALAR').setArray(prim.getAttribute('POSITION').getCount() > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx)).setBuffer(old.getBuffer());
  prim.setIndices(acc);
  compactPrimitive(prim);   // drop the vertices no triangle uses any more
}
const drop = new Set(removed);
for (const i of [...drop].sort((a, b) => b - a)) nodes[i].dispose();
await doc.transform(prune({ keepAttributes: true, keepIndices: true, keepLeaves: true }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const out = await io.writeBinary(doc);
fs.writeFileSync(path.join(REPO, 'model/map.glb'), out);
const gz = zlib.gzipSync(out, { level: 9 });
fs.writeFileSync(path.join(REPO, 'model/map.glb.gz'), gz);
console.log(JSON.stringify({ nodesRemoved: drop.size, treeRockTriangles: [tris0, tris1], bytes: { source: glb.length, glb: out.length, gz: gz.length } }));
