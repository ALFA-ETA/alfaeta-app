-- 0032: kaptan hatırlatmaları ve uygulama içi hata bildirimi (29.12.2026)
--  0015, 0017 ve 0018'den sonra uygulanır. Canlıya alma günü Enes onaylar. Tekrar çalıştırılabilir.
--  1) kaptan_hatirlat: yalnız kaptanlar çağırır. Alıcıyı ve günlük sınırı sunucu belirler.
--  2) hata_bildirimleri: kayıt yalnız kendi adına açılır; yazan ve kaptanlar okur; kaptan yalnız arşivler.
--  3) Ekran görüntüsü depoda hata/<üye>/ klasöründedir; yükleyen ve kaptanlar açar.
--  4) Hesabı silinen üyenin kayıtları ve görüntüleri de silinir.

-- ---------- 1) Kaptan hatırlatması ----------
-- Dönen sayı, bu çağrıda gerçekten bildirim yazılan üye sayısıdır (bugün zaten hatırlatılanlar sayılmaz).
create or replace function kaptan_hatirlat(p_tur text, p_kayit text, p_baslik text, p_metin text, p_hedef jsonb, p_uyeler text[])
returns integer
language plpgsql security definer set search_path = public as $$
declare
  bugun date := (now() at time zone 'Europe/Istanbul')::date;
  d duyurular;
  v_anahtar text;
  alici text[];
begin
  if not ben_kaptan() then raise exception 'Bu işlem yalnız kaptanlara açık'; end if;
  if p_tur = 'rapor' then
    v_anahtar := 'hatirlat-rapor-' || bugun;
  elsif p_tur = 'duyuru' then
    select * into d from duyurular where id = p_kayit and not arsiv;
    if d.id is null then raise exception 'Duyuru bulunamadı'; end if;
    v_anahtar := 'hatirlat-duyuru-' || d.id || '-' || bugun;
  else
    raise exception 'Geçersiz hatırlatma türü';
  end if;
  -- İstemcinin listesi eski olabilir: raporunu yazan ya da duyuruyu gören üye burada düşer
  select array_agg(u.id) into alici
    from uyeler u
   where u.id = any(p_uyeler)
     and not exists (select 1 from bildirimler b where b.uye_id = u.id and b.anahtar = v_anahtar)
     and case p_tur
       when 'rapor' then bildirim_alir(u, 'gorev') and u.rol = 'uye'
         and not exists (select 1 from raporlar r where r.uye = u.id and not r.arsiv and r.veri->>'tarih' >= to_char(bugun - 7, 'YYYY-MM-DD'))
       else bildirim_alir(u, 'duyuru') and u.id is distinct from d.yazar and (d.hedef = 'genel' or u.rol <> 'uye' or u.birim = d.hedef)
         and not coalesce(d.veri->'gordum' ? u.id, false) end;
  if alici is null then return 0; end if;
  perform bildirim_ekle(alici, 'hatirlatma', v_anahtar, p_baslik, p_metin, coalesce(p_hedef, '{}'::jsonb));
  return cardinality(alici);
end $$;
revoke all on function kaptan_hatirlat(text, text, text, text, jsonb, text[]) from public, anon;
grant execute on function kaptan_hatirlat(text, text, text, text, jsonb, text[]) to authenticated;

-- ---------- 2) Hata bildirimleri ----------
create table if not exists hata_bildirimleri (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  yazar text generated always as (veri->>'yazar') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid(),
  constraint hata_metin check (length(coalesce(veri->>'metin', '')) between 1 and 4000),
  constraint hata_ekran check (starts_with(coalesce(veri->>'ekran', 'sb:hata/' || (veri->>'yazar') || '/'), 'sb:hata/' || (veri->>'yazar') || '/')));
create index if not exists hata_bildirimleri_olusturma on hata_bildirimleri (olusturma);
alter table hata_bildirimleri enable row level security;
drop trigger if exists hata_bildirimleri_damga on hata_bildirimleri;
create trigger hata_bildirimleri_damga before insert or update on hata_bildirimleri for each row execute function damga();

create or replace function hata_koru() returns trigger language plpgsql set search_path = public as $$
begin
  if (new.id, new.veri) is distinct from (old.id, old.veri) then raise exception 'Hata bildirimi değiştirilemez, sadece kapatılır'; end if;
  return new;
end $$;
revoke all on function hata_koru() from public, anon, authenticated;
drop trigger if exists hata_bildirimleri_koru on hata_bildirimleri;
create trigger hata_bildirimleri_koru before update on hata_bildirimleri for each row execute function hata_koru();

drop policy if exists oku on hata_bildirimleri;
create policy oku on hata_bildirimleri for select using (ben_uye() and (benim(yazar) or ben_kaptan()));
drop policy if exists ekle on hata_bildirimleri;
create policy ekle on hata_bildirimleri for insert with check (ben_uye() and benim(yazar));
drop policy if exists duzenle on hata_bildirimleri;
create policy duzenle on hata_bildirimleri for update using (ben_kaptan()) with check (ben_kaptan());
drop policy if exists surum_kontrol on hata_bildirimleri;
create policy surum_kontrol on hata_bildirimleri as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun());
drop policy if exists mezun_siniri on hata_bildirimleri;
create policy mezun_siniri on hata_bildirimleri as restrictive for all to authenticated using ((select ben_mezun()) is not true) with check ((select ben_mezun()) is not true);
do $$ begin
  if to_regprocedure('public.iki_adim_tamam()') is not null then
    drop policy if exists iki_adim_siniri on hata_bildirimleri;
    create policy iki_adim_siniri on hata_bildirimleri as restrictive for all to authenticated using ((select iki_adim_tamam())) with check ((select iki_adim_tamam()));
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'hata_bildirimleri') then
    alter publication supabase_realtime add table hata_bildirimleri;
  end if;
end $$;

-- ---------- 3) Ekran görüntüleri ----------
-- Kısıtlayıcı politika: 0017'deki genel kurallar değişse de bu sınır kalır
drop policy if exists "hata siniri" on storage.objects;
create policy "hata siniri" on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'dosyalar' or (storage.foldername(name))[1] is distinct from 'hata' or owner_id = (select auth.uid())::text or (select public.ben_kaptan()))
  with check (bucket_id <> 'dosyalar' or (storage.foldername(name))[1] is distinct from 'hata' or (storage.foldername(name))[2] = (select auth.uid())::text);

-- ---------- 4) Hesap silme ----------
create or replace function uye_hata_sil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into silinecek_dosyalar(yol) select o.name from storage.objects o
   where o.bucket_id = 'dosyalar' and split_part(o.name, '/', 1) = 'hata' and split_part(o.name, '/', 2) = old.id on conflict do nothing;
  delete from hata_bildirimleri where yazar = old.id;
  return old;
end $$;
revoke all on function uye_hata_sil() from public, anon, authenticated;
drop trigger if exists uyeler_hata_sil on uyeler;
create trigger uyeler_hata_sil before delete on uyeler for each row execute function uye_hata_sil();
