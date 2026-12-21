-- 0012: 0008-0011 ile gelen tabloların ve ZETA'nın yetki düzeltmeleri (21.12.2026)
-- Uygulama sırası önemli değil: yeni uygulama/Edge Function bu dosya uygulanmadan, eskileri de uygulandıktan sonra çalışır.
--  1) ZETA kotası: limitleri artık istemci belirleyemez, artırma tek işlemde ve kilitli yapılır, cevap alınamazsa hak iade edilir.
--  2) Giriş yapılan cihazlar: "Kaldır" o cihazın oturumunu gerçekten kapatır.
--  3) Kanalda @ZETA cevabı kaydedilebilir (önceden RLS reddediyordu).
--  4) Kaptan başka bir üyenin arşiv klasörüne dosya ekleyebilir (önceden dosya yükleniyor, kaydı reddediliyordu).
--  5) Taahhütname: kaptan yalnız onay alanlarını, üye yalnız kendi yeniden imzasını değiştirebilir.
--  6) Asgari sürüm engeli (0007) sonradan eklenen tablolara da uygulanır.

-- ---------- 1) ZETA kotası ----------
-- Eski fonksiyon limitleri parametre olarak alıyor ve giriş yapan herkese açıktı: biri doğrudan çağırıp takımın
-- günlük tavanını doldurabiliyordu. Yenisini yalnız Edge Function (service_role) çağırır.
drop function if exists public.zeta_kota_artir(date, integer, integer, text);

create or replace function public.zeta_kota_al(p_uye text, p_kisi_limit integer, p_takim_limit integer, p_model text default null)
returns table(ok boolean, kalan integer, sebep text)
language plpgsql security definer set search_path = public as $$
declare
  v_gun date := (now() at time zone 'Europe/Istanbul')::date;
  v_kisi integer; v_takim integer;
begin
  -- Aynı anda gelen iki soru aynı sayıyı okuyup sınırı aşmasın
  perform pg_advisory_xact_lock(hashtext('zeta_kota'), (v_gun - date '2000-01-01'));
  select coalesce(sum(k.sayi), 0), coalesce(sum(k.sayi) filter (where k.uye_id = p_uye), 0)
    into v_takim, v_kisi from zeta_kullanim k where k.gun = v_gun;
  if v_kisi >= p_kisi_limit then return query select false, 0, 'kisi'::text; return; end if;
  if v_takim >= p_takim_limit then return query select false, p_kisi_limit - v_kisi, 'takim'::text; return; end if;
  insert into zeta_kullanim as k (uye_id, gun, sayi, son_model, guncelleme) values (p_uye, v_gun, 1, p_model, now())
    on conflict (uye_id, gun) do update set sayi = k.sayi + 1, son_model = coalesce(excluded.son_model, k.son_model), guncelleme = now();
  return query select true, p_kisi_limit - v_kisi - 1, 'ok'::text;
end $$;

-- Sağlayıcı cevap veremezse harcanan hak geri verilir
create or replace function public.zeta_kota_iade(p_uye text) returns void
language sql security definer set search_path = public as $$
  update zeta_kullanim set sayi = greatest(0, sayi - 1), guncelleme = now()
   where uye_id = p_uye and gun = (now() at time zone 'Europe/Istanbul')::date
$$;

revoke all on function public.zeta_kota_al(text, integer, integer, text) from public, anon, authenticated;
revoke all on function public.zeta_kota_iade(text) from public, anon, authenticated;
grant execute on function public.zeta_kota_al(text, integer, integer, text) to service_role;
grant execute on function public.zeta_kota_iade(text) to service_role;

-- ---------- 2) Giriş yapılan cihazlar ----------
alter table cihazlar add column if not exists oturum_id uuid;

-- Cihaz kaydı, yazan oturumun kimliğini taşır. Oturumu uzaktan kapatılmış cihaz (elindeki jeton en çok 1 saat daha
-- geçerlidir) kendini yeniden listeye yazamaz; uygulama bu hatayı görünce o cihazda çıkış yapar.
create or replace function cihaz_oturum_yaz() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_oturum uuid := nullif(auth.jwt()->>'session_id', '')::uuid;
begin
  if v_oturum is null then return new; end if;
  if not exists (select 1 from auth.sessions o where o.id = v_oturum) then raise exception 'oturum_kapatildi'; end if;
  new.oturum_id := v_oturum;
  return new;
