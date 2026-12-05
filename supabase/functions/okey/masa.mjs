// Okey masası: oturma, kalkma, başlama, hamleler, botlar ve süre aşımı.
// Veritabanından bağımsızdır (index.ts okur/yazar); böylece bilgisayarda denenebilir.
// row: { no, tur, koltuk: [4 × (null | { k, ad, bot, uzakta, gecikme })], oyun }
import * as Duz from "./motor.mjs";
import * as Yuz from "./motor101.mjs";
import * as Pisti from "./pisti.mjs";
import * as Bric from "./bric.mjs";
import * as Batak from "./batak.mjs";
import * as King from "./king.mjs";
import * as Tavla from "./tavla.mjs";

export const SURE_INSAN = 40000;       // hamle süresi (ms)
export const SURE_ILK = 60000;         // elin ilk hamlesi (15 taşla başlayan biraz daha düşünsün)
export const SURE_101 = 60000, SURE_101_ILK = 90000;   // 101: per açmak, işlemek zaman ister
export const SURE_BOT = 1300;          // bot ve "uzakta" oyuncu için bekleme
export const SURE_SONRAKI_EL = 12000;  // el bitince sonraki ele geçmeden önce sonuç ekranı
export const ESKI_MASA = 10 * 60000;   // kimse oynamıyorsa masa bu süreden sonra boşalır
const BOT_ADLARI = ["Hasan Dayı", "Ayşe Teyze", "Mehmet Amca", "Fatma Nine"];

export class Hata extends Error { constructor(m, kod = 400) { super(m); this.kod = kod; } }

const MOTOR = { "101": Yuz, pisti: Pisti, bric: Bric, batak: Batak, king: King, tavla: Tavla };
function motor(o, tur) { return MOTOR[o ? o.tur : tur] || Duz; }
// Masada kaç sandalye var (tavla 2 kişilik; veritabanındaki dizi hep 4'lüktür, tavlada son ikisi boş kalır)
function kisiSayisi(row) { return motor(null, row.tur).OYUNCU || 4; }
// Sırada hamleyi kim yapıyor (briçte yalancının kartlarını deklaran oynar)
function oynayan(o) { const M = motor(o); return M.kimOynar ? M.kimOynar(o) : o.sira; }
function insanVar(row) { return row.koltuk.some((s) => s && !s.bot && !s.uzakta); }
function benimKoltuk(row, kisi) { return kisi ? row.koltuk.findIndex((s) => s && !s.bot && s.k === kisi.k) : -1; }
function oyunda(row) { return !!(row.oyun && row.oyun.eller); }
function botAdi(row, i) {
  const kullanilan = new Set(row.koltuk.filter(Boolean).map((s) => s.ad));
  for (let j = 0; j < 4; j++) { const a = BOT_ADLARI[(i + j) % 4]; if (!kullanilan.has(a)) return a; }
  return "Bilgisayar " + (i + 1);
}

// Sıradaki hamlenin süresini ayarla
export function zamanla(row, simdi) {
  const o = row.oyun; if (!o || !o.eller) return;
  if (o.bitti) { o.sonrakiZaman = simdi + SURE_SONRAKI_EL; o.sureBitis = null; return; }
  const s = row.koltuk[oynayan(o)];
  if (motor(o).KART) { o.sureBitis = simdi + (!s || s.bot || s.uzakta ? SURE_BOT : motor(o).SURE); return; }
  const yuz = o.tur === "101";
  const ilk = o.asama === "at" && o.eller[o.sira].length === (yuz ? 22 : 15) && !o.attiMi[o.sira];
  o.sureBitis = simdi + (!s || s.bot || s.uzakta ? SURE_BOT : yuz ? (ilk ? SURE_101_ILK : SURE_101) : ilk ? SURE_ILK : SURE_INSAN);
}

