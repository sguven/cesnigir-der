/* YouTube videolarının kapak resmini (küçük resim) sitenin kendi klasörüne indirir: images/video-kapak/<video-kimliği>.jpg
   Instagram görevi bulutta çalışır ve oradan YouTube'a (i.ytimg.com) erişilemez; kapak indirilemeyince videoya
   alakasız bir görsel (sitenin kapağı) konuyordu (1 Aralık 2026). Bu yüzden kapaklar önceden, GitHub'da indirilir.
   Panelden video eklenince GitHub'daki "Video kapakları" görevi bunu kendiliğinden çalıştırır. Yalnız eksikleri indirir.

     node araclar/video-kapak.js */
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
require(path.join(root, 'ortak.js'));
var C = globalThis.CD;
var HEDEF = path.join(root, 'images', 'video-kapak');

(async function () {
  var liste = JSON.parse(fs.readFileSync(path.join(root, 'data', 'videolar.json'), 'utf8'));
  fs.mkdirSync(HEDEF, { recursive: true });
  var yeni = 0, hata = 0;
  for (var x of liste) {
    var id = x && C.ytId(x.link);
    if (!id || fs.existsSync(path.join(HEDEF, id + '.jpg'))) continue;
    var tamam = false;
    // En büyüğünden başla; maxresdefault her videoda yoktur (yoksa 404 ya da küçük gri resim döner)
    for (var ad of ['maxresdefault', 'sddefault', 'hqdefault']) {
      try {
        var r = await fetch('https://i.ytimg.com/vi/' + id + '/' + ad + '.jpg');
        if (!r.ok) continue;
        var b = Buffer.from(await r.arrayBuffer());
        if (b.length < 5000 || b[0] !== 0xFF || b[1] !== 0xD8) continue;
        fs.writeFileSync(path.join(HEDEF, id + '.jpg'), b);
        console.log(id + ': ' + ad + ' (' + Math.round(b.length / 1024) + ' KB)');
        tamam = true; yeni++; break;
      } catch (e) {}
    }
    if (!tamam) { console.log(id + ': kapak indirilemedi'); hata++; }
  }
  console.log(yeni + ' yeni kapak, ' + hata + ' indirilemedi');
})();
