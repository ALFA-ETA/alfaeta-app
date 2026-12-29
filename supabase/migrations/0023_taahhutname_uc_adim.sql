-- 0023: Üç adımlı taahhütname imzası (22.12.2026)
-- 0018'den sonra uygulanır. Yayımlanmış metin olmadığı sürece hiçbir şey değişmez: üyeler bugünkü ekranı görür.
--  1) Metnin sürümleri: taslağı kaptanlar yazar, üyelere yalnız takım kaptanı (rol 'ana') açar. Açılan sürüm bir daha değişmez.
--  2) Yayımlanmış metin varken imza yalnız taahhutname-imzala işleviyle kaydedilir (mail kodu, sunucu saati, dosyanın özeti).
--  3) Sitede fotoğraf ayrı izne bağlanır (siteProfil.fotoIzin).

-- ---------- 1) Metin sürümleri ----------
create table if not exists taahhutname_metinleri (
  surum integer primary key check (surum > 0),
  metin text not null check (length(btrim(metin)) > 0),
  durum text not null default 'taslak' check (durum in ('taslak', 'yayinda')),
  ozet text,                    -- metnin SHA-256'sı, açılırken sunucuda hesaplanır
  onaylayan text,
  onaylayan_id text,
  onay_tarihi timestamptz,
  olusturma timestamptz not null default now()
);
create unique index if not exists taahhutname_metinleri_tek_taslak on taahhutname_metinleri (durum) where durum = 'taslak';
alter table taahhutname_metinleri enable row level security;
revoke all on taahhutname_metinleri from anon;
grant select, insert, update on taahhutname_metinleri to authenticated;
grant all on taahhutname_metinleri to service_role;

drop policy if exists metin_oku on taahhutname_metinleri;
create policy metin_oku on taahhutname_metinleri for select to authenticated using (ben_uye() and (durum = 'yayinda' or ben_kaptan()));
drop policy if exists metin_ekle on taahhutname_metinleri;
create policy metin_ekle on taahhutname_metinleri for insert to authenticated with check (ben_kaptan() and durum = 'taslak');
drop policy if exists metin_guncelle on taahhutname_metinleri;
create policy metin_guncelle on taahhutname_metinleri for update to authenticated
  using (ben_kaptan() and durum = 'taslak') with check (ben_kaptan());
drop policy if exists surum_kontrol on taahhutname_metinleri;
create policy surum_kontrol on taahhutname_metinleri as restrictive for all to anon, authenticated using (surum_uygun()) with check (surum_uygun());

create or replace function taahhutname_metin_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op <> 'INSERT' and old.durum = 'yayinda' then
    raise exception 'Üyelere açılmış metin değiştirilemez, yeni sürüm hazırla';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_op = 'UPDATE' and new.surum <> old.surum then raise exception 'Sürüm numarası değiştirilemez'; end if;
  if new.durum = 'yayinda' then
    -- Onay yalnız takım kaptanının kendi oturumuyla verilir; sunucu yetkisiyle de açılamaz
    if (ben()).rol is distinct from 'ana' then raise exception 'Metni üyelere yalnız takım kaptanı açabilir'; end if;
    if tg_op = 'UPDATE' and new.metin <> old.metin then raise exception 'Önce değişikliği kaydet, sonra metni aç'; end if;
    new.ozet := encode(sha256(convert_to(new.metin, 'UTF8')), 'hex');
    new.onaylayan := (ben()).veri->>'ad'; new.onaylayan_id := auth.uid()::text; new.onay_tarihi := now();
  else
    new.ozet := null; new.onaylayan := null; new.onaylayan_id := null; new.onay_tarihi := null;
  end if;
  return new;
end $$;
revoke all on function taahhutname_metin_koru() from public, anon, authenticated;
drop trigger if exists taahhutname_metinleri_koru on taahhutname_metinleri;
create trigger taahhutname_metinleri_koru before insert or update or delete on taahhutname_metinleri
  for each row execute function taahhutname_metin_koru();

-- ---------- 2) İmza kaydı ----------
create or replace function taahhutname_imza_koru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- taahhutname-imzala işlevi
  if tg_op = 'UPDATE' and new.durum <> 'bekliyor' then return new; end if;   -- kaptan kararı: taahhutname_koru denetler
  if exists (select 1 from taahhutname_metinleri where durum = 'yayinda') then
    raise exception 'Taahhütname metni yenilendi. Uygulamayı güncelleyip yeniden imzala.';
  end if;
  new.imza_tarihi := now();
  -- Bu alanları yalnız sunucu yazar
  new.veri := coalesce(new.veri, '{}'::jsonb) - array['metinSurum', 'metinOzet', 'dogrulama', 'izinler', 'mail', 'onceki'];
  return new;
end $$;
revoke all on function taahhutname_imza_koru() from public, anon, authenticated;
drop trigger if exists taahhutnameler_imza_koru on taahhutnameler;
create trigger taahhutnameler_imza_koru before insert or update on taahhutnameler for each row execute function taahhutname_imza_koru();

-- ---------- 3) Sitede fotoğraf izni ----------
-- Ad izni (siteProfil.gorunsun) tek başına fotoğrafı açmaz. site_verisi alfaeta-web, site_uye_foto üye kartı işinde tanımlı;
-- canlıdaki tanıma yalnız bir koşul eklenir.
do $$
declare
  tanim text;
  foto_eski constant text := 'coalesce(nullif(veri#>>''{siteProfil,foto}'', ''''), veri->>''foto'')';
  kart_eski constant text := 'and u.veri#>''{siteProfil,gorunsun}'' = ''true''::jsonb';
begin
  if to_regprocedure('public.site_verisi()') is not null then
    tanim := pg_get_functiondef('public.site_verisi()'::regprocedure);
    if tanim not like '%fotoIzin%' then
      if (length(tanim) - length(replace(tanim, foto_eski, ''))) <> length(foto_eski) then raise exception 'site_verisi beklenen biçimde değil, elle güncellenmeli'; end if;
      execute replace(tanim, foto_eski, 'case when veri#>''{siteProfil,fotoIzin}'' = ''true''::jsonb then ' || foto_eski || ' end');
    end if;
  end if;
  if to_regtype('public.uyeler') is not null and to_regprocedure('public.site_uye_foto(public.uyeler)') is not null then
    tanim := pg_get_functiondef('public.site_uye_foto(public.uyeler)'::regprocedure);
    if tanim not like '%fotoIzin%' then
      if (length(tanim) - length(replace(tanim, kart_eski, ''))) <> length(kart_eski) then raise exception 'site_uye_foto beklenen biçimde değil, elle güncellenmeli'; end if;
      execute replace(tanim, kart_eski, kart_eski || ' and u.veri#>''{siteProfil,fotoIzin}'' = ''true''::jsonb');
    end if;
  end if;
end $$;
