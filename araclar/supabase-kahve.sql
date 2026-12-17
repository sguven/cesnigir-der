-- Köy Kahvesi: sitedeki canlı sohbet odası (#/kahve).
-- Önce araclar/supabase-meydan.sql (forum_yetki) ve araclar/supabase-uyeler.sql (ozel.istek_ip) kurulmuş olmalı.
--
-- Nasıl çalışır:
--  * Herkes takma adla yazar. kahve_katil(ad) rastgele bir "jeton" verir; telefon onu saklar, veritabanında yalnız özeti durur.
--  * kahve_yaz(jeton, metin): uzunluk, hız sınırı (3 sn'de 1, 5 dakikada 15), küfür, bağlantı ve telefon numarası süzgeci.
--    Yazılan mesajdan sonra Realtime "kahve" kanalına "yeni" haberi gider; sayfalar listeyi kahve_son() ile yeniden çeker.
--    (Haber yalnız bir işarettir: biri kanala sahte haber atsa da ekrana sahte mesaj düşmez.)
--  * Bildir: 3 farklı kişi bildirirse mesaj kendiliğinden gizlenir, yönetici panelde geri açabilir ya da silebilir.
--  * Yönetici (panel, forum_yetki): sil, geri aç, 1 gün sustur, kalıcı engelle (kişi + adres), susturmayı kaldır.
--  * Mesajlar 30 gün sonra silinir. IP adresi açık hâliyle saklanmaz, yalnız tek yönlü özeti (engelleme için) tutulur.
--  * Tablolar "ozel" şemasında: dışarıdan doğrudan okunamaz, yalnız aşağıdaki fonksiyonlarla erişilir.

create schema if not exists ozel;
revoke all on schema ozel from public, anon, authenticated;

create table if not exists ozel.kahve_kisi (
  ozet text primary key,                      -- jetonun sha256 özeti
  ad text not null,
  ad_anahtar text not null,                   -- karşılaştırma için sadeleştirilmiş ad
  ip_ozet text not null,
  susturma timestamptz,                       -- bu zamana kadar yazamaz
  created_at timestamptz not null default now(),
  son_yazma timestamptz
);
create index if not exists kahve_kisi_ad on ozel.kahve_kisi (ad_anahtar);
create index if not exists kahve_kisi_ip on ozel.kahve_kisi (ip_ozet, created_at);

create table if not exists ozel.kahve_mesaj (
  id bigserial primary key,
  kisi text not null references ozel.kahve_kisi(ozet) on delete cascade,
  ad text not null,
  metin text not null check (char_length(metin) between 1 and 300),
  durum text not null default 'yayinda' check (durum in ('yayinda', 'gizli', 'silindi')),
  bildirim int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists kahve_mesaj_zaman on ozel.kahve_mesaj (created_at desc);
create index if not exists kahve_mesaj_kisi on ozel.kahve_mesaj (kisi, created_at desc);

create table if not exists ozel.kahve_bildirim (
  mesaj_id bigint not null references ozel.kahve_mesaj(id) on delete cascade,
  kisi text not null,
  primary key (mesaj_id, kisi)
);

create table if not exists ozel.kahve_engel (
  ip_ozet text primary key,
  bitis timestamptz not null
);

/* ------------------------------------------------------------------ yardımcılar (dışarıya açık değil) */

-- Türkçe harfleri ve rakamla yazılmış harfleri sadeleştirir: "Ş1kt1r" -> "siktir"
create or replace function ozel.kahve_sade(x text) returns text language sql immutable as $$
  select regexp_replace(
           translate(lower(translate(coalesce(x, ''), 'ÇĞIİÖŞÜ', 'çğıiöşü')), 'çğıöşüâîû0134@$5', 'cgiosuaiuoieaass'),
           '(.)\1+', '\1', 'g')
$$;

-- Uygunsuz söz var mı? Kelime kelime bakar (ör. "sıkıntı" ya da "götürmek" takılmaz).
create or replace function ozel.kahve_kufur(x text) returns boolean language plpgsql immutable as $$
declare
  w text;
  -- kahve_sade art arda gelen harfleri teke indirir ("yarrak" -> "yarak"), bu yüzden listeler tek harfli yazılır.
  -- "sık", "sıkıntı", "sıkışmak", "götürmek" gibi temiz kelimeler takılmasın diye kısa kökler yalnız tam kelime olarak aranır.
  tam text[] := array['amk','amq','aq','mk','oc','pic','got','gotu','gote','gotun','sikik','sikim','yarak','am','amcik','amina',
                      'ibne','pust','kahpe','gavat','yavsak','pezevenk','orospu','orosbu','kaltak','surtuk','dalyarak'];
  bas text[] := array['orospu','orosbu','siktir','sikerim','sikeyim','amcik','aminak','yarag','yarak','pezeven',
                      'kahpe','gavat','yavsak','dalyarak','ibne','pust','kaltak','surtuk','serefsiz','haysiyetsiz','namussuz'];
  b text;
begin
  foreach w in array regexp_split_to_array(ozel.kahve_sade(x), '[^a-z]+') loop
    continue when w = '';
    if w = any(tam) then return true; end if;
    foreach b in array bas loop
      if left(w, char_length(b)) = b then return true; end if;
    end loop;
  end loop;
  -- harfleri boşlukla ayırarak yazılanlar: "s i k t i r", "o r o s p u" (yalnız temiz cümlede rastlanmayan uzun kelimeler)
  w := regexp_replace(ozel.kahve_sade(x), '[^a-z]', '', 'g');
  if w ~ '(siktir|orospu|orosbu|pezevenk)' then return true; end if;
  return false;
end $$;

create or replace function ozel.kahve_ip_ozet() returns text language sql stable set search_path = '' as $$
  select encode(extensions.digest('kahve:' || ozel.istek_ip(), 'sha256'), 'hex')
$$;

create or replace function ozel.kahve_haber() returns void language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform realtime.send(jsonb_build_object('t', extract(epoch from now())::bigint), 'yeni', 'kahve', false);
  exception when others then null;   -- Realtime'a ulaşılamazsa sayfalar zaten belli aralıklarla yeniler
  end;
end $$;

create or replace function ozel.kahve_kisi_bul(jeton text) returns ozel.kahve_kisi
language plpgsql stable security definer set search_path = '' as $$
declare k ozel.kahve_kisi;
begin
  if jeton is null or jeton !~ '^[0-9a-f]{48}$' then return null; end if;
  select * into k from ozel.kahve_kisi where ozet = encode(extensions.digest(jeton, 'sha256'), 'hex');
  return k;
end $$;

/* ------------------------------------------------------------------ ziyaretçi tarafı */

-- Son 60 mesaj (eskiden yeniye). Herkes okuyabilir.
create or replace function public.kahve_son() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'ad', m.ad, 'metin', m.metin, 'zaman', m.created_at, 'k', left(m.kisi, 8)) order by m.id), '[]'::jsonb)
  from (select * from ozel.kahve_mesaj where durum = 'yayinda' and created_at > now() - interval '30 days' order by id desc limit 60) m
