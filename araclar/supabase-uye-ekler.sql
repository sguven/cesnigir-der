-- Üyelere özel duyurulara ek dosya (belge ve fotoğraf).
-- Önce araclar/supabase-meydan.sql ve araclar/supabase-uyeler.sql kurulmuş olmalı.
--
-- Nasıl çalışır:
--  * Dosyalar Supabase Storage'da GİZLİ "uye-ek" kovasında durur. Kovaya hiçbir okuma/yazma kuralı yok:
--    tarayıcı (anon) dosyayı ne görebilir ne listeleyebilir. Açık, tahmin edilebilir bir adres yoktur.
--  * Dosyaya yalnız "uye-ek" Edge Function'ı (supabase/functions/uye-ek) erişir. Üye giriş kodunu gönderir,
--    fonksiyon aşağıdaki uye_ek_izinli() ile "bu üye bu duyuruyu görebilir mi" diye sorar ve
--    1 saat geçerli imzalı (signed) bağlantı verir.
--  * Panel (yönetici) yüklerken de aynı fonksiyondan tek kullanımlık yükleme bağlantısı alır, sonra
--    uye_ek_ekle() ile kaydı yazar. Silmede fonksiyon önce kaydı siler, sonra dosyayı.
--  * Sınırlar: dosya başına 10 MB; tür: fotoğraf (JPEG, panel küçültür), PDF, Word, Excel; bir duyuruda en fazla 10 ek.

-- 1) Gizli kova
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uye-ek', 'uye-ek', false, 10485760, array[
  'image/jpeg',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- (storage.objects üzerinde bu kova için hiçbir policy YOK; bilerek. Erişim yalnız service_role ile.)

-- 2) Ek kayıtları
create table if not exists ozel.uye_ek (
  id bigserial primary key,
  icerik_id bigint not null references ozel.uye_icerik(id) on delete cascade,
  yol text not null unique check (yol ~ '^[0-9]+/[0-9a-f-]{36}\.(jpg|pdf|doc|docx|xls|xlsx)$'),
  kucuk text check (kucuk is null or kucuk ~ '^[0-9]+/[0-9a-f-]{36}-k\.jpg$'),
  ad text not null check (char_length(ad) between 1 and 120),
  tur text not null check (tur in ('foto', 'belge')),
  boyut int not null default 0 check (boyut between 0 and 10485760),
  genislik int, yukseklik int,
  sira int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists uye_ek_icerik on ozel.uye_ek (icerik_id, sira, id);

create or replace function ozel.ek_json(i bigint) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'ad', e.ad, 'tur', e.tur, 'boyut', e.boyut,
           'genislik', e.genislik, 'yukseklik', e.yukseklik, 'kucuk', e.kucuk is not null) order by e.sira, e.id), '[]'::jsonb)
    from ozel.uye_ek e where e.icerik_id = i $$;

-- 3) Üye sayfası artık eklerin adını/türünü de verir (dosya yolu ve bağlantı vermez)
create or replace function public.uye_sayfa(oturum text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler := ozel.oturum_uye(oturum);
begin
  if u.id is null then return null; end if;
  return jsonb_build_object('ad', u.ad_soyad, 'rol', u.rol, 'kullanici', u.kullanici_adi,
    'icerik', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'tur', i.tur, 'baslik', i.baslik, 'metin', i.metin, 'created_at', i.created_at,
                                                            'ekler', ozel.ek_json(i.id)) order by i.created_at desc)
                          from ozel.uye_icerik i where ozel.rol_sira(i.rol_en_az) <= ozel.rol_sira(u.rol)), '[]'::jsonb));
end $$;

-- Panel listesi de ekleri gösterir
create or replace function public.uye_yonetim(anahtar text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  return jsonb_build_object(
    'uyeler', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'kullanici_adi', u.kullanici_adi, 'ad_soyad', u.ad_soyad, 'rol', u.rol,
                          'aktif', u.aktif, 'kilitli', u.kilit_bitis is not null and u.kilit_bitis > now(), 'son_giris', u.son_giris, 'created_at', u.created_at)
                          order by u.ad_soyad) from ozel.uyeler u), '[]'::jsonb),
    'icerik', coalesce((select jsonb_agg(to_jsonb(i) || jsonb_build_object('ekler', ozel.ek_json(i.id)) order by i.created_at desc) from ozel.uye_icerik i), '[]'::jsonb));
