/* Üye sayfasının dernek bölümleri: Aidatım (#/uye/aidat), Oylama (#/uye/oylama), Köy Rehberi (#/uye/rehber).
   Yalnız giriş yapmış üyenin sayfası açılınca iner (app.js: uyeDernek); öteki ziyaretçilere yük olmaz.
   Kurallar veritabanında (araclar/supabase-uye-dernek.sql): üye yalnız kendi aidatını alır, rehberde yalnız açık rıza verenler vardır,
   oy gizlidir ve bir kez verilir. Panel tarafı: yonetim/uye-dernek.js. */
(function () {
  'use strict';
  var C = window.CD, esc = C.esc, H = null;   // H: app.js'in verdiği yardımcılar
  var veri = null, sahip = '', zaman = 0, yuk = null, duzenle = false, secim = {}, mesaj = '';
  /* Rıza metni değişirse sürümü de değiştirin: hangi üyenin hangi metne onay verdiği veritabanında bu sürümle durur.
     Aydınlatma ile açık rıza ayrı metinler olmalı (KVKK Kurulu ilke kararı 2026/347); bu yüzden bilgilendirme ayrı kutuda. */
  var RIZA = '2026-12-31';
  function $(id) { return document.getElementById(id); }
  function rpc(fn, body) { body = body || {}; body.oturum = sahip; return C.sb('/rpc/' + fn, { method: 'POST', body: body }); }
  function para(n) { return n == null ? '' : Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺'; }
  function telYaz(t) { var m = /^(?:\+90|0)?(5\d\d|[2-4]\d\d)(\d{3})(\d\d)(\d\d)$/.exec(t || ''); return m ? '0' + m[1] + ' ' + m[2] + ' ' + m[3] + ' ' + m[4] : t; }

  /* ---------- Aidatım ---------- */
  function aidatHtml() {
    var l = C.arr(veri.aidat), borc = l.filter(function (a) { return !a.odeme_tarihi; }), top = borc.reduce(function (t, a) { return t + (+a.tutar || 0); }, 0);
    if (!l.length) return '<p class="ud-p">Şu an adınıza yazılmış bir aidat yok.</p>';
    return '<p class="uye-durum ' + (borc.length ? 'd-bekle' : 'd-tamam') + '">' + (borc.length ? 'Ödenmemiş ' + borc.length + ' aidatınız var' + (top ? ': ' + para(top) : '') : 'Ödenmemiş aidatınız yok. Teşekkür ederiz.') + '</p>' +
      l.map(function (a) {
        return '<article class="ud-kart"><h3>' + esc(a.ad) + '</h3>' + (a.tutar != null ? '<p class="ud-tutar">' + para(a.tutar) + '</p>' : '') +
          '<p class="uye-durum ' + (a.odeme_tarihi ? 'd-tamam">Ödendi · ' + C.longDate(a.odeme_tarihi) : 'd-bekle">Ödenmedi' + (a.son_gun ? ' · Son gün: ' + C.longDate(a.son_gun) : '')) + '</p></article>';
      }).join('') +
      '<p class="muted ud-not">Bu sayfayı yalnız siz ve dernek yönetimi görür. Bir yanlışlık varsa yönetime yazın.</p>' +
      '<p><a class="btn btn-light ud-tam" href="#/uye/mesaj/yonetim">Yönetime yaz</a></p>';
  }

  /* ---------- Oylama ---------- */
  function sonucHtml(o) {
    var top = o.secenekler.reduce(function (t, s) { return t + s.oy; }, 0);
    return '<ul class="ud-sonuc">' + o.secenekler.map(function (s) {
      var y = top ? Math.round(s.oy * 100 / top) : 0;
      return '<li><span>' + esc(s.metin) + '</span><b>' + s.oy + ' oy · %' + y + '</b><i style="width:' + y + '%"></i></li>';
    }).join('') + '</ul><p class="muted ud-not">Toplam ' + top + ' oy</p>';
  }
  function oylamaHtml() {
    var l = C.arr(veri.oylamalar);
    if (!l.length) return '<p class="ud-p">Şu an oylama yok.</p>';
    return l.map(function (o) {
      var ic;
      if (o.acik && !o.oy_verdim) {
        ic = '<form data-ud-oy="' + o.id + '" novalidate><fieldset><legend class="muted">Birini seçin:</legend>' + o.secenekler.map(function (s) {
          return '<label class="ud-sec"><input type="radio" name="s" value="' + s.sira + '"' + (secim[o.id] === s.sira ? ' checked' : '') + '><span>' + esc(s.metin) + '</span></label>';
        }).join('') + '</fieldset><p class="m-err" role="alert" hidden></p><div data-ud-sor><button type="submit" class="btn ud-tam">Oyumu ver</button></div></form>' +
          '<p class="muted ud-not">Oyunuz gizlidir: kimin neyi seçtiği kaydedilmez, yönetim de göremez.</p>';
      } else if (o.acik) ic = '<p class="uye-durum d-tamam">Oyunuz alındı. Teşekkür ederiz.</p>' + (o.sonuc_var ? '<p class="muted ud-not">Sonuç, oylama bitince burada görünecek.</p>' : '');
      else ic = '<p class="uye-durum d-bitti">Bu oylama bitti.' + (o.oy_verdim ? ' Siz oy verdiniz.' : '') + '</p>' + (o.sonuc_var ? sonucHtml(o) : '');
      return '<article class="ud-kart"><h3>' + esc(o.soru) + '</h3>' + (o.aciklama ? '<p>' + esc(o.aciklama).replace(/\n/g, '<br>') + '</p>' : '') +
        (o.acik && o.bitis ? '<p class="ud-son">Son gün: <b>' + C.longDate(o.bitis) + '</b></p>' : '') + ic + '</article>';
    }).join('');
  }

  /* ---------- Köy Rehberi ---------- */
  function kisiHtml(k, ben) {
    var tel = C.telHref(k.telefon);
    return '<div class="ud-kisi"' + (ben ? '' : ' data-ad="' + esc((k.ad + ' ' + (k.ev || '')).toLocaleLowerCase('tr')) + '"') + '>' + H.avatar(k.ad) + '<div class="ud-kisi-t"><b>' + esc(k.ad) + '</b>' +
      (k.ev ? '<span>' + esc(k.ev) + '</span>' : '') + (k.telefon ? '<span>' + esc(telYaz(k.telefon)) + '</span>' : '') + '</div>' +
      (ben ? '' : '<div class="ud-kisi-d">' + (tel ? '<a class="btn" href="tel:' + esc(tel) + '">' + H.icon('phone') + 'Ara</a>' : '') +
        '<a class="btn btn-light" href="#/uye/mesaj/' + esc(k.id) + '">' + H.icon('mail') + 'Mesaj yaz</a></div>') + '</div>';
  }
  function rehberForm() {
    var r = veri.rehberim || {};
    return '<form class="m-form" data-ud-rehber novalidate><p class="ud-p">Rehberde <b>' + esc(H.ad()) + '</b> adıyla görünürsünüz. Aşağıdakileri isterseniz boş bırakın.</p>' +
      '<label class="m-l">Köydeki eviniz<input name="ev" maxlength="120" autocomplete="off" value="' + esc(r.ev || '') + '" placeholder="Örnek: Caminin yanı"></label>' +
      '<label class="m-l">Telefonunuz<input name="telefon" type="tel" maxlength="20" autocomplete="tel" value="' + esc(telYaz(r.telefon) || '') + '" placeholder="05…"></label>' +
      '<div class="ud-bilgi"><b>Bilgilendirme</b><p>Bilgilerinizi Köprüköy Çeşnigir Kültür Sosyal Yardımlaşma ve Dayanışma Derneği, köylülerimiz birbirine ulaşabilsin diye, bu formla ve yalnız sizin açık rızanızla alır. ' +
      'Giriş yapmış üyeler ve dernek yönetimi görür; sitede herkese açık yayınlanmaz. Bilgiler, sitenin kullandığı Supabase veritabanında, İrlanda\'daki sunucuda saklanır.</p>' +
      '<p>Rehberden çıktığınız an bilgileriniz silinir. KVKK\'nın 11. maddesindeki haklarınız (bilgi isteme, düzeltme, silme) için <a href="#/uye/mesaj/yonetim">yönetime yazabilirsiniz</a>.</p></div>' +
      '<label class="onay-l"><input type="checkbox" name="riza" value="1"><span>Adımın ve yukarıya yazdığım bilgilerin köy rehberinde derneğin giriş yapmış üyelerine gösterilmesine ve yurt dışındaki sunucuda saklanmasına <b>açık rıza veriyorum</b>.</span></label>' +
      '<p class="m-err" role="alert" hidden></p><button type="submit" class="btn">' + (veri.rehberim ? 'Kaydet' : 'Rehbere katıl') + '</button>' +
      '<button type="button" class="btn btn-light" data-ud="vazgec">Vazgeç</button></form>';
  }
  function rehberHtml() {
    if (duzenle) return rehberForm();
    var r = veri.rehberim, l = C.arr(veri.rehber);
    return '<div class="ud-ben">' + (r ? '<p class="uye-durum d-tamam">Rehberdesiniz. Üyeler sizi böyle görüyor:</p>' + kisiHtml({ ad: H.ad(), ev: r.ev, telefon: r.telefon }, true) +
        '<div class="uye-p-alt" data-ud-sor><button type="button" class="btn btn-light" data-ud="duzenle">Düzenle</button><button type="button" class="btn btn-light" data-ud="cik">Rehberden çık</button></div>' :
      '<p class="ud-p"><b>Şu an rehberde değilsiniz.</b> Katılırsanız öteki üyeler size kolayca ulaşır. İstediğiniz zaman çıkabilirsiniz.</p><button type="button" class="btn ud-tam" data-ud="duzenle">Rehbere katıl</button>') + '</div>' +
      '<h3 class="uye-kisi-h">Rehberdeki üyeler' + (l.length ? ' (' + l.length + ')' : '') + '</h3>' +
      (l.length > 8 ? '<label class="m-l">Ara<input type="search" data-ud-ara autocomplete="off" placeholder="Adını yazın"></label>' : '') +
      (l.length ? '<div id="udListe">' + l.map(function (k) { return kisiHtml(k); }).join('') + '</div>' : '<p class="ud-p">Henüz ' + (r ? 'sizden başka ' : '') + 'kimse katılmadı.</p>');
  }

  /* ---------- çizim ve veri ---------- */
  function ciz() {
    var k = $('uyeDernek'), s = document.querySelector('[data-ud-say]'), n = veri ? C.arr(veri.oylamalar).filter(function (o) { return o.acik && !o.oy_verdim; }).length : 0;
    if (s) { s.hidden = !n; s.textContent = n; s.setAttribute('aria-label', n + ' yeni oylama'); }
    if (!k || !veri) return;
    var b = k.getAttribute('data-b');
    k.innerHTML = (mesaj ? '<p class="m-thanks" role="status">' + esc(mesaj) + '</p>' : '') + (b === 'aidat' ? aidatHtml() : b === 'oylama' ? oylamaHtml() : rehberHtml());
    mesaj = ''; H.realLinks(k);
  }
  function yaziliyor() { var k = $('uyeDernek'); return !!(k && k.querySelector('form[data-ud-rehber],input:checked,[data-ud-emin]')) || !!(document.activeElement && document.activeElement.matches('[data-ud-ara]')); }
  function yukle() {
    if (yuk) return;
    var o = sahip;
    yuk = rpc('uye_dernek').then(function (v) {
      yuk = null;
      if (o !== sahip) { if (sahip) yukle(); return; }   // bu arada başka üye girdi
      if (!v) return H.kapandi();
      veri = v; zaman = Date.now();
      if (!yaziliyor()) ciz();
    }).catch(function (er) {
      yuk = null;
      var k = $('uyeDernek');
      if (k && !veri) k.innerHTML = '<p class="m-err">' + esc(er && er.status === 404 ? 'Bu bölüm çok yakında açılacak.' : H.hata(er)) + '</p>';
    });
  }
  // app.js üye sayfasını her çizdiğinde çağırır
  function ac(h) {
    H = h; var o = H.oturum();
    if (o !== sahip) { sahip = o; veri = null; zaman = 0; secim = {}; mesaj = ''; duzenle = false; }
    if (!o) return;
    var k = $('uyeDernek'); if (!k || k.getAttribute('data-b') !== 'rehber') duzenle = false;
    if (veri) ciz();
    if (Date.now() - zaman > 20000) yukle();
  }
  // Kaydeden isteklerin ortak cevabı. true: tamam
  function cevap(r, tamamYazi) {
    if (r && r.hata === 'oturum') { H.kapandi(); return true; }
    if (r && r.veri) { veri = r.veri; zaman = Date.now(); }
    if (!r || !r.tamam) return false;
    mesaj = tamamYazi; duzenle = false; ciz();
    var k = $('uyeDernek'); if (k) k.scrollIntoView({ block: 'nearest' });
    return true;
  }

  document.addEventListener('change', function (e) {
    var f = e.target.closest && e.target.closest('form[data-ud-oy]');
    if (!f || e.target.name !== 's') return;
    secim[f.getAttribute('data-ud-oy')] = +e.target.value;
    f.querySelector('.m-err').hidden = true;
    f.querySelector('[data-ud-sor]').innerHTML = '<button type="submit" class="btn ud-tam">Oyumu ver</button>';   // onay sorusu açıkken seçim değişirse yeniden sorulur
  });
  document.addEventListener('input', function (e) {
    if (!e.target.matches || !e.target.matches('[data-ud-ara]')) return;
    var q = e.target.value.trim().toLocaleLowerCase('tr');
    $('udListe').querySelectorAll('[data-ad]').forEach(function (a) { a.hidden = a.getAttribute('data-ad').indexOf(q) < 0; });
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-ud-oy],form[data-ud-rehber]'); if (!f) return;
    e.preventDefault();
    var err = f.querySelector('.m-err'), btn = f.querySelector('button[type=submit]');
    function hata(t, n) { err.textContent = t; err.hidden = false; if (btn) btn.disabled = false; if (n) f.elements[n].focus(); }
    if (f.hasAttribute('data-ud-oy')) {
      var id = +f.getAttribute('data-ud-oy'), sr = secim[id], o = veri.oylamalar.filter(function (x) { return x.id === id; })[0];
      if (!sr) return hata('Lütfen önce birini seçin.');
      err.hidden = true;
      f.querySelector('[data-ud-sor]').innerHTML = '<div class="uye-sor" role="alert" data-ud-emin><p>Seçiminiz: <b>' + esc(o.secenekler.filter(function (s) { return s.sira === sr; })[0].metin) + '</b><br>Oy verdikten sonra değiştirilemez.</p>' +
        '<button type="button" class="btn" data-ud="oy" data-id="' + id + '">Evet, oyumu ver</button><button type="button" class="btn btn-light" data-ud="vazgec">Vazgeç</button></div>';
      return;
    }
    var tel = f.elements.telefon.value.trim();
    if (tel && !/^\+?\d{10,14}$/.test(tel.replace(/[^\d+]/g, ''))) return hata('Telefon numarası eksik görünüyor. Örnek: 0532 111 22 33', 'telefon');
    if (f.elements.ev.value.trim().length === 1) return hata('Ev tarifi çok kısa. Biraz daha yazın ya da boş bırakın.', 'ev');
    if (!f.elements.riza.checked) return hata('Rehberde görünmek için onay kutusunu işaretleyin.', 'riza');
    err.hidden = true; btn.disabled = true;
    rpc('uye_rehber_kaydet', { ev: f.elements.ev.value, telefon: tel, riza: true, riza_surum: RIZA }).then(function (r) {
      if (!cevap(r, 'Kaydedildi. Artık köy rehberindesiniz.')) hata(r && r.hata === 'telefon' ? 'Telefon numarası eksik görünüyor.' : 'Kaydedilemedi. Lütfen tekrar deneyin.');
    }).catch(function (er) { hata(H.hata(er)); });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ud]'); if (!b || !veri) return;
    var is = b.getAttribute('data-ud'), sor = b.closest('[data-ud-sor]');
    if (is === 'duzenle') { duzenle = true; ciz(); return; }
    if (is === 'vazgec') { duzenle = false; secim = {}; ciz(); return; }
    if (is === 'cik') {
      sor.innerHTML = '<div class="uye-sor" role="alert" data-ud-emin><p>Rehberden çıkınca eviniz ve telefonunuz silinir. Çıkmak istiyor musunuz?</p>' +
        '<button type="button" class="btn" data-ud="cik-evet">Evet, çık</button><button type="button" class="btn btn-light" data-ud="vazgec">Vazgeç</button></div>';
      return;
    }
    b.disabled = true;
    function olmadi(t) { b.disabled = false; mesaj = ''; var p = sor.querySelector('.m-err'); if (!p) { p = document.createElement('p'); p.className = 'm-err'; p.setAttribute('role', 'alert'); sor.appendChild(p); } p.textContent = t; }
    (is === 'oy' ? rpc('uye_oy_ver', { oylama: +b.getAttribute('data-id'), secenek: secim[b.getAttribute('data-id')] }) : rpc('uye_rehber_cik')).then(function (r) {
      if (cevap(r, is === 'oy' ? 'Oyunuz alındı.' : 'Rehberden çıktınız. Bilgileriniz silindi.')) return;
      if (r && r.veri) { mesaj = r.hata === 'verildi' ? 'Bu oylamada daha önce oy vermişsiniz.' : 'Bu oylama bitmiş.'; ciz(); } else olmadi('Kaydedilemedi. Lütfen tekrar deneyin.');
    }).catch(function (er) { olmadi(H.hata(er)); });
  });
  window.CD_UYE = { ac: ac };
})();
