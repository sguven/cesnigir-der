/* Sitedeki kayıtları (duyuru, haber, vefat/düğün ilanı, etkinlik; yedek olarak video, fotoğraf, market ilanı, esnaf, Sizden Gelenler)
   Instagram için hazırlar. Günde üç kez çalışan "Çeşnigir-Der · Instagram paylaşımı" zamanlanmış görevi kullanır.

     node araclar/instagram.js saat                şu an paylaşım saati mi: {durum: sabah | normal | yok} (aşağıda "PAYLAŞIM SAATLERİ")
     node araclar/instagram.js bekleyen            bu çalışmada paylaşılabilecek kayıtları listeler (JSON)
     node araclar/instagram.js hazirla [kimlik]    sıradaki TEK kaydı (ya da verilen kaydı) seçer, görsellerini üretir, açıklamayı yazar (JSON)
     node araclar/instagram.js isaretle <kimlik>…  kayıtları paylaşıldı diye işaretler (data/instagram.json)
     node araclar/instagram.js foto-aday [sayı]    onay bekleyen fotoğraf adaylarını linkleri ve çözünürlükleriyle listeler (JSON)
     node araclar/instagram.js foto-onayla <kimlik>…   fotoğrafları onaylı kuyruğa ekler
     node araclar/instagram.js foto-reddet <kimlik>…   fotoğrafları bir daha sorulmayacak şekilde reddeder

   Fotoğraf onayı (Serhat, 30 Kasım 2026): fotoğraflar yalnızca Serhat'ın önceden onayladıkları arasından paylaşılır
   (data/instagram.json "foto_onay"). Onaylı fotoğraf yoksa fotoğraf basamağı atlanır, sıradaki yedeğe geçilir;
   geç gelen onay bir sonraki çalışmada kullanılır.

   Kural (Serhat, 29 Kasım 2026): her çalışmada tek kayıt paylaşılır, hedef günde 3 paylaşım. Paylaşılmış kayıt bir daha paylaşılmaz.
   Sıra (ilk dolu basamaktan seçilir):
     1) son 24 saatte panelden girilen duyurular (vefat, düğün, etkinlik dahil), dosyadaki sırayla
     2) son 24 saatte otomatik eklenen bölge haberleri (rastgele biri)
     3) son 72 saatte eklenmiş, sırası gelmemiş duyuru ya da haber (önce duyuru)
     4) bunlar yoksa günü doldurmak için DENGELİ SEÇİM (Serhat, 2 Aralık 2026): video, fotoğraf, market ilanı, esnaf rehberi,
        Sizden Gelenler yazısı türlerinden hangisinin sırası geldiyse (aşağıda "Dengeli seçim"). Sabit sıra yok.
   Günlük sınır (Serhat, 3 Aralık 2026): günün 3 paylaşımından en fazla 2'si haber ya da duyuru (etkinlik, vefat, düğün ilanı dahil)
   olur. Bugün (İstanbul saatiyle) 2 haber/duyuru paylaşıldıysa 1-3. basamaklar atlanır, 4. basamaktan seçilir; bekleyen
   haber/duyuru 72 saat içinde ertesi günün ilk paylaşımlarına kalır. Paylaşılacak başka tür hiç yoksa haber/duyuru yine paylaşılır.
   "Saat", kaydın bu aracın onu ilk gördüğü andan beri geçen süredir (data/instagram.json "gorulen").

   Özel gün duyuruları (bayram, kandil, anma günleri; araclar/ozel-gun.js sabah ekler) panel duyurusu sayılır, 1. basamaktan o günün ilk paylaşımı olur.
   Tarihimizden Notlar (iki haftada bir pazar araclar/tarih-notu.js ekler): o günün ilk paylaşımıdır (özel gün duyurusu varsa ondan sonra),
   günlük haber/duyuru sınırına sayılmaz ve sınır dolsa da paylaşılır (Serhat, 3 Aralık 2026).
   Hazır ilanlar (panelde Vefat, Toplantı, Mevlit, Özel Gün formuyla girilenler) şablona girmez: sitedeki ilanın kendisi paylaşılır (araclar/ilan-gorseli.js).
   Görseller images/instagram/ altına yazılır: <kimlik>-gonderi.jpg (1080x1350, akış) ve <kimlik>-hikaye.jpg (1080x1920, hikâye).
   Fotoğraf kayıtlarında şablon kullanılmaz: görsel yalnızca fotoğrafın kendisidir (Serhat, 30 Kasım 2026). Dikeyler tam ekran;
   yataylar kırpılmadan sığdırılır, boşluk fotoğrafın bulanık hâliyle dolar.
   Fotoğraflardan görüntü kalitesi en yüksek olan seçilir: kısa kenarı 800 pikselden küçükler atlanır, kalanlar çözünürlüğe göre sıralanır.
   Market'teki araba/araç ilanları otomatik paylaşılmaz (Serhat, 5 Aralık 2026; aracIlani). Elle "hazirla <kimlik>" yine çalışır.
   Instagram görseli raw.githubusercontent.com adresinden çeker: dosyalar main'e gönderildikten sonra paylaşılır. */
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
require(path.join(root, 'ortak.js'));
var C = globalThis.CD;
var SITE = 'https://' + fs.readFileSync(path.join(root, 'CNAME'), 'utf8').trim() + '/';
// Instagram görseli buradan çeker: push'tan hemen sonra hazırdır (Pages yayınını beklemez)
var HAM = 'https://raw.githubusercontent.com/sguven/cesnigir-der/main/';
var STATE = path.join(root, 'data', 'instagram.json'), OUT = path.join(root, 'images', 'instagram');
var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

