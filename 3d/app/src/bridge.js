// Real geometry for the Çeşnigir Bridge details that v0.7 only painted: carved voussoir rings around
// every arch (both faces), a projecting string course under the parapet, hand-laid coping stones on
// the parapet, and pyramidal caps on the six cutwaters. The bridge body itself is untouched.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bridge-local frame of the GLB group (metres; x along the bridge, +z upstream). Deck top is y = 17.5.
const POS = [-376.89, -9.3, -277.44], YAW = 0.3005;
// Intrados outlines (x offset from the arch centre, y) sampled from the model's side profile.
const MAIN = [[-8.8, 2.5], [-8, 5.8], [-7, 8.0], [-6, 10.1], [-5, 11.1], [-4, 12.0], [-3, 12.7], [-2, 13.4], [-1, 14.1], [0, 14.6]];
const A2 = [[-3.4, 1.9], [-3, 2.6], [-2, 5.2], [-1, 6.2], [0, 6.7]];
const A3 = [[-3.2, 2.2], [-2.5, 4.6], [-1.5, 6.2], [-0.5, 7.1], [0, 7.15]];
const A4 = [[-2.8, 2.8], [-2, 5.7], [-1, 7.2], [0, 7.9]];
const A5 = [[-2.7, 3.0], [-2, 5.0], [-1, 7.6], [0, 8.3]];
const R1 = [[-1.8, 9.6], [-1.5, 10.0], [-0.5, 12.3], [0, 12.35]];
const R2 = [[-1.2, 9.5], [-0.5, 10.9], [0, 10.95]];
const R3 = [[-1.2, 12.0], [0, 13.5]];
const R4 = [[-1.2, 10.6], [0, 12.1]];
const R5 = [[-2.5, 9.0], [-1.5, 10.0], [0, 10.6]];
const mirror = (half) => { const out = half.slice(); for (let i = half.length - 2; i >= 0; i--) out.push([-half[i][0], half[i][1]]); return out; };
// v1.53 (owner's old postcard of the bridge, before the dam): the openings where the photograph shows them, west
// (Ankara side, -x) to east. [centre x, span, springing y, apex y, sill y]; pointed (two-centred) arches. West of the
// big pointed arch: two river arches and three small openings near the bank; east of it: two relief openings high in
// the spandrel, a low arch under them and the arch by the east bank. Since the Kapulukaya dam the water stands at
// y = 9.3 here, so the low arch and the feet of the others are under water.
export const OPENINGS = [
  [-37.0, 1.6, 11.0, 12.1, 10.0], [-34.5, 1.6, 10.9, 12.2, 9.5], [-32.0, 1.8, 10.6, 12.0, 9.0],
  [-27.0, 4.13, 9.4, 12.0, -1.5], [-17.5, 6.28, 9.4, 12.8, -1.5],
  [0, 18.6, 3.0, 15.6, -1.5],
  [12.8, 4.0, 12.6, 14.0, 11.2], [16.0, 5.0, 5.0, 7.0, -1.5], [19.2, 4.4, 12.0, 13.6, 9.6], [27.0, 5.9, 9.8, 12.4, -1.5],
];
/** Half outline (x from the centre, y) of a pointed arch from the springing to the apex. */
function archHalf(span, ys, ya, n = 8) {
  // A rise smaller than half the span needs a flattened arc, not a semicircle with its last point forced down.
  const h = span / 2, r = Math.max(0.01, ya - ys), c = Math.max(0, (r * r - h * h) / span), R = h + c, out = [];
  for (let i = 0; i <= n; i++) { const a = Math.acos(c / R) * i / n; out.push([-(R * Math.cos(a) - c), ys + (r < h ? r : R) * Math.sin(a)]); }
  out[n] = [0, ya]; return out;
}
const ARCHES = OPENINGS.map(([x, w, ys, ya]) => [x, archHalf(w, ys, ya, 6)]);
const CUTWATERS = [[-22.4, 5.6], [-11.9, 4.6], [11.4, 4.0], [21.6, 4.6]];

function resample(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}

