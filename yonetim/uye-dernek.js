/* Çeşnigir-Der · yönetim paneli: Aidat, Oylama ve Köy Rehberi (Üyeler sekmesinin alt sekmeleri: #/uye/aidat, /oylama, /rehber)
   - Aidat: dönem açılınca açık hesapların hepsi "ödenmedi" listesine girer; ödeyene dokunulur. Üye yalnız kendi durumunu görür.
   - Oylama: oylar gizlidir, veritabanında yalnız toplam sayı durur; panel de kimin neyi seçtiğini göremez.
   - Köy rehberi: üye kendisi katılır (açık rıza); panel yalnız görür ve isteyeni çıkarır.
   Veritabanı: araclar/supabase-uye-dernek.sql (yetki: forum_yetki). Her işlem güncel durumu döndürür, ikinci istek gerekmez.
   Üye tarafı: uye.js. duzen.js, Üyeler sayfası çizilince CD_UYE_PANEL.ac() çağırır. */
(function () {
  'use strict';
  var C = window.CD, esc = C.esc, P = window.CD_PANEL;
  if (!P) return;
  var V = null, acik = {};   // acik: açık duran dönem kutuları (yeniden çizince kapanmasın)
  function $(id) { return document.getElementById(id); }
  function para(n) { return n == null ? '' : Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺'; }
  // "1.850,50" / "1850.5" / "1.850" -> sayı; boşsa null; geçersizse NaN
  function paraOku(s) {
    s = String(s || '').replace(/\s|₺|tl/gi, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = Number(s);
    return isFinite(n) && n > 0 && n < 1e8 ? Math.round(n * 100) / 100 : NaN;
  }
  function dug(is, id, renk, ic, yazi, uye) {
    return '<button type="button" class="ed-btn' + (renk ? ' ' + renk : '') + '" data-ud-is="' + is + '" data-id="' + id + '"' + (uye ? ' data-uye-id="' + uye + '"' : '') + '>' + (ic ? P.icon(ic) : '') + yazi + '</button>';
  }

  function donemHtml(d) {
    var od = d.kisiler.filter(function (k) { return k.odeme_tarihi; }).length, n = d.kisiler.length;
    return '<details class="ed-m-item" data-donem="' + d.id + '"' + (acik[d.id] ? ' open' : '') + '><summary><b>' + esc(d.ad) + '</b>' + (d.tutar != null ? ' · ' + para(d.tutar) : '') +
      '<span class="ed-uye-et' + (od < n ? ' red' : '') + '">' + od + ' / ' + n + ' ödedi</span></summary>' +
      (d.son_gun ? '<p class="small muted" style="margin:8px 0 0">Son gün: ' + C.longDate(d.son_gun) + '</p>' : '') +
      '<div class="ud-liste">' + d.kisiler.map(function (k) {
        return '<div class="ud-sat"><span><b>' + esc(k.ad) + '</b><small>' + (k.odeme_tarihi ? 'Ödedi · ' + C.longDate(k.odeme_tarihi) : 'Ödemedi') + '</small></span>' +
          (k.odeme_tarihi ? dug('odenmedi', d.id, '', '', 'Geri al', k.id) : dug('odendi', d.id, 'green', 'check', 'Ödedi', k.id) + dug('cikar', d.id, '', '', 'Muaf', k.id)) + '</div>';
      }).join('') + '</div>' +
      (d.disarida.length ? '<p class="small" style="margin:14px 0 0"><b>Bu listede olmayanlar</b> (muaf ya da sonradan üye olan):</p><div class="ud-liste">' + d.disarida.map(function (k) {
        return '<div class="ud-sat"><span><b>' + esc(k.ad) + '</b></span>' + dug('ekle', d.id, '', 'plus', 'Listeye ekle', k.id) + '</div>';
      }).join('') + '</div>' : '') +
      '<div class="ed-bar">' + (od < n ? dug('hepsi_odendi', d.id, 'green', 'check', 'Kalanların hepsi ödedi') : '') + dug('sil', d.id, 'red', 'trash', 'Bu aidatı sil') + '</div></details>';
  }
  function oylamaHtml(o) {
    var top = o.secenekler.reduce(function (t, s) { return t + s.oy; }, 0);
    return '<div class="ed-m-item"><div class="ed-m-head"><b>' + esc(o.soru) + '</b><span class="ed-uye-et' + (o.acik ? ' yesil' : '') + '">' + (o.acik ? 'Sürüyor' : 'Bitti') + '</span></div>' +
      (o.aciklama ? '<div class="ed-m-text">' + esc(o.aciklama) + '</div>' : '') +
      '<p class="small muted" style="margin:4px 0 10px">' + top + ' oy (şu an ' + V.uye_sayisi + ' açık üyelik)' + (o.bitis ? ' · Son gün: ' + C.longDate(o.bitis) : '') + '</p>' +
      '<ul class="ud-sonuc">' + o.secenekler.map(function (s) {
        var y = top ? Math.round(s.oy * 100 / top) : 0;
        return '<li><span>' + esc(s.metin) + '</span><b>' + s.oy + ' oy · %' + y + '</b><i style="width:' + y + '%"></i></li>';
      }).join('') + '</ul><p class="small muted">' + (o.sonuc_goster ? (o.acik ? 'Bitince sonucu üyeler de görecek.' : 'Sonucu üyeler de görüyor.') : 'Sonucu yalnız yönetim görüyor.') + '</p>' +
      '<div class="ed-bar">' + (o.acik ? dug('bitir', o.id, 'green', 'check', 'Oylamayı bitir') : '') +
      (o.sonuc_goster ? dug('sonuc_kapat', o.id, '', 'x', 'Sonucu üyelerden gizle') : dug('sonuc_ac', o.id, '', 'eye', 'Sonucu üyelere göster')) + dug('oysil', o.id, 'red', 'trash', 'Sil') + '</div></div>';
  }
  function secAlan(n) { return '<input name="sec" maxlength="100" autocomplete="off" aria-label="' + n + '. seçenek" placeholder="' + n + '. seçenek">'; }
  function html() {
    return '<div class="ed-m-pend" id="udpAidat"><h2>Aidat</h2><p class="small muted">Aidatı bir kez açın: bütün üyeler "ödemedi" olarak listeye girer, ödeyene dokunursunuz. Her üye yalnız kendi durumunu görür.</p>' +
      V.donemler.map(donemHtml).join('') +
      '<details class="ed-m-item" data-ud-yeni="aidat"' + (V.donemler.length ? '' : ' open') + '><summary><b>Yeni aidat aç</b></summary><form class="m-form" data-udp="aidat" novalidate style="margin-top:12px">' +
      '<label class="m-l">Adı<input name="ad" maxlength="60" autocomplete="off" placeholder="Örnek: 2027 yılı aidatı"></label>' +
      '<label class="m-l">Tutarı (₺, isteğe bağlı)<input name="tutar" inputmode="decimal" maxlength="14" autocomplete="off" placeholder="Örnek: 500"></label>' +
      '<label class="m-l">Son ödeme günü (isteğe bağlı)<input name="son" type="date"></label>' +
      '<p class="m-err" role="alert" hidden></p><button type="submit" class="btn">' + P.icon('plus') + 'Aidatı aç</button></form></details></div>' +

      '<div class="ed-m-pend" id="udpOylama" style="margin-top:22px"><h2>Oylama</h2><p class="small muted">Her üye bir kez oy verir. Oylar gizlidir: kimin neyi seçtiğini siz de göremezsiniz.</p>' +
      V.oylamalar.map(oylamaHtml).join('') +
      '<details class="ed-m-item" data-ud-yeni="oylama"' + (V.oylamalar.length ? '' : ' open') + '><summary><b>Yeni oylama aç</b></summary><form class="m-form" data-udp="oylama" novalidate style="margin-top:12px">' +
      '<label class="m-l">Soru<input name="soru" maxlength="200" autocomplete="off" placeholder="Örnek: Köy pikniği haziranda olsun mu?"></label>' +
      '<label class="m-l">Açıklama (isteğe bağlı)<textarea name="aciklama" rows="2" maxlength="1000"></textarea></label>' +
      '<div class="m-l">Seçenekler<div class="ud-secler"><input name="sec" maxlength="100" autocomplete="off" aria-label="1. seçenek" value="Evet"><input name="sec" maxlength="100" autocomplete="off" aria-label="2. seçenek" value="Hayır"></div>' +
      '<button type="button" class="ed-btn" data-ud-is="secekle">' + P.icon('plus') + 'Seçenek ekle</button></div>' +
      '<label class="m-l">Son oy günü (isteğe bağlı)<input name="bitis" type="date" min="' + C.todayIso() + '"><span class="i-yardim">Boş bırakırsanız siz bitirene kadar sürer.</span></label>' +
      '<label class="onay-l"><input type="checkbox" name="goster" value="1" checked><span>Oylama bitince sonucu üyeler de görsün</span></label>' +
      '<p class="m-err" role="alert" hidden></p><button type="submit" class="btn">' + P.icon('plus') + 'Oylamayı aç</button></form></details></div>' +

      '<div class="ed-m-pend" id="udpRehber" style="margin-top:22px"><h2>Köy rehberi (' + V.rehber.length + ')</h2><p class="small muted">Üyeler kendi sayfalarından, açık rıza vererek katılır. Buradan yalnız çıkarabilirsiniz.</p>' +
      (V.rehber.length ? '<div class="ud-liste">' + V.rehber.map(function (k) {
        return '<div class="ud-sat"><span><b>' + esc(k.ad) + '</b><small>' + esc([k.ev, k.telefon].filter(Boolean).join(' · ') || 'Yalnız adı') + '</small></span>' + dug('rehber', 0, '', 'x', 'Çıkar', k.id) + '</div>';
      }).join('') + '</div>' : '<p>Henüz kimse katılmadı.</p>') + '</div>';
  }
  function ciz() {
    var h = $('uyeDernekP'); if (!h || !V) return;
    h.innerHTML = html();
    // her alt sekmede yalnız kendi kutusu kalır (data-bolum: aidat, oylama, rehber)
    var b = h.getAttribute('data-bolum');
    [].slice.call(h.children).forEach(function (k) { if (k.id.toLowerCase() !== 'udp' + b) k.remove(); });
  }
  function ac() {
    ciz();   // son bilgi hemen görünür, yenisi gelince üstüne çizilir
    P.mRpc('dernek_yonetim', {}).then(function (v) { V = v; ciz(); }).catch(function (er) {
      var h = $('uyeDernekP'); if (!h) return;
      h.innerHTML = '<div class="ed-m-pend"><h2>Aidat, oylama ve köy rehberi</h2><p class="m-err">' + esc(er && er.status === 404 ? 'Bu bölümün veritabanı henüz kurulmadı (araclar/supabase-uye-dernek.sql).' : P.errText(er)) + '</p></div>';
    });
  }
  function gonder(fn, body, yazi, hata) {
    P.busy('Kaydediliyor…');
    return P.mRpc(fn, body).then(function (v) { P.busy(false); V = v; ciz(); P.toast(yazi, ''); })
      .catch(function (er) { P.busy(false); if (hata) hata(P.errText(er)); else P.dialog('Yapılamadı', P.errText(er), 'Tamam', { single: true }); });
  }

  document.addEventListener('toggle', function (e) {
    var id = e.target.getAttribute && e.target.getAttribute('data-donem'); if (id) acik[id] = e.target.open;
  }, true);
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-udp]'); if (!f || !V) return;
    e.preventDefault();
    var err = f.querySelector('.m-err');
    function hata(t, n) { err.textContent = t; err.hidden = false; if (n) f.elements[n].focus(); }
    if (f.getAttribute('data-udp') === 'aidat') {
      var ad = f.elements.ad.value.trim(), t = paraOku(f.elements.tutar.value);
      if (ad.length < 2) return hata('Lütfen aidatın adını yazın. Örnek: 2027 yılı aidatı', 'ad');
      if (t !== t) return hata('Tutar anlaşılmadı. Yalnız sayı yazın. Örnek: 500', 'tutar');
      if (V.donemler.some(function (d) { return d.ad.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'); })) return hata('Bu adla bir aidat zaten açık.', 'ad');
      if (!V.uye_sayisi) return hata('Önce Üyeler sekmesinden üye ekleyin. Henüz açık üyelik yok.');
      gonder('aidat_donem_ekle', { ad: ad, tutar: t, son_gun: f.elements.son.value || null }, 'Aidat açıldı', hata);
      return;
    }
    var soru = f.elements.soru.value.trim(), sec = [].map.call(f.querySelectorAll('[name=sec]'), function (i) { return i.value.trim(); }).filter(Boolean), bit = f.elements.bitis.value;
    if (soru.length < 3) return hata('Lütfen soruyu yazın.', 'soru');
    if (sec.length < 2) return hata('En az iki seçenek yazın.');
    if (sec.some(function (s, i) { return sec.indexOf(s) !== i; })) return hata('Aynı seçenek iki kez yazılmış.');
    if (bit && bit < C.todayIso()) return hata('Son gün geçmişte olamaz.', 'bitis');
    P.dialog('Oylama açılsın mı?', soru + '\n\n• ' + sec.join('\n• ') + '\n\nAçıldıktan sonra soru ve seçenekler değiştirilemez.', 'Evet, aç').then(function (ok) {
      if (ok) gonder('oylama_ekle', { soru: soru, aciklama: f.elements.aciklama.value.trim(), secenekler: sec, bitis: bit || null, sonuc_goster: f.elements.goster.checked }, 'Oylama açıldı', hata);
    });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ud-is]'); if (!b || !V) return;
    e.preventDefault(); e.stopPropagation();
    var is = b.getAttribute('data-ud-is'), id = +b.getAttribute('data-id'), uye = b.getAttribute('data-uye-id');
    if (is === 'secekle') {
      var k = b.parentNode.querySelector('.ud-secler'), n = k.children.length + 1;
      k.insertAdjacentHTML('beforeend', secAlan(n)); k.lastChild.focus(); if (n >= 8) b.hidden = true;
      return;
    }
    var d = V.donemler.filter(function (x) { return x.id === id; })[0], kalan = d ? d.kisiler.filter(function (x) { return !x.odeme_tarihi; }).length : 0;
    var soru = is === 'hepsi_odendi' ? P.dialog('Hepsi ödedi mi?', kalan + ' üye bugünün tarihiyle "ödedi" olarak işaretlenecek.', 'Evet, işaretle') :
      is === 'sil' ? P.dialog('Aidat silinsin mi?', '"' + d.ad + '" ve kimin ödediği bilgisi silinecek. Geri alınamaz.', 'Evet, sil', { danger: true }) :
      is === 'odenmedi' ? P.dialog('Ödeme geri alınsın mı?', 'Üye yeniden "ödemedi" görünecek, ödeme tarihi silinecek.', 'Evet, geri al') :
      is === 'bitir' ? P.dialog('Oylama bitsin mi?', 'Artık oy verilemez ve yeniden açılamaz.', 'Evet, bitir') :
      is === 'oysil' ? P.dialog('Oylama silinsin mi?', 'Oylama ve sonucu silinecek. Geri alınamaz.', 'Evet, sil', { danger: true }) :
      is === 'rehber' ? P.dialog('Rehberden çıkarılsın mı?', 'Ev ve telefon bilgisi silinir. Üye isterse yeniden katılabilir.', 'Evet, çıkar', { danger: true }) : Promise.resolve(true);
    soru.then(function (ok) {
      if (!ok) return;
      if (is === 'rehber') gonder('rehber_cikar', { uye: uye }, 'Rehberden çıkarıldı');
      else if (/^(bitir|sonuc_ac|sonuc_kapat|oysil)$/.test(is)) gonder('oylama_islem', { kayit: id, islem: is === 'oysil' ? 'sil' : is }, is === 'oysil' ? 'Silindi' : 'Kaydedildi');
      else gonder('aidat_islem', { donem: id, islem: is, uye: uye }, is === 'odendi' ? 'Ödedi olarak işaretlendi' : is === 'sil' ? 'Silindi' : 'Kaydedildi');
    });
  }, true);
  window.CD_UYE_PANEL = { ac: ac };
})();
