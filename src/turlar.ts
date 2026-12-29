import { KMD } from './kisayol'
// Eğitim turları: uygulamaya ilk girişte genel tur, sonra her sayfaya ilk girildiğinde o sayfanın turu.
// Hedef bulunamazsa balon ekranın ortasında açılır (sayfa boşken de tur bozulmaz).
export interface Hedef { s: string; t?: string; blok?: boolean }
export interface TurAdim { hedef?: Hedef; baslik: string; metin: string; kaptan?: boolean; ana?: boolean; uye?: boolean }

const blok = (t: string): Hedef => ({ s: '.ana h3, .ana .pit-etiket, .ana .bl-baslik, .ana .arac-baslik', t, blok: true })
const sekme = (t: string): Hedef => ({ s: '.ana .sekme button', t })
const dugme = (t: string): Hedef => ({ s: '.ana button', t })

/** İlk girişteki genel tur (Bugün sayfasında) */
export const GENEL_TUR: TurAdim[] = [
  { baslik: 'Alfa Eta uygulamasına hoş geldin', metin: 'Görevler, raporlar, takvim, duyurular, yoklama ve dosyalar artık tek yerde. Önce kısa bir genel tur, sonra her sayfaya ilk girdiğinde o sayfanın kendi turu açılacak.' },
  { hedef: { s: '[data-tur="ara"]' }, baslik: 'Her şeyi ara', metin: `Kişi, görev, dosya, mesaj ve sayfa arar. Klavyeden ${KMD}K ile de açılır.` },
  { hedef: { s: '[data-tur="gorevler"]' }, baslik: 'İşler', metin: 'Görevlerin ve raporların İşlerim altında. Takvim, test günlüğü, malzeme listesi ve TTR ilerleyişi hemen altında, Takım Çalışması bölümünde.' },
  { hedef: { s: '[data-tur="sohbet"]' }, baslik: 'Sohbet', metin: 'Genel sohbet ve birim kanalları bu listede. Duyurular ve takım kuralları hemen üstünde, üye listesi kanal içindeki düğmeyle açılır.' },
  { hedef: { s: '[data-tur="kaptan"]' }, baslik: 'Kaptan Paneli', metin: 'Yoklama, görev verme, raporlar, aktiflik, takvim, duyuru ve sezon yönetimi burada. Bu bölüm yalnızca yetkisi olanlara görünür.', kaptan: true },
  { hedef: { s: '[data-tur="ben"]' }, baslik: 'Profil, durum ve ayarlar', metin: 'Fotoğrafından profilini ve durumunu açarsın. Yanındaki ayarlar düğmesi profil fotoğrafı, banner, tema, dil ve bildirim tercihlerini içerir.' },
  { hedef: { s: '.tur-yardim' }, baslik: 'Bir şeyi kaçırırsan', metin: 'Bu soru işareti, bulunduğun sayfanın eğitimini yeniden başlatır. Şimdi Bugün sayfasının turuna geçiyoruz.' },
]

