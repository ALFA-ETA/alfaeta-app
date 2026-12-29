-- Saklama süreleri (KVKK madde 7, 22.12.2026): işi biten kişisel veri kendiliğinden silinir.
-- Süreler aydınlatma metninde de yazar (src/gizlilik.tsx, sitede src/data/iletisim.ts); değişirse ikisi birlikte değişir.
create or replace function saklama_temizle() returns void
language plpgsql security definer set search_path = public as $$
declare eposta constant text := '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}';
begin
  -- Mailini doğrulayıp davetini hiç kullanmayan (ya da mail değiştirmeyi yarıda bırakan) hesap
  delete from auth.users a
   where greatest(a.created_at, coalesce(a.last_sign_in_at, a.created_at)) < now() - interval '30 days'
     and not exists (select 1 from uyeler u where u.id = a.id::text);

  delete from davet_deneme  where zaman < now() - interval '7 days';
  delete from davetler      where olusturma < now() - interval '6 months';
  delete from cihazlar      where son_aktif < now() - interval '6 months';   -- cihaz yeniden açılınca kaydı kendiliğinden oluşur
  delete from zeta_kullanim where gun < current_date - 90;

  -- İşlem kaydındaki mail adresleri 30 gün sonra, kaydın kendisi 2 yıl sonra gider
  delete from kayitlar where olusturma < now() - interval '2 years';
  update kayitlar set veri = regexp_replace(veri::text, eposta, '(e-posta)', 'g')::jsonb
   where olusturma < now() - interval '30 days' and veri::text ~ eposta;

  -- Sitenin iletişim ve başvuru formları (tablo alfaeta-web reposunda tanımlı)
  if to_regclass('public.site_basvurular') is not null then
    execute $q$delete from site_basvurular where olusturma < now() - interval '6 months'$q$;
  end if;
end $$;
revoke all on function saklama_temizle() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'alfaeta-saklama';
select cron.schedule('alfaeta-saklama', '30 0 * * *', 'select public.saklama_temizle()');
