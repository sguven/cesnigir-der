/* Oyun Odası · tavla masası (#/oyun/<masa>). okey.js masanın türü tavlaysa bu dosyayı yükler.
   Hakem sunucudadır (supabase/functions/okey/tavla.mjs): zarı o atar, hamleyi o denetler. Aynı kural dosyası tarayıcıya da iner;
   böylece oynanabilecek pullar ve gidebilecekleri haneler anında gösterilir, hamle bitince tek istekle sunucuya gider.

   Ekran (site.css: tv-*): tahta bir kez kurulur, pullar kalıcı öğelerdir; her hamlede yalnız yerleri değişir (transform ile, akıcı).
    * Tahta her ekranda bildiğimiz yönde durur (haneler üstte ve altta); dik telefonda ekranın genişliğine sığar. Eviniz hep sağ alttadır.
    * Sıra sizdeyse: "ZAR AT" (tahtaya dokunmak da olur). Oynayabilecek pullar parlar; pula dokununca gidebileceği haneler yeşil yanar,
      haneye dokununca pul oraya gider. Tek gidecek yeri varsa pul tek dokunuşla oynar. Pul parmakla sürüklenip de bırakılabilir.
    * "Geri al" son hamleyi geri alır. Zarlar bitince hamle kendiliğinden gönderilir.
    * Rakibin zarı ve hamleleri sırayla canlandırılır (sunucunun "olay" listesi). Hareketi azaltma ayarı açıksa canlandırma yapılmaz. */
