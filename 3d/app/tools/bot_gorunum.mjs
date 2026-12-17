// v1.39 look check: the bots (villager, dede, gulyabani) standing in a row in front of the camera, photographed.
// Needs `npm i --no-save three@0.170.0` and playwright. Usage: node tools/bot_gorunum.mjs [out.png] (W=, H= for the size)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright';
const REPO = process.env.REPO || new URL('..', import.meta.url).pathname, THREE_DIR = path.join(new URL('..', import.meta.url).pathname, 'node_modules/three');
const OUT = process.argv[2] || 'bot_gorunum.png', W = +(process.env.W || 900), H = +(process.env.H || 520);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const file = p.startsWith('/three/') ? path.join(THREE_DIR, p.slice(7)) : path.join(REPO, p === '/' ? 'index.html' : p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  let body = fs.readFileSync(file);
  if (file.endsWith('index.html')) { let s = body.toString();
    s = s.replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', '/three/build/three.module.js').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', '/three/examples/jsm/');
    s = s.replace('</script>\n</body>', 'window.__kk = { scene, camera, P, game: () => game, st: () => ({ warming, sceneReady, mode }) };\n</script>\n</body>'); body = Buffer.from(s); }
  res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' }); res.end(body);
});
await new Promise(r => server.listen(0, r)); const port = server.address().port;
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
const pg = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
pg.on('pageerror', e => console.log('[pageerror]', e.message));
pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text().slice(0, 300)); });
await pg.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await pg.waitForFunction(() => !document.getElementById('loading') && window.__kk && window.__kk.st().sceneReady, null, { timeout: 900000 });
await pg.evaluate(() => document.querySelector('#modes button[data-mode="game"]').click());
await pg.waitForFunction(() => { const g = window.__kk.game(); return g.state.on && g.state.bots.length >= 3 && g.state.bots.slice(0, 3).every(b => b.char); }, null, { timeout: 900000 });
const info = await pg.evaluate(({ D: d0, pitch, yaw, only }) => { const D = { pitch }; const DIST = d0;
  const k = window.__kk, g = k.game(), G = g.state; G.god = true; G.difficulty = 0; G.spawnSafe = 1e9;
  const P = k.P; P.yaw += yaw; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  P.pitch = D.pitch;
  const place = () => { G.bots.forEach((b, i) => { const near = only >= 0 ? i === only : i < 3, s = only >= 0 ? -0.5 : near ? (i - 1) * 1.5 - 0.7 : 0, d = near ? DIST : 400; b.x = P.x + fx * d + rx * s; b.z = P.z + fz * d + rz * s; b.y = P.y; b.yaw = Math.atan2(P.x - b.x, P.z - b.z) + (i - 1) * 0.5; b.hasLos = false; b.state = 'patrol'; b.route = null; b.pauseT = 99; b.cd = 99; }); };
  const up = g.update; g.update = (dt, now) => { place(); up(dt, now); };
  place();
  return G.bots.slice(0, 3).map(b => ({ id: b.id, name: b.name, size: b.size }));
}, { D: +(process.env.D || 5.5), pitch: +(process.env.PITCH || 0.05), yaw: +(process.env.YAW || 0), only: process.env.ONLY ? +process.env.ONLY : -1 });
console.log(info);
await new Promise(r => setTimeout(r, 8000));
if (process.env.CLEAN) await pg.addStyleTag({ content: '#gameHud, #hint, .hint, .topbar, #csTitle { visibility: hidden !important; }' });
// FOV: a narrower view to look at them closely (the Game sets the camera's fov every frame, so it is held here)
if (process.env.FOV) await pg.evaluate((f) => { const c = window.__kk.camera, g = window.__kk.game(), up = g.update; g.update = (dt, n) => { up(dt, n); c.fov = f; c.updateProjectionMatrix(); }; }, +process.env.FOV);
await new Promise(r => setTimeout(r, 3000));
if (process.env.TITLE) { await pg.evaluate(() => document.getElementById('csTitle').classList.add('show')); await new Promise(r => setTimeout(r, 900)); }
await pg.screenshot({ path: OUT }); console.log('saved', OUT);
await browser.close(); server.close(); process.exit(0);
