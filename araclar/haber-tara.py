#!/usr/bin/env python3
"""Gece haber görevi için haber ADAYLARINI toplar (GitHub Actions'ta çalışır).

Neden: Gece görevi bulutta çalışıyor ve oradan haber sitelerine bağlanamıyor; WebSearch de çoğu
zaman yalnızca başlık ve adres döndürüyor (yayın tarihi görünmüyor), bu yüzden bazı geceler hiç
haber eklenemiyordu. GitHub'ın sunucuları ise sitelere bağlanabiliyor. Bu araç her sabah
(.github/workflows/haber-tara.yml) şunları okur:

  * Google Haberler ve Bing Haberler arama beslemeleri (Kırıkkale, Keskin, Köprüköy ... sorguları),
  * yerel gazetelerin RSS beslemeleri,
  * resmî kurumların haber sayfaları (valilik, kaymakamlık, belediyeler, il müdürlükleri),

ve son ~4 günün haberlerini AÇIK yayın tarihi, kaynak adı, özet ve (açılabildiyse) haber
metninin başıyla birlikte haber-adaylari.json dosyasına yazar. İş akışı bu dosyayı ayrı bir dala
(haber-adaylari) koyar; sitenin kendisi değişmez. Gece görevi dosyayı okur, doğrular ve seçer.

Kaynaklar SABİT listeden gelir: data/haber-kaynaklari.json (Serhat, 5 Aralık 2026: "belli başlı sitelerden
alıyorsak hep oradan alalım, boşu boşuna fazladan arama yapmayalım"). Sitede zaten olan ve görevin daha önce
incelediği (haber-islenmis dalı) haberler listeden atılır; kalanlar Serhat'ın kurallarına göre sıralanıp
"oncelikli" listesine konur, böylece görev çoğu gün hiç web araması yapmadan 2 haberini seçer.

Bilgisayarda denemek:  python3 araclar/haber-tara.py [çıktı.json] [islenmis.json]
"""
import concurrent.futures as cf
import os
import email.utils
import html
import json
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/130.0 Safari/537.36")
TR = timezone(timedelta(hours=3))
NOW = datetime.now(timezone.utc)
GERI_SAAT = 96          # bu kadar saatten eski haberler listeye girmez
MAKS_METIN = 40         # en fazla bu kadar haberin sayfası açılıp metni alınır
CIKTI = sys.argv[1] if len(sys.argv) > 1 else "haber-adaylari.json"
ISLENMIS = sys.argv[2] if len(sys.argv) > 2 else ""
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ONCELIKLI_SAYI = 15    # görevin önce bakacağı en iyi aday sayısı
GOOGLE_COZ = 40        # gerçek adresi çözülmeye çalışılacak en fazla Google yönlendirmesi


def gn(q):
    return ("https://news.google.com/rss/search?q=" + urllib.parse.quote(q)
            + "&hl=tr&gl=TR&ceid=TR:tr")


def bing(q):
    return "https://www.bing.com/news/search?format=rss&q=" + urllib.parse.quote(q)


def kaynaklari_yukle():
    """data/haber-kaynaklari.json'dan (ad, adres, tür, bölge) listesi. tür: rss / resmi / arama / genisletme."""
    k = json.load(open(os.path.join(KOK, "data", "haber-kaynaklari.json"), encoding="utf-8"))
    out = [(x["ad"], x["besleme"], "rss", x.get("bolge")) for x in k["yerel"]]
    out += [(x["ad"], gn(f"site:{x['site']} when:3d"), "arama", None) for x in k["google_site"]]
    out += [(x["ad"], x["adres"], "resmi", x.get("bolge")) for x in k["resmi"]]
    out += [("Google Haberler: " + x["ad"], gn(x["sorgu"]), "arama", None) for x in k["kacirmama_agi"]["google"]]
    out += [("Bing Haberler: " + x["ad"], bing(x["sorgu"]), "arama", None) for x in k["kacirmama_agi"].get("bing", [])]
    out += [("Google Haberler: " + x["ad"], gn(x["sorgu"]), "genisletme", x.get("bolge"))
            for x in k["genisletme"]["google"]]
    return out


KAYNAKLAR = kaynaklari_yukle()


