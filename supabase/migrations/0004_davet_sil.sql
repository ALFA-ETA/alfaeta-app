-- 0004: Davet kodları arşive düşmez, silinir (15.12.2026, Enes: ücretsiz Supabase'te gereksiz kayıt kalmasın)
--  - Kaptan bekleyen bir daveti iptal edince satır silinir (uygulama DELETE gönderir).
--  - Davet kodu kullanılınca satır silinir (önceden arşivleniyordu).
--  - Önceden arşivlenmiş davetler temizlenir.

create policy sil on davetler for delete using (rol_izni('uye'));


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
  delete from davetler where id = d.id;
  insert into kayitlar(id, veri) values ('k' || replace(gen_random_uuid()::text,'-',''),
    jsonb_build_object('id', 'k' || extract(epoch from now())::bigint, 'kisi', auth.uid()::text, 'tur', 'uye', 'metin', 'davet koduyla takıma katıldı', 'zaman', z));
  return u;
end $$;

delete from davetler where arsiv;
