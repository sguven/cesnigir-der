import * as T from 'three';
import { sculpt, coatMaterial } from './fauna_shapes.js';
import { mammal } from './fauna_mammals.js';
import { bird } from './fauna_birds.js';

export const species = [
  { name: 'Geyik', points: 100, speed: 7, size: 1, coat: 0xa7673c },
  { name: 'Yaban domuzu', points: 150, speed: 5, size: .85, coat: 0x514035 },
  { name: 'Tavşan', points: 50, speed: 4, size: .42, coat: 0x987754 },
  { name: 'Kuş', points: 60, speed: 6, size: .5, coat: 0x875637 },
  // v1.58 (owner): waterfowl that walk, swim, run and take off when startled
  { name: 'Ördek', points: 70, speed: 3.2, size: .78, coat: 0x8f8a80, fly: 11 },
  { name: 'Yaban kazı', points: 90, speed: 3.8, size: 1.05, coat: 0x8b8175, fly: 10 }
];
export const isFowl = i => i >= 4;

// Three subtle coats share the same shader and texture, including the mip chain.
const shades = [];
function coat(tone) {
  if (!shades[tone]) {
    shades[tone] = coatMaterial().clone();
    shades[tone].color.setHex([0xfff2df, 0xffffff, 0xe0dad7][tone]);
  }
  return shades[tone];
}

// Cache immutable parts by species and detail level. Switching resolution only
// replaces geometry references, never the transforms of the moving limbs.
const models = species.map(() => []);
function model(i, level) {
  if (models[i][level]) return models[i][level];
  const parts = [];
  function geometry(draw) {
    const m = sculpt(level);
    draw(m);
    return m.build();
  }
  (i < 3 ? mammal : bird)(i, (x,y,z,draw,flight) => {
    parts.push({x,y,z,geometry:geometry(draw), flight:flight && geometry(flight)});
  });
  return models[i][level] = parts;
}

let contact;
function contactShadow() {
  if (contact) return contact.clone();
  const pixels = new Uint8Array(32*32*4).fill(255);
  for (let i=0; i<1024; i++) {
    const x=(i%32-15.5)/16, y=(Math.floor(i/32)-15.5)/16;
    pixels[i*4+3] = 117 * Math.max(0, 1-x*x-y*y)**2;
  }
  const map = new T.DataTexture(pixels,32,32);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  contact = new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map,color:0x24180f,transparent:true,depthWrite:false}));
  return contact.clone();
}

const walkPhase = [0, Math.PI, Math.PI, 0], gallopPhase = [3.43,0,3.96,.54], boundPhase = [0,2.79,.12,2.94];
const shadowWidth = [.97,1.06,.85,0,.47,.61];
const shadowDepth = [.43,.56,.4,0,.26,.34];
const extent = [2.16,1.55,1.39,1.76,.92,1.14];

export function animal(i, camera) {
  const sp = species[i], size = sp.size*(.9+Math.random()*.22);
  const root = new T.Group(), body = new T.Group(), shade = contactShadow();
  const fowl = isFowl(i), winged = i>=3, hare=i===2;
  root.scale.setScalar(size);
  root.add(body,shade);
  shade.position.y=.026;
  shade.scale.set(shadowWidth[i],1,shadowDepth[i]);
  let level = 1, phase = Math.random()*6.28, time=phase*2;
  const fur = coat(Math.floor(Math.random()*3));
  for (const {x,y,z,geometry} of model(i,level)) {
    const part = new T.Mesh(geometry,fur);
    part.position.set(x,y,z);
    body.add(part);
  }
  const parts = body.children, head = parts[1];
  function detail() {
    if (!camera) return;
    // Projected size with overlapping bands prevents toggling on a boundary.
    const d2 = camera.position.distanceToSquared(root.position);
    const apparent = extent[i]*size*camera.projectionMatrix.elements[5];
    const close = level===0 ? .16 : .19, far = level===2 ? .065 : .055;
    const next = apparent*apparent > d2*close*close ? 0 : apparent*apparent < d2*far*far ? 2 : 1;
    if (level === next) return;
    const shape = model(i, next);
    for (let j=0;j<parts.length;j++) parts[j].geometry=shape[j].geometry;
    level=next;
  }

  function animate(dt,speed,altitude,state='') {
    detail();
    time += dt;
    const run=Math.min(1,speed/sp.speed), moving=Math.min(1,speed*3);
    if (winged) {
      const flight=!fowl||state==='fly', swim=state==='swim', flap=flight||state==='flap';
      const rate=i===3?21:i===4?25:18;
      phase+=dt*(flap ? rate : swim ? 2.3 : 1.9+Math.min(speed,2.2)*6.8);
      const beat=Math.sin(phase);
      const glide=i===3?T.MathUtils.smoothstep(Math.sin(time*1.75),.5,.94):0;
      body.position.y=altitude/size+(swim?-(i===5?.244:.197)+.009*beat:flap?.026*beat:.012*moving*Math.abs(beat));
      body.rotation.x=flap||swim?0:.108*beat*moving;
      body.rotation.z=flight?.044:state==='flap'?.17:swim?.02*beat:0;
      if (i===5) {
        const neck = models[i][level][1];
        head.geometry = flight ? neck.flight : neck.geometry;
      }
      head.rotation.z=T.MathUtils.damp(head.rotation.z,flight?(i===5?-.04:-.24):
        -.064+.055*Math.sin(time*2.35)+.088*moving*Math.sin(phase*2),7,dt);
      head.rotation.y=flight?0:.13*Math.sin(time*1.55);
      for(let j=0;j<2;j++) {
        const s=j?1:-1, w=parts[2+j];
        w.visible=flap;
        if (flap) {
          w.scale.set(1,1,1);
          w.rotation.set(s*((beat*.91-.105)*(1-glide)-.14*glide),
            -s*(.09+.09*Math.cos(phase)*(1-glide)),.055*Math.cos(phase));
        } else {
          // The folded feathers already belong to the torso.
          w.scale.set(.1,.1,.1);
          w.rotation.set(0,0,0);
        }
        if(fowl) {
          const leg=parts[4+j];
          leg.visible=!swim&&!flight;
          leg.rotation.z=flight?-2.32:moving*s*beat*.61;
          leg.scale.y=flight?.75:1;
        }
      }
      shade.visible=!swim&&!flight&&altitude<.45&&level!==2;
      return;
    }

    const gallop=run>.55;
    const rate=hare?6.1:i===1?5.6:4.6;
    phase+=dt*moving*(rate+run*(hare?13:10));
    const beat=Math.sin(phase), swing=moving*(.20+run*(hare?.52:.62));
    const offset=hare?boundPhase:gallop?gallopPhase:walkPhase;
    for(let j=0;j<4;j++){
      const leg=parts[j+2], stride=phase+offset[j], front=j%2;
      leg.rotation.z=(j<2?-.05:.05)*(1-moving)+swing*Math.sin(stride)*(front?1:.84);
      // Shorten the returning leg, extend the planted one through the stride.
      leg.scale.y=1+Math.min(.1,leg.rotation.z**2*.44)-moving*(hare?.28:.155)*Math.max(0,Math.cos(stride));
    }
    body.position.y=hare?.35*Math.max(0,beat)*moving*(.34+.66*run):
      moving*(gallop?.068:.014)*Math.abs(beat);
    body.rotation.z=moving*(hare?.135:gallop?.076:.017)*Math.sin(phase+1.2);
    const graze=T.MathUtils.smoothstep(Math.sin(time*.85),.25,.8)*(1-moving);
    const dip=i===0?1.52:i===1?.59:.84;
    const nod=.039*Math.sin(time*2.1)+moving*.052*Math.cos(phase)-.09*run;
    head.rotation.z=T.MathUtils.damp(head.rotation.z,nod-graze*dip,4,dt);
    head.rotation.y=(1-moving)*(.14*Math.sin(time*1.28)+.065*Math.sin(time*2.47));
    shade.visible=level!==2;
  }
  return {root,body,animate,...sp,i,wait:0};
}

