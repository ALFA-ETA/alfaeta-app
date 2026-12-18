# Alfa Eta uygulaması: durum ve yapılacaklar (15.12.2026)


Geçmiş kararlar, tasarım kuralları ve bekleyen düzeltmeler: `docs/GECMIS-OZET.md` (önce onu da oku).
Yeni Claude projesi bu dosyadan devam eder. Kurallar: Türkçe yaz, soru sormadan önerilen seçenekle ilerle ve sonra bildir, token az harca (alt ajan yok; uzun kod yazımı Codex, görseller Antigravity/Gemini).

## ZETA ve elektronik repo (Enes, 18.12.2026)
- Takım yapay zekâsı ve araç izleme sistemi **ZETA**'nın planı `ALFA-ETA/alfaeta-elektronik` reposunda, `telemetri/alfaeta-bot/` (ANLATIM, HEDEF, GEREKSINIMLER, YOL-HARITASI). Uygulamanın payı GEREKSINIMLER D1-D5 ve E1-E8. Ayrıntı ve kurallar: `AGENTS.md`.
- Uygulama araca komut göndermez (telemetri tek yön).

## Kod
- Asıl repo: ALFA-ETA/alfaeta-app. En güncel kod `online-gecis` dalında (PR #1, ana dala alınacak; Enes onayladı 15.12).
- Tauri 2 + React 19 + TS + Vite. Typecheck: `npx tsc --noEmit -p tsconfig.app.json`.
- Online mod `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` ile açılır; yoksa demo (localStorage).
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

## Görseller (Antigravity / Gemini)
- Uygulamanın görselleri (arayüz, garaj ve açılış animasyonu, telemetri, özel günler, takım kaptanı/birim kartları ve bannerlar, rozetler) Mac'te Antigravity'de Gemini "neon 4" modeliyle yeniden üretiliyor (Enes 11.12). Claude görsel çizmez; Antigravity'ye yaptırır.
- Prompt ve dosya adı listesi: `docs/gorsel-listesi.md`. Çıktılar Mac'te `AlfaEta/Alfa Eta Demo/antigravity-gorseller/` içinde (15.12: 52 dosya hazır, sadece Kurban Bayramı kaldı). Antigravity'nin görsel kotası günde yaklaşık 9-10 görsel; 18.30 civarı yenilenir.
- Araç görselleri gerçek YANKI'ya birebir benzemeli: referans fotoğraflar `antigravity-gorseller/referans/` içinde (takım dosyalarındaki gerçek fotoğraf + TTR çizimleri).
- Kalan iş: görselleri kalite kontrolünden geçir, kırp, `public/` altına koy (bannerlar, acilis, arac, ozel, giris, emoji, rozetler) ve kodda bağla. Beğenilmeyen görsel Antigravity'de yeniden üretilir.

## Rozetler
- Discord rozetlerinden fikir alınmış ama özgün bir sistem: kademeli rozetler (bronz, gümüş, altın, elmas) rapor, görev, katılım, test, envanter ve kıdem için; tekil rozetler: kurucu, yarış, gece kuşu, ilk rapor, sohbet. Adlar yarış/atölye temalı ve özgün olacak.
- Profil kartında rozet satırı; "Rozetlerin" penceresi: solda ızgara, sağda bir sonraki kademeye ilerleme ve kademe merdiveni, kilitli rozetler soluk. Görseller `antigravity-gorseller/rozetler/`.

## Çalışma düzeni (token tasarrufu)
Her iş ayrı ve kısa bir thread'de yürüsün; her thread işe başlarken bu dosyayı ve `docs/GECMIS-OZET.md`'yi okusun. Önerilen thread'ler:
1. Supabase kurulumunu bitir (0002/0003, Auth, şablon, SMTP, giriş testi, eski Mumbai projesini sil).
2. GitHub: PR #1'i ana dala al, Actions ile Mac/Windows/Linux derleme ve Windows/Linux açılış testi, `alfaeta-indir` sürümleri.
3. Görselleri Antigravity'den al ve uygulamaya yerleştir.
4. Rozet sistemi.
5. Pit Duvarı arayüzü.
6. Enes'in düzeltme listesi (Windows/Linux sorunları dahil).
