/* Panelden "Instagram'da paylaş" (Serhat, 30 Aralık 2026). .github/workflows/instagram-panel.yml çalıştırır; yapay zekâ kullanmaz.

     node araclar/instagram-panel.js bekleyen     paylaşılmayı bekleyen istek sayısı
     node araclar/instagram-panel.js paylas       bekleyen istekleri sırayla paylaşır (WINDSOR_API_KEY gerekir)
     node araclar/instagram-panel.js saatinde     bugün "yayin_saat"inde paylaşılacak duyurunun kimliği (yoksa boş)
     node araclar/instagram-panel.js saatinde-paylas   o saati bekler, sonra paylaşır (.github/workflows/instagram-saatinde.yml)

   Panel data/instagram-panel.json'a istek yazar: istekler[kimlik] = { zaman, durum: 'istendi' }. Bu betik görseli araclar/instagram.js
   ile hazırlar, main'e koyar, Windsor'un doğrudan adresinden akışa ve hikâyeye gönderir, sonucu aynı dosyaya yazar:
     paylasiliyor   Instagram'a gönderilmek üzere (gönderimden ÖNCE main'e yazılır: iş yarıda kesilirse aynı kayıt kendiliğinden ikinci kez paylaşılmaz)
     paylasildi     tamam (hikaye: false ise yalnız akış; yalniz_hikaye: true ise yalnız hikâye)
     hata           paylaşılmadı, nedeni "neden"de; panelden yeniden denenebilir
     belirsiz       yanıt alınamadı; paylaşılmış olabilir, Instagram'dan bakılmalı
   Vefat/cenaze duyurusu ve türü Haber olan duyuru yalnız hikâyeye gider, akışa gitmez (Serhat, 31 Aralık 2026).
   araclar/instagram.js bu dosyayı da okur; panelden paylaşılan kaydı zamanlanmış görev bir daha paylaşmaz. */
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var root = path.join(__dirname, '..');
var IG = require('./instagram.js'), C = globalThis.CD;
var HESAP = '17841441974005717';   // @cesnigirder
var WINDSOR = process.env.WINDSOR_URL || 'https://connectors.windsor.ai/instagram/actions';
var HAM = process.env.HAM_URL || 'https://raw.githubusercontent.com/sguven/cesnigir-der/';
var ANAHTAR = String(process.env.WINDSOR_API_KEY || '').trim();
var DOSYA = 'data/instagram-panel.json';

