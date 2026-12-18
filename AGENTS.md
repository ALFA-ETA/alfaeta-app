# Ajan talimatları (alfaeta-app)

Bu dosya araçtan bağımsızdır (Claude, Gemini, Codex, Cursor…). `CLAUDE.md` buraya yönlendirir.

## Önce oku
1. [`DURUM.md`](DURUM.md) ve [`docs/GECMIS-OZET.md`](docs/GECMIS-OZET.md): uygulamanın güncel durumu, kararlar, çalışma düzeni.
2. Elektronik reposu (aşağıda): araç, telemetri ve AlfaEta bot işi oradan takip edilir.

Kurallar `DURUM.md`'de: Türkçe yaz, önerilen seçenekle ilerle ve sonra bildir, token az harca. Anahtar, şifre, token repoya ve uygulamaya girmez (Supabase `service_role`, Claude API anahtarı yalnız Edge Function secret'ında).

## Elektronik reposu ve AlfaEta bot (Enes, 18.12.2026)

Araçla ilgili her şeyin tek kaynağı **`ALFA-ETA/alfaeta-elektronik`** reposudur. Uygulama, takım yapay zekâsı (JARVIS) ve araç verisi ekranları oradaki plana göre geliştirilir.

Okunacaklar (`main` dalı):
- `telemetri/alfaeta-bot/ANLATIM.md`: botun amacı, nasıl çalıştığı, bölüm bölüm işler (sade anlatım).
- `telemetri/alfaeta-bot/HEDEF.md`: botun yapması istenenler, JARVIS döngüsü, kural sınırları.
- `telemetri/alfaeta-bot/GEREKSINIMLER.md`: onaylı gereksinimler. **Uygulamanın payı: D1-D5 (Supabase, veri sözleşmesi, anahtarlar, Araç Modu/test geçmişi/arıza günlüğü/sohbet ekranı, roller) ve E1-E8 (takım yapay zekâsı).**
- `telemetri/alfaeta-bot/YOL-HARITASI.md`: aşamalar (uygulama Aşama 2 ve 4'te) ve tasarım ilkeleri.
- `ortak/haberlesme/` (özellikle `lora-telemetri.yaml`) ve `ortak/dtc/dtc.yaml`: telemetri alanları, birimler, arıza kodları. Uygulama bu adları ve birimleri **aynen** kullanır; uydurmaz.
- `AGENTS.md`: elektronik ekibin asistan kuralları; `<bölüm>/DURUM.md`: her bölümün güncel durumu.

Kurallar:
- **Uygulama araca hiçbir şey göndermez.** Telemetri tek yönlüdür (yarış kuralı Böl.3 9.2a: izleme merkezinden araca yalnız ACK). Araç Modu yalnız gösterir; "araç kontrolü" düğmesi yapılmaz.
- Takım yapay zekâsı önerir, PR açabilir; **PR birleştirmez**, araca ya da güvenlik ayarlarına dokunmaz (E5, E6).
- Veri sözleşmesi (Supabase tabloları, alan adları, birimler; GEREKSINIMLER D2) elektronik repoda `ortak/` altında yazılır; uygulamada tablo/alan değiştirirken orayı da güncelleyen PR'ı elektronik repoya aç ya da Enes'e söyle.
- Elektronik reposunda bir şey değiştirmen gerekirse o reponun `AGENTS.md` kurallarına uy (dal + PR, Türkçe, kaynak ya da `DOĞRULANACAK`).
- Proaktif ol: bu planın uygulamaya düşen sıradaki işini kendin öner ve mümkünse kodunu hazır yaz.

Takip: her thread'in başında elektronik reposunda `telemetri/alfaeta-bot/` ve haftalık özet Issue'sunda yeni bir şey var mı bak; varsa uygulamaya etkisini Enes'e kısaca söyle.
