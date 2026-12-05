// 101 okey kural motoru. Sunucuda (Edge Function "okey") çalışır; tarayıcı da aynı dosyayı yalnız "kaç puan açar"
// önizlemesi ve ıstakayı dizmek için yükler (karar her zaman sunucunundur).
// Kurallar: Pagat, "Okey 101" (https://www.pagat.com/rummy/okey101.html; John McLeod, Erol Karataş'a dayanarak). Özet:
//  * 106 taş, gösterge ve okey düz okeydeki gibi. Okey her taşın yerine geçer; sahte okey okey taşının kendisi gibi sayılır.
//  * Dağıtanın sağındaki (sıradaki) 22, öbürleri 21 taş alır; o oyuncu çekmeden başlar.
//  * Sırası gelen desteden çeker ya da bir önceki oyuncunun attığı taşı alır. Yerden alınan taş o el açılan ya da işlenen
//    bir perde kullanılmalıdır ("Geri ver" ile yere bırakılabilir). Sonra isterse per açar / işler ve bir taş atar.
//  * El açma: aynı elde, elden, toplamı en az 101 olan perler (aynı sayı farklı renk 3-4 taş ya da aynı renk sıralı en az
//    3 taş; 1 yalnız başta olur, 12-13-1 olmaz). Okey yerine geçtiği taşın değerini alır. Ya da en az 5 çift.
//    Çiftle açan yalnız çift indirir ve masadaki perlere işler. Elindeki taşların hepsini (biri hariç) tek seferde seri/grup
//    olarak indiren 101'e bakılmadan açar ve biter ("elden bitme").
//  * Açtıktan sonra herkesin perine işlenebilir (taş eklenir). Okey masaya konunca yerinde kalır, alınamaz.
//  * Masadaki bir pere işlenebilecek taşı atmak ve okey atmak 101 ceza (bitirirken atılan son taş hariç).
//  * Bitiş: elde tek taş kalınca onu atarak. Her el sonunda puan (az olan iyi):
//      biten −101; seri açanlar elindeki taşların toplamı; çiftle açanlar toplamın 2 katı; açmayanlar 202.
//      Okey atarak ya da çiftle bitince hepsi 2 katı (açmayan 404), ikisi birden olunca 4 katı (açmayan yine 404).
//      Elden bitme: biten −202, öbürleri 404 (okey atarak: −404 / 808). Elde kalan her okey 101.
//  * Deste biterse el puansız biter (elinde okey kalan 101 alır), aynı dağıtan yeniden dağıtır. Dört oyuncu da çiftle
//    açmışsa da el böyle biter.
//  * Oyun TOPLAM_EL el sürer (Pagat sayıyı oyunculara bırakır); en az puanlı kazanır. Para, bahis, ödül yok.
import { renk, sayi, karistir, okeyTasi, deger, okeyMi } from "./motor.mjs";

export const TOPLAM_EL = 5;
export const CEZA = 101;
const anahtar = (r, s) => r * 13 + (s - 1);

