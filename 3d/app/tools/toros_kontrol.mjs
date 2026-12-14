// node tools/toros_kontrol.mjs  (playwright, three@0.170.0)
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const three = dirname(dirname(createRequire(import.meta.url).resolve('three')));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage();
  await page.route('http://localhost/**', route => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!file) return route.fulfill({ contentType: 'text/html', body:
      '<script type="importmap">{"imports":{"three":"/build/three.module.js","three/addons/":"/examples/jsm/"}}</script>' });
    return route.fulfill({ contentType: 'text/javascript', path: file === 'toros.js'
      ? fileURLToPath(new URL('../src/toros.js', import.meta.url)) : join(three, file) });
  });
  await page.goto('http://localhost/');
  const result = await page.evaluate(async () => {
    const { buildToros } = await import('/toros.js');
    const { car, body, wheels, rack, setLights, updateRide } = buildToros();
    let tail, reverse;
    body.traverse(o => {
      if (o.material?.color?.getHex() === 0x8e1010) tail = o.material;
      if (o.material?.color?.getHex() === 0xd1d6d5) reverse = o.material;
    });
    const initial = wheels.map(w => w.pivot.position.clone());
    const frame = (...args) => { for (let i = 0; i < 100; i++) updateRide(0.008, ...args); };
    frame(2.6, 0);
    const rise = body.rotation.z;
    frame(-7.5, 7, true);
    const stop = tail.emissive.getHex();
    setLights(true);
    const brake = stop === tail.emissive.getHex() && tail.emissiveIntensity > 1;
    const dip = body.rotation.z, lean = body.rotation.x;
    const fixed = wheels.every((w, i) => w.pivot.parent === car && w.pivot.position.equals(initial[i]));
    const cargo = rack.quaternion.equals(body.quaternion);
    frame(-2, -7, false, true);
    const back = reverse.emissive.getHex() !== 0 && tail.emissive.getHex() !== stop && body.rotation.x < 0;
    updateRide(0);
    const parked = !reverse.emissive.getHex() && !body.rotation.z && !body.rotation.x && !body.position.length();
    return { rise, dip, lean, brake, fixed, cargo, back, parked };
  });
  assert.ok(result.rise > 0 && result.dip < 0 && result.lean > 0);
  for (const key of ['brake', 'fixed', 'cargo', 'back', 'parked']) assert.equal(result[key], true, key);
  console.log('Toros gövde hareketleri, tekerlekler, portbagaj ve lambalar doğrulandı.');
} finally { await browser.close(); }
