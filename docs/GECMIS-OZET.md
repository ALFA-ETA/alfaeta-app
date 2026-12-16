# Alfa Eta uygulaması: geçmiş, kararlar ve bekleyen düzeltmeler

21.11–15.12.2026 arasındaki eski proje sohbetinin özeti. Yeni Claude projesi bunu okuyup devam eder. Güncel durum ve sıradaki işler için `DURUM.md`'ye bak. Daha eski ayrıntılar gerekirse: bilgi deposu enesaraz/alfaeta_elektrikli_arac_takimi, `05-takip-uygulamasi/`.

## 1. Enes ile çalışma kuralları
- Türkçe yaz. Uygulama işlerinde soru sorma: önerilen seçenekle ilerle, sonra tek mesajla ne yaptığını bildir (Enes, 24.11). Hesap açma, yayınlama ve geri alınamayan adımlar için önce sor.
- "Her şey mükemmel olmalı", ama token az harcanacak. Alt ajan kullanma. Kendine aldığın kontrol ekran görüntüleri düşük çözünürlükte olsun. Uzun kod yazımını Codex'e, görselleri Antigravity/Gemini'ye ver.
- Enes'in istekleri hafızaya ve repoya yazılır. 03.12 kuralı: Enes'in yeni istekleri hemen yapılmaz, önce listeye eklenir; "başlat" deyince toplu yapılır (Enes açıkça "yap" derse hemen yapılır).
- GitHub'a Enes istemedikçe yorum yazılmaz. Kişisel bilgi (mail, telefon, öğrenci no) repoya girmez.
- Anahtarlar: anon/publishable anahtar uygulamada olabilir. service_role ve Claude API anahtarı uygulamada ASLA olmaz (Edge Function secret olarak durur). Hesapları takım maili ile Enes ya da mailin sahibi açar.

## 2. Ürün kararları (özet)
- Notion yerine takıma özel masaüstü uygulama: Tauri 2 + React + Vite; Mac, Windows ve Linux; 0 TL hedefi. Veri Supabase'te (Postgres + Auth + Realtime + Storage, RLS), büyük dosyalar ileride Cloudflare R2'de.
- **Kontrol kaptanlarda.** Üye kendine verilen görevi tamamlar, haftalık rapor yazar, sohbete katılır. Yoklama, görev verme, duyuru vb. ayrı "Kaptan Paneli"ndedir. "Sezon ayarları" Discord sunucu ayarları gibi tam ekran bir sayfadır ve onu sadece takım kaptanı açar.
- **Roller:** Ana (takım) kaptan her şeyi yapar. Birim kaptanları: herkesin yoklamasını alır (28.11), diğer birim kanallarını görür ve yazar. Roller düzenlenebilir: renk, simge, izin, sıralama. Çalışma alanları (BMS, İzolasyon İzleme Cihazı vb.) da birer rol. Takım Kaptanı rolü kilitli.
- **Silme yok:** silinen kayıt arşive düşer. Tek istisna kişinin kendi hesabı: 14 gün bekledikten sonra komple silinir.
- **Giriş:** İlk girişte okul maili, 6 haneli kod, davet kodu ve şifre oluşturma adımları var. Sonraki girişlerde mail + şifre. "Şifremi unuttum" maile kod gönderir. Telefon numarası istenmez.
- **Sezonlar:** Uygulama boş başlar, kaptan geçmiş sezonları sonradan kendisi ekler. Sezon kapatılınca "kimler devam ediyor" sorulur; ayrılanlar arşivde kalır. Dosya Arşivi sezona bağlı değildir: Sezon > Birim > Çalışma alanı klasör ağacı.
- **Sohbet (Discord benzeri yapı kaldı, 28.11 kararı):** Varsayılan kanallar sadece takım-kuralları, duyurular ve genel; birim kanallarını kaptan ekler.
  - Üye listesi rol gruplarına ayrılır; çevrim dışı olanlar en altta.
  - @etiket kutucukları ve @herkes vurgusu, isimler rol renginde.
  - Mesajlarda tepki, anket ("Oyları görüntüle"), sesli mesaj (gerçek dalga, 128 kbps), mesaj zamanlama, emoji ve özel takım emojileri, sabitleme, kanal içinde arama.
  - Kanal sağ tık menüsü ve Discord tarzı kanal izinleri (görüntüleme/yazma, rol bazında ✓/✕).