export function detailBridge(model, lib, pick) {
  const stone = pick('Kesme_Tas', new THREE.MeshStandardMaterial()), geos = [];
  const push = (g, x, y, z, rz = 0) => { if (rz) g.rotateZ(rz); g.translate(x, y, z); geos.push(g); };
  // voussoirs: blocks 0.45 m along the ring, 0.55 m deep, standing 0.12 m proud of each face
  for (const [cx, half] of ARCHES) {
    const pts = resample(mirror(half), 0.47), yc = half[0][1] - 0.5;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1;
      // normal pointing away from the opening
      let nx = -ty / L, ny = tx / L; if ((mx) * nx + (my - yc) * ny < 0) { nx = -nx; ny = -ny; }
      const ang = Math.atan2(ty, tx);
      for (const z of [3.0, -3.0]) push(new THREE.BoxGeometry(L - 0.03, 0.55, 0.14), cx + mx + nx * 0.27, my + ny * 0.27, z + Math.sign(z) * 0.07 - 0, ang);
    }
    // a keystone that stands a little higher
    const top = half[half.length - 1][1];
    for (const z of [3.0, -3.0]) push(new THREE.BoxGeometry(0.5, 0.75, 0.18), cx, top + 0.33, z + Math.sign(z) * 0.09);
  }
  // string course under the parapet along both faces
  for (const z of [3.0, -3.0]) push(new THREE.BoxGeometry(110, 0.22, 0.16), 0, 16.95, z + Math.sign(z) * 0.08);
  // coping stones on the parapet (hand-laid: slight jitter)
  let s = 0.5; for (let x = -54.5; x < 54.5; x += 0.97) { s = (s * 9301 + 49297) % 233280; const j = s / 233280; for (const z of [2.775, -2.775]) push(new THREE.BoxGeometry(0.9, 0.2, 0.56), x, 18.3 + 0.1 + (j - 0.5) * 0.03, z, (j - 0.5) * 0.02); }
  // pyramidal cutwater caps
  for (const [x, top] of CUTWATERS) { const c = new THREE.ConeGeometry(2.1, 2.2, 3); c.translate(x, top + 1.1 - 0.05, 4.75); geos.push(c); }
  const g = mergeGeometries(geos.map(q => { q.deleteAttribute('uv'); return q; }), false);
  if (!g) return null;
  const mesh = new THREE.Mesh(g, stone); mesh.name = 'Kopru_Detay'; mesh.castShadow = mesh.receiveShadow = true;
  const grp = new THREE.Group(); grp.name = 'Kopru_Detay_G'; grp.position.set(...POS); grp.rotation.y = YAW; grp.add(mesh);
  return grp;
}

// ---------------------------------------------------------------------------------------------------------------
// v1.22 Walking and driving over the bridge (Nov 2026, owner: "let us cross the bridge").
//
// The deck used to be walkable only through the old road samples of the bridge (data4.js). Since the village
// layout (v0.8) replaces the small roads of its region, the eastern ~18 m of the deck lost theirs: the car fell
// into the river there and the walker stopped at a 5 m drop. The old samples also floated up to 40 cm over the
// deck the model shows. So the deck is now described here, from the model itself: its surface as a function of
// the distance from the crown (ray-cast from the glb, bridge-local y, every 3 m), 2.55 m to each parapet, the
// parapets 0.8 m high and 0.5 m thick.
const DECK_HALF = 2.55, DECK_END = 57;
const PROFILE = [17.497, 17.3, 17.029, 16.715, 16.378, 16.023, 15.641, 15.247, 14.837, 14.416, 13.982, 13.538, 13.083, 12.619, 12.145, 11.663, 11.173, 10.672, 10.167, 10.0];
const BC = Math.cos(YAW), BS = Math.sin(YAW);
const toLocal = (x, z) => { const dx = x - POS[0], dz = z - POS[2]; return [dx * BC - dz * BS, dx * BS + dz * BC]; };
const toWorld = (lx, lz) => [POS[0] + lx * BC + lz * BS, POS[2] - lx * BS + lz * BC];
// (index.html's surfaceInto asks bridgeDeckY() directly: exact, where road discs would round the hump into steps)
/** World height of the deck surface at bridge-local x. */
function deckAt(lx) {
  const f = Math.min(Math.abs(lx), DECK_END) / 3, i = Math.min(PROFILE.length - 2, Math.floor(f));
  return POS[1] + PROFILE[i] + (PROFILE[i + 1] - PROFILE[i]) * (f - i);
}
/** The deck height at (x, z), or -Infinity off the deck (between the parapets, `margin` m wider). */
// v1.28: no array per call (the player, every bot and the collision-grid builder ask this many times a frame; the
// [lx, lz] arrays were a good part of the Game's garbage), and a cheap box test first
const REACH = DECK_END + DECK_HALF + 2;
export function bridgeDeckY(x, z, margin = 0) {
  const dx = x - POS[0], dz = z - POS[2];
  if (dx > REACH || dx < -REACH || dz > REACH || dz < -REACH) return -Infinity;
  const lx = dx * BC - dz * BS, lz = dx * BS + dz * BC;
  return Math.abs(lx) <= DECK_END && Math.abs(lz) <= DECK_HALF + margin ? deckAt(lx) : -Infinity;
}
/** Is (x, z) within the bridge's footprint (deck and parapets)? Old road samples there are dropped. */
export function onBridge(x, z) { const [lx, lz] = toLocal(x, z); return Math.abs(lx) <= DECK_END && Math.abs(lz) <= DECK_HALF + 0.9; }
/**
 * Road samples ([x, z, y, hw, ...], as D.roads) for a short ramp at the western end: the dirt road there ends 0.75 m
 * over the bank (a step the walking character does not take), 6 m before the bank meets the deck.
 */
