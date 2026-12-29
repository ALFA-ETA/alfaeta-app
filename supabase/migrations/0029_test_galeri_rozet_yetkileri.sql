-- 0029: test kaydı, galeri ve sezon rozetleri yetkileri (29.12.2026, Enes)
-- Uygulamanın yeni sürümüyle birlikte uygulanır, tekrar çalıştırılabilir. Eski sürümde aynı birimdeki üye "Düzenle"
-- düğmesini görmeye devam eder ama kaydı reddedilir.

-- ---------- 1) Test Günlüğü: kaydı yalnız testi yapanlar ve kaptanlar değiştirir ----------
-- Diğer üyeler kayda yalnız kendi adına not ekleyebilir.
drop policy if exists duzenle on testler;
create policy duzenle on testler for update using (ben_uye());   -- ayrıntı test_koru tetikleyicisinde

create or replace function test_koru() returns trigger language plpgsql security definer set search_path = public as $$
declare
  eski_g jsonb := coalesce(old.veri->'gecmis', '[]'::jsonb);
  yeni_g jsonb := coalesce(new.veri->'gecmis', '[]'::jsonb);
  n int;
begin
  if auth.uid() is null or ben_kaptan() or coalesce(old.veri->'yapanlar' ? auth.uid()::text, false) then return new; end if;
  if new.arsiv <> old.arsiv or not sadece_alanlar(old.veri, new.veri, array['gecmis']) or jsonb_typeof(yeni_g) <> 'array' then
    raise exception 'Test kaydını sadece testi yapanlar ve kaptanlar değiştirebilir';
  end if;
  n := jsonb_array_length(eski_g);
  if (select coalesce(jsonb_agg(x order by i), '[]'::jsonb) from jsonb_array_elements(yeni_g) with ordinality t(x, i) where i <= n) <> eski_g
     or exists (select 1 from jsonb_array_elements(yeni_g) with ordinality t(x, i) where i > n and (x->>'kisi' is distinct from auth.uid()::text or x ? 'durum')) then
    raise exception 'Sadece kendi notunu ekleyebilirsin; kayıt bu arada değiştiyse yeniden dene';
  end if;
  return new;
end $$;
revoke all on function test_koru() from public, anon, authenticated;
drop trigger if exists testler_koru on testler;
create trigger testler_koru before update on testler for each row execute function test_koru();

-- ---------- 2) Galeri: her üye fotoğraf ekler, kendi fotoğrafını düzenler ve siler ----------
-- "galeri" izni (ve kaptanlık) artık başkasının fotoğrafını yönetmek içindir. Mezun hesabı yalnız bakar.
drop policy if exists yaz on galeri;
create policy yaz on galeri for insert with check (rol_izni('galeri') or (ben_uye() and benim(veri->>'yukleyen')));
drop policy if exists duzenle on galeri;
create policy duzenle on galeri for update
  using (rol_izni('galeri') or (ben_uye() and benim(veri->>'yukleyen')))
  with check (rol_izni('galeri') or (ben_uye() and benim(veri->>'yukleyen')));
drop policy if exists sil on galeri;
create policy sil on galeri for delete using (rol_izni('galeri') or (ben_uye() and benim(veri->>'yukleyen')));
drop policy if exists mezun_ekle on galeri;
create policy mezun_ekle on galeri as restrictive for insert to authenticated with check ((select ben_mezun()) is not true);
drop policy if exists mezun_duzenle on galeri;
create policy mezun_duzenle on galeri as restrictive for update to authenticated using ((select ben_mezun()) is not true);
drop policy if exists mezun_sil on galeri;
create policy mezun_sil on galeri as restrictive for delete to authenticated using ((select ben_mezun()) is not true);

-- ---------- 3) Geçmiş sezon rozetleri ----------
-- Rozetleri sezonu kapatan kaptan yazar. Üyenin kendi cihazından giden kayıt bu alanı değiştirmez; böylece
-- sezon kapanırken çevrimdışı olan bir cihaz da arşivi eski hâliyle ezemez.
create or replace function uye_rozet_koru() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or ben_kaptan() then return new; end if;
  new.veri := (new.veri - 'sezonRozetler') || jsonb_strip_nulls(jsonb_build_object('sezonRozetler', old.veri->'sezonRozetler'));
  return new;
end $$;
revoke all on function uye_rozet_koru() from public, anon, authenticated;
drop trigger if exists uyeler_rozet_koru on uyeler;
create trigger uyeler_rozet_koru before update on uyeler for each row execute function uye_rozet_koru();
