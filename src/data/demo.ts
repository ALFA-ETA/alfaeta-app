// Demo verisi: gerçek isimler temsilidir, sayılar örnektir.
// Tarihler bugüne göre üretilir, böylece demo her gün açıldığında güncel görünür.

import type { SiteArac, SiteSlayt } from './siteIcerik'
import type { SiteSponsor } from './sponsorlar'
import { ttrBos, type Bolum as TTRBolum } from './ttr'

export type BirimId = 'genel' | 'elektronik' | 'mekanik' | 'kompozit' | 'sosyal'
export type Rol = 'ana' | 'kaptan' | 'uye'
export type Durum = 'on' | 'idle' | 'dnd' | 'off'

export interface Birim { id: BirimId; ad: string; kisa: string; renk: string; ikon: string }
export interface BannerKonum { x: number; y: number; olcek: number; aci?: number }
export interface UyeGorunum {
  tema?: 'acik' | 'koyu' | 'sistem'
  ton?: string
  canlilik?: number
  renkSurum?: number
  yazi?: 'kucuk' | 'normal' | 'buyuk'
  yan?: 'sol' | 'sag'
  renkliYan?: boolean
  dil?: 'tr' | 'en'
  bildirim?: { duyuru: boolean; gorev: boolean; toplanti: boolean; mesaj: boolean; etiket?: boolean; ses: boolean }
  uygulamaDurumu?: boolean
  projeGoster?: boolean
  kisayollar?: Record<string, string | undefined>
  sayfaKisayol?: boolean
  pitMod?: 'atolye' | 'pist' | 'yonetim'
  kanalTercih?: { kanal: Record<string, { secim: 'hepsi' | 'etiket' | 'hic'; sessizBitis?: number }>; sabit: string[] }
  sesAcik?: boolean
  zetaSeviye?: 'hizli' | 'dengeli' | 'pro'
  okunanBildirim?: string[]
  okunanKanal?: Record<string, number>
  okunanKanalZaman?: Record<string, string>
  turGoruldu?: string[]
  tamSync?: boolean
  guncelleme?: number
}
export interface UyeBaglanti {
  linkedin?: string
  github?: string
  web?: string
  uygulamadaGoster?: boolean
  sitedeGoster?: boolean
}
export interface UyeSiteProfil {
  /** Üç izin de tek yerde durur (Üye Kartları > Kartımı düzenle ve taahhütnamenin açık rıza adımı). Yalnız true izin sayılır. */
  gorunsun?: boolean
  fotoIzin?: boolean
  sosyalIzin?: boolean
  foto?: string
  bio?: string
  /** Kartta görünsün diye üyenin ayrıca yazdığı mail. Giriş maili (Uye.mail) siteye hiç gitmez */
  eposta?: string
}
export interface Uye {
  id: string; ad: string; birim: BirimId; rol: Rol; etiketler: string[]; katilis: number
  durum: Durum; uygulama?: string; uygulamaDk?: number; proje?: string; mail?: string; donduruldu?: boolean; ayrildi?: string; ayrilisDurum?: KadroDurum; ayrilisNot?: string; silinecek?: string; sonGorulme: string; aktifGun: number; bio?: string; foto?: string; banner?: string; bannerKonum?: BannerKonum; dogum?: string; okul?: { fakulte: string; bolum: string }
  gecmis?: { sezon: string; birim: string; rol: string }[]
  /** Aydınlatma metnini okuduğu sürüm ve zaman (src/gizlilik.tsx) */
  aydinlatma?: { surum: number; zaman: string }
  /** ZETA'ya yazdıklarının yurt dışındaki yapay zekâ hizmetlerine gitmesine açık rızası; geri alınca silinir */
  zetaIzin?: { surum: number; zaman: string }
  /** Geçmiş sezonların rozetleri: sezon adı -> rozet listesi. Kademeli rozet "gorev:3", tek seferlik "ilk-rapor" biçiminde */
  sezonRozetler?: Record<string, string[]>
  /** Başka birimlerin de profil kartında rozetleri doğru görebilmesi için kendi hesapladığı rozet sayaç özeti. "sezon" anahtarı sayıların ait olduğu sezonun başlangıç yılıdır */
  rozetOzet?: Record<string, number>
  /** Kullanıcının cihazlar arası eşitlenen görünüm ve kişisel tercihleri */
  gorunum?: UyeGorunum
  /** Discord tarzı harici profil bağlantıları (LinkedIn, GitHub, portföy) */
  baglantilar?: UyeBaglanti
  /** Üye kartı (Üye Kartları sayfası ve alfaeta-web): kart fotoğrafı, tanıtım ve site onayı. gorunsun yalnızca true ise sitede görünür */
  siteProfil?: UyeSiteProfil
  /** Yalnızca çalışma anında Realtime Presence ile doldurulur: en son etkin cihaz telefon/tablet mi? */
  mobil?: boolean
  /** Mezun / eski üye hesabı: yalnızca arşiv, sezonlar, ekip ve kendi profilini görür */
  mezun?: boolean
}
export const mezunMu = (u?: Pick<Uye, 'mezun' | 'etiketler'> | null): boolean => Boolean(u && (u.mezun || u.etiketler?.includes('Mezun')))
export interface Gorev {
  id: string; baslik: string; aciklama?: string; atayan: string; atanan: string; son: string; durum: 'bekliyor' | 'bitti'; bitis?: string
  /** Ortak görevlerde aynı gruba ait satırları bağlar */
  grup?: string
  /** Ortak görevde atanan tüm üyelerin kimlikleri */
  ekip?: string[]
  /** Test göreviyse Test Günlüğü'ne bağlı birim ve alt sistem (test kaydı girilmeden bitirilemez) */
  test?: { birim: BirimId; altSistem: string }
  /** Bitmemiş görevin aşaması: yok = yapılacak. "Bitti" ayrıca durum alanındadır (eski kayıtlar ve sürümler onu okur) */
  asama?: 'yapiliyor' | 'kontrol'
  /** Aşamanın son değiştiği an (kontrole gönderilme bildirimi için) */
  asamaZaman?: string
  adimlar?: GorevAdim[]
  yorumlar?: GorevYorum[]
  /** Bitmesi beklenen başka görevin anahtarı (gorevAnahtar) */
  bekler?: string
  /** Bu iş için gereken malzemelerin kimlikleri */
  gerekli?: string[]
  /** Kaptan görevi kontrolden geri gönderdi (notu yorumlarda durur) */
  iade?: { kisi: string; zaman: string }
  /** Kaptanın son hatırlatması: atanan kişinin bildirimlerinde çıkar */
  hatirlatma?: { kisi: string; zaman: string }
}
export interface GorevAdim { id: string; ad: string; tamam?: boolean }
export interface GorevYorum { id: string; kisi: string; zaman: string; metin: string }
export type GorevAsama = 'bekliyor' | 'yapiliyor' | 'kontrol' | 'bitti'
/** Ortak görevde her üyenin ayrı satırı vardır; hepsini tek iş sayan anahtar */
export const gorevAnahtar = (g: Pick<Gorev, 'id' | 'grup'>) => g.grup ?? g.id
/** Üyenin bir çalışmaya verdiği yanıt. Nedeni yalnız kendisi ve kaptanlar okur. id = etkinlik_uye */
/** Sponsor adayı (0025). mail: hazırlanan metin (imzasız), gonderimler: okul hesabından gidenler (ilk mail + tek hatırlatma) */
export interface SponsorAday {
  id: string; firma: string; birim: BirimId; sorumlu: string; durum: 'yazilacak' | 'yazildi' | 'gorusuluyor' | 'oldu' | 'olmadi'
  /** Firmadaki kişi ve iş iletişimi: ZETA'ya gönderilmez */
  ilgili?: string; telefon?: string; eposta?: string
  /** Firmanın verebileceği destek; istek ise bizim talep ettiğimiz. temas: son iletişime geçme günü (mail gönderilince kendiliğinden dolar) */
  destek?: string; temas?: string; web?: string; istek?: string; /** İsteneni araçta nerede kullanacağımız ve neden bu firma: mail kalıbını doldurur */ kullanim?: string; neden?: string; not?: string; ekleyen: string; zaman: string
  mail?: { konu: string; metin: string; durum: 'taslak' | 'onayda'; yazan: string; iade?: { kisi: string; metin: string; zaman: string } }
  gonderimler?: { /** Uygulamadan gittiyse sıradaki kaydı (0026) */ id?: string; kisi: string; tarih: string; konu: string; metin: string; /** Uygulamadan eklenen dosyanın adı */ ek?: string }[]
}
/** Kaptanın onaylayıp sıraya koyduğu mail. durum'u sunucu ilerletir (0026); geri: mail geri döndü ya da firma cevap yazdığı için durdu */
export interface SponsorGonderim {
  id: string; aday: string; tur: 'mail' | 'yanit'; yazi?: string; kime: string; konu: string; metin: string; imza: string; kisi: string; zaman: string
  durum: 'bekliyor' | 'gonderiliyor' | 'gonderildi' | 'hata' | 'geri'; hata?: string
  /** Birimin tanıtım dosyası; imza: betiğin dosyayı indirebildiği yedi günlük izin */
  ek?: { ad: string; ref: string; imza: string }
}
/** Sponsor maili kalıbı; {firma} gibi yerler mail açılınca dolar (src/sponsorKalip.ts) */
export interface MailKalip { konu: string; metin: string }
/** Birimin ilk maile eklenen sunumu ve portfolyo sayfası */
export interface SponsorTanitim { ek?: Ek; portfolyo?: string }
/** Firmanın cevabı ve bizim yanıtımız. Ayrı tablodadır: yalnız kaptanlar ve firmayla iletişime geçen üye okur (0025) */
export interface SponsorYazi {
  id: string; aday: string; tur: 'gelen' | 'giden'; metin: string; kisi: string; zaman: string
  /** Yalnız giden yanıtta */
  durum?: 'taslak' | 'onayda' | 'gonderildi'; iade?: { kisi: string; metin: string; zaman: string }
}
export interface CalismaYaniti { id: string; etkinlik: string; uye: string; yanit: 'gelir' | 'gelmez'; neden?: string; zaman: string }
export const gorevTesti = (v: { testler: Test[] }, g: Gorev): Test | undefined =>
  v.testler.find((t) => t.gorevGrup && t.gorevGrup === (g.grup ?? g.id))
export const gorevBittiMi = (v: { gorevler: Gorev[]; testler: Test[] }, g: Gorev): boolean =>
  g.durum === 'bitti' || (!!g.grup && v.gorevler.some((x) => x.grup === g.grup && x.durum === 'bitti')) || !!gorevTesti(v, g)
export const gorevAsama = (v: { gorevler: Gorev[]; testler: Test[] }, g: Gorev): GorevAsama =>
  gorevBittiMi(v, g) ? 'bitti' : g.asama ?? 'bekliyor'
export const gorevBitisTarihi = (v: { gorevler: Gorev[]; testler: Test[] }, g: Gorev): string | undefined =>
  g.bitis ?? (g.grup ? v.gorevler.find((x) => x.grup === g.grup && x.bitis)?.bitis : undefined) ?? gorevTesti(v, g)?.tarih
