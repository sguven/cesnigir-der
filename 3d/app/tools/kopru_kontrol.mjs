// node tools/kopru_kontrol.mjs (three@0.170.0)
import assert from 'node:assert/strict';
import { Mesh, MeshBasicMaterial, Vector3, Raycaster, DoubleSide } from 'three';
import { bridgeBodyGeometry, OPENINGS, bridgeDeckY } from '../src/bridge.js';

const geometry = bridgeBodyGeometry();
const mesh = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
const ray = new Raycaster();
function hits(x, y, z, dx, dy, dz) {
  ray.set(new Vector3(x, y, z), new Vector3(dx, dy, dz));
  return ray.intersectObject(mesh);
}

for (const a of Object.values(geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
for (const [cx, span, spring, apex, sill] of OPENINGS) {
  // Cast from the void through the entire arch. The sampled soffit must
  // rise from either bank towards the keystone, including the low arches.
  for (const side of [-1, 1]) {
    let previous = spring;
    for (let i = 1; i <= 30; i++) {
      const x = cx + side * span / 2 * (1 - i / 30);
      const y = hits(x, sill + 0.01, 0, 0, 1, 0)[0]?.point.y;
      assert.ok(y >= previous - 0.001 && y <= apex + 0.001, 'Kemer eğrisi bozuk ' + cx);
      assert.equal(hits(x, (sill + y) / 2, -5, 0, 0, 1).length, 0);
      previous = y;
    }
    assert.ok(Math.abs(previous - apex) < 0.001);
  }
}

// Compare the rendered road surface to the height used by walkers and cars.
for (let x = -56.75; x < 57; x += 0.5) {
  const y = hits(x, 25, 0, 0, -1, 0)[0].point.y - 9.3;
  const deck = bridgeDeckY(-376.89 + x * Math.cos(0.3005), -277.44 - x * Math.sin(0.3005));
  assert.ok(Math.abs(y - deck) < 0.001);
}
console.log('On kemer, açıklıklar ve tabliye yüksekliği doğrulandı.');
