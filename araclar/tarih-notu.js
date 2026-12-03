/* Tarihimizden Notlar (Serhat, 3 Aralık 2026): her pazar sabahı data/tarih-notlari.json listesindeki sıradaki not,
   "Tarihten" duyurusu olarak data/duyurular.json'un en üstüne eklenir. Instagram görevi onu o günün ilk paylaşımı yapar
   (özel gün duyurusu varsa ondan sonra) ve günlük haber/duyuru sınırına saymaz (araclar/instagram.js).

     node araclar/tarih-notu.js              bugün (İstanbul saatiyle) pazarsa sıradaki notu ekler
     node araclar/tarih-notu.js 2026-12-13   verilen gün için ekler (deneme; pazar olmasa da)
     node araclar/tarih-notu.js liste        önümüzdeki pazarlarda hangi notun çıkacağını yazar

   Kurallar:
   - Notlar listedeki sırayla çıkar; yayınlanan "yayinlanan" alanına tarihiyle yazılır, aynı not ikinci kez seçilmez.
   - Hepsi yayınlanınca en eski yayınlanandan başa dönülür. Tekrar çıkan notun eski duyurusu siteden kaldırılır
     (aynı yazı iki kez görünmesin), yeni tarihle en üste eklenir.
   - Bir günde en fazla bir not ("tarih_notu" alanı olan bir duyuru o gün varsa hiçbir şey eklenmez).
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

// sıradaki not: önce hiç yayınlanmamışlar (liste sırasıyla), hepsi yayınlandıysa en eski yayınlanan
function siradaki(N, yayinlanan) {
  var l = (N.notlar || []).filter(function (x) { return x && x.id && x.baslik && x.metin; });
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
  var iso = t; while (!pazarMi(iso)) iso = C.addDays(iso, 1);
  var duy = oku(DUY, []);
  if (duy.some(function (x) { return x && x.tarih_notu && x.tarih === iso; })) iso = C.addDays(iso, 7);
  for (var i = 0; i < (N.notlar || []).length + 2; i++, iso = C.addDays(iso, 7)) {
    var n = siradaki(N, y); if (!n) break;
    console.log(iso + '  ' + n.baslik + (y[n.id] ? '  (tekrar)' : ''));
    y[n.id] = iso;
  }
}

module.exports = { siradaki: siradaki };
if (require.main === module) {
  var a = process.argv[2];
  if (a === 'liste') liste();
  else if (a) ekle(C.normIso(a));
  else { var t = bugun(); if (pazarMi(t)) ekle(t); else console.log(t + ': pazar değil'); }
}
