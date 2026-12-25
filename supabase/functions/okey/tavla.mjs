// Tavla (2 kişi). Bilinen kahvehane tavlası; kurallar: Pagat, "Backgammon" (https://www.pagat.com/tables/backgammon.html), Türkiye'deki oynanışla:
//  * 15'er pul, klasik diziliş. İlk oyunda iki oyuncu birer zar atar, büyük atan başlar ve zarını yeniden atar; sonraki oyunu önceki oyunu kazanan başlatır.
//  * İki zar; çift gelirse zar 4 kez oynanır. Rakibin 2 ya da daha çok pulu olan haneye girilmez; tek pulun üstüne gelinirse o pul kırılır.
//  * Kırık pul önce girer (rakibin evine); kırığı varken başka pul oynanmaz.
//  * İki zar da oynanabiliyorsa ikisi de oynanır; yalnız biri oynanabiliyorsa büyük olan oynanır. Hiçbiri oynanamıyorsa sıra geçer.
//  * Bütün pullar kendi evine (son 6 hane) girince toplamaya başlanır. Zarın hanesinde pul yoksa daha gerideki pul oynanır;
//    geride de pul yoksa en gerideki pul toplanır.
//  * Önce toplayan oyunu alır: 1 sayı; rakip hiç pul toplayamadıysa "mars": 2 sayı. Katlama zarı yoktur. 5 sayıya ulaşan maçı kazanır.
// Tahta: n[0..23]; artı sayı 0. oyuncunun (beyaz), eksi sayı 1. oyuncunun (siyah) pulları.
//   0. oyuncu 23'ten 0'a doğru oynar (evi 0..5), 1. oyuncu 0'dan 23'e doğru oynar (evi 18..23).
// Adım: [f, z] = f hanesindeki pulu z zarıyla oyna; f = -1 kırık pul. Tarayıcı da bu dosyayı yükler (geçerli hamleleri göstermek için).
export const KART = true;      // masa.mjs: süre ve "kart" işlemi kart oyunlarıyla aynı yoldan geçer
export const OYUNCU = 2;       // masada 2 sandalye
export const SURE = 75000;     // insan için hamle süresi (zar atma ve oynama ayrı ayrı)
export const HEDEF = 5;
const OLAY_SINIR = 8;

class OyunHatasi extends Error { constructor(m) { super(m); this.oyun = true; } }

/* ---------- tahta ---------- */
// Oyuncunun gözünden hane: r = 0..23 (0..5 kendi evi, 23 en uzak hane), 24 = kırık pul
export const mutlak = (p, r) => (p === 0 ? r : 23 - r);
export function benim(d, p, r) { const x = d.n[mutlak(p, r)]; return p === 0 ? (x > 0 ? x : 0) : (x < 0 ? -x : 0); }
export function onun(d, p, r) { const x = d.n[mutlak(p, r)]; return p === 0 ? (x < 0 ? -x : 0) : (x > 0 ? x : 0); }
export function kopya(d) { return { n: d.n.slice(), bar: d.bar.slice(), cikan: d.cikan.slice() }; }
export function pip(d, p) { let t = d.bar[p] * 25; for (let r = 0; r < 24; r++) t += benim(d, p, r) * (r + 1); return t; }
function evde(d, p) { if (d.bar[p] > 0) return false; for (let r = 6; r < 24; r++) if (benim(d, p, r) > 0) return false; return true; }

// r hanesindeki (24 = kırık) pul z zarıyla oynar mı?
export function oynar(d, p, r, z) {
  if (d.bar[p] > 0) { if (r !== 24) return false; }
  else if (r === 24 || r < 0 || r > 23 || benim(d, p, r) <= 0) return false;
  const t = r - z;
  if (t >= 0) return onun(d, p, t) <= 1;
  if (!evde(d, p)) return false;
  if (t === -1) return true;
  for (let i = r + 1; i < 6; i++) if (benim(d, p, i) > 0) return false;   // geride pul varken büyük zarla toplanmaz
  return true;
}
// Adımı uygula. Dönen kayıt mutlak hanelerledir: { f (-1 kırık), t (-2 toplandı), z, kir }
export function uygula(d, p, r, z) {
  const t = r - z, isaret = p === 0 ? 1 : -1; let kir = false;
  if (r === 24) d.bar[p]--; else d.n[mutlak(p, r)] -= isaret;
  if (t < 0) d.cikan[p]++;
  else {
    const a = mutlak(p, t);
    if (onun(d, p, t) === 1) { d.n[a] = 0; d.bar[1 - p]++; kir = true; }
    d.n[a] += isaret;
  }
  return { f: r === 24 ? -1 : mutlak(p, r), t: t < 0 ? -2 : mutlak(p, t), z, kir };
}

