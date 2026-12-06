-- Çeşnigir-Der · telefon bildirimleri (web push)
-- Bu tablolara tarayıcıdan (anon / authenticated) HİÇ erişilemez: RLS açık, kural yok, yetkiler geri alındı.
-- Yalnız "bildirim" Edge Function'ı (service_role) okur ve yazar. Abone adresleri (endpoint) kimseye görünmez.

create table if not exists public.bildirim_aboneleri (
  endpoint   text primary key check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh     text not null check (length(p256dh) <= 200),
  auth       text not null check (length(auth) <= 100),
  olusturma  timestamptz not null default now(),
  son_basari timestamptz,
  hata_sayisi int not null default 0
);

-- hangi duyuru için ne yapıldı: gonderildi | atlandi (günlük sınır / eskidi) | ilk (kurulumda var olanlar, bildirim gitmez)
create table if not exists public.bildirim_durum (
  duyuru_id text primary key,
  durum     text not null check (durum in ('gonderildi', 'atlandi', 'ilk')),
  zaman     timestamptz not null default now()
);

-- gönderilen her bildirim (günlük sınır bundan sayılır)
create table if not exists public.bildirim_kayit (
  id       bigint generated always as identity primary key,
  zaman    timestamptz not null default now(),
  tur      text not null,
  baslik   text not null,
  kisi     int not null default 0
);

-- VAPID anahtarları (fonksiyon ilk çalışmada kendisi üretir; gizli anahtar hiçbir yere yazılmaz/gösterilmez)
create table if not exists public.bildirim_ayar (
  ad    text primary key,
  deger text not null
);

alter table public.bildirim_aboneleri enable row level security;
alter table public.bildirim_durum     enable row level security;
alter table public.bildirim_kayit     enable row level security;
alter table public.bildirim_ayar      enable row level security;

revoke all on public.bildirim_aboneleri, public.bildirim_durum, public.bildirim_kayit, public.bildirim_ayar from anon, authenticated;

-- yalnız fonksiyon (service_role) okuyup yazabilir
grant select, insert, update, delete on public.bildirim_aboneleri, public.bildirim_durum, public.bildirim_kayit, public.bildirim_ayar to service_role;
grant usage, select on all sequences in schema public to service_role;
