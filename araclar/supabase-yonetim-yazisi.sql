-- "Dernek Yönetiminden": yönetim panelinden yazılan yazı, cevap ve yorumların işareti (24 Aralık 2026)
-- Önce araclar/supabase-meydan.sql (forum_yetki) kurulmuş olmalı. Tekrar çalıştırmak zararsızdır.
--  * Ziyaretçi "yonetim" sütununa yazamaz: ekleme izni sütun sütun verilmiştir ve bu sütun o listede yoktur.
--  * İşareti yalnız forum_yonetim_yaz koyar; o da panelin giriş anahtarını forum_yetki ile denetler.

alter table public.forum_konular add column if not exists yonetim boolean not null default false;
alter table public.forum_cevaplar add column if not exists yonetim boolean not null default false;
alter table public.yorumlar add column if not exists yonetim boolean not null default false;

-- Panel: dernek yönetimi adına yazar, onay beklemeden yayınlar; yeni kaydın numarasını döndürür
create or replace function public.forum_yonetim_yaz(anahtar text, tur text, kayit jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_ad constant text := 'Çeşnigir-Der Yönetimi';
  v_foto text[] := coalesce((select array_agg(f) from jsonb_array_elements_text(coalesce(kayit -> 'fotolar', '[]'::jsonb)) f), '{}');
  v_id bigint;
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  if tur = 'konu' then
    insert into public.forum_konular (kategori, baslik, metin, ad, fotolar, durum, yonetim)
      values (kayit ->> 'kategori', kayit ->> 'baslik', kayit ->> 'metin', v_ad, v_foto, 'yayinda', true) returning id into v_id;
  elsif tur = 'cevap' then
    insert into public.forum_cevaplar (konu_id, metin, ad, fotolar, durum, yonetim)
      values ((kayit ->> 'konu_id')::bigint, kayit ->> 'metin', v_ad, v_foto, 'yayinda', true) returning id into v_id;
    update public.forum_konular set son_hareket = now() where id = (kayit ->> 'konu_id')::bigint;
  elsif tur = 'yorum' then
    insert into public.yorumlar (hedef_tur, hedef, hedef_baslik, metin, ad, durum, yonetim)
      values (kayit ->> 'hedef_tur', kayit ->> 'hedef', kayit ->> 'hedef_baslik', kayit ->> 'metin', v_ad, 'yayinda', true) returning id into v_id;
  else
    raise exception 'bilinmeyen tür';
  end if;
  return v_id;
end $$;
revoke all on function public.forum_yonetim_yaz(text, text, jsonb) from public;
grant execute on function public.forum_yonetim_yaz(text, text, jsonb) to anon, authenticated;

-- Yönetimin bu özellikten önce ziyaretçi formundan yazdığı tek cevap (taş bina yazısı)
update public.forum_cevaplar set yonetim = true where id = 6 and ad = 'Çeşnigir-Der Yönetimi';

notify pgrst, 'reload schema';
