-- Üyelerin kendi adıyla paylaşması, kendi paylaşımlarını düzeltmesi ve mesajlaşması
-- Önce supabase-meydan.sql, supabase-video.sql, supabase-uyeler.sql ve supabase-uye-ekler.sql kurulmuş olmalı.
-- Tekrar çalıştırmak zararsızdır (var olanı bozmaz).
--
-- Kurallar:
--  * Üye giriş kodunu (oturum) gönderir; kim olduğunu ve adını veritabanı bulur. Tarayıcıdan gelen ada bakılmaz.
--  * Üyenin yazısı, cevabı ve yorumu da ziyaretçininki gibi "bekliyor" olarak kaydedilir; yönetim onaylamadan yayınlanmaz.
--  * Üye yalnız kendi paylaşımını düzeltebilir (ozel.uye_gonderi: hangi kayıt kimin).
--      - Yayındaki kayıt: düzeltme ayrı durur, sitede eski hâli görünür; yönetim onaylayınca yenisi yerine geçer.
--      - Onay bekleyen kayıt: yeni numarayla yeniden yazılır. Böylece yönetici ekranında eski hâli gördüğü yazıyı
--        onaylarken, o arada değişmiş ve hiç görmediği bir metni yayınlamış olmaz.
--  * Düzeltme onayında yöneticinin gördüğü sürüm numarası da gönderilir; arada yeniden değiştiyse onay geçmez.
--  * Mesajlar: üye dernek yönetimine ve öteki üyelere yazabilir. Yazışmayı yalnız iki tarafı görür; yönetim üyelerin
--    kendi aralarındaki yazışmayı GÖREMEZ. Üye birini engelleyebilir (iki yönde de mesaj geçmez) ya da şikâyet edebilir:
--    yalnız şikâyette o kişiyle son 20 mesajın kopyası yönetime gider.
--  * Üyeler birbirinin yalnız adını soyadını görür; kullanıcı adı, telefon, rol gösterilmez.
--  * Tablolar "ozel" şemasında: dışarıdan doğrudan okunamaz, yalnız aşağıdaki fonksiyonlarla erişilir.

create table if not exists ozel.uye_gonderi (
  tur text not null check (tur in ('konu', 'cevap', 'yorum')),
  kayit bigint not null,
  uye_id uuid not null references ozel.uyeler(id) on delete cascade,
  duzeltme text check (duzeltme in ('bekliyor', 'red')),
  yeni_baslik text check (char_length(btrim(yeni_baslik)) between 3 and 120),
  yeni_metin text check (char_length(btrim(yeni_metin)) between 1 and 4000),
  surum int not null default 0,
  duzeltme_zamani timestamptz,
  primary key (tur, kayit)
);
create index if not exists uye_gonderi_uye on ozel.uye_gonderi (uye_id);

-- gonderen / alan boşsa o taraf dernek yönetimidir
create table if not exists ozel.uye_mesaj (
  id bigint generated always as identity primary key,
  gonderen uuid references ozel.uyeler(id) on delete cascade,
  alan uuid references ozel.uyeler(id) on delete cascade,
  metin text not null check (char_length(btrim(metin)) between 1 and 3000),
  okundu boolean not null default false,
  created_at timestamptz not null default now(),
  check (gonderen is distinct from alan)
);
create index if not exists uye_mesaj_gonderen on ozel.uye_mesaj (gonderen, id);
create index if not exists uye_mesaj_alan on ozel.uye_mesaj (alan, id);

create table if not exists ozel.uye_engel (
  uye_id uuid not null references ozel.uyeler(id) on delete cascade,
  engellenen uuid not null references ozel.uyeler(id) on delete cascade,
  primary key (uye_id, engellenen)
);
create table if not exists ozel.uye_sikayet (
  id bigint generated always as identity primary key,
  eden uuid not null references ozel.uyeler(id) on delete cascade,
  edilen uuid not null references ozel.uyeler(id) on delete cascade,
  mesajlar jsonb not null,   -- şikâyet anındaki son 20 mesajın kopyası
  created_at timestamptz not null default now()
);
revoke all on ozel.uye_gonderi, ozel.uye_mesaj, ozel.uye_engel, ozel.uye_sikayet from public, anon, authenticated;

-- Kayıt silinince sahiplik satırı da silinir
create or replace function ozel.uye_gonderi_temizle() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from ozel.uye_gonderi g where g.tur = tg_argv[0] and g.kayit = old.id;
  return null;
