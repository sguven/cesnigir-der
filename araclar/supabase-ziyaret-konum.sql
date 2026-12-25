-- Ziyaretçi il/ülke sayacı (7 Aralık 2026). Supabase SQL Editor'de bir kez çalıştırın. Tekrar çalıştırmak zarar vermez.
--
-- Ne sayar: her gün (İstanbul saatiyle), siteye hangi ilden / ülkeden kaç tarayıcının girdiği. Her tarayıcı günde en çok bir kez sayılır
--   (sitedeki app.js konumSayaci; yönetim panelini açmış cihazlar hiç sayılmaz).
-- Gizlilik: yalnız (gün, ülke, il, mobil hat mı) → sayı tutulur. IP, tarayıcı bilgisi, kimlik, çerez SAKLANMAZ.
--   İli Edge Function "ziyaret" bulur ve yalnız ziyaret_ekle'yi çağırır. Kayıtlar 400 gün sonra silinir.
-- Panel: konum_sayac(anahtar) yalnız yöneticiye (forum_yetki) bugün ve son 7 günün en çok 10 il/ülkesini verir.

create schema if not exists ozel;

create table if not exists ozel.ziyaret_konum (
  gun date not null,
  ulke text not null default '',     -- iki harfli ülke kodu (TR, DE, US…); bilinmiyorsa ''
  il text not null default '',       -- yalnız Türkiye için; bulunamadıysa ''
  mobil boolean not null default false,   -- mobil hat (Turkcell, Vodafone, Türk Telekom mobil): il bilgisi yaklaşıktır
  sayi int not null default 0,
  primary key (gun, ulke, il, mobil)
);
revoke all on ozel.ziyaret_konum from public, anon, authenticated;

-- Edge Function "ziyaret" çağırır (service_role). Ziyaretçi doğrudan çağıramaz.
create or replace function public.ziyaret_ekle(p_ulke text, p_il text, p_mobil boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare g date := (now() at time zone 'Europe/Istanbul')::date;
begin
  insert into ozel.ziyaret_konum (gun, ulke, il, mobil, sayi)
  values (g, left(coalesce(p_ulke, ''), 2), left(coalesce(p_il, ''), 40), coalesce(p_mobil, false), 1)
  on conflict (gun, ulke, il, mobil) do update set sayi = ozel.ziyaret_konum.sayi + 1;
end $$;
revoke all on function public.ziyaret_ekle(text, text, boolean) from public, anon, authenticated;
grant execute on function public.ziyaret_ekle(text, text, boolean) to service_role;

-- İki tarih arası özet: Türkiye illere, diğer ülkeler ülke olarak. Her satır: ad (il adı ya da ülke kodu),
-- tur ('il' | 'ulke' | 'tr' = Türkiye ama il bulunamadı | 'yok' = ülke bilinmiyor), sayi, mobil (bunun kaçı mobil hattan)
create or replace function ozel.konum_ozet(bas date, son date)
returns table (ad text, tur text, sayi bigint, mobil bigint)
language sql stable set search_path = '' as $$
  select case when z.ulke = 'TR' then z.il else z.ulke end,
         case when z.ulke = 'TR' and z.il <> '' then 'il' when z.ulke = 'TR' then 'tr' when z.ulke <> '' then 'ulke' else 'yok' end,
         sum(z.sayi), sum(z.sayi) filter (where z.mobil)
    from ozel.ziyaret_konum z
   where z.gun between bas and son
   group by 1, 2
   order by 3 desc, 1
$$;
revoke all on function ozel.konum_ozet(date, date) from public, anon, authenticated;

-- Panel: bugün ve son 7 gün (bugün dahil), en çok 10'ar satır, ayrıca günlük toplamlar.
create or replace function public.konum_sayac(anahtar text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare bugun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  delete from ozel.ziyaret_konum where gun < bugun - 400;
  return jsonb_build_object(
    'bugun', bugun,
    'gunluk', (select coalesce(jsonb_agg(jsonb_build_object('gun', x.gun, 'sayi', x.sayi) order by x.gun desc), '[]'::jsonb) from (
       select d.gun, coalesce(sum(z.sayi), 0) as sayi
         from (select bugun - i as gun from generate_series(0, 6) i) d
         left join ozel.ziyaret_konum z on z.gun = d.gun
        group by d.gun) x),
    'b', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select * from ozel.konum_ozet(bugun, bugun) limit 10) x),
    'h', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (select * from ozel.konum_ozet(bugun - 6, bugun) limit 10) x),
    'b_toplam', (select coalesce(sum(z.sayi), 0) from ozel.ziyaret_konum z where z.gun = bugun),
    'h_toplam', (select coalesce(sum(z.sayi), 0) from ozel.ziyaret_konum z where z.gun between bugun - 6 and bugun)
  );
end $$;
revoke all on function public.konum_sayac(text) from public;
grant execute on function public.konum_sayac(text) to anon, authenticated;
