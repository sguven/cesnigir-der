/* Çeşnigir-Der · site ve yönetim panelinin ortak yardımcıları */
(function () {
  'use strict';

  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var AY_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  var GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  // Duyuru türleri: ad -> rozet sınıfı
  var DUYURU_TURLERI = ['Vefat', 'Düğün', 'Nişan', 'Mevlit', 'Toplantı', 'Özel Gün', 'Duyuru', 'Haber', 'Tarihten'];
  var ETKINLIK_TURLERI = ['Düğün', 'Nişan', 'Mevlit', 'Toplantı', 'Etkinlik'];
  var PAZAR_TURLERI = ['Satılık', 'Aranıyor', 'Yardım isteği'];
  /* MARKET_GOSTER: Market bölümü ziyaretçiye açık mı? (Serhat, 8 Aralık 2026: "şimdilik kaldıralım ama silmeyelim".)
     false iken sitede Market hiç yokmuş gibi durur: menü, ana sayfa kısayolu, #/pazar ve #/ilan/… sayfaları, aramadaki ilanlar,
     Market'i anlatan duyuru (düğmesi #/pazar'a gidenler), ilan verme formu, arama motoru sayfaları ve Instagram'daki market ilanları.
     Kod, data/pazar.json, Supabase kayıtları ve yönetim panelindeki Market yönetimi olduğu gibi kalır.
     Geri açmak için true yapın, sayfalardaki app.js/ortak.js ?v= ekini artırın ve node araclar/site-sayfalari.js çalıştırın. */
  var MARKET_GOSTER = false;
  // Market'i anlatan / Market'e götüren duyuru mu? (Market kapalıyken ziyaretçiye gösterilmez)
  /* Zamanlı yayın (Serhat, 14 Aralık 2026): tarihi ileri bir gün olan duyuru o güne kadar ziyaretçiye gösterilmez,
     Instagram görevi seçmez, telefon bildirimi gitmez (supabase/functions/bildirim de aynı kuralı uygular); o gün İstanbul saatiyle
     00.00'da kendiliğinden yayına girer. Yönetim panelinde görünür. "zamanli": true olanlar yayın günü listenin en üstüne geçer.
     "yayin_saat": "14:00" verilirse o gün bu saate kadar da bekler (Serhat: oyun duyuruları sabah değil öğleden sonra çıksın). */
  function trBugun() { var d = new Date(Date.now() + 3 * 36e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function trSaat() { var d = new Date(Date.now() + 3 * 36e5); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); }
  function ileriTarihli(x) {
    var t = normIso(x && x.tarih), b = trBugun(); if (!t) return false;
    if (t !== b) return t > b;
    var s = /^(\d{1,2})[:.](\d{2})$/.exec(String(x.yayin_saat || '').trim());
    return !!s && trSaat() < pad(+s[1]) + ':' + s[2];
  }
  function marketDuyurusu(x) { return !!x && /^#\/(pazar|ilan)(\/|$)/.test(String(x.dugme_link || '')); }
  // Esnaf Rehberi (işletme kartları) türleri: işin ne olduğuna göre. Değişirse araclar/supabase-meydan.sql'deki liste de değişmeli.
  var REHBER_TURLERI = ['Otomotiv', 'Sanayi & İnşaat', 'Tarım & Hayvancılık', 'Gıda & Yeme-İçme', 'Hizmetler', 'Diğer'];
  // Eski türler (Kasım 2026'ya kadar): gönderilmiş ama henüz onaylanmamış kayıtlar bunlarla gelebilir
  var REHBER_ESKI = { 'Dükkân': 'Diğer', 'Restoran': 'Gıda & Yeme-İçme', 'Sanayi': 'Sanayi & İnşaat', 'Okul': 'Hizmetler', 'Hizmet': 'Hizmetler' };
  function rehberTur(t) { return REHBER_TURLERI.indexOf(t) >= 0 ? t : REHBER_ESKI[t] || 'Diğer'; }

  /* Esnaf Rehberi gizli arama kelimeleri (14 Ara 2026). Sitede hiçbir yerde görünmez; yalnız aramada kullanılır.
     Her satır bir iş alanı: [tetik, kelimeler, seçenekler]. İşletmenin adında, açıklamasında, türünde ya da elle yazılmış
     arama kelimelerinde (kayıttaki "anahtar" alanı) bir tetik kelime başında geçerse o satırın bütün kelimeleri kayda eklenir.
     Böylece "araba" yazan oto tamircisini, "priz" yazan elektrikçiyi, "kurbanlık" yazan besi çiftliğini bulur.
     seçenekler: tur = satır yalnız bu türdeki kayıtlara uygulanır (tür adı da tetik sayılır: "Otomotiv" türündeki her kayıt "oto" satırını alır), yok = bu kelimeler geçiyorsa satır uygulanmaz.
     Yeni bir iş alanı gelince bir satır eklemek yeterli; panelde yeni eklenen işletmeye de kendiliğinden uygulanır. */
  var ESNAF_SOZLUK = [
    ['otomotiv, oto, araç, araba, ford, binek, kamyonet', 'araba, araç, otomobil, oto, taşıt, vasıta, binek, ticari araç', {}],
    ['tamir, bakım, servis, mekanik, motor, onarım', 'oto tamir, tamirci, tamirhane, oto sanayi, sanayi, usta, bakım, servis, periyodik bakım, motor, mekanik, arıza, kaporta, boya, yedek parça, fren, balata, debriyaj, yağ değişimi, triger, egzoz, şanzıman, vites, rot', { tur: ['Otomotiv'] }],
    ['lastik', 'lastik, lastikçi, oto lastik, lastik tamiri, jant, balans, rot balans, kış lastiği, yaz lastiği, patlak', {}],
    ['oto elektrik, oto elektronik, akü, marş, dinamo', 'oto elektrikçi, oto elektrik, akü, marş, marş motoru, dinamo, şarj dinamosu, alternatör, far, elektronik, beyin, arıza tespit', {}],
    ['filtre, yedek parça', 'yedek parça, oto parça, parça, filtre, yağ filtresi, hava filtresi, mazot filtresi, polen filtresi, toptan', {}],
    ['direksiyon, torna', 'direksiyon, direksiyon kutusu, hidrolik direksiyon, torna, tornacı, talaşlı imalat, rot, ön düzen', {}],
    ['kurtarma, çekici, yol yardım', 'çekici, oto kurtarma, kurtarıcı, yol yardım, kaza, arıza, yolda kaldım, araç taşıma, acil', {}],
    ['damper, dorse, şase, körük, süspansiyon', 'damper, dorse, kamyon, tır, römork, treyler, ağır vasıta, şase, hidrolik, kaynak, imalat, süspansiyon, körük, iş makinesi, vinç', {}],
    ['konveyör, bant', 'konveyör, bant, konveyör bant, taşıma bandı, bant ekleme, vulkanize, maden, taş ocağı, kum ocağı, kırma eleme, fabrika, sanayi', {}],
    ['elektrik, elektrikçi, tesisat, aydınlatma, pano', 'elektrikçi, elektrik, elektrik tesisatı, tesisat, kablo, priz, avize, aydınlatma, lamba, led, pano, kamera, güvenlik kamerası, arıza, kaçak akım, topraklama, elektrik malzemesi, taahhüt, proje', { yok: ['oto elektrik', 'oto elektronik'] }],
    ['hırdavat, yapı malzeme, çimento, kum, bims', 'hırdavat, nalbur, nalburiye, yapı market, yapı malzemesi, inşaat malzemesi, çimento, kum, çakıl, bims, tuğla, briket, kireç, alçı, vida, çivi, el aleti, boru, hortum', {}],
    ['bungalov, prefabrik, konteyner', 'bungalov, prefabrik, konteyner, hazır ev, tiny house, hobi evi, bağ evi, yazlık, ahşap ev, kurulum', {}],
    ['dekorasyon, taahhüt', 'dekorasyon, tadilat, taahhüt, müteahhit, proje', {}],
    ['fırın, ekmek', 'fırın, ekmek, ekmekçi, fırıncı, unlu mamul, somun, francala, pide', {}],
    ['market, bakkal, köylü pazar, köylü ürün', 'market, bakkal, bakkaliye, gıda, alışveriş, köy ürünleri, köylü ürünleri, doğal ürün, yöresel ürün', {}],
    ['yufka, kadayıf, mantı, erişte, gözleme, börek, bazlama', 'yufka, kadayıf, mantı, erişte, bazlama, gözleme, börek, saç böreği, ev yapımı, el açması, hamur işi, sipariş', {}],
    ['mantar', 'mantar, kültür mantarı, mantar üretimi, sebze', {}],
    ['kurban, adak, akika, besi, tosun, düve, damızlık, küçükbaş, büyükbaş', 'kurban, kurbanlık, adak, akika, şükür kurbanı, hayvan, hayvancılık, canlı hayvan, çiftlik', {}],
    ['besi, tosun, düve, büyükbaş', 'büyükbaş, besi, besicilik, besi çiftliği, dana, tosun, düve, inek, sığır, boğa, damızlık', {}],
    ['küçükbaş, koyun, keçi, kuzu', 'küçükbaş, koyun, kuzu, keçi, koç, oğlak', {}],
    ['müzik, düğün, orkestra, organizasyon', 'müzik, orkestra, müzisyen, ses sistemi, düğün, nişan, kına, sünnet, asker eğlencesi, eğlence, organizasyon, org, saz', {}],
    ['kot, pantolon, giyim, tekstil, ihraç fazla', 'giyim, kıyafet, tekstil, kot, kot pantolon, jean, pantolon, ihraç fazlası, butik, mağaza, kadın giyim, erkek giyim', {}],
    ['kuaför, berber, sakal, tıraş', 'kuaför, berber, erkek kuaförü, saç, saç kesimi, sakal, tıraş, traş', {}],
    ['sigorta, poliçe', 'sigorta, sigortacı, sigorta acentesi, acente, poliçe, trafik sigortası, kasko, dask, konut sigortası, sağlık sigortası, hasar', {}]
  ];
  // Karşılaştırma için sade yazım: küçük harf, Türkçe harfler düz (ı→i, ş→s…), noktalama boşluk
  function sadeYaz(s) { return ' ' + slug(s).replace(/-/g, ' ') + ' '; }
  // w kelimesi metinde bir kelimenin başında, ardından yalnız Türkçe bir ek gelerek geçiyor mu?
  // "elektrik" → "elektrikçi", "araç" → "araçlar" evet; "araç" → "aracılık", "kum" → "kumanda" hayır
  var ESNAF_EK = /^(ci|cu|cilik|culuk|ciler|cular)?(ler|lar)?(i|u|a|e|in|un|si|su|ni|nu|nin|nun|sin|sun|de|da|te|ta|den|dan|ten|tan|nde|nda|nden|ndan|ye|ya|yi|yu|yla|yle|lik|luk|li|lu)?(n|nin|nun)?$/;
  function esnafGecer(metin, w) {
    var i = metin.indexOf(' ' + w);
    while (i >= 0) {
      var son = metin.indexOf(' ', i + 1 + w.length);
      if (ESNAF_EK.test(metin.slice(i + 1 + w.length, son < 0 ? metin.length : son))) return true;
      i = metin.indexOf(' ' + w, i + 1);
    }
    return false;
  }
  var sozlukHazir = null;
  function sozluk() {
    if (sozlukHazir) return sozlukHazir;
    function bol(s) { return String(s || '').split(',').map(function (w) { return sadeYaz(w).trim(); }).filter(Boolean); }
    function ham(s) { return String(s || '').split(',').map(function (w) { return w.trim(); }).filter(Boolean); }
    return (sozlukHazir = ESNAF_SOZLUK.map(function (r) { return { t: bol(r[0]), k: bol(r[1]), h: ham(r[1]).concat(ham(r[0])), tur: r[2].tur || null, yok: (r[2].yok || []).map(function (w) { return sadeYaz(w).trim(); }) }; }));
  }
  // Bir işletmenin gizli arama kelimeleri: elle yazılmış olanlar (x.anahtar) + sözlükten kendiliğinden gelenler. Sade yazımla, tekrarsız.
  // yalnizSozluk: panelde göstermek için yalnız sözlükten gelenler, asıl yazımlarıyla ("elektrikçi")
  function esnafKelimeler(x, yalnizSozluk) {
    x = x || {};
    var el = String(x.anahtar || '').split(/[,;\n]+/).map(function (w) { return sadeYaz(w).trim(); }).filter(Boolean);
    var tur = rehberTur(x.tur), metin = sadeYaz([tur, x.baslik, x.aciklama, el.join(' , ')].join(' , ')), out = el.slice(), gor = [];
    function gecer(w) { return esnafGecer(metin, w); }
    sozluk().forEach(function (g) {
      if ((g.tur && g.tur.indexOf(tur) < 0) || g.yok.some(gecer) || !g.t.some(gecer)) return;
      g.k.concat(g.t).forEach(function (w, i) {
        if (out.indexOf(w) >= 0) return;
        out.push(w);
        if (yalnizSozluk && el.indexOf(w) < 0 && gor.indexOf(g.h[i]) < 0) gor.push(g.h[i]);
      });
    });
    return yalnizSozluk ? gor : out;
  }

  function slug(s) {
    return String(s || '').toLocaleLowerCase('tr')
      .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function badgeClass(tur) {
    var s = slug(tur);
    if (s === 'yardim-istegi') s = 'yardim';
    return 'badge b-' + s;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // "2026-11-7", "2026-11-07T10:00" -> "2026-11-07"; geçersizse ''
  function normIso(s) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s == null ? '' : s).trim());
    if (!m) return '';
    var mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
    return m[1] + '-' + pad(mo) + '-' + pad(d);
  }

  function parts(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return null;
    var dt = new Date(+m[1], +m[2] - 1, +m[3]);
    return { y: +m[1], m: +m[2] - 1, d: +m[3], wd: dt.getDay(), date: dt };
  }

  function todayIso() {
    var t = new Date();
    return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
  }

  function addDays(iso, n) {
    var p = parts(iso); if (!p) return iso;
    var d = new Date(p.y, p.m, p.d + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function daysBetween(a, b) {
    var pa = parts(a), pb = parts(b);
    if (!pa || !pb) return 0;
    return Math.round((pb.date - pa.date) / 86400000);
  }

  // "25 Eylül 2026"
  function longDate(iso, withDay) {
    var p = parts(normIso(iso));
    if (!p) return '';
    return p.d + ' ' + AY[p.m] + ' ' + p.y + (withDay ? ', ' + GUN[p.wd] : '');
  }

  // "Bugün", "Dün", "3 gün önce", yoksa tarih
  function relDate(iso) {
    iso = normIso(iso);
    if (!iso) return '';
    var n = daysBetween(iso, todayIso());
    if (n === 0) return 'Bugün';
    if (n === 1) return 'Dün';
    if (n > 1 && n < 7) return n + ' gün önce';
    return longDate(iso);
  }

  // "Bugün", "Yarın", "5 gün sonra"
  function untilText(iso) {
    var n = daysBetween(todayIso(), iso);
    if (n === 0) return 'Bugün';
    if (n === 1) return 'Yarın';
    if (n > 1 && n < 30) return n + ' gün sonra';
    return '';
  }

  // Fotoğraf yolu: images/x.jpg, /images/x.jpg veya https://...
  function imgSrc(p, base) {
    p = String(p == null ? '' : p).trim();
    if (!p) return '';
    if (/^https?:\/\//i.test(p)) return p;
    if (/^[a-z][a-z0-9+.\-]*:/i.test(p) || p.indexOf('//') === 0) return '';
    return (base || '') + p.replace(/^\/+/, '');
  }

  function linkUrl(u) {
    u = String(u == null ? '' : u).trim();
    return /^https?:\/\//i.test(u) ? u : '';
  }

  // Telefonu arama bağlantısına çevir: 0555 123 45 67 -> +905551234567
  function telHref(t) {
    var d = String(t || '').replace(/[^\d+]/g, '');
    if (!d) return '';
    if (d.indexOf('+') === 0) return d.length >= 8 ? d : '';
    if (d.indexOf('00') === 0) return '+' + d.slice(2);
    if (d.indexOf('0') === 0 && d.length === 11) return '+90' + d.slice(1);
    if (d.length === 10 && d.charAt(0) === '5') return '+90' + d;
    return d.length >= 7 ? d : '';
  }

  function waHref(t, text) {
    var d = telHref(t).replace('+', '');
    if (!d) return '';
    return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : '');
  }

  // YouTube adresinden gömülü oynatıcı adresi üretir.
  // Desteklenen: watch?v=, youtu.be/, /live/, /embed/, /shorts/, kanal canlı yayını (/channel/UC.../live)
  // YouTube video bağlantısından videonun kimliği (watch?v=, youtu.be/, shorts/, live/, embed/); değilse ''
  function ytId(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    var url;
    try { url = new URL(u); } catch (e) { return ''; }
    var host = url.hostname.replace(/^(www\.|m\.|music\.)/, ''), id = '';
    if (host === 'youtu.be') id = url.pathname.split('/')[1] || '';
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      var p = url.pathname.split('/').filter(Boolean);
      if (p[0] === 'watch') id = url.searchParams.get('v') || '';
      else if (p[0] === 'live' || p[0] === 'embed' || p[0] === 'shorts') id = p[1] || '';
    }
    return /^[\w-]{6,20}$/.test(id) ? id : '';
  }
  // Panelde video alanına yapıştırılan şeyden temiz video bağlantısı çıkarır.
  // Facebook'un "Yerleştir" kodu (<iframe src=".../plugins/video.php?href=…">) ya da YouTube'un iframe kodu yapıştırılırsa
  // içinden yalnız videonun kendi adresi alınır; ham HTML hiç kaydedilmez. Düz bağlantı olduğu gibi kalır.
  // Kod tanınmazsa '' döner (panel uyarı gösterir).
  function videoLink(v) {
    v = String(v || '').trim();
    var kod = /<|plugins\/video\.php|\/embed\//i.test(v), m = v.match(/src\s*=\s*["']([^"']+)["']/i);
    if (!kod) return v;
    if (m) v = m[1].replace(/&amp;/g, '&');
    if (/^\/\//.test(v)) v = 'https:' + v;
    var u; try { u = new URL(v); } catch (e) { return ''; }
    var h = u.hostname.replace(/^(www\.|m\.|web\.)/, '');
    if (h === 'facebook.com' && /^\/plugins\/video\.php/.test(u.pathname)) {
      var w; try { w = new URL(u.searchParams.get('href') || ''); } catch (e) { return ''; }
      if (!/^((www|m|web)\.)?facebook\.com$/.test(w.hostname) || !/\/(videos|reel|watch)\b/.test(w.pathname)) return '';
      return 'https://www.facebook.com' + w.pathname + (/^\/watch\/?$/.test(w.pathname) && w.searchParams.get('v') ? '?v=' + encodeURIComponent(w.searchParams.get('v')) : '');
    }
    var id = ytId(v);
    return id ? 'https://www.youtube.com/watch?v=' + id : '';
  }
  function ytEmbed(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    var url;
    try { url = new URL(u); } catch (e) { return ''; }
    var host = url.hostname.replace(/^(www\.|m\.)/, '');
    var id = '', ch = '';
    if (host === 'youtu.be') id = url.pathname.split('/')[1] || '';
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      var p = url.pathname.split('/').filter(Boolean);
      if (p[0] === 'watch') id = url.searchParams.get('v') || '';
      else if (p[0] === 'live' || p[0] === 'embed' || p[0] === 'shorts') {
        if (p[1] === 'live_stream') ch = url.searchParams.get('channel') || '';
        else id = p[1] || '';
      } else if (p[0] === 'channel' && /^UC[\w-]{20,}$/.test(p[1] || '')) ch = p[1];
    }
    var q = 'autoplay=1&mute=1&playsinline=1&rel=0';
    if (/^[\w-]{6,20}$/.test(id)) return 'https://www.youtube.com/embed/' + id + '?' + q;
    if (/^UC[\w-]{20,}$/.test(ch)) return 'https://www.youtube.com/embed/live_stream?channel=' + ch + '&' + q;
    return '';
  }

  /* Fotoğrafla paylaşma: telefonda [data-share-photo] taşıyan paylaş düğmesi, telefonun paylaşım ekranını fotoğraf ve yazıyla açar
     (oradan WhatsApp seçilir). Telefon desteklemiyorsa ya da bir şey ters giderse düğmenin kendi WhatsApp bağlantısı açılır. */
  var shareFiles = {};
  function warmShare(src) {
    if (!shareFiles[src]) shareFiles[src] = fetch(src).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
      .then(function (b) { return new File([b], 'etkinlik.jpg', { type: b.type || 'image/jpeg' }); });
    shareFiles[src].catch(function () { delete shareFiles[src]; });
    return shareFiles[src];
  }
  /* iPhone/iPad: WhatsApp paylaşım ekranından tek mesajda hem fotoğraf hem yazı almıyor (birini düşürüyor). Bu yüzden iOS'ta
     düğmenin kendi WhatsApp bağlantısı açılır: tek mesajda başlık, bilgiler ve bağlantı gider; fotoğrafı WhatsApp bağlantının
     önizlemesinde gösterir (paylaşım sayfasındaki og:image). Android'de fotoğraf ve yazı paylaşım ekranıyla birlikte gider. */
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function fotoPaylasir() { return !!(navigator.share && navigator.canShare && window.File && matchMedia('(pointer: coarse)').matches && !isIOS()); }
  /* Sayfa açılırken fotoğrafın büyük hâlini paylaşım için önceden indirir; ama sayfanın kendisi yüklendikten sonra (hız),
     yalnız fotoğrafla paylaşabilen telefonlarda, veri tasarrufu açıkken ya da bağlantı çok yavaşken hiç (o zaman düğmeye dokununca iner). */
  function warmSonra(src) {
    var c = navigator.connection;
    if (!src || !fotoPaylasir() || (c && (c.saveData || /2g/.test(c.effectiveType || '')))) return;
    var git = function () { setTimeout(function () { warmShare(src); }, 2500); };
    if (document.readyState === 'complete') git(); else window.addEventListener('load', git, { once: true });
  }
  function bindShare() {
    if (!fotoPaylasir()) return;
    var warm = function (e) { var a = e.target.closest && e.target.closest('[data-share-photo]'); if (a) warmShare(a.getAttribute('data-share-photo')); };
    document.addEventListener('touchstart', warm, { passive: true });
    document.addEventListener('pointerdown', warm, { passive: true });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-share-photo]');
      if (!a) return;
      var href = a.href;
      e.preventDefault();
      warmShare(a.getAttribute('data-share-photo')).then(function (file) {
        var d = { files: [file], text: a.getAttribute('data-share-text') || '' };
        if (!navigator.canShare(d)) throw 0;
        return navigator.share(d);
      }).catch(function (er) {
        if (er && er.name === 'AbortError') return;   // paylaşım ekranı kapatıldı
        location.href = href;
      });
    });
  }

  function ytFrame(src) {
    return '<iframe src="' + esc(src) + '" title="Köprüköy canlı yayın" loading="lazy" ' +
      'allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen ' +
      'referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>';
  }

  /* Paylaşım sayfaları: fotoğrafı olan her duyuru, etkinlik ve ilan için p/ klasöründe küçük bir sayfa tutulur
     (p/e-…html, p/d-…html, p/i-…html). WhatsApp ve Facebook bağlantının önizlemesini bu sayfadan okur; böylece paylaşımda
     o kaydın kendi fotoğrafı ve başlığı çıkar. Sayfayı açan kişi doğrudan sitedeki kayda yönlenir.
     Sayfaları yönetim paneli kaydederken, araclar/paylasim-sayfalari.js ise topluca üretir. */
  var SHARE_COLS = { duyurular: 'd', etkinlikler: 'e', pazar: 'i', rehber: 'r' };
  // Vefat başlığı herkeste aynı ("Başımız sağ olsun"); adres ve kimlik merhumun adından üretilir
  // (eski başlıkla aynı biçim: eski vefat duyurularının adresi değişmez, aynı gün iki vefat çakışmaz)
  var VEFAT_BASLIK = 'Başımız sağ olsun';
  // yakını ayrı kutuya yazıldıysa öne eklenir: "Ahmet Akkerman’ın eşi Zeynep Akkerman" (tek kutuya yazılmış hâliyle aynı adres çıkar)
  function vefatTamAd(c) { return [c.yakin, c.ad].map(function (s) { return String(s || '').trim(); }).filter(Boolean).join(' '); }
  function vefatAd(x) { return x && x.tur === 'Vefat' && x.ilan && String(x.ilan.ad || '').trim() && vefatTamAd(x.ilan) || ''; }
  function shareId(key, x) {
    var t = key === 'e' ? x.ad : vefatAd(x) ? vefatAd(x) + ' Hakk’ın rahmetine kavuşmuştur' : x.baslik;
    return (normIso(x.tarih) || 'x') + '-' + (slug(t).slice(0, 50) || { d: 'duyuru', e: 'etkinlik', i: 'ilan', r: 'isletme' }[key]);
  }
  function sharePath(key, id) { return 'p/' + key + '-' + id + '.html'; }
  function shareVer(src) {
    var h = 0, t = String(src || '').split('/').pop();
    for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
    return h.toString(36).slice(0, 6);
  }
  function shareShort(t, n) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
  }
  /* Önizleme fotoğrafının etiketleri. WhatsApp ve Facebook için adres, tür ve (biliniyorsa) boyut da yazılır:
     boyut yazılınca Facebook fotoğrafı ilk paylaşımda da gösterir. dims: { w, h } ya da boş. */
  function ogImage(foto, dims) {
    var t = /\.png(\?|$)/i.test(foto) ? 'image/png' : /\.webp(\?|$)/i.test(foto) ? 'image/webp' : 'image/jpeg';
    return '<meta property="og:image" content="' + esc(foto) + '">\n' +
      (/^https:/i.test(foto) ? '<meta property="og:image:secure_url" content="' + esc(foto) + '">\n' : '') +
      '<meta property="og:image:type" content="' + t + '">\n' +
      (dims && dims.w && dims.h ? '<meta property="og:image:width" content="' + dims.w + '">\n<meta property="og:image:height" content="' + dims.h + '">\n' : '');
  }
  /* Paylaşım sayfasının açanı götürdüğü yer (sayfa d/, e/, i/, r/ ya da p/ klasöründe durur). Duyuru ve etkinlik kendi sayfasına (p/d-….html),
     ilan ve işletme #/… adresine gider. Eskiden …/?d=… idi: o adres ana sayfanın kopyası sayıldığı için Search Console uyarı veriyordu. */
  function shareTarget(key, id) {
    if ((key === 'd' || key === 'e') && /^[a-z0-9-]+$/.test(id)) return '../p/' + key + '-' + id + '.html';
    return '../#/' + ({ d: 'duyuru', e: 'etkinlik', i: 'ilan', r: 'isletme' }[key] || 'duyuru') + '/' + encodeURIComponent(id);
  }
  // base: sitenin tam adresi, sonunda / ile (https://…/cesnigir-der/). Fotoğrafı olmayan kayıt için null döner.
  function sharePage(key, x, base, dims) {
    var foto = imgSrc(x.foto, base);
    if (!foto) return null;
    var id = shareId(key, x), tur = x.tur ? String(x.tur).toLocaleUpperCase('tr') + ': ' : '';
    var title = tur + (key === 'e' ? x.ad : x.baslik || ''), det;
    if (key === 'e') det = [longDate(x.tarih, true), x.saat, x.yer].filter(Boolean).join(' · ');
    else if (key === 'i') det = [x.fiyat ? x.fiyat + ' ₺' : '', shareShort(x.aciklama, 150)].filter(Boolean).join(' · ');
    else if (key === 'r') det = [x.adres, shareShort(x.aciklama, 150)].filter(Boolean).join(' · ');
    else det = shareShort(x.metin, 180);
    var to = shareTarget(key, id);
    return { path: sharePath(key, id), html: '<!doctype html>\n<html lang="tr">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n' +
      '<title>' + esc(title) + ' · Çeşnigir-Der</title>\n' +
      '<meta property="og:title" content="' + esc(title) + '">\n' +
      '<meta property="og:description" content="' + esc(det || 'Çeşnigir-Der · Köprüköy') + '">\n' +
      '<meta property="og:type" content="article">\n<meta property="og:site_name" content="Çeşnigir-Der">\n' +
      ogImage(foto, dims) + '<meta name="twitter:card" content="summary_large_image">\n' +
      '<script>location.replace(' + JSON.stringify(to).replace(/</g, '\\u003c') + ');</script>\n</head>\n' +
      '<body style="font-family:sans-serif;padding:24px;font-size:20px">\n<p><a href="' + esc(to) + '">' + esc(title) + '</a></p>\n</body>\n</html>\n' };
  }

  /* Kısa paylaşım bağlantısı: cesnigirder.org/d/k3f9xa gibi. Her duyuru (d), etkinlik (e), ilan (i) ve işletme (r) için 6 harflik bir kod,
     kodun dosyası (d/k3f9xa.html) önizleme bilgisini (başlık, açıklama, fotoğraf) taşır ve açanı doğrudan o kayda götürür.
     Kod, kaydın adresinden ve fotoğrafının adından hesaplanır: fotoğraf değişince kod da değişir, WhatsApp/Facebook eski önizlemeyi göstermez.
     Dosyayı yönetim paneli kaydederken, araclar/site-sayfalari.js ise topluca yazar; dosyası henüz yazılmamış kodu 404.html kayda çevirir. */
  function shortCode(key, id, photo) {
    var s = key + ':' + id + '|' + String(photo || '').split('/').pop(), h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    var c = (h % 2176782336).toString(36);               // 36^6: her zaman 6 haneye sığar
    return ('000000' + c).slice(-6);
  }
  function shortPath(key, x) { return key + '/' + shortCode(key, shareId(key, x), x.foto) + '.html'; }
  // base: sitenin tam adresi, sonunda / ile. Fotoğrafı olmayan kayıtta önizlemede sitenin kapak fotoğrafı çıkar.
  function shortPage(key, x, base, dims) {
    var id = shareId(key, x), tur = x.tur ? String(x.tur).toLocaleUpperCase('tr') + ': ' : '';
    var title = tur + (key === 'e' ? x.ad : x.baslik || ''), det;
    if (key === 'e') det = [longDate(x.tarih, true), x.saat, x.yer].filter(Boolean).join(' · ');
    else if (key === 'i') det = [x.fiyat ? x.fiyat + ' ₺' : '', shareShort(x.aciklama, 150)].filter(Boolean).join(' · ');
    else if (key === 'r') det = [x.adres, shareShort(x.aciklama, 150)].filter(Boolean).join(' · ');
    else det = shareShort(x.metin, 180);
    // kapak.jpg 350 KB; WhatsApp ~300 KB üstünü önizlemede göstermediği için küçük kopyası kullanılır
    var foto = imgSrc(x.foto, base) || base + 'images/kapak-paylasim.jpg', to = shareTarget(key, id);
    var self = base + key + '/' + shortCode(key, id, x.foto);
    return { path: shortPath(key, x), html: '<!doctype html>\n<html lang="tr">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n' +
      '<title>' + esc(title) + ' · Çeşnigir-Der</title>\n' +
      '<meta property="og:title" content="' + esc(title) + '">\n' +
      '<meta property="og:description" content="' + esc(det || 'Çeşnigir-Der · Köprüköy') + '">\n' +
      '<meta property="og:url" content="' + esc(self) + '">\n' +
      '<meta property="og:type" content="article">\n<meta property="og:site_name" content="Çeşnigir-Der">\n' +
      ogImage(foto, dims) + '<meta name="twitter:card" content="summary_large_image">\n' +
      '<script>location.replace(' + JSON.stringify(to).replace(/</g, '\\u003c') + ');</script>\n</head>\n' +
      '<body style="font-family:sans-serif;padding:24px;font-size:20px">\n<p><a href="' + esc(to) + '">' + esc(title) + '</a></p>\n</body>\n</html>\n' };
  }

  /* Sizden Gelenler (forum): yazılar Supabase'de durur (kurulum: araclar/supabase-meydan.sql).
     Bu anahtar herkese açık "publishable" anahtardır; neyin okunup yazılabileceğini veritabanındaki kurallar belirler. */
  var MEYDAN = {
    url: 'https://hdztvyindbhhpveukvox.supabase.co/rest/v1',
    depo: 'https://hdztvyindbhhpveukvox.supabase.co/storage/v1',   // yazı ve cevaplara eklenen fotoğraflar ("meydan" kovası)
    fotoEnCok: 4,
    key: 'sb_publishable_Ory-OQ3Xxt8Fzf8oq_P8BA_p3Loet-w',
    kategoriler: ['Genel Sohbet', 'Hatıralar', 'Köyümüzün Büyükleri', 'Gurbettekiler', 'Soru-Cevap'],
    buyukler: 'Köyümüzün Büyükleri'   // köyün büyükleri, emeği geçenler, bilinmesi gereken kişi ve olaylar (arşiv); #/meydan/buyuklerimiz
  };
  // Supabase isteği: hata olursa { status, message } fırlatır
  function sb(path, opt) {
    opt = opt || {};
    var h = { apikey: MEYDAN.key, 'Content-Type': 'application/json' };
    Object.keys(opt.headers || {}).forEach(function (k) { h[k] = opt.headers[k]; });
    return fetch(MEYDAN.url + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' })
      .catch(function () { throw { status: 'net' }; })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* boş */ }
          if (!r.ok) throw { status: r.status, message: j && j.message };
          return j;
        });
      });
  }
  // Sizden Gelenler fotoğrafları: veritabanında yalnız dosya yolu durur (2026-11/<kimlik>.jpg); adres buradan kurulur
  var FOTO_YOL = /^\d{4}-\d{2}\/[0-9a-f-]{36}\.jpg$/;
  function fotoUrl(p) { return MEYDAN.depo + '/object/public/meydan/' + p; }
  function fotolar(x) { return (x && Array.isArray(x.fotolar) ? x.fotolar : []).filter(function (p) { return FOTO_YOL.test(p); }); }
  // Yazının/cevabın fotoğrafları: dokununca büyür (app.js: data-mf). En fazla "enCok" tanesi çizilir, kalanı "+2" olarak yazar.
  function fotolarHtml(x, enCok) {
    var a = fotolar(x), n = a.length, g = enCok ? a.slice(0, enCok) : a;
    if (!n) return '';
    return '<div class="m-fotos' + (enCok ? ' kucuk' : '') + ' n' + g.length + '" data-mf-list="' + esc(a.join(',')) + '">' + g.map(function (p, i) {
      var artan = i === g.length - 1 ? n - g.length : 0;
      return '<button type="button" data-mf="' + i + '" aria-label="Fotoğrafı büyüt (' + (i + 1) + ' / ' + n + ')"><img src="' + esc(fotoUrl(p)) + '" alt="' + esc((x.ad || '') + ' paylaştı: fotoğraf ' + (i + 1)) + '" loading="lazy">' +
        (artan ? '<span class="m-fotos-artan">+' + artan + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  // Fotoğrafı yükler (önce app.js telefonda küçültür); dosya yolunu döndürür
  function fotoYukle(blob) {
    var d = new Date(), id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() :
      'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return ((typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint8Array(1))[0] : Math.random() * 256) & 15).toString(16); });
    var yol = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '/' + id + '.jpg';
    return fetch(MEYDAN.depo + '/object/meydan/' + yol, { method: 'POST', body: blob,
      headers: { apikey: MEYDAN.key, Authorization: 'Bearer ' + MEYDAN.key, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' } })
      .catch(function () { throw { status: 'net' }; })
      .then(function (r) {
        if (r.ok) return yol;
        return r.text().then(function (t) {
          var m = ''; try { var j = JSON.parse(t); m = j.message || j.error || ''; } catch (e) { m = t; }
          throw { status: r.status, foto: true, message: String(m || '').slice(0, 120) };
        });
      });
  }
  // Üyelere özel duyuruların ekleri: gizli kovadan "uye-ek" Edge Function'ı imzalı (1 saatlik) bağlantı verir.
  // body: { islem: 'ac' | 'yukle' | 'sil' | 'icerik_sil', oturum? , anahtar?, ... }. Hata olursa { status, hata } fırlatır.
  var UYE_EK_URL = MEYDAN.url.replace(/\/rest\/v1$/, '') + '/functions/v1/uye-ek';
  function uyeEk(body) {
    return fetch(UYE_EK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: MEYDAN.key }, body: JSON.stringify(body), cache: 'no-store' })
      .catch(function () { throw { status: 'net' }; })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) throw { status: r.status, hata: j && j.hata };
          return j;
        });
      });
  }
  // Panel: imzalı yükleme bağlantısına dosyayı gönderir
  function uyeEkGonder(yol, token, blob, tip) {
    return fetch(MEYDAN.depo + '/object/upload/sign/uye-ek/' + yol + '?token=' + encodeURIComponent(token), {
      method: 'PUT', body: blob, headers: { apikey: MEYDAN.key, 'Content-Type': tip, 'x-upsert': 'false' } })
      .catch(function () { throw { status: 'net' }; })
      .then(function (r) {
        if (r.ok) return yol;
        return r.text().then(function (t) { throw { status: r.status, message: String(t || '').slice(0, 160) }; });
      });
  }
  // Dernek Arşivi (yalnız yönetim paneli): gizli "arsiv" kovası, "arsiv" Edge Function'ı. Hata olursa { status, hata } fırlatır.
  var ARSIV_URL = MEYDAN.url.replace(/\/rest\/v1$/, '') + '/functions/v1/arsiv';
  function arsiv(body) {
    return fetch(ARSIV_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: MEYDAN.key }, body: JSON.stringify(body), cache: 'no-store' })
      .catch(function () { throw { status: 'net' }; })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) throw { status: r.status, hata: j && j.hata };
          return j;
        });
      });
  }
  function arsivGonder(yol, token, blob, tip) {
    return fetch(MEYDAN.depo + '/object/upload/sign/arsiv/' + yol + '?token=' + encodeURIComponent(token), {
      method: 'PUT', body: blob, headers: { apikey: MEYDAN.key, 'Content-Type': tip, 'x-upsert': 'false' } })
      .catch(function () { throw { status: 'net' }; })
      .then(function (r) {
        if (r.ok) return yol;
        return r.text().then(function (t) { throw { status: r.status, message: String(t || '').slice(0, 160) }; });
      });
  }
  // "1,2 MB" / "340 KB"
  function boyutYaz(n) {
    n = +n || 0;
    if (n >= 1048576) return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
    return Math.max(1, Math.round(n / 1024)) + ' KB';
  }

  // Yazının zamanı: "Az önce", "25 dakika önce", "Bugün 14:05", "Dün 09:30", "3 gün önce", yoksa tarih
  function zaman(ts) {
    var d = new Date(ts);
    if (isNaN(d)) return '';
    var dk = Math.round((Date.now() - d) / 60000), saat = pad(d.getHours()) + ':' + pad(d.getMinutes());
    var iso = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), gun = daysBetween(iso, todayIso());
    if (dk < 2) return 'Az önce';
    if (dk < 60) return dk + ' dakika önce';
    if (gun === 0) return 'Bugün ' + saat;
    if (gun === 1) return 'Dün ' + saat;
    if (gun > 1 && gun < 7) return gun + ' gün önce';
    return longDate(iso);
  }

  function arr(d) {
    var a = Array.isArray(d) ? d : (d && Array.isArray(d.items) ? d.items : []);
    return a.filter(function (x) { return x && typeof x === 'object'; });
  }

  /* Hazır ilan şablonları: Vefat, Toplantı, Mevlit (Serhat, 2 Aralık 2026). Tasarım Serhat'ın gönderdiği görsellerin kendisidir:
     yer tutucu yazıları silinmiş, madalyonu gerçek logoyla değiştirilmiş hâlleri images/ilan/sablon-<tür>.jpg (896x1200).
     Sabit yazılar (başlık, dua, "Cenaze Bilgileri:", derneğin adı) görselin içindedir; değişen yazılar (ad soyad, tarih, saat, yer…)
     aynı yerlere, aynı tarzda (PT Serif) üstüne yazılır. Yönetici panelde duyuru türünü seçip kısa formu doldurur.
     Aynı çizim üç yerde kullanılır: duyuru sayfasındaki kart (app.js), paneldeki canlı önizleme (yonetim/duzen.js),
     Instagram/paylaşım görselleri (araclar/ilan-gorseli.js). Bilgiler duyurunun "ilan" alanına yazılır.
     Ölçüler: 1em = kart genişliğinin 1/56'sı (896 piksellik görselde 16 piksel); yerler görselin yüksekliğine göre yüzde. */
  var VAKITLER = ['Sabah', 'Öğle', 'İkindi', 'Akşam', 'Yatsı', 'Cuma'];
  var VEFAT_GIRIS = ['Köyümüz sakinlerinden', 'Derneğimiz üyelerinden', 'Köyümüz hemşehrilerinden'];
  // her şablonun panel formundaki alanları (sırasıyla)
  var ILAN_ALANLARI = {
    'Vefat': [
      { key: 'ad', label: 'Vefat edenin adı soyadı', type: 'text', required: true, placeholder: 'Örnek: Zeynep Yılmaz' },
      { key: 'yakin', label: 'Kimin yakını? (isteğe bağlı)', type: 'text', placeholder: 'Örnek: Ahmet Yılmaz’ın eşi', help: 'Yazarsanız adın üstünde, biraz küçük görünür: Ahmet Yılmaz’ın eşi, Mehmet Kaya’nın oğlu… Gerekmiyorsa boş bırakın.' },
      { key: 'cins', label: 'Vefat eden', type: 'choice', opts: ['Erkek', 'Kadın'], def: 'Erkek', help: 'Dua cümlesi buna göre yazılır: Merhuma ya da Merhumeye.' },
      { key: 'giris', label: 'Kimdir?', type: 'choice', opts: VEFAT_GIRIS, def: VEFAT_GIRIS[0] },
      { key: 'tarih', label: 'Cenaze günü', type: 'date' },
      { key: 'vakit', label: 'Hangi namazdan sonra?', type: 'choice', opts: VAKITLER },
      { key: 'yer', label: 'Cenaze namazı nerede kılınacak?', type: 'text', placeholder: 'Örnek: Köprüköy Camii' },
      { key: 'defin', label: 'Nereye defnedilecek?', type: 'text', placeholder: 'Örnek: Köprüköy Mezarlığı' }
    ],
    'Toplantı': [
      { key: 'konu', label: 'Toplantının konusu', type: 'text', required: true, placeholder: 'Örnek: Olağan Genel Kurul' },
      { key: 'tarih', label: 'Toplantı günü', type: 'date' },
      { key: 'saat', label: 'Saat', type: 'text', placeholder: 'Örnek: 14:00' },
      { key: 'yer', label: 'Yer', type: 'text', placeholder: 'Örnek: Dernek binası' }
    ],
    'Mevlit': [
      { key: 'ad', label: 'Kimin ruhuna okunacak? (ad soyad)', type: 'text', required: true, placeholder: 'Örnek: Hasan Kaya' },
      { key: 'cins', label: 'Merhum mu, merhume mi?', type: 'choice', opts: ['Merhum', 'Merhume'], def: 'Merhum', help: 'Erkek için Merhum, kadın için Merhume.' },
      { key: 'tarih', label: 'Mevlit günü', type: 'date' },
      { key: 'saat', label: 'Saat', type: 'text', placeholder: 'Örnek: 14:00 ya da Öğle namazını müteakip', help: 'Namazdan sonraysa: Öğle namazını müteakip. Küçük yazım hataları kendiliğinden düzeltilir.' },
      { key: 'yer', label: 'Yer (cami / salon)', type: 'text', placeholder: 'Örnek: Köprüköy Camii' }
    ],
    // Özel gün kutlaması / anması (Serhat, 3 Aralık 2026). Takvimdeki özel günlerde GitHub kendiliğinden ekler (araclar/ozel-gun.js);
    // yönetici panelden elle de girebilir. Mesaj boş bırakılırsa seçilen türe göre hazır cümle yazılır.
    'Özel Gün': [
      { key: 'ad', label: 'Günün adı', type: 'text', required: true, placeholder: 'Örnek: Cumhuriyet Bayramı' },
      { key: 'tarih', label: 'Hangi gün?', type: 'date' },
      { key: 'ton', label: 'Ne tür bir gün?', type: 'choice', opts: ['Kutlama', 'Dinî gün', 'Anma'], def: 'Kutlama', help: 'Anma günlerinde (10 Kasım, 18 Mart…) tebrik değil, anma cümlesi yazılır.' },
      { key: 'mesaj', label: 'Mesaj', type: 'textarea', help: 'Boş bırakırsanız hazır mesaj yazılır. Kısa tutun: 3-4 satır.' },
      { key: 'alt', label: 'Son cümle (kalın)', type: 'text', placeholder: 'Örnek: Bayramınız kutlu olsun!', help: 'Boş bırakırsanız türe göre yazılır.' }
    ]
  };
  var OZEL_MESAJ = {
    'Kutlama': ['Bu anlamlı günü kutlar, tüm köylülerimize ve hemşehrilerimize sağlıklı, huzurlu günler dileriz.', 'Nice mutlu yıllara!'],
    'Dinî gün': ['Bu mübarek günün köyümüze, ülkemize ve tüm İslam âlemine hayırlar getirmesini dileriz.', 'Hayırlı ve mübarek olsun.'],
    'Anma': ['Bu anlamlı günde aziz şehitlerimizi ve ebediyete intikal eden büyüklerimizi rahmet, saygı ve minnetle anıyoruz.', 'Ruhları şad olsun.']
  };
  function ozelMesaj(c) { var d = OZEL_MESAJ[c.ton] || OZEL_MESAJ['Kutlama']; return { mesaj: String(c.mesaj || '').trim() || d[0], alt: String(c.alt || '').trim() || d[1] }; }
  function ilanVar(tur) { return !!ILAN_ALANLARI[tur]; }
  function ilanBilgi(tur, c, t) {
    var b = [], gun = c.tarih ? longDate(c.tarih, true) : '';
    function ekle(k, v, yer) { if (v || t) b.push([k, v || '[' + yer + ']']); }
    ekle('Tarih', gun, 'Tarih Ekle');
    if (tur === 'Vefat') {
      if (c.vakit || t) b.push(['Vakit', (c.vakit || '[Vakit Ekle]') + ' namazını müteakip']);
      ekle('Yer', c.yer, 'Cami / Mezarlık Adı Ekle'); ekle('Defin', c.defin, 'Defnedileceği Yer Ekle');
    } else { ekle('Saat', c.saat, 'Saat Ekle'); ekle('Yer', c.yer, tur === 'Mevlit' ? 'Cami / Salon Adı Ekle' : 'Toplantı Yeri Ekle'); }
    return b;
  }
  function merhum(c) { return c.cins === 'Kadın' || c.cins === 'Merhume' ? 'Merhume' : 'Merhum'; }
  function vefatDua(c) { return (merhum(c) === 'Merhume' ? 'Merhumeye' : 'Merhuma') + ' Allah’tan rahmet; kederli ailesine, yakınlarına ve tüm sevenlerine başsağlığı ve sabır dileriz.'; }
  // Mevlit başlığı ve metni için "Merhum Hasan Kaya". Ad kutusuna yakını da yazıldıysa ("Merhum Paşa Büken'in eşi Hüsne Büken")
  // sözcük asıl adın önüne girer: "Merhum Paşa Büken'in eşi merhume Hüsne Büken" ("Merhume Merhum Paşa…" olmasın).
  var YAKINI = /^(.+['’]n?[ıiuü]n\s+(?:eşi|oğlu|kızı|annesi|babası|kardeşi|ablası|ağabeyi|gelini|damadı|torunu|dedesi|ninesi))\s+(?:merhume?\s+)?(.+)$/i;
  // Vefat ilanında yakınlık ve asıl ad ayrı satırdır; hepsi ad kutusuna yazıldıysa ("Paşa Büken’in eşi Hüsne Büken") burada ayrılır
  function vefatParca(c) {
    var ad = String(c.ad || '').trim(), yakin = String(c.yakin || '').trim(), y = yakin ? null : ad.match(YAKINI);
    return y ? { yakin: y[1], ad: y[2] } : { yakin: yakin, ad: ad };
  }
  // ada ayrıca "Merhum" yazıldıysa atılır (şablon zaten yazar)
  function mevlitAd(c) { var ad = String(c.ad || '').trim(); return YAKINI.test(ad) ? ad : ad.replace(/^merhume?\s+/i, ''); }
  function merhumAd(c) {
    var ad = mevlitAd(c), m = merhum(c);
    var y = ad.match(YAKINI);
    if (y) return y[1] + ' ' + m.toLocaleLowerCase('tr') + ' ' + y[2];
    return m + ' ' + ad;
  }
  // "Hüsne Büken" → "Hüsne Büken’in" (ruhuna)
  function adIn(ad) {
    var l = ad.toLocaleLowerCase('tr'), u = (l.match(/[aeıioöuüâîû]/g) || ['i']).pop();
    return ad + '’' + (/[aeıioöuüâîû]$/.test(l) ? 'n' : '') + ({ a: 'ı', 'â': 'ı', 'ı': 'ı', o: 'u', u: 'u', 'û': 'u', 'ö': 'ü', 'ü': 'ü' }[u] || 'i') + 'n';
  }
  var TOPLANTI_DAVET = 'Derneğimizin düzenleyeceği toplantıya tüm üyelerimizin ve hemşehrilerimizin katılımı önemle rica olunur.';
  var MEVLIT_DAVET = 'ruhuna ithafen okutulacak olan Mevlid-i Şerif programına tüm üyelerimiz, köylülerimiz ve dostlarımız davetlidir.';
  // duyurunun başlığı ve metni (liste, arama sayfaları, Instagram açıklaması için)
  function ilanMetin(tur, c) {
    c = c || {};
    var ad = String(c.ad || '').trim(), m = [], baslik = '';
    if (tur === 'Özel Gün') {
      var oz = ozelMesaj(c);
      return { baslik: String(c.baslik || '').trim() || ad, metin: oz.mesaj + '\n' + oz.alt + '\nÇeşnigir-Der Yönetimi' };
    }
    if (tur === 'Vefat') {
      baslik = VEFAT_BASLIK;   // Serhat 12 Aralık 2026: vefat duyurularının başlığı standart; ad şablon kartında ve metinde
      m.push((c.giris || VEFAT_GIRIS[0]) + ' ' + vefatTamAd(c) + ' Hakk’ın rahmetine kavuşmuştur.', vefatDua(c));
    } else if (tur === 'Toplantı') {
      baslik = 'Toplantı duyurusu: ' + String(c.konu || '').trim();
      m.push(TOPLANTI_DAVET);
    } else {
      baslik = merhumAd(c) + ' için Mevlid-i Şerif';
      m.push(adIn(merhumAd(c)) + ' ' + MEVLIT_DAVET);
    }
    ilanBilgi(tur, c).forEach(function (s, i) { m.push('• ' + (tur === 'Vefat' && i === 0 ? 'Cenaze tarihi' : s[0]) + ': ' + s[1]); });
    return { baslik: baslik, metin: m.join('\n') };
  }
  // değişen yazıların yerleri (satırın dikey ortası, 1200 piksellik görselde) ve büyük ad satırının yazı boyu (em)
  var ILAN_YER = {
    // yakin/giris2: yakınlık satırı varsa onun yeri ve üstteki "Köyümüz sakinlerinden" satırının yeni yeri
    'Vefat': { ad: [544, 3.3], giris: 447, giris2: 424, yakin: 486, bilgi: [894] },
    'Toplantı': { ad: [545, 3.3], bilgi: [896, 937, 978] },
    'Mevlit': { ad: [567, 4.4], bilgi: [894, 935, 977] },
    // özel gün: tarih (üstte), günün adı (büyük), mesaj (köprünün altında, birkaç satır), kapanış (kalın)
    'Özel Gün': { ad: [405, 5.2], tarih: 300, mesaj: 735, alt: 862 }
  };
  function ilanFont() {
    if (typeof document === 'undefined' || document.getElementById('ilanFont')) return;
    var l = document.createElement('link'); l.id = 'ilanFont'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=PT+Serif:wght@400;700&display=swap';
    document.head.appendChild(l);
  }
  // tur: 'Vefat' | 'Toplantı' | 'Mevlit'; o.kok: sitenin köküne giden yol ('' ya da '../'); o.sablon: görselin adresi (çizerken veri adresi)
  function ilanKart(tur, c, o) {
    c = c || {}; o = o || {}; ilanFont();
    var t = !!o.taslak, Y = ILAN_YER[tur], sablon = o.sablon || (o.kok || '') + 'images/ilan/sablon-' + slug(tur) + '.jpg';
    function satir(y, html, cls, st) { return '<div class="ik-s' + (cls ? ' ' + cls : '') + '" style="top:' + (y / 12).toFixed(2) + '%' + (st || '') + '">' + html + '</div>'; }
    // uzun ad küçülür; çok uzunsa iki satıra iner
    function buyuk(yazi, bos) {
      var s = String(yazi || '').trim(), u = s ? s.toLocaleUpperCase('tr') : bos, n = u.length, k = Y.ad[1];
      var f = n <= 20 ? k : n <= 26 ? k * 0.9 : n <= 32 ? k * 0.78 : k * 0.64;
      return satir(Y.ad[0], esc(u), 'ik-ad' + (n > 32 ? ' ik-iki' : ''), ';font-size:' + f.toFixed(2) + 'em');
    }
    var h = '';
    if (tur === 'Özel Gün') {
      var oz = ozelMesaj(c), gun = c.tarih ? longDate(c.tarih) : t ? '[Tarih]' : '';
      if (gun) h += satir(Y.tarih, esc(gun), 'ik-oz-tarih');
      var u = String(c.ad || '').trim().toLocaleUpperCase('tr') || '[ GÜNÜN ADI ]', n = u.length;
      h += satir(Y.ad[0], esc(u), 'ik-ad ik-oz-ad', ';font-size:' + (Y.ad[1] * (n <= 16 ? 1 : n <= 24 ? 0.82 : n <= 34 ? 0.7 : n <= 48 ? 0.6 : 0.5)).toFixed(2) + 'em');
      h += satir(Y.mesaj, esc(oz.mesaj), 'ik-oz-mesaj', oz.mesaj.length > 150 ? ';font-size:1.75em' : '');
      h += satir(Y.alt, esc(oz.alt), 'ik-oz-alt');
      return '<div class="ik' + (o.cls ? ' ' + o.cls : '') + '" style="background-image:url(\'' + esc(sablon) + '\')" role="img" aria-label="' +
        esc(ilanMetin(tur, c).baslik) + '"><div class="ik-ic">' + h + '</div></div>';
    }
    if (tur === 'Vefat') {
      var vp = vefatParca(c), yn = vp.yakin.length;
      h += satir(vp.yakin ? Y.giris2 : Y.giris, esc(c.giris || (t ? 'Derneğimiz üyelerinden / köyümüz sakinlerinden' : VEFAT_GIRIS[0])));
      if (vp.yakin) h += satir(Y.yakin, esc(vp.yakin), 'ik-yakin', yn > 30 ? ';font-size:' + (2.5 * 30 / yn).toFixed(2) + 'em' : '');
      h += buyuk(vp.ad, '[ VEFAT EDENİN ADI SOYADI ]');
      h += satir(691, (merhum(c) === 'Merhume' ? 'Merhumeye' : c.cins || !t ? 'Merhuma' : 'Merhuma/Merhumeye') + ' Allah’tan rahmet;');
    } else if (tur === 'Toplantı') {
      h += buyuk(c.konu, '[ TOPLANTI KONUSU / BAŞLIĞI ]');
    } else {
      h += satir(462, c.cins ? merhum(c) : t ? 'Merhum / Merhume' : 'Merhum', 'ik-merhum');
      h += buyuk(mevlitAd(c), '[ AD SOYAD ]');
    }
    var bilgi = ilanBilgi(tur, c, t);
    // vefatta cenaze bilgileri sola yaslıdır (Serhat, 1 Ocak 2027); blok, en uzun satırı kadar geniş ve kartta ortalıdır
    if (tur === 'Vefat') { if (bilgi.length) h += '<div class="ik-bilgi" style="top:' + ((Y.bilgi[0] - 20.3) / 12).toFixed(2) + '%">' + bilgi.map(function (s) { return '<div>' + esc(s[0]) + ': ' + esc(s[1]) + '</div>'; }).join('') + '</div>'; }
    else bilgi.forEach(function (s, i) { if (Y.bilgi[i]) h += satir(Y.bilgi[i], esc(s[0]) + ': ' + esc(s[1])); });
    return '<div class="ik' + (o.cls ? ' ' + o.cls : '') + '" style="background-image:url(\'' + esc(sablon) + '\')" role="img" aria-label="' +
      esc(ilanMetin(tur, c).baslik) + '"><div class="ik-ic">' + h + '</div></div>';
  }
  /* Resmî, millî ve dinî günler (data/resmi-gunler.json). Üç türlü yazılır:
       sabit:   her yıl aynı gün (ay, gun)
       pazar:   ayın kaçıncı pazarı (ay, sira): Anneler Günü mayısın 2., Babalar Günü haziranın 3. pazarı
       tarihli: hareketli dinî günler, Diyanet takviminden yıl yıl (tarih)
     Her kaydın "tebrik" alanı varsa o gün sitede ve Instagram'da hazır özel gün duyurusu çıkar (araclar/ozel-gun.js). */
  function resmiYil(R, y) {
    R = R || {}; var out = [];
    (R.tarihli || []).forEach(function (e) { var iso = normIso(e.tarih); if (iso && +iso.slice(0, 4) === y) out.push(Object.assign({}, e, { iso: iso })); });
    (R.sabit || []).forEach(function (e) { out.push(Object.assign({}, e, { iso: y + '-' + pad(+e.ay) + '-' + pad(+e.gun) })); });
    (R.pazar || []).forEach(function (e) {
      var ilk = new Date(y, +e.ay - 1, 1).getDay(), gun = 1 + (7 - ilk) % 7 + 7 * ((+e.sira || 1) - 1);
      out.push(Object.assign({}, e, { iso: y + '-' + pad(+e.ay) + '-' + pad(gun) }));
    });
    return out;
  }
  function resmiGunu(R, iso) { iso = normIso(iso); return iso ? resmiYil(R, +iso.slice(0, 4)).filter(function (e) { return e.iso === iso; }) : []; }

  var ILAN_CSS =
    '.ik{position:relative;width:100%;aspect-ratio:896/1200;background:#EDE7DE center/100% 100% no-repeat;container-type:inline-size;overflow:hidden}' +
    // 1em = genişliğin 1/56'sı (eski tarayıcıda yaklaşık değer)
    '.ik-ic{position:absolute;inset:0;font-size:min(10.7px,calc((100vw - 32px) * .01786));font-size:1.786cqw;color:#141110;font-family:"PT Serif",Georgia,"Times New Roman",serif}' +
    '.ik-s{position:absolute;left:7%;right:7%;text-align:center;transform:translateY(-50%);font-size:2.12em;line-height:1.15;white-space:nowrap}' +
    '.ik-bilgi{position:absolute;left:50%;width:max-content;transform:translateX(-50%);text-align:left;font-size:2.12em;line-height:1.2;white-space:nowrap}' +
    '.ik .ik-ad{font-weight:700;letter-spacing:-.01em;white-space:normal;text-wrap:balance;line-height:1.08}' +
    '.ik .ik-yakin{font-size:2.5em;font-weight:700}' +
    '.ik .ik-merhum{font-size:2.8em}' +
    '.ik .ik-oz-tarih{font-size:2.2em;font-style:italic;color:#4A3A2E}' +
    '.ik .ik-oz-ad{color:#2A2420;line-height:1.05;letter-spacing:0}' +
    '.ik .ik-oz-mesaj{white-space:normal;text-wrap:balance;line-height:1.3;left:9%;right:9%}' +
    '.ik .ik-oz-alt{font-weight:700;font-size:2.3em}';

  (typeof window !== 'undefined' ? window : globalThis).CD = {
    AY: AY, AY_KISA: AY_KISA, GUN: GUN,
    DUYURU_TURLERI: DUYURU_TURLERI, ETKINLIK_TURLERI: ETKINLIK_TURLERI, PAZAR_TURLERI: PAZAR_TURLERI, MARKET_GOSTER: MARKET_GOSTER, marketDuyurusu: marketDuyurusu, trBugun: trBugun, ileriTarihli: ileriTarihli, REHBER_TURLERI: REHBER_TURLERI, rehberTur: rehberTur, ESNAF_SOZLUK: ESNAF_SOZLUK, esnafKelimeler: esnafKelimeler, esnafGecer: esnafGecer, sadeYaz: sadeYaz,
    slug: slug, VEFAT_BASLIK: VEFAT_BASLIK, vefatAd: vefatAd, vefatParca: vefatParca, badgeClass: badgeClass, esc: esc, pad: pad, normIso: normIso, parts: parts,
    todayIso: todayIso, addDays: addDays, daysBetween: daysBetween, longDate: longDate, relDate: relDate,
    SHARE_COLS: SHARE_COLS, shareId: shareId, sharePath: sharePath, shareVer: shareVer, sharePage: sharePage,
    shortCode: shortCode, shortPath: shortPath, shortPage: shortPage,
    untilText: untilText, imgSrc: imgSrc, linkUrl: linkUrl, telHref: telHref, waHref: waHref, arr: arr,
    ytId: ytId, videoLink: videoLink, ytEmbed: ytEmbed, ytFrame: ytFrame, bindShare: bindShare, warmShare: warmShare, warmSonra: warmSonra,
    ILAN_ALANLARI: ILAN_ALANLARI, ilanVar: ilanVar, resmiYil: resmiYil, resmiGunu: resmiGunu, ilanMetin: ilanMetin, ilanKart: ilanKart, ILAN_CSS: ILAN_CSS,
    MEYDAN: MEYDAN, sb: sb, zaman: zaman, fotoUrl: fotoUrl, fotolar: fotolar, fotolarHtml: fotolarHtml, fotoYukle: fotoYukle,
    uyeEk: uyeEk, uyeEkGonder: uyeEkGonder, arsiv: arsiv, arsivGonder: arsivGonder, boyutYaz: boyutYaz
  };
})();
