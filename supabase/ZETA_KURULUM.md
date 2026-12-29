# ZETA AI Asistanı Kurulumu

ZETA'nın API anahtarı asla uygulamanın içine konmaz; yalnızca Supabase Edge Function secret olarak saklanır.

## 1. Ücretsiz API Anahtarı Al (3 seçenekten biri)

- **Google Gemini (önerilen — en iyi Türkçe + uzun bağlam):** `aistudio.google.com` → *Get API key*
  - `ZETA_API_URL`: `https://generativelanguage.googleapis.com/v1beta/openai` *(varsayılan)*
  - `ZETA_MODEL`: `gemini-3.5-flash-lite` *(varsayılan)*
- **NVIDIA NIM (kredi kartısız, ~40 istek/dk):** `build.nvidia.com` → *Get API Key*
  - `ZETA_API_URL`: `https://integrate.api.nvidia.com/v1`
  - `ZETA_MODEL`: `meta/llama-3.3-70b-instruct`
- **Groq (en hızlı yanıt):** `console.groq.com` → *API Keys*
  - `ZETA_API_URL`: `https://api.groq.com/openai/v1`
  - `ZETA_MODEL`: `llama-3.3-70b-versatile`

## 2. Supabase'e Secret Ekle ve Yayınla

```bash
supabase secrets set ZETA_API_KEY="ANAHTARIN"

# İsteğe bağlı — yedek sağlayıcı (birincil 429/limit yerse otomatik devreye girer):
# supabase secrets set ZETA_YEDEK_API_KEY="NVIDIA_VEYA_GROQ_ANAHTARI" ZETA_YEDEK_API_URL="https://integrate.api.nvidia.com/v1" ZETA_YEDEK_MODEL="meta/llama-3.3-70b-instruct"

# İsteğe bağlı — Elektronik Proje (GitHub) modu (ALFA-ETA/alfaeta-elektronik canlı okuma + korumalı DURUM.md PR):
# Fine-Grained PAT yetkileri: yalnızca ALFA-ETA/alfaeta-elektronik reposu, Contents (Read & Write) + Pull Requests (Read & Write).
# supabase secrets set ZETA_GITHUB_TOKEN="github_pat_..." ZETA_ELEKTRONIK_REPO="ALFA-ETA/alfaeta-elektronik"

# Günlük ve dakikalık kişi başı soru limiti (varsayılan: 20/gün, 4/dk):
# supabase secrets set ZETA_GUNLUK_LIMIT="20" ZETA_DAKIKA_LIMIT="4"

# Kişi başı günlük fotoğraf limiti (varsayılan: 5):
# supabase secrets set ZETA_FOTO_LIMIT="5"

supabase db push                # 0021: fotoğraf sınırı ve 👍/👎 tablosu
supabase functions deploy zeta  # index.ts, gizlilik.ts ve kurallar.ts birlikte gider
```

- Modeller `index.ts` içindeki `SEVIYE_HAVUZU` listesinde. Google bir modeli kaldırırsa sıradaki kullanılır; liste yılda birkaç kez güncellenmeli.
- Google'ın ücretsiz katmanında yazılanlar eğitimde kullanılabilir. Bu yüzden üye adları `Üye-5` gibi kodlarla, telefon ve e-postalar gizlenerek gönderilir (`gizlilik.ts`); cevapta geri çevrilir. Fotoğrafın içi gizlenemez.

Bundan sonra uygulamadaki sağ alt **ZETA** çekmecesi ve **Malzeme Listesi > ZETA'ya sor** kutusu otomatik olarak canlı yapay zekaya bağlanır.

## 3. TEKNOFEST Otomatik Kural Takibi (İsteğe Bağlı)

Resmi TEKNOFEST sayfasını (`teknofest.org/tr/yarismalar/uluslararasi-elektrikli-arac-yarislari/`) günlük tarar, yeni sezon veya revizyon yakalandığında:
- Eski ve yeni kitapçıkları Gemini (`ZETA_API_KEY`) ile karşılaştırır,
- **Genel Sohbet** kanalına **"YENİ KURALLAR"** kartı ve *"Geçen seneye göre neler değişti?"* karşılaştırma butonu gönderir,
- `ZETA_GITHUB_TOKEN` tanımlıysa `ALFA-ETA/alfaeta-elektronik` reposunda taslak PR açar.

```bash
# 1. Migration'ı uygula (0010_teknofest_kurallar.sql)
supabase db push

# 2. Cron güvenlik anahtarı belirle (rastgele uzun bir metin)
supabase secrets set TEKNOFEST_TAKIP_SECRET="RASTGELE_GIZLI_ANAHTAR"

# 3. Takip fonksiyonunu yayınla
supabase functions deploy teknofest-kural-takip --no-verify-jwt
```

Ardından GitHub'da `ALFA-ETA/alfaeta-app` → **Settings → Secrets and variables → Actions** altına iki secret ekle:
- `SUPABASE_URL`: `https://<proje-ref>.supabase.co`
- `TEKNOFEST_TAKIP_SECRET`: yukarıda belirlediğin aynı değer

Yeni kitapçık yoksa çalışma, `metin_ozeti` boş olan kitapçıkların özetini doldurur (çağrı başına en çok 3). ZETA kural sorularını bu özetlerden cevaplar.

İlk çalıştırmayı **Actions → TEKNOFEST Kural Takip → Run workflow** ile yapabilirsin (ilk çalıştırma mevcut 2026 kitapçıklarını temel referans olarak kaydeder, sohbete gereksiz mesaj atmaz; sonraki her güncellemede otomatik duyuru ve karşılaştırma üretir).
