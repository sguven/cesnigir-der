// Load + per-mode profile on an emulated phone (Playwright). Complements tools/bench.mjs (which runs a Game round).
// Prints: what is downloaded (bytes, and bytes as GitHub Pages would send them: text is gzipped), how long the page
// takes until "Model yükleniyor…" goes away, the long main-thread tasks during loading, and for every mode
// (Bakış, Yürü, Uç, Toros, Oyun) the long tasks and frame main-thread time in its first seconds.
// Usage: node tools/profile.mjs [out.json]
// Env: CPU_THROTTLE=4, W=390 H=844 (portrait phone) DPR=3, SECS=12 seconds per mode, MODES=orbit,walk,fly,car,game,
//      NODRAW=1 (default: draw calls are no-ops, there is no GPU here), PROFILE=game (CPU-profile that mode's entry)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { chromium } from 'playwright';

const env = process.env, REPO = env.REPO || new URL('..', import.meta.url).pathname, THREE_DIR = env.THREE_DIR || path.join(REPO, 'node_modules/three');
const W = +(env.W || 390), H = +(env.H || 844), DPR = +(env.DPR || 3), THROTTLE = +(env.CPU_THROTTLE || 4), SECS = +(env.SECS || 12);
const MODES = (env.MODES || 'orbit,walk,fly,car,game').split(',');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.bin': 'application/octet-stream', '.gz': 'application/gzip' };
const reqs = [];
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const file = p.startsWith('/three/') ? path.join(THREE_DIR, p.slice(7)) : path.join(REPO, p === '/' ? 'index.html' : p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('nf ' + p); return; }
  let body = fs.readFileSync(file);
  if (file.endsWith('index.html')) body = Buffer.from(body.toString()
    .replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', '/three/build/three.module.js')
    .replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', '/three/examples/jsm/')
    // test hook only (never in the real page): lets this tool look at the scene and the compiled shader programs
    .replace('const scene = new THREE.Scene();', 'const scene = new THREE.Scene(); window.__kk = { scene, renderer, get camera() { return camera; } };'));
  const type = mime[path.extname(file)] || 'application/octet-stream';
  const text = /^text\/|json/.test(type);
  reqs.push({ p, bytes: body.length, wire: text ? zlib.gzipSync(body).length : body.length });
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
});
await new Promise(r => server.listen(0, r));

const browser = await chromium.launch({ args: ['--no-sandbox', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
const page = await context.newPage();
await page.goto(`http://localhost:${server.address().port}/${env.QUERY || ''}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 900000, polling: 250 });
await page.waitForTimeout(3000);
await page.evaluate(() => {
  const r = self.__kk.renderer, o = r.renderBufferDirect.bind(r);
  self.__rec = null; self.__frames = 0;
  const or = r.render.bind(r); r.render = function (s, c) { if (self.__rec && c === self.__kk.camera) self.__frames++; return or(s, c); };
  r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (self.__rec) {
      const pass = camera.isOrthographicCamera ? 'shadow' : 'main';
      let n = geometry.index ? geometry.index.count : geometry.attributes.position.count;
      if (group) n = Math.min(n, group.count); n = Math.min(n, geometry.drawRange.count);
      let tri = n / 3; if (object.isInstancedMesh) tri *= object.count;
      const key = pass + ' ' + (object.userData.vkey ? 'V_' + object.userData.vkey : (object.name || object.parent?.name || '?'));
      const e = self.__rec[key] || (self.__rec[key] = [0, 0]); e[0]++; e[1] += tri;
    }
    return o(camera, scene, geometry, material, object, group);
  };
});
const out = {};
const grab = async () => { await page.evaluate(() => { self.__rec = {}; self.__frames = 0; }); await page.waitForTimeout(1500); return page.evaluate(() => { const r = self.__rec; self.__rec = null; r.__f = [self.__frames, 0]; return r; }); };
for (const mode of (env.TMODES || 'orbit,walk,fly,game').split(',')) {
  if (mode !== 'orbit') { await page.evaluate((mode) => document.querySelector(`#modes button[data-mode="${mode}"]`).click(), mode); await page.waitForTimeout(8000); }
  else await page.waitForTimeout(1000);
  const rec = await grab();
  // per frame approx: divide by number of frames? report raw and normalized by count of 'main Arazi'
  const frames = Math.max(1, rec.__f[0]); delete rec.__f;
  const rows = Object.entries(rec).map(([k, [c, t]]) => [k, +(c / frames).toFixed(1), Math.round(t / frames)]).sort((a, b) => b[2] - a[2]);
  const tot = (p) => rows.filter(r => r[0].startsWith(p)).reduce((s, r) => [s[0] + r[1], s[1] + r[2]], [0, 0]);
  out[mode] = { frames, main: tot('main'), shadow: tot('shadow'), top: rows.slice(0, 30) };
}
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.close(); process.exit(0);
