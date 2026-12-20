-- Kalıcı ZETA günlük kullanım kotası (kişi başı + takım geneli tavan)
-- Edge Function soğuk başlangıcında sıfırlanmaz; Azure/GitHub/Gemini kredilerini korur.

create table if not exists public.zeta_kullanim (
  uye_id text not null,
  gun date not null,
  sayi integer not null default 0,
  son_model text,
  guncelleme timestamptz not null default now(),
  primary key (uye_id, gun)
);

alter table public.zeta_kullanim enable row level security;

drop policy if exists zeta_kullanim_oku on public.zeta_kullanim;
create policy zeta_kullanim_oku on public.zeta_kullanim
  for select
  using (
    uye_id = auth.uid()::text
    or exists (
      select 1 from public.uyeler u
      where u.id = auth.uid()::text
        and u.arsiv = false
        and (u.veri->>'rol') in ('ana', 'kaptan')
    )
  );

-- Atomik kota artırma fonksiyonu: hem kişi başı günlük sınırı hem de takım geneli günlük tavanı denetler.
create or replace function public.zeta_kota_artir(
  p_gun date,
  p_kisi_limit integer,
  p_takim_limit integer,
  p_model text default null
)
returns table(ok boolean, kalan integer, takim_toplam integer, sebep text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := auth.uid()::text;
  v_mevcut integer := 0;
  v_takim integer := 0;
begin
  if v_uid is null then
    return query select false, 0, 0, 'oturum'::text;
    return;
  end if;

  select coalesce(sum(sayi), 0) into v_takim
  from public.zeta_kullanim
  where gun = p_gun;

  if v_takim >= p_takim_limit then
    select coalesce(sayi, 0) into v_mevcut
    from public.zeta_kullanim
    where uye_id = v_uid and gun = p_gun;
    return query select false, greatest(0, p_kisi_limit - v_mevcut), v_takim, 'takim'::text;
    return;
  end if;

  select coalesce(sayi, 0) into v_mevcut
  from public.zeta_kullanim
  where uye_id = v_uid and gun = p_gun;

  if v_mevcut >= p_kisi_limit then
    return query select false, 0, v_takim, 'kisi'::text;
    return;
  end if;

  insert into public.zeta_kullanim (uye_id, gun, sayi, son_model, guncelleme)
  values (v_uid, p_gun, 1, p_model, now())
  on conflict (uye_id, gun) do update
    set sayi = public.zeta_kullanim.sayi + 1,
        son_model = coalesce(excluded.son_model, public.zeta_kullanim.son_model),
        guncelleme = now()
  returning sayi into v_mevcut;

  return query select true, greatest(0, p_kisi_limit - v_mevcut), v_takim + 1, 'ok'::text;
end;
$$;

grant execute on function public.zeta_kota_artir(date, integer, integer, text) to authenticated;
