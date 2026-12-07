/* Ziyaretçi il sayacı için IP → il tablosu (supabase/functions/ziyaret/tr-ip.json) üretir.
   Kaynaklar (ikisi de ücretsiz, CC BY 4.0, "IP Geolocation by DB-IP" bağlantısı panelde yazar):
     - DB-IP "IP to City Lite" (npm @ip-location-db/dbip-city-mmdb): IP aralığı → ülke, il
     - DB-IP/RouteViews ASN (npm @ip-location-db/asn): IP aralığı → operatör (mobil hat mı, ev/iş interneti mi)
   Yalnız Türkiye aralıkları alınır. Birkaç ayda bir yenilemek yeter:
     mkdir /tmp/geo && cd /tmp/geo && npm pack @ip-location-db/dbip-city-mmdb @ip-location-db/asn && for f in *.tgz; do mkdir -p ${f%.tgz}; tar xzf $f -C ${f%.tgz}; done && npm i mmdb-lib
     NODE_PATH=/tmp/geo/node_modules node araclar/konum-verisi.js /tmp/geo/<dbip-city-mmdb klasörü>/package /tmp/geo/<asn klasörü>/package
   sonra commit + merge (fonksiyon veriyi GitHub'dan kendisi indirir, yeniden yüklemek gerekmez). */
const fs = require('fs'), path = require('path');
const { Reader } = require('mmdb-lib');
const [CITY, ASN] = process.argv.slice(2);
if (!CITY || !ASN) { console.error('kullanım: node araclar/konum-verisi.js <dbip-city-mmdb/package> <asn/package>'); process.exit(1); }

// Mobil operatörler: Turkcell, Vodafone (mobil), Türk Telekom mobil (eski Avea). Bunların il bilgisi çoğu zaman
// operatörün bölge merkezidir (Ankara, İstanbul, İzmir…), kişinin bulunduğu il değil.
const MOBIL_ASN = new Set([16135, 15897, 20978]);

const IL = ['Adana','Adıyaman','Afyonkarahisar','Ağrı','Aksaray','Amasya','Ankara','Antalya','Ardahan','Artvin','Aydın','Balıkesir','Bartın','Batman',
  'Bayburt','Bilecik','Bingöl','Bitlis','Bolu','Burdur','Bursa','Çanakkale','Çankırı','Çorum','Denizli','Diyarbakır','Düzce','Edirne','Elazığ','Erzincan',
  'Erzurum','Eskişehir','Gaziantep','Giresun','Gümüşhane','Hakkari','Hatay','Iğdır','Isparta','İstanbul','İzmir','Kahramanmaraş','Karabük','Karaman','Kars',
  'Kastamonu','Kayseri','Kilis','Kırıkkale','Kırklareli','Kırşehir','Kocaeli','Konya','Kütahya','Malatya','Manisa','Mardin','Mersin','Muğla','Muş','Nevşehir',
  'Niğde','Ordu','Osmaniye','Rize','Sakarya','Samsun','Şanlıurfa','Siirt','Sinop','Şırnak','Sivas','Tekirdağ','Tokat','Trabzon','Tunceli','Uşak','Van',
  'Yalova','Yozgat','Zonguldak'];
