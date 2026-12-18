# Devir belgesi: Alfa Eta takım uygulaması

Bu belge, uygulamanın sorumluluğunu devralacak öğrenci içindir. Uygulamanın nasıl kurulduğunu, verinin nerede durduğunu, hangi hesapların kullanıldığını ve sürümün nasıl çıkarıldığını anlatır. Yapay zeka asistanıyla çalışıyorsan, asistan önce repodaki [`AGENTS.md`](../AGENTS.md) dosyasını okur; bu belge onun ayrıntılı halidir.

Son güncelleme: 16.12.2026 (sürüm 0.5.0).

## 1. Önce bunları oku
| Dosya | Ne var |
|---|---|
| `DURUM.md` | Güncel durum ve sıradaki işler |
| `docs/GECMIS-OZET.md` | Ürün kararları (neden böyle yapıldı), tasarım kuralları, bekleyen düzeltmeler, sürüm geçmişi |
| `supabase/KURULUM.md` | Supabase panelinde yapılan kurulum adımları |
| `docs/gorsel-listesi.md` | Uygulamadaki görsellerin listesi ve üretim promptları |

## 2. Uygulama nedir
GTÜ Alfa Eta Elektrikli Araç Takımı için Notion yerine yazılmış masaüstü uygulama. Mac, Windows ve Linux'ta çalışır, hedef maliyet 0 TL. Başlıca bölümler: Bugün, Pit Duvarı, görevler, haftalık raporlar, TTR ilerleyişi, test ve arıza günlüğü, malzeme listesi, takvim, yoklama, sohbet (kanallar), sezonlar ve arşiv, Kaptan Paneli, Araç Modu, rozetler.

Temel ilke: **kontrol kaptanlarda.** Takım (ana) kaptanı her şeyi yapar; birim kaptanları yoklama alır ve birimlerini yönetir; üyeler görevlerini tamamlar, rapor yazar, sohbete katılır. Roller düzenlenebilir (renk, simge, izinler).

## 3. Teknolojiler
| Katman | Teknoloji |
|---|---|
| Masaüstü kabuğu | Tauri 2 (Rust), `src-tauri/` |
| Arayüz | React 19 + TypeScript + Vite |
| Simgeler, yazı tipi | lucide-react, Inter |
| Veri, giriş, dosya, gerçek zamanlı | Supabase (Postgres + Auth + Storage + Realtime), `@supabase/supabase-js` |
| Derleme ve sürüm | GitHub Actions (`.github/workflows/derleme.yml`) |

Kod içindeki adlar ve yorumlar Türkçedir (`guncelle`, `uyeler`, `gorevler`...).

### Geliştirme ortamı
```bash
npm install
npm run dev                              # tarayıcıda, demo modu
npx tauri dev                            # masaüstü penceresi (Rust kurulu olmalı)
npx tsc --noEmit -p tsconfig.app.json    # tip kontrolü
```
Otomatik test paketi henüz yok.

## 4. Mimari
- **İki mod:** Ortam değişkenlerinde `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` varsa uygulama **online** çalışır, yoksa **demo** (veriler cihazda, localStorage + IndexedDB). `npm run dev` demo açılır; online denemek için `.env.example`'ı `.env.local` olarak kopyalayıp değerleri doldur. Sürüm derlemesi değerleri repodaki `.env.production` dosyasından alır.
- **Tek durum nesnesi:** Bütün veri `src/store.tsx` içindeki tek bir `DemoVeri` nesnesindedir. Sayfalar bu nesneyi okur ve `guncelle()` ile değiştirir.
- **Online katman (`src/online.ts`):** Açılışta tabloları okuyup `DemoVeri`'yi kurar (her kullanıcı yalnızca RLS'in izin verdiğini görür). Her `guncelle()` sonrası eski ve yeni veriyi karşılaştırıp sadece değişen kayıtları yazar. Başkalarının değişikliklerini Realtime ile alır. Bağlantı yokken yazılanlar kuyruğa girer, bağlantı gelince gönderilir. Kim çevrimiçi bilgisi Realtime presence ile tutulur.
- **Dosyalar (`src/depo.ts`):** Kayıtta dosyanın kendisi değil referansı durur. Demo: `idb:<id>`, online: `sb:<yol>` (Supabase Storage, özel `dosyalar` kovası, imzalı süreli adresle açılır). Dosya başına sınır 50 MB (Supabase ücretsiz plan).
- **Rozetler (`src/rozet.tsx`):** Veriden hesaplanır, ayrı bir kayıt tutulmaz.

