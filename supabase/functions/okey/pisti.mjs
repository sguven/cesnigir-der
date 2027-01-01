// Pişti (4 kişi, karşılıklı ortak: 0-2 ve 1-3). Kurallar: Pagat, "Pishti" (https://www.pagat.com/fishing/pishti.html).
//  * 52 kart. Masaya 4 kart açılır (yalnız üstteki görünür), herkese 4 kart; eller bitince deste bitene dek yeniden 4'er kart.
//  * Atılan kart yerdeki üst kartla aynı sayıdaysa ya da vale (J) ise yerdeki bütün kartları alır.
//  * Yerde tek kart varken aynı kartla almak "pişti"dir: 10 puan; vale üstüne vale ile 20 puan.
//  * Kart puanları: her as 1, her vale 1, sinek 2'li 2, karo 10'lu 3; en çok kart alan taraf 3 puan (eşitlikte kimse almaz).
//  * Son elde yerde kalan kartlar en son kart alan tarafa gider (pişti sayılmaz). 151 puana ulaşan taraf kazanır.
// Kart numarası 0..51: renk = floor(k / 13) (0 maça, 1 kupa, 2 karo, 3 sinek), değer = k % 13 + 2 (11 vale, 14 as).
export const KART = true;
export const SURE = 30000;     // insan için hamle süresi
export const HEDEF = 151;

