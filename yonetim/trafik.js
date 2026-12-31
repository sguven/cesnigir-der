/* Yönetim paneli · "Ziyaretçi trafiği" kutusu (Masa > Ziyaretçi) ve Oyun Odası sekmesinin "Masalar" ile "Oynayanlar" sayfaları.
   Yalnız gerçekten elde edilebilen sayıları gösterir; alınamayan bilginin yerine nedenini yazar, tahmin ya da uydurma sayı koymaz.
   Kaynaklar:
   - Şu an sitede / Oyun Odası sohbetinde: Supabase Realtime "presence" (sitenin altındaki "Şu an sitede X kişi" ile aynı oda).
     Panel odaya yalnız bakar, kendini saymaz (track göndermez). Hiçbir şey saklanmaz.
   - Bugün / son 7 gün / son 30 gün / toplam ziyaretçi ve en çok bakılan bölümler, duyurular: GoatCounter'ın herkese açık sayaç
     adresi (https://cesnifirder.goatcounter.com/counter/…json). Anahtar ya da şifre gerekmez; GoatCounter ayarlarında
     "Allow adding visitor counts on your website" açık olduğu için çalışır (sitenin altındaki "Toplam ziyaretçi" de bunu kullanır).
     GoatCounter bu sayıları 4 saate kadar bekletir; "bugün" sayısı geriden gelebilir.
     Sayaç adresi hangi sayfaların olduğunu listelemez; bu yüzden bölümler aşağıdaki BOLUMLER listesinden, duyurular
     data/duyurular.json'daki son kayıtlardan tek tek sorulur.
   - Bildirim alan telefon: supabase/functions/bildirim "sayi" (yalnız sayı döner). */