export interface Ek { ad: string; tur: 'pdf' | 'gorsel' | 'tablo' | 'cad' | 'belge'; boyut: string; /** Resim ve videoların küçük görseli (depo referansı) */ kucuk?: string; /** Ekleyen üye ve an (YYYY-AA-GGTSS:DD), görüntüleyicide gösterilir */ yukleyen?: string; yuklendi?: string; /** Dosyanın depodaki yeri (depo.ts: idb: ya da sb:). Eski demo kayıtlarında yok. */ ref?: string }
export interface Rapor { id: string; uye: string; tarih: string; calisma?: string; metin: string; ekler: Ek[] }
export interface Etkinlik {
  id: string; tarih: string; saat: string; bitis: string; baslik: string; birim: BirimId; toplanti?: boolean
  /** Takım etkinliği (yemek, gezi, kutlama): takvimde koyu sarı görünür, yoklamaya girmez */
  etkinlik?: boolean
  yer?: string; link?: string; gundem?: string; duzenleyen: string; katilimci: BirimId | 'kaptanlar'
  /** Planlayanın bildirim seçimi: hemen haber ver, 15 dk önce, başlarken (yoksa hepsi açık) */
  hatirlat?: { simdi: boolean; onbes: boolean; baslarken: boolean }
  /** Tekrarlayan kayıt: aynı seriden gelenler aynı değeri taşır, her tarih ayrı kayıttır (src/tekrar.tsx) */
  seri?: string
}
/** Üyenin "Hata bildir" kaydı. ekran: depo referansı (sb: ya da idb:), yoksa boş. */
export interface HataBildirimi { id: string; yazar: string; zaman: string; metin: string; sayfa: string; surum: string; ekran?: string }
export interface Duyuru { id: string; yazar: string; zaman: string; baslik: string; metin: string; hedef: BirimId; gordum: string[] }
export interface KuralGuncellemeOzet {
  id: string
  sezon: string
  oncekiSezon?: string
  baslik: string
  ozet: string
  degisiklikSayisi: number
  kritikSayisi: number
  belgeSayisi?: number
  elektronikPrUrl?: string
}
export interface Mesaj { id: string; kanal: string; yazar: string; zaman: string; metin: string; duzenlendi?: boolean; yanit?: { id: string; yazar: string; metin: string }; ek?: Ek; tepki?: number; tepkiler?: Record<string, string[]>; dogumGunu?: string; hosGeldin?: string; kuralGuncelleme?: KuralGuncellemeOzet; sabit?: boolean; anket?: Anket; ses?: string; sesVeri?: string; sesDalga?: number[]; zamanli?: string }
export interface Anket { soru: string; secenekler: { ad: string; oy: string[] }[] }
export interface RolTanim { id: string; ad: string; renk: string; emoji?: string; ayri: boolean; izinler: string[]; kilitli?: boolean; oto?: { rol: Rol; birim?: BirimId }; uyeler?: string[]; /** Çalışma alanı rolü (BMS, Fren Sistemi…): üyelik kişinin alan etiketinden gelir */ alan?: BirimId }
export type KayitTur = 'rapor' | 'gorev' | 'yoklama' | 'duyuru' | 'rol' | 'kanal' | 'davet' | 'uye' | 'emoji' | 'kural' | 'takvim' | 'hesap' | 'malzeme' | 'sezon' | 'arac' | 'ttr' | 'test' | 'dosya'
export interface Kayit { id: string; kisi: string; tur: KayitTur; metin: string; zaman: string; detay?: string }
export interface TakimEmoji { id: string; ad: string; resim: string; ekleyen: string }
/** min/max girilirse değer otomatik "uygun / uygun değil" diye işaretlenir */
export interface Olcum { ad: string; deger: string; not?: string; birim?: string; min?: string; max?: string }
export interface TestGecmis { zaman: string; kisi: string; metin: string; durum?: Test['sonuc'] }
export interface Test {
  id: string; tarih: string; baslik: string; altSistem: string; birim: BirimId; tur: 'test' | 'ariza'
  sonuc: 'basarili' | 'sorunlu' | 'acik' | 'inceleniyor' | 'cozuldu'; yapanlar: string[]; amac: string; olcumler: Olcum[]; ekler: Ek[]; sorun?: string; cozum?: string
  // Test ayrıntıları
  saat?: string; cihazlar?: string; kosullar?: string; adimlar?: string[]; sonrakiAdim?: string; iliskili?: string
  // Arıza ayrıntıları
  nerede?: 'test' | 'surus' | 'atolye' | 'yaris'; onem?: 'dusuk' | 'orta' | 'yuksek' | 'kritik'; belirtiler?: string; olasiNeden?: string; geciciOnlem?: string; sorumlu?: string
  /** Test göreviyle ilişkiliyse görevin grup (veya id) anahtarı */
  gorevGrup?: string
  /** Hızlı arıza kaydı: alt sistem ve diğer ayrıntılar henüz tamamlanmadı */
  eksik?: boolean
  gecmis?: TestGecmis[]
}
/** klasor: birim id, 'rapor' (rapor eki, yükleyenin birimine düşer) ya da 'ttr'. sezon yoksa aktif sezon. */
export interface Dosya { id: string; ad: string; klasor: string; tur: Ek['tur']; boyut: string; ref?: string; kucuk?: string; yukleyen: string; /** Üye hesabı silinse bile arşivde kişi adı ve klasörü korunsun */ yukleyenAd?: string; tarih: string; /** Yüklenme saati (SS:DD) */ saat?: string; rapor?: string; sezon?: string; alan?: string; /** Arşiv durum etiketi (ör. Güncel, Eski tasarım, Referans) */ etiket?: string; /** Metin/kod/CSV/PDF dosyalarından çıkarılan kısa içerik özeti (ZETA araması için) */ ozet?: string }
/** Geçmiş sezon kadrosundaki kişi: hesabı varsa uye alanıyla hesaba bağlıdır, yoksa sadece isim kaydıdır. */
export type KadroDurum = 'tam' | 'yari' | 'ayrildi'
export const KADRO_DURUM: Record<KadroDurum, string> = { tam: 'Sezon boyu', yari: 'Yarı dönemde ayrıldı', ayrildi: 'Sezon içinde ayrıldı' }
/** siteOnay: hesabı olmayan kişinin adının sitede görünmesine onay verdiğini kaptan işaretler */
export interface KadroKisi { siteOnay?: boolean; id: string; ad: string; birim: BirimId; rol: 'kaptan' | 'birimKaptani' | 'uye' | 'pilot'; uye?: string; gorev?: string; durum?: KadroDurum; not?: string }
export const KADRO_ROL: Record<KadroKisi['rol'], string> = { kaptan: 'Takım Kaptanı', birimKaptani: 'Birim Kaptanı', uye: 'Üye', pilot: 'Pilot' }
export interface TaahhutnameSablon { ad: string; ref: string; yukleyen?: string; tarih?: string }
export interface PistKontrolOge { id: string; ad: string; birim: BirimId; tamam: boolean; onaylayan?: string }
export const VARSAYILAN_PIST_KONTROL: PistKontrolOge[] = [
  { id: 'pk-fren', ad: 'Fren testi & hidrolik kaçak kontrolü', birim: 'mekanik', tamam: false },
  { id: 'pk-imd', ad: 'İzolasyon izleme (IMD) ve yüksek gerilim kesme', birim: 'elektronik', tamam: false },
  { id: 'pk-bms', ad: 'BMS koruma eşikleri & acil stop (E-Stop) butonları', birim: 'elektronik', tamam: false },
  { id: 'pk-dir', ad: 'Direksiyon boşluğu, rot ve süspansiyon bağlantıları', birim: 'mekanik', tamam: false },
  { id: 'pk-aydin', ad: 'Far, sinyal, fren lambası ve korna çalışması', birim: 'elektronik', tamam: false },
  { id: 'pk-bat', ad: 'Batarya kutusu ve kablo demeti mekanik sabitlemesi', birim: 'kompozit', tamam: false },
  { id: 'pk-tel', ad: 'Telemetri, CAN haberleşme ve veri kaydı testi', birim: 'elektronik', tamam: false },
  { id: 'pk-lastik', ad: 'Lastik basınçları ve bijon tork kontrolü', birim: 'mekanik', tamam: false },
  { id: 'pk-guv', ad: 'Yangın söndürücü, yalıtımlı eldiven ve pilot ekipmanı', birim: 'genel', tamam: false },
  { id: 'pk-ttr', ad: 'TTR, elektrik şeması ve teknik kontrol belgeleri hazır', birim: 'genel', tamam: false },
]
/** Web sitesindeki haber. Yalnız burada kayıtlı olanlar yayındadır; takım duyuruları siteye gitmez. */
export interface SiteHaber { id: string; tarih: string; baslik: string; metin: string; gorsel?: string; baglanti?: string }
export interface Sezon { id: string; ad: string; aktif: boolean; /** Bu sezona geçildiği an (YYYY-AA-GGTSS:DD): rozet sayaçları buradan başlar */ baslangic?: string; kaptan: string; arac?: string; sonuc?: string; uyeSayisi?: number; aciklama?: string; kadro?: KadroKisi[]; yarisma?: string; takvimNot?: string; teslimler?: Teslim[]; sinavlar?: SinavHaftasi[]; pistKontrol?: PistKontrolOge[]; aracModu?: AracKurulum; taahhutnameSablon?: TaahhutnameSablon; ozet?: { ad: string; deger: string }[] }
/** Sezonun yarışma takvimi. yaris=true olan tarih Bugün'deki "Yarış haftasına" sayacını besler. */
/** Takvimde görünen sınav dönemi (vize, final). bas ve son dahildir. */
export interface SinavHaftasi { id: string; ad: string; bas: string; son: string }
export interface Teslim { id: string; ad: string; tarih: string; renk: string; yaris?: boolean }
// 2027 takvimi açıklanmadı, 2026 takvimine göre tahmini. Kaptan Sezon ayarları > Araç ve yarışma'dan değiştirir.
export const VARSAYILAN_TESLIMLER: Teslim[] = [
  { id: 'basvuru', ad: 'Başvuru', tarih: '2027-03-23', renk: '#6B7280' }, { id: 'video', ad: 'Tanıtım videosu', tarih: '2027-05-03', renk: '#B54AC4' },
  { id: 'ttr', ad: 'Teknik Tasarım Raporu (TTR)', tarih: '2027-05-12', renk: '#E0313B' }, { id: 'onay', ad: 'Teknik onay videosu', tarih: '2027-08-07', renk: '#3E7BE0' },
  { id: 'yaris', ad: 'Yarış haftası', tarih: '2027-08-23', renk: '#2E9E5B', yaris: true },
]
export const VARSAYILAN_YARISMA = 'TEKNOFEST Elektromobil'
export const VARSAYILAN_TAKVIM_NOT = '2026 takvimine göre tahmini, resmi takvim gelince güncellenir'
/** Aktif sezon; veri bozuksa ya da hiç aktif sezon yoksa ilk sezona, o da yoksa boş bir sezona düşer (çökmesin). */
/** Araç Modu kurulumu (Sezon ayarları > Araç Modu). durum 'atolye' iken uygulama atölye bekleme ekranını gösterir. */
export interface AracKurulum {
  durum: 'atolye' | 'hazir'; ad: string; seri: number; paralel: number; modul: number; kimya: string
  bms: string; surucu: string; motor: string; akimSinir: number; hizSinir: number; baglanti: 'lora' | 'usb' | 'wifi'
  model?: { dosya: string; boyut: number; tarih: string; ornek?: boolean }
  kuran?: string; kurulumTarih?: string; bulunan?: string[]
  parcalar?: AracParca[]
  /** Votol sürücü ayarları (son okunan/yazılan), sürücü başına alan → değer */
  votol?: Partial<Record<'sol' | 'sag', Record<string, number>>>
  /** TEKNOFEST teknik kontrol (scrutineering) hazırlık maddeleri */
  teknikKontrol?: TeknikKontrolMadde[]
  /** Araç hedef toplam kütlesi (kg) */
  hedefKutleKg?: number
  /** Alt sistem bazında kütle (ağırlık) bütçesi */
  kutleButce?: KutleKalem[]
  /** Birimler arası fiziksel/elektriksel arayüz (ICD) kayıtları */
  arayuzler?: ArayuzKayit[]
}
export type KontrolDurum = 'bekliyor' | 'risk' | 'hazir' | 'onayli'
export interface TeknikKontrolMadde {
  id: string; kural: string; baslik: string; birim: BirimId; durum: KontrolDurum
  kanit?: string; sorumlu?: string; guncelleyen?: string; tarih?: string
}
export interface KutleKalem {
  id: string; ad: string; birim: BirimId; hedefKg: number; gercekKg?: number; not?: string; tarih?: string
}
export type ArayuzDurum = 'taslak' | 'onayli' | 'degisti'
export interface ArayuzKayit {
  id: string; baslik: string; veren: BirimId; alan: BirimId; deger: string; durum: ArayuzDurum; not?: string; guncelleyen?: string; tarih?: string
}
export const VARSAYILAN_TEKNIK_KONTROL: TeknikKontrolMadde[] = [
  { id: 'tk1', kural: 'Böl.2 4.e', baslik: 'İki acil stop butonu (iç + dış), kontaktör bobinini keser', birim: 'elektronik', durum: 'risk', kanit: '2026 şemasında ana hattaydı — 2027 kontaktör zinciri doğrulanacak' },
  { id: 'tk2', kural: 'Böl.2 4.e.viii', baslik: 'Acil stop basıldığında AKS ve tahrik enerjisi kesilir', birim: 'elektronik', durum: 'bekliyor' },
  { id: 'tk3', kural: 'Böl.3 6.d.ii', baslik: 'BMS kritik arızada flaşör + 80 dB sesli uyarı', birim: 'elektronik', durum: 'bekliyor' },
  { id: 'tk4', kural: 'Böl.3 6.d.iii', baslik: 'BMS sıcaklık koruması (55 °C uyarı / 70 °C kesme)', birim: 'elektronik', durum: 'bekliyor' },
  { id: 'tk5', kural: 'Böl.3 8.xi', baslik: 'Şarjı BYS yönetir (BMS ↔ OBC köprüsü) + şarjda hareket kilidi (4.p)', birim: 'elektronik', durum: 'risk', kanit: 'Daly → AKS → OBC köprüsü test edilecek' },
  { id: 'tk6', kural: 'Böl.3 3', baslik: 'Toplam motor gücü ≤ 5 kW (sürücü akım limiti + sigorta uyumlu)', birim: 'elektronik', durum: 'bekliyor' },
  { id: 'tk7', kural: 'Böl.2 4.g/k', baslik: 'Kablo kesitleri 5×/7× kuralına uygun + A4 elektrik şeması araçla birebir', birim: 'elektronik', durum: 'bekliyor' },
  { id: 'tk8', kural: 'Böl.3 6.d.iv', baslik: 'Batarya paketi yanmaz ayırıcılar + servis bağlantı kesici (MSD)', birim: 'elektronik', durum: 'bekliyor' },
  { id: 'tk9', kural: 'Böl.3 9.2', baslik: 'Telemetri tek yönlü (araca komut yok, modem yasağına uygun LoRa)', birim: 'elektronik', durum: 'hazir', kanit: 'E22 LoRa 868 MHz tek yönlü' },
  { id: 'tk10', kural: 'Böl.2 4', baslik: 'İzolasyon İzleme Cihazı (İİC/IMD) paket +/− bağlı ve alarm verir', birim: 'elektronik', durum: 'bekliyor' },
  { id: 'tk11', kural: 'Böl.2 7.a', baslik: 'Gaz pedalı ayakla kumandalı ve bırakılınca kendiliğinden geri döner', birim: 'mekanik', durum: 'bekliyor' },
  { id: 'tk12', kural: 'Böl.2', baslik: 'Hidrolik fren kilit testi ve direksiyon boşluk/dönüş yarıçapı', birim: 'mekanik', durum: 'bekliyor' },
  { id: 'tk13', kural: 'Böl.2', baslik: 'Roll cage kaynak, bağlantı ve pilot baş üstü boşluğu kontrolü', birim: 'mekanik', durum: 'bekliyor' },
  { id: 'tk14', kural: 'Böl.2', baslik: 'Kapı açılma/kilit, 4-5 nokta emniyet kemeri ve pilot tahliye (< 15 sn)', birim: 'kompozit', durum: 'bekliyor' },
]
export const VARSAYILAN_KUTLE: KutleKalem[] = [
  { id: 'kg1', ad: 'Batarya paketi ve kutusu', birim: 'elektronik', hedefKg: 32 },
  { id: 'kg2', ad: 'Motorlar ve sürücüler (2× göbek + 2× Votol)', birim: 'elektronik', hedefKg: 18 },
  { id: 'kg3', ad: 'AKS, BMS, OBC, kontaktör ve kablo demeti', birim: 'elektronik', hedefKg: 10 },
  { id: 'kg4', ad: 'Şasi ve roll cage', birim: 'mekanik', hedefKg: 42 },
  { id: 'kg5', ad: 'Süspansiyon, direksiyon, fren ve tekerlekler', birim: 'mekanik', hedefKg: 34 },
  { id: 'kg6', ad: 'Gövde kabuğu ve kapılar', birim: 'kompozit', hedefKg: 28 },
  { id: 'kg7', ad: 'Koltuk, kemer, cam ve iç donanım', birim: 'kompozit', hedefKg: 16 },
]
export const VARSAYILAN_ARAYUZLER: ArayuzKayit[] = [
  { id: 'ic1', baslik: 'Batarya kutusu dış ölçüsü ve montaj delikleri', veren: 'elektronik', alan: 'mekanik', deger: 'Ölçü netleştirilecek (16S/18S kararına bağlı)', durum: 'taslak' },
  { id: 'ic2', baslik: 'AKS kutusu yerleşimi ve kablo geçiş deliği', veren: 'elektronik', alan: 'kompozit', deger: 'IP54 kutu, sürücü koltuğu arkası', durum: 'taslak' },
  { id: 'ic3', baslik: 'Dış acil stop butonu kaporta kesimi', veren: 'elektronik', alan: 'kompozit', deger: 'Ø22 mm, sağ arka üst görünür nokta', durum: 'taslak' },
  { id: 'ic4', baslik: 'Votol sürücü soğutma plakası şasi montajı', veren: 'elektronik', alan: 'mekanik', deger: 'Alüminyum soğutucu plaka, hava akışı açık', durum: 'taslak' },
  { id: 'ic5', baslik: 'LoRa 868 MHz anten montaj noktası', veren: 'elektronik', alan: 'kompozit', deger: 'Karbon/metal gölgelemesiz üst nokta', durum: 'taslak' },
]
/** Araç parçası. Her birimin kaptanı kendi parçalarını girer (Araç ayarları). izleme: nasıl takip edilir. */
export type ParcaDurum = 'tasarim' | 'uretim' | 'takildi' | 'test'
export type Izleme = 'can' | 'sensor' | 'kontrol'
export interface AracParca { id: string; birim: BirimId; ad: string; yerli: boolean; model: string; durum: ParcaDurum; izleme: Izleme; olcum: string; guncelleyen?: string; tarih?: string }
export const PARCA_DURUM: Record<ParcaDurum, [string, string]> = { tasarim: ['Tasarımda', '#8E6B4A'], uretim: ['Üretimde', '#E0782E'], takildi: ['Araçta', '#3E7BE0'], test: ['Test edildi', '#2E9E5B'] }
export const IZLEME: Record<Izleme, [string, string]> = { can: ['CAN\'dan canlı', 'Elektronik kart zaten veri gönderiyor'], sensor: ['Ek sensörle canlı', 'Küçük sensör kartı ölçüp CAN\'a yazar'], kontrol: ['Kontrol listesi', 'Yarış öncesi elle kontrol edilir'] }
const P = (id: string, birim: BirimId, ad: string, yerli: boolean, model: string, durum: ParcaDurum, izleme: Izleme, olcum: string): AracParca => ({ id, birim, ad, yerli, model, durum, izleme, olcum })
export const VARSAYILAN_PARCALAR: AracParca[] = [
  P('p1', 'elektronik', 'Batarya paketi', true, '18S16P Li-ion, 9 modül', 'tasarim', 'can', 'Hücre gerilimi, modül sıcaklığı'),
  P('p2', 'elektronik', 'BMS', false, 'Daly 18S', 'tasarim', 'can', 'SOC, akım, hücre farkı, hatalar'),
  P('p3', 'elektronik', 'Motor sürücüler', false, '2× Votol EM100', 'tasarim', 'can', 'Akım, sürücü sıcaklığı, hata kodu'),
  P('p4', 'elektronik', 'Motorlar', false, '2× 2 kW arka göbek motoru', 'tasarim', 'can', 'Devir, motor sıcaklığı'),
  P('p5', 'elektronik', 'AKS (araç kontrol sistemi)', true, 'Yerli kart, STM32 (bu sezon komple yerli)', 'tasarim', 'can', 'Hata kayıtları, gaz, fren, acil durdurma'),
  P('p6', 'elektronik', 'İzolasyon izleme cihazı', true, 'Yerli', 'tasarim', 'can', 'İzolasyon direnci'),
  P('p7', 'elektronik', 'Telemetri', true, 'LoRa 868 MHz', 'tasarim', 'can', 'Sinyal gücü, paket kaybı'),
  P('p8', 'mekanik', 'Şasi', true, 'Alüminyum profil', 'tasarim', 'sensor', 'Titreşim ve darbe (IMU)'),
  P('p9', 'mekanik', 'Fren sistemi', false, 'Hidrolik disk', 'tasarim', 'sensor', 'Fren hattı basıncı'),
  P('p10', 'mekanik', 'Direksiyon', true, 'Kremayer', 'tasarim', 'sensor', 'Direksiyon açısı'),
  P('p11', 'mekanik', 'Tekerlekler ve lastikler', false, '', 'tasarim', 'kontrol', 'Lastik basıncı, bijon torku'),
  P('p12', 'mekanik', 'Roll cage', true, '', 'tasarim', 'kontrol', 'Kaynak ve bağlantı kontrolü'),
  P('p13', 'kompozit', 'Kabuk', true, 'Cam elyaf', 'tasarim', 'kontrol', 'Çatlak, bağlantı noktaları'),
  P('p14', 'kompozit', 'Kapı', true, '', 'tasarim', 'sensor', 'Kapı kapalı mı (mikro anahtar)'),
  P('p15', 'kompozit', 'Pilot koltuğu', true, '', 'tasarim', 'kontrol', 'Kemer ve bağlantılar'),
]
export const aracParcalari = (k?: AracKurulum) => k?.parcalar ?? VARSAYILAN_PARCALAR
export const VARSAYILAN_ARAC: AracKurulum = { durum: 'atolye', ad: '', seri: 18, paralel: 16, modul: 9, kimya: 'Li-ion NMC 21700', bms: 'Daly 18S', surucu: '2× Votol EM100', motor: '2× 2 kW arka göbek motoru', akimSinir: 25, hizSinir: 45, baglanti: 'lora' }
export const aracHazir = (z: Sezon) => z.aracModu?.durum === 'hazir'
export const aktifSezon = (v: { sezonlar: Sezon[] }): Sezon => v.sezonlar.find((z) => z.aktif) ?? v.sezonlar[0] ?? { id: AKTIF_SEZON, ad: '2026–27', aktif: true, kaptan: '' }
/** Aktif sezonu değiştirir; aktif sezon yoksa aktifSezon'un düştüğü sezonu (o da yoksa yeni boş sezonu) günceller, değişiklik kaybolmaz. */
export function aktifSezonGuncelle(l: Sezon[], f: (z: Sezon) => Sezon): Sezon[] {
  const z = aktifSezon({ sezonlar: l })
  return l.some((x) => x.id === z.id) ? l.map((x) => (x.id === z.id ? f(x) : x)) : [...l, f(z)]
}
/** Başlangıç yılından sezon kimliği ve adı: 2026 → { id: '2026-27', ad: '2026–27' } */
export const sezonKimlik = (y: number) => ({ id: `${y}-${String(y + 1).slice(2)}`, ad: `${y}–${String(y + 1).slice(2)}` })
export const sezonBasYil = (id: string) => Number(id.slice(0, 4))
export const sezonSinavlari = (z?: Sezon) => z?.sinavlar ?? []
export const sezonTeslimleri = (z?: Sezon) => z?.teslimler ?? VARSAYILAN_TESLIMLER
export interface GaleriFoto { id: string; sezon: string; aciklama: string; renk: string; resim?: string; tarih?: string; yukleyen?: string }
export type Goren = BirimId | 'kaptanlar'
export interface Kanal { id: string; ad: string; ikon: string; renk: string; birim?: BirimId; gorenler?: Goren[]; tur: 'kurallar' | 'duyuru' | 'sohbet'; ozel?: boolean; aciklama?: string; izinler?: KanalIzinler }
/** Kanal izin üzerine yazmaları: rol id (ya da '@herkes') → izin → izin ver / yasakla. Yazılmayan = varsayılan (/) */
export type KanalIzinler = Record<string, Record<string, 'evet' | 'hayir'>>