/** Sayfa turları. Anahtar: sayfa adı, kanallar için kanal / duyurular / kurallar */
export const SAYFA_TURLARI: Record<string, { ad: string; adimlar: TurAdim[] }> = {
  bugun: { ad: 'Bugün', adimlar: [
    { baslik: 'Bugün', metin: 'Günün özeti: sana verilen işler, bu haftanın çalışmaları ve yaklaşan tarihler.' },
    { hedef: { s: '[data-tur="beklenenler"]' }, baslik: 'Senden beklenenler', metin: 'Görevlerin, TTR bölümlerin ve yanıt bekleyen çalışmalar tarih sırasıyla burada. "Gelemem"e basınca nedenini yazarsın, nedeni yalnız kaptanlar görür.' },
    { hedef: { s: '[data-tur="rapor"]' }, baslik: 'Haftalık rapor', metin: 'Her hafta hangi çalışmada ne yaptığını bir iki cümleyle yaz. Fotoğraf ve dosya ekleyebilirsin, ekler Dosya Arşivi\'ne de düşer. 7 gün rapor yazmazsan Raporlarım\'da kırmızı nokta çıkar.' },
    { hedef: { s: '[data-tur="takvim-ozet"]' }, baslik: 'Bu hafta', metin: 'Bu haftaki birim çalışmaları ve toplantılar. Renk birimi gösterir, mor olanlar online toplantıdır. Birine tıklayınca yeri, saati ve bağlantısı açılır.' },
    { hedef: { s: '[data-tur="teslimler"]' }, baslik: 'Yaklaşan teslimler', metin: 'Başvuru, videolar ve TTR gibi resmi teslimlere ve yarış haftasına kalan gün.' },
    { hedef: { s: '.ana .zil-sayi, .ana button:has(.zil-sayi), .ana .ust .ikon-btn' }, baslik: 'Bildirimler', metin: 'Yeni görev, duyuru, etiketlendiğin mesajlar ve geciken TTR bölümleri burada toplanır.' },
  ] },
  gorevler: { ad: 'Görevlerim', adimlar: [
    { baslik: 'Görevlerim', metin: 'Sana verilen bütün görevler burada. Görevleri kaptanlar Kaptan Paneli\'nden verir.' },
    { hedef: { s: '.ana .sekme' }, baslik: 'Bekleyen ve biten', metin: 'Bekleyen görevlerin ve bitenler ayrı sekmelerde. Kaptana gönderdiklerin onaylanana kadar Bekleyen sekmesinde kalır.' },
    { hedef: { s: '.gorev-liste' }, baslik: 'Görev listesi', metin: 'Her görevde son gün ve kimin verdiği yazar. Son günü geçen görev kırmızıyla işaretlenir. Göreve tıklayınca adımları, gereken malzemesi ve yorumları açılır. İş bitince "Kontrole gönder"e bas, kaptanın onaylar.' },
    { hedef: blok('TTR bölümlerin'), baslik: 'TTR bölümlerin', metin: 'Teknik Tasarım Raporu\'nda sorumlu olduğun bölümler. Tıklayınca TTR İlerleyişi\'nde o bölüm açılır.' },
  ] },
  raporlar: { ad: 'Raporlarım', adimlar: [
    { baslik: 'Raporlarım', metin: 'Haftalık raporlarını yazdığın ve eski raporlarını gördüğün yer.' },
    { hedef: blok('Haftalık rapor'), baslik: 'Yeni rapor', metin: 'Önce hangi çalışma için yazdığını seç, sonra ne yaptığını ve ne kaldığını kısaca yaz. Fotoğraflar küçültülerek saklanır.' },
    { hedef: blok('Gönderdiğin raporlar'), baslik: 'Gönderdiğin raporlar', metin: 'Eski raporların ve ekleri. Kaptanların raporları Kaptan Paneli > Raporlar\'da görür.' },
  ] },
  takvim: { ad: 'Takvim', adimlar: [
    { baslik: 'Takvim', metin: 'Takımın bütün çalışmaları, toplantıları ve teslim tarihleri. Diğer birimlerin çalışmaları daha sönük durur; bildirim yalnız genel ve kendi birimindekiler için gelir.' },
    { hedef: { s: '.ana .sekme' }, baslik: 'Görünüm', metin: 'Ay, hafta ya da liste görünümü. "Bugün" düğmesi bugüne döner, oklarla aylar arasında gezersin.' },
    { hedef: { s: '.ana .takvim-hucre, .ana .gun' }, baslik: 'Günler', metin: 'Renkli kutular etkinliklerdir: kırmızı genel, yeşil Elektronik, mavi Mekanik, turuncu Kompozit, mor toplantı. Bir güne tıklayınca sağda o günün ayrıntısı açılır.' },
    { hedef: dugme('Ekle'), baslik: 'Etkinlik ekle', metin: 'Kaptanlar çalışma ya da online toplantı ekler: tarih, saat, yer ya da Meet/Zoom bağlantısı ve kimlerin katılacağı.', kaptan: true },
  ] },
  malzeme: { ad: 'Malzeme Listesi', adimlar: [
    { baslik: 'Malzeme Listesi', metin: 'Atölyedeki malzemeler, her birimin kendi listesi. Herkes bütün birimlerin listesini görür; kendi biriminde sayım yapar ve malzeme ekler.' },
    { hedef: { s: '.ml-birimler' }, baslik: 'Birimler', metin: 'Elektronik, Mekanik ve Kompozit listeleri arasında geç. Turuncu sayı o birimde alınacak malzeme sayısı.' },
    { hedef: { s: '.ml-ozet' }, baslik: 'Özet', metin: 'Az kalan, biten ve alınacak malzemeler. Bir kutuya tıklayınca liste ona göre süzülür.' },
    { hedef: { s: '.ml-tablo' }, baslik: 'Sayım', metin: 'Malzeme kullanınca − ile düşür, gelince + ile artır ya da sayıya tıklayıp yaz. Eşiğin altına düşen malzeme Alınacaklar\'a geçer. Satıra tıklayınca geçmişi açılır.' },
    { hedef: dugme('Malzeme iste'), baslik: 'Malzeme iste', metin: 'Eksik bir şey olunca buradan iste: miktar, ne zamana lazım, tahmini tutar. İsteği birim kaptanın onaylar.' },
    { hedef: sekme('Siparişler'), baslik: 'Siparişler', metin: 'Bütün birimlerin istekleri: onay bekleyen, sipariş verilecek, yolda ve gelen. Malzeme gelince "Geldi"ye bas, stoğa eklenir.' },
  ] },
  sponsor: { ad: 'Sponsorlar', adimlar: [
    { baslik: 'Sponsorlar', metin: 'Her birimin kendi sponsor listesi var. Diğer birimlerin listesini de görürsün, böylece aynı firmaya iki kişi yazmaz.' },
    { hedef: dugme('Firma ekle'), baslik: 'Firma ekle', metin: 'Kendi birimin için bulduğun firmayı ekle: destek türünü, ne istediğini ve iletişim bilgilerini yaz. Ekleyen olarak adın görünür.' },
    { hedef: { s: '.sp-tablo' }, baslik: 'Mail', metin: 'Maili sen yazarsın, ZETA soru sorar ve öneri verir. Onaylanan mail takımın okul adresinden gider. Bir hafta cevap gelmezse bir kez hatırlatma yazılır.' },
  ] },
  test: { ad: 'Test Günlüğü', adimlar: [
    { baslik: 'Test Günlüğü', metin: 'Yapılan testler ve çıkan arızalar. Herkes bütün kayıtları görür, böylece aynı hata iki kez yaşanmaz.' },
    { hedef: { s: '.ana .sekme' }, baslik: 'Test ve arıza', metin: 'Tümü, sadece testler ya da sadece arızalar.' },
    { hedef: { s: '.tg-filtre' }, baslik: 'Filtreler', metin: 'Yazıyla ara, birime, alt sisteme, kişiye ya da duruma göre süz. Çarpı filtreleri temizler.' },
    { hedef: { s: '.ana .izgara > :first-child' }, baslik: 'Kayıt listesi', metin: 'Sağdaki renkli etiket durumu gösterir: başarılı, sorunlu, açık arıza, çözüldü. Bir kayda tıklayınca ayrıntısı sağda açılır.' },
    { hedef: { s: '.tg-icerik, .ana .izgara > :last-child' }, baslik: 'Ayrıntı', metin: 'Amaç, kullanılan cihazlar, koşullar, adımlar ve ölçümler. Ölçüm tablosu sınırların içinde mi diye "Uygun / Uygun değil" yazar. Sorunlu bir testten tek tıkla arıza kaydı açabilirsin.' },
    { hedef: { s: '.tg-gecmis, .tg-yorum' }, baslik: 'Güncellemeler', metin: 'Kayda not ve durum güncellemesi yazılır, kim ne zaman ne yaptı zaman çizelgesinde görünür.' },
    { hedef: dugme('Arıza bildir'), baslik: 'Arıza bildir', metin: 'Telefondan fotoğraf çek, bir cümle yaz, kaydet. Ayrıntıları sonra tamamlarsın. Aynı düğme Bugün sayfasında da var.' },
    { hedef: dugme('Yeni kayıt'), baslik: 'Yeni kayıt', metin: 'Test ya da arıza kaydı aç. Sadece başlık ve birim zorunlu, gerisini bildiğin kadar doldur.' },
  ] },
  ttr: { ad: 'TTR İlerleyişi', adimlar: [
    { baslik: 'TTR İlerleyişi', metin: 'Teknik Tasarım Raporu\'nun bölüm bölüm durumu: kim yazıyor, ne kadar bitti, son gün ne zaman.' },
    { hedef: { s: '.ttr-halka, .ttr-ust' }, baslik: 'Genel ilerleme', metin: 'Raporun ne kadarının bittiği ve teslime kalan gün. Son haftaların hızı yetmiyorsa üstte uyarı çıkar.' },
    { hedef: { s: '.ana .sekme' }, baslik: 'Benim bölümlerim', metin: 'Sadece senin sorumlu olduğun bölümleri görmek için.' },
    { hedef: blok('Birimlere göre'), baslik: 'Birimlere göre', metin: 'Her birimin bölümlerinin ne kadar bittiği.' },
    { hedef: { s: '.ttr-sartname' }, baslik: 'Şartname ve yazım kuralları', metin: 'Tıklayınca açılır. Rapor formatı ve sayfa sınırı gibi kurallar. Uymayan madde kırmızıyla uyarır.' },
    { hedef: { s: '.ttr-satir' }, baslik: 'Bölümler', metin: 'Bir bölüme tıklayınca sağda açılır: sorumlular, durum, puan, son gün. Bölümün .docx ya da .pdf dosyasını yükleyince sayfa, kelime ve görsel sayısı otomatik okunur ve sürümler saklanır. Bölümü destekleyen test kayıtlarını ve dosyaları Kanıtlar altına bağlayabilirsin.' },
  ] },
  ekip: { ad: 'Ekip', adimlar: [
    { baslik: 'Ekip', metin: 'Takımdaki herkes, birimlerine göre. Takım kaptanı en üstte, her birimin kaptanı taç simgesiyle.' },
    { hedef: { s: '.ana .sekme' }, baslik: 'Eski üyeler', metin: 'Geçmiş sezonlarda takımda olanlar da burada.' },
    { hedef: { s: '.ana input' }, baslik: 'Ara', metin: 'İsimle ya da alanla (BMS, şasi, kalıp…) arayabilirsin.' },
    { hedef: { s: '.ana .agac-kart' }, baslik: 'Profil kartı', metin: 'Bir kişiye tıklayınca profil kartı açılır: bölümü, alanları, kaç sezondur takımda olduğu ve şu an hangi programı kullandığı.' },
  ] },
  kartlar: { ad: 'Üye Kartları', adimlar: [
    { baslik: 'Üye Kartları', metin: 'Birim birim takım. Bir karta basınca bölümü, tanıtımı ve bağlantıları açılır. Takımın web sitesi de bilgiyi buradan alır.' },
    { hedef: { s: '.uye-kart-duzenle' }, baslik: 'Senin kartın', metin: 'Bölümünü, tanıtımını ve LinkedIn gibi bağlantılarını buradan düzenle. Sen açmadıkça kartın web sitesinde görünmez.' },
  ] },
  arsiv: { ad: 'Dosya Arşivi', adimlar: [
    { baslik: 'Dosya Arşivi', metin: 'Takımın bütün dosyaları: raporlara eklenenler, TTR sürümleri, çizimler, fotoğraflar. Geçmiş sezonlar da burada.' },
    { hedef: { s: '.ana .izgara > :first-child' }, baslik: 'Klasör ağacı', metin: 'Sezon > Birim > Alan diye ayrılır. Raporuna eklediğin dosya otomatik olarak birimine ve alanına düşer.' },
    { hedef: { s: '.ar-yol' }, baslik: 'Neredesin', metin: 'Bulunduğun klasörün yolu. Üst klasöre dönmek için yola tıkla.' },
    { hedef: { s: '.ana input' }, baslik: 'Tüm sezonlarda ara', metin: 'Dosya adıyla bütün sezonlarda arar.' },
    { hedef: { s: '.ana .sekme' }, baslik: 'Kart ya da liste', metin: 'Dosyaları kart olarak ya da tarih, boyut ve yükleyenle liste olarak gör.' },
    { hedef: dugme('Yükle'), baslik: 'Yükle', metin: 'Seçtiğin klasöre dosya yükler. Üyeler kendi birimine ve genel klasöre yükler, takım kaptanı her yere.' },
  ] },
  sezonlar: { ad: 'Sezonlar ve Galeri', adimlar: [
    { baslik: 'Sezonlar ve Galeri', metin: 'Takımın geçmiş sezonları: kaptanlar, araç, sonuç ve fotoğraflar.' },
    { hedef: { s: '.ana button.blok' }, baslik: 'Sezon kartları', metin: 'Bir sezona tıklayınca o sezonun sayfası açılır: kadro, araç, sonuç ve galeri.' },
    { hedef: dugme('Geçmiş sezon ekle'), baslik: 'Geçmiş sezon ekle', metin: 'Uygulamadan önceki yılları da ekleyebilirsin: kaptan, araç, sonuç, kadro ve fotoğraflar.', ana: true },
    { hedef: blok('Galeri'), baslik: 'Galeri', metin: 'Bütün sezonların fotoğrafları. Sezona göre süzebilirsin.' },
  ] },
  kaptan: { ad: 'Kaptan Paneli', adimlar: [
    { baslik: 'Kaptan Paneli', metin: 'Takımı yönettiğin yer. Kaptanlar her şeyi, yetki verilen üyeler yalnız kendi yetkisindeki bölümleri görür.' },
    { hedef: { s: '.ana .ust .secici, .ana .secici' }, baslik: 'Birim seçici', metin: 'Hangi birimi gördüğünü seçersin. "Tüm takım" herkesi gösterir.', ana: true },
    { hedef: sekme('Yoklama'), baslik: 'Yoklama', metin: 'Soldan çalışmayı seç, herkes için Geldi / Geç / Gelmedi işaretle. Geç gelene kaç dakika, gelmeyene neden yazılır. Önceden "Gelemem" diyenler nedenleriyle işaretli gelir. Kendi yazdığın süre ya da neden Enter\'a basınca baloncuk olur, sonra tek tıkla seçersin.' },
    { hedef: dugme('Excel\'e aktar'), baslik: 'Excel\'e aktar', metin: 'Seçtiğin çalışmaların ya da tarih aralığının yoklamasını Excel dosyası olarak indirir. Her birim ayrı sayfada, geç kalma ve gelmeme nedenleriyle.' },
    { hedef: dugme('Hepsi geldi'), baslik: 'Hızlı işaretleme', metin: 'Önce "Hepsi geldi"ye bas, sonra sadece gelmeyenleri değiştir. Kaydettikten sonra "Düzenle" ile yeniden açabilirsin.' },
    { hedef: sekme('Görevler'), baslik: 'Görevler', metin: 'Kişiye ya da birime görev ver, son gün ve adım ekle. Görevler Yapılacak, Yapılıyor, Kontrolde ve Bitti sütunlarında durur; kontroldekileri sen onaylarsın.' },
    { hedef: sekme('Raporlar'), baslik: 'Raporlar', metin: 'Üyelerin haftalık raporları. Bu hafta rapor yazmayanlar ayrıca listelenir.' },
    { hedef: sekme('Aktiflik'), baslik: 'Aktiflik', metin: 'Katılım sıralaması: kim kaç çalışmaya geldi, kaç görev bitirdi, kaç rapor yazdı.' },
    { hedef: sekme('Takvim'), baslik: 'Takvim', metin: 'Çalışma ve online toplantı planla. Toplantı bağlantısı (Meet, Zoom, Teams) eklenince takvimde mor görünür.' },
    { hedef: sekme('Duyuru'), baslik: 'Duyuru', metin: 'Duyuruyu tüm takıma ya da tek birime yazarsın. Birim duyurusunu sadece o birim ve kaptanlar görür.' },
    { hedef: dugme('Sezon ayarları'), baslik: 'Sezon ayarları', metin: 'Takım bilgileri, kurallar, araç ve yarışma tarihleri, sezonlar, emojiler, üyeler ve davet kodları, roller, kanallar ve etkinlik kaydı.', ana: true },
  ] },
  kanal: { ad: 'Kanal', adimlar: [
    { baslik: 'Kanallar', metin: 'Takımın sohbetleri. Genel kanalı herkes görür, birim kanallarını o birim ve kaptanlar.' },
    { hedef: { s: '.ana .yazma' }, baslik: 'Mesaj yaz', metin: '@ yazınca kişi ve roller listelenir: @Enes, @Elektronik, @Kaptanlar ya da @herkes. Seçtiğin etiket renkli kutucuk olur. : ile emoji ararsın.' },
    { hedef: { s: '.arti-btn' }, baslik: '+ menüsü', metin: 'Dosya ya da fotoğraf yükle (Dosya Arşivi\'ne de düşer), anket aç, test kaydı ekle, mesajı ileri bir saate zamanla ya da sesli mesaj kaydet.' },
    { hedef: { s: '.ana .mesaj, .ana .metin' }, baslik: 'Mesajlar', metin: 'Mesajın üstüne gelince tepki, yanıt ve menü çıkar. Sağ tıkla sabitleyebilir, kopyalayabilir ya da kendi mesajını silebilirsin. Ankette "Oyları görüntüle" kimin neye oy verdiğini gösterir.' },
    { hedef: { s: '.ana .kanal-arac' }, baslik: 'Kanal araçları', metin: 'Bildirim ayarı (hepsi, sadece etiketler, hiçbiri), sabitlenen mesajlar, üye listesi ve kanal içinde arama.' },
    { hedef: { s: '.uye-panel, .ana .kanal-arac' }, baslik: 'Üye listesi', metin: 'Üye düğmesiyle açılır. Takım kaptanı, birim kaptanları ve çalışma alanlarına göre üyeler. Çevrim dışı olanlar en altta. Birine tıklayınca profil kartı açılır.' },
  ] },
  duyurular: { ad: 'Duyurular', adimlar: [
    { baslik: 'Duyurular', metin: 'Kaptanların resmi duyuruları. Sohbet kanalı değildir, sadece okunur.' },
    { hedef: { s: '.ana input.alan' }, baslik: 'Duyuru yaz', metin: 'Başlık, metin ve hedef (tüm takım ya da tek birim). Birim duyurusunu sadece o birim, kaptanlar ve sen görürsün.', kaptan: true },
    { hedef: dugme('Gördüm'), baslik: 'Gördüm', metin: 'Duyuruyu okuduğunu belirtir. Kaptanlar kimin gördüğünü takip eder.' },
  ] },
  kurallar: { ad: 'Takım kuralları', adimlar: [
    { baslik: 'Takım kuralları', metin: 'Takımın çalışma kuralları: yoklama, rapor, atölye güvenliği, dosyalar ve iletişim. Takıma katılan herkes bir kez okur.' },
    { hedef: { s: '.ana h3' }, baslik: 'Bölümler', metin: 'Kurallar başlıklara ayrılmış. Takım kaptanı Sezon ayarları > Takım kuralları\'ndan düzenler.' },
  ] },
}

export const sayfaTurAnahtari = (sayfa: string, kanal?: string) =>
  sayfa === 'kanal' ? (kanal === 'duyurular' ? 'duyurular' : kanal === 'kurallar' ? 'kurallar' : 'kanal') : sayfa

/** Hedef elemanı bulur: seçiciye uyan ve (varsa) yazıyı içeren ilk görünür eleman */
export function hedefBul(h?: Hedef): Element | null {
  if (!h) return null
  for (const el of document.querySelectorAll(h.s)) {
    if (h.t && !(el.textContent ?? '').includes(h.t)) continue
    const son = h.blok ? el.closest('.blok') ?? el : el
    const r = son.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return son
  }
  return null
}
