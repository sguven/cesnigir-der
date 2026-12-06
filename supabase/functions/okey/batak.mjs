// İhaleli batak (4 kişi, herkes kendi için). Kahvehanelerde yaygın oynanan şekli; ana hatlar: gamerules.com "Batak"
// (https://gamerules.com/rules/batak/): en yüksek ihaleyi veren kozu seçip ilk kartı atar, koz kırılmadan koz açılmaz,
// ihalesini tutturamayan ihalesi kadar eksi yazar, ~10 el oynanır.
//  * 52 kart, herkese 13. İhale dağıtanın sağındakinden (sıradakinden) başlar: 4-13 arası teklif ya da pas. Pas diyen bir daha teklif veremez.
//    Herkes pas derse dağıtan 4'e mecbur kalır.
//  * İhaleyi alan kozu seçer ve ilk kartı atar. Koz kırılmadan (biri kesmeden) koz açılmaz; elde yalnız koz kaldıysa açılır.
//  * Renge uymak zorunludur; açılan renkte yerdekinden büyük kartınız varsa büyüğünü atmalısınız (yükseltme).
//    Renk yoksa koz atmak zorunludur (yerde koz varsa ondan büyük kozla, varsa). Koz da yoksa istediğiniz kartı atarsınız.
//  * Puan: herkes aldığı el sayısı kadar yazar. İhaleyi alan, ihalesi kadar ya da fazla aldıysa aldığı kadar yazar;
//    az aldıysa ihalesi kadar eksi yazar (battı). 10 el oynanır, puanı en çok olan kazanır.
// Kart: 0..51, renk = floor(k / 13) (0 ♠, 1 ♥, 2 ♦, 3 ♣), değer = k % 13 + 2 (14 as).
export const KART = true;
export const SURE = 40000;
export const TOPLAM_EL = 10;
export const MIN_IHALE = 4;

