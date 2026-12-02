/* Vefat (cenaze) ilanlarının görsellerini üretir (Serhat, 2 Aralık 2026).

     node araclar/vefat-ilani.js              "ilan_ciz": true işaretli vefat duyurularının görsellerini çizer
     node araclar/vefat-ilani.js ornek <klasör>   boş (yer tutuculu) ve örnek dolu ilanı çizer (tasarımı görmek için)

   Yönetim panelinde "Vefat" seçilip form doldurulunca duyuru "cenaze" bilgileriyle ve "ilan_ciz": true ile kaydedilir.
   GitHub Actions (haber-fotolari.yml) bu aracı çalıştırır: her ilan için iki görsel çıkar
     images/vefat-ilan/<ad>-gonderi.jpg  1080x1350  sitede liste fotoğrafı, WhatsApp/Facebook önizlemesi, Instagram gönderisi
     images/vefat-ilan/<ad>-hikaye.jpg   1080x1920  Instagram hikâyesi
   duyurunun "foto"su gönderi görseli, "ilan_hikaye"si hikâye görseli olur, "ilan_ciz" silinir.
   Çizim ortak.js'deki vefatIlan()'dır: sitedeki kart ve paneldeki önizleme ile aynı. */
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var root = path.join(__dirname, '..');
require(path.join(root, 'ortak.js'));
var C = globalThis.CD;
var DIR = 'images/vefat-ilan';
var LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'images', 'logo.png')).toString('base64');
var FONT = 'https://fonts.googleapis.com/css2?family=Merriweather:wght@700;900&family=Source+Sans+3:wght@400;600;700&display=block';

function sayfaHtml(c, hikaye, taslak) {
  var H = hikaye ? 1920 : 1350;
  return '<!doctype html><html lang="tr"><head><meta charset="utf-8"><link rel="stylesheet" href="' + FONT + '"><style>' +
    '*{box-sizing:border-box}html,body{margin:0;width:1080px;height:' + H + 'px;overflow:hidden;background:#FBF9F4}' + C.VEFAT_CSS +
    // hikâyede ekranın üstü ve altı Instagram'ın yazılarıyla kaplanır: içerik ortada, kenarlarda boşluk
    '.vi{width:1080px;height:' + H + 'px;font-size:' + (hikaye ? 35 : 32) + 'px' + (hikaye ? ';padding-top:5em;padding-bottom:5em' : '') + '}' +
    (hikaye ? '.vi .vi-ayr{margin:1em 0 1.3em}.vi .vi-dua{margin-top:1.2em}.vi .vi-bilgi{margin-top:1.5em}.vi .vi-ayak{margin-top:2.2em}' : '') +
    '</style></head><body>' + C.vefatIlan(c, LOGO, { taslak: taslak }) + '</body></html>';
}

async function ciz(br, c, dosya, hikaye, taslak) {
  var pg = await br.newPage({ viewport: { width: 1080, height: hikaye ? 1920 : 1350 } });
  // yazı tipleri Google Fonts'tan gelir; erişilemezse (ör. kısıtlı ağ) beklemeden yedek yazı tipiyle çizilir
  await pg.setContent(sayfaHtml(c, hikaye, taslak), { waitUntil: 'load', timeout: 20000 }).catch(function () {});
  await Promise.race([pg.evaluate(function () { return document.fonts.ready.then(function () { return 1; }); }), pg.waitForTimeout(8000)]);
  await pg.waitForTimeout(150);
  await pg.screenshot({ path: dosya, type: 'jpeg', quality: 90 });
  await pg.close();
}

function dosyaAdi(x) {
  var c = x.cenaze || {};
  var h = crypto.createHash('sha1').update(JSON.stringify(c)).digest('hex').slice(0, 6);
  return 'vefat-' + (C.normIso(x.tarih) || C.todayIso()) + '-' + (C.slug(c.ad) || 'ilan').slice(0, 40) + '-' + h;
}

async function bekleyenler() {
  var fp = path.join(root, 'data', 'duyurular.json');
  var list = JSON.parse(fs.readFileSync(fp, 'utf8'));
  var is = list.filter(function (x) { return x && x.ilan_ciz && x.cenaze; });
  if (!is.length) { console.log('Çizilecek vefat ilanı yok'); return; }
  fs.mkdirSync(path.join(root, DIR), { recursive: true });
  var { chromium } = require('playwright'), br = await chromium.launch();
  for (var x of is) {
    var ad = dosyaAdi(x), g = DIR + '/' + ad + '-gonderi.jpg', s = DIR + '/' + ad + '-hikaye.jpg';
    await ciz(br, x.cenaze, path.join(root, g), false);
    await ciz(br, x.cenaze, path.join(root, s), true);
    // ilan değiştiyse eski görseller silinir
    [x.foto, x.ilan_hikaye].forEach(function (o) { if (o && o.indexOf(DIR + '/') === 0 && o !== g && o !== s) try { fs.unlinkSync(path.join(root, o)); } catch (e) {} });
    x.foto = g; x.ilan_hikaye = s; delete x.ilan_ciz;
    console.log('Çizildi: ' + g);
  }
  await br.close();
  fs.writeFileSync(fp, JSON.stringify(list, null, 2) + '\n');
}

async function ornek(klasor) {
  fs.mkdirSync(klasor, { recursive: true });
  var { chromium } = require('playwright'), br = await chromium.launch();
  var dolu = { ad: 'Ahmet Yılmaz', cins: 'Erkek', giris: 'Köyümüz sakinlerinden', tarih: C.addDays(C.todayIso(), 1), vakit: 'Öğle', yer: 'Köprüköy Camii', defin: 'Köprüköy Mezarlığı' };
  await ciz(br, {}, path.join(klasor, 'taslak-gonderi.jpg'), false, true);
  await ciz(br, {}, path.join(klasor, 'taslak-hikaye.jpg'), true, true);
  await ciz(br, dolu, path.join(klasor, 'ornek-gonderi.jpg'), false);
  await ciz(br, dolu, path.join(klasor, 'ornek-hikaye.jpg'), true);
  await br.close();
}

module.exports = { sayfaHtml: sayfaHtml, ciz: ciz };
if (require.main === module) {
  var is = process.argv[2] === 'ornek' ? ornek(process.argv[3] || 'vefat-ornek') : bekleyenler();
  is.catch(function (e) { console.error(e); process.exit(1); });
}
