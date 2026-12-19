# ZETA AI Asistanı Kurulumu

ZETA'nın API anahtarı asla uygulamanın içine konmaz; yalnızca Supabase Edge Function secret olarak saklanır.

## 1. Ücretsiz API Anahtarı Al (3 seçenekten biri)

- **Google Gemini (önerilen — en iyi Türkçe + uzun bağlam):** `aistudio.google.com` → *Get API key*
  - `ZETA_API_URL`: `https://generativelanguage.googleapis.com/v1beta/openai` *(varsayılan)*
  - `ZETA_MODEL`: `gemini-2.5-flash` *(varsayılan)*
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

# İsteğe bağlı — takımın GitHub repolarını da canlı okusun:
# supabase secrets set ZETA_GITHUB_REPOS="ALFA-ETA/alfaeta-app"

# Günlük kişi başı soru limiti (varsayılan 20):
# supabase secrets set ZETA_GUNLUK_LIMIT="20"

supabase functions deploy zeta
```

Bundan sonra uygulamadaki sağ alt **ZETA** çekmecesi ve **Malzeme Listesi > ZETA'ya sor** kutusu otomatik olarak canlı yapay zekaya bağlanır.
