/* Oyun Odası sohbeti (eski adı Köy Kahvesi): genel sohbet (#/oyun/sohbet, eski #/kahve) ve masa sohbeti (oyun masasının içinde).
   Bu dosya yalnız sohbet sayfası ya da bir oyun masası açılınca indirilir (app.js: kahveAc, okey.js: masaya girince); ana sayfayı yavaşlatmaz.
   Masa sohbeti: CD_KAHVE.masaAc(no) ekranın altından açılan bir pencere kurar (masa ekranı her hamlede yeniden çizilse de pencere kaybolmaz).
   Mesajlar kahve_son(masa) / kahve_yaz(jeton, metin, masa) ile; masa boşsa genel sohbettir. Süzgeçler, bildirim, yönetici işlemleri aynıdır.

   Nasıl çalışır (veritabanı tarafı: araclar/supabase-kahve.sql):
   - Herkes mesajları okur. Yazmak için takma ad yeterli: kahve_katil bir "jeton" verir, telefonda saklanır (localStorage 'cd-kahve').
   - Mesaj kahve_yaz ile gider; küfür, bağlantı, telefon numarası ve hız sınırı veritabanında denetlenir.
   - Yeni mesaj olunca veritabanı Realtime "kahve" kanalına haber verir; sayfa listeyi kahve_son ile yeniden çeker.
     Haber yalnız işarettir: kanala dışarıdan sahte haber atılsa da ekrana sahte mesaj düşmez.
   - "Şu an burada" listesi Realtime presence ile (footer'daki "Şu an sitede X kişi" ile aynı yöntem; kayıt tutulmaz).
   - Realtime'a bağlanılamazsa sayfa 20 saniyede bir kendiliğinden yeniler. Sekme arka plana geçince bağlantı kesilir (pil ve internet harcamaz).
   - Ekran sade tutulur: yazı kutusu + Gönder. Ad değiştirme, arkadaş çağırma ve kurallar başlıktaki "⋯" menüsünde;
     başkasının mesajındaki küçük "⋯" o mesajı bildirmeyi açar. Masada yazı kutusunun solundaki 👋 hazır sözleri açar.
   - Kötü mesajı herkes bildirebilir; 3 kişi bildirirse mesaj gizlenir. Yönetici panelde siler, susturur, engeller (yonetim/duzen.js). */
