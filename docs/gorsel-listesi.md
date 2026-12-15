# Alfa Eta uygulaması: Antigravity ile yenilenecek görseller

Hazırlayan: Claude, 11.12.2026. Her satır: dosya adı (aynen bu adla kaydet), ölçü, nerede görünüyor, Antigravity'ye verilecek komut.
Üretince hepsini bir klasöre koy (ör. AlfaEta/antigravity-gorseller/) ve bana söyle; ben küçültüp `public/` içine yerleştirir, demoyu güncellerim.

## Ortak stil (her komutun sonuna ekle)
> Style: clean modern product illustration, soft studio lighting, subtle grain, vivid but not neon colors, no text, no letters, no logos, no watermark. Consistent series look. Electric single-seat race car team (university, TEKNOFEST efficiency challenge), Turkish team "Alfa Eta".

Referans olarak şunları ekle: `yanki.png` ve `yanki-ust.png` (takımın aracı YANKI), `logo.png` (amblem). Araç her görselde YANKI'ya benzemeli.

## 1. Profil kartı bannerları (Ekip ağacı ve profil kartı üst şeridi)
Ölçü: 1024 x 576 (16:9), sol üst köşede avatar duracağı için orası sade kalsın.

| Dosya | Renk | Komut |
|---|---|---|
| bannerlar/kaptan.webp | takım kırmızısı #E0313B | Wide banner, the team's electric race car YANKI on a pit lane at dusk, red accent lighting, checkered flag motif softly blurred, captain's armband subtly on a helmet on the car. Left third calm and dark for an avatar. |
| bannerlar/elektronik.webp | yeşil #2E9E5B | Wide banner, close-up of a battery pack with BMS circuit board, glowing green traces, oscilloscope wave in background, car silhouette blurred behind. Left third calm. |
| bannerlar/mekanik.webp | mavi #3E7BE0 | Wide banner, steel chassis and roll cage of the race car on a workshop stand, blue light, wrenches and a disc brake on a bench. Left third calm. |
| bannerlar/kompozit.webp | turuncu #E0782E | Wide banner, carbon fiber body shell and mould in a composite workshop, orange warm light, fiber weave texture close-up. Left third calm. |
| bannerlar/sosyal.webp | mor #B54AC4 | Wide banner, camera on a gimbal filming the race car, purple stage lights, phone screen glow. Left third calm. |

## 2. Açılış ekranı (yükleme ve güncelleme taraması)
| Dosya | Ölçü | Komut |
|---|---|---|
| acilis/pist.webp | 1600 x 500, yatay tekrar edebilir | Side view race track asphalt strip with red-white curbs, seamless horizontally tileable, night, soft headlight glow. No car. |
| acilis/yanki-yan.png | 1200 x 500, ŞEFFAF arka plan | Exact side profile of the YANKI electric race car, transparent background, wheels clearly circular (they will be rotated in animation), no shadow. |
| acilis/arka.webp | 1600 x 1000 | Dark garage interior background, out of focus, team red accent light strips, tool wall. Very calm, will sit behind UI. |

## 3. Araç Modu (telemetri)
| Dosya | Ölçü | Komut |
|---|---|---|
| arac/yanki-ust.png | 2200 x 1300, şeffaf | Top-down orthographic view of YANKI with body shell semi-transparent so battery pack, two motors, controllers, seat and steering are visible, clean technical illustration, transparent background. |
| arac/atolye.webp | 1600 x 1000 | Car on workshop stand, panels removed, laptop with charts nearby, calm, used as "not ready / in workshop" screen. |

## 4. Özel günler (Bugün sayfasındaki şerit ve logo rozeti)
Ölçü: 1600 x 300 şerit görseli; yazı uygulamadan basılır, görselde yazı OLMASIN.

| Dosya | Komut |
|---|---|
| ozel/29ekim.webp | Turkish flags waving over a race track grandstand, red and white, celebratory, Republic Day mood. |
| ozel/23nisan.webp | Children drawings style kites and small flags around the race car, joyful, red-white. |
| ozel/19mayis.webp | Youth and sports, runners and the race car at sunrise, Turkish flag colors. |
| ozel/30agustos.webp | Victory mood, laurel motif and Turkish flag, dignified. |
| ozel/10kasim.webp | Black and white, dignified mourning mood, empty grandstand at dusk, single Turkish flag at half mast, very respectful, no people's faces. |
| ozel/ramazan.webp | Ramadan feast mood, crescent and star, lanterns, deep green and gold, calm and warm. |
| ozel/kurban.webp | Eid al-Adha feast mood, crescent and star, deep green and gold, family gathering silhouettes far away, calm. (Hayvan gösterme.) |
| ozel/dogumgunu.webp (1024 x 376) | Birthday banner, confetti and balloons in team red, small race car toy, no text. |

## 5. Giriş ekranı ve kapak
| Dosya | Ölçü | Komut |
|---|---|---|
| giris.webp | 860 x 1200 dikey | Vertical hero image of YANKI on track at blue hour, motion blur, team red light accents, top area calm. |
| banner.jpg | 1800 x 420 | Team cover, wide panoramic YANKI with team members silhouettes around it in the pit, no faces. |

## 6. Takım emojileri (128 x 128, şeffaf, sticker stili)
| Dosya | Komut |
|---|---|
| emoji/kaynak_patladi.webp | Cute sticker of a burnt resistor with smoke puff, team red outline. |
| emoji/lehim_kokusu.webp | Sticker of a soldering iron with wavy smoke, happy. |
| emoji/anahtar_kimde.webp | Sticker of a wrench with a question mark. |
| emoji/pilot_hazir.webp | Sticker of a racing helmet giving thumbs up. |

## Not
- Logo ve uygulama ikonu (amblem) DEĞİŞMEZ.
- Animasyonlar (açılıştaki araç, hız çizgileri, batarya şarjı) kodda; yeni görseller gelince onlara bağlarım.

## Durum (15.12.2026)
- 52 görsel `public/` içine yerleştirildi ve bağlandı: bannerlar, emoji, giriş, kapak, doğum günü, özel gün şeritleri (`ozel/`), açılış (arka plan, pist, yandan YANKI), Araç Modu atölye görseli (`arac/atolye.webp`).
- Rozetler 256 px webp olarak `public/rozetler/` içinde; rozet sistemi ayrı işte bağlanacak. `arac/yanki-ust.webp` Pit Duvarı/telemetri için hazır, henüz bağlı değil.
- Eksik: `ozel/kurban.webp`. Gelene kadar Kurban Bayramı'nda Ramazan görseli kullanılıyor; dosya gelince `public/ozel/kurban.webp` olarak ekleyip `src/ozelGun.tsx`'te `resim: 'kurban'` yapmak yeterli.
