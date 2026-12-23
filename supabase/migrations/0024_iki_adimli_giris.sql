-- 0024: İki adımlı giriş (22.12.2026, Enes istedi)
-- Ayarlar > Hesabım'dan açılır: şifreden sonra maile gelen kod da sorulur. Varsayılan kapalıdır.
-- Kural: açıksa yalnız mail koduyla kurulmuş oturum (jetonda amr = otp) veriye ulaşır. Denetim ekranda değil burada yapılır.
-- Eski uygulama sürümleri ve iki adımı açmayanlar etkilenmez. 0023'ten bağımsızdır, sıra önemli değil.

create table if not exists iki_adim (
  uye_id uuid primary key references auth.users(id) on delete cascade,
  acilis timestamptz not null default now()
);
alter table iki_adim enable row level security;   -- politika yok: yalnız aşağıdaki fonksiyonlar okur ve yazar
revoke all on iki_adim from anon, authenticated;
grant select on iki_adim to service_role;

-- Bu oturum mail koduyla mı kuruldu? p_dakika verilirse kodun bu süre içinde girilmiş olması gerekir.
create or replace function kodlu_oturum(p_dakika integer default null) returns boolean
language sql stable set search_path = public as $$
  select exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt()->'amr') = 'array' then auth.jwt()->'amr' else '[]'::jsonb end) a
     where a->>'method' = 'otp'
       and (p_dakika is null or (a->>'timestamp')::numeric > extract(epoch from now()) - p_dakika * 60))
$$;

-- Bu oturum veriye ulaşabilir mi (iki adım kapalı ya da kod girilmiş)
create or replace function iki_adim_tamam() returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from iki_adim i where i.uye_id = auth.uid()) or kodlu_oturum()
$$;

-- Giriş ekranı ve Ayarlar: açık mı, bu oturumda kod girilmiş mi
create or replace function iki_adim_durum() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('acik', exists (select 1 from iki_adim i where i.uye_id = auth.uid()), 'kodlu', kodlu_oturum())
$$;

-- Açma ve kapatma: ikisi de son 10 dakikada mail kodu girilmiş oturum ister.
-- Açılınca kodsuz kurulmuş bütün oturumlar kapanır; o cihazlarda bir kez kodla yeniden girilir.
create or replace function iki_adim_ayarla(p_acik boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_oturumlar uuid[];
begin
  if auth.uid() is null or not kodlu_oturum(10) then raise exception 'kod_gerekli'; end if;
  if not coalesce(p_acik, false) then delete from iki_adim where uye_id = auth.uid(); return; end if;
  insert into iki_adim(uye_id) values (auth.uid()) on conflict do nothing;
  select array_agg(o.id) into v_oturumlar from auth.sessions o
   where o.user_id = auth.uid() and not exists (select 1 from auth.mfa_amr_claims c where c.session_id = o.id and c.authentication_method = 'otp');
  delete from cihazlar where uye_id = auth.uid()::text and oturum_id = any(v_oturumlar);
  delete from auth.sessions where user_id = auth.uid() and id = any(v_oturumlar);
end $$;

revoke all on function kodlu_oturum(integer), iki_adim_tamam(), iki_adim_durum(), iki_adim_ayarla(boolean) from public, anon, authenticated;
grant execute on function kodlu_oturum(integer), iki_adim_tamam() to anon, authenticated, service_role;
grant execute on function iki_adim_durum(), iki_adim_ayarla(boolean) to authenticated;

-- ---------- Denetim ----------
-- Yetki fonksiyonlarının hepsi ben() üstünden çalışır
create or replace function ben() returns uyeler language sql stable security definer set search_path = public as $$
  select * from uyeler where id = auth.uid()::text and not arsiv and coalesce((veri->>'donduruldu')::boolean, false) = false and iki_adim_tamam()
$$;

-- Kendi kaydını ben() olmadan okutan politikalar için bütün tablolarda ve depoda ayrıca sınır.
-- Yeni tablo eklerken aynı politikayı ekle.
do $$ declare t text; begin
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relrowsecurity loop
    execute format('drop policy if exists iki_adim_siniri on %I', t);
    execute format('create policy iki_adim_siniri on %I as restrictive for all to authenticated using ((select iki_adim_tamam())) with check ((select iki_adim_tamam()))', t);
  end loop;
end $$;
drop policy if exists iki_adim_siniri on storage.objects;
create policy iki_adim_siniri on storage.objects as restrictive for all to authenticated
  using ((select public.iki_adim_tamam())) with check ((select public.iki_adim_tamam()));

-- ben() kullanmayan sunucu işleri
create or replace function hesabimi_ac() returns boolean
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not iki_adim_tamam() then return false; end if;
  update uyeler set veri = veri - 'donduruldu'
   where id = auth.uid()::text and coalesce((veri->>'donduruldu')::boolean, false) and nullif(veri->>'ayrildi', '') is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;

create or replace function cihaz_kaldir(p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_oturum uuid; n integer := 0;
begin
  if not iki_adim_tamam() then raise exception 'kod_gerekli'; end if;
  delete from cihazlar where id = p_id and uye_id = auth.uid()::text returning oturum_id into v_oturum;
  if not found then raise exception 'Cihaz bulunamadı'; end if;
  if v_oturum is not null and v_oturum is distinct from nullif(auth.jwt()->>'session_id', '')::uuid then
    delete from auth.sessions where id = v_oturum and user_id = auth.uid();
    get diagnostics n = row_count;
  end if;
  return n > 0;
end $$;

-- Üyesi olan kişiye kendi kaydını döndüren davet_kullan
do $$ declare tanim text; yeni text; begin
  tanim := pg_get_functiondef('public.davet_kullan(text)'::regprocedure);
  if tanim !~ 'iki_adim_tamam' then
    yeni := replace(tanim, 'if auth.uid() is null then', 'if auth.uid() is null or not iki_adim_tamam() then');
    if yeni = tanim then raise exception 'davet_kullan beklenen biçimde değil'; end if;
    execute yeni;
  end if;
end $$;

-- Kodun gideceği mail yalnız uygulamadaki "E-postanı değiştir" (mail-degistir işlevi) ile değişir; o işlev iki adımı denetler
create or replace function iki_adim_mail_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (coalesce(new.email_change, '') <> '' and new.email_change is distinct from old.email_change)
     or (coalesce(new.phone_change, '') <> '' and new.phone_change is distinct from old.phone_change) then
    if exists (select 1 from iki_adim i where i.uye_id = new.id) then raise exception 'İki adımlı giriş açıkken mail buradan değiştirilemez'; end if;
  end if;
  return new;
end $$;
revoke all on function iki_adim_mail_koru() from public, anon, authenticated;
drop trigger if exists iki_adim_mail_koru on auth.users;
create trigger iki_adim_mail_koru before update of email_change, phone_change on auth.users for each row execute function iki_adim_mail_koru();
