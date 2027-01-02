/* Çeşnigir-Der · yönetim paneli: sekmeler (Serhat, 31 Aralık 2026: "alt alta bir sürü farklı şey çıkıyor, sekmelere bölelim;
   yalnız yöneticinin değiştirebildiği şeyler olsun").
   - Üstte altın şeritte 7 ana sekme (kaydırınca ekranda kalır), altında o sekmenin alt sekmeleri. Her sayfada tek bir iş vardır.
   - Panelde değiştirilemeyen sayfalar (Tarihimiz, Gezilecek Yerler, ana sayfanın kendisi) burada yoktur; eski bir
     bağlantıyla gelinirse sitedeki sayfaya götüren düğme çıkar.
   - Duyurular, Takvim, Fotoğraflar, Videolar, Esnaf ve Sizden Gelenler listelerini app.js çizer, düğmeleri duzen.js koyar.
     Masa, Gelen, Oyun Odası ve Dernek sayfalarının iskeleti buradadır; içlerini duzen.js, trafik.js ve uye-dernek.js doldurur.
   app.js route() her sayfada E.sayfa() ile buraya sorar; null dönerse sayfayı kendisi çizer. */
(function () {
  'use strict';
  var C = window.CD, P = window.CD_PANEL, esc = C.esc;
  if (!P) return;
  function $(id) { return document.getElementById(id); }
  var IC = {
    masa: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    gelen: '<path d="M3 13 6 5h12l3 8v6H3v-6Z"/><path d="M3 13h5l1.5 3h5L16 13h5"/>',
    icerik: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
    uyeler: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a5 5 0 0 1 5 6"/>',
    dernek: '<path d="M4 21V9l8-5 8 5v12"/><path d="M2 21h20M9 21v-6h6v6M9 11h.01M15 11h.01"/>',
    oyun: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" stroke-width="3"/>',
    arsiv: '<path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4"/>'
  };
  // [anahtar, ad, alt sekmeler: [adres, ad]]
  var S = [
    ['masa', 'Masa', [['', 'Özet'], ['bildirim', 'Bildirim'], ['ziyaretci', 'Ziyaretçi']]],
    ['gelen', 'Gelen', [['onay', 'Onay'], ['mesajlar', 'Mesajlar']]],
    ['icerik', 'İçerik', [['duyurular', 'Duyurular'], ['duyurular/zamanli', 'Zamanlı'], ['etkinlikler', 'Takvim'], ['fotograflar', 'Fotoğraflar'], ['fotograflar/video', 'Videolar'], ['rehber', 'Esnaf'], ['meydan', 'Sizden Gelenler']]
      .concat(C.MARKET_GOSTER ? [['pazar', 'Market']] : [])],
    ['uyeler', 'Üyeler', [['uye', 'Üye listesi'], ['uye/duyuru', 'Duyurular'], ['uye/aidat', 'Aidat'], ['uye/oylama', 'Oylama'], ['uye/rehber', 'Köy rehberi']]],
    ['oyun', 'Oyun<i> Odası</i>', [['oyun', 'Oyna'], ['oyun/sohbet', 'Sohbet'], ['oyun/masalar', 'Masalar'], ['oyun/oynayanlar', 'Oynayanlar']]],   // telefonda yalnız "Oyun" yazar
    ['dernek', 'Dernek', [['dernek', 'Bilgiler'], ['dernek/kurullar', 'Kurullar'], ['dernek/kasa', 'Kasa']]],
    ['arsiv', 'Arşiv', [['arsiv', '']]]
  ];
  // ayrıntı sayfaları kendi listesinin sekmesinde görünür
  var UST = { duyuru: 'duyurular', etkinlik: 'etkinlikler', foto: 'fotograflar', isletme: 'rehber', konu: 'meydan', ilan: 'pazar' };
  // eski adresler ve ziyaretçi sayfasındaki karşılıkları
  var YENI = { hakkimizda: 'dernek', iletisim: 'dernek', 'bize-ulasin': 'mesajlar', uyeler: 'uye' };
  var SITEDE = { tarihimiz: 'Tarihimiz', tarihce: 'Tarihimiz', koyumuz: 'Tarihimiz', 'gezilecek-yerler': 'Gezilecek Yerler', gezi: 'Gezilecek Yerler', ara: 'Sitede Ara', 'telefona-ekle': 'Telefona Ekle' };
  var sayilar = { onay: 0, mesajlar: 0 };

  // Oyun Odası: eski #/kahve ve #/sohbet Sohbet'e, #/okey ve masa bağlantıları Oyna'ya gelir
  var OYUN = { oyun: 1, okey: 1, kahve: 1, sohbet: 1 };
  function oyunAlt(a, alt) { return a === 'kahve' || a === 'sohbet' ? 'oyun/sohbet' : a === 'oyun' && /^(sohbet|masalar|oynayanlar)$/.test(alt) ? 'oyun/' + alt : 'oyun'; }
  function yolBu() {   // açık adresin alt sekme karşılığı
    var p = (location.hash.indexOf('#/') === 0 ? location.hash.slice(2) : '').split('/'), a = p[0] || '';
    if (OYUN[a]) return oyunAlt(a, p[1]);
    a = YENI[a] || UST[a] || a;
    if (a === 'fotograflar' && p[0] === a && !p[1]) { var v = document.querySelector('#icerik .f-tab[aria-current]'); if (v && /video$/.test(v.getAttribute('href'))) return 'fotograflar/video'; }
    return p[0] === a && p[1] && altBul(a + '/' + p[1]) ? a + '/' + p[1] : a;
  }
  function altBul(yol) { return S.filter(function (s) { return s[2].some(function (x) { return x[0] === yol; }); })[0]; }

  /* ---------------- şerit ---------------- */
  document.querySelector('.header').insertAdjacentHTML('afterend',
    '<nav class="sk-serit" id="skSerit" aria-label="Panel sekmeleri"><div class="container sk-ana">' + S.map(function (s) {
      return '<a href="#/' + s[2][0][0] + '" data-sk="' + s[0] + '"><svg class="ed-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[s[0]] + '</svg><span>' + s[1] + '</span></a>';
    }).join('') + '</div></nav><nav class="sk-alt" id="skAlt" aria-label="Alt sekmeler" hidden></nav>');
  function rozet(n) { return n ? '<b class="ed-count" aria-label="' + n + ' yeni">' + (n > 99 ? '99+' : n) + '</b>' : ''; }
  function sayi(v) {
    if (v) sayilar = v;
    var g = document.querySelector('[data-sk="gelen"]'), e = g.querySelector('.ed-count'); if (e) e.remove();
    g.insertAdjacentHTML('beforeend', rozet(sayilar.onay + sayilar.mesajlar));
    document.querySelectorAll('#skAlt [data-say]').forEach(function (a) {
      var b = a.querySelector('.ed-count'); if (b) b.remove();
      a.insertAdjacentHTML('beforeend', rozet(sayilar[a.getAttribute('data-say')]));
    });
  }
  function ac() {
    var yol = yolBu(), s = altBul(yol), alt = $('skAlt'), h = document.documentElement;
    document.querySelectorAll('[data-sk]').forEach(function (a) {
      if (s && a.getAttribute('data-sk') === s[0]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    alt.hidden = !s || s[2].length < 2;
    alt.innerHTML = alt.hidden ? '' : '<div class="container">' + s[2].map(function (x) {
      return '<a href="#/' + x[0] + '"' + (x[0] === yol ? ' aria-current="page"' : '') + (x[0] in sayilar ? ' data-say="' + x[0] + '"' : '') + '>' + x[1] + '</a>';
    }).join('') + '</div>';
    h.setAttribute('data-sekme', s ? s[0] : '');       // "Ekle" düğmesi yalnız İçerik'te (duzen.css)
    h.setAttribute('data-alt', yol.replace('/', '-'));
    sayi();
  }

  /* ---------------- panelin kendi sayfaları ---------------- */
  function kutu(ad, ic) { return { page: ad, html: '<h1 class="sk-gizli">' + esc(baslik()) + '</h1>' + ic }; }
  function baslik() { var y = yolBu(), s = altBul(y), a = s && s[2].filter(function (x) { return x[0] === y; })[0]; return s ? s[1].replace(/<\/?i>/g, '') + (a && a[1] ? ': ' + a[1] : '') : 'Yönetim'; }
  function bolum(ic) { return '<section class="sk-sayfa"><div class="container">' + ic + '</div></section>'; }

  function satirlar(l) {
    return '<ul class="facts">' + l.map(function (x) { return '<li><span>' + esc(x[0]) + '</span>' + (x[1] ? esc(x[1]) : '<em class="muted">Yazılmamış</em>') + '</li>'; }).join('') + '</ul>';
  }
  function kart(g, ad, ic, yazi) {
    return '<div class="box box-pad sk-kart"><div class="sk-kart-bas"><h2>' + ad + '</h2><button type="button" class="ed-btn" data-act="dernek" data-g="' + g + '">' + P.icon('edit') + (yazi || 'Düzenle') + '</button></div>' + ic + '</div>';
  }
  function isimler(t) {
    var l = String(t || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    return l.length ? '<ol class="kurul">' + l.map(function (x) {
      var m = /^(.*?)\s+[-–—:]\s+(.+)$/.exec(x);
      return '<li><b>' + esc(m ? m[1] : x) + '</b>' + (m ? '<span>' + esc(m[2]) + '</span>' : '') + '</li>';
    }).join('') + '</ol>' : '<p class="muted" style="margin:0">Henüz isim yazılmamış; sitede görünmüyor.</p>';
  }
  function dernek(alt) {
    var d = P.veri().dernek || {};
    if (alt === 'kurullar') return kart('kurullar', 'Dernek kurulları', '<div class="sk-iki"><div><h3>Yönetim kurulu</h3>' + isimler(d.yonetim_kurulu) + '</div><div><h3>Denetim kurulu</h3>' + isimler(d.denetim_kurulu) + '</div></div>');
    if (alt === 'kasa') {
      var var_ = d.kasa || d.gelir || d.gider, tl = function (x) { return x ? x + ' ₺' : ''; };
      return kart('kasa', 'Kasa durumu', var_ ? satirlar([['Ay', d.kasa_donem], ['Gelir', tl(d.gelir)], ['Gider', tl(d.gider)], ['Kasadaki para', tl(d.kasa)]]) :
        '<p class="muted" style="margin:0">Kasa bilgisi girilmemiş; sitede bu kutu görünmüyor. Girince Hakkımızda sayfasında çıkar.</p>', var_ ? 'Düzenle' : 'Bilgi gir');
    }
    return kart('kisiler', 'Dernek bilgileri', satirlar(P.dernek.kisiler.fields.map(function (f) { return [f.label, d[f.name]]; }))) +
      kart('hakkimizda', 'Hakkımızda yazısı', String(d.hakkimizda || '').split(/\n\s*\n/).filter(Boolean).map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') || '<p class="muted">Henüz yazı yok.</p>') +
      kart('canli', 'Köyden canlı görüntü', satirlar([['Yayın adresi', d.canli_yayin], ['Yanındaki not', d.canli_not]]));
  }

  // Oyunlara giriş (Serhat, 1 Ocak 2027: "yönetici panelinden oyuna da girilebilsin"). Oyunlar sitede, yeni sayfada açılır; panel açık kalır.
  function oyna() {
    function logo(yer, ad, resim) {
      return '<a href="../' + yer + '/" target="_blank" rel="noopener"><img src="../images/' + resim + '-360.webp" width="180" height="180" alt="" decoding="async"><span>' + ad + '</span></a>';
    }
    return '<div class="box box-pad sk-oyna"><h2>Oyun Odası</h2><p>Okey, 101, tavla, batak, king, pişti, briç ve sohbet.</p>' +
      '<a class="btn" href="../oyun/" target="_blank" rel="noopener">Oyun Odası\'na gir</a>' +
      '<div class="sk-oyna-3d">' + logo('strike', 'Çeşnigir Strike', 'cesnigir-strike') + logo('toros', 'Toros Sürüşü', 'toros-surusu') + logo('av', 'Av Partisi', 'koprukoy-av-partisi') + '</div>' +
      '<p class="small muted">Oyun yeni sayfada açılır, panel açık kalır. Masaya ilk oturuşta herkes gibi bir oyuncu adı seçersiniz.</p></div>';
  }

  function sayfa(page, p) {
    if (OYUN[page]) page = oyunAlt(page, p[1]).replace('oyun/', '');   // oyun | sohbet | masalar | oynayanlar
    page = YENI[page] || page;
    if (page === '') return kutu('', '<section class="sk-sayfa"><div data-slot="ozet"></div></section>');
    if (page === 'bildirim') return kutu('bildirim', bolum('<div id="bilYonetim"></div>'));
    if (page === 'ziyaretci') return kutu('ziyaretci', '<section class="sk-sayfa"><div data-slot="trafik"></div></section>');
    if (page === 'onay') return kutu('onay', '<section class="sk-sayfa"><div data-slot="haber"></div><div data-slot="pend"></div>' +
      '<div class="container" id="edOnayBos" hidden><div class="box empty"><b>Onay bekleyen yok</b>Köylülerin gönderdiği yazı, fotoğraf, etkinlik ve işletmeler ile kararsız kalınan bölge haberleri burada çıkar.</div></div></section>');
    if (page === 'mesajlar') return kutu('mesajlar', bolum('<div data-slot="mesaj"></div><div id="uyeYonetim"><p class="muted">Üye mesajları yükleniyor…</p></div>'));
    if (page === 'oyun') return kutu('oyun', bolum(oyna()));
    if (page === 'sohbet') return kutu('sohbet', bolum('<div id="kahveKutu" hidden></div>'));
    if (page === 'masalar') return kutu('masalar', bolum('<div id="edMasalar" class="ed-tr"></div>'));
    if (page === 'oynayanlar') return kutu('oynayanlar', bolum('<div id="edOyun" class="ed-tr"></div>'));   // ikisini de trafik.js doldurur
    if (page === 'uye') return kutu('uye', bolum('<div id="uyeYonetim"><p class="muted">Üyeler yükleniyor…</p></div>'));
    if (page === 'dernek') return kutu('dernek', bolum(dernek(p[1] || '')));
    if (SITEDE[page]) return kutu('sitede', bolum('<div class="box box-pad"><h2>' + SITEDE[page] + '</h2><p>Bu sayfada panelden değiştirilecek bir şey yok, o yüzden sekmelerde de yer almıyor.</p>' +
      '<a class="btn" href="../' + esc(location.hash) + '" target="_blank" rel="noopener">Sitede aç</a></div>'));
    return null;   // liste ve ayrıntı sayfaları: app.js
  }

  window.CD_SEKME = { sayfa: sayfa, ac: ac, sayi: sayi };
})();
