/* Oyun Odası (eski adı Köy Kahvesi) · oyun masaları (#/oyun lobi, #/oyun/57 masa; eski #/okey adresleri de açılır).
   Bu dosya yalnız oyun sayfası açılınca indirilir (app.js: okeyAc).

   Hazır masa yoktur: oyuncu "Yeni masa aç" der, oyunu seçer (okey, 101, pişti, batak, king, briç, tavla; tavla ekranı tavla.js'te); sunucu yeni masa numarası verir.
   Masada "WhatsApp ile çağır" / "Bağlantıyı paylaş" ile arkadaş davet edilir ya da "Bilgisayarla başla" ile boş yerlere bot oturur.
   Sonradan gelen arkadaş bilgisayarın yerine geçer. Lobide açık masalar (oyun, oyuncular, boş yer) görünür; isteyen katılır ya da izler.
   Masanın içinde sohbet vardır (kahve.js: CD_KAHVE.masaAc; üstteki "Sohbet" düğmesi). Aynı süzgeç ve yönetim kuralları geçerlidir.

   Hakem sunucudadır (supabase/functions/okey): taşları o dağıtır, hamleleri o denetler; tarayıcıya yalnız kendi eliniz gelir.
   Oyuncu adı sohbetteki takma addır (aynı jeton: localStorage 'cd-kahve').
   Masada bir şey değişince Realtime "okey" kanalına haber gelir, sayfa durumu yeniden sorar; bağlantı yoksa birkaç saniyede bir sorar.
   Istaka (taşların sırası) yalnız bu telefonda tutulur (localStorage 'cd-okey-istaka').

   Amaç: kural bilmeyen biri de oynayabilsin.
    * Ekranda her an yapılacak tek iş yazar ("Ortadan taş çekin", "Bir taş seçip AT'a basın") ve tek büyük düğme vardır.
    * Tarayıcı sunucunun kural dosyalarını (motor.mjs, motor101.mjs) yükler: el bitebiliyorsa yeşil "BİTİR", 101'de açılabiliyorsa
      "Elimi aç (121)" kendiliğinden çıkar; perleri program seçer. Kullanılamayacak yerdeki taş alınamaz. Karar yine sunucudadır.
    * Taşlar parmakla sürüklenir: ıstakada yer değiştirir, "Buraya at"a bırakılınca atılır, 101'de pere bırakılınca işlenir.
    * Masa açan kişi "Bilgisayarla başla"ya basınca boş yerlere bilgisayar oturur, oyun hemen başlar.
    * Okey masası (site.css: ok3-*): oyuncular masanın kenarında, atılan taşlar köşelerde durur; altta soldan alınır, sağa atılır,
      sıra bilgisi ikisinin arasındadır. Telefonda masa ekranı doldurur, site alt bilgisi masadayken gizlenir. */
