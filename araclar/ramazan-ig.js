/* Ramazan 2027: her güne özel Instagram gönderisi + hikâyesi ve 3 Şubat'taki "Ramazan Köşesi açıldı" tanıtımı (Serhat, 1 Ocak 2027).
   .github/workflows/ramazan-instagram.yml çalıştırır; yapay zekâ kullanmaz. Metinler ve vakitler: data/ramazan-2027.json.

     node araclar/ramazan-ig.js ciz <gün 1-29 | tanitim | hepsi> [klasör]   yalnız görselleri çizer (varsayılan images/instagram)
     node araclar/ramazan-ig.js duyuru                                     sitedeki duyurunun kapağını çizer (images/haber/ramazan-kosesi-duyuru.jpg)
     node araclar/ramazan-ig.js metin <gün | tanitim>                      gönderinin açıklamasını yazar
     node araclar/ramazan-ig.js bugun                                      bugün paylaşılacak iş (yoksa boş)
     node araclar/ramazan-ig.js paylas                                     bugünün işini akışa ve hikâyeye gönderir (WINDSOR_API_KEY gerekir)

   Sonuç data/instagram-panel.json'a "ramazan-01" … "ramazan-29" ve "ramazan-tanitim" adıyla yazılır; aynı gün iki kez paylaşılmaz.
   Günlük haber sınırına sayılmaz ve 19.40 paylaşımını etkilemez (sabah paylaşımı). Durdurmak: iş akışı dosyasını silin. */
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..'), P = require('./instagram-panel.js');
var V = JSON.parse(fs.readFileSync(path.join(root, 'data', 'ramazan-2027.json'), 'utf8'));
var TANITIM = '2027-02-03', G = 864e5, AY = ['Ocak', 'Şubat', 'Mart'], GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function b64(f, tur) { return 'data:' + tur + ';base64,' + fs.readFileSync(path.join(root, f)).toString('base64'); }
function tarih(n) { var d = new Date(Date.parse(V.ilk) + (n - 1) * G); return d.getUTCDate() + ' ' + AY[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ' ' + GUN[d.getUTCDay()]; }
function iso(n) { return new Date(Date.parse(V.ilk) + (n - 1) * G).toISOString().slice(0, 10); }
function trSimdi() { return new Date(Date.now() + 3 * 36e5).toISOString(); }
function kadirMi(n) { return iso(n) === V.kadir; }

// bugünün işi: gün numarası, 'tanitim' ya da null. Gecikmiş bir çalışma iftardan sonra o günün vaktini paylaşmasın.
function bugun() {
  var t = trSimdi(), g = t.slice(0, 10), n = Math.round((Date.parse(g) - Date.parse(V.ilk)) / G) + 1;
  if (g === TANITIM) return 'tanitim';
  return n >= 1 && n <= V.gunler.length && t.slice(11, 16) < V.sehirler.Keskin[n - 1][4] ? n : null;
}
function kimlik(x) { return 'ramazan-' + (x === 'tanitim' ? x : String(x).padStart(2, '0')); }

var HILAL = 'M30 33a17 17 0 1 0 14.5 25.9A14 14 0 1 1 30 33Z';
function asma(x, boy, ne, olcek) {   // tepeden sarkan süs
  var s = ne === 'hilal' ? '<path d="' + HILAL + '" transform="translate(-30 -33)" fill="url(#a)"/>' :
    ne === 'yildiz' ? '<path d="m0 0 2.5 5.3 5.8.8-4.2 4 1 5.8L0 13.100l-5.1 2.8 1-5.8-4.2-4L-2.5 5.3Z" fill="url(#a)"/>' :
    '<circle cy="20" r="21" fill="#FFC64D" opacity=".16"/><path d="M0 0c1.6 3 7 4.5 8 9H-8c1-4.5 6.4-6 8-9Z" fill="url(#a)"/><path d="M-8 10H8l2.5 9L6 30H-6l-4.5-11Z" fill="url(#i)" stroke="#C8912F" stroke-width="1.6"/><path d="M0 10v20M-4.5 10-6 19l3 11M4.5 10 6 19 3 30M-10.5 19h21" fill="none" stroke="#B57C22"/><path d="M-7 30H7l-2 4H-5Z" fill="url(#a)"/><path d="M0 34v8" stroke="#EBC063" stroke-width="1.6"/><circle cy="43" r="1.8" fill="#EBC063"/>';
  return '<path d="M' + x + ' 0V' + boy + '" stroke="#EBC063" stroke-width="2" opacity=".8"/><g transform="translate(' + x + ' ' + boy + ') scale(' + olcek + ')">' + s + '</g>';
}
// fener: fenerin yeri (bayrağın üstüne gelmesin); hilalsiz: duyuru kapağında hilal ortada
function susler(W, hik, fener, hilalsiz) {
  var k = hik ? 1 : .62; fener = fener || W - 110;
  return '<svg style="position:absolute;left:0;top:0" width="' + W + '" height="620"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9AE"/><stop offset=".55" stop-color="#EBC063"/><stop offset="1" stop-color="#B98226"/></linearGradient>' +
    '<radialGradient id="i"><stop offset="0" stop-color="#FFF3C4"/><stop offset=".6" stop-color="#FFC64D"/><stop offset="1" stop-color="#E08A1E"/></radialGradient></defs>' +
    asma(hik ? 105 : 120, 150 * k, hilalsiz ? 'yildiz' : 'hilal', hik ? 2.3 : 2.7) + asma(212, 70 * k, 'yildiz', 2) + asma(fener, 130 * k, 'fener', fener < W - 200 ? 2.3 : 2.9) + (fener < W - 200 ? '' : asma(W - 205, 60 * k, 'yildiz', 2)) + '</svg>';
}
var ORTAK = null;
function sayfa(W, H, ust, ic, hik, fener) {
  ORTAK = ORTAK || { s: b64('fonts/merriweather-700-tr.woff2', 'font/woff2'), a: b64('fonts/sourcesans3-tr.woff2', 'font/woff2'), k: b64('images/kapak.jpg', 'image/jpeg') };
  return '<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>@font-face{font-family:M;src:url(' + ORTAK.s + ')}@font-face{font-family:S;font-weight:400 700;src:url(' + ORTAK.a + ')}' +
    '*{box-sizing:border-box;margin:0;padding:0}body{width:' + W + 'px;height:' + H + 'px;background:#5A1F12;color:#fff;font-family:S,Arial,sans-serif;overflow:hidden;position:relative;text-align:center}' +
    '.k{position:absolute;left:0;right:0;top:0;height:' + ust + 'px;background:url(' + ORTAK.k + ') 50% 0/auto 100%}.k:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(13,20,40,.25),rgba(90,31,18,0) 35%,rgba(90,31,18,.25) 62%,#5A1F12 99%)}' +
    'h1{font:700 82px/1.15 M,serif;text-shadow:0 2px 14px rgba(0,0,0,.45)}.t{font-size:41px;color:#F6E2C0;margin-top:10px}.g{position:absolute;left:70px;right:70px;display:flex;flex-direction:column;justify-content:space-between}' +
    '.iki{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:34px}.iki div{background:rgba(255,255,255,.1);border:2px solid rgba(240,199,107,.55);border-radius:26px;padding:16px 0 20px;font-size:36px;color:#F6D48C}.iki b{display:block;font:700 100px/1.1 M,serif;color:#fff}' +
    '.d{margin-top:24px;font-size:34px;line-height:1.35;font-weight:700}.d small{display:block;font-size:31px;font-weight:400;color:#F6D48C}.kart{background:#FAF6EF;color:#231A14;border-left:16px solid #B8862E;border-radius:26px;text-align:left;padding:28px 38px;margin-top:26px}' +
    '.kart p{font:700 40px/1.36 M,serif}.kart small{display:block;margin-top:12px;font-size:29px;color:#5A4C40}.kart.y{border-color:#0B7A54}.kart.y p{font:400 38px/1.34 S,sans-serif}.ayak{font-size:36px;font-weight:700;color:#F6D48C;margin-top:30px}' +
    '.az h1{font-size:72px}.az .t{font-size:36px;margin-top:4px}.az .iki{margin-top:20px}.az .iki div{padding:8px 0 12px;font-size:32px}.az .iki b{font-size:86px}.az .d{margin-top:14px}.az .d small{font-size:28px}.az .kart{padding:18px 32px;margin-top:18px}.az .kart small{margin-top:6px;font-size:26px}.az .ayak{margin-top:18px;font-size:32px}</style></head><body class="' + (H === 1350 ? 'az' : '') + '"><div class="k"></div>' + (W === 1080 ? susler(W, hik, fener) : '') + ic + '</body></html>';
}
function gunHtml(n, hik) {
  var g = V.gunler[n - 1], v = V.sehirler.Keskin[n - 1], uz = g.soz.length, f = uz > 125 ? 34 : uz > 90 ? 37 : uz < 45 ? 46 : 41;
  var dig = ['Kırıkkale', 'Ankara', 'İstanbul', 'İzmir'].map(function (s) { return s + ' ' + V.sehirler[s][n - 1][4]; });
  return sayfa(1080, hik ? 1920 : 1350, hik ? 800 : 470, '<div class="g" style="top:' + (hik ? 560 : 262) + 'px;min-height:' + (hik ? 1120 : 1048) + 'px"><div><h1>Ramazan\'ın ' + n + '. Günü</h1><div class="t">' + tarih(n) + ' · Keskin' + (kadirMi(n) ? '<br><b style="color:#FFE9AE">Bu akşam Kadir Gecesi</b>' : '') + '</div></div>' +
    '<div class="iki"><div>İmsak<b>' + v[0] + '</b></div><div>İftar<b>' + v[4] + '</b></div></div><div class="d"><small>Diğer şehirlerde iftar</small>' + (hik ? dig.slice(0, 2).join(' · ') + '<br>' + dig.slice(2).join(' · ') : '<span style="font-size:32px">' + dig.join(' · ') + '</span>') + '</div>' +
    '<div class="kart"><p style="font-size:' + f + 'px">“' + esc(g.soz) + '”</p><small>' + esc(g.tur + ' · ' + g.kaynak) + '</small></div>' +
    '<div class="kart y"><p' + (hik ? '' : ' style="font-size:35px"') + '>' + esc(g.tavsiye) + '</p><small>Günün tavsiyesi · Sağlık Bakanlığı</small></div>' +
    '<div class="ayak">Tüm imsakiye: cesnigirder.org › Ramazan Köşesi</div></div>', hik, hik ? 0 : 832);
}
var MADDE = ['Günlük imsak ve iftar vakitleri', 'İftara ve sahura kalan süre', 'Keskin, Kırıkkale, Ankara, İstanbul, İzmir', 'Her gün bir ayet ya da hadis', 'Sağlık Bakanlığı\'ndan günün tavsiyesi'];
function tanitimHtml(hik) {
  return sayfa(1080, hik ? 1920 : 1350, hik ? 800 : 610, '<div class="g" style="top:' + (hik ? 590 : 430) + 'px"><div class="t" style="font-weight:700;letter-spacing:.06em">HOŞ GELDİN YA ŞEHR-İ RAMAZAN</div><h1 style="font-size:92px;margin-top:8px">Ramazan Köşesi açıldı</h1>' +
    '<div class="kart" style="margin-top:38px;padding:34px 44px">' + MADDE.map(function (m) { return '<p style="font:700 40px/1.6 S,sans-serif"><svg width="30" height="32" viewBox="11 31 36 38" style="vertical-align:-3px;margin-right:18px"><path d="' + HILAL + '" fill="#B8862E"/></svg>' + esc(m) + '</p>'; }).join('') + '</div>' +
    '<div class="t" style="margin-top:34px;color:#fff">İlk oruç: <b>8 Şubat 2027 Pazartesi</b></div><div class="ayak" style="margin-top:' + (hik ? 34 : 18) + 'px;font-size:42px">cesnigirder.org › Ramazan Köşesi</div></div>', hik);
}
// Sitedeki duyuru kapağı (1200x675): liste kartı kenarlardan kırptığı için yazı ortadaki 600 pikselde
function duyuruHtml() {
  return sayfa(1200, 675, 675, '<div style="position:absolute;inset:0;background:rgba(70,22,12,.42)"></div>' + susler(1200, false, 0, true) +
    '<div style="position:absolute;left:270px;right:270px;top:130px"><svg width="128" height="136" viewBox="11 31 36 38"><path d="' + HILAL + '" fill="url(#a)"/></svg><h1 style="font-size:84px;margin-top:14px">Ramazan Köşesi</h1><div class="t" style="font-size:40px;margin-top:20px">İmsakiye · İftar sayacı<br>Günün sözü</div></div>', false)
    .replace('.k:after{', '.k{background-size:auto 185%;background-position:50% 88%;filter:blur(3px);transform:scale(1.03)}.k:after{');
}
function metin(x) {
  var et = '\n\n#ramazan #ramazan2027 #iftar #imsakiye #keskin #kırıkkale #köprüköy #çeşnigirder';
  if (x === 'tanitim') return 'Ramazan Köşesi açıldı 🌙\n\nRamazan\'a 5 gün kaldı. Sitemizde Ramazan boyunca:\n\n' + MADDE.map(function (m) { return '• ' + m; }).join('\n') + '\n\nİlk oruç 8 Şubat 2027 Pazartesi. Bakmak için profilimizdeki bağlantıdan sitemize girin: cesnigirder.org › Ramazan Köşesi' + et;
  var g = V.gunler[x - 1], v = V.sehirler.Keskin[x - 1];
  return 'Ramazan\'ın ' + x + '. günü 🌙 ' + tarih(x) + (kadirMi(x) ? '\nBu akşam Kadir Gecesi. Kadir Geceniz mübarek olsun.' : '') + '\n\nKeskin\'de imsak ' + v[0] + ', iftar ' + v[4] + '\nİftar: ' +
    ['Kırıkkale', 'Ankara', 'İstanbul', 'İzmir'].map(function (s) { return s + ' ' + V.sehirler[s][x - 1][4]; }).join(' · ') + '\n\n“' + g.soz + '”\n' + g.tur + ' · ' + g.kaynak + '\n\nGünün tavsiyesi: ' + g.tavsiye + ' (Sağlık Bakanlığı)\n\nHayırlı Ramazanlar. Bütün imsakiye: cesnigirder.org › Ramazan Köşesi (bağlantı profilimizde)' + et;
}
async function ciz(liste, klasor) {
  fs.mkdirSync(klasor, { recursive: true });
  var br = await require('playwright').chromium.launch(), out = [];
  async function bir(html, W, H, f) {
    var p = await br.newPage({ viewport: { width: W, height: H } });
    await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(function () { return document.fonts.ready; });
    // sığmazsa kartların yazısı biraz küçülür (en az 30 piksel)
    await p.evaluate(function (son) { var g = document.querySelector('.g'), ps = [].slice.call(document.querySelectorAll('.g .kart p')); for (var i = 0; g && i < 12 && g.getBoundingClientRect().bottom > son; i++) ps.forEach(function (e) { var f = parseFloat(getComputedStyle(e).fontSize); if (f > 30) e.style.fontSize = f - 1 + 'px'; }); }, H === 1920 ? 1700 : 1322);
    var tasma = await p.evaluate(function (H) { var g = document.querySelector('.g'); return g ? Math.round(g.getBoundingClientRect().bottom) : 0; }, H);
    if (tasma > H - (H === 1920 ? 200 : 24)) { await br.close(); throw new Error(path.basename(f) + ': yazı görsele sığmadı (' + tasma + ')'); }
    await p.screenshot({ path: f, type: 'jpeg', quality: 88 }); await p.close(); out.push(f);
  }
  for (var x of liste) {
    if (x === 'duyuru') { await bir(duyuruHtml(), 1200, 675, path.join(klasor, 'ramazan-kosesi-duyuru.jpg')); continue; }
    for (var hik of [false, true]) await bir(x === 'tanitim' ? tanitimHtml(hik) : gunHtml(x, hik), 1080, hik ? 1920 : 1350, path.join(klasor, kimlik(x) + (hik ? '-hikaye' : '-gonderi') + '.jpg'));
  }
  await br.close(); return out;
}
async function paylas() {
  P.guncelle();
  var x = bugun(); if (x === null) { console.log('Bugün paylaşım yok'); return; }
  var id = kimlik(x), eski = P.istekler()[id];
  // yalnız "hata" (Instagram'a gitmedi) yeniden denenir; "belirsiz" ve "paylasiliyor" iki kez paylaşmamak için denenmez
  if (eski && eski.durum !== 'hata') { console.log(id + ' zaten: ' + eski.durum); return; }
  var sonuc = { durum: 'paylasildi' };
  try {
    if (!P.anahtarVar) throw P.hata('Windsor anahtarı GitHub\'a henüz eklenmemiş');
    await ciz([x], path.join(root, 'images', 'instagram'));
    var dosya = ['-gonderi', '-hikaye'].map(function (e) { return 'images/instagram/' + id + e + '.jpg'; });
    var sha = await P.yaz(id, { zaman: new Date().toISOString(), durum: 'paylasiliyor' }, dosya), ad = dosya.map(function (f) { return P.HAM + sha + '/' + f; });
    await P.gorselHazir(ad[0]); await P.gorselHazir(ad[1]);
    await P.windsor('create_image_post', { image_url: ad[0], caption: metin(x), alt_text: x === 'tanitim' ? 'Ramazan Köşesi açıldı' : 'Ramazan\'ın ' + x + '. günü imsak ve iftar vakitleri' });
    try { await P.windsor('create_story', { image_url: ad[1] }); } catch (e) { sonuc.hikaye = false; }
  } catch (e) { sonuc = { durum: e.durum || 'hata', neden: e.durum ? e.message : 'Görsel hazırlanırken sorun çıktı' }; console.error(e); process.exitCode = 1; }
  await P.yaz(id, sonuc); console.log(id + ': ' + JSON.stringify(sonuc));
}
module.exports = { bugun: bugun, metin: metin, kimlik: kimlik };
if (require.main === module) (async function () {
  var c = process.argv[2], a = process.argv[3], hepsi = ['tanitim'].concat(V.gunler.map(function (g, i) { return i + 1; }));
  if (c === 'bugun') console.log(bugun() === null ? '' : kimlik(bugun()));
  else if (c === 'metin') console.log(metin(a === 'tanitim' ? a : +a));
  else if (c === 'duyuru') console.log((await ciz(['duyuru'], path.join(root, 'images', 'haber'))).join('\n'));
  else if (c === 'ciz' && (a === 'hepsi' || a === 'tanitim' || V.gunler[+a - 1])) console.log((await ciz(a === 'hepsi' ? hepsi : [a === 'tanitim' ? a : +a], path.resolve(process.argv[4] || path.join(root, 'images', 'instagram')))).length + ' görsel');
  else if (c === 'paylas') await paylas();
  else console.log('Kullanım: node araclar/ramazan-ig.js ciz <gün|tanitim|hepsi> [klasör] | duyuru | metin <gün|tanitim> | bugun | paylas');
})().catch(function (e) { console.error(e); process.exit(1); });
