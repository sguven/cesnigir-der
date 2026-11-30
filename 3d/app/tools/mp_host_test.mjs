// v1.38 "Birlikte oyna" test: a player changing guns keeps their figure on the other screens (only the gun changes),
// and the bots move on when the player running them goes quiet (page in the background) and do not jump back when
// they return. Two headless pages joined through ?mp=local. Needs `npm i --no-save three@0.170.0` and playwright.
// Usage: node tools/mp_host_test.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright';
const REPO = process.env.REPO || new URL('..', import.meta.url).pathname, THREE_DIR = path.join(REPO, 'node_modules/three'), out = process.env.OUT || '/tmp/mp_shots'; fs.mkdirSync(out, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  let file = p.startsWith('/three/') ? path.join(THREE_DIR, p.slice(7)) : path.join(REPO, p === '/' ? 'index.html' : p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  let body = fs.readFileSync(file);
  if (file.endsWith('index.html')) { let s = body.toString();
    s = s.replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', '/three/build/three.module.js').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', '/three/examples/jsm/');
    s = s.replace('</script>\n</body>', 'window.__kk = { setMode, camera, P, surfaceAt, game: () => game };\n</script>\n</body>'); body = Buffer.from(s); }
  res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' }); res.end(body);
});
await new Promise(r => server.listen(0, r)); const port = server.address().port;
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const ctx = await browser.newContext({ viewport: { width: 800, height: 500 } });
// draws are no-ops (no screenshots here): two pages drawing the village in software ran at under 1 frame a second, and
// then every player looks as if they had gone quiet
await ctx.addInitScript(() => { for (const C of [self.WebGL2RenderingContext, self.WebGLRenderingContext]) { if (!C) continue; for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear']) if (C.prototype[f]) C.prototype[f] = function () {}; } });
await ctx.addInitScript(() => { try { localStorage.setItem('kk_tp', '0'); localStorage.setItem('kk_quality', 'smooth'); } catch (_) {} });
const mk = async (tag) => { const pg = await ctx.newPage(); pg.on('pageerror', e => console.log(tag, '[pageerror]', e.message)); pg.on('console', m => { const t = m.text(); if (/error|warn|birlikte|covered/i.test(t) && !/WebGL|GPU|fonts/.test(t)) console.log(tag, '[c]', t.slice(0, 200)); });
  await pg.goto(`http://localhost:${port}/?mp=local`, { waitUntil: 'domcontentloaded', timeout: 300000 }); await pg.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 900000 }); return pg; };
const t0 = Date.now(); const [A, B] = await Promise.all([mk('A'), mk('B')]); console.log('both loaded in', ((Date.now() - t0) / 1000).toFixed(0), 's');
const clk = (pg, sel) => pg.evaluate((sel) => { const e = document.querySelector(sel), r = e.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (top !== e && !e.contains(top)) console.log('covered ' + sel + ' by ' + (top && (top.id || top.className))); e.click(); }, sel);
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const place = (pg, x, z, yawDeg) => pg.evaluate(([x, z, h]) => { const k = window.__kk; k.P.x = x; k.P.z = z; k.P.yaw = h * Math.PI / 180; k.P.pitch = -0.02; k.P.y = k.surfaceAt(x, z).y; k.P.vy = 0; }, [x, z, yawDeg]);
const join = async (pg, name, mode) => { await clk(pg, '#ghMp'); await clk(pg, `#ghMpMode [data-m="${mode}"]`); await pg.evaluate((n) => { document.getElementById('ghMpName').value = n; }, name); await clk(pg, '#ghMpGo'); };
const st = (pg) => pg.evaluate(() => { const g = window.__kk.game().state; return { mp: !!g.mp, host: g.isHost, mode: g.mode, hp: g.health, kills: g.kills, deaths: g.deaths, ai: g.bots.filter(b => !b.remote).length, shadows: g.bots.filter(b => b.shadow).length, players: g.bots.filter(b => b.remote && !b.shadow).map(b => b.name + '@' + b.x.toFixed(0) + ',' + b.z.toFixed(0)), list: document.getElementById('ghPlayers').innerText.replace(/\n/g, ' | '), btn: document.getElementById('ghMp').textContent }; });
for (const pg of [A, B]) await pg.evaluate(() => window.__kk.setMode('game'));
await wait(1500);
await join(A, 'Ali', 'takim'); await wait(2500); await join(B, 'Veli', 'takim'); await wait(5000);
let fails = 0; const check = (ok, what) => { console.log(ok ? 'OK  ' : 'FAIL', what); if (!ok) fails++; };
const sa = await st(A), sb = await st(B); console.log("A", JSON.stringify(sa), "fps", await A.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 3000) requestAnimationFrame(f); else r(n / 3); }; requestAnimationFrame(f); }))); console.log("B", JSON.stringify(sb));
check(sa.host && !sb.host && sa.ai > 0 && sb.shadows === sa.ai, `A runs the bots (${sa.ai}), B draws them (${sb.shadows})`);
// ---- 1. A changes guns: B keeps A's person, only the gun changes
await B.waitForFunction(() => { const r = window.__kk.game().state.bots.find(b => b.remote && !b.shadow); return r && r.char; }, null, { timeout: 120000, polling: 500 });
await B.evaluate(() => { const r = window.__kk.game().state.bots.find(b => b.remote && !b.shadow); r.char.root.userData.mark = 1; window.__gun0 = r.char.gun; });
await A.evaluate(() => { const g = window.__kk.game(); g.state.dead = 0; g.state.health = 100; g.state.swapT = 0; g.setWeapon('deagle'); }); await wait(1500);
const sw = await B.evaluate(() => { const r = window.__kk.game().state.bots.find(b => b.remote && !b.shadow); return { w: r.weapon, same: !!(r.char && r.char.root.userData.mark), gunChanged: r.char && r.char.gun !== window.__gun0, inScene: !!(r.char && r.char.gun.parent) }; });
check(sw.w === 'deagle' && sw.same && sw.gunChanged && sw.inScene, `gun swap seen by B: ${JSON.stringify(sw)}`);
// ---- 2. A goes quiet (as a page in the background does): B takes the bots over in a few seconds, where they stand
const pos0 = await B.evaluate(() => window.__kk.game().state.bots.filter(b => b.shadow).map(b => [b.x, b.z]));
await A.evaluate(() => { const g = window.__kk.game().state; window.__send = g.mp.send; g.mp.send = () => {}; Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
const tq = Date.now(); await B.waitForFunction(() => window.__kk.game().state.isHost, null, { timeout: 20000, polling: 100 }).catch(() => {});
const took = (Date.now() - tq) / 1000, sb2 = await st(B);
const pos1 = await B.evaluate(() => window.__kk.game().state.bots.filter(b => !b.remote).sort((p, q) => p.id - q.id).map(b => [b.x, b.z]));
const jump = Math.max(...pos1.map((p, i) => pos0[i] ? Math.hypot(p[0] - pos0[i][0], p[1] - pos0[i][1]) : 0));
check(sb2.host && took < 5 && sb2.ai === sa.ai, `B took the bots over after ${took.toFixed(1)} s (was up to 8 s), ${sb2.ai} bots, largest move ${jump.toFixed(1)} m`);
await wait(2000);
// ---- 3. A comes back: B keeps the bots, A draws them
await A.evaluate(() => { const g = window.__kk.game().state; Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); window.__hid = Date.now(); g.mp.send = window.__send; document.dispatchEvent(new Event('visibilitychange')); });
await wait(5000);
const sa3 = await st(A), sb3 = await st(B);
check(!sa3.host && sb3.host && sa3.shadows === sb3.ai && sa3.ai === 0, `after A is back: A host ${sa3.host} (shadows ${sa3.shadows}), B host ${sb3.host} (bots ${sb3.ai})`);
console.log(fails ? `${fails} FAILED` : 'all passed');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
