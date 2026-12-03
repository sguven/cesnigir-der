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
//
// Kurallar (Türkiye saati):
//  * Vefat ilanı: hemen (07.00-23.00 arası; gece gelirse sabah 07.00'de). Günlük sınıra takılmaz.
//  * Derneğin kendi duyuruları (kaynak alanı olmayanlar: dernek duyurusu, tebrik, Tarihten…): 08.00-22.00 arası, tek tek.
//  * Otomatik bölge haberleri (kaynak alanı olanlar): tek tek GİTMEZ; günde bir kez 15.00'ten sonra
//    "Bölgeden N yeni haber" diye toplu tek bildirim.
//  * Vefat dışında günde en çok 3 bildirim. Sınır dolunca o günün kalanı bildirimsiz geçer (ertesi gün eskimiş haber gitmez).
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
const GUNLUK_SINIR = 3;
const ESKI_GUN = 2;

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
  return { gun: d.toISOString().slice(0, 10), saat: d.getUTCHours(), gunBasi: new Date(Date.parse(d.toISOString().slice(0, 10) + "T00:00:00Z") - 3 * 3600e3) };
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
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, govde,
          { TTL: ttl, urgency: acil ? "high" : "normal", topic: String(yuk.etiket || "cd").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || "cd" });
        basarili++; iyi.push(a.endpoint);
      } catch (e: any) {
        const k = e && e.statusCode;
        if (k === 404 || k === 410) silinecek.push(a.endpoint); else hatali.push(a.endpoint);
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
  const yeni = liste.filter((x) => !bilinen.has(duyuruId(x)));
  const eski = yeni.filter((x) => { const g = normIso(x.tarih); return !g || gunFarki(t.gun, g) >= ESKI_GUN; });   // bugün ve dün olanlar taze
  await yaz(eski.map(duyuruId), "atlandi");
  const taze = yeni.filter((x) => !eski.includes(x));
  if (!taze.length) return { yeni: 0 };

  const { count: bugun } = await db.from("bildirim_kayit").select("id", { count: "exact", head: true }).neq("tur", "Vefat").gte("zaman", t.gunBasi.toISOString());
  let sayac = bugun || 0;
  const sonuc: any[] = [];

  const vefat = taze.filter((x) => x.tur === "Vefat");
  const dernek = taze.filter((x) => x.tur !== "Vefat" && !x.kaynak);
  const haber = taze.filter((x) => x.tur !== "Vefat" && x.kaynak);

  async function tekGonder(x: any) {
    const id = duyuruId(x);
    // önce "gönderildi" yazılır: iki çağrı aynı anda gelirse ikincisi bu kaydı atlar
    const { data: ok } = await db.from("bildirim_durum").upsert({ duyuru_id: id, durum: "gonderildi" }, { onConflict: "duyuru_id", ignoreDuplicates: true }).select("duyuru_id");
    if (!ok || !ok.length) return;
    const vef = x.tur === "Vefat";
    const kisi = await herkese({
      baslik: vef ? "Vefat haberi" : x.tur === "Duyuru" ? "Çeşnigir-Der duyurusu" : "Çeşnigir-Der",
      metin: kisa(x.baslik, 120),
      url: SITE + "?d=" + encodeURIComponent(id),
      etiket: "d-" + id.slice(0, 26),
    }, vef, vef ? 86400 : 43200);
    await db.from("bildirim_kayit").insert({ tur: x.tur || "Duyuru", baslik: kisa(x.baslik, 200), kisi });
    sonuc.push({ id, kisi });
  }

  if (t.saat >= 7 && t.saat < 23) for (const x of vefat) await tekGonder(x);
  if (t.saat >= 8 && t.saat < 22) {
    for (const x of dernek) {
      if (sayac >= GUNLUK_SINIR) { await yaz([duyuruId(x)], "atlandi"); continue; }
      await tekGonder(x); sayac++;
    }
  }
  if (haber.length && t.saat >= 15 && t.saat < 22) {
    const { count: haberBugun } = await db.from("bildirim_kayit").select("id", { count: "exact", head: true }).eq("tur", "Haber özeti").gte("zaman", t.gunBasi.toISOString());
    const ids = haber.map(duyuruId);
    if (haberBugun || sayac >= GUNLUK_SINIR) await yaz(ids, "atlandi");
    else {
      const { data: ok } = await db.from("bildirim_durum").upsert(ids.map((id) => ({ duyuru_id: id, durum: "gonderildi" })), { onConflict: "duyuru_id", ignoreDuplicates: true }).select("duyuru_id");
      if (ok && ok.length) {
        const ilk = haber.find((x) => duyuruId(x) === (ok[0] as any).duyuru_id) || haber[0];
        const kisi = await herkese({
          baslik: ok.length > 1 ? "Bölgeden " + ok.length + " yeni haber" : "Bölgeden yeni haber",
          metin: kisa(ilk.baslik, 120) + (ok.length > 1 ? " ve diğerleri" : ""),
          url: ok.length > 1 ? SITE + "#/duyurular" : SITE + "?d=" + encodeURIComponent(duyuruId(ilk)),
          etiket: "haber-" + t.gun,
        }, false, 43200);
        await db.from("bildirim_kayit").insert({ tur: "Haber özeti", baslik: ok.length + " haber", kisi });
        sonuc.push({ haber: ok.length, kisi });
      }
    }
  }
  return { gonderilen: sonuc };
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
      const p = String(s.keys?.p256dh || ""), a = String(s.keys?.auth || "");
      if (!/^[A-Za-z0-9_-]{40,200}$/.test(p) || !/^[A-Za-z0-9_-]{8,100}$/.test(a)) return cevap(origin, 400, { hata: "abonelik" });
      await db.from("bildirim_aboneleri").upsert({ endpoint: ep, p256dh: p, auth: a, hata_sayisi: 0 }, { onConflict: "endpoint" });
      const n = await yolla([{ endpoint: ep, p256dh: p, auth: a }], {
        baslik: "Bildirimler açıldı",
        metin: "Derneğin yeni duyuruları ve vefat haberleri artık telefonunuza gelecek.",
        url: SITE, etiket: "hosgeldin",
      }, true, 3600);
      return cevap(origin, 200, { tamam: true, deneme: n === 1 });
    }
    if (b.islem === "kontrol") return cevap(origin, 200, await kontrol());
    return cevap(origin, 400, { hata: "islem" });
  } catch (e) {
    console.error(e);
    return cevap(origin, 500, { hata: "sunucu" });
  }
});