export const BIRIMLER: Birim[] = [
  { id: 'genel', ad: 'Genel', kisa: 'Genel', renk: '#E0313B', ikon: 'flag' },
  { id: 'elektronik', ad: 'Elektronik & Gömülü Yazılım', kisa: 'Elektronik', renk: '#2E9E5B', ikon: 'zap' },
  { id: 'mekanik', ad: 'Mekanik', kisa: 'Mekanik', renk: '#3E7BE0', ikon: 'cog' },
  { id: 'kompozit', ad: 'Kompozit', kisa: 'Kompozit', renk: '#E0782E', ikon: 'layers' },
  { id: 'sosyal', ad: 'Sosyal Medya', kisa: 'Sosyal Medya', renk: '#B54AC4', ikon: 'camera' },
]
export const TOPLANTI_RENK = '#7C5CE0'
/** Takım etkinlikleri: koyu, okunur bir sarı (dark goldenrod) */
export const ETKINLIK_RENK = '#B8860B'
export const birim = (id: BirimId) => BIRIMLER.find((b) => b.id === id)!

export const ALT_SISTEMLER: Record<string, string[]> = {
  elektronik: ['Motor Sürücü', 'Batarya', 'BMS', 'AKS', 'İzolasyon İzleme Cihazı', 'Telemetri', 'Yerleşik Şarj Birimi'],
  mekanik: ['Süspansiyon Sistemi', 'Direksiyon Sistemi', 'Fren Sistemi', 'Şasi/Rollcage Sistemi'],
  kompozit: ['Gövde/Kabuk', 'Kalıp', 'Yolcu Koltuğu', 'Batarya Kutusu', 'Kapı Paneli'],
  sosyal: ['Sosyal Medya', 'Tasarım'],
}

