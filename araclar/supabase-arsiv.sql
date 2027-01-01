-- Dernek Arşivi (yönetim panelinde "Arşiv"): karar defteri, fişler, faturalar, resmî yazılar, genel kurul belgeleri…
-- Önce araclar/supabase-meydan.sql (forum_yetki) ve araclar/supabase-uyeler.sql ("ozel" şeması) kurulmuş olmalı.
--
-- GİZLİLİK:
--  * Kayıtlar "ozel" şemasında durur; bu şemaya site (anon) doğrudan erişemez.
--  * Dosyalar Supabase Storage'da GİZLİ "arsiv" kovasında durur. Kovaya hiçbir okuma/yazma kuralı (policy) YOK:
--    tarayıcı dosyayı ne görebilir ne listeleyebilir; herkese açık adres yoktur.
--  * Dosyaya yalnız "arsiv" Edge Function'ı (supabase/functions/arsiv) erişir ve yalnız panel yöneticisine
--    (forum_yetki: GitHub anahtarı sguven/cesnigir-der deposuna yazabiliyor mu) 1 saat geçerli imzalı bağlantı verir.
--  * Aşağıdaki bütün public.arsiv_* fonksiyonları önce forum_yetki'ye sorar; yönetici değilse hata verir.
--
-- Bu dosya birden çok kez çalıştırılabilir (if not exists / create or replace / on conflict).

