import * as T from 'three';
import { createHuntView } from './huntView.js?v=157';
import { animal, fall, isFowl } from './wildlife.js?v=158';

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
// the herd of every ground: deer, boar, hare, birds, ducks, geese
// v1.58 (owner): five guns from a worn shotgun to the AWM, bought with the money the game brings in. range: metres
// a shot counts; spread: radians off the crosshair (scoped: spreadZ); zoom: the scope's steps; dmg 2 drops a boar at once
export const GUNS = [
  {id:'cifte', name:'Eski çifte', model:'m3', price:0, range:45, cd:1.1, spread:.03, spreadZ:.02, zoom:[1.5], dmg:1, info:'45 m · dürbünsüz'},
  {id:'av', name:'Av tüfeği', model:'ak47', price:400, range:100, cd:.6, spread:.014, spreadZ:.006, zoom:[2,4], dmg:1, info:'100 m · 4× dürbün'},
  {id:'karabina', name:'Dürbünlü karabina', model:'m4a1', price:1200, range:180, cd:.45, spread:.008, spreadZ:.002, zoom:[3,6], dmg:1, info:'180 m · 6× dürbün'},
  {id:'awp', name:'AWP', model:'awp', price:2800, range:400, cd:1.2, spread:.02, spreadZ:.0004, zoom:[4,8,12], dmg:2, info:'400 m · 12× dürbün'},
  {id:'awm', name:'AWM', model:'awp', tint:0x2b2d2a, price:6000, range:650, cd:1.3, spread:.015, spreadZ:0, zoom:[4,8,16], dmg:2, info:'650 m · 16× dürbün'}
];
const HERD = [0,0,0,1,1,1,2,2,2,3,3,4,4,4,4,5,5,5];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const random=(a,b)=>a+Math.random()*(b-a);