function read(f, d) { try { return JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8')); } catch (e) { return d; } }
function state() { var s = read('instagram.json', null) || {}; s.paylasilan = s.paylasilan || {}; s.foto_onay = s.foto_onay || {}; s.foto_red = s.foto_red || {}; return s; }
function bugun() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()); }
function tarihYazi(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? (+m[3]) + ' ' + AYLAR[+m[2] - 1] + ' ' + m[1] : ''; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function kisalt(s, n) {
  // ilk paragraf; "Değerli köylülerimiz," gibi kısa hitap satırı varsa atlanır, asıl metin alınır
  var pp = String(s || '').split(/\n\s*\n/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  while (pp.length > 1 && pp[0].length < 90 && /,$/.test(pp[0])) pp.shift();
  s = pp[0] || '';
  if (s.length <= n) return s;
  var cut = s.slice(0, n), i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return i > n * 0.5 ? cut.slice(0, i + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…';
}

function ad(k) { return k.key === 'e' ? k.x.ad : k.key === 'f' ? (k.x.aciklama || 'Köprüköy\'den bir fotoğraf') : k.x.baslik; }
// 1-3. basamak: duyurular, haberler, etkinlikler
function kayitlar() {
  var out = [], t = bugun();
  read('duyurular.json', []).forEach(function (x) { if (x && x.baslik) out.push({ key: 'd', x: x, panel: !x.link }); });
  read('etkinlikler.json', []).forEach(function (x) { if (x && x.ad && String(x.tarih || '') >= t) out.push({ key: 'e', x: x, panel: true }); });
  out.forEach(function (k) { k.kimlik = k.key + '-' + C.shareId(k.key, k.x); });
  return out;
}
// Sizden Gelenler yazıları Supabase'de durur. Bulut görevi Supabase'e erişemediği için GitHub'daki "Sizden Gelenler özeti"
// görevi yayındaki yazıları data/sizden.json'a yazar (araclar/sizden-ozet.js); önce o okunur. Dosya yoksa Supabase denenir,
// ulaşılamazsa bu tür sessizce boş kalır.
function curl(args) { return require('child_process').execFileSync('curl', ['-sS', '-f', '-m', '12'].concat(args), { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 3e7 }); }
function sizden() {
  var ozet = read('sizden.json', null);
  if (Array.isArray(ozet)) return ozet.filter(function (x) { return x && x.id != null && x.baslik; });
  try {
    var r = JSON.parse(curl(['-H', 'apikey: ' + C.MEYDAN.key, C.MEYDAN.url + '/forum_konular?select=id,baslik,metin,ad,created_at,fotolar&order=created_at.desc&limit=40']).toString('utf8'));
    return (Array.isArray(r) ? r : []).filter(function (x) { return x && x.id != null && x.baslik; });
  } catch (e) { return []; }
}
// Fotoğrafın en ve boyu (JPEG/PNG başlığından; okunamazsa 0x0, yani paylaşılmaz)
var FOTO_MIN = 800;
function boyut(fp) {
  try {
    var b = fs.readFileSync(fp);
    if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    for (var i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xFF) { i++; continue; }
      var m = b[i + 1];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      i += 2 + b.readUInt16BE(i + 2);
    }
  } catch (e) {}
  return { w: 0, h: 0 };
}
// Paylaşılabilecek kalitedeki fotoğraflar, en kalitelisi önce: kısa kenarı FOTO_MIN pikselden küçükler atlanır;
// kalanlar piksel sayısına, eşitse dosya boyutuna (daha çok ayrıntı) göre büyükten küçüğe sıralanır (Serhat, 30 Kasım 2026).
function fotoKimlik(x) { return 'f-' + path.basename(x.foto).replace(/\.[a-z0-9]+$/i, ''); }
function kaliteliFotolar() {
  return read('galeri.json', []).filter(function (x) { return x && x.foto && fs.existsSync(path.join(root, x.foto)); })
    .map(function (x) { var fp = path.join(root, x.foto), b = boyut(fp); return { x: x, w: b.w, h: b.h, kb: fs.statSync(fp).size }; })
    .filter(function (o) { return Math.min(o.w, o.h) >= FOTO_MIN; })
    .sort(function (a, b) { return (b.w * b.h - a.w * a.h) || (b.kb - a.kb); });
}
// 4. basamak: günü doldurmak için, öncelik sırasıyla. Yaşa bakılmaz; yalnızca daha önce paylaşılmamış olanlar.
// tumFotolar: elle verilen kimlik için onay aranmaz (hazirla <kimlik>)
// Paylaşılmış bir duyuru aynı içeriği anlatıyorsa (ör. "Sitemize ilk videomuz eklendi: Köprüköy - Hacı Erbek belgeseli"),
// o içerik yedek olarak bir daha paylaşılmaz. 28 Kasım'da duyurusu paylaşılan Hacı Erbek belgeseli 2 Aralık'ta video olarak
// yeniden paylaşılmıştı; kimlikleri farklı (d-… / v-…) olduğu için yakalanmamıştı (Serhat, 2 Aralık 2026).
function sade(t) { return String(t || '').toLocaleLowerCase('tr').replace(/[^a-z0-9çğıöşü]+/g, ' ').trim(); }
function duyurudaGecen(s) {
  var metinler = kayitlar().filter(function (k) { return k.key === 'd' && s.paylasilan[k.kimlik]; })
    .map(function (k) { var x = k.x; return { yazi: sade([x.baslik, x.metin].join(' ')), ham: [x.baslik, x.metin, x.link, x.foto, x.dugme_link].join(' ') }; });
  return function (key, x) {
    var ad = sade(key === 'f' ? x.aciklama : x.baslik), yt = key === 'v' && C.ytId(x.link);
    return metinler.some(function (m) {
      if (yt && m.ham.indexOf(yt) >= 0) return true;                       // videonun YouTube kimliği duyuruda
      if (key === 'f' && x.foto && m.ham.indexOf(x.foto) >= 0) return true;  // fotoğraf duyurunun resmi
      return ad.length >= 12 && (' ' + m.yazi + ' ').indexOf(' ' + ad + ' ') >= 0;   // adı duyuruda aynen geçiyor
    });
  };
}
/* Market'teki araba/araç ilanı mı? (Serhat, 5 Aralık 2026: bu ilanlar Instagram'a otomatik gitmez.)
   pazar.json'da kategori alanı yok; başlık ve açıklamadaki kelimelere bakılır. "araç gereç" gibi alet anlamı sayılmaz. */
var ARAC_KELIME = /(^| )(araba\S*|otomobil\S*|oto|otom|vasıta\S*|binek|kamyonet\S*|pikap\S*|minibüs\S*|panelvan\S*|cip|suv|sedan|hatchback|station wagon|motosiklet\S*|motor ?bisiklet\S*|ruhsat\S*|plaka\S*|kilometre\S*|tramer\S*|hasar kayd\S*|boyasız|değişensiz|otomatik vites|manuel vites|dizel|benzinli|lpg ?li|renault|fiat|tofaş|toyota|volkswagen|vw|hyundai|opel|peugeot|citroen|dacia|skoda|honda|bmw|mercedes|audi|nissan|kia|ford|chevrolet|seat|suzuki|mitsubishi|isuzu|volvo|mazda|togg)( |$)/;
var ARAC_SOZ = /(^| )(araç|aracı|aracım|aracımı|aracımız|araçlar\S*)( |$)(?!gereç)/;
var KM_MODEL = /\b(19|20)\d\d model\b|\b\d{1,3}(\.\d{3})+ ?km\b|\b\d{4,} ?km\b|\b\d+ ?bin ?km\b/;   // yalnız binlerce km (araç kilometresi), "yola 2 km" değil
function aracIlani(x) {
  var t = String([x.baslik, x.aciklama, x.metin].join(' ')).toLocaleLowerCase('tr');
  var y = t.replace(/[^a-z0-9çğıöşü]+/g, ' ').replace(/\s+/g, ' ').trim();
  return ARAC_KELIME.test(y) || ARAC_SOZ.test(y) || KM_MODEL.test(t);
}

function yedekler(s, tumFotolar) {
  var out = [], gecti = duyurudaGecen(s);
  function ekle(key, yedek, liste, kimlik) {
    liste.forEach(function (x) { var k = { key: key, x: x, panel: false, yedek: yedek, kimlik: key + '-' + kimlik(x) }; if (!s.paylasilan[k.kimlik] && !gecti(key, x)) out.push(k); });
  }
  // Videolar yalnız kendi kapak resmi varsa paylaşılır; kapak yoksa videoya alakasız görsel konmasın diye atlanır (1 Aralık 2026)
  ekle('v', 'video', read('videolar.json', []).filter(function (x) { return x && x.baslik && x.link && videoKapak(x); }), function (x) { return C.ytId(x.link) || C.shareId('d', x); });
  // Fotoğraflar yalnızca Serhat'ın onayladıklarından (s.foto_onay); onaylı yoksa bu basamak boş kalır
  var f = kaliteliFotolar().map(function (o) { return o.x; })
    .filter(function (x) { return tumFotolar || (s.foto_onay || {})[fotoKimlik(x)]; });
  ekle('f', 'fotoğraf', f, function (x) { return fotoKimlik(x).slice(2); });
  // Araba/araç ilanları Instagram'da otomatik paylaşılmaz (Serhat, 5 Aralık 2026); sitede Market'te durur
  ekle('i', 'market', read('pazar.json', []).filter(function (x) { return x && x.baslik && !aracIlani(x); }), function (x) { return C.shareId('i', x); });
  ekle('r', 'esnaf', read('rehber.json', []).filter(function (x) { return x && x.baslik; }), function (x) { return C.shareId('r', x); });
  ekle('s', 'sizden gelenler', sizden(), function (x) { return x.id; });
  return out;
}

/* Dengeli seçim (Serhat, 2 Aralık 2026). Eski sabit sıra (önce bütün videolar, sonra bütün fotoğraflar…) bir hafta yalnız video,
   bir hafta yalnız fotoğraf paylaştırıyordu. Artık her çalışmada her tür için bir puan hesaplanır, en yüksek puanlı türün sıradaki kaydı seçilir:
     + türün son paylaşımından beri geçen gün (en çok 30; hiç paylaşılmadıysa 30): uzun süredir görünmeyen türün sırası gelir
     + bekleyen (paylaşılmamış) kayıt sayısı: 3 × log2(1 + sayı); birikmiş tür biraz öne çıkar ama tek başına baskın olmaz
     + son 7 günde siteye eklenmiş paylaşılmamış kayıt varsa 6: yeni gelen içerik bayatlamadan paylaşılır
     + Sizden Gelenler 2 (köylünün kendi yazısı, ilgi çeker)
     − son 7 günde bu türden yapılan her paylaşım için 3: haftalık denge
     − bugün bu türden paylaşım yapıldıysa 20: aynı gün aynı tür tekrar etmez (başka tür kalmadıysa yine seçilebilir)
     Instagram'daki en son paylaşım bu türdense (duyuru/haber de sayılır) tür bu çalışmada seçilmez: aynı tür üst üste gelmez.
     Bu kural yalnız başka tür yoksa çiğnenir.
   Tür içinde sıra: video ve market en yenisi, fotoğraf en kalitelisi (onaylılardan).
   Esnaf ve Sizden Gelenler "en yeni/sıradaki" ile seçilmez (Serhat, 3 Aralık 2026):
     Sizden Gelenler: paylaşılmamışlar arasından en uzun (en çok yazılı) olan; eşitse fotoğraflı olan.
     Esnaf: kategoriye göre dağıtılır. Son 30 günde Instagram'da en az çıkmış kategori seçilir (eşitse en uzun süredir çıkmayan,
     o da eşitse rastgele); en son paylaşılan esnafın kategorisi, başka kategori varsa üst üste seçilmez. O kategoriden
     paylaşılmamış bir esnaf rastgele seçilir. */
var TURLER = { v: 'video', f: 'fotoğraf', i: 'market', r: 'esnaf', s: 'sizden gelenler' };
var TUR_ARTI = { s: 2 };
function onek(kimlik) { return String(kimlik).split('-')[0]; }
// kaydın siteye eklendiği gün (bilinmiyorsa '')
function eklenme(k) {
  var x = k.x, t = x.tarih || x.created_at || '';
  if (!t && k.key === 'f') { var m = /(\d{4}-\d{2}-\d{2})/.exec(x.foto || ''); t = m ? m[1] : ''; }
  return String(t).slice(0, 10);
}
function denge(s, adaylar, now) {
  now = now || Date.now();
  var gecmis = Object.keys(s.paylasilan).map(function (id) { return { tur: onek(id), t: Date.parse(s.paylasilan[id]) || 0 }; })
    .sort(function (a, b) { return b.t - a.t; });
  var sonTur = gecmis.length ? gecmis[0].tur : '', gun = bugun();
  var hafta = new Date(now - 7 * 864e5).toISOString().slice(0, 10);
  function gunu(t) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(t)); }
  var turler = {};
  adaylar.forEach(function (k) { (turler[k.key] = turler[k.key] || []).push(k); });
  var puanlar = Object.keys(turler).map(function (key) {
    var liste = turler[key], son = gecmis.filter(function (g) { return g.tur === key; });
    var gunGecti = son.length ? Math.min(30, (now - son[0].t) / 864e5) : 30;
    var haftaSay = son.filter(function (g) { return now - g.t < 7 * 864e5; }).length;
    var bugunSay = son.filter(function (g) { return gunu(g.t) === gun; }).length;
    var yeni = liste.some(function (k) { var e = eklenme(k); return e && e >= hafta; });
    var p = gunGecti + 3 * Math.log2(1 + liste.length) + (yeni ? 6 : 0) + (TUR_ARTI[key] || 0) - 3 * haftaSay - (bugunSay ? 20 : 0);
    return {
      key: key, tur: TURLER[key], puan: Math.round(p * 10) / 10, ustuste: key === sonTur, bekleyen: liste.length,
      neden: (son.length ? 'son paylaşım ' + Math.floor(gunGecti) + ' gün önce' : 'hiç paylaşılmadı') + ', ' + liste.length + ' bekleyen' +
        (yeni ? ', yeni eklenen var' : '') + (haftaSay ? ', bu hafta ' + haftaSay + ' kez' : '') + (bugunSay ? ', bugün paylaşıldı' : '') +
        (key === sonTur ? ', en son paylaşım bu türden (üst üste olmaz)' : '')
    };
  });
  // üst üste gelecek tür sona; kalanlar puana göre (eşitse sabit tür sırası)
  var sira = Object.keys(TURLER);
  puanlar.sort(function (a, b) { return (a.ustuste - b.ustuste) || (b.puan - a.puan) || (sira.indexOf(a.key) - sira.indexOf(b.key)); });
  return puanlar;
}
// tür içindeki sıra
function karistir(l, rnd) { for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
function yaziUzunlugu(x) { return String(x.metin || '').replace(/\s+/g, ' ').trim().length; }
// Esnaf kategorilerinin sırası: son 30 günde en az paylaşılan önce; en son paylaşılan esnafın kategorisi (başka varsa) sona.
function esnafKategorileri(s, liste, now, rnd) {
  now = now || Date.now(); rnd = rnd || Math.random;
  var katOf = {};   // paylaşılmış esnafın kategorisi sitedeki kaydından bulunur
  read('rehber.json', []).forEach(function (x) { if (x && x.baslik) katOf['r-' + C.shareId('r', x)] = C.rehberTur(x.tur); });
  liste.forEach(function (k) { katOf[k.kimlik] = C.rehberTur(k.x.tur); });
  var gecmis = Object.keys(s.paylasilan || {}).filter(function (id) { return onek(id) === 'r' && katOf[id]; })
    .map(function (id) { return { kat: katOf[id], t: Date.parse(s.paylasilan[id]) || 0 }; }).sort(function (a, b) { return b.t - a.t; });
  var sonKat = gecmis.length ? gecmis[0].kat : '';
  var katlar = [];
  liste.forEach(function (k) { var c = katOf[k.kimlik]; if (katlar.indexOf(c) < 0) katlar.push(c); });
  var bilgi = karistir(katlar, rnd).map(function (c) {
    var son = gecmis.filter(function (g) { return g.kat === c; });
    return { kat: c, say: son.filter(function (g) { return now - g.t < 30 * 864e5; }).length, sonT: son.length ? son[0].t : 0, ustuste: c === sonKat };
  });
  // karıştırıldıktan sonra kararlı sıralama: tam eşitlikte rastgele kalır
  bilgi.sort(function (a, b) { return (a.ustuste - b.ustuste) || (a.say - b.say) || (a.sonT - b.sonT); });
  return { sira: bilgi, katOf: katOf };
}
function turIciSira(key, liste, s, now, rnd) {
  var l = liste.slice();
  rnd = rnd || Math.random;
  function yeniOnce(a, b) { return eklenme(b) < eklenme(a) ? -1 : eklenme(b) > eklenme(a) ? 1 : 0; }
  function fotolu(x) { return !!(x.foto || C.fotolar(x).length); }
  if (key === 'v' || key === 'i') l.sort(yeniOnce);
  else if (key === 'r') {
    // data/instagram.json "ilk_olmasin": bu kayıtlar İLK esnaf paylaşımı olmaz; bir esnaf paylaşıldıktan sonra öteki esnaflar gibi
    // rastgele seçime girer (Serhat, 3 Aralık 2026: müzik organizasyonu ilk çıkan esnaf olmasın).
    var ilkMi = !Object.keys((s && s.paylasilan) || {}).some(function (id) { return onek(id) === 'r'; });
    var dis = ilkMi ? (s && s.ilk_olmasin) || {} : {};
    var once = l.filter(function (k) { return !dis[k.kimlik]; }), geri = l.filter(function (k) { return dis[k.kimlik]; });
    var e = esnafKategorileri(s || { paylasilan: {} }, once, now, rnd), out = [];
    e.sira.forEach(function (b) { out = out.concat(karistir(once.filter(function (k) { return e.katOf[k.kimlik] === b.kat; }), rnd)); });
    return out.concat(karistir(geri, rnd));
  }
  else if (key === 's') l.sort(function (a, b) { return (yaziUzunlugu(b.x) - yaziUzunlugu(a.x)) || (fotolu(b.x) - fotolu(a.x)) || yeniOnce(a, b); });
  return l;   // fotoğraflar kaliteliFotolar() sırasında gelir
}
// yedekleri dengeli seçime göre sıralar: kazanan türün kayıtları önce
function dengeliYedekler(s) {
  var adaylar = yedekler(s), puanlar = denge(s, adaylar), out = [];
  puanlar.forEach(function (p, i) {
    turIciSira(p.key, adaylar.filter(function (k) { return k.key === p.key; }), s)
      .forEach(function (k) { k.puan = p.puan; k.neden = p.neden; k.tur_sirasi = i + 1; out.push(k); });
  });
  return out;
}
var HABER_GUNLUK = 2;                 // bir günde en fazla bu kadar haber/duyuru (Serhat, 3 Aralık 2026)
// bugün (İstanbul) paylaşılan haber/duyuru sayısı: d- (duyuru, haber, ilan) ve e- (etkinlik) kimlikleri
// Tarihimizden Notlar (araclar/tarih-notu.js) bu sınıra sayılmaz (Serhat, 3 Aralık 2026)
function tarihNotuKimlikleri() {
  var o = {};
  read('duyurular.json', []).forEach(function (x) { if (x && x.tarih_notu && x.baslik) o['d-' + C.shareId('d', x)] = 1; });
  return o;
}
function bugunHaberSayisi(s, now) {
  var gun = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(now)), notlar = tarihNotuKimlikleri();
  return Object.keys(s.paylasilan).filter(function (id) {
    var t = Date.parse(s.paylasilan[id]);
    return (onek(id) === 'd' || onek(id) === 'e') && !notlar[id] && t && new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(t)) === gun
      && !sabahPaylasimi(t);   // sabah slotu paylaşımları sınıra sayılmaz (Serhat, 4 Aralık 2026)
  }).length;
}
var YENI_SAAT = 24, TAZE_SAAT = 72;   // 24 saat: "bugünün" kaydı; 72 saate kadar sırası gelmeyenler de paylaşılabilir, sonrası eski sayılır
function kaydet(s) { fs.writeFileSync(STATE, JSON.stringify(s, null, 2) + '\n'); }
// Yeni kayıtların ilk görülme anını yazar; paylaşılabilecekleri öncelik sırasıyla döndürür (her birinde sira: 1-4).
function bekleyen(nowArg) {
  var s = state(), now = nowArg || Date.now(), all = kayitlar(), degisti = false;
  s.gorulen = s.gorulen || {};
  all.forEach(function (k) { if (!s.paylasilan[k.kimlik] && !s.gorulen[k.kimlik]) { s.gorulen[k.kimlik] = new Date(now).toISOString(); degisti = true; } });
  Object.keys(s.gorulen).forEach(function (id) {            // dosya büyümesin: paylaşılanları ve 30 günden eskileri at
    if (s.paylasilan[id] || now - Date.parse(s.gorulen[id]) > 30 * 864e5) { delete s.gorulen[id]; degisti = true; }
  });
  if (degisti) kaydet(s);
  var acik = all.filter(function (k) { return !s.paylasilan[k.kimlik]; });
  acik.forEach(function (k) { k.yas = (now - Date.parse(s.gorulen[k.kimlik])) / 36e5; });
  function al(sira, f) { return acik.filter(f).map(function (k) { k.sira = sira; return k; }); }
  var out = al(1, function (k) { return k.panel && k.yas < YENI_SAAT; })
    .concat(al(2, function (k) { return !k.panel && k.yas < YENI_SAAT; }))
    .concat(al(3, function (k) { return k.panel && k.yas >= YENI_SAAT && k.yas < TAZE_SAAT; }))
    .concat(al(3, function (k) { return !k.panel && k.yas >= YENI_SAAT && k.yas < TAZE_SAAT; }));
  var yedek = function () { return dengeliYedekler(s).map(function (k) { k.sira = 4; return k; }); };
  // Önce gelenler (Serhat, 3 Aralık 2026): o günün özel gün duyurusu, sonra pazar günkü Tarihimizden Notlar.
  // Not o günün (İstanbul) ilk paylaşımıdır (özel gün varsa ondan sonraki) ve günlük haber/duyuru sınırına bakılmadan paylaşılır.
  var gun = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(now));
  var ozel = out.filter(function (k) { return k.sira === 1 && k.x.tur === 'Özel Gün'; });
  var notu = acik.filter(function (k) { return k.key === 'd' && k.x.tarih_notu && C.normIso(k.x.tarih) === gun; })
    .map(function (k) { k.sira = 1; k.neden = 'Tarihimizden Notlar: pazarın ilk paylaşımı, günlük sınıra sayılmaz'; return k; });
  var once = ozel.concat(notu);
  if (once.length) out = once.concat(out.filter(function (k) { return once.indexOf(k) < 0; }));
  if (out.length && out[0] !== notu[0] && out[0] !== ozel[0] && bugunHaberSayisi(s, now) >= HABER_GUNLUK) {   // günlük haber/duyuru sınırı doldu: başka tür varsa o
    var y = yedek();
    if (y.length) return y.map(function (k) { k.neden = 'bugün ' + bugunHaberSayisi(s, now) + ' haber/duyuru paylaşıldı (sınır ' + HABER_GUNLUK + '); ' + (k.neden || ''); return k; });
  }
  return out.length ? out : yedek();
}
// PAYLAŞIM SAATLERİ (Serhat, 4 Aralık 2026): otomatik paylaşımlar öğlen bölge haberleri (14:00) siteye girdikten sonra başlar.
// Sabah slotu yalnız "öncelikli" kayıtlar içindir: özel gün tebriği, panelden girilen duyuru/ilan/etkinlik (son 24 saat) ve pazar günkü
// Tarihimizden Notlar. Bunlar yoksa sabah paylaşım yapılmaz. Sabah paylaşımları günlük kotaya (GUNLUK_TOPLAM = 3, HABER_GUNLUK = 2)
// sayılmaz (Serhat, 4 Aralık 2026): öğleden sonraki 3 slot her gün çalışır. Zamanlanmış görev bu saatlerde uyanır ve önce `saat` komutunu çalıştırır; saatleri değiştirmek için
// yalnız burayı ve görevin cron saatlerini (uyanma saatleri) değiştirmek yeter.
var SAATLER = {
  sabah: { 1: '08:40', 2: '08:40', 3: '08:40', 4: '08:40', 5: '08:40', 6: '09:40', 7: '09:40' },   // 1 Pazartesi … 7 Pazar
  normal: ['15:40', '18:40', '20:40']
};
var GUNLUK_TOPLAM = 3, GECIKME_DK = 80;
function istanbul(now) {
  var p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
    .formatToParts(new Date(now)).forEach(function (x) { p[x.type] = x.value; });
  return { gun: p.year + '-' + p.month + '-' + p.day, dk: +p.hour * 60 + +p.minute, hg: { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday] };
}
function dakika(hhmm) { var a = hhmm.split(':'); return +a[0] * 60 + +a[1]; }
// Öğleden sonraki ilk slottan (5 dk pay) önce yapılan paylaşım sabah paylaşımıdır: kotaya sayılmaz
function sabahPaylasimi(t) { return istanbul(t).dk < dakika(SAATLER.normal[0]) - 5; }
// Bugün (İstanbul) yapılan paylaşımların İstanbul dakikaları
function bugunPaylasimlar(s, now) {
  var bugun = istanbul(now).gun, seen = {};
  return Object.keys(s.paylasilan).map(function (id) { return s.paylasilan[id]; })
    .filter(function (t) { if (seen[t]) return false; seen[t] = 1; return Date.parse(t) && istanbul(Date.parse(t)).gun === bugun; })   // aynı anda işaretlenenler tek paylaşım
    .map(function (t) { return istanbul(Date.parse(t)).dk; });
}
// Şu an hangi slot: { durum: 'sabah' | 'normal' | 'yok', slot, neden }
function saat(nowArg) {
  var s = state(), now = nowArg || Date.now(), t = istanbul(now), yapilan = bugunPaylasimlar(s, now);
  var slotlar = [{ ad: SAATLER.sabah[t.hg], tur: 'sabah' }].concat(SAATLER.normal.map(function (x) { return { ad: x, tur: 'normal' }; }));
  var aktif = slotlar.filter(function (x) { var d = dakika(x.ad); return t.dk >= d - 5 && t.dk < d + GECIKME_DK; })[0];
  if (!aktif) return { durum: 'yok', neden: 'şu an paylaşım saati değil (sabah ' + SAATLER.sabah[t.hg] + ', sonra ' + SAATLER.normal.join(', ') + ')' };
  var bas = dakika(aktif.ad) - 5;
  if (yapilan.some(function (d) { return d >= bas; })) return { durum: 'yok', slot: aktif.ad, neden: aktif.ad + ' paylaşımı zaten yapıldı' };
  var kota = yapilan.filter(function (d) { return d >= dakika(SAATLER.normal[0]) - 5; }).length;   // sabah paylaşımları sayılmaz
  if (aktif.tur === 'normal' && kota >= GUNLUK_TOPLAM) return { durum: 'yok', slot: aktif.ad, neden: 'bugün öğleden sonra ' + kota + ' paylaşım yapıldı (günlük ' + GUNLUK_TOPLAM + ')' };
  return { durum: aktif.tur, slot: aktif.ad, neden: aktif.tur === 'sabah' ? 'sabah: yalnız özel gün, panel duyurusu ve Tarihimizden Notlar' : 'öğleden sonra: bütün türler' };
}
// Sabah slotunda paylaşılabilecekler: özel gün, Tarihimizden Notlar, son 24 saatte panelden girilenler
function sabahFiltre(b) { return b.filter(function (k) { return k.sira === 1 && (k.panel || (k.x && k.x.tarih_notu)); }); }
function sec() {
  var b = bekleyen();
  if (saat().durum === 'sabah') b = sabahFiltre(b);
  if (!b.length) return [];
  var ilk = b.filter(function (k) { return k.sira === b[0].sira && k.panel === b[0].panel && k.yedek === b[0].yedek; });
  // panel kayıtları ve yedekler sırayla, haberler rastgele
  return [b[0].sira < 4 && !b[0].panel ? ilk[Math.floor(Math.random() * ilk.length)] : ilk[0]];
}

