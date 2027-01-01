# Çeşnigir-Der web sitesi

Köprüköy Çeşnigir Kültür Sosyal Yardımlaşma ve Dayanışma Derneği'nin sitesi.
Adres: https://cesnigirder.org/ (alan adı GoDaddy'den; eski https://sguven.github.io/cesnigir-der/ adresi buraya yönlenir)

Sade, telefon öncelikli bir statik site. Alan adı ayarı kökteki `CNAME` dosyasında. GitHub Pages ile yayınlanır; sunucu yok.
Tek veritabanı Sizden Gelenler (forum) ve yorumlar içindir: Supabase'de durur (aşağıda).

## Tasarım

Ana adreste Tasarım 3 yayında (klasik dernek sitesi, üstte menü, ayrı sayfalar): `index.html`, `site.css`, `app.js`.

Denenen diğer iki tasarım `arsiv/` klasöründe saklanıyor (`arsiv/site1/`, `arsiv/site2/`); siteden bağlantı verilmez.
Eski `site3/` adresi ana adrese yönlendirir, daha önce paylaşılan bağlantılar çalışmaya devam eder.

## İçerik nasıl değişir?

**Yönetim paneli:** https://cesnigirder.org/yonetim/

- Panel 7 sekmedir (31 Aralık 2026) ve yalnız yöneticinin değiştirebildiği şeyleri gösterir. Tarihimiz, Gezilecek Yerler ve ana sayfa panelde yoktur:
  **Masa** (Özet, Bildirim, Ziyaretçi) · **Gelen** (Onay, Mesajlar) · **İçerik** (Duyurular, Takvim, Fotoğraflar, Videolar, Esnaf, Sizden Gelenler) ·
  **Üyeler** (Üye listesi, Duyurular, Aidat, Oylama, Köy rehberi) · **Oyun Odası** (Oyna, Sohbet, Masalar, Oynayanlar) · **Dernek** (Bilgiler, Kurullar, Kasa) · **Arşiv**.
- İçerik'te her kaydın yanında **Düzenle** / **Sil**, bölümün başında **Yeni … ekle** düğmesi vardır. Onay bekleyen her şey Gelen > Onay'da toplanır.
- Geçmiş etkinlikler sitede görünmez; panelde İçerik > Takvim'in sonunda listelenir.
- Değişiklikler doğrudan bu depodaki `data/` dosyalarına kaydedilir ve sayfada hemen görünür; ziyaretçilere 1-2 dakika içinde yansır.
- Telefondan yüklenen fotoğraflar otomatik küçültülür (en fazla 1600 piksel, 250 KB altı) ve `images/yuklenen/` klasörüne gider.
- Kod: `yonetim/index.html` (iskelet), `yonetim/sekmeler.js` (sekme listesi ve panelin kendi sayfaları; `app.js` `route()` önce buraya sorar), `yonetim/duzen.js`, `yonetim/duzen.css`. `app.js`, `window.CD_EDIT` varsa düzenleme düğmelerinin
  yerlerini işaretler (`data-ek`, `data-ed`); ziyaretçi sitesinde bu işaretler hiç yazılmaz.

