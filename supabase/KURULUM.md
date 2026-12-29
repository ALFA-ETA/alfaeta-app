# Online sürüm: Supabase kurulumu (Enes için)

Takım maili sahibi projeyi açıp seni **Administrator** olarak ekledikten sonra bunları kendi hesabınla yaparsın. Toplam ~15 dakika.

## 1. Şemayı kur
1. supabase.com > `alfaeta` projesi > sol menü **SQL Editor** > **New query**.
2. Bu repodaki `supabase/migrations/0001_sema.sql` dosyasının tamamını yapıştır, **Run**. "Success. No rows returned" görmelisin.
3. Önce **Database > Extensions** sayfasında `pg_cron` eklentisini aç (hesap silme gece işi için).
4. Aynı şekilde sırayla `0002_depo.sql` (dosya deposu: özel `dosyalar` kovası ve kuralları) ve `0003_sunucu_isleri.sql` (14 günü dolan hesapları her gece 03.00'te silen iş, hesabı geri açma) dosyalarını yapıştırıp **Run**.
5. Kontrol: **Storage** sayfasında `dosyalar` kovası "Private" görünmeli; **Integrations > Cron** (ya da SQL Editor'de `select * from cron.job`) altında `alfaeta-hesap-sil` işi görünmeli.

## 2. Giriş ayarları
**Authentication > Sign In / Providers > Email**
- **Enable Email provider:** açık
- **Confirm email:** açık
- **Minimum password length:** 8
- **Email OTP Length:** 6, **Email OTP Expiration:** 600 (10 dk)

**Authentication > Emails > Templates**: uygulama maile link değil **6 haneli kod** gönderir. Şu iki şablonu değiştir:
- **Confirm signup** ve **Magic Link**
  - Subject: `Alfa Eta doğrulama kodun`
  - Body: bu repodaki `supabase/templates/kod.html` içeriğinin tamamı (içinde `{{ .Token }}` olmalı)
  - **Save**

## 3. Mail gönderimi (SMTP): takım maili sahibi yapar
Supabase'in kendi mail servisi saatte sadece birkaç mail gönderir, takım için yetmez. Takım Gmail'inden gönderilir:
1. Takım Gmail'inde 2 adımlı doğrulama açık olmalı. https://myaccount.google.com/apppasswords > ad: `Supabase` > **Oluştur**. 16 haneli uygulama şifresi çıkar (kimseye gönderme).
2. Supabase > **Authentication > Emails > SMTP Settings** > **Enable Custom SMTP**:
   - Sender email: takım Gmail adresi, Sender name: `Alfa Eta`
   - Host: `smtp.gmail.com`, Port: `465`
   - Username: takım Gmail adresi, Password: 16 haneli uygulama şifresi
   - **Save**
3. **Authentication > Rate Limits** > "Rate limit for sending emails": 30/saat yap.

## 4. Takım kaptanına ilk davet kodu
SQL Editor'de (kendi okul mailiyle değiştir):
```sql
select ilk_kaptan_daveti('ad.soyad@gtu.edu.tr', 'Ad Soyad');
```
Çıkan `AE-XXXX-XXXX` kodunu Yusuf'a ilet. Yusuf uygulamada **Takıma katıl** > okul maili > maile gelen kod > davet kodu > şifre adımlarıyla girer, kurulum sihirbazı açılır. Birim kaptanlarını orada davet eder, onlar da kendi birimlerini.

## 5. Uygulamayı projeye bağla
**Project Settings > API Keys** (ya da **Data API**):
- **Project URL** (`https://xxxx.supabase.co`)
- **anon / publishable** anahtarı

Bu ikisini Claude'a gönder (ikisi de uygulamanın içinde duran açık bilgilerdir). **service_role / secret** anahtarını ve veritabanı şifresini ASLA gönderme.

## 6. Azure deposu (büyük dosyalar)
Arşiv, rapor ve TTR dosyaları ile 5 MB üstü sohbet ve test ekleri Azure Blob'da durur, geri kalanı Supabase'de. Dosya başı sınır 500 MB, toplam 350 GB (`0027_azure_depo.sql`).
1. Azure for Students aboneliğinde bir Storage account aç (Standard, LRS, Hot), içinde **private** `dosyalar` container'ı oluştur. "Allow Blob anonymous access" kapalı kalsın.
2. Storage account > Resource sharing (CORS) > Blob service:
   - Origins: `tauri://localhost,http://tauri.localhost,https://alfaeta-app.gtualfaeta.workers.dev,http://localhost:5173`
   - Methods: GET, HEAD, PUT, OPTIONS. Allowed headers: `content-type,x-ms-blob-type`. Exposed headers: `x-ms-error-code`. Max age: 3600
3. Cost Management > Budgets: %50 ve %80 uyarısı.
4. Supabase > Edge Functions > Secrets: `AZ_HESAP` (storage account adı) ve `AZ_ANAHTAR` (Access keys > key1). Anahtar başka hiçbir yere yazılmaz.
5. Sırayla: `0027_azure_depo.sql`, `dosya-temizle` (verify_jwt kapalı), `az-imza` (verify_jwt açık).
6. Aynı PR'da: `.env.production` içinde `VITE_AZURE=1`, `src/gizlilik.tsx` metnine Microsoft Azure ve sunucu bölgesi (Türkçe ve İngilizce), `AYDINLATMA_SURUM` bir artar. Eski sürüm `az:` dosyalarını açamaz: web ve masaüstü birlikte yayınlanır.

## Güvenlik notları
- Her tabloda satır düzeyi güvenlik (RLS) açık. Kimse görmemesi gereken veriyi okuyamaz, uygulama değiştirilse bile.
- Silme yok: uygulamada silinen her şey `arsiv = true` olarak saklanır.
- AlfaEta bot tablolarına (oturumlar, telemetri_ozet, ariza_olaylari, dtc_sozlugu) üyeler sadece okur; yazma yalnız sunucu tarafından (Edge Function) yapılacak.
