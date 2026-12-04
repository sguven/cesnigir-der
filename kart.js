/* Oyun Odası · kart masaları: Pişti, Briç, Batak, King (#/oyun/<masa>). okey.js masanın türü kart oyunuysa bu dosyayı yükler.
   Hakem sunucudadır (supabase/functions/okey: pisti.mjs, bric.mjs); bu dosya yalnız ekranı çizer.
   Okey ekranındaki gibi: büyük "SIRA SİZDE" çubuğu, kartlara tek dokunuş, oynanamayan kart soluk, alacak kart yeşil.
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

  function rakip(i, ek) {
    var s = v.koltuk[i] || {}, o = v.oyun, sirada = !o.bitti && o.sira === i;
    var alt = (i % 2 === bak() % 2 && i !== v.ben ? 'ortağınız · ' : '') + (o.sayilar ? o.sayilar[i] : 0) + ' kart';
    return '<div class="ok2-rakip' + (sirada ? ' sirada' : '') + '"><span class="ok2-avatar">' + esc((s.ad || '?').charAt(0).toUpperCase()) + '</span>' +
      '<div class="ok2-rakip-in"><b>' + esc(s.ad || 'Boş') + '</b><small>' + (sirada ? 'oynuyor…' : alt) + '</small></div>' + (ek || '') +
      (sirada && !s.bot && !s.uzakta ? '<i class="ok2-sure"><i id="okSure' + i + '"></i></i>' : '') + '</div>';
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
    return esc(adi(p)) + ' oynuyor…' + (v.ben >= 0 ? ' <small>Sıra sonra sizde</small>' : '');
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
    var o = v.oyun, b = bak(), h = '';
    h += '<div class="ok2-rakipler">' + rakip((b + 3) % 4) + rakip((b + 2) % 4) + rakip((b + 1) % 4) + (v.ben >= 0 ? '' : rakip(b)) + '</div>';
    h += '<div class="kt-skor"><span class="biz">Biz <b>' + o.puan[b % 2] + '</b></span><span>' + o.hedef + '\'e kadar · ' + o.el + '. el</span><span class="onlar">Onlar <b>' + o.puan[1 - b % 2] + '</b></span></div>';
    var son = o.son, sonMetin = '';
    if (son && son.aldi) sonMetin = (son.pisti ? '<b class="kt-pisti">' + esc(adi(son.p)) + ' PİŞTİ yaptı! +' + son.pisti + '</b>' : esc(adi(son.p)) + ' yerdekileri aldı (' + son.kartlar.length + ' kart)');
    else if (son) sonMetin = esc(adi(son.p)) + ' kart attı';
    h += '<div class="kt-masa pisti">' +
      '<div class="kt-deste"><span class="kt arka">' + o.deste + '</span><small>Deste</small></div>' +
      '<div class="kt-yer">' + (o.yerSayi ? '<div class="kt-yigin' + (o.yerSayi > 1 ? ' cok' : '') + '">' + kart(o.yer[0], son && !son.aldi ? ' gel' : '') + '</div><small>Yerde ' + o.yerSayi + ' kart</small>'
        : (son && son.aldi ? '<div class="kt-yigin">' + kart(son.kart, ' gel') + '</div><small>Yer boş</small>' : '<div class="kt-yigin">' + kart(null) + '</div><small>Yer boş</small>')) + '</div>' +
      '<div class="kt-aldik"><b>' + o.alinanSayi[b % 2] + '</b><small>Bizim aldığımız</small></div>' +
      '</div>';
    if (sonMetin) h += '<p class="kt-son">' + sonMetin + '</p>';
    var metin;
    if (v.ben < 0) metin = o.bitti ? 'El bitti' : esc(adi(o.sira)) + ' oynuyor…';
    else if (!siradaMi()) metin = bekliyorMetni();
    else {
      var alir = (o.elim || []).some(function (k) { return sonucPisti(o.yer, k); });
      metin = '<b>SIRA SİZDE</b> ' + (alir ? 'Yeşil kart yerdekileri alır, ona dokunun' : 'Bir karta dokunun, yere atılır');
    }
    h += durumCiz(metin);
    if (v.ben >= 0 && o.elim) {
      var sir = siradaMi();
      h += '<div class="kt-el pisti">' + o.elim.map(function (k) {
        var s = sir ? sonucPisti(o.yer, k) : null;
        return kartBtn(k, s ? ' alir' : '', sir, s);
      }).join('') + '</div>';
    }
    if (o.bitti) h += sonucPistiCiz();
    return h;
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
    return '<div class="kt-yalanci' + (benOynarim ? ' sirada' : '') + '"><b>' + (k.yalanci === (b + 2) % 4 ? 'Ortağınızın açık eli' : esc(adi(k.yalanci)) + ' (açık el)') + '</b><div class="kt-yalanci-in">' +
      gr.map(function (x) { return x.k.map(function (c) { var ok = yasal.indexOf(c) >= 0; return kartBtn(c, ok ? ' oynar' : benOynarim ? ' soluk' : '', ok); }).join(''); }).join('') + '</div></div>';
  }
  function levyeCiz(o, b) {
    var yer = {}, kartlar = o.levye, gecmis = false;
    if (!kartlar.length && o.sonLevye) { kartlar = o.sonLevye.kartlar; gecmis = true; }
    kartlar.forEach(function (x) { yer[x.p] = x.k; });
    var poz = function (p, sinif) { return '<div class="kt-lv ' + sinif + '">' + (yer[p] != null ? kart(yer[p], gecmis ? (o.sonLevye.alan === p ? ' alan' : '') : ' gel') : '') + '</div>'; };
    return '<div class="kt-levye' + (gecmis ? ' gecmis' : '') + '">' + poz((b + 2) % 4, 'ust') + poz((b + 3) % 4, 'sol') + poz((b + 1) % 4, 'sag') + poz(b, 'alt') +
      (gecmis ? '<small class="kt-lv-not">' + esc(adi(o.sonLevye.alan)) + ' aldı</small>' : '') + '</div>';
  }
  function ihaleCiz(o, b) {
    if (!o.ihale.length) return '<p class="kt-ihale bos">İhaleye ' + esc(adi(o.dagitan)) + ' başlıyor</p>';
    var son = o.ihale.slice(-8);
    return '<div class="kt-ihale">' + son.map(function (c) { return '<span class="' + (c.p % 2 === b % 2 ? 'biz' : 'onlar') + (c.t === 'pas' ? ' pas' : '') + '"><small>' + esc(adi(c.p)) + '</small>' + cagriAd(c) + '</span>'; }).join('') + '</div>';
  }
  function bricCiz() {
    var o = v.oyun, b = bak(), h = '', k = o.kontrat;
    var zonEk = function (i) { return o.zon && o.zon[i % 2] ? '<span class="kt-zon">zon</span>' : ''; };
    h += '<div class="ok2-rakipler">' + rakip((b + 3) % 4, zonEk((b + 3) % 4)) + rakip((b + 2) % 4, zonEk((b + 2) % 4)) + rakip((b + 1) % 4, zonEk((b + 1) % 4)) + (v.ben >= 0 ? '' : rakip(b)) + '</div>';
    if (o.asama !== 'oyun') h += '<div class="kt-skor"><span class="biz">Biz <b>' + o.puan[b % 2] + '</b></span><span>' + o.el + '/' + o.toplamEl + '. el' + (o.zon && o.zon[b % 2] ? ' · siz zondasınız' : '') + '</span><span class="onlar">Onlar <b>' + o.puan[1 - b % 2] + '</b></span></div>';
    if (o.asama === 'ihale') h += ihaleCiz(o, b);
    else if (k) {
      var bizimK = k.deklaran % 2 === b % 2, ger = k.seviye + 6;
      h += '<div class="kt-kontrat"><span>Kontrat <b>' + teklif(k.b) + (k.kontr === 2 ? ' XX' : k.kontr ? ' X' : '') + '</b> · ' + (k.deklaran === v.ben ? 'siz oynuyorsunuz' : esc(adi(k.deklaran)) + (bizimK ? ' (ortağınız)' : '')) + '</span>' +
        '<span>Levye: biz <b>' + o.alinan[b % 2] + '</b> · onlar <b>' + o.alinan[1 - b % 2] + '</b> <small>(' + (bizimK ? 'bize ' + ger : 'onlara ' + ger + ', bize ' + (14 - ger)) + ' gerek)</small></span></div>';
    }
    if (o.asama === 'oyun') {
      var ustteYalanci = k && k.yalanci !== b;
      h += '<div class="kt-masa bric">' + levyeCiz(o, b) + '</div>';
      if (ustteYalanci) h += yalanciCiz(o, b);
    }
    // durum
    var metin;
    if (v.ben < 0) metin = o.bitti ? 'El bitti' : esc(adi(oynayan())) + ' oynuyor…';
    else if (!siradaMi()) metin = k && k.yalanci === v.ben && o.asama === 'oyun' ? 'Siz açık elsiniz; kartlarınızı ' + esc(adi(k.deklaran)) + ' oynuyor' : bekliyorMetni();
    else if (o.asama === 'ihale') metin = '<b>SIRA SİZDE</b> Teklif verin' + (o.oneri ? ' (önerilen: ' + (o.oneri.t === 'teklif' ? teklif(o.oneri.b) : o.oneri.t === 'pas' ? 'Pas' : 'Kontr') + ')' : '');
    else if (o.sira !== v.ben) metin = '<b>SIRA SİZDE</b> Ortağınızın açık elinden bir kart seçin';
    else metin = '<b>SIRA SİZDE</b> ' + (o.levye.length ? 'Parlayan kartlardan birine dokunun' : 'İlk kartı siz atıyorsunuz, birine dokunun');
    h += durumCiz(metin);
    if (v.ben >= 0 && o.elim) {
      var benim = siradaMi() && o.asama === 'oyun' && o.sira === v.ben, yasal = benim ? (o.oynanabilir || []) : [];
      var kr = k ? kozRenkNo(k.koz) : -1;
      h += '<div class="kt-el bric">' + kozSirasi(o.elim, kr).map(function (x) {
        return x.k.map(function (c) { var ok = yasal.indexOf(c) >= 0; return kartBtn(c, (ok ? ' oynar' : benim ? ' soluk' : '') + (renk(c) === kr ? ' koz' : ''), ok); }).join('');
      }).join('') + '</div>';
      if (siradaMi() && o.asama === 'ihale') h += ihaleDugmeleri(o);
    }
    if (o.bitti) h += sonucBricCiz();
    return h;
  }
  function ihaleDugmeleri(o) {
    var y = o.yasal || { pas: true, enAz: 0 }, on = o.oneri, h = '<div class="ok2-aksiyon kt-ihale-dug">';
    if (on && on.t === 'teklif') h += '<button type="button" class="btn ok2-ana yesil" data-cagri="teklif" data-b="' + on.b + '">' + teklif(on.b) + ' de</button><button type="button" class="btn btn-light ok2-ikinci" data-cagri="pas">Pas</button>';
    else if (on && on.t === 'kontr') h += '<button type="button" class="btn ok2-ana yesil" data-cagri="kontr">Kontr</button><button type="button" class="btn btn-light ok2-ikinci" data-cagri="pas">Pas</button>';
    else h += '<button type="button" class="btn ok2-ana yesil" data-cagri="pas">Pas</button>' + (y.kontr ? '<button type="button" class="btn btn-light ok2-ikinci" data-cagri="kontr">Kontr</button>' : '');
    h += '<button type="button" class="btn btn-light ok2-diz" data-cagri="diger">' + (digerAcik ? 'Kapat' : 'Başka') + '</button></div>';
    if (digerAcik) {
      h += '<div class="kt-teklifler">';
      for (var b = 0; b < 35; b++) h += '<button type="button" data-cagri="teklif" data-b="' + b + '"' + (b < y.enAz ? ' disabled' : '') + '>' + teklif(b) + '</button>';
      h += (y.kontr ? '<button type="button" class="genis" data-cagri="kontr">Kontr</button>' : '') + (y.rekontr ? '<button type="button" class="genis" data-cagri="rekontr">Rekontr</button>' : '') + '</div>';
    }
    return h;
  }
  function sonucBricCiz() {
    var o = v.oyun, s = o.bitti, b = bak() % 2, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    if (s.pas) h += '<h2>Herkes pas dedi</h2><p>Bu el oynanmadı.</p>';
    else {
      var bizimK = s.deklaran % 2 === b;
      h += '<h2>' + (s.tuttu === bizimK ? 'Bu el sizin!' : 'Bu el onların') + '</h2><p style="font-size:19px">' + esc(adi(s.deklaran)) + ' ' + s.kontrat.replace(/(SA|[♣♦♥♠])/, '$1') + ' oynadı, ' + s.levye + ' levye aldı (' + s.gereken + ' gerekiyordu): <b>' + (s.tuttu ? 'tuttu' : 'battı') + '</b>.</p>';
    }
    h += '<table class="ok-puan kt-tablo"><thead><tr><th>El</th><th>Biz</th><th>Onlar</th></tr></thead><tbody>' +
      (o.gecmis || []).map(function (g) { return '<tr><td>' + g.el + '. ' + (g.kontrat ? esc(g.kontrat) : 'pas') + '</td><td>' + (g.puan[b] || '') + '</td><td>' + (g.puan[1 - b] || '') + '</td></tr>'; }).join('') +
      '<tr><td><b>Toplam</b></td><td>' + o.puan[b] + '</td><td>' + o.puan[1 - b] + '</td></tr></tbody></table>';
    if (o.oyunBitti) h += '<p class="ok-kazanan">' + (o.oyunBitti.kazanan < 0 ? 'Berabere!' : biz(o.oyunBitti.kazanan) ? 'Oyunu kazandınız!' : 'Oyunu onlar kazandı') + '</p>';
    h += '<p class="ok-not" id="okSonraki"></p></div></div>';
    return h;
  }


  /* ---------- BATAK ---------- */
  function batakRakip(i) {
    var o = v.oyun, ek = '<span class="kt-bilgi"><b>' + o.puan[i] + '</b><small>puan</small></span>';
    var h = rakip(i, ek), alt = (o.alinan ? o.alinan[i] : 0) + ' el aldı' + (o.alan === i && o.asama !== 'ihale' ? ' · ihale ' + o.ihaleSayi : '');
    if (o.asama === 'ihale') { var son = null; (o.ihale || []).forEach(function (c) { if (c.p === i) son = c; }); alt = son ? (son.n ? son.n + ' dedi' : 'pas') : '…'; }
    return h.replace(/<small>(?!oynuyor)[^<]*<\/small>/, '<small>' + alt + '</small>');
  }
  function batakCiz() {
    var o = v.oyun, b = bak(), h = '';
    h += '<div class="ok2-rakipler">' + batakRakip((b + 3) % 4) + batakRakip((b + 2) % 4) + batakRakip((b + 1) % 4) + (v.ben >= 0 ? '' : batakRakip(b)) + '</div>';
    var benim = v.ben >= 0 ? '<b>' + o.puan[v.ben] + '</b> puanınız · ' + (o.alinan ? o.alinan[v.ben] : 0) + ' el aldınız' : '';
    if (o.asama === 'ihale') h += '<div class="kt-skor"><span>' + benim + '</span><span>' + o.el + '/' + o.toplamEl + '. el · ihale</span></div>';
    else h += '<div class="kt-kontrat"><span>İhale <b>' + o.ihaleSayi + '</b> · ' + (o.alan === v.ben ? 'sizde' : esc(adi(o.alan))) + (o.koz != null ? ' · koz <b class="kz-' + RENK[o.koz] + '">' + ISARET[o.koz] + ' ' + RENK_AD[o.koz] + '</b>' : '') + '</span><span>' + benim + '</span></div>';
    if (o.asama === 'oyun') h += '<div class="kt-masa bric">' + levyeCiz(o, b) + '</div>';
    var metin;
    if (v.ben < 0) metin = o.bitti ? 'El bitti' : esc(adi(o.sira)) + ' oynuyor…';
    else if (!siradaMi()) metin = bekliyorMetni();
    else if (o.asama === 'ihale') metin = '<b>SIRA SİZDE</b> Kaç el alırsınız? ' + (o.oneri && o.oneri.t === 'ihale' ? '(önerilen: ' + o.oneri.b + ')' : '(önerilen: pas)');
    else if (o.asama === 'koz') metin = '<b>SIRA SİZDE</b> İhale sizde, kozu seçin';
    else metin = '<b>SIRA SİZDE</b> ' + (o.levye.length ? 'Parlayan kartlardan birine dokunun' : 'İlk kartı siz atıyorsunuz, parlayanlardan birine dokunun');
    h += durumCiz(metin);
    if (v.ben >= 0 && o.elim) {
      var oyn = siradaMi() && o.asama === 'oyun', yasal = oyn ? (o.oynanabilir || []) : [];
      h += '<div class="kt-el bric">' + kozSirasi(o.elim, o.koz == null ? -1 : o.koz).map(function (x) {
        return x.k.map(function (c) { var ok = yasal.indexOf(c) >= 0; return kartBtn(c, (ok ? ' oynar' : oyn ? ' soluk' : '') + (renk(c) === o.koz ? ' koz' : ''), ok); }).join('');
      }).join('') + '</div>';
      if (siradaMi() && o.asama === 'ihale') {
        var on = o.oneri || { t: 'pas' };
        h += '<div class="ok2-aksiyon kt-ihale-dug">' + (on.t === 'ihale' ? '<button type="button" class="btn ok2-ana yesil" data-cagri="ihale" data-b="' + on.b + '">' + on.b + ' de</button><button type="button" class="btn btn-light ok2-ikinci" data-cagri="pas">Pas</button>'
          : '<button type="button" class="btn ok2-ana yesil" data-cagri="pas">Pas</button>') + '<button type="button" class="btn btn-light ok2-diz" data-cagri="diger">' + (digerAcik ? 'Kapat' : 'Başka') + '</button></div>';
        if (digerAcik) { h += '<div class="kt-teklifler">'; for (var n = 4; n <= 13; n++) h += '<button type="button" data-cagri="ihale" data-b="' + n + '"' + (n < o.enAz ? ' disabled' : '') + '>' + n + '</button>'; h += '</div>'; }
      }
      if (siradaMi() && o.asama === 'koz') {
        var onr = o.oneri ? o.oneri.b : 0;
        h += '<div class="kt-koz-sec">' + [0, 1, 2, 3].map(function (r) { return '<button type="button" class="btn' + (r === onr ? ' yesil' : ' btn-light') + '" data-cagri="koz" data-b="' + r + '"><span class="kz-' + RENK[r] + '">' + ISARET[r] + '</span> ' + RENK_AD[r] + (r === onr ? '<small>önerilen</small>' : '') + '</button>'; }).join('') + '</div>';
      }
    }
    if (o.bitti) h += sonucBatakCiz();
    return h;
  }
  function sonucBatakCiz() {
    var o = v.oyun, s = o.bitti, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    h += '<h2>' + (o.oyunBitti ? (o.oyunBitti.kazananlar.indexOf(v.ben) >= 0 ? 'Kazandınız!' : 'Oyun bitti') : 'El bitti') + '</h2>';
    h += '<p style="font-size:19px">' + esc(adi(s.alan)) + ' ' + s.ihale + ' demişti, ' + s.alinan[s.alan] + ' el aldı: <b>' + (s.tuttu ? 'tuttu' : 'battı (−' + s.ihale + ')') + '</b>.</p>';
    h += '<table class="ok-puan kt-tablo"><thead><tr><th></th><th>Bu el</th><th>Toplam</th></tr></thead><tbody>' + v.koltuk.map(function (k, i) {
      return '<tr' + (i === v.ben ? ' class="ben"' : '') + '><td>' + esc((k || {}).ad || '') + '</td><td>' + (s.puan[i] > 0 ? '+' : '') + s.puan[i] + '</td><td>' + o.puan[i] + '</td></tr>'; }).join('') + '</tbody></table>';
    if (o.oyunBitti) h += '<p class="ok-kazanan">Kazanan: ' + o.oyunBitti.kazananlar.map(function (i) { return esc(adi(i)); }).join(', ') + '</p>';
    h += '<p class="ok-not" id="okSonraki"></p></div></div>';
    return h;
  }


  /* ---------- KING ---------- */
  var kingKoz = false;
  function kingRakip(i) {
    var o = v.oyun, ek = '<span class="kt-bilgi"><b>' + o.puan[i] + '</b><small>puan</small></span>';
    var alt = o.asama === 'secim' ? (o.secen === i ? 'seçiyor…' : (o.hak ? o.hak[i].koz + ' koz, ' + o.hak[i].ceza + ' ceza hakkı' : '')) :
      o.oyunKod === 'koz' ? (o.alinan[i] + ' el aldı') : (o.cezaAlinan[i] ? o.cezaAlinan[i] + ' ceza aldı' : 'ceza yok');
    return rakip(i, ek).replace(/<small>(?!oynuyor)[^<]*<\/small>/, '<small>' + alt + '</small>');
  }
  function kingCiz() {
    var o = v.oyun, b = bak(), h = '';
    if (o.asama !== 'secim') kingKoz = false;
    h += '<div class="ok2-rakipler">' + kingRakip((b + 3) % 4) + kingRakip((b + 2) % 4) + kingRakip((b + 1) % 4) + (v.ben >= 0 ? '' : kingRakip(b)) + '</div>';
    var benim = v.ben >= 0 ? '<b>' + o.puan[v.ben] + '</b> puanınız' : '';
    if (o.asama === 'secim') h += '<div class="kt-skor"><span>' + benim + '</span><span>' + o.el + '/' + o.toplamEl + '. el · ' + esc(adi(o.secen)) + ' seçiyor</span></div>';
    else h += '<div class="kt-kontrat"><span><b>' + esc(o.oyunAd) + (o.oyunKod === 'koz' ? ' <span class="kz-' + RENK[o.koz] + '">' + ISARET[o.koz] + ' ' + RENK_AD[o.koz] + '</span>' : '') + '</b> · ' + (o.secen === v.ben ? 'siz seçtiniz' : esc(adi(o.secen)) + ' seçti') + '</span>' +
      '<span>' + (o.tarif ? esc(o.tarif) : 'Her el +50') + '</span></div>';
    if (o.asama === 'oyun') h += '<div class="kt-masa bric">' + levyeCiz(o, b) + '</div>';
    var metin;
    if (v.ben < 0) metin = o.bitti ? 'El bitti' : esc(adi(o.sira)) + ' oynuyor…';
    else if (!siradaMi()) metin = o.asama === 'secim' ? esc(adi(o.secen)) + ' oyun seçiyor…' : bekliyorMetni();
    else if (o.asama === 'secim') metin = '<b>SIRA SİZDE</b> Bu eli siz seçiyorsunuz' + (o.oneri ? ' (önerilen: ' + (o.oneri.oyun === 'koz' ? 'Koz ' + ISARET[o.oneri.r] : esc(((o.secenekler || []).filter(function (x) { return x.kod === o.oneri.oyun; })[0] || {}).ad || '')) + ')' : '');
    else metin = '<b>SIRA SİZDE</b> ' + (o.levye.length ? 'Parlayan kartlardan birine dokunun' : 'İlk kartı siz atıyorsunuz, parlayanlardan birine dokunun');
    h += durumCiz(metin);
    if (v.ben >= 0 && o.elim) {
      var oyn = siradaMi() && o.asama === 'oyun', yasal = oyn ? (o.oynanabilir || []) : [];
      h += '<div class="kt-el bric">' + kozSirasi(o.elim, o.koz == null ? -1 : o.koz).map(function (x) {
        return x.k.map(function (c) { var ok = yasal.indexOf(c) >= 0; return kartBtn(c, (ok ? ' oynar' : oyn ? ' soluk' : '') + (renk(c) === o.koz ? ' koz' : ''), ok); }).join('');
      }).join('') + '</div>';
      if (siradaMi() && o.asama === 'secim') {
        var on = o.oneri || {};
        if (kingKoz) {
          h += '<div class="kt-koz-sec">' + [0, 1, 2, 3].map(function (r) { var oner = on.oyun === 'koz' && on.r === r; return '<button type="button" class="btn' + (oner ? ' yesil' : ' btn-light') + '" data-cagri="sec" data-b="koz:' + r + '"><span class="kz-' + RENK[r] + '">' + ISARET[r] + '</span> ' + RENK_AD[r] + (oner ? '<small>önerilen</small>' : '') + '</button>'; }).join('') +
            '<button type="button" class="btn btn-light genis" data-cagri="kingGeri">‹ Başka oyun</button></div>';
        } else {
          var lst = (o.secenekler || []).slice().sort(function (a, c) { return (c.kod === on.oyun) - (a.kod === on.oyun); });
          h += '<div class="kt-oyunlar">' + lst.map(function (x) {
            var oner = x.kod === on.oyun;
            return '<button type="button" class="kt-oyun-sec' + (oner ? ' yesil' : '') + '" data-cagri="' + (x.kod === 'koz' ? 'kingKoz' : 'sec') + '" data-b="' + x.kod + '"><b>' + esc(x.ad) + (oner ? ' <small>önerilen</small>' : '') + '</b><span>' + esc(x.tarif) + (x.kalan != null ? ' · ' + x.kalan + ' kez kaldı' : '') + '</span></button>';
          }).join('') + '</div>';
        }
      }
    }
    if (o.bitti) h += sonucKingCiz();
    return h;
  }
  function sonucKingCiz() {
    var o = v.oyun, s = o.bitti, h = '<div class="ok-sonuc" role="dialog" aria-live="polite"><div class="ok-sonuc-in">';
    h += '<h2>' + (o.oyunBitti ? (o.oyunBitti.kazananlar.indexOf(v.ben) >= 0 ? 'Kazandınız!' : 'Oyun bitti') : 'El bitti') + '</h2><p style="font-size:18px">' + o.el + '. el: ' + esc(o.oyunAd || '') + '</p>';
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
    kutu.className = 'kt-oyun oyun-' + v.oyun.tur;
    kutu.innerHTML = v.oyun.tur === 'pisti' ? pistiCiz() : v.oyun.tur === 'batak' ? batakCiz() : v.oyun.tur === 'king' ? kingCiz() : bricCiz();
  }
  document.addEventListener('click', function (e) {
    if (!kutu || !v || !kutu.contains(e.target)) return;
    var kb = e.target.closest('[data-kart]');
    if (kb && !kb.disabled) {
      var k = +kb.getAttribute('data-kart'); if (!siradaMi()) return;
      gonderildi = k;
      kb.classList.add('gidiyor');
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
