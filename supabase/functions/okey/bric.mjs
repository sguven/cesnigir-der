// Briç (kontrat briç), 4 kişi, karşılıklı ortak: 0-2 ve 1-3. Kurallar ve puanlama: Pagat "Contract Bridge"
// (https://www.pagat.com/auctionwhist/bridge.html), puanlama Chicago usulü (4 el; zon: 1. el kimse, 2-3. el dağıtan taraf, 4. el herkes).
//  * İhale dağıtandan başlar. Teklif: seviye 1-7 ve koz (♣ ♦ ♥ ♠ SA). Pas, kontr, rekontr. Bir tekliften sonra üç pas ihaleyi bitirir;
//    dört pas olursa el oynanmaz.
//  * Deklaran: kontratın kozunu kendi tarafında ilk söyleyen. Deklaranın solundaki ilk kartı atar, sonra ortağın (yalancı/dummy) eli açılır;
//    yalancının kartlarını deklaran oynar.
//  * Renge uymak zorunludur. Levyeyi en büyük koz, koz yoksa açılan rengin en büyüğü alır.
//  * Puan: kontrat tutarsa levye puanı (♣♦ 20, ♥♠ 30, SA ilk 40 sonra 30; kontr ×2, rekontr ×4), 100+ ise manş primi 300 (zonda 500),
//    değilse 50; küçük şlem 500/750, büyük şlem 1000/1500; fazla levyeler, kontr primi 50 / rekontr 100.
//    Batarsa: kontrsuz levye başı 50 (zonda 100); kontrlu zonsuz 100, 200, 200, sonra 300; zonda 200, sonra 300; rekontr iki katı.
// Kart: 0..51, renk = floor(k / 13) (0 ♠, 1 ♥, 2 ♦, 3 ♣), değer = k % 13 + 2 (14 as). Teklif: (seviye-1)*5 + koz (0 ♣, 1 ♦, 2 ♥, 3 ♠, 4 SA).
export const KART = true;
export const SURE = 45000;
export const TOPLAM_EL = 4;
export const KOZLAR = ["♣", "♦", "♥", "♠", "SA"];

