/* Tarihimizden Notlar (Serhat, 3 Aralık 2026): iki haftada bir pazar sabahı data/tarih-notlari.json listesindeki sıradaki not,
   "Tarihten" duyurusu olarak data/duyurular.json'un en üstüne eklenir. Instagram görevi onu o günün ilk paylaşımı yapar
   (özel gün duyurusu varsa ondan sonra) ve günlük haber/duyuru sınırına saymaz (araclar/instagram.js).

     node araclar/tarih-notu.js              bugün (İstanbul saatiyle) not günüyse sıradaki notu ekler
     node araclar/tarih-notu.js 2026-12-13   verilen gün için ekler (deneme; pazar olmasa da)
     node araclar/tarih-notu.js liste        önümüzdeki not günlerinde hangi notun çıkacağını yazar

   Not günü: "baslangic" (bir pazar) ve ondan sonra her "aralik_gun" günde bir (Serhat, 3 Aralık 2026: iki haftada bir, yani 14;
   6 Aralık 2026 notu ve 26 Aralık Atatürk paylaşımı elle hazırlandığı için otomatik sıra 10 Ocak 2027'de başlar).
   GitHub görevi her pazar çalışır, not günü değilse hiçbir şey eklemez.

   Kurallar:
   - Notlar listedeki sırayla çıkar; yayınlanan "yayinlanan" alanına tarihiyle yazılır, aynı not ikinci kez seçilmez.
   - Hepsi yayınlanınca en eski yayınlanandan başa dönülür. Tekrar çıkan notun eski duyurusu siteden kaldırılır
     (aynı yazı iki kez görünmesin), yeni tarihle en üste eklenir.
   - Bir günde en fazla bir not ("tarih_notu" alanı olan bir duyuru o gün varsa hiçbir şey eklenmez).
   - "onay": false olan not hazırda bekler, sıraya girmez (Serhat onaylayınca alan silinir).
   - Kapatmak: data/tarih-notlari.json içine "otomatik": false.
   Ekledi ise "eklendi=1" yazar (GitHub Actions bunu okuyup sayfaları ürettirir). */
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
require(path.join(root, 'ortak.js'));
var C = globalThis.CD;
var NOT_DOSYA = path.join(root, 'data', 'tarih-notlari.json'), DUY = path.join(root, 'data', 'duyurular.json');
function oku(fp, d) { try { return JSON.parse(fs.readFileSync(fp, 'utf8')); } catch (e) { return d; } }
function bugun() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()); }
function pazarMi(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay() === 0; }
function gunFarki(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }
// verilen gün not günü mü (başlangıç ve sonrası, her "aralik_gun" günde bir pazar)
function notGunuMu(N, iso) {
  var b = C.normIso(N.baslangic), a = +N.aralik_gun || 7;
  if (!pazarMi(iso)) return false;
  if (!b) return true;
  var f = gunFarki(b, iso);
  return f >= 0 && f % a === 0;
}

// sıradaki not: önce hiç yayınlanmamışlar (liste sırasıyla), hepsi yayınlandıysa en eski yayınlanan
function siradaki(N, yayinlanan) {
  var l = (N.notlar || []).filter(function (x) { return x && x.id && x.baslik && x.metin && x.onay !== false; });   // "onay": false = hazırda, Serhat onayı bekliyor
  if (!l.length) return null;
  var yeni = l.filter(function (x) { return !yayinlanan[x.id]; });
  if (yeni.length) return yeni[0];
  return l.slice().sort(function (a, b) { return String(yayinlanan[a.id]).localeCompare(String(yayinlanan[b.id])); })[0];
}

function ekle(iso) {
  var N = oku(NOT_DOSYA, {});
  if (N.otomatik === false) { console.log('Tarihimizden Notlar kapalı'); return; }
  var list = oku(DUY, null);
  if (!Array.isArray(list)) { console.error('data/duyurular.json okunamadı'); process.exit(1); }
  if (list.some(function (x) { return x && x.tarih_notu && x.tarih === iso; })) { console.log(iso + ': bugünün notu zaten eklenmiş'); return; }
  N.yayinlanan = N.yayinlanan || {};
  var n = siradaki(N, N.yayinlanan);
  if (!n) { console.log('Listede not yok'); return; }
  var tekrar = !!N.yayinlanan[n.id];
  list = list.filter(function (x) { return !(x && x.tarih_notu === n.id); });   // tekrar çıkıyorsa eski kopyası kalkar
  var d = { tur: 'Tarihten', tarih: iso, baslik: n.baslik, tarih_notu: n.id, metin: n.metin };
  ['foto', 'foto_aciklama', 'olay_tarihi', 'kaynak', 'link'].forEach(function (k) { if (n[k]) d[k] = n[k]; });
  list.unshift(d);
  fs.writeFileSync(DUY, JSON.stringify(list, null, 2) + '\n');
  N.yayinlanan[n.id] = iso;
  fs.writeFileSync(NOT_DOSYA, JSON.stringify(N, null, 2) + '\n');
  console.log('Eklendi' + (tekrar ? ' (tekrar)' : '') + ': ' + n.baslik);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'eklendi=1\n');
}

function liste() {
  var N = oku(NOT_DOSYA, {}), y = Object.assign({}, N.yayinlanan || {}), t = bugun();
  var iso = t, duy = oku(DUY, []), adet = 0;
  for (var g = 0; g < 1500 && adet < (N.notlar || []).length + 2; g++, iso = C.addDays(iso, 1)) {
    if (!notGunuMu(N, iso) || duy.some(function (x) { return x && x.tarih_notu && x.tarih === iso; })) continue;
    var n = siradaki(N, y); if (!n) break;
    adet++;
    console.log(iso + '  ' + n.baslik + (y[n.id] ? '  (tekrar)' : ''));
    y[n.id] = iso;
  }
}

module.exports = { siradaki: siradaki };
if (require.main === module) {
  var a = process.argv[2];
  if (a === 'liste') liste();
  else if (a) ekle(C.normIso(a));
  else { var t = bugun(); if (notGunuMu(oku(NOT_DOSYA, {}), t)) ekle(t); else console.log(t + ': not günü değil'); }
}
