/* Bade — iki yönden ayrı ayrı çekilmiş animasyonlar. Konumlar patilerin bastığı çizgiyi izler. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const html = document.documentElement;
  const header = $('.header');
  const main = $('#icerik');
  if (!main || !header || !$('#nav') || window.CD_EDIT || $('#bade')) return;
  const base = new URL((window.CD_BASE || '')+'images/', document.baseURI);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const rnd = (a,b) => a + Math.random() * (b-a);
  const choose = list => list[Math.floor(Math.random()*list.length)];
  const clamp = (v,a=0,b=1) => Math.max(a, Math.min(b,v));
  const mix = (a,b,t) => a+(b-a)*t;
  // Satır, kare genişliği/yüksekliği, merkez, zemin, sütun, yön başına kare, 24 Hz örnek aralığı
  const poses = {
    start: [0,114,80,64,72,17,8,2],
    walk: [80,112,80,64,72,18,14,2],
    stop: [240,112,80,62,72,18,8,2],
    turn: [320,132,88,70,78,15,22,2],
    sit: [584,118,80,68,72,17,16,2],
    rest: [744,80,76,44,68,25,21,3],
    pet: [896,80,78,44,70,25,21,2],
    rub: [1052,126,82,70,74,16,25,2]
  };
  const gestures = {
    jump: [0,154,130,74,118,13,20,2],
    sniff: [520,116,82,66,74,17,20,3],
    down: [766,126,80,72,72,16,21,2],
    nap: [1006,124,50,70,42,16,42,1],
    wash: [1306,84,78,44,66,24,47,2],
    tail: [1618,80,76,44,68,25,29,1],
    nuzzle: [1846,122,52,70,44,16,23,1]
  };
  const first = new Image(), second = new Image();
  first.fetchPriority = second.fetchPriority = 'low';
  const root = document.createElement('div');
  root.id = 'bade';
  root.innerHTML = `
    <style>
      #bade{position:fixed;z-index:31;left:0;top:0;width:0;height:0;pointer-events:none;user-select:none;isolation:isolate}
      #bade button{position:absolute;display:block;background:none;border:0;color:inherit;padding:0;margin:0;pointer-events:none;line-height:0;touch-action:pan-y pinch-zoom;-webkit-tap-highlight-color:transparent}
      #bade button:focus-visible{outline:2px solid #a4402d;outline-offset:1px;border-radius:16px}
      #bade canvas,#bade svg{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;pointer-events:none}
      #bade path{pointer-events:fill;cursor:pointer;fill:transparent}
      #bade span{position:absolute;color:#cc3649;text-shadow:0 1px 2px #75132680;-webkit-text-stroke:1px #fff4de;font:700 22px/1 system-ui,sans-serif}
      @media print{#bade{display:none}}
    </style>
    <button type="button" aria-label="Bade’yi sev"><canvas aria-hidden="true"></canvas><svg aria-hidden="true"><path/></svg></button>`;
  const btn = root.querySelector('button'), canvas = btn.querySelector('canvas');
  const svg = btn.querySelector('svg'), hit = svg.querySelector('path');
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  if (!ctx) return;
  // Yalnız tüyler ve patiler dokunma alır. Saydam boşluklarda ve gölgede sayfa çalışır.
  const outlines = new Map();
  function outline(key,w,h) {
    if (outlines.has(key)) return outlines.get(key);
    const p = ctx.getImageData(0,0,w,h).data;
    let path = '';
    for (let y=0;y<h;y++) {
      let start=-1;
      for (let x=0;x<=w;x++) {
        if (x<w && p[(y*w+x)*4+3]>135) {
          if (start<0) start=x;
        } else if (start>=0) {
          path+='M'+start+' '+y+'H'+x+'v1H'+start+'Z';
          start=-1;
        }
      }
    }
    outlines.set(key,path);
    return path;
  }
  let lastFrame='', lastScale=0;
  function draw(name,t,x,y,scale) {
    const [row,w,h,center,floor,cols,n]=poses[name]||gestures[name];
    const i=Math.min(n-1,Math.floor(t*n))+(dir<0?n:0);
    const key=name+i;
    if (lastFrame!==key) {
      canvas.width=w;canvas.height=h;
      ctx.drawImage(poses[name]?first:second, i%cols*w,row+Math.floor(i/cols)*h,w,h,0,0,w,h);
      svg.setAttribute('viewBox','0 0 '+w+' '+h);
      hit.setAttribute('d',outline(key,w,h));
    }
    if (lastFrame!==key || scale!==lastScale) {
      const k=scale*5;
      btn.style.cssText='left:'+(-(dir<0?w-center:center)*k)+'px;top:'+(-floor*k)+'px;width:'+w*k+'px;height:'+h*k+'px';
    }
    root.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
    lastFrame=key;lastScale=scale;
  }

  // Üst menü, telefonun alt sekmeleri ve ekranda görünen bölüm kenarları.
  let lanes=[], lane=null, x=0, dir=1, expanded=false, dirty=true, followUntil=0;
  const box = selector => $(selector)?.getBoundingClientRect();
  function measure(fast) {
    const width=html.clientWidth, height=innerHeight;
    const nav=box('#nav'), menu=box('#menuBtn'), search=box('#araBtn'), foot=box('#altCubuk');
    const compact=menu.width>0;
    const size=clamp(width/2160,.155,.224);
    const list=[];
    function add(id,left,right,y,s=size) {
      s=Math.min(s,(y-3)/375,(right-left)/716);
      if (s<.106 || y>height || !isFinite(s)) return;
      list.push({id,left:left+s*351,right:right-s*351,y,s});
    }
    if (!compact && nav.width) {
      const logo=box('.logo span'), font=box('#ybBtn');
      add('menu',logo.right+6,(font?.width?font.left:search.left)-4,nav.top-2);
    } else {
      add('menu',box('.logo span').right+4,search.left-6,header.getBoundingClientRect().bottom-6);
    }
    const bottom=foot?.height?foot.top:height-5;
    let edge=width-4;
    for (const sel of ['.to-top','.radyo-pill']) {
      const rect=box(sel);
      if (rect?.width && rect.bottom>bottom-78) edge=Math.min(edge,rect.left-4);
    }
    // Kaydırma sırasında yalnız hareketli başlığı izle. Diğer yerleri durunca ölç.
    if(fast && lanes.length) {
      list.push(...lanes.filter(l=>l.id!=='menu'));
    } else {
      addSurfaces(list,add,width,edge,bottom,size);
    }
    lanes=list;
    const here=list.find(l=>l.id===lane?.id)||list[0];
    if (!here) return;
    if (!lane) x=mix(here.left,here.right,rnd(.15,.44));
    x=clamp(x,here.left,here.right);
    lane=here;
    btn.setAttribute('aria-label',html.lang==='en'?'Pet Bade':'Bade’yi sev');
  }
  function addSurfaces(list,add,width,edge,bottom,size) {
    const limit=header.getBoundingClientRect().bottom;
    // Önce alt menünün üstünü dene. Bir düğme o şeridi kaplıyorsa üst kenarına çık.
    const controls='button,input,select,textarea,video,iframe,.btn,[role=button],.radyo,.live-mini,.filters,.share,.t-menu a';
    function free(y,end,selector) {
      let left=4, best=[4,4], above=y;
      const start=y-size*325;
      for(let j=5;j<end;j+=22) {
        for(let py=y-4;py>=start;py-=20) {
          const el=document.elementsFromPoint(j,py).find(e=>!root.contains(e));
          const obstacle=el?.closest(selector);
          if(!obstacle) continue;
          const r=obstacle.getBoundingClientRect();
          above=Math.min(above,r.top-3);
          if(r.left-left>best[1]-best[0])best=[left,r.left-3];
          left=Math.max(left,r.right+3);
          j=Math.max(j,r.right-20);
          break;
        }
      }
      if(end-left>best[1]-best[0])best=[left,end];
      return {left:best[0],right:best[1],above};
    }
    let y=bottom-2;
    for(let i=0;i<3 && y>limit+65;i++){
      const gap=free(y,edge,controls);
      if(gap.right-gap.left>=size*740) {
        add('floor',gap.left,gap.right,y);break;
      }
      if(gap.above>=y)break;
      y=gap.above;
    }
    // Yazının veya bağlantının önünde dinlenmemesi için boş kalan aralıkları bul.
    const surfaces=document.querySelectorAll('#icerik > .section,.t-menu,.footer');
    surfaces.forEach((el,i)=>{
      const r=el.getBoundingClientRect();
      const y=r.top-2;
      if (!r.height || y<limit+80 || y>bottom-64 || list.some(l=>Math.abs(l.y-y)<58)) return;
      const gap=free(y,width-4,controls+',a,img,h1,h2,h3,p,form,.article,.card,.sec-head,.calendar');
      if(gap.right-gap.left>size*760) add('edge'+i,gap.left,gap.right,y,size*.91);
    });
  }

  let pose='rest', sitting=true, lying=false, reverse=false, time=0, duration=rnd(9,14), hold=0, nextNap=true;
  let steps=[], habits=[], stroke=false, flight=null, walk=null, lastAction='';
  function play(name,back=false,rate=1) {
    const row=poses[name]||gestures[name];
    pose=name;reverse=back;time=0;
    hold=name==='nap'?rnd(26,44):name==='rest'?rnd(12,21):0;
    duration=row[6]*row[7]/(24*rate)+hold;
    root.dataset.pose=pose;
  }
  function plan() {
    // Bir uyku sonrası kısa bir hareket, ardından yerinde dinlenme.
    let action='rest';
    if(expanded && nextNap){action='nap';nextNap=false;}
    else if(lastAction==='nap'||(lastAction==='rest'&&!expanded)){
      if(!habits.length)habits=expanded?['walk','walk','wash','tail','sniff','jump']:['walk'];
      const other=habits.filter(a=>a!==lastAction);
      action=other.length?choose(other):habits[0];
      habits.splice(habits.indexOf(action),1);
    }else if(expanded && lastAction!=='rest')nextNap=true;
    lastAction=action;
    const sit=['wash','tail','rest'].includes(action);
    if (sitting!==sit) steps.push(sit?'sit':'rise');
    if (action==='nap') steps.push('down','nap','up');
    else steps.push(action);
  }
  function travel(jump) {
    let next=lane;
    if (jump) {
      const options=lanes.filter(l=>l.id!==lane.id && Math.abs(l.y-lane.y)>26);
      if(options.length) {
        const near=options.filter(l=>Math.abs(l.y-lane.y)<innerHeight*.55);
        next=choose(near.length?near:options);
      }
    }
    const length=next.right-next.left;
    let target=next.left+rnd(.05,.95)*length;
    if(jump)target=clamp(target,Math.max(next.left,x-innerWidth*.35),Math.min(next.right,x+innerWidth*.35));
    else {
      const stride=232*lane.s, room=Math.max(x-lane.left,lane.right-x);
      if(room<stride*.36) {
        if(expanded && lanes.length>1){travel(true);return}
        play('sit');return;
      }
      const sign=x>(lane.left+lane.right)/2?-1:1;
      target=x+sign*Math.min(room,stride*rnd(.85,2.4));
    }
    target=clamp(target,next.left,next.right);
    if ((target-x)*dir<-3) {
      steps.unshift({jump,target,id:next.id});
      play('turn',false,1.12);
    } else depart(jump,target,next);
  }
  function depart(jump,target,next) {
    if(jump) {
      flight={from:x,to:target,id:next.id,y:lane.y,s:lane.s};
      play('jump');duration+=Math.min(.64,Math.abs(lane.y-next.y)/1050);
    } else {
      const cycles=Math.max(0,Math.round(Math.abs(target-x)/(lane.s*232)-16/28));
      walk={start:x,end:target,cycles,index:0,speed:rnd(1.03,1.28)};
      play('start',false,walk.speed);
    }
  }
  function advance() {
    if (pose==='turn') dir*=-1;
    if (pose==='sit') sitting=!reverse;
    if (pose==='down') lying=!reverse;
    if (pose==='jump') {
      lane=lanes.find(l=>l.id===flight.id)||lane;
      x=clamp(flight.to,lane.left,lane.right);flight=null;
    }
    if(walk) {
      if(pose==='stop')walk=null;
      else {
        if(pose==='walk')walk.index++;
        if(stroke){
          walk={start:x,end:clamp(x+dir*66*lane.s,lane.left,lane.right),cycles:-8/28,index:0,speed:1.25};
        }
        play(walk.index<walk.cycles?'walk':'stop',false,walk.speed);return;
      }
    }
    if (stroke) {
      stroke=false;steps=lying?['up']:[];
      play(lying?'nuzzle':sitting?'pet':'rub');return;
    }
    if(!steps.length)plan();
    const action=steps.shift();
    if(typeof action==='object') {
      const next=lanes.find(l=>l.id===action.id)||lane;
      depart(action.jump,clamp(action.target,next.left,next.right),next);
    }
    else if(action==='walk'||action==='jump') travel(action==='jump');
    else if(action==='rise') play('sit',true,1.12);
    else if(action==='up') play('down',true,1.08);
    else play(action,false,action==='nap'?rnd(.65,.93):rnd(.91,1.04));
  }
  function paint(t) {
    let y=lane.y,s=lane.s;
    if(walk) {
      // Hızlanma ve yavaşlama, modelin 232 piksellik adımına uyar.
      const ramp=u=>u*u*u*(1-u*.5)*16/28;
      const n=walk.cycles+16/28;
      const dist=pose==='start'?ramp(t):pose==='walk'?8/28+walk.index+t:n-ramp(1-t);
      x=mix(walk.start,walk.end,clamp(dist/n));
    } else if(flight) {
      const dest=lanes.find(l=>l.id===flight.id)||lane;
      const u=clamp((t-.32)/.348);
      const rise=dest.y<flight.y;
      y=mix(flight.y,dest.y,rise?u*(2-u):u*u);
      s=mix(flight.s,dest.s,u);
      x=mix(flight.from,clamp(flight.to,dest.left,dest.right),u);
      // Sıçramanın tepe noktası ekranın üstünde kalmasın.
      y=Math.max(y,(346+248*4*u*(1-u))*s);
    }
    if (!flight) x=clamp(x,lane.left,lane.right);
    draw(pose,reverse?1-t:t,clamp(x,s*351,html.clientWidth-s*351),y,s);
  }
  function visualTime() {
    if(pose==='rest')return .55;
    const clip=duration-hold, pauseAt=clip*.52;
    return clamp((time<=pauseAt?time:Math.max(pauseAt,time-hold))/clip);
  }
  let previous=0,timer=0,raf=0;
  function schedule(ms) {
    clearTimeout(timer);
    if(root.isConnected && !document.hidden)timer=setTimeout(()=>{if(!raf)raf=requestAnimationFrame(tick)},ms);
  }
  function tick(stamp) {
    raf=0;
    const dt=previous?clamp((stamp-previous)/1000,0,.1):0;
    previous=stamp;
    if(document.hidden)return;
    const following=stamp<followUntil;
    if (dirty || following) {
      measure(following);dirty=following;
    }
    const hidden=!lanes.length || !!$('.ok-modu,.khm-acik,.klavye,.cd-davet-acik,#nav.open,.nav-diger.acik,#ybPop:not([hidden]),.viewer:not([hidden]),.live-mini.big,dialog[open]') || !!document.fullscreenElement;
    if (root.hidden!==hidden) root.hidden=hidden;
    if(root.hidden){schedule(230);return}
    if(reduce.matches) {
      draw('rest',0,x,lane.y,lane.s);
      if(following)schedule(80);
      return;
    }
    time+=dt;
    paint(visualTime());
    if (time>=duration)advance();
    schedule(stamp<followUntil?0:flight||walk?20:48);
  }
  function refresh() {
    dirty=true;followUntil=performance.now()+810;
    if(!document.hidden)schedule(0);
  }
  let held=null,lastPet=-1000;
  function pet() {
    const now=performance.now();
    if(now-lastPet<220)return;
    lastPet=now;
    const heart=document.createElement('span');
    heart.textContent='♥';heart.setAttribute('aria-hidden','true');
    const rect=btn.getBoundingClientRect();
    heart.style.left=(dir*rect.width*.19-11)+'px';
    heart.style.top=-Math.min(rect.bottom-23,rect.height*.86)+'px';
    root.append(heart);
    if(!reduce.matches) {
      heart.animate([{opacity:1},{opacity:0,transform:'translate('+rnd(-15,15)+'px,-26px)'}],{duration:880,fill:'forwards'});
      stroke=true;
      if(!flight&&!walk && !['down','sit','turn'].includes(pose)){
        const t=visualTime();
        duration=Math.min(duration-hold,pose==='wash'?1.7:pose==='nap'?1.3:.76);
        hold=0;
        time=(pose==='nap'&&t>.33&&t<.77?.77:t)*duration;
        schedule(0);
      }
    }
    setTimeout(()=>heart.remove(),900);
  }
  btn.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    btn.setPointerCapture(e.pointerId);
    held=e.pointerId;pet();
  });
  btn.addEventListener('pointermove',e=>{
    if(held!==e.pointerId)return;
    const r=btn.getBoundingClientRect();
    if(e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom)pet();
  });
  btn.addEventListener('lostpointercapture',()=>{held=null});
  btn.addEventListener('click',e=>{if(e.detail===0)pet();e.stopPropagation()});
  const attrs=new MutationObserver(refresh);
  const ro=window.ResizeObserver ? new ResizeObserver(refresh) : null;
  const listeners=[[window,'resize'],[window,'scroll'],[document,'visibilitychange'],[document,'fullscreenchange'],[reduce,'change']];
  function syncPage() {
    // data-ic, hem doğrudan adresi hem de site içi geçişleri ve İngilizce görünümü kapsar.
    if(main.dataset.ic!=='tarihimiz'){
      if(!root.isConnected)return;
      root.remove();
      clearTimeout(timer);cancelAnimationFrame(raf);
      raf=previous=0;held=null;
      attrs.disconnect();ro?.disconnect();
      for(const [el,type] of listeners)el.removeEventListener(type,refresh);
      return;
    }
    if(root.isConnected)return;
    if(!first.src){first.src=new URL('bade.webp',base);return}
    if(!first.complete || !first.naturalWidth)return;
    lanes=[];lane=null;dirty=true;
    document.body.appendChild(root);
    root.dataset.pose=pose;
    for(const [el,type] of listeners)el.addEventListener(type,refresh,{passive:true});
    for(const el of [html,document.body,main,$('#nav'),$('#viewer'),$('.nav-diger'),$('#ybPop')]){
      if(el)attrs.observe(el,{attributes:true,attributeFilter:['class','hidden','lang']});
    }
    ro?.observe(header);ro?.observe(main);
    schedule(0);
    if(!second.src)second.src=new URL('bade-hareket.webp',base);
  }
  first.onload=syncPage;
  second.onload=()=>{expanded=true;habits=[]};
  new MutationObserver(syncPage).observe(main,{attributes:true,attributeFilter:['data-ic']});
  syncPage();
})();
