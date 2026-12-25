// node tools/saha_kontrol.mjs   (three@0.170.0)
import assert from 'node:assert/strict';
import data from '../data4.js';
import { buildVillageLayout } from '../src/village_layout.js';
import { OPENINGS } from '../src/bridge.js';
import { makeHeightTexture, waterMaterial } from '../src/surfaces.js';
import { DataUtils } from 'three';

const { roads, sites } = buildVillageLayout(() => 0, data.roads);
const p = sites.pitch;
assert.equal(OPENINGS.length, 10);
assert.equal(p.w, 24);
assert.equal(p.d, 36);
assert.equal(p.yaw, 0.48);

// Test the entire floodlight envelope, sampling road segments every 5 cm.
const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
let gap = Infinity;
for (const { line, w } of roads) {
  for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i - 1], [a, b] = line[i];
    const n = Math.max(1, Math.ceil(Math.hypot(a - x, b - z) / 0.05));
    for (let j = 0; j <= n; j++) {
      const dx = x + (a - x) * j / n - p.x, dz = z + (b - z) * j / n - p.z;
      const u = Math.abs(c * dx - s * dz) - p.w / 2 - 2.1;
      const v = Math.abs(s * dx + c * dz) - p.d / 2 - 2.1;
      gap = Math.min(gap, Math.hypot(Math.max(0, u), Math.max(0, v)) - w / 2);
    }
  }
}
assert.ok(gap > 0.525, 'Saha ile yol arasında yeterli boşluk yok');
console.log('Saha ile yol arasındaki en dar mesafe (m)', gap.toFixed(3));

const grid = data.grid, tex = makeHeightTexture(grid);
const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
waterMaterial({ tex: () => null }, grid).onBeforeCompile(shader);
const u = shader.uniforms.uGrid.value;
for (const [origin, start] of [[grid.x0, u.x], [grid.z0, u.y]]) {
  for (let i = 0; i <= grid.seg; i++) {
    const uv = (origin + i * grid.size / grid.seg - start) / u.z;
    assert.ok(Math.abs(uv * tex.image.width - 0.5 - i) < 1e-8);
  }
}
let error = 0;
for (const [i, h] of grid.h.entries()) {
  if (Math.abs(h) <= 4) error = Math.max(error, Math.abs(h - DataUtils.fromHalfFloat(tex.image.data[i])));
}
assert.ok(error < 0.002);
console.log('Su seviyesinin ±4 m çevresindeki en büyük yuvarlama hatası (mm)', (error * 1000).toFixed(3));
