-- Çeşnigir-Der · güvenlik taraması düzeltmeleri (6 Aralık 2026)
-- 1) Sizden Gelenler / ziyaretçi fotoğraf deposu ("meydan"): herkes sınırsız fotoğraf yükleyebiliyordu.
--    Artık 10 dakikada toplam en çok 40 fotoğraf (normal kullanım bunun çok altında). Depo dolup site bozulmasın.
-- 2) Yönetici anahtarı kontrolü (forum_yetki): sahte anahtarla her denemede GitHub'a istek gidiyordu.
--    Artık aynı adresten 10 dakikada 10, toplamda 300 hatalı denemeden sonra GitHub'a hiç sorulmuyor.
--    Doğru anahtar 1 saat önbellekte kaldığı için yöneticinin girişi bu sınırdan etkilenmez.

begin;

-- 1) foto yükleme sınırı
create schema if not exists kural;
revoke all on schema kural from public;
grant usage on schema kural to anon, authenticated;

create or replace function kural.meydan_yukleme_izni()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects o
          where o.bucket_id = 'meydan' and o.created_at > now() - interval '10 minutes') < 40
$$;
revoke all on function kural.meydan_yukleme_izni() from public;
grant execute on function kural.meydan_yukleme_izni() to anon, authenticated;

drop policy if exists "meydan fotograf yukleme" on storage.objects;
create policy "meydan fotograf yukleme" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'meydan'
              and name ~ '^[0-9]{4}-[0-9]{2}/[0-9a-f-]{36}[.]jpg$'
              and kural.meydan_yukleme_izni());

-- 2) yönetici anahtarı deneme sınırı
create table if not exists ozel.yetki_deneme (ip text not null, zaman timestamptz not null default now());
create index if not exists yetki_deneme_zaman on ozel.yetki_deneme (zaman);
alter table ozel.yetki_deneme enable row level security;
revoke all on ozel.yetki_deneme from anon, authenticated;

create or replace function public.forum_yetki(anahtar text)
returns boolean language plpgsql security definer set search_path to '' as $function$
declare
  h text;
  r extensions.http_response;
  ok boolean := false;
  v_ip text := ozel.istek_ip();
begin
  if anahtar is null or char_length(anahtar) < 20 then return false; end if;
  h := encode(extensions.digest(anahtar, 'sha256'), 'hex');
  if exists (select 1 from ozel.yetkili where anahtar_ozet = h and gecerli > now()) then return true; end if;
  -- çok fazla hatalı deneme: GitHub'a sormadan reddet
  if (select count(*) from ozel.yetki_deneme d where d.ip = v_ip and d.zaman > now() - interval '10 minutes') >= 10
     or (select count(*) from ozel.yetki_deneme d where d.zaman > now() - interval '10 minutes') >= 300 then
    return false;
  end if;
  begin
    r := extensions.http((
      'GET', 'https://api.github.com/repos/sguven/cesnigir-der',
      array[extensions.http_header('Authorization', 'Bearer ' || anahtar),
            extensions.http_header('User-Agent', 'cesnigir-der-forum'),
            extensions.http_header('Accept', 'application/vnd.github+json')],
      null, null)::extensions.http_request);
    ok := r.status = 200 and coalesce((r.content::jsonb -> 'permissions' ->> 'push')::boolean, false);
  exception when others then
    ok := false;
  end;
  if ok then
    insert into ozel.yetkili values (h, now() + interval '1 hour')
      on conflict (anahtar_ozet) do update set gecerli = excluded.gecerli;
    delete from ozel.yetkili where gecerli < now();
  else
    begin
      insert into ozel.yetki_deneme (ip) values (v_ip);
      delete from ozel.yetki_deneme where zaman < now() - interval '1 day';
    exception when others then null;   -- salt okunur çağrıda sayaç yazılamazsa da reddetmeye devam et
    end;
  end if;
  return ok;
end $function$;
revoke all on function public.forum_yetki(text) from public, anon, authenticated;
grant execute on function public.forum_yetki(text) to service_role;

commit;
