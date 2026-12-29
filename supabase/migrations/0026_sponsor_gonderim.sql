-- 0026: Sponsor mailinin uygulamadan gitmesi (23.12.2026, Enes istedi). 0025'ten sonra uygulanır, tekrar çalıştırılabilir.
-- Kaptanın onayladığı mail sıraya girer. Takımın sponsor Gmail'indeki betik (src/sponsorBetik.ts) sırayı alıp gönderir,
-- firmanın cevabını ve geri dönen maili buraya yazar. Uygulamada mail şifresi yoktur; betiğin anahtarının yalnız özeti saklanır.
-- Aynı mail iki kez gitmez: betiğe bir kez verilen mail bir daha verilmez, yarıda kalırsa önce Gmail'in gönderilenlerine bakılır.

create table if not exists sponsor_gonderimleri (id text primary key, veri jsonb not null, arsiv boolean not null default false,
  aday text generated always as (veri->>'aday') stored, durum text generated always as (veri->>'durum') stored,
  dizi text, mesaj text, alindi timestamptz,
  olusturma timestamptz not null default clock_timestamp(), guncelleme timestamptz not null default now(), guncelleyen uuid default auth.uid(),
  constraint sponsor_gonderim_tur check (coalesce(veri->>'tur', '') in ('mail', 'yanit')),
  constraint sponsor_gonderim_durum check (coalesce(veri->>'durum', '') in ('bekliyor', 'gonderiliyor', 'gonderildi', 'hata', 'geri')));
create unique index if not exists sponsor_gonderim_tek on sponsor_gonderimleri (aday) where not arsiv and durum in ('bekliyor', 'gonderiliyor');
create index if not exists sponsor_gonderim_dizi on sponsor_gonderimleri (dizi);
alter table sponsor_gonderimleri enable row level security;
drop trigger if exists sponsor_gonderimleri_damga on sponsor_gonderimleri;
create trigger sponsor_gonderimleri_damga before insert or update on sponsor_gonderimleri for each row execute function damga();

drop policy if exists oku on sponsor_gonderimleri;
create policy oku on sponsor_gonderimleri for select using (sponsor_ilgili(aday));
drop policy if exists ekle on sponsor_gonderimleri;
create policy ekle on sponsor_gonderimleri for insert with check (ben_kaptan() and benim(veri->>'kisi'));
drop policy if exists duzenle on sponsor_gonderimleri;
create policy duzenle on sponsor_gonderimleri for update using (ben_kaptan()) with check (ben_kaptan());
drop policy if exists surum_kontrol on sponsor_gonderimleri;
create policy surum_kontrol on sponsor_gonderimleri as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun());
drop policy if exists mezun_siniri on sponsor_gonderimleri;
create policy mezun_siniri on sponsor_gonderimleri as restrictive for all to authenticated using ((select ben_mezun()) is not true) with check ((select ben_mezun()) is not true);
do $$ begin
  if to_regprocedure('public.iki_adim_tamam()') is not null then
    drop policy if exists iki_adim_siniri on sponsor_gonderimleri;
    create policy iki_adim_siniri on sponsor_gonderimleri as restrictive for all to authenticated using ((select iki_adim_tamam())) with check ((select iki_adim_tamam()));
  end if;
end $$;

