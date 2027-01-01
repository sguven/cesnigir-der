/* Oyun duyurusu görseli (Serhat, 14 Aralık 2026): oyunun logosu ortada, solda "YENİ OYUN" + kısa söz, sağda öne çıkanlar ve sade adres.
   1200x675 JPEG, images/haber/<ad>-duyuru.jpg. Logo ortadaki 440 px'te: duyuru listesi kartı kırpsa da logo kesilmez (duyuru-gorselleri kuralı).
   Kullanım: node araclar/oyun-duyuru-gorseli.js <ad> <logo> "<söz, | ile satır>" "<özellik1|özellik2|…>" "<adres>"
   Örnek:    node araclar/oyun-duyuru-gorseli.js toros-surusu images/oyun-toros-paylasim.jpg "Toros'la|köyü gezin" "📯 Korna|📻 Keskin FM|💿 Türkü|🎥 3 kamera" cesnigirder.org/toros
   Sonra: python3 araclar/kucuk-fotolar.py (eski küçük kopyayı önce silin). */
var fs = require('fs'), path = require('path');
var a = process.argv.slice(2);
if (a.length !== 5) { console.error('Kullanım: node araclar/oyun-duyuru-gorseli.js <ad> <logo> "<söz>" "<özellikler>" "<adres>"'); process.exit(1); }
var root = path.join(__dirname, '..'), esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var logo = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(root, a[1])).toString('base64');
var soz = a[2].split('|').map(esc).join('<br>'), oz = a[3].split('|').map(esc).join('<br>');
var html = '<html><body style="margin:0"><div id="c" style="width:1200px;height:675px;position:relative;overflow:hidden;background:#101317;font-family:\'DejaVu Sans\',sans-serif">' +
  '<div style="position:absolute;inset:-60px;background:url(' + logo + ') center/cover;filter:blur(38px) brightness(.45) saturate(1.2)"></div>' +
  '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(16,19,23,0) 30%,rgba(16,19,23,.75) 85%)"></div>' +
  '<img src="' + logo + '" style="position:absolute;left:380px;top:117px;width:440px;height:440px;border-radius:22px;box-shadow:0 14px 50px rgba(0,0,0,.7)">' +
  '<div style="position:absolute;left:40px;top:0;bottom:0;width:300px;display:flex;flex-direction:column;justify-content:center;align-items:center;color:#fff;text-align:center">' +
  '<div style="font-size:22px;letter-spacing:4px;color:#f3c24b;font-weight:bold">YENİ OYUN</div>' +
  '<div style="font-size:38px;font-weight:bold;margin-top:10px;line-height:1.15">' + soz + '</div></div>' +
  '<div style="position:absolute;right:40px;top:0;bottom:0;width:300px;display:flex;flex-direction:column;justify-content:center;align-items:center;color:#fff;text-align:center">' +
  '<div style="font-size:24px;line-height:1.6">' + oz + '</div>' +
  '<div style="font-size:21px;margin-top:16px;color:#f3c24b;font-weight:bold">' + esc(a[4]) + '</div></div></div></body></html>';
(async function () {
  var b = await require('playwright').chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 675 } });
  await p.setContent(html); await p.waitForTimeout(300);
  var out = path.join(root, 'images', 'haber', a[0] + '-duyuru.jpg');
  await p.locator('#c').screenshot({ path: out, type: 'jpeg', quality: 86 });
  await b.close(); console.log(path.relative(root, out));
})().catch(function (e) { console.error(e); process.exit(1); });