export function bridgeRampSamples() {
  const out = [];
  for (let lx = -56; lx <= -50 + 1e-6; lx += 0.5) for (const lz of [-1.5, 0, 1.5]) { const [x, z] = toWorld(lx, lz); out.push(x, z, 3.42 + (2.18 - 3.42) * (lx + 56) / 6, 1.0); }
  return out;
}
/**
 * Collision boxes ([x, z, yaw, hw, hd, ...], as D.buildings) for the two parapets, where they stand above the
 * ground (towards the ends the deck sinks into the banks). The car, the first-person walker and the Game's bots
 * collide with D.buildings only; without these the Toros drove off the side into the river.
 */
export function bridgeParapetBoxes() {
  const out = [];
  for (const lz of [-(DECK_HALF + 0.25), DECK_HALF + 0.25]) { const [x, z] = toWorld(0, lz); out.push(x, z, YAW, 51, 0.25); }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// v1.53 The bridge body, rebuilt from the postcard: the side outline (deck profile on top, 2 m under the river bed
// below) with the openings cut through it, extruded across the 6 m width. The glb's own body had the arches of a
// symmetric guess; its parapets stay, its cutwaters move to the new piers.
// Narrow bevelled voussoirs follow the actual cutout on both faces. Keep them
// in the existing stone batch, below the sloping deck and clear of the arch.
function ringStones(vertices, path, cx, span) {
  const width = Math.min(0.48, span * 0.11);
  const offsets = path.map(([x, y], i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const k = width / Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(a[1] - b[1]) * k, (b[0] - a[0]) * k];
  });
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (Math.max(a[1], b[1]) < -POS[1] - width) continue;
    const count = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.6);
    for (const side of [-1, 1]) {
      const point = (t, r, depth) => {
        const u = 1 - t;
        const x = cx + a[0] * u + b[0] * t + r * (offsets[i - 1][0] * u + offsets[i][0] * t);
        const y = a[1] * u + b[1] * t + r * (offsets[i - 1][1] * u + offsets[i][1] * t);
        return [x, Math.min(y, deckAt(x) - POS[1] - 0.12), side * (3 + depth)];
      };
      for (let j = 0; j < count; j++) {
        const l = (j + 0.025) / count, h = (j + 0.975) / count;
        const front = 0.075 + 0.015 * ((j + i) % 3);
        let p = point(l, 0, 0), q = point(h, 0, 0);
        for (const [r, d] of [[0.12, front], [0.88, front], [1, 0]]) {
          const u = point(l, r, d), v = point(h, r, d);
          if (side > 0) vertices.push(...p, ...q, ...v, ...p, ...v, ...u);
          else vertices.push(...p, ...v, ...q, ...p, ...u, ...v);
          p = u; q = v;
        }
      }
    }
  }
}

