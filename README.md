# Alfa Eta Takım Uygulaması

GTÜ Alfa Eta Elektrikli Araç Takımı'nın takım uygulaması (Tauri 2 + React 19 + TypeScript + Vite).

Şu anki sürüm **0.3.2 demo**: veriler cihazda (localStorage) örnek verilerle tutulur. Online sürüm (Supabase, davet kodu + okul maili ile giriş) bu repoda geliştirilecek.

## Çalıştırma

```bash
npm install
npm run dev            # tarayıcıda
npx tauri dev          # masaüstü penceresinde (Rust gerekli)
npx tauri build        # kurulum dosyası
```

## Kurallar

- Anahtar, şifre, token repoya konmaz. `.env` dosyaları git'e girmez.
- Supabase `service_role` ve Claude API anahtarı asla uygulamada olmaz (sadece Edge Function secret).
