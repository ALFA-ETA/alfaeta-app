-- 0018: Üye verilerinin korunması ve silinmesi (KVKK, 22.12.2026)
-- 0017'den sonra uygulanır, eski uygulama sürümleriyle uyumludur.
--  1) Mezun hesabı: ekrandaki sınır (Sezonlar, Galeri, Ekip, kendi profili) veritabanında da geçerli olur.
--  2) Doğum yılı saklanmaz, yalnız gün ve ay tutulur.
--  3) Hesap silme: sohbetler, taahhütname, roller, sezon kadrosu, etkinlik kaydı ve yüklenen dosyalar da silinir.
--  4) Sitede yalnız onayı olan kişinin adı yer alır.

-- ---------- 1) Mezun hesabı ----------
create or replace function ben_mezun() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((b.veri->'etiketler') ? 'Mezun', false) or coalesce(b.veri->'mezun' = 'true'::jsonb, false)
    from uyeler b where b.id = auth.uid()::text and b.rol = 'uye'
$$;
revoke all on function ben_mezun() from public;
grant execute on function ben_mezun() to anon, authenticated, service_role;

do $$ declare t text; begin
  -- Takımın güncel işi: mezun göremez ve yazamaz
  foreach t in array array['mesajlar','raporlar','testler','ttr','gorevler','etkinlikler','yoklamalar','duyurular','dosyalar','malzemeler',
      'telemetri_ozet','ariza_olaylari','oturumlar','dtc_sozlugu','calisma_yanitlari','davetler','zeta_sohbetler','zeta_kullanim',
      'teknofest_kural_belgeleri','teknofest_kural_guncellemeleri'] loop
    execute format('drop policy if exists mezun_siniri on %I', t);
    execute format('create policy mezun_siniri on %I as restrictive for all to authenticated using ((select ben_mezun()) is not true) with check ((select ben_mezun()) is not true)', t);
  end loop;
end $$;

drop policy if exists "mezun siniri" on storage.objects;
create policy "mezun siniri" on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'dosyalar' or (select public.ben_mezun()) is not true or owner_id = (select auth.uid())::text
    or (storage.foldername(name))[1] in ('profil', 'galeri', 'kapak', 'emoji'))
  with check (bucket_id <> 'dosyalar' or (select public.ben_mezun()) is not true
    or ((storage.foldername(name))[1] = 'profil' and (storage.foldername(name))[2] = (select auth.uid())::text)
    or (storage.foldername(name))[1] = 'taahhutnameler');

-- ---------- 2) Doğum yılı ----------
-- Kutlama için gün ve ay yeter. Eski sürümler yılı göndermeye devam etse de burada 2000 yazılır (29 Şubat da geçerli kalsın).
create or replace function uye_dogum_sade() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.veri->>'dogum' ~ '^\d{4}-\d{2}-\d{2}$' and left(new.veri->>'dogum', 4) <> '2000' then
    new.veri := jsonb_set(new.veri, '{dogum}', to_jsonb('2000' || substr(new.veri->>'dogum', 5)));
  end if;
  return new;
end $$;
revoke all on function uye_dogum_sade() from public, anon, authenticated;
drop trigger if exists uyeler_dogum_sade on uyeler;
create trigger uyeler_dogum_sade before insert or update on uyeler for each row execute function uye_dogum_sade();
update uyeler set veri = veri where veri ? 'dogum';

-- ---------- 3) Hesap silme ----------
-- Depodaki dosyanın kendisi SQL ile silinemez: yollar burada sıraya girer, dosya-temizle işlevi Storage üzerinden siler.
create table if not exists silinecek_dosyalar (yol text primary key, zaman timestamptz not null default now());
alter table silinecek_dosyalar enable row level security;
revoke all on silinecek_dosyalar from anon, authenticated;
grant select, delete on silinecek_dosyalar to service_role;

