-- 0033: iki adımlı giriş sınırını 0024'ten sonra eklenen tablolara da uygular (29.12.2026)
--  0024 yalnız uygulandığı an var olan tablolara politika yazar. Bütün tablo ekleyen dosyalardan SONRA, en son uygulanır.
--  Tekrar çalıştırılabilir. Canlıya alma günü Enes onaylar.
do $$ declare t text; begin
  if to_regprocedure('public.iki_adim_tamam()') is null then return; end if;
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relrowsecurity loop
    execute format('drop policy if exists iki_adim_siniri on %I', t);
    execute format('create policy iki_adim_siniri on %I as restrictive for all to authenticated using ((select iki_adim_tamam())) with check ((select iki_adim_tamam()))', t);
  end loop;
end $$;