// A single channel elevation mask, projected along the reflected view ray in surfaces.js.
// Use the same profile and arch outlines as the masonry, with no second render of the village.
export function bridgeElevation() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 128;
  const c = canvas.getContext('2d');
  c.setTransform(1024 / 114, 0, 0, -128 / 10, 512, 128);
  c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(-57, 0);
  for (let x = -57; x <= 57; x++) c.lineTo(x, deckAt(x) + 0.94);
  c.lineTo(57, 0); c.closePath();
  for (const [x, w, ys, ya, yb] of OPENINGS) {
    c.moveTo(x - w / 2, yb + POS[1]);
    for (const [u, v] of mirror(archHalf(w, ys, ya, 14))) c.lineTo(x + u, v + POS[1]);
    c.lineTo(x + w / 2, yb + POS[1]); c.closePath();
  }
  c.fill('evenodd');
  return new THREE.CanvasTexture(canvas);
}

// Hand-set capstones. Both ends of each stone follow the sloping parapet, including at the crown.
function coping(vertices) {
  for (const sign of [-1, 1]) {
    let start = -55;
    for (let i = 0; start < 55; i++) {
      const end = Math.min(55, start + 0.86 + 0.13 * Math.sin(i * 7.3 + sign));
      if (end - start < 0.08) break;
      const top = 0.94 + 0.013 * Math.sin(3.7 * i + sign);
      const ring = (inset, h) => [
        [start + inset, -1], [start + inset, 1], [end - inset, 1], [end - inset, -1],
      ].map(([x, side]) => [x, deckAt(x) - POS[1] + h, sign * 2.775 + side * (0.297 - inset)]);
      let lower = ring(0.008, 0.72);
      for (const upper of [ring(0.008, top - 0.025), ring(0.033, top)]) {
        for (let j = 0; j < 4; j++) {
          const k = (j + 1) % 4;
          vertices.push(...lower[j], ...lower[k], ...upper[k], ...lower[j], ...upper[k], ...upper[j]);
        }
        lower = upper;
      }
      vertices.push(...lower[0], ...lower[1], ...lower[2], ...lower[0], ...lower[2], ...lower[3]);
      start = end;
    }
  }
}

export function bridgeBodyGeometry() {
  const stones = [];
  coping(stones);
  const shape = new THREE.Shape();
  shape.moveTo(-DECK_END, -2); shape.lineTo(DECK_END, -2);
  for (let x = DECK_END; x >= -DECK_END - 1e-6; x -= 1.5) shape.lineTo(x, deckAt(x) - POS[1]);
  shape.closePath();
  for (const [cx, w, ys, ya, yb] of OPENINGS) {
    const half = archHalf(w, ys, ya, w > 10 ? 14 : 8), hole = new THREE.Path();
    ringStones(stones, mirror(half), cx, w);
    hole.moveTo(cx - w / 2, yb);
    for (const [hx, hy] of half) hole.lineTo(cx + hx, hy);
    for (let i = half.length - 2; i >= 0; i--) hole.lineTo(cx - half[i][0], half[i][1]);
    hole.lineTo(cx + w / 2, yb); hole.closePath();
    shape.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 6, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -3); g.deleteAttribute('uv');
  const trim = new THREE.BufferGeometry();
  trim.setAttribute('position', new THREE.Float32BufferAttribute(stones, 3));
  trim.computeVertexNormals();
  return mergeGeometries([g, trim]);
}
/** Swaps the glb's bridge body for the one above and moves the cutwaters onto the new piers (before the merge). */
export function rebuildBridgeBody(model) {
  const grp = model.getObjectByName('Cesnigir_Koprusu'), body = grp && grp.getObjectByName('Kopru_Govde');
  if (!body) return false;
  body.geometry.dispose(); body.geometry = bridgeBodyGeometry();
  body.position.set(0, 0, 0); body.quaternion.identity(); body.scale.set(1, 1, 1);
  const cw = []; grp.traverse(o => { if (o.isMesh && /^Selyaran/.test(o.name)) cw.push(o); });
  cw.sort((a, b) => a.position.x - b.position.x);
  cw.forEach((o, i) => { if (i < CUTWATERS.length) o.position.x = CUTWATERS[i][0]; else o.removeFromParent(); });
  grp.updateMatrixWorld(true);
  return true;
}
