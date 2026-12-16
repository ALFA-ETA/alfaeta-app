# AGENTS.md: yapay zeka asistanları için kısa rehber

Bu dosya, bu repoda çalışan yapay zeka asistanları (Claude, Codex, Copilot, Cursor, Gemini vb.) içindir. İnsan okur için ayrıntılı devir belgesi: [`docs/DEVIR.md`](docs/DEVIR.md). İşe başlamadan önce sırayla şunları oku:

1. Bu dosya
2. `docs/DEVIR.md` (mimari, veritabanı, servisler, sürüm süreci)
3. `DURUM.md` (güncel durum, sıradaki işler)
4. `docs/GECMIS-OZET.md` (ürün kararları, tasarım kuralları, bekleyen düzeltmeler)

## Proje tek cümlede
GTÜ Alfa Eta Elektrikli Araç Takımı'nın masaüstü takım uygulaması (görev, rapor, yoklama, sohbet, TTR, envanter, araç modu). Tauri 2 + React 19 + TypeScript + Vite; veri Supabase'te.

## Komutlar
```bash
npm install
npm run dev                              # tarayıcıda, demo modu (localStorage)
npx tauri dev                            # masaüstü penceresi (Rust gerekir)
npx tsc --noEmit -p tsconfig.app.json    # tip kontrolü: her değişiklikten sonra çalıştır
npm run build                            # tsc + vite build
```
Otomatik test paketi yok. Değişikliği tip kontrolü ve uygulamayı açıp bakarak doğrula.

## Kod haritası
- `src/main.tsx`, `src/Shell.tsx`: giriş noktası ve ana kabuk (kenar çubuğu, sayfa yönlendirme).
- `src/store.tsx`: tüm uygulama durumu tek bir `DemoVeri` nesnesinde; `guncelle()` ile değişir.
- `src/online.ts`: Supabase katmanı. Açılışta tabloları okur, her `guncelle()` sonrası sadece değişen kayıtları yazar, gerçek zamanlı değişiklikleri işler. Sayfalar online/demo farkını bilmez.
- `src/depo.ts`: dosya deposu (demo: IndexedDB, online: Supabase Storage `dosyalar` kovası).
- `src/pages/*.tsx`: sayfalar. `src/data/`: tipler ve demo verisi (`demo.ts`), GTÜ bölümleri, TTR şablonu.
- `src/roller.ts`, `src/hesap.ts`: rol ve izin hesapları (veritabanındaki RLS ile aynı mantık olmalı).
- `src/i18n.ts`, `src/ceviriEn.ts`, `src/ceviriDom.ts`: Türkçe/İngilizce.
- `src-tauri/`: Rust tarafı ve paket ayarları (`tauri.conf.json`).
- `supabase/migrations/`: veritabanı şeması (sırayla uygulanır). `supabase/KURULUM.md`: panelden kurulum adımları.
- `public/`: görseller (bannerlar, rozetler, özel günler, açılış). Liste: `docs/gorsel-listesi.md`.

## Kod kuralları
- Kod içi adlar ve yorumlar Türkçe (ör. `guncelle`, `uyeler`, `gorevler`). Bu düzene uy.
- Yeni veri türü eklerken: `src/data/demo.ts` tipine ekle, `src/online.ts` içindeki `LISTELER`'e ekle, yeni bir `supabase/migrations/000N_*.sql` yaz (aynı kalıp: `id text`, `veri jsonb`, `arsiv boolean`, RLS politikaları).
- **Silme yok:** kayıt silinmez, `arsiv=true` olur. İstisnalar migration'larda yazılıdır (davetler, sezon silme, hesabın 14 gün sonra silinmesi).
- Yetkiyi sadece arayüzde değil veritabanında (RLS) da kontrol et.
- Var olan bir migration'ı değiştirme; yeni numaralı dosya ekle.

## Tasarım kuralları
- Native `<select>` kullanma; uygulamanın kendi seçicileri var (`src/ui.tsx`).
- "Yapay zeka kokan" süs yok: numaralı rozet/etiketler, her yerde mono yazı, ızgara arka plan, kesik çizgi, gereksiz gradyan. Sade, gerçek ürün gibi.
- Koyu tema gri tonlarında. Sohbet Discord'a benzer yapıda ama birebir kopya değil.

## Güvenlik (kesin kurallar)
- `service_role` / secret anahtarları, Claude API anahtarı, R2 anahtarları, token ve şifreler ASLA repoya veya uygulamaya girmez. Bunlar Supabase Edge Function secret'ı veya GitHub repo secret'ı olarak durur.
- Uygulamada durabilecek tek anahtar Supabase publishable (anon) anahtarıdır (`.env.production`).
- Kişisel bilgi (mail, telefon, öğrenci numarası) repoya, commit mesajına, PR'a yazılmaz.

## Çalışma kuralları
- Türkçe yaz.
- Ana dala doğrudan itme; dal aç, PR ile birleştir.
- Sürüm çıkarmak (etiket itmek), hesap açmak, veritabanında kalıcı değişiklik ve eski Supabase projesini silmek gibi geri alınamayan adımlardan önce sorumlu öğrenciye sor.
- Sürüm numarası iki yerde: `package.json` ve `src-tauri/tauri.conf.json` (ikisi aynı olmalı).
- İş bitince `DURUM.md`'yi güncelle: bir sonraki kişi (ya da yapay zeka) oradan devam eder.