ILGILI = re.compile(r"k[ıi]r[ıi]kkale|keskin|k[öo]pr[üu]k[öo]y|[çc]e[şs]nigir|kapulukaya", re.I)
ELE = re.compile(r"vefat|eczane|namaz vakit|ezan|burç|kaza|yaralı|yaralan|hayatını kaybetti|"
                 r"cinayet|gözaltı|tutuklandı|hapis|firari|aranan|operasyon|dolandırıc|yandı|alev|yangın|çarpış|devril|kaçtı|"
                 r"altın piyasası|altın fiyat|saatlik hava|günlük hava|birbirine girdi|kavga|darp|şiddet|silahlı|bıçak|"
                 r"\bCHP\b|AK Parti|\bMHP\b|İYİ Parti|\bDEM\b|Yeniden Refah|Zafer Partisi|milletvekili .*tepki", re.I)
# Haber değeri düşük (Serhat, 6 Aralık 2026: "çocukların Anıtkabir gezmesi haber değeri olan bişi değil"):
# okul/çocuk gezileri, rutin ziyaretler, tebrik/hayırlı olsun, törende sıradan katılım, buluşma/ikram gibi vitrin
# haberleri ve spor maçları. Başlıkta köylüyü gerçekten ilgilendiren bir konu (ONEMLI) varsa elenmez (spor hariç).
DUSUK_DEGER = re.compile(
 r"gezi(si|sinde|ye|de)?\b|gezdi|gezisi|anıtkabir|ziyaret|ağırladı|makamında|hayırlı olsun|tebrik|kutladı|kutlama|"
 r"çelenk|plaket|ödül(ler)? (töreni|dağıt|verildi)|ödüllerini aldı|mezuniyet|karne|piknik|kahvaltı|stres attı|eğlence|"
 r"buluşma|buluştu|buluşturdu|bir araya geldi|gönül|unutulmaz|mutluluk|sevindirdi|sürpriz|ikram|doğum günü|hediye|"
 r"moral|anlamlı|duygusal|duygulandır|tanıtıldı|farkındalık|söyleşi|konferans|panel düzenlendi|seminer|"
 r"yanındayız|teşekkür etti|taziye|ilk 11|maç(ı|ında)? |deplasman|saat kaçta|yayın akışı|turnuva|şampiyon|madalya|"
 r"yarışma|heyecan dolu", re.I)
SPOR_MAC = re.compile(r"\bFK\b|\bFSK\b|spor kulübü|ilk 11|deplasman|derbi|maçı|maçına", re.I)
ONEMLI_KONU = re.compile(
 r"\byol\b|yolu|yolları|asfalt|köprü|\bsu\b|suyu|içme suyu|sulama|kanalizasyon|elektrik|kesinti|kesilecek|doğal ?gaz|"
 r"destek|hibe|ödeme|avans|kredi|başvuru|son gün|müjde|yatırım|ihale|deprem|\bsel\b|afet|yangın|\bkar\b|kar yağış|\bdon\b|"
 r"uyarı|fırtına|hastane|\başı\b|aşılama|okullar tatil|tatil mi|mera|çiftçi|tarım|hayvancılık|pazar yeri|ulaşım|otobüs|sefer|fidan|ağaçlandırma|sosyal hizmet|istihdam|personel alım|iş ilanı", re.I)
BOLGE = re.compile(r"ankara|iç anadolu|kırşehir|yozgat|çorum|çankırı|kayseri|nevşehir|aksaray|niğde|"
                   r"sivas|konya|karaman|eskişehir", re.I)
AYLAR = {"ocak": 1, "şubat": 2, "mart": 3, "nisan": 4, "mayıs": 5, "haziran": 6, "temmuz": 7,
         "ağustos": 8, "eylül": 9, "ekim": 10, "kasım": 11, "aralık": 12,
         "oca": 1, "şub": 2, "mar": 3, "nis": 4, "may": 5, "haz": 6, "tem": 7, "ağu": 8, "eyl": 9,
         "eki": 10, "kas": 11, "ara": 12}


def haber_degeri_dusuk(baslik):
    return bool(SPOR_MAC.search(baslik)) or (bool(DUSUK_DEGER.search(baslik)) and not ONEMLI_KONU.search(baslik))


def fetch(url, limit=4_000_000, timeout=25):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA, "Accept-Language": "tr-TR,tr;q=0.9",
        "Accept": "text/html,application/xhtml+xml,application/rss+xml,application/xml;q=0.9,*/*;q=0.8"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read(limit)
        final = r.geturl()
        cs = r.headers.get_content_charset() or "utf-8"
    try:
        return data.decode(cs, "replace"), final
    except LookupError:
        return data.decode("utf-8", "replace"), final


