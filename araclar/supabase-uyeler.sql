-- Üye girişi (kullanıcı adı + şifre) ve üyelere özel bölüm.
-- Önce araclar/supabase-meydan.sql kurulmuş olmalı (yönetici kontrolü forum_yetki oradan gelir).
--
-- Nasıl çalışır:
--  * "Üye ol" yok: hesapları yalnız yönetici panelden açar (uye_ekle). Şifreler bcrypt ile saklanır, okunamaz.
--  * Giriş: uye_giris(kullanici, sifre). Doğruysa rastgele bir oturum kodu döner (veritabanında yalnız özeti durur, 90 gün geçerli).
--  * Deneme engeli: aynı kullanıcı adıyla 5 hatalı denemede hesap 10 dakika kilitlenir;
--    aynı adresten (IP) 15 dakikada 20 hatalı deneme olursa o adres 15 dakika engellenir. Yönetici kilidi erken açabilir.
--    Hata durumunda istisna fırlatılmaz, cevap döner: böylece sayaç kaydı geri alınmaz.
--  * Roller: uye < kurul (Yönetim Kurulu) < yonetici. Üye içeriği "en az şu rol" ile işaretlenir.
--  * Tablolar "ozel" şemasında: dışarıdan doğrudan okunamaz, yalnız aşağıdaki fonksiyonlarla erişilir.

create schema if not exists ozel;
revoke all on schema ozel from public, anon, authenticated;

create table if not exists ozel.uyeler (
  id uuid primary key default gen_random_uuid(),
  kullanici_adi text not null unique check (kullanici_adi ~ '^[a-z0-9._-]{3,30}$'),
  ad_soyad text not null check (char_length(ad_soyad) between 2 and 80),
  rol text not null default 'uye' check (rol in ('uye', 'kurul', 'yonetici')),
  sifre_ozet text not null,
  aktif boolean not null default true,
  hatali int not null default 0,
  kilit_bitis timestamptz,
  son_giris timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists ozel.uye_oturum (
  ozet text primary key,
  uye_id uuid not null references ozel.uyeler(id) on delete cascade,
  bitis timestamptz not null,
  created_at timestamptz not null default now()
);
create table if not exists ozel.giris_deneme (
  id bigserial primary key,
  ip text not null,
  kullanici text,
  zaman timestamptz not null default now()
);
create index if not exists giris_deneme_ip_zaman on ozel.giris_deneme (ip, zaman);

-- Üyelere özel duyuru / toplantı kararı / aidat bilgisi
create table if not exists ozel.uye_icerik (
  id bigserial primary key,
  tur text not null default 'duyuru' check (tur in ('duyuru', 'karar', 'aidat')),
  baslik text not null check (char_length(baslik) between 2 and 160),
  metin text not null default '' check (char_length(metin) <= 8000),
  rol_en_az text not null default 'uye' check (rol_en_az in ('uye', 'kurul', 'yonetici')),
  created_at timestamptz not null default now()
);

-- yardımcılar (dışarıya açık değil)
create or replace function ozel.rol_sira(r text) returns int language sql immutable as $$
  select case r when 'yonetici' then 3 when 'kurul' then 2 else 1 end $$;

create or replace function ozel.kadi(x text) returns text language sql immutable as $$
  select lower(translate(btrim(coalesce(x, '')), 'ÇĞIİÖŞÜçğıöşü', 'CGIIOSUcgiosu')) $$;

create or replace function ozel.istek_ip() returns text language plpgsql stable set search_path = '' as $$
declare h jsonb; v text;
begin
  begin h := current_setting('request.headers', true)::jsonb; exception when others then h := null; end;
  if h is null then return 'bilinmiyor'; end if;
  v := coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1));
  v := btrim(coalesce(v, ''));
  return case when v = '' then 'bilinmiyor' else left(v, 64) end;
end $$;

-- Oturum kodundan üyeyi bulur; geçersizse null
create or replace function ozel.oturum_uye(oturum text) returns ozel.uyeler
language plpgsql stable security definer set search_path = '' as $$
declare u ozel.uyeler;
begin
  if oturum is null or char_length(oturum) <> 64 then return null; end if;
  select x.* into u from ozel.uye_oturum o join ozel.uyeler x on x.id = o.uye_id
   where o.ozet = encode(extensions.digest(oturum, 'sha256'), 'hex') and o.bitis > now() and x.aktif;
  return u;
end $$;

/* ------------------------------------------------------------------ ziyaretçi / üye tarafı */


