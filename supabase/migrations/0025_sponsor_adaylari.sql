-- 0025: Sponsor adayları (23.12.2026, Enes istedi)
-- Her birimin aday listesi: herkes hepsini görür, üye yalnız kendi biriminin firmasını ekler ve mailini hazırlar.
-- Maili gönderildi diye işaretlemek kaptanların işidir. Sosyal medya ekibinin listesi yoktur.
-- Bu dosya uygulanana kadar Sponsorlar sayfası uygulamada görünmez. Tekrar çalıştırılabilir; 0018'den sonra uygulanır.

create table if not exists sponsor_adaylari (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  birim text generated always as (veri->>'birim') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid(),
  constraint sponsor_firma check (length(btrim(coalesce(veri->>'firma', ''))) between 1 and 120),
  constraint sponsor_birim check (coalesce(veri->>'birim', '') in ('genel', 'elektronik', 'mekanik', 'kompozit')),
  constraint sponsor_durum check (coalesce(veri->>'durum', '') in ('yazilacak', 'yazildi', 'gorusuluyor', 'oldu', 'olmadi')),
  -- Bir ilk mail, bir hatırlatma: aynı firmaya üçüncü mail gitmez
  constraint sponsor_gonderim check (jsonb_typeof(coalesce(veri->'gonderimler', '[]'::jsonb)) = 'array' and jsonb_array_length(coalesce(veri->'gonderimler', '[]'::jsonb)) <= 2));
create index if not exists sponsor_adaylari_olusturma on sponsor_adaylari (olusturma);
alter table sponsor_adaylari enable row level security;
drop trigger if exists sponsor_adaylari_damga on sponsor_adaylari;
create trigger sponsor_adaylari_damga before insert or update on sponsor_adaylari for each row execute function damga();

drop policy if exists oku on sponsor_adaylari;
create policy oku on sponsor_adaylari for select using (ben_uye());
drop policy if exists ekle on sponsor_adaylari;
create policy ekle on sponsor_adaylari for insert with check (ben_uye() and (birim = ben_birim() or ben_kaptan()));
drop policy if exists duzenle on sponsor_adaylari;
create policy duzenle on sponsor_adaylari for update
  using (ben_uye() and (birim = ben_birim() or ben_kaptan())) with check (ben_uye() and (birim = ben_birim() or ben_kaptan()));
drop policy if exists surum_kontrol on sponsor_adaylari;
create policy surum_kontrol on sponsor_adaylari as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun());
drop policy if exists mezun_siniri on sponsor_adaylari;
create policy mezun_siniri on sponsor_adaylari as restrictive for all to authenticated using ((select ben_mezun()) is not true) with check ((select ben_mezun()) is not true);
-- 0024 (iki adımlı giriş) uygulanmışsa aynı sınır burada da geçerli olur. 0024 sonra uygulanırsa bu tabloyu kendisi kapsar.
do $$ begin
  if to_regprocedure('public.iki_adim_tamam()') is not null then
    drop policy if exists iki_adim_siniri on sponsor_adaylari;
    create policy iki_adim_siniri on sponsor_adaylari as restrictive for all to authenticated using ((select iki_adim_tamam())) with check ((select iki_adim_tamam()));
  end if;
end $$;

-- "ACME A.Ş." ile "Acme" aynı firmadır: harf, rakam ve şirket türü dışındakiler karşılaştırılmaz (uygulamada firmaAnahtari ile aynı)
create or replace function firma_anahtari(p text) returns text language sql immutable set search_path = public as $$
  select regexp_replace(regexp_replace(translate(lower(translate(coalesce(p, ''), 'İIÇĞÖŞÜ', 'iiçğöşü')), 'ıçğöşü', 'icgosu'),
    '\m(a\.? ?s\.?|ltd\.?|sti\.?|san\.?|tic\.?|ve)(?=\s|$)', '', 'g'), '[^a-z0-9]', '', 'g')
$$;

create or replace function sponsor_koru() returns trigger language plpgsql security definer set search_path = public as $$
declare
  eski_g jsonb := case when tg_op = 'UPDATE' then coalesce(old.veri->'gonderimler', '[]'::jsonb) else '[]'::jsonb end;