create or replace function suresi_dolan_hesaplari_sil() returns integer
language plpgsql security definer set search_path = public as $$
declare giden text[]; bugun date := (now() at time zone 'Europe/Istanbul')::date; k record; n integer := 0;
begin
  select array_agg(id) into giden from uyeler
   where veri ? 'silinecek' and nullif(veri->>'silinecek', '') is not null and (veri->>'silinecek')::date <= bugun;

  if giden is not null then
    n := array_length(giden, 1);

    -- Kişinin yüklediği dosyalar. Takımın ortak içeriği (galeri, TTR, emoji, kapak, şablon) kalır.
    insert into silinecek_dosyalar(yol)
      select o.name from storage.objects o
       where o.bucket_id = 'dosyalar' and (
         (o.owner_id = any(giden) and split_part(o.name, '/', 1) in ('ses', 'kanal', 'rapor', 'arsiv'))
         or (split_part(o.name, '/', 1) in ('profil', 'rapor') and split_part(o.name, '/', 2) = any(giden))
         or (split_part(o.name, '/', 1) = 'taahhutnameler' and split_part(o.name, '/', 3) = any(giden))
         or exists (select 1 from dosyalar d where d.veri->>'yukleyen' = any(giden) and d.veri->>'ref' = 'sb:' || o.name))
      on conflict do nothing;

    delete from mesajlar where veri->>'yazar' = any(giden);
    delete from raporlar where veri->>'uye' = any(giden);
    delete from dosyalar where veri->>'yukleyen' = any(giden);
    delete from taahhutnameler where uye_id = any(giden);
    delete from zeta_sohbetler where uye_id = any(giden);
    delete from zeta_kullanim where uye_id = any(giden);
    -- 0021 ile gelen tablo; 0018 ondan önce de uygulanabilir
    if to_regclass('public.zeta_geri_bildirim') is not null then execute 'delete from zeta_geri_bildirim where uye_id = any($1)' using giden; end if;
    delete from kayitlar where veri->>'kisi' = any(giden);

    -- Başkalarının mesajlarındaki tepkiler ve anket oyları
    update mesajlar m set veri = jsonb_set(m.veri, '{tepkiler}', coalesce((
        select jsonb_object_agg(e.key, e.l) from (
          select key, (select jsonb_agg(x) from jsonb_array_elements_text(value) x where x <> all(giden)) l
          from jsonb_each(m.veri->'tepkiler')) e where e.l is not null), '{}'::jsonb))
     where jsonb_typeof(m.veri->'tepkiler') = 'object';
    update mesajlar m set veri = jsonb_set(m.veri, '{anket,secenekler}', (
        select coalesce(jsonb_agg(jsonb_set(o, '{oy}', coalesce((select jsonb_agg(x) from jsonb_array_elements_text(o->'oy') x where x <> all(giden)), '[]'::jsonb)) order by i), '[]'::jsonb)
        from jsonb_array_elements(m.veri->'anket'->'secenekler') with ordinality t(o, i)))
     where jsonb_typeof(m.veri->'anket'->'secenekler') = 'array';
    -- Silinen mesajdan yapılan alıntılar
    update mesajlar set veri = jsonb_set(veri, '{yanit,metin}', '"Silinmiş mesaj"') where veri#>>'{yanit,yazar}' = any(giden);

    update yoklamalar set veri = jsonb_set(veri, '{liste}', coalesce((select jsonb_agg(x) from jsonb_array_elements_text(veri->'liste') x where x <> all(giden)), '[]'::jsonb))
     where jsonb_typeof(veri->'liste') = 'array' and veri->'liste' ?| giden;
    update yoklamalar set veri = jsonb_set(veri, '{detay}', (veri->'detay') - giden)
     where jsonb_typeof(veri->'detay') = 'object' and veri->'detay' ?| giden;
    update duyurular set veri = jsonb_set(veri, '{gordum}', coalesce((select jsonb_agg(x) from jsonb_array_elements_text(veri->'gordum') x where x <> all(giden)), '[]'::jsonb))
     where jsonb_typeof(veri->'gordum') = 'array' and veri->'gordum' ?| giden;
    update roller set veri = jsonb_set(veri, '{uyeler}', (veri->'uyeler') - giden)
     where jsonb_typeof(veri->'uyeler') = 'array' and veri->'uyeler' ?| giden;
    update tekil set veri = veri - giden where id = 'kurallarOkuyan' and jsonb_typeof(veri) = 'array' and veri ?| giden;

    for k in select id, btrim(veri->>'ad') as ad, lower(veri->>'mail') as mail from uyeler where id = any(giden) loop
      -- Sezon arşivi: kişi sayısı doğru kalsın diye kayıt durur, kimliği silinir
      update sezonlar s set veri = jsonb_set(s.veri, '{kadro}', (
          select coalesce(jsonb_agg(case when x->>'uye' = k.id then (x - array['uye', 'not', 'gorev', 'siteOnay']) || '{"ad":"Eski üye"}' else x end order by i), '[]'::jsonb)
          from jsonb_array_elements(s.veri->'kadro') with ordinality t(x, i)))
       where jsonb_typeof(s.veri->'kadro') = 'array' and exists (select 1 from jsonb_array_elements(s.veri->'kadro') x where x->>'uye' = k.id);
      -- Adın geçtiği yerler; aynı adı taşıyan başka bir üye varsa dokunulmaz
      if k.ad like '% %' and not exists (select 1 from uyeler u where u.id <> k.id and btrim(u.veri->>'ad') = k.ad) then
        update sezonlar set veri = jsonb_set(veri, '{kaptan}', '"—"') where btrim(veri->>'kaptan') = k.ad;
        update kayitlar set veri = replace(veri::text, trim(both '"' from to_jsonb(k.ad)::text), 'Silinmiş üye')::jsonb
         where strpos(veri::text, trim(both '"' from to_jsonb(k.ad)::text)) > 0;
      end if;
      if k.mail is not null and k.mail <> '' then
        update kayitlar set veri = replace(veri::text, k.mail, '(silindi)')::jsonb where strpos(veri::text, k.mail) > 0 and k.mail !~ '["\\]';
        delete from davetler where mail = k.mail;
        delete from davet_deneme where lower(mail) = k.mail;
      end if;
    end loop;

    delete from uyeler where id = any(giden);
    delete from auth.users where id::text = any(giden);
  end if;

  -- Önceki gecelerden kalan yol varsa yeniden denenir
  if exists (select 1 from silinecek_dosyalar) then
    begin
      perform net.http_post(url := 'https://xwzgjxmwvwnkknxrhidz.supabase.co/functions/v1/dosya-temizle', body := '{}'::jsonb);
    exception when others then raise warning 'dosya-temizle çağrılamadı: %', sqlerrm;
    end;
  end if;
  return n;
