-- 0005: Sezon silme (15.12.2026, Enes): takım kaptanı arşivdeki bir sezonu ve galerisini tamamen silebilir,
-- kurulumda yanlış girilen sezonun yılını düzeltebilir (sezon kimliği değişir: eski satır silinir, yenisi eklenir).
-- Ücretsiz Supabase'te gereksiz arşiv kalmasın diye sezon ve galeri satırları arşivlenmez, silinir.
create policy sil on sezonlar for delete using (ben_ana());
create policy sil on galeri for delete using (rol_izni('galeri'));
