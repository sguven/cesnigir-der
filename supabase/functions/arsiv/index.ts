// Supabase Edge Function: arsiv
//
// Dernek Arşivi'nin dosyaları (karar defteri sayfaları, fişler, faturalar, resmî yazılar…). Dosyalar GİZLİ "arsiv"
// kovasında durur; kovanın hiçbir okuma kuralı yok, tarayıcı dosyaya doğrudan ulaşamaz. Bu fonksiyon service_role ile
// çalışır ve YALNIZ panel yöneticisine (forum_yetki: GitHub anahtarı sguven/cesnigir-der deposuna yazabiliyor mu) hizmet verir:
//
//  * islem "ac"       : verilen dosya kimlikleri için 1 saat geçerli imzalı bağlantılar (büyük, küçük önizleme, indir).
//  * islem "yukle"    : dosya türü/boyutu denetlenir, rastgele adlı yol ve tek kullanımlık yükleme bağlantısı verilir.
//                       Kayıt sonra panelden arsiv_dosya_ekle ile yazılır.
//  * islem "dosya_sil": önce kayıt (arsiv_dosya_sil), sonra dosya silinir.
//  * islem "belge_sil": belgeyi ve bütün dosyalarını siler.
//
// Dağıtım: verify_jwt KAPALI (sitenin "sb_publishable_…" anahtarı JWT değil); yetkiyi forum_yetki denetimi yapar.
// Kurulum: araclar/supabase-arsiv.sql

import { createClient } from "npm:@supabase/supabase-js@2";

const KOVA = "arsiv";
const SURE = 3600; // imzalı bağlantı ömrü (saniye)
const EN_BUYUK = 25 * 1024 * 1024;
const IZINLI_KOKENLER = ["https://cesnigirder.org", "https://www.cesnigirder.org", "https://sguven.github.io"];
const TURLER: Record<string, { uzanti: string; tur: "foto" | "belge" }> = {
  "image/jpeg": { uzanti: "jpg", tur: "foto" },
  "application/pdf": { uzanti: "pdf", tur: "belge" },
  "application/msword": { uzanti: "doc", tur: "belge" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { uzanti: "docx", tur: "belge" },
  "application/vnd.ms-excel": { uzanti: "xls", tur: "belge" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { uzanti: "xlsx", tur: "belge" },
};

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

// İndirirken görünen ad: yol ayırıcı ve denetim karakterleri atılır
function temizAd(s: unknown): string {
  return String(s ?? "").replace(/[\u0000-\u001f\u007f\/\\]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "dosya";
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
      const dosyalar = Array.isArray(g.dosyalar) ? g.dosyalar.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 300) : [];
      const yalnizKucuk = g.kucuk === true;
      if (!dosyalar.length) return cevap(origin, 200, { dosyalar: {}, sure: SURE });
      const { data, error } = await db.rpc("arsiv_yollar", { anahtar: g.anahtar, dosyalar });
      if (error) throw error;
      const liste = (data ?? []) as { id: number; yol: string; kucuk: string | null; ad: string; tur: string }[];
      const sonuc: Record<string, { url?: string; kucuk?: string; indir?: string }> = {};
      await Promise.all(liste.map(async (e) => {
        const x: { url?: string; kucuk?: string; indir?: string } = {};
        if (e.kucuk) {
          const k = await db.storage.from(KOVA).createSignedUrl(e.kucuk, SURE);
          if (!k.error && k.data) x.kucuk = k.data.signedUrl;
        }
        if (!yalnizKucuk || !e.kucuk) {
          const a = await db.storage.from(KOVA).createSignedUrl(e.yol, SURE);
          if (!a.error && a.data) x.url = a.data.signedUrl;
        }
        if (!yalnizKucuk) {
          const d = await db.storage.from(KOVA).createSignedUrl(e.yol, SURE, { download: temizAd(e.ad) });
          if (!d.error && d.data) x.indir = d.data.signedUrl;
        }
        sonuc[e.id] = x;
      }));
      return cevap(origin, 200, { dosyalar: sonuc, sure: SURE });
    }

    if (islem === "yukle") {
      const belge = Number(g.belge);
      const tip = String(g.tip ?? "");
      const boyut = Number(g.boyut);
      const t = TURLER[tip];
      if (!Number.isInteger(belge) || belge <= 0) return cevap(origin, 400, { hata: "belge" });
      if (!t) return cevap(origin, 400, { hata: "tur" });
      if (!(boyut > 0) || boyut > EN_BUYUK) return cevap(origin, 400, { hata: "boyut" });
      const id = crypto.randomUUID();
      const yol = `${belge}/${id}.${t.uzanti}`;
      const a = await db.storage.from(KOVA).createSignedUploadUrl(yol);
      if (a.error || !a.data) throw a.error;
      const out: Record<string, unknown> = { yol, token: a.data.token, tur: t.tur };
      if (t.tur === "foto") {
        const kucuk = `${belge}/${id}-k.jpg`;
        const k = await db.storage.from(KOVA).createSignedUploadUrl(kucuk);
        if (k.error || !k.data) throw k.error;
        out.kucuk = kucuk; out.kucuk_token = k.data.token;
      }
      return cevap(origin, 200, out);
    }

    if (islem === "dosya_sil") {
      const { data, error } = await db.rpc("arsiv_dosya_sil", { anahtar: g.anahtar, kayit: Number(g.dosya) });
      if (error) throw error;
      const yollar = (data as string[] | null) ?? [];
      if (yollar.length) await db.storage.from(KOVA).remove(yollar);
      return cevap(origin, 200, { tamam: true });
    }

    if (islem === "belge_sil") {
      const belge = Number(g.belge);
      if (!Number.isInteger(belge) || belge <= 0) return cevap(origin, 400, { hata: "belge" });
      const { data, error } = await db.rpc("arsiv_belge_sil", { anahtar: g.anahtar, kayit: belge });
      if (error) throw error;
      const yollar = (data as string[] | null) ?? [];
      // kayıtta olmayan, yarım kalmış yüklemeler de klasörde durabilir: klasörü de temizle
      const l = await db.storage.from(KOVA).list(String(belge), { limit: 1000 });
      (l.data ?? []).forEach((o) => { const y = `${belge}/${o.name}`; if (!yollar.includes(y)) yollar.push(y); });
      if (yollar.length) await db.storage.from(KOVA).remove(yollar);
      return cevap(origin, 200, { tamam: true });
    }

    return cevap(origin, 400, { hata: "islem" });
  } catch (e) {
    console.error("arsiv", islem, e);
    return cevap(origin, 500, { hata: "sunucu" });
  }
});