(function () {
  'use strict';
  var esc = window.CD.esc;
  var SES_K = 'cd-tavla-ses';
  var T = null, tYuk = null;                 // kural dosyası (tavla.mjs)
  var api = null, v = null, kok = null, P = {};   // P: tahtanın parçaları
  var G = null, bak = 0;                     // ölçüler; tahtaya kimin gözünden bakılıyor
  var pul = [], yigin = null;                // 30 pul ve hangi hanede durdukları
  var mAnahtar = '', gorulen = 0;            // ekrandaki tahta hangi oyuna ait, işlenen son olay
  var kuyruk = Promise.resolve(), mesgul = 0;
  var yerel = null, secili = null, hedefler = null, kaynaklar = {};
  var gonderT = 0, gonderildi = false, zarIstendi = false;
  var zarlar = { p: -1, zar: null, tek: false };
  var sur = null, surBitti = 0, sesAcik = true, ses = null, toastSon = '';
  var az = false;
  try { az = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* yok */ }
  try { sesAcik = localStorage.getItem(SES_K) !== '0'; } catch (e) { /* yok */ }

  function bekle(ms) { return new Promise(function (ok) { setTimeout(ok, az ? Math.min(ms, 60) : ms); }); }
  function adi(i) { return api.adi(i) || (i === 0 ? 'Beyaz' : 'Siyah'); }
  function oyuncuMu() { return v && v.ben >= 0; }
  function siramMi() { var o = v && v.oyun; return !!(o && oyuncuMu() && !o.bitti && o.sira === v.ben); }

  /* ---------- ses ---------- */
  function sesCal(tip) {
    if (!sesAcik) return;
    try {
      ses = ses || new (window.AudioContext || window.webkitAudioContext)();
      if (ses.state === 'suspended') ses.resume();
      var n = tip === 'zar' ? 5 : 1, t0 = ses.currentTime;
      for (var i = 0; i < n; i++) {
        var o = ses.createOscillator(), g = ses.createGain(), t = t0 + i * 0.075 + (i ? Math.random() * 0.03 : 0);
        o.type = 'triangle'; o.frequency.setValueAtTime(tip === 'zar' ? 900 + Math.random() * 500 : tip === 'kir' ? 180 : 320, t);
        o.frequency.exponentialRampToValueAtTime(tip === 'zar' ? 300 : 90, t + 0.06);
        g.gain.setValueAtTime(tip === 'zar' ? 0.05 : 0.11, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        o.connect(g); g.connect(ses.destination); o.start(t); o.stop(t + 0.1);
      }
    } catch (e) { /* yok say */ }
  }

  /* ---------- tahtanın kurulması ---------- */
  function kur() {
    kok = document.createElement('div'); kok.className = 'tv'; kok.id = 'tvKok';
    kok.innerHTML = '<div class="tv-kisi tv-rakip" id="tvRakip"></div>' +
      '<div class="tv-tahta" id="tvTahta"><svg class="tv-zemin" id="tvZemin" aria-hidden="true"></svg><div id="tvAlan"></div><div id="tvPul"></div><div id="tvHedef"></div>' +
      '<div class="tv-zar" id="tvZar0"><div class="tv-kup">' + yuzler() + '</div><b></b></div><div class="tv-zar" id="tvZar1"><div class="tv-kup">' + yuzler() + '</div><b></b></div></div>' +
      '<div class="tv-kisi tv-ben" id="tvBen"></div>' +
      '<div class="tv-alt"><div class="ok2-durum" id="okDurum"></div><button type="button" class="tv-btn" id="tvBtn" hidden></button></div><div id="tvEk"></div>';
    ['Rakip', 'Tahta', 'Zemin', 'Alan', 'Hedef', 'Pul', 'Zar0', 'Zar1', 'Ben', 'Btn', 'Ek'].forEach(function (a) { P[a] = kok.querySelector('#tv' + a); });
    P.Durum = kok.querySelector('#okDurum');
    for (var i = 0; i < 30; i++) {
      var e = document.createElement('div'); e.className = 'tv-pul r' + (i < 15 ? 0 : 1); e.innerHTML = '<i></i>';
      P.Pul.appendChild(e); pul.push({ el: e, renk: i < 15 ? 0 : 1 });
    }
    var h = '';
    for (var r = 0; r < 24; r++) h += '<div class="tv-alan" data-r="' + r + '"></div>';
    P.Alan.innerHTML = h + '<div class="tv-alan tv-a-bar" data-r="24"></div><div class="tv-alan tv-a-cik" data-r="-1"></div>';
    if (window.ResizeObserver) new ResizeObserver(function () { if (kok && kok.isConnected) boyut(); }).observe(P.Tahta);
    else window.addEventListener('resize', function () { if (kok && kok.isConnected) boyut(); });
    kok.addEventListener('click', tikla);
    kok.addEventListener('pointerdown', surBasla);
  }
  function yuzler() {
    var h = '';
    for (var n = 1; n <= 6; n++) { h += '<span class="tv-yuz y' + n + '">'; for (var k = 0; k < n; k++) h += '<i></i>'; h += '</span>'; }
    return h;
  }

  /* ---------- ölçüler: her şey "yatay tahta" ölçüsüyle hesaplanır; dik telefonda x ile y yer değiştirir ---------- */
  function olc() {
    var W = P.Tahta.clientWidth, H = P.Tahta.clientHeight;
    if (!W || !H) return false;
    // Tahta her zaman bildiğimiz yönde durur (haneler üstte ve altta). Dar ekranda orta çıta ve cep daralır, pullara yer kalır.
    var dik = false, LW = W, LH = H, dar = W < 520;
    var k = Math.max(4, Math.round(Math.min(W, H) * 0.017)), bw = dar ? 0.55 : 0.85, tw = dar ? 0.85 : 1.1;
    var u = (LW - 2 * k) / (12 + bw + tw), ih = LH - 2 * k;
    var d = Math.floor(Math.min(u * (dar ? 0.97 : 0.93), ih / 10.2));
    G = { W: W, H: H, dik: dik, LW: LW, LH: LH, k: k, bw: bw, tw: tw, u: u, ih: ih, d: d, sl: Math.min(d * 0.3, (ih / 2 - 6) / 15), zs: Math.round(Math.min(Math.max(d * 1.12, Math.min(36, ih / 9)), 46)) };
    return true;
  }
  function S(x, y) { return G.dik ? [y, x] : [x, y]; }
  function sutunX(c) { return G.k + c * G.u + (c >= 6 ? G.bw * G.u : 0); }
  function goz(a) { return bak === 0 ? a : 23 - a; }   // mutlak hane <-> bakanın gözünden hane (kendi tersidir)
  // Bir pulun yeri (yatay ölçüyle merkez). tip: h (hane, a = bakanın gözünden hane) | bar | cik (a = oyuncu)
  function konum(tip, a, i, n) {
    var d = G.d, x, y, adim;
    if (tip === 'h') {
      var ust = a >= 12, c = ust ? a - 12 : 11 - a;
      x = sutunX(c) + G.u / 2;
      adim = n > 1 ? Math.min(d * 0.97, (G.ih / 2 - d * 0.62 - d) / (n - 1)) : 0;
      y = ust ? G.k + d / 2 + i * adim : G.LH - G.k - d / 2 - i * adim;
    } else if (tip === 'bar') {
      x = G.k + 6 * G.u + G.bw * G.u / 2;
      adim = n > 1 ? Math.min(d * 0.9, (G.ih / 2 - d * 1.9) / (n - 1)) : 0;
      y = a === bak ? G.LH / 2 - d * 0.8 - i * adim : G.LH / 2 + d * 0.8 + i * adim;
    } else {
      x = G.k + (12 + G.bw + G.tw / 2) * G.u;
      y = a === bak ? G.LH - G.k - 3 - G.sl / 2 - i * G.sl : G.k + 3 + G.sl / 2 + i * G.sl;
    }
    return { x: x, y: y };
  }
  function koy(e, x, y) { var s = S(x, y); e.style.transform = 'translate3d(' + (s[0] - G.d / 2).toFixed(1) + 'px,' + (s[1] - G.d / 2).toFixed(1) + 'px,0)'; }
  function kutu(e, x, y, w, h) {   // yatay ölçüyle dikdörtgen
    var s = e.style;
    if (G.dik) { s.left = y + 'px'; s.top = x + 'px'; s.width = h + 'px'; s.height = w + 'px'; }
    else { s.left = x + 'px'; s.top = y + 'px'; s.width = w + 'px'; s.height = h + 'px'; }
  }
  function zemin() {
    var k = G.k, u = G.u, th = G.ih * 0.43, h = '', R = function (x, y, w, hh, cls) { var a = S(x, y), b = S(x + w, y + hh); return '<rect class="' + cls + '" x="' + a[0] + '" y="' + a[1] + '" width="' + (b[0] - a[0]) + '" height="' + (b[1] - a[1]) + '" rx="3"/>'; };
    h += '<rect class="tv-z-cerceve" x="0" y="0" width="' + G.W + '" height="' + G.H + '" rx="' + (k + 6) + '"/>';
    h += R(k, k, 6 * u, G.ih, 'tv-z-alan') + R(k + (6 + G.bw) * u, k, 6 * u, G.ih, 'tv-z-alan') + R(k + (12 + G.bw) * u + 3, k, G.tw * u - 3, G.ih, 'tv-z-cep');
    for (var c = 0; c < 12; c++) for (var ust = 0; ust < 2; ust++) {
      var x0 = sutunX(c), y0 = ust ? k : G.LH - k, y1 = ust ? k + th : G.LH - k - th;
      var p = [S(x0 + u * 0.04, y0), S(x0 + u * 0.96, y0), S(x0 + u / 2, y1)];
      h += '<polygon class="tv-z-ucgen ' + ((c + ust) % 2 ? 'a' : 'b') + '" points="' + p.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ') + '"/>';
    }
    var m = S(k + (12 + G.bw) * u + 3, G.LH / 2 - 1), m2 = S(k + (12 + G.bw + G.tw) * u, G.LH / 2 + 1);
    h += '<rect class="tv-z-cerceve" x="' + m[0] + '" y="' + m[1] + '" width="' + (m2[0] - m[0]) + '" height="' + (m2[1] - m[1]) + '"/>';
    P.Zemin.setAttribute('viewBox', '0 0 ' + G.W + ' ' + G.H);
    P.Zemin.innerHTML = h;
  }
  function boyut() {
    if (!olc()) return;
    kok.classList.toggle('dik', G.dik);
    kok.style.setProperty('--d', G.d + 'px'); kok.style.setProperty('--zs', G.zs + 'px');
    kok.style.setProperty('--sx', G.dik ? (G.sl * 0.86 / G.d).toFixed(3) : '0.86'); kok.style.setProperty('--sy', G.dik ? '0.86' : (G.sl * 0.86 / G.d).toFixed(3));
    zemin();
    var al = P.Alan.children, yari = G.ih / 2;
    for (var r = 0; r < 24; r++) { var ust = r >= 12, c = ust ? r - 12 : 11 - r; kutu(al[r], sutunX(c), ust ? G.k : G.k + yari, G.u, yari); }
    kutu(al[24], G.k + 6 * G.u, G.k, G.bw * G.u, G.ih);
    kutu(al[25], G.k + (12 + G.bw) * G.u, G.k + yari, G.tw * G.u, yari);
    aninda(function () { yerlestir(); zarYerlestir(); });
    ipuclari();
  }
  function aninda(f) { kok.classList.add('aninda'); f(); void kok.offsetWidth; kok.classList.remove('aninda'); }

  /* ---------- pullar ---------- */
  function yiginKur(o) {
    yigin = { h: [], bar: [[], []], cik: [[], []] };
    var say = [0, 0], al = function (q) { return pul[q * 15 + say[q]++]; }, i, k, q;
    for (i = 0; i < 24; i++) { yigin.h.push([]); var x = o.n[i]; q = x > 0 ? 0 : 1; for (k = 0; k < Math.abs(x); k++) if (say[q] < 15) yigin.h[i].push(al(q)); }
    for (q = 0; q < 2; q++) { for (k = 0; k < o.bar[q]; k++) if (say[q] < 15) yigin.bar[q].push(al(q)); for (k = 0; k < o.cikan[q]; k++) if (say[q] < 15) yigin.cik[q].push(al(q)); }
    for (q = 0; q < 2; q++) while (say[q] < 15) yigin.cik[q].push(al(q));   // olmaması gerekir
  }
  function yiginKopya() { return { h: yigin.h.map(function (a) { return a.slice(); }), bar: yigin.bar.map(function (a) { return a.slice(); }), cik: yigin.cik.map(function (a) { return a.slice(); }) }; }
  function yerlestir() {
    if (!G || !yigin) return;
    var diz = function (liste, tip, a, cik) {
      for (var i = 0; i < liste.length; i++) {
        var x = liste[i], p = konum(tip, a, i, liste.length);
        if (x === (sur && sur.pul)) continue;
        koy(x.el, p.x, p.y); x.el.style.zIndex = x.el.classList.contains('ucus') ? 60 : i + 1; x.el.classList.toggle('cik', !!cik);
      }
    };
    for (var i = 0; i < 24; i++) diz(yigin.h[i], 'h', goz(i));
    for (var q = 0; q < 2; q++) { diz(yigin.bar[q], 'bar', q); diz(yigin.cik[q], 'cik', q, true); }
  }
  function tahtaAyni(o) {
    for (var i = 0; i < 24; i++) { var a = yigin.h[i]; if (a.length !== Math.abs(o.n[i]) || (a.length && a[0].renk !== (o.n[i] > 0 ? 0 : 1))) return false; }
    for (var q = 0; q < 2; q++) if (yigin.bar[q].length !== o.bar[q] || yigin.cik[q].length !== o.cikan[q]) return false;
    return true;
  }
  // Bir adımı canlandır. a: { f (-1 kırık), t (-2 toplandı), z, kir } mutlak hanelerle
  function adimOynat(p, a, hizli) {
    var kaynak = a.f === -1 ? yigin.bar[p] : yigin.h[a.f], x = kaynak.pop(), kirilan = null;
    if (!x) return Promise.resolve();
    if (a.kir) kirilan = yigin.h[a.t].pop();
    (a.t === -2 ? yigin.cik[p] : yigin.h[a.t]).push(x);
    var sure = az ? 0 : hizli ? 300 : 430;
    x.el.style.setProperty('--sure', sure + 'ms');
    x.el.classList.add('ucus'); yerlestir();
    return bekle(sure * 0.72).then(function () {
      if (kirilan) { yigin.bar[1 - p].push(kirilan); kirilan.el.style.setProperty('--sure', '380ms'); kirilan.el.classList.add('ucus', 'kirildi'); yerlestir(); sesCal('kir'); }
      else sesCal('tok');
      return bekle(sure * 0.28 + 40);
    }).then(function () {
      x.el.classList.remove('ucus'); x.el.style.zIndex = '';
      if (a.t === -2) { x.el.classList.add('topla'); setTimeout(function () { x.el.classList.remove('topla'); }, 500); }
      yerlestir();
      if (kirilan) return bekle(330).then(function () { kirilan.el.classList.remove('ucus', 'kirildi'); yerlestir(); });
    });
  }

  /* ---------- zarlar ---------- */
  var ZAR_ACI = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
  function zarYeri(i) {   // i. zarın yeri (yatay ölçüyle); açılış zarında biri rakibin, biri sizin tarafınızda durur
    var sag = G.k + (9 + G.bw) * G.u, sol = G.k + 3 * G.u, ara = G.zs * 0.68;
    if (zarlar.tek) return { x: i === bak ? sag : sol, y: G.LH / 2 };
    var x = zarlar.p === bak ? sag : sol;
    return { x: x + (i ? ara : -ara), y: G.LH / 2 };
  }
  function zarYerlestir() {
    if (!G) return;
    for (var i = 0; i < 2; i++) {
      var e = P['Zar' + i], p = zarYeri(i), s = S(p.x, p.y);
      e.style.transform = 'translate3d(' + (s[0] - G.zs / 2).toFixed(1) + 'px,' + (s[1] - G.zs / 2).toFixed(1) + 'px,0) rotate(' + (i ? 7 : -9) + 'deg)';
    }
  }
  function kupCevir(e, n, don) {
    var k = e.firstChild, a = ZAR_ACI[n];
    if (don && !az) {
      k.style.transition = 'none';
      k.style.transform = 'rotateX(' + (a[0] + 360 * (Math.random() < 0.5 ? 2 : -2)) + 'deg) rotateY(' + (a[1] + 360 * (Math.random() < 0.5 ? -2 : 3)) + 'deg)';
      void k.offsetWidth; k.style.transition = '';
    }
    k.style.transform = 'rotateX(' + a[0] + 'deg) rotateY(' + a[1] + 'deg)';
  }
  // Zarları göster. don: atış canlandırması
  function zarGoster(p, z, don, tek) {
    zarlar = { p: p, zar: z.slice(), tek: !!tek };
    for (var i = 0; i < 2; i++) {
      var e = P['Zar' + i];
      e.classList.remove('sallan', 'bitti'); e.hidden = false;
      if (don && !az) {   // kenardan yuvarlanarak gelsin
        var yer = zarYeri(i), yon = (tek ? i === bak : p === bak) ? 1 : -1, s0 = S(yer.x + yon * G.u * 3.2, yer.y + (i ? 1 : -1) * G.d * 0.8);
        e.style.transition = 'none'; e.style.opacity = '0';
        e.style.transform = 'translate3d(' + (s0[0] - G.zs / 2).toFixed(1) + 'px,' + (s0[1] - G.zs / 2).toFixed(1) + 'px,0) rotate(' + (yon * 160) + 'deg)';
        void e.offsetWidth; e.style.transition = ''; e.style.opacity = '';
      }
      kupCevir(e, z[i], don);
    }
    zarYerlestir();
    if (don) sesCal('zar');
    zarKalan(z[0] === z[1] && !tek ? [z[0], z[0], z[0], z[0]] : z.slice());
  }
  function zarKalan(kalan) {
    if (!zarlar.zar) return;
    var z = zarlar.zar, cift = z[0] === z[1] && !zarlar.tek, k = kalan.slice();
    for (var i = 0; i < 2; i++) {
      var e = P['Zar' + i], adet;
      if (cift) adet = i === 0 ? Math.ceil(kalan.length / 2) : Math.floor(kalan.length / 2);
      else { var j = k.indexOf(z[i]); adet = j >= 0 ? 1 : 0; if (j >= 0) k.splice(j, 1); }
      e.classList.toggle('bitti', !adet);
      e.lastChild.textContent = cift && adet ? '×' + adet : '';
    }
  }
  function zarGizle() { zarlar = { p: -1, zar: null, tek: false }; P.Zar0.hidden = P.Zar1.hidden = true; }

  /* ---------- sunucudan gelen durum ---------- */
  function ilkDizilis() { var n = []; for (var i = 0; i < 24; i++) n.push(0); n[23] = 2; n[12] = 5; n[7] = 3; n[5] = 5; n[0] = -2; n[11] = -5; n[16] = -3; n[18] = -5; return { n: n, bar: [0, 0], cikan: [0, 0] }; }
  function oturt(o) {   // canlandırmasız: ekranı sunucudaki duruma getir
    yerelSil();
    yiginKur(o); gorulen = o.no;
    pul.forEach(function (x) { x.el.classList.remove('ucus', 'kirildi', 'oynar', 'secili', 'topla'); });
    aninda(yerlestir);
    var z = null, i;
    if (o.asama === 'oyna' && o.zar) { zarGoster(o.sira, o.zar, false); zarKalan(o.kalan); }
    else {
      for (i = o.olay.length - 1; i >= 0 && !z; i--) if (o.olay[i].t === 'zar') z = o.olay[i];
      if (z) { zarGoster(z.p, z.zar, false); zarKalan([]); } else zarGizle();
    }
  }
  function yerelSil() { clearTimeout(gonderT); gonderT = 0; yerel = null; secili = null; hedefler = null; gonderildi = false; zarIstendi = false; }
  function olayOynat(e) {
    var o = v.oyun;
    if (e.t === 'acilis') {
      zarGoster(e.p, e.zar, true, true);
      durumYaz('Kim başlayacak? <small>Büyük atan başlar</small>');
      return bekle(1500).then(function () { durumYaz('<b>' + (e.p === bak && oyuncuMu() ? 'SİZ BAŞLIYORSUNUZ' : esc(adi(e.p)) + ' başlıyor') + '</b>'); return bekle(1100); });
    }
    if (e.t === 'zar') {
      zarIstendi = false;
      if (!(e.p === bak && oyuncuMu())) durumYaz(esc(adi(e.p)) + ' oynuyor…' + (oyuncuMu() ? ' <small>Sıra sonra sizde</small>' : ''));
      zarGoster(e.p, e.zar, true);
      return bekle(760);
    }
    if (e.t === 'pas') {
      zarKalan([]);
      var m = e.p === bak && oyuncuMu() ? 'Oynayacak haneniz yok, sıra geçti.' : esc(adi(e.p)) + ' oynayamadı, sıra sizde.';
      durumYaz(m); if (oyuncuMu()) api.toast(m.replace(/&#39;/g, '\''));
      return bekle(1500);
    }
    if (e.t === 'oyna') {
      if (e.p === bak && gonderildi) { gonderildi = false; yerel = null; zarKalan([]); return Promise.resolve(); }   // kendi hamlem, zaten ekranda
      if (yerel && yerel.anlik.length) { yigin = yerel.anlik[0].yigin; yerlestir(); }   // süre doldu, yerime bilgisayar oynadı
      yerelSil();
      var kalan = zarlar.zar && zarlar.zar[0] === zarlar.zar[1] ? [1, 1, 1, 1].map(function () { return zarlar.zar[0]; }) : (zarlar.zar || []).slice();
      return e.adimlar.reduce(function (s, a) {
        return s.then(function () { var j = kalan.indexOf(a.z); if (j >= 0) kalan.splice(j, 1); var c = adimOynat(e.p, a); zarKalan(kalan); return c; }).then(function () { return bekle(110); });
      }, Promise.resolve()).then(function () { zarKalan([]); });
    }
    return Promise.resolve();
  }
  function durumAl() {
    var o = v.oyun, anahtar = v.no + ':' + o.el;
    if (!o.n) return;
    if (anahtar !== mAnahtar) {
      mAnahtar = anahtar; bak = oyuncuMu() ? v.ben : 0;
      var bas = o.olay[0];
      if (bas && (bas.t === 'acilis' || bas.t === 'basla') && o.olay.length <= 3 && !az) {   // oyun yeni başladı: açılışı göster
        oturt({ n: ilkDizilis().n, bar: [0, 0], cikan: [0, 0], no: bas.no - 1, olay: [], asama: 'zar' });
      } else oturt(o);
    } else if ((oyuncuMu() ? v.ben : 0) !== bak) { bak = oyuncuMu() ? v.ben : 0; oturt(o); boyut(); }   // izlerken oturdu: tahta döner
    var yeni = o.olay.filter(function (e) { return e.no > gorulen; });
    if (yeni.length && yeni[0].no !== gorulen + 1) { oturt(o); yeni = []; }
    if (yeni.length) {
      gorulen = yeni[yeni.length - 1].no;
      mesgul++;
      kok.classList.add('mesgul'); ipuclari();
      kuyruk = kuyruk.then(function () { return yeni.reduce(function (s, e) { return s.then(function () { return kok ? olayOynat(e) : null; }); }, Promise.resolve()); })
        .catch(function () { /* yok say */ }).then(function () { mesgul--; });
    }
    kuyruk = kuyruk.then(sonra);
  }
  function sonra() {   // canlandırmalar bitti: ekran sunucuyla aynı mı, sıra kimde?
    if (!kok || !v || !v.oyun || mesgul) return;
    var o = v.oyun;
    if (!o.n || gorulen !== o.no) return;
    kok.classList.remove('mesgul');
    var benOynuyorum = siramMi() && o.asama === 'oyna';
    if (benOynuyorum && (!yerel || yerel.no !== o.no)) { yerelSil(); yerel = { no: o.no, d: T.kopya(o), kalan: o.kalan.slice(), yol: [], anlik: [] }; }
    if (!benOynuyorum && !gonderildi) { if (yerel) yerelSil(); }
    if (!(yerel && yerel.yol.length) && !gonderildi && !tahtaAyni(o)) oturt(o);
    arayuz();
  }

  /* ---------- kendi hamlem ---------- */
  function kaynakBul() {
    kaynaklar = {};
    if (!yerel || gonderT || gonderildi) return;
    T.ilkAdimlar(yerel.d, bak, yerel.kalan).forEach(function (a) { kaynaklar[a.r] = 1; });
  }
  // r hanesindeki pulun gidebileceği yerler: { hane (-1 toplama): [adımlar] }
  function hedefBul(r) {
    var sonuc = {};
    (function git(d, kalan, rr, yol) {
      T.ilkAdimlar(d, bak, kalan).forEach(function (a) {
        if (a.r !== rr) return;
        var y = T.kopya(d); T.uygula(y, bak, a.r, a.z);
        var t = a.r - a.z, k2 = kalan.slice(), yeni = yol.concat([a]), an = t < 0 ? -1 : t;
        k2.splice(k2.indexOf(a.z), 1);
        if (!sonuc[an] || sonuc[an].length > yeni.length) sonuc[an] = yeni;
        if (t >= 0 && k2.length && y.bar[bak] === 0) git(y, k2, t, yeni);
      });
    })(yerel.d, yerel.kalan, r, []);
    return sonuc;
  }
  function sec(r) { secili = r; hedefler = r == null ? null : hedefBul(r); }
  function yolOyna(yol) {
    secili = null; hedefler = null; mesgul++; kok.classList.add('mesgul'); ipuclari();
    kuyruk = kuyruk.then(function () {
      return yol.reduce(function (s, a) {
        return s.then(function () {
          if (!yerel) return;
          yerel.anlik.push({ d: T.kopya(yerel.d), kalan: yerel.kalan.slice(), yigin: yiginKopya() });
          var kayit = T.uygula(yerel.d, bak, a.r, a.z);
          yerel.kalan.splice(yerel.kalan.indexOf(a.z), 1); yerel.yol.push([kayit.f, a.z]);
          zarKalan(yerel.kalan);
          return adimOynat(bak, kayit, true);
        });
      }, Promise.resolve());
    }).catch(function () { /* yok say */ }).then(function () {
      mesgul--; if (!mesgul && kok) kok.classList.remove('mesgul');
      if (yerel && !T.ilkAdimlar(yerel.d, bak, yerel.kalan).length) { clearTimeout(gonderT); gonderT = setTimeout(gonder, az ? 500 : 1000); }
      arayuz();
    });
  }
  function gonder() {
    gonderT = 0;
    if (!yerel || !yerel.yol.length || gonderildi) return;
    gonderildi = true; arayuz();
    api.hamle({ islem: 'kart', t: 'oyna', b: yerel.yol });
  }
  function geriAl() {
    if (!yerel || !yerel.anlik.length || gonderildi || mesgul) return;
    clearTimeout(gonderT); gonderT = 0;
    var a = yerel.anlik.pop();
    yerel.d = a.d; yerel.kalan = a.kalan; yigin = a.yigin; yerel.yol.pop();
    secili = null; hedefler = null;
    yerlestir(); zarKalan(yerel.kalan); arayuz();
  }
  function zarAt() {
    var o = v.oyun;
    if (!siramMi() || o.asama !== 'zar' || zarIstendi || mesgul) return;
    zarIstendi = true;
    if (!az && zarlar.zar) { zarlar.p = bak; zarlar.tek = false; P.Zar0.classList.add('sallan'); P.Zar1.classList.add('sallan'); P.Zar0.classList.remove('bitti'); P.Zar1.classList.remove('bitti'); P.Zar0.lastChild.textContent = P.Zar1.lastChild.textContent = ''; zarYerlestir(); }
    arayuz();
    api.hamle({ islem: 'kart', t: 'zar' });
  }

  /* ---------- dokunma ve sürükleme ---------- */
  function haneDokun(r) {
    if (!yerel || mesgul || gonderildi || gonderT) return;
    if (secili != null && hedefler && hedefler[r]) { yolOyna(hedefler[r]); return; }
    if (r === -1) return;
    if (!kaynaklar[r]) { if (secili != null && yerel.d.bar[bak] === 0) { sec(null); ipuclari(); } return; }
    if (secili === r && yerel.d.bar[bak] === 0) { sec(null); ipuclari(); return; }
    sec(r);
    var h = Object.keys(hedefler);
    if (h.length === 1) { yolOyna(hedefler[h[0]]); return; }   // tek gidecek yeri var: hemen oyna
    ipuclari(); durumGuncelle();
  }
  function tikla(e) {
    if (Date.now() - surBitti < 400) return;
    var b = e.target.closest('[data-tv]');
    if (b) {
      var n = b.getAttribute('data-tv');
      if (n === 'zar') zarAt(); else if (n === 'geri') geriAl();
      else if (n === 'ses') { sesAcik = !sesAcik; try { localStorage.setItem(SES_K, sesAcik ? '1' : '0'); } catch (x) { /* yok */ } kisiler(); if (sesAcik) sesCal('tok'); }
      return;
    }
    if (!P.Tahta.contains(e.target) || !v || !v.oyun) return;
    if (siramMi() && v.oyun.asama === 'zar') { zarAt(); return; }   // tahtaya dokunmak da zar atar
    var a = e.target.closest('.tv-alan'); if (a) haneDokun(+a.getAttribute('data-r'));
  }
  function ustPul(r) { var l = r === 24 ? yigin.bar[bak] : yigin.h[goz(r)]; return l[l.length - 1]; }
  function surBasla(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var a = e.target.closest && e.target.closest('.tv-alan'); if (!a || !yerel || mesgul || gonderildi || gonderT) return;
    var r = +a.getAttribute('data-r'); if (!kaynaklar[r]) return;
    sur = { r: r, x0: e.clientX, y0: e.clientY, basladi: false, pul: null, id: e.pointerId };
  }
  document.addEventListener('pointermove', function (e) {
    if (!sur || e.pointerId !== sur.id) return;
    if (!sur.basladi) {
      if (Math.abs(e.clientX - sur.x0) + Math.abs(e.clientY - sur.y0) < 10) return;
      sur.basladi = true; sec(sur.r); sur.pul = null; ipuclari();
      sur.pul = ustPul(sur.r); sur.pul.el.classList.add('suruk');
      sur.kutu = P.Tahta.getBoundingClientRect();
    }
    e.preventDefault();
    sur.pul.el.style.transform = 'translate3d(' + (e.clientX - sur.kutu.left - G.d / 2) + 'px,' + (e.clientY - sur.kutu.top - G.d * 0.8) + 'px,0)';
  }, { passive: false });
  function surBit(e, iptal) {
    if (!sur || (e && e.pointerId !== sur.id)) return;
    var s = sur; sur = null;
    if (!s.basladi) return;
    surBitti = Date.now();
    s.pul.el.classList.remove('suruk');
    var hedef = null;
    if (!iptal && hedefler) {   // bırakılan yere en yakın yeşil hane
      var x = e.clientX - s.kutu.left, y = e.clientY - s.kutu.top, en = G.u * 1.6;
      Object.keys(hedefler).forEach(function (k) {
        var m = hedefYeri(+k), q = S(m.x, m.y), u = Math.abs(G.dik ? q[1] - y : q[0] - x), dik = Math.abs(G.dik ? q[0] - x : q[1] - y);
        if (u < G.u * 0.75 && dik < G.ih * 0.3 && u < en) { en = u; hedef = +k; }
      });
    }
    if (hedef != null) yolOyna(hedefler[hedef]);
    else { yerlestir(); ipuclari(); }
  }
  document.addEventListener('pointerup', function (e) { surBit(e, false); });
  document.addEventListener('pointercancel', function (e) { surBit(e, true); });

  /* ---------- ekrandaki yazılar, ipuçları ---------- */
  function hedefYeri(t) {
    if (t === -1) { var n0 = yigin.cik[bak].length; return konum('cik', bak, n0, n0 + 1); }
    var l = yigin.h[goz(t)], benimki = l.length && l[0].renk === bak, n = benimki ? l.length : 0;
    var m = konum('h', t, n, Math.max(n, 1) > 5 ? n + 1 : 5), orta = G.LH / 2;   // yığının hemen ucunda; tahtanın ortasını geçmesin
    m.y = t >= 12 ? Math.min(m.y, orta - G.d * 0.52) : Math.max(m.y, orta + G.d * 0.52);
    return m;
  }
  function ipuclari() {
    if (!yigin || !G) return;
    var i, h = '';
    for (i = 0; i < 30; i++) pul[i].el.classList.remove('oynar', 'secili');
    kaynakBul();
    var acik = !!yerel && !mesgul && !gonderildi && !gonderT;
    if (acik && secili == null) {   // kırık pul ya da tek oynanabilir pul kendiliğinden seçilir
      var ks = Object.keys(kaynaklar);
      if (ks.length === 1) sec(+ks[0]);
    }
    if (acik) {
      Object.keys(kaynaklar).forEach(function (r) { var x = ustPul(+r); if (x) x.el.classList.add('oynar'); });
      if (secili != null) {
        var sp = ustPul(secili); if (sp) sp.el.classList.add('secili');
        Object.keys(hedefler || {}).forEach(function (k) {
          var t = +k, m = hedefYeri(t), s = S(m.x, m.y), kir = t >= 0 && T.onun(yerel.d, bak, t) === 1;
          h += '<i class="tv-hedef' + (t === -1 ? ' cik' : '') + (kir ? ' kir' : '') + '" style="transform:translate3d(' + (s[0] - G.d / 2).toFixed(1) + 'px,' + (s[1] - G.d / 2).toFixed(1) + 'px,0)"></i>';
        });
      }
    }
    P.Hedef.innerHTML = h;
    var al = P.Alan.children;
    for (i = 0; i < 26; i++) { var r = +al[i].getAttribute('data-r'); al[i].classList.toggle('hedef', acik && secili != null && !!(hedefler && hedefler[r])); }
  }
  function durumYaz(m) { if (P.Durum.innerHTML !== m) P.Durum.innerHTML = m; }
  function sureCubugu() { return '<i class="ok2-sure"><i id="okSure' + v.oyun.sira + '"></i></i>'; }
  function durumGuncelle() {
    var o = v.oyun, m, btn = '', sirada = false;
    if (o.bitti) m = 'Oyun bitti';
    else if (!oyuncuMu() || o.sira !== v.ben) m = esc(adi(o.sira)) + (o.asama === 'zar' ? ' zar atıyor…' : ' oynuyor…') + (oyuncuMu() ? ' <small>Sıra sonra sizde</small>' : '');
    else if (o.asama === 'zar') {
      sirada = true;
      if (zarIstendi) m = 'Zar atılıyor…';
      else { m = '<b>SIRA SİZDE</b> Zar atın'; btn = '<span data-tv="zar" class="tv-b-zar">ZAR AT</span>'; }
    } else if (gonderildi || gonderT) { m = 'Hamleniz gönderiliyor…'; if (gonderT) btn = '<span data-tv="geri">Geri al</span>'; }
    else {
      sirada = true;
      var kirik = yerel && yerel.d.bar[bak] > 0, topla = hedefler && hedefler[-1];
      m = '<b>SIRA SİZDE</b> ' + (secili != null ? (kirik ? 'Kırık pulunuzu yeşil haneye sokun' : topla && Object.keys(hedefler).length === 1 ? 'Pulu toplamak için sağdaki cebe dokunun' : 'Yeşil yanan haneye dokunun') : 'Parlayan bir pula dokunun');
      if (yerel && yerel.yol.length) btn = '<span data-tv="geri">Geri al</span>';
    }
    if (sirada && !v.koltuk[v.ben].uzakta) m += sureCubugu();
    durumYaz(m);
    P.Durum.classList.toggle('sirada', sirada);
    kok.classList.toggle('sirada', sirada);
    P.Btn.hidden = !btn; if (btn) { var g = /data-tv="(\w+)"/.exec(btn)[1]; P.Btn.setAttribute('data-tv', g); P.Btn.className = 'tv-btn' + (g === 'zar' ? ' zar' : ''); P.Btn.textContent = g === 'zar' ? 'ZAR AT' : 'Geri al'; }
  }
  function kisi(i, ben) {
    var o = v.oyun, s = v.koltuk[i] || {}, d = yerel && i === bak ? yerel.d : o, sirada = !o.bitti && o.sira === i;
    var alt = [];
    if (s.bot) alt.push('bilgisayar'); else if (s.uzakta) alt.push('uzakta');
    if (T) alt.push('kalan ' + T.pip(d, i));
    if (d.bar[i]) alt.push('<em>' + d.bar[i] + ' kırık</em>');
    return '<span class="tv-renk r' + i + '"></span><div class="ok3-ad"><b>' + esc(s.ad || 'Boş') + (ben && oyuncuMu() ? ' <small>(siz)</small>' : '') + '</b><small>' + alt.join(' · ') + '</small></div>' +
      '<span class="tv-sayi" title="Sayı">' + o.puan[i] + '<small>/' + o.hedef + '</small></span>' +
      (ben ? '' : '<button type="button" class="tv-ses" data-tv="ses" aria-label="' + (sesAcik ? 'Sesi kapat' : 'Sesi aç') + '">' + (sesAcik ? '🔊' : '🔇') + '</button>') +
      (sirada && !ben && !s.bot && !s.uzakta ? sureCubugu() : '');
  }
  function kisiler() {
    var o = v.oyun, r = 1 - bak;
    P.Rakip.innerHTML = kisi(r, false); P.Rakip.classList.toggle('sirada', !o.bitti && o.sira === r);
    P.Ben.innerHTML = kisi(bak, true); P.Ben.classList.toggle('sirada', !o.bitti && o.sira === bak);
  }
  function ekCiz() {
    var o = v.oyun, h = '';
    if (oyuncuMu() && v.koltuk[v.ben] && v.koltuk[v.ben].uzakta) h += '<div class="ok-uzakta"><p>Süreniz iki kez doldu, yerinize bilgisayar oynuyor.</p><button type="button" class="btn" data-ok="dondum">Yeniden ben oynayayım</button></div>';
    if (v.bekliyor) h += '<p class="ok-not">Masada oyuncu kalmadı; oyun bekliyor.</p>';
    if (o.bitti) {
      var s = o.bitti, benK = oyuncuMu() && s.kazanan === v.ben, mac = o.oyunBitti;
      h += '<div class="ok-sonuc tv-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in"><div class="tv-kupa' + (benK ? ' ben' : '') + '">' + (mac ? '🏆' : s.mars ? '🎲🎲' : '🎲') + '</div>' +
        '<h2>' + (mac ? (benK ? 'Maçı kazandınız!' : 'Maçı ' + esc(adi(s.kazanan)) + ' kazandı') : benK ? 'Oyunu aldınız!' : 'Oyunu ' + esc(adi(s.kazanan)) + ' aldı') + '</h2>' +
        '<p>' + (s.mars ? '<b>Mars!</b> 2 sayı' : '1 sayı') + '</p>' +
        '<table class="ok-puan"><tbody>' + [0, 1].map(function (i) { return '<tr' + (i === v.ben ? ' class="ben"' : '') + '><td>' + esc(adi(i)) + '</td><td>' + o.puan[i] + ' sayı</td></tr>'; }).join('') + '</tbody></table>' +
        '<p class="ok-not">' + (mac ? 'Yeni maç birazdan başlar.' : o.hedef + ' sayıya ulaşan maçı kazanır.') + '</p><p class="ok-not" id="okSonraki"></p></div></div>';
    }
    if (P.Ek._h !== h) { P.Ek.innerHTML = h; P.Ek._h = h; }
  }
  function arayuz() {
    if (!kok || !v || !v.oyun || !v.oyun.n) return;
    kisiler(); ipuclari(); durumGuncelle(); ekCiz();
  }

  /* ---------- giriş ---------- */
  function kuralYukle() {
    if (!tYuk) tYuk = new Promise(function (ok, red) {
      try { new Function('u', 'return import(u)')(new URL('supabase/functions/okey/tavla.mjs?v=' + api.surum, location.href).href).then(ok, red); } catch (e) { red(e); }
    }).then(function (m) { T = m; });
    return tYuk;
  }
  function ciz(yuva, vv, a) {
    api = a; v = vv;
    if (!yuva || !v.oyun) return;
    if (!T) {
      if (!yuva.firstChild) yuva.innerHTML = '<p class="muted">Tavla açılıyor…</p>';
      kuralYukle().then(function () { var y = document.getElementById('tavlaKutu'); if (y && v) ciz(y, v, api); },
        function () { tYuk = null; var y = document.getElementById('tavlaKutu'); if (y) y.innerHTML = '<p class="m-err">Tavla açılamadı. Tarayıcınızı güncelleyip sayfayı yenileyin.</p>'; });
      return;
    }
    if (!kok) kur();
    if (kok.parentNode !== yuva) { yuva.innerHTML = ''; yuva.appendChild(kok); G = null; }
    kok.classList.toggle('izleyen', !oyuncuMu());
    if (!G) { bak = oyuncuMu() ? v.ben : 0; if (!olc()) { requestAnimationFrame(function () { if (kok && kok.isConnected && v) ciz(yuva, v, api); }); return; } if (!yigin) yiginKur(v.oyun.n ? v.oyun : ilkDizilis()); boyut(); }
    kisiler();
    durumAl();
  }
  window.CD_TAVLA = {
    ciz: ciz,
    hataSonrasi: function () { if (v && v.oyun) { mAnahtar = ''; zarIstendi = false; gonderildi = false; } },   // hamle kabul edilmedi: sıradaki durum ekranı baştan kurar
    kapat: function () { yerelSil(); mAnahtar = ''; gorulen = 0; v = null; if (kok && kok.parentNode) kok.parentNode.removeChild(kok); G = null; kuyruk = Promise.resolve(); mesgul = 0; }
  };
})();
