import * as T from 'three';
import { createHuntView } from './huntView.js?v=157';
import { animal, fall } from './wildlife.js';

// v1.57 (owner, 14 Dec 2026): hunting is its own "Avlan" mode. No gun shop, no driving to the grounds: the player
// starts with the rifle in hand and picks a hunting ground on the map; the view stays first person the whole time.
export const GROUNDS = [
  {id:'kopru', name:'Çeşnigir Köprüsü', x:-382, z:-276},
  {id:'lokanta', name:'Aşağı lokanta', x:-13, z:308},
  {id:'kuzey', name:'Kuzey sırtları', x:602, z:-272},
  {id:'guney', name:'Güney çayırı', x:477, z:559},
  {id:'kanyon', name:'Kanyon üstü', x:-277, z:-602}
];
const ZONE_R = 110;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const random=(a,b)=>a+Math.random()*(b-a);

export function createHunt({scene,camera,P,active,surfaceAt,pushOut,solids,toast,dom,isTouch,baseFov,mapImage,teleport}) {
  const group=new T.Group(), herd=[], ray=new T.Raycaster(), center=new T.Vector2();
  scene.add(group);
  let zone=null, nextShot=0, clock=0, wasOn=false, lastUI='', chosen=null;
  const saveKey='koprukoy.av.1';
  let score=0;
  try {
    const data=JSON.parse(localStorage.getItem(saveKey));
    if(Number.isSafeInteger(data?.score)) score=data.score;
    chosen=GROUNDS.find(g=>g.id===data?.yer)||null;
  } catch {}
  function save() {
    try { localStorage.setItem(saveKey,JSON.stringify({score,yer:chosen?.id})); } catch {}
  }
  const stop=e=>e.stopPropagation();
  const panel=document.createElement('div');
  panel.id='hunt';
  panel.hidden=true;
  panel.innerHTML='<span id="huntStatus"></span><button id="huntPlace" type="button">🗺️ Av yeri</button>';
  const fire=document.createElement('button');
  fire.id='huntFire'; fire.type='button'; fire.textContent='ATEŞ'; fire.hidden=true;
  document.body.append(panel,fire);
  const [status,place]=panel.children;
  for(const el of [panel,fire]) for(const ev of ['pointerdown','mousedown','touchstart']) el.addEventListener(ev,stop);
  // the place picker: the whole map, a pin for every ground (tap a pin or a name)
  const menu=document.createElement('dialog');
  menu.id='huntMenu';
  menu.innerHTML='<form method="dialog"><button aria-label="Kapat">×</button></form><h2>Av yeri seç</h2>'+
    '<div class="hmMap"><canvas width="400" height="400"></canvas></div><div class="hmList"></div>';
  document.body.append(menu);
  for(const ev of ['pointerdown','mousedown','touchstart']) menu.addEventListener(ev,stop);
  const mapBox=menu.querySelector('.hmMap'), mapCv=menu.querySelector('canvas'), list=menu.querySelector('.hmList');
  // the frame of the picker's map: every ground in view, with a margin
  const bx0=Math.min(...GROUNDS.map(g=>g.x))-140, bx1=Math.max(...GROUNDS.map(g=>g.x))+140;
  const bz0=Math.min(...GROUNDS.map(g=>g.z))-140, bz1=Math.max(...GROUNDS.map(g=>g.z))+140;
  const span=Math.max(bx1-bx0,bz1-bz0), cx=(bx0+bx1)/2, cz=(bz0+bz1)/2;
  const toMap=(x,z)=>[(x-cx)/span+.5,(z-cz)/span+.5];
  GROUNDS.forEach((g,i)=>{
    const [u,v]=toMap(g.x,g.z);
    const pin=document.createElement('button');
    pin.type='button'; pin.className='hmPin'; pin.textContent=i+1; pin.title=g.name;
    pin.style.left=(u*100).toFixed(2)+'%'; pin.style.top=(v*100).toFixed(2)+'%';
    pin.onclick=()=>go(g);
    mapBox.append(pin);
    const b=document.createElement('button');
    b.type='button'; b.innerHTML='<b>'+(i+1)+'</b> '+g.name;
    b.onclick=()=>go(g);
    list.append(b);
  });
  function paintMap() {
    const c=mapCv.getContext('2d'), n=mapCv.width, img=mapImage();
    c.fillStyle='#d6c8aa'; c.fillRect(0,0,n,n);
    if(img) {
      const s=img.ppm;   // image px per metre
      c.drawImage(img.canvas,(cx-span/2-img.x0)*s,(cz-span/2-img.z0)*s,span*s,span*s,0,0,n,n);
    }
    const [u,v]=toMap(P.x,P.z);
    if(wasOn && u>0 && u<1 && v>0 && v<1) {
      c.fillStyle='#a2482f'; c.strokeStyle='#fff'; c.lineWidth=3;
      c.beginPath(); c.arc(u*n,v*n,8,0,Math.PI*2); c.fill(); c.stroke();
    }
  }
  function openMenu() {
    if(document.pointerLockElement) document.exitPointerLock();
    view.reset();
    paintMap();
    for(const [i,b] of [...list.children].entries()) b.classList.toggle('on',GROUNDS[i]===chosen);
    if(!menu.open) menu.showModal();
  }
  // closing the picker without a choice on the first visit still puts the player on a ground
  menu.addEventListener('close',()=>{ if(!chosen && active()) go(GROUNDS[0]); });
  // a walkable, dry, open spot near the ground's centre (searched outwards)
  function standAt(g) {
    for(let r=0;r<90;r+=6) for(let k=0;k<(r?12:1);k++) {
      const a=k/12*Math.PI*2, x=g.x+Math.cos(a)*r, z=g.z+Math.sin(a)*r;
      if(openGround(x,z)) return {x,z};
    }
    return {x:g.x,z:g.z};
  }
  // face the widest open ground (where the herd grazes), not a wall
  function openView(s) {
    let best=0, bestN=-1;
    for(let k=0;k<16;k++) {
      const a=k/16*Math.PI*2; let n=0;
      for(let r=4;r<=56;r+=4) { if(!openGround(s.x+Math.cos(a)*r,s.z+Math.sin(a)*r)) break; n++; }
      if(n>bestN) {bestN=n; best=a;}
    }
    return Math.atan2(-Math.cos(best),-Math.sin(best));
  }
  function go(g) {
    chosen=g; save();
    if(menu.open) menu.close();
    const s=standAt(g);
    teleport(s.x,s.z,openView(s));
    zone=null;   // re-entered next frame: the herd is spread round the new ground
    toast(g.name);
  }
  const view=createHuntView({camera,P,dom,isTouch,baseFov,available:()=>active() && !menu.open});
  const down=[];
  place.onclick=openMenu;
  fire.addEventListener('pointerdown',e=>{e.preventDefault();shoot();});
  addEventListener('keydown',e=>{
    if(e.repeat || menu.open || !active() || e.target.matches?.('input,textarea,select')) return;
    if(e.code==='KeyH') openMenu();
    if(e.code==='KeyF') shoot();
  });
  dom.addEventListener('pointerdown',e=>{
    if(e.button===0 && document.pointerLockElement===dom) shoot();
  });
  function openGround(x,z) {
    const g=surfaceAt(x,z);
    if(g.water || g.road || pushOut({x,z},.7) || solids()?.topIn(x,z,.24)>g.y+.3) return null;
    return g;
  }
  function spawn(a,initial) {
    for(let k=0;k<32;k++) {
      const angle=random(0,Math.PI*2), radius=random(initial?12:32,58);
      const x=zone.x+Math.cos(angle)*radius,z=zone.z+Math.sin(angle)*radius;
      const g=openGround(x,z);
      if(!g || Math.hypot(x-P.x,z-P.z)<10) continue;
      a.root.position.set(x,g.y,z);
      a.root.visible=true;
      a.dir=angle; a.turn=0; a.fear=0; a.wait=0;
      return;
    }
    a.root.visible=false; a.wait=1;
  }
  function move(a,dt) {
    if(!a.root.visible) { if((a.wait-=dt)<=0) spawn(a,false); return; }
    const p=a.root.position,bird=a.i===3;
    a.fear-=dt;
    if(dist(p,P)<8) a.fear=2.3;
    if((a.turn-=dt)<=0) {
      a.turn=random(1.2,4.6); a.dir+=random(-1.4,1.4);
      a.pace=Math.random()<.35?0:random(.45,1.15);
    }
    let speed=bird?3.8:a.pace;
    if(a.fear>0) {
      a.dir=Math.atan2(p.z-P.z,p.x-P.x);
      speed=a.speed;
    }
    if(dist(p,zone)>68) a.dir=Math.atan2(zone.z-p.z,zone.x-p.x);
    const x=p.x+Math.cos(a.dir)*speed*dt,z=p.z+Math.sin(a.dir)*speed*dt;
    const g=bird?surfaceAt(x,z):openGround(x,z);
    if(g && (bird || Math.abs(g.y-p.y)<.55)) p.set(x,g.y,z);
    else {a.dir+=2.1; speed=0;}
    const delta=-a.dir-a.root.rotation.y;
    a.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*7));
    a.animate(dt,speed,bird?5+1.35*Math.sin(clock+a.dir):0);
  }
  let audio;
  function shotSound() {
    try {
      audio ??= new AudioContext();
      if(audio.state==='suspended') audio.resume();
      const length=Math.floor(audio.sampleRate*.32);
      const sound=audio.createBuffer(1,length,audio.sampleRate);
      const data=sound.getChannelData(0);
      let rumble=0;
      for(let i=0;i<length;i++) {
        const n=random(-1,1);
        rumble=.91*rumble+.09*n;
        data[i]=(.4*n*Math.exp(-50*i/length)+rumble)*Math.exp(-5*i/length);
      }
      const source=audio.createBufferSource();
      source.buffer=sound; source.connect(audio.destination); source.start();
    } catch {}
  }
  function shoot() {
    if(!active()||menu.open||view.observing||clock<nextShot) return;
    if(!zone) return toast('Av yeri seçin: 🗺️ Av yeri');
    view.kick();
    nextShot=clock+.35; shotSound();
    camera.updateMatrixWorld();
    ray.setFromCamera(center,camera);
    let target=null, distance=200;
    for(const a of herd) {
      if(!a.root.visible) continue;
      if(dist(P,a.root.position)<35) a.fear=3;
      const hit=ray.intersectObject(a.body,true)[0];
      if(hit && hit.distance<distance) {target=a;distance=hit.distance;}
    }
    const cross=document.getElementById('cross');
    cross.animate([{opacity:.2},{opacity:1}],{duration:260});
    if(!target) return;
    const from=camera.position,to=ray.ray.at(distance,new T.Vector3());
    if(solids()?.segmentHit(from.x,from.y,from.z,to.x,to.y,to.z)>=0) return;
    const q=new T.Vector3();
    for(let t=.4;t<distance-.15;t+=.4) {
      ray.ray.at(t,q);
      if(surfaceAt(q.x,q.z).y>q.y || pushOut({x:q.x,z:q.z},.02)) return;
    }
    // Keep this individual on the ground for the entire session, even after a return trip.
    down.push({root:target.root,zone,advance:fall(target,surfaceAt)});
    const replacement=animal(target.i);
    replacement.wait=random(24,42);
    replacement.root.visible=false;
    group.add(replacement.root);
    herd[herd.indexOf(target)]=replacement;
    score+=target.points; save();
    toast(target.name+'  +'+target.points+' puan');
  }
  function draw(ctx,project) {
    if(!zone) return;
    ctx.lineWidth=3; ctx.strokeStyle='#241e16'; ctx.fillStyle='#fff3cb';
    for(const a of herd) if(a.root.visible) {
      const [x,y]=project(a.root.position.x,a.root.position.z);
      ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);ctx.stroke();ctx.fill();
    }
  }
  function update(dt) {
    const on=active();
    if(on!==wasOn) {
      wasOn=on; panel.hidden=!on; lastUI=''; document.body.classList.toggle('avlan',on);
      if(!on) { if(menu.open) menu.close(); view.reset(); fire.hidden=true; zone=null; }
      else if(chosen) go(chosen);
      else setTimeout(()=>{ if(active() && !chosen) openMenu(); },0);
    }
    view.update(dt,on);
    group.visible=on && !!zone;
    if(!on) return;
    clock+=dt;
    const here=GROUNDS.find(s=>dist(s,P)<ZONE_R)||null;
    if(here!==zone) {
      zone=here;
      for(const d of down) d.root.visible=d.zone===zone;
      if(zone && !herd.length) for(let i=0;i<16;i++) {
        const a=animal(i%4); herd.push(a); group.add(a.root);
      }
      if(zone) for(const a of herd) spawn(a,true);
      group.visible=!!zone;
    }
    for(const d of down) if(d.advance && d.advance(dt)) d.advance=null;
    if(zone) for(const a of herd) move(a,dt);
    const text=zone?zone.name+' · '+score+' puan':'Av alanı dışı · '+score+' puan';
    const ui=text+view.observing;
    if(ui!==lastUI) {
      status.textContent=text;
      fire.hidden=!isTouch||view.observing;
      lastUI=ui;
    }
  }
  return {update,draw,group,render:view.render,resetView:view.reset,openMenu};
}