end $$;
revoke all on function ozel.uye_gonderi_temizle() from public, anon, authenticated;
drop trigger if exists uye_gonderi_sil on public.forum_konular;
create trigger uye_gonderi_sil after delete on public.forum_konular for each row execute function ozel.uye_gonderi_temizle('konu');
drop trigger if exists uye_gonderi_sil on public.forum_cevaplar;
create trigger uye_gonderi_sil after delete on public.forum_cevaplar for each row execute function ozel.uye_gonderi_temizle('cevap');
drop trigger if exists uye_gonderi_sil on public.yorumlar;
create trigger uye_gonderi_sil after delete on public.yorumlar for each row execute function ozel.uye_gonderi_temizle('yorum');

/* ------------------------------------------------------------------ üye tarafı */

-- Üyenin kendi paylaşımları (en yeni üstte). "metin" en son yazdığı hâldir: bekleyen ya da reddedilen düzeltme varsa o.
create or replace function ozel.uye_paylasimlar(uye uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select g.tur, g.kayit as id, g.duzeltme,
           coalesce(k.durum, c.durum, y.durum) as durum,
           case when g.duzeltme is null then k.baslik else coalesce(g.yeni_baslik, k.baslik) end as baslik,
           coalesce(g.yeni_metin, k.metin, c.metin, y.metin) as metin,
           coalesce(ck.baslik, y.hedef_baslik) as nereye,
           case g.tur when 'konu' then '#/konu/' || k.id when 'cevap' then '#/konu/' || c.konu_id end as adres,
           y.hedef_tur, y.hedef,
           coalesce(k.created_at, c.created_at, y.created_at) as created_at
      from ozel.uye_gonderi g
      left join public.forum_konular k on g.tur = 'konu' and k.id = g.kayit
      left join public.forum_cevaplar c on g.tur = 'cevap' and c.id = g.kayit
      left join public.forum_konular ck on ck.id = c.konu_id
      left join public.yorumlar y on g.tur = 'yorum' and y.id = g.kayit
     where g.uye_id = uye and coalesce(k.id, c.id, y.id) is not null
     order by coalesce(k.created_at, c.created_at, y.created_at) desc limit 200) x $$;

-- Üyenin bütün yazışmaları (son 500 mesaj). kisi: karşı taraf, boşsa dernek yönetimi. "yeni": bana geldi, okumadım
create or replace function ozel.uye_mesajlari(uye uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'benden', m.gonderen is not distinct from uye,
           'kisi', case when m.gonderen is not distinct from uye then m.alan else m.gonderen end,
           'metin', m.metin, 'yeni', m.alan is not distinct from uye and not m.okundu, 'created_at', m.created_at) order by m.id), '[]'::jsonb)
    from (select * from ozel.uye_mesaj where gonderen = uye or alan = uye order by id desc limit 500) m $$;

-- Yazılabilecek üyeler: yalnız kimlik ve ad. Hesabı kapalı olan, ancak eski yazışma varsa görünür
create or replace function ozel.uye_kisiler(uye uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'ad', x.ad_soyad, 'kapali', not x.aktif,
           'engelli', exists (select 1 from ozel.uye_engel e where e.uye_id = uye and e.engellenen = x.id)) order by x.ad_soyad), '[]'::jsonb)
    from ozel.uyeler x
   where x.id <> uye and (x.aktif or exists (select 1 from ozel.uye_mesaj m
           where (m.gonderen = uye and m.alan = x.id) or (m.gonderen = x.id and m.alan = uye))) $$;

-- Panel: yalnız yönetimle bu üye arasındaki mesajlar
create or replace function ozel.yonetim_mesajlari(uye uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'yon', case when m.gonderen is null then 'yonetim' else 'uye' end,
           'metin', m.metin, 'okundu', m.okundu, 'created_at', m.created_at) order by m.id), '[]'::jsonb)
    from (select * from ozel.uye_mesaj where (gonderen = uye and alan is null) or (gonderen is null and alan = uye) order by id desc limit 200) m $$;
revoke all on function ozel.uye_paylasimlar(uuid), ozel.uye_mesajlari(uuid), ozel.uye_kisiler(uuid), ozel.yonetim_mesajlari(uuid) from public, anon, authenticated;