-- 1) Gizli kova: dosya başına 25 MB; fotoğraf (panel JPEG'e çevirip küçültür), PDF, Word, Excel
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arsiv', 'arsiv', false, 26214400, array[
  'image/jpeg',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- (storage.objects üzerinde bu kova için hiçbir policy YOK; bilerek. Erişim yalnız service_role ile.)

-- 2) Tablolar
create table if not exists ozel.arsiv_bolum (
  id serial primary key,
  ad text not null check (char_length(ad) between 1 and 60),
  aciklama text not null default '' check (char_length(aciklama) <= 160),
  tur text not null default '' check (tur in ('', 'gelir', 'gider')),   -- gelir/gider bölümlerinde "Tutar" alanı ve toplam görünür
  sira int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists ozel.arsiv_belge (
  id bigserial primary key,
  bolum_id int not null references ozel.arsiv_bolum(id) on delete restrict,
  baslik text not null check (char_length(baslik) between 1 and 200),
  tarih date not null,
  no text not null default '' check (char_length(no) <= 60),
  tutar numeric(14,2) check (tutar is null or tutar between 0 and 999999999999),
  notu text not null default '' check (char_length(notu) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists arsiv_belge_tarih on ozel.arsiv_belge (tarih desc, id desc);
create index if not exists arsiv_belge_bolum on ozel.arsiv_belge (bolum_id);

create table if not exists ozel.arsiv_dosya (
  id bigserial primary key,
  belge_id bigint not null references ozel.arsiv_belge(id) on delete cascade,
  yol text not null unique check (yol ~ '^[0-9]+/[0-9a-f-]{36}\.(jpg|pdf|doc|docx|xls|xlsx)$'),
  kucuk text check (kucuk is null or kucuk ~ '^[0-9]+/[0-9a-f-]{36}-k\.jpg$'),
  ad text not null check (char_length(ad) between 1 and 120),
  tur text not null check (tur in ('foto', 'belge')),
  boyut int not null default 0 check (boyut between 0 and 26214400),
  genislik int, yukseklik int,
  sira int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists arsiv_dosya_belge on ozel.arsiv_dosya (belge_id, sira, id);

create table if not exists ozel.arsiv_defter (
  id serial primary key,
  ad text not null check (char_length(ad) between 1 and 80),
  tasdik_tarihi date,
  tasdik_yeri text not null default '' check (char_length(tasdik_yeri) <= 120),
  son_no text not null default '' check (char_length(son_no) <= 60),
  notu text not null default '' check (char_length(notu) <= 1000),
  sira int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists ozel.arsiv_hatirlatma (
  id serial primary key,
  baslik text not null check (char_length(baslik) between 1 and 160),
  aciklama text not null default '' check (char_length(aciklama) <= 1000),
  tarih date not null,
  tekrar text not null default 'yok' check (tekrar in ('yok', 'yillik')),
  tamam boolean not null default false,
  created_at timestamptz not null default now()
);

-- Tek değerlik ayarlar: son genel kurul tarihi, tüzükteki genel kurul aralığı (yıl), verilen beyannameler…
create table if not exists ozel.arsiv_ayar (
  ad text primary key check (ad ~ '^[a-z0-9_]{1,40}$'),
  deger text not null default '' check (char_length(deger) <= 200),
  updated_at timestamptz not null default now()
);

-- 3) Başlangıç bölümleri ve defterler (Dernekler Yönetmeliği md. 32: işletme hesabı esasında 4 defter)
insert into ozel.arsiv_bolum (ad, aciklama, tur, sira)
select * from (values
  ('Karar Defteri', 'Yönetim kurulu kararları', '', 1),
  ('Genel Kurul', 'Çağrı, hazirun listesi, tutanak, sonuç bildirimi', '', 2),
  ('Gelir Belgeleri', 'Alındı belgesi, banka dekontu, bağış', 'gelir', 3),
  ('Gider Belgeleri', 'Fatura, fiş, gider makbuzu', 'gider', 4),
  ('Gelen-Giden Evrak', 'Resmî yazılar', '', 5),
  ('Resmî Bildirimler', 'Beyanname, DERBİS çıktıları', '', 6),
  ('Kuruluş ve Tüzük', 'Tüzük, kuruluş belgeleri, vergi, banka', '', 7),
  ('Üye Kayıtları', 'Üye defteri, üyelik başvuruları', '', 8)
) v(ad, aciklama, tur, sira)
where not exists (select 1 from ozel.arsiv_bolum);

insert into ozel.arsiv_defter (ad, sira)
select * from (values ('Karar Defteri', 1), ('Üye Kayıt Defteri', 2), ('Evrak Kayıt Defteri', 3), ('İşletme Hesabı Defteri', 4)) v(ad, sira)
where not exists (select 1 from ozel.arsiv_defter);

-- 4) Yardımcı: yönetici mi?
create or replace function ozel.arsiv_yetki(anahtar text) returns void language plpgsql volatile set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
end $$;

-- 5) Panel: arşivin tamamı (kayıtlar ve dosyaların adı/türü; dosya yolu ve bağlantı VERMEZ)
create or replace function public.arsiv_veri(anahtar text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform ozel.arsiv_yetki(anahtar);
  return jsonb_build_object(
    'bolumler', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'ad', b.ad, 'aciklama', b.aciklama, 'tur', b.tur, 'sira', b.sira,
                   'sayi', (select count(*) from ozel.arsiv_belge x where x.bolum_id = b.id)) order by b.sira, b.id) from ozel.arsiv_bolum b), '[]'::jsonb),
    'belgeler', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'bolum', d.bolum_id, 'baslik', d.baslik, 'tarih', d.tarih, 'no', d.no,
                   'tutar', d.tutar, 'notu', d.notu, 'created_at', d.created_at,
                   'dosyalar', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'ad', f.ad, 'tur', f.tur, 'boyut', f.boyut,
                                   'genislik', f.genislik, 'yukseklik', f.yukseklik, 'kucuk', f.kucuk is not null) order by f.sira, f.id)
                                 from ozel.arsiv_dosya f where f.belge_id = d.id), '[]'::jsonb))
                   order by d.tarih desc, d.id desc) from ozel.arsiv_belge d), '[]'::jsonb),
    'defterler', coalesce((select jsonb_agg(to_jsonb(t) order by t.sira, t.id) from ozel.arsiv_defter t), '[]'::jsonb),
    'hatirlatmalar', coalesce((select jsonb_agg(to_jsonb(h) order by h.tarih, h.id) from ozel.arsiv_hatirlatma h), '[]'::jsonb),
    'ayar', coalesce((select jsonb_object_agg(a.ad, a.deger) from ozel.arsiv_ayar a), '{}'::jsonb));
end $$;