class OyunHatasi extends Error { constructor(m) { super(m); this.oyun = true; } }
const deger = (k) => (k % 13) + 2;
const renk = (k) => Math.floor(k / 13);
// koz numarası (0 ♣ .. 3 ♠) ile kart rengi (0 ♠ .. 3 ♣) farklı sıradadır
const kozRenk = (z) => (z === 4 ? -1 : 3 - z);
export const teklifAdi = (b) => Math.floor(b / 5) + 1 + KOZLAR[b % 5];
function karistir(n, rastgele) { const a = []; for (let i = 0; i < n; i++) a.push(i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rastgele() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const sirala = (el) => el.slice().sort((a, b) => renk(a) - renk(b) || deger(b) - deger(a));
export function hcp(el) { return el.reduce((a, k) => a + Math.max(0, deger(k) - 10), 0); }
function uzunluk(el) { const u = [0, 0, 0, 0]; el.forEach((k) => u[renk(k)]++); return u; }

export function yeniOyun() { return { tur: "bric", puan: [0, 0], el: 0, toplamEl: TOPLAM_EL, oyunBitti: null, gecmis: [] }; }
function zon(o, t) {   // Chicago
  const n = ((o.el - 1) % 4) + 1;
  if (n === 1) return false;
  if (n === 4) return true;
  return o.dagitan % 2 === t;
}
export function yeniEl(o, rastgele) {
  o.el += 1;
  o.dagitan = (o.el - 1) % 4;
  const d = karistir(52, rastgele);
  o.eller = [0, 1, 2, 3].map((p) => sirala(d.slice(p * 13, p * 13 + 13)));
  o.ihale = [];              // { p, t: "teklif"|"pas"|"kontr"|"rekontr", b }
  o.asama = "ihale";
  o.sira = o.dagitan;
  o.kontrat = null;          // { b, seviye, koz, deklaran, kontr: 0|1|2 }
  o.levye = [];              // masadaki kartlar: { p, k }
  o.sonLevye = null;         // { kartlar, alan }
  o.alinan = [0, 0];
  o.oynanan = [];
  o.zon = [zon(o, 0), zon(o, 1)];
  o.bitti = null;
}

function sonTeklif(o) { for (let i = o.ihale.length - 1; i >= 0; i--) if (o.ihale[i].t === "teklif") return o.ihale[i]; return null; }
function sonCagri(o) { for (let i = o.ihale.length - 1; i >= 0; i--) if (o.ihale[i].t !== "pas") return o.ihale[i]; return null; }
export function yasalCagrilar(o, p) {
  const s = sonTeklif(o), c = sonCagri(o), r = { pas: true, kontr: false, rekontr: false, enAz: s ? s.b + 1 : 0 };
  if (c && c.t === "teklif" && c.p % 2 !== p % 2) r.kontr = true;
  if (c && c.t === "kontr" && c.p % 2 !== p % 2) r.rekontr = true;
  return r;
}
function ihaleBitti(o) {
  const n = o.ihale.length;
  if (n >= 4 && o.ihale.every((x) => x.t === "pas")) return "pas";
  if (sonTeklif(o) && n >= 4 && o.ihale.slice(-3).every((x) => x.t === "pas")) return "tamam";
  return null;
}
export function cagri(o, p, g) {
  if (o.bitti || o.asama !== "ihale") throw new OyunHatasi("İhale bitti.");
  if (o.sira !== p) throw new OyunHatasi("Sıra sizde değil.");
  const y = yasalCagrilar(o, p);
  if (g.t === "pas") o.ihale.push({ p, t: "pas" });
  else if (g.t === "kontr") { if (!y.kontr) throw new OyunHatasi("Şimdi kontr olmaz."); o.ihale.push({ p, t: "kontr" }); }
  else if (g.t === "rekontr") { if (!y.rekontr) throw new OyunHatasi("Şimdi rekontr olmaz."); o.ihale.push({ p, t: "rekontr" }); }
  else {
    const b = Number(g.b);
    if (!Number.isInteger(b) || b < y.enAz || b > 34) throw new OyunHatasi("Daha yüksek bir teklif verin.");
    o.ihale.push({ p, t: "teklif", b });
  }
  o.sira = (p + 1) % 4;
  const s = ihaleBitti(o);
  if (s === "pas") { o.bitti = { pas: true, puan: [0, 0] }; o.gecmis.push({ el: o.el, kontrat: null, puan: [0, 0] }); oyunSonu(o); return; }
  if (s === "tamam") {
    const t = sonTeklif(o), koz = t.b % 5, taraf = t.p % 2;
    const deklaran = o.ihale.find((x) => x.t === "teklif" && x.p % 2 === taraf && x.b % 5 === koz).p;
    let kontr = 0;
    for (let i = o.ihale.length - 1; i >= 0 && o.ihale[i] !== t; i--) { if (o.ihale[i].t === "kontr") { kontr = Math.max(kontr, 1); } if (o.ihale[i].t === "rekontr") kontr = 2; }
    o.kontrat = { b: t.b, seviye: Math.floor(t.b / 5) + 1, koz, deklaran, yalanci: (deklaran + 2) % 4, kontr };
    o.asama = "oyun";
    o.sira = (deklaran + 1) % 4;
  }
}

// Sırada kimin elinden oynanıyor (o.sira) ve kim oynuyor: yalancının kartlarını deklaran oynar
export function kimOynar(o) { return o.asama === "oyun" && o.kontrat && o.sira === o.kontrat.yalanci ? o.kontrat.deklaran : o.sira; }
export function yasalKartlar(o, el) {
  if (!o.levye.length) return el.slice();
  const r = renk(o.levye[0].k), uy = el.filter((k) => renk(k) === r);
  return uy.length ? uy : el.slice();
}
function levyeAlan(o) {
  const kr = kozRenk(o.kontrat.koz);
  let en = o.levye[0];
  for (const x of o.levye.slice(1)) {
    const a = renk(x.k), b = renk(en.k);
    if (a === b && deger(x.k) > deger(en.k)) en = x;
    else if (a === kr && b !== kr) en = x;
  }
  return en.p;
}
export function kartOyna(o, oyuncu, k) {
  if (o.bitti || o.asama !== "oyun") throw new OyunHatasi("Şimdi kart atılmaz.");
  if (kimOynar(o) !== oyuncu) throw new OyunHatasi("Sıra sizde değil.");
  const p = o.sira, el = o.eller[p];
  if (el.indexOf(k) < 0) throw new OyunHatasi("Bu kart elde yok.");
  if (yasalKartlar(o, el).indexOf(k) < 0) throw new OyunHatasi("Açılan renge uymalısınız.");
  el.splice(el.indexOf(k), 1);
  o.levye.push({ p, k }); o.oynanan.push(k);
  if (o.levye.length < 4) { o.sira = (p + 1) % 4; return; }
  const alan = levyeAlan(o);
  o.sonLevye = { kartlar: o.levye.slice(), alan };
  o.alinan[alan % 2] += 1;
  o.levye = [];
  o.sira = alan;
  if (o.eller.every((e) => !e.length)) puanla(o);
}
// Pagat / WBF puan tablosu
export function kontratPuani(seviye, koz, kontr, zonda, levye) {
  const gereken = seviye + 6;
  if (levye >= gereken) {
    const birim = koz < 2 ? 20 : 30, kat = kontr === 2 ? 4 : kontr === 1 ? 2 : 1;
    const lp = (birim * seviye + (koz === 4 ? 10 : 0)) * kat;
    let p = lp + (lp >= 100 ? (zonda ? 500 : 300) : 50);
    if (seviye === 6) p += zonda ? 750 : 500;
    if (seviye === 7) p += zonda ? 1500 : 1000;
    const fazla = levye - gereken;
    if (kontr === 0) p += fazla * (koz < 2 ? 20 : 30);
    else p += fazla * (zonda ? 200 : 100) * kontr + (kontr === 2 ? 100 : 50);
    return p;
  }
  const eksik = gereken - levye;
  if (kontr === 0) return -eksik * (zonda ? 100 : 50);
  let p = 0;
  for (let i = 1; i <= eksik; i++) p += zonda ? (i === 1 ? 200 : 300) : (i === 1 ? 100 : i <= 3 ? 200 : 300);
  return -p * kontr;
}
function puanla(o) {
  const k = o.kontrat, t = k.deklaran % 2, lev = o.alinan[t];
  const p = kontratPuani(k.seviye, k.koz, k.kontr, o.zon[t], lev);
  const puan = [0, 0];
  if (p > 0) puan[t] = p; else puan[1 - t] = -p;
  o.puan = o.puan.map((x, i) => x + puan[i]);
  o.bitti = { kontrat: teklifAdi(k.b) + (k.kontr === 2 ? " XX" : k.kontr ? " X" : ""), deklaran: k.deklaran, levye: lev, gereken: k.seviye + 6, tuttu: p > 0, puan };
  o.gecmis.push({ el: o.el, kontrat: o.bitti.kontrat, deklaran: k.deklaran, levye: lev, puan });
  oyunSonu(o);
}
function oyunSonu(o) {
  if (o.el >= o.toplamEl) o.oyunBitti = { kazanan: o.puan[0] === o.puan[1] ? -1 : o.puan[0] > o.puan[1] ? 0 : 1 };
}
export function sonrakiEl(o, rastgele) {
  if (o.oyunBitti) { const y = yeniOyun(); Object.keys(o).forEach((x) => delete o[x]); Object.assign(o, y); }
  yeniEl(o, rastgele);
}

/* ---------- bot ---------- */
// İhale: basit ve tutarlı bir sistem. Ortağın gösterdiği en az puanı tahmin eder, ortak koz bulursa oraya, bulamazsa SA'ya gider.
function ortakBilgi(o, p) {
  const ort = (p + 2) % 4, onun = o.ihale.filter((x) => x.p === ort && x.t === "teklif");
  if (!onun.length) return { min: 0, renkler: {} };
  const ilkAcan = o.ihale.find((x) => x.t === "teklif");
  let min = ilkAcan && ilkAcan.p === ort ? 12 : 6;
  if (onun.length > 1) min += 3;
  if (onun.some((x) => x.b % 5 === 4 && Math.floor(x.b / 5) === 0 && ilkAcan.p === ort)) min = 15;
  const renkler = {};
  onun.forEach((x) => { if (x.b % 5 < 4) renkler[x.b % 5] = Math.max(renkler[x.b % 5] || 0, x === onun[0] && x.b % 5 >= 2 ? 5 : 4); });
  return { min, renkler };
}
export function botTeklif(o, p) {
  const el = o.eller[p], h = hcp(el), u = uzunluk(el), y = yasalCagrilar(o, p);
  const zU = [u[3], u[2], u[1], u[0]];     // koz sırasına göre uzunluk (♣ ♦ ♥ ♠)
  const dengeli = zU.every((x) => x >= 2) && zU.filter((x) => x === 2).length <= 1 && Math.max(...zU) <= 5;
  const ort = ortakBilgi(o, p), s = sonTeklif(o), bizim = s && s.p % 2 === p % 2;
  const benimTeklif = o.ihale.filter((x) => x.p === p && x.t === "teklif").length;
  const enAz = y.enAz;
  const teklifEt = (b) => (b >= enAz && b <= 34 ? { t: "teklif", b } : { t: "pas" });
  // Kimse açmadıysa: açış
  if (!s) {
    if (h >= 20 && h <= 21 && dengeli) return teklifEt(5 + 4);
    if (h >= 15 && h <= 17 && dengeli) return teklifEt(4);
    if (h >= 12 || (h >= 10 && Math.max(...zU) >= 6)) {
      const z = zU[3] >= 5 && zU[3] >= zU[2] ? 3 : zU[2] >= 5 ? 2 : zU[1] >= 4 && zU[1] >= zU[0] ? 1 : 0;
      return teklifEt(z);
    }
    return { t: "pas" };
  }
  // Rakip açtı, ortak bir şey söylemedi: araya girme ya da kontr
  if (!bizim && !ort.min) {
    if (benimTeklif) return { t: "pas" };
    let en = -1;
    for (let z = 3; z >= 0; z--) if (zU[z] >= 5 && (en < 0 || zU[z] > zU[en])) en = z;
    if (h >= 10 && en >= 0) { let b = Math.floor(enAz / 5) * 5 + en; if (b < enAz) b += 5; if (b <= 9) return teklifEt(b); }
    if (h >= 16 && y.kontr && Math.floor(s.b / 5) <= 1) return { t: "kontr" };
    if (y.kontr && Math.floor(s.b / 5) >= 3 && h >= 14 && (s.b % 5 === 4 || zU[s.b % 5] >= 4)) return { t: "kontr" };
    return { t: "pas" };
  }
  // Ortakla birlikte hedef kontrat
  const toplam = h + ort.min;
  let koz = 4, uyum = 0;
  for (let z = 3; z >= 0; z--) { const t_ = zU[z] + (ort.renkler[z] || 0); if (ort.renkler[z] !== undefined && t_ >= 8 && t_ > uyum) { uyum = t_; koz = z; } }
  if (koz === 4 && !ort.min) for (let z = 3; z >= 0; z--) if (zU[z] >= 6) { koz = z; break; }
  const dag = koz < 4 ? zU.reduce((a, x, i) => a + (i === koz ? 0 : x === 0 ? 3 : x === 1 ? 2 : 0), 0) : 0;
  const t = toplam + dag;
  let seviye = t >= 37 ? 7 : t >= 33 ? 6 : koz === 4 ? (t >= 25 ? 3 : t >= 23 ? 2 : 1) : koz >= 2 ? (t >= 25 ? 4 : t >= 22 ? 3 : t >= 19 ? 2 : 1) : (t >= 28 ? 5 : t >= 25 ? 3 : t >= 21 ? 3 : t >= 18 ? 2 : 1);
  if (koz < 2 && seviye === 3 && t >= 25 && dengeli) { koz = 4; }
  let hedef = (seviye - 1) * 5 + koz;
  // Ortak açtı ama uyum yok, puanım az: kendi uzun rengimi göster ya da 1SA
  if (ort.min && koz === 4 && !uyum && benimTeklif === 0 && h >= 6 && t < 25) {
    for (let z = 3; z >= 0; z--) if (zU[z] >= 4) { let b = Math.floor(enAz / 5) * 5 + z; if (b < enAz) b += 5; if (b <= 9 || (h >= 10 && b <= 14)) return teklifEt(b); }
    if (enAz <= 4) return teklifEt(4);
  }
  if (!ort.min && h < 6) return { t: "pas" };
  if (bizim && s.b >= hedef) return { t: "pas" };
  if (hedef < enAz) {
    // hedef geçildi: rakip yüksek oynuyorsa kontr
    if (!bizim && y.kontr && toplam >= 22 && Math.floor(s.b / 5) >= 2) return { t: "kontr" };
    return { t: "pas" };
  }
  if (benimTeklif >= 3) return { t: "pas" };
  return teklifEt(hedef);
}

function bilinmeyenEnBuyuk(o, r, el) {   // r renginde hâlâ oynanmamış en büyük kart (elimdekiler dahil)
  for (let d = 14; d >= 2; d--) { const k = r * 13 + d - 2; if (o.oynanan.indexOf(k) < 0 && o.levye.every((x) => x.k !== k)) return k; }
  return null;
}
export function botKart(o) {
  const p = o.sira, el = o.eller[p], yasal = yasalKartlar(o, el), kr = kozRenk(o.kontrat.koz);
  const kucuk = (a) => a.slice().sort((x, y) => (renk(x) === kr) - (renk(y) === kr) || deger(x) - deger(y))[0];
  const buyuk = (a) => a.slice().sort((x, y) => deger(y) - deger(x))[0];
  if (!o.levye.length) {   // ilk kart
    // kesin alacak kart (rengin en büyüğü) varsa onu at; deklaran tarafı önce kozu çeker
    const deklaranTaraf = p % 2 === o.kontrat.deklaran % 2;
    if (deklaranTaraf && kr >= 0) { const koz = el.filter((k) => renk(k) === kr); if (koz.length && bilinmeyenEnBuyuk(o, kr) === koz[0]) return koz[0]; }
    for (const k of el) if (bilinmeyenEnBuyuk(o, renk(k)) === k && renk(k) !== kr) return k;
    const u = uzunluk(el); let r = -1;
    for (let i = 0; i < 4; i++) if (u[i] && i !== kr && (r < 0 || u[i] > u[r])) r = i;
    if (r < 0) r = renk(el[0]);
    const rr = el.filter((k) => renk(k) === r);
    return rr.length >= 2 && deger(rr[0]) === 13 && deger(rr[1]) === 12 ? rr[0] : rr[rr.length - 1];
  }
  // kim kazanıyor?
  const sim = (k) => { const yedek = o.levye; o.levye = yedek.concat([{ p, k }]); const a = levyeAlan(o); o.levye = yedek; return a; };
  const suAn = levyeAlan(o);
  const ortakKazaniyor = suAn % 2 === p % 2;
  const sonuncu = o.levye.length === 3;
  const kazananlar = yasal.filter((k) => sim(k) === p).sort((x, y) => (renk(x) === kr) - (renk(y) === kr) || deger(x) - deger(y));
  if (ortakKazaniyor && (sonuncu || o.levye.length === 2)) return kucuk(yasal.filter((k) => renk(k) !== kr).length ? yasal.filter((k) => renk(k) !== kr) : yasal);
  if (o.levye.length === 1 && renk(yasal[0]) === renk(o.levye[0].k)) {   // ikinci el küçük atar, kesin alamıyorsa
    const enB = buyuk(yasal);
    if (bilinmeyenEnBuyuk(o, renk(enB)) === enB && sim(enB) === p) return enB;
    return kucuk(yasal);
  }
  if (kazananlar.length) return kazananlar[0];
  return kucuk(yasal);
}

export function botOyna(o, oyuncu) {
  if (o.asama === "ihale") cagri(o, o.sira, botTeklif(o, o.sira));
  else kartOyna(o, kimOynar(o), botKart(o));
}
export function otomatik(o, p) { botOyna(o, p); }
export function hamle(o, p, g) {
  if (g.t) return cagri(o, p, g);
  const k = Number(g.kart);
  if (!Number.isInteger(k) || k < 0 || k > 51) throw new OyunHatasi("Kart yok.");
  kartOyna(o, p, k);
}
// Tarayıcı için öneri (insanın sırasında "Önerilen" düğmesi)
export function oneri(o, p) {
  try { return o.asama === "ihale" ? botTeklif(o, p) : null; } catch (e) { return null; }
}

export function gorunum(o, ben) {
  const k = o.kontrat, acik = k && (o.oynanan.length > 0 || o.levye.length > 0);
  const v = {
    tur: o.tur, el: o.el, toplamEl: o.toplamEl, puan: o.puan, sira: o.sira, dagitan: o.dagitan, asama: o.asama,
    oynayan: o.eller ? kimOynar(o) : null,
    elim: ben >= 0 && o.eller ? o.eller[ben].slice() : null,
    sayilar: o.eller ? o.eller.map((e) => e.length) : null,
    ihale: o.ihale, kontrat: k ? { ...k, ad: teklifAdi(k.b) } : null,
    yalanciEl: acik && o.eller ? o.eller[k.yalanci].slice() : null,
    levye: o.levye, sonLevye: o.sonLevye, alinan: o.alinan, zon: o.zon,
    bitti: o.bitti, oyunBitti: o.oyunBitti, gecmis: o.gecmis,
  };
  if (ben >= 0 && o.eller && !o.bitti && o.sira === ben && o.asama === "ihale") {
    v.yasal = yasalCagrilar(o, ben);
    v.oneri = oneri(o, ben);
  }
  if (ben >= 0 && o.eller && !o.bitti && o.asama === "oyun" && kimOynar(o) === ben) v.oynanabilir = yasalKartlar(o, o.eller[o.sira]);
  return v;
}
