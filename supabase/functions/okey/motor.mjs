// Okey kural motoru (düz okey). Sunucuda (Edge Function "okey") çalışır; tarayıcıya yalnız oyuncunun kendi eli gider.
// Kurallar: Pagat, "Okey" (https://www.pagat.com/rummy/okey.html; kaynak Turgay Ünalan). Özet:
//  * 106 taş: 4 renk (sarı, mavi, siyah, kırmızı) × 1-13, her taştan 2 tane + 2 sahte okey.
//  * Gösterge rastgele açılır; aynı renkte bir üst sayı okeydir (13'ün üstü 1). Okey her taşın yerine geçer.
//    Sahte okey, okey taşının kendisi gibi (o renk ve sayı) kullanılır.
//  * Dağıtanın sağındaki (sıradaki) 15, öbürleri 14 taş alır. 15 taşlı oyuncu çekmeden bir taş atarak başlar.
//  * Sırası gelen ya da desteden çeker ya da solundakinin (bir önceki oyuncunun) son attığı taşı alır, sonra bir taş atar.
//  * Bitiş: 15 taşla, bir taşı atıp kalan 14 taşın hepsi per olunca. Per: aynı sayı farklı renk 3-4 taş, ya da aynı renk
//    sıralı en az 3 taş (1 başta: 1-2-3, ya da sonda: 12-13-1 olabilir; 13-1-2 olmaz). Ya da 7 çift (aynı taştan ikişer).
//  * Puan: herkes 20 ile başlar. Biten olunca öbürleri 2 kaybeder; okey atarak ya da çiftle bitince 4 kaybeder.
//    İlk turda göstergenin aynısını gösteren oyuncu için öbürleri 1 kaybeder. Biri 0'a inince oyun biter, en yüksek puanlı kazanır.
//  * Deste biterse el berabere biter, puan yazılmaz.
// Oyuncu sırası koltuk numarasıyla artar: 0 → 1 → 2 → 3 → 0.

export const RENKLER = ["sari", "mavi", "siyah", "kirmizi"];
export const SAHTE = [104, 105];
export const BASLANGIC_PUAN = 20;

export function renk(t) { return t >= 104 ? -1 : Math.floor(t / 26); }
export function sayi(t) { return t >= 104 ? 0 : (t % 13) + 1; }
function anahtar(r, s) { return r * 13 + (s - 1); }   // renk+sayı (iki kopya aynı anahtar)

