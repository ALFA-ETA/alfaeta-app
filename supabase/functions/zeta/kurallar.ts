// Uzun kural metinlerinden soruyla ilgili satırları seçer: kitapçıkların tamamı her soruda gönderilmez (kota),
// baştan kesilince de ilgili madde kaybolmaz.

const sade = (s: string) => s.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (h) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[h] ?? h)

const BOS = new Set('icin gibi olan olarak nedir neler nasil kadar hangi teknofest kural kurallar kurallari kurali kitapcik kitapcigi madde soyle anlat acikla lazim gerek gerekir var yok bizim aracin aracta bolum bolumu'.split(' '))
const ESLER = [
  ['batarya', 'aku', 'pil', 'hucre'], ['bms', 'bys'], ['obc', 'ysb', 'sarj'], ['acil', 'stop'], ['agirlik', 'kutle'], ['kabuk', 'govde', 'kompozit'],
  ['voltaj', 'gerilim'], ['kablo', 'kesit'], ['takvim', 'teslim', 'tarih'], ['isi', 'sicaklik'], ['kasa', 'sasi', 'kafes'], ['izolasyon', 'yalitim'], ['rapor', 'ttr'],
]

export function kokler(soru: string): string[] {
  const l = new Set<string>()
  for (const k of sade(soru).split(/[^a-z0-9]+/)) {
    if (k.length < 2 || BOS.has(k) || (k.length < 3 && !/\d/.test(k))) continue
    const kok = k.length > 6 ? k.slice(0, 5) : k.slice(0, 4)
    l.add(kok)
    for (const e of ESLER) if (e.some((x) => x.slice(0, kok.length) === kok)) e.forEach((x) => l.add(x.slice(0, 5)))
  }
  return [...l]
}

export interface KuralKaynak { baslik: string; metin: string }

/** Her kaynaktan seçilen satırlar (özgün sırayla). Hiçbiri eşleşmezse her kaynağın ilk satırları gelir. */
export function satirSec(soru: string, kaynaklar: KuralKaynak[], sinir: number): { baslik: string; satirlar: string[] }[] {
  const k = kokler(soru)
  const hepsi = kaynaklar.flatMap((x, ki) => {
    let ust = ''
    return x.metin.split('\n').map((s) => s.trim()).filter(Boolean).map((satir, si) => {
      if (/^#{1,4}\s/.test(satir)) ust = satir.replace(/^#+\s*/, '')
      const kelimeler = sade(satir).split(/[^a-z0-9]+/), ustKelimeler = sade(ust).split(/[^a-z0-9]+/)
      const puan = k.reduce((n, kok) => n + (kelimeler.some((w) => w.startsWith(kok)) ? 2 : 0) + (ustKelimeler.some((w) => w.startsWith(kok)) ? 1 : 0), 0)
      return { ki, si, puan, metin: ust && !satir.startsWith('#') ? `(${ust}) ${satir}` : satir }
    })
  })
  const eslesen = hepsi.filter((x) => x.puan > 0).sort((a, b) => b.puan - a.puan || a.ki - b.ki || a.si - b.si)
  const aday = eslesen.length ? eslesen : hepsi.filter((x) => x.si < 6)
  const secilen: typeof hepsi = []
  let n = 0
  for (const x of aday) {
    if (n + x.metin.length > sinir) continue
    secilen.push(x); n += x.metin.length + 1
  }
  return kaynaklar.map((x, ki) => ({ baslik: x.baslik, satirlar: secilen.filter((s) => s.ki === ki).sort((a, b) => a.si - b.si).map((s) => s.metin) }))
}