/* ---------- per çözme ---------- */
// Taş listesini bir per olarak yorumla. En yüksek değerli yorumu döndürür ya da null.
// { tip: "seri", r, bas, taslar (sıralı), deger } | { tip: "grup", s, taslar, deger } | { tip: "cift", taslar, deger: 0 }
export function perCoz(taslar, okv, tipler = ["seri", "grup", "cift"]) {
  if (!Array.isArray(taslar) || new Set(taslar).size !== taslar.length) return null;
  const d = taslar.map((t) => deger(t, okv));
  const jok = taslar.filter((_, i) => d[i].joker), gercek = taslar.map((t, i) => ({ t, ...d[i] })).filter((x) => !x.joker);
  const n = taslar.length;
  let en = null;
  if (tipler.includes("cift") && n === 2) {
    if (gercek.length < 2 || (gercek[0].r === gercek[1].r && gercek[0].s === gercek[1].s)) return { tip: "cift", taslar: taslar.slice(), deger: 0 };
  }
  if (tipler.includes("grup") && n >= 3 && n <= 4 && gercek.length) {
    const s = gercek[0].s, renkler = new Set(gercek.map((x) => x.r));
    if (gercek.every((x) => x.s === s) && renkler.size === gercek.length) en = { tip: "grup", s, taslar: gercek.map((x) => x.t).concat(jok), deger: s * n };
  }
  if (tipler.includes("seri") && n >= 3 && n <= 13 && gercek.length) {
    const r = gercek[0].r, sayilar = gercek.map((x) => x.s);
    if (gercek.every((x) => x.r === r) && new Set(sayilar).size === sayilar.length) {
      const mn = Math.min(...sayilar), mx = Math.max(...sayilar);
      if (mx - mn + 1 <= n) {
        const bas = Math.min(mn, 14 - n);
        const sirali = []; let j = 0;
        for (let k = bas; k < bas + n; k++) { const g = gercek.find((x) => x.s === k); sirali.push(g ? g.t : jok[j++]); }
        const dg = n * bas + (n * (n - 1)) / 2;
        if (!en || dg > en.deger) en = { tip: "seri", r, bas, taslar: sirali, deger: dg };
      }
    }
  }
  return en;
}
// t taşı masadaki pere işlenebilir mi? "son" | "bas" | "grup" | null
export function isleyebilir(t, per, okv) {
  const d = deger(t, okv);
  if (per.tip === "cift") return null;
  if (per.tip === "grup") {
    if (per.taslar.length >= 4) return null;
    if (d.joker) return "grup";
    if (d.s !== per.s) return null;
    const var_ = per.taslar.map((x) => deger(x, okv)).filter((x) => !x.joker).map((x) => x.r);
    return var_.includes(d.r) ? null : "grup";
  }
  const son = per.bas + per.taslar.length - 1;
  if (d.joker) return son < 13 ? "son" : per.bas > 1 ? "bas" : null;
  if (d.r !== per.r) return null;
  if (d.s === son + 1 && son < 13) return "son";
  if (d.s === per.bas - 1) return "bas";
  return null;
}
// Masadaki perde duran okeyin yerine asıl taşı koyup okeyi almak (Türkiye'de yaygın oynanış; Pagat'ta yok,
// Serhat istedi, 5 Ara 2026). t okeyin yerine geçtiği taşsa okeyin per içindeki sırasını, değilse -1 döndürür.
export function degisebilir(t, per, okv) {
  const d = deger(t, okv);
  if (d.joker || per.tip === "cift") return -1;
  const dl = per.taslar.map((x) => deger(x, okv));
  if (per.tip === "seri") {
    if (d.r !== per.r) return -1;
    const i = d.s - per.bas;
    return i >= 0 && i < per.taslar.length && dl[i].joker ? i : -1;
  }
  if (d.s !== per.s) return -1;
  if (dl.some((x) => !x.joker && x.r === d.r)) return -1;   // bu renk zaten var
  return dl.findIndex((x) => x.joker);
}
function herhangiPereIsler(t, perler, okv) { return perler.some((p) => isleyebilir(t, p, okv)); }
// Elde kalan taşların puanı (okey 101)
export function elDegeri(el, okv) {
  let top = 0;
  for (const t of el) { const d = deger(t, okv); top += d.joker ? CEZA : d.s; }
  return top;
}