function etiketler(k) {
  var x = k.x, t = String(x.tur || '').toLocaleLowerCase('tr'), e = ['#Köprüköy', '#Keskin', '#Kırıkkale', '#ÇeşnigirDer'];
  e.push(k.key === 'e' ? '#köyetkinlikleri' : k.key === 'i' ? '#köypazarı' : k.key === 'v' ? '#köyvideoları' : k.key === 'f' ? '#köyfotoğrafları' : k.key === 'r' ? '#esnafrehberi' : k.key === 's' ? '#sizdengelenler' : t === 'vefat' ? '#vefat' : t === 'özel gün' ? '#özelgünler' : t === 'tarihten' ? '#tarih' : '#köyhaberleri');
  return e.join(' ');
}
// Instagram açıklamasında bağlantıya dokunulamaz: okuyanı profildeki (biyografideki) bağlantıya yönlendiririz,
// elle yazılabilsin diye sitenin kısa, yalın adresi de verilir (Serhat, 27 Kasım 2026)
var DETAY = 'Ayrıntılar profildeki linkte 👉 cesnigirder.org';         // etkinlik, pazar ilanı
var DETAY_VIDEO = 'Videoyu izlemek için profildeki linkte 👉 cesnigirder.org (Fotoğraf & Video)';
var DETAY_FOTO = 'Daha fazla fotoğraf profildeki linkte 👉 cesnigirder.org (Fotoğraf & Video)';
var DETAY_SIZDEN = 'Yazının tamamı profildeki linkte 👉 cesnigirder.org (Sizden Gelenler)';
var DETAY_HABER = 'Haberin tamamı profildeki linkte 👉 cesnigirder.org';   // duyuru, haber, vefat…
// Esnaf paylaşımlarında açıkça yazılır (Serhat, 3 Aralık 2026): dernek esnaftan reklam ücreti almaz.
var UCR_KART = 'Ücretsiz paylaşımdır · Derneğimiz köylülerimizi desteklemek için reklam ücreti almaz.';
var UCRETSIZ = 'Bu paylaşım ücretsizdir. Derneğimiz köylülerimizi ve esnafımızı desteklemek amacıyla hiçbir reklam ücreti almaz.';
// Ziyaretçi içeriği paylaşımlarında okuyanı kendi içeriğini göndermeye çağırırız (Serhat, 5 Aralık 2026).
// Düğme adları sitedekiyle aynı; haber, duyuru, etkinlik ve Tarihten notlarında yoktur.
var DAVET = {
  f: '📷 Siz de köyümüzden fotoğraf göndermek isterseniz: cesnigirder.org › Fotoğraf & Video › "Fotoğraf gönderin"',
  v: '🎬 Siz de video göndermek isterseniz: cesnigirder.org › Fotoğraf & Video › "Video gönderin"',
  s: '✍️ Siz de yazmak isterseniz: cesnigirder.org › Sizden Gelenler › "Siz de yazın"',
  r: '🏪 Siz de işletmenizi eklemek isterseniz: cesnigirder.org › Esnaf Rehberi › "İşletmenizi ekleyin"',
  i: '🛒 Siz de ilan vermek isterseniz: cesnigirder.org › Market › "İlan ver"'
};
// Sitedeki kısa sorumluluk notunun aynısı (app.js SORUMLULUK, Serhat 5 Aralık 2026): yalnız Market ve Esnaf Rehberi.
var SORUMLULUK_IG = {
  i: 'ℹ️ İlan, sahibine aittir; derneğimiz alım satımda taraf değildir.',
  r: 'ℹ️ Bilgiler işletme sahibine aittir; derneğimiz alışverişte taraf değildir.'
};
function metin(k) {
  var m = metinGovde(k);
  return [m, DAVET[k.key], SORUMLULUK_IG[k.key]].filter(Boolean).join('\n\n');
}
function metinGovde(k) {
  var x = k.x, tur = String(x.tur || (k.key === 'i' ? 'İlan' : '')).toLocaleUpperCase('tr'), a = [];
  if (k.key === 'e') {
    a.push((tur ? tur + ': ' : '') + x.ad);
    a.push([tarihYazi(x.tarih), x.saat, x.yer].filter(Boolean).join(' · '));
    a.push(DETAY);
  } else if (k.key === 'i') {
    a.push((tur ? tur + ': ' : '') + x.baslik + (x.fiyat ? ' · ' + x.fiyat + ' ₺' : ''));
    if (x.aciklama) a.push(kisalt(x.aciklama, 400));
    a.push(DETAY);
  } else if (k.key === 'v') {
    a.push('VİDEO: ' + x.baslik);
    if (x.aciklama) a.push(kisalt(x.aciklama, 400));
    if (x.gonderen) a.push('Gönderen: ' + x.gonderen);
    a.push(DETAY_VIDEO);
  } else if (k.key === 'f') {
    a.push(x.aciklama || 'Köprüköy\'den bir fotoğraf');
    if (x.gonderen) a.push('Gönderen: ' + x.gonderen);
    if (x.kaynak) a.push('Fotoğraf: ' + x.kaynak);   // arşiv fotoğraflarında atıf zorunlu (CC BY-NC-ND)
    a.push(DETAY_FOTO);
  } else if (k.key === 'r') {
    a.push('ESNAF REHBERİ: ' + x.baslik);
    if (x.aciklama) a.push(kisalt(x.aciklama, 400));
    if (x.adres) a.push(x.adres);
    a.push('İletişim bilgileri profildeki linkte 👉 cesnigirder.org (Esnaf Rehberi)');
    a.push(UCRETSIZ);
  } else if (k.key === 's') {
    a.push('SİZDEN GELENLER: ' + x.baslik);
    if (x.metin) a.push(kisalt(x.metin, 520));
    if (x.ad) a.push('Yazan: ' + x.ad);
    a.push(DETAY_SIZDEN);
  } else if (C.ilanVar(x.tur) && x.ilan) {
    // hazır ilan (vefat, toplantı, mevlit): satırları korunur (başsağlığı mesajları Instagram'da paylaşılmaz)
    if (x.tur === 'Özel Gün') {   // özel gün tebriği/anması (araclar/ozel-gun.js): görseldeki metnin aynısı, "ayrıntılar" satırı yok
      a.push(String(x.ilan.ad || x.baslik).toLocaleUpperCase('tr'));
      a.push(String(x.metin || ''));
      return a.join('\n\n');
    }
    a.push(x.tur === 'Vefat' ? 'BAŞIMIZ SAĞ OLSUN' : x.tur === 'Toplantı' ? 'TOPLANTI DUYURUSU' + (x.ilan.konu ? ': ' + x.ilan.konu : '') : 'MEVLİD-İ ŞERİF DAVETİ');
    a.push(String(x.metin || '').replace(/^• /gm, ''));
    a.push(DETAY);
  } else {
    a.push((tur ? tur + ': ' : '') + x.baslik);
    if (x.metin) a.push(kisalt(x.metin, 520));
    a.push((x.kaynak && x.link ? 'Kaynak: ' + x.kaynak + '\n' : '') + DETAY_HABER);
  }
  return a.join('\n\n');
}
function aciklama(list) {
  var govde = list.map(metin).join('\n\n· · ·\n\n');
  var et = []; list.forEach(function (k) { etiketler(k).split(' ').forEach(function (e) { if (et.indexOf(e) < 0) et.push(e); }); });
  return (govde + '\n\n' + et.slice(0, 6).join(' ')).slice(0, 2150);
}

var LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'images', 'logo-160.png')).toString('base64');   // derneğin sarı logosu
// Videonun kapak resmi: panelde fotoğraf verildiyse o, yoksa GitHub'ın indirdiği YouTube kapağı (images/video-kapak/, araclar/video-kapak.js).
// Görev bulutta YouTube'a erişemez; kapak burada yoksa video paylaşılmaz.
function videoKapak(x) {
  if (x.foto && fs.existsSync(path.join(root, x.foto))) return path.join(root, x.foto);
  var id = C.ytId(x.link), fp = id && path.join(root, 'images', 'video-kapak', id + '.jpg');
  return fp && fs.existsSync(fp) ? fp : '';
}
// Fotoğrafı sitede olmayan Sizden Gelenler yazısı: ilk fotoğrafı indirilir. İndirilemezse sitenin kapağı kullanılır.
function uzakFoto(k) {
  if (k.uzak !== undefined) return k.uzak;
  var u = '', x = k.x;
  if (k.key === 's') { var f = C.fotolar(x)[0]; if (f) u = C.fotoUrl(f); }
  k.uzak = '';
  if (u) try {
    var b = curl([u]);
    if (b.length > 2000 && b[0] === 0xFF && b[1] === 0xD8) { var p = path.join(require('os').tmpdir(), 'ig-' + k.kimlik.replace(/[^a-z0-9-]/gi, '') + '.jpg'); fs.writeFileSync(p, b); k.uzak = p; }
  } catch (e) {}
  return k.uzak;
}
function kartHtml(k, hikaye) {
  var x = k.x, baslik = ad(k);
  var tur = (k.key === 'v' ? 'Video' : k.key === 'f' ? 'Fotoğraf' : k.key === 'r' ? 'Esnaf Rehberi' : k.key === 's' ? 'Sizden Gelenler' : String(x.tur || (k.key === 'i' ? 'İlan' : 'Duyuru'))).toLocaleUpperCase('tr');
  var alt = k.key === 'e' ? [tarihYazi(x.tarih), x.saat, x.yer].filter(Boolean).join(' · ')
    : k.key === 'i' ? (x.fiyat ? x.fiyat + ' ₺' : '') : k.key === 'v' || k.key === 'f' ? (x.gonderen ? 'Gönderen: ' + x.gonderen : '')
    : k.key === 'r' ? [x.tur, x.kisi].filter(Boolean).join(' · ') : k.key === 's' ? (x.ad ? 'Yazan: ' + x.ad : '') : x.olay_tarihi ? x.olay_tarihi   // "Tarihten" yazıları: olayın tarihi
    : [tarihYazi(x.tarih), x.link ? x.kaynak : ''].filter(Boolean).join(' · ');
  var fp = k.key === 'v' ? videoKapak(x) : x.foto && fs.existsSync(path.join(root, x.foto)) ? path.join(root, x.foto) : '';
  fp = fp || uzakFoto(k) || path.join(root, 'images', 'kapak-paylasim.jpg');
  var foto = 'data:image/' + (/\.png$/i.test(fp) ? 'png' : /\.webp$/i.test(fp) ? 'webp' : 'jpeg') + ';base64,' + fs.readFileSync(fp).toString('base64');
  var n = String(baslik || '').length, fs0 = hikaye ? (n > 90 ? 58 : n > 60 ? 66 : 76) : (n > 90 ? 50 : n > 60 ? 58 : 68);
  var H = hikaye ? 1920 : 1350, fotoH = hikaye ? 690 : 700, ust = hikaye ? 250 : 0;
  return '<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>' +
    '*{box-sizing:border-box;margin:0;padding:0}body{width:1080px;height:' + H + 'px;background:#FAF6EF;color:#231A14;font-family:"Poppins","Source Sans 3",Arial,sans-serif;overflow:hidden;position:relative}' +
    '.ust{height:' + ust + 'px;background:#7A2E1C}' +
    '.foto{height:' + fotoH + 'px;background:#EFE6D6;position:relative;overflow:hidden}' +
    '.foto .bg{position:absolute;inset:-40px;background-size:cover;background-position:center;filter:blur(28px) brightness(.85)}' +
    '.foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.foto img.dol{object-fit:cover}' +
    '.govde{padding:44px 64px 0}' +
    '.tur{display:inline-block;background:#7A2E1C;color:#fff;font-weight:700;font-size:30px;letter-spacing:.06em;padding:10px 26px;border-radius:999px}' +
    'h1{font-family:"Lora",Merriweather,Georgia,serif;font-weight:700;font-size:' + fs0 + 'px;line-height:1.18;margin-top:28px;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}' +
    '.alt{margin-top:24px;font-size:34px;color:#5A4C40;font-weight:500}' +
    '.ucr{margin-top:22px;font-size:28px;line-height:1.3;color:#7A2E1C;font-weight:600}' +
    '.ucr-h{color:#fff;font-size:38px;line-height:1.35;font-weight:600;text-align:center;padding:48px 80px 0}.ucr-h b{display:block;font-size:40px;font-weight:700;color:#F3D9A4;margin-bottom:18px}' +
    '.ayak{position:absolute;left:0;right:0;bottom:' + (hikaye ? 350 : 0) + 'px;height:118px;background:#7A2E1C;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 64px;font-size:34px}' +
    '.ayak .ad{display:flex;align-items:center;gap:22px}.ayak img{width:92px;height:92px;display:block}' +
    '.ayak b{font-family:"Lora",Georgia,serif;font-size:42px;letter-spacing:.02em}' +
    '.dip{position:absolute;left:0;right:0;bottom:0;height:' + (hikaye ? 350 : 0) + 'px;background:#5A1F12}' +
    '</style></head><body><div class="ust"></div><div class="foto"><div class="bg" style="background-image:url(\'' + foto + '\')"></div>' +
    '<img src="' + foto + '" onload="if(this.naturalWidth/this.naturalHeight>1.25)this.className=\'dol\'"></div>' +
    '<div class="govde"><span class="tur">' + esc(tur) + '</span><h1' + (k.key === 'r' ? ' style="-webkit-line-clamp:3"' : '') + '>' + esc(baslik) + '</h1>' + (alt ? '<div class="alt">' + esc(alt) + '</div>' : '') +
    (k.key === 'r' && !hikaye ? '<div class="ucr">' + UCR_KART + '</div>' : '') + '</div>' +
    '<div class="ayak"><div class="ad"><img src="' + LOGO + '"><b>ÇEŞNİGİR-DER</b></div><span>cesnigirder.org</span></div><div class="dip">' + (k.key === 'r' && hikaye ? '<div class="ucr-h"><b>İletişim ve ayrıntılar: cesnigirder.org › Esnaf Rehberi</b>' + UCR_KART + '</div>' : '') + '</div></body></html>';
}

