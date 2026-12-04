// King (Rıfkı), 4 kişi, herkes kendi için. Kurallar: Pagat "Rıfkı" (https://www.pagat.com/compendium/rifki.html).
//  * 20 el. Her elde sırası gelen "seçen" bir oyun seçer ve ilk kartı atar. İlk seçen karo 2'liyi tutan; sonra sıradaki oyuncu.
//    Herkes 5 kez seçer: 2 koz, 3 ceza. Her ceza oyunu bütün oyunda en çok 2 kez oynanır.
//  * Koz: seçen kozu seçer. Renge uymak zorunlu; renk yoksa koz atmak zorunlu (küçük kozla da olsa). Her el +50 (toplam +650).
//  * Cezalar (koz yok): El almaz (her el −50), Kupa almaz (her kupa −30), Erkek almaz (her papaz ve vale −60),
//    Kız almaz (her kız −100), Rıfkı (kupa papazı −320), Son iki (son iki elin her biri −180).
//    Rıfkı ve Kupa almazda kupa atılmadan (biri renk kesip kupa atmadan) kupa açılmaz; elde yalnız kupa kaldıysa açılır.
//    Elinizde açılan renkte ceza kartı varsa ve o elde ondan büyük kart atılmışsa ceza kartını atmak zorundasınız.
//    Renk yoksa elinizdeki bir ceza kartını atmak zorundasınız (yoksa istediğinizi atarsınız).
//    Ceza kartları bitince el orada biter.
// Kart: 0..51, renk = floor(k / 13) (0 ♠, 1 ♥, 2 ♦, 3 ♣), değer = k % 13 + 2 (11 vale, 12 kız, 13 papaz, 14 as).
export const KART = true;
export const SURE = 40000;
export const TOPLAM_EL = 20;
export const CEZALAR = {
  elalmaz: { ad: "El almaz", tarif: "El almayın, aldığınız her el −50", puan: 50 },
  kupa: { ad: "Kupa almaz", tarif: "Kupa almayın, her kupa −30", puan: 30 },
  erkek: { ad: "Erkek almaz", tarif: "Papaz (K) ve vale (J) almayın, her biri −60", puan: 60 },
  kiz: { ad: "Kız almaz", tarif: "Kız (Q) almayın, her biri −100", puan: 100 },
  rifki: { ad: "Rıfkı", tarif: "Kupa papazını (K♥) almayın, −320", puan: 320 },
  soniki: { ad: "Son iki", tarif: "Son iki eli almayın, her biri −180", puan: 180 },
};
const CEZA_ADLARI = Object.keys(CEZALAR);

