// Sponsor adayları: ortak liste, mail kuralları ve ZETA'nın yazım yardımı (sayfa: src/pages/Sponsorlar.tsx).
// Yetki kuralı veritabanındaki sponsor_koru() ile aynıdır (0025).
import { birim, gun, TAKIM_BILGI, type DemoVeri, type SponsorAday, type SponsorGonderim, type SponsorYazi, type Uye } from './data/demo'

/** Mailler takımın okul hesabından, okulun kendi sunucusundan gider: başka servisten bu adres adına göndermek spam'e düşürür */
export const TAKIM_MAILI = 'gtualfaeta@gtu.edu.tr'
/** Firmaya sunduklarımız. ZETA yalnız bunları önerebilir; kaptanlar karar verince burası değişir. */
export const SUNULAN = [
  'Araçta, takım formasında, web sitesinde ve sosyal medyada logo',
  'Ürünün araçta kullanıldığını gösteren fotoğraf, video ve test sonucu',
  'Okulda tanıtım ya da atölye günü, stajyer arayan firmaya takım üyeleriyle tanışma',
  'Sezon sonunda desteğin nerede kullanıldığını anlatan özet',
]

/** Mailleri kaptanlar onaylar */
export const sponsorOnayci = (u?: Uye | null) => !!u && u.rol !== 'uye'
export const sponsorDuzenler = (a: SponsorAday, u: Uye) => a.birim === u.birim || sponsorOnayci(u)

/** Veritabanındaki firma_anahtari ile aynı: "ACME A.Ş." ve "Acme" aynı firmadır */
export const firmaAnahtari = (ad: string) => ad.toLocaleLowerCase('tr').replace(/[ıçğöşü]/g, (c) => ({ ı: 'i', ç: 'c', ğ: 'g', ö: 'o', ş: 's', ü: 'u' })[c]!)
  .replace(/(?<![a-z0-9_])(a\.? ?s\.?|ltd\.?|sti\.?|san\.?|tic\.?|ve)(?=\s|$)/g, '').replace(/[^a-z0-9]/g, '')

export type SponsorAsama = 'yazilacak' | 'duzelt' | 'cevapla' | 'onay' | 'gidiyor' | 'gitmedi' | 'yazildi' | 'hatirlat' | 'gorusuluyor' | 'oldu' | 'olmadi'
export const SPONSOR_DURUM: Record<SponsorAsama, [string, string]> = {
  yazilacak: ['Yazılacak', '#6B7280'], duzelt: ['Düzeltilecek', '#E0782E'], onay: ['Onay bekliyor', '#E5A11B'], cevapla: ['Cevap geldi', '#2E9E5B'], yazildi: ['Cevap bekleniyor', '#3E7BE0'],
  gidiyor: ['Gönderiliyor', '#3E7BE0'], gitmedi: ['Gönderilemedi', '#E0313B'],
  hatirlat: ['Hatırlatma zamanı', '#E0782E'], gorusuluyor: ['Görüşülüyor', '#8B5CF6'], oldu: ['Sponsor oldu', '#2E9E5B'], olmadi: ['Olmadı', '#6B7280'],
}
export const sonGonderim = (a: SponsorAday) => a.gonderimler?.at(-1)
/** İlk maile eklenen birim sunumu; hatırlatmada yeniden gönderilmez */
export const tanitimEki = (a: SponsorAday, v: DemoVeri) => (a.gonderimler?.length ? undefined : v.sponsorTanitim?.[a.birim]?.ek)
/** Firmayla yazışma, eskiden yeniye. Yetkisi olmayana sunucu bu kayıtları göndermez; demo sürümünde aynı kural burada uygulanır */
export const sponsorYazilari = (v: DemoVeri, a: SponsorAday, u: Uye): SponsorYazi[] =>
  sponsorOnayci(u) || a.sorumlu === u.id ? (v.sponsorYazilari ?? []).filter((y) => y.aday === a.id).sort((x, y) => x.zaman.localeCompare(y.zaman)) : []