// Fotoğraf kayıtları şablonsuz paylaşılır: yalnızca fotoğrafın kendisi (yazı, logo, çerçeve yok) (Serhat, 30 Kasım 2026).
// Dikey fotoğraflar kareyi tamamen doldurur. Yatay fotoğraflar kırpılmaz: tamamı ortada görünür, üstte ve altta kalan boşluk
// aynı fotoğrafın bulanık hâliyle doldurulur (Serhat, 30 Kasım 2026).
function fotoHtml(k) {
  var fp = path.join(root, k.x.foto), b = boyut(fp), yatay = b.w > b.h;
  var foto = 'data:image/' + (/\.png$/i.test(fp) ? 'png' : /\.webp$/i.test(fp) ? 'webp' : 'jpeg') + ';base64,' + fs.readFileSync(fp).toString('base64');
  return '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#000;position:relative}' +
    '.bg{position:absolute;inset:-60px;background:url(\'' + foto + '\') center/cover;filter:blur(40px) brightness(.7)}' +
    'img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:' + (yatay ? 'contain' : 'cover') + ';object-position:center}</style></head><body>' +
    (yatay ? '<div class="bg"></div>' : '') + '<img src="' + foto + '"></body></html>';
}

// Sizden Gelenler yazısı sitedeki yazı sayfasının ekran görüntüsü gibi çizilir (Serhat, 2 Aralık 2026): sitenin başlığı,
// yazanın adı ve tarihi, konu, başlık, yazının metni, varsa fotoğrafı ve ilk cevaplar. Yazı uzunsa kısaltılır.
function sizdenHtml(k, hikaye) {
  var x = k.x, H = hikaye ? 1920 : 1350;
  var fp = x.foto && fs.existsSync(path.join(root, x.foto)) ? path.join(root, x.foto) : uzakFoto(k);
  var foto = fp ? 'data:image/jpeg;base64,' + fs.readFileSync(fp).toString('base64') : '';
  var bas = String(x.ad || '?').trim().split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toLocaleUpperCase('tr');
  var n = String(x.metin || '').length, uzun = foto ? (hikaye ? 520 : 300) : (hikaye ? 900 : 620);
  var mfs = foto ? 34 : n > 400 ? 34 : n > 160 ? 38 : 46;
  var cev = (x.cevaplar || []).slice(0, foto ? 1 : 2);
  var sayi = x.cevap_sayisi || (x.cevaplar || []).length;
  function zaman(t) { return tarihYazi(t); }
  return '<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>' +
    '*{box-sizing:border-box;margin:0;padding:0}body{width:1080px;height:' + H + 'px;background:#FAF6EF;color:#231A14;font-family:"Source Sans 3","Poppins",Arial,sans-serif;overflow:hidden;position:relative}' +
    '.bar{height:' + (hikaye ? 230 : 140) + 'px;background:#7A2E1C;color:#fff;display:flex;align-items:flex-end;padding:0 56px ' + (hikaye ? 34 : 26) + 'px;gap:20px}' +
    '.bar img{width:84px;height:84px}.bar b{font-family:"Lora",Georgia,serif;font-size:40px;display:block}.bar span{font-size:28px;opacity:.85}' +
    // kısa yazıda kart boşlukta tepede kalmasın: başlık şeridiyle alt şerit arasında ortalanır, yazı büyür
    '.sayfa{position:absolute;left:0;right:0;top:' + (hikaye ? 230 : 140) + 'px;bottom:' + (hikaye ? 216 : 96) + 'px;padding:' + (hikaye ? 54 : 36) + 'px 48px;display:flex;flex-direction:column;justify-content:center}' +
    '.kart{background:#fff;border:2px solid #E5DACB;border-radius:22px;padding:34px 38px;box-shadow:0 6px 24px rgba(60,30,10,.08)}' +
    '.by{display:flex;align-items:center;gap:18px;margin-bottom:20px}.av{width:76px;height:76px;border-radius:50%;background:#7A2E1C;color:#fff;font-weight:700;font-size:30px;display:flex;align-items:center;justify-content:center;flex:none}' +
    '.by b{font-size:34px;display:block}.by small{font-size:26px;color:#6B5D50}' +
    '.kat{display:inline-block;background:#F3E3DC;color:#7A2E1C;font-weight:700;font-size:24px;padding:6px 18px;border-radius:999px;margin-bottom:16px}' +
    'h1{font-family:"Lora",Georgia,serif;font-size:' + (String(x.baslik).length > 60 ? 46 : 54) + 'px;line-height:1.18;margin-bottom:18px}' +
    '.metin{font-size:' + mfs + 'px;line-height:1.45;color:#3A2E25;white-space:pre-line}' +
    '.foto{margin-top:22px;height:' + (hikaye ? 560 : 400) + 'px;border-radius:14px;overflow:hidden;background:#EFE6D6}.foto img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.say{margin-top:22px;font-size:28px;font-weight:700;color:#7A2E1C}' +
    '.cev{margin-top:16px;background:#FAF6EF;border:2px solid #EDE3D5;border-radius:16px;padding:20px 26px;font-size:29px;line-height:1.4}.cev b{display:block;font-size:27px;margin-bottom:4px}' +
    '.ayak{position:absolute;left:0;right:0;bottom:' + (hikaye ? 120 : 0) + 'px;height:96px;background:#7A2E1C;color:#fff;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:600}' +
    (hikaye ? '.dip{position:absolute;left:0;right:0;bottom:0;height:120px;background:#5A1F12}' : '') +
    '</style></head><body>' +
    '<div class="bar"><img src="' + LOGO + '"><div><b>ÇEŞNİGİR-DER</b><span>Sizden Gelenler</span></div></div>' +
    '<div class="sayfa"><div class="kart">' +
    '<div class="by"><span class="av">' + esc(bas) + '</span><div><b>' + esc(x.ad || '') + '</b><small>' + esc(zaman(x.created_at)) + '</small></div></div>' +
    (x.kategori ? '<span class="kat">' + esc(x.kategori) + '</span>' : '') +
    '<h1>' + esc(x.baslik) + '</h1><div class="metin">' + esc(kisaltTam(x.metin, uzun)) + '</div>' +
    (foto ? '<div class="foto"><img src="' + foto + '"></div>' : '') +
    (sayi ? '<div class="say">💬 ' + sayi + ' cevap</div>' : '') +
    cev.map(function (c) { return '<div class="cev"><b>' + esc(c.ad) + '</b>' + esc(kisaltTam(c.metin, 160)) + '</div>'; }).join('') +
    '</div></div><div class="ayak">Devamı ve cevaplar: cesnigirder.org</div>' + (hikaye ? '<div class="dip"></div>' : '') +
    // sığmazsa önce cevaplar, sonra metnin sonu kısaltılır (kart alttaki şeride değmesin)
    '<script>(function(){var k=document.querySelector(".kart"),m=document.querySelector(".metin"),sinir=document.querySelector(".ayak").getBoundingClientRect().top-30;' +
    'function tas(){return k.getBoundingClientRect().bottom>sinir}var c;while(tas()&&(c=document.querySelectorAll(".cev")).length)c[c.length-1].remove();' +
    'var t=m.textContent.replace(/…$/,"");while(tas()&&t.length>40){t=t.slice(0,t.lastIndexOf(" ",t.length-8)).replace(/[\\s,.;:]+$/,"");m.textContent=t+"…"}})()</script></body></html>';
}
// paragrafları koruyarak kısaltır
function kisaltTam(t, n) {
  t = String(t || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (t.length <= n) return t;
  var cut = t.slice(0, n);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), n * 0.6)).replace(/[\s,.;:]+$/, '') + '…';
}

