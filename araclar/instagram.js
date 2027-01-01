/* Sitedeki kayıtları (duyuru, haber, vefat/düğün ilanı, etkinlik; yedek olarak video, fotoğraf, market ilanı, esnaf, Sizden Gelenler)
   Instagram için hazırlar. Günde üç kez çalışan "Çeşnigir-Der · Instagram paylaşımı" zamanlanmış görevi kullanır.

     node araclar/instagram.js saat                şu an paylaşım saati mi: {durum: sabah | normal | yok} (aşağıda "PAYLAŞIM SAATLERİ")
     node araclar/instagram.js bekleyen            bu çalışmada paylaşılabilecek kayıtları listeler (JSON)
     node araclar/instagram.js hazirla [kimlik]    sıradaki TEK kaydı (ya da verilen kaydı) seçer, görsellerini üretir, açıklamayı yazar (JSON)
     node araclar/instagram.js isaretle <kimlik>…  kayıtları paylaşıldı diye işaretler (data/instagram.json)
     node araclar/instagram.js neden               son seçimin (ya da boş geçişin) nedenini cümleyle yazar
     node araclar/instagram.js stok                paylaşılabilir yedek stoğu ve uyarılar (JSON)
     node araclar/instagram.js performans <dosya>  Windsor gönderi verisinden data/instagram-performans.json'u yazar
     node araclar/instagram.js foto-aday [sayı]    onay bekleyen fotoğraf adaylarını linkleri ve çözünürlükleriyle listeler (JSON)
     node araclar/instagram.js foto-onayla <kimlik>…   fotoğrafları onaylı kuyruğa ekler
     node araclar/instagram.js foto-reddet <kimlik>…   fotoğrafları bir daha sorulmayacak şekilde reddeder
     node araclar/instagram.js elle-gun [YYYY-AA-GG] [açıklama…]   o güne elle hazırlanmış Reels/gönderi var: ekstralar ertesi güne kalır
     node araclar/instagram.js elle-gun-sil <YYYY-AA-GG>          kaydı kaldırır (komutsuz "elle-gun" kayıtları listeler)

   ELLE PAYLAŞIM GÜNÜ (Serhat, 14 Aralık 2026): "Ben sana Reels ya da post hazırlayıp verdiğimde o gün kendi algoritmandan foto, video,
   Sizden Gelenler veya esnaf paylaşma; o gün sırası geldiyse bir sonraki güne bırak." data/instagram.json "elle_gun" (tarih → açıklama)
   listesindeki günlerde ekstralar (video, fotoğraf, market, esnaf, Sizden Gelenler) aday olmaz; sırası gelen ekstra paylaşılmadığı için
   stok aralığı dolmuş kalır ve ertesi gün (haber yoksa) öne geçer. Haber/duyuru, özel gün ve Tarih notu o gün de aynen paylaşılır.
   Ekstra ertelendiği için slot boş kalırsa yerine yalnız hikâye bölge haberi de konmaz. Elle paylaşımlar "paylasilan"a yazılmaz.

   Fotoğraf onayı (Serhat, 30 Kasım 2026): fotoğraflar yalnızca Serhat'ın önceden onayladıkları arasından paylaşılır
   (data/instagram.json "foto_onay"). Onaylı fotoğraf yoksa fotoğraf basamağı atlanır, sıradaki yedeğe geçilir;
   geç gelen onay bir sonraki çalışmada kullanılır.

   Kural (Serhat, 29 Kasım 2026): her çalışmada tek kayıt paylaşılır; 10 Aralık 2026'dan beri günde 1 normal paylaşım (19.40) + yalnız
   öncelikli kayıt için sabah 09.40 (aşağıda "PAYLAŞIM SAATLERİ"); hedef sayı yok, zayıf içerikle slot doldurulmaz (Serhat, 6 Aralık 2026). Paylaşılmış kayıt bir daha paylaşılmaz.
   SEÇİM (Serhat onayı, 5 Aralık 2026): eski yaş basamakları (24 saat / 72 saat / dolgu) yerine PUANLI SEÇİM (aşağıda, bekleyen()):
   önce sert kurallar (araba yok, foto ön onayı, öğleden sonra en çok 2 haber/duyuru, bölge haberi en çok 48 saat, başlıktaki tarihi
   geçmiş haber yok, sabah slotu yalnız öncelikli kayıt), sonra özel gün ve Tarih notu, sonra puan: sınıf tabanı, tazelik, yerellik
   (Köprüköy > Keskin > Kırıkkale), aciliyet, tür dengesi, saat uyumu, Instagram performansı, stok, kalite. Zayıf aday (ESIK altı) varsa
   slot boş geçer; yedek günde en çok 1, garanti paylaşım yok, 0 olabilir (Serhat, 6 Aralık 2026). Her seçim data/instagram.json "gunluk"a yazılır (`neden` komutu).
   Günlük sınır (Serhat, 3 Aralık 2026): günün öğleden sonra paylaşımlarından en fazla 2'si (HABER_GUNLUK) haber ya da duyuru (etkinlik, vefat,
   düğün ilanı dahil) olur. 10 Aralık'tan beri öğleden sonra tek paylaşım olduğu için bu sınır fiilen devreye girmez; günde en çok 1 haber
   akışa gider (sabah slotundaki öncelikli kayıt hariç), ama paylaşım sayısı yeniden artarsa sınır hazır durur; bekleyen haber/duyuru ertesi günün paylaşımlarına kalır (bölge haberi 48, panel duyurusu 72 saate kadar). Paylaşılacak başka tür
   hiç yoksa da sınır aşılmaz (6 Aralık 2026'dan beri; önce yine paylaşılıyordu).
   "Saat", kaydın bu aracın onu ilk gördüğü andan beri geçen süredir (data/instagram.json "gorulen").

   Özel gün duyuruları (bayram, kandil, anma günleri; araclar/ozel-gun.js sabah ekler) yalnız kendi gününde, o günün ilk paylaşımıdır.
   Tarihimizden Notlar (iki haftada bir pazar araclar/tarih-notu.js ekler): o günün ilk paylaşımıdır (özel gün duyurusu varsa ondan sonra),
   günlük haber/duyuru sınırına sayılmaz ve sınır dolsa da paylaşılır (Serhat, 3 Aralık 2026).
   Hazır ilanlar (panelde Vefat, Toplantı, Mevlit, Özel Gün formuyla girilenler) şablona girmez: sitedeki ilanın kendisi paylaşılır (araclar/ilan-gorseli.js).
   Görseller images/instagram/ altına yazılır: <kimlik>-gonderi.jpg (1080x1350, akış) ve <kimlik>-hikaye.jpg (1080x1920, hikâye).
   Fotoğraf kayıtlarında şablon kullanılmaz: görsel yalnızca fotoğrafın kendisidir (Serhat, 30 Kasım 2026). Dikeyler tam ekran;
   yataylar kırpılmadan sığdırılır, boşluk fotoğrafın bulanık hâliyle dolar.
   Fotoğraflardan görüntü kalitesi en yüksek olan seçilir: kısa kenarı 800 pikselden küçükler atlanır, kalanlar çözünürlüğe göre sıralanır.
   Market sitede kapalıyken (ortak.js MARKET_GOSTER = false, 8 Aralık 2026) market ilanları ve Market duyurusu aday olmaz, stok uyarısı yazılmaz.
   Market'teki araba/araç ilanları otomatik paylaşılmaz (Serhat, 5 Aralık 2026; aracIlani). Elle "hazirla <kimlik>" yine çalışır.
   Vefat/cenaze/taziye duyuruları kendiliğinden hiç paylaşılmaz (Serhat, 12 Aralık 2026; cenazeDuyurusu). Yalnız panelden istenirse,
   yalnız hikâye olarak gider (Serhat, 31 Aralık 2026; "hazirla <kimlik> yalniz-hikaye", araclar/instagram-panel.js).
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
function state() { var s = read('instagram.json', null) || {}; s.paylasilan = s.paylasilan || {}; s.elle_gun = s.elle_gun || {}; s.foto_onay = s.foto_onay || {}; s.foto_red = s.foto_red || {}; s.haric = s.haric || {}; return panelEkle(s); }
/* Panelden "Instagram'da paylaş" ile gidenler (data/instagram-panel.json, araclar/instagram-panel.js; Serhat, 30 Aralık 2026) paylaşılmış sayılır:
   görev aynı kaydı bir daha paylaşmaz. Yalnız bellekte eklenir, kaydet() bunları instagram.json'a yazmaz (hata olan istek yeniden denenebilsin). */
var PANEL = {};
// istek hâlâ geçerli mi: "istendi" 2 saat içinde işlenmediyse (iş akışı hiç çalışmadıysa) sayılmaz; "hata" paylaşılmamıştır
function panelTaze(p) { return !!p && p.durum !== 'hata' && (p.durum !== 'istendi' || Date.now() - Date.parse(p.zaman) < 2 * 36e5); }
function panelEkle(s) {
  var o = (read('instagram-panel.json', null) || {}).istekler || {};
  PANEL = {};
  Object.keys(o).forEach(function (id) { if (/^ramazan-/.test(id)) return;   // günlük Ramazan paylaşımı (ramazan-ig.js): sıraya ve sınırlara karışmaz
    if (!s.paylasilan[id] && panelTaze(o[id])) s.paylasilan[id] = PANEL[id] = o[id].guncel || o[id].zaman; });
  return s;
}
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
/* Vefat/cenaze/taziye duyuruları Instagram'da kendiliğinden paylaşılmaz (Serhat, 12 Aralık 2026): ne otomatik görev ne elle "hazirla <kimlik>".
   Tek yol paneldeki "Instagram hikâyesinde paylaş" düğmesidir: yalnız hikâye, akış gönderisi yok (Serhat, 31 Aralık 2026).
   Sitede aynen durur. Panelin Vefat türü ve başlığında bu kelimeler geçen duyuru/etkinlik sayılır (yalnız başlık: metinde
   "vefat ilanları" gibi geçen başka duyurular elenmesin). Bölge haberindeki kaza/ölüm haberi bu kurala girmez. */
