/* Ana sayfa açılış daveti. İzin ve aboneliği app.js içindeki bilAc yürütür. */
(function () {
  'use strict';
  var bant = document.getElementById('bilBant');
  if (!bant || window.CD_EDIT || window.CD_ROUTE || !window.HTMLDialogElement ||
      !HTMLDialogElement.prototype.showModal || !/^(#\/?)?$/.test(location.hash)) return;

  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var uygulama = navigator.standalone || matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: fullscreen)').matches;
  var tarif = ios && !uygulama;
  var surum = ua.match(/OS (\d+)[_.](\d+)/);
  if (ios && surum && (+surum[1] < 16 || (+surum[1] === 16 && +surum[2] < 4))) return;
  if (!tarif && (!('serviceWorker' in navigator) || !window.PushManager || !window.Notification)) return;

  // Safari'de tarifi kapatmak, Ana Ekran'dan açınca izin düğmesini gizlemesin.
  var anahtar = tarif ? 'cd-ios-davet-kapat' : 'cd-bildirim-kapat';
  function uygun() {
    if (window.Notification && Notification.permission !== 'default') return false;
    try {
      if (tarif && localStorage.getItem('cd-ekle-tamam')) return false;
      if (Date.now() - Number(localStorage.getItem(anahtar)) < 7 * 86400000) return false;
    } catch (e) { return false; }
    return true;
  }
  if (!uygun()) return;
  var stil = document.createElement('style');
  stil.textContent = `
    html.cd-davet-bekle #bilBant {display:none!important}
    html.cd-davet-acik {overflow:hidden}
    #cdDavet {box-sizing:border-box;background:#fffcf7;color:#3d211a;text-align:center;
      width:min(440px,calc(100% - 28px));margin:auto;max-width:none;max-height:94vh;max-height:94dvh;
      overflow:auto;overscroll-behavior:contain;border:0;border-radius:24px;
      box-shadow:0 16px 64px #18090044;padding:34px 32px 20px;font:16px/1.5 system-ui,sans-serif}
    #cdDavet::backdrop {background:rgba(22,13,9,.48)}
    #cdDavet button {font:inherit;cursor:pointer;background:none;border:0;color:#633327;
      min-height:46px;font-weight:600;width:100%;padding:6px}
    #cdDavet button:focus-visible {outline:3px solid #bd863c;outline-offset:2px}
    #cdDavet .cd-x {position:absolute;right:12px;top:10px;width:46px;color:#73594c;font-size:26px}
    #cdDavet .cd-zil {display:grid;place-items:center;margin:auto;width:66px;height:66px;
      border-radius:50%;background:#fbecd3;color:#8b381e}
    #cdDavet h2 {font:bold 30px/1.12 Georgia,serif;margin:19px auto 12px;letter-spacing:-.6px;color:#502015}
    #cdDavet p {font:inherit;color:#5b4b42;margin:0 auto 23px;text-wrap:balance}
    #cdDavet ol {text-align:left;margin:12px 0 18px;padding-left:24px}
    #cdDavet li {margin-bottom:10px}
    #cdDavet .cd-evet {display:block;color:white;background:#802f1c;border-radius:13px;
      font-size:17px;min-height:54px;font-weight:700}
    #cdDavet .cd-evet:hover {background:#602214}
    #cdDavet .cd-sonra {margin-top:6px;font-size:15px}
    @media(max-width:680px){
      #cdDavet {margin:auto auto max(14px,env(safe-area-inset-bottom));padding:26px 21px 14px}
      #cdDavet h2 {font-size:clamp(24px,7vw,29px)}
    }`;
  document.head.appendChild(stil);
  var sayfa = document.documentElement.classList;
  var kutu, bitti = false;
  sayfa.add('cd-davet-bekle');
  function bitir(ertele) {
    if (bitti) return;
    bitti = true;
    clearTimeout(zaman);
    izleyici.disconnect();
    window.removeEventListener('hashchange', ayril);
    if (ertele) {
      try { localStorage.setItem(anahtar, String(Date.now())); } catch (e) {}
      var kapat = bant.querySelector('[data-bil-sonra]');
      if (kapat && !tarif) kapat.click();
    }
    if (kutu) { kutu.close(); kutu.remove(); }
    sayfa.remove('cd-davet-bekle','cd-davet-acik');
  }
  function ayril() { bitir(false); }
  function goster() {
    if (bitti || kutu) return;
    if (!uygun() || document.hidden || !sayfa.contains('ana-sayfa') ||
        document.querySelector('dialog[open],#nav.open,#viewer:not([hidden]),[aria-expanded="true"]') ||
        /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return ayril();
    if (!tarif && (bant.hidden || !bant.querySelector('[data-bil-ac]'))) return ayril();
    kutu = document.createElement('dialog');
    kutu.id = 'cdDavet';
    kutu.setAttribute('aria-labelledby','cdDavetBaslik');
    kutu.setAttribute('aria-describedby','cdDavetMetin');
    kutu.innerHTML = `
      <button type="button" class="cd-x" aria-label="Kapat">×</button>
      <div class="cd-zil"><svg aria-hidden="true" width="42" height="42" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a10 10 0 0 1 20 0c0 5 2 7 4 10H8c2-3 4-5 4-10ZM18 35q4 6 8 0M22 8v3M6 18q1-6 5-9M38 18q-1-6-5-9"/></svg></div>
      <h2 id="cdDavetBaslik">Duyurularımızı kaçırmayın</h2>
      <div id="cdDavetMetin"><p>Bildirimleri açın, Köprüköy’den haberler ve dernek duyuruları telefonunuza gelsin.</p></div>
      <button type="button" class="cd-evet" autofocus>Bildirimleri aç</button>
      <button type="button" class="cd-sonra">Şimdi değil</button>`;
    var evet = kutu.querySelector('.cd-evet');
    var sonra = kutu.querySelector('.cd-sonra');
    function ertele() { bitir(true); }
    kutu.querySelector('.cd-x').onclick = sonra.onclick = ertele;
    kutu.oncancel = function (e) { e.preventDefault(); ertele(); };
    if (tarif) {
      evet.textContent = 'Nasıl açılır?';
      kutu.querySelector('p').textContent = 'Köprüköy’den bildirim almak için önce siteyi Ana Ekran’a ekleyin.';
      evet.onclick = function () {
        kutu.querySelector('h2').textContent = 'Bildirimleri açmak için';
        kutu.querySelector('#cdDavetMetin').innerHTML = `
          <ol><li><b>cesnigirder.org</b> adresini Safari’de açın ve <b>Paylaş</b> düğmesine dokunun.</li>
          <li><b>Ana Ekrana Ekle</b> seçeneğini seçin. “Web Uygulaması Olarak Aç” görünürse açık bırakıp <b>Ekle</b>’ye dokunun.</li>
          <li>Ana Ekran’daki <b>Çeşnigir-Der</b> simgesinden siteyi açın. <b>Bildirimleri aç</b> düğmesine, ardından <b>İzin Ver</b>’e dokunun.</li></ol>`;
        sonra.hidden = true;
        evet.textContent = 'Anladım';
        evet.onclick = ertele;
        kutu.scrollTop = 0;
        kutu.querySelector('h2').tabIndex = -1;
        kutu.querySelector('h2').focus();
      };
    } else {
      // Aynı kullanıcı tıklaması doğrudan app.js'in data-bil-ac dinleyicisine ulaşır.
      evet.setAttribute('data-bil-ac','');
      evet.onclick = ayril;
    }
    document.body.appendChild(kutu);
    try { kutu.showModal(); sayfa.add('cd-davet-acik'); } catch (e) { ayril(); }
  }
  // Veriler yavaş gelirse ana sayfanın çizilmesini bekle, bant yoksa normal akışa dön.
  var hazir = false;
  function kontrol() {
    if (kutu && !tarif && bant.hidden) return ayril();
    if (hazir && sayfa.contains('ana-sayfa') && document.querySelector('.welcome') &&
        (tarif || !bant.hidden)) goster();
  }
  var izleyici = new MutationObserver(kontrol);
  izleyici.observe(bant,{attributes:true,childList:true});
  var ana = document.querySelector('main');
  if (ana) izleyici.observe(ana,{childList:true});
  window.addEventListener('hashchange', ayril);
  var zaman = setTimeout(function () {
    hazir = true;
    zaman = setTimeout(function () { if (!kutu) ayril(); },10000);
    kontrol();
  },2000);
})();
