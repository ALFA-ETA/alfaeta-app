// Sponsor maili kalıpları: metin hazır gelir, üye yalnız firmaya özel yerleri doldurur. Kaptanlar kalıpları Sponsorlar > Kalıplar'dan değiştirir.
import { type BirimId, type DemoVeri, type MailKalip, type SponsorAday } from './data/demo'
import { firmaAnahtari, sonGonderim, tanitimEki } from './sponsor'

export type KalipId = `ilk-${Exclude<BirimId, 'sosyal'>}` | 'hatirlatma' | 'yanit'
/** Üyenin dolduracağı alanlar; firmanın kaydında saklanır */
export type KalipAlan = 'istek' | 'kullanim' | 'neden'
export type KalipAlanlar = Record<KalipAlan, string>

const ilk = (kim: string, is: string): MailKalip => ({
  konu: 'GTÜ Alfa Eta elektrikli araç takımı: {istek}',
  metin: `{hitap},

Ben {gönderen}, Gebze Teknik Üniversitesi Alfa Eta Elektrikli Araç Takımı'${kim}. TEKNOFEST için ${is}.

Aracımızda {kullanım} için {istek} arıyoruz. {firma} ile çalışmak istiyoruz, çünkü {neden}.

Desteğinize karşılık logonuza aracımızda ve web sitemizde yer verebilir, ürününüzün araçtaki kullanımını fotoğraf ve test sonuçlarıyla paylaşabiliriz.

Çalışmalarımızı {ek} görebilirsiniz.
Portfolyomuz: {portfolyo}

Uygunsa ihtiyaç listemizi gönderebilir miyim?`,
})
export const KALIPLAR: Record<KalipId, MailKalip & { ad: string }> = {
  'ilk-elektronik': { ad: 'İlk mail: Elektronik', ...ilk('nın elektronik biriminden yazıyorum', 'bu sezonki aracımızın batarya, motor sürücü ve kontrol elektroniğini geliştiriyoruz') },
  'ilk-mekanik': { ad: 'İlk mail: Mekanik', ...ilk('nın mekanik biriminden yazıyorum', 'bu sezonki aracımızın şasi, fren ve direksiyon sistemini geliştiriyoruz') },
  'ilk-kompozit': { ad: 'İlk mail: Kompozit', ...ilk('nın kompozit biriminden yazıyorum', 'bu sezonki aracımızın kabuğunu ve kompozit parçalarını üretiyoruz') },
  'ilk-genel': { ad: 'İlk mail: Genel', ...ilk('ndan yazıyorum', 'bu sezonki elektrikli aracımızı geliştiriyoruz') },
  hatirlatma: {
    ad: 'Hatırlatma', konu: 'Hatırlatma: {önceki konu}',
    metin: `{hitap},

{önceki tarih} tarihinde {firma} ekibine {istek} için yazmıştım. Mailim gözden kaçmış olabilir diye kısaca hatırlatmak istedim.

Uygunsa ihtiyaç listemizi gönderebilir miyim? Konu başka bir ekibinizi ilgilendiriyorsa doğru adresi paylaşmanız da yeterli.`,
  },
  yanit: { ad: 'Cevaba yanıt', konu: '', metin: '{hitap},\n\nHızlı dönüşünüz ve ilginiz için teşekkür ederiz.\n\n[firmanın sorularının cevabı]\n\n[sıradaki adım, ör. ihtiyaç listesini gönderiyorum]' },
}
export const kalipAl = (v: DemoVeri, id: KalipId): MailKalip => v.sponsorKaliplari?.[id] ?? { konu: KALIPLAR[id].konu, metin: KALIPLAR[id].metin }
export const ilkKalip = (b: BirimId) => (b === 'sosyal' ? 'ilk-genel' : `ilk-${b}`) as KalipId

export const ALAN_ADI: Record<KalipAlan, [token: string, bosluk: string]> = {
  istek: ['{istek}', '[istenen ürün ve miktar]'], kullanim: ['{kullanım}', '[araçta kullanılacağı yer]'], neden: ['{neden}', '[bu firmayı seçme nedeni]'],
}
/** Kayıttan kendiliğinden dolanlar */
export const OTOMATIK = ['{hitap}', '{firma}', '{gönderen}', '{destek}', '{önceki konu}', '{önceki tarih}', '{ek}', '{portfolyo}']
/** Birimin dosyası ya da portfolyosu yoksa bu yerlerin geçtiği satır maile girmez */
const KOSULLU = ['{ek}', '{portfolyo}']

