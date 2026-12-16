-- Yönetimde ana kaptan ile birim kaptanları arasındaki fark kalkıyor:
-- ana kaptanın yapabildiği her yönetim işini (sezon ayarları dahil) tüm kaptanlar yapabilir.
-- ben_ana() artık tüm kaptanlar için doğru; ona bağlı tüm RLS kuralları ve tetikleyiciler kendiliğinden genişler.
create or replace function ben_ana() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((ben()).rol in ('ana','kaptan'), false)
$$;

-- Kanal görünürlüğü: kaptanlar her kanalı görür
create or replace function kanal_gorur(k text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare u uyeler; kv jsonb; g jsonb; v boolean; h text; r text[];
begin
  u := ben();
  if u.id is null then return false; end if;
  if u.rol in ('ana','kaptan') then return true; end if;
  select veri into kv from kanallar where id = k and not arsiv;
  if kv is null then return u.rol <> 'uye'; end if;
  g := case when jsonb_typeof(kv->'gorenler') = 'array' and jsonb_array_length(kv->'gorenler') > 0 then kv->'gorenler'
            when kv->>'birim' is not null then jsonb_build_array(kv->>'birim') else null end;
  v := g is null or u.rol <> 'uye' or g ? u.birim;
  h := kv #>> array['izinler','@herkes','gor'];
  if h is not null then v := h = 'evet'; end if;
  select array_agg(kv #>> array['izinler', ro.id, 'gor']) into r
    from roller ro where not ro.arsiv and kv #>> array['izinler', ro.id, 'gor'] is not null and rol_uyesi(ro.veri, u);
  if 'evet' = any(r) then v := true; elsif 'hayir' = any(r) then v := false; end if;
  return v;
end $$;