-- 6) Bölümler: ekle / değiştir (kayit null ise yeni) ve sil (yalnız boş bölüm silinir)
create or replace function public.arsiv_bolum_kaydet(anahtar text, kayit int, ad text, aciklama text default '', tur text default '') returns int
language plpgsql volatile security definer set search_path = '' as $$
declare yid int;
begin
  perform ozel.arsiv_yetki(anahtar);
  if kayit is null then
    insert into ozel.arsiv_bolum (ad, aciklama, tur, sira)
      values (left(btrim(ad), 60), left(btrim(coalesce(aciklama, '')), 160), coalesce(tur, ''), coalesce((select max(sira) + 1 from ozel.arsiv_bolum), 1))
      returning id into yid;
  else
    update ozel.arsiv_bolum set ad = left(btrim(arsiv_bolum_kaydet.ad), 60), aciklama = left(btrim(coalesce(arsiv_bolum_kaydet.aciklama, '')), 160),
      tur = coalesce(arsiv_bolum_kaydet.tur, '') where id = kayit returning id into yid;
    if yid is null then raise exception 'bölüm bulunamadı' using errcode = '22023'; end if;
  end if;
  return yid;
end $$;

create or replace function public.arsiv_bolum_sil(anahtar text, kayit int) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform ozel.arsiv_yetki(anahtar);
  if exists (select 1 from ozel.arsiv_belge where bolum_id = kayit) then
    raise exception 'bölümde belge var' using errcode = '22023';
  end if;
  delete from ozel.arsiv_bolum where id = kayit;
end $$;

-- Bölümün sırasını bir yukarı / aşağı taşır
create or replace function public.arsiv_bolum_tasi(anahtar text, kayit int, yon int) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare a ozel.arsiv_bolum; b ozel.arsiv_bolum;
begin
  perform ozel.arsiv_yetki(anahtar);
  -- önce sıraları 1, 2, 3… yap (eşit sıralar karışmasın)
  update ozel.arsiv_bolum x set sira = s.n from (select id, row_number() over (order by sira, id) n from ozel.arsiv_bolum) s where x.id = s.id;
  select * into a from ozel.arsiv_bolum where id = kayit;
  if a.id is null then return; end if;
  select * into b from ozel.arsiv_bolum where sira = a.sira + (case when yon < 0 then -1 else 1 end);
  if b.id is null then return; end if;
  update ozel.arsiv_bolum set sira = b.sira where id = a.id;
  update ozel.arsiv_bolum set sira = a.sira where id = b.id;
end $$;

-- 7) Belgeler: ekle / değiştir (kayit null ise yeni). Kimliği döner; dosyalar bu kimlikle yüklenir.
create or replace function public.arsiv_belge_kaydet(anahtar text, kayit bigint, bolum int, baslik text, tarih date,
  no text default '', tutar numeric default null, notu text default '') returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare yid bigint;
begin
  perform ozel.arsiv_yetki(anahtar);
  if not exists (select 1 from ozel.arsiv_bolum where id = bolum) then raise exception 'bölüm bulunamadı' using errcode = '22023'; end if;
  if kayit is null then
    insert into ozel.arsiv_belge (bolum_id, baslik, tarih, no, tutar, notu)
      values (bolum, left(btrim(baslik), 200), tarih, left(btrim(coalesce(no, '')), 60), tutar, left(btrim(coalesce(notu, '')), 4000))
      returning id into yid;
  else
    update ozel.arsiv_belge set bolum_id = bolum, baslik = left(btrim(arsiv_belge_kaydet.baslik), 200), tarih = arsiv_belge_kaydet.tarih,
      no = left(btrim(coalesce(arsiv_belge_kaydet.no, '')), 60), tutar = arsiv_belge_kaydet.tutar,
      notu = left(btrim(coalesce(arsiv_belge_kaydet.notu, '')), 4000), updated_at = now()
      where id = kayit returning id into yid;
    if yid is null then raise exception 'belge bulunamadı' using errcode = '22023'; end if;
  end if;
  return yid;
end $$;

-- 8) Yüklenen dosyanın kaydı (yükleme bağlantısını Edge Function verdi; yol "<belge>/<uuid>.<uzantı>")
create or replace function public.arsiv_dosya_ekle(anahtar text, belge bigint, yol text, kucuk text, ad text, tur text, boyut int,
  genislik int default null, yukseklik int default null) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare yid bigint; n int;
