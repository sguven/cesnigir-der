/* Köy Kahvesi: sitedeki canlı sohbet odası (#/kahve).
   Bu dosya yalnız sohbet sayfası açılınca indirilir (app.js: kahveAc); ana sayfayı yavaşlatmaz.

   Nasıl çalışır (veritabanı tarafı: araclar/supabase-kahve.sql):
   - Herkes mesajları okur. Yazmak için takma ad yeterli: kahve_katil bir "jeton" verir, telefonda saklanır (localStorage 'cd-kahve').
   - Mesaj kahve_yaz ile gider; küfür, bağlantı, telefon numarası ve hız sınırı veritabanında denetlenir.
   - Yeni mesaj olunca veritabanı Realtime "kahve" kanalına haber verir; sayfa listeyi kahve_son ile yeniden çeker.
     Haber yalnız işarettir: kanala dışarıdan sahte haber atılsa da ekrana sahte mesaj düşmez.
   - "Şu an burada" listesi Realtime presence ile (footer'daki "Şu an sitede X kişi" ile aynı yöntem; kayıt tutulmaz).
   - Realtime'a bağlanılamazsa sayfa 20 saniyede bir kendiliğinden yeniler. Sekme arka plana geçince bağlantı kesilir (pil ve internet harcamaz).
   - Kötü mesajı herkes "Bildir"le bildirebilir; 3 kişi bildirirse mesaj gizlenir. Yönetici panelde siler, susturur, engeller (yonetim/duzen.js). */
