/* Hazır ilan şablonlarının (Vefat, Toplantı, Mevlit, Özel Gün) görsellerini üretir (Serhat, 2 Aralık 2026).

     node araclar/ilan-gorseli.js                 "ilan_ciz": true işaretli duyuruların görsellerini çizer
     node araclar/ilan-gorseli.js ornek <klasör>  üç şablonun boş (yer tutuculu) ve örnek dolu hâllerini çizer

   Yönetim panelinde Vefat, Toplantı ya da Mevlit seçilip form doldurulunca duyuru "ilan" bilgileriyle ve "ilan_ciz": true ile kaydedilir.
   GitHub Actions (haber-fotolari.yml) bu aracı çalıştırır: her ilan için iki görsel çıkar
     images/ilan/<ad>-gonderi.jpg  1080x1350  sitede liste fotoğrafı, WhatsApp/Facebook önizlemesi, Instagram gönderisi
     images/ilan/<ad>-hikaye.jpg   1080x1920  Instagram hikâyesi
   duyurunun "foto"su gönderi görseli, "ilan_hikaye"si hikâye görseli olur, "ilan_ciz" silinir.
   Çizim ortak.js'deki ilanKart()'tır: sitedeki kart ve paneldeki önizleme ile aynı. */
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var root = path.join(__dirname, '..');
require(path.join(root, 'ortak.js'));
var C = globalThis.CD;
var DIR = 'images/ilan';
function veri(f) { return 'data:image/jpeg;base64,' + fs.readFileSync(path.join(root, f)).toString('base64'); }
var FONT = 'https://fonts.googleapis.com/css2?family=PT+Serif:wght@400;700&display=block';

// Şablon 3:4'tür (896x1200). Gönderide (4:5) yüksekliğe sığar, yanlar; hikâyede (9:16) genişliğe sığar, üstü ve altı
// aynı görselin bulanık hâliyle dolar. Şablon kırpılmaz, çerçevesi bütün görünür.
function sayfaHtml(tur, c, hikaye, taslak) {
  var H = hikaye ? 1920 : 1350, sablon = veri('images/ilan/sablon-' + C.slug(tur) + '.jpg');
  var w = hikaye ? 1080 : Math.round(1350 * 896 / 1200);
  return '<!doctype html><html lang="tr"><head><meta charset="utf-8"><link rel="stylesheet" href="' + FONT + '"><style>' +
    '*{box-sizing:border-box}html,body{margin:0;width:1080px;height:' + H + 'px;overflow:hidden;background:#EDE7DE;position:relative}' + C.ILAN_CSS +
    '.bg{position:absolute;inset:-60px;background:url(\'' + sablon + '\') center/cover;filter:blur(30px) brightness(.97)}' +
    '.ik{position:absolute;left:50%;top:50%;width:' + w + 'px;transform:translate(-50%,-50%);box-shadow:0 0 40px rgba(0,0,0,.18)}' +
    '</style></head><body><div class="bg"></div>' + C.ilanKart(tur, c, { sablon: sablon, taslak: taslak }) + '</body></html>';
}

async function ciz(br, tur, c, dosya, hikaye, taslak) {
  var pg = await br.newPage({ viewport: { width: 1080, height: hikaye ? 1920 : 1350 } });
  // yazı tipleri Google Fonts'tan gelir; erişilemezse (ör. kısıtlı ağ) beklemeden yedek yazı tipiyle çizilir
  await pg.setContent(sayfaHtml(tur, c, hikaye, taslak), { waitUntil: 'load', timeout: 20000 }).catch(function () {});
  await Promise.race([pg.evaluate(function () { return document.fonts.ready.then(function () { return 1; }); }), pg.waitForTimeout(8000)]);
  await pg.waitForTimeout(150);
  await pg.screenshot({ path: dosya, type: 'jpeg', quality: 90 });
  await pg.close();
}

