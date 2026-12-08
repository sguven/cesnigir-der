# Oyun Odası sesleri

`oyun.mp3` tek dosyadır (yaklaşık 12 sn, 94 KB): bütün oyun sesleri arka arkaya dizilidir, hangisinin nerede olduğu `okey.js` içindeki `SES_YER` çizelgesindedir.

Seslerin hepsi gerçek kayıttır ve **CC0 (kamu malı)** lisanslıdır; kaynak göstermek zorunlu değildir.

| Ses | Ne zaman çalar | Kaynak dosyalar |
| --- | --- | --- |
| zar | Tavlada zar atılınca | Kenney Casino Audio: diceThrow1-3 |
| tok | Tavlada pul haneye konunca | Casino Audio chipLay1-3 + Impact Sounds impactWood_light (üst üste) |
| kir | Tavlada pul kırılınca | Casino Audio chipsCollide2, 4 + Impact Sounds impactWood_medium |
| tas | Okey / 101'de taş atılınca | Casino Audio chipLay1-2, chipsStack4 |
| cek | Okey / 101'de taş çekince | Casino Audio chipsStack2, 5 |
| karistir | Okey / 101'de yeni el | Casino Audio chipsHandle5 |
| kart | Kart oyunlarında kart atılınca | Casino Audio cardPlace1, 2, 4, cardSlide8 |
| topla | Kart oyunlarında el (levye) toplanınca | Casino Audio cardShove1-2 |
| dagit | Kart oyunlarında yeni el | Casino Audio cardShuffle (ilk 1,5 sn) |
| sira | Sıra size gelince | Impact Sounds impactGlass_light_000-001 (çay bardağı tıkırtısı gibi iki tık) |

- Kenney Casino Audio: https://kenney.nl/assets/casino-audio (Kenney Vleugels, CC0 1.0)
- Kenney Impact Sounds: https://kenney.nl/assets/impact-sounds (Kenney, CC0 1.0)

Kayıtların baş ve sonundaki sessizlik kırpıldı, ses düzeyleri eşitlendi, tek kanal 64 kbps MP3 yapıldı. Dosya değişirse `okey.js` içindeki `SES_DOSYA` sürümünü ve `SES_YER` sürelerini de güncelleyin.
