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
select ilk_kaptan_daveti('yusuf.turhan@gtu.edu.tr', 'Yusuf Turhan');
```
Çıkan `AE-XXXX-XXXX` kodunu Yusuf'a ilet. Yusuf uygulamada **Takıma katıl** > okul maili > maile gelen kod > davet kodu > şifre adımlarıyla girer, kurulum sihirbazı açılır. Birim kaptanlarını orada davet eder, onlar da kendi birimlerini.

## 5. Uygulamayı projeye bağla
**Project Settings > API Keys** (ya da **Data API**):
- **Project URL** (`https://xxxx.supabase.co`)
- **anon / publishable** anahtarı

Bu ikisini Claude'a gönder (ikisi de uygulamanın içinde duran açık bilgilerdir). **service_role / secret** anahtarını ve veritabanı şifresini ASLA gönderme.

## Güvenlik notları
- Her tabloda satır düzeyi güvenlik (RLS) açık. Kimse görmemesi gereken veriyi okuyamaz, uygulama değiştirilse bile.
- Silme yok: uygulamada silinen her şey `arsiv = true` olarak saklanır.
- ZETA (eski adı AlfaEta bot) tablolarına (oturumlar, telemetri_ozet, ariza_olaylari, dtc_sozlugu) üyeler sadece okur; yazma yalnız sunucu tarafından (Edge Function) yapılacak.
