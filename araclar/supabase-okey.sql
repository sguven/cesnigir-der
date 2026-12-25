-- Okey masaları (#/okey). Önce araclar/supabase-kahve.sql kurulmuş olmalı (oyuncular Köy Kahvesi takma adıyla oturur).
--
-- Nasıl çalışır:
--  * Oyunun hakemi "okey" Edge Function'ıdır (supabase/functions/okey): taşları o karıştırır ve dağıtır, her hamleyi kurallara göre denetler.
--    Bütün eller veritabanında, dışarıya kapalı "ozel" şemasında durur; tarayıcıya yalnız oyuncunun kendi eli gider.
--  * Aşağıdaki fonksiyonları yalnız Edge Function (service_role) çağırabilir. Ziyaretçi yalnız okey_lobi ile masaların
--    özetini (kim oturuyor, oyun var mı) görür.
--  * Her yazışta masanın "surum" numarası artar; aynı anda iki hamle gelirse ikincisi reddedilir (Edge Function yeniden dener).
--  * Yazıştan sonra Realtime "okey" kanalına "masa" haberi gider; sayfalar masanın durumunu Edge Function'dan yeniden çeker.
--  * Para, bahis, ödül yok: puanlar yalnız o oyunun içindir.

create schema if not exists ozel;
revoke all on schema ozel from public, anon, authenticated;

create table if not exists ozel.okey_masa (
  no smallint primary key,
  tur text not null default 'duz' check (tur in ('duz', '101')),
  koltuk jsonb not null default '[null,null,null,null]'::jsonb,   -- her koltuk: null ya da { k, ad, bot, uzakta, gorulme }
  oyun jsonb,                                                      -- motor.mjs'nin oyun durumu (eller dahil); null = oyun yok
  surum int not null default 0,
  guncel timestamptz not null default now()
);
insert into ozel.okey_masa (no, tur) values (1, 'duz'), (2, 'duz'), (3, 'duz'), (4, 'duz') on conflict (no) do nothing;

-- Takma ad jetonundan oyuncu (Edge Function için)
create or replace function public.okey_kisi(jeton text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare k ozel.kahve_kisi := ozel.kahve_kisi_bul(jeton);
begin
  if k.ozet is null then return null; end if;
  return jsonb_build_object('k', left(k.ozet, 16), 'ad', k.ad, 'engelli', coalesce(k.susturma > now() + interval '1 year', false));
end $$;

create or replace function public.okey_oku(masa smallint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(m) from ozel.okey_masa m where m.no = masa
$$;

-- Yalnız okunan sürüm hâlâ geçerliyse yazar; yazdıysa true
create or replace function public.okey_yaz(masa smallint, eski int, yeni_koltuk jsonb, yeni_oyun jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update ozel.okey_masa set koltuk = yeni_koltuk, oyun = yeni_oyun, surum = surum + 1, guncel = now()
   where no = masa and surum = eski;
  get diagnostics n = row_count;
  if n = 1 then
    begin
      perform realtime.send(jsonb_build_object('masa', masa), 'masa', 'okey', false);
    exception when others then null;
    end;
  end if;
  return n = 1;
end $$;

-- Lobi: herkese açık özet (eller yok)
create or replace function public.okey_lobi() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'no', m.no, 'tur', m.tur,
    'koltuk', (select jsonb_agg(case when x is null or x = 'null'::jsonb then null
                                     else jsonb_build_object('ad', x ->> 'ad', 'bot', coalesce((x ->> 'bot')::boolean, false)) end order by i)
                 from jsonb_array_elements(m.koltuk) with ordinality as e(x, i)),
    'oyunda', m.oyun is not null and m.oyun ? 'eller',
    'el', coalesce((m.oyun ->> 'el')::int, 0),
    'eski', m.guncel < now() - interval '10 minutes'
  ) order by m.no), '[]'::jsonb)
  from ozel.okey_masa m
$$;

revoke all on function public.okey_kisi(text), public.okey_oku(smallint), public.okey_yaz(smallint, int, jsonb, jsonb), public.okey_lobi() from public, anon, authenticated;
grant execute on function public.okey_kisi(text), public.okey_oku(smallint), public.okey_yaz(smallint, int, jsonb, jsonb) to service_role;
grant execute on function public.okey_lobi() to anon, authenticated, service_role;

-- 101 okey (PR 3): masa 3 ve 4 101 okey olur (masada oyun yoksa)
update ozel.okey_masa set tur = '101' where no in (3, 4) and oyun is null;

-- Kart masaları (pişti, briç): aynı tablo ve aynı Edge Function; masa 5-6 pişti, 7-8 briç
alter table ozel.okey_masa drop constraint if exists okey_masa_tur_check;
alter table ozel.okey_masa add constraint okey_masa_tur_check check (tur in ('duz', '101', 'pisti', 'bric'));
insert into ozel.okey_masa (no, tur) values (5, 'pisti'), (6, 'pisti'), (7, 'bric'), (8, 'bric') on conflict (no) do nothing;

-- Batak: masa 9-10
alter table ozel.okey_masa drop constraint if exists okey_masa_tur_check;
alter table ozel.okey_masa add constraint okey_masa_tur_check check (tur in ('duz', '101', 'pisti', 'bric', 'batak'));
insert into ozel.okey_masa (no, tur) values (9, 'batak'), (10, 'batak') on conflict (no) do nothing;

-- King: masa 11-12
alter table ozel.okey_masa drop constraint if exists okey_masa_tur_check;
alter table ozel.okey_masa add constraint okey_masa_tur_check check (tur in ('duz', '101', 'pisti', 'bric', 'batak', 'king'));
insert into ozel.okey_masa (no, tur) values (11, 'king'), (12, 'king') on conflict (no) do nothing;
