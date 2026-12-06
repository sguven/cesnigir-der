-- Oyun Odası (eski adı Köy Kahvesi): masaları oyuncular açar; masanın içinde sohbet.
-- Önce araclar/supabase-kahve.sql ve araclar/supabase-okey.sql kurulmuş olmalı. Tekrar çalıştırılabilir.
--
--  * Hazır (sabit) masalar kalkar. "Masa aç" ile oyuncu oyun türünü seçer, okey_ac yeni bir masa numarası verir.
--    Numaralar sıradan gelir (13, 14, …), 30000'den sonra başa döner; davet bağlantısı #/oyun/<no>.
--  * Lobi yalnız içinde insan oturan ve son 10 dakikada hareket olan masaları gösterir.
--  * Bir günden eski masalar ve 30 dakikadır kimsenin oturmadığı masalar yeni masa açılırken silinir.
--  * Sohbet mesajlarına "masa" sütunu eklenir: boş = genel sohbet, sayı = o masanın sohbeti.
--    Aynı süzgeçler (küfür, bağlantı, telefon, hız), aynı bildirim ve aynı yönetici işlemleri geçerlidir.

/* ------------------------------------------------------------------ masalar */

-- Eski sabit masalar: kimse oturmuyorsa silinir (4 Aralık'ta hepsi boştu)
delete from ozel.okey_masa m
 where not exists (select 1 from jsonb_array_elements(m.koltuk) x
                    where x <> 'null'::jsonb and not coalesce((x ->> 'bot')::boolean, false))
    or m.guncel < now() - interval '10 minutes';

create sequence if not exists ozel.okey_masa_no minvalue 1 maxvalue 30000 cycle;
select setval('ozel.okey_masa_no', greatest(12, coalesce((select max(no) from ozel.okey_masa), 0)));

-- Yeni masa (yalnız Edge Function). Cevap: masa numarası ya da { hata }
create or replace function public.okey_ac(tur text, kisi text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n int; d int := 0;
begin
  if tur not in ('duz', '101', 'pisti', 'bric', 'batak', 'king') then return jsonb_build_object('hata', 'Oyun yok.'); end if;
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

-- Lobi: açık masalar (eller yok)
create or replace function public.okey_lobi() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'no', m.no, 'tur', m.tur,
    'koltuk', (select jsonb_agg(case when x is null or x = 'null'::jsonb then null
                                     else jsonb_build_object('ad', x ->> 'ad', 'bot', coalesce((x ->> 'bot')::boolean, false)) end order by i)
                 from jsonb_array_elements(m.koltuk) with ordinality as e(x, i)),
    'oyunda', m.oyun is not null and m.oyun ? 'eller',
    'el', coalesce((m.oyun ->> 'el')::int, 0)
  ) order by m.no desc), '[]'::jsonb)
  from ozel.okey_masa m
  where m.guncel > now() - interval '10 minutes'
    and exists (select 1 from jsonb_array_elements(m.koltuk) x where x <> 'null'::jsonb and not coalesce((x ->> 'bot')::boolean, false))
$$;

revoke all on function public.okey_ac(text, text) from public, anon, authenticated;
grant execute on function public.okey_ac(text, text) to service_role;
grant execute on function public.okey_lobi() to anon, authenticated, service_role;

/* ------------------------------------------------------------------ masa sohbeti */

alter table ozel.kahve_mesaj add column if not exists masa int;
create index if not exists kahve_mesaj_masa on ozel.kahve_mesaj (masa, id desc) where masa is not null;

create or replace function ozel.kahve_haber(masa int default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform realtime.send(jsonb_build_object('t', extract(epoch from now())::bigint, 'masa', masa), 'yeni', 'kahve', false);
  exception when others then null;
  end;
end $$;
drop function if exists ozel.kahve_haber();

-- Son mesajlar: masa boşsa genel sohbet (60 mesaj, 30 gün), masa varsa o masanın son 12 saati (60 mesaj)
drop function if exists public.kahve_son();
create or replace function public.kahve_son(masa int default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'ad', m.ad, 'metin', m.metin, 'zaman', m.created_at, 'k', left(m.kisi, 8)) order by m.id), '[]'::jsonb)
  from (select * from ozel.kahve_mesaj x
         where x.durum = 'yayinda' and x.masa is not distinct from kahve_son.masa
           and x.created_at > now() - case when kahve_son.masa is null then interval '30 days' else interval '12 hours' end
         order by x.id desc limit 60) m
