/* Çeşnigir-Der · yönetim paneli. Sayfalar sekmelere bölünmüştür (yonetim/sekmeler.js); listeleri app.js, ziyaretçi sitesindeki gibi çizer.
   Her duyurunun, etkinliğin, ilanın ve fotoğrafın yanında "Düzenle" ve "Sil" düğmeleri,
   her bölümün başında "Yeni ekle" düğmesi vardır. Değişiklikler doğrudan GitHub'daki site dosyalarına (data/*.json) kaydedilir
   ve sayfada hemen görünür; ziyaretçilere 1-2 dakika içinde yansır.

   Giriş: GitHub erişim anahtarı. Anahtar iki yerde durur:
   1) adres çubuğunda (giriş bağlantısı: https://cesnigirder.org/yonetim/?k=ANAHTAR). Bağlantıya dokunan, ana ekrana ya da yer imine
      ekleyen her seferinde kendiliğinden girer; tarayıcı belleği silinse bile.
   2) tarayıcı belleğinde (localStorage). iPhone Safari bu belleği bir hafta girilmeyen sitelerde, gizli sekmede ya da
      WhatsApp/Facebook içinden açılan tarayıcıda kapanınca siler: eskiden anahtarın her girişte yeniden istenmesinin sebebi buydu.
   app.js bu dosyadan sonra yüklenir ve window.CD_EDIT üzerinden buraya bağlanır. */
