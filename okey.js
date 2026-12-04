/* Köy Kahvesi · Okey masaları (#/okey lobi, #/okey/1 masa).
   Bu dosya yalnız okey sayfası açılınca indirilir (app.js: okeyAc).

   Hakem sunucudadır (supabase/functions/okey): taşları o dağıtır, hamleleri o denetler; tarayıcıya yalnız kendi eliniz gelir.
   Oyuncu adı Köy Kahvesi'ndeki takma addır (aynı jeton: localStorage 'cd-kahve').
   Masada bir şey değişince Realtime "okey" kanalına haber gelir, sayfa durumu yeniden sorar; bağlantı yoksa birkaç saniyede bir sorar.
   Istaka (taşların sırası) yalnız bu telefonda tutulur (localStorage 'cd-okey-istaka').
   Kullanım: taşa dokunun (kalkar), sonra boş yere ya da başka taşa dokunun (yer değiştirir). "At" seçili taşı atar,
   "Bitir" seçili taşı atıp eli bitirir (sunucu kontrol eder). "Seri diz" / "Çift diz" taşları kendiliğinden dizer. */
(function () {
  'use strict';
  var C = window.CD, esc = C.esc;
  var URL_ = C.MEYDAN.url.replace('/rest/v1', '/functions/v1/okey');
  var K = 'cd-kahve', IK = 'cd-okey-istaka', KONU = 'realtime:okey';
  var RENK = ['sari', 'mavi', 'siyah', 'kirmizi'], RENK_AD = ['Sarı', 'Mavi', 'Siyah', 'Kırmızı'], ISARET = ['●', '■', '▲', '◆'];
  var YER = 26;   // ıstakada 2 sıra × 13 yer (101'de 2 × 16)
  var Y101 = null, y101Yuk = false, cezaOnay = null;   // 101 kural motoru (yalnız önizleme için), cezalı atış onayı
  var kutu = null, masaNo = 0, v = null, secili = null, istaka = null, yuk = false, tekrarIste = false, zam = 0, sayT = 0, mesaj = '', ben = null;
  var ws = null, sira = 0, katil = '', nabiz = 0, wsT = 0, deneme = 0, acik = false;

  function $(id) { return document.getElementById(id); }
  function kimlik() { try { var j = JSON.parse(localStorage.getItem(K) || 'null'); return j && j.jeton ? j : null; } catch (e) { return null; } }
  function kaydet(j) { try { localStorage.setItem(K, JSON.stringify(j)); } catch (e) { /* yok say */ } }
  function istek(body) {
    var b = ben || kimlik(); if (b) body.jeton = b.jeton;
    return fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.MEYDAN.key }, body: JSON.stringify(body), cache: 'no-store' })
      .catch(function () { throw { status: 'net' }; })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw { status: r.status, hata: j && j.hata }; return j; }); });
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

  /* ---------- ıstaka (yalnız bu telefonda) ---------- */
  function duz(a) { return [].concat.apply([], a); }
  function yuzMu() { return !!(v && v.oyun && v.oyun.tur === '101'); }
  function motorYukle() {   // 101 önizlemesi için sunucunun kural dosyası (yüklenemezse karar yine sunucuda)
    if (Y101 || y101Yuk) return; y101Yuk = true;
    try {
      new Function('u', 'return import(u)')(new URL('supabase/functions/okey/motor101.mjs?v=20261204y1', location.href).href)
        .then(function (m) { Y101 = m; if (v) cizEl(); }).catch(function () { /* önizlemesiz devam */ });
    } catch (e) { /* eski tarayıcı */ }
  }
  function istakaYukle() {
    var el = v && v.oyun && v.oyun.elim; if (!el) { istaka = null; return; }
    YER = yuzMu() ? 32 : 26;
    if (yuzMu()) motorYukle();
    var anahtar = masaNo + ':' + v.oyun.el, kayit = null;
    try { kayit = JSON.parse(localStorage.getItem(IK) || 'null'); } catch (e) { /* yok say */ }
    if (!istaka || istaka.a !== anahtar) istaka = kayit && kayit.a === anahtar ? kayit : { a: anahtar, yer: [] };
    var yer = istaka.yer, var_ = {};
    while (yer.length < YER) yer.push(null);
    el.forEach(function (t) { var_[t] = 1; });
    for (var i = 0; i < YER; i++) if (yer[i] != null && !var_[yer[i]]) yer[i] = null;   // atılan taş
    var konan = {}; yer.forEach(function (t) { if (t != null) konan[t] = 1; });
    var yeni = el.filter(function (t) { return !konan[t]; });
    if (yeni.length === el.length) { seriDiz(true); return; }   // yeni el: kendiliğinden diz
    yeni.forEach(function (t) { for (var i = 0; i < YER; i++) if (yer[i] == null) { yer[i] = t; return; } });
    istakaKaydet();
  }
  function istakaKaydet() { try { localStorage.setItem(IK, JSON.stringify(istaka)); } catch (e) { /* yok say */ } }
  function sirala(dizi, cift) {
    var o = okeyBilgi();
    function anah(t) { if (okeyMi(t)) return 999; var r = t >= 104 ? o.r : renkNo(t), s = t >= 104 ? o.s : sayiNo(t); return cift ? s * 10 + r : r * 20 + s; }
    return dizi.slice().sort(function (a, b) { return anah(a) - anah(b); });
  }
  // Seri diz: renk renk sıralar, sıra bozulunca bir boşluk bırakır; okeyler sona
  function seriDiz(sessiz) {
    if (yuzMu()) { diz101(false, sessiz); return; }
    var el = v.oyun.elim, s = sirala(el, false), yer = [], o = okeyBilgi(), onc = null;
    s.forEach(function (t) {
      var r = t >= 104 ? o.r : renkNo(t), n = t >= 104 ? o.s : sayiNo(t);
      if (onc && !okeyMi(t) && (onc.r !== r || n - onc.n > 1) && yer.length && yer.length % 13) yer.push(null);
      if (yer.length === 13 && yer[12] == null) { /* satır başı */ }
      yer.push(t); onc = okeyMi(t) ? onc : { r: r, n: n };
    });
    if (yer.length > YER) yer = s.slice();
    while (yer.length < YER) yer.push(null);
    istaka.yer = yer; istakaKaydet(); secili = null;
    if (!sessiz) cizEl();
  }
  // Çift diz: aynı taşlar yan yana, çiftler önde
  function ciftDiz() {
    if (yuzMu()) { diz101(true); return; }
    var s = sirala(v.oyun.elim, true), o = okeyBilgi(), say = {}, ciftler = [], tekler = [], ok = [];
    function an(t) { return t >= 104 ? o.r * 13 + o.s : renkNo(t) * 13 + sayiNo(t); }
    s.forEach(function (t) { if (okeyMi(t)) ok.push(t); else (say[an(t)] = say[an(t)] || []).push(t); });
    Object.keys(say).forEach(function (k) { var a = say[k]; while (a.length >= 2) ciftler.push(a.shift(), a.shift()); tekler = tekler.concat(a); });
    var yer = ciftler.concat(ok, tekler);
    while (yer.length < YER) yer.push(null);
    istaka.yer = yer.slice(0, YER); istakaKaydet(); secili = null; cizEl();
  }

  /* ---------- 101: ıstakadaki perler ---------- */
  function sutun() {   // ıstakanın ekranda kaç sütun olduğu (dik telefonda az)
    var e = document.querySelector('.ok-istaka');
    if (!e) return window.matchMedia && matchMedia('(max-width:600px) and (orientation:portrait)').matches ? (YER === 32 ? 8 : 9) : YER / 2;
    var n = getComputedStyle(e).gridTemplateColumns.split(' ').filter(Boolean).length;
    return n > 0 ? n : YER / 2;
  }
  // Perleri satır bölmeden, aralarında bir boşlukla yerleştir; sığmazsa sıkıştır
  function yerlestir(bloklar, kalan) {
    var c = sutun(), yer = [], i;
    bloklar.forEach(function (b) {
      var sutunda = yer.length % c;
      if (sutunda && sutunda + b.length > c) while (yer.length % c) yer.push(null);
      yer = yer.concat(b);
      if (yer.length % c) yer.push(null);
    });
    for (i = 0; i < kalan.length; i++) yer.push(kalan[i]);
    if (yer.length > YER) { yer = []; bloklar.forEach(function (b) { yer = yer.concat(b, [null]); }); yer = yer.concat(kalan); }
    if (yer.length > YER) yer = duz(bloklar).concat(kalan);
    while (yer.length < YER) yer.push(null);
    return yer.slice(0, YER);
  }
  function diz101(cift, sessiz) {
    var el = v.oyun.elim, o = okeyBilgi(), bloklar = [], kul = {};
    if (Y101) {
      if (cift) { var c = Y101.ciftler(el, o); if (c.length) bloklar = [[].concat.apply([], c)]; }
      else bloklar = Y101.enIyiPerler(el, o, 1, 20000).perler;
    }
    bloklar.forEach(function (b) { b.forEach(function (t) { kul[t] = 1; }); });
    var kalan = sirala(el.filter(function (t) { return !kul[t]; }), cift);
    istaka.yer = yerlestir(bloklar, kalan); istakaKaydet(); secili = null;
    if (!sessiz) cizEl();
  }
  // Istakada yan yana duran taş grupları (boşluk ve satır sonu ayırır)
  function bloklar() {
    var c = sutun(), b = [], cur = [];
    for (var i = 0; i < YER; i++) {
      var t = istaka.yer[i];
      if (t == null || (i % c === 0 && cur.length)) { if (cur.length) b.push(cur); cur = []; }
      if (t != null) cur.push({ t: t, i: i });
    }
    if (cur.length) b.push(cur);
    return b;
  }
  // Açılış / indirme önizlemesi: { gruplar, yuvalar, deger, cift }
  function onizle() {
    var o = v.oyun, acti = o.acti[v.ben], ok = okeyBilgi(), seri = [], cift = [], top = 0, ySeri = {}, yCift = {};
    bloklar().forEach(function (b) {
      var taslar = b.map(function (x) { return x.t; });
      if (b.length >= 3 && acti !== 'cift') {
        var p = Y101 ? Y101.perCoz(taslar, ok, ['seri', 'grup']) : { deger: 0 };
        if (p) { seri.push(taslar); top += p.deger; b.forEach(function (x) { ySeri[x.i] = 1; }); return; }
      }
      if (b.length % 2 === 0 && acti !== 'seri') {   // yan yana çiftler
        var parca = [], hepsi = true;
        for (var k = 0; k < b.length; k += 2) { var pr = [b[k].t, b[k + 1].t]; if (Y101 && !Y101.perCoz(pr, ok, ['cift'])) { hepsi = false; break; } parca.push(pr); }
        if (hepsi && (Y101 || b.length === 2)) { cift = cift.concat(parca); b.forEach(function (x) { yCift[x.i] = 1; }); }
      }
    });
    return { seri: seri, cift: cift, deger: top, ySeri: ySeri, yCift: yCift };
  }
  function isleyenler(t) {   // seçili taşın gidebileceği perler
    var o = v.oyun, ok = okeyBilgi(), r = {};
    (o.perler || []).forEach(function (p) { if (!Y101 ? p.tip !== 'cift' : Y101.isleyebilir(t, p, ok)) r[p.id] = 1; });
    return r;
  }
  function cezali(t) {
    var o = v.oyun; if (!Y101 || o.elim.length <= 1) return false;
    if (okeyMi(t)) return 'okey';
    var ok = okeyBilgi();
    return (o.perler || []).some(function (p) { return Y101.isleyebilir(t, p, ok); }) ? 'işlenebilir' : false;
  }
  function perlerCiz() {
    var o = v.oyun, ps = o.perler || [], sirada = v.ben >= 0 && !o.bitti && o.sira === v.ben && o.asama === 'at';
    var hedef = sirada && secili != null && o.acti[v.ben] ? isleyenler(secili) : {};
    if (!ps.length) return '<div class="ok-perler bos"><small>Masada açılmış per yok. Açmak için en az 101 ya da 5 çift gerekir.</small></div>';
    var sahipler = [0, 1, 2, 3].filter(function (q) { return ps.some(function (p) { return p.sahip === q; }); });
    return '<div class="ok-perler">' + sahipler.map(function (q) {
      return '<div class="ok-per-sahip"><b>' + esc((v.koltuk[q] || {}).ad || '') + (o.acti[q] === 'cift' ? ' <small>(çift)</small>' : '') + '</b><div class="ok-per-liste">' +
        ps.filter(function (p) { return p.sahip === q; }).map(function (p) {
          var h = hedef[p.id];
          return '<button type="button" class="ok-per' + (h ? ' isle' : '') + '" data-pid="' + p.id + '"' + (h ? ' data-per="' + p.id + '"' : ' tabindex="-1"') + '>' +
            p.taslar.map(function (t) { return tasHtml(t); }).join('') + '</button>';
        }).join('') + '</div></div>';
    }).join('') + '</div>';
  }

  /* ---------- çizim ---------- */
  function sekmeler(hangi) {
    return '<nav class="kh-sekme" aria-label="Köy Kahvesi bölümleri"><a href="#/kahve"' + (hangi === 'sohbet' ? ' aria-current="page"' : '') + '>Sohbet</a>' +
      '<a href="#/okey"' + (hangi === 'okey' ? ' aria-current="page"' : '') + '>Okey masaları</a></nav>';
  }
  function adFormu(hata) {
    return '<form class="m-form kh-katil" data-ok-ad novalidate>' + (hata ? '<p class="m-err">' + esc(hata) + '</p>' : '') +
      '<p style="margin:0">Masaya oturmak için önce bir ad seçin (sohbetteki adınızla aynıdır).</p>' +
      '<label class="m-l">Adınız<input name="ad" maxlength="20" autocomplete="nickname" placeholder="Örnek: Ahmet Amca"></label>' +
      '<button class="btn" type="submit">Devam</button></form>';
  }
  function lobiCiz(masalar, hata) {
    if (!kutu) return;
    var h = sekmeler('okey');
    if (hata) h += '<p class="m-err">' + esc(hata) + '</p>';
    if (!ben) h += adFormu();
    h += '<div class="ok-lobi">' + (masalar || []).map(function (m) {
      var bos = m.eski || !m.koltuk;
      var adlar = (m.koltuk || []).map(function (s) { return bos || !s ? '<li class="bos">Boş</li>' : '<li>' + esc(s.ad) + (s.bot ? ' <small>(bilgisayar)</small>' : '') + '</li>'; }).join('');
      var dolu = !bos && (m.koltuk || []).some(function (s) { return s && !s.bot; });
      return '<a class="ok-masa-kart" href="#/okey/' + m.no + '"><h2>Masa ' + m.no + '</h2><p class="ok-durum">' + (m.tur === '101' ? '101 okey' : 'Düz okey') + ' · ' +
        (!dolu ? 'boş, siz açın' : m.oyunda ? 'oyun sürüyor' : 'oyuncu bekliyor') + '</p><ul>' + adlar + '</ul><span class="btn">' + (dolu ? 'Masaya git' : 'Masayı aç') + '</span></a>';
    }).join('') + '</div>' +
      '<details class="kh-kural"><summary>Düz okey nasıl oynanır?</summary><ul>' +
      '<li>Her oyuncunun 14 taşı var; sırası gelen <b>desteden ya da soldakinin attığı taştan</b> bir taş alır, sonra bir taş atar.</li>' +
      '<li>Ortadaki <b>gösterge</b> taşının aynı renkte bir üstü <b>okey</b>dir; okey her taşın yerine geçer. Sahte okey (✿) okeyin kendisi gibi sayılır.</li>' +
      '<li>Elinizdeki 14 taşın hepsi per olunca (aynı sayı farklı renk 3-4 taş ya da aynı renk sıralı en az 3 taş, 12-13-1 olur) ya da 7 çift olunca, 15. taşı seçip <b>Bitir</b>e dokunun.</li>' +
      '<li>Herkes 20 puanla başlar. Biten olunca öbürleri 2, okey atarak ya da çiftle bitilince 4 puan kaybeder. 0\'a inen olunca oyun biter.</li>' +
      '<li>Masa dolmazsa boş yerlere bilgisayar oturur. Para, bahis, ödül yok; puanlar yalnız eğlence içindir.</li>' +
      '<li>Kaynak: <a href="https://www.pagat.com/rummy/okey.html" target="_blank" rel="noopener">Pagat, Okey kuralları</a>.</li></ul></details>' +
      '<details class="kh-kural"><summary>101 okey nasıl oynanır?</summary><ul>' +
      '<li>Her oyuncuya 21 taş (ilk oynayana 22) dağıtılır. Sırası gelen desteden çeker ya da soldakinin attığını alır; yerden aldığı taşı o el bir perde kullanmalıdır.</li>' +
      '<li><b>El açmak</b> için perlerinizi ıstakada yan yana dizin (perleri boşlukla ayırın): toplamı en az <b>101</b> olmalı. Okey yerine geçtiği taşın sayısını alır. Ya da en az <b>5 çift</b> ile açın.</li>' +
      '<li>Açtıktan sonra yeni per indirebilir, masadaki perlere taş <b>işleyebilirsiniz</b> (taşı seçip pere dokunun). Çiftle açan yalnız çift indirir ve işler.</li>' +
      '<li>Masadaki bir pere gidecek taşı ya da okeyi atmak <b>101 ceza</b>dır (son taş hariç).</li>' +
      '<li>Elinizde tek taş kalınca onu atıp bitersiniz. Biten −101 yazar; açanlar elinde kalan taşların toplamını, çiftle açanlar iki katını, açamayanlar 202 yazar. Okeyle ya da çiftle bitince puanlar katlanır.</li>' +
      '<li>Deste biterse el puansız biter. Oyun 5 el sürer, <b>puanı en az olan</b> kazanır.</li>' +
      '<li>Kaynak: <a href="https://www.pagat.com/rummy/okey101.html" target="_blank" rel="noopener">Pagat, 101 Okey kuralları</a>.</li></ul></details>';
    kutu.innerHTML = h;
  }
  function koltukSira(i) { return v.ben >= 0 ? (i - v.ben + 4) % 4 : i; }   // 0 ben, 1 sağ, 2 karşı, 3 sol
  function masaCiz() {
    if (!kutu || !v) return;
    var o = v.oyun, h = sekmeler('okey');
    h += '<div class="ok-ust"><a class="kh-link" href="#/okey">‹ Masalar</a><b>Masa ' + v.no + ' · ' + (v.tur === '101' ? '101 okey' : 'Düz okey') + (o && o.el ? ' · ' + o.el + (o.toplamEl ? '/' + o.toplamEl : '') + '. el' : '') + '</b>' +
      (v.ben >= 0 ? '<button type="button" class="btn btn-light ok-kucuk" data-ok="kalk">Masadan kalk</button>' : '') + '</div>';
    h += '<p class="m-err" id="okHata"' + (mesaj ? '' : ' hidden') + '>' + esc(mesaj) + '</p>';
    if (!o || !o.elim && !o.sayilar) h += bekleCiz();
    else h += oyunCiz();
    kutu.innerHTML = h;
    sayacKur();
  }
  function bekleCiz() {
    var h = '<div class="ok-bekle"><p>' + (v.ben >= 0 ? 'Diğer oyuncuları bekleyebilir ya da hemen başlayabilirsiniz. Boş yerlere bilgisayar oturur.' : 'Boş bir sandalyeye dokunup oturun.') + '</p><div class="ok-sandalyeler">';
    for (var i = 0; i < 4; i++) {
      var s = v.koltuk[i];
      h += '<div class="ok-sandalye' + (i === v.ben ? ' ben' : '') + '">' + (s ? '<b>' + esc(s.ad) + '</b>' + (s.bot ? '<small>bilgisayar</small>' : i === v.ben ? '<small>siz</small>' : '') :
        (v.ben < 0 && ben ? '<button type="button" class="btn" data-ok="otur" data-k="' + i + '">Otur</button>' : '<span class="bos">Boş</span>')) + '</div>';
    }
    h += '</div>';
    if (!ben) h += adFormu();
    if (v.ben >= 0) h += '<button type="button" class="btn ok-basla" data-ok="basla">Oyunu başlat</button>';
    return h + '</div>';
  }
  function oyuncuKutu(i, yer) {
    var s = v.koltuk[i] || {}, o = v.oyun, sirada = !o.bitti && o.sira === i, at = o.atilan[i] || [];
    return '<div class="ok-oyuncu ok-' + yer + (sirada ? ' sirada' : '') + '"><div class="ok-ad"><b>' + esc(s.ad || 'Boş') + '</b>' +
      (s.bot ? '<small>bilgisayar</small>' : s.uzakta ? '<small>uzakta</small>' : '') +
      (s.bot && v.ben < 0 && ben ? '<button type="button" class="kh-link" data-ok="otur" data-k="' + i + '">Yerine otur</button>' : '') + '</div>' +
      '<div class="ok-bilgi"><span>' + (o.sayilar ? o.sayilar[i] : 0) + ' taş</span><span>' + (o.puan ? o.puan[i] : '') + ' puan</span>' +
      (o.acti ? (o.acti[i] ? '<span class="ok-acti">açtı' + (o.acti[i] === 'cift' ? ' (çift)' : '') + '</span>' : '') : '') + '</div>' +
      (sirada && !s.bot && !s.uzakta ? '<div class="ok-sure"><i id="okSure' + i + '"></i></div>' : '') +
      '<div class="ok-atilan" aria-label="Attığı son taş">' + (at.length ? tasHtml(at[at.length - 1]) : '') + '</div></div>';
  }
  function oyunCiz() {
    var o = v.oyun, b = v.ben, oynuyor = b >= 0, sirada = oynuyor && !o.bitti && o.sira === b;
    var sol = (b + 3) % 4, solYer = o.atilan[oynuyor ? sol : 3] || [];
    var h = '<div class="ok-masa' + (sirada ? ' benim-siram' : '') + '">';
    if (oynuyor) {
      h += oyuncuKutu((b + 2) % 4, 'karsi') + oyuncuKutu(sol, 'sol') + oyuncuKutu((b + 1) % 4, 'sag');
    } else {
      for (var i = 0; i < 4; i++) h += oyuncuKutu(i, ['karsi', 'sag', 'alt', 'sol'][i]);
    }
    var cekmeli = sirada && o.asama === 'cek';
    h += '<div class="ok-orta">' +
      '<button type="button" class="ok-deste" data-ok="cek" data-kaynak="deste"' + (cekmeli && o.deste ? '' : ' disabled') + '><span>' + o.deste + '</span><small>Desteden çek</small></button>' +
      '<div class="ok-gosterge"><small>Gösterge</small>' + tasHtml(o.gosterge) + '</div>' +
      (oynuyor ? '<button type="button" class="ok-yer" data-ok="cek" data-kaynak="yer"' + (cekmeli && solYer.length ? '' : ' disabled') + '>' +
        (solYer.length ? tasHtml(solYer[solYer.length - 1]) : '<span class="ok-yer-bos"></span>') + '<small>Yerden al</small></button>' : '') +
      '</div>';
    var atMetin = o.tur === '101' ? (o.acti[b] ? 'Sıra sizde: per indirin, işleyin ya da bir taş atın' : 'Sıra sizde: elinizi açın ya da bir taş atın') : 'Sıra sizde: bir taş atın';
    if (oynuyor) h += '<div class="ok-ben-bilgi' + (sirada ? ' sirada' : '') + '"><b>' + (o.bitti ? 'El bitti' : sirada ? (o.asama === 'cek' ? 'Sıra sizde: taş çekin' : atMetin) : esc((v.koltuk[o.sira] || {}).ad || '') + ' oynuyor…') + '</b>' +
      (sirada ? '<div class="ok-sure"><i id="okSure' + b + '"></i></div>' : '') + '<span>' + o.puan[b] + ' puan</span></div>';
    h += '</div>';
    if (o.tur === '101') {
      if (o.not && !o.bitti) h += '<p class="ok-ceza">' + esc((v.koltuk[o.not.kim] || {}).ad || '') + ' ' + esc(o.not.neden) + ': ' + o.not.ceza + ' ceza puanı.</p>';
      h += '<div id="okPerler">' + perlerCiz() + '</div>';
    }
    if (oynuyor && o.elim) h += '<div id="okEl"></div>';
    if (v.koltuk[b] && v.koltuk[b].uzakta) h += '<div class="ok-uzakta"><p>Süreniz iki kez doldu, yerinize bilgisayar oynuyor.</p><button type="button" class="btn" data-ok="dondum">Yeniden ben oynayayım</button></div>';
    if (v.bekliyor) h += '<p class="ok-not">Masada etkin oyuncu kalmadı; oyun bekliyor.</p>';
    if (o.bitti) h += sonucCiz();
    return h;
  }
  function sonuc101() {
    var o = v.oyun, s = o.bitti, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    if (s.berabere) h += '<h2>' + esc(s.neden || 'El bitti') + ', el puansız bitti</h2><p>Elinde okey kalan 101 alır. Aynı dağıtıcı yeniden dağıtır.</p>';
    else h += '<h2>' + esc((v.koltuk[s.kazanan] || {}).ad || '') + ' bitti!</h2><p>' + (s.elden ? 'Elden bitti (hepsini birden açtı). ' : '') + (s.okeyle ? 'Okey atarak bitti. ' : '') + (s.ciftle ? 'Çiftle bitti. ' : '') + 'Puanı az olan iyidir.</p>';
    h += '<table class="ok-puan"><thead><tr><th></th><th>Bu el</th><th>Toplam</th></tr></thead><tbody>' + v.koltuk.map(function (k, i) {
      return '<tr' + (i === v.ben ? ' class="ben"' : '') + '><td>' + esc((k || {}).ad || '') + '</td><td>' + (s.skor ? s.skor[i] : 0) + '</td><td>' + o.puan[i] + '</td></tr>';
    }).join('') + '</tbody></table>';
    if (o.oyunBitti) h += '<p class="ok-kazanan">Oyun bitti (' + o.toplamEl + ' el). Kazanan: ' + o.oyunBitti.kazananlar.map(function (i) { return esc((v.koltuk[i] || {}).ad || ''); }).join(', ') + '</p>';
    h += '<p class="ok-not" id="okSonraki"></p>';
    if (v.ben >= 0) h += '<button type="button" class="btn" data-ok="basla">' + (o.oyunBitti ? 'Yeni oyun başlat' : 'Sonraki ele geç') + '</button>';
    return h + '</div></div>';
  }
  function sonucCiz() {
    if (v.oyun.tur === '101') return sonuc101();
    var o = v.oyun, s = o.bitti, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    if (s.berabere) h += '<h2>Deste bitti, el berabere</h2>';
    else if (s.kazanan != null) {
      h += '<h2>' + esc((v.koltuk[s.kazanan] || {}).ad || '') + ' bitti!</h2><p>' + (s.okeyle ? 'Okey atarak bitti. ' : '') + (s.cift ? 'Çiftle bitti. ' : '') +
        'Diğer oyuncular ' + s.kayip + ' puan kaybetti.</p>';
      if (s.el) h += '<div class="ok-acik-el">' + sirala(s.el, !!s.cift).map(function (t) { return tasHtml(t); }).join('') + '</div>';
    }
    h += '<table class="ok-puan"><tbody>' + v.koltuk.map(function (k, i) { return '<tr' + (i === v.ben ? ' class="ben"' : '') + '><td>' + esc((k || {}).ad || '') + '</td><td>' + o.puan[i] + '</td></tr>'; }).join('') + '</tbody></table>';
    if (o.oyunBitti) {
      h += '<p class="ok-kazanan">Oyun bitti. Kazanan: ' + o.oyunBitti.kazananlar.map(function (i) { return esc((v.koltuk[i] || {}).ad || ''); }).join(', ') + '</p>';
    }
    h += '<p class="ok-not" id="okSonraki"></p>';
    if (v.ben >= 0) h += '<button type="button" class="btn" data-ok="basla">' + (o.oyunBitti ? 'Yeni oyun başlat' : 'Sonraki ele geç') + '</button>';
    return h + '</div></div>';
  }
  function cizEl() {
    var e = $('okEl'); if (!e || !v || !v.oyun || !v.oyun.elim) return;
    if (yuzMu()) { cizEl101(e); return; }
    var o = v.oyun, sirada = !o.bitti && o.sira === v.ben, atabilir = sirada && o.asama === 'at';
    var h = '<div class="ok-istaka" role="group" aria-label="Istakanız">';
    for (var i = 0; i < YER; i++) {
      var t = istaka.yer[i];
      h += '<button type="button" class="ok-yuva' + (t != null && t === secili ? ' secili' : '') + '" data-yuva="' + i + '">' + (t != null ? tasHtml(t) : '') + '</button>';
    }
    h += '</div><div class="ok-dugmeler">' +
      '<button type="button" class="btn" data-ok="at"' + (atabilir && secili != null ? '' : ' disabled') + '>At</button>' +
      '<button type="button" class="btn ok-bitir" data-ok="bitir"' + (atabilir && secili != null ? '' : ' disabled') + '>Bitir</button>' +
      '<button type="button" class="btn btn-light" data-ok="seri">Seri diz</button>' +
      '<button type="button" class="btn btn-light" data-ok="cift">Çift diz</button>' +
      (o.gosterebilir ? '<button type="button" class="btn btn-light" data-ok="goster">Göstergeyi göster</button>' : '') + '</div>' +
      '<p class="ok-ipucu">' + (atabilir ? (secili != null ? 'Seçtiğiniz taşı "At" ile atın; eliniz bittiyse "Bitir"e dokunun.' : 'Atacağınız taşa dokunun ya da taşı "At" düğmesine sürükleyin.') : 'Taşı parmağınızla sürükleyip istediğiniz yere bırakın (ya da taşa, sonra gideceği yere dokunun).') + '</p>';
    e.innerHTML = h;
  }
  function cizEl101(e) {
    var o = v.oyun, sirada = !o.bitti && o.sira === v.ben, atabilir = sirada && o.asama === 'at', acti = o.acti[v.ben];
    var on = onizle(), z = o.zorunlu;
    var h = '<div class="ok-istaka ok-101" role="group" aria-label="Istakanız">';
    for (var i = 0; i < YER; i++) {
      var t = istaka.yer[i];
      h += '<button type="button" class="ok-yuva' + (t != null && t === secili ? ' secili' : '') + (on.ySeri[i] && atabilir ? ' per-ok' : '') + (on.yCift[i] && atabilir && !on.ySeri[i] ? ' cift-ok' : '') +
        (t != null && t === z ? ' zorunlu' : '') + '" data-yuva="' + i + '">' + (t != null ? tasHtml(t) : '') + '</button>';
    }
    h += '</div>';
    var b = '';
    if (atabilir) {
      if (!acti) {
        b += '<button type="button" class="btn ok-bitir" data-ok="ac" data-tip="seri"' + (on.seri.length && (!Y101 || on.deger >= 101 || duz(on.seri).length === o.elim.length - 1) ? '' : ' disabled') + '>Elimi aç' + (Y101 ? ' (' + on.deger + ')' : '') + '</button>';
        b += '<button type="button" class="btn ok-bitir" data-ok="ac" data-tip="cift"' + (on.cift.length >= 5 ? '' : ' disabled') + '>Çiftle aç (' + on.cift.length + ')</button>';
      } else if (acti === 'seri') b += '<button type="button" class="btn ok-bitir" data-ok="ac" data-tip="seri"' + (on.seri.length ? '' : ' disabled') + '>Perleri indir</button>';
      else b += '<button type="button" class="btn ok-bitir" data-ok="ac" data-tip="cift"' + (on.cift.length ? '' : ' disabled') + '>Çiftleri indir</button>';
      var cz = secili != null && cezali(secili);
      b += '<button type="button" class="btn' + (cz ? ' ok-cezali' : '') + '" data-ok="at"' + (secili != null ? '' : ' disabled') + '>' + (cezaOnay === secili && cz ? '101 ceza! Yine de at' : o.elim.length === 1 ? 'At ve bitir' : 'At') + '</button>';
      if (z != null && o.elim.indexOf(z) >= 0) b += '<button type="button" class="btn btn-light" data-ok="geri">Yerden aldığımı geri ver</button>';
    }
    b += '<button type="button" class="btn btn-light" data-ok="seri">Seri diz</button><button type="button" class="btn btn-light" data-ok="cift">Çift diz</button>';
    var ipucu;
    if (!atabilir) ipucu = 'Taşı parmağınızla sürükleyip istediğiniz yere bırakın. Yan yana dizdiğiniz taşlar bir per sayılır; perleri boşlukla ayırın.';
    else if (z != null && o.elim.indexOf(z) >= 0) ipucu = 'Yerden aldığınız taşı (sarı çerçeveli) bu el bir perde kullanmalısınız; kullanmayacaksanız geri verin.';
    else if (secili != null && acti && Object.keys(isleyenler(secili)).length) ipucu = 'Seçtiğiniz taşı masadaki sarı çerçeveli pere dokunarak (ya da sürükleyerek) işleyebilir ya da atabilirsiniz.';
    else if (!acti) ipucu = Y101 ? 'Yeşil çerçeveli taşlar per: toplam ' + on.deger + '. Açmak için en az 101 ya da yan yana 5 çift gerekir. "Seri diz" en iyi dizilişi dener.' : 'Perlerinizi yan yana, aralarında boşluk bırakarak dizin; en az 101 ya da 5 çift olunca açın.';
    else ipucu = o.elim.length === 1 ? 'Son taşınızı atınca bitersiniz.' : 'Per indirin, taş işleyin; sonra atacağınız taşı seçip "At"a dokunun.';
    e.innerHTML = h + '<div class="ok-dugmeler">' + b + '</div><p class="ok-ipucu">' + ipucu + '</p>';
    var pe = $('okPerler'); if (pe) pe.innerHTML = perlerCiz();
  }
  function sayacKur() {
    clearInterval(sayT);
    if (!v || !v.oyun) return;
    var bas = Date.now(), kalan = v.kalan, sonraki = v.sonraki, toplam = v.kalan;
    function tik() {
      var gecen = Date.now() - bas;
      if (kalan != null && v.oyun && !v.oyun.bitti) {
        var el = $('okSure' + v.oyun.sira), k = Math.max(0, kalan - gecen);
        if (el) { el.style.width = Math.max(0, Math.min(100, k / Math.max(toplam, 1) * 100)) + '%'; el.classList.toggle('az', k < 10000); }
      }
      if (sonraki != null) { var sn = $('okSonraki'); if (sn) sn.textContent = 'Sonraki el ' + Math.ceil(Math.max(0, sonraki - gecen) / 1000) + ' saniye içinde başlıyor…'; }
    }
    tik(); sayT = setInterval(tik, 500);
  }

  /* ---------- veri ---------- */
  function durum() {
    if (!kutu || !masaNo) return;
    if (yuk) { tekrarIste = true; return; }
    yuk = true;
    istek({ islem: 'durum', masa: masaNo }).then(function (r) { yuk = false; yeniDurum(r); if (tekrarIste) { tekrarIste = false; durum(); } })
      .catch(function (er) { yuk = false; hataDurum(er); });
  }
  function hataDurum(er) {
    if (er && er.status === 404 && !v) { kutu.innerHTML = sekmeler('okey') + '<div class="box box-pad"><p style="margin:0">Okey masaları çok yakında açılıyor.</p></div>'; return; }
    zamanla(5000);
  }
  function yeniDurum(r) {
    if (!kutu || !r || r.no !== masaNo) return;
    var onceki = v; v = r;
    if (v.oyun && v.oyun.elim) istakaYukle();
    if (secili != null && (!v.oyun || !v.oyun.elim || v.oyun.elim.indexOf(secili) < 0)) secili = null;
    // Sıra size geldiyse telefon kısa titresin (destekleyen telefonlarda)
    if (onceki && onceki.oyun && v.oyun && !v.oyun.bitti && v.oyun.sira === v.ben && onceki.oyun.sira !== v.ben) { try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) { /* yok say */ } }
    masaCiz(); cizEl();
    zamanla(v.sonra != null ? v.sonra : acik ? 20000 : 5000);
  }
  function zamanla(ms) { clearTimeout(zam); if (!kutu || !masaNo) return; zam = setTimeout(durum, Math.max(400, Math.min(ms, acik ? 20000 : 5000))); }
  function lobi() {
    istek({ islem: 'lobi' }).then(function (r) { if (kutu && !masaNo) lobiCiz(r.masalar); })
      .catch(function (er) {
        if (!kutu || masaNo) return;
        if (er && er.status === 404) kutu.innerHTML = sekmeler('okey') + '<div class="box box-pad"><p style="margin:0">Okey masaları çok yakında açılıyor.</p></div>';
        else lobiCiz([], 'Masalar yüklenemedi. İnternet bağlantınızı kontrol edin.');
      });
  }
  function hamle(body, sonra) {
    body.masa = masaNo; mesaj = '';
    var h = $('okHata'); if (h) h.hidden = true;
    return istek(body).then(function (r) { if (sonra) sonra(); yeniDurum(r); }).catch(function (er) {
      mesaj = (er && er.hata) || (er && er.status === 'net' ? 'İnternet bağlantınızı kontrol edin.' : 'Bir sorun çıktı, tekrar deneyin.');
      var h2 = $('okHata'); if (h2) { h2.textContent = mesaj; h2.hidden = false; }
      durum();
    });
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
      if (m.event === 'phx_reply' && m.ref === katil) { if (y.status === 'ok') { acik = true; deneme = 0; } else { deneme = 9; w.close(); } }
      else if (m.event === 'broadcast' && y.event === 'masa') { var no = y.payload && +y.payload.masa; if (masaNo && no === masaNo) durum(); else if (!masaNo) lobi(); }
      else if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
    };
    w.onclose = function () { if (ws !== w) return; kes(); if (!document.hidden && kutu && deneme < 4) wsT = setTimeout(bagla, [3000, 10000, 30000, 60000][deneme++]); };
  }
  document.addEventListener('visibilitychange', function () {
    if (!kutu) return;
    if (document.hidden) { kes(); clearTimeout(zam); } else { deneme = 0; bagla(); if (masaNo) durum(); else lobi(); }
  });

  /* ---------- dokunmalar ---------- */
  document.addEventListener('click', function (e) {
    if (!kutu || !kutu.contains(e.target)) return;
    var y = e.target.closest('[data-yuva]');
    if (Date.now() - surBitti < 450) return;   // sürükleme bitti, dokunma sayılmasın
    if (y) { yuvaDokun(+y.getAttribute('data-yuva')); return; }
    var pb = e.target.closest('[data-per]');
    if (pb) { if (secili == null) return; var st = secili; hamle({ islem: 'isle', tas: st, per: +pb.getAttribute('data-per') }, function () { secili = null; }); return; }
    var b = e.target.closest('[data-ok]'); if (!b || b.disabled) return;
    var n = b.getAttribute('data-ok');
    if (n === 'ac') {
      var on = onizle(), gr = b.getAttribute('data-tip') === 'cift' ? on.cift : on.seri;
      if (!gr.length) return; b.disabled = true; hamle({ islem: 'ac', gruplar: gr }); return;
    }
    if (n === 'geri') { b.disabled = true; hamle({ islem: 'geri' }); return; }
    if (n === 'at' && yuzMu() && secili != null && cezali(secili) && cezaOnay !== secili) { cezaOnay = secili; cizEl(); return; }
    if (n === 'seri') { seriDiz(); return; }
    if (n === 'cift') { ciftDiz(); return; }
    if (n === 'otur') { hamle({ islem: 'otur', koltuk: +b.getAttribute('data-k') }); return; }
    if (n === 'kalk') { if (!b.classList.contains('emin')) { b.classList.add('emin'); b.textContent = 'Emin misiniz? Kalk'; return; } hamle({ islem: 'kalk' }); return; }
    if (n === 'cek') { b.disabled = true; hamle({ islem: 'cek', kaynak: b.getAttribute('data-kaynak') }); return; }
    if (n === 'at' || n === 'bitir') { if (secili == null) return; var t = secili; b.disabled = true; cezaOnay = null; hamle({ islem: n, tas: t }, function () { secili = null; }); return; }
    if (n === 'basla' || n === 'goster' || n === 'dondum') { b.disabled = true; hamle({ islem: n }); }
  });
  /* ---------- sürükleyerek dizme ---------- */
  var sur = null, surBitti = 0;
  function noktadaki(x, y) { var el = document.elementFromPoint(x, y); return el && kutu && kutu.contains(el) ? el : null; }
  function hedefTemizle() { var h = kutu && kutu.querySelectorAll('.hedef,.hedef-at'); if (h) for (var i = 0; i < h.length; i++) h[i].classList.remove('hedef', 'hedef-at'); }
  function birak(el) {   // sürüklenen taşın bırakıldığı yer
    if (!el) return null;
    var y = el.closest('[data-yuva]'); if (y) return { yuva: +y.getAttribute('data-yuva'), el: y };
    var o = v && v.oyun, sirada = o && !o.bitti && o.sira === v.ben && o.asama === 'at';
    if (!sirada) return null;
    var a = el.closest('[data-ok="at"]'); if (a) return { at: true, el: a };
    var p = el.closest('[data-pid]');
    if (p && yuzMu() && o.acti[v.ben] && isleyenler(sur.t)[+p.getAttribute('data-pid')]) return { per: +p.getAttribute('data-pid'), el: p };
    return null;
  }
  // Taşı i yuvasına koy: boşsa oraya, doluysa oradakileri boş yere doğru kaydırarak araya sok
  function arayaKoy(t, i) {
    var yer = istaka.yer, j = yer.indexOf(t);
    if (j === i) return;
    yer[j] = null;
    if (yer[i] != null) {
      var k = i; while (k < YER && yer[k] != null) k++;
      if (k < YER) { for (; k > i; k--) yer[k] = yer[k - 1]; }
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
      if (Math.abs(e.clientX - sur.x0) + Math.abs(e.clientY - sur.y0) < 10) return;
      sur.el = document.createElement('div'); sur.el.className = 'ok-surukle';
      sur.el.style.width = sur.rect.width + 'px'; sur.el.style.height = sur.rect.height + 'px';
      sur.el.innerHTML = tasHtml(sur.t); sur.el.style.fontSize = sur.boy; document.body.appendChild(sur.el);
      sur.kaynak.classList.add('kaynak');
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
    if (iptal) return;
    sur = s_; var b = birak(noktadaki(e.clientX, e.clientY)); sur = null;
    if (!b) return;
    if (b.yuva != null) { arayaKoy(s_.t, b.yuva); secili = null; istakaKaydet(); cizEl(); return; }
    if (b.per != null) { hamle({ islem: 'isle', tas: s_.t, per: b.per }, function () { secili = null; }); return; }
    if (b.at) {
      if (yuzMu() && cezali(s_.t)) { secili = s_.t; cezaOnay = s_.t; cizEl(); return; }   // cezalıysa önce uyar
      secili = null; cezaOnay = null; hamle({ islem: 'at', tas: s_.t });
    }
  }
  document.addEventListener('pointerup', function (e) { surBit(e, false); });
  document.addEventListener('pointercancel', function (e) { surBit(e, true); });

  function yuvaDokun(i) {
    var t = istaka.yer[i];
    if (secili == null) { if (t != null) { secili = t; cizEl(); } return; }
    if (t === secili) { secili = null; cizEl(); return; }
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
      if (masaNo) durum(); else lobi();
    }).catch(function () { btn.disabled = false; });
  });

  window.CD_OKEY = {
    ac: function (el, no) {
      kutu = el; masaNo = no || 0; v = null; secili = null; mesaj = ''; ben = kimlik();
      document.documentElement.classList.toggle('ok-modu', !!masaNo);   // masada sayfa başlığı küçülür (site.css)
      clearTimeout(zam);
      if (masaNo) { kutu.innerHTML = sekmeler('okey') + '<p class="muted">Masa açılıyor…</p>'; durum(); }
      else { kutu.innerHTML = sekmeler('okey') + '<p class="muted">Masalar yükleniyor…</p>'; lobi(); }
      deneme = 0; bagla();
    },
    kapat: function () { document.documentElement.classList.remove('ok-modu'); kutu = null; masaNo = 0; clearTimeout(zam); clearInterval(sayT); kes(); },
    sekmeler: sekmeler
  };
})();
