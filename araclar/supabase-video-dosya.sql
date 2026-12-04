-- Ziyaretçinin telefondan VİDEO DOSYASI göndermesi · Supabase kurulumu (birden çok kez çalıştırılabilir)
-- Önce araclar/supabase-video.sql (video_istekleri) ve araclar/supabase-meydan.sql (forum_yetki, "meydan" kovası) kurulmuş olmalı.
--
-- Akış:
--  * Ziyaretçi Videolar sekmesinde "Telefondan video yükle"yi seçer; dosya GİZLİ "video-istek" kovasına yüklenir
--    (en çok 50 MB: Supabase ücretsiz planının dosya sınırı). İlk kareden küçük bir kapak fotoğrafı "meydan" kovasına gider.
--  * İstek video_istekleri tablosuna "dosya" (ve "kapak") ile yazılır; link boş kalır.
--  * Kovada HİÇBİR okuma kuralı yok: onaylanana kadar videoyu kimse göremez, kova dosya barındırmak için kötüye kullanılamaz.
--    Videoyu yalnız panel yöneticisi "video-istek" Edge Function'ı üzerinden 1 saatlik imzalı bağlantıyla izler/indirir.
--  * Yönetici videoyu dernek YouTube kanalına yükler, linkini panelde yapıştırıp onaylar; video sitede link olarak yayınlanır,
--    dosya kovadan silinir. Reddedilirse de dosya silinir.
--  * Kova dolmasın diye aynı anda en çok 12 bekleyen video dosyası kabul edilir (12 x 50 MB = 600 MB; ücretsiz plan 1 GB).

-- 1) Gizli kova
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('video-istek', 'video-istek', false, 52428800, array['video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Kovada yer var mı (bekleyen dosya sayısı). security definer: ziyaretçi dosyaları göremez, yalnız sayı denetlenir.
create or replace function public.video_dosya_yer_var() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 12 from storage.objects where bucket_id = 'video-istek';
$$;
revoke all on function public.video_dosya_yer_var() from public;
grant execute on function public.video_dosya_yer_var() to anon, authenticated;

-- Ziyaretçi yalnız yeni dosya ekleyebilir (rastgele ad); okuyamaz, listeleyemez, değiştiremez, silemez.
drop policy if exists "video dosyasi yukleme" on storage.objects;
create policy "video dosyasi yukleme" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'video-istek' and name ~ '^[0-9]{4}-[0-9]{2}/[0-9a-f-]{36}[.](mp4|mov|webm|3gp)$' and public.video_dosya_yer_var());

-- 2) video_istekleri: link ya da dosya
alter table public.video_istekleri alter column link drop not null;
alter table public.video_istekleri add column if not exists dosya text;
alter table public.video_istekleri add column if not exists kapak text;
alter table public.video_istekleri drop constraint if exists video_istekleri_dosya;
alter table public.video_istekleri add constraint video_istekleri_dosya check (
  dosya is null or dosya ~ '^[0-9]{4}-[0-9]{2}/[0-9a-f-]{36}[.](mp4|mov|webm|3gp)$');
alter table public.video_istekleri drop constraint if exists video_istekleri_kapak;
alter table public.video_istekleri add constraint video_istekleri_kapak check (
  kapak is null or kapak ~ '^[0-9]{4}-[0-9]{2}/[0-9a-f-]{36}[.]jpg$');
alter table public.video_istekleri drop constraint if exists video_istekleri_link_ya_da_dosya;
alter table public.video_istekleri add constraint video_istekleri_link_ya_da_dosya check ((link is null) <> (dosya is null));
grant insert (link, baslik, aciklama, ad, dosya, kapak) on public.video_istekleri to anon, authenticated;

notify pgrst, 'reload schema';
