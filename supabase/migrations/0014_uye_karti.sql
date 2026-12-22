-- Üye kartları (22.12.2026): kart bilgisi uyeler.veri içindedir (siteProfil, baglantilar, okul, foto).
-- Web sitesi yalnızca siteProfil.gorunsun = true diyen etkin üyeleri gösterir; tercih yoksa üye gizlidir.
-- Fotoğraf özel 'dosyalar' kovasında kalır. Site ziyaretçisi (anon) yalnızca bu üyelerin o an kullandığı
-- kart fotoğrafını okuyabilir; üye kartını kapatınca, ayrılınca ya da hesabı donunca erişim kendiliğinden kapanır.
-- Tekrar çalıştırılabilir.

-- Kart fotoğrafının depo yolu ('sb:' öneki olmadan) ya da null.
-- Yalnız üyenin kendi profil/<id>/ klasörü sayılır: foto alanına başka bir dosyanın yolu yazılarak o dosya dışarı açılamaz.
create or replace function public.site_uye_foto(u public.uyeler) returns text
language sql stable set search_path = public as $$
  select case
    when not u.arsiv
      and u.veri#>'{siteProfil,gorunsun}' = 'true'::jsonb
      and coalesce(u.veri->'donduruldu', 'false'::jsonb) <> 'true'::jsonb
      and u.veri->>'ayrildi' is null
      and split_part(f.ref, '/', 1) = 'sb:profil'
      and split_part(f.ref, '/', 2) = u.id
      and split_part(f.ref, '/', 3) <> ''
      and split_part(f.ref, '/', 4) = ''
    then substr(f.ref, 4)
  end
  from (select coalesce(nullif(u.veri#>>'{siteProfil,foto}', ''), u.veri->>'foto') as ref) f
$$;
revoke all on function public.site_uye_foto(public.uyeler) from public, anon, authenticated;

-- security definer: anon, uyeler tablosunu okuyamaz; yalnızca "bu dosya sitede mi" cevabını alır
create or replace function public.site_fotosu_mu(yol text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from uyeler u
    where u.id = split_part(yol, '/', 2) and site_uye_foto(u) = yol
  )
$$;
revoke all on function public.site_fotosu_mu(text) from public;
grant execute on function public.site_fotosu_mu(text) to anon, authenticated;

drop policy if exists "site uye fotografi" on storage.objects;
create policy "site uye fotografi" on storage.objects for select to anon
  using (bucket_id = 'dosyalar' and public.site_fotosu_mu(name));

-- Site onayı, tanıtım, e-posta ve bağlantılar kişiseldir: kaptan başka bir üyeyi düzenlerken olduğu gibi kalır.
-- Tek istisna kart fotoğrafıdır (siteProfil.foto): onu kaptan da yükler. Kart yine ancak üye açtıysa sitede görünür.
-- Hata vermek yerine eski değer korunur, böylece kaptanın diğer düzenlemesi (alan, rol) kaydedilir.
create or replace function public.uye_kart_koru() returns trigger
language plpgsql security definer set search_path = public as $$
declare profil jsonb;
begin
  if auth.uid() is null or new.id = auth.uid()::text then return new; end if;
  profil := (coalesce(old.veri->'siteProfil', '{}'::jsonb) - 'foto')
    || jsonb_strip_nulls(jsonb_build_object('foto', new.veri#>'{siteProfil,foto}'));
  new.veri := (new.veri - array['siteProfil', 'baglantilar'])
    || jsonb_strip_nulls(jsonb_build_object('siteProfil', nullif(profil, '{}'::jsonb), 'baglantilar', old.veri->'baglantilar'));
  return new;
end $$;
drop trigger if exists uyeler_kart_koru on public.uyeler;
create trigger uyeler_kart_koru before update on public.uyeler for each row execute function public.uye_kart_koru();
