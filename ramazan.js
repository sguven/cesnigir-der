/* Ramazan Köşesi, ana sayfadaki iftar şeridi ve site tepesindeki hilal süsü (Serhat, 1 Ocak 2027).
   app.js bu dosyayı yalnız RAMAZAN tarih aralığında (3 Şubat - 8 Mart 2027) yükler; öbür günlerde siteye hiçbir yükü yoktur.
   Vakitler, sözler ve tavsiyeler: data/ramazan-2027.json. Saat her zaman Türkiye saatidir (UTC+3), yurt dışından bakan da doğru görür.
   Yayından önce bakmak: cesnigirder.org/?ramazan=2027-02-20T17:30#/ramazan (sayfa o gün ve saatteymiş gibi davranır). */
(function () {
  'use strict';
  var AY = ['Ocak', 'Şubat', 'Mart'], GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'], DK = 6e4, G = 864e5;
  var KEY = 'cd_ramazan_sehir', V = null, kay = 0, ilk = 0, sure = null, secili = '';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var HILAL = '<path d="M30 33a17 17 0 1 0 14.5 25.9A14 14 0 1 1 30 33Z" ';
  // tepeden sarkan hilal, yıldız ve fener
  var SUS = '<svg class="rmz-sus" viewBox="0 0 112 84" aria-hidden="true"><defs><linearGradient id="rmzA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9AE"/><stop offset=".55" stop-color="#EBC063"/><stop offset="1" stop-color="#B98226"/></linearGradient>' +
    '<radialGradient id="rmzI"><stop offset="0" stop-color="#FFF3C4"/><stop offset=".6" stop-color="#FFC64D"/><stop offset="1" stop-color="#E08A1E"/></radialGradient></defs>' +
    '<g stroke="#EBC063" stroke-width="1" opacity=".85"><path d="M30 0V33M63 0V19M92 0V29"/></g>' +
    HILAL + 'fill="url(#rmzA)"/>' +
    '<path d="m63 18 2.5 5.3 5.8.8-4.2 4 1 5.8-5.1-2.8-5.1 2.8 1-5.8-4.2-4 5.8-.8Z" fill="url(#rmzA)"/>' +
    '<g><circle cx="92" cy="48" r="17" fill="#FFC64D" opacity=".18"/><path d="M92 28c1.6 3 7 4.5 8 9H84c1-4.5 6.4-6 8-9Z" fill="url(#rmzA)"/><path d="M84 38h16l2.5 9-4.5 11H86l-4.5-11Z" fill="url(#rmzI)" stroke="#C8912F" stroke-width="1.6"/>' +
    '<path d="M92 38v20M87.5 38 86 47l3 11M96.5 38 98 47l-3 11M81.5 47h21" fill="none" stroke="#B57C22" stroke-width="1"/><path d="M85 58h14l-2 4h-10Z" fill="url(#rmzA)"/><path d="M92 62v8" stroke="#EBC063" stroke-width="1.6"/><circle cx="92" cy="71" r="1.8" fill="#EBC063"/></g></svg>';
  var KUCUK = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="11 31 36 38">' + HILAL + 'fill="#E0A93B" stroke="#7A2E1C" stroke-width="2.2" stroke-linejoin="round"/></svg>');

  (function () {
    var st = document.createElement('style'); st.textContent =
    '.hero,.page-band{position:relative}.rmz-sus{position:absolute;top:0;pointer-events:none;z-index:1;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))}' +
    '.hero .rmz-sus{left:3.500vw;width:23vw;max-width:210px}.page-band .rmz-sus{right:max(12px,calc((100vw - 1160px)/2 + 12px));width:88px}' +
    '@media (min-width:901px){.hero .rmz-sus{left:14.500vw;width:13vw}.page-band .rmz-sus{width:128px}}' +
    '.logo{position:relative}.logo:after{content:"";position:absolute;left:32px;top:-4px;width:20px;height:21px;background:url("' + KUCUK + '") center/contain no-repeat;pointer-events:none}' +
    '@media (max-width:374px){.logo:after{left:28px}}' +
    '.rmz-yer{background:var(--white)}.rmz-serit{display:flex;align-items:center;gap:14px;margin:0 auto;min-height:92px;padding:12px 16px;border-radius:12px;background:linear-gradient(120deg,#5A1F12,#7A2E1C);color:#fff;text-decoration:none;line-height:1.3}' +
    '.rmz-yer .container{padding-top:12px;padding-bottom:18px}.rmz-serit:hover,.rmz-serit:active{color:#fff;background:#5A1F12}.rmz-serit svg{width:44px;height:46px;flex:none}' +
    '.rmz-serit span{flex:1;min-width:0;display:flex;flex-direction:column}.rmz-serit small{font-size:16px;color:#F6E2C0}.rmz-serit b{font-family:var(--serif);font-size:21px}.rmz-serit i{font-style:normal;font-size:30px;line-height:1}' +
    '.rmz{max-width:760px;margin:0 auto}.rmz-sec{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}.rmz-sec button{min-height:48px;padding:0 17px;border-radius:99px;border:2px solid var(--bordo);background:var(--white);color:var(--bordo);font-weight:700;font-size:18px;cursor:pointer}' +
    '.rmz-sec button[aria-pressed=true]{background:var(--bordo);color:#fff}' +
    '.rmz-ana{background:linear-gradient(160deg,#5A1F12,#7A2E1C);color:#fff;border-radius:14px;padding:20px 18px;text-align:center}.rmz-ana .gun{font-size:19px;line-height:1.4}.rmz-ana .et{margin-top:12px;font-size:18px;font-weight:700;color:#F6D48C}' +
    '.rmz-ana .kal{font-family:var(--serif);font-weight:700;font-size:clamp(34px,10.500vw,54px);line-height:1.2;font-variant-numeric:tabular-nums}.rmz-iki{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px}' +
    '.rmz-iki div{background:rgba(255,255,255,.12);border-radius:10px;padding:10px 6px;font-size:17px;line-height:1.35}.rmz-iki b{display:block;font-size:30px;font-variant-numeric:tabular-nums}' +
    '.rmz-k{background:var(--white);border:1px solid var(--line);border-left:7px solid var(--gold);border-radius:12px;padding:16px 18px;margin:16px 0 0}.rmz-k.y{border-left-color:var(--green)}.rmz-k h2{font-family:var(--sans);font-size:17px;color:#85600F}.rmz-k.y h2{color:var(--green)}' +
    '.rmz-k p{margin:6px 0 0;font-size:20px;line-height:1.5}.rmz-k.s p{font-family:var(--serif);font-weight:400}.rmz-k small{display:block;margin-top:8px;font-size:16px;color:var(--ink2);line-height:1.45}' +
    '.rmz h2.b{font-size:26px;margin:30px 0 10px}.rmz table{width:100%;border-collapse:collapse;background:var(--white);border:1px solid var(--line);font-size:16px;font-variant-numeric:tabular-nums;table-layout:auto}' +
    '.rmz th{background:var(--sand);font-size:14px;padding:9px 1px;border-bottom:1px solid var(--line)}.rmz td{text-align:center;padding:10px 1px;border-bottom:1px solid var(--line);white-space:nowrap}.rmz td:nth-child(7){font-weight:700;color:var(--bordo)}' +
    '.rmz td small{font-size:13px}.rmz tr.gecti td{color:#756A60;background:#FAF8F4}.rmz tr.bugun td{background:#FFF0C7;font-weight:700}.rmz .not{font-size:17px;color:var(--ink2);margin:12px 0 0}.rmz .btn{width:100%;margin-top:22px}' +
    '.rmz-on{background:#FFF0C7;border:1px solid #D9B65A;border-radius:8px;padding:8px 12px;margin:0 0 14px;font-size:16px}' +
    '@media (max-width:640px){.rmz-tablo{margin:0 -10px}.rmz table{font-size:15.500px;letter-spacing:-.02em}.rmz th{font-size:13px;letter-spacing:-.02em}}@media (max-width:374px){.rmz table{font-size:14px}.rmz th{font-size:12px}}';
    document.head.appendChild(st);
  })();

  function simdi() { return Date.now() + kay; }
  function an(i, saat) { var p = saat.split(':'); return ilk + i * G + (+p[0] * 60 + +p[1]) * DK; }   // ilk: 1. günün 00.00'ı (Türkiye)
  function tarih(i, kisa) { var d = new Date(ilk + i * G + 3 * 36e5), a = AY[d.getUTCMonth()]; return d.getUTCDate() + ' ' + (kisa ? a.slice(0, 3) : a + ' ' + d.getUTCFullYear() + ' ' + GUN[d.getUTCDay()]); }
  function kalan(ms) { var m = Math.max(1, Math.ceil(ms / DK)), s = Math.floor(m / 60); return (s ? s + ' saat ' : '') + (m % 60 || !s ? (m % 60) + ' dakika' : ''); }
  function sehir() { var s = secili; if (!s) try { s = localStorage.getItem(KEY); } catch (e) {} return V.sehirler[s] ? s : 'Keskin'; }
  // Şu an: i = Ramazan günü (0'dan; başlamadıysa negatif), et = sayacın başlığı, k = kalan süre
  function durum() {
    var t = simdi(), L = V.sehirler[sehir()], n = L.length, i = Math.floor((t - ilk) / G), v = L[Math.min(Math.max(i, 0), n - 1)], d = { i: i, v: v };
    if (i < -1) { d.et = 'Ramazan\'ın başlamasına'; d.k = -i + ' gün'; }
    else if (i < 0) { d.et = 'İlk sahurun bitmesine'; d.k = kalan(an(0, v[0]) - t); }
    else if (i >= n) { d.et = 'Ramazan Bayramınız'; d.k = 'mübarek olsun'; d.son = true; }
    else if (t < an(i, v[0])) { d.et = 'Sahurun bitmesine'; d.k = kalan(an(i, v[0]) - t); }
    else if (t < an(i, v[4])) { d.et = 'İftara kalan süre'; d.k = kalan(an(i, v[4]) - t); d.iftar = true; }
    else if (i === n - 1) { d.et = 'Hayırlı iftarlar'; d.k = 'Yarın bayram'; d.son = true; }
    else { d.v = L[i + 1]; d.yarin = true; d.et = 'Yarınki sahurun bitmesine'; d.k = kalan(an(i + 1, L[i + 1][0]) - t); }
    return d;
  }
  function gunAdi(d) { return d.i < 0 ? 'İlk oruç: ' + tarih(0) : 'Ramazan\'ın ' + (Math.min(d.i, V.gunler.length - 1) + 1) + '. günü'; }

  function seritHtml() {
    var d = durum();
    return '<div class="container"><a class="rmz-serit" href="#/ramazan"><svg viewBox="11 31 36 38" aria-hidden="true">' + HILAL + 'fill="#F0C76B"/></svg><span><small>' + esc(d.i < 0 ? gunAdi(d) : gunAdi(d) + ' · ' + sehir()) + '</small><b>' +
      esc(d.i < -1 ? 'Ramazan\'a ' + d.k + ' kaldı' : d.son ? d.et + (d.k === 'Yarın bayram' ? '' : ' ' + d.k) : (d.iftar ? 'İftara ' : 'İmsaka ') + d.k.replace('dakika', 'dk')) + '</b><small>' + (d.i < 0 ? 'İmsakiyeye bakın' : (d.yarin ? 'Yarın imsak ' : 'İmsak ') + d.v[0] + ' · İftar ' + d.v[4]) + '</small></span><i aria-hidden="true">›</i></a></div>';
  }
  function sayfaHtml(on) {
    var d = durum(), s = sehir(), n = V.gunler.length, b = Math.min(Math.max(d.i, 0), n - 1), g = V.gunler[b];
    var h = '<div class="rmz">' + (on ? '<p class="rmz-on">Önizleme: sayfa ' + esc(new Date(simdi() + 3 * 36e5).toISOString().slice(0, 16).replace('T', ' ')) + ' anındaymış gibi görünüyor.</p>' : '') +
      '<div class="rmz-sec" role="group" aria-label="Şehir seçin">' + Object.keys(V.sehirler).map(function (x) { return '<button type="button" data-rmz="' + x + '" aria-pressed="' + (x === s) + '">' + x + '</button>'; }).join('') + '</div>' +
      '<div class="rmz-ana"><div class="gun">' + (d.i < 0 ? esc(gunAdi(d)) : esc(gunAdi(d)) + '<br>' + tarih(b)) + ' · ' + s + '</div><div class="et" id="rmzEt">' + esc(d.et) + '</div><div class="kal" id="rmzKal">' + esc(d.k) + '</div>' +
      '<div class="rmz-iki"><div>' + (d.yarin ? 'Yarın imsak' : 'İmsak (sahur sonu)') + '<b>' + d.v[0] + '</b></div><div>' + (d.yarin ? 'Yarın iftar' : 'İftar (akşam)') + '<b>' + d.v[4] + '</b></div></div></div>';
    if (d.i >= 0) h += '<div class="rmz-k s"><h2>Günün Sözü</h2><p>“' + esc(g.soz) + '”</p><small>' + esc(g.tur + ' · ' + g.kaynak) + '</small></div>' +
      '<div class="rmz-k y"><h2>Günün Tavsiyesi</h2><p>' + esc(g.tavsiye) + '</p><small>Kaynak: T.C. Sağlık Bakanlığı beslenme önerileri</small></div>';
    h += '<h2 class="b">' + s + ' İmsakiyesi</h2><div class="rmz-tablo"><table><thead><tr><th>Gün</th><th>Tarih</th><th>İmsak</th><th>Güneş</th><th>Öğle</th><th>İkindi</th><th>İftar</th><th>Yatsı</th></tr></thead><tbody>' +
      V.sehirler[s].map(function (v, i) {
        var kadir = ilk + i * G === Date.parse(V.kadir + 'T00:00:00+03:00');
        return '<tr' + (i === d.i ? ' class="bugun"' : i < d.i ? ' class="gecti"' : '') + '><td>' + (i + 1) + (kadir ? '★' : '') + '</td><td>' + tarih(i, true) + '</td>' + v.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="not">★ 5 Mart Cuma akşamı Kadir Gecesi · 9 Mart Salı Ramazan Bayramı\'nın 1. günü</p><p class="not">Vakitler: Diyanet İşleri Başkanlığı. Seçtiğiniz şehir telefonunuzda hatırlanır. Hastalığınız varsa ya da düzenli ilaç kullanıyorsanız oruç için doktorunuza danışın.</p>' +
      '<a class="btn" href="#/meydan/yaz">Köyümüzde Ramazan anınızı yazın</a></div>';
    return h;
  }

  var son = '';
  // Ekranda şerit ya da sayfa varsa 15 saniyede bir bakılır; yalnız yazı değiştiyse yazılır. İkisi de yoksa sayaç durur.
  function tik() {
    var s = document.getElementById('rmzSerit'), k = document.getElementById('rmzKutu'); if (!s && !k) { clearInterval(sure); sure = null; return; }
    if (document.hidden) return;
    var d = durum(), im = d.i + d.et + d.k; if (im === son) return;
    son = im; ciz();
  }
  function ciz() {
    var s = document.getElementById('rmzSerit'), k = document.getElementById('rmzKutu');
    if (s) s.innerHTML = seritHtml();
    if (k) k.innerHTML = sayfaHtml(k.hasAttribute('data-on'));
  }
  // Tarihimiz'in kapağında fotoğrafın sahibi yazıyor; süs onu kapatmasın diye orada yalnız amblemdeki küçük hilal durur
  function sus() {
    var y = document.querySelector('#icerik .hero,#icerik .page-band');
    if (y && !y.querySelector('.rmz-sus')) y.insertAdjacentHTML('beforeend', SUS);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rmz]'); if (!b) return;
    var s = secili = b.getAttribute('data-rmz'); try { localStorage.setItem(KEY, s); } catch (x) { /* gizli sekme: yalnız bu açılışta hatırlanır */ }
    ciz(); var y = document.querySelector('[data-rmz="' + s + '"]'); if (y) y.focus({ preventScroll: true });
  });
  document.addEventListener('visibilitychange', function () { if (V && !document.hidden) tik(); });

  // app.js her sayfa çiziminden sonra çağırır
  window.CD_RAMAZAN = function (o) {
    kay = o.kay; sus();
    if (!document.getElementById('rmzSerit') && !document.getElementById('rmzKutu')) return;
    (V ? Promise.resolve(V) : o.load('ramazan-2027', null)).then(function (v) {
      if (!v || !v.sehirler) { var k = document.getElementById('rmzKutu'); if (k) k.innerHTML = '<p class="muted">Vakitler şu an açılamadı. Sayfayı yenileyin.</p>'; return; }
      V = v; ilk = Date.parse(v.ilk + 'T00:00:00+03:00'); son = ''; tik();
      if (!sure) sure = setInterval(tik, 15000);
    });
  };
})();
