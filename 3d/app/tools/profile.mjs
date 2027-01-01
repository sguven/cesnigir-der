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
if (env.NODRAW !== '0') await page.addInitScript(() => {
  for (const C of [self.WebGL2RenderingContext, self.WebGLRenderingContext]) { if (!C) continue; for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear']) if (C.prototype[f]) C.prototype[f] = function () {}; }
});
await page.addInitScript(() => {
  self.__lt = []; self.__fr = []; self.__gl = [];
  for (const C of [self.WebGL2RenderingContext, self.WebGLRenderingContext]) { if (!C) continue; for (const f of ['linkProgram', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'bufferData', 'getProgramInfoLog', 'getProgramParameter']) { const o = C.prototype[f]; if (o) C.prototype[f] = function () { const t = performance.now(); const r = o.apply(this, arguments); self.__gl.push([Math.round(t), f, +(performance.now() - t).toFixed(1)]); return r; }; } }
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) self.__lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); } catch (_) {}
  // frame times: gap between animation frames (with no-op draws this is the main-thread cost when it exceeds the 16.7 ms tick)
  let last = 0; const tick = (t) => { if (last) self.__fr.push([Math.round(t), +(t - last).toFixed(1)]); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
});
const logs = [];
let solidsAt = 0;
page.on('console', m => { const t = m.text(); if (/^\[solids\]/.test(t)) solidsAt = Date.now(); if (/solids|atmo|mirrors|bot char|character|could not|fail|error|warn/i.test(t)) logs.push(t.slice(0, 160)); });
page.on('pageerror', e => logs.push('[pageerror] ' + e.message));
const cdp = await context.newCDPSession(page);
if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });

const profTop = (profile, n = 45) => {
  const self_ = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n])), dt = profile.timeDeltas;
  profile.samples.forEach((id, i) => { const c = byId.get(id).callFrame, k = `${c.functionName || '(anon)'} ${(c.url || '').split('/').pop().split('?')[0]}:${c.lineNumber + 1}`; self_.set(k, (self_.get(k) || 0) + dt[i]); });
  return [...self_].sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => `${(v / 1000).toFixed(0)}ms ${k}`);
};
if (env.PROFILE === 'load') { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start'); }
const t0 = Date.now();
await page.goto(`http://localhost:${server.address().port}/${env.QUERY || ''}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 900000, polling: 250 });
const loadMs = Date.now() - t0;
const loadReqs = reqs.slice();
let loadProfile = null; if (env.PROFILE === 'load') { const { profile } = await cdp.send('Profiler.stop'); loadProfile = profTop(profile, 60); if (env.PROFILE_OUT) fs.writeFileSync(env.PROFILE_OUT, JSON.stringify(profile)); }
const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);
const group = (a) => { const g = {}; for (const r of a) { const k = /^\/three\//.test(r.p) ? 'three.js' : /^\/tex\//.test(r.p) ? 'tex/' : /^\/src\//.test(r.p) ? 'src/' : r.p; g[k] = g[k] || { n: 0, bytes: 0, wire: 0 }; g[k].n++; g[k].bytes += r.bytes; g[k].wire += r.wire; } return g; };
const stats = (label, from, to) => page.evaluate(([from, to]) => {
  const lt = self.__lt.filter(e => e[0] >= from && e[0] < to), fr = self.__fr.filter(e => e[0] >= from && e[0] < to).map(e => e[1]).sort((a, b) => a - b);
  const q = p => fr.length ? fr[Math.min(fr.length - 1, Math.floor(fr.length * p))] : 0;
  const gl = {}; for (const e of self.__gl) if (e[0] >= from && e[0] < to) { const g = gl[e[1]] = gl[e[1]] || [0, 0]; g[0]++; g[1] = Math.round((g[1] + e[2]) * 10) / 10; }
  return { gl, longTasks: lt.length, longTaskMs: lt.reduce((s, e) => s + e[1], 0), worst: lt.slice().sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => `${e[1]}ms@${((e[0] - from) / 1000).toFixed(1)}s`), frames: fr.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: fr[fr.length - 1] || 0 };
}, [from, to]);
const now = () => page.evaluate(() => performance.now());
const res = { viewport: [W, H, DPR], cpuThrottle: THROTTLE, loadMs, download: { files: loadReqs.length, bytes: sum(loadReqs, 'bytes'), wire: sum(loadReqs, 'wire'), groups: group(loadReqs) } };
res.loading = await stats('load', 0, await now()); if (loadProfile) res.loading.profile = loadProfile;
await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage');
res.heapAfterLoadMB = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);
// settle (solids build, avatar fetch) in Bakış
const modes = {};
// the collision grid is built in slices after loading (src/solids.js): by default wait for it, so that every mode is
// measured on its own (SETTLE=0: switch modes straight away, as an impatient visitor does)
if (env.SETTLE !== '0') { const t = Date.now(); while (!solidsAt && Date.now() - t < 180000) await page.waitForTimeout(500); res.solidsReadyAfterLoadMs = solidsAt ? solidsAt - t0 - loadMs : null; await page.waitForTimeout(2000); }
// MODES may name a mode twice (car,car): the second window is that mode once it has settled; PROFILE=car#2 profiles it
const count = {};
for (const mode of MODES) {
  count[mode] = (count[mode] || 0) + 1; const m = count[mode] > 1 ? `${mode}#${count[mode]}` : mode;
  const nReq = reqs.length;
  const progsBefore = await page.evaluate(() => self.__kk.renderer.info.programs.map(p => p.cacheKey));
  const a = await now();
  const prof = env.PROFILE === m;
  if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  if (count[mode] === 1) await page.evaluate((mode) => document.querySelector(`#modes button[data-mode="${mode}"]`).click(), mode);
  await page.waitForTimeout(SECS * 1000);
  const b = await now();
  modes[m] = await stats(m, a, b);
  if (prof) { const { profile } = await cdp.send('Profiler.stop'); modes[m].profile = profTop(profile); if (env.PROFILE_OUT) fs.writeFileSync(env.PROFILE_OUT, JSON.stringify(profile)); }
  modes[m].newDownloads = reqs.slice(nReq).map(r => `${r.p} ${(r.wire / 1024).toFixed(0)}KB`);
  modes[m].newPrograms = await page.evaluate((before) => { const b = new Set(before); return self.__kk.renderer.info.programs.filter(p => !b.has(p.cacheKey)).length; }, progsBefore);
  modes[m].render = await page.evaluate(() => { const i = self.__kk.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, programs: i.programs.length, geometries: i.memory.geometries, textures: i.memory.textures }; });
}
res.modes = modes; res.logs = logs;
await cdp.send('HeapProfiler.collectGarbage');
res.heapMB = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);
await browser.close(); server.close();
console.log(JSON.stringify(res, null, 1));
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(res, null, 1));