end $$;

-- Duyuru eklenince kimliği döner (panel ekleri bu kimlikle yükler) — uye_icerik_ekle zaten bigint döndürüyor.

-- 4) Yalnız Edge Function (service_role) çağırır: bu giriş kodu hangi ekleri görebilir? (yol + küçük resim yolu)
--    Yönetici anahtarı verilirse hepsi. ekler boşsa izinli olanların hepsi.
create or replace function public.uye_ek_izinli(oturum text, anahtar text, ekler bigint[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler; yon boolean := false;
begin
  if anahtar is not null and anahtar <> '' then yon := public.forum_yetki(anahtar); end if;
  if not yon then
    u := ozel.oturum_uye(oturum);
    if u.id is null then return null; end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'yol', e.yol, 'kucuk', e.kucuk, 'ad', e.ad, 'tur', e.tur))
    from ozel.uye_ek e join ozel.uye_icerik i on i.id = e.icerik_id
   where (yon or ozel.rol_sira(i.rol_en_az) <= ozel.rol_sira(u.rol))
     and (ekler is null or cardinality(ekler) = 0 or e.id = any(ekler))), '[]'::jsonb);
end $$;

-- 5) Panel: yüklenen dosyanın kaydı (yükleme bağlantısını Edge Function verdi)
create or replace function public.uye_ek_ekle(anahtar text, icerik bigint, yol text, kucuk text, ad text, tur text, boyut int, genislik int default null, yukseklik int default null) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare yid bigint; n int;
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  if not exists (select 1 from ozel.uye_icerik where id = icerik) then raise exception 'duyuru bulunamadı' using errcode = '22023'; end if;
  if split_part(yol, '/', 1) <> icerik::text then raise exception 'dosya yolu geçersiz' using errcode = '22023'; end if;
  select count(*) into n from ozel.uye_ek where icerik_id = icerik;
  if n >= 10 then raise exception 'bir duyuruya en fazla 10 dosya eklenebilir' using errcode = '22023'; end if;
  insert into ozel.uye_ek (icerik_id, yol, kucuk, ad, tur, boyut, genislik, yukseklik, sira)
    values (icerik, yol, nullif(kucuk, ''), left(btrim(ad), 120), tur, coalesce(boyut, 0), genislik, yukseklik, n)
    returning id into yid;
  return yid;
end $$;

-- 6) Yalnız Edge Function çağırır: eki siler, silinecek dosya yollarını döndürür
create or replace function public.uye_ek_sil(anahtar text, kayit bigint) returns text[]
language plpgsql volatile security definer set search_path = '' as $$
declare e ozel.uye_ek;
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  delete from ozel.uye_ek where id = kayit returning * into e;
  if e.id is null then return array[]::text[]; end if;
  return array_remove(array[e.yol, e.kucuk], null);
end $$;

-- izinler
revoke all on table ozel.uye_ek from public, anon, authenticated;
revoke all on function ozel.ek_json(bigint) from public, anon, authenticated;
revoke all on function public.uye_ek_izinli(text, text, bigint[]), public.uye_ek_sil(text, bigint) from public, anon, authenticated;
grant execute on function public.uye_ek_izinli(text, text, bigint[]), public.uye_ek_sil(text, bigint) to service_role;
revoke all on function public.uye_ek_ekle(text, bigint, text, text, text, text, int, int, int) from public;
grant execute on function public.uye_ek_ekle(text, bigint, text, text, text, text, int, int, int) to anon, authenticated;
-- uye_sayfa ve uye_yonetim'in izinleri değişmedi (create or replace izinleri korur)
-- Edge Function (service_role) panel yetkisini ve duyuru silmeyi veritabanından sorar
grant execute on function public.forum_yetki(text) to service_role;
grant execute on function public.uye_icerik_sil(text, bigint) to service_role;