function git() { return cp.execFileSync('git', [].slice.call(arguments), { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
function bekle(sn) { return new Promise(function (r) { setTimeout(r, sn * 1000 * (+process.env.HIZ || 1)); }); }
function oku(f) { return JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); }
function istekler() { try { return oku(DOSYA).istekler || {}; } catch (e) { return {}; } }
function bekleyenler() {
  var o = istekler();
  return Object.keys(o).filter(function (id) { return IG.panelTaze(o[id]) && o[id].durum === 'istendi'; });
}
function guncelle() { git('fetch', '-q', '--depth=50', 'origin', 'main'); git('reset', '-q', '--hard', 'origin/main'); }

// Durumu (ve varsa görselleri) main'e yazar. Panel aynı anda başka bir şey kaydederse taze main üstünde yeniden dener.
async function yaz(id, bilgi, gorseller) {
  var tmp = (gorseller || []).map(function (f) { return { f: f, b: fs.readFileSync(path.join(root, f)) }; });
  for (var i = 1; ; i++) {
    guncelle();
    tmp.forEach(function (t) { fs.mkdirSync(path.dirname(path.join(root, t.f)), { recursive: true }); fs.writeFileSync(path.join(root, t.f), t.b); });
    var d = oku(DOSYA); d.istekler = d.istekler || {};
    var k = Object.assign({}, d.istekler[id], bilgi, { guncel: new Date().toISOString() });
    if (bilgi.durum !== 'hata' && bilgi.durum !== 'belirsiz') delete k.neden;
    d.istekler[id] = k;
    fs.writeFileSync(path.join(root, DOSYA), JSON.stringify(d, null, 2) + '\n');
    git.apply(null, ['add', '--', DOSYA].concat(tmp.map(function (t) { return t.f; })));
    git('commit', '-qm', 'Instagram (panel): ' + k.durum + ' – ' + id);
    try { git('push', '-q', 'origin', 'HEAD:main'); return git('rev-parse', 'HEAD'); }
    catch (e) { if (i >= 6) throw new Error('kayıt siteye yazılamadı'); await bekle(3 * i); }
  }
}

function hata(neden, durum) { var e = new Error(neden); e.durum = durum || 'hata'; return e; }
// 4xx: Windsor isteği reddetti, paylaşım yok. Zaman aşımı, 5xx ya da anlaşılmayan yanıt: paylaşılmış olabilir (belirsiz).
async function windsor(action, params) {
  var r, t;
  try {
    r = await fetch(WINDSOR + '?api_key=' + encodeURIComponent(ANAHTAR), { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: HESAP, action: action, params: params }), signal: AbortSignal.timeout(180000) });
    t = await r.text();
  } catch (e) { throw hata('Instagram bağlantısından yanıt gelmedi', 'belirsiz'); }
  var j = null; try { j = JSON.parse(t); } catch (e) {}
  if (r.ok && j && !j.error && j.result) return j;
  var mesaj = String((j && (j.error && j.error.message || j.error)) || 'HTTP ' + r.status).split(ANAHTAR).join('***').slice(0, 200);
  console.error(action + ': HTTP ' + r.status + ' ' + mesaj);
  if (r.status === 401 || r.status === 403 || (j && (j.code === 'unauthorized' || j.code === 'write_actions_disabled'))) throw hata('Windsor anahtarı geçersiz ya da paylaşım izni kapalı (' + mesaj + ')');
  throw hata('Instagram: ' + mesaj, r.status >= 400 && r.status < 500 && r.status !== 408 ? 'hata' : 'belirsiz');
}
async function gorselHazir(url) {
  for (var i = 0; i < 10; i++) {
    try { var r = await fetch(url, { method: 'HEAD' }); if (r.ok && /image\/jpeg/.test(r.headers.get('content-type') || '')) return; } catch (e) {}
    await bekle(6);
  }
  throw hata('Hazırlanan görsel internette açılmadı');
}
function kayit(id) { return IG.kayitlar(true).filter(function (k) { return k.kimlik === id; })[0]; }

// Akışa girmeyen, yalnız hikâyeye giden kayıtlar (paneldeki karşılığı: yonetim/duzen.js igYalnizHikaye)
function yalnizHikaye(x) { return IG.cenazeDuyurusu(x) || /^haber$/i.test(x.tur || ''); }

async function paylas(id) {
  var k = kayit(id);
  // haberin fotoğrafı "Haber fotoğrafları" iş akışında iniyorsa en çok 5 dakika beklenir
  for (var i = 0; k && k.x.foto_indir && !k.x.foto && i < 15; i++) { await bekle(20); guncelle(); k = kayit(id); }
  if (!/^d-[A-Za-z0-9-]+$/.test(id) || !k) throw hata('Duyuru bulunamadı (başlığı ya da tarihi değişmiş, silinmiş ya da ileri tarihli olabilir)');
  var s = oku('data/instagram.json');
  if ((s.haric || {})[id]) throw hata('Bu kayıt Instagram\'da paylaşılmayacaklar listesinde');
  if ((s.paylasilan || {})[id]) throw hata('Bu duyuru Instagram\'da zaten paylaşılmış');
  var son = (s.gunluk || []).slice(-1)[0];
  if (son && son.secilen === id && Date.now() - Date.parse(son.zaman) < 30 * 6e4) throw hata('Günlük paylaşım görevi bu duyuruyu şu anda paylaşıyor');
  if (!ANAHTAR) throw hata('Windsor anahtarı GitHub\'a henüz eklenmemiş');

  var out = JSON.parse(cp.execFileSync(process.execPath, [path.join(__dirname, 'instagram.js'), 'hazirla', id].concat(yalnizHikaye(k.x) ? ['yalniz-hikaye'] : []), { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }));
  var h = out.kayitlar[0]; if (!h) throw hata('Görsel hazırlanamadı');
  if (yalnizHikaye(k.x) && !h.yalniz_hikaye) throw hata('Bu duyuru yalnız hikâyede paylaşılır');   // akışa asla gitmesin
  var sha = await yaz(id, { durum: 'paylasiliyor' }, h.dosyalar);
  // commit'e bağlı adres: önbellekte eski görsel kalmasın
  function adres(ek) { return HAM + sha + '/images/instagram/' + id + ek + '.jpg'; }
  var sonuc = { durum: 'paylasildi' };
  if (h.yalniz_hikaye) {
    await gorselHazir(adres('-hikaye'));
    await windsor('create_story', { image_url: adres('-hikaye') });
    sonuc.yalniz_hikaye = true;
  } else {
    await gorselHazir(adres('-gonderi')); await gorselHazir(adres('-hikaye'));
    await windsor('create_image_post', { image_url: adres('-gonderi'), caption: out.aciklama, alt_text: String(h.baslik).slice(0, 1000) });
    // akış paylaşıldı: hikâye olmazsa da kayıt "paylaşıldı"dır
    try { await windsor('create_story', { image_url: adres('-hikaye') }); } catch (e) { sonuc.hikaye = false; }
  }
  return sonuc;
}