/* ---------- en iyi açılış (bot ve ıstaka dizme için) ---------- */
// Eldeki taşlardan çakışmayan seri/grup perlerinin en yüksek toplamını arar. En az `birak` taş elde kalır.
export function enIyiPerler(el, okv, birak = 1, sinir = 40000) {
  const c = new Array(52).fill(0), idler = Array.from({ length: 52 }, () => []), jok = [];
  for (const t of el) { const d = deger(t, okv); if (d.joker) jok.push(t); else { c[anahtar(d.r, d.s)]++; idler[anahtar(d.r, d.s)].push(t); } }
  const W = jok.length, adaylar = [];
  for (let r = 0; r < 4; r++) for (let bas = 1; bas <= 11; bas++) {
    let eksik = 0;
    for (let L = 1; bas + L - 1 <= 13 && L <= 9; L++) {
      if (!c[anahtar(r, bas + L - 1)]) eksik++;
      if (eksik > W) break;
      if (L >= 3) { const k = []; for (let x = bas; x < bas + L; x++) k.push(anahtar(r, x)); adaylar.push({ k, deger: L * bas + (L * (L - 1)) / 2 }); }
    }
  }
  const altKume = [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3], [0, 1, 2, 3]];
  for (let s = 1; s <= 13; s++) for (const rs of altKume) {
    const k = rs.map((r) => anahtar(r, s));
    if (k.filter((a) => !c[a]).length <= W) adaylar.push({ k, deger: s * k.length });
  }
  adaylar.sort((a, b) => b.deger - a.deger);
  const sinirTas = el.length - birak;
  let en = { deger: 0, sec: [] }, dugum = 0;
  const sec = [];
  function kalanUst() { let u = W * 13; for (let a = 0; a < 52; a++) u += c[a] * ((a % 13) + 1); return u; }
  function dfs(i, w, toplam, kullanilan) {
    if (toplam > en.deger) en = { deger: toplam, sec: sec.map((x) => x.slice()) };
    if (++dugum > sinir) return;
    if (toplam + kalanUst() <= en.deger) return;
    for (let j = i; j < adaylar.length; j++) {
      const a = adaylar[j];
      if (kullanilan + a.k.length > sinirTas) continue;
      let gerek = 0; for (const x of a.k) if (!c[x]) gerek++;
      if (gerek > w) continue;
      const kul = []; for (const x of a.k) if (c[x]) { c[x]--; kul.push(x); }
      sec.push(a.k.map((x) => (kul.includes(x) ? x : -1)));
      dfs(j, w - gerek, toplam + a.deger, kullanilan + a.k.length);
      sec.pop(); for (const x of kul) c[x]++;
      if (dugum > sinir) return;
    }
  }
  dfs(0, W, 0, 0);
  // anahtarları taş numaralarına çevir
  const kopya = idler.map((a) => a.slice()), jk = jok.slice();
  const perler = en.sec.map((k) => k.map((x) => (x >= 0 ? kopya[x].shift() : jk.shift())));
  return { deger: en.deger, perler };
}
// Eldeki çiftler (okey tek taşla çift olur)
export function ciftler(el, okv) {
  const g = {}, jok = [];
  for (const t of el) { const d = deger(t, okv); if (d.joker) jok.push(t); else (g[anahtar(d.r, d.s)] = g[anahtar(d.r, d.s)] || []).push(t); }
  const sonuc = [], tek = [];
  for (const k of Object.keys(g)) { const a = g[k]; while (a.length >= 2) sonuc.push([a.shift(), a.shift()]); if (a.length) tek.push(a[0]); }
  while (jok.length && tek.length) sonuc.push([tek.shift(), jok.shift()]);
  if (jok.length >= 2) sonuc.push([jok.shift(), jok.shift()]);
  return sonuc;
}

/* ---------- oyun ---------- */
export function yeniOyun(rastgele) {
  return { tur: "101", el: 0, toplamEl: TOPLAM_EL, dagitan: Math.floor(rastgele() * 4), puan: [0, 0, 0, 0], gecmis: [] };
}
export function yeniEl(o, rastgele) {
  const deste = karistir(Array.from({ length: 106 }, (_, i) => i), rastgele);
  const gosterge = deste.splice(deste.findIndex((t) => t < 104), 1)[0];
  const yeniden = o.bitti && o.bitti.berabere;   // puansız biten el aynı dağıtanla yeniden dağıtılır
  if (!yeniden) { o.el++; if (o.el > 1) o.dagitan = (o.dagitan + 1) % 4; }
  const ilk = (o.dagitan + 1) % 4;
  o.eller = [[], [], [], []];
  for (let k = 0; k < 4; k++) o.eller[(ilk + k) % 4] = deste.splice(0, k === 0 ? 22 : 21);
  o.deste = deste;
  o.gosterge = gosterge;
  o.atilan = [[], [], [], []];
  o.perler = [];                         // masadaki perler: { id, sahip, tip, taslar, r?, bas?, s? }
  o.perNo = 0;
  o.acti = [null, null, null, null];     // "seri" | "cift"
  o.acisDeger = [0, 0, 0, 0];
  o.ceza = [0, 0, 0, 0];
  o.zorunlu = null;                      // yerden alınan, bu el kullanılması gereken taş
  o.elden = null;
  o.sira = ilk;
  o.asama = "at";
  o.attiMi = [false, false, false, false];
  o.not = null;                          // son ceza ya da olay (ekranda kısa yazı)
  o.bitti = null;
  o.oyunBitti = null;
  return o;
}
function hata(m) { const e = new Error(m); e.oyun = true; throw e; }
function okv(o) { return okeyTasi(o.gosterge); }
function siraKontrol(o, p, asama) {
  if (o.bitti) hata("El bitti.");
  if (o.sira !== p) hata("Sıra sizde değil.");
  if (asama === "at" && o.asama !== "at") hata("Önce taş çekmelisiniz.");
  if (asama === "cek" && o.asama !== "cek") hata("Taşınızı zaten aldınız.");
}