create or replace function public.uye_sayfa(oturum text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler := ozel.oturum_uye(oturum);
begin
  if u.id is null then return null; end if;
  return jsonb_build_object('ad', u.ad_soyad, 'rol', u.rol, 'kullanici', u.kullanici_adi,
    'icerik', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'tur', i.tur, 'baslik', i.baslik, 'metin', i.metin, 'created_at', i.created_at,
                                                            'ekler', ozel.ek_json(i.id)) order by i.created_at desc)
                          from ozel.uye_icerik i where ozel.rol_sira(i.rol_en_az) <= ozel.rol_sira(u.rol)), '[]'::jsonb),
    'paylasimlar', ozel.uye_paylasimlar(u.id),
    'kisiler', ozel.uye_kisiler(u.id),
    'mesajlar', ozel.uye_mesajlari(u.id));
end $$;

-- Üye kendi adıyla yazar (tur: konu, cevap, yorum). Onaya düşer. Dönen: {tamam:true} ya da {hata:'oturum'|'cok'}
create or replace function public.uye_yaz(oturum text, tur text, kayit jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  u ozel.uyeler := ozel.oturum_uye(oturum);
  v_ad text;
  v_foto text[];
  v_id bigint;
begin
  if u.id is null then return jsonb_build_object('hata', 'oturum'); end if;
  perform 1 from ozel.uyeler x where x.id = u.id for update;   -- aynı üyenin eşzamanlı istekleri sınırı aşamasın
  if (select count(*) from ozel.uye_gonderi g
        left join public.forum_konular k on g.tur = 'konu' and k.id = g.kayit
        left join public.forum_cevaplar c on g.tur = 'cevap' and c.id = g.kayit
        left join public.yorumlar y on g.tur = 'yorum' and y.id = g.kayit
       where g.uye_id = u.id and coalesce(k.created_at, c.created_at, y.created_at) > now() - interval '10 minutes') >= 10 then
    return jsonb_build_object('hata', 'cok');
  end if;
  v_ad := left(btrim(u.ad_soyad), 60);
  v_foto := coalesce((select array_agg(f) from jsonb_array_elements_text(coalesce(kayit -> 'fotolar', '[]'::jsonb)) f), '{}');
  if uye_yaz.tur = 'konu' then
    insert into public.forum_konular (kategori, baslik, metin, ad, fotolar)
      values (kayit ->> 'kategori', btrim(kayit ->> 'baslik'), kayit ->> 'metin', v_ad, v_foto) returning id into v_id;
  elsif uye_yaz.tur = 'cevap' then
    if not exists (select 1 from public.forum_konular k where k.id = (kayit ->> 'konu_id')::bigint and k.durum = 'yayinda') then
      raise exception 'yazı bulunamadı' using errcode = '22023';
    end if;
    insert into public.forum_cevaplar (konu_id, metin, ad, fotolar)
      values ((kayit ->> 'konu_id')::bigint, kayit ->> 'metin', v_ad, v_foto) returning id into v_id;
  elsif uye_yaz.tur = 'yorum' then
    insert into public.yorumlar (hedef_tur, hedef, hedef_baslik, metin, ad)
      values (kayit ->> 'hedef_tur', kayit ->> 'hedef', kayit ->> 'hedef_baslik', kayit ->> 'metin', v_ad) returning id into v_id;
  else
    raise exception 'bilinmeyen tür' using errcode = '22023';
  end if;
  insert into ozel.uye_gonderi (tur, kayit, uye_id) values (uye_yaz.tur, v_id, u.id);
  return jsonb_build_object('tamam', true);
end $$;

-- Üye kendi paylaşımını düzeltir. Başkasının kaydı için {hata:'yok'} döner (kaydın var olup olmadığı da söylenmez).
create or replace function public.uye_duzelt(oturum text, tur text, kayit bigint, baslik text, metin text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  u ozel.uyeler := ozel.oturum_uye(oturum);
  g ozel.uye_gonderi;
  v_durum text;
  v_baslik text := btrim(coalesce(uye_duzelt.baslik, ''));
  v_metin text := btrim(coalesce(uye_duzelt.metin, ''));
  v_id bigint;
begin
  if u.id is null then return jsonb_build_object('hata', 'oturum'); end if;
  -- kilit sırası panelin onayıyla aynı: önce kayıt, sonra sahiplik satırı
  if uye_duzelt.tur = 'konu' then select k.durum into v_durum from public.forum_konular k where k.id = uye_duzelt.kayit for update;
  elsif uye_duzelt.tur = 'cevap' then select c.durum into v_durum from public.forum_cevaplar c where c.id = uye_duzelt.kayit for update;
  elsif uye_duzelt.tur = 'yorum' then select y.durum into v_durum from public.yorumlar y where y.id = uye_duzelt.kayit for update;
  end if;
  select * into g from ozel.uye_gonderi x where x.tur = uye_duzelt.tur and x.kayit = uye_duzelt.kayit and x.uye_id = u.id for update;
  if g.uye_id is null or v_durum is null then return jsonb_build_object('hata', 'yok'); end if;
  if char_length(v_metin) < 2 or char_length(v_metin) > (case g.tur when 'konu' then 4000 else 2000 end)
     or (g.tur = 'konu' and char_length(v_baslik) not between 3 and 120) then
    return jsonb_build_object('hata', 'bos');
  end if;

  if v_durum = 'yayinda' then
    update ozel.uye_gonderi x set duzeltme = 'bekliyor', yeni_baslik = case when g.tur = 'konu' then v_baslik end, yeni_metin = v_metin,
      surum = x.surum + 1, duzeltme_zamani = now() where x.tur = g.tur and x.kayit = g.kayit;
    return jsonb_build_object('tamam', true);
  end if;

  -- henüz yayınlanmamış: yeni numarayla yeniden yazılır, eskisi silinir (nedeni dosyanın başında)
  if g.tur = 'konu' then
    insert into public.forum_konular (kategori, baslik, metin, ad, fotolar, son_hareket, created_at)
      select k.kategori, v_baslik, v_metin, k.ad, k.fotolar, k.son_hareket, k.created_at from public.forum_konular k where k.id = g.kayit returning id into v_id;
    delete from public.forum_konular k where k.id = g.kayit;
  elsif g.tur = 'cevap' then
    insert into public.forum_cevaplar (konu_id, metin, ad, fotolar, created_at)
      select c.konu_id, v_metin, c.ad, c.fotolar, c.created_at from public.forum_cevaplar c where c.id = g.kayit returning id into v_id;
    delete from public.forum_cevaplar c where c.id = g.kayit;
  else
    insert into public.yorumlar (hedef_tur, hedef, hedef_baslik, metin, ad, created_at)
      select y.hedef_tur, y.hedef, y.hedef_baslik, v_metin, y.ad, y.created_at from public.yorumlar y where y.id = g.kayit returning id into v_id;
    delete from public.yorumlar y where y.id = g.kayit;
  end if;
  insert into ozel.uye_gonderi (tur, kayit, uye_id) values (g.tur, v_id, u.id);
  return jsonb_build_object('tamam', true);
end $$;

-- Üye mesaj yazar. kisi boşsa dernek yönetimine
create or replace function public.uye_mesaj_yaz(oturum text, metin text, kisi uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler := ozel.oturum_uye(oturum); v_metin text := btrim(coalesce(uye_mesaj_yaz.metin, ''));
begin
  if u.id is null then return jsonb_build_object('hata', 'oturum'); end if;
  if char_length(v_metin) not between 1 and 3000 then return jsonb_build_object('hata', 'bos'); end if;
  if kisi is not null then
    if kisi = u.id or not exists (select 1 from ozel.uyeler x where x.id = kisi and x.aktif)
       or exists (select 1 from ozel.uye_engel e where (e.uye_id = kisi and e.engellenen = u.id) or (e.uye_id = u.id and e.engellenen = kisi)) then
      return jsonb_build_object('hata', 'engel');
    end if;
  end if;
  perform 1 from ozel.uyeler x where x.id = u.id for update;
  -- 10 dakikada en çok 20 mesaj; aynı kişide okunmamış en çok 30 mesaj birikebilir
  if (select count(*) from ozel.uye_mesaj m where m.gonderen = u.id and m.created_at > now() - interval '10 minutes') >= 20
   or (select count(*) from ozel.uye_mesaj m where m.gonderen = u.id and m.alan is not distinct from kisi and not m.okundu) >= 30 then
    return jsonb_build_object('hata', 'cok');
  end if;
  insert into ozel.uye_mesaj (gonderen, alan, metin) values (u.id, kisi, v_metin);
  return jsonb_build_object('tamam', true, 'mesajlar', ozel.uye_mesajlari(u.id));
end $$;

-- Üye bu kişinin mesajlarını okudu ("son": ekranında gördüğü en son mesaj; kisi boşsa dernek yönetimi)
create or replace function public.uye_mesaj_okudum(oturum text, son bigint, kisi uuid default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler := ozel.oturum_uye(oturum);
begin
  if u.id is null then return; end if;
  update ozel.uye_mesaj m set okundu = true where m.alan = u.id and m.gonderen is not distinct from kisi and not m.okundu and m.id <= son;
end $$;

-- islem: 'engelle', 'engel_kaldir', 'sikayet' (şikâyet aynı zamanda engeller). Şikâyet için o kişiden gelmiş mesaj olmalı
create or replace function public.uye_kisi_islem(oturum text, kisi uuid, islem text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare u ozel.uyeler := ozel.oturum_uye(oturum);
begin
  if u.id is null then return jsonb_build_object('hata', 'oturum'); end if;
  if kisi is null or kisi = u.id or not exists (select 1 from ozel.uyeler x where x.id = kisi) then return jsonb_build_object('hata', 'yok'); end if;
  if islem = 'engel_kaldir' then
    delete from ozel.uye_engel e where e.uye_id = u.id and e.engellenen = kisi;
    return jsonb_build_object('tamam', true);
  end if;
  if islem = 'sikayet' then
    perform 1 from ozel.uyeler x where x.id = u.id for update;
    if not exists (select 1 from ozel.uye_mesaj m where m.gonderen = kisi and m.alan = u.id) then return jsonb_build_object('hata', 'yok'); end if;
    if not exists (select 1 from ozel.uye_sikayet s where s.eden = u.id and s.edilen = kisi) then   -- açık şikâyet varken ikincisi yazılmaz
      insert into ozel.uye_sikayet (eden, edilen, mesajlar)
        select u.id, kisi, jsonb_agg(jsonb_build_object('eden', m.gonderen = u.id, 'metin', m.metin, 'created_at', m.created_at) order by m.id)
          from (select * from ozel.uye_mesaj y where (y.gonderen = u.id and y.alan = kisi) or (y.gonderen = kisi and y.alan = u.id) order by y.id desc limit 20) m;
    end if;
  elsif islem is distinct from 'engelle' then raise exception 'bilinmeyen işlem' using errcode = '22023';
  end if;
  insert into ozel.uye_engel (uye_id, engellenen) values (u.id, kisi) on conflict do nothing;
  return jsonb_build_object('tamam', true);
end $$;

/* ------------------------------------------------------------------ yönetim paneli (forum_yetki: GitHub giriş kodu) */

-- Yönetim notu: bekleyen bir yazının (cevabın, yorumun) panelde en üstünde kırmızı uyarı olarak görünür (ör. neden yayından
-- geri alındığı). Yalnız panelde okunur. Metinde **böyle** yazılan yer kalın ve altı çizili çıkar.
create table if not exists ozel.yonetim_notu (
  tur text not null check (tur in ('konu', 'cevap', 'yorum')),
  kayit bigint not null,
  metin text not null check (char_length(btrim(metin)) between 3 and 1500),
  created_at timestamptz not null default now(),
  primary key (tur, kayit)
);
alter table ozel.yonetim_notu enable row level security;
revoke all on ozel.yonetim_notu from public, anon, authenticated;

-- Onay bekleyenler: üyeden gelenler "uye" işaretli; ayrıca üyelerin düzeltmeleri, okunmamış üye mesajı ve şikâyet sayısı
create or replace function public.forum_bekleyenler(anahtar text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  return jsonb_build_object(
    'konular', coalesce((select jsonb_agg(to_jsonb(k) || jsonb_build_object('uye', exists (select 1 from ozel.uye_gonderi g where g.tur = 'konu' and g.kayit = k.id),
                             'notu', (select n.metin from ozel.yonetim_notu n where n.tur = 'konu' and n.kayit = k.id)) order by k.created_at)
                           from public.forum_konular k where k.durum = 'bekliyor'), '[]'::jsonb),
    'cevaplar', coalesce((select jsonb_agg(to_jsonb(c) || jsonb_build_object('konu_baslik', k.baslik, 'uye', exists (select 1 from ozel.uye_gonderi g where g.tur = 'cevap' and g.kayit = c.id),
                             'notu', (select n.metin from ozel.yonetim_notu n where n.tur = 'cevap' and n.kayit = c.id)) order by c.created_at)
                           from public.forum_cevaplar c join public.forum_konular k on k.id = c.konu_id
                           where c.durum = 'bekliyor'), '[]'::jsonb),
    'yorumlar', coalesce((select jsonb_agg(to_jsonb(y) || jsonb_build_object('uye', exists (select 1 from ozel.uye_gonderi g where g.tur = 'yorum' and g.kayit = y.id),
                             'notu', (select n.metin from ozel.yonetim_notu n where n.tur = 'yorum' and n.kayit = y.id)) order by y.created_at)
                           from public.yorumlar y where y.durum = 'bekliyor'), '[]'::jsonb),
    'ilanlar', coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at) from public.pazar_istekleri i), '[]'::jsonb),
    'rehber', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at) from public.rehber_istekleri r), '[]'::jsonb),
    'fotolar', coalesce((select jsonb_agg(to_jsonb(f) order by f.created_at) from public.foto_istekleri f), '[]'::jsonb),
    'etkinlikler', coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at) from public.etkinlik_istekleri e), '[]'::jsonb),
    'videolar', coalesce((select jsonb_agg(to_jsonb(v) order by v.created_at) from public.video_istekleri v), '[]'::jsonb),
    'duzeltmeler', coalesce((select jsonb_agg(jsonb_build_object('tur', g.tur, 'id', g.kayit, 'surum', g.surum, 'ad', coalesce(k.ad, c.ad, y.ad),
                               'eski_baslik', k.baslik, 'eski_metin', coalesce(k.metin, c.metin, y.metin), 'yeni_baslik', g.yeni_baslik, 'yeni_metin', g.yeni_metin,
                               'nereye', coalesce(ck.baslik, y.hedef_baslik), 'created_at', g.duzeltme_zamani) order by g.duzeltme_zamani)
                             from ozel.uye_gonderi g
                             left join public.forum_konular k on g.tur = 'konu' and k.id = g.kayit
                             left join public.forum_cevaplar c on g.tur = 'cevap' and c.id = g.kayit
                             left join public.forum_konular ck on ck.id = c.konu_id
                             left join public.yorumlar y on g.tur = 'yorum' and y.id = g.kayit
                             where g.duzeltme = 'bekliyor'), '[]'::jsonb),
    'uye_mesaj', (select count(*) from ozel.uye_mesaj m where m.alan is null and not m.okundu),
    'uye_sikayet', (select count(*) from ozel.uye_sikayet));