/** Demo sürümü mü: Supabase anahtarları yoksa uygulama örnek veriyle çalışır. Online sürümde örnek veri ve demo düğmeleri görünmez. */
export const DEMO = !(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

export const KANALLAR: Kanal[] = [
  { id: 'kurallar', ad: 'takım-kuralları', ikon: 'scroll-text', renk: '#6B7280', tur: 'kurallar' },
  { id: 'duyurular', ad: 'duyurular', ikon: 'megaphone', renk: '#E0313B', tur: 'duyuru' },
  { id: 'genel', ad: 'genel', ikon: 'message-square', renk: '#8E6BD6', tur: 'sohbet' },
  { id: 'elektronik', ad: 'elektronik', ikon: 'zap', renk: '#2E9E5B', birim: 'elektronik', tur: 'sohbet' },
  { id: 'mekanik', ad: 'mekanik', ikon: 'cog', renk: '#3E7BE0', birim: 'mekanik', tur: 'sohbet' },
  { id: 'kompozit', ad: 'kompozit', ikon: 'layers', renk: '#E0782E', birim: 'kompozit', tur: 'sohbet' },
  { id: 'sosyal', ad: 'sosyal-medya', ikon: 'camera', renk: '#B54AC4', birim: 'sosyal', tur: 'sohbet' },
]

// ---------- Tarih yardımcıları ----------
const bugun0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }
export const gunStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const gun = (fark: number) => { const d = bugun0(); d.setDate(d.getDate() + fark); return gunStr(d) }
export const zaman = (fark: number, saat: string) => `${gun(fark)}T${saat}`
export const bugunStr = () => gunStr(bugun0())
export const strTarih = (s: string) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d) }
/** Bu haftanın (Pazartesi başlangıçlı) belirli gününe göre fark: 0=Pzt ... 6=Paz */
const haftaGunu = (hafta: number, gunNo: number) => {
  const b = bugun0(); const bugunNo = (b.getDay() + 6) % 7
  return hafta * 7 + gunNo - bugunNo
}

export const AKTIF_SEZON = '2026-27'
export const SEZON_YILI = 2026
/** İçinde bulunulan sezonun başladığı yıl (sezon Eylül'de başlar); kıdem ve davet yılı bundan hesaplanır */
export const sezonYili = (d = new Date()) => Math.max(SEZON_YILI, d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1)

// Demo kişileri uydurmadır: repo herkese açık, gerçek üye adı yazma
export const UYELER: Uye[] = [
  { id: 'yusuf', ad: 'Yusuf Aksoy', birim: 'genel', rol: 'ana', etiketler: ['Takım Kaptanı'], katilis: 2024, durum: 'on', sonGorulme: 'şimdi', aktifGun: 6, bio: 'Alfa Eta 2026–27 takım kaptanı.',
    gecmis: [{ sezon: '2025–26', birim: 'Genel', rol: 'Kaptan Yardımcısı' }, { sezon: '2024–25', birim: 'Mekanik', rol: 'Üye' }] },
  { id: 'cengiz', ad: 'Cengiz Demir', birim: 'elektronik', rol: 'kaptan', etiketler: ['AKS'], katilis: 2024, durum: 'on', uygulama: 'KiCad', uygulamaDk: 74, proje: 'AKS_kart', sonGorulme: 'şimdi', aktifGun: 6,
    gecmis: [{ sezon: '2025–26', birim: 'Elektronik', rol: 'Üye' }, { sezon: '2024–25', birim: 'Elektronik', rol: 'Üye' }] },
  { id: 'hatice', ad: 'Hatice Yıldırım', birim: 'elektronik', rol: 'kaptan', etiketler: ['İzolasyon İzleme Cihazı'], katilis: 2025, durum: 'idle', sonGorulme: '20 dk önce', aktifGun: 5,
    gecmis: [{ sezon: '2025–26', birim: 'Elektronik', rol: 'Üye' }] },
  { id: 'mustafa', ad: 'Mustafa Çelik', birim: 'mekanik', rol: 'kaptan', etiketler: ['Şasi/Rollcage Sistemi', 'Pilot'], katilis: 2023, durum: 'on', uygulama: 'Fusion 360', uygulamaDk: 58, proje: 'Şasi v4', sonGorulme: 'şimdi', aktifGun: 5,
    gecmis: [{ sezon: '2025–26', birim: 'Mekanik', rol: 'Birim Kaptan Yrd.' }, { sezon: '2024–25', birim: 'Mekanik', rol: 'Üye' }, { sezon: '2023–24', birim: 'Mekanik', rol: 'Üye' }] },
  { id: 'gulsum', ad: 'Gülsüm Aydın', birim: 'kompozit', rol: 'kaptan', etiketler: ['Kalıp'], katilis: 2024, durum: 'off', sonGorulme: 'dün 22:10', aktifGun: 4,
    gecmis: [{ sezon: '2025–26', birim: 'Kompozit', rol: 'Birim Kaptan Yrd.' }, { sezon: '2024–25', birim: 'Kompozit', rol: 'Üye' }] },
  { id: 'enes', ad: 'Enes Kaya', birim: 'elektronik', rol: 'uye', etiketler: ['BMS', 'Batarya'], katilis: 2026, durum: 'on', uygulama: 'KiCad', uygulamaDk: 23, proje: 'BMS_kart', sonGorulme: 'şimdi', aktifGun: 5, bio: 'BMS ve batarya tarafındayım.' },
  { id: 'muhammed', ad: 'Muhammed Şahin', birim: 'elektronik', rol: 'uye', etiketler: ['BMS'], katilis: 2025, durum: 'on', sonGorulme: 'şimdi', aktifGun: 4, dogum: `2005-${gun(0).slice(5)}` },
  { id: 'omer', ad: 'Ömer Arslan', birim: 'elektronik', rol: 'uye', etiketler: ['Motor Sürücü'], katilis: 2024, durum: 'on', uygulama: 'MATLAB', uygulamaDk: 12, sonGorulme: 'şimdi', aktifGun: 3 },
  { id: 'cihan', ad: 'Cihan Koç', birim: 'elektronik', rol: 'uye', etiketler: ['Telemetri'], katilis: 2025, durum: 'on', sonGorulme: 'şimdi', aktifGun: 4 },
  { id: 'batuhan', ad: 'Batuhan Kurt', birim: 'elektronik', rol: 'uye', etiketler: ['AKS'], katilis: 2026, durum: 'off', sonGorulme: '4 gün önce', aktifGun: 1 },
  { id: 'bera', ad: 'Bera Özkan', birim: 'elektronik', rol: 'uye', etiketler: ['Batarya'], katilis: 2025, durum: 'idle', sonGorulme: '15 dk önce', aktifGun: 3 },
  { id: 'hamza', ad: 'Hamza Polat', birim: 'elektronik', rol: 'uye', etiketler: ['Yerleşik Şarj Birimi'], katilis: 2026, durum: 'off', sonGorulme: 'dün 19:30', aktifGun: 4 },
  { id: 'ibrahim', ad: 'İbrahim Şimşek', birim: 'mekanik', rol: 'uye', etiketler: ['Şasi/Rollcage Sistemi'], katilis: 2024, durum: 'on', uygulama: 'Fusion 360', uygulamaDk: 95, sonGorulme: 'şimdi', aktifGun: 5 },
  { id: 'oguzhan', ad: 'Oğuzhan Yavuz', birim: 'mekanik', rol: 'uye', etiketler: ['Fren Sistemi'], katilis: 2025, durum: 'off', sonGorulme: '3 saat önce', aktifGun: 4 },
  { id: 'talha', ad: 'Talha Erdem', birim: 'mekanik', rol: 'uye', etiketler: ['Direksiyon Sistemi'], katilis: 2026, durum: 'dnd', sonGorulme: '10 dk önce', aktifGun: 3 },
  { id: 'enescan', ad: 'Enes Can Acar', birim: 'kompozit', rol: 'uye', etiketler: ['Kalıp'], katilis: 2025, durum: 'off', sonGorulme: 'dün 18:00', aktifGun: 3 },
  { id: 'elif', ad: 'Elif Güneş', birim: 'kompozit', rol: 'uye', etiketler: ['Gövde/Kabuk'], katilis: 2026, durum: 'on', uygulama: 'Fusion 360', uygulamaDk: 31, proje: 'Gövde kalıbı', sonGorulme: 'şimdi', aktifGun: 5 },
  { id: 'yusufb', ad: 'Yusuf Tekin', birim: 'kompozit', rol: 'uye', etiketler: ['Yolcu Koltuğu'], katilis: 2025, durum: 'off', sonGorulme: '2 gün önce', aktifGun: 2 },
  { id: 'zeynep', ad: 'Zeynep Avcı', birim: 'sosyal', rol: 'uye', etiketler: ['Sosyal Medya'], katilis: 2025, durum: 'on', uygulama: 'Canva', uygulamaDk: 40, sonGorulme: 'şimdi', aktifGun: 5 },
  { id: 'beyza', ad: 'Beyza Uçar', birim: 'sosyal', rol: 'uye', etiketler: ['Tasarım'], katilis: 2026, durum: 'off', sonGorulme: 'dün 21:00', aktifGun: 3 },
]

// Hesapsız arşiv kayıtları (eski üyeler, mezunlar)
const ESKI_UYELER_DEMO: { ad: string; birim: string; rol: string; sezon: string }[] = [
  { ad: 'Metin Eski', birim: 'Genel', rol: 'Takım Kaptanı', sezon: '2025-26' },
  { ad: 'Tarık Eski', birim: 'Elektronik', rol: 'Birim Lideri · Yedek Pilot', sezon: '2025-26' },
  { ad: 'Alper Eski', birim: 'Mekanik', rol: 'Birim Lideri', sezon: '2025-26' },
  { ad: 'Halil Eski', birim: 'Kompozit', rol: 'Birim Lideri', sezon: '2025-26' },
  { ad: 'Burcu Eski', birim: 'Sosyal Medya', rol: 'Birim Lideri', sezon: '2025-26' },
  { ad: 'Fatma Eski', birim: 'Genel', rol: 'Takım Kaptanı', sezon: '2024-25' },
  { ad: 'Serkan Eski', birim: 'Genel', rol: 'Takım Kaptanı', sezon: '2023-24' },
]
/** Online sürümde örnek eski üye listesi yok: geçmiş kadroyu kaptan Sezonlar'dan ekler */
export const ESKI_UYELER = DEMO ? ESKI_UYELER_DEMO : []

export const SEZONLAR: Sezon[] = [
  { id: '2026-27', ad: '2026–27', aktif: true, kaptan: 'Yusuf Aksoy', arac: 'Yeni araç (tasarımda)', sonuc: 'Sezon devam ediyor', uyeSayisi: 20, sinavlar: [{ id: 'final', ad: 'Final haftası', bas: gun(haftaGunu(3, 0)), son: gun(haftaGunu(4, 4)) }] },
  { id: '2025-26', ad: '2025–26', aktif: false, kaptan: 'Metin Eski', arac: 'YANKI', sonuc: 'Gebze yarış haftasına katıldı', uyeSayisi: 36 },
  { id: '2024-25', ad: '2024–25', aktif: false, kaptan: 'Fatma Eski', arac: '—', sonuc: 'Elektromobil finalisti, kendi yolcu koltuğu', uyeSayisi: 30 },
  { id: '2023-24', ad: '2023–24', aktif: false, kaptan: 'Serkan Eski', arac: '—', sonuc: 'Bilgi eklenmedi', uyeSayisi: 0 },
  { id: '2022-23', ad: '2022–23', aktif: false, kaptan: '—', arac: 'ETAFLY', sonuc: 'Finalist, ilk araç', uyeSayisi: 0 },
]

export const GALERI: GaleriFoto[] = [
  { id: 'g1', sezon: '2025-26', aciklama: 'YANKI yarış haftasında', renk: '#1d2b53', resim: 'yanki.png' },
  { id: 'g2', sezon: '2026-27', aciklama: '2026–27 sezon afişi', renk: '#20264a', resim: 'banner.jpg' },
  { id: 'g3', sezon: '2025-26', aciklama: 'Batarya paketi montajı', renk: '#2E9E5B' },
  { id: 'g4', sezon: '2025-26', aciklama: 'Şasi kaynağı', renk: '#3E7BE0' },
  { id: 'g5', sezon: '2026-27', aciklama: 'Kalıp hazırlığı', renk: '#E0782E' },
  { id: 'g6', sezon: '2024-25', aciklama: 'Yolcu koltuğu üretimi', renk: '#B54AC4' },
  { id: 'g7', sezon: '2026-27', aciklama: 'Tanışma toplantısı', renk: '#E0313B' },
  { id: 'g8', sezon: '2022-23', aciklama: 'ETAFLY ilk sürüş', renk: '#6B7280' },
]