// Rotate around the torso instead of the feet. Ground tilt is sampled at the landing spot.
export function fall(a,surfaceAt) {
  const {body,root,i}=a, p=root.position, scale=root.scale.x;
  const h=body.children[0].position.y, winged=i===3||i>=4, bird=winged&&body.position.y*scale>.6;
  body.rotation.z=0;
  const start=body.position.y+h, side=Math.random()<.5?-1:1;
  const depth=[.23,.32,.22,.16,.12,.15][i], duration=bird?Math.sqrt(2*Math.max(.1,scale*(start-depth))/9.81):[.76,.61,.45,.4,.4,.5][i];
  const facing=root.rotation.y, yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),facing);
  const original=body.children.map(o=>o.rotation.clone());
  const tilted=new T.Quaternion(), up=new T.Vector3(0,1,0);
  const height=(x,z)=>surfaceAt(x,z).y;
  let elapsed=0, impact=false;
  return function advance(dt) {
    elapsed+=dt;
    const t=Math.min(1,elapsed/duration), roll=t*t*(3-2*t);
    if(bird&&!impact) {
      const travel=2.9*Math.min(dt,duration-(elapsed-dt));
      p.x+=Math.cos(facing)*travel;
      p.z-=Math.sin(facing)*travel;
      p.y=height(p.x,p.z);
    }
    if(t===1&&!impact) {
      impact=true;
      const normal=new T.Vector3(height(p.x-.5,p.z)-height(p.x+.5,p.z),1,
        height(p.x,p.z-.5)-height(p.x,p.z+.5)).normalize();
      tilted.setFromUnitVectors(up,normal).multiply(yaw);
    }
    const settle=Math.max(0,elapsed-duration);
    if(impact) root.quaternion.slerpQuaternions(yaw,tilted,Math.min(1,settle*6));
    const bounce=Math.sin(Math.min(1,settle/.24)*Math.PI);
    const angle=side*(roll*Math.PI*.5+.07*bounce);
    const center=start+(depth-start)*(bird?t*t:roll)+.04*bounce;
    body.rotation.x=angle;
    body.position.set(0,center-h*Math.cos(angle),-h*Math.sin(angle));
    body.children[1].rotation.z=T.MathUtils.lerp(original[1].z,-.37,roll);
    for(let j=2;j<body.children.length;j++) {
      const limb=body.children[j];
      if(winged&&j<4) {
        limb.rotation.y=0; limb.scale.set(1,1,1);
        limb.rotation.x=T.MathUtils.lerp(original[j].x,0,roll);
        limb.scale.z=1-.84*roll;
        limb.rotation.y=(j===2?1:-1)*roll*.9;
      } else {
        limb.rotation.z=T.MathUtils.lerp(original[j].z,(j%2?.48:-.72)+(j>3?.11:0),roll);
      }
    }
    return settle>=.25;
  };
}