$$;

drop function if exists public.kahve_yaz(text, text);
create or replace function public.kahve_yaz(jeton text, metin text, masa int default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k ozel.kahve_kisi := ozel.kahve_kisi_bul(jeton);
  t text := btrim(regexp_replace(coalesce(metin, ''), '[\r\n\t]+', ' ', 'g'));
  ip text := ozel.kahve_ip_ozet();
begin
  if k.ozet is null then return jsonb_build_object('hata', 'Adınız bulunamadı. Lütfen sayfayı yenileyip adınızı yeniden yazın.', 'kod', 'jeton'); end if;
  if k.susturma is not null and k.susturma > now() then
    return jsonb_build_object('hata', case when k.susturma > now() + interval '1 year' then 'Yönetim sizi sohbetten çıkardı.'
                                         else 'Yönetim sizi bir süre susturdu. ' || to_char(k.susturma at time zone 'Europe/Istanbul', 'DD.MM HH24:MI') || ' sonrasında yazabilirsiniz.' end);
  end if;
  if exists (select 1 from ozel.kahve_engel e where e.ip_ozet = ip and e.bitis > now()) then
    return jsonb_build_object('hata', 'Yönetim sizi sohbetten çıkardı.');
  end if;
  if kahve_yaz.masa is not null and not exists (select 1 from ozel.okey_masa o where o.no = kahve_yaz.masa) then
    return jsonb_build_object('hata', 'Bu masa kapanmış.');
  end if;
  if char_length(t) < 1 then return jsonb_build_object('hata', 'Mesaj boş.'); end if;
  if char_length(t) > 300 then return jsonb_build_object('hata', 'Mesaj en çok 300 harf olabilir.'); end if;
  if k.son_yazma is not null and k.son_yazma > now() - interval '3 seconds' then
    return jsonb_build_object('hata', 'Biraz yavaş: birkaç saniye sonra yazın.');
  end if;
  if (select count(*) from ozel.kahve_mesaj m where m.kisi = k.ozet and m.created_at > now() - interval '5 minutes') >= 15 then
    return jsonb_build_object('hata', 'Çok sık yazdınız. Birkaç dakika sonra tekrar deneyin.');
  end if;
  if exists (select 1 from ozel.kahve_mesaj m where m.kisi = k.ozet and m.metin = t and m.created_at > now() - interval '2 minutes') then
    return jsonb_build_object('hata', 'Bu mesajı az önce yazdınız.');
  end if;
  if ozel.kahve_kufur(t) then return jsonb_build_object('hata', 'Mesajınızda uygun olmayan bir söz var. Lütfen düzeltip yeniden yazın.'); end if;
  if t ~* '(https?://|www\.|\m[a-z0-9-]+\.(com|net|org|tr|me|ly|io|link|xyz|info|biz)\M|t\.me/|wa\.me/)' then
    return jsonb_build_object('hata', 'Sohbete internet bağlantısı yazılamaz.');
  end if;
  if regexp_replace(t, '[\s().+-]', '', 'g') ~ '\d{10,}' then
    return jsonb_build_object('hata', 'Güvenliğiniz için sohbete telefon numarası yazılamaz.');
  end if;
  insert into ozel.kahve_mesaj (kisi, ad, metin, masa) values (k.ozet, k.ad, t, kahve_yaz.masa);
  update ozel.kahve_kisi set son_yazma = now(), ip_ozet = ip where ozet = k.ozet;
  delete from ozel.kahve_mesaj where created_at < now() - interval '30 days';
  delete from ozel.kahve_kisi x where coalesce(x.son_yazma, x.created_at) < now() - interval '90 days'
    and (x.susturma is null or x.susturma < now());
  perform ozel.kahve_haber(kahve_yaz.masa);
  return jsonb_build_object('ok', true);
end $$;

-- Bildir / yönetim: kahve_haber artık masa alıyor; aynı gövdeler, haber genel kanala gider (sayfalar yeniden çeker)
create or replace function public.kahve_bildir(jeton text, mesaj bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k ozel.kahve_kisi := ozel.kahve_kisi_bul(jeton);
  n int; kim text; ms int;
begin
  kim := coalesce(k.ozet, 'ip:' || ozel.kahve_ip_ozet());
  insert into ozel.kahve_bildirim (mesaj_id, kisi) select mesaj, kim
    where exists (select 1 from ozel.kahve_mesaj m where m.id = mesaj and m.durum = 'yayinda' and m.kisi <> coalesce(k.ozet, ''))
    on conflict do nothing;
  select count(*) into n from ozel.kahve_bildirim b where b.mesaj_id = mesaj;
  update ozel.kahve_mesaj set bildirim = n, durum = case when n >= 3 and durum = 'yayinda' then 'gizli' else durum end where id = mesaj
    returning masa into ms;
  if n >= 3 then perform ozel.kahve_haber(ms); end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.kahve_yonetim(anahtar text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  return jsonb_build_object(
    'mesajlar', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'ad', m.ad, 'metin', m.metin, 'zaman', m.created_at, 'durum', m.durum,
                            'bildirim', m.bildirim, 'k', left(m.kisi, 8), 'susturma', k.susturma, 'masa', m.masa) order by m.id desc)
                          from (select * from ozel.kahve_mesaj where durum <> 'silindi' order by id desc limit 150) m
                          join ozel.kahve_kisi k on k.ozet = m.kisi), '[]'::jsonb),
    'susturulanlar', coalesce((select jsonb_agg(jsonb_build_object('k', left(k.ozet, 8), 'ad', k.ad, 'susturma', k.susturma) order by k.susturma desc)
                          from ozel.kahve_kisi k where k.susturma > now()), '[]'::jsonb)
  );