end $$;

-- Düzeltmeyi onayla / reddet. "surum": yöneticinin ekranında gördüğü sürüm; tutmazsa {hata:'degisti'}
create or replace function public.uye_duzeltme_islem(anahtar text, tur text, kayit bigint, surum int, islem text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare g ozel.uye_gonderi;
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  if islem not in ('onayla', 'red') or islem is null then raise exception 'bilinmeyen işlem' using errcode = '22023'; end if;
  if uye_duzeltme_islem.tur = 'konu' then perform 1 from public.forum_konular k where k.id = uye_duzeltme_islem.kayit for update;
  elsif uye_duzeltme_islem.tur = 'cevap' then perform 1 from public.forum_cevaplar c where c.id = uye_duzeltme_islem.kayit for update;
  else perform 1 from public.yorumlar y where y.id = uye_duzeltme_islem.kayit for update; end if;
  select * into g from ozel.uye_gonderi x where x.tur = uye_duzeltme_islem.tur and x.kayit = uye_duzeltme_islem.kayit for update;
  if g.uye_id is null or g.duzeltme is distinct from 'bekliyor' or g.surum is distinct from uye_duzeltme_islem.surum then
    return jsonb_build_object('hata', 'degisti');
  end if;
  if islem = 'red' then
    update ozel.uye_gonderi x set duzeltme = 'red' where x.tur = g.tur and x.kayit = g.kayit;
    return jsonb_build_object('tamam', true);
  end if;
  if g.tur = 'konu' then update public.forum_konular k set baslik = g.yeni_baslik, metin = g.yeni_metin where k.id = g.kayit;
  elsif g.tur = 'cevap' then update public.forum_cevaplar c set metin = g.yeni_metin where c.id = g.kayit;
  else update public.yorumlar y set metin = g.yeni_metin where y.id = g.kayit; end if;
  update ozel.uye_gonderi x set duzeltme = null, yeni_baslik = null, yeni_metin = null, duzeltme_zamani = null where x.tur = g.tur and x.kayit = g.kayit;
  return jsonb_build_object('tamam', true);
end $$;

create or replace function public.uye_yonetim(anahtar text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  return jsonb_build_object(
    'uyeler', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'kullanici_adi', u.kullanici_adi, 'ad_soyad', u.ad_soyad, 'rol', u.rol,
                          'aktif', u.aktif, 'kilitli', u.kilit_bitis is not null and u.kilit_bitis > now(), 'son_giris', u.son_giris, 'created_at', u.created_at,
                          'mesajlar', ozel.yonetim_mesajlari(u.id))
                          order by u.ad_soyad) from ozel.uyeler u), '[]'::jsonb),
    'icerik', coalesce((select jsonb_agg(to_jsonb(i) || jsonb_build_object('ekler', ozel.ek_json(i.id)) order by i.created_at desc) from ozel.uye_icerik i), '[]'::jsonb),
    'sikayetler', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'eden', a.ad_soyad, 'edilen', b.ad_soyad, 'mesajlar', s.mesajlar, 'created_at', s.created_at) order by s.id desc)
                              from ozel.uye_sikayet s join ozel.uyeler a on a.id = s.eden join ozel.uyeler b on b.id = s.edilen), '[]'::jsonb));
