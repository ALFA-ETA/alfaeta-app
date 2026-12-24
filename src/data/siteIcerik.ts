// Sitede kayıt yokken görünen hazır içerik (alfaeta-web src/data/hero.ts ve araclar.ts ile aynı).
export interface SiteSlayt { id: string; gorsel: string; etiket: string; baslik: string; altBaslik: string }
export interface SiteArac { id: string; ad: string; yil: string; kategori: string; durum: string; ozet: string; gorsel?: string }

export const VARSAYILAN_SLAYTLAR: SiteSlayt[] = [
  {"id":"ana","gorsel":"/takim/rampa-2026.webp","etiket":"Gebze Teknik Üniversitesi","baslik":"Elektrikli yarış aracımızı kendimiz üretiyoruz.","altBaslik":"GTÜ Alfa Eta, Gebze Teknik Üniversitesi'nin elektrikli araç takımı."},
  {"id":"yanki","gorsel":"/arac/yanki-yaris-2026.webp","etiket":"Güncel araç","baslik":"YANKI yeni sezona hazırlanıyor.","altBaslik":"Geliştirilmiş batarya, motor sürücüsü ve telemetriyle."},
  {"id":"taykut","gorsel":"/arac/taykut-2025.webp","etiket":"2025 finalisti","baslik":"TAYKUT ile finalde 10. olduk.","altBaslik":"İkinci aracımızla TEKNOFEST Elektromobil'de yarıştık."},
  {"id":"etafly","gorsel":"/arac/etafly-2023.webp","etiket":"2023 finalisti","baslik":"Her şey ETAFLY ile başladı.","altBaslik":"Takımın ilk aracı, 2023'te ilk kez yarıştı."},
  {"id":"birimler","gorsel":"/birimler/kompozit-iskelet-2026.webp","etiket":"Birimler","baslik":"Kabuktan bataryaya, dört birim.","altBaslik":"Elektronik, mekanik, kompozit ve sosyal medya aynı aracın üstünde çalışıyor."},
]

export const VARSAYILAN_ARACLAR: SiteArac[] = [
  {"id":"yanki","ad":"YANKI","yil":"2025 – 2027","kategori":"Güncel Elektromobil Aracımız","durum":"Aktif Yarışma Aracı","ozet":"Alfa Eta'nın en yeni elektrikli aracı YANKI, 2026'da Gebze yarış haftasında piste çıktı ve TEKNOFEST finalisti oldu. Yeni sezonda da geliştirilmiş batarya, motor sürücüsü ve telemetri altyapısıyla yarışmaya devam ediyor."},
  {"id":"taykut","ad":"TAYKUT","yil":"2024 – 2025","kategori":"İkinci Nesil Elektromobil","durum":"2025 Finalisti","ozet":"ETAFLY'dan sonra yaptığımız ikinci araç TAYKUT, 2025'te TEKNOFEST Elektromobil finalinde 10. oldu."},
  {"id":"etafly","ad":"ETAFLY","yil":"2022 – 2023","kategori":"İlk Elektromobil Aracımız","durum":"2023 Finalisti","ozet":"Takımın ilk aracı ETAFLY, 2022–23 sezonunda tamamlandı ve TÜBİTAK Efficiency Challenge'da Elektromobil finalisti oldu."},
]
