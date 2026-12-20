-- TEKNOFEST Elektromobil kurallar kitapçığı otomatik takip ve karşılaştırma tabloları
-- Yazma işlemi yalnızca Edge Function (service_role) tarafından yapılır; tüm onaylı üyeler okuyabilir.

create table if not exists teknofest_kural_belgeleri (
  id text primary key,
  sezon text not null,
  bolum_no integer,
  baslik text not null,
  url text not null,
  dosya_adi text not null,
  metin_ozeti text not null default '',
  guncelleme timestamptz not null default now()
);

create table if not exists teknofest_kural_guncellemeleri (
  id text primary key,
  sezon text not null,
  onceki_sezon text,
  baslik text not null,
  ozet text not null,
  degisiklikler jsonb not null default '[]'::jsonb,
  belgeler jsonb not null default '[]'::jsonb,
  elektronik_pr_url text,
  olusturma timestamptz not null default now()
);

create index if not exists teknofest_kural_guncellemeleri_olusturma_idx
  on teknofest_kural_guncellemeleri (olusturma desc);

alter table teknofest_kural_belgeleri enable row level security;
alter table teknofest_kural_guncellemeleri enable row level security;

drop policy if exists teknofest_belge_oku on teknofest_kural_belgeleri;
create policy teknofest_belge_oku on teknofest_kural_belgeleri
  for select using (ben_uye());

drop policy if exists teknofest_guncelleme_oku on teknofest_kural_guncellemeleri;
create policy teknofest_guncelleme_oku on teknofest_kural_guncellemeleri
  for select using (ben_uye());
