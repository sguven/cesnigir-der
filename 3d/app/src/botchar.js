// v1.19 Game-mode bots as people (Nov 2026): skinned, animated villagers with rifles instead of the box figures.
//
// The model is model/character/bots.glb, built with tools/build_character.mjs from the same Quaternius CC0 kits as
// the walking villager (src/avatar.js, model/character/LICENSE.md): the regular man's head with every hairstyle and
// beard of the kit, three outfits (Peasant, Ranger with or without the hood, Noble) and ten clips of the Universal
// Animation Library. All parts sit on one 65-bone skeleton; every bot is a clone that shows one hairstyle, at most
// one beard and one outfit, tinted and colour-wayed on its own, so no two bots in a round look the same.
//
// Animation, per bot:
//   legs     idle / walk / jog / sprint (and crouch) blended by the speed the bot really covers, the stride phase
//            advancing with the ground covered (no sliding feet); walking backwards plays the cycle in reverse;
//            moving sideways turns the hips towards the step and the chest back towards the target (the spine
//            takes the twist), so a strafing bot sidesteps instead of moonwalking.
//   chest    the pistol-aim stance from the kit (shoulders square, head up) when fighting, a relaxed one on patrol,
//            bent forward or back by the pitch to the target.
//   arms     two-bone IK to the gun: the rifle's butt sits in the right shoulder, the right hand on the grip, the left
//            on the handguard (a Desert Eagle is held out in both hands); on patrol the muzzle points at the ground
//            in front ("low ready"); kick on every shot, the gun dips and the left hand goes to the magazine on reload.
//   death    the kit's fall (Death01) with the gun still in the hand; a flinch (Hit_Chest) when hit.
// Bots out of view are not animated at all; beyond 60 m their skeleton is updated 15 times a second.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadGlb } from './gzfetch.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// stride per cycle (two steps) of the clips, from src/avatar.js (walk 1.05 m/s, jog 4.0, sprint 7.0)
const GAIT = [
  { clip: 'Walk_Loop', v: 1.05, stride: 1.40 },
  { clip: 'Jog_Fwd_Loop', v: 4.0, stride: 3.73 },
  { clip: 'Sprint_Loop', v: 7.0, stride: 4.67 },
];
const CROUCH_STRIDE = 1.1, LOCO = ['walk', 'jog', 'sprint', 'crouchWalk'];
// the bones the leg clips drive; everything above the waist belongs to the chest/arm layer
const LOWER = /^(root|pelvis|spine_01|thigh_|calf_|foot_|ball_)/;

// looks: every bot picks one of each (seeded by its number, so a bot keeps its face over respawns)
const OUTFITS = [
  { key: 'Peasant', parts: ['Male_Peasant_Arms', 'Male_Peasant_Body', 'Male_Peasant_Legs', 'Male_Peasant_Feet'],
    tints: [0xffffff, 0xd8cdb8, 0xb9c4cf, 0xc9c0a2, 0xe0c8b0, 0xa9b39a] },
  { key: 'Ranger', parts: ['Male_Ranger_Arms', 'Male_Ranger_Body', 'Male_Ranger_Body_Belt_1', 'Male_Ranger_Legs', 'Male_Ranger_Feet_Boots'],
    tints: [0xffffff, 0xc8b9a4, 0xaeb4b8, 0xd2c2a0], hood: 0.35 },
  { key: 'Noble', parts: ['Male_Noble_Arms', 'Male_Noble_Body', 'Male_Noble_Body_Belt', 'Male_Noble_Legs', 'Male_Noble_Feet'],
    tints: [0xffffff, 0xd9d2c8], ways: ['', 'T_Noble_2_BaseColor.webp', 'T_Noble_3_BaseColor.webp'] },
];
const HAIR = ['Hair_Buzzed', 'Hair_SimpleParted', 'Hair_SlickBack', 'Hair_Balding', 'Hair_Buzzed', 'Hair_SimpleParted'];
const BEARD = ['Hair_Moustache', 'Hair_Moustache', 'Hair_Beard', '', 'Hair_MuttonChops', 'Hair_Moustache', ''];
const HAIR_COL = [0x2a211c, 0x3b2c22, 0x1b1714, 0x4a3a30, 0x6d665f, 0x8f8a84, 0x2a211c];
const SKIN = [0xffffff, 0xf4e6dc, 0xe8d2c0, 0xfff2e8, 0xdcc0a8];
const ALL_PARTS = ['Male_Ranger_Head_Hood', 'Male_Ranger_Body_Belt_2', ...new Set([...HAIR, ...BEARD.filter(Boolean), ...OUTFITS.flatMap(o => o.parts)])];

// v1.39 Çeşnigir Strike: three kinds of bot, by number (so every phone in a room sees the same one): a villager, a
// dede (white beard, takke or kasket, a walking stick across the back, a little stooped) and a gulyabani (a head
// taller, shaggy black hair down to the shoulders, a fur mantle, yellow glowing eyes, stooped: spooky, not gory).
// All bots are bigger than before; the other players (numbers from 1000) keep a person's size. The extra pieces are
// made here from plain shapes (no outside models), shared by all bots, and hang from the head and chest bones.
const KINDS = {
  oyuncu:    { key: 'oyuncu',    size: 1,    hunch: 0 },
  koylu:     { key: 'koylu',     size: 1.12, hunch: 0 },
  dede:      { key: 'dede',      size: 1.12, hunch: 0.2 },
  gulyabani: { key: 'gulyabani', size: 1.38, hunch: 0.26 },
};
const KIND_ORDER = [KINDS.koylu, KINDS.dede, KINDS.gulyabani];
/** What a bot (or another player, id >= 1000) is: { key, size (scale of the figure), hunch (radians) }. */
export function botKind(id) { return id >= 1000 ? KINDS.oyuncu : KIND_ORDER[id % 3]; }

