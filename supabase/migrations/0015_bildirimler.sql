-- 0015: gerçek bildirimler ve zamanlı hatırlatmalar (22.12.2026)
--  Bir kayıt eklenince (görev, duyuru, toplantı, etiketli mesaj, kritik arıza) tetikleyici, ilgili üyeler için
--  bildirimler tablosuna satır yazar. Zamanlı hatırlatmaları pg_cron 5 dakikada bir üretir.
--    Telefon ve tarayıcı: bildirim-gonder Edge Function satırı Web Push ile gönderir (uygulama kapalıyken de gelir).
--    Masaüstü uygulaması: satırı Realtime ile alıp sistem bildirimi gösterir (uygulama açıkken).
--  Tetikleyicilerdeki hata asıl kaydı engellemez: bildirim gitmese de görev, mesaj vb. kaydedilir.
--  Uygulama sırası: önce bildirim-gonder işlevi yayınlanır, sonra bu dosya, sonra uygulama. Tekrar çalıştırılabilir.

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ---------- 1) Tablolar ----------
create table if not exists bildirimler (
  id bigint generated always as identity primary key,
  uye_id text not null,
  anahtar text not null,                 -- aynı olay aynı kişiye bir kez bildirilir; uygulamadaki bildirim kimliğiyle aynıdır
  tur text not null,
  baslik text not null,
  metin text not null default '',
  hedef jsonb not null default '{}',     -- tıklanınca açılacak yer: {sayfa, kanal, sekme, kayit}
  sessiz boolean not null default false,
  omur integer not null default 86400,   -- saniye; telefon bu sürede çevrimiçi olmazsa bildirim düşer
  olusturma timestamptz not null default now(),
  gonderim timestamptz,                  -- Edge Function'ın gönderime aldığı an
  unique (uye_id, anahtar)
);
create index if not exists bildirimler_bekleyen on bildirimler (id) where gonderim is null;
alter table bildirimler enable row level security;
drop policy if exists oku on bildirimler;
create policy oku on bildirimler for select using (benim(uye_id) and ben_uye());
drop policy if exists surum_kontrol on bildirimler;
create policy surum_kontrol on bildirimler as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun());

-- Cihaz listeden düşünce (çıkış, uzaktan "Kaldır") aboneliği de silinir: o cihaza artık bildirim gitmez.
-- Politikası yoktur; istemci yalnız aşağıdaki fonksiyonlarla yazar.
create table if not exists push_abonelikleri (
  cihaz_id text primary key references cihazlar(id) on delete cascade,
  uye_id text not null,
  uc text not null unique,               -- tarayıcının push adresi
  p256dh text not null,
  auth text not null,
  olusturma timestamptz not null default now()
);
create index if not exists push_abonelikleri_uye on push_abonelikleri (uye_id);
alter table push_abonelikleri enable row level security;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bildirimler') then
    alter publication supabase_realtime add table bildirimler;
  end if;
end $$;

-- ---------- 2) VAPID anahtarı ----------
-- Anahtar çiftini Edge Function ilk çalışmasında üretir, gizli yarısı Supabase Vault'ta şifreli durur.
create or replace function bildirim_anahtar_oku() returns table(acik text, gizli text)
language sql stable security definer set search_path = public as $$
  select a.decrypted_secret, g.decrypted_secret
    from vault.decrypted_secrets a, vault.decrypted_secrets g
   where a.name = 'bildirim_vapid_acik' and g.name = 'bildirim_vapid_gizli'
$$;
create or replace function bildirim_anahtar_yaz(p_acik text, p_gizli text) returns table(acik text, gizli text)
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('bildirim_vapid'));
  if not exists (select 1 from vault.secrets where name = 'bildirim_vapid_gizli') then
    perform vault.create_secret(p_acik, 'bildirim_vapid_acik');
    perform vault.create_secret(p_gizli, 'bildirim_vapid_gizli');
  end if;
  return query select * from bildirim_anahtar_oku();
