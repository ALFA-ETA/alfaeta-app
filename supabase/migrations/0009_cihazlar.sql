-- Kişiye özel giriş yapılan cihazlar listesi
-- RLS ile kilitlidir: yalnızca oturumdaki kişi kendi cihaz kayıtlarını görebilir ve yönetebilir.

create table if not exists cihazlar (
  id text primary key,
  uye_id text not null default auth.uid()::text,
  ad text not null,
  os text not null,
  ikon text not null default 'laptop',
  surum text not null default '',
  son_aktif timestamptz not null default now()
);

create index if not exists cihazlar_uye_idx on cihazlar (uye_id, son_aktif desc);

alter table cihazlar enable row level security;

drop policy if exists cihaz_oku on cihazlar;
drop policy if exists cihaz_ekle on cihazlar;
drop policy if exists cihaz_guncelle on cihazlar;
drop policy if exists cihaz_sil on cihazlar;

create policy cihaz_oku on cihazlar
  for select using (ben_uye() and benim(uye_id));

create policy cihaz_ekle on cihazlar
  for insert with check (ben_uye() and benim(uye_id));

create policy cihaz_guncelle on cihazlar
  for update using (ben_uye() and benim(uye_id))
  with check (ben_uye() and benim(uye_id));

create policy cihaz_sil on cihazlar
  for delete using (ben_uye() and benim(uye_id));
