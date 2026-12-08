/* Çeşnigir-Der · telefon hafızası (service worker)
   Yalnız fotoğrafları (images/…) ve yazı tiplerini telefonda saklar: siteye tekrar girildiğinde bunlar yeniden inmez, sayfa hızlı açılır.
   Sitenin kod dosyalarını (app.js?v=…, site.css?v=… gibi sürüm ekli olanlar) da saklar: tekrar girişte bunlar da inmez.
   Saklanan kod gösterilirken arka planda yenisi yoklanır; sürüm eki değişince zaten yeni dosya iner.
   Sayfaları ve içeriği (duyurular, etkinlikler: data/*.json) saklamaz: yeni içerik her zaman olduğu gibi hemen görünür.
   Sayfalar hep internetten gelir; yalnız internet yokken sayfanın yerine sade bir "İnternet bağlantısı yok" sayfası (cevrimdisi.html) gösterilir.
   3D köy (/3d/), yönetim paneli (/yonetim/) ve Supabase gibi başka adreslere hiç karışmaz.
   Fotoğraf hafızadan gösterilirken arka planda yenisi de kontrol edilir; değiştiyse bir sonraki açılışta yenisi görünür.
   Kapatmak gerekirse: bu dosyanın içeriğini yalnız şu satırla değiştirin (telefonlar bir sonraki girişte hafızayı siler):
     self.addEventListener('install',function(){self.skipWaiting()});self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.map(function(x){return caches.delete(x)}))}).then(function(){return self.registration.unregister()}))});
*/
var FOTO = 'cd-foto-2', FONT = 'cd-font-1', KOD = 'cd-kod-1', YEDEK = 'cd-yedek-2', EN_FAZLA = 200, KOD_EN_FAZLA = 40;
var YEDEK_DOSYA = ['/cevrimdisi.html', '/images/logo-160.png'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(YEDEK).then(function (c) { return c.addAll(YEDEK_DOSYA); }).catch(function () { /* olmazsa sayfalar yine açılır */ }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== FOTO && k !== FONT && k !== KOD && k !== YEDEK; }).map(function (k) { return caches.delete(k); }));
  }).then(function () {
    // sayfa isteği hizmet çalışanı uyanırken beklemesin (hız)
    if (self.registration.navigationPreload) return self.registration.navigationPreload.enable().catch(function () {});
  }).then(function () { return self.clients.claim(); }));
});

function kirp(c, n) {   // en eskileri sil: telefonun hafızası dolmasın
  c.keys().then(function (ks) { for (var i = 0; i < ks.length - (n || EN_FAZLA); i++) c.delete(ks[i]); });
}

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  // sayfa açılışı: her zaman internetten; internet yoksa "İnternet bağlantısı yok" sayfası. 3D ve yönetim paneline karışılmaz.
  if (r.mode === 'navigate') {
    var ag = Promise.resolve(e.preloadResponse).then(function (on) { return on || fetch(r); });
    if (u.origin !== self.location.origin || /^\/(3d|yonetim)(\/|$)/.test(u.pathname)) { e.respondWith(ag); return; }   // olduğu gibi internetten
    e.respondWith(ag.catch(function () {
      return caches.match('/cevrimdisi.html').then(function (y) { return y || Response.error(); });
    }));
    return;
  }
  var foto = u.origin === self.location.origin && /^\/images\/.+\.(jpe?g|png|webp|gif)$/i.test(u.pathname);
  var font = u.origin === 'https://fonts.gstatic.com' || (u.origin === self.location.origin && /^\/fonts\/.+\.woff2$/i.test(u.pathname));
  // sitenin sürüm ekli kod dosyaları (…js?v=…, …css?v=…); 3D ve yönetim paneline karışılmaz
  var kod = u.origin === self.location.origin && /\.(js|css)$/i.test(u.pathname) && /[?&]v=/.test(u.search) && !/^\/(3d|yonetim)\//.test(u.pathname);
  if (!foto && !font && !kod) return;
  e.respondWith(caches.open(foto ? FOTO : font ? FONT : KOD).then(function (c) {
    return c.match(r).then(function (eski) {
      function al() {
        return fetch(r).then(function (res) {
          if (res && res.ok) { c.put(r, res.clone()); if (!eski && !font) kirp(c, kod ? KOD_EN_FAZLA : EN_FAZLA); }
          return res;
        });
      }
      if (eski) {
        if (!font) e.waitUntil(al().catch(function () {}));   // yazı tipleri değişmez; fotoğrafı ve kodu arka planda yokla
        return eski;
      }
      return al();
    });
  }).catch(function () { return fetch(r); }));
});

/* ---- Telefon bildirimleri ----
   Bildirimi yalnız "Yeni duyurularda bildirim al" deyip izin veren telefonlar alır (gönderen: Supabase "bildirim" fonksiyonu).
   Bildirime dokununca ilgili duyuru açılır; site zaten açıksa o pencere kullanılır. */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { metin: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.baslik || 'Çeşnigir-Der', {
    body: d.metin || 'Sitede yeni bir duyuru var.',
    icon: '/images/ikon-192.png',
    badge: '/images/bildirim-rozet.png',
    tag: d.etiket || undefined,
    lang: 'tr',
    data: { url: d.url || '/' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var hedef = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin);
  if (hedef.origin !== self.location.origin) hedef = new URL('/', self.location.origin);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (ws) {
    // açık bir site penceresi varsa o pencere habere gider; olmazsa (ya da gidemezse) yeni pencere açılır
    var w = ws.filter(function (x) { return new URL(x.url).origin === hedef.origin && 'navigate' in x; })[0];
    if (!w) return self.clients.openWindow(hedef.href);
    return w.navigate(hedef.href).then(function (c) { return c ? c.focus() : self.clients.openWindow(hedef.href); })
      .catch(function () { return self.clients.openWindow(hedef.href); });
  }));
});
