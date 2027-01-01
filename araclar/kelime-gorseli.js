/* "Bir kelimenin izinde" yazılarının kapak görseli (Serhat, 1 Ocak 2027): arkada 1972 köprü fotoğrafı, ortada kelime ve anlamı.
   1200x675 JPEG, images/haber/<ad>-kelimesi.jpg. Kart ortadaki 450 px'te: duyuru listesi görseli kırpsa da kesilmez.
   Kullanım: node araclar/kelime-gorseli.js <ad> "<kelime>" "<anlam, | ile satır>" "<not, | ile satır>"
   Örnek:    node araclar/kelime-gorseli.js bildir "bıldır" "geçen yıl" "Keskin ağzındaki anlamı|Kırıkkale İli Ağızları, 2014" */
var fs = require('fs'), path = require('path');
var a = process.argv.slice(2);
if (a.length !== 4) { console.error('Kullanım: node araclar/kelime-gorseli.js <ad> "<kelime>" "<anlam>" "<not>"'); process.exit(1); }
var root = path.join(__dirname, '..');
function b64(f) { return fs.readFileSync(path.join(root, f)).toString('base64'); }
function satir(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).split('|').join('<br>'); }
var html = '<style>@font-face{font-family:M;src:url(data:font/woff2;base64,' + b64('fonts/merriweather-700-tr.woff2') + ')}' +
  '@font-face{font-family:S;font-weight:200 900;src:url(data:font/woff2;base64,' + b64('fonts/sourcesans3-tr.woff2') + ')}' +
  'body{margin:0;width:1200px;height:675px;display:flex;align-items:center;justify-content:center;text-align:center;font-family:S;' +
  '}body::before{content:"";position:absolute;inset:0;filter:sepia(.5) saturate(.75) brightness(.74);background:url(data:image/jpeg;base64,' + b64('images/kopru-1972.jpg') + ') center/cover}' +
  '#k{position:relative;width:450px;height:511px;box-sizing:border-box;padding:36px 20px 0;background:#FBF6EF;border-radius:10px;box-shadow:0 14px 44px rgba(0,0,0,.45)}' +
  '</style><div id="k"><div style="font-size:28px;font-weight:600;color:#7A2E1C">Bir kelimenin izinde</div>' +
  '<div id="w" style="font:700 120px/1.25 M;color:#7A2E1C;white-space:nowrap;height:150px;display:flex;align-items:center;justify-content:center">' + satir(a[1]) + '</div>' +
  '<div style="width:90px;height:4px;background:#C79A45;margin:14px auto 24px"></div>' +
  '<div style="height:94px;display:flex;align-items:center;justify-content:center;font-size:36px;line-height:47px;font-weight:600;color:#1F1A17">' + satir(a[2]) + '</div>' +
  '<div style="margin-top:20px;font-size:25px;line-height:34px;color:#5E544C">' + satir(a[3]) + '</div></div>';
(async function () {
  var b = await require('playwright').chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 675 } });
  await p.setContent(html);
  await p.evaluate(async function () {   // uzun kelime karta sığana kadar küçülür
    await document.fonts.ready;
    var w = document.getElementById('w'), n = 120;
    while (w.scrollWidth > w.clientWidth && n > 50) w.style.fontSize = (n -= 4) + 'px';
  });
  var out = path.join(root, 'images', 'haber', a[0] + '-kelimesi.jpg');
  await p.screenshot({ path: out, type: 'jpeg', quality: 86 });
  await b.close(); console.log(path.relative(root, out));
})().catch(function (e) { console.error(e); process.exit(1); });