begin
  perform ozel.arsiv_yetki(anahtar);
  if not exists (select 1 from ozel.arsiv_belge where id = belge) then raise exception 'belge bulunamadı' using errcode = '22023'; end if;
  if split_part(yol, '/', 1) <> belge::text then raise exception 'dosya yolu geçersiz' using errcode = '22023'; end if;
  select count(*) into n from ozel.arsiv_dosya where belge_id = belge;
  if n >= 40 then raise exception 'bir belgeye en fazla 40 sayfa/dosya eklenebilir' using errcode = '22023'; end if;
  insert into ozel.arsiv_dosya (belge_id, yol, kucuk, ad, tur, boyut, genislik, yukseklik, sira)
    values (belge, yol, nullif(kucuk, ''), left(btrim(ad), 120), tur, coalesce(boyut, 0), genislik, yukseklik,
            coalesce((select max(sira) + 1 from ozel.arsiv_dosya where belge_id = belge), 0))
    returning id into yid;
  return yid;
end $$;

-- 9) Yalnız Edge Function (service_role) çağırır
-- Bu dosyaların yolları (açma bağlantısı için). dosyalar boşsa: istenen belgelerin dosyaları.
create or replace function public.arsiv_yollar(anahtar text, dosyalar bigint[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform ozel.arsiv_yetki(anahtar);
  return coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'yol', f.yol, 'kucuk', f.kucuk, 'ad', f.ad, 'tur', f.tur))
    from ozel.arsiv_dosya f where f.id = any(coalesce(dosyalar, array[]::bigint[]))), '[]'::jsonb);
end $$;

-- Dosyayı siler, silinecek dosya yollarını döndürür
create or replace function public.arsiv_dosya_sil(anahtar text, kayit bigint) returns text[]
language plpgsql volatile security definer set search_path = '' as $$
declare f ozel.arsiv_dosya;
begin
  perform ozel.arsiv_yetki(anahtar);
  delete from ozel.arsiv_dosya where id = kayit returning * into f;
  if f.id is null then return array[]::text[]; end if;
  return array_remove(array[f.yol, f.kucuk], null);
end $$;

-- Belgeyi (ve dosya kayıtlarını) siler, silinecek dosya yollarını döndürür
create or replace function public.arsiv_belge_sil(anahtar text, kayit bigint) returns text[]
language plpgsql volatile security definer set search_path = '' as $$
declare yollar text[];
begin
  perform ozel.arsiv_yetki(anahtar);
  select coalesce(array_agg(y), array[]::text[]) into yollar
    from (select f.yol y from ozel.arsiv_dosya f where f.belge_id = kayit
          union all select f.kucuk from ozel.arsiv_dosya f where f.belge_id = kayit and f.kucuk is not null) s;
  delete from ozel.arsiv_belge where id = kayit;
  return yollar;
end $$;

-- 10) Defterler (tasdik bilgisi), hatırlatmalar, ayarlar
create or replace function public.arsiv_defter_kaydet(anahtar text, kayit int, ad text, tasdik_tarihi date default null,
  tasdik_yeri text default '', son_no text default '', notu text default '') returns int
language plpgsql volatile security definer set search_path = '' as $$
declare yid int;
begin
  perform ozel.arsiv_yetki(anahtar);
  if kayit is null then
    insert into ozel.arsiv_defter (ad, tasdik_tarihi, tasdik_yeri, son_no, notu, sira)
      values (left(btrim(ad), 80), tasdik_tarihi, left(btrim(coalesce(tasdik_yeri, '')), 120), left(btrim(coalesce(son_no, '')), 60),
              left(btrim(coalesce(notu, '')), 1000), coalesce((select max(sira) + 1 from ozel.arsiv_defter), 1))
      returning id into yid;
  else
    update ozel.arsiv_defter set ad = left(btrim(arsiv_defter_kaydet.ad), 80), tasdik_tarihi = arsiv_defter_kaydet.tasdik_tarihi,
      tasdik_yeri = left(btrim(coalesce(arsiv_defter_kaydet.tasdik_yeri, '')), 120), son_no = left(btrim(coalesce(arsiv_defter_kaydet.son_no, '')), 60),
      notu = left(btrim(coalesce(arsiv_defter_kaydet.notu, '')), 1000), updated_at = now()
      where id = kayit returning id into yid;
    if yid is null then raise exception 'defter bulunamadı' using errcode = '22023'; end if;
  end if;
  return yid;
end $$;

create or replace function public.arsiv_defter_sil(anahtar text, kayit int) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform ozel.arsiv_yetki(anahtar);
  delete from ozel.arsiv_defter where id = kayit;
end $$;