-- Sıraya giren metin, firmanın kaydında onaylanan metnin aynısı olmalı. Mail gidince kayıttaki metin kalkar; eski ekrandan ikinci onay da burada durur.
create or replace function sponsor_gonderim_koru() returns trigger language plpgsql security definer set search_path = public as $$
declare a sponsor_adaylari; sunum text;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' then
    if new.veri is distinct from old.veri or new.dizi is distinct from old.dizi or new.mesaj is distinct from old.mesaj or new.alindi is distinct from old.alindi
      or (old.arsiv and not new.arsiv) then raise exception 'Sıradaki mail değiştirilemez, durdurup yeniden onayla'; end if;
    if new.arsiv and not old.arsiv and old.durum not in ('bekliyor', 'hata') then raise exception 'Mail yola çıktı, artık durdurulamaz'; end if;
    return new;
  end if;
  if coalesce((select veri->>'yol' from tekil where id = 'sponsorGonderim' and not arsiv), '') <> 'uygulama' then raise exception 'Uygulamadan gönderim kapalı'; end if;
  select * into a from sponsor_adaylari where id = new.veri->>'aday' and not arsiv for update;
  if a.id is null then raise exception 'Firma listede yok'; end if;
  if new.veri->>'durum' <> 'bekliyor' or new.arsiv or new.dizi is not null or new.mesaj is not null or new.alindi is not null then raise exception 'Mail sıraya bekliyor olarak girer'; end if;
  if coalesce(new.veri->>'metin', '') !~ '\S' or length(new.veri->>'metin') > 4000 or length(coalesce(new.veri->>'imza', '')) > 500 or length(coalesce(new.veri->>'konu', '')) > 200
    or (new.veri->>'konu') ~ '[\r\n]' then raise exception 'Mail metni ya da konusu geçersiz'; end if;
  if concat(new.veri->>'konu', E'\n', new.veri->>'metin') ~ '\[[^]\n]*\]' then raise exception 'Mailde doldurulmamış yer var'; end if;
  -- İlk mailde birimin o anki tanıtım dosyası gider; kaptanın gördüğünden başka ya da eksik dosyayla mail çıkmaz
  if new.veri->>'tur' = 'mail' and jsonb_array_length(coalesce(a.veri->'gonderimler', '[]'::jsonb)) = 0 then
    select x.veri->(a.veri->>'birim')->'ek'->>'ref' into sunum from tekil x where x.id = 'sponsorTanitim' and not x.arsiv;
  end if;
  if new.veri->'ek'->>'ref' is distinct from sunum then
    raise exception 'Tanıtım dosyası değişmiş, sayfayı yenile'; end if;
  if new.veri ? 'ek' and (coalesce(new.veri->'ek'->>'imza', '') !~ '^[A-Za-z0-9._-]+$' or coalesce(new.veri->'ek'->>'ref', '') !~ '^sb:sponsor/[a-z0-9/._-]+$' or coalesce(new.veri->'ek'->>'ad', '') !~ '\S') then
    raise exception 'Tanıtım dosyası eklenemedi, tekrar dene'; end if;
  if new.veri->>'tur' = 'mail' then
    if coalesce(new.veri->>'kime', '') !~* '^[a-z0-9._%+-]+@([a-z0-9-]+\.)+[a-z]{2,}$' or new.veri->>'kime' is distinct from a.veri->>'eposta' then raise exception 'Firmanın mail adresini kontrol et'; end if;
    if coalesce(new.veri->>'konu', '') !~ '\S' or a.veri->'mail'->>'konu' is distinct from new.veri->>'konu' or a.veri->'mail'->>'metin' is distinct from new.veri->>'metin' then
      raise exception 'Bu mail değişmiş ya da gönderilmiş, sayfayı yenile'; end if;
    if jsonb_array_length(coalesce(a.veri->'gonderimler', '[]'::jsonb)) >= 2 then raise exception 'Bir firmaya en çok iki mail gider'; end if;
  else
    if not exists (select 1 from sponsor_yazilari y where y.id = new.veri->>'yazi' and y.aday = a.id and not y.arsiv and y.veri->>'tur' = 'giden' and y.veri->>'durum' <> 'gonderildi' and y.veri->>'metin' = new.veri->>'metin') then
      raise exception 'Bu yanıt değişmiş ya da gönderilmiş, sayfayı yenile'; end if;
    -- Yanıt aynı yazışmada gider: ilk mail uygulamadan gitmemişse Gmail'de yazışması yoktur
    if not exists (select 1 from sponsor_gonderimleri g where g.aday = a.id and g.dizi is not null and g.durum = 'gonderildi') then raise exception 'İlk mail uygulamadan gitmemiş, yanıtı Outlook''tan gönder'; end if;
  end if;
  new.olusturma := clock_timestamp();
  return new;
