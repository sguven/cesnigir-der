// Street-level views see only part of the merged map. Keep one draw per material
// and trim invisible runs from its ends without copying triangle data to the GPU.
import * as THREE from 'three';

const STRIDE = 3 * 96;

function blocksFor(geometry, world) {
  const { index, attributes: { position } } = geometry;
  const count = index ? index.count : position.count;
  if (count <= 2 * STRIDE) return null;
  const blocks = [], v = new THREE.Vector3();
  for (let start = 0; start < count; start += STRIDE) {
    const box = new THREE.Box3(), end = Math.min(count, start + STRIDE);
    for (let i = start; i < end; i++) {
      v.fromBufferAttribute(position, index ? index.getX(i) : i);
      box.expandByPoint(v);
    }
    blocks.push(box.applyMatrix4(world).expandByScalar(0.05));
  }
  return blocks;
}

export function walkVisibility(roots, grid, outside) {
  const entries = [], meshes = [], counts = new Map();
  const view = new THREE.Frustum(), matrix = new THREE.Matrix4();
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    root.traverse(o => {
      const g = o.geometry;
      if (!g) return;
      counts.set(g, (counts.get(g) || 0) + 1);
      // Hiding a parent would also remove its children, which can be in view.
      if (!o.isMesh || o.children.length || o.isSkinnedMesh || o.isInstancedMesh || o.morphTargetInfluences) return;
      // These meshes are already in their final map transform. Moving objects
      // (camera, vehicles, animals, sky) belong to other scene branches.
      o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false;
      if (o.frustumCulled && !Array.isArray(o.material) && g.attributes.position) meshes.push(o);
    });
  }
  for (const o of meshes) {
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const box = g.boundingBox.clone().applyMatrix4(o.matrixWorld).expandByScalar(0.05);
    const whole = g.drawRange.start === 0 && g.drawRange.count === Infinity;
    const blocks = whole && counts.get(g) === 1 ? blocksFor(g, o.matrixWorld) : null;
    const count = g.index ? g.index.count : g.attributes.position.count;
    entries.push({ o, box, blocks, g, count });
  }

  const hidden = [], trimmed = [];
  function visible(box, shadow) {
    return view.intersectsBox(box) || (shadow && shadow.intersectsBox(box));
  }
  function clip(camera, sun, refreshShadow) {
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // Off-camera buildings can still cast a shadow on the street.
    let shadow = null;
    if (refreshShadow) {
      sun.updateWorldMatrix(true, false);
      sun.target.updateWorldMatrix(true, false);
      sun.shadow.updateMatrices(sun);
      shadow = sun.shadow.getFrustum();
    }
    // The distant hills only exist beyond the surveyed square. Its centre is empty.
    const { x, z } = camera.position, { x0, z0, size } = grid;
    const edge = Math.min(x-x0, z-z0, x0+size-x, z0+size-z);
    const halfH = camera.far * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.zoom;
    if (outside?.visible && edge > Math.hypot(camera.far, halfH, halfH*camera.aspect)) {
      outside.visible = false; hidden.push(outside);
    }
    for (let k = 0; k < entries.length; k++) {
      const { o, box, blocks, g, count } = entries[k];
      if (!o.visible) continue;
      const light = o.castShadow ? shadow : null;
      if (!visible(box, light)) {
        o.visible = false; hidden.push(o);
      } else if (blocks) {
        let first = 0, last = blocks.length - 1;
        while (first <= last && !visible(blocks[first], light)) first++;
        if (first > last) { o.visible = false; hidden.push(o); continue; }
        while (last > first && !visible(blocks[last], light)) last--;
        if (first || last < blocks.length - 1) {
          const start = first * STRIDE;
          g.setDrawRange(start, Math.min(count, (last + 1) * STRIDE) - start);
          trimmed.push(g);
        }
      }
    }
  }
  return function render(renderer, scene, camera, sun, refreshShadow) {
    try {
      clip(camera, sun, refreshShadow);
      renderer.render(scene, camera);
    } finally {
      // Leave collision queries, map views, layer switches and future frames untouched.
      for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;
      for (let i = 0; i < trimmed.length; i++) trimmed[i].setDrawRange(0, Infinity);
      hidden.length = trimmed.length = 0;
    }
  };
}
