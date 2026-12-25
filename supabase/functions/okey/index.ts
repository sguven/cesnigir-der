// Supabase Edge Function: okey
//
// Okey masalarının hakemi. Taşları karıştırır, dağıtır; her hamleyi kurallara göre denetler (motor.mjs, masa.mjs).
// Bütün eller veritabanında ozel.okey_masa tablosunda durur; tarayıcıya yalnız oyuncunun kendi eli gider.
// Oyuncu kimliği: Oyun Odası'nın (eski adı Köy Kahvesi) takma ad jetonu (localStorage 'cd-kahve'); veritabanı okey_kisi ile doğrular.
//
// İstek (POST JSON): { islem, masa, jeton, ... }
//   lobi                         açık masaların özeti
//   yeni {tur}                   yeni masa aç (oyun türü: duz|101|pisti|bric|batak|king|tavla) ve açan kişiyi otur; cevap masanın durumu
//   durum                        masanın durumu (zamanı gelmiş bot hamlesini / süre aşımını da uygular)
//   otur {koltuk} | kalk | basla | dondum
//   cek {kaynak: "deste"|"yer"} | at {tas} | bitir {tas} | goster
//   101 için ayrıca: ac {gruplar: [[taş,...],...]} | isle {tas, per} | geri   (kurallar motor101.mjs)
//   Tavla (tavla.mjs): kart {t:"zar"} | kart {t:"oyna", b:[[hane, zar], ...]}  (hane -1 = kırık pul)
//   Kart masaları (pişti: pisti.mjs, briç: bric.mjs, batak: batak.mjs; batakta ihale {t:"ihale",b} / koz {t:"koz",b}): kart {kart} | briç ihalesi kart {t: "teklif"|"pas"|"kontr"|"rekontr", b}
// Dağıtım: verify_jwt KAPALI (sitenin "sb_publishable_…" anahtarı JWT değil). Kurulum: araclar/supabase-okey.sql

import { createClient } from "npm:@supabase/supabase-js@2";
import * as Masa from "./masa.mjs";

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
// Kriptografik rastgele sayı [0, 1)
function rastgele(): number {
  const a = new Uint32Array(2); crypto.getRandomValues(a);
  return (a[0] * 2 ** 21 + (a[1] >>> 11)) / 2 ** 53;
}

type Row = { no: number; tur: string; koltuk: unknown[]; oyun: Record<string, unknown> | null; surum: number; guncel: string };

async function oku(no: number): Promise<Row> {
  const { data, error } = await db.rpc("okey_oku", { masa: no });
  if (error) throw error;
  if (!data) throw new Masa.Hata("Masa yok.", 404);
  return data as Row;
}
async function yaz(row: Row): Promise<boolean> {
  const { data, error } = await db.rpc("okey_yaz", { masa: row.no, eski: row.surum, yeni_koltuk: row.koltuk, yeni_oyun: row.oyun });
  if (error) throw error;
  return data === true;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return cevap(origin, 405, { hata: "yöntem" });

  let g: Record<string, unknown>;
  try { g = await req.json(); } catch { return cevap(origin, 400, { hata: "istek" }); }

  try {
    if (g.islem === "lobi") {
      const { data, error } = await db.rpc("okey_lobi");
      if (error) throw error;
      return cevap(origin, 200, { masalar: data });
    }
    let kisi: { k: string; ad: string; engelli: boolean } | null = null;
    if (typeof g.jeton === "string" && /^[0-9a-f]{48}$/.test(g.jeton)) {
      const { data, error } = await db.rpc("okey_kisi", { jeton: g.jeton });
      if (error) throw error;
      kisi = data;
    }

    // Yeni masa: numarayı veritabanı verir, açan kişi ilk sandalyeye oturur
    if (g.islem === "yeni") {
      if (!kisi) return cevap(origin, 401, { hata: "Önce bir ad seçin." });
      if (kisi.engelli) return cevap(origin, 403, { hata: "Yönetim sizi çıkardı." });
      const { data, error } = await db.rpc("okey_ac", { tur: String(g.tur || ""), kisi: kisi.k });
      if (error) throw error;
      if (!data || data.hata) return cevap(origin, 400, { hata: (data && data.hata) || "Masa açılamadı." });
      g = { islem: "otur", masa: data.no, koltuk: 0 };
    }
    const no = Number(g.masa);
    if (!Number.isInteger(no) || no < 1 || no > 30000) return cevap(origin, 404, { hata: "Masa yok." });

    // Aynı anda iki istek gelirse sürüm tutmaz; baştan okuyup yeniden dene
    for (let deneme = 0; deneme < 4; deneme++) {
      const row = await oku(no);
      const simdi = Date.now();
      let degisti = Masa.eskiyse(row, simdi, Date.parse(row.guncel));
      if (g.islem !== "durum") degisti = Masa.islem(row, kisi, g, simdi, rastgele) || degisti;
      // zamanı gelmiş otomatik adım (bot, süre aşımı, sonraki el); birden çok bot üst üste oynamasın diye en çok bir adım
      if (Masa.ilerle(row, simdi, rastgele)) degisti = true;
      if (degisti && !(await yaz(row))) continue;
      return cevap(origin, 200, Masa.gorunum(row, kisi, Date.now()));
    }
    return cevap(origin, 409, { hata: "Masa çok yoğun, tekrar deneyin." });
  } catch (e) {
    if (e instanceof Masa.Hata) return cevap(origin, e.kod, { hata: e.message });
    console.error(e);
    return cevap(origin, 500, { hata: "Bir sorun çıktı." });
  }
});