// Bu zarlarla oynanabilecek bütün tam hamleler: [{ yol: [{ r, z }], d: son durum }]. Kural gereği en çok zarı kullananlar kalır.
export function diziler(d0, p, zarlar) {
  const sonuc = []; let enUzun = 0;
  const cift = zarlar.length > 1 && zarlar[0] === zarlar[1];
  const gorulen = new Set();
  (function git(d, kalan, yol, ust) {
    let oynadi = false;
    const denenen = [];
    for (let i = 0; i < kalan.length; i++) {
      const z = kalan[i]; if (denenen.indexOf(z) >= 0) continue; denenen.push(z);
      const kal = kalan.slice(); kal.splice(i, 1);
      // çift zarda pulların sırası sonucu değiştirmez: geriden öne doğru dene (aynı hamleyi tekrar tekrar gezmemek için)
      for (let r = d.bar[p] > 0 ? 24 : Math.min(ust, 23); r >= (d.bar[p] > 0 ? 24 : 0); r--) {
        if (!oynar(d, p, r, z)) continue;
        oynadi = true;
        const y = kopya(d); uygula(y, p, r, z);
        git(y, kal, yol.concat([{ r, z }]), cift ? r : 24);
      }
    }
    if (!oynadi) {
      if (yol.length > enUzun) enUzun = yol.length;
      sonuc.push({ yol, d });
    }
  })(d0, zarlar, [], 24);
  let iyi = sonuc.filter((s) => s.yol.length === enUzun);
  if (enUzun === 1 && zarlar.length === 2 && zarlar[0] !== zarlar[1]) {   // yalnız biri oynanabiliyorsa büyük zar
    const buyuk = Math.max(...iyi.map((s) => s.yol[0].z));
    iyi = iyi.filter((s) => s.yol[0].z === buyuk);
  }
  if (!enUzun) return [];
  // aynı sonuca varan hamlelerden biri yeter (bot için); ilk adımlar ayrıca toplanır
  const tek = [];
  for (const s of iyi) { const a = s.d.n.join(",") + "|" + s.d.bar + "|" + s.d.cikan + "|" + s.yol[0].r + ":" + s.yol[0].z; if (!gorulen.has(a)) { gorulen.add(a); tek.push(s); } }
  return tek;
}
// Şu an oynanabilecek ilk adımlar: [{ r, z }] (tekrarsız)
export function ilkAdimlar(d, p, zarlar) {
  const g = {}, r_ = [];
  for (const s of diziler(d, p, zarlar)) { const a = s.yol[0], k = a.r + ":" + a.z; if (!g[k]) { g[k] = 1; r_.push(a); } }
  return r_;
}

/* ---------- oyun ---------- */
function zar(rastgele) { return 1 + Math.floor(rastgele() * 6); }
function olay(o, e) { o.no = (o.no || 0) + 1; e.no = o.no; o.olay.push(e); if (o.olay.length > OLAY_SINIR) o.olay.splice(0, o.olay.length - OLAY_SINIR); }