// Zamanı gelen bir otomatik adımı uygula (bot hamlesi, süre aşımı, sonraki el). Bir şey yaptıysa true.
export function ilerle(row, simdi, rastgele) {
  const o = row.oyun;
  if (!o || !o.eller || !insanVar(row)) return false;
  const M = motor(o);   // masada etkin insan yoksa oyun bekler
  if (o.bitti) {
    if (o.sonrakiZaman && simdi >= o.sonrakiZaman) { M.sonrakiEl(o, rastgele); zamanla(row, simdi); return true; }
    return false;
  }
  if (!o.sureBitis || simdi < o.sureBitis) return false;
  const p = oynayan(o), s = row.koltuk[p];
  if (!s || s.bot || s.uzakta) M.botOyna(o, p, rastgele);
  else {
    M.otomatik(o, p, rastgele);
    s.gecikme = (s.gecikme || 0) + 1;
    if (s.gecikme >= 2) s.uzakta = true;   // iki kez üst üste süresi dolan oyuncunun yerine bot oynar; dönünce yeniden kendisi oynar
  }
  zamanla(row, simdi);
  return true;
}

// Masayı boşalt (uzun süre kimse oynamadıysa)
export function eskiyse(row, simdi, guncel) {
  if (simdi - guncel < ESKI_MASA) return false;   // 10 dakikadır hamle yoksa kimse oynamıyor demektir
  row.koltuk = [null, null, null, null]; row.oyun = null;
  return true;
}