create or replace function public.uye_giris(kullanici text, sifre text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ip text := ozel.istek_ip();
  k text := ozel.kadi(kullanici);
  u ozel.uyeler;
  ip_hata int;
  dk int;
  tok text;
begin
  delete from ozel.giris_deneme where zaman < now() - interval '1 day';
  delete from ozel.uye_oturum where bitis < now();

  -- aynı adresten çok fazla hatalı deneme
  select count(*) into ip_hata from ozel.giris_deneme g where g.ip = v_ip and g.zaman > now() - interval '15 minutes';
  if ip_hata >= 20 then
    select greatest(1, ceil(extract(epoch from (min(g.zaman) + interval '15 minutes' - now())) / 60))::int into dk
      from (select g2.zaman from ozel.giris_deneme g2 where g2.ip = v_ip order by g2.zaman desc limit 20) g;
    return jsonb_build_object('hata', 'engel', 'dakika', coalesce(dk, 15));
  end if;

  select * into u from ozel.uyeler where kullanici_adi = k;

  if u.id is null or not u.aktif or sifre is null then
    perform extensions.crypt(coalesce(sifre, ''), '$2a$10$abcdefghijklmnopqrstuu');   -- süre farkından kullanıcı adı anlaşılmasın
    insert into ozel.giris_deneme (ip, kullanici) values (v_ip, left(k, 40));
    return jsonb_build_object('hata', 'yanlis');
  end if;

  if u.kilit_bitis is not null and u.kilit_bitis > now() then
    insert into ozel.giris_deneme (ip, kullanici) values (v_ip, k);
    return jsonb_build_object('hata', 'kilit', 'dakika', greatest(1, ceil(extract(epoch from (u.kilit_bitis - now())) / 60))::int);
  end if;

  if extensions.crypt(sifre, u.sifre_ozet) <> u.sifre_ozet then
    insert into ozel.giris_deneme (ip, kullanici) values (v_ip, k);
    if u.hatali + 1 >= 5 then
      update ozel.uyeler set hatali = 0, kilit_bitis = now() + interval '10 minutes' where id = u.id;
      return jsonb_build_object('hata', 'kilit', 'dakika', 10);
    end if;
    update ozel.uyeler set hatali = u.hatali + 1 where id = u.id;
    return jsonb_build_object('hata', 'yanlis', 'kalan', 5 - (u.hatali + 1));
  end if;

  tok := encode(extensions.gen_random_bytes(32), 'hex');
  insert into ozel.uye_oturum (ozet, uye_id, bitis) values (encode(extensions.digest(tok, 'sha256'), 'hex'), u.id, now() + interval '90 days');
  update ozel.uyeler set hatali = 0, kilit_bitis = null, son_giris = now() where id = u.id;
  return jsonb_build_object('oturum', tok, 'ad', u.ad_soyad, 'rol', u.rol, 'kullanici', u.kullanici_adi);
end $$;

-- Girişli üyenin bilgisi ve görebildiği içerik (oturum geçersizse null)
create or replace function public.uye_sayfa(oturum text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler := ozel.oturum_uye(oturum);
begin
  if u.id is null then return null; end if;
  return jsonb_build_object('ad', u.ad_soyad, 'rol', u.rol, 'kullanici', u.kullanici_adi,
    'icerik', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'tur', i.tur, 'baslik', i.baslik, 'metin', i.metin, 'created_at', i.created_at) order by i.created_at desc)
                          from ozel.uye_icerik i where ozel.rol_sira(i.rol_en_az) <= ozel.rol_sira(u.rol)), '[]'::jsonb));
end $$;

create or replace function public.uye_cikis(oturum text) returns void
language sql volatile security definer set search_path = '' as $$
  delete from ozel.uye_oturum where ozet = encode(extensions.digest(coalesce(oturum, ''), 'sha256'), 'hex') $$;

-- Üye kendi şifresini değiştirir (eski şifre de sorulur, aynı deneme engeli geçerli)
create or replace function public.uye_sifre_degistir(oturum text, eski text, yeni text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler := ozel.oturum_uye(oturum);
begin
  if u.id is null then return jsonb_build_object('hata', 'oturum'); end if;
  if u.kilit_bitis is not null and u.kilit_bitis > now() then
    return jsonb_build_object('hata', 'kilit', 'dakika', greatest(1, ceil(extract(epoch from (u.kilit_bitis - now())) / 60))::int);
  end if;
  if eski is null or extensions.crypt(eski, u.sifre_ozet) <> u.sifre_ozet then
    if u.hatali + 1 >= 5 then
      update ozel.uyeler set hatali = 0, kilit_bitis = now() + interval '10 minutes' where id = u.id;
      return jsonb_build_object('hata', 'kilit', 'dakika', 10);
    end if;
    update ozel.uyeler set hatali = u.hatali + 1 where id = u.id;
    return jsonb_build_object('hata', 'yanlis');
  end if;
  if yeni is null or char_length(yeni) < 6 or char_length(yeni) > 72 then return jsonb_build_object('hata', 'kisa'); end if;
  update ozel.uyeler set sifre_ozet = extensions.crypt(yeni, extensions.gen_salt('bf', 10)), hatali = 0 where id = u.id;
  -- öteki cihazlardaki oturumlar kapanır, bu cihaz açık kalır
  delete from ozel.uye_oturum where uye_id = u.id and ozet <> encode(extensions.digest(oturum, 'sha256'), 'hex');
  return jsonb_build_object('tamam', true);
end $$;

/* ------------------------------------------------------------------ yönetim paneli (forum_yetki: GitHub giriş kodu) */

create or replace function public.uye_yonetim(anahtar text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  return jsonb_build_object(
    'uyeler', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'kullanici_adi', u.kullanici_adi, 'ad_soyad', u.ad_soyad, 'rol', u.rol,
                          'aktif', u.aktif, 'kilitli', u.kilit_bitis is not null and u.kilit_bitis > now(), 'son_giris', u.son_giris, 'created_at', u.created_at)
                          order by u.ad_soyad) from ozel.uyeler u), '[]'::jsonb),
    'icerik', coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at desc) from ozel.uye_icerik i), '[]'::jsonb));
