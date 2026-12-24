-- 0027: Büyük dosyalar için Azure Blob deposu (24.12.2026, Enes istedi)
-- Dosyanın kendisi Azure'da, kaydı burada durur; uygulamadaki referansı 'az:<yol>'. İmzalı adresi az-imza işlevi üretir,
-- kimin neyi okuyup yükleyeceğine buradaki fonksiyonlar karar verir (0017 ve 0018'deki depo kurallarının aynısı).
-- Azure'a yalnız arsiv, rapor, ttr, kanal ve test klasörleri gider. Diğerleri Supabase Storage'da kalır.
-- Uygulama sırası: önce bu dosya, sonra dosya-temizle ve az-imza işlevleri, en son VITE_AZURE=1.

create table if not exists depo_kullanim (
  yol text primary key,
  boyut bigint not null check (boyut > 0),
  yukleyen text not null,
  tarih timestamptz not null default now()
);
alter table depo_kullanim enable row level security;   -- politika yok: yalnız aşağıdaki fonksiyonlar ve sunucu okur
revoke all on depo_kullanim from anon, authenticated;
grant select, delete on depo_kullanim to service_role;
drop policy if exists iki_adim_siniri on depo_kullanim;
create policy iki_adim_siniri on depo_kullanim as restrictive for all to authenticated
  using ((select iki_adim_tamam())) with check ((select iki_adim_tamam()));

-- Toplam sınır: yıllık 100 $ öğrenci kredisini aşmamak için 350 GB
create or replace function az_kota() returns bigint language sql immutable set search_path = public as $$ select 350000000000::bigint $$;

create or replace function az_durum() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when ben_uye() then jsonb_build_object('kullanilan', (select coalesce(sum(boyut), 0) from depo_kullanim), 'kota', az_kota()) end
$$;

-- 'tamam' | 'yetki' | 'dolu'. 'tamam' ise dosya kayda geçer ve az-imza yükleme adresini imzalar.
-- shortcut: boyut istemcinin bildirdiğidir ve yarım kalan yükleme de sayılır; kullanım kaymaya başlarsa Azure listesiyle eşitle.
create or replace function az_yukle_izni(p_yol text, p_boyut bigint) returns text
language plpgsql security definer set search_path = public as $$
declare k text[] := string_to_array(p_yol, '/'); izin boolean;
begin
  if ben_uye() is not true or ben_mezun() is true then return 'yetki'; end if;
  if p_yol is null or length(p_yol) > 300 or p_yol !~ '^[A-Za-z0-9_ .-]+(/[A-Za-z0-9_ .-]+)+$' or p_yol ~ '(^|/)\.+(/|$)'
     or p_boyut is null or p_boyut <= 0 or p_boyut > 524288000 then return 'yetki'; end if;
  izin := case k[1]
    when 'arsiv' then array_length(k, 1) >= 4 and (ben_ana() or k[3] in (ben_birim(), 'genel'))
    when 'rapor' then k[2] = auth.uid()::text
    when 'kanal' then kanal_gorur(k[2])
    when 'ttr' then true
    when 'test' then true
    else false end;
  if izin is not true then return 'yetki'; end if;
  perform pg_advisory_xact_lock(hashtext('az_kota'));   -- eşzamanlı yüklemeler sınırı birlikte aşamasın
  if (select coalesce(sum(boyut), 0) from depo_kullanim) + p_boyut > az_kota() then return 'dolu'; end if;
  insert into depo_kullanim(yol, boyut, yukleyen) values (p_yol, p_boyut, auth.uid()::text) on conflict do nothing;
  return case when found then 'tamam' else 'yetki' end;   -- var olan dosyanın üstüne yazılamaz
end $$;

create or replace function az_oku_izni(p_yol text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select ben_uye() and (d.yukleyen = auth.uid()::text
      or (ben_mezun() is not true and (split_part(d.yol, '/', 1) <> 'kanal' or kanal_dosyasi_gorur(split_part(d.yol, '/', 2)))))
    from depo_kullanim d where d.yol = p_yol), false)
$$;

revoke all on function az_kota(), az_durum(), az_yukle_izni(text, bigint), az_oku_izni(text) from public, anon, authenticated;
grant execute on function az_durum(), az_yukle_izni(text, bigint), az_oku_izni(text) to authenticated;

-- Dosya Arşivi listesinde kanal dosyası kuralı 'az:' referansları için de geçerli
drop policy if exists oku on dosyalar;
create policy oku on dosyalar for select to authenticated using (
  ben_uye() and (benim(yukleyen) or coalesce(veri->>'ref', '') !~ '^(sb|az):kanal/' or kanal_dosyasi_gorur(split_part(veri->>'ref', '/', 2))));

-- Hesap silme (0018): kişinin Azure'daki dosyaları da sıraya girer, 'az:' önekiyle. Canlıdaki tanıma yalnız bu adım eklenir.
do $$ declare
  tanim text := pg_get_functiondef('public.suresi_dolan_hesaplari_sil()'::regprocedure);
  yer constant text := 'delete from mesajlar where veri->>''yazar'' = any(giden);';
  ek constant text := $e$insert into silinecek_dosyalar(yol)
      select 'az:' || k.yol from depo_kullanim k
       where (k.yukleyen = any(giden) and split_part(k.yol, '/', 1) in ('kanal', 'rapor', 'arsiv'))
         or exists (select 1 from dosyalar d where d.veri->>'yukleyen' = any(giden) and d.veri->>'ref' = 'az:' || k.yol)
      on conflict do nothing;

    $e$;
begin
  if tanim like '%depo_kullanim%' then return; end if;
  if length(tanim) - length(replace(tanim, yer, '')) <> length(yer) then raise exception 'suresi_dolan_hesaplari_sil beklenen biçimde değil'; end if;
  execute replace(tanim, yer, ek || yer);
end $$;