export function yeniOyun() {
  return { tur: "tavla", puan: [0, 0], el: 0, baslayan: null, oyunBitti: null, no: 0 };
}
export function yeniEl(o, rastgele) {
  o.el += 1;
  o.eller = [[], []];   // masa.mjs "oyun sürüyor" demek için buna bakar; tavlada gizli el yoktur
  o.n = new Array(24).fill(0);
  o.n[23] = 2; o.n[12] = 5; o.n[7] = 3; o.n[5] = 5;
  o.n[0] = -2; o.n[11] = -5; o.n[16] = -3; o.n[18] = -5;
  o.bar = [0, 0]; o.cikan = [0, 0];
  o.zar = null; o.kalan = []; o.asama = "zar"; o.bitti = null; o.olay = [];
  if (o.baslayan == null) {   // ilk oyun: birer zar, büyük atan başlar
    let a, b; do { a = zar(rastgele); b = zar(rastgele); } while (a === b);
    o.sira = a > b ? 0 : 1;
    olay(o, { t: "acilis", p: o.sira, zar: [a, b] });
  } else { o.sira = o.baslayan; olay(o, { t: "basla", p: o.sira }); }
}
export function kimOynar(o) { return o.sira; }

function zarAt(o, p, rastgele) {
  if (o.bitti) throw new OyunHatasi("Oyun bitti.");
  if (o.sira !== p) throw new OyunHatasi("Sıra sizde değil.");
  if (o.asama !== "zar") throw new OyunHatasi("Zar atıldı, pulunuzu oynayın.");
  const a = zar(rastgele), b = zar(rastgele);
  o.zar = [a, b]; o.kalan = a === b ? [a, a, a, a] : [a, b];
  olay(o, { t: "zar", p, zar: [a, b] });
  if (!diziler(o, p, o.kalan).length) {   // oynanacak hamle yok: sıra geçer
    olay(o, { t: "pas", p });
    o.kalan = []; o.sira = 1 - p; o.asama = "zar";
  } else o.asama = "oyna";
}
// adimlar: [[f, z], ...] mutlak hane (f = -1 kırık pul). Bütün hamle birden gelir.
function oyna(o, p, adimlar) {
  if (o.bitti) throw new OyunHatasi("Oyun bitti.");
  if (o.sira !== p) throw new OyunHatasi("Sıra sizde değil.");
  if (o.asama !== "oyna") throw new OyunHatasi("Önce zar atın.");
  if (!Array.isArray(adimlar) || !adimlar.length || adimlar.length > 4) throw new OyunHatasi("Hamle yok.");
  const d = kopya(o), kalan = o.kalan.slice(), kayit = [];
  for (const a of adimlar) {
    if (!Array.isArray(a)) throw new OyunHatasi("Hamle yok.");
    const f = Number(a[0]), z = Number(a[1]);
    if (!Number.isInteger(f) || f < -1 || f > 23 || !Number.isInteger(z)) throw new OyunHatasi("Hamle yok.");
    const r = f === -1 ? 24 : mutlak(p, f);
    if (!ilkAdimlar(d, p, kalan).some((x) => x.r === r && x.z === z)) throw new OyunHatasi("Bu hamle oynanamaz.");
    kayit.push(uygula(d, p, r, z));
    kalan.splice(kalan.indexOf(z), 1);
  }
  if (kalan.length && diziler(d, p, kalan).length) throw new OyunHatasi("Zarların hepsini oynayın.");
  o.n = d.n; o.bar = d.bar; o.cikan = d.cikan; o.kalan = [];
  olay(o, { t: "oyna", p, adimlar: kayit });
  if (o.cikan[p] >= 15) {
    const mars = o.cikan[1 - p] === 0, sayi = mars ? 2 : 1;
    o.puan[p] += sayi; o.baslayan = p;
    o.bitti = { kazanan: p, mars, sayi };
    if (o.puan[p] >= HEDEF) o.oyunBitti = { kazanan: p, kazananlar: [p] };
  } else { o.sira = 1 - p; o.asama = "zar"; }
}
export function sonrakiEl(o, rastgele) {
  if (o.oyunBitti) { const y = yeniOyun(); y.no = o.no || 0; Object.keys(o).forEach((k) => delete o[k]); Object.assign(o, y); }
  yeniEl(o, rastgele);
}
export function hamle(o, p, g, rastgele) {
  if (g.t === "zar") zarAt(o, p, rastgele);
  else if (g.t === "oyna") oyna(o, p, g.b);
  else throw new OyunHatasi("Bilinmeyen hamle.");
}

