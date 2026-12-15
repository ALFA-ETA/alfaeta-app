# Alfa Eta uygulaması: durum ve yapılacaklar (15.12.2026)

Yeni Claude projesi bu dosyadan devam eder. Kurallar: Türkçe yaz, soru sormadan önerilen seçenekle ilerle ve sonra bildir, token az harca (alt ajan yok; uzun kod yazımı Codex, görseller Antigravity/Gemini).

## Kod
- Asıl repo: ALFA-ETA/alfaeta-app. En güncel kod `online-gecis` dalında (PR #1, ana dala alınacak; Enes onayladı 15.12).
- Tauri 2 + React 19 + TS + Vite. Typecheck: `npx tsc --noEmit -p tsconfig.app.json`.
- Online mod `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` ile açılır; yoksa demo (localStorage). Sürüm derlemesi bu değerleri repodaki `.env.production` dosyasından alır (yeni proje, publishable anahtar). Yerel `npm run dev` demo kalır; online denemek için `.env.local`.
- `alfaeta_app_install` reposu yanlışlıkla herkese açık açıldı: gizli yapılacak, sonra kapatılacak. Kurulum dosyaları için kodsuz, herkese açık `alfaeta-indir` reposu açılacak (Enes açar).

## Supabase
- YENİ proje: `alfaeta`, Frankfurt (eu-central-1), ref `xwzgjxmwvwnkknxrhidz` (15.12.2026).
  - 0001_sema UYGULANDI. 0002_depo ve 0003_sunucu_isleri BEKLİYOR (Supabase bağlayıcısı onay istedi; onayla tekrar uygula).
- ESKİ proje `ALFAETAGH's Project` (Mumbai, ref qwietswgpuppsddjanxh): deneme kayıtları var (Yusuf ve Cengiz 12.12'de katıldı, giriş başarılı). Yeni proje çalışınca silinecek.
- Kalan: Auth ayarları (Confirm email, OTP 6 hane, 600 sn, şifre en az 8), kod şablonu `supabase/templates/kod.html`, SMTP (takım Gmail sahibi uygulama şifresini girer), sonra `ilk_kaptan_daveti` ile davetler. Ayrıntı: `supabase/KURULUM.md`.
- service_role / secret anahtarları ASLA repoya ya da uygulamaya girmez.

## Sıradaki işler (Enes 15.12 onayladı)
1. PR #1'i ana dala al; GitHub Actions ile Mac/Windows/Linux derleme + Windows/Linux açılış testi (sadece sürümde).
2. Uygulamayı yeni Supabase'e bağla; önce Enes'in mailiyle uçtan uca giriş testi, sonra kaptanlara yeni davet.
3. Yeni görseller (Mac: `AlfaEta/Alfa Eta Demo/antigravity-gorseller/`, 52 hazır, Kurban Bayramı eksik), rozet sistemi, "Pit Duvarı" arayüzü (3 mod: Atölye/Pist/Yönetim, sürüklenebilir paneller; araştırma `Alfa Eta Demo/arayuz-arastirma.md`).
4. Enes'in düzeltme listesi; Mac'te çalışıp Windows/Linux'ta bozulanlar (liste Enes'ten gelecek).

## Mac
- Klasör: `~/Desktop/Enes Araz/AlfaEta`. Kurulu uygulama: `~/Applications/Alfa Eta.app` (0.4.0). Eski kopyalar 15.12'de Çöp Sepeti'ne taşındı.
