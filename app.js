/* Çeşnigir-Der · Tasarım 3
   Sayfalar: Ana Sayfa, Duyurular (ve ayrıntı), Etkinlikler, Sizden Gelenler (forum), Fotoğraflar, Market, Esnaf Rehberi, Gezilecek Yerler, Tarihimiz, Hakkımızda (iletişim bilgileri dahil).
   İçerik data/ klasöründen okunur; yönetim panelinden değişir. */

/* Ziyaretçi sayacı (GoatCounter): istatistikler https://cesnifirder.goatcounter.com
   Yalnız gerçek adreste (cesnigirder.org) sayar; bilgisayarda denerken saymaz. Panel (yonetim/) sayılmaz. */
(function () {
  if (!/(^|\.)cesnigirder\.org$/.test(location.hostname) || window.CD_EDIT) return;
  // Site sayfaları #/duyuru/… gibi adreslerle açılıyor; sayaçta her kayıt ayrı görünsün
  function yol() { return location.pathname + (location.hash.indexOf('#/uye') === 0 ? '#/uye' : location.hash.indexOf('#/') === 0 ? location.hash : ''); }   // üye sayfasında kiminle yazışıldığı sayaca gitmez
  // Kısa paylaşım bağlantısından (/d/…, /e/…, /i/…) gelen ziyareti ayrıca belirt
  var kaynak = /\/\/(www\.)?cesnigirder\.org\/[deir]\//.test(document.referrer) ? 'Paylaşılan bağlantı (WhatsApp/Facebook)' : undefined;
  window.goatcounter = { path: yol, referrer: kaynak };
  var son = yol();
  window.addEventListener('hashchange', function () {
    var p = yol();
    if (p === son || !window.goatcounter.count) return;
    son = p;
    window.goatcounter.count({ path: p, referrer: location.origin + '/' });
  });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://cesnifirder.goatcounter.com/count');
  document.head.appendChild(s);
})();

(function () {
  'use strict';
  var C = window.CD, esc = C.esc;
  // hazır ilan kartının stili (ortak.js ILAN_CSS): sitede ve panelin önizlemesinde aynı
  (function () { var st = document.createElement('style'); st.textContent = C.ILAN_CSS; document.head.appendChild(st); })();
  // B: sitenin köküne giden yol. Ana adreste boş; arama motorları için üretilen sayfalarda (hakkimizda/, p/…html) '../'.
  var B = window.CD_BASE || '';
  // Yazı tipleri (fonts/, yalnız Türkçe ve İngilizce harfler, 2 küçük dosya): kod indikten sonra istenir, sayfanın açılmasını bekletmez
  (function () {
    if (document.getElementById('yaziTipi')) return;
    var st = document.createElement('style'); st.id = 'yaziTipi';
    st.textContent = '@font-face{font-family:Merriweather;font-style:normal;font-weight:700 900;font-display:swap;src:url(' + B + 'fonts/merriweather-700-tr.woff2) format("woff2")}' +
      '@font-face{font-family:"Source Sans 3";font-style:normal;font-weight:400 700;font-display:swap;src:url(' + B + 'fonts/sourcesans3-tr.woff2) format("woff2")}';
    document.head.appendChild(st);
  })();
  var MAP = 'https://maps.app.goo.gl/WZUFDn7iB7aiHGTf8';
  var data = null;
  // Düzenleme modu (yonetim/): yonetim/duzen.js bu nesneyi tanımlar; ziyaretçi sitesinde yoktur
  var E = window.CD_EDIT || null;
  // Market ziyaretçiye kapalıyken (ortak.js MARKET_GOSTER) yalnız yönetim panelinde görünür; ilanlar orada yönetilmeye devam eder
  var MARKET = !!(C.MARKET_GOSTER || E);
  var main = document.getElementById('icerik');
  /* Ramazan 2027 (Serhat, 1 Ocak 2027): Ramazan Köşesi (#/ramazan), ana sayfadaki iftar şeridi ve tepedeki hilal süsü 3 Şubat'ta
     (Ramazan'dan 5 gün önce) kendiliğinden açılır, 8 Mart gece yarısı kapanır. Kod ramazan.js'te; yalnız bu günlerde iner.
     Önceden bakmak: cesnigirder.org/?ramazan=2027-02-20T17:30 */
  var RMZ = E ? null : (function () {
    var m = /[?&]ramazan=(\d{4}-\d\d-\d\d)(?:T(\d\d):(\d\d))?/.exec(location.search), kay = m ? Date.parse(m[1] + 'T' + (m[2] || '12') + ':' + (m[3] || '00') + ':00+03:00') - Date.now() : 0;
    var g = new Date(Date.now() + (kay || 0) + 3 * 36e5).toISOString().slice(0, 10);
    return g >= '2027-02-03' && g <= '2027-03-08' ? { kay: kay || 0, on: !!m, load: load } : null;
  })();
  function ramazanAc() {
    if (window.CD_RAMAZAN) { window.CD_RAMAZAN(RMZ); return; }
    if ($('ramazanJs')) return;
    var s = document.createElement('script'); s.id = 'ramazanJs'; s.src = B + 'ramazan.js?v=1'; s.onload = function () { window.CD_RAMAZAN(RMZ); }; document.head.appendChild(s);
  }
  var pos = {}, curHash = location.hash, tapped = false, ilkAcilis = true;   // sayfaların kaydırma yeri (geri dönünce kaldığı yerden)

  function $(id) { return document.getElementById(id); }
  function icon(n) { return '<svg aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function img(p) { return E ? E.img(p) : C.imgSrc(p, B); }
  // Telefon için küçük kopya (images/kucuk/…, araclar/kucuk-fotolar.py üretir). Kopya yoksa tarayıcı büyük fotoğrafa döner.
  function kucuk(src) {
    if (E || !src || /^(https?:|data:|blob:)/i.test(src)) return '';
    var m = /^(.*?)images\/(?!kucuk\/)([^?#]+\.jpe?g)(\?.*)?$/i.exec(src);
    return m ? m[1] + 'images/kucuk/' + m[2] : '';
  }
  var KDON = ' onerror="this.onerror=null;this.removeAttribute(\'srcset\');this.src=this.getAttribute(\'data-tam\')"';
  // kartlar ve listeler: yalnız küçük kopya (dokununca büyük hâli açılır)
  function kSrc(src) { var k = kucuk(src); return k ? 'src="' + esc(k) + '" data-tam="' + esc(src) + '"' + KDON : 'src="' + esc(src) + '"'; }
  /* Izgaradaki küçük kareler (fotoğraf ızgarası, ana sayfa şeridi, arama sonucu, ilanın ek fotoğrafları) için mini kopya:
     images/kucuk/mini/… (en uzun kenar 400 piksel, araclar/kucuk-fotolar.py üretir). 100-170 piksellik bir kareye 800'lük kopya
     indirmek boşa veriydi: Fotoğraflar sayfası telefonda 1,4 MB yerine yaklaşık 0,4 MB fotoğrafla açılır.
     "sizes" kutunun ekrandaki genişliğini söyler; tarayıcı telefonda ve sıradan ekranda mini kopyayı, çok keskin geniş ekranda 800'lüğü seçer.
     Mini kopya henüz yoksa 800'lük, o da yoksa büyük fotoğraf gösterilir. */
  var MDON = ' onerror="if(this.hasAttribute(\'srcset\')){this.removeAttribute(\'srcset\')}else{this.onerror=null;this.src=this.getAttribute(\'data-tam\')}"';
  function kMini(src, sizes) {
    var k = kucuk(src);
    return k ? 'src="' + esc(k) + '" srcset="' + esc(k.replace('images/kucuk/', 'images/kucuk/mini/')) + ' 400w, ' + esc(k) + ' 800w" sizes="' + sizes + '" data-tam="' + esc(src) + '"' + MDON : 'src="' + esc(src) + '"';
  }
  var KARE = '130px';   // 60-130 piksellik kareler: her ekranda mini kopya yeter
  var KART = '(max-width:640px) 100vw, 360px';   // Market, Esnaf Rehberi ve Gezilecek Yerler kartları: telefonda tam genişlik, geniş ekranda üç sütun
  // sayfa genişliğindeki fotoğraflar: dar telefonda küçük kopya, geniş ve keskin ekranda büyük hâli
  // (Telefonların çoğunda ekran 3 kat keskin: "100vw" denince tarayıcı 390 × 3 = 1170 piksel isteyip küçük kopyayı
  // (800) atlıyor, hep büyük dosyayı indiriyordu. 600 pikselden dar ekranda genişlik yarım söylenir: 800'lük kopya
  // iner, o da ekranın 2 katı keskinliğinde, fark görünmez. Tarihimiz sayfası telefonda 690 KB yerine 286 KB.)
  function kSet(src) {
    var k = kucuk(src);
    return k ? 'src="' + esc(src) + '" srcset="' + esc(k) + ' 800w, ' + esc(src) + ' 1600w" sizes="(max-width:600px) 50vw, (max-width:820px) 100vw, 760px" data-tam="' + esc(src) + '"' + KDON : 'src="' + esc(src) + '"';
  }
  function load(name, fb) {
    if (E) return E.load(name, fb);
    function al() {
      return fetch(B + 'data/' + name + '.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .catch(function () { return fb; });
    }
    // sayfanın başında (index.html, onVeri) önceden istenmiş veri varsa o kullanılır; olmadıysa buradan istenir
    var on = window.CD_ON && window.CD_ON[name];
    if (!on) return al();
    delete window.CD_ON[name];
    return on.then(function (r) { if (!r || !r.ok) throw 0; return r.json(); }).catch(al);
  }
  function pid(p) { return C.shareId('d', p); }
  function isTarih(p) { return p.tur === 'Tarihten'; }
  // Tarihten yazılarda öne çıkan tarih olayın tarihidir; yayın tarihi ikinci planda kalır
  function dateSpan(p, uzun) {
    return isTarih(p) && p.olay_tarihi ? '<span class="olay">' + esc(p.olay_tarihi) + '</span>' : '<span>' + esc(C.longDate(p.tarih, uzun)) + '</span>';
  }
  function excerpt(t, n) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
  }
  function band(title, sub) {
    return '<div class="page-band"><div class="container"><div class="crumb"><a href="#/">Ana Sayfa</a> › ' + esc(title) + '</div>' +
      '<h1>' + esc(title) + '</h1>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div></div>';
  }
  /* Başkan ve yardımcısı: alt alta, her ismin yanında aranabilir numarası. rows: <li> satırları (unvanlı), people: yalnız isimler */
  function person(ad, no) {
    var tel = C.telHref(no);
    return '<div class="kisi"><b>' + esc(ad || '') + '</b>' +
      (no ? (tel ? '<a href="tel:' + esc(tel) + '">' + esc(no) + '</a>' : '<span>' + esc(no) + '</span>') : '') + '</div>';
  }
  // noTel: yalnız isimler (Hakkımızda)
  function peopleRows(d, noTel) {
    return (d.baskan ? '<li><span>Dernek Başkanı</span>' + person(d.baskan, noTel ? '' : d.telefon) + '</li>' : (!noTel && d.telefon ? '<li><span>Dernek Başkanı</span>' + person('', d.telefon) + '</li>' : '')) +
      (d.baskan2 ? '<li><span>Başkan Yardımcısı</span>' + person(d.baskan2, noTel ? '' : d.telefon2) + '</li>' : (!noTel && d.telefon2 ? '<li><span>Başkan Yardımcısı</span>' + person('', d.telefon2) + '</li>' : ''));
  }
  /* Derneğin Instagram hesabı (panelde Dernek Bilgileri > Instagram adresi). "instagram.com/x", "@x" ya da tam adres yazılabilir. */
  /* İletişim satırlarının simgeleri (sayfanın altı): hepsi aynı boyda, aynı çizgiyle */
  function svgI(body, fill) { return '<svg class="f-i" aria-hidden="true" viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="' + (fill ? 'none' : 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>'; }
  var FI = {
    harita: svgI('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    instagram: svgI('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>'),
    facebook: svgI('<path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.3-1.5 1.6-1.5h1.7V4.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.3H7.7V14h2.7v8h3.1Z"/>', true),
    mesaj: svgI('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    telefon: svgI('<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>')
  };
  /* Derneğin Instagram hesabı (panelde Dernek Bilgileri > Instagram adresi). "instagram.com/x", "@x" ya da tam adres yazılabilir. */
  function instagram(d) {
    var t = String(d.instagram || '').trim().replace(/^@/, '').replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '');
    return /^[\w.]{2,30}$/.test(t) ? { url: 'https://www.instagram.com/' + t + '/', ad: '@' + t } : null;
  }
  /* Derneğin Facebook adresi (sayfa ya da grup; panelde Dernek Bilgileri > Facebook adresi) */
  function facebook(d) {
    var t = String(d.facebook || '').trim();
    if (t && !/^https?:\/\//i.test(t)) t = 'https://' + t;
    return /^https:\/\/([\w-]+\.)?(facebook\.com|fb\.com|fb\.me)\/[^\s"<>]*$/i.test(t) ? t : '';
  }
  function people(d) {
    return ((d.baskan || d.telefon) ? person(d.baskan, d.telefon) : '') + ((d.baskan2 || d.telefon2) ? person(d.baskan2, d.telefon2) : '');
  }
  // Düzenleme modunda kaydın hangi listede kaçıncı olduğunu işaretler (düzenle / sil düğmeleri için)
  // Duyurular dosyadaki sırayla (en son eklenen en üstte) gösterilir; "sabit": "Evet" olanlar (panelde "En üstte sabit dursun mu?") her zaman en üstte kalır
  function duyuruSirali() {
    // Günü gelmemiş (zamanlı) duyuru panelde bu listeye karışmaz, İçerik > Zamanlı sekmesinde durur (pageZamanli; Serhat, 2 Ocak 2027).
    // Yalnız listeden çıkarılır; data.duyurular'dan silinmez, çünkü panel kayıtları dosyadaki sırasıyla düzenler.
    var d = (data.duyurular || []).filter(function (p) { return !C.ileriTarihli(p); });
    var sabit = function (p) { return p.sabit === 'Evet' || p.sabit === true; };
    var l = d.filter(function (p) { return !sabit(p); });
    // zamanlı duyuru (önceden girilip ileri tarihe kurulan) kendisinden yeni tarihli son kaydın hemen altına girer: yayın günü en üsttedir, sonra yeni kayıtlar geldikçe iner.
    // İlk eski kayıtta durulmaz: elle yukarı taşınan eski tarihli duyuru (ör. Atatürk 1919) zamanlıları hep en üstte tutuyordu.
    l.filter(function (p) { return p.zamanli; }).forEach(function (z) {
      l.splice(l.indexOf(z), 1);
      var t = C.normIso(z.tarih), i = l.length;
      while (i > 0 && (C.normIso(l[i - 1].tarih) || '') <= t) i--;
      l.splice(i, 0, z);
    });
    return d.filter(sabit).concat(l);
  }
  function ek(col, i) { return E && i >= 0 ? ' data-ek="' + col + '" data-ix="' + i + '"' : ''; }
  function ed(what) { return E ? ' data-ed="' + what + '"' : ''; }
  /* ---------- parçalar ---------- */
  function ilanli(p) { return C.ilanVar(p.tur) && p.ilan && (p.ilan.ad || p.ilan.konu); }
  function newsCard(p, kisa) {
    var src = img(p.foto);
    // hazır ilanın görseli henüz çizilmediyse (foto images/ilan/ altında değil; ör. eski stok vefat.jpg) ana sayfa listesinde ilanın kendi şablonu görünür
    if (ilanli(p) && kisa && !/^images\/ilan\//.test(p.foto || '')) src = img('images/ilan/sablon-' + C.slug(p.tur) + '.jpg');
    // hazır ilan (vefat, toplantı, mevlit): listede de fotoğraf yerine ilanın kendisi (ortak.js ilanKart) küçük hâliyle görünür.
    // kisa: ana sayfanın sıkışık listesi (telefonda küçük resim solda, başlık sağda); orada ilan yerine fotoğrafı ya da amblem görünür
    var gorsel = ilanli(p) && !kisa ? '<div class="news-img ilan"><div class="ni-ilan">' + C.ilanKart(p.tur, p.ilan, { kok: B }) + '</div></div>' :
      '<div class="news-img' + (src || kisa ? '' : ' noimg') + '">' + (src ? '<img ' + kMini(src, kisa ? '(max-width:640px) 120px, 220px' : '(max-width:640px) 100vw, 220px') + ' alt="" loading="lazy">' : '<img class="ph" src="' + B + 'images/logo-160.png" alt="">') + '</div>';
    return '<a class="news' + (isTarih(p) ? ' tarih' : '') + '" href="#/duyuru/' + esc(pid(p)) + '" data-yc="duyuru:' + esc(pid(p)) + '"' + ek('duyurular', data.duyurular.indexOf(p)) + '>' + gorsel +
      '<div class="news-body"><div class="news-meta">' + (p.tur ? '<span class="' + C.badgeClass(p.tur) + '">' + esc(p.tur) + '</span>' : '') +
      (E && C.ileriTarihli(p) ? '<span class="badge" style="background:#FFF1C2;color:#6A4B16">Yayın: ' + esc(C.longDate(p.tarih, true)) + (p.yayin_saat ? ', saat ' + esc(p.yayin_saat) : '') + '</span>' : dateSpan(p)) + '</div>' +
      '<h3>' + esc(p.baslik) + '</h3>' + (p.metin ? '<p>' + esc(excerpt(p.metin, 150)) + '</p>' : '') +
      '<span class="read">Devamını oku ›</span></div></a>';
  }

  /* Hazır ilanla girilen Toplantı ve Mevlit duyuruları ve günü yazılmış Düğün/Nişan duyuruları takvimde de görünür (Serhat, 2 ve 8 Aralık 2026). Tek kaynak duyurudur:
     takvime ayrıca kayıt yazılmaz; duyuru düzenlenince ya da silinince takvim de değişir. Satıra dokunan duyurunun sayfasına gider.
     Vefat (cenaze) takvime girmez. */
  var TAKVIME_ILAN = ['Toplantı', 'Mevlit'];
  function ilanEtkinlikleri() {
    var out = [];
    data.duyurular.forEach(function (d, dx) {
      var c = d.ilan, iso = c && C.normIso(c.tarih);
      if ((d.tur === 'Düğün' || d.tur === 'Nişan') && C.normIso(d.gun)) {   // düğün/nişan duyurusu: panelde "Düğün / nişan günü" doldurulduysa
        out.push({ iso: C.normIso(d.gun), ad: d.baslik, tur: d.tur, saat: d.saat, yer: d.yer, foto: d.foto, id: pid(d), duyuru: true, koy: true, dx: dx });
        return;
      }
      if (!iso || TAKVIME_ILAN.indexOf(d.tur) < 0) return;
      var ad = d.tur === 'Toplantı' ? 'Toplantı: ' + (c.konu || '') : (c.cins === 'Merhume' ? 'Merhume ' : 'Merhum ') + (c.ad || '') + ' için mevlit';
      out.push({ iso: iso, ad: ad, tur: d.tur, saat: c.saat, yer: c.yer, foto: d.foto, id: pid(d), duyuru: true, koy: true, dx: dx });
    });
    return out;
  }
  // Resmî, millî, dinî ve özel günler (data/resmi-gunler.json; açılımı ortak.js resmiYil). Köy etkinliklerinden ayrı görünür:
  // gri satır, türünü söyleyen küçük etiket (Dinî gün, Millî gün…), fotoğraf ve paylaş düğmesi yok.
  var RESMI_ETIKET = { dini: 'Dinî gün', milli: 'Millî gün', resmi: 'Resmî gün', ozel: 'Özel gün' };
  function resmiSatir(e) { return { iso: e.iso, ad: e.ad, tur: RESMI_ETIKET[e.tur] || '', koy: false }; }
  function upcoming(days) {
    var today = C.todayIso(), end = C.addDays(today, days), out = ilanEtkinlikleri().filter(function (e) { return e.iso >= today; });
    data.etkinlikler.forEach(function (e, ix) {
      var iso = C.normIso(e.tarih);
      if (iso && iso >= today) out.push({ iso: iso, ad: e.ad, tur: e.tur, saat: e.saat, yer: e.yer, foto: e.foto, id: eid(e), koy: true, ix: ix });
    });
    var y0 = +today.slice(0, 4);
    [y0, y0 + 1].forEach(function (y) {
      C.resmiYil(data.resmi, y).forEach(function (e) { if (e.iso >= today && e.iso <= end) out.push(resmiSatir(e)); });
    });
    return out.sort(function (a, b) { return a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : (a.koy ? -1 : 1); });
  }


  // Etkinliğin kendi adresi: #/etkinlik/2026-11-29-ali-ayse
  function eid(e) { return (C.normIso(e.tarih) || 'x') + '-' + (C.slug(e.ad).slice(0, 50) || 'etkinlik'); }
  function iid(x) { return (C.normIso(x.tarih) || 'x') + '-' + (C.slug(x.baslik).slice(0, 50) || 'ilan'); }
  function rid(x) { return C.shareId('r', x); }
  function upper(t) { return String(t || '').toLocaleUpperCase('tr'); }

  /* Paylaşım: WhatsApp düğmesi (Facebook düğmesi Serhat'ın isteğiyle kaldırıldı, 1 Ocak 2027; panelde "Facebook grubu" düğmesi durur).
     Bağlantı doğrudan o etkinliğe, ilana ya da duyuruya gider; eski ?e=, ?i=, ?d= adreslerini openShared() açar.
     o: { key: 'e'|'i'|'d', id, tur, title, det, photo }  ·  big: ayrıntı sayfasındaki büyük düğmeler */
  // Kısa bağlantı (…/d/k3f9xa): kodu kaydın adresinden ve fotoğrafından hesaplanır (bkz. ortak.js shortCode)
  function shareUrl(o) {
    var base = new URL(B || './', location.href.split(/[?#]/)[0]).href;
    return base + o.key + '/' + C.shortCode(o.key, o.id, o.photo);
  }
  function shareButtons(o, big) {
    var url = shareUrl(o), text = (o.tur ? upper(o.tur) + ': ' : '') + (o.title || '') + (o.det ? '\n' + o.det : '') + '\n' + url;
    var wa = '<a class="' + (big ? 'btn btn-green' : 's-wa') + '" href="https://wa.me/?text=' + encodeURIComponent(text) + '" target="_blank" rel="noopener"' +
      (o.photo ? ' data-share-photo="' + esc(o.photo) + '" data-share-text="' + esc(text) + '"' : '') + '>' + icon('wa') + (big ? 'WhatsApp\'ta paylaş' : 'WhatsApp') + '</a>';
    return big ? wa : '<div class="share"><span>Paylaş:</span>' + wa + '</div>';
  }
  function evShare(e, det) { return { key: e.duyuru ? 'd' : 'e', id: e.id, tur: e.tur, title: e.ad, det: C.longDate(e.iso, true) + (det ? ' · ' + det : ''), photo: img(e.foto) }; }
  // Köy etkinliğinin fotoğrafı ve paylaş düğmeleri (resmî günlerde yok)
  function evExtras(e, det) {
    if (!e.koy) return '';
    var src = img(e.foto);
    return (src ? '<button type="button" class="ev-photo" data-photo="' + esc(src) + '" data-cap="' + esc(e.ad) + '" aria-label="Fotoğrafı büyüt">' +
      '<img ' + kSrc(src) + ' alt="' + esc(e.ad) + '" loading="lazy"></button>' : '') + shareButtons(evShare(e, det));
  }

  // sade: ana sayfadaki kısa listede fotoğraf ve paylaş düğmeleri çıkmaz (etkinliğin sayfasında ve takvimde günü seçince görünür)
  function evRowSade(e) { return evRow(e, 0, true); }
  function evRow(e, _i, sade, anchor) {
    var p = C.parts(e.iso), until = C.untilText(e.iso), det = [e.saat, e.yer].filter(Boolean).join(' · ');
    return '<div' + (anchor ? ' id="gun-' + esc(e.iso) + '"' : '') + ' class="ev' + (e.koy ? ' koy' : ' official') + '"' + (e.duyuru ? ek('duyurular', e.dx) : e.koy ? ek('etkinlikler', e.ix) + ' data-yc="etkinlik:' + esc(e.id) + '"' : '') + '><div class="ev-date" aria-hidden="true"><span>' + C.AY_KISA[p.m] + '</span><b>' + p.d +
      '</b><small>' + C.GUN[p.wd] + '</small></div><div class="ev-info">' + (until ? '<div class="ev-when">' + esc(until) + '</div>' : '') +
      (e.tur ? '<span class="' + C.badgeClass(e.tur) + '">' + esc(e.tur) + '</span> ' : '') +
      (e.koy ? '<a class="ev-link" href="#/' + (e.duyuru ? 'duyuru' : 'etkinlik') + '/' + esc(e.id) + '"><b>' + esc(e.ad) + '</b></a>' : '<b>' + esc(e.ad) + '</b>') +
      '<div class="muted">' + esc(C.longDate(e.iso, true)) + (det ? ' · ' + esc(det) : '') + '</div>' + (sade === true ? '' : evExtras(e, det)) + '</div></div>';
  }

  /* Fotoğraflar iki bölümdür: "kategori": "koy" (Köyümüzden) ya da "dernek" (Derneğimizden). Kategorisi yazmayan fotoğraf Köyümüzden sayılır. */
  var FOTO_KAT = { koy: ['Köyümüzden Fotoğraflar', 'Köyümüzden'], dernek: ['Derneğimizden Fotoğraflar', 'Derneğimizden'] };
  // alt yazısı: açıklama; köyün adı geçmiyorsa yeri eklenir (arama motorları ve ekran okuyucular için)
  function fAlt(x) { var a = x.aciklama || 'Köprüköy\'den bir fotoğraf'; return /Köprüköy/.test(a) ? a : a.replace(/\.?$/, '.') + ' Köprüköy, Keskin (Kırıkkale).'; }
  function fKat(x) { return x && x.kategori === 'dernek' ? 'dernek' : 'koy'; }
  // kat verilirse büyütülen fotoğrafın oklarla gezilmesi o bölümün fotoğraflarıyla sınırlı kalır (data-gk)
  // Bölüm sayfasında ziyaretçiye önce GAL_ILK fotoğraf görünür, kalanı "Daha fazla fotoğraf" ile açılır:
  // telefonda sayfa ilk açılışta onlarca fotoğrafı birden indirmesin (mobil veri, yavaş bağlantı). Panelde hepsi görünür.
  var GAL_ILK = 12;
  function galleryGrid(list, cls, kat) {
    var kisa = kat && !E && list.length > GAL_ILK + 4;
    // karenin ekrandaki genişliği (site.css .gal): şerit telefonda 3, geniş ekranda 6 sütun; ızgara telefonda 2, geniş ekranda 4 sütun
    var boy = cls === 'strip' ? '(max-width:760px) 20vw, 190px' : '(max-width:760px) 30vw, (max-width:1180px) 190px, 280px';
    return '<div class="gal ' + (cls || '') + '"' + (kat ? ' data-gk="' + kat + '"' : '') + ed('galeri') + '>' + list.map(function (x, n) {
      var i = data.galeri.indexOf(x);
      return '<button type="button"' + (kisa && n >= GAL_ILK ? ' hidden' : '') + ' data-gal="' + i + '" data-yc="foto:' + esc(fKey(x)) + '" aria-label="Fotoğrafı büyüt: ' + esc(x.aciklama) + '"><img ' + kMini(img(x.foto), boy) + ' alt="' + esc(fAlt(x)) + '" loading="lazy"></button>';
    }).join('') + '</div>' +
      (kisa ? '<p class="gal-daha"><button type="button" class="btn btn-light" data-gal-daha>Daha fazla fotoğraf göster (' + (list.length - GAL_ILK) + ')</button></p>' : '');
  }

  /* ---------- Videolar ----------
     data/videolar.json: { baslik, link, aciklama, foto, tarih }. Video siteye yüklenmez, bağlantısı yazılır (YouTube, Instagram, Facebook…).
     YouTube videosunda yalnız küçük resmi iner (i.ytimg.com); oynatıcı ancak dokununca yüklenir, sayfa telefonda hızlı açılır.
     Başka sitelerin videosu (kapak fotoğrafı varsa onunla) kendi sitesinde açılır. En son eklenen en üstte. */
  var OYNAT = '<span class="vid-oynat" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>';
  function vSite(u) {
    var h = ''; try { h = new URL(C.linkUrl(u) || 'https://' + u).hostname.replace(/^(www\.|m\.)/, ''); } catch (e) { return ''; }
    return /instagram\.com$/.test(h) ? 'Instagram\'da izle' : /(facebook\.com|fb\.watch)$/.test(h) ? 'Facebook\'ta izle' : /tiktok\.com$/.test(h) ? 'TikTok\'ta izle' : /youtu/.test(h) ? 'YouTube\'da izle' : 'Videoyu aç';
  }
  // Facebook video bağlantısı (facebook.com/.../videos/..., watch, reel; fb.watch) ise Facebook oynatıcısına verilecek adres, değilse ''.
  // Kısa paylaşım bağlantısı (facebook.com/share/v/…) oynatıcıda açılacağı belli olmadığından eskisi gibi Facebook'ta açılır.
  function fbVideo(u) {
    var url; try { url = new URL(C.linkUrl(u) || 'https://' + u); } catch (e) { return ''; }
    var h = url.hostname.replace(/^(www\.|m\.|web\.)/, '');
    if (h === 'fb.watch') return 'https://fb.watch' + url.pathname;
    if (h !== 'facebook.com' || !/\/(videos|reel|watch)\b/.test(url.pathname)) return '';
    return 'https://www.facebook.com' + url.pathname + (url.pathname === '/watch/' || url.pathname === '/watch' ? url.search : '');
  }
  function videoCard(x) {
    var i = data.videolar.indexOf(x), id = C.ytId(x.link), fb = id ? '' : fbVideo(x.link), kapak = img(x.foto), ad = x.baslik || 'Köprüköy\'den bir video', ic;
    // Facebook videosu da sitede oynar: önce yalnız kapak (ya da düz zemin) görünür, Facebook oynatıcısı ancak dokununca yüklenir
    if (fb) ic = '<button type="button" class="vid-ekran' + (kapak ? '' : ' bos') + '" data-fbv="' + esc(fb) + '" aria-label="Videoyu oynat: ' + esc(ad) + '">' +
      (kapak ? '<img ' + kSrc(kapak) + ' alt="' + esc(ad) + '" loading="lazy">' : '') + OYNAT + '<span class="vid-site">Facebook videosu · oynatmak için dokunun</span></button>';
    else if (id) ic = '<button type="button" class="vid-ekran" data-yt="' + esc(id) + '" aria-label="Videoyu oynat: ' + esc(ad) + '">' +
      '<img src="' + esc(kapak || 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg') + '" alt="' + esc(ad) + '" loading="lazy" width="480" height="360">' + OYNAT + '</button>';
    else ic = '<a class="vid-ekran' + (kapak ? '' : ' bos') + '" href="' + esc(C.linkUrl(x.link) || '#') + '" target="_blank" rel="noopener" aria-label="Videoyu aç: ' + esc(ad) + '">' +
      (kapak ? '<img ' + kSrc(kapak) + ' alt="' + esc(ad) + '" loading="lazy">' : '') + OYNAT + '<span class="vid-site">' + esc(vSite(x.link) || 'Videoyu aç') + '</span></a>';
    return '<div class="vid"' + ek('videolar', i) + '>' + ic + '<div class="vid-yazi box-pad"><h3>' + esc(ad) + '</h3>' +
      (x.aciklama ? '<p>' + esc(x.aciklama) + '</p>' : '') +
      ((x.tarih || x.gonderen) ? '<small class="muted">' + [x.tarih ? esc(C.longDate(x.tarih)) : '', x.gonderen ? 'Gönderen: ' + esc(x.gonderen) : ''].filter(Boolean).join(' · ') + '</small>' : '') + '</div></div>';
  }
  function videoList(list) { return '<div class="vids">' + list.map(videoCard).join('') + '</div>'; }
  // dokununca küçük resmin yerine YouTube oynatıcısı gelir ve çalmaya başlar
  function vOynat(b) {
    var id = b.getAttribute('data-yt'), w = document.createElement('div');
    w.className = 'vid-ekran oynuyor';
    w.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&playsinline=1&rel=0" title="' + esc(b.getAttribute('aria-label').replace(/^Videoyu oynat: /, '')) + '" ' +
      'allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    b.parentNode.replaceChild(w, b);
  }
  // Facebook videosu: dokununca Facebook'un kendi oynatıcısı gelir. Altına "Facebook'ta aç" bağlantısı konur (oynatıcı açılmazsa diye).
  function fbOynat(b) {
    var href = b.getAttribute('data-fbv'), w = document.createElement('div');
    w.className = 'vid-ekran oynuyor';
    w.innerHTML = '<iframe src="https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(href) + '&show_text=false&autoplay=true&width=560" title="' + esc(b.getAttribute('aria-label').replace(/^Videoyu oynat: /, '')) + '" ' +
      'allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen" allowfullscreen scrolling="no"></iframe>';
    b.parentNode.replaceChild(w, b);
    var a = document.createElement('a');
    a.className = 'vid-dis'; a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Açılmazsa Facebook\'ta izleyin';
    w.parentNode.insertBefore(a, w.nextSibling);
  }

  /* ---------- Ziyaretçinin video göndermesi ----------
     Videolar sekmesindeki "Video gönderin" formu: ziyaretçi bir videonun bağlantısını (YouTube, Instagram, Facebook, TikTok), adını ve kendi adını yazar.
     Video dosyası alınmaz. İstek video_istekleri tablosunda bekler (kurulum: araclar/supabase-video.sql); yönetici panelde onaylayınca
     data/videolar.json'a yazılır (yonetim/duzen.js: videoYayinla). Tablo henüz kurulmadıysa form hiç gösterilmez. */
  var vVar = null;   // null: henüz bakılmadı · true: istek alınabiliyor · false: kurulum yok
  var VIDEO_I = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3V9Z"/></svg>';
  /* ---------- Sorumluluk notları ve gönderim onayı ----------
     Ziyaretçi formlarında işaretlenmesi zorunlu bir onay kutusu; Market ve Esnaf Rehberi'nde kısa sorumluluk notu.
     Metinlerin hepsi tek yerde (avukata gösterilebilsin diye): /mnt/project-files/sorumluluk/sorumluluk-metinleri.md */
  var KALDIR = 'Yayınlanan bir içeriğin kaldırılmasını isterseniz <a href="#/bize-ulasin">bize yazın</a>.';
  var ONAY_H = 'Göndermek için lütfen onay kutusunu işaretleyin.';
  var ONAY = {
    ilan: ['Adınız, telefonunuz, ilan yazısı ve fotoğraflar onaylandıktan sonra sitede herkese açık yayınlanır.',
      'Bilgilerin ve fotoğrafların bana ait olduğunu ya da paylaşma iznim olduğunu, başkasına ait telefon numarası ya da fotoğraf göndermediğimi onaylıyorum.'],
    rehber: ['İşletmenin adı, adresi, telefonu ve fotoğraflar onaylandıktan sonra sitede herkese açık yayınlanır.',
      'Bu işletmenin sahibi ya da yetkilisi olduğumu (veya yetkilinin izni olduğunu), bilgilerin doğru olduğunu ve başkasına ait telefon numarası ya da fotoğraf göndermediğimi onaylıyorum.'],
    etkinlik: ['Etkinlik bilgileri ve fotoğraf onaylandıktan sonra takvimde herkese açık görünür. Telefon numaranız yayınlanmaz.',
      'Bilgilerin doğru olduğunu ve fotoğrafı paylaşma iznim olduğunu onaylıyorum.'],
    foto: ['Fotoğraflar ve adınız onaylandıktan sonra sitede herkese açık yayınlanır.',
      'Fotoğrafları kendim çektiğimi ya da paylaşma iznim olduğunu onaylıyorum.'],
    video: ['Video bağlantısı ve adınız onaylandıktan sonra sitede herkese açık yayınlanır.',
      'Videoyu kendim çektiğimi ya da paylaşma iznim olduğunu onaylıyorum.'],
    yazi: ['Yazınız, adınız ve fotoğraflar onaylandıktan sonra sitede herkese açık yayınlanır.',
      'Yazının ve fotoğrafların bana ait olduğunu ya da paylaşma iznim olduğunu, başkasına ait telefon numarası ya da fotoğraf göndermediğimi onaylıyorum.']
  };
  function onayAlan(k) {
    return '<div class="onay"><p class="onay-bilgi">' + ONAY[k][0] + '</p>' +
      '<label class="onay-l"><input type="checkbox" name="onay" value="1"><span>' + ONAY[k][1] + '</span></label>' +
      '<p class="muted small onay-kaldir">' + KALDIR + '</p></div>';
  }
  function onayYok(f) { return f.elements.onay && !f.elements.onay.checked; }
  var SORUMLULUK = {
    pazar: 'İlanlar, ilanı verenlere aittir. Derneğimiz alım satımda taraf ya da aracı değildir; ürünü, fiyatı ve ödemeyi garanti etmez. Anlaşma ve ödeme ilan sahibi ile alıcı arasındadır. Ürünü görmeden para göndermemenizi öneririz.',
    rehber: 'İşletme bilgileri, işletme sahiplerinin verdiği bilgilerdir. Derneğimiz bu işletmelerin ortağı ya da temsilcisi değildir; hizmeti, fiyatı ve ödemeyi garanti etmez. Alışveriş ve ödeme müşteri ile işletme arasındadır.'
  };
  function sorumluluk(k, kisa) {
    return '<p class="sorumluluk">' + (kisa ? '' : '<b>Sorumluluk notu:</b> ') + (kisa ? (k === 'pazar' ? 'İlan, sahibine aittir; derneğimiz alım satımda taraf değildir.' : 'Bilgiler işletme sahibine aittir; derneğimiz alışverişte taraf değildir.') : SORUMLULUK[k]) +
      ' ' + (k === 'rehber' && !kisa ? 'Bilgi yanlışsa ya da kaydın kaldırılmasını istiyorsanız <a href="#/bize-ulasin">bize yazın</a>.' : 'Kaldırılmasını istiyorsanız <a href="#/bize-ulasin">bize yazın</a>.') + '</p>';
  }
  function vForm() {
    return '<form class="m-form" data-v-form novalidate>' +
      '<label class="m-l">Videonun bağlantısı<input name="link" maxlength="300" inputmode="url" autocapitalize="none" autocomplete="off" placeholder="https://youtu.be/…">' +
      '<span class="i-yardim">YouTube, Instagram, Facebook ya da TikTok\'ta videoyu açın, "Paylaş"a dokunun, "Bağlantıyı kopyala" deyin ve buraya yapıştırın.</span></label>' +
      '<label class="m-l">Videoda ne var?<input name="baslik" maxlength="120" placeholder="Örnek: 1990 yılında köy düğünü"></label>' +
      '<label class="m-l">Açıklama<textarea name="aciklama" rows="3" maxlength="500"></textarea><span class="i-yardim">İsterseniz boş bırakın.</span></label>' +
      '<label class="m-l">Adınız ve soyadınız<input name="ad" autocomplete="name" maxlength="60" value="' + esc(mAd()) + '"></label>' +
      '<label class="m-hp" aria-hidden="true">Web sitesi<input name="web" tabindex="-1" autocomplete="off"></label>' + onayAlan('video') +
      '<p class="m-err" role="alert" hidden></p>' +
      '<button type="submit" class="btn">' + VIDEO_I + 'Videoyu gönder</button>' +
      '<p class="muted small m-note">Video dernek yönetimi onayladıktan sonra sitede görünür. Adınız videonun altında yazar. Lütfen yalnız kendi çektiğiniz ya da paylaşmaya izniniz olan videoları gönderin.</p></form>';
  }
  function vCiz() {
    var b = $('vYeni'); if (!b || !vVar) return;
    if (!b.firstChild) b.innerHTML = '<details class="m-new"><summary class="btn">' + VIDEO_I + 'Video gönderin</summary><div class="box box-pad">' + vForm() + '</div></details>';
    b.hidden = false;
  }
  function vHazirla() {
    if (vVar !== null) { vCiz(); return; }
    C.sb('/video_istekleri?select=id&limit=1').then(function () { vVar = true; vCiz(); }, function (e) { if (e && e.status !== 'net') vVar = false; var b = $('vYeni'); if (b) b.hidden = true; });
  }
  // gönderilen bağlantı: başına https:// eklenir; yalnız YouTube, Instagram, Facebook ve TikTok kabul edilir
  function vLink(t) {
    t = String(t || '').trim().replace(/^http:\/\//i, 'https://');
    if (!/^https:\/\//i.test(t)) t = 'https://' + t;
    var u;
    try { u = new URL(t); } catch (e) { return ''; }
    if (u.port || !/(^|\.)(youtube\.com|youtu\.be|instagram\.com|facebook\.com|fb\.watch|tiktok\.com)$/.test(u.hostname)) return '';
    return u.href.length <= 300 ? u.href : '';
  }
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-v-form]');
    if (!f) return;
    e.preventDefault();
    var v = {}, err = f.querySelector('.m-err'), btn = f.querySelector('button[type=submit]');
    ['link', 'baslik', 'aciklama', 'ad', 'web'].forEach(function (n) { v[n] = f.elements[n] ? f.elements[n].value.trim() : ''; });
    function hata(t, n) { err.textContent = t; err.hidden = false; if (n && f.elements[n]) f.elements[n].focus(); }
    var link = vLink(v.link);
    if (!v.link) return hata('Lütfen videonun bağlantısını yapıştırın.', 'link');
    if (!link) return hata('Bu bağlantı kabul edilmedi. Yalnız YouTube, Instagram, Facebook ya da TikTok videolarının bağlantısı gönderilebilir.', 'link');
    if (v.baslik.length < 3) return hata('Lütfen videoda ne olduğunu kısaca yazın. Örnek: 1990 yılında köy düğünü', 'baslik');
    if (v.ad.length < 3) return hata('Lütfen adınızı ve soyadınızı yazın.', 'ad');
    if (onayYok(f)) return hata(ONAY_H, 'onay');
    err.hidden = true;
    mAdKaydet(v.ad);
    var done = function () {
      var t = document.createElement('div');
      t.innerHTML = '<div class="m-thanks" role="status"><b>Teşekkürler, videonuz alındı.</b><p>Dernek yönetimi onayladıktan sonra Videolar bölümünde görünecek.</p>' +
        '<button type="button" class="btn btn-light" data-v-again>Bir video daha gönder</button></div>';
      f.parentNode.replaceChild(t.firstChild, f);
    };
    if (v.web) { done(); return; }   // yalnız otomatik programların doldurduğu gizli alan
    var label = btn.innerHTML, body = { link: link, baslik: v.baslik, ad: v.ad };
    if (v.aciklama) body.aciklama = v.aciklama;
    btn.disabled = true; btn.textContent = 'Gönderiliyor…';
    C.sb('/video_istekleri', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: body }).then(done).catch(function (er) {
      btn.disabled = false; btn.innerHTML = label;
      hata(er && er.status === 'net' ? 'İnternet bağlantısı yok gibi görünüyor. Bağlantınızı kontrol edip tekrar deneyin.' :
        er && /çok fazla/.test(er.message || '') ? er.message : 'Gönderilemedi. Lütfen biraz sonra tekrar deneyin.' + (er && er.status ? ' (Hata ' + er.status + ')' : ''));
    });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-v-again]');
    if (!a) return;
    var t = document.createElement('div'); t.innerHTML = vForm();
    var f = t.firstChild; a.parentNode.parentNode.replaceChild(f, a.parentNode);
    f.elements.link.focus();
  });

  /* ---------- ana sayfa takvimi ----------
     Ay görünümü: köy etkinliği olan günler bordo, resmî ve dinî günler altın çerçeveli. Renkli güne dokununca
     o günün ayrıntısı takvimin altında açılır (evRow: saat, yer, fotoğraf, paylaş düğmeleri). */
  /* ---------- Köprüköy hava durumu ----------
     Open-Meteo (ücretsiz, anahtarsız): şu anki hava ve önümüzdeki günler. Ana sayfanın sağ sütununda, takvimin üstünde.
     Sonuç 20 dakika tarayıcıda saklanır; alınamazsa kutu görünmez. */
  var WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=39.5765&longitude=33.4357' +
    '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,is_day' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FIstanbul&forecast_days=5';
  var WX_KEY = 'cesnigir_hava', wx = null, wxFail = false, wxLoading = false;
  function wxKind(c, day) {
    if (c <= 1) return day === 0 ? 'moon' : 'sun';
    if (c === 2) return 'part';
    if (c === 3) return 'cloud';
    if (c === 45 || c === 48) return 'fog';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
    if (c >= 95) return 'storm';
    return 'rain';
  }
  var WX_TEXT = { 0: 'Açık', 1: 'Çoğunlukla açık', 2: 'Parçalı bulutlu', 3: 'Kapalı', 45: 'Sisli', 48: 'Kırağılı sis',
    51: 'Hafif çisenti', 53: 'Çisenti', 55: 'Yoğun çisenti', 56: 'Donan çisenti', 57: 'Donan çisenti',
    61: 'Hafif yağmurlu', 63: 'Yağmurlu', 65: 'Kuvvetli yağmur', 66: 'Donan yağmur', 67: 'Donan yağmur',
    71: 'Hafif kar yağışlı', 73: 'Kar yağışlı', 75: 'Yoğun kar', 77: 'Kar taneleri',
    80: 'Hafif sağanak', 81: 'Sağanak yağışlı', 82: 'Kuvvetli sağanak', 85: 'Kar sağanağı', 86: 'Yoğun kar sağanağı',
    95: 'Gök gürültülü fırtına', 96: 'Dolulu fırtına', 99: 'Dolulu fırtına' };
  function wxIcon(k, big) {
    var sun = '<circle cx="24" cy="24" r="8" fill="#E9A21B"/><g stroke="#E9A21B" stroke-width="3" stroke-linecap="round"><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5"/></g>';
    var cloud = function (x, y, f) { return '<path transform="translate(' + x + ' ' + y + ')" d="M12 34h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2A9 9 0 0 0 12 34Z" fill="' + f + '" stroke="#8A7E72" stroke-width="2"/>'; };
    var drops = '<g stroke="#2C6FB7" stroke-width="3" stroke-linecap="round"><path d="M17 38l-2 5M25 38l-2 5M33 38l-2 5"/></g>';
    var g = {
      sun: sun,
      moon: '<path d="M30 8a15 15 0 1 0 10 25A13 13 0 0 1 30 8Z" fill="#C9B26B"/>',
      part: '<g transform="translate(-6 -6) scale(.8)">' + sun + '</g>' + cloud(2, 2, '#fff'),
      cloud: cloud(0, -2, '#E7E1D8'),
      fog: cloud(0, -6, '#E7E1D8') + '<g stroke="#8A7E72" stroke-width="3" stroke-linecap="round"><path d="M10 36h28M14 42h22"/></g>',
      rain: cloud(0, -6, '#DCE3EA') + drops,
      snow: cloud(0, -6, '#EEF2F6') + '<g fill="#5B8CC9"><circle cx="16" cy="40" r="2.4"/><circle cx="24" cy="43" r="2.4"/><circle cx="32" cy="40" r="2.4"/></g>',
      storm: cloud(0, -6, '#C9CDD3') + '<path d="M25 30l-6 9h6l-3 8 9-11h-6l3-6Z" fill="#E9A21B"/>'
    };
    return '<svg class="wx-ic' + (big ? ' big' : '') + '" viewBox="0 0 48 48" aria-hidden="true">' + (g[k] || g.cloud) + '</svg>';
  }
  function wxBox() {
    if (wxFail) return '';
    if (!wx) return '<div class="box wx" id="wxBox"><div class="wx-load">Köprüköy\'de hava durumu yükleniyor…</div></div>';
    var c = wx.current || {}, d = wx.daily || {}, code = +c.weather_code, days = '';
    (d.time || []).slice(0, 5).forEach(function (t, i) {
      var p = C.parts(t), rain = d.precipitation_probability_max && d.precipitation_probability_max[i];
      days += '<li><span class="wx-day">' + (i === 0 ? 'Bugün' : C.GUN[p.wd].slice(0, 3)) + '</span>' + wxIcon(wxKind(+d.weather_code[i], 1)) +
        '<span class="wx-mm"><b>' + Math.round(d.temperature_2m_max[i]) + '°</b> ' + Math.round(d.temperature_2m_min[i]) + '°</span>' +
        (rain >= 20 ? '<span class="wx-rain">%' + rain + '</span>' : '<span class="wx-rain"></span>') + '</li>';
    });
    var t = new Date(wx.at || Date.now());
    return '<div class="box wx" id="wxBox"><div class="wx-now">' + wxIcon(wxKind(code, c.is_day), true) +
      '<div class="wx-main"><span class="wx-place">Köprüköy\'de hava</span><b class="wx-t">' + Math.round(c.temperature_2m) + '°</b>' +
      '<span class="wx-desc">' + esc(WX_TEXT[code] || '') + '</span></div></div>' +
      '<p class="wx-more">Hissedilen ' + Math.round(c.apparent_temperature) + '° · Rüzgâr ' + Math.round(c.wind_speed_10m) + ' km/sa · Nem %' + Math.round(c.relative_humidity_2m) + '</p>' +
      '<ul class="wx-days" aria-label="Önümüzdeki günler">' + days + '</ul>' +
      '<p class="wx-src">Güncelleme ' + C.pad(t.getHours()) + ':' + C.pad(t.getMinutes()) + ' · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></p></div>';
  }
  function loadWeather() {
    if (wxLoading) return;
    try { var c = JSON.parse(localStorage.getItem(WX_KEY) || 'null'); if (c && c.at && Date.now() - c.at < 20 * 60000 && c.current) { wx = c; return; } } catch (e) { /* yok say */ }
    wxLoading = true;
    fetch(WX_URL).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      if (!j || !j.current || !j.daily) throw 0;
      j.at = Date.now(); wx = j; wxFail = false;
      try { localStorage.setItem(WX_KEY, JSON.stringify(j)); } catch (e) { /* yok say */ }
    }).catch(function () { if (!wx) wxFail = true; }).then(function () {
      wxLoading = false;
      var el = $('wxBox'); if (el) { var h = wxBox(); if (h) el.outerHTML = h; else el.remove(); }
    });
  }
  // sayfa uzun süre açık kalırsa (telefon ana ekranında) geri gelince hava yenilenir
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && wx && Date.now() - wx.at > 20 * 60000 && $('wxBox')) { try { localStorage.removeItem(WX_KEY); } catch (e) { /* yok say */ } loadWeather(); }
  });

  var calY = null, calM = null, calSel = '';
  function dayItems(iso) {
    var p = C.parts(iso), out = ilanEtkinlikleri().filter(function (e) { return e.iso === iso; });
    data.etkinlikler.forEach(function (e, ix) {
      if (C.normIso(e.tarih) === iso) out.push({ iso: iso, ad: e.ad, tur: e.tur, saat: e.saat, yer: e.yer, foto: e.foto, id: eid(e), koy: true, ix: ix });
    });
    C.resmiGunu(data.resmi, iso).forEach(function (e) { out.push(resmiSatir(e)); });
    return out;
  }
  function calendar() {
    var today = C.todayIso(), t = C.parts(today);
    if (calY === null) { calY = t.y; calM = t.m; }
    var n = new Date(calY, calM + 1, 0).getDate(), lead = (new Date(calY, calM, 1).getDay() + 6) % 7;   // hafta pazartesi başlar
    var h = '<div class="box cal" id="homeCal"><div class="cal-head">' +
      '<button type="button" class="cal-nav" data-cal-nav="-1" aria-label="Önceki ay">‹</button>' +
      '<b aria-live="polite">' + C.AY[calM] + ' ' + calY + '</b>' +
      '<button type="button" class="cal-nav" data-cal-nav="1" aria-label="Sonraki ay">›</button></div><div class="cal-grid">';
    ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].forEach(function (g) { h += '<span class="cal-wd" aria-hidden="true">' + g + '</span>'; });
    for (var i = 0; i < lead; i++) h += '<span></span>';
    for (var d = 1; d <= n; d++) {
      var iso = calY + '-' + C.pad(calM + 1) + '-' + C.pad(d), it = dayItems(iso), cls = 'cal-day' + (iso === today ? ' today' : '');
      if (!it.length) { h += '<span class="' + cls + '">' + d + '</span>'; continue; }
      cls += (it.some(function (x) { return x.koy; }) ? ' koy' : ' resmi') + (iso === calSel ? ' sel' : '');
      h += '<button type="button" class="' + cls + '" data-cal-day="' + iso + '" aria-pressed="' + (iso === calSel) + '" aria-label="' +
        esc(C.longDate(iso, true) + ': ' + it.map(function (x) { return x.ad; }).join(', ')) + '">' + d + '</button>';
    }
    h += '</div><div class="cal-legend"><span><i class="koy"></i>Köy etkinliği</span><span><i class="resmi"></i>Resmî, dinî, özel gün</span></div>';
    var sel = calSel ? dayItems(calSel) : [];
    h += '<div class="cal-detail" aria-live="polite">' + (sel.length ? '<h3>' + esc(C.longDate(calSel, true)) + '</h3>' + sel.map(function (x) { return evRow(x); }).join('')
      : '<p class="muted">Renkli bir güne dokunun, o günün ayrıntısı burada açılır.</p>') + '</div></div>';
    return h;
  }
  function redrawCal(focusSel) {
    var el = $('homeCal'); if (!el) return;
    el.outerHTML = calendar();
    var f = $('homeCal').querySelector(focusSel); if (f) f.focus();
  }

  /* Kısayollar: telefonda menü "Menü" düğmesinin arkasında kaldığı için ana sayfanın başında bölümlere tek dokunuşla geçilir
     (site.css: yalnız menünün kapalı olduğu genişlikte görünür). */
  var QI = {
    duyurular: '<path d="M4 10v4h3l6 4V6L7 10H4Z"/><path d="M16.5 9a4 4 0 0 1 0 6"/>',
    etkinlikler: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    meydan: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>',
    fotograflar: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>',
    pazar: '<path d="M4 9h16l-1 11H5L4 9Z"/><path d="M8 9a4 4 0 0 1 8 0"/>',
    rehber: '<path d="M4 10 5.5 4h13L20 10"/><path d="M4 10a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/>',
    'gezilecek-yerler': '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    tarihimiz: '<path d="M2 13Q12 5 22 13"/><path d="M3 12.3V19M21 12.3V19"/><path d="M7 19a5 5 0 0 1 10 0"/><path d="M1 19h5M18 19h5"/>',   // kemerli köprü
    'fotograflar-video': '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
    ara: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    hakkimizda: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a5 5 0 0 1 5 6"/>'
  };
  /* Ana sayfada Son Duyurular'ın hemen altında Oyun Odası şeridi (oyun masaları ve sohbet); siteye girince görünsün diye yukarıda */
  function kahveSerit() {
    return '<a class="kahve-serit" href="#/oyun"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="7" width="12" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/><path d="M9 11.5c0 1.2-1.5 2-1.5 3.5h3c0-1.5-1.5-2.3-1.5-3.5Z"/></svg>' +
      '<span><b>Oyun Odası</b><small>Okey, 101, tavla, iskambil, Çeşnigir Strike ve Toros Sürüşü</small></span><i aria-hidden="true">›</i></a>';
  }
  function quickLinks() {
    var L = [['duyurular', 'Duyurular'], ['etkinlikler', 'Etkinlikler'], ['meydan', 'Sizden Gelenler'], ['fotograflar', 'Galeri'], ['pazar', 'Market'], ['rehber', 'Esnaf Rehberi'], ['gezilecek-yerler', 'Gezilecek Yerler'], ['tarihimiz', 'Tarihimiz'], ['hakkimizda', 'Hakkımızda']];
    // Market kapalıyken 3x3 düzen bozulmasın: Market'in yerine Fotoğraflar ve Videolar ayrı iki kutu olur
    if (!MARKET) L = data.videolar.length ? L.slice(0, 3).concat([['fotograflar', 'Fotoğraflar'], ['fotograflar/video', 'Videolar']], L.slice(5)) :
      L.slice(0, 4).concat([['ara', 'Sitede Ara']], L.slice(5));
    return '<nav class="quick" aria-label="Kısayollar"><div class="container quick-in">' + L.map(function (x) {
      return '<a href="#/' + x[0] + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + QI[x[0].replace('/', '-')] + '</svg><span>' + x[1] + '</span></a>';
    }).join('') + '</div></nav>';
  }

  /* ---------- sayfalar ---------- */
  function pageHome() {
    var d = data.dernek, news = duyuruSirali().slice(0, 4), ev = upcoming(45).slice(0, 4);
    // Canlı görüntü: karşılama bandının sağında küçük oynar; dokununca aynı oynatıcı ekranı kaplayacak kadar büyür
    // (oynatıcı yeniden yüklenmez, yalnızca boyutu değişir). Kapat, karanlık alana dokunmak ya da Esc eski hâline döndürür.
    // CANLI_VIDEO_GOSTER: YouTube oynatıcısı şimdilik gizli; yalnız "Köyden Canlı Görüntü · Yakında" yazısı görünür.
    // Videoyu geri açmak için bunu true yapın (adres data/dernek.json'daki canli_yayin alanında duruyor).
    var CANLI_VIDEO_GOSTER = false;
    var liveLabel = '<div class="live-label"><span class="live-dot" aria-hidden="true"></span>Köyden Canlı Görüntü' +
      (d.canli_not ? ' <span class="live-soon">' + esc(d.canli_not) + '</span>' : '') + '</div>';
    var live = CANLI_VIDEO_GOSTER ? C.ytEmbed(d.canli_yayin) : '', liveBox = live ? '<div class="live-mini" id="liveBox"' + ed('dernek:canli') + '>' + liveLabel +
      '<div class="live-frame">' + C.ytFrame(live) +
      '<button type="button" class="live-open" id="liveOpen" aria-label="Görüntüyü büyüt">' + (d.canli_not ? '' : '<span class="live-tag">CANLI</span>') + '<span class="live-zoom">⤢ Büyüt</span></button>' +
      '<button type="button" class="live-close" id="liveClose" hidden>✕ Kapat</button></div></div>' :
      (d.canli_yayin || d.canli_not) ? '<div class="live-mini"' + ed('dernek:canli') + '>' + liveLabel + '</div>' : '';
    var h = '<section class="hero"><picture><source type="image/avif" srcset="' + B + 'images/kapak-800.avif?v=4 800w, ' + B + 'images/kapak-1200.avif?v=4 1200w, ' + B + 'images/kapak.avif?v=4 1926w" sizes="100vw"><source media="(max-width:900px)" srcset="' + B + 'images/kapak-800.jpg?v=4 800w, ' + B + 'images/kapak-1200.jpg?v=4 1200w" sizes="100vw"><img src="' + B + 'images/kapak.jpg?v=4" srcset="' + B + 'images/kapak-800.jpg?v=4 800w, ' + B + 'images/kapak-1200.jpg?v=4 1200w, ' + B + 'images/kapak.jpg?v=4 1926w" sizes="100vw" width="1926" height="817" fetchpriority="high" alt="Gün batımında Çeşnigir Köprüsü ve Türk bayrağı, üzerinde Çeşnigir-Der yazısı."></picture></section>' +
      '<div class="welcome"><div class="container welcome-in" style="padding:22px 18px"><div><h1>Köprüköy\'e hoş geldiniz</h1>' +
      '<p>Köyümüzden duyurular, vefat ve düğün haberleri, etkinlikler ve fotoğraflar.</p></div>' +
      '<div class="welcome-side">' + (liveBox || (E ? '<div' + ed('dernek:canli') + '></div>' : '')) + radyoHtml() + '</div></div></div>' + (RMZ ? '<div class="rmz-yer" id="rmzSerit" style="min-height:122px"></div>' : '') + '<div id="ekleKart" class="ekle-yer" hidden></div>' + '<div class="ana-kisa">' + quickLinks() + '</div>';

    h += '<section class="section ana-grid"><div class="container grid-main"><div class="ana-haber">' +
      '<div class="sec-head"' + ed('ekle:duyurular') + '><h2>Son Duyurular</h2><a href="#/duyurular">Tüm duyurular ›</a></div>' +
      (news.length ? '<div class="news-list kisa">' + news.map(function (p) { return newsCard(p, true); }).join('') + '</div>' : '<div class="box empty"><b>Henüz duyuru yok</b></div>') +
      kahveSerit() + mSonKutu() +
      '</div><aside class="ana-yan">' + wxBox() +
      '<div class="sec-head"' + ed('ekle:etkinlikler') + '><h2>Yaklaşan Günler</h2></div>' + calendar() +
      '<div class="box" style="margin-top:14px">' + (ev.length ? ev.map(evRowSade).join('') : '<div class="empty">Yaklaşan bir gün yok.</div>') + '</div>' +
      '<p style="margin:10px 0 0;display:flex;flex-wrap:wrap;gap:6px 18px"><a href="#/etkinlikler" style="font-weight:700">Tüm takvim ›</a>' +
      (E ? '' : '<a href="#/etkinlikler/ekle" style="font-weight:700">Etkinliğinizi ekleyin ›</a>') + '</p>' +
      '</aside></div></section>';

    var g = data.galeri.slice(0, 6);
    if (g.length || E) h += '<section class="section alt"><div class="container"><div class="sec-head"' + ed('ekle:galeri') + '><h2>Fotoğraflardan</h2><a href="#/fotograflar">Tüm fotoğraflar (' + data.galeri.length + ') ›</a></div>' +
      galleryGrid(g, 'strip') + '</div></section>';
    if (data.videolar.length) h += '<section class="section"><div class="container"><div class="sec-head"' + ed('ekle:videolar') + '><h2>Videolardan</h2><a href="#/fotograflar/video">Tüm videolar (' + data.videolar.length + ') ›</a></div>' +
      videoList(data.videolar.slice(0, 2)) + '</div></section>';

    h += '<section class="section"><div class="container village"><img ' + kSet(B + 'images/koprukoy-gol.jpg') + ' alt="Göl kıyısından Köprüköy ve Çeşnigir Köprüsü." loading="lazy">' +
      '<div><div class="sec-head"><h2>Köyümüz Köprüköy</h2></div>' +
      '<p>Köyümüz adını Kızılırmak üzerindeki tarihi Çeşnigir Köprüsü\'nden alır. Selçuklu döneminde yapıldığı düşünülen on iki gözlü bu taş köprü, yüzyıllarca Ankara ile Kırşehir arasındaki yolun geçiş noktası oldu.</p>' +
      '<p class="muted">Kapulukaya Baraj Gölü kıyısında, Keskin\'e 25 km, Kırıkkale\'ye 37 km uzaklıktayız.</p>' +
      '<div class="btn-row"><a class="btn btn-light" href="#/tarihimiz">Köyümüz ve tarihçe</a><a class="btn btn-light" href="#/gezilecek-yerler">Gezilecek yerler</a>' +
      '<a class="btn btn-light" href="' + B + '3d/">Köyü 3D gezin</a></div></div></div></section>';
    // telefonda sıra (site.css .ana): kapak, karşılama, son duyurular, Oyun Odası, kısayollar, hava ve takvim, fotoğraflar...
    return '<div class="ana">' + h + '</div>';
  }

  var filter = 'Tümü', NEWS_STEP = 8, newsShown = NEWS_STEP;
  // İç sayfa seçimleri ana sayfadaki kısa listeleri etkilemez.
  var haberAyi = '', etkinlikAyi = '', esnafArama = '', genisGaleri = false;
  function aySecimi(id, dates, current) {
    var months = [];
    dates.forEach(function (date) {
      var key = (date || '').slice(0, 7);
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(key) && months.indexOf(key) < 0) months.push(key);
    });
    if (E || !months.length) return '';
    return '<label class="ic-ay">Ay seçin<select id="' + id + '"><option value="">Tüm aylar</option>' +
      months.map(function (key) {
        return '<option value="' + key + '"' + (current === key ? ' selected' : '') + '>' +
          C.AY[Number(key.slice(5)) - 1] + ' ' + key.slice(0, 4) + '</option>';
      }).join('') + '</select></label>';
  }
  main.addEventListener('change', function (e) {
    var id = e.target.id;
    if (id !== 'haberAyi' && id !== 'etkinlikAyi') return;
    if (id === 'haberAyi') {
      haberAyi = e.target.value; newsShown = NEWS_STEP; main.innerHTML = pageNews();
    } else {
      etkinlikAyi = e.target.value; main.innerHTML = pageEvents();
    }
    realLinks(main); if (E) E.after(id === 'haberAyi' ? 'duyurular' : 'etkinlikler'); yBadges();
    $(id).focus({ preventScroll: true });
  });
  function bolumler(items) {
    if (E) return '';
    return '<nav class="ic-bolum container" aria-label="Sayfa bölümleri">' + items.map(function (item) {
      return '<a href="#' + item[0] + '" data-git="' + item[0] + '">' + esc(item[1]) + '</a>';
    }).join('') + '</nav>';
  }
  // Yönetim paneli, İçerik > Zamanlı: ileri tarihe kurulmuş, henüz yayına girmemiş duyurular; ilk çıkacak olan en üstte.
  // panel_tarih: duyuru bu güne kadar burada da görünmez (Serhat, 1 Ocak 2027: Ramazan duyurusu panele şubatta gelsin).
  function pageZamanli() {
    var an = function (p) { return C.normIso(p.tarih) + ' ' + (p.yayin_saat || ''); };
    var l = data.duyurular.filter(function (p) { return C.ileriTarihli(p) && !(C.normIso(p.panel_tarih) > C.trBugun()); })
      .sort(function (a, b) { return an(a) < an(b) ? -1 : an(a) > an(b) ? 1 : 0; });
    return band('Zamanlı Duyurular') + '<section class="section"><div class="container">' +
      (l.length ? '<p class="muted">Bu duyurular sitede henüz görünmüyor. Günü ve saati gelince kendiliğinden yayına girer, Duyurular listesine geçer.</p>' +
        '<div class="news-list">' + l.map(function (p) { return newsCard(p, false); }).join('') + '</div>' :
        '<div class="box empty"><b>Bekleyen duyuru yok</b>Tarihi ileri bir gün seçilen duyurular burada bekler.</div>') + '</div></section>';
  }
  function pageNews() {
    var all = duyuruSirali();
    var types = ['Tümü'].concat(C.DUYURU_TURLERI.filter(function (t) { return all.some(function (p) { return p.tur === t; }); }));
    if (types.indexOf(filter) < 0) filter = 'Tümü';
    var list = filter === 'Tümü' ? all : all.filter(function (p) { return p.tur === filter; });
    var aylar = aySecimi('haberAyi', all.map(function (p) { return C.normIso(p.tarih); }), haberAyi);
    if (haberAyi) list = list.filter(function (p) { return (C.normIso(p.tarih) || '').slice(0, 7) === haberAyi; });
    // uzun liste telefonda bitmeyen bir sayfa olmasın: önce son 8 kayıt, gerisi düğmeyle açılır
    var total = list.length, rest = navigator.webdriver ? 0 : Math.max(0, total - newsShown);   // navigator.webdriver: arama motoru sayfalarını üreten araç (site-sayfalari.js) bütün listeyi yazar
    if (rest) list = list.slice(0, newsShown);
    return band('Duyurular', 'Vefat, düğün ve toplantı ilanları, köyümüzden haberler ve köyümüzün tarihinden yazılar.') +
      '<section class="section"><div class="container"' + ed('ekle:duyurular') + '>' +
      '<div class="ic-arac">' + (types.length > 2 ? '<div class="filters" role="group" aria-label="Duyuru türü">' + types.map(function (t) {
        return '<button type="button" data-filter="' + esc(t) + '" aria-pressed="' + (t === filter) + '">' + esc(t) + '</button>';
      }).join('') + '</div>' : '') +
      aylar + '</div>' +
      (list.length ? '<div class="news-list">' + list.map(function (p) { return newsCard(p, false); }).join('') + '</div>' :
        (haberAyi ? '<div class="box empty">Bu ay ve kategoride duyuru bulunamadı. Başka bir ay veya kategori seçin.</div>' : '<div class="box empty"><b>Henüz duyuru yok</b>Yeni duyurular burada görünecek.</div>')) +
      (rest ? '<p class="more"><button type="button" class="btn btn-light" data-more>Daha fazla göster (' + rest + ' duyuru daha)</button></p>' : '') +
      '</div></section>';
  }

  function pageArticle(id) {
    var p = data.duyurular.filter(function (x) { return pid(x) === id || x.eski_id === id; })[0];
    if (!p) return band('Duyuru bulunamadı') + '<section class="section"><div class="container"><p>Bu duyuru kaldırılmış olabilir.</p><a class="btn" href="#/duyurular">Tüm duyurular</a></div></section>';
    var src = img(p.foto), link = C.linkUrl(p.link);
    // hazır ilan (vefat, toplantı, mevlit): fotoğraf ve metin yerine ilanın kendisi (ortak.js ilanKart) gösterilir
    var ilan = ilanli(p);
    // "• " ile başlayan satırlar maddeli liste olur; satırdaki ilk ":" öncesi (örnek: "• Bakış: ...") kalın yazılır
    function metinHtml(ps) {
      var h = '', acik = false;
      ps.forEach(function (s) {
        var m = /^[•\-]\s+(.*)$/.exec(s);
        if (m) {
          var k = /^([^:]{1,30}):\s*(.*)$/.exec(m[1]);
          h += (acik ? '' : '<ul>') + '<li>' + (k ? '<b>' + esc(k[1]) + ':</b> ' + esc(k[2]) : esc(m[1])) + '</li>';
          acik = true;
        } else { h += (acik ? '</ul>' : '') + '<p>' + esc(s) + '</p>'; acik = false; }
      });
      return h + (acik ? '</ul>' : '');
    }
    var paras = String(p.metin || '').split(/\n\s*\n|\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    // ek fotoğraflar: "ust" işaretliler kapağın hemen altında, diğerleri yazının sonunda
    function ekFoto(ust) {
      return (p.fotolar || []).filter(function (f) { return !!f.ust === ust; }).map(function (f) {
        var s = img(f.foto);
        return s ? '<figure class="fig"><button type="button" class="article-img" style="margin-bottom:6px" data-photo="' + esc(s) + '" data-cap="' + esc(f.aciklama || p.baslik) + '" aria-label="Fotoğrafı büyüt"><img ' + kSet(s) + ' alt="' + esc(f.aciklama || p.baslik) + '"' + (ust ? '' : ' loading="lazy"') + ' style="aspect-ratio:auto;object-fit:contain"></button>' +
          (f.aciklama ? '<figcaption>' + esc(f.aciklama) + '</figcaption>' : '') + '</figure>' : '';
      }).join('');
    }
    return '<div class="page-band"><div class="container"><div class="crumb"><a href="#/">Ana Sayfa</a> › <a href="#/duyurular">Duyurular</a></div></div></div>' +
      '<section class="section"><div class="container"><article class="article"' + ek('duyurular', data.duyurular.indexOf(p)) + '>' +
      '<div class="news-meta">' + (p.tur ? '<span class="' + C.badgeClass(p.tur) + '">' + esc(p.tur) + '</span>' : '') + (isTarih(p) && p.olay_tarihi ? '<span class="olay">' + esc(p.olay_tarihi) + '</span>' : '<span>' + esc(C.longDate(p.tarih, true)) + '</span>') + '</div>' +
      '<h1' + (C.vefatAd(p) ? ' data-sekme="' + esc('Vefat: ' + C.vefatAd(p)) + '"' : '') + '>' + esc(p.baslik) + '</h1>' +
      (ilan ? '<div class="ik-kart">' + C.ilanKart(p.tur, p.ilan, { kok: B }) + '</div>' :
      (src ? '<button type="button" class="article-img" data-photo="' + esc(src) + '" data-cap="' + esc(p.baslik) + '" aria-label="Fotoğrafı büyüt"><img ' + kSet(src) + ' alt="' + esc(p.foto_aciklama || p.baslik) + '"></button>' : '') +
      ekFoto(true) +
      '<div class="article-text">' + metinHtml(paras) + '</div>') +
      ekFoto(false) +
      (p.kaynak ? '<p class="muted small">Kaynak: ' + esc(p.kaynak) + '</p>' : '') +
      // dugme_link + dugme_yazi: duyurunun anlattığı site bölümüne götüren düğme (örnek: "#/pazar", "Market'e gidin"); "3d/" Köprüköy 3D sayfasını, "toros/" "strike/" "av/" "oyun/" oyunların sade adreslerini açar
      (/^(#\/[\w\/-]+|(3d|toros|strike|av|oyun)\/)$/.test(p.dugme_link || '') ? '<p style="margin:4px 0 14px"><a class="btn" href="' + esc(p.dugme_link.charAt(0) !== '#' ? B + p.dugme_link : p.dugme_link) + '">' + esc(p.dugme_yazi || 'Sayfaya gidin') + ' ›</a></p>' : '') +
      '<div class="btn-row">' + shareButtons({ key: 'd', id: id, tur: p.tur, title: p.baslik, photo: src }, true) +
      (link ? '<a class="btn btn-light" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + icon('link') + 'Haberin kaynağı</a>' : '') +
      '<a class="btn btn-light" href="#/duyurular">‹ Tüm duyurular</a></div>' +
      yBox('duyuru', pid(p), p.baslik, p.tur) +
      '</article></div></section>';
  }

  var evFilter = 'Tümü';
  var evHepsi = false;
  // Her ayın takvimi, ekrandaki filtrelenmiş etkinlik listesinden oluşur.
  function etkinlikTakvimi(items, p) {
    var n = new Date(p.y, p.m + 1, 0).getDate();
    var offset = (new Date(p.y, p.m, 1).getDay() + 6) % 7;
    var cells = ['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map(function (w) {
      return '<span class="cal-wd">' + w + '</span>';
    });
    while (offset--) cells.push('<span></span>');
    for (var d = 1; d <= n; d++) {
      var iso = items[0].iso.slice(0, 8) + C.pad(d);
      var day = items.filter(function (e) { return e.iso === iso; });
      if (!day.length) { cells.push('<span class="cal-day">' + d + '</span>'); continue; }
      var label = C.longDate(iso, true) + ' · ' + day.map(function (e) { return e.ad; }).join(', ');
      var kind = day.some(function (e) { return e.koy; }) ? 'koy' : 'resmi';
      cells.push('<button type="button" class="cal-day ' + kind + '" data-git="gun-' + iso +
        '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + d + '</button>');
    }
    return '<details class="ic-takvim box"><summary>Takvim görünümü</summary>' +
      '<div class="cal-grid">' + cells.join('') + '</div><p>Etkinliğe gitmek için işaretli bir gün seçin.</p></details>';
  }
  function pageEvents() {
    var all = upcoming(365), h = '';
    var koyVar = all.some(function (e) { return e.koy; }), resmiVar = all.some(function (e) { return !e.koy; });
    if (!(koyVar && resmiVar)) evFilter = 'Tümü';
    var list = evFilter === 'Tümü' ? all : all.filter(function (e) { return (evFilter === 'Köy etkinlikleri') === !!e.koy; });
    // bütün yılın resmî/dinî günleri telefonda bitmeyen bir liste olmasın: önce yaklaşık 2 ay, gerisi düğmeyle (köy etkinlikleri hep görünür)
    var sinir = new Date(Date.now() + 61 * 864e5).toISOString().slice(0, 10), kalan = 0;
    var aylar = aySecimi('etkinlikAyi', all.map(function (e) { return e.iso; }), etkinlikAyi);
    if (etkinlikAyi) list = list.filter(function (e) { return e.iso.slice(0, 7) === etkinlikAyi; });
    if (!etkinlikAyi && !evHepsi && !E && !navigator.webdriver) list = list.filter(function (e) { if (e.koy || e.iso <= sinir) return true; kalan++; return false; });
    var chips = koyVar && resmiVar ? '<div class="filters" role="group" aria-label="Gün türü">' + ['Tümü', 'Köy etkinlikleri', 'Resmî ve dinî günler'].map(function (t) {
      return '<button type="button" data-evf="' + t + '" aria-pressed="' + (t === evFilter) + '">' + t + '</button>';
    }).join('') + '</div>' : '';
    var months = {};
    list.forEach(function (e) {
      var key = e.iso.slice(0, 7);
      (months[key] || (months[key] = [])).push(e);
    });
    Object.keys(months).forEach(function (key) {
      var items = months[key], p = C.parts(items[0].iso);
      h += '<h2 class="month">' + C.AY[p.m] + ' ' + p.y + '</h2>';
      if (!E) h += etkinlikTakvimi(items, p);
      h += '<div class="box">' + items.map(function (e, i) {
        var first = !i || items[i - 1].iso !== e.iso;
        return evRow(e, i, false, !E && first);
      }).join('') + '</div>';
    });
    if (!E) setTimeout(function () { iHazirla('etkinlik'); }, 0);
    return band('Etkinlikler', 'Düğün, nişan, mevlit, toplantılar; resmî, dinî ve özel günler.') +
      '<section class="section"><div class="container" style="max-width:860px"' + ed('ekle:etkinlikler') + '>' + (E ? '' : '<div id="eYeni" class="yer-ayir"' + (iVar.etkinlik === false ? ' hidden' : '') + '></div>') + '<div class="ic-arac">' + chips + aylar + '</div>' +
      (h || '<div class="box empty"><b>' + (etkinlikAyi ? 'Bu seçimle eşleşen etkinlik yok' : 'Yaklaşan bir gün yok') + '</b><span id="eBos"></span></div>') +
      (kalan ? '<p class="more"><button type="button" class="btn btn-light" data-evmore>Sonraki aylar (' + kalan + ' gün daha)</button></p>' : '') + '</div></section>';
  }

  // Tek etkinliğin sayfası: paylaşılan bağlantı buraya gelir (geçmiş etkinlikler de açılır)
  function pageEvent(id) {
    var x = data.etkinlikler.filter(function (v) { return eid(v) === id; })[0];
    var crumb = '<div class="page-band"><div class="container"><div class="crumb"><a href="#/">Ana Sayfa</a> › <a href="#/etkinlikler">Etkinlikler</a></div></div></div>';
    if (!x) return band('Etkinlik bulunamadı') + '<section class="section"><div class="container"><p>Bu etkinlik kaldırılmış olabilir.</p><a class="btn" href="#/etkinlikler">Tüm etkinlikler</a></div></section>';
    var e = { iso: C.normIso(x.tarih), ad: x.ad, tur: x.tur, saat: x.saat, yer: x.yer, foto: x.foto, id: id, koy: true };
    var src = img(e.foto), until = C.untilText(e.iso), det = [e.saat, e.yer].filter(Boolean).join(' · ');
    return crumb + '<section class="section"><div class="container"><article class="article"' + ek('etkinlikler', data.etkinlikler.indexOf(x)) + '>' +
      '<div class="news-meta">' + (e.tur ? '<span class="' + C.badgeClass(e.tur) + '">' + esc(e.tur) + '</span>' : '') +
      (until ? '<span class="ev-when">' + esc(until) + '</span>' : '') + '</div>' +
      '<h1>' + esc(e.ad) + '</h1>' +
      '<div class="box box-pad" style="margin-bottom:18px"><ul class="facts"><li><span>Gün</span>' + esc(C.longDate(e.iso, true)) + '</li>' +
      (e.saat ? '<li><span>Saat</span>' + esc(e.saat) + '</li>' : '') + (e.yer ? '<li><span>Yer</span>' + esc(e.yer) + '</li>' : '') + '</ul></div>' +
      (src ? '<button type="button" class="article-img" data-photo="' + esc(src) + '" data-cap="' + esc(e.ad) + '" aria-label="Fotoğrafı büyüt"><img ' + kSet(src) + ' alt="' + esc(e.ad) + '"></button>' : '') +
      '<div class="btn-row">' + shareButtons(evShare(e, det), true) + '<a class="btn btn-light" href="#/etkinlikler">‹ Tüm etkinlikler</a></div>' +
      yBox('etkinlik', id, e.ad, e.tur) +
      '</article></div></section>';
  }

  var fotoSekme = '';   // son açılan bölüm: fotoğraftan "Tüm fotoğraflar"a dönünce aynı bölüm açılır
  main.addEventListener('click', function (e) {
    if (e.target.id !== 'galeriBoy') return;
    genisGaleri = !genisGaleri;
    main.querySelector('.gal').classList.toggle('genis', genisGaleri);
    e.target.setAttribute('aria-pressed', String(genisGaleri));
  });
  function pagePhotos(kat) {
    var say = { koy: 0, dernek: 0, video: data.videolar.length };
    data.galeri.forEach(function (x) { say[fKat(x)]++; });
    // Videolar sekmesi: video yokken ziyaretçiye görünmez; yönetici panelde hep görür (ilk videoyu ekleyebilsin)
    var bol = ['koy', 'dernek'].concat(say.video || E ? ['video'] : []);
    if (bol.indexOf(kat) < 0) kat = bol.indexOf(fotoSekme) >= 0 ? fotoSekme : 'koy';
    fotoSekme = kat;
    var sekme = '<nav class="f-tabs' + (bol.length > 2 ? ' uc' : '') + '" aria-label="Fotoğraf ve video bölümleri">' + bol.map(function (k) {
      return '<a class="f-tab" href="#/fotograflar/' + k + '"' + (k === kat ? ' aria-current="page"' : '') + '>' + (k === 'video' ? 'Videolar' : FOTO_KAT[k][1]) + ' <small>(' + say[k] + ')</small></a>';
    }).join('') + '</nav>';
    if (kat === 'video' && !E) setTimeout(vHazirla, 0);
    if (kat === 'video') return band('Galeri', 'Köyümüzden ve derneğimizden videolar. İzlemek için videoya dokunun.') +
      '<section class="section"><div class="container"' + ed('ekle:videolar') + '>' + sekme +
      (E ? '' : '<div id="vYeni" class="yer-ayir"' + (vVar === false ? ' hidden' : '') + '></div>') +
      (say.video ? videoList(data.videolar) : '<div class="box empty"><b>Henüz video yok</b>Yeni videolar burada görünecek.</div>') + '</div></section>';
    var list = data.galeri.filter(function (x) { return fKat(x) === kat; });
    if (!E) setTimeout(fHazirla, 0);
    return band('Galeri', 'Köyümüzden ve derneğimizden kareler. Büyütmek için fotoğrafa dokunun; altındaki "Yorumlar" düğmesiyle yorum yazabilirsiniz.') +
      '<section class="section"><div class="container"' + ed('ekle:galeri') + '>' + sekme +
      (E ? '' : '<div id="fYeni" class="yer-ayir"' + (fVar === false ? ' hidden' : '') + '></div>') +
      (!E && list.length ? '<div class="ic-galeri"><span>' + list.length + ' fotoğraf</span><button type="button" id="galeriBoy" aria-pressed="' + genisGaleri + '">Büyük kareler</button></div>' : '') +
      (list.length ? galleryGrid(list, genisGaleri ? 'genis' : '', kat) : '<div class="box empty"><b>Bu bölümde henüz fotoğraf yok</b>Yeni fotoğraflar burada görünecek.</div>') + '</div></section>';
  }

  /* ---------- Ziyaretçinin fotoğraf göndermesi ----------
     Fotoğraflar sayfasındaki "Fotoğraf gönderin" formu: ziyaretçi en çok 4 fotoğraf ekler
     (telefonda küçültülür, Supabase deposuna yüklenir), adını ve isterse fotoğrafta ne olduğunu yazar. İstek foto_istekleri tablosunda
     bekler (kurulum: araclar/supabase-meydan.sql); yönetici panelde onaylayınca fotoğraflar sitenin deposuna aktarılır ve
     data/galeri.json'a yazılır (yonetim/duzen.js: fotoYayinla). Tablo henüz kurulmadıysa form hiç gösterilmez. */
  var fVar = null;   // null: henüz bakılmadı · true: istek alınabiliyor · false: kurulum yok
  function fForm() {   // ziyaretçi bölüm seçmez: fotoğraf Köyümüzden'e gelir, yönetici onaylarken bölümü değiştirebilir
    return '<form class="m-form" data-f-form novalidate>' +
      mFotoAlan(true) +
      '<label class="m-l">Fotoğrafta ne var?<input name="aciklama" maxlength="200" placeholder="Örnek: 1985 yılında köy meydanı">' + '<span class="i-yardim">İsterseniz boş bırakın.</span></label>' +
      '<label class="m-l">Adınız ve soyadınız<input name="ad" autocomplete="name" maxlength="60" value="' + esc(mAd()) + '"></label>' +
      '<label class="m-hp" aria-hidden="true">Web sitesi<input name="web" tabindex="-1" autocomplete="off"></label>' + onayAlan('foto') +
      '<p class="m-err" role="alert" hidden></p>' +
      '<button type="submit" class="btn">' + KAMERA + 'Fotoğrafları gönder</button>' +
      '<p class="muted small m-note">Fotoğraflarınız dernek yönetimi onayladıktan sonra sitede görünür. Adınız fotoğrafın altında yazar. Lütfen yalnız kendi çektiğiniz ya da paylaşmaya izniniz olan fotoğrafları gönderin.</p></form>';
  }
  function fCiz() {
    var b = $('fYeni'); if (!b || !fVar) return;
    if (!b.firstChild) b.innerHTML = '<details class="m-new"><summary class="btn">' + KAMERA + 'Fotoğraf gönderin</summary><div class="box box-pad">' + fForm() + '</div></details>';
    b.hidden = false;
  }
  function fHazirla() {
    if (fVar !== null) { fCiz(); return; }
    C.sb('/foto_istekleri?select=id&limit=1').then(function () { fVar = true; fCiz(); }, function (e) { if (e && e.status !== 'net') fVar = false; var b = $('fYeni'); if (b) b.hidden = true; });
  }
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-f-form]');
    if (!f) return;
    e.preventDefault();
    var err = f.querySelector('.m-err'), btn = f.querySelector('button[type=submit]'), fotos = (f._fotos || []).slice();
    var ad = f.elements.ad.value.trim(), aciklama = f.elements.aciklama.value.trim();
    function hata(t, el) { err.textContent = t; err.hidden = false; if (el) el.focus(); }
    if (!fotos.length) return hata('Lütfen önce "Fotoğraf ekle" düğmesiyle en az bir fotoğraf seçin.', f.querySelector('.m-file'));
    if (ad.length < 3) return hata('Lütfen adınızı ve soyadınızı yazın.', f.elements.ad);
    if (onayYok(f)) return hata(ONAY_H, f.elements.onay);
    err.hidden = true;
    mAdKaydet(ad);
    var label = btn.innerHTML;
    btn.disabled = true; btn.textContent = 'Gönderiliyor…';
    var done = function () {
      fotos.forEach(function (x) { URL.revokeObjectURL(x.url); });
      var t = document.createElement('div');
      t.innerHTML = '<div class="m-thanks" role="status"><b>Teşekkürler, fotoğraflarınız alındı.</b><p>Dernek yönetimi onayladıktan sonra Fotoğraflar sayfasında görünecek.</p>' +
        '<button type="button" class="btn btn-light" data-f-again>Başka fotoğraf gönder</button></div>';
      f.parentNode.replaceChild(t.firstChild, f);
    };
    if (f.elements.web.value) { done(); return; }   // yalnız otomatik programların doldurduğu gizli alan
    mFotoGonder(fotos, btn).then(function (yollar) {
      btn.textContent = 'Gönderiliyor…';
      var body = { kategori: 'koy', ad: ad, fotolar: yollar };
      if (aciklama) body.aciklama = aciklama;
      return C.sb('/foto_istekleri', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: body });
    }).then(done).catch(function (er) {
      btn.disabled = false; btn.innerHTML = label;
      hata(er && er.status === 'net' ? 'İnternet bağlantısı yok gibi görünüyor. Bağlantınızı kontrol edip tekrar deneyin.' :
        er && er.foto ? 'Fotoğraf yüklenemedi. Biraz sonra tekrar deneyin. (Hata F' + er.status + (er.message ? ': ' + er.message : '') + ')' :
        er && /çok fazla/.test(er.message || '') ? er.message : 'Gönderilemedi. Lütfen biraz sonra tekrar deneyin.' + (er && er.status ? ' (Hata ' + er.status + ')' : ''));
    });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-f-again]');
    if (!a) return;
    var t = document.createElement('div'); t.innerHTML = fForm();
    a.parentNode.parentNode.replaceChild(t.firstChild, a.parentNode);
  });

  // İlan sahibine ulaşma düğmeleri ve ilanın paylaşım bilgisi
  function mkContact(x, mesaj) {
    var tel = C.telHref(x.telefon), wa = C.waHref(x.telefon, mesaj || 'Merhaba, Çeşnigir-Der sitesindeki (cesnigirder.org) ' + (x.baslik ? '"' + x.baslik + '" ilanınız' : 'ilanınız') + ' için yazıyorum.');
    return (tel || wa) ? '<div class="btn-row" style="margin-top:6px">' + (tel ? '<a class="btn" href="tel:' + esc(tel) + '">' + icon('phone') + 'Ara</a>' : '') +
      (wa ? '<a class="btn btn-green" href="' + esc(wa) + '" target="_blank" rel="noopener">' + icon('wa') + 'WhatsApp\'tan yaz</a>' : '') + '</div>' : '';
  }
  function mkShare(x) { return { key: 'i', id: iid(x), tur: x.tur, title: x.baslik, det: x.fiyat ? x.fiyat + ' ₺' : '', photo: img(x.foto) }; }

  // Tek ilanın sayfası: paylaşılan bağlantı buraya gelir
  function pageListing(id) {
    var x = data.pazar.filter(function (v) { return iid(v) === id; })[0];
    if (!x) return band('İlan bulunamadı') + '<section class="section"><div class="container"><p>Bu ilan kaldırılmış olabilir.</p><a class="btn" href="#/pazar">Tüm ilanlar</a></div></section>';
    var src = img(x.foto), ekF = C.arr(x.fotolar).map(function (f) { return img(f.foto); }).filter(Boolean);   // ek fotoğraflar (ziyaretçinin gönderdiği ilanlarda)
    return '<div class="page-band"><div class="container"><div class="crumb"><a href="#/">Ana Sayfa</a> › <a href="#/pazar">Market</a></div></div></div>' +
      '<section class="section"><div class="container"><article class="article"' + ek('pazar', data.pazar.indexOf(x)) + '>' +
      '<div class="news-meta">' + (x.tur ? '<span class="' + C.badgeClass(x.tur) + '">' + esc(x.tur) + '</span>' : '') + '<span>' + esc(C.longDate(x.tarih)) + '</span></div>' +
      '<h1>' + esc(x.baslik) + '</h1>' + (x.fiyat ? '<div class="mk-price" style="margin:-6px 0 12px">' + esc(x.fiyat) + ' ₺</div>' : '') +
      (src ? '<button type="button" class="article-img" data-photo="' + esc(src) + '" data-cap="' + esc(x.baslik) + '" aria-label="Fotoğrafı büyüt"><img ' + kSet(src) + ' alt="' + esc(x.baslik) + '"></button>' : '') +
      (ekF.length ? '<div class="mk-fotos">' + ekF.map(function (s, i) {
        return '<button type="button" data-photo="' + esc(s) + '" data-cap="' + esc(x.baslik) + '" aria-label="Fotoğrafı büyüt (' + (i + 2) + ' / ' + (ekF.length + 1) + ')"><img ' + kMini(s, KARE) + ' alt="' + esc(x.baslik) + ': fotoğraf ' + (i + 2) + '" loading="lazy"></button>';
      }).join('') + '</div>' : '') +
      '<div class="article-text">' + (x.aciklama ? mParas(x.aciklama) : '') + (x.kisi ? '<p class="muted">İlan sahibi: ' + esc(x.kisi) + '</p>' : '') + '</div>' +
      mkContact(x) +
      '<div class="btn-row">' + shareButtons(mkShare(x), true) + '<a class="btn btn-light" href="#/pazar">‹ Tüm ilanlar</a></div>' + sorumluluk('pazar', true) +
      '</article></div></section>';
  }

  function pageMarket() {
    // sıra: data/pazar.json'daki sıra (yeni ilan başa eklenir, yönetici panelde ▲ ▼ ile yerini değiştirebilir)
    var list = data.pazar.slice(), dtel = C.telHref(data.dernek.telefon);
    var body = list.length ? '<div class="cards">' + list.map(function (x) {
      var src = img(x.foto);
      return '<article class="box mk"' + ek('pazar', data.pazar.indexOf(x)) + '>' + (src ? '<img ' + kMini(src, KART) + ' alt="' + esc(x.baslik) + '" loading="lazy">' : '') +
        '<div class="box-pad"><div class="news-meta">' + (x.tur ? '<span class="' + C.badgeClass(x.tur) + '">' + esc(x.tur) + '</span>' : '') + '<span>' + esc(C.longDate(x.tarih)) + '</span></div>' +
        '<h3><a class="ev-link" href="#/ilan/' + esc(iid(x)) + '"><b>' + esc(x.baslik) + '</b></a></h3>' + (x.fiyat ? '<div class="mk-price">' + esc(x.fiyat) + ' ₺</div>' : '') +
        (x.aciklama ? '<p>' + esc(x.aciklama) + '</p>' : '') + (x.kisi ? '<p class="muted">' + esc(x.kisi) + '</p>' : '') +
        mkContact(x) + shareButtons(mkShare(x)) +
        '</div></article>';
    }).join('') + '</div>' : '<div class="box empty"><b>Şu anda ilan yok</b><span id="iBos">İlan vermek isterseniz derneği arayın.' +
      (dtel ? '<p style="margin:14px 0 0"><a class="btn" href="tel:' + esc(dtel) + '">' + icon('phone') + 'Derneği Ara</a></p>' : '') + '</span></div>';
    if (!E) setTimeout(function () { iHazirla('ilan'); }, 0);
    return band('Market ve Yardımlaşma', 'Köyümüzden satılık ürünler, aranan şeyler ve yardım istekleri.') +
      '<section class="section"><div class="container"' + ed('ekle:pazar') + '>' + sorumluluk('pazar') + body + (E ? '' : '<div id="iYeni" class="yeni-alt" hidden></div>') + '</div></section>';
  }

  /* ---------- Esnaf Rehberi: dükkân, restoran, sanayi, okul gibi işletmelerin kartları ----------
     Kayıtlar data/rehber.json'da durur (tur, baslik = işletmenin adı, aciklama, adres, kisi, telefon, link, foto, fotolar).
     Kartvizit bütün görünsün diye kart fotoğrafı kırpılmaz. Ziyaretçi kendi işletmesini "İşletmenizi ekleyin" formuyla gönderir (aşağıda). */
  var rKat = 'Tümü';
  function rShare(x) { return { key: 'r', id: rid(x), tur: C.rehberTur(x.tur), title: x.baslik, det: x.adres || '', photo: img(x.foto) }; }
  function rMesaj(x) { return 'Merhaba, Çeşnigir-Der sitesinin (cesnigirder.org) Esnaf Rehberi\'nde ' + (x.baslik ? '"' + x.baslik + '" kaydınızı' : 'işletmenizi') + ' gördüm, yazıyorum.'; }
  function rLink(x, big) {
    var u = C.linkUrl(x.link); if (!u) return '';
    var insta = /instagram\.com/i.test(u), fb = /facebook\.com/i.test(u);
    return '<a class="btn btn-light' + (big ? '' : ' rh-link') + '" href="' + esc(u) + '" target="_blank" rel="noopener">' + icon('link') + (insta ? 'Instagram' : fb ? 'Facebook sayfası' : 'Web sitesi') + '</a>';
  }
  function rAdres(x) { return x.adres ? '<p class="rh-adres">' + icon('pin') + '<span>' + esc(x.adres) + '</span></p>' : ''; }
  /* Esnaf araması (14 Ara 2026): işletmenin adı, işi, adresi, yetkilisi ve görünmeyen arama kelimeleri (C.esnafKelimeler: ortak.js'teki
     iş alanı sözlüğü + panelde yazılan "anahtar") aranır. "Araba" yazan oto tamircisini, "priz" yazan elektrikçiyi bulur.
     Türkçe ekler ("elektrikçi", "tamirciler") ve bir harflik yazım yanlışı ("lastk", "elektirik") tolere edilir. Her şey telefonda, sunucusuz. */
  var esnafK = typeof WeakMap === 'function' ? new WeakMap() : null;
  function esnafAlan(x) {
    var o = esnafK && esnafK.get(x);
    if (o) return o;
    o = { t: araSade(x.baslik), a: araSade([C.rehberTur(x.tur), x.aciklama].join(' ')), d: araSade([x.adres, x.kisi].join(' ')), k: ' ' + C.esnafKelimeler(x).join(' , ') + ' ' };
    o.s = (o.t + ' ' + o.a + ' ' + o.k).split(/[^a-z0-9]+/).filter(function (w, i, all) { return w.length > 3 && all.indexOf(w) === i; });
    if (esnafK) esnafK.set(x, o);
    return o;
  }
  var ESNAF_MESLEK = ['cilerin', 'cularin', 'ciler', 'cular', 'cilik', 'culuk', 'ciye', 'cuya', 'ci', 'cu', 'lik', 'luk', 'leri', 'lari', 'ler', 'lar'];
  // Kelime başında aranır ("inek" yazınca "binek" çıkmasın); ortada geçmeye yalnız işletmenin adında, 5+ harfte izin var ("bayram" → Hacıbayramoğulları)
  function esnafBul(n, w, ortaOlur) {
    if ((' ' + n).indexOf(' ' + w) >= 0) return { bas: true };
    if (w.length < 4) return null;   // "oto", "kot" gibi kısa kelimeler yalnız kelime başında
    var a = araBul(n, w); if (a && (a.bas || ortaOlur && w.length >= 5)) return a;
    for (var i = 0; i < ESNAF_MESLEK.length; i++) {   // "tesisatçı" → tesisat, "kaportacılar" → kaporta
      var e = ESNAF_MESLEK[i], kok = w.slice(0, w.length - e.length);
      if (kok.length >= 4 && w.slice(-e.length) === e && (a = araBul(n, kok))) return a;
    }
    return null;
  }
  // Yazım yanlışı: kelime işletmenin kelimelerinden birine (ya da başına) bir harf farkla (8+ harfte iki) uyuyor mu?
  function esnafYakin(s, w) {
    if (w.length < 5) return false;
    var izin = w.length >= 8 ? 2 : 1;
    return s.some(function (k) { return Math.abs(k.length - w.length) <= izin && fark(k, w, izin) <= izin || k.length > w.length && fark(k.slice(0, w.length), w, izin) <= izin; });
  }
  function fark(a, b, ust) {
    var on = [], i, j;
    for (j = 0; j <= b.length; j++) on[j] = j;
    for (i = 1; i <= a.length; i++) {
      var su = [i], en = i;
      for (j = 1; j <= b.length; j++) { su[j] = Math.min(on[j] + 1, su[j - 1] + 1, on[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)); if (su[j] < en) en = su[j]; }
      if (en > ust) return ust + 1;
      on = su;
    }
    return on[b.length];
  }
  // hepsi: bütün kelimeler geçmeli (yoksa 0); değilse geçenlerin puanı toplanır
  // Kelimenin tamamı (ekiyle) geçiyorsa tam puan; yalnız başı tutuyorsa az ("mantı" → "Mantar" en alta, yazarken "elekt" yine bulur)
  function tam(n, w) { return C.esnafGecer(' ' + n.replace(/[^a-z0-9]+/g, ' ') + ' ', w) ? 1 : 0.4; }
  function esnafPuan(x, words, hepsi) {
    var o = esnafAlan(x), p = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i], b, q = 0;
      if ((b = esnafBul(o.t, w, true))) q = b.bas ? 10 * tam(o.t, w) : 6;
      else if ((b = esnafBul(o.a, w))) q = 5 * tam(o.a, w);
      else if ((b = esnafBul(o.d, w))) q = 4 * tam(o.d, w);
      else if (esnafBul(o.k, w)) q = 2 * tam(o.k, w);
      else if (esnafYakin(o.s, w)) q = 1;
      if (!q && hepsi) return 0;
      p += q;
    }
    return p;
  }
  function rListHtml() {
    var all = data.rehber.slice();   // sıra: data/rehber.json'daki sıra (yönetici panelde ▲ ▼ ile değiştirilir)
    all = all.filter(function (x) { return img(x.foto); }).concat(all.filter(function (x) { return !img(x.foto); }));   // fotoğrafsız kayıtlar sona (her grup kendi sırasını korur)
    var list = rKat === 'Tümü' ? all : all.filter(function (x) { return C.rehberTur(x.tur) === rKat; });
    var not = '';
    if (esnafArama.trim()) {
      var words = araKelimeler(esnafArama);
      if (!words.length) words = [araSade(esnafArama.trim())];
      var puan = list.map(function (x) { return esnafPuan(x, words, true); });
      var bulunan = list.filter(function (x, i) { return puan[i] > 0; });
      if (!bulunan.length && words.length > 1) {   // bütün kelimeler birden geçmiyorsa en az biri geçenler, "ilgili olabilir" diye
        puan = list.map(function (x) { return esnafPuan(x, words, false); });
        bulunan = list.filter(function (x, i) { return puan[i] > 0; });
        if (bulunan.length) not = '<p class="rh-not">Aradığınızın tamamı geçen işletme yok. İlgili olabilecekler:</p>';
      }
      if (!bulunan.length) return '<p class="box box-pad">İşletme bulunamadı. Aramayı veya kategoriyi değiştirin.</p>';
      var sira = list.map(function (x, i) { return [x, puan[i], i]; }).filter(function (r) { return r[1] > 0; });
      sira.sort(function (a, b) { return b[1] - a[1] || a[2] - b[2]; });   // en uygun üstte; eşitse rehberdeki sıra
      list = sira.map(function (r) { return r[0]; });
    }
    return not + list.map(function (x) {
      var src = img(x.foto), id = esc(rid(x));
      return '<article class="box mk rh"' + ek('rehber', data.rehber.indexOf(x)) + '>' +
        (src ? '<a class="rh-img" href="#/isletme/' + id + '" tabindex="-1" aria-hidden="true"><img ' + kMini(src, KART) + ' alt="" loading="lazy"></a>' : '') +
        '<div class="box-pad">' + (x.tur ? '<div class="news-meta"><span class="badge">' + esc(C.rehberTur(x.tur)) + '</span></div>' : '') +
        '<h3><a class="ev-link" href="#/isletme/' + id + '"><b>' + esc(x.baslik) + '</b></a></h3>' + rAdres(x) +
        (x.aciklama ? '<p class="rh-acik">' + esc(excerpt(x.aciklama, 160)) + '</p>' : '') + (x.kisi ? '<p class="muted rh-kisi">' + esc(x.kisi) + '</p>' : '') +
        '<div class="rh-alt">' + mkContact(x, rMesaj(x)) + shareButtons(rShare(x)) + '</div></div></article>';
    }).join('');
  }
  main.addEventListener('input', function (e) {
    if (e.target.id !== 'esnafArama') return;
    esnafArama = e.target.value;
    var list = $('rList');
    list.innerHTML = rListHtml(); realLinks(list);
  });
  function pageRehber() {
    var say = {}; data.rehber.forEach(function (x) { var t = C.rehberTur(x.tur); say[t] = (say[t] || 0) + 1; });
    var kats = C.REHBER_TURLERI.filter(function (t) { return say[t]; });
    say['Tümü'] = data.rehber.length;
    if (kats.indexOf(rKat) < 0) rKat = 'Tümü';
    var body = data.rehber.length ? (kats.length > 1 ? '<div class="filters rh-filters" role="group" aria-label="İşletme türü">' + ['Tümü'].concat(kats).map(function (t) {
      return '<button type="button" data-r-kat="' + esc(t) + '" aria-pressed="' + (t === rKat) + '">' + esc(t) + ' <small>' + say[t] + '</small></button>';
    }).join('') + '</div>' : '') + '<div class="cards" id="rList">' + rListHtml() + '</div>' :
      '<div class="box empty"><b>Henüz kayıtlı işletme yok</b><span id="rBos">Yakında burada köylülerimizin işletmeleri yer alacak.</span></div>';
    if (!E) setTimeout(function () { iHazirla('rehber'); }, 0);
    return band('Esnaf Rehberi', 'Köylülerimizin dükkânları, lokantaları, sanayi ve hizmet işletmeleri. Alışverişte önce kendi esnafımız. Rehbere kayıt ücretsizdir; derneğimiz reklam ücreti almaz.') +
      '<section class="section"><div class="container"' + ed('ekle:rehber') + '>' + sorumluluk('rehber') +
      (!E && data.rehber.length ? '<label class="ic-ara">Esnaf ara<input type="search" id="esnafArama" value="' + esc(esnafArama) + '" placeholder="İşletme, kişi, meslek veya şehir"></label>' : '') + body + (E ? '' : '<div id="rYeni" class="yeni-alt" hidden></div>') + '</div></section>';
  }
  function pageIsletme(id) {
    var x = data.rehber.filter(function (v) { return rid(v) === id; })[0];
    if (!x) return band('İşletme bulunamadı') + '<section class="section"><div class="container"><p>Bu kayıt kaldırılmış olabilir.</p><a class="btn" href="#/rehber">Esnaf Rehberi</a></div></section>';
    var src = img(x.foto), ekF = C.arr(x.fotolar).map(function (f) { return img(f.foto); }).filter(Boolean);
    var harita = x.adres ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(x.adres) : '';
    return '<div class="page-band"><div class="container"><div class="crumb"><a href="#/">Ana Sayfa</a> › <a href="#/rehber">Esnaf Rehberi</a></div></div></div>' +
      '<section class="section"><div class="container"><article class="article"' + ek('rehber', data.rehber.indexOf(x)) + '>' +
      (x.tur ? '<div class="news-meta"><span class="badge">' + esc(C.rehberTur(x.tur)) + '</span></div>' : '') +
      '<h1>' + esc(x.baslik) + '</h1>' +
      (src ? '<button type="button" class="article-img rh-kart" data-photo="' + esc(src) + '" data-cap="' + esc(x.baslik) + '" aria-label="Fotoğrafı büyüt"><img ' + kSet(src) + ' alt="' + esc(x.baslik) + '"></button>' : '') +
      (ekF.length ? '<div class="mk-fotos">' + ekF.map(function (s, i) {
        return '<button type="button" data-photo="' + esc(s) + '" data-cap="' + esc(x.baslik) + '" aria-label="Fotoğrafı büyüt (' + (i + 2) + ' / ' + (ekF.length + 1) + ')"><img ' + kMini(s, KARE) + ' alt="' + esc(x.baslik) + ': fotoğraf ' + (i + 2) + '" loading="lazy"></button>';
      }).join('') + '</div>' : '') +
      '<div class="article-text">' + (x.aciklama ? mParas(x.aciklama) : '') +
      (x.adres ? '<p class="rh-adres">' + icon('pin') + '<span>' + esc(x.adres) + ' · <a href="' + esc(harita) + '" target="_blank" rel="noopener">Haritada aç</a></span></p>' : '') +
      (x.kisi ? '<p class="muted">Yetkili: ' + esc(x.kisi) + '</p>' : '') + '</div>' +
      mkContact(x, rMesaj(x)) + (C.linkUrl(x.link) ? '<div class="btn-row" style="margin-top:10px">' + rLink(x, true) + '</div>' : '') +
      '<div class="btn-row">' + shareButtons(rShare(x), true) + '<a class="btn btn-light" href="#/rehber">‹ Esnaf Rehberi</a></div>' + sorumluluk('rehber', true) +
      '</article></div></section>';
  }
  document.addEventListener('click', function (e) {
    var k = e.target.closest('[data-r-kat]');
    if (!k) return;
    rKat = k.getAttribute('data-r-kat');
    main.querySelectorAll('[data-r-kat]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === k)); });
    var l = $('rList'); if (l) { l.innerHTML = rListHtml(); realLinks(l); if (E) E.after('rehber'); }
  });

  /* ---------- Ziyaretçinin istekleri: Market ilanı ve Esnaf Rehberi kaydı ----------
     Ziyaretçi Market sayfasındaki "İlan ver", Esnaf Rehberi sayfasındaki "İşletmenizi ekleyin" formuyla kendi kaydını
     (fotoğraf ve telefonuyla) gönderir. İstek Supabase'de bekler (pazar_istekleri, rehber_istekleri; kurulum: araclar/supabase-meydan.sql);
     yönetici panelde onaylayınca kayıt öteki kayıtlar gibi data/pazar.json ya da data/rehber.json'a yazılır (yonetim/duzen.js: istekYayinla).
     Tablo henüz kurulmadıysa form hiç gösterilmez. */
  var ISTEK = {
    ilan: { tablo: '/pazar_istekleri', kutu: 'iYeni', bos: 'iBos', dugme: 'İlan ver', turler: C.PAZAR_TURLERI, turL: 'İlanın türü',
      baslikL: 'Ne satıyorsunuz / arıyorsunuz?', baslikP: 'Örnek: Köy yumurtası', baslikH: 'Lütfen ne sattığınızı ya da aradığınızı yazın.',
      aciklamaL: 'Açıklama', aciklamaP: 'Örnek: Günlük taze, köyde elden teslim.', telY: 'İlanı görenler sizi bu numaradan arar.', gonder: 'İlanı gönder',
      not: 'İlanınız dernek yönetimi onayladıktan sonra sitede görünür. Adınız ve telefon numaranız ilanda herkese açık olur.',
      ilk: 'İlk ilanı siz verin: aşağıdaki "İlan ver" düğmesine dokunun.', tamam: 'Teşekkürler, ilanınız alındı.', nerede: 'Market sayfasında', yine: 'Bir ilan daha ver', fotosuz: 'ilanınızı' },
    rehber: { tablo: '/rehber_istekleri', kutu: 'rYeni', bos: 'rBos', dugme: 'İşletmenizi ekleyin', turler: C.REHBER_TURLERI, turL: 'İşletmenin türü',
      baslikL: 'İşletmenin adı', baslikP: 'Örnek: Köprü Lokantası', baslikH: 'Lütfen işletmenizin adını yazın.',
      aciklamaL: 'Ne iş yapıyorsunuz?', aciklamaP: 'Örnek: Ev yemekleri, gözleme, kahvaltı. Her gün 08.00-22.00 arası açık.', telY: 'Müşteriler sizi bu numaradan arar.', gonder: 'Gönder',
      fotoL: 'Kartvizitinizin ya da dükkânınızın fotoğrafı',
      not: 'Kaydınız dernek yönetimi onayladıktan sonra sitede görünür. Yazdığınız bütün bilgiler (ad, telefon, adres) herkese açık olur. Yayın ücretsizdir.',
      ilk: 'İlk kaydı siz ekleyin: aşağıdaki "İşletmenizi ekleyin" düğmesine dokunun.', tamam: 'Teşekkürler, kaydınız alındı.', nerede: 'Esnaf Rehberi sayfasında', yine: 'Bir işletme daha ekle', fotosuz: 'kaydınızı' },
    // Etkinlik: düğün, nişan, mevlit… Ziyaretçi kendi gününü bildirir; onaylanınca data/etkinlikler.json'a yazılır ve takvimde görünür.
    etkinlik: { tablo: '/etkinlik_istekleri', kutu: 'eYeni', bos: 'eBos', dugme: 'Etkinliğinizi ekleyin', baslikH: 'Lütfen kimin ya da neyin olduğunu yazın. Örnek: Ali ile Ayşe\'nin düğünü',
      telY: 'Yalnız dernek yönetimi görür, sitede yayınlanmaz. Gerekirse sizi arayıp sorarız.', gonder: 'Gönder',
      not: 'Etkinliğiniz dernek yönetimi onayladıktan sonra takvimde görünür. Telefon numaranız yayınlanmaz.',
      ilk: 'Düğün, nişan ya da mevlidinizi takvime eklemek için yukarıdaki "Etkinliğinizi ekleyin" düğmesine dokunun.', tamam: 'Teşekkürler, etkinliğiniz alındı.', nerede: 'Etkinlikler sayfasında ve takvimde', yine: 'Bir etkinlik daha ekle', fotosuz: 'etkinliğinizi' }
  };
  // Ziyaretçinin seçebileceği türler: "Etkinlik" seçeneği formda "Diğer" diye görünür
  var E_TUR = C.ETKINLIK_TURLERI.map(function (t) { return [t, t === 'Etkinlik' ? 'Diğer' : t]; });
  var iVar = { ilan: null, rehber: null, etkinlik: null };   // null: henüz bakılmadı · true: istek alınabiliyor · false: kurulum yok
  function iForm(tur) {
    var K = ISTEK[tur], y = function (t) { return '<span class="i-yardim">' + t + '</span>'; };
    if (tur === 'etkinlik') return '<form class="m-form" data-i-form="etkinlik" data-en-cok="1" novalidate>' +
      '<label class="m-l">Ne olacak?<select name="tur">' + E_TUR.map(function (t) { return '<option value="' + esc(t[0]) + '">' + esc(t[1]) + '</option>'; }).join('') + '</select></label>' +
      '<label class="m-l">Kimin / neyin?<input name="baslik" maxlength="120" placeholder="Örnek: Ali ile Ayşe\'nin düğünü"></label>' +
      '<label class="m-l">Hangi gün?<input name="tarih" type="date" min="' + C.todayIso() + '" max="' + C.addDays(C.todayIso(), 730) + '"></label>' +
      '<label class="m-l">Saat<input name="saat" maxlength="40" placeholder="Örnek: 14.00 ya da öğleden sonra">' + y('Bilmiyorsanız boş bırakın.') + '</label>' +
      '<label class="m-l">Yer<input name="yer" maxlength="80" placeholder="Örnek: Köprüköy, düğün salonu">' + y('Bilmiyorsanız boş bırakın.') + '</label>' +
      '<p class="m-l" style="margin:0 0 -6px">Davetiye ya da afiş fotoğrafı</p>' + mFotoAlan(false, 1) +
      '<label class="m-l">Adınız ve soyadınız<input name="ad" autocomplete="name" maxlength="60" value="' + esc(mAd()) + '"></label>' +
      '<label class="m-l">Telefon numaranız<input name="telefon" type="tel" autocomplete="tel" inputmode="tel" maxlength="25" placeholder="0555 123 45 67">' + y(K.telY) + '</label>' +
      '<label class="m-hp" aria-hidden="true">Web sitesi<input name="web" tabindex="-1" autocomplete="off"></label>' + onayAlan(tur) +
      '<p class="m-err" role="alert" hidden></p>' +
      '<button type="submit" class="btn">' + icon('pen') + K.gonder + '</button>' +
      '<p class="muted small m-note">' + K.not + '</p></form>';
    return '<form class="m-form" data-i-form="' + tur + '" novalidate>' +
      '<label class="m-l">' + K.turL + '<select name="tur">' + (tur === 'rehber' ? '<option value="">Lütfen seçin</option>' : '') + K.turler.map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</select></label>' +
      '<label class="m-l">' + K.baslikL + '<input name="baslik" maxlength="120" placeholder="' + esc(K.baslikP) + '"></label>' +
      (tur === 'ilan' ? '<label class="m-l">Fiyat (TL)<input name="fiyat" maxlength="30" inputmode="numeric" placeholder="Örnek: 150">' + y('Fiyat yoksa boş bırakın.') + '</label>' : '') +
      '<label class="m-l">' + K.aciklamaL + '<textarea name="aciklama" rows="4" maxlength="2000" placeholder="' + esc(K.aciklamaP) + '"></textarea></label>' +
      (tur === 'rehber' ? '<label class="m-l">Adres<input name="adres" maxlength="200" autocomplete="street-address" placeholder="Örnek: Sanayi Sitesi 3. Sokak No: 12, Keskin"></label>' : '') +
      (K.fotoL ? '<p class="m-l" style="margin:0 0 -6px">' + K.fotoL + '</p>' : '') + mFotoAlan() +
      '<label class="m-l">Adınız ve soyadınız<input name="ad" autocomplete="name" maxlength="60" value="' + esc(mAd()) + '"></label>' +
      '<label class="m-l">Telefon numaranız<input name="telefon" type="tel" autocomplete="tel" inputmode="tel" maxlength="25" placeholder="0555 123 45 67">' + y(K.telY) + '</label>' +
      (tur === 'rehber' ? '<label class="m-l">Web siteniz ya da Instagram adresiniz<input name="link" maxlength="200" inputmode="url" autocapitalize="none" autocomplete="off" placeholder="Örnek: instagram.com/koprulokantasi">' + y('Yoksa boş bırakın.') + '</label>' : '') +
      '<label class="m-hp" aria-hidden="true">Web sitesi<input name="web" tabindex="-1" autocomplete="off"></label>' + onayAlan(tur) +
      '<p class="m-err" role="alert" hidden></p>' +
      '<button type="submit" class="btn">' + icon('pen') + K.gonder + '</button>' +
      '<p class="muted small m-note">' + K.not + '</p></form>';
  }
  function iCiz(tur) {
    var K = ISTEK[tur], b = $(K.kutu); if (!b || !iVar[tur]) return;
    if (!b.firstChild) b.innerHTML = '<details class="m-new' + (tur === 'rehber' ? ' m-new-kucuk' : '') + '"><summary class="btn">' + icon('pen') + K.dugme + '</summary><div class="box box-pad">' + iForm(tur) + '</div></details>';
    b.hidden = false;
    if (tur === 'etkinlik' && /^#\/etkinlikler\/ekle/.test(location.hash)) { var d = b.querySelector('details'); if (d && !d.open) { d.open = true; b.scrollIntoView({ block: 'start' }); } }
    var bos = $(K.bos); if (bos) bos.textContent = K.ilk;
  }
  function iHazirla(tur) {
    if (iVar[tur] !== null) { iCiz(tur); return; }
    C.sb(ISTEK[tur].tablo + '?select=id&limit=1').then(function () { iVar[tur] = true; iCiz(tur); }, function (e) { if (e && e.status !== 'net') iVar[tur] = false; var b = tur === 'etkinlik' && $(ISTEK[tur].kutu); if (b) b.hidden = true; });
  }
  // "instagram.com/x", "@x", "www.x.com" gibi yazılanı tam adrese çevirir; adres değilse boş döner
  function iLink(t) {
    t = String(t || '').trim();
    if (!t) return '';
    if (/^@[\w.]{2,30}$/.test(t)) t = 'https://www.instagram.com/' + t.slice(1);
    else if (!/^https?:\/\//i.test(t)) t = 'https://' + t;
    return /^https?:\/\/[^\s\/.]+\.[^\s]{2,}$/i.test(t) && t.length <= 200 ? t : '';
  }
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-i-form]');
    if (!f) return;
    e.preventDefault();
    var tur = f.getAttribute('data-i-form'), K = ISTEK[tur], v = {}, err = f.querySelector('.m-err'), btn = f.querySelector('button[type=submit]');
    ['tur', 'baslik', 'fiyat', 'aciklama', 'adres', 'link', 'tarih', 'saat', 'yer', 'ad', 'telefon', 'web'].forEach(function (n) { v[n] = f.elements[n] ? f.elements[n].value.trim() : ''; });
    function hata(t, n) { err.textContent = t; err.hidden = false; if (n && f.elements[n]) f.elements[n].focus(); }
    if (!v.tur) return hata('Lütfen işletmenizin türünü seçin. Uygun tür yoksa "Diğer"i seçin.', 'tur');
    if (v.baslik.length < 3) return hata(K.baslikH, 'baslik');
    if (tur === 'etkinlik') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.tarih)) return hata('Lütfen etkinliğin gününü seçin.', 'tarih');
      if (v.tarih < C.todayIso()) return hata('Seçtiğiniz gün geçmiş. Lütfen bugün ya da ileri bir gün seçin.', 'tarih');
      if (v.tarih > C.addDays(C.todayIso(), 730)) return hata('Seçtiğiniz gün çok ileride. Lütfen tarihi kontrol edin.', 'tarih');
    }
    if (v.ad.length < 3) return hata('Lütfen adınızı ve soyadınızı yazın.', 'ad');
    if (!/^[0-9+ ()\-]+$/.test(v.telefon) || v.telefon.replace(/\D/g, '').length < 10 || !C.telHref(v.telefon)) return hata('Lütfen telefon numaranızı başında 0 ile yazın. Örnek: 0555 123 45 67', 'telefon');
    var link = iLink(v.link);
    if (v.link && !link) return hata('Web adresi anlaşılamadı. Örnek: instagram.com/koprulokantasi. Emin değilseniz boş bırakın.', 'link');
    if (onayYok(f)) return hata(ONAY_H, 'onay');
    err.hidden = true;
    mAdKaydet(v.ad);
    var label = btn.innerHTML, fotos = (f._fotos || []).slice();
    btn.disabled = true; btn.textContent = 'Gönderiliyor…';
    var done = function () { fotos.forEach(function (x) { URL.revokeObjectURL(x.url); });
      var t = document.createElement('div');
      t.innerHTML = '<div class="m-thanks" role="status"><b>' + K.tamam + '</b><p>Dernek yönetimi onayladıktan sonra ' + K.nerede + ' görünecek.</p>' +
        '<button type="button" class="btn btn-light" data-i-again="' + tur + '">' + K.yine + '</button></div>';
      f.parentNode.replaceChild(t.firstChild, f); };
    if (v.web) { done(); return; }   // yalnız otomatik programların doldurduğu gizli alan
    var body = { tur: v.tur, baslik: v.baslik, ad: v.ad, telefon: v.telefon };
    var fiyat = v.fiyat.replace(/\s*(tl|₺|lira)\.?$/i, '').trim();
    if (fiyat) body.fiyat = fiyat;
    if (v.aciklama) body.aciklama = v.aciklama;
    if (v.adres) body.adres = v.adres;
    if (link) body.link = link;
    if (tur === 'etkinlik') { body.tarih = v.tarih; if (v.saat) body.saat = v.saat; if (v.yer) body.yer = v.yer; }
    mFotoGonder(fotos, btn).then(function (yollar) {
      if (yollar.length) { body.fotolar = yollar; btn.textContent = 'Gönderiliyor…'; }
      return C.sb(K.tablo, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: body });
    }).then(done).catch(function (er) {
      btn.disabled = false; btn.innerHTML = label;
      hata(er && er.status === 'net' ? 'İnternet bağlantısı yok gibi görünüyor. Bağlantınızı kontrol edip tekrar deneyin.' :
        er && er.foto ? 'Fotoğraf yüklenemedi. Biraz sonra tekrar deneyin ya da fotoğrafı kaldırıp ' + K.fotosuz + ' fotoğrafsız gönderin. (Hata F' + er.status + (er.message ? ': ' + er.message : '') + ')' :
        er && /çok fazla/.test(er.message || '') ? er.message : 'Gönderilemedi. Lütfen biraz sonra tekrar deneyin.' + (er && er.status ? ' (Hata ' + er.status + (er.message ? ': ' + String(er.message).slice(0, 120) : '') + ')' : ''));
    });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-i-again]');
    if (!a) return;
    var t = document.createElement('div'); t.innerHTML = iForm(a.getAttribute('data-i-again'));
    var f = t.firstChild; a.parentNode.parentNode.replaceChild(f, a.parentNode);
    f.elements.baslik.focus();
  });

  function credit(who, file) {
    return '<span class="kredi">Fotoğraf: <a href="https://commons.wikimedia.org/wiki/File:' + file + '" target="_blank" rel="noopener">' + who + '</a></span>';
  }
  var EG = 'Egeasln, CC BY-SA 4.0', IS = 'Ingeborg Simon, CC BY-SA 3.0', VH = 'Volker Höhfeld, CC BY-SA 4.0';

  /* Bize Ulaşın: ziyaretçi dernek yönetimine mesaj yazar (Hakkımızda sayfasının içinde; #/bize-ulasin doğrudan buraya açılır).
     Mesaj Supabase'de (mesajlar tablosu, kurulum: araclar/supabase-mesajlar.sql) durur, sitede yayınlanmaz; yönetim panelinde okunur
     (yonetim/duzen.js: mesajlar). Tablo henüz kurulmadıysa formun yerine "yakında" yazar. */
  var buVar = null;   // null: henüz bakılmadı · true: mesaj alınabiliyor · false: kurulum yok
  function buForm() {
    return '<form class="m-form" data-bu-form novalidate>' +
      '<label class="m-l">Adınız ve soyadınız<input name="ad" autocomplete="name" maxlength="60" value="' + esc(mAd()) + '"></label>' +
      '<label class="m-l">Telefon numaranız ya da e-posta adresiniz<input name="iletisim" autocomplete="tel" maxlength="100" placeholder="0555 123 45 67">' +
      '<span class="i-yardim">Size cevap verebilmemiz için yazın. İstemiyorsanız boş bırakabilirsiniz.</span></label>' +
      '<label class="m-l">Mesajınız<textarea name="metin" rows="6" maxlength="3000" placeholder="Sorunuzu, önerinizi ya da isteğinizi buraya yazın."></textarea></label>' +
      '<label class="m-hp" aria-hidden="true">Web sitesi<input name="web" tabindex="-1" autocomplete="off"></label>' +
      '<p class="m-err" role="alert" hidden></p>' +
      '<button type="submit" class="btn">' + icon('mail') + 'Mesajı gönder</button>' +
      '<p class="muted small m-note">Mesajınızı yalnız dernek yönetimi okur, sitede yayınlanmaz.</p></form>';
  }
  function buSection() {
    return '<section class="section alt bu-sec" id="bize-ulasin"><div class="container bu-in"><div class="sec-head"><h2>Bize Ulaşın</h2></div>' +
      '<p style="margin:0 0 16px">Dernek yönetimine sorunuzu, önerinizi ya da isteğinizi yazın. En kısa zamanda size dönüş yaparız.</p>' +
      '<div class="box box-pad" id="buKutu">' + (buVar === false ? buYakinda() : buForm()) + '</div></div></section>';
  }
  function buYakinda() { return '<p style="margin:0">Mesaj formu çok yakında burada olacak.</p>'; }
  function buHazirla() {
    if (buVar !== null || !$('buKutu')) return;
    C.sb('/mesajlar?select=id&limit=1').then(function () { buVar = true; }, function (e) {
      if (!e || e.status === 'net') return;
      buVar = false;
      var b = $('buKutu'); if (b && !E) b.innerHTML = buYakinda();
    });
  }
  var BU_SON = 'cd-bu-son';   // son gönderilen mesajın zamanı: aynı kişi art arda çok mesaj göndermesin
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-bu-form]');
    if (!f) return;
    e.preventDefault();
    var v = {}, err = f.querySelector('.m-err'), btn = f.querySelector('button[type=submit]');
    ['ad', 'iletisim', 'metin', 'web'].forEach(function (n) { v[n] = f.elements[n] ? f.elements[n].value.trim() : ''; });
    function hata(t, n) { err.textContent = t; err.hidden = false; if (n && f.elements[n]) f.elements[n].focus(); }
    if (v.ad.length < 3) return hata('Lütfen adınızı ve soyadınızı yazın.', 'ad');
    if (v.iletisim && !/@/.test(v.iletisim) && (!/^[0-9+ ()\-]+$/.test(v.iletisim) || v.iletisim.replace(/\D/g, '').length < 10))
      return hata('Telefon numaranızı başında 0 ile yazın (örnek: 0555 123 45 67) ya da e-posta adresinizi yazın. İstemiyorsanız boş bırakın.', 'iletisim');
    if (/@/.test(v.iletisim) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.iletisim)) return hata('E-posta adresi anlaşılamadı. Örnek: ad@gmail.com', 'iletisim');
    if (v.metin.length < 5) return hata('Lütfen mesajınızı yazın.', 'metin');
    var son = 0; try { son = +localStorage.getItem(BU_SON) || 0; } catch (x) { /* yok say */ }
    if (Date.now() - son < 60000) return hata('Mesajınız az önce gönderildi. Yeni bir mesaj için lütfen bir dakika bekleyin.');
    err.hidden = true;
    mAdKaydet(v.ad);
    var label = btn.innerHTML;
    btn.disabled = true; btn.textContent = 'Gönderiliyor…';
    var done = function () {
      try { localStorage.setItem(BU_SON, String(Date.now())); } catch (x) { /* yok say */ }
      var t = document.createElement('div');
      t.innerHTML = '<div class="m-thanks" role="status"><b>Teşekkürler, mesajınız dernek yönetimine ulaştı.</b>' +
        '<p>' + (v.iletisim ? 'En kısa zamanda size dönüş yapacağız.' : 'Mesajınızı okuyacağız.') + '</p>' +
        '<button type="button" class="btn btn-light" data-bu-again>Yeni bir mesaj yaz</button></div>';
      f.parentNode.replaceChild(t.firstChild, f);
    };
    if (v.web) { done(); return; }   // yalnız otomatik programların doldurduğu gizli alan
    var body = { ad: v.ad, metin: v.metin };
    if (v.iletisim) body.iletisim = v.iletisim;
    C.sb('/mesajlar', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: body }).then(done).catch(function (er) {
      btn.disabled = false; btn.innerHTML = label;
      hata(er && er.status === 'net' ? 'İnternet bağlantısı yok gibi görünüyor. Bağlantınızı kontrol edip tekrar deneyin.' :
        er && /çok fazla/.test(er.message || '') ? er.message : 'Gönderilemedi. Lütfen biraz sonra tekrar deneyin.' + (er && er.status ? ' (Hata ' + er.status + ')' : ''));
    });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-bu-again]');
    if (!a) return;
    var t = document.createElement('div'); t.innerHTML = buForm();
    var f = t.firstChild, box = a.parentNode; box.parentNode.replaceChild(f, box);
    f.elements.metin.focus();
  });

  /* Üye girişi (#/uye): kullanıcı adı + şifre. "Üye ol" yok; hesapları yönetici panelden açar.
     Giriş, oturum ve deneme engeli veritabanında (araclar/supabase-uyeler.sql): 5 hatalı denemede hesap 10 dakika,
     aynı adresten 15 dakikada 20 hatalı denemede o adres 15 dakika kilitlenir. Oturum kodu bu tarayıcıda saklanır (90 gün).
     Üyelere özel içerik (duyuru, toplantı kararı, aidat) yalnız girişten sonra veritabanından gelir; sayfanın içinde durmaz. */
  var UYE_K = 'cd-uye', uyeVeri = null, uyeYuk = null;
  function uyeOturum() { try { var j = JSON.parse(localStorage.getItem(UYE_K) || 'null'); return j && j.oturum ? j : null; } catch (e) { return null; } }
  function uyeKaydet(j) { try { if (j) localStorage.setItem(UYE_K, JSON.stringify(j)); else localStorage.removeItem(UYE_K); } catch (e) { /* yok say */ } uyeLink(); }
  /* Sayfanın en altındaki üye bağlantısı: ziyaretçi "Üye girişi", giriş yapmış üye "Üye sayfam", panel "Üyeler" görür
     (28 Aralık'ta gizlenmişti, 31 Aralık 2026'da Serhat geri istedi). "Yönetici girişi" bağlantısı yok. */
  function uyeLink() {
    var kutu = $('uyeSayfam'), alt = document.querySelector('.footer-bottom'), once;
    if (!alt) return;
    if (!kutu) {
      once = alt.querySelector('a') || $('yil').nextSibling;
      kutu = document.createElement('span'); kutu.id = 'uyeSayfam';
      kutu.innerHTML = ' · <a href="#/uye"></a>';
      alt.insertBefore(kutu, once ? once.nextSibling : null);
    }
    kutu.querySelector('a').textContent = E ? 'Üyeler' : uyeOturum() ? 'Üye sayfam' : 'Üye girişi';
  }
  var UYE_TUR = { duyuru: 'Duyuru', karar: 'Toplantı kararı', aidat: 'Aidat' };
  /* Oyun Odası genel sohbeti (#/oyun/sohbet; eski #/kahve). Kodu ayrı dosyada (kahve.js), yalnız bu sayfa açılınca iner.
     Masa sohbeti de aynı dosyadadır (okey.js yükler). */
  var KAHVE_JS = 'kahve.js?v=20261208e1', kahveIndi = null;
  function pageKahve() {
    return band('Oyun Odası', 'Genel sohbet: takma adınızla katılın, selam verin, hal hatır sorun.') +
      '<section class="section"><div class="container kahve-in"><div id="kahveKutu"><p class="muted" style="font-size:19px">Sohbet açılıyor…</p></div></div></section>';
  }
  /* Oyun Odası ve sohbetin görünümü ayrı dosyada (oyun.css): sitenin her sayfasında 70 KB'lık oyun stili inmesin.
     Oyun kodu (okey.js, kahve.js) ile aynı anda iner; ikisi de gelince masa çizilir. Dosya inmezse oyun yine açılır (görünümü bozuk olabilir). */
  var OYUN_CSS = 'oyun.css?v=20261211t1', oyunCssIndi = null;
  function oyunCss() {
    if (!oyunCssIndi) oyunCssIndi = new Promise(function (ok) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = B + OYUN_CSS;
      l.onload = ok; l.onerror = function () { oyunCssIndi = null; ok(); };
      document.head.appendChild(l);
    });
    return oyunCssIndi;
  }
  function kahveAc() {
    var ac = function () { var k = $('kahveKutu'); if (k && window.CD_KAHVE) window.CD_KAHVE.ac(k); };
    if (window.CD_KAHVE && oyunCssIndi) { oyunCss().then(ac); return; }
    if (!kahveIndi) kahveIndi = Promise.all([new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = B + KAHVE_JS; s.onload = ok; s.onerror = function () { kahveIndi = null; no(); };
      document.head.appendChild(s);
    }), oyunCss()]);
    kahveIndi.then(ac, function () { var k = $('kahveKutu'); if (k) k.innerHTML = '<p class="m-err">Sohbet açılamadı. İnternet bağlantınızı kontrol edip sayfayı yenileyin.</p>'; });
  }
  /* Oyun Odası masaları (#/oyun lobi, #/oyun/57 masa; eski #/okey adresleri de açılır): kodu okey.js'te, yalnız bu sayfa açılınca iner.
     Hakem sunucuda (supabase/functions/okey). */
  var OKEY_JS = 'okey.js?v=20261214ol1', okeyIndi = null;
  function pageOkey() {
    return band('Oyun Odası', 'Oyununuzu seçin, masanız açılsın. Arkadaşlarınızı çağırın ya da bilgisayarla oynayın.') +
      '<section class="section ok-sec"><div class="container ok-in"><div id="okeyKutu"><p class="muted" style="font-size:19px">Okey açılıyor…</p></div></div></section>';
  }
  function okeyAc(no) {
    var ac = function () { var k = $('okeyKutu'); if (k && window.CD_OKEY) window.CD_OKEY.ac(k, no); };
    if (window.CD_OKEY && oyunCssIndi) { oyunCss().then(ac); return; }
    if (!okeyIndi) okeyIndi = Promise.all([new Promise(function (ok, red) {
      var s = document.createElement('script'); s.src = B + OKEY_JS; s.onload = ok; s.onerror = function () { okeyIndi = null; red(); };
      document.head.appendChild(s);
    }), oyunCss()]);
    okeyIndi.then(ac, function () { var k = $('okeyKutu'); if (k) k.innerHTML = '<p class="m-err">Okey açılamadı. İnternet bağlantınızı kontrol edip sayfayı yenileyin.</p>'; });
  }
  function pageUye(p) {
    var ic; uyeYol = E ? [] : (p || []).slice(1);
    if (E) ic = '<div id="bilYonetim"></div><div id="uyeYonetim"><p class="muted">Üyeler yükleniyor…</p></div>';
    else if (!uyeOturum()) ic = uyeGirisForm('');
    else if (uyeVeri) { ic = uyeSayfaHtml(uyeVeri); setTimeout(uyeEkYukle, 0); setTimeout(uyeAcildi, 0); setTimeout(uyeDernek, 0); if (Date.now() - uyeZaman > 15000) uyeYukle(); }
    else { ic = '<p class="muted" style="font-size:19px">Yükleniyor…</p>'; uyeYukle(); }
    return band(E ? 'Üyeler' : uyeOturum() ? 'Üye Sayfam' : 'Üye Girişi', E ? 'Üye hesapları, telefon bildirimleri ve üyelere özel duyurular' : 'Derneğimizin üyelerine özel bölüm') +
      '<section class="section"><div class="container uye-in"><div class="box box-pad" id="uyeKutu">' + ic + '</div></div></section>';
  }
  function uyeGirisForm(msg) {
    return '<form class="m-form uye-form" data-uye-giris novalidate>' +
      '<p style="margin:0;font-size:19px">Kullanıcı adınızı ve şifrenizi dernek yönetiminden alabilirsiniz.</p>' +
      '<label class="m-l">Kullanıcı adı<input name="kullanici" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="30"></label>' +
      '<label class="m-l">Şifre<span class="uye-sifre"><input name="sifre" type="password" autocomplete="current-password" maxlength="72">' +
      '<button type="button" class="btn btn-light" data-uye-goster>Göster</button></span></label>' +
      '<p class="m-err" role="alert"' + (msg ? '' : ' hidden') + '>' + esc(msg) + '</p>' +
      '<button type="submit" class="btn">Giriş Yap</button>' +
      '<p class="muted small m-note">Şifrenizi unuttuysanız dernek yönetimine söyleyin, yenisini verirler.</p></form>';
  }
  /* Üye sayfasının bölümleri: Duyurular (#/uye), Paylaşımlarım (#/uye/paylasimlar), Mesajlar (#/uye/mesajlar; bir yazışma: #/uye/mesaj/<kişi>),
     Aidatım, Oylama ve Köy Rehberi (#/uye/aidat, /oylama, /rehber; kodu uye.js'te, yalnız giriş yapmış üyeye iner).
     Hepsi adresle açılır ki telefonun geri tuşu çalışsın. Kurallar ve sahiplik denetimi veritabanında: araclar/supabase-uye-paylasim.sql */
  var uyeYol = [], uyeZaman = 0;
  function uyeYeniler(v, kisi) {   // okunmamış mesaj sayısı (kisi verilirse yalnız ondan; null: yönetim)
    return C.arr(v.mesajlar).filter(function (m) { return m.yeni && (kisi === undefined || m.kisi === kisi); }).length;
  }
  var UYE_SEK = [['', 'Duyurular'], ['aidat', 'Aidatım'], ['oylama', 'Oylama'], ['rehber', 'Köy Rehberi'], ['paylasimlar', 'Paylaşımlarım'], ['mesajlar', 'Mesajlar']];
  function uyeSayfaHtml(v) {
    if (uyeYol[0] === 'mesaj') return uyeSohbetHtml(v, uyeYol[1] || 'yonetim');
    var s = UYE_SEK.some(function (x) { return x[0] && x[0] === uyeYol[0]; }) ? uyeYol[0] : '', n = uyeYeniler(v);
    return '<h2 class="uye-hos">Hoş geldiniz, ' + esc(v.ad) + '</h2>' +
      '<nav class="uye-sek" aria-label="Üye sayfası">' + UYE_SEK.map(function (x) {
        return '<a href="#/uye' + (x[0] ? '/' + x[0] : '') + '"' + (x[0] === s ? ' aria-current="page"' : '') + '>' + x[1] + (x[0] === 'mesajlar' && n ? '<b class="uye-say" aria-label="' + n + ' yeni mesaj">' + n + '</b>' : '') +
          (x[0] === 'oylama' ? '<b class="uye-say" data-ud-say hidden></b>' : '') + '</a>';
      }).join('') + '</nav>' + (s === 'paylasimlar' ? uyePaylasHtml(v) : s === 'mesajlar' ? uyeMesajlarHtml(v) : s ? '<div id="uyeDernek" data-b="' + s + '"><p class="ud-p muted">Yükleniyor…</p></div>' : uyeDuyuruHtml(v));
  }
  var UYE_JS = 'uye.js?v=20261231d1', uyeIndi = null;
  function uyeDernek() {
    if (E || !uyeOturum() || !document.querySelector('.uye-sek')) return;
    if (!uyeIndi) uyeIndi = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = B + UYE_JS; s.onload = ok; s.onerror = function () { uyeIndi = null; no(); };
      document.head.appendChild(s);
    });
    uyeIndi.then(function () {
      window.CD_UYE.ac({ oturum: function () { return (uyeOturum() || {}).oturum || ''; }, ad: function () { return uyeVeri ? uyeVeri.ad : ''; }, kapandi: uyeKapandi, hata: uyeHata, avatar: mAvatar, icon: icon, realLinks: realLinks });
    }, function () { var k = $('uyeDernek'); if (k) k.innerHTML = '<p class="m-err">Bu bölüm açılamadı. İnternet bağlantınızı kontrol edip sayfayı yenileyin.</p>'; });
  }
  function uyeDuyuruHtml(v) {
    var l = C.arr(v.icerik).map(function (i) {
      return '<article class="uye-ic"><p class="uye-ic-ust"><span class="uye-tur t-' + esc(i.tur) + '">' + esc(UYE_TUR[i.tur] || 'Duyuru') + '</span>' +
        '<span class="muted">' + esc(C.zaman ? C.zaman(i.created_at) : '') + '</span></p><h3>' + esc(i.baslik) + '</h3>' +
        (i.metin ? String(i.metin).split(/\n\s*\n/).map(function (p) { return '<p>' + esc(p.trim()).replace(/\n/g, '<br>') + '</p>'; }).join('') : '') +
        uyeEkHtml(i.ekler) + '</article>';
    }).join('');
    return (l || '<p style="font-size:19px">Şu an üyelere özel yeni bir duyuru yok.</p>') +
      '<div class="uye-alt"><details class="uye-sd"><summary class="btn btn-light">Şifremi değiştir</summary>' +
      '<form class="m-form" data-uye-sifre novalidate style="margin-top:14px">' +
      '<label class="m-l">Şu anki şifreniz<input name="eski" type="password" autocomplete="current-password" maxlength="72"></label>' +
      '<label class="m-l">Yeni şifre (en az 6 harf ya da rakam)<input name="yeni" type="password" autocomplete="new-password" maxlength="72"></label>' +
      '<p class="m-err" role="alert" hidden></p><button type="submit" class="btn">Yeni şifreyi kaydet</button></form></details>' +
      '<button type="button" class="btn btn-light" data-uye-cikis>Çıkış yap</button></div>';
  }

  /* Paylaşımlarım: üyenin yazıları, cevapları ve yorumları. Düzeltme de onaya düşer; onaylanana kadar sitede eski hâli durur. */
  var UYE_PT = { konu: 'Yazım', cevap: 'Cevabım', yorum: 'Yorumum' };
  function uyePaylasDurum(x) {
    return x.duzeltme === 'bekliyor' ? ['bekle', 'Düzeltmeniz onay bekliyor. Şimdilik eski hâli görünüyor.'] :
      x.duzeltme === 'red' ? ['red', 'Düzeltmeniz onaylanmadı. Sitede eski hâli duruyor.'] :
      x.durum === 'yayinda' ? ['tamam', 'Yayında'] : ['bekle', 'Yönetimin onayını bekliyor'];
  }
  function uyePaylasHtml(v) {
    var l = C.arr(v.paylasimlar).map(function (x) {
      var d = uyePaylasDurum(x), git = x.durum === 'yayinda' && (x.adres || (x.tur === 'yorum' ? '#/' + x.hedef_tur + '/' + encodeURIComponent(x.hedef) : ''));
      return '<article class="uye-ic" data-uye-p="' + esc(x.tur) + '-' + (+x.id) + '"><p class="uye-ic-ust"><span class="uye-tur">' + UYE_PT[x.tur] + '</span><span class="muted">' + esc(C.zaman(x.created_at)) + '</span></p>' +
        (x.tur === 'konu' ? '<h3>' + esc(x.baslik) + '</h3>' : x.nereye ? '<p class="muted uye-nereye">“' + esc(x.nereye) + '” için</p>' : '') +
        '<div class="uye-p-metin">' + mParas(x.metin) + '</div><p class="uye-durum d-' + d[0] + '">' + d[1] + '</p>' +
        '<div class="uye-p-alt"><button type="button" class="btn btn-light" data-uye-duzelt>' + icon('pen') + 'Düzelt</button>' + (git ? '<a class="btn btn-light" href="' + esc(git) + '">Sitede gör</a>' : '') + '</div></article>';
    }).join('');
    return (l || '<p style="font-size:19px">Henüz bir paylaşımınız yok. Giriş yaptığınız sürece yazı, cevap ve yorumlarınız kendi adınızla çıkar ve burada listelenir.</p>') +
      '<p style="margin:20px 0 0"><a class="btn" style="width:100%" href="#/meydan/yaz">' + icon('pen') + 'Yeni yazı paylaş</a></p>';
  }
  function uyeDuzeltForm(x) {
    var k = x.tur === 'konu';
    return '<form class="m-form" data-uye-duzelt-form novalidate>' +
      (k ? '<label class="m-l">Başlık<input name="baslik" maxlength="120" value="' + esc(x.baslik) + '"></label>' : '') +
      '<label class="m-l">' + UYE_PT[x.tur] + '<textarea name="metin" rows="' + (k ? 8 : 5) + '" maxlength="' + (k ? 4000 : 2000) + '">' + esc(x.metin) + '</textarea></label>' +
      '<p class="m-err" role="alert" hidden></p><button type="submit" class="btn">Düzeltmeyi gönder</button>' +
      '<button type="button" class="btn btn-light" data-uye-vazgec>Vazgeç</button>' +
      '<p class="muted small m-note">Düzeltmeniz, dernek yönetimi onayladıktan sonra sitede görünür.</p></form>';
  }
  function uyePBul(el) {
    var a = el.closest('[data-uye-p]'), k = a ? a.getAttribute('data-uye-p') : '';
    return uyeVeri ? C.arr(uyeVeri.paylasimlar).filter(function (x) { return x.tur + '-' + x.id === k; })[0] : null;
  }

  /* Mesajlar: dernek yönetimi ve öteki üyelerle yazışma. Yönetim üyelerin kendi aralarındaki yazışmayı göremez; yalnız şikâyet edilirse
     son 20 mesajın kopyası gider. Açık yazışma, sayfa ekrandayken yarım dakikada bir yenilenir. */
  function uyeKisi(v, id) { return C.arr(v.kisiler).filter(function (k) { return k.id === id; })[0] || null; }
  function uyeKisiSatir(id, ad, alt, n) {
    return '<a class="uye-kisi" href="#/uye/mesaj/' + esc(id || 'yonetim') + '" data-ad="' + esc(ad.toLocaleLowerCase('tr')) + '">' + (id ? mAvatar(ad) : '<img class="m-av" src="' + esc(img('images/logo-160.png')) + '" alt="" width="42" height="42">') +
      '<span class="uye-kisi-t"><b>' + esc(ad) + '</b>' + (alt ? '<span class="muted">' + esc(alt) + '</span>' : '') + '</span>' + (n ? '<b class="uye-say" aria-label="' + n + ' yeni mesaj">' + n + '</b>' : '') + '</a>';
  }
  function uyeMesajlarHtml(v) {
    var son = {}, sira = [];
    C.arr(v.mesajlar).slice().reverse().forEach(function (m) { var k = m.kisi || ''; if (!son[k]) { son[k] = m; if (k) sira.push(k); } });
    function alt(m) { return m ? (m.benden ? 'Siz: ' : '') + excerpt(m.metin, 60) : ''; }
    var kisiler = C.arr(v.kisiler), yazisan = sira.map(function (id) { return uyeKisi(v, id); }).filter(Boolean);
    var yeni = kisiler.filter(function (k) { return !son[k.id] && !k.kapali; });
    return '<div class="uye-kisiler">' + uyeKisiSatir('', 'Dernek Yönetimi', alt(son['']) || 'Yönetime yazmak için dokunun', uyeYeniler(v, null)) +
      yazisan.map(function (k) { return uyeKisiSatir(k.id, k.ad, k.engelli ? 'Engellediniz' : alt(son[k.id]), uyeYeniler(v, k.id)); }).join('') + '</div>' +
      (yeni.length ? '<h3 class="uye-kisi-h">Bir üyeye yazın</h3>' +
        (yeni.length > 8 ? '<label class="m-l">Üye ara<input type="search" data-uye-ara autocomplete="off" placeholder="Adını yazın"></label>' : '') +
        '<div class="uye-kisiler" id="uyeKisiler">' + yeni.map(function (k) { return uyeKisiSatir(k.id, k.ad, k.engelli ? 'Engellediniz' : '', 0); }).join('') + '</div>' : '') +
      '<p class="muted small" style="margin:16px 0 0">Üyelerle yazışmanızı yalnız siz ve yazıştığınız kişi görür. Birini şikâyet ederseniz son mesajlarınızın kopyası dernek yönetimine gider.</p>';
  }
  function uyeBalonlar(v, id) {
    var l = C.arr(v.mesajlar).filter(function (m) { return (m.kisi || 'yonetim') === id; });
    return l.length ? l.map(function (m) {
      return '<div class="uye-balon' + (m.benden ? ' ben' : '') + '" data-mid="' + (+m.id) + '"><p>' + esc(m.metin).replace(/\n/g, '<br>') + '</p><span>' + esc(C.zaman(m.created_at)) + '</span></div>';
    }).join('') : '<p class="muted uye-bos">Henüz mesaj yok. İlk mesajı siz yazın.</p>';
  }
  function uyeSohbetHtml(v, id) {
    var y = id === 'yonetim', k = y ? null : uyeKisi(v, id);
    if (!y && !k) return '<p style="font-size:19px">Bu üye bulunamadı.</p><p><a class="btn" href="#/uye/mesajlar">Mesajlara dön</a></p>';
    var gelen = !y && C.arr(v.mesajlar).some(function (m) { return m.kisi === id && !m.benden; });
    return '<p class="uye-geri"><a href="#/uye/mesajlar">‹ Mesajlar</a></p><h2 class="uye-hos">' + esc(y ? 'Dernek Yönetimi' : k.ad) + '</h2>' +
      '<div class="uye-sohbet" id="uyeSohbet" data-kisi="' + esc(id) + '" role="log" aria-live="polite">' + uyeBalonlar(v, id) + '</div>' +
      (k && (k.engelli || k.kapali) ? '<p class="uye-durum d-red">' + (k.engelli ? 'Bu üyeyi engellediniz. Birbirinize yazamazsınız.' : 'Bu üyenin hesabı kapalı.') + '</p>' :
        '<form class="m-form" data-uye-mesaj novalidate><label class="m-l">Mesajınız<textarea name="metin" rows="3" maxlength="3000"></textarea></label>' +
        '<p class="m-err" role="alert" hidden></p><button type="submit" class="btn">' + icon('mail') + 'Gönder</button></form>') +
      (k ? '<div class="uye-kisi-alt">' + (k.engelli ? '<button type="button" class="btn btn-light" data-uye-ki="engel_kaldir">Engeli kaldır</button>' :
        '<button type="button" class="btn btn-light" data-uye-ki="engelle">Engelle</button>') +
        (gelen ? '<button type="button" class="btn btn-light" data-uye-ki="sikayet">Yönetime şikâyet et</button>' : '') + '</div><div id="uyeKiSor"></div>' : '');
  }
  function uyeSohbetGuncelle() {   // yalnız mesaj listesi değişir; yazılmakta olan mesaj silinmez
    var s = $('uyeSohbet'); if (!s || !uyeVeri) return false;
    if (s.getAttribute('data-kisi') !== (uyeYol[1] || 'yonetim')) return false;
    var h = uyeBalonlar(uyeVeri, s.getAttribute('data-kisi'));
    if (s._h !== h) { s._h = h; s.innerHTML = h; s.scrollTop = s.scrollHeight; }
    uyeAcildi(); return true;
  }
  // Açılan yazışma: en alta kayar, gelenler okundu sayılır
  function uyeAcildi() {
    var s = $('uyeSohbet'), o = uyeOturum(); if (!s || !o || !uyeVeri || document.hidden) return;
    if (!s._h) { s._h = s.innerHTML; s.scrollTop = s.scrollHeight; }
    var id = s.getAttribute('data-kisi'), kisi = id === 'yonetim' ? null : id, son = 0;
    C.arr(uyeVeri.mesajlar).forEach(function (m) { if (m.yeni && m.kisi === kisi) { son = Math.max(son, m.id); m.yeni = false; } });
    if (son) C.sb('/rpc/uye_mesaj_okudum', { method: 'POST', body: { oturum: o.oturum, son: son, kisi: kisi } }).catch(function () { /* bir dahaki açılışta */ });
  }
  setInterval(function () { if (!document.hidden && $('uyeSohbet') && uyeOturum()) uyeYukle(); }, 30000);
  function uyeKapandi() { uyeKaydet(null); uyeVeri = null; uyeKutu(uyeGirisForm('Oturumunuz kapanmış. Lütfen yeniden giriş yapın.')); }
  document.addEventListener('input', function (e) {
    if (!e.target.matches || !e.target.matches('[data-uye-ara]')) return;
    var q = e.target.value.trim().toLocaleLowerCase('tr');
    $('uyeKisiler').querySelectorAll('.uye-kisi').forEach(function (a) { a.hidden = a.getAttribute('data-ad').indexOf(q) < 0; });
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-uye-duzelt-form],form[data-uye-mesaj]');
    if (!f) return;
    e.preventDefault();
    var o = uyeOturum(), err = f.querySelector('.m-err'), btn = f.querySelector('button[type=submit]'), label = btn.innerHTML, metin = f.elements.metin.value.trim();
    function hata(t, n) { btn.disabled = false; btn.innerHTML = label; err.textContent = t; err.hidden = false; if (n) f.elements[n].focus(); }
    if (!o) return uyeKapandi();
    if (f.hasAttribute('data-uye-mesaj')) {
      if (!metin) return hata('Lütfen mesajınızı yazın.', 'metin');
      var id = $('uyeSohbet').getAttribute('data-kisi');
      err.hidden = true; btn.disabled = true; btn.textContent = 'Gönderiliyor…';
      C.sb('/rpc/uye_mesaj_yaz', { method: 'POST', body: { oturum: o.oturum, metin: metin, kisi: id === 'yonetim' ? null : id } }).then(function (r) {
        if (r && r.hata === 'oturum') return uyeKapandi();
        if (!r || !r.tamam) return hata(r && r.hata === 'engel' ? 'Bu üyeye mesaj gönderilemiyor.' : r && r.hata === 'cok' ? 'Çok fazla mesaj gönderdiniz. Lütfen biraz sonra tekrar deneyin.' : 'Mesaj gönderilemedi.');
        btn.disabled = false; btn.innerHTML = label; f.reset();
        if (uyeVeri) uyeVeri.mesajlar = r.mesajlar;
        uyeSohbetGuncelle();
      }).catch(function (er) { hata(uyeHata(er)); });
      return;
    }
    var x = uyePBul(f), baslik = f.elements.baslik ? f.elements.baslik.value.trim() : '';
    if (!x) return;
    if (x.tur === 'konu' && baslik.length < 3) return hata('Lütfen yazınıza bir başlık yazın.', 'baslik');
    if (metin.length < 2) return hata('Lütfen yazınızı yazın.', 'metin');
    if (metin === x.metin && (x.tur !== 'konu' || baslik === x.baslik)) return hata('Henüz bir şey değiştirmediniz.', 'metin');
    err.hidden = true; btn.disabled = true; btn.textContent = 'Gönderiliyor…';
    C.sb('/rpc/uye_duzelt', { method: 'POST', body: { oturum: o.oturum, tur: x.tur, kayit: x.id, baslik: baslik, metin: metin } }).then(function (r) {
      if (r && r.hata === 'oturum') return uyeKapandi();
      if (!r || !r.tamam) return hata(r && r.hata === 'yok' ? 'Bu paylaşım artık yok ya da az önce değişti. Sayfayı yenileyip tekrar deneyin.' : 'Yazınız çok kısa ya da çok uzun.');
      f.removeAttribute('data-uye-duzelt-form');   // yenilenirken açık form engel olmasın
      return uyeYukle().then(function () { alertUye('Düzeltmeniz alındı. Dernek yönetimi onaylayınca sitede görünecek.'); });
    }).catch(function (er) { hata(uyeHata(er)); });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-uye-duzelt],[data-uye-vazgec],[data-uye-ki],[data-uye-ki-evet],[data-uye-ki-hayir]');
    if (!b) return;
    if (b.hasAttribute('data-uye-duzelt')) {
      var x = uyePBul(b), a = b.closest('[data-uye-p]');
      if (x) { a.innerHTML = uyeDuzeltForm(x); a.querySelector('textarea').focus(); }
      return;
    }
    if (b.hasAttribute('data-uye-vazgec')) { uyeKutu(uyeSayfaHtml(uyeVeri)); return; }
    var sor = $('uyeKiSor'), islem = b.getAttribute('data-uye-ki');
    if (b.hasAttribute('data-uye-ki-hayir')) { sor.innerHTML = ''; return; }
    if (islem && islem !== 'engel_kaldir') {
      sor.innerHTML = '<div class="uye-sor" role="alert"><p>' + (islem === 'sikayet' ? 'Bu kişiyle son 20 mesajınızın kopyası dernek yönetimine gönderilecek ve kişi engellenecek. Emin misiniz?' : 'Bu üye size, siz de ona yazamayacaksınız. İstediğiniz zaman engeli kaldırabilirsiniz.') + '</p>' +
        '<button type="button" class="btn" data-uye-ki-evet="' + islem + '">' + (islem === 'sikayet' ? 'Evet, şikâyet et' : 'Evet, engelle') + '</button><button type="button" class="btn btn-light" data-uye-ki-hayir>Vazgeç</button></div>';
      sor.querySelector('button').focus();
      return;
    }
    islem = islem || b.getAttribute('data-uye-ki-evet');
    var o = uyeOturum(); if (!o) return uyeKapandi();
    b.disabled = true;
    C.sb('/rpc/uye_kisi_islem', { method: 'POST', body: { oturum: o.oturum, kisi: $('uyeSohbet').getAttribute('data-kisi'), islem: islem } }).then(function (r) {
      if (r && r.hata === 'oturum') return uyeKapandi();
      if (!r || !r.tamam) throw {};
      return uyeYukle(true).then(function () { alertUye(islem === 'sikayet' ? 'Şikâyetiniz dernek yönetimine iletildi.' : islem === 'engelle' ? 'Üye engellendi.' : 'Engel kaldırıldı.'); });
    }).catch(function (er) { b.disabled = false; sor.innerHTML = '<p class="m-err" role="alert">' + esc(uyeHata(er)) + '</p>'; });
  });
  /* Ekler: fotoğraflar küçük önizleme (dokununca büyür), belgeler büyük "Belgeyi aç" düğmesi.
     Dosyalar gizli kovada; bağlantıları "uye-ek" fonksiyonu giriş koduna bakıp 1 saatlik verir (C.uyeEk). Sayfada adres saklanmaz. */
  var UEK_UZ = { pdf: 'PDF', doc: 'Word', docx: 'Word', xls: 'Excel', xlsx: 'Excel' };
  var uekUrl = {}, uekZaman = 0, uekYuk = null;
  var UEK_SVG = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>';
  function uyeEkHtml(ekler) {
    ekler = Array.isArray(ekler) ? ekler : [];
    if (!ekler.length) return '';
    var f = ekler.filter(function (e) { return e.tur === 'foto'; }), b = ekler.filter(function (e) { return e.tur !== 'foto'; });
    return (f.length ? '<div class="uek-fotos" data-uek-list="' + f.map(function (e) { return e.id; }).join(',') + '">' + f.map(function (e, n) {
      return '<button type="button" class="uek-foto" data-uek-foto="' + n + '" data-uek="' + e.id + '" aria-label="Fotoğrafı büyüt (' + (n + 1) + ' / ' + f.length + ')">' +
        '<img alt="' + esc(e.ad) + '" data-uek-img="' + e.id + '"' + (e.genislik && e.yukseklik ? ' width="' + (+e.genislik) + '" height="' + (+e.yukseklik) + '"' : '') + '></button>';
    }).join('') + '</div>' : '') +
      b.map(function (e) {
        var uz = UEK_UZ[String(e.ad || '').split('.').pop().toLowerCase()] || 'Belge';
        return '<div class="uek-belge"><a class="btn uek-ac" data-uek-ac="' + e.id + '" target="_blank" rel="noopener" aria-disabled="true">' + UEK_SVG +
          '<span>Belgeyi aç<small>' + uz + ', ' + esc(C.boyutYaz(e.boyut)) + ' · ' + esc(e.ad) + '</small></span></a>' +
          '<a class="btn btn-light uek-indir" data-uek-indir="' + e.id + '" aria-disabled="true">İndir</a></div>';
      }).join('');
  }
  function uyeEkDoldur() {
    var k = $('uyeKutu'); if (!k) return;
    k.querySelectorAll('[data-uek-img]').forEach(function (im) { var u = uekUrl[im.getAttribute('data-uek-img')]; if (u) im.src = u.kucuk || u.url; });
    k.querySelectorAll('[data-uek-ac]').forEach(function (a) { var u = uekUrl[a.getAttribute('data-uek-ac')]; if (u) { a.href = u.url; a.removeAttribute('aria-disabled'); } });
    k.querySelectorAll('[data-uek-indir]').forEach(function (a) { var u = uekUrl[a.getAttribute('data-uek-indir')]; if (u) { a.href = u.indir || u.url; a.removeAttribute('aria-disabled'); } });
  }
  function uyeEkYukle(zorla) {
    var o = uyeOturum(), k = $('uyeKutu');
    if (E || !o || !k || !k.querySelector('[data-uek],[data-uek-ac]')) return Promise.resolve();
    if (!zorla && Date.now() - uekZaman < 45 * 60000) { uyeEkDoldur(); return Promise.resolve(); }
    if (uekYuk) return uekYuk;
    uekYuk = C.uyeEk({ islem: 'ac', oturum: o.oturum }).then(function (r) {
      uekYuk = null; uekUrl = (r && r.ekler) || {}; uekZaman = Date.now(); uyeEkDoldur();
    }).catch(function (er) {
      uekYuk = null;
      if (er && er.status === 401) { uyeKaydet(null); uyeVeri = null; uyeKutu(uyeGirisForm('Oturumunuz kapanmış. Lütfen yeniden giriş yapın.')); return; }
      var k = $('uyeKutu');
      if (k && !k.querySelector('.uek-hata')) k.querySelector('.uye-sek').insertAdjacentHTML('afterend', '<p class="m-err uek-hata">Ekli dosyalar şu an açılamıyor. ' + (er && er.status === 'net' ? 'İnternet bağlantınızı kontrol edin.' : 'Lütfen biraz sonra sayfayı yenileyin.') + '</p>');
    });
    return uekYuk;
  }
  // bağlantılar 1 saat geçerli: uzun süre açık kalan sayfaya dönülünce yenilenir
  document.addEventListener('visibilitychange', function () { if (!document.hidden && uekZaman && Date.now() - uekZaman > 45 * 60000) uyeEkYukle(true); });
  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-uek-foto]');
    if (f) {
      var kutu = f.closest('[data-uek-list]'), ids = kutu.getAttribute('data-uek-list').split(',');
      var list = ids.map(function (id) { var u = uekUrl[id], im = kutu.querySelector('[data-uek-img="' + id + '"]'); return u ? { src: u.url, cap: im ? im.alt : '' } : null; }).filter(Boolean);
      if (list.length) openV(list, Math.min(+f.getAttribute('data-uek-foto'), list.length - 1));
      return;
    }
    var a = e.target.closest('[data-uek-ac],[data-uek-indir]');
    if (!a) return;
    if (a.getAttribute('aria-disabled') === 'true') { e.preventDefault(); uyeEkYukle(true); return; }
    if (Date.now() - uekZaman > 55 * 60000) {   // bağlantının süresi dolmak üzere: yenile, aynı sekmede aç
      e.preventDefault();
      var id = a.getAttribute('data-uek-ac') || a.getAttribute('data-uek-indir'), indir = a.hasAttribute('data-uek-indir');
      uyeEkYukle(true).then(function () { var u = uekUrl[id]; if (u) location.href = indir ? (u.indir || u.url) : u.url; });
    }
  });
  function uyeKutu(html) { var k = $('uyeKutu'); if (k) { k.innerHTML = html; realLinks(k); uyeEkYukle(); uyeDernek(); } }
  function uyeHata(er) {
    if (er && er.status === 'net') return 'İnternet bağlantısı yok gibi görünüyor. Bağlantınızı kontrol edip tekrar deneyin.';
    if (er && er.status === 404) return 'Üye girişi çok yakında açılacak.';
    return 'Bir sorun çıktı. Lütfen biraz sonra tekrar deneyin.' + (er && er.status ? ' (Hata ' + er.status + ')' : '');
  }
  // Üye bilgisini yeniler. tam: açık yazışma da baştan çizilir (engel durumu değişince)
  function uyeYukle(tam) {
    var o = uyeOturum(); if (!o) return Promise.resolve();
    if (uyeYuk) return uyeYuk.then(function () { return tam ? uyeYukle(tam) : null; });
    uyeYuk = C.sb('/rpc/uye_sayfa', { method: 'POST', body: { oturum: o.oturum } }).then(function (v) {
      uyeYuk = null;
      var simdi = uyeOturum(); if (!simdi || simdi.oturum !== o.oturum) return;   // bu arada çıkış yapıldı ya da başkası girdi
      if (!v) { uyeKapandi(); return; }
      uyeVeri = v; uyeZaman = Date.now();
      if (v.ad && v.ad !== simdi.ad) uyeKaydet({ oturum: o.oturum, ad: v.ad });
      var k = $('uyeKutu'); if (!k || E) return;
      if (!tam && uyeSohbetGuncelle()) return;
      if (!tam && k.querySelector('form[data-uye-duzelt-form],.uye-sd[open],#uyeDernek') || document.activeElement && document.activeElement.matches('[data-uye-ara]')) return;   // yazılan silinmesin
      uyeKutu(uyeSayfaHtml(v)); uyeAcildi();
    }).catch(function (er) { uyeYuk = null; if (!uyeVeri) uyeKutu('<p class="m-err">' + esc(uyeHata(er)) + '</p>'); });
    return uyeYuk;
  }
  function uyeGirisMesaj(r) {
    if (r.hata === 'kilit') return 'Çok fazla hatalı deneme yapıldı. Güvenliğiniz için bu hesap ' + r.dakika + ' dakika kilitlendi. Lütfen ' + r.dakika + ' dakika sonra tekrar deneyin.';
    if (r.hata === 'engel') return 'Bu cihazdan çok fazla hatalı deneme yapıldı. Lütfen ' + r.dakika + ' dakika sonra tekrar deneyin.';
    return 'Kullanıcı adı ya da şifre yanlış.' + (r.kalan && r.kalan <= 2 ? ' ' + r.kalan + ' deneme hakkınız kaldı, sonra hesap 10 dakika kilitlenir.' : ' Büyük-küçük harfe dikkat edin.');
  }
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-uye-giris],form[data-uye-sifre]');
    if (!f) return;
    e.preventDefault();
    var err = f.querySelector('.m-err'), btn = f.querySelector('button[type=submit]'), label = btn.innerHTML;
    function hata(t, n) { err.textContent = t; err.hidden = false; if (n && f.elements[n]) f.elements[n].focus(); }
    function bitti() { btn.disabled = false; btn.innerHTML = label; }
    if (f.hasAttribute('data-uye-giris')) {
      var k = f.elements.kullanici.value.trim(), s = f.elements.sifre.value;
      if (!k) return hata('Lütfen kullanıcı adınızı yazın.', 'kullanici');
      if (!s) return hata('Lütfen şifrenizi yazın.', 'sifre');
      err.hidden = true; btn.disabled = true; btn.textContent = 'Giriş yapılıyor…';
      C.sb('/rpc/uye_giris', { method: 'POST', body: { kullanici: k, sifre: s } }).then(function (r) {
        bitti();
        if (!r || !r.oturum) { f.elements.sifre.value = ''; return hata(uyeGirisMesaj(r || {}), 'sifre'); }
        uyeKaydet({ oturum: r.oturum, ad: r.ad });
        uyeVeri = null; uyeKutu('<p class="muted" style="font-size:19px">Yükleniyor…</p>'); uyeYukle();
      }).catch(function (er) { bitti(); hata(uyeHata(er)); });
      return;
    }
    var eski = f.elements.eski.value, yeni = f.elements.yeni.value;
    if (!eski) return hata('Lütfen şu anki şifrenizi yazın.', 'eski');
    if (yeni.length < 6) return hata('Yeni şifre en az 6 karakter olmalı.', 'yeni');
    err.hidden = true; btn.disabled = true; btn.textContent = 'Kaydediliyor…';
    C.sb('/rpc/uye_sifre_degistir', { method: 'POST', body: { oturum: (uyeOturum() || {}).oturum, eski: eski, yeni: yeni } }).then(function (r) {
      bitti();
      if (r && r.tamam) { f.reset(); err.hidden = true; f.parentNode.open = false; alertUye('Şifreniz değişti. Bir dahaki girişte yeni şifrenizi kullanın.'); return; }
      if (r && r.hata === 'oturum') { uyeKaydet(null); uyeKutu(uyeGirisForm('Oturumunuz kapanmış. Lütfen yeniden giriş yapın.')); return; }
      hata(r && r.hata === 'kilit' ? uyeGirisMesaj(r) : r && r.hata === 'kisa' ? 'Yeni şifre en az 6 karakter olmalı.' : 'Şu anki şifreniz yanlış.', r && r.hata === 'kisa' ? 'yeni' : 'eski');
    }).catch(function (er) { bitti(); hata(uyeHata(er)); });
  });
  function alertUye(t) {
    var k = $('uyeKutu'); if (!k) return;
    var p = document.createElement('p'); p.className = 'm-thanks'; p.setAttribute('role', 'status'); p.textContent = t;
    k.insertBefore(p, k.firstChild);
  }
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-uye-goster]');
    if (g) {
      var i = g.parentNode.querySelector('input'), acik = i.type === 'password';
      i.type = acik ? 'text' : 'password'; g.textContent = acik ? 'Gizle' : 'Göster'; return;
    }
    if (e.target.closest('[data-uye-cikis]')) {
      var o = uyeOturum();
      if (o) C.sb('/rpc/uye_cikis', { method: 'POST', body: { oturum: o.oturum } }).catch(function () { /* yok say */ });
      uyeKaydet(null); uyeVeri = null; uyeKutu(uyeGirisForm(''));
    }
  });

  /* Hakkımızda: yalnız dernekle ilgili bilgiler. Eski İletişim sayfasının içeriği (adres, harita) de burada; #/iletisim buraya açılır.
     Köyün ve köprünün tarihi Tarihimiz sayfasında (pageTarih). */
  function pageAbout() {
    var d = data.dernek, mail = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(d.eposta || '') ? d.eposta : '';
    var paras = String(d.hakkimizda || '').split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var kasa = (d.kasa || d.gelir || d.gider) ? '<div class="box box-pad"' + ed('dernek:kasa') + ' style="margin-top:20px"><h3>Kasa Durumu</h3>' +
      (d.kasa_donem ? '<p class="muted small" style="margin:-4px 0 10px">' + esc(d.kasa_donem) + '</p>' : '') + '<div class="kasa">' +
      (d.gelir ? '<div><span>Gelir</span><b>' + esc(d.gelir) + ' ₺</b></div>' : '') +
      (d.gider ? '<div><span>Gider</span><b>' + esc(d.gider) + ' ₺</b></div>' : '') +
      (d.kasa ? '<div class="total"><span>Kasadaki para</span><b>' + esc(d.kasa) + ' ₺</b></div>' : '') + '</div></div>' : '';
    var kurul = boardsSection(d);
    var links = [['neler-yapiyoruz', 'Faaliyetlerimiz']];
    if (kurul) links.push(['kurullar', 'Kurullar']);
    links.push(['bize-ulasin', 'İletişim'], ['dernek-konum', 'Konum']);
    return band('Hakkımızda', 'Köprüköy Çeşnigir Kültür Sosyal Yardımlaşma ve Dayanışma Derneği') + bolumler(links) +
      '<section class="section"><div class="container grid-main"><div>' +
      '<div class="box box-pad"' + ed('dernek:hakkimizda') + ' style="display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap"><img src="' + B + 'images/logo.png" alt="Çeşnigir-Der logosu" width="120" height="120" style="flex:none">' +
      '<div style="flex:1 1 260px">' + paras.map(function (s) { return '<p style="margin:0 0 12px">' + esc(s) + '</p>'; }).join('') + '</div></div>' +
      '<div class="sec-head" id="neler-yapiyoruz" style="margin-top:30px"><h2>Faaliyetlerimiz</h2></div>' +
      '<ul class="check-list">' +
      '<li>Köyümüze ve bölgemize ilişkin haber ve duyuruları hemşehrilerimize ulaştırmak</li>' +
      '<li>Düğün, nişan, mevlit ve cenaze gibi özel günleri etkinlik takviminde duyurmak</li>' +
      '<li>Hemşehrilerimiz arasında sosyal yardımlaşmaya ve dayanışmaya vesile olmak</li>' +
      '<li>Çeşnigir Köprüsü\'nü ve <a href="#/tarihimiz">Köprüköy\'ün tarihini</a> tanıtmak, kültürel mirasımızı gelecek kuşaklara aktarmak</li>' +
      '<li>Köyümüzde yaşayan ve gurbette bulunan hemşehrilerimiz arasındaki bağı güçlendirmek</li></ul>' +
      '</div><aside><div class="box box-pad"' + ed('dernek:kisiler') + '><h3>Dernek Bilgileri</h3><ul class="facts">' +
      (E ? peopleRows(d, true) : '') +   // ziyaretçide başkan adları burada tekrar etmesin (Derneğimiz ve Kurullar'da zaten var)

      '<li><span>Kuruluş</span>Aralık 2025</li>' +
      '<li><span>Açılış töreni</span>6 Eylül 2026</li>' +
      (mail ? '<li><span>E-posta</span><a href="mailto:' + esc(mail) + '">' + esc(mail) + '</a></li>' : '') +
      (instagram(d) ? '<li><span>Instagram</span><a href="' + instagram(d).url + '" target="_blank" rel="noopener">Instagram hesabımız</a></li>' : '') +
      (facebook(d) ? '<li><span>Facebook</span><a href="' + esc(facebook(d)) + '" target="_blank" rel="noopener">Facebook grubumuz</a></li>' : '') +
      '<li><span>Adres</span>' + esc(d.adres || 'Köprüköy, Keskin / Kırıkkale') + '</li>' +
      '<li><span>Konum</span><a href="' + MAP + '" target="_blank" rel="noopener">Haritada aç</a></li>' +
      '</ul></div>' + (kasa || (E ? '<div' + ed('dernek:kasa') + ' style="margin-top:20px"></div>' : '')) + '</aside></div></section>' +
      dernekFotoSection(d) + kurul + buSection() +
      '<section class="section alt"><div class="container"><div class="sec-head"><h2 id="dernek-konum">Dernek Binası ve Konum</h2></div>' +
      '<p style="margin:0 0 14px">' + esc(d.adres || 'Köprüköy, Keskin / Kırıkkale') + ' · <a href="' + MAP + '" target="_blank" rel="noopener">Haritada aç</a></p>' +
      '<div class="box"><iframe class="map" title="Çeşnigir-Der haritası" loading="lazy" ' +
      'src="https://www.google.com/maps?q=39.5765122,33.4357454&z=17&output=embed"></iframe></div></div></section>' +
      '<section class="section"><div class="container"><div class="pair" style="margin-bottom:0">' +
      '<div class="box box-pad"><h3>Tarihimiz</h3><p>Çeşnigir Köprüsü\'nün tanıtımı, teknik bilgileri, "Çeşnigir" adının anlamı ve köyümüzün kaynaklı tarihçesi.</p>' +
      '<a class="btn" href="#/tarihimiz">Tarihimizi oku</a></div>' +
      '<div class="box box-pad"><h3>Gezilecek Yerler</h3><p>Çeşnigir Kanyonu mesire alanı, seyir terasları, tekne turu, yürüyüş yolu, Büklükale ören yeri ve Sulu Mağara.</p>' +
      '<a class="btn" href="#/gezilecek-yerler">Gezilecek yerleri gör</a></div>' +
      '</div>' +
      '</div></section>';
  }

  function rows(list) {
    return '<ul class="facts">' + list.map(function (r) { return '<li><span>' + r[0] + '</span>' + r[1] + '</li>'; }).join('') + '</ul>';
  }

  /* Hakkımızda: başkanın fotoğrafı ve derneğin toplu fotoğrafı (ikisi de Galeri > Derneğimizden'deki kareler).
     Fotoğraflar kırpılmaz (16:9, tam hâli); toplu fotoğraf ve düğme Derneğimizden sekmesine götürür. */
  function dernekFotoSection(d) {
    var bf = B + 'images/galeri-26.jpg', tf = B + 'images/galeri-07.jpg', ad = d.baskan || 'Bekir BAŞKAYA';
    return '<section class="section alt"><div class="container"><div class="sec-head"><h2>Derneğimiz</h2></div><div class="pair df-pair">' +
      '<figure class="box df-kart"><img ' + kSet(bf) + ' alt="Dernek Başkanımız ' + esc(ad) + ', Çeşnigir-Der dernek odasında başkanlık masasında" width="1600" height="900" loading="lazy">' +
      '<figcaption><span>Dernek Başkanımız</span><b>' + esc(ad) + '</b></figcaption></figure>' +
      '<figure class="box df-kart"><a href="#/fotograflar/dernek"><img ' + kSet(tf) + ' alt="Çeşnigir-Der yönetimi ve üyeleri dernek odasında toplu hatıra fotoğrafında, Köprüköy" width="1600" height="900" loading="lazy"></a>' +
      '<figcaption><span>Dernek odamızda toplu hatıra fotoğrafı</span><a class="btn" href="#/fotograflar/dernek">Derneğimizden fotoğraflar</a></figcaption></figure>' +
      '</div></div></section>';
  }

  /* Kurullar: panelde her satıra bir isim yazılır; görev varsa isimden sonra tireyle ("Ad Soyad - Sayman") */
  function boardList(t) {
    return String(t || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) {
      var m = /^(.*?)\s+[-–—:]\s+(.+)$/.exec(x);
      return '<li><b>' + esc(m ? m[1] : x) + '</b>' + (m ? '<span>' + esc(m[2]) + '</span>' : '') + '</li>';
    }).join('');
  }
  function boardsSection(d) {
    var y = boardList(d.yonetim_kurulu), n = boardList(d.denetim_kurulu);
    if (!y && !n) return E ? '<section class="section"><div class="container"' + ed('dernek:kurullar') + '></div></section>' : '';
    return '<section class="section" id="kurullar"><div class="container"><div class="sec-head"' + ed('dernek:kurullar') + '><h2>Dernek Kurulları</h2></div><div class="pair" style="margin-bottom:0">' +
      (y ? '<div class="box box-pad"><h3>Yönetim Kurulu</h3><ol class="kurul">' + y + '</ol></div>' : '') +
      (n ? '<div class="box box-pad"><h3>Denetim Kurulu</h3><ol class="kurul">' + n + '</ol></div>' : '') +
      '</div></div></section>';
  }

  function para(t) { return '<p>' + t + '</p>'; }
  function figure(file, alt, cap) {
    return '<figure class="fig"><img ' + kSet(B + 'images/' + file) + ' alt="' + alt + '" loading="lazy"><figcaption>' + cap + '</figcaption></figure>';
  }

  /* Tarihçe kaynakları: [ad, adres] bağlantılı, düz yazı bağlantısız (arşiv künyesi, basılı kitap) */
  var K = {
    pehl: ['Pehlivanlı, Yedi Kıta 2012', 'https://pusulagazetesi.net/kose-yazilari/osmanlilarda_yol_emniyeti-1242'],
    kosan: ['O. Zengin Koşan, "Antik Çağ\'da Kızılırmak", Gaziantep Üniversitesi Sosyal Bilimler Dergisi 20(3), 2021, s. 1036-1037', 'https://dergipark.org.tr/en/download/article-file/1673482'],
    gg: 'J. Garstang ve O. R. Gurney, The Geography of the Hittite Empire, 1959',
    vikiKoy: ['Vikipedi, Köprüköy (Keskin)', 'https://tr.wikipedia.org/wiki/K%C3%B6pr%C3%BCk%C3%B6y,_Keskin'],
    kure: ['KÜRE Ansiklopedi, Çeşnigir Köprüsü', 'https://kureansiklopedi.com/tr/detay/cesnigir-koprusu-7f5c9'],
    kkTanitim: ['Kırıkkale Turizm ve Tanıtım Portalı', 'https://www.kirikkale.com.tr/mekan/cesnigir'],
    deprem: ['Yeni Ankara, 1938 depremi', 'https://www.yeniankara.com.tr/turkiye-haberleri/ankarada-binalari-catlatan-keskini-yikan-deprem-19-nisan-1938in-kayitlara-gecen-agir-bilancosu-188563'],
    tekne: ['Türkiye Gazetesi', 'https://www.turkiyegazetesi.com.tr/gundem/bakan-kurumdan-tarihi-bolgede-tekne-turu-717166'],
    acilis: ['İl Gazetesi', 'https://www.ilgazetesi.com.tr/koprukoy-cesnigir-der-kapilarini-aciyor-6-eylul-pazar-gunu-buyuk-acilis-toreni-var-334738h.htm'],
    ataAns: ['Atatürk Ansiklopedisi, Mustafa Kemal Paşa\'nın Ankara\'ya Gelişi', 'https://ataturkansiklopedisi.gov.tr/detay/385/Mustafa-Kemal-Pa%C5%9Fa%E2%80%99n%C4%B1n-Ankara%E2%80%99ya-Geli%C5%9Fi-(27-Aral%C4%B1k-1919)'],
    atam: ['G. Çaykıran, Atatürk Araştırma Merkezi Dergisi 108, 2023, s. 337', 'https://atamdergi.gov.tr/tam-metin/1101/tur'],
    satan: ['Prof. Dr. A. Satan, "Millî Mücadelenin Kalpgâhı: Ankara\'nın Millî Mücadele Merkezi Olma Süreci", TÜBA, s. 115-117 (H. Gerede ve M. M. Kansu\'nun anılarına dayanır)', 'https://www.tuba.gov.tr/files/yayinlar/tarih-serisi/TUBA-978-625-8352-74-0_ch03.pdf'],
    ozkan: ['A. Ateş Özkan, "Anadolu ve Balkan Yapılarındaki Mimarlık Söylencelerinde İnsan Kurbanı Motifi", Hacettepe Üniversitesi Türkiyat Araştırmaları Dergisi 44, 2026, s. 319-320', 'https://dergipark.org.tr/tr/download/article-file/4744013'],
    ozcelik: 'B. Özçelik, Kırıkkale Karakeçilileri\'nin Halkbilimi Derlemeleri, 1995',
    culpan: 'Cevdet Çulpan, Türk Taş Köprüleri, 2002',
    ahiEvran: ['Kırşehir Ahi Evran Üniversitesi, Büklükale kazısı', 'https://ahievran.edu.tr/en/archive-news/7205-kaeu-faculty-member-discovered-a-palace-built-in-the-buklukale-area-in-the-20th-century-bc'],
    hdn23: ['Hürriyet Daily News, 30 Haziran 2023', 'https://hurriyetdailynews.com/japanese-archaeologist-unearths-hittite-remains-184319'],
    hdnIsk: ['Hürriyet Daily News, Büklükale\'de İskender dönemi izleri', 'https://www.hurriyetdailynews.com/excavations-uncover-traces-of-alexander-the-great-era-site-223825'],
    sabah23: ['Daily Sabah, 19 Haziran 2023', 'https://www.dailysabah.com/arts/japanese-archaeologist-reveal-1st-settlement-of-cimmerians-in-anatolia/news'],
    matsu: ['K. Matsumura ve M. Weeden, "Büklükale in the Hittite Period"', 'https://discovery.ucl.ac.uk/id/eprint/10198203/'],
    tdv: ['A. Taneri, "Çaşnigîr", TDV İslâm Ansiklopedisi 8, 1993', 'https://islamansiklopedisi.org.tr/casnigir'],
    nisanyan: ['Nişanyan Yeradları, Köprüköy (Keskin)', 'https://www.nisanyanyeradlari.com/?yer=K%C3%B6pr%C3%BCk%C3%B6y'],
    kardes: ['Mehmet Bektaş\'ın anıları, aktaran Adnan Yılmaz', 'https://www.adnanyilmaz.com.tr/2020/01/28/100-yilinda-samsundan-kirsehire-gelen-mustafa-kemal-pasa/']
  };
  function srcHtml(list, etiket) {
    if (!list || !list.length) return '';
    return '<small class="t-src">' + (etiket || 'Kaynak') + ': ' + list.map(function (k) {
      return typeof k === 'string' ? esc(k) : '<a href="' + esc(k[1]) + '" target="_blank" rel="noopener">' + esc(k[0]) + '</a>';
    }).join(' · ') + '</small>';
  }

  var TARIH = [
    ['MÖ 3000 civarı', 'Köprünün karşısındaki Büklükale tepesinde ilk yerleşim kurulur. Irmağın en dar yeri olan bu geçitte Osmanlı dönemine kadar yaşanır.', [K.ahiEvran, K.sabah23]],
    ['Rivayet: MÖ 6. yüzyıl', 'Herodot, Lidya Kralı Kroisos\'un Kızılırmak\'ı köprülerden geçtiğini düşündüğünü yazar; ancak yer adı vermez. Bu geçişin bugünkü köprünün yerindeki daha eski bir köprüden olabileceği öne sürülmüştür (O\'Grady, 2002); bunu kesinleştiren bir belge yoktur.', [K.kosan, K.gg]],
    ['13. yüzyıl (tahmin)', 'Köprünün yapım tarihi kesin bilinmiyor; 13. yüzyılda, Selçuklu döneminde yanındaki bir hanla birlikte yapıldığı tahmin edilir. Fügen İlter\'e göre İslam öncesi döneme ait eski bir köprünün temelleri üzerine kurulmuştur. Han bugün ayakta değildir.', [K.pehl, K.kure]],
    ['16. yüzyıl', 'Rivayete göre Yavuz Sultan Selim\'in Mısır Seferi sırasında köprüyü Mimar Sinan yeniden yapar. Bunu doğrulayan bir belge bilinmiyor.', [K.kure, K.kkTanitim]],
    ['Osmanlı dönemi', 'Geçidi korumak için köprüye 50 kadar derbendci (geçit bekçisi) atanır. Zamanla köprünün çevresinde nüfus çoğalır.', [K.pehl]],
    ['1777', 'Köyümüzün adı, bilinen en eski kayıtta "Çaşnigir Köprüsü" olarak geçer.', [K.nisanyan]],
    ['1791', 'Derbend ağası Hacı Mehmed Ağa ölünce yerine oğlu Süleyman atanır. Ancak nüfuzlu Cabbarzâde ailesi araya girer ve derbend ağalığı onlara bırakılır.', [K.pehl]],
    ['1815', 'Kayıtlarda köyün adı "Çaşnigir Derbendi" olarak geçer. Aynı yıl derbend ağalığıyla ilgili bir emir Kırşehir mutasarrıfına gönderilir.', [K.pehl, K.vikiKoy]],
    ['1818', 'Derbendi korumakla görevli üç köyün halkı, muaf oldukları vergilerin valilerce kendilerinden istendiğini şikâyet eder.', [K.pehl]],
    ['1822', 'Halka zulmeden derbend ağası Deli Battal yakalanır ve Sultan II. Mahmud\'un emriyle cezalandırılır.', [K.pehl]],
    ['1831', 'Derbendin vergi muafiyeti kaldırılır; köprünün korunması Gümüşkân madeni eminlerine verilir.', [K.pehl]],
    ['1836', 'Köydeki caminin hatibi vefat eder, yerine yenisi atanır. Bu kayıt, köyde o yıllarda bir cami olduğunu gösterir.', [K.pehl]],
    ['1840–1845', 'Vergi (temettuat) defterlerine göre köyde 182 Müslüman hanesi (1845) ve adlarından Rum oldukları anlaşılan 7 gayrimüslim hanesi (1840) vardır. Hane başına beş kişi hesabıyla nüfus 945 dolayındadır.', [K.pehl]],
    ['1852', 'Harap olan köprünün onarılması için yazışmalar yapılır; işin açık eksiltmeyle verilmesi emredilir. Yazışmalarda köprü, Sultan Murad Han\'ın yaptırdığı köprü olarak anılır.', [K.pehl]],
    ['1892', 'Köprüden geçen Fransız gezgin Comte de Cholet, ırmağın sol kıyısında taştan bir aslan heykeli görür. Heykel bugün yerinde değildir.', [K.pehl, 'Cevdet Çulpan, Türk Taş Köprüleri']],
    ['26 Aralık 1919', 'Mustafa Kemal Paşa ve Heyet-i Temsiliye, Sivas\'tan Ankara\'ya giderken sabah Kaman\'dan yola çıkar; Ankara\'ya yüz kilometre uzaklıktaki Köprüköy\'de mola verip birer kahve içer. Geceyi Beynam köyünde geçiren heyet, ertesi gün Ankara\'ya girer.', [K.satan, K.atam], [['ataturk-karsilama-1919.jpg', 'Mustafa Kemal Paşa ve heyetin karşılanışı, arşiv fotoğrafı'], ['ataturk-yol-haritasi.jpg', 'Sivas–Ankara yolculuğunun haritası; Köprüköy 26 Aralık']]],
    ['1936', 'Köprüyü iki kez gören Avusturyalı K. Ritter, yapının bugünkü hâliyle Osmanlı öncesi köprüler arasında sayılamayacağını yazar.', [K.pehl]],
    ['29 Şubat 1972', 'Köprüköy\'de belediye kurulur, köy belde olur.', [K.vikiKoy]],
    ['Baraj yılları', 'Köprü, Kapulukaya Baraj Gölü\'nün içinde kalır; ayaklarının bir bölümü su altındadır. Yakına yeni bir köprü yapılır, tarihi köprü araç trafiğine kapanır.', [K.pehl, K.kure]],
    ['2009', 'Japon arkeolog Kimiyoshi Matsumura başkanlığında Büklükale kazıları başlar. Ertesi yıl bulunan Hitit tableti parçası, bilinen en batıdaki Hitit tableti buluntusudur.', [K.matsu, K.ahiEvran]],
    ['2010', 'Köprü onarılır (Karayolları 4. Bölge Müdürlüğü); döşemesi aslına uygun hâle getirilir. Köprü bugün yayalara açıktır.', [K.pehl, K.kure]],
    ['2013', 'Nüfus 2.000\'in altına düşünce belediye kapanır, Köprüköy yeniden köy olur.', [K.vikiKoy]],
    ['2019–2020', 'Kırıkkale Valiliği, seyir terasları, yürüyüş yolları ve tekne turlarıyla Çeşnigir Kanyonu\'nu turizme açar.', [K.kure, K.tekne]],
    ['Aralık 2025', 'Köprüköy Çeşnigir Kültür Sosyal Yardımlaşma ve Dayanışma Derneği kurulur.', ['Dernek kayıtları']],
    ['6 Eylül 2026', 'Dernek merkezi Köprüköy Çarşı Merkezi\'nde törenle açılır.', [K.acilis]]
  ];

  var OLCU = rows([['Uzunluk', '113,25 m (Çulpan\'a ve resmî tanıtım kaynaklarına göre 110 m)'], ['Genişlik', 'Korkuluklar hariç 5,80 m'], ['Ana kemer', '18,60 m açıklık, 13,65 m yükseklik'],
    ['Kemer açıklıkları', 'Ankara yönünden: 3,75 · 4,00 · 4,13 · 6,28 · 18,60 · 5,90 m'], ['Boşaltma gözleri', 'Ana kemerin doğusunda bir, batısında beş'],
    ['Gizli gözler', 'Gövde içinde üç sivri kemerli hafifletme gözü'], ['Malzeme', 'Kesme taş']]) + srcHtml([K.pehl, K.ozkan]);
  /* İngilizce seçeneği (yalnız Tarihimiz ve Gezilecek Yerler). Sayfanın başındaki "Türkçe | English" düğmesiyle seçilir,
     seçim telefonda hatırlanır (localStorage cd_dil). İngilizce metinler ayrı dosyada (en.js): yalnız English seçilince iner,
     Türkçe okuyanın sayfası ağırlaşmaz. #/tarihimiz/en ve #/gezilecek-yerler/en bağlantıları doğrudan İngilizce açar.
     Türkçe metin değişirse en.js'teki karşılığı da güncellenmeli. */
  var DIL_K = 'cd_dil', EN = null, enYuk = null;
  function dil() { try { return localStorage.getItem(DIL_K) === 'en' ? 'en' : 'tr'; } catch (e) { return 'tr'; } }
  function dilKaydet(d) { try { if (d === 'en') localStorage.setItem(DIL_K, 'en'); else localStorage.removeItem(DIL_K); } catch (e) { /* yok say */ } }
  function enYukle() {
    if (enYuk) return enYuk;
    enYuk = new Promise(function (ok, hata) {
      var j = document.createElement('script'); j.src = B + 'en.js?v=20261223t1';
      j.onload = function () {
        try {
          EN = window.CD_EN({ B: B, MAP: MAP, K: K, EG: EG, IS: IS, VH: VH, esc: esc, kSet: kSet, kSrc: kSrc, credit: credit, rows: rows, para: para, tKur: tKur,
            srcHtml: srcHtml, dilDugme: dilDugme, geziHaritaBolum: geziHaritaBolum, data: data, pid: pid, isTarih: isTarih, gezi: GEZI });
          ok();
        } catch (e) { enYuk = null; hata(); }
      };
      j.onerror = function () { enYuk = null; hata(); };
      document.head.appendChild(j);
    });
    return enYuk;
  }
  function dilDugme(d) {
    if (E) return '';   // yönetim panelinde yalnız Türkçe düzenlenir
    var b = function (k, ad) { return '<button type="button" data-dil="' + k + '" lang="' + k + '" aria-pressed="' + (d === k) + '">' + ad + '</button>'; };
    return '<div class="dil-sec" role="group" aria-label="Dil / Language">' + b('tr', 'Türkçe') + b('en', 'English') + '</div>';
  }
  // İngilizce seçiliyse ve en.js indiyse İngilizce sayfa; inmediyse indirip sayfayı yeniden çizer (o arada kısa bir bekleme yazısı)
  function dilSayfa(ad, tr) {
    if (dil() !== 'en' || E) return tr();
    if (EN) return EN[ad]();
    enYukle().then(route, function () { dilKaydet('tr'); route(); });
    return '<div class="page-band"><div class="container"><h1 lang="en">Loading…</h1></div></div><section class="section" style="min-height:60vh"></section>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dil]'); if (!b) return;
    var d = b.getAttribute('data-dil'); if (d === dil()) return;
    dilKaydet(d);
    var h = location.hash.replace(/\/en$/, '');   // #/tarihimiz/en bağlantısından gelindiyse Türkçe seçilince adres sadeleşir
    if (h !== location.hash) history.replaceState(null, '', h);
    route();
  });

  /* Tarihimiz: bölümler eskiden yeniye (kronolojik). Kapak fotoğrafı, sonra
     1 Köprüden önce (Büklükale, MÖ 3000) · 2 Köprü (13. yy; ölçüler, ad, kim yaptırdı, rivayetler) · 3 Osmanlı'da köyümüz (derbend, metruk taş bina) ·
     4 Atatürk (1919) · 5 Belde yıllarından bugüne (nüfus, başkanlar, bugün) · Biliyor muydunuz? · 6 Tarihçe (yıl yıl özet).
     TB: [kimlik, kısa ad, menüdeki tarih, bölüm başındaki dönem]. Kimlikler (t-kopru, t-rivayet, t-tas-yapi...) eski bağlantılar için aynı kalır.
     Her bilginin kaynağı yanında yazılı (K, srcHtml); kaynaksız bilgi eklenmez. Köprü bilgilerinde Vikipedi kaynak alınmaz. */
  var TB = [['t-once', 'Köprüden önce', 'MÖ 3000', 'MÖ 3000 – MÖ 6. yüzyıl'], ['t-kopru', 'Köprü', '13. yy', '13. yüzyıl (tahmin) ve sonrası'],
    ['t-koy', 'Osmanlı\'da köyümüz', '1777', 'Osmanlı dönemi: 1777 – 1900\'lerin başı'], ['t-ataturk', 'Atatürk', '1919', '26 Aralık 1919'],
    ['t-bugun', 'Bugüne', '1972', '1972\'den bugüne'], ['t-tarihce', 'Tarihçe', 'Özet', 'Bütün olaylar, eskiden yeniye']];
  /* Tarihimiz'in ortak parçaları (Türkçe ve İngilizce sayfa aynı parçaları kullanır; en.js bunları h.tKur ile alır).
     "Suyu yükseltin" çiziminde soldan sağa (doğudan batıya) açıklıklar
     5,90 · 18,60 · 6,28 · 4,13 · 4,00 · 3,75 m'dir ve birbirine göre ölçeklidir (Pehlivanlı); aralar, kayalar ve su düzeyi şematiktir. */
  var KEMER = [[80, 59, 88, 140], [189, 186, 60, 200], [425, 62.8, 96, 150], [528, 41.3, 104, 148], [609, 40, 108, 148], [689, 37.5, 112, 148]];   // [x, açıklık, tepe, taban], 10 birim = 1 m
  function kemerYol(k) {
    var x = k[0], w = k[1], t = k[2], b = k[3], s = t + Math.min(b - t, w * .62), m = x + w / 2, d = s - t;
    return 'M' + x + ' ' + b + 'V' + s + 'C' + x + ' ' + (s - d * .6) + ' ' + (m - w * .2) + ' ' + (t + d * .1) + ' ' + m + ' ' + t +
      'C' + (m + w * .2) + ' ' + (t + d * .1) + ' ' + (x + w) + ' ' + (s - d * .6) + ' ' + (x + w) + ' ' + s + 'V' + b + 'Z';
  }
  // olcu: kemerlerin üstüne yazılan açıklıklar
  function kopruCiz(id, olcu) {
    var yol = KEMER.map(kemerYol), ust = 'M0 66L190 35Q282 20 345 36L807 84';
    return '<svg class="t-kopru-svg" viewBox="0 0 807 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><defs>' +
      '<pattern id="' + id + 'd" width="46" height="22" patternUnits="userSpaceOnUse"><path d="M0 .5H46M0 11.5H46M12 0V11M35 11V22" fill="none" style="stroke:var(--k2)" stroke-opacity=".42" stroke-width="1"/></pattern>' +
      '<linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--w1)" stop-opacity="' + '.75' + '"/><stop offset="' + '.55' + '" style="stop-color:var(--w2)" stop-opacity="' + '.92' + '"/><stop offset="1" style="stop-color:var(--w3)"/></linearGradient>' +
      '</defs>' +
      '<path style="fill:var(--k1)" fill-rule="evenodd" d="' + ust + 'V230H0Z' + yol.join('') + '"/><path fill="url(#' + id + 'd)" fill-rule="evenodd" d="' + ust + 'V230H0Z' + yol.join('') + '"/>' +
      '<path class="t-orgu" d="' + yol.join('') + '"/><path class="t-orgu-tas" d="' + yol.join('') + '"/>' +
      '<path d="' + ust + '" fill="none" style="stroke:var(--k2)" stroke-width="9"/><path d="' + ust + '" fill="none" style="stroke:var(--k3)" stroke-width="6"/>' +
      '<path style="fill:var(--r1)" d="M0 142L22 134 48 141 70 136 92 143 130 139 152 146 168 158 183 166 189 182 197 192 203 230H0Z"/><path style="fill:var(--r2)" d="M0 142L22 134 48 141 40 160 14 168 0 163ZM92 143L130 139 152 146 140 163 108 160Z"/>' +
      '<path style="fill:var(--r1)" d="M807 140L780 146 752 141 727 150 688 146 660 152 606 147 580 153 526 147 500 156 460 149 424 153 404 164 390 172 378 186 366 194 360 230H807Z"/><path style="fill:var(--r2)" d="M424 153L460 149 500 156 486 172 442 170ZM580 153L606 147 660 152 640 170 598 168ZM727 150L752 141 780 146 764 166 738 164Z"/>' +
      '<g class="t-su-g"><rect x="-10" y="128" width="830" height="180" fill="url(#' + id + 's)"/><path d="M0 129H807" style="stroke:var(--wc)" stroke-width="1.6"/>' +
      '<path d="M205 146h70M300 158h54M440 144h46M520 162h90M660 148h60M40 152h64M120 170h50M240 178h90M400 184h70M620 186h80" style="stroke:var(--wc)" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/></g>' +
      (olcu ? '<g class="t-olcu">' + KEMER.map(function (k, i) { return '<text x="' + (k[0] + k[1] / 2) + '" y="' + (i === 1 ? 52 : k[2] - 9) + '">' + olcu[i] + '</text>'; }).join('') + '</g>' : '') + '</svg>';
  }
  /* L: dile göre değişen kısa yazılar. Dönen nesne: kapak, menu, bolum, alinti, sonraki, su, yol, nufus, tarihce */
  function tKur(TB, L) {
    var T = {};
    T.kapak = function (crumb, h1, p) {
      return '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><clipPath id="tKemer" clipPathUnits="objectBoundingBox"><path d="M0 1V.6C0 .28 .27 .07 .5 0C.73 .07 1 .28 1 .6V1Z"/></clipPath></svg>' +
        '<div class="t-kapak"><div class="container"><div class="crumb-satir"><div class="crumb">' + crumb + '</div>' + dilDugme(L.dil) + '</div><h1>' + h1 + '</h1><p>' + p + '</p></div>' +
        '<img class="t-kapak-foto" ' + kSet(B + 'images/kanyon-kopru.jpg') + ' width="1200" height="541" alt="' + L.kapakAlt + '" fetchpriority="high"><span class="t-kapak-kredi">' + L.kapakKredi + '</span>' + '</div>';
    };
    // Kaydırınca başlığın altında kalan küçük köprü: her kemer bir bölüm (tSerit, aşağıda)
    T.menu = function () {
      if (E) return '';
      return '<nav class="t-menu" id="tSerit" aria-label="' + L.menu + '">' + TB.map(function (t) {
        return '<a href="#' + t[0] + '" data-git="' + t[0] + '"><b>' + t[2] + '</b><span>' + t[1] + '</span></a>';
      }).join('') + '</nav>';
    };
    // foto: [dosya, alt, altyazı] ya da boş (o bölüm fotoğrafsız açılır)
    T.bolum = function (i, baslik, giris, foto, ic, sinif) {
      return '<section class="t-bolum' + (sinif ? ' ' + sinif : '') + '" id="' + TB[i][0] + '" data-ad="' + esc(TB[i][1]) + '"><div class="t-duvar' + (foto ? ' t-fotolu' : '') + '"><div class="container"><div class="t-duvar-yazi">' +
        '<h2 class="t-baslik">' + baslik + '</h2><p class="t-donem">' + TB[i][3] + '</p>' + (giris ? '<p class="t-giris">' + giris + '</p>' : '') + '</div>' +
        (foto ? '<figure class="t-kemer"><div class="t-kemer-cerceve"><img ' + kSet(B + 'images/' + foto[0]) + ' alt="' + foto[1] + '" loading="lazy"></div><figcaption>' + foto[2] + '</figcaption></figure>' : '') +
        '</div></div><div class="t-okuma">' + ic + '</div></section>';
    };
    T.alinti = function (soz, kim) { return '<blockquote class="t-alinti"><p>' + soz + '</p><cite>' + kim + '</cite></blockquote>'; };
    T.sonraki = function (i) {
      return i < TB.length ? '<p class="t-sonraki"><a href="#' + TB[i][0] + '" data-git="' + TB[i][0] + '"><span>' + L.sonraki + '</span> <b>' + TB[i][1] + '</b></a></p>' : '';
    };
    // Su düzeyi: çubuk sürüldükçe çizimde su yükselir, 1972 fotoğrafı bugünküne döner. s: {alt1, alt2, bilgi, bas, son, etiket, not}
    T.su = function (s) {
      return '<figure class="t-su" style="--su:0"><div class="t-su-ust"><div class="t-su-foto"><img ' + kSet(B + 'images/kopru-1972.jpg') + ' alt="' + s.alt1 + '" loading="lazy"><img class="t-su-bugun" ' + kSet(B + 'images/kopru-bugun.jpg') + ' alt="' + s.alt2 + '" loading="lazy"></div>' +
        '<div class="t-su-cizim">' + kopruCiz('ts', L.olcu) + '</div></div>' +
        '<label class="t-su-cubuk"><span class="t-su-baslik">' + s.etiket + '</span><input type="range" min="0" max="100" value="0" data-su aria-valuetext="' + s.bas + '" data-bas="' + s.bas + '" data-son="' + s.son + '"><span class="t-su-uc"><b>' + s.bas + '</b><b>' + s.son + '</b></span></label>' +
        '<figcaption>' + s.not + '</figcaption></figure>';
    };
    T.yol = function (list, vurgu) {
      return '<ol class="t-yol">' + list.map(function (r, i) { return '<li' + (i === vurgu ? ' class="t-biz"' : '') + '><b>' + r[0] + '</b><span>' + r[1] + '</span></li>'; }).join('') + '</ol>';
    };
    // list: [yıl, sayı, yazı, tahmin mi]
    T.nufus = function (list) {
      var en = Math.max.apply(null, list.map(function (r) { return r[1]; }));
      return '<ul class="t-nufus">' + list.map(function (r) { return '<li style="--p:' + (r[1] / en).toFixed(3) + '"' + (r[3] ? ' class="t-tahmin"' : '') + '><b>' + r[0] + '</b><i></i><span>' + r[2] + '</span></li>'; }).join('') + '</ul>';
    };
    T.tarihce = function (list, rivayet, src) {
      return '<ol class="t-yillar">' + list.map(function (t) {
        var foto = (t[3] || []).map(function (f) {
          return '<a class="t-foto" href="' + B + 'images/' + f[0] + '" target="_blank" rel="noopener"><img ' + kMini(B + 'images/' + f[0], '(max-width:640px) 100vw, 260px') + ' alt="' + esc(f[1]) + '" loading="lazy"><span>' + esc(f[1]) + '</span></a>';
        }).join('');
        return '<li' + (rivayet.test(t[0] + ' ' + t[1]) ? ' class="t-soylenti"' : '') + '><b>' + t[0] + '</b><div>' + t[1] + (foto ? '<span class="t-fotos">' + foto + '</span>' : '') + src(t[2]) + '</div></li>';
      }).join('') + '</ol>';
    };
    return T;
  }
  document.addEventListener('input', function (e) {
    var c = e.target; if (!c.hasAttribute || !c.hasAttribute('data-su')) return;
    c.closest('.t-su').style.setProperty('--su', c.value / 100);
    c.setAttribute('aria-valuetext', c.value < 50 ? c.getAttribute('data-bas') : c.getAttribute('data-son'));
  });
  // Şeritte okunan bölümün kemeri yanar
  var tsTick = false;
  window.addEventListener('scroll', function () {
    if (tsTick || !$('tSerit')) return; tsTick = true;
    requestAnimationFrame(function () {
      tsTick = false;
      var s = $('tSerit'); if (!s) return;
      var y = s.getBoundingClientRect().bottom + 40, ad = '';
      document.querySelectorAll('.t-bolum').forEach(function (b) { if (b.getBoundingClientRect().top <= y) ad = b.id; });
      s.querySelectorAll('a').forEach(function (a) {
        var v = a.getAttribute('data-git') === ad;
        if (v !== a.hasAttribute('aria-current')) { if (v) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
      });
    });
  }, { passive: true });
  var T = tKur(TB, { dil: 'tr', menu: 'Sayfa bölümleri', sonraki: 'Sonraki bölüm', kapakAlt: 'Tarihi Çeşnigir Köprüsü, Kızılırmak\'ın yeşil suyundaki yansımasıyla (Köprüköy, Keskin, Kırıkkale).', kapakKredi: credit(EG, 'Cesnigir_paradise3.jpg'), olcu: ['5,90', '18,60 m', '6,28', '4,13', '4,00', '3,75'] });
  var tBolum = T.bolum, tAlinti = T.alinti, tSonraki = T.sonraki;
  function pageTarih() {
    return T.kapak('<a href="#/">Ana Sayfa</a> › Tarihimiz', 'Tarihimiz', 'Kızılırmak\'ın en dar yerinde yüzyıllardır duran bir köprü ve onun çevresinde büyüyen köy.') +
      T.menu() +
      /* 2. Köprüden önce */
      tBolum(0, 'Köprüden önce: 5.000 yıllık bir geçit',
        'Köprümüz eski, ama geçit ondan da eski. Irmağın karşı kıyısındaki kayalık tepede insanlar beş bin yıldır yaşıyor.',
        ['buklukale.jpg', 'Kızılırmak kıyısında Büklükale ören yerinin kayalık tepesi; sağda Çeşnigir Köprüsü.', 'Büklükale tepesi ve sağda Çeşnigir Köprüsü. ' + credit(IS, 'B%C3%BCkl%C3%BCkale_01.jpg')],
        para('Köprünün karşı kıyısındaki <b>Büklükale</b>, ırmağın en dar yerinde kurulmuş eski bir şehirdir. Kazı ekibine göre burada MÖ 3000 civarından Osmanlı dönemine kadar yaşanmış; bu dar geçit her çağda önemli bir geçiş noktası olmuştur. Ekip, yakında bir Roma köprüsünün kalıntılarını da kaydetmiştir.') +
        para('Kazılar 2009\'dan beri Japon arkeolog Kimiyoshi Matsumura başkanlığında sürüyor. Hitit\'ten Büyük İskender dönemine kadar pek çok çağın izleri çıktı. Burada 2010\'da bulunan çivi yazılı Hitit tableti parçası, bilinen en batıdaki Hitit tableti buluntusudur.') +
        srcHtml([K.ahiEvran, K.matsu, K.hdn23, K.hdnIsk, K.sabah23]) +
        '<h3 class="t-ara">Kroisos bu geçitten mi geçti?</h3>' +
        para('Herodot, Lidya Kralı Kroisos\'un MÖ 6. yüzyılda Kızılırmak\'ı köprülerden geçtiğini düşündüğünü yazar (Yunanlara göre ise ırmağı Thales bir hendekle çevirmişti); ancak Herodot yer adı vermez. Arkeolog Olcay Zengin Koşan\'ın aktardığına göre, bu geçişin bugünkü köprünün yerindeki daha eski bir köprüden olabileceği öne sürülmüştür (O\'Grady, 2002). Bu görüşün dayanağı, Garstang ve Gurney\'in köprünün altında Roma dönemine ve daha eskiye ait köprü taşları görmüş olmasıdır. Yine de bu bir ihtimal; kesinleştiren bir belge yok.') +
        srcHtml([K.kosan, K.gg]) +
        tSonraki(1)) +

      /* 1. Köprü */
      tBolum(1, 'Kızılırmak\'ın en dar yerinde bir köprü',
        'Ankara ile Kırşehir arasındaki eski yol, Kızılırmak\'ı kayaların ırmağı daralttığı noktada geçerdi. Yüzyıllardır orada duran taş köprü, köyümüze de adını verdi: Çeşnigir Köprüsü.',
        null,
        T.su({ alt1: 'Çeşnigir Köprüsü 1972\'de: baraj öncesi, kemerlerin altından akan turkuaz Kızılırmak.', alt2: 'Bugün Çeşnigir Köprüsü: kemerlerin yarısı baraj suyunda.',
          etiket: 'Suyu yükseltin', bas: '1972, baraj öncesi', son: 'Bugün',
          not: '1972\'de baraj suları henüz yükselmemişti. Bugün su kemerlerin yarısına ulaşıyor. Kemer açıklıkları ölçeklidir (metre); kayalar ve su düzeyi şematiktir. ' +
            credit(VH, 'K%C3%B6pr%C3%BCk%C3%B6y_15_09_1972_historischen_%C3%87e%C5%9Fnigir-Br%C3%BCcke_%C3%BCber_den_K%C4%B1z%C4%B1l%C4%B1rmak.jpg').replace('Fotoğraf:', '1972 fotoğrafı:') + credit(EG, 'Cesnigir_paradise3_(cropped).jpg').replace('Fotoğraf:', 'Bugünkü fotoğraf:') }) +
        '<div class="pair">' +
          figure('kopru-eski-culpan.jpg', 'Çeşnigir Köprüsü\'nün baraj öncesi eski bir fotoğrafı: ortadaki büyük sivri kemer, yandaki küçük gözler, arkada kayalık tepe ve köprü boyunca telgraf direkleri (Köprüköy, Keskin, Kırıkkale).', '<b>Baraj öncesi:</b> çekiliş yılı ve fotoğrafçısı bilinmeyen eski bir fotoğraf. <span class="kredi">Fotoğraf: C. Çulpan, <i>Türk Taş Köprüleri</i> (2002)\'den aktaran <a href="https://dergipark.org.tr/tr/download/article-file/4744013" target="_blank" rel="noopener">A. Ateş Özkan, Türkiyat Araştırmaları Dergisi 44, 2026</a></span>') +
          '<figure class="fig"><img ' + kSet(B + 'images/yuklenen/2026-12-01-180004-kopru-ifea-1948.jpg') + ' alt="Çeşnigir Köprüsü 1948\'de: köprü yolunda eşekleriyle yürüyen köylüler, ardında kayalık tepe (Köprüköy, Keskin, Kırıkkale)." loading="lazy" style="aspect-ratio:auto"><figcaption><b>1948:</b> köprüden eşekleriyle geçen köylüler. <span class="kredi">Fotoğraf: <a href="https://archives.saltresearch.org/handle/123456789/8212" target="_blank" rel="noopener">Jane Laroche, IFEA koleksiyonu, Salt Araştırma, CC BY-NC-ND 4.0</a></span></figcaption></figure>' + '</div>' +
        para('Köprü kesme taştandır; üzerinde ne kitabe ne süsleme vardır. Ayakları sağlam kayaya otursun diye kayaların çizgisini izleyerek eğri kurulmuştur. Irmak ortadaki büyük sivri kemerin altından akar; yandaki küçük gözlerden ancak taşkında su geçer.') +
        '<div class="pair"><div class="box box-pad"><h3>Köprünün ölçüleri</h3>' + OLCU + '</div>' +
        '<div class="box box-pad t-anlam"><h3>"Çeşnigir" ne demek?</h3>' +
        '<p>Farsça <i>çâşnî</i> (lezzet) ve <i>gîr</i> (tutan) sözlerinden gelir. Selçuklu ve Osmanlı saraylarında hükümdarın sofrasına bakan, yemekleri zehirlenmeye karşı önceden tadan görevliye <b>çaşnigir</b> denirdi. Bu görevli hükümdarın en güvendiği kişiler arasından seçilirdi.</p>' +
        '<p>Köprünün bu adı neden aldığı bilinmiyor. Belgelerde hem "Çaşnigir" hem "Çeşnigir" yazılışı geçer.</p>' + srcHtml([K.tdv, K.pehl]) + '</div></div>' +
        '<h3 class="t-ara">Köprüyü kim yaptırdı?</h3>' +
        para('Kitabesi olmadığı için köprüyü kimin, ne zaman yaptırdığı kesin bilinmiyor; konu tarihçiler arasında tartışmalıdır. Resmî tanıtım kaynakları köprüyü 13. yüzyıl Selçuklu eseri sayar. Sanat tarihçisi Fügen İlter\'e göre de köprü Selçuklular devrinde, yanındaki bir hanla birlikte, İslam öncesi döneme ait eski bir köprünün temelleri üzerine yapıldı ve Osmanlı döneminde yenilenince ilk biçimini yitirdi.') +
        para('Başka bir görüşe göre köprü bugünkü hâliyle Osmanlı yapısıdır. 1936\'da köprüyü iki kez gören Avusturyalı K. Ritter, yapının Osmanlı öncesi köprüler arasında sayılamayacağını yazar. Tarihçi Prof. Dr. Hamit Pehlivanlı\'nın arşivde bulduğu bir belge de bu görüşü destekler:') +
        tAlinti('"Sultan Murad Han ... Hazretlerinin bina ve inşa buyurmuş oldukları Çaşnigir Köprüsü"', 'Osmanlı arşiv belgesi, 27 Temmuz 1852') +
        para('Belge hangi Sultan Murad olduğunu belirtmez. Pehlivanlı, o yıllarda köprünün üzerinde bugün kayıp bir kitabe bulunmuş olabileceğini düşünür.') +
        srcHtml([K.pehl, K.kure]) +
        '<div class="t-rivayetler"><h3 class="t-ara" id="t-rivayet">Köprünün rivayetleri</h3>' +
        para('Her eski köprü gibi bizimkinin de dilden dile anlatılan hikâyeleri var. Bunlar belgeye değil, kuşaktan kuşağa aktarılan anlatılara dayanır.') +
        '<div class="pair" style="margin-bottom:0"><div class="box box-pad"><h3>Kan Taşı</h3>' +
        '<p>Karakeçili\'den derlenen bir rivayete göre köprü sekiz kez yapılmaya çalışılmış, hiçbirinde başarılamamış. Ustabaşı rüyasında, çocuklarının kanına bulanmış iki taş konursa köprünün ayakta kalacağını görmüş. Bu taşlar büyük kemere konmuş ve bugün "Kan Taşı" diye gösterilir.</p>' +
        '<p>Rivayetin sonunda seferden dönen hükümdar köprüyü çok beğenir. Ancak usta "sayenizde" deyince, bu eserlerin Allah\'ın sayesinde yapıldığını söyleyerek gücenir, köprüden geçmez ve ırmağı yine sığ bir yerden geçer.</p>' +
        srcHtml([K.ozcelik, K.ozkan]) + '</div>' +
        '<div class="box box-pad"><h3>Türküde Köprüköy</h3>' +
        '<p>"Nettin Kızılırmak Allı Gelini" türküsünde anlatılan olayın köyümüzde yaşandığı rivayet edilir. Anlatılana göre karşı köye giden gelin alayı köprüden geçerken köprü yıkılır, gelin ve alaydan pek çok kişi ırmağa kapılır. Ardından Kızılırmak\'a sitem eden ağıtlar yakılır.</p>' +
        srcHtml(['Z. Umucu, Kırşehir İli Kızılırmak Havzası Ağıtları, Süleyman Demirel Üniversitesi, 2013 (aktaran Vikipedi)', ['Timeturk, Türkülere ve hikâyelere konu olan Kızılırmak', 'https://www.timeturk.com/kultur/turkulere-hikayelere-konu-olan-kizilirmak/haber-1780026']]) + '</div></div></div>' +
        tSonraki(2)) +

      /* 3. Köprüden doğan köy */
      tBolum(2, 'Köprüden doğan köy',
        'Köprüköy, bir güvenlik noktasının çevresinde büyüdü. Köprüyü korumak için bekçiler görevlendirildi; zamanla köprünün çevresinde nüfus çoğaldı.',
        ['koprukoy-gol.jpg', 'Kapulukaya Baraj Gölü kıyısında Köprüköy: kayalık yamaçta kırmızı çatılı evler, solda Çeşnigir Köprüsü.', 'Göl kıyısından Köprüköy ve Çeşnigir Köprüsü. ' + credit(IS, '%C3%87e%C5%9Fnigir_K%C3%B6pr%C3%BCs%C3%BC_02.jpg')],
        para('Jandarmanın olmadığı dönemlerde Osmanlı devleti, eşkıyanın sık görüldüğü geçitleri çevre köylerin halkına korutur, karşılığında onları bazı vergilerden muaf tutardı. Bu düzene <b>derbend</b>, başındaki kişiye <b>derbend ağası</b> denirdi. Bekçiler yolcuların can ve malından sorumluydu; bir zarar olursa onu öderlerdi.') +
        para('Çeşnigir Köprüsü\'ne 50 kadar derbendci atandı. Kayıtlarda köyün adı 1777\'de "Çaşnigir Köprüsü", 1815\'te "Çaşnigir Derbendi" olarak geçer. 1840\'larda köyde 182 Müslüman hanesi ile adlarından Rum oldukları anlaşılan 7 gayrimüslim hanesi vardı. Köprünün yakınında bir han ve bir cami de bulunuyordu; ikisi de bugün ayakta değildir.') +
        tAlinti('Halka zulmeden derbend ağası Deli Battal, 1822\'de Sultan II. Mahmud\'un emriyle yakalanıp cezalandırıldı.', 'Osmanlı arşiv belgeleri') +
        para('Zamanla düzen bozuldu; arşivlerde halktan kanuna aykırı fazla para isteyen ağalara ve muaf köylülerden vergi isteyen valilere dair şikâyetler geçer. 1831\'de derbendin muafiyeti kaldırıldı; Tanzimat\'tan sonra yol güvenliği önce zaptiyeye, sonra jandarmaya geçti. O günlerden geriye bugün yalnızca köprü kaldı.') +
        srcHtml([K.pehl, K.nisanyan, K.vikiKoy]) +
        '<h3 class="t-ara" id="t-tas-yapi">Köyün metruk taş binası</h3>' +
        para('Köyün ortasında, kesme ve moloz taştan örülmüş, kemerli pencereli metruk bir taş bina durur. Devletin anıt envanterindeki fişinde bu binanın adı <b>"Okul Binası"</b> olarak geçer; aynı fişte binanın <b>ilk kullanımı "Cami"</b> olarak yazılıdır.') +
        '<div class="pair">' +
        figure('tas-yapi-okul-ktb-1.jpg', 'Köprüköy\'deki metruk taş bina: kesme taş köşeli, moloz taş duvarlı, yarım daire kemerli pencereli, kırma çatılı dikdörtgen bina (Keskin, Kırıkkale).', 'Binanın iki cephesi. <span class="kredi">Fotoğraf: Kültür ve Turizm Bakanlığı; aktaran <a href="https://tez.yok.gov.tr/UlusalTezMerkezi/" target="_blank" rel="noopener">Y. Saluk, İTÜ tezi (2014), Şekil B.44</a></span>') +
        figure('tas-yapi-okul-ktb-2.jpg', 'Köprüköy\'deki metruk taş binanın kemerli pencereleri ve kesme taş köşeleri, yakından (Keskin, Kırıkkale).', 'Kemerli pencereler ve kesme taş köşeler. <span class="kredi">Fotoğraf: Kültür ve Turizm Bakanlığı; aktaran <a href="https://tez.yok.gov.tr/UlusalTezMerkezi/" target="_blank" rel="noopener">Y. Saluk, İTÜ tezi (2014), Şekil B.45</a></span>') + '</div>' +
        '<div class="pair"><div class="box box-pad"><h3>Anıt fişinde yazanlar</h3>' +
        rows([['Adı', 'Okul Binası'], ['Yapım tarihi', '19. yüzyıl sonu – 20. yüzyıl başı'], ['Mimari çağı', 'Geç Osmanlı'], ['Malzeme', 'Kesme taş ve moloz taş, harçlı kâgir'],
          ['Plan', 'Kuzey–güney doğrultusunda uzanan dikdörtgen, kırma çatı'], ['Pencere ve kapı', 'Her cephede yarım daire kemerli pencereler; kuzey cephenin ortasında basık kemerli kapı'],
          ['İlk kullanımı', 'Cami'], ['Fiş hazırlandığında', 'Boş'], ['Önerilen kullanım', 'Kütüphane'], ['Yaptıran, kitabe', 'Fişte boş bırakılmış']]) + '</div>' +
        '<figure class="fig" style="margin:0"><img ' + kSet(B + 'images/tas-yapi-anit-fisi.jpg') + ' alt="Köprüköy\'deki metruk taş binanın anıt envanter fişi: daktiloyla doldurulmuş form, binanın fotoğrafı, adı Okul Binası, orijinal kullanımı Cami (Keskin, Kırıkkale)." loading="lazy" style="aspect-ratio:auto"><figcaption>Binanın anıt fişi. <span class="kredi">Belge: Eski Eserler ve Müzeler Genel Müdürlüğü anıt fişi, Ankara Koruma Kurulu arşivi; aktaran <a href="https://tez.yok.gov.tr/UlusalTezMerkezi/" target="_blank" rel="noopener">Y. Saluk, İTÜ tezi (2014), Şekil F.29</a></span> <a href="' + B + 'images/tas-yapi-anit-fisi.jpg" target="_blank" rel="noopener">Büyüt</a></figcaption></figure></div>' +
        para('Fiş, binanın ilk kullanımını cami olarak yazar; ancak ne zaman ve neden okul olarak kullanılmaya başlandığını söylemez. Binayı kimin yaptırdığı da bilinmiyor. Fişin hazırlandığı tarih belgede okunmuyor.') +
        para('Tezde, Ankara Koruma Kurulu\'nun Keskin kültür envanterine dayanılarak, binanın <b>4 Aralık 1990</b> tarihli ve <b>1543 sayılı</b> kurul kararıyla koruma altına alındığı aktarılır. Kurul kararının metnine biz ulaşamadık; bu bilgi teze dayanır.') +
        srcHtml([['Y. Saluk, Kırıkkale-Keskin\'deki Kültür Varlıklarının Belgelenmesi..., İTÜ yüksek lisans tezi, 2014, s. 32-33, Şekil B.44-45 ve F.29 (YÖK tez no 363623)', 'https://tez.yok.gov.tr/UlusalTezMerkezi/']]) +
        tSonraki(3)) +

      /* 4. Atatürk */
      tBolum(3, 'Atatürk köyümüzden geçti',
        '26 Aralık 1919, Cuma. Mustafa Kemal Paşa ve Heyet-i Temsiliye, Ankara\'ya giden yolun son günlerinde köyümüzden geçti.',
        ['ataturk-karsilama-1919.jpg', 'Kalpaklı ve paltolu kalabalık arasında yürüyen Mustafa Kemal Paşa ve heyet, eski bir arşiv fotoğrafı.', 'Millî Mücadele yıllarından bir karşılama. Arşiv fotoğrafı.'],
        '<div class="t-harita">' + '<figure class="fig"><img ' + kSet(B + 'images/ataturk-yol-haritasi.jpg') + ' alt="Harita: Mustafa Kemal Paşa\'nın 18-27 Aralık 1919\'da Sivas\'tan Kayseri, Mucur, Hacıbektaş, Kırşehir, Kaman, Köprüköy ve Beynam üzerinden Ankara\'ya yolculuğu." loading="lazy" style="aspect-ratio:auto;object-fit:contain">' +
        '<figcaption>Sivas\'tan Ankara\'ya yolculuk, 18–27 Aralık 1919. Konumlar yaklaşıktır. <a href="' + B + 'images/ataturk-yol-haritasi.jpg" target="_blank" rel="noopener">Haritayı büyüt</a></figcaption></figure><div><h3>Yolculuk gün gün</h3>' + T.yol([['18 Aralık', 'Sivas\'tan hareket'], ['19–21 Aralık', 'Kayseri'], ['21 Aralık', 'Mucur'], ['22 Aralık', 'Hacıbektaş'], ['23 Aralık', 'Yeniden Mucur'], ['24 Aralık', 'Kırşehir'], ['25 Aralık', 'Kaman'],
          ['26 Aralık', 'Kaman\'dan hareket, <b>Köprüköy\'de</b> mola; gece Beynam köyü'], ['27 Aralık', 'Ankara']], 7) + '</div></div>' +
        para('Heyet 18 Aralık\'ta Sivas\'tan yola çıktı ve Kayseri, Hacıbektaş ve Kırşehir üzerinden 25 Aralık\'ta Kaman\'a ulaştı. Kaman\'da heyeti, Kuvâ-yı Milliye başkanı Keskinli Rıza Bey atlı adamlarıyla karşıladı. Paşa\'yı Kaman\'ın ileri gelenlerinden Ali Çavuş evinde ağırladı. Yeğeni Mehmet Bektaş\'ın anlattığına göre Paşa yolda nerede kalabileceğini sorunca Ali Çavuş şöyle dedi:') +
        tAlinti('"Köprü köyünde Hacı Ali Ağa\'nın odasında kalırsınız."', 'Kaman\'da Ali Çavuş, Aralık 1919') +
        para('26 Aralık sabahı saat 10\'da Kaman\'dan çıkan heyet, Ankara\'ya tam yüz kilometre uzaklıktaki <b>Köprüköy\'de</b> mola verdi ve burada birer kahve içildi. Kaynaklar ırmağın nereden geçildiğini ve köprünün adını yazmaz. Yollar çamurluydu, otomobiller zor ilerledi; heyet geceyi Beynam köyünde, muhtarın odasında geçirdi ve 27 Aralık 1919\'da Ankara\'ya girdi.') +
        '<figure class="fig t-tablo"><img ' + kSet(B + 'images/ataturk-karsilama-tablo.jpg') + ' alt="Davul zurna ve kalabalık bir halkın heyeti karşıladığı renkli bir tablo." loading="lazy" style="aspect-ratio:auto"><figcaption>Heyetin halk tarafından karşılanışını canlandıran bir tablo.</figcaption></figure>' +
                srcHtml([K.satan, K.atam, K.kardes]) +
        tSonraki(4), 't-koyu') +

      /* 5. Bugüne */
      tBolum(4, 'Belde yıllarından bugüne',
        'Köprüköy 1972\'de belde oldu; nüfus 2.000\'in altına düşünce 2013\'te yeniden köy oldu. Tarihi köprü bugün yayalara açık, kanyon ise turizme açıldı.',
        ['kanyon-teras.jpg', 'Çeşnigir Kanyonu: Kızılırmak\'ın kayalar arasından aktığı vadi ve seyir terası.', 'Kanyon ve seyir terası. ' + credit(EG, 'Cesnigir_paradise2.jpg')],
        srcHtml([K.vikiKoy, K.kure]) +
        '<div class="box box-pad t-koybilgi"><h3>Bugün Köprüköy</h3>' +
        rows([['Konum', 'Kırıkkale, Keskin; Kapulukaya Baraj Gölü\'nün doğu kıyısı'], ['Uzaklık', 'Keskin 25 km, Kırıkkale 37 km, Ankara yaklaşık 113 km'], ['Rakım', '803 m'], ['Nüfus', '662 (2025, TÜİK)'],
          ['Geçim', 'Tarım (buğday, arpa, nohut, patates), hayvancılık ve balıkçılık']]) + srcHtml([K.vikiKoy, ['TÜİK ADNKS 2025', 'https://www.nufusune.com/35416-kirikkale-keskin-koprukoy-koy-nufusu'], K.kure]) + '</div>' +
        '<div class="pair" style="margin-top:22px"><div class="box box-pad"><h3>Nüfusun seyri</h3>' +
        T.nufus([['1840\'lar', 945, 'yaklaşık 945 (vergi defterlerinden tahmin)', 1], ['1985', 3020, '3.020'], ['1990', 2914, '2.914'], ['2000', 3836, '3.836'], ['2010', 1638, '1.638'], ['2013', 1023, '1.023'], ['2020', 604, '604'], ['2024', 720, '720'], ['2025', 662, '662']]) +
        '<p class="muted small" style="margin:10px 0 0">Kaynak: 1840\'lar için temettuat defterleri (Pehlivanlı); 1985–2010 için <a href="https://tr.wikipedia.org/wiki/K%C3%B6pr%C3%BCk%C3%B6y,_Keskin" target="_blank" rel="noopener">Vikipedi, Köprüköy (Keskin)</a>; 2013 sonrası <a href="https://www.nufusune.com/35416-kirikkale-keskin-koprukoy-koy-nufusu" target="_blank" rel="noopener">TÜİK Adrese Dayalı Nüfus Kayıt Sistemi</a> (31 Aralık 2025 sonuçları)</p></div>' +
        '<div class="box box-pad"><h3>Belde dönemi belediye başkanları</h3>' +
        rows([['1972', 'Hacı Erbek (ilk başkan)'], ['1973', 'Mehmet Güven'], ['1977', 'M. Dede Köprülü'], ['1984', 'Şerafettin Güven'], ['1989', 'Şerafettin Güven'], ['1994', 'Muzaffer Büken'], ['1999', 'Selahattin Güven'], ['2004', 'Oğuzhan Köprülü'], ['2009', 'Hasan Taşpınar']]) +
        '<p class="muted small" style="margin:10px 0 0">Kaynak: Vikipedi, Köprüköy (Keskin); ilk başkan için dernek bilgisi</p></div></div>' +
        tSonraki(5)) +

      '<div class="t-ara-kutu">' + biliyorKutu() + '</div>' +

      /* 6. Tarihçe */
      tBolum(5, 'Yıl yıl tarihçe', '', null,
        (function () {
          var anlatilan = ['2026-11-22-ataturk-koyumuzden-gecti-26-aralik-1919'];
          var t = data.duyurular.filter(function (p) { return isTarih(p) && anlatilan.indexOf(p.eski_id || p.id) < 0; });
          return t.length ? '<div class="box box-pad"><h3>Tarihten yazılar</h3><ul class="tarih-links">' +
            t.map(function (p) { return '<li><a href="#/duyuru/' + esc(pid(p)) + '">' + esc(p.baslik) + '</a>' + (p.olay_tarihi ? '<span>' + esc(p.olay_tarihi) + '</span>' : '') + '</li>'; }).join('') +
            '</ul></div>' : '';
        })() +
        T.tarihce(TARIH, /rivayet/i, srcHtml) +
        '<p class="muted small" style="margin-top:20px">Başlıca kaynak: Prof. Dr. Hamit Pehlivanlı, <a href="https://pusulagazetesi.net/kose-yazilari/osmanlilarda_yol_emniyeti-1242" target="_blank" rel="noopener">"Osmanlılarda Yol Emniyetinin Sağlanmasında Derbendlerin Yeri ve Çaşnigir Köprüsü Derbendi"</a> (Yedi Kıta, sayı 52, Aralık 2012; Osmanlı arşiv belgeleri, Cevdet Çulpan ve Fügen İlter\'in çalışmalarına dayanır). Diğer kaynaklar her bilginin yanında yazılıdır.</p>', 't-son');
  }
  /* Biliyor muydunuz? kutusu: Tarihçe'den hemen önce, maddeler eskiden yeniye; tek kopya. Kaynaklar aşağıdaki bölümlerde ve Tarihçe'de yazılı. */
  function biliyorKutu() {
    return '<div class="container"><div class="box box-pad t-biliyor"><h3>Biliyor muydunuz?</h3><ul class="check-list">' +
      ['Köyümüzün eski adları: 1777\'de kayıtlarda "Çaşnigir Köprüsü", 1815\'te "Çaşnigir Derbendi". Halk arasında bugün de kısaca "Köprü" denir.',
        'Köprümüze adını veren "çaşnigir", saraylarda hükümdarın yemeklerini zehre karşı önceden tadan görevliydi.',
        'Köprünün karşısındaki Büklükale\'de 2010\'da bulunan Hitit tableti parçası, bilinen en batıdaki Hitit tableti buluntusudur.',
        'Rivayete göre 16. yüzyılda Yavuz Sultan Selim\'in Mısır Seferi sırasında köprü yeniden yapıldı; işin Mimar Sinan\'a ait olduğu söylenir.',
        'Köprüyü koruyan derbendcilerin ağası Deli Battal, halka zulmettiği için 1822\'de Sultan II. Mahmud\'un emriyle cezalandırıldı.',
        '1852\'de köprünün onarımı için 5.900 kuruş gerektiği hesaplandı; işin açık eksiltmeyle verilmesi emredildi.',
        '1892\'de köprüden geçen Fransız gezgin Comte de Cholet, kıyıda taştan bir aslan heykeli gördüğünü yazar.'
      ].map(function (b) { return '<li>' + b + '</li>'; }).join('') + '</ul></div></div>';
  }
  // "Sonraki bölüm" ile gidilen başlık yapışkan üst menünün altında kalmasın diye başlık yüksekliği CSS'e verilir (--hdr)
  function hdrH() { var h = document.querySelector('.header'); if (h) document.documentElement.style.setProperty('--hdr', h.offsetHeight + 'px'); }
  hdrH(); window.addEventListener('resize', hdrH);
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-git]'); if (!a) return;
    var h = document.getElementById(a.getAttribute('data-git')); if (!h) return;
    e.preventDefault();
    h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
    h.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });

  var GEZI = [
    ['Çeşnigir Kanyonu Mesire Alanı', 'Kırıkkale Valiliği\'nin 2019-2020\'de yaklaşık 500 bin metrekarelik alanda düzenlediği kanyon: tarihi köprü, dinlenme ve piknik alanları, göl kenarında yürüyüş yolları.', 'mesire-parki.jpg', EG, 'Cesnigir_paradise.jpg', 'Çeşnigir Kanyonu mesire alanında ahşap korkuluklu yürüyüş yolu ve kayalıklar; arkada Kızılırmak. Köprüköy, Keskin, Kırıkkale.'],
    ['Seyir Terasları', 'Kanyona bakan iki seyir terası var; biri cam zeminli. Kızılırmak\'ı ve karşı kıyıdaki tarlaları yukarıdan görmek için en iyi yer.', 'gezi-seyir-terasi.jpg', '', '', 'Çeşnigir Kanyonu\'nda cam zeminli seyir terasının tepeden görünüşü: aşağıda yeşil Kızılırmak, kayalık yamaçlar ve tarlalar.'],
    ['Kanyonda Tekne Turu', 'Ahşap iskeleden kalkan teknelerle Kızılırmak\'ın kayalık kanyonu su üzerinden gezilir.', 'gezi-tekne-iskelesi.jpg', '', '', 'Çeşnigir Kanyonu\'nda ahşap tekne iskelesi ve Kızılırmak\'ta bekleyen gezi teknesi.'],
    ['Yürüyüş ve Bisiklet Yolu', 'Kanyon boyunca yaklaşık 6,5 km\'lik yürüyüş ve bisiklet yolu. Daha uzun rota Büklükale\'den başlar, köprüyü geçip Köprüköy\'den Behrek (Böğrek) Dağı eteklerine, Haydar Sultan Türbesi ve Deliler Kuyusu\'na uzanır. Yanınıza su ve atıştırmalık alın.', 'kopru-merdiven.jpg', IS, '%C3%87e%C5%9Fnigir_K%C3%B6pr%C3%BCs%C3%BC_04.jpg', 'Tarihi Çeşnigir Köprüsü\'ne inen taş merdiven ve köprünün kemerleri, Köprüköy.'],
    ['Kapulukaya Baraj Gölü Kıyısı', 'Köyün batısında uzanan göl kıyısı; sazan ve tatlı su levreği avlanır. Sisli sabahlarda vadiyi kaplayan sis görülmeye değer.', 'kopru-gol.jpg', IS, '%C3%87e%C5%9Fnigir_K%C3%B6pr%C3%BCs%C3%BC_01.jpg', 'Kapulukaya Baraj Gölü kıyısından Köprüköy: yamaçta evler, solda Çeşnigir Köprüsü.'],
    ['Büklükale Ören Yeri', 'Köprünün karşı kıyısında 5 bin yıllık yerleşim. Japon arkeolog Kimiyoshi Matsumura başkanlığında 2009\'dan beri kazılıyor; 7 metre yüksekliğinde sur ve 2010\'da bulunan Hitit çivi yazılı tablet en bilinen buluntuları.', 'buklukale.jpg', IS, 'B%C3%BCkl%C3%BCkale_01.jpg', 'Kızılırmak kıyısında Büklükale ören yerinin kayalık tepesi; sağda Çeşnigir Köprüsü.'],
    ['Sulu Mağara (Keskin)', 'Keskin\'de üç katlı, 285 metrelik mağara; içi yıl boyu 18 derece civarında. Yakınındaki Ceritkale Kanyonu\'nda yaklaşık 10 km\'lik doğa yürüyüşü yapılabiliyor.', 'sulu-magara.jpg', '', '', 'Keskin\'deki Sulu Mağara\'nın içi: ışıklandırılmış kaya tavan ve ahşap korkuluklu yürüyüş yolu.']
  ];

  /* Gezilecek yerler haritası (yalnız Gezilecek Yerler sayfasında). Konumlar GEZI ile aynı sırada: [enlem, boylam].
     Köprü ve kanyondaki noktalar yaklaşık konumdur; düzeltmek için buradaki sayıları değiştirmek yeterli. */
  var GEZI_KONUM = [
    [39.5795, 33.4305],   // Çeşnigir Kanyonu Mesire Alanı
    [39.5820, 33.4306],   // Seyir Terasları (Serhat'ın uydu görüntüsünden, köprünün ~130 m kuzeyi)
    [39.5815, 33.4301],   // Kanyonda Tekne Turu (iskele; Serhat haritada işaretledi)
    [39.5802, 33.4312],   // Yürüyüş ve Bisiklet Yolu (köprüye inen merdiven)
    [39.5802, 33.4302],   // Kapulukaya Baraj Gölü Kıyısı (köprünün güneyi, köy tarafı)
    [39.5824, 33.4287],   // Büklükale Ören Yeri (uydu görüntüsünden, köprünün ~170 m kuzeyi)
    [39.6650, 33.5900]    // Sulu Mağara (Keskin, Altıntaş Mahallesi)
  ];
  var KOPRU_YER = { ad: 'Tarihi Çeşnigir Köprüsü', konum: [39.58083, 33.42944], foto: 'kanyon-kopru.jpg', link: '#/tarihimiz', yazi: 'Köprünün tarihçesini oku' };
  var LF = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.', lfYuk = null, gHarita = null;
  function leafletYukle() {
    if (window.L) return Promise.resolve();
    if (lfYuk) return lfYuk;
    lfYuk = new Promise(function (ok, hata) {
      var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = LF + 'css';
      c.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='; c.crossOrigin = '';
      document.head.appendChild(c);
      var j = document.createElement('script'); j.src = LF + 'js';
      j.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='; j.crossOrigin = '';
      j.onload = ok; j.onerror = function () { lfYuk = null; hata(); };
      document.head.appendChild(j);
    });
    return lfYuk;
  }
  /* Haritadaki yazılar; İngilizce sayfada en.js kendi GH'sini verir (adlar GEZI ile aynı sırada) */
  var GH_TR = { baslik: 'Haritada Gezilecek Yerler', ipucuFare: 'Haritadaki bir noktaya farenizle gelin, fotoğrafı görünsün; tıklayınca o yerin bilgilerine gidersiniz.',
    ipucuDokun: 'Haritadaki bir noktaya dokunun, fotoğrafı açılsın; "Ayrıntıları gör" ile o yerin bilgilerine gidersiniz.', bolge: 'Gezilecek yerler haritası',
    yukleniyor: 'Harita yükleniyor…', grup: 'Haritada göster', kopruCip: 'Çeşnigir Köprüsü', kopruAd: KOPRU_YER.ad, kopruYazi: KOPRU_YER.yazi,
    detay: 'Ayrıntıları gör', tikla: 'Tıklayın', dil: 'tr', hata: 'Harita şu an açılamadı.', hataLink: 'Google Haritalar\'da açın', adlar: GEZI.map(function (g) { return g[0]; }) };
  function ghT() { return dil() === 'en' && EN && !E ? EN.GH : GH_TR; }
  function geziHaritaBolum() {
    var T = ghT();
    var cip = function (i, ad) { return '<button type="button" class="gh-cip" data-gh="' + i + '"><b>' + (i < 0 ? '★' : i + 1) + '</b>' + ad + '</button>'; };
    return '<section class="section"><div class="container"><div class="sec-head"><h2>' + T.baslik + '</h2></div>' +
      '<p class="gh-ipucu">' + (window.matchMedia && matchMedia('(hover: hover)').matches ? T.ipucuFare : T.ipucuDokun) + '</p>' +
      '<div class="box gh-kutu"><div id="geziHarita" class="gh-harita" role="region" aria-label="' + T.bolge + '"><p class="gh-yukleniyor">' + T.yukleniyor + '</p></div></div>' +
      '<div class="gh-cipler" role="group" aria-label="' + T.grup + '">' + cip(-1, T.kopruCip) + T.adlar.map(function (ad, i) { return cip(i, ad); }).join('') + '</div>' +
      '</div></section>';
  }
  function geziDetay(i) {
    var el = $('yer-' + (i + 1));
    if (!el) { location.hash = KOPRU_YER.link; return; }
    var hb = document.querySelector('.header'), y = el.getBoundingClientRect().top + window.pageYOffset - (hb ? hb.offsetHeight : 0) - 12;
    window.scrollTo({ top: y, behavior: 'smooth' });
    el.classList.remove('vurgu'); void el.offsetWidth; el.classList.add('vurgu');
  }
  function geziHarita() {
    var kutu = $('geziHarita'); if (!kutu) return;
    var T = ghT();
    leafletYukle().then(function () {
      if (!document.body.contains(kutu)) return;
      kutu.innerHTML = '';
      var L = window.L, hover = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
      var m = L.map(kutu, { scrollWheelZoom: false, tap: true, zoomControl: true, attributionControl: true });
      gHarita = m;
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, subdomains: 'abc',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
      var yerler = [{ i: -1, ad: T.kopruAd, konum: KOPRU_YER.konum, foto: KOPRU_YER.foto, yazi: T.kopruYazi }].concat(GEZI.map(function (g, i) {
        return { i: i, ad: T.adlar[i], konum: GEZI_KONUM[i], foto: g[2], yazi: T.detay };
      }));
      var isaret = {};
      yerler.forEach(function (y) {
        var ikon = L.divIcon({ className: 'gh-pin' + (y.i < 0 ? ' gh-kopru' : ''), html: '<span><i>' + (y.i < 0 ? '★' : y.i + 1) + '</i></span>', iconSize: [40, 40], iconAnchor: [20, 40], popupAnchor: [0, -38], tooltipAnchor: [0, -40] });
        var resim = '<img ' + kMini(B + 'images/' + y.foto, KARE) + ' alt="" width="260" height="173">';
        var mk = L.marker(y.konum, { icon: ikon, title: y.ad, alt: y.ad, riseOnHover: true }).addTo(m);
        if (hover) {
          mk.bindTooltip('<div class="gh-onizle">' + resim + '<b>' + esc(y.ad) + '</b><small>' + T.tikla + ': ' + y.yazi.toLocaleLowerCase(T.dil) + '</small></div>', { direction: 'top', className: 'gh-tip', opacity: 1 });
          mk.on('click', function () { geziDetay(y.i); });
        } else {
          mk.bindPopup('<div class="gh-onizle">' + resim + '<b>' + esc(y.ad) + '</b><button type="button" class="btn gh-git" data-gh-git="' + y.i + '">' + y.yazi + ' ›</button></div>', { className: 'gh-pop', maxWidth: 280, minWidth: 240, autoPanPadding: [16, 16] });
        }
        isaret[y.i] = mk;
      });
      // köy ve kanyondaki noktalar başta görünsün; Sulu Mağara (Keskin) düğmesiyle gidilir
      m.fitBounds(L.latLngBounds(yerler.filter(function (y) { return y.i < 6; }).map(function (y) { return y.konum; })), { padding: [50, 50], maxZoom: 17 });
      kutu.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-gh-git]');
        if (b) { m.closePopup(); geziDetay(+b.getAttribute('data-gh-git')); }
      });
      document.querySelectorAll('[data-gh]').forEach(function (b) {
        b.addEventListener('click', function () {
          var i = +b.getAttribute('data-gh'), mk = isaret[i];
          m.flyTo(mk.getLatLng(), i === 6 ? 14 : 16, { duration: 0.8 });
          m.once('moveend', function () { if (hover) mk.openTooltip(); else mk.openPopup(); });
          var hb = document.querySelector('.header'), y = kutu.getBoundingClientRect().top + window.pageYOffset - (hb ? hb.offsetHeight : 0) - 12;
          if (kutu.getBoundingClientRect().top < 0) window.scrollTo({ top: y, behavior: 'smooth' });
        });
      });
    }).catch(function () {
      kutu.innerHTML = '<p class="gh-yukleniyor">' + T.hata + ' <a href="' + MAP + '" target="_blank" rel="noopener">' + T.hataLink + '</a>.</p>';
    });
  }

  function placesSection() {
    return '<section class="section alt"><div class="container"><div class="sec-head"><h2>Görülecek Yerler</h2></div>' +
      '<figure class="fig" style="margin-bottom:24px"><img class="wide" ' + kSet(B + 'images/mesire.jpg') + ' alt="Çeşnigir Kanyonu mesire alanının tepeden görünüşü: Kızılırmak kıyısında seyir terası, yürüyüş yolları ve tekne iskelesi." loading="lazy"></figure>' +
      '<div class="cards">' + GEZI.map(function (g, i) {
        var kredi = g[4] ? credit(g[3], g[4]) : (g[3] ? '<span class="kredi">Fotoğraf: ' + g[3] + '</span>' : '');
        return '<article class="box mk gezi-kart" id="yer-' + (i + 1) + '"><span class="gezi-no" aria-hidden="true">' + (i + 1) + '</span><img ' + kMini(B + 'images/' + g[2], KART) + ' alt="' + esc(g[5] || g[0]) + '" loading="lazy">' +
          '<div class="box-pad"><h3>' + g[0] + '</h3><p>' + g[1] + '</p>' + kredi + '</div></article>';
      }).join('') + '</div>' +
      '<div class="pair" style="margin-top:28px">' +
      '<figure class="fig"><img ' + kSet(B + 'images/kanyon-kopru.jpg') + ' alt="Tarihi Çeşnigir Köprüsü, Kızılırmak\'ın yeşil suyundaki yansımasıyla (Köprüköy, Kırıkkale)." loading="lazy"><figcaption>Köprünün kıyıdan görünüşü. ' + credit(EG, 'Cesnigir_paradise3.jpg') + '</figcaption></figure>' +
      '<figure class="fig"><img ' + kSet(B + 'images/kanyon-teras.jpg') + ' alt="Çeşnigir Kanyonu: Kızılırmak\'ın kayalar arasından geçtiği vadi ve seyir terası." loading="lazy"><figcaption>Kanyon ve seyir terası. ' + credit(EG, 'Cesnigir_paradise2.jpg') + '</figcaption></figure></div>' +
      '<p class="muted small" style="margin-top:20px">Kaynak: <a href="https://www.turkiyegazetesi.com.tr/gundem/bakan-kurumdan-tarihi-bolgede-tekne-turu-717166" target="_blank" rel="noopener">Türkiye Gazetesi</a> · <a href="https://www.discovercappadocia.com/hiking/cesnigir-bridge-koprukoy-hasandede/85" target="_blank" rel="noopener">Discover Cappadocia</a> · <a href="https://en.wikipedia.org/wiki/B%C3%BCkl%C3%BCkale" target="_blank" rel="noopener">Vikipedi, Büklükale</a> · <a href="https://cnnturk.com/yasam/galeri/dogal-agri-kesici-etkisini-duyan-buraya-kosuyor-turkiyenin-her-yerinden-ziyaretci-akini-var-hem-sifa-dagitiyor-hem-de-tarihi-sulu-magara-2182485" target="_blank" rel="noopener">CNN Türk</a></p>' +
      '</div></section>';
  }

  /* Gezilecek Yerler: ziyaretçiye (ve arama motorlarına) yönelik ayrı sayfa. Bilgiler Hakkımızda'daki kaynaklı içerikle aynıdır. */
  function pageGezi() {
    function sss(q, a) { return '<h3 style="margin:18px 0 6px">' + q + '</h3><p style="margin:0">' + a + '</p>'; }
    return '<div class="page-band"><div class="container"><div class="crumb-satir"><div class="crumb"><a href="#/">Ana Sayfa</a> › Gezilecek Yerler</div>' + dilDugme('tr') + '</div>' +
      '<h1>Köprüköy ve Çeşnigir Kanyonu\'nda Gezilecek Yerler</h1>' +
      '<p>Kırıkkale\'nin Keskin ilçesinde, Ankara\'dan günübirlik gidilebilen tarihi köprü, kanyon ve göl kıyısı.</p></div></div>' +
      bolumler([['gz-neler', 'Aktiviteler'], ['gz-yol', 'Ulaşım'], ['geziHarita', 'Harita'], ['gz-sss', 'Sık sorulan sorular']]) +
      '<section class="section"><div class="container grid-main"><div>' +
      para('Köprüköy, Kızılırmak üzerindeki Kapulukaya Baraj Gölü\'nün doğu kıyısında bir köydür. 13. yüzyılda yapıldığı tahmin edilen <b>Çeşnigir Köprüsü</b>, onu çevreleyen <b>Çeşnigir Kanyonu mesire alanı</b>, cam zeminli seyir terası ve tekne turlarıyla Kırıkkale\'de ve Ankara çevresinde bir günde gezilebilecek yerlerden biridir.') +
      '<div class="sec-head" id="gz-neler" style="margin-top:26px"><h2>Burada Neler Yapılır?</h2></div>' +
      '<ul class="check-list" data-ara="gz-neler">' +
      '<li>Tarihi Çeşnigir Köprüsü\'nü yakından görmek</li>' +
      '<li>Kanyona bakan seyir teraslarından (biri cam zeminli) Kızılırmak\'ı izlemek</li>' +
      '<li>Ahşap iskeleden kalkan teknelerle kanyonda tekne turu yapmak</li>' +
      '<li>Kanyon boyunca yaklaşık 6,5 km\'lik yolda yürüyüş yapmak ya da bisiklete binmek</li>' +
      '<li>Mesire alanında piknik yapmak</li>' +
      '<li>Doğada kamp yapmak</li>' +
      '<li>Behrek (Böğrek) Dağı ve çevresindeki tepelerde doğa yürüyüşü (trekking) yapmak</li>' +
      '<li>Gün doğumunu ve gün batımını izlemek</li>' +
      '<li>Özellikle ilkbahar ve sonbaharda tarihi köprüyü, kanyonun ışığını ve nehirdeki yansımaları fotoğraflamak</li>' +
      '<li>Kızılırmak kenarında yöresel kahvaltı yapmak, köylü pazarından alışveriş yapmak</li>' +
      '<li>Göl kıyısında sazan ve tatlı su levreği avlamak</li>' +
      '<li>Karşı kıyıdaki 5 bin yıllık Büklükale ören yerini ve Keskin\'deki Sulu Mağara\'yı görmek</li></ul>' +
      '</div><aside><div class="box box-pad" id="gz-yol" data-ara="gz-yol"><h3>Nerede, Nasıl Gidilir?</h3>' +
      rows([['Yer', 'Köprüköy, Keskin / Kırıkkale'], ['Ankara\'dan', 'yaklaşık 113 km'], ['Kırıkkale\'den', '37 km'], ['Keskin\'den', '25 km'], ['Yol', 'Eski Ankara–Kırşehir yolu üzerinde']]) +
      '<p style="margin:14px 0 0"><a class="btn" href="' + MAP + '" target="_blank" rel="noopener">Haritada aç</a></p></div></aside></div></section>' +
      geziHaritaBolum() +
      placesSection() +
      '<section class="section" id="gz-sss"><div class="container"><div class="sec-head"><h2>Sık Sorulan Sorular</h2></div><div class="box box-pad">' +
      sss('Çeşnigir Köprüsü nerede?', 'Kırıkkale\'nin Keskin ilçesine bağlı Köprüköy\'de, Kızılırmak üzerindedir. Keskin\'e 25 km, Kırıkkale\'ye 37 km, Ankara\'ya yaklaşık 113 km uzaklıktadır.').replace('margin:18px', 'margin:0') +
      sss('Çeşnigir Köprüsü ne zaman yapıldı?', 'Köprünün kesin yapım tarihi bilinmiyor; 13. yüzyılda, Selçuklu döneminde yapıldığı tahmin edilir. Ayrıntılar için <a href="#/tarihimiz">köyün ve köprünün tarihçesine</a> bakabilirsiniz.') +
      sss('Ankara\'dan günübirlik gidilir mi?', 'Evet. Köprüköy Ankara\'ya yaklaşık 113 km uzaklıktadır; köprü, kanyon, seyir terası ve tekne turu bir günde gezilebilir.') +
      sss('En güzel fotoğraf ne zaman çekilir?', 'Gün batımında köprü sudaki yansımasıyla birlikte görünür. Sisli sabahlarda vadiyi kaplayan sis de görülmeye değerdir.') +
      sss('Yakında başka nereler gezilir?', 'Köprünün karşı kıyısındaki Büklükale ören yeri, Keskin\'deki Sulu Mağara ve yakınındaki Ceritkale Kanyonu.') +
      '</div><div class="btn-row" style="margin-top:20px"><a class="btn btn-light" href="#/tarihimiz">Köyün ve köprünün tarihçesi</a><a class="btn btn-light" href="#/fotograflar">Fotoğraf ve video</a></div></div></section>';
  }

  /* ---------- Sizden Gelenler (forum) ----------
     Köylülerin yazı paylaşıp birbirine cevap yazdığı bölüm. Yazılar Supabase'de durur (C.sb, kurulum: araclar/supabase-meydan.sql).
     Gönderilen her yazı ve cevap önce onaya düşer; yönetim panelinde onaylanınca burada görünür (yonetim/duzen.js).
     Liste ve yazı sayfası önce bellekteki son listeyle çizilir (geri dönünce kaldığı yerden açılsın), sonra yenisi gelir.
     Yazıya ve cevaba fotoğraf eklenebilir (en çok C.MEYDAN.fotoEnCok): fotoğraf telefonda küçültülür, Supabase deposuna yüklenir,
     yazıyla birlikte yalnız dosya yolu kaydedilir. Veritabanında fotoğraf sütunu henüz yoksa (kurulum çalıştırılmadıysa)
     bölüm fotoğrafsız çalışmaya devam eder (mSel). */
  var M_AD = 'cd_meydan_ad', mKat = 'Tümü', mSeq = 0, mCache = null;
  function mAd() { var u = uyeOturum(); if (u && u.ad && !E) return u.ad; try { return localStorage.getItem(M_AD) || ''; } catch (e) { return ''; } }
  function mAdKaydet(a) { if (uyeOturum() && !E) return; try { localStorage.setItem(M_AD, a); } catch (e) { /* yok say */ } }
  function mParas(t) {
    return String(t || '').split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('');
  }
  var AV_RENK = ['#7A2E1C', '#0B7A54', '#8A5A12', '#1F5F8B', '#6B4C8A', '#9A3B53'];
  function mAvatar(ad) {
    var w = String(ad || '').trim().split(/\s+/).filter(Boolean), ini = w.slice(0, 2).map(function (s) { return s.charAt(0); }).join('').toLocaleUpperCase('tr'), h = 0;
    for (var i = 0; i < (ad || '').length; i++) h = (h * 31 + ad.charCodeAt(i)) % 997;
    return '<span class="m-av" style="background:' + AV_RENK[h % AV_RENK.length] + '" aria-hidden="true">' + esc(ini || '?') + '</span>';
  }
  /* Yönetim panelinden yazılanlar ("yonetim" sütunu; yalnız panelin giriş koduyla yazılabilir, ziyaretçi bu işareti koyamaz):
     derneğin amblemi, "Dernek Yönetiminden" etiketi ve renkli kutuyla öteki yazılardan ayrılır. */
  var YON = 'Dernek Yönetiminden';
  function yonEtiket(x) { return x.yonetim ? '<span class="badge yon-et">' + YON + '</span>' : ''; }
  function yonSinif(x) { return x.yonetim ? ' yon' : ''; }
  function mBy(x) { return '<p class="m-by">' + (x.yonetim ? '<img class="m-av" src="' + esc(img('images/logo-160.png')) + '" alt="" width="42" height="42">' : mAvatar(x.ad)) + '<span><b>' + esc(x.ad) + '</b>' + yonEtiket(x) + '<span class="m-time">' + esc(C.zaman(x.created_at)) + '</span></span></p>'; }
  // Paylaşılan bağlantı …/?m=12 yazının sayfasını açar (openShared)
  function mShare(k) {
    var url = new URL(B || './', location.href.split(/[?#]/)[0]).href + '?m=' + k.id, text = 'SİZDEN GELENLER: ' + k.baslik + '\n' + url;
    return '<div class="share"><span>Paylaş:</span><a class="s-wa" href="https://wa.me/?text=' + encodeURIComponent(text) + '" target="_blank" rel="noopener">' + icon('wa') + 'WhatsApp</a></div>';
  }
  // Okuma: "fotolar" sütunu henüz yoksa aynı istek sütunsuz yinelenir ve fotoğraf ekleme düğmesi gizlenir
  function mSel(path) {
    var sade = path.replace(',fotolar', '');
    if (C.MEYDAN.fotoYok) return C.sb(sade);
    return C.sb(path).catch(function (e) {
      if (e && e.status === 400 && sade !== path) { C.MEYDAN.fotoYok = true; return C.sb(sade); }
      throw e;
    });
  }
  var KAMERA = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/></svg>';
  // zorunlu: fotoğraf gönderme formu (fotoğrafsız gönderilemez, fotoğraf sütunu kontrolüne bağlı değil)
  // enCok: bu formda en çok kaç fotoğraf (verilmezse C.MEYDAN.fotoEnCok); formun data-en-cok değeriyle aynı olmalı
  function mFotoAlan(zorunlu, enCok) {
    var n = enCok || C.MEYDAN.fotoEnCok;
    return '<div class="m-foto"' + (C.MEYDAN.fotoYok && !zorunlu ? ' hidden' : '') + '><div class="m-foto-list" aria-live="polite"></div>' +
      '<label class="btn btn-light m-foto-btn">' + KAMERA + '<span>Fotoğraf ekle</span><input type="file" class="m-file" accept="image/*"' + (n > 1 ? ' multiple' : '') + '></label>' +
      '<p class="muted small m-note">' + (n === 1 ? 'İsterseniz bir fotoğraf ekleyebilirsiniz.' : (zorunlu ? 'Telefonunuzun galerisinden seçebilir ya da kamerayla çekebilirsiniz. Bir seferde en fazla ' : 'İsterseniz en fazla ') + n + ' fotoğraf ekleyebilirsiniz.') + '</p></div>';
  }
  function mEnCok(f) { return +(f && f.getAttribute('data-en-cok')) || C.MEYDAN.fotoEnCok; }
  function mFotoCiz(f) {
    var a = f._fotos || [], list = f.querySelector('.m-foto-list'), btn = f.querySelector('.m-foto-btn');
    list.innerHTML = a.map(function (x, i) {
      return '<div class="m-foto-kutu"><img src="' + x.url + '" alt="Eklenen fotoğraf ' + (i + 1) + '"><button type="button" data-mf-sil="' + i + '" aria-label="Fotoğraf ' + (i + 1) + ' kaldır">' + icon('x') + 'Kaldır</button></div>';
    }).join('');
    btn.hidden = a.length >= mEnCok(f);
    btn.querySelector('span').textContent = a.length ? 'Bir fotoğraf daha ekle' : 'Fotoğraf ekle';
  }
  // Fotoğrafı uzun kenarı 1600 nokta olacak biçimde küçültür (telefon fotoğrafı 5-10 MB'tan 300-400 KB'a iner)
  function mKucult(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, o = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * o)); c.height = Math.max(1, Math.round(h * o));
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { if (b) ok({ blob: b, url: URL.createObjectURL(b) }); else no(); }, 'image/jpeg', 0.82);
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(); };
      im.src = u;
    });
  }
  document.addEventListener('change', function (e) {
    var sec = e.target;
    if (sec.name === 'kategori' && sec.closest('.m-form')) {
      var bu = sec.value === C.MEYDAN.buyukler, ip = sec.form.querySelector('.m-ipucu'), bas = sec.form.querySelector('[name=baslik]');
      if (ip) ip.hidden = !bu;
      if (bas) bas.placeholder = bu ? MB_ORNEK : 'Örnek: Eski düğünlerimizden bir hatıra';
      return;
    }
  });
  document.addEventListener('change', function (e) {
    var inp = e.target;
    if (!inp.classList || !inp.classList.contains('m-file')) return;
    var f = inp.closest('form'), err = f.querySelector('.m-err'), a = f._fotos = f._fotos || [], lbl = f.querySelector('.m-foto-btn span');
    var files = Array.prototype.slice.call(inp.files || []).filter(function (x) { return /^image\//.test(x.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(x.name); });
    var enCok = mEnCok(f), bos = enCok - a.length, fazla = files.length > bos, bozuk = 0;
    inp.value = '';
    if (!files.length) return;
    err.hidden = true; lbl.textContent = 'Fotoğraf hazırlanıyor…';
    files.slice(0, bos).reduce(function (p, file) {
      return p.then(function () { return mKucult(file).then(function (x) { a.push(x); }, function () { bozuk++; }); });
    }, Promise.resolve()).then(function () {
      mFotoCiz(f);
      if (bozuk) { err.textContent = bozuk > 1 ? 'Bazı fotoğraflar açılamadı. Başka fotoğraf seçin.' : 'Bu fotoğraf açılamadı. Başka bir fotoğraf seçin.'; err.hidden = false; }
      else if (fazla) { err.textContent = enCok === 1 ? 'Yalnız bir fotoğraf eklenebilir; ilki alındı.' : 'En fazla ' + enCok + ' fotoğraf eklenebilir; ilk ' + enCok + ' tanesi alındı.'; err.hidden = false; }
    });
  });
  /* "Köyümüzün Büyükleri": köyün yaşayan ve rahmetli büyükleri, köye emeği geçenler, bilinmesi gereken kişi ve olaylar.
     Amaç köyün kültürünü ve tarihini doğru biçimde yazıya geçirip saklamak (site bir arşiv). Bu konu seçilince formda
     ne yazılacağını anlatan kısa bir yol gösterici çıkar. #/meydan/buyuklerimiz formu bu konu seçili açar (duyurudaki düğme). */
  var mYeniKat = '', MB_ORNEK = 'Örnek: Köyümüzün ilk öğretmeni';
  function mBuyukIpucu(goster) {
    return '<div class="m-ipucu"' + (goster ? '' : ' hidden') + '><b>Ne yazabilirsiniz?</b><ul>' +
      '<li>Kimi anlatıyorsunuz? Adı, lakabı, hangi aileden olduğu.</li>' +
      '<li>Biliyorsanız doğum ve vefat yılı.</li>' +
      '<li>Köyümüze ne kazandırdı, nelerle hatırlanır?</li>' +
      '<li>Bu bilgiyi kimden duydunuz ya da nereden biliyorsunuz?</li>' +
      '<li>Köyümüzde yaşanmış, unutulmaması gereken bir olayı da yazabilirsiniz.</li></ul>' +
      '<p>Eski bir fotoğraf varsa ekleyin. Dernek yönetimi yazıyı okur, gerekirse sizinle konuşur, sonra yayınlar.</p></div>';
  }
  function mForm(tur, konuId, yk) {
    var yonet = E && E.mYaz;   // yönetim paneli: ad sorulmaz, dernek yönetimi adına hemen yayınlanır
    var uye = !yonet && uyeOturum();   // giriş yapmış üye: ad sorulmaz, üyelik adı veritabanında yazılır (uye_yaz)
    var yeni = tur === 'konu', L = tur === 'yorum' ? YL[yk] || YL.yorum : null;
    return '<form class="m-form" data-m-form="' + tur + '"' + (konuId ? ' data-konu="' + konuId + '"' : '') + ' novalidate>' +
      (yeni ? '' : '<h3 class="m-form-h">' + (L ? L.h : 'Cevap yazın') + '</h3>') +
      (yonet ? '<p class="yon-not"><span class="badge yon-et">' + YON + '</span> Buradan yazdığınız, dernek yönetimi adına bu etiketle hemen yayınlanır.</p>' :
        uye && uye.ad ? '<p class="uye-not" data-uye-adiyla>' + mAvatar(uye.ad) + '<span><b>' + esc(uye.ad) + '</b> adıyla paylaşıyorsunuz.</span></p>' :
        '<label class="m-l">Adınız ve soyadınız<input name="ad" autocomplete="name" maxlength="60" value="' + esc(mAd()) + '"></label>') +
      (yeni ? '<label class="m-l">Ne hakkında?<select name="kategori">' + C.MEYDAN.kategoriler.map(function (k) { return '<option' + (k === mYeniKat ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select></label>' +
        mBuyukIpucu(mYeniKat === C.MEYDAN.buyukler) +
        '<label class="m-l">Başlık<input name="baslik" maxlength="120" placeholder="' + (mYeniKat === C.MEYDAN.buyukler ? MB_ORNEK : 'Örnek: Eski düğünlerimizden bir hatıra') + '"></label>' : '') +
      '<label class="m-l">' + (yeni ? 'Yazınız' : L ? L.l : 'Cevabınız') + '<textarea name="metin" rows="' + (yeni ? 6 : 4) + '" maxlength="' + (yeni ? 4000 : 2000) + '"></textarea></label>' +
      (L ? '' : mFotoAlan()) +
      '<label class="m-hp" aria-hidden="true">Web sitesi<input name="web" tabindex="-1" autocomplete="off"></label>' + (L || yonet ? '' : onayAlan('yazi')) +
      '<p class="m-err" role="alert" hidden></p>' +
      '<button type="submit" class="btn">' + icon(yeni ? 'pen' : 'chat') + (yeni ? 'Gönder' : L ? L.b : 'Cevabı gönder') + '</button>' +
      (yonet ? '' : '<p class="muted small m-note">Yazdıklarınız dernek yönetimi onayladıktan sonra sitede görünür.' + (uye && uye.ad ? ' Sonradan düzeltmek için <a href="#/uye/paylasimlar">Paylaşımlarım</a> bölümüne bakın.' : '') + '</p>') + '</form>';
  }
  // Üyenin oturumu kapanmışsa yazdığı silinmesin: "… adıyla paylaşıyorsunuz" yerine ad kutusu gelir
  function uyeAdSor(f) {
    var n = f.querySelector('[data-uye-adiyla]'); if (!n) return;
    var t = document.createElement('div'); t.innerHTML = '<label class="m-l">Adınız ve soyadınız<input name="ad" autocomplete="name" maxlength="60"></label>';
    n.parentNode.replaceChild(t.firstChild, n);
  }
  function mFail() {
    return '<div class="box empty"><b>Yazılar şu anda açılamadı</b>İnternet bağlantınızı kontrol edip sayfayı yenileyin.</div>';
  }

  function mCard(k) {
    return '<article class="m-card' + (k.sabit ? ' pin' : '') + yonSinif(k) + '" data-m-konu="' + k.id + '"' + (k.sabit ? ' data-sabit="1"' : '') + '>' +
      '<div class="news-meta">' + (k.sabit ? '<span class="badge m-pinned">Sabit</span>' : '') + '<span class="badge">' + esc(k.kategori) + '</span></div>' +
      '<h3><a class="ev-link" href="#/konu/' + k.id + '"><b>' + esc(k.baslik) + '</b></a></h3>' + mBy(k) +
      '<p class="m-ex">' + esc(excerpt(k.metin, 220)) + '</p>' + C.fotolarHtml(k, 3) +
      '<a class="m-replies" href="#/konu/' + k.id + '">' + icon('chat') + (+k.cevap_sayisi ? (+k.cevap_sayisi) + ' cevap · Oku ve cevap yaz' : 'Devamını oku ve cevap yaz') + '</a>' + (mYonCevap[k.id] ? '<p class="yon-cvp">' + icon('chat') + 'Dernek yönetimi cevapladı</p>' : '') + '</article>';
  }
  // Yönetimin yazdığı ya da cevapladığı yazılar: kartta "Dernek yönetimi cevapladı" yazar, "Dernek Yönetiminden" düğmesi bunları süzer
  var mYonCevap = {};
  function mYonlu(k) { return k.yonetim || mYonCevap[k.id]; }
  function mListHtml() {
    if (!mCache) return '<p class="loading">Yazılar yükleniyor…</p>';
    var list = mKat === 'Tümü' ? mCache : mKat === YON ? mCache.filter(mYonlu) : mCache.filter(function (k) { return k.kategori === mKat; });
    return list.length ? '<div class="m-list">' + list.map(mCard).join('') + '</div>' :
      '<div class="box empty"><b>' + (mCache.length ? 'Bu başlıkta henüz yazı yok' : 'Henüz yazı yok') + '</b>İlk yazıyı siz paylaşın.</div>';
  }
  function mDrawn(sayfa) { realLinks(main);
    if (C.MEYDAN.fotoYok) main.querySelectorAll('.m-foto').forEach(function (x) { x.hidden = true; }); document.dispatchEvent(new CustomEvent('meydan:ciz', { detail: { sayfa: sayfa } })); }
  /* Ana sayfa: "Sizden Gelenler" önizlemesi. Onaylı en yeni 3 yazı (başlık, kısa metin, varsa ilk fotoğraf, ad, zaman);
     dokununca yazı açılır. Altta "Siz de yazın" düğmesi yazı formunu açık hâlde açar (#/meydan/yaz).
     Telefonda açılışı yavaşlatmasın diye yazılar kutu ekrana yaklaşınca yüklenir. */
  var mSon = null;
  function mSonSatir(k) {
    var f = C.fotolar(k)[0];
    return '<a class="m-son-i' + yonSinif(k) + '" href="#/konu/' + k.id + '">' +
      (f ? '<img src="' + esc(C.fotoUrl(f)) + '" alt="" loading="lazy" width="64" height="64">' : '<span class="m-son-ik" aria-hidden="true">' + icon('chat') + '</span>') +
      '<span class="m-son-t"><b>' + esc(k.baslik) + '</b><span class="m-son-ex">' + esc(excerpt(k.metin, 110)) + '</span>' +
      yonEtiket(k) + '<span class="m-son-by">' + esc(k.ad) + ' · ' + esc(C.zaman(k.created_at)) + (+k.cevap_sayisi ? ' · ' + (+k.cevap_sayisi) + ' cevap' : '') + '</span></span></a>';
  }
  function mSonIc() {
    if (mSon === null) return '<p class="m-son-yuk">Yazılar yükleniyor…</p>';
    if (mSon === false) return '<p class="m-son-yuk">Yazılar şu anda açılamadı.</p>';
    if (!mSon.length) return '<p class="m-son-yuk">Henüz yazı yok. İlk yazıyı siz paylaşın.</p>';
    return mSon.map(mSonSatir).join('');
  }
  function mSonKutu() {
    setTimeout(function () {
      var b = $('mSon'); if (!b || mSon) return;
      var yukle = function () {
        mSel('/forum_konular?select=id,baslik,metin,ad,yonetim,cevap_sayisi,created_at,fotolar&order=created_at.desc&limit=3')
          .then(function (r) { mSon = C.arr(r); }, function () { mSon = false; })
          .then(function () { var x = $('mSon'); if (x) { x.innerHTML = mSonIc(); realLinks(x); } if (mSon === false) mSon = null; });
      };
      if (!('IntersectionObserver' in window)) return yukle();
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); yukle(); } }, { rootMargin: '600px 0px' });
      io.observe(b);
    }, 0);
    return '<section class="box m-son" aria-labelledby="mSonH"><div class="m-son-head"><h3 id="mSonH">Sizden Gelenler</h3><a href="#/meydan">Tümünü gör ›</a></div>' +
      '<p class="m-son-alt">Hatıranızı, sorunuzu, gurbetten selamınızı paylaşın; köylülerimizle sohbet edin.</p>' +
      '<div id="mSon" class="m-son-list" aria-live="polite">' + mSonIc() + '</div>' +
      '<a class="btn m-son-btn" href="#/meydan/yaz">' + icon('pen') + 'Siz de yazın</a></section>';
  }
  // yaz: true = yazı formu açık gelir; 'buyuk' = form "Köyümüzün Büyükleri" seçili açık gelir, liste de o konuya süzülür
  function pageForum(yaz) {
    var seq = ++mSeq;
    mYeniKat = yaz === 'buyuk' ? C.MEYDAN.buyukler : '';
    if (yaz === 'buyuk') mKat = C.MEYDAN.buyukler;
    setTimeout(function () {
      Promise.all([
        mSel('/forum_konular?select=id,kategori,baslik,metin,ad,yonetim,sabit,cevap_sayisi,son_hareket,created_at,fotolar&order=sabit.desc,son_hareket.desc&limit=300'),
        C.sb('/forum_cevaplar?yonetim=is.true&select=konu_id&limit=1000').catch(function () { return []; })
      ]).then(function (r) { mYonCevap = {}; C.arr(r[1]).forEach(function (c) { mYonCevap[c.konu_id] = 1; }); mCache = C.arr(r[0]); }, function () { if (!mCache) mCache = false; })
        .then(function () {
          var b = $('mList'); if (seq !== mSeq || !b) return;
          var yd = main.querySelector('[data-m-kat="' + YON + '"]');
          if (yd && mCache) yd.hidden = !mCache.some(mYonlu);
          b.innerHTML = mCache === false ? mFail() : mListHtml();
          mDrawn('meydan');
        });
    }, 0);
    var kats = ['Tümü'].concat(C.MEYDAN.kategoriler, YON);
    return band('Sizden Gelenler', 'Hatıranızı, sorunuzu, gurbetten selamınızı paylaşın; köylülerimizle sohbet edin.') +
      '<section class="section"><div class="container m-wrap"><div class="m-main">' +
      '<details class="m-new"' + (yaz ? ' open' : '') + '><summary class="btn">' + icon('pen') + 'Yeni yazı paylaş</summary><div class="box box-pad">' + mForm('konu') + '</div></details>' +
      '<div class="filters" role="group" aria-label="Yazıların konusu">' + kats.map(function (t) {
        return '<button type="button" data-m-kat="' + esc(t) + '" aria-pressed="' + (t === mKat) + '"' + (t === YON && !(mCache && mCache.some(mYonlu)) ? ' hidden' : '') + '>' + esc(t) + '</button>';
      }).join('') + '</div>' +
      '<div id="mList">' + (mCache === false ? '<p class="loading">Yazılar yükleniyor…</p>' : mListHtml()) + '</div></div>' +
      '<aside class="m-side"><div class="box box-pad m-rules"><h3>Paylaşım kuralları</h3><ul>' +
      '<li>Adınızı ve soyadınızı yazın.</li><li>Saygılı bir dil kullanın; kırıcı söz, siyaset ve kavga yok.</li>' +
      '<li>Telefon, adres gibi kişisel bilgileri paylaşmayın.</li><li>Yazınıza ve cevabınıza fotoğraf ekleyebilirsiniz; başkasının fotoğrafını izinsiz paylaşmayın.</li><li>Her yazı ve cevap, dernek yönetimi onayladıktan sonra yayınlanır.</li></ul>' +
      (MARKET ? '<p class="small muted" style="margin:10px 0 0">Satılık ve aranan şeyler için <a href="#/pazar">Market</a> sayfasına bakın.</p>' : '') + '</div></aside>' +
      '</div></section>';
  }

  function mReply(c) { return '<div class="m-rep' + yonSinif(c) + '" data-m-cevap="' + c.id + '">' + mBy(c) + '<div class="m-rep-text">' + mParas(c.metin) + '</div>' + C.fotolarHtml(c) + '</div>'; }
  function mTopicHtml(k) {
    return '<article class="m-art' + yonSinif(k) + '" data-m-konu="' + k.id + '"' + (k.sabit ? ' data-sabit="1"' : '') + '>' +
      '<div class="news-meta">' + (k.sabit ? '<span class="badge m-pinned">Sabit</span>' : '') + '<span class="badge">' + esc(k.kategori) + '</span></div>' +
      '<h1>' + esc(k.baslik) + '</h1>' + mBy(k) + '<div class="article-text">' + mParas(k.metin) + '</div>' + C.fotolarHtml(k) + mShare(k) + '</article>' +
      '<section class="m-rep-sec"><h2 class="m-rep-h">Cevaplar</h2><div id="mReps"><p class="muted">Cevaplar yükleniyor…</p></div><div id="mPend"></div>' +
      '<div class="box box-pad">' + mForm('cevap', k.id) + '</div></section>' +
      '<p style="margin-top:24px"><a class="btn btn-light" href="#/meydan">‹ Sizden Gelenler</a></p>';
  }
  function pageTopic(id) {
    var seq = ++mSeq, k = /^\d+$/.test(id) && mCache ? mCache.filter(function (x) { return String(x.id) === id; })[0] : null;
    var gone = band('Yazı bulunamadı') + '<section class="section"><div class="container"><p>Bu yazı kaldırılmış ya da henüz onaylanmamış olabilir.</p><a class="btn" href="#/meydan">Sizden Gelenler</a></div></section>';
    if (!/^\d+$/.test(id)) return gone;
    setTimeout(function () {
      Promise.all([
        k ? Promise.resolve([k]) : mSel('/forum_konular?id=eq.' + id + '&select=id,kategori,baslik,metin,ad,yonetim,sabit,cevap_sayisi,son_hareket,created_at,fotolar'),
        mSel('/forum_cevaplar?konu_id=eq.' + id + '&select=id,metin,ad,yonetim,created_at,fotolar&order=created_at.asc&limit=500')
      ]).then(function (r) {
        if (seq !== mSeq) return;
        var x = C.arr(r[0])[0], box = $('mTopic');
        if (!box) return;
        if (!x) { main.innerHTML = gone; realLinks(main); return; }
        if (!box.querySelector('[data-m-konu]')) { box.innerHTML = mTopicHtml(x); document.title = x.baslik + ' · Sizden Gelenler · Çeşnigir-Der'; }
        var reps = C.arr(r[1]);
        $('mReps').innerHTML = reps.length ? '<div class="m-reps">' + reps.map(mReply).join('') + '</div>' : '<p class="muted">Henüz cevap yok. İlk cevabı siz yazın.</p>';
        box.querySelector('.m-rep-h').textContent = reps.length ? 'Cevaplar (' + reps.length + ')' : 'Cevaplar';
        mDrawn('konu');
      }).catch(function () {
        var box = $('mTopic'); if (seq !== mSeq || !box) return;
        if (box.querySelector('#mReps')) $('mReps').innerHTML = '<p class="muted">Cevaplar şu anda açılamadı. Sayfayı yenileyin.</p>';
        else box.innerHTML = mFail();
      });
    }, 0);
    return '<div class="page-band"><div class="container"><div class="crumb"><a href="#/">Ana Sayfa</a> › <a href="#/meydan">Sizden Gelenler</a></div></div></div>' +
      '<section class="section"><div class="container"><div class="article m-topic" id="mTopic">' + (k ? mTopicHtml(k) : '<p class="loading">Yükleniyor…</p>') + '</div></div></section>';
  }

  // Formdaki fotoğrafları sırayla yükler, dosya yollarını döndürür (yüklenmiş olan yeniden yüklenmez)
  function mFotoGonder(fotos, btn) {
    return fotos.reduce(function (p, x, i) {
      return p.then(function (yollar) {
        btn.textContent = fotos.length > 1 ? 'Fotoğraflar yükleniyor (' + (i + 1) + ' / ' + fotos.length + ')…' : 'Fotoğraf yükleniyor…';
        return x.yol ? yollar.concat(x.yol) : C.fotoYukle(x.blob).then(function (yol) { x.yol = yol; return yollar.concat(yol); });
      });
    }, Promise.resolve([]));
  }
  function mThanks(tur) {
    return '<div class="m-thanks" role="status"><b>Teşekkürler, ' + ({ konu: 'yazınız', cevap: 'cevabınız', yorum: 'mesajınız' }[tur]) + ' alındı.</b>' +
      '<p>Dernek yönetimi onayladıktan sonra burada görünecek.</p>' +
      '<button type="button" class="btn btn-light" data-m-again="' + tur + '">' + ({ konu: 'Bir yazı daha yaz', cevap: 'Bir cevap daha yaz', yorum: 'Bir mesaj daha yaz' }[tur]) + '</button></div>';
  }
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-m-form]');
    if (!f) return;
    e.preventDefault();
    var tur = f.getAttribute('data-m-form'), v = {}, err = f.querySelector('.m-err'), btn = f.querySelector('button[type=submit]');
    ['ad', 'kategori', 'baslik', 'metin', 'web'].forEach(function (n) { if (f.elements[n]) v[n] = f.elements[n].value.trim(); });
    function hata(t, n) { err.textContent = t; err.hidden = false; if (n && f.elements[n]) f.elements[n].focus(); }
    var yonet = E && E.mYaz;
    var uyeAd = f.querySelector('[data-uye-adiyla]'), uo = uyeOturum();
    if (!yonet && uyeAd && !uo) { uyeAdSor(f); return hata('Üye oturumunuz kapanmış. Adınızı yazıp gönderin ya da önce yeniden giriş yapın.', 'ad'); }
    if (!yonet && !uyeAd && v.ad.length < 3) return hata('Lütfen adınızı ve soyadınızı yazın.', 'ad');
    if (tur === 'konu' && v.baslik.length < 3) return hata('Lütfen yazınıza bir başlık yazın.', 'baslik');
    if (v.metin.length < 2) return hata(tur === 'konu' ? 'Lütfen yazınızı yazın.' : tur === 'cevap' ? 'Lütfen cevabınızı yazın.' : 'Lütfen mesajınızı yazın.', 'metin');
    if (onayYok(f)) return hata(ONAY_H, 'onay');
    err.hidden = true;
    if (!yonet && !uyeAd) mAdKaydet(v.ad);
    var label = btn.innerHTML;
    btn.disabled = true; btn.textContent = 'Gönderiliyor…';
    var fotos = (f._fotos || []).slice();
    var done = function () { fotos.forEach(function (x) { URL.revokeObjectURL(x.url); });
      var t = document.createElement('div'); t.innerHTML = mThanks(tur); f.parentNode.replaceChild(t.firstChild, f); };
    if (v.web) { done(); return; }   // yalnız otomatik programların doldurduğu gizli alan
    var ys = f.closest('.y-sec');
    var body = tur === 'konu' ? { ad: v.ad, kategori: v.kategori, baslik: v.baslik, metin: v.metin } :
      tur === 'yorum' ? { ad: v.ad, metin: v.metin, hedef_tur: ys.getAttribute('data-y'), hedef: ys.getAttribute('data-yh'), hedef_baslik: (ys.getAttribute('data-yb') || '').slice(0, 200) } :
      { ad: v.ad, metin: v.metin, konu_id: +f.getAttribute('data-konu') };
    // Fotoğraflar sırayla yüklenir; hepsi yüklenince yazı, dosya yollarıyla birlikte kaydedilir
    mFotoGonder(fotos, btn).then(function (yollar) {
      if (yollar.length) { body.fotolar = yollar; btn.textContent = 'Gönderiliyor…'; }
      if (yonet) return E.mYaz(tur, body);
      if (uyeAd) return C.sb('/rpc/uye_yaz', { method: 'POST', body: { oturum: uo.oturum, tur: tur, kayit: body } }).then(function (r) {
        if (r && r.tamam) { uyeVeri = null; return; }
        if (r && r.hata === 'oturum') { uyeKaydet(null); uyeVeri = null; uyeAdSor(f); throw { uye: 'Üye oturumunuz kapanmış. Adınızı yazıp gönderin ya da önce yeniden giriş yapın.' }; }
        throw { uye: 'Kısa sürede çok fazla yazı gönderdiniz. Lütfen 10 dakika sonra tekrar deneyin.' };
      });
      return C.sb({ konu: '/forum_konular', cevap: '/forum_cevaplar', yorum: '/yorumlar' }[tur], { method: 'POST', headers: { Prefer: 'return=minimal' }, body: body });
    }).then(yonet ? function () { fotos.forEach(function (x) { URL.revokeObjectURL(x.url); }); } : done).catch(function (er) {
        btn.disabled = false; btn.innerHTML = label;
        hata(er && er.uye ? er.uye : er && er.status === 'net' ? 'İnternet bağlantısı yok gibi görünüyor. Bağlantınızı kontrol edip tekrar deneyin.' :
          er && er.foto ? 'Fotoğraf yüklenemedi. Biraz sonra tekrar deneyin ya da fotoğrafı kaldırıp yazınızı fotoğrafsız gönderin. (Hata F' + er.status + (er.message ? ': ' + er.message : '') + ')' :
          er && /çok fazla/.test(er.message || '') ? er.message : 'Gönderilemedi. Lütfen biraz sonra tekrar deneyin.' + (er && er.status ? ' (Hata ' + er.status + (er.message ? ': ' + String(er.message).slice(0, 120) : '') + ')' : ''));
      });
  });
  document.addEventListener('click', function (e) {
    var k = e.target.closest('[data-m-kat]');
    if (k) {
      mKat = k.getAttribute('data-m-kat');
      main.querySelectorAll('[data-m-kat]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === k)); });
      var l = $('mList'); if (l && mCache) { l.innerHTML = mListHtml(); mDrawn('meydan'); }
      return;
    }
    var mf = e.target.closest('[data-mf]');
    if (mf) {
      e.preventDefault();
      var kutu = mf.closest('[data-mf-list]'), sahip = kutu.closest('.m-card,.m-art,.m-rep,.ed-m-item'), kim = sahip && sahip.querySelector('.m-by b, .ed-m-by b');
      openV(kutu.getAttribute('data-mf-list').split(',').map(function (p) { return { src: C.fotoUrl(p), cap: kim ? kim.textContent : '' }; }), +mf.getAttribute('data-mf'));
      return;
    }
    var sil = e.target.closest('[data-mf-sil]');
    if (sil) {
      var ff = sil.closest('form'), x = ff._fotos.splice(+sil.getAttribute('data-mf-sil'), 1)[0];
      if (x) URL.revokeObjectURL(x.url);
      ff.querySelector('.m-err').hidden = true;
      mFotoCiz(ff); ff.querySelector('.m-file').focus();
      return;
    }
    var a = e.target.closest('[data-m-again]');
    if (a) {
      var tur = a.getAttribute('data-m-again'), konu = main.querySelector('[data-m-konu]'), ys = a.closest('.y-sec');
      var t = document.createElement('div'); t.innerHTML = mForm(tur, tur === 'cevap' && konu ? konu.getAttribute('data-m-konu') : null, ys ? ys.getAttribute('data-yk') : null);
      var f = t.firstChild; a.parentNode.parentNode.replaceChild(f, a.parentNode);
      var inp = f.elements[tur === 'konu' ? 'baslik' : 'metin']; if (inp) inp.focus();
    }
  });

  /* ---------- Yorumlar: haberlere (duyurular), etkinliklere ve fotoğraflara ----------
     Sizden Gelenler ile aynı düzen: yorumlar Supabase'de (yorumlar tablosu), her yorum önce onaya düşer.
     Vefat ilanında "Başsağlığı dilekleri", düğün ve nişanda "Tebrik ve dilekler" olarak görünür.
     Fotoğrafın kendi sayfası var (#/foto/<dosya adı>): büyük fotoğraf, önceki/sonraki ve yorumlar. */
  var YL = {
    yorum: { t: 'Yorumlar', h: 'Yorum yazın', l: 'Yorumunuz', b: 'Yorumu gönder', bos: 'Henüz yorum yok. İlk yorumu siz yazın.' },
    vefat: { t: 'Başsağlığı dilekleri', h: 'Başsağlığı dileyin', l: 'Mesajınız', b: 'Gönder', bos: 'Henüz mesaj yok.' },
    tebrik: { t: 'Tebrik ve dilekler', h: 'Tebrik edin', l: 'Mesajınız', b: 'Gönder', bos: 'Henüz mesaj yok. İlk tebriği siz yazın.' }
  };
  function yKind(tur) { return tur === 'Vefat' ? 'vefat' : tur === 'Düğün' || tur === 'Nişan' ? 'tebrik' : 'yorum'; }
  // Fotoğrafın kimliği: dosya adı (images/galeri/kopru-gunbatimi.jpg -> kopru-gunbatimi)
  function fKey(x) { return String(x.foto || '').split('?')[0].split('/').pop().replace(/\.[a-z0-9]+$/i, ''); }
  function yBox(tur, hedef, baslik, kayitTuru) {
    var k = yKind(kayitTuru), L = YL[k];
    return '<section class="y-sec" data-y="' + tur + '" data-yh="' + esc(hedef) + '" data-yb="' + esc(baslik || '') + '" data-yk="' + k + '">' +
      '<h2 class="m-rep-h">' + esc(L.t) + '</h2><div class="y-list"><p class="muted">Yükleniyor…</p></div><div class="y-pend"></div>' +
      '<div class="box box-pad">' + mForm('yorum', null, k) + '</div></section>';
  }
  function yItem(c) { return '<div class="m-rep' + yonSinif(c) + '" data-y-id="' + c.id + '">' + mBy(c) + '<div class="m-rep-text">' + mParas(c.metin) + '</div></div>'; }
  function yLoad(page) {
    var s = main.querySelector('.y-sec');
    if (!s) return;
    var seq = ++mSeq, L = YL[s.getAttribute('data-yk')] || YL.yorum;
    C.sb('/yorumlar?hedef_tur=eq.' + s.getAttribute('data-y') + '&hedef=eq.' + encodeURIComponent(s.getAttribute('data-yh')) + '&select=id,ad,yonetim,metin,created_at&order=created_at.asc&limit=500')
      .then(function (r) {
        if (seq !== mSeq || !s.isConnected) return;
        r = C.arr(r);
        s.querySelector('.y-list').innerHTML = r.length ? '<div class="m-reps">' + r.map(yItem).join('') + '</div>' : '<p class="muted">' + esc(L.bos) + '</p>';
        s.querySelector('.m-rep-h').textContent = L.t + (r.length ? ' (' + r.length + ')' : '');
        mDrawn(page);
      }, function () { if (s.isConnected) s.querySelector('.y-list').innerHTML = ''; });
  }
  // Kartlardaki yorum sayısı (duyuru, etkinlik, fotoğraf): yayındaki bütün yorumların yalnız hedefleri okunur, iki dakika saklanır
  var yCount = null, yCountT = 0, yCountP = null;
  function yCounts() {
    if (yCount && Date.now() - yCountT < 120000) return Promise.resolve(yCount);
    if (!yCountP) yCountP = C.sb('/yorumlar?select=hedef_tur,hedef&limit=10000').then(function (r) {
      var c = {}; C.arr(r).forEach(function (y) { var k = y.hedef_tur + ':' + y.hedef; c[k] = (c[k] || 0) + 1; });
      yCount = c; yCountT = Date.now(); yCountP = null; return c;
    }, function (e) { yCountP = null; throw e; });
    return yCountP;
  }
  function yBadges() {
    if (!main.querySelector('[data-yc]')) return;
    yCounts().then(function (c) {
      main.querySelectorAll('[data-yc]').forEach(function (el) {
        var n = c[el.getAttribute('data-yc')];
        if (!n || el.querySelector('.y-n')) return;
        var b = '<span class="y-n" title="' + n + ' yorum">' + icon('chat') + n + '</span>';
        var at = el.classList.contains('news') ? el.querySelector('.news-meta') : el.classList.contains('ev') ? el.querySelector('.ev-info .muted') : el;
        if (at) at.insertAdjacentHTML('beforeend', b);
      });
    }).catch(function () { /* sayı görünmez, o kadar */ });
  }
  function pagePhoto(key) {
    var x = null;
    data.galeri.some(function (y) { if (fKey(y) === key) { x = y; return true; } return false; });
    if (!x) return band('Fotoğraf bulunamadı') + '<section class="section"><div class="container"><p>Bu fotoğraf kaldırılmış olabilir.</p><a class="btn" href="#/fotograflar">Tüm fotoğraflar</a></div></section>';
    // önceki / sonraki fotoğraf aynı bölümden (Köyümüzden ya da Derneğimizden)
    var kat = fKat(x), list = data.galeri.filter(function (y) { return fKat(y) === kat; }), i = list.indexOf(x), gi = data.galeri.indexOf(x);
    var n = list.length, prev = list[(i - 1 + n) % n], next = list[(i + 1) % n], cap = x.aciklama || '';
    fotoSekme = kat;
    return '<div class="page-band"><div class="container"><div class="crumb"><a href="#/">Ana Sayfa</a> › <a href="#/fotograflar">Galeri</a> › <a href="#/fotograflar/' + kat + '">' + FOTO_KAT[kat][1] + '</a></div></div></div>' +
      '<section class="section"><div class="container"><article class="article" data-gk="' + kat + '">' +
      '<button type="button" class="article-img" data-gal="' + gi + '" aria-label="Fotoğrafı büyüt"><img ' + kSet(img(x.foto)) + ' alt="' + esc(fAlt(x)) + '" style="aspect-ratio:auto;object-fit:contain"></button>' +
      (cap ? '<h1 class="f-cap">' + esc(cap) + '</h1>' : '<h1 class="f-cap">' + FOTO_KAT[kat][0] + ' · ' + (i + 1) + '\u00a0/\u00a0' + n + '</h1>') +
      (x.gonderen ? '<p class="muted">Gönderen: ' + esc(x.gonderen) + '</p>' : '') +
      (x.kaynak ? '<p class="muted small">Kaynak: ' + (C.linkUrl(x.kaynak_link) ? '<a href="' + esc(C.linkUrl(x.kaynak_link)) + '" target="_blank" rel="noopener">' + esc(x.kaynak) + '</a>' : esc(x.kaynak)) + '</p>' : '') +
      (n > 1 ? '<div class="btn-row f-gez"><a class="btn btn-light" href="#/foto/' + encodeURIComponent(fKey(prev)) + '" aria-label="Önceki fotoğraf">‹ Önceki</a>' +
        '<a class="btn btn-light" href="#/foto/' + encodeURIComponent(fKey(next)) + '" aria-label="Sonraki fotoğraf">Sonraki ›</a></div>' : '') +
      yBox('foto', key, cap || 'Fotoğraf') +
      '<p style="margin-top:24px"><a class="btn btn-light" href="#/fotograflar/' + kat + '">‹ ' + FOTO_KAT[kat][0] + '</a></p></article></div></section>';
  }

  /* ---------- Sitede arama (#/ara/kelime) ----------
     Yalnız sitede herkese açık duran içerik aranır: data/*.json (duyurular, yaklaşan etkinlikler, fotoğraflar, videolar, market, esnaf),
     Sizden Gelenler'in yayındaki yazıları (data/sizden.json; onay bekleyenler veritabanı kuralı gereği oraya hiç gelmez)
     ve Tarihimiz ile Gezilecek Yerler'in metni. Üyelere özel duyurular yalnız girişten sonra veritabanından gelir; aramada yoktur.
     Arama telefonun içinde yapılır, sunucuya bir şey gitmez. Büyük-küçük harf ve "ı/i, ş/s, ğ/g, ç/c, ö/o, ü/u" farkı önemsizdir.
     Yeni bir bölüm (ör. Ramazan Köşesi) eklenince araKayitlar() içine bir grup eklemek yeterli. */
  var araSizden = null, araSizdenYuk = false, araHedef = '', araTimer = 0, araAcik = {}, araSonQ = null;
  var ARA_ORNEK = ['Köprü', 'Vefat', 'Düğün', 'Atatürk', 'Kanyon', 'Elektrik', MARKET ? 'Bal' : 'Kandil'];
  var ARA_GRUP = [
    ['sayfa', 'Sayfalar'], ['dernek', 'Derneğimiz (Hakkımızda)'], ['duyuru', 'Duyurular ve Haberler'], ['etkinlik', 'Etkinlikler'], ['sizden', 'Sizden Gelenler'], ['rehber', 'Esnaf Rehberi'],
    ['pazar', 'Market'], ['foto', 'Fotoğraflar'], ['video', 'Videolar'], ['tarih', 'Tarihimiz'], ['gezi', 'Gezilecek Yerler']
  ];
  // Sayfa kısayolları: "iletişim", "adres", "radyo" gibi yazanlar doğrudan sayfaya gider
  var ARA_SAYFA = [
    ['Hakkımızda', '#/hakkimizda', 'dernek yönetim kurulu başkan denetim kasa gelir gider adres iletişim harita konum dernek binası'],
    ['Bize Ulaşın', '#/bize-ulasin', 'mesaj gönder iletişim yaz öneri şikayet istek'],
    ['Oyun Odası (okey, tavla, kart oyunları)', '#/oyun', 'oyun odası okey 101 tavla pişti batak king briç kart masa taş zar pul istaka köy kahvesi kahvehane'],
    ['Oyun Odası genel sohbet', '#/oyun/sohbet', 'sohbet kahve kahvehane canlı mesaj yazış'],
    ['Etkinlik takvimi', '#/etkinlikler', 'takvim düğün nişan mevlit toplantı bayram kandil özel gün etkinlik bildir'],
    ['Galeri', '#/fotograflar', 'fotoğraf resim video galeri gönder'],
    ['Esnaf Rehberi', '#/rehber', 'esnaf dükkan işletme usta rehber'],
    ['Sizden Gelenler', '#/meydan', 'forum yazı hatıra selam gurbet soru cevap'],
    ['Gezilecek Yerler', '#/gezilecek-yerler', 'gezi kanyon tekne turu seyir terası mesire piknik harita yol'],
    ['Tarihimiz', '#/tarihimiz', 'tarih tarihçe köprü osmanlı selçuklu derbend'],
    ['Köyü 3D gezin', B + '3d/', '3d üç boyutlu oyun model çeşnigir strike'],
    ['Keskin FM radyo (ana sayfa)', '#/', 'radyo keskin fm canlı yayın müzik']
  ];
  // Karşılaştırma için sadeleştirme: küçük harf, ı→i, şapkalar ve noktalar (ş, ğ, ç, ö, ü, â, î) düşer, kesme işareti yok sayılır.
  // m: sadeleşmiş metnin her harfinin asıl metindeki yeri (sonuçta eşleşen kısmı işaretlemek için)
  function araSade(s, harita) {
    s = String(s || '');
    var n = '', m = harita ? [] : null;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), x;
      if (/['’`´]/.test(c)) continue;
      x = c.toLowerCase().replace(/ı/g, 'i');
      if (x.normalize) x = x.normalize('NFD').replace(/[̀-ͯ]/g, '');
      if (/\s/.test(x)) x = ' ';
      n += x;
      if (m) for (var k = 0; k < x.length; k++) m.push(i);
    }
    return m ? { n: n, m: m } : n;
  }
  function araKelimeler(q) {
    var w = araSade(q).replace(/[^\w\s]+/g, ' ').split(/\s+/).filter(function (x) { return x.length > 1 || /\d/.test(x); });
    return w.filter(function (x, i) { return w.indexOf(x) === i; }).slice(0, 6);
  }
  function metin(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
  function araKayitlar() {
    var out = [], bugun = C.todayIso();
    function ekle(g, t, b, h, o) { o = o || {}; o.g = g; o.t = metin(t); o.b = metin(b); o.h = h; out.push(o); }
    ARA_SAYFA.forEach(function (s) { ekle('sayfa', s[0], '', s[1], { k: s[2] }); });
    if (RMZ) ekle('sayfa', 'Ramazan Köşesi', '', '#/ramazan', { k: 'ramazan imsakiye iftar sahur imsak vakti oruç kadir gecesi' });
    if (MARKET) ekle('sayfa', 'Market', '', '#/pazar', { k: 'market ilan satılık bal yumurta pazar alışveriş' });
    duyuruSirali().forEach(function (p) {
      var ilan = p.ilan && typeof p.ilan === 'object' ? Object.keys(p.ilan).map(function (k) { return typeof p.ilan[k] === 'string' ? p.ilan[k] : ''; }).join(' ') : '';
      ekle('duyuru', p.baslik, [p.metin, ilan].join(' '), '#/duyuru/' + pid(p), { k: [p.tur, p.foto_aciklama].join(' '), d: isTarih(p) && p.olay_tarihi ? p.olay_tarihi : C.longDate(p.tarih), iso: C.normIso(p.tarih), tur: p.tur, foto: ilanli(p) ? '' : p.foto });
    });
    data.etkinlikler.forEach(function (e) {
      var iso = C.normIso(e.tarih); if (!iso || iso < bugun) return;   // geçmiş etkinlikler sitede görünmez
      ekle('etkinlik', e.ad, [e.yer, e.saat].join(' · '), '#/etkinlik/' + eid(e), { k: e.tur, d: C.longDate(iso, true), iso: iso, tur: e.tur, foto: e.foto });
    });
    (araSizden || []).forEach(function (x) {
      var cev = C.arr(x.cevaplar).map(function (c) { return [c.metin, c.ad].join(' '); }).join(' ');
      ekle('sizden', x.baslik, x.metin, '#/konu/' + encodeURIComponent(x.id), { k: [x.ad, x.kategori, cev].join(' '), d: [x.ad, C.longDate(String(x.created_at || '').slice(0, 10))].filter(Boolean).join(' · '), iso: String(x.created_at || '').slice(0, 10), tur: x.kategori });
    });
    data.rehber.forEach(function (x) {
      ekle('rehber', x.baslik, x.aciklama, '#/isletme/' + encodeURIComponent(rid(x)), { k: [x.tur, x.adres, x.kisi, C.esnafKelimeler(x).join(' , ')].join(' '), d: x.adres, tur: x.tur, foto: x.foto });
    });
    if (MARKET) data.pazar.forEach(function (x) {
      ekle('pazar', x.baslik, x.aciklama, '#/ilan/' + encodeURIComponent(iid(x)), { k: [x.tur, x.kisi].join(' '), d: C.longDate(x.tarih), iso: C.normIso(x.tarih), tur: x.tur, foto: x.foto });
    });
    data.galeri.forEach(function (x) {
      ekle('foto', x.aciklama || 'Fotoğraf', '', '#/foto/' + encodeURIComponent(fKey(x)), { k: [x.gonderen, x.kaynak, FOTO_KAT[fKat(x)] ? FOTO_KAT[fKat(x)][0] : ''].join(' '), d: x.gonderen ? 'Gönderen: ' + x.gonderen : '', foto: x.foto });
    });
    data.videolar.forEach(function (x) {
      ekle('video', x.baslik || 'Video', x.aciklama, '#/fotograflar/video', { k: x.gonderen, d: [x.tarih ? C.longDate(x.tarih) : '', x.gonderen ? 'Gönderen: ' + x.gonderen : ''].filter(Boolean).join(' · '), iso: C.normIso(x.tarih), foto: x.foto });
    });
    // resmî bayramlar, dinî ve özel günler (takvimdeki)
    upcoming(365).forEach(function (e) {
      if (!e.koy) ekle('etkinlik', e.ad, '', '#/etkinlikler', { k: 'özel gün resmî dinî bayram', d: C.longDate(e.iso, true), iso: e.iso });
    });
    araDernek().forEach(function (x) { out.push(x); });
    araTarih().forEach(function (x) { out.push(x); });
    araGeziEk().forEach(function (x) { out.push(x); });
    GEZI.forEach(function (g, i) { ekle('gezi', g[0], g[1], '#/gezilecek-yerler', { k: g[5], hedef: 'yer-' + (i + 1), foto: B + 'images/' + g[2] }); });
    return out;
  }
  // Hakkımızda: kurullardaki herkes adıyla ve unvanıyla (telefon yok), derneğin tanıtımı, yaptıkları, adresi
  function araDernek() {
    var d = data.dernek || {}, out = [], kisiler = [], bul = {};
    function kisi(ad, unvan) {
      ad = metin(ad); if (!ad) return;
      var k = araSade(ad).replace(/\b\w\.\s*/g, '');   // "M. Sedat GÜVEN" ile "Sedat GÜVEN" aynı kişi
      if (!bul[k]) { bul[k] = { ad: ad, u: [] }; kisiler.push(bul[k]); }
      if (bul[k].u.indexOf(unvan) < 0) bul[k].u.push(unvan);
    }
    if (d.baskan) kisi(d.baskan, 'Dernek Başkanı');
    if (d.baskan2) kisi(d.baskan2, 'Başkan Yardımcısı');
    [['yonetim_kurulu', 'Yönetim Kurulu'], ['denetim_kurulu', 'Denetim Kurulu']].forEach(function (kr) {
      String(d[kr[0]] || '').split(/\r?\n/).forEach(function (x) {
        x = x.trim(); if (!x) return;
        var m = /^(.*?)\s+[-–—:]\s+(.+)$/.exec(x), u = m ? metin(m[2]) : '';
        var un = !u || /^üye$/i.test(u) ? kr[1] + ' Üyesi' : /^başkan$/i.test(u) ? kr[1] + ' Başkanı' : /^başkan yardımcısı$/i.test(u) ? kr[1] + ' Başkan Yardımcısı' : kr[1] + ' · ' + u;
        if (kr[1] === 'Yönetim Kurulu' && /^başkan( yardımcısı)?$/i.test(u) && bul[araSade(metin(m[1])).replace(/\b\w\.\s*/g, '')]) return;   // dernek başkanı zaten yazılı
        kisi(m ? m[1] : x, un);
      });
    });
    kisiler.forEach(function (k) { out.push({ g: 'dernek', t: k.ad, b: k.u.join(', '), h: '#/hakkimizda', hedef: 'kurullar' }); });
    if (d.hakkimizda) out.push({ g: 'dernek', t: 'Derneğimiz hakkında', b: metin(d.hakkimizda) + ' Kuruluş: Aralık 2025. Açılış töreni: 6 Eylül 2026.', h: '#/hakkimizda', k: 'Köprüköy Çeşnigir Kültür Sosyal Yardımlaşma ve Dayanışma Derneği kuruluş açılış' });
    out.push({ g: 'dernek', t: 'Faaliyetlerimiz', b: 'Köyümüze ve bölgemize ilişkin haber ve duyuruları hemşehrilerimize ulaştırmak. Düğün, nişan, mevlit ve cenaze gibi özel günleri etkinlik takviminde duyurmak. Hemşehrilerimiz arasında sosyal yardımlaşmaya ve dayanışmaya vesile olmak. Çeşnigir Köprüsü\'nü ve Köprüköy\'ün tarihini tanıtmak, kültürel mirasımızı gelecek kuşaklara aktarmak. Köyümüzde yaşayan ve gurbette bulunan hemşehrilerimiz arasındaki bağı güçlendirmek.', k: 'neler yapıyoruz faaliyet amaç', h: '#/hakkimizda', hedef: 'neler-yapiyoruz' });
    out.push({ g: 'dernek', t: 'Dernek binası ve adresi', b: metin(d.adres || 'Köprüköy, Keskin / Kırıkkale'), h: '#/hakkimizda', k: 'adres konum harita dernek merkezi bina' });
    return out;
  }
  // Gezilecek Yerler: kartların dışındaki bölümler (yapılacaklar, nasıl gidilir, sık sorulan sorular)
  var araGeziK = null;
  function araGeziEk() {
    if (araGeziK) return araGeziK;
    var out = [];
    try {
      var doc = document.implementation.createHTMLDocument(''); doc.body.innerHTML = pageGezi();
      var n = doc.querySelector('[data-ara="gz-neler"]'), y = doc.querySelector('[data-ara="gz-yol"]');
      if (n) out.push({ g: 'gezi', t: 'Burada neler yapılır?', b: metin(n.textContent), h: '#/gezilecek-yerler', hedef: 'gz-neler' });
      if (y) out.push({ g: 'gezi', t: 'Nerede, nasıl gidilir?', b: metin(y.textContent.replace(/Haritada aç|Nerede, Nasıl Gidilir\?/g, ' ')), h: '#/gezilecek-yerler', hedef: 'gz-yol', k: 'yol tarifi uzaklık km mesafe' });
      doc.querySelectorAll('#gz-sss h3').forEach(function (h) {
        var p = h.nextElementSibling;
        out.push({ g: 'gezi', t: metin(h.textContent), b: p ? metin(p.textContent) : '', h: '#/gezilecek-yerler', hedef: 'gz-sss', k: 'sık sorulan sorular' });
      });
    } catch (e) { /* yalnız yer kartları aranır */ }
    return (araGeziK = out);
  }
  // Tarihimiz: sayfanın bölümleri (başlık + metin) ve Tarihçe'nin her satırı ayrı sonuç. Sayfa görünmeyen bir belgede okunur: fotoğraf inmez.
  var araTarihK = null;
  function araTarih() {
    if (araTarihK) return araTarihK;
    var out = [];
    try {
      var doc = document.implementation.createHTMLDocument(''); doc.body.innerHTML = pageTarih();
      doc.querySelectorAll('.t-src, .t-sonraki, .t-su, .kredi, figcaption, script, style').forEach(function (x) { x.remove(); });
      doc.querySelectorAll('.t-bolum').forEach(function (s) {
        if (s.id === 't-tarihce') return;
        var h = s.querySelector('h2'), k = s.getAttribute('data-ad');
        var t = metin((k ? k + ': ' : '') + (h ? h.textContent : ''));
        if (h) h.remove(); s.querySelectorAll('.t-donem').forEach(function (x) { x.remove(); });
        out.push({ g: 'tarih', t: t, b: metin(s.textContent), h: '#/tarihimiz', hedef: s.id });
      });
    } catch (e) { /* bölümler aranmaz, Tarihçe aranır */ }
    TARIH.forEach(function (r) { out.push({ g: 'tarih', t: 'Tarihçe: ' + r[0], b: metin(r[1]), h: '#/tarihimiz', hedef: 't-tarihce' }); });
    return (araTarihK = out);
  }
  // Puan: başlıkta geçen kelime içerikte geçenden, kelime başında geçen ortasında geçenden önde. Bütün kelimeler geçmeli.
  // Türkçe ekler için: 5 harften uzun kelime bulunamazsa son 1-2 harfi atılmış hâli kelime başında aranır ("köprüden" → "köprü…").
  // Yalnız gerçek Türkçe ekler atılır ("köprüden" → köprü, "esnafları" → esnaf); "elektrik" yazınca "elektronik" çıkmaz
  var ARA_EK = ['lerinden', 'larindan', 'lerinde', 'larinda', 'lerin', 'larin', 'lerde', 'larda', 'leri', 'lari', 'nden', 'ndan', 'ler', 'lar', 'den', 'dan', 'ten', 'tan',
    'nin', 'nun', 'yla', 'yle', 'ndaki', 'ndeki', 'daki', 'deki', 'de', 'da', 'te', 'ta', 'in', 'un', 'yi', 'yu', 'ye', 'ya', 'si', 'su', 'i', 'u', 'e', 'a'].sort(function (a, b) { return b.length - a.length; });
  function araBul(n, w) {
    var i = n.indexOf(w);
    if (i >= 0) return { i: i, w: w, bas: i === 0 || n.charAt(i - 1) === ' ' || /\W/.test(n.charAt(i - 1)) };
    for (var k = 0; k < ARA_EK.length; k++) {
      var e = ARA_EK[k];
      if (w.length - e.length < 4 || w.slice(-e.length) !== e) continue;
      var kok = w.slice(0, w.length - e.length), j = (' ' + n).indexOf(' ' + kok);
      if (j >= 0) return { i: j, w: kok, bas: true, ek: true };
    }
    return null;
  }
  function araPuan(r, kelimeler) {
    if (!r.nt) { r.nt = araSade(r.t); r.nb = araSade(r.b); r.nk = araSade(r.k); }
    var p = 0;
    for (var i = 0; i < kelimeler.length; i++) {
      var w = kelimeler[i], a = araBul(r.nt, w), b = a ? null : araBul(r.nb, w), c = a || b ? null : araBul(r.nk, w);
      if (!a && !b && !c) return 0;
      p += a ? (a.bas ? 10 : 6) : b ? (b.bas ? 3 : 1.5) : (c.bas ? 4 : 1);   // c: tür, ad, yer gibi ek bilgiler ("vefat" yazan vefat ilanlarını görsün)
      if ((a || b || c).ek) p -= 0.5;
    }
    if (kelimeler.length > 1 && r.nt.indexOf(kelimeler.join(' ')) >= 0) p += 8;
    return p;
  }
  // Eşleşen kelimeleri <mark> ile işaretler (asıl yazımıyla: "Köprü" aranınca "KÖPRÜ" de işaretlenir)
  function araIsaret(s, kelimeler) {
    s = String(s || '');
    var sm = araSade(s, true), aral = [];
    kelimeler.forEach(function (w) {
      var a = araBul(sm.n, w); if (!a) return;
      var x = a.w, i = sm.n.indexOf(x);
      if (a.ek) i = (' ' + sm.n).indexOf(' ' + x);
      while (i >= 0) { aral.push([sm.m[i], sm.m[i + x.length - 1] + 1]); i = sm.n.indexOf(x, i + x.length); }
    });
    if (!aral.length) return esc(s);
    aral.sort(function (a, b) { return a[0] - b[0]; });
    var h = '', at = 0;
    aral.forEach(function (r) {
      if (r[1] <= at) return;
      var bas = Math.max(r[0], at);
      h += esc(s.slice(at, bas)) + '<mark>' + esc(s.slice(bas, r[1])) + '</mark>'; at = r[1];
    });
    return h + esc(s.slice(at));
  }
  // İçerikten eşleşmenin çevresindeki kısa parça
  function araParca(s, kelimeler, n) {
    s = String(s || ''); if (!s) return '';
    var sn = araSade(s), at = -1;
    kelimeler.some(function (w) { var a = araBul(sn, w); if (a) { at = a.i; return true; } return false; });
    if (at < 0 || s.length <= n) return araIsaret(excerpt(s, n), kelimeler);
    var bas = Math.max(0, at - Math.round(n / 3)), son = Math.min(s.length, bas + n);
    if (bas > 0) { var b = s.indexOf(' ', bas); if (b > 0 && b < at) bas = b + 1; }
    if (son < s.length) { var e = s.lastIndexOf(' ', son); if (e > at) son = e; }
    return (bas > 0 ? '… ' : '') + araIsaret(s.slice(bas, son), kelimeler) + (son < s.length ? ' …' : '');
  }
  function araSatir(r, kelimeler) {
    var src = r.foto ? img(r.foto) : '';
    var resim = src ? '<span class="ara-img"><img ' + kMini(src, KARE) + ' alt="" loading="lazy"></span>' : '';
    var parca = r.g === 'sayfa' ? '' : araParca(r.b, kelimeler, 150);
    var alt = [r.tur && r.g !== 'foto' ? '<span class="' + C.badgeClass(r.tur) + '">' + esc(r.tur) + '</span>' : '', r.d ? '<span>' + esc(r.d) + '</span>' : ''].join('');
    return '<a class="ara-s' + (resim ? ' resimli' : '') + '" href="' + esc(r.h) + '"' + (r.hedef ? ' data-ara-hedef="' + esc(r.hedef) + '"' : '') + '>' + resim +
      '<span class="ara-y"><b>' + araIsaret(r.t, kelimeler) + '</b>' + (parca ? '<span class="ara-p">' + parca + '</span>' : '') +
      (alt ? '<span class="ara-alt">' + alt + '</span>' : '') + '</span></a>';
  }
  var ARA_ILK = 5;
  function araSonucHtml(q) {
    var kelimeler = araKelimeler(q);
    if (metin(q) !== araSonQ) { araAcik = {}; araSonQ = metin(q); }   // yeni aramada "daha göster" ile açılan gruplar kapanır
    var ornek = '<div class="ara-ornek"><p>Örneğin:</p>' + ARA_ORNEK.map(function (o) { return '<a class="ara-chip" href="#/ara/' + encodeURIComponent(o) + '">' + esc(o) + '</a>'; }).join('') + '</div>';
    if (!kelimeler.length) return (metin(q) ? '<p class="ara-bilgi">En az iki harf yazın.</p>' : '<p class="ara-bilgi">Duyuru, haber, esnaf, ilan, fotoğraf, köyün tarihi… Aradığınız kelimeyi yukarıya yazın.</p>') + ornek;
    var gruplar = {}, toplam = 0;
    araKayitlar().forEach(function (r) {
      var p = araPuan(r, kelimeler); if (!p) return;
      r.p = p; (gruplar[r.g] = gruplar[r.g] || []).push(r); toplam++;
    });
    if (!toplam) return '<div class="box empty ara-yok"><b>"' + esc(metin(q)) + '" için bir sonuç bulunamadı</b>Kelimeyi kısaltarak ya da başka bir kelimeyle deneyin.</div>' + ornek;
    var sira = ARA_GRUP.filter(function (g) { return gruplar[g[0]]; }).map(function (g, i) {
      var l = gruplar[g[0]].sort(function (a, b) { return b.p - a.p || String(b.iso || '').localeCompare(String(a.iso || '')); });
      return { g: g, l: l, en: l[0].p, i: i };
    });
    // sayfa kısayolları her zaman en üstte; diğer gruplar en iyi sonucuna göre sıralanır
    sira.sort(function (a, b) { return (b.g[0] === 'sayfa') - (a.g[0] === 'sayfa') || b.en - a.en || a.i - b.i; });
    var h = '<p class="ara-bilgi" role="status"><b>' + toplam + '</b> sonuç bulundu.</p>';
    sira.forEach(function (s) {
      var key = s.g[0], acik = araAcik[key], l = acik ? s.l : s.l.slice(0, ARA_ILK);
      if (key === 'sayfa') { h += '<div class="ara-sayfalar">' + s.l.map(function (r) { return '<a class="ara-chip sayfa" href="' + esc(r.h) + '">' + esc(r.t) + ' ›</a>'; }).join('') + '</div>'; return; }
      h += '<section class="ara-grup" data-ara-grup="' + key + '"><h2>' + esc(s.g[1]) + ' <span class="ara-say">' + s.l.length + '</span></h2>' +
        '<div class="box ara-liste">' + l.map(function (r) { return araSatir(r, kelimeler); }).join('') + '</div>' +
        (s.l.length > l.length ? '<button type="button" class="btn btn-light ara-daha" data-ara-daha="' + key + '">' + s.g[1] + ': ' + (s.l.length - l.length) + ' sonuç daha göster</button>' : '') + '</section>';
    });
    return h;
  }
  function araHashQ() { var m = /^#\/ara\/?(.*)$/.exec(location.hash); try { return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return m ? m[1] : ''; } }
  function pageAra() {
    var q = araHashQ();
    if (!araSizden && !araSizdenYuk) {   // Sizden Gelenler yazıları yalnız arama açılınca bir kez iner
      araSizdenYuk = true;
      load('sizden', []).then(function (l) { araSizden = C.arr(l); araSizdenYuk = false; araCiz(); });
    }
    return band('Sitede Ara', 'Duyurular, haberler, esnaf, ilanlar, fotoğraflar, dernek kurulları ve köyümüzün tarihi.') +
      '<section class="section ara-sec"><div class="container ara-in">' +
      '<form class="ara-form" role="search" data-ara-form><label class="sr" for="araQ">Aranacak kelime</label>' +
      '<div class="ara-kutu"><svg class="ara-ikon" aria-hidden="true"><use href="#i-ara"/></svg>' +
      '<input id="araQ" type="search" name="q" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="60" placeholder="Ne arıyorsunuz?" value="' + esc(q) + '">' +
      '<button type="button" class="ara-sil" data-ara-sil aria-label="Yazıyı sil"' + (q ? '' : ' hidden') + '><svg aria-hidden="true"><use href="#i-x"/></svg></button></div>' +
      '<button type="submit" class="btn">Ara</button></form>' +
      '<div id="araSonuc">' + araSonucHtml(q) + '</div></div></section>';
  }
  function araCiz() {
    var k = $('araSonuc'), i = $('araQ'); if (!k || !i) return;
    k.innerHTML = araSonucHtml(i.value); realLinks(k);
  }
  // yazdıkça sonuçlar yenilenir; adres de değişir (geri tuşuyla sonuçlara dönülür, bağlantı paylaşılabilir)
  function araUygula() {
    var i = $('araQ'); if (!i) return;
    clearTimeout(araTimer);
    var h = '#/ara' + (metin(i.value) ? '/' + encodeURIComponent(metin(i.value)) : '');
    if (location.hash !== h) { history.replaceState(null, '', location.pathname + location.search + h); curHash = location.hash; }
    araCiz();
  }
  function araYazildi() {
    var i = $('araQ'); if (!i) return;
    var sil = main.querySelector('[data-ara-sil]'); if (sil) sil.hidden = !i.value;
    clearTimeout(araTimer); araTimer = setTimeout(araUygula, 180);
  }
  // Başlıktaki Ara düğmesi: sayfa aynı dokunuşta açılır ve kutuya odaklanır (iPhone'da klavye ancak böyle açılır)
  function araAc() {
    if (!/^#\/ara/.test(location.hash)) { history.pushState(null, '', location.pathname + location.search + '#/ara'); tapped = true; route(); }
    var i = $('araQ'); if (i) { i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) { /* yok say */ } }
  }
  function araBagla() {
    main.addEventListener('input', function (e) { if (e.target.id === 'araQ') araYazildi(); });
    main.addEventListener('submit', function (e) {
      if (!e.target.closest('[data-ara-form]')) return;
      e.preventDefault(); araUygula();
      var i = $('araQ'); if (i) i.blur();   // klavye kapanır, sonuçlar görünür
    });
  }

  /* ---------- yönlendirme ---------- */
  /* Arama motorları için her sayfanın gerçek bir adresi vardır (hakkimizda/, duyurular/, p/d-…html; araclar/site-sayfalari.js üretir).
     Sayfadaki #/… bağlantıları bu adresleri gösterir (data-h asıl hedefi tutar); dokununca sayfa yenilenmeden geçilir. */
  var REAL = { 'gezilecek-yerler': 1, tarihimiz: 1, hakkimizda: 1, duyurular: 1, etkinlikler: 1, fotograflar: 1 };
  function realHref(hash) {
    var r = hash.replace(/^#\/?/, ''), p = r.split('/');
    if (!r) return B || './';
    if (p.length === 1 && REAL[r]) return B + r + '/';
    if (p.length === 2 && (p[0] === 'duyuru' || p[0] === 'etkinlik') && /^[a-z0-9-]+$/.test(p[1])) return B + 'p/' + p[0].charAt(0) + '-' + p[1] + '.html';
    return '';
  }
  /* Telefonun "Paylaş" menüsü (Android Chrome) sayfanın canonical adresini paylaşır. Site tek sayfa olduğu için bu adres hep ana sayfada
     kalıyordu: Oyun Odası, Esnaf Rehberi gibi #/… sayfaları paylaşılınca ana sayfa gidiyordu. Her sayfa açılınca o sayfanın sade adresi yazılır:
     Oyun Odası cesnigirder.org/oyun/, masa cesnigirder.org/oyun/?masa=57 (oyun/ kendi önizlemesini gösterip masaya götürür). */
  function siteKok() { var m = document.querySelector('link[rel="manifest"]'); return new URL(m ? m.getAttribute('href').replace(/manifest\.webmanifest.*$/, '') : './', location.href).href; }
  function paylasimAdresi(page, p, h) {
    if (E) return;
    var kok = siteKok(), r = realHref('#/' + h), u;
    if (page === 'okey') u = kok + 'oyun/' + (+p[1] > 0 ? '?masa=' + (+p[1]) : '');
    else if (!h || !page) u = kok;
    else if (r) u = new URL(r, location.href).href;
    else u = kok + '#/' + h;
    [['link[rel="canonical"]', 'href'], ['meta[property="og:url"]', 'content']].forEach(function (x) { var el = document.querySelector(x[0]); if (el) el.setAttribute(x[1], u); });
  }
  function realLinks(root) {
    if (E) return;   // düzenleme modunda sayfa yonetim/ içinde kalır
    root.querySelectorAll('a[href^="#/"]').forEach(function (a) {
      var h = a.getAttribute('href'), r = realHref(h);
      if (r) { a.setAttribute('data-h', h); a.setAttribute('href', r); }
    });
  }
  var TITLES = {
    '': 'Çeşnigir-Der · Köprüköy Çeşnigir Derneği (Keskin, Kırıkkale)',
    tarihimiz: 'Tarihimiz: Çeşnigir Köprüsü ve Köprüköy\'ün tarihi · Çeşnigir-Der',
    hakkimizda: 'Hakkımızda ve iletişim · Çeşnigir-Der, Köprüköy (Keskin, Kırıkkale)',
    'gezilecek-yerler': 'Çeşnigir Köprüsü ve Kanyonu: Kırıkkale\'de gezilecek yerler · Köprüköy',
    duyurular: 'Köprüköy, Keskin ve Kırıkkale haberleri ve duyurular · Çeşnigir-Der',
    etkinlikler: 'Köprüköy etkinlik takvimi: düğün, mevlit ve özel günler · Çeşnigir-Der',
    fotograflar: 'Köprüköy ve Çeşnigir Köprüsü fotoğrafları ve videoları · Çeşnigir-Der',
    meydan: 'Sizden Gelenler: Köprüköylülerin yazıları, hatıraları ve selamları · Çeşnigir-Der',
    rehber: 'Esnaf Rehberi: Köprüköylülerin dükkân ve işletmeleri · Çeşnigir-Der',
    'bize-ulasin': 'Bize Ulaşın: dernek yönetimine mesaj gönderin · Çeşnigir-Der',
    uye: 'Üye Girişi · Çeşnigir-Der',
    kahve: 'Oyun Odası · Genel sohbet · Çeşnigir-Der',
    okey: 'Oyun Odası: okey, 101, tavla, pişti, batak, king, briç · Çeşnigir-Der',
    arsiv: 'Arşiv · Çeşnigir-Der Yönetim',
    ramazan: 'Ramazan Köşesi: 2027 imsakiye, Keskin ve Kırıkkale iftar vakti · Çeşnigir-Der',
    'telefona-ekle': 'Siteyi telefona ekle · Çeşnigir-Der',
    ara: 'Sitede Ara · Çeşnigir-Der'
  };
  function route() {
    // adreste #/… yoksa üretilmiş sayfanın kendi içeriği (CD_ROUTE) açılır
    var h = location.hash.indexOf('#/') === 0 ? location.hash.replace(/^#\/?/, '') : (window.CD_ROUTE || ''), p = h.split('/'), html;
    var page = p[0] || '';
    // Oyun Odası yalnız sitenin kökünde açılır: alt sayfadan (duyurular/, p/d-….html) gelince adres "…/duyurular/#/oyun" gibi karışık
    // görünüyordu ve oyun dosyaları (kart.js, ses, sunucu) yanlış klasörde aranıyordu. Kökteki aynı adrese geçilir.
    if (B && !E && /^(oyun|okey|kahve|sohbet)$/.test(page)) { location.replace(B + location.hash); return; }
    // Market kapalıyken eski bir bağlantıyla gelen ana sayfaya döner (adres çubuğu da sadeleşir)
    if (!MARKET && (page === 'pazar' || page === 'ilan')) { history.replaceState(null, '', location.pathname + location.search + '#/'); page = ''; }
    // Yönetim paneli: sekmelerin kendi sayfaları (yonetim/sekmeler.js); ziyaretçi sayfaları panelde de aşağıdaki gibi çizilir
    var pnl = E && E.sayfa ? E.sayfa(page, p) : null;
    if (pnl) { page = pnl.page; html = pnl.html; }
    else if (page === 'duyuru') html = pageArticle(decodeURIComponent(p.slice(1).join('/')));
    else if (page === 'duyurular') html = E && p[1] === 'zamanli' ? pageZamanli() : pageNews();
    else if (page === 'etkinlikler') html = pageEvents();
    else if (page === 'etkinlik') html = pageEvent(decodeURIComponent(p.slice(1).join('/')));
    else if (page === 'fotograflar') html = pagePhotos(p[1]);
    else if (page === 'pazar') html = pageMarket();
    else if (page === 'ilan') html = pageListing(decodeURIComponent(p.slice(1).join('/')));
    else if (page === 'rehber') html = pageRehber();
    else if (page === 'isletme') html = pageIsletme(decodeURIComponent(p.slice(1).join('/')));
    else if (page === 'hakkimizda' || page === 'iletisim') { page = 'hakkimizda'; html = pageAbout(); }   // İletişim, Hakkımızda'ya taşındı
    else if (page === 'bize-ulasin') html = pageAbout();   // mesaj formu Hakkımızda'nın içinde; sayfa forma kayar
    else if (page === 'tarihimiz' || page === 'tarihce' || page === 'koyumuz') { page = 'tarihimiz'; if (p[1] === 'en') dilKaydet('en'); html = dilSayfa('tarih', pageTarih); }
    else if (page === 'gezilecek-yerler' || page === 'gezi') { page = 'gezilecek-yerler'; if (p[1] === 'en') dilKaydet('en'); html = dilSayfa('gezi', pageGezi); }
    else if (page === 'meydan') html = pageForum(p[1] === 'buyuklerimiz' ? 'buyuk' : p[1] === 'yaz');
    else if (page === 'foto') html = pagePhoto(decodeURIComponent(p.slice(1).join('/')));
    else if (page === 'konu') html = pageTopic(decodeURIComponent(p.slice(1).join('/')));
    else if (page === 'uye' || page === 'uyeler') { page = 'uye'; html = pageUye(p); }
    else if (page === 'oyun' && p[1] === 'sohbet') { page = 'kahve'; html = pageKahve(); }
    else if (page === 'kahve' || page === 'sohbet') { page = 'kahve'; html = pageKahve(); }
    else if (page === 'okey' || page === 'oyun') { page = 'okey'; html = pageOkey(); }
    // Dernek Arşivi: yalnız yönetim panelinde (içeriği yonetim/arsiv.js çizer; herkese açık sitede bu sayfa yok)
    else if (page === 'arsiv' && E) html = band('Dernek Arşivi', 'Kararlar, fişler ve resmî belgeler. Yalnız yöneticiler görür.') +
      '<section class="section ar-sec"><div class="container"><div id="arsivKutu"><p class="muted">Arşiv yükleniyor…</p></div></div></section>';
    else if (page === 'ramazan' && RMZ) html = band('Ramazan Köşesi', 'Ramazan 2027 imsakiyesi, iftara kalan süre ve günün sözü') +
      '<section class="section"><div class="container" id="rmzKutu"' + (RMZ.on ? ' data-on' : '') + '><p class="muted">Yükleniyor…</p></div></section>';
    else if (page === 'telefona-ekle') html = pageEkle();
    else if (page === 'ara') html = pageAra();
    else { page = ''; loadWeather(); html = pageHome(); }
    var hash = location.hash, back = !tapped && hash !== curHash && pos[hash] > 0;
    tapped = false; curHash = hash;
    if (window.CD_KAHVE) window.CD_KAHVE.kapat();   // sohbetten çıkınca canlı bağlantı kapanır
    if (window.CD_OKEY) window.CD_OKEY.kapat();
    if (page && !E) main.setAttribute('data-ic', page);
    else main.removeAttribute('data-ic');
    main.innerHTML = html;
    // Bade yalnız Tarihimiz açıldığında yüklenir. Eski sayfalarda betik etiketi zaten var.
    if (!E && page === 'tarihimiz' && !document.querySelector('script[src*="bade.js?"]')) {
      import('./bade.js?v=5').catch(function () { /* Animasyon yüklenemese de yazı okunabilir. */ });
    }
    if (RMZ) ramazanAc();
    if (page === 'kahve') kahveAc();
    if (page === 'okey') okeyAc(+p[1] || 0);
    radyoSync();
    realLinks(main);
    paylasimAdresi(page, p, h);
    if (ilkAcilis) ilkAcilis = false; else { main.classList.remove('gir'); void main.offsetWidth; main.classList.add('gir'); }   // ilk açılışta beklemeden görünsün
    var navKey = page === 'okey' || page === 'kahve' ? 'oyun' : page === 'duyuru' ? 'duyurular' : page === 'etkinlik' ? 'etkinlikler' : page === 'ilan' ? 'pazar' : page === 'isletme' ? 'rehber' : page === 'konu' ? 'meydan' : page === 'foto' ? 'fotograflar' : page === 'bize-ulasin' ? 'hakkimizda' : page;
    if (page === 'etkinlik' || page === 'ilan' || page === 'isletme' || page === 'duyuru') { var sp = main.querySelector('[data-share-photo]'); if (sp) C.warmSonra(sp.getAttribute('data-share-photo')); }
    document.querySelectorAll('[data-tab]').forEach(function (a) {
      if (a.getAttribute('data-tab') === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.getAttribute('data-nav') === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    // "Diğer" altındaki bir sayfa açıksa düğme de seçili görünür; sayfa değişince açık liste kapanır
    var dg = $('navDigerBtn');
    if (dg) { dg.classList.toggle('aktif', !!document.querySelector('.nav-diger-liste [aria-current]')); digerAc(false); }
    closeMenu();
    // geri tuşuyla dönülen sayfa kaldığı yerden açılır; bağlantıya dokunulunca en baştan
    var y = back ? pos[hash] : (E && E.keep ? window.pageYOffset : 0);
    window.scrollTo(0, y);
    if (back) requestAnimationFrame(function () { window.scrollTo(0, y); });
    if (araHedef) { var ah = back ? null : $(araHedef); araHedef = ''; if (ah) ah.scrollIntoView(); }   // aramadan gelindi: Tarihimiz'in ya da Gezilecek Yerler'in ilgili bölümü
    anaSayfa = page === '' && !E; /* yönetim panelinde sinematik açılış yok: menü yerinde durur */ document.documentElement.classList.toggle('ana-sayfa', anaSayfa); sineOlc();
    headerPhoto();
    var t = main.querySelector('h1'), ing = !!main.querySelector('.dil-sec [data-dil="en"][aria-pressed="true"]');
    document.documentElement.lang = ing ? 'en' : 'tr';
    document.title = ing && t ? t.textContent + ' · Çeşnigir-Der, Köprüköy' : TITLES[page] || (t ? (t.getAttribute('data-sekme') || t.textContent) + ' · Çeşnigir-Der, Köprüköy' : TITLES['']);
    if (page === 'gezilecek-yerler') geziHarita();
    if (page === 'hakkimizda' || page === 'bize-ulasin') buHazirla();
    if (page === 'bize-ulasin' && !back) { var bu = $('bize-ulasin'); if (bu) bu.scrollIntoView(); }
    ekleGoster(); ekleSayfaGuncelle(); bilCiz();
    if (E) E.after(page);
    yLoad(page); yBadges();
  }

  // Başlığın arkasındaki köprü fotoğrafı: ana sayfada büyük fotoğraf başlığın altına girdikçe, kaydırmayla aynı hızda belirir
  // (site.css, --hf). Ani bir geçiş yok: fotoğrafın ne kadarı başlığın altına girdiyse o kadar görünür.
  var hfTick = false, hfLast = -1, anaSayfa = false, sineSon = null, sineY = 0;
  function headerPhoto() {
    if (hfTick) return; hfTick = true;
    requestAnimationFrame(function () {
      hfTick = false;
      // Sinematik açılış (site.css): sayfa en üstteyken menü fotoğrafın altında. Bilgisayarda başlık fotoğrafla birlikte kendiliğinden kayar;
      // tepeye 70 px kala bilinen görünümüne döner. Telefon ve tablette biraz kaydırınca döner.
      var ustte = window.innerWidth < 1181 ? window.pageYOffset < 30 : document.querySelector('.header').getBoundingClientRect().top > Math.min(70, sineY / 2);
      var su = anaSayfa && ustte && !$('nav').classList.contains('open');   // telefonda Menü açılınca başlık normal yerine döner
      if (su !== sineSon) { sineSon = su; document.documentElement.classList.toggle('sine-ust', su); if (!su) document.documentElement.classList.remove('sine-ilk'); }
      var hero = document.querySelector('.hero'), k = 1;
      if (hero) {
        var r = hero.getBoundingClientRect(), b = document.querySelector('.header').getBoundingClientRect().bottom;
        k = r.height ? Math.min(1, Math.max(0, (b - r.top) / r.height)) : 0;
        k = k * k * (3 - 2 * k);   // başta ve sonda yumuşak
      }
      k = Math.round(k * 100) / 100;
      if (k !== hfLast) { hfLast = k; var hh = document.querySelector('.header'); hh.style.setProperty('--hf', k); hh.classList.toggle('hf-tam', k >= 1); }   // hf-tam: fotoğraf tam görünür, buzlu cam kapanır (site.css)   // yalnız başlıkta: kaydırırken bütün sayfa yeniden hesaplanmaz (zayıf telefonlarda akıcı)
    });
  }

  // Sinematik açılışta menünün ineceği yer: kapak fotoğrafının alt kenarı. Bilgisayarda menü şeridi, telefon ve tablette
  // Ara/Menü düğmelerinin satırı iner (site.css). Değerler CSS'te yaklaşık olarak da var; burada tam ölçülür.
  function sineOlc() {
    var hd = document.querySelector('.header'), nv = $('nav'), hero = document.querySelector('.hero'), hin = hd && hd.querySelector('.header-in');
    if (!hd || !nv || !hin) return;
    if (!hd.querySelector('.hd-zemin')) hd.insertAdjacentHTML('afterbegin', '<span class="hd-zemin" aria-hidden="true"></span>');   // zemin katmanı (site.css): kaydırırken boyamasız geçiş
    document.documentElement.style.setProperty('--bh', hd.offsetHeight + 'px');
    if (!hero) return;
    var y = window.innerWidth < 1181 ? hero.offsetHeight - hin.offsetTop - hin.offsetHeight + 8 : hero.offsetHeight - nv.offsetTop - nv.offsetHeight - 22;
    sineY = Math.max(0, Math.round(y)); document.documentElement.style.setProperty('--sine-y', sineY + 'px');
  }

  /* Telefonda ekranın altında sabit beş sekme (Serhat, 11 Aralık 2026): Ana Sayfa, Duyurular, Oyun, Galeri, Hakkımızda.
     Görünürlük site.css'te: yalnız 640 pikselden dar ekranda; oyun masasında (ok-modu), sohbet penceresinde (khm-acik)
     ve yazı yazarken (klavye açıkken) gizlenir. Radyonun sağ alttaki küçük düğmesi ve "Yukarı" çubuğun üstüne çıkar. */
  function altCubuk() {
    if ($('altCubuk')) return;
    var sv = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
    var T = [
      ['', 'Ana Sayfa', sv('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>')],
      ['duyurular', 'Duyurular', sv('<path d="M3 10v4h3l6 4V6L6 10H3Z"/><path d="M16 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>')],
      ['oyun', 'Oyun', sv('<rect x="3" y="7" width="12" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/><path d="M9 11.5c0 1.2-1.5 2-1.5 3.5h3c0-1.5-1.5-2.3-1.5-3.5Z"/>')],
      ['fotograflar', 'Galeri', sv('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 8"/>')],
      ['hakkimizda', 'Hakkımızda', sv('<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/>')]
    ];
    document.body.insertAdjacentHTML('beforeend', '<nav id="altCubuk" class="alt-cubuk" aria-label="Alt menü">' + T.map(function (t) {
      return '<a class="alt-sek" href="#/' + t[0] + '" data-tab="' + t[0] + '"><span class="alt-ic">' + t[2] + '</span><span>' + t[1] + '</span></a>';
    }).join('') + '</nav>');
    document.documentElement.classList.add('alt-var');
    realLinks($('altCubuk'));
    // telefonda klavye açılınca çubuk yazı kutusunun üstüne binmesin
    // Yazı kutusundan çıkınca çubuk az sonra gelir: hemen gelseydi, dokunulan "Gönder" düğmesinin üstüne binip dokunuşu yutuyordu
    var klT = 0, kl = function (e) {
      var t = e.target, yazi = e.type === 'focusin' && !!t.matches && t.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),textarea,select,[contenteditable]');
      clearTimeout(klT);
      if (yazi) document.documentElement.classList.add('klavye');
      else klT = setTimeout(function () { document.documentElement.classList.remove('klavye'); }, 350);
    };
    document.addEventListener('focusin', kl); document.addEventListener('focusout', kl);
  }

  function setMenu(open) {
    var b = $('menuBtn');
    $('nav').classList.toggle('open', open); document.documentElement.classList.toggle('menu-acik', open); b.setAttribute('aria-expanded', String(open)); headerPhoto();
    b.querySelector('use').setAttribute('href', open ? '#i-x' : '#i-menu'); b.querySelector('span').textContent = open ? 'Kapat' : 'Menü';
  }
  function closeMenu() { if ($('nav').classList.contains('open')) setMenu(false); }
  /* Bilgisayarda menü: az kullanılan başlıklar "Diğer" düğmesinin altında açılır. Telefonda (açılır menüde) liste düz görünür, düğme gizlidir (site.css). */
  function digerAc(ac) {
    var b = $('navDigerBtn'); if (!b) return;
    b.setAttribute('aria-expanded', String(ac)); b.parentNode.classList.toggle('acik', ac);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#navDigerBtn');
    if (b) { digerAc(b.getAttribute('aria-expanded') !== 'true'); return; }
    if (!e.target.closest || !e.target.closest('.nav-diger')) digerAc(false);
  });
  document.addEventListener('keydown', function (e) {
    var b = $('navDigerBtn');
    if (e.key === 'Escape' && b && b.getAttribute('aria-expanded') === 'true') { digerAc(false); b.focus(); }
  });
  document.addEventListener('focusin', function (e) { if (e.target.closest && !e.target.closest('.nav-diger')) digerAc(false); });

  function renderChrome() {
    var d = data.dernek, tel = C.telHref(d.telefon);
    // Menüdeki Market bağlantısı yalnız MARKET açıkken (eski üretilmiş sayfalarda kalmış olsa da kaldırılır)
    var nv = $('nav'), mk = nv && nv.querySelector('[data-nav="pazar"]'), fk = nv && nv.querySelector('[data-nav="fotograflar"]');
    if (!MARKET && mk) mk.remove();
    else if (MARKET && !mk && fk) fk.insertAdjacentHTML('afterend', '<a href="#/pazar" data-nav="pazar">Market</a>');
    var f = '';
    if (d.adres) f += '<div>' + esc(d.adres) + '</div>';
    f += people(d);
    if (/@/.test(d.eposta || '')) f += '<div><a href="mailto:' + esc(d.eposta) + '">' + esc(d.eposta) + '</a></div>';
    // Bağlantılar: hepsi aynı biçimde, simgeli birer satır
    var ig = instagram(d), fb = facebook(d), dis = ' target="_blank" rel="noopener"';
    f += '<ul class="f-links">' +
      '<li><a href="' + MAP + '"' + dis + '>' + FI.harita + 'Haritada yerimiz</a></li>' +
      (ig ? '<li><a href="' + ig.url + '"' + dis + '>' + FI.instagram + 'Instagram hesabımız</a></li>' : '') +
      (fb ? '<li><a href="' + esc(fb) + '"' + dis + '>' + FI.facebook + 'Facebook grubumuz</a></li>' : '') +
      '<li><a href="#/bize-ulasin">' + FI.mesaj + 'Bize yazın</a></li>' +
      (E ? '' : '<li><a href="#/telefona-ekle">' + FI.telefon + 'Telefona ekle, bildirim al</a></li>') + '</ul>';
    $('footContact').innerHTML = f;
    $('yil').textContent = new Date().getFullYear();
    uyeLink();
    ziyaretSayaci();
    simdiSayaci();
    konumSayaci();
  }

  /* Yönetim panelindeki "Hangi şehirlerden" sayısı için: bu tarayıcı bugün siteye girdi mi?
     Günde en çok bir kez, sayfa yüklendikten sonra, boş bir istek gider (Edge Function "ziyaret", supabase/functions/ziyaret).
     Orada isteğin IP adresinden yaklaşık il bulunur ve yalnız o günün il sayısı 1 artar. IP, isim, çerez saklanmaz.
     Yönetim panelini açmış cihazlar (yönetici girişi kayıtlı) ve deneme adresleri sayılmaz. */
  function konumSayaci() {
    if (E || !window.fetch || !/(^|\.)cesnigirder\.org$/.test(location.hostname)) return;
    var bugun;
    try { bugun = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' }); } catch (e) { return; }
    try {
      if (localStorage.getItem('cesnigir_yonetim_anahtar') || localStorage.getItem('cd_sayma')) return;
      if (localStorage.getItem('cd_konum') === bugun) return;
    } catch (e) { return; }
    function git() {
      try { localStorage.setItem('cd_konum', bugun); } catch (e) { return; }
      // "yalın" istek (text/plain, özel başlık yok): tarayıcı ayrıca izin sorusu (OPTIONS) göndermez
      fetch(C.MEYDAN.url.replace('/rest/v1', '/functions/v1/ziyaret'), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: '{}', keepalive: true, cache: 'no-store' })
        .catch(function () { try { localStorage.removeItem('cd_konum'); } catch (e) {} });
    }
    if (document.readyState === 'complete') setTimeout(git, 3000);
    else window.addEventListener('load', function () { setTimeout(git, 3000); });
  }

  /* Sayfanın altında "Toplam ziyaretçi: 1.234". Sayı GoatCounter'dan gelir, her açılışta güncellenir.
     Sayfa yüklendikten sonra istenir (siteyi yavaşlatmaz); alınamazsa hiç görünmez.
     GoatCounter ayarlarında "Allow adding visitor counts on your website" açık olmalı. */
  var zsIstendi = false;
  function ziyaretSayaci() {
    if (zsIstendi || E || !window.fetch) return;
    zsIstendi = true;
    var yer = document.querySelector('.footer-bottom');
    if (!yer) return;
    function goster(n) {
      var el = $('ziyaret');
      if (!el) { yer.insertAdjacentHTML('beforeend', '<span id="ziyaret" class="ziyaret"></span>'); el = $('ziyaret'); }   // "Şu an sitede…" satırının altında durur
      el.textContent = 'Toplam ziyaretçi: ' + n.toLocaleString('tr-TR');
    }
    var eski = 0;
    try { eski = +localStorage.getItem('cd_ziyaret') || 0; } catch (e) {}
    if (eski) goster(eski);   // son bilinen sayı hemen görünsün, yenisi gelince değişir
    function iste() {
      fetch('https://cesnifirder.goatcounter.com/counter/TOTAL.json', { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .then(function (j) {
          var n = parseInt(String(j.count || '').replace(/\D/g, ''), 10);
          if (!n) return;
          if (n < eski) n = eski;
          goster(n);
          try { localStorage.setItem('cd_ziyaret', String(n)); } catch (e) {}
        })
        .catch(function () {});
    }
    if (document.readyState === 'complete') setTimeout(iste, 1500);
    else window.addEventListener('load', function () { setTimeout(iste, 1500); });
  }

  /* Sayfanın altında "Şu an sitede 3 kişi": o anda sitesi açık olan kişi sayısı.
     Supabase Realtime'ın "presence" özelliğiyle sayılır: tablo, SQL ya da kayıt yoktur; hiçbir şey saklanmaz, kimse tanınmaz.
     Her açık sayfa, o açılışa özel rastgele bir işaretle "buradayım" der; sayfa kapanınca işaret kendiliğinden düşer.
     Hız için: bağlantı sayfa yüklendikten sonra kurulur, ayrı bir kütüphane indirilmez (aşağıdaki birkaç satır yeter),
     sekme arka plana geçince ya da ekran kapanınca bağlantı kesilir (pil ve internet harcamaz), öne gelince yeniden kurulur.
     Sitede yalnız bakan kişi varsa (sayı 1) satır hiç görünmez; 2 ve üstünde görünür. Panel (yonetim/) sayılmaz. */
  var ssIstendi = false;
  function simdiSayaci() {
    if (ssIstendi || E || !window.WebSocket || !window.JSON) return;
    ssIstendi = true;
    var yer = document.querySelector('.footer-bottom');
    if (!yer) return;
    // Bilgisayarda denerken gerçek sayıya karışmasın diye ayrı oda
    var KONU = 'realtime:' + (/(^|\.)cesnigirder\.org$/.test(location.hostname) ? 'sitede' : 'sitede-deneme');
    var ADRES = C.MEYDAN.url.replace(/^http/, 'ws').replace('/rest/v1', '/realtime/v1/websocket') + '?apikey=' + C.MEYDAN.key + '&vsn=1.0.0';
    var ben = Math.random().toString(36).slice(2, 12);   // yalnız bu açılış için; hiçbir yere yazılmaz
    var ws = null, sira = 0, katil = '', nabiz = 0, tekrar = 0, deneme = 0, kisiler = {};

    function goster() {
      var n = Object.keys(kisiler).length, el = $('simdi');
      if (n < 2) { if (el) el.hidden = true; return; }
      if (!el) {
        var z = $('ziyaret'), h = '<span id="simdi" class="simdi"></span>';
        if (z) z.insertAdjacentHTML('beforebegin', h); else yer.insertAdjacentHTML('beforeend', h);
        el = $('simdi');
      }
      el.hidden = false;
      el.textContent = 'Şu an sitede ' + n.toLocaleString('tr-TR') + ' kişi';
    }
    function gonder(w, konu, olay, yuk) {
      var ref = String(++sira);
      try { w.send(JSON.stringify({ topic: konu, event: olay, payload: yuk, ref: ref, join_ref: konu === KONU ? katil || ref : null })); } catch (e) {}
      return ref;
    }
    function ekle(liste) {
      Object.keys(liste || {}).forEach(function (k) {
        var r = kisiler[k] || (kisiler[k] = {});
        ((liste[k] || {}).metas || []).forEach(function (m) { r[m.phx_ref] = 1; });
      });
    }
    function cikar(liste) {
      Object.keys(liste || {}).forEach(function (k) {
        var r = kisiler[k];
        if (!r) return;
        ((liste[k] || {}).metas || []).forEach(function (m) { delete r[m.phx_ref]; });
        if (!Object.keys(r).length) delete kisiler[k];
      });
    }
    function kapat() {
      clearTimeout(tekrar); clearInterval(nabiz);
      var w = ws; ws = null;
      if (w) { w.onclose = w.onmessage = w.onerror = null; try { w.close(); } catch (e) {} }
    }
    function bagla() {
      if (ws || document.hidden) return;
      var w;
      try { w = new WebSocket(ADRES); } catch (e) { return; }
      ws = w; kisiler = {}; katil = '';
      w.onopen = function () {
        katil = gonder(w, KONU, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: ben, enabled: true }, postgres_changes: [], private: false } });
        nabiz = setInterval(function () { gonder(w, 'phoenix', 'heartbeat', {}); }, 25000);
      };
      w.onmessage = function (e) {
        var m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (!m || m.topic !== KONU) return;
        var y = m.payload || {};
        if (m.event === 'phx_reply' && m.ref === katil) {
          if (y.status === 'ok') { deneme = 0; gonder(w, KONU, 'presence', { type: 'presence', event: 'track', payload: {} }); }
          else { deneme = 9; w.close(); }   // oda kabul etmedi: yeniden denemenin yararı yok
        }
        else if (m.event === 'presence_state') { kisiler = {}; ekle(y); goster(); }
        else if (m.event === 'presence_diff') { ekle(y.joins); cikar(y.leaves); goster(); }
        else if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
      };
      w.onclose = function () {
        if (ws !== w) return;
        kapat(); kisiler = {}; goster();   // sayı bilinmiyorken eski rakam kalmasın
        // Bağlantı koptuysa birkaç kez, aralığı açarak yeniden dene; olmuyorsa sayfa yeniden öne gelene kadar bırak
        if (!document.hidden && deneme < 3) tekrar = setTimeout(bagla, [5000, 20000, 60000][deneme++]);
      };
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) kapat(); else { deneme = 0; clearTimeout(tekrar); tekrar = setTimeout(bagla, 800); }
    });
    window.addEventListener('pagehide', kapat);
    window.addEventListener('pageshow', function (e) { if (e.persisted) { deneme = 0; bagla(); } });
    if (document.readyState === 'complete') tekrar = setTimeout(bagla, 2500);
    else window.addEventListener('load', function () { tekrar = setTimeout(bagla, 2500); });
  }

  /* ---------- fotoğraf görüntüleyici ---------- */
  var vList = [], vIdx = 0, last = null;
  // Telefonun Geri tuşu açık fotoğrafı kapatır (eskiden fotoğraf ekranda kalıp arkadaki sayfa değişiyordu):
  // fotoğraf açılınca geçmişe bir adım eklenir; Geri o adımı siler ve fotoğraf kapanır, Kapat düğmesi de aynı adımı geri alır.
  var vAdim = false;
  window.addEventListener('popstate', function () { if (vAdim) { vAdim = false; if (!$('viewer').hidden) closeV(true); } });
  window.addEventListener('hashchange', function () { if (!$('viewer').hidden) { vAdim = false; closeV(true); } });
  function openV(list, i) { vList = list; last = document.activeElement; $('viewer').hidden = false; document.body.style.overflow = 'hidden';
    if (!vAdim) { try { history.pushState({ foto: 1 }, ''); vAdim = true; } catch (e) { /* olmazsa eski davranış */ } }
    $('vPrev').hidden = $('vNext').hidden = list.length < 2; showV(i); $('vClose').focus(); }
  function showV(i) { var n = vList.length; vIdx = (i + n) % n; var x = vList[vIdx];
    $('vImg').src = x.src; $('vImg').alt = x.cap || ''; $('vCap').textContent = x.cap || ''; $('vCount').textContent = n > 1 ? (vIdx + 1) + ' / ' + n : '';
    // galerideki fotoğrafta "Yorumlar" düğmesi: fotoğrafın sayfasını açar (yorumlar orada)
    var vc = $('vCom');
    if (!vc) { $('vClose').insertAdjacentHTML('beforebegin', '<a id="vCom" class="viewer-com" href="#/">' + icon('chat') + '<span></span></a>'); vc = $('vCom'); }
    vc.hidden = !x.key || (location.hash === '#/foto/' + encodeURIComponent(x.key));
    if (x.key) {
      vc.setAttribute('href', '#/foto/' + encodeURIComponent(x.key));
      var cnt = yCount && yCount['foto:' + x.key];
      vc.querySelector('span').textContent = cnt ? 'Yorumlar (' + cnt + ')' : 'Yorum yaz';
    } }
  function closeV(geri) { $('viewer').hidden = true; $('vImg').removeAttribute('src'); document.body.style.overflow = '';
    if (vAdim && geri !== true) { vAdim = false; try { history.back(); } catch (e) { /* yok say */ } }
    if (last && last.focus) { try { last.focus(); } catch (e) { /* yok say */ } } }

  /* ---------- canlı görüntü: küçük / büyük ---------- */
  // Telefon/tablette (Android gibi destekleyen tarayıcılarda) gerçek tam ekrana geçer ve yatay çevirmeyi dener;
  // desteklemeyen tarayıcılarda (ör. iPhone) karartmalı büyük görünüm kullanılır.
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function liveBig(on) {
    var box = $('liveBox'); if (!box) return;
    var fr = box.querySelector('.live-frame');
    if (!on && fsEl()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* yok say */ } }
    box.classList.toggle('big', on);
    $('liveOpen').hidden = on; $('liveClose').hidden = !on;
    document.body.style.overflow = on ? 'hidden' : '';
    (on ? $('liveClose') : $('liveOpen')).focus();
    var req = fr && (fr.requestFullscreen || fr.webkitRequestFullscreen);
    if (on && req && window.matchMedia('(max-width:900px)').matches) {
      try {
        var pr = req.call(fr);
        var lock = function () { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); } catch (e) { /* yok say */ } };
        if (pr && pr.then) pr.then(lock, function () {}); else lock();
      } catch (e) { /* tam ekran olmazsa büyük görünüm yeter */ }
    }
  }
  function liveFsChange() {
    if (fsEl()) return;
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* yok say */ }
    var box = $('liveBox'); if (box && box.classList.contains('big')) liveBig(false);
  }

  /* ---------- Keskin FM canlı radyo ---------- */
  // Keskin FM'in (102.1) canlı yayını ana sayfada, canlı görüntünün altındaki düğmeyle dinlenir. Ses yalnızca düğmeye basınca başlar;
  // sayfalar arasında gezerken ve kaydırırken çalmaya devam eder; bir kez açıldıktan sonra sağ altta küçük bir düğme kalır (durdurur / yeniden başlatır).
  // Durdurunca bağlantı kesilir (internet harcamaz); yeniden başlatınca yayın o anki yerinden gelir.
  // RADYO_GOSTER: Keskin FM'den izin gelene kadar radyo kapalı (ana sayfadaki düğme ve sağ alttaki küçük düğme görünmez).
  // İzin gelince true yapın ve sayfalardaki app.js?v= ekini değiştirin.
  var RADYO_GOSTER = true;
  var RADYO = 'https://keskinfm.com/api/stream', rAudio = null, rSt = 'idle', rNo = 0;
  var R_TX = { idle: 'Canlı radyo · dinlemek için dokunun', load: 'Bağlanıyor…', play: 'Çalıyor · durdurmak için dokunun', err: 'Yayına şu an ulaşılamıyor, biraz sonra deneyin' };
  var R_KISA = { idle: 'Dinlemek için dokunun', load: 'Bağlanıyor…', play: 'Çalıyor · durdurmak için dokunun', err: 'Ulaşılamadı · yeniden deneyin' };
  var R_IC = '<svg class="r-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7L8 5Z"/></svg>' +
    '<svg class="r-stop" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>';
  var I_YAYIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>';
  function radyoOn() { return rSt === 'play' || rSt === 'load'; }
  function radyoHtml() {
    if (!RADYO_GOSTER) return '';
    return '<div class="radyo"><button type="button" class="radyo-btn" id="radyoBtn" data-st="' + rSt + '" aria-pressed="' + radyoOn() + '">' +
      '<span class="radyo-ic">' + R_IC + '</span><span class="r-dalga" aria-hidden="true">' + new Array(10).join('<i></i>') + '</span>' +
      '<span class="radyo-tx"><b>Keskin FM 102.1</b><small aria-live="polite">' + R_TX[rSt] + '</small><span class="r-yayin" aria-hidden="true">' + I_YAYIN + 'Şimdi Yayında</span></span>' +
      '<span class="r-sag" aria-hidden="true"><i class="r-sinyal"><i></i><i></i><i></i><i></i></i><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7L8 5Z"/></svg></span></button></div>';
  }
  // Radyo bir kez açıldıktan sonra sağ alttaki küçük düğme kaybolmaz: çalarken durdurur, durmuşken yeniden başlatır
  // (sayfa yenilense de aynı sekmede kalır).
  var rSeen = false; try { rSeen = sessionStorage.getItem('cd_radyo') === '1'; } catch (e) { /* yok say */ }
  function radyoSync() {
    if (!RADYO_GOSTER) { var op = $('radyoPill'); if (op) op.remove(); document.body.classList.remove('radyo-acik'); return; }
    var b = $('radyoBtn'), p = $('radyoPill'), on = radyoOn();
    if (on && !rSeen) { rSeen = true; try { sessionStorage.setItem('cd_radyo', '1'); } catch (e) { /* yok say */ } }
    if (b) { b.setAttribute('data-st', rSt); b.setAttribute('aria-pressed', String(on)); b.querySelector('small').textContent = R_TX[rSt]; }
    if (rSeen && !p) { document.body.insertAdjacentHTML('beforeend', '<button type="button" id="radyoPill" class="radyo-pill">' + R_IC + '<span>Keskin FM</span><i class="r-bars" aria-hidden="true"><i></i><i></i><i></i></i></button>'); p = $('radyoPill'); }
    if (p) { p.setAttribute('data-st', rSt); p.setAttribute('aria-pressed', String(on));
      p.setAttribute('aria-label', 'Keskin FM radyo: ' + (rSt === 'play' ? 'çalıyor, durdurmak için dokunun' : rSt === 'load' ? 'bağlanıyor' : rSt === 'err' ? 'yayına ulaşılamadı, yeniden denemek için dokunun' : 'dinlemek için dokunun')); }
    document.body.classList.toggle('radyo-acik', rSeen);
    // Oyun Odası'ndaki küçük radyo düğmeleri (lobi ve masa üst çubuğu): aynı yayın, aynı ses nesnesi
    var ds = document.querySelectorAll('[data-radyo]');
    for (var i = 0; i < ds.length; i++) {
      ds[i].setAttribute('data-st', rSt); ds[i].setAttribute('aria-pressed', String(on));
      ds[i].setAttribute('aria-label', 'Keskin FM radyo: ' + (rSt === 'play' ? 'çalıyor, durdurmak için dokunun' : rSt === 'load' ? 'bağlanıyor' : rSt === 'err' ? 'yayına ulaşılamadı, yeniden denemek için dokunun' : 'dinlemek için dokunun'));
      var dy = ds[i].querySelector('[data-radyo-yazi]'); if (dy) dy.textContent = R_KISA[rSt];
    }
  }
  // Oyun Odası (okey.js) radyoyu buradan kullanır: düğmeyi çizer, durumunu radyoSync günceller. Ses yalnız dokununca başlar.
  if (RADYO_GOSTER) window.CD_RADYO = { ikon: R_IC, guncelle: function () { radyoSync(); } };
  function radyoStop(st) {
    rSt = st || 'idle'; rNo++;
    if (rAudio) { try { rAudio.pause(); rAudio.removeAttribute('src'); rAudio.load(); } catch (e) { /* yok say */ } }
    radyoSync();
  }
  function radyoToggle() {
    if (radyoOn()) { radyoStop(); return; }
    if (!rAudio) {
      rAudio = new Audio(); rAudio.preload = 'none';
      rAudio.addEventListener('playing', function () { if (radyoOn()) { rSt = 'play'; radyoSync(); } });
      rAudio.addEventListener('waiting', function () { if (rSt === 'play') { rSt = 'load'; radyoSync(); } });
      rAudio.addEventListener('error', function () { if (radyoOn()) radyoStop('err'); });
      rAudio.addEventListener('ended', function () { if (radyoOn()) radyoStop('err'); });
    }
    var no = ++rNo;
    rSt = 'load'; radyoSync();
    rAudio.src = RADYO;
    try {
      var pr = rAudio.play();
      if (pr && pr.catch) pr.catch(function () { if (no === rNo && radyoOn()) radyoStop('err'); });
    } catch (e) { radyoStop('err'); }
    // telefonun kilit ekranında ve bildirimde yayının adı görünsün
    try { if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: 'Keskin FM 102.1', artist: 'Canlı yayın', album: 'Çeşnigir-Der' }); } catch (e) { /* yok say */ }
  }

  /* ---------- Siteyi telefona ekle (ana ekran simgesi) ----------
     Android (Chrome, Samsung İnternet, Edge): ana sayfada "Telefonuma ekle" kartı; dokununca telefonun kendi "Ana ekrana ekle" penceresi açılır.
     iPhone/iPad: Safari'de "Paylaş > Ana Ekrana Ekle" kısa tarifi. Instagram/Facebook içinden açılmışsa önce tarayıcıda açma tarifi.
     Zaten eklenmişse ya da uygulama gibi açılmışsa kart görünmez. "Şimdi değil" denirse 7 gün çıkmaz.
     Ayrıntılı tarif her zaman #/telefona-ekle sayfasında (sayfanın altındaki "Siteyi telefona ekle" bağlantısı). */
  var ekleOlay = null, EKLE_KAPAT = 'cd-ekle-kapat', EKLE_TAMAM = 'cd-ekle-tamam', EKLE_OLUR = 'cd-ekle-olur', EKLE_GUN = 7;
  function uygulamaMi() { try { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true; } catch (x) { return false; } }
  function ekleCihaz() {
    var u = navigator.userAgent || '';
    var ios = /iPhone|iPad|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var uygIci = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Line\/|TikTok|musical_ly/i.test(u);
    return { ios: ios, android: /Android/i.test(u), uygIci: uygIci };
  }
  function lsAl(k) { try { return localStorage.getItem(k); } catch (x) { return null; } }
  function lsKoy(k, v) { try { localStorage.setItem(k, v); } catch (x) { /* yok say */ } }
  /* Android'de "Telefonuma ekle" penceresi sayfa açıldıktan 1-3 saniye sonra hazır olur. Kart o anda araya girince kısayollar
     300 piksel aşağı zıplıyor, parmağın altındaki düğme değişiyordu. Artık: bu telefonda pencere daha önce hazır olduysa (EKLE_OLUR)
     kart sayfayla birlikte çizilir; ilk ziyarette ise yalnız yeri ekranın üstünde kaldıysa hemen, yoksa ana sayfa bir sonraki
     açılışında gösterilir. Bildirim kartı da yeniden çizilir (iki kart üst üste binmesin). */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); ekleOlay = e; lsKoy(EKLE_OLUR, '1');
    var w = document.querySelector('.welcome'), k = $('ekleKart');
    if (!w || (k && !k.hidden) || w.getBoundingClientRect().bottom <= 80) { ekleGoster(); bilCiz(); }
    ekleSayfaGuncelle();
  });
  window.addEventListener('appinstalled', function () { ekleOlay = null; lsKoy(EKLE_TAMAM, '1'); ekleGoster(); ekleSayfaGuncelle(); bilCiz(); });
  // uygulama gibi açıldığında üst çubuk derneğin bordo rengini alır
  if (uygulamaMi()) { var tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', '#7A2E1C'); }

  var TEL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>';
  var PAYLAS_SVG = '<svg class="ek-ikon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Paylaş simgesi"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/></svg>';
  function iosTarif() {
    return '<ol class="ek-adim"><li>Bu sayfayı <b>Safari</b> ile açın.</li>' +
      '<li><b>Paylaş</b> düğmesine ' + PAYLAS_SVG + ' dokunun (ekranın altında ya da üstünde; görünmüyorsa önce <b>•••</b> düğmesine dokunun).</li>' +
      '<li>Açılan listeyi biraz kaydırıp <b>Ana Ekrana Ekle</b>\'ye dokunun.</li>' +
      '<li>Sağ üstteki <b>Ekle</b>\'ye dokunun. Derneğin logosu ana ekranınıza gelir.</li></ol>';
  }
  function androidTarif() {
    return '<ol class="ek-adim"><li>Bu sayfayı <b>Chrome</b> ile açın.</li>' +
      '<li>Sağ üstteki <b>üç noktaya (⋮)</b> dokunun.</li>' +
      '<li><b>Ana ekrana ekle</b> ya da <b>Uygulamayı yükle</b>\'ye dokunun.</li>' +
      '<li><b>Yükle</b> ya da <b>Ekle</b>\'ye dokunun. Derneğin logosu ana ekranınıza gelir.</li></ol>';
  }
  function uygIciTarif(c) {
    return '<p>Bu sayfa Instagram ya da Facebook\'un içinde açıldı. Telefona eklemek için önce tarayıcıda açın: sağ üstteki <b>üç noktaya (⋯ ya da ⋮)</b> dokunup <b>' +
      (c.ios ? 'Safari\'de aç' : 'Tarayıcıda aç') + '</b>\'ı seçin. Sonra bu sayfaya geri gelin.</p>';
  }
  // Ana sayfadaki kart: yalnız gerçekten eklenebilecekse görünür
  function ekleGoster() {
    var k = $('ekleKart'); if (!k) return;
    var c = ekleCihaz(), kapali = +(lsAl(EKLE_KAPAT) || 0);
    var gizle = E || uygulamaMi() || lsAl(EKLE_TAMAM) || (Date.now() - kapali < EKLE_GUN * 864e5);
    var tur = gizle ? '' : (ekleOlay || (c.android && !c.uygIci && lsAl(EKLE_OLUR))) ? 'android' : (c.ios || c.android) && c.uygIci ? 'uyg' : c.ios ? 'ios' : '';
    if (!tur) { k.hidden = true; k.innerHTML = ''; return; }
    if (k.getAttribute('data-tur') === tur && !k.hidden) return;
    k.setAttribute('data-tur', tur);
    k.innerHTML = '<div class="container"><div class="ekle-kart"><img src="' + B + 'images/logo-160.png" alt="" width="64" height="64">' +
      '<div class="ekle-yazi"><b>Siteyi telefonunuza ekleyin</b><span>Derneğin logosu ana ekranınıza gelir, tek dokunuşla açılır.</span>' +
      (tur === 'ios' ? '<details class="ekle-ios"><summary>Nasıl eklenir?</summary>' + iosTarif() + '</details>' : '') +
      (tur === 'uyg' ? uygIciTarif(c) : '') + '</div>' +
      '<div class="ekle-dugmeler">' + (tur === 'android' ? '<button type="button" class="btn" data-ekle>' + TEL_SVG + 'Telefonuma ekle</button>' : '') +
      '<button type="button" class="ekle-kapat" data-ekle-kapat>Şimdi değil</button></div></div></div>';
    k.hidden = false;
  }
  function ekleSor() {
    if (!ekleOlay) { location.hash = '#/telefona-ekle'; return; }
    var o = ekleOlay; ekleOlay = null;
    o.prompt();
    if (o.userChoice) o.userChoice.then(function (r) { if (r && r.outcome === 'accepted') lsKoy(EKLE_TAMAM, '1'); ekleGoster(); ekleSayfaGuncelle(); });
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-ekle],[data-ekle-kapat]'); if (!t) return;
    if (t.hasAttribute('data-ekle')) ekleSor();
    else { lsKoy(EKLE_KAPAT, String(Date.now())); var k = $('ekleKart'); if (k) { k.hidden = true; k.innerHTML = ''; k.removeAttribute('data-tur'); } bilCiz(); }
  });
  // #/telefona-ekle: herkese açık, WhatsApp'tan paylaşılabilir tarif sayfası
  function pageEkle() {
    var c = ekleCihaz(), h = band('Siteyi telefona ekle', 'Derneğin logosu telefonunuzun ana ekranına gelir; uygulama gibi tek dokunuşla açılır. Ücretsizdir, telefonda yer kaplamaz.');
    h += '<section class="section"><div class="container ekle-sayfa">';
    if (uygulamaMi()) h += '<div class="box box-pad ekle-ok"><b>Site zaten telefonunuzda.</b> Şu an ana ekrandaki simgeden açtınız.</div>';
    else {
      h += '<div id="ekleSayfaDugme"></div>';
      if (c.uygIci) h += '<div class="box box-pad">' + uygIciTarif(c) + '</div>';
      var ios = '<div class="box box-pad"><h2>iPhone ve iPad</h2>' + iosTarif() + '</div>';
      var and = '<div class="box box-pad"><h2>Android telefon</h2>' + androidTarif() + '</div>';
      h += c.ios ? ios + and : and + ios;
    }
    h += '<div class="box box-pad" id="bildirim"><h2>Bildirimler</h2><div id="bilSayfa"></div></div>';
    return h + '<p class="muted">Simgeyi kaldırmak isterseniz: ana ekrandaki logoya basılı tutup <b>Kaldır</b>\'a dokunmanız yeterli.</p></div></section>';
  }
  function ekleSayfaGuncelle() {
    var d = $('ekleSayfaDugme'); if (!d) return;
    d.innerHTML = ekleOlay ? '<p><button type="button" class="btn ekle-buyuk" data-ekle>' + TEL_SVG + 'Telefonuma ekle</button></p>' :
      lsAl(EKLE_TAMAM) ? '<div class="box box-pad ekle-ok"><b>Eklendi.</b> Derneğin logosunu ana ekranınızda bulabilirsiniz.</div>' : '';
  }

  /* ---------- Telefon bildirimleri ----------
     "Yeni duyurularda bildirim al" düğmesi: izin isteği YALNIZ bu düğmeye dokununca çıkar. Abonelik Supabase "bildirim" fonksiyonuna
     kaydedilir (abone listesi tarayıcıdan okunamaz). Kurallar (saatler, günlük sınır) fonksiyondadır: supabase/functions/bildirim.
     Davet: sayfanın en üstündeki ince bant (bilBant, aşağıda). Eskiden ana sayfadaki kartta idi.
     iPhone'da bildirim yalnız ana ekrana eklenmiş siteden (iOS 16.4 ve sonrası) açılabilir. */
  var BIL_URL = C.MEYDAN.url.replace(/\/rest\/v1$/, '') + '/functions/v1/bildirim', BIL_KAPAT = 'cd-bildirim-kapat';
  var ZIL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  function bilDestek() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function bilIstek(b) {
    return fetch(BIL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.MEYDAN.key }, body: JSON.stringify(b), cache: 'no-store' })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw j; return j; }); });
  }
  function bilKayit() {   // hizmet çalışanı hazır olana kadar en çok 8 saniye bekle
    return Promise.race([navigator.serviceWorker.ready, new Promise(function (_, red) { setTimeout(function () { red('sw'); }, 8000); })]);
  }
  function bilAbonelik() {
    if (!bilDestek()) return Promise.resolve(null);
    return navigator.serviceWorker.getRegistration().then(function (r) { return r && r.pushManager ? r.pushManager.getSubscription() : null; }).catch(function () { return null; });
  }
  function b64Bayt(s) {
    var p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  }
  // durum: 'yok' (desteklemiyor) | 'ios' (iPhone, önce ana ekrana eklenmeli) | 'red' (izin kapalı) | 'acik' | 'kapali'
  function bilDurum() {
    var c = ekleCihaz();
    if (!bilDestek()) return Promise.resolve(c.ios && !uygulamaMi() ? 'ios' : 'yok');
    if (Notification.permission === 'denied') return Promise.resolve('red');
    return bilAbonelik().then(function (s) { return s && Notification.permission === 'granted' ? 'acik' : 'kapali'; });
  }
  // Android Chrome bazen yeni sitelerin bildirimini "olası spam" diye gizler (Chrome'un kendi uyarısı); kullanıcıya ne yapacağını söyler
  var BIL_SPAM = '<p class="muted" style="margin:10px 0 0">Telefonunuz bir bildirimde <b>"olası spam"</b> uyarısı gösterirse korkmayın: bildirim derneğimizden gelir. Uyarıdaki <b>Bildirimi göster</b> seçeneğine dokunun, aboneliği iptal etmeyin.</p>';
  function bilKutu(d, kart) {
    if (d === 'acik') return '<div class="bil-durum bil-acik">' + ZIL_SVG + '<div><b>Bildirimler açık.</b> Yeni duyurular ve haberler telefonunuza gelir.' +
      '<br><button type="button" class="ekle-kapat" data-bil-kapat>Bildirimleri kapat</button></div></div>' + (kart ? '' : BIL_SPAM);
    if (d === 'red') return '<div class="bil-durum"><div><b>Bildirim izni kapalı.</b> Açmak için tarayıcının adres çubuğundaki kilit simgesine (ya da ayarlar &gt; Site ayarları &gt; Bildirimler) dokunup <b>cesnigirder.org</b> için <b>İzin ver</b>\'i seçin, sonra sayfayı yenileyin.</div></div>';
    if (d === 'ios') return '<div class="bil-durum"><div><b>iPhone\'da bildirim için</b> önce siteyi ana ekrana ekleyin (yukarıdaki tarif), sonra ana ekrandaki logodan açıp bu sayfadaki düğmeye dokunun.</div></div>';
    if (d === 'yok') return '<div class="bil-durum"><div>Bu tarayıcı bildirim desteklemiyor. Android\'de <b>Chrome</b> ile deneyin.</div></div>';
    return (kart ? '' : '<p class="muted" style="margin:0 0 10px">Derneğin duyuruları, vefat ve bölge haberleri gelir; gece gelmez. İstediğiniz zaman kapatabilirsiniz.</p>') +
      '<button type="button" class="btn' + (kart ? '' : ' ekle-buyuk') + '" data-bil-ac>' + ZIL_SVG + (kart ? 'Evet, bildirim al' : 'Yeni duyurularda bildirim al') + '</button>' + (kart ? '' : BIL_SPAM);
  }
  /* Sayfanın en üstündeki ince bant (her sayfada, başlığın üstünde): "Duyurular telefonunuza gelsin · Bildirimleri aç · ✕".
     Yalnız bildirim açılabilen tarayıcıda ve kişi henüz karar vermediyse görünür: abone olmuşsa, izni engellemişse, tarayıcı
     desteklemiyorsa (iPhone'da ana ekrana eklenmemiş Safari dahil), yönetici panelindeyse ya da ✕ ile kapattıysa (7 gün) çıkmaz.
     İzin henüz sorulmamışsa (çoğu ziyaretçi) bant beklemeden çizilir, sonradan içeriği aşağı itmesin. */
  var bantAcildi = 0;
  function bantYaz(goster, html) {
    var b = $('bilBant'); if (!b) return;
    if (!goster) { if (!b.hidden) { b.hidden = true; b.innerHTML = ''; } return; }
    if (b.hidden || b.getAttribute('data-h') !== html) { b.innerHTML = html; b.setAttribute('data-h', html); b.hidden = false; }
  }
  function bantKarar(d) {
    var kapali = +(lsAl(BIL_KAPAT) || 0);
    return !E && d === 'kapali' && !/^#\/telefona-ekle/.test(location.hash) && Date.now() - kapali > EKLE_GUN * 864e5;
  }
  var BANT_HTML = '<div class="container bil-bant-in"><span class="bil-bant-zil">' + ZIL_SVG + '</span>' +
    '<span class="bil-bant-yazi">Duyurular telefonunuza gelsin</span>' +
    '<button type="button" class="bil-bant-ac" data-bil-ac>Bildirimleri aç</button>' +
    '<button type="button" class="bil-bant-x" data-bil-sonra aria-label="Kapat">&times;</button></div>';
  function bilCiz() {
    var s = $('bilSayfa');
    if (bilDestek() && Notification.permission === 'default' && !bantAcildi) bantYaz(bantKarar('kapali'), BANT_HTML);   // hızlı yol
    bilDurum().then(function (d) {
      if (s) s.innerHTML = bilKutu(d, false);
      if (bantAcildi && d === 'acik') return;   // "Bildirimler açıldı" yazısı birkaç saniye kalsın
      bantYaz(bantKarar(d), BANT_HTML);
    });
  }
  function bilYaz(t) { var s = $('bilSayfa') || $('bilBant'); if (s) { var p = s.querySelector('[data-bil-ac]'); if (p) { p.disabled = !!t; if (t) p.lastChild.textContent = t; } } }
  function bilAc() {
    if (!bilDestek()) return bilCiz();
    bilYaz('Bekleyin…');
    Notification.requestPermission().then(function (izin) {
      if (izin !== 'granted') throw 'izin';
      return bilKayit();
    }).then(function (reg) {
      return bilIstek({ islem: 'anahtar' }).then(function (j) {
        return reg.pushManager.getSubscription().then(function (eski) {
          return eski || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64Bayt(j.anahtar) });
        });
      });
    }).then(function (sub) {
      return bilIstek({ islem: 'abone', abonelik: sub.toJSON() });
    }).then(function () {
      var b = $('bilBant');
      if (b && !b.hidden) {   // bantta kısa bir teşekkür, sonra bant kapanır
        bantAcildi = Date.now();
        b.innerHTML = '<div class="container bil-bant-in bil-bant-tamam"><span class="bil-bant-zil">' + ZIL_SVG + '</span><span class="bil-bant-yazi"><b>Bildirimler açıldı.</b> Teşekkürler!</span></div>';
        b.removeAttribute('data-h');
        setTimeout(function () { bantAcildi = 0; bilCiz(); }, 4000);
      }
      bilCiz();
    }, function (h) {
      var bt = $('bilBant') && $('bilBant').querySelector('[data-bil-ac]');
      if (bt) { bt.disabled = false; bt.lastChild.textContent = 'Bildirimleri aç'; }
      bilCiz();
      if (h !== 'izin') { var s = $('bilSayfa') || $('bilBant'); if (s) s.insertAdjacentHTML('beforeend', '<p class="bil-hata" role="alert">Bildirim açılamadı. İnternet bağlantınızı kontrol edip yeniden deneyin.</p>'); }
    });
  }
  function bilKapat() {
    bilAbonelik().then(function (s) {
      if (!s) return;
      var j = s.toJSON();
      return s.unsubscribe().then(function () { return bilIstek({ islem: 'birak', abonelik: j }).catch(function () { /* abonelik telefonda bitti; sunucudaki kayıt ilk gönderimde silinir */ }); });
    }).then(bilCiz, bilCiz);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-bil-ac],[data-bil-kapat],[data-bil-sonra]'); if (!t) return;
    if (t.hasAttribute('data-bil-ac')) bilAc();
    else if (t.hasAttribute('data-bil-kapat')) bilKapat();
    else { lsKoy(BIL_KAPAT, String(Date.now())); bantYaz(false); }
  });

  function bind() {
    // telefon hafızası (sw.js): fotoğraflar ve yazı tipleri tekrar girişte yeniden inmez. Yalnız gerçek adreste, panelde değil.
    if (!E && 'serviceWorker' in navigator && /(^|\.)cesnigirder\.org$/.test(location.hostname)) {
      window.addEventListener('load', function () { navigator.serviceWorker.register(B + 'sw.js').catch(function () { /* yok say */ }); });
    }
    window.addEventListener('hashchange', route);
    // sayfadan çıkılırken büyük canlı görüntü açık kaldıysa kaydırma kilidini bırak
    window.addEventListener('hashchange', function () { if (!document.querySelector('.live-mini.big') && $('viewer').hidden) document.body.style.overflow = ''; });
    C.bindShare();
    araBagla();
    document.addEventListener('fullscreenchange', liveFsChange); document.addEventListener('webkitfullscreenchange', liveFsChange);
    window.addEventListener('scroll', headerPhoto, { passive: true }); window.addEventListener('resize', function () { sineOlc(); headerPhoto(); });
    setTimeout(function () { document.documentElement.classList.remove('sine-ilk'); }, 1700);   // açılış süzülmesi bir kez
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.addEventListener('scroll', function () { pos[curHash] = window.pageYOffset; }, { passive: true });
    if (!E) {
      if (!$('toTop')) document.body.insertAdjacentHTML('beforeend', '<button type="button" id="toTop" class="to-top" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg>Yukarı</button>');
      var ttTick = false;
      window.addEventListener('scroll', function () {
        if (ttTick) return; ttTick = true;
        requestAnimationFrame(function () { ttTick = false; $('toTop').hidden = window.pageYOffset < 1200; });
      }, { passive: true });
    }
    if (!E) altCubuk();
    $('menuBtn').addEventListener('click', function () { setMenu(!$('nav').classList.contains('open')); });
    document.addEventListener('click', function (e) {
      // menü açıkken dışına dokunmak yalnızca menüyü kapatır
      if ($('nav').classList.contains('open') && !e.target.closest('.header')) { closeMenu(); e.preventDefault(); return; }
      if (e.target.closest('#araBtn') && !e.button && !e.ctrlKey && !e.metaKey) { e.preventDefault(); closeMenu(); araAc(); return; }
      var ah = e.target.closest('[data-ara-hedef]'); if (ah) araHedef = ah.getAttribute('data-ara-hedef');
      if (e.target.closest('[data-ara-sil]')) { var aq = $('araQ'); aq.value = ''; aq.focus(); araUygula(); main.querySelector('[data-ara-sil]').hidden = true; return; }
      var ad = e.target.closest('[data-ara-daha]');
      if (ad) { var ak = ad.getAttribute('data-ara-daha'); araAcik[ak] = true; araCiz(); var ag = main.querySelectorAll('[data-ara-grup="' + ak + '"] .ara-s')[ARA_ILK]; if (ag) ag.focus({ preventScroll: true }); return; }
      if (e.target.closest('#liveOpen')) { liveBig(true); return; }
      if (e.target.closest('#radyoBtn')) { radyoToggle(); return; }
      if (e.target.closest('#radyoPill')) { radyoToggle(); return; }
      if (e.target.closest('[data-radyo]')) { radyoToggle(); return; }
      // büyükken Kapat'a ya da oynatıcının dışındaki karanlık alana dokunmak küçültür
      if (e.target.closest('#liveClose') || (e.target.id === 'liveBox' && e.target.classList.contains('big'))) { liveBig(false); return; }
      if (e.target.closest('a[href^="#/"]')) { tapped = true; setTimeout(function () { tapped = false; }, 600); }
      if (e.target.closest('[data-tarih]')) filter = 'Tarihten';
      var dh = e.target.closest('a[data-h]');
      if (dh && !e.button && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        e.preventDefault(); tapped = true; setTimeout(function () { tapped = false; }, 600);
        var to = dh.getAttribute('data-h');
        if (location.hash === to) route(); else location.hash = to;
        return;
      }
      var f = e.target.closest('[data-filter]');
      if (e.target.closest('[data-more]')) { var seen = newsShown; newsShown += NEWS_STEP; main.innerHTML = pageNews(); realLinks(main); if (E) E.after('duyurular'); yBadges();
        var nx = main.querySelectorAll('.news')[seen]; if (nx) nx.focus({ preventScroll: true }); return; }
      if (e.target.closest('[data-evmore]')) { var ne = main.querySelectorAll('.ev').length; evHepsi = true; main.innerHTML = pageEvents(); realLinks(main); yBadges();
        var nev = main.querySelectorAll('.ev')[ne]; if (nev) { nev.setAttribute('tabindex', '-1'); nev.focus({ preventScroll: true }); } return; }
      var ef = e.target.closest('[data-evf]');
      if (ef) { evFilter = ef.getAttribute('data-evf'); main.innerHTML = pageEvents(); realLinks(main); if (E) E.after('etkinlikler'); yBadges();
        var eb = main.querySelector('[data-evf="' + evFilter + '"]'); if (eb) eb.focus(); return; }
      if (e.target.closest('#toTop')) { window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); main.focus({ preventScroll: true }); return; }
      if (f) { filter = f.getAttribute('data-filter'); newsShown = NEWS_STEP; main.innerHTML = pageNews(); realLinks(main); if (E) E.after('duyurular'); yBadges(); var b = main.querySelector('[data-filter="' + filter + '"]'); if (b) b.focus(); return; }
      var cn = e.target.closest('[data-cal-nav]');
      if (cn) { var dir = +cn.getAttribute('data-cal-nav'), dt = new Date(calY, calM + dir, 1); calY = dt.getFullYear(); calM = dt.getMonth();
        redrawCal('[data-cal-nav="' + dir + '"]'); return; }
      var cd = e.target.closest('[data-cal-day]');
      if (cd) { var ci = cd.getAttribute('data-cal-day'); calSel = calSel === ci ? '' : ci; redrawCal('[data-cal-day="' + ci + '"]'); return; }
      var yt = e.target.closest('[data-yt]');
      if (yt) { vOynat(yt); return; }
      var fv = e.target.closest('[data-fbv]');
      if (fv) { fbOynat(fv); return; }
      var gd = e.target.closest('[data-gal-daha]');
      if (gd) {
        var gg = gd.parentNode.previousElementSibling, gs = gg ? gg.querySelectorAll('[data-gal][hidden]') : [];
        for (var gn = 0; gn < gs.length && gn < 24; gn++) gs[gn].hidden = false;
        if (gs.length - gn > 0) gd.textContent = 'Daha fazla fotoğraf göster (' + (gs.length - gn) + ')'; else gd.parentNode.remove();
        return;
      }
      var g = e.target.closest('[data-gal]');
      if (g) {
        // bölüm sayfasında oklarla yalnız o bölümün fotoğrafları gezilir
        var gk = g.closest('[data-gk]'), gkat = gk ? gk.getAttribute('data-gk') : '', gi = +g.getAttribute('data-gal'), gl = [], at = 0;
        data.galeri.forEach(function (x, j) { if (!gkat || fKat(x) === gkat) { if (j === gi) at = gl.length; gl.push(x); } });
        openV(gl.map(function (x) { return { src: img(x.foto), cap: [x.aciklama, x.kaynak ? 'Kaynak: ' + x.kaynak : ''].filter(Boolean).join(' · '), key: fKey(x) }; }), at); return;
      }
      if (e.target.closest('#vCom')) { closeV(); return; }
      var ph = e.target.closest('[data-photo]');
      if (ph) openV([{ src: ph.getAttribute('data-photo'), cap: ph.getAttribute('data-cap') }], 0);
    });
    $('vClose').addEventListener('click', closeV);
    $('vPrev').addEventListener('click', function () { showV(vIdx - 1); });
    $('vNext').addEventListener('click', function () { showV(vIdx + 1); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('nav').classList.contains('open')) { closeMenu(); $('menuBtn').focus(); return; }
      if (e.key === 'Escape' && $('liveBox') && $('liveBox').classList.contains('big')) { liveBig(false); return; }
      if ($('viewer').hidden) return;
      if (e.key === 'Escape') closeV();
      else if (e.key === 'ArrowLeft' && vList.length > 1) showV(vIdx - 1);
      else if (e.key === 'ArrowRight' && vList.length > 1) showV(vIdx + 1);
      else if (e.key === 'Tab') { var fs = [$('vCom'), $('vClose'), $('vPrev'), $('vNext')].filter(function (b) { return b && !b.hidden; });
        var k = fs.indexOf(document.activeElement); e.preventDefault(); fs[(k + (e.shiftKey ? fs.length - 1 : 1)) % fs.length].focus(); }
    });
    var sx = null, st = $('vImg').parentNode;
    st.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    st.addEventListener('touchend', function (e) { if (sx === null || vList.length < 2) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 50) showV(vIdx + (dx < 0 ? 1 : -1)); });
  }

  // Paylaşılan bağlantı (?e=…, ?i=…, ?d=…) ilgili sayfayı açar; adres çubuğu sade adrese döner
  (function openShared() {
    var q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
    var map = { e: 'etkinlik', i: 'ilan', r: 'isletme', d: 'duyuru', m: 'konu' };
    Object.keys(map).some(function (k) {
      var v = q.get(k); if (!v) return false;
      history.replaceState(null, '', location.pathname + '#/' + map[k] + '/' + encodeURIComponent(v));
      return true;
    });
  })();

  /* ---------- Yazı boyutu: A / A+ / A++ ----------
     Yaşlı ziyaretçiler için sayfa içeriği ve alt bilgi büyütülür (site.css "Yazı boyutu": CSS zoom). Seçim telefonda saklanır.
     Telefonda Menü açılınca en üstte; bilgisayarda başlıkta, Ara düğmesinin yanında "Aa" düğmesi. Oyun masasında ve sohbet penceresinde büyütme yok. */
  var YB_KEY = 'cesnigir_yazi', YB = [['', 'A', 'Normal'], ['b', 'A+', 'Büyük'], ['c', 'A++', 'Çok büyük']];
  function ybUygula(v) {
    var h = document.documentElement;
    h.classList.remove('yazi-b', 'yazi-c');
    if (v) h.classList.add('yazi-' + v);
    Array.prototype.forEach.call(document.querySelectorAll('[data-yazi]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-yazi') === v ? 'true' : 'false'); });
  }
  function ybSatir(cls) {
    return '<div class="yb ' + cls + '" role="group" aria-label="Yazı boyutu"><span class="yb-l">Yazı boyutu</span><span class="yb-d">' +
      YB.map(function (y, i) { return '<button type="button" class="yb-b yb-' + i + '" data-yazi="' + y[0] + '" aria-label="Yazı boyutu: ' + y[2] + '">' + y[1] + '</button>'; }).join('') + '</span></div>';
  }
  function yaziBoyutu() {
    var v = lsAl(YB_KEY) || '';
    if (v !== 'b' && v !== 'c') v = '';
    var nav = $('nav'), ara = $('araBtn');
    if (nav && !nav.querySelector('.yb')) nav.insertAdjacentHTML('afterbegin', ybSatir('yb-menu'));
    if (ara && !$('ybBtn')) ara.insertAdjacentHTML('beforebegin', '<div class="yb-wrap"><button type="button" class="yb-btn" id="ybBtn" aria-expanded="false" aria-controls="ybPop" aria-label="Yazı boyutu"><span aria-hidden="true">A<small>A</small></span></button>' +
      '<div class="yb-pop" id="ybPop" hidden>' + ybSatir('yb-kutu') + '</div></div>');
    ybUygula(v);
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-yazi]');
      if (b) { var y = b.getAttribute('data-yazi'); lsKoy(YB_KEY, y); ybUygula(y); return; }
      var pop = $('ybPop'), btn = $('ybBtn');
      if (!pop) return;
      if (e.target.closest('#ybBtn')) { pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', pop.hidden ? 'false' : 'true'); return; }
      if (!pop.hidden && !e.target.closest('#ybPop')) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    }, true);
    document.addEventListener('keydown', function (e) { var pop = $('ybPop'); if (e.key === 'Escape' && pop && !pop.hidden) { pop.hidden = true; $('ybBtn').setAttribute('aria-expanded', 'false'); $('ybBtn').focus(); } });
  }

  bind();
  yaziBoyutu();
  Promise.all([load('duyurular', []), load('etkinlikler', []), load('resmi-gunler', {}), load('galeri', []), MARKET ? load('pazar', []) : Promise.resolve([]), load('dernek', {}), load('rehber', []), load('videolar', [])])
    .then(function (r) {
      data = {
        duyurular: C.arr(r[0]).filter(function (x) { return (MARKET || !C.marketDuyurusu(x)) && (E || !C.ileriTarihli(x)); }), etkinlikler: C.arr(r[1]),
        resmi: r[2] && typeof r[2] === 'object' ? r[2] : {},
        galeri: C.arr(r[3]).filter(function (x) { return img(x.foto); }), pazar: C.arr(r[4]), rehber: C.arr(r[6]), videolar: C.arr(r[7]).filter(function (x) { return x && x.link; }),
        dernek: r[5] && typeof r[5] === 'object' && !Array.isArray(r[5]) ? r[5] : {}
      };
      renderChrome();
      realLinks(document);
      if (E) E.ready({
        data: function () { return data; },
        set: function (k, v) {
          if (k === 'galeri') v = C.arr(v).filter(function (x) { return img(x.foto); });
          else if (k === 'dernek') v = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
          else v = C.arr(v);
          data[k] = v;
          if (k === 'dernek') renderChrome();
        },
        route: route, evRow: evRow, eid: eid, iid: iid, pid: pid, rid: rid
      });
      route();
    });
})();
