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

Bilgisayarda denemek:  python3 araclar/haber-tara.py  (çıktı: haber-adaylari.json)
"""
import concurrent.futures as cf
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


def gn(q):
    return ("https://news.google.com/rss/search?q=" + urllib.parse.quote(q)
            + "&hl=tr&gl=TR&ceid=TR:tr")


def bing(q):
    return "https://www.bing.com/news/search?format=rss&q=" + urllib.parse.quote(q)


# (ad, adres, tür) — tür: "arama" (Google/Bing), "rss" (yerel gazete), "resmi" (kurum sayfası)
KAYNAKLAR = [
    ("Google Haberler: Köprüköy", gn('Köprüköy Keskin when:4d'), "arama"),
    ("Google Haberler: Çeşnigir/Kapulukaya", gn('Çeşnigir OR Kapulukaya when:4d'), "arama"),
    ("Google Haberler: Keskin", gn('Keskin Kırıkkale when:4d'), "arama"),
    ("Google Haberler: Kırıkkale", gn('Kırıkkale when:2d'), "arama"),
    ("Google Haberler: Kırıkkale duyuru", gn('Kırıkkale (duyuru OR kesinti OR başvuru OR "son gün") when:4d'), "arama"),
    ("Google Haberler: Kırıkkale tarım", gn('Kırıkkale (çiftçi OR tarım OR hayvancılık OR destek) when:4d'), "arama"),
    ("Google Haberler: Kırıkkale Valiliği", gn('"Kırıkkale Valiliği" OR "Vali Sarıibrahim" when:4d'), "arama"),
    ("Google Haberler: Ankara köy/tarım", gn('Ankara (çiftçi OR köy OR tarım OR hayvancılık) when:2d'), "arama"),
    ("Google Haberler: İç Anadolu hava", gn('"İç Anadolu" (kar OR don OR uyarı OR fırtına) when:2d'), "arama"),
    ("Bing Haberler: Kırıkkale", bing("Kırıkkale"), "arama"),
    ("Bing Haberler: Keskin", bing("Keskin Kırıkkale"), "arama"),
    ("İl Gazetesi", "https://www.ilgazetesi.com.tr/rss", "rss"),
    ("Haber 71", "https://www.haber71.net/rss", "rss"),
    ("Haber 71", "https://www.haber71.net/feed/", "rss"),
    ("Gazete Kale", "https://www.gazetekale.com/rss", "rss"),
    ("Haberkale", "https://www.haberkale.com/rss", "rss"),
    ("Yeni Gün", "https://www.yenigungazetesi.com.tr/rss", "rss"),
    ("Kırıkkale Haber", "https://www.kirikkalehaber.com.tr/rss", "rss"),
    ("Kale Haber", "https://www.kalehaber.net/rss", "rss"),
    ("Kırıkkale Valiliği", "https://www.kirikkale.gov.tr/haberler", "resmi"),
    ("Kırıkkale Valiliği", "https://www.kirikkale.gov.tr/duyurular", "resmi"),
    ("Keskin Kaymakamlığı", "https://www.keskin.gov.tr/haberler", "resmi"),
    ("Keskin Kaymakamlığı", "https://www.keskin.gov.tr/duyurular", "resmi"),
    ("Keskin Belediyesi", "https://www.keskin.bel.tr/", "resmi"),
    ("Kırıkkale Belediyesi", "https://www.kirikkale.bel.tr/", "resmi"),
    ("Kırıkkale İl Milli Eğitim", "https://kirikkale.meb.gov.tr/", "resmi"),
    ("Kırıkkale İl Tarım ve Orman", "https://kirikkale.tarimorman.gov.tr/Haberler", "resmi"),
    ("Kırıkkale İl Sağlık", "https://kirikkaleism.saglik.gov.tr/", "resmi"),
]

ILGILI = re.compile(r"k[ıi]r[ıi]kkale|keskin|k[öo]pr[üu]k[öo]y|[çc]e[şs]nigir|kapulukaya", re.I)
ELE = re.compile(r"vefat|eczane|namaz vakit|ezan|burç|kaza|yaralı|yaralandı|hayatını kaybetti|"
                 r"cinayet|gözaltı|tutuklandı|operasyon|dolandırıc|yandı|alev|yangın|çarpış|devril|kaçtı|"
                 r"altın piyasası|altın fiyat|saatlik hava|günlük hava", re.I)
BOLGE = re.compile(r"ankara|iç anadolu|kırşehir|yozgat|çorum|çankırı|kayseri|nevşehir|aksaray|niğde|"
                   r"sivas|konya|karaman|eskişehir", re.I)
AYLAR = {"ocak": 1, "şubat": 2, "mart": 3, "nisan": 4, "mayıs": 5, "haziran": 6, "temmuz": 7,
         "ağustos": 8, "eylül": 9, "ekim": 10, "kasım": 11, "aralık": 12,
         "oca": 1, "şub": 2, "mar": 3, "nis": 4, "may": 5, "haz": 6, "tem": 7, "ağu": 8, "eyl": 9,
         "eki": 10, "kas": 11, "ara": 12}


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


def main():
    durum, adaylar = [], []

    def oku(k):
        ad, url, tur = k
        try:
            liste = rss_oku(ad, url, tur) if tur != "resmi" else resmi_oku(ad, url, tur)
            return k, liste, None
        except Exception as e:  # noqa: BLE001
            return k, [], f"{type(e).__name__}: {str(e)[:120]}"

    with cf.ThreadPoolExecutor(8) as ex:
        for (ad, url, tur), liste, hata in ex.map(oku, KAYNAKLAR):
            durum.append({"kaynak": ad, "adres": url, "tur": tur,
                          "durum": "hata" if hata else "çalıştı", "haber_sayisi": len(liste),
                          **({"hata": hata} if hata else {})})
            adaylar += liste

    sinir = NOW - timedelta(hours=GERI_SAAT)
    secilen, gorulen = [], {}
    for a in adaylar:
        if not a["baslik"] or not a["link"]:
            continue
        if a["tur"] != "resmi" and not a["yayin"]:
            continue
        if a["yayin"] and a["yayin"] < sinir:
            continue
        ilgili = bool(ILGILI.search(a["baslik"] + " " + a["ozet"])) or a["tur"] == "resmi" \
            or bool(BOLGE.search(a["baslik"]))
        if not ilgili:
            continue
        a["elenebilir"] = bool(ELE.search(a["baslik"]))
        k = anahtar(a["baslik"])
        if a["link"] in {x["link"] for x in secilen}:
            continue
        gorulen.setdefault(k, []).append(a)
        secilen.append(a)

    # Aynı başlık birden çok kaynakta geçiyorsa birbirine bağla (2 kaynak kuralı için ipucu)
    for a in secilen:
        diger = {x["kaynak"] for x in gorulen[anahtar(a["baslik"])] if x is not a}
        a["ayni_baslik_diger_kaynaklar"] = sorted(diger - {a["kaynak"]})

    secilen.sort(key=lambda a: a["yayin"] or datetime(1970, 1, 1, tzinfo=timezone.utc), reverse=True)

    # Sayfası açılacaklar: Google yönlendirmeleri hariç, elenmeyecek, en yeni MAKS_METIN haber
    acilacak = [a for a in secilen if "news.google.com" not in a["link"] and not a["elenebilir"]][:MAKS_METIN]
    with cf.ThreadPoolExecutor(8) as ex:
        list(ex.map(sayfa_ac, acilacak))

    secilen = secilen[:250]
    for a in secilen:
        a.pop("_sayfa_ilk_tarih", None)
        a["yayin"] = iso(a["yayin"])
        a["saat_once"] = (round((NOW - datetime.fromisoformat(a["yayin"])).total_seconds() / 3600, 1)
                          if a["yayin"] else None)

    json.dump({"olusturuldu": iso(NOW), "geri_saat": GERI_SAAT,
               "aciklama": "Gece haber görevinin aday listesi (araclar/haber-tara.py). Yayın tarihleri "
                           "beslemenin ya da haber sayfasının kendi yazdığı tarihtir; tahmin değildir.",
               "kaynak_durumu": durum, "adaylar": secilen},
              open(CIKTI, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    ok = sum(1 for d in durum if d["durum"] == "çalıştı")
    print(f"{ok}/{len(durum)} kaynak çalıştı, {len(secilen)} aday, {len(acilacak)} sayfa açıldı -> {CIKTI}")
    for d in durum:
        print(f"  {d['durum']:8} {d['haber_sayisi']:3}  {d['kaynak']}  {d.get('hata', '')}")


if __name__ == "__main__":
    main()
