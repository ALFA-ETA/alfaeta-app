-- 0020: pist günü (22.12.2026): sürüş ve tur kaydı, pist notları, canlı telemetri yayını
-- Uygulama bu dosya uygulanmadan da açılır: sürüş ve not düğmeleri gizli kalır, telemetri yalnız alıcının bağlı olduğu bilgisayarda görünür.
-- Tekrar çalıştırılabilir.

-- Sürüşü yöneten ve telemetriyi yayınlayan: kaptanlar ve elektronik birimi
create or replace function pist_yetkisi() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(ben_kaptan() or ben_birim() = 'elektronik', false)
$$;
revoke all on function pist_yetkisi() from public, anon;
grant execute on function pist_yetkisi() to authenticated;

create table if not exists pist_suruslari (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create index if not exists pist_suruslari_olusturma on pist_suruslari (olusturma);
create table if not exists pist_notlari (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  kisi text generated always as (veri->>'kisi') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid(),
  constraint pist_notu_metin check (length(btrim(coalesce(veri->>'metin', ''))) between 1 and 500));
create index if not exists pist_notlari_olusturma on pist_notlari (olusturma);

do $$ declare t text; begin
  foreach t in array array['pist_suruslari','pist_notlari'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop trigger if exists %I on %I', t || '_damga', t);
    execute format('create trigger %I before insert or update on %I for each row execute function damga()', t || '_damga', t);
    execute format('drop policy if exists oku on %I', t);
    execute format('create policy oku on %I for select using (ben_uye())', t);
    execute format('drop policy if exists surum_kontrol on %I', t);
    execute format('create policy surum_kontrol on %I as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun())', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;

drop policy if exists yaz on pist_suruslari;
create policy yaz on pist_suruslari for insert with check (pist_yetkisi());
drop policy if exists duzenle on pist_suruslari;
create policy duzenle on pist_suruslari for update using (pist_yetkisi()) with check (pist_yetkisi());

-- Notu her üye kendi adına yazar; kaldırma (arşivleme) yazana ve kaptanlara açık
drop policy if exists yaz on pist_notlari;
create policy yaz on pist_notlari for insert with check (ben_uye() and benim(kisi));
drop policy if exists duzenle on pist_notlari;
create policy duzenle on pist_notlari for update using (ben_uye() and (benim(kisi) or ben_kaptan())) with check (benim(kisi) or ben_kaptan());

-- Canlı yayın: 'telemetri' özel kanalı. Mesajlar veritabanında saklanmaz. Üye olmayan dinleyemez, yetkisi olmayan sahte veri gönderemez.
drop policy if exists telemetri_dinle on realtime.messages;
create policy telemetri_dinle on realtime.messages for select to authenticated
  using ((select realtime.topic()) = 'telemetri' and extension = 'broadcast' and (select public.ben_uye()));
drop policy if exists telemetri_yayinla on realtime.messages;
create policy telemetri_yayinla on realtime.messages for insert to authenticated
  with check ((select realtime.topic()) = 'telemetri' and extension = 'broadcast' and (select public.pist_yetkisi()));