begin
  if auth.uid() is null then return new; end if;
  -- shortcut: aynı anda eklenen iki aynı firma yakalanmaz; olursa listede ikisi de görünür, biri çıkarılır
  if not new.arsiv and (tg_op = 'INSERT' or old.arsiv or firma_anahtari(new.veri->>'firma') <> firma_anahtari(old.veri->>'firma')) and exists (
    select 1 from sponsor_adaylari x where x.id <> new.id and not x.arsiv and firma_anahtari(x.veri->>'firma') = firma_anahtari(new.veri->>'firma')) then
    raise exception 'Bu firma listede zaten var';
  end if;
  -- Ekleyen, firmayı gerçekten ekleyen kişidir; sonradan kimse değiştiremez
  if new.veri->>'ekleyen' is distinct from (case when tg_op = 'INSERT' then auth.uid()::text else old.veri->>'ekleyen' end) then
    raise exception 'Firmayı ekleyen kişi değiştirilemez';
  end if;
  -- Uygulamadan giden mailin kaydı (0026) eski bir ekrandan silinemez
  if exists (select 1 from jsonb_array_elements(eski_g) e where e ? 'id' and not coalesce(new.veri->'gonderimler', '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('id', e->'id'))) then
    raise exception 'Bu firmaya az önce mail gitti, sayfayı yenile';
  end if;
  if ben_kaptan() then return new; end if;
  -- Yazışmayı okumak için kimse kendini "iletişime geçen" yapamaz; devri o üye ya da kaptan yapar
  if tg_op = 'UPDATE' and new.veri->>'sorumlu' is distinct from old.veri->>'sorumlu' and old.veri->>'sorumlu' is distinct from auth.uid()::text
    and exists (select 1 from sponsor_yazilari y where y.aday = old.id) then
    raise exception 'Bu firmayı sadece iletişime geçen üye ya da kaptan devredebilir';
  end if;
  if coalesce(new.veri->'gonderimler', '[]'::jsonb) <> eski_g then
    raise exception 'Maili sadece kaptan gönderebilir';
  end if;
  if tg_op = 'UPDATE' and new.arsiv and not old.arsiv and jsonb_array_length(eski_g) > 0 then
    raise exception 'Mail gönderilmiş firmayı listeden sadece kaptan çıkarabilir';
  end if;
  return new;
end $$;
-- Yazışma: firmanın cevabında kişisel bilgi olabilir; yalnız kaptanlar ve firmayla iletişime geçen üye okur.
-- Firma listeden çıkarılınca o üyeye de kapanır.
create table if not exists sponsor_yazilari (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  aday text generated always as (veri->>'aday') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid(),
  constraint sponsor_yazi_tur check (coalesce(veri->>'tur', '') in ('gelen', 'giden')),
  constraint sponsor_yazi_durum check (veri->>'tur' = 'gelen' or coalesce(veri->>'durum', '') in ('taslak', 'onayda', 'gonderildi')),
  constraint sponsor_yazi_metin check (length(coalesce(veri->>'metin', '')) between 1 and 8000));
create index if not exists sponsor_yazilari_aday on sponsor_yazilari (aday);
alter table sponsor_yazilari enable row level security;
drop trigger if exists sponsor_yazilari_damga on sponsor_yazilari;
create trigger sponsor_yazilari_damga before insert or update on sponsor_yazilari for each row execute function damga();

create or replace function sponsor_ilgili(p_aday text) returns boolean language sql stable security definer set search_path = public as $$
  select ben_uye() and (ben_kaptan() or exists (select 1 from sponsor_adaylari a where a.id = p_aday and not a.arsiv and a.veri->>'sorumlu' = auth.uid()::text))
$$;
drop policy if exists oku on sponsor_yazilari;
create policy oku on sponsor_yazilari for select using (sponsor_ilgili(aday));
-- Üye yalnız kendi yanıtının taslağını yazar ve onaya gönderir; gelen cevabı ekleyen ve yanıtı gönderen kaptandır
drop policy if exists ekle on sponsor_yazilari;
create policy ekle on sponsor_yazilari for insert with check (sponsor_ilgili(aday) and benim(veri->>'kisi') and (ben_kaptan() or (veri->>'tur' = 'giden' and veri->>'durum' <> 'gonderildi')));
drop policy if exists duzenle on sponsor_yazilari;
create policy duzenle on sponsor_yazilari for update
  using (sponsor_ilgili(aday) and (ben_kaptan() or (veri->>'tur' = 'giden' and veri->>'durum' <> 'gonderildi')))
  with check (sponsor_ilgili(aday) and (ben_kaptan() or (veri->>'tur' = 'giden' and veri->>'durum' <> 'gonderildi')));
drop policy if exists surum_kontrol on sponsor_yazilari;
create policy surum_kontrol on sponsor_yazilari as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun());
drop policy if exists mezun_siniri on sponsor_yazilari;
create policy mezun_siniri on sponsor_yazilari as restrictive for all to authenticated using ((select ben_mezun()) is not true) with check ((select ben_mezun()) is not true);
do $$ begin
  if to_regprocedure('public.iki_adim_tamam()') is not null then
    drop policy if exists iki_adim_siniri on sponsor_yazilari;
    create policy iki_adim_siniri on sponsor_yazilari as restrictive for all to authenticated using ((select iki_adim_tamam())) with check ((select iki_adim_tamam()));
  end if;
end $$;

-- Cevap gelince firmayla iletişime geçen üyeye bildirim (0015). Firmanın yazdığı metin bildirime konmaz.
create or replace function sponsor_yazi_bildirim() returns trigger language plpgsql security definer set search_path = public as $$
declare a sponsor_adaylari; kime text[];
begin
  if new.arsiv or new.veri->>'tur' <> 'gelen' then return null; end if;
  select * into a from sponsor_adaylari where id = new.aday and not arsiv;
  select array_agg(u.id) into kime from uyeler u where u.id = a.veri->>'sorumlu' and u.id is distinct from auth.uid()::text and bildirim_alir(u);
  perform bildirim_ekle(kime, 'sponsor', 'sp-' || a.id || '-cevapla-' || new.id, 'Sponsordan cevap geldi: ' || (a.veri->>'firma'), 'Cevabı oku ve yanıtını yaz', jsonb_build_object('sayfa', 'sponsor', 'sekme', a.id));
  return null;
exception when others then raise warning 'sponsor_yazi_bildirim: %', sqlerrm; return null;
end $$;
revoke all on function sponsor_yazi_bildirim() from public, anon, authenticated;
drop trigger if exists sponsor_yazilari_bildirim on sponsor_yazilari;
create trigger sponsor_yazilari_bildirim after insert on sponsor_yazilari for each row execute function sponsor_yazi_bildirim();

revoke all on function sponsor_koru() from public, anon, authenticated;
drop trigger if exists sponsor_adaylari_koru on sponsor_adaylari;
create trigger sponsor_adaylari_koru before insert or update on sponsor_adaylari for each row execute function sponsor_koru();

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sponsor_adaylari') then
    alter publication supabase_realtime add table sponsor_adaylari;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sponsor_yazilari') then
    alter publication supabase_realtime add table sponsor_yazilari;
  end if;
end $$;
