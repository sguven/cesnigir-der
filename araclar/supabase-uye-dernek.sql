-- Üyelere aidat durumu, köy rehberi ve oylama
-- Önce supabase-meydan.sql (forum_yetki) ve supabase-uyeler.sql kurulmuş olmalı. Var olan hiçbir fonksiyonu değiştirmez.
-- Tekrar çalıştırmak zararsızdır (kayıtları silmez).
--
-- Kurallar:
--  * Üye giriş kodunu (oturum) gönderir; kim olduğunu veritabanı bulur. Yönetim işlemleri forum_yetki ile denetlenir.
--  * Aidat: yönetim bir dönem açar ("2027 yılı aidatı"), o anki açık hesapların hepsi "ödenmedi" olarak listeye girer.
--    Üye yalnız kendi satırlarını görür; başkasının durumunu hiçbir üye fonksiyonu döndürmez.
--  * Köy rehberi: baştan kimse rehberde değildir. Üye kendisi katılır; açık rıza (metnin sürümü ve zamanı) yazılmadan kayıt olmaz.
--    Çıkınca satır tümüyle silinir. Yalnız giriş yapmış üyeler görür; üyenin engellediği kişi onu rehberde görmez.
--  * Oylama: her üye bir kez oy verir, oy değiştirilemez. Oy GİZLİDİR: ozel.oylama_katilim yalnız kimin oy verdiğini,
--    ozel.oylama_secenek yalnız toplam sayıyı tutar; kimin neyi seçtiği hiçbir yere yazılmaz.
--    Üyeler sonucu ancak oylama bitince ve yönetim izin verdiyse görür.
--  * Tablolar "ozel" şemasında: dışarıdan doğrudan okunamaz, yalnız aşağıdaki fonksiyonlarla erişilir.

create table if not exists ozel.aidat_donem (
  id bigint generated always as identity primary key,
  ad text not null check (char_length(btrim(ad)) between 2 and 60),
  tutar numeric(10,2) check (tutar > 0),
  son_gun date,
  created_at timestamptz not null default now()
);
create table if not exists ozel.aidat (
  donem_id bigint not null references ozel.aidat_donem(id) on delete cascade,
  uye_id uuid not null references ozel.uyeler(id) on delete cascade,
  odeme_tarihi date,   -- boşsa ödenmedi
  primary key (donem_id, uye_id)
);
create index if not exists aidat_uye on ozel.aidat (uye_id);

create table if not exists ozel.uye_rehber (
  uye_id uuid primary key references ozel.uyeler(id) on delete cascade,
  ev text check (char_length(ev) between 2 and 120),
  telefon text check (telefon ~ '^\+?[0-9]{10,14}$'),
  riza_surum text not null check (char_length(riza_surum) between 1 and 20),
  riza_zamani timestamptz not null default now()
);

create table if not exists ozel.oylama (
  id bigint generated always as identity primary key,
  soru text not null check (char_length(btrim(soru)) between 3 and 200),
  aciklama text not null default '' check (char_length(aciklama) <= 1000),
  bitis date,                                  -- son oy günü (o gün dahil, Türkiye saati)
  bitti boolean not null default false,        -- yönetim elle bitirdi
  sonuc_goster boolean not null default false, -- bitince üyeler sonucu görsün
  created_at timestamptz not null default now()
);
create table if not exists ozel.oylama_secenek (
  oylama_id bigint not null references ozel.oylama(id) on delete cascade,
  sira int not null,
  metin text not null check (char_length(btrim(metin)) between 1 and 100),
  oy int not null default 0,
  primary key (oylama_id, sira)
);
create table if not exists ozel.oylama_katilim (
  oylama_id bigint not null references ozel.oylama(id) on delete cascade,
  uye_id uuid not null references ozel.uyeler(id) on delete cascade,
  primary key (oylama_id, uye_id)
);
create index if not exists oylama_katilim_uye on ozel.oylama_katilim (uye_id);

alter table ozel.aidat_donem enable row level security;
alter table ozel.aidat enable row level security;
alter table ozel.uye_rehber enable row level security;
alter table ozel.oylama enable row level security;
alter table ozel.oylama_secenek enable row level security;
alter table ozel.oylama_katilim enable row level security;
revoke all on ozel.aidat_donem, ozel.aidat, ozel.uye_rehber, ozel.oylama, ozel.oylama_secenek, ozel.oylama_katilim from public, anon, authenticated;

/* ------------------------------------------------------------------ yardımcılar (dışarıya kapalı) */

create or replace function ozel.tr_bugun() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Istanbul')::date $$;