**Yedek:** Pages CMS (https://app.pagescms.org) aynı dosyaları düzenleyebilir. Ayarı `.pages.yml` içinde.

## Panel için giriş

Panel bir GitHub erişim anahtarıyla çalışır. Anahtar yöneticiye **giriş bağlantısı** olarak verilir:

    https://cesnigirder.org/yonetim/?k=ANAHTAR

Bağlantıya dokunan doğrudan girer. Anahtar adres çubuğunda durduğu için bu sayfa ana ekrana ya da yer imlerine eklenince anahtar da onunla gider;
tarayıcı belleği silinse bile bir daha sorulmaz. (Eskiden anahtar yalnız tarayıcı belleğinde duruyordu. iPhone Safari bu belleği bir hafta
girilmeyen sitelerde, gizli sekmede ve WhatsApp/Facebook içinden açılan tarayıcıda kapanınca siliyordu: anahtarın her girişte yeniden
istenmesinin sebebi buydu.) Panelin en altından başka yöneticiye bağlantı verilebilir ya da çıkış yapılabilir.

Birden fazla yönetici için her kişiye ayrı bağlantı verin; sonuna adını ekleyin: `…/yonetim/?k=ANAHTAR&ad=Sedat`.
Ad, GitHub'daki değişiklik kaydına yazılır ("Panel (Sedat): duyuru eklendi"). En iyisi her kişiye ayrı anahtar oluşturmaktır
(GitHub'da anahtarın adına kişinin adını yazın): biri bırakınca yalnız onun anahtarı silinir, diğerleri çalışmaya devam eder.

Anahtar oluşturmak:

1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token
2. Expiration: en uzun süreyi seçin (süresi dolunca panel "süresi dolmuş" der, yeni bağlantı gerekir)
3. Repository access: **Only select repositories** → `sguven/cesnigir-der`
4. Permissions → Repository permissions → **Contents: Read and write** (başka izin gerekmez)

Bağlantı anahtarı taşır: yalnızca yöneticiye gönderin. Telefon kaybolursa ya da bağlantı başkasına gittiyse GitHub'dan anahtarı silmeniz yeterli;
panel sayfası adres çubuğundaki anahtarı başka sitelere göndermez (`referrer` kapalı).

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html`, `site.css`, `app.js` | Site |
| `en.js` | Tarihimiz ve Gezilecek Yerler'in İngilizce hâli (sayfa başındaki Türkçe/English düğmesi; yalnız English seçilince iner). Türkçe metin değişince buradaki karşılığı da güncellenmeli |
| `style.css`, `ortak.js` | Site ve panelin ortak görünümü ve yardımcıları |
| `yonetim/` | Yönetim paneli (sitenin düzenleme modu) |
| `data/duyurular.json` | Duyurular, vefat/düğün ilanları, haberler ve "Tarihten" yazıları (sitede dosyadaki sırayla görünür: en son eklenen en üstte). Tarihten yazılarında `olay_tarihi` kartta yayın tarihinin yerine gösterilir; `fotolar` ek fotoğraflardır (`ust: true` olan kapağın altında çıkar) |
| `data/haber-onay.json` | Haber görevinin kesin karar veremediği, yönetici onayı bekleyen bölge haberleri (site okumaz; panelde "Onay bekleyen bölge haberleri"); bkz. "Bölge haberleri" |
| `data/haber-kaynaklari.json` | Bölge haberleri taramasının sabit kaynak listesi (yerel gazetelerin RSS adresleri, resmî kurumlar, kaçırmama aramaları); bkz. "Bölge haberleri" |
| `data/etkinlikler.json` | Takvimdeki köy etkinlikleri |
| `data/resmi-gunler.json` | Resmî bayramlar ve dinî günler (2026-2027) |
| `data/galeri.json` | Fotoğraflar |
| `data/pazar.json` | Pazar ve yardımlaşma ilanları |
| `data/rehber.json` | Esnaf Rehberi: işletme kartları |
| `data/videolar.json` | Videolar (Fotoğraflar sayfasındaki "Videolar" sekmesi ve ana sayfadaki "Videolardan"). Video siteye yüklenmez, YouTube ya da Instagram/Facebook bağlantısı yazılır; YouTube'da yalnız küçük resim iner, oynatıcı dokununca açılır |
| `data/dernek.json` | Hakkımızda, başkan, yönetim ve denetim kurulu, iletişim, kasa durumu |
| `araclar/supabase-meydan.sql` | Sizden Gelenler, yorumlar, Market ve Esnaf Rehberi istekleri veritabanı (Supabase) kurulumu |
| `araclar/supabase-video.sql` | Ziyaretçilerin video göndermesi (video_istekleri tablosu): bir kez SQL Editor'da çalıştırılır; kurulmadıkça "Video gönderin" düğmesi görünmez |

## Sitede arama

Başlıktaki **Ara** düğmesi `#/ara` sayfasını açar (`#/ara/köprü` gibi bağlantı da paylaşılabilir). Arama telefonun içinde yapılır, sunucu yoktur:
duyurular, yaklaşan etkinlikler ve takvimdeki özel günler, fotoğraf ve video başlıkları, Market, Esnaf Rehberi (data/*.json), Hakkımızda (kurullardaki kişiler adı ve unvanıyla, telefon yok; tanıtım, adres), Sizden Gelenler'in yayındaki yazıları
(data/sizden.json, yalnız arama açılınca iner), Tarihimiz ve Gezilecek Yerler metni (sık sorulan sorular dahil). Büyük-küçük harf ve ı/i, ş/s, ğ/g, ç/c, ö/o, ü/u farkı önemsizdir.
Üyelere özel duyurular ve onay bekleyen gönderiler bu dosyalarda olmadığı için aramada hiç çıkmaz. Kod: app.js `araKayitlar` (yeni bölüm eklenince buraya bir grup eklenir).

## Sizden Gelenler (forum)

Sitedeki **Sizden Gelenler** sayfasında (`#/meydan`, yazı sayfası `#/konu/12`) ziyaretçiler adını ve soyadını yazarak yazı paylaşır,
birbirlerinin yazısına cevap yazar. Konular: Genel Sohbet, Hatıralar, Köyümüzün Büyükleri, Gurbettekiler, Soru-Cevap.
"Köyümüzün Büyükleri" köyün yaşayan ve rahmetli büyüklerini, köye emeği geçenleri, bilinmesi gereken kişi ve olayları toplar (arşiv);
`#/meydan/buyuklerimiz` yazı formunu bu konu seçili ve ne yazılacağını anlatan kısa bilgiyle açar.

- **Her yazı ve cevap önce onaya düşer.** Yönetim panelinde Gelen > Onay sekmesinde çıkar
  (cevaplar ayrıca kendi yazısının sayfasında); "Gelen" sekmesinde kırmızı sayı görünür. **Onayla, yayınla** ya da **Sil**.
  Yayındaki yazılarda **En üste sabitle** ve **Yazıyı sil**, cevaplarda **Cevabı sil** düğmesi vardır.
- Yazılar Supabase'de durur: proje `cesnigir-der` (https://supabase.com/dashboard/project/hdztvyindbhhpveukvox), ücretsiz plan.
  Ücretsiz planda proje 7 gün hiç kullanılmazsa duraklatılır; panelden tek tıkla açılır, yazılar silinmez.
- Veritabanı kurulumu ve kuralları: `araclar/supabase-meydan.sql` (Supabase → SQL Editor'de çalıştırılır; tekrar çalıştırmak zararsızdır).
  Ziyaretçi yalnız yayındakileri okur ve yalnız "bekliyor" olarak yazabilir. Onay, silme ve sabitleme için panel yöneticinin GitHub giriş
  anahtarını veritabanına gönderir; veritabanı GitHub'a bu anahtarın siteye yazma izni olup olmadığını sorar. Anahtar saklanmaz.
- **Fotoğraf:** yazıya ve cevaba en çok 4 fotoğraf eklenebilir. Fotoğraf telefonda küçültülür (uzun kenar 1600, JPEG), Supabase deposundaki
  herkese açık `meydan` kovasına yüklenir; tabloda yalnız dosya yolu durur (`fotolar` sütunu). Onay bekleyenler kutusunda fotoğraflar da görünür.
  Yazı silinince dosyası depoda kalır (sitede görünmez); yer açmak gerekirse Supabase → Storage → meydan'dan elle silinir (ücretsiz plan 1 GB).
  Kurulum çalıştırılmadıysa (sütun yoksa) site fotoğraf düğmesini gizler, bölüm fotoğrafsız çalışır.
- Sitedeki bağlantı bilgisi (herkese açık "publishable" anahtar) `ortak.js` içinde `MEYDAN`. Supabase'in **secret** anahtarı hiçbir yere yazılmaz.
- Paylaşılan bağlantı `https://cesnigirder.org/?m=12` yazının sayfasını açar.
- Kod: `app.js` (Sizden Gelenler bölümü), panel tarafı `yonetim/duzen.js` (Sizden Gelenler: onay).

## Yorumlar (haberler, etkinlikler, fotoğraflar)

Her duyurunun/haberin, etkinliğin ve fotoğrafın sayfasının altında yorum bölümü vardır; ziyaretçi adını ve soyadını yazarak yorum bırakır.
Vefat ilanlarında bölümün adı **Başsağlığı dilekleri**, düğün ve nişanda **Tebrik ve dilekler**dir.

- Fotoğrafların kendi sayfası var: `#/foto/<dosya adı>` (örnek `#/foto/galeri-01`). Galeride fotoğrafı büyütünce üstteki **Yorumlar** düğmesi oraya götürür.
- Yorumu olan haber kartlarında, etkinliklerde ve galeri fotoğraflarında küçük bir yorum sayısı görünür.
- Yorumlar da önce onaya düşer. Panelde "Gelen" sekmesinde kırmızı sayı çıkar; Gelen > Onay'daki "Onay bekleyenler"
  kutusunda Sizden Gelenler yazıları, cevaplar ve bütün yorumlar birlikte listelenir (her kaydın kendi sayfasında da o kayda gelenler görünür).
- Yorumlar `yorumlar` tablosunda; kaydın kimliğiyle (duyuru ve etkinlikte adresindeki kimlik, fotoğrafta dosya adı) bağlanır.
  Bir duyurunun başlığı ya da tarihi değişirse adresi de değişir; eski yorumları o kayıtta görünmez olur (silinmez).

## Market: ziyaretçinin ilan isteği

Market sayfasındaki **İlan ver** düğmesiyle ziyaretçi kendi ilanını gönderir: tür, başlık, fiyat, açıklama, en çok 4 fotoğraf, adı ve telefonu.

- İstek önce onaya düşer (Supabase, `pazar_istekleri` tablosu). Ziyaretçiler bu tabloyu okuyamaz; telefonlar onaydan önce yalnız yöneticiye görünür.
- Panelde "Gelen" sekmesindeki sayıya eklenir; Gelen > Onay'daki
  "Onay bekleyenler" kutusunda **Onayla, yayınla** / **Sil** ile görünür.
- Onaylanınca panel fotoğrafları `images/yuklenen/` klasörüne aktarır, ilanı öteki ilanlar gibi `data/pazar.json`'a yazar (ilk fotoğraf kapak,
  kalanı `fotolar`; ilanın sayfasında küçük kareler olarak çıkar), paylaşım sayfasını üretir ve isteği veritabanından siler.
  Yayınlanan ilan sıradan bir ilandır: **Düzenle** / **Sil** ile değiştirilir.
- Kurulum `araclar/supabase-meydan.sql` içinde. Dosya Supabase'de çalıştırılmadıysa (tablo yoksa) site **İlan ver** düğmesini göstermez.
- Kod: `app.js` (Market: ziyaretçinin ilan isteği), panel tarafı `yonetim/duzen.js` (`ilanYayinla`).

## Esnaf Rehberi (işletme kartları)

**Esnaf Rehberi** sayfasında (`#/rehber`, kaydın sayfası `#/isletme/<kimlik>`) köylülerin dükkân, restoran, sanayi, okul ve hizmet işletmeleri
kartvizit ya da dükkân fotoğrafıyla, adresi, telefonu (Ara / WhatsApp) ve varsa web ya da Instagram adresiyle yer alır. Kayıtlar `data/rehber.json`'da durur.

- Ziyaretçi sayfadaki **İşletmenizi ekleyin** formuyla kendi kaydını gönderir; düzen Market ilan isteğiyle aynıdır: istek Supabase'de
  `rehber_istekleri` tablosunda bekler, panelde "Onay bekleyenler" kutusunda **Onayla, yayınla** / **Sil** ile görünür, onaylanınca `data/rehber.json`'a yazılır.
- Yönetici panelden de doğrudan ekleyebilir (**Yeni işletme ekle**), yayındaki kaydı **Düzenle** / **Sil** ile değiştirir.
- Paylaşım bağlantısı `https://cesnigirder.org/r/…` (WhatsApp ve Facebook önizlemesinde kartvizit çıkar).
- Türler `ortak.js` içinde `REHBER_TURLERI`; değişirse `araclar/supabase-meydan.sql`'deki liste de değişmeli.
- **Esnaf araması** (14 Ara 2026): her işletmeye görünmeyen arama kelimeleri eklenir. Kaynak 1: `ortak.js` içindeki `ESNAF_SOZLUK` (iş alanı sözlüğü; işletmenin adında/açıklamasında "elektrik" geçerse priz, kablo, avize… eklenir). Kaynak 2: panelde "Arama kelimeleri (sitede görünmez)" kutusu (`anahtar` alanı). Arama Türkçe ekleri (elektrikçi, tamirciler) ve bir harflik yazım yanlışını tolere eder, en uygun sonucu üste koyar; site genel aramasında da aynı kelimeler kullanılır. Yeni iş alanı için sözlüğe bir satır eklemek yeterli.
  Kasım 2026'da türler işe göre yenilendi (Otomotiv, Sanayi & İnşaat, Tarım & Hayvancılık, Gıda & Yeme-İçme, Hizmetler, Diğer); eski türler `C.rehberTur` ile yenisine çevrilir.
  Var olan veritabanında bir kez `araclar/supabase-rehber-turleri.sql` çalıştırılmalı.

## Kısa paylaşım bağlantıları

WhatsApp ve Facebook'ta paylaşılan bağlantı kısadır: `https://cesnigirder.org/d/k3f9xa` (duyuru), `/e/…` (etkinlik), `/i/…` (pazar ilanı), `/r/…` (Esnaf Rehberi kaydı).
Her kodun dosyası (`d/k3f9xa.html`) önizleme başlığını ve fotoğrafını taşır, açanı doğrudan kayda götürür.
Dosyaları panel kaydederken ve gece görevi (`node araclar/site-sayfalari.js`) yazar; eski kodlar silinmez.
Dosyası henüz yazılmamış bir kod açılırsa `404.html` kaydı bulup ona gider.

Telefonda "WhatsApp'ta paylaş": Android'de paylaşım ekranı fotoğraf ve yazıyla birlikte açılır. iPhone'da WhatsApp paylaşım ekranından tek mesajda ikisini birden almadığı için doğrudan WhatsApp açılır: başlık, bilgiler ve bağlantı tek mesajda gider, fotoğraf bağlantının önizlemesinde çıkar (kısa bağlantı sayfasındaki og:image; boyutu da yazılır). Önizleme fotoğrafları 300 KB'ı geçmemeli (WhatsApp sınırı); fotoğrafı olmayan kayıtlarda `images/kapak-paylasim.jpg` kullanılır.

## Keskin FM canlı radyo

Ana sayfada canlı görüntünün altındaki "Keskin FM 102.1" düğmesi, radyonun canlı yayınını çalar (`app.js` içinde `RADYO` adresi:
`https://keskinfm.com/api/stream`). Ses yalnızca düğmeye basınca başlar; kaydırırken ve sayfalar arasında gezerken sürer; bir kez açıldıktan sonra sağ altta küçük bir düğme kalır: çalarken durdurur, durmuşken yeniden başlatır.
Bu adres Keskin FM'in kendi sitesinin kullandığı adrestir; radyo adresi değiştirirse düğme "Yayına şu an ulaşılamıyor" der, `RADYO` değerini
yeni adresle değiştirmek yeter. Düğmeyi kaldırmak için `pageHome` içindeki `radyoHtml()` çağrısını silin.

## Telefon hızı

- Listelerde ve kartlarda fotoğrafların küçük kopyaları (`images/kucuk/`, en uzun kenar 800 px) gösterilir; dokununca büyük hâli açılır.
  Kopyaları `python3 araclar/kucuk-fotolar.py` üretir; panelden fotoğraf yüklenince GitHub'daki "Küçük fotoğraflar" görevi kendiliğinden çalıştırır.
  Kopya henüz yoksa site büyük fotoğrafı gösterir.
- `sw.js` (telefon hafızası) yalnız fotoğrafları ve yazı tiplerini telefonda saklar; sayfalara, `data/` dosyalarına, `app.js` ve `site.css`'e dokunmaz.
  Kapatma yolu dosyanın başında yazılı.

## Market bölümü (şimdilik kapalı)

8 Aralık 2026'dan beri Market ziyaretçiye görünmez: `ortak.js` içinde `MARKET_GOSTER = false`. Menü, ana sayfa kısayolu
(yerine Fotoğraflar + Videolar), `#/pazar` ve `#/ilan/…` (ana sayfaya döner), aramadaki ilanlar, Market duyurusu, ilan formu,
arama motoru sayfaları ve Instagram'daki market ilanları kapalıdır. Kod, `data/pazar.json`, Supabase kayıtları ve paneldeki
Market yönetimi (`yonetim/#/pazar`; sekmesi yalnız Market açıkken görünür) duruyor. Geri açmak için `true` yapın, `ortak.js?v=` ve `app.js?v=` eklerini artırın, `node araclar/site-sayfalari.js` çalıştırın.

## Facebook grubunda paylaş (panel)

Paneldeki her duyurunun altındaki düğme yazı + kısa bağlantıyı panoya kopyalar, fotoğrafı telefona kaydeder (iPhone'da paylaşım ekranı, bilgisayarda
"Fotoğrafı kopyala") ve `data/dernek.json` içindeki `facebook` adresini (grubu) açan düğmeyi gösterir. Yazı ve fotoğraf panoya birlikte konmaz: Android'de
ikisinden yalnız biri kalır. Hazır vefat ilanında yazı ve bağlantı yoktur, yalnız ilanın fotoğrafı paylaşılır: telefonda doğrudan paylaşım ekranı açılır, kaydedip gruba ekleme yedek yoldur. Kod: `yonetim/duzen.js` (`fbPaylas`).
Genel "Facebook'ta paylaş" düğmesi kaldırıldı; duyuru, etkinlik, ilan, esnaf ve yazıların altında yalnız WhatsApp düğmesi vardır.

## Ramazan Köşesi (Ramazan 2027)

3 Şubat 2027'de (Ramazan'dan 5 gün önce) kendiliğinden açılır, 8 Mart gece yarısı kapanır: `#/ramazan` sayfası (sayaç, 5 şehrin imsakiyesi, günün sözü ve
tavsiyesi), ana sayfada iftar şeridi, tepede hilal süsü. Kod `ramazan.js` (yalnız bu günlerde iner; tarihler `app.js` `RMZ`), içerik `data/ramazan-2027.json`.
Önceden bakmak: `https://cesnigirder.org/?ramazan=2027-02-20T17:30#/ramazan` (sayfa o andaymış gibi davranır).

Her sabah 08.40 dolayında günün gönderisi ve hikâyesi Instagram'a kendiliğinden gider: **Ramazan Instagram** iş akışı, `araclar/ramazan-ig.js`.
3 Şubat'ta tanıtım gönderisi gider. Görselleri denemek: `node araclar/ramazan-ig.js ciz hepsi /tmp/ramazan`.

## Sürüm eki

Sayfalardaki `site.css?v=…`, `app.js?v=…` gibi ekler, yeni sürüm yayınlanınca telefonda eski dosyanın kalmamasını sağlar.
Bir `.js` ya da `.css` dosyası değişince o sayfanın `index.html` dosyasındaki `?v=` değerini de değiştirin.

## Bilgisayarda denemek

```
python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000` adresini açın.

## Arama motorları (Google) ve paylaşım sayfaları

Her bölümün ve her kaydın gerçek bir adresi vardır; arama motorları içeriği bu sayfalardan okur, WhatsApp ve Facebook da önizlemedeki
fotoğrafı ve başlığı buradan alır:

- `gezilecek-yerler/`, `tarihimiz/`, `hakkimizda/`, `duyurular/`, `etkinlikler/`, `fotograflar/`: bölüm sayfaları (`iletisim/` eski bağlantılar için Hakkımızda'ya yönlendirir)
- `p/d-….html` duyuru ve haberler, `p/e-….html` etkinlikler (aramaya açık); `p/i-….html` pazar ilanları (telefon içerdiği için aramaya kapalı)
- `sitemap.xml` sayfa ve fotoğraf listesi, `robots.txt` bu listeyi arama motorlarına gösterir

Bu dosyalar elle düzenlenmez; hepsini şu komut üretir (içerik, `index.html`, `app.js` ya da `site.css` değişince çalıştırın):

    node araclar/site-sayfalari.js

Bölge haberleri görevi (her gün 14:00 İstanbul) komutu her gün çalıştırır. Yönetim paneli yeni bir kaydı yayınlarken yalnızca basit bir paylaşım
sayfası yazar; kaydın aramaya açık tam sayfası haber görevi bir sonraki çalıştığında (14:00) üretilir.

## Tarihimizden Notlar (iki haftada bir pazar)

İki haftada bir pazar (10 Ocak 2027'den başlayarak; `baslangic`, `aralik_gun`) 08.30'da (İstanbul) `data/tarih-notlari.json` listesindeki sıradaki not "Tarihten" duyurusu olarak siteye eklenir
(GitHub görevi "Tarihimizden Notlar", `araclar/tarih-notu.js`). Instagram görevi notu o günün ilk paylaşımı yapar (sabah slotu, pazar 09.40; özel gün
duyurusu varsa ondan sonra), akışa ve hikâyeye; bu paylaşım günlük haber/duyuru sınırına sayılmaz.

- Notlar yalnız Tarihimiz sayfasında doğrulanmış, kaynaklı bilgilerden yazılır; rivayetler başlıkta "Rivayet" diye işaretlenir.
- Liste sırayla gider; hepsi çıkınca en eski yayınlanandan başa dönülür (eski kopyası siteden kalkar, yeni tarihle en üste gelir).
- Yeni not eklemek: listenin sonuna aynı biçimde bir kayıt (`id`, `baslik`, `olay_tarihi`, `metin`, `kaynak`, `link`, `foto`).
- Önümüzdeki not günlerini görmek: `node araclar/tarih-notu.js liste`. Kapatmak: dosyaya `"otomatik": false`.

## Instagram paylaşımı

Derneğin Instagram hesabına sitedeki kayıtlar otomatik paylaşılır; zamanlanmış görev her seferinde **tek kaydı** akışa ve hikâyeye atar.
Günde en çok **1** paylaşım yapılır (Serhat, 10 Aralık 2026; önce 3); paylaşacak güçlü içerik yoksa hiç olmayabilir (Serhat, 6 Aralık 2026). Paylaşılmış kayıt bir daha paylaşılmaz.

**Paylaşım saatleri (Serhat, 10 Aralık 2026)**:
- Her gün yalnız **19.40** (Türkiye saati; takipçilerin en yoğun olduğu 17-20 aralığı). 11.40 ve 17.40 maliyet için kaldırıldı. Bütün türler (aşağıdaki puanlı seçim).
- **Sabah slotu** her gün **09.40** (hafta içi/sonu aynı; görevin sabah çalışması GitHub'ın gecikmesine karşı önce `araclar/ozel-gun.js`'yi kendisi çalıştırır) ve yalnız öncelikli kayıtlar içindir: özel gün tebriği, son 24 saatte panelden girilen
  duyuru/ilan/etkinlik (vefat, düğün, mevlit dahil), pazar günkü Tarihimizden Notlar ve son 24 saatteki Keskin/Köprüköy acil haberi. Bunlardan biri yoksa sabah paylaşım yapılmaz.
- Sabah paylaşımları (açılırsa) günlük kotaya sayılmaz (Serhat, 4 Aralık 2026).
- Saatler `araclar/instagram.js` içindeki `SAATLER`'dedir. Görev bu saatlerde uyanır ve önce `node araclar/instagram.js saat` çalıştırır
  (`durum`: `sabah` | `normal` | `yok`; `yok` ise hiçbir şey yapmaz). `bekleyen` ve `hazirla` sabah slotunda kendiliğinden yalnız öncelikli kayıtları verir.
  Saat değişince görevin uyanma saatleri de (cron) buna uymalıdır.

**Seçim: puanlı (Serhat onayı, 5 Aralık 2026).** Eski "yaşa göre basamak" sırası (24 saat, 72 saat, dolgu) kaldırıldı. Tasarım ve veriler:
proje dosyaları `instagram-algoritma/tasarim.md`. Her çalışmada:

1. **Sert kurallar** (puan bunları delmez): paylaşılmış kayıt bir daha paylaşılmaz; araba ilanı, onaysız fotoğraf, kapaksız video paylaşılmaz;
   **akışa yalnız köyle ilgili bölge haberi gider**: başlığında Köprüköy/Çeşnigir, "köyümüz/derneğimiz" ya da Keskin geçmeli (Keskin'in başka bir köyünü
   konu alan başlık, ör. "Keskin Cabatobası'nda…", geçmez; metindeki bağlantı cümlesi sayılmaz; `koyHaberiMi`). Kırıkkale geneli, Ankara, ulusal
   haberler **yalnız hikâye** olur: o slotta akışa gidecek kayıt (köy haberi, panel duyurusu, aralığı dolmuş ekstra) yoksa en iyisi hikâyeye atılır
   (sabah slotunda da; `hazirla` çıktısında `yalniz_hikaye: true`, akış görseli yok; `isaretle` bunları `yalniz_hikaye`'ye de yazar).
   Serhat, 13 Aralık 2026. Panel duyurusu, etkinlik, vefat, özel gün, Tarih notu bu kurala girmez;
   bölge haberi en çok **48 saat**, panel duyurusu 72 saat; **başlığındaki tarih geçmiş** haber paylaşılmaz ("son gün 4 Aralık");
   öğleden sonra tek slot (19.40) olduğu için günde en çok **1** paylaşım (araçtaki `HABER_GUNLUK = 2` sınırı bu yüzden devreye girmez); sabah slotu yalnız özel gün, Tarih notu, son 24 saatteki panel duyurusu/vefat ve
   **Keskin/Köprüköy acil haberi** (kar tatili, kapanan yol, kesinti; Serhat, 5 Aralık 2026) içindir ve kotaya sayılmaz.
2. **Zorunlu sıra:** o günün özel gün duyurusu, sonra pazar günkü Tarihimizden Notlar.
3. **Puan** (bileşenleri `bekleyen` çıktısındaki `neden`de yazar):
   - Taban: vefat 60, panel duyurusu/etkinlik 50, acil haber 45, video/fotoğraf 30, Sizden/market 25, bölge haberi/esnaf 20.
   - Tazelik (haber/duyuru): 0-15, 48 saatte sıfırlanır. Yerellik (haber): Köprüköy/Çeşnigir +25, Keskin +15, Kırıkkale ili +5. Aciliyet +20.
   - Tür dengesi: son paylaşımdan beri gün × 2 (en çok 14) − bu hafta paylaşım × 3 (en çok 12) − bugün aynı tür (yedeklerde) 15; en son paylaşımla aynı grup −20.
   - Saat uyumu (yalnız yedekler arası sırayı etkiler; haber yine önce gelir): 19.40 foto/video +8, Sizden +5, panel +3, haber −8, esnaf −3.
   - Performans: `data/instagram-performans.json` (Windsor'dan, `performans` komutu): türün beğeni/erişim oranı ortancaya göre, az gönderide küçültülür.
   - Stok: türde 2 ya da daha az kayıt kaldıysa −6 (bir günde tükenmesin); esnaf 15+ ise +2.
   - Kalite (Sizden Gelenler): uzun yazı +0..5, Köyümüzün Büyükleri +8, 150 harften kısa not −5 (paylaşılır ama sona kalır).
   - Tür içinde sıra eskisi gibi: video ve market en yeni, fotoğraf en kaliteli, Sizden en uzun yazı, esnaf kategori dengesi (`ilk_olmasin` dahil).
4. **Önce haber** (Serhat, 5 Aralık 2026: "haber olmazsa ekstraları paylaşalım"): günlük 2 sınırı dolmadıkça haber/duyuru her zaman
   video, foto, esnaf, Sizden ve market'ten önce paylaşılır; puan haberleri kendi aralarında sıralar (Köprüköy/Keskin/acil önce).
   Haber yoksa ya da sınır dolduysa yedeklerden en yüksek puanlı olan.
5. **Eşik ve yedek sınırı** (Serhat, 6 Aralık 2026: "eğer haber yoksa tek gönderim yeter ... hiç çıkmasa bile olur, eşiği ona göre arttır"):
   yedek (video, foto, esnaf, Sizden, market) **günde en çok 1** kez ve yalnız puanı **25**'i geçerse paylaşılır (önce eşik 12, günde en az 2 paylaşım garantisi vardı).
   Garanti paylaşım yok: haber yoksa gün 1 paylaşımla, güçlü yedek de yoksa hiç paylaşımsız geçer. Haber eşiğe takılmaz (günde en çok 2).
   Sınırı dolmuş haber artık "başka tür yok" diye paylaşılmaz.
- Sizden Gelenler açıklaması önizlemedir: yazı kısaltıldıysa "Devamı sayfamızda 👉 cesnigirder.org" yazar.
- **Seçim günlüğü:** her seçim ve boş geçiş `data/instagram.json` içindeki `gunluk`a (son 60) yazılır: puan, bileşenler, en iyi 3 aday,
  elenenler ve nedenleri. `node araclar/instagram.js neden` sonuncuyu cümleyle yazar. `hazirla` çıktısında `secim` (neden) ve
  `uyari` (stok uyarıları, yalnız günün ilk öğleden sonra paylaşımında) alanları vardır.
- `node araclar/instagram.js stok` paylaşılabilir yedek stoğunu ve uyarıları (onaylı foto < 2, video < 2, uzun Sizden yazısı yok, Market boş) verir.
- **Sizden Gelenler yazısı** sitedeki yazı sayfasının ekran görüntüsü gibi çizilir: yazanın adı, tarihi, konusu, başlık, metin, varsa fotoğrafı ve ilk cevap.
  Bulut görevi Supabase'e erişemediği için yayındaki yazılar GitHub'daki **Sizden Gelenler özeti** görevinde (`araclar/sizden-ozet.js`, günde 4 kez)
  `data/sizden.json`'a, fotoğrafları `images/sizden/`'e alınır. Onay bekleyen yazılar alınmaz; silinen yazı bir sonraki çalışmada dosyadan çıkar.
- Esnaf paylaşımlarında açıklamada ve görselde "ücretsiz paylaşım, derneğimiz reklam ücreti almaz" yazar.

"Saat", kaydın aracın onu ilk gördüğü andan beri geçen süredir (`data/instagram.json` içindeki `gorulen`).

- `node araclar/instagram.js bekleyen` o an paylaşılabilecekleri öncelik sırasıyla listeler; `hazirla` sıradaki kaydı seçip görsellerini (`images/instagram/`,
  akış 1080x1350 ve hikâye 1080x1920) ve açıklamasını üretir (fotoğraf kayıtlarında şablon yoktur: yalnızca fotoğrafın kendisi; dikeyler tam ekran, yataylar kırpılmadan sığdırılır ve boşluk aynı fotoğrafın bulanık hâliyle dolar); `isaretle <kimlik>…` paylaşılanı `data/instagram.json`'a yazar.
- **Fotoğraflar önceden onaylanır (Serhat, 30 Kasım 2026).** Fotoğraf basamağında yalnızca Serhat'ın onayladığı fotoğraflar paylaşılır
  (`data/instagram.json` içindeki `foto_onay`). Onaylı fotoğraf kalmadıysa fotoğraf atlanır ve sıradaki yedeğe (market, esnaf, Sizden Gelenler) geçilir;
  geç gelen onay bir sonraki çalışmada kullanılır. Duyuru, haber, video ve diğer yedekler onaysız paylaşılmaya devam eder.
  - `node araclar/instagram.js foto-aday 5` onay bekleyen adayları (en kaliteli, paylaşılmamış, reddedilmemiş) linki ve çözünürlüğüyle listeler.
  - `foto-onayla <kimlik>…` onaylı kuyruğa ekler, `foto-reddet <kimlik>…` bir daha sorulmamak üzere çıkarır; ardından `data/instagram.json` main'e gönderilir.
  - Instagram görevi: onaylı ve henüz paylaşılmamış fotoğraf sayısı (`foto-aday` çıktısındaki `onayli_bekleyen`) 2'den azsa ve aday varsa,
    günün **ilk** çalışmasında raporunda Serhat'a 3-5 adayı linkleriyle onaya sunar (aynı gün tekrar sormaz). Serhat'ın yanıtındaki onay ve retleri
    `foto-onayla` / `foto-reddet` ile yazıp main'e gönderir. Onay beklemek için paylaşımı geciktirmez.
- Bir kaydın paylaşılmasını istemiyorsanız kimliğini `isaretle` ile önceden işaretleyin. Başlığı ya da tarihi değişen kayıt yeni sayılır.
- Paylaşım Windsor.ai bağlantısıyla yapılır (Instagram hesap kimliği `17841441974005717`).
- **Görsel ve "paylaşıldı" işareti main'e kendiliğinden girer (Serhat, 24 Aralık 2026).** Görev main'e doğrudan yazmaz: `araclar/instagram-gonder.sh "<mesaj>"`
  değişikliği `instagram-kayit` dalına gönderir; GitHub'daki **Instagram kaydı** iş akışı (`araclar/instagram-kayit.sh`) yalnız `images/instagram/*.jpg`,
  `data/instagram.json` ve `data/instagram-performans.json` değişmişse main'e ekler, başka dosya ya da silme varsa reddeder.

### Panelden hemen paylaşmak (Serhat, 30 Aralık 2026)

Duyurunun altındaki **Instagram'da paylaş** düğmesi (ve yeni duyuru formundaki "Instagram'da da hemen paylaş" kutusu) duyuruyu 09.40/19.40'ı beklemeden,
birkaç dakika içinde akışa ve hikâyeye gönderir. Panel `data/instagram-panel.json`'a istek yazar; **Instagram (panelden)** iş akışı
(`araclar/instagram-panel.js`) görseli hazırlar, Windsor'un doğrudan adresinden paylaşır ve sonucu aynı dosyaya yazar. Yapay zekâ çalışmaz.

- Kurulum: GitHub > Settings > Secrets and variables > Actions > `WINDSOR_API_KEY` (Windsor hesabının API anahtarı; Windsor'da Settings > API Access altında yazma izni açık olmalı).
- `haric` listesindekiler ve daha önce paylaşılmış kayıtlar gitmez; vefat/cenaze duyuruları, türü **Haber** olan duyurular ve köyle ilgili olmayan bölge haberleri yalnız hikâye olur, akışa gitmez (Serhat, 31 Aralık 2026). Araba ilanları Market'tedir, düğme yalnız duyurularda vardır.
- Panelden paylaşılan kaydı zamanlanmış görev yeniden paylaşmaz. Saat 19.35'ten önceki panel paylaşımı günün normal paylaşımının yerine geçmez.

## Bölge haberleri ve kapak görselleri

Her gün öğlen 14:00'te (İstanbul; 2 Aralık 2026'ya kadar sabah 07:17'deydi) bir zamanlanmış görev Köprüköy, Keskin, Kırıkkale ve Ankara'dan köylüyü ilgilendiren yeni haber ve duyuruları `data/duyurular.json`'a ekler
(her birinde `kaynak` ve `link` alanı olur).

**Başlık kuralı (Serhat, 30 Kasım 2026):** Google aramalarında haber sayfaları görünüyor ama tıklanmıyordu, Instagram açıklamasına da link konamıyor.
Bu yüzden gece görevi başlık ve ilk cümleyi şöyle yazar (görevin talimatındaki "mümkünse" ifadesine rağmen bu kural zorunludur):

- Başlık MUTLAKA yer adını içerir, mümkünse yer adıyla başlar: Köprüköy, Keskin, Kırıkkale, Ankara ya da ilgili il
  (ör. "Keskin'de su kesintisi: 2 Aralık Salı", "Kırıkkale'de çiftçiye mazot desteği ödeniyor").
- Konu, insanların Google'a yazacağı sade kelimelerle söylenir ("su kesintisi", "destek ödemesi", "başvuru", "yol çalışması", "kar uyarısı");
  varsa son gün ya da tarih başlıkta geçer ("son gün 5 Aralık").
- En fazla ~60 karakter; "Son dakika", "Flaş", "Önemli", "Dikkat" gibi boş sözler, ünlem ve tamamen büyük harf yok. Başlık tek başına okunduğunda haber anlaşılır.
- Metnin ilk cümlesi yer adını ve haberin özünü tek cümlede söyler (Google ve Instagram açıklaması bu cümleyi öne çıkarır).
- Kapak görselinin alt satırında yer adı ve tarih bulunur (ör. "Keskin merkez, 24 Kasım").
- Bölge haberlerinin kapağı bu şablon kapaktır (aşağıda "Bölge haberlerinin kapağı şablon kapaktır"); Canva ya da gazete fotoğrafı kullanılmaz.

**Sayı hedefi yok: kayda değer haber yoksa hiç haber girilmez (Serhat, 6 Aralık 2026: "eğer kayda değer güzel haber yoksa hiç haber girilmesin daha iyi") — bu kural görev talimatındaki "her gün 2 tane", "2'ye ulaşamazsan bölgeyi genişlet" ve "doğrulanmış 2 haber yoksa ne bulduysan onu ekle" sözlerinin yerine geçer:**
Günlük haber sayısı için hedef yoktur; **0 haber olağan bir sonuçtur.** Görev yalnız aşağıdaki "haber değeri düşük" ölçüsünü geçen, köylünün hayatını
gerçekten etkileyen, doğrulanmış haberleri ekler; en fazla 2 (3.sü yalnız son 24 saatte doğrudan Köprüköy/Keskin'le ilgili önemli ayrı bir haber varsa).
Sayıyı tamamlamak için zayıf, sıradan ya da "idare eder" haber **eklenmez**; şüphedeyse eklenmez. Bölge genişletme yalnız aday listesinde zaten olan
Ankara/İç Anadolu haberleri içindir ve yalnız Köprüköylüyü doğrudan ilgilendiriyorsa (ör. Kırıkkale'yi de kapsayan kar/fırtına uyarısı, Ankara-Kırıkkale yolu,
köylünün yararlanacağı ülke çapında destek ve son başvuru günü); bölge genişletmek için WebSearch **yapılmaz**. Uygun haber yoksa görev yalnız sayfaları
yeniden üretir ve raporda "Çeşnigir-Der: bugün kayda değer bölge haberi yoktu, haber eklenmedi." der. Instagram görevi o gün yedek içeriklerden (video, fotoğraf,
Sizden Gelenler, Market/Esnaf) paylaşır.

**Hafta sonu haber yok (Serhat, 6 Aralık 2026: "haftasonu haber girmeyelim") — bu kural görev talimatındaki "her gün 2 haber"in yerine geçer:**
İstanbul saatine göre **cumartesi ve pazar** haber görevi **hiç haber eklemez** ve hiç WebSearch yapmaz. Aday listesinde `"hafta_sonu": true`
yazar ve `oncelikli` boş gelir; liste alınamasa bile tarihe bakarak aynı kural uygulanır. O gün görev yalnız sayfaları yeniden üretir
(`node araclar/site-sayfalari.js`, değişiklik varsa "Arama sayfaları yenilendi" commit'i), kararlar dosyasına bir şey yazmaz ve raporda
"Çeşnigir-Der: hafta sonu, haber eklenmedi." der. Özel gün tebrikleri (`araclar/ozel-gun.js`) ve Tarihimizden Notlar bu kuraldan etkilenmez.
Pazartesi görev her zamanki gibi son 24 saate, yetmezse 48 saate bakar (cumartesi haberlerine geri gitmez).

**Haber değeri düşük haberler eklenmez (Serhat, 6 Aralık 2026: "çocukların Anıtkabir gezmesi haber değeri olan bişi değil"):**
Yalnız köy, ilçe ve il halkının hayatını gerçekten etkileyen haberler eklenir: yol, su, elektrik, doğalgaz, sulama, kesintiler; tarım ve hayvancılık
destekleri, ödeme ve son başvuru günleri; afet, deprem, hava uyarıları; resmî kurum duyuruları; sağlık, ulaşım, okul tatili; köye ya da ilçeye
yapılan somut yatırım; geniş katılımlı önemli etkinlik ve festivaller. Şunlar **eklenmez** (bölge haberi az olsa bile, sayıyı tamamlamak için de):
okul, öğrenci ve çocuk gezileri (Anıtkabir, müze, başkent gezisi vb.); makam ve nezaket ziyaretleri ("anlamlı ziyaret", "gönül ziyareti", "hayırlı olsun"),
tebrik ve kutlama haberleri; törenlere, anmalara, toplantılara sıradan katılım; "buluştu / bir araya geldi / gönülleri ısıttı / ikram / sürpriz"
türü vitrin haberleri; ödül, madalya, yarışma, turnuva ve spor maçları; tanıtım, seminer, farkındalık eğitimi, söyleşi; kişilerin ve kurumların
reklam niteliğindeki haberleri; liste ve "kaç kişi yaşıyor / mekan önerisi" türü içerikler. Ölçü: "Köprüköylü bunu okuyunca hayatında bir şey
değişir mi, bir şey yapması gerekir mi?" Hayırsa eklenmez. Tarama bunları başlıktan tanımaya çalışır (`haber_degeri_dusuk`: true, aynı zamanda
`elenebilir`: true ve `oncelikli`ye girmez), ama başlıktan anlaşılmayanları görev kendisi eler; kararlar dosyasına `"neden": "haber değeri düşük"` yazar.

**Muallak haberler yöneticinin onayına sunulur (Serhat, 8 Aralık 2026: "muallakta kaldığın haberleri yönetim panelinde onaya sun, babam onaylarsa yayınlansın") — bu kural görev talimatındaki "data/ altındaki diğer dosyalara dokunma" ve değişebilecek dosyalar listesinin yerine geçer, yalnız `data/haber-onay.json` için:**
Görev, kesin karar veremediği haberi atlamak yerine **`data/haber-onay.json`** dosyasına yazar. Bu dosyayı site okumaz, ziyaretçi görmez;
yönetim panelinde Gelen > Onay'da "Onay bekleyen bölge haberleri" olarak çıkar. Yönetici **Onayla, yayınla** derse haber `data/duyurular.json`'un başına girer
(Instagram görevi onu normal bölge haberi gibi 48 saat kuralıyla değerlendirir), **Yayınlama** derse listeden silinir.

- **Onaya sunulur** (yalnız bunlar): (a) **tek kaynak**: haber değeri yüksek, tarihi açık, ama ikinci bir site bulunamadı ve kaynak resmî kurum değil;
  (b) **önemi sınırda**: köylüyü etkileyip etkilemediği net değil (ör. Kırıkkale'yi kapsayıp kapsamadığı belirsiz Ankara/İç Anadolu haberi, kesinleşmemiş
  tahmin ya da uyarı); (c) **günlük sınır**: kayda değer ve doğrulanmış ama o gün 2 haber zaten eklendiği için eklenemeyen haber.
- **Onaya da sunulmaz** (kesin kurallar gevşemez): hafta sonu (cumartesi-pazar onay listesine de yazılmaz), yayın tarihi açıkça yazmayan, 48 saatten eski,
  `elenebilir`/haber değeri düşük (gezi, ziyaret, tebrik, spor...), vefat, kaza, asayiş, parti siyaseti, reklam, sitede ya da onay listesinde zaten olan haber.
- Günde **en fazla 3** haber onaya sunulur; en önemlisi önce.
- Kayıt, `data/duyurular.json`'daki haberle aynı biçimdedir (`tur`, `tarih`, `baslik`, `metin`, `foto` kapak görseli aynı yolla üretilir (şablon kapak), `kaynak`, `link`;
  aynı başlık ve metin kuralları) ve ayrıca şu üç alanı taşır: `"id": "ho-YYYYAAGG-<ad>"`, `"onaya_sunuldu": "YYYY-AA-GG"` ve
  `"neden"`: yöneticiye sade bir cümleyle neden sorulduğu (ör. "Yalnız Kırıkkale Haber yazdı, ikinci bir kaynakta bulunamadı.",
  "Kırıkkale'yi de kapsayıp kapsamadığı haberde açık değil.", "Bugün 2 haber eklendiği için siteye konmadı; isterseniz yayınlayın.").
  Metin yalnız kaynakta açıkça yazanlardan yazılır; tek kaynaklıysa ilk ya da son cümlede kaynağın adı geçer ("Kırıkkale Haber'in bildirdiğine göre…").
- Yeni kayıtlar listenin **başına** eklenir (`json.dumps(d, ensure_ascii=False, indent=2) + "\n"`). Görev her hafta içi çalışmada önce
  `onaya_sunuldu` tarihi **4 günden eski** kayıtları bu dosyadan siler (yönetici bakmadıysa haber bayatlamıştır). Başka kayda dokunmaz.
- Onaya sunulan her haber kararlar dosyasına `"sonuc": "onaya sunuldu"` ile yazılır (tek kaynak nedeniyle olsa bile), ki ertesi gün yeniden önerilmesin.
  Tarama da `data/haber-onay.json`'daki haberleri "sitede var" sayar.
- Bu dosya ve kapak görselleri haberlerle aynı commit'te yayınlanır; yalnız onay listesi değiştiyse commit mesajı "Onay bekleyen haberler: <kısa başlıklar>".
- Rapora tek satır eklenir: "Onaya sunulan: N" + başlıklar (yoksa "Onaya sunulan: 0").

**Sabit kaynaklar ve arama sınırı (Serhat, 5 Aralık 2026) — haber görevi ARAŞTIRMAYI BÖYLE YAPAR:**
Serhat: "Belli başlı sitelerden alıyorsak hep oradan alalım, boşu boşuna fazladan arama yapmayalım."
Sitedeki bölge haberlerinin çoğu aynı birkaç yerel siteden geliyor (İl Gazetesi, Yeni Gün, Gazete Kale, Haber Kale, Haber 71, Kırıkkale Haber...).
Bu siteler ve resmî kurum sayfaları **`data/haber-kaynaklari.json`** dosyasında sabit listedir. GitHub Actions'taki **Haber adayları** iş akışı
(`.github/workflows/haber-tara.yml`, `araclar/haber-tara.py`) bu listeyi okur (yerel gazetelerin RSS'i doğrudan, RSS'i olmayanlar Google Haberler üzerinden,
ayrıca Köprüköy/Keskin/Kırıkkale için kaçırmama aramaları), sitede zaten olan ve görevin daha önce incelediği haberleri çıkarır, kalanları
Serhat'ın kurallarına göre sıralar ve **haber-adaylari** dalındaki `haber-adaylari.json` dosyasına yazar (site değişmez). Haber görevi:

1. Depoyu klonlar klonlamaz taramayı **kendisi başlatır** (GitHub'ın zamanlanmış çalıştırması güvenilir değil).
   Depo klasöründe şunu çalıştırır (yalnız boş bir istek dalı gönderir, main'e dokunmaz):
   `git checkout -q --orphan istek && git commit -q --allow-empty -m "Tarama isteği" && git push -q -f origin istek:haber-tara-istek; git checkout -q main; git branch -q -D istek`
   Push reddedilirse bunu raporda tek satırla yazar ve devam eder. Tarama 1-3 dakika sürer; görev bu sırada README'yi ve data/duyurular.json'u okur.
   Sonra listeyi alır, gerekirse hazır olana kadar bekler (en fazla 5 dakika; bekleme döngüsünü arka planda, `run_in_background` ile çalıştırır):
   `for i in $(seq 1 30); do git fetch -q --depth=1 origin haber-adaylari && git show FETCH_HEAD:haber-adaylari.json > /tmp/haber-adaylari.json && python3 -c "import json,datetime as d;t=d.datetime.fromisoformat(json.load(open('/tmp/haber-adaylari.json'))['olusturuldu']);exit(0 if (d.datetime.now(d.timezone.utc)-t).total_seconds()<1200 else 1)" && echo HAZIR && break; sleep 10; done`
   Dosyadaki `olusturuldu` 12 saatten eskiyse ya da dal yoksa listeyi kullanmaz, aşağıdaki 6. maddedeki sınırlı WebSearch ile devam eder ve raporda tek satırla belirtir.
2. **Önce `oncelikli` listesine bakar** (en fazla 15 haber, zaten sıralı: önce son 24 saat, sonra 48 saat, sonra "son gün/kesinti/uyarı" istisnası;
   her dilimde Köprüköy → Keskin → Kırıkkale → Ankara → İç Anadolu; aynı yerde köylüye yararlı konular önde). Sitede zaten olan haberler ve
   daha önceki günlerde incelenmiş haberler bu listeye hiç girmez; onları tekrar kontrol etmez. `adaylar` listesine yalnız `oncelikli`de kayda değer haber yoksa bakar (yine aynı ölçüyle; sayı tamamlamak için değil).
   Her adayda: `baslik`, `link`, `kaynak`, `yayin` (beslemenin ya da kurum sayfasının kendi yazdığı yayın tarihi), varsa `sayfa_yayin`
   (haber sayfasının meta etiketindeki yayın tarihi), `saat_once`, `dilim`, `bolge`, `ozet`, `sayfa_aciklama`, `sayfa_metni` (haber metninin başı),
   `ayni_baslik_diger_kaynaklar`, `benzer_haberler` (aynı olayı anlatan diğer sitelerin başlık ve linkleri), `elenebilir` (vefat, kaza, asayiş, parti siyaseti ve `haber_degeri_dusuk` olanlar: gezi, ziyaret, tebrik, buluşma, spor gibi; bunlar eklenmez).
3. Görevin kuralları aynen geçerlidir (sayı hedefi yok, en fazla 2 haber, hiç olmayabilir; 3.sü yalnız son 24 saatte doğrudan Köprüköy/Keskin'le ilgili doğrulanmış ayrı bir haber varsa;
   önce 24 saat, en fazla 48 saat geriye; Ankara/İç Anadolu yalnız köylüyü doğrudan ilgilendiriyorsa; yayın tarihi açıkça yazmayan haber eklenmez).
   Bu dosyada `yayin` ya da `sayfa_yayin` alanı dolu olan haberin yayın tarihi **kaynakta açıkça yazılı** sayılır (beslemenin/sayfanın kendi tarihi,
   tahmin değil). İkisi de boşsa tarih belli değildir, eklenmez. İkisi farklı günü gösteriyorsa eskisi esas alınır.
4. Metin yalnız `ozet`, `sayfa_aciklama`, `sayfa_metni` (ve yapıldıysa WebSearch sonuçlarında) açıkça yazan bilgilerden yazılır.
   İki kaynak kuralı: `benzer_haberler` listesinde başka bir sitenin aynı olayı anlattığı başlığından açıkça görülüyorsa
   (tarama benzer başlıkları otomatik gruplar; görev başlığa bakıp gerçekten aynı olay olduğunu kontrol eder) ya da listede aynı olayı anlatan başka siteden bir aday varsa sağlanmış sayılır;
   `tur: "resmi"` (valilik, kaymakamlık, belediye, il müdürlüğü) tek başına yeter. Bu durumda doğrulama için ayrıca arama YAPILMAZ.
5. **Arama sınırı (boşa arama yok):** Görev normalde **hiç WebSearch yapmaz** (görev talimatında "en az 10-12 arama"
   yazsa bile; bu kural onun yerine geçer). WebSearch yalnız şu durumlarda ve **toplam en fazla 4 kez** yapılır, önce `mode: "standard"`:
   (a) seçilen haberin `link`i hâlâ news.google.com ise gerçek adresi bulmak için başlığı tırnak içinde bir kez aramak (bulunamazsa haber eklenmez);
   (b) tek kaynaklı ama gerçekten önemli bir haberin ikinci kaynağını bulmak için bir kez aramak. Haber sayısını artırmak ya da bölge genişletmek için arama yapılmaz.
   Aynı sorguyu ya da aynı haberi iki kez aramaz; sabit listede olan bir sitenin ana sayfasını aramaz (o zaten tarandı).
6. **Çalışmanın sonunda** incelediği adayları (eklediklerini ve elediklerini, nedeniyle) hatırlatır ki ertesi gün tekrar araştırılmasın:
   `/tmp/kararlar.json` dosyasına `[{"link": "...", "baslik": "...", "sonuc": "eklendi" ya da "elendi", "neden": "tarih yok / 48 saati geçmiş / konu dışı / tek kaynak / sitede var..."}]`
   yazar ve depo klasöründe `python3 araclar/haber-islenmis.py /tmp/kararlar.json` çalıştırır (yalnız `haber-islenmis` dalına yazar, main'e dokunmaz).
   Bir haber "tek kaynak" ya da "henüz 2. kaynak yok" nedeniyle elendiyse onu kararlar dosyasına YAZMAZ (ertesi gün ikinci kaynak çıkabilir).
7. Raporun sonuna tek satır ekler: "Aday listesi: X öncelikli / Y aday, Z kaynak çalıştı, N web araması" (dosyadaki `istatistik` ve `kaynak_durumu`ndan).

Kaynak eklemek ya da çıkarmak: yalnız `data/haber-kaynaklari.json` düzenlenir (görevin talimatı değişmez). Bir yerel gazetenin RSS'i bozulursa
`kaynak_durumu`nda "hata" görünür; doğru adres bulunup dosyaya yazılır.

Elle çalıştırmak: GitHub → Actions → Haber adayları → Run workflow.

**Haberin kendi fotoğrafı:** kayda `"foto_indir": true` yazılırsa (isteğe bağlı `"foto_url"` ile doğrudan fotoğraf adresi; yoksa haber sayfasındaki
og:image alınır) GitHub Actions'taki **Haber fotoğrafları** iş akışı (`.github/workflows/haber-fotolari.yml`, `araclar/haber-foto-indir.py`)
fotoğrafı indirir, küçültür (en fazla 1200 piksel, 250 KB altı), `images/haber/` klasörüne kaydeder, kaydın `foto` alanını ona çevirir,
`foto_aciklama`ya "Fotoğraf: <kaynak>" yazar ve paylaşım sayfalarını yeniden üretip yayınlar (2-4 dakika). İndirilemezse eski kapak görseli kalır.
Elle çalıştırmak: GitHub → Actions → Haber fotoğrafları → Run workflow.

**Bölge haberlerinin kapağı şablon kapaktır (Serhat, 10 Aralık 2026: "şablon kapaklı haber koyalım, direkt onların fotosunu kullanmayalım") — bu kural 9 Aralık'taki "Her habere Canva ile üret" kararının yerine geçer:**
Haber görevi, `data/haber-onay.json`'a yazılan haberler ve Claude'a sohbette link verilerek elle eklenen haberler için geçerlidir. Geçmiş haberlere dokunulmaz.
Kapak `python3 araclar/haber-gorseli.py <ad> <tema> "<ETİKET>" "<alt satır>"` ile üretilir → `images/gorsel-<ad>.jpg` (aşağıda "Yedek kapak görseli"). Canva kullanılmaz; gazete ya da ajans fotoğrafı indirilmez, kayda `foto_indir` yazılmaz.
Panelden yöneticinin girdiği haberler eskisi gibi kendi seçtikleri fotoğrafı ya da `foto_indir`'i kullanabilir; bu yöneticinin kararıdır.

**Yedek kapak görseli** (her habere önce bu konur, fotoğraf indirilemezse o kalır) sitenin tarzında üretilir:

    python3 araclar/haber-gorseli.py <ad> <tema> "<ETİKET>" "<alt satır>"

Görsel `images/gorsel-<ad>.jpg` olarak kaydedilir. Temalar ve renkleri dosyanın başında yazılı (yol, tarim, belge, ev, su, elektrik, saglik, egitim, kultur, hava, duyuru).

## Linkten haber hazırla (Claude)

Panelde **Yeni duyuru ekle** formunun en üstünde "Haber linkinden hazırla" kutusu vardır: yönetici başka bir sitedeki haberin linkini yapıştırıp
**Haberi hazırla**'ya basar; başlık, kısa özet, yayın tarihi, kaynak ve link formu kendiliğinden doldurur. Hiçbir şey kendiliğinden yayınlanmaz:
yönetici okur, gerekirse düzeltir, **Yayınla**'ya basar. Fotoğraf seçilmezse kayda `foto_indir` yazılır ve haberin kendi fotoğrafını
**Haber fotoğrafları** iş akışı indirir. Sayfada açık bir yayın tarihi yoksa tarih alanı boş gelir (tarihi belli olmayan haber eklenmez kuralı).

- Kod: `supabase/functions/haber-hazirla/index.ts` (Supabase Edge Function), panel tarafı `yonetim/duzen.js` (`hzKutu`, `hzBagla`).
- Claude anahtarı yalnız Supabase'de durur: Dashboard → Edge Functions → Secrets → `ANTHROPIC_API_KEY`. Tarayıcıya ya da depoya konmaz.
- Yalnız panel yöneticisi çağırabilir: fonksiyon panelin GitHub anahtarıyla bu depoya yazma izni olup olmadığını GitHub'a sorar.
- Dağıtım `verify_jwt` kapalı yapılır (sitenin `sb_publishable_…` anahtarı JWT değildir; yetkiyi GitHub denetimi yapar).
- Bazı siteler sayfalarını okutmaz; o zaman panel "Bu haber sitesi sayfasını okumamıza izin vermiyor…" der, haber elle girilir.

## Ziyaretçi istatistikleri

Sayaç GoatCounter ile çalışır: https://cesnifirder.goatcounter.com (giriş Serhat'ın hesabıyla).
Kod `app.js` dosyasının başında; yalnız cesnigirder.org adresinde sayar, yönetim paneli sayılmaz.
Kısa paylaşım bağlantısından gelenler "Paylaşılan bağlantı (WhatsApp/Facebook)" kaynağıyla görünür.

## Siteyi telefona ekleme (ana ekran)

Site, telefona uygulama gibi eklenebilir (PWA): `manifest.webmanifest` (ad, bordo tema rengi, sarı logodan simgeler `images/ikon-*.png`, `apple-touch-icon.png`) ve `sw.js`.
Ana sayfada "Siteyi telefonunuza ekleyin" kartı çıkar: Android'de "Telefonuma ekle" düğmesi telefonun kendi ekleme penceresini açar; iPhone'da Safari tarifi gösterilir;
Instagram/Facebook içinden açılmışsa önce tarayıcıda açma tarifi. Eklenmişse ya da uygulama gibi açılmışsa kart görünmez; "Şimdi değil" denirse 7 gün çıkmaz.
Herkese gönderilebilecek tarif sayfası: `cesnigirder.org/#/telefona-ekle` (sayfanın altında "Siteyi telefona ekle").
İnternet yokken sayfa yerine `cevrimdisi.html` gösterilir; sayfalar, data/*.json, app.js, site.css ve 3D (/3d/) hiç saklanmaz, her zaman güncel gelir.

## Telefon bildirimleri

"Yeni duyurularda bildirim al" düğmesi (ana sayfa kartı ve `#/telefona-ekle` sayfası). İzin yalnız bu düğmeye dokununca istenir.
- Gönderen: Supabase Edge Function `bildirim` (`supabase/functions/bildirim/index.ts`), kurulum SQL'i `araclar/supabase-bildirim.sql`.
  Abone listesi tarayıcıdan okunamaz (RLS açık, kural yok). VAPID anahtarlarını fonksiyon ilk çalışmada kendisi üretir.
- Tetikleyen: `.github/workflows/bildirim.yml`: duyurular.json değişince ve 07.05-22.05 arası saat başı fonksiyona "bak" der.
- Kurallar: vefat 07.00-23.00 arası hemen; diğer her kayıt (dernek duyurusu, tebrik, bölge haberleri: otomatik ve panelden)
  girildiği anda tek tek, 08.00-22.00 arası (gece girilen sabah gider); vefat dışında günde en çok 5 bildirim.
  2 günden eski kayıt için bildirim gitmez. Üyelere özel duyurular bildirimle gitmez.
- iPhone'da bildirim yalnız ana ekrana eklenmiş siteden açılabilir (iOS 16.4+).
- Deneme bildirimi (saat kuralına bakmaz, herkese gider): Supabase SQL Editor'da
  `select extensions.http_post('https://hdztvyindbhhpveukvox.supabase.co/functions/v1/bildirim', json_build_object('islem','deneme','anahtar',(select deger from public.bildirim_ayar where ad='deneme_anahtar'),'metin','Deneme')::text, 'application/json');`