class OyunHatasi extends Error { constructor(m) { super(m); this.oyun = true; } }
const deger = (k) => (k % 13) + 2;
const renk = (k) => Math.floor(k / 13);
function karistir(n, rastgele) { const a = []; for (let i = 0; i < n; i++) a.push(i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rastgele() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const sirala = (el) => el.slice().sort((a, b) => renk(a) - renk(b) || deger(b) - deger(a));

export function yeniOyun() { return { tur: "batak", puan: [0, 0, 0, 0], el: 0, toplamEl: TOPLAM_EL, dagitan: 3, oyunBitti: null, gecmis: [] }; }
export function yeniEl(o, rastgele) {
  o.el += 1; o.dagitan = (o.dagitan + 1) % 4;
  const d = karistir(52, rastgele);
  o.eller = [0, 1, 2, 3].map((p) => sirala(d.slice(p * 13, p * 13 + 13)));
  o.asama = "ihale";            // ihale → koz → oyun
  o.ihale = [];                 // { p, n } n=0 pas
  o.pasDedi = [false, false, false, false];
  o.sira = (o.dagitan + 1) % 4;
  o.alan = null; o.ihaleSayi = 0; o.koz = null; o.kozKirildi = false;
  o.levye = []; o.sonLevye = null; o.alinan = [0, 0, 0, 0]; o.oynanan = [];
  o.bitti = null;
}
export function kimOynar(o) { return o.sira; }

function enYuksek(o) { return o.ihale.reduce((m, x) => (x.n > (m ? m.n : 0) ? x : m), null); }
export function ihaleVer(o, p, n) {
  if (o.bitti || o.asama !== "ihale") throw new OyunHatasi("İhale bitti.");
  if (o.sira !== p) throw new OyunHatasi("Sıra sizde değil.");
  const e = enYuksek(o), enAz = e ? e.n + 1 : MIN_IHALE;
  if (n) {
    if (!Number.isInteger(n) || n < enAz || n > 13) throw new OyunHatasi("En az " + enAz + " deyin ya da pas geçin.");
    o.ihale.push({ p, n });
  } else { o.ihale.push({ p, n: 0 }); o.pasDedi[p] = true; }
  // sıradaki pas dememiş oyuncu
  const kalan = [0, 1, 2, 3].filter((q) => !o.pasDedi[q]);
  const yeni = enYuksek(o);
  if (kalan.length === 0) { ihaleBitir(o, o.dagitan, MIN_IHALE); return; }   // herkes pas: dağıtan 4'e mecbur
  if (kalan.length === 1 && yeni) { ihaleBitir(o, yeni.p, yeni.n); return; }
  if (yeni && yeni.n === 13) { ihaleBitir(o, yeni.p, 13); return; }
  let q = (p + 1) % 4; while (o.pasDedi[q]) q = (q + 1) % 4;
  o.sira = q;
}
function ihaleBitir(o, p, n) { o.alan = p; o.ihaleSayi = n; o.asama = "koz"; o.sira = p; }
export function kozSec(o, p, r) {
  if (o.bitti || o.asama !== "koz") throw new OyunHatasi("Şimdi koz seçilmez.");
  if (o.alan !== p) throw new OyunHatasi("Kozu ihaleyi alan seçer.");
  if (!(r >= 0 && r <= 3)) throw new OyunHatasi("Koz yok.");
  o.koz = r; o.asama = "oyun"; o.sira = p;
}

function levyeAlan(o) {
  let en = o.levye[0];
  for (const x of o.levye.slice(1)) {
    const a = renk(x.k), b = renk(en.k);
    if (a === b && deger(x.k) > deger(en.k)) en = x;
    else if (a === o.koz && b !== o.koz) en = x;
  }
  return en;
}
export function yasalKartlar(o, el) {
  if (!o.levye.length) {
    const kozsuz = el.filter((k) => renk(k) !== o.koz);
    return o.kozKirildi || !kozsuz.length ? el.slice() : kozsuz;
  }
  const ilk = renk(o.levye[0].k), en = levyeAlan(o);
  const uy = el.filter((k) => renk(k) === ilk);
  if (uy.length) {
    if (renk(en.k) !== ilk) return uy;                       // yere koz düşmüş: renge uymak yeter
    const buyuk = uy.filter((k) => deger(k) > deger(en.k));
    return buyuk.length ? buyuk : uy;
  }
  const koz = el.filter((k) => renk(k) === o.koz);
  if (koz.length) {
    if (renk(en.k) === o.koz) { const b = koz.filter((k) => deger(k) > deger(en.k)); return b.length ? b : koz; }
    return koz;
  }
  return el.slice();
}
export function kartOyna(o, p, k) {
  if (o.bitti || o.asama !== "oyun") throw new OyunHatasi("Şimdi kart atılmaz.");
  if (o.sira !== p) throw new OyunHatasi("Sıra sizde değil.");
  const el = o.eller[p];
  if (el.indexOf(k) < 0) throw new OyunHatasi("Bu kart elinizde yok.");
  if (yasalKartlar(o, el).indexOf(k) < 0) throw new OyunHatasi(o.levye.length ? "Kurala uygun bir kart atın (parlayanlar)." : "Koz kırılmadan koz açılmaz.");
  el.splice(el.indexOf(k), 1);
  if (renk(k) === o.koz) o.kozKirildi = true;
  o.levye.push({ p, k }); o.oynanan.push(k);
  if (o.levye.length < 4) { o.sira = (p + 1) % 4; return; }
  const alan = levyeAlan(o).p;
  o.sonLevye = { kartlar: o.levye.slice(), alan };
  o.alinan[alan] += 1; o.levye = []; o.sira = alan;
  if (o.eller.every((e) => !e.length)) puanla(o);
}
function puanla(o) {
  const puan = o.alinan.slice();
  const tuttu = o.alinan[o.alan] >= o.ihaleSayi;
  if (!tuttu) puan[o.alan] = -o.ihaleSayi;
  o.puan = o.puan.map((x, i) => x + puan[i]);
  o.bitti = { alan: o.alan, ihale: o.ihaleSayi, koz: o.koz, alinan: o.alinan.slice(), tuttu, puan };
  o.gecmis.push({ el: o.el, alan: o.alan, ihale: o.ihaleSayi, puan });
  if (o.el >= o.toplamEl) { const en = Math.max(...o.puan); o.oyunBitti = { kazananlar: [0, 1, 2, 3].filter((i) => o.puan[i] === en) }; }
}
export function sonrakiEl(o, rastgele) {
  if (o.oyunBitti) { const y = yeniOyun(); y.dagitan = o.dagitan; Object.keys(o).forEach((x) => delete o[x]); Object.assign(o, y); }
  yeniEl(o, rastgele);
}

/* ---------- bot ---------- */
// Elin tahmini levye sayısı (koz r iken)
export function tahmin(el, r) {
  let t = 0;
  for (let s = 0; s < 4; s++) {
    const kr = el.filter((k) => renk(k) === s).map(deger).sort((a, b) => b - a);
    if (s === r) { t += kr.filter((d) => d >= 12).length + Math.max(0, kr.length - 3) * 0.9 + (kr.length >= 3 ? 0.4 : 0); continue; }
    if (kr[0] === 14) t += 1;
    if (kr.includes(13) && kr.length >= 2) t += kr[0] === 14 ? 0.9 : 0.5;
    if (kr.includes(12) && kr.length >= 3 && kr[0] >= 13) t += 0.3;
    if (r !== null && kr.length <= 1) { const kozSay = el.filter((k) => renk(k) === r).length; t += Math.min(kozSay > 3 ? 1 : 0.5, 2 - kr.length) * 0.6; }
  }
  return t;
}
export function enIyiKoz(el) {
  let en = 0, eT = -1;
  for (let r = 0; r < 4; r++) { const t = tahmin(el, r) + el.filter((k) => renk(k) === r).length * 0.01; if (t > eT) { eT = t; en = r; } }
  return { r: en, t: eT };
}
export function botIhale(o, p) {
  const { t } = enIyiKoz(o.eller[p]);
  const e = enYuksek(o), enAz = e ? e.n + 1 : MIN_IHALE;
  const hedef = Math.floor(t);
  return hedef >= enAz ? enAz : 0;
}
function bilinmeyenEnBuyuk(o, r) {
  for (let d = 14; d >= 2; d--) { const k = r * 13 + d - 2; if (o.oynanan.indexOf(k) < 0) return k; }
  return null;
}
export function botKart(o, p) {
  const el = o.eller[p], yasal = yasalKartlar(o, el);
  const kucuk = (a) => a.slice().sort((x, y) => (renk(x) === o.koz) - (renk(y) === o.koz) || deger(x) - deger(y))[0];
  if (!o.levye.length) {
    if (p === o.alan) {   // ihaleyi alan önce kozları çeker
      const koz = yasal.filter((k) => renk(k) === o.koz);
      if (koz.length && bilinmeyenEnBuyuk(o, o.koz) === koz[0]) return koz[0];
    }
    for (const k of yasal) if (renk(k) !== o.koz && bilinmeyenEnBuyuk(o, renk(k)) === k) return k;
    return kucuk(yasal);
  }
  const sim = (k) => { const y = o.levye; o.levye = y.concat([{ p, k }]); const a = levyeAlan(o).p; o.levye = y; return a; };
  const kazanan = yasal.filter((k) => sim(k) === p).sort((x, y) => (renk(x) === o.koz) - (renk(y) === o.koz) || deger(x) - deger(y));
  if (kazanan.length) {
    // son atansa en küçük kazananı; değilse kesin alacaksa al, yoksa küçük at
    if (o.levye.length === 3) return kazanan[0];
    const enB = kazanan[kazanan.length - 1];
    if (renk(enB) === o.koz || bilinmeyenEnBuyuk(o, renk(enB)) === enB) return kazanan.find((k) => renk(k) === renk(enB) && bilinmeyenEnBuyuk(o, renk(k)) === k) || kazanan[0];
    return kazanan[0];
  }
  return kucuk(yasal);
}
export function botOyna(o) {
  const p = o.sira;
  if (o.asama === "ihale") ihaleVer(o, p, botIhale(o, p));
  else if (o.asama === "koz") kozSec(o, p, enIyiKoz(o.eller[p]).r);
  else kartOyna(o, p, botKart(o, p));
}
export function otomatik(o, p) { botOyna(o, p); }
export function hamle(o, p, g) {
  if (g.t === "ihale") return ihaleVer(o, p, Number(g.b) || 0);
  if (g.t === "pas") return ihaleVer(o, p, 0);
  if (g.t === "koz") return kozSec(o, p, Number(g.b));
  const k = Number(g.kart);
  if (!Number.isInteger(k) || k < 0 || k > 51) throw new OyunHatasi("Kart yok.");
  kartOyna(o, p, k);
}

export function gorunum(o, ben) {
  const v = {
    tur: o.tur, el: o.el, toplamEl: o.toplamEl, puan: o.puan, sira: o.sira, dagitan: o.dagitan, asama: o.asama,
    elim: ben >= 0 && o.eller ? o.eller[ben].slice() : null,
    sayilar: o.eller ? o.eller.map((e) => e.length) : null,
    ihale: o.ihale, alan: o.alan, ihaleSayi: o.ihaleSayi, koz: o.koz, kozKirildi: o.kozKirildi,
    levye: o.levye, sonLevye: o.sonLevye, alinan: o.alinan,
    bitti: o.bitti, oyunBitti: o.oyunBitti, gecmis: o.gecmis,
  };
  if (ben >= 0 && o.eller && !o.bitti && o.sira === ben) {
    if (o.asama === "ihale") { const e = enYuksek(o); v.enAz = e ? e.n + 1 : MIN_IHALE; const b = botIhale(o, ben); v.oneri = b ? { t: "ihale", b } : { t: "pas" }; v.tahmin = Math.round(enIyiKoz(o.eller[ben]).t * 10) / 10; }
    else if (o.asama === "koz") v.oneri = { t: "koz", b: enIyiKoz(o.eller[ben]).r };
    else v.oynanabilir = yasalKartlar(o, o.eller[ben]);
  }
  return v;
}