$$;

-- Takma adla katıl ya da adını değiştir. Cevap: { ok, jeton, ad, k } ya da { hata }
create or replace function public.kahve_katil(ad text, jeton text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a text := regexp_replace(btrim(coalesce(ad, '')), '\s+', ' ', 'g');
  an text;
  k ozel.kahve_kisi := ozel.kahve_kisi_bul(jeton);
  ip text := ozel.kahve_ip_ozet();
  yeni text;
begin
  if char_length(a) < 2 or char_length(a) > 20 then return jsonb_build_object('hata', 'Adınız 2 ile 20 harf arasında olmalı.'); end if;
  if a !~ '^[[:alpha:]0-9 .''-]+$' then return jsonb_build_object('hata', 'Adınızda yalnız harf ve rakam kullanın.'); end if;
  an := ozel.kahve_sade(a);
  if ozel.kahve_kufur(a) then return jsonb_build_object('hata', 'Lütfen başka bir ad seçin.'); end if;
  if an ~ '(yonetic|admin|moderat|dernek|cesnigir|baskan|sistem|resmi)' then
    return jsonb_build_object('hata', 'Bu ad yönetime ayrılmış. Lütfen başka bir ad seçin.');
  end if;
  if exists (select 1 from ozel.kahve_kisi x where x.ad_anahtar = an and x.ozet is distinct from k.ozet
               and coalesce(x.son_yazma, x.created_at) > now() - interval '30 days') then
    return jsonb_build_object('hata', 'Bu adı başka biri kullanıyor. Sonuna köyünüzü ya da bir harf ekleyebilirsiniz (ör. "' || a || ' K.").');
  end if;
  if k.ozet is not null then
    update ozel.kahve_kisi set ad = a, ad_anahtar = an where ozet = k.ozet;
    return jsonb_build_object('ok', true, 'jeton', jeton, 'ad', a, 'k', left(k.ozet, 8));
  end if;
  if (select count(*) from ozel.kahve_kisi x where x.ip_ozet = ip and x.created_at > now() - interval '1 hour') >= 6 then
    return jsonb_build_object('hata', 'Çok fazla yeni ad açıldı. Lütfen biraz sonra deneyin.');
  end if;
  yeni := encode(extensions.gen_random_bytes(24), 'hex');
  insert into ozel.kahve_kisi (ozet, ad, ad_anahtar, ip_ozet) values (encode(extensions.digest(yeni, 'sha256'), 'hex'), a, an, ip);
  return jsonb_build_object('ok', true, 'jeton', yeni, 'ad', a, 'k', left(encode(extensions.digest(yeni, 'sha256'), 'hex'), 8));
end $$;

-- Mesaj yaz. Cevap: { ok } ya da { hata }
create or replace function public.kahve_yaz(jeton text, metin text) returns jsonb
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
  insert into ozel.kahve_mesaj (kisi, ad, metin) values (k.ozet, k.ad, t);
  update ozel.kahve_kisi set son_yazma = now(), ip_ozet = ip where ozet = k.ozet;
  delete from ozel.kahve_mesaj where created_at < now() - interval '30 days';
  delete from ozel.kahve_kisi x where coalesce(x.son_yazma, x.created_at) < now() - interval '90 days'
    and (x.susturma is null or x.susturma < now());
  perform ozel.kahve_haber();
  return jsonb_build_object('ok', true);
end $$;

-- Bildir. 3 farklı kişi bildirince mesaj gizlenir (yönetici geri açabilir).
create or replace function public.kahve_bildir(jeton text, mesaj bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k ozel.kahve_kisi := ozel.kahve_kisi_bul(jeton);
  n int;
  kim text;
begin
  -- adı olmayan da bildirebilsin; o zaman adresinin özetiyle sayılır
  kim := coalesce(k.ozet, 'ip:' || ozel.kahve_ip_ozet());
  insert into ozel.kahve_bildirim (mesaj_id, kisi) select mesaj, kim
    where exists (select 1 from ozel.kahve_mesaj m where m.id = mesaj and m.durum = 'yayinda' and m.kisi <> coalesce(k.ozet, ''))
    on conflict do nothing;
  select count(*) into n from ozel.kahve_bildirim b where b.mesaj_id = mesaj;
  update ozel.kahve_mesaj set bildirim = n, durum = case when n >= 3 and durum = 'yayinda' then 'gizli' else durum end where id = mesaj;
  if n >= 3 then perform ozel.kahve_haber(); end if;
  return jsonb_build_object('ok', true);
end $$;

/* ------------------------------------------------------------------ yönetim paneli (forum_yetki: GitHub giriş kodu) */

create or replace function public.kahve_yonetim(anahtar text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  return jsonb_build_object(
    'mesajlar', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'ad', m.ad, 'metin', m.metin, 'zaman', m.created_at, 'durum', m.durum,
                            'bildirim', m.bildirim, 'k', left(m.kisi, 8), 'susturma', k.susturma) order by m.id desc)
                          from (select * from ozel.kahve_mesaj where durum <> 'silindi' order by id desc limit 150) m
                          join ozel.kahve_kisi k on k.ozet = m.kisi), '[]'::jsonb),
    'susturulanlar', coalesce((select jsonb_agg(jsonb_build_object('k', left(k.ozet, 8), 'ad', k.ad, 'susturma', k.susturma) order by k.susturma desc)
                          from ozel.kahve_kisi k where k.susturma > now()), '[]'::jsonb)
  );
end $$;

-- islem: sil | geri | sustur (1 gün) | engelle (kalıcı, aynı adres de) | ac (susturmayı kaldır)
-- sil/geri/sustur/engelle bir mesaj numarasıyla (mesaj), ac kişinin kısa kimliğiyle (kisi: 8 harf) çalışır.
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
  perform ozel.kahve_haber();
  return jsonb_build_object('ok', true);
end $$;

revoke all on function ozel.kahve_sade(text), ozel.kahve_kufur(text), ozel.kahve_ip_ozet(), ozel.kahve_haber(), ozel.kahve_kisi_bul(text) from public, anon, authenticated;
revoke all on function public.kahve_son(), public.kahve_katil(text, text), public.kahve_yaz(text, text), public.kahve_bildir(text, bigint),
  public.kahve_yonetim(text), public.kahve_islem(text, text, bigint, text) from public;
grant execute on function public.kahve_son(), public.kahve_katil(text, text), public.kahve_yaz(text, text), public.kahve_bildir(text, bigint),
  public.kahve_yonetim(text), public.kahve_islem(text, text, bigint, text) to anon, authenticated;