/* ---------- bot ---------- */
// Vuruş olasılığı (36'da kaç atış): uzaklığa göre yaklaşık değerler (araya giren kapılar hesaba katılmaz)
const VURUS = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3];
export function deger(d, p) {
  const q = 1 - p;
  if (d.cikan[p] >= 15) return 1e6;
  // temas var mı? (benim en gerideki pulum rakibin en gerideki pulunu geçtiyse yarış)
  let benGeri = d.bar[p] > 0 ? 24 : -1, oGeri = d.bar[q] > 0 ? -1 : 24;   // oGeri: rakibin bana göre en düşük hanesi
  for (let r = 23; r >= 0 && benGeri < 0; r--) if (benim(d, p, r) > 0) benGeri = r;
  for (let r = 0; r < 24 && oGeri > 23; r++) if (onun(d, p, r) > 0) oGeri = r;
  const temas = benGeri > oGeri;
  const pb = pip(d, p), po = pip(d, q);
  let s = (po - pb) * 0.25 + d.cikan[p] * 3;
  if (!temas) {   // yarış: pulları eve taşı, topla, boşa zar harcama
    for (let r = 6; r < 24; r++) s -= benim(d, p, r) * (0.6 + (r - 5) * 0.05);
    return s + (po - pb) * 0.5;
  }
  // rakibin evindeki kapıları (kırılırsam girmek zorlaşır)
  let oEv = 0; for (let r = 18; r < 24; r++) if (onun(d, p, r) >= 2) oEv++;
  let benEv = 0; for (let r = 0; r < 6; r++) if (benim(d, p, r) >= 2) benEv++;
  let seri = 0;
  for (let r = 0; r < 24; r++) {
    const b = benim(d, p, r);
    if (b >= 2) {
      s += r < 6 ? (r >= 3 ? 3.4 : 2.4) : r === 6 ? 3 : r < 12 ? 1.6 : r >= 18 ? 1.4 : 0.8;
      if (r < 12) { seri++; s += seri * 0.9; } else seri = 0;
      if (b > 4) s -= (b - 4) * 0.8;   // üst üste yığma
    } else {
      seri = 0;
      if (b === 1) {
        // açık pul: önündeki (bana göre daha düşük hanedeki) rakip pulları ve kırık pulları vurabilir
        let v = 0;
        for (let k = 0; k < r; k++) if (onun(d, p, k) > 0) { const u = r - k; if (u <= 12) v = Math.max(v, VURUS[u]) + (v ? 2 : 0); }
        if (d.bar[q] > 0 && r < 6) v = Math.max(v, 11) + 2;
        if (v > 30) v = 30;
        if (v) s -= (v / 36) * ((24 - r) * 0.25 + 3.5 + oEv * 1.8 + (r < 6 ? 1.5 : 0));
      }
    }
  }
  s += d.bar[q] * (5 + benEv * 1.6);
  s -= d.bar[p] * (2 + oEv * 1.2);
  return s;
}
export function botSec(o, p) {
  let en = null, enD = -Infinity;
  for (const s of diziler(o, p, o.kalan)) { const x = deger(s.d, p); if (x > enD) { enD = x; en = s; } }
  return en ? en.yol.map((a) => [a.r === 24 ? -1 : mutlak(p, a.r), a.z]) : null;
}
// Bot (ve süresi dolan oyuncu): zarını atar, hamlesini oynar
export function botOyna(o, p, rastgele) {
  if (o.asama === "zar") zarAt(o, p, rastgele || Math.random);
  if (o.sira === p && o.asama === "oyna" && !o.bitti) oyna(o, p, botSec(o, p));
}
export function otomatik(o, p, rastgele) { botOyna(o, p, rastgele); }

export function gorunum(o) {
  return {
    tur: o.tur, el: o.el, puan: o.puan, hedef: HEDEF, sira: o.sira, asama: o.asama,
    n: o.n || null, bar: o.bar || [0, 0], cikan: o.cikan || [0, 0], zar: o.zar || null, kalan: o.kalan || [],
    olay: o.olay || [], no: o.no || 0, bitti: o.bitti || null, oyunBitti: o.oyunBitti || null,
  };
}