def temiz(s):
    s = re.sub(r"<script.*?</script>|<style.*?</style>", " ", s or "", flags=re.S | re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def tarih_coz(s):
    """RSS/ISO/Türkçe tarih metnini datetime'a çevirir; çözemezse None."""
    if not s:
        return None
    s = s.strip()
    try:
        d = email.utils.parsedate_to_datetime(s)
        return d if d.tzinfo else d.replace(tzinfo=TR)
    except (TypeError, ValueError):
        pass
    try:
        d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=TR)
    except ValueError:
        pass
    m = re.search(r"(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:\D+(\d{1,2}):(\d{2}))?", s)
    if m:
        g, a, y = int(m[1]), int(m[2]), int(m[3])
        try:
            return datetime(y, a, g, int(m[4] or 0), int(m[5] or 0), tzinfo=TR)
        except ValueError:
            return None
    m = re.search(r"(\d{1,2})\s+(" + "|".join(sorted(AYLAR, key=len, reverse=True)) + r")\w*\s+(\d{4})", s.lower())
    if m:
        return datetime(int(m[3]), AYLAR[m[2]], int(m[1]), tzinfo=TR)
    return None


def iso(d):
    return d.astimezone(TR).isoformat(timespec="minutes") if d else None


def rss_oku(ad, url, tur):
    metin, _ = fetch(url)
    metin = re.sub(r"^[^<]+", "", metin)
    kok = ET.fromstring(metin.encode("utf-8"))
    out = []
    for it in kok.iter("item"):
        g = lambda t: (it.findtext(t) or "").strip()
        baslik, link = temiz(g("title")), g("link")
        kaynak = temiz(g("source")) or ad
        if "news.google.com" in url and " - " in baslik:
            baslik = baslik.rsplit(" - ", 1)[0]
        if "bing.com" in url:
            q = urllib.parse.parse_qs(urllib.parse.urlparse(link).query)
            link = q.get("url", [link])[0]
            kaynak = temiz(g("{https://www.bing.com/news/search?q=Kırıkkale&format=rss}Source")) or kaynak
            for el in it:
                if el.tag.endswith("Source"):
                    kaynak = temiz(el.text) or kaynak
        ozet = temiz(g("description"))
        if "news.google.com" in url:
            ozet = ""  # Google'ın özeti yalnızca başlık + kaynak listesi
        out.append({"baslik": baslik, "link": link, "kaynak": kaynak,
                    "yayin": tarih_coz(g("pubDate") or g("{http://purl.org/dc/elements/1.1/}date")),
                    "tarih_kaynagi": "besleme (pubDate)", "ozet": ozet[:600], "bulundugu": ad, "tur": tur})
    return out


def resmi_oku(ad, url, tur):
    """Kurum sayfasındaki haber bağlantılarını alır; tarih sayfada bağlantının yanında yazıyorsa ekler."""
    metin, final = fetch(url)
    out, gorulen = [], set()
    for m in re.finditer(r'<a\b[^>]*href="([^"#]+)"[^>]*>(.*?)</a>', metin, re.S | re.I):
        href, yazi = m[1], temiz(m[2])
        if len(yazi) < 25 or len(yazi) > 220:
            continue
        link = urllib.parse.urljoin(final, html.unescape(href))
        if urllib.parse.urlparse(link).netloc != urllib.parse.urlparse(final).netloc or link in gorulen:
            continue
        if not re.search(r"haber|duyuru|/\d{3,}|[a-z]+-[a-z]+-[a-z]+", link, re.I):
            continue
        gorulen.add(link)
        out.append({"baslik": yazi, "link": link, "kaynak": ad, "yayin": None, "tarih_kaynagi": None,
                    "ozet": "", "bulundugu": ad, "tur": tur})
    # Menü bağlantılarını elemek ve tarihi almak için her haberin kendi sayfası açılır;
    # sayfada yayın tarihi yazmayan bağlantı (ör. "İl Sağlık Müdürlüğü" menüsü) listeye girmez.
    with cf.ThreadPoolExecutor(6) as ex:
        list(ex.map(sayfa_ac, out[:25]))
    tarihli = []
    for a in out[:25]:
        d = (tarih_coz(a["baslik"]) or tarih_coz(a.get("sayfa_yayin") or "")
             or tarih_coz(a.pop("_sayfa_ilk_tarih", None) or ""))
        if d:
            a["yayin"] = d
            a["tarih_kaynagi"] = "kurum sayfası (haberin kendi sayfası)"
            tarihli.append(a)
    return tarihli