end $$;
revoke all on function suresi_dolan_hesaplari_sil() from public, anon, authenticated;

-- ---------- 4) Sitede ad ----------
-- Hesabı olan kişi "Sitede görün"ü kendisi açar. Hesabı olmayan eski üye için kaptan, kişiden onay aldığını kadro
-- kaydında işaretler (siteOnay). İkisi de yoksa ad siteye hiç gönderilmez.
create or replace function site_kadro_onayli(p_kisi jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from uyeler u where u.id = p_kisi->>'uye')
    then exists (select 1 from uyeler u where u.id = p_kisi->>'uye' and u.veri#>'{siteProfil,gorunsun}' = 'true'::jsonb)
    else coalesce(p_kisi->'siteOnay' = 'true'::jsonb, false) end
$$;
create or replace function site_kaptan_onayli(p_sezon jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from uyeler u where site_ad_anahtari(u.veri->>'ad') = site_ad_anahtari(p_sezon->>'kaptan') and u.veri#>'{siteProfil,gorunsun}' = 'true'::jsonb)
    or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p_sezon->'kadro') = 'array' then p_sezon->'kadro' else '[]'::jsonb end) x
                where site_ad_anahtari(x->>'ad') = site_ad_anahtari(p_sezon->>'kaptan') and site_kadro_onayli(x))
$$;
revoke all on function site_kadro_onayli(jsonb), site_kaptan_onayli(jsonb) from public, anon, authenticated;

-- site_verisi() alfaeta-web reposunda tanımlı (supabase/site_verisi.sql). Canlıdaki tanıma yalnız iki koşul eklenir.
do $$
declare
  tanim text; yeni text;
  kaptan_eski constant text := 'in (select o.ad from onaysiz o) then null';
  kadro_eski constant text := 'where not exists (';
begin
  if to_regprocedure('public.site_verisi()') is null then return; end if;   -- site kurulmamış veritabanı
  tanim := pg_get_functiondef('public.site_verisi()'::regprocedure);
  if tanim like '%site_kadro_onayli%' then return; end if;
  if (length(tanim) - length(replace(tanim, kaptan_eski, ''))) <> length(kaptan_eski)
     or (length(tanim) - length(replace(tanim, kadro_eski, ''))) <> length(kadro_eski) then
    raise exception 'site_verisi beklenen biçimde değil, elle güncellenmeli';
  end if;
  yeni := replace(tanim, kaptan_eski, 'in (select o.ad from onaysiz o) or not public.site_kaptan_onayli(veri) then null');
  yeni := replace(yeni, kadro_eski, 'where public.site_kadro_onayli(k.kisi) and not exists (');
  execute yeni;
end $$;

-- ---------- 5) Yardımcı işlevlerin arama yolu sabitlenir (Supabase denetimi) ----------
alter function damga() set search_path = public;
alter function benim(text) set search_path = public;
alter function rol_uyesi(jsonb, uyeler) set search_path = public;
alter function sadece_alanlar(jsonb, jsonb, text[]) set search_path = public;
