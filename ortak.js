/* Çeşnigir-Der · site ve yönetim panelinin ortak yardımcıları */
(function () {
  'use strict';

  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var AY_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  var GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  // Duyuru türleri: ad -> rozet sınıfı
  var DUYURU_TURLERI = ['Vefat', 'Düğün', 'Nişan', 'Mevlit', 'Toplantı', 'Duyuru', 'Haber', 'Tarihten'];
  var ETKINLIK_TURLERI = ['Düğün', 'Nişan', 'Mevlit', 'Toplantı', 'Etkinlik'];
  var PAZAR_TURLERI = ['Satılık', 'Aranıyor', 'Yardım isteği'];
  // Esnaf Rehberi (işletme kartları) türleri: işin ne olduğuna göre. Değişirse araclar/supabase-meydan.sql'deki liste de değişmeli.
  var REHBER_TURLERI = ['Otomotiv', 'Sanayi & İnşaat', 'Tarım & Hayvancılık', 'Gıda & Yeme-İçme', 'Hizmetler', 'Diğer'];
  // Eski türler (Kasım 2026'ya kadar): gönderilmiş ama henüz onaylanmamış kayıtlar bunlarla gelebilir
  var REHBER_ESKI = { 'Dükkân': 'Diğer', 'Restoran': 'Gıda & Yeme-İçme', 'Sanayi': 'Sanayi & İnşaat', 'Okul': 'Hizmetler', 'Hizmet': 'Hizmetler' };
  function rehberTur(t) { return REHBER_TURLERI.indexOf(t) >= 0 ? t : REHBER_ESKI[t] || 'Diğer'; }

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
  function bindShare() {
    if (!navigator.share || !navigator.canShare || !window.File || !matchMedia('(pointer: coarse)').matches || isIOS()) return;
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
  function shareId(key, x) {
    var t = key === 'e' ? x.ad : x.baslik;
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
    var to = '../?' + key + '=' + encodeURIComponent(id);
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
    var foto = imgSrc(x.foto, base) || base + 'images/kapak-paylasim.jpg', to = '../?' + key + '=' + encodeURIComponent(id);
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

  /* Hazır ilan şablonları: Vefat, Toplantı, Mevlit (Serhat, 2 Aralık 2026). Yönetici panelde duyuru türünü seçip kısa formu doldurur;
     ilan hep aynı düzende çıkar: soluk gün batımı köprü fotoğrafı ve Türk bayrağı (images/ilan-arka.jpg), çift çerçeve,
     derneğin madalyon logosu, gül ayracı, başlık, metin, bilgiler, derneğin tam adı. Aynı çizim üç yerde kullanılır:
     duyuru sayfasındaki kart (app.js), paneldeki canlı önizleme (yonetim/duzen.js), Instagram/paylaşım görselleri (araclar/ilan-gorseli.js).
     Bilgiler duyurunun "ilan" alanına yazılır. Ölçüler em cinsindendir: kartın yazı boyu değişince her şey birlikte ölçeklenir. */
  var VAKITLER = ['Sabah', 'Öğle', 'İkindi', 'Akşam', 'Yatsı', 'Cuma'];
  var VEFAT_GIRIS = ['Köyümüz sakinlerinden', 'Derneğimiz üyelerinden', 'Köyümüz hemşehrilerinden'];
  var DERNEK_TAM = 'Köprüköy Çeşnigir Kültür Sosyal Yardımlaşma ve Dayanışma Derneği';
  var CINS = { key: 'cins', label: 'Vefat eden', type: 'choice', opts: ['Erkek', 'Kadın'], def: 'Erkek', help: 'Metin buna göre yazılır: Merhum ya da Merhume.' };
  // her şablonun panel formundaki alanları (sırasıyla)
  var ILAN_ALANLARI = {
    'Vefat': [
      { key: 'ad', label: 'Vefat edenin adı soyadı', type: 'text', required: true, placeholder: 'Örnek: Ahmet Yılmaz' },
      CINS,
      { key: 'giris', label: 'Kimdir?', type: 'choice', opts: VEFAT_GIRIS, def: VEFAT_GIRIS[0] },
      { key: 'yakin', label: 'Yakınları (isteğe bağlı)', type: 'text', placeholder: 'Örnek: Hasan Yılmaz\'ın eşi, Ali Yılmaz\'ın annesi' },
      { key: 'tarih', label: 'Cenaze günü', type: 'date' },
      { key: 'vakit', label: 'Hangi namazdan sonra?', type: 'choice', opts: VAKITLER },
      { key: 'yer', label: 'Cenaze namazı nerede kılınacak?', type: 'text', placeholder: 'Örnek: Köprüköy Camii' },
      { key: 'defin', label: 'Nereye defnedilecek?', type: 'text', placeholder: 'Örnek: Köprüköy Mezarlığı' }
    ],
    'Toplantı': [
      { key: 'konu', label: 'Toplantının konusu', type: 'text', required: true, placeholder: 'Örnek: Olağan Genel Kurul' },
      { key: 'tarih', label: 'Toplantı günü', type: 'date' },
      { key: 'saat', label: 'Saat', type: 'text', placeholder: 'Örnek: 14:00' },
      { key: 'yer', label: 'Yer', type: 'text', placeholder: 'Örnek: Dernek binası' },
      { key: 'not', label: 'Ek bilgi (isteğe bağlı)', type: 'text', placeholder: 'Örnek: Gündem: yönetim seçimi ve bütçe' }
    ],
    'Mevlit': [
      { key: 'ad', label: 'Kimin ruhuna okunacak? (ad soyad)', type: 'text', required: true, placeholder: 'Örnek: Hasan Kaya' },
      { key: 'cins', label: 'Merhum mu, merhume mi?', type: 'choice', opts: ['Merhum', 'Merhume'], def: 'Merhum', help: 'Erkek için Merhum, kadın için Merhume.' },
      { key: 'tarih', label: 'Mevlit günü', type: 'date' },
      { key: 'saat', label: 'Saat', type: 'text', placeholder: 'Örnek: 14:00 ya da İkindi namazından sonra' },
      { key: 'yer', label: 'Yer (cami / salon)', type: 'text', placeholder: 'Örnek: Köprüköy Camii' }
    ]
  };
  function ilanVar(tur) { return !!ILAN_ALANLARI[tur]; }
  function ilanBilgi(tur, c, t) {
    var ph = function (v, yer) { return v || (t ? '[ ' + yer + ' ]' : ''); };
    var gun = c.tarih ? longDate(c.tarih, true) : '', b = [];
    function ekle(k, v, yer) { if (v || t) b.push([k, ph(v, yer)]); }
    ekle('Tarih', gun, 'Tarih');
    if (tur === 'Vefat') {
      if (c.vakit || t) b.push(['Vakit', (c.vakit || '[ Vakit ]') + ' namazını müteakip']);
      ekle('Yer', c.yer, 'Cami / mezarlık'); ekle('Defin', c.defin, 'Defnedileceği yer');
    } else { ekle('Saat', c.saat, 'Saat'); ekle('Yer', c.yer, tur === 'Mevlit' ? 'Cami / salon' : 'Toplantı yeri'); }
    return b;
  }
  function merhum(c) { return c.cins === 'Kadın' || c.cins === 'Merhume' ? 'Merhume' : 'Merhum'; }
  function vefatDua(c) { return (merhum(c) === 'Merhume' ? 'Merhumeye' : 'Merhuma') + ' Allah’tan rahmet; kederli ailesine, yakınlarına ve tüm sevenlerine başsağlığı ve sabır dileriz.'; }
  var TOPLANTI_DAVET = 'Derneğimizin düzenleyeceği toplantıya tüm üyelerimizin ve hemşehrilerimizin katılımı önemle rica olunur.';
  var MEVLIT_DAVET = 'ruhuna ithafen okutulacak olan Mevlid-i Şerif programına tüm üyelerimiz, köylülerimiz ve dostlarımız davetlidir.';
  // duyurunun başlığı ve metni (liste, arama sayfaları, Instagram açıklaması için)
  function ilanMetin(tur, c) {
    c = c || {};
    var ad = String(c.ad || '').trim(), m = [], baslik = '';
    if (tur === 'Vefat') {
      baslik = ad + ' Hakk’ın rahmetine kavuşmuştur';
      m.push((c.giris || VEFAT_GIRIS[0]) + ' ' + ad + (c.yakin ? ' (' + c.yakin + ')' : '') + ' Hakk’ın rahmetine kavuşmuştur.', vefatDua(c));
    } else if (tur === 'Toplantı') {
      baslik = 'Toplantı duyurusu: ' + String(c.konu || '').trim();
      m.push(TOPLANTI_DAVET); if (c.not) m.push(c.not);
    } else {
      baslik = merhum(c) + ' ' + ad + ' için Mevlid-i Şerif';
      m.push(merhum(c) + ' ' + ad + ' ' + MEVLIT_DAVET);
    }
    ilanBilgi(tur, c).forEach(function (s, i) { m.push('• ' + (tur === 'Vefat' && i === 0 ? 'Cenaze tarihi' : s[0]) + ': ' + s[1]); });
    return { baslik: baslik, metin: m.join('\n') };
  }
  // ayraçtaki gül
  var GUL = '<svg class="ik-gul" viewBox="0 0 96 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M6 34c14-2 30-6 46-12 4-1.5 8-3 11-5"/><path d="M22 31c-2-5 1-9 7-10 0 5-3 9-7 10z"/><path d="M23.5 30.5l4.5-8"/>' +
    '<path d="M36 27.5c2-5 7-7 12-5-2 4-7 6-12 5z"/><path d="M37 27l10-4"/><path d="M28 30c-3 2-5 5-4.5 8 3-1 4.5-4.5 4.5-8z"/>' +
    '<g transform="rotate(-25 74 15)"><path d="M64 14c0 7 4.5 11 10 11s10-4 10-11"/><path d="M64 14c2-1 4-1 5 1-1-4 2-7 5-7 3 0 6 3 5 7 1-2 3-2 5-1"/>' +
    '<path d="M69 15c1 3 3 4.5 5 4.5s4-1.5 5-4.5"/><path d="M71 13c0-2 1.5-3 3-3s3 1 3 3c0 1.5-1.2 2.5-2.5 2.5"/><path d="M66 19c2 2 5 3 8 3"/>' +
    '<path d="M82 19c-1 1.5-3 2.6-5 3"/><path d="M70 25c-2 1-4 1-6 0 1.5-1 3-1.5 5-1.5"/><path d="M78 25c2 1 4 1 6 0-1.5-1-3-1.5-5-1.5"/></g></svg>';
  // tur: 'Vefat' | 'Toplantı' | 'Mevlit'; o.kok: sitenin köküne giden yol ('' ya da '../'); o.logo / o.arka: resimlerin adresi (görsel çizerken veri adresi)
  function ilanKart(tur, c, o) {
    c = c || {}; o = o || {};
    var t = !!o.taslak, kok = o.kok || '', logo = o.logo || kok + 'images/logo.png', arka = o.arka || kok + 'images/ilan-arka.jpg';
    var ad = String(c.ad || '').trim(), bilgi = ilanBilgi(tur, c, t), g = '';
    if (tur === 'Vefat') {
      g = '<div class="ik-bas">BAŞIMIZ SAĞ OLSUN</div>' +
        '<p class="ik-giris">' + esc(c.giris || VEFAT_GIRIS[0]) + '</p>' +
        '<p class="ik-ad">' + esc(ad ? ad.toLocaleUpperCase('tr') : '[ VEFAT EDENİN ADI SOYADI ]') + '</p>' +
        (c.yakin ? '<p class="ik-yakin">' + esc(c.yakin) + '</p>' : '') +
        '<p class="ik-giris">Hakk’ın rahmetine kavuşmuştur.</p><p class="ik-metin">' + esc(vefatDua(c)) + '</p>';
    } else if (tur === 'Toplantı') {
      var konu = String(c.konu || '').trim();
      g = '<div class="ik-bas ik-iki">TOPLANTI<br>DUYURUSU</div>' +
        '<p class="ik-ad">' + esc(konu ? konu.toLocaleUpperCase('tr') : '[ TOPLANTI KONUSU / BAŞLIĞI ]') + '</p>' +
        '<p class="ik-metin">' + esc(TOPLANTI_DAVET) + '</p>' + (c.not ? '<p class="ik-not">' + esc(c.not) + '</p>' : '');
    } else {
      g = '<div class="ik-bas ik-uzun">MEVLİD-İ ŞERİF DAVETİ</div>' +
        '<p class="ik-giris ik-merhum">' + esc(c.cins ? merhum(c) : t ? 'Merhum / Merhume' : 'Merhum') + '</p>' +
        '<p class="ik-ad ik-buyuk">' + esc(ad ? ad.toLocaleUpperCase('tr') : '[ AD SOYAD ]') + '</p>' +
        '<p class="ik-metin">' + esc(MEVLIT_DAVET) + '</p>';
    }
    var bt = tur === 'Vefat' ? 'Cenaze Bilgileri' : tur === 'Toplantı' ? 'Toplantı Bilgileri' : 'Program Bilgileri';
    return '<div class="ik' + (o.cls ? ' ' + o.cls : '') + '" style="background-image:url(\'' + esc(arka) + '\')">' +
      '<span class="ik-ort"></span><span class="ik-c1"></span><span class="ik-c2"><i></i><i></i><i></i><i></i></span>' +
      '<img class="ik-wm" src="' + esc(logo) + '" alt="">' +
      '<div class="ik-ic"><img class="ik-logo" src="' + esc(logo) + '" alt="Çeşnigir-Der logosu">' +
      '<div class="ik-ayr"><span></span>' + GUL + '<span></span></div>' + g +
      (bilgi.length ? '<div class="ik-bilgi"><b>' + bt + ':</b>' + bilgi.map(function (s) { return '<span><em>' + esc(s[0]) + ':</em> ' + esc(s[1]) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="ik-ayak">' + esc(DERNEK_TAM.toLocaleUpperCase('tr')) + '<br>(ÇEŞNİGİR-DER)</div></div></div>';
  }
  var ILAN_CSS =
    '.ik{position:relative;overflow:hidden;background:#F6EFE4 center 38%/cover no-repeat;color:#2A2623;text-align:center;font-family:"Source Sans 3",Arial,sans-serif;line-height:1.3;' +
      'padding:2.6em 2.4em 2.2em;display:flex;flex-direction:column;justify-content:center}' +
    '.ik p{margin:0}' +
    // fotoğraf soluk kalsın, yazı okunur olsun: ortası daha açık bir perde
    '.ik-ort{position:absolute;inset:0;background:linear-gradient(180deg,rgba(252,249,243,.58),rgba(252,249,243,.80) 22%,rgba(252,249,243,.82) 70%,rgba(252,249,243,.62))}' +
    '.ik-c1,.ik-c2{position:absolute;pointer-events:none;border:solid #4A4440}' +
    '.ik-c1{inset:.7em;border-width:.13em}.ik-c2{inset:1.05em;border-width:.045em}' +
    '.ik-c2 i{position:absolute;width:.62em;height:.62em;background:#F7F2EA;border:.07em solid #4A4440;transform:rotate(45deg)}' +
    '.ik-c2 i:nth-child(1){left:-.36em;top:-.36em}.ik-c2 i:nth-child(2){right:-.36em;top:-.36em}.ik-c2 i:nth-child(3){left:-.36em;bottom:-.36em}.ik-c2 i:nth-child(4){right:-.36em;bottom:-.36em}' +
    '.ik-wm{position:absolute;left:50%;top:54%;width:86%;transform:translate(-50%,-50%);opacity:.08;filter:grayscale(.4);pointer-events:none}' +
    '.ik-ic{position:relative;display:flex;flex-direction:column;align-items:center}' +
    '.ik-logo{width:6.4em;height:6.4em;display:block;filter:drop-shadow(0 .15em .3em rgba(60,40,20,.4))}' +
    '.ik-ayr{display:flex;align-items:center;width:88%;gap:.5em;margin:.5em 0 .7em;color:#3E3835}' +
    '.ik-ayr span{flex:1;height:.07em;background:linear-gradient(90deg,transparent,#3E3835 35%)}.ik-ayr span:last-child{background:linear-gradient(270deg,transparent,#3E3835 35%)}' +
    '.ik-gul{width:5.4em;height:2.25em;flex:none}' +
    '.ik-bas{font-family:Merriweather,Georgia,serif;font-weight:900;font-size:2.05em;letter-spacing:.03em;color:#332E2B;line-height:1.15;margin-bottom:.5em;text-shadow:0 1px 0 rgba(255,255,255,.6)}' +
    '.ik .ik-iki{font-size:2.5em;margin-bottom:.35em}.ik .ik-uzun{font-size:1.75em;margin-bottom:.7em}' +
    '.ik-giris{font-size:1.15em}.ik .ik-merhum{font-family:Merriweather,Georgia,serif;font-size:1.3em}' +
    '.ik .ik-ad{font-family:Merriweather,Georgia,serif;font-weight:900;font-size:1.6em;color:#1E1A17;margin:.35em 0 .3em;line-height:1.2;text-wrap:balance}' +
    '.ik .ik-buyuk{font-size:2em;margin:.3em 0 .5em}' +
    '.ik .ik-yakin{font-size:1em;color:#4A4440;font-style:italic;margin:-.1em 0 .3em}' +
    '.ik .ik-metin{text-wrap:balance;font-size:1.1em;margin:.85em auto 0;max-width:25em}' +
    '.ik .ik-not{font-size:1.05em;margin:.6em auto 0;max-width:25em;font-style:italic}' +
    '.ik-bilgi{margin-top:1em;font-size:1.1em;display:flex;flex-direction:column;gap:.1em}.ik-bilgi b{font-family:Merriweather,Georgia,serif;font-weight:700}.ik-bilgi em{font-style:normal;font-weight:600}' +
    '.ik-ayak{text-wrap:balance;margin-top:1.4em;font-weight:700;font-size:.74em;letter-spacing:.01em;line-height:1.35}';

  (typeof window !== 'undefined' ? window : globalThis).CD = {
    AY: AY, AY_KISA: AY_KISA, GUN: GUN,
    DUYURU_TURLERI: DUYURU_TURLERI, ETKINLIK_TURLERI: ETKINLIK_TURLERI, PAZAR_TURLERI: PAZAR_TURLERI, REHBER_TURLERI: REHBER_TURLERI, rehberTur: rehberTur,
    slug: slug, badgeClass: badgeClass, esc: esc, pad: pad, normIso: normIso, parts: parts,
    todayIso: todayIso, addDays: addDays, daysBetween: daysBetween, longDate: longDate, relDate: relDate,
    SHARE_COLS: SHARE_COLS, shareId: shareId, sharePath: sharePath, shareVer: shareVer, sharePage: sharePage,
    shortCode: shortCode, shortPath: shortPath, shortPage: shortPage,
    untilText: untilText, imgSrc: imgSrc, linkUrl: linkUrl, telHref: telHref, waHref: waHref, arr: arr,
    ytId: ytId, ytEmbed: ytEmbed, ytFrame: ytFrame, bindShare: bindShare, warmShare: warmShare,
<<<<<<< HEAD
    ILAN_ALANLARI: ILAN_ALANLARI, ilanVar: ilanVar, ilanMetin: ilanMetin, ilanKart: ilanKart, ILAN_CSS: ILAN_CSS,
    MEYDAN: MEYDAN, sb: sb, zaman: zaman, fotoUrl: fotoUrl, fotolar: fotolar, fotolarHtml: fotolarHtml, fotoYukle: fotoYukle
=======
    VAKITLER: VAKITLER, VEFAT_GIRIS: VEFAT_GIRIS, vefatMetin: vefatMetin, vefatIlan: vefatIlan, VEFAT_CSS: VEFAT_CSS,
    MEYDAN: MEYDAN, sb: sb, zaman: zaman, fotoUrl: fotoUrl, fotolar: fotolar, fotolarHtml: fotolarHtml, fotoYukle: fotoYukle,
    uyeEk: uyeEk, uyeEkGonder: uyeEkGonder, boyutYaz: boyutYaz
>>>>>>> origin/main
  };
})();