- **Yoklama:** Geldi / Geç geldi (dk) / Gelmedi (neden) seçenekleri. Gecikme ve neden baloncukları var, Excel'e aktarılabilir. Yoklamayı sadece kaptanlar görür.
- **Diğer sayfalar:**
  - TTR İlerleyişi: yüklemeye dayalı. Bölüm sorumlusu dosyayı yükler, bölüm kaptanı onaylar; ilerleme puan ağırlıklı hesaplanır. Uygulama TTR metni YAZMAZ.
  - Test ve Arıza Günlüğü: ayrıntılı form, herkes herkesin kaydını görür.
  - Malzeme Listesi: birim envanterini SADECE o birimin üyeleri değiştirir, kaptan salt okur.
  - Araç Modu: kokpit ekranı, 3D YANKI, atölye animasyonu, VotolStudio (yazma sadece garajda USB ile). AlfaEta bot = JARVIS (bkz. bilgi deposu `03-elektronik/arac-ici-yapay-zeka-asistani.md`).
- **Profil:** Rol bannerı otomatik atanır, kişi değiştiremez. Durum seçenekleri: Çevrimiçi, Boşta (10 dk), Rahatsız Etmeyin, Görünmez. "Kullanıyor" alanı sadece takım listesindeki programları gösterir (Fusion 360, KiCad, STM32CubeIDE, Adobe vb.) ve kapatılabilir. GTÜ fakülte/bölüm seçilir, doğum günü girilir (bot kutlar, kartta araba yok).
- **Görünüm:**
  - Koyu tema gri tonlarında.
  - Native `<select>` kullanılmaz, bütün seçiciler uygulamaya özel.
  - Kenar çubuğu gizlenebilir (⌘S). Menü grupları: Bugün / İşlerim / Takım Çalışması / Takım.
  - Arc tarzı renk kadranı ve canlılık ayarı var.
  - Özel gün logoları: 23 Nisan, 19 Mayıs, 30 Ağustos, 29 Ekim, 10 Kasım, Ramazan ve Kurban Bayramı.
  - Her sayfanın kendi eğitimi var ("tümünü atla" seçeneğiyle).
  - İngilizce dil desteği var.
- **Kaçınılacak tasarım:** "Yapay zeka kokan" süsler istenmiyor: numaralı panel rozetleri, her yerde mono yazı, ızgara arka plan, kesik çizgi, gereksiz gradyan. Sade, gerçek ürün gibi görünmeli. Fazla Discord'a benzemesin ama sohbet yapısı kalsın.
- **Yeni arayüz kararı (11.12):** "Pit Duvarı". Üç mod var:
  - Atölye: görev, yoklama, envanter, sohbet.
  - Pist: telemetri, 3D araç, arıza; genel sohbet sessize alınır.
  - Yönetim: rapor, TTR, sezon.

  Paneller sürüklenebilir, her birim için hazır düzen gelir. 3D parçaya tıklayınca o parçanın görev, test ve sohbetleri açılır. Arızadan tek tıkla test kaydı ve görev oluşturulur. Test sürüşü geri sarılabilir. Görünüm sade kalacak. İleride başka takımlara ürün olabilir: veri takım bazında tutulmalı, renk ve logo ayarlanabilir olmalı.
- **Görseller:** Antigravity/Gemini (neon 4) ile yeniden üretiliyor, Mac'te `Alfa Eta Demo/antigravity-gorseller/`. Araç görselleri gerçek YANKI fotoğrafına göre çizilmeli (TTR'deki ve takım dosyalarındaki fotoğraf referans). Rozet sistemi: kademeli rozetler (bronz → elmas), özgün adlar, Discord'un birebir kopyası olmayacak.

