// Supabase Edge Function: bildirim
//
// Telefon bildirimleri (web push). Siteyi açıp "Yeni duyurularda bildirim al" diyen ve izin veren kişilere,
// sitede yeni bir duyuru yayınlanınca bildirim gönderir. İzin vermeyene hiçbir şey gitmez.
//
//  * islem "anahtar" : herkese açık VAPID anahtarı (tarayıcı abone olurken kullanır). İlk çağrıda anahtar çifti üretilir,
//                      bildirim_ayar tablosunda saklanır; gizli anahtar bu fonksiyondan hiç dışarı çıkmaz.
//  * islem "abone"   : tarayıcının abonelik bilgisini kaydeder ve "Bildirimler açıldı" deneme bildirimi yollar.
//  * islem "birak"   : aboneliği siler.
//  * islem "kontrol" : (GitHub Actions "Bildirimler" iş akışı çağırır: duyurular değişince ve saat başı)
//                      https://cesnigirder.org/data/duyurular.json okunur, yeni kayıtlar için kurallara göre bildirim gider.
//  * islem "sayi"    : kaç kişinin bildirim aldığı (yalnız sayı).
//  * islem "deneme"  : yönetici denemesi (veritabanındaki deneme_anahtar ile; SQL'den çağrılır).
//  * islem "panel"   : yönetim paneli "Üyeler" sayfası: abone (cihaz) sayıları ve son gönderimler. Yetki: panelin giriş kodu (forum_yetki).
//  * islem "ozel"    : yönetim panelinden özel bildirim (başlık + yazı + isteğe bağlı site linki). Yetki: forum_yetki.
//                      "deneme: true" ile yalnız paneli açan cihazın kendi aboneliğine gider (herkese göndermeden önce bakmak için).
//                      Kurallar: 08.00-22.30 arası, günde en çok 2 özel bildirim ve bunlar günlük 5 sınırına sayılır,
//                      aynı başlık 10 dakika içinde ikinci kez gitmez, link yalnız cesnigirder.org içine olabilir.
//
// Kurallar (Türkiye saati):
//  * Vefat ilanı: hemen (07.00-23.00 arası; gece gelirse sabah 07.00'de). Günlük sınıra takılmaz.
//  * Diğer bütün kayıtlar (dernek duyurusu, tebrik, Tarihten, bölge haberleri: otomatik eklenenler ve panelden girilenler):
//    girildiği anda tek tek, 08.00-22.30 arası. Gece girilen ertesi sabah 08.00'den sonra gider.
//  * Vefat dışında günde en çok 5 bildirim. Sınır dolunca o günün kalanı bildirimsiz geçer (ertesi gün eskimiş haber gitmez).
//  * 2 günden eski kayıtlar için bildirim gitmez. Kurulumda sitede zaten olan kayıtlar için de gitmez.
//  * Üyelere özel duyurular duyurular.json'da olmadığı için bildirimle hiç dışarı çıkmaz.
//
// Dağıtım: verify_jwt KAPALI. "kontrol" kimseden bilgi almaz, sitedeki herkese açık dosyayı okur ve aynı kaydı iki kez
// göndermez; kim çağırırsa çağırsın fazladan bildirim çıkmaz.
// Kurulum: araclar/supabase-bildirim.sql

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SITE = "https://cesnigirder.org/";
const IZINLI_KOKENLER = ["https://cesnigirder.org", "https://www.cesnigirder.org", "https://sguven.github.io"];
// yalnız bilinen bildirim sunucularına kayıt (rastgele adreslere istek atılmasın)
const PUSH_SUNUCU = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com|wns2-[a-z0-9-]+\.notify\.windows\.com)\//i;
const GUNLUK_SINIR = 5;
const ESKI_GUN = 2;
const OZEL_GUNLUK = 2;        // panelden özel bildirim: günde en çok
const DENEME_GUNLUK = 15;     // panelden "önce bana gönder" denemesi: günde en çok
const SON_DAKIKA = 22 * 60 + 30;   // vefat dışındaki bildirimler (otomatik ve panelden): 08.00-22.30 arası

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function cors(origin: string | null): Record<string, string> {
  const ok = origin && (IZINLI_KOKENLER.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : IZINLI_KOKENLER[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Vary": "Origin",
  };
}
function cevap(origin: string | null, status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// ---- ortak.js ile aynı: duyurunun site içindeki kimliği (?d=…) ----
function slug(s: string) {
  return String(s || "").toLocaleLowerCase("tr")
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function normIso(s: unknown) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s ?? "").trim());
  if (!m) return "";
  const mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
  return m[1] + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}