META_TARIH = [
    r'property="article:published_time"\s+content="([^"]+)"',
    r'content="([^"]+)"\s+property="article:published_time"',
    r'itemprop="datePublished"\s+content="([^"]+)"',
    r'"datePublished"\s*:\s*"([^"]+)"',
    r'name="(?:pubdate|publish-date|date)"\s+content="([^"]+)"',
    r'<time[^>]+datetime="([^"]+)"',
]


def sayfa_ac(a):
    """Haber sayfasını açar: açık yayın tarihi (meta), açıklama ve metnin başı."""
    try:
        metin, final = fetch(a["link"], limit=2_500_000, timeout=20)
    except Exception as e:  # noqa: BLE001
        a["sayfa_hatasi"] = str(e)[:120]
        return a
    a["link"] = final if "news.google.com" not in final else a["link"]
    for p in META_TARIH:
        m = re.search(p, metin, re.I)
        if m and tarih_coz(m[1]):
            a["sayfa_yayin"] = iso(tarih_coz(m[1]))
            break
    if "sayfa_yayin" not in a:
        h1 = re.search(r"<h1\b", metin, re.I)
        bas = temiz(metin[h1.start():h1.start() + 4000]) if h1 else ""
        if tarih_coz(bas):
            a["_sayfa_ilk_tarih"] = bas[:400]
    m = re.search(r'<meta[^>]+(?:property="og:description"|name="description")[^>]+content="([^"]*)"', metin, re.I)
    if m:
        a["sayfa_aciklama"] = temiz(m[1])[:400]
    govde = re.search(r"<article\b.*?</article>", metin, re.S | re.I)
    paragraflar = re.findall(r"<p\b[^>]*>(.*?)</p>", govde[0] if govde else metin, re.S | re.I)
    yazi = " ".join(t for t in (temiz(p) for p in paragraflar) if len(t) > 40)
    if yazi:
        a["sayfa_metni"] = yazi[:1800]
    return a


def anahtar(baslik):
    s = unicodedata.normalize("NFKD", baslik.lower())
    s = "".join(c for c in s if c.isalnum() or c == " ")
    return " ".join(s.split()[:7])


DOLGU = set("için ile olan oldu yeni büyük önemli kırıkkale kırıkkalede keskin keskinde haber haberi açıklama "
            "gerçekleştirildi düzenlendi yapıldı başladı devam".split())


def kelimeler(baslik):
    s = unicodedata.normalize("NFKD", baslik.lower().replace("’", "'"))
    s = "".join(c if c.isalnum() else " " for c in s if not unicodedata.combining(c))
    return {w[:5] for w in s.split() if len(w) >= 4 and w not in DOLGU}


def benzerleri_grupla(liste):
    """Aynı olayı anlatan haberleri (başlığı farklı yazılmış olsa da) tek grupta toplar."""
    gruplar = []
    for a in liste:
        ka, ta = kelimeler(a["baslik"]), a["yayin"]
        for g in gruplar:
            b = g[0]
            kb = kelimeler(b["baslik"])
            ortak = len(ka & kb)
            yakin = not (ta and b["yayin"]) or abs((ta - b["yayin"]).total_seconds()) < 36 * 3600
            if yakin and (anahtar(a["baslik"]) == anahtar(b["baslik"])
                          or (ortak >= 3 and ortak / max(1, len(ka | kb)) >= 0.4)):
                g.append(a)
                break
        else:
            gruplar.append([a])
    return gruplar


def link_anahtar(link):
    u = urllib.parse.urlparse(link or "")
    return (u.netloc.lower().removeprefix("www.") + u.path.rstrip("/")).lower()


