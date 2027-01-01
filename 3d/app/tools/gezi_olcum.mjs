// Moving walk / fly measurement on an emulated phone. tools/profile.mjs stands still; the stutter shows while moving.
// For every mode the player really moves (touch joystick input) through the village, and per frame it records: main-thread
// time (no-op draws), draw calls, triangles and shadow redraws; then GPU=1 times real (software) drawing of a few fixed
// views, as a relative measure of what the graphics chip has to do.
// Usage: node tools/gezi_olcum.mjs [out.json]
// Env: REPO=<other checkout's 3d/app> MODES=walk,fly SECS=20 CPU_THROTTLE=4 W=390 H=844 DPR=3 GPU=0 PROFILE=walk QUERY=?…
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const env = process.env, HERE = new URL('..', import.meta.url).pathname, REPO = env.REPO || HERE, THREE_DIR = path.join(HERE, 'node_modules/three');
const W = +(env.W || 390), H = +(env.H || 844), DPR = +(env.DPR || 3), THROTTLE = +(env.CPU_THROTTLE || 4), SECS = +(env.SECS || 20), GPU = env.GPU === '1';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]), file = p.startsWith('/three/') ? path.join(THREE_DIR, p.slice(7)) : path.join(REPO, p === '/' ? 'index.html' : p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  let body = fs.readFileSync(file);
  if (file.endsWith('index.html')) body = Buffer.from(body.toString()
    .replaceAll('https://cdn.jsdelivr.net/npm/three@0.170.0/', '/three/')
    .replace('const scene = new THREE.Scene();', 'const scene = new THREE.Scene(); window.__kk = { scene, renderer, get camera() { return camera; }, get P() { return P; }, get touchIn() { return touchIn; }, get sun() { return sun; }, surfaceAt: (x, z) => surfaceAt(x, z) };')
    .replace('renderer.setAnimationLoop(now => {', 'renderer.setAnimationLoop = (o => f => o.call(renderer, now => { const t = performance.now(); f(now); window.__post && window.__post(performance.now() - t, now); }))(renderer.setAnimationLoop); renderer.setAnimationLoop(now => {'));
  res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
});
await new Promise(r => server.listen(0, r));
const browser = await chromium.launch({ args: ['--no-sandbox', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
const page = await context.newPage(), out = {};
page.on('pageerror', e => console.error('[pageerror]', e.message));
let solids = false; page.on('console', m => { if (/^\[solids\]/.test(m.text())) solids = true; });
await page.addInitScript(() => {
  self.__draw = false;
  for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear']) { const o = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function () { if (self.__draw) o.apply(this, arguments); }; }
});
const cdp = await context.newCDPSession(page);
await page.goto(`http://localhost:${server.address().port}/${env.QUERY || ''}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 900000, polling: 250 });
for (const t = Date.now(); !solids && Date.now() - t < 120000;) await page.waitForTimeout(500);
const top = (profile, n = 40) => { const s = new Map(), by = new Map(profile.nodes.map(n => [n.id, n])); profile.samples.forEach((id, i) => { const c = by.get(id).callFrame, k = `${c.functionName || '(anon)'} ${(c.url || '').split('/').pop().split('?')[0]}:${c.lineNumber + 1}`; s.set(k, (s.get(k) || 0) + profile.timeDeltas[i]); }); const T = [...s.values()].reduce((a, b) => a + b, 0); return [...s].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / T * 100).toFixed(1)}% ${k}`); };
for (const mode of (env.MODES || 'walk,fly').split(',')) {
  await page.evaluate(m => document.querySelector(`#modes button[data-mode="${m}"]`).click(), mode);
  await page.waitForTimeout(4000);
  if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  await page.evaluate((mode) => {
    const k = self.__kk, i = k.renderer.info; self.__r = [];
    let t0 = 0;
    self.__post = (ms, now) => { t0 = t0 || now; const s = (now - t0) / 1000;
      k.touchIn.jy = -1;
      if (mode === 'walk') { const g = Math.floor(s / 4); if (self.__g !== g) { self.__g = g; const pts = [[251,119,-1.17],[278,200,-2.2],[371,250,-2.4],[411,292,-2],[474,398,-2.6]]; const p = pts[g % 5]; k.P.x = p[0]; k.P.z = p[1]; k.P.yaw = p[2]; k.P.y = k.surfaceAt(p[0], p[1]).y; } }
      else { const g = Math.floor(s / 7); if (self.__g !== g) { self.__g = g; const p = [[300, 420, 0.6], [-300, -250, -1.9], [600, 560, 1.2]][g % 3]; k.P.x = p[0]; k.P.z = p[1]; k.P.yaw = p[2]; k.P.pitch = -0.05; k.P.y = k.surfaceAt(p[0], p[1]).y + 45; } }
      k.P.yaw += 0.004;
      self.__r.push([ms, i.render.calls, i.render.triangles, now]); };
    self.__g = -1;
  }, mode);
  const prof = env.PROFILE === mode;
  if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 300 }); await cdp.send('Profiler.start'); }
  const p0 = await page.evaluate(() => [self.__kk.P.x, self.__kk.P.z]);
  await page.waitForTimeout(SECS * 1000);
  out[mode] = await page.evaluate((p0) => {
    self.__post = null; const r = self.__r, k = self.__kk, col = c => r.map(e => e[c]).sort((a, b) => a - b), q = (a, p) => +(a[Math.min(a.length - 1, Math.floor(a.length * p))] || 0).toFixed(1);
    const ms = col(0), ca = col(1), tr = col(2), gaps = r.slice(1).map((e, i) => e[3] - r[i][3]).sort((a, b) => a - b), s = (a) => ({ p50: q(a, .5), p95: q(a, .95), p99: q(a, .99), max: q(a, 1) });
    const b = k.renderer.domElement;
    return { frames: r.length, js: s(ms), frameGap: s(gaps), over33: ms.filter(v => v > 33).length, calls: s(ca), tris: s(tr), shadowMap: k.sun.shadow.mapSize.x, buffer: [b.width, b.height], far: k.camera.far, moved: Math.round(Math.hypot(k.P.x - p0[0], k.P.z - p0[1])), P: [k.P.x, k.P.y, k.P.z].map(Math.round) };
  }, p0);
  if (prof) { const { profile } = await cdp.send('Profiler.stop'); out[mode].profile = top(profile); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  if (GPU) {
    const views = mode === 'walk' ? [[251, 119, -1.17, 0], [371, 250, -2.4, 0], [474, 398, -2.6, 0]] : [[250, 250, 0.6, 60], [0, 0, 2.5, 90], [420, 420, 1, 30]];
    out[mode].gpuMs = [];
    for (const v of views) out[mode].gpuMs.push(await page.evaluate(async ([x, z, yaw, up]) => {
      const k = self.__kk, gl = k.renderer.getContext(), px = new Uint8Array(4), a = []; k.touchIn.jy = 0; k.P.pitch = up ? -0.25 : 0;
      k.P.x = x; k.P.z = z; k.P.yaw = yaw; k.P.y = k.surfaceAt(x, z).y + up;
      return await new Promise(res => { let n = 0, t; self.__draw = false; self.__post = (ms) => { n++; if (n === 8) self.__draw = true; if (n > 9) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t); } else if (n === 9) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t = performance.now(); if (a.length >= 6) { self.__post = null; self.__draw = false; a.sort((p, q) => p - q); res(Math.round(a[2])); } }; });
    }, v));
    if (env.SHOT) { await page.evaluate(() => { self.__draw = true; }); await page.waitForTimeout(1500); await page.screenshot({ path: `${env.SHOT}-${mode}.png`, timeout: 120000 }); await page.evaluate(() => { self.__draw = false; }); }
  }
}
console.log(JSON.stringify(out, null, 1)); if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out));
await browser.close(); server.close();