end $$;

create or replace function public.uye_ekle(anahtar text, kullanici_adi text, ad_soyad text, rol text, sifre text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare k text := ozel.kadi(kullanici_adi); yid uuid;
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  if k !~ '^[a-z0-9._-]{3,30}$' then raise exception 'kullanıcı adı geçersiz' using errcode = '22023'; end if;
  if sifre is null or char_length(sifre) < 6 or char_length(sifre) > 72 then raise exception 'şifre en az 6 karakter olmalı' using errcode = '22023'; end if;
  if exists (select 1 from ozel.uyeler u where u.kullanici_adi = k) then raise exception 'bu kullanıcı adı kullanılıyor' using errcode = '23505'; end if;
  insert into ozel.uyeler (kullanici_adi, ad_soyad, rol, sifre_ozet)
    values (k, btrim(ad_soyad), coalesce(nullif(rol, ''), 'uye'), extensions.crypt(sifre, extensions.gen_salt('bf', 10)))
    returning id into yid;
  return yid;
end $$;

-- islem: 'guncelle' (ad_soyad, rol), 'sifre' (yeni şifre, tüm oturumları kapatır), 'kilit_ac', 'kapat', 'ac', 'sil'
create or replace function public.uye_islem(anahtar text, kayit uuid, islem text, ad_soyad text default null, rol text default null, sifre text default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  if islem = 'guncelle' then
    update ozel.uyeler u set ad_soyad = coalesce(nullif(btrim(uye_islem.ad_soyad), ''), u.ad_soyad), rol = coalesce(nullif(uye_islem.rol, ''), u.rol) where u.id = kayit;
  elsif islem = 'sifre' then
    if sifre is null or char_length(sifre) < 6 or char_length(sifre) > 72 then raise exception 'şifre en az 6 karakter olmalı' using errcode = '22023'; end if;
    update ozel.uyeler set sifre_ozet = extensions.crypt(sifre, extensions.gen_salt('bf', 10)), hatali = 0, kilit_bitis = null where id = kayit;
    delete from ozel.uye_oturum where uye_id = kayit;
  elsif islem = 'kilit_ac' then
    update ozel.uyeler set hatali = 0, kilit_bitis = null where id = kayit;
    delete from ozel.giris_deneme g where g.kullanici = (select kullanici_adi from ozel.uyeler where id = kayit);
  elsif islem = 'kapat' then
    update ozel.uyeler set aktif = false where id = kayit;
    delete from ozel.uye_oturum where uye_id = kayit;
  elsif islem = 'ac' then
    update ozel.uyeler set aktif = true where id = kayit;
  elsif islem = 'sil' then
    delete from ozel.uyeler where id = kayit;
  else
    raise exception 'bilinmeyen işlem' using errcode = '22023';
  end if;
end $$;

create or replace function public.uye_icerik_ekle(anahtar text, tur text, baslik text, metin text, rol_en_az text) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare yid bigint;
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  insert into ozel.uye_icerik (tur, baslik, metin, rol_en_az)
    values (coalesce(nullif(tur, ''), 'duyuru'), btrim(baslik), coalesce(btrim(metin), ''), coalesce(nullif(rol_en_az, ''), 'uye'))
    returning id into yid;
  return yid;
end $$;

create or replace function public.uye_icerik_sil(anahtar text, kayit bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  delete from ozel.uye_icerik where id = kayit;
end $$;

-- izinler: yardımcılar kapalı, dışarıya yalnız şu fonksiyonlar açık
revoke all on function ozel.rol_sira(text), ozel.kadi(text), ozel.istek_ip(), ozel.oturum_uye(text) from public, anon, authenticated;
revoke all on function public.uye_giris(text, text), public.uye_sayfa(text), public.uye_cikis(text), public.uye_sifre_degistir(text, text, text),
  public.uye_yonetim(text), public.uye_ekle(text, text, text, text, text), public.uye_islem(text, uuid, text, text, text, text),
  public.uye_icerik_ekle(text, text, text, text, text), public.uye_icerik_sil(text, bigint) from public;
grant execute on function public.uye_giris(text, text), public.uye_sayfa(text), public.uye_cikis(text), public.uye_sifre_degistir(text, text, text),
  public.uye_yonetim(text), public.uye_ekle(text, text, text, text, text), public.uye_islem(text, uuid, text, text, text, text),
  public.uye_icerik_ekle(text, text, text, text, text), public.uye_icerik_sil(text, bigint) to anon, authenticated;