export function createHunt({scene,camera,P,active,surfaceAt,pushOut,solids,toast,dom,isTouch,baseFov,mapImage,teleport}) {
  const group=new T.Group(), herd=[], ray=new T.Raycaster(), center=new T.Vector2();
  scene.add(group);
  let zone=null, nextShot=0, clock=0, wasOn=false, lastUI='', chosen=null;
  const saveKey='koprukoy.av.1';
  let money=0, owned=['cifte'], gun=GUNS[0], hp=100, hurtT=0, lastHurt=-99, dead=0;
  try {
    const data=JSON.parse(localStorage.getItem(saveKey));
    if(Number.isSafeInteger(data?.para) && data.para>=0) money=data.para;
    if(Array.isArray(data?.silahlar)) owned=['cifte',...data.silahlar.filter(id=>id!=='cifte'&&GUNS.some(g=>g.id===id))];
    gun=GUNS.find(g=>g.id===data?.silah&&owned.includes(g.id))||GUNS[0];
    chosen=GROUNDS.find(g=>g.id===data?.yer)||null;
  } catch {}
  function save() {
    try { localStorage.setItem(saveKey,JSON.stringify({para:money,silahlar:owned,silah:gun.id,yer:chosen?.id})); } catch {}
  }
  const stop=e=>e.stopPropagation();
  const panel=document.createElement('div');
  panel.id='hunt';
  panel.hidden=true;
  panel.innerHTML='<span id="huntStatus"></span><div id="huntHp" hidden title="Can"><i></i></div><button id="huntPlace" type="button">🗺️ Av yeri</button><button id="huntGuns" type="button">🔫 Silahlar</button>';
  const hurtOv=document.createElement('div'); hurtOv.id='huntHurt';
  const deadOv=document.createElement('div'); deadOv.id='huntDead'; deadOv.hidden=true;
  deadOv.innerHTML='<b>Yaban domuzu sizi yere serdi</b><span>Av yerinde yeniden başlıyorsunuz…</span>';
  document.body.append(hurtOv,deadOv);
  const fire=document.createElement('button');
  fire.id='huntFire'; fire.type='button'; fire.textContent='ATEŞ'; fire.hidden=true;
  document.body.append(panel,fire);
  const [status,hpBox,place,gunsBtn]=panel.children, hpBar=hpBox.firstChild;
  // the gun shop: buy with the hunt's money, pick any gun you own
  const shop=document.createElement('dialog');
  shop.id='huntShop';
  document.body.append(shop);
  for(const ev of ['pointerdown','mousedown','touchstart']) shop.addEventListener(ev,stop);
  function openShop() {
    if(document.pointerLockElement) document.exitPointerLock();
    view.reset();
    shop.innerHTML='<form method="dialog"><button aria-label="Kapat">×</button></form><h2>Silahlar</h2><p class="hsMoney">💰 '+money+' ₺</p>';
    const list=document.createElement('div'); list.className='hsList';
    GUNS.forEach((g,k)=>{
      const has=owned.includes(g.id), row=document.createElement('div');
      row.className='hsRow'+(g===gun?' on':'');
      row.innerHTML='<div><b>'+(k+1)+'. '+g.name+'</b><small>'+g.info+(g.dmg>1?' · domuzu tek atışta':'')+'</small></div>';
      const b=document.createElement('button'); b.type='button';
      if(g===gun) { b.textContent='Elinde'; b.disabled=true; }
      else if(has) { b.textContent='Al eline'; b.onclick=()=>{ equip(g); openShop(); }; }
      else if(money>=g.price) { b.textContent='Satın al · '+g.price+' ₺'; b.onclick=()=>{ money-=g.price; owned.push(g.id); equip(g); toast(g.name+' alındı'); openShop(); }; }
      else { b.textContent=g.price+' ₺'; b.disabled=true; b.title=(g.price-money)+' ₺ daha gerek'; }
      row.append(b); list.append(row);
    });
    shop.append(list);
    if(!shop.open) shop.showModal();
  }
  function equip(g) { gun=g; save(); view.setGun(g.model,g.tint||0,g.zoom); lastUI=''; }
  gunsBtn.onclick=openShop;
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
  const view=createHuntView({camera,P,dom,isTouch,baseFov,available:()=>active() && !menu.open && !shop.open});
  view.setGun(gun.model,gun.tint||0,gun.zoom);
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
  // waterfowl may also sit on the water (they swim)
  function fowlGround(x,z) {
    const g=surfaceAt(x,z);
    if(g.road || pushOut({x,z},.5) || solids()?.topIn(x,z,.24)>g.y+.3) return null;
    return g;
  }
  const nearWater=(x,z)=>[[6,0],[-6,0],[0,6],[0,-6]].some(([dx,dz])=>surfaceAt(x+dx,z+dz).water);
  function reset(a) {
    a.dir=random(0,Math.PI*2); a.turn=0; a.fear=0; a.wait=0; a.v=0; a.mood='calm'; a.moodT=0;
    a.air=0; a.state=''; a.hp=a.i===1?2:1; a.angry=a.i===1&&Math.random()<.45; a.hitCd=0;
  }
  function spawn(a,initial) {
    const fowl=isFowl(a.i);
    for(let k=0;k<40;k++) {
      const angle=random(0,Math.PI*2), radius=random(initial?12:32,fowl?75:58);
      const x=zone.x+Math.cos(angle)*radius,z=zone.z+Math.sin(angle)*radius;
      const g=fowl?fowlGround(x,z):openGround(x,z);
      if(!g || Math.hypot(x-P.x,z-P.z)<12) continue;
      if(fowl && k<28 && !g.water && !nearWater(x,z)) continue;   // ducks and geese keep to the water's edge when they can
      a.root.position.set(x,g.y,z);
      a.root.visible=true;
      reset(a); a.dir=angle;
      return;
    }
    a.root.visible=false; a.wait=1;
  }
  const turnTo=(a,want,rate,dt)=>{ const d=Math.atan2(Math.sin(want-a.dir),Math.cos(want-a.dir)); a.dir+=Math.max(-rate*dt,Math.min(rate*dt,d)); };
  function hurt(a,dmg) {
    if(hp<=0) return;
    hp=Math.max(0,hp-dmg); hurtT=.6; lastHurt=clock;
    // knocked aside, away from the tusks
    const kx=Math.cos(a.dir), kz=Math.sin(a.dir), q={x:P.x+kx*1.6,z:P.z+kz*1.6};
    if(!pushOut(q,.4) && !surfaceAt(q.x,q.z).water) { P.x=q.x; P.z=q.z; }
    try { navigator.vibrate?.(hp>0?160:[200,80,300]); } catch {}
    grunt(1);
    if(hp<=0) {
      dead=2.4; deadOv.hidden=false; view.reset();
    } else toast('Yaban domuzu saldırdı!');
  }
  function move(a,dt) {
    if(!a.root.visible) { if((a.wait-=dt)<=0) spawn(a,false); return; }
    const p=a.root.position, bird=a.i===3, fowl=isFowl(a.i), boar=a.i===1, d=dist(p,P);
    a.fear-=dt; a.moodT-=dt; a.hitCd-=dt;
    let want=0, target=a.dir;
    if(boar && hp>0 && a.mood==='calm' && (a.wounded || (a.angry && d<24) || (d<9 && Math.random()<.5*dt*4))) { a.mood='charge'; a.moodT=9; grunt(.6); }
    if(boar && a.mood==='charge') {
      target=Math.atan2(P.z-p.z,P.x-p.x); want=8.2;
      turnTo(a,target,a.v>5?2.2:6,dt);
      if(d<1.25+.4*a.root.scale.x && a.hitCd<=0) { hurt(a,a.wounded?34:26); a.hitCd=1.2; a.mood='retreat'; a.moodT=random(2,3.5); }
      if(d>48 || a.moodT<0 || hp<=0) { a.mood='calm'; a.angry=Math.random()<.3; }
    } else if(boar && a.mood==='retreat') {
      turnTo(a,Math.atan2(p.z-P.z,p.x-P.x)+.5,5,dt); want=6.5;
      if(a.moodT<0) a.mood=a.wounded||a.angry?'charge':'calm', a.moodT=8;
    } else if(fowl && a.state) {   // 'flap' run-up, then 'fly'
      a.stateT-=dt;
      if(a.state==='flap') { want=a.speed*1.3; a.air=Math.min(1.5,a.air+dt*1.2); if(a.stateT<0) { a.state='fly'; a.stateT=random(7,13); } }
      else {
        want=a.fly; const land=a.stateT<0;
        if(dist(p,zone)>90) turnTo(a,Math.atan2(zone.z-p.z,zone.x-p.x),1.2,dt); else turnTo(a,a.dir+.35,.6,dt);
        const top=a.i===5?16:11, g=surfaceAt(p.x,p.z);
        a.air+=dt*(land?-2.2:Math.max(-1,Math.min(3,top-a.air)));
        if(land && a.air<=.05) { const ok=fowlGround(p.x,p.z); if(ok) { a.air=0; a.state=''; a.v=1; } else a.stateT=1; }
        a.air=Math.max(land?0:.5,a.air);
        void g;
      }
    } else {
      if(d<(fowl?16:boar?10:12) || a.fear>0) a.fear=Math.max(a.fear,2.3);
      if((a.turn-=dt)<=0) {
        a.turn=random(1.2,4.6); a.dir+=random(-1.4,1.4);
        a.pace=Math.random()<.4?0:random(.35,1.1)*(fowl?.45:1);
      }
      want=bird?3.8:a.pace;
      if(a.fear>0) {
        turnTo(a,Math.atan2(p.z-P.z,p.x-P.x),7,dt);
        want=a.speed;
        if(fowl) { a.state='flap'; a.stateT=random(.5,1.1); }
      }
      if(dist(p,zone)>(fowl?85:68)) a.dir=Math.atan2(zone.z-p.z,zone.x-p.x);
    }
    // speed changes take time: a start, a run-up, a stop
    a.v=T.MathUtils.damp(a.v||0,want,want>a.v?(boar&&a.mood==='charge'?2.2:3):5,dt);
    const x=p.x+Math.cos(a.dir)*a.v*dt,z=p.z+Math.sin(a.dir)*a.v*dt;
    const flying=fowl&&a.state==='fly', g=bird||flying?surfaceAt(x,z):fowl?fowlGround(x,z):openGround(x,z);
    if(g && (bird || flying || Math.abs(g.y-p.y)<.6)) p.set(x,g.y,z);
    else { a.dir+=boar&&a.mood==='charge'?random(-.8,.8):2.1; a.v*=.3; }
    const swim=fowl&&!a.state&&g?.water;
    const delta=-a.dir-a.root.rotation.y;
    a.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*7));
    a.animate(dt,a.v,bird?5+1.35*Math.sin(clock+a.dir):fowl?a.air:0,fowl?(a.state||(swim?'swim':'')):'');
  }
  function grunt(loud) {
    try {
      audio ??= new AudioContext();
      if(audio.state==='suspended') audio.resume();
      const len=Math.floor(audio.sampleRate*.45), buf=audio.createBuffer(1,len,audio.sampleRate), d=buf.getChannelData(0);
      let lp=0;
      for(let i=0;i<len;i++) { const t=i/audio.sampleRate; lp=.85*lp+.15*random(-1,1); d[i]=lp*(.6+.4*Math.sin(t*2*Math.PI*34))*Math.sin(Math.PI*i/len)*2.2*loud; }
      const src=audio.createBufferSource(); src.buffer=buf; src.connect(audio.destination); src.start();
    } catch {}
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
    if(!active()||menu.open||shop.open||view.observing||clock<nextShot||dead>0) return;
    if(!zone) return toast('Av yeri seçin: 🗺️ Av yeri');
    view.kick();
    nextShot=clock+gun.cd; shotSound();
    camera.updateMatrixWorld();
    const sp=view.scoped?gun.spreadZ:gun.spread, ang=random(0,Math.PI*2), r=sp*Math.sqrt(Math.random());
    const k=1/Math.tan(T.MathUtils.degToRad(camera.fov/2));   // spread in radians → screen units
    center.set(Math.cos(ang)*r*k/camera.aspect,Math.sin(ang)*r*k);
    ray.setFromCamera(center,camera); center.set(0,0);
    let target=null, distance=gun.range;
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
    for(let t=.4;t<distance-.15;t+=t<40?.4:1) {
      ray.ray.at(t,q);
      if(surfaceAt(q.x,q.z).y>q.y || pushOut({x:q.x,z:q.z},.02)) return;
    }
    target.hp-=gun.dmg;
    if(target.i===1 && target.hp>0) {   // a wounded boar turns on the hunter
      target.wounded=true; target.mood='charge'; target.moodT=12; grunt(1);
      return toast('Yaban domuzu yaralandı, dikkat!');
    }
    // Keep this individual on the ground for the entire session, even after a return trip.
    down.push({root:target.root,zone,advance:fall(target,surfaceAt)});
    const replacement=animal(target.i); reset(replacement);
    replacement.wait=random(24,42);
    replacement.root.visible=false;
    group.add(replacement.root);
    herd[herd.indexOf(target)]=replacement;
    // money: the animal's worth, more for a long shot
    const bonus=distance>250?2:distance>100?1.5:1, won=Math.round(target.points*bonus);
    money+=won; save(); lastUI='';
    toast(target.name+'  +'+won+' ₺'+(bonus>1?'  ('+Math.round(distance)+' m!)':''));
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
      if(!on) { if(menu.open) menu.close(); if(shop.open) shop.close(); view.reset(); fire.hidden=true; zone=null; hurtOv.style.opacity=0; deadOv.hidden=true; dead=0; hp=100; }
      else if(chosen) go(chosen);
      else setTimeout(()=>{ if(active() && !chosen) openMenu(); },0);
    }
    view.update(dt,on);
    group.visible=on && !!zone;
    if(!on) return;
    clock+=dt;
    // a ground stays live while you stay in rifle range of it, so a long gun can be used from far off
    const here=GROUNDS.find(s=>dist(s,P)<ZONE_R)||(zone&&dist(zone,P)<700?zone:null);
    if(here!==zone) {
      zone=here;
      for(const d of down) d.root.visible=d.zone===zone;
      if(zone && !herd.length) for(const i of HERD) {
        const a=animal(i); reset(a); herd.push(a); group.add(a.root);
      }
      if(zone) for(const a of herd) spawn(a,true);
      group.visible=!!zone;
    }
    for(const d of down) if(d.advance && d.advance(dt)) d.advance=null;
    if(dead>0) {
      dead-=dt;
      if(dead<=0) { deadOv.hidden=true; hp=100; zone=null; if(chosen) go(chosen); }
      return;
    }
    if(clock-lastHurt>5 && hp<100) hp=Math.min(100,hp+6*dt);   // heals slowly once out of danger
    hurtT=Math.max(0,hurtT-dt); hurtOv.style.opacity=(hurtT/.6*.75).toFixed(2);
    hpBar.style.width=hp.toFixed(1)+'%'; hpBox.hidden=hp>=100&&clock-lastHurt>8; hpBar.classList.toggle('low',hp<35);
    if(zone) for(const a of herd) move(a,dt);
    const text=(zone?zone.name:'Av alanı dışı')+' · 💰 '+money+' ₺ · '+gun.name;
    const ui=text+view.observing;
    if(ui!==lastUI) {
      status.textContent=text;
      fire.hidden=!isTouch||view.observing;
      lastUI=ui;
    }
  }
  return {update,draw,group,render:view.render,resetView:view.reset,openMenu,herd,get hp(){return hp;}};
}
