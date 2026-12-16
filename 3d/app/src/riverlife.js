// Small-scale life on a quiet walk. All geometry is local and shared between birds.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { animal } from './wildlife.js?v=167';
import { mulberry32 } from './village_layout.js';

// Use the rendered triangles for shore contact. Grid heights alone can leave objects suspended
// above a decimated face. This is done once at load, then the stones are a single static batch.
function shoreStones({ scene, model, lib, culler }) {
  const land = model.getObjectByName('Arazi');
  if (!land) return;
  land.updateWorldMatrix(true,true);
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0,-1,0),0,5);
  const stones = [], rnd = mulberry32(369), up = new T.Vector3(0,1,0);
  const hits = [];
  for (let j=0; j<25; j++) {
    const z = -249.5 - rnd()*14, x = -319.8 + rnd()*4.6;
    const scale = j%5 ? 0.14 : 0.35;
    for (let i=0; i<9; i++) {
      const px = x + (rnd()-0.5)*1.75, pz = z + (rnd()-0.5)*3.3;
      ray.ray.origin.set(px,3,pz);
      hits.length = 0; ray.intersectObject(land,true,hits);
      if (!hits.length) continue;
      const {object,point,face} = hits[0];
      if (point.y > 0.69 || point.y < -0.11) continue;
      const normal = face.normal.clone().transformDirection(object.matrixWorld);
      if (normal.y<0.68) continue;
      const r = scale*(i ? 0.14+rnd()*0.45 : 1.1);
      const g = new T.IcosahedronGeometry(1,i ? 0 : 1);
      g.scale(r,r*(0.42+rnd()*0.4),r*0.78).rotateY(rnd()*6.28);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,normal));
      g.translate(point.x,point.y-r*0.15,point.z);
      const tone = (0.26+rnd()*0.46)*(point.y<0.2 ? 0.49 : 0.87);
      const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
      for (let n=0;n<colors.count;n++) {
        const c = tone*(0.56+0.44*g.attributes.normal.getY(n));
        colors.setXYZ(n,c,c*0.92,c*0.81);
      }
      g.setAttribute('color',colors); stones.push(g);
    }
  }
  if (!stones.length) return;
  const beach = new T.Mesh(mergeGeometries(stones),new T.MeshLambertMaterial({
    map:lib.tex('rock_c.jpg',true), vertexColors:true,
  }));
  beach.name = 'Arazi_Cakil'; beach.castShadow = beach.receiveShadow = true;
  scene.add(beach); culler?.add(beach,120);
}

// A pigeon in three articulated pieces. +X is forward.
function pigeon() {
  const root = new T.Group(), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
  const oval = (hex, x, y, z, w, h, d, tilt = 0) => {
    const g = new T.SphereGeometry(1, 10, 7);
    g.scale(w,h,d).rotateZ(tilt).translate(x,y,z);
    const c = new T.Color(hex), colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute('color', colors); return g;
  };
  const piece = (...parts) => {
    const mesh = new T.Mesh(mergeGeometries(parts), mat); mesh.receiveShadow = true; root.add(mesh); return mesh;
  };
  const body = [oval(0x777d87,0,0.115,0,0.126,0.074,0.069,0.23),
    oval(0x383941,-0.133,0.11,0,0.108,0.015,0.046,-0.06)];
  for (const s of [-1,1]) {
    body.push(oval(0xa45846,0,0.033,s*0.026,0.006,0.035,0.006),
      oval(0xa45846,0.014,0.007,s*0.026,0.028,0.005,0.011),
      oval(0x535765,-0.035,0.139,s*0.043,0.115,0.043,0.032,0.1),
      oval(0x252631,-0.072,0.138,s*0.068,0.008,0.032,0.006,0.28));
  }
  piece(...body);
  const head = piece(oval(0x355755,0,0.026,0,0.042,0.069,0.046,-0.32),
    oval(0x414652,0.016,0.079,0,0.045,0.043,0.041), oval(0xb2a597,0.066,0.068,0,0.03,0.009,0.011,-0.2),
    ...[-1,1].map(s => oval(0xd29444,0.034,0.084,s*0.036,0.007,0.007,0.004)));
  head.position.set(0.075,0.15,0);
  const shade = new T.Mesh(new T.CircleGeometry(1,14), new T.MeshBasicMaterial({ color:0x261e16, transparent:true, opacity:0.24, depthWrite:false }));
  shade.rotation.x = -Math.PI/2; shade.scale.set(0.15,0.076,1); shade.position.y = 0.012; root.add(shade);
  return root;
}

export function riverLife(ctx) {
  shoreStones(ctx);
  // A light walk can run without allocating any animal meshes or animation state.
  let update;
  return (now, dt, walking) => {
    if (!update && walking) update = createFlock(ctx);
    if (update) update(now, dt, walking);
  };
}

function createFlock(ctx) {
  const { camera, surfaceAt, scene } = ctx;
  const flock = new T.Group(); scene.add(flock);
  const wake = new T.Mesh(new T.RingGeometry(0.93,1,36), new T.MeshBasicMaterial({
    color:0xccdfd6, transparent:true, opacity:0.38, side:T.DoubleSide, depthWrite:false,
  }));
  wake.rotation.x = -Math.PI/2; wake.renderOrder = 3;
  const ducks = [[-330,-250],[-333,-249],[-330,-247],[-276,-384],[-277,-386],[-378,-264]].map(([x,z], i) => {
    const bird = animal(4,camera), ring = wake.clone();
    ring.scale.set(0.53,0.24,1); ring.position.set(-0.24,0.024,0);
    bird.root.add(ring); flock.add(bird.root);
    return { bird, x, z, offset:i * 2.21 };
  });
  const template = pigeon();
  const birds = [[244,137],[242,136],[243,137.9],[240,134],[249,120],[248,119]].map(([x,z],i) => {
    const root = template.clone(); flock.add(root);
    root.scale.setScalar(0.88 + (i%3)*0.12);
    return { root, x, z, a:i*2.3, offset:i*1.7 };
  });
  return (now, dt, walking) => {
    const time = now * 0.001;
    flock.visible = walking;
    if (!walking) return;
    const near = (x,z) => (camera.position.x-x)**2 + (camera.position.z-z)**2 < 65*65;
    for (const { bird, x, z, offset } of ducks) {
      const { root } = bird;
      root.visible = near(x,z);
      if (!root.visible) continue;
      const a = time * 0.16 + offset;
      root.position.set(x + Math.cos(a)*2.1, -0.045 + 0.012*Math.sin(3*a), z + Math.sin(a)*1.2);
      root.rotation.y = Math.atan2(-1.2*Math.cos(a),-2.1*Math.sin(a));
      bird.animate(dt,0.32,0,'swim');
    }
    for (const b of birds) {
      const { root, x, z, offset } = b;
      root.visible = near(x,z);
      if (!root.visible) continue;
      const a = time * 1.35 + offset;
      const pace = 0.48 * Math.max(0, Math.cos(a));
      b.a += dt * pace;
      const px = x + 0.75*Math.cos(b.a), pz = z + 0.75*Math.sin(b.a);
      root.position.set(px,surfaceAt(px,pz).y,pz);
      root.rotation.y = -b.a - Math.PI/2;
      root.children[0].position.y = pace * 0.019 * Math.abs(Math.sin(a*6));
      root.children[1].rotation.z = -1.28*Math.max(0,-Math.cos(a))**6 + pace*0.18*Math.sin(6*a);
    }
  };
}