// kimlik verilirse sıradan bağımsız o kaydı hazırlar (elle yeniden paylaşım için, ör. Atatürk 1919 yazısı)
async function hazirla(kimlik) {
  var list = kimlik ? kayitlar().concat(yedekler({ paylasilan: {} }, true)).filter(function (k) { return k.kimlik === kimlik; }) : sec();
  if (!list.length) { console.log(JSON.stringify({ kayitlar: [] })); return; }
  fs.mkdirSync(OUT, { recursive: true });
  var { chromium } = require('playwright'), br = await chromium.launch();
  for (var k of list) {
    for (var hik of [false, true]) {
      var dosya = k.kimlik + (hik ? '-hikaye' : '-gonderi') + '.jpg';
      if (k.key === 'd' && C.ilanVar(k.x.tur) && k.x.ilan) {
        // hazır ilan (Serhat, 2 Aralık 2026): sitedeki ilanın aynısı. GitHub'ın çizdiği görsel varsa o, yoksa burada çizilir.
        var hazir = hik ? k.x.ilan_hikaye : k.x.foto;
        if (!k.x.ilan_ciz && hazir && /^images\/ilan\//.test(hazir) && fs.existsSync(path.join(root, hazir))) fs.copyFileSync(path.join(root, hazir), path.join(OUT, dosya));
        else await require('./ilan-gorseli.js').ciz(br, k.x.tur, k.x.ilan, path.join(OUT, dosya), hik);
      } else {
        var pg = await br.newPage({ viewport: { width: 1080, height: hik ? 1920 : 1350 } });
        await pg.setContent(k.key === 'f' ? fotoHtml(k) : k.key === 's' ? sizdenHtml(k, hik) : kartHtml(k, hik), { waitUntil: 'load' });
        await pg.waitForTimeout(250);
        await pg.screenshot({ path: path.join(OUT, dosya), type: 'jpeg', quality: 88 });
        await pg.close();
      }
      k[hik ? 'hikaye' : 'gonderi'] = HAM + 'images/instagram/' + dosya;
    }
  }
  await br.close();
  console.log(JSON.stringify({
    aciklama: aciklama(list),
    kayitlar: list.map(function (k) {
      return { kimlik: k.kimlik, tur: k.yedek || k.x.tur || '', sira: k.sira || 0, neden: k.neden || '', baslik: ad(k), gonderi: k.gonderi, hikaye: k.hikaye,
        dosyalar: ['images/instagram/' + k.kimlik + '-gonderi.jpg', 'images/instagram/' + k.kimlik + '-hikaye.jpg'] };
    })
  }, null, 2));
}

module.exports = { saat: saat, sabahFiltre: sabahFiltre, bekleyen: bekleyen, bugunHaberSayisi: bugunHaberSayisi, denge: denge, yedekler: yedekler, turIciSira: turIciSira, esnafKategorileri: esnafKategorileri, aracIlani: aracIlani, metin: metin, state: state };
var cmd = require.main === module ? process.argv[2] : null;
if (cmd === 'saat') {
  console.log(JSON.stringify(saat(), null, 2));
} else if (cmd === 'bekleyen') {
  var bk = bekleyen();
  if (saat().durum === 'sabah') bk = sabahFiltre(bk);   // sabah slotunda yalnız öncelikli kayıtlar
  console.log(JSON.stringify(bk.map(function (k) { var o = { kimlik: k.kimlik, tur: k.yedek || k.x.tur || '', baslik: ad(k), panel: k.panel, sira: k.sira }; if (k.puan != null) { o.puan = k.puan; o.neden = k.neden; } return o; }), null, 2));
} else if (cmd === 'hazirla') {
  hazirla(process.argv[3]).catch(function (e) { console.error(e); process.exit(1); });
} else if (cmd === 'isaretle') {
  var s = state(), now = new Date().toISOString();
  process.argv.slice(3).forEach(function (id) { s.paylasilan[id] = s.paylasilan[id] || now; });
  if (s.gorulen) process.argv.slice(3).forEach(function (id) { delete s.gorulen[id]; });
  kaydet(s);
  console.log(Object.keys(s.paylasilan).length + ' kayıt işaretli');
} else if (cmd === 'foto-aday') {
  // Onaya sunulacak fotoğraflar: kaliteli, paylaşılmamış, onaylanmamış ve reddedilmemiş olanlar, en kalitelisi önce
  var s = state(), n = +process.argv[3] || 5;
  var adaylar = kaliteliFotolar().filter(function (o) { var id = fotoKimlik(o.x); return !s.paylasilan[id] && !s.foto_onay[id] && !s.foto_red[id]; });
  var onayli = kaliteliFotolar().filter(function (o) { var id = fotoKimlik(o.x); return s.foto_onay[id] && !s.paylasilan[id]; }).length;
  console.log(JSON.stringify({
    onayli_bekleyen: onayli, aday_toplam: adaylar.length,
    adaylar: adaylar.slice(0, n).map(function (o) {
      return { kimlik: fotoKimlik(o.x), aciklama: o.x.aciklama || '', gonderen: o.x.gonderen || '', boyut: o.w + 'x' + o.h, link: SITE + o.x.foto };
    })
  }, null, 2));
} else if (cmd === 'foto-onayla' || cmd === 'foto-reddet') {
  var s = state(), now = new Date().toISOString(), hedef = cmd === 'foto-onayla' ? s.foto_onay : s.foto_red, diger = cmd === 'foto-onayla' ? s.foto_red : s.foto_onay;
  var gecerli = kaliteliFotolar().map(function (o) { return fotoKimlik(o.x); });
  process.argv.slice(3).forEach(function (id) {
    if (gecerli.indexOf(id) < 0) { console.error('Bilinmeyen ya da düşük kaliteli fotoğraf: ' + id); return; }
    hedef[id] = hedef[id] || now; delete diger[id];
  });
  kaydet(s);
  console.log(Object.keys(s.foto_onay).length + ' onaylı, ' + Object.keys(s.foto_red).length + ' reddedilmiş fotoğraf');
} else if (cmd !== null) {
  console.log('Kullanım: node araclar/instagram.js saat | bekleyen | hazirla [kimlik] | isaretle <kimlik>… | foto-aday [sayı] | foto-onayla <kimlik>… | foto-reddet <kimlik>…');
}
