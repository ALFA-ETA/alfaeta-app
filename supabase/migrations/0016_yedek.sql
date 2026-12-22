-- 0016: Haftalık şifreli yedek (22.12.2026, Enes onayladı).
-- Yalnız okuyan iki fonksiyon. İkisini de sadece `yedek` Edge Function'ı (service_role) çağırabilir; çıktı orada
-- şifrelenir, dışarı düz veri çıkmaz. Yeni eklenen public tablolar kendiliğinden yedeğe girer.

-- Bütün public tablolar + giriş hesapları + dosya kayıtları, tek anlık görüntü olarak (stable: hepsi aynı ana ait).
-- Oturumlar ve tek kullanımlık kodlar yedeğe girmez.
create or replace function public.yedek_al() returns text
language plpgsql stable security definer set search_path = '' as $$
declare t record; satirlar jsonb; tablolar jsonb := '{}'::jsonb;
begin
  for t in
    select c.oid, c.relname,
      (select jsonb_agg(a.attname order by a.attnum) from pg_catalog.pg_attribute a
        where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = '') as kolonlar
    from pg_catalog.pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relispartition
    order by c.relname
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t.relname) into satirlar;
    tablolar := tablolar || jsonb_build_object(t.relname, jsonb_build_object('kolonlar', t.kolonlar, 'satirlar', satirlar));
  end loop;

  return jsonb_build_object(
    'bicim', 1,
    'zaman', now(),
    'tablolar', tablolar,
    'hesaplar', (select coalesce(jsonb_agg(to_jsonb(u) || jsonb_build_object(
        'confirmation_token', '', 'recovery_token', '', 'email_change_token_new', '', 'email_change_token_current', '',
        'phone_change_token', '', 'reauthentication_token', '')), '[]'::jsonb) from auth.users u),
    'kimlikler', (select coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb) from auth.identities i),
    'kovalar', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'public', b.public,
        'file_size_limit', b.file_size_limit, 'allowed_mime_types', b.allowed_mime_types)), '[]'::jsonb) from storage.buckets b),
    'dosyalar', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id::text || '_' || coalesce(o.version, '0'),
        'kova', o.bucket_id, 'yol', o.name, 'tur', o.metadata->>'mimetype', 'boyut', (o.metadata->>'size')::bigint,
        'sahip', o.owner_id)), '[]'::jsonb) from storage.objects o)
  )::text;
end $$;

-- Dosya listesi. Kimlik = nesne + sürüm: aynı kimlik hep aynı içeriktir, bu yüzden her hafta yalnız yeniler indirilir.
create or replace function public.yedek_dosyalar() returns table (id text, kova text, yol text, boyut bigint)
language sql stable security definer set search_path = '' as $$
  select o.id::text || '_' || coalesce(o.version, '0'), o.bucket_id, o.name, (o.metadata->>'size')::bigint
  from storage.objects o order by o.created_at, o.id
$$;

revoke all on function public.yedek_al() from public, anon, authenticated;
revoke all on function public.yedek_dosyalar() from public, anon, authenticated;
grant execute on function public.yedek_al() to service_role;
grant execute on function public.yedek_dosyalar() to service_role;
