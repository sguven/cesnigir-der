// v1.37 test: "Oyun" tapped while "Model yükleniyor…" is still up. Before v1.37 the warm-up frame at the end of loading
// hid the Game's whole Arena group again (no bots, no other players, no gun in the hands) for the rest of the visit.
// Needs `npm i --no-save three@0.170.0` and playwright resolvable from the repo. Usage: node tools/erken_oyun_test.mjs
// (REPO=<another checkout's 3d/app> to try an older version)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright';
const REPO = process.env.REPO || new URL('..', import.meta.url).pathname, THREE_DIR = path.join(new URL('..', import.meta.url).pathname, 'node_modules/three');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const file = p.startsWith('/three/') ? path.join(THREE_DIR, p.slice(7)) : path.join(REPO, p === '/' ? 'index.html' : p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  let body = fs.readFileSync(file);
  if (file.endsWith('index.html')) { let s = body.toString();
    s = s.replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', '/three/build/three.module.js').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', '/three/examples/jsm/');
    s = s.replace('</script>\n</body>', 'window.__kk = { scene, game: () => game, st: () => ({ warming, sceneReady, mode }) }; const __iv = setInterval(() => { if (warming || sceneReady) { clearInterval(__iv); window.__tapped = { warming, sceneReady }; document.querySelector(\'#modes button[data-mode="game"]\').click(); } }, 1);\n</script>\n</body>'); body = Buffer.from(s); }
  res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' }); res.end(body);
});
await new Promise(r => server.listen(0, r)); const port = server.address().port;
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
const pg = await (await browser.newContext({ viewport: { width: 800, height: 500 } })).newPage();
pg.on('pageerror', e => console.log('[pageerror]', e.message));
await pg.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded', timeout: 300000 });
// tap "Oyun" as soon as the shaders start compiling behind the loading text
// (the page taps "Oyun" itself, from a timer, as soon as the shaders start compiling behind the loading text)
await pg.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 900000 });
const tapped = await pg.evaluate(() => window.__tapped); console.log('Oyun was tapped when:', tapped);
if (!tapped || !tapped.warming) console.log('(the tap came too late to test anything: loading had already finished)');
await new Promise(r => setTimeout(r, 3000));
const r = await pg.evaluate(() => { const k = window.__kk, g = k.game(), a = k.scene.getObjectByName('Arena'); return { ...k.st(), gameOn: g.state.on, arenaVisible: a.visible, bots: g.state.bots.length, arenas: k.scene.children.filter(o => o.name === 'Arena').length, huds: document.querySelectorAll('#ghMp').length }; });
console.log(r);
const ok = r.mode === 'game' && r.gameOn && r.arenaVisible && r.bots > 0 && r.arenas === 1 && r.huds === 1;
console.log(ok ? 'OK: the Game is on and its people are drawn' : 'FAIL: the Game is not drawn');
await browser.close(); server.close(); process.exit(ok ? 0 : 1);
