import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const species = [
  { name: 'Geyik', points: 100, speed: 7, size: 1, coat: 0xa7673c },
  { name: 'Yaban domuzu', points: 80, speed: 5, size: .85, coat: 0x514035 },
  { name: 'Tavşan', points: 50, speed: 4, size: .42, coat: 0x987754 },
  { name: 'Kuş', points: 60, speed: 6, size: .5, coat: 0x875637 }
];

// Build each rigid part once per species. Local +X is forward.
const fur = new T.MeshStandardMaterial({vertexColors:true, flatShading:true, roughness:1});
const templates = [];
function model(i) {
  const deer=i===0, boar=i===1, hare=i===2, bird=i===3;
  const root = new T.Group(), body = new T.Group();
  root.add(body);
  const coat=species[i].coat, dark=0x2c211d, cream=0xe6d7ae;
  function part(parent,x,y,z,draw) {
    const shapes=[];
    function oval(color,x,y,z,a,b,c,angle=0,tilt=0) {
      const g=new T.IcosahedronGeometry(1,1);
      g.scale(a,b,c).rotateZ(angle).rotateX(tilt).translate(x,y,z);
      const rgb=new T.Color(color), count=g.attributes.position.count;
      const colors=new T.BufferAttribute(new Float32Array(count*3),3);
      for(let j=0;j<count;j++) colors.setXYZ(j,rgb.r,rgb.g,rgb.b);
      g.setAttribute('color',colors);
      shapes.push(g);
    }
    draw(oval);
    const mesh=new T.Mesh(mergeGeometries(shapes),fur);
    parent.add(mesh); mesh.position.set(x,y,z);
    return mesh;
  }
  const h=deer?.96:boar?.68:hare?.39:0;
  part(body,0,h,0,o=>{
    o(coat,0,0,0,bird?.39:.64,bird?.19:.32,boar?.33:.235);
    o(boar?dark:cream,-.54,bird?.03:.09,0,.14,.135,.11);
    if(boar) o(0x382c25,.13,.23,0,.53,.16,.21,-.14);
    if(deer) o(coat,.49,.25,0,.19,.45,.18,-.45);
    if(bird) o(dark,-.46,0,0,.32,.045,.13);
  });
  part(body,bird?.3:hare?.47:deer?.72:.62,h+(deer?.64:boar?-.08:.21),0,o=>{
    o(bird?0x314639:coat,0,0,0,.22,.19,.17);
    if(!hare) o(bird?0xd8a541:coat,.18,-.055,0,.21,bird?.044:.105,.11,-.24);
    if(!bird) o(dark,hare?.2:.36,-.09,0,.05,.054,.082);
    for(const s of [-1,1]) {
      o(0x16110d,.09,.04,s*.145,.036,.04,.034);
      if(bird) continue;
      o(coat,-.1,hare?.38:.18,s*.13,.07,hare?.32:.14,.055,.32,s*.32);
      if(hare) o(0xcd947e,-.05,.39,s*.14,.04,.24,.046,.32,s*.32);
      if(boar) o(cream,.29,-.11,s*.11,.028,.08,.026,-.32);
      if(deer) {
        o(0xc6a377,-.03,.36,s*.18,.032,.29,.032,.45,s*.38);
        for(let j=0;j<3;j++) o(0xc6a377,.06-j*.09,.35+j*.14,s*(.16+j*.055),.022,.14,.023,-.42);
      }
    }
  });
  for(const s of [-1,1]) {
    if(bird) part(body,0,0,s*.1,o=>{
      o(coat,0,0,s*.29,.25,.07,.33);
      o(dark,-.09,0,s*.68,.17,.048,.32);
    });
    else for(const f of [-1,1]) part(body,f*.38,h,s*.145,o=>{
      const len=h-.04;
      o(coat,0,-len*.22,0,f<0?.16:.105,len*.41,.094);
      o(coat,0,-len*.7,0,.055,len*.31,.05);
      o(dark,.035,-len,0,hare?.16:.078,.05,.057);
    });
  }
  return root;
}

const shadeGeo=new T.CircleGeometry(1,16).rotateX(-Math.PI/2);
const shadeMat=new T.MeshBasicMaterial({color:0x231808,transparent:true,opacity:.23,depthWrite:false});
export function animal(i) {
  templates[i] ??= model(i);
  const root=templates[i].clone(), body=root.children[0], size=species[i].size*(.9+Math.random()*.22);
  root.scale.setScalar(size);
  const shade=new T.Mesh(shadeGeo,shadeMat);
  shade.scale.set(.65,.1,.32); root.add(shade);
  let phase=Math.random()*6;
  function animate(dt,speed,altitude) {
    phase+=dt*(i===3?13:speed?5+speed*2:1.7);
    const beat=Math.sin(phase);
    body.position.y=altitude/size+(i===2&&speed?.48*Math.max(0,beat):.025*Math.abs(beat));
    body.children[1].rotation.z=speed?0:.18*beat-.1;
    for(let j=2;j<body.children.length;j++) {
      const limb=body.children[j];
      if(i===3) limb.rotation.x=(j===2?1:-1)*beat*.82;
      else limb.rotation.z=speed?beat*.49*([2,5].includes(j)?1:-1):0;
    }
    shade.position.y=.045;
  }
  return {root,body,animate,...species[i],i,wait:0};
}

// Rotate around the torso instead of the feet. Ground tilt is sampled at the landing spot.
export function fall(a,surfaceAt) {
  const {body,root,i}=a, p=root.position, scale=root.scale.x;
  const h=body.children[0].position.y, bird=i===3;
  const start=body.position.y+h, side=Math.random()<.5?-1:1;
  const depth=[.23,.32,.22,.16][i], duration=bird?Math.sqrt(2*Math.max(.1,scale*(start-depth))/9.81):[.76,.61,.45][i];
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
      if(bird) {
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
