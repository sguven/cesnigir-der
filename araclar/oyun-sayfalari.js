/* Oyunların sade adresleri ve paylaşım önizlemeleri:

     strike/  toros/  av/   3d/index.html'in kopyaları (cesnigirder.org/strike/ doğrudan Çeşnigir Strike'ı açar)
     oyun/                  Oyun Odası'nın paylaşım sayfası: önizleme gösterir, ana sayfadaki Oyun Odası'na götürür;
                            oyun/?masa=57 davet bağlantısı o masaya götürür

   Kopyalar <base href="../3d/"> taşır: sayfadaki bütün göreli adresler (model, resimler, "Siteye dön") 3d/ sayfasındaki gibi çalışır.
   3d/index.html değişince yeniden çalıştırın (site-sayfalari.js de her çalışmada bunu çağırır):

     node araclar/oyun-sayfalari.js */
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
var SITE = 'https://' + fs.readFileSync(path.join(root, 'CNAME'), 'utf8').trim() + '/';

var OYUNLAR = [
  { klasor: 'strike', mod: 'oyun', resim: 'oyun-strike-paylasim.jpg',
    baslik: 'Çeşnigir Strike: Köprüköy\'ün 3D modelinde oyun · Çeşnigir-Der',
    ogBaslik: 'Çeşnigir Strike',
    aciklama: 'Köprüköy\'ün birebir 3D modelinde botlara karşı ya da arkadaşlarınızla birlikte oynayın. Telefonda ve bilgisayarda, indirmeden.' },
  { klasor: 'toros', mod: 'toros', resim: 'oyun-toros-paylasim.jpg',
    baslik: 'Çeşnigir Toros Sürüşü: Köprüköy\'ün 3D modelinde Toros\'la gezin · Çeşnigir-Der',
    ogBaslik: 'Çeşnigir Toros Sürüşü',
    aciklama: 'Köprüköy\'ün 3D modelinde Toros\'la köyü gezin: köprüden geçin, sokaklarda dolaşın. Telefonda ve bilgisayarda, indirmeden.' },
  { klasor: 'av', mod: 'av', resim: 'oyun-av-paylasim.jpg',
    baslik: 'Köprüköy Av Partisi · Çeşnigir-Der',
    ogBaslik: 'Köprüköy Av Partisi',
    aciklama: 'Köprüköy\'ün 3D modelinde av partisi. Telefonda ve bilgisayarda, indirmeden oynayın.' }
];

function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
function meta(h, re, deger) { if (!re.test(h)) throw new Error('3d/index.html içinde bulunamadı: ' + re); return h.replace(re, function (m, a, b) { return a + deger + b; }); }
function yaz(rel, html) { var f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); }

function uret() {
  var kaynak = fs.readFileSync(path.join(root, '3d', 'index.html'), 'utf8');
  OYUNLAR.forEach(function (o) {
    var url = SITE + o.klasor + '/', h = kaynak;
    h = meta(h, /(<title>)[^<]*(<\/title>)/, esc(o.baslik));
    h = meta(h, /(<link rel="canonical" href=")[^"]*(")/, url);
    h = meta(h, /(<meta property="og:url" content=")[^"]*(")/, url);
    h = meta(h, /(<meta name="description" content=")[^"]*(")/, esc(o.aciklama));
    h = meta(h, /(<meta property="og:title" content=")[^"]*(")/, esc(o.ogBaslik));
    h = meta(h, /(<meta property="og:description" content=")[^"]*(")/, esc(o.aciklama));
    h = meta(h, /(<meta property="og:image" content=")[^"]*(")/, SITE + 'images/' + o.resim);
    h = meta(h, /(<meta name="twitter:card" content=")[^"]*(")/, 'summary');
    // göreli adresler 3d/ klasörüne göre; oyun kendiliğinden seçili
    h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../3d/">\n<script>window.KK_MOD = ' + JSON.stringify(o.mod) + ';</script>');
    h = h.replace(/^<!doctype html>\n/i, '<!doctype html>\n<!-- Bu dosya araclar/oyun-sayfalari.js ile 3d/index.html\'den üretilir; elle değiştirmeyin. -->\n');
    yaz(o.klasor + '/index.html', h);
  });

  // Oyun Odası paylaşım sayfası (davet: oyun/?masa=57)
  var b = 'Oyun Odası: okey, 101, tavla, pişti, batak, king, briç · Çeşnigir-Der';
  var d = 'Köprüköy\'ün Oyun Odası: okey, 101, tavla, pişti, batak, king, briç. Arkadaşlarınızla ya da bilgisayara karşı oynayın; Çeşnigir Strike ve Toros Sürüşü de burada.';
  yaz('oyun/index.html', '<!doctype html>\n<!-- Bu dosya araclar/oyun-sayfalari.js ile üretilir; elle değiştirmeyin. -->\n<html lang="tr">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(b) + '</title>\n' +
    '<link rel="canonical" href="' + SITE + 'oyun/">\n<meta name="description" content="' + esc(d) + '">\n' +
    '<meta property="og:title" content="Çeşnigir-Der Oyun Odası">\n<meta property="og:description" content="' + esc(d) + '">\n' +
    '<meta property="og:type" content="website">\n<meta property="og:site_name" content="Çeşnigir-Der">\n<meta property="og:url" content="' + SITE + 'oyun/">\n' +
    '<meta property="og:image" content="' + SITE + 'images/oyun-odasi-paylasim.jpg">\n<meta name="twitter:card" content="summary_large_image">\n' +
    '<link rel="icon" href="../images/logo-160.png">\n' +
    '<script>(function () { var m = /[?&]masa=(\\d{1,6})\\b/.exec(location.search); location.replace(\'../#/oyun\' + (m ? \'/\' + m[1] : \'\')); })();</script>\n' +
    '<noscript><meta http-equiv="refresh" content="0; url=../#/oyun"></noscript>\n</head>\n<body>\n' +
    '<p style="font:18px sans-serif;padding:24px;text-align:center">Oyun Odası açılıyor… <a href="../#/oyun">Açılmazsa buraya dokunun</a></p>\n</body>\n</html>\n');
  console.log('Oyun sayfaları yazıldı: ' + OYUNLAR.map(function (o) { return o.klasor + '/'; }).join(' ') + ' oyun/');
}

module.exports = uret;
if (require.main === module) uret();