end $$;

create or replace function public.kahve_islem(anahtar text, islem text, mesaj bigint default null, kisi text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m ozel.kahve_mesaj; ko text;
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  if mesaj is not null then select * into m from ozel.kahve_mesaj where id = mesaj; ko := m.kisi; end if;
  if ko is null and kisi ~ '^[0-9a-f]{8}$' then select ozet into ko from ozel.kahve_kisi where left(ozet, 8) = kisi limit 1; end if;
  if ko is null then raise exception 'kayıt yok' using errcode = 'P0002'; end if;
  if islem = 'sil' then update ozel.kahve_mesaj set durum = 'silindi' where id = mesaj;
  elsif islem = 'geri' then update ozel.kahve_mesaj set durum = 'yayinda', bildirim = 0 where id = mesaj; delete from ozel.kahve_bildirim where mesaj_id = mesaj;
  elsif islem = 'sustur' then
    update ozel.kahve_kisi set susturma = now() + interval '1 day' where ozet = ko;
    if mesaj is not null then update ozel.kahve_mesaj set durum = 'silindi' where id = mesaj; end if;
  elsif islem = 'engelle' then
    update ozel.kahve_kisi set susturma = now() + interval '100 years' where ozet = ko;
    insert into ozel.kahve_engel (ip_ozet, bitis) select ip_ozet, now() + interval '30 days' from ozel.kahve_kisi where ozet = ko
      on conflict (ip_ozet) do update set bitis = excluded.bitis;
    update ozel.kahve_mesaj x set durum = 'silindi' where x.kisi = ko and x.created_at > now() - interval '1 day';
  elsif islem = 'ac' then
    update ozel.kahve_kisi set susturma = null where ozet = ko;
    delete from ozel.kahve_engel where ip_ozet = (select ip_ozet from ozel.kahve_kisi where ozet = ko);
  else raise exception 'bilinmeyen işlem' using errcode = '22023';
  end if;
  perform ozel.kahve_haber(m.masa);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function ozel.kahve_haber(int) from public, anon, authenticated;
revoke all on function public.kahve_son(int), public.kahve_yaz(text, text, int) from public;
grant execute on function public.kahve_son(int), public.kahve_yaz(text, text, int), public.kahve_bildir(text, bigint),
  public.kahve_yonetim(text), public.kahve_islem(text, text, bigint, text) to anon, authenticated;