export const KURALLAR = [
  { baslik: 'Çalışmalar ve yoklama', maddeler: ['Takvimdeki çalışmalara katılım beklenir, gelemeyecekler kaptanına önceden haber verir.', 'Yoklamayı birim kaptanı uygulamadan alır.'] },
  { baslik: 'Haftalık rapor', maddeler: ['Her üye haftada bir kısa rapor yazar: ne yaptım, ne kaldı.', 'Test ve ölçüm yaptıysan fotoğraf ve dosyayı rapora ekle.'] },
  { baslik: 'Atölye ve güvenlik', maddeler: ['Yüksek gerilim (batarya, motor sürücü) çalışmaları en az iki kişiyle yapılır.', 'Çalışma bitince alet ve malzemeler yerine konur.'] },
  { baslik: 'Dosyalar ve iletişim', maddeler: ['Takımın dosyaları Dosya Arşivi\'ne yüklenir, kişisel bilgisayarda kalmaz.', 'Duyurular sadece #duyurular kanalından yapılır.'] },
]

export interface KuralBolum { baslik: string; maddeler: string[] }
export interface TakimBilgi { ad: string; alt: string; aciklama: string; araclar: string; basarilar: string; sponsorlar: string; iletisim: string; kapak?: string; girisGorsel?: string }
export const TAKIM_BILGI: TakimBilgi = {
  ad: 'Alfa Eta Elektrikli Araç Takımı', alt: 'Gebze Teknik Üniversitesi · GTÜ Robotik ve Otomasyon Kulübü',
  aciklama: 'TEKNOFEST Uluslararası Elektrikli Araç Yarışları, Elektromobil kategorisinde yarışan öğrenci takımı.',
  araclar: 'ETAFLY (2023) · YANKI (2026)', basarilar: '2022, 2023 ve 2025 finalist · 2026 yarış haftası',
  sponsorlar: 'Demsay · Odak PCB · Özdisan · Soldex · Tasarım Makina', iletisim: '@gturobotik',
}

// ---------- Etkinlikler (bugüne göre) ----------
function etkinlikUret(): Etkinlik[] {
  const l: Etkinlik[] = []
  for (let h = -5; h <= 5; h++) {
    l.push({ id: `g${h}`, tarih: gun(haftaGunu(h, 5)), saat: '10:00', bitis: '14:00', baslik: 'Genel çalışma', birim: 'genel', yer: 'Atölye', duzenleyen: 'yusuf', katilimci: 'genel', gundem: 'Haftalık durum, birim sunumları', seri: 'genel-haftalik' })
    l.push({ id: `e${h}`, tarih: gun(haftaGunu(h, 1)), saat: '18:00', bitis: '20:00', baslik: ['BMS hücre testi', 'CAN haberleşme', 'Motor sürücü ayarı', 'Telemetri kartı', 'BMS kartı lehim', 'Şarj birimi testi', 'İzolasyon ölçümü', 'BMS hücre testi', 'AKS PCB', 'CAN testi', 'Batarya montajı'][h + 5], birim: 'elektronik', yer: 'Elektronik Lab', duzenleyen: 'cengiz', katilimci: 'elektronik' })
    l.push({ id: `m${h}`, tarih: gun(haftaGunu(h, 3)), saat: '16:00', bitis: '19:00', baslik: ['Şasi ölçü', 'Fren hesabı', 'Direksiyon', 'Şasi kesim', 'Fren montajı', 'Şasi kaynağı', 'Roll cage', 'Şasi kaynağı', 'Kapı mekanizması', 'Roll cage testi', 'Montaj provası'][h + 5], birim: 'mekanik', yer: 'Atölye', duzenleyen: 'mustafa', katilimci: 'mekanik' })
    l.push({ id: `k${h}`, tarih: gun(haftaGunu(h, 2)), saat: '15:00', bitis: '18:00', baslik: ['Kalıp tasarımı', 'Kalıp hazırlık', 'Kalıp', 'Malzeme sayımı', 'Kalıp', 'Laminasyon', 'Kalıp zımpara', 'Laminasyon', 'Koltuk kalıbı', 'Kabuk birleştirme', 'Boya hazırlık'][h + 5], birim: 'kompozit', yer: 'Kompozit Atölyesi', duzenleyen: 'gulsum', katilimci: 'kompozit' })
  }
  l.push({ id: 't1', tarih: gun(1), saat: '21:00', bitis: '22:00', baslik: 'TTR planlama toplantısı', birim: 'genel', toplanti: true, link: 'https://meet.google.com/aet-ttrp-lan', duzenleyen: 'yusuf', katilimci: 'genel', gundem: '2027 TTR takvimi, birim görev dağılımı' })
  l.push({ id: 't2', tarih: gun(-9), saat: '21:00', bitis: '21:45', baslik: 'Sponsor görüşmesi hazırlığı', birim: 'sosyal', toplanti: true, link: 'https://meet.google.com/aet-spon-sor', duzenleyen: 'yusuf', katilimci: 'kaptanlar', gundem: 'Sponsor dosyası ve sunum' })
  l.push({ id: 't3', tarih: gun(6), saat: '20:30', bitis: '21:30', baslik: 'Elektronik haftalık toplantı', birim: 'elektronik', toplanti: true, yer: 'Atölye', duzenleyen: 'cengiz', katilimci: 'elektronik', gundem: 'BMS kararı ve CAN mesaj listesi' })
  l.push({ id: 'ey1', tarih: gun(4), saat: '19:00', bitis: '21:30', baslik: 'Takım yemeği', birim: 'genel', etkinlik: true, yer: 'Kampüs', duzenleyen: 'yusuf', katilimci: 'genel' })
  return l
}

// Basit, her açılışta aynı sonucu veren sözde rastgele
const karma = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967295 }

function detayUret(y: Record<string, string[]>, etk: Etkinlik[]) {
  const N = ['Sınav', 'Ders', 'Hastalık', 'Şehir dışı', 'Haber vermedi']
  const o: Record<string, Record<string, { gec?: number; neden?: string }>> = {}
  etk.forEach((e, i) => {
    const g = y[e.id]; if (!g) return
    const d: Record<string, { gec?: number; neden?: string }> = {}
    if (g.length > 2) d[g[g.length - 1]] = { gec: [15, 30, 10, 45][i % 4] }
    if (g.length > 5 && i % 2) d[g[2]] = { gec: 20 }
    UYELER.filter((u) => (e.birim === 'genel' || u.birim === e.birim) && !g.includes(u.id)).forEach((u, j) => { if ((i + j) % 4 !== 3) d[u.id] = { neden: N[(i + j) % N.length] } })
    o[e.id] = d
  })
  return o
}

function yoklamaUret(etk: Etkinlik[]): Record<string, string[]> {
  const y: Record<string, string[]> = {}
  const b = bugunStr()
  for (const e of etk) {
    if (e.tarih >= b || e.toplanti || e.etkinlik) continue
    const kim = UYELER.filter((u) => e.birim === 'genel' || u.birim === e.birim)
    y[e.id] = kim.filter((u) => karma(e.id + u.id) < 0.55 + u.aktifGun * 0.06).map((u) => u.id)
  }
  return y
}

// ---- Atölye malzeme listesi (Enes 03.12.2026): her birimin kendi listesi ----
export type MalzemeBirim = 'adet' | 'm' | 'm²' | 'kg' | 'L' | 'paket' | 'makara' | 'rulo'
export interface MalzemeHareket { zaman: string; kisi: string; degisim?: number; metin: string }
export interface Malzeme {
  id: string; birim: BirimId; ad: string; kategori: string; miktar: number; olcu: MalzemeBirim; min: number
  yer?: string; not?: string; tedarikci?: string
  /** Takımın verdiği stok kodu (ör. E-BAT-03) ve takma adlar (ör. "krokodil", "kırmızı kutu"); arama ve AlfaEta bot bunları tanır */
  kod?: string; takmaAd?: string
  /** Parçanın fotoğrafı (depo referansı ve küçük görsel): adını bilmeyen görünce tanısın */
  foto?: Ek
  /** Eksik malzeme için sipariş verildi (kaptan işaretler); miktar artınca kalkar */
  siparis?: { kisi: string; tarih: string }
  /** Son teslim: "Geldi" denince yazılır, Siparişler'de bir süre görünür */
  teslim?: { kisi: string; tarih: string; adet: number }
  /** Biri "alınmalı" dedi (eşiğin üstünde olsa da) */
  talep?: {
    kisi: string; tarih: string; not?: string; adet?: number; link?: string; fiyat?: string
    /** Ne zamana lazım */
    gerek?: string
    /** Birim kaptanı onayladı, sipariş verilebilir */
    onay?: { kisi: string; tarih: string }
  }
  arsiv?: boolean
  gecmis: MalzemeHareket[]
}
export const MALZEME_KATEGORI: Partial<Record<BirimId, string[]>> = {
  elektronik: ['Batarya', 'Kablo ve konnektör', 'Kart ve entegre', 'Sigorta ve koruma', 'Alet ve cihaz', 'Sarf'],
  mekanik: ['Bağlantı elemanı', 'Rulman ve aktarma', 'Fren', 'Profil ve sac', 'Alet ve cihaz', 'Sarf'],
  kompozit: ['Elyaf', 'Reçine', 'Vakum ve kalıp', 'Alet ve cihaz', 'Sarf'],
  sosyal: ['Kamera ve ekipman', 'Baskı ve tanıtım', 'Alet ve cihaz', 'Sarf'],
}
export const malzemeDurum = (m: Malzeme): 'bitti' | 'az' | 'yeterli' => (m.miktar <= 0 ? 'bitti' : m.miktar <= m.min ? 'az' : 'yeterli')
export function malzemeOrnek(): Malzeme[] {
  const z = (g: number, sa = '15:20') => `${gun(g)}T${sa}`
  const M = (id: string, birim: BirimId, ad: string, kategori: string, miktar: number, olcu: MalzemeBirim, min: number, yer: string, kisi: string, g: number, ek: Partial<Malzeme> = {}): Malzeme =>
    ({ id, birim, ad, kategori, miktar, olcu, min, yer, gecmis: [{ zaman: z(g), kisi, metin: 'sayımı güncelledi' }], ...ek })
  return [
    M('m1', 'elektronik', '18650 Li-ion hücre (3,6 V 3500 mAh)', 'Batarya', 12, 'adet', 20, 'Dolap E1 · yangın kutusu', 'enes', -2, { not: 'Yedek modül için 18 hücre lazım.', siparis: { kisi: 'cengiz', tarih: gun(-1) } }),
    M('m2', 'elektronik', 'Nikel şerit 0,15 × 8 mm', 'Batarya', 6, 'm', 10, 'Dolap E1', 'muhammed', -4),
    M('m3', 'elektronik', 'XT90 konnektör (anti-spark)', 'Kablo ve konnektör', 6, 'adet', 4, 'Kutu E2', 'enes', -6),
    M('m4', 'elektronik', '16 AWG silikon kablo (kırmızı/siyah)', 'Kablo ve konnektör', 24, 'm', 20, 'Raf E3', 'omer', -3),
    M('m5', 'elektronik', 'STM32F446 geliştirme kartı', 'Kart ve entegre', 3, 'adet', 2, 'Kutu E4', 'cengiz', -9),
    M('m6', 'elektronik', 'TJA1050 CAN alıcı-verici', 'Kart ve entegre', 5, 'adet', 4, 'Kutu E4', 'cengiz', -9),
    M('m7', 'elektronik', 'Bıçak sigorta 50 A', 'Sigorta ve koruma', 0, 'adet', 4, 'Kutu E2', 'omer', -1, { not: 'Son ikisi sürüş testinde attı.' }),
    M('m8', 'elektronik', 'Lehim teli 0,8 mm (Sn60Pb40)', 'Sarf', 1, 'makara', 1, 'Lehim istasyonu', 'enes', -5),
    M('m9', 'elektronik', 'Isıyla daralan makaron seti', 'Sarf', 3, 'paket', 2, 'Lehim istasyonu', 'muhammed', -7),
    M('m10', 'elektronik', 'Havya istasyonu (60 W, ayarlı)', 'Alet ve cihaz', 2, 'adet', 1, 'Lehim istasyonu', 'enes', -6, { kod: 'E-ALT-01', takmaAd: 'havya' }),
    M('m11', 'elektronik', 'Timsah ağızlı test kablosu', 'Alet ve cihaz', 10, 'adet', 6, 'Kutu E5', 'muhammed', -6, { kod: 'E-ALT-02', takmaAd: 'krokodil' }),
    M('k1', 'mekanik', 'M6 × 20 imbus cıvata (DIN 912, 8.8)', 'Bağlantı elemanı', 140, 'adet', 100, 'Çekmece M1', 'mustafa', -3),
    M('k2', 'mekanik', 'M8 fiberli somun', 'Bağlantı elemanı', 45, 'adet', 50, 'Çekmece M1', 'mustafa', -2),
    M('k3', 'mekanik', '6204-2RS rulman', 'Rulman ve aktarma', 4, 'adet', 4, 'Dolap M2', 'mustafa', -8),
    M('k4', 'mekanik', 'Fren hidroliği DOT 4', 'Fren', 0.5, 'L', 1, 'Dolap M3', 'mustafa', -1, { talep: { kisi: 'mustafa', tarih: gun(-1), not: 'Yarıştan önce hava alma için 1 L.' } }),
    M('k5', 'mekanik', 'Fren balatası (ön)', 'Fren', 2, 'adet', 2, 'Dolap M3', 'mustafa', -10),
    M('k6', 'mekanik', 'Alüminyum kutu profil 40 × 40 × 2', 'Profil ve sac', 3.2, 'm', 2, 'Profil rafı', 'mustafa', -12),
    M('k7', 'mekanik', 'Kesme diski 115 mm', 'Sarf', 6, 'adet', 5, 'Taşlama tezgâhı', 'mustafa', -4),
    M('k8', 'mekanik', 'Avuç taşlama makinesi 115 mm', 'Alet ve cihaz', 1, 'adet', 1, 'Taşlama tezgâhı', 'mustafa', -9, { kod: 'M-ALT-04', takmaAd: 'spiral' }),
    M('c1', 'kompozit', 'Cam elyaf kumaş 200 g/m²', 'Elyaf', 14, 'm²', 10, 'Rulo askısı', 'gulsum', -5),
    M('c2', 'kompozit', 'Karbon elyaf 3K twill 200 g/m²', 'Elyaf', 3, 'm²', 4, 'Rulo askısı', 'gulsum', -6),
    M('c3', 'kompozit', 'Epoksi laminasyon reçinesi', 'Reçine', 4, 'kg', 5, 'Kimyasal dolabı', 'gulsum', -2, { siparis: { kisi: 'gulsum', tarih: gun(-1) } }),
    M('c4', 'kompozit', 'Epoksi sertleştirici', 'Reçine', 1.6, 'kg', 1.5, 'Kimyasal dolabı', 'gulsum', -2),
    M('c5', 'kompozit', 'Vakum torbası filmi', 'Vakum ve kalıp', 12, 'm', 8, 'Kalıp odası', 'gulsum', -7),
    M('c6', 'kompozit', 'Peel ply', 'Vakum ve kalıp', 9, 'm', 8, 'Kalıp odası', 'gulsum', -7),
    M('c7', 'kompozit', 'Kalıp ayırıcı vaks', 'Vakum ve kalıp', 2, 'adet', 1, 'Kalıp odası', 'gulsum', -15),
    M('c8', 'kompozit', 'Nitril eldiven (L)', 'Sarf', 1, 'paket', 3, 'Giriş dolabı', 'gulsum', -1),
  ]
}