// a tiny seeded generator (mulberry32)
const seeded = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3(), _v6 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0), FLIP = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI);

/** Rotate `bone` (in world terms) by the world rotation `rot`, keeping its parent where it is. */
function rotateBoneWorld(bone, rot) {
  bone.parent.getWorldQuaternion(_q3);
  bone.getWorldQuaternion(_q4);
  _q4.premultiply(rot);                               // new world rotation
  bone.quaternion.copy(_q3.invert().multiply(_q4));   // back into the parent's frame
  // v1.38: only this bone's own matrix. Its children are worked out when something asks where they are (getWorld…
  // walks down from the root), and the whole figure once before drawing: updating the ~55 bones under the spine after
  // each of the dozen turns a frame was a third of a person's cost.
  bone.updateWorldMatrix(false, false);
}
/** Two-bone IK: turn upper and lower so that `end` reaches `target`, the middle joint bending towards `pole`. */
function solveArm(upper, lower, end, target, pole) {
  const S = upper.getWorldPosition(_v1), E = lower.getWorldPosition(_v2), W = end.getWorldPosition(_v3);
  const a = E.distanceTo(S), b = W.distanceTo(E);
  const toT = _v4.subVectors(target, S); let d = toT.length(); if (d < 1e-4) return;
  const n = toT.divideScalar(d); d = Math.min(d, (a + b) * 0.999);
  const m = _v5.subVectors(pole, S); m.addScaledVector(n, -m.dot(n)); if (m.lengthSq() < 1e-8) return; m.normalize();
  const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), sinA = Math.sqrt(1 - cosA * cosA);
  const elbow = _v6.copy(S).addScaledVector(n, a * cosA).addScaledVector(m, a * sinA);
  // upper arm: from where the elbow is to where it should be
  _q1.setFromUnitVectors(E.sub(S).normalize(), elbow.sub(S).normalize()); rotateBoneWorld(upper, _q1);
  // forearm: from where the hand is now to the target
  lower.getWorldPosition(_v2); end.getWorldPosition(_v3);
  _q1.setFromUnitVectors(_v3.sub(_v2).normalize(), _v4.subVectors(target, _v2).normalize()); rotateBoneWorld(lower, _q1);
}

/**
 * guns: { [weapon]: { geo, mat, scale, muzzle: Vector3, grip, fore, butt (Vector3 or null), mag } } in the game's weapon
 * frame (barrel along -Z; `scale` brings the view-model sized guns to their real size in a man's hands). makeFlash(size) gives the muzzle flash sprite.
 */