export function cek(o, p, kaynak) {
  siraKontrol(o, p, "cek");
  let t;
  if (kaynak === "yer") {
    const yer = o.atilan[(p + 3) % 4];
    if (!yer.length) hata("Yerde alınacak taş yok.");
    t = yer.pop();
    o.zorunlu = t;
  } else {
    if (!o.deste.length) { berabere(o, "Deste bitti"); return null; }
    t = o.deste.shift();
    o.zorunlu = null;
  }
  o.eller[p].push(t);
  o.asama = "at";
  return t;
}
// Yerden alınan taşı kullanmadan geri bırak, desteden çekmeye dön
export function geriVer(o, p) {
  siraKontrol(o, p, "at");
  const t = o.zorunlu;
  if (t === null || !o.eller[p].includes(t)) hata("Geri verilecek taş yok.");
  o.eller[p].splice(o.eller[p].indexOf(t), 1);
  o.atilan[(p + 3) % 4].push(t);
  o.zorunlu = null;
  o.asama = "cek";
}
function eldenAl(o, p, taslar) {
  const el = o.eller[p];
  for (const t of taslar) { if (!el.includes(t)) hata("Bu taş elinizde yok."); }
  for (const t of taslar) el.splice(el.indexOf(t), 1);
}
// Per indir (açılış dahil). gruplar: [[taş, ...], ...]
export function ac(o, p, gruplar) {
  siraKontrol(o, p, "at");
  if (!Array.isArray(gruplar) || !gruplar.length || gruplar.length > 11) hata("İndirilecek per yok.");
  const hepsi = gruplar.flat();
  if (new Set(hepsi).size !== hepsi.length) hata("Aynı taş iki kez seçilmiş.");
  if (hepsi.some((t) => !o.eller[p].includes(t))) hata("Bu taş elinizde yok.");
  if (hepsi.length >= o.eller[p].length) hata("Atmak için elinizde bir taş kalmalı.");
  const ok = okv(o), acti = o.acti[p];
  const tipler = acti === "seri" ? ["seri", "grup"] : acti === "cift" ? ["cift"] : ["seri", "grup", "cift"];
  const cozum = gruplar.map((g) => perCoz(g, ok, tipler));
  const bozuk = cozum.findIndex((x) => !x);
  if (bozuk >= 0) hata(acti === "cift" ? "Çiftle açtınız: yalnız çift indirebilirsiniz." : (bozuk + 1) + ". grup geçerli bir per değil.");
  let elden = false;
  if (!acti) {
    const ciftSay = cozum.filter((x) => x.tip === "cift").length;
    if (ciftSay && ciftSay !== cozum.length) hata("Çiftlerle seri/grup birlikte açılmaz.");
    if (o.zorunlu !== null && o.eller[p].includes(o.zorunlu) && !hepsi.includes(o.zorunlu)) hata("Yerden aldığınız taş açtığınız perlerde olmalı.");
    if (ciftSay) {
      if (ciftSay < 5) hata("Çiftle açmak için en az 5 çift gerekir.");
      o.acti[p] = "cift";
    } else {
      const top = cozum.reduce((a, x) => a + x.deger, 0);
      elden = hepsi.length === o.eller[p].length - 1;
      if (top < 101 && !elden) hata("Açmak için en az 101 gerekir; seçtikleriniz " + top + " ediyor.");
      o.acti[p] = "seri"; o.acisDeger[p] = top;
      if (elden) o.elden = p;
    }
  }
  eldenAl(o, p, hepsi);
  if (o.zorunlu !== null && hepsi.includes(o.zorunlu)) o.zorunlu = null;
  for (const x of cozum) o.perler.push({ id: ++o.perNo, sahip: p, ...x });
  if (o.acti.every((a) => a === "cift")) berabere(o, "Dört oyuncu da çiftle açtı");
}
// Masadaki bir pere taş işle
export function isle(o, p, t, perId) {
  siraKontrol(o, p, "at");
  if (!o.acti[p]) hata("İşlemek için önce elinizi açmalısınız.");
  if (!o.eller[p].includes(t)) hata("Bu taş elinizde yok.");
  if (o.eller[p].length <= 1) hata("Son taşınızı atarak bitirin.");
  const per = o.perler.find((x) => x.id === Number(perId));
  if (!per) hata("Per yok.");
  const yer = isleyebilir(t, per, okv(o));
  if (!yer) hata("Bu taş o pere gitmiyor.");
  eldenAl(o, p, [t]);
  if (yer === "son") per.taslar.push(t);
  else if (yer === "bas") { per.taslar.unshift(t); per.bas--; }
  else per.taslar.push(t);
  if (per.tip === "seri") per.deger = per.taslar.length * per.bas + (per.taslar.length * (per.taslar.length - 1)) / 2;
  else if (per.tip === "grup") per.deger = per.s * per.taslar.length;
  if (o.zorunlu === t) o.zorunlu = null;
}
// Perdeki okeyi asıl taşla değiştir: asıl taş pere girer, okey ele gelir
export function degis(o, p, t, perId) {
  siraKontrol(o, p, "at");
  if (!o.acti[p]) hata("Okeyi almak için önce elinizi açmalısınız.");
  if (!o.eller[p].includes(t)) hata("Bu taş elinizde yok.");
  const per = o.perler.find((x) => x.id === Number(perId));
  if (!per) hata("Per yok.");
  const i = degisebilir(t, per, okv(o));
  if (i < 0) hata("Bu taş o perdeki okeyin yerine geçmiyor.");
  const okey = per.taslar[i];
  eldenAl(o, p, [t]);
  per.taslar[i] = t;
  o.eller[p].push(okey);
  if (o.zorunlu === t) o.zorunlu = null;
}
// Taş at. Elde tek taş varsa atınca el biter.
export function at(o, p, t) {
  siraKontrol(o, p, "at");
  t = Number(t);
  if (!o.eller[p].includes(t)) hata("Bu taş elinizde yok.");
  if (o.zorunlu !== null && o.eller[p].includes(o.zorunlu)) hata("Yerden aldığınız taşı bir pere koymalısınız (ya da \"Geri ver\").");
  const ok = okv(o), son = o.eller[p].length === 1;
  o.not = null;
  if (!son) {
    if (okeyMi(t, ok)) { o.ceza[p] += CEZA; o.not = { kim: p, ceza: CEZA, neden: "okey attı" }; }
    else if (herhangiPereIsler(t, o.perler, ok)) { o.ceza[p] += CEZA; o.not = { kim: p, ceza: CEZA, neden: "işlenecek taş attı" }; }
  }
  eldenAl(o, p, [t]);
  o.atilan[p].push(t);
  o.attiMi[p] = true;
  if (son) { bitis(o, p, t); return; }
  o.sira = (p + 1) % 4;
  o.asama = "cek";
  o.zorunlu = null;
}
export function bitir(o, p, t) {
  if (o.eller[p] && o.eller[p].length !== 1) hata("Bitirmek için elinizde tek taş kalmalı; önce perlerinizi indirin.");
  at(o, p, t);
}
export function goster() { hata("101'de gösterge gösterilmez."); }

