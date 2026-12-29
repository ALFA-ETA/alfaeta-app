// Yapay zekâsız yardımcılar: benzer arıza, toplantı notundan görev taslağı, haftalık özet. Veri cihazdan çıkmaz.
import { bugunStr, gorevBittiMi, gun, mezunMu, type BirimId, type DemoVeri, type Test, type Uye } from './data/demo'
import { ttrListesi } from './data/ttr'

const kucuk = (x: string) => x.toLocaleLowerCase('tr')
const DOLGU = new Set(['bir', 'için', 'ile', 'gibi', 'daha', 'çok', 'sonra', 'önce', 'oldu', 'olan', 'olarak', 'değil', 'var', 'yok', 'arıza', 'test', 'sorun', 'problem', 'araç', 'araçta'])
/** Ek farkları eşleşmeyi bozmasın: sözcüğün ilk beş harfi */
const kokler = (x: string) => new Set((kucuk(x).match(/[\p{L}\d]{3,}/gu) ?? []).filter((k) => !DOLGU.has(k)).map((k) => k.slice(0, 5)))

/** En az iki ortak sözcüğü olan eski arızalar; çözülmüş olanlar öne gelir */
export function benzerArizalar(testler: Test[], metin: string, birim?: BirimId, haric?: string): Test[] {
  const q = kokler(metin)
  if (q.size < 2) return []
  return testler
    .filter((t) => t.tur === 'ariza' && t.id !== haric)
    .map((t) => {
      const k = kokler([t.baslik, t.amac, t.belirtiler, t.olasiNeden, t.sorun].join(' '))
      const ortak = [...q].filter((x) => k.has(x)).length
      return { t, ortak, puan: ortak + (t.birim === birim ? 0.5 : 0) + (t.cozum ? 0.3 : 0) }
    })
    .filter((x) => x.ortak >= 2)
    .sort((a, b) => b.puan - a.puan || b.t.tarih.localeCompare(a.t.tarih))
    .slice(0, 3)
    .map((x) => x.t)
}

export interface GorevTaslak { sec: boolean; baslik: string; atanan?: string; son: string }
const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık']
export const NOT_SINIR = 20

/** "12.01" ya da "12 Ocak"; yılı yazılmayan geçmiş tarih gelecek yıla sayılır */
function tarihBul(satir: string): string | undefined {
  const s = kucuk(satir)
  const sayi = s.match(/(?<![\d.,])(\d{1,2})[./](\d{1,2})(?:[./](20\d\d))?(?![\d.,]|\s*(?:v|a|mm|cm|kg)\b)/)
  const ad = s.match(new RegExp(`(?<!\\d)(\\d{1,2})\\s+(${AYLAR.join('|')})`))
  const g = Number(sayi?.[1] ?? ad?.[1]), a = sayi ? Number(sayi[2]) : ad ? AYLAR.indexOf(ad[2]) + 1 : 0
  if (!(g >= 1 && a >= 1 && a <= 12)) return undefined
  const yaz = (y: number) => `${y}-${String(a).padStart(2, '0')}-${String(g).padStart(2, '0')}`
  const yil = Number(sayi?.[3]) || Number(bugunStr().slice(0, 4))
  const t = sayi?.[3] || yaz(yil) >= bugunStr() ? yaz(yil) : yaz(yil + 1)
  return new Date(`${t}T12:00`).getDate() === g ? t : undefined
}

/** Satırda adı geçen tek üye. Aynı ada uyan birden çok üye ya da birden çok kişi varsa seçim kaptana kalır. */
function kisiBul(satir: string, liste: Uye[]): string | undefined {
  const s = ` ${kucuk(satir).replace(/['’]\p{L}+/gu, '').replace(/[^\p{L}\d]+/gu, ' ')} `
  const tam = liste.filter((u) => s.includes(` ${kucuk(u.ad)} `))
  if (tam.length) return tam.length === 1 ? tam[0].id : undefined
  const ilk = liste.filter((u) => s.includes(` ${kucuk(u.ad).split(' ')[0]} `))
  return ilk.length === 1 ? ilk[0].id : undefined
}

/** Her satır bir taslak. Madde imiyle başlayan ya da adı geçen satırlar işaretli gelir. */
export function nottanGorevler(not: string, uyeler: Uye[]): GorevTaslak[] {
  return not.split('\n').map((x) => x.trim()).filter((x) => x.length > 3 && !x.endsWith(':')).slice(0, NOT_SINIR).map((satir) => {
    const madde = /^([-*•–]|\d{1,2}[.)]\s)/.test(satir)
    const metin = satir.replace(/^([-*•–]|\d{1,2}[.)]\s)\s*/, '')
    const atanan = kisiBul(metin, uyeler)
    return { sec: madde || !!atanan, baslik: metin.slice(0, 120), atanan, son: tarihBul(metin) ?? gun(7) }
  })
}

/** Son 7 günün sayımı. raporGorur yoksa rapor satırları yazılmaz (göremediği raporu "eksik" saymasın). */
export function haftalikOzet(v: DemoVeri, kap: BirimId | 'hepsi', raporGorur: boolean): { baslik: string; satirlar: string[] }[] {
  const bas = gun(-6), bugun = bugunStr()
  const uyeler = v.uyeler.filter((u) => !u.ayrildi && !u.donduruldu && !mezunMu(u) && (kap === 'hepsi' || u.birim === kap))
  const idler = new Set(uyeler.map((u) => u.id))
  const ad = (id: string) => v.uyeler.find((u) => u.id === id)?.ad ?? 'Üye'
  const bolum: { baslik: string; satirlar: string[] }[] = []
  const ekle = (baslik: string, satirlar: string[]) => bolum.push({ baslik: `${baslik} (${satirlar.length})`, satirlar })

  if (raporGorur) {
    const yazan = new Set(v.raporlar.filter((r) => r.tarih >= bas).map((r) => r.uye))
    ekle('Rapor yazmayanlar', uyeler.filter((u) => !yazan.has(u.id)).map((u) => u.ad))
  }
  const gorevler = v.gorevler.filter((g) => idler.has(g.atanan))
  ekle('Biten görevler', gorevler.filter((g) => g.durum === 'bitti' && (g.bitis ?? '').slice(0, 10) >= bas).map((g) => `${g.baslik} · ${ad(g.atanan)}`))
  ekle('Günü geçen görevler', gorevler.filter((g) => !gorevBittiMi(v, g) && g.son < bugun).map((g) => `${g.baslik} · ${ad(g.atanan)} (${g.son.split('-').reverse().join('.')})`))
  ekle('Açık arızalar', v.testler.filter((t) => t.tur === 'ariza' && t.sonuc !== 'cozuldu' && (kap === 'hepsi' || t.birim === kap))
    .map((t) => `${t.baslik}${t.onem === 'kritik' ? ' · kritik' : ''}${t.tarih >= bas ? ' · yeni' : ''}`))
  ekle('Az kalan ve biten malzemeler', (v.malzemeler ?? []).filter((m) => !m.arsiv && m.miktar <= m.min && (kap === 'hepsi' || m.birim === kap)).map((m) => `${m.ad} (${m.miktar} ${m.olcu})`))
  ekle('30 gün içinde teslimi olan TTR bölümleri', ttrListesi(v).filter((b) => b.durum !== 'bitti' && b.son <= gun(30) && (kap === 'hepsi' || b.birim === kap)).map((b) => `${b.ad} (${b.son.split('-').reverse().join('.')})`))
  return bolum
}