## 5. Veritabanı (Supabase)
- **Proje:** `alfaeta`, bölge Frankfurt (eu-central-1). Proje referansı `.env.production` içindeki adreste görünür.
- **Eski proje:** Mumbai'deki ilk deneme projesi yeni proje sorunsuz çalıştığı doğrulanınca silinecek (durumu `DURUM.md`'de).
- **Şema:** `supabase/migrations/` altında, numara sırasıyla uygulanır:
  - `0001_sema.sql`: tablolar, yardımcı fonksiyonlar, RLS politikaları
  - `0002_depo.sql`: Storage `dosyalar` kovası ve kuralları
  - `0003_sunucu_isleri.sql`: silinmesi istenen hesapları 14 gün sonra silen gece işi (pg_cron, 03.00), hesabı geri açma
  - `0004_davet_sil.sql`: kullanılan ya da iptal edilen davet kodları silinir
  - `0005_sezon_sil.sql`: takım kaptanı arşivdeki bir sezonu silebilir veya yılını düzeltebilir
- **Tablo kalıbı:** Her koleksiyon bir tablodur: `id text`, `veri jsonb` (uygulamadaki nesnenin JSON'u), `arsiv boolean`. Yetki için gereken sütunlar (birim, yazar...) `veri`'den otomatik türetilir; istemci yalnızca `id/veri/arsiv` yazar.
- **Tablolar:** `uyeler`, `gorevler`, `raporlar`, `etkinlikler`, `yoklamalar`, `duyurular`, `kanallar`, `roller`, `mesajlar`, `testler`, `dosyalar`, `sezonlar`, `galeri`, `emojiler`, `kayitlar` (etkinlik/denetim kaydı), `malzemeler`, `ttr`, `davetler`, `tekil` (takım ayarları gibi tek kayıtlar), `oturumlar`, `davet_deneme` (davet kodu deneme sınırı); araç ve bot için ayrılmış `telemetri_ozet`, `ariza_olaylari`, `dtc_sozlugu` (bunlara yalnızca sunucu tarafı yazar).
- **Yetki fonksiyonları:** `ben`, `ben_ana`, `ben_kaptan`, `ben_birim`, `ben_rol`, `rol_izni`, `kanal_gorur` vb. RLS içinde kullanılır. Arayüzdeki izin mantığı (`src/roller.ts`, `src/hesap.ts`) bunlarla aynı kalmalı.
- **Silme yok:** Silinen kayıt `arsiv=true` olur. İstisnalar: davet kodları, kaptanın sildiği sezon, kişinin kendi hesabı (14 gün bekleme).
- **Giriş (Auth):** Okul maili + maile gelen 6 haneli kod + kişiye özel davet kodu (`AE-XXXX-XXXX`) + şifre (en az 8). Sonraki girişler mail + şifre. Kod mail şablonu: `supabase/templates/kod.html`. Mailler takımın Gmail hesabından SMTP ile gider (uygulama şifresi Supabase panelinde kayıtlı), saatte 30 mail sınırı. İlk takım kaptanı daveti SQL ile üretilir: `select ilk_kaptan_daveti('<okul maili>', '<ad soyad>');`, sonraki davetleri kaptan uygulamadan verir.
- **Şema değişikliği:** Var olan migration'ı değiştirme. Yeni `000N_ad.sql` yaz, Supabase SQL Editor'de (ya da Supabase CLI/bağlayıcısıyla) uygula, repoya da ekle.

## 6. Dosya depolama planı
- **Şimdi:** Küçük dosyalar Supabase Storage'da (ücretsiz planda toplam 1 GB, dosya başı 50 MB).
- **Plan (16.12.2026 kararı, henüz kodlanmadı):**
  - Uygulama içi ekler ve galeri: **Cloudflare R2** (10 GB ücretsiz, indirme ücretsiz).
  - Büyük arşiv (CAD, raporlar, Dosya Arşivi): takım için alınmış **okul Microsoft hesabının OneDrive'ı**. Kotası düşük çıkarsa R2 ana depo olur.
  - Akış: Supabase giriş ve veritabanı olarak kalır. Bir Edge Function kullanıcının yetkisini kontrol edip kısa süreli imzalı yükleme/indirme adresi verir; R2 anahtarı ya da OneDrive yenileme token'ı yalnızca Edge Function secret'ında durur. Uygulama dosyayı doğrudan yükler, yolunu `dosyalar` tablosuna yazar.
  - İleride ikinci seçenek: Azure for Students kredisi.

## 7. Derleme ve sürüm
- İş akışı: `.github/workflows/derleme.yml`. Elle de (`workflow_dispatch`) çalıştırılabilir.
- **Sürüm çıkarma:**
  1. `package.json` ve `src-tauri/tauri.conf.json` içindeki sürümü artır (ikisi aynı olmalı), PR ile ana dala al.
  2. Ana daldan `v` ile başlayan bir etiket it: `git tag v0.5.1 && git push origin v0.5.1`.
  3. Actions Mac (universal dmg), Windows (nsis kurulum) ve Linux paketlerini derler; Windows ve Linux'ta 15 saniyelik açılış testi yapar.
  4. Kurulum dosyaları herkese açık **`ALFA-ETA/alfaeta-indir`** reposuna **taslak sürüm** olarak yüklenir. Yayımlamak (taslağı açmak) elle yapılır.
- Kod reposu (`alfaeta-app`) gizli kalabilir; takım üyeleri kurulumu `alfaeta-indir` sürümlerinden indirir. Eski `alfaeta_app_install` reposu kullanılmıyor.
- Uygulama kimliği: `tr.edu.gtu.alfaeta`, ürün adı "Alfa Eta". Uygulama imzalı değil ve otomatik güncelleme henüz yok (bekleyen işler listesinde).

## 8. Hesaplar ve gizli değerler
Hesaplar takıma aittir (takım maili ve takım için alınmış okul hesabı), mezuniyetle kapanmaz. Devralırken eski sorumludan bu hesaplara erişimi (ya da yönetici olarak eklenmeyi) iste. Bu belgede hiçbir şifre veya anahtarın değeri yazılmaz; sadece nerede durdukları:

| Ne | Nerede |
|---|---|
| GitHub organizasyonu `ALFA-ETA` (`alfaeta-app`, `alfaeta-indir`) | Sahiplik/yöneticilik devredilmeli |
| Supabase projesi `alfaeta` | Takım hesabı; yeni sorumlu Administrator olarak eklenir |
| Supabase URL + publishable (anon) anahtar | Repoda `.env.production` (herkese açık olabilir) |
| Supabase service_role / secret anahtar | Sadece Supabase panelinde. Repoya, uygulamaya ASLA |
| SMTP (takım Gmail uygulama şifresi) | Supabase panelinde, Authentication > SMTP |
| `INDIR_TOKEN` (alfaeta-indir'e sürüm yükleme) | `alfaeta-app` repo secret'ı. **15.12.2027'de süresi doluyor**: yenisini üret ve secret'ı güncelle |
| Cloudflare R2 anahtarları (kurulunca) | Supabase Edge Function secret'ı |
| OneDrive/Microsoft uygulama kaydı ve token (kurulunca) | Supabase Edge Function secret'ı |
| Claude API anahtarı (bot için, ileride) | Supabase Edge Function secret'ı |

Kurallar: `.env` dosyaları (`.env.production` hariç) git'e girmez. Kişisel bilgi (mail, telefon, öğrenci no) repoya yazılmaz.

## 9. Tasarım kuralları
- Sade, gerçek bir ürün gibi görünmeli. "Yapay zeka kokan" süsler yok: numaralı rozet/etiketler, her yerde mono yazı, ızgara arka plan, kesik çizgi, gereksiz gradyan.
- Native `<select>` yok; bütün seçiciler uygulamanın kendi bileşenleri (`src/ui.tsx`).
- Koyu tema gri tonlarında; Arc tarzı renk kadranı ile ton seçilir.
- Sohbet Discord'a benzer yapıda ama birebir kopya olmamalı.
- Görseller Antigravity/Gemini ile üretildi; araç görselleri gerçek YANKI aracına benzemeli. Ayrıntı `docs/gorsel-listesi.md`.

## 10. Yapay zeka ile çalışma ipuçları
- Asistanına işe başlamadan `AGENTS.md`, bu belge, `DURUM.md` ve `docs/GECMIS-OZET.md`'yi okut.
- Her işi ayrı bir dalda yap ve PR ile birleştir; ana dala doğrudan itme.
- Her değişiklikten sonra tip kontrolünü çalıştır ve uygulamayı açıp bak.
- Geri alınamayan adımlar (sürüm yayımlamak, veritabanında kalıcı değişiklik, hesap açmak/silmek) için asistan önce sana sormalı.
- İş bitince `DURUM.md`'yi güncelle; senden sonraki kişi oradan devam eder.

## 11. Açık işler
Güncel liste `DURUM.md` ve `docs/GECMIS-OZET.md` bölüm 3'tedir. Büyük başlıklar: yeni Supabase ile uçtan uca giriş testi ve eski projenin silinmesi, R2/OneDrive depolama, otomatik güncelleme ve kod imzalama, gerçek bildirimler, Araç Modu'na gerçek telemetri, AlfaEta bot için Claude API (Edge Function üzerinden).
