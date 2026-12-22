-- 0013: görev akışı (Yapılacak, Yapılıyor, Kontrolde, Bitti), çalışma yanıtları ve sipariş onayı (22.12.2026)
-- Bu dosya uygulamanın yeni sürümünden ÖNCE uygulanır. Eski sürümler çalışmaya devam eder; tek fark, üyenin
-- "Bitti" demesi reddedilir (görevi artık kaptan ya da görevi veren onaylar) ve ekranda bu yazı görünür.
-- Tekrar çalıştırılabilir.

-- ---------- 1) Çalışma yanıtları: Geliyorum / Gelemem ----------
-- Nedeni yalnız yazan kişi ve kaptanlar okur. "Silme yok" kuralının istisnası: neden kişisel olduğu için sezon
-- kapanınca ya da çalışma silinince yanıt arşivlenmez, tamamen silinir.
create table if not exists calisma_yanitlari (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  etkinlik text generated always as (veri->>'etkinlik') stored, uye text generated always as (veri->>'uye') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid(),
  constraint yanit_kimlik check (id = (veri->>'etkinlik') || '_' || (veri->>'uye')),
  constraint yanit_gecerli check (coalesce(veri->>'yanit', '') in ('gelir', 'gelmez')),
  constraint yanit_neden check (veri->>'yanit' <> 'gelmez' or length(btrim(coalesce(veri->>'neden', ''))) between 1 and 200));
create index if not exists calisma_yanitlari_olusturma on calisma_yanitlari (olusturma);
alter table calisma_yanitlari enable row level security;
drop trigger if exists calisma_yanitlari_damga on calisma_yanitlari;
create trigger calisma_yanitlari_damga before insert or update on calisma_yanitlari for each row execute function damga();

drop policy if exists oku on calisma_yanitlari;
create policy oku on calisma_yanitlari for select using (ben_uye() and (benim(uye) or ben_kaptan()));
drop policy if exists ekle on calisma_yanitlari;
create policy ekle on calisma_yanitlari for insert with check (ben_uye() and benim(uye));
drop policy if exists duzenle on calisma_yanitlari;
create policy duzenle on calisma_yanitlari for update using (ben_uye() and benim(uye)) with check (benim(uye));
drop policy if exists sil on calisma_yanitlari;
create policy sil on calisma_yanitlari for delete using (ben_uye() and (benim(uye) or ben_kaptan()));
drop policy if exists surum_kontrol on calisma_yanitlari;
create policy surum_kontrol on calisma_yanitlari as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun());

-- Hesabı kalıcı silinen üyenin yanıtları da silinir
create or replace function uye_yanitlari_sil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from calisma_yanitlari where uye = old.id;
  return old;
end $$;
revoke all on function uye_yanitlari_sil() from public, anon, authenticated;
drop trigger if exists uyeler_yanit_sil on uyeler;
create trigger uyeler_yanit_sil after delete on uyeler for each row execute function uye_yanitlari_sil();

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'calisma_yanitlari') then
    alter publication supabase_realtime add table calisma_yanitlari;
  end if;
end $$;

-- ---------- 2) Görev akışı ----------
-- Ortak görevde ekibin her üyesi bütün satırları günceller: aşama, adım ve yorum herkeste aynı kalır.
drop policy if exists duzenle on gorevler;
create policy duzenle on gorevler for update
  using (ben_uye() and (rol_izni('gorev') or benim(atanan) or benim(atayan) or coalesce(veri->'ekip' ? auth.uid()::text, false)));

create or replace function gorev_koru() returns trigger language plpgsql security definer set search_path = public as $$
declare
  eski_y jsonb := coalesce(old.veri->'yorumlar', '[]'::jsonb);
  yeni_y jsonb := coalesce(new.veri->'yorumlar', '[]'::jsonb);
  n int;
begin
  if auth.uid() is null or ben_kaptan() or benim(old.veri->>'atayan') then return new; end if;
  if not sadece_alanlar(old.veri, new.veri, array['durum','bitis','asama','asamaZaman','adimlar','yorumlar','iade','hatirlatma']) then
    raise exception 'Görevin bilgilerini sadece kaptan değiştirebilir';
  end if;
  if new.arsiv <> old.arsiv then raise exception 'Bu kaydı silme yetkin yok'; end if;
  -- Bitti kararı kaptanın; test görevi test kaydıyla kendiliğinden biter
  if (new.veri->>'durum') is distinct from (old.veri->>'durum') and not (new.veri->>'durum' = 'bitti' and coalesce(jsonb_typeof(old.veri->'test') = 'object', false)) then
    raise exception 'Görevi kontrole gönder, bitti onayını sadece kaptan verebilir';
  end if;
  -- Yorumlar yalnız eklenir ve yalnız kendi adına yazılır
  if jsonb_typeof(yeni_y) <> 'array' then raise exception 'Yorum biçimi geçersiz'; end if;
  n := jsonb_array_length(eski_y);
  if (select coalesce(jsonb_agg(x order by i), '[]'::jsonb) from jsonb_array_elements(yeni_y) with ordinality t(x, i) where i <= n) <> eski_y
     or exists (select 1 from jsonb_array_elements(yeni_y) with ordinality t(x, i) where i > n and x->>'kisi' is distinct from auth.uid()::text) then
    raise exception 'Sadece kendi yorumunu ekleyebilirsin; görev bu arada değiştiyse yeniden dene';
  end if;
  return new;
end $$;
revoke all on function gorev_koru() from public, anon, authenticated;
drop trigger if exists gorevler_koru on gorevler;
create trigger gorevler_koru before update on gorevler for each row execute function gorev_koru();

-- ---------- 3) Sipariş onayı ----------
-- Talebi birimin her üyesi açar ve gelen malzemeyi stoğa ekler; onayı ve "sipariş verildi"yi yalnız kaptan işaretler.
create or replace function malzeme_koru() returns trigger language plpgsql security definer set search_path = public as $$
declare
  eski jsonb := case when tg_op = 'UPDATE' then old.veri else '{}'::jsonb end;
begin
  if auth.uid() is null or ben_kaptan() then return new; end if;
  if (jsonb_typeof(new.veri->'siparis') = 'object' and new.veri->'siparis' is distinct from eski->'siparis')
     or (jsonb_typeof(new.veri#>'{talep,onay}') = 'object' and new.veri#>'{talep,onay}' is distinct from eski#>'{talep,onay}') then
    raise exception 'Siparişi sadece birim kaptanı onaylayabilir';
  end if;
  return new;
end $$;
revoke all on function malzeme_koru() from public, anon, authenticated;
drop trigger if exists malzemeler_koru on malzemeler;
create trigger malzemeler_koru before insert or update on malzemeler for each row execute function malzeme_koru();
