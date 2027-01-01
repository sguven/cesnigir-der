/* Oyun Odası · kart masaları: Pişti, Briç, Batak, King (#/oyun/<masa>). okey.js masanın türü kart oyunuysa bu dosyayı yükler.
   Hakem sunucudadır (supabase/functions/okey: pisti.mjs, bric.mjs); bu dosya yalnız ekranı çizer.
   Okey masasıyla aynı düzen (site.css: ok3-* ve kt3-*): oyuncular masanın kenarında, oynanan kartlar ortada, köşelerde puan / koz / kontrat,
   altta "SIRA SİZDE" çubuğu; masanın altında eliniz. Kartlara tek dokunuş, oynanamayan kart soluk, alacak kart yeşil.
   Seçimler (koz, King oyunu, başka teklif) masanın üstünde açılır; eliniz görünür kalır. Telefonda masa ekranı doldurur, sayfa kaymaz.
   Briç ihalesinde "Önerilen" düğmesi sunucudaki botun önerisidir; kural bilmeyen de oynayabilsin. */
(function () {
  'use strict';
  var esc = window.CD.esc;
  var RENK = ['maca', 'kupa', 'karo', 'sinek'], ISARET = ['♠', '♥', '♦', '♣'], RENK_AD = ['Maça', 'Kupa', 'Karo', 'Sinek'];
  var DEGER = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  var KOZ = ['♣', '♦', '♥', '♠', 'SA'], KOZ_RENK = ['sinek', 'karo', 'kupa', 'maca', 'sa'];
  var api = null, kutu = null, v = null, gonderildi = null, digerAcik = false, sonCizilen = '';

  function renk(k) { return Math.floor(k / 13); }
  function deger(k) { return k % 13 + 2; }
  function dAd(k) { var d = deger(k); return DEGER[d] || String(d); }
  function kart(k, ek, attr) {
    if (k == null) return '<span class="kt bos' + (ek || '') + '"></span>';
    return '<span class="kt r-' + RENK[renk(k)] + (ek || '') + '" data-k="' + k + '"' + (attr || '') + ' aria-label="' + RENK_AD[renk(k)] + ' ' + dAd(k) + '"><b>' + dAd(k) + '</b><i>' + ISARET[renk(k)] + '</i></span>';
  }
  function kartBtn(k, ek, ac, etiket) {
    return '<button type="button" class="kt-btn' + (ek || '') + '"' + (ac ? ' data-kart="' + k + '"' : ' disabled') + '>' + kart(k) + (etiket ? '<em>' + etiket + '</em>' : '') + '</button>';
  }
  function adi(i) { return api.adi(i); }
  function teklif(b) { return Math.floor(b / 5) + 1 + '<span class="kz-' + KOZ_RENK[b % 5] + '">' + KOZ[b % 5] + '</span>'; }
  function cagriAd(c) { return c.t === 'teklif' ? teklif(c.b) : c.t === 'pas' ? 'Pas' : c.t === 'kontr' ? 'Kontr' : 'Rekontr'; }
  function bak() { return v.ben >= 0 ? v.ben : 0; }
  function biz(t) { return t === bak() % 2; }
  function oynayan() { var o = v.oyun; return o.oynayan != null ? o.oynayan : o.sira; }
  function siradaMi() { var o = v.oyun; return v.ben >= 0 && !o.bitti && oynayan() === v.ben && gonderildi == null; }

  /* ---------- masa (okey masasıyla aynı düzen: oyuncular kenarda, ortada oynanan kartlar, altta sıra bilgisi) ---------- */
  var TAKIM = { pisti: 1, bric: 1 };   // karşıdaki oyuncu ortağınızdır
  // Masadaki oyuncu (yer: ust | sol | sag | alt); satirlar: adın altındaki kısa bilgiler
  function koltuk(i, yer, satirlar, rozet) {
    var s = v.koltuk[i] || {}, o = v.oyun, sirada = !o.bitti && o.sira === i;
    var ortak = TAKIM[o.tur] && v.ben >= 0 && i !== v.ben && i % 2 === v.ben % 2;
    satirlar = (satirlar || []).filter(Boolean);
    if (sirada && o.asama !== 'secim') satirlar = [oynayan() === i ? 'oynuyor…' : 'açık el'].concat(satirlar.slice(1));
    var alt = yer === 'sol' || yer === 'sag' ? satirlar.map(function (x) { return '<small>' + x + '</small>'; }).join('') : '<small>' + (ortak ? 'ortağınız · ' : '') + satirlar.join(' · ') + '</small>';
    return '<div class="ok3-koltuk k-' + yer + (sirada ? ' sirada' : '') + (ortak ? ' ortak' : '') + '"><span class="ok2-avatar">' + esc((s.ad || '?').charAt(0).toUpperCase()) + '</span>' +
      '<div class="ok3-ad"><b>' + esc(s.ad || 'Boş') + '</b>' + alt + '</div>' + (rozet || '') +
      (sirada && !s.bot && !s.uzakta ? '<i class="ok2-sure"><i id="okSure' + i + '"></i></i>' : '') + '</div>';
  }
  // Köşedeki bilgi kutusu: küçük başlık + büyük değer
  function kose(baslik, deger, ek) {
    if (baslik == null) return '<div class="kt3-kose bos"></div>';
    return '<div class="kt3-kose' + (ek || '') + '"><small>' + baslik + '</small><b>' + deger + '</b></div>';
  }
  function durumCiz(metin) {
    var o = v.oyun, sirada = siradaMi();
    return '<div class="ok2-durum' + (sirada ? ' sirada' : '') + '" id="okDurum">' + metin + (sirada ? '<i class="ok2-sure"><i id="okSure' + o.sira + '"></i></i>' : '') + '</div>';
  }
  function bekliyorMetni() {
    var o = v.oyun;
    if (o.bitti) return 'El bitti';
    if (gonderildi != null) return 'Bekleyin…';
    var p = oynayan();
    return esc(adi(p)) + ' oynuyor… <small>Sıra sonra sizde</small>';
  }
  /* Masayı kur. p: { satir(i) → oyuncunun alt bilgileri, rozet(i), ustSol, ustSag, altSol, altSag (kose() çıktıları),
     orta (masanın ortası), secim (masanın üstünü kaplayan seçim penceresi), metin (sıra bilgisi), yan (masanın altı: el, düğmeler) } */
  function masa(p) {
    var o = v.oyun, b = bak(), oynuyor = v.ben >= 0, sol = (b + 3) % 4, karsi = (b + 2) % 4, sag = (b + 1) % 4;
    var k = function (i, yer) { return koltuk(i, yer, p.satir(i), p.rozet ? p.rozet(i) : ''); };
    var h = '<div class="ok3-masa kt3-masa' + (siradaMi() ? ' sirada' : '') + (oynuyor ? '' : ' izleyen') + '">' +
      '<div class="kt3-ust"><div class="ok3-sira s-ust">' + p.ustSol + k(karsi, 'ust') + p.ustSag + '</div>' +
      '<div class="ok3-sira s-orta">' + k(sol, 'sol') + '<div class="kt3-orta">' + p.orta + (oynuyor ? '' : '<p class="kt3-not">' + p.metin + '</p>') + '</div>' + k(sag, 'sag') + '</div>' +
      (p.secim || '') + '</div>' +
      '<div class="ok3-sira s-alt">' + p.altSol + (oynuyor ? durumCiz(p.metin) : k(b, 'alt')) + p.altSag + '</div></div>';
    h += '<div class="kt3-yan">' + (p.yan || '') + '</div>';
    return h;
  }
  // Elinizdeki kartlar (renklere göre dizili); yasal: oynanabilir kartlar (sıra sizdeyse)
  function elCiz(gruplar, oyn, yasal, kozRenk) {
    var n = 0; gruplar.forEach(function (x) { n += x.k.length; });
    return '<div class="kt3-el' + (n <= 7 ? ' tek' : '') + '">' + gruplar.map(function (x) {
      return x.k.map(function (c) { var ok = yasal.indexOf(c) >= 0; return kartBtn(c, (ok ? ' oynar' : oyn ? ' soluk' : '') + (renk(c) === kozRenk ? ' koz' : ''), ok); }).join('');
    }).join('') + '</div>';
  }
  function levyeCiz(o, b) {
    var yer = {}, kartlar = o.levye, gecmis = false;
    if (!kartlar.length && o.sonLevye) { kartlar = o.sonLevye.kartlar; gecmis = true; }
    kartlar.forEach(function (x) { yer[x.p] = x.k; });
    var anahtar = o.el + ':' + kartlar.map(function (x) { return x.k; }).join(','), yeniK = !gecmis && anahtar !== sonCizilen && kartlar.length ? kartlar[kartlar.length - 1].k : null;
    sonCizilen = anahtar;
    var poz = function (p, sinif) { return '<div class="kt-lv ' + sinif + '">' + (yer[p] != null ? kart(yer[p], gecmis ? (o.sonLevye.alan === p ? ' alan' : '') : yer[p] === yeniK ? ' gel' : '') : '') + '</div>'; };
    return '<div class="kt-levye' + (gecmis ? ' gecmis' : '') + '">' + poz((b + 2) % 4, 'ust') + poz((b + 3) % 4, 'sol') + poz((b + 1) % 4, 'sag') + poz(b, 'alt') +
      (gecmis ? '<small class="kt-lv-not">' + esc(adi(o.sonLevye.alan)) + ' aldı</small>' : '') + '</div>';
  }
  // Masanın üstünde açılan seçim penceresi (el görünür kalır)
  function secimKutu(baslik, ic, ek) { return '<div class="kt3-secim' + (ek || '') + '"><h3>' + baslik + '</h3>' + ic + '</div>'; }
  function kozDugmeleri(cagri, onerilen, on) {
    return '<div class="kt3-koz">' + [3, 1, 2, 0].map(function (r) {   // ♣ ♥ ♦ ♠ (siyah-kırmızı sırayla)
      var oner = r === onerilen;
      return '<button type="button" class="' + (oner ? 'yesil' : '') + '" data-cagri="' + cagri + '" data-b="' + (on || '') + r + '"><span class="kz-' + RENK[r] + '">' + ISARET[r] + '</span><b>' + RENK_AD[r] + '</b>' + (oner ? '<small>önerilen</small>' : '') + '</button>';
    }).join('') + '</div>';
  }

  /* ---------- PİŞTİ ---------- */
  function sonucPisti(yer, k) {   // pisti.mjs sonuc() ile aynı
    if (!yer.length) return null;
    var ust = yer[yer.length - 1];
    if (deger(k) === deger(ust)) return v.oyun.yerSayi === 1 ? (deger(k) === 11 ? 'PİŞTİ 20' : 'PİŞTİ!') : 'ALIR';
    if (deger(k) === 11) return 'ALIR';
    return null;
  }
  function pistiCiz() {
    var o = v.oyun, b = bak(), t = b % 2;
    var son = o.son, sonMetin = '';
    if (son && son.aldi) sonMetin = (son.pisti ? '<b class="kt-pisti">' + esc(adi(son.p)) + ' PİŞTİ yaptı! +' + son.pisti + '</b>' : esc(adi(son.p)) + ' yerdekileri aldı');
    var yigin = o.yerSayi ? '<div class="kt-yigin' + (o.yerSayi > 1 ? ' cok' : '') + '">' + kart(o.yer[0], son && !son.aldi ? ' gel' : '') + '</div><small>Yerde ' + o.yerSayi + ' kart</small>'
      : '<div class="kt-yigin">' + (son && son.aldi ? kart(son.kart, ' gel giden') : kart(null)) + '</div><small>Yer boş</small>';
    var orta = '<div class="kt3-pisti"><div class="kt-deste"><span class="kt arka">' + o.deste + '</span><small>Deste</small></div><div class="kt-yer">' + yigin + '</div></div>' +
      (sonMetin ? '<p class="kt3-not">' + sonMetin + '</p>' : '');
    var metin;
    if (v.ben < 0) metin = o.bitti ? 'El bitti' : esc(adi(o.sira)) + ' oynuyor…';
    else if (!siradaMi()) metin = bekliyorMetni();
    else {
      var alir = (o.elim || []).some(function (k) { return sonucPisti(o.yer, k); });
      metin = '<b>SIRA SİZDE</b> ' + (alir ? 'Yeşil kart yerdekileri alır' : 'Bir karta dokunun');
    }
    var yan = '';
    if (v.ben >= 0 && o.elim) {
      var sir = siradaMi();
      yan = '<div class="kt3-el pisti">' + o.elim.map(function (k) { var s = sir ? sonucPisti(o.yer, k) : null; return kartBtn(k, s ? ' alir' : '', sir, s); }).join('') + '</div>';
    }
    return masa({
      satir: function (i) { return [(o.sayilar ? o.sayilar[i] : 0) + ' kart']; },
      ustSol: kose('Hedef', o.hedef), ustSag: kose('El', o.el),
      altSol: kose(v.ben >= 0 ? 'Biz' : esc(adi(b)), o.puan[t] + '<i>' + o.alinanSayi[t] + ' kart</i>', ' biz'),
      altSag: kose(v.ben >= 0 ? 'Onlar' : 'Karşı', o.puan[1 - t] + '<i>' + o.alinanSayi[1 - t] + ' kart</i>', ' onlar'),
      orta: orta, metin: metin, yan: yan
    }) + (o.bitti ? sonucPistiCiz() : '');
  }
  function sonucPistiCiz() {
    var o = v.oyun, s = o.bitti, b = bak() % 2, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    h += '<h2>' + (o.oyunBitti ? (biz(o.oyunBitti.kazanan) ? 'Kazandınız!' : 'Oyunu onlar kazandı') : 'El bitti') + '</h2>';
    var satir = function (ad, x) { return '<tr><td>' + ad + '</td><td>' + x[b] + '</td><td>' + x[1 - b] + '</td></tr>'; };
    h += '<table class="ok-puan kt-tablo"><thead><tr><th></th><th>Biz</th><th>Onlar</th></tr></thead><tbody>' +
      satir('Aldığı kart', s.sayi) + satir('Kart puanı', s.kart) + satir('Çok kart (3)', s.cok) + satir('Pişti', s.pisti) +
      satir('<b>Bu el</b>', s.toplam) + satir('<b>Toplam</b>', o.puan) + '</tbody></table>';
    h += '<p class="ok-not" id="okSonraki"></p></div></div>';
    return h;
  }

  /* ---------- BRİÇ ---------- */
  function kozSirasi(el, kozRenk) {   // eli renklere böl (koz önce)
    var g = [[], [], [], []]; el.forEach(function (k) { g[renk(k)].push(k); });
    var sira = [0, 1, 3, 2]; if (kozRenk >= 0) sira = [kozRenk].concat(sira.filter(function (x) { return x !== kozRenk; }));
    return sira.map(function (r) { return { r: r, k: g[r] }; }).filter(function (x) { return x.k.length; });
  }
  function kozRenkNo(z) { return z === 4 ? -1 : 3 - z; }
  function yalanciCiz(o, b) {
    var k = o.kontrat; if (!k || !o.yalanciEl) return '';
    var benOynarim = siradaMi() && o.sira === k.yalanci, yasal = benOynarim ? (o.oynanabilir || []) : [];
    var gr = kozSirasi(o.yalanciEl, kozRenkNo(k.koz));
    return '<div class="kt-yalanci' + (benOynarim ? ' sirada' : '') + '"><b>' + (k.yalanci === (b + 2) % 4 ? 'Ortağınızın açık eli' : esc(adi(k.yalanci)) + ' (açık el)') + (benOynarim ? ' · buradan seçin' : '') + '</b><div class="kt-yalanci-in">' +
      gr.map(function (x) { return x.k.map(function (c) { var ok = yasal.indexOf(c) >= 0; return kartBtn(c, ok ? ' oynar' : benOynarim ? ' soluk' : '', ok); }).join(''); }).join('') + '</div></div>';
  }
  function ihaleCiz(o, b) {
    if (!o.ihale.length) return '<p class="kt3-not">İhaleye ' + esc(adi(o.dagitan)) + ' başlıyor</p>';
    var son = o.ihale.slice(-4);
    return '<div class="kt-ihale">' + son.map(function (c) { return '<span class="' + (c.p % 2 === b % 2 ? 'biz' : 'onlar') + (c.t === 'pas' ? ' pas' : '') + '"><small>' + esc(adi(c.p)) + '</small>' + cagriAd(c) + '</span>'; }).join('') + '</div>';
  }
  function bricCiz() {
    var o = v.oyun, b = bak(), t = b % 2, k = o.kontrat, yan = '', secim = '';
    var zon = function (i) { return o.zon && o.zon[i % 2] ? '<em class="kt-zon">zon</em>' : ''; };
    var ustSol, ustSag;
    if (o.asama === 'ihale' || !k) { ustSol = kose('El', o.el + '/' + o.toplamEl); ustSag = kose('Dağıtan', esc(adi(o.dagitan)), ' ad'); }
    else {
      var bizimK = k.deklaran % 2 === t, ger = k.seviye + 6;
      ustSol = kose('Kontrat', teklif(k.b) + (k.kontr === 2 ? ' XX' : k.kontr ? ' X' : ''));
      ustSag = kose(bizimK ? 'Bize gerek' : 'Onlara gerek', ger + ' levye');
    }
    var metin;
    if (v.ben < 0) metin = o.bitti ? 'El bitti' : esc(adi(oynayan())) + ' oynuyor…';
    else if (!siradaMi()) metin = k && k.yalanci === v.ben && o.asama === 'oyun' ? 'Siz açık elsiniz <small>Kartlarınızı ' + esc(adi(k.deklaran)) + ' oynuyor</small>' : bekliyorMetni();
    else if (o.asama === 'ihale') metin = '<b>SIRA SİZDE</b> Teklif verin';
    else if (o.sira !== v.ben) metin = '<b>SIRA SİZDE</b> Ortağınızın açık elinden seçin';
    else metin = '<b>SIRA SİZDE</b> ' + (o.levye.length ? 'Parlayan karta dokunun' : 'İlk kartı siz atıyorsunuz');
    if (o.asama === 'oyun') yan += yalanciCiz(o, b);
    if (v.ben >= 0 && o.elim) {
      var benim = siradaMi() && o.asama === 'oyun' && o.sira === v.ben, kr = k ? kozRenkNo(k.koz) : -1;
      yan += elCiz(kozSirasi(o.elim, kr), benim, benim ? (o.oynanabilir || []) : [], kr);
      if (siradaMi() && o.asama === 'ihale') { yan += ihaleDugmeleri(o); if (digerAcik) secim = teklifKutu(o); }
    }
    var lv = function (x) { return '<i>' + o.alinan[x] + ' levye</i>'; }, oyunda = o.asama === 'oyun' && o.alinan;
    return masa({
      satir: function (i) { return [(o.sayilar ? o.sayilar[i] : 0) + ' kart' + (k && k.deklaran === i ? ' <em>kontrat</em>' : k && k.yalanci === i ? ' · açık el' : '')]; },
      rozet: zon,
      ustSol: ustSol, ustSag: ustSag,
      altSol: kose('Biz', o.puan[t] + (oyunda ? lv(t) : ''), ' biz'), altSag: kose('Onlar', o.puan[1 - t] + (oyunda ? lv(1 - t) : ''), ' onlar'),
      orta: o.asama === 'ihale' ? ihaleCiz(o, b) : o.asama === 'oyun' ? levyeCiz(o, b) : '',
      secim: secim, metin: metin, yan: yan
    }) + (o.bitti ? sonucBricCiz() : '');
  }
  function ihaleDugmeleri(o) {
    var y = o.yasal || { pas: true, enAz: 0 }, on = o.oneri, h = '<div class="ok2-aksiyon kt-ihale-dug">';
    if (on && on.t === 'teklif') h += '<button type="button" class="btn ok2-ana yesil" data-cagri="teklif" data-b="' + on.b + '">' + teklif(on.b) + ' de <small>önerilen</small></button><button type="button" class="btn btn-light ok2-ikinci" data-cagri="pas">Pas</button>';
    else if (on && on.t === 'kontr') h += '<button type="button" class="btn ok2-ana yesil" data-cagri="kontr">Kontr <small>önerilen</small></button><button type="button" class="btn btn-light ok2-ikinci" data-cagri="pas">Pas</button>';
    else h += '<button type="button" class="btn ok2-ana yesil" data-cagri="pas">Pas <small>önerilen</small></button>' + (y.kontr ? '<button type="button" class="btn btn-light ok2-ikinci" data-cagri="kontr">Kontr</button>' : '');
    h += '<button type="button" class="btn btn-light ok2-diz" data-cagri="diger">' + (digerAcik ? 'Kapat' : 'Başka') + '</button></div>';
    return h;
  }
  function teklifKutu(o) {
    // her sütun bir seviye (1-7), her satır bir renk (♣ ♦ ♥ ♠ SA): 35 teklif kaydırmadan sığar
    var y = o.yasal || { pas: true, enAz: 0 }, h = '<div class="kt-teklifler bric">';
    for (var b = 0; b < 35; b++) h += '<button type="button" data-cagri="teklif" data-b="' + b + '"' + (b < y.enAz ? ' disabled' : '') + '>' + teklif(b) + '</button>';
    h += '</div>';
    if (y.kontr || y.rekontr) h += '<div class="kt-teklifler ek">' + (y.kontr ? '<button type="button" class="genis" data-cagri="kontr">Kontr</button>' : '') + (y.rekontr ? '<button type="button" class="genis" data-cagri="rekontr">Rekontr</button>' : '') + '</div>';
    return secimKutu('Teklifinizi seçin', h, ' teklif');
  }
  function sonucBricCiz() {
    var o = v.oyun, s = o.bitti, b = bak() % 2, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    if (s.pas) h += '<h2>Herkes pas dedi</h2><p>Bu el oynanmadı.</p>';
    else {
      var bizimK = s.deklaran % 2 === b;
      h += '<h2>' + (s.tuttu === bizimK ? 'Bu el sizin!' : 'Bu el onların') + '</h2><p class="kt-sonuc-yazi">' + esc(adi(s.deklaran)) + ' ' + s.kontrat.replace(/(SA|[♣♦♥♠])/, '$1') + ' oynadı, ' + s.levye + ' levye aldı (' + s.gereken + ' gerekiyordu): <b>' + (s.tuttu ? 'tuttu' : 'battı') + '</b>.</p>';
    }
    h += '<table class="ok-puan kt-tablo"><thead><tr><th>El</th><th>Biz</th><th>Onlar</th></tr></thead><tbody>' +
      (o.gecmis || []).map(function (g) { return '<tr><td>' + g.el + '. ' + (g.kontrat ? esc(g.kontrat) : 'pas') + '</td><td>' + (g.puan[b] || '') + '</td><td>' + (g.puan[1 - b] || '') + '</td></tr>'; }).join('') +
      '<tr><td><b>Toplam</b></td><td>' + o.puan[b] + '</td><td>' + o.puan[1 - b] + '</td></tr></tbody></table>';
    if (o.oyunBitti) h += '<p class="ok-kazanan">' + (o.oyunBitti.kazanan < 0 ? 'Berabere!' : biz(o.oyunBitti.kazanan) ? 'Oyunu kazandınız!' : 'Oyunu onlar kazandı') + '</p>';
    h += '<p class="ok-not" id="okSonraki"></p></div></div>';
    return h;
  }


  /* ---------- BATAK ---------- */
  function batakCiz() {
    var o = v.oyun, b = bak(), yan = '', secim = '', ihalede = o.asama === 'ihale';
    var enYuksek = 0, kim = -1; (o.ihale || []).forEach(function (c) { if (c.n && c.n > enYuksek) { enYuksek = c.n; kim = c.p; } });
    var satir = function (i) {
      if (ihalede) { var son = null; (o.ihale || []).forEach(function (c) { if (c.p === i) son = c; }); return [son ? (son.n ? '<em>' + son.n + ' dedi</em>' : 'pas dedi') : 'bekliyor', o.puan[i] + ' puan']; }
      return [(o.alinan ? o.alinan[i] : 0) + ' el aldı' + (o.alan === i ? ' <em>ihale ' + o.ihaleSayi + '</em>' : ''), o.puan[i] + ' puan'];
    };
    var orta = '';
    if (ihalede) orta = '<p class="kt3-not buyuk">' + (enYuksek ? 'En yüksek <b>' + enYuksek + '</b><small>' + (kim === v.ben ? 'siz dediniz' : esc(adi(kim)) + ' dedi') + '</small>' : 'İhale başlıyor<small>Kaç el alacağınızı söyleyin</small>') + '</p>';
    else if (o.asama === 'koz') orta = '<p class="kt3-not buyuk">İhale <b>' + o.ihaleSayi + '</b><small>' + (o.alan === v.ben ? 'Kozu siz seçiyorsunuz' : esc(adi(o.alan)) + ' koz seçiyor…') + '</small></p>';
    else orta = levyeCiz(o, b);
    var metin;
    if (v.ben < 0) metin = o.bitti ? 'El bitti' : esc(adi(o.sira)) + ' oynuyor…';
    else if (!siradaMi()) metin = bekliyorMetni();
    else if (ihalede) metin = '<b>SIRA SİZDE</b> Kaç el alırsınız?';
    else if (o.asama === 'koz') metin = '<b>SIRA SİZDE</b> Kozu seçin';
    else metin = '<b>SIRA SİZDE</b> ' + (o.levye.length ? 'Parlayan karta dokunun' : 'İlk kartı siz atıyorsunuz');
    if (v.ben >= 0 && o.elim) {
      var oyn = siradaMi() && o.asama === 'oyun';
      yan += elCiz(kozSirasi(o.elim, o.koz == null ? -1 : o.koz), oyn, oyn ? (o.oynanabilir || []) : [], o.koz);
      if (siradaMi() && ihalede) {
        var on = o.oneri || { t: 'pas' };
        yan += '<div class="ok2-aksiyon kt-ihale-dug">' + (on.t === 'ihale' ? '<button type="button" class="btn ok2-ana yesil" data-cagri="ihale" data-b="' + on.b + '">' + on.b + ' de <small>önerilen</small></button><button type="button" class="btn btn-light ok2-ikinci" data-cagri="pas">Pas</button>'
          : '<button type="button" class="btn ok2-ana yesil" data-cagri="pas">Pas <small>önerilen</small></button>') + '<button type="button" class="btn btn-light ok2-diz" data-cagri="diger">' + (digerAcik ? 'Kapat' : 'Başka') + '</button></div>';
        if (digerAcik) { var th = '<div class="kt-teklifler">'; for (var n = 4; n <= 13; n++) th += '<button type="button" data-cagri="ihale" data-b="' + n + '"' + (n < o.enAz ? ' disabled' : '') + '>' + n + '</button>'; secim = secimKutu('Kaç el alırsınız?', th + '</div>', ' teklif'); }
      }
      if (siradaMi() && o.asama === 'koz') secim = secimKutu('Kozu seçin', kozDugmeleri('koz', o.oneri ? o.oneri.b : -1));
    }
    var kozK = o.koz != null && !ihalede && o.asama !== 'koz';
    return masa({
      satir: satir,
      ustSol: ihalede ? kose('El', o.el + '/' + o.toplamEl) : kose('İhale', o.ihaleSayi + '<i>' + (o.alan === v.ben ? 'sizde' : esc(adi(o.alan))) + '</i>', ' ad'),
      ustSag: kozK ? kose('Koz', '<span class="kz-' + RENK[o.koz] + '">' + ISARET[o.koz] + '</span><i>' + RENK_AD[o.koz] + '</i>', ' koz') : kose('Koz', '?'),
      altSol: v.ben >= 0 ? kose('Puanınız', o.puan[v.ben]) : kose(null), altSag: v.ben >= 0 ? kose('Aldığınız', (o.alinan ? o.alinan[v.ben] : 0) + ' el') : kose(null),
      orta: orta, secim: secim, metin: metin, yan: yan
    }) + (o.bitti ? sonucBatakCiz() : '');
  }
  function sonucBatakCiz() {
    var o = v.oyun, s = o.bitti, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    h += '<h2>' + (o.oyunBitti ? (o.oyunBitti.kazananlar.indexOf(v.ben) >= 0 ? 'Kazandınız!' : 'Oyun bitti') : 'El bitti') + '</h2>';
    h += '<p class="kt-sonuc-yazi">' + esc(adi(s.alan)) + ' ' + s.ihale + ' demişti, ' + s.alinan[s.alan] + ' el aldı: <b>' + (s.tuttu ? 'tuttu' : 'battı (−' + s.ihale + ')') + '</b>.</p>';
    h += '<table class="ok-puan kt-tablo"><thead><tr><th></th><th>Bu el</th><th>Toplam</th></tr></thead><tbody>' + v.koltuk.map(function (k, i) {
      return '<tr' + (i === v.ben ? ' class="ben"' : '') + '><td>' + esc((k || {}).ad || '') + '</td><td>' + (s.puan[i] > 0 ? '+' : '') + s.puan[i] + '</td><td>' + o.puan[i] + '</td></tr>'; }).join('') + '</tbody></table>';
    if (o.oyunBitti) h += '<p class="ok-kazanan">Kazanan: ' + o.oyunBitti.kazananlar.map(function (i) { return esc(adi(i)); }).join(', ') + '</p>';
    h += '<p class="ok-not" id="okSonraki"></p></div></div>';
    return h;
  }


  /* ---------- KING ---------- */
  var kingKoz = false;
  // kısa anlatım (masada ve seçim kutularında tek satıra sığsın); uzun hali sunucudan gelir (king.mjs)
  var KING_KISA = { elalmaz: 'Her el −50', kupa: 'Her kupa −30', erkek: 'Her K ve J −60', kiz: 'Her Q −100', rifki: 'K♥ −320', soniki: 'Son iki el −180', koz: 'Her el +50' };
  function kingCiz() {
    var o = v.oyun, b = bak(), yan = '', secim = '', secimde = o.asama === 'secim';
    if (!secimde) kingKoz = false;
    var kozOyun = o.oyunKod === 'koz';
    var satir = function (i) {
      if (secimde) return [o.secen === i ? '<em>seçiyor…</em>' : '', o.puan[i] + ' puan'];
      return [kozOyun ? o.alinan[i] + ' el aldı' : o.cezaAlinan[i] ? o.cezaAlinan[i] + ' ceza aldı' : 'ceza yok', o.puan[i] + ' puan'];
    };
    var orta;
    if (secimde) orta = '<p class="kt3-not buyuk">' + (o.secen === v.ben ? 'Bu eli siz seçiyorsunuz' : esc(adi(o.secen)) + ' oyun seçiyor…') + '</p>';
    else orta = '<p class="kt3-not oyun"><b>' + esc(o.oyunAd) + (kozOyun ? ' <span class="kz-' + RENK[o.koz] + '">' + ISARET[o.koz] + '</span>' : '') + '</b> ' + esc(KING_KISA[o.oyunKod] || o.tarif || '') + '</p>' + levyeCiz(o, b);
    var metin;
    if (v.ben < 0) metin = o.bitti ? 'El bitti' : esc(adi(o.sira)) + (secimde ? ' oyun seçiyor…' : ' oynuyor…');
    else if (!siradaMi()) metin = secimde ? esc(adi(o.secen)) + ' oyun seçiyor…' : bekliyorMetni();
    else if (secimde) metin = '<b>SIRA SİZDE</b> ' + (kingKoz ? 'Kozu seçin' : 'Oyunu seçin');
    else metin = '<b>SIRA SİZDE</b> ' + (o.levye.length ? 'Parlayan karta dokunun' : 'İlk kartı siz atıyorsunuz');
    if (v.ben >= 0 && o.elim) {
      var oyn = siradaMi() && o.asama === 'oyun';
      yan += elCiz(kozSirasi(o.elim, o.koz == null ? -1 : o.koz), oyn, oyn ? (o.oynanabilir || []) : [], o.koz);
      if (siradaMi() && secimde) {
        var on = o.oneri || {};
        if (kingKoz) secim = secimKutu('Kozu seçin', kozDugmeleri('sec', on.oyun === 'koz' ? on.r : -1, 'koz:') + '<button type="button" class="kt3-geri" data-cagri="kingGeri">‹ Başka oyun seç</button>');
        else {
          var lst = (o.secenekler || []).slice().sort(function (a, c) { return (c.kod === on.oyun) - (a.kod === on.oyun); });
          secim = secimKutu('Bu elde ne oynansın?', '<div class="kt-oyunlar">' + lst.map(function (x) {
            var oner = x.kod === on.oyun;
            return '<button type="button" class="kt-oyun-sec' + (oner ? ' yesil' : '') + '" data-cagri="' + (x.kod === 'koz' ? 'kingKoz' : 'sec') + '" data-b="' + x.kod + '"><b>' + esc(x.ad) + (oner ? ' <small>önerilen</small>' : '') + '</b><span>' + esc(KING_KISA[x.kod] || x.tarif) + (x.kalan === 1 ? ' · son kez' : '') + '</span></button>';
          }).join('') + '</div>');
        }
      }
    }
    return masa({
      satir: satir,
      ustSol: kose('El', o.el + '/' + o.toplamEl),
      ustSag: !secimde && kozOyun ? kose('Koz', '<span class="kz-' + RENK[o.koz] + '">' + ISARET[o.koz] + '</span><i>' + RENK_AD[o.koz] + '</i>', ' koz') : kose('Seçen', esc(adi(o.secen)), ' ad'),
      altSol: v.ben >= 0 ? kose('Puanınız', o.puan[v.ben]) : kose(null),
      altSag: v.ben >= 0 ? (secimde ? kose('Hakkınız', o.hak ? o.hak[v.ben].koz + ' koz<i>' + o.hak[v.ben].ceza + ' ceza</i>' : '') : kose('Aldığınız', kozOyun ? o.alinan[v.ben] + ' el' : (o.cezaAlinan[v.ben] || 0) + ' ceza')) : kose(null),
      orta: orta, secim: secim, metin: metin, yan: yan
    }) + (o.bitti ? sonucKingCiz() : '');
  }
  function sonucKingCiz() {
    var o = v.oyun, s = o.bitti, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    h += '<h2>' + (o.oyunBitti ? (o.oyunBitti.kazananlar.indexOf(v.ben) >= 0 ? 'Kazandınız!' : 'Oyun bitti') : 'El bitti') + '</h2><p class="kt-sonuc-yazi">' + o.el + '. el: ' + esc(o.oyunAd || '') + '</p>';
    h += '<table class="ok-puan kt-tablo"><thead><tr><th></th><th>Bu el</th><th>Toplam</th></tr></thead><tbody>' + v.koltuk.map(function (k, i) {
      return '<tr' + (i === v.ben ? ' class="ben"' : '') + '><td>' + esc((k || {}).ad || '') + '</td><td>' + (s.puan[i] > 0 ? '+' : '') + s.puan[i] + '</td><td>' + o.puan[i] + '</td></tr>'; }).join('') + '</tbody></table>';
    if (o.oyunBitti) h += '<p class="ok-kazanan">Kazanan: ' + o.oyunBitti.kazananlar.map(function (i) { return esc(adi(i)); }).join(', ') + '</p>';
    h += '<p class="ok-not" id="okSonraki"></p></div></div>';
    return h;
  }

  /* ---------- çizim ve dokunuşlar ---------- */
  function ciz(el, vv, a, ic) {   // ic: hamle sunucuya giderken kendi çizimimiz
    kutu = el; v = vv; api = a;
    if (!ic) gonderildi = null;
    if (v.oyun && v.oyun.asama !== 'ihale') digerAcik = false;
    if (!kutu || !v.oyun) return;
    kutu.className = 'kt3 oyun-' + v.oyun.tur;
    kutu.innerHTML = v.oyun.tur === 'pisti' ? pistiCiz() : v.oyun.tur === 'batak' ? batakCiz() : v.oyun.tur === 'king' ? kingCiz() : bricCiz();
  }
  document.addEventListener('click', function (e) {
    if (!kutu || !v || !kutu.contains(e.target)) return;
    var kb = e.target.closest('[data-kart]');
    if (kb && !kb.disabled) {
      var k = +kb.getAttribute('data-kart'); if (!siradaMi()) return;
      gonderildi = k;
      kb.classList.add('gidiyor');
      if (window.CD_SES) window.CD_SES.cal('kart');
      // akıcı görünsün: kart elden hemen kalksın
      setTimeout(function () { var o = v.oyun; if (o && o.elim) { var kopya = JSON.parse(JSON.stringify(v)); if (kopya.oyun.elim.indexOf(k) >= 0) kopya.oyun.elim.splice(kopya.oyun.elim.indexOf(k), 1); if (kopya.oyun.yalanciEl && kopya.oyun.yalanciEl.indexOf(k) >= 0) kopya.oyun.yalanciEl.splice(kopya.oyun.yalanciEl.indexOf(k), 1); if (kopya.oyun.tur === 'pisti') { kopya.oyun.yer = [k]; kopya.oyun.yerSayi += 1; kopya.oyun.son = null; } else { kopya.oyun.levye = kopya.oyun.levye.concat([{ p: kopya.oyun.sira, k: k }]); } ciz(kutu, kopya, api, true); } }, 120);
      api.hamle({ islem: 'kart', kart: k }, function () { gonderildi = null; });
      return;
    }
    var c = e.target.closest('[data-cagri]');
    if (c && !c.disabled) {
      var t = c.getAttribute('data-cagri');
      if (t === 'diger') { digerAcik = !digerAcik; ciz(kutu, v, api); return; }
      if (t === 'kingKoz' || t === 'kingGeri') { kingKoz = t === 'kingKoz'; ciz(kutu, v, api); return; }
      if (!siradaMi()) return;
      digerAcik = false; gonderildi = -1;
      var body = { islem: 'kart', t: t }, bv = c.getAttribute('data-b'); if (bv != null) body.b = /^\d+$/.test(bv) ? +bv : bv;
      kutu.querySelectorAll('[data-cagri]').forEach(function (x) { x.disabled = true; });
      api.hamle(body, function () { gonderildi = null; });
    }
  });
  window.CD_KART = { ciz: ciz, hataSonrasi: function () { gonderildi = null; } };
})();