class OyunHatasi extends Error { constructor(m) { super(m); this.oyun = true; } }
const deger = (k) => (k % 13) + 2;
const renk = (k) => Math.floor(k / 13);
const KUPA = 1, RIFKI = 1 * 13 + 11;
function karistir(n, rastgele) { const a = []; for (let i = 0; i < n; i++) a.push(i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rastgele() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const sirala = (el) => el.slice().sort((a, b) => renk(a) - renk(b) || deger(b) - deger(a));

export function cezaKarti(oyun, k) {
  if (oyun === "kupa") return renk(k) === KUPA;
  if (oyun === "kiz") return deger(k) === 12;
  if (oyun === "erkek") return deger(k) === 13 || deger(k) === 11;
  if (oyun === "rifki") return k === RIFKI;
  return false;
}
const kartliCeza = (oyun) => oyun === "kupa" || oyun === "kiz" || oyun === "erkek" || oyun === "rifki";

export function yeniOyun() {
  return { tur: "king", puan: [0, 0, 0, 0], el: 0, toplamEl: TOPLAM_EL, secen: null, oyunBitti: null, gecmis: [],
    hak: [0, 1, 2, 3].map(() => ({ koz: 2, ceza: 3 })), cezaSay: Object.fromEntries(CEZA_ADLARI.map((c) => [c, 0])) };
}
export function yeniEl(o, rastgele) {
  o.el += 1;
  const d = karistir(52, rastgele);
  o.eller = [0, 1, 2, 3].map((p) => sirala(d.slice(p * 13, p * 13 + 13)));
  if (o.secen === null) o.secen = o.eller.findIndex((e) => e.includes(2 * 13 + 0));   // karo 2
  else o.secen = (o.secen + 1) % 4;
  o.asama = "secim"; o.sira = o.secen; o.oyun = null; o.koz = null; o.kupaAcik = false;
  o.levye = []; o.sonLevye = null; o.alinan = [0, 0, 0, 0]; o.cezaAlinan = [0, 0, 0, 0]; o.oynanan = []; o.levyeNo = 0;
  o.bitti = null;
}
export function kimOynar(o) { return o.sira; }
export function secenekler(o, p) {
  const h = o.hak[p], r = [];
  if (h.koz > 0) r.push("koz");
  if (h.ceza > 0) CEZA_ADLARI.forEach((c) => { if (o.cezaSay[c] < 2) r.push(c); });
  return r;
}
export function sec(o, p, oyun, kozRenk) {
  if (o.bitti || o.asama !== "secim") throw new OyunHatasi("Şimdi oyun seçilmez.");
  if (o.secen !== p) throw new OyunHatasi("Bu eli siz seçmiyorsunuz.");
  if (secenekler(o, p).indexOf(oyun) < 0) throw new OyunHatasi("Bu oyunu seçemezsiniz.");
  if (oyun === "koz") {
    if (!(kozRenk >= 0 && kozRenk <= 3)) throw new OyunHatasi("Kozu seçin.");
    o.koz = kozRenk; o.hak[p].koz -= 1;
  } else { o.hak[p].ceza -= 1; o.cezaSay[oyun] += 1; }
  o.oyun = oyun; o.asama = "oyun"; o.sira = p;
}

function levyeAlan(o) {
  let en = o.levye[0];
  for (const x of o.levye.slice(1)) {
    const a = renk(x.k), b = renk(en.k);
    if (a === b && deger(x.k) > deger(en.k)) en = x;
    else if (o.koz !== null && a === o.koz && b !== o.koz) en = x;
  }
  return en;
}
export function yasalKartlar(o, el) {
  const oy = o.oyun;
  if (!o.levye.length) {
    if ((oy === "kupa" || oy === "rifki") && !o.kupaAcik) { const k = el.filter((x) => renk(x) !== KUPA); if (k.length) return k; }
    return el.slice();
  }
  const ilk = renk(o.levye[0].k), uy = el.filter((k) => renk(k) === ilk);
  if (oy === "koz") {
    if (uy.length) return uy;
    const koz = el.filter((k) => renk(k) === o.koz);
    return koz.length ? koz : el.slice();
  }
  if (uy.length) {
    const enB = Math.max(...o.levye.filter((x) => renk(x.k) === ilk).map((x) => deger(x.k)));
    const zorunlu = uy.filter((k) => cezaKarti(oy, k) && deger(k) < enB);
    return zorunlu.length ? zorunlu : uy;
  }
  const ceza = el.filter((k) => cezaKarti(oy, k));
  return ceza.length ? ceza : el.slice();
}
function cezaKalanVar(o) {
  if (!kartliCeza(o.oyun)) return true;
  for (let k = 0; k < 52; k++) if (cezaKarti(o.oyun, k) && o.oynanan.indexOf(k) < 0) return true;
  return false;
}
export function kartOyna(o, p, k) {
  if (o.bitti || o.asama !== "oyun") throw new OyunHatasi("Şimdi kart atılmaz.");
  if (o.sira !== p) throw new OyunHatasi("Sıra sizde değil.");
  const el = o.eller[p];
  if (el.indexOf(k) < 0) throw new OyunHatasi("Bu kart elinizde yok.");
  if (yasalKartlar(o, el).indexOf(k) < 0) throw new OyunHatasi("Kurala uygun bir kart atın (parlayanlar).");
  el.splice(el.indexOf(k), 1);
  if (renk(k) === KUPA) o.kupaAcik = true;
  o.levye.push({ p, k }); o.oynanan.push(k);
  if (o.levye.length < 4) { o.sira = (p + 1) % 4; return; }
  const alan = levyeAlan(o).p;
  o.levyeNo += 1;
  o.alinan[alan] += 1;
  let c = 0;
  if (o.oyun === "elalmaz") c = 1;
  else if (o.oyun === "soniki") c = o.levyeNo >= 12 ? 1 : 0;
  else if (kartliCeza(o.oyun)) c = o.levye.filter((x) => cezaKarti(o.oyun, x.k)).length;
  o.cezaAlinan[alan] += c;
  o.sonLevye = { kartlar: o.levye.slice(), alan, ceza: c };
  o.levye = []; o.sira = alan;
  if (o.eller.every((e) => !e.length) || !cezaKalanVar(o)) puanla(o);
}
function puanla(o) {
  const puan = o.oyun === "koz" ? o.alinan.map((n) => n * 50) : o.cezaAlinan.map((n) => -n * CEZALAR[o.oyun].puan);
  o.puan = o.puan.map((x, i) => x + puan[i]);
  o.bitti = { secen: o.secen, oyun: o.oyun, koz: o.koz, puan, alinan: o.alinan.slice(), cezaAlinan: o.cezaAlinan.slice() };
  o.gecmis.push({ el: o.el, secen: o.secen, oyun: o.oyun, koz: o.koz, puan });
  if (o.el >= o.toplamEl) { const en = Math.max(...o.puan); o.oyunBitti = { kazananlar: [0, 1, 2, 3].filter((i) => o.puan[i] === en) }; }
}
export function sonrakiEl(o, rastgele) {
  if (o.oyunBitti) { const y = yeniOyun(); Object.keys(o).forEach((x) => delete o[x]); Object.assign(o, y); }
  yeniEl(o, rastgele);
}

/* ---------- bot ---------- */
function kozTahmin(el, r) {
  let t = 0;
  for (let s = 0; s < 4; s++) {
    const kr = el.filter((k) => renk(k) === s).map(deger).sort((a, b) => b - a);
    if (s === r) { t += kr.filter((d) => d >= 12).length + Math.max(0, kr.length - 3) * 0.9; continue; }
    if (kr[0] === 14) t += 1;
    if (kr.includes(13) && kr.length >= 2) t += 0.6;
  }
  return t;
}
function cezaRiski(el, oyun) {
  const renkte = (s) => el.filter((k) => renk(k) === s).map(deger);
  const yuksek = el.filter((k) => deger(k) >= 11).length;
  if (oyun === "elalmaz") return yuksek * 0.6;
  if (oyun === "soniki") return el.filter((k) => deger(k) >= 13).length * 0.4;
  let r = 0;
  for (const k of el) if (cezaKarti(oyun, k)) { const kr = renkte(renk(k)); const alt = kr.filter((d) => d < deger(k)).length; r += alt >= 3 ? 0.2 : alt >= 1 ? 0.6 : 1; }
  if (oyun === "kupa") r = renkte(KUPA).filter((d) => d >= 10).length * 0.8;
  return r;
}
export function botSecim(o, p) {
  const s = secenekler(o, p), el = o.eller[p];
  let enR = 0, enT = -1;
  for (let r = 0; r < 4; r++) { const t = kozTahmin(el, r); if (t > enT) { enT = t; enR = r; } }
  const cezalar = s.filter((x) => x !== "koz");
  if (s.includes("koz") && (enT >= 5 || !cezalar.length || o.hak[p].koz >= (20 - o.el + 1) / 4 * 0.4 + 1.5)) return { oyun: "koz", r: enR };
  let en = cezalar[0], eR = Infinity;
  for (const c of cezalar) { const r = cezaRiski(el, c) * CEZALAR[c].puan / 100; if (r < eR) { eR = r; en = c; } }
  return { oyun: en };
}
export function botKart(o, p) {
  const el = o.eller[p], yasal = yasalKartlar(o, el), oy = o.oyun;
  const sim = (k) => { const y = o.levye; o.levye = y.concat([{ p, k }]); const a = levyeAlan(o).p; o.levye = y; return a; };
  const azdan = (a) => a.slice().sort((x, y) => deger(x) - deger(y));
  if (oy === "koz") {
    if (!o.levye.length) { const b = yasal.filter((k) => deger(k) === 14); return b[0] || azdan(yasal)[0]; }
    const kaz = azdan(yasal.filter((k) => sim(k) === p));
    return kaz.length ? kaz[0] : azdan(yasal)[0];
  }
  // ceza: el almamaya çalış, ceza kartlarından kurtul
  if (!o.levye.length) return azdan(yasal)[0];
  const kaybeden = yasal.filter((k) => sim(k) !== p);
  const cezaOnce = (a) => a.slice().sort((x, y) => (cezaKarti(oy, y) - cezaKarti(oy, x)) || deger(y) - deger(x));
  if (kaybeden.length) return cezaOnce(kaybeden)[0];            // kaybedecek en büyük (ya da ceza) kartı at
  const icinde = o.levye.some((x) => cezaKarti(oy, x.k)) || oy === "elalmaz" || (oy === "soniki" && o.levyeNo >= 11);
  return icinde ? azdan(yasal)[0] : cezaOnce(yasal.filter((k) => !cezaKarti(oy, k)).length ? yasal.filter((k) => !cezaKarti(oy, k)) : yasal)[0];
}
export function botOyna(o) {
  const p = o.sira;
  if (o.asama === "secim") { const s = botSecim(o, p); sec(o, p, s.oyun, s.r); }
  else kartOyna(o, p, botKart(o, p));
}
export function otomatik(o, p) { botOyna(o, p); }
export function hamle(o, p, g) {
  if (g.t === "sec") { const [oy, r] = String(g.b).split(":"); return sec(o, p, oy, r === undefined ? null : Number(r)); }
  const k = Number(g.kart);
  if (!Number.isInteger(k) || k < 0 || k > 51) throw new OyunHatasi("Kart yok.");
  kartOyna(o, p, k);
}

export function gorunum(o, ben) {
  const v = {
    tur: o.tur, el: o.el, toplamEl: o.toplamEl, puan: o.puan, sira: o.sira, secen: o.secen, asama: o.asama,
    oyunAd: o.oyun ? (o.oyun === "koz" ? "Koz" : CEZALAR[o.oyun].ad) : null, oyunKod: o.oyun, tarif: o.oyun && o.oyun !== "koz" ? CEZALAR[o.oyun].tarif : null,
    koz: o.koz, kupaAcik: o.kupaAcik,
    elim: ben >= 0 && o.eller ? o.eller[ben].slice() : null,
    sayilar: o.eller ? o.eller.map((e) => e.length) : null,
    levye: o.levye, sonLevye: o.sonLevye, alinan: o.alinan, cezaAlinan: o.cezaAlinan,
    hak: o.hak, cezaSay: o.cezaSay, bitti: o.bitti, oyunBitti: o.oyunBitti, gecmis: o.gecmis,
  };
  if (ben >= 0 && o.eller && !o.bitti && o.sira === ben) {
    if (o.asama === "secim") {
      v.secenekler = secenekler(o, ben).map((c) => (c === "koz" ? { kod: "koz", ad: "Koz", tarif: "Kozu siz seçersiniz, her el +50" } : { kod: c, ad: CEZALAR[c].ad, tarif: CEZALAR[c].tarif, kalan: 2 - o.cezaSay[c] }));
      const b = botSecim(o, ben); v.oneri = b;
    } else v.oynanabilir = yasalKartlar(o, o.eller[ben]);
  }
  return v;
}
