# Yazı tipleri

Site üç yazı tipi kullanır; üçü de SIL Open Font License (OFL) ile serbestçe dağıtılabilir (lisans metinleri bu klasörde).

- `merriweather-700-tr.woff2`: Merriweather, kalın (başlıklar)
- `sourcesans3-tr.woff2`: Source Sans 3, 400-700 arası (yazılar)
- `rakkas-tr.woff2`: Rakkas (Zeynep Akay), yalnız Tarihimiz sayfasının başlıkları; yalnız o sayfada iner (12 KB).
  Özgün dosyada İ harfi yoktu, I ile i'nin noktasından eklendi; dosyanın içindeki ad "CD Rakkas"

Eskiden Google Fonts'tan iniyordu (4 dosya, 258 KB, iki ayrı sunucuya bağlantı). Şimdi sitenin kendi içinde ve
yalnız Türkçe/İngilizce harfleri taşıyan küçük kopyalar (2 dosya, 65 KB). Başka bir alfabeden harf yazılırsa
telefonun kendi yazı tipiyle görünür.

Lisans gereği (değiştirilmiş kopya özgün adı taşıyamaz) dosyaların içindeki ad "CD Serif" ve "CD Sans" yapıldı;
site.css içinde yine `Merriweather` ve `Source Sans 3` takma adlarıyla çağrılır.

Yeniden üretmek gerekirse: Google Fonts deposundaki özgün dosyalardan (`ofl/merriweather`, `ofl/sourcesans3`)
`fonttools` ile: Merriweather `wght=700, wdth=100, opsz=18` sabitlenir, Source Sans 3 `wght=400:700` aralığında bırakılır;
ikisi de U+0020-007E, U+00A0-00FF, Türkçe harfler (Ğ ğ İ ı Ş ş) ve yaygın noktalama (– — ‘ ’ “ ” • … ‹ › € ₺ ™ −) ile sınırlanır.