function bitis(o, p, t) {
  const ok = okv(o), okeyle = okeyMi(t, ok), ciftle = o.acti[p] === "cift", elden = o.elden === p;
  const skor = [0, 0, 0, 0];
  for (let q = 0; q < 4; q++) {
    if (q === p) { skor[q] = elden ? (okeyle ? -404 : -202) : -101 * (okeyle ? 2 : 1) * (ciftle ? 2 : 1); continue; }
    if (elden) { skor[q] = okeyle ? 808 : 404; continue; }
    const k = (okeyle ? 2 : 1) * (ciftle ? 2 : 1), el = o.eller[q];
    const jok = el.filter((x) => okeyMi(x, ok)).length, duz = elDegeri(el.filter((x) => !okeyMi(x, ok)), ok);
    if (!o.acti[q]) skor[q] = k === 1 ? 202 : 404;
    else skor[q] = duz * k * (o.acti[q] === "cift" ? 2 : 1);
    skor[q] += jok * CEZA;
  }
  for (let q = 0; q < 4; q++) skor[q] += o.ceza[q];
  elKapat(o, { kazanan: p, tas: t, okeyle, ciftle, elden, skor, kalan: o.eller.map((e) => e.slice()) });
}
function berabere(o, neden) {
  const ok = okv(o);
  const skor = o.eller.map((e, q) => e.filter((x) => okeyMi(x, ok)).length * CEZA + o.ceza[q]);
  elKapat(o, { berabere: true, neden, skor });
}
function elKapat(o, sonuc) {
  o.bitti = sonuc;
  for (let q = 0; q < 4; q++) o.puan[q] += sonuc.skor[q];
  o.gecmis.push({ el: o.el, kazanan: sonuc.berabere ? null : sonuc.kazanan, skor: sonuc.skor });
  if (o.gecmis.length > 30) o.gecmis.splice(0, o.gecmis.length - 30);
  if (!sonuc.berabere && o.el >= o.toplamEl) {
    const en = Math.min(...o.puan);
    o.oyunBitti = { kazananlar: [0, 1, 2, 3].filter((q) => o.puan[q] === en) };
  }
}
export function sonrakiEl(o, rastgele) {
  if (o.oyunBitti) { o.puan = [0, 0, 0, 0]; o.gecmis = []; o.oyunBitti = null; o.el = 0; o.bitti = null; }
  return yeniEl(o, rastgele);
}