create or replace function public.arsiv_hatirlatma_kaydet(anahtar text, kayit int, baslik text, tarih date,
  aciklama text default '', tekrar text default 'yok', tamam boolean default false) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare yid int;
begin
  perform ozel.arsiv_yetki(anahtar);
  if kayit is null then
    insert into ozel.arsiv_hatirlatma (baslik, tarih, aciklama, tekrar, tamam)
      values (left(btrim(baslik), 160), tarih, left(btrim(coalesce(aciklama, '')), 1000), coalesce(tekrar, 'yok'), coalesce(tamam, false))
      returning id into yid;
  else
    update ozel.arsiv_hatirlatma set baslik = left(btrim(arsiv_hatirlatma_kaydet.baslik), 160), tarih = arsiv_hatirlatma_kaydet.tarih,
      aciklama = left(btrim(coalesce(arsiv_hatirlatma_kaydet.aciklama, '')), 1000), tekrar = coalesce(arsiv_hatirlatma_kaydet.tekrar, 'yok'),
      tamam = coalesce(arsiv_hatirlatma_kaydet.tamam, false)
      where id = kayit returning id into yid;
    if yid is null then raise exception 'hatırlatma bulunamadı' using errcode = '22023'; end if;
  end if;
  return yid;
end $$;

create or replace function public.arsiv_hatirlatma_sil(anahtar text, kayit int) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform ozel.arsiv_yetki(anahtar);
  delete from ozel.arsiv_hatirlatma where id = kayit;
end $$;

create or replace function public.arsiv_ayar_kaydet(anahtar text, ad text, deger text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform ozel.arsiv_yetki(anahtar);
  if deger is null or btrim(deger) = '' then delete from ozel.arsiv_ayar a where a.ad = arsiv_ayar_kaydet.ad; return; end if;
  insert into ozel.arsiv_ayar (ad, deger) values (ad, left(btrim(deger), 200))
    on conflict on constraint arsiv_ayar_pkey do update set deger = excluded.deger, updated_at = now();
end $$;

-- 11) İzinler
revoke all on table ozel.arsiv_bolum, ozel.arsiv_belge, ozel.arsiv_dosya, ozel.arsiv_defter, ozel.arsiv_hatirlatma, ozel.arsiv_ayar from public, anon, authenticated;
revoke all on function ozel.arsiv_yetki(text) from public, anon, authenticated;
-- yalnız Edge Function (service_role): dosya yolları ve silme
revoke all on function public.arsiv_yollar(text, bigint[]), public.arsiv_dosya_sil(text, bigint), public.arsiv_belge_sil(text, bigint) from public, anon, authenticated;
grant execute on function public.arsiv_yollar(text, bigint[]), public.arsiv_dosya_sil(text, bigint), public.arsiv_belge_sil(text, bigint) to service_role;
-- panel (yetkiyi fonksiyonun içinde forum_yetki denetler)
revoke all on function public.arsiv_veri(text), public.arsiv_bolum_kaydet(text, int, text, text, text), public.arsiv_bolum_sil(text, int),
  public.arsiv_bolum_tasi(text, int, int), public.arsiv_belge_kaydet(text, bigint, int, text, date, text, numeric, text),
  public.arsiv_dosya_ekle(text, bigint, text, text, text, text, int, int, int), public.arsiv_defter_kaydet(text, int, text, date, text, text, text),
  public.arsiv_defter_sil(text, int), public.arsiv_hatirlatma_kaydet(text, int, text, date, text, text, boolean), public.arsiv_hatirlatma_sil(text, int),
  public.arsiv_ayar_kaydet(text, text, text) from public;
grant execute on function public.arsiv_veri(text), public.arsiv_bolum_kaydet(text, int, text, text, text), public.arsiv_bolum_sil(text, int),
  public.arsiv_bolum_tasi(text, int, int), public.arsiv_belge_kaydet(text, bigint, int, text, date, text, numeric, text),
  public.arsiv_dosya_ekle(text, bigint, text, text, text, text, int, int, int), public.arsiv_defter_kaydet(text, int, text, date, text, text, text),
  public.arsiv_defter_sil(text, int), public.arsiv_hatirlatma_kaydet(text, int, text, date, text, text, boolean), public.arsiv_hatirlatma_sil(text, int),
  public.arsiv_ayar_kaydet(text, text, text) to anon, authenticated;
grant execute on function public.forum_yetki(text) to service_role;
