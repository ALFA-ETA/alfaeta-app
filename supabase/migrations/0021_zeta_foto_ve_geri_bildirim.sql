-- 0021: ZETA fotoğraf sınırı ve cevap değerlendirmesi (22.12.2026)
-- Uygulama ve Edge Function bu dosya uygulanmadan da çalışır: fotoğraf sınırı bellekte sayılır, değerlendirme kaydedilmez.

-- ---------- 1) Kişi başı günlük fotoğraf sınırı ----------
alter table public.zeta_kullanim add column if not exists foto integer not null default 0;

-- Sınır aşılmıyorsa hakkı düşer ve true döner. Eksi adet, cevap alınamayınca hakkı geri verir.
create or replace function public.zeta_foto_al(p_uye text, p_adet integer, p_limit integer) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_gun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  insert into zeta_kullanim (uye_id, gun, sayi, foto) values (p_uye, v_gun, 0, 0) on conflict (uye_id, gun) do nothing;
  update zeta_kullanim set foto = greatest(0, foto + p_adet), guncelleme = now()
   where uye_id = p_uye and gun = v_gun and (p_adet < 0 or foto + p_adet <= p_limit);
  return found;
end $$;
revoke all on function public.zeta_foto_al(text, integer, integer) from public, anon, authenticated;
grant execute on function public.zeta_foto_al(text, integer, integer) to service_role;

-- ---------- 2) Cevap değerlendirmesi ----------
-- Soru ve cevap metni BİLEREK yok: sohbet yalnız kişiye özeldir (0008).
create table if not exists public.zeta_geri_bildirim (
  id text primary key,
  uye_id text not null default auth.uid()::text,
  oy text not null check (oy in ('iyi', 'kotu')),
  neden text check (neden in ('yanlis', 'eksik', 'bulamadi', 'anlamadi')),
  model text check (char_length(model) <= 60),
  kaynaklar text[] not null default '{}' check (cardinality(kaynaklar) <= 10),
  zaman timestamptz not null default now()
);
alter table public.zeta_geri_bildirim enable row level security;

drop policy if exists oku on public.zeta_geri_bildirim;
create policy oku on public.zeta_geri_bildirim for select using (benim(uye_id) or ben_kaptan());
drop policy if exists ekle on public.zeta_geri_bildirim;
create policy ekle on public.zeta_geri_bildirim for insert with check (ben_uye() and benim(uye_id));
drop policy if exists duzenle on public.zeta_geri_bildirim;
create policy duzenle on public.zeta_geri_bildirim for update using (ben_uye() and benim(uye_id)) with check (ben_uye() and benim(uye_id));
drop policy if exists surum_kontrol on public.zeta_geri_bildirim;
create policy surum_kontrol on public.zeta_geri_bildirim as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun());