end $$;

-- Yönetim üyeye yazar; "son"a kadar olan üye mesajları okundu sayılır
create or replace function public.uye_mesaj_cevap(anahtar text, uye uuid, metin text, son bigint default 0) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  insert into ozel.uye_mesaj (gonderen, alan, metin) values (null, uye_mesaj_cevap.uye, btrim(uye_mesaj_cevap.metin));
  update ozel.uye_mesaj m set okundu = true where m.gonderen = uye_mesaj_cevap.uye and m.alan is null and not m.okundu and m.id <= son;
end $$;

-- islem: 'okundu' ("son"a kadar) ya da 'sil' (yönetimin bu üyeyle yazışması; üyelerin kendi aralarındakine dokunmaz)
create or replace function public.uye_mesaj_islem(anahtar text, uye uuid, islem text, son bigint default 0) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  if islem = 'okundu' then
    update ozel.uye_mesaj m set okundu = true where m.gonderen = uye_mesaj_islem.uye and m.alan is null and not m.okundu and m.id <= son;
  elsif islem = 'sil' then
    delete from ozel.uye_mesaj m where (m.gonderen = uye_mesaj_islem.uye and m.alan is null) or (m.gonderen is null and m.alan = uye_mesaj_islem.uye);
  else raise exception 'bilinmeyen işlem' using errcode = '22023'; end if;