BOLGE_SIRASI = ["koprukoy", "keskin", "kirikkale", "ankara", "ic_anadolu", "diger"]
R_KOPRUKOY = re.compile(r"k[öo]pr[üu]k[öo]y|[çc]e[şs]nigir|kapulukaya", re.I)
R_KESKIN = re.compile(r"keskin", re.I)
R_KIRIKKALE = re.compile(r"k[ıi]r[ıi]kkale|yahşihan|delice|sulakyurt|bahşılı|balışeyh|çelebi|karakeçili", re.I)
R_ANKARA = re.compile(r"ankara", re.I)
# Köylüye doğrudan yararı olan konular aynı saat diliminde ve bölgede öne alınır
R_FAYDALI = re.compile(r"son gün|başvuru|kesinti|kesilecek|uyarı|ödeme|destek|hibe|(?<!Bakan )(?<!Mustafa )çiftçi(?!['’]den)|tarım|hayvancılık|köy|"
                       r"yol çalışması|asfalt|\bsu\b|sulama|baraj|\bkar\b|kar yağış|\bdon\b|zirai don|fırtına|sağlık|hastane|okul|tatil|festival|"
                       r"etkinlik|ihale|proje|fidan", re.I)
R_ISTISNA = re.compile(r"son gün|son başvuru|başvuru|kesinti|kesilecek|uyarı|ödeme|destek", re.I)


def bolge_bul(a):
    m = a["baslik"] + " " + (a.get("ozet") or "")[:300]
    if R_KOPRUKOY.search(m):
        return "koprukoy"
    if R_KESKIN.search(m):
        return "keskin"
    if R_KIRIKKALE.search(m):
        return "kirikkale"
    if R_ANKARA.search(m):
        return "ankara"
    if BOLGE.search(m):
        return "ic_anadolu"
    # resmî kurumun (valilik, kaymakamlık...) haberi, yer adı geçmese de o bölgenin sayılır
    return (a.get("kaynak_bolge") if a["tur"] == "resmi" else None) or "diger"


def google_coz(a):
    """news.google.com yönlendirmesinin gerçek haber adresini bulur (Google'ın kendi çözme isteğiyle).
    Bulunursa görev bu haber için ayrıca WebSearch yapmak zorunda kalmaz."""
    try:
        kod = urllib.parse.urlparse(a["link"]).path.rstrip("/").split("/")[-1]
        imza = zaman = None
        for adres in ("https://news.google.com/rss/articles/", "https://news.google.com/articles/"):
            sayfa, son = fetch(adres + kod + "?hl=tr&gl=TR&ceid=TR:tr", limit=600_000, timeout=15)
            imza = re.search(r'data-n-a-sg="([^"]+)"', sayfa)
            zaman = re.search(r'data-n-a-ts="([^"]+)"', sayfa)
            if imza and zaman:
                break
        if not (imza and zaman):
            a["google_cozme_hatasi"] = "imza yok: " + son[:60]
            return a
        istek = [[["Fbv4je", json.dumps(["garturlreq", [["X", "X", ["X", "X"], None, None, 1, 1, "TR:tr", None, 1,
                  None, None, None, None, None, 0, 1], "X", "X", 1, [1, 1, 1], 1, 1, None, 0, 0, None, 0],
                  kod, int(zaman[1]), imza[1]])]]]
        govde = urllib.parse.urlencode({"f.req": json.dumps(istek)}).encode()
        req = urllib.request.Request("https://news.google.com/_/DotsSplashUi/data/batchexecute", data=govde, headers={
            "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"})
        with urllib.request.urlopen(req, timeout=15) as r:
            yanit = r.read(200_000).decode("utf-8", "replace")
        url = json.loads(json.loads(yanit.split("\n\n")[1])[0][2])[1]
        if url.startswith("http") and "news.google.com" not in url:
            a["google_link"] = a["link"]
            a["link"] = url
    except Exception as e:  # noqa: BLE001
        a["google_cozme_hatasi"] = str(e)[:80]
    return a


def sitedekiler():
    """data/duyurular.json'daki haberlerin link ve başlık anahtarları (zaten sitede olanı tekrar önermemek için).
    data/haber-onay.json'da yönetici onayı bekleyen haberler de sayılır: aynı haber ikinci kez önerilmez."""
    d = []
    for ad in ("duyurular.json", "haber-onay.json"):
        try:
            d += [x for x in json.load(open(os.path.join(KOK, "data", ad), encoding="utf-8")) if isinstance(x, dict)]
        except Exception:  # noqa: BLE001
            pass
    return ({link_anahtar(x["link"]) for x in d if x.get("link")},
            {anahtar(x.get("baslik") or "") for x in d if x.get("baslik")})


def islenmisler():
    """Görevin önceki günlerde incelediği haberler (haber-islenmis dalı; araclar/haber-islenmis.py yazar)."""
    if not ISLENMIS or not os.path.exists(ISLENMIS):
        return {}
    try:
        return {link_anahtar(x["link"]): x for x in json.load(open(ISLENMIS, encoding="utf-8")).get("kayitlar", [])}
    except Exception:  # noqa: BLE001
        return {}