/** Sıradaki ya da gönderilemeyen mail (yalnız kaptanlar ve iletişime geçen üye görür) */
export const acikGonderim = (v: DemoVeri, a: SponsorAday) => v.sponsorGonderimleri?.findLast((g) => g.aday === a.id && (g.durum === 'bekliyor' || g.durum === 'gonderiliyor' || g.durum === 'hata'))
export const uygulamadanGider = (v: DemoVeri) => v.sponsorGonderim?.yol === 'uygulama' && !!v.sponsorGonderimleri
/** Yanıt aynı yazışmada gider: ilk mail uygulamadan gitmişse yazışma takımın Gmail'indedir */
export const yanitUygulamadan = (v: DemoVeri, a: SponsorAday) => uygulamadanGider(v) && v.sponsorGonderimleri!.some((g) => g.aday === a.id && g.durum === 'gonderildi')
/** Gönderilmemiş yanıt; aynı anda bir tane olur */
export const acikYanit = (l: SponsorYazi[]) => l.find((y) => y.tur === 'giden' && y.durum !== 'gonderildi')

/** Listede görünen aşama: kayıtlı durum + bekleyen mailin yeri + bir haftadır cevap gelmemesi */
export function sponsorAsama(a: SponsorAday, yazi: SponsorYazi[] = [], gonderim?: SponsorGonderim): SponsorAsama {
  if (gonderim && gonderim.durum !== 'hata') return 'gidiyor'
  if (gonderim && (gonderim.tur === 'mail' ? a.mail : acikYanit(yazi))) return 'gitmedi'
  if (a.durum === 'oldu' || a.durum === 'olmadi') return a.durum
  const yanit = acikYanit(yazi)
  if (yanit) return yanit.durum === 'onayda' ? 'onay' : yanit.iade ? 'duzelt' : 'cevapla'
  if (yazi.at(-1)?.tur === 'gelen') return 'cevapla'
  if (a.durum !== 'yazilacak' && a.durum !== 'yazildi') return a.durum
  if (a.mail?.durum === 'onayda') return 'onay'
  if (a.mail?.iade) return 'duzelt'
  return a.durum === 'yazildi' && a.gonderimler?.length === 1 && sonGonderim(a)!.tarih <= gun(-7) ? 'hatirlat' : a.durum
}
/** Bu firmaya şimdi mail yazılabilir mi: ilk mail ya da bir hafta sonra tek hatırlatma */
export const mailYazilir = (a: SponsorAday, yazi: SponsorYazi[] = [], gonderim?: SponsorGonderim) => ['yazilacak', 'duzelt', 'onay', 'gitmedi', 'hatirlat', 'cevapla'].includes(sponsorAsama(a, yazi, gonderim))
/** Kişinin sıradaki işi olan adaylar (menüdeki sayı ve bildirimler) */
export const sponsorBekleyen = (v: DemoVeri, u: Uye) => (v.sponsorAdaylari ?? []).filter((a) => {
  const x = sponsorAsama(a, sponsorYazilari(v, a, u), acikGonderim(v, a))
  return x === 'onay' || x === 'gitmedi' ? sponsorOnayci(u) : (x === 'duzelt' || x === 'hatirlat' || x === 'cevapla') && a.sorumlu === u.id
})

/** Türkçe harf, virgül ya da ikinci adres kabul edilmez: hatalı adrese giden mail geri döner ve takım adresini spam'e yaklaştırır */
export const mailGecerli = (m: string) => /^[a-z0-9._%+-]+@([a-z0-9-]+\.)+[a-z]{2,}$/i.test(m)
export const mailImza = (a: SponsorAday, v: DemoVeri) => {
  const u = v.uyeler.find((x) => x.id === a.sorumlu)
  return ['Saygılarımızla,', ...(u ? [u.birim === 'genel' ? u.ad : `${u.ad}, ${birim(u.birim).kisa} Birimi`] : []), 'GTÜ Alfa Eta Elektrikli Araç Takımı', TAKIM_MAILI].join('\n')
}
/** Outlook'un web'deki yeni mail penceresi; alıcı, konu ve metin dolu açılır */
export const outlookAdresi = (kime: string, konu: string, metin: string) =>
  `https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(kime)}&subject=${encodeURIComponent(konu)}&body=${encodeURIComponent(metin)}`

