-- 0028: takvimde bütün birimlerin çalışmaları ve çalışma bildirimleri (29.12.2026, Enes istedi)
--  1) Çalışma ve etkinlikleri bütün üyeler okur. Toplantı eskisi gibi: katılımcıları, düzenleyeni ve kaptanlar.
--  2) Yeni çalışma ve saat değişikliği bildirilir: genel çalışma herkese, birim çalışması yalnız o birime.
--  3) "Gelemem" diyen üye kaptanlara bildirilir. Neden bildirime yazılmaz: kilit ekranında görünmesin ve yanıt silinince
--     bildirimler tablosunda kalmasın. Kaptan bildirime dokununca takvimde okur.
--  0015'e dayanır. Uygulama sürümünden önce de sonra da uygulanabilir, tekrar çalıştırılabilir.

drop policy if exists oku on etkinlikler;
create policy oku on etkinlikler for select using (ben_ana() or (ben_uye() and (
  case when coalesce((veri->>'toplanti')::boolean, false)
       then veri->>'katilimci' in ('genel', ben_birim()) or (veri->>'katilimci' = 'kaptanlar' and ben_kaptan()) or benim(veri->>'duzenleyen')
       else true end)));

create or replace function calisma_bildirim() returns trigger language plpgsql security definer set search_path = public as $$
declare
  v jsonb := new.veri; an timestamptz := tr_an(v->>'tarih', v->>'saat');
  yazi text := birim_adi(v->>'birim') || ' · ' || gun_yazi(v->>'tarih') || ' ' || (v->>'saat') || coalesce(' · ' || nullif(v->>'yer', ''), '');
  git jsonb := jsonb_build_object('sayfa', 'takvim', 'sekme', new.id);
  kime text[];
begin
  -- Serinin yalnız ilk kaydında "simdi" açıktır: 12 haftalık çalışma tek bildirim gönderir
  if auth.uid() is null or new.arsiv or coalesce((v->>'toplanti')::boolean, false) or coalesce((v->>'etkinlik')::boolean, false)
     or not coalesce((v#>>'{hatirlat,simdi}')::boolean, true) or an is null or an < now() then return null; end if;
  select array_agg(u.id) into kime from uyeler u
   where u.id <> auth.uid()::text and bildirim_alir(u, 'toplanti') and (v->>'birim' = 'genel' or u.birim = v->>'birim');
  if tg_op = 'INSERT' or old.veri->>'birim' is distinct from v->>'birim' then
    perform bildirim_ekle(kime, 'calisma', 'c-' || new.id, 'Yeni çalışma: ' || (v->>'baslik'), yazi, git);
  elsif (v->>'tarih', v->>'saat') is distinct from (old.veri->>'tarih', old.veri->>'saat') then
    perform bildirim_ekle(kime, 'calisma', 'cd-' || new.id || '-' || (v->>'tarih') || (v->>'saat'), 'Çalışma saati değişti: ' || (v->>'baslik'), yazi, git);
  end if;
  return null;
exception when others then raise warning 'calisma_bildirim: %', sqlerrm; return null;
end $$;
drop trigger if exists etkinlikler_calisma_bildirim on etkinlikler;
create trigger etkinlikler_calisma_bildirim after insert or update of veri on etkinlikler for each row execute function calisma_bildirim();

-- Genel çalışmada bütün kaptanlara; birim çalışmasında o birimin kaptanına, takım kaptanına ve çalışmayı düzenleyen kaptana
create or replace function yanit_bildirim() returns trigger language plpgsql security definer set search_path = public as $$
declare e jsonb;
begin
  if auth.uid() is null or new.arsiv or new.veri->>'yanit' <> 'gelmez' then return null; end if;
  if tg_op = 'UPDATE' and old.veri->>'yanit' = 'gelmez' then return null; end if;   -- yalnız nedeni düzeltti
  select x.veri into e from etkinlikler x where x.id = new.etkinlik and not x.arsiv;
  if e is null or e->>'tarih' < to_char(now() at time zone 'Europe/Istanbul', 'YYYY-MM-DD') then return null; end if;
  perform bildirim_ekle((select array_agg(u.id) from uyeler u where u.id <> new.uye and u.rol in ('ana', 'kaptan') and bildirim_alir(u, 'toplanti')
      and (u.rol = 'ana' or e->>'birim' = 'genel' or u.birim = e->>'birim' or u.id = e->>'duzenleyen')),
    'yanit', 'yan-' || new.id || '-' || coalesce(new.veri->>'zaman', ''), uye_adi(new.uye) || ' gelemiyor: ' || (e->>'baslik'),
    gun_yazi(e->>'tarih') || ' ' || (e->>'saat') || ' · Nedenini görmek için dokun', jsonb_build_object('sayfa', 'takvim', 'sekme', new.etkinlik));
  return null;
exception when others then raise warning 'yanit_bildirim: %', sqlerrm; return null;
end $$;
drop trigger if exists calisma_yanitlari_bildirim on calisma_yanitlari;
create trigger calisma_yanitlari_bildirim after insert or update of veri on calisma_yanitlari for each row execute function yanit_bildirim();

revoke all on function calisma_bildirim(), yanit_bildirim() from public, anon, authenticated;