const sade = s => s.toLocaleLowerCase('tr').replace(/ province$/, '').replace(/[çğıiöşüâî]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i' })[c]).replace(/[^a-z]/g, '');
const IL_SADE = new Map(IL.map((ad, i) => [sade(ad), i]));
IL_SADE.set('icel', IL.indexOf('Mersin')); IL_SADE.set('afyon', IL.indexOf('Afyonkarahisar')); IL_SADE.set('kahramanmaras', IL.indexOf('Kahramanmaraş'));
const bilinmeyen = new Set();
function ilNo(s) { if (!s) return -1; const n = IL_SADE.get(sade(s)); if (n === undefined) { bilinmeyen.add(s); return -1; } return n; }

// mmdb ağacını gezip TR yapraklarını [baş, son, il] aralıkları olarak çıkarır
function agac(file, bit) {
  const r = new Reader(fs.readFileSync(file)), m = r.metadata, N = m.nodeCount, out = [], onbellek = new Map();
  const yigin = [[0, 0n, 0]];
  while (yigin.length) {
    const [dugum, on, d] = yigin.pop();
    for (const b of [1, 0]) {
      const kayit = b ? r.walker.right(dugum * m.nodeByteSize) : r.walker.left(dugum * m.nodeByteSize);
      const p = on | (BigInt(b) << BigInt(bit - d - 1));
      if (kayit < N) { yigin.push([kayit, p, d + 1]); continue; }
      if (kayit === N) continue;
      let v = onbellek.get(kayit);
      if (v === undefined) { const x = r.resolveDataPointer(kayit); v = x && x.country_code === 'TR' ? ilNo(x.state1) : null; onbellek.set(kayit, v); }
      if (v === null) continue;
      out.push([p, p + (1n << BigInt(bit - d - 1)) - 1n, v]);
    }
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
// mobil operatör aralıkları
function mobil(file, v6) {
  const out = [];
  for (const satir of fs.readFileSync(file, 'utf8').split('\n')) {
    const p = satir.split(','); if (p.length < 3 || !MOBIL_ASN.has(+p[2])) continue;
    out.push([BigInt(p[0]), BigInt(p[1])]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
// il aralıklarını mobil aralıklarla keser: [baş, son, il*2 + mobil]
function kes(iller, mob) {
  const out = []; let j = 0;
  for (const [a, b, il] of iller) {
    let x = a;
    while (j < mob.length && mob[j][1] < x) j++;
    let k = j;
    while (x <= b) {
      if (k < mob.length && mob[k][0] <= x) { const son = mob[k][1] < b ? mob[k][1] : b; out.push([x, son, il * 2 + 1]); x = son + 1n; k++; }
      else { const son = k < mob.length && mob[k][0] - 1n < b ? mob[k][0] - 1n : b; out.push([x, son, il * 2]); x = son + 1n; }
    }
  }
  const birlesik = [];
  for (const x of out) { const l = birlesik[birlesik.length - 1]; if (l && l[2] === x[2] && l[1] + 1n === x[0]) l[1] = x[1]; else birlesik.push(x); }
  return birlesik;
}
// sıkıştırılmış biçim: başlangıçlar önceki aralığın sonuna göre fark, uzunluk, kod (il*2+mobil, il yoksa -1/-2 yerine 162/163)
// (v6'da sayılar 2^53'ü aşabildiği için onaltılık yazı olarak)
function paketle(liste, kaydir, hex) {
  const s = [], u = [], k = [];
  let onceki = 0n;
  const yaz = n => (hex ? n.toString(16) : Number(n));
  for (const [a, b, c] of liste) {
    const A = a >> kaydir, Bn = b >> kaydir;
    s.push(yaz(A - onceki)); u.push(yaz(Bn - A)); k.push(c < 0 ? 162 + (c & 1) : c);
    onceki = Bn;
  }
  return { s, u, k };
}
const v4 = kes(agac(path.join(CITY, 'dbip-city-ipv4.mmdb'), 32), mobil(path.join(ASN, 'asn-ipv4-num.csv')));
// IPv6: yalnız ilk 64 bit (ağ kısmı) kullanılır
const v6tam = kes(agac(path.join(CITY, 'dbip-city-ipv6.mmdb'), 128), mobil(path.join(ASN, 'asn-ipv6-num.csv'), true))
  .filter(x => (x[1] >> 64n) >= (x[0] >> 64n));
const veri = { kaynak: 'DB-IP IP to City Lite + ASN (CC BY 4.0), ' + new Date().toISOString().slice(0, 10), il: IL, v4: paketle(v4, 0n), v6: paketle(v6tam, 64n, true) };
for (const n of veri.v4.s.concat(veri.v4.u)) if (!Number.isSafeInteger(n) || n < 0) throw new Error('v4 sayı bozuk');
const hedef = path.join(__dirname, '..', 'supabase', 'functions', 'ziyaret', 'tr-ip.json');
fs.writeFileSync(hedef, JSON.stringify(veri));
console.log('v4 aralık', v4.length, 'v6 aralık', v6tam.length, '→', hedef, Math.round(fs.statSync(hedef).size / 1024) + ' KB');
if (bilinmeyen.size) console.log('il adı eşleşmedi:', [...bilinmeyen].join(', '));
