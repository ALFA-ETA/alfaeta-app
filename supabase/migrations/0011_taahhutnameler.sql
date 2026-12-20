-- 0011: İmzalı sezon taahhütnameleri (kaptan onaylı + geri gönderilebilir + onaylanınca kilitli)
-- Durum akışı: bekliyor (üye imzaladı) → reddedildi (kaptan geri gönderdi, üye tekrar imzalar) → onayli (kilitli, değiştirilemez)

create table if not exists taahhutnameler (
  id text primary key,
  sezon text not null,
  uye_id text not null default auth.uid()::text,
  tam_ad text not null,
  dosya_adi text not null,
  ref text not null,
  belge_hash text not null,
  durum text not null default 'bekliyor' check (durum in ('bekliyor', 'onayli', 'reddedildi')),
  onaylayan text,
  onay_tarihi timestamptz,
  red_notu text,
  imza_tarihi timestamptz not null default now(),
  veri jsonb not null default '{}'::jsonb
);

create unique index if not exists taahhutnameler_sezon_uye_idx
  on taahhutnameler (sezon, uye_id);

create index if not exists taahhutnameler_sezon_tarih_idx
  on taahhutnameler (sezon, imza_tarihi desc);

alter table taahhutnameler enable row level security;

drop policy if exists taahhutname_oku on taahhutnameler;
create policy taahhutname_oku on taahhutnameler
  for select using (ben_kaptan() or benim(uye_id));

drop policy if exists taahhutname_ekle on taahhutnameler;
create policy taahhutname_ekle on taahhutnameler
  for insert with check (ben_uye() and benim(uye_id) and durum = 'bekliyor');

-- Kaptan onaylamadığı sürece güncellenebilir:
--   1) Kaptan: 'bekliyor' veya 'reddedildi' kaydını 'onayli' veya 'reddedildi' yapabilir.
--   2) Üye: yalnızca kendi 'reddedildi' kaydını yeniden imzalayıp 'bekliyor' yapabilir.
-- Onaylanmış ('onayli') kayıt kilitlidir; ne üye ne kaptan değiştirebilir veya silebilir.
drop policy if exists taahhutname_guncelle on taahhutnameler;
create policy taahhutname_guncelle on taahhutnameler
  for update
  using (
    durum <> 'onayli' and (
      ben_kaptan()
      or (benim(uye_id) and durum = 'reddedildi')
    )
  )
  with check (
    (ben_kaptan() and durum in ('onayli', 'reddedildi'))
    or (benim(uye_id) and durum = 'bekliyor')
  );

-- Silme politikası bilerek yok.

-- Storage erişimi: taahhutnameler/<sezon>/<uye_id>/... dosyalarını yalnızca kaptanlar veya dosyanın sahibi okuyabilir.
drop policy if exists "dosyalar okuma" on storage.objects;
create policy "dosyalar okuma" on storage.objects for select to authenticated
  using (
    bucket_id = 'dosyalar' and public.ben_uye() and (
      (storage.foldername(name))[1] <> 'taahhutnameler'
      or public.ben_kaptan()
      or (storage.foldername(name))[3] = auth.uid()::text
    )
  );

drop policy if exists "dosyalar yukleme" on storage.objects;
create policy "dosyalar yukleme" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'dosyalar' and public.ben_uye() and (
      (
        (storage.foldername(name))[1] = 'taahhutnameler'
        and (storage.foldername(name))[3] = auth.uid()::text
      )
      or (
        (storage.foldername(name))[1] <> 'taahhutnameler'
        and (
          (storage.foldername(name))[1] <> 'arsiv'
          or public.ben_ana()
          or (storage.foldername(name))[3] in (public.ben_birim(), 'genel')
        )
      )
    )
  );