(function () {
  'use strict';
  var C = window.CD, esc = C.esc;
  var K = 'cd-kahve', KONU = 'realtime:kahve';
  var kutu = null, masa = 0, masaIlk = false, pen = null, balonT = 0, gorulen = 0, okunmadi = 0, ben = null, liste = [], yuk = false, sonra = false, yok = false;
  var secili = 0, bildirilen = {}, hazirAcik = false;   // ⋯ ile seçilen mesaj, bildirdiklerimiz, hazır sözler açık mı
  var ws = null, sira = 0, katil = '', nabiz = 0, tekrar = 0, deneme = 0, kisiler = {}, yokla = 0, acik = false, bkey = '';

  function kimlik() { try { var j = JSON.parse(localStorage.getItem(K) || 'null'); return j && j.jeton ? j : null; } catch (e) { return null; } }
  function kaydet(j) { ben = j; try { if (j) localStorage.setItem(K, JSON.stringify(j)); else localStorage.removeItem(K); } catch (e) { /* yok say */ } }
  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function saat(ts) {
    var d = new Date(ts); if (isNaN(d)) return '';
    var s = pad(d.getHours()) + ':' + pad(d.getMinutes()), b = new Date(), dun = new Date(b.getFullYear(), b.getMonth(), b.getDate() - 1);
    if (d.toDateString() === b.toDateString()) return s;
    if (d.toDateString() === dun.toDateString()) return 'Dün ' + s;
    return d.getDate() + '.' + pad(d.getMonth() + 1) + ' ' + s;
  }
  function aktif() { return !!(kutu || masa); }
  function kok() { return kutu || pen; }
  function rpc(fn, body) { return C.sb('/rpc/' + fn, { method: 'POST', body: body || {} }); }

  /* ---------- çizim ---------- */
  function ciz() {
    if (!kutu) return;
    if (yok) { kutu.innerHTML = '<div class="box box-pad"><p style="margin:0;font-size:20px">Sohbet çok yakında açılıyor.</p></div>'; return; }
    kutu.innerHTML = '<nav class="kh-sekme" aria-label="Oyun Odası bölümleri"><a href="#/oyun">Oyun masaları</a><a href="#/oyun/sohbet" aria-current="page">Genel sohbet</a></nav>' +
      '<div class="kh-ust"><span class="kh-canli"><i></i>Canlı sohbet</span>' + menuHtml() + '<span id="khKisi" class="kh-kisi"></span></div>' +
      '<div class="kh-liste" id="khListe" role="log" aria-live="polite" aria-label="Sohbet mesajları"><p class="kh-bos">Mesajlar yükleniyor…</p></div>' +
      '<div id="khAlt"></div>';
    altCiz(); listeCiz(true); kisiCiz();
  }
  /* İkincil işler tek "⋯" düğmesinin altında: ad değiştirme, (masada) arkadaş çağırma, kurallar. Ekranda yalnız yazı kutusu ve Gönder kalır. */
  function menuHtml() {
    return '<span class="kh-menu-sar"><button type="button" class="kh-uc" data-kh-menu aria-label="Diğer seçenekler" aria-expanded="false">⋯</button>' +
      '<span class="kh-menu" id="khMenu" hidden><button type="button" data-kh-ad id="khAdDugme" hidden>Adımı değiştir</button>' +
      (masa ? '<span id="khDavet" class="khm-davet"></span>' : '') +
      '<button type="button" data-kh-kural>Sohbet kuralları</button></span></span>';
  }
  function menuKapat() { var m = $('khMenu'); if (m && !m.hidden) { m.hidden = true; var d = document.querySelector('[data-kh-menu]'); if (d) d.setAttribute('aria-expanded', 'false'); } }
  function kuralKapat() { var k = $('khKural'); if (k) k.remove(); }
  function kuralAc() {
    kuralKapat();
    var k = document.createElement('div'); k.id = 'khKural'; k.className = 'kh-pencere';
    k.innerHTML = '<div class="kh-pencere-perde" data-kh-tamam></div><div class="kh-pencere-kutu" role="dialog" aria-label="Sohbet kuralları"><b>Sohbet kuralları</b><ul>' +
      '<li>Herkese saygılı olun; küfür, hakaret ve siyasi kavga yok.</li>' +
      '<li>Telefon numarası, adres ve internet bağlantısı yazılamaz.</li>' +
      '<li><b>Kimseye para göndermeyin, şifre ya da kod vermeyin.</b> Dernek sohbetten para istemez.</li>' +
      '<li>Kötü bir mesaj görürseniz köşesindeki ⋯ işaretine dokunup bildirin; yönetim siler.</li>' +
      '<li>Mesajlar 30 gün sonra kendiliğinden silinir. Gerçek adınızı yazmak zorunda değilsiniz.</li></ul>' +
      '<button type="button" class="btn" data-kh-tamam>Tamam</button></div>';
    document.body.appendChild(k);
  }
  function altCiz(hata) {
    var a = $('khAlt'); if (!a) return;
    var adD = $('khAdDugme'); if (adD) adD.hidden = !ben;
    var e = '<p class="m-err" id="khHata"' + (hata ? '' : ' hidden') + '>' + esc(hata || '') + '</p>';
    if (!ben) {
      a.innerHTML = '<form class="m-form kh-katil" data-kh-katil novalidate>' + e +
        '<label class="m-l">Sohbette görünecek adınız<input name="ad" maxlength="20" autocomplete="nickname" placeholder="Örnek: Ahmet Amca" enterkeyhint="go"></label>' +
        '<button class="btn" type="submit">Sohbete katıl</button>' +
        '<p class="kh-not">Takma ad da olur. Mesajlar dernek yönetimi tarafından okunabilir.</p></form>';
      return;
    }
    // Yazı kutusu + tek Gönder. Masada solda 👋: hazır sözleri açar (dokununca söz gider, sıra kapanır).
    a.innerHTML = '<form class="kh-yaz" data-kh-yaz novalidate>' + e +
      (masa ? '<div class="khm-hazir" id="khHazir"' + (hazirAcik ? '' : ' hidden') + '>' + HAZIR.map(function (h) { return '<button type="button" data-kh-hazir>' + esc(h) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="kh-yaz-in">' + (masa ? '<button type="button" class="kh-el" data-kh-hazir-ac aria-label="Hazır sözler" aria-expanded="' + hazirAcik + '">👋</button>' : '') +
      '<textarea name="metin" rows="1" maxlength="300" placeholder="Mesaj yazın…" enterkeyhint="send" aria-label="Mesajınız"></textarea>' +
      '<button class="btn" type="submit">Gönder</button></div>' +
      '<p class="kh-not">Sohbet mesajları dernek yönetimi tarafından okunabilir; lütfen sohbet kurallarına ve nezakete uyalım.</p></form>';
  }
  function listeCiz(sona) {
    var l = $('khListe'); if (!l) return;
    var altta = sona || l.scrollHeight - l.scrollTop - l.clientHeight < 80;
    if (!liste.length) { l.innerHTML = '<p class="kh-bos">' + (yuk ? 'Mesajlar yükleniyor…' : masa ? 'Masadakilere selam verin 👋' : 'Henüz kimse yazmadı. İlk selamı siz verin!') + '</p>'; return; }
    var gun = '';
    l.innerHTML = liste.map(function (m) {
      var d = new Date(m.zaman), g = isNaN(d) ? '' : d.toDateString(), ara = '';
      if (g !== gun) { gun = g; ara = '<p class="kh-gun">' + esc(C.zaman(m.zaman).replace(/ \d\d:\d\d$/, '').replace(/^(Az önce|\d+ dakika önce)$/, 'Bugün')) + '</p>'; }
      var mi = ben && m.k === ben.k;
      // başkasının mesajında küçük ⋯: dokununca altında "Bu mesajı bildir" çıkar (her mesajda ayrı düğme durmasın)
      var id = +m.id, sec = !mi && secili === id;
      return ara + '<div class="kh-m' + (mi ? ' kh-mi' : '') + (sec ? ' kh-secili' : '') + '"><div class="kh-m-ust"><b>' + esc(m.ad) + '</b><time>' + esc(saat(m.zaman)) + '</time>' +
        (mi ? '' : '<button type="button" class="kh-uc kh-m-uc" data-kh-sec="' + id + '" aria-label="Mesaj seçenekleri" aria-expanded="' + sec + '">⋯</button>') + '</div>' +
        '<p>' + esc(m.metin) + '</p>' +
        (sec ? (bildirilen[id] ? '<p class="kh-bildirildi">Bildirildi, teşekkürler</p>' : '<button type="button" class="kh-bildir" data-kh-bildir="' + id + '">Bu mesajı bildir</button>') : '') + '</div>';
    }).join('');
    if (altta) l.scrollTop = l.scrollHeight;
  }
  function kisiCiz() {
    var el = $('khKisi'); if (!el) return;
    var adlar = {}, izleyen = 0;
    Object.keys(kisiler).forEach(function (k) {
      var a = String(kisiler[k] || '').replace(/[<>]/g, '').slice(0, 20);
      if (a) adlar[a] = 1; else izleyen++;
    });
    var a = Object.keys(adlar), n = a.length + izleyen;
    if (!acik || !n) { el.textContent = ''; return; }
    var t = a.length ? (a.length > 6 ? a.slice(0, 6).join(', ') + ' ve ' + (a.length - 6) + ' kişi daha' : a.join(', ')) : '';
    el.textContent = 'Şu an burada: ' + (t ? t + (izleyen ? ' · ' + izleyen + ' kişi izliyor' : '') : izleyen + ' kişi izliyor');
  }

  /* ---------- veri ---------- */
  function yukle() {
    if (yuk) { sonra = true; return; }
    yuk = true;
    var hangi = masa;
    rpc('kahve_son', masa ? { masa: masa } : {}).then(function (r) {
      yuk = false; yok = false;
      if (hangi !== masa) { if (aktif()) yukle(); return; }
      var yeni = C.arr(r), deg = yeni.length !== liste.length || (yeni.length && liste.length && yeni[yeni.length - 1].id !== liste[liste.length - 1].id) ||
        JSON.stringify(yeni.map(function (m) { return m.id; })) !== JSON.stringify(liste.map(function (m) { return m.id; }));
      var ilk = !liste.length;
      liste = yeni;
      if (masa) yeniMesaj();
      if (deg || ilk) listeCiz(ilk);
      if (sonra) { sonra = false; yukle(); }
    }).catch(function (er) {
      yuk = false;
      if (er && er.status === 404 && kutu) { yok = true; ciz(); return; }   // veritabanı henüz kurulmadı
      var l = $('khListe'); if (l && !liste.length) l.innerHTML = '<p class="kh-bos">Mesajlar şu an yüklenemedi. İnternet bağlantınızı kontrol edin.</p>';
    });
  }
  var yT = 0;
  function birazSonra() { clearTimeout(yT); yT = setTimeout(yukle, 250); }

  /* ---------- Realtime: yeni mesaj haberi ve "şu an burada" ---------- */
  function adres() { return C.MEYDAN.url.replace(/^http/, 'ws').replace('/rest/v1', '/realtime/v1/websocket') + '?apikey=' + C.MEYDAN.key + '&vsn=1.0.0'; }
  function gonder(w, konu, olay, yukv) {
    var ref = String(++sira);
    try { w.send(JSON.stringify({ topic: konu, event: olay, payload: yukv, ref: ref, join_ref: konu === KONU ? katil || ref : null })); } catch (e) { /* yok say */ }
    return ref;
  }
  function izle() { if (ws && acik && !masa) gonder(ws, KONU, 'presence', { type: 'presence', event: 'track', payload: { ad: ben ? ben.ad : '' } }); }
  function ekle(l) { Object.keys(l || {}).forEach(function (k) { var m = ((l[k] || {}).metas || [])[0]; kisiler[k] = m && m.ad || ''; }); }
  function cikar(l) { Object.keys(l || {}).forEach(function (k) { delete kisiler[k]; }); }
  function kes() {
    clearTimeout(tekrar); clearInterval(nabiz); acik = false;
    var w = ws; ws = null;
    if (w) { w.onclose = w.onmessage = w.onerror = null; try { w.close(); } catch (e) { /* yok say */ } }
  }
  function bagla() {
    if (ws || document.hidden || !aktif() || !window.WebSocket) return;
    var w; try { w = new WebSocket(adres()); } catch (e) { return; }
    ws = w; kisiler = {}; katil = ''; bkey = bkey || Math.random().toString(36).slice(2, 12);
    w.onopen = function () {
      katil = gonder(w, KONU, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: bkey, enabled: !masa }, postgres_changes: [], private: false } });
      nabiz = setInterval(function () { gonder(w, 'phoenix', 'heartbeat', {}); }, 25000);
    };
    w.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (!m || m.topic !== KONU) return;
      var y = m.payload || {};
      if (m.event === 'phx_reply' && m.ref === katil) {
        if (y.status === 'ok') { deneme = 0; acik = true; izle(); birazSonra(); }
        else { deneme = 9; w.close(); }
      }
      else if (m.event === 'broadcast' && y.event === 'yeni') { var ym = y.payload && y.payload.masa; if ((+ym || 0) === masa) birazSonra(); }
      else if (m.event === 'presence_state') { kisiler = {}; ekle(y); kisiCiz(); }
      else if (m.event === 'presence_diff') { cikar(y.leaves); ekle(y.joins); kisiCiz(); }
      else if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
    };
    w.onclose = function () {
      if (ws !== w) return;
      kes(); kisiler = {}; kisiCiz();
      if (!document.hidden && aktif() && deneme < 4) tekrar = setTimeout(bagla, [3000, 10000, 30000, 60000][deneme++]);
    };
  }
  // Bağlantı yoksa 20 sn'de bir, varsa güvence için 30 sn'de bir yenile
  function yoklaKur() {
    clearInterval(yokla);
    var n = 0;
    yokla = setInterval(function () { if (!aktif() || document.hidden) return; n += 10; if ((!acik && n >= 20) || n >= 30) { n = 0; yukle(); } }, 10000);
  }
  function gorunur() {
    if (!aktif()) return;
    if (document.hidden) kes(); else { deneme = 0; yukle(); clearTimeout(tekrar); tekrar = setTimeout(bagla, 500); }
  }
  document.addEventListener('visibilitychange', gorunur);
  window.addEventListener('pagehide', function () { kes(); });

  /* ---------- dokunmalar ---------- */
  document.addEventListener('submit', function (e) {
    var f = e.target, r = kok(); if (!r || !f || !r.contains(f)) return;
    if (f.hasAttribute('data-kh-katil')) { e.preventDefault(); katilGonder(f); }
    else if (f.hasAttribute('data-kh-yaz')) { e.preventDefault(); yazGonder(f); }
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key === 'Enter' && !e.shiftKey && t && t.name === 'metin' && t.closest && t.closest('[data-kh-yaz]')) { e.preventDefault(); yazGonder(t.form); }
  });
  document.addEventListener('click', function (e) {
    if (masa && e.target.closest('[data-sohbet]')) { pencere(true); return; }
    if (masa && e.target.closest('#khBalon')) { pencere(true); return; }
    if (e.target.closest('[data-kh-tamam]')) { kuralKapat(); return; }
    var r = kok(); if (!r || !r.contains(e.target)) { menuKapat(); return; }
    var md = e.target.closest('[data-kh-menu]');
    if (md) { var mn = $('khMenu'); mn.hidden = !mn.hidden; md.setAttribute('aria-expanded', String(!mn.hidden)); return; }
    menuKapat();
    if (e.target.closest('[data-khm-kapat]')) { pencere(false); return; }
    if (e.target.closest('[data-kh-kural]')) { kuralAc(); return; }
    var ha = e.target.closest('[data-kh-hazir-ac]');
    if (ha) { hazirGoster(!hazirAcik); return; }
    var hz = e.target.closest('[data-kh-hazir]');
    if (hz) { var f = hz.form || hz.closest('form'); if (f) { f.elements.metin.value = hz.textContent; hazirGoster(false); yazGonder(f); } return; }
    var sc = e.target.closest('[data-kh-sec]');
    if (sc) { var sid = +sc.getAttribute('data-kh-sec'); secili = secili === sid ? 0 : sid; listeCiz(); return; }
    var b = e.target.closest('[data-kh-bildir]');
    if (b) {
      if (b.disabled) return;
      var bid = +b.getAttribute('data-kh-bildir');
      b.disabled = true; b.textContent = 'Bildiriliyor…';
      rpc('kahve_bildir', { jeton: ben ? ben.jeton : null, mesaj: bid })
        .then(function () { bildirilen[bid] = 1; listeCiz(); birazSonra(); })
        .catch(function () { b.disabled = false; b.textContent = 'Bu mesajı bildir'; });
      return;
    }
    if (secili && !e.target.closest('.kh-secili')) { secili = 0; listeCiz(); }
    if (e.target.closest('[data-kh-ad]')) {
      if (!ben) return;
      var a = $('khAlt');
      a.innerHTML = '<form class="m-form kh-katil" data-kh-katil novalidate><p class="m-err" id="khHata" hidden></p>' +
        '<label class="m-l">Yeni adınız<input name="ad" maxlength="20" value="' + esc(ben.ad) + '" enterkeyhint="go"></label>' +
        '<div class="btn-row"><button class="btn" type="submit">Kaydet</button><button class="btn btn-light" type="button" data-kh-vazgec>Vazgeç</button></div></form>';
      a.querySelector('input').focus();
      return;
    }
    if (e.target.closest('[data-kh-vazgec]')) altCiz();
  });
  function hazirGoster(ac) {
    hazirAcik = !!ac;
    var h = $('khHazir'), d = document.querySelector('[data-kh-hazir-ac]');
    if (h) h.hidden = !hazirAcik;
    if (d) d.setAttribute('aria-expanded', String(hazirAcik));
  }
  // yazı kutusu yazdıkça büyür (en çok 4 satır); boşken tek satırdır
  function boy(t) { t.style.height = 'auto'; if (t.value) t.style.height = Math.min(t.scrollHeight + 4, 132) + 'px'; }
  document.addEventListener('input', function (e) { var t = e.target; if (t && t.name === 'metin' && t.closest && t.closest('[data-kh-yaz]')) boy(t); });
  function hataGoster(t) { var h = $('khHata'); if (h) { h.textContent = t; h.hidden = false; } }
  function netHata(er) { return er && er.status === 'net' ? 'İnternet bağlantınızı kontrol edip tekrar deneyin.' : 'Bir sorun çıktı. Biraz sonra tekrar deneyin.'; }
  function katilGonder(f) {
    var ad = f.elements.ad.value.trim(), btn = f.querySelector('button[type=submit]');
    if (ad.length < 2) { hataGoster('Lütfen en az 2 harflik bir ad yazın.'); f.elements.ad.focus(); return; }
    btn.disabled = true;
    rpc('kahve_katil', { ad: ad, jeton: ben ? ben.jeton : null }).then(function (r) {
      btn.disabled = false;
      if (!r || r.hata) { hataGoster((r && r.hata) || 'Bir sorun çıktı.'); return; }
      kaydet({ jeton: r.jeton, ad: r.ad, k: r.k });
      altCiz(); listeCiz(true); izle();
      var t = kok() && kok().querySelector('textarea'); if (t) t.focus();
    }).catch(function (er) { btn.disabled = false; hataGoster(netHata(er)); });
  }
  var gidiyor = false;
  function yazGonder(f) {
    if (gidiyor || !ben) return;
    var t = f.elements.metin, v = t.value.trim(), btn = f.querySelector('button[type=submit]');
    if (!v) { t.focus(); return; }
    gidiyor = true; btn.disabled = true; $('khHata').hidden = true;
    var body = { jeton: ben.jeton, metin: v }; if (masa) body.masa = masa;
    rpc('kahve_yaz', body).then(function (r) {
      gidiyor = false; btn.disabled = false;
      if (r && r.ok) { t.value = ''; boy(t); if (!masa) t.focus(); yukle(); var l = $('khListe'); if (l) l.scrollTop = l.scrollHeight; return; }
      if (r && r.kod === 'jeton') { kaydet(null); altCiz(r.hata); return; }
      hataGoster((r && r.hata) || 'Mesaj gönderilemedi.');
    }).catch(function (er) { gidiyor = false; btn.disabled = false; hataGoster(netHata(er)); });
  }

  /* ---------- masa sohbeti (oyun masasının içinde) ---------- */
  var HAZIR = ['Selam 👋', 'Kolay gelsin', 'Hadi bakalım', 'Bravo 👏', 'Şansına küs', 'Teşekkürler 🙏'];
  function sayiCiz() {   // masa ekranındaki "Sohbet" düğmesinde okunmamış sayısı
    var d = document.querySelectorAll('[data-sohbet] i');
    for (var i = 0; i < d.length; i++) { d[i].textContent = okunmadi ? (okunmadi > 9 ? '9+' : okunmadi) : ''; d[i].hidden = !okunmadi; }
  }
  function balon(m) {   // pencere kapalıyken gelen mesaj ekranın üstünde 5 sn görünür
    var b = $('khBalon');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'khBalon'; b.className = 'khm-balon'; b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); }
    b.innerHTML = '<b>' + esc(m.ad) + ':</b> ' + esc(m.metin.length > 80 ? m.metin.slice(0, 78) + '…' : m.metin);
    b.classList.add('acik'); clearTimeout(balonT);
    balonT = setTimeout(function () { b.classList.remove('acik'); }, 5000);
  }
  function yeniMesaj() {
    var son = liste.length ? liste[liste.length - 1].id : 0;
    if (masaIlk) { masaIlk = false; gorulen = son; okunmadi = 0; sayiCiz(); return; }
    var acikMi = pen && !pen.hidden;
    var yeni = liste.filter(function (m) { return m.id > gorulen && !(ben && m.k === ben.k); });
    if (acikMi) { gorulen = son; okunmadi = 0; }
    else if (yeni.length) { okunmadi += yeni.length; gorulen = son; balon(yeni[yeni.length - 1]); try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* yok say */ } }
    else gorulen = Math.max(gorulen, son);
    sayiCiz();
  }
  function pencere(ac) {
    if (!pen) return;
    pen.hidden = !ac; menuKapat(); if (!ac) kuralKapat();
    document.documentElement.classList.toggle('khm-acik', ac);
    if (ac) {
      okunmadi = 0; sayiCiz();
      if (liste.length) gorulen = liste[liste.length - 1].id;
      var b = $('khBalon'); if (b) b.classList.remove('acik');
      listeCiz(true);
    }
  }
  function masaAc(no) {
    masaKapat();
    masa = +no || 0; if (!masa) return;
    ben = kimlik(); liste = []; gorulen = 0; okunmadi = 0; masaIlk = true; secili = 0; hazirAcik = false;
    pen = document.createElement('div'); pen.id = 'khMasa'; pen.className = 'khm'; pen.hidden = true;
    pen.innerHTML = '<div class="khm-perde" data-khm-kapat></div><div class="khm-kutu" role="dialog" aria-label="Masa sohbeti">' +
      '<div class="khm-ust"><b>Masa sohbeti</b>' + menuHtml() + '<button type="button" class="khm-x" data-khm-kapat aria-label="Sohbeti kapat">✕</button></div>' +
      '<div class="kh-liste" id="khListe" role="log" aria-live="polite" aria-label="Masa sohbeti mesajları"><p class="kh-bos">Mesajlar yükleniyor…</p></div>' +
      '<div id="khAlt"></div></div>';
    document.body.appendChild(pen);
    altCiz(); yukle(); yoklaKur();
    clearTimeout(tekrar); deneme = 0; tekrar = setTimeout(bagla, 300);
  }
  function masaKapat() {
    if (!masa && !pen) return;
    masa = 0; kes(); clearInterval(yokla); clearTimeout(balonT);
    if (pen) pen.remove(); pen = null; kuralKapat();
    var b = $('khBalon'); if (b) b.remove();
    document.documentElement.classList.remove('khm-acik');
    liste = []; okunmadi = 0;
  }
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if ($('khKural')) kuralKapat(); else if (pen && !pen.hidden) pencere(false); });

  /* ---------- dışarıya açık ---------- */
  window.CD_KAHVE = {
    ac: function (el) {
      masaKapat();
      kutu = el; ben = kimlik(); liste = []; secili = 0;
      ciz(); yukle(); yoklaKur();
      if (window.CD_EDIT) return;   // panelde canlı bağlantı kurulmaz (yönetici "Yenile" ile bakar)
      clearTimeout(tekrar); deneme = 0; tekrar = setTimeout(bagla, 300);
    },
    kapat: function () { if (!kutu) return; kuralKapat(); kutu = null; kes(); clearInterval(yokla); },
    yenile: yukle,
    masaAc: masaAc,
    masaKapat: masaKapat,
    pencere: pencere,
    okunmadi: function () { return okunmadi; },
    adDegisti: function () { ben = kimlik(); if (pen) altCiz(); }
  };
})();