/** Yazarken anında gösterilen uyarılar: cihazda çalışır, ZETA hakkı harcamaz */
export function mailDenetle(a: SponsorAday, konu: string, metin: string, ekVar = false): string[] {
  const l: string[] = [], tum = `${konu}\n${metin}`
  if (/\[[^\]\n]*\]/.test(tum)) l.push('Köşeli parantezli yerleri doldur.')
  const ekSozu = /(?<!\p{L})(ekte(ki)?|ekli|ekimizde)(?!\p{L})/iu.test(metin)
  if (ekVar && metin.trim() && !ekSozu) l.push('Maile sunum eklenecek ama metinde geçmiyor. Ör. "Çalışmalarımızı ekteki sunumumuzda görebilirsiniz."')
  if (!ekVar && ekSozu) l.push('Metin ekten söz ediyor ama bu mailde ek yok.')
  if (konu.length > 70) l.push('Konu uzun, telefonda yarıda kesilir. 70 karakteri geçmesin.')
  if (metin.trim() && !firmaAnahtari(metin).includes(firmaAnahtari(a.firma))) l.push('Metinde firmanın adı geçmiyor. Toplu mail gibi durur, spam\'e düşebilir.')
  // Birimlerin gerçekte kullandığı şablon maildeki eksikler
  if (/faaliyet alan|çalışmalarımızla örtüş/i.test(metin)) l.push('"Faaliyet alanınız örtüşüyor" her firmaya yazılabilir. Neden bu firma, onu yaz.')
  if (metin.trim() && !a.istek) l.push('Firma kaydında talep edilen malzeme boş. Hangi parça, kaç adet ve araçta ne için, maile de yaz.')
  const [govde, kapanis] = metin.trim().split(/\n\s*(?=(?:saygılar|iyi çalışmalar)[^\n]*(?:\n|$))/i)
  if (kapanis) l.push('Kapanışı sil, imzayı uygulama ekliyor.')
  if (govde.split(/\s+/).length > 40 && !govde.split(/(?<=[.!?])\s+/).slice(-2).join(' ').includes('?')) l.push('Mail cevabı kolay bir soruyla bitsin. Ör. "Uygunsa ihtiyaç listemizi gönderebilir miyim?"')
  if ((tum.match(/!/g) ?? []).length > 1) l.push('Birden çok ünlem işareti spam filtresini tetikleyebilir.')
  if ((tum.match(/(?<!\p{L})\p{Lu}{5,}(?!\p{L})/gu) ?? []).filter((k) => !['TEKNOFEST', 'YANKI', 'ETAFLY', 'TÜBİTAK'].includes(k) && !a.firma.includes(k)).length) l.push('Tamamı büyük harfli kelime kullanma, spam sayılabilir.')
  if ((metin.match(/https?:\/\/|www\./gi) ?? []).length > 1) l.push('İlk mailde en çok bir bağlantı olsun.')
  if (/(?<!\p{L})(kampanya|(?<!iş ?birliği )fırsat|acil|tıkla|bedava|kaçırma|son şans)/iu.test(tum)) l.push('Reklam gibi duran kelime var (kampanya, fırsat, acil, tıkla gibi).')
  if (metin.trim().split(/\s+/).length > 220) l.push('Metin uzun. 220 kelimenin altı daha çok okunur.')
  return l
}

/** Yanıt aynı yazışmada gitsin diye yeni mail değil kutu açılır */
export const OUTLOOK_KUTU = 'https://outlook.office.com/mail/'

/** ZETA'ya giden bilgiler. Başarılar bilerek yok: yarışma geçmişi kaynaklarda tutarsız, kaptan doğrulayınca eklenir. Firmanın iletişim bilgileri, oradaki kişi ve üyenin adı gönderilmez. */
export const zetaMailBilgi = (a: SponsorAday, v: DemoVeri, cevap?: string) => {
  const t = v.takim ?? TAKIM_BILGI
  return {
    firma: a.firma, birim: birim(a.birim).ad, destek: a.destek ?? '', istek: a.istek ?? '', kullanim: a.kullanim ?? '', neden: a.neden ?? '', sunulan: SUNULAN,
    takim: [`${t.ad}, ${t.alt}`, t.aciklama, t.araclar && `Araçlar: ${t.araclar}`].filter(Boolean).join('\n'),
    ...(a.gonderimler?.length ? { oncekiMail: a.gonderimler.at(-1)!.metin } : {}),
    // Kişi adı metinde geçer ("Sayın …"); sunucuda koda çevrilmek için gider, yapay zeka sağlayıcısına gitmez (functions/zeta/mail.ts)
    yetkili: a.ilgili ?? '', ...(cevap ? { cevap } : {}),
  }
}