def main():
    durum, adaylar = [], []

    def oku(k):
        ad, url, tur, bolge = k
        try:
            liste = rss_oku(ad, url, tur) if tur != "resmi" else resmi_oku(ad, url, tur)
            for x in liste:
                x["kaynak_bolge"] = bolge
            return k, liste, None
        except Exception as e:  # noqa: BLE001
            return k, [], f"{type(e).__name__}: {str(e)[:120]}"

    with cf.ThreadPoolExecutor(8) as ex:
        for (ad, url, tur, _), liste, hata in ex.map(oku, KAYNAKLAR):
            durum.append({"kaynak": ad, "adres": url, "tur": tur,
                          "durum": "hata" if hata else "çalıştı", "haber_sayisi": len(liste),
                          **({"hata": hata} if hata else {})})
            adaylar += liste

    sinir = NOW - timedelta(hours=GERI_SAAT)
    site_link, site_baslik = sitedekiler()
    islenmis = islenmisler()
    say = {"toplanan": len(adaylar), "sitede_var": 0, "daha_once_incelendi": 0, "tekrar_birlesti": 0,
           "google_cozuldu": 0, "google_cozulemedi": 0}

    # 1) Eleme: tarihsiz, eski, ilgisiz, sitede olan, daha önce incelenen
    temiz_liste = []
    for a in adaylar:
        if not a["baslik"] or not a["link"]:
            continue
        if a["tur"] != "resmi" and not a["yayin"]:
            continue
        if a["yayin"] and a["yayin"] < sinir:
            continue
        ilgili = bool(ILGILI.search(a["baslik"] + " " + a["ozet"])) or a["tur"] == "resmi" \
            or bool(BOLGE.search(a["baslik"])) or (a["tur"] == "genisletme")
        if not ilgili:
            continue
        if link_anahtar(a["link"]) in site_link or anahtar(a["baslik"]) in site_baslik:
            say["sitede_var"] += 1
            continue
        if link_anahtar(a["link"]) in islenmis:
            say["daha_once_incelendi"] += 1
            continue
        a["haber_degeri_dusuk"] = haber_degeri_dusuk(a["baslik"])
        a["elenebilir"] = bool(ELE.search(a["baslik"])) or a["haber_degeri_dusuk"]
        a["bolge"] = bolge_bul(a)
        temiz_liste.append(a)

    # 2) Aynı haber birden çok yerden geldiyse tek kayıt: doğrudan (Google olmayan) adres tercih edilir,
    #    diğer kaynaklar "ayni_baslik_diger_kaynaklar"a yazılır (iki kaynak kuralı için).
    gruplar = benzerleri_grupla(temiz_liste)
    secilen = []
    for grup in gruplar:
        grup.sort(key=lambda x: ("news.google.com" in x["link"], x["tur"] not in ("rss", "resmi")))
        ana = grup[0]
        ana["ayni_baslik_diger_kaynaklar"] = sorted({x["kaynak"] for x in grup[1:]} - {ana["kaynak"]})
        # Görev ikinci kaynağın gerçekten aynı olayı anlattığını başlığından görebilsin
        ana["benzer_haberler"] = [{"kaynak": x["kaynak"], "baslik": x["baslik"], "link": x["link"]}
                                  for x in grup[1:] if x["kaynak"] != ana["kaynak"]][:4]
        say["tekrar_birlesti"] += len(grup) - 1
        secilen.append(ana)

    # 3) Kalan Google yönlendirmelerinin gerçek adresini çöz (önce en yeni ve en yakın bölge)
    def sira(a):
        saat = (NOW - a["yayin"]).total_seconds() / 3600 if a["yayin"] else 999
        dilim = 0 if saat <= 24 else 1 if saat <= 48 else 2
        faydali = bool(R_FAYDALI.search(a["baslik"]))
        return (a["elenebilir"], dilim, BOLGE_SIRASI.index(a["bolge"]), not faydali, saat)

    secilen.sort(key=sira)
    coz = [a for a in secilen if "news.google.com" in a["link"] and not a["elenebilir"]
           and a["bolge"] != "diger"][:GOOGLE_COZ]
    with cf.ThreadPoolExecutor(6) as ex:
        list(ex.map(google_coz, coz))
    for a in coz:
        if "news.google.com" in a["link"]:
            say["google_cozulemedi"] += 1
        else:
            say["google_cozuldu"] += 1
            if link_anahtar(a["link"]) in site_link or link_anahtar(a["link"]) in islenmis:
                a["_at"] = True
    secilen = [a for a in secilen if not a.pop("_at", False)]

    # 4) Öncelikli liste: Serhat'ın kuralları (son 24 saat → 48 saat; Köprüköy → Keskin → Kırıkkale → Ankara → İç Anadolu).
    #    48-96 saat yalnızca "son gün / kesinti / uyarı" içeren duyurular için (görevin tek istisnası), en sona.
    for a in secilen:
        a["saat_once"] = round((NOW - a["yayin"]).total_seconds() / 3600, 1) if a["yayin"] else None
    oncelikli = []
    for a in secilen:
        if a["elenebilir"] or a["bolge"] == "diger" or a["saat_once"] is None:
            continue
        if a["saat_once"] <= 48 or R_ISTISNA.search(a["baslik"]):
            a["dilim"] = "24 saat" if a["saat_once"] <= 24 else "48 saat" if a["saat_once"] <= 48 else "istisna (48-96 saat)"
            oncelikli.append(a)
    oncelikli = oncelikli[:ONCELIKLI_SAYI]

    # Sayfası açılacaklar: önce öncelikliler, sonra diğer en yeni haberler (Google yönlendirmeleri hariç)
    acilacak = [a for a in oncelikli if "news.google.com" not in a["link"]]
    acilacak += [a for a in secilen if a not in acilacak and "news.google.com" not in a["link"]
                 and not a["elenebilir"]][:max(0, MAKS_METIN - len(acilacak))]
    with cf.ThreadPoolExecutor(8) as ex:
        list(ex.map(sayfa_ac, acilacak))

    secilen = secilen[:250]
    for a in {id(x): x for x in secilen + oncelikli}.values():
        a.pop("_sayfa_ilk_tarih", None)
        a.pop("kaynak_bolge", None)
        if isinstance(a["yayin"], datetime):
            a["yayin"] = iso(a["yayin"])
    oncelikli_linkler = [a["link"] for a in oncelikli]
    # Hafta sonu haber girilmez (Serhat, 6 Aralık 2026: "haftasonu haber girmeyelim"). İstanbul saatine göre
    # cumartesi ve pazar öncelikli liste boş yazılır; görev README'deki kurala göre o gün hiç haber eklemez.
    hafta_sonu = NOW.astimezone(TR).weekday() >= 5
    if hafta_sonu:
        oncelikli, oncelikli_linkler = [], []

    json.dump({"olusturuldu": iso(NOW), "geri_saat": GERI_SAAT,
               "aciklama": "Haber görevinin aday listesi (araclar/haber-tara.py, kaynaklar data/haber-kaynaklari.json). "
                           "Yayın tarihleri beslemenin ya da haber sayfasının kendi yazdığı tarihtir; tahmin değildir. "
                           "Görev ÖNCE 'oncelikli' listesine bakar; sitede olan ve daha önce incelenen haberler zaten çıkarıldı.",
               "hafta_sonu": hafta_sonu,
               "hafta_sonu_notu": ("Bugün hafta sonu (İstanbul saati): haber EKLENMEZ, WebSearch yapılmaz; görev yalnız sayfaları "
                                   "yeniden üretir (Serhat, 6 Aralık 2026)." if hafta_sonu else ""),
               "istatistik": say,
               "oncelikli": oncelikli,
               "kaynak_durumu": durum,
               "adaylar": [a for a in secilen if a["link"] not in oncelikli_linkler]},
              open(CIKTI, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    ok = sum(1 for d in durum if d["durum"] == "çalıştı")
    print(f"{ok}/{len(durum)} kaynak çalıştı, {len(oncelikli)} öncelikli, {len(secilen)} aday, "
          f"{len(acilacak)} sayfa açıldı -> {CIKTI}")
    print("  " + json.dumps(say, ensure_ascii=False))
    for d in durum:
        print(f"  {d['durum']:8} {d['haber_sayisi']:3}  {d['kaynak']}  {d.get('hata', '')}")
    for a in oncelikli:
        print(f"  * [{a['dilim']}/{a['bolge']}] {a['baslik'][:70]} · {a['kaynak']}")


if __name__ == "__main__":
    main()
