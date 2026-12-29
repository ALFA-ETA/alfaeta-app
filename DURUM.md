# Alfa Eta uygulaması: durum ve yapılacaklar (15.12.2026)


Geçmiş kararlar, tasarım kuralları ve bekleyen düzeltmeler: `docs/GECMIS-OZET.md` (önce onu da oku).
Yeni Claude projesi bu dosyadan devam eder. Kurallar: Türkçe yaz, soru sormadan önerilen seçenekle ilerle ve sonra bildir, token az harca (alt ajan yok; uzun kod yazımı Codex, görseller Antigravity/Gemini).

## Kod
- Asıl repo: ALFA-ETA/alfaeta-app. En güncel kod `online-gecis` dalında (PR #1, ana dala alınacak; Enes onayladı 15.12).
- Tauri 2 + React 19 + TS + Vite. Typecheck: `npx tsc --noEmit -p tsconfig.app.json`.
- 23.12.2026 (sponsor sistemi, Enes istedi, Claude yazdı; HENÜZ YAYINDA DEĞİL, v0.7.0'a girmez, Enes önce kaptanla konuşacak):
  - Menüde Sponsorlar (`src/pages/Sponsorlar.tsx`, kurallar `src/sponsor.ts`): her birimin kendi aday listesi, ekiplerin Excel'indeki sütunlarla (firma, destek türü, yetkili, ekleyen, iletişime geçen, iletişim, tarih, talep, not). Herkes bütün listeleri görür (aynı firma iki kez eklenemez), üye yalnız kendi birimininkine ekler ve maili kendisi yazar; ZETA yanında soru sorar, düzeltme ve konu önerir (`src/ZetaMail.tsx`, sunucuda `functions/zeta/mail.ts`), öneri "Uygula" denmeden metne girmez. Mailleri yalnız kaptanlar onaylar. Sosyal medya ekibi sponsor işinde değil (Enes, 23.12): listesi yok, birim adı "Sosyal Medya" oldu, "Sponsorluk" alanı kalktı. Bir hafta cevap gelmezse bir hatırlatma; firmaya en çok iki mail.
  - Gönderim: uygulama mail göndermez, okul hesabının Outlook penceresini dolu açar; gönderen kişi "Gönderdim" der. Kendiliğinden gönderim için GTÜ Bilgi İşlem'in Microsoft uygulama izni gerekir.
  - Cevaplar: kaptan "Cevap geldi" ile firmanın cevabını ekler, iletişime geçen üyeye bildirim gider, üye yanıtı ZETA yardımıyla yazar, kaptan aynı yazışmada gönderir (`src/SponsorYanit.tsx`). Yazışma ayrı tabloda (`sponsor_yazilari`), yalnız kaptanlar ve o üye okur; iki mail sınırına girmez. Cevapların kendiliğinden düşmesi için plan: okul kutusundan konu koduna göre takımın Gmail'ine iletme + Gmail betiği; okulun iletmeye izni önce denenecek.
  - ZETA'nın eksik kontrolü (23.12): bir birimin gerçek maili örnek alındı. Firmaya özel neden, somut istek (ürün, miktar, kullanım), karşılık ve sonda tek soru aranır; bilgi kayıtta varsa öneri, yoksa soru olur. Aynı eksiklerin çoğunu `mailDenetle` ZETA'sız da gösterir. Takımın başarıları ZETA'ya bilerek verilmiyor: geçmiş kaynaklarda tutarsız, kaptan doğrulayınca `zetaMailBilgi`'ye eklenir.
  - Kalıplar (Enes, 23.12: "sadece değiştirilecek yerler kalsın"): "Mail yaz" birimin hazır metniyle açılır (`src/sponsorKalip.ts`), hatırlatma ve cevaba yanıt da öyle. Firma, yetkili, gönderen kayıttan dolar; üye yalnız ne istediğimizi, araçta nerede kullanılacağını ve neden bu firma olduğunu yazar. Boş alanla ya da başka firmada kullanılmış nedenle onaya gitmez. Kaptanlar kalıbı Sponsorlar > Kalıplar'dan değiştirir (`tekil` tablosunda `sponsorKaliplari`).
  - Uygulamadan gönderim (Enes, 23.12), KURULMADI: kaptan "Onayla ve gönder" deyince mail sıraya girer (`sponsor_gonderimleri`, `0026_sponsor_gonderim.sql`), takımın AYRI bir sponsor Gmail'indeki Apps Script (`src/sponsorBetik.ts`) beş dakikada bir alıp gönderir, firmanın cevabını ve geri dönen maili uygulamaya yazar. İlk iki dakika "Durdur" ile vazgeçilir, günde en çok 20 mail. Betiğe bir kez verilen mail bir daha verilmez; yarıda kalırsa Gmail'in gönderilenlerine bakılır, bulunmazsa kaptana "Gönderilemedi" görünür. Uygulamada mail şifresi yok; betiğin anahtarı Sponsorlar > Gönderim'de üretilir, veritabanında yalnız özeti durur. Giriş kodlarını gönderen Gmail bilerek kullanılmaz: kısıtlanırsa kimse giriş yapamaz. Ayar kapalıyken bugünkü Outlook yolu çalışır.
  - Birim sunumu (Enes, 24.12: ilk mailde sunum olmazsa firma ilgilenmeyebilir): Kaptan Paneli > Sponsor mailleri'nde her birimin PDF'i (en çok 5 MB) ve isteğe bağlı portfolyo bağlantısı yüklenir, değiştirilir, kaldırılır (`src/SponsorTanitim.tsx`, `tekil/sponsorTanitim`). İlk maile kendiliğinden eklenir, onayda görünür, hatırlatmada gitmez. Outlook'tan elle gönderimde ek elle konur, uygulama hatırlatır. Sunum yoksa mail eksiz gider ve kalıptaki `{ek}` satırı yazılmaz.
  - Excel'den aktar: birimin .xlsx tablosu cihazda okunur (`src/sponsorAktar.ts`), hatalı mail ve tekrarlar önce gösterilir, yerine oturmayan bilgi nota yazılır.
  - Excel'e aktar (Enes, 29.12): çıktı ekiplerin tablosuyla aynı sütun sırasında, sonda Araçta Kullanım, Neden Bu Firma ve Durum; her birim ayrı sayfada, dosya olduğu gibi geri aktarılabilir (`tabloyaCevir`). Mekaniğin gerçek dosyasıyla demo modunda denendi: 104 satırdan 102 firma, 2 tekrar atlandı. Dosyada kişisel bilgi var, repoya konmaz.
  - Firmaya sunulanlar `SUNULAN` listesinde; kaptanlar karar verince orası değişir. Model `ZETA_API_URL` / `ZETA_MODEL` ile değişir, kodda değişiklik gerekmez.
  - Yayın sırası (Enes'in onayıyla): 1) `zeta` işlevi yeni commit ile, 2) `0025_sponsor_adaylari.sql` ve `0026_sponsor_gonderim.sql`, 3) PR, 4) istenirse Sponsorlar > Gönderim'deki kurulum. 0025 uygulanmadan sayfa kimseye görünmez.
- 23.12.2026 (Enes istedi, Claude yazdı; sürüm numarası değişmedi): Kaptan Paneli'ne sitenin paneliyle ortak iki sekme (`src/pages/SitePaneli.tsx`): Başvurular (`site_basvurular`, yalnız kaptan okur; başvuru dönemi aç/kapa) ve Sponsorlar (`tekil/site_sponsorlar`, logo `site-medya` kovasına). Migration gerekmedi. Sitede kayıt yokken görünen hazır liste iki repoda ayrı duruyor (`src/data/sponsorlar.ts`); birinde değişirse diğeri de güncellenmeli.
- 29.12.2026 (PR #183): başvurudan "Davet kodu oluştur"; Web sitesi sekmesine Galeri (`tekil/site_galeri`) ve Yarış anlatımı (`tekil/site_yarisma`); yeni başvuruda kaptanlara bildirim `0030_basvuru_bildirimi.sql`, `0032_kaptan_hatirlat_ve_hata_bildirimi.sql`, `0034_depo_durumu.sql`, en son `0033_iki_adim_yeni_tablolar.sql` (canlıya UYGULANMADI, Enes onayı gerekir; `site_verisi.sql` önce çalışmış olmalı).
- 24.12.2026 (Enes kararı): sitenin bütün ayarları uygulamada, Kaptan Paneli > Web sitesi (`src/pages/WebSitesi.tsx`): başvurular, sponsorlar, haberler/geri sayım, ana ekran (`tekil/site_hero`), araçlar (`tekil/site_araclar`), takım bilgileri; `tekil/site_adres` "Sitede gör" için. Hazır içerik kopyası `src/data/siteIcerik.ts`. İletişim, sponsor sayfası, birimler, geçmiş ve sorular da buradan değişir (`src/pages/SiteSayfalari.tsx`, kayıtlar `tekil/site_iletisim`, `site_sponsor_sayfasi`, `site_birimler`, `site_gecmis`, `site_sorular`); sitenin bunları okuması web projesinde, okumadan birleştirme. KVKK metni henüz panelde değil. Sitedeki /admin, bunlar yayınlanınca web projesinde kaldırılacak.
- 23.12.2026 (site planı, Enes onayladı): Kaptan Paneli > Site haberleri. Haberler `tekil/site_haberler` (yalnız bu liste sitede yayımlanır, takım duyuruları gitmez). Yarış geri sayımı aktif sezonun `yaris: true` teslimi. Sitenin bunları okuması için `alfaeta-web/supabase/site_verisi.sql` içine `haberler` ve `yaris` anahtarları eklenip canlıda çalıştırılmalı (web projesinde).
- 22.12.2026 (iki adımlı giriş, Enes istedi, Claude yazdı; sürüm numarası değişmedi, Enes 23.12'de v0.7.0'a aldı):
  - Ayarlar > Hesabım > İki adımlı giriş (`src/ikiAdim.tsx`), varsayılan kapalı. Açıkken şifreden sonra maile kod gider. Açmak ve kapatmak da kod ister.
  - Kuralı veritabanı uygular (`0024_iki_adimli_giris.sql`): açıksa yalnız mail koduyla kurulan oturum veriye ulaşır. YENİ TABLO ekleyen migration'a `iki_adim_siniri` politikasını da ekle.
  - Sunucu tarafı CANLIDA (23.12, Enes onayladı): `0024` ve `mail-degistir` (v2). Uygulama v0.7.0 ile çıkar. İki adımı açan üye eski sürümle giremez: bütün cihazları güncellendikten sonra açsın.
  - Ekranlar demo modunda, veritabanı kuralı yerel Postgres'te denendi; gerçek mailli uçtan uca giriş denenmedi.
- 29.12.2026 (ZETA önerileri 4, 5, 7; yapay zekâsız, migration ve işlev yayını gerektirmez): yeni/açık arızada benzer eski arızalar; Kaptan Paneli'nde "Toplantı notundan görev" (onaysız görev açılmaz) ve "Haftalık özet". 6 (TTR-şartname karşılaştırması) yapılmadı: tam yazım şartnamesi/şablonu projede yok.
- 29.12.2026 (ZETA, Enes istedi, Claude yazdı): malzeme eklerken "Fotoğraftan doldur (ZETA)" (taslak; "Ekle"ye basmadan kayıt açılmaz), Malzeme/Raporlar/Test Günlüğü'nde "ZETA'ya sor", ZETA rapor yazarını ve (sorulunca) başkalarının açık görevlerini görür. Arayüz yalnız tip kontrolü ve derlemeyle denendi. `zeta` işlevi yayında yeniden yayınlanmalı.
- 29.12.2026 (dosya ve önizlemeler, Enes istedi, Claude yazdı; 0.7.0 dalının üstünde, sürüm numarası değişmedi):
  - Tam ekran görüntüleyici `src/DosyaOnizleme.tsx` (Enes eski pencereyi beğenmedi): arşiv, bütün ekler (rapor, sohbet, test) ve TTR dosyaları indirilmeden açılır: resim, video, PDF, Word (yalnız metin), Excel/CSV (tablo) ve düz metin. Ok tuşlarıyla komşu dosyalara geçilir. Üstte yükleyenin fotoğrafı, adı ve tarihi görünür (eski test eklerinde kayıt olmadığı için yalnız dosya adı). Video `src/VideoOynatici.tsx`: 10 sn geri ve ileri, ses, hız, tam ekran. TTR'deki uydurma örnek önizleme kaldırıldı. Galeri penceresi ve taahhütname önizlemesi aynı kaldı.
  - Küçük görsel: yüklemede üretilir (`src/medya.ts`, kayıtta `kucuk`). Eski resimler kartta asıl dosyayla, eski videolar simgeyle görünür.
  - iPhone fotoğrafı (HEIC) yüklenirken JPEG'e çevrilir (`heic-to`, LGPL-3.0, yalnız gerekince iner).
  - Video sınırı 25 MB (`VIDEO_SINIR`, rakamı Claude seçti: ücretsiz depo toplam 1 GB).
  - Arşivde "Fotoğraflar" klasörü: dosyalar çekim (dosya değiştirme) gününe göre alt klasöre düşer. Yalnız takım kaptanı yükler. Drive'daki takım fotoğrafları yayından sonra aktarılacak; videoların yeri (Azure PR #185 ya da Drive) Enes'e soruldu.
  - Arşiv listesinde uzun adların sütunları itmesi ve profil fotoğrafında iki parmakla/tekerlekle yakınlaştırma düzeltildi.
  - Demo modunda Chromium'da denendi. Gerçek Supabase, gerçek telefon ve Safari ile denenmedi.
- 29.12.2026 (takvimde bütün birimler, çalışma bildirimi; Enes istedi, Claude yazdı; v0.7.0 dalına dayanır, sürüm numarası değişmedi):
  - Takvim'de çalışma ve etkinlikleri bütün üyeler görür, başka birimlerinki sönük durur. Toplantı eskisi gibi yalnız katılımcılarına ve kaptanlara görünür. "Bu hafta" şeridi, rapor formu ve yanıt düğmeleri kendi birimi + genel ile sınırlı kalır. Kime ait kuralı: `etkinlikBenim` (`src/hesap.ts`), sunucudaki karşılığı `0028`.
  - Bildirim: yeni çalışma ve saat değişikliği genelse herkese, birimse yalnız o birime. Serinin yalnız ilk kaydı bildirir.
  - "Gelemem": genel çalışmada bütün kaptanlara, birim çalışmasında o birimin kaptanına, takım kaptanına ve düzenleyen kaptana bildirim gider. Neden bildirime yazılmaz (kilit ekranı), uygulamada okunur.
  - KALAN: `0028_takvim_ve_calisma_bildirimi.sql` canlıya uygulanmalı (Enes'in onayıyla; uygulamadan önce ya da sonra olabilir). Uygulanmadan üyeler başka birimleri görmez ve yeni bildirimler gitmez.
- 29.12.2026 (Enes istedi): rapor takviminde güne tek tık tarihi seçer; Görevlerim'de "Sonra" → "İleri tarihli"; Test Günlüğü'ndeki CSV analizi ve `TelemetriAnalizModal.tsx` kaldırıldı.
- 29.12.2026 (Kaptan Paneli, yetkiler, sezonluk rozetler; Enes istedi, Claude yazdı; 0.7.0 dalının üstünde, sürüm numarası değişmedi):
  - Test kaydını yalnız testi yapanlar ve kaptanlar düzenler ya da siler, diğerleri yalnız not ekler. Mezun olmayan her üye galeriye ve geçmiş sezonlara fotoğraf ekler, yalnız kendi fotoğrafını düzenler ya da siler; "galeri" izni başkasınınkini de yönetir.
  - Kıdem dışındaki rozetler sezonluktur (`src/rozet.tsx`). Sezon kapanırken kazanılanlar `uye.sezonRozetler[sezon adı]` alanına yazılır, kişi kartında sezon adıyla görünür. Yeni sezon `sezon.baslangic` anından itibaren sayar.
  - Rolüne izin verilen, kaptan olmayan üye Kaptan Paneli'nde yalnız izinli sekmeleri görür (`panelGorur`, `src/roller.ts`). Kaptan rollerinin izinleri kilitli gösterilir, çünkü kaptanlar zaten tam yetkilidir.
  - Kaptan Paneli'nde taşan ve sıkışan alanlar, renk seçici ve eski metinler düzeltildi. Sezonu kapatan kaptanın kendi rolü sıfırlanmaz (sıfırlansaydı kalan kayıtlar yetkisiz kalırdı).
  - KALAN: `0029_test_galeri_rozet_yetkileri.sql` 0.7.0 yayınlanırken canlıya uygulanmalı (0028'den sonra). Uygulanmadan üyeler fotoğraf ekleyemez. Kurallar yerel Postgres'te bütün migration'larla, ekranlar demo modunda denendi; gerçek hesapla denenmedi.
  - PR #181 ve #183 ile `Kaptan.tsx` içinde sekme listesi (`type Sk`, `secenek`) çakışır: iki tarafın sekmeleri de kalır.
- 29.12.2026 (malzeme Excel'i ve fotoğrafı; Enes istedi, Claude yazdı; 0.7.0 dalının üstünde):
  - İçe aktarma "hangi kutuda" sütununu Yer sayar, kutu kodunu "B-5/9" biçimine çevirir. Miktar sütunu yoksa yeni kayıt 1 adet, eşik 0 olur. Aynı adlı kayıtlarda aynı kutudaki önce eşleşir.
  - Excel çıktısının ilk üç sütunu: Parça adı, Parça kodu, Hangi kutuda.
  - Malzemeye fotoğraf (`Malzeme.foto`, depoda `malzeme/`, veritabanı değişikliği yok).
  - Sponsor Excel'i bu işte yok, PR #184 tarafında yapılacak.
  - Demo modunda örnek envanter dosyasıyla denendi; gerçek Supabase ve telefonla denenmedi.
- v0.7.0 (26.12.2026 cumartesi için hazırlanan toplu sürüm, Enes istedi; HENÜZ YAYINDA DEĞİL):
  - İçinde: PR #168 (hızlı arıza), #170 (TTR takibi), #171 (takvim), #172 (malzeme), #175 (telefon), #178 (ZETA), #179 ve #180 (gizlilik, mail değiştirme, ZETA izni), #177 (canlıdaki 0017'nin kaydı). Bildirimler (#169) web'de zaten canlı, masaüstüne bu sürümle gelir. Üye kartı (#167) yalnız web sitesi biterse eklenir, Pist Günü (#173) girmez.
  - ZETA (22.12, Enes istedi): kaynak bağlantıları, 👍/👎, onaylı arıza/görev/malzeme taslağı (`src/ZetaKayit.tsx`), fotoğraf ve uzun PDF, adların Google'a kodla gitmesi (`functions/zeta/gizlilik.ts`), kural kitapçığı özetlerinin otomatik dolması. Sunucu kısmı CANLIDA (22.12, Enes onayladı): `0021`, `zeta` (v9), `teknofest-kural-takip` (v3); yedi kitapçığın özeti gerçek Gemini ile doldu. ZETA sohbeti gerçek Gemini ile henüz bir üye sorusuyla denenmedi. İki işlevin canlıdaki `index.ts`'i repodaki dosyayı commit numarasıyla (`a32e9c5`) içe aktarır: bu commit geçmişte kalmalı (squash ya da dal geçmişini yeniden yazma yok); işlev kodu değişirse numara güncellenip yeniden yayınlanır.
  - Yayın sırası, tek liste (yalnız Enes'in yayın onayıyla; tarih henüz belli değil):
    1. Sitenin SQL'i (web projesi): `canli-site-verisi.sql`; kaptan ve Enes onaylarsa `eski-kadrolar.sql`.
    2. `site_verisi()` içinde `0018`'deki ad onayı koşulları (`site_kadro_onayli`, `site_kaptan_onayli`) duruyor mu bak; yoksa `0018`'in son bloğunu yeniden çalıştır.
    3. `0014_uye_karti.sql`, `0023_taahhutname_uc_adim.sql` (site SQL'i ve 0014'ten sonra; `taahhutname-imzala` işlevi ve SMTP secret'ları olmadan metin üyelere açılmaz), `0028_takvim_ve_calisma_bildirimi.sql`, `0029_test_galeri_rozet_yetkileri.sql`, `0030_basvuru_bildirimi.sql`, `0032_kaptan_hatirlat_ve_hata_bildirimi.sql`, `0034_depo_durumu.sql`, en son `0033_iki_adim_yeni_tablolar.sql` (site SQL'inden sonra), sonra `0023_taahhutname_uc_adim.sql` (site SQL'i ve `0014`'ten SONRA; fotoğraf izni açmayan üye sitede fotoğrafsız görünür). Taahhütname metni, `taahhutname-imzala` işlevi ve mail secret'ları kurulmadan açılmaz (uygulama engeller).
    4. Depolama: PR #185 bu haliyle girmiyor; takıma ait depo seçilecek (Enes, 29.12). Hazır olmazsa büyük dosya deposu olmadan çıkar.
    - ZETA (PR #191, #184): `zeta` işlevi yeni commit ile yeniden yayınlanır; gerçek yapay zekâ ve telefon kamerası yayın günü denenir.
    - Sponsor sistemi (PR #184): `0025_sponsor_adaylari.sql`, `0026_sponsor_gonderim.sql` da birleştirmeden önce uygulanır (0025 olmadan sayfa kimseye görünmez). İlk mail gitmeden önce hazır maillerdeki sözlere (logo, fotoğraf, test sonucu) kaptan onayı alınır.
    5. Toplu PR'ı `main`'e merge commit ile birleştir (web yayınlanır), aynı commit'e `v0.7.0` etiketi. Üç derleme geçerse masaüstü kendiliğinden yayınlanır; otomatik yayının ilk denemesi, `yayinla` işini izle.
    - Kaptan, taahhütname PDF'ini yükler (Sezon ayarları > Takım kuralları); yüklenmeden üyeler kuralları görmez ve imza atamaz.
    - Site ile uygulama birlikte çıkacak (Enes, 29.12).
- 22.12.2026 (üç adımlı taahhütname imzası, Enes istedi, Claude yazdı; HENÜZ CANLIDA DEĞİL; 29.12: metin kapalı halde v0.7.0'a alınacak):
  - Üye Takım kuralları'nda art arda taahhütnameyi imzalar, aydınlatma metnini okur, üç açık rızayı ayrı ayrı seçer (boş bırakılabilir), mailine gelen kodla onaylar (`src/TaahhutnameAdimlar.tsx`). İmzalı PDF'in kopyası yalnız üyenin kendi mailine gider; belge bugünkü ortak arşive düşer, kaptanlardan biri onaylar.
  - Metnin sürümleri `taahhutname_metinleri` tablosunda durur, repoya yazılmaz. Taslağı kaptanlar düzenler, üyelere yalnız takım kaptanı (rol `ana`) açar (Sezon ayarları > Takım kuralları); açılan sürüm değişmez. Açık metin yokken üyeler eski ekranı görür.
  - 29.12: veri sorumlusu takım olarak yazıldı; ad, fotoğraf ve sosyal medya izni Üye Kartları > Kartımı düzenle'den de değişir; belge (PDF) yükleme Sezon ayarları > Takım kuralları'na taşındı; kurallar sayfası sadeleşti.
  - İzinler tek yerde: `uye.siteProfil` (`gorunsun`, `fotoIzin`, `sosyalIzin`); imza kaydındaki kopya o günün kanıtıdır. Kaptan Paneli > Onaylar kimin neyi kabul ettiğini gösterir, arşivde "Kopyayı karşılaştır" vardır.
  - Canlıya alma sırası (Enes'in onayıyla): 1) `0023_taahhutname_uc_adim.sql`, 2) `taahhutname-imzala` işlevi (verify_jwt AÇIK), 3) işlev secret'ları `SMTP_KULLANICI`, `SMTP_SIFRE` (takım Gmail'inde yeni uygulama şifresi), 4) uygulama sürümü, 5) metin taslağını ekle, kaptan inceleyip açar. alfaeta-web'deki `site_verisi.sql` yeniden çalıştırılırsa fotoğraf izni koşulu (`fotoIzin`) oraya da eklenmiş olmalı.
- 22.12.2026 (üye verileri ve gizlilik, Enes istedi, Claude yazdı; sürüm numarası değişmedi):
  - `src/gizlilik.tsx`: girişten sonra bir kez gösterilen aydınlatma metni ("Okudum, anladım" kaydı `uye.aydinlatma`), Ayarlar > Gizlilik ve verilerim, "Verilerimi indir". Metnin anlamı değişirse `AYDINLATMA_SURUM` artırılır. Metin bilgilendirmedir, onay değildir; site onayı ayrı kalır, taahhütnameye KVKK onayı eklenmez.
  - Ayrılan üye: Sezon ayarları > Üyeler'de "Verilerini sil" 14 gün sonrası için silme başlatır, "Geri al" iptal eder.
  - Hesabı olmayan eski üyenin adı sitede yalnız kaptan "Adı web sitesinde görünsün"ü açtıysa yer alır (`kadro[].siteOnay`).
  - Doğum yılı istenmez. Demo kişileri uydurmadır: repo herkese açık, gerçek üye adı yazılmaz.
  - Sunucu tarafı CANLIDA (22.12, Enes onayladı): `0018_uye_verileri.sql` ve `dosya-temizle` işlevi (verify_jwt kapalı). KALAN: veri sorumlusunun kim olduğu GTÜ'ye sorulacak, cevaba göre metin güncellenir.
  - E-posta değiştirme (Enes istedi): Ayarlar > Hesabım > E-posta. Yeni maile giriş kodu gider, `mail-degistir` işlevi (verify_jwt açık) şifreyi ve yeni kutunun sahipliğini denetleyip giriş mailini ve `uye.mail`'i değiştirir. Eski kutuya erişim gerekmez. İşlev CANLIDA (22.12, Enes onayladı).
  - Son tarama (22.12, Enes: "atlanmış nokta olmasın"): giriş ekranında üye olmadan önce okunabilen aydınlatma metni; ZETA için ayrı açık rıza (`uye.zetaIzin`, ilk soruda sorulur, Ayarlar'dan geri alınır, izin yoksa sunucuya hiçbir şey gitmez); saklama süreleri (`0022_saklama_sureleri.sql`, her gece); Hakkında > Açık kaynak lisansları (`public/lisanslar.txt`, bağımlılık değişince `node scripts/lisans-topla.mjs`).
- 22.12.2026 (gerçek bildirimler, Enes istedi, Claude yazdı; sürüm numarası değişmedi):
  - Kime ne gideceğine veritabanı karar verir (`0015_bildirimler.sql`: tetikleyiciler + 5 dakikada bir `hatirlatma_uret`). Telefon ve tarayıcıya `bildirim-gonder` işlevi Web Push ile yollar (uygulama kapalıyken de gelir), masaüstü uygulaması `bildirimler` tablosunu canlı dinler (yalnız açıkken). Cihaz tarafı `src/bildirim.tsx` ve `public/sw.js`.
  - Gidenler: görev (yeni, hatırlatma, geri gönderme, onay bekleyen), etiket, duyuru, toplantı, kritik arıza. Zamanlı: toplantıdan 15 dk önce ve başlarken, son günden bir gün önce 10.00, raporu olmayana pazar 20.00.
  - Yeni bir bildirim türü eklerken istemciye değil 0015'teki kalıba (yeni migration ile) ekle. Tetikleyici hatası asıl kaydı engellememeli.
  - VAPID anahtarı elle girilmez: işlev ilk çalışmada üretir, gizli yarısı Supabase Vault'ta durur.
  - CANLIDA (22.12, Enes onayladı): `bildirim-gonder` işlevi (verify_jwt kapalı), `0015` ve VAPID anahtarı hazır; web PR #169 birleşince yayınlanır. KALAN: masaüstü için yeni sürüm etiketi. Gerçek telefonda ve Mac/Windows'ta henüz denenmedi.
- 22.12.2026 (hızlı arıza kaydı, Enes istedi, Claude yazdı; sürüm numarası değişmedi, migration yok):
  - Bugün ve Test Günlüğü'nde "Arıza bildir" (`src/hizliAriza.tsx`): fotoğraf çek, bir cümle yaz, kaydet. Kayıt `testler` tablosuna `eksik: true` ile düşer.
  - Eksik kayıt bildirenin "Senden beklenenler" listesinde "Tamamla" düğmesiyle durur; alt sistemi seçilip kaydedilince tamamlanır.
  - Fotoğraf yüklenemezse form açık kalır (tekrar dene ya da fotoğrafsız kaydet). Test Günlüğü ayrıntısında fotoğraflar artık doğrudan görünür.
- 22.12.2026 (TTR takibi, fikir 18-19; migration gerekmez, sürüm numarası değişmedi):
  - "Bu hızla yetişmez": `ttrHiz` (`src/data/ttr.ts`) son 4 haftanın puan ağırlıklı ilerlemesini teslim gününe uzatır. İlk yüklemeden 14 gün geçmeden hüküm vermez. Uyarı TTR sayfasında herkese, Bugün bildirimlerinde kaptanlara haftada bir çıkar. Durum geçişleri artık `Bolum.gecmis` alanında tutulur.
  - Kanıtlar: bölümün sorumlusu ve kaptanlar test/arıza kaydı ve arşiv dosyası bağlar (`Bolum.testler`, `Bolum.dosyalar`); test kaydından bölüme geri dönülür. Bölümün puanına düşen yaklaşık sayfa da görünür (200 sayfa puana göre bölünür).
- 22.12.2026 (Malzeme Excel içe aktarma ve çoklu seçim, Enes istedi, Claude yazdı; sürüm numarası değişmedi):
  - İçe aktarmada ayrı açılır kutu ızgarası kaldırıldı: Excel'in ilk satırları tablo olarak görünür, her sütunun üstünden "bu sütunda ne var" seçilir. Başlık satırı satır numarasına tıklanarak değiştirilir. Altta aktarılınca nasıl görüneceği.
  - Sütun tahmini düzeldi: "Stok Miktarı", "Raf No" gibi başlıklar içinde geçen kelimeyle de tanınır; "Sıra No", "Birim Fiyat", "Tutar" hiçbir alana düşmez (önce sıra no kod ya da miktar sanılıyordu); başlığı boş sütunlar da seçilebilir.
  - Malzeme listesinde görünür "Seç" düğmesi, Shift ile aralık seçimi; seçilenlere toplu sil, kategori değiştir, QR etiketi. Toplu silme kaydı silmez, arşive alır ve geçmişe yazar (önceden listeden düşürüyordu).
- 22.12.2026 (yeni ekranlar, Enes istedi, Claude yazdı; sürüm numarası değişmedi):
  - Bugün: en üstte "Senden beklenenler" (görev, TTR, onay, çalışma yanıtı), hafta şeridi, yaklaşan teslimler.
  - Çalışmaya "Geliyorum / Gelemem" (`src/yanit.tsx`, tablo `calisma_yanitlari`). Gelemem'de neden zorunlu; nedeni yalnız yazan kişi ve bütün kaptanlar görür, Yoklama'ya önceden işlenir.
  - Görev aşamaları Yapılacak, Yapılıyor, Kontrolde, Bitti (`src/gorev.tsx`): üye "Kontrole gönder" der, "Bitti"yi kaptan ya da görevi veren onaylar. Adım, beklenen iş, gereken malzeme, yorum. Kaptan Paneli > Görevler artık pano.
  - Malzeme: Stok / Siparişler sekmeleri (`src/pages/MalzemeSiparis.tsx`): istek, kaptan onayı, sipariş, geldi (stoğa eklenir).
  - Sezon çizelgesi İSTENMİYOR (Enes): mevcut Takvim kalıyor.
  - SIRA ÖNEMLİ: `0013_gorev_akisi_ve_yanitlar.sql` canlıya PR birleştirilmeden ÖNCE uygulanır (birleşince web kendiliğinden yayınlanır). Uygulanmazsa yanıt düğmeleri gizli kalır, ortak görevde ekip güncellemesi reddedilir. 0013 uygulandıktan sonra eski sürümde üyenin "Bitti"si reddedilir; masaüstü de aynı gün güncellenmeli.
- 22.12.2026 (telefon arayüzü düzeltmeleri, Enes istedi, Claude yazdı; sürüm numarası değişmedi, 26.12 toplu sürümüne girecek):
  - Fotoğraf ve PDF önizlemesi telefonda ve tablette tam ekran açılır, ekrandan taşmaz. İki parmakla ve çift dokunuşla büyür, parmakla gezilir. Ortak bileşen `src/GorselGoruntuleyici.tsx` (Arşiv, profil fotoğrafı); PDF `src/PdfGoruntuleyici.tsx`.
  - Pencere, açılır liste, menü ve formlardaki taşmalar `src/styles.css` içinde "Telefon ve tablet düzeltmeleri" bölümünde.
  - Yalnız Chromium'da telefon/tablet boyutlarıyla denendi; gerçek iPhone'da (Safari) denenmedi.
- 22.12.2026 (tekrarlayan takvim, Enes istedi, Claude yazdı; sürüm numarası değişmedi, migration yok):
  - Takvim > Ekle: "Tekrar" (her hafta / iki haftada bir, son tarih). Her tarih ayrı `etkinlikler` kaydıdır, ortak `seri` alanıyla bağlanır (`src/tekrar.tsx`); yoklama, yanıtlar ve toplantı hatırlatması (0015) her tarihte ayrı çalışır. Düzenle ve Sil "yalnız bu" ya da "bu ve sonrakiler" diye sorar, geçmiş kayıtlara dokunmaz.
  - Serinin yalnız ilk toplantısında `hatirlat.simdi` açıktır: 12 toplantı eklenince 12 değil bir bildirim gider. Bu kuralı bozma.
  - Sınav haftaları aktif sezonun kaydında (`sezon.sinavlar`), kaptan Takvim > Ekle > Sınav haftası ile girer; tekrarlayan kayıtlar bu haftaları atlayabilir.
  - `zeta` işlevi artık takvimi bugünden itibaren sırayla okur (önceden rastgele 40 kayıt); canlıya almak için işlev yeniden yayınlanmalı.
- 21.12.2026 (kod incelemesi, Claude; sürüm numarası değişmedi): v0.5.5 ile v0.6.4 arasında gelen kod tek tek gözden geçirildi.
  - Eşitleme: tam okuma 30 sn yerine canlı bağlantı varken 15 dk'da, yokken 60 sn'de bir. Okuma sırasında gelen canlı değişiklikler kaybolmaz.
  - Giriş ve cihazlar: "Çıkış yap" yalnız bu cihazı kapatır (önceden bütün cihazları kapatıyordu), "Kaldır" o cihazın oturumunu gerçekten kapatır (0012 gerekir), üyeliği olmayan hesap davet kodu adımına gider.
  - ZETA: kota sunucuda sayılır, cevap alınamazsa hak iade edilir. DURUM.md önerisi dosyanın güncel tamamına uygulanır, kısaltılmış dosya PR'a gitmez.
  - Taahhütname: resmî PDF yüklenemezse imza kapalı kalır, doğrulama kodu şablonun içeriğini ve imzayı da kapsar, sayfa boyutu korunur.
  - Malzeme QR'ı cihazda üretilir (`qrcode-generator`), masaüstünde etiketler telefonda açılan web adresini taşır. Telemetri analizinde süre ve hücre farkı hesabı düzeltildi. Web'de yeni sürüm denetimi ve çevrimdışı açılış (`public/sw.js`) düzeltildi.
  - Gönderilmediği hâlde "bildirim gitti" diyen mesajlar kaldırıldı. Toplantıdaki "15 dakika önce" ve "başlarken" seçenekleri kaydedilir ama henüz bildirim üretmez.
  - CANLIYA ALINMASI GEREKENLER (Enes onayıyla, bu sırayla): 1) `zeta` ve `teknofest-kural-takip` Edge Function'ları, 2) `0012_guvenlik_duzeltmeleri.sql`, 3) PR'ı birleştir (web yayınlanır), 4) v0.6.5 etiketi. 0012 eski `zeta_kota_artir`'ı sildiği için `zeta` işlevinden önce uygulanmaz.
  - Dikkat: 0008–0011 canlıda uygulanmış ama Supabase'in migration geçmişinde kayıtlı değil ve 0011 numaralı iki dosya var. `supabase db push` çalıştırmadan önce geçmiş düzeltilmeli.
- 22.12.2026 (Enes): Üye Kartları sayfası (`src/pages/UyeKartlari.tsx`): birim başlıkları altında çerçevesiz kare fotoğraf, isim, görev; karta basınca ya da üstüne gelince fotoğrafın yanında (telefonda alttan) sitedekiyle aynı tasarımda bölüm, tanıtım, takım geçmişi, LinkedIn/GitHub/site ve iletişim maili açılır. Üye kendi kartını "Kartımı düzenle" penceresinde canlı önizlemeyle yönetir; kaptan üyenin yalnız kart fotoğrafını yükleyebilir; Ayarlar'daki "Web & Bağlantılar" sekmesinin yerini aldı. Web sitesi (alfaeta-web) kartları buradan okur; kart sitede ancak üye açınca (`siteProfil.gorunsun === true`) görünür. `0014_uye_karti.sql` canlıya UYGULANMADI, sürüm çıkarılmadı: Enes'in kararıyla (22.12.2026) ikisi de web sitesi bitince yapılacak.
- 20.12.2026 (v0.6.4, Enes): Tüm kişisel ayarlar ve okundu durumları cihazlar arası anlık bulut eşitlemesi (etkinlik durumu, bildirim tercihleri, okunan bildirimler, okunan kanallar + `YENİ` çizgisi, kanal susturma/sabitleme, kısayollar, Araç Modu sesi, ZETA modeli, tanıtım turları) + üye profil kartında alttaki durum yazısı yerine profil fotoğrafı durum belirteci.
- 20.12.2026 (v0.6.3, Enes): Mobil kanal üye çekmecesi (sağdan kayan panel + üye profil kartı) ve ekrana sığan açılır menüler (Sabitlenenler, Kanal Bildirimleri, Arama, Bildirimler), masaüstü otomatik güncelleyici zaman aşımı artışı (30 sn) ve arka planda bloke etmeyen açılış güncellemesi + hata bildirimi, Discord tarzı renkli mobil telefon durum ikonu (aktif/boşta/meşgul), Ayarlar > Cihazlar tekrarlayan sürüm kayıtlarını temizleme ve iPhone/iPad/Android cihaz modeli algılama.
- 20.12.2026 (v0.6.2, Enes): Web/Mobil PWA canlı yayında (`https://alfaeta-app.gtualfaeta.workers.dev`, Cloudflare Workers Static Assets, `wrangler.jsonc`), tüm sayfalar mobil/tablet uyumlu, temiz mobil uygulama ikonu, iPad/iOS durum çubuğu ve safe-area düzeltmeleri, Araç Modu mobilde yatay arayüz + dikey/yatay çıkış düzeltmesi, hızlı açılış ekranı, görünüm/renk/tema tercihlerinin ve ZETA günlük kotasının tüm cihazlarda bulut senkronizasyonu, hareketli GIF banner kırpma/konumlandırma, Dosya Arşivi yüklenme saati, Pist kontrol listesi kaldırıldı, `AGENTS.md`'ye eşzamanlı yayın kuralı eklendi.
- 20.12.2026 (v0.6.1, Enes): ZETA hız optimizasyonu, Hızlı/Dengeli/Pro model seçici, Claude tarzı kullanım limiti halkası, kalıcı veritabanı kotası (`0011_zeta_kota.sql`), sohbet geçmişi/metin kopyalama düzeltmeleri, kanallarda `@ZETA` etiketi + Mesaja Yanıtla (alıntı) + `YENİ` okunmamış çizgisi + tarih/saat gösterimi, hareketli GIF profil bannerı, haftalık rapor hatırlatıcısı, Pist & Araç Kontrol Listesi, malzeme satın alma talebi (adet/fiyat/link/geldi) + QR etiket yazdırma, kaptanlar için tek tıkla ZETA haftalık duyuru özeti, Teknik Hazırlık menüden gizlendi.
- 20.12.2026 (v0.6.0, Enes): TEKNOFEST kurallar kitapçığı otomatik takip + Genel Sohbet bildirim/karşılaştırma kartı (`0010_teknofest_kurallar.sql`, `teknofest-kural-takip` Edge Function, günlük GitHub Action), Teknik Hazırlık sayfası (Scrutineering, Kütle Bütçesi, ICD), Test Günlüğü CSV/telemetri log analizi, dijital imzalı sezon taahhütnamesi + kaptan onay/geri gönderme akışı ve kaptanlara özel toplu ZIP indirmeli arşiv (`0011_taahhutnameler.sql`). `zeta` ve `teknofest-kural-takip` Edge Function'ları production'a (`xwzgjxmwvwnkknxrhidz`) yayınlandı.
- 19.12.2026 (Enes): tarih seçicinin açılır takvimi her yerde ekranı kaplıyordu (fixed konum + `min-width: 100%`); düğmeye göre konumlanacak şekilde düzeltildi. Takvime "Etkinlik" türü eklendi (`Etkinlik.etkinlik`, renk `ETKINLIK_RENK` koyu sarı #B8860B); etkinlikler yoklamaya girmez. Veri jsonb içinde, migration gerekmedi.
- Online mod `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` ile açılır; yoksa demo (localStorage). Sürüm derlemesi bunları `.env.production`'dan alır; `npm run dev` demo kalır (online denemek için `.env.local`). Sürüm derlemesi bu değerleri repodaki `.env.production` dosyasından alır (yeni proje, publishable anahtar). Yerel `npm run dev` demo kalır; online denemek için `.env.local`.
- `alfaeta_app_install` reposu yanlışlıkla herkese açık açıldı: gizli yapılacak, sonra kapatılacak. Kurulum dosyaları için kodsuz, herkese açık `alfaeta-indir` reposu açılacak (Enes açar).

## Supabase
- YENİ proje: `alfaeta`, Frankfurt (eu-central-1), ref `xwzgjxmwvwnkknxrhidz` (15.12.2026).
  - 0001, 0002, 0003 UYGULANDI (15.12). Auth ayarları tamam: Confirm email açık, şifre en az 8, OTP 6 hane, 600 sn. SMTP: gtualfaeta@gmail.com (Gmail uygulama şifresi, Enes girdi). Confirm sign up ve Magic link/OTP şablonları `supabase/templates/kod.html`, konu "Alfa Eta doğrulama kodun". Mail sınırı 30/saat.
  - Uygulama bağlantısı: repodaki `.env.production` (URL + publishable anahtar), PR #3.
  - Enes'in giriş testi için ana kaptan davet kodu üretildi (gmail adresine). KALAN: yeni derlemeyle uçtan uca giriş testi (Enes "birleştir" deyince), sonra kaptanlara `ilk_kaptan_daveti` ile yeni davet.
- ESKİ proje `ALFAETAGH's Project` (Mumbai, ref qwietswgpuppsddjanxh): deneme kayıtları var (Yusuf ve Cengiz 12.12'de katıldı). Giriş testi geçince Enes'in kararıyla silinecek; ona dokunulmadı.
- service_role / secret anahtarları ASLA repoya ya da uygulamaya girmez.
- **Mesaj ve dosya yetkileri (22.12.2026, `0017_mesaj_ve_dosya_yetkileri.sql`, CANLIDA):** mesajın yazarı ve kanalı sonradan değişmez; tepki, oy ve "gördüm" kişi başına sunucuda birleştirilir; kanal dosyası ve sesli mesajı kanalı görenler açar. Yeni bir depo klasörü eklerken iki `dosyalar` politikasındaki listeye bak. Rapor ekleri Dosya Arşivi'ne düştüğü için bütün üyelere açıktır.
- **Ana dal ve sürüm etiketi koruması (23.12.2026, GitHub > Settings > Rulesets):** "Ana dal": `main` silinemez, zorla itilemez, değişiklik yalnız PR ile ve 1 onayla girer; yeni commit gelirse onay düşer. Depo yöneticisi onay beklemeden birleştirebilir ama o da PR açar. "Sürüm etiketleri": `v*` etiketini yalnız depo yöneticisi oluşturur, değiştirir, siler. Cloudflare denetimi PR'larda hep kırmızı olduğu için zorunlu denetim eklenmedi.

## Sıradaki işler (Enes 15.12 onayladı)
1. PR #1'i ana dala al; GitHub Actions ile Mac/Windows/Linux derleme + Windows/Linux açılış testi (sadece sürümde).
2. Uygulamayı yeni Supabase'e bağla; önce Enes'in mailiyle uçtan uca giriş testi, sonra kaptanlara yeni davet.
3. Yeni görseller (Mac: `AlfaEta/Alfa Eta Demo/antigravity-gorseller/`, 52 hazır, Kurban Bayramı eksik), rozet sistemi, "Pit Duvarı" arayüzü (3 mod: Atölye/Pist/Yönetim, sürüklenebilir paneller; araştırma `Alfa Eta Demo/arayuz-arastirma.md`). İlk sürümü `src/pages/PitDuvari.tsx` (kenar çubuğunda Bugün'ün altında); telemetri şimdilik sahte veri.
4. Enes'in düzeltme listesi; Mac'te çalışıp Windows/Linux'ta bozulanlar (liste Enes'ten gelecek).

## Mac
- Klasör: `~/Desktop/Enes Araz/AlfaEta`. Kurulu uygulama: `~/Applications/Alfa Eta.app` (0.4.0). Eski kopyalar 15.12'de Çöp Sepeti'ne taşındı.

## Görseller (Antigravity / Gemini)
- Uygulamanın görselleri (arayüz, garaj ve açılış animasyonu, telemetri, özel günler, takım kaptanı/birim kartları ve bannerlar, rozetler) Mac'te Antigravity'de Gemini "neon 4" modeliyle yeniden üretiliyor (Enes 11.12). Claude görsel çizmez; Antigravity'ye yaptırır.
- Prompt ve dosya adı listesi: `docs/gorsel-listesi.md`. Çıktılar Mac'te `AlfaEta/Alfa Eta Demo/antigravity-gorseller/` içinde (15.12: 52 dosya hazır, sadece Kurban Bayramı kaldı). Antigravity'nin görsel kotası günde yaklaşık 9-10 görsel; 18.30 civarı yenilenir.
- Araç görselleri gerçek YANKI'ya birebir benzemeli: referans fotoğraflar `antigravity-gorseller/referans/` içinde (takım dosyalarındaki gerçek fotoğraf + TTR çizimleri).
- Kalan iş: görselleri kalite kontrolünden geçir, kırp, `public/` altına koy (bannerlar, acilis, arac, ozel, giris, emoji, rozetler) ve kodda bağla. Beğenilmeyen görsel Antigravity'de yeniden üretilir.

## Rozetler
- Discord rozetlerinden fikir alınmış ama özgün bir sistem: kademeli rozetler (bronz, gümüş, altın, elmas) rapor, görev, katılım, test, envanter ve kıdem için; tekil rozetler: kurucu, yarış, gece kuşu, ilk rapor, sohbet. Adlar yarış/atölye temalı ve özgün olacak.
- Profil kartında rozet satırı; "Rozetlerin" penceresi: solda ızgara, sağda bir sonraki kademeye ilerleme ve kademe merdiveni, kilitli rozetler soluk. Görseller `antigravity-gorseller/rozetler/`.

## Çalışma düzeni (token tasarrufu)
Her iş ayrı ve kısa bir thread'de yürüsün; her thread işe başlarken bu dosyayı ve `docs/GECMIS-OZET.md`'yi okusun. Önerilen thread'ler:
1. Supabase kurulumunu bitir (0002/0003, Auth, şablon, SMTP, giriş testi, eski Mumbai projesini sil).
2. GitHub: PR #1'i ana dala al, Actions ile Mac/Windows/Linux derleme ve Windows/Linux açılış testi, `alfaeta-indir` sürümleri.
3. Görselleri Antigravity'den al ve uygulamaya yerleştir.
4. Rozet sistemi.
5. Pit Duvarı arayüzü.
6. Enes'in düzeltme listesi (Windows/Linux sorunları dahil).

## 29.12: kaptan hatırlatmaları ve hata bildirimi (dal claude/project-thread-3cjn5t)
- Kaptan: Raporlar'da "N kişiye şimdi hatırlat" (yazmayanlar), Duyuru'da her duyurunun yanında "N görmeyene hatırlat". Çevrimiçide `kaptan_hatirlat` işlevi (migration 0032) bildirim yazar; demoda gönderilmez.
- Kenar çubuğunda "Hata bildir": ekran görüntüsü denenir (tarayıcının ekran izni), önizleme silinebilir, sürüm ve sayfa eklenir. Kayıt `hata_bildirimleri` tablosunda; kaptan ve ana Kaptan Paneli > Hata bildirimleri'nde görür. GitHub'a gitmez.
- Migration 0032: hatırlatma alıcısını ve günlük sınırı sunucu belirler; görüntüler `hata/<üye>/` klasöründe, yükleyen ve kaptanlar açar. Yerel PostgreSQL'de denendi.
- Migration 0032 UYGULANMADI: canlıya alma öncesi Enes onayı gerekir. 0031 davet yetkisi için ayrıldı.

## 29.12: arama, açılış hızı, kaptan depo göstergesi (dal claude/arama-acilis-depo-29-12)
- Arama (Ctrl+K): mesajlar (görülebilen kanallar, son 3000 mesajda en yeni 8), görevler (üye yalnız kendi görevlerini, kaptan hepsini), raporlar (aynı kural), malzemeler (ad, kod, takma ad, kategori, yer) eklendi.
- Açılış: sayfalar gerektikçe yüklenir (src/tembel.ts). Ana paket 1,62 MB → 649 KB (ham). Yeni sürüm yayınlanınca eski parça adı bulunamazsa sayfa bir kez yenilenir.
- Kaptan depo göstergesi: migration 0034 `depo_durumu()` (veritabanı boyutu + 'dosyalar' kovası toplamı; sınırlar 500 MB ve 1 GB, Supabase ücretsiz plan). Yerel PostgreSQL'de denendi; canlıya alınmadı, Enes onayı bekler.
- Karar: Enes 29.12 21:41 (öneriler 3, 4, 5). Sürüme (0.7.0) girmesi koordinatör kararı.