class OyunHatasi extends Error { constructor(m) { super(m); this.oyun = true; } }
const deger = (k) => (k % 13) + 2;
const renk = (k) => Math.floor(k / 13);
const VALE = 11;
export function kartPuani(k) {
  const d = deger(k);
  if (d === 14 || d === VALE) return 1;
  if (k === 3 * 13 + 0) return 2;      // sinek 2
  if (k === 2 * 13 + 8) return 3;      // karo 10
  return 0;
}
export function takim(p) { return p % 2; }
function karistir(n, rastgele) { const a = []; for (let i = 0; i < n; i++) a.push(i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rastgele() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function yeniOyun() {
  return { tur: "pisti", puan: [0, 0], el: 0, dagitan: 3, oyunBitti: null };
}
export function yeniEl(o, rastgele) {
  o.el += 1; o.dagitan = (o.dagitan + 1) % 4;
  o.deste = karistir(52, rastgele);
  o.yer = o.deste.splice(0, 4);
  // Pagat: masaya açılan ilk kart vale çıkarsa desteye karıştırılır; burada üstteki vale ise alttakiyle değiştirilir
  for (let i = 0; i < o.deste.length && deger(o.yer[3]) === VALE; i++) if (deger(o.deste[i]) !== VALE) { const t = o.yer[3]; o.yer[3] = o.deste[i]; o.deste[i] = t; }
  o.eller = [[], [], [], []];
  dagit(o);
  o.alinan = [[], []];      // takımların aldığı kartlar
  o.pisti = [0, 0];          // pişti puanları
  o.sonAlan = null; o.oynanan = 0;
  o.sira = (o.dagitan + 1) % 4;
  o.son = null;              // son hamle: { p, kart, aldi, pisti, kartlar }
  o.bitti = null;
}
function dagit(o) { for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const p = (o.dagitan + 1 + i) % 4; o.eller[p].push(o.deste.pop()); } }

export function kimOynar(o) { return o.sira; }
export function oynayabilir(o, p) { return !o.bitti && o.sira === p ? o.eller[p].slice() : []; }

// Kart atınca ne olur? (tarayıcı ipucu için de kullanır)
export function sonuc(yer, k) {
  if (!yer.length) return { aldi: false, pisti: 0 };
  const ust = yer[yer.length - 1];
  if (deger(k) === deger(ust)) return { aldi: true, pisti: yer.length === 1 ? (deger(k) === VALE ? 20 : 10) : 0 };
  if (deger(k) === VALE) return { aldi: true, pisti: 0 };
  return { aldi: false, pisti: 0 };
}

export function oyna(o, p, k) {
  if (o.bitti) throw new OyunHatasi("El bitti.");
  if (o.sira !== p) throw new OyunHatasi("Sıra sizde değil.");
  const el = o.eller[p], i = el.indexOf(k);
  if (i < 0) throw new OyunHatasi("Bu kart elinizde yok.");
  el.splice(i, 1);
  const s = sonuc(o.yer, k), t = takim(p);
  // Pagat: elin ilk kartıyla (masadaki 4 kart alınırken) ve en son kartla pişti sayılmaz
  if (s.pisti && (o.oynanan === 0 || (!o.deste.length && o.eller.every((e) => !e.length)))) s.pisti = 0;
  o.oynanan = (o.oynanan || 0) + 1;
  o.yer.push(k);
  if (s.aldi) {
    o.son = { p, kart: k, aldi: true, pisti: s.pisti, kartlar: o.yer.slice() };
    o.alinan[t].push(...o.yer); o.yer = []; o.pisti[t] += s.pisti; o.sonAlan = t;
  } else o.son = { p, kart: k, aldi: false, pisti: 0 };
  o.sira = (p + 1) % 4;
  if (o.eller.every((e) => !e.length)) {
    if (o.deste.length) dagit(o);
    else elBitir(o);
  }
}
function elBitir(o) {
  if (o.yer.length && o.sonAlan !== null) { o.alinan[o.sonAlan].push(...o.yer); o.yer = []; }
  const kart = [0, 0], cok = [0, 0];
  for (let t = 0; t < 2; t++) kart[t] = o.alinan[t].reduce((a, k) => a + kartPuani(k), 0);
  const n = [o.alinan[0].length, o.alinan[1].length];
  if (n[0] > n[1]) cok[0] = 3; else if (n[1] > n[0]) cok[1] = 3;
  const toplam = [0, 1].map((t) => kart[t] + cok[t] + o.pisti[t]);
  o.puan = o.puan.map((x, t) => x + toplam[t]);
  o.bitti = { kart, cok, pisti: o.pisti.slice(), sayi: n, toplam };
  if (Math.max(...o.puan) >= HEDEF && o.puan[0] !== o.puan[1]) o.oyunBitti = { kazanan: o.puan[0] > o.puan[1] ? 0 : 1 };
}
export function sonrakiEl(o, rastgele) {
  if (o.oyunBitti) { const y = yeniOyun(); Object.keys(o).forEach((k) => delete o[k]); Object.assign(o, y); }
  yeniEl(o, rastgele);
}

// Bot: alabiliyorsa alır (pişti önce); alamıyorsa rakibe kolay pişti vermeyen, puansız bir kart atar
export function botSec(o, p) {
  const el = o.eller[p], yer = o.yer;
  const gorulen = {}; [...o.alinan[0], ...o.alinan[1], ...yer, ...el].forEach((k) => { gorulen[deger(k)] = (gorulen[deger(k)] || 0) + 1; });
  let en = null, enP = -1e9;
  for (const k of el) {
    const s = sonuc(yer, k); let p_ = 0;
    if (s.aldi) {
      const kazanc = yer.reduce((a, x) => a + kartPuani(x), 0) + kartPuani(k) + s.pisti + (yer.length + 1) * 0.3;
      p_ = deger(k) === VALE && !s.pisti ? kazanc - 2.5 : kazanc + 1;   // valeyi boşa harcama
      if (deger(k) === VALE && yer.length < 3 && !s.pisti && yer.reduce((a, x) => a + kartPuani(x), 0) === 0) p_ = -3;
    } else {
      p_ = -kartPuani(k) * 2 - (deger(k) === VALE ? 4 : 0);
      if (!yer.length) p_ -= (4 - (gorulen[deger(k)] || 0)) * 0.8;   // boş yere atılan kart rakibe pişti verebilir
      else p_ += (gorulen[deger(k)] || 0) * 0.3 - yer.reduce((a, x) => a + kartPuani(x), 0) * 0.2;
    }
    if (p_ > enP) { enP = p_; en = k; }
  }
  return en;
}
export function botOyna(o, p) { oyna(o, p, botSec(o, p)); }
export function otomatik(o, p) { botOyna(o, p); }
export function hamle(o, p, g) {
  const k = Number(g.kart);
  if (!Number.isInteger(k) || k < 0 || k > 51) throw new OyunHatasi("Kart yok.");
  oyna(o, p, k);
}

export function gorunum(o, ben) {
  return {
    tur: o.tur, el: o.el, puan: o.puan, sira: o.sira, dagitan: o.dagitan, hedef: HEDEF,
    elim: ben >= 0 && o.eller ? o.eller[ben].slice() : null,
    sayilar: o.eller ? o.eller.map((e) => e.length) : null,
    yer: o.yer ? o.yer.slice(-1) : [], yerSayi: o.yer ? o.yer.length : 0,
    deste: o.deste ? o.deste.length : 0,
    alinanSayi: o.alinan ? o.alinan.map((a) => a.length) : [0, 0], pisti: o.pisti || [0, 0],
    son: o.son, bitti: o.bitti, oyunBitti: o.oyunBitti,
  };
}