export interface DemoVeri {
  uyeler: Uye[]; gorevler: Gorev[]; raporlar: Rapor[]; etkinlikler: Etkinlik[]; yoklama: Record<string, string[]>; yoklamaDetay?: Record<string, Record<string, { gec?: number; neden?: string }>>
  duyurular: Duyuru[]; mesajlar: Mesaj[]; testler: Test[]; dosyalar: Dosya[]; sezonlar: Sezon[]; galeri: GaleriFoto[]
  kurallarOkuyan: string[]; kurallar?: KuralBolum[]; takim?: TakimBilgi; site_sponsorlar?: SiteSponsor[]; site_basvuru_ayar?: { acik: boolean; donemNot?: string }; site_haberler?: SiteHaber[]; site_hero?: SiteSlayt[]; site_araclar?: SiteArac[]; site_adres?: string; site_iletisim?: unknown; site_sponsor_sayfasi?: unknown; site_sorular?: unknown; site_gecmis?: unknown; site_birimler?: unknown; site_galeri?: unknown; site_yarisma?: unknown; kanallar?: Kanal[]; roller?: RolTanim[]; kayitlar: Kayit[]; emojiler: TakimEmoji[]; sabitKanallar?: string[]; davetler: { kod: string; mail: string; ad?: string; rol?: Rol; birim: BirimId; yil: number; etiketler: string[]; zaman: string; mezun?: boolean }[]; ttr?: TTRBolum[]
  /** Sıfırdan kurulum: true iken kaptana kurulum sihirbazı açılır */
  kurulum?: boolean
  /** Üyelerin uygulama içi hata bildirimleri (yalnız kaptan ve ana görür) */
  hataBildirimleri?: HataBildirimi[]
  /** Birimlerin çalışma alanları (kaptan düzenler) */
  alanlar?: Record<string, string[]>
  /** Atölye malzeme listesi, birim birim (03.12.2026) */
  malzemeler?: Malzeme[]
  /** Çalışmalara "Geliyorum / Gelemem" yanıtları. Tanımsızsa sunucuda tablo henüz yoktur ve düğmeler gizlenir. */
  yanitlar?: CalismaYaniti[]
  /** Ortak sponsor aday listesi. Tanımsızsa sunucuda tablo henüz yoktur ve sayfa gizlenir. */
  sponsorAdaylari?: SponsorAday[]
  sponsorYazilari?: SponsorYazi[]
  sponsorGonderimleri?: SponsorGonderim[]
  /** Onaylanan mail nasıl gider: uygulamadan (takımın Gmail'i) ya da kaptanın Outlook'undan (varsayılan) */
  sponsorGonderim?: { yol: 'uygulama' | 'outlook' }
  /** Kaptanların değiştirdiği kalıplar; olmayanlar koddaki hâliyle kullanılır */
  sponsorKaliplari?: Record<string, MailKalip>
  sponsorTanitim?: Partial<Record<BirimId, SponsorTanitim>>
}

