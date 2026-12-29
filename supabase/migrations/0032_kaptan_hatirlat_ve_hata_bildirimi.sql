-- 0032: kaptan hatırlatmaları ve uygulama içi hata bildirimi (29.12.2026)
--  Uygulanmadan canlıya alınmaz. Canlıya alma günü Enes onaylar.
--  1) kaptan_hatirlat: yalnız kaptan/ana çağırır. Anahtar bugüne (ve duyuruya) bağlanır, sunucu kendisi üretir.
--     Aynı üyeye aynı gün aynı hatırlatma bir kez gider. Kaptan yalnız kendi biriminin üyelerine (ana hariç) yazar.
--  2) hata_bildirimleri: kayıt yalnız kendi adına yazılır. Okuma: yazan ve kaptan/ana. Güncelleme (arşiv): yalnız kaptan/ana.
--     Ekran görüntüsü depoda "hata/" klasöründe tutulur; yolda rastgele bir kimlik vardır.

-- ---------- 1) Kaptan hatırlatması ----------
create or replace function kaptan_hatirlat(p_tur text, p_kayit text, p_baslik text, p_metin text, p_hedef jsonb, p_uyeler text[])
returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer := 0;
  c uyeler := ben();
  bugun text := to_char(now() at time zone 'Europe/Istanbul', 'YYYY-MM-DD');
  anahtar text;
  alici text[];
begin
  if c.rol not in ('ana', 'kaptan') then raise exception 'Bu işlem yalnız kaptanlara açık'; end if;
  -- Anahtar sunucuda üretilir: istemci başka anahtar yollayıp günde birden fazla gönderemez
  if p_tur = 'rapor' then
    anahtar := 'hatirlat-rapor-' || bugun;
  elsif p_tur = 'duyuru' then
    if not exists (select 1 from duyurular d where d.id = p_kayit and not d.arsiv and (d.veri->>'yazar' = c.id or c.rol = 'ana' or c.rol = 'kaptan')) then
      raise exception 'Duyuru bulunamadı';
    end if;
    anahtar := 'hatirlat-duyuru-' || p_kayit || '-' || bugun;
  else
    raise exception 'Geçersiz hatırlatma türü';
  end if;
  -- Alıcılar sunucuda yeniden süzülür: arşivli, dondurulmuş, mezun ve rahatsız etmeyen üye çıkar;
  -- kaptan yalnız kendi birimine (ya da genel) yazar
  select array_agg(u.id) into alici
    from uyeler u
   where u.id = any(p_uyeler) and not u.arsiv and bildirim_alir(u)
     and (c.rol = 'ana' or c.birim = 'genel' or u.birim = c.birim or u.rol <> 'uye');
  if alici is null then return 0; end if;
  perform bildirim_ekle(alici, 'hatirlatma', anahtar, left(p_baslik, 120), left(coalesce(p_metin, ''), 180), coalesce(p_hedef, '{}'::jsonb), 86400);
  return cardinality(alici);
end $$;
revoke all on function kaptan_hatirlat(text, text, text, text, jsonb, text[]) from public;
grant execute on function kaptan_hatirlat(text, text, text, text, jsonb, text[]) to authenticated;

-- ---------- 2) Hata bildirimleri ----------
create table if not exists public.hata_bildirimleri (
  id text primary key,
  uye_id text not null default auth.uid()::text,
  veri jsonb not null default '{}',      -- metin, sayfa, sürüm, ekran (depo referansı), zaman
  arsiv boolean not null default false,
  olusturma timestamptz not null default now()
);
create index if not exists hata_bildirimleri_uye on public.hata_bildirimleri (uye_id);
alter table public.hata_bildirimleri enable row level security;

drop policy if exists oku on public.hata_bildirimleri;
create policy oku on public.hata_bildirimleri for select using (benim(uye_id) or ben_kaptan());
drop policy if exists ekle on public.hata_bildirimleri;
create policy ekle on public.hata_bildirimleri for insert with check (ben_uye() and benim(uye_id));
-- Güncelleme yalnız kaptan/ana: üye kendi kaydını sonradan değiştiremez, uzaktan arşivlenmiş de sayılmaz
drop policy if exists duzenle on public.hata_bildirimleri;
create policy duzenle on public.hata_bildirimleri for update using (ben_kaptan()) with check (ben_kaptan());
