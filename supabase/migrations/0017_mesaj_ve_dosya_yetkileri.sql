-- 0017: mesaj, duyuru ve dosya yetkileri (22.12.2026)
-- Uygulama değişikliği gerektirmez; v0.6.5 ve sonrası aynen çalışır. Var olan kayıtlara dokunmaz. Tekrar çalıştırılabilir.
--  1) Mesajın ve duyurunun yazarı ile mesajın kanalı kayıttan sonra değişmez.
--  2) Tepki, anket oyu ve "gördüm" işaretini kişi yalnız kendi adına değiştirir. İki kişi aynı anda tepki verince ya da
--     oylayınca ikisi de kalır (önceden son yazan ötekini siliyordu).
--  3) Kanala yüklenen dosyayı ve sesli mesajı, o kanalı görenler açar.
--  4) Kişisel klasörlere (rapor, profil) yalnız sahibi dosya yükler; profile kaptan da yükleyebilir.

-- ---------- 1-2) Mesajlar ve duyurular ----------
-- Kişi listesinin eski hâlini korur, yalnız "kisi"nin yeni listedeki varlığını uygular
create or replace function kisi_listesi_birlestir(eski jsonb, yeni jsonb, kisi text) returns jsonb
language sql immutable set search_path = public as $$
  with e as (select case when jsonb_typeof(eski) = 'array' then eski else '[]'::jsonb end l),
       y as (select coalesce(jsonb_typeof(yeni) = 'array' and yeni ? kisi, false) var)
  select case when y.var and not e.l ? kisi then e.l || to_jsonb(kisi) when not y.var then e.l - kisi else e.l end from e, y
$$;

create or replace function tepkiler_birlestir(eski jsonb, yeni jsonb, kisi text) returns jsonb
language sql immutable set search_path = public as $$
  with e as (select case when jsonb_typeof(eski) = 'object' then eski else '{}'::jsonb end o),
       y as (select case when jsonb_typeof(yeni) = 'object' then yeni else '{}'::jsonb end o),
       b as (select k, kisi_listesi_birlestir(e.o->k, y.o->k, kisi) l
               from e, y, lateral (select jsonb_object_keys(e.o) union select jsonb_object_keys(y.o)) a(k))
  select coalesce(jsonb_object_agg(k, l) filter (where l <> '[]'::jsonb), '{}'::jsonb) from b
$$;

-- Sorusu ve seçenekleri "eski"den, kişinin oyu "yeni"den gelir
create or replace function anket_birlestir(eski jsonb, yeni jsonb, kisi text) returns jsonb
language sql immutable set search_path = public as $$
  select case when jsonb_typeof(eski->'secenekler') is distinct from 'array' then eski else
    jsonb_set(eski, '{secenekler}', (
      select coalesce(jsonb_agg(jsonb_set(s, '{oy}', kisi_listesi_birlestir(s->'oy', yeni->'secenekler'->(i::int - 1)->'oy', kisi)) order by i), '[]'::jsonb)
      from jsonb_array_elements(eski->'secenekler') with ordinality t(s, i))) end
$$;

