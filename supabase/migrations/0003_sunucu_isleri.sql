-- 0003: Sunucu işleri (online öncesi şart, 11.12.2026)
--  1) Hesap silme: kullanıcı "Hesabı sil" deyince kaydına silinecek=<14 gün sonrası> yazılır. O tarihe kadar giriş
--     yaparsa istek iptal olur (uygulama alanı temizler). Tarih geçince her gece 03.00'te (Türkiye) bu iş hesabı ve
--     kişisel verilerini KALICI siler: mesajları, raporları, yüklediği dosya kayıtları, yoklama/tepki/anket/okundu
--     izleri, üye kaydı ve giriş hesabı (auth.users). Takımın ortak kayıtları (görev, takvim, envanter) kalır.
--  2) Hesabı geri açma: kendi hesabını devre dışı bırakan (donduruldu) kişi tekrar giriş yapınca hesap açılır.
--     Sezon kapanırken ayrılan olarak işaretlenen (ayrildi dolu) kişi kendi kendine açamaz; kaptan açar.

-- ---------- 1) Süresi dolan hesapları sil ----------
create or replace function suresi_dolan_hesaplari_sil() returns integer
language plpgsql security definer set search_path = public as $$
declare giden text[]; bugun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  select array_agg(id) into giden from uyeler
   where veri ? 'silinecek' and nullif(veri->>'silinecek', '') is not null and (veri->>'silinecek')::date <= bugun;
  if giden is null then return 0; end if;

  delete from mesajlar where veri->>'yazar' = any(giden);
  delete from raporlar where veri->>'uye' = any(giden);
  delete from dosyalar where veri->>'yukleyen' = any(giden);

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

  -- Yoklama listesi ve ayrıntısı
  update yoklamalar set veri = jsonb_set(veri, '{liste}', coalesce((select jsonb_agg(x) from jsonb_array_elements_text(veri->'liste') x where x <> all(giden)), '[]'::jsonb))
   where jsonb_typeof(veri->'liste') = 'array' and veri->'liste' ?| giden;
  update yoklamalar set veri = jsonb_set(veri, '{detay}', (veri->'detay') - giden)
   where jsonb_typeof(veri->'detay') = 'object' and veri->'detay' ?| giden;

  -- Duyuruların "gördüm" listesi
  update duyurular set veri = jsonb_set(veri, '{gordum}', coalesce((select jsonb_agg(x) from jsonb_array_elements_text(veri->'gordum') x where x <> all(giden)), '[]'::jsonb))
   where jsonb_typeof(veri->'gordum') = 'array' and veri->'gordum' ?| giden;

  delete from uyeler where id = any(giden);
  delete from auth.users where id::text = any(giden);
  return array_length(giden, 1);
end $$;
revoke all on function suresi_dolan_hesaplari_sil() from public, anon, authenticated;

-- Her gece 00.00 UTC = 03.00 Türkiye. pg_cron Supabase'de hazır gelir (Database > Extensions'ta açık olmalı).
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'alfaeta-hesap-sil';
select cron.schedule('alfaeta-hesap-sil', '0 0 * * *', 'select public.suresi_dolan_hesaplari_sil()');

-- ---------- 2) Kendi dondurduğu hesabı geri açma ----------
create or replace function hesabimi_ac() returns boolean
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update uyeler set veri = veri - 'donduruldu'
   where id = auth.uid()::text and coalesce((veri->>'donduruldu')::boolean, false) and nullif(veri->>'ayrildi', '') is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function hesabimi_ac() from public, anon;
grant execute on function hesabimi_ac() to authenticated;

-- ---------- 3) Sunucu tarafı bakım: oturumsuz (postgres/service) güncellemeler üye korumasına takılmaz ----------
create or replace function uye_koru() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- sunucu işleri (gece işi, yönetici SQL'i); anon zaten RLS'e takılır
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
