"""Fotoğrafların telefon için küçük kopyalarını üretir:

  images/kucuk/…        aynı adla, en uzun kenar 800 piksel: kartlar ve sayfa genişliğindeki fotoğraflar
  images/kucuk/mini/…   aynı adla, en uzun kenar 400 piksel: ızgaradaki küçük kareler (fotoğraf ızgarası, ana sayfa şeridi,
                        arama sonuçları, ilanların ek fotoğrafları, harita önizlemesi)

Site, listelerde ve kartlarda (duyurular, fotoğraflar, market, esnaf rehberi, gezilecek yerler) bu kopyaları gösterir;
fotoğrafa dokununca büyük hâli açılır. Kopya henüz yoksa site kendiliğinden bir büyüğünü gösterir (app.js: kSrc, kSet, kMini).
Mini kopyalar kucuk/ klasörünün içinde durur: GitHub'daki görevler (kucuk-fotolar.yml, haber-fotolari.yml) images/kucuk
klasörünü yayınladığı için ayrıca ayar gerekmez. Instagram görselleri (images/instagram/) sitede gösterilmediği için mini kopyası üretilmez.

Yalnız eksik kopyaları üretir; tekrar tekrar çalıştırmak güvenlidir. Var olan bir fotoğrafı aynı adla değiştirdiyseniz
hepsini yeniden üretin:

    python3 araclar/kucuk-fotolar.py            # eksikler
    python3 araclar/kucuk-fotolar.py --hepsi    # hepsi

Panelden yeni fotoğraf yüklenince GitHub'daki "Küçük fotoğraflar" görevi bunu kendiliğinden çalıştırır."""
import os
import sys
from PIL import Image, ImageOps

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RESIM = os.path.join(KOK, 'images')
HEDEF = os.path.join(RESIM, 'kucuk')
MINI = os.path.join(HEDEF, 'mini')
UZUN = 800
MINI_UZUN = 400
MINI_YOK = ('instagram',)   # sitede gösterilmeyen klasörler: mini kopya üretilmez
HEPSI = '--hepsi' in sys.argv

yeni = 0
yeni_mini = 0
for klasor, alt, dosyalar in os.walk(RESIM):
    if os.path.abspath(klasor).startswith(os.path.abspath(HEDEF)):
        continue
    for ad in dosyalar:
        if not ad.lower().endswith(('.jpg', '.jpeg')):
            continue
        kaynak = os.path.join(klasor, ad)
        yol = os.path.relpath(kaynak, RESIM)
        hedef = os.path.join(HEDEF, yol)
        mini = os.path.join(MINI, yol)
        kucuk_gerek = HEPSI or not os.path.exists(hedef)
        mini_gerek = yol.replace(os.sep, '/').split('/')[0] not in MINI_YOK and (HEPSI or not os.path.exists(mini))
        if not kucuk_gerek and not mini_gerek:
            continue
        try:
            im = ImageOps.exif_transpose(Image.open(kaynak)).convert('RGB')
        except Exception as e:  # bozuk dosya: atla, büyük hâli gösterilir
            print('atlandı:', kaynak, e, file=sys.stderr)
            continue
        if kucuk_gerek:
            k = im.copy()
            k.thumbnail((UZUN, UZUN), Image.LANCZOS)
            os.makedirs(os.path.dirname(hedef), exist_ok=True)
            k.save(hedef, 'JPEG', quality=74, optimize=True, progressive=True)
            yeni += 1
        if mini_gerek:
            m = im.copy()
            m.thumbnail((MINI_UZUN, MINI_UZUN), Image.LANCZOS)
            os.makedirs(os.path.dirname(mini), exist_ok=True)
            m.save(mini, 'JPEG', quality=72, optimize=True, progressive=True)
            yeni_mini += 1
print(yeni, 'küçük fotoğraf,', yeni_mini, 'mini fotoğraf üretildi')
