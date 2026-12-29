-- 0034: kaptan depo doluluk göstergesi (29.12.2026)
--  Yalnız kaptanlar (ben_kaptan: takım kaptanı ve birim kaptanı) okur. Veritabanı boyutu ve dosya kovası 'dosyalar' toplamını döndürür.
--  Sınırlar Supabase ücretsiz planına göre: veritabanı 500 MB, dosya depolama 1 GB (resmî fiyat sayfası: supabase.com/pricing).
--  Tekrar çalıştırılabilir. Canlıya alma sürümle birlikte Enes onaylar.
create or replace function depo_durumu() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_db bigint; v_dosya bigint;
begin
  if not coalesce(ben_kaptan(), false) then raise exception 'yetki_yok'; end if;
  select pg_database_size(current_database()) into v_db;
  select coalesce(sum((o.metadata->>'size')::bigint), 0) into v_dosya from storage.objects o where o.bucket_id = 'dosyalar';
  return jsonb_build_object('veritabani', v_db, 'dosya', v_dosya, 'veritabani_siniri', 500 * 1024 * 1024, 'dosya_siniri', 1024 * 1024 * 1024);
end $$;

revoke all on function depo_durumu() from public, anon;
grant execute on function depo_durumu() to authenticated;