// bir türün çizimi değişince numarası artırılır: yeniden çizilen görsel yeni adla kaydedilir, önbellekte eskisi kalmaz
var CIZIM = { 'Vefat': '2' };
function dosyaAdi(x) {
  var c = x.ilan || {};
  var h = crypto.createHash('sha1').update(x.tur + (CIZIM[x.tur] || '') + JSON.stringify(c)).digest('hex').slice(0, 6);
  return C.slug(x.tur) + '-' + (C.normIso(x.tarih) || C.todayIso()) + '-' + (C.slug(c.ad || c.konu) || 'ilan').slice(0, 40) + '-' + h;
}

async function bekleyenler() {
  var fp = path.join(root, 'data', 'duyurular.json');
  var list = JSON.parse(fs.readFileSync(fp, 'utf8'));
  var is = list.filter(function (x) { return x && x.ilan_ciz && x.ilan && C.ilanVar(x.tur); });
  if (!is.length) { console.log('Çizilecek ilan yok'); return; }
  fs.mkdirSync(path.join(root, DIR), { recursive: true });
  var { chromium } = require('playwright'), br = await chromium.launch();
  for (var x of is) {
    var ad = dosyaAdi(x), g = DIR + '/' + ad + '-gonderi.jpg', s = DIR + '/' + ad + '-hikaye.jpg';
    await ciz(br, x.tur, x.ilan, path.join(root, g), false);
    await ciz(br, x.tur, x.ilan, path.join(root, s), true);
    // ilan değiştiyse eski görseller silinir (panelin geçici fotoğrafı olan boş şablon sablon-*.jpg asla silinmez)
    [x.foto, x.ilan_hikaye].forEach(function (o) { if (o && o.indexOf(DIR + '/') === 0 && !/\/sablon-/.test(o) && o !== g && o !== s) try { fs.unlinkSync(path.join(root, o)); } catch (e) {} });
    x.foto = g; x.ilan_hikaye = s; delete x.ilan_ciz;
    console.log('Çizildi: ' + g);
  }
  await br.close();
  fs.writeFileSync(fp, JSON.stringify(list, null, 2) + '\n');
}

async function ornek(klasor) {
  fs.mkdirSync(klasor, { recursive: true });
  var { chromium } = require('playwright'), br = await chromium.launch();
  var yarin = C.addDays(C.todayIso(), 1);
  var dolu = {
    'Vefat': { ad: 'Ahmet Yılmaz', cins: 'Erkek', giris: 'Köyümüz sakinlerinden', tarih: yarin, vakit: 'Öğle', yer: 'Köprüköy Camii', defin: 'Köprüköy Mezarlığı' },
    'Toplantı': { konu: 'Olağan Genel Kurul', tarih: yarin, saat: '14:00', yer: 'Dernek binası' },
    'Mevlit': { ad: 'Hasan Kaya', cins: 'Merhum', tarih: yarin, saat: 'İkindi namazından sonra', yer: 'Köprüköy Camii' },
    'Özel Gün': require('./ozel-gun.js').gununTebrigi(require('../data/resmi-gunler.json'), '2027-10-29').ilan
  };
  for (var tur of ['Vefat', 'Toplantı', 'Mevlit', 'Özel Gün']) {
    var s = C.slug(tur);
    await ciz(br, tur, {}, path.join(klasor, s + '-bos-gonderi.jpg'), false, true);
    await ciz(br, tur, {}, path.join(klasor, s + '-bos-hikaye.jpg'), true, true);
    await ciz(br, tur, dolu[tur], path.join(klasor, s + '-ornek-gonderi.jpg'), false);
  }
  await br.close();
}

module.exports = { sayfaHtml: sayfaHtml, ciz: ciz };
if (require.main === module) {
  var is = process.argv[2] === 'ornek' ? ornek(process.argv[3] || 'ilan-ornek') : bekleyenler();
  is.catch(function (e) { console.error(e); process.exit(1); });
}