export function demoVeri(): DemoVeri {
  const etkinlikler = etkinlikUret()
  const gorevler: Gorev[] = [
    { id: 'gr1', baslik: 'Hücre kapasite testi', aciklama: '18650 hücrelerden 20 tanesinin kapasitesini ölç, tabloya işle.', atayan: 'cengiz', atanan: 'enes', son: gun(3), durum: 'bekliyor', asama: 'yapiliyor', gerekli: ['m1'], adimlar: [{ id: 'a1', ad: '20 hücreyi numaralandır', tamam: true }, { id: 'a2', ad: 'Kapasiteyi ölç' }, { id: 'a3', ad: 'Sonuçları tabloya gir' }], yorumlar: [{ id: 'y1', kisi: 'cengiz', zaman: zaman(-1, '18:20'), metin: '4 A yerine 2 A ile ölçelim, hücreler ısınmasın.' }, { id: 'y2', kisi: 'enes', zaman: zaman(-1, '19:05'), metin: 'Tamam, ilk 6 hücreyi 2 A ile yapıyorum.' }] },
    { id: 'gr2', baslik: 'CAN mesaj listesi', aciklama: 'BMS ve motor sürücü arasındaki CAN mesajlarını listele.', atayan: 'hatice', atanan: 'enes', son: gun(6), durum: 'bekliyor' },
    { id: 'gr3', baslik: 'Daly BMS ile yerli BMS karşılaştırması', atayan: 'cengiz', atanan: 'enes', son: gun(-4), durum: 'bitti', bitis: gun(-5) },
    { id: 'gr4', baslik: 'Hücre tutucu 3D modeli', atayan: 'cengiz', atanan: 'enes', son: gun(-10), durum: 'bitti', bitis: gun(-11) },
    { id: 'gr5', baslik: 'BMS dengeleme akımı ölçümü', atayan: 'cengiz', atanan: 'muhammed', son: gun(2), durum: 'bekliyor', bekler: 'gr1' },
    { id: 'gr6', baslik: 'Votol parametre yedeği', atayan: 'cengiz', atanan: 'omer', son: gun(1), durum: 'bekliyor', asama: 'kontrol', asamaZaman: zaman(0, '12:10') },
    { id: 'gr7', baslik: 'Motor sürücü hız sınırı', atayan: 'hatice', atanan: 'omer', son: gun(-2), durum: 'bekliyor' },
    { id: 'gr8', baslik: 'LoRa menzil testi', atayan: 'hatice', atanan: 'cihan', son: gun(4), durum: 'bekliyor' },
    { id: 'gr9', baslik: 'AKS kart şeması', atayan: 'cengiz', atanan: 'batuhan', son: gun(5), durum: 'bekliyor' },
    { id: 'gr10', baslik: 'Ön şarj direnci seçimi', atayan: 'cengiz', atanan: 'bera', son: gun(-3), durum: 'bitti', bitis: gun(-3) },
    { id: 'gr11', baslik: 'Şarj birimi araştırması', atayan: 'hatice', atanan: 'hamza', son: gun(7), durum: 'bekliyor' },
    { id: 'gr12', baslik: 'Şasi kaynak listesi', atayan: 'mustafa', atanan: 'ibrahim', son: gun(2), durum: 'bekliyor', asama: 'yapiliyor' },
    { id: 'gr13', baslik: 'Fren hattı çizimi', atayan: 'mustafa', atanan: 'oguzhan', son: gun(5), durum: 'bekliyor' },
    { id: 'gr14', baslik: 'Laminasyon malzeme listesi', atayan: 'gulsum', atanan: 'elif', son: gun(1), durum: 'bekliyor' },
    { id: 'gr15', baslik: 'Sponsor dosyası', atayan: 'yusuf', atanan: 'zeynep', son: gun(3), durum: 'bekliyor' },
    { id: 'gr16', baslik: 'TTR elektronik bölümü taslağı', atayan: 'yusuf', atanan: 'cengiz', son: gun(8), durum: 'bekliyor' },
  ]
  const raporlar: Rapor[] = [
    { id: 'r1', uye: 'enes', tarih: gun(-6), calisma: `e-1`, metin: '3. modülde dengeleme testini yaptım, fark 160 mV\'den 40 mV\'a düştü. Ölçüm tablosunu ekledim.', ekler: [{ ad: 'balans_olcum.xlsx', tur: 'tablo', boyut: '48 KB' }, { ad: 'modul3.jpg', tur: 'gorsel', boyut: '1,1 MB' }] },
    { id: 'r2', uye: 'enes', tarih: gun(-13), calisma: `e-2`, metin: 'Daly ve yerli BMS seçeneklerini karşılaştırdım, rapor Dosya Arşivi\'nde.', ekler: [{ ad: 'BMS_Karari.pdf', tur: 'pdf', boyut: '1,2 MB' }] },
    { id: 'r3', uye: 'muhammed', tarih: gun(-6), calisma: 'e-1', metin: 'Hücre gerilimlerini ölçtüm, 3. modül düşük.', ekler: [] },
    { id: 'r4', uye: 'omer', tarih: gun(-5), metin: 'VotolStudio ile hız sınırını ayarladım.', ekler: [] },
    { id: 'r5', uye: 'ibrahim', tarih: gun(-4), calisma: 'm-1', metin: 'Şasi borularını kestik, kaynak listesi hazır.', ekler: [{ ad: 'kesim_listesi.pdf', tur: 'pdf', boyut: '220 KB' }] },
    { id: 'r6', uye: 'elif', tarih: gun(-5), calisma: 'k-1', metin: 'Kalıp zımparası bitti.', ekler: [{ ad: 'kalip.jpg', tur: 'gorsel', boyut: '2,3 MB' }] },
  ]
  const duyurular: Duyuru[] = [
    { id: 'd1', yazar: 'yusuf', zaman: zaman(0, '09:30'), baslik: 'Cumartesi genel çalışma', metin: 'Cumartesi 10.00\'da atölyede tüm takım toplanıyoruz. Sezon planı ve TTR takvimi konuşulacak, herkes gelsin.', hedef: 'genel', gordum: ['cengiz', 'mustafa', 'gulsum', 'muhammed', 'omer', 'ibrahim', 'elif', 'zeynep', 'talha', 'hatice', 'oguzhan', 'enescan', 'yusufb', 'beyza', 'cihan', 'bera', 'hamza', 'batuhan'] },
    { id: 'd2', yazar: 'cengiz', zaman: zaman(0, '11:05'), baslik: 'Haftalık raporlar', metin: 'Elektronik ekibi raporları perşembe 23.59\'a kadar yazsın. BMS ve motor sürücü testlerinin fotoğraflarını ekleyin.', hedef: 'elektronik', gordum: ['muhammed', 'omer', 'hatice', 'cihan', 'bera', 'hamza', 'batuhan'] },
    { id: 'd3', yazar: 'mustafa', zaman: zaman(-1, '18:40'), baslik: 'Şasi kaynağı', metin: 'Şasi kaynağı perşembe başlıyor. Mekanik ekibi 16.00\'da atölyede olsun.', hedef: 'mekanik', gordum: ['ibrahim', 'oguzhan', 'talha', 'yusuf', 'gulsum', 'cengiz'] },
    { id: 'd4', yazar: 'gulsum', zaman: zaman(-1, '16:15'), baslik: 'Kalıp malzemesi geldi', metin: 'Kompozit kalıp malzemeleri geldi, depoya yerleştirdik. Laminasyon takvimi yakında.', hedef: 'kompozit', gordum: ['elif', 'enescan', 'yusufb', 'yusuf'] },
    { id: 'd5', yazar: 'yusuf', zaman: zaman(-3, '20:00'), baslik: 'Uygulamaya hoş geldiniz', metin: 'Takımın yeni uygulaması bu. Görevler, raporlar, takvim ve duyurular artık burada. Takım kurallarını okumayı unutmayın.', hedef: 'genel', gordum: ['cengiz', 'hatice', 'mustafa', 'gulsum', 'enes', 'muhammed', 'omer', 'ibrahim', 'elif', 'zeynep'] },
  ]
  const mesajlarHam: Mesaj[] = [
    { id: 'm1', kanal: 'elektronik', yazar: 'cengiz', zaman: zaman(0, '10:12'), metin: 'Bu hafta öncelik BMS kararı ve CAN mesaj listesi. Raporları perşembeye kadar yazalım.' },
    { id: 'm2', kanal: 'elektronik', yazar: 'omer', zaman: zaman(0, '11:40'), metin: 'Votol parametrelerini okudum, VotolStudio ile hız sınırını ayarlayabiliyoruz.' },
    { id: 'm3', kanal: 'elektronik', yazar: 'enes', zaman: zaman(0, '12:47'), metin: 'Daly ile yerli BMS karşılaştırmasını Dosya Arşivi\'ne ekledim, bakabilir misiniz?', ek: { ad: 'BMS_Karari_Daly_mi_Yerli_mi.pdf', tur: 'pdf', boyut: '1,2 MB' }, tepki: 4 },
    { id: 'm4', kanal: 'elektronik', yazar: 'muhammed', zaman: zaman(0, '13:20'), metin: '3. modülde dengesizlik var, yarın 18.00\'de tekrar ölçelim mi? @Enes' },
    { id: 'msm', kanal: 'elektronik', yazar: 'cengiz', zaman: zaman(0, '13:52'), metin: '', ses: '0:14' },
    { id: 'm4b', kanal: 'elektronik', yazar: 'hatice', zaman: zaman(0, '14:05'), metin: '@Elektronik perşembe 18.00\'de CAN testi var, laptopunuzu getirin. @Enes Kaya BMS kartını da getirir misin?' },
    { id: 'mdg', kanal: 'genel', yazar: 'alfaeta', zaman: zaman(0, '09:00'), metin: '@herkes Bugün @Muhammed Şahin\'ın Doğum Günü! 🎂', dogumGunu: 'muhammed', tepki: 9 },
    { id: 'm4c', kanal: 'genel', yazar: 'yusuf', zaman: zaman(0, '09:35'), metin: '@herkes cumartesi 10.00 genel çalışma, sezon planını konuşacağız. @Kaptanlar 9.30\'da gelin.', sabit: true, tepkiler: { '👍': ['cengiz', 'mustafa', 'hatice', 'ibrahim', 'elif'], '🔥': ['muhammed', 'omer'] } },
    { id: 'man', kanal: 'genel', yazar: 'yusuf', zaman: zaman(0, '09:40'), metin: 'Cumartesi kaç kişi geliyoruz, işaretleyin:', anket: { soru: 'Cumartesi genel çalışmaya gelebilecek misin?', secenekler: [{ ad: 'Geliyorum', oy: ['cengiz', 'hatice', 'mustafa', 'ibrahim', 'elif', 'omer', 'muhammed', 'talha'] }, { ad: 'Geç gelirim', oy: ['gulsum', 'zeynep'] }, { ad: 'Gelemiyorum', oy: ['batuhan'] }] } },
    { id: 'm5', kanal: 'genel', yazar: 'zeynep', zaman: zaman(-1, '19:02'), metin: 'Cumartesi çalışmasında fotoğraf çekeceğim, galeriye eklenecek.' },
    { id: 'm6', kanal: 'genel', yazar: 'talha', zaman: zaman(-1, '19:15'), metin: 'Atölyenin anahtarı kimde, bilen var mı?', tepkiler: { ':anahtar_kimde:': ['ibrahim', 'zeynep', 'elif', 'enes'] } },
    { id: 'm7', kanal: 'genel', yazar: 'ibrahim', zaman: zaman(-1, '19:20'), metin: 'Bende, cumartesi 9.30\'da açarım.', tepkiler: { '🙏': ['talha', 'zeynep'], '👍': ['yusuf'] } },
    { id: 'm8', kanal: 'mekanik', yazar: 'mustafa', zaman: zaman(-1, '18:45'), metin: 'Kaynak makinesi perşembe gelecek, profil borular hazır.' },
    { id: 'm9', kanal: 'mekanik', yazar: 'oguzhan', zaman: zaman(-1, '20:10'), metin: 'Fren hattı çizimini bu akşam bitiriyorum.' },
    { id: 'm10', kanal: 'kompozit', yazar: 'gulsum', zaman: zaman(-1, '16:20'), metin: 'Malzemeler depoda, laminasyon öncesi herkes eldiven ve maske getirsin.' },
    { id: 'm11', kanal: 'sosyal', yazar: 'zeynep', zaman: zaman(-2, '14:00'), metin: 'Yeni sezon tanıtım postu taslağı hazır.', ek: { ad: 'post_taslak.png', tur: 'gorsel', boyut: '860 KB' } },
  ]
  // Eski sayaçlı tepkileri kişi listesine çevir
  const mesajlar = mesajlarHam.map((m) => (m.tepki && !m.dogumGunu && !m.tepkiler ? { ...m, tepkiler: { '👍': UYELER.filter((u) => u.id !== m.yazar).slice(0, m.tepki).map((u) => u.id) } } : m))
  const testler: Test[] = [
    { id: 'ts1', tarih: gun(-3), baslik: 'Batarya modül dengeleme testi', altSistem: 'BMS', birim: 'elektronik', tur: 'test', sonuc: 'sorunlu', yapanlar: ['enes', 'muhammed'], amac: 'Pasif dengelemenin 3 modülde hücre farkını 50 mV altına indirip indirmediğini görmek.',
      saat: '18:40', cihazlar: 'Multimetre, BMS arayüz yazılımı, termal kamera', kosullar: 'Ortam 22 °C, şarj 4 A, 3 modül seri', adimlar: ['Modülleri %100 şarj et', 'Dengelemeyi aç, 30 dk bekle', 'Hücre gerilimlerini kaydet'], sonrakiAdim: 'Dengeleme akımını artırıp tekrar dene',
      olcumler: [{ ad: 'Toplam gerilim', deger: '74,6', birim: 'V', min: '72', max: '76' }, { ad: 'En yüksek hücre', deger: '4,12', birim: 'V', not: 'modül 2' }, { ad: 'En düşük hücre', deger: '3,96', birim: 'V', not: 'modül 3' }, { ad: 'Hücre farkı', deger: '160', birim: 'mV', max: '50' }, { ad: 'Sıcaklık', deger: '31', birim: '°C', max: '45' }],
      ekler: [{ ad: 'olcum.csv', tur: 'tablo', boyut: '12 KB' }, { ad: 'modul3_1.jpg', tur: 'gorsel', boyut: '1,4 MB' }], sorun: '3. modülde fark 160 mV, dengeleme yetişmiyor.' },
    { id: 'ts2', tarih: gun(-5), baslik: 'Motor sürücü hız sınırı ayarı', altSistem: 'Motor Sürücü', birim: 'elektronik', tur: 'test', sonuc: 'basarili', yapanlar: ['omer'], amac: 'VotolStudio ile hız sınırını yarış kurallarına göre ayarlamak.', olcumler: [{ ad: 'Hız sınırı', deger: '45 km/h' }, { ad: 'Akım sınırı', deger: '120 A' }], ekler: [] },
    { id: 'ts3', tarih: gun(-6), baslik: '3. modül hücre gerilim farkı', altSistem: 'BMS', birim: 'elektronik', tur: 'ariza', sonuc: 'acik', yapanlar: ['muhammed'], amac: 'Şarj sonrası 3. modülde düşük hücre gerilimi görüldü.', olcumler: [{ ad: 'Hücre farkı', deger: '180 mV' }], ekler: [], sorun: 'Bir hücre grubu diğerlerinden hızlı boşalıyor.', nerede: 'atolye', onem: 'yuksek', belirtiler: 'Şarj sonrası 3. modülde 180 mV fark, boşalmada daha da açılıyor', olasiNeden: 'Zayıf hücre grubu ya da gevşek bara bağlantısı', geciciOnlem: 'Modül 3 testlerden çıkarıldı', sorumlu: 'enes', iliskili: 'ts1' },
    { id: 'ts4', tarih: gun(-9), baslik: 'Telemetri LoRa menzil denemesi', altSistem: 'Telemetri', birim: 'elektronik', tur: 'test', sonuc: 'basarili', yapanlar: ['cihan'], amac: 'Kampüs içinde LoRa menzilini ölçmek.', olcumler: [{ ad: 'Menzil', deger: '1,2 km' }, { ad: 'Paket kaybı', deger: '%2' }], ekler: [] },
    { id: 'ts5', tarih: gun(-12), baslik: 'İzolasyon izleme ölçümü', altSistem: 'İzolasyon İzleme Cihazı', birim: 'elektronik', tur: 'test', sonuc: 'basarili', yapanlar: ['hatice'], amac: 'İzolasyon direncinin kurallardaki alt sınırın üstünde olduğunu doğrulamak.', olcumler: [{ ad: 'İzolasyon direnci', deger: '2,4 MΩ' }], ekler: [] },
    { id: 'ts6', tarih: gun(-16), baslik: 'Ön şarj direnci ısınması', altSistem: 'Batarya', birim: 'elektronik', tur: 'ariza', sonuc: 'cozuldu', yapanlar: ['bera'], amac: 'Ön şarj sırasında direnç aşırı ısındı.', olcumler: [{ ad: 'Sıcaklık', deger: '92 °C' }], ekler: [], sorun: 'Direnç gücü yetersiz.', cozum: 'Daha yüksek güçlü dirençle değiştirildi, test tekrarlandı.' },
    { id: 'ts7', tarih: gun(-4), baslik: 'Şasi kaynak dikiş kontrolü', altSistem: 'Şasi/Rollcage Sistemi', birim: 'mekanik', tur: 'test', sonuc: 'basarili', yapanlar: ['ibrahim', 'mustafa'], amac: 'Deneme kaynaklarının sağlamlığını kontrol etmek.', olcumler: [{ ad: 'Kontrol edilen dikiş', deger: '12' }], ekler: [] },
    { id: 'ts8', tarih: gun(-7), baslik: 'Kalıp yüzey pürüzü', altSistem: 'Kalıp', birim: 'kompozit', tur: 'ariza', sonuc: 'inceleniyor', yapanlar: ['enescan'], amac: 'Kalıp yüzeyinde pürüz tespit edildi.', olcumler: [], ekler: [], sorun: 'Zımpara sonrası yüzeyde iz kaldı.' },
  ]
  const dosyalar: Dosya[] = [
    { id: 'f1', ad: '2026 TTR.pdf', klasor: 'ttr', tur: 'pdf', boyut: '8,4 MB', yukleyen: 'yusuf', tarih: gun(-20) },
    { id: 'f2', ad: 'Yarışma Teknik Kuralları 2026.pdf', klasor: 'ttr', tur: 'pdf', boyut: '3,1 MB', yukleyen: 'yusuf', tarih: gun(-20) },
    { id: 'f3', ad: 'TTR Puanlama Tablosu.xlsx', klasor: 'ttr', tur: 'tablo', boyut: '64 KB', yukleyen: 'yusuf', tarih: gun(-18) },
    { id: 'f4', ad: 'Sezon planı 2026–27.pdf', klasor: 'genel', tur: 'pdf', boyut: '540 KB', yukleyen: 'yusuf', tarih: gun(-15) },
    { id: 'f5', ad: 'Sponsor dosyası.pdf', klasor: 'sosyal', tur: 'pdf', boyut: '4,2 MB', yukleyen: 'zeynep', tarih: gun(-8) },
    { id: 'f6', ad: 'BMS_Karari_Daly_mi_Yerli_mi.pdf', klasor: 'elektronik', tur: 'pdf', boyut: '1,2 MB', yukleyen: 'enes', tarih: gun(0), alan: 'BMS' },
    { id: 'f7', ad: 'Elektrik şeması v3.pdf', klasor: 'elektronik', tur: 'pdf', boyut: '2,0 MB', yukleyen: 'cengiz', tarih: gun(-6) },
    { id: 'f8', ad: 'BMS_kart.kicad_pcb', klasor: 'elektronik', tur: 'cad', boyut: '3,6 MB', yukleyen: 'muhammed', tarih: gun(-4), alan: 'BMS' },
    { id: 'f9', ad: 'CAN mesaj listesi.xlsx', klasor: 'elektronik', tur: 'tablo', boyut: '36 KB', yukleyen: 'hatice', tarih: gun(-2), alan: 'AKS' },
    { id: 'f10', ad: 'Şasi.SLDPRT', klasor: 'mekanik', tur: 'cad', boyut: '14 MB', yukleyen: 'ibrahim', tarih: gun(-7), alan: 'Şasi/Rollcage Sistemi' },
    { id: 'f11', ad: 'Fren hesabı.pdf', klasor: 'mekanik', tur: 'pdf', boyut: '780 KB', yukleyen: 'oguzhan', tarih: gun(-5), alan: 'Fren Sistemi' },
    { id: 'f12', ad: 'Kalıp ölçüleri.pdf', klasor: 'kompozit', tur: 'pdf', boyut: '1,6 MB', yukleyen: 'gulsum', tarih: gun(-9), alan: 'Kalıp' },
    { id: 'f13', ad: 'balans_olcum.xlsx', klasor: 'rapor', tur: 'tablo', boyut: '48 KB', yukleyen: 'enes', tarih: gun(-6), rapor: 'r1' },
    { id: 'f14', ad: 'modul3.jpg', klasor: 'rapor', tur: 'gorsel', boyut: '1,1 MB', yukleyen: 'enes', tarih: gun(-6), rapor: 'r1' },
    { id: 'f15', ad: 'kesim_listesi.pdf', klasor: 'rapor', tur: 'pdf', boyut: '220 KB', yukleyen: 'ibrahim', tarih: gun(-4), rapor: 'r5' },
    { id: 'f16', ad: 'kalip.jpg', klasor: 'rapor', tur: 'gorsel', boyut: '2,3 MB', yukleyen: 'elif', tarih: gun(-5), rapor: 'r6' },
    { id: 'f17', ad: 'Takım logosu.png', klasor: 'genel', tur: 'gorsel', boyut: '170 KB', yukleyen: 'zeynep', tarih: gun(-25) },
    { id: 'f18', ad: 'YANKI TTR 2026 son hali.pdf', klasor: 'ttr', tur: 'pdf', boyut: '9,8 MB', yukleyen: 'yusuf', tarih: '2026-05-12', sezon: '2025-26' },
    { id: 'f19', ad: 'YANKI yarış haftası.jpg', klasor: 'genel', tur: 'gorsel', boyut: '2,4 MB', yukleyen: 'yusuf', tarih: '2026-08-25', sezon: '2025-26' },
  ]
  return {
    uyeler: UYELER.map((u) => ({ ...u, mail: okulMaili(u.ad) })), gorevler, raporlar, etkinlikler, ...(() => { const y = yoklamaUret(etkinlikler); return { yoklama: y, yoklamaDetay: detayUret(y, etkinlikler) } })(), duyurular, mesajlar, testler, dosyalar, malzemeler: malzemeOrnek(), sponsorAdaylari: sponsorOrnek(), sponsorYazilari: [],
    sezonlar: SEZONLAR.map((s) => ({ ...s })), galeri: GALERI, kurallarOkuyan: ['cengiz', 'hatice', 'mustafa', 'gulsum', 'muhammed', 'omer', 'ibrahim'], davetler: [],
    kayitlar: KAYITLAR(), emojiler: EMOJILER.map((e) => ({ ...e })),
  }
}

