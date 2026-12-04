// Supabase Edge Function: video-istek
//
// Ziyaretçilerin telefondan gönderdiği video dosyaları GİZLİ "video-istek" kovasında onay bekler. Kovanın hiçbir okuma
// kuralı yok; bu fonksiyon service_role ile çalışır ve YALNIZ panel yöneticisine (forum_yetki) hizmet verir:
//
//  * islem "ac"  : verilen istek kimlikleri için 1 saat geçerli imzalı bağlantılar (izle, indir).
//  * islem "sil" : isteğin dosyasını kovadan, kaydını tablodan siler (onaydan sonra da, retten sonra da çağrılır).
//
// Her çağrıda kovada kaydı olmayan ve 1 günden eski (yarım kalmış ya da kaydı yazılamamış) dosyalar da temizlenir.
//
// Dağıtım: verify_jwt KAPALI (sitenin "sb_publishable_…" anahtarı JWT değil); yetkiyi forum_yetki denetimi yapar.
// Kurulum: araclar/supabase-video-dosya.sql

import { createClient } from "npm:@supabase/supabase-js@2";

const KOVA = "video-istek";
const SURE = 3600;
const IZINLI_KOKENLER = ["https://cesnigirder.org", "https://www.cesnigirder.org", "https://sguven.github.io"];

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

async function yonetici(anahtar: unknown): Promise<boolean> {
  if (typeof anahtar !== "string" || anahtar.length < 20) return false;
  const { data, error } = await db.rpc("forum_yetki", { anahtar });
  return !error && data === true;
}

// Kaydı olmayan, 1 günden eski dosyaları siler (hata olursa sessizce geçer)
async function temizle() {
  try {
    const { data: kayitlar } = await db.from("video_istekleri").select("dosya").not("dosya", "is", null);
    const var_ = new Set((kayitlar ?? []).map((k: { dosya: string }) => k.dosya));
    const sinir = Date.now() - 24 * 3600 * 1000, sil: string[] = [];
    const { data: klasorler } = await db.storage.from(KOVA).list("", { limit: 100 });
    for (const k of klasorler ?? []) {
      if (!/^\d{4}-\d{2}$/.test(k.name)) continue;
      const { data: dosyalar } = await db.storage.from(KOVA).list(k.name, { limit: 1000 });
      for (const d of dosyalar ?? []) {
        const yol = `${k.name}/${d.name}`;
        const t = Date.parse(d.created_at ?? "");
        if (!var_.has(yol) && t && t < sinir) sil.push(yol);
      }
    }
    if (sil.length) await db.storage.from(KOVA).remove(sil);
  } catch (e) {
    console.error("video-istek temizle", e);
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return cevap(origin, 405, { hata: "yöntem" });

  let g: Record<string, unknown>;
  try { g = await req.json(); } catch { return cevap(origin, 400, { hata: "istek" }); }
  const islem = g.islem;

  try {
    if (!(await yonetici(g.anahtar))) return cevap(origin, 403, { hata: "yetki" });

    if (islem === "ac") {
      const ids = Array.isArray(g.kayitlar) ? g.kayitlar.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50) : [];
      const sonuc: Record<string, { izle?: string; indir?: string }> = {};
      if (ids.length) {
        const { data, error } = await db.from("video_istekleri").select("id, dosya").in("id", ids).not("dosya", "is", null);
        if (error) throw error;
        await Promise.all((data ?? []).map(async (e: { id: number; dosya: string }) => {
          const x: { izle?: string; indir?: string } = {};
          const a = await db.storage.from(KOVA).createSignedUrl(e.dosya, SURE);
          if (!a.error && a.data) x.izle = a.data.signedUrl;
          const d = await db.storage.from(KOVA).createSignedUrl(e.dosya, SURE, { download: "koprukoy-video-" + e.id + e.dosya.slice(e.dosya.lastIndexOf(".")) });
          if (!d.error && d.data) x.indir = d.data.signedUrl;
          sonuc[e.id] = x;
        }));
      }
      await temizle();
      return cevap(origin, 200, { videolar: sonuc, sure: SURE });
    }

    if (islem === "sil") {
      const kayit = Number(g.kayit);
      if (!Number.isInteger(kayit) || kayit <= 0) return cevap(origin, 400, { hata: "kayit" });
      const { data, error } = await db.from("video_istekleri").select("dosya").eq("id", kayit).maybeSingle();
      if (error) throw error;
      if (data?.dosya) {
        const r = await db.storage.from(KOVA).remove([data.dosya]);
        if (r.error) throw r.error;
      }
      const s = await db.from("video_istekleri").delete().eq("id", kayit);
      if (s.error) throw s.error;
      return cevap(origin, 200, { tamam: true });
    }

    return cevap(origin, 400, { hata: "islem" });
  } catch (e) {
    console.error("video-istek", islem, e);
    return cevap(origin, 500, { hata: "sunucu" });
  }
});
