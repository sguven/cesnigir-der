-- Oyun Odası günlük sayacı (6 Aralık 2026). Önce araclar/supabase-okey.sql kurulmuş olmalı.
-- Supabase SQL Editor'de bir kez çalıştırın. Tekrar çalıştırmak zarar vermez.
--
-- Ne sayar: her gün (İstanbul saatiyle) kaç farklı GERÇEK kişinin, hangi oyunda, oyunu süren bir masada oturduğunu. Botlar sayılmaz.
-- Gizlilik: isim, IP, takma ad, masa no saklanmaz. Kişi yerine yalnız md5(oyuncu kodu + gün) tutulur; bu değer her gün değişir,
--   bu yüzden bir kişinin hangi günler oynadığı bile birbirine bağlanamaz. Kayıtlar 35 gün sonra silinir.
-- Nasıl: oyunun hakemi (Edge Function "okey") her hamleyi okey_yaz ile yazar. okey_yaz'a bir satır eklendi: masada oyun
--   sürüyorsa oturan her gerçek oyuncu için o güne bir kayıt (zaten varsa hiçbir şey yapmaz). Sayaç hata verirse hamle yine yazılır.
--   Edge Function'a dokunulmaz, yeniden yüklemek gerekmez.
-- Panel: oyun_sayac(anahtar) yalnız yöneticiye (forum_yetki) bugünün ve son 7 günün sayılarını verir.

create table if not exists ozel.oyun_gunluk (
  gun date not null,
  tur text not null,
  kisi text not null,          -- md5(oyuncu kodu || gün): günden güne değişir
  primary key (gun, tur, kisi)
);
revoke all on ozel.oyun_gunluk from public, anon, authenticated;

create or replace function public.okey_yaz(masa smallint, eski int, yeni_koltuk jsonb, yeni_oyun jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int; g date; t text;
begin
  update ozel.okey_masa set koltuk = yeni_koltuk, oyun = yeni_oyun, surum = surum + 1, guncel = now()
   where no = masa and surum = eski
   returning tur into t;
  get diagnostics n = row_count;
  if n = 1 then
    begin
      perform realtime.send(jsonb_build_object('masa', masa), 'masa', 'okey', false);
    exception when others then null;
    end;
    -- günlük sayaç: oyun sürüyorsa oturan gerçek oyuncular
    if yeni_oyun is not null and yeni_oyun ? 'eller' then
      begin
        g := (now() at time zone 'Europe/Istanbul')::date;
        insert into ozel.oyun_gunluk (gun, tur, kisi)
        select g, t, md5((x ->> 'k') || '|' || g::text)
          from jsonb_array_elements(yeni_koltuk) x
         where jsonb_typeof(x) = 'object' and not coalesce((x ->> 'bot')::boolean, false) and coalesce(x ->> 'k', '') <> ''
        on conflict do nothing;
      exception when others then null;
      end;
    end if;
  end if;
  return n = 1;
end $$;
revoke all on function public.okey_yaz(smallint, int, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.okey_yaz(smallint, int, jsonb, jsonb) to service_role;

-- Panel: son 7 gün (bugün dahil), her gün için tekil oyuncu ve oyun türüne göre oyuncu sayısı
create or replace function public.oyun_sayac(anahtar text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare bugun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  delete from ozel.oyun_gunluk where gun < bugun - 35;
  return jsonb_build_object('bugun', bugun, 'gunler', coalesce((
    select jsonb_agg(jsonb_build_object(
             'gun', d.gun,
             'kisi', (select count(distinct o.kisi) from ozel.oyun_gunluk o where o.gun = d.gun),
             'tur', coalesce((select jsonb_object_agg(x.tur, x.n) from (select o.tur, count(*) n from ozel.oyun_gunluk o where o.gun = d.gun group by o.tur) x), '{}'::jsonb)
           ) order by d.gun desc)
      from (select (bugun - i) as gun from generate_series(0, 6) i) d), '[]'::jsonb));
end $$;
revoke all on function public.oyun_sayac(text) from public;
grant execute on function public.oyun_sayac(text) to anon, authenticated;

-- 11 Aralık 2026: Çeşnigir Strike ve Toros Sürüşü (3D köy, hakem yok). 3D sayfa Oyun/Toros moduna girince bir kez çağırır.
-- Aynı tabloya yazar (tablo değişmez). kod: cihazın rastgele kodu; saklanan yalnız md5(kod || gün). Yalnız bu iki tür kabul edilir.
create or replace function public.oyun_say(tur text, kod text) returns void
language plpgsql security definer set search_path = '' as $$
declare g date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if tur not in ('strike', 'toros') or kod is null or length(kod) not between 6 and 64 then return; end if;
  insert into ozel.oyun_gunluk (gun, tur, kisi) values (g, tur, md5(kod || '|' || g::text)) on conflict do nothing;
end $$;
revoke all on function public.oyun_say(text, text) from public;
grant execute on function public.oyun_say(text, text) to anon, authenticated;