(function () {
  'use strict';
  var C = window.CD, esc = C.esc;
  var K = 'cd-kahve', KONU = 'realtime:kahve';
  var kutu = null, ben = null, liste = [], yuk = false, sonra = false, yok = false;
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
  function rpc(fn, body) { return C.sb('/rpc/' + fn, { method: 'POST', body: body || {} }); }

  /* ---------- çizim ---------- */
  function ciz() {
    if (!kutu) return;
    if (yok) { kutu.innerHTML = '<div class="box box-pad"><p style="margin:0;font-size:20px">Köy Kahvesi çok yakında açılıyor.</p></div>'; return; }
    kutu.innerHTML = '<nav class="kh-sekme" aria-label="Köy Kahvesi bölümleri"><a href="#/kahve" aria-current="page">Sohbet</a><a href="#/okey">Okey masaları</a></nav>' +
      '<div class="kh-ust"><span class="kh-canli"><i></i>Canlı sohbet</span><span id="khKisi" class="kh-kisi"></span></div>' +
      '<div class="kh-liste" id="khListe" role="log" aria-live="polite" aria-label="Sohbet mesajları"><p class="kh-bos">Mesajlar yükleniyor…</p></div>' +
      '<div id="khAlt"></div>' +
      '<details class="kh-kural"><summary>Sohbet kuralları</summary><ul>' +
      '<li>Herkese saygılı olun; küfür, hakaret ve siyasi kavga yok.</li>' +
      '<li>Telefon numarası, adres ve internet bağlantısı yazılamaz.</li>' +
      '<li><b>Kimseye para göndermeyin, şifre ya da kod vermeyin.</b> Dernek sohbetten para istemez.</li>' +
      '<li>Kötü bir mesaj görürseniz altındaki "Bildir"e dokunun; yönetim siler.</li>' +
      '<li>Mesajlar 30 gün sonra kendiliğinden silinir. Gerçek adınızı yazmak zorunda değilsiniz.</li></ul></details>';
    altCiz(); listeCiz(true); kisiCiz();
  }
  function altCiz(hata) {
    var a = $('khAlt'); if (!a) return;
    var e = '<p class="m-err" id="khHata"' + (hata ? '' : ' hidden') + '>' + esc(hata || '') + '</p>';
    if (!ben) {
      a.innerHTML = '<form class="m-form kh-katil" data-kh-katil novalidate>' + e +
        '<label class="m-l">Sohbette görünecek adınız<input name="ad" maxlength="20" autocomplete="nickname" placeholder="Örnek: Ahmet Amca" enterkeyhint="go"></label>' +
        '<button class="btn" type="submit">Sohbete katıl</button>' +
        '<p class="small muted" style="margin:0">Takma ad da olur. Telefon ya da adres yazmayın.</p></form>';
      return;
    }
    a.innerHTML = '<form class="kh-yaz" data-kh-yaz novalidate>' + e +
      '<div class="kh-yaz-in"><textarea name="metin" rows="2" maxlength="300" placeholder="Mesajınızı yazın…" enterkeyhint="send" aria-label="Mesajınız"></textarea>' +
      '<button class="btn" type="submit">Gönder</button></div>' +
      '<p class="kh-ben">Adınız: <b>' + esc(ben.ad) + '</b> · <button type="button" class="kh-link" data-kh-ad>Adımı değiştir</button></p></form>';
  }
  function listeCiz(sona) {
    var l = $('khListe'); if (!l) return;
    var altta = sona || l.scrollHeight - l.scrollTop - l.clientHeight < 80;
    if (!liste.length) { l.innerHTML = '<p class="kh-bos">' + (yuk ? 'Mesajlar yükleniyor…' : 'Henüz kimse yazmadı. İlk selamı siz verin!') + '</p>'; return; }
    var gun = '';
    l.innerHTML = liste.map(function (m) {
      var d = new Date(m.zaman), g = isNaN(d) ? '' : d.toDateString(), ara = '';
      if (g !== gun) { gun = g; ara = '<p class="kh-gun">' + esc(C.zaman(m.zaman).replace(/ \d\d:\d\d$/, '').replace(/^(Az önce|\d+ dakika önce)$/, 'Bugün')) + '</p>'; }
      var mi = ben && m.k === ben.k;
      return ara + '<div class="kh-m' + (mi ? ' kh-mi' : '') + '"><div class="kh-m-ust"><b>' + esc(m.ad) + '</b><time>' + esc(saat(m.zaman)) + '</time></div>' +
        '<p>' + esc(m.metin) + '</p>' + (mi ? '' : '<button type="button" class="kh-bildir" data-kh-bildir="' + (+m.id) + '">Bildir</button>') + '</div>';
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
    rpc('kahve_son').then(function (r) {
      yuk = false; yok = false;
      var yeni = C.arr(r), deg = yeni.length !== liste.length || (yeni.length && liste.length && yeni[yeni.length - 1].id !== liste[liste.length - 1].id) ||
        JSON.stringify(yeni.map(function (m) { return m.id; })) !== JSON.stringify(liste.map(function (m) { return m.id; }));
      var ilk = !liste.length;
      liste = yeni;
      if (deg || ilk) listeCiz(ilk);
      if (sonra) { sonra = false; yukle(); }
    }).catch(function (er) {
      yuk = false;
      if (er && er.status === 404) { yok = true; ciz(); return; }   // veritabanı henüz kurulmadı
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
  function izle() { if (ws && acik) gonder(ws, KONU, 'presence', { type: 'presence', event: 'track', payload: { ad: ben ? ben.ad : '' } }); }
  function ekle(l) { Object.keys(l || {}).forEach(function (k) { var m = ((l[k] || {}).metas || [])[0]; kisiler[k] = m && m.ad || ''; }); }
  function cikar(l) { Object.keys(l || {}).forEach(function (k) { delete kisiler[k]; }); }
  function kes() {
    clearTimeout(tekrar); clearInterval(nabiz); acik = false;
    var w = ws; ws = null;
    if (w) { w.onclose = w.onmessage = w.onerror = null; try { w.close(); } catch (e) { /* yok say */ } }
  }
  function bagla() {
    if (ws || document.hidden || !kutu || !window.WebSocket) return;
    var w; try { w = new WebSocket(adres()); } catch (e) { return; }
    ws = w; kisiler = {}; katil = ''; bkey = bkey || Math.random().toString(36).slice(2, 12);
    w.onopen = function () {
      katil = gonder(w, KONU, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: bkey, enabled: true }, postgres_changes: [], private: false } });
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
      else if (m.event === 'broadcast' && y.event === 'yeni') birazSonra();
      else if (m.event === 'presence_state') { kisiler = {}; ekle(y); kisiCiz(); }
      else if (m.event === 'presence_diff') { cikar(y.leaves); ekle(y.joins); kisiCiz(); }
      else if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
    };
    w.onclose = function () {
      if (ws !== w) return;
      kes(); kisiler = {}; kisiCiz();
      if (!document.hidden && kutu && deneme < 4) tekrar = setTimeout(bagla, [3000, 10000, 30000, 60000][deneme++]);
    };
  }
  // Bağlantı yoksa 20 sn'de bir, varsa güvence için 30 sn'de bir yenile
  function yoklaKur() {
    clearInterval(yokla);
    var n = 0;
    yokla = setInterval(function () { if (!kutu || document.hidden) return; n += 10; if ((!acik && n >= 20) || n >= 30) { n = 0; yukle(); } }, 10000);
  }
  function gorunur() {
    if (!kutu) return;
    if (document.hidden) kes(); else { deneme = 0; yukle(); clearTimeout(tekrar); tekrar = setTimeout(bagla, 500); }
  }
  document.addEventListener('visibilitychange', gorunur);
  window.addEventListener('pagehide', function () { kes(); });

  /* ---------- dokunmalar ---------- */
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!kutu || !f || !kutu.contains(f)) return;
    if (f.hasAttribute('data-kh-katil')) { e.preventDefault(); katilGonder(f); }
    else if (f.hasAttribute('data-kh-yaz')) { e.preventDefault(); yazGonder(f); }
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key === 'Enter' && !e.shiftKey && t && t.name === 'metin' && t.closest && t.closest('[data-kh-yaz]')) { e.preventDefault(); yazGonder(t.form); }
  });
  document.addEventListener('click', function (e) {
    if (!kutu || !kutu.contains(e.target)) return;
    var b = e.target.closest('[data-kh-bildir]');
    if (b) {
      if (b.disabled) return;
      if (!b.classList.contains('emin')) { b.classList.add('emin'); b.textContent = 'Emin misiniz? Bildir'; setTimeout(function () { if (b.isConnected && !b.disabled) { b.classList.remove('emin'); b.textContent = 'Bildir'; } }, 5000); return; }
      b.disabled = true; b.textContent = 'Bildiriliyor…';
      rpc('kahve_bildir', { jeton: ben ? ben.jeton : null, mesaj: +b.getAttribute('data-kh-bildir') })
        .then(function () { b.textContent = 'Bildirildi, teşekkürler'; birazSonra(); })
        .catch(function () { b.disabled = false; b.classList.remove('emin'); b.textContent = 'Bildir'; });
      return;
    }
    if (e.target.closest('[data-kh-ad]')) {
      var a = $('khAlt');
      a.innerHTML = '<form class="m-form kh-katil" data-kh-katil novalidate><p class="m-err" id="khHata" hidden></p>' +
        '<label class="m-l">Yeni adınız<input name="ad" maxlength="20" value="' + esc(ben.ad) + '" enterkeyhint="go"></label>' +
        '<div class="btn-row"><button class="btn" type="submit">Kaydet</button><button class="btn btn-light" type="button" data-kh-vazgec>Vazgeç</button></div></form>';
      a.querySelector('input').focus();
      return;
    }
    if (e.target.closest('[data-kh-vazgec]')) altCiz();
  });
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
      var t = kutu.querySelector('textarea'); if (t) t.focus();
    }).catch(function (er) { btn.disabled = false; hataGoster(netHata(er)); });
  }
  var gidiyor = false;
  function yazGonder(f) {
    if (gidiyor || !ben) return;
    var t = f.elements.metin, v = t.value.trim(), btn = f.querySelector('button[type=submit]');
    if (!v) { t.focus(); return; }
    gidiyor = true; btn.disabled = true; $('khHata').hidden = true;
    rpc('kahve_yaz', { jeton: ben.jeton, metin: v }).then(function (r) {
      gidiyor = false; btn.disabled = false;
      if (r && r.ok) { t.value = ''; t.focus(); yukle(); var l = $('khListe'); if (l) l.scrollTop = l.scrollHeight; return; }
      if (r && r.kod === 'jeton') { kaydet(null); altCiz(r.hata); return; }
      hataGoster((r && r.hata) || 'Mesaj gönderilemedi.');
    }).catch(function (er) { gidiyor = false; btn.disabled = false; hataGoster(netHata(er)); });
  }

  /* ---------- dışarıya açık ---------- */
  window.CD_KAHVE = {
    ac: function (el) {
      kutu = el; ben = kimlik();
      ciz(); yukle(); yoklaKur();
      if (window.CD_EDIT) return;   // panelde canlı bağlantı kurulmaz (yönetici "Yenile" ile bakar)
      clearTimeout(tekrar); deneme = 0; tekrar = setTimeout(bagla, 300);
    },
    kapat: function () { kutu = null; kes(); clearInterval(yokla); },
    yenile: yukle
  };
})();
