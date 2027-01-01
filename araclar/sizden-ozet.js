/* Sizden Gelenler'deki YAYINDAKİ yazıları (forum_konular) ve ilk cevaplarını data/sizden.json dosyasına yazar;
   yazının ilk fotoğrafını images/sizden/<yazı no>.jpg olarak indirir.
   Instagram görevi bulutta çalışır ve oradan Supabase'e erişilemez (2 Aralık 2026); yazılar bu yüzden GitHub'da önceden
   alınır. GitHub'daki "Sizden Gelenler özeti" görevi bunu birkaç saatte bir kendiliğinden çalıştırır.
   Yalnızca sitede herkese açık olanlar okunur (herkese açık anahtar; onay bekleyenler veritabanı kuralı gereği gelmez).
   Silinen yazı bir sonraki çalışmada dosyadan ve fotoğrafı klasörden çıkar.

     node araclar/sizden-ozet.js */
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
require(path.join(root, 'ortak.js'));
var C = globalThis.CD;
var DOSYA = path.join(root, 'data', 'sizden.json'), FOTO = path.join(root, 'images', 'sizden');

async function al(p) {
  var r = await fetch(C.MEYDAN.url + p, { headers: { apikey: C.MEYDAN.key } });
  if (!r.ok) throw new Error(p.split('?')[0] + ': HTTP ' + r.status);
  return r.json();
}
(async function () {
  var konular = await al('/forum_konular?select=id,kategori,baslik,metin,ad,cevap_sayisi,created_at,fotolar&order=created_at.desc&limit=200');
  var cevaplar = await al('/forum_cevaplar?select=id,konu_id,metin,ad,created_at&order=created_at.asc&limit=2000');
  fs.mkdirSync(FOTO, { recursive: true });
  var tut = {}, out = [];
  for (var k of konular) {
    if (!k || k.id == null || !k.baslik) continue;
    var x = { id: k.id, kategori: k.kategori || '', baslik: k.baslik, metin: k.metin || '', ad: k.ad || '', created_at: k.created_at,
      cevap_sayisi: k.cevap_sayisi || 0,
      cevaplar: cevaplar.filter(function (c) { return c.konu_id === k.id; }).slice(0, 2).map(function (c) { return { ad: c.ad, metin: c.metin, created_at: c.created_at }; }) };
    var f = C.fotolar(k)[0];
    if (f) {
      var hedef = path.join(FOTO, k.id + '.jpg');
      if (!fs.existsSync(hedef)) try {
        var r = await fetch(C.fotoUrl(f));
        var b = r.ok ? Buffer.from(await r.arrayBuffer()) : null;
        if (b && b.length > 2000 && b[0] === 0xFF && b[1] === 0xD8) fs.writeFileSync(hedef, b);
      } catch (e) { console.log(k.id + ': fotoğraf indirilemedi'); }
      if (fs.existsSync(hedef)) { x.foto = 'images/sizden/' + k.id + '.jpg'; tut[k.id + '.jpg'] = 1; }
    }
    out.push(x);
  }
  fs.readdirSync(FOTO).forEach(function (d) { if (/\.jpg$/.test(d) && !tut[d]) fs.unlinkSync(path.join(FOTO, d)); });
  fs.writeFileSync(DOSYA, JSON.stringify(out, null, 2) + '\n');
  console.log(out.length + ' yazı yazıldı');
})().catch(function (e) { console.error(e.message || e); process.exit(1); });
