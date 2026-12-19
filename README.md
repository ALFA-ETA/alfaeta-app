# Alfa Eta Takım Uygulaması

GTÜ Alfa Eta Elektrikli Araç Takımı'nın takım uygulaması (Tauri 2 + React 19 + TypeScript + Vite).

Uygulamayı devralıyorsan önce [docs/DEVIR.md](docs/DEVIR.md) dosyasını oku. Yapay zeka asistanları için rehber: [AGENTS.md](AGENTS.md).

İki modda çalışır:
- **Demo** (varsayılan): veriler cihazda (localStorage), örnek verilerle.
- **Online**: `.env` içinde `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` varsa açılır. Giriş okul maili + maile gelen kod + kişiye özel davet kodu + şifre. Veriler Supabase'te, sohbet gerçek zamanlı. Kurulum: [supabase/KURULUM.md](supabase/KURULUM.md).

Online katman `src/online.ts`: sayfalar aynı kalır; açılışta tablolar okunur, her değişiklikte sadece değişen kayıtlar yazılır, başkalarının değişiklikleri gerçek zamanlı gelir. Yetkiler veritabanında (RLS, `supabase/migrations/0001_sema.sql`).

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

## Code Signing Policy

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

- **Maintainers & Approvers:** Repository administrators of `ALFA-ETA/alfaeta-app` (GTÜ Alfa Eta Electric Vehicle Racing Team).
- **Build & Signing:** All release binaries are built exclusively on GitHub-hosted runners via `.github/workflows/derleme.yml` from tagged commits on `main`.
- **Privacy & Security:** This application does not collect third-party telemetry or transfer user data to any external service outside the team's own Supabase project.

## Lisans / License

Bu proje [MIT Lisansı](LICENSE) ile lisanslanmıştır.
