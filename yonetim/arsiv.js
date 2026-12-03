/* Çeşnigir-Der · yönetim paneli: Dernek Arşivi (#/arsiv)
   Karar defteri sayfaları, fişler, faturalar, resmî yazılar ve genel kurul belgeleri. Yalnız panelde, yalnız yöneticiye açıktır:
   - kayıtlar veritabanında "ozel" şemasında durur; her işlemde giriş anahtarı forum_yetki ile denetlenir (araclar/supabase-arsiv.sql)
   - dosyalar gizli "arsiv" kovasında durur; açma/yükleme bağlantılarını "arsiv" Edge Function'ı yalnız yöneticiye verir
     (supabase/functions/arsiv), açma bağlantıları 1 saat sonra geçersiz olur.
   Sitenin herkese açık hiçbir sayfası bu verileri yüklemez (app.js'de #/arsiv yalnız düzenleme modunda açılır).
   Sayfalar: #/arsiv (Özet), #/arsiv/belgeler[/bölüm], #/arsiv/defterler, #/arsiv/yapilacaklar, #/arsiv/yeni[/bölüm],
   #/arsiv/belge/<no>, #/arsiv/duzenle/<no>, #/arsiv/bolumler.
   Yasal süreler: Dernekler Yönetmeliği (mevzuat.gov.tr, son değişiklik RG 21/10/2021). */