(function () {
  'use strict';
  var C = window.CD, esc = C.esc;
  var URL_ = C.MEYDAN.url.replace('/rest/v1', '/functions/v1/okey');
  var K = 'cd-kahve', IK = 'cd-okey-istaka', HK = 'cd-okey-hemen', KAHVE_JS = 'kahve.js?v=20261208e1', KONU = 'realtime:okey', SURUM = '20261208e1';
  var RENK = ['sari', 'mavi', 'siyah', 'kirmizi'], RENK_AD = ['Sarı', 'Mavi', 'Siyah', 'Kırmızı'], ISARET = ['●', '■', '▲', '◆'];
  var YER = 26;   // ıstakada 2 sıra × 13 yer (101'de 2 × 16)
  var M = null, Y101 = null, motorYuk = false;   // kural dosyaları (yalnız yardım için)
  var kutu = null, masaNo = 0, v = null, secili = null, istaka = null, yuk = false, tekrarIste = false, zam = 0, sayT = 0, ben = null;
  var cezaOnay = null, dizSira = 0, puanAcik = false, gonderiliyor = false, yeniTas = {}, oncekiEl = null, oncekiAtilan = null, plan = null, toastT = 0;
  var ws = null, sira = 0, katil = '', nabiz = 0, wsT = 0, deneme = 0, acik = false;
  var istekNo = 0, uygulanan = 0, hamleUcus = 0, sonImza = '', hataSay = 0, hazir = null;   // cevap sırası, bağlantı durumu
  var parmak = 0, bekleyen = null, kilit = null;   // parmak ekrandayken ekran yeniden çizilmez (dokunuş boşa gitmesin)

  function $(id) { return document.getElementById(id); }
  function kimlik() { try { var j = JSON.parse(localStorage.getItem(K) || 'null'); return j && j.jeton ? j : null; } catch (e) { return null; } }
  function kaydet(j) { try { localStorage.setItem(K, JSON.stringify(j)); } catch (e) { /* yok say */ } }
  /* Sunucuya istek. Hız için üç şey:
     - Hakem, veritabanının olduğu bölgede (eu-west-1) çalıştırılır: her hamlede veritabanına 2-3 kez gidilir, uzak bölgede bu yarım saniyeyi buluyordu.
       O bölge cevap vermezse 5 dakika boyunca en yakın bölge kullanılır (Supabase: "Regional Invocations", forceFunctionRegion).
     - İstek "yalın" gider (text/plain, özel başlık yok): tarayıcı her hamleden önce ayrıca izin sorusu (OPTIONS) göndermez.
     - 10 saniyede cevap gelmezse istek kesilir; yoksa zayıf internette oyun "Bekleyin…"de takılı kalırdı. */
  var BOLGE = 'eu-west-1', bolgesiz = 0, ISTEK_SURE = 10000;
  function istek(body) {
    var b = ben || kimlik(); if (b) body.jeton = b.jeton;
    var bolgeli = Date.now() > bolgesiz, kesici = window.AbortController ? new AbortController() : null;
    var st = setTimeout(function () { if (kesici) kesici.abort(); }, ISTEK_SURE);
    var kaydir = function () { if (bolgeli) bolgesiz = Date.now() + 300000; };
    return fetch(URL_ + (bolgeli ? '?forceFunctionRegion=' + BOLGE : ''), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body), cache: 'no-store', signal: kesici ? kesici.signal : undefined })
      .catch(function () { clearTimeout(st); if (navigator.onLine !== false) kaydir(); throw { status: 'net' }; })
      .then(function (r) {
        clearTimeout(st); if (r.status >= 500) kaydir();
        return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw { status: r.status, hata: j && j.hata }; return j; });
      });
  }
  function duz(a) { return [].concat.apply([], a); }
  var TUR_AD = { duz: 'Düz okey', '101': '101 okey', pisti: 'Pişti', bric: 'Briç', batak: 'Batak', king: 'King', tavla: 'Tavla' }, KART_TUR = { pisti: 1, bric: 1, batak: 1, king: 1, tavla: 1 };
  function turAdi(t) { return TUR_AD[t] || 'Düz okey'; }
  function kartMi() { return !!(v && KART_TUR[v.tur]); }
  var kartYuk = null, tavlaYuk = null;
  function kartCiz() {   // pişti / briç ekranı kart.js'te
    var ac = function () { var e = $('kartKutu'); if (e && window.CD_KART) window.CD_KART.ciz(e, v, { hamle: hamle, adi: adi, toast: toast }); sayacKur(); };
    if (window.CD_KART) { ac(); return; }
    if (!kartYuk) kartYuk = new Promise(function (ok, red) { var s = document.createElement('script'); s.src = new URL('kart.js?v=' + SURUM, location.href).href; s.onload = ok; s.onerror = function () { kartYuk = null; red(); }; document.head.appendChild(s); });
    kartYuk.then(ac, function () { var e = $('kartKutu'); if (e) e.innerHTML = '<p class="m-err">Kartlar açılamadı. Sayfayı yenileyin.</p>'; });
  }
  function tavlaMi() { return !!(v && v.tur === 'tavla'); }
  function tavlaCiz() {   // tavla ekranı tavla.js'te; tahta kalıcıdır (pullar yer değiştirirken yeniden çizilmez)
    var ac = function () { var e = $('tavlaKutu'); if (e && window.CD_TAVLA && v && v.oyun) window.CD_TAVLA.ciz(e, v, { hamle: hamle, adi: adi, toast: toast, surum: SURUM }); sayacKur(); };
    if (window.CD_TAVLA) { ac(); return; }
    if (!tavlaYuk) tavlaYuk = new Promise(function (ok, red) { var s = document.createElement('script'); s.src = new URL('tavla.js?v=' + SURUM, location.href).href; s.onload = ok; s.onerror = function () { tavlaYuk = null; red(); }; document.head.appendChild(s); });
    tavlaYuk.then(ac, function () { var e = $('tavlaKutu'); if (e) e.innerHTML = '<p class="m-err">Tavla açılamadı. Sayfayı yenileyin.</p>'; });
  }
  function adi(i) { return (v && v.koltuk[i] || {}).ad || ''; }
  function motorYukle() {   // sunucunun kural dosyaları; yüklenemezse yardımsız devam (karar yine sunucuda)
    if (motorYuk) return; motorYuk = true;
    try {
      var imp = new Function('u', 'return import(u)'), kok = new URL('supabase/functions/okey/', location.href).href;
      imp(kok + 'motor.mjs').then(function (m) { M = m; if (v) cizEl(); }).catch(function () { /* yok */ });
      imp(kok + 'motor101.mjs?v=' + SURUM).then(function (m) { Y101 = m; if (v) { istakaYukle(); cizEl(); } }).catch(function () { /* yok */ });
    } catch (e) { /* eski tarayıcı */ }
  }
  function toast(m, uzun) {
    var t = $('okToast'); if (!t) { t = document.createElement('div'); t.id = 'okToast'; t.className = 'ok2-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = m; t.classList.add('acik'); clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('acik'); }, uzun ? 5000 : 3200);
  }
  /* ---------- ses: gerçek kayıtlar (ses/oyun.mp3; Kenney, CC0; ayrıntı ses/KAYNAK.md) ----------
     Bütün sesler tek küçük dosyada arka arkaya durur (SES_YER: [başlangıç sn, süre sn]). Dosya masa açılınca iner ve çözülür;
     ilk dokunuşta ses açılır (iPhone kuralı), sonra her ses gecikmesiz çalar. Aç/kapa ayarı bütün oyunlarda ortaktır. */
  var SES_K = 'cd-tavla-ses', SES_DOSYA = 'ses/oyun.mp3?v=1', SES_ILK = 0.1;
  var SES_YER = {"zar":[[0.1,0.3675],[0.5875,0.5708],[1.2783,0.5947]],"tok":[[1.9929,0.178],[2.291,0.135],[2.546,0.1601]],"kir":[[2.8261,0.2756],[3.2218,0.2717]],"tas":[[3.6134,0.1241],[3.8576,0.1496],[4.1272,0.1873]],"cek":[[4.4345,0.1277],[4.6822,0.1494]],"karistir":[[4.9516,0.8337]],"kart":[[5.9053,0.4259],[6.4512,0.2917],[6.8629,0.4717],[7.4546,0.5852]],"topla":[[8.1598,0.676],[8.9558,0.562]],"dagit":[[9.6377,1.5]],"sira":[[11.2577,0.3315]]};
  var SES_GUC = { zar: 0.9, tok: 1, kir: 1, tas: 0.75, cek: 0.5, karistir: 0.6, kart: 0.9, topla: 0.6, dagit: 0.55, sira: 0.9 };
  var ses = null, sesTampon = null, sesYuk = null, sesKayma = 0, sesDeneme = 0, sesAcik = true, sesSon = {};
  try { sesAcik = localStorage.getItem(SES_K) !== '0'; } catch (e) { /* yok */ }
  function sesHazirla() {   // dosyayı indir ve çöz (bir kez); olmazsa sonraki dokunuşta yeniden dener
    if (sesYuk || sesTampon || !sesAcik || sesDeneme >= 4) return;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC || !window.fetch) return;
    try { ses = ses || new AC(); } catch (e) { return; }
    sesDeneme++;
    sesYuk = fetch(new URL(SES_DOSYA, location.href).href).then(function (r) { if (!r.ok) throw new Error('ses'); return r.arrayBuffer(); })
      .then(function (ab) { return new Promise(function (ok, red) { var p = ses.decodeAudioData(ab, ok, red); if (p && p.catch) p.catch(red); }); })
      .then(function (t) {
        // MP3 çözücüler başa birkaç milisaniye boşluk ekleyebilir: ilk sesin gerçek yerini bulup hepsini ona göre kaydır
        var d = t.getChannelData(0), n = Math.min(d.length, Math.round(t.sampleRate * 0.5)), i = 0;
        while (i < n && Math.abs(d[i]) < 0.02) i++;
        var k = i / t.sampleRate - SES_ILK - 0.002;
        sesKayma = i < n && k > -0.03 && k < 0.09 ? k : 0;
        sesTampon = t; sesYuk = null;
      }).catch(function () { sesYuk = null; });
  }
  function sesUyandir() {   // dokunuşla çağrılır: tarayıcı sesi ancak kullanıcı dokununca açar
    if (!sesAcik) return;
    sesHazirla();
    try { if (ses && ses.state !== 'running') ses.resume(); } catch (e) { /* yok say */ }
  }
  function sesBas(ad, gec) {
    var l = SES_YER[ad]; if (!l) return;
    var i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === sesSon[ad]) i = (i + 1) % l.length;
    sesSon[ad] = i;
    var s = ses.createBufferSource(), g = ses.createGain();
    s.buffer = sesTampon;
    if (l[i][1] < 0.7 && ad !== 'sira') s.playbackRate.value = 0.96 + Math.random() * 0.08;   // her vuruş bir öncekinden azıcık farklı
    g.gain.value = SES_GUC[ad] || 0.8;
    s.connect(g); g.connect(ses.destination);
    s.start(ses.currentTime + (gec || 0), Math.max(0, l[i][0] + sesKayma), l[i][1]);
  }
  // ad: zar, tok, kir (tavla) · tas, cek, karistir (okey) · kart, topla, dagit (kart oyunları) · sira. gec: kaç saniye sonra
  function sesCal(ad, gec) {
    if (!sesAcik) return;
    try {
      if (!sesTampon || !ses) { sesHazirla(); return; }
      if (ses.state === 'running') { sesBas(ad, gec); return; }
      // ses henüz açılmamış (dokunuş bekliyor): hemen açılırsa çal, geç açılırsa bayat sesi çalma
      var t0 = Date.now(), p = ses.resume();
      if (p && p.then) p.then(function () { if (ses.state === 'running' && Date.now() - t0 < 300) sesBas(ad, gec); }).catch(function () { /* yok say */ });
    } catch (e) { /* yok say */ }
  }
  function sesAyarla(acik) {
    sesAcik = !!acik;
    try { localStorage.setItem(SES_K, sesAcik ? '1' : '0'); } catch (e) { /* yok */ }
    if (sesAcik) { sesDeneme = 0; sesUyandir(); }
  }
  window.CD_SES = { cal: sesCal, acik: function () { return sesAcik; }, ayarla: sesAyarla };
  function siraSesi() {   // sıra size gelince: titreşim ve iki kısa tık
    try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) { /* yok say */ }
    sesCal('sira', 0.3);   // rakibin hamle sesinin hemen ardından
  }
  // Başkalarının hamlesinin sesi: yeni durumla öncekini karşılaştırır (kendi hamlenizin sesi dokunduğunuz an çalar)
  function olaySesi(e, o) {
    if (!sesAcik || !o || tavlaMi()) return;
    e = e || {};   // tavla kendi olay listesinden çalar (tavla.js)
    if (o.el !== e.el) { if (o.el) sesCal(kartMi() ? 'dagit' : 'karistir'); return; }
    if (!o.el) return;
    var kimdi = e.oynayan != null ? e.oynayan : e.sira, bendim = kimdi === v.ben;
    if (kartMi()) {
      var say = function (x) { return x.levye ? x.levye.length : x.yerSayi != null ? x.yerSayi : -1; };
      var a = say(e), b = say(o); if (a < 0 || b < 0 || a === b) return;
      if (b > a) { if (!bendim || b - a > 1) sesCal('kart'); return; }
      if (!bendim) sesCal('kart');
      sesCal('topla', 0.28);
      return;
    }
    if (!o.atilan || !e.atilan) return;
    for (var i = 0; i < o.atilan.length; i++) {
      var y = o.atilan[i] || [], es = e.atilan[i] || [];
      if (i !== v.ben && y.length && y.length >= es.length && (y.length > es.length || y[y.length - 1] !== es[es.length - 1])) { sesCal('tas'); return; }
    }
  }

  /* ---------- taş ---------- */
  function renkNo(t) { return t >= 104 ? -1 : Math.floor(t / 26); }
  function sayiNo(t) { return t >= 104 ? 0 : (t % 13) + 1; }
  function okeyBilgi() { if (!v || !v.oyun || v.oyun.gosterge == null) return null; var g = v.oyun.gosterge; return { r: renkNo(g), s: sayiNo(g) % 13 + 1 }; }
  function okeyMi(t) { var o = okeyBilgi(); return !!o && t < 104 && renkNo(t) === o.r && sayiNo(t) === o.s; }
  function tasHtml(t, ek) {
    if (t == null) return '';
    if (t >= 104) return '<span class="ok-tas sahte' + (ek || '') + '" data-t="' + t + '"><b>✿</b><small>sahte</small></span>';
    var r = renkNo(t), s = sayiNo(t);
    return '<span class="ok-tas r-' + RENK[r] + (okeyMi(t) ? ' joker' : '') + (ek || '') + '" data-t="' + t + '" aria-label="' + RENK_AD[r] + ' ' + s + (okeyMi(t) ? ', okey' : '') + '"><b>' + s + '</b><small>' + ISARET[r] + '</small></span>';
  }
  function yuzMu() { return !!(v && v.oyun && v.oyun.tur === '101'); }

  /* ---------- ıstaka (yalnız bu telefonda) ---------- */
  function istakaYukle() {
    var el = v && v.oyun && v.oyun.elim; if (!el) { istaka = null; return; }
    YER = yuzMu() ? 32 : 26;
    var anahtar = masaNo + ':' + v.oyun.tur + ':' + v.oyun.el + ':' + (v.oyun.gosterge), kayit = null;
    try { kayit = JSON.parse(localStorage.getItem(IK) || 'null'); } catch (e) { /* yok say */ }
    if (!istaka || istaka.a !== anahtar) istaka = kayit && kayit.a === anahtar ? kayit : { a: anahtar, yer: [] };
    var yer = istaka.yer, var_ = {};
    while (yer.length < YER) yer.push(null);
    el.forEach(function (t) { var_[t] = 1; });
    for (var i = 0; i < YER; i++) if (yer[i] != null && !var_[yer[i]]) yer[i] = null;   // atılan / indirilen taş
    var gor = gorunen();   // görünmeyen sırada taş kalmasın
    for (var q = gor; q < YER; q++) if (yer[q] != null) { var bos = yer.indexOf(null); if (bos >= 0 && bos < gor) { yer[bos] = yer[q]; yer[q] = null; } }
    var konan = {}; yer.forEach(function (t) { if (t != null) konan[t] = 1; });
    var yeni = el.filter(function (t) { return !konan[t]; });
    if (yeni.length === el.length) { diz(0, true); return; }   // yeni el: kendiliğinden diz
    // yeni gelen taş (çekilen) en sağdaki boş yere: gözden kaçmasın
    yeni.forEach(function (t) { for (var i = gor - 1; i >= 0; i--) if (yer[i] == null) { yer[i] = t; return; } });
    istakaKaydet();
  }
  // 101, dik telefon: ıstakanın 3 sırası (24 yer) görünür; 22 taş sığar, ekran kaymaz
  function gorunen() { return YER === 32 && window.matchMedia && matchMedia('(max-width:600px) and (orientation:portrait)').matches ? 24 : YER; }
  function istakaKaydet() { try { localStorage.setItem(IK, JSON.stringify(istaka)); } catch (e) { /* yok say */ } }
  function sirala(dizi, cift) {
    var o = okeyBilgi();
    function anah(t) { if (okeyMi(t)) return 999; var r = t >= 104 ? o.r : renkNo(t), s = t >= 104 ? o.s : sayiNo(t); return cift ? s * 10 + r : r * 20 + s; }
    return dizi.slice().sort(function (a, b) { return anah(a) - anah(b); });
  }
  function sutun() {   // ıstakanın ekranda kaç sütun olduğu (dik telefonda az)
    var e = document.querySelector('.ok-istaka');
    if (e) { var n = getComputedStyle(e).gridTemplateColumns.split(' ').filter(Boolean).length; if (n > 0) return n; }
    return window.matchMedia && matchMedia('(max-width:600px) and (orientation:portrait)').matches ? (YER === 32 ? 8 : 9) : YER / 2;
  }
  // Grupları satır bölmeden, aralarında bir boşlukla yerleştir; sığmazsa sıkıştır
  function yerlestir(bloklar, kalan) {
    var c = sutun(), yer = [], sinir = gorunen();
    bloklar.forEach(function (b) {
      var sutunda = yer.length % c;
      if (sutunda && sutunda + b.length > c) while (yer.length % c) yer.push(null);
      yer = yer.concat(b);
      if (yer.length % c) yer.push(null);
    });
    yer = yer.concat(kalan);
    if (yer.length > sinir) { yer = []; bloklar.forEach(function (b) { yer = yer.concat(b, [null]); }); yer = yer.concat(kalan); }
    if (yer.length > sinir) yer = duz(bloklar).concat(kalan);
    while (yer.length < YER) yer.push(null);
    return yer.slice(0, YER);
  }
  // Düz okey için perleri bul (aç gözlü): aynı renk sıralı ya da aynı sayı farklı renk
  function duzGruplar(el) {
    var o = okeyBilgi(), kalan = el.filter(function (t) { return !okeyMi(t); }), gruplar = [];
    function d(t) { return t >= 104 ? { r: o.r, s: o.s } : { r: renkNo(t), s: sayiNo(t) }; }
    for (var r = 0; r < 4; r++) {   // seriler
      var s = kalan.filter(function (t) { return d(t).r === r; }).sort(function (a, b) { return d(a).s - d(b).s; }), cur = [];
      s.forEach(function (t) {
        if (cur.length && d(t).s === d(cur[cur.length - 1]).s) return;
        if (cur.length && d(t).s !== d(cur[cur.length - 1]).s + 1) { if (cur.length >= 3) gruplar.push(cur); cur = []; }
        cur.push(t);
      });
      if (cur.length >= 3) gruplar.push(cur);
    }
    var kul = {}; duz(gruplar).forEach(function (t) { kul[t] = 1; });
    kalan = kalan.filter(function (t) { return !kul[t]; });
    for (var n = 1; n <= 13; n++) {   // gruplar
      var g = [], renk = {};
      kalan.forEach(function (t) { var x = d(t); if (x.s === n && !renk[x.r]) { renk[x.r] = 1; g.push(t); } });
      if (g.length >= 3) { gruplar.push(g); g.forEach(function (t) { kul[t] = 1; }); }
    }
    return gruplar;
  }
  // Diz: 0 = perler önde (seri), 1 = çiftler önde
  function diz(tip, sessiz) {
    var el = v.oyun.elim, o = okeyBilgi(), bloklar = [], kul = {};
    if (tip === 1) {
      var say = {};
      el.forEach(function (t) { if (okeyMi(t)) return; var a = t >= 104 ? o.r * 13 + o.s : renkNo(t) * 13 + sayiNo(t); (say[a] = say[a] || []).push(t); });
      var c = []; Object.keys(say).forEach(function (k) { var a = say[k]; while (a.length >= 2) c.push(a.shift(), a.shift()); });
      if (c.length) bloklar = [c];
    } else if (yuzMu() && Y101) bloklar = Y101.enIyiPerler(el, o, 1, 20000).perler;
    else if (!yuzMu()) bloklar = duzGruplar(el);
    bloklar.forEach(function (b) { b.forEach(function (t) { kul[t] = 1; }); });
    var kalan = sirala(el.filter(function (t) { return !kul[t] && !okeyMi(t); }), tip === 1).concat(el.filter(function (t) { return !kul[t] && okeyMi(t); }));
    istaka.yer = yerlestir(bloklar, kalan); istakaKaydet(); secili = null;
    if (!sessiz) cizEl();
  }

  /* ---------- kural yardımı (kural dosyası yüklüyse) ---------- */
  function siradaMi() { var o = v && v.oyun; return !!(o && !kartMi() && v.ben >= 0 && !o.bitti && o.sira === v.ben && o.elim); }
  function atmaAsamasi() { return siradaMi() && v.oyun.asama === 'at' && !gonderiliyor; }
  function bitirTasi() {   // düz okey: hangi taşı atınca el biter?
    if (yuzMu() || !M || !atmaAsamasi() || v.oyun.elim.length !== 15) return null;
    try { return M.botBitirebilir(v.oyun.elim, okeyBilgi()); } catch (e) { return null; }
  }
  function planHesap() {   // 101: açılış / indirme planı
    var o = v.oyun, el = o.elim, acti = o.acti[v.ben], ok = okeyBilgi(), z = o.zorunlu != null && el.indexOf(o.zorunlu) >= 0 ? o.zorunlu : null;
    if (!Y101 || !atmaAsamasi()) return null;
    var anahtar = el.slice().sort().join(',') + '|' + acti + '|' + z;
    if (plan && plan.a === anahtar) return plan.p;
    var p = null, sinir = el.length - 1;
    function icerir(g) { return z == null || duz(g).indexOf(z) >= 0; }
    if (!acti) {
      var e = Y101.enIyiPerler(el, ok, 1, 20000);
      if (e.perler.length && (e.deger >= 101 || duz(e.perler).length === sinir) && icerir(e.perler)) p = { tip: 'ac', gruplar: e.perler, deger: e.deger };
      else {
        var c = Y101.ciftler(el, ok).slice(0, sinir >> 1);
        if (c.length >= 5 && icerir(c)) p = { tip: 'cift', gruplar: c };
      }
    } else if (acti === 'seri') {
      var e2 = Y101.enIyiPerler(el, ok, 1, 8000);
      if (e2.perler.length) p = { tip: 'indir', gruplar: e2.perler };
    } else {
      var c2 = Y101.ciftler(el, ok).slice(0, sinir >> 1);
      if (c2.length) p = { tip: 'indir', gruplar: c2 };
    }
    plan = { a: anahtar, p: p };
    return p;
  }
  function isleyenler(t) {   // taşın gidebileceği perler
    var o = v.oyun, ok = okeyBilgi(), r = {};
    (o.perler || []).forEach(function (p) { if (Y101 ? (Y101.isleyebilir(t, p, ok) || degisir(t, p)) : p.tip !== 'cift') r[p.id] = 1; });
    return r;
  }
  function degisir(t, p) { return !!(Y101 && Y101.degisebilir && Y101.degisebilir(t, p, okeyBilgi()) >= 0); }   // perdeki okeyin yerine geçer mi
  function pereKoy(t, pid) {   // işle ya da okeyi değiştir
    var p = (v.oyun.perler || []).filter(function (x) { return x.id === pid; })[0], d = p && degisir(t, p);
    gonderiliyor = true;
    hamle({ islem: d ? 'degis' : 'isle', tas: t, per: pid }, function () { secili = null; if (d) toast('Okeyi aldınız.'); });
  }
  function perNeden(t) {   // taş bu pere neden konamıyor (sessiz kalmasın)
    var o = v.oyun;
    if (!siradaMi()) return 'Sıra sizde değil.';
    if (o.asama !== 'at') return 'Önce ortadan ya da soldan bir taş çekin.';
    if (!o.acti[v.ben]) return 'Masadaki perlere taş koymak için önce elinizi açmalısınız.';
    if (o.elim.length <= 1) return 'Son taşınızı atarak bitirin.';
    return (okeyMi(t) ? 'Okey' : 'Bu taş') + ' bu pere gitmiyor. Yeşil çerçeveli bir pere koyun.';
  }
  function cezali(t) {
    var o = v.oyun; if (!yuzMu() || !Y101 || o.elim.length <= 1) return false;
    if (okeyMi(t)) return 'okey';
    var ok = okeyBilgi();
    return (o.perler || []).some(function (p) { return Y101.isleyebilir(t, p, ok); }) ? 'pere gider' : false;
  }
  function yerdenAlinir() {   // soldaki taş alınabilir mi? (101'de kullanılamayacaksa alınmaz)
    var o = v.oyun, sol = o.atilan[(v.ben + 3) % 4] || [], u = sol[sol.length - 1];
    if (u == null) return false;
    if (!yuzMu()) return true;
    if (!Y101) return true;
    var ok = okeyBilgi(), acti = o.acti[v.ben], el = o.elim.concat([u]);
    if (acti && o.elim.length >= 1 && Object.keys(isleyenler(u)).length) return true;
    if (acti === 'seri') return duz(Y101.enIyiPerler(el, ok, 1, 6000).perler).indexOf(u) >= 0;
    if (acti === 'cift') return Y101.ciftler(el, ok).some(function (c) { return c.indexOf(u) >= 0; });
    var e = Y101.enIyiPerler(el, ok, 1, 8000);
    if (e.deger >= 101 && duz(e.perler).indexOf(u) >= 0) return true;
    var c = Y101.ciftler(el, ok); return c.length >= 5 && c.some(function (x) { return x.indexOf(u) >= 0; });
  }

  /* ---------- çizim ---------- */
  function sekmeler(hangi) {
    return '<nav class="kh-sekme" aria-label="Oyun Odası bölümleri"><a href="#/oyun"' + (hangi === 'okey' ? ' aria-current="page"' : '') + '>Oyun masaları</a>' +
      '<a href="#/oyun/sohbet"' + (hangi === 'sohbet' ? ' aria-current="page"' : '') + '>Genel sohbet</a></nav>';
  }
  // Keskin FM: sitedeki aynı radyo (app.js CD_RADYO). Masada gezinirken / masaya girip çıkarken kesilmez, kendiliğinden başlamaz.
  // Düğmenin durumu (data-st) çizimden sonra radyoGuncelle ile yazılır; böylece tavlada üst çubuk değişmiş sayılmaz.
  var R_SVG = '<svg class="r-radyo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5 17 4"/><rect x="3" y="9" width="18" height="12" rx="2.5"/><circle cx="15.5" cy="15" r="2.6"/><path d="M6.5 13.5h4M6.5 16.5h4"/></svg>';
  function radyoDugme() {
    if (!window.CD_RADYO) return '';
    return '<button type="button" class="ok2-kucuk ok2-radyo" data-radyo aria-label="Keskin FM radyo">' + R_SVG + window.CD_RADYO.ikon + '<span>Radyo</span><i class="r-bars" aria-hidden="true"><i></i><i></i><i></i></i></button>';
  }
  function radyoSerit() {
    if (!window.CD_RADYO) return '';
    return '<button type="button" class="oo2-radyo" data-radyo aria-label="Keskin FM radyo"><span class="oo2-radyo-ic">' + window.CD_RADYO.ikon + '</span>' +
      '<span class="oo2-radyo-tx"><b>Keskin FM 102.1</b><small data-radyo-yazi>Dinlemek için dokunun</small></span><i class="r-bars" aria-hidden="true"><i></i><i></i><i></i></i></button>';
  }
  function radyoGuncelle() { if (window.CD_RADYO) window.CD_RADYO.guncelle(); }
  function adFormu(hata) {
    return '<form class="m-form kh-katil ok2-ad oo2-ad" data-ok-ad novalidate>' + (hata ? '<p class="m-err">' + esc(hata) + '</p>' : '') +
      '<label class="m-l">Adınızı yazın<input name="ad" maxlength="20" autocomplete="nickname" placeholder="Örnek: Ahmet Amca"></label>' +
      '<button class="btn" type="submit">Devam</button></form>';
  }
  var OYUNLAR = [['duz', 'Okey', '4 kişi, taşlarla'], ['101', '101 okey', '4 kişi, 101 ile açılır'], ['pisti', 'Pişti', '2\'ye 2, kartla'],
    ['batak', 'Batak', '4 kişi, ihaleli'], ['king', 'King', '4 kişi, ceza ve koz'], ['bric', 'Briç', '2\'ye 2, ihaleli'], ['tavla', 'Tavla', '2 kişi, zarla']];
  // Oyun simgesi: küçük bir okey taşı ya da iskambil kâğıdı (yeni oyun eklenince buraya bir satır; yoksa yıldızlı kâğıt çıkar)
  var OYUN_IKON = { duz: ['tas', '7'], '101': ['tas yuz', '101'], pisti: ['kart', 'J♣'], batak: ['kart', 'A♠'], king: ['kart kz', 'K♥'], bric: ['kart kz', 'A♦'], tavla: ['tas', '🎲'] };
  function ikon(tur) { var x = OYUN_IKON[tur] || ['kart', '★']; return '<span class="oo2-ik ' + x[0] + '" aria-hidden="true">' + x[1] + '</span>'; }
  var bekleyenTur = null, otoOtur = false;   // ad sorulurken seçilmiş oyun; masaya gelen boş yere kendiliğinden otursun
  function lobiCiz(masalar, hata) {
    if (!kutu) return;
    masalar = masalar || [];
    var h = sekmeler('okey');
    if (hata) h += '<p class="m-err" data-lobi-hata>' + esc(hata) + '</p>';
    if (bekleyenTur && !ben) {   // oyun seçildi, adı yok: yalnız adını sor, sonra masa kendiliğinden açılır
      h += '<div class="oo2-kutu oo2-adsor"><div class="oo2-secilen">' + ikon(bekleyenTur) + '<div><b>' + turAdi(bekleyenTur) + '</b><small>Masanız açılıyor. Masada hangi adla görünmek istersiniz?</small></div></div>' +
        adFormu() + '<button type="button" class="oo2-vazgec" data-ok="vazgec">Vazgeç</button></div>';
    } else {
      h += '<section class="oo2-bolum">' + (ben ? '<p class="oo2-selam">Hoş geldiniz, <b>' + esc(ben.ad) + '</b></p>' : '') +
        '<h2 class="oo2-h">Bir oyun seçin</h2><p class="oo2-alt">Dokunun, masanız hemen açılsın.</p><div class="oo2-oyunlar">' + OYUNLAR.map(function (x) {
          var bu = aciliyor === x[0];
          return '<button type="button" class="oo2-oyun' + (KART_TUR[x[0]] ? ' kart' : '') + (bu ? ' aciliyor' : '') + '" data-yeni="' + x[0] + '"' + (aciliyor ? ' disabled' : '') + '>' + ikon(x[0]) +
            '<b>' + x[1] + '</b><small>' + (bu ? 'Masa açılıyor…' : x[2]) + '</small></button>';
        }).join('') +
        // Çeşnigir Strike: masa değil, köyün 3D modelinde Oyun kısmına götüren bağlantı (strike/: 3d/index.html'in Strike kopyası)
        '<a class="oo2-oyun strike" href="strike/" aria-label="Çeşnigir Strike: 3D köyde, botlara karşı"><img class="oo2-strike-logo" src="images/cesnigir-strike-360.webp" width="180" height="180" alt="" loading="lazy" decoding="async"></a>' +
        // Çeşnigir Toros Sürüşü: köyün 3D modelinde Toros'la sürüş (toros/: önce nasıl oynanır, kamera ve müzik seçimi)
        '<a class="oo2-oyun strike toros" href="toros/" aria-label="Çeşnigir Toros Sürüşü: 3D köyde Toros\'la gezin"><img class="oo2-strike-logo" src="images/toros-surusu-360.webp" width="180" height="180" alt="" loading="lazy" decoding="async"></a>' +
        '<a class="oo2-oyun strike" href="av/" aria-label="Köprüköy Av Partisi"><img class="oo2-strike-logo" src="images/koprukoy-av-partisi-360.webp" width="180" height="180" alt="Köprüköy Av Partisi" loading="lazy" decoding="async"></a></div></section>';
    }
    h += radyoSerit();
    h += '<section class="oo2-bolum"><h2 class="oo2-h">Açık masalar' + (masalar.length ? ' <small>' + masalar.length + '</small>' : '') + '</h2>';
    if (!masalar.length) h += '<p class="oo2-bos">Şu an açık masa yok. Yukarıdan bir oyun seçin, ilk masayı siz açın.</p>';
    h += '<div class="oo2-masalar">' + masalar.map(function (m) {
      var k = m.koltuk || [], insanlar = k.filter(function (x) { return x && !x.bot; }), bos = k.length - insanlar.length;
      var adlar = insanlar.map(function (x) { return esc(x.ad); }).join(', ');
      var durumY = m.oyunda ? 'Oyun sürüyor' : bos ? bos + ' yer boş' : 'Masa doldu';
      return '<a class="oo2-masa' + (m.oyunda ? '' : ' bekliyor') + '" href="#/oyun/' + m.no + '">' + ikon(m.tur) +
        '<span class="oo2-masa-orta"><b>' + turAdi(m.tur) + '</b><span class="oo2-kisiler">' + adlar + '</span>' +
        '<span class="oo2-durum">' + durumY + '</span></span>' +
        '<span class="oo2-git' + (bos ? '' : ' izle') + '">' + (bos ? 'Katıl' : 'İzle') + '</span></a>';
    }).join('') + '</div></section>' + kurallar();
    kutu.innerHTML = h; radyoGuncelle();
    lobiVeri = masalar;
    if (bekleyenTur && !ben) { var g = kutu.querySelector('.oo2-adsor input'); if (g) try { g.focus(); } catch (e) { /* yok */ } }
  }
  var lobiVeri = [], sonraDiz = false;   // açınca kalan taşlar yeniden dizilsin
  function kurallar() {
    return '<p class="ok2-lobi-not">Para, bahis, ödül yok; puanlar yalnız eğlence içindir.</p>';
  }

  var kabuk = null;
  function masaCiz() {
    if (!kutu || !v) return;
    var o = v.oyun;
    var h = '<div class="ok2' + (yuzMu() ? ' ok2-101' : '') + (o && o.el ? (tavlaMi() ? ' ok2-tavla' : kartMi() ? ' ok2-kart' : ' ok2-tas') : '') + '">';
    var ok = window.CD_KAHVE ? window.CD_KAHVE.okunmadi() : 0;
    var elYazi = o && o.el ? o.el + (o.toplamEl ? '/' + o.toplamEl : '') + (tavlaMi() ? '. oyun' : '. el') : '';
    h += '<div class="ok2-ust"><a class="ok2-geri" href="#/oyun" aria-label="Masalara dön">‹<span>Masalar</span></a>' +
      '<div class="ok2-baslik"><b>' + turAdi(v.tur) + '</b><small>' + (elYazi ? elYazi + '<span class="oo-no"> · </span>' : '') + '<span class="oo-no">Masa ' + v.no + '</span></small></div>' +
      (!kartMi() && o && o.el ? '<button type="button" class="ok2-kucuk" data-ok="puan">Puan<span>lar</span></button>' : '') +
      (o && o.el ? '<button type="button" class="ok2-kucuk ok2-ses" data-ok="ses" aria-pressed="' + sesAcik + '" aria-label="' + (sesAcik ? 'Oyun seslerini kapat' : 'Oyun seslerini aç') + '">' + (sesAcik ? '🔊' : '🔇') + '</button>' : '') +
      radyoDugme() +
      '<button type="button" class="ok2-kucuk ok2-sohbet" data-sohbet aria-label="Masa sohbeti">💬<span> Sohbet</span><i' + (ok ? '' : ' hidden') + '>' + (ok ? (ok > 9 ? '9+' : ok) : '') + '</i></button>' +
      (v.ben >= 0 ? '<button type="button" class="ok2-kucuk" data-ok="kalk">Kalk</button>' : '') + '</div>';
    if (o && o.el && v.ben < 0 && !o.oyunBitti) {   // izleyen: bilgisayarın yerine geçebilir
      var botVar = v.koltuk.some(function (x) { return !x || x.bot; });
      if (!ben && botVar) h += adFormu();
      else if (botVar) h += '<button type="button" class="btn ok2-katil" data-ok="hemen">Oyuna katıl <small>bilgisayarın yerine oturursunuz</small></button>';
    }
    if (!o || !o.el) h += bekleCiz();
    else h += tavlaMi() ? '<div id="tavlaKutu"></div>' : kartMi() ? '<div id="kartKutu"></div>' : oyunCiz();
    h += '</div>';
    var eskiP = kutu.querySelector('.ok3-perler'), eskiKay = eskiP ? eskiP.scrollTop : 0;
    // tavlada tahta kalıcıdır: çevresi (üst çubuk) değişmediyse sayfa yeniden kurulmaz, pulların hareketi kesilmez
    var tavlaAyni = tavlaMi() && o && o.el && kabuk === h && $('tvKok');
    kabuk = tavlaMi() && o && o.el ? h : null;
    if (!tavlaAyni) { kutu.innerHTML = h; radyoGuncelle(); }
    var yeniP = kutu.querySelector('.ok3-perler'); if (yeniP && eskiKay) yeniP.scrollTop = eskiKay;
    // oyun sürerken davet düğmeleri sohbet penceresinin "⋯" menüsünde (oyun ekranı kalabalıklaşmasın)
    var dv = $('khDavet');
    var dh = o && o.el && v.ben >= 0 && v.koltuk.some(function (x) { return x && x.bot; }) ?
      '<a href="https://wa.me/?text=' + encodeURIComponent(davetMetni()) + '" target="_blank" rel="noopener">Arkadaş çağır (WhatsApp)</a><button type="button" data-ok="davet">' + (navigator.share ? 'Masa bağlantısını paylaş' : 'Masa bağlantısını kopyala') + '</button>' : '';
    if (dv && dv.getAttribute('data-h') !== dh) { dv.setAttribute('data-h', dh); dv.innerHTML = dh; }   // sohbetin "⋯" menüsünde durur
    if (tavlaMi() && o && o.el) tavlaCiz();
    else if (kartMi() && o && o.el) kartCiz();
    sayacKur();
  }
  function bekleCiz() {
    var n = v.koltuk.length, bosYer = v.koltuk.filter(function (x) { return !x; }).length;
    var digerleri = v.koltuk.filter(function (s, i) { return s && !s.bot && i !== v.ben; });
    var baslik = v.ben >= 0 ? 'Masanız hazır' : digerleri.length ? esc(digerleri[0].ad) + ' sizi bekliyor' : turAdi(v.tur) + ' masası';
    var h = '<div class="oo2-kutu oo2-bekle"><div class="oo2-secilen">' + ikon(v.tur) + '<div><b>' + baslik + '</b><small>' + turAdi(v.tur) + ' · Masa ' + v.no + '</small></div></div>' +
      '<div class="oo2-koltuklar k' + n + '">';
    for (var i = 0; i < n; i++) {
      var s = v.koltuk[i];
      h += '<div class="oo2-koltuk' + (i === v.ben ? ' ben' : '') + (s ? s.bot ? ' bot' : '' : ' bos') + '"><span class="oo2-yuz">' + (s ? esc((s.ad || '?').charAt(0).toLocaleUpperCase('tr')) : '+') + '</span>' +
        '<b>' + (s ? esc(s.ad) : 'Boş yer') + '</b>' + (i === v.ben ? '<small>siz</small>' : s && s.bot ? '<small>bilgisayar</small>' : '') + '</div>';
    }
    h += '</div>';
    if (!ben) h += adFormu();
    else if (v.ben < 0) h += '<button type="button" class="btn oo2-ana" data-ok="hemen">Masaya otur</button>';
    else {
      h += '<button type="button" class="btn oo2-ana" data-ok="basla">' + (bosYer ? 'Bilgisayarla oyna' : 'Oyunu başlat') + '</button>' +
        (bosYer ? '<p class="oo2-ya"><span>ya da arkadaşlarınızı çağırın</span></p>' + davetDugmeleri(false) +
          '<p class="oo2-not">Arkadaşınız bağlantıya dokununca bu masaya oturur. Sonradan gelen, bilgisayarın yerine geçer.</p>' : '<p class="oo2-not">Herkes geldi, başlatabilirsiniz.</p>');
    }
    return h + '</div>';
  }
  // Sade davet adresi: cesnigirder.org/oyun/?masa=57 (oyun/ sayfası Oyun Odası önizlemesini gösterir, açılınca masaya götürür)
  function davetLink() { return new URL('oyun/?masa=' + masaNo, location.href.split('#')[0]).href; }
  function davetMetni() { return 'Çeşnigir-Der Oyun Odası\'nda ' + turAdi(v && v.tur) + ' oynuyorum (Masa ' + masaNo + '). Gel birlikte oynayalım: ' + davetLink(); }
  function davetDugmeleri(kucuk) {
    return '<div class="oo-davet-btn oo2-davet' + (kucuk ? ' kucuk' : '') + '"><a class="btn oo-wa" href="https://wa.me/?text=' + encodeURIComponent(davetMetni()) + '" target="_blank" rel="noopener">WhatsApp ile çağır</a>' +
      '<button type="button" class="btn btn-light" data-ok="davet">' + (navigator.share ? 'Bağlantıyı paylaş' : 'Bağlantıyı kopyala') + '</button></div>';
  }
  function davetPaylas() {
    var link = davetLink();
    if (navigator.share) { navigator.share({ title: 'Oyun Odası', text: davetMetni().replace(link, '').trim(), url: link }).catch(function () { /* vazgeçti */ }); return; }
    var bitti = function () { toast('Bağlantı kopyalandı. Arkadaşınıza mesajla gönderin.'); };
    try { navigator.clipboard.writeText(link).then(bitti, function () { prompt('Bu bağlantıyı kopyalayın:', link); }); }
    catch (e) { prompt('Bu bağlantıyı kopyalayın:', link); }
  }
  // Masadaki oyuncu (yer: ust | sol | sag | alt)
  function koltuk(i, yer) {
    var s = v.koltuk[i] || {}, o = v.oyun, sirada = !o.bitti && o.sira === i;
    var alt = sirada ? 'oynuyor…' : o.tur === '101' ? (o.sayilar ? o.sayilar[i] : 0) + ' taş' : (o.puan ? o.puan[i] : 0) + ' puan';
    return '<div class="ok3-koltuk k-' + yer + (sirada ? ' sirada' : '') + '"><span class="ok2-avatar">' + esc((s.ad || '?').charAt(0).toUpperCase()) + '</span>' +
      '<div class="ok3-ad"><b>' + esc(s.ad || 'Boş') + '</b><small>' + alt + (o.acti && o.acti[i] ? ' <em>açtı</em>' : '') + '</small>' +
      (s.bot && v.ben < 0 && ben ? '<button type="button" class="kh-link" data-ok="otur" data-k="' + i + '">Yerine otur</button>' : '') + '</div>' +
      (sirada && !s.bot && !s.uzakta ? '<i class="ok2-sure"><i id="okSure' + i + '"></i></i>' : '') + '</div>';
  }
  // Oyuncunun attığı son taş (masanın köşesinde durur; sıradaki oyuncu oradan alır)
  function yigin(i) {
    var at = v.oyun.atilan[i] || [], son = at[at.length - 1];
    var yeni = oncekiAtilan && son != null && oncekiAtilan[i] !== son;
    return son != null ? tasHtml(son, yeni ? ' pop' : '') : '<span class="ok2-bosyer"></span>';
  }
  function oyunCiz() {
    var o = v.oyun, b = v.ben, oynuyor = b >= 0, sirada = siradaMi();
    var bak = oynuyor ? b : 0, sol = (bak + 3) % 4, karsi = (bak + 2) % 4, sag = (bak + 1) % 4, solYer = o.atilan[sol] || [];
    var cekmeli = sirada && o.asama === 'cek' && !gonderiliyor, yerOk = cekmeli && solYer.length && yerdenAlinir();
    var atabilir = atmaAsamasi();
    // Masa: oyuncular kenarlarda, atılan taşlar köşelerde (gerçek okey masası gibi); altta soldan alınır, sağa atılır
    var h = '<div class="ok3-masa' + (sirada ? ' sirada' : '') + (oynuyor ? '' : ' izleyen') + '">' +
      '<div class="ok3-sira s-ust"><div class="ok3-kose" aria-label="' + esc(adi(karsi)) + ' attı">' + yigin(karsi) + '</div>' + koltuk(karsi, 'ust') +
        '<div class="ok3-kose" aria-label="' + esc(adi(sag)) + ' attı">' + yigin(sag) + '</div></div>' +
      '<div class="ok3-sira s-orta">' + koltuk(sol, 'sol') + '<div class="ok3-orta">' +
        '<button type="button" class="ok3-yer ok3-deste" data-ok="cek" data-kaynak="deste"' + (cekmeli ? '' : ' disabled') + '><span class="ok2-arka">' + o.deste + '</span><small>Ortadan çek</small></button>' +
        '<div class="ok3-yer ok3-gosterge">' + tasHtml(o.gosterge) + '<small>Gösterge</small></div>' +
      '</div>' + koltuk(sag, 'sag') + '</div>' +
      (o.tur === '101' ? '<div class="ok3-perler" data-perler="ic">' + perlerIc() + '</div>' : '') + '<div class="ok3-sira s-alt">';
    if (oynuyor) {
      h += '<button type="button" class="ok3-yer ok3-al" data-ok="cek" data-kaynak="yer"' + (yerOk ? '' : ' disabled') + '>' + yigin(sol) + '<small>Soldan al</small></button>' +
        '<div class="ok2-durum' + (sirada ? ' sirada' : '') + '" id="okDurum">' + durumMetni() + (sirada ? '<i class="ok2-sure"><i id="okSure' + b + '"></i></i>' : '') + '</div>' +
        '<button type="button" class="ok3-yer ok3-at ok2-at" data-ok="at"' + (atabilir ? '' : ' disabled') + '>' + yigin(bak) + '<small>Buraya at</small></button>';
    } else {
      h += '<div class="ok3-kose">' + yigin(sol) + '</div>' + koltuk(bak, 'alt') + '<div class="ok3-kose">' + yigin(bak) + '</div>';
    }
    h += '</div></div>';
    if (oynuyor && o.elim) h += '<div id="okEl"></div>';
    if (o.tur === '101') h += '<div id="okPerler" data-perler="dis">' + perlerIc() + '</div>';   // yatay telefonda perler ıstakanın altında (site.css)
    if (v.koltuk[b] && v.koltuk[b].uzakta) h += '<div class="ok-uzakta"><p>Süreniz iki kez doldu, yerinize bilgisayar oynuyor.</p><button type="button" class="btn" data-ok="dondum">Yeniden ben oynayayım</button></div>';
    if (v.bekliyor) h += '<p class="ok-not">Masada oyuncu kalmadı; oyun bekliyor.</p>';
    if (puanAcik) h += puanCiz();
    if (o.bitti) h += sonucCiz();
    return h;
  }
  function durumMetni() {
    var o = v.oyun;
    if (v.ben < 0) return o.bitti ? 'El bitti' : esc(adi(o.sira)) + ' oynuyor…';
    if (o.bitti) return 'El bitti';
    if (!siradaMi()) return esc(adi(o.sira)) + ' oynuyor… <small>Sıra sonra sizde</small>';
    if (gonderiliyor) return 'Bekleyin…';
    if (o.asama === 'cek') return '<b>SIRA SİZDE</b> Ortadan bir taş çekin';
    if (bitirTasi() != null) return '<b>ELİNİZ BİTTİ!</b> Yeşil BİTİR\'e basın';
    var p = yuzMu() ? planHesap() : null;
    if (p && p.tip === 'ac') return '<b>SIRA SİZDE</b> Elinizi açabilirsiniz (' + p.deger + ')';
    if (p && p.tip === 'cift') return '<b>SIRA SİZDE</b> Çiftle açabilirsiniz';
    if (yuzMu() && o.zorunlu != null && o.elim.indexOf(o.zorunlu) >= 0) return '<b>SIRA SİZDE</b> Aldığınız taşı kullanın';
    if (o.elim.length === 1) return '<b>SIRA SİZDE</b> Son taşınızı atıp bitirin';
    if (yuzMu() && o.acti[v.ben] === 'cift') return '<b>SIRA SİZDE</b> Çiftle açtınız: yeni per açılmaz, taşları perlere işleyebilirsiniz';
    return '<b>SIRA SİZDE</b> Bir taş seçip AT\'a basın';
  }
  // 101: açılan perler masanın üstünde durur (ceza notu da orada)
  function perlerIc() {
    var o = v.oyun;
    return (o.not && !o.bitti ? '<p class="ok-ceza">' + esc(adi(o.not.kim)) + ' ' + esc(o.not.neden) + ': ' + o.not.ceza + ' ceza puanı.</p>' : '') + perlerCiz();
  }
  function perlerGuncelle() {
    var ps = kutu.querySelectorAll('[data-perler]');
    for (var i = 0; i < ps.length; i++) {
      var st = ps[i].scrollTop; ps[i].innerHTML = perlerIc(); ps[i].scrollTop = st;
      var ip = ps[i].querySelector('.ok-per.isle');   // işlenebilecek per görünsün
      if (ip && ps[i].scrollHeight > ps[i].clientHeight) { var a = ip.getBoundingClientRect(), b = ps[i].getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) ps[i].scrollTop += a.top - b.top - 4; }
    }
  }
  function perlerCiz() {
    var o = v.oyun, ps = o.perler || [], hedef = atmaAsamasi() && secili != null && o.acti[v.ben] ? isleyenler(secili) : {};
    if (!ps.length) return '';
    var sahipler = [0, 1, 2, 3].filter(function (q) { return ps.some(function (p) { return p.sahip === q; }); });
    return '<div class="ok-perler">' + sahipler.map(function (q) {
      return '<div class="ok-per-sahip"><b>' + (q === v.ben ? 'Siz' : esc(adi(q))) + '</b><div class="ok-per-liste">' +
        ps.filter(function (p) { return p.sahip === q; }).map(function (p) {
          var hh = hedef[p.id];
          return '<button type="button" class="ok-per' + (hh ? ' isle' : '') + '" data-pid="' + p.id + '"' + (hh ? ' data-per="' + p.id + '"' : ' tabindex="-1"') + '>' +
            p.taslar.map(function (t) { return tasHtml(t); }).join('') + '</button>';
        }).join('') + '</div></div>';
    }).join('') + '</div>';
  }
  function puanCiz() {
    var o = v.oyun;
    return '<div class="ok-sonuc" role="dialog" data-ok="puan-kapat"><div class="ok-sonuc-in"><h2>Puanlar</h2><p>' +
      (o.tur === '101' ? 'Puanı en az olan kazanır (' + (o.toplamEl || 5) + ' el).' : 'Herkes 20 ile başlar; 0\'a inen olunca oyun biter, en yüksek puanlı kazanır.') + '</p>' +
      '<table class="ok-puan"><tbody>' + v.koltuk.map(function (k, i) { return '<tr' + (i === v.ben ? ' class="ben"' : '') + '><td>' + esc((k || {}).ad || '') + '</td><td>' + o.puan[i] + '</td></tr>'; }).join('') +
      '</tbody></table><button type="button" class="btn" data-ok="puan">Kapat</button></div></div>';
  }
  function sonuc101() {
    var o = v.oyun, s = o.bitti, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    if (s.berabere) h += '<h2>El puansız bitti</h2><p>' + esc(s.neden || '') + '. Aynı el yeniden dağıtılıyor.</p>';
    else h += '<h2>' + (s.kazanan === v.ben ? 'Tebrikler, bittiniz!' : esc(adi(s.kazanan)) + ' bitti') + '</h2><p>' + (s.elden ? 'Hepsini birden açarak bitti. ' : '') + (s.okeyle ? 'Okey atarak bitti. ' : '') + (s.ciftle ? 'Çiftle bitti. ' : '') + 'Puanı az olan iyidir.</p>';
    h += '<table class="ok-puan"><thead><tr><th></th><th>Bu el</th><th>Toplam</th></tr></thead><tbody>' + v.koltuk.map(function (k, i) {
      return '<tr' + (i === v.ben ? ' class="ben"' : '') + '><td>' + esc((k || {}).ad || '') + '</td><td>' + (s.skor ? s.skor[i] : 0) + '</td><td>' + o.puan[i] + '</td></tr>';
    }).join('') + '</tbody></table>';
    if (o.oyunBitti) h += '<p class="ok-kazanan">Oyun bitti. Kazanan: ' + o.oyunBitti.kazananlar.map(function (i) { return esc(adi(i)); }).join(', ') + '</p>';
    h += '<p class="ok-not" id="okSonraki"></p>';
    if (v.ben >= 0) h += '<button type="button" class="btn" data-ok="basla">' + (o.oyunBitti ? 'Yeni oyun başlat' : 'Hemen sonraki ele geç') + '</button>';
    return h + '</div></div>';
  }
  function sonucCiz() {
    if (v.oyun.tur === '101') return sonuc101();
    var o = v.oyun, s = o.bitti, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    if (s.berabere) h += '<h2>Ortada taş kalmadı, el berabere</h2>';
    else if (s.kazanan != null) {
      h += '<h2>' + (s.kazanan === v.ben ? 'Tebrikler, bittiniz!' : esc(adi(s.kazanan)) + ' bitti') + '</h2><p>' + (s.okeyle ? 'Okey atarak bitti. ' : '') + (s.cift ? 'Çiftle bitti. ' : '') +
        'Diğerleri ' + s.kayip + ' puan kaybetti.</p>';
      if (s.el) h += '<div class="ok-acik-el">' + duzGruplarSirali(s.el, !!s.cift).map(function (t) { return t == null ? '<i class="ok2-ara"></i>' : tasHtml(t); }).join('') + '</div>';
    }
    h += '<table class="ok-puan"><tbody>' + v.koltuk.map(function (k, i) { return '<tr' + (i === v.ben ? ' class="ben"' : '') + '><td>' + esc((k || {}).ad || '') + '</td><td>' + o.puan[i] + ' puan</td></tr>'; }).join('') + '</tbody></table>';
    if (o.oyunBitti) h += '<p class="ok-kazanan">Oyun bitti. Kazanan: ' + o.oyunBitti.kazananlar.map(function (i) { return esc(adi(i)); }).join(', ') + '</p>';
    h += '<p class="ok-not" id="okSonraki"></p>';
    if (v.ben >= 0) h += '<button type="button" class="btn" data-ok="basla">' + (o.oyunBitti ? 'Yeni oyun başlat' : 'Hemen sonraki ele geç') + '</button>';
    return h + '</div></div>';
  }
  function duzGruplarSirali(el, cift) {   // biten eli perler halinde göster
    if (cift) return sirala(el, true);
    var g = duzGruplar(el), kul = {}, r = [];
    g.forEach(function (x) { r = r.concat(x, [null]); x.forEach(function (t) { kul[t] = 1; }); });
    return r.concat(el.filter(function (t) { return !kul[t]; }));
  }

  function cizEl() {
    if (kartMi()) return;
    var e = $('okEl'); if (!e || !v || !v.oyun || !v.oyun.elim || !istaka) return;
    var o = v.oyun, atabilir = atmaAsamasi(), bt = bitirTasi(), p = yuzMu() ? planHesap() : null, z = yuzMu() ? o.zorunlu : null;
    var isle = {};   // 101: işlenebilecek taşlar (yeşil nokta)
    if (yuzMu() && Y101 && atabilir && o.acti[v.ben]) o.elim.forEach(function (t) { if (Object.keys(isleyenler(t)).length) isle[t] = 1; });
    var h = '<div class="ok-istaka' + (yuzMu() ? ' ok-101' : '') + '" role="group" aria-label="Istakanız">';
    for (var i = 0, gor = gorunen(); i < gor; i++) {
      var t = istaka.yer[i], ek = (yeniTas[t] ? ' yeni' : '') + (isle[t] ? ' islenir' : '');
      h += '<button type="button" class="ok-yuva' + (t != null && t === secili ? ' secili' : '') + (t != null && t === z ? ' zorunlu' : '') + '" data-yuva="' + i + '">' + (t != null ? tasHtml(t, ek) : '') + '</button>';
    }
    if (YER % 9) h += '<span class="ok-yuva ok-yuva-dolgu" aria-hidden="true"></span>';
    h += '</div><div class="ok2-aksiyon">';
    var ana = '', ikinci = '';
    if (siradaMi() && o.asama === 'cek') ana = '<button type="button" class="btn ok2-ana" data-ok="cek" data-kaynak="deste"' + (gonderiliyor ? ' disabled' : '') + '>Ortadan taş çek</button>';
    else if (atabilir) {
      if (bt != null) ana = '<button type="button" class="btn ok2-ana yesil" data-ok="bitir">BİTİR</button>';
      else if (p && p.tip === 'ac') ana = '<button type="button" class="btn ok2-ana yesil" data-ok="ac">Elimi aç (' + p.deger + ')</button>';
      else if (p && p.tip === 'cift') ana = '<button type="button" class="btn ok2-ana yesil" data-ok="ac">Çiftle aç (' + p.gruplar.length + ' çift)</button>';
      else if (p && p.tip === 'indir') ana = '<button type="button" class="btn ok2-ana yesil" data-ok="ac">' + (o.acti[v.ben] === 'cift' ? 'Çiftlerimi indir' : 'Perlerimi indir') + '</button>';
      if (yuzMu() && z != null && o.elim.indexOf(z) >= 0 && !(p && p.tip !== 'indir')) ikinci = '<button type="button" class="btn btn-light ok2-ikinci" data-ok="geri">Aldığım taşı geri ver</button>';
      var cz = secili != null && cezali(secili);
      var atD = '<button type="button" class="btn ok2-' + (ana ? 'ikinci' : 'ana') + (cz ? ' kirmizi' : '') + '" data-ok="at"' + (secili != null ? '' : ' disabled') + '>' +
        (secili == null ? (ana ? 'At' : 'Atacağınız taşa dokunun') : cz && cezaOnay === secili ? '101 ceza! Yine de at' : o.elim.length === 1 ? 'AT ve bitir' : 'AT') + '</button>';
      if (!ikinci) ikinci = atD; else ana = ana || atD;
      if (!ana) { ana = ikinci; ikinci = ''; }
    } else ana = '<button type="button" class="btn ok2-ana" disabled>' + (o.bitti ? 'El bitti' : esc(adi(o.sira)) + ' oynuyor…') + '</button>';
    h += ana + ikinci + '<button type="button" class="btn btn-light ok2-diz" data-ok="diz" title="Taşları diz">Diz</button></div>';
    e.innerHTML = h;
    satirGizle(e);
    perlerGuncelle();
    var d = $('okDurum'); if (d) { var sure = d.querySelector('.ok2-sure'); d.innerHTML = durumMetni(); if (sure) d.appendChild(sure); }
    // sağdaki "Buraya at" yeri: seçili taş varsa parlasın
    var atYer = kutu.querySelector('.ok2-at'); if (atYer) atYer.classList.toggle('hazir', atabilir && secili != null);
  }
  // Istakada taşların altındaki tamamen boş sıraları gizle (bir boş sıra kalsın): ekran kısa kalır
  function satirGizle(e) {
    var ist = e.querySelector('.ok-istaka'); if (!ist || !istaka) return;
    var sut = getComputedStyle(ist).gridTemplateColumns.split(' ').length || 13, son = -1;
    for (var i = 0; i < YER; i++) if (istaka.yer[i] != null) son = i;
    var sinir = (Math.floor(son / sut) + 2) * sut, y = ist.children;
    for (var j = 0; j < y.length; j++) y[j].style.display = j >= sinir ? 'none' : '';
  }
  function sayacKur() {
    clearInterval(sayT);
    if (!v || !v.oyun) return;
    var bas = Date.now(), kalan = v.kalan, sonraki = v.sonraki, toplam = Math.max(v.kalan || 1, 1);
    function tik() {
      var gecen = Date.now() - bas;
      if (kalan != null && v.oyun && !v.oyun.bitti) {
        var k = Math.max(0, kalan - gecen), els = kutu ? kutu.querySelectorAll('#okSure' + v.oyun.sira) : [];
        for (var i = 0; i < els.length; i++) { els[i].style.width = Math.max(0, Math.min(100, k / toplam * 100)) + '%'; els[i].classList.toggle('az', k < 10000); }
      }
      if (sonraki != null) { var sn = $('okSonraki'); if (sn) sn.textContent = (tavlaMi() ? 'Sonraki oyun ' : 'Sonraki el ') + Math.ceil(Math.max(0, sonraki - gecen) / 1000) + ' saniye içinde başlıyor…'; }
    }
    tik(); sayT = setInterval(tik, 500);
  }

  /* ---------- veri ---------- */
  function durum() {
    if (!kutu || !masaNo) return;
    if (yuk) { tekrarIste = true; return; }
    yuk = true;
    var n = ++istekNo, no = masaNo;
    istek({ islem: 'durum', masa: masaNo }).then(function (r) {
      yuk = false; if (no !== masaNo) return;
      if (!hamleUcus) yeniDurum(r, n);   // hamle yoldayken gelen eski durum ekranı geri almasın; hamlenin cevabı gelince çizilir
      if (tekrarIste) { tekrarIste = false; durum(); }
    }).catch(function (er) { yuk = false; if (no === masaNo) hataDurum(er); });
  }
  // Bağlantı şeridi: istek üst üste başarısız olunca çıkar, ilk başarılı cevapta kalkar
  function bagSerit(goster) {
    var e = $('okBag');
    if (!goster) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('div'); e.id = 'okBag'; e.className = 'ok2-bag'; e.setAttribute('role', 'status'); e.innerHTML = '<i aria-hidden="true"></i><span>Bağlantı koptu, yeniden deneniyor…</span>'; document.body.appendChild(e); }
  }
  function hataDurum(er) {
    if (er && er.status === 404) {
      v = null;
      kutu.innerHTML = '<div class="box box-pad oo-kapali"><p>Masa ' + masaNo + ' kapanmış. Oyuncular kalkınca masa kapanır.</p><a class="btn" href="#/oyun">Açık masalara bak, yeni masa aç</a></div>';
      bagSerit(false);
      return;
    }
    hataSay++;
    if (!v && hataSay >= 2 && kutu) kutu.innerHTML = '<div class="box box-pad oo-kapali"><p>Masa açılamadı. İnternet bağlantınızı kontrol edin; bağlantı gelince masa kendiliğinden açılır.</p><button type="button" class="btn" data-ok="yenile">Tekrar dene</button> <a class="btn btn-light" href="#/oyun">Masalara dön</a></div>';
    else if (v && hataSay >= 2) bagSerit(true);
    clearTimeout(zam); zam = setTimeout(durum, hataSay < 3 ? 1500 : hataSay < 8 ? 3000 : 6000);
  }
  // Cevabın özü (süre sayaçları hariç): aynıysa ekran yeniden kurulmaz
  function imza(r) { return JSON.stringify(r, function (k, x) { return k === 'kalan' || k === 'sonraki' || k === 'sonra' ? undefined : x; }); }
  function yeniDurum(r, n) {
    if (!kutu || !r || r.no !== masaNo) return;
    n = n || ++istekNo;
    if (n < uygulanan) return;   // daha yeni bir cevap çoktan çizildi
    if (parmak && Date.now() - parmak < 15000 && v) { bekleyen = [r, n]; return; }   // parmak kalkınca çizilir
    uygulanan = n; bekleyen = null;
    if (hataSay) { hataSay = 0; bagSerit(false); }
    var im = imza(r);
    if (v && im === sonImza && !gonderiliyor && kutu.querySelector('.ok2')) {   // hiçbir şey değişmemiş: yalnız süreyi güncelle
      v.kalan = r.kalan; v.sonraki = r.sonraki; v.sonra = r.sonra; sayacKur();
      zamanla(v.sonra != null ? v.sonra : bostaAra()); return;
    }
    sonImza = im;
    var onceki = v; v = r; gonderiliyor = false;
    var o = v.oyun;
    if (o && o.elim && !kartMi()) {
      istakaYukle();
      if (sonraDiz) { sonraDiz = false; try { diz(0, true); } catch (e) { /* yok */ } }
      // yeni gelen taşlar parlasın (çekilen taş)
      if (oncekiEl && onceki && onceki.oyun && onceki.oyun.el === o.el) {
        if (o.elim.length > oncekiEl.length) sesCal('cek');
        o.elim.forEach(function (t) { if (oncekiEl.indexOf(t) < 0) { yeniTas[t] = 1; setTimeout(function () { delete yeniTas[t]; var x = kutu && kutu.querySelector('.ok-tas.yeni[data-t="' + t + '"]'); if (x) x.classList.remove('yeni'); }, 2600); } });
      }
      oncekiEl = o.elim.slice();
    } else oncekiEl = null;
    if (secili != null && (!o || !o.elim || o.elim.indexOf(secili) < 0)) secili = null;
    var sb = function (x) { return x.oynayan != null ? x.oynayan : x.sira; };
    if (onceki && onceki.no === v.no) olaySesi(onceki.oyun, o);
    if (onceki && onceki.oyun && o && !o.bitti && sb(o) === v.ben && (sb(onceki.oyun) !== v.ben || onceki.oyun.bitti)) siraSesi();
    if (onceki && onceki.oyun && o && onceki.oyun.el === o.el && o.atilan && onceki.oyun.atilan) oncekiAtilan = onceki.oyun.atilan.map(function (a) { return a[a.length - 1]; }); else oncekiAtilan = null;
    // "Hemen oyna" ile geldiyse kendiliğinden otur ve başla
    var hemen = null; try { hemen = sessionStorage.getItem(HK); } catch (e) { /* yok */ }
    if (hemen && ben) { try { sessionStorage.removeItem(HK); } catch (e) { /* yok */ } if (v.ben < 0) { hemenOtur(); return; } }
    // Bekleyen masaya (davet bağlantısı ya da lobiden "Katıl") gelen, boş yer varsa kendiliğinden oturur
    if (otoOtur && ben) {
      otoOtur = false;
      var by = v.koltuk.findIndex(function (x) { return !x; });
      if (v.ben < 0 && by >= 0 && (!o || !o.el)) {
        istek({ islem: 'otur', masa: masaNo, koltuk: by }).then(yeniDurum).catch(function () { durum(); });
      }
    }
    masaCiz(); cizEl(); uyanikTut();
    zamanla(v.sonra != null ? v.sonra : bostaAra());
  }
  // Canlı haber (Realtime) açıksa seyrek sor; kapalıysa ve masada başka insan varsa sık sor ki hamlesi geç görünmesin
  function bostaAra() {
    if (acik) return 20000;
    return v && v.koltuk.some(function (s, i) { return s && !s.bot && i !== v.ben; }) ? 2500 : 5000;
  }
  function zamanla(ms) { clearTimeout(zam); if (!kutu || !masaNo) return; zam = setTimeout(durum, Math.max(400, Math.min(ms, bostaAra()))); }
  // Oyun sürerken ekran kendiliğinden kararmasın (sıra beklerken telefon uyuyup oyuncu "uzakta" sayılmasın)
  function uyanikTut() {
    var gerek = !!(kutu && masaNo && v && v.ben >= 0 && v.oyun && v.oyun.el && !v.oyun.oyunBitti && !document.hidden);
    if (!gerek) { if (kilit) { try { kilit.release(); } catch (e) { /* yok */ } kilit = null; } return; }
    if (kilit || !navigator.wakeLock) return;
    kilit = 1;
    try { navigator.wakeLock.request('screen').then(function (k) { if (kilit !== 1) { k.release(); return; } kilit = k; k.addEventListener('release', function () { if (kilit === k) kilit = null; }); }, function () { kilit = null; }); } catch (e) { kilit = null; }
  }
  var lobiZ = 0;
  function lobi() {
    clearTimeout(lobiZ);
    var tekrar = function (ms) { clearTimeout(lobiZ); lobiZ = setTimeout(function () { if (kutu && !masaNo && !document.hidden) { if (bekleyenTur || aciliyor) tekrar(ms); else lobi(); } }, ms); };
    istek({ islem: 'lobi' }).then(function (r) {
      (r.masalar || []).forEach(function (m) { if (m.tur === 'tavla' && m.koltuk) m.koltuk = m.koltuk.slice(0, 2); });   // tavla 2 kişilik
      if (!kutu || masaNo) return;
      if (!bekleyenTur && !aciliyor && imza(r.masalar) !== imza(lobiVeri) || !kutu.querySelector('.oo2-bolum,.oo2-adsor')) lobiCiz(r.masalar); else lobiVeri = r.masalar || [];
      var eh = kutu.querySelector('.m-err[data-lobi-hata]'); if (eh) eh.remove();
      tekrar(acik ? 45000 : 10000);   // canlı haber gelmese de liste eskimesin
    })
      .catch(function () {
        if (!kutu || masaNo) return;
        if (!kutu.querySelector('[data-lobi-hata]')) lobiCiz(lobiVeri, 'Masalar yüklenemedi. İnternet bağlantınızı kontrol edin; bağlantı gelince kendiliğinden yenilenir.');
        tekrar(4000);
      });
  }
  function hamle(body, sonra) {
    body.masa = masaNo;
    var n = ++istekNo, no = masaNo; hamleUcus++; bekleyen = null;
    return istek(body).then(function (r) { hamleUcus--; if (no !== masaNo) return; if (sonra) sonra(); yeniDurum(r, n); }).catch(function (er) {
      hamleUcus--; if (no !== masaNo) return;
      gonderiliyor = false; sonImza = '';   // ekranda öne alınmış hamle geri alınsın: sıradaki durum baştan çizilir
      if (window.CD_TAVLA) window.CD_TAVLA.hataSonrasi();
      if (window.CD_KART) window.CD_KART.hataSonrasi();
      toast((er && er.hata) || (er && er.status === 'net' ? 'İnternet bağlantınızı kontrol edin.' : 'Bir sorun çıktı, tekrar deneyin.'));
      durum();
    });
  }
  // Taşı at: sunucu cevabını beklemeden ıstakadan kaldır (akıcı görünsün)
  function tasAt(t) {
    if (!atmaAsamasi()) return;
    var o0 = v.oyun;
    if (cezali(t) && cezaOnay !== t) { secili = t; cezaOnay = t; cizEl(); toast(cezali(t) === 'okey' ? (o0.acti[v.ben] && Object.keys(isleyenler(t)).length ? 'Okeyi atarsanız 101 ceza yazılır. Masadaki yeşil çerçeveli pere sürükleyip koyabilirsiniz. Yine de atmak için bir daha atın.' : 'Okeyi atarsanız 101 ceza yazılır. Yine de atmak için bir daha atın.') : 'Bu taş masadaki bir pere gidiyor; atarsanız 101 ceza yazılır. Yeşil çerçeveli pere sürükleyin ya da yine de atmak için bir daha atın.', true); return; }
    var o = v.oyun, j = istaka.yer.indexOf(t);
    if (j >= 0) istaka.yer[j] = null;
    o.elim = o.elim.filter(function (x) { return x !== t; }); o.atilan[v.ben].push(t);
    secili = null; cezaOnay = null; gonderiliyor = true; masaCiz(); cizEl(); sesCal('tas');
    hamle({ islem: o.elim.length === 0 && !yuzMu() ? 'bitir' : 'at', tas: t });
  }
  function hemenOtur() {   // ilk boş (yoksa bilgisayarın) sandalyesine otur; masada başka insan yoksa başlat
    var i = v.koltuk.findIndex(function (s) { return !s; });
    if (i < 0) i = v.koltuk.findIndex(function (s) { return s && s.bot; });
    if (i < 0) { toast('Bu masa dolu.'); masaCiz(); cizEl(); return; }
    istek({ islem: 'otur', masa: masaNo, koltuk: i }).then(function (r) {
      var oyunYok = !r.oyun || !r.oyun.el || r.oyun.oyunBitti, baskaInsan = r.koltuk.some(function (s, k) { return s && !s.bot && k !== r.ben; });
      if (oyunYok && !baskaInsan) return hamle({ islem: 'basla' });
      yeniDurum(r);
    }).catch(function (er) { toast((er && er.hata) || 'Oturulamadı, tekrar deneyin.'); durum(); });
  }
  var aciliyor = null;
  function yeniMasa(tur) {   // oyuna dokununca: sunucu yeni masa verir, açan kişi oturur
    if (aciliyor) return;
    if (!ben) { bekleyenTur = tur; lobiCiz(lobiVeri); return; }   // önce adını sor; ad gelince masa açılır
    aciliyor = tur; lobiCiz(lobiVeri);
    istek({ islem: 'yeni', tur: tur }).then(function (r) {
      aciliyor = null;
      if (r && r.no) { hazir = r; location.hash = '#/oyun/' + r.no; } else lobiCiz(lobiVeri);   // masanın durumu geldi: masa açılırken bir daha sorulmaz
    }).catch(function (er) {
      aciliyor = null;
      toast((er && er.hata) || (er && er.status === 'net' ? 'İnternet bağlantınızı kontrol edin.' : 'Masa açılamadı, tekrar deneyin.'));
      if (er && er.status === 401) { ben = null; try { localStorage.removeItem(K); } catch (e) { /* yok */ } bekleyenTur = tur; }
      lobiCiz(lobiVeri);
    });
  }
  var lobiT = 0, lobiSon = 0;
  function lobiSonra() {   // masalarda her hamlede haber gelir; lobi en çok 4 sn'de bir yenilensin
    if (lobiT) return;
    lobiT = setTimeout(function () { lobiT = 0; lobiSon = Date.now(); if (kutu && !masaNo && !bekleyenTur && !aciliyor) lobi(); }, Math.max(300, 4000 - (Date.now() - lobiSon)));
  }

  /* ---------- Realtime haberi ---------- */
  function adres() { return C.MEYDAN.url.replace(/^http/, 'ws').replace('/rest/v1', '/realtime/v1/websocket') + '?apikey=' + C.MEYDAN.key + '&vsn=1.0.0'; }
  function gonder(w, konu, olay, y) { var ref = String(++sira); try { w.send(JSON.stringify({ topic: konu, event: olay, payload: y, ref: ref, join_ref: konu === KONU ? katil || ref : null })); } catch (e) { /* yok say */ } return ref; }
  function kes() { clearTimeout(wsT); clearInterval(nabiz); acik = false; var w = ws; ws = null; if (w) { w.onclose = w.onmessage = null; try { w.close(); } catch (e) { /* yok say */ } } }
  function bagla() {
    if (ws || document.hidden || !kutu || !window.WebSocket) return;
    var w; try { w = new WebSocket(adres()); } catch (e) { return; }
    ws = w; katil = '';
    w.onopen = function () { katil = gonder(w, KONU, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: false } }); nabiz = setInterval(function () { gonder(w, 'phoenix', 'heartbeat', {}); }, 25000); };
    w.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (!m || m.topic !== KONU) return;
      var y = m.payload || {};
      if (m.event === 'phx_reply' && m.ref === katil) { if (y.status === 'ok') { acik = true; deneme = 0; if (masaNo) durum(); } else { deneme = 9; w.close(); } }
      else if (m.event === 'broadcast' && y.event === 'masa') { var no = y.payload && +y.payload.masa; if (masaNo && no === masaNo) durum(); else if (!masaNo) lobiSonra(); }
      else if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
    };
    w.onclose = function () { if (ws !== w) return; kes(); if (!document.hidden && kutu) wsT = setTimeout(bagla, [3000, 10000, 30000, 60000][Math.min(deneme++, 3)]); };
  }
  document.addEventListener('visibilitychange', function () {
    if (!kutu) return;
    if (document.hidden) { kes(); clearTimeout(zam); clearTimeout(lobiZ); uyanikTut(); } else { deneme = 0; bagla(); if (masaNo) durum(); else lobi(); uyanikTut(); }
  });
  window.addEventListener('online', function () { if (!kutu || document.hidden) return; bolgesiz = 0; deneme = 0; if (!ws) bagla(); if (masaNo) durum(); else lobi(); });
  window.addEventListener('offline', function () { if (kutu && masaNo && v) bagSerit(true); });
  // Parmak ekrandayken gelen durum bekletilir: dokunulan taş/kart o anda yeniden çizilip dokunuş boşa gitmesin
  function parmakBit() {
    parmak = 0;
    if (bekleyen) setTimeout(function () { var b = bekleyen; if (b && !parmak && !sur) { bekleyen = null; yeniDurum(b[0], b[1]); } }, 60);
  }
  document.addEventListener('pointerdown', function (e) { if (kutu && masaNo && kutu.contains(e.target)) parmak = Date.now(); }, true);
  document.addEventListener('pointerup', parmakBit, true);
  document.addEventListener('pointercancel', parmakBit, true);

  /* ---------- dokunmalar ---------- */
  // masadayken her dokunuş sesi uyandırır (iPhone sesi ancak dokunuşla açar; arama ya da uyku sonrası yeniden kapanabilir)
  ['touchend', 'click', 'keydown'].forEach(function (ad) { document.addEventListener(ad, function () { if (kutu && masaNo) sesUyandir(); }, true); });
  document.addEventListener('click', function (e) {
    if (kutu && masaNo && e.target.closest && e.target.closest('#khDavet [data-ok="davet"]')) { davetPaylas(); return; }
    if (!kutu || !kutu.contains(e.target)) return;
    if (Date.now() - surBitti < 450) return;   // sürükleme bitti, dokunma sayılmasın
    var ym = e.target.closest('[data-yeni]'); if (ym && !ym.disabled) { yeniMasa(ym.getAttribute('data-yeni')); return; }
    var y = e.target.closest('[data-yuva]');
    if (y) { yuvaDokun(+y.getAttribute('data-yuva')); return; }
    var pb = e.target.closest('[data-per]');
    if (pb && secili != null) { pereKoy(secili, +pb.getAttribute('data-per')); return; }
    var pd = yuzMu() && secili != null && e.target.closest('[data-pid]');
    if (pd) { toast(perNeden(secili), true); return; }
    var b = e.target.closest('[data-ok]'); if (!b || b.disabled) return;
    var n = b.getAttribute('data-ok');
    if (n === 'puan-kapat') { if (e.target === b) { puanAcik = false; masaCiz(); cizEl(); } return; }
    if (n === 'ses') { sesAyarla(!sesAcik); masaCiz(); cizEl(); if (sesAcik) setTimeout(function () { sesCal(tavlaMi() ? 'tok' : kartMi() ? 'kart' : 'tas'); }, 350); toast(sesAcik ? 'Oyun sesleri açık.' : 'Oyun sesleri kapalı.'); return; }
    if (n === 'puan') { puanAcik = !puanAcik; masaCiz(); cizEl(); return; }
    if (n === 'diz') { dizSira = (dizSira + 1) % 2; diz(dizSira === 1 ? 1 : 0); toast(dizSira === 1 ? 'Çiftler yan yana dizildi.' : 'Perler yan yana dizildi.'); return; }
    if (n === 'hemen') { hemenOtur(); return; }
    if (n === 'yenile') { b.disabled = true; hataSay = 0; durum(); return; }
    if (n === 'vazgec') { bekleyenTur = null; lobiCiz(lobiVeri); return; }
    if (n === 'davet') { davetPaylas(); return; }
    if (n === 'otur') { hamle({ islem: 'otur', koltuk: +b.getAttribute('data-k') }); return; }
    if (n === 'kalk') { if (!b.classList.contains('emin')) { b.classList.add('emin'); b.textContent = 'Emin misiniz?'; return; } hamle({ islem: 'kalk' }); return; }
    if (n === 'cek') { if (!siradaMi() || v.oyun.asama !== 'cek' || gonderiliyor) return; gonderiliyor = true; masaCiz(); cizEl(); hamle({ islem: 'cek', kaynak: b.getAttribute('data-kaynak') }); return; }
    if (n === 'at') { if (secili == null) { if (atmaAsamasi()) toast('Önce atacağınız taşa dokunun.'); return; } tasAt(secili); return; }
    if (n === 'bitir') { var bt = bitirTasi(); if (bt == null) return; gonderiliyor = true; cizEl(); hamle({ islem: 'bitir', tas: bt }); return; }
    if (n === 'ac') { var p = planHesap(); if (!p) return; gonderiliyor = true; cizEl(); hamle({ islem: 'ac', gruplar: p.gruplar }, function () { plan = null; sonraDiz = true; }); return; }
    if (n === 'geri') { gonderiliyor = true; cizEl(); hamle({ islem: 'geri' }); return; }
    if (n === 'basla' || n === 'dondum') { b.disabled = true; hamle({ islem: n }); }
  });

  /* ---------- sürükleyerek dizme ---------- */
  var sur = null, surBitti = 0;
  function noktadaki(x, y) { var el = document.elementFromPoint(x, y); return el && kutu && kutu.contains(el) ? el : null; }
  function hedefTemizle() { var h = kutu && kutu.querySelectorAll('.hedef,.hedef-at'); if (h) for (var i = 0; i < h.length; i++) h[i].classList.remove('hedef', 'hedef-at'); }
  function birak(el) {   // sürüklenen taşın bırakıldığı yer
    if (!el) return null;
    var y = el.closest('[data-yuva]'); if (y) return { yuva: +y.getAttribute('data-yuva'), el: y };
    if (!atmaAsamasi()) return null;
    var a = el.closest('.ok2-at,[data-ok="at"]'); if (a) return { at: true, el: a };
    var p = el.closest('[data-pid]');
    if (p && yuzMu() && v.oyun.acti[v.ben] && isleyenler(sur.t)[+p.getAttribute('data-pid')]) return { per: +p.getAttribute('data-pid'), el: p };
    return null;
  }
  // Taşı i yuvasına koy: boşsa oraya, doluysa oradakileri boş yere doğru kaydırarak araya sok
  function arayaKoy(t, i) {
    var yer = istaka.yer, j = yer.indexOf(t);
    if (j === i) return;
    yer[j] = null;
    if (yer[i] != null) {
      var k = i, gor = gorunen(); while (k < gor && yer[k] != null) k++;
      if (k < gor) { for (; k > i; k--) yer[k] = yer[k - 1]; }
      else { k = i; while (k >= 0 && yer[k] != null) k--; if (k < 0) { yer[j] = yer[i]; yer[i] = t; return; } for (; k < i; k++) yer[k] = yer[k + 1]; }
    }
    yer[i] = t;
  }
  document.addEventListener('pointerdown', function (e) {
    if (!kutu || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var tas = e.target.closest && e.target.closest('.ok-yuva .ok-tas'); if (!tas || !kutu.contains(tas)) return;
    var y = tas.closest('[data-yuva]'), t = istaka && istaka.yer[+y.getAttribute('data-yuva')];
    if (t == null) return;
    sur = { t: t, x0: e.clientX, y0: e.clientY, kaynak: y, rect: tas.getBoundingClientRect(), boy: getComputedStyle(tas).fontSize, el: null };
  });
  document.addEventListener('pointermove', function (e) {
    if (!sur) return;
    if (!sur.el) {
      if (Math.abs(e.clientX - sur.x0) + Math.abs(e.clientY - sur.y0) < 8) return;
      sur.el = document.createElement('div'); sur.el.className = 'ok-surukle';
      sur.el.style.width = sur.rect.width + 'px'; sur.el.style.height = sur.rect.height + 'px';
      sur.el.innerHTML = tasHtml(sur.t); sur.el.style.fontSize = sur.boy; document.body.appendChild(sur.el);
      sur.kaynak.classList.add('kaynak');
      if (atmaAsamasi()) { var a = kutu.querySelector('.ok2-at'); if (a) a.classList.add('hazir'); }
    }
    e.preventDefault();
    sur.el.style.left = e.clientX + 'px'; sur.el.style.top = e.clientY + 'px';
    hedefTemizle();
    var b = birak(noktadaki(e.clientX, e.clientY));
    if (b) b.el.classList.add(b.at ? 'hedef-at' : 'hedef');
  }, { passive: false });
  function surBit(e, iptal) {
    if (!sur) return;
    var s_ = sur; sur = null;
    if (!s_.el) return;   // sürüklenmedi: normal dokunma
    s_.el.remove(); s_.kaynak.classList.remove('kaynak'); hedefTemizle(); surBitti = Date.now();
    if (iptal) { cizEl(); return; }
    sur = s_; var bel = noktadaki(e.clientX, e.clientY), b = birak(bel); sur = null;
    if (!b) { if (yuzMu() && bel && bel.closest('[data-pid]')) toast(perNeden(s_.t), true); cizEl(); return; }
    if (b.yuva != null) { arayaKoy(s_.t, b.yuva); secili = null; istakaKaydet(); cizEl(); return; }
    if (b.per != null) { pereKoy(s_.t, b.per); return; }
    if (b.at) tasAt(s_.t);
  }
  document.addEventListener('pointerup', function (e) { surBit(e, false); });
  document.addEventListener('pointercancel', function (e) { surBit(e, true); });

  var boyT = 0;
  window.addEventListener('resize', function () {
    clearTimeout(boyT);
    boyT = setTimeout(function () { if (kutu && masaNo && v && v.oyun && v.oyun.elim && !kartMi() && !sur) { istakaYukle(); cizEl(); } }, 200);
  });
  function yuvaDokun(i) {
    var t = istaka.yer[i];
    if (secili == null) { if (t != null) { secili = t; cezaOnay = null; cizEl(); } return; }
    if (t === secili) { secili = null; cizEl(); return; }
    if (t != null && atmaAsamasi()) { secili = t; cezaOnay = null; cizEl(); return; }   // atma sırasında başka taşa dokunmak seçimi değiştirir
    var j = istaka.yer.indexOf(secili);
    istaka.yer[j] = t == null ? null : t; istaka.yer[i] = secili;
    secili = null; istakaKaydet(); cizEl();
  }
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!kutu || !f || !f.hasAttribute || !f.hasAttribute('data-ok-ad')) return;
    e.preventDefault();
    var ad = f.elements.ad.value.trim(), btn = f.querySelector('button');
    if (ad.length < 2) { f.elements.ad.focus(); return; }
    btn.disabled = true;
    C.sb('/rpc/kahve_katil', { method: 'POST', body: { ad: ad, jeton: null } }).then(function (r) {
      btn.disabled = false;
      if (!r || r.hata) { f.outerHTML = adFormu((r && r.hata) || 'Bir sorun çıktı.'); return; }
      ben = { jeton: r.jeton, ad: r.ad, k: r.k }; kaydet(ben);
      if (window.CD_KAHVE) window.CD_KAHVE.adDegisti();
      if (masaNo) { otoOtur = true; durum(); }
      else if (bekleyenTur) { var bt = bekleyenTur; bekleyenTur = null; yeniMasa(bt); }
      else lobi();
    }).catch(function () { btn.disabled = false; toast('Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar Devam\'a basın.', true); });
  });

  /* Masadayken ekran kaymasın: tek parmakla sürükleyince sayfa esnemesin/kaymasın (iOS lastik etkisi, Android aşağı çekip yenileme).
     Kendi içinde kayan yerler (sohbet listesi, 101 perleri, seçim kutusu, yazı kutusu) ve sayfa ekrana sığmıyorsa sayfanın kendisi kayar.
     İki parmakla büyütme serbest. Uzun basınca çıkan menü de yazı kutusu ve sohbet dışında açılmaz. */
  function kayabilir(el, dy) {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return true;
      var oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        if (dy > 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;   // ucuna gelmişse sayfaya geçmesin
        if (dy === 0) return true;
      }
    }
    return document.documentElement.scrollHeight > window.innerHeight + 2;
  }
  var kilitY = 0, kilitli = false;
  function kilitBas(e) { kilitY = e.touches.length ? e.touches[0].clientY : 0; }
  function kilitKay(e) {
    if (!e.cancelable || e.touches.length !== 1) return;
    var dy = e.touches[0].clientY - kilitY;
    if (!kayabilir(e.target, dy)) e.preventDefault();
  }
  function kilitMenu(e) {
    var t = e.target;
    if (t && t.closest && t.closest('input,textarea,[contenteditable],.kh-liste,.kh-pencere-kutu')) return;
    e.preventDefault();
  }
  function kaymaKilidi(ac) {
    if (ac === kilitli) return; kilitli = ac;
    var f = ac ? 'addEventListener' : 'removeEventListener';
    document[f]('touchstart', kilitBas, { passive: true });
    document[f]('touchmove', kilitKay, { passive: false });
    document[f]('contextmenu', kilitMenu);
  }

  var kahveYuk = null;
  function sohbetAc(no) {   // masa sohbeti (kahve.js)
    var ac = function () { if (masaNo === no && window.CD_KAHVE) { window.CD_KAHVE.masaAc(no); } };
    if (window.CD_KAHVE) { ac(); return; }
    if (!kahveYuk) kahveYuk = new Promise(function (ok, red) { var sc = document.createElement('script'); sc.src = new URL(KAHVE_JS, location.href).href; sc.onload = ok; sc.onerror = function () { kahveYuk = null; red(); }; document.head.appendChild(sc); });
    kahveYuk.then(ac, function () { /* sohbetsiz devam */ });
  }

  window.CD_OKEY = {
    ac: function (el, no) {
      kutu = el; masaNo = no || 0; v = null; secili = null; ben = kimlik(); oncekiEl = null; oncekiAtilan = null; puanAcik = false; gonderiliyor = false;
      document.documentElement.classList.toggle('ok-modu', !!masaNo);   // masada site başlığı gizlenir (site.css)
      kaymaKilidi(!!masaNo);
      clearTimeout(zam);
      motorYukle();
      bekleyenTur = null; aciliyor = null; otoOtur = !!masaNo;
      istekNo++; uygulanan = 0; hamleUcus = 0; sonImza = ''; hataSay = 0; parmak = 0; bekleyen = null; yuk = false; tekrarIste = false; bagSerit(false);
      var hz = hazir; hazir = null;
      if (masaNo) sesHazirla();   // ses dosyası masa açılırken iner: ilk hamlede hazır olsun
      if (masaNo && hz && hz.no === masaNo) { yeniDurum(hz); sohbetAc(masaNo); }   // masayı az önce biz açtık: durumu elimizde
      else if (masaNo) { kutu.innerHTML = '<p class="muted ok2-aciliyor">Masa açılıyor…</p>'; durum(); sohbetAc(masaNo); }
      else { kutu.innerHTML = sekmeler('okey') + '<p class="muted">Masalar yükleniyor…</p>'; lobi(); }
      deneme = 0; bagla();
    },
    kapat: function () {
      // oyun başlamadan masadan çıkan kalksın (lobide boş masa görünmesin)
      if (masaNo && v && v.ben >= 0 && (!v.oyun || !v.oyun.el)) istek({ islem: 'kalk', masa: masaNo }).catch(function () { /* yok say */ });
      if (window.CD_KAHVE) window.CD_KAHVE.masaKapat();
      if (window.CD_TAVLA) window.CD_TAVLA.kapat();
      kabuk = null;
      clearTimeout(lobiT); lobiT = 0; clearTimeout(lobiZ); bagSerit(false); bekleyen = null; parmak = 0;
      document.documentElement.classList.remove('ok-modu'); kaymaKilidi(false); kutu = null; masaNo = 0; v = null; uyanikTut(); clearTimeout(zam); clearInterval(sayT); kes(); var t = $('okToast'); if (t) t.remove(); },
    sekmeler: sekmeler
  };
})();
