-- Asgari sürüm: eski uygulama sürümleri indirilebilir ama hesapla kullanılamaz.
-- 1) asgari_surum(): uygulamanın açılışta sorduğu en düşük izinli sürüm (giriş yapmadan da okunur).
--    Yükseltmek için yalnız bu fonksiyonu yeni değerle yeniden oluşturmak yeter.
-- 2) Her tabloya KISITLAYICI (restrictive) bir politika: REST isteği x-alfaeta-surum başlığı
--    taşımıyorsa ya da başlıktaki sürüm asgari sürümden eskiyse hiçbir satır okunamaz/yazılamaz.
--    Başlığı hiç göndermeyen 0.5.3 ve öncesi böylece sunucu tarafında da engellenir.
--    request.headers hiç yoksa (Realtime, security definer iç çağrılar) engel uygulanmaz.

create or replace function asgari_surum() returns text language sql immutable set search_path = public as $$ select '0.5.4' $$;
grant execute on function asgari_surum() to anon, authenticated;

create or replace function surum_sayi(v text) returns int[] language sql immutable set search_path = public as $$
  select coalesce(array_agg(coalesce(nullif(regexp_replace(p, '\D', '', 'g'), '')::int, 0) order by i), '{0}')
  from unnest(string_to_array(split_part(coalesce(v, ''), '-', 1), '.')) with ordinality as x(p, i)
$$;

create or replace function surum_uygun() returns boolean language plpgsql stable set search_path = public as $$
declare h text := current_setting('request.headers', true); v text;
begin
  if h is null or h = '' then return true; end if;
  v := h::json->>'x-alfaeta-surum';
  return v is not null and surum_sayi(v) >= surum_sayi(asgari_surum());
end $$;

do $$ declare t text; begin
  foreach t in array array['uyeler','gorevler','raporlar','etkinlikler','yoklamalar','duyurular','kanallar','roller','mesajlar','testler','dosyalar','sezonlar','galeri','emojiler','kayitlar','malzemeler','ttr','davetler','tekil','oturumlar','telemetri_ozet','ariza_olaylari','dtc_sozlugu'] loop
    execute format('drop policy if exists surum_kontrol on %I', t);
    execute format('create policy surum_kontrol on %I as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun())', t);
  end loop;
end $$;