end $$;
create or replace function bildirim_acik_anahtar() returns text
language sql stable security definer set search_path = public as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'bildirim_vapid_acik' and ben_uye()
$$;

-- ---------- 3) Cihaz aboneliği ----------
create or replace function bildirim_abone(p_cihaz text, p_uc text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not ben_uye() then raise exception 'Önce giriş yapmalısın'; end if;
  if not exists (select 1 from cihazlar where id = p_cihaz and uye_id = auth.uid()::text) then raise exception 'cihaz_yok'; end if;
  -- Sunucu yalnız bilinen push servislerine istek atar
  if p_uc !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'
     or length(p_uc) > 2000 or length(p_p256dh) > 200 or length(p_auth) > 100 then
    raise exception 'Bu tarayıcının bildirim servisi desteklenmiyor';
  end if;
  delete from push_abonelikleri where uc = p_uc and cihaz_id <> p_cihaz;   -- aynı telefonda hesap değişti
  insert into push_abonelikleri (cihaz_id, uye_id, uc, p256dh, auth) values (p_cihaz, auth.uid()::text, p_uc, p_p256dh, p_auth)
    on conflict (cihaz_id) do update set uye_id = excluded.uye_id, uc = excluded.uc, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
create or replace function bildirim_abonelik_birak(p_cihaz text) returns void
language sql security definer set search_path = public as $$
  delete from push_abonelikleri where cihaz_id = p_cihaz and uye_id = auth.uid()::text
$$;

-- ---------- 4) Gönderim kuyruğu ----------
create or replace function bildirim_bekleyen_var() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bildirimler b join push_abonelikleri a on a.uye_id = b.uye_id
    where b.gonderim is null and b.olusturma + least(b.omur, 3600) * interval '1 second' > now())
$$;
-- Edge Function'ı uyandırır. İstek içerik taşımaz: işlev yalnız sıradaki satırları gönderir, dışarıdan çağrılması zararsızdır.
create or replace function bildirim_uyandir() returns void
language plpgsql security definer set search_path = public as $$
begin
  if bildirim_bekleyen_var() then
    perform net.http_post(url := 'https://xwzgjxmwvwnkknxrhidz.supabase.co/functions/v1/bildirim-gonder', body := '{}'::jsonb);
  end if;
exception when others then raise warning 'bildirim_uyandir: %', sqlerrm;
end $$;
create or replace function bildirim_eklendi() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform bildirim_uyandir(); return null; end $$;
drop trigger if exists bildirimler_gonder on bildirimler;
create trigger bildirimler_gonder after insert on bildirimler for each statement execute function bildirim_eklendi();

-- Sıradaki satırları alır ve gönderildi olarak işaretler (aynı bildirim iki kez gitmesin)
create or replace function bildirim_al(p_sinir integer default 100)
returns table(anahtar text, tur text, baslik text, metin text, hedef jsonb, sessiz boolean, kalan_omur integer, cihaz_id text, uc text, p256dh text, auth text)
language sql security definer set search_path = public as $$
  with s as (
    select b.id from bildirimler b
     where b.gonderim is null and b.olusturma + least(b.omur, 3600) * interval '1 second' > now()
       and exists (select 1 from push_abonelikleri a where a.uye_id = b.uye_id)
     order by b.id limit p_sinir for update skip locked
  ), g as (update bildirimler b set gonderim = now() from s where b.id = s.id returning b.*)
  select g.anahtar, g.tur, g.baslik, g.metin, g.hedef, g.sessiz,
         greatest(60, g.omur - extract(epoch from now() - g.olusturma)::int), a.cihaz_id, a.uc, a.p256dh, a.auth
    from g join push_abonelikleri a on a.uye_id = g.uye_id
$$;
-- Uygulaması kaldırılmış ya da izni kapatılmış cihazların aboneliği
create or replace function bildirim_olu_abonelik(p_ucler text[]) returns void
language sql security definer set search_path = public as $$ delete from push_abonelikleri where uc = any(p_ucler) $$;