export function karistir(dizi, rastgele) {
  const a = dizi.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rastgele() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function okeyTasi(gosterge) { return { r: renk(gosterge), s: (sayi(gosterge) % 13) + 1 }; }
// Taşın oyundaki değeri: { joker: true } ya da { r, s }
export function deger(t, ok) {
  if (t >= 104) return { r: ok.r, s: ok.s };
  if (renk(t) === ok.r && sayi(t) === ok.s) return { joker: true };
  return { r: renk(t), s: sayi(t) };
}
export function okeyMi(t, ok) { return t < 104 && renk(t) === ok.r && sayi(t) === ok.s; }

/* ---------- el kontrolü: 14 taşın hepsi per mi, ya da 7 çift mi ---------- */
function sayac(taslar, ok) {
  const c = new Array(52).fill(0); let w = 0;
  for (const t of taslar) { const d = deger(t, ok); if (d.joker) w++; else c[anahtar(d.r, d.s)]++; }
  return { c, w };
}
function perlere(c, w) {
  let i = 0; while (i < 52 && c[i] === 0) i++;
  if (i === 52) return w === 0;
  const r = Math.floor(i / 13), n = (i % 13) + 1;
  c[i]--;
  // 1) sıralı per, taş içinde (önündeki boşluklar okeyle dolar; önceki sayılar zaten tükendi)
  for (let j = 0; j <= Math.min(w, n - 1); j++) {
    const bas = n - j;
    if (sira(c, w - j, r, n + 1, bas)) { c[i]++; return true; }
  }
  // 2) 1, 12-13-1'in sonu olarak
  if (n === 1) {
    for (let bas = 12; bas >= 2; bas--) {   // bas..13 arası + 1
      if (yuksekSira(c, w, r, bas, 13)) { c[i]++; return true; }
    }
  }
  // 3) aynı sayı farklı renk
  const digerleri = [0, 1, 2, 3].filter((x) => x !== r);
  if (grup(c, w, n, digerleri, 0, 1)) { c[i]++; return true; }
  c[i]++;
  return false;
}
// sıra: bas..k-1 arası konuldu (uzunluk k - bas). En az 3 ise burada bitirip kalanla dene; olmazsa k ile uzat.
// k = 14, sondaki 1 demektir (12-13-1); sıranın başında 1 varsa ya da 13 taşı geçerse olmaz.
function sira(c, w, r, k, bas) {
  const uz = k - bas;
  if (uz >= 3 && perlere(c, w)) return true;
  if (uz >= 13) return false;
  if (k <= 13) return ekle(c, w, r, k, (cc, ww) => sira(cc, ww, r, k + 1, bas));
  if (k === 14 && bas > 1) return ekle(c, w, r, 1, (cc, ww) => uz + 1 >= 3 && perlere(cc, ww));
  return false;
}
function yuksekSira(c, w, r, k, son) {
  // k..son arası taşlar (gerçek ya da okey), sonra sondaki 1 zaten kullanıldı
  if (k > son) return perlere(c, w);
  return ekle(c, w, r, k, (cc, ww) => yuksekSira(cc, ww, r, k + 1, son));
}
// (r,s) taşını gerçekten ya da okeyle koy, sonra devam et
function ekle(c, w, r, s, devam) {
  const a = anahtar(r, s);
  if (c[a] > 0) { c[a]--; const ok = devam(c, w); c[a]++; if (ok) return true; }
  if (w > 0 && devam(c, w - 1)) return true;
  return false;
}
function grup(c, w, n, renkler, bas, adet) {
  if (adet >= 3 && perlere(c, w)) return true;
  if (adet >= 4) return false;
  for (let x = bas; x < renkler.length; x++) {
    if (ekle(c, w, renkler[x], n, (cc, ww) => grup(cc, ww, n, renkler, x + 1, adet + 1))) return true;
  }
  return false;
}
export function hepsiPer(taslar, ok) {
  if (taslar.length !== 14) return false;
  const { c, w } = sayac(taslar, ok);
  return perlere(c, w);
}
export function yediCift(taslar, ok) {
  if (taslar.length !== 14) return false;
  const { c, w } = sayac(taslar, ok);
  let tek = 0; for (const x of c) tek += x % 2;
  return tek <= w;
}

/* ---------- oyun ---------- */
export function yeniOyun(rastgele) {
  return { tur: "duz", el: 0, dagitan: Math.floor(rastgele() * 4), puan: [BASLANGIC_PUAN, BASLANGIC_PUAN, BASLANGIC_PUAN, BASLANGIC_PUAN], gecmis: [] };
}
export function yeniEl(o, rastgele) {
  let deste = karistir(Array.from({ length: 106 }, (_, i) => i), rastgele);
  const gi = deste.findIndex((t) => t < 104);
  const gosterge = deste.splice(gi, 1)[0];
  o.el++;
  if (o.el > 1) o.dagitan = (o.dagitan + 1) % 4;
  const ilk = (o.dagitan + 1) % 4;
  o.eller = [[], [], [], []];
  for (let k = 0; k < 4; k++) { const p = (ilk + k) % 4; o.eller[p] = deste.splice(0, k === 0 ? 15 : 14); }
  o.deste = deste;
  o.gosterge = gosterge;
  o.atilan = [[], [], [], []];       // atilan[p]: p'nin attığı taşlar (son eleman en üstte)
  o.sira = ilk;
  o.asama = "at";                    // "cek": çekmesi gerekiyor, "at": atması gerekiyor
  o.attiMi = [false, false, false, false];
  o.gosterdi = [false, false, false, false];
  o.bitti = null;
  o.oyunBitti = null;
  return o;
}
function hata(m) { const e = new Error(m); e.oyun = true; throw e; }
function ok(o) { return okeyTasi(o.gosterge); }

export function cek(o, p, kaynak) {
  if (o.bitti) hata("El bitti.");
  if (o.sira !== p) hata("Sıra sizde değil.");
  if (o.asama !== "cek") hata("Önce bir taş atmalısınız.");
  let t;
  if (kaynak === "yer") {
    const yer = o.atilan[(p + 3) % 4];
    if (!yer.length) hata("Yerde alınacak taş yok.");
    t = yer.pop();
  } else {
    if (!o.deste.length) hata("Deste bitti.");
    t = o.deste.shift();
  }
  o.eller[p].push(t);
  o.asama = "at";
  return t;
}
function eldenCikar(o, p, t) {
  const i = o.eller[p].indexOf(t);
  if (i < 0) hata("Bu taş elinizde yok.");
  o.eller[p].splice(i, 1);
}
export function at(o, p, t) {
  if (o.bitti) hata("El bitti.");
  if (o.sira !== p) hata("Sıra sizde değil.");
  if (o.asama !== "at") hata("Önce taş çekmelisiniz.");
  eldenCikar(o, p, t);
  o.atilan[p].push(t);
  o.attiMi[p] = true;
  if (!o.deste.length) { elBitir(o, { berabere: true }); return; }
  o.sira = (p + 1) % 4;
  o.asama = "cek";
}
// Biterken atılacak taş t; kalan 14 taş per ya da 7 çift olmalı
export function bitir(o, p, t) {
  if (o.bitti) hata("El bitti.");
  if (o.sira !== p) hata("Sıra sizde değil.");
  if (o.asama !== "at" || o.eller[p].length !== 15) hata("Bitmek için 15 taşınız olmalı.");
  const kalan = o.eller[p].slice(); const i = kalan.indexOf(t);
  if (i < 0) hata("Bu taş elinizde yok.");
  kalan.splice(i, 1);
  const per = hepsiPer(kalan, ok(o)), cift = !per && yediCift(kalan, ok(o));
  if (!per && !cift) hata("Eliniz henüz bitmedi: taşların hepsi per ya da 7 çift değil.");
  eldenCikar(o, p, t);
  o.atilan[p].push(t);
  const okeyle = okeyMi(t, ok(o));
  const kayip = okeyle || cift ? 4 : 2;
  for (let q = 0; q < 4; q++) if (q !== p) o.puan[q] -= kayip;
  elBitir(o, { kazanan: p, tas: t, okeyle, cift, kayip, el: kalan });
}
// İlk turda (oyuncu henüz taş atmadan) göstergenin aynısını göster: öbürleri 1 kaybeder
export function goster(o, p) {
  if (o.bitti) hata("El bitti.");
  if (o.attiMi[p] || o.gosterdi[p]) hata("Gösterge yalnız ilk taşınızı atmadan önce gösterilir.");
  const g = o.gosterge, ikiz = g % 26 < 13 ? g + 13 : g - 13;
  if (!o.eller[p].includes(ikiz)) hata("Elinizde göstergenin aynısı yok.");
  o.gosterdi[p] = true;
  for (let q = 0; q < 4; q++) if (q !== p) o.puan[q] -= 1;
  o.gecmis.push({ el: o.el, gosterge: p });
  oyunBittiMi(o);
}
function elBitir(o, sonuc) {
  o.bitti = sonuc;
  o.gecmis.push({ el: o.el, kazanan: sonuc.berabere ? null : sonuc.kazanan, kayip: sonuc.kayip || 0 });
  if (o.gecmis.length > 30) o.gecmis.splice(0, o.gecmis.length - 30);
  oyunBittiMi(o);
}
function oyunBittiMi(o) {
  if (Math.min(...o.puan) > 0) return;
  const en = Math.max(...o.puan);
  o.oyunBitti = { kazananlar: [0, 1, 2, 3].filter((q) => o.puan[q] === en) };
  if (!o.bitti) o.bitti = { oyunBitti: true };
}
// Oyun bittiyse puanları sıfırlayıp yeni oyuna, değilse sıradaki ele geç
export function sonrakiEl(o, rastgele) {
  if (o.oyunBitti) { o.puan = [BASLANGIC_PUAN, BASLANGIC_PUAN, BASLANGIC_PUAN, BASLANGIC_PUAN]; o.gecmis = []; o.oyunBitti = null; }
  return yeniEl(o, rastgele);
}

/* ---------- bot ---------- */
function fayda(t, el, okv) {
  const d = deger(t, okv);
  if (d.joker) return 1000;
  let f = 0; const renkler = new Set();
  for (const x of el) {
    if (x === t) continue;
    const e = deger(x, okv);
    if (e.joker) continue;
    if (e.s === d.s && e.r !== d.r && !renkler.has(e.r)) { renkler.add(e.r); f += 3; }
    if (e.r === d.r) {
      const fark = Math.abs(e.s - d.s), fark1 = Math.min(fark, Math.abs((e.s === 1 ? 14 : e.s) - (d.s === 1 ? 14 : d.s)));
      if (fark1 === 1) f += 3; else if (fark1 === 2) f += 1; else if (fark === 0) f += 1;
    }
  }
  return f;
}
export function botBitirebilir(el, okv) {
  for (const t of el) {
    const k = el.slice(); k.splice(k.indexOf(t), 1);
    if (hepsiPer(k, okv) || yediCift(k, okv)) return t;
  }
  return null;
}
// Botun bir hamlesi: çekme (gerekirse) + atma ya da bitirme
export function botOyna(o, p) {
  const okv = ok(o);
  if (o.asama === "cek") {
    const yer = o.atilan[(p + 3) % 4], ust = yer[yer.length - 1];
    let al = false;
    if (ust !== undefined) {
      const dene = o.eller[p].concat([ust]);
      if (botBitirebilir(dene, okv) !== null || okeyMi(ust, okv) || fayda(ust, dene, okv) >= 6) al = true;
    }
    if (!al && !o.deste.length) al = ust !== undefined;
    cek(o, p, al ? "yer" : "deste");
  }
  const bt = botBitirebilir(o.eller[p], okv);
  if (bt !== null) { bitir(o, p, bt); return; }
  let enAz = null, f = Infinity;
  for (const t of o.eller[p]) { const x = fayda(t, o.eller[p], okv) + Math.random() * 0.5; if (x < f) { f = x; enAz = t; } }
  at(o, p, enAz);
}
// Süresi dolan oyuncu için: çekmesi gerekiyorsa desteden çeker, sonra çektiği taşı (ilk turda en az işe yarayanı) atar
export function otomatik(o, p) {
  let son = null;
  if (o.asama === "cek") son = cek(o, p, o.deste.length ? "deste" : "yer");
  const okv = ok(o);
  if (son === null || okeyMi(son, okv)) {
    let enAz = null, f = Infinity;
    for (const t of o.eller[p]) { const x = fayda(t, o.eller[p], okv); if (x < f) { f = x; enAz = t; } }
    son = enAz;
  }
  at(o, p, son);
}

/* ---------- oyuncuya gidecek görünüm ---------- */
export function gorunum(o, p) {
  if (!o.eller) return { tur: o.tur, puan: o.puan, el: 0 };
  const acikEl = o.bitti && o.bitti.kazanan !== undefined && o.bitti.kazanan !== null;
  return {
    tur: o.tur, el: o.el, dagitan: o.dagitan, sira: o.sira, asama: o.asama, puan: o.puan,
    gosterge: o.gosterge, deste: o.deste.length,
    atilan: o.atilan.map((a) => a.slice(-3)),
    sayilar: o.eller.map((e) => e.length),
    elim: p >= 0 ? o.eller[p].slice() : null,
    gosterebilir: p >= 0 && !o.bitti && !o.attiMi[p] && !o.gosterdi[p] && o.eller[p].includes(o.gosterge % 26 < 13 ? o.gosterge + 13 : o.gosterge - 13),
    bitti: o.bitti ? { ...o.bitti, el: acikEl ? o.bitti.el : undefined } : null,
    oyunBitti: o.oyunBitti,
    gecmis: o.gecmis.slice(-8),
  };
}
