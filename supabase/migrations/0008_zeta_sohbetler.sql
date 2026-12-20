-- Kişiye özel ZETA sohbet geçmişi (telefon, tablet ve masaüstü arasında senkron)
-- RLS ile kilitlidir: Takım Kaptanı dahil başka hiç kimse bir üyenin ZETA sohbetlerini okuyamaz, yazamaz veya silemez.

create table if not exists zeta_sohbetler (
  id text primary key,
  uye_id text not null default auth.uid()::text,
  veri jsonb not null,
  guncelleme timestamptz not null default now()
);

create index if not exists zeta_sohbetler_uye_idx on zeta_sohbetler (uye_id, guncelleme desc);

alter table zeta_sohbetler enable row level security;

drop policy if exists zeta_sohbet_oku on zeta_sohbetler;
drop policy if exists zeta_sohbet_ekle on zeta_sohbetler;
drop policy if exists zeta_sohbet_guncelle on zeta_sohbetler;
drop policy if exists zeta_sohbet_sil on zeta_sohbetler;

create policy zeta_sohbet_oku on zeta_sohbetler
  for select using (ben_uye() and benim(uye_id));

create policy zeta_sohbet_ekle on zeta_sohbetler
  for insert with check (ben_uye() and benim(uye_id));

create policy zeta_sohbet_guncelle on zeta_sohbetler
  for update using (ben_uye() and benim(uye_id))
  with check (ben_uye() and benim(uye_id));

create policy zeta_sohbet_sil on zeta_sohbetler
  for delete using (ben_uye() and benim(uye_id));