function duyuruId(x: any) { return (normIso(x.tarih) || "x") + "-" + (slug(x.baslik).slice(0, 50) || "duyuru"); }
function kisa(t: string, n: number) {
  t = String(t || "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + "…" : t;
}

// Türkiye saati (UTC+3, yaz saati yok)
function trSimdi() {
  const d = new Date(Date.now() + 3 * 3600e3);
  return { gun: d.toISOString().slice(0, 10), saat: d.getUTCHours(), dakika: d.getUTCHours() * 60 + d.getUTCMinutes(), gunBasi: new Date(Date.parse(d.toISOString().slice(0, 10) + "T00:00:00Z") - 3 * 3600e3) };
}
// zamanlı duyuru (ortak.js ileriTarihli ile aynı): tarihi ileri ya da bugün ama "yayin_saat" henüz gelmedi
function zamanBekliyor(x: any, t: { gun: string; dakika: number }) {
  const g = normIso(x.tarih);
  if (!g || g < t.gun) return false;
  if (g > t.gun) return true;
  const s = /^(\d{1,2})[:.](\d{2})$/.exec(String(x.yayin_saat || "").trim());
  return !!s && t.dakika < +s[1] * 60 + +s[2];
}
function gunFarki(a: string, b: string) { return Math.round((Date.parse(a) - Date.parse(b)) / 864e5); }

// ---- VAPID ----
let anahtarlar: { pub: string; priv: string } | null = null;
async function vapid() {
  if (anahtarlar) return anahtarlar;
  const { data } = await db.from("bildirim_ayar").select("ad,deger").in("ad", ["vapid_pub", "vapid_priv"]);
  const m: Record<string, string> = {};
  (data || []).forEach((r: any) => (m[r.ad] = r.deger));
  if (!m.vapid_pub || !m.vapid_priv) {
    const k = webpush.generateVAPIDKeys();
    // aynı anda iki çağrı üretirse ilk yazılan kalır
    await db.from("bildirim_ayar").upsert([{ ad: "vapid_pub", deger: k.publicKey }, { ad: "vapid_priv", deger: k.privateKey }], { onConflict: "ad", ignoreDuplicates: true });
    const { data: d2 } = await db.from("bildirim_ayar").select("ad,deger").in("ad", ["vapid_pub", "vapid_priv"]);
    (d2 || []).forEach((r: any) => (m[r.ad] = r.deger));
  }
  anahtarlar = { pub: m.vapid_pub, priv: m.vapid_priv };
  webpush.setVapidDetails(SITE.replace(/\/$/, ""), anahtarlar.pub, anahtarlar.priv);
  return anahtarlar;
}

type Abone = { endpoint: string; p256dh: string; auth: string };
async function yolla(aboneler: Abone[], yuk: Record<string, unknown>, acil: boolean, ttl: number) {
  await vapid();
  const govde = JSON.stringify(yuk);
  let basarili = 0;
  const silinecek: string[] = [], hatali: string[] = [], iyi: string[] = [];
  for (let i = 0; i < aboneler.length; i += 25) {
    await Promise.all(aboneler.slice(i, i + 25).map(async (a) => {
      try {
        // şifreleme ve imza web-push ile; gönderim Deno'nun kendi fetch'iyle (web-push'un Node https katmanına güvenilmez)
        const d = webpush.generateRequestDetails({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, govde,
          { TTL: ttl, urgency: acil ? "high" : "normal" });   // Topic başlığı yok: Apple (iPhone) "BadWebPushTopic" diye reddediyor
        const h: Record<string, string> = {};
        for (const [ad, v] of Object.entries(d.headers || {})) if (ad.toLowerCase() !== "content-length") h[ad] = String(v);
        const r = await fetch(d.endpoint, { method: d.method, headers: h, body: d.body ? new Uint8Array(d.body) : null });
        if (r.status < 200 || r.status > 299) throw { statusCode: r.status, body: await r.text().catch(() => "") };
        basarili++; iyi.push(a.endpoint);
      } catch (e: any) {
        const k = e && e.statusCode;
        console.error("push hata", k, String((e && (e.body || e.message)) || e).slice(0, 300), a.endpoint.slice(0, 40));
        if (k === 404 || k === 410) silinecek.push(a.endpoint); else hatali.push(a.endpoint);   // 404/410: abonelik yok (sahte ya da bırakılmış)
      }
    }));
  }
  if (silinecek.length) await db.from("bildirim_aboneleri").delete().in("endpoint", silinecek);
  if (iyi.length) await db.from("bildirim_aboneleri").update({ son_basari: new Date().toISOString(), hata_sayisi: 0 }).in("endpoint", iyi);
  for (const ep of hatali) {   // üst üste 10 kez ulaşılamayan abonelik silinir
    const { data } = await db.from("bildirim_aboneleri").select("hata_sayisi").eq("endpoint", ep).maybeSingle();
    const n = ((data as any)?.hata_sayisi || 0) + 1;
    if (n >= 10) await db.from("bildirim_aboneleri").delete().eq("endpoint", ep);
    else await db.from("bildirim_aboneleri").update({ hata_sayisi: n }).eq("endpoint", ep);
  }
  return basarili;
}
async function herkese(yuk: Record<string, unknown>, acil: boolean, ttl: number) {
  const hepsi: Abone[] = [];
  for (let s = 0; ; s += 1000) {
    const { data, error } = await db.from("bildirim_aboneleri").select("endpoint,p256dh,auth").range(s, s + 999);
    if (error) throw error;
    hepsi.push(...(data as Abone[]));
    if (!data || data.length < 1000) break;
  }
  return hepsi.length ? yolla(hepsi, yuk, acil, ttl) : 0;
}

// ---- yeni duyuruları kontrol et ----
let sonKontrol = 0;
async function kontrol() {
  if (Date.now() - sonKontrol < 30e3) return { bekle: true };   // üst üste çağrılara karşı
  sonKontrol = Date.now();
  const r = await fetch(SITE + "data/duyurular.json?t=" + Date.now(), { headers: { "Cache-Control": "no-cache" } });
  if (!r.ok) return { hata: "duyurular.json okunamadı: " + r.status };
  const liste: any[] = (await r.json() || []).filter((x: any) => x && x.baslik);
  const { data: durumlar, error } = await db.from("bildirim_durum").select("duyuru_id");
  if (error) throw error;
  const bilinen = new Set((durumlar || []).map((x: any) => x.duyuru_id));
  const yaz = (ids: string[], durum: string) => ids.length ? db.from("bildirim_durum").upsert(ids.map((id) => ({ duyuru_id: id, durum })), { onConflict: "duyuru_id", ignoreDuplicates: true }) : null;

  // ilk çalışma: sitedeki her şey "eski" sayılır, kimseye bildirim gitmez
  if (!bilinen.size) { await yaz([...new Set(liste.map(duyuruId))], "ilk"); return { ilk: liste.length }; }

  const t = trSimdi();
  const yeni = liste.filter((x) => !bilinen.has(duyuruId(x)) && !zamanBekliyor(x, t));   // zamanlı duyuru günü ve saati gelince
  const eski = yeni.filter((x) => { const g = normIso(x.tarih); return !g || gunFarki(t.gun, g) >= ESKI_GUN; });   // bugün ve dün olanlar taze
  await yaz(eski.map(duyuruId), "atlandi");
  const taze = yeni.filter((x) => !eski.includes(x));
  if (!taze.length) return { yeni: 0 };

  const { count: bugun } = await db.from("bildirim_kayit").select("id", { count: "exact", head: true }).not("tur", "in", "(Vefat,Deneme)").gte("zaman", t.gunBasi.toISOString());
  let sayac = bugun || 0;
  const sonuc: any[] = [];

  // eskiden yeniye: önce girilen önce gider
  const sirali = taze.slice().sort((a, b) => (normIso(a.tarih) < normIso(b.tarih) ? -1 : normIso(a.tarih) > normIso(b.tarih) ? 1 : liste.indexOf(b) - liste.indexOf(a)));
  const vefat = sirali.filter((x) => x.tur === "Vefat");
  const diger = sirali.filter((x) => x.tur !== "Vefat");

  async function tekGonder(x: any) {
    const id = duyuruId(x);
    // önce "gönderildi" yazılır: iki çağrı aynı anda gelirse ikincisi bu kaydı atlar
    const { data: ok } = await db.from("bildirim_durum").upsert({ duyuru_id: id, durum: "gonderildi" }, { onConflict: "duyuru_id", ignoreDuplicates: true }).select("duyuru_id");
    if (!ok || !ok.length) return;
    const vef = x.tur === "Vefat";
    const kisi = await herkese({
      baslik: vef ? "Vefat haberi" : x.kaynak ? "Bölgeden haber" : x.tur === "Duyuru" ? "Çeşnigir-Der duyurusu" : "Çeşnigir-Der",
      metin: kisa(x.baslik, 120),
      url: SITE + "?d=" + encodeURIComponent(id),
      etiket: "d-" + id.slice(0, 26),
    }, vef, vef ? 86400 : 43200);
    await db.from("bildirim_kayit").insert({ tur: x.tur || "Duyuru", baslik: kisa(x.baslik, 200), kisi });
    sonuc.push({ id, kisi });
  }

  if (t.saat >= 7 && t.saat < 23) for (const x of vefat) await tekGonder(x);
  if (t.saat >= 8 && t.dakika < SON_DAKIKA) {
    for (const x of diger) {
      if (sayac >= GUNLUK_SINIR) { await yaz([duyuruId(x)], "atlandi"); continue; }
      await tekGonder(x); sayac++;
    }
  }
  return { gonderilen: sonuc };
}


// ---- yönetim paneli ----
async function yonetici(anahtar: unknown): Promise<boolean> {
  if (typeof anahtar !== "string" || anahtar.length < 20 || anahtar.length > 300) return false;
  const { data, error } = await db.rpc("forum_yetki", { anahtar });
  return !error && data === true;
}
function cihazTuru(ep: string) {
  if (/push\.apple\.com/i.test(ep)) return "apple";
  if (/fcm\.googleapis\.com/i.test(ep)) return "android";
  return "diger";
}
async function panelOzet() {
  const t = trSimdi();
  const ab: any[] = [];
  for (let s = 0; ; s += 1000) {
    const { data, error } = await db.from("bildirim_aboneleri").select("endpoint,olusturma,son_basari,hata_sayisi").range(s, s + 999);
    if (error) throw error;
    ab.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  const say = { apple: 0, android: 0, diger: 0 };
  let sorunlu = 0, yeni7 = 0, sonBasari = "";
  const yediGun = Date.now() - 7 * 864e5;
  for (const a of ab) {
    say[cihazTuru(a.endpoint) as keyof typeof say]++;
    if (a.hata_sayisi > 0) sorunlu++;
    if (Date.parse(a.olusturma) > yediGun) yeni7++;
    if (a.son_basari && a.son_basari > sonBasari) sonBasari = a.son_basari;
  }
  const { data: son, error: e2 } = await db.from("bildirim_kayit").select("zaman,tur,baslik,kisi").neq("tur", "Deneme").order("zaman", { ascending: false }).limit(12);
  if (e2) throw e2;
  const { data: bugunK } = await db.from("bildirim_kayit").select("tur").gte("zaman", t.gunBasi.toISOString());
  const bugun = (bugunK || []).filter((x: any) => x.tur !== "Vefat" && x.tur !== "Deneme").length;
  const ozel = (bugunK || []).filter((x: any) => x.tur === "Özel").length;
  return {
    toplam: ab.length, ...say, sorunlu, yeni7, son_basari: sonBasari || null,
    bugun, sinir: GUNLUK_SINIR, ozel_bugun: ozel, ozel_sinir: OZEL_GUNLUK,
    saat_uygun: t.saat >= 8 && t.dakika < SON_DAKIKA,
    son: son || [],
  };
}
function temiz(v: unknown, n: number) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
}
// link: boş, sitenin tam adresi ya da site içi yol (#/takvim, /?d=…). Dış siteye link verilmez.
function siteLink(v: unknown): string | null {
  const l = temiz(v, 300);
  if (!l) return SITE;
  if (l.startsWith("#/")) return SITE + l;
  if (/^\/[^/\\]/.test(l)) return SITE + l.slice(1);
  try {
    const u = new URL(l);
    if (u.protocol === "https:" && /^(www\.)?cesnigirder\.org$/i.test(u.hostname)) return SITE + (u.pathname + u.search + u.hash).replace(/^\//, "");
  } catch { /* geçersiz */ }
  return null;
}
async function ozelGonder(b: any) {
  const baslik = temiz(b.baslik, 50), metin = temiz(b.metin, 150);
  if (baslik.length < 3) return { status: 400, hata: "Başlık en az 3 harf olmalı." };
  if (metin.length < 5) return { status: 400, hata: "Bildirim yazısı en az 5 harf olmalı." };
  const url = siteLink(b.link);
  if (!url) return { status: 400, hata: "Link yalnız cesnigirder.org içindeki bir sayfa olabilir." };
  const t = trSimdi();
  const yuk = { baslik, metin, url, etiket: "ozel-" + Date.now().toString(36) };

  if (b.deneme === true) {
    const ep = String(b.endpoint || "");
    if (!PUSH_SUNUCU.test(ep)) return { status: 400, hata: "Bu cihazda bildirim açık değil." };
    const { data: a } = await db.from("bildirim_aboneleri").select("endpoint,p256dh,auth").eq("endpoint", ep).maybeSingle();
    if (!a) return { status: 404, hata: "Bu cihaz bildirim listesinde yok. Önce sitede \"Yeni duyurularda bildirim al\" düğmesine dokunun." };
    const { count } = await db.from("bildirim_kayit").select("id", { count: "exact", head: true }).eq("tur", "Deneme").gte("zaman", t.gunBasi.toISOString());
    if ((count || 0) >= DENEME_GUNLUK) return { status: 429, hata: "Bugünlük deneme hakkı doldu. Yarın tekrar deneyin." };
    const kisi = await yolla([a as Abone], { ...yuk, etiket: "ozel-deneme" }, true, 3600);
    await db.from("bildirim_kayit").insert({ tur: "Deneme", baslik, kisi });
    return { status: 200, kisi, deneme: true };
  }

  if (t.saat < 8 || t.dakika >= SON_DAKIKA) return { status: 409, hata: "Gece bildirim gönderilmez. Lütfen sabah 08.00 ile akşam 22.30 arasında gönderin." };
  const { data: bugunK, error } = await db.from("bildirim_kayit").select("tur,baslik,zaman").gte("zaman", t.gunBasi.toISOString());
  if (error) throw error;
  const k = bugunK || [];
  if (k.filter((x: any) => x.tur === "Özel").length >= OZEL_GUNLUK) return { status: 429, hata: "Bugün " + OZEL_GUNLUK + " özel bildirim gönderildi; günlük sınır doldu. Yarın tekrar gönderebilirsiniz." };
  if (k.filter((x: any) => x.tur !== "Vefat" && x.tur !== "Deneme").length >= GUNLUK_SINIR) return { status: 429, hata: "Bugün " + GUNLUK_SINIR + " bildirim gitti; günlük sınır doldu. Yarın tekrar gönderebilirsiniz." };
  if (k.some((x: any) => x.tur === "Özel" && x.baslik === baslik && Date.now() - Date.parse(x.zaman) < 600e3)) return { status: 409, hata: "Bu bildirim az önce gönderildi." };
  // önce kayıt: iki kez basılırsa ikincisi yukarıdaki denetime takılır
  const { data: kayit, error: e3 } = await db.from("bildirim_kayit").insert({ tur: "Özel", baslik, kisi: 0 }).select("id").single();
  if (e3) throw e3;
  const { count: toplam } = await db.from("bildirim_aboneleri").select("endpoint", { count: "exact", head: true });
  const kisi = await herkese(yuk, false, 43200);
  await db.from("bildirim_kayit").update({ kisi }).eq("id", (kayit as any).id);
  return { status: 200, kisi, toplam: toplam || 0 };
}

// Aynı adresten kısa sürede çok abonelik (sahte kayıtla listeyi şişirme) engellenir: saatte en çok 20 (mobil hatlarda çok kişi aynı adresi paylaşır). Yalnız bellekte tutulur, IP yazılmaz.
const aboneSay = new Map<string, { n: number; t: number }>();
function aboneFazla(ip: string): boolean {
  const s = Date.now(), x = aboneSay.get(ip);
  if (aboneSay.size > 5000) aboneSay.clear();
  if (!x || s - x.t > 3600e3) { aboneSay.set(ip, { n: 1, t: s }); return false; }
  return ++x.n > 20;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return cevap(origin, 405, { hata: "POST" });
  let b: any = {};
  try { b = await req.json(); } catch { /* boş */ }
  try {
    if (b.islem === "anahtar") return cevap(origin, 200, { anahtar: (await vapid()).pub });
    if (b.islem === "sayi") {
      const { count } = await db.from("bildirim_aboneleri").select("endpoint", { count: "exact", head: true });
      return cevap(origin, 200, { sayi: count || 0 });
    }
    if (b.islem === "abone" || b.islem === "birak") {
      const s = b.abonelik || {}, ep = String(s.endpoint || "");
      if (!PUSH_SUNUCU.test(ep) || ep.length > 1000) return cevap(origin, 400, { hata: "abonelik" });
      if (b.islem === "birak") { await db.from("bildirim_aboneleri").delete().eq("endpoint", ep); return cevap(origin, 200, { tamam: true }); }
      if (aboneFazla(req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || "?")) return cevap(origin, 429, { hata: "Çok fazla deneme, biraz sonra tekrar deneyin." });
      const p = String(s.keys?.p256dh || ""), a = String(s.keys?.auth || "");
      if (!/^[A-Za-z0-9_-]{40,200}$/.test(p) || !/^[A-Za-z0-9_-]{8,100}$/.test(a)) return cevap(origin, 400, { hata: "abonelik" });
      await db.from("bildirim_aboneleri").upsert({ endpoint: ep, p256dh: p, auth: a, hata_sayisi: 0 }, { onConflict: "endpoint" });
      const n = await yolla([{ endpoint: ep, p256dh: p, auth: a }], {
        baslik: "Bildirimler açıldı",
        metin: "Derneğin duyuruları ve haberler artık telefonunuza gelecek.",
        url: SITE, etiket: "hosgeldin",
      }, true, 3600);
      return cevap(origin, 200, { tamam: true, deneme: n === 1 });
    }
    if (b.islem === "kontrol") return cevap(origin, 200, await kontrol());
    // yönetici denemesi: saat kuralına bakmadan herkese tek bir deneme bildirimi. Anahtar yalnız veritabanında
    // (bildirim_ayar.deneme_anahtar); tarayıcıdan okunamaz. Supabase SQL'den extensions.http_post ile çağrılır.
    if (b.islem === "deneme") {
      const { data } = await db.from("bildirim_ayar").select("deger").eq("ad", "deneme_anahtar").maybeSingle();
      const dogru = (data as any)?.deger;
      if (!dogru || String(b.anahtar || "") !== dogru) return cevap(origin, 403, { hata: "yetki" });
      const url = typeof b.url === "string" && b.url.startsWith(SITE) && b.url.length < 300 ? b.url : SITE;   // elle gönderimde haberin linki
      const kisi = await herkese({ baslik: String(b.baslik || "Çeşnigir-Der").slice(0, 60), metin: String(b.metin || "Deneme bildirimi").slice(0, 160), url, etiket: "deneme" }, true, 3600);
      return cevap(origin, 200, { kisi });
    }
    if (b.islem === "panel" || b.islem === "ozel") {
      if (!(await yonetici(b.anahtar))) return cevap(origin, 403, { hata: "yetki" });
      if (b.islem === "panel") return cevap(origin, 200, await panelOzet());
      const r = await ozelGonder(b);
      return cevap(origin, r.status, r);
    }
    return cevap(origin, 400, { hata: "islem" });
  } catch (e) {
    console.error(e);
    return cevap(origin, 500, { hata: "sunucu" });
  }
});
