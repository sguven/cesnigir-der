-- Oyun Odası: tavla masası (5 Aralık 2026). Önce araclar/supabase-okey.sql ve araclar/supabase-oyun-odasi.sql kurulmuş olmalı.
-- Supabase SQL Editor'de bir kez çalıştırın. Tekrar çalıştırmak zarar vermez.
--  * Masa türlerine 'tavla' eklenir (2 kişilik; kurallar ve bot: supabase/functions/okey/tavla.mjs).
--  * okey_ac (yeni masa) 'tavla' türünü de kabul eder. Başka hiçbir şey değişmez.

alter table ozel.okey_masa drop constraint if exists okey_masa_tur_check;
alter table ozel.okey_masa add constraint okey_masa_tur_check check (tur in ('duz', '101', 'pisti', 'bric', 'batak', 'king', 'tavla'));

create or replace function public.okey_ac(tur text, kisi text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n int; d int := 0;
begin
  if tur not in ('duz', '101', 'pisti', 'bric', 'batak', 'king', 'tavla') then return jsonb_build_object('hata', 'Oyun yok.'); end if;
  -- temizlik
  delete from ozel.okey_masa m where m.guncel < now() - interval '1 day'
     or (m.guncel < now() - interval '30 minutes' and not exists (select 1 from jsonb_array_elements(m.koltuk) x
          where x <> 'null'::jsonb and not coalesce((x ->> 'bot')::boolean, false)));
  -- bir kişi aynı anda en çok 3 masa açık tutabilir
  if (select count(*) from ozel.okey_masa m where m.guncel > now() - interval '10 minutes'
        and exists (select 1 from jsonb_array_elements(m.koltuk) x where x ->> 'k' = kisi and not coalesce((x ->> 'bot')::boolean, false))) >= 3 then
    return jsonb_build_object('hata', 'Zaten açık masalarınız var. Önce onlardan kalkın.');
  end if;
  if (select count(*) from ozel.okey_masa) >= 200 then return jsonb_build_object('hata', 'Şu an çok masa açık, biraz sonra deneyin.'); end if;
  loop
    n := nextval('ozel.okey_masa_no');
    exit when not exists (select 1 from ozel.okey_masa where no = n);
    d := d + 1; if d > 300 then return jsonb_build_object('hata', 'Masa açılamadı.'); end if;
  end loop;
  insert into ozel.okey_masa (no, tur) values (n, tur);
  return jsonb_build_object('no', n);
end $$;

revoke all on function public.okey_ac(text, text) from public, anon, authenticated;
grant execute on function public.okey_ac(text, text) to service_role;