/* ---------- bot ---------- */
function fayda(t, el, ok) {
  const d = deger(t, ok);
  if (d.joker) return 1000;
  let f = 0; const renkler = new Set();
  for (const x of el) {
    if (x === t) continue;
    const e = deger(x, ok);
    if (e.joker) continue;
    if (e.s === d.s && e.r !== d.r && !renkler.has(e.r)) { renkler.add(e.r); f += 3; }
    if (e.r === d.r) { const fark = Math.abs(e.s - d.s); if (fark === 1) f += 3; else if (fark === 2) f += 1; else if (fark === 0) f += 1; }
  }
  return f + d.s / 20;   // eşitlikte büyük taşı tut (açmaya yarar) — küçükleri at
}
// Atılacak en zararsız taş: okey ve işlenebilir taş cezalıdır, onlardan kaçın
function atilacak(o, p, rastgeleEk = 0) {
  const ok = okv(o), el = o.eller[p];
  if (el.length === 1) return el[0];
  let en = null, f = Infinity;
  for (const t of el) {
    let x = fayda(t, el, ok) + rastgeleEk * Math.random();
    if (okeyMi(t, ok) || herhangiPereIsler(t, o.perler, ok)) x += 5000;
    if (o.acti[p]) x -= deger(t, ok).joker ? 0 : deger(t, ok).s / 4;   // açtıysa büyük taşı at: elde kalan puan az olsun
    if (x < f) { f = x; en = t; }
  }
  return en;
}
function botAcabilir(o, p) {
  const ok = okv(o);
  const plan = enIyiPerler(o.eller[p], ok);
  if (plan.deger >= 101 || (plan.perler.flat().length === o.eller[p].length - 1 && plan.perler.length)) return { tip: "seri", perler: plan.perler };
  const c = ciftler(o.eller[p], ok);
  const sinir = o.deste.length < 10 ? 5 : 6;
  if (c.length >= sinir) return { tip: "cift", perler: c.slice(0, Math.min(c.length, o.eller[p].length - 1 >> 1)) };
  return null;
}
function botIndir(o, p) {
  const ok = okv(o);
  let oldu = true;
  while (oldu && o.eller[p].length > 1) {
    oldu = false;
    if (o.acti[p] === "seri") {
      const plan = enIyiPerler(o.eller[p], ok, 1, 8000);
      if (plan.perler.length) { ac(o, p, plan.perler); oldu = true; continue; }
    } else if (o.acti[p] === "cift") {
      const c = ciftler(o.eller[p], ok).slice(0, (o.eller[p].length - 1) >> 1);
      if (c.length) { ac(o, p, c); oldu = true; continue; }
    }
    for (const t of o.eller[p].slice()) {
      if (o.eller[p].length <= 1) break;
      const per = o.perler.find((x) => isleyebilir(t, x, ok));
      if (per) { isle(o, p, t, per.id); oldu = true; }
    }
  }
}
export function botOyna(o, p) {
  const ok = okv(o);
  if (o.asama === "cek") {
    const yer = o.atilan[(p + 3) % 4], ust = yer[yer.length - 1];
    let al = false;
    if (ust !== undefined && !okeyMi(ust, ok)) {
      if (o.acti[p] && o.perler.some((x) => isleyebilir(ust, x, ok)) && o.eller[p].length > 1) al = true;
      else if (o.acti[p] === "seri") al = enIyiPerler(o.eller[p].concat([ust]), ok, 1, 6000).perler.flat().includes(ust);
      else if (o.acti[p] === "cift") al = ciftler(o.eller[p].concat([ust]), ok).some((c) => c.includes(ust) && !c.some((x) => okeyMi(x, ok)));
      else if (!o.acti[p]) {
        const plan = enIyiPerler(o.eller[p].concat([ust]), ok, 1, 8000);
        if (plan.deger >= 101 && plan.perler.flat().includes(ust)) al = true;
      }
    }
    cek(o, p, al ? "yer" : "deste");
    if (o.bitti) return;
  }
  if (!o.acti[p]) {
    const a = botAcabilir(o, p);
    if (a && (o.zorunlu === null || a.perler.flat().includes(o.zorunlu))) { try { ac(o, p, a.perler); } catch (e) { if (!e.oyun) throw e; } }
  }
  if (o.acti[p]) botIndir(o, p);
  if (o.zorunlu !== null && o.eller[p].includes(o.zorunlu)) {
    const z = o.zorunlu;
    const per = o.acti[p] && o.eller[p].length > 1 && o.perler.find((x) => isleyebilir(z, x, ok));
    if (per) isle(o, p, z, per.id);
    else { geriVer(o, p); cek(o, p, "deste"); if (o.bitti) return; if (o.acti[p]) botIndir(o, p); }
  }
  at(o, p, atilacak(o, p, 0.5));
}
// Süresi dolan oyuncu için: desteden çeker, en zararsız taşı atar
export function otomatik(o, p) {
  if (o.zorunlu !== null && o.eller[p].includes(o.zorunlu) && o.asama === "at") geriVer(o, p);
  if (o.asama === "cek") { cek(o, p, "deste"); if (o.bitti) return; }
  at(o, p, atilacak(o, p));
}

/* ---------- oyuncuya gidecek görünüm ---------- */
export function gorunum(o, p) {
  if (!o.eller) return { tur: o.tur, puan: o.puan, el: 0, toplamEl: o.toplamEl };
  return {
    tur: o.tur, el: o.el, toplamEl: o.toplamEl, dagitan: o.dagitan, sira: o.sira, asama: o.asama, puan: o.puan,
    gosterge: o.gosterge, deste: o.deste.length,
    atilan: o.atilan.map((a) => a.slice(-3)),
    sayilar: o.eller.map((e) => e.length),
    elim: p >= 0 ? o.eller[p].slice() : null,
    perler: o.perler.map((x) => ({ id: x.id, sahip: x.sahip, tip: x.tip, taslar: x.taslar, r: x.r, bas: x.bas, s: x.s, deger: x.deger })),
    acti: o.acti, acisDeger: o.acisDeger, ceza: o.ceza,
    zorunlu: p >= 0 && o.sira === p ? o.zorunlu : null,
    not: o.not,
    gosterebilir: false,
    bitti: o.bitti,
    oyunBitti: o.oyunBitti,
    gecmis: o.gecmis.slice(-8),
  };
}