var CENAZE_KELIME = /(^| )(vefat\S*|cenaze\S*|taziye\S*|başsağlığı\S*|baş sağlığı\S*|başımız sağ olsun|rahmetine kavuş\S*|rahmete kavuş\S*|rahmetli\S*|defnedil\S*|toprağa veril\S*|ahirete irtihal\S*|mevla\S* kavuş\S*)( |$)/;
function cenazeDuyurusu(x) {
  if (!x) return false;
  if (x.tur === 'Vefat') return true;
  var t = String(x.baslik || x.ad || '').toLocaleLowerCase('tr').replace(/[’']/g, '').replace(/[^a-z0-9çğıöşüâî]+/g, ' ').replace(/\s+/g, ' ').trim();
  return CENAZE_KELIME.test(t);
}
// 1-3. basamak: duyurular, haberler, etkinlikler. hepsi: vefat duyuruları da (yalnız geçmiş paylaşımların türünü bulmak için)
function kayitlar(hepsi) {
  var out = [], t = bugun();
  // Market kapalıyken (ortak.js MARKET_GOSTER) Market'i anlatan duyuru da paylaşılmaz
  read('duyurular.json', []).forEach(function (x) { if (x && x.baslik && !C.ileriTarihli(x) && (C.MARKET_GOSTER || !C.marketDuyurusu(x)) && (hepsi || !cenazeDuyurusu(x))) out.push({ key: 'd', x: x, panel: !x.link }); });
  read('etkinlikler.json', []).forEach(function (x) { if (x && x.ad && String(x.tarih || '') >= t && (hepsi || !cenazeDuyurusu(x))) out.push({ key: 'e', x: x, panel: true }); });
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
// ama Serhat'ın foto_onay'a aldığı fotoğraf küçük de olsa kalır (Serhat, 20 Aralık 2026: "küçük de olsa Köyümüzden'in hepsini ekle");
// kalanlar piksel sayısına, eşitse dosya boyutuna (daha çok ayrıntı) göre büyükten küçüğe sıralanır (Serhat, 30 Kasım 2026).
function fotoKimlik(x) { return 'f-' + path.basename(x.foto).replace(/\.[a-z0-9]+$/i, ''); }
function kaliteliFotolar() {
  var onay = (read('instagram.json', null) || {}).foto_onay || {};
  return read('galeri.json', []).filter(function (x) { return x && x.foto && fs.existsSync(path.join(root, x.foto)); })
    .map(function (x) { var fp = path.join(root, x.foto), b = boyut(fp); return { x: x, w: b.w, h: b.h, kb: fs.statSync(fp).size }; })
    .filter(function (o) { return Math.min(o.w, o.h) >= FOTO_MIN || onay[fotoKimlik(o.x)]; })   // Serhat onayladıysa küçük de olsa paylaşılır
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
      // adı duyuruda aynen geçiyor. Sizden Gelenler başlıkları genel olabilir ("Çeşnigir Derneği"): onlarda en az 25 harf (7 Aralık 2026)
      return ad.length >= (key === 's' ? 25 : 12) && (' ' + m.yazi + ' ').indexOf(' ' + ad + ' ') >= 0;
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

/* data/instagram.json "haric": Serhat'ın Instagram'da hiç paylaşılmasını istemediği kayıtlar (kimlik → not). Sitede durur, yalnız aday olmaz. */
function yedekler(s, tumFotolar) {
  var out = [], gecti = duyurudaGecen(s);
  function ekle(key, yedek, liste, kimlik) {
    liste.forEach(function (x) { var k = { key: key, x: x, panel: false, yedek: yedek, kimlik: key + '-' + kimlik(x) }; if (!s.paylasilan[k.kimlik] && !(s.haric || {})[k.kimlik] && !gecti(key, x)) out.push(k); });
  }
  // Videolar yalnız kendi kapak resmi varsa paylaşılır; kapak yoksa videoya alakasız görsel konmasın diye atlanır (1 Aralık 2026)
  ekle('v', 'video', read('videolar.json', []).filter(function (x) { return x && x.baslik && x.link && videoKapak(x); }), function (x) { return C.ytId(x.link) || C.shareId('d', x); });
  // Fotoğraflar yalnızca Serhat'ın onayladıklarından (s.foto_onay); onaylı yoksa bu basamak boş kalır
  var f = kaliteliFotolar().map(function (o) { return o.x; })
    .filter(function (x) { return tumFotolar || (s.foto_onay || {})[fotoKimlik(x)]; });
  ekle('f', 'fotoğraf', f, function (x) { return fotoKimlik(x).slice(2); });
  // Araba/araç ilanları Instagram'da otomatik paylaşılmaz (Serhat, 5 Aralık 2026); sitede Market'te durur
  // Market sitede kapalıyken (ortak.js MARKET_GOSTER, Serhat 8 Aralık 2026) ilanlar hiç aday olmaz
  if (C.MARKET_GOSTER) ekle('i', 'market', read('pazar.json', []).filter(function (x) { return x && x.baslik && !aracIlani(x); }), function (x) { return C.shareId('i', x); });
  ekle('r', 'esnaf', read('rehber.json', []).filter(function (x) { return x && x.baslik; }), function (x) { return C.shareId('r', x); });
  ekle('s', 'sizden gelenler', sizden(), function (x) { return x.id; });
  return out;
}

/* Tür içinde sıra (Serhat, 2-3 Aralık 2026): video ve market en yenisi, fotoğraf en kalitelisi (onaylılardan).
   Esnaf ve Sizden Gelenler "en yeni/sıradaki" ile seçilmez:
     Sizden Gelenler: uzunluk bakılmaz (Serhat, 7 Aralık 2026); fotoğraflı olan önce, sonra en yeni.
     Esnaf: kategoriye göre dağıtılır. Son 30 günde Instagram'da en az çıkmış kategori seçilir (eşitse en uzun süredir çıkmayan,
     o da eşitse rastgele); en son paylaşılan esnafın kategorisi, başka kategori varsa üst üste seçilmez. O kategoriden
     paylaşılmamış bir esnaf rastgele seçilir.
   Türler arası seçim artık aşağıdaki PUANLI SEÇİM'dedir (eski "Dengeli seçim" puanı oraya katıldı). */
function onek(kimlik) { return String(kimlik).split('-')[0]; }
// kaydın siteye eklendiği gün (bilinmiyorsa '')
function eklenme(k) {
  var x = k.x, t = x.tarih || x.created_at || '';
  if (!t && k.key === 'f') { var m = /(\d{4}-\d{2}-\d{2})/.exec(x.foto || ''); t = m ? m[1] : ''; }
  return String(t).slice(0, 10);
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
  else if (key === 's') l.sort(function (a, b) { return (fotolu(b.x) - fotolu(a.x)) || yeniOnce(a, b); });   // uzunluk bakılmaz (Serhat, 7 Aralık 2026)
  return l;   // fotoğraflar kaliteliFotolar() sırasında gelir
}
var HABER_GUNLUK = 2;                 // bir günde en fazla bu kadar haber/duyuru (Serhat, 3 Aralık 2026). Günde 1 normal paylaşımla (GUNLUK_TOPLAM) fiilen etkisiz
// bugün (İstanbul) paylaşılan haber/duyuru sayısı: d- (duyuru, haber, ilan) ve e- (etkinlik) kimlikleri
// Tarihimizden Notlar (araclar/tarih-notu.js) bu sınıra sayılmaz (Serhat, 3 Aralık 2026)
function tarihNotuKimlikleri() {
  var o = {};
  read('duyurular.json', []).forEach(function (x) { if (x && x.tarih_notu && x.baslik) o['d-' + C.shareId('d', x)] = 1; });
  return o;
}
function bugunHaberSayisi(s, now) {
  var vefat = {}; kayitlar(true).forEach(function (k) { if (cenazeDuyurusu(k.x)) vefat[k.kimlik] = true; });   // panelden yalnız hikâyeye giden vefat ilanı sınıra sayılmaz
  var gun = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(now)), notlar = tarihNotuKimlikleri();
  return Object.keys(s.paylasilan).filter(function (id) {
    var t = Date.parse(s.paylasilan[id]);
    return (onek(id) === 'd' || onek(id) === 'e') && !notlar[id] && !vefat[id] && t && new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(t)) === gun
      && !sabahPaylasimi(t);   // sabah slotu paylaşımları sınıra sayılmaz (Serhat, 4 Aralık 2026)
  }).length;
}
var YENI_SAAT = 24;                   // panel duyurusu/acil haber "bugünün" kaydı sayılır (sabah slotu için)
var HABER_MAX_SAAT = 48;              // bölge haberi en çok 48 saat paylaşılabilir (gece haber kuralıyla aynı; eskiden 72)
var PANEL_MAX_SAAT = 72;              // panelden girilen duyuru 72 saat
function kaydet(s) {
  var p = Object.assign({}, s.paylasilan);
  Object.keys(PANEL).forEach(function (id) { if (p[id] === PANEL[id]) delete p[id]; });
  fs.writeFileSync(STATE, JSON.stringify(Object.assign({}, s, { paylasilan: p }), null, 2) + '\n');
}

/* PUANLI SEÇİM (Serhat onayı, 5 Aralık 2026; tasarım: proje dosyaları instagram-algoritma/tasarim.md).
   Eski "yaşa göre basamak" (24 saat, 72 saat, dolgu) yerine her adaya açıklanabilir bir puan verilir. Serhat'ın kuralları sert filtredir, puan onları delmez.
   Her çalışma dört adımdır:
   1) ADAYLAR: duyuru/haber, etkinlik ve yedekler (video, onaylı fotoğraf, market, esnaf, Sizden Gelenler) tek listede; her birine SINIF verilir:
      ozel (özel gün), tarihnotu, vefat, panel (panelden duyuru/ilan/etkinlik), acil (aciliyet kelimesi + Kırıkkale ili içi), haber,
      video, foto, market, esnaf, sizden.
   2) SERT FİLTRELER (elenen her aday nedeniyle günlüğe yazılır): paylaşılmış olan; araba ilanı, onaysız/düşük çözünürlüklü fotoğraf,
      kapaksız video, duyuruda geçmiş içerik (yedekler()); bölge haberi 48 saatten, panel duyurusu 72 saatten eski; başlığındaki tarih geçmiş
      ("son gün 4 Aralık"); özel gün kendi gününde değil; sabah slotunda yalnız özel gün, Tarih notu, son 24 saatteki panel duyurusu/vefat ve
      Keskin/Köprüköy acil haberi (Serhat, 5 Aralık 2026: kar tatili, kapanan yol gibi haberler sabah, kota dışı); öğleden sonra günde en çok
      2 haber/duyuru (Serhat, 3 Aralık 2026; sabah paylaşımları sayılmaz).
   3) ZORUNLU SIRA: o günün özel gün duyurusu, sonra pazar günkü Tarihimizden Notlar: puansız, ilk paylaşım.
   4) PUAN = taban + tazelik + yerellik + aciliyet + tür dengesi + üst üste cezası + saat uyumu + performans + stok + kalite (aşağıdaki tablolar).
      ÖNCELİK (Serhat, 5 Aralık 2026): günlük 2 sınırı dolmadıkça haber/duyuru her zaman yedeklerden önce paylaşılır; puan haberleri
      kendi aralarında (Köprüköy/Keskin/acil önce) ve yedekleri kendi aralarında sıralar. Haber yoksa ya da sınır dolduysa yedek.
      Tür içinde sıra turIciSira'dan gelir (esnaf kategori dengesi, en kaliteli fotoğraf, fotoğraflı Sizden yazısı, video/market en yeni).
      EŞİK (Serhat, 6 Aralık 2026; önce 12 ve günde en az 2): en iyi YEDEK ESIK (25) puanın altındaysa slot boş geçer (haber eşiğe takılmaz);
      yedek günde en çok YEDEK_GUNLUK (1) kez paylaşılır, garanti paylaşım yok (GUNLUK_EN_AZ 0): haber yoksa gün 1 ya da 0 paylaşımla geçer.
      Sınırı dolmuş haber artık "başka tür yok" diye paylaşılmaz.
      STOK BİR YIL YETSİN (Serhat, 13 Aralık 2026): esnaf/foto/video/Sizden, 365 / bekleyen stok günde bir; aralık dolmadan çıkmaz, dolunca öne geçer.
      Sizden Gelenler istisna (Serhat, 21 Aralık 2026): stok bitene kadar sabit 30 günde bir (SABIT_ARALIK).
   Her seçim ve her boş geçiş data/instagram.json "gunluk"a yazılır (son 60); `node araclar/instagram.js neden` sonuncuyu okunur yazar. */
// Serhat, 6 Aralık 2026: "eğer haber yoksa tek gönderim yeter ... hiç çıkmasa bile olur, eşiği ona göre arttır".
// Yedek (video, foto, esnaf, Sizden, market) günde en çok YEDEK_GUNLUK kez ve yalnız ESIK puanı geçerse paylaşılır; garanti paylaşım yok.
var ESIK = 25, GUNLUK_EN_AZ = 0, YEDEK_GUNLUK = 1;
var STOK_GUN = 365, STOK_TUR = { esnaf: 'r', foto: 'f', video: 'v', sizden: 's' };   // Serhat, 13 Aralık 2026: eldeki stok bir yıl yetsin
var SABIT_ARALIK = { sizden: 30 };   // Serhat, 21 Aralık 2026: Sizden Gelenler bitene kadar ayda bir (stoktan bağımsız)
// tür başına aralık (gün) = STOK_GUN / bekleyen stok; gecen = o türün son paylaşımından beri geçen gün
function aralikRaporu(gecmis, stok, now) {
  var o = {};
  Object.keys(STOK_TUR).forEach(function (c) {
    var n = stok[c] || 0; if (!n) return;
    var son = gecmis.filter(function (h) { return onek(h.id) === STOK_TUR[c]; })[0];
    o[c] = { stok: n, aralik: SABIT_ARALIK[c] || Math.max(1, Math.round(STOK_GUN / n)), gecen: son ? Math.round((now - son.t) / 864e5 * 10) / 10 : 999 };
  });
  return o;
}
var TABAN = { vefat: 60, panel: 50, acil: 45, video: 30, foto: 30, sizden: 25, market: 25, haber: 20, esnaf: 20 };
var YEREL = [[/köprüköy|çeşnigir|çaşnigir/, 25, 'Köprüköy'], [/keskin/, 15, 'Keskin'],
  [/kırıkkale|yahşihan|delice|sulakyurt|karakeçili|balışeyh|çelebi|bahşılı|bahşili|hacılar|kapulukaya/, 5, 'Kırıkkale']];
var ACIL = /(^| )(kar|karla|karda|kara kış|tipi|don|buzlanma|fırtına|sağanak|sel|uyarı\S*|kapan\S*|açıl\S*|çöktü|yıkıldı|tatil\S*|kesinti\S*|kesilecek|deprem\S*|yangın\S*|son gün|vefat\S*|cenaze\S*)( |$)/;
// saat uyumu (slot × sınıf). Veri azken küçük tutuldu: haber ilk slotta, görsel içerik akşam.
var SAAT_UYUM = {
  '19:40': { foto: 8, video: 8, sizden: 5, panel: 3, haber: -8, esnaf: -3 }
}
// performans: data/instagram-performans.json (Windsor'dan, `performans` komutu) yoksa 5 Aralık 2026 verisi (35 gönderi)
var PERF_VARSAYILAN = { foto: 6, video: 1.4, sizden: 0, panel: -0.3, esnaf: -1.4, haber: -5.7, acil: -2, market: 0, vefat: 0 };
var GRUP = { haber: 'haber', acil: 'haber', panel: 'panel', vefat: 'panel', ozel: 'panel', tarihnotu: 'panel', video: 'video', foto: 'foto', sizden: 'sizden', market: 'market', esnaf: 'esnaf' };
var SINIF_ONEK = { v: 'video', f: 'foto', i: 'market', r: 'esnaf', s: 'sizden' };
var HABER_SINIF = { haber: 1, acil: 1, panel: 1, vefat: 1 };   // günlük 2 sınırına sayılanlar (özel gün ve Tarih notu sayılmaz)
var AY_NO = { ocak: 1, 'şubat': 2, mart: 3, nisan: 4, 'mayıs': 5, haziran: 6, temmuz: 7, 'ağustos': 8, 'eylül': 9, ekim: 10, 'kasım': 11, 'aralık': 12 };

function kucuk(t) { return String(t || '').toLocaleLowerCase('tr'); }
function performans() { var p = read('instagram-performans.json', null); return (p && p.puan) || PERF_VARSAYILAN; }
function yerellik(x) { var t = kucuk([x.baslik, x.ad, x.metin].join(' ')); for (var i = 0; i < YEREL.length; i++) if (YEREL[i][0].test(t)) return { puan: YEREL[i][1], yer: YEREL[i][2] }; return { puan: 0, yer: '' }; }
function acilMi(x) { return ACIL.test(sade(x.baslik)); }
// KÖYLE İLGİLİ HABER (Serhat, 13 Aralık 2026: "direkt köyle alakalı olanları seçelim, rastgele haber değil"): bölge haberi
// (kaynak linkli haber/duyuru) Instagram'a yalnız BAŞLIKTA köyümüz geçiyorsa otomatik gider: 1) Köprüköy/Çeşnigir, ya da 2) Keskin ve
// başlık Keskin'in başka bir köyünü/yerini konu almıyor ("Keskin Cabatobası'nda…", "… köyüne…"). Metne bakılmaz: haber metinlerine
// eklenen "Köprüköy'ün de kıyısında olduğu…" gibi bağlantı cümleleri genel haberi köy haberi yapmasın. Başlığında "köyümüz/derneğimiz"
// geçen ya da Tarihten türündeki kayıtlar köyün kendi haberidir, geçer.
// Kırıkkale geneli, Ankara, ulusal haberler sitede kalır, Instagram'a seçilmez. Panel duyurusu, etkinlik, vefat, özel gün, Tarih notu
// ve yedekler bu kurala girmez; elle `hazirla <kimlik>` yine çalışır.
var KESKIN_KURUM = /^(belediye|hastane|devlet|kaymakam|ilçe|müftü|halk|tarım|orman|sağlık|emniyet|jandarma|nüfus|tapu|meslek|lise|anadolu|ziraat|organize|sanayi|merkez)/;
function koyHaberiMi(x) {
  var b = String(x.baslik || ''), bk = kucuk(b);
  if (x.tur === 'Tarihten' || /köprüköy|çeşnigir|çaşnigir|köyümüz|derneğimiz/.test(bk)) return true;   // köyün/derneğin kendi haberi
  if (!/keskin/.test(bk)) return false;
  if (/(^|[^a-zçğıöşü])köy(ü|ün|üne|ünde|ünden|ler|lerin|lerine|lerinde|e|de|den)?([^a-zçğıöşü]|$)/.test(bk)) return false;   // başka köy
  var m = b.match(/Keskin\s+([A-ZÇĞİÖŞÜ][^\s]*)/);   // "Keskin Cabatobası'nda" gibi alt yer adı (kurum adları hariç)
  if (m && /['’]/.test(m[1]) && !KESKIN_KURUM.test(kucuk(m[1]))) return false;
  return true;
}
// Başlıktaki en geç tarih ("son gün 4 Aralık", "3 Aralık'ta tatil"); "…'dan itibaren" ise 2 gün pay. Yoksa ''.
function baslikTarihi(x, yil) {
  var t = kucuk(x.baslik), m, ekle = '', re = /(\d{1,2}) (ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)/g, enGec = '';
  if (x.tarih) { var e0 = new Date(Date.parse(C.normIso(x.tarih))); if (!isNaN(e0)) { e0.setUTCDate(e0.getUTCDate() - 60); ekle = e0.toISOString().slice(0, 10); } }   // haberin tarihinden 60 günden eskiyse
  while ((m = re.exec(t))) {
    var d = new Date(Date.UTC(+yil, AY_NO[m[2]] - 1, +m[1]));
    if (ekle && d.toISOString().slice(0, 10) < ekle) d.setUTCFullYear(d.getUTCFullYear() + 1);   // Aralık haberinde "8 Şubat" gelecek yılın 8 Şubat'ı
    if (/itibaren/.test(t.slice(m.index, m.index + 40))) d.setUTCDate(d.getUTCDate() + 2);
    var iso = d.toISOString().slice(0, 10);
    if (iso > enGec) enGec = iso;
  }
  return enGec;
}
function sinifi(k) {
  if (SINIF_ONEK[k.key]) return SINIF_ONEK[k.key];
  if (k.key === 'e') return 'panel';
  var x = k.x;
  if (x.tur === 'Özel Gün') return 'ozel';
  if (x.tur === 'Vefat') return 'vefat';
  if (x.tarih_notu) return 'tarihnotu';
  if (k.panel) return 'panel';
  return acilMi(x) && yerellik(x).puan >= 5 ? 'acil' : 'haber';
}
// Bu çalışmada slot: saat() 'sabah'/'normal' derse o; aksi hâlde (elle çalıştırma) öğleden sonra sayılır, saat uyumu yok
function slotBilgisi(now) { var sa = saat(now); return { durum: sa.durum === 'sabah' ? 'sabah' : 'normal', slot: sa.durum === 'yok' ? '' : sa.slot }; }
function istGun(t) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(t)); }
// paylaşım geçmişindeki kimliğin sınıf grubu (denge için)
function grupHaritasi() {
  var o = {};
  kayitlar(true).forEach(function (k) { o[k.kimlik] = GRUP[sinifi(k)]; });
  return function (id) { var on = onek(id); return SINIF_ONEK[on] ? GRUP[SINIF_ONEK[on]] : on === 'e' ? 'panel' : o[id] || 'haber'; };
}
var SON_SECIM = null;   // son bekleyen() hesabının günlüğü (hazirla/bekleyen bunu yazar)

// Paylaşılabilecekleri puan sırasıyla döndürür (boşsa slot boş geçer). Yeni kayıtların ilk görülme anını yazar.
function bekleyen(nowArg, slotArg) {
  var s = state(), now = nowArg || Date.now(), all = kayitlar(), degisti = false;
  s.gorulen = s.gorulen || {};
  all.forEach(function (k) { if (!s.paylasilan[k.kimlik] && !s.gorulen[k.kimlik]) { s.gorulen[k.kimlik] = new Date(now).toISOString(); degisti = true; } });
  Object.keys(s.gorulen).forEach(function (id) {            // dosya büyümesin: paylaşılanları ve 30 günden eskileri at
    if (s.paylasilan[id] || now - Date.parse(s.gorulen[id]) > 30 * 864e5) { delete s.gorulen[id]; degisti = true; }
  });
  if (degisti) kaydet(s);
  var sl = slotArg || slotBilgisi(now), gun = istGun(now), yil = gun.slice(0, 4);
  // 1) adaylar
  var adaylar = all.filter(function (k) { return !s.paylasilan[k.kimlik]; });
  adaylar.forEach(function (k) { k.yas = (now - Date.parse(s.gorulen[k.kimlik])) / 36e5; });
  adaylar = adaylar.concat(yedekler(s).map(function (k) { k.yas = 0; return k; }));
  adaylar.forEach(function (k) { k.sinif = sinifi(k); k.yerel = k.key === 'd' ? yerellik(k.x) : { puan: 0, yer: '' }; });
  // 2) sert filtreler
  var haberBugun = bugunHaberSayisi(s, now), elenen = [], sinirdaKalan = [], genelHaber = [];
  var kalan = adaylar.filter(function (k) {
    var c = k.sinif, n = '';
    var koyDisi = (c === 'haber' || c === 'acil') && !koyHaberiMi(k.x);
    if (koyDisi) {   // YALNIZ HİKÂYE adayı: 48 saat, başlık tarihi geçmemiş, günlük haber sınırı dolmamış (sabah da olur)
      n = 'köyle ilgili değil: akışa girmez, yalnız hikâye adayı';
      var bt0 = baslikTarihi(k.x, yil);
      if (k.yas < HABER_MAX_SAAT && !(bt0 && bt0 < gun) && haberBugun < HABER_GUNLUK) { k.yalnizHikaye = true; genelHaber.push(k); }
    }
    else if ((c === 'haber' || c === 'acil') && k.yas >= HABER_MAX_SAAT) n = 'haber 48 saatten eski';
    else if ((c === 'panel' || c === 'vefat' || c === 'tarihnotu') && k.key === 'd' && k.yas >= PANEL_MAX_SAAT) n = 'duyuru 72 saatten eski';
    else if (c === 'ozel' && C.normIso(k.x.tarih) !== gun && k.yas >= YENI_SAAT) n = 'özel gün geçti';
    else if ((c === 'haber' || c === 'acil' || c === 'panel') && k.key === 'd') { var bt = baslikTarihi(k.x, yil); if (bt && bt < gun) n = 'başlıktaki tarih geçti (' + bt + ')'; }
    if (!n && c === 'tarihnotu' && C.normIso(k.x.tarih) !== gun) k.sinif = c = 'panel';   // gününde paylaşılamayan not sıradan duyuru gibi
    if (!n && sl.durum === 'sabah') {
      var sabahUygun = c === 'ozel' || c === 'tarihnotu' || ((c === 'panel' || c === 'vefat') && k.yas < YENI_SAAT) || (c === 'acil' && k.yerel.puan >= 15 && k.yas < YENI_SAAT);
      if (!sabahUygun) n = 'sabah slotu yalnız özel gün, Tarih notu, son 24 saatteki panel duyurusu ve Keskin/Köprüköy acil haberi içindir';
    }
    if (!n && sl.durum !== 'sabah' && HABER_SINIF[c] && haberBugun >= HABER_GUNLUK) { n = 'bugün ' + haberBugun + ' haber/duyuru paylaşıldı (sınır ' + HABER_GUNLUK + ')'; sinirdaKalan.push(k); }
    if (n) elenen.push({ kimlik: k.kimlik, neden: n });
    return !n;
  });
  var gunluk = { zaman: new Date(now).toISOString(), slot: sl.slot || '', slot_turu: sl.durum, aday: adaylar.length, elenen: elenen.length,
    elenme_nedenleri: elenen.reduce(function (o, e) { var r = e.neden.replace(/ \(.*\)$/, ''); o[r] = (o[r] || 0) + 1; return o; }, {}) };
  SON_SECIM = gunluk;
  // 3) zorunlu sıra
  var zorunlu = kalan.filter(function (k) { return k.sinif === 'ozel'; }).concat(kalan.filter(function (k) { return k.sinif === 'tarihnotu'; }));
  if (zorunlu.length) {
    zorunlu.forEach(function (k) { k.sira = 1; k.neden = k.sinif === 'ozel' ? 'özel gün: günün ilk paylaşımı (kural), günlük sınıra sayılmaz' : 'Tarihimizden Notlar: pazarın ilk paylaşımı (kural), günlük sınıra sayılmaz'; });
    gunluk.secilen = zorunlu[0].kimlik; gunluk.neden = zorunlu[0].neden;
    return zorunlu;
  }
  // 4) puan
  var perf = performans(), gecmis = Object.keys(s.paylasilan).map(function (id) { return { id: id, t: Date.parse(s.paylasilan[id]) || 0 }; }).sort(function (a, b) { return b.t - a.t; });
  var grubu = grupHaritasi(), sonGrup = gecmis.length ? grubu(gecmis[0].id) : '';
  var stok = {}; kalan.forEach(function (k) { stok[k.sinif] = (stok[k.sinif] || 0) + 1; });
  function puanla(k) {
    var c = k.sinif, g = GRUP[c], p = {};
    p.taban = TABAN[c] || 0;
    if (g === 'haber' || (g === 'panel' && k.key === 'd')) p.tazelik = Math.round(15 * Math.max(0, 1 - k.yas / 48));
    if (g === 'haber' && k.yerel.puan) p.yerellik = k.yerel.puan;
    if (c === 'acil') p.aciliyet = 20;
    var son = gecmis.filter(function (h) { return grubu(h.id) === g; });
    var gunGecti = son.length ? Math.min(7, (now - son[0].t) / 864e5) : 7;
    var haftaSay = son.filter(function (h) { return now - h.t < 7 * 864e5; }).length;
    var bugunVar = g !== 'haber' && g !== 'panel' && son.some(function (h) { return istGun(h.t) === gun; });   // haber için günlük sınır zaten var
    p.denge = Math.round(gunGecti * 2 - Math.min(12, 3 * haftaSay) - (bugunVar ? 15 : 0));
    if (g === sonGrup) p.ust_uste = -20;
    if ((SAAT_UYUM[sl.slot] || {})[c]) p.saat = SAAT_UYUM[sl.slot][c];
    if (perf[c]) p.performans = perf[c];
    if (stok[c] <= 2 && { video: 1, foto: 1, sizden: 1, market: 1 }[c]) p.stok = -6;   // azalan tür bir günde tükenmesin
    if (c === 'esnaf' && stok.esnaf >= 15) p.stok = 2;
    // Sizden Gelenler: kısa ve uzun yazı eşit değerlendirilir, uzunluk puana girmez (Serhat, 7 Aralık 2026); Köyümüzün Büyükleri +8
    if (c === 'sizden' && k.x.kategori === 'Köyümüzün Büyükleri') p.kalite = 8;
    k.parca = p;
    k.puan = Math.round(Object.keys(p).reduce(function (a, b) { return a + p[b]; }, 0) * 10) / 10;
    k.sira = 2;
    k.neden = Object.keys(p).map(function (b) { return b + ' ' + (p[b] > 0 ? '+' : '') + p[b]; }).join(', ') + (k.yerel.yer ? ' (' + k.yerel.yer + ')' : '');
    return k;
  }
  // tür içi sıra korunur: yedeklerde aynı türün kayıtları turIciSira sırasıyla, sonrakiler 0,01 eksik
  var sirali = [];
  var haberler = kalan.filter(function (k) { return !SINIF_ONEK[k.key]; }).map(puanla);
  Object.keys(SINIF_ONEK).forEach(function (key) {
    var l = kalan.filter(function (k) { return k.key === key; });
    if (!l.length) return;
    turIciSira(key, l, s).forEach(function (k, i) { puanla(k); k.puan = Math.round((k.puan - i * 0.01) * 100) / 100; sirali.push(k); });
  });
  // ÖNCELİK (Serhat, 5 Aralık 2026: "haber olmazsa ekstraları paylaşalım"): günlük sınır dolmadıkça haber/duyuru her zaman
  // yedeklerden (video, foto, esnaf, Sizden, market) önce gelir; puan yalnız haberleri kendi aralarında ve yedekleri kendi aralarında sıralar.
  haberler.sort(function (a, b) { return b.puan - a.puan; });
  sirali.sort(function (a, b) { return b.puan - a.puan; });
  // STOK BİR YIL YETSİN (Serhat, 13 Aralık 2026): esnaf, fotoğraf, video ve Sizden Gelenler için tür aralığı = STOK_GUN / bekleyen stok (gün).
  // Aralık dolmadan o tür aday olmaz; dolunca haber olmayan akşam ekstralar arasında öne geçer (en çok gecikmiş tür önce).
  // Stok artınca aralık kısalır (Sizden Gelenler de, Serhat 13 Aralık 2026). Haber önceliği ve günde 1 ekstra sınırı aynı.
  var araliklar = aralikRaporu(gecmis, stok, now), vadesi = [];
  Object.keys(araliklar).forEach(function (c) {
    var a = araliklar[c], ilk = sirali.filter(function (k) { return k.sinif === c; })[0];
    if (!ilk) return;
    if (a.gecen < a.aralik) { sirali = sirali.filter(function (k) { return k.sinif !== c; }); return; }
    ilk.neden = 'stok aralığı doldu (' + c + ': ' + a.stok + ' kayıt, ' + a.aralik + ' günde 1; ' + Math.floor(a.gecen) + ' gündür yok); ' + ilk.neden;
    ilk.puan = Math.max(ilk.puan, ESIK);
    vadesi.push({ k: ilk, oran: a.gecen / a.aralik });
  });
  gunluk.araliklar = araliklar;
  vadesi.sort(function (x, y) { return y.oran - x.oran; });
  var oneGecen = vadesi.map(function (v) { return v.k; });
  sirali = oneGecen.concat(sirali.filter(function (k) { return oneGecen.indexOf(k) < 0; }));
  // ELLE PAYLAŞIM GÜNÜ (Serhat, 14 Aralık 2026): o gün ekstra yok; paylaşılmayan ekstra ertesi güne kalır (aralığı dolmuş olarak öne geçer)
  var elleGun = s.elle_gun[gun], elleErteledi = null;
  if (elleGun && sirali.length) {
    elleErteledi = sirali[0].sinif;
    gunluk.elle_gun = elleGun; gunluk.ertelenen = elleErteledi;
    sirali = [];
  }
  sirali = haberler.concat(sirali);
  if (elleErteledi && !sirali.length) {
    gunluk.secilen = null; gunluk.neden = 'bugün elle paylaşım günü (' + elleGun + '): ekstra paylaşılmadı, sırası gelen ' + elleErteledi + ' ertesi güne kaldı';
    return [];
  }
  gunluk.ilk3 = sirali.slice(0, 3).map(function (k) { return { kimlik: k.kimlik, sinif: k.sinif, puan: k.puan, neden: k.neden }; });
  // eşik ve günde en az GUNLUK_EN_AZ (1): bu slot dahil kalan öğleden sonra slotları ancak yetiyorsa eşik uygulanmaz
  var t = istanbul(now), ogledenSonra = bugunPaylasimlar(s, now).filter(function (d) { return d >= dakika(SAATLER.normal[0]) - 5; }).length;
  var kalanSlot = SAATLER.normal.filter(function (x) { return dakika(x) + GECIKME_DK > t.dk; }).length;
  var tabanGerek = sl.durum !== 'sabah' && ogledenSonra < GUNLUK_EN_AZ && kalanSlot <= GUNLUK_EN_AZ - ogledenSonra;
  // günde en çok YEDEK_GUNLUK yedek: bugün yedek paylaşıldıysa yedekler bu slotta aday olmaz
  var yedekBugun = Object.keys(s.paylasilan).filter(function (id) { return SINIF_ONEK[id.split('-')[0]] && istGun(Date.parse(s.paylasilan[id]) || 0) === gun; }).length;
  if (yedekBugun >= YEDEK_GUNLUK && sirali.some(function (k) { return SINIF_ONEK[k.key]; })) {
    sirali = sirali.filter(function (k) { return !SINIF_ONEK[k.key]; });
    if (!sirali.length) { var sc0 = sonCare('bugün ekstra paylaşıldı'); if (sc0) return sc0; }
    if (!sirali.length) { gunluk.secilen = null; gunluk.neden = 'bugün ' + yedekBugun + ' yedek paylaşıldı (sınır ' + YEDEK_GUNLUK + '), haber yok: slot boş geçti'; return []; }
  }
  // YALNIZ HİKÂYE (Serhat, 13 Aralık 2026: "köyle ilgili değilse direkt sadece story olarak at, post olarak atma"; ve "boş geçme"):
  // akışa gidecek kayıt (köy haberi, panel duyurusu, aralığı dolmuş ekstra) yoksa, köy kuralına takılan son 48 saatlik genel bölge
  // haberinin en iyisi YALNIZ HİKÂYE olarak paylaşılır (hazirla akış görseli üretmez, yalniz_hikaye: true). Sabah slotunda da olur.
  // Diğer sert kurallar (vefat, haric, başlık tarihi, günlük 2 haber sınırı, bir daha paylaşılmaz) aynen geçerli.
  function sonCare(neden) {
    var l = genelHaber.map(function (k) { return puanla(k); }).sort(function (a, b) { return b.puan - a.puan; });
    if (!l.length) return null;
    l[0].neden = 'yalnız hikâye: köyle ilgili olmayan bölge haberi, akışa uygun kayıt yok (' + neden + '); ' + l[0].neden;
    gunluk.secilen = l[0].kimlik; gunluk.puan = l[0].puan; gunluk.neden = l[0].neden; gunluk.yalniz_hikaye = true;
    return l;
  }
  if (sirali.length && SINIF_ONEK[sirali[0].key] && sirali[0].puan < ESIK && !tabanGerek) {   // eşik yalnız yedeklere: haber her zaman paylaşılır
    var sc = sonCare('en iyi ekstra ' + sirali[0].puan + ' < ' + ESIK); if (sc) return sc;
    gunluk.secilen = null; gunluk.neden = 'en iyi aday eşiğin altında (' + sirali[0].puan + ' < ' + ESIK + '): zayıf içerik paylaşılmadı, slot boş geçti';
    return [];
  }
  if (false && !sirali.length && sl.durum !== 'sabah' && sinirdaKalan.length) {   // KAPALI (6 Aralık 2026): sınırı dolmuş haber artık paylaşılmaz
    sirali = sinirdaKalan.map(function (k) { k.sinif = k.sinif || 'haber'; return puanla(k); }).sort(function (a, b) { return b.puan - a.puan; });
    sirali.forEach(function (k) { k.neden = 'başka tür yok, günlük sınıra rağmen; ' + k.neden; });
  }
  if (!sirali.length) { var sc2 = sonCare('uygun kayıt yok'); if (sc2) return sc2; }
  if (!sirali.length) { gunluk.secilen = null; gunluk.neden = sl.durum === 'sabah' ? 'sabah slotuna uygun kayıt yok' : 'uygun kayıt yok'; return []; }
  if (tabanGerek && sirali[0].puan < ESIK) sirali[0].neden = 'günde en az ' + GUNLUK_EN_AZ + ' paylaşım için eşik uygulanmadı; ' + sirali[0].neden;
  gunluk.secilen = sirali[0].kimlik; gunluk.puan = sirali[0].puan; gunluk.neden = sirali[0].neden;
  return sirali;
}
function gunlukYaz(ek) {
  if (!SON_SECIM) return;
  var s = state(); s.gunluk = (s.gunluk || []).concat([Object.assign({}, SON_SECIM, ek || {})]).slice(-60); kaydet(s);
}
// Son kaydı okunur bir cümleyle
function nedenYazi(g) {
  if (!g) return 'Henüz seçim günlüğü yok.';
  var z = new Date(g.zaman).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  var a = z + (g.slot ? ' (' + g.slot + ' slotu)' : '') + ': ';
  a += g.secilen ? g.secilen + ' seçildi, puan ' + g.puan + ' (' + g.neden + ').' : 'paylaşım yapılmadı: ' + g.neden + '.';
  if (g.ilk3 && g.ilk3.length > 1) a += ' Sonrakiler: ' + g.ilk3.slice(1).map(function (o) { return o.kimlik + ' ' + o.puan; }).join(', ') + '.';
  if (g.elenen) a += ' Elenen ' + g.elenen + ' aday: ' + Object.keys(g.elenme_nedenleri || {}).map(function (r) { return r + ' ' + g.elenme_nedenleri[r]; }).join('; ') + '.';
  return a;
}
// Stok uyarıları günde bir kez: bugün öğleden sonra henüz paylaşım yapılmadıysa (günün ilk öğleden sonra çalışması)
function gununUyarilari(nowArg) {
  var now = nowArg || Date.now();
  var ogleden = bugunPaylasimlar(state(), now).filter(function (d) { return d >= dakika(SAATLER.normal[0]) - 5; }).length;
  if (ogleden || saat(now).durum !== 'normal') return [];
  var u = stokRaporu().uyari, pf = read('instagram-performans.json', null), yas = pf && pf.guncellendi ? (now - Date.parse(pf.guncellendi)) / 864e5 : 999;
  if (istanbul(now).hg === 1 && yas >= 6) u.push('Instagram performans verisi ' + Math.floor(yas) + ' gündür güncellenmedi: get_data ile yenilenecek');
  return u;
}
/* PERFORMANS (Windsor). Instagram görevi haftada bir (pazartesi ilk öğleden sonra çalışmasında, `hazirla` çıktısının uyari alanı
   boş değilse) Windsor'dan son 30 günün akış gönderilerini okur. Bu yüzden pazartesi akşamı, performans dosyası 6 günden eskiyse
   gununUyarilari() bir "performans verisi eski" uyarısı ekler (20 Aralık 2026: stok uyarısı olmayan haftalarda veri hiç yenilenmiyordu).
   Elle hazırlanan Reels/gönderiler (açıklamasında aracın "#ÇeşnigirDer" etiketi olmayanlar) hesaba katılmaz; son 30 günde 3'ten az gönderisi
   olan türün puanı önceki dosyadan korunur (tek gönderi puanı oynatmasın). Gönderileri (timestamp, media_caption, media_reach, media_like_count) ve `performans <dosya>` ile bu dosyayı yazar.
   Tür, açıklamanın başından bulunur (HABER:/DUYURU: + "Kaynak" = bölge haberi, VİDEO:, ESNAF REHBERİ:, SİZDEN GELENLER:,
   başlıksız = fotoğraf…). Puan = türün beğeni/erişim oranının türler ortancasına göre farkı × 10, az gönderide n/(n+5) ile küçültülür,
   ±8 ile sınırlı. Saat dilimi istatistiği yalnız bilgi içindir (veri birikince SAAT_UYUM elle güncellenir). */
function igSinifi(c) {
  c = String(c || '');
  if (/^SİZDEN GELENLER:/.test(c)) return 'sizden';
  if (/^ESNAF REHBERİ:/.test(c)) return 'esnaf';
  if (/^VİDEO:/.test(c)) return 'video';
  if (/^İLAN:/.test(c)) return 'market';
  if (/^BAŞIMIZ SAĞ OLSUN/.test(c)) return 'vefat';
  if (/^(HABER|DUYURU):/.test(c) && /\nKaynak: /.test(c)) { var x = { baslik: c.split('\n')[0].replace(/^[^:]+: /, ''), metin: c }; return acilMi(x) && yerellik(x).puan >= 5 ? 'acil' : 'haber'; }
  if (/^[A-ZÇĞİÖŞÜ ]{3,}[:\n]/.test(c)) return 'panel';   // DUYURU: (kaynaksız), DÜĞÜN:, TOPLANTI DUYURUSU, özel gün…
  return 'foto';
}
function performansHesapla(satirlar) {
  var tur = {}, slot = {};
  satirlar = satirlar.filter(function (r) { return /#ÇeşnigirDer( |$)/.test(String(r.media_caption || '')); });   // yalnız aracın gönderileri
  satirlar.forEach(function (r) {
    var reach = +r.media_reach || 0, like = +r.media_like_count || 0;
    if (!reach || !r.timestamp) return;
    var c = igSinifi(r.media_caption), t = istanbul(Date.parse(String(r.timestamp).replace(/\+0000$/, 'Z')));
    var sl = SAATLER.normal.concat([SAATLER.sabah[t.hg]]).reduce(function (a, b) { return Math.abs(dakika(b) - t.dk) < Math.abs(dakika(a) - t.dk) ? b : a; });
    [[tur, c], [slot, sl]].forEach(function (h) { var o = h[0][h[1]] = h[0][h[1]] || { n: 0, erisim: 0, begeni: 0 }; o.n++; o.erisim += reach; o.begeni += like; });
  });
  function oran(o) { return o.erisim ? o.begeni / o.erisim : 0; }
  var oranlar = Object.keys(tur).map(function (c) { return oran(tur[c]); }).sort(function (a, b) { return a - b; });
  var ort = oranlar.length ? oranlar[Math.floor(oranlar.length / 2)] : 0, puan = {};
  Object.keys(tur).forEach(function (c) {
    var o = tur[c]; o.begeni_orani = Math.round(oran(o) * 1000) / 10; o.ort_erisim = Math.round(o.erisim / o.n);
    puan[c] = ort ? Math.max(-8, Math.min(8, Math.round(10 * (oran(o) / ort - 1) * o.n / (o.n + 5) * 10) / 10)) : 0;
  });
  Object.keys(slot).forEach(function (k) { var o = slot[k]; o.begeni_orani = Math.round(oran(o) * 1000) / 10; o.ort_erisim = Math.round(o.erisim / o.n); });
  return { guncellendi: new Date().toISOString(), gonderi: satirlar.length, ortanca_begeni_orani: Math.round(ort * 1000) / 10, puan: puan, tur: tur, slot: slot };
}
// Stok: türlere göre paylaşılabilir yedek sayısı ve uyarılar
function stokRaporu() {
  var s = state(), say = {};
  yedekler(s).forEach(function (k) { var c = SINIF_ONEK[k.key]; say[c] = (say[c] || 0) + 1; });
  var uzunSizden = yedekler(s).filter(function (k) { return k.key === 's' && (yaziUzunlugu(k.x) >= 150 || k.x.kategori === 'Köyümüzün Büyükleri'); }).length;
  var uyari = [];
  if ((say.foto || 0) < 2) uyari.push('onaylı fotoğraf ' + (say.foto || 0) + ' kaldı (foto-aday ile onaya sunulur)');
  if ((say.video || 0) < 2) uyari.push('video ' + (say.video || 0) + ' kaldı: panelden yeni video linki eklenebilir');
  if (!uzunSizden) uyari.push('Sizden Gelenler\'de uzun yazı yok (yalnız kısa notlar): köylülerden yazı istemek iyi olur');
  if (C.MARKET_GOSTER && !say.market) uyari.push('Market\'te paylaşılacak ilan yok');
  var dolgu = Object.keys(say).reduce(function (a, b) { return a + say[b]; }, 0) - (say.esnaf || 0);
  if (dolgu < 5) uyari.push('esnaf dışında ' + dolgu + ' yedek içerik kaldı');
  return { stok: say, uyari: uyari };
}
// PAYLAŞIM SAATLERİ (Serhat, 4 Aralık 2026; son değişiklik 10 Aralık 2026, aşağıya bakın). "Öğleden sonra" = günün normal slotu (şu an yalnız 19.40).
// Sabah slotu yalnız "öncelikli" kayıtlar içindir: özel gün tebriği, panelden girilen duyuru/ilan/etkinlik (son 24 saat) ve pazar günkü
// Tarihimizden Notlar. Bunlar yoksa sabah paylaşım yapılmaz. Sabah paylaşımları günlük kotaya (GUNLUK_TOPLAM, HABER_GUNLUK)
// sayılmaz (Serhat, 4 Aralık 2026). Aşağıdaki 8 Aralık notu tarihçedir; geçerli olan 10 Aralık notudur. Zamanlanmış görev bu saatlerde uyanır ve önce `saat` komutunu çalıştırır; saatleri değiştirmek için
// yalnız burayı ve görevin cron saatlerini (uyanma saatleri) değiştirmek yeter.
// 8 Aralık 2026 (Serhat): "ilk paylaşım 11 gibi olsun" → 11.40/17.40/19.40 (önce 16.40/18.40/20.40). Öğlen haberleri 14.00'te girdiği için
// 11.40'ta haber çıkmaz (dünün 48 saatlik haberleri hariç), günün haberleri 17.40/19.40'ta. Akşam slotları en yoğun aralıkta. Dayanak: hesabın Instagram
// "Follower active times" ekranı (takipçilerin %87'si Türkiye'de; ekran EST gösteriyor, İstanbul = EST + 8): pazar 11.00-20.00 yoğun,
// en yoğun 17.00-20.00, cumartesi en yoğun 17.00-23.00, 23.00 orta, 02.00 en düşük. Hesabın kendi verisinde de 15.40 en zayıf slottu.
// 10 Aralık 2026 (Serhat, maliyet: "ne kadar az çalışsa o kadar iyi"): 11.40 ve 17.40 kaldırıldı; günde TEK paylaşım, her gün 19.40.
// Görev günde iki kez uyanır: her gün 09.40 (sabah: yalnız özel gün, Tarih notu, panel duyurusu; yoksa boş geçer; sabah çalışması
// GitHub gecikmesine karşı özel gün duyurusunu önce kendisi ekler) ve 19.40 (günün tek normal paylaşımı).
var SAATLER = {
  sabah: { 1: '09:40', 2: '09:40', 3: '09:40', 4: '09:40', 5: '09:40', 6: '09:40', 7: '09:40' },   // 1 Pazartesi … 7 Pazar (hafta içi/sonu aynı)
  normal: ['19:40']
};
var GUNLUK_TOPLAM = 1, GECIKME_DK = 80;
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
// Sabah slotu süzgeci artık bekleyen() içindedir (slotu kendisi bilir); eski çağrılar için olduğu gibi döndürür.
function sabahFiltre(b) { return b; }
// Tek kayıt: puanı en yüksek olan. Seçim günlüğe yazılır.
function sec() {
  var b = bekleyen();
  gunlukYaz(b.length ? {} : { secilen: null });
  return b.length ? [b[0]] : [];
}

function etiketler(k) {
  var x = k.x, t = String(x.tur || '').toLocaleLowerCase('tr'), e = ['#Köprüköy', '#Keskin', '#Kırıkkale', '#ÇeşnigirDer'];
  e.push(k.key === 'e' ? '#köyetkinlikleri' : k.key === 'i' ? '#köypazarı' : k.key === 'v' ? '#köyvideoları' : k.key === 'f' ? '#köyfotoğrafları' : k.key === 'r' ? '#esnafrehberi' : k.key === 's' ? '#sizdengelenler' : t === 'vefat' ? '#vefat' : t === 'özel gün' ? '#özelgünler' : t === 'tarihten' ? '#tarih' : '#köyhaberleri');
  return e.join(' ');
}
// Instagram açıklamasında bağlantıya dokunulamaz: okuyanı profildeki (biyografideki) bağlantıya yönlendiririz,
// elle yazılabilsin diye sitenin kısa, yalın adresi de verilir (Serhat, 27 Kasım 2026)
var DETAY = 'Ayrıntılar profildeki linkte 👉 cesnigirder.org';         // etkinlik, pazar ilanı
var DETAY_VIDEO = 'Videoyu izlemek için profildeki linkte 👉 cesnigirder.org (Galeri)';
var DETAY_FOTO = 'Daha fazla fotoğraf profildeki linkte 👉 cesnigirder.org (Galeri)';
var DETAY_SIZDEN = 'Sizden Gelenler sayfamızda 👉 cesnigirder.org (profildeki linkte)';
var DEVAMI_SIZDEN = 'Devamı sayfamızda 👉 cesnigirder.org (Sizden Gelenler, profildeki linkte)';
var DETAY_HABER = 'Haberin tamamı profildeki linkte 👉 cesnigirder.org';   // duyuru, haber, vefat…
// Haber/duyuru hikâyesinin alt şeridinde (Serhat, 30 Aralık 2026). Hikâyeye bağlantı konamıyor, profile yönlendirilir.
var HIKAYE_YON = 'Detaylar sitemizde · Profildeki linke tıklayın';
// Esnaf paylaşımlarında açıkça yazılır (Serhat, 3 Aralık 2026): dernek esnaftan reklam ücreti almaz.
var UCR_KART = 'Ücretsiz paylaşımdır · Derneğimiz köylülerimizi desteklemek için reklam ücreti almaz.';
var UCRETSIZ = 'Bu paylaşım ücretsizdir. Derneğimiz köylülerimizi ve esnafımızı desteklemek amacıyla hiçbir reklam ücreti almaz.';
// Ziyaretçi içeriği paylaşımlarında okuyanı kendi içeriğini göndermeye çağırırız (Serhat, 5 Aralık 2026).
// Düğme adları sitedekiyle aynı; haber, duyuru, etkinlik ve Tarihten notlarında yoktur.
var DAVET = {
  f: '📷 Siz de köyümüzden fotoğraf göndermek isterseniz: cesnigirder.org › Galeri › "Fotoğraf gönderin"',
  v: '🎬 Siz de video göndermek isterseniz: cesnigirder.org › Galeri › "Video gönderin"',
  s: '✍️ Siz de yazmak isterseniz: cesnigirder.org › Sizden Gelenler › "Siz de yazın"',
  r: '🏪 Siz de işletmenizi eklemek isterseniz: cesnigirder.org › Esnaf Rehberi › "İşletmenizi ekleyin"',
  i: '🛒 Siz de ilan vermek isterseniz: cesnigirder.org › Market › "İlan ver"'
};
// Sitedeki kısa sorumluluk notunun aynısı (app.js SORUMLULUK, Serhat 5 Aralık 2026): yalnız Market ve Esnaf Rehberi.
var SORUMLULUK_IG = {
  i: 'ℹ️ İlan, sahibine aittir; derneğimiz alım satımda taraf değildir.',
  r: 'ℹ️ Bilgiler işletme sahibine aittir; derneğimiz alışverişte taraf değildir.'
};
var KELIME = /^Bir kelimenin izinde/;
var DETAY_KELIME = 'Daha fazla ayrıntı ve kaynaklar sitemizde 👉 cesnigirder.org (profildeki linkte)';
function paragrafKisalt(t, n) {
  var pp = String(t || '').trim().split(/\n\s*\n/);
  while (pp.length > 1 && pp.join('\n\n').length > n) pp.pop();
  return pp.join('\n\n').slice(0, n);
}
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
    var ozet = x.metin ? kisalt(x.metin, 520) : '';
    if (ozet) a.push(ozet);
    if (x.ad) a.push('Yazan: ' + x.ad);
    // önizleme (Serhat, 5 Aralık 2026): yazı kısaltıldıysa "Devamı sayfamızda", tamamı sığdıysa sayfaya davet
    a.push(ozet && ozet.replace(/…$/, '').length < String(x.metin).replace(/\s+/g, ' ').trim().length - 5 ? DEVAMI_SIZDEN : DETAY_SIZDEN);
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
  } else if (KELIME.test(x.baslik || '')) {
    // haftalık kelime yazısı (Serhat, 2 Ocak 2027): açıklamada yazının tamamı durur, kaynak listesi durmaz, sonda siteye yönlendirir.
    // Metin sığmıyorsa kayda "ig_metin" yazılır; o da yoksa sonu, paragraf bütün kalacak şekilde kısalır.
    a.push(x.baslik);
    a.push(paragrafKisalt(x.ig_metin || x.metin, 1950));
    a.push(DETAY_KELIME);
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
    // Instagram'ın alttaki cevap kutusu (~250px) üstüne gelmesin diye şeridin en üstünde, tek satır
    '.yon{color:#F3D9A4;font-size:42px;line-height:56px;font-weight:700;text-align:center;white-space:nowrap;padding-top:26px}' +
    '.ayak{position:absolute;left:0;right:0;bottom:' + (hikaye ? 350 : 0) + 'px;height:118px;background:#7A2E1C;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 64px;font-size:34px}' +
    '.ayak .ad{display:flex;align-items:center;gap:22px}.ayak img{width:92px;height:92px;display:block}' +
    '.ayak b{font-family:"Lora",Georgia,serif;font-size:42px;letter-spacing:.02em}' +
    '.dip{position:absolute;left:0;right:0;bottom:0;height:' + (hikaye ? 350 : 0) + 'px;background:#5A1F12}' +
    '</style></head><body><div class="ust"></div><div class="foto"><div class="bg" style="background-image:url(\'' + foto + '\')"></div>' +
    '<img src="' + foto + '" onload="if(this.naturalWidth/this.naturalHeight>1.25)this.className=\'dol\'"></div>' +
    '<div class="govde"><span class="tur">' + esc(tur) + '</span><h1' + (k.key === 'r' ? ' style="-webkit-line-clamp:3"' : '') + '>' + esc(baslik) + '</h1>' + (alt ? '<div class="alt">' + esc(alt) + '</div>' : '') +
    (k.key === 'r' && !hikaye ? '<div class="ucr">' + UCR_KART + '</div>' : '') + '</div>' +
    '<div class="ayak"><div class="ad"><img src="' + LOGO + '"><b>ÇEŞNİGİR-DER</b></div><span>cesnigirder.org</span></div><div class="dip">' + (k.key === 'r' && hikaye ? '<div class="ucr-h"><b>İletişim ve ayrıntılar: cesnigirder.org › Esnaf Rehberi</b>' + UCR_KART + '</div>' : hikaye && k.key === 'd' && !/^özel gün$/i.test(x.tur || '') ? '<div class="yon">' + HIKAYE_YON + '</div>' : '') + '</div></body></html>';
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
// yalnizHikaye: akış görseli hiç üretilmez (panel isteği). Vefat duyurusu yalnız bu yolla hazırlanır.
async function hazirla(kimlik, yalnizHikaye) {
  var list = kimlik ? kayitlar(yalnizHikaye).concat(yedekler({ paylasilan: {} }, true)).filter(function (k) { return k.kimlik === kimlik; }) : sec();
  if (!list.length) { console.log(JSON.stringify({ kayitlar: [] })); return; }
  list.forEach(function (k) { if (k.key === 'd' && /^(haber|acil)$/.test(sinifi(k)) && !koyHaberiMi(k.x)) k.yalnizHikaye = true; });   // elle seçilende de
  if (yalnizHikaye) list.forEach(function (k) { k.yalnizHikaye = true; });
  fs.mkdirSync(OUT, { recursive: true });
  var { chromium } = require('playwright'), br = await chromium.launch();
  for (var k of list) {
    for (var hik of [false, true]) {
      if (!hik && k.yalnizHikaye) { k.gonderi = null; continue; }   // yalnız hikâye: akış görseli yok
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
    secim: kimlik ? 'elle seçildi' : nedenYazi(SON_SECIM),   // neden bu kayıt (günlükteki son kayıt)
    uyari: kimlik ? [] : gununUyarilari(),                  // stok uyarıları: günün ilk öğleden sonra paylaşımında, yoksa boş
    kayitlar: list.map(function (k) {
      return { kimlik: k.kimlik, tur: k.yedek || k.x.tur || '', sira: k.sira || 0, neden: k.neden || '', baslik: ad(k), gonderi: k.gonderi, hikaye: k.hikaye,
        yalniz_hikaye: !!k.yalnizHikaye,   // true: akış gönderisi YOK, yalnız create_story
        dosyalar: (k.yalnizHikaye ? [] : ['images/instagram/' + k.kimlik + '-gonderi.jpg']).concat(['images/instagram/' + k.kimlik + '-hikaye.jpg']) };
    })
  }, null, 2));
}

module.exports = { kayitlar: kayitlar, panelTaze: panelTaze, saat: saat, sabahFiltre: sabahFiltre, bekleyen: bekleyen, bugunHaberSayisi: bugunHaberSayisi, yedekler: yedekler, turIciSira: turIciSira, esnafKategorileri: esnafKategorileri, aracIlani: aracIlani, cenazeDuyurusu: cenazeDuyurusu, metin: metin, state: state, stokRaporu: stokRaporu, nedenYazi: nedenYazi, baslikTarihi: baslikTarihi, sinifi: sinifi, koyHaberiMi: koyHaberiMi, performansHesapla: performansHesapla, _son: function () { return SON_SECIM; } };
var cmd = require.main === module ? process.argv[2] : null;
if (cmd === 'saat') {
  console.log(JSON.stringify(saat(), null, 2));
} else if (cmd === 'bekleyen') {
  var bk = bekleyen();   // sabah slotunda kendiliğinden yalnız öncelikli kayıtlar
  if (!bk.length) gunlukYaz({ secilen: null });   // boş geçiş de günlüğe (neden: eşik, sınır, uygun kayıt yok)
  console.log(JSON.stringify(bk.map(function (k) { var o = { kimlik: k.kimlik, tur: k.yedek || k.x.tur || '', sinif: k.sinif, baslik: ad(k), panel: k.panel, sira: k.sira }; if (k.puan != null) o.puan = k.puan; if (k.neden) o.neden = k.neden; return o; }), null, 2));
  if (!bk.length && SON_SECIM) console.error(nedenYazi(SON_SECIM));
} else if (cmd === 'neden') {
  var gl = state().gunluk || [];
  console.log(nedenYazi(gl[gl.length - 1]));
} else if (cmd === 'stok') {
  console.log(JSON.stringify(stokRaporu(), null, 2));
} else if (cmd === 'performans') {
  // Windsor get_data çıktısını (data dizisi ya da {data: […]}) okur, data/instagram-performans.json'u yazar
  var ham = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')), satirlar = Array.isArray(ham) ? ham : ham.data || [];
  var pf = performansHesapla(satirlar), eski = read('instagram-performans.json', null);
  if (eski && eski.puan) Object.keys(eski.puan).forEach(function (c) { if (!(c in pf.puan) || pf.tur[c].n < 3) { pf.puan[c] = eski.puan[c]; (pf.eski_korunan = pf.eski_korunan || []).push(c); } });
  fs.writeFileSync(path.join(root, 'data', 'instagram-performans.json'), JSON.stringify(pf, null, 2) + '\n');
  console.log(JSON.stringify(pf.puan));
} else if (cmd === 'hazirla') {
  hazirla(process.argv[3], process.argv[4] === 'yalniz-hikaye').catch(function (e) { console.error(e); process.exit(1); });
} else if (cmd === 'isaretle') {
  var s = state(), now = new Date().toISOString();
  process.argv.slice(3).forEach(function (id) { s.paylasilan[id] = s.paylasilan[id] || now; });
  // köyle ilgili olmayan bölge haberi yalnız hikâye olarak paylaşılır: ayrıca yalniz_hikaye'ye yazılır
  var dk = {}; kayitlar(true).forEach(function (k) { dk[k.kimlik] = k; });
  process.argv.slice(3).forEach(function (id) { var k = dk[id]; if (k && /^(haber|acil)$/.test(sinifi(k)) && !koyHaberiMi(k.x)) { s.yalniz_hikaye = s.yalniz_hikaye || {}; s.yalniz_hikaye[id] = s.paylasilan[id]; } });
  if (s.gorulen) process.argv.slice(3).forEach(function (id) { delete s.gorulen[id]; });
  kaydet(s);
  console.log(Object.keys(s.paylasilan).length + ' kayıt işaretli');
} else if (cmd === 'elle-gun' || cmd === 'elle-gun-sil') {
  var s = state(), tg = process.argv[3], aciklama = process.argv.slice(4).join(' ').trim();
  if (tg && !/^\d{4}-\d{2}-\d{2}$/.test(tg)) { aciklama = process.argv.slice(3).join(' ').trim(); tg = ''; }
  if (cmd === 'elle-gun-sil') {
    if (!tg) { console.error('Tarih gerekli: elle-gun-sil YYYY-AA-GG'); process.exit(1); }
    delete s.elle_gun[tg]; kaydet(s);
  } else if (tg || aciklama) {
    s.elle_gun[tg || bugun()] = aciklama || 'elle hazırlanmış paylaşım';
    // 60 günden eski kayıtları at (dosya büyümesin)
    Object.keys(s.elle_gun).forEach(function (d) { if (Date.parse(d) < Date.now() - 60 * 864e5) delete s.elle_gun[d]; });
    kaydet(s);
  }
  console.log(JSON.stringify(s.elle_gun, null, 2));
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
  // Serhat açıkça onaylarsa 800 pikselden küçük fotoğraf da kuyruğa girer (20 Aralık 2026); bilinmeyen kimlik yine reddedilir
  var gecerli = read('galeri.json', []).filter(function (x) { return x && x.foto && fs.existsSync(path.join(root, x.foto)); }).map(fotoKimlik);
  process.argv.slice(3).forEach(function (id) {
    if (gecerli.indexOf(id) < 0) { console.error('Bilinmeyen fotoğraf: ' + id); return; }
    hedef[id] = hedef[id] || now; delete diger[id];
  });
  kaydet(s);
  console.log(Object.keys(s.foto_onay).length + ' onaylı, ' + Object.keys(s.foto_red).length + ' reddedilmiş fotoğraf');
} else if (cmd !== null) {
  console.log('Kullanım: node araclar/instagram.js saat | bekleyen | hazirla [kimlik] | neden | stok | performans <windsor.json> | isaretle <kimlik>… | foto-aday [sayı] | foto-onayla <kimlik>… | foto-reddet <kimlik>… | elle-gun [YYYY-AA-GG] [açıklama] | elle-gun-sil <YYYY-AA-GG>');
}