async function calis() {
  var kotu = 0, bakilan = {};
  for (;;) {
    guncelle();   // iş sürerken gelen yeni istekler de alınır
    var id = bekleyenler().filter(function (x) { return !bakilan[x]; })[0];
    if (!id) break;
    bakilan[id] = 1;
    var sonuc;
    try { sonuc = await paylas(id); }
    catch (e) { sonuc = { durum: e.durum || 'hata', neden: e.durum ? e.message : 'Görsel hazırlanırken sorun çıktı' }; console.error(e.durum ? e.message : e); kotu++; }
    await yaz(id, sonuc);
    console.log(id + ': ' + JSON.stringify(sonuc));
  }
  if (kotu) process.exit(1);
}

/* "ig_saatinde": true olan zamanlı duyuru, yayın günü tam "yayin_saat"inde Instagram'a gider (haftalık "Bir kelimenin izinde" yazıları;
   Serhat, 1 Ocak 2027). Daha önce denenmiş (hata dahil) kayıt yeniden denenmez; hata alanı 19.40 görevi sıraya alabilir. */
function saatinde() {
  var o = istekler(), s = oku('data/instagram.json');
  return oku('data/duyurular.json').filter(function (x) {
    if (!x || x.ig_saatinde !== true || C.normIso(x.tarih) !== C.trBugun() || !/^\d{2}:\d{2}$/.test(x.yayin_saat || '')) return false;
    var id = 'd-' + C.shareId('d', x);
    return !o[id] && !(s.paylasilan || {})[id];
  })[0];
}
async function saatindePaylas() {
  var x = saatinde(); if (!x) return;
  var kalan = Date.parse(x.tarih + 'T' + x.yayin_saat + ':05+03:00') - Date.now();
  if (kalan > 0) { console.log(Math.round(kalan / 6e4) + ' dakika bekleniyor'); await bekle(kalan / 1000); }
  guncelle(); x = saatinde();   // beklerken silinmiş, değişmiş ya da panelden paylaşılmış olabilir
  if (!x) { console.log('Paylaşılacak kayıt kalmadı'); return; }
  var id = 'd-' + C.shareId('d', x), sonuc;
  try { sonuc = await paylas(id); }
  catch (e) { sonuc = { durum: e.durum || 'hata', neden: e.durum ? e.message : 'Görsel hazırlanırken sorun çıktı' }; console.error(e.durum ? e.message : e); process.exitCode = 1; }
  await yaz(id, sonuc);
  console.log(id + ': ' + JSON.stringify(sonuc));
}

// Günlük Ramazan paylaşımı (araclar/ramazan-ig.js) aynı gönderme ve kayıt yolunu kullanır
module.exports = { istekler: istekler, guncelle: guncelle, yaz: yaz, windsor: windsor, gorselHazir: gorselHazir, hata: hata, HAM: HAM, anahtarVar: !!ANAHTAR };
if (require.main !== module) { /* başka betik yükledi: komut çalışmaz */ }
else if (process.argv[2] === 'bekleyen') console.log(bekleyenler().length);
else if (process.argv[2] === 'paylas') calis().catch(function (e) { console.error(e); process.exit(1); });
else if (process.argv[2] === 'saatinde') { var sx = saatinde(); console.log(sx ? 'd-' + C.shareId('d', sx) : ''); }
else if (process.argv[2] === 'saatinde-paylas') saatindePaylas().catch(function (e) { console.error(e); process.exit(1); });
else console.log('Kullanım: node araclar/instagram-panel.js bekleyen | paylas | saatinde | saatinde-paylas');