create or replace function ozel.oylama_acik(o ozel.oylama) returns boolean language sql stable set search_path = '' as $$
  select not o.bitti and (o.bitis is null or o.bitis >= ozel.tr_bugun()) $$;

-- Üyenin göreceği her şey: kendi aidatı, rehber, oylamalar
create or replace function ozel.uye_dernek_json(uye uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'aidat', coalesce((select jsonb_agg(jsonb_build_object('ad', d.ad, 'tutar', d.tutar, 'son_gun', d.son_gun, 'odeme_tarihi', a.odeme_tarihi) order by d.id desc)
                         from ozel.aidat a join ozel.aidat_donem d on d.id = a.donem_id where a.uye_id = uye), '[]'::jsonb),
    'rehberim', (select jsonb_build_object('ev', r.ev, 'telefon', r.telefon) from ozel.uye_rehber r where r.uye_id = uye),
    'rehber', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'ad', x.ad_soyad, 'ev', r.ev, 'telefon', r.telefon) order by x.ad_soyad collate "tr-x-icu")
                          from ozel.uye_rehber r join ozel.uyeler x on x.id = r.uye_id
                         where x.aktif and x.id <> uye
                           and not exists (select 1 from ozel.uye_engel e where e.uye_id = x.id and e.engellenen = uye)), '[]'::jsonb),
    'oylamalar', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'soru', o.soru, 'aciklama', o.aciklama, 'bitis', o.bitis,
                             'acik', ozel.oylama_acik(o),
                             'oy_verdim', exists (select 1 from ozel.oylama_katilim k where k.oylama_id = o.id and k.uye_id = uye),
                             'sonuc_var', o.sonuc_goster,
                             'secenekler', (select jsonb_agg(jsonb_build_object('sira', s.sira, 'metin', s.metin,
                                              'oy', case when o.sonuc_goster and not ozel.oylama_acik(o) then s.oy end) order by s.sira)
                                              from ozel.oylama_secenek s where s.oylama_id = o.id)) order by o.id desc)
                             from (select * from ozel.oylama order by id desc limit 30) o), '[]'::jsonb)) $$;

-- Panelin göreceği: bütün dönemler (kim ödedi), rehberdekiler, oylamaların sayıları
create or replace function ozel.dernek_yonetim_json() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'donemler', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'ad', d.ad, 'tutar', d.tutar, 'son_gun', d.son_gun,
                            'kisiler', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'ad', u.ad_soyad, 'odeme_tarihi', a.odeme_tarihi) order by u.ad_soyad collate "tr-x-icu")
                                                   from ozel.aidat a join ozel.uyeler u on u.id = a.uye_id where a.donem_id = d.id), '[]'::jsonb),
                            'disarida', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'ad', u.ad_soyad) order by u.ad_soyad collate "tr-x-icu")
                                                    from ozel.uyeler u where u.aktif
                                                     and not exists (select 1 from ozel.aidat a where a.donem_id = d.id and a.uye_id = u.id)), '[]'::jsonb)) order by d.id desc)
                            from ozel.aidat_donem d), '[]'::jsonb),
    'rehber', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'ad', u.ad_soyad, 'ev', r.ev, 'telefon', r.telefon, 'riza_zamani', r.riza_zamani) order by u.ad_soyad collate "tr-x-icu")
                          from ozel.uye_rehber r join ozel.uyeler u on u.id = r.uye_id), '[]'::jsonb),
    'uye_sayisi', (select count(*) from ozel.uyeler u where u.aktif),
    'oylamalar', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'soru', o.soru, 'aciklama', o.aciklama, 'bitis', o.bitis,
                             'acik', ozel.oylama_acik(o), 'sonuc_goster', o.sonuc_goster,
                             'secenekler', (select jsonb_agg(jsonb_build_object('metin', s.metin, 'oy', s.oy) order by s.sira)
                                              from ozel.oylama_secenek s where s.oylama_id = o.id)) order by o.id desc)
                             from ozel.oylama o), '[]'::jsonb)) $$;
revoke all on function ozel.tr_bugun(), ozel.oylama_acik(ozel.oylama), ozel.uye_dernek_json(uuid), ozel.dernek_yonetim_json() from public, anon, authenticated;

/* ------------------------------------------------------------------ üye tarafı */

