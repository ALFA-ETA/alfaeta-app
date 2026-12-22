// Yapay zeka sağlayıcısına giden metinde kişi adlarını koda çevirir ("Üye-5"), dönen cevapta geri yazar.
// Ücretsiz sağlayıcı şartları kişisel bilgi gönderilmemesini istediği için e-posta, telefon ve kimlik numaraları da çıkarılır.

/** Tek başına geçtiğinde ad mı kelime mi ayırt edilemeyenler (ör. "CAN hattı", "demir profil"); bunlar yalnız tam adla kodlanır */
const KELIME_OLAN_ADLAR = new Set(('can deniz umut güneş ışık kaya demir çelik toprak barış savaş onur doğa yağmur ada ege kara ak ay su nehir ateş bulut ' +
  'yıldız şimşek aslan kurt koç duru güler şen er uzun kısa sarı yavuz bilge eser emek ufuk derya ırmak mert çınar taş altın gümüş bakır usta uçar öz tuna ' +
  'zafer cesur yaman bora poyraz tan güven sevgi ümit özgür çevik keskin temiz doğan şahin akın alp acar uyar durmaz biçer yaşar kılıç kalkan demirci sönmez ' +
  'bal gül dal kaan ok yay tekin korkmaz dönmez özel genç köse aydın kutlu bayrak ekin rüzgar akar kurşun kablo tunç aksoy ordu özen hız tek çakır').split(' '))

const kucuk = (s: string) => s.toLocaleLowerCase('tr')
const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Türkçe büyük/küçük harfe duyarsız desen (İ/i ve I/ı birbirinin yerine yazılmış olabilir) */
const desen = (ad: string) => ad.trim().split(/\s+/).map((k) => [...k].map((h) => {
  const l = kucuk(h)
  if (l === 'i' || l === 'ı') return '[iİıI]'
  const b = l.toLocaleUpperCase('tr')
  return b === l ? kacis(l) : `[${l}${b}]`
}).join('')).join('\\s+')

/** Kodun sonuna gelen eki ada uydurur: model "Üye-3'ün" yazar, ad "Ayşe" ise "Ayşe'nin" olmalı */
export function ekUydur(ad: string, ek: string): string {
  const a = kucuk(ad), unluler = [...a].filter((h) => 'aeıioöuü'.includes(h))
  const u = unluler[unluler.length - 1]
  if (!u) return ek
  const unluBiter = 'aeıioöuü'.includes(a[a.length - 1]), sert = 'fstkçşhp'.includes(a[a.length - 1])
  const ae = 'aıou'.includes(u) ? 'a' : 'e'
  const dar = 'aı'.includes(u) ? 'ı' : 'ei'.includes(u) ? 'i' : 'ou'.includes(u) ? 'u' : 'ü'
  const d = sert ? 't' : 'd', e = kucuk(ek)
  let m: RegExpMatchArray | null
  if (/^n?[ıiuü]n$/.test(e)) return `${unluBiter ? 'n' : ''}${dar}n`
  if (/^y?[ıiuü]$/.test(e)) return `${unluBiter ? 'y' : ''}${dar}`
  if (/^y?[ae]$/.test(e)) return `${unluBiter ? 'y' : ''}${ae}`
  if ((m = e.match(/^[dt][ae](n|ki|)$/))) return `${d}${ae}${m[1]}`
  if (/^y?l[ae]$/.test(e)) return `${unluBiter ? 'y' : ''}l${ae}`
  return ek
}

export class AdKodlayici {
  /** Kod -> metinde geçen yazılış. Aynı kişinin farklı yazılışları (tam ad, ön ad) ayrı harf alır ki geri çevirme kayıpsız olsun */
  private yazilis = new Map<string, string>()
  private kodlar = new Map<string, string>()
  private varyant = new Map<number, number>()
  private sahip = new Map<string, number>()
  private re: RegExp | null = null

  constructor(adlar: string[]) {
    const kisiler = [...new Set(adlar.map((a) => a.trim().replace(/\s+/g, ' ')).filter((a) => a.length > 2))]
    let sira = kisiler.length
    const ekle = (yazi: string, no: number) => {
      const k = kucuk(yazi)
      if (!this.sahip.has(k)) this.sahip.set(k, no)
      else if (this.sahip.get(k) !== no) this.sahip.set(k, ++sira)   // iki üyenin ortak ön adı: kimseye bağlanmaz ama yine gizlenir
    }
    kisiler.forEach((ad, i) => ekle(ad, i + 1))
    kisiler.forEach((ad, i) => {
      const p = ad.split(' ')
      if (p.length < 2) return
      if (p.length > 2) { ekle(p.slice(0, -1).join(' '), i + 1); ekle(`${p[0]} ${p[p.length - 1]}`, i + 1); ekle(p.slice(1).join(' '), i + 1) }
      for (const x of p) if (x.length > 2 && !KELIME_OLAN_ADLAR.has(kucuk(x))) ekle(x, i + 1)
    })
    const l = [...this.sahip.keys()].sort((a, b) => b.length - a.length)
    if (l.length) this.re = new RegExp(`(?<![\\p{L}\\d])(?:${l.map(desen).join('|')})(?![\\p{L}\\d])`, 'gu')
  }

  private kod(yazi: string): string {
    const temiz = yazi.replace(/\s+/g, ' ')
    const var_ = this.kodlar.get(temiz)
    if (var_) return var_
    // Eşleşme I/ı ayrımına duyarsız olduğundan sahibi bulunurken de öyle davranılır
    const duz = (s: string) => kucuk(s).replace(/ı/g, 'i')
    const no = this.sahip.get(kucuk(temiz)) ?? [...this.sahip].find(([k]) => duz(k) === duz(temiz))?.[1]
    if (!no) return yazi
    const v = this.varyant.get(no) ?? 0
    if (v > 25) return `Üye-${no}`
    this.varyant.set(no, v + 1)
    const kod = `Üye-${no}${v ? String.fromCharCode(97 + v) : ''}`
    this.kodlar.set(temiz, kod); this.yazilis.set(kod, temiz)
    return kod
  }

  gizle(metin: string): string {
    const t = metin
      .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[e-posta]')
      .replace(/(?<![\d.,-])(?:\+?90[\s-]?|0)?\(?5\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?![\d.,]\d|\d)/g, '[telefon]')
      .replace(/((?:öğrenci|okul|kimlik|tc|t\.c\.)[^\d\n]{0,18})\d{6,12}/giu, '$1[numara]')
    return this.re ? t.replace(this.re, (x) => this.kod(x)) : t
  }

  /** ekler=false: dosya alıntısı gibi birebir geri dönmesi gereken metinlerde ek düzeltilmez */
  ac(metin: string, ekler = true): string {
    return metin.replace(/Üye[-‑– ](\d+)([b-z])?(?![\p{L}\d])(?:(['’])(\p{L}+))?/gu, (tam, no: string, v = '', kesme = '', ek = '') => {
      const ad = this.yazilis.get(`Üye-${no}${v}`) ?? this.yazilis.get(`Üye-${no}`)
      return ad ? `${ad}${kesme}${ekler && ek ? ekUydur(ad, ek) : ek}` : tam
    })
  }
}
