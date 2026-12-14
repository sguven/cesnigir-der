import * as T from 'three';
import { createHuntView } from './huntView.js';
import { animal, fall } from './wildlife.js';

const shop = {x:255.5,z:117.2};
const stops = [
  {name:'Kuzey sırtı',x:602,z:-272},
  {name:'Güney çayırı',x:477,z:559},
  {name:'Batı yamacı',x:-382,z:-276}
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const random=(a,b)=>a+Math.random()*(b-a);

export function createHunt({scene,camera,car,CS,P,mode,setMode,surfaceAt,pushOut,solids,park,toast,dom,isTouch,baseFov,third,firstPerson}) {
  const group=new T.Group(), herd=[], ray=new T.Raycaster(), center=new T.Vector2();
  scene.add(group);
  let zone=null, nextShot=0, clock=0, lastMode='', lastUI='';
  const saveKey='koprukoy.av.1';
  let owned=false, score=0;
  try {
    const data=JSON.parse(localStorage.getItem(saveKey));
    owned=data?.owned===true;
    if(Number.isSafeInteger(data?.score)) score=data.score;
  } catch {}
  function save() {
    try { localStorage.setItem(saveKey,JSON.stringify({owned,score})); } catch {}
  }
  const panel=document.createElement('div');
  panel.id='hunt';
  panel.hidden=true;
  panel.innerHTML='<span></span><button id="interact"></button><button id="routes" hidden>Av rotaları</button><button id="huntFire">Atış</button>';
  document.body.append(panel);
  const [status,act,routes,fire]=panel.children;
  const menu=document.createElement('dialog');
  menu.id='huntMenu';
  document.body.append(menu);
  const view=createHuntView({camera,P,dom,isTouch,baseFov,firstPerson,
    available:()=>owned && mode()==='walk' && !menu.open});
  const down=[];
  const key=k=>isTouch?'':k+' · ';
  routes.textContent=key('H')+'Av rotaları';
  function show(title,description,options) {
    if(document.pointerLockElement) document.exitPointerLock();
    menu.innerHTML='<form method="dialog"><button aria-label="Kapat">×</button></form><h2>'+title+'</h2><p>'+description+'</p>';
    for(const [label,fn] of options) {
      const b=document.createElement('button');
      b.textContent=label;
      b.onclick=()=>{ menu.close(); fn(); };
      menu.append(b);
    }
    menu.showModal();
  }
  const stopped=()=>Math.abs(CS.v)<1 && CS.dead<=0;
  const atShop=()=>dist(P,shop)<5.8;
  // Driving from the Toros card or the mode tabs is independent of a saved hunt.
  const drivingOnly = new URLSearchParams(location.search).get('mod') === 'toros';
  let huntTrip = false;
  const canRoute = () => huntTrip && mode() === 'car';
  function interact() {
    if(mode()==='car') {
      if(!stopped()) return toast('Önce Toros’u durdur.');
      CS.v=0;
      setMode('walk');
    } else if(mode()==='walk') {
      if(!owned && atShop()) {
        show('Köprüköy Silahçı','Cüzdanın 150 altın. Av tüfeğiyle dört türü de avlayabilirsin. Her isabet puan kazandırır.',[
          ['Av tüfeği al · 100 altın',()=>{
            owned=true; save(); firstPerson();
            toast('Av tüfeği ve gözlem dürbünü hazır · 50 altın kaldı');
          }]
        ]);
      } else if(dist(P,CS)<5 && CS.dead<=0) {
        huntTrip = owned && !drivingOnly;
        setMode('car');
      }
      else if(!owned) toast('Pusuladaki sarı işaret silahçı.');
      else toast('Pusuladaki mavi işaret Toros.');
    }
  }
  function travel() {
    if(!canRoute()) return;
    if(!stopped()) return toast('Rota seçmek için dur.');
    show('Toros ile yolculuk','Hızlı yolculuk için bir durak seç. İstersen menüyü kapatıp kendin de sürebilirsin.',
      [...stops,{name:'Çarşı · Silahçı'}].map(s=>[s.name,()=>{park(s);toast(s.name);}]));
  }
  act.onclick=interact;
  routes.onclick=travel;
  fire.onpointerdown=e=>{e.preventDefault();shoot();};
  addEventListener('keydown',e=>{
    if(e.repeat || menu.open || !['walk','car'].includes(mode()) || e.target.matches?.('input,textarea,select')) return;
    if(e.code==='KeyE') interact();
    if(e.code==='KeyH') travel();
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
  function move(a,dt,player) {
    if(!a.root.visible) { if((a.wait-=dt)<=0) spawn(a,false); return; }
    const p=a.root.position,bird=a.i===3;
    a.fear-=dt;
    if(dist(p,player)<(player===CS?18:8)) a.fear=2.3;
    if((a.turn-=dt)<=0) {
      a.turn=random(1.2,4.6); a.dir+=random(-1.4,1.4);
      a.pace=Math.random()<.35?0:random(.45,1.15);
    }
    let speed=bird?3.8:a.pace;
    if(a.fear>0) {
      a.dir=Math.atan2(p.z-player.z,p.x-player.x);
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
    if(mode()!=='walk'||!owned||menu.open||view.observing||clock<nextShot) return;
    if(third()) { firstPerson(); return; }
    if(!zone) return toast('Av için Toros ile bir av bölgesine git.');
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
    if(car.visible && ray.intersectObject(car,true)[0]?.distance<distance) return;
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
    function dot(p,color,r) {
      const [x,y]=project(p.x,p.z);
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
      ctx.lineWidth=3;ctx.strokeStyle='#241e16';ctx.stroke();ctx.fillStyle=color;ctx.fill();
    }
    if(!owned || dist(P,shop)<40) dot(shop,'#ffb733',9);
    dot(CS,'#51ceff',9);
    if(zone && owned) for(const a of herd) if(a.root.visible) dot(a.root.position,'#fff3cb',5);
  }
  function update(dt) {
    const m=mode(), driving=m==='car', active=driving||m==='walk';
    if (!driving) huntTrip = false;
    if(m!==lastMode) {menu.close();lastMode=m;panel.hidden=!active;lastUI='';}
    view.update(dt,m==='walk' && owned && !third());
    group.visible=active;
    if(!active) {document.body.classList.remove('hunting');return;}
    clock+=dt;
    const player=driving?CS:P;
    const here=stops.find(s=>dist(s,player)<110);
    if(here!==zone) {
      zone=here;
      for(const d of down) d.root.visible=d.zone===zone;
      if(zone && !herd.length) for(let i=0;i<16;i++) {
        const a=animal(i%4); herd.push(a); group.add(a.root);
      }
      if(zone) for(const a of herd) spawn(a,true);
    }
    group.visible=!!zone;
    for(const d of down) if(d.advance && d.advance(dt)) d.advance=null;
    if(zone) for(const a of herd) move(a,dt,player);
    const nearCar=dist(P,CS)<5;
    const label=driving?'İn':!owned&&atShop()?'Silahçı':nearCar?'Toros’a bin':'';
    const text=driving&&!huntTrip?'':zone&&owned?zone.name+' · '+score+' puan'+(!driving&&!isTouch?' · F / tık': ''):
      !owned?'Silahçı · '+Math.round(dist(player,shop))+' m':
      driving?'Av · '+score+' puan':'Toros · '+Math.round(dist(P,CS))+' m · '+score+' puan';
    const ui=text+label+String(!!zone)+view.observing;
    if(ui!==lastUI) {
      status.textContent=text; act.hidden=!label; act.textContent=key('E')+label;
      routes.hidden=!canRoute(); fire.hidden=view.observing||!isTouch||driving||!owned||!zone;
      lastUI=ui;
    }
    document.body.classList.toggle('hunting',!!zone&&owned&&!driving);
  }
  return {update,draw,group,render:view.render,resetView:view.reset,get owned(){return owned;}};
}