## 3. Bekleyen düzeltmeler ve istekler
- Bugün sayfasındaki "Şarjın" kartı kaldırılacak (03.12).
- Takım enerjisi göstergesi yoklama + görev + rapor + TTR'den ağırlıklı hesaplanacak; Bugün'deki teslim tarihlerini kaptan düzenleyebilecek (araç/yarışma ayarı var, bağlanmalı).
- Rol adının başında emoji varsa üye listesi grup başlığında renk noktası yerine o emoji görünecek.
- Etkinlik kaydında (denetim kaydı) filtreler ve ayrıntı satırları eksiksiz olacak.
- Kod incelemesinden gelenler:
  - `dosyaOku.ts`: sıkıştırılmış PDF'lerde sayfa sayısı yanlış çıkıyor, pdf.js ile sayılacak.
  - `Takvim.tsx`: takvim izni kaldırılmış kaptan yine etkinlik ekleyebiliyor, izin kontrolü düzeltilecek.
  - Diğer olası sorunlar: aktif sezon yoksa SezonAyar çöküyor, ui.tsx her linki Meet sanıyor.
- Windows: ikon şeffaf ve yuvarlak köşeli olacak; başlık çubuğu gizli kalıp üst kenara gelince açılacak (0.3.2'de yapıldı, kontrol edilmeli). Mac'te çalışıp Windows/Linux'ta bozulan şeylerin listesi Enes'ten gelecek.
- Online sonrası:
  - Gerçek bildirimler (Tauri), otomatik güncelleme ve imza (Tauri updater + GitHub Releases), haftalık yedek.
  - Silinen hesabın Storage dosyaları (Edge Function gerekir).
  - "Hangi programda" algılaması (Rust), Votol için gerçek seri port, Araç Modu'na gerçek telemetri.
  - Kaptanın hesapsız üye ekleme yolu sahipsiz kayıt yaratıyor, düzeltilecek.
  - AlfaEta bot sadece kurallı tanıma yapıyor; gerçek AI için Claude API ve Edge Function gerekir.
- Rozetler (Enes, 16.12): "Kurucu Kadro" rozeti kaldırılacak (`kurucu.webp` dahil). Rozetler daha kolay tamamlanacak; önerilen eşikler: Anahtar Teslim 3/10/25/50, Kayıt Defteri 3/10/25/50, Tam Vaktinde 5/15/40/80, Test Pilotu 2/5/12/25, Alet Çantası 5/20/50/100. Sezon rozeti ("Direksiyon Başında", şimdi katılış yılından hesaplanıyor, 4 kademe) arşivdeki sezon kadrolarından sayılacak ve 5 kademe olacak (1–5 sezon: hazırlık + 4 yıl, 5. kademe görseli Antigravity'den). Arşive sezon eklenirken kaptan eski üyeleri girer: isim yazar, hesabı varsa hesabı seçer, yoksa düz isim kalır; böylece mevcut üyelerin önceki sezonları da sayılır.
- Araç Modu (Enes, 16.12): garaj kısmı yenilenecek. Ekranın tamamı garaj olacak, araç garajın içinde duracak ve animasyonlar değişecek. Telemetri kısmına dokunulmayacak (bot ve telemetri ekibiyle sonra yapılacak).
- Rozet kazanma (Enes, 16.12): yeni rozet kazanılınca bildirimle birlikte kısa bir kazanma animasyonu ve kısa bir ses olacak.
- Kalite planı: GitHub Actions'ta tsc + testler + Mac/Win/Linux derleme ve Windows/Linux açılış testi (sadece sürüm çıkarken). Kaptanlarla 1-2 haftalık beta ve "Hata bildir" butonu.

## Geliştirme fikirleri (sonra, bekleyen değil)
- Sezon günlüğü / "Wrapped" (Enes, 16.12): Spotify Wrapped gibi, haftalık özetlerden derlenen sezon sonu özeti.

## 4. Sürüm geçmişi (kısa)
| Sürüm | İçerik |
|---|---|
| 0.2.x (24–27.11) | İlk demo (Mac/Windows/Linux) |
| 0.3.0 (27.11) | Discord tarzı sohbet ve hesap ayarları |
| 0.3.2 (01.12) | Ses, TTR, kenar çubuğu, eğitimler, Araç Modu, Votol, Malzeme |
| 0.4.0 (11.12) | Online hazırlığı: Supabase şeması, Storage, presence, çevrimdışı yazma kuyruğu, gerçek sezon kapatma, hesap silme, Excel'den envanter, açılış ekranı, renk kadranı, özel günler, İngilizce |

Kod `online-gecis` dalında (PR #1).

