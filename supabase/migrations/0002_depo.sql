-- 0002: Dosya depolama (Supabase Storage).
-- Uygulama dosyaları özel 'dosyalar' kovasına yükler (src/depo.ts), kayıtta 'sb:<yol>' tutar ve
-- açarken 55 dk geçerli imzalı bağlantı alır. Kova herkese açık DEĞİL.
-- Yol düzeni: arsiv/<sezon>/<birim>/..., rapor/<uye>/..., kanal/<kanal>/..., ttr/<bolum>/..., test/..., ses/...
-- Dosya başı sınır 50 MB (ücretsiz plan üst sınırı). Silme yok: kayıtlar arşivlenir, dosya kalır.

insert into storage.buckets (id, name, public, file_size_limit)
values ('dosyalar', 'dosyalar', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- Takım üyesi (davetle katılmış, hesabı aktif) okuyabilir.
drop policy if exists "dosyalar okuma" on storage.objects;
create policy "dosyalar okuma" on storage.objects for select to authenticated
  using (bucket_id = 'dosyalar' and public.ben_uye());

-- Takım üyesi yükleyebilir; arşivde yalnız kendi birimine ya da genele (ana kaptan her yere).
drop policy if exists "dosyalar yukleme" on storage.objects;
create policy "dosyalar yukleme" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'dosyalar' and public.ben_uye() and (
      (storage.foldername(name))[1] <> 'arsiv'
      or public.ben_ana()
      or (storage.foldername(name))[3] in (public.ben_birim(), 'genel')
    )
  );
-- update / delete politikası bilerek yok: yüklenen dosya değiştirilemez, silinemez.
