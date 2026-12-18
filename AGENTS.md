# AGENTS.md: yapay zeka asistanları için kısa rehber

Bu dosya, bu repoda çalışan yapay zeka asistanları (Claude, Codex, Copilot, Cursor, Gemini vb.) içindir. İnsan okur için ayrıntılı devir belgesi: [`docs/DEVIR.md`](docs/DEVIR.md). İşe başlamadan önce sırayla şunları oku:

1. Bu dosya
2. `docs/DEVIR.md` (mimari, veritabanı, servisler, sürüm süreci)
3. `DURUM.md` (güncel durum, sıradaki işler)
4. `docs/GECMIS-OZET.md` (ürün kararları, tasarım kuralları, bekleyen düzeltmeler)
5. `ALFA-ETA/alfaeta-elektronik` reposundaki ZETA planı (aşağıda "Elektronik reposu ve ZETA")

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
- İşler dal + PR ile `main`'e gider (Enes, 18.12.2026). `online-gecis` dalı eskidir, kullanılmaz.

## Elektronik reposu ve ZETA (Enes, 18.12.2026)

**ZETA** (Enes, 18.12.2026; eski adı AlfaEta bot / JARVIS): araca takılıp çıkarılan, yalnız dinleyen teşhis modülü ve uygulamadaki takım yapay zekâsı. İki repo birlikte ilerler. Klasör yolu `telemetri/alfaeta-bot/` aynı kaldı.

Araçla ilgili her şeyin tek kaynağı **`ALFA-ETA/alfaeta-elektronik`** reposudur. Uygulama, takım yapay zekâsı (ZETA) ve araç verisi ekranları oradaki plana göre geliştirilir.

Okunacaklar (`main` dalı; 18.12.2026 itibarıyla bot dosyaları elektronik repoda PR #3'te, birleşene kadar o dalda):
- `telemetri/alfaeta-bot/ANLATIM.md`: botun amacı, nasıl çalıştığı, bölüm bölüm işler (sade anlatım).
- `telemetri/alfaeta-bot/HEDEF.md`: botun yapması istenenler, ZETA kendi kendini geliştirme döngüsü, kural sınırları.
- `telemetri/alfaeta-bot/GEREKSINIMLER.md`: onaylı gereksinimler. **Uygulamanın payı: D1-D5 (Supabase, veri sözleşmesi, anahtarlar, Araç Modu/test geçmişi/arıza günlüğü/sohbet ekranı, roller) ve E1-E8 (takım yapay zekâsı).**
- `telemetri/alfaeta-bot/YOL-HARITASI.md`: aşamalar (uygulama Aşama 2 ve 4'te) ve tasarım ilkeleri.
- `ortak/haberlesme/` (özellikle `lora-telemetri.yaml`) ve `ortak/dtc/dtc.yaml`: telemetri alanları, birimler, arıza kodları. Uygulama bu adları ve birimleri **aynen** kullanır; uydurmaz.
- `AGENTS.md`: elektronik ekibin asistan kuralları; `<bölüm>/DURUM.md`: her bölümün güncel durumu.

Kurallar:
- **Uygulama araca hiçbir şey göndermez.** Telemetri tek yönlüdür (yarış kuralı Böl.3 9.2a: izleme merkezinden araca yalnız ACK). Araç Modu yalnız gösterir; "araç kontrolü" düğmesi yapılmaz.
- ZETA önerir, PR açabilir; **PR birleştirmez**, araca ya da güvenlik ayarlarına dokunmaz (E5, E6).
- Veri sözleşmesi (Supabase tabloları, alan adları, birimler; GEREKSINIMLER D2) elektronik repoda `ortak/` altında yazılır; uygulamada tablo/alan değiştirirken orayı da güncelleyen PR'ı elektronik repoya aç ya da Enes'e söyle.
- Elektronik reposunda bir şey değiştirmen gerekirse o reponun `AGENTS.md` kurallarına uy (dal + PR, Türkçe, kaynak ya da `DOĞRULANACAK`).
- Proaktif ol: bu planın uygulamaya düşen sıradaki işini kendin öner ve mümkünse kodunu hazır yaz.

Takip: her thread'in başında elektronik reposunda `telemetri/alfaeta-bot/` ve haftalık özet Issue'sunda yeni bir şey var mı bak; varsa uygulamaya etkisini Enes'e kısaca söyle.