(function () {
  'use strict';
  var C = window.CD, esc = C.esc;
  var P = window.CD_PANEL;   // duzen.js'in verdiği yardımcılar (busy, dialog, toast, icon, mRpc, getKey, errText)
  if (!P) return;
  var V = null, VT = 0, VP = null;   // arşiv verisi, yüklenme zamanı
  var URL_ON = {};            // dosya kimliği -> { url, kucuk, indir, t }
  var sec = [];               // yeni belge formunda seçilen dosyalar: { file, tur, onizleme }
  var bekleyen = null;        // Özet'teki "Fotoğrafını çek / Dosya seç"ten gelen dosyalar (forma taşınır)
  var filt = { q: '', bolum: '', yil: '', ay: '', sira: 'yeni' };
  var FOTO_EN = 2400, FOTO_Q = 0.85, KUCUK_EN = 480, MB = 25, EN_COK = 40;
  var TIP = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  var ACCEPT = 'image/*,.pdf,.doc,.docx,.xls,.xlsx,' + Object.keys(TIP).map(function (k) { return TIP[k]; }).join(',');
  var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

  function $(id) { return document.getElementById(id); }
  function kutu() { return $('arsivKutu'); }
  function ic(n) { return P.icon(n); }
  function yol() { return location.hash.replace(/^#\/?/, '').split('/').slice(1); }   // ['belge','12'] gibi
  function git(h) { location.hash = '#/arsiv' + (h ? '/' + h : ''); }
  function bugun() { return C.todayIso(); }
  function tarihYaz(iso) { return C.longDate(iso) || ''; }
  function para(n) {
    if (n == null || n === '') return '';
    var x = Number(n), k = Math.round(x * 100) % 100 !== 0;
    return x.toLocaleString('tr-TR', { minimumFractionDigits: k ? 2 : 0, maximumFractionDigits: 2 }) + ' ₺';
  }
  // "1.850,50" / "1850.5" / "1.850" -> 1850.5 ; boşsa null ; geçersizse NaN
  function paraOku(s) {
    s = String(s || '').replace(/\s|₺|tl/gi, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = Number(s);
    return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
  }
  function yilEkle(iso, n) { var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return p ? (+p[1] + n) + '-' + p[2] + '-' + (p[2] === '02' && p[3] === '29' ? '28' : p[3]) : ''; }
  function kalan(iso) { return C.daysBetween(bugun(), iso); }
  function hata(er) {
    var m = er && (er.message || '');
    if (/bölümde belge var/.test(m)) return 'Bu bölümde belge var. Önce belgeleri başka bölüme taşıyın ya da silin.';
    if (/en fazla \d+ sayfa/.test(m)) return 'Bir belgeye en fazla ' + EN_COK + ' sayfa/dosya eklenebilir.';
    if (er && er.status === 404) return 'Arşiv henüz kurulmadı (veritabanı ya da dosya fonksiyonu eksik). Site yöneticisine haber verin.';
    if (er && er.hata === 'yetki') return 'Bu giriş kodunun arşive erişim izni yok.';
    return P.errText(er);
  }
  function bolum(id) { return V ? V.bolumler.filter(function (b) { return b.id === +id; })[0] : null; }
  function belge(id) { return V ? V.belgeler.filter(function (b) { return b.id === +id; })[0] : null; }

  /* ---------------- veri ---------------- */
  function yukle(zorla) {
    if (!zorla && V && Date.now() - VT < 60000) return Promise.resolve(V);
    if (VP) return VP;
    VP = P.mRpc('arsiv_veri', {}).then(function (v) {
      V = { bolumler: C.arr(v && v.bolumler), belgeler: C.arr(v && v.belgeler), defterler: C.arr(v && v.defterler),
            hatirlatmalar: C.arr(v && v.hatirlatmalar), ayar: (v && v.ayar) || {} };
      VT = Date.now(); VP = null; return V;
    }, function (e) { VP = null; throw e; });
    return VP;
  }
  function yenile() { return yukle(true).then(ciz, function (er) { P.dialog('Arşiv yenilenemedi', hata(er), 'Tamam', { single: true }); }); }
  function rpc(fn, body, mesaj) {
    P.busy(mesaj || 'Kaydediliyor…');
    return P.mRpc(fn, body).then(function (r) { P.busy(false); return r; }, function (er) {
      P.busy(false); P.dialog('Yapılamadı', hata(er), 'Tamam', { single: true }); throw er;
    });
  }
  function ayarKaydet(ad, deger) { return rpc('arsiv_ayar_kaydet', { ad: ad, deger: deger || '' }).then(yenile); }

  // Gizli dosyaların açma bağlantıları (1 saat geçerli; 50 dakikadan eskiyse yenisi alınır)
  function baglantilar(ids, yalnizKucuk) {
    var t = Date.now();
    var eksik = ids.filter(function (i) { var x = URL_ON[i]; return !x || t - x.t > 3000000 || (!yalnizKucuk && !x.url); });
    if (!eksik.length) return Promise.resolve(URL_ON);
    return C.arsiv({ islem: 'ac', anahtar: P.getKey(), dosyalar: eksik, kucuk: !!yalnizKucuk }).then(function (r) {
      var d = (r && r.dosyalar) || {};
      Object.keys(d).forEach(function (k) { var o = URL_ON[k] || {}; d[k].t = t; URL_ON[k] = Object.assign(o, d[k]); });
      return URL_ON;
    });
  }
  function onizlemeleriDoldur() {
    var k = kutu(); if (!k) return;
    var im = k.querySelectorAll('img[data-ark]');
    var ids = Array.prototype.map.call(im, function (x) { return +x.getAttribute('data-ark'); });
    if (!ids.length) return;
    baglantilar(ids, true).then(function (u) {
      im.forEach(function (x) { var o = u[x.getAttribute('data-ark')]; if (o && (o.kucuk || o.url)) { x.src = o.kucuk || o.url; x.parentNode.classList.add('dolu'); } });
    }).catch(function () { /* önizleme görünmez, o kadar */ });
  }

  /* ---------------- ortak parçalar ---------------- */
  var SEKME = [['', 'Özet'], ['belgeler', 'Belgeler'], ['defterler', 'Defterler'], ['yapilacaklar', 'Yapılacaklar']];
  function sekmeler(on) {
    return '<nav class="ar-tabs" aria-label="Arşiv bölümleri">' + SEKME.map(function (s) {
      return '<a href="#/arsiv' + (s[0] ? '/' + s[0] : '') + '"' + (on === s[0] ? ' class="on" aria-current="page"' : '') + '>' + s[1] + '</a>';
    }).join('') + '</nav>';
  }
  function gizliNot() {
    return '<div class="ar-gizli">' + ic('key') + '<div><b>Bu bölüm herkese kapalıdır.</b> Yalnız yönetici girişiyle açılır. Dosyalar gizli depoda durur; ' +
      'sitede, Instagram\'da ve Google\'da görünmez. Açma bağlantıları 1 saat sonra geçersiz olur.</div></div>';
  }
  function eklemeDugmeleri() {
    return '<div class="ar-big">' +
      '<label class="ar-bigb">' + ic('camera') + '<span>Fotoğrafını çek</span><input type="file" accept="image/*" capture="environment" data-ar-hizli hidden></label>' +
      '<label class="ar-bigb lt">' + ic('news') + '<span>Dosya seç<small>Galeri, PDF, Word, Excel</small></span><input type="file" multiple accept="' + ACCEPT + '" data-ar-hizli hidden></label></div>';
  }
  function kapak(b) {
    var f = (b.dosyalar || [])[0];
    if (!f) return '<div class="ar-th bos">' + ic('news') + '</div>';
    if (f.tur === 'foto') return '<div class="ar-th"><img data-ark="' + f.id + '" alt=""></div>';
    var uz = String(f.ad || '').split('.').pop().toUpperCase().slice(0, 4);
    return '<div class="ar-th belge"><span>' + esc(uz || 'DOSYA') + '</span></div>';
  }
  function belgeSatir(b) {
    var bl = bolum(b.bolum), n = (b.dosyalar || []).length;
    var alt = [tarihYaz(b.tarih)];
    if (b.tutar != null) alt.push(para(b.tutar));
    if (b.no) alt.push('No ' + b.no);
    alt.push(n ? n + (n === 1 ? ' sayfa' : ' sayfa') : 'dosya yok');
    return '<a class="ar-b" href="#/arsiv/belge/' + b.id + '">' + kapak(b) + '<div class="ar-tx"><b>' + esc(b.baslik) + '</b>' +
      (bl ? '<span class="ar-et">' + esc(bl.ad) + '</span>' : '') + '<span>' + esc(alt.join(' · ')) + '</span></div></a>';
  }

  /* ---------------- yapılacaklar (yasal süreler) ---------------- */
  function isler() {
    var a = V.ayar || {}, t = bugun(), y = +t.slice(0, 4), ay = +t.slice(5, 7), L = [];
    // 1) Dernek beyannamesi: her yılın ilk 4 ayında, bir önceki yıl için (md. 83)
    var byil = ay <= 4 ? y - 1 : y, bson = (byil + 1) + '-04-30', bbas = (byil + 1) + '-01-01', bver = a['beyanname_' + byil];
    if (ay <= 4 || !bver) {
      L.push({ id: 'beyanname', yil: byil, tarih: bson, tamam: !!bver,
        baslik: byil + ' yılı Dernek Beyannamesi',
        metin: bver ? 'Verildi olarak işaretlendi: ' + tarihYaz(bver) + '.' :
          tarihYaz(bbas).replace(/ \d{4}$/, '') + ' – ' + tarihYaz(bson) + ' arasında DERBİS (e-Devlet) üzerinden verilir. Verince çıktısını "Resmî Bildirimler" bölümüne yükleyin.',
        kaynak: 'Dernekler Yönetmeliği md. 83', erken: t < bbas });
    }
    // 2) Olağan genel kurul: en geç 3 yılda bir (md. 13); tüzükte daha sık yazıyorsa o yıl sayısı girilir
    var son = a.son_genel_kurul, aralik = +(a.genel_kurul_yil || 3) || 3;
    if (!son) L.push({ id: 'genelkurul', bilgi: true, baslik: 'Olağan genel kurul',
      metin: 'En geç ' + aralik + ' yılda bir yapılır. Son genel kurulun tarihini girin, bir sonrakinin son tarihi kendiliğinden hesaplansın.', kaynak: 'Dernekler Yönetmeliği md. 13' });
    else L.push({ id: 'genelkurul', tarih: yilEkle(son, aralik), baslik: 'Olağan genel kurul',
      metin: 'Son genel kurul: ' + tarihYaz(son) + '. ' + aralik + ' yılda bir yapılması gerekir; bundan önce de yapılabilir. Çağrı en az 15 gün önce yapılır.',
      kaynak: 'Dernekler Yönetmeliği md. 13, 14' });
    // 3) Genel kurul sonuç bildirimi: toplantıdan sonra 45 gün (md. 17)
    if (son && C.daysBetween(son, t) >= 0 && C.daysBetween(son, t) <= 60 && a.gk_bildirim !== son) {
      L.push({ id: 'gkbildirim', tarih: C.addDays(son, 45), baslik: 'Genel kurul sonuç bildirimi',
        metin: tarihYaz(son) + ' tarihli genel kurulun sonuçları (seçilen kurullar, varsa tüzük değişikliği) 45 gün içinde DERBİS\'e girilir.',
        kaynak: 'Dernekler Yönetmeliği md. 17' });
    }
    // 4) Kendi hatırlatmalarımız
    (V.hatirlatmalar || []).forEach(function (h) {
      if (h.tamam) return;
      L.push({ id: 'h' + h.id, h: h, tarih: h.tarih, baslik: h.baslik, metin: h.aciklama || (h.tekrar === 'yillik' ? 'Her yıl tekrarlanır.' : ''), kaynak: '' });
    });
    L.forEach(function (x) {
      x.gun = x.tarih ? kalan(x.tarih) : null;
      x.renk = x.tamam ? 'yesil' : x.bilgi ? 'gri' : x.gun < 0 ? 'kirmizi' : x.gun <= 30 ? 'kirmizi' : x.gun <= 90 ? 'sari' : 'yesil';
      x.oncelik = x.tamam ? 9e9 : x.bilgi ? 5e8 : x.gun;
    });
    L.sort(function (p, q) { return p.oncelik - q.oncelik; });
    return L;
  }
  function isKart(x, tam) {
    var gun = x.tamam ? '<b>' + ic('check') + '</b>' : x.bilgi ? '<b>?</b>' :
      x.gun < 0 ? '<b>' + (-x.gun) + '</b><small>gün geçti</small>' : x.gun === 0 ? '<b>Bugün</b>' : '<b>' + x.gun + '</b><small>gün kaldı</small>';
    var durum = x.tamam ? ['Tamam', 'y'] : x.bilgi ? ['Bilgi bekliyor', 'g'] : x.gun < 0 ? ['Süresi geçti', 'k'] : x.gun <= 30 ? ['Acil', 'k'] : x.gun <= 90 ? ['Yaklaşıyor', 's'] : ['Zamanı var', 'y'];
    if (x.erken && !x.tamam) durum = ['Ocak\'ta başlar', 'y'];
    var dug = '';
    if (tam) {
      if (x.id === 'beyanname') dug = x.tamam ? '<button type="button" class="ed-btn" data-ar="beyan-geri" data-yil="' + x.yil + '">Geri al</button>' :
        '<button type="button" class="ed-btn green" data-ar="beyan-verdim" data-yil="' + x.yil + '">' + ic('check') + 'Verdim</button>';
      else if (x.id === 'genelkurul') dug = '<button type="button" class="ed-btn" data-ar="gk-tarih">' + ic('cal') + (x.bilgi ? 'Tarihi gir' : 'Değiştir') + '</button>';
      else if (x.id === 'gkbildirim') dug = '<button type="button" class="ed-btn green" data-ar="gk-bildirdim">' + ic('check') + 'Bildirdim</button>';
      else if (x.h) dug = '<button type="button" class="ed-btn green" data-ar="h-tamam" data-id="' + x.h.id + '">' + ic('check') + (x.h.tekrar === 'yillik' ? 'Bu yılki tamam' : 'Tamam') + '</button>' +
        '<button type="button" class="ed-btn" data-ar="h-duzenle" data-id="' + x.h.id + '">' + ic('edit') + 'Düzenle</button>' +
        '<button type="button" class="ed-btn red" data-ar="h-sil" data-id="' + x.h.id + '">' + ic('trash') + 'Sil</button>';
    }
    return '<div class="ar-card ar-is ' + x.renk + '"><div class="ar-gun">' + gun + '</div><div class="ar-is-tx">' +
      '<span class="ar-durum ' + durum[1] + '">' + durum[0] + '</span><h3>' + esc(x.baslik) + '</h3>' +
      (x.tarih && !x.tamam ? '<p class="ar-son">Son gün: ' + esc(tarihYaz(x.tarih)) + '</p>' : '') +
      (x.metin ? '<p>' + esc(x.metin) + '</p>' : '') + (x.kaynak ? '<p class="ar-kay">' + esc(x.kaynak) + '</p>' : '') +
      (dug ? '<div class="ed-bar">' + dug + '</div>' : '') + '</div></div>';
  }

  /* ---------------- sayfalar ---------------- */
  function sayfaOzet() {
    var son = V.belgeler.slice().sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }).slice(0, 5);
    var L = isler().slice(0, 3);
    return sekmeler('') + '<div class="ar-grid"><div>' +
      '<h2 class="ar-h2 ilk">Yeni belge ekle</h2>' + eklemeDugmeleri() +
      '<p class="ar-ipucu">Kâğıdı düz bir yere koyup üstten, gölge düşürmeden çekin. Birden çok sayfa tek belge olarak eklenebilir.</p>' +
      '<h2 class="ar-h2">Yapılacaklar</h2>' + L.map(function (x) { return isKart(x, false); }).join('') +
      '<a class="btn btn-light btn-wide" href="#/arsiv/yapilacaklar">Bütün yapılacaklar ve yasal süreler</a>' +
      '</div><div>' +
      '<h2 class="ar-h2">Bölümler</h2><div class="ar-bol">' + V.bolumler.map(function (b) {
        return '<a href="#/arsiv/belgeler/' + b.id + '"><b>' + esc(b.ad) + '</b><span>' + esc(b.aciklama) + '</span><em>' + b.sayi + '</em></a>';
      }).join('') + '<a class="ekle" href="#/arsiv/bolumler">' + ic('edit') + 'Bölümleri düzenle</a></div>' +
      '<h2 class="ar-h2">Son eklenenler</h2>' +
      (son.length ? '<div class="ar-list">' + son.map(belgeSatir).join('') + '</div>' +
        '<a class="btn btn-light btn-wide ar-mt" href="#/arsiv/belgeler">Bütün belgeler (' + V.belgeler.length + ')</a>'
        : '<p class="ar-bos">Henüz belge yok. Yukarıdaki düğmelerle ilk belgeyi ekleyin.</p>') +
      '</div></div>' + gizliNot();
  }

  function suzulmus() {
    var q = filt.q.toLocaleLowerCase('tr-TR').trim();
    var L = V.belgeler.filter(function (b) {
      if (filt.bolum && b.bolum !== +filt.bolum) return false;
      if (filt.yil && b.tarih.slice(0, 4) !== filt.yil) return false;
      if (filt.ay && +b.tarih.slice(5, 7) !== +filt.ay) return false;
      if (q) {
        var s = [b.baslik, b.no, b.notu, (bolum(b.bolum) || {}).ad].concat((b.dosyalar || []).map(function (f) { return f.ad; })).join(' ').toLocaleLowerCase('tr-TR');
        if (q.split(/\s+/).some(function (w) { return s.indexOf(w) < 0; })) return false;
      }
      return true;
    });
    L.sort(function (a, b) {
      var k = a.tarih === b.tarih ? a.id - b.id : a.tarih < b.tarih ? -1 : 1;
      return filt.sira === 'eski' ? k : -k;
    });
    return L;
  }
  function listeHtml() {
    var L = suzulmus(), gelir = 0, gider = 0, varG = false;
    L.forEach(function (b) {
      var bl = bolum(b.bolum); if (b.tutar == null || !bl) return;
      if (bl.tur === 'gelir') { gelir += +b.tutar; varG = true; } else if (bl.tur === 'gider') { gider += +b.tutar; varG = true; }
    });
    var ozet = L.length + ' belge' + (varG ? ' · Gelir ' + para(gelir) + ' · Gider ' + para(gider) : '');
    if (!L.length) return '<p class="ar-sayac">' + (V.belgeler.length ? 'Aramaya uyan belge yok.' : 'Henüz belge yok.') + '</p>';
    var gr = [], son = null;
    L.forEach(function (b) { var k = b.tarih.slice(0, 7); if (k !== son) { gr.push({ k: k, l: [] }); son = k; } gr[gr.length - 1].l.push(b); });
    return '<p class="ar-sayac">' + esc(ozet) + '</p>' + gr.map(function (g) {
      return '<h3 class="ar-ay">' + AYLAR[+g.k.slice(5, 7) - 1] + ' ' + g.k.slice(0, 4) + '</h3><div class="ar-list">' + g.l.map(belgeSatir).join('') + '</div>';
    }).join('');
  }
  function sayfaBelgeler(bid) {
    if (bid !== undefined) filt.bolum = bid || '';
    var yillar = {}; V.belgeler.forEach(function (b) { yillar[b.tarih.slice(0, 4)] = 1; });
    var yl = Object.keys(yillar).sort().reverse();
    function opt(v, t, s) { return '<option value="' + esc(v) + '"' + (String(s) === String(v) ? ' selected' : '') + '>' + esc(t) + '</option>'; }
    return sekmeler('belgeler') +
      '<a class="btn ar-ekle-btn" href="#/arsiv/yeni' + (filt.bolum ? '/' + filt.bolum : '') + '">' + ic('plus') + 'Yeni belge ekle</a>' +
      '<form class="ar-filt" data-ar-filt onsubmit="return false">' +
      '<input type="search" name="q" value="' + esc(filt.q) + '" placeholder="Ara: fatura, karar no, isim…" enterkeyhint="search" aria-label="Belgelerde ara">' +
      '<div class="ar-row"><select name="bolum" aria-label="Bölüm">' + opt('', 'Bütün bölümler', filt.bolum) + V.bolumler.map(function (b) { return opt(b.id, b.ad, filt.bolum); }).join('') + '</select>' +
      '<select name="yil" aria-label="Yıl">' + opt('', 'Bütün yıllar', filt.yil) + yl.map(function (y) { return opt(y, y, filt.yil); }).join('') + '</select></div>' +
      '<div class="ar-row"><select name="ay" aria-label="Ay">' + opt('', 'Bütün aylar', filt.ay) + AYLAR.map(function (a, i) { return opt(i + 1, a, filt.ay); }).join('') + '</select>' +
      '<select name="sira" aria-label="Sıralama">' + opt('yeni', 'Yeniden eskiye', filt.sira) + opt('eski', 'Eskiden yeniye', filt.sira) + '</select></div>' +
      (filt.q || filt.bolum || filt.yil || filt.ay ? '<button type="button" class="ed-btn" data-ar="filt-temizle">' + ic('x') + 'Aramayı temizle</button>' : '') +
      '</form><div id="arListe">' + listeHtml() + '</div>' + gizliNot();
  }

  function formHtml(b, bolumId) {
    b = b || {};
    var secili = b.bolum || +bolumId || (V.bolumler[0] && V.bolumler[0].id);
    var bl = bolum(secili) || {};
    var yeni = !b.id;
    return '<form class="ar-card ar-form" data-ar-form="' + (b.id || '') + '" novalidate>' +
      '<h2>' + (yeni ? 'Yeni belge' : 'Belgenin bilgileri') + '</h2>' +
      (yeni ? '<div class="ed-field"><span class="ed-label">Sayfalar / dosyalar</span><div class="ar-sayfa" id="arSec"></div>' +
        '<div class="ar-sayfa-dug"><label class="btn">' + ic('camera') + 'Fotoğraf çek<input type="file" accept="image/*" capture="environment" data-ar-sec hidden></label>' +
        '<label class="btn btn-light">' + ic('news') + 'Dosya seç<input type="file" multiple accept="' + ACCEPT + '" data-ar-sec hidden></label></div>' +
        '<span class="ed-help ar-mt">Her sayfayı ayrı çekin; hepsi bu belgeye eklenir. Fotoğraflar okunaklı kalacak büyüklükte (uzun kenar ' + FOTO_EN + ' piksel) kaydedilir. PDF, Word, Excel: en çok ' + MB + ' MB.</span></div>' : '') +
      '<div class="ed-field"><span class="ed-label">Hangi bölüm?</span><div class="ar-secim">' + V.bolumler.map(function (x) {
        return '<label class="ed-choice"><input type="radio" name="bolum" value="' + x.id + '"' + (x.id === secili ? ' checked' : '') + ' data-tur="' + esc(x.tur) + '"><span>' + esc(x.ad) + '</span></label>';
      }).join('') + '</div></div>' +
      '<div class="ed-field"><label class="ed-label" for="arTarih">Belgenin tarihi</label><input type="date" id="arTarih" name="tarih" value="' + esc(b.tarih || bugun()) + '" max="2100-12-31"></div>' +
      '<div class="ed-field"><label class="ed-label" for="arBaslik">Kısa açıklama</label><input type="text" id="arBaslik" name="baslik" maxlength="200" value="' + esc(b.baslik || '') + '" placeholder="Örnek: Market alışverişi, iftar yemeği"></div>' +
      '<div class="ar-row"><div class="ed-field" data-ar-tutar' + (bl.tur ? '' : ' hidden') + '><label class="ed-label" for="arTutar">Tutar (₺)</label><input type="text" id="arTutar" name="tutar" inputmode="decimal" value="' + esc(b.tutar != null ? String(b.tutar).replace('.', ',') : '') + '" placeholder="Örnek: 1.850,50"></div>' +
      '<div class="ed-field"><label class="ed-label" for="arNo">Belge / karar no</label><input type="text" id="arNo" name="no" maxlength="60" value="' + esc(b.no || '') + '" placeholder="İsteğe bağlı"></div></div>' +
      '<div class="ed-field"><label class="ed-label" for="arNot">Not</label><textarea id="arNot" name="notu" maxlength="4000" class="ar-kisa" placeholder="İsteğe bağlı">' + esc(b.notu || '') + '</textarea></div>' +
      '<p class="m-err" role="alert" hidden></p>' +
      '<button type="submit" class="btn btn-wide ar-kaydet">' + ic('check') + (yeni ? 'Arşive kaydet' : 'Kaydet') + '</button>' +
      '<a class="btn btn-light btn-wide ar-mt" href="' + (yeni ? '#/arsiv' : '#/arsiv/belge/' + b.id) + '">Vazgeç</a></form>';
  }
  function sayfaYeni(bid) { return sekmeler('belgeler') + formHtml(null, bid) + gizliNot(); }
  function sayfaDuzenle(id) {
    var b = belge(id);
    return sekmeler('belgeler') + (b ? formHtml(b) : '<p class="ar-bos">Bu belge bulunamadı (silinmiş olabilir).</p>') + gizliNot();
  }

  function sayfaBelge(id) {
    var b = belge(id);
    if (!b) return sekmeler('belgeler') + '<p class="ar-bos">Bu belge bulunamadı (silinmiş olabilir). <a href="#/arsiv/belgeler">Belgelere dön</a></p>';
    var bl = bolum(b.bolum), d = b.dosyalar || [];
    var bilgi = [['Tarih', tarihYaz(b.tarih)]];
    if (b.tutar != null) bilgi.push(['Tutar', para(b.tutar)]);
    if (b.no) bilgi.push(['Belge / karar no', b.no]);
    bilgi.push(['Eklendi', C.zaman(b.created_at)]);
    return sekmeler('belgeler') +
      '<a class="ar-geri" href="#/arsiv/belgeler">' + ic('left') + 'Belgeler</a>' +
      '<div class="ar-card ar-detay"><span class="ar-et">' + esc(bl ? bl.ad : '') + '</span><h2>' + esc(b.baslik) + '</h2>' +
      '<dl>' + bilgi.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>' +
      (b.notu ? '<p class="ar-notu">' + esc(b.notu) + '</p>' : '') +
      '<div class="ed-bar"><a class="ed-btn" href="#/arsiv/duzenle/' + b.id + '">' + ic('edit') + 'Bilgileri düzenle</a>' +
      '<button type="button" class="ed-btn red" data-ar="belge-sil" data-id="' + b.id + '">' + ic('trash') + 'Belgeyi sil</button></div></div>' +
      '<h3 class="ar-h2">Sayfalar (' + d.length + ')</h3>' +
      '<div class="ar-sayfalar">' + d.map(function (f, i) {
        return '<div class="ar-pg" data-pg="' + f.id + '">' + (f.tur === 'foto' ?
          '<a class="ar-pg-img" data-ar-ac="' + f.id + '" target="_blank" rel="noopener"><img data-arb="' + f.id + '" alt="Sayfa ' + (i + 1) + '"></a>' :
          '<a class="ar-pg-img belge" data-ar-ac="' + f.id + '" target="_blank" rel="noopener"><span>' + esc(String(f.ad).split('.').pop().toUpperCase().slice(0, 4)) + '</span></a>') +
          '<div class="ar-pg-alt"><span>' + (i + 1) + '. ' + esc(f.ad) + ' · ' + esc(C.boyutYaz(f.boyut)) + '</span>' +
          '<span class="ar-pg-dug"><a class="ed-btn" data-ar-indir="' + f.id + '" rel="noopener">İndir</a>' +
          '<button type="button" class="ed-btn red" data-ar="dosya-sil" data-id="' + f.id + '" aria-label="Sayfayı sil">' + ic('trash') + '</button></span></div></div>';
      }).join('') + '</div>' +
      (d.length < EN_COK ? '<div class="ar-sayfa-dug"><label class="btn">' + ic('camera') + 'Sayfa çek<input type="file" accept="image/*" capture="environment" data-ar-ekle="' + b.id + '" hidden></label>' +
        '<label class="btn btn-light">' + ic('plus') + 'Dosya ekle<input type="file" multiple accept="' + ACCEPT + '" data-ar-ekle="' + b.id + '" hidden></label></div>' : '') +
      '<p class="ar-ipucu">Sayfaya dokununca tam boyutu yeni sekmede açılır.</p>' + gizliNot();
  }
  function belgeDosyalariniDoldur() {
    var k = kutu(); if (!k) return;
    var ids = Array.prototype.map.call(k.querySelectorAll('[data-ar-ac]'), function (a) { return +a.getAttribute('data-ar-ac'); });
    if (!ids.length) return;
    baglantilar(ids, false).then(function (u) {
      k.querySelectorAll('[data-ar-ac]').forEach(function (a) { var o = u[a.getAttribute('data-ar-ac')]; if (o && o.url) a.href = o.url; });
      k.querySelectorAll('[data-ar-indir]').forEach(function (a) { var o = u[a.getAttribute('data-ar-indir')]; if (o && (o.indir || o.url)) a.href = o.indir || o.url; });
      k.querySelectorAll('img[data-arb]').forEach(function (im) { var o = u[im.getAttribute('data-arb')]; if (o && (o.url || o.kucuk)) im.src = o.url || o.kucuk; });
    }).catch(function (er) {
      var p = k.querySelector('.ar-sayfalar');
      if (p) p.insertAdjacentHTML('beforebegin', '<p class="m-err">Dosyalar açılamadı: ' + esc(hata(er)) + '</p>');
    });
  }

  function sayfaDefterler() {
    var D = V.defterler, eski = 0, t = bugun();
    V.belgeler.forEach(function (b) { if (C.daysBetween(b.tarih, t) > 5 * 365) eski++; });
    return sekmeler('defterler') +
      '<p class="ar-giris">Derneğimiz işletme hesabı esasına göre <b>4 defter</b> tutar: Karar, Üye Kayıt, Evrak Kayıt ve İşletme Hesabı. Defterler kullanılmaya başlamadan önce ' +
      'noterde ya da İl Sivil Toplumla İlişkiler Müdürlüğünde tasdik ettirilir; sayfaları bitene kadar kullanılır, ara tasdik yoktur.</p>' +
      D.map(function (d) {
        var ok = !!d.tasdik_tarihi;
        var alt = ok ? 'Tasdik: ' + tarihYaz(d.tasdik_tarihi) + (d.tasdik_yeri ? ', ' + d.tasdik_yeri : '') : 'Tasdik bilgisi girilmedi';
        if (d.son_no) alt += ' · Son no: ' + d.son_no;
        return '<div class="ar-card ar-defter" data-defter="' + d.id + '"><div class="ar-df-ust"><div class="ar-ok' + (ok ? '' : ' no') + '">' + ic(ok ? 'check' : 'warn') + '</div>' +
          '<div class="ar-df-tx"><b>' + esc(d.ad) + '</b><span>' + esc(alt) + '</span>' + (d.notu ? '<span class="ar-df-not">' + esc(d.notu) + '</span>' : '') + '</div></div>' +
          '<div class="ed-bar"><button type="button" class="ed-btn" data-ar="defter-duzenle" data-id="' + d.id + '">' + ic('edit') + 'Düzenle</button></div></div>';
      }).join('') +
      '<button type="button" class="ed-add" data-ar="defter-yeni">' + ic('plus') + 'Başka defter ekle</button>' +
      '<p class="ar-kay">Dernekler Yönetmeliği md. 32, 33, 36. İpucu: her ay defterin son yazılan sayfasının fotoğrafını "Karar Defteri" bölümüne eklemek, defter kaybolursa yedek olur.</p>' +
      '<h2 class="ar-h2">Saklama süresi</h2><div class="ar-sayi"><div><b>5</b><span>yıl: fiş, fatura, alındı belgesi</span></div>' +
      '<div><b>∞</b><span>defterler: süre yazılmamış, atılmaz</span></div><div><b>' + eski + '</b><span>5 yılı dolan belge</span></div></div>' +
      '<p class="ar-kay">Dernekler Yönetmeliği md. 39. Süresi dolan belgeler de burada kalabilir; silmek zorunlu değil.</p>' + gizliNot();
  }
  function defterForm(d) {
    d = d || {};
    return '<form class="ar-card ar-ic-form" data-ar-defter="' + (d.id || '') + '" novalidate>' +
      '<label class="m-l">Defterin adı<input name="ad" maxlength="80" value="' + esc(d.ad || '') + '"></label>' +
      '<label class="m-l">Tasdik tarihi<input type="date" name="tasdik_tarihi" value="' + esc(d.tasdik_tarihi || '') + '"></label>' +
      '<label class="m-l">Tasdik eden yer<input name="tasdik_yeri" maxlength="120" value="' + esc(d.tasdik_yeri || '') + '" placeholder="Örnek: Keskin Noterliği"></label>' +
      '<label class="m-l">Son karar / kayıt no<input name="son_no" maxlength="60" value="' + esc(d.son_no || '') + '" placeholder="İsteğe bağlı"></label>' +
      '<label class="m-l">Not<textarea name="notu" rows="2" maxlength="1000">' + esc(d.notu || '') + '</textarea></label>' +
      '<p class="m-err" role="alert" hidden></p><div class="ed-bar"><button type="submit" class="ed-btn green">' + ic('check') + 'Kaydet</button>' +
      '<button type="button" class="ed-btn" data-ar="form-kapat">Vazgeç</button>' +
      (d.id ? '<button type="button" class="ed-btn red" data-ar="defter-sil" data-id="' + d.id + '">' + ic('trash') + 'Sil</button>' : '') + '</div></form>';
  }

  function sayfaYapilacaklar() {
    var a = V.ayar || {};
    var bitti = (V.hatirlatmalar || []).filter(function (h) { return h.tamam; });
    return sekmeler('yapilacaklar') + isler().map(function (x) { return isKart(x, true); }).join('') +
      '<div id="arHForm"></div><button type="button" class="ed-add" data-ar="h-yeni">' + ic('plus') + 'Kendi hatırlatmanızı ekleyin</button>' +
      '<p class="ar-kay">Genel kurul aralığı: ' + esc(a.genel_kurul_yil || 3) + ' yıl (yasal üst sınır). Tüzüğümüzde daha sık yazıyorsa <button type="button" class="ar-link" data-ar="gk-aralik">değiştirin</button>.</p>' +
      (bitti.length ? '<details class="ar-bitti"><summary>Tamamlanan hatırlatmalar (' + bitti.length + ')</summary>' + bitti.map(function (h) {
        return '<div class="ar-card ar-mini"><b>' + esc(h.baslik) + '</b> · ' + esc(tarihYaz(h.tarih)) +
          '<div class="ed-bar"><button type="button" class="ed-btn" data-ar="h-geri" data-id="' + h.id + '">Geri al</button><button type="button" class="ed-btn red" data-ar="h-sil" data-id="' + h.id + '">' + ic('trash') + 'Sil</button></div></div>';
      }).join('') + '</details>' : '') +
      '<h2 class="ar-h2">Bilmeniz gerekenler</h2><div class="ar-card ar-bilgi"><ul>' +
      '<li><b>Değişiklik bildirimi:</b> üye girişi/çıkışı, adres değişikliği ya da genel kurul dışında yönetimde değişiklik olursa <b>45 gün</b> içinde DERBİS\'ten bildirilir. <span class="ar-kay">md. 92</span></li>' +
      '<li><b>Para toplama:</b> toplanan para <b>30 gün</b> içinde saymana verilir ya da bankaya yatırılır; <b>5.000 ₺\'yi geçerse 2 iş günü</b> içinde bankaya yatırılır. <span class="ar-kay">md. 47</span></li>' +
      '<li><b>Yetki belgesi:</b> yönetim kurulu asıl üyeleri dışında dernek adına para toplayanların yetki belgesi olur, en çok <b>1 yıl</b> geçerlidir. <span class="ar-kay">md. 46</span></li>' +
      '<li><b>Gelir ve gider belgesi:</b> gelir alındı belgesiyle ya da banka dekontuyla, gider fatura, fiş ya da gider makbuzuyla belgelenir. Kayıtlar <b>10 gün</b> içinde deftere işlenir. <span class="ar-kay">md. 34, 38</span></li>' +
      '<li><b>Ayni bağış:</b> gelen eşya "Ayni Bağış Alındı Belgesi", dağıtılan eşya "Ayni Yardım Teslim Belgesi" ile. <span class="ar-kay">md. 38</span></li>' +
      '<li><b>Taşınmaz:</b> derneğe alınan tapulu mal, tescilden sonra <b>30 gün</b> içinde bildirilir. <span class="ar-kay">md. 93</span></li>' +
      '<li><b>Yurt dışı yardım:</b> yurt dışından yardım almadan ya da yurt dışına yardım yapmadan önce bildirilir. <span class="ar-kay">md. 18</span></li>' +
      '<li><b>Saklama:</b> fiş, fatura, alındı belgesi <b>5 yıl</b> saklanır. <span class="ar-kay">md. 39</span></li></ul>' +
      '<p class="ar-kay">Kaynak: Dernekler Yönetmeliği, mevzuat.gov.tr. Hukuki görüş değildir; tüzüğümüzde daha sıkı bir kural varsa o geçerlidir.</p></div>' + gizliNot();
  }
  function hForm(h) {
    h = h || {};
    return '<form class="ar-card ar-ic-form" data-ar-h="' + (h.id || '') + '" novalidate><h3>' + (h.id ? 'Hatırlatmayı düzenle' : 'Yeni hatırlatma') + '</h3>' +
      '<label class="m-l">Ne yapılacak?<input name="baslik" maxlength="160" value="' + esc(h.baslik || '') + '" placeholder="Örnek: Lokal kira sözleşmesini yenile"></label>' +
      '<label class="m-l">Son gün<input type="date" name="tarih" value="' + esc(h.tarih || '') + '"></label>' +
      '<div class="m-l">Tekrar<div class="ar-secim">' +
      '<label class="ed-choice"><input type="radio" name="tekrar" value="yok"' + (h.tekrar !== 'yillik' ? ' checked' : '') + '><span>Bir kez</span></label>' +
      '<label class="ed-choice"><input type="radio" name="tekrar" value="yillik"' + (h.tekrar === 'yillik' ? ' checked' : '') + '><span>Her yıl</span></label></div></div>' +
      '<label class="m-l">Açıklama<textarea name="aciklama" rows="2" maxlength="1000">' + esc(h.aciklama || '') + '</textarea></label>' +
      '<p class="m-err" role="alert" hidden></p><div class="ed-bar"><button type="submit" class="ed-btn green">' + ic('check') + 'Kaydet</button>' +
      '<button type="button" class="ed-btn" data-ar="form-kapat">Vazgeç</button></div></form>';
  }

  function sayfaBolumler() {
    return sekmeler('') + '<a class="ar-geri" href="#/arsiv">' + ic('left') + 'Özet</a>' +
      '<h2 class="ar-h2 ilk">Bölümler</h2><p class="ar-giris">Bölümlerin adını değiştirebilir, sırasını değiştirebilir, yenisini ekleyebilirsiniz. İçinde belge olan bölüm silinemez.</p>' +
      V.bolumler.map(function (b, i) {
        return '<div class="ar-card ar-bl" data-bl="' + b.id + '"><div class="ar-bl-ust"><div><b>' + esc(b.ad) + '</b><span>' + esc(b.aciklama || '') +
          (b.tur ? ' · tutar alanı var (' + (b.tur === 'gelir' ? 'gelir' : 'gider') + ')' : '') + ' · ' + b.sayi + ' belge</span></div>' +
          '<span class="ar-sira"><button type="button" class="ed-btn" data-ar="bl-yukari" data-id="' + b.id + '"' + (i ? '' : ' disabled') + ' aria-label="Yukarı taşı">▲</button>' +
          '<button type="button" class="ed-btn" data-ar="bl-asagi" data-id="' + b.id + '"' + (i < V.bolumler.length - 1 ? '' : ' disabled') + ' aria-label="Aşağı taşı">▼</button></span></div>' +
          '<div class="ed-bar"><button type="button" class="ed-btn" data-ar="bl-duzenle" data-id="' + b.id + '">' + ic('edit') + 'Düzenle</button>' +
          (b.sayi ? '' : '<button type="button" class="ed-btn red" data-ar="bl-sil" data-id="' + b.id + '">' + ic('trash') + 'Sil</button>') + '</div></div>';
      }).join('') + '<div id="arBlForm"></div><button type="button" class="ed-add" data-ar="bl-yeni">' + ic('plus') + 'Yeni bölüm ekle</button>' + gizliNot();
  }
  function blForm(b) {
    b = b || {};
    function r(v, t) { return '<label class="ed-choice"><input type="radio" name="tur" value="' + v + '"' + ((b.tur || '') === v ? ' checked' : '') + '><span>' + t + '</span></label>'; }
    return '<form class="ar-card ar-ic-form" data-ar-bl="' + (b.id || '') + '" novalidate><h3>' + (b.id ? 'Bölümü düzenle' : 'Yeni bölüm') + '</h3>' +
      '<label class="m-l">Bölümün adı<input name="ad" maxlength="60" value="' + esc(b.ad || '') + '" placeholder="Örnek: Banka"></label>' +
      '<label class="m-l">Kısa açıklama<input name="aciklama" maxlength="160" value="' + esc(b.aciklama || '') + '" placeholder="İsteğe bağlı"></label>' +
      '<div class="m-l">Tutar alanı olsun mu?<div class="ar-secim">' + r('', 'Yok') + r('gelir', 'Var (gelir)') + r('gider', 'Var (gider)') + '</div></div>' +
      '<p class="m-err" role="alert" hidden></p><div class="ed-bar"><button type="submit" class="ed-btn green">' + ic('check') + 'Kaydet</button>' +
      '<button type="button" class="ed-btn" data-ar="form-kapat">Vazgeç</button></div></form>';
  }

  /* ---------------- çizim ---------------- */
  function ciz() {
    var k = kutu(); if (!k || !V) return;
    var p = yol(), s = p[0] || '', html;
    if (s === 'belgeler') html = sayfaBelgeler(p[1] || '');
    else if (s === 'defterler') html = sayfaDefterler();
    else if (s === 'yapilacaklar') html = sayfaYapilacaklar();
    else if (s === 'yeni') html = sayfaYeni(p[1]);
    else if (s === 'belge') html = sayfaBelge(p[1]);
    else if (s === 'duzenle') html = sayfaDuzenle(p[1]);
    else if (s === 'bolumler') html = sayfaBolumler();
    else html = sayfaOzet();
    k.innerHTML = html;
    if (s === 'yeni') { if (bekleyen) { var b = bekleyen; bekleyen = null; secEkle(b); } else secCiz(); }
    if (s === 'belge') belgeDosyalariniDoldur(); else onizlemeleriDoldur();
  }
  function after(page) {
    if (page !== 'arsiv' || !kutu()) return;
    if (yol()[0] !== 'yeni') { sec.forEach(function (x) { if (x.onizleme) URL.revokeObjectURL(x.onizleme); }); sec = []; }
    if (V) { ciz(); if (Date.now() - VT > 60000) yukle(true).then(ciz, function () { /* eski veri görünür */ }); return; }
    yukle().then(ciz, function (er) {
      var k = kutu(); if (!k) return;
      k.innerHTML = '<p class="m-err">' + esc(hata(er)) + '</p>';
    });
  }

  /* ---------------- dosyalar ---------------- */
  function uz(ad) { return String(ad || '').split('.').pop().toLowerCase(); }
  function turu(f) {
    if (/^image\//.test(f.type) || /^(jpe?g|png|webp|gif|heic|heif)$/.test(uz(f.name))) return 'foto';
    var t = TIP[uz(f.name)];
    return t || (Object.keys(TIP).some(function (k) { return TIP[k] === f.type; }) ? f.type : null);
  }
  function secEkle(files) {
    var red = [];
    Array.prototype.forEach.call(files, function (f) {
      var t = turu(f);
      if (!t) red.push(f.name + ': bu tür dosya eklenemez (fotoğraf, PDF, Word ya da Excel olmalı).');
      else if (t !== 'foto' && f.size > MB * 1048576) red.push(f.name + ': ' + MB + ' MB\'tan büyük (' + C.boyutYaz(f.size) + ').');
      else if (sec.length >= EN_COK) red.push(f.name + ': bir belgeye en çok ' + EN_COK + ' sayfa eklenebilir.');
      else sec.push({ file: f, tur: t, onizleme: t === 'foto' ? URL.createObjectURL(f) : null });
    });
    if (red.length) P.dialog('Bazı dosyalar eklenmedi', red.join('\n'), 'Tamam', { single: true });
    secCiz();
  }
  function secCiz() {
    var k = $('arSec'); if (!k) return;
    k.innerHTML = sec.length ? sec.map(function (x, i) {
      return '<div class="ar-pgk">' + (x.onizleme ? '<img src="' + esc(x.onizleme) + '" alt="">' : '<span class="ar-pgk-b">' + esc(uz(x.file.name).toUpperCase().slice(0, 4)) + '</span>') +
        '<small>' + (i + 1) + '</small><button type="button" data-ar="sec-cikar" data-i="' + i + '" aria-label="Çıkar">' + ic('x') + '</button></div>';
    }).join('') : '<p class="ar-sec-bos">Henüz sayfa yok. Aşağıdaki düğmelerle fotoğraf çekin ya da dosya seçin.</p>';
  }
  // Fotoğraf: uzun kenar 2400 (okunaklı) ve 480 (önizleme), JPEG
  function resim(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        function cz(en, q) {
          return new Promise(function (ok2, no2) {
            var w = im.naturalWidth, h = im.naturalHeight, o = Math.min(1, en / Math.max(w, h)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(w * o)); c.height = Math.max(1, Math.round(h * o));
            var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
            x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
            c.toBlob(function (b) { c.width = c.height = 0; if (b) ok2({ blob: b, w: Math.round(w * o), h: Math.round(h * o) }); else no2(); }, 'image/jpeg', q);
          });
        }
        cz(FOTO_EN, FOTO_Q).then(function (b) { return cz(KUCUK_EN, 0.72).then(function (k) { return { buyuk: b, kucuk: k }; }); })
          .then(function (r) { URL.revokeObjectURL(u); ok(r); }, function () { URL.revokeObjectURL(u); no(); });
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(); };
      im.src = u;
    });
  }
  function dosyaYukle(bid, file, sira) {
    var t = turu(file), ad = String(file.name || 'dosya').slice(0, 120);
    var hazir = t === 'foto' ? resim(file).catch(function () { throw { hata: ad + ': fotoğraf açılamadı (bu biçim desteklenmiyor olabilir; JPEG ya da PNG deneyin).' }; }) : Promise.resolve(null);
    return hazir.then(function (r) {
      var blob = r ? r.buyuk.blob : file, tip = r ? 'image/jpeg' : t;
      if (r) ad = /^(image|IMG|photo|DSC|PXL|\d)/i.test(ad) || !ad ? 'Sayfa ' + sira + '.jpg' : ad.replace(/\.[a-z0-9]+$/i, '') + '.jpg';
      if (blob.size > MB * 1048576) throw { hata: ad + ': ' + MB + ' MB\'tan büyük.' };
      return C.arsiv({ islem: 'yukle', anahtar: P.getKey(), belge: bid, tip: tip, boyut: blob.size }).then(function (y) {
        return C.arsivGonder(y.yol, y.token, blob, tip).then(function () {
          return r ? C.arsivGonder(y.kucuk, y.kucuk_token, r.kucuk.blob, 'image/jpeg') : null;
        }).then(function () {
          return P.mRpc('arsiv_dosya_ekle', { belge: bid, yol: y.yol, kucuk: r ? y.kucuk : null, ad: ad, tur: r ? 'foto' : 'belge', boyut: blob.size,
            genislik: r ? r.buyuk.w : null, yukseklik: r ? r.buyuk.h : null });
        });
      });
    }).catch(function (er) {
      throw { hata: er && er.hata && String(er.hata).indexOf(':') > 0 ? er.hata : ad + ': yüklenemedi' +
        (er && er.status === 'net' ? ' (internet bağlantısı yok).' : er && er.status === 404 ? ' (dosya deposu henüz kurulmadı).' : '.') };
    });
  }
  function hepsiniYukle(bid, files, ilk) {
    var hatalar = [], n = 0;
    return files.reduce(function (p, f) {
      return p.then(function () {
        n++; P.busy(files.length > 1 ? 'Sayfa yükleniyor (' + n + ' / ' + files.length + ')…' : 'Yükleniyor…');
        return dosyaYukle(bid, f, (ilk || 0) + n).catch(function (er) { hatalar.push(er.hata); });
      });
    }, Promise.resolve()).then(function () { P.busy(false); return hatalar; });
  }

  /* ---------------- olaylar ---------------- */
  function icinde(e) { var k = kutu(); return k && k.contains(e.target); }
  function formHata(f, t, ad) { var er = f.querySelector('.m-err'); er.textContent = t; er.hidden = false; if (ad && f.elements[ad]) f.elements[ad].focus(); }
  function formKoy(hedef, html) {
    var k = kutu(); k.querySelectorAll('.ar-ic-form').forEach(function (x) { x.remove(); });
    hedef.insertAdjacentHTML('afterend', html);
    var f = hedef.nextElementSibling; var i = f.querySelector('input'); if (i) i.focus();
    f.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  document.addEventListener('change', function (e) {
    if (!icinde(e)) return;
    var t = e.target;
    if (t.hasAttribute('data-ar-hizli')) { if (t.files.length) { bekleyen = Array.prototype.slice.call(t.files); git('yeni'); } return; }
    if (t.hasAttribute('data-ar-sec')) { secEkle(t.files); t.value = ''; return; }
    if (t.hasAttribute('data-ar-ekle')) {
      var bid = +t.getAttribute('data-ar-ekle'), fl = Array.prototype.slice.call(t.files), b = belge(bid); t.value = '';
      var ok = fl.filter(function (f) { return turu(f) && (turu(f) === 'foto' || f.size <= MB * 1048576); });
      if (ok.length < fl.length) P.dialog('Bazı dosyalar eklenmedi', 'Yalnız fotoğraf, PDF, Word ve Excel (en çok ' + MB + ' MB) eklenebilir.', 'Tamam', { single: true });
      if (!ok.length) return;
      hepsiniYukle(bid, ok, b ? (b.dosyalar || []).length : 0).then(function (h) {
        if (h.length) P.dialog('Bazı dosyalar yüklenemedi', h.join('\n'), 'Tamam', { single: true }); else P.toast('Eklendi', ok.length + ' sayfa');
        yenile();
      });
      return;
    }
    if (t.name === 'bolum' && t.form && t.form.hasAttribute('data-ar-form')) {
      var tf = t.form.querySelector('[data-ar-tutar]'); if (tf) tf.hidden = !t.getAttribute('data-tur');
      return;
    }
    var ff = t.form && t.form.hasAttribute('data-ar-filt') ? t.form : null;
    if (ff && t.name !== 'q') { filt[t.name] = t.value; if (t.name === 'bolum') { history.replaceState(null, '', '#/arsiv/belgeler' + (t.value ? '/' + t.value : '')); } ciz(); }
  });
  var araT = null;
  document.addEventListener('input', function (e) {
    if (!icinde(e) || e.target.name !== 'q' || !e.target.form || !e.target.form.hasAttribute('data-ar-filt')) return;
    filt.q = e.target.value; clearTimeout(araT);
    araT = setTimeout(function () { var l = $('arListe'); if (l) { l.innerHTML = listeHtml(); onizlemeleriDoldur(); } }, 200);
  });

  document.addEventListener('submit', function (e) {
    if (!icinde(e)) return;
    var f = e.target;
    if (f.hasAttribute('data-ar-form')) {
      e.preventDefault();
      var id = f.getAttribute('data-ar-form'), el = f.elements;
      var bl = f.querySelector('input[name=bolum]:checked'), baslik = el.baslik.value.trim(), tarih = el.tarih.value;
      var tutar = el.tutar && !el.tutar.closest('[hidden]') ? paraOku(el.tutar.value) : null;
      if (!bl) return formHata(f, 'Lütfen bir bölüm seçin.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih)) return formHata(f, 'Lütfen belgenin tarihini girin.', 'tarih');
      if (baslik.length < 2) return formHata(f, 'Lütfen kısa bir açıklama yazın (ne belgesi olduğu).', 'baslik');
      if (tutar !== null && isNaN(tutar)) return formHata(f, 'Tutar anlaşılamadı. Örnek: 1.850,50', 'tutar');
      if (!id && !sec.length) {
        return P.dialog('Sayfa eklenmedi', 'Bu belgeye fotoğraf ya da dosya eklemediniz. Yalnız bilgileri kaydedilsin mi?', 'Evet, kaydet').then(function (ok) { if (ok) kaydet(); });
      }
      return kaydet();
    }
    function kaydet() {
      f.querySelector('.m-err').hidden = true;
      P.busy('Kaydediliyor…');
      var dosyalar = sec.map(function (x) { return x.file; });
      P.mRpc('arsiv_belge_kaydet', { kayit: id ? +id : null, bolum: +bl.value, baslik: baslik, tarih: tarih, no: el.no.value.trim(), tutar: tutar, notu: el.notu.value.trim() })
        .then(function (yid) {
          if (id || !dosyalar.length) return [yid, []];
          return hepsiniYukle(+yid, dosyalar, 0).then(function (h) { return [yid, h]; });
        }).then(function (r) {
          P.busy(false);
          sec.forEach(function (x) { if (x.onizleme) URL.revokeObjectURL(x.onizleme); }); sec = [];
          if (r[1].length) P.dialog('Belge kaydedildi, bazı sayfalar yüklenemedi', r[1].join('\n') + '\n\nBelgenin sayfasındaki "Dosya ekle" ile tekrar deneyebilirsiniz.', 'Tamam', { single: true });
          else P.toast(id ? 'Kaydedildi' : 'Arşive eklendi', baslik);
          return yukle(true).then(function () { git('belge/' + r[0]); ciz(); });
        }).catch(function (er) { P.busy(false); formHata(f, hata(er)); });
    }
    if (f.hasAttribute('data-ar-defter')) {
      e.preventDefault();
      var d = f.elements;
      if (d.ad.value.trim().length < 2) return formHata(f, 'Defterin adını yazın.', 'ad');
      rpc('arsiv_defter_kaydet', { kayit: f.getAttribute('data-ar-defter') ? +f.getAttribute('data-ar-defter') : null, ad: d.ad.value.trim(),
        tasdik_tarihi: d.tasdik_tarihi.value || null, tasdik_yeri: d.tasdik_yeri.value.trim(), son_no: d.son_no.value.trim(), notu: d.notu.value.trim() })
        .then(function () { P.toast('Kaydedildi', d.ad.value.trim()); yenile(); }, function () {});
      return;
    }
    if (f.hasAttribute('data-ar-h')) {
      e.preventDefault();
      var h = f.elements, hid = f.getAttribute('data-ar-h');
      if (h.baslik.value.trim().length < 2) return formHata(f, 'Ne yapılacağını yazın.', 'baslik');
      if (!h.tarih.value) return formHata(f, 'Son günü seçin.', 'tarih');
      rpc('arsiv_hatirlatma_kaydet', { kayit: hid ? +hid : null, baslik: h.baslik.value.trim(), tarih: h.tarih.value, aciklama: h.aciklama.value.trim(),
        tekrar: f.querySelector('input[name=tekrar]:checked').value, tamam: false }).then(function () { P.toast('Hatırlatma kaydedildi', ''); yenile(); }, function () {});
      return;
    }
    if (f.hasAttribute('data-ar-bl')) {
      e.preventDefault();
      var g = f.elements, gid = f.getAttribute('data-ar-bl');
      if (g.ad.value.trim().length < 2) return formHata(f, 'Bölümün adını yazın.', 'ad');
      rpc('arsiv_bolum_kaydet', { kayit: gid ? +gid : null, ad: g.ad.value.trim(), aciklama: g.aciklama.value.trim(), tur: f.querySelector('input[name=tur]:checked').value })
        .then(function () { P.toast('Kaydedildi', g.ad.value.trim()); yenile(); }, function () {});
    }
  }, true);

  document.addEventListener('click', function (e) {
    if (!icinde(e)) return;
    var a = e.target.closest('a[data-ar-ac], a[data-ar-indir]');
    if (a && !a.getAttribute('href')) { e.preventDefault(); P.toast('Bağlantı hazırlanıyor', 'Bir saniye sonra tekrar dokunun'); return; }
    var b = e.target.closest('[data-ar]');
    if (!b) return;
    e.preventDefault();
    var is = b.getAttribute('data-ar'), id = +b.getAttribute('data-id');
    if (is === 'sec-cikar') { var x = sec.splice(+b.getAttribute('data-i'), 1)[0]; if (x && x.onizleme) URL.revokeObjectURL(x.onizleme); secCiz(); }
    else if (is === 'filt-temizle') { filt = { q: '', bolum: '', yil: '', ay: '', sira: filt.sira }; history.replaceState(null, '', '#/arsiv/belgeler'); ciz(); }
    else if (is === 'form-kapat') { var fr = b.closest('form'); if (fr) fr.remove(); }
    else if (is === 'belge-sil') {
      var bb = belge(id);
      P.dialog('Belge silinsin mi?', '"' + (bb ? bb.baslik : '') + '" ve ' + (bb ? (bb.dosyalar || []).length : 0) + ' sayfası kalıcı olarak silinecek. Geri alınamaz.', 'Evet, sil', { danger: true }).then(function (ok) {
        if (!ok) return;
        P.busy('Siliniyor…');
        C.arsiv({ islem: 'belge_sil', anahtar: P.getKey(), belge: id }).then(function () {
          P.busy(false); P.toast('Silindi', ''); return yukle(true).then(function () { git('belgeler'); });
        }).catch(function (er) { P.busy(false); P.dialog('Silinemedi', hata(er), 'Tamam', { single: true }); });
      });
    }
    else if (is === 'dosya-sil') {
      P.dialog('Bu sayfa silinsin mi?', 'Sayfa belgeden kaldırılacak ve kalıcı olarak silinecek. Geri alınamaz.', 'Evet, sil', { danger: true }).then(function (ok) {
        if (!ok) return;
        P.busy('Siliniyor…');
        C.arsiv({ islem: 'dosya_sil', anahtar: P.getKey(), dosya: id }).then(function () { P.busy(false); P.toast('Sayfa silindi', ''); yenile(); })
          .catch(function (er) { P.busy(false); P.dialog('Silinemedi', hata(er), 'Tamam', { single: true }); });
      });
    }
    else if (is === 'beyan-verdim') ayarKaydet('beyanname_' + b.getAttribute('data-yil'), bugun()).then(function () { P.toast('İşaretlendi', 'Beyanname verildi'); });
    else if (is === 'beyan-geri') ayarKaydet('beyanname_' + b.getAttribute('data-yil'), '');
    else if (is === 'gk-bildirdim') ayarKaydet('gk_bildirim', V.ayar.son_genel_kurul);
    else if (is === 'gk-tarih') {
      var kart = b.closest('.ar-card');
      formKoy(kart, '<form class="ar-card ar-ic-form" data-ar-gk novalidate><label class="m-l">Son olağan genel kurulun tarihi<input type="date" name="t" value="' + esc(V.ayar.son_genel_kurul || '') + '" max="' + bugun() + '"></label>' +
        '<div class="ed-bar"><button type="button" class="ed-btn green" data-ar="gk-kaydet">' + ic('check') + 'Kaydet</button><button type="button" class="ed-btn" data-ar="form-kapat">Vazgeç</button></div></form>');
    }
    else if (is === 'gk-kaydet') { var v = b.closest('form').elements.t.value; if (!v) return; ayarKaydet('son_genel_kurul', v).then(function () { P.toast('Kaydedildi', 'Son genel kurul: ' + tarihYaz(v)); }); }
    else if (is === 'gk-aralik') {
      formKoy(b.closest('p'), '<form class="ar-card ar-ic-form" novalidate><label class="m-l">Tüzüğe göre olağan genel kurul kaç yılda bir?<select name="n">' +
        [1, 2, 3].map(function (n) { return '<option value="' + n + '"' + (+(V.ayar.genel_kurul_yil || 3) === n ? ' selected' : '') + '>' + n + ' yılda bir</option>'; }).join('') + '</select></label>' +
        '<div class="ed-bar"><button type="button" class="ed-btn green" data-ar="gk-aralik-kaydet">' + ic('check') + 'Kaydet</button><button type="button" class="ed-btn" data-ar="form-kapat">Vazgeç</button></div></form>');
    }
    else if (is === 'gk-aralik-kaydet') { var n = b.closest('form').elements.n.value; ayarKaydet('genel_kurul_yil', n === '3' ? '' : n); }
    else if (is === 'h-yeni') { var hf = $('arHForm'); formKoy(hf, hForm()); }
    else if (is === 'h-duzenle') { var hh = V.hatirlatmalar.filter(function (q) { return q.id === id; })[0]; formKoy(b.closest('.ar-card'), hForm(hh)); }
    else if (is === 'h-tamam' || is === 'h-geri') {
      var h = V.hatirlatmalar.filter(function (q) { return q.id === id; })[0]; if (!h) return;
      var yillik = is === 'h-tamam' && h.tekrar === 'yillik';
      rpc('arsiv_hatirlatma_kaydet', { kayit: h.id, baslik: h.baslik, tarih: yillik ? yilEkle(h.tarih, 1) : h.tarih, aciklama: h.aciklama, tekrar: h.tekrar, tamam: is === 'h-tamam' && !yillik })
        .then(function () { P.toast(yillik ? 'Gelecek yıla ertelendi' : is === 'h-tamam' ? 'Tamamlandı' : 'Geri alındı', ''); yenile(); }, function () {});
    }
    else if (is === 'h-sil') P.dialog('Hatırlatma silinsin mi?', '', 'Evet, sil', { danger: true }).then(function (ok) { if (ok) rpc('arsiv_hatirlatma_sil', { kayit: id }).then(yenile, function () {}); });
    else if (is === 'defter-duzenle') { var d = V.defterler.filter(function (q) { return q.id === id; })[0]; formKoy(b.closest('.ar-card'), defterForm(d)); }
    else if (is === 'defter-yeni') formKoy(b, defterForm());
    else if (is === 'defter-sil') P.dialog('Defter listeden silinsin mi?', 'Yalnız bu listedeki kayıt silinir; yüklenen belgeler kalır.', 'Evet, sil', { danger: true }).then(function (ok) { if (ok) rpc('arsiv_defter_sil', { kayit: id }).then(yenile, function () {}); });
    else if (is === 'bl-yeni') formKoy($('arBlForm'), blForm());
    else if (is === 'bl-duzenle') formKoy(b.closest('.ar-card'), blForm(bolum(id)));
    else if (is === 'bl-sil') { var s = bolum(id); P.dialog('Bölüm silinsin mi?', '"' + (s ? s.ad : '') + '" bölümü silinecek (içinde belge yok).', 'Evet, sil', { danger: true }).then(function (ok) { if (ok) rpc('arsiv_bolum_sil', { kayit: id }).then(yenile, function () {}); }); }
    else if (is === 'bl-yukari' || is === 'bl-asagi') rpc('arsiv_bolum_tasi', { kayit: id, yon: is === 'bl-yukari' ? -1 : 1 }, 'Taşınıyor…').then(yenile, function () {});
  }, true);

  window.CD_ARSIV = { after: after };
})();