end $$;
drop trigger if exists cihazlar_oturum on cihazlar;
create trigger cihazlar_oturum before insert or update on cihazlar for each row execute function cihaz_oturum_yaz();

-- Kişinin kendi cihazlarından birinin oturumunu kapatır ve kaydını siler.
-- Dönen değer: oturum kapatıldı mı (eski sürümle yazılmış kayıtta oturum kimliği yoktur, yalnız listeden düşer).
create or replace function cihaz_kaldir(p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_oturum uuid; n integer := 0;
begin
  delete from cihazlar where id = p_id and uye_id = auth.uid()::text returning oturum_id into v_oturum;
  if not found then raise exception 'Cihaz bulunamadı'; end if;
  if v_oturum is not null and v_oturum is distinct from nullif(auth.jwt()->>'session_id', '')::uuid then
    delete from auth.sessions where id = v_oturum and user_id = auth.uid();
    get diagnostics n = row_count;
  end if;
  return n > 0;
end $$;
revoke all on function cihaz_kaldir(text) from public, anon;
grant execute on function cihaz_kaldir(text) to authenticated;
revoke all on function cihaz_oturum_yaz() from public, anon, authenticated;

-- ---------- 3) Kanalda @ZETA cevabı ----------
-- ZETA adına mesaj yalnız kişinin kendi @ZETA sorusuna, aynı kanalda ve soru başına bir kez yazılabilir
-- (kimlik 'zeta-<soru mesajının kimliği>' olduğundan ikinci cevap birincil anahtara takılır).
create or replace function zeta_cevabi_mi(p_id text, p_veri jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select p_veri->>'yazar' = 'alfaeta' and p_id = 'zeta-' || (p_veri#>>'{yanit,id}') and exists (
    select 1 from mesajlar m where m.id = p_veri#>>'{yanit,id}' and m.yazar = auth.uid()::text and m.kanal = p_veri->>'kanal'
      and not m.arsiv and m.veri->>'metin' ~* '@zeta')
$$;
revoke all on function zeta_cevabi_mi(text, jsonb) from public, anon;
grant execute on function zeta_cevabi_mi(text, jsonb) to authenticated;
drop policy if exists ekle on mesajlar;
create policy ekle on mesajlar for insert with check (kanal_gorur(kanal) and (benim(yazar) or zeta_cevabi_mi(id, veri)));

-- ---------- 4) Kaptanın üye klasörüne dosya eklemesi ----------
drop policy if exists ekle on dosyalar;
create policy ekle on dosyalar for insert with check (benim(yukleyen) or ben_kaptan());

-- ---------- 5) Taahhütname alan koruması ----------
create or replace function taahhutname_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- sunucu işleri
  if (new.id, new.sezon, new.uye_id) is distinct from (old.id, old.sezon, old.uye_id) then raise exception 'Taahhütnamenin kişisi ve sezonu değiştirilemez'; end if;
  if new.durum = 'bekliyor' then   -- üye yeniden imzaladı: önceki karar temizlenir
    new.onaylayan := null; new.onay_tarihi := null; new.red_notu := null;
    return new;
  end if;
  -- kaptan kararı: imzalı belge olduğu gibi kalır, onaylayan ve tarih sunucuda yazılır
  if (new.tam_ad, new.dosya_adi, new.ref, new.belge_hash, new.imza_tarihi, new.veri) is distinct from (old.tam_ad, old.dosya_adi, old.ref, old.belge_hash, old.imza_tarihi, old.veri) then
    raise exception 'İmzalı belge değiştirilemez';
  end if;
  if new.durum = 'onayli' then
    new.onaylayan := coalesce((ben()).veri->>'ad', new.onaylayan); new.onay_tarihi := now(); new.red_notu := null;
  else
    new.onaylayan := null; new.onay_tarihi := null;
  end if;
  return new;
end $$;
revoke all on function taahhutname_koru() from public, anon, authenticated;
drop trigger if exists taahhutnameler_koru on taahhutnameler;
create trigger taahhutnameler_koru before update on taahhutnameler for each row execute function taahhutname_koru();

-- ---------- 6) Asgari sürüm engeli ----------
do $$ declare t text; begin
  foreach t in array array['zeta_sohbetler','zeta_kullanim','cihazlar','teknofest_kural_belgeleri','teknofest_kural_guncellemeleri','taahhutnameler'] loop
    execute format('drop policy if exists surum_kontrol on %I', t);
    execute format('create policy surum_kontrol on %I as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun())', t);
  end loop;
end $$;
