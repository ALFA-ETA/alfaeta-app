// Sitede kayıt yokken görünen hazır yazılar (alfaeta-web src/data/ içindeki Türkçe metinler).
export type SiteKayit = 'site_iletisim' | 'site_sponsor_sayfasi' | 'site_sorular' | 'site_gecmis' | 'site_birimler' | 'site_galeri' | 'site_yarisma'

export const VARSAYILAN_SAYFALAR: Record<SiteKayit, unknown> = {
  "site_iletisim": {
    "eposta": "gtualfaeta@gtu.edu.tr",
    "adres": "Gebze Teknik Üniversitesi, Çayırova Kampüsü, Cumhuriyet Mah. 2254. Sok. No:2, 41400 Gebze / Kocaeli",
    "haritaUrl": "https://maps.google.com/?q=Gebze+Teknik+Universitesi+Cayirova+Kampusu",
    "instagram": "https://instagram.com/gtualfaeta",
    "youtube": "https://youtube.com/@ALFA-ETA",
    "linkedin": "https://www.linkedin.com/company/gtualfaeta/",
    "tiktok": "https://www.tiktok.com/@alfaeta"
  },
  "site_sponsor_sayfasi": {
    "turler": [
      {
        "baslik": "Nakit",
        "aciklama": "Aracın yapımı ve yarış için bütçe desteği."
      },
      {
        "baslik": "Malzeme veya parça",
        "aciklama": "Araçta ve atölyede kullandığımız malzeme ve parçalar."
      },
      {
        "baslik": "Üretim veya hizmet",
        "aciklama": "Tasarladığımız parçaların üretimi, kesim, baskı gibi işler."
      },
      {
        "baslik": "Yazılım",
        "aciklama": "Tasarım ve mühendislik programlarının lisansları."
      },
      {
        "baslik": "Eğitim veya mentorluk",
        "aciklama": "Çalışanlarınızın ekibimize eğitim vermesi ya da yol göstermesi."
      }
    ],
    "nereye": [
      {
        "baslik": "Aracın yapımı",
        "aciklama": "Malzeme, parça ve üretim giderleri."
      },
      {
        "baslik": "Atölye",
        "aciklama": "Aletler, sarf malzemeleri ve iş güvenliği."
      },
      {
        "baslik": "Yarış",
        "aciklama": "Yarış haftasının giderleri."
      }
    ],
    "sunulanlar": [
      {
        "baslik": "Araçta",
        "aciklama": "2026 yarışında destekçilerimizin logoları aracın arka yanlarındaydı. 2026–27 aracının görünümü henüz belli değil."
      },
      {
        "baslik": "Sitede",
        "aciklama": "Adınız veya logonuz ana sayfada ve sponsorlar sayfasında yer alır, sitenize bağlanır."
      },
      {
        "baslik": "Sosyal medyada",
        "aciklama": "Destekçilerimize Instagram hesabımızda teşekkür gönderisi paylaşıyoruz."
      }
    ],
    "paketler": []
  },
  "site_sorular": [],
  "site_gecmis": [
    {
      "yil": "2026",
      "arac": "YANKI",
      "olay": "TEKNOFEST Uluslararası Elektrikli Araç Yarışları'nda Teknik Tasarım Raporu aşamasını geçip finalist olduk."
    },
    {
      "yil": "2025",
      "arac": "TAYKUT",
      "olay": "Gelişme Raporu aşamasını geçtik, Efficiency Challenge'da üçüncü kez finalist olduk ve yarışı 10. sırada tamamladık."
    },
    {
      "yil": "2024",
      "arac": "",
      "olay": "Gelişme Raporu ve Teknik Tasarım Raporu aşamalarını geçtik, Ar‑Ge'ye ağırlık verdik. Shell Eco-marathon'a ilk kez başvurduk."
    },
    {
      "yil": "2023",
      "arac": "ETAFLY",
      "olay": "İlk aracımızın üretimini tamamladık, Efficiency Challenge'a katılıp finalist olduk."
    },
    {
      "yil": "2022",
      "arac": "",
      "olay": "Teknik Tasarım Raporu aşamasını geçip ilk senemizde finalist olduk."
    },
    {
      "yil": "2021",
      "arac": "",
      "olay": "Alfa Eta Elektrikli Araç Takımı kuruldu."
    }
  ],
  "site_birimler": [
    {
      "id": "elektronik",
      "ad": "Elektronik & Gömülü Yazılım",
      "ozet": "Aracın bataryasını, sürüşünü ve pistle haberleşmesini biz kuruyoruz.",
      "aciklama": "Aracın bataryası, kontrol elektroniği, motor sürüşü ve canlı pist telemetrisi.",
      "detayAciklama": "Elektronik & Gömülü Yazılım birimi, aracın tüm enerji depolama, tahrik, güvenlik ve haberleşme altyapısından sorumludur. Devre kartı tasarımı, gömülü yazılım ve canlı pist telemetrisi bu birimde yapılır.",
      "alanlar": [
        "Batarya",
        "Araç Kontrolü",
        "Telemetri"
      ],
      "kart": "/birimler/elektronik-lehim-2026.webp",
      "banner": "/birimler/elektronik-lehim-yakin-2026.webp",
      "altSistemler": [
        {
          "baslik": "Batarya",
          "aciklama": "Batarya paketinin tasarımı, üretimi ve güvenli çalışmasının izlenmesi."
        },
        {
          "baslik": "Araç Kontrolü",
          "aciklama": "Motorların sürülmesi, araç içi haberleşme ve güvenlik sistemleri."
        },
        {
          "baslik": "Canlı Pist Telemetrisi",
          "aciklama": "Araçtan gelen verilerin yarış sırasında pitten canlı izlenmesi."
        }
      ]
    },
    {
      "id": "mekanik",
      "ad": "Mekanik",
      "ozet": "Aracı taşıyan şasiyi, süspansiyonu, direksiyonu ve freni biz yapıyoruz.",
      "aciklama": "Şasi ve rollcage tasarımı, direksiyon ve süspansiyon geometrisi, fren sistemi, kapı mekanizması ve sonlu elemanlar analizleri.",
      "detayAciklama": "Mekanik birimi, aracın yapısal dayanımı, hafifliği ve sürüş dinamiklerini tasarlar. CAD modelleme, sonlu elemanlar analizleri (FEA), CNC/kaynak üretimi ve pist üstü mekanik ayarlar bu birimde yürütülür.",
      "alanlar": [
        "Şasi & Rollcage",
        "Fren & Direksiyon",
        "Süspansiyon & Montaj"
      ],
      "kart": "/birimler/mekanik-kaynak-2026.webp",
      "banner": "/birimler/mekanik-kaynak-2026.webp",
      "altSistemler": [
        {
          "baslik": "Şasi & Rollcage",
          "aciklama": "TEKNOFEST güvenlik kurallarına uygun şasi ve rollcage tasarımı."
        },
        {
          "baslik": "Direksiyon & Süspansiyon",
          "aciklama": "Direksiyon ve süspansiyon bağlantılarının tasarımı ve ayarı."
        },
        {
          "baslik": "Fren & Aktarma",
          "aciklama": "Fren sistemi, motor bağlantıları ve pedal kutusunun tasarımı."
        }
      ]
    },
    {
      "id": "kompozit",
      "ad": "Kompozit",
      "ozet": "Aracın dış kabuğunu biz üretiyoruz.",
      "aciklama": "Aerodinamik dış kabuk tasarımı, kalıp hazırlığı, elyaf laminasyonu, yolcu koltuğu üretimi ve gövde birleştirme.",
      "detayAciklama": "Kompozit birimi, aracın aerodinamik dış kabuğunu ve hafif kompozit parçalarını üretir. CFD analizlerinden kalıp hazırlığına, laminasyondan son yüzey işçiliğine kadar tüm süreçleri yönetir.",
      "alanlar": [
        "Gövde / Kabuk",
        "Kalıp & Laminasyon",
        "Yolcu Koltuğu"
      ],
      "kart": "/birimler/kompozit-iskelet-2026.webp",
      "banner": "/birimler/kompozit-iskelet-2026.webp",
      "altSistemler": [
        {
          "baslik": "Aerodinamik Kabuk & CFD",
          "aciklama": "Dış yüzeyin modellenmesi ve hava akışı simülasyonları."
        },
        {
          "baslik": "Kalıp & Vakum Laminasyon",
          "aciklama": "Kalıp hazırlığı, elyaf katmanlama ve reçine uygulaması."
        },
        {
          "baslik": "Yolcu Koltuğu",
          "aciklama": "Kompozit yolcu koltuğunun tasarımı ve üretimi."
        }
      ]
    },
    {
      "id": "sosyal",
      "ad": "Sosyal Medya & Sponsorluk",
      "ozet": "Takımı sponsorlarla buluşturuyor, yarışları ve atölyeyi anlatıyoruz.",
      "aciklama": "Sponsorluk görüşmeleri, sanayi iş birlikleri, görsel tasarım, yarışma ve atölye içerik üretimi ile kurumsal iletişim.",
      "detayAciklama": "Sosyal Medya & Sponsorluk birimi, takımın sanayi ile köprüsünü kurar ve Alfa Eta markasını temsil eder. Sponsorluk dosyaları, firma görüşmeleri, yarışma belgeselleri ve sosyal medya içerikleri bu birimde üretilir.",
      "alanlar": [
        "Sponsorluk",
        "Tasarım & Medya",
        "Kurumsal İletişim"
      ],
      "kart": "/birimler/sosyal-cekim-2026.webp",
      "banner": "/arac/yanki-arka-2026.webp",
      "altSistemler": [
        {
          "baslik": "Sponsorluk & Sanayi İlişkileri",
          "aciklama": "Malzeme, üretim ve finansal sponsorluk görüşmeleri ile sürdürülebilir iş birlikleri."
        },
        {
          "baslik": "Fotoğraf, Video & Sosyal Medya",
          "aciklama": "Instagram ve YouTube hesaplarımız için atölye, test ve yarışma içerikleri."
        },
        {
          "baslik": "Kurumsal Kimlik & Etkinlik",
          "aciklama": "Araç giydirme, takım formaları, fuar standı ve GTÜ kampüs tanıtım organizasyonları."
        }
      ]
    }
  ],
  "site_galeri": [
    {
      "id": "yanki-sag",
      "resim": "/arac/yanki-sag-2026.webp",
      "aciklama": "YANKI, 2026 yarış haftasında",
      "arac": "YANKI",
      "konu": "yaris"
    },
    {
      "id": "yanki-on",
      "resim": "/arac/yanki-on-2026.webp",
      "aciklama": "YANKI önden, 2026 yarış haftası",
      "arac": "YANKI",
      "konu": "yaris"
    },
    {
      "id": "iskelet",
      "resim": "/galeri/iskelet.webp",
      "aciklama": "YANKI'nin ahşap iskeleti, Temmuz 2026",
      "arac": "YANKI",
      "konu": "atolye"
    },
    {
      "id": "taykut",
      "resim": "/arac/taykut-2025.webp",
      "aciklama": "TAYKUT, 2025 yarışında",
      "arac": "TAYKUT",
      "konu": "yaris"
    },
    {
      "id": "kalip-gece",
      "resim": "/birimler/kompozit-kalip-gece-2026.webp",
      "aciklama": "YANKI'nin kalıbı, Temmuz 2026",
      "arac": "YANKI",
      "konu": "atolye"
    },
    {
      "id": "recine-eldiven",
      "resim": "/galeri/recine-eldiven.webp",
      "aciklama": "Elyafa reçine sürerken, Aralık 2026",
      "arac": "",
      "konu": "atolye"
    },
    {
      "id": "yanki-cekim",
      "resim": "/birimler/sosyal-cekim-2026.webp",
      "aciklama": "YANKI'yi çekerken, 2026 yarış haftası",
      "arac": "YANKI",
      "konu": "yaris"
    },
    {
      "id": "kabuk",
      "resim": "/birimler/kompozit-kabuk-2026.webp",
      "aciklama": "YANKI'nin boyanan kabuğu, Ağustos 2026",
      "arac": "YANKI",
      "konu": "atolye"
    },
    {
      "id": "kalip-atolye",
      "resim": "/galeri/kalip-atolye.webp",
      "aciklama": "Kalıbın ilk elyaf katmanı, Aralık 2026",
      "arac": "",
      "konu": "atolye"
    },
    {
      "id": "yanki-arka",
      "resim": "/galeri/yanki-arka-logolar.webp",
      "aciklama": "YANKI'nin arkasında destekçilerimizin logoları, 2026",
      "arac": "YANKI",
      "konu": "yaris"
    },
    {
      "id": "elyaf",
      "resim": "/birimler/kompozit-elyaf-2026.webp",
      "aciklama": "Elyafı kalıba sererken, Aralık 2026",
      "arac": "",
      "konu": "atolye"
    }
  ],
  "site_yarisma": {
    "baslik": "Elektromobil yarışı nedir?",
    "metin": "TÜBİTAK'ın TEKNOFEST kapsamında düzenlediği Uluslararası Elektrikli Araç Yarışları'nda öğrenci takımları kendi yaptıkları araçlarla yarışır. Elektromobil, yalnızca bataryayla giden araçların kategorisidir. 2026'da takımlar dört aşamadan geçti.",
    "gorsel": "/arac/yanki-yaris-2026.webp",
    "asamalar": [
      {
        "baslik": "Gelişim videosu",
        "aciklama": "Takım, çalışmalarının hangi noktada olduğunu videoyla gösterir."
      },
      {
        "baslik": "Teknik Tasarım Raporu",
        "aciklama": "Takım, aracın tasarımını ayrıntılı bir raporla anlatır."
      },
      {
        "baslik": "Sürüş ve fren testi",
        "aciklama": "Aracın güvenle gidip durabildiği test videolarıyla gösterilir."
      },
      {
        "baslik": "Final",
        "aciklama": "Finalistler TÜBİTAK'ın Gebze yerleşkesindeki pistte üç tur atar. Süre sınırı içinde en hızlı bitiren öne geçer."
      }
    ]
  }
}
