/* Özel gün duyurusu (Serhat, 3 Aralık 2026): takvimdeki özel günlerde (bayramlar, kandiller, anma günleri, Anneler Günü…)
   o sabah hazır "Özel Gün" duyurusu eklenir. Duyuru, panelden girilen hazır ilanlar gibidir: şablonlu görseli GitHub çizer
   (araclar/ilan-gorseli.js), sitede ilan kartıyla görünür, Instagram görevi onu o günün ilk paylaşımı yapar.

     node araclar/ozel-gun.js            bugün (İstanbul saatiyle) özel günse duyuruyu ekler
     node araclar/ozel-gun.js 2026-12-10 verilen gün için ekler (deneme)
     node araclar/ozel-gun.js liste      önümüzdeki 12 ayın özel gün duyurularını listeler

   Kurallar:
   - Yalnız data/resmi-gunler.json'da "tebrik" alanı olan günler. "otomatik_tebrik": false ise hiçbir şey eklenmez.
   - Günde en fazla bir özel gün duyurusu (iki gün çakışırsa listede önce gelen; dinî günler önce yazılır).
   - Aynı gün için ikinci kez eklenmez ("ozel_gun" anahtarı). Yönetici silerse yeniden eklenmez (data/ozel-gun-ekli.json).
   - Bölge haberleri sınırına (günde 2 haber) sayılmaz; o sınır yalnız otomatik haberler içindir.
   Ekledi ise "eklendi=1" yazar (GitHub Actions bunu okuyup görseli çizdirir). */
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
require(path.join(root, 'ortak.js'));
var C = globalThis.CD;
function oku(f, d) { try { return JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8')); } catch (e) { return d; } }
function bugun() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()); }

function gununTebrigi(R, iso) {
  var g = C.resmiGunu(R, iso).filter(function (e) { return e.tebrik; })[0];
  if (!g) return null;
  var t = g.tebrik, c = { ad: t.ad || g.ad, tarih: iso, ton: t.ton || 'Kutlama', mesaj: t.mesaj || '', alt: t.alt || '' };
  return { anahtar: iso + '-' + C.slug(g.ad).slice(0, 40), ilan: c };
}

function ekle(iso) {
  var R = oku('resmi-gunler.json', {});
  if (R.otomatik_tebrik === false) { console.log('Otomatik özel gün duyurusu kapalı'); return; }
  var t = gununTebrigi(R, iso);
  if (!t) { console.log(iso + ': özel gün duyurusu yok'); return; }
  var fp = path.join(root, 'data', 'duyurular.json'), list = oku('duyurular.json', []);
  var ekli = oku('ozel-gun-ekli.json', {});
  if (ekli[t.anahtar] || list.some(function (x) { return x && x.ozel_gun === t.anahtar; })) { console.log(iso + ': zaten eklenmiş'); return; }
  var m = C.ilanMetin('Özel Gün', t.ilan);
  list.unshift({ tur: 'Özel Gün', tarih: iso, baslik: m.baslik, metin: m.metin, ilan: t.ilan, ilan_ciz: true, ozel_gun: t.anahtar });
  fs.writeFileSync(fp, JSON.stringify(list, null, 2) + '\n');
  ekli[t.anahtar] = new Date().toISOString();
  fs.writeFileSync(path.join(root, 'data', 'ozel-gun-ekli.json'), JSON.stringify(ekli, null, 2) + '\n');
  console.log('Eklendi: ' + m.baslik);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'eklendi=1\n');
}

function liste() {
  var R = oku('resmi-gunler.json', {}), t = bugun();
  for (var i = 0; i < 366; i++) {
    var iso = C.addDays(t, i), g = gununTebrigi(R, iso);
    if (g) console.log(iso + '  ' + g.ilan.ad + '  (' + g.ilan.ton + ')');
  }
}

module.exports = { gununTebrigi: gununTebrigi };
if (require.main === module) {
  var a = process.argv[2];
  if (a === 'liste') liste(); else ekle(C.normIso(a) || bugun());
}