-- ---------- 5) Kime gider ----------
-- Dondurulmuş, mezun ve "Rahatsız etmeyin" seçili üyeye gitmez. p_tercih: Ayarlar > Bildirimler'deki anahtar (seçilmemişse açık).
create or replace function bildirim_alir(u uyeler, p_tercih text default null) returns boolean
language sql stable set search_path = public as $$
  select not u.arsiv and not coalesce((u.veri->>'donduruldu')::boolean, false) and not coalesce((u.veri->>'mezun')::boolean, false)
    and not coalesce(u.veri->'etiketler' ? 'Mezun', false) and coalesce(u.veri->>'durum', 'on') <> 'dnd'
    and (p_tercih is null or coalesce((u.veri#>>array['gorunum','bildirim',p_tercih])::boolean, true))
$$;

create or replace function bildirim_ekle(p_uyeler text[], p_tur text, p_anahtar text, p_baslik text, p_metin text, p_hedef jsonb, p_omur integer default 86400) returns void
language sql security definer set search_path = public as $$
  insert into bildirimler (uye_id, tur, anahtar, baslik, metin, hedef, omur, sessiz)
  select u.id, p_tur, p_anahtar, left(p_baslik, 120), left(coalesce(p_metin, ''), 180), p_hedef, p_omur, not coalesce((u.veri#>>'{gorunum,bildirim,ses}')::boolean, true)
    from uyeler u where u.id = any(p_uyeler)
  on conflict (uye_id, anahtar) do nothing
$$;

create or replace function uye_adi(p_id text) returns text
language sql stable security definer set search_path = public as $$
  select case when p_id = 'alfaeta' then 'ZETA' else coalesce((select veri->>'ad' from uyeler where id = p_id), 'Bir üye') end
$$;
create or replace function birim_adi(p text) returns text language sql immutable set search_path = public as $$
  select case p when 'elektronik' then 'Elektronik' when 'mekanik' then 'Mekanik' when 'kompozit' then 'Kompozit' when 'sosyal' then 'Sosyal Medya' else 'Genel' end
$$;
-- Bozuk tarih bütün hatırlatmaları durdurmasın: okunamazsa null döner
create or replace function tr_an(p_tarih text, p_saat text) returns timestamptz
language plpgsql stable set search_path = public as $$
begin return (p_tarih || ' ' || p_saat)::timestamp at time zone 'Europe/Istanbul';
exception when others then return null; end $$;
create or replace function gun_yazi(p_tarih text) returns text language sql immutable set search_path = public as $$
  select substr(p_tarih, 9, 2) || '.' || substr(p_tarih, 6, 2) || '.' || substr(p_tarih, 1, 4)
$$;

-- kanal_gorur() ile aynı kural, oturumdaki kişi yerine verilen üye için. Kural tek yerde dursun diye kanal_gorur() bunu çağırır.
create or replace function kanal_gorur_uye(k text, u uyeler) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare kv jsonb; g jsonb; v boolean; h text; r text[];
begin
  if u.id is null then return false; end if;
  if u.rol in ('ana','kaptan') then return true; end if;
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
create or replace function kanal_gorur(k text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin return kanal_gorur_uye(k, ben()); end $$;

-- ---------- 6) Etiketler (etiket.tsx beniEtiketliyor karşılığı) ----------
create or replace function tr_kucuk(t text) returns text language sql immutable set search_path = public as $$ select lower(translate(coalesce(t, ''), 'Iİ', 'ıi')) $$;
create or replace function etiket_gecer(p_kucuk text, p_etiket text) returns boolean language sql immutable set search_path = public as $$
  select btrim(coalesce(p_etiket, '')) <> '' and p_kucuk ~ ('@' || regexp_replace(tr_kucuk(p_etiket), '([^[:alnum:][:space:]])', '\\\1', 'g') || '(?![[:alnum:]])')
$$;
create or replace function uye_etiketli(p_metin text, u uyeler) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare k text := tr_kucuk(p_metin);
begin
  if position('@' in k) = 0 then return false; end if;
  return etiket_gecer(k, 'herkes') or etiket_gecer(k, 'everyone')
    or etiket_gecer(k, u.veri->>'ad') or etiket_gecer(k, split_part(u.veri->>'ad', ' ', 1))
    or (u.rol <> 'uye' and etiket_gecer(k, 'kaptanlar'))
    or (u.birim <> 'genel' and etiket_gecer(k, birim_adi(u.birim)))
    or exists (select 1 from roller r where not r.arsiv and coalesce(jsonb_typeof(r.veri->'oto'), 'null') = 'null' and rol_uyesi(r.veri, u) and etiket_gecer(k, r.veri->>'ad'));
end $$;

create or replace function mesaj_bildir(m mesajlar) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_simdi numeric := extract(epoch from now()) * 1000;
  v_kim text := case when m.veri ? 'hosGeldin' then 'ZETA' else uye_adi(m.yazar) end;
  v_kanal text := coalesce((select veri->>'ad' from kanallar where id = m.kanal), m.kanal);
  v_metin text := coalesce(nullif(btrim(m.veri->>'metin'), ''), case when jsonb_typeof(m.veri->'anket') = 'object' then 'Anket: ' || coalesce(m.veri#>>'{anket,soru}', '') when m.veri ? 'ses' or m.veri ? 'sesVeri' then 'Sesli mesaj' else 'Dosya gönderdi' end);
  v_etiket text[]; v_hepsi text[];
begin
  with a as (
    select u, u.veri#>array['gorunum','kanalTercih','kanal',m.kanal] p from uyeler u
     where u.id <> m.yazar and bildirim_alir(u) and kanal_gorur_uye(m.kanal, u)
  ), b as (
    select (a.u).id id, coalesce(p->>'secim', 'etiket') secim, uye_etiketli(m.veri->>'metin', a.u) and coalesce(((a.u).veri#>>'{gorunum,bildirim,etiket}')::boolean, true) etiketli
      from a where not (coalesce((p->>'sessizBitis')::numeric, 0) = -1 or coalesce((p->>'sessizBitis')::numeric, 0) > v_simdi)
  )
  select array_agg(id) filter (where secim <> 'hic' and etiketli), array_agg(id) filter (where secim = 'hepsi' and not etiketli) into v_etiket, v_hepsi from b;
  perform bildirim_ekle(v_etiket, 'etiket', 'm-' || m.id, v_kim || ' seni etiketledi', '#' || v_kanal || ': ' || v_metin, jsonb_build_object('sayfa', 'kanal', 'kanal', m.kanal));
  perform bildirim_ekle(v_hepsi, 'mesaj', 'm-' || m.id, v_kim || ' · #' || v_kanal, v_metin, jsonb_build_object('sayfa', 'kanal', 'kanal', m.kanal));
end $$;

create or replace function mesaj_bildirim() returns trigger language plpgsql security definer set search_path = public as $$
declare v_an text := to_char(now() at time zone 'Europe/Istanbul', 'YYYY-MM-DD"T"HH24:MI');
begin
  if new.arsiv then return null; end if;
  if coalesce(new.veri->>'zamanli', '') > v_an then return null; end if;   -- zamanı gelince hatırlatma işi bildirir
  -- Güncellemede yalnız "şimdi gönder" denen zamanlı mesaj; düzeltme ve tepki bildirim üretmez
  if tg_op = 'UPDATE' and not (coalesce(old.veri->>'zamanli', '') > v_an) then return null; end if;
  -- Yedekten geri yüklenen eski mesajlar bildirilmez
  if tg_op = 'INSERT' and left(new.veri->>'zaman', 10) < to_char(now() - interval '1 day', 'YYYY-MM-DD') then return null; end if;
  perform mesaj_bildir(new);
  return null;
exception when others then raise warning 'mesaj_bildirim: %', sqlerrm; return null;
end $$;
drop trigger if exists mesajlar_bildirim on mesajlar;
create trigger mesajlar_bildirim after insert or update of veri on mesajlar for each row execute function mesaj_bildirim();

-- ---------- 7) Görev, duyuru, toplantı, kritik arıza ----------
-- auth.uid() boşsa kayıt sunucudan (yedekten geri yükleme, bakım) gelmiştir: bildirilmez.
create or replace function gorev_bildirim() returns trigger language plpgsql security definer set search_path = public as $$
declare
  v jsonb := new.veri; ben_id text := auth.uid()::text; bas text := v->>'baslik';
  atanan text[]; anahtar text := coalesce(v->>'grup', new.id);
  git jsonb := jsonb_build_object('sayfa', 'gorevler', 'sekme', new.id);
  onaylar text[];
begin
  if ben_id is null or new.arsiv or v->>'durum' = 'bitti' then return null; end if;
  select array_agg(u.id) into atanan from uyeler u where u.id = new.atanan and u.id <> ben_id and bildirim_alir(u, 'gorev');
  if tg_op = 'INSERT' or new.atanan is distinct from old.atanan then
    perform bildirim_ekle(atanan, 'gorev', 'g-' || new.id, 'Yeni görev: ' || bas, uye_adi(new.atayan) || ' verdi · son gün ' || gun_yazi(v->>'son'), git);
    return null;
  end if;
  if v#>>'{iade,zaman}' is distinct from old.veri#>>'{iade,zaman}' and v#>>'{iade,zaman}' is not null then
    perform bildirim_ekle(atanan, 'gorev', 'iade-' || new.id || '-' || (v#>>'{iade,zaman}'), 'Geri gönderildi: ' || bas, coalesce(v#>>'{yorumlar,-1,metin}', uye_adi(v#>>'{iade,kisi}')), git);
  end if;
  if v#>>'{hatirlatma,zaman}' is distinct from old.veri#>>'{hatirlatma,zaman}' and v#>>'{hatirlatma,zaman}' is not null then
    perform bildirim_ekle(atanan, 'gorev', 'hat-' || new.id || '-' || (v#>>'{hatirlatma,zaman}'), 'Hatırlatma: ' || bas, 'Son gün ' || gun_yazi(v->>'son'), git);
  end if;
  -- Kontrole gönderildi: görevi verene; veren kişi kendisi gönderdiyse birim kaptanına
  if v->>'asama' = 'kontrol' and old.veri->>'asama' is distinct from 'kontrol' then
    select array_agg(u.id) into onaylar from uyeler u where u.id <> ben_id and bildirim_alir(u, 'gorev')
       and case when new.atayan <> ben_id then u.id = new.atayan
                else u.rol = 'kaptan' and u.birim = (select birim from uyeler where id = new.atanan) and not coalesce(v->'ekip' ? u.id, false) end;
    perform bildirim_ekle(array(select x from unnest(onaylar) x join uyeler u on u.id = x and u.rol <> 'uye'), 'gorev', 'kon-' || anahtar || '-' || coalesce(v->>'asamaZaman', ''), 'Onayını bekliyor: ' || bas, uye_adi(ben_id) || ' kontrole gönderdi', jsonb_build_object('sayfa', 'kaptan', 'sekme', 'gorevler', 'kayit', new.id));
    perform bildirim_ekle(array(select x from unnest(onaylar) x join uyeler u on u.id = x and u.rol = 'uye'), 'gorev', 'kon-' || anahtar || '-' || coalesce(v->>'asamaZaman', ''), 'Onayını bekliyor: ' || bas, uye_adi(ben_id) || ' kontrole gönderdi', git);
  end if;
  return null;
exception when others then raise warning 'gorev_bildirim: %', sqlerrm; return null;
end $$;
drop trigger if exists gorevler_bildirim on gorevler;
create trigger gorevler_bildirim after insert or update of veri on gorevler for each row execute function gorev_bildirim();

create or replace function duyuru_bildirim() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or new.arsiv then return null; end if;
  perform bildirim_ekle((select array_agg(u.id) from uyeler u where u.id <> new.yazar and bildirim_alir(u, 'duyuru') and (new.hedef = 'genel' or u.rol <> 'uye' or u.birim = new.hedef)),
    'duyuru', 'd-' || new.id, 'Duyuru: ' || (new.veri->>'baslik'), new.veri->>'metin', jsonb_build_object('sayfa', 'kanal', 'kanal', 'duyurular'));
  return null;
exception when others then raise warning 'duyuru_bildirim: %', sqlerrm; return null;
end $$;
drop trigger if exists duyurular_bildirim on duyurular;
create trigger duyurular_bildirim after insert on duyurular for each row execute function duyuru_bildirim();

create or replace function toplanti_uyeleri(v jsonb) returns text[]
language sql stable security definer set search_path = public as $$
  select array_agg(u.id) from uyeler u where bildirim_alir(u, 'toplanti')
    and (u.id = v->>'duzenleyen' or case coalesce(v->>'katilimci', v->>'birim') when 'genel' then true when 'kaptanlar' then u.rol <> 'uye' else u.birim = coalesce(v->>'katilimci', v->>'birim') end)
$$;
create or replace function toplanti_bildirim() returns trigger language plpgsql security definer set search_path = public as $$
declare
  v jsonb := new.veri; an timestamptz := tr_an(v->>'tarih', v->>'saat');
  yazi text := gun_yazi(v->>'tarih') || ' ' || (v->>'saat') || coalesce(' · ' || nullif(v->>'yer', ''), '');
  git jsonb := jsonb_build_object('sayfa', 'takvim', 'sekme', new.id);
begin
  if auth.uid() is null or new.arsiv or not coalesce((v->>'toplanti')::boolean, false) or not coalesce((v#>>'{hatirlat,simdi}')::boolean, true) or an is null or an < now() then return null; end if;
  if tg_op = 'INSERT' or not coalesce((old.veri->>'toplanti')::boolean, false) then
    perform bildirim_ekle(array_remove(toplanti_uyeleri(v), auth.uid()::text), 'toplanti', 't-' || new.id, 'Toplantı: ' || (v->>'baslik'), yazi, git);
  elsif (v->>'tarih', v->>'saat') is distinct from (old.veri->>'tarih', old.veri->>'saat') then
    perform bildirim_ekle(array_remove(toplanti_uyeleri(v), auth.uid()::text), 'toplanti', 'td-' || new.id || '-' || (v->>'tarih') || (v->>'saat'), 'Toplantı saati değişti: ' || (v->>'baslik'), yazi, git);
  end if;
  return null;
exception when others then raise warning 'toplanti_bildirim: %', sqlerrm; return null;
end $$;
drop trigger if exists etkinlikler_bildirim on etkinlikler;
create trigger etkinlikler_bildirim after insert or update of veri on etkinlikler for each row execute function toplanti_bildirim();

-- Kritik arıza: arızanın birimi ve bütün kaptanlar. Kayıt hangi ekrandan girilirse girilsin ya da sonradan kritik yapılsın.
create or replace function ariza_bildirim() returns trigger language plpgsql security definer set search_path = public as $$
declare v jsonb := new.veri; ben_id text := auth.uid()::text;
begin
  if ben_id is null or new.arsiv or v->>'tur' is distinct from 'ariza' or v->>'onem' is distinct from 'kritik' or v->>'sonuc' = 'cozuldu' then return null; end if;
  if tg_op = 'UPDATE' and old.veri->>'onem' = 'kritik' and old.veri->>'tur' = 'ariza' then return null; end if;
  perform bildirim_ekle((select array_agg(u.id) from uyeler u where u.id <> ben_id and bildirim_alir(u) and (u.rol <> 'uye' or new.birim = 'genel' or u.birim = new.birim)),
    'ariza', 'a-' || new.id, 'Kritik arıza: ' || coalesce(nullif(v->>'baslik', ''), 'başlıksız kayıt'),
    birim_adi(new.birim) || coalesce(' · ' || nullif(btrim(v->>'altSistem'), ''), '') || ' · ' || uye_adi(ben_id) || ' bildirdi', jsonb_build_object('sayfa', 'test', 'sekme', new.id));
  return null;
exception when others then raise warning 'ariza_bildirim: %', sqlerrm; return null;
end $$;
drop trigger if exists testler_bildirim on testler;
create trigger testler_bildirim after insert or update of veri on testler for each row execute function ariza_bildirim();

-- ---------- 8) Zamanlı hatırlatmalar (5 dakikada bir) ----------
-- p_an yalnız denemede verilir. Her olay kişi başına bir kez yazıldığı için aralıklar geniş tutulur: kaçan tur sonrakinde tamamlanır.
create or replace function hatirlatma_uret(p_an timestamptz default now()) returns void
language plpgsql security definer set search_path = public as $$
declare
  yerel timestamp := p_an at time zone 'Europe/Istanbul';
  bugun text := to_char(yerel, 'YYYY-MM-DD'); yarin text := to_char(yerel + interval '1 day', 'YYYY-MM-DD');
  e record; m mesajlar;
begin
  -- Toplantıya 15 dakika kala ve başlarken
  for e in select x.id, x.veri v, tr_an(x.veri->>'tarih', x.veri->>'saat') an from etkinlikler x
            where not x.arsiv and coalesce((x.veri->>'toplanti')::boolean, false) and x.veri->>'tarih' in (bugun, yarin) loop
    if e.an > p_an and e.an <= p_an + interval '15 minutes' and coalesce((e.v#>>'{hatirlat,onbes}')::boolean, true) then
      perform bildirim_ekle(toplanti_uyeleri(e.v), 'toplanti', 't15-' || e.id || '-' || (e.v->>'tarih') || (e.v->>'saat'),
        ceil(extract(epoch from e.an - p_an) / 60)::int || ' dakika sonra: ' || (e.v->>'baslik'), (e.v->>'saat') || coalesce(' · ' || nullif(e.v->>'yer', ''), ''), jsonb_build_object('sayfa', 'takvim', 'sekme', e.id), 900);
    elsif e.an <= p_an and e.an > p_an - interval '10 minutes' and coalesce((e.v#>>'{hatirlat,baslarken}')::boolean, true) then
      perform bildirim_ekle(toplanti_uyeleri(e.v), 'toplanti', 't0-' || e.id || '-' || (e.v->>'tarih') || (e.v->>'saat'),
        'Toplantı başlıyor: ' || (e.v->>'baslik'), coalesce(nullif(e.v->>'yer', ''), 'Takvimde ayrıntısına bakabilirsin'), jsonb_build_object('sayfa', 'takvim', 'sekme', e.id), 900);
    end if;
  end loop;

  -- Görevin son gününden bir gün önce, saat 10.00'da. Bugün verilen görev zaten yeni bildirildi.
  if yerel::time >= time '10:00' and yerel::time < time '12:00' then
    perform bildirim_ekle(array[u.id], 'gorev', 'g1-' || g.id || '-' || (g.veri->>'son'), 'Yarın son gün: ' || (g.veri->>'baslik'), uye_adi(g.atayan) || ' verdi', jsonb_build_object('sayfa', 'gorevler', 'sekme', g.id), 36000)
      from gorevler g join uyeler u on u.id = g.atanan
     where not g.arsiv and g.veri->>'son' = yarin and g.veri->>'durum' = 'bekliyor' and g.veri->>'asama' is distinct from 'kontrol' and bildirim_alir(u, 'gorev')
       and (g.olusturma at time zone 'Europe/Istanbul')::date < yerel::date
       and not exists (select 1 from gorevler x where x.veri->>'grup' = g.veri->>'grup' and not x.arsiv and x.veri->>'durum' = 'bitti')
       and not exists (select 1 from testler t where not t.arsiv and t.veri->>'gorevGrup' = coalesce(g.veri->>'grup', g.id));
  end if;

  -- Haftalık rapor: pazar 20.00'de, son 7 günde raporu olmayanlara (uygulamadaki "Bu haftaki raporunu henüz girmedin" kuralı)
  if extract(isodow from yerel) = 7 and yerel::time >= time '20:00' and yerel::time < time '22:00' then
    perform bildirim_ekle((select array_agg(u.id) from uyeler u where bildirim_alir(u, 'gorev')
        and not exists (select 1 from raporlar r where r.uye = u.id and not r.arsiv and r.veri->>'tarih' >= to_char(yerel - interval '6 days', 'YYYY-MM-DD'))),
      'rapor', 'rapor-' || bugun, 'Haftalık raporunu yazmadın', 'Bu hafta ne yaptığını bir iki cümleyle yazman yeterli.', jsonb_build_object('sayfa', 'bugun'), 14400);
  end if;

  -- Zamanı gelen zamanlı mesajlar
  for m in select * from mesajlar x where not x.arsiv and x.veri->>'zamanli' <= to_char(yerel, 'YYYY-MM-DD"T"HH24:MI') and x.veri->>'zamanli' > to_char(yerel - interval '30 minutes', 'YYYY-MM-DD"T"HH24:MI') loop
    perform mesaj_bildir(m);
  end loop;

  perform bildirim_uyandir();   -- önceki turda işleve ulaşamayan satırlar
end $$;

create or replace function bildirim_temizle() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from bildirimler where olusturma < now() - interval '14 days';
  delete from cron.job_run_details where end_time < now() - interval '3 days';   -- 5 dakikalık iş günde 288 satır yazar
end $$;

select cron.unschedule(jobid) from cron.job where jobname in ('alfaeta-hatirlatma', 'alfaeta-bildirim-temizle');
select cron.schedule('alfaeta-hatirlatma', '*/5 * * * *', 'select public.hatirlatma_uret()');
select cron.schedule('alfaeta-bildirim-temizle', '15 0 * * *', 'select public.bildirim_temizle()');

-- Ayarlar'daki "Deneme bildirimi gönder" (dakikada bir)
create or replace function bildirim_dene() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not ben_uye() then raise exception 'Önce giriş yapmalısın'; end if;
  perform bildirim_ekle(array[auth.uid()::text], 'deneme', 'deneme-' || to_char(now(), 'YYYYMMDDHH24MI'), 'Bildirimler çalışıyor', 'Görev, toplantı ve etiketler bu cihaza böyle gelecek.', '{"sayfa":"bugun"}', 600);
end $$;

-- Hesabı kalıcı silinen üyenin cihazları (aboneliğiyle) ve bildirimleri de silinir
create or replace function uye_bildirim_sil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from cihazlar where uye_id = old.id;
  delete from bildirimler where uye_id = old.id;
  return old;
end $$;
drop trigger if exists uyeler_bildirim_sil on uyeler;
create trigger uyeler_bildirim_sil after delete on uyeler for each row execute function uye_bildirim_sil();

-- ---------- 9) Yetkiler ----------
do $$ declare f text; begin
  foreach f in array array['bildirim_anahtar_oku()','bildirim_anahtar_yaz(text,text)','bildirim_bekleyen_var()','bildirim_uyandir()','bildirim_eklendi()','bildirim_al(integer)','bildirim_olu_abonelik(text[])',
    'bildirim_alir(uyeler,text)','bildirim_ekle(text[],text,text,text,text,jsonb,integer)','uye_adi(text)','kanal_gorur_uye(text,uyeler)','uye_etiketli(text,uyeler)','mesaj_bildir(mesajlar)','mesaj_bildirim()',
    'gorev_bildirim()','duyuru_bildirim()','toplanti_uyeleri(jsonb)','toplanti_bildirim()','ariza_bildirim()','hatirlatma_uret(timestamptz)','bildirim_temizle()','uye_bildirim_sil()',
    'bildirim_acik_anahtar()','bildirim_abone(text,text,text,text)','bildirim_abonelik_birak(text)','bildirim_dene()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function bildirim_acik_anahtar(), bildirim_abone(text,text,text,text), bildirim_abonelik_birak(text), bildirim_dene() to authenticated;
grant execute on function bildirim_anahtar_oku(), bildirim_anahtar_yaz(text,text), bildirim_al(integer), bildirim_olu_abonelik(text[]) to service_role;
