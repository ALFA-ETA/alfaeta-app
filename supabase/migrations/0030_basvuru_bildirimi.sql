-- 0030: web sitesinden yeni üye başvurusu gelince kaptanlara bildirim (29.12.2026)
--  site_basvurular tablosu alfaeta-web/supabase/site_verisi.sql ile kurulur; o çalışmadan bu dosya bir şey yapmaz
--  (sonradan yeniden çalıştırılabilir). 0015 gerekir. Bildirimde kişisel bilgi yazmaz: kilit ekranında görünür.
do $$ begin
  if to_regclass('public.site_basvurular') is null then
    raise notice 'site_basvurular yok: once site_verisi.sql, sonra bu dosya';
    return;
  end if;

  create or replace function public.basvuru_bildirim() returns trigger
  language plpgsql security definer set search_path = public as $f$
  begin
    perform bildirim_ekle(
      array(select u.id from uyeler u where u.rol in ('ana', 'kaptan') and bildirim_alir(u)),
      'basvuru', 'bsv-' || new.id, 'Yeni üye başvurusu', 'Kaptan Paneli > Web sitesi > Başvurular',
      jsonb_build_object('sayfa', 'kaptan', 'sekme', 'site'), 259200);
    return new;
  exception when others then return new;   -- bildirim gitmese de başvuru kaydedilir
  end $f$;
  revoke all on function public.basvuru_bildirim() from public, anon, authenticated;

  drop trigger if exists site_basvurular_bildirim on public.site_basvurular;
  create trigger site_basvurular_bildirim after insert on public.site_basvurular
    for each row when (new.tur = 'basvuru') execute function public.basvuru_bildirim();
end $$;