/** Cümle içine girecek biçim: sondaki nokta gider, ilk harf küçülür (CAN, 3D gibi kısaltmalar kalır) */
const cumleIci = (s: string) => { const x = s.trim().replace(/[.;,!\s]+$/, ''); return /^\p{Lu}\p{Ll}/u.test(x) ? x[0].toLocaleLowerCase('tr') + x.slice(1) : x }
export const alanParcasi = (k: KalipAlan, x: string) => (x.trim() ? (k === 'istek' ? x.trim().replace(/[.;,!\s]+$/, '') : cumleIci(x)) : ALAN_ADI[k][1])

/** "Örnek Kişi, satış" → "Sayın Örnek Kişi"; cinsiyet tahmin edilmez, "Ayşe Hanım" yazılmışsa olduğu gibi kalır */
const hitap = (ilgili = '') => {
  const ad = ilgili.split(/[,(/–]| - /)[0].trim()
  return /^\p{Lu}[\p{L}.'-]*(\s\p{Lu}[\p{L}.'-]*)+$/u.test(ad) ? (/\s(Bey|Hanım)$/.test(ad) ? `Merhaba ${ad}` : `Sayın ${ad}`) : 'Merhaba'
}
const uzunTarih = (t: string) => new Date(`${t}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })

export function kalipDoldur(k: MailKalip, a: SponsorAday, v: DemoVeri, alan: KalipAlanlar): MailKalip {
  const g = sonGonderim(a), t = v.sponsorTanitim?.[a.birim]
  const d: Record<string, string> = {
    '{hitap}': hitap(a.ilgili), '{firma}': a.firma, '{gönderen}': v.uyeler.find((u) => u.id === a.sorumlu)?.ad ?? '[adın]', '{destek}': a.destek ? cumleIci(a.destek) : '[destek türü]',
    '{ek}': tanitimEki(a, v) ? 'ekteki sunumumuzda' : '', '{portfolyo}': t?.portfolyo ?? '',
    '{önceki konu}': (g?.konu ?? '').replace(/^Hatırlatma: /, ''), '{önceki tarih}': g ? uzunTarih(g.tarih) : '[önceki mailin tarihi]',
    ...Object.fromEntries((Object.keys(ALAN_ADI) as KalipAlan[]).map((x) => [ALAN_ADI[x][0], alanParcasi(x, alan[x])])),
  }
  const doldur = (t: string) => t.replace(/\{[^{}\n]*\}/g, (x) => d[x] ?? x)
  return { konu: doldur(k.konu), metin: doldur(k.metin.split('\n').filter((x) => !KOSULLU.some((y) => !d[y] && x.includes(y))).join('\n').replace(/\n{3,}/g, '\n\n')) }
}
/** Kaptanın yazdığı kalıptaki sorun; yoksa boş */
export function kalipHatasi(id: KalipId, k: MailKalip): string {
  if (!k.metin.trim() || (id !== 'yanit' && !k.konu.trim())) return 'Konu ve metin boş kalamaz'
  const bilinen = [...OTOMATIK, ...Object.values(ALAN_ADI).map((x) => x[0])], yanlis = `${k.konu}\n${k.metin}`.match(/\{[^{}\n]*\}?/g)?.find((x) => !bilinen.includes(x))
  if (yanlis) return `${yanlis} tanınmıyor`
  // Her firmaya aynı mail giderse spam sayılır: firmaya özel yerler kalıptan çıkarılamaz
  const eksik = id.startsWith('ilk-') ? ['{firma}', '{istek}', '{neden}'].find((x) => !k.metin.includes(x)) : undefined
  return eksik ? `İlk mailde ${eksik} olmalı, yoksa her firmaya aynı metin gider` : ''
}
/** Neden cümlesi firmaya özel olmalı: kısa ya da başka firmada kullanılmış neden onaya gitmez */
export function nedenSorunu(neden: string, a: SponsorAday, v: DemoVeri): string {
  const x = firmaAnahtari(neden)
  if (x.length < 10) return 'Neden bu firma, bir cümleyle yaz'
  const ayni = (v.sponsorAdaylari ?? []).find((y) => y.id !== a.id && y.neden && firmaAnahtari(y.neden) === x)
  return ayni ? `Aynı nedeni ${ayni.firma} için de yazmışsın, bu firmaya özel yaz` : ''
}
/** Kalıpta geçen, üyenin dolduracağı alanlar */
export const kalipAlanlari = (k: MailKalip) => (Object.keys(ALAN_ADI) as KalipAlan[]).filter((x) => `${k.konu}\n${k.metin}`.includes(ALAN_ADI[x][0]))