end $$;
revoke all on function sponsor_gonderim_koru() from public, anon, authenticated;
drop trigger if exists sponsor_gonderimleri_koru on sponsor_gonderimleri;
create trigger sponsor_gonderimleri_koru before insert or update on sponsor_gonderimleri for each row execute function sponsor_gonderim_koru();

-- ---------- Betiğin anahtarı ----------
create table if not exists sponsor_posta_ayar (tek boolean primary key default true check (tek), ozet text not null, kurulum timestamptz not null default now(), son timestamptz);
alter table sponsor_posta_ayar enable row level security;
revoke all on sponsor_posta_ayar from public, anon, authenticated;

-- Kaptan kurulum kodunu kopyalarken yeni anahtar üretilir; eskisi o anda geçersiz olur
create or replace function sponsor_posta_anahtar() returns text language plpgsql volatile security definer set search_path = public as $$
declare k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if ben_kaptan() is not true then raise exception 'Bunu sadece kaptanlar yapabilir'; end if;
  insert into sponsor_posta_ayar(ozet) values (encode(sha256(convert_to(k, 'UTF8')), 'hex'))
    on conflict (tek) do update set ozet = excluded.ozet, kurulum = now(), son = null;
  return k;
end $$;
create or replace function sponsor_posta_durum() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if ben_kaptan() is not true then raise exception 'Bunu sadece kaptanlar görebilir'; end if;
  return jsonb_build_object('son', (select son from sponsor_posta_ayar), 'kurulu', exists (select 1 from sponsor_posta_ayar),
    'bugun', (select count(*) from sponsor_gonderimleri where alindi > now() - interval '24 hours'));
end $$;
revoke all on function sponsor_posta_anahtar(), sponsor_posta_durum() from public, anon, authenticated;
grant execute on function sponsor_posta_anahtar(), sponsor_posta_durum() to authenticated;

-- Betiğin tek kapısı. Anahtarı bilmeyen hiçbir şey göremez ve yazamaz; bilen de yalnız sıradaki mailleri görür.
create or replace function sponsor_posta(p_anahtar text, p_islem text, p_veri jsonb default '{}'::jsonb) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  g sponsor_gonderimleri; a sponsor_adaylari; n int; takili jsonb; yeni jsonb := '[]'::jsonb; iade jsonb;
  bugun text := (now() at time zone 'Europe/Istanbul')::date::text;
  gunluk constant int := 20;  -- yeni bir adresten çok mail atmak spam sayılır