-- Yeni kayıttaki anketin seçeneklerini oysuz döndürür
create or replace function anket_oysuz(a jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select case when jsonb_typeof(a->'secenekler') is distinct from 'array' then a else
    jsonb_set(a, '{secenekler}', (select coalesce(jsonb_agg(jsonb_set(s, '{oy}', '[]'::jsonb) order by i), '[]'::jsonb)
      from jsonb_array_elements(a->'secenekler') with ordinality t(s, i))) end
$$;

create or replace function mesaj_koru() returns trigger language plpgsql security definer set search_path = public as $$
declare
  ben_id text := auth.uid()::text;
  eski jsonb := case when tg_op = 'UPDATE' then old.veri else '{}'::jsonb end;
begin
  if ben_id is null then return new; end if;   -- sunucu işleri; girişsiz istek zaten RLS'e takılır
  if tg_op = 'UPDATE' and (new.id, new.veri->>'id', new.veri->>'yazar', new.veri->>'kanal')
       is distinct from (old.id, old.veri->>'id', old.veri->>'yazar', old.veri->>'kanal') then
    raise exception 'Mesajın yazarı ve kanalı değiştirilemez';
  end if;

  if new.veri ? 'tepkiler' or eski ? 'tepkiler' then
    new.veri := jsonb_set(new.veri, '{tepkiler}', tepkiler_birlestir(eski->'tepkiler', new.veri->'tepkiler', ben_id));
  end if;
  if tg_op = 'INSERT' then
    if new.veri ? 'anket' then new.veri := jsonb_set(new.veri, '{anket}', anket_birlestir(anket_oysuz(new.veri->'anket'), new.veri->'anket', ben_id)); end if;
    return new;
  end if;
  if old.veri ? 'anket' then
    new.veri := jsonb_set(new.veri, '{anket}', anket_birlestir(old.veri->'anket', new.veri->'anket', ben_id));
  else
    new.veri := new.veri - 'anket';
  end if;

  if ben_kaptan() or benim(old.veri->>'yazar') then return new; end if;
  if not sadece_alanlar(old.veri, new.veri, array['tepkiler','anket']) then raise exception 'Bu kayıtta sadece tepkiler, anket değişebilir'; end if;
  if new.arsiv <> old.arsiv then raise exception 'Bu kaydı silme yetkin yok'; end if;
  return new;
end $$;

create or replace function duyuru_koru() returns trigger language plpgsql security definer set search_path = public as $$
declare ben_id text := auth.uid()::text;
begin
  if ben_id is null then return new; end if;
  if tg_op = 'INSERT' then
    new.veri := jsonb_set(new.veri, '{gordum}', kisi_listesi_birlestir('[]'::jsonb, new.veri->'gordum', ben_id));
    return new;
  end if;
  if (new.id, new.veri->>'id', new.veri->>'yazar') is distinct from (old.id, old.veri->>'id', old.veri->>'yazar') then
    raise exception 'Duyurunun yazarı değiştirilemez';
  end if;
  new.veri := jsonb_set(new.veri, '{gordum}', kisi_listesi_birlestir(old.veri->'gordum', new.veri->'gordum', ben_id));
  if ben_kaptan() or benim(old.veri->>'yazar') then return new; end if;
  if not sadece_alanlar(old.veri, new.veri, array['gordum']) then raise exception 'Bu kayıtta sadece gordum değişebilir'; end if;
  if new.arsiv <> old.arsiv then raise exception 'Bu kaydı silme yetkin yok'; end if;
  return new;
end $$;
revoke all on function mesaj_koru() from public, anon, authenticated;
revoke all on function duyuru_koru() from public, anon, authenticated;

drop trigger if exists mesajlar_koru on mesajlar;
create trigger mesajlar_koru before insert or update on mesajlar for each row execute function mesaj_koru();
drop trigger if exists duyurular_koru on duyurular;
create trigger duyurular_koru before insert or update on duyurular for each row execute function duyuru_koru();

-- ---------- 3) Kanal dosyaları ----------
-- Silinmiş kanalın dosyaları arşivde kalır: herkese açık kanalınki herkese, birim kanalınınki o birime
create or replace function kanal_dosyasi_gorur(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select kanal_gorur(k) or (ben_uye() and exists (
    select 1 from kanallar x where x.id = k and x.arsiv
      and coalesce(x.veri->>'birim', ben_birim()) = ben_birim()
      and (jsonb_typeof(x.veri->'gorenler') is distinct from 'array' or x.veri->'gorenler' = '[]'::jsonb or x.veri->'gorenler' ? ben_birim())
      and coalesce(x.veri->>'izinler', '') !~ '"gor"'))
$$;

create index if not exists mesajlar_ses_idx on mesajlar ((veri->>'sesVeri')) where veri ? 'sesVeri';
create or replace function ses_gorur(yol text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from mesajlar m where m.veri ? 'sesVeri' and m.veri->>'sesVeri' = 'sb:' || yol and not m.arsiv and kanal_gorur(m.kanal))
$$;
revoke all on function kanal_dosyasi_gorur(text) from public, anon;
revoke all on function ses_gorur(text) from public, anon;
grant execute on function kanal_dosyasi_gorur(text) to authenticated;
grant execute on function ses_gorur(text) to authenticated;

-- Dosya Arşivi listesi de aynı kurala uyar
drop policy if exists oku on dosyalar;
create policy oku on dosyalar for select to authenticated using (
  ben_uye() and (benim(yukleyen) or coalesce(veri->>'ref', '') not like 'sb:kanal/%' or kanal_dosyasi_gorur(split_part(veri->>'ref', '/', 2))));

drop policy if exists "dosyalar okuma" on storage.objects;
create policy "dosyalar okuma" on storage.objects for select to authenticated using (
  bucket_id = 'dosyalar' and public.ben_uye() and case (storage.foldername(name))[1]
    when 'taahhutnameler' then public.ben_kaptan() or (storage.foldername(name))[3] = auth.uid()::text
    when 'kanal' then owner_id = auth.uid()::text or public.kanal_dosyasi_gorur((storage.foldername(name))[2])
    when 'ses' then owner_id = auth.uid()::text or public.ses_gorur(name)
    else true end);

-- ---------- 4) Yükleme ----------
drop policy if exists "dosyalar yukleme" on storage.objects;
create policy "dosyalar yukleme" on storage.objects for insert to authenticated with check (
  bucket_id = 'dosyalar' and public.ben_uye() and case (storage.foldername(name))[1]
    when 'taahhutnameler' then (storage.foldername(name))[3] = auth.uid()::text
    when 'arsiv' then public.ben_ana() or (storage.foldername(name))[3] in (public.ben_birim(), 'genel')
    when 'kanal' then public.kanal_gorur((storage.foldername(name))[2])
    when 'rapor' then (storage.foldername(name))[2] = auth.uid()::text
    when 'profil' then public.ben_kaptan() or (storage.foldername(name))[2] = auth.uid()::text
    else true end);
