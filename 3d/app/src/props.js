// Street furniture and vegetation for the rebuilt village: simple but recognisable tree models
// (poplar, mulberry, fruit trees, pines), concrete utility poles with sagging cables, wire fences,
// benches, litter bins, a picnic table and stone piles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cyl } from './geo.js';
import { mergeByCell } from './perf.js';

function hash(x, z) { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); }

const TREE_LOD = 60, TREE_CELL = 90;   // v1.41: near / far trees (see buildProps)
// A shared, three-lobed crown. Clone the template, not three separate meshes per tree.
// 144 triangles close up and 48 at distance, in the existing canopy batches.
const crowns = new Map();
function crownTemplate(far) {
  if (!crowns.has(far)) {
    const parts = [];
    for (let j = 0; j < 3; j++) {
      const g = new THREE.SphereGeometry(1, far ? 4 : 8, far ? 3 : 4);
      const a = j * Math.PI * 2 / 3;
      g.scale(0.66, 0.76, 0.64);
      g.rotateY(a);
      g.translate(0.43 * Math.cos(a), j === 0 ? 0.27 : -0.10, 0.43 * Math.sin(a));
      parts.push(g);
    }
    crowns.set(far, mergeGeometries(parts));
  }
  return crowns.get(far).clone();
}
function canopy(rx, ry, rz, cx, cy, cz, color, seed, far = false) {
  const broad = rx > 1.8 && ry < rx * 1.25;
  const g = broad ? crownTemplate(far) : new THREE.SphereGeometry(1, far ? 6 : 10, far ? 5 : 8);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  const c = new THREE.Color(color).offsetHSL((hash(seed, 3) - 0.5) * 0.045, -0.055, 0.04);
  g.rotateY(seed * 2.4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // Coincident vertices at UV seams must move together.
    const k = 0.82 + 0.36 * hash(Math.round(x * 93) + seed, Math.round(y * 73 + z * 59) + seed);
    p.setXYZ(i, cx + rx * (x * k + y * 0.09), cy + ry * (y + (k - 1) * 0.65), cz + rz * z * k);
    const t = (0.88 + 0.32 * y) * k;
    col.set([c.r * t, c.g * t, c.b * t], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  if (!far) g.userData.far = canopy(rx, ry, rz, cx, cy, cz, color, seed, true);
  return g;
}
function cone(r, h, cx, cy, cz, color, seed) {
  const g = new THREE.ConeGeometry(r, h, 9, 2), p = g.attributes.position;
  const col = new Float32Array(p.count * 3), c = new THREE.Color(color);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = hash(Math.round(x * 20) + seed, Math.round(z * 20) - seed);
    const scale = (y === 0 ? 1.55 : 1) * (0.72 + 0.48 * f);
    p.setXYZ(i, x * scale, y + h * (f - 0.5) * 0.22, z * scale);
    const t = 0.98 + 0.42 * y / h + 0.32 * f;
    col.set([c.r * t, c.g * t, c.b * t], i * 3);
  }
  g.rotateY(seed).translate(cx, cy, cz);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
/**
 * props: [{kind, x, z, yaw, prev, species, size, ...}], trees: [{x, z, species, size}], wires: flat xyz pairs.
 * Street furniture is added to the shared GeoBatch `bat`; trees and wires become their own meshes.
 */
// In the square you can stand under the mulberries. Grow the shoots from the actual forks,
// with a pair of static leaf sprays at each tip. All the trees share a single cutout draw.
function marketTree(t, s, y, seed, trunks, sprays, bat) {
  const up = new THREE.Vector3(0,1,0);
  const at = (a,r,h) => new THREE.Vector3(t.x + s*r*Math.cos(a), y+s*h, t.z+s*r*Math.sin(a));
  const branch = (p,q,r,b) => {
    const d = q.clone().sub(p), centre = p.clone().lerp(q,0.5);
    const g = new THREE.CylinderGeometry(b*s, r*s, d.length(), 5, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,d.normalize()));
    trunks.push(g.translate(centre.x,centre.y,centre.z));
  };
  // Wide foot and exposed roots where the packed soil meets the stone tree pit.
  trunks.push(cyl(0.31*s,0.45*s,0.68*s,t.x,y+0.22*s,t.z,9));
  bat.add('mudBase',cyl(0.84,0.92,0.32,t.x,y-0.015,t.z,14));
  for (let i=0; i<14; i++) {
    const a = i*Math.PI/7;
    const g = box(0.16,0.40,0.39,0,0,0).rotateY(-a);
    bat.add('beton',g.translate(t.x+0.90*Math.cos(a),y+0.018,t.z+0.90*Math.sin(a)));
  }
  for (let j=0; j<10; j++) {
    const a = j*2.4 - seed, r = 0.6+hash(seed,j)*0.7;
    const p = at(a,r,2.82+hash(j,seed)), base = at(a,0,1.78+0.7*hash(j,seed+2));
    branch(base,p,0.16,0.08);
    for (let k=0; k<5; k++) {
      const id=j*5+k, angle=a+0.48*(k-2);
      const l = (id%3===0 ? 1.3 : 2.35)+hash(seed,id+47);
      const q = at(angle,l,3.1+hash(id+84,seed)*2.25+0.65*(3.2-l));
      branch(p,q,0.075,0.024);
      for (let m=0; m<3; m++) {
        const b = angle+m*2.4, f=hash(seed+id,m+7);
        const tip = q.clone().addScaledVector(new THREE.Vector3(Math.cos(b)*0.82,f*1.38-0.38,Math.sin(b)*0.82),s);
        branch(q,tip,0.031,0.006);
        for (let layer=0; layer<2; layer++) {
          const g = new THREE.PlaneGeometry(s*(1.48+0.5*f),s*(1.24+0.45*f));
          g.rotateZ(f-0.5).rotateX(layer ? -1.12 : 0.42).rotateY(b+layer*1.3).translate(tip.x,tip.y,tip.z);
          const tint = new THREE.Color(layer ? 0x759947 : 0x98b654).multiplyScalar(0.69+0.64*f);
          const colors = new THREE.BufferAttribute(new Float32Array(12),3);
          for (let i=0;i<4;i++) colors.setXYZ(i,tint.r,tint.g,tint.b);
          sprays.push(g.setAttribute('color',colors));
        }
      }
    }
  }
}

export function buildProps(ctx, M, { props, trees, wires }, bat) {
  const { terrH } = ctx;
  // v1.41: every canopy also goes into a far copy of coarser blobs; near the camera the full trees are drawn, further
  // away the far copy (TREE_LOD m from the edge of a merge cell's bounding sphere). Cones are cheap and stay as they are.
  const near = [], far = [], trunks = [], sprays = [];
  const canopies = { push(g) { near.push(g); far.push(g.userData.far || g.clone()); delete g.userData.far; } };
  const meshes = [];
  for (const p of props) if (p.kind === 'tree') trees.push({ ...p, force: true });
  props = props.filter(p => p.kind !== 'tree');

  // ---- trees ----
  for (const t of trees) {
    const y = terrH(t.x, t.z), s = t.size || 1, seed = Math.floor(hash(t.x, t.z) * 1000);
    switch (t.species) {
      case 'poplar': {
        const h = 11 * s; trunks.push(cyl(0.14 * s, 0.26 * s, h * 0.55, t.x, y + h * 0.275, t.z, 7));
        canopies.push(canopy(1.5 * s, h * 0.42, 1.5 * s, t.x, y + 2.2 * s + h * 0.42, t.z, 0x7d9b3a, seed));
        break;
      }
      case 'mulberry': {
        trunks.push(cyl(0.22 * s, 0.34 * s, 2.6 * s, t.x, y + 1.3 * s, t.z, 7));
        if (Math.hypot(t.x - 246, t.z - 132) < 48) {
          marketTree(t,s,y,seed,trunks,sprays,bat);
          break;
        }
        // Fork the trunk below the leaves, keeping the roots and collision footprint.
        for (let j = 0; j < 3; j++) {
          const a = j * Math.PI * 2 / 3 - seed * 2.4;
          const limb = new THREE.CylinderGeometry(0.055 * s, 0.17 * s, 2.15 * s, 4, 1, true);
          limb.rotateZ(-0.72).rotateY(-a);
          limb.translate(t.x + 0.71 * s * Math.cos(a), y + 2.86 * s, t.z + 0.71 * s * Math.sin(a));
          trunks.push(limb);
        }
        canopies.push(canopy(3.6 * s, 2.5 * s, 3.4 * s, t.x, y + 2.4 * s + 2.2 * s, t.z, 0x4e7a2b, seed));
        break;
      }
      case 'pine': {
        trunks.push(cyl(0.16 * s, 0.3 * s, 4.0 * s, t.x, y + 2.0 * s, t.z, 7));
        canopies.push(cone(2.4 * s, 5.5 * s, t.x, y + 3.6 * s + 2.75 * s, t.z, 0x2d5a2a, seed));
        canopies.push(cone(1.7 * s, 4.5 * s, t.x, y + 6.8 * s + 2.25 * s, t.z, 0x2f5f2c, seed + 1));
        break;
      }
      case 'juniper': {   // dense ornamental juniper / thuja: a broad, rounded cone down to the ground (photo 02)
        trunks.push(cyl(0.12 * s, 0.2 * s, 1.2 * s, t.x, y + 0.6 * s, t.z, 6));
        canopies.push(canopy(1.25 * s, 2.9 * s, 1.25 * s, t.x, y + 2.75 * s, t.z, 0x355f2c, seed));
        canopies.push(canopy(0.8 * s, 1.6 * s, 0.8 * s, t.x, y + 5.0 * s, t.z, 0x3a6630, seed + 3));
        break;
      }
      case 'fir': {       // tall spruce in front of the municipality: narrow, tiered, dark and a bit sparse
        trunks.push(cyl(0.12 * s, 0.28 * s, 11.5 * s, t.x, y + 5.75 * s, t.z, 7));
        for (let k = 0; k < 5; k++) canopies.push(cone((2.3 - k * 0.42) * s, 2.9 * s, t.x, y + (2.4 + k * 2.0) * s + 1.45 * s, t.z, k % 2 ? 0x2e4a2a : 0x34532d, seed + k));
        break;
      }
      case 'autumn': {    // v1.10 Çeşnigir park: broad deciduous tree turning yellow (ash, elm, wild pear in October)
        trunks.push(cyl(0.18 * s, 0.3 * s, 2.8 * s, t.x, y + 1.4 * s, t.z, 7));
        canopies.push(canopy(3.0 * s, 2.6 * s, 2.9 * s, t.x, y + 2.6 * s + 2.2 * s, t.z, 0xc4a43a, seed));
        canopies.push(canopy(1.9 * s, 1.6 * s, 1.8 * s, t.x + 0.9 * s, y + 3.4 * s + 2.6 * s, t.z - 0.6 * s, 0xa89a38, seed + 5));
        break;
      }
      case 'poplarY': {   // v1.10: poplar in autumn yellow
        const h = 12 * s; trunks.push(cyl(0.14 * s, 0.26 * s, h * 0.55, t.x, y + h * 0.275, t.z, 7));
        canopies.push(canopy(1.6 * s, h * 0.42, 1.6 * s, t.x, y + 2.2 * s + h * 0.42, t.z, 0xd0b043, seed));
        break;
      }
      case 'redshrub': {  // red-leaved shrub (barberry / photinia) in the statue bed
        canopies.push(canopy(0.75 * s, 0.6 * s, 0.7 * s, t.x, y + 0.65 * s, t.z, 0x8e2c24, seed));
        break;
      }
      default: { // small fruit tree (apricot, plum)
        trunks.push(cyl(0.1 * s, 0.17 * s, 1.9 * s, t.x, y + 0.95 * s, t.z, 6));
        canopies.push(canopy(2.2 * s, 1.9 * s, 2.1 * s, t.x, y + 1.8 * s + 1.6 * s, t.z, 0x6a8f3a, seed));
      }
    }
  }
  if (sprays.length) {
    const crown = new THREE.Mesh(mergeGeometries(sprays), new THREE.MeshLambertMaterial({
      map: ctx.lib.tex('foliage.png', true), alphaTest: 0.47, vertexColors:true, side:THREE.DoubleSide,
      emissive: 0x253114,
    }));
    crown.castShadow = crown.receiveShadow = true;
    crown.name = 'Koy_Agac_Yaprak_Dut'; meshes.push(crown);
    ctx.culler?.add(crown, 550, 0, 285);
  }
  if (trunks.length || near.length) {
    // v1.0: merged per map cell (not village-wide) so trees behind / beside the camera are culled
    const lod = !!ctx.culler, cell = lod ? TREE_CELL : undefined;
    for (const [list, range] of lod ? [[near, [0, TREE_LOD]], [far, [TREE_LOD, Infinity]]] : [[near, null]]) {
      for (const [, g] of mergeByCell(list, cell)) { const m = new THREE.Mesh(g, ctx.canopy.material); m.customDepthMaterial = ctx.canopy.depth; m.customDistanceMaterial = ctx.canopy.distance;
        m.castShadow = m.receiveShadow = true; m.name = 'Koy_Agac_Yaprak'; if (list === far) m.userData.far = true; meshes.push(m); if (range) ctx.culler.add(m, range[1], range[0], 385); }
    }
    for (const [, tg] of mergeByCell(trunks, 145)) { const tm = new THREE.Mesh(tg, ctx.trunkMat); tm.castShadow = tm.receiveShadow = true; tm.name = 'Koy_Agac_Govde'; meshes.push(tm); ctx.culler?.add(tm, Infinity, 0, 385); }
  }

  // ---- street furniture into the shared batch ----
  const W = wires;
  const sag = (p, q, k) => { // catenary-ish cable between two points in world space, k segments
    for (let i = 0; i < k; i++) { const t0 = i / k, t1 = (i + 1) / k; const f = (t) => 4 * t * (1 - t); W.push(p.x + (q.x - p.x) * t0, p.y + (q.y - p.y) * t0 - 0.55 * f(t0), p.z + (q.z - p.z) * t0, p.x + (q.x - p.x) * t1, p.y + (q.y - p.y) * t1 - 0.55 * f(t1), p.z + (q.z - p.z) * t1); }
  };
  for (const p of props) {
    const y = terrH(p.x, p.z), fr = { x: p.x, y, z: p.z, yaw: p.yaw || 0 };
    switch (p.kind) {
      case 'pole': {
        bat.add('pole', cyl(0.1, 0.17, 9.0, 0, 4.5 - 0.4, 0, 8), fr);
        bat.add('metalDark', box(1.3, 0.08, 0.08, 0, 8.3, 0), fr);
        for (const sx of [-0.6, 0, 0.6]) bat.add('metal', cyl(0.05, 0.05, 0.18, sx, 8.42, 0, 6), fr);
        if (p.prev) {
          const yp = terrH(p.prev.x, p.prev.z);
          const dx = p.x - p.prev.x, dz = p.z - p.prev.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
          for (const sx of [-0.6, 0, 0.6]) sag(new THREE.Vector3(p.prev.x + nx * sx, yp + 8.5, p.prev.z + nz * sx), new THREE.Vector3(p.x + nx * sx, y + 8.5, p.z + nz * sx), 8);
        }
        break;
      }
      case 'bench': {
        for (const sx of [-0.8, 0.8]) { bat.add('beton', box(0.08, 0.42, 0.45, sx, 0.21, 0), fr); bat.add('beton', box(0.08, 0.5, 0.1, sx, 0.65, -0.2), fr); }
        for (const z of [-0.15, 0.0, 0.15]) bat.add('woodRaw', box(1.8, 0.04, 0.12, 0, 0.44, z), fr);
        for (const yy of [0.62, 0.78]) bat.add('woodRaw', box(1.8, 0.1, 0.04, 0, yy, -0.22), fr);
        break;
      }
      case 'bin': {
        bat.add('metalDark', cyl(0.03, 0.03, 0.9, 0, 0.45, 0, 6), fr);
        bat.add('orange', cyl(0.24, 0.2, 0.55, 0, 0.9, 0.22, 10), fr);
        break;
      }
      case 'picnic': {
        bat.add('woodRaw', box(1.8, 0.05, 0.75, 0, 0.74, 0), fr);
        for (const z of [-0.75, 0.75]) bat.add('woodRaw', box(1.8, 0.05, 0.3, 0, 0.45, z), fr);
        for (const sx of [-0.7, 0.7]) { const leg = box(0.06, 0.74, 1.9, sx, 0.37, 0); bat.add('woodRaw', leg, fr); bat.add('woodRaw', box(0.06, 0.05, 0.7, sx, 0.71, 0), fr); }
        break;
      }
      case 'stones': {
        for (let i = 0; i < 7; i++) { const r = 0.25 + 0.3 * hash(i, p.x), g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, 0.7, 1); g.translate((hash(i * 3, p.z) - 0.5) * 1.6, r * 0.5, (hash(i * 7, p.x) - 0.5) * 1.6); bat.add('rock', g, fr); }
        break;
      }
    }
  }
  let wireMesh = null;
  if (W.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W, 3));
    wireMesh = new THREE.LineSegments(g, M.wire); wireMesh.name = 'Koy_Teller'; wireMesh.frustumCulled = false;
  }
  return { meshes, wireMesh };
}