begin
  update sponsor_posta_ayar set son = now() where ozet = encode(sha256(convert_to(coalesce(p_anahtar, ''), 'UTF8')), 'hex');
  if not found then raise exception 'Anahtar geçersiz'; end if;

  if p_islem = 'merhaba' then return '{"tamam":true}'::jsonb;

  elsif p_islem = 'al' then
    select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'kime', x.veri->>'kime', 'konu', x.veri->>'konu', 'dizi', x.dizi, 'alindi', x.alindi)), '[]'::jsonb) into takili
      from sponsor_gonderimleri x where x.durum = 'gonderiliyor' and x.alindi < now() - interval '10 minutes';
    if coalesce((select veri->>'yol' from tekil where id = 'sponsorGonderim' and not arsiv), '') = 'uygulama' then
      select count(*) into n from sponsor_gonderimleri where alindi > now() - interval '24 hours';
      -- İlk iki dakika kaptan vazgeçebilir
      for g in select * from sponsor_gonderimleri where not arsiv and durum = 'bekliyor' and olusturma < now() - interval '2 minutes' order by olusturma
        limit greatest(0, least(2, gunluk - n, coalesce((p_veri->>'kota')::int, 0))) for update skip locked loop
        if not exists (select 1 from sponsor_adaylari where id = g.aday and not arsiv) then
          update sponsor_gonderimleri set veri = veri || '{"durum":"hata","hata":"Firma listeden çıkarılmış"}' where id = g.id; continue;
        end if;
        -- Yanıtın gideceği Gmail yazışması; firmanın son yazdığı yazışma, yoksa son gönderdiğimiz
        if g.veri->>'tur' = 'yanit' then
          g.dizi := coalesce((select y.veri->>'dizi' from sponsor_yazilari y where y.aday = g.aday and y.veri ? 'dizi' order by y.olusturma desc limit 1),
            (select x.dizi from sponsor_gonderimleri x where x.aday = g.aday and x.dizi is not null and x.durum = 'gonderildi' order by x.alindi desc limit 1));
        end if;
        update sponsor_gonderimleri set veri = veri || '{"durum":"gonderiliyor"}', alindi = now(), dizi = g.dizi where id = g.id;
        yeni := yeni || jsonb_build_object('id', g.id, 'kime', g.veri->>'kime', 'konu', g.veri->>'konu', 'metin', concat_ws(E'\n\n', g.veri->>'metin', nullif(g.veri->>'imza', '')), 'dizi', g.dizi, 'ek', g.veri->'ek');
      end loop;
    end if;
    return jsonb_build_object('takili', takili, 'yeni', yeni);

  elsif p_islem = 'gonderildi' then
    select * into g from sponsor_gonderimleri where id = p_veri->>'id' and durum = 'gonderiliyor' for update;
    if g.id is null then return '{"tamam":false}'::jsonb; end if;
    update sponsor_gonderimleri set veri = (veri - 'hata') || '{"durum":"gonderildi"}', dizi = coalesce(p_veri->>'dizi', dizi), mesaj = p_veri->>'mesaj' where id = g.id;
    if g.veri->>'tur' = 'mail' then
      update sponsor_adaylari set veri = (veri - 'mail') || jsonb_build_object('temas', bugun, 'durum', case when veri->>'durum' = 'yazilacak' then 'yazildi' else veri->>'durum' end,
        'gonderimler', coalesce(veri->'gonderimler', '[]'::jsonb) || jsonb_strip_nulls(jsonb_build_object('id', g.id, 'kisi', g.veri->>'kisi', 'tarih', bugun, 'konu', g.veri->>'konu', 'metin', g.veri->>'metin', 'ek', g.veri->'ek'->>'ad'))) where id = g.aday;
    else
      update sponsor_yazilari set veri = (veri - 'iade') || jsonb_build_object('durum', 'gonderildi', 'zaman', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) where id = g.veri->>'yazi';
      update sponsor_adaylari set veri = veri || jsonb_build_object('temas', bugun) where id = g.aday;
    end if;
    return '{"tamam":true}'::jsonb;

  elsif p_islem = 'hata' then
    -- kesin değilse yalnız not edilir: mail gitmiş olabilir, on dakika sonra gönderilenlere bakılıp karar verilir
    update sponsor_gonderimleri set veri = veri || jsonb_build_object('hata', coalesce(nullif(left(p_veri->>'hata', 300), ''), veri->>'hata', 'Gönderim yarıda kaldı'))
      || case when (p_veri->>'kesin')::boolean then '{"durum":"hata"}'::jsonb else '{}'::jsonb end
      where id = p_veri->>'id' and durum = 'gonderiliyor' returning * into g;
    if g.durum = 'hata' then
      select * into a from sponsor_adaylari where id = g.aday;
      perform bildirim_ekle((select array_agg(u.id) from uyeler u where u.id = g.veri->>'kisi' and bildirim_alir(u)), 'sponsor', 'sp-hata-' || g.id, 'Sponsor maili gönderilemedi: ' || (a.veri->>'firma'), 'Nedenine bakıp yeniden gönder', jsonb_build_object('sayfa', 'sponsor', 'sekme', a.id));
    end if;
    return '{"tamam":true}'::jsonb;

  elsif p_islem = 'gelen' then
    select * into g from sponsor_gonderimleri where dizi = p_veri->>'dizi' order by alindi desc limit 1;
    if g.id is null or coalesce(p_veri->>'mesaj', '') = '' or coalesce(p_veri->>'metin', '') !~ '\S' then return '{"tamam":false}'::jsonb; end if;
    insert into sponsor_yazilari(id, veri) values ('syg-' || (p_veri->>'mesaj'), jsonb_build_object('id', 'syg-' || (p_veri->>'mesaj'), 'aday', g.aday, 'tur', 'gelen', 'metin', left(p_veri->>'metin', 8000),
      'kisi', g.veri->>'kisi', 'zaman', to_char(coalesce((p_veri->>'zaman')::timestamptz, now()) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'dizi', p_veri->>'dizi')) on conflict (id) do nothing;
    get diagnostics n = row_count;
    -- Cevap gelince sıradaki hatırlatma durur
    if n > 0 then
      update sponsor_gonderimleri set veri = veri || '{"durum":"geri","hata":"Firma bu arada cevap yazdı"}' where aday = g.aday and not arsiv and durum = 'bekliyor' and veri->>'tur' = 'mail';
      update sponsor_adaylari set veri = (veri - 'mail') || jsonb_build_object('temas', bugun, 'durum', case when veri->>'durum' = 'oldu' then 'oldu' else 'gorusuluyor' end) where id = g.aday;
    end if;
    return jsonb_build_object('tamam', true, 'yeni', n > 0);

  elsif p_islem = 'geri' then
    -- Mail firmaya ulaşmadı: gönderilmiş sayılmaz, metin düzeltilecek taslak olarak geri gelir
    select * into g from sponsor_gonderimleri where dizi = p_veri->>'dizi' and durum = 'gonderildi' order by alindi desc limit 1 for update;
    if g.id is null then return '{"tamam":false}'::jsonb; end if;
    iade := jsonb_build_object('kisi', g.veri->>'kisi', 'metin', 'Mail geri döndü, firmaya ulaşmadı. Adresi kontrol et.', 'zaman', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
    update sponsor_gonderimleri set veri = veri || '{"durum":"geri"}' where id = g.id;
    if g.veri->>'tur' = 'mail' then
      update sponsor_adaylari s set veri = s.veri || jsonb_build_object('gonderimler', x.kalan, 'durum', case when s.veri->>'durum' = 'yazildi' and x.kalan = '[]'::jsonb then 'yazilacak' else s.veri->>'durum' end,
          'mail', jsonb_build_object('konu', g.veri->>'konu', 'metin', g.veri->>'metin', 'durum', 'taslak', 'yazan', s.veri->>'sorumlu', 'iade', iade))
        from (select coalesce(jsonb_agg(e) filter (where e->>'id' is distinct from g.id), '[]'::jsonb) kalan from sponsor_adaylari z, jsonb_array_elements(coalesce(z.veri->'gonderimler', '[]'::jsonb)) e where z.id = g.aday) x
        where s.id = g.aday;
    else
      update sponsor_yazilari set veri = veri || jsonb_build_object('durum', 'taslak', 'iade', iade) where id = g.veri->>'yazi';
    end if;
    select * into a from sponsor_adaylari where id = g.aday;
    perform bildirim_ekle((select array_agg(u.id) from uyeler u where u.id in (g.veri->>'kisi', a.veri->>'sorumlu') and bildirim_alir(u)), 'sponsor', 'sp-geri-' || g.id, 'Sponsor maili geri döndü: ' || (a.veri->>'firma'), 'Mail adresini kontrol et', jsonb_build_object('sayfa', 'sponsor', 'sekme', a.id));
    return '{"tamam":true}'::jsonb;
  end if;
  raise exception 'Bilinmeyen işlem';
end $$;
revoke all on function sponsor_posta(text, text, jsonb) from public, anon, authenticated;
grant execute on function sponsor_posta(text, text, jsonb) to anon;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sponsor_gonderimleri') then
    alter publication supabase_realtime add table sponsor_gonderimleri;
  end if;
end $$;