/** Örnek adaylar: firmalar uydurmadır */
export const sponsorOrnek = (): SponsorAday[] => [
  { id: 'sa1', firma: 'Örnek Kablo A.Ş.', birim: 'elektronik', sorumlu: 'enes', durum: 'yazilacak', destek: 'Silikon ve yüksek akım kablosu', eposta: 'info@ornekkablo.example', istek: '20 metre 16 mm² silikon kablo', kullanim: 'Batarya ile motor sürücü arasındaki hat', neden: 'Yüksek akıma dayanan silikon kabloyu kendiniz üretiyorsunuz', ekleyen: 'enes', zaman: zaman(-1, '17:10') },
  { id: 'sa2', firma: 'Deneme Metal', birim: 'mekanik', sorumlu: 'ibrahim', durum: 'yazilacak', destek: 'Lazer kesim, sac büküm', eposta: 'bilgi@denememetal.example', istek: 'Şasi borularının lazer kesimi', kullanim: 'Şasi', neden: 'Boru lazer kesimini kendi atölyenizde yapıyorsunuz', ekleyen: 'ibrahim', zaman: zaman(-2, '15:00'), mail: { konu: 'GTÜ elektrikli araç takımı için lazer kesim desteği', metin: 'Merhaba,\n\nGebze Teknik Üniversitesi\'nin elektrikli araç takımı Alfa Eta\'da mekanik birimindeyim. Bu sezonki aracımızın şasi borularını kestirmek için Deneme Metal\'den destek istiyoruz.\n\nKarşılığında logonuza aracımızda ve web sitemizde yer verebiliriz.\n\nUygunsa çizimleri gönderebilir miyim?', durum: 'onayda', yazan: 'ibrahim' } },
  { id: 'sa3', firma: 'Numune Reçine', birim: 'kompozit', sorumlu: 'elif', durum: 'yazildi', temas: gun(-9), destek: 'Kompozit malzeme', eposta: 'info@numunerecine.example', istek: 'Epoksi reçine ve sertleştirici', ekleyen: 'elif', zaman: zaman(-12, '12:00'), gonderimler: [{ kisi: 'yusuf', tarih: gun(-9), konu: 'Elektrikli araç kabuğumuz için epoksi reçine desteği', metin: 'Merhaba,\n\nGTÜ Alfa Eta takımının kompozit birimindeyim. Numune Reçine\'nin epoksi sistemini araç kabuğumuzda kullanmak istiyoruz.\n\nKısa bir görüşme yapabilir miyiz?' }] },
  { id: 'sa4', firma: 'Misal Yazılım', birim: 'elektronik', sorumlu: 'hatice', durum: 'gorusuluyor', temas: gun(-5), destek: 'Yazılım lisansı', ilgili: 'Örnek Kişi, satış', telefon: '0212 000 00 00', eposta: 'iletisim@misalyazilim.example', istek: 'PCB tasarım programı lisansı', ekleyen: 'hatice', zaman: zaman(-20, '12:00'), not: 'Lisans sayısını sordular', gonderimler: [{ kisi: 'yusuf', tarih: gun(-15), konu: 'Öğrenci takımı için PCB tasarım lisansı', metin: 'Merhaba, …' }] },
]

const ASCII: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', İ: 'i' }
export const okulMaili = (ad: string) => ad.toLocaleLowerCase('tr').replace(/[çğıöşüİ]/g, (c) => ASCII[c] ?? c).replace(/[^a-z ]/g, '').trim().split(/\s+/).filter((p) => p.length > 1).join('.') + '@gtu.edu.tr'

export const EMOJILER: TakimEmoji[] = [
  { id: 'e1', ad: 'kaynak_patladi', resim: '/emoji/kaynak_patladi.webp', ekleyen: 'cengiz' },
  { id: 'e2', ad: 'lehim_kokusu', resim: '/emoji/lehim_kokusu.webp', ekleyen: 'hatice' },
  { id: 'e3', ad: 'anahtar_kimde', resim: '/emoji/anahtar_kimde.webp', ekleyen: 'yusuf' },
  { id: 'e4', ad: 'pilot_hazir', resim: '/emoji/pilot_hazir.webp', ekleyen: 'mustafa' },
]

function KAYITLAR(): Kayit[] {
  const k = (id: string, kisi: string, tur: Kayit['tur'], metin: string, z: string, detay?: string): Kayit => ({ id, kisi, tur, metin, zaman: z, detay })
  return [
    k('k1', 'cengiz', 'duyuru', 'Haftalık raporlar duyurusunu yaptı', zaman(0, '11:05'), 'Hedef: Elektronik'),
    k('k2', 'yusuf', 'duyuru', 'Cumartesi genel çalışma duyurusunu yaptı', zaman(0, '09:30'), 'Hedef: Tüm takım'),
    k('k3', 'enes', 'gorev', 'Daly BMS ile yerli BMS karşılaştırması görevini bitirdi', zaman(-5, '22:14')),
    k('k4', 'enes', 'rapor', 'Haftalık rapor yazdı', zaman(-6, '21:37'), '3. modülde dengeleme testi, 2 ek'),
    k('k5', 'hatice', 'yoklama', 'Elektronik çalışmasında yoklama aldı', zaman(-6, '20:05'), 'CAN haberleşme · 6/8 kişi geldi'),
    k('k6', 'mustafa', 'yoklama', 'Mekanik çalışmasında yoklama aldı', zaman(-4, '19:10'), 'Şasi kesim · 4/4 kişi geldi'),
    k('k7', 'ibrahim', 'rapor', 'Haftalık rapor yazdı', zaman(-4, '18:02'), 'Şasi boruları kesildi, 1 ek'),
    k('k8', 'yusuf', 'rol', 'Mustafa Çelik kişisine Pilot rolünü verdi', zaman(-3, '20:41')),
    k('k9', 'yusuf', 'davet', 'Davet kodu oluşturdu', zaman(-3, '20:30'), 'Elektronik · 2026 katılımlı'),
    k('k10', 'bera', 'gorev', 'Ön şarj direnci seçimi görevini bitirdi', zaman(-3, '17:48')),
    k('k11', 'yusuf', 'kanal', '#genel kanalını düzenledi', zaman(-3, '12:15'), 'Renk değişti'),
    k('k12', 'cengiz', 'emoji', ':kaynak_patladi: emojisini ekledi', zaman(-2, '23:02')),
    k('k13', 'gulsum', 'duyuru', 'Kalıp malzemesi geldi duyurusunu yaptı', zaman(-1, '16:15'), 'Hedef: Kompozit'),
    k('k14', 'elif', 'rapor', 'Haftalık rapor yazdı', zaman(-5, '19:40'), 'Kalıp zımparası bitti, 1 ek'),
    k('k15', 'yusuf', 'kural', 'Takım kurallarını güncelledi', zaman(-7, '21:00'), 'Atölye ve güvenlik bölümü'),
  ]
}

/** Sıfırdan başlayan uygulama: sadece takım kaptanı, üç temel kanal, boş sezon. */
export function bosVeri(): DemoVeri {
  const kaptan: Uye = { id: 'kaptan', ad: 'Yusuf Aksoy', birim: 'genel', rol: 'ana', etiketler: ['Takım Kaptanı'], katilis: SEZON_YILI, durum: 'on', sonGorulme: 'şimdi', aktifGun: 1 }
  return {
    uyeler: [{ ...kaptan, mail: okulMaili(kaptan.ad) }], gorevler: [], raporlar: [], etkinlikler: [], yoklama: {}, yoklamaDetay: {}, duyurular: [], mesajlar: [], testler: [], dosyalar: [], malzemeler: [], sponsorAdaylari: [],
    sezonlar: [{ id: AKTIF_SEZON, ad: '2026–27', aktif: true, kaptan: kaptan.ad, uyeSayisi: 1 }], galeri: [], kurallarOkuyan: [], kurallar: [], davetler: [], kayitlar: [], emojiler: [], ttr: ttrBos(),
    kanallar: KANALLAR.filter((k) => ['kurallar', 'duyurular', 'genel'].includes(k.id)).map((k) => ({ ...k })),
    takim: { ...TAKIM_BILGI, araclar: '', basarilar: '', sponsorlar: '' }, alanlar: JSON.parse(JSON.stringify(ALT_SISTEMLER)), kurulum: true,
  }
}
