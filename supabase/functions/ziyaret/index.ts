// Supabase Edge Function: ziyaret
//
// "Hangi şehirlerden giriliyor" sayacı (yönetim paneli, Ziyaretçi trafiği kutusunun altında).
// Site, her tarayıcıdan günde EN ÇOK BİR KEZ buraya boş bir "geldim" isteği yollar (app.js konumSayaci).
// Burada isteğin geldiği IP adresinden yaklaşık il bulunur (tr-ip.json: DB-IP IP to City Lite, CC BY 4.0),
// o günün (il, ülke, mobil/ev interneti) sayısı 1 artırılır. IP adresi, tarayıcı bilgisi, kimlik ya da çerez SAKLANMAZ,
// hiçbir yere yazılmaz; yalnız toplam sayı tutulur (ozel.ziyaret_konum, araclar/supabase-ziyaret-konum.sql).
//
//  * Ülke: yalnız Türkiye / yurt dışı ayrımı (IP tablodaki Türkiye aralıklarında mı). İl yalnız Türkiye için bulunur.
//  * Mobil hat (Turkcell, Vodafone, Türk Telekom mobil): il bilgisi çoğu zaman operatörün bölge merkezidir
//    (Ankara, İstanbul, İzmir…). Bu yüzden ayrıca işaretlenir; panelde "yaklaşık" diye yazar.
//  * Botlar (tarayıcı bilgisinde bot/crawler/spider/headless…) ve izinli adresler dışından gelen istekler sayılmaz.
//
// Dağıtım: verify_jwt KAPALI (istek "yalın" gelir: text/plain, özel başlık yok, tarayıcı OPTIONS sormaz).
// Veri: tr-ip.json bu klasörde durur ama fonksiyona gömülmez; ilk istekte GitHub'daki (herkese açık depo) kopyası bir kez
// indirilir ve fonksiyon açık kaldıkça bellekte tutulur. Yenilemek için: node araclar/konum-verisi.js, commit, merge
// (fonksiyonu yeniden yüklemek gerekmez). İndirilemezse ziyaret yine sayılır, il boş kalır ("Türkiye, il belli değil").

import { createClient } from "npm:@supabase/supabase-js@2";
import { hazirla, konumBul } from "./konum.mjs";

const IZINLI_KOKENLER = ["https://cesnigirder.org", "https://www.cesnigirder.org"];
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|whatsapp|python|curl|wget|java\/|okhttp/i;

const VERI_URL = "https://raw.githubusercontent.com/sguven/cesnigir-der/main/supabase/functions/ziyaret/tr-ip.json";
let tablo: ReturnType<typeof hazirla> | null = null;
let yukleme: Promise<void> | null = null;
let sonHata = 0;
function tabloYukle(): Promise<void> {
  if (tablo) return Promise.resolve();
  if (yukleme) return yukleme;
  if (Date.now() - sonHata < 10 * 60 * 1000) return Promise.resolve();   // az önce olmadıysa her istekte yeniden deneme
  yukleme = fetch(VERI_URL)
    .then((r) => { if (!r.ok) throw new Error("veri " + r.status); return r.json(); })
    .then((v) => { tablo = hazirla(v); })
    .catch((e) => { sonHata = Date.now(); console.error("tr-ip", String(e)); })
    .finally(() => { yukleme = null; });
  return yukleme;
}
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

function bos(origin: string | null, status = 204) {
  return new Response(null, {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin && IZINLI_KOKENLER.includes(origin) ? origin : IZINLI_KOKENLER[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "content-type",
      "Cache-Control": "no-store",
      Vary: "Origin",
    },
  });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return bos(origin);
  if (req.method !== "POST") return bos(origin, 405);
  // yalnız sitenin kendisinden (deneme sayfaları, başka siteler, komut satırı sayılmaz)
  if (!origin || !IZINLI_KOKENLER.includes(origin)) return bos(origin);
  const ua = req.headers.get("user-agent") || "";
  if (!ua || BOT.test(ua)) return bos(origin);

  // Not: Supabase, cf-ipcountry başlığını fonksiyona iletmiyor (7 Ara 2026'da denendi; yalnız cf-connecting-ip geliyor).
  // Bu yüzden ülke tablodan çıkar: Türkiye aralığındaysa TR, değilse "XX" (yurt dışı, ülke belli değil).
  let ulke = (req.headers.get("cf-ipcountry") || "").toUpperCase();
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || "").trim();
  let il = "", mobil = false;
  if (ip && (ulke === "" || ulke === "TR")) {
    await tabloYukle();
    const k = tablo ? konumBul(tablo, ip) : null;
    if (k) { ulke = "TR"; il = k.il; mobil = k.mobil; }
    else if (tablo && ulke === "") ulke = "XX";
  }
  const { error } = await db.rpc("ziyaret_ekle", { p_ulke: /^[A-Z]{2}$/.test(ulke) ? ulke : "", p_il: il, p_mobil: mobil });
  if (error) console.error("ziyaret_ekle", error.message);
  return bos(origin);
});