create or replace function public.uye_dernek(oturum text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler := ozel.oturum_uye(oturum);
begin
  if u.id is null then return null; end if;
  return ozel.uye_dernek_json(u.id);
end $$;

-- Rehbere katıl ya da bilgilerini değiştir. Açık rıza her kayıtta yeniden işaretlenir
create or replace function public.uye_rehber_kaydet(oturum text, ev text, telefon text, riza boolean, riza_surum text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  u ozel.uyeler := ozel.oturum_uye(oturum);
  v_ev text := nullif(btrim(regexp_replace(coalesce(uye_rehber_kaydet.ev, ''), '\s+', ' ', 'g')), '');
  v_tel text := nullif(regexp_replace(coalesce(uye_rehber_kaydet.telefon, ''), '[^0-9+]', '', 'g'), '');
begin
  if u.id is null then return jsonb_build_object('hata', 'oturum'); end if;
  if riza is not true or coalesce(btrim(uye_rehber_kaydet.riza_surum), '') = '' then return jsonb_build_object('hata', 'riza'); end if;
  if v_tel is not null and v_tel !~ '^\+?[0-9]{10,14}$' then return jsonb_build_object('hata', 'telefon'); end if;
  if char_length(v_ev) not between 2 and 120 then return jsonb_build_object('hata', 'ev'); end if;
  insert into ozel.uye_rehber as r (uye_id, ev, telefon, riza_surum) values (u.id, v_ev, v_tel, btrim(uye_rehber_kaydet.riza_surum))
    on conflict (uye_id) do update set ev = excluded.ev, telefon = excluded.telefon, riza_surum = excluded.riza_surum, riza_zamani = now();
  return jsonb_build_object('tamam', true, 'veri', ozel.uye_dernek_json(u.id));
end $$;

create or replace function public.uye_rehber_cik(oturum text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler := ozel.oturum_uye(oturum);
begin
  if u.id is null then return jsonb_build_object('hata', 'oturum'); end if;
  delete from ozel.uye_rehber r where r.uye_id = u.id;
  return jsonb_build_object('tamam', true, 'veri', ozel.uye_dernek_json(u.id));
end $$;

-- Oy ver. Katılım satırı benzersizdir: aynı üyenin aynı anda gelen iki isteğinden yalnız biri sayılır
create or replace function public.uye_oy_ver(oturum text, oylama bigint, secenek int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  u ozel.uyeler := ozel.oturum_uye(oturum);
  o ozel.oylama;
  n int;
begin
  if u.id is null then return jsonb_build_object('hata', 'oturum'); end if;
  select * into o from ozel.oylama x where x.id = uye_oy_ver.oylama for share;   -- oy sayılırken yönetim oylamayı bitiremesin
  if o.id is null or not ozel.oylama_acik(o) then return jsonb_build_object('hata', 'bitti', 'veri', ozel.uye_dernek_json(u.id)); end if;
  if not exists (select 1 from ozel.oylama_secenek s where s.oylama_id = o.id and s.sira = secenek) then return jsonb_build_object('hata', 'secenek'); end if;
  insert into ozel.oylama_katilim (oylama_id, uye_id) values (o.id, u.id) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('hata', 'verildi', 'veri', ozel.uye_dernek_json(u.id)); end if;
  update ozel.oylama_secenek s set oy = s.oy + 1 where s.oylama_id = o.id and s.sira = secenek;
  return jsonb_build_object('tamam', true, 'veri', ozel.uye_dernek_json(u.id));
end $$;

/* ------------------------------------------------------------------ yönetim paneli (forum_yetki). Hepsi güncel durumu döndürür */

create or replace function public.dernek_yonetim(anahtar text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if public.forum_yetki(anahtar) is not true then raise exception 'yetki yok' using errcode = '42501'; end if;
  return ozel.dernek_yonetim_json();
end $$;

-- Yeni dönem: hesabı açık bütün üyeler "ödenmedi" olarak eklenir
create or replace function public.aidat_donem_ekle(anahtar text, ad text, tutar numeric default null, son_gun date default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare yid bigint;
begin
  if public.forum_yetki(anahtar) is not true then raise exception 'yetki yok' using errcode = '42501'; end if;
  insert into ozel.aidat_donem (ad, tutar, son_gun) values (btrim(aidat_donem_ekle.ad), aidat_donem_ekle.tutar, aidat_donem_ekle.son_gun) returning id into yid;
  insert into ozel.aidat (donem_id, uye_id) select yid, u.id from ozel.uyeler u where u.aktif;
  return ozel.dernek_yonetim_json();
end $$;

-- islem: 'odendi', 'odenmedi', 'ekle', 'cikar' (tek üye); 'hepsi_odendi', 'sil' (bütün dönem)
create or replace function public.aidat_islem(anahtar text, donem bigint, islem text, uye uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if public.forum_yetki(anahtar) is not true then raise exception 'yetki yok' using errcode = '42501'; end if;
  if islem = 'odendi' then
    update ozel.aidat a set odeme_tarihi = coalesce(a.odeme_tarihi, ozel.tr_bugun()) where a.donem_id = donem and a.uye_id = uye;
  elsif islem = 'odenmedi' then
    update ozel.aidat a set odeme_tarihi = null where a.donem_id = donem and a.uye_id = uye;
  elsif islem = 'ekle' then
    insert into ozel.aidat (donem_id, uye_id) values (donem, uye) on conflict do nothing;
  elsif islem = 'cikar' then
    delete from ozel.aidat a where a.donem_id = donem and a.uye_id = uye;
  elsif islem = 'hepsi_odendi' then
    update ozel.aidat a set odeme_tarihi = ozel.tr_bugun() where a.donem_id = donem and a.odeme_tarihi is null;
  elsif islem = 'sil' then
    delete from ozel.aidat_donem d where d.id = donem;
  else raise exception 'bilinmeyen işlem' using errcode = '22023'; end if;
  return ozel.dernek_yonetim_json();
end $$;

create or replace function public.rehber_cikar(anahtar text, uye uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if public.forum_yetki(anahtar) is not true then raise exception 'yetki yok' using errcode = '42501'; end if;
  delete from ozel.uye_rehber r where r.uye_id = uye;
  return ozel.dernek_yonetim_json();
end $$;

create or replace function public.oylama_ekle(anahtar text, soru text, aciklama text, secenekler text[], bitis date default null, sonuc_goster boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare yid bigint; v text[];
begin
  if public.forum_yetki(anahtar) is not true then raise exception 'yetki yok' using errcode = '42501'; end if;
  select array_agg(btrim(x.m) order by x.n) into v from unnest(secenekler) with ordinality x(m, n) where btrim(coalesce(x.m, '')) <> '';
  if coalesce(cardinality(v), 0) not between 2 and 8 then raise exception 'en az 2, en çok 8 seçenek olmalı' using errcode = '22023'; end if;
  if oylama_ekle.bitis < ozel.tr_bugun() then raise exception 'son gün geçmişte olamaz' using errcode = '22023'; end if;
  insert into ozel.oylama (soru, aciklama, bitis, sonuc_goster)
    values (btrim(oylama_ekle.soru), btrim(coalesce(oylama_ekle.aciklama, '')), oylama_ekle.bitis, coalesce(oylama_ekle.sonuc_goster, false)) returning id into yid;
  insert into ozel.oylama_secenek (oylama_id, sira, metin) select yid, x.n, x.m from unnest(v) with ordinality x(m, n);
  return ozel.dernek_yonetim_json();
end $$;

-- islem: 'bitir', 'sonuc_ac', 'sonuc_kapat', 'sil'. Biten oylama yeniden açılmaz (sonucu gören biri oy vermesin)
create or replace function public.oylama_islem(anahtar text, kayit bigint, islem text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if public.forum_yetki(anahtar) is not true then raise exception 'yetki yok' using errcode = '42501'; end if;
  if islem = 'bitir' then update ozel.oylama o set bitti = true where o.id = kayit;
  elsif islem = 'sonuc_ac' then update ozel.oylama o set sonuc_goster = true where o.id = kayit;
  elsif islem = 'sonuc_kapat' then update ozel.oylama o set sonuc_goster = false where o.id = kayit;
  elsif islem = 'sil' then delete from ozel.oylama o where o.id = kayit;
  else raise exception 'bilinmeyen işlem' using errcode = '22023'; end if;
  return ozel.dernek_yonetim_json();
end $$;

-- izinler
revoke all on function public.uye_dernek(text), public.uye_rehber_kaydet(text, text, text, boolean, text), public.uye_rehber_cik(text), public.uye_oy_ver(text, bigint, int),
  public.dernek_yonetim(text), public.aidat_donem_ekle(text, text, numeric, date), public.aidat_islem(text, bigint, text, uuid), public.rehber_cikar(text, uuid),
  public.oylama_ekle(text, text, text, text[], date, boolean), public.oylama_islem(text, bigint, text) from public;
grant execute on function public.uye_dernek(text), public.uye_rehber_kaydet(text, text, text, boolean, text), public.uye_rehber_cik(text), public.uye_oy_ver(text, bigint, int),
  public.dernek_yonetim(text), public.aidat_donem_ekle(text, text, numeric, date), public.aidat_islem(text, bigint, text, uuid), public.rehber_cikar(text, uuid),
  public.oylama_ekle(text, text, text, text[], date, boolean), public.oylama_islem(text, bigint, text) to anon, authenticated;

notify pgrst, 'reload schema';
