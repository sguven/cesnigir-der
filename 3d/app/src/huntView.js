import * as T from 'three';
import { viewGun, GM } from './gunmodels.js';

// Independent foreground pass keeps the hands visible against nearby scenery.
export function createHuntView({camera,P,dom,isTouch,baseFov,available}) {
  const foreground=new T.Scene(), eye=new T.PerspectiveCamera(56,1,.015,5);
  const light=new T.DirectionalLight(0xffebcf,3.1);
  light.position.set(-.5,1,.55);
  foreground.add(light,new T.HemisphereLight(0xd8eaff,0x99846a,2.3));
  let model, phase=0, impulse=0, sway=0, previousYaw=P.yaw, px=P.x, pz=P.z;
  let lens='', step=0, restoring=false;
  const levels={scope:[2,4,8], binocular:[4,8,12]};
  let gunKind='awp', gunTint=0, gunDirty=true;
  const mask=document.createElement('canvas');
  mask.id='huntGlass'; mask.hidden=true;
  const bar=document.createElement('div');
  bar.id='huntLenses'; bar.hidden=true;
  bar.innerHTML='<button></button><button></button><button aria-label="Uzaklaştır">−</button><button aria-label="Yaklaştır">+</button>';
  document.body.append(mask,bar);
  const [scope,binocular,minus,plus]=bar.children;
  const magnification=()=>lens?levels[lens][step]:1;
  function paint() {
    if(!lens) return;
    const dpr=Math.min(devicePixelRatio,2), w=innerWidth,h=innerHeight;
    mask.width=w*dpr; mask.height=h*dpr;
    const c=mask.getContext('2d');
    c.scale(dpr,dpr); c.translate(w/2,h/2);
    const binoculars=lens==='binocular', r=Math.min(h*.47,w*(binoculars?.325:.47));
    const centers=binoculars?[-r*.47,r*.47]:[0];
    c.fillStyle='#050709'; c.fillRect(-w/2,-h/2,w,h);
    c.globalCompositeOperation='destination-out';
    for(const x of centers) {
      const g=c.createRadialGradient(x,0,0,x,0,r);
      g.addColorStop(0,'#000');g.addColorStop(.79,'#000');
      g.addColorStop(.965,'rgba(0,0,0,.68)');g.addColorStop(1,'transparent');
      c.fillStyle=g;c.fillRect(x-r,-r,r*2,r*2);
    }
    c.globalCompositeOperation='source-over';
    if(!binoculars) {
      c.fillStyle='#111514';
      for(let j=0;j<4;j++) {
        c.fillRect(4,-.65,r,1.3);
        c.fillRect(r*.52,-2.2,r*.48,4.4);
        for(let i=1;i<6;i++) c.fillRect(r*i*.08,-3,1.15,6);
        c.rotate(Math.PI/2);
      }
      c.fillStyle='#e35737'; c.beginPath(); c.arc(0,0,1.9,0,Math.PI*2);c.fill();
    }
    c.textAlign='center';c.font='bold 13px monospace';c.fillStyle='#ffe6ae';
    c.shadowColor='#000';c.shadowBlur=4;
    c.fillText((binoculars?'GÖZLEM':'AV')+'   '+magnification()+'×',0,-r*.68);
  }
  function refresh() {
    mask.hidden=!lens;
    document.body.classList.toggle('huntZoom',!!lens);
    scope.textContent=(isTouch?'':'Sağ tık · ')+(lens==='scope'?'Kapat':'Yakınlaştır');
    binocular.textContent=(isTouch?'':'B · ')+(lens==='binocular'?'Kapat':'Dürbün');
    minus.hidden=plus.hidden=!lens;
    minus.disabled=step===0; plus.disabled=step===levels[lens||'scope'].length-1;
    paint();
  }
  function toggle(type) {
    if(!available()) return;
    lens=lens===type?'':type;step=Math.min(1,levels[type].length-1);
    restoring=true;refresh();
  }
  function adjust(dir) {
    if(!lens) return;
    step=T.MathUtils.clamp(step+dir,0,levels[lens].length-1);refresh();
  }
  function reset() {
    if(lens||restoring) {
      lens='';restoring=false;
      camera.fov=baseFov();camera.updateProjectionMatrix();refresh();
    }
    bar.hidden=true;
  }
  scope.onclick=()=>toggle('scope');
  binocular.onclick=()=>toggle('binocular');
  minus.onclick=()=>adjust(-1);plus.onclick=()=>adjust(1);
  dom.addEventListener('contextmenu',e=>{if(available())e.preventDefault();});
  dom.addEventListener('pointerdown',e=>{
    if(e.button===2 && available()) {e.preventDefault();toggle('scope');}
  });
  dom.addEventListener('wheel',e=>{
    if(!lens) return;
    e.preventDefault();adjust(-Math.sign(e.deltaY));
  },{passive:false});
  addEventListener('keydown',e=>{
    if(e.repeat||!available()||e.target.matches?.('input,textarea,select')) return;
    if(e.code==='KeyB') toggle('binocular');
    if(e.code==='KeyZ') toggle('scope');
    if(e.code==='Escape'&&lens) toggle(lens);
    if(e.code==='Equal'||e.code==='NumpadAdd')adjust(1);
    if(e.code==='Minus'||e.code==='NumpadSubtract')adjust(-1);
  });
  addEventListener('resize',paint);
  refresh();
  function update(dt,show) {
    if(!show) { if(!bar.hidden) reset(); return; }
    bar.hidden=false;
    if(gunDirty) {
      if(model) foreground.remove(model);
      model=viewGun(gunKind); gunDirty=false;
      if(gunTint) { const m=GM.olive.clone(); m.color.setHex(gunTint); model.traverse(o=>{ if(o.isMesh&&o.material===GM.olive) o.material=m; }); }
      foreground.add(model);
    }
    if(restoring) {
      const target=2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(baseFov()/2))/magnification()));
      camera.fov=T.MathUtils.damp(camera.fov,target,21,dt);
      if(Math.abs(camera.fov-target)<.02) {camera.fov=target;restoring=!!lens;}
      camera.updateProjectionMatrix();
    }
    const speed=Math.min(1,Math.hypot(P.x-px,P.z-pz)/Math.max(.001,dt)/3);
    px=P.x;pz=P.z;
    phase+=dt*(1.75+speed*7);
    sway=T.MathUtils.damp(sway,T.MathUtils.clamp(previousYaw-P.yaw,-.05,.05),9,dt);
    previousYaw=P.yaw;
    impulse*=Math.exp(-dt*11);
    const portrait=Math.min(1,camera.aspect/.92);
    model.position.set(.158*portrait+Math.sin(phase)*speed*.009+sway*.35,
      -.158+Math.cos(phase)*.0025+Math.sin(phase*2)*speed*.006,-.521+impulse*.055);
    model.rotation.set(.01+impulse*.085,sway,-.025+speed*Math.sin(phase)*.012);
  }
  function render(renderer) {
    if(bar.hidden||lens||!model) return;
    eye.aspect=camera.aspect;eye.updateProjectionMatrix();
    const clear=renderer.autoClear;
    renderer.autoClear=false;renderer.clearDepth();renderer.render(foreground,eye);renderer.autoClear=clear;
  }
  // v1.58: the gun in the hands and its scope's zoom steps follow the chosen gun
  function setGun(kind,tint,zoom) {
    if(kind!==gunKind||tint!==gunTint) { gunKind=kind; gunTint=tint; gunDirty=true; }
    levels.scope=zoom; if(lens==='scope') { step=Math.min(step,zoom.length-1); restoring=true; } refresh();
  }
  return {update,render,reset,setGun,get observing(){return lens==='binocular';},get scoped(){return lens==='scope';},kick(){impulse=1;}};
}