export function createBotCrowd({ url, guns, makeFlash, parent, prepare = null }) {
  let gl = null, ready = false, loading = null, clips = null, wayTex = {};
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);

  function load() {
    if (loading) return loading;
    const base = new URL('.', url).href, tl = new THREE.TextureLoader();
    const ways = OUTFITS.flatMap(o => (o.ways || []).filter(Boolean));
    loading = Promise.all([loadGlb(loader, url), ...ways.map(w => tl.loadAsync(base + w).then(t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; wayTex[w] = t; }))]).then(([g]) => {
      gl = g;
      // split the full-body clips into a legs layer and a chest/arms layer
      const pick = (name, lower) => {
        const c = gl.animations.find(a => a.name === name); if (!c) return null;
        const tracks = c.tracks.filter(t => { const bone = t.name.split('.')[0]; return lower === null ? true : LOWER.test(bone) === lower; });
        return new THREE.AnimationClip(name + (lower === null ? '' : lower ? '_L' : '_U'), c.duration, tracks);
      };
      clips = {
        idle: pick('Idle_Loop', true), walk: pick('Walk_Loop', true), jog: pick('Jog_Fwd_Loop', true), sprint: pick('Sprint_Loop', true),
        crouch: pick('Crouch_Idle_Loop', true), crouchWalk: pick('Crouch_Fwd_Loop', true),
        aim: pick('Pistol_Aim_Neutral', false), rest: pick('Pistol_Idle_Loop', false), crouchUp: pick('Crouch_Idle_Loop', false),
        hit: pick('Hit_Chest', false), death: pick('Death01', null),
      };
      gl.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; } });
      // v1.36: the people's textures and shaders are handed to the graphics card over the next frames, before the first
      // person is shown (they all arrived in the frame the file finished loading: the ~1 s stall early in a round)
      // (the shaders are compiled for the meshes the bots really use: one of each part on a bare skeleton)
      return prepParts().then(() => prepare ? prepare(sampleBody(), Object.values(wayTex)) : null);
    }).then(() => { ready = true; });
    return loading;
  }

  // v1.38 (speed): a bot was a clone of the whole kit (98 objects: every hairstyle, beard and outfit, most of them
  // hidden), and every one of its ~11 visible parts had its own copy of the skeleton, so each frame the 65 bone matrices
  // were worked out and sent to the graphics card ~11 times per bot (with 20 bots: 220 uploads a frame, the largest
  // single cost of a Game frame on a phone). Now each bot is the bare skeleton plus one mesh per material (hair, eyes,
  // skin, outfit: 4 draws instead of ~11) and those meshes share one skeleton. The kit's parts are quantized, each with
  // its own scale and offset folded into its bone inverses; prepParts() bakes that into the vertices once, so every
  // part fits the same bone inverses. A merged mesh is made once per combination of parts and shared by the bots.
  let rig = null, refInv = null, boneNames = null, sphere = null;
  const parts = [], merged = new Map();
  async function prepParts() {
    const nextFrame = () => new Promise(r => requestAnimationFrame(r));
    let t0 = performance.now();
    const skinned = []; gl.scene.traverse(o => { if (o.isSkinnedMesh) skinned.push(o); });
    const ref = skinned.find(m => /RegularMale/.test(m.name)) || skinned[0];
    refInv = ref.skeleton.boneInverses; boneNames = ref.skeleton.bones.map(b => b.name);
    const T = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
    for (const m of skinned) {
      const src = m.geometry, A = src.attributes, n = A.position.count;
      const map = m.skeleton.bones.map(b => Math.max(0, boneNames.indexOf(b.name)));
      // the part's own scale / offset: the same for every bone it uses (checked on the kit, Nov 2026)
      let bi = -1;
      for (let i = 0; i < n && bi < 0; i++) for (let c = 0; c < 4; c++) if (A.skinWeight.getComponent(i, c) > 0) { bi = A.skinIndex.getComponent(i, c); break; }
      if (bi < 0) bi = 0;
      T.copy(refInv[map[bi]]).invert().multiply(m.skeleton.boneInverses[bi]); nm.getNormalMatrix(T);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(A.position, i).applyMatrix4(T); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
        if (A.normal) { v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize(); nor[i * 3] = v.x; nor[i * 3 + 1] = v.y; nor[i * 3 + 2] = v.z; }
        if (A.uv) { uv[i * 2] = A.uv.getX(i); uv[i * 2 + 1] = A.uv.getY(i); }
        for (let c = 0; c < 4; c++) { si[i * 4 + c] = map[A.skinIndex.getComponent(i, c)] || 0; sw[i * 4 + c] = A.skinWeight.getComponent(i, c); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (mats.some(x => x.vertexColors)) {
        const col = new Float32Array(n * 4).fill(1);   // (always RGBA, so that every part of a material merges)
        if (A.color) for (let i = 0; i < n; i++) { col[i * 4] = A.color.getX(i); col[i * 4 + 1] = A.color.getY(i); col[i * 4 + 2] = A.color.getZ(i); if (A.color.itemSize > 3) col[i * 4 + 3] = A.color.getW(i); }
        g.setAttribute('color', new THREE.BufferAttribute(col, 4));
      }
      if (src.index) g.setIndex(Array.from(src.index.array));
      parts.push({ name: m.name, base: m.name.replace(/_\d+$/, ''), parent: m.parent ? m.parent.name : '', geo: g, mat: mats[0] });
      if (performance.now() - t0 > 4) { await nextFrame(); t0 = performance.now(); }   // a few milliseconds a frame: no hitch
    }
    // the rig: the kit without any mesh (the bones, and the nodes they hang from)
    rig = gl.scene.clone();
    const drop = []; rig.traverse(o => { if (o.isMesh) drop.push(o); }); for (const o of drop) o.removeFromParent();
    // the people are never culled (frustumCulled = false); the sphere only orders the transparent pass, and three.js
    // would otherwise work it out from every skinned vertex the first time a bot comes into view (~40 ms a bot)
    sphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.1);
    buildExtras();
  }

  // ---- v1.39: the dede's and the gulyabani's extra pieces. They are drawn in the kit's bind space (where the parts'
  // vertices are, see prepParts) and hung from a bone with the bone's inverse bind matrix as their own matrix, so they
  // follow the bone exactly as the skin does. Sizes come from the kit's own head (width, height) and body height.
  const extras = { dedeHead: [], dedeBack: null, gulHead: null, gulEyes: null, gulBack: null };
  let extraMat = null, eyeMat = null;
  function buildExtras() {
    const box = (pred) => { const b = new THREE.Box3(); for (const p of parts) if (pred(p)) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); } return b; };
    // (the parts' bind space has its own units, so everything is measured on the kit's vertices: the skin weighted to a bone)
    const byBone = (name, pred) => {
      const bi = boneNames.indexOf(name), b = new THREE.Box3(), v = new THREE.Vector3();
      for (const p of parts) {
        if (!pred(p)) continue;
        const A = p.geo.attributes, n = A.position.count;
        for (let i = 0; i < n; i++) {
          let best = 0, bw = -1; for (let c = 0; c < 4; c++) { const w = A.skinWeight.getComponent(i, c); if (w > bw) { bw = w; best = A.skinIndex.getComponent(i, c); } }
          if (best === bi) b.expandByPoint(v.fromBufferAttribute(A.position, i));
        }
      }
      return b;
    };
    const skinPart = (p) => /RegularMale/.test(p.name);
    const head = byBone('Head', skinPart), eyes = box(p => /Eyes/.test(p.name)), chestB = byBone('spine_03', () => true), pelvB = byBone('pelvis', () => true);
    const all = new THREE.Box3(); for (const p of parts) if (skinPart(p)) all.union(p.geo.boundingBox || (p.geo.computeBoundingBox(), p.geo.boundingBox));
    if (head.isEmpty() || eyes.isEmpty()) { console.warn('bot extras: no head/eyes in the kit'); return; }
    const hc = head.getCenter(new THREE.Vector3()), ec = eyes.getCenter(new THREE.Vector3()), size = all.getSize(new THREE.Vector3());
    // the frame: up = the longest side of the whole figure (towards the head), forward = from the head's centre to the eyes
    const pelvis = pelvB.isEmpty() ? all.getCenter(new THREE.Vector3()) : pelvB.getCenter(new THREE.Vector3());
    const up = new THREE.Vector3().subVectors(hc, pelvis).normalize();
    const ax = Math.abs(up.x) > Math.abs(up.y) && Math.abs(up.x) > Math.abs(up.z) ? 'x' : Math.abs(up.y) > Math.abs(up.z) ? 'y' : 'z';
    const fwd = new THREE.Vector3().subVectors(ec, hc); fwd.addScaledVector(up, -fwd.dot(up)); fwd.normalize();
    const side = new THREE.Vector3().crossVectors(up, fwd);
    const F = new THREE.Matrix4().makeBasis(side, up, fwd).setPosition(hc);   // canonical (x side, y up, z forward, head centre) -> bind space
    const toC = (v) => v.clone().sub(hc).applyMatrix4(new THREE.Matrix4().makeBasis(side, up, fwd).invert());
    const hs = toC(head.max).sub(toC(head.min)), es = toC(eyes.max).sub(toC(eyes.min));
    const hw = Math.abs(hs.x), hh = Math.abs(hs.y), hd = Math.abs(hs.z), H = Math.abs(size[ax]);
    const top = hh / 2, back = -hd / 2, eyeC = toC(ec), eyeDx = Math.abs(es.x) * 0.3, eyeR = Math.max(Math.abs(es.y) * 0.45, hw * 0.05);
    const c0 = toC(chestB.min), c1 = toC(chestB.max), chest = c0.clone().add(c1).multiplyScalar(0.5);
    const chestW = Math.abs(c1.x - c0.x), chestTop = Math.max(c0.y, c1.y), chestBack = Math.min(c0.z, c1.z);
    const rnd = seeded(4242), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => m.compose(ps.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc.set(sx, sy, sz)).clone();
    function piece(geo, color, mat, jitter = 0) {
      const g = (geo.index ? geo.toNonIndexed() : geo); geo.dispose();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      g.applyMatrix4(mat); g.applyMatrix4(F);
      const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
      const j = 1 + (rnd() - 0.5) * jitter;
      for (let i = 0; i < n; i++) { col[i * 3] = c.r * j; col[i * 3 + 1] = c.g * j; col[i * 3 + 2] = c.b * j; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
    }
    const merge = (L) => { const g = mergeGeometries(L, false); for (const x of L) x.dispose(); return g; };
    extraMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.5 });
    eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd23c });
    const brows = () => [-1, 1].map(sd => piece(new THREE.BoxGeometry(hw * 0.26, hh * 0.05, hd * 0.1), 0xf3f1ea, at(sd * eyeDx, eyeC.y + hh * 0.085, eyeC.z + hd * 0.02, 0, 0, sd * -0.18)));
    // dede: a white crocheted takke, or a dark flat kasket with a peak
    extras.dedeHead.push(merge([
      piece(new THREE.SphereGeometry(hw * 0.56, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xf1ede2, at(0, top - hh * 0.2, -hd * 0.04, 0, 0, 0, 1, 0.7, 1.04)),
      piece(new THREE.CylinderGeometry(hw * 0.07, hw * 0.07, hh * 0.03, 6), 0xe6e0d2, at(0, top + hh * 0.17, -hd * 0.04)), ...brows()]));
    extras.dedeHead.push(merge([
      piece(new THREE.CylinderGeometry(hw * 0.6, hw * 0.58, hh * 0.13, 14), 0x4d453c, at(0, top - hh * 0.07, -hd * 0.02, 0.14, 0, 0, 1, 1, 1.08)),
      piece(new THREE.CylinderGeometry(hw * 0.42, hw * 0.42, hh * 0.025, 12, 1, false, -Math.PI / 2, Math.PI), 0x3f3832, at(0, top - hh * 0.12, hd * 0.36, 0.22, 0, 0, 1, 1, 0.9)), ...brows()]));
    // dede: the walking stick, slung across the back (a shaft and its crook)
    {
      const len = H * 0.5, r = hw * 0.07, cx = chest.x, cy = chest.y - H * 0.04, cz = chestBack - hw * 0.12;
      const shaft = new THREE.CylinderGeometry(r, r * 0.9, len, 6); const hook = new THREE.TorusGeometry(hw * 0.22, r, 5, 10, Math.PI);
      const tilt = 0.62, L = [piece(shaft, 0x6e4a2a, at(cx, cy, cz, 0, 0, tilt))];
      const topX = cx - Math.sin(tilt) * len / 2, topY = cy + Math.cos(tilt) * len / 2;
      L.push(piece(hook, 0x6e4a2a, at(topX - Math.cos(tilt) * hw * 0.22, topY - Math.sin(tilt) * hw * 0.22, cz, 0, 0, tilt)));
      L.push(piece(new THREE.CylinderGeometry(r * 1.15, r * 1.15, hw * 0.12, 6), 0x2c2622, at(cx + Math.sin(tilt) * len / 2, cy - Math.cos(tilt) * len / 2, cz, 0, 0, tilt)));
      extras.dedeBack = merge(L);
    }
    // gulyabani: a mop of long matted black hair round the head (the face left open), a short fringe, glowing eyes
    {
      const L = [];
      for (let k = 0; k < 18; k++) {
        const a = Math.PI * 0.28 + (k / 17) * Math.PI * 1.44 + (rnd() - 0.5) * 0.12;   // round the back, from cheek to cheek
        const rr = hw * 0.47, x = Math.sin(a) * rr, z = Math.cos(a) * rr * (hd / hw), ln = hh * (1.05 + rnd() * 0.75), w = hw * (0.17 + rnd() * 0.06);
        L.push(piece(new THREE.ConeGeometry(w, ln, 5), 0x30271f, at(x * 1.05, top - hh * 0.1 - ln / 2, z * 1.05, Math.PI + z / rr * 0.18, 0, -x / rr * 0.18), 0.35));
      }
      for (let k = 0; k < 7; k++) {   // the crown, sticking up and back
        const a = rnd() * Math.PI * 2, rr = hw * 0.25 * rnd(), ln = hh * (0.35 + rnd() * 0.3);
        L.push(piece(new THREE.ConeGeometry(hw * 0.14, ln, 5), 0x1d1813, at(Math.sin(a) * rr, top + ln * 0.3, Math.cos(a) * rr - hd * 0.08, -0.5 - rnd() * 0.4, 0, (rnd() - 0.5) * 0.9), 0.3));
      }
      for (let k = 0; k < 5; k++) {   // the fringe over the forehead, short of the eyes
        const x = (k / 4 - 0.5) * hw * 0.7, ln = hh * (0.22 + rnd() * 0.08);
        L.push(piece(new THREE.ConeGeometry(hw * 0.1, ln, 4), 0x231d18, at(x, top - hh * 0.12 - ln / 2, hd * 0.44, Math.PI + 0.25, 0, 0), 0.3));
      }
      extras.gulHead = merge(L);
      extras.gulEyes = merge([-1, 1].map(sd => piece(new THREE.SphereGeometry(eyeR * 1.5, 8, 6), 0xffffff, at(sd * eyeDx, eyeC.y, eyeC.z + eyeR * 0.6))));
      // a shaggy fur mantle over the shoulders and down the back, open at the front
      const M = [], sy = chestTop, sw = chestW / 2 * 1.1;
      for (let k = 0; k < 20; k++) {
        const a = Math.PI * 0.22 + (k / 19) * Math.PI * 1.56, x = Math.sin(a) * sw, z = Math.cos(a) * sw * 0.62 + chest.z, ln = H * (0.17 + rnd() * 0.1);
        M.push(piece(new THREE.ConeGeometry(hw * (0.24 + rnd() * 0.08), ln, 5), 0x46392d, at(x, sy + hh * 0.1 - ln / 2, z, Math.PI + (z - chest.z) / sw * 0.3, 0, -x / sw * 0.3), 0.35));
      }
      extras.gulBack = merge(M);
    }
  }
  /** Hang a bot's extra pieces on its bones (bone: name -> Bone). */
  function hang(bone, geo, mat, boneName) {
    const b = bone[boneName], i = boneNames.indexOf(boneName); if (!b || i < 0 || !geo) return null;
    const o = new THREE.Mesh(geo, mat); o.name = 'BotExtra'; o.matrixAutoUpdate = false; o.matrix.copy(refInv[i]);
    o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; b.add(o); return o;
  }
  function sampleBody() {
    const model = rig.clone(), bone = {}; model.traverse(o => { if (o.isBone) bone[o.name] = o; });
    const sk = new THREE.Skeleton(boneNames.map(n => bone[n]), refInv);
    for (const p of parts) { const sm = new THREE.SkinnedMesh(p.geo, p.mat); sm.frustumCulled = false; sm.receiveShadow = true; sm.boundingSphere = sphere; model.add(sm); sm.bind(sk, new THREE.Matrix4()); }
    if (extraMat) { hang(bone, extras.dedeHead[0], extraMat, 'Head'); hang(bone, extras.gulEyes, eyeMat, 'Head'); }   // v1.39: their shaders too
    return model;
  }
  /** The parts a bot wears, grouped by material: [{ mat, geo }] (each geo made once per combination). */
  function partsFor(show) {
    const kit = (p) => ALL_PARTS.includes(p.name) || ALL_PARTS.includes(p.base) || ALL_PARTS.includes(p.parent);
    const on = parts.filter(p => !kit(p) || show.has(p.name) || show.has(p.base) || show.has(p.parent));
    const byMat = new Map(); for (const p of on) { let L = byMat.get(p.mat); if (!L) byMat.set(p.mat, L = []); L.push(p); }
    const out = [];
    for (const [mat, L] of byMat) {
      const key = mat.uuid + '|' + L.map(p => p.name).sort().join(',');
      let geo = merged.get(key);
      if (!geo) { geo = L.length === 1 ? L[0].geo : mergeGeometries(L.map(p => p.geo), false); merged.set(key, geo); }
      out.push({ mat, geo });
    }
    return out;
  }

  /** One bot's body. `id` picks the looks, `weapon` the gun in the hands. */
  function make(id, weapon) {
    const rnd = seeded(id * 7919 + 17), kind = botKind(id);
    const root = new THREE.Group(); root.name = 'BotChar_' + id;
    const model = rig.clone(); root.add(model);
    // ---- looks
    const pick = (L) => L[Math.floor(rnd() * L.length)];
    let outfit = pick(OUTFITS), hood = outfit.hood && rnd() < outfit.hood, hair = pick(HAIR), beard = pick(BEARD);
    let tintHex = pick(outfit.tints), hairHex = pick(HAIR_COL), skinHex = pick(SKIN);
    if (kind.key === 'dede') {   // v1.39: white hair and beard, an old man's clothes
      outfit = OUTFITS[rnd() < 0.7 ? 0 : 2]; hood = false; hair = 'Hair_Balding'; beard = rnd() < 0.75 ? 'Hair_Beard' : 'Hair_Moustache';
      tintHex = pick([0xb7ab94, 0x9c9a8c, 0xc2b49a, 0x8f8a7c]); hairHex = pick([0xeeebe4, 0xe2ded6, 0xd6d2ca]); skinHex = pick([0xe8d2c0, 0xf0dccb, 0xdcc0a8]);
    } else if (kind.key === 'gulyabani') {   // v1.39: greyish-green skin, dark rags (the hair is the mop in the extras)
      outfit = OUTFITS[1]; hood = false; hair = ''; beard = 'Hair_Beard';
      tintHex = pick([0x6a6656, 0x5c6252, 0x665a4e]); hairHex = 0x2a221b; skinHex = pick([0x93a08c, 0x8a9a8a, 0x9e9c86]);
    }
    const show = new Set(outfit.parts);
    if (hood) show.add('Male_Ranger_Head_Hood');
    if (!hood && hair) show.add(hair);
    if (beard) show.add(beard);
    const tint = new THREE.Color(tintHex);
    const way = outfit.ways ? outfit.ways[Math.floor(rnd() * outfit.ways.length)] : '';
    const hairCol = new THREE.Color(hairHex), skin = new THREE.Color(skinHex);
    const mats = new Map();   // one copy of each kit material per bot
    const own = (m) => {
      let c = mats.get(m); if (c) return c;
      c = m.clone(); mats.set(m, c);
      c.envMapIntensity = 0.5;
      if (/Hair/.test(m.name)) c.color.copy(hairCol);
      else if (/Regular_Male/.test(m.name)) c.color.copy(skin);
      else if (/Eyes/.test(m.name)) { /* as is */ }
      else { c.color.copy(tint); if (way && wayTex[way]) c.map = wayTex[way]; }
      return c;
    };
    const bone = {}; model.traverse(o => { if (o.isBone) bone[o.name] = o; });
    const skeleton = new THREE.Skeleton(boneNames.map(n => bone[n]), refInv), bindI = new THREE.Matrix4();
    for (const { mat, geo } of partsFor(show)) {
      const sm = new THREE.SkinnedMesh(geo, own(mat)); sm.name = 'BotPart';
      sm.frustumCulled = false; sm.castShadow = false; sm.receiveShadow = true; sm.boundingSphere = sphere;
      model.add(sm); sm.bind(skeleton, bindI);
    }
    if (extraMat && kind.key === 'dede') { hang(bone, extras.dedeHead[Math.floor(rnd() * 2)], extraMat, 'Head'); hang(bone, extras.dedeBack, extraMat, 'spine_03'); }
    else if (extraMat && kind.key === 'gulyabani') { hang(bone, extras.gulHead, extraMat, 'Head'); hang(bone, extras.gulEyes, eyeMat, 'Head'); hang(bone, extras.gulBack, extraMat, 'spine_03'); }
    root.scale.setScalar(kind.size);
    const size = kind.size;
    // ---- animation
    const mixer = new THREE.AnimationMixer(model);
    const act = {}; for (const k in clips) if (clips[k]) { const a = act[k] = mixer.clipAction(clips[k]); a.play(); a.setEffectiveWeight(0); }
    act.idle.setEffectiveWeight(1); act.rest.setEffectiveWeight(1);
    for (const k of ['walk', 'jog', 'sprint', 'crouchWalk']) act[k].timeScale = 0;
    act.hit.setLoop(THREE.LoopOnce, 1); act.hit.clampWhenFinished = false;
    act.death.setLoop(THREE.LoopOnce, 1); act.death.clampWhenFinished = true;
    for (const k of ['idle', 'crouch', 'rest', 'aim', 'crouchUp']) act[k].time = rnd() * act[k].getClip().duration;
    // ---- gun
    let G = null, gun = null, flash = null;
    function setWeapon(w) {
      if (gun) { parent.remove(gun); }
      G = guns[w]; gun = new THREE.Mesh(G.geo, G.mat); gun.scale.setScalar((G.scale || 1) * size); gun.name = 'BotGun'; gun.frustumCulled = false; gun.castShadow = false; gun.receiveShadow = true;
      flash = makeFlash(0.5); flash.position.copy(G.muzzle); gun.add(flash); parent.add(gun);
    }
    setWeapon(weapon);
    parent.add(root);

    // the bones posed by hand after the clips (see update)
    const HAND = ['spine_01', 'spine_02', 'spine_03', 'upperarm_r', 'lowerarm_r', 'hand_r', 'upperarm_l', 'lowerarm_l', 'hand_l'].map(n => bone[n]).filter(Boolean);
    const S = { phase: rnd(), anim: null, legYaw: 0, aimW: 0, crouchW: 0, kick: 0, reload: 0, dead: false, deadT: 0, acc: 0, w: [1, 0, 0, 0], back: false, rel: null };
    const gunPos = new THREE.Vector3(), gunQ = new THREE.Quaternion(), tmpP = new THREE.Vector3();
    const qYaw = new THREE.Quaternion(), qPitch = new THREE.Quaternion(), qAcross = new THREE.Quaternion(), qGun = new THREE.Quaternion();

    // ---- one animation step. s: { x, y, z, yaw, vx, vz (m/s, world), pitch, aim (bool), crouch (bool), reloadK (0..1 or -1) }
    function update(dt, s) {
      root.position.set(s.x, s.y, s.z); root.rotation.set(0, s.yaw, 0);
      if (S.dead) {
        S.deadT += dt; mixer.update(dt); root.updateMatrixWorld(true);
        // the gun stays in the right hand as he falls
        if (S.rel) { _m1.multiplyMatrices(bone.hand_r.matrixWorld, S.rel); _m1.decompose(gun.position, gun.quaternion, gun.scale); gun.updateMatrixWorld(true); }
        return;
      }
      // ---- legs: speed along / across the facing
      const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
      const along = s.vx * fx + s.vz * fz, across = s.vx * fz - s.vz * fx, v = Math.hypot(along, across);
      let legTarget = 0, back = false;
      if (v > 0.3) {
        let a = Math.atan2(across, along);             // the direction of the step, relative to the facing (+ = to the left)
        // v1.32: with some hysteresis: a player stepping diagonally backwards on a phone's stick sat on the 0.6π line and
        // the hips flipped from one side to the other several times a second
        if (Math.abs(a) > Math.PI * (S.back ? 0.55 : 0.65)) { back = true; a = Math.atan2(Math.sin(a + Math.PI), Math.cos(a + Math.PI)); }
        legTarget = Math.max(-1.1, Math.min(1.1, a));
      }
      S.legYaw += (legTarget - S.legYaw) * (1 - Math.exp(-dt * 8));
      S.crouchW += ((s.crouch ? 1 : 0) - S.crouchW) * (1 - Math.exp(-dt * 7));
      const stride = S.crouchW > 0.5 ? CROUCH_STRIDE : strideAt(v);
      if (v > 0.3) S.back = back;
      S.phase = (S.phase + (back ? -1 : 1) * v * dt / stride + 1) % 1;
      const w = S.w; w[0] = w[1] = w[2] = w[3] = 0;
      if (v < 0.15) w[0] = 1;
      else if (v < GAIT[0].v) { const k = (v - 0.15) / (GAIT[0].v - 0.15); w[0] = 1 - k; w[1] = k; }
      else if (v < GAIT[1].v) { const k = (v - GAIT[0].v) / (GAIT[1].v - GAIT[0].v); w[1] = 1 - k; w[2] = k; }
      else if (v < GAIT[2].v) { const k = (v - GAIT[1].v) / (GAIT[2].v - GAIT[1].v); w[2] = 1 - k; w[3] = k; }
      else w[3] = 1;
      const up = 1 - S.crouchW, moveK = 1 - w[0];
      act.idle.setEffectiveWeight(w[0] * up); act.walk.setEffectiveWeight(w[1] * up); act.jog.setEffectiveWeight(w[2] * up); act.sprint.setEffectiveWeight(w[3] * up);
      act.crouch.setEffectiveWeight(S.crouchW * (1 - moveK)); act.crouchWalk.setEffectiveWeight(S.crouchW * moveK);
      for (const k of LOCO) { const a = act[k]; a.time = S.phase * a.getClip().duration; }
      // ---- chest: aim stance or relaxed, a flinch when hit
      S.aimW += ((s.aim ? 1 : 0) - S.aimW) * (1 - Math.exp(-dt * 6));
      act.aim.setEffectiveWeight(S.aimW * (1 - S.crouchW * 0.4)); act.rest.setEffectiveWeight((1 - S.aimW) * (1 - S.crouchW * 0.4)); act.crouchUp.setEffectiveWeight(S.crouchW * 0.4);
      // v1.35: the bones turned by hand below (the spine's twist and bend, the arms reaching the gun) go back to the pose
      // the clips gave them last frame before the mixer runs: three.js only writes a bone when its blended value changed,
      // and in the aim stance (one still pose) it did not, so each frame's twist was added on top of the last one's and
      // the chest and head shook from side to side while the figure moved
      if (S.anim) for (let i = 0; i < HAND.length; i++) HAND[i].quaternion.copy(S.anim[i]);
      mixer.update(dt);
      if (!S.anim) S.anim = HAND.map(b => b.quaternion.clone()); else for (let i = 0; i < HAND.length; i++) S.anim[i].copy(HAND[i].quaternion);
      // ---- hips towards the step, chest back towards the target; pitch bends the upper spine
      model.rotation.y = S.legYaw;
      root.updateMatrixWorld(true);
      _q2.setFromAxisAngle(UP, -S.legYaw / 3);
      rotateBoneWorld(bone.spine_01, _q2); rotateBoneWorld(bone.spine_02, _q2); rotateBoneWorld(bone.spine_03, _q2);
      // v1.32: s.aimYaw (other players): where the view looks, when the body (s.yaw) lags behind it; the spine takes the
      // difference (at most ~1 rad) and the gun, the arms and the chest's bend follow the view
      let ay = s.yaw;
      if (s.aimYaw !== undefined) {
        let tw = s.aimYaw - s.yaw; tw = Math.atan2(Math.sin(tw), Math.cos(tw)); tw = Math.max(-1, Math.min(1, tw));
        ay = s.yaw + tw; _q2.setFromAxisAngle(UP, tw / 3);
        rotateBoneWorld(bone.spine_01, _q2); rotateBoneWorld(bone.spine_02, _q2); rotateBoneWorld(bone.spine_03, _q2);
      }
      const ax = Math.sin(ay), az = Math.cos(ay);
      const pitch = s.aim ? Math.max(-0.7, Math.min(0.7, s.pitch)) : 0;
      _q2.setFromAxisAngle(_v1.set(-az, 0, ax), pitch * 0.35);   // about the bot's right: a positive angle lifts the chest
      rotateBoneWorld(bone.spine_02, _q2); rotateBoneWorld(bone.spine_03, _q2);
      // v1.39: the dede and the gulyabani stoop (less when aiming)
      if (kind.hunch) { _q2.setFromAxisAngle(_v1.set(-az, 0, ax), -kind.hunch * (1 - S.aimW * 0.45) / 2); rotateBoneWorld(bone.spine_01, _q2); rotateBoneWorld(bone.spine_02, _q2); }
      // ---- gun: butt in the right shoulder, aimed (or pointing at the ground in front on patrol)
      S.kick = Math.max(0, S.kick - dt * 9);
      const rel = s.reloadK >= 0 ? Math.sin(Math.min(1, s.reloadK) * Math.PI) : 0;
      const ready = S.aimW;   // 0 = low ready, 1 = aimed
      const dip = (1 - ready) * 0.5 + rel * 0.45 - S.kick * 0.08;
      qYaw.setFromAxisAngle(UP, ay);
      qPitch.setFromAxisAngle(_v1.set(1, 0, 0), -pitch * ready + dip);
      qAcross.setFromAxisAngle(UP, (1 - ready) * 0.38 + rel * 0.25);
      qGun.copy(qYaw).multiply(qAcross).multiply(qPitch).multiply(FLIP);   // FLIP: the weapon models point along -Z
      const shR = bone.upperarm_r.getWorldPosition(_v2), chest = bone.spine_03.getWorldPosition(_v3), neck = bone.neck_01.getWorldPosition(_v4);
      if (G.butt) {
        // the shoulder pocket: a little inside the shoulder joint and in front of it, a little lower on patrol
        tmpP.copy(shR).lerp(neck, 0.3).addScaledVector(_v5.set(ax, 0, az), (-0.06 - S.kick * 0.04) * size);
        tmpP.y -= (0.02 + (1 - ready) * 0.08) * size;
        gunPos.copy(G.butt).multiplyScalar((G.scale || 1) * size).applyQuaternion(qGun); gunPos.subVectors(tmpP, gunPos);
      } else {
        // a pistol: held out in both hands at chest height
        tmpP.copy(chest).lerp(neck, 0.6).addScaledVector(_v5.set(ax, 0, az), (0.42 - S.kick * 0.05 - (1 - ready) * 0.12) * size);
        tmpP.addScaledVector(_v5.set(-az, 0, ax), -0.03 * size); tmpP.y -= (1 - ready) * 0.18 * size;
        gunPos.copy(G.grip).multiplyScalar((G.scale || 1) * size).applyQuaternion(qGun); gunPos.subVectors(tmpP, gunPos);
      }
      gun.position.copy(gunPos); gun.quaternion.copy(qGun); gun.updateMatrixWorld(true);
      // ---- arms reach the gun: right hand on the grip, left on the handguard (or on the magazine while reloading)
      // (solveArm works in _v1.._v6: the targets live in tmpP, the poles are made before the call)
      const tR = tmpP.copy(G.grip).applyMatrix4(gun.matrixWorld);
      const poleR = _v6.copy(shR).add(_v1.set(-az * 0.35 - ax * 0.25, -1, ax * 0.35 - az * 0.25));
      solveArm(bone.upperarm_r, bone.lowerarm_r, bone.hand_r, tR, poleR);
      const tL = tmpP.copy(rel > 0.05 ? G.mag || G.fore : G.fore).applyMatrix4(gun.matrixWorld);
      if (rel > 0.05) tL.y -= rel * 0.12 * size;
      const shL = bone.upperarm_l.getWorldPosition(_v2);
      const poleL = _v6.copy(shL).add(_v1.set(az * 0.45 - ax * 0.1, -1, -ax * 0.45 - az * 0.1));
      solveArm(bone.upperarm_l, bone.lowerarm_l, bone.hand_l, tL, poleL);
      // the left hand keeps the stance's grip (it cradles the handguard); the right one is turned so that its fingers
      // wrap the pistol grip, across to the left and a little forward
      const hr = bone.hand_r, fr = bone.middle_01_r || bone.index_01_r;
      if (fr) {
        hr.getWorldPosition(_v1); fr.getWorldPosition(_v2); _v2.sub(_v1).normalize();
        _v3.set(-1, -0.35, -0.25).normalize().applyQuaternion(qGun);
        _q1.setFromUnitVectors(_v2, _v3); rotateBoneWorld(hr, _q1);
      }
      S.posed = true;
    }
    return {
      root, model, mixer, get gun() { return gun; }, get flash() { return flash; }, state: S,
      update,
      /** The bot fired a shot: the gun kicks. */
      fired() { S.kick = 1; },
      /** Hit but alive: a short flinch. */
      hit() { if (S.dead) return; act.hit.reset(); act.hit.setEffectiveWeight(0.6); act.hit.play(); },
      /** Killed: the fall, the gun kept in the hand. */
      die() {
        if (S.dead) return; S.dead = true; S.deadT = 0; S.anim = null;
        // the gun stays in the right hand as he falls (if he was never posed, out of view, it is left out)
        if (S.posed) { root.updateMatrixWorld(true); gun.updateMatrixWorld(true); S.rel = (S.rel || new THREE.Matrix4()).copy(bone.hand_r.matrixWorld).invert().multiply(gun.matrixWorld); }
        else S.rel = null;
        for (const k in act) act[k].setEffectiveWeight(0);
        model.rotation.y = 0;
        act.death.reset(); act.death.setEffectiveWeight(1); act.death.play();
      },
      /** Back on his feet (respawn). */
      reset() {
        S.dead = false; S.posed = false; S.legYaw = 0; S.kick = 0; S.aimW = 0; S.crouchW = 0;
        act.death.stop(); act.death.setEffectiveWeight(0); act.hit.stop();
        act.death.play(); act.death.setEffectiveWeight(0);
        act.idle.setEffectiveWeight(1); act.rest.setEffectiveWeight(1);
      },
      setWeapon,
      set visible(v) { root.visible = v; if (gun) gun.visible = v && (!S.dead || !!S.rel); },
      dispose() { parent.remove(root); parent.remove(gun); mixer.stopAllAction(); for (const m of mats.values()) m.dispose(); },
    };
  }
  function strideAt(v) {
    if (v <= GAIT[0].v) return GAIT[0].stride;
    for (let i = 0; i < GAIT.length - 1; i++) { const a = GAIT[i], b = GAIT[i + 1]; if (v <= b.v) return a.stride + (b.stride - a.stride) * (v - a.v) / (b.v - a.v); }
    return GAIT[GAIT.length - 1].stride * v / GAIT[GAIT.length - 1].v;
  }

  return { load, make, get ready() { return ready; } };
}