// Oyuncunun isteği. Değişiklik olursa row değişir ve true döner.
export function islem(row, kisi, g, simdi, rastgele) {
  const ben = benimKoltuk(row, kisi);
  const o = row.oyun;
  switch (g.islem) {
    case "otur": {
      if (!kisi) throw new Hata("Önce bir ad seçin.", 401);
      if (kisi.engelli) throw new Hata("Yönetim sizi çıkardı.", 403);
      if (ben >= 0) throw new Hata("Bu masada zaten oturuyorsunuz.");
      const i = Number(g.koltuk);
      if (!(i >= 0 && i < kisiSayisi(row))) throw new Hata("Koltuk yok.");
      const s = row.koltuk[i];
      if (s && !s.bot) throw new Hata("Bu koltuk dolu.");
      if (!s && oyunda(row) && !row.oyun.oyunBitti) throw new Hata("Oyun sürüyor.");
      row.koltuk[i] = { k: kisi.k, ad: kisi.ad, bot: false, uzakta: false, gecikme: 0 };
      if (oyunda(row)) zamanla(row, simdi);
      return true;
    }
    case "kalk": {
      if (ben < 0) return false;
      if (oyunda(row)) row.koltuk[ben] = { ad: botAdi(row, ben), bot: true };
      else row.koltuk[ben] = null;
      if (!row.koltuk.some((s) => s && !s.bot)) { row.koltuk = [null, null, null, null]; row.oyun = null; }
      else zamanla(row, simdi);
      return true;
    }
    case "basla": {
      if (ben < 0) throw new Hata("Başlatmak için masaya oturun.");
      if (oyunda(row) && !o.bitti) throw new Hata("Oyun zaten sürüyor.");
      for (let i = 0; i < kisiSayisi(row); i++) if (!row.koltuk[i]) row.koltuk[i] = { ad: botAdi(row, i), bot: true };
      if (!oyunda(row) || (row.oyun.tur || "duz") !== row.tur) { const M = motor(null, row.tur); row.oyun = M.yeniOyun(rastgele); M.yeniEl(row.oyun, rastgele); }
      else motor(o).sonrakiEl(row.oyun, rastgele);
      zamanla(row, simdi);
      return true;
    }
    case "cek": case "at": case "bitir": case "goster": case "ac": case "isle": case "degis": case "geri": {
      if (ben < 0) throw new Hata("Bu masada oturmuyorsunuz.");
      if (!oyunda(row)) throw new Hata("Oyun başlamadı.");
      const s = row.koltuk[ben], M = motor(o);
      if (M.KART) throw new Hata("Bu masa kart masası.");
      if ((g.islem === "ac" || g.islem === "isle" || g.islem === "degis" || g.islem === "geri") && M !== Yuz) throw new Hata("Bu işlem yalnız 101'de var.");
      try {
        if (g.islem === "cek") M.cek(o, ben, g.kaynak === "yer" ? "yer" : "deste");
        else if (g.islem === "at") M.at(o, ben, tasNo(g.tas));
        else if (g.islem === "bitir") M.bitir(o, ben, tasNo(g.tas));
        else if (g.islem === "ac") M.ac(o, ben, gruplar(g.gruplar));
        else if (g.islem === "isle") M.isle(o, ben, tasNo(g.tas), Number(g.per));
        else if (g.islem === "degis") M.degis(o, ben, tasNo(g.tas), Number(g.per));
        else if (g.islem === "geri") M.geriVer(o, ben);
        else M.goster(o, ben);
      } catch (e) {
        if (e.oyun) throw new Hata(e.message);
        throw e;
      }
      s.gecikme = 0; s.uzakta = false;
      if (o.bitti || g.islem === "at" || g.islem === "bitir") zamanla(row, simdi);
      else if (g.islem !== "goster" && o.sureBitis && o.sureBitis - simdi < 15000) o.sureBitis = simdi + 15000;   // çektikten / indirdikten sonra atmaya zaman kalsın
      return true;
    }
    case "kart": {   // kart oyunları (pişti, briç): { kart } ya da briç ihalesi { t: "teklif"|"pas"|"kontr"|"rekontr", b }; tavla: { t: "zar" } | { t: "oyna", b: [[hane, zar], ...] }
      if (ben < 0) throw new Hata("Bu masada oturmuyorsunuz.");
      if (!oyunda(row)) throw new Hata("Oyun başlamadı.");
      const M = motor(o);
      if (!M.KART) throw new Hata("Bu masa kart masası değil.");
      try { M.hamle(o, ben, { kart: g.kart, t: typeof g.t === "string" ? g.t : undefined, b: g.b }, rastgele); }
      catch (e) { if (e.oyun) throw new Hata(e.message); throw e; }
      const s = row.koltuk[ben]; s.gecikme = 0; s.uzakta = false;
      zamanla(row, simdi);
      return true;
    }
    case "dondum": {   // "uzakta" sayılan oyuncu yeniden oynamak istiyor
      if (ben < 0) return false;
      const s = row.koltuk[ben];
      if (!s.uzakta) return false;
      s.uzakta = false; s.gecikme = 0;
      zamanla(row, simdi);
      return true;
    }
    default:
      throw new Hata("Bilinmeyen işlem.");
  }
}
function gruplar(x) {
  if (!Array.isArray(x) || x.length > 11 || !x.every((g) => Array.isArray(g) && g.length >= 2 && g.length <= 13)) throw new Hata("Per yok.");
  return x.map((g) => g.map(tasNo));
}
function tasNo(t) { const n = Number(t); if (!Number.isInteger(n) || n < 0 || n > 105) throw new Hata("Taş yok."); return n; }

// Tarayıcıya gidecek cevap: yalnız bu oyuncunun eli
export function gorunum(row, kisi, simdi) {
  const ben = benimKoltuk(row, kisi);
  const o = row.oyun;
  const v = {
    no: row.no, tur: row.tur, ben,
    koltuk: row.koltuk.slice(0, kisiSayisi(row)).map((s) => (s ? { ad: s.ad, bot: !!s.bot, uzakta: !!s.uzakta } : null)),
    oyun: o ? motor(o).gorunum(o, ben) : null,
    kalan: o && o.sureBitis ? Math.max(0, o.sureBitis - simdi) : null,
    sonraki: o && o.bitti && o.sonrakiZaman ? Math.max(0, o.sonrakiZaman - simdi) : null,
    bekliyor: !!(o && o.eller && !insanVar(row)),
  };
  // Tarayıcı ne zaman yeniden sorsun: otomatik adımın zamanı gelince
  let sonra = null;
  if (o && o.eller && insanVar(row)) {
    if (o.bitti) sonra = v.sonraki;
    else if (v.kalan !== null) sonra = v.kalan;
  }
  v.sonra = sonra === null ? null : sonra + 150;
  return v;
}
