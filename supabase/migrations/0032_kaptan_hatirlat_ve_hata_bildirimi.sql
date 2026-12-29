-- 0032: kaptan hatırlatmaları ve uygulama içi hata bildirimi (29.12.2026)
--  Uygulanmadan canlıya alınmaz. Sıra: bu dosya, sonra uygulama (v0.7.0 ile birlikte).
--  1) kaptan_hatirlat: kaptan/ana, raporu yazmayan ya da duyuruyu görmeyen üyelere bildirim gönderir.
--     Aynı anahtar aynı üyeye bir kez gider (bildirim_ekle içindeki unique kuralı). Anahtar gün bazlı üretilir.
--  2) hata_bildirimleri: üyenin "Hata bildir" kaydı. Üye kendi kaydını yazar, yalnız kendi kaydını görür.
--     Kaptan ve ana hepsini görür. Silme yok: arsiv = true.

-- ---------- 1) Kaptan hatırlatması ----------
create or replace function kaptan_hatirlat(p_anahtar text, p_tur text, p_baslik text, p_metin text, p_hedef jsonb, p_uyeler text[])
returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer;
  alici text[];
begin
  if (ben()).rol not in ('ana', 'kaptan') then raise exception 'Bu işlem yalnız kaptanlara açık'; end if;
  if p_anahtar is null or char_length(p_anahtar) > 120 or p_anahtar !~ '^hatirlat-' then raise exception 'Geçersiz hatırlatma anahtarı'; end if;
  if p_tur not in ('rapor', 'duyuru') then raise exception 'Geçersiz hatırlatma türü'; end if;
  -- Yalnız gerçek ve bildirim alabilen üyeler; kaptanın gönderdiği listeye güvenilmez, yeniden süzülür
  select array_agg(u.id) into alici
    from uyeler u
   where u.id = any(p_uyeler) and not u.arsiv and bildirim_alir(u);
  if alici is null then return 0; end if;
  perform bildirim_ekle(alici, 'hatirlatma', p_anahtar, left(p_baslik, 120), left(coalesce(p_metin, ''), 180), coalesce(p_hedef, '{}'::jsonb), 86400);
  select count(*) into n from bildirimler b where b.anahtar = p_anahtar and b.uye_id = any(alici);
  return n;
end $$;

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
drop policy if exists duzenle on public.hata_bildirimleri;
create policy duzenle on public.hata_bildirimleri for update using (benim(uye_id) or ben_kaptan()) with check (benim(uye_id) or ben_kaptan());
