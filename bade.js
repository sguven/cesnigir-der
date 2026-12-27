/* Bade — Tarihimiz sayfasında hep aynı yerde yatan kedi. Sevilince başını kaldırıp ayağa kalkar, sonra yine yatar.
   Yürümez, atlamaz. Kendi halindeyken hiçbir şey çalışmaz (tek durağan kare). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const html = document.documentElement;
  const header = $('.header');
  const main = $('#icerik');
  if (!main || !header || !$('#nav') || window.CD_EDIT || $('#bade')) return;
  const src = new URL((window.CD_BASE || '')+'images/bade-yatan.webp', document.baseURI);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Kareler: 0 yatıyor, 0–13 başını kaldırıyor, 14–34 ayağa kalkıyor, 35–59 ayakta seviliyor.
  // Yatarken 34 → 0 geri oynatılır. Patilerin bastığı nokta her karede (CX, CY).
  const W=130, H=84, CX=74, CY=75, COLS=12, HEAD=14, UP=34, LAST=59;
  const sheet = new Image();
  sheet.fetchPriority = 'low';
  const root = document.createElement('div');
  root.id = 'bade';
  root.innerHTML = `
    <style>
      #bade{position:fixed;z-index:31;left:0;top:0;width:0;height:0;pointer-events:none;user-select:none;-webkit-user-select:none;isolation:isolate}
      #bade button{position:absolute;display:block;background:none;border:0;color:inherit;padding:0;margin:0;pointer-events:none;line-height:0;touch-action:pan-y pinch-zoom;-webkit-tap-highlight-color:transparent}
      #bade button:focus-visible{outline:2px solid #a4402d;outline-offset:1px;border-radius:16px}
      #bade canvas,#bade svg{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;pointer-events:none}
      #bade path{pointer-events:fill;cursor:pointer;fill:transparent}
      #bade span{position:absolute;color:#cc3649;text-shadow:0 1px 2px #75132680;-webkit-text-stroke:1px #fff4de;font:700 22px/1 system-ui,sans-serif}
      @media print{#bade{display:none}}
    </style>
    <button type="button" aria-label="Bade’yi sev"><canvas aria-hidden="true" width="${W}" height="${H}"></canvas><svg aria-hidden="true" viewBox="0 0 ${W} ${H}"><path/></svg></button>`;
  const btn = root.querySelector('button'), hit = btn.querySelector('path');
  const ctx = btn.querySelector('canvas').getContext('2d',{willReadFrequently:true});
  if (!ctx) return;

  // Yalnız tüyler ve patiler dokunma alır. Saydam boşluklarda ve gölgede sayfa çalışır.
  const outlines = [];
  function outline(i) {
    if (outlines[i]) return outlines[i];
    const p = ctx.getImageData(0,0,W,H).data;
    let path = '';
    for (let y=0;y<H;y++) {
      let start=-1;
      for (let x=0;x<=W;x++) {
        if (x<W && p[(y*W+x)*4+3]>135) {
          if (start<0) start=x;
        } else if (start>=0) {
          path+='M'+start+' '+y+'H'+x+'v1H'+start+'Z';
          start=-1;
        }
      }
    }
    return outlines[i]=path;
  }
  let shown=-1;
  function draw(i) {
    if (i===shown) return;
    shown=i;
    ctx.clearRect(0,0,W,H);
    ctx.drawImage(sheet, i%COLS*W,Math.floor(i/COLS)*H,W,H,0,0,W,H);
    // Ayaktayken yattığı yer de dokunma alır: aynı noktayı okşamaya devam eden parmak boşa düşmesin.
    const line=outline(i);
    hit.setAttribute('d',i?line+(outlines[0]||''):line);
  }

  // Yeri: üst başlıkta boşluk varsa menünün üstü, telefonda alt sekmelerin üstü ("Yukarı" düğmesinin solu).
  function place() {
    const box = s => { const r=$(s)?.getBoundingClientRect(); return r && r.width ? r : null; };
    const width=html.clientWidth, nav=box('#nav'), logo=box('.logo span'), search=box('#araBtn');
    let k=Math.max(.775,Math.min(1.12,width/432)), x=0, y=0;
    if (logo && search) {
      const compact=!!box('#menuBtn') || !nav;
      const left=logo.right+6, right=(compact?search:box('#ybBtn')||search).left-6;
      y=compact?header.getBoundingClientRect().bottom-6:nav.top-2;
      const fit=Math.min(k,(y-3)/CY,(right-left)/W);
      if (fit>=.7) { k=fit; x=left+(right-left-W*k)*.3+CX*k; }
    }
    if (!x) {
      const foot=box('#altCubuk');
      y=(foot?foot.top:innerHeight-5)-2;
      x=Math.max(4,width-136-W*k)+CX*k;
    }
    btn.style.cssText='left:'+-CX*k+'px;top:'+-CY*k+'px;width:'+W*k+'px;height:'+H*k+'px';
    root.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
    btn.setAttribute('aria-label',html.lang==='en'?'Pet Bade':'Bade’yi sev');
    root.hidden=!!document.fullscreenElement || !!$('.ok-modu,.khm-acik,.klavye,.cd-davet-acik,#nav.open,.nav-diger.acik,#ybPop:not([hidden]),.viewer:not([hidden]),.live-mini.big,dialog[open]');
  }
  // Başlık ve alt çubuk kayarak yerine oturduğu için değişiklikten sonra kısa süre izlenir.
  let followUntil=0, following=0;
  function follow() {
    following=0;
    if (!root.isConnected) return;
    place();
    if (performance.now()<followUntil) following=requestAnimationFrame(follow);
  }
  function refresh() {
    followUntil=performance.now()+500;
    if (!following && !document.hidden) following=requestAnimationFrame(follow);
  }

  // Sevilme: yat → baş yukarı → ayakta → yeniden yat. pos, yukarıdaki kare numarasıdır.
  let pos=0, rising=false, again=false, raf=0, previous=0, still=0;
  function tick(stamp) {
    raf=0;
    const dt=previous?Math.min(.1,(stamp-previous)/1000):0;
    previous=stamp;
    if (rising) {
      pos+=dt*(pos<HEAD?24:pos<UP?22:12);
      if (pos>=LAST) {
        if (again) pos=UP+1; else { pos=UP; rising=false; }
        again=false;
      }
    } else pos-=dt*(pos<HEAD?18:16);
    if (pos<=0) pos=0;
    draw(Math.floor(pos));
    if (pos>0 || rising) raf=requestAnimationFrame(tick); else previous=0;
  }
  function reset() {
    cancelAnimationFrame(raf);clearTimeout(still);
    raf=previous=pos=0;rising=again=false;
  }
  let held=null, lastPet=-1000;
  function pet() {
    const now=performance.now();
    if (now-lastPet<220) return;
    lastPet=now;
    const heart=document.createElement('span');
    heart.textContent='♥';heart.setAttribute('aria-hidden','true');
    const rect=btn.getBoundingClientRect();
    heart.style.left=rect.width*.24-11+'px';
    heart.style.top=-Math.min(rect.bottom-23,rect.height*.86)+'px';
    root.append(heart);
    setTimeout(()=>heart.remove(),900);
    if (reduce.matches) {   // hareket istemeyenlere: tek adımda kalkar, biraz sonra yatar
      draw(UP);clearTimeout(still);still=setTimeout(()=>draw(0),1800);
      return;
    }
    heart.animate([{opacity:1},{opacity:0,transform:'translate('+(Math.random()*30-15)+'px,-26px)'}],{duration:880,fill:'forwards'});
    if (rising && pos>UP) again=true;
    rising=true;
    if (!raf) raf=requestAnimationFrame(tick);
  }
  btn.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    btn.setPointerCapture(e.pointerId);
    held=e.pointerId;pet();
  });
  btn.addEventListener('pointermove',e=>{
    if (held!==e.pointerId) return;
    const r=btn.getBoundingClientRect();
    if (e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom) pet();
  });
  btn.addEventListener('lostpointercapture',()=>{held=null});
  btn.addEventListener('click',e=>{if(e.detail===0)pet();e.stopPropagation()});

  const attrs=new MutationObserver(refresh);
  const ro=window.ResizeObserver ? new ResizeObserver(refresh) : null;
  const listeners=[[window,'resize'],[window,'scroll'],[document,'visibilitychange'],[document,'fullscreenchange']];
  function syncPage() {
    // data-ic, hem doğrudan adresi hem de site içi geçişleri ve İngilizce görünümü kapsar.
    if (main.dataset.ic!=='tarihimiz') {
      if (!root.isConnected) return;
      root.remove();
      reset();cancelAnimationFrame(following);following=0;held=null;
      attrs.disconnect();ro?.disconnect();
      for (const [el,type] of listeners) el.removeEventListener(type,refresh);
      return;
    }
    if (root.isConnected) return;
    if (!sheet.src) { sheet.src=src; return; }
    if (!sheet.complete || !sheet.naturalWidth) return;
    draw(0);
    document.body.appendChild(root);
    for (const [el,type] of listeners) el.addEventListener(type,refresh,{passive:true});
    for (const el of [html,document.body,main,$('#nav'),$('#viewer'),$('.nav-diger'),$('#ybPop')]) {
      if (el) attrs.observe(el,{attributes:true,attributeFilter:['class','hidden','lang']});
    }
    ro?.observe(header);
    place();refresh();
  }
  sheet.onload=syncPage;
  new MutationObserver(syncPage).observe(main,{attributes:true,attributeFilter:['data-ic']});
  syncPage();
})();