(function () {
  'use strict';
  var C = window.CD;
  if (!C || !window.fetch) return;
  var GC = 'https://cesnifirder.goatcounter.com/counter/';
  var GC_PANO = 'https://cesnifirder.goatcounter.com';
  var CANLI = /(^|\.)cesnigirder\.org$/.test(location.hostname);
  var BIL_URL = C.MEYDAN.url.replace(/\/rest\/v1$/, '') + '/functions/v1/bildirim';
  var SAKLA = 'cd-trafik-v1', SURE = 20 * 60 * 1000;   // GoatCounter sonuçları 20 dakika bu telefonda tutulur (her açılışta 50 istek atılmasın)

  // Sayaçta her sayfa açılış adresiyle kayıtlı (app.js: pathname + #/…). Bir bölümün birden çok adresi toplanır.
  var BOLUMLER = [
    ['Ana Sayfa', ['/', '/#/']],
    ['Duyurular (liste)', ['/#/duyurular', '/duyurular/']],
    ['Etkinlikler', ['/#/etkinlikler', '/etkinlikler/']],
    ['Sizden Gelenler', ['/#/meydan', '/#/meydan/yaz', '/#/meydan/buyuklerimiz']],
    ['Oyun Odası', ['/#/oyun', '/#/okey', '/#/kahve', '/#/oyun/sohbet', '/#/sohbet']],
    ['Galeri', ['/#/fotograflar', '/fotograflar/', '/#/fotograflar/koy', '/#/fotograflar/dernek', '/#/fotograflar/video']],
    ['Market', ['/#/pazar']],
    ['Esnaf Rehberi', ['/#/rehber']],
    ['Gezilecek Yerler', ['/#/gezilecek-yerler', '/gezilecek-yerler/', '/#/gezilecek-yerler/en', '/#/gezi']],
    ['Tarihimiz', ['/#/tarihimiz', '/tarihimiz/', '/#/tarihimiz/en', '/#/tarihce', '/#/koyumuz']],
    ['Hakkımızda / Bize Ulaşın', ['/#/hakkimizda', '/hakkimizda/', '/#/bize-ulasin', '/#/iletisim']],
    ['Köyü 3D gezin', ['/3d/', '/3d/index.html']],
    ['Arama', ['/#/ara']],
    ['Telefona ekle', ['/#/telefona-ekle']]
  ];
  var DUYURU_SAYI = 20;   // son eklenen bu kadar duyuru sorulur

  var veri = null;          // GoatCounter + bildirim sonuçları
  var yukleniyor = null;
  var canli = { sitede: null, kahve: null, durum: 'bekliyor' };
  var acikSayfa = '';

  function esc(s) { return C.esc(String(s == null ? '' : s)); }
  function sayi(n) { return Number(n).toLocaleString('tr-TR'); }
  function $(id) { return document.getElementById(id); }
  function bugun() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  }

  /* ---------- GoatCounter ---------- */
  // Sonuç: sayı; adres sayaçta hiç yoksa 0 (GoatCounter 404 döner); bağlantı/izin sorunu varsa null
  function gcSor(yol, bas) {
    var url = GC + (yol === 'TOTAL' ? 'TOTAL' : encodeURIComponent(yol)) + '.json' + (bas ? '?start=' + bas : '');
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return 0;
      if (!r.ok) return null;
      return r.json().then(function (j) {
        var n = parseInt(String(j && j.count != null ? j.count : '').replace(/\D/g, ''), 10);
        return isNaN(n) ? null : n;
      });
    }).catch(function () { return null; });
  }
  // aynı anda en çok 6 istek
  function sirayla(isler) {
    var sonuc = new Array(isler.length), i = 0;
    function isci() {
      if (i >= isler.length) return Promise.resolve();
      var k = i++;
      return isler[k]().then(function (v) { sonuc[k] = v; return isci(); });
    }
    var iscler = [];
    for (var j = 0; j < Math.min(6, isler.length); j++) iscler.push(isci());
    return Promise.all(iscler).then(function () { return sonuc; });
  }
  function topla(liste) {   // null'lar: o adres sorulamadı
    var tam = 0, iyi = 0;
    liste.forEach(function (v) { if (v != null) { tam += v; iyi++; } });
    return iyi ? tam : null;
  }

  function duyurulariAl() {
    return fetch('../data/duyurular.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : []; })
      .then(function (d) {
        d = C.arr(d).filter(function (p) { return p && p.baslik; });
        d.sort(function (a, b) { return String(C.normIso(b.tarih) || '').localeCompare(String(C.normIso(a.tarih) || '')); });
        return d.slice(0, DUYURU_SAYI);
      }).catch(function () { return []; });
  }

  function bildirimSay() {
    return fetch(BIL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.MEYDAN.key }, body: JSON.stringify({ islem: 'sayi' }), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && typeof j.sayi === 'number' ? j.sayi : null; })
      .catch(function () { return null; });
  }

  function yukle(zorla) {
    if (yukleniyor) return yukleniyor;
    if (!zorla && !veri) {
      try {
        var s = JSON.parse(sessionStorage.getItem(SAKLA) || 'null');
        if (s && s.t && Date.now() - s.t < SURE && s.gun === bugun()) { veri = s; }
      } catch (e) { /* yok say */ }
    }
    if (!zorla && veri && Date.now() - veri.t < SURE) return Promise.resolve(veri);
    var gun = bugun();
    yukleniyor = Promise.all([
      sirayla([
        function () { return gcSor('TOTAL', gun); },
        function () { return gcSor('TOTAL', 'week'); },
        function () { return gcSor('TOTAL', 'month'); },
        function () { return gcSor('TOTAL', ''); }
      ]),
      bildirimSay(),
      duyurulariAl()
    ]).then(function (r) {
      var top = r[0], duy = r[2];
      var v = { t: Date.now(), gun: gun, bugun: top[0], hafta: top[1], ay: top[2], toplam: top[3], bildirim: r[1], bolum: null, duyuru: null };
      // GoatCounter her adresi ayrı ayrı 4 saate kadar bekletir; "toplam" eski kalıp "son 30 gün"den küçük görünebilir (5 Ara 2026'da oldu: 3.580 < 3.642).
      // Toplam hiçbir zaman dönem sayılarından küçük olamayacağı için en büyüğü alınır.
      if (v.toplam != null) v.toplam = Math.max(v.toplam, v.ay || 0, v.hafta || 0, v.bugun || 0);
      if (v.toplam == null) return v;   // sayaç hiç yanıt vermiyor: sayfa sayfa sormaya gerek yok
      var isler = [], yer = [];
      BOLUMLER.forEach(function (b, bi) { b[1].forEach(function (y) { yer.push(['b', bi]); isler.push(function () { return gcSor(y, 'month'); }); }); });
      duy.forEach(function (p, di) { yer.push(['d', di]); isler.push(function () { return gcSor('/#/duyuru/' + C.shareId('d', p), 'month'); }); });
      return sirayla(isler).then(function (s) {
        var bt = BOLUMLER.map(function () { return []; }), dt = duy.map(function () { return []; });
        s.forEach(function (n, k) { (yer[k][0] === 'b' ? bt : dt)[yer[k][1]].push(n); });
        var bol = BOLUMLER.map(function (b, i) { return { ad: b[0], n: topla(bt[i]) }; });
        var du = duy.map(function (p, i) { return { ad: p.baslik, id: C.shareId('d', p), n: topla(dt[i]) }; });
        if (bol.some(function (x) { return x.n != null; })) v.bolum = bol.filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; });
        if (du.some(function (x) { return x.n != null; })) v.duyuru = du.filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
        return v;
      });
    }).then(function (v) {
      veri = v; yukleniyor = null;
      if (v.toplam != null) { try { sessionStorage.setItem(SAKLA, JSON.stringify(v)); } catch (e) { /* yok say */ } }
      return v;
    }, function () { yukleniyor = null; return veri; });
    return yukleniyor;
  }

  /* ---------- Oyun Odası günlük sayacı (araclar/supabase-oyun-sayac.sql: oyun_sayac) ----------
     Her gün kaç farklı gerçek kişi, hangi oyunda oynadı (bot yok; isim/IP saklanmaz). Sayı anında güncellenir. */
  var OYUN_AD = { duz: 'Okey', '101': '101 Okey', tavla: 'Tavla', batak: 'Batak', king: 'King', pisti: 'Pişti', bric: 'Briç', strike: 'Çeşnigir Strike', toros: 'Toros Sürüşü' };
  var oyun = null;   // { gunler: [...] } | { hata: 'kurulmadi' | 'baglanti' }
  function oyunYukle() {
    var P = window.CD_PANEL;
    return C.sb('/rpc/oyun_sayac', { method: 'POST', body: { anahtar: P && P.getKey ? P.getKey() : '' } })
      .then(function (j) { oyun = j && Array.isArray(j.gunler) ? j : { hata: 'baglanti' }; },
        function (e) { oyun = { hata: e && e.status === 404 ? 'kurulmadi' : 'baglanti' }; });
  }
  function bas(ad) { return '<div class="ed-tr-bas"><h2>' + ad + '</h2><button type="button" class="ed-btn" data-oyun-yenile>Yenile</button></div>'; }
  function oyunCiz() { var k = $('edOyun'); if (k) k.innerHTML = oyunHtml(); }

  /* ---------- Açık masalar (okey_lobi: sitedeki lobi ile aynı liste; son 10 dakikada hareket olan ve gerçek kişi oturan masalar) ----------
     Yalnız gösterir: masayı kapatan bir işlem yok, boş kalan masa kendiliğinden silinir (okey_ac). Eller burada da görünmez. */
  var masalar = null;   // [...] | 'hata'
  function masaYukle() {
    return C.sb('/rpc/okey_lobi', { method: 'POST', body: {} })
      .then(function (l) { masalar = Array.isArray(l) ? l : 'hata'; }, function () { masalar = 'hata'; }).then(masaCiz);
  }
  function masaCiz() {
    var k = $('edMasalar'); if (!k) return;
    var h = bas('Açık masalar' + (masalar && masalar !== 'hata' && masalar.length ? ' (' + masalar.length + ')' : ''));
    if (!masalar) h += '<p class="muted">Masalar yükleniyor…</p>';
    else if (masalar === 'hata') h += '<p class="ed-tr-uyari">Masalar şu an alınamadı. "Yenile"ye dokunun.</p>';
    else if (!masalar.length) h += '<p>Şu an oynanan masa yok.</p>';
    else h += '<ul class="ed-oy-liste ed-masa">' + masalar.map(function (m) {
      var kisi = C.arr(m.koltuk).filter(Boolean), insan = kisi.filter(function (x) { return !x.bot; }), bot = kisi.length - insan.length;
      return '<li><span>' + esc(OYUN_AD[m.tur] || m.tur) + ', masa ' + (+m.no) + '<small>' + insan.map(function (x) { return esc(x.ad); }).join(', ') +
        (bot ? ' ve ' + bot + ' bilgisayar oyuncusu' : '') + '</small></span><b>' + (m.oyunda ? 'Oynanıyor' : 'Bekliyor') + '</b><a class="ed-btn" href="../oyun/?masa=' + (+m.no) + '" target="_blank" rel="noopener">Masaya git</a></li>';
    }).join('') + '</ul>';
    k.innerHTML = h + '<p class="small muted ed-tr-not">Son 10 dakikada oynanan masalar görünür; boş kalan masa kendiliğinden kapanır. Oyun başlamadıysa ve boş yer varsa "Masaya git" sizi oraya oturtur. Masada kötü yazan olursa mesajı <a href="#/oyun/sohbet">Sohbet</a> sayfasında masa numarasıyla çıkar; oradan silin, susturun ya da engelleyin.</p>';
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('[data-oyun-yenile]')) return;
    if (acikSayfa === 'masalar') { masalar = null; masaCiz(); masaYukle(); }
    else { oyun = null; oyunCiz(); oyunYukle().then(oyunCiz); }
  });

  function gunAd(iso, i) {
    if (i === 0) return 'Bugün';
    if (i === 1) return 'Dün';
    var p = String(iso).split('-');
    try { return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' }); }
    catch (e) { return iso; }
  }
  function turYazi(t) {
    return Object.keys(t || {}).sort(function (a, b) { return t[b] - t[a]; })
      .map(function (k) { return esc(OYUN_AD[k] || k) + ' ' + sayi(t[k]); }).join(' · ');
  }
  function oyunHtml() {
    var h = bas('Kaç kişi oynadı');
    if (!oyun) return h + '<p class="small muted">Yükleniyor…</p>';
    if (oyun.hata === 'kurulmadi') return h + '<p class="small muted">Oyun sayacı henüz kurulmadı.</p>';
    if (oyun.hata) return h + '<p class="small muted">Oyun sayıları şu an alınamadı. "Yenile"ye dokunun.</p>';
    var g = oyun.gunler, b = g[0] || { kisi: 0, tur: {} };
    h += '<div class="ed-tr-kartlar ed-oy-kartlar">' + kutuKart('Bugün oynayan', b.kisi) + '</div>';
    if (b.kisi) h += '<p class="ed-oy-tur">' + turYazi(b.tur) + '</p>';
    h += '<ul class="ed-oy-liste">' + g.slice(1).map(function (x, i) {
      return '<li><span>' + esc(gunAd(x.gun, i + 1)) + (x.kisi ? '<small>' + turYazi(x.tur) + '</small>' : '') + '</span><b>' + sayi(x.kisi) + ' kişi</b></li>';
    }).join('') + '</ul>' +
      '<p class="small muted ed-tr-not">Botlar sayılmaz. Bir kişi gün içinde birkaç oyun oynadıysa her oyunda ayrı sayılır. Masalarda oynayan toplamda bir kez sayılır; Çeşnigir Strike ve Toros Sürüşü oyuna giren cihazı sayar, aynı kişi masada da oynadıysa toplamda iki kez görünebilir. ' +
      'Yöneticiler oynadıysa onlar da sayılır. İsim, IP saklanmaz.</p>';
    return h;
  }

  /* ---------- Hangi şehirlerden (araclar/supabase-ziyaret-konum.sql: konum_sayac; Edge Function "ziyaret") ----------
     Her tarayıcı günde en çok bir kez sayılır. İl, IP adresinden yaklaşık bulunur (DB-IP); IP saklanmaz, yalnız toplam sayı tutulur. */
  var konum = null, konumSure = 'b';   // { b, h, ... } | { hata }; 'b' bugün, 'h' son 7 gün
  function konumYukle() {
    var P = window.CD_PANEL;
    return C.sb('/rpc/konum_sayac', { method: 'POST', body: { anahtar: P && P.getKey ? P.getKey() : '' } })
      .then(function (j) { konum = j && Array.isArray(j.b) ? j : { hata: 'baglanti' }; },
        function (e) { konum = { hata: e && e.status === 404 ? 'kurulmadi' : 'baglanti' }; });
  }
  function konumAd(x) {
    if (x.tur === 'il') return x.ad;
    if (x.tur === 'tr') return 'Türkiye (il belli değil)';
    return 'Bilinmiyor';
  }
  function konumHtml() {
    var h = '<h3 class="ed-tr-h3">Hangi şehirlerden giriliyor</h3>';
    if (!konum) return h + '<p class="small muted">Yükleniyor…</p>';
    if (konum.hata === 'kurulmadi') return h + '<p class="small muted">Şehir sayacı henüz kurulmadı.</p>';
    if (konum.hata) return h + '<p class="small muted">Şehir sayıları şu an alınamadı. "Yenile"ye dokunun.</p>';
    var hafta = konumSure === 'h', satir = hafta ? konum.h : konum.b, top = hafta ? konum.h_toplam : konum.b_toplam;
    // Yurt dışı panelde gösterilmez (Serhat, 8 Ara 2026): satırı da toplamdan da düşülür. Veri silinmez.
    satir = (satir || []).filter(function (x) { if (x.tur !== 'ulke') return true; top -= +x.sayi || 0; return false; });
    top = Math.max(0, top);
    h += '<div class="ed-kn-sec" role="group" aria-label="Zaman">' +
      '<button type="button" class="ed-btn' + (hafta ? '' : ' secili') + '" data-kn="b" aria-pressed="' + !hafta + '">Bugün</button>' +
      '<button type="button" class="ed-btn' + (hafta ? ' secili' : '') + '" data-kn="h" aria-pressed="' + hafta + '">Son 7 gün</button></div>';
    if (!top) return h + '<p class="small muted">' + (hafta ? 'Son 7 günde' : 'Bugün') + ' henüz kayıt yok. Sayaç kurulduğu günden itibaren sayar.</p>' + konumNot();
    var enCok = satir.length ? satir[0].sayi : 1;
    h += '<p class="small muted" style="margin:6px 0">' + (hafta ? 'Son 7 günde' : 'Bugün') + ' toplam <b>' + sayi(top) + '</b> kişi' + (hafta ? ' (günlük sayıların toplamı: aynı kişi farklı günlerde girdiyse her gün sayılır)' : '') + '</p>' +
      '<ol class="ed-kn-liste">' + satir.map(function (x) {
        var m = +x.mobil || 0, yuzde = Math.max(4, Math.round(x.sayi / enCok * 100));
        return '<li><span class="ed-kn-ad">' + esc(konumAd(x)) +
          (x.tur === 'il' && m ? '<small>' + (m === x.sayi ? 'hepsi mobil hattan (il yaklaşık)' : 'mobil hattan: ' + sayi(m) + ' (il yaklaşık)') + '</small>' : '') +
          '</span><b>' + sayi(x.sayi) + '</b><i style="width:' + yuzde + '%" aria-hidden="true"></i></li>';
      }).join('') + '</ol>';
    return h + konumNot();
  }
  function konumNot() {
    return '<p class="small muted ed-tr-not">Her telefon/bilgisayar günde bir kez sayılır. İl, internet adresinden yaklaşık bulunur: ev ve iş internetinde ' +
      'genelde doğrudur; mobil hatta (Turkcell, Vodafone, Türk Telekom mobil) çoğu zaman operatörün bölge merkezi görünür ' +
      '(Keskin\'deki biri "Ankara" görünebilir). Yönetim panelini açan cihazlar sayılmaz; yurt dışından girenler burada gösterilmez. IP, isim saklanmaz. ' +
      '<a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB-IP</a></p>';
  }

  /* ---------- Şu an sitede (Realtime presence, yalnız izleme) ---------- */
  var ws = null, sira = 0, nabiz = 0, tekrar = 0, deneme = 0, odalar = {};
  var KONULAR = { sitede: 'realtime:' + (CANLI ? 'sitede' : 'sitede-deneme'), kahve: 'realtime:kahve' };
  function gonder(w, konu, olay, yuk, katil) {
    var ref = String(++sira);
    try { w.send(JSON.stringify({ topic: konu, event: olay, payload: yuk, ref: ref, join_ref: katil || null })); } catch (e) {}
    return ref;
  }
  function say(o) { return Object.keys(o).length; }
  function ekle(kisiler, liste) {
    Object.keys(liste || {}).forEach(function (k) {
      var r = kisiler[k] || (kisiler[k] = {});
      ((liste[k] || {}).metas || []).forEach(function (m) { r[m.phx_ref] = 1; });
    });
  }
  function cikar(kisiler, liste) {
    Object.keys(liste || {}).forEach(function (k) {
      var r = kisiler[k];
      if (!r) return;
      ((liste[k] || {}).metas || []).forEach(function (m) { delete r[m.phx_ref]; });
      if (!Object.keys(r).length) delete kisiler[k];
    });
  }
  function canliGuncelle() {
    canli.sitede = odalar.sitede && odalar.sitede.hazir ? say(odalar.sitede.kisiler) : null;
    canli.kahve = odalar.kahve && odalar.kahve.hazir ? say(odalar.kahve.kisiler) : null;
    var el = $('edTrCanli');
    if (el) el.innerHTML = canliHtml();
  }
  function kapat() {
    clearTimeout(tekrar); clearInterval(nabiz);
    var w = ws; ws = null; odalar = {};
    if (w) { w.onclose = w.onmessage = w.onerror = null; try { w.close(); } catch (e) {} }
  }
  function bagla() {
    if (ws || document.hidden || acikSayfa !== 'ziyaretci' || !window.WebSocket) return;
    var w, adres = C.MEYDAN.url.replace(/^http/, 'ws').replace('/rest/v1', '/realtime/v1/websocket') + '?apikey=' + C.MEYDAN.key + '&vsn=1.0.0';
    try { w = new WebSocket(adres); } catch (e) { canli.durum = 'hata'; canliGuncelle(); return; }
    ws = w; odalar = {};
    w.onopen = function () {
      Object.keys(KONULAR).forEach(function (ad) {
        var konu = KONULAR[ad], oda = odalar[ad] = { konu: konu, kisiler: {}, hazir: false };
        // presence açık ama "track" yok: odadakileri görürüz, kendimiz sayılmayız
        oda.katil = gonder(w, konu, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: 'panel-' + Math.random().toString(36).slice(2, 10), enabled: true }, postgres_changes: [], private: false } });
      });
      nabiz = setInterval(function () { gonder(w, 'phoenix', 'heartbeat', {}); }, 25000);
    };
    w.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (!m) return;
      var oda = null;
      Object.keys(odalar).forEach(function (ad) { if (odalar[ad].konu === m.topic) oda = odalar[ad]; });
      if (!oda) return;
      var y = m.payload || {};
      if (m.event === 'phx_reply' && m.ref === oda.katil) {
        if (y.status === 'ok') { deneme = 0; oda.hazir = true; canli.durum = 'tamam'; } else { oda.hazir = false; canli.durum = 'hata'; }
      }
      else if (m.event === 'presence_state') { oda.kisiler = {}; ekle(oda.kisiler, y); oda.hazir = true; }
      else if (m.event === 'presence_diff') { ekle(oda.kisiler, y.joins); cikar(oda.kisiler, y.leaves); }
      else return;
      canliGuncelle();
    };
    w.onclose = function () {
      if (ws !== w) return;
      kapat(); canli.durum = 'koptu'; canliGuncelle();
      if (!document.hidden && deneme < 3) tekrar = setTimeout(bagla, [5000, 20000, 60000][deneme++]);
    };
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) kapat(); else if (acikSayfa === 'ziyaretci') { deneme = 0; clearTimeout(tekrar); tekrar = setTimeout(bagla, 500); }
  });
  window.addEventListener('pagehide', kapat);

  /* ---------- kutu ---------- */
  function canliHtml() {
    if (canli.sitede == null) {
      var neden = canli.durum === 'hata' ? 'Canlı sayı alınamadı (Supabase bağlantısı kurulamadı).' :
        canli.durum === 'koptu' ? 'Canlı bağlantı koptu, yeniden deneniyor…' : 'Canlı sayı bağlanıyor…';
      return '<p class="ed-tr-canli"><span class="ed-tr-nokta gri" aria-hidden="true"></span>' + neden + '</p>';
    }
    return '<p class="ed-tr-canli"><span class="ed-tr-nokta" aria-hidden="true"></span>Şu an sitede: <b>' + sayi(canli.sitede) + ' kişi</b></p>' +
      (canli.kahve ? '<p class="small muted" style="margin:2px 0 0 22px">Bunlardan ' + sayi(canli.kahve) + ' kişi Oyun Odası sohbetinde</p>' : '') +
      (!CANLI ? '<p class="small muted" style="margin:2px 0 0 22px">(Deneme adresindesiniz: gerçek site sayılmıyor.)</p>' : '');
  }
  function kutuKart(baslik, n) {
    return '<div class="ed-tr-kart"><b>' + (n == null ? '–' : sayi(n)) + '</b><span>' + baslik + '</span></div>';
  }
  function liste(baslik, satirlar, bag) {
    if (!satirlar || !satirlar.length) return '';
    return '<h3 class="ed-tr-h3">' + baslik + '</h3><ol class="ed-tr-liste">' + satirlar.map(function (x) {
      var ad = bag && x.id ? '<a href="#/duyuru/' + esc(x.id) + '">' + esc(x.ad) + '</a>' : esc(x.ad);
      return '<li><span>' + ad + '</span><b>' + sayi(x.n) + '</b></li>';
    }).join('') + '</ol>';
  }
  function kutuHtml() {
    var v = veri, h = '<div class="ed-tr" id="edTrafik"><div class="ed-tr-bas"><h2>Ziyaretçi trafiği</h2>' +
      '<button type="button" class="ed-btn" id="edTrYenile"' + (yukleniyor ? ' disabled' : '') + '>' + (yukleniyor ? 'Yükleniyor…' : 'Yenile') + '</button></div>' +
      '<div id="edTrCanli">' + canliHtml() + '</div>';
    if (!v) {
      h += '<p class="muted">Sayılar yükleniyor…</p>';
    } else {
      if (v.toplam == null) {
        h += '<p class="ed-tr-uyari">Ziyaretçi sayıları şu an alınamadı: GoatCounter sayacı yanıt vermedi (internet bağlantısı ya da GoatCounter\'da bir sorun olabilir). Biraz sonra "Yenile"ye dokunun.</p>';
      } else {
        h += '<p class="ed-tr-alt">Siteye gelen kişi sayısı</p><div class="ed-tr-kartlar">' +
          kutuKart('Bugün', v.bugun) + kutuKart('Son 7 gün', v.hafta) + kutuKart('Son 30 gün', v.ay) + kutuKart('Toplam', v.toplam) + '</div>';
        if (v.bolum) h += liste('Son 30 günde en çok bakılan bölümler', v.bolum.slice(0, 8));
        else h += '<p class="small muted">Bölüm bölüm sayılar alınamadı.</p>';
        if (v.duyuru && v.duyuru.length) h += liste('Son 30 günde en çok okunan duyurular', v.duyuru, true);
      }
      h += '<p class="ed-tr-bil">' + (v.bildirim == null ? 'Bildirim alan cihaz sayısı alınamadı.' : 'Bildirim alan cihaz (telefon, tablet): <b>' + sayi(v.bildirim) + '</b>') + '</p>' +
        '<p class="small muted ed-tr-not">Ziyaret sayıları GoatCounter\'dan gelir ve 4 saate kadar geç güncellenir. ' +
        'Sayfa sayıları, sayfanın açıldığı adrese göre toplanır. Yönetim paneli sayılmaz. ' +
        'Daha ayrıntılı istatistik (hangi ülkeden, hangi telefondan, nereden gelmiş): <a href="' + GC_PANO + '" target="_blank" rel="noopener">GoatCounter</a> (giriş ister).' +
        (v.t ? ' · Son güncelleme ' + new Date(v.t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : '') + '</p>';
    }
    return h + '<div id="edKonum">' + konumHtml() + '</div></div>';
  }
  function ciz() {
    if (acikSayfa !== 'ziyaretci') return;
    var main = $('icerik'); if (!main) return;
    var eski = $('edTrafikWrap'); if (eski) eski.remove();
    var t = document.createElement('div');
    t.className = 'container'; t.id = 'edTrafikWrap'; t.style.paddingTop = '18px';
    t.innerHTML = kutuHtml();
    var sl = window.CD_PANEL && window.CD_PANEL.slot && window.CD_PANEL.slot('trafik');   // onay bekleyenlerin altında
    if (sl) sl.appendChild(t); else main.insertBefore(t, main.firstChild);
    var b = $('edTrYenile');
    if (b) b.onclick = function () { konum = null; konumYukle().then(ciz); yukle(true).then(ciz); ciz(); };
    var kn = $('edKonum');
    if (kn) kn.onclick = function (e) {
      var d = e.target.closest && e.target.closest('[data-kn]');
      if (!d) return;
      konumSure = d.getAttribute('data-kn');
      kn.innerHTML = konumHtml();
    };
  }

  window.CD_TRAFIK = {
    after: function (page) {
      acikSayfa = page;
      var P = window.CD_PANEL;
      // bu cihaz yönetici cihazı: sitedeki şehir sayacı onu saymasın (çıkış yapılsa da)
      if (P && P.getKey()) try { localStorage.setItem('cd_sayma', '1'); } catch (e) { /* yok say */ }
      if (page === 'masalar' && P && P.getKey()) { masaCiz(); masaYukle(); }
      if (page === 'oynayanlar' && P && P.getKey()) { oyunCiz(); oyunYukle().then(oyunCiz); }   // anlık sayı: her açılışta sorulur (tek küçük istek)
      if (page !== 'ziyaretci' || !P || !P.getKey()) { kapat(); return; }   // giriş yapılmadıysa gösterme
      ciz();
      bagla();
      if (!veri || Date.now() - veri.t >= SURE) yukle(false).then(ciz);
      konumYukle().then(ciz);
    }
  };
})();
