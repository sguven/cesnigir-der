import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  if(i>=4) {
    // duck (mallard drake) / greylag goose: torso, head+neck, two wings (children 2, 3), two legs (4, 5)
    const goose=i===5, h=goose?.2:.15, bill=goose?0xe58a3a:0xd9b234, legC=goose?0xe7a08c:0xe08a2c;
    part(body,0,h,0,o=>{
      o(coat,0,.1,0,goose?.38:.31,goose?.17:.14,goose?.2:.16);
      o(goose?0xe9e3d4:0x3a2f2a,-.3,.13,0,.11,.06,.09,.3);                 // tail
      o(goose?0xd6d0c2:0xd8d3c8,.02,.02,0,goose?.3:.25,.08,goose?.16:.13);  // pale belly
      if(!goose) o(0x5b3b2b,.2,.16,0,.13,.1,.13);                           // chestnut breast
    });
    part(body,goose?.27:.24,h+(goose?.2:.17),0,o=>{
      o(goose?coat:0xeeeeee,0,-.02,0,goose?.055:.06,goose?.17:.035,goose?.055:.06);   // neck (drake: white ring)
      o(goose?0x7a7065:0x1d5a3a,.03,goose?.17:.08,0,goose?.075:.085,.065,goose?.06:.07);    // head
      o(bill,goose?.12:.13,goose?.15:.065,0,goose?.07:.07,.022,.035);
      for(const s of [-1,1]) o(0x111111,goose?.06:.07,goose?.19:.1,s*(goose?.045:.05),.014,.014,.014);
    });
    for(const s of [-1,1]) part(body,0,h+.14,s*.08,o=>{
      o(coat,-.02,0,s*.22,.2,.025,.24);
      o(goose?0x5c554d:0x6a6460,-.1,0,s*.48,.13,.02,.2);
      if(!goose) o(0x2c4aa8,-.03,.005,s*.2,.06,.02,.05);   // blue speculum
    });
    for(const s of [-1,1]) part(body,.02,h,s*.06,o=>{
      o(legC,0,-h*.5,0,.022,h*.5,.022);
      o(legC,.045,-h+.01,0,.06,.012,.045);
    });
    return root;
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
  let phase=Math.random()*6, graze=0;
  const sp=species[i], legs=body.children.slice(2);
  // quadrupeds: walk/trot with the diagonal pairs, gallop (rotary, front pair then hind pair) when running; the stride
  // gets longer and quicker with speed, the body pitches and bobs with it. Hare: bounds. Bird: flaps.
  // Waterfowl: waddle on land, paddle on water, flap and tuck the feet in the air.
  function animate(dt,speed,altitude,state='') {
    const fowl=i>=4, run=speed/sp.speed;
    if(fowl) {
      const flying=state==='fly', swim=state==='swim', flap=flying||state==='flap';
      phase+=dt*(flap?14:speed?4+speed*4.5:1.5);
      const beat=Math.sin(phase);
      body.position.y=altitude/size+(swim?-.12+.01*beat:flying?.03*beat:.015*Math.abs(beat));
      body.rotation.x=!flap&&!swim&&speed?beat*.13:0;   // the waddle
      body.rotation.z=flying?.08:state==='flap'?.18:0;
      body.children[1].rotation.z=speed&&!flying?.12*Math.sin(phase*2):-.05+.04*Math.sin(phase*.3);
      for(const k of [0,1]) {
        const w=legs[k], s=k?1:-1;
        if(flap) { w.rotation.set(beat*.95*s,0,0); w.scale.set(1,1,1); }
        else { w.rotation.set(0,s*1.42,.05); w.scale.set(1,1,.62); }   // folded along the back
      }
      for(const k of [2,3]) {
        const l=legs[k];
        l.visible=!swim;
        l.rotation.z=flying?-1.25:speed?(k===2?1:-1)*beat*.6:0;
      }
      shade.visible=!swim; shade.position.y=.045;
      return;
    }
    const bird=i===3, hare=i===2;
    phase+=dt*(bird?13:speed?2.4+speed*1.25:1.7);
    const beat=Math.sin(phase);
    if(bird) {
      body.position.y=altitude/size+.03*beat;
      legs.forEach((l,j)=>l.rotation.x=(j===0?1:-1)*beat*.82);
      shade.position.y=.045; return;
    }
    const gallop=run>.55, amp=speed?Math.min(.78,.22+run*.6):0;
    // legs: 0 hind-left, 1 fore-left, 2 hind-right, 3 fore-right
    const off=hare?[0,.9,0,.9]:gallop?[3.6,0,3.9,.35]:[0,Math.PI,Math.PI,0];
    legs.forEach((l,j)=>{ l.rotation.z=amp*Math.sin(phase+off[j])*(j%2?1:.85); });
    if(hare) body.position.y=speed?.48*Math.max(0,beat)*Math.min(1,run*1.4):0;
    else body.position.y=speed?(gallop?.07:.025)*Math.abs(Math.sin(phase+(gallop?.4:0))):0;
    body.rotation.z=speed?(gallop?.09:.025)*Math.sin(phase+1.2):0;
    // grazing: head down now and then while standing (not the boar's snout, it roots)
    graze+=dt*(speed?-3:.35); graze=Math.max(0,Math.min(1,graze));
    const down=!speed&&Math.sin(phase*.23)>.2?1:0;
    body.children[1].rotation.z=T.MathUtils.damp(body.children[1].rotation.z,speed?-.05*run:(down?-.55:.05)+.05*beat,4,dt);
    shade.position.y=.045;
  }
  return {root,body,animate,...species[i],i,wait:0};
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