end $$;

-- Şikâyet görüldü: kopyasıyla birlikte silinir (hesabı kapatmak için uye_islem 'kapat')
create or replace function public.uye_sikayet_sil(anahtar text, kayit bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.forum_yetki(anahtar) then raise exception 'yetki yok' using errcode = '42501'; end if;
  delete from ozel.uye_sikayet s where s.id = kayit;
end $$;

-- izinler (create or replace, var olan uye_sayfa, uye_yonetim ve forum_bekleyenler izinlerini korur)
revoke all on function public.uye_yaz(text, text, jsonb), public.uye_duzelt(text, text, bigint, text, text), public.uye_mesaj_yaz(text, text, uuid),
  public.uye_mesaj_okudum(text, bigint, uuid), public.uye_kisi_islem(text, uuid, text), public.uye_sikayet_sil(text, bigint), public.uye_duzeltme_islem(text, text, bigint, int, text), public.uye_mesaj_cevap(text, uuid, text, bigint),
  public.uye_mesaj_islem(text, uuid, text, bigint) from public;
grant execute on function public.uye_yaz(text, text, jsonb), public.uye_duzelt(text, text, bigint, text, text), public.uye_mesaj_yaz(text, text, uuid),
  public.uye_mesaj_okudum(text, bigint, uuid), public.uye_kisi_islem(text, uuid, text), public.uye_sikayet_sil(text, bigint), public.uye_duzeltme_islem(text, text, bigint, int, text), public.uye_mesaj_cevap(text, uuid, text, bigint),
  public.uye_mesaj_islem(text, uuid, text, bigint) to anon, authenticated;

notify pgrst, 'reload schema';