(function () {
  'use strict';
  var C = window.CD, esc = C.esc;
  var REPO = 'sguven/cesnigir-der', BRANCH = 'main';
  var API = 'https://api.github.com/repos/' + REPO;
  var RAW = 'https://raw.githubusercontent.com/' + REPO + '/' + BRANCH + '/';
  var KEY = 'cesnigir_yonetim_anahtar';
  window.CD_BASE = '../';

  var site = null;          // app.js'in verdiği arayüz: data(), set(), route(), evRow(), eid(), iid(), pid()
  var fresh = {};           // bu oturumda yüklenen fotoğraflar: yol -> önizleme (GitHub'a ulaşana kadar da görünsün)
  var authBad = false;

  /* ---------------- bölümler ---------------- */
  var ORNEK = {
    'Vefat': ['Örnek: Ahmet YILMAZ Hakk\'ın rahmetine kavuşmuştur', 'Örnek: Cenazesi yarın öğle namazını müteakip köy camiinden kaldırılacaktır. Merhuma Allah\'tan rahmet, ailesine başsağlığı dileriz.'],
    'Düğün': ['Örnek: Ali ile Ayşe evleniyor', 'Örnek: Düğünümüz 12 Temmuz Cumartesi günü köy meydanında yapılacaktır. Tüm köylülerimiz davetlidir.'],
    'Nişan': ['Örnek: Mehmet ile Zeynep nişanlanıyor', 'Nişanın yeri, günü ve saati…'],
    'Mevlit': ['Örnek: Merhum Hasan Kaya için mevlit', 'Örnek: Cuma günü ikindi namazından sonra köy camiinde okunacaktır.'],
    'Toplantı': ['Örnek: Dernek genel kurul toplantısı', 'Toplantının yeri, saati ve konuşulacak konular…'],
    'Duyuru': ['Örnek: Köy yolu bakım çalışması', 'Duyurunun ayrıntıları…'],
    'Haber': ['Haberin başlığı', 'Haberin kısa özeti…'],
    'Tarihten': ['Örnek: Köprümüzün 1852 onarımı', 'Ne oldu, ne zaman oldu, nereden biliyoruz? Kaynağını aşağıya yazın.']
  };

  var COLS = {
    duyurular: {
      file: 'data/duyurular.json', one: 'duyuru', edit: 'Duyuruyu Düzenle', big: 'Bu duyuruyu düzenle', addLabel: 'Yeni Duyuru Ekle', page: 'duyuru', list: 'duyurular',
      fields: [
        { name: 'tur', label: 'Ne duyuruyorsunuz?', type: 'choice', opts: C.DUYURU_TURLERI, required: true, def: 'Duyuru' },
        { name: 'tarih', label: 'Tarih', type: 'date', required: true, def: 'today' },
        { name: 'baslik', label: 'Başlık', type: 'text', required: true },
        { name: 'metin', label: 'Açıklama', type: 'textarea' },
        { name: 'foto', label: 'Fotoğraf', type: 'photo', help: 'İsterseniz bir fotoğraf ekleyin.' },
        // Düğün ve nişan duyurusu takvime de girer (Serhat, 8 Aralık 2026: panelde ayrı "Etkinlik ekle" kalmadı; takvime duyurudan eklenir).
        // Yalnız bu türler seçilince görünür; gün doldurulursa duyuru Etkinlikler takviminde de çıkar (app.js ilanEtkinlikleri).
        { name: 'gun', label: 'Düğün / nişan günü', type: 'date', sadece: ['Düğün', 'Nişan'], help: 'Doldurursanız bu gün Etkinlikler takviminde de görünür.' },
        { name: 'saat', label: 'Saat', type: 'text', sadece: ['Düğün', 'Nişan'], placeholder: 'Örnek: 14:00 veya ikindiden sonra' },
        { name: 'yer', label: 'Yer', type: 'text', sadece: ['Düğün', 'Nişan'], placeholder: 'Örnek: Köy meydanı' },
        // Hazır ilan formları (Vefat, Toplantı, Mevlit; Serhat, 2 Aralık 2026): bu türler seçilince başlık, açıklama ve fotoğraf
        // yerine o türün kısa formu görünür; alanlar ortak.js ILAN_ALANLARI'ndan gelir (aşağıda eklenir). Bilgiler duyurunun "ilan" alanına yazılır.
        { name: 'sabit', label: 'Listenin en üstünde sabit dursun mu?', type: 'choice', opts: ['Hayır', 'Evet'], def: 'Hayır' },
        { name: 'olay_tarihi', label: 'Olayın tarihi (Tarihten yazıları için)', type: 'text', extra: true, placeholder: 'Örnek: 26 Aralık 1919' },
        { name: 'kaynak', label: 'Haberin kaynağı', type: 'text', extra: true, placeholder: 'Örnek: Kırıkkale Haber' },
        { name: 'link', label: 'Haberin internet adresi', type: 'url', extra: true, placeholder: 'https://…' }
      ]
    },
    etkinlikler: {
      file: 'data/etkinlikler.json', one: 'etkinlik', edit: 'Etkinliği Düzenle', big: 'Bu etkinliği düzenle', addLabel: 'Yeni Etkinlik Ekle', page: 'etkinlik', list: 'etkinlikler',
      fields: [
        { name: 'tur', label: 'Ne olacak?', type: 'choice', opts: C.ETKINLIK_TURLERI, required: true, def: 'Düğün' },
        { name: 'tarih', label: 'Hangi gün?', type: 'date', required: true, def: 'today' },
        { name: 'ad', label: 'Kimin / neyin?', type: 'text', required: true, placeholder: 'Örnek: Ali ile Ayşe\'nin düğünü' },
        { name: 'saat', label: 'Saat', type: 'text', placeholder: 'Örnek: 14:00 veya ikindiden sonra' },
        { name: 'yer', label: 'Yer', type: 'text', placeholder: 'Örnek: Köy meydanı' },
        { name: 'foto', label: 'Fotoğraf', type: 'photo', help: 'İsterseniz bir fotoğraf ekleyin (davetiye, afiş ya da bir resim).' }
      ]
    },
    pazar: {
      file: 'data/pazar.json', one: 'ilan', edit: 'İlanı Düzenle', big: 'Bu ilanı düzenle', addLabel: 'Yeni Market İlanı Ekle', page: 'ilan', list: 'pazar', autoDate: true,
      fields: [
        { name: 'tur', label: 'İlan türü', type: 'choice', opts: C.PAZAR_TURLERI, required: true, def: 'Satılık' },
        { name: 'baslik', label: 'Ne satılıyor / aranıyor?', type: 'text', required: true, placeholder: 'Örnek: Köy yumurtası' },
        { name: 'fiyat', label: 'Fiyat (TL)', type: 'text', inputmode: 'numeric', placeholder: 'Örnek: 150', help: 'Fiyat yoksa boş bırakın.' },
        { name: 'aciklama', label: 'Açıklama', type: 'textarea' },
        { name: 'kisi', label: 'İlan sahibi', type: 'text', placeholder: 'Örnek: Ahmet Yılmaz' },
        { name: 'telefon', label: 'Telefon', type: 'tel', placeholder: '0555 123 45 67', help: 'Sitede "Ara" ve "WhatsApp" düğmesi olarak görünür.' },
        { name: 'foto', label: 'Fotoğraf', type: 'photo' }
      ]
    },
    rehber: {
      file: 'data/rehber.json', one: 'işletme', edit: 'İşletmeyi Düzenle', big: 'Bu kaydı düzenle', addLabel: 'Esnaf Rehberine İşletme Ekle', page: 'isletme', list: 'rehber', autoDate: true,
      fields: [
        { name: 'tur', label: 'İşletmenin türü', type: 'choice', opts: C.REHBER_TURLERI, required: true, def: '' },
        { name: 'baslik', label: 'İşletmenin adı', type: 'text', required: true, placeholder: 'Örnek: Köprü Lokantası' },
        { name: 'aciklama', label: 'Ne iş yapıyor?', type: 'textarea' },
        { name: 'adres', label: 'Adres', type: 'text', placeholder: 'Örnek: Sanayi Sitesi 3. Sokak No: 12, Keskin' },
        { name: 'kisi', label: 'Yetkili', type: 'text', placeholder: 'Örnek: Ahmet Yılmaz' },
        { name: 'telefon', label: 'Telefon', type: 'tel', placeholder: '0555 123 45 67', help: 'Sitede "Ara" ve "WhatsApp" düğmesi olarak görünür.' },
        { name: 'link', label: 'Web sitesi ya da Instagram', type: 'text', placeholder: 'https://instagram.com/…', help: 'Yoksa boş bırakın. Adresin başında https:// olmalı.' },
        { name: 'anahtar', label: 'Arama kelimeleri (sitede görünmez)', type: 'textarea', placeholder: 'Örnek: tesisat, priz, avize, kablo',
          help: 'Müşterinin aramada yazabileceği kelimeler, virgülle. Boş bırakabilirsiniz: site, işin türüne göre kelimeleri kendisi ekler (aşağıda görünür).' },
        { name: 'foto', label: 'Kartvizit ya da dükkân fotoğrafı', type: 'photo' }
      ]
    },
    // Video siteye yüklenmez: YouTube (ya da Instagram, Facebook) bağlantısı yazılır. Fotoğraflar sayfasının "Videolar" sekmesinde görünür.
    videolar: {
      file: 'data/videolar.json', one: 'video', edit: 'Videoyu Düzenle', big: 'Bu videoyu düzenle', addLabel: 'Yeni Video Ekle', page: null, list: 'fotograflar/video', autoDate: true,
      fields: [
        { name: 'link', label: 'Videonun bağlantısı ya da Facebook "Yerleştir" kodu', type: 'text', video: true, required: true, placeholder: 'https://youtu.be/… ya da <iframe …>',
          help: 'YouTube\'da videoyu açın, "Paylaş"a dokunun, "Kopyala" deyin ve buraya yapıştırın. Facebook videosu için: videonun "…" menüsünden "Yerleştir"e dokunun, kodu kopyalayıp buraya yapıştırın; video sitede oynar.' },
        { name: 'baslik', label: 'Videonun adı', type: 'text', required: true, placeholder: 'Örnek: 2026 köy hayrından görüntüler' },
        { name: 'aciklama', label: 'Açıklama', type: 'textarea', help: 'İsterseniz boş bırakın.' },
        { name: 'foto', label: 'Kapak fotoğrafı', type: 'photo', help: 'YouTube videosunda gerekmez, resmi kendiliğinden gelir. Instagram ya da Facebook videosu için bir fotoğraf ekleyebilirsiniz.' }
      ]
    }
  };
  // hazır ilan alanları duyuru formuna eklenir (alan adı: i_<tür>_<anahtar>, ör. i_vefat_ad)
  (function () {
    var f = COLS.duyurular.fields, at = f.findIndex(function (x) { return x.name === 'sabit'; });
    Object.keys(C.ILAN_ALANLARI).forEach(function (tur) {
      C.ILAN_ALANLARI[tur].forEach(function (a) {
        f.splice(at++, 0, Object.assign({}, a, { name: 'i_' + C.slug(tur) + '_' + a.key, ilan: tur }));
      });
    });
  })();

  // Dernek bilgileri parça parça düzenlenir: sitede hangi kutunun yanındaki "Düzenle"ye dokunulduysa yalnız o kutunun bilgileri açılır
  var DERNEK = {
    kisiler: { title: 'Dernek Bilgileri', help: 'Başkan ve yardımcısı Hakkımızda sayfasında yalnız adlarıyla görünür.', fields: [
      { name: 'baskan', label: 'Dernek başkanı', type: 'text', placeholder: 'Ad Soyad' },
      { name: 'telefon', label: 'Başkanın telefonu', type: 'tel', placeholder: '0555 123 45 67' },
      { name: 'baskan2', label: 'Başkan yardımcısı', type: 'text', placeholder: 'Ad Soyad', help: 'Yoksa boş bırakın.' },
      { name: 'telefon2', label: 'Başkan yardımcısının telefonu', type: 'tel', placeholder: '0555 123 45 67' },
      { name: 'whatsapp', label: 'WhatsApp numarası', type: 'tel', help: 'Telefonla aynıysa boş bırakın.' },
      { name: 'eposta', label: 'E-posta', type: 'email' },
      { name: 'instagram', label: 'Instagram adresi', type: 'text', placeholder: 'instagram.com/cesnigirder', help: 'Sayfanın altında ve Hakkımızda\'da görünür. Yoksa boş bırakın.' },
      { name: 'facebook', label: 'Facebook adresi', type: 'text', placeholder: 'https://www.facebook.com/…', help: 'Sayfanın altında ve Hakkımızda\'da görünür. Yoksa boş bırakın.' },
      { name: 'adres', label: 'Adres', type: 'text' }
    ] },
    hakkimizda: { title: 'Hakkımızda Yazısı', help: 'Paragrafları boş bir satırla ayırın.', fields: [
      { name: 'hakkimizda', label: 'Hakkımızda yazısı', type: 'textarea', tall: true }
    ] },
    kurullar: { title: 'Dernek Kurulları', help: 'Her satıra bir isim yazın. Görevi varsa isimden sonra tire koyup yazın (Ahmet Yılmaz - Sayman). Boş bırakılan kurul sitede görünmez.', fields: [
      { name: 'yonetim_kurulu', label: 'Yönetim kurulu', type: 'textarea', placeholder: 'Ahmet Yılmaz - Başkan\nMehmet Demir - Sayman\nAli Kaya' },
      { name: 'denetim_kurulu', label: 'Denetim kurulu', type: 'textarea', placeholder: 'Hasan Çelik\nVeli Şahin\nOsman Kurt' }
    ] },
    kasa: { title: 'Kasa Durumu', help: 'Hakkımızda sayfasında görünür. Hepsini boş bırakırsanız kutu görünmez.', fields: [
      { name: 'kasa_donem', label: 'Hangi ay?', type: 'text', placeholder: 'Örnek: Kasım 2026' },
      { name: 'gelir', label: 'Bu ayki gelir (TL)', type: 'text', inputmode: 'numeric' },
      { name: 'gider', label: 'Bu ayki gider (TL)', type: 'text', inputmode: 'numeric' },
      { name: 'kasa', label: 'Kasadaki para (TL)', type: 'text', inputmode: 'numeric' }
    ] },
    canli: { title: 'Köyden Canlı Görüntü', help: 'Ana sayfanın sağ üstündeki küçük video. Adresi boş bırakırsanız görünmez.', fields: [
      { name: 'canli_yayin', label: 'YouTube canlı yayın adresi', type: 'url', placeholder: 'https://www.youtube.com/live/…' },
      { name: 'canli_not', label: 'Canlı yayın notu', type: 'text', placeholder: 'Örnek: Yakında',
        help: 'Yayın henüz başlamadıysa "Yakında" yazın: başlığın yanında görünür, CANLI etiketi kalkar. Yayın başlayınca boş bırakın.' }
    ] }
  };

  /* ---------------- küçük yardımcılar ---------------- */
  var ICONS = {
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4V8Z"/><circle cx="12" cy="13" r="3.5"/>',
    warn: '<path d="M12 3 2 21h20L12 3Z"/><path d="M12 10v5M12 18h.01"/>',
    news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2V5Z"/><path d="M17 9h3v8a2 2 0 0 1-2 2"/><path d="M8 9h5M8 13h5M8 16h3"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    shop: '<path d="M4 10 5.5 4h13L20 10"/><path d="M4 10a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/>',
    bag: '<path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    photo: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    out: '<path d="M10 4H5v16h5"/><path d="m15 8 4 4-4 4M19 12H9"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    pin: '<path d="M9 3h6l-1 6 4 3v2H6v-2l4-3-1-6Z"/><path d="M12 14v7"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3V9Z"/>',
    box: '<path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4"/>',
    left: '<path d="m15 5-7 7 7 7"/>',
    copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/>',
    fb: '<path fill="currentColor" stroke="none" d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.3-1.5 1.6-1.5h1.7V4.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.3H7.7V14h2.7v8h3.1Z"/>',
    ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.2 6.8h.01"/>'
  };
  function icon(n) {
    return '<svg class="ed-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  }
  function $(id) { return document.getElementById(id); }
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }

  /* ---------------- giriş anahtarı ---------------- */
  function param(n) { try { return new URLSearchParams(location.search).get(n) || ''; } catch (e) { return ''; } }
  function cleanKey(k) { return String(k || '').replace(/\s+/g, ''); }   // WhatsApp'tan kopyalarken araya giren boşluk ve satır sonları
  function urlKey() { return cleanKey(param('k')); }
  /* Her yöneticinin kendi bağlantısı olabilir: …/yonetim/?k=ANAHTAR&ad=Sedat. Ad, GitHub'daki değişiklik kaydına yazılır
     ("Panel (Sedat): duyuru eklendi"), böylece kimin neyi değiştirdiği görünür. */
  var AD = 'cesnigir_yonetim_ad';
  function who() {
    var a = param('ad').trim();
    if (a) { try { localStorage.setItem(AD, a); } catch (e) { /* yok say */ } return a; }
    try { return localStorage.getItem(AD) || ''; } catch (e) { return ''; }
  }
  var memKey = '';
  function storedKey() { try { return localStorage.getItem(KEY) || memKey; } catch (e) { return memKey; } }
  function getKey() { return urlKey() || storedKey(); }
  function storeKey(k) { memKey = k; try { if (k) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); } catch (e) { /* bellekte kalır */ } }
  // Anahtar adres çubuğuna yazılır: bu sayfa ana ekrana ya da yer imine eklenince anahtar da onunla gider
  function keyInUrl(k) {
    var a = who();
    try { history.replaceState(null, '', location.pathname + (k ? '?k=' + encodeURIComponent(k) + (a ? '&ad=' + encodeURIComponent(a) : '') : '') + location.hash); } catch (e) { /* yok say */ }
  }

  /* ---------------- GitHub ---------------- */
  function api(method, path, body, key) {
    return fetch(API + path, {
      method: method,
      cache: 'no-store',
      headers: {
        'Authorization': 'Bearer ' + (key || getKey()),
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json'
      },
      body: body ? JSON.stringify(body) : undefined
    }).catch(function () { throw { status: 'net' }; }).then(function (r) {
      if (!r.ok) throw { status: r.status };
      return r.json();
    });
  }
  function b64ToText(b64) {
    var bin = atob(String(b64).replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }
  function bytesToB64(bytes) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function textToB64(t) { return bytesToB64(new TextEncoder().encode(t)); }
  function getJson(file) {
    return api('GET', '/contents/' + file + '?ref=' + BRANCH).then(function (r) {
      var data;
      try { data = JSON.parse(b64ToText(r.content)); } catch (e) { data = null; }
      return { sha: r.sha, data: data };
    }).catch(function (e) {
      if (e && e.status === 404) return { sha: null, data: null };
      throw e;
    });
  }
  function putFile(path, b64, sha, message) {
    var a = who();
    var body = { message: a ? message.replace(/^Panel: /, 'Panel (' + a + '): ') : message, content: b64, branch: BRANCH };
    if (sha) body.sha = sha;
    return api('PUT', '/contents/' + path, body);
  }
  // Dosyayı taze okuyup değiştirir; çakışmada bir kez daha dener. Kaydedilen yeni içerikle döner.
  function updateJson(file, change, message, tries) {
    tries = tries == null ? 2 : tries;
    var next;
    return getJson(file).then(function (f) {
      next = change(f.data);
      return putFile(file, textToB64(JSON.stringify(next, null, 2) + '\n'), f.sha, message);
    }).then(function () { return next; }).catch(function (e) {
      if ((e.status === 409 || e.status === 422) && tries > 0) return updateJson(file, change, message, tries - 1);
      throw e;
    });
  }
  function errText(e) {
    var s = e && e.status;
    if (s === 401) return 'Giriş kodunun süresi dolmuş ya da kod silinmiş. Lütfen yeni giriş kodunu girin.';
    if (s === 403 || s === 404) return 'Bu giriş kodunun siteyi değiştirme izni yok. Site yöneticisine haber verin.';
    if (s === 409 || s === 422) return 'Aynı anda başka bir değişiklik yapıldı. Lütfen tekrar deneyin.';
    if (s === 'net') return 'İnternet bağlantısı yok gibi görünüyor. Bağlantınızı kontrol edip tekrar deneyin.';
    if (s === 'photo') return 'Bu fotoğraf açılamadı. Başka bir fotoğraf deneyin.';
    if (s === 'gone') return 'Bu kayıt bu arada başka bir yerden değiştirilmiş ya da silinmiş. Sayfa yenilendi, lütfen tekrar deneyin.';
    return 'Bir sorun çıktı, kaydedilemedi. Biraz sonra tekrar deneyin.';
  }

  /* ---------------- app.js ile bağlantı ---------------- */
  function pub(name, fb) {
    return fetch('../data/' + name + '.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { return fb; });
  }
  // Düzenleme modunda içerik GitHub'dan taze okunur (yayındaki site 1-2 dakika geriden gelir)
  function load(name, fb) {
    if (!getKey() || name === 'resmi-gunler') return pub(name, fb);
    return getJson('data/' + name + '.json').then(function (f) { return f.data == null ? fb : f.data; })
      .catch(function (e) { if (e && e.status === 401) authBad = true; return pub(name, fb); });
  }
  function img(p) {
    p = String(p == null ? '' : p).trim();
    if (!p) return '';
    if (fresh[p]) return fresh[p];
    if (/^https?:\/\//i.test(p)) return C.imgSrc(p, '');
    // yeni yüklenen fotoğraf yayındaki siteye birkaç dakika sonra ulaşır; o zamana kadar doğrudan GitHub'dan gösterilir
    if (/^\/?images\/yuklenen\//.test(p)) return C.imgSrc(p, RAW);
    return C.imgSrc(p, '../');
  }
  function rerender() { E.keep = true; try { site.route(); } finally { E.keep = false; } }
  function refresh(col) {
    var file = col === 'galeri' ? 'data/galeri.json' : col === 'dernek' ? 'data/dernek.json' : COLS[col].file;
    return getJson(file).then(function (f) { site.set(col, f.data); rerender(); }).catch(function () { /* yok say */ });
  }
  function flash(col, ix) {
    var t = document.querySelector('#icerik [data-ek="' + col + '"][data-ix="' + ix + '"]');
    if (!t) return;
    var box = t.closest('.ed-wrap') || t;
    box.classList.add('ed-flash');
    var r = box.getBoundingClientRect();
    if (r.top < 90 || r.bottom > window.innerHeight - 90) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(function () { box.classList.remove('ed-flash'); }, 2600);
  }

  /* ---------------- sayfaya düğmeleri yerleştir ---------------- */
  function itemBar(col, ix, big) {
    var c = COLS[col];
    return el('<div class="ed-bar' + (big ? ' big' : '') + '">' +
      '<button type="button" class="ed-btn" data-act="edit" data-col="' + col + '" data-ix="' + ix + '">' + icon('edit') + (big ? c.big : 'Düzenle') + '</button>' +
      '<button type="button" class="ed-btn red" data-act="del" data-col="' + col + '" data-ix="' + ix + '">' + icon('trash') + 'Sil</button>' +
      (col === 'duyurular' && fbGrup() && !C.ileriTarihli(site.data()[col][ix] || {}) ?
        '<button type="button" class="ed-btn ed-fb" data-act="fbgrup" data-ix="' + ix + '">' + icon('fb') + 'Facebook grubu</button>' : '') +
      (col === 'duyurular' && igOlur(site.data()[col][ix]) ?
        '<button type="button" class="ed-btn ed-ig" data-act="ig" data-ix="' + ix + '">' + icon('ig') + (igYalnizHikaye(site.data()[col][ix]) ? 'Instagram hikâye' : 'Instagram') + '</button>' : '') + '</div>');
  }
  // Etkinlikler için ayrı "ekle" yok (Serhat, 8 Aralık 2026): takvime düğün, nişan, toplantı ve mevlit duyurudan girer;
  // ziyaretçilerin gönderdiği etkinlikler onayla takvime eklenir, mevcut etkinlikler Düzenle/Sil ile değişir.
  var ADD = { duyurular: 'Yeni duyuru ekle', pazar: 'Yeni market ilanı ekle', rehber: 'Yeni işletme ekle', galeri: 'Fotoğraf ekle', videolar: 'Video ekle' };
  var DERNEK_ADD = { kasa: 'Kasa durumu ekle', kurullar: 'Yönetim ve denetim kurulu ekle', canli: 'Canlı görüntü ekle' };

  /* Sekmelerin (yonetim/sekmeler.js) kendi sayfalarındaki kutu yerleri: Masa'da "ozet", Gelen > Onay'da "haber" ve "pend",
     Masa > Ziyaretçiler'de "trafik". Kutular farklı zamanlarda yüklendiği için yerleri baştan ayrılır; o sayfa açık değilse null döner. */
  function slot(name) { return document.querySelector('#icerik [data-slot="' + name + '"]'); }
  function pendSay() {
    if (!mPend) return null;
    return mPend.konular.length + mPend.cevaplar.length + mPend.yorumlar.length + mPend.ilanlar.length + mPend.rehber.length + mPend.fotolar.length + mPend.etkinlikler.length + mPend.videolar.length + mPend.duzeltmeler.length;
  }
  function ozetCiz() {
    if (window.CD_SEKME) window.CD_SEKME.sayi({
      onay: (pendSay() || 0) + (ho ? ho.length : 0),
      mesajlar: (msj ? msjYeni() : 0) + (mPend ? mPend.uyeMesaj + mPend.uyeSikayet : 0)
    });
    var bos = $('edOnayBos'); if (bos) bos.hidden = !(mPend && ho && !pendSay() && !ho.length);
    if (curPage() !== '' || !getKey() || !site) return;
    var s = slot('ozet'); if (!s) return;
    var n = pendSay(), m = msj ? msjYeni() : 0, ad = who();
    var onay = n == null ? '<div class="ed-oz-durum">' + icon('check') + '<span>Onay bekleyenler yükleniyor…</span></div>' :
      n ? '<a href="#/onay" class="ed-oz-durum kirmizi">' + icon('warn') + '<span><b>' + n + '</b> kayıt onayınızı bekliyor</span><em>Göster ›</em></a>' :
      '<div class="ed-oz-durum yesil">' + icon('check') + '<span>Onay bekleyen yok</span></div>';
    var hn = ho ? ho.length : 0;
    var haber = hn ? '<a href="#/onay" class="ed-oz-durum kirmizi">' + icon('news') + '<span><b>' + hn + '</b> bölge haberi onayınızı bekliyor</span><em>Göster ›</em></a>' : '';
    var mesaj = m ? '<a href="#/mesajlar" class="ed-oz-durum kirmizi">' + icon('mail') + '<span><b>' + m + '</b> yeni mesaj var</span><em>Oku ›</em></a>' : '';
    var um = mPend ? mPend.uyeMesaj : 0, us = mPend ? mPend.uyeSikayet : 0;   // üyelerden gelen mesajlar ve şikâyetler: Gelen > Mesajlar
    if (um) mesaj += '<a href="#/mesajlar" class="ed-oz-durum kirmizi">' + icon('mail') + '<span>Üyelerden <b>' + um + '</b> yeni mesaj var</span><em>Oku ›</em></a>';
    if (us) mesaj += '<a href="#/mesajlar" class="ed-oz-durum kirmizi">' + icon('warn') + '<span>Üyelerden <b>' + us + '</b> şikâyet var</span><em>Bak ›</em></a>';
    s.className = 'container'; s.style.paddingTop = '18px';
    s.innerHTML = '<div class="ed-oz"><h2>' + (ad ? 'Hoş geldiniz, ' + esc(ad) : 'Yönetim masası') + '</h2>' + haber + onay + mesaj +
      '<div class="ed-oz-hizli">' +
      '<button type="button" data-act="add" data-col="duyurular">' + icon('news') + '<span>Duyuru ekle</span></button>' +
      '<button type="button" data-act="add" data-col="galeri">' + icon('photo') + '<span>Fotoğraf ekle</span></button>' +
      '<button type="button" data-act="add" data-col="videolar">' + icon('video') + '<span>Video ekle</span></button>' +
      '<button type="button" data-act="add" data-col="rehber">' + icon('shop') + '<span>Esnaf ekle</span></button>' +
      '<a href="#/bildirim">' + icon('bell') + '<span>Bildirim gönder</span></a></div></div>';
  }
  function after(page) {
    var main = $('icerik');
    if (window.CD_SEKME) window.CD_SEKME.ac(page);
    if (page === '') ozetCiz();
    main.querySelectorAll('[data-ek]').forEach(function (t) {
      var col = t.getAttribute('data-ek'), ix = +t.getAttribute('data-ix');
      if (!COLS[col]) return;
      if (t.tagName === 'A') {                       // duyuru kartı bir bağlantı: düğmeler kartın hemen altına
        var w = el('<div class="ed-wrap"></div>');
        t.parentNode.insertBefore(w, t); w.appendChild(t); w.appendChild(itemBar(col, ix));
      } else if (t.classList.contains('article')) {  // ayrıntı sayfası: üstte büyük düğmeler
        t.insertBefore(itemBar(col, ix, true), t.firstChild);
      } else if (t.classList.contains('ev')) {
        (t.querySelector('.ev-info') || t).appendChild(itemBar(col, ix));
      } else {
        (t.querySelector('.box-pad') || t).appendChild(itemBar(col, ix));
      }
    });
    main.querySelectorAll('[data-ed="galeri"]').forEach(function (g) {
      g.querySelectorAll('[data-gal]').forEach(function (b) {
        var w = el('<div class="ed-gal"></div>');
        b.parentNode.insertBefore(w, b); w.appendChild(b);
        w.appendChild(el('<button type="button" class="ed-gdel" data-act="gdel" data-gi="' + b.getAttribute('data-gal') + '" aria-label="Bu fotoğrafı sil">' + icon('trash') + 'Sil</button>'));
        // Fotoğraflar sayfasında: fotoğrafı öteki bölüme taşı (Köyümüzden <-> Derneğimizden)
        if (g.hasAttribute('data-gk')) {
          var oteki = g.getAttribute('data-gk') === 'dernek' ? 'koy' : 'dernek';
          w.appendChild(el('<button type="button" class="ed-gkat" data-act="gkat" data-gi="' + b.getAttribute('data-gal') + '" data-kat="' + oteki + '">' +
            (oteki === 'koy' ? 'Köyümüze taşı' : 'Derneğimize taşı') + '</button>'));
        }
      });
      g.insertBefore(el('<button type="button" class="ed-gadd" data-act="add" data-col="galeri">' + icon('plus') + '<span>Fotoğraf ekle</span></button>'), g.firstChild);
    });
    main.querySelectorAll('[data-ed^="ekle:"]').forEach(function (t) {
      var col = t.getAttribute('data-ed').slice(5);
      if (col === 'etkinlikler') {   // takvime duyurudan eklenir: düğme duyuru formunu açar 
        if (t.classList.contains('sec-head')) return;
        t.insertBefore(el('<p class="ed-takvim-not">' + icon('cal') + '<span>Takvime eklemek için <b>duyuru</b> girin: düğün, nişan, toplantı ve mevlit duyuruları günüyle birlikte takvimde de görünür. ' +
          '<button type="button" class="ed-add sm" data-act="add" data-col="duyurular">' + icon('plus') + 'Duyuru ekle</button></span></p>'), t.firstChild);
        return;
      }
      if (col === 'galeri' && t.classList.contains('container') && t.querySelector('[data-ed="galeri"]')) return;   // ızgaranın içinde zaten var
      var b = '<button type="button" class="ed-add" data-act="add" data-col="' + col + '">' + icon('plus') + esc(ADD[col]) + '</button>';
      if (t.classList.contains('sec-head')) t.appendChild(el(b.replace('ed-add', 'ed-add sm')));
      else t.insertBefore(el(b), t.firstChild);
    });
    main.querySelectorAll('[data-ed^="dernek:"]').forEach(function (t) {
      var g = t.getAttribute('data-ed').slice(7);
      if (!t.children.length) { t.appendChild(el('<button type="button" class="ed-add" data-act="dernek" data-g="' + g + '">' + icon('plus') + esc(DERNEK_ADD[g] || 'Ekle') + '</button>')); return; }
      var b = el('<button type="button" class="ed-btn ed-corner" data-act="dernek" data-g="' + g + '">' + icon('edit') + 'Düzenle</button>');
      if (g === 'canli') { var lab = t.querySelector('.live-label'); if (lab) { b.className = 'ed-btn ed-inline'; lab.appendChild(b); } return; }
      t.classList.add('ed-rel');
      if (t.classList.contains('sec-head')) { b.className = 'ed-add sm'; b.innerHTML = icon('edit') + 'Kurulları düzenle'; t.appendChild(b); return; }
      t.appendChild(b);
    });
    siraDugmeleri(page, main);
    if (page === 'etkinlikler') pastEvents(main);
    mAdmin(page);
    hoAdmin(page);
    msjAdmin(page);
    uyeAdmin(page);
    if (page === 'bildirim') bilYukle();
    kahveAdmin(page);
    if (window.CD_ARSIV) window.CD_ARSIV.after(page);   // Dernek Arşivi: yonetim/arsiv.js
    if (window.CD_TRAFIK) window.CD_TRAFIK.after(page);   // Ziyaretçi trafiği kutusu (Masa > Ziyaretçiler): yonetim/trafik.js
  }

  /* Sıra değiştirme (Serhat, 8 Aralık 2026): Fotoğraflar, Videolar, Market ilanları ve Esnaf Rehberi'nde her kaydın yanında
     büyük ▲ ▼ (fotoğraflarda ◀ ▶) düğmeleri. Kayıt, sayfada hemen yanındaki kayıtla yer değiştirir; sıra data/*.json dizisindeki
     sıradır ve sitede de öyle görünür. Yeni eklenen kayıt yine en başa gelir. Duyurular ve etkinlikler tarihe göre sıralandığı için
     bunlarda yoktur (duyuruda "en üstte sabit dursun" seçeneği var). Düğmeler yalnız bütün listenin göründüğü sayfalarda çıkar. */
  var SIRA = {
    pazar: { file: 'data/pazar.json', sayfa: 'pazar' },
    rehber: { file: 'data/rehber.json', sayfa: 'rehber' },
    videolar: { file: 'data/videolar.json', sayfa: 'fotograflar' },
    galeri: { file: 'data/galeri.json', sayfa: 'fotograflar' }
  };
  function siraDugmeleri(page, main) {
    ['pazar', 'rehber', 'videolar'].forEach(function (col) {
      if (SIRA[col].sayfa !== page) return;
      main.querySelectorAll('.cards, .vids').forEach(function (kap) {
        var els = [].slice.call(kap.children).filter(function (t) { return t.getAttribute('data-ek') === col; });
        if (els.length < 2) return;
        els.forEach(function (t, n) {
          var bar = t.querySelector('.ed-bar'); if (!bar) return;
          var ix = t.getAttribute('data-ix'), d = site.data()[col];
          // Esnaf Rehberi'nde fotoğrafsız kayıtlar her zaman sonda durur: fotoğraflı ile fotoğrafsız kayıt yer değiştirmez
          var komsu = function (m) {
            var o = els[m]; if (!o) return null;
            if (col === 'rehber' && !img((d[+ix] || {}).foto) !== !img((d[+o.getAttribute('data-ix')] || {}).foto)) return null;
            return o.getAttribute('data-ix');
          };
          bar.insertBefore(siraBtn(col, ix, komsu(n - 1), 'yukari'), bar.firstChild);
          bar.insertBefore(siraBtn(col, ix, komsu(n + 1), 'asagi'), bar.children[1]);
        });
      });
    });
    if (page === 'fotograflar') main.querySelectorAll('[data-ed="galeri"][data-gk]').forEach(function (g) {
      var ws = [].slice.call(g.querySelectorAll('.ed-gal'));
      if (ws.length < 2) return;
      ws.forEach(function (w, n) {
        var gi = w.querySelector('[data-gal]').getAttribute('data-gal');
        var on = ws[n - 1] && ws[n - 1].querySelector('[data-gal]').getAttribute('data-gal');
        var son = ws[n + 1] && ws[n + 1].querySelector('[data-gal]').getAttribute('data-gal');
        var kutu = el('<div class="ed-sira-g"></div>');
        kutu.appendChild(siraBtn('galeri', gi, on, 'yukari'));
        kutu.appendChild(siraBtn('galeri', gi, son, 'asagi'));
        w.insertBefore(kutu, w.children[1]);
      });
    });
  }
  function siraBtn(col, ix, to, yon) {
    var gal = col === 'galeri', yukari = yon === 'yukari';
    var ok = gal ? (yukari ? '◀' : '▶') : (yukari ? '▲' : '▼');
    var ad = gal ? (yukari ? 'Öne al' : 'Geriye al') : (yukari ? 'Yukarı' : 'Aşağı');
    return el('<button type="button" class="ed-btn ed-sira"' + (to == null ? ' disabled' : ' data-act="sira" data-col="' + col + '" data-ix="' + ix + '" data-to="' + to + '"') +
      ' aria-label="' + ad + ' taşı" title="' + ad + '"><b aria-hidden="true">' + ok + '</b><span>' + ad + '</span></button>');
  }
  // iki kaydın dizideki yerini değiştirir (kayıtlar dosyada içerikleriyle bulunur: bu arada başka bir değişiklik olduysa da doğru kayıt taşınır)
  function siraDegis(col, ix, to) {
    var d = site.data()[col], a = d[ix], b = d[to];
    if (!a || !b || a === b) return;
    var oa = JSON.stringify(a), ob = JSON.stringify(b), ad = a.baslik || a.aciklama || (col === 'galeri' ? 'fotoğraf' : '');
    busy('Yeri değiştiriliyor…');
    updateJson(SIRA[col].file, function (data) {
      var list = C.arr(data), i = list.findIndex(function (x) { return JSON.stringify(x) === oa; }), j = list.findIndex(function (x) { return JSON.stringify(x) === ob; });
      if (i < 0 || j < 0) throw { status: 'gone' };
      var t = list[i]; list[i] = list[j]; list[j] = t;
      return list;
    }, 'Panel: sıra değişti – ' + String(ad).slice(0, 60)).then(function (list) {
      busy(false);
      site.set(col, list);
      rerender();
      var yeni = site.data()[col].indexOf(site.data()[col].filter(function (x) { return JSON.stringify(x) === oa; })[0]);
      if (col === 'galeri') {
        var g = document.querySelector('#icerik [data-gal="' + yeni + '"]'), w = g && g.closest('.ed-gal');
        if (w) { w.classList.add('ed-flash'); w.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(function () { w.classList.remove('ed-flash'); }, 2600); }
      } else flash(col, yeni);
      toast('Yeri değişti', 'Sitede 1-2 dakika içinde bu sırayla görünür.');
    }).catch(function (e) { busy(false); fail('Yeri değiştirilemedi', e).then(function (r) { if (r === 'gone') refresh(col); }); });
  }

  // Geçmiş etkinlikler sitede görünmez; düzenleme modunda sayfanın sonunda listelenir (düzeltmek ya da silmek için)
  function pastEvents(main) {
    var d = site.data(), today = C.todayIso(), past = [];
    d.etkinlikler.forEach(function (e, ix) {
      var iso = C.normIso(e.tarih);
      if (iso && iso < today) past.push({ iso: iso, ad: e.ad, tur: e.tur, saat: e.saat, yer: e.yer, foto: e.foto, id: site.eid(e), koy: true, ix: ix });
    });
    if (!past.length) return;
    past.sort(function (a, b) { return a.iso < b.iso ? 1 : -1; });
    var box = el('<details class="ed-past"><summary>Geçmiş etkinlikler (' + past.length + ') · yalnız sizin gördüğünüz liste</summary><div class="box"></div></details>');
    box.querySelector('.box').innerHTML = past.map(site.evRow).join('');
    var c = main.querySelector('.section .container'); if (c) c.appendChild(box);
    box.querySelectorAll('[data-ek]').forEach(function (t) { (t.querySelector('.ev-info') || t).appendChild(itemBar('etkinlikler', +t.getAttribute('data-ix'))); });
  }

  /* ---------------- Sizden Gelenler ve yorumlar: onay ----------------
     Ziyaretçilerin yazıları, cevapları ve haber/etkinlik/fotoğraf yorumları onaya düşer. Hepsi Gelen > Onay sekmesinde
     "Onay bekleyenler" kutusunda "Onayla" / "Sil" düğmeleriyle görünür; "Gelen" sekmesinde sayısı yazar.
     Bölüm sayfalarında yalnız "… kayıt onayınızı bekliyor" satırı çıkar; her kaydın kendi sayfasında da o kayda gelenler görünür.
     Yayındaki yazılarda "En üste sabitle" ve "Sil", cevaplarda ve yorumlarda "Sil" vardır.
     Yetki: giriş anahtarı veritabanına gönderilir, veritabanı GitHub'a sorar (araclar/supabase-meydan.sql: forum_yetki). */
  var mPend = null, mPendT = 0, mPendP = null;
  function mRpc(fn, body) { body.anahtar = getKey(); return C.sb('/rpc/' + fn, { method: 'POST', body: body }); }
  function mPendLoad(force) {
    if (!force && mPend && Date.now() - mPendT < 15000) return Promise.resolve(mPend);
    if (mPendP) return mPendP;
    mPendP = mRpc('forum_bekleyenler', {}).then(function (r) {
      mPend = { konular: C.arr(r && r.konular), cevaplar: C.arr(r && r.cevaplar), yorumlar: C.arr(r && r.yorumlar), ilanlar: C.arr(r && r.ilanlar), rehber: C.arr(r && r.rehber), fotolar: C.arr(r && r.fotolar), etkinlikler: C.arr(r && r.etkinlikler), videolar: C.arr(r && r.videolar), duzeltmeler: C.arr(r && r.duzeltmeler), uyeMesaj: +(r && r.uye_mesaj) || 0, uyeSikayet: +(r && r.uye_sikayet) || 0 }; mPendT = Date.now(); mBadge(); return mPend;
    }).then(function (x) { mPendP = null; return x; }, function (e) { mPendP = null; throw e; });
    return mPendP;
  }
  function mBadge() {
    ozetCiz();   // sekmelerdeki sayılar da oradan güncellenir
  }
  var Y_TUR = { duyuru: ['Haber yorumu', 'duyuru'], etkinlik: ['Etkinlik yorumu', 'etkinlik'], foto: ['Fotoğraf yorumu', 'foto'] };
  var F_KAT = { koy: 'Köyümüzden Fotoğraflar', dernek: 'Derneğimizden Fotoğraflar' };
  // Yönetim notu (ozel.yonetim_notu): bekleyen kaydın en üstünde kırmızı uyarı; **böyle** yazılan yer kalın ve altı çizili çıkar
  function mNot(n) {
    return n ? '<div class="ed-m-not" role="note"><b>Yönetim notu</b>' + esc(n).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>') + '</div>' : '';
  }
  function mPendItem(x, tur, link) {
    if (tur === 'foto') {   // ziyaretçinin gönderdiği fotoğraflar: yönetici bölümü onaylamadan önce değiştirebilir
      var n = C.fotolar(x).length;
      return '<div class="ed-m-item">' +
        '<div class="news-meta"><span class="badge">Fotoğraf · ' + n + ' fotoğraf</span><span>' + esc(C.zaman(x.created_at)) + '</span></div>' +
        '<p class="ed-m-by"><b>' + esc(x.ad) + '</b></p>' +
        (x.aciklama ? '<div class="ed-m-text">' + esc(x.aciklama) + '</div>' : '') + C.fotolarHtml(x) +
        '<div class="ed-field" style="margin-top:10px"><span class="ed-label">Hangi bölüme?</span><div class="ed-choices ed-choices-2" role="radiogroup">' + ['koy', 'dernek'].map(function (k) {
          return '<label class="ed-choice"><input type="radio" name="fk' + x.id + '" value="' + k + '"' + ((x.kategori === 'dernek' ? 'dernek' : 'koy') === k ? ' checked' : '') + '><span>' + F_KAT[k] + '</span></label>';
        }).join('') + '</div></div>' +
        '<div class="ed-bar"><button type="button" class="ed-btn green" data-fm="onayla" data-tur="foto" data-id="' + x.id + '">' + icon('check') + 'Onayla, yayınla</button>' +
        '<button type="button" class="ed-btn red" data-fm="sil" data-tur="foto" data-id="' + x.id + '">' + icon('trash') + 'Sil</button></div></div>';
    }
    if (tur === 'video') {   // ziyaretçinin gönderdiği video bağlantısı: yönetici adını düzeltip onaylayabilir
      var vid = C.ytId(x.link), vl = C.linkUrl(x.link);
      return '<div class="ed-m-item">' +
        '<div class="news-meta"><span class="badge">Video</span><span>' + esc(C.zaman(x.created_at)) + '</span></div>' +
        (vid ? '<a href="' + esc(vl) + '" target="_blank" rel="noopener noreferrer" style="display:block;max-width:320px;margin:0 0 8px"><img src="https://i.ytimg.com/vi/' + esc(vid) + '/mqdefault.jpg" alt="" style="width:100%;border-radius:6px"></a>' : '') +
        '<p class="small" style="margin:0 0 6px"><a href="' + esc(vl) + '" target="_blank" rel="noopener noreferrer" style="word-break:break-all">' + esc(x.link) + '</a> <span class="muted">(dokunup izleyebilirsiniz)</span></p>' +
        '<label class="ed-field" style="display:block;margin:0 0 6px"><span class="ed-label">Videonun adı</span><input type="text" name="va' + x.id + '" value="' + esc(x.baslik) + '" maxlength="120"></label>' +
        (x.aciklama ? '<div class="ed-m-text">' + esc(x.aciklama) + '</div>' : '') +
        '<p class="ed-m-by">Gönderen: <b>' + esc(x.ad) + '</b></p>' +
        '<div class="ed-bar"><button type="button" class="ed-btn green" data-fm="onayla" data-tur="video" data-id="' + x.id + '">' + icon('check') + 'Onayla, yayınla</button>' +
        '<button type="button" class="ed-btn red" data-fm="sil" data-tur="video" data-id="' + x.id + '">' + icon('trash') + 'Sil</button></div></div>';
    }
    if (tur === 'etkinlik') {   // ziyaretçinin bildirdiği düğün, nişan, mevlit…: telefon yalnız burada görünür, sitede yayınlanmaz
      var et = C.telHref(x.telefon), gun = C.longDate(x.tarih, true), ne = [x.saat, x.yer].filter(Boolean).join(' · ');
      return '<div class="ed-m-item">' +
        '<div class="news-meta"><span class="badge">Etkinlik · ' + esc(x.tur === 'Etkinlik' ? 'Diğer' : x.tur) + '</span><span>' + esc(C.zaman(x.created_at)) + '</span></div>' +
        '<h3>' + esc(x.baslik) + '</h3>' +
        '<p style="margin:0 0 4px"><b>' + esc(gun) + '</b>' + (ne ? ' · ' + esc(ne) : '') + '</p>' +
        '<p class="ed-m-by">Gönderen: <b>' + esc(x.ad) + '</b> · ' + (et ? '<a href="tel:' + esc(et) + '">' + esc(x.telefon) + '</a>' : esc(x.telefon)) +
        ' <span class="small muted">(telefon sitede yayınlanmaz)</span></p>' + C.fotolarHtml(x) +
        '<div class="ed-bar"><button type="button" class="ed-btn green" data-fm="onayla" data-tur="etkinlik" data-id="' + x.id + '">' + icon('check') + 'Onayla, takvime ekle</button>' +
        '<button type="button" class="ed-btn red" data-fm="sil" data-tur="etkinlik" data-id="' + x.id + '">' + icon('trash') + 'Sil</button></div></div>';
    }
    if (tur === 'ilan' || tur === 'rehber') {
      var tel = C.telHref(x.telefon), web = C.linkUrl(x.link);
      return '<div class="ed-m-item">' +
        '<div class="news-meta"><span class="badge">' + esc((tur === 'ilan' ? 'Market · ' : 'Esnaf Rehberi · ') + x.tur) + '</span><span>' + esc(C.zaman(x.created_at)) + '</span></div>' +
        '<h3>' + esc(x.baslik) + (x.fiyat ? ' · ' + esc(x.fiyat) + ' ₺' : '') + '</h3>' +
        '<p class="ed-m-by"><b>' + esc(x.ad) + '</b> · ' + (tel ? '<a href="tel:' + esc(tel) + '">' + esc(x.telefon) + '</a>' : esc(x.telefon)) + '</p>' +
        (x.aciklama ? '<div class="ed-m-text">' + esc(x.aciklama) + '</div>' : '') +
        (x.adres ? '<p class="small muted" style="margin:0 0 4px">Adres: ' + esc(x.adres) + '</p>' : '') +
        (web ? '<p class="small" style="margin:0 0 4px"><a href="' + esc(web) + '" target="_blank" rel="noopener noreferrer">' + esc(web) + '</a></p>' : '') + C.fotolarHtml(x) +
        '<div class="ed-bar"><button type="button" class="ed-btn green" data-fm="onayla" data-tur="' + tur + '" data-id="' + x.id + '">' + icon('check') + 'Onayla, yayınla</button>' +
        '<button type="button" class="ed-btn red" data-fm="sil" data-tur="' + tur + '" data-id="' + x.id + '">' + icon('trash') + 'Sil</button></div></div>';
    }
    var yt = tur === 'yorum' ? Y_TUR[x.hedef_tur] || ['Yorum', ''] : null;
    var where = tur === 'konu' ? '' : tur === 'cevap' ? (x.konu_baslik ? 'Sizden Gelenler: "' + x.konu_baslik + '" yazısına cevap' : '') : (x.hedef_baslik ? '"' + x.hedef_baslik + '"' : '');
    var href = tur === 'cevap' ? '#/konu/' + x.konu_id : yt && yt[1] ? '#/' + yt[1] + '/' + encodeURIComponent(x.hedef) : '';
    return '<div class="ed-m-item">' + mNot(x.notu) +
      '<div class="news-meta"><span class="badge">' + esc(tur === 'konu' ? 'Sizden Gelenler · ' + x.kategori : tur === 'cevap' ? 'Sizden Gelenler · Cevap' : yt[0]) + '</span><span>' + esc(C.zaman(x.created_at)) + '</span></div>' +
      (tur === 'konu' ? '<h3>' + esc(x.baslik) + '</h3>' : where ? '<p class="small muted" style="margin:0 0 6px">' + esc(where) +
        (link && href ? ' · <a href="' + href + '">Sayfasını aç</a>' : '') + '</p>' : '') +
      '<p class="ed-m-by"><b>' + esc(x.ad) + '</b>' + (x.uye ? '<span class="ed-uye-et">Üye</span>' : '') + '</p><div class="ed-m-text">' + esc(x.metin) + '</div>' + C.fotolarHtml(x) +
      '<div class="ed-bar"><button type="button" class="ed-btn green" data-fm="onayla" data-tur="' + tur + '" data-id="' + x.id + '">' + icon('check') + 'Onayla, yayınla</button>' +
      '<button type="button" class="ed-btn red" data-fm="sil" data-tur="' + tur + '" data-id="' + x.id + '">' + icon('trash') + 'Sil</button></div></div>';
  }
  /* Üyenin yayındaki yazısında yaptığı düzeltme: onaylanana kadar sitede eski hâli durur. "surum" ekrandaki sürümdür; üye arada yeniden
     düzelttiyse veritabanı onayı geçirmez (araclar/supabase-uye-paylasim.sql: uye_duzeltme_islem). */
  function mDuzeltItem(x) {
    var hal = function (b, m) { return (b ? '<h3>' + esc(b) + '</h3>' : '') + '<div class="ed-m-text">' + esc(m) + '</div>'; };
    var dg = ' data-tur="' + esc(x.tur) + '" data-id="' + (+x.id) + '" data-surum="' + (+x.surum) + '"';
    return '<div class="ed-m-item"><div class="news-meta"><span class="badge">Düzeltme · ' + ({ konu: 'Yazı', cevap: 'Cevap', yorum: 'Yorum' }[x.tur] || '') + '</span><span>' + esc(C.zaman(x.created_at)) + '</span></div>' +
      '<p class="ed-m-by"><b>' + esc(x.ad) + '</b><span class="ed-uye-et">Üye</span></p>' + (x.nereye ? '<p class="small muted" style="margin:0 0 6px">"' + esc(x.nereye) + '"</p>' : '') +
      '<p class="ed-label">Yeni hâli</p>' + hal(x.yeni_baslik, x.yeni_metin) +
      '<details class="ed-duz-eski"><summary>Sitedeki eski hâlini göster</summary>' + hal(x.eski_baslik, x.eski_metin) + '</details>' +
      '<div class="ed-bar"><button type="button" class="ed-btn green" data-ud="onayla"' + dg + '>' + icon('check') + 'Düzeltmeyi onayla</button>' +
      '<button type="button" class="ed-btn red" data-ud="red"' + dg + '>' + icon('x') + 'Kabul etme, eskisi kalsın</button></div></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ud]'); if (!b || !site) return;
    e.preventDefault(); e.stopPropagation();
    var islem = b.getAttribute('data-ud');
    busy('Kaydediliyor…');
    mRpc('uye_duzeltme_islem', { tur: b.getAttribute('data-tur'), kayit: +b.getAttribute('data-id'), surum: +b.getAttribute('data-surum'), islem: islem }).then(function (r) {
      busy(false); mPendT = 0; rerender();
      if (r && r.hata) dialog('Yazı az önce değişti', 'Üye bu düzeltmeyi yeniden değiştirmiş. Yeni hâlini okuyup tekrar karar verin.', 'Tamam', { single: true });
      else toast(islem === 'onayla' ? 'Düzeltme yayınlandı' : 'Eski hâli kaldı', '');
    }).catch(function (er) { busy(false); dialog('Yapılamadı', errText(er), 'Tamam', { single: true }); });
  }, true);
  /* Panelden yazılan yazı, cevap ve yorum: "Çeşnigir-Der Yönetimi" adıyla, onay beklemeden, "Dernek Yönetiminden" etiketiyle yayınlanır
     (araclar/supabase-yonetim-yazisi.sql; etiketi yalnız panelin giriş kodu koyabilir). app.js: mForm bu işlevi görünce ad sormaz. */
  function mYaz(tur, body) {
    return mRpc('forum_yonetim_yaz', { tur: tur, kayit: body }).then(function (id) {
      toast('Yayınlandı', 'Dernek yönetimi adına sitede görünüyor.');
      if (tur === 'konu' && id) location.hash = '#/konu/' + id; else rerender();
    });
  }
  function mAdmin(page) {
    if (!getKey()) return;
    var main = $('icerik');
    main.querySelectorAll('[data-m-konu]:not([data-m-ed])').forEach(function (t) {
      t.setAttribute('data-m-ed', '');
      var id = t.getAttribute('data-m-konu'), pin = t.hasAttribute('data-sabit');
      t.appendChild(el('<div class="ed-bar"><button type="button" class="ed-btn" data-fm="sabitle" data-tur="konu" data-id="' + id + '">' + icon('pin') +
        (pin ? 'Sabitlemeyi kaldır' : 'En üste sabitle') + '</button><button type="button" class="ed-btn red" data-fm="sil" data-tur="konu" data-id="' + id + '">' + icon('trash') + 'Yazıyı sil</button></div>'));
    });
    main.querySelectorAll('[data-m-cevap]:not([data-m-ed])').forEach(function (t) {
      t.setAttribute('data-m-ed', '');
      t.appendChild(el('<div class="ed-bar"><button type="button" class="ed-btn red" data-fm="sil" data-tur="cevap" data-id="' + t.getAttribute('data-m-cevap') + '">' + icon('trash') + 'Cevabı sil</button></div>'));
    });
    main.querySelectorAll('[data-y-id]:not([data-m-ed])').forEach(function (t) {
      t.setAttribute('data-m-ed', '');
      t.appendChild(el('<div class="ed-bar"><button type="button" class="ed-btn red" data-fm="sil" data-tur="yorum" data-id="' + t.getAttribute('data-y-id') + '">' + icon('trash') + 'Yorumu sil</button></div>'));
    });
    var ys = main.querySelector('.y-sec');
    if (page !== 'onay' && page !== 'meydan' && page !== 'konu' && page !== 'pazar' && page !== 'rehber' && page !== 'fotograflar' && page !== 'etkinlikler' && !ys) return;
    mPendLoad().then(function (p) {
      var konu = main.querySelector('[data-m-konu]'), kid = konu ? +konu.getAttribute('data-m-konu') : 0;
      var host = null, konular = [], cevaplar = [], yorumlar = [], ilanlar = [], rehber = [], fotolar = [], etkinlikler = [], videolar = [], duz = [];
      if (page === 'onay') { konular = p.konular; cevaplar = p.cevaplar; yorumlar = p.yorumlar; ilanlar = p.ilanlar; rehber = p.rehber; fotolar = p.fotolar; etkinlikler = p.etkinlikler; videolar = p.videolar; duz = p.duzeltmeler; }
      else if (page === 'etkinlikler') { host = main.querySelector('.section > .container'); etkinlikler = p.etkinlikler; }
      else if (page === 'fotograflar') { host = main.querySelector('.section > .container'); fotolar = p.fotolar; videolar = p.videolar; }
      else if (page === 'rehber') { host = main.querySelector('.section > .container'); rehber = p.rehber; }
      else if (page === 'pazar') { host = main.querySelector('.section > .container'); ilanlar = p.ilanlar; }
      else if (page === 'meydan') { host = main.querySelector('.m-main'); konular = p.konular; cevaplar = p.cevaplar; duz = p.duzeltmeler.filter(function (d) { return d.tur !== 'yorum'; }); }
      else if (page === 'konu') { host = $('mPend'); cevaplar = p.cevaplar.filter(function (c) { return c.konu_id === kid; }); }
      else if (ys) {
        host = ys.querySelector('.y-pend');
        yorumlar = p.yorumlar.filter(function (y) { return y.hedef_tur === ys.getAttribute('data-y') && y.hedef === ys.getAttribute('data-yh'); });
      }
      var n = konular.length + cevaplar.length + yorumlar.length + ilanlar.length + rehber.length + fotolar.length + etkinlikler.length + videolar.length + duz.length, old = $('edMPend'), oldW = $('edMPendWrap');
      if (old) old.remove();
      if (oldW) oldW.remove();
      if (page === 'onay') {
        if (!n) return;
        var sl = slot('pend'); if (!sl) return;
        host = el('<div class="container" id="edMPendWrap" style="padding-top:18px"></div>');
        sl.appendChild(host);
      }
      if (!host || !n) return;
      var home = page === 'onay';
      if (!home && page !== 'konu' && !ys) {   // bölüm sayfasında yalnız haber verilir; onaylanacaklar hep tek yerde: Gelen > Onay
        host.insertBefore(el('<a href="#/onay" id="edMPend" class="ed-oz-durum kirmizi">' + icon('warn') + '<span>Bu bölümde <b>' + n + '</b> kayıt onayınızı bekliyor</span><em>Göster ›</em></a>'), host.firstChild);
        return;
      }
      host.insertBefore(el('<div id="edMPend" class="ed-m-pend"><h2>' + (n ? 'Onay bekleyenler (' + n + ')' : 'Onay bekleyen yazı yok') + '</h2>' +
        (n ? '<p class="small muted">Bunları yalnız siz görüyorsunuz. Onaylarsanız sitede görünür; uygun değilse silin.</p>' : '<p class="small muted">Yeni yazı ve cevaplar gelince burada görünecek.</p>') +
        duz.map(mDuzeltItem).join('') +
        etkinlikler.map(function (i) { return mPendItem(i, 'etkinlik', home); }).join('') +
        ilanlar.map(function (i) { return mPendItem(i, 'ilan', home); }).join('') + rehber.map(function (i) { return mPendItem(i, 'rehber', home); }).join('') +
        fotolar.map(function (i) { return mPendItem(i, 'foto', home); }).join('') + videolar.map(function (i) { return mPendItem(i, 'video', home); }).join('') +
        konular.map(function (k) { return mPendItem(k, 'konu', home); }).join('') + cevaplar.map(function (c) { return mPendItem(c, 'cevap', home); }).join('') +
        yorumlar.map(function (y) { return mPendItem(y, 'yorum', home); }).join('') + '</div>'), host.firstChild);
    }).catch(function () {
      var host = page === 'onay' ? slot('pend') : page === 'meydan' ? main.querySelector('.m-main') : null;
      if (host && !$('edMPend')) host.insertBefore(el('<div id="edMPend" class="ed-m-pend"><h2>Onay bekleyenler açılamadı</h2><p class="small muted">İnternet bağlantınızı kontrol edip sayfayı yenileyin. Sorun sürerse site yöneticisine haber verin.</p></div>'), host.firstChild);
    });
  }
  document.addEventListener('meydan:ciz', function (e) { if (site) mAdmin(e.detail && e.detail.sayfa); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fm]');
    if (!b || !site) return;
    e.preventDefault(); e.stopPropagation();
    var islem = b.getAttribute('data-fm'), tur = b.getAttribute('data-tur'), id = +b.getAttribute('data-id');
    var ask = islem !== 'sil' ? Promise.resolve(true) :
      dialog('Silinsin mi?', tur === 'konu' ? 'Bu yazı ve altındaki bütün cevaplar silinecek. Geri alınamaz.' : tur === 'cevap' ? 'Bu cevap silinecek. Geri alınamaz.' : tur === 'ilan' ? 'Bu ilan isteği silinecek, sitede yayınlanmayacak. Geri alınamaz.' : tur === 'rehber' ? 'Bu işletme isteği silinecek, sitede yayınlanmayacak. Geri alınamaz.' : tur === 'foto' ? 'Gönderilen fotoğraflar silinecek, sitede yayınlanmayacak. Geri alınamaz.' : tur === 'etkinlik' ? 'Bu etkinlik isteği silinecek, takvimde yayınlanmayacak. Geri alınamaz.' : tur === 'video' ? 'Bu video isteği silinecek, sitede yayınlanmayacak. Geri alınamaz.' : 'Bu yorum silinecek. Geri alınamaz.', 'Evet, sil', { danger: true });
    ask.then(function (ok) {
      if (!ok) return;
      if ((tur === 'ilan' || tur === 'rehber' || tur === 'etkinlik') && islem === 'onayla') { istekYayinla(id, tur); return; }
      if (tur === 'video' && islem === 'onayla') { var vb = document.querySelector('input[name="va' + id + '"]'); videoYayinla(id, vb ? vb.value.trim() : ''); return; }
      if (tur === 'foto' && islem === 'onayla') { var sec = document.querySelector('input[name="fk' + id + '"]:checked'); fotoYayinla(id, sec ? sec.value : 'koy'); return; }
      busy(islem === 'onayla' ? 'Yayınlanıyor…' : islem === 'sil' ? 'Siliniyor…' : 'Kaydediliyor…');
      mRpc('forum_islem', { tur: tur, kayit: id, islem: islem }).then(function () {
        busy(false);
        toast(islem === 'onayla' ? 'Yayınlandı' : islem === 'sil' ? 'Silindi' : 'Kaydedildi', islem === 'onayla' ? 'Artık sitede herkes görüyor.' : '');
        mPendT = 0;
        if (islem === 'sil' && tur === 'konu' && curPage() === 'konu') location.hash = '#/meydan'; else rerender();
      }).catch(function (er) {
        busy(false);
        dialog('Yapılamadı', er && er.status === 'net' ? errText(er) : er && er.status === 401 ? 'Yetkiniz doğrulanamadı. Giriş bağlantınızla yeniden girin; sorun sürerse site yöneticisine haber verin.' :
          'Bir sorun çıktı. Biraz sonra tekrar deneyin.', 'Tamam', { single: true });
      });
    });
  }, true);

  /* ---------------- Onay bekleyen bölge haberleri ----------------
     Öğlen haber görevi kesin karar veremediği (muallak) haberleri siteye koymaz, data/haber-onay.json'a yazar (Serhat, 8 Aralık 2026:
     "muallakta kaldığın haberleri yönetim panelinde onaya sun, babam onaylarsa yayınlansın"). Bu dosyayı site okumaz; ziyaretçi görmez.
     Gelen > Onay sekmesinde listelenir: kaynak linki, yayın tarihi ve neden onaya sunulduğu yazar.
     "Onayla, yayınla" kaydı data/duyurular.json'un başına ekler (paylaşım sayfasıyla; foto_indir varsa haberin fotoğrafını GitHub Actions indirir),
     "Yayınlama" yalnız listeden siler. Görev 4 günden eski bekleyenleri kendisi temizler. */
  var HO_FILE = 'data/haber-onay.json', HO_IC = ['id', 'neden', 'onaya_sunuldu'];   // yalnız onay listesinde duran alanlar
  var ho = null, hoT = 0, hoP = null;
  function hoLoad(force) {
    if (!getKey()) return Promise.resolve([]);
    if (!force && ho && Date.now() - hoT < 60000) return Promise.resolve(ho);
    if (hoP) return hoP;
    hoP = getJson(HO_FILE).then(function (f) {
      ho = C.arr(f.data).filter(function (x) { return x && x.id && x.baslik; }); hoT = Date.now(); hoP = null; return ho;
    }).catch(function (e) { hoP = null; throw e; });
    return hoP;
  }
  function hoItem(x) {
    var yas = x.tarih ? C.daysBetween(C.normIso(x.tarih), C.todayIso()) : null;
    var link = C.linkUrl(x.link);
    return '<div class="ed-m-item ed-ho" data-ho="' + esc(x.id) + '">' +
      '<div class="news-meta"><span class="badge">' + esc(x.tur || 'Haber') + ' · onay bekliyor</span>' +
      (x.tarih ? '<span>Yayın tarihi: ' + esc(C.longDate(C.normIso(x.tarih))) + (yas > 0 ? ' (' + yas + ' gün önce)' : yas === 0 ? ' (bugün)' : '') + '</span>' : '') + '</div>' +
      '<h3>' + esc(x.baslik) + '</h3>' +
      (x.foto ? '<img class="ed-ho-foto" src="' + esc(img(x.foto)) + '" alt="" loading="lazy">' : '') +
      '<div class="ed-m-text">' + esc(x.metin || '') + '</div>' +
      (x.kaynak || link ? '<p class="small" style="margin:8px 0 0">Kaynak: <b>' + esc(x.kaynak || '') + '</b>' +
        (link ? ' · <a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">Haberi kaynağında oku ›</a>' : '') + '</p>' : '') +
      (x.neden ? '<p class="ed-ho-not">' + icon('warn') + '<span><b>Neden size soruluyor:</b> ' + esc(x.neden) + '</span></p>' : '') +
      '<div class="ed-bar"><button type="button" class="ed-btn green" data-ho-act="onayla" data-id="' + esc(x.id) + '">' + icon('check') + 'Onayla, yayınla</button>' +
      '<button type="button" class="ed-btn red" data-ho-act="sil" data-id="' + esc(x.id) + '">' + icon('trash') + 'Yayınlama</button></div></div>';
  }
  function hoCiz() {
    if (curPage() !== 'onay') return;
    var sl = slot('haber'); if (!sl) return;
    var l = ho || [];
    if (!l.length) { sl.innerHTML = ''; return; }
    sl.innerHTML = '<div class="container" style="padding-top:18px"><div id="edHaberOnay" class="ed-m-pend">' +
      '<h2>Onay bekleyen bölge haberleri (' + l.length + ')</h2>' +
      '<p class="small muted">Bu haberler otomatik taramada bulundu ama kesin karar verilemedi; bunları yalnız siz görüyorsunuz. ' +
      'Kaynağını okuyun: doğru ve köylümüz için önemliyse <b>Onayla, yayınla</b>; değilse <b>Yayınlama</b>. Yayınladıktan sonra her duyuru gibi düzenleyebilirsiniz.</p>' +
      l.map(hoItem).join('') + '</div></div>';
  }
  function hoAdmin(page) {
    if ((page !== '' && page !== 'onay') || !getKey()) return;
    hoLoad().then(function () { hoCiz(); ozetCiz(); }).catch(function () { /* dosya okunamazsa kutu çıkmaz */ });
  }
  function hoBitir(id) {
    return updateJson(HO_FILE, function (data) { return C.arr(data).filter(function (x) { return !x || x.id !== id; }); },
      'Panel: onay bekleyen haber listeden çıkarıldı').then(function (l) { ho = l.filter(function (x) { return x && x.id && x.baslik; }); hoT = Date.now(); });
  }
  function hoYayinla(id) {
    var x = (ho || []).filter(function (i) { return i.id === id; })[0];
    if (!x) return;
    var item = {};
    Object.keys(x).forEach(function (k) { if (HO_IC.indexOf(k) < 0) item[k] = x[k]; });
    item = clean(item);
    var kaldi = false;
    busy('Yayınlanıyor…');
    updateJson(COLS.duyurular.file, function (data) {
      var list = C.arr(data);
      if (item.link && list.some(function (d) { return d && d.link === item.link; })) return list;   // iki kez basılırsa ikinci kopya olmasın
      return [item].concat(list);
    }, 'Panel: onaylanan bölge haberi eklendi – ' + item.baslik).then(function (list) {
      site.set('duyurular', list);
      return writeSharePage('duyurular', item);
    }).then(function () {
      return hoBitir(id).catch(function () { kaldi = true; });
    }).then(function () {
      busy(false);
      rerender();
      if (kaldi) dialog('Haber yayınlandı', 'Haber sitede yayınlandı ama onay listesinden kaldırılamadı. Listede hâlâ görünüyorsa "Yayınlama" düğmesiyle kaldırın; yeniden onaylamayın.', 'Tamam', { single: true });
      else toast('Haber yayınlandı', 'Herkes 1-2 dakika içinde Duyurular sayfasında görecek.');
    }).catch(function (e) {
      busy(false);
      fail('Haber yayınlanamadı', e);
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ho-act]');
    if (!b || !site) return;
    e.preventDefault(); e.stopPropagation();
    var id = b.getAttribute('data-id');
    if (b.getAttribute('data-ho-act') === 'onayla') { hoYayinla(id); return; }
    dialog('Bu haber yayınlanmasın mı?', 'Haber onay listesinden silinecek, sitede yayınlanmayacak. Otomatik tarama bu haberi bir daha önermez.', 'Evet, yayınlanmasın', { danger: true }).then(function (ok) {
      if (!ok) return;
      busy('Siliniyor…');
      hoBitir(id).then(function () { busy(false); rerender(); toast('Haber yayınlanmayacak', ''); })
        .catch(function (er) { busy(false); fail('Silinemedi', er); });
    });
  }, true);

  /* ---------------- Bize Ulaşın: gelen mesajlar ----------------
     Ziyaretçinin Hakkımızda > Bize Ulaşın formuyla gönderdiği mesajlar sitede yayınlanmaz; yalnız burada görünür.
     Gelen > Mesajlar'da liste (en yeni üstte), okunmamışlar "Yeni" işaretli; "Okudum" / "Okunmadı yap" / "Sil".
     "Gelen" sekmesinde ve Masa'da okunmamış mesaj sayısı yazar. Üyelerden gelen mesajlar da aynı sayfada (uyeAdmin).
     Kurulum: araclar/supabase-mesajlar.sql (mesaj_listesi, mesaj_islem). Kurulmamışsa bu bölüm hiç görünmez. */
  var msj = null, msjT = 0, msjP = null, msjYok = false;
  function msjLoad(force) {
    if (msjYok || !getKey()) return Promise.resolve(null);
    if (!force && msj && Date.now() - msjT < 15000) return Promise.resolve(msj);
    if (msjP) return msjP;
    msjP = mRpc('mesaj_listesi', {}).then(function (r) { msj = C.arr(r); msjT = Date.now(); msjBadgeOzet(); return msj; },
      function (e) { if (e && e.status === 404) msjYok = true; return null; })
      .then(function (x) { msjP = null; return x; });
    return msjP;
  }
  function msjYeni() { return msj ? msj.filter(function (m) { return !m.okundu; }).length : 0; }
  function msjBadgeOzet() { ozetCiz(); }
  function msjItem(m) {
    var c = String(m.iletisim || ''), tel = /@/.test(c) ? '' : C.telHref(c);
    var kim = !c ? '<span class="muted">İletişim bilgisi yazmamış</span>' : /@/.test(c) ? '<a href="mailto:' + esc(c) + '">' + esc(c) + '</a>' :
      tel ? '<a href="tel:' + esc(tel) + '">' + esc(c) + '</a>' : esc(c);
    return '<div class="ed-m-item' + (m.okundu ? ' ed-msj-okundu' : '') + '">' +
      '<div class="news-meta">' + (m.okundu ? '<span class="badge" style="background:#E5E1DA;color:#5B5147">Okundu</span>' : '<span class="badge" style="background:#D93025;color:#fff">Yeni</span>') +
      '<span>' + esc(C.zaman(m.created_at)) + '</span></div>' +
      '<p class="ed-m-by"><b>' + esc(m.ad) + '</b> · ' + kim + '</p><div class="ed-m-text">' + esc(m.metin) + '</div>' +
      '<div class="ed-bar">' + (m.okundu ? '<button type="button" class="ed-btn" data-msj="okunmadi" data-id="' + m.id + '">' + icon('mail') + 'Okunmadı yap</button>' :
        '<button type="button" class="ed-btn green" data-msj="okundu" data-id="' + m.id + '">' + icon('check') + 'Okudum</button>') +
      '<button type="button" class="ed-btn red" data-msj="sil" data-id="' + m.id + '">' + icon('trash') + 'Sil</button></div></div>';
  }
  function msjAdmin(page) {
    msjLoad().then(function (list) {
      if (!list || curPage() !== page) return;
      var old = $('edMsj'); if (old) old.remove();
      var n = msjYeni();
      if (page === '') { ozetCiz(); return; }   // Masa'da yalnız sayı
      var host = slot('mesaj'); if (page !== 'mesajlar' || !host) return;
      host.innerHTML = '';
      host.appendChild(el('<div id="edMsj" class="ed-m-pend"><h2>Siteden yazanlar' + (list.length ? ' (' + list.length + (n ? ', ' + n + ' yeni' : '') + ')' : '') + '</h2>' +
        '<p class="small muted">Bunları yalnız siz görüyorsunuz; sitede yayınlanmaz. Okuduğunuz mesajı "Okudum" ile işaretleyin, gerekmeyeni silin.</p>' +
        (list.length ? list.map(msjItem).join('') : '<p style="margin:8px 0 0">Henüz mesaj gelmedi.</p>') + '</div>'));
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-msj]');
    if (!b || !site) return;
    e.preventDefault(); e.stopPropagation();
    var islem = b.getAttribute('data-msj'), id = +b.getAttribute('data-id');
    var ask = islem !== 'sil' ? Promise.resolve(true) : dialog('Mesaj silinsin mi?', 'Bu mesaj silinecek. Geri alınamaz.', 'Evet, sil', { danger: true });
    ask.then(function (ok) {
      if (!ok) return;
      busy(islem === 'sil' ? 'Siliniyor…' : 'Kaydediliyor…');
      mRpc('mesaj_islem', { kayit: id, islem: islem }).then(function () {
        busy(false);
        if (islem === 'sil') { msj = msj.filter(function (m) { return m.id !== id; }); toast('Mesaj silindi', ''); }
        else msj.forEach(function (m) { if (m.id === id) m.okundu = islem === 'okundu'; });
        msjBadgeOzet(); msjAdmin(curPage());
      }).catch(function (er) {
        busy(false);
        dialog('Yapılamadı', er && er.status === 'net' ? errText(er) : 'Bir sorun çıktı. Biraz sonra tekrar deneyin.', 'Tamam', { single: true });
      });
    });
  }, true);

  /* Ziyaretçinin gönderdiği Market ilanını (tur: 'ilan'), Esnaf Rehberi kaydını (tur: 'rehber') ya da etkinliğini (tur: 'etkinlik') yayınlar: fotoğrafları Supabase
     deposundan alıp sitenin deposuna (images/yuklenen/) aktarır, kaydı öteki kayıtlar gibi data/pazar.json ya da data/rehber.json'a yazar
     (ilk fotoğraf kapak, kalanı "fotolar"), paylaşım sayfasını üretir, sonra isteği veritabanından siler.
     Yayınlanan kayıt artık sıradan bir kayıttır: Düzenle / Sil ile değiştirilir. */
  /* Esnaf Rehberi yazım düzeni (13 Ara 2026): kaydederken ve ziyaretçi isteği onaylanırken uygulanır.
     Yalnız tamamı BÜYÜK ya da tamamı küçük yazılmış alanlar düzeltilir; karışık yazılanlara dokunulmaz (ALF gibi kısaltmalar korunur).
     Yetkili adı her zaman "Ad Soyad" biçiminde yazılır. Telefon aynı numara, 05xx… biçiminde saklanır. Rakam geçen parçalara (10/O, 7/24) dokunulmaz. */
  function esnafDuzelt(v) {
    function bosluk(s) { return String(s || '').split('\n').map(function (l) { return l.replace(/[ \t]+/g, ' ').trim(); }).join('\n').trim(); }
    function tekDuze(s) { var u = s.toLocaleUpperCase('tr'), l = s.toLocaleLowerCase('tr'); return u !== l && (s === u || s === l); }
    function baslikYap(s) {
      var ilk = true;
      return s.replace(/[^\s\/(),.:-]+/g, function (w) {
        var bas = ilk; ilk = false;
        if (/\d/.test(w) || w === '&') return w;
        var l = w.toLocaleLowerCase('tr');
        if (!bas && (l === 've' || l === 'ile')) return l;
        return l.charAt(0).toLocaleUpperCase('tr') + l.slice(1);
      });
    }
    function cumleYap(s) {
      return s.toLocaleLowerCase('tr').replace(/(^|[.!?]\s+|\n)(\S)/g, function (m, a, b) { return a + b.toLocaleUpperCase('tr'); });
    }
    ['baslik', 'aciklama', 'adres', 'kisi'].forEach(function (k) { if (v[k]) v[k] = bosluk(v[k]); });
    if (v.baslik && tekDuze(v.baslik)) v.baslik = baslikYap(v.baslik);
    if (v.adres && tekDuze(v.adres)) v.adres = baslikYap(v.adres);
    if (v.aciklama && tekDuze(v.aciklama)) v.aciklama = cumleYap(v.aciklama);
    if (v.kisi) v.kisi = baslikYap(v.kisi);
    // arama kelimeleri: küçük harf, virgülle, tekrarsız (sitede görünmez)
    if (v.anahtar != null) {
      var ak = [];
      String(v.anahtar).split(/[,;\n]+/).forEach(function (w) { w = w.replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr'); if (w && ak.indexOf(w) < 0) ak.push(w); });
      v.anahtar = ak.join(', ');
    }
    if (v.telefon) {
      var t = String(v.telefon).replace(/\D/g, '');
      if (t.length === 12 && t.indexOf('90') === 0) t = '0' + t.slice(2);
      if (t.length === 10 && t.charAt(0) === '5') t = '0' + t;
      if (t.length === 11 && t.charAt(0) === '0') v.telefon = t;
    }
    return v;
  }

  /* Duyuru, ilan ve etkinlik yazım düzeni (25 Ara 2026; "Öğle Namazına müteakip" yazılmış mevlit davetinden sonra).
     Yazının neresinde olursa olsun: "öğle namazına / namazından / namazı müteakip", "öğle müteakip", "mütakip" → "öğle namazını müteakip".
     Saat kutusunda ayrıca büyük harf ve "öğlen namazı", yer kutularında ilk harf ve "Çarşı camii" → "Çarşı Camii" düzeltilir. */
  function muteakipDuzelt(s) {
    return String(s || '').replace(/m[üu]te?[aâ]k[ıi][pb](en)?(?![a-zçğıöşü])/gi, function (w, en) { return (w.charAt(0) === 'M' ? 'M' : 'm') + 'üteak' + (en ? 'iben' : 'ip'); })
      .replace(/(^|[^a-zçğıöşü])(sabah|öğlen?|[iİ]kindi|akşam|yats[ıi]|cuma|bayram|cenaze|teravih)(?:\s+namaz[a-zçğıöşü]*)?\s+(müteakip|müteakiben)/gi, function (m, on, vakit, son) {
        return on + vakit.replace(/^(öğle)n$/i, '$1') + ' namazını ' + son.toLocaleLowerCase('tr');
      })
      .replace(/(^|[^a-zçğıöşü])(namaz)(?:a|dan)\s+(müteakip|müteakiben)/gi, '$1$2ı $3');
  }
  function ilkBuyuk(s) { return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1); }
  function saatDuzelt(s) {
    s = String(s || '');
    if (s === s.toLocaleUpperCase('tr')) s = s.toLocaleLowerCase('tr');   // tamamı BÜYÜK yazılmışsa
    s = muteakipDuzelt(s).replace(/\s+/g, ' ').trim()
      .replace(/(^|\s)(sabah|öğlen?|[iİ]kindi|akşam|yats[ıi]|cuma)\s+(namaz[a-zçğıöşü]*)(\s+sonra(?![a-zçğıöşü]))?/gi, function (m, on, vakit, namaz, sonra) {
        return on + vakit.replace(/^(öğle)n$/i, '$1') + ' ' + namaz.replace(/I/g, 'ı').toLocaleLowerCase('tr') + (sonra ? ' sonra' : '');
      });
    return s && ilkBuyuk(s);
  }
  function yerDuzelt(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    return s && ilkBuyuk(s).replace(/([A-ZÇĞİÖŞÜ]\S*\s+)(cami|mezarl[ıi])(?=[a-zçğıöşü]*(?:\s|,|$))/g, function (m, on, ad) { return /^Köy\s/.test(on) ? m : on + ilkBuyuk(ad); });
  }
  // v: duyuru, etkinlik ya da bir ilanın bilgileri (ilan: { saat, yer, defin… })
  // vefat ilanında yakınlık: "Ahmet Akkerman'ın  Eşi." → "Ahmet Akkerman’ın eşi"
  function yakinDuzelt(s) {
    return s.replace(/\s+/g, ' ').replace(/'/g, '’').replace(/[\s.,;:]+$/, '')
      .replace(/ (Eşi|Oğlu|Kızı|Annesi|Babası|Kardeşi|Ablası|Ağabeyi|Gelini|Damadı|Torunu|Dedesi|Ninesi)$/, function (m) { return m.toLocaleLowerCase('tr'); });
  }
  function yaziDuzelt(v) {
    ['baslik', 'metin', 'ad'].forEach(function (k) { if (v[k]) v[k] = muteakipDuzelt(v[k]); });
    if (v.yakin) v.yakin = yakinDuzelt(v.yakin);
    if (v.saat) v.saat = saatDuzelt(v.saat);
    ['yer', 'defin'].forEach(function (k) { if (v[k]) v[k] = yerDuzelt(v[k]); });
    return v;
  }

  function istekYayinla(id, tur) {
    var ilan = tur === 'ilan', etk = tur === 'etkinlik';
    var col = ilan ? 'pazar' : etk ? 'etkinlikler' : 'rehber', liste = ilan ? 'ilanlar' : etk ? 'etkinlikler' : 'rehber', ne = ilan ? 'İlan' : etk ? 'Etkinlik' : 'İşletme';
    var x = (mPend ? mPend[liste] : []).filter(function (i) { return i.id === id; })[0];
    if (!x) return;
    var yollar = C.fotolar(x), paths = [], item, kaldi = false;
    busy('Yayınlanıyor…');
    yollar.reduce(function (p, yol, i) {
      return p.then(function () {
        busy(yollar.length > 1 ? 'Fotoğraflar aktarılıyor (' + (i + 1) + ' / ' + yollar.length + ')…' : 'Fotoğraf aktarılıyor…');
        return fetch(C.fotoUrl(yol)).catch(function () { throw { status: 'net' }; })
          .then(function (r) { if (!r.ok) throw { status: 'photo' }; return r.blob(); })
          .then(shrink).then(uploadPhoto).then(function (path) { paths.push(path); });
      });
    }, Promise.resolve()).then(function () {
      busy('Yayınlanıyor…');
      item = clean(etk ? { tur: x.tur, tarih: x.tarih, ad: x.baslik, saat: x.saat, yer: x.yer, foto: paths[0] } : ilan ? { tur: x.tur, tarih: C.todayIso(), baslik: x.baslik, fiyat: x.fiyat, aciklama: x.aciklama, kisi: x.ad, telefon: x.telefon, foto: paths[0] } :
        { tur: C.rehberTur(x.tur), tarih: C.todayIso(), baslik: x.baslik, aciklama: x.aciklama, adres: x.adres, kisi: x.ad, telefon: x.telefon, link: C.linkUrl(x.link), foto: paths[0] });
      if (paths.length > 1) item.fotolar = paths.slice(1).map(function (p) { return { foto: p }; });
      if (col === 'rehber') esnafDuzelt(item);
      if (etk) yaziDuzelt(item);
      return updateJson(COLS[col].file, function (data) { return [item].concat(C.arr(data)); }, 'Panel: ' + COLS[col].one + ' eklendi (ziyaretçinin isteği) – ' + x.baslik);
    }).then(function (list) {
      site.set(col, list);
      return writeSharePage(col, item);
    }).then(function () {
      return mRpc('forum_islem', { tur: tur, kayit: id, islem: 'sil' }).catch(function () { kaldi = true; });
    }).then(function () {
      busy(false);
      if (!kaldi) mPend[liste] = mPend[liste].filter(function (i) { return i.id !== id; });
      mPendT = 0; mBadge(); rerender();
      if (kaldi) dialog(ne + ' yayınlandı', 'Kayıt sitede yayınlandı ama istek listeden kaldırılamadı. Onay bekleyenlerde hâlâ görünüyorsa "Sil" düğmesiyle kaldırın; yeniden onaylamayın.', 'Tamam', { single: true });
      else toast(ne + ' yayınlandı', 'Herkes 1-2 dakika içinde ' + (ilan ? 'Market' : etk ? 'Etkinlikler' : 'Esnaf Rehberi') + ' sayfasında görecek.');
    }).catch(function (e) {
      busy(false);
      fail(ne + ' yayınlanamadı', e);
    });
  }

  /* Ziyaretçinin gönderdiği videoyu yayınlar: data/videolar.json'un başına yazar (gönderenin adı "gonderen"), sonra isteği siler. */
  function videoYayinla(id, baslik) {
    var x = (mPend ? mPend.videolar : []).filter(function (i) { return i.id === id; })[0];
    if (!x) return;
    var item = clean({ link: x.link, baslik: baslik.length >= 3 ? baslik : x.baslik, aciklama: x.aciklama, tarih: C.todayIso(), gonderen: x.ad }), kaldi = false;
    busy('Yayınlanıyor…');
    updateJson(COLS.videolar.file, function (data) { return [item].concat(C.arr(data)); }, 'Panel: video eklendi (ziyaretçinin isteği, ' + x.ad + ') – ' + item.baslik).then(function (list) {
      site.set('videolar', list);
      return mRpc('forum_islem', { tur: 'video', kayit: id, islem: 'sil' }).catch(function () { kaldi = true; });
    }).then(function () {
      busy(false);
      if (!kaldi) mPend.videolar = mPend.videolar.filter(function (i) { return i.id !== id; });
      mPendT = 0; mBadge(); rerender();
      if (kaldi) dialog('Video yayınlandı', 'Video sitede yayınlandı ama istek listeden kaldırılamadı. Onay bekleyenlerde hâlâ görünüyorsa "Sil" düğmesiyle kaldırın; yeniden onaylamayın.', 'Tamam', { single: true });
      else toast('Video yayınlandı', 'Herkes 1-2 dakika içinde Videolar bölümünde görecek.');
    }).catch(function (e) {
      busy(false);
      fail('Video yayınlanamadı', e);
    });
  }

  /* Ziyaretçinin gönderdiği fotoğrafları yayınlar: Supabase deposundan alıp sitenin deposuna (images/yuklenen/) aktarır,
     seçilen bölümle (kategori) data/galeri.json'un başına yazar, gönderenin adını "gonderen" olarak saklar, sonra isteği siler. */
  function fotoYayinla(id, kat) {
    var x = (mPend ? mPend.fotolar : []).filter(function (i) { return i.id === id; })[0];
    if (!x) return;
    var yollar = C.fotolar(x), paths = [], kaldi = false;
    busy('Yayınlanıyor…');
    yollar.reduce(function (p, yol, i) {
      return p.then(function () {
        busy(yollar.length > 1 ? 'Fotoğraflar aktarılıyor (' + (i + 1) + ' / ' + yollar.length + ')…' : 'Fotoğraf aktarılıyor…');
        return fetch(C.fotoUrl(yol)).catch(function () { throw { status: 'net' }; })
          .then(function (r) { if (!r.ok) throw { status: 'photo' }; return r.blob(); })
          .then(shrink).then(uploadPhoto).then(function (path) { paths.push(path); });
      });
    }, Promise.resolve()).then(function () {
      busy('Yayınlanıyor…');
      var yeni = paths.map(function (pth) { return clean({ foto: pth, kategori: kat, aciklama: x.aciklama, gonderen: x.ad }); });
      return updateJson('data/galeri.json', function (data) { return yeni.concat(C.arr(data)); }, 'Panel: galeriye ' + paths.length + ' fotoğraf eklendi (ziyaretçinin isteği, ' + x.ad + ')');
    }).then(function (list) {
      site.set('galeri', list);
      return mRpc('forum_islem', { tur: 'foto', kayit: id, islem: 'sil' }).catch(function () { kaldi = true; });
    }).then(function () {
      busy(false);
      if (!kaldi) mPend.fotolar = mPend.fotolar.filter(function (i) { return i.id !== id; });
      mPendT = 0; mBadge(); rerender();
      if (kaldi) dialog('Fotoğraflar yayınlandı', 'Fotoğraflar sitede yayınlandı ama istek listeden kaldırılamadı. Onay bekleyenlerde hâlâ görünüyorsa "Sil" düğmesiyle kaldırın; yeniden onaylamayın.', 'Tamam', { single: true });
      else toast('Fotoğraflar yayınlandı', 'Herkes 1-2 dakika içinde "' + F_KAT[kat] + '" bölümünde görecek.');
    }).catch(function (e) {
      busy(false);
      fail('Fotoğraflar yayınlanamadı', e);
    });
  }

  /* ---------------- pencereler ---------------- */
  function busy(text) {
    var b = $('edBusy');
    if (text === false) { b.hidden = true; return; }
    $('edBusyText').textContent = text;
    b.hidden = false;
  }
  function dialog(title, text, yes, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var d = $('edAsk'), y = $('edAskYes'), n = $('edAskNo');
      $('edAskTitle').textContent = title;
      $('edAskText').textContent = text || '';
      y.textContent = yes;
      y.className = 'btn btn-wide' + (opts.danger ? ' ed-red' : '');
      n.hidden = !!opts.single;
      d.hidden = false;
      var last = document.activeElement;
      y.focus();
      function done(v) {
        d.hidden = true; y.onclick = n.onclick = null; document.removeEventListener('keydown', key, true);
        if (last && last.focus) { try { last.focus(); } catch (e) { /* yok say */ } }
        resolve(v);
      }
      function key(e) {
        if (e.key === 'Escape') { e.stopPropagation(); done(false); }
        if (e.key === 'Tab' && !opts.single) { e.preventDefault(); (document.activeElement === y ? n : y).focus(); }
      }
      y.onclick = function () { done(true); };
      n.onclick = function () { done(false); };
      document.addEventListener('keydown', key, true);
    });
  }
  var toastT = null;
  function toast(title, sub) {
    var t = $('edToast');
    t.innerHTML = '<span class="ed-tick">' + icon('check') + '</span><div><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
    t.hidden = false; t.classList.remove('out');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.hidden = true; }, 400); }, 4500);
  }
  function fail(title, e) {
    return dialog(title, errText(e), e && e.status === 401 ? 'Yeniden giriş yap' : 'Tamam', { single: e && e.status !== 401 }).then(function (ok) {
      if (ok && e && e.status === 401) { closeSheet(true); showLogin('Giriş kodunun süresi dolmuş. Lütfen yeni giriş kodunu girin.'); }
      if (e && e.status === 'gone') return 'gone';
    });
  }

  /* Alttan açılan form penceresi */
  var sheetDirty = false, sheetLast = null;
  function openSheet(title, bodyHtml, saveLabel, onSave) {
    var s = $('edSheet');
    sheetLast = document.activeElement;
    s.innerHTML = '<div class="ed-sheet-box" role="dialog" aria-modal="true" aria-labelledby="edSheetTitle">' +
      '<div class="ed-sheet-head"><h2 id="edSheetTitle">' + esc(title) + '</h2>' +
      '<button type="button" class="ed-x" data-sheet-close>' + icon('x') + 'Kapat</button></div>' +
      '<div class="ed-sheet-body">' + bodyHtml + '</div>' +
      (saveLabel ? '<div class="ed-sheet-foot"><button type="button" class="btn btn-light" data-sheet-close>Vazgeç</button>' +
        '<button type="button" class="btn" id="edSave">' + icon('check') + esc(saveLabel) + '</button></div>' : '') + '</div>';
    s.hidden = false;
    document.documentElement.classList.add('ed-lock');
    sheetDirty = false;
    var body = s.querySelector('.ed-sheet-body');
    body.addEventListener('input', function () { sheetDirty = true; });
    body.addEventListener('change', function () { sheetDirty = true; });
    if (onSave) $('edSave').onclick = onSave;
    s.querySelector('.ed-sheet-box').focus && setTimeout(function () { var h = $('edSheetTitle'); if (h) { h.tabIndex = -1; h.focus(); } }, 30);
    return body;
  }
  function closeSheet(force) {
    var s = $('edSheet');
    if (s.hidden) return Promise.resolve(true);
    var go = (!force && sheetDirty) ? dialog('Kaydetmeden kapatılsın mı?', 'Yazdıklarınız kaybolacak.', 'Evet, kapat', { danger: true }) : Promise.resolve(true);
    return go.then(function (ok) {
      if (!ok) return false;
      s.hidden = true; s.innerHTML = ''; sheetDirty = false;
      document.documentElement.classList.remove('ed-lock');
      if (sheetLast && sheetLast.focus && document.body.contains(sheetLast)) { try { sheetLast.focus(); } catch (e) { /* yok say */ } }
      return true;
    });
  }

  /* ---------------- fotoğraf ---------------- */
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        // WhatsApp, paylaşım önizlemesinde ~300 KB'tan büyük fotoğrafı göstermiyor: 250 KB altına inene kadar küçült
        var LIMIT = 250 * 1024, w = im.naturalWidth, h = im.naturalHeight, dataUrl = '';
        var steps = [[1600, 0.82], [1400, 0.78], [1280, 0.74], [1100, 0.7], [960, 0.66], [800, 0.62]];
        for (var i = 0; i < steps.length; i++) {
          var k = Math.min(1, steps[i][0] / Math.max(w, h)), cv = document.createElement('canvas');
          cv.width = Math.round(w * k); cv.height = Math.round(h * k);
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.drawImage(im, 0, 0, cv.width, cv.height);
          dataUrl = cv.toDataURL('image/jpeg', steps[i][1]);
          if ((dataUrl.length - 23) * 3 / 4 <= LIMIT) break;
        }
        URL.revokeObjectURL(url);
        resolve({ preview: dataUrl, b64: dataUrl.split(',')[1] });
      };
      im.onerror = function () { URL.revokeObjectURL(url); reject({ status: 'photo' }); };
      im.src = url;
    });
  }
  var upSeq = 0;
  function uploadPhoto(r) {
    var t = new Date();
    var name = 'images/yuklenen/' + t.getFullYear() + '-' + C.pad(t.getMonth() + 1) + '-' + C.pad(t.getDate()) + '-' +
      C.pad(t.getHours()) + C.pad(t.getMinutes()) + C.pad(t.getSeconds()) + '-' + (++upSeq) + Math.random().toString(36).slice(2, 6) + '.jpg';
    return putFile(name, r.b64, null, 'Panel: fotoğraf yüklendi').then(function () { fresh[name] = r.preview; return name; });
  }

  /* ---------------- form parçaları ---------------- */
  var form = null;   // { photo: { path, b64, preview } }

  function fieldHtml(f, val) {
    var id = 'ef-' + f.name, h = '';
    var req = f.required ? ' <span class="req" aria-hidden="true">*</span>' : '';
    h += '<div class="ed-field" data-field="' + f.name + '">';
    if (f.type === 'choice') {
      h += '<span class="ed-label" id="' + id + '-l">' + esc(f.label) + req + '</span>' + (f.help ? '<span class="ed-help">' + esc(f.help) + '</span>' : '') + '<div class="ed-choices" role="radiogroup" aria-labelledby="' + id + '-l">' +
        f.opts.map(function (o) {
          return '<label class="ed-choice"><input type="radio" name="' + f.name + '" value="' + esc(o) + '"' + (o === val ? ' checked' : '') + '><span>' + esc(o) + '</span></label>';
        }).join('') + '</div>';
    } else if (f.type === 'photo') {
      h += '<span class="ed-label">' + esc(f.label) + '</span>' + (f.help ? '<span class="ed-help">' + esc(f.help) + '</span>' : '') +
        '<div class="ed-photo" id="' + id + '">' + photoInner() + '</div>';
    } else {
      h += '<label class="ed-label" for="' + id + '">' + esc(f.label) + req + '</label>' + (f.help ? '<span class="ed-help">' + esc(f.help) + '</span>' : '');
      var ph = f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '';
      if (f.type === 'textarea') h += '<textarea id="' + id + '" name="' + f.name + '"' + ph + (f.tall ? ' class="tall"' : '') + '>' + esc(val) + '</textarea>';
      else h += '<input id="' + id + '" name="' + f.name + '" type="' + (f.type === 'date' ? 'date' : f.type) + '"' + ph +
        (f.inputmode ? ' inputmode="' + f.inputmode + '"' : '') + (f.video ? ' data-video' : '') + ' value="' + esc(val) + '" autocomplete="off">';
    }
    h += '<span class="ed-err" hidden></span></div>';
    return h;
  }
  function photoInner() {
    var p = form.photo, src = p.preview || (p.path ? img(p.path) : '');
    return (src ? '<img src="' + esc(src) + '" alt="Seçilen fotoğraf">' : '') +
      '<div class="ed-row">' +
      '<label class="btn ed-pick">' + icon('camera') + (src ? 'Fotoğrafı Değiştir' : 'Fotoğraf Seç') +
      '<input type="file" accept="image/*" data-photo-input aria-label="Fotoğraf seç"></label>' +
      (src ? '<button type="button" class="btn btn-light ed-redline" data-photo-clear>' + icon('trash') + 'Kaldır</button>' : '') + '</div>';
  }
  function redrawPhoto(root) { var b = root.querySelector('.ed-photo'); if (b) b.innerHTML = photoInner(); }
  var VEFAT_FOTO = 'images/ilan/sablon-vefat.jpg';   // görsel çizilene kadar şablonun boş hâli (eski stok vefat.jpg yerine)
  function applyVefatPhoto(root, tur) {
    var p = form.photo;
    if (tur === 'Vefat' && !p.path && !p.b64) form.photo = { path: VEFAT_FOTO, b64: '', preview: '' };
    else if (tur !== 'Vefat' && (p.path === VEFAT_FOTO || p.path === 'images/vefat.jpg') && !p.b64) form.photo = { path: '', b64: '', preview: '' };
    else return;
    redrawPhoto(root);
  }
  // Yalnız hikâyeye giden türde (igYalnizHikaye) kutunun yazısı değişir. Başka tür için konmuş işaret taşınmaz.
  function igKutu(root, hikaye) {
    var k = root.querySelector('#edIgKutu'); if (!k || k.hasAttribute('data-hikaye') === hikaye) return;
    k.toggleAttribute('data-hikaye', hikaye);
    k.querySelector('input').checked = false;
    k.querySelector('b').textContent = hikaye ? 'Instagram hikâyesinde de hemen paylaş' : 'Instagram\'da da hemen paylaş';
    k.querySelector('small').textContent = hikaye ? 'Yayınlayınca birkaç dakika içinde yalnız hikâyeye gider, akışa gitmez.' : 'Yayınlayınca birkaç dakika içinde akışa ve hikâyeye gider.';
  }
  // Hazır ilan formu: yeni duyuruda ya da hazır ilanla girilmiş duyuruda açılır.
  // (Eskiden elle yazılmış vefat/toplantı/mevlit duyuruları eski düzende, başlık ve açıklamayla düzenlenir.)
  var ILAN_GIZLI = ['baslik', 'metin', 'foto'];
  function ilanModu(root, tur) {
    var on = C.ilanVar(tur) && !!form.ilanForm ? tur : '';
    form.ilan = on;
    root.querySelectorAll('[data-field]').forEach(function (b) {
      var n = b.getAttribute('data-field'), f = COLS.duyurular.fields.filter(function (x) { return x.name === n; })[0];
      if (f && f.ilan) b.hidden = f.ilan !== on; else if (f && f.sadece) b.hidden = f.sadece.indexOf(tur) < 0; else if (ILAN_GIZLI.indexOf(n) >= 0) b.hidden = !!on;
    });
    var det = root.querySelector('details.ed-extra'); if (det) det.hidden = !!on;
    igKutu(root, igYalnizHikaye({ tur: tur }));
    var on2 = root.querySelector('#edIlanOn'); if (on2) on2.hidden = !on;
    if (on) ilanOnizle(root);
  }
  function ilanOku(root) {
    var c = {};
    COLS.duyurular.fields.forEach(function (f) {
      if (f.ilan !== form.ilan) return;
      var v = '';
      if (f.type === 'choice') { var x = root.querySelector('input[name="' + f.name + '"]:checked'); v = x ? x.value : ''; }
      else { var y = root.querySelector('[name="' + f.name + '"]'); v = y ? y.value.trim() : ''; }
      if (f.type === 'date') v = C.normIso(v);
      if (v) c[f.key] = v;
    });
    return yaziDuzelt(c);   // önizleme de düzeltilmiş hâlini gösterir
  }
  function ilanOnizle(root) {
    var b = root.querySelector('#edIlanOn .ed-ilan-kart'); if (!b) return;
    b.innerHTML = C.ilanKart(form.ilan, ilanOku(root), { kok: '../', taslak: true });
  }
  function applyExamples(root, tur) {
    ilanModu(root, tur);
    applyVefatPhoto(root, tur);
    var ex = ORNEK[tur]; if (!ex) return;
    var b = root.querySelector('#ef-baslik'), m = root.querySelector('#ef-metin');
    if (b) b.placeholder = ex[0];
    if (m) m.placeholder = ex[1];
    var det = root.querySelector('details.ed-extra');
    if (det && (tur === 'Haber' || tur === 'Tarihten')) det.open = true;
  }
  function bindForm(root, col) {
    function clearErr(t) {
      var box = t.closest && t.closest('.ed-field');
      if (!box || !box.classList.contains('bad')) return;
      box.classList.remove('bad');
      var er = box.querySelector('.ed-err'); if (er) er.hidden = true;
    }
    root.addEventListener('input', function (e) { clearErr(e.target); if (form.ilan && /^i_/.test(e.target.name || '')) ilanOnizle(root); if (col === 'rehber') esnafOner(root); });
    if (col === 'rehber') esnafOner(root);
    root.addEventListener('change', function (e) {
      var t = e.target;
      clearErr(t);
      if (t.name === 'tur' && col === 'duyurular') applyExamples(root, t.value);
      if (col === 'rehber') esnafOner(root);
      if (form.ilan && /^i_/.test(t.name || '')) ilanOnizle(root);
      if (t.matches('[data-photo-input]') && t.files && t.files[0]) {
        busy('Fotoğraf hazırlanıyor…');
        shrink(t.files[0]).then(function (r) {
          form.photo.preview = r.preview; form.photo.b64 = r.b64;
          busy(false); redrawPhoto(root);
        }).catch(function (er) { busy(false); dialog('Fotoğraf açılamadı', errText(er), 'Tamam', { single: true }); });
      }
    });
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-photo-clear]')) { form.photo = { path: '', b64: '', preview: '' }; sheetDirty = true; redrawPhoto(root); }
    });
  }
  // Esnaf formunda, arama kelimeleri kutusunun altında: sitenin bu işletmeye kendiliğinden eklediği kelimeler (ortak.js ESNAF_SOZLUK)
  function esnafOner(root) {
    var kutu = root.querySelector('[data-field="anahtar"]'); if (!kutu) return;
    var p = kutu.querySelector('.ed-oner');
    if (!p) { p = document.createElement('span'); p.className = 'ed-help ed-oner'; kutu.insertBefore(p, kutu.querySelector('.ed-err')); }
    function deger(n) { var x = root.querySelector('[name="' + n + '"]' + (n === 'tur' ? ':checked' : '')); return x ? x.value : ''; }
    var oto = C.esnafKelimeler({ tur: deger('tur'), baslik: deger('baslik'), aciklama: deger('aciklama'), anahtar: deger('anahtar') }, true);
    p.textContent = oto.length ? 'Site kendiliğinden şunları da ekliyor: ' + oto.slice(0, 25).join(', ') + (oto.length > 25 ? ' …' : '') + '.' :
      'İşin ne olduğunu yazınca (örnek: elektrik tesisatı, oto tamiri) site ilgili kelimeleri kendisi ekler.';
  }
  function readForm(root, fields) {
    var out = {}, bad = null;
    fields.forEach(function (f) {
      var box = root.querySelector('[data-field="' + f.name + '"]');
      var err = box && box.querySelector('.ed-err');
      var v = '';
      if (f.type === 'choice') { var c = root.querySelector('input[name="' + f.name + '"]:checked'); v = c ? c.value : ''; }
      else if (f.type === 'photo') v = form.photo.path || '';
      else { var x = root.querySelector('[name="' + f.name + '"]'); v = x ? x.value.trim() : ''; }
      if (f.type === 'date') v = C.normIso(v);
      var kodBad = false;
      if (f.video && v) { var vl = C.videoLink(v); kodBad = !vl; v = vl; }
      if (f.type === 'url' && v && !C.linkUrl(v)) v = 'https://' + v.replace(/^\/+/, '');
      var msg = kodBad ? 'Bu kod tanınmadı. Facebook\'taki "Yerleştir" kodunu ya da videonun bağlantısını yapıştırın.' : '';
      if (!msg && f.required && !v && !(f.type === 'photo' && form.photo.b64)) msg = f.type === 'choice' ? 'Lütfen birini seçin.' : 'Bu alanı doldurun.';
      if (box) box.classList.toggle('bad', !!msg);
      if (err) { err.textContent = msg; err.hidden = !msg; }
      if (msg && !bad) bad = box;
      out[f.name] = v;
    });
    if (bad) {
      var det = bad.closest('details'); if (det) det.open = true;
      bad.scrollIntoView({ block: 'center' });
      var inp = bad.querySelector('input,textarea'); if (inp) inp.focus();
      return null;
    }
    return out;
  }
  function clean(v) {
    var o = {};
    Object.keys(v).forEach(function (k) { if (v[k] !== '' && v[k] != null) o[k] = v[k]; });
    return o;
  }

  /* ---------------- ekle / düzenle / sil ---------------- */
  function curPage() { return (location.hash.indexOf('#/') === 0 ? location.hash.slice(2) : '').split('/')[0]; }

  function openForm(col, ix) {
    var c = COLS[col], d = site.data(), item = ix == null ? null : d[col][ix];
    if (ix != null && !item) return;
    var isNew = !item, orig = item ? JSON.stringify(item) : null;
    item = item || {};
    // yakınlığı ad kutusuna yazılmış vefat ilanı düzenlenirken iki kutuya ayrılmış gelir
    var ilanV = Object.assign({}, item.ilan, item.tur === 'Vefat' && item.ilan ? C.vefatParca(item.ilan) : null);
    form = { photo: { path: item.foto || '', b64: '', preview: '' }, ilanForm: col === 'duyurular' && (isNew || !!item.ilan) };
    var val = function (f) { var v = f.ilan ? (f.ilan === item.tur ? ilanV[f.key] : '') : item[f.name]; if (v == null || v === '') v = (isNew || (f.ilan && f.ilan !== item.tur)) ? (f.def === 'today' ? C.todayIso() : (f.def || '')) : ''; return f.type === 'date' ? C.normIso(v) : v; };
    var mainF = c.fields.filter(function (f) { return !f.extra; }), extraF = c.fields.filter(function (f) { return f.extra; });
    var linkKutu = isNew && col === 'duyurular', fotoKutu = isNew && !!FD_FORM[col];
    var root = openSheet(isNew ? c.addLabel : c.edit,
      (linkKutu ? hzKutu() : '') + (fotoKutu ? fdKutu(col) : '') +
      mainF.map(function (f) { return fieldHtml(f, val(f)); }).join('') +
      (col === 'duyurular' ? '<div class="ed-vefat-on" id="edIlanOn" hidden><span class="ed-label">İlan böyle görünecek</span>' +
        '<span class="ed-help">Yukarıdaki bilgileri doldurdukça ilan kendiliğinden yazılır. Yayınlayınca sitede bu ilan, Instagram ve WhatsApp için de aynı görsel hazırlanır (birkaç dakika sürer).</span>' +
        '<div class="ed-ilan-kart"></div></div>' : '') +
      (extraF.length ? '<details class="ed-extra"' + ((item.kaynak || item.link || item.olay_tarihi) ? ' open' : '') + '><summary>Başka bir siteden haber ya da tarihten bir yazı mı? (isteğe bağlı)</summary>' +
        extraF.map(function (f) { return fieldHtml(f, val(f)); }).join('') + '</details>' : '') +
      (linkKutu ? '<label class="ed-ig-on" id="edIgKutu"><input type="checkbox" id="edIgOn"><span><b>Instagram\'da da hemen paylaş</b><small>Yayınlayınca birkaç dakika içinde akışa ve hikâyeye gider.</small></span></label>' : ''),
      isNew ? 'Yayınla' : 'Kaydet', function () {
        var turNe = (root.querySelector('input[name="tur"]:checked') || {}).value;
        var fl = c.fields.filter(function (f) { return !f.sadece || f.sadece.indexOf(turNe) >= 0; }).filter(function (f) { return form.ilan ? (f.ilan ? f.ilan === form.ilan : !(f.extra || ILAN_GIZLI.indexOf(f.name) >= 0)) : !f.ilan; });
        var v = readForm(root, fl);
        if (!v) return;
        Object.keys(v).forEach(function (k) { if (/^i_/.test(k)) delete v[k]; });
        if (form.ilan) {
          // başlık ve metin ilandan yazılır; görseli GitHub Actions çizer (araclar/ilan-gorseli.js), o zamana kadar vefatta şablonun boş hâli görünür
          var cz = ilanOku(root), m = C.ilanMetin(form.ilan, cz), ayni = item.tur === form.ilan && JSON.stringify(cz) === JSON.stringify(item.ilan || null);
          // kişi değişmediyse mevlit duyurusunun başlığı aynı kalır: sayfa adresi ve Instagram kaydı başlığa bağlı
          if (form.ilan === 'Mevlit' && item.tur === 'Mevlit' && item.baslik && item.ilan && item.ilan.ad === cz.ad && item.ilan.cins === cz.cins) m.baslik = item.baslik;
          v.baslik = m.baslik; v.metin = m.metin; v.ilan = cz;
          var eskiIlan = /^images\/ilan\//.test(item.foto || '') ? item.foto : '';
          form.photo = { path: eskiIlan || (form.ilan === 'Vefat' ? VEFAT_FOTO : ''), b64: '', preview: '' };
          if (!ayni || !eskiIlan) v.ilan_ciz = true;
        }
        if (c.autoDate) v.tarih = isNew ? C.todayIso() : (item.tarih || C.todayIso());
        if (col === 'rehber') esnafDuzelt(v);
        if (col === 'etkinlikler' || (col === 'duyurular' && !form.ilan)) yaziDuzelt(v);
        // Linkten hazırlanan haber: fotoğraf seçilmediyse haberin kendi fotoğrafını GitHub Actions indirsin (araclar/haber-foto-indir.py)
        if (linkKutu && form.hz && v.link && !form.photo.path && !form.photo.b64) { v.foto_indir = true; if (form.hz.foto_url) v.foto_url = form.hz.foto_url; }
        form.ig = !!(linkKutu && $('edIgOn') && $('edIgOn').checked);
        saveItem(col, v, orig);
      });
    bindForm(root, col);
    if (col === 'duyurular') applyExamples(root, val(c.fields[0]));
    if (linkKutu) hzBagla(root);
    if (fotoKutu) fdBagla(root, col);
  }

  /* ---------------- Fotoğraftan doldur (Claude) ----------------
     Etkinlik, Esnaf Rehberi ve Market formlarında: yönetici davetiye, afiş, kartvizit, tabela ya da ilan fotoğrafı seçer;
     Supabase Edge Function "foto-doldur" Claude ile fotoğraftaki yazıları okur, buradaki form doldurulur.
     Seçilen fotoğraf formun fotoğrafı da olur. Hiçbir şey kendiliğinden yayınlanmaz.
     Kod: supabase/functions/foto-doldur/index.ts */
  var FD_URL = C.MEYDAN.url.replace(/\/rest\/v1$/, '') + '/functions/v1/foto-doldur';
  var FD_FORM = {
    etkinlikler: { form: 'etkinlik', ne: 'davetiye ya da afiş', ornek: 'Düğün davetiyesi, mevlit ya da toplantı afişi' },
    rehber: { form: 'rehber', ne: 'kartvizit ya da tabela', ornek: 'Kartvizit, dükkân tabelası ya da reklam' },
    pazar: { form: 'pazar', ne: 'ilan ya da ürün', ornek: 'İlan kâğıdı, ekran görüntüsü ya da ürünün fotoğrafı' }
  };
  function fdKutu(col) {
    var d = FD_FORM[col];
    return '<div class="ed-hz" id="edFd"><span class="ed-label">' + icon('camera') + 'Fotoğraftan doldur</span>' +
      '<span class="ed-help">' + esc(d.ornek) + ' varsa fotoğrafını seçin. Yazılar okunur, aşağıdaki bilgiler kendiliğinden yazılır; siz kontrol edip kaydedersiniz. Fotoğraf da forma eklenir.</span>' +
      '<label class="btn ed-hz-btn ed-pick">' + icon('camera') + 'Fotoğraf seç ve doldur' +
      '<input type="file" accept="image/*" id="edFdFile" aria-label="Fotoğraftan doldur"></label>' +
      '<div class="ed-hz-msg" id="edFdMsg" role="status" hidden></div></div>';
  }
  function fdMsg(text, kind) { var m = $('edFdMsg'); if (!m) return; m.textContent = text; m.className = 'ed-hz-msg' + (kind ? ' ' + kind : ''); m.hidden = !text; }
  // Claude'a gidecek kopya: uzun kenar en çok 1568 piksel (Claude bundan büyüğünü zaten küçültür), yazılar okunaklı kalsın diye kalite 0,85
  function fdKucult(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, 1568 / Math.max(w, h)), cv = document.createElement('canvas');
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        var ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', 0.85).split(',')[1]);
      };
      im.onerror = function () { URL.revokeObjectURL(url); reject({ status: 'photo' }); };
      im.src = url;
    });
  }
  function fdBagla(root, col) {
    var inp = $('edFdFile'), d = FD_FORM[col];
    inp.addEventListener('change', function () {
      var file = inp.files && inp.files[0];
      inp.value = '';
      if (!file) return;
      fdMsg('');
      busy('Fotoğraf hazırlanıyor…');
      var ai;
      Promise.all([shrink(file), fdKucult(file)]).then(function (r) {
        // seçilen fotoğraf formun fotoğrafı olur (aşağıdan kaldırılabilir)
        form.photo = { path: '', b64: r[0].b64, preview: r[0].preview }; ai = r[1];
        redrawPhoto(root); sheetDirty = true;
      }, function () { throw { hata: 'Bu fotoğraf açılamadı. Başka bir fotoğraf seçin.' }; }).then(function () {
        busy('Fotoğraftaki yazılar okunuyor… (yarım dakika sürebilir)');
        return fetch(FD_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.MEYDAN.key }, body: JSON.stringify({ form: d.form, foto: ai, anahtar: getKey() }) })
          .catch(function () { throw { hata: 'İnternet bağlantısı yok gibi görünüyor. Bağlantınızı kontrol edip tekrar deneyin.' }; })
          .then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (j) {
              if (!r.ok) throw { hata: j.hata || (r.status === 404 ? 'Bu özellik henüz açılmadı. Formu şimdilik elle doldurun.' : 'Fotoğraf okunamadı. Bir kez daha deneyin; olmazsa formu elle doldurun.') };
              return j;
            });
          });
      }).then(function (t) {
        busy(false);
        var a = t.alanlar || {}, dolan = 0;
        Object.keys(a).forEach(function (ad) {
          var v = a[ad];
          if (ad === 'tur') { var r = v && root.querySelector('input[name="tur"][value="' + v.replace(/"/g, '') + '"]'); if (r) { r.checked = true; dolan++; } return; }
          var x = root.querySelector('[name="' + ad + '"]'); if (!x) return;
          if (v) { x.value = v; dolan++; }
          else if (ad === 'tarih') x.value = '';   // bugünün tarihi kalıp yanlışlıkla kaydedilmesin
        });
        root.querySelectorAll('.ed-field.bad').forEach(function (b) { b.classList.remove('bad'); var e = b.querySelector('.ed-err'); if (e) e.hidden = true; });
        if (!dolan) { fdMsg(t.uyari || ('Bu fotoğraftan bilgi okunamadı. Formu elle doldurun. (Fotoğraf yine de forma eklendi.)'), 'bad'); return; }
        var not = 'Bilgiler yazıldı. Aşağıda kontrol edin, eksikleri tamamlayın, sonra en alttaki Yayınla düğmesine basın.';
        var eksik = col === 'etkinlikler' && !a.tarih;
        if (eksik) not = 'Tarih fotoğrafta okunamadı; "Hangi gün?" alanını kendiniz seçin. ' + not;
        if (t.uyari) not = 'Dikkat: ' + t.uyari + ' ' + not;
        fdMsg(not, (t.uyari || eksik) ? 'warn' : 'ok');
        var hedef = root.querySelector(eksik ? '[data-field="tarih"]' : '[data-field="tur"]');
        if (hedef) hedef.scrollIntoView({ block: 'start', behavior: 'smooth' });
        if (eksik) { var di = root.querySelector('[name="tarih"]'); if (di) di.focus(); }
      }).catch(function (e) { busy(false); fdMsg((e && e.hata) || 'Fotoğraf okunamadı. Formu elle doldurun.', 'bad'); });
    });
  }

  /* ---------------- Linkten haber hazırla (Claude) ----------------
     Yönetici haber linkini yapıştırır; Supabase Edge Function "haber-hazirla" sayfayı okur, Claude kısa bir taslak yazar,
     buradaki form doldurulur. Hiçbir şey kendiliğinden yayınlanmaz: yönetici okuyup "Yayınla"ya basar.
     Kod: supabase/functions/haber-hazirla/index.ts */
  var HZ_URL = C.MEYDAN.url.replace(/\/rest\/v1$/, '') + '/functions/v1/haber-hazirla';
  function hzKutu() {
    return '<div class="ed-hz" id="edHz"><label class="ed-label" for="edHzLink">' + icon('link') + 'Haber linkinden hazırla</label>' +
      '<span class="ed-help">Başka bir sitedeki haberin linkini buraya yapıştırın, düğmeye basın. Başlık ve kısa özet aşağıya kendiliğinden yazılır; siz okuyup Yayınla dersiniz.</span>' +
      '<input id="edHzLink" type="url" inputmode="url" placeholder="https://…" autocomplete="off">' +
      '<button type="button" class="btn ed-hz-btn" id="edHzBtn">Haberi hazırla</button>' +
      '<div class="ed-hz-msg" id="edHzMsg" role="status" hidden></div></div>';
  }
  function hzMsg(text, kind) { var m = $('edHzMsg'); if (!m) return; m.textContent = text; m.className = 'ed-hz-msg' + (kind ? ' ' + kind : ''); m.hidden = !text; }
  function hzBagla(root) {
    var inp = $('edHzLink'), btn = $('edHzBtn');
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } });
    btn.onclick = function () {
      var link = inp.value.trim();
      if (!link) { hzMsg('Önce haberin linkini yapıştırın.', 'bad'); inp.focus(); return; }
      btn.disabled = true; hzMsg('');
      busy('Haber okunuyor, taslak hazırlanıyor… (yarım dakika sürebilir)');
      fetch(HZ_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.MEYDAN.key }, body: JSON.stringify({ link: link, anahtar: getKey() }) })
        .catch(function () { throw { hata: 'İnternet bağlantısı yok gibi görünüyor. Bağlantınızı kontrol edip tekrar deneyin.' }; })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (!r.ok) throw { hata: j.hata || (r.status === 404 ? 'Bu özellik henüz açılmadı. Haberi şimdilik elle girin.' : 'Taslak hazırlanamadı. Bir kez daha deneyin; olmazsa haberi elle girin.') };
            return j;
          });
        })
        .then(function (t) {
          busy(false); btn.disabled = false;
          if (!t.baslik) { hzMsg(t.uyari || 'Bu sayfadan haber çıkarılamadı. Haberi elle girin.', 'bad'); return; }
          form.hz = t;
          var r = root.querySelector('input[name="tur"][value="' + t.tur + '"]'); if (r) { r.checked = true; applyExamples(root, t.tur); }
          function koy(ad, v) { var x = root.querySelector('[name="' + ad + '"]'); if (x) x.value = v || ''; }
          koy('baslik', t.baslik); koy('metin', t.metin); koy('kaynak', t.kaynak); koy('link', t.link); koy('tarih', t.tarih);
          var det = root.querySelector('details.ed-extra'); if (det) det.open = true;
          sheetDirty = true;
          var not = 'Taslak hazır. Aşağıda okuyun, gerekirse düzeltin, sonra en alttaki Yayınla düğmesine basın.' +
            (t.foto_url ? ' Fotoğraf seçmezseniz haberin kendi fotoğrafı birkaç dakika içinde eklenir.' : '');
          if (!t.tarih) not = 'Haberin yayın tarihi sayfada bulunamadı. Tarih alanını kendiniz doldurun; haberin tarihinden emin değilseniz yayınlamayın. ' + not;
          if (t.uyari) not = 'Dikkat: ' + t.uyari + ' ' + not;
          hzMsg(not, (t.uyari || !t.tarih) ? 'warn' : 'ok');
          var b = root.querySelector('[data-field="baslik"]'); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' });
          if (!t.tarih) { var d = root.querySelector('[name="tarih"]'); if (d) d.focus(); }
        })
        .catch(function (e) { busy(false); btn.disabled = false; hzMsg((e && e.hata) || 'Taslak hazırlanamadı. Haberi elle girin.', 'bad'); });
    };
  }

  /* Paylaşım sayfalarını (p/…html ve kısa bağlantı d/…html) yazar; yazılamazsa kayıt yine yayınlanır. */
  function writeSharePage(col, item) {
    var key = C.SHARE_COLS[col], base = location.href.split(/[?#]/)[0].replace(/yonetim\/[^\/]*$/, '');
    if (!key) return Promise.resolve();
    function put(pg) {
      if (!pg) return Promise.resolve();
      return api('GET', '/contents/' + pg.path + '?ref=' + BRANCH).then(function (r) { return r.sha; }, function () { return null; })
        .then(function (sha) { return putFile(pg.path, textToB64(pg.html), sha, 'Panel: paylaşım sayfası – ' + (item.baslik || item.ad || '')); })
        .catch(function () { /* önemli değil */ });
    }
    return put(C.sharePage(key, item, base)).then(function () { return put(C.shortPage(key, item, base)); });
  }

  function saveItem(col, v, orig) {
    var c = COLS[col], saved, at = 0;
    var step = form.photo.b64 ? (busy('Fotoğraf yükleniyor…'), uploadPhoto(form.photo)) : Promise.resolve(form.photo.path);
    step.then(function (path) {
      v.foto = path || '';
      busy(orig ? 'Kaydediliyor…' : 'Yayınlanıyor…');
      return updateJson(c.file, function (data) {
        var list = C.arr(data), item = clean(v);
        if (item.sabit !== 'Evet') delete item.sabit;   // yalnız sabitlenen duyuruda yazılır
        // formda alanı olmayan bilgiler (ek fotoğraflar vb.) düzenlemede kaybolmasın
        if (orig) {
          var eski = JSON.parse(orig);
          Object.keys(eski).forEach(function (k) {
            if (!(k in item) && !c.fields.some(function (f) { return f.name === k; })) item[k] = eski[k];
          });
        }
        saved = item;
        if (orig) {
          at = list.findIndex(function (x) { return JSON.stringify(x) === orig; });
          if (at < 0) throw { status: 'gone' };
          list[at] = item;
        } else list.unshift(item);
        return list;
      }, 'Panel: ' + c.one + (orig ? ' düzenlendi – ' : ' eklendi – ') + (v.baslik || v.ad || ''));
    }).then(function (list) {
      site.set(col, list);
      return writeSharePage(col, saved);
    }).then(function () {
      busy(false);
      closeSheet(true);
      // ayrıntı sayfasındaysak (başlık ya da tarih değişince adresi de değişir) yeni adrese geç
      var page = curPage(), zam = col === 'duyurular' && C.ileriTarihli(saved), liste = c.list + (zam ? '/zamanli' : '');   // ileri tarihli duyuru Zamanlı sekmesinde durur
      if (page === c.page) {
        var id = col === 'duyurular' ? site.pid(saved) : col === 'etkinlikler' ? site.eid(saved) : col === 'rehber' ? site.rid(saved) : site.iid(saved);
        var to = '#/' + c.page + '/' + encodeURIComponent(id);
        if (location.hash !== to) location.hash = to; else rerender();
      } else if (col === 'duyurular' ? (!orig || page === 'duyurular') && location.hash !== '#/' + liste : !orig && location.hash.indexOf('#/' + c.list) !== 0) location.hash = '#/' + liste;   // başka sekmeden eklendi: eklenen kayıt kendi listesinde görünsün
      else rerender();
      flash(col, at);
      toast(orig ? 'Değişiklik kaydedildi' : zam ? 'Zamanlandı' : 'Yayınlandı', zam ? 'Günü gelince kendiliğinden yayına girer.' : 'Herkes 1-2 dakika içinde görecek.');
      if (form.ig && col === 'duyurular') igSonra(saved);
    }).catch(function (e) {
      busy(false);
      fail('Kaydedilemedi', e).then(function (r) { if (r === 'gone') { closeSheet(true); refresh(col); } });
    });
  }

  /* ---------------- Facebook grubunda paylaş (Serhat, 21 Aralık 2026) ----------------
     Grup özel olduğu için site oraya kendisi gönderi atamaz; bu düğme paylaşımı hazırlar, yönetici grupta yapıştırır.
     Panoya yazı ve fotoğraf BİRLİKTE yazılmaz: Android panosunda ikisinden yalnız biri kalır, Facebook da birini yapıştırır ve
     tarayıcı bunu hata olarak bildirmez (yazı sessizce kaybolur). Bu yüzden düğmeye basınca başlık + metin + bağlantı kopyalanır;
     fotoğraf Android'de aynı anda telefona iner, iPhone'da paylaşım ekranından kaydedilir, bilgisayarda ayrıca kopyalanır.
     Grup kendiliğinden açılmaz: indirme bitmeden sayfadan çıkılmasın, yönetici önce ne yapacağını okusun. */
  function fbGrup() {
    var d = site && site.data().dernek, t = String(d && d.facebook || '').trim();
    return /^https:\/\/([\w-]+\.)?(facebook\.com|fb\.com|fb\.me)\/[^\s"<>]*$/i.test(t) ? t : '';
  }
  // görsel daha çizilmedi / indirilmedi: ilanda "foto" boş şablondur, paylaşılmamalı
  function fbBekliyor(p) { return !!(p.ilan_ciz || (p.foto_indir && !p.foto)); }
  function fbMetin(p) {
    var baslik = String(p.baslik || '').trim(), metin = String(p.metin || '').trim(), n = 600, kisa = metin, kok = new URL('../', location.href.split(/[?#]/)[0]).href;
    if (/^(Düğün|Nişan)$/.test(p.tur || '')) baslik = p.tur.toLocaleUpperCase('tr') + ': ' + baslik;
    if (metin.length > n && !p.ilan) {            // uzun haber: tam satırlarla kısaltılır, devamı sitede
      kisa = '';
      metin.split('\n').every(function (s) { if ((kisa + s).length > n) return false; kisa += s + '\n'; return true; });
      kisa = kisa.trim() || metin.slice(0, n).replace(/\s+\S*$/, '') + '…';
    }
    var gun = p.gun && !p.ilan ? [C.longDate(p.gun, true), p.saat, p.yer].filter(Boolean).join(' · ') : '';
    // bağlantı WhatsApp düğmesindekiyle aynı kısa adres; görsel beklerken fotoğrafa bağlı olmayan uzun adres (kod görselle değişir)
    var id = site.pid(p), link = fbBekliyor(p) ? kok + '?d=' + encodeURIComponent(id) : kok + 'd/' + C.shortCode('d', id, p.foto);
    return [baslik, kisa, gun, (kisa !== metin ? 'Devamı: ' : 'Sitemizde: ') + link].filter(Boolean).join('\n\n');
  }
  function panoyaYaz(t) {
    function eski() {   // eski tarayıcı ya da izin verilmedi
      var a = document.createElement('textarea'); a.value = t; a.readOnly = true; a.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      ($('edSheet').hidden ? document.body : $('edSheet')).appendChild(a); a.select(); a.setSelectionRange(0, t.length);
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* yok say */ }
      a.remove();
      if (!ok) throw 0;
    }
    return (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).catch(eski);
  }
  function fbFoto(p) {
    function al(u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.blob(); }); }
    return al(img(p.foto)).catch(function () { return al(C.imgSrc(p.foto, RAW)); }).then(function (b) {
      if (!/^image\//.test(b.type)) throw 0;
      var ad = (C.slug(p.baslik).slice(0, 40) || 'duyuru') + (b.type === 'image/png' ? '.png' : b.type === 'image/webp' ? '.webp' : '.jpg');
      return new File([b], ad, { type: b.type });
    });
  }
  function dosyaIndir(f) {
    var u = URL.createObjectURL(f), a = document.createElement('a');
    a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  function pngYap(f) {   // pano yalnız PNG kabul eder
    if (f.type === 'image/png') return Promise.resolve(f);
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(f), i = new Image();
      i.onload = function () {
        var c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
        c.getContext('2d').drawImage(i, 0, 0); URL.revokeObjectURL(u);
        c.toBlob(function (b) { if (b) ok(b); else no(0); }, 'image/png');
      };
      i.onerror = function () { URL.revokeObjectURL(u); no(0); };
      i.src = u;
    });
  }
  // Vefat ilanında yazı ve bağlantı yok, gruba yalnız ilanın fotoğrafı gider (Serhat, 1 Ocak 2027). Şablondan önce elle yazılmış
  // vefat duyurusunun fotoğrafında bilgi olmadığı için o eskisi gibi yazıyla paylaşılır.
  function fbYalnizFoto(p) { return p.tur === 'Vefat' && !!p.ilan; }
  function fbPaylas(ix) {
    var p = site.data().duyurular[ix]; if (!p) return;
    if (!fbBekliyor(p)) { fbHazirla(p, !!p.foto); return; }
    refresh('duyurular');   // görsel bu arada hazırlandıysa bir sonraki basışta kullanılsın
    if (fbYalnizFoto(p)) { dialog('Görsel hazırlanıyor', 'İlanın fotoğrafı birkaç dakika içinde hazır olur. Biraz sonra yeniden basın.', 'Tamam', { single: true }); return; }
    dialog('Görsel hazırlanıyor', 'Bu duyurunun görseli birkaç dakika içinde hazır olur. Biraz sonra yeniden basarsanız görselle paylaşırsınız.', 'Şimdi görselsiz paylaş').then(function (ok) { if (ok) fbHazirla(p, false); });
  }
  function fbHazirla(p, fotoVar) {
    var yalniz = fbYalnizFoto(p), metin = yalniz ? '' : fbMetin(p), ua = navigator.userAgent, dokun = matchMedia('(pointer: coarse)').matches;
    var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var tel = ios ? 'ios' : dokun ? 'android' : 'pc';
    var yap = /Mac/.test(navigator.platform) ? '⌘ V' : 'Ctrl+V';
    var yapistir = tel === 'pc' ? 'yazı alanına tıklayıp <b>' + yap + '</b> yapın' : 'yazı alanına <b>basılı tutup “Yapıştır”</b> deyin';
    // vefat ilanı telefonda doğrudan paylaşım ekranıyla gider (yazı olmadığı için kopyalama gerekmez); Facebook varsayılan olarak kişinin
    // kendi akışını seçebildiğinden grubu seçmesi hatırlatılır. Olmazsa 2. adım: kaydet, grubu aç.
    var dogrudan = false;
    try { dogrudan = yalniz && fotoVar && tel !== 'pc' && !!navigator.share && navigator.canShare({ files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] }); } catch (e) { /* desteklenmiyor */ }
    var kopya = yalniz ? null : panoyaYaz(metin), dosya = null, no = 0;   // kopyalama dokunuşla aynı anda başlamalı, yoksa tarayıcı izin vermez
    function adim(id, bas, ic) { no++; return '<li class="ed-fb-adim" id="' + id + '" data-no="' + no + '"><span class="ed-fb-no">' + no + '</span><div><b data-bas>' + bas + '</b>' + ic + '</div></li>'; }
    var yaziA = yalniz ? '' : adim('edFbM', 'Yazı kopyalanıyor…', '<div class="ed-fb-metin" tabindex="0">' + esc(metin) + '</div>' +
      '<button type="button" class="ed-btn" data-fb="metin">' + icon('copy') + 'Yazıyı tekrar kopyala</button>');
    function fotoA() {
      return !fotoVar ? '' : adim('edFbF', 'Fotoğraf hazırlanıyor…', '<div class="ed-fb-satir"><img class="ed-fb-foto" src="' + esc(img(p.foto)) + '" alt="Paylaşılacak fotoğraf"><p class="ed-help" data-not></p></div>' +
        '<button type="button" class="ed-btn" data-fb="foto" disabled></button>');
    }
    function grupA() {
      if (dogrudan) return adim('edFbG', 'Grubu seçemezseniz', '<p class="ed-help">' + (tel === 'ios' ? 'Aynı ekranda <b>“Görüntüyü Kaydet”</b> seçeneğine dokunun' : 'Fotoğrafı telefona kaydedin') +
        ', sonra grubu açıp <b>Fotoğraf</b> düğmesinden en baştaki fotoğrafı seçin.</p>' + (tel === 'ios' ? '' : '<button type="button" class="ed-btn" data-fb="kaydet" disabled>' + icon('photo') + 'Fotoğrafı telefona kaydet</button>') +
        '<a class="ed-btn ed-fb" href="' + esc(fbGrup()) + '" rel="noopener noreferrer">' + icon('fb') + 'Facebook grubunu aç</a>');
      return adim('edFbG', 'Grubu açın ve paylaşın', '<p class="ed-help">' + (yalniz ? (tel === 'pc' ? 'Grupta ' + yapistir + '. Fotoğraf eklenir, yazı yazmanız gerekmez.' : 'Grupta <b>Fotoğraf</b> düğmesinden en baştaki fotoğrafı seçin. Yazı yazmanız gerekmez.') :
        'Grupta ' + yapistir + '.' + (fotoVar && tel !== 'pc' ? ' Sonra <b>Fotoğraf</b> düğmesinden en baştaki fotoğrafı seçin.' : '')) + '</p>' +
        '<a class="btn btn-fb btn-wide" href="' + esc(fbGrup()) + '"' + (tel === 'pc' ? ' target="_blank"' : '') + ' rel="noopener noreferrer">' + icon('fb') + 'Facebook grubunu aç</a>');
    }
    // bilgisayarda fotoğraf en sonda: kopyalanınca panodaki yazının yerine geçer, önce yazı yapıştırılmış olmalı
    var root = openSheet('Facebook grubunda paylaş', '<ol class="ed-fb-liste">' + yaziA + (tel === 'pc' && !yalniz ? grupA() + fotoA() : fotoA() + grupA()) + '</ol>', '', null);
    function durum(id, bas, tamam) {
      var li = root.querySelector('#' + id); if (!li) return;
      li.querySelector('[data-bas]').textContent = bas;
      li.classList.toggle('tamam', !!tamam);
      li.querySelector('.ed-fb-no').innerHTML = tamam ? icon('check') : li.getAttribute('data-no');
    }
    function yaziSonuc(s) {
      return s.then(function () { durum('edFbM', 'Yazı ve bağlantı kopyalandı', true); },
        function () { durum('edFbM', 'Yazı kopyalanamadı. Aşağıdaki yazıya basılı tutup kopyalayın.', false); });
    }
    if (!yalniz) {
      yaziSonuc(kopya);
      root.querySelector('[data-fb="metin"]').onclick = function () { yaziSonuc(panoyaYaz(metin)).then(function () { if (root.querySelector('#edFbM.tamam')) toast('Yazı kopyalandı', 'Gruba yapıştırabilirsiniz.'); }); };
    }
    if (!fotoVar) return;
    var fb = root.querySelector('[data-fb="foto"]'), not = root.querySelector('[data-not]');
    function notYaz(t) { not.textContent = t; }
    function dugme(ik, t) { fb.innerHTML = icon(ik) + t; fb.disabled = false; }
    function indir() { dosyaIndir(dosya); durum('edFbF', tel === 'pc' ? 'Fotoğraf bilgisayara indirildi' : 'Fotoğraf telefona kaydedildi', true); }
    function paylasir() { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [dosya] })); }
    var kopyalar = tel === 'pc' && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write;
    fbFoto(p).then(function (f) {
      dosya = f;
      if (!root.contains(fb)) return;             // pencere bu arada kapatıldı
      if (dogrudan) {
        durum('edFbF', 'Fotoğrafı paylaşın', false); dugme('fb', 'Fotoğrafı paylaş'); fb.className = 'btn btn-fb btn-wide';
        not.innerHTML = 'Açılan ekranda <b>Facebook</b>’u seçin. Paylaşmadan önce en üstte <b>grubumuzun</b> seçili olduğuna bakın, yoksa kendi sayfanızda paylaşılır.';
        var kaydet = root.querySelector('[data-fb="kaydet"]');
        if (kaydet) { kaydet.disabled = false; kaydet.onclick = function () { dosyaIndir(dosya); toast('Fotoğraf telefona kaydedildi', 'Şimdi grubu açabilirsiniz.'); }; }
      }
      else if (tel === 'android') { indir(); notYaz('Fotoğraf galeride görünmezse aşağıdaki düğmeye basın.'); dugme('photo', 'Fotoğrafı yeniden kaydet'); }
      else if (tel === 'ios' && paylasir()) { durum('edFbF', 'Fotoğrafı kaydedin', false); notYaz('Açılan ekranda “Görüntüyü Kaydet” seçeneğine dokunun.'); dugme('photo', 'Fotoğrafı kaydet'); }
      else if (kopyalar) { durum('edFbF', 'Fotoğrafı kopyalayın', false); notYaz(yalniz ? 'Bu düğmeye basın, sonra grubu açıp yapıştırın.' : 'Yazıyı gruba yapıştırdıktan sonra bu düğmeye basın, aynı gönderiye fotoğrafı da yapıştırın.'); dugme('copy', 'Fotoğrafı kopyala'); }
      else { durum('edFbF', 'Fotoğrafı indirin', false); dugme('photo', 'Fotoğrafı indir'); }
    }).catch(function () {
      if (!root.contains(fb)) return;
      durum('edFbF', 'Fotoğraf alınamadı', false); fb.hidden = true;
      notYaz('İnternet bağlantınızı kontrol edip yeniden deneyin.' + (yalniz ? '' : ' Fotoğrafsız da paylaşabilirsiniz: bağlantı fotoğrafı kendisi gösterir.'));
    });
    fb.onclick = function () {
      if (kopyalar) {
        navigator.clipboard.write([new ClipboardItem({ 'image/png': pngYap(dosya) })]).then(function () {
          durum('edFbF', 'Fotoğraf kopyalandı', true); notYaz((yalniz ? 'Şimdi grubu açıp yazı alanına ' : 'Şimdi gruptaki gönderiye ') + yap + ' ile yapıştırın.');
        }, function () { indir(); notYaz('Fotoğraf kopyalanamadı, indirildi. Gruba “Fotoğraf” düğmesinden ekleyin.'); });
      } else if (tel !== 'pc' && paylasir()) {
        navigator.share({ files: [dosya] }).then(function () { if (!dogrudan) durum('edFbF', 'Fotoğraf hazır', true); }, function (e) { if (e && e.name === 'AbortError') return; indir(); if (dogrudan) notYaz('Paylaşım ekranı açılamadı. Aşağıdan grubu açıp fotoğrafı ekleyin.'); });
      } else indir();
    };
  }

  /* ---------------- Instagram'da paylaş (Serhat, 30 Aralık 2026) ----------------
     Panel yalnız data/instagram-panel.json'a istek yazar; GitHub'daki "Instagram (panelden)" iş akışı görseli hazırlar, akışa ve hikâyeye
     gönderir, sonucu aynı dosyaya yazar (araclar/instagram-panel.js). Vefat duyurusu kendiliğinden hiç paylaşılmaz;
     buradan istenirse yalnız hikâyeye gider, akışa gitmez. Haber de buradan yalnız hikâyeye gider (Serhat, 31 Aralık 2026). */
  var IG_FILE = 'data/instagram-panel.json', IG_SURE = 15 * 6e4;
  function igYalnizHikaye(p) { return !!p && (p.tur === 'Vefat' || /^haber$/i.test(p.tur || '')); }   // araclar/instagram-panel.js yalnizHikaye ile aynı kural
  function igOlur(p) { return !!p && !C.ileriTarihli(p) && !C.marketDuyurusu(p); }
  function igTaze(k, ms) { return Date.now() - Date.parse(k.guncel || k.zaman) < ms; }
  function igSonra(p) {   // formdaki kutu işaretliydi: ayrıca sorulmaz
    if (igOlur(p)) igIste(p);
    else dialog('Instagram\'a gönderilmedi', 'Duyuru ileri tarihli. Yayınlandığı gün altındaki Instagram düğmesine basabilirsiniz.', 'Tamam', { single: true });
  }
  function igPaylas(ix) {
    var p = site.data().duyurular[ix]; if (!p) return;
    var id = 'd-' + site.pid(p), vefat = p.tur === 'Vefat', hikaye = igYalnizHikaye(p);
    busy('Bakılıyor…');
    Promise.all([getJson(IG_FILE), getJson('data/instagram.json')]).then(function (r) {
      busy(false);
      var k = ((r[0].data || {}).istekler || {})[id], eski = ((r[1].data || {}).paylasilan || {})[id];
      if (k && k.durum === 'paylasildi') eski = k.guncel;
      if (eski) return dialog('Zaten paylaşıldı', 'Bu duyuru Instagram\'da ' + C.longDate(String(eski).slice(0, 10), true) + ' günü paylaşılmış. Aynı duyuru ikinci kez paylaşılmaz.', 'Tamam', { single: true });
      if (k && (k.durum === 'istendi' || k.durum === 'paylasiliyor') && igTaze(k, 25 * 6e4)) { toast('Zaten gönderiliyor', 'Sonuç burada görünecek.'); igIzle(id); return; }
      var supheli = k && (k.durum === 'belirsiz' || k.durum === 'paylasiliyor');
      return dialog(supheli ? 'Önce Instagram\'a bakın' : hikaye ? 'Hikâyede paylaşılsın mı?' : 'Instagram\'da paylaşılsın mı?',
        supheli ? 'Bu duyuru daha önce gönderildi ama sonucu öğrenilemedi, paylaşılmış olabilir. Instagram\'da yoksa yeniden gönderin.'
          : vefat ? '"' + (C.vefatAd(p) || p.baslik) + '" vefat ilanı derneğin Instagram hikâyesinde hemen paylaşılacak ve 24 saat görünecek. Akışa gönderi olarak girmez. Paylaşmadan önce ismi ve cenaze bilgilerini kontrol edin; buradan geri alınamaz, yalnız Instagram uygulamasından silinir.'
          : '"' + p.baslik + '" derneğin Instagram hesabında hemen paylaşılacak. Paylaşım buradan geri alınamaz, yalnız Instagram uygulamasından silinir.' +
            (hikaye ? ' Haberler yalnız hikâyede paylaşılır, akışa gitmez.' : p.link ? ' Köyümüzle ilgili olmayan bölge haberi yalnız hikâyede paylaşılır.' : ''),
        supheli ? 'Instagram\'da yok, yeniden gönder' : 'Evet, paylaş').then(function (ok) { if (ok) igIste(p); });
    }).catch(function (e) { busy(false); fail('Instagram\'a gönderilemedi', e); });
  }
  function igIste(p) {
    var id = 'd-' + site.pid(p);
    busy('Instagram\'a gönderiliyor…');
    updateJson(IG_FILE, function (d) {
      d = d && d.istekler ? d : { istekler: {} };
      d.istekler[id] = { zaman: new Date().toISOString(), durum: 'istendi' };
      return d;
    }, 'Panel: Instagram\'da paylaş – ' + p.baslik).then(function () {
      busy(false);
      toast('Instagram\'a gönderiliyor', 'Birkaç dakika sürer. Bu sayfayı kapatabilirsiniz.');
      igIzle(id);
    }).catch(function (e) { busy(false); fail('Instagram\'a gönderilemedi', e); });
  }
  var igIzlenen = {};
  function igIzle(id) {
    if (igIzlenen[id]) return;
    igIzlenen[id] = true;
    var bas = Date.now();
    function bitti(t, m) { delete igIzlenen[id]; dialog(t, m, 'Tamam', { single: true }); }
    (function bak() {
      setTimeout(function () {
        getJson(IG_FILE).then(function (f) {
          var k = ((f.data || {}).istekler || {})[id] || {};
          if (k.durum === 'paylasildi') { delete igIzlenen[id]; toast('Instagram\'da paylaşıldı', k.yalniz_hikaye ? 'Yalnız hikâyede.' : k.hikaye === false ? 'Akışta var, hikâyeye eklenemedi.' : 'Akışta ve hikâyede.'); }
          else if (k.durum === 'hata') bitti('Instagram\'da paylaşılamadı', (k.neden || 'Bir sorun çıktı') + '.');
          else if (k.durum === 'belirsiz') bitti('Instagram\'a bakın', 'Paylaşımın sonucu öğrenilemedi. Instagram\'da görünmüyorsa düğmeye yeniden basın.');
          else if (Date.now() - bas < IG_SURE) bak();
          else bitti('Henüz sonuç gelmedi', 'Paylaşım beklenenden uzun sürdü. Biraz sonra düğmeye yeniden basarsanız durumunu görürsünüz.');
        }).catch(function () { if (Date.now() - bas < IG_SURE) bak(); else delete igIzlenen[id]; });
      }, 12000);
    })();
  }

  function removeItem(col, ix) {
    var c = COLS[col], item = site.data()[col][ix];
    if (!item) return;
    var orig = JSON.stringify(item), title = item.baslik || item.ad || '';
    dialog('Silinsin mi?', '"' + title + '" siteden kaldırılacak.', 'Evet, sil', { danger: true }).then(function (ok) {
      if (!ok) return;
      busy('Siliniyor…');
      updateJson(c.file, function (data) {
        var list = C.arr(data), k = list.findIndex(function (x) { return JSON.stringify(x) === orig; });
        if (k < 0) throw { status: 'gone' };
        list.splice(k, 1);
        return list;
      }, 'Panel: ' + c.one + ' silindi – ' + title).then(function (list) {
        busy(false);
        site.set(col, list);
        if (curPage() === c.page) location.hash = '#/' + c.list; else rerender();
        toast('Silindi', 'Siteden 1-2 dakika içinde kalkar.');
      }).catch(function (e) { busy(false); fail('Silinemedi', e).then(function (r) { if (r === 'gone') refresh(col); }); });
    });
  }

  /* ---------------- fotoğraflar ---------------- */
  function openGalleryAdd() {
    // bölüm: Fotoğraflar sayfasında açık olan bölüm, başka yerde Köyümüzden
    var gk = document.querySelector('#icerik [data-gk]'), kat0 = gk && gk.getAttribute('data-gk') === 'dernek' ? 'dernek' : 'koy';
    var picked = [];
    var root = openSheet('Fotoğraf Ekle',
      '<div class="ed-field"><span class="ed-label">Fotoğraflar</span><span class="ed-help">Birden fazla fotoğraf seçebilirsiniz.</span>' +
      '<div class="ed-photo"><div class="ed-previews" id="edPrev"></div>' +
      '<label class="btn ed-pick ed-wide">' + icon('camera') + '<span id="edPickTxt">Fotoğraf Seç</span>' +
      '<input type="file" accept="image/*" multiple id="edFiles" aria-label="Fotoğraf seç"></label></div><span class="ed-err" hidden></span></div>' +
      '<div class="ed-field"><span class="ed-label" id="edKatL">Hangi bölüme?</span><div class="ed-choices ed-choices-2" role="radiogroup" aria-labelledby="edKatL">' +
      ['koy', 'dernek'].map(function (k) { return '<label class="ed-choice"><input type="radio" name="edKat" value="' + k + '"' + (k === kat0 ? ' checked' : '') + '><span>' + F_KAT[k] + '</span></label>'; }).join('') + '</div></div>' +
      '<div class="ed-field"><label class="ed-label" for="edCap">Fotoğraflarda ne var?</label><span class="ed-help">İsteğe bağlı. Örnek: 2026 bayramlaşması</span>' +
      '<input id="edCap" type="text" autocomplete="off"></div>',
      'Yükle', function () {
        var err = root.querySelector('.ed-err');
        if (!picked.length) { err.textContent = 'Önce fotoğraf seçin.'; err.hidden = false; return; }
        var cap = $('edCap').value.trim(), paths = [], ks = root.querySelector('input[name="edKat"]:checked'), kat = ks ? ks.value : 'koy';
        picked.reduce(function (p, r, i) {
          return p.then(function () {
            busy('Fotoğraf yükleniyor… (' + (i + 1) + ' / ' + picked.length + ')');
            return uploadPhoto(r).then(function (path) { paths.push(path); });
          });
        }, Promise.resolve()).then(function () {
          busy('Kaydediliyor…');
          return updateJson('data/galeri.json', function (data) {
            return paths.map(function (pth) { return cap ? { foto: pth, kategori: kat, aciklama: cap } : { foto: pth, kategori: kat }; }).concat(C.arr(data));
          }, 'Panel: galeriye ' + paths.length + ' fotoğraf eklendi');
        }).then(function (list) {
          busy(false); site.set('galeri', list); closeSheet(true);
          if (curPage() === 'fotograflar') rerender(); else location.hash = '#/fotograflar/' + kat;
          toast(paths.length + ' fotoğraf eklendi', 'Herkes 1-2 dakika içinde görecek.');
        }).catch(function (e) { busy(false); fail('Yüklenemedi', e); });
      });
    $('edFiles').onchange = function (e) {
      var files = Array.prototype.slice.call(e.target.files || []);
      if (!files.length) return;
      busy('Fotoğraflar hazırlanıyor…');
      files.reduce(function (p, file) {
        return p.then(function () { return shrink(file).then(function (r) { picked.push(r); }).catch(function () { /* açılmayanı atla */ }); });
      }, Promise.resolve()).then(function () {
        busy(false); sheetDirty = true;
        $('edPrev').innerHTML = picked.map(function (r) { return '<img src="' + r.preview + '" alt="">'; }).join('');
        $('edPickTxt').textContent = picked.length ? 'Daha Fazla Seç (' + picked.length + ' seçildi)' : 'Fotoğraf Seç';
        root.querySelector('.ed-err').hidden = true;
        e.target.value = '';
      });
    };
  }
  function movePhoto(gi, kat) {
    var x = site.data().galeri[gi];
    if (!x || !F_KAT[kat]) return;
    var orig = JSON.stringify(x);
    busy('Taşınıyor…');
    updateJson('data/galeri.json', function (data) {
      var list = C.arr(data), k = list.findIndex(function (y) { return JSON.stringify(y) === orig; });
      if (k < 0) throw { status: 'gone' };
      list[k].kategori = kat; return list;
    }, 'Panel: fotoğraf "' + F_KAT[kat] + '" bölümüne taşındı').then(function (list) {
      busy(false); site.set('galeri', list); rerender(); toast('Fotoğraf taşındı', '"' + F_KAT[kat] + '" bölümünde görünecek.');
    }).catch(function (e) { busy(false); fail('Taşınamadı', e).then(function (r) { if (r === 'gone') refresh('galeri'); }); });
  }
  function removePhoto(gi) {
    var x = site.data().galeri[gi];
    if (!x) return;
    var orig = JSON.stringify(x);
    dialog('Fotoğraf silinsin mi?', 'Bu fotoğraf sitedeki fotoğraflardan kaldırılacak.', 'Evet, sil', { danger: true }).then(function (ok) {
      if (!ok) return;
      busy('Siliniyor…');
      updateJson('data/galeri.json', function (data) {
        var list = C.arr(data), k = list.findIndex(function (y) { return JSON.stringify(y) === orig; });
        if (k < 0) throw { status: 'gone' };
        list.splice(k, 1); return list;
      }, 'Panel: galeriden fotoğraf silindi').then(function (list) {
        busy(false); site.set('galeri', list); rerender(); toast('Fotoğraf silindi');
      }).catch(function (e) { busy(false); fail('Silinemedi', e).then(function (r) { if (r === 'gone') refresh('galeri'); }); });
    });
  }

  /* ---------------- dernek bilgileri ---------------- */
  function openDernek(g) {
    var grp = DERNEK[g]; if (!grp) return;
    var d = site.data().dernek || {};
    form = { photo: { path: '', b64: '', preview: '' } };
    var root = openSheet(grp.title, '<p class="ed-intro">' + esc(grp.help) + '</p>' +
      grp.fields.map(function (f) { return fieldHtml(f, d[f.name] || ''); }).join(''), 'Kaydet', function () {
        var v = readForm(root, grp.fields);
        if (!v) return;
        if (v.canli_yayin && !C.ytEmbed(v.canli_yayin)) {
          var box = root.querySelector('[data-field="canli_yayin"]'), er = box.querySelector('.ed-err');
          box.classList.add('bad'); er.textContent = 'Bu bir YouTube video ya da canlı yayın adresi değil gibi görünüyor.'; er.hidden = false;
          box.scrollIntoView({ block: 'center' }); return;
        }
        busy('Kaydediliyor…');
        updateJson('data/dernek.json', function (data) {
          var o = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
          grp.fields.forEach(function (f) { o[f.name] = v[f.name]; });
          return o;
        }, 'Panel: ' + grp.title.toLocaleLowerCase('tr') + ' güncellendi').then(function (o) {
          busy(false); site.set('dernek', o); closeSheet(true); rerender();
          toast('Bilgiler kaydedildi', 'Herkes 1-2 dakika içinde görecek.');
        }).catch(function (e) { busy(false); fail('Kaydedilemedi', e); });
      });
    bindForm(root, 'dernek');
  }

  /* ---------------- "Ekle" seçimi (alttaki çubuk) ---------------- */
  function openChooser() {
    var opts = [['duyurular', 'news', 'Duyuru', 'Vefat, düğün, nişan, mevlit, toplantı, haber (takvime de girer)'],
      ['galeri', 'photo', 'Fotoğraf', 'Fotoğraflar bölümüne'], ['rehber', 'shop', 'İşletme', 'Esnaf Rehberine dükkân, usta, lokanta'],
      ['videolar', 'video', 'Video', 'YouTube ya da Instagram bağlantısı']];
    if (C.MARKET_GOSTER) opts.push(['pazar', 'bag', 'Market ilanı', 'Satılık, aranıyor, yardım']);
    var root = openSheet('Ne eklemek istersiniz?', '<div class="ed-choose">' + opts.map(function (o) {
      return '<button type="button" data-pick="' + o[0] + '">' + icon(o[1]) + '<b>' + o[2] + '</b><small>' + o[3] + '</small></button>';
    }).join('') + '</div>', '', null);
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick]'); if (!b) return;
      var col = b.getAttribute('data-pick');
      closeSheet(true).then(function () { if (col === 'galeri') openGalleryAdd(); else openForm(col, null); });
    });
  }

  /* ---------------- giriş ekranı ---------------- */
  function showLogin(msg) {
    document.documentElement.classList.add('ed-out');
    var s = $('edLogin');
    s.hidden = false;
    s.innerHTML = '<div class="ed-login-box"><img src="../images/logo-160.png" alt="" width="84" height="84">' +
      '<h1>Yönetici Girişi</h1>' +
      (msg ? '<p class="ed-login-msg">' + icon('warn') + '<span>' + esc(msg) + '</span></p>' : '') +
      '<p class="muted">Size gönderilen <b>giriş bağlantısına</b> dokunursanız kod sormadan girer. Bağlantı elinizde yoksa giriş kodunu ya da bağlantının tamamını buraya yapıştırın.</p>' +
      '<div class="ed-login-form"><div class="ed-field"><label class="ed-label" for="edKey">Giriş kodu ya da giriş bağlantısı</label>' +
      '<input id="edKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"><span class="ed-err" hidden></span></div>' +
      '<button type="button" class="btn btn-wide" id="edKeyOk">Giriş Yap</button></div>' +
      '<p class="small" style="margin-top:22px"><a href="../">‹ Siteye dön</a></p></div>';
    var inp = $('edKey'), err = s.querySelector('.ed-err');
    $('edKeyOk').onclick = function () {
      var k = cleanKey(inp.value).replace(/^.*[?&]k=/, '').replace(/[&#].*$/, '');   // bağlantının tamamı yapıştırılırsa da olur
      try { k = decodeURIComponent(k); } catch (e) { /* olduğu gibi */ }
      if (!k) { err.textContent = 'Lütfen giriş kodunu girin.'; err.hidden = false; inp.focus(); return; }
      busy('Kontrol ediliyor…');
      checkKey(k).then(function () {
        storeKey(k); keyInUrl(k);
        location.reload();
      }).catch(function (e) {
        busy(false);
        err.textContent = keyErr(e, k);
        err.hidden = false;
      });
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') $('edKeyOk').click(); });
  }
  // Giriş olmadıysa sebebi açıkça yazılır (Serhat'a iletilebilsin diye hata kodu da)
  function keyErr(e, k) {
    var s = e && e.status;
    if (s === 'net') return errText(e);
    if (k && !/^(github_pat_|ghp_)/.test(k)) return 'Bu geçerli bir giriş kodu değil gibi görünüyor. Kodun tamamını girdiğinizden emin olun.';
    if (s === 401) return 'Giriş kodu tanınmadı: eksik girilmiş, silinmiş ya da süresi dolmuş olabilir. (Hata 401)';
    if (s === 403 || s === 404) return 'Anahtar geçerli ama siteyi değiştirme izni yok. GitHub\'da anahtarda "Only select repositories → cesnigir-der" ve "Contents: Read and write" seçili olmalı. (Hata ' + s + ')';
    return 'Bu giriş kodu çalışmadı. (Hata ' + s + ')';
  }
  function checkKey(k) {
    return api('GET', '', null, k).then(function (r) {
      if (r && r.permissions && r.permissions.push === false) throw { status: 403 };
      return r;
    });
  }

  /* ---------------- Üyeler (#/uye) ----------------
     Üye hesapları yalnız buradan açılır ("Üye ol" yok). Kullanıcı adı ve şifre üyeye elden / telefonla iletilir.
     Şifre sıfırlama, kilit açma (5 hatalı denemede hesap 10 dakika kilitlenir), hesabı kapatma ve silme de burada.
     Altta üyelere özel duyuru / toplantı kararı / aidat bilgisi eklenir; bunlar sitede yalnız giriş yapan üyeye görünür.
     Veritabanı: araclar/supabase-uyeler.sql (yetki: forum_yetki, yani bu panelin giriş kodu). */
  var UROL = { uye: 'Üye', kurul: 'Yönetim Kurulu', yonetici: 'Yönetici' };
  var UTUR = { duyuru: 'Duyuru', karar: 'Toplantı kararı', aidat: 'Aidat' };
  var uyeV = null;
  function uSifre() {
    var w = ['kopru', 'cinar', 'ceviz', 'kiraz', 'badem', 'yayla', 'pinar', 'bugday', 'kekik', 'firat', 'harman', 'orman'];
    var r = new Uint32Array(2); crypto.getRandomValues(r);
    return w[r[0] % w.length] + String(1000 + r[1] % 9000);
  }
  function uKadi(ad) {
    var t = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'i̇': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' };
    return String(ad || '').toLocaleLowerCase('tr-TR').replace(/[çğıöşü]|i̇/g, function (c) { return t[c] || c; })
      .replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 30);
  }
  function uRolSec(name, v, kurulsuz) {
    return '<select name="' + name + '">' + Object.keys(UROL).filter(function (k) { return !kurulsuz || k !== 'yonetici'; }).map(function (k) {
      return '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + (kurulsuz ? (k === 'uye' ? 'Bütün üyeler' : 'Yalnız Yönetim Kurulu') : UROL[k]) + '</option>';
    }).join('') + '</select>';
  }
  /* Üyelerle yazışma: yalnız yönetime yazılanlar. Üyelerin kendi aralarındaki yazışma buraya gelmez; ancak şikâyet edilen
     yazışmanın son 20 mesajı "Şikâyetler" kutusunda görünür (araclar/supabase-uye-paylasim.sql). */
  function umBalon(benden, metin, t, kim) { return '<div class="uye-balon' + (benden ? ' ben' : '') + '"><p>' + esc(metin).replace(/\n/g, '<br>') + '</p><span>' + (kim ? esc(kim) + ' · ' : '') + esc(C.zaman(t)) + '</span></div>'; }
  function umYeni(x) { return C.arr(x.mesajlar).filter(function (m) { return m.yon === 'uye' && !m.okundu; }).length; }
  function umHtml(v) {
    var l = v.uyeler.filter(function (x) { return C.arr(x.mesajlar).length; }).sort(function (a, b) {
      return umYeni(b) - umYeni(a) || b.mesajlar[b.mesajlar.length - 1].id - a.mesajlar[a.mesajlar.length - 1].id;
    });
    var sik = C.arr(v.sikayetler).map(function (s) {
      return '<div class="ed-m-item"><div class="news-meta"><span class="badge" style="background:#D93025;color:#fff">Şikâyet</span><span>' + esc(C.zaman(s.created_at)) + '</span></div>' +
        '<p class="ed-m-by"><b>' + esc(s.eden) + '</b>, <b>' + esc(s.edilen) + '</b> adlı üyeyi şikâyet etti.</p><div class="uye-sohbet">' +
        C.arr(s.mesajlar).map(function (m) { return umBalon(m.eden, m.metin, m.created_at, m.eden ? s.eden : s.edilen); }).join('') + '</div>' +
        '<p class="small muted">Gerekirse <a href="#/uye">Üyeler</a> listesinden üyenin hesabını kapatabilirsiniz.</p>' +
        '<div class="ed-bar"><button type="button" class="ed-btn green" data-um="sikayet" data-id="' + (+s.id) + '">' + icon('check') + 'İnceledim, listeden kaldır</button></div></div>';
    }).join('');
    return (sik ? '<div class="ed-m-pend" style="margin-bottom:22px"><h2>Şikâyetler (' + v.sikayetler.length + ')</h2>' + sik + '</div>' : '') +
      (l.length ? '<div class="ed-m-pend" style="margin-bottom:22px"><h2>Üyelerden gelen mesajlar</h2><p class="small muted">Yalnız dernek yönetimine yazılanlar. Üyelerin kendi aralarındaki yazışmalar burada görünmez.</p>' + l.map(function (x) {
        var n = umYeni(x), son = x.mesajlar[x.mesajlar.length - 1].id;
        return '<details class="ed-m-item"' + (n ? ' open' : '') + '><summary><b>' + esc(x.ad_soyad) + '</b>' + (n ? '<span class="ed-uye-et red">' + n + ' yeni</span>' : '') + '</summary>' +
          '<div class="uye-sohbet">' + x.mesajlar.map(function (m) { return umBalon(m.yon === 'yonetim', m.metin, m.created_at); }).join('') + '</div>' + umForm(x, son) +
          '<div class="ed-bar">' + (n ? '<button type="button" class="ed-btn green" data-um="okundu" data-id="' + x.id + '" data-son="' + son + '">' + icon('check') + 'Okudum</button>' : '') +
          '<button type="button" class="ed-btn red" data-um="sil" data-id="' + x.id + '">' + icon('trash') + 'Yazışmayı sil</button></div></details>';
      }).join('') + '</div>' : '');
  }
  function umForm(x, son) {
    return '<form class="m-form" data-um-form="' + x.id + '" data-son="' + (son || 0) + '" novalidate><label class="m-l">' + esc(x.ad_soyad) + ' için mesaj<textarea name="metin" rows="3" maxlength="3000"></textarea></label>' +
      '<p class="m-err" role="alert" hidden></p><button type="submit" class="btn">' + icon('mail') + 'Gönder</button></form>';
  }
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-um-form]'); if (!f || !site) return;
    e.preventDefault();
    var err = f.querySelector('.m-err'), m = f.elements.metin.value.trim();
    if (!m) { err.textContent = 'Lütfen mesajınızı yazın.'; err.hidden = false; f.elements.metin.focus(); return; }
    busy('Gönderiliyor…');
    mRpc('uye_mesaj_cevap', { uye: f.getAttribute('data-um-form'), metin: m, son: +f.getAttribute('data-son') }).then(function () {
      busy(false); mPendT = 0; toast('Mesaj gönderildi', 'Üye, sayfasına girince görecek.'); uyeYenile();
    }).catch(function (er) { busy(false); err.textContent = errText(er); err.hidden = false; });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-um]'); if (!b || !site) return;
    e.preventDefault(); e.stopPropagation();
    var islem = b.getAttribute('data-um'), id = b.getAttribute('data-id');
    if (islem === 'yaz') {   // üye listesinden yeni yazışma
      var x = uyeV.uyeler.filter(function (u) { return u.id === id; })[0], k = b.closest('.uye-sat');
      if (x && !k.querySelector('form')) { k.appendChild(el(umForm(x, 0))); k.querySelector('textarea').focus(); }
      return;
    }
    (islem !== 'sil' ? Promise.resolve(true) : dialog('Yazışma silinsin mi?', 'Bu üyeyle yönetimin bütün yazışması iki tarafta da silinecek. Geri alınamaz.', 'Evet, sil', { danger: true })).then(function (ok) {
      if (!ok) return;
      busy('Kaydediliyor…');
      (islem === 'sikayet' ? mRpc('uye_sikayet_sil', { kayit: +id }) : mRpc('uye_mesaj_islem', { uye: id, islem: islem, son: +b.getAttribute('data-son') || 0 })).then(function () {
        busy(false); mPendT = 0; uyeYenile();
      }).catch(function (er) { busy(false); dialog('Yapılamadı', errText(er), 'Tamam', { single: true }); });
    });
  }, true);
  function uyeHtml(v, alt) {
    var u = v.uyeler.map(function (x) {
      return '<div class="ed-m-item uye-sat' + (x.aktif ? '' : ' kapali') + '"><div class="ed-m-head"><b>' + esc(x.ad_soyad) + '</b>' +
        (x.kilitli ? '<span class="ed-uye-et red">Kilitli</span>' : '') + (x.aktif ? '' : '<span class="ed-uye-et">Kapalı</span>') + '</div>' +
        '<p class="small" style="margin:4px 0 8px">Kullanıcı adı: <b>' + esc(x.kullanici_adi) + '</b> · Son giriş: ' + (x.son_giris ? esc(C.zaman(x.son_giris)) : 'hiç girmedi') + '</p>' +
        '<label class="small">Rolü: ' + uRolSec('rol', x.rol).replace('<select ', '<select data-uye-rol="' + x.id + '" ') + '</label>' +
        '<div class="ed-bar">' + (x.aktif ? '<button type="button" class="ed-btn" data-um="yaz" data-id="' + x.id + '">' + icon('mail') + 'Mesaj yaz</button>' : '') + '<button type="button" class="ed-btn" data-uye="sifre" data-id="' + x.id + '">' + icon('key') + 'Yeni şifre ver</button>' +
        (x.kilitli ? '<button type="button" class="ed-btn green" data-uye="kilit_ac" data-id="' + x.id + '">' + icon('check') + 'Kilidi aç</button>' : '') +
        (x.aktif ? '<button type="button" class="ed-btn" data-uye="kapat" data-id="' + x.id + '">' + icon('x') + 'Hesabı kapat</button>' :
          '<button type="button" class="ed-btn green" data-uye="ac" data-id="' + x.id + '">' + icon('check') + 'Hesabı aç</button>') +
        '<button type="button" class="ed-btn red" data-uye="sil" data-id="' + x.id + '">' + icon('trash') + 'Sil</button></div></div>';
    }).join('');
    var ic = v.icerik.map(function (i) {
      return '<div class="ed-m-item"><div class="ed-m-head"><b>' + esc(UTUR[i.tur] || 'Duyuru') + ' · ' + esc(i.baslik) + '</b><span>' + esc(C.zaman(i.created_at)) + '</span></div>' +
        '<p class="small muted" style="margin:2px 0 6px">' + (i.rol_en_az === 'uye' ? 'Bütün üyeler görür' : 'Yalnız Yönetim Kurulu görür') + '</p>' +
        (i.metin ? '<div class="ed-m-text">' + esc(i.metin) + '</div>' : '') + uekListe(i) +
        '<div class="ed-bar">' + ((i.ekler || []).length < UEK_EN_COK ? '<label class="ed-btn uek-sec">' + icon('plus') + 'Belge / fotoğraf ekle<input type="file" multiple accept="' + UEK_ACCEPT + '" data-uek-ekle="' + i.id + '" hidden></label>' : '') +
        '<button type="button" class="ed-btn red" data-uye="icsil" data-id="' + i.id + '">' + icon('trash') + 'Duyuruyu sil</button></div></div>';
    }).join('');
    // Üyeler sekmesinin alt sekmeleri: her birinde yalnız kendi bölümü çizilir
    if (alt === 'aidat' || alt === 'oylama' || alt === 'rehber') return '<div id="uyeDernekP" data-bolum="' + alt + '"><p class="muted">Yükleniyor…</p></div>';   // yonetim/uye-dernek.js
    if (alt !== 'duyuru') return '<details class="ed-m-pend ed-ac"' + (v.uyeler.length ? '' : ' open') + '><summary>' + icon('plus') + 'Yeni üye ekle</summary>' +
      '<p class="small muted">"Üye ol" düğmesi yok: hesapları yalnız siz açarsınız. Kullanıcı adını ve şifreyi üyeye kendiniz iletin.</p>' +
      '<form class="m-form" id="uyeEkle" novalidate>' +
      '<label class="m-l">Adı soyadı<input name="ad" maxlength="80" autocomplete="off"></label>' +
      '<label class="m-l">Kullanıcı adı<input name="kadi" maxlength="30" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="ornek: ahmet.yilmaz">' +
      '<span class="i-yardim">Yalnız harf, rakam ve nokta. Türkçe harfler kendiliğinden düzeltilir (ş → s).</span></label>' +
      '<label class="m-l">Rolü' + uRolSec('rol', 'uye') + '</label>' +
      '<label class="m-l">Şifre<input name="sifre" maxlength="72" autocomplete="off" value="' + uSifre() + '">' +
      '<span class="i-yardim">Hazır bir şifre yazıldı; isterseniz değiştirin (en az 6 karakter).</span></label>' +
      '<p class="m-err" role="alert" hidden></p><button type="submit" class="btn">' + icon('plus') + 'Üyeyi ekle</button></form></details>' +
      '<div class="ed-m-pend" id="udpUyeler"><h2>Üyeler (' + v.uyeler.length + ')</h2>' + (u || '<p>Henüz üye yok.</p>') + '</div>';
    return '<div class="ed-m-pend"><h2>Üyelere özel duyurular</h2>' +
      '<p class="small muted">Bunlar sitede yalnız giriş yapan üyelere görünür.</p>' +
      '<form class="m-form" id="uyeIcerik" novalidate>' +
      '<label class="m-l">Türü<select name="tur"><option value="duyuru">Duyuru</option><option value="karar">Toplantı kararı</option><option value="aidat">Aidat</option></select></label>' +
      '<label class="m-l">Başlık<input name="baslik" maxlength="160"></label>' +
      '<label class="m-l">Yazı<textarea name="metin" rows="5" maxlength="8000"></textarea></label>' +
      '<label class="m-l">Kimler görsün' + uRolSec('rol', 'uye', true) + '</label>' +
      '<div class="m-l">Belge ve fotoğraf (isteğe bağlı)<div class="uek-secilen" data-uek-secilen></div>' +
      '<label class="btn btn-light uek-sec">' + icon('plus') + '<span>Dosya seç</span><input type="file" multiple accept="' + UEK_ACCEPT + '" data-uek-form hidden></label>' +
      '<span class="i-yardim">Fotoğraf, PDF, Word ya da Excel. Dosya başına en çok 10 MB, bir duyuruya en çok ' + UEK_EN_COK + ' dosya. Fotoğraflar yüklenirken küçültülür. ' +
      'Dosyaları yalnız bu duyuruyu görebilen, giriş yapmış üyeler açabilir; herkese açık bağlantısı yoktur.</span></div>' +
      '<p class="m-err" role="alert" hidden></p><button type="submit" class="btn">' + icon('plus') + 'Duyuruyu ekle</button></form>' +
      (ic ? '<div style="margin-top:18px">' + ic + '</div>' : '') + '</div>';
  }
  /* Üye duyurularının ekleri (belge ve fotoğraf). Dosyalar gizli "uye-ek" kovasına gider; yükleme ve açma bağlantılarını
     "uye-ek" Edge Function'ı verir (C.uyeEk). Kurulum: araclar/supabase-uye-ekler.sql + supabase/functions/uye-ek. */
  var UEK_EN_COK = 10, UEK_MB = 10;
  var UEK_TIP = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  var UEK_ACCEPT = 'image/*,.pdf,.doc,.docx,.xls,.xlsx,' + Object.keys(UEK_TIP).map(function (k) { return UEK_TIP[k]; }).join(',');
  var uekSecilen = [], uekAdUrl = {};
  function uekUz(ad) { return String(ad || '').split('.').pop().toLowerCase(); }
  // dosyanın türü: 'foto' | belge tipi (mime) | null (desteklenmiyor)
  function uekTur(f) {
    if (/^image\//.test(f.type) || /^(jpe?g|png|webp|gif|heic|heif)$/.test(uekUz(f.name))) return 'foto';
    var t = UEK_TIP[uekUz(f.name)];
    return t || (Object.keys(UEK_TIP).some(function (k) { return UEK_TIP[k] === f.type; }) ? f.type : null);
  }
  function uekSecKontrol(files, varolan) {
    var ok = [], red = [];
    Array.prototype.forEach.call(files, function (f) {
      var t = uekTur(f);
      if (!t) red.push(f.name + ': bu tür dosya eklenemez (fotoğraf, PDF, Word ya da Excel olmalı).');
      else if (t !== 'foto' && f.size > UEK_MB * 1048576) red.push(f.name + ': ' + UEK_MB + ' MB\'tan büyük (' + C.boyutYaz(f.size) + ').');
      else if (varolan + ok.length >= UEK_EN_COK) red.push(f.name + ': bir duyuruya en çok ' + UEK_EN_COK + ' dosya eklenebilir.');
      else ok.push(f);
    });
    if (red.length) dialog('Bazı dosyalar eklenmedi', red.join('\n'), 'Tamam', { single: true });
    return ok;
  }
  function uekSecCiz(f) {
    var k = f.querySelector('[data-uek-secilen]'); if (!k) return;
    k.innerHTML = uekSecilen.map(function (x, n) {
      return '<div class="uek-s"><span>' + (uekTur(x) === 'foto' ? icon('photo') : icon('news')) + esc(x.name) + ' <small>' + esc(C.boyutYaz(x.size)) + '</small></span>' +
        '<button type="button" class="ed-btn" data-uek-cikar="' + n + '">' + icon('x') + 'Çıkar</button></div>';
    }).join('');
  }
  // Fotoğraf: uzun kenar 1600 (büyük) ve 480 (önizleme), JPEG
  function uekResim(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        function ciz(en, q) {
          return new Promise(function (ok2, no2) {
            var w = im.naturalWidth, h = im.naturalHeight, o = Math.min(1, en / Math.max(w, h)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(w * o)); c.height = Math.max(1, Math.round(h * o));
            var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
            c.toBlob(function (b) { if (b) ok2({ blob: b, w: c.width, h: c.height }); else no2(); }, 'image/jpeg', q);
          });
        }
        Promise.all([ciz(1600, 0.82), ciz(480, 0.72)]).then(function (r) { URL.revokeObjectURL(u); ok({ buyuk: r[0], kucuk: r[1] }); }, function () { URL.revokeObjectURL(u); no(); });
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(); };
      im.src = u;
    });
  }
  // Tek dosyayı yükleyip kaydeder
  function uekYukle(icerik, file) {
    var t = uekTur(file), ad = String(file.name || 'dosya').slice(0, 120);
    var hazir = t === 'foto' ? uekResim(file).catch(function () { throw { hata: ad + ': fotoğraf açılamadı (bu biçim desteklenmiyor olabilir; JPEG ya da PNG deneyin).' }; })
      : Promise.resolve(null);
    return hazir.then(function (r) {
      var blob = r ? r.buyuk.blob : file, tip = r ? 'image/jpeg' : t;
      if (r) ad = ad.replace(/\.[a-z0-9]+$/i, '') + '.jpg';
      return C.uyeEk({ islem: 'yukle', anahtar: getKey(), icerik: icerik, tip: tip, boyut: blob.size }).then(function (y) {
        return C.uyeEkGonder(y.yol, y.token, blob, tip).then(function () {
          return r ? C.uyeEkGonder(y.kucuk, y.kucuk_token, r.kucuk.blob, 'image/jpeg') : null;
        }).then(function () {
          return mRpc('uye_ek_ekle', { icerik: icerik, yol: y.yol, kucuk: r ? y.kucuk : null, ad: ad, tur: r ? 'foto' : 'belge', boyut: blob.size,
            genislik: r ? r.buyuk.w : null, yukseklik: r ? r.buyuk.h : null });
        });
      });
    }).catch(function (er) { throw { hata: er && er.hata && er.hata.indexOf(':') > 0 ? er.hata : ad + ': yüklenemedi' + (er && er.status === 'net' ? ' (internet bağlantısı yok).' : er && er.status === 404 ? ' (dosya ekleme henüz kurulmadı).' : '.') }; });
  }
  function uekHepsi(icerik, files) {
    var hatalar = [], n = 0;
    return files.reduce(function (p, f) {
      return p.then(function () {
        n++; busy('Dosya yükleniyor (' + n + ' / ' + files.length + ')…');
        return uekYukle(icerik, f).catch(function (er) { hatalar.push(er.hata); });
      });
    }, Promise.resolve()).then(function () { return hatalar; });
  }
  function uekListe(i) {
    var e = i.ekler || [];
    if (!e.length) return '';
    return '<div class="uek-panel">' + e.map(function (x) {
      return '<div class="uek-s">' + (x.tur === 'foto' ? '<img data-uek-p="' + x.id + '" alt="">' : icon('news')) +
        '<a data-uek-pa="' + x.id + '" target="_blank" rel="noopener">' + esc(x.ad) + '</a> <small>' + esc(C.boyutYaz(x.boyut)) + '</small>' +
        '<button type="button" class="ed-btn red" data-uek-sil="' + x.id + '">' + icon('trash') + 'Sil</button></div>';
    }).join('') + '</div>';
  }
  function uekPanelDoldur() {
    var h = $('uyeYonetim'); if (!h || !h.querySelector('[data-uek-pa]')) return;
    C.uyeEk({ islem: 'ac', anahtar: getKey() }).then(function (r) {
      var u = (r && r.ekler) || {};
      h.querySelectorAll('[data-uek-p]').forEach(function (im) { var x = u[im.getAttribute('data-uek-p')]; if (x) im.src = x.kucuk || x.url; });
      h.querySelectorAll('[data-uek-pa]').forEach(function (a) { var x = u[a.getAttribute('data-uek-pa')]; if (x) a.href = x.url; });
    }).catch(function () { /* önizleme olmadan da çalışır */ });
  }
  document.addEventListener('change', function (e) {
    var inp = e.target;
    if (!inp || inp.type !== 'file' || !site) return;
    if (inp.hasAttribute('data-uek-form')) {
      uekSecilen = uekSecilen.concat(uekSecKontrol(inp.files, uekSecilen.length)); inp.value = '';
      uekSecCiz(inp.form); return;
    }
    if (inp.hasAttribute('data-uek-ekle')) {
      var id = +inp.getAttribute('data-uek-ekle'), it = uyeV ? uyeV.icerik.filter(function (x) { return x.id === id; })[0] : null;
      var files = uekSecKontrol(inp.files, it ? (it.ekler || []).length : 0); inp.value = '';
      if (!files.length) return;
      uekHepsi(id, files).then(function (hatalar) {
        busy(false);
        if (hatalar.length) dialog('Bazı dosyalar yüklenemedi', hatalar.join('\n'), 'Tamam', { single: true });
        else toast('Eklendi', files.length + ' dosya');
        uyeYenile();
      });
    }
  });
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-uek-cikar]');
    if (c && site) { uekSecilen.splice(+c.getAttribute('data-uek-cikar'), 1); uekSecCiz(c.closest('form')); return; }
    var d = e.target.closest('[data-uek-sil]');
    if (!d || !site) return;
    e.preventDefault(); e.stopPropagation();
    dialog('Dosya silinsin mi?', 'Bu dosya duyurudan kaldırılacak ve silinecek. Geri alınamaz.', 'Evet, sil', { danger: true }).then(function (ok) {
      if (!ok) return;
      busy('Siliniyor…');
      C.uyeEk({ islem: 'sil', anahtar: getKey(), ek: +d.getAttribute('data-uek-sil') }).then(function () { busy(false); toast('Silindi', ''); uyeYenile(); })
        .catch(function (er) { busy(false); dialog('Yapılamadı', errText(er), 'Tamam', { single: true }); });
    });
  }, true);

  // Üyeler sekmesi (#/uye, #/uye/duyuru, /aidat, /oylama, /rehber) ile Gelen > Mesajlar'daki üye yazışmaları. Sekmeler arasında
  // geçerken son bilgi hemen çizilir; 15 saniyeden eskiyse arkadan yenilenir (yazılmakta olan form varsa üstüne çizilmez).
  var uyeT = 0;
  function uyeAlt() { var p = location.hash.split('/'); return p[1] === 'mesajlar' ? 'mesaj' : p[2] || ''; }
  function uyeCiz() {
    var h = $('uyeYonetim'), alt = uyeAlt(); if (!h || !uyeV) return;
    if (alt === 'mesaj') {
      h.innerHTML = umHtml(uyeV) || '<div class="ed-m-pend"><h2>Üyelerden gelen mesajlar</h2><p style="margin:8px 0 0">Üyelerden mesaj yok. Bir üyeye yazmak için <a href="#/uye">Üyeler</a> listesindeki "Mesaj yaz" düğmesine dokunun.</p></div>';
      return;
    }
    h.innerHTML = uyeHtml(uyeV, alt);
    if (alt === 'duyuru') { uekSecCiz($('uyeIcerik')); uekPanelDoldur(); }
    if ($('uyeDernekP') && window.CD_UYE_PANEL) window.CD_UYE_PANEL.ac();
  }
  function uyeAdmin(page, zorla) {
    if (page !== 'uye' && page !== 'mesajlar') return;
    if (!$('uyeYonetim')) return;
    if (!zorla && uyeV) { uyeCiz(); if (Date.now() - uyeT < 15000) return; }
    var bas = location.hash;
    mRpc('uye_yonetim', {}).then(function (v) {
      uyeV = v; uyeT = Date.now();
      var h = $('uyeYonetim'), a = document.activeElement;
      if (!zorla && (location.hash !== bas || (h && h.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))) return;
      uyeCiz();
    }).catch(function (er) {
      var h = $('uyeYonetim'); if (!h) return;
      h.innerHTML = '<p class="m-err">' + esc(er && er.status === 404 ? 'Üyelik veritabanı henüz kurulmadı (araclar/supabase-uyeler.sql).' : errText(er)) + '</p>';
    });
  }
  function uyeYenile() { uyeAdmin(curPage(), true); }

  /* ---------------- Telefon bildirimleri (Masa > Bildirim) ----------------
     Kaç cihaz bildirim alıyor (iPhone/iPad, Android/Chrome), son gönderilenler ve panelden özel bildirim gönderme.
     Sayılar kişi değil cihazdır. Abone adresleri hiç gösterilmez; sayıları "bildirim" Edge Function'ı panelin giriş koduyla verir.
     Özel bildirim: 08.00-22.30 arası, günde en çok 2 ve günlük 5 sınırına sayılır; link yalnız site içi. Önce "Bu cihaza dene",
     sonra "Herkese gönder" + onay penceresi. Kurallar fonksiyondadır: supabase/functions/bildirim (islem panel / ozel). */
  var BIL_URL = C.MEYDAN.url.replace(/\/rest\/v1$/, '') + '/functions/v1/bildirim';
  var BIL_SAYFA = [['', 'Ana sayfa'], ['#/duyurular', 'Duyurular'], ['#/etkinlikler', 'Takvim'], ['#/fotograflar', 'Galeri'],
    ['#/meydan', 'Sizden Gelenler'], ['#/oyun', 'Oyun Odası'], ['#/pazar', 'Market'], ['#/rehber', 'Esnaf Rehberi'], ['#/tarihimiz', 'Tarihimiz']];
  var bilV = null, bilDuy = [], bilEp = null;
  function bilIstek(b) {
    b.anahtar = getKey();
    return fetch(BIL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.MEYDAN.key }, body: JSON.stringify(b), cache: 'no-store' })
      .catch(function () { throw { status: 'net' }; })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw { status: r.status, hata: j && j.hata }; return j; }); });
  }
  function bilHata(er) { return er && er.hata && er.hata.length > 8 ? er.hata : er && er.status === 403 ? 'Bu giriş kodunun bildirim gönderme izni yok.' : errText(er); }
  // bu tarayıcının kendi aboneliği (sitede "bildirim al" demişse): "Bu cihaza dene" için
  function bilBenim() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return Promise.resolve(null);
    return navigator.serviceWorker.getRegistration('/').then(function (r) { return r && r.pushManager ? r.pushManager.getSubscription() : null; })
      .then(function (s) { return s ? s.endpoint : null; }).catch(function () { return null; });
  }
  function bilDuyId(x) { return C.shareId('d', x); }
  function bilKisaZaman(z) {
    var d = new Date(z), g = new Date(), dun = new Date(Date.now() - 864e5);
    var s = C.pad(d.getHours()) + '.' + C.pad(d.getMinutes());
    if (d.toDateString() === g.toDateString()) return 'Bugün ' + s;
    if (d.toDateString() === dun.toDateString()) return 'Dün ' + s;
    return d.getDate() + ' ' + ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'][d.getMonth()] + ' ' + s;
  }
  var BIL_TUR = { 'Özel': 'Panelden', 'Vefat': 'Vefat', 'Duyuru': 'Duyuru', 'Haber': 'Haber', 'Tebrik': 'Tebrik', 'Tarihten': 'Tarihten' };
  function bilHtml(v) {
    ['toplam', 'apple', 'android', 'diger', 'yeni7', 'bugun', 'sinir', 'ozel_bugun', 'ozel_sinir', 'sorunlu'].forEach(function (k) { v[k] = +v[k] || 0; });
    var kalan = Math.max(0, Math.min(v.ozel_sinir - v.ozel_bugun, v.sinir - v.bugun));
    var son = (v.son || []).map(function (k) {
      return '<li><span class="bil-z">' + esc(bilKisaZaman(k.zaman)) + '</span><span class="bil-t">' + esc(BIL_TUR[k.tur] || k.tur) + '</span>' +
        '<span class="bil-b">' + esc(k.baslik) + '</span><span class="bil-k">' + (+k.kisi || 0) + ' cihaz</span></li>';
    }).join('');
    var linkSec = '<select name="link">' + BIL_SAYFA.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[1]) + '</option>'; }).join('') +
      (bilDuy.length ? '<optgroup label="Son duyurular">' + bilDuy.map(function (x) { return '<option value="/?d=' + esc(encodeURIComponent(bilDuyId(x))) + '">' + esc((function (t) { return t.length > 60 ? t.slice(0, 58) + '…' : t; })(C.vefatAd(x) ? 'Vefat: ' + C.vefatAd(x) : String(x.baslik))) + '</option>'; }).join('') + '</optgroup>' : '') +
      '<option value="*">Başka bir site sayfası (link yapıştır)</option></select>';
    return '<div class="ed-m-pend bil-p"><div class="sec-head" style="margin:0"><h2>' + icon('bell') + ' Telefon bildirimleri</h2>' +
      '<button type="button" class="ed-btn" data-bilp="yenile">Yenile</button></div>' +
      '<div class="bil-sayilar"><div><b>' + v.toplam + '</b><span>cihaz bildirim alıyor</span></div>' +
      '<div><b>' + v.apple + '</b><span>iPhone / iPad</span></div><div><b>' + v.android + '</b><span>Android / Chrome</span></div>' +
      (v.diger ? '<div><b>' + v.diger + '</b><span>bilgisayar / diğer</span></div>' : '') + '</div>' +
      '<p class="small muted" style="margin:8px 0 0">Sayılar kişi değil <b>cihaz</b> sayısıdır: bir kişi hem telefonunda hem tabletinde açtıysa 2 sayılır. Kimin abone olduğu görünmez.</p>' +
      '<ul class="bil-bilgi small">' +
      '<li>Son 7 günde yeni abone: <b>' + v.yeni7 + '</b></li>' +
      '<li>Bugün giden bildirim: <b>' + v.bugun + ' / ' + v.sinir + '</b> (vefat ilanları sayılmaz)</li>' +
      '<li>Bugün panelden gönderilen: <b>' + v.ozel_bugun + ' / ' + v.ozel_sinir + '</b></li>' +
      '<li>Son başarılı gönderim: <b>' + (v.son_basari ? esc(bilKisaZaman(v.son_basari)) : 'henüz yok') + '</b></li>' +
      (v.sorunlu ? '<li>Son gönderimde ulaşılamayan cihaz: <b>' + v.sorunlu + '</b> <span class="muted">(telefon kapalı ya da bildirim kapatılmış olabilir; 10 kez ulaşılamazsa listeden kendiliğinden çıkar)</span></li>' : '') +
      '</ul>' +
      '<h3 class="bil-h3">Özel bildirim gönder</h3>' +
      '<form class="m-form" id="bilForm" novalidate>' +
      '<label class="m-l">Başlık<input name="baslik" maxlength="50" placeholder="ornek: Çeşnigir-Der duyurusu" value="Çeşnigir-Der duyurusu"><span class="i-yardim"><span data-bil-say="baslik">0</span> / 50</span></label>' +
      '<label class="m-l">Yazı<textarea name="metin" rows="3" maxlength="150" placeholder="ornek: Cumartesi 14.00\'te dernek binasında toplantımız var. Ayrıntılar sitede."></textarea><span class="i-yardim"><span data-bil-say="metin">0</span> / 150</span></label>' +
      '<label class="m-l">Bildirime dokununca ne açılsın' + linkSec + '</label>' +
      '<label class="m-l" data-bil-link hidden>Site linki<input name="linkel" maxlength="300" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="https://cesnigirder.org/…"><span class="i-yardim">Yalnız cesnigirder.org içindeki bir sayfa olabilir.</span></label>' +
      '<div class="m-l">Telefonda böyle görünecek<div class="bil-onizle"><img src="' + '../images/ikon-192.png" alt="" onerror="this.style.visibility=\'hidden\'"><div><small>cesnigirder.org · şimdi</small><b data-bil-on="baslik"></b><span data-bil-on="metin"></span></div></div></div>' +
      '<p class="bil-uyari small" data-bil-uyari hidden></p>' +
      '<p class="small muted" style="margin:0">Kısa ve sade yazın. BÜYÜK HARF, çok ünlem ve "tıklayın, kazanın" gibi sözler Android\'de bildirimin <b>"olası spam"</b> diye gizlenmesine yol açabilir. ' +
      'Gece (22.30-08.00) gönderilmez. Bugün daha <b>' + kalan + '</b> özel bildirim gönderebilirsiniz.</p>' +
      '<p class="m-err" role="alert" hidden></p>' +
      '<div class="ed-bar big">' + (bilEp ? '<button type="button" class="ed-btn" data-bilp="dene">' + icon('bell') + 'Önce bu cihaza dene</button>' : '') +
      '<button type="submit" class="ed-btn green"' + (kalan && v.saat_uygun && v.toplam ? '' : ' disabled') + '>' + icon('check') + 'Herkese gönder (' + v.toplam + ' cihaz)</button></div>' +
      (!bilEp ? '<p class="small muted" style="margin:8px 0 0">Göndermeden önce kendi telefonunuzda görmek isterseniz: bu paneli bildirim açık olan telefonunuzdan açın; "Önce bu cihaza dene" düğmesi çıkar.</p>' : '') +
      (!v.saat_uygun ? '<p class="small" style="margin:8px 0 0;color:#B42318">Şu an gece saatleri: herkese gönderim sabah 08.00\'de açılır.</p>' : '') +
      '</form>' +
      (son ? '<h3 class="bil-h3">Son gönderilen bildirimler</h3><ul class="bil-son">' + son + '</ul>' : '') + '</div>';
  }
  function bilFormOku(f) {
    var sec = f.elements.link.value, link = sec === '*' ? f.elements.linkel.value.trim() : sec;
    return { baslik: f.elements.baslik.value.replace(/\s+/g, ' ').trim(), metin: f.elements.metin.value.replace(/\s+/g, ' ').trim(), link: link, sec: sec };
  }
  function bilOnizle(f) {
    var v = bilFormOku(f);
    f.querySelector('[data-bil-on="baslik"]').textContent = v.baslik || 'Başlık';
    f.querySelector('[data-bil-on="metin"]').textContent = v.metin || 'Bildirim yazısı';
    f.querySelector('[data-bil-say="baslik"]').textContent = v.baslik.length;
    f.querySelector('[data-bil-say="metin"]').textContent = v.metin.length;
    f.querySelector('[data-bil-link]').hidden = v.sec !== '*';
    var t = v.baslik + ' ' + v.metin, harf = t.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü]/g, ''), buyuk = t.replace(/[^A-ZÇĞİÖŞÜ]/g, '').length;
    var u = [];
    if (harf.length > 12 && buyuk / harf.length > 0.5) u.push('Yazının çoğu BÜYÜK HARF. Normal yazım daha güvenilir görünür.');
    if (/!{2,}/.test(t) || (t.match(/!/g) || []).length > 2) u.push('Çok ünlem var. Bir tane yeter.');
    if (/https?:\/\/|www\./i.test(t)) u.push('Yazının içine link koymayın; linki "ne açılsın" kısmından seçin.');
    var w = f.querySelector('[data-bil-uyari]'); w.hidden = !u.length; w.textContent = u.join(' ');
  }
  function bilDenetle(f) {
    var v = bilFormOku(f), err = f.querySelector('.m-err');
    function hata(t, n) { err.textContent = t; err.hidden = false; if (n) f.elements[n].focus(); return null; }
    if (v.baslik.length < 3) return hata('Lütfen bir başlık yazın.', 'baslik');
    if (v.metin.length < 5) return hata('Lütfen bildirim yazısını yazın.', 'metin');
    if (v.sec === '*' && !/^https:\/\/(www\.)?cesnigirder\.org(\/|$)/i.test(v.link)) return hata('Link cesnigirder.org ile başlamalı (https://cesnigirder.org/…).', 'linkel');
    err.hidden = true;
    return v;
  }
  function bilYukle() {
    var h = $('bilYonetim'); if (!h) return;
    if (!bilV) h.innerHTML = '<div class="ed-m-pend"><p class="muted" style="margin:0">Bildirim bilgileri yükleniyor…</p></div>';
    var duy = fetch('../' + 'data/duyurular.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (l) { bilDuy = C.arr(l).filter(function (x) { return x && x.baslik && !C.ileriTarihli(x); }).slice(0, 8); }).catch(function () { bilDuy = []; });
    Promise.all([bilIstek({ islem: 'panel' }), bilBenim(), duy]).then(function (r) {
      bilV = r[0]; bilEp = r[1];
      var h2 = $('bilYonetim'); if (!h2) return;
      // yazılanı kaybetme (Yenile'ye basınca)
      var f0 = $('bilForm'), eski = f0 ? { b: f0.elements.baslik.value, m: f0.elements.metin.value, l: f0.elements.link.value, e: f0.elements.linkel.value } : null;
      h2.innerHTML = bilHtml(bilV);
      var f = $('bilForm');
      if (eski) { f.elements.baslik.value = eski.b; f.elements.metin.value = eski.m; f.elements.link.value = eski.l; f.elements.linkel.value = eski.e; if (f.elements.link.selectedIndex < 0) f.elements.link.selectedIndex = 0; }
      bilOnizle(f);
    }).catch(function (er) {
      var h2 = $('bilYonetim'); if (!h2) return;
      h2.innerHTML = '<div class="ed-m-pend"><h2>' + icon('bell') + ' Telefon bildirimleri</h2><p class="m-err">' +
        esc(er && er.status === 400 ? 'Bildirim bilgileri için sunucu güncellemesi henüz yapılmadı.' : bilHata(er)) + '</p></div>';
    });
  }
  document.addEventListener('input', function (e) { var f = e.target.form; if (f && f.id === 'bilForm') bilOnizle(f); });
  document.addEventListener('change', function (e) { var f = e.target.form; if (f && f.id === 'bilForm') bilOnizle(f); });
  function bilGonder(f, deneme) {
    var v = bilDenetle(f); if (!v || !bilV) return;
    var b = { islem: 'ozel', baslik: v.baslik, metin: v.metin, link: v.link };
    var once = deneme ? Promise.resolve(true) : dialog('Bildirim herkese gönderilsin mi?',
      v.baslik + '\n' + v.metin + '\n\nBu bildirim ' + bilV.toplam + ' cihaza hemen gidecek. Gönderildikten sonra geri alınamaz.', 'Evet, gönder');
    once.then(function (ok) {
      if (!ok) return;
      if (deneme) { b.deneme = true; b.endpoint = bilEp; }
      busy(deneme ? 'Bu cihaza gönderiliyor…' : 'Bildirim gönderiliyor…');
      bilIstek(b).then(function (r) {
        busy(false);
        if (deneme) toast('Deneme gönderildi', 'Birkaç saniye içinde bu cihaza gelir.');
        else {
          dialog('Bildirim gönderildi', r.kisi + ' cihaza ulaştı' + (r.toplam > r.kisi ? ' (' + (r.toplam - r.kisi) + ' cihaza şu an ulaşılamadı; telefonu kapalı ya da bildirimi kapatmış olabilir).' : '.'), 'Tamam', { single: true });
          f.elements.metin.value = '';
        }
        bilYukle();
      }).catch(function (er) { busy(false); dialog('Gönderilemedi', bilHata(er), 'Tamam', { single: true }); bilYukle(); });
    });
  }
  document.addEventListener('submit', function (e) {
    if (!e.target || e.target.id !== 'bilForm' || !site) return;
    e.preventDefault(); bilGonder(e.target, false);
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-bilp]'); if (!b || !site) return;
    e.preventDefault();
    if (b.getAttribute('data-bilp') === 'yenile') bilYukle();
    else bilGonder($('bilForm'), true);
  });

  /* ---------------- Oyun Odası sohbeti (#/oyun/sohbet, eski #/kahve): sohbet moderasyonu ----------------
     Genel sohbetin ve oyun masalarındaki sohbetlerin mesajları burada birlikte görünür ("Masa 57" etiketi masadan gelendir).
     Sohbet sayfasının üstünde yalnız yöneticinin gördüğü kutu: son mesajlar (bildirilenler en üstte), her mesajda
     "Sil", "1 gün sustur" ve "Engelle" (kalıcı; aynı adres 30 gün yazamaz). Susturulanlar listesinde "Susturmayı kaldır".
     3 kişi bildiren mesaj sitede kendiliğinden gizlenir; burada "Gizlendi" yazar, "Geri aç" ile yeniden yayınlanır.
     Veritabanı: araclar/supabase-kahve.sql (kahve_yonetim, kahve_islem). */
  function kahveAdmin(page) {
    if (page !== 'sohbet') return;   // Oyun Odası > Sohbet
    var kutu = $('kahveKutu'); if (!kutu) return;
    var host = $('edKahve');
    if (!host) { kutu.parentNode.insertBefore(el('<div id="edKahve" class="ed-m-pend" style="margin-bottom:22px"><p class="muted">Sohbet yönetimi yükleniyor…</p></div>'), kutu); host = $('edKahve'); }
    mRpc('kahve_yonetim', {}).then(function (v) {
      var h = $('edKahve'); if (!h) return;
      var ms = C.arr(v && v.mesajlar), su = C.arr(v && v.susturulanlar);
      ms.sort(function (a, b) { return (b.bildirim > 0) - (a.bildirim > 0) || b.id - a.id; });
      var bil = ms.filter(function (m) { return m.bildirim > 0; }).length;
      h.innerHTML = '<div class="sec-head" style="margin:0"><h2>' + icon('warn') + ' Sohbet yönetimi' + (bil ? ' · ' + bil + ' bildirilen mesaj' : '') + '</h2>' +
        '<button type="button" class="ed-btn" data-kahve-yenile>Yenile</button></div>' +
        '<p class="small muted">Bu kutuyu yalnız yöneticiler görür. Kötü mesajı silin; yazan devam ederse 1 gün susturun ya da engelleyin.</p>' +
        (su.length ? '<div style="margin:10px 0"><b>Susturulanlar:</b> ' + su.map(function (k) {
          var kal = new Date(k.susturma).getFullYear() > new Date().getFullYear() + 5;
          return '<span class="ed-kahve-su">' + esc(k.ad) + ' (' + (kal ? 'kalıcı' : '24 saat') + ') ' +
            '<button type="button" class="ed-btn" data-kahve="ac" data-k="' + esc(k.k) + '">Susturmayı kaldır</button></span>';
        }).join(' ') + '</div>' : '') +
        (ms.length ? '<div class="ed-kahve-liste">' + ms.slice(0, 80).map(function (m) {
          var etiket = m.durum === 'gizli' ? '<span class="badge" style="background:#D93025;color:#fff">Gizlendi (' + m.bildirim + ' bildirim)</span>' :
            m.bildirim > 0 ? '<span class="badge" style="background:#F5A623;color:#231A14">' + m.bildirim + ' bildirim</span>' : '';
          if (m.masa) etiket += '<span class="badge" style="background:#1F5A8C;color:#fff">Masa ' + (+m.masa) + '</span>';
          return '<div class="ed-m-item"><div class="news-meta">' + etiket + '<span>' + esc(C.zaman(m.zaman)) + '</span></div>' +
            '<p class="ed-m-by"><b>' + esc(m.ad) + '</b></p><div class="ed-m-text">' + esc(m.metin) + '</div><div class="ed-bar">' +
            (m.durum === 'gizli' ? '<button type="button" class="ed-btn green" data-kahve="geri" data-id="' + m.id + '">' + icon('check') + 'Geri aç</button>' : '') +
            '<button type="button" class="ed-btn red" data-kahve="sil" data-id="' + m.id + '">' + icon('trash') + 'Sil</button>' +
            '<button type="button" class="ed-btn" data-kahve="sustur" data-id="' + m.id + '">1 gün sustur</button>' +
            '<button type="button" class="ed-btn red" data-kahve="engelle" data-id="' + m.id + '">Engelle</button></div></div>';
        }).join('') + '</div>' : '<p style="margin:8px 0 0">Sohbette henüz mesaj yok.</p>');
    }).catch(function (er) {
      var h = $('edKahve'); if (!h) return;
      h.innerHTML = '<p class="m-err">' + esc(er && er.status === 404 ? 'Sohbet veritabanı henüz kurulmadı (araclar/supabase-kahve.sql).' : errText(er)) + '</p>';
    });
  }
  var KAHVE_SOR = {
    sil: ['Mesaj silinsin mi?', 'Mesaj sohbetten kaldırılacak.', 'Evet, sil'],
    sustur: ['1 gün susturulsun mu?', 'Bu mesaj silinir ve yazan kişi 24 saat sohbete yazamaz.', 'Evet, sustur'],
    engelle: ['Kalıcı olarak engellensin mi?', 'Bu kişinin son 24 saatteki mesajları silinir, bir daha yazamaz. Aynı internet adresinden 30 gün yeni adla da yazamaz.', 'Evet, engelle']
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-kahve], [data-kahve-yenile]');
    if (!b || !site) return;
    e.preventDefault(); e.stopPropagation();
    if (b.hasAttribute('data-kahve-yenile')) { kahveAdmin('sohbet'); return; }
    var islem = b.getAttribute('data-kahve'), sor = KAHVE_SOR[islem];
    (sor ? dialog(sor[0], sor[1], sor[2], { danger: true }) : Promise.resolve(true)).then(function (ok) {
      if (!ok) return;
      busy('Kaydediliyor…');
      var body = { islem: islem };
      if (b.getAttribute('data-id')) body.mesaj = +b.getAttribute('data-id'); else body.kisi = b.getAttribute('data-k');
      mRpc('kahve_islem', body).then(function () {
        busy(false); toast(islem === 'sil' ? 'Mesaj silindi' : islem === 'geri' ? 'Mesaj yeniden yayında' : islem === 'ac' ? 'Susturma kaldırıldı' : islem === 'sustur' ? '1 gün susturuldu' : 'Engellendi', '');
        kahveAdmin('sohbet');
      }).catch(function (er) { busy(false); dialog('Yapılamadı', errText(er), 'Tamam', { single: true }); });
    });
  }, true);
  function uyeHataYaz(er) { return er && er.message && /kullanıcı adı|şifre/.test(er.message) ? er.message.charAt(0).toUpperCase() + er.message.slice(1) + '.' : errText(er); }
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || (f.id !== 'uyeEkle' && f.id !== 'uyeIcerik') || !site) return;
    e.preventDefault();
    var err = f.querySelector('.m-err');
    function hata(t, n) { err.textContent = t; err.hidden = false; if (n) f.elements[n].focus(); }
    if (f.id === 'uyeEkle') {
      var ad = f.elements.ad.value.trim(), k = uKadi(f.elements.kadi.value.trim() || ad), s = f.elements.sifre.value.trim(), rol = f.elements.rol.value;
      if (ad.length < 2) return hata('Lütfen üyenin adını soyadını yazın.', 'ad');
      if (k.length < 3) return hata('Kullanıcı adı en az 3 harf olmalı.', 'kadi');
      if (s.length < 6) return hata('Şifre en az 6 karakter olmalı.', 'sifre');
      err.hidden = true; busy('Üye ekleniyor…');
      mRpc('uye_ekle', { kullanici_adi: k, ad_soyad: ad, rol: rol, sifre: s }).then(function () {
        busy(false);
        dialog('Üye eklendi', ad + ' için giriş bilgileri:\nKullanıcı adı: ' + k + '\nŞifre: ' + s + '\n\nBunu üyeye iletin. Şifre bir daha gösterilmez; unutulursa "Yeni şifre ver" ile yenisini verirsiniz.', 'Tamam', { single: true });
        uyeYenile();
      }).catch(function (er) { busy(false); hata(uyeHataYaz(er)); });
      return;
    }
    var b = f.elements.baslik.value.trim();
    if (b.length < 2) return hata('Lütfen bir başlık yazın.', 'baslik');
    err.hidden = true; busy('Ekleniyor…');
    var dosyalar = uekSecilen.slice();
    mRpc('uye_icerik_ekle', { tur: f.elements.tur.value, baslik: b, metin: f.elements.metin.value.trim(), rol_en_az: f.elements.rol.value }).then(function (id) {
      uekSecilen = [];
      return (dosyalar.length ? uekHepsi(+id, dosyalar) : Promise.resolve([])).then(function (hatalar) {
        busy(false);
        if (hatalar.length) dialog('Duyuru eklendi, bazı dosyalar yüklenemedi', hatalar.join('\n') + '\n\nDuyurunun altındaki "Belge / fotoğraf ekle" ile tekrar deneyebilirsiniz.', 'Tamam', { single: true });
        else toast('Duyuru eklendi', dosyalar.length ? dosyalar.length + ' dosyayla, yalnız giriş yapan üyeler görür' : 'Yalnız giriş yapan üyeler görür');
        uyeYenile();
      });
    }).catch(function (er) { busy(false); hata(errText(er)); });
  }, true);
  document.addEventListener('input', function (e) {
    var f = e.target.form;
    if (!f || f.id !== 'uyeEkle' || e.target.name !== 'ad') return;
    var kd = f.elements.kadi;
    if (!kd.dataset.el) kd.value = uKadi(e.target.value);
  });
  document.addEventListener('input', function (e) { if (e.target.name === 'kadi' && e.target.form && e.target.form.id === 'uyeEkle') e.target.dataset.el = '1'; });
  document.addEventListener('change', function (e) {
    var s = e.target.closest && e.target.closest('[data-uye-rol]');
    if (!s || !site) return;
    busy('Kaydediliyor…');
    mRpc('uye_islem', { kayit: s.getAttribute('data-uye-rol'), islem: 'guncelle', rol: s.value }).then(function () {
      busy(false); toast('Rol değişti', UROL[s.value]);
    }).catch(function (er) { busy(false); dialog('Yapılamadı', errText(er), 'Tamam', { single: true }); uyeYenile(); });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-uye]');
    if (!b || !site) return;
    e.preventDefault(); e.stopPropagation();
    var islem = b.getAttribute('data-uye'), id = b.getAttribute('data-id');
    var x = uyeV ? uyeV.uyeler.filter(function (u) { return u.id === id; })[0] : null, ad = x ? x.ad_soyad : '';
    var yeni = islem === 'sifre' ? uSifre() : '';
    var soru = islem === 'sil' ? dialog('Üye silinsin mi?', ad + ' adlı üyenin hesabı, aidat kayıtlarıyla birlikte silinecek. Geri alınamaz.', 'Evet, sil', { danger: true }) :
      islem === 'icsil' ? dialog('Duyuru silinsin mi?', 'Bu üye duyurusu ve ekli dosyaları silinecek. Geri alınamaz.', 'Evet, sil', { danger: true }) :
      islem === 'kapat' ? dialog('Hesap kapatılsın mı?', ad + ' giriş yapamaz. Sonra "Hesabı aç" ile tekrar açabilirsiniz.', 'Evet, kapat', { danger: true }) :
      islem === 'sifre' ? dialog('Yeni şifre verilsin mi?', ad + ' için yeni şifre: ' + yeni + '\nEski şifre çalışmaz olur, açık oturumları kapanır.', 'Evet, yeni şifreyi ver') :
      Promise.resolve(true);
    soru.then(function (ok) {
      if (!ok) return;
      busy('Kaydediliyor…');
      var p = islem === 'icsil' ? C.uyeEk({ islem: 'icerik_sil', anahtar: getKey(), icerik: +id }).catch(function (er) {
          if (er && er.status === 404) return mRpc('uye_icerik_sil', { kayit: +id });   // ek fonksiyonu kurulmadıysa
          throw er;
        }) : mRpc('uye_islem', { kayit: id, islem: islem, sifre: yeni || null });
      p.then(function () {
        busy(false);
        if (islem === 'sifre') dialog('Yeni şifre verildi', ad + '\nKullanıcı adı: ' + (x ? x.kullanici_adi : '') + '\nYeni şifre: ' + yeni + '\n\nBunu üyeye iletin.', 'Tamam', { single: true });
        else toast(islem === 'sil' || islem === 'icsil' ? 'Silindi' : islem === 'kilit_ac' ? 'Kilit açıldı' : 'Kaydedildi', '');
        uyeYenile();
      }).catch(function (er) { busy(false); dialog('Yapılamadı', errText(er), 'Tamam', { single: true }); });
    });
  }, true);

  /* ---------------- iskelet ---------------- */
  function chrome() {
    // giriş bağlantısı ve çıkış: sekmelerde değil, sayfanın en altında (az kullanılır)
    var fb = document.querySelector('.footer-bottom');
    if (fb) fb.insertAdjacentHTML('beforeend', ' · <button type="button" class="ed-flink" id="edCopy">Başka bir yöneticiye giriş bağlantısı ver</button>' +
      ' · <button type="button" class="ed-flink" id="edLogout">Bu telefondan çıkış yap</button>');

    document.body.insertAdjacentHTML('beforeend',
      '<div class="ed-dock"><button type="button" class="btn ed-dock-add" id="edAdd">' + icon('plus') + 'Ekle</button></div>' +
      '<div id="edSheet" class="ed-sheet" hidden></div>' +
      '<div id="edLogin" class="ed-login" hidden></div>' +
      '<div id="edToast" class="ed-toast" role="status" aria-live="polite" hidden></div>' +
      '<div id="edBusy" class="ed-over" hidden><div class="ed-over-box"><div class="ed-spin" aria-hidden="true"></div><p id="edBusyText">Kaydediliyor…</p>' +
      '<p class="muted small">Lütfen bu sayfayı kapatmayın.</p></div></div>' +
      '<div id="edAsk" class="ed-over" role="alertdialog" aria-modal="true" aria-labelledby="edAskTitle" hidden><div class="ed-over-box">' +
      '<h2 id="edAskTitle"></h2><p id="edAskText" class="muted"></p><div class="ed-ask-btns">' +
      '<button type="button" id="edAskYes" class="btn btn-wide"></button><button type="button" id="edAskNo" class="btn btn-light btn-wide">Vazgeç</button></div></div></div>');

    $('edAdd').onclick = openChooser;
    $('edCopy').onclick = function () {
      var root = openSheet('Yöneticiye giriş bağlantısı', '<p class="ed-help" style="margin-top:0">Bağlantıya dokunan kişi kod sormadan yönetim paneline girer. ' +
        '<b>Yalnız güvendiğiniz, yönetici olacak kişiye gönderin:</b> bağlantıya sahip olan herkes siteyi değiştirebilir.</p>' +
        '<div class="ed-field"><label class="ed-label" for="edLinkAd">Bağlantı kimin için?</label><input id="edLinkAd" type="text" maxlength="30" placeholder="Örnek: Bekir">' +
        '<p class="ed-help">Adını yazarsanız yaptığı değişiklikler kayıtta adıyla görünür ("Panel (Bekir): duyuru eklendi").</p></div>' +
        '<div class="ed-bar big"><button type="button" class="ed-btn green" id="edLinkWa">' + icon('link') + 'WhatsApp ile gönder</button>' +
        '<button type="button" class="ed-btn" id="edLinkKop">Bağlantıyı kopyala</button></div>', '', null);
      function link() {
        var a = root.querySelector('#edLinkAd').value.trim();
        return location.href.split(/[?#]/)[0] + '?k=' + encodeURIComponent(getKey()) + (a ? '&ad=' + encodeURIComponent(a) : '');
      }
      root.querySelector('#edLinkWa').onclick = function () {
        window.open('https://wa.me/?text=' + encodeURIComponent('Çeşnigir-Der yönetim paneli giriş bağlantın (kimseyle paylaşma):\n' + link()), '_blank', 'noopener');
      };
      root.querySelector('#edLinkKop').onclick = function () { kopyala(link()); };
    };
    function kopyala(link) {
      (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () {
        dialog('Kopyalandı', 'Bu bağlantıyı yalnızca yönetici olacak kişiye gönderin: bağlantıya sahip olan herkes siteyi değiştirebilir.', 'Tamam', { single: true });
      })
        .catch(function () { window.prompt('Giriş bağlantısı:', link); });
    }
    $('edLogout').onclick = function () {
      dialog('Çıkış yapılsın mı?', 'Tekrar girmek için giriş bağlantısına ihtiyacınız olacak.', 'Evet, çıkış yap', { danger: true }).then(function (ok) {
        if (!ok) return;
        storeKey(''); keyInUrl('');
        location.reload();
      });
    };
    $('edSheet').addEventListener('click', function (e) {
      if (e.target.closest('[data-sheet-close]') || e.target === $('edSheet')) closeSheet();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('edSheet').hidden && $('edAsk').hidden && $('edBusy').hidden) { e.stopPropagation(); closeSheet(); }
    }, true);
    window.addEventListener('beforeunload', function (e) { if (sheetDirty && !$('edSheet').hidden) { e.preventDefault(); e.returnValue = ''; } });

    // sayfadaki düzenle / sil / ekle düğmeleri
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b || !site) return;
      e.preventDefault(); e.stopPropagation();
      var act = b.getAttribute('data-act'), col = b.getAttribute('data-col'), ix = +b.getAttribute('data-ix');
      if (act === 'edit') openForm(col, ix);
      else if (act === 'del') removeItem(col, ix);
      else if (act === 'add') { if (col === 'galeri') openGalleryAdd(); else openForm(col, null); }
      else if (act === 'gdel') removePhoto(+b.getAttribute('data-gi'));
      else if (act === 'fbgrup') fbPaylas(ix);
      else if (act === 'ig') igPaylas(ix);
      else if (act === 'sira') siraDegis(col, ix, +b.getAttribute('data-to'));
      else if (act === 'gkat') movePhoto(+b.getAttribute('data-gi'), b.getAttribute('data-kat'));
      else if (act === 'dernek') openDernek(b.getAttribute('data-g'));
    }, true);
  }

  // yonetim/arsiv.js (Dernek Arşivi) ve yonetim/uye-dernek.js bu yardımcıları kullanır
  window.CD_PANEL = { slot: slot, busy: busy, dialog: dialog, toast: toast, icon: icon, mRpc: mRpc, dernek: DERNEK, veri: function () { return site.data(); }, getKey: getKey, errText: errText };

  /* ---------------- başlangıç ---------------- */
  var E = window.CD_EDIT = {
    sayfa: function (page, p) { return window.CD_SEKME ? window.CD_SEKME.sayfa(page, p) : null; },
    keep: false, img: img, load: load, after: after, mYaz: mYaz,
    ready: function (s) {
      site = s;
      if (!getKey()) { showLogin(''); return; }
      if (authBad) { showLogin('Giriş kodunun süresi dolmuş ya da kod silinmiş. Lütfen yeni giriş kodunu girin.'); return; }
      // anahtar geçerli: belleğe de yaz; adres çubuğunda yoksa ekle (ana ekrana eklenen sayfa anahtarı taşısın)
      storeKey(getKey());
      if (!urlKey()) keyInUrl(getKey());
      // sekmelerdeki sayılar: hangi sayfadan girilirse girilsin yüklenir
      mPendLoad(true).catch(function () { /* sekmede sayı görünmez, o kadar */ });
      hoLoad().then(ozetCiz, function () { /* aynı */ });
      msjLoad();
    }
  };
  chrome();
  if (!getKey()) document.documentElement.classList.add('ed-out');
  else checkKey(getKey()).catch(function (e) {
    if (e && e.status !== 'net') showLogin(keyErr(e, getKey()));
  });
  // video alanına Facebook/YouTube "Yerleştir" kodu yapıştırılınca hemen yalnız videonun bağlantısına çevrilir
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.hasAttribute || !t.hasAttribute('data-video') || !/<|plugins\/video\.php/i.test(t.value)) return;
    var v = C.videoLink(t.value); if (v) t.value = v;
  });
})();
