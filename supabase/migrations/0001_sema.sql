-- Alfa Eta takım uygulaması: online şema (Supabase / Postgres)
-- Her koleksiyon bir tablo: id + veri (uygulamadaki nesnenin JSON'u) + arsiv.
-- Yetki sütunları (birim, yazar…) veri'den otomatik türetilir; istemci sadece id/veri/arsiv yazar.
-- SİLME YOK: uygulamada silinen kayıt arsiv=true olur.

create extension if not exists pgcrypto;

-- ---------- Ortak yardımcılar ----------
create or replace function damga() returns trigger language plpgsql as $$
begin new.guncelleme := now(); new.guncelleyen := auth.uid(); return new; end $$;

-- ---------- Üyeler ----------
create table uyeler (
  id text primary key,                       -- auth.users.id (uuid metin olarak)
  veri jsonb not null,
  arsiv boolean not null default false,
  birim text generated always as (veri->>'birim') stored,
  rol text generated always as (coalesce(veri->>'rol','uye')) stored,
  olusturma timestamptz not null default clock_timestamp(),
  guncelleme timestamptz not null default now(),
  guncelleyen uuid default auth.uid()
);

-- Oturumdaki kişi (RLS içinde kullanılır; security definer: uyeler politikasına takılmaz)
create or replace function ben() returns uyeler language sql stable security definer set search_path = public as $$
  select * from uyeler where id = auth.uid()::text and not arsiv and coalesce((veri->>'donduruldu')::boolean, false) = false
$$;
create or replace function ben_uye() returns boolean language sql stable security definer set search_path = public as $$ select (ben()).id is not null $$;
create or replace function ben_rol() returns text language sql stable security definer set search_path = public as $$ select (ben()).rol $$;
create or replace function ben_birim() returns text language sql stable security definer set search_path = public as $$ select (ben()).birim $$;
create or replace function ben_ana() returns boolean language sql stable security definer set search_path = public as $$ select coalesce((ben()).rol = 'ana', false) $$;
create or replace function ben_kaptan() returns boolean language sql stable security definer set search_path = public as $$ select coalesce((ben()).rol in ('ana','kaptan'), false) $$;
create or replace function benim(x text) returns boolean language sql stable as $$ select x = auth.uid()::text $$;

-- ---------- Koleksiyon tabloları ----------
-- Hepsi aynı kalıp: id, veri, arsiv, türetilmiş yetki sütunları, damga
create table gorevler   (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  atanan text generated always as (veri->>'atanan') stored, atayan text generated always as (veri->>'atayan') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table raporlar   (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  uye text generated always as (veri->>'uye') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table etkinlikler(id text primary key, veri jsonb not null, arsiv boolean not null default false,
  birim text generated always as (veri->>'birim') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table yoklamalar (id text primary key, veri jsonb not null, arsiv boolean not null default false,   -- id = etkinlik id; veri = {liste:[uye id], detay:{uye:{gec,neden}}}
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table duyurular  (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  hedef text generated always as (veri->>'hedef') stored, yazar text generated always as (veri->>'yazar') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table kanallar   (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  sira int not null default 0,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table roller     (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  sira int not null default 0,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table mesajlar   (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  kanal text generated always as (veri->>'kanal') stored, yazar text generated always as (veri->>'yazar') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table testler    (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  birim text generated always as (veri->>'birim') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table dosyalar   (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  yukleyen text generated always as (veri->>'yukleyen') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table sezonlar   (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table galeri     (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table emojiler   (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  ekleyen text generated always as (veri->>'ekleyen') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table kayitlar   (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  kisi text generated always as (veri->>'kisi') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table malzemeler (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  birim text generated always as (veri->>'birim') stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table ttr        (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  sira int not null default 0,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table davetler   (id text primary key, veri jsonb not null, arsiv boolean not null default false,   -- id = davet kodu (AE-XXXX-XXXX)
  mail text generated always as (lower(veri->>'mail')) stored,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
-- Tekil ayarlar: kurallar, takim, sabitKanallar, alanlar, kurulum, kurallarOkuyan
create table tekil      (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());

-- AlfaEta bot için ayrılan yer (03.12.2026 kararı): yalnız "cihaz" (Edge Function) yazar, üyeler okur
create table oturumlar      (id text primary key, veri jsonb not null, arsiv boolean not null default false, olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table telemetri_ozet (id text primary key, veri jsonb not null, arsiv boolean not null default false, olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table ariza_olaylari (id text primary key, veri jsonb not null, arsiv boolean not null default false, olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());
create table dtc_sozlugu    (id text primary key, veri jsonb not null, arsiv boolean not null default false, olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid());

-- Davet kodu deneme sınırı
create table davet_deneme (mail text not null, zaman timestamptz not null default now());
create index on davet_deneme (mail, zaman);

do $$ declare t text; begin
  foreach t in array array['uyeler','gorevler','raporlar','etkinlikler','yoklamalar','duyurular','kanallar','roller','mesajlar','testler','dosyalar','sezonlar','galeri','emojiler','kayitlar','malzemeler','ttr','davetler','tekil','oturumlar','telemetri_ozet','ariza_olaylari','dtc_sozlugu'] loop
    execute format('create trigger %I_damga before insert or update on %I for each row execute function damga()', t, t);
    execute format('alter table %I enable row level security', t);
    execute format('create index on %I (olusturma)', t);
  end loop;
end $$;
alter table davet_deneme enable row level security;   -- politikasız: sadece security definer fonksiyonlar erişir

-- ---------- Rol üyeliği ve kanal görme (uygulamadaki roller.ts / hesap.ts karşılığı) ----------
create or replace function rol_uyesi(r jsonb, u uyeler) returns boolean language sql stable as $$
  select case
    when r ? 'alan' and r->>'alan' is not null then u.birim = r->>'alan' and (u.veri->'etiketler') ? (r->>'ad')
    when r ? 'oto' and r->'oto' is not null then u.rol = r#>>'{oto,rol}' and (r#>>'{oto,birim}' is null or u.birim = r#>>'{oto,birim}')
    else coalesce((r->'uyeler') ? u.id, false)
  end
$$;

create or replace function rol_izni(izin text) returns boolean language sql stable security definer set search_path = public as $$
  select ben_ana() or exists (select 1 from roller r where not r.arsiv and rol_uyesi(r.veri, ben()) and (r.veri->'izinler') ? izin)
    -- roller tablosu boşsa uygulamanın varsayılanı: kaptanlar uye/kanal dışındaki izinlere sahip
    or (not exists (select 1 from roller where not arsiv) and ben_rol() = 'kaptan' and izin in ('duyuru','yoklama','gorev','takvim','rapor','sabitle','emoji','galeri'))
$$;

create or replace function kanal_gorur(k text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare u uyeler; kv jsonb; g jsonb; v boolean; h text; r text[];
begin
  u := ben();
  if u.id is null then return false; end if;
  if u.rol = 'ana' then return true; end if;
  select veri into kv from kanallar where id = k and not arsiv;
  if kv is null then return u.rol <> 'uye'; end if;
  g := case when jsonb_typeof(kv->'gorenler') = 'array' and jsonb_array_length(kv->'gorenler') > 0 then kv->'gorenler'
            when kv->>'birim' is not null then jsonb_build_array(kv->>'birim') else null end;
  v := g is null or u.rol <> 'uye' or g ? u.birim;
  h := kv #>> array['izinler','@herkes','gor'];
  if h is not null then v := h = 'evet'; end if;
  select array_agg(kv #>> array['izinler', ro.id, 'gor']) into r
    from roller ro where not ro.arsiv and kv #>> array['izinler', ro.id, 'gor'] is not null and rol_uyesi(ro.veri, u);
  if 'evet' = any(r) then v := true; elsif 'hayir' = any(r) then v := false; end if;
  return v;
end $$;

-- ---------- Alan koruma: başkasının kaydında yalnız izin verilen alanlar değişebilir ----------
create or replace function sadece_alanlar(eski jsonb, yeni jsonb, alanlar text[]) returns boolean language sql immutable as $$
  select (eski - alanlar) = (yeni - alanlar)
$$;

create or replace function uye_koru() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if ben_ana() then return new; end if;
  -- kendi profilini düzenleyen: rol, birim, etiketler değişemez
  if new.id = auth.uid()::text then
    if (old.veri->'rol', old.veri->'birim', old.veri->'etiketler') is distinct from (new.veri->'rol', new.veri->'birim', new.veri->'etiketler') then
      raise exception 'Rol, birim ve etiketleri sadece kaptan değiştirebilir';
    end if;
    return new;
  end if;
  -- birim kaptanı kendi birimindeki üyeyi düzenler ama rolünü/birimini değiştiremez
  if ben_rol() = 'kaptan' and old.birim = ben_birim() and (old.veri->'rol', old.veri->'birim') is not distinct from (new.veri->'rol', new.veri->'birim') then
    return new;
  end if;
  raise exception 'Bu üyeyi düzenleme yetkin yok';
end $$;
create trigger uyeler_koru before update on uyeler for each row execute function uye_koru();

create or replace function tepki_koru() returns trigger language plpgsql security definer set search_path = public as $$
declare izinli text[] := '{}'; i int;
begin
  if ben_kaptan() or benim(old.veri->>tg_argv[0]) then return new; end if;
  for i in 1 .. tg_nargs - 1 loop izinli := izinli || tg_argv[i]; end loop;
  if not sadece_alanlar(old.veri, new.veri, izinli) then raise exception 'Bu kayıtta sadece % değişebilir', array_to_string(izinli, ', '); end if;
  if new.arsiv <> old.arsiv then raise exception 'Bu kaydı silme yetkin yok'; end if;
  return new;
end $$;
-- argüman 1: sahip alanı; sonrakiler: başkasının değiştirebileceği alanlar
create trigger mesajlar_koru  before update on mesajlar  for each row execute function tepki_koru('yazar','tepkiler','anket','tepki');
create trigger duyurular_koru before update on duyurular for each row execute function tepki_koru('yazar','gordum');
create trigger gorevler_koru  before update on gorevler  for each row execute function tepki_koru('atayan','durum','bitis');

create or replace function tekil_koru() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if ben_kaptan() then return new; end if;
  if new.id = 'kurallarOkuyan' and coalesce(old.veri, '[]'::jsonb) || to_jsonb(auth.uid()::text) @> new.veri and new.veri @> coalesce(old.veri, '[]'::jsonb) then return new; end if;
  raise exception 'Bu ayarı sadece kaptanlar değiştirebilir';
end $$;
create trigger tekil_koru before insert or update on tekil for each row execute function tekil_koru();

-- ---------- RLS politikaları ----------
-- uyeler
create policy oku on uyeler for select using (ben_uye());
create policy ekle on uyeler for insert with check (ben_ana());
create policy duzenle on uyeler for update using (ben_uye()) with check (ben_uye());   -- ayrıntı uye_koru tetikleyicisinde

-- görevler: herkes okur (sayaçlar), kaptan verir, atanan bitirir
create policy oku on gorevler for select using (ben_uye());
create policy ekle on gorevler for insert with check (rol_izni('gorev'));
create policy duzenle on gorevler for update using (rol_izni('gorev') or benim(atanan) or benim(atayan));

-- raporlar: kendi raporu + rapor izni olan kaptan (birim kaptanı kendi birimi)
create policy oku on raporlar for select using (benim(uye) or ben_ana() or (rol_izni('rapor') and exists (select 1 from uyeler x where x.id = raporlar.uye and x.birim = ben_birim())));
create policy ekle on raporlar for insert with check (benim(uye));
create policy duzenle on raporlar for update using (benim(uye) or ben_ana());

-- takvim
create policy oku on etkinlikler for select using (ben_ana() or (ben_uye() and (
  case when coalesce((veri->>'toplanti')::boolean, false)
       then veri->>'katilimci' in ('genel', ben_birim()) or (veri->>'katilimci' = 'kaptanlar' and ben_kaptan()) or benim(veri->>'duzenleyen')
       else birim in ('genel', ben_birim()) or ben_kaptan() end)));
create policy ekle on etkinlikler for insert with check (rol_izni('takvim'));
create policy duzenle on etkinlikler for update using (rol_izni('takvim'));

-- yoklama: herkes okur (katılım yüzdesi), yoklama izni olan alır
create policy oku on yoklamalar for select using (ben_uye());
create policy ekle on yoklamalar for insert with check (rol_izni('yoklama'));
create policy duzenle on yoklamalar for update using (rol_izni('yoklama'));

-- duyurular (hesap.ts duyuruGorur)
create policy oku on duyurular for select using (ben_uye() and (hedef = 'genel' or ben_kaptan() or hedef = ben_birim() or benim(yazar)));
create policy ekle on duyurular for insert with check (rol_izni('duyuru') and benim(yazar));
create policy duzenle on duyurular for update using (ben_uye() and (hedef = 'genel' or ben_kaptan() or hedef = ben_birim() or benim(yazar)));

-- kanallar ve roller: herkes okur, yetkili yönetir
create policy oku on kanallar for select using (ben_uye());
create policy yaz on kanallar for insert with check (rol_izni('kanal'));
create policy duzenle on kanallar for update using (rol_izni('kanal'));
create policy oku on roller for select using (ben_uye());
create policy yaz on roller for insert with check (rol_izni('uye'));
create policy duzenle on roller for update using (rol_izni('uye'));

-- mesajlar: kanalı gören okur; kendi adına yazar; tepki/anket için herkes güncelleyebilir (alanlar tetikleyicide)
create policy oku on mesajlar for select using (kanal_gorur(kanal));
create policy ekle on mesajlar for insert with check (kanal_gorur(kanal) and benim(yazar));
create policy duzenle on mesajlar for update using (kanal_gorur(kanal));

-- test/arıza günlüğü: herkes okur ve yazar; düzenleme aynı birim ya da kaptan
create policy oku on testler for select using (ben_uye());
create policy ekle on testler for insert with check (ben_uye());
create policy duzenle on testler for update using (ben_kaptan() or birim = ben_birim() or (veri->'yapanlar') ? auth.uid()::text);

-- dosyalar
create policy oku on dosyalar for select using (ben_uye());
create policy ekle on dosyalar for insert with check (benim(yukleyen));
create policy duzenle on dosyalar for update using (benim(yukleyen) or ben_kaptan());

-- sezonlar, galeri, TTR
create policy oku on sezonlar for select using (ben_uye());
create policy yaz on sezonlar for insert with check (ben_ana());
create policy duzenle on sezonlar for update using (ben_ana());
create policy oku on galeri for select using (ben_uye());
create policy yaz on galeri for insert with check (rol_izni('galeri'));
create policy duzenle on galeri for update using (rol_izni('galeri'));
create policy oku on ttr for select using (ben_uye());
create policy yaz on ttr for insert with check (ben_kaptan());
create policy duzenle on ttr for update using (ben_uye());

-- emojiler
create policy oku on emojiler for select using (ben_uye());
create policy yaz on emojiler for insert with check (rol_izni('emoji') and benim(ekleyen));
create policy duzenle on emojiler for update using (rol_izni('emoji'));

-- etkinlik kaydı: kişi kendi kaydını yazar; kaptanlar hepsini okur
create policy oku on kayitlar for select using (benim(kisi) or ben_kaptan());
create policy yaz on kayitlar for insert with check (benim(kisi));

-- malzeme listesi (envanter): herkes okur; bir birimin listesini SADECE o birimin üyeleri değiştirir (Enes 11.12.2026).
-- Güncellemede yeni satır da aynı birimde kalmalı (malzeme başka birime taşınamaz).
create policy oku on malzemeler for select using (ben_uye());
create policy yaz on malzemeler for insert with check (birim = ben_birim());
create policy duzenle on malzemeler for update using (birim = ben_birim()) with check (birim = ben_birim());

-- davetler: sadece üye yönetme izni olanlar
create policy oku on davetler for select using (rol_izni('uye'));
create policy yaz on davetler for insert with check (rol_izni('uye'));
create policy duzenle on davetler for update using (rol_izni('uye'));

-- tekil ayarlar
create policy oku on tekil for select using (ben_uye());
create policy yaz on tekil for insert with check (ben_uye());
create policy duzenle on tekil for update using (ben_uye());

-- bot tabloları: üyeler okur, yazma yalnız service_role (Edge Function) ile
create policy oku on oturumlar for select using (ben_uye());
create policy oku on telemetri_ozet for select using (ben_uye());
create policy oku on ariza_olaylari for select using (ben_uye());
create policy oku on dtc_sozlugu for select using (ben_uye());

-- ---------- Davet akışı ----------
-- Giriş ekranı: kod bu maile ait mi? (oturum açmadan çağrılır, deneme sınırlı)
create or replace function davet_kontrol(p_mail text, p_kod text) returns boolean language plpgsql security definer set search_path = public as $$
declare m text := lower(trim(p_mail));
begin
  if (select count(*) from davet_deneme where mail = m and zaman > now() - interval '1 hour') >= 10 then
    raise exception 'Çok fazla deneme yaptın, 1 saat sonra tekrar dene';
  end if;
  insert into davet_deneme(mail) values (m);
  return exists (select 1 from davetler where id = upper(trim(p_kod)) and mail = m and not arsiv);
end $$;

-- Mail doğrulandıktan sonra: davetle üye kaydı oluşturur, kodu kullanılmış yapar
create or replace function davet_kullan(p_kod text) returns jsonb language plpgsql security definer set search_path = public as $$
declare d davetler; m text := lower(auth.email()); ad text; u jsonb; z text;
begin
  if auth.uid() is null then raise exception 'Önce giriş yapmalısın'; end if;
  if exists (select 1 from uyeler where id = auth.uid()::text) then return (select veri from uyeler where id = auth.uid()::text); end if;
  select * into d from davetler where id = upper(trim(p_kod)) and not arsiv for update;
  if d.id is null then raise exception 'Davet kodu bulunamadı ya da kullanılmış'; end if;
  if d.mail <> m then raise exception 'Bu davet kodu başka bir okul mailine ait'; end if;
  ad := coalesce(nullif(d.veri->>'ad',''), initcap(replace(replace(replace(split_part(m,'@',1),'.',' '),'_',' '),'-',' ')));
  z := to_char(now() at time zone 'Europe/Istanbul', 'YYYY-MM-DD"T"HH24:MI');
  u := jsonb_build_object('id', auth.uid()::text, 'ad', ad, 'birim', coalesce(d.veri->>'birim','genel'), 'rol', coalesce(d.veri->>'rol','uye'),
       'etiketler', coalesce(d.veri->'etiketler','[]'::jsonb), 'katilis', coalesce((d.veri->>'yil')::int, extract(year from now())::int),
       'durum', 'on', 'mail', m, 'sonGorulme', to_char(now(),'YYYY-MM-DD'), 'aktifGun', 0);
  insert into uyeler(id, veri) values (auth.uid()::text, u);
  update davetler set arsiv = true where id = d.id;
  insert into kayitlar(id, veri) values ('k' || replace(gen_random_uuid()::text,'-',''),
    jsonb_build_object('id', 'k' || extract(epoch from now())::bigint, 'kisi', auth.uid()::text, 'tur', 'uye', 'metin', 'davet koduyla takıma katıldı', 'zaman', z));
  return u;
end $$;

-- İlk kurulum: takım kaptanı için davet kodu üretir. SADECE SQL Editor'den çalıştırılır.
create or replace function ilk_kaptan_daveti(p_mail text, p_ad text default null) returns text language plpgsql security definer set search_path = public as $$
declare h text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; k text := 'AE-'; i int;
begin
  for i in 1..8 loop k := k || substr(h, 1 + floor(random()*32)::int, 1); if i = 4 then k := k || '-'; end if; end loop;
  insert into davetler(id, veri) values (k, jsonb_build_object('kod', k, 'mail', lower(trim(p_mail)), 'ad', p_ad, 'birim', 'genel', 'rol', 'ana',
    'yil', extract(year from now())::int, 'etiketler', '["Takım Kaptanı"]'::jsonb, 'zaman', to_char(now(),'YYYY-MM-DD')));
  return k;
end $$;

revoke all on function ilk_kaptan_daveti(text, text) from public, anon, authenticated;
revoke all on function davet_kontrol(text, text) from public;
grant execute on function davet_kontrol(text, text) to anon, authenticated;
revoke all on function davet_kullan(text) from public, anon;
grant execute on function davet_kullan(text) to authenticated;

-- ---------- Gerçek zamanlı ----------
alter publication supabase_realtime add table uyeler, gorevler, raporlar, etkinlikler, yoklamalar, duyurular, kanallar, roller, mesajlar, testler, dosyalar, sezonlar, galeri, emojiler, kayitlar, malzemeler, ttr, davetler, tekil, telemetri_ozet, ariza_olaylari;
