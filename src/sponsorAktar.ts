// Birimlerin Excel'indeki sponsor tablosunu firma kayıtlarına, kayıtları da aynı düzende tabloya çevirir. Hiçbir hücre sessizce atılmaz: yerine oturmayan bilgi nota yazılır.
import { bugunStr, type BirimId, type SponsorAday, type Uye } from './data/demo'
import type { OkunanSayfa } from './excelOku'
import { firmaAnahtari, mailGecerli, sonGonderim } from './sponsor'

const SUTUN: [keyof typeof BOS, RegExp][] = [
  ['firma', /^(firma|sirket|kurulus)(lar|ismi|isimleri|adi|adlari|unvani)?$/], ['destek', /^destek/], ['ilgili', /^yetkili/], ['ekleyen', /^ekleyen/], ['gecen', /^iletisimegecen/], ['temas', /^(iletisimegecme|tarih)/],
  ['iletisim', /^(diger)?(iletisim|telefon|tel$|mail|eposta|web)/], ['istek', /^(talep|istenen)/], ['kullanim', /^(kullanim|aracta)/], ['neden', /^neden/], ['not', /^(not|aciklama)/], ['durum', /^durum/],
]
const BOS = { firma: '', destek: '', ilgili: '', ekleyen: '', gecen: '', temas: '', iletisim: '', istek: '', kullanim: '', neden: '', not: '', durum: '' }
/** "Firma Yetkilisi", "Şirket Maili" gibi başlıklarda asıl bilgi ikinci kelimededir */
const alanBul = (h: string) => { const n = firmaAnahtari(h), bul = (x: string) => SUTUN.find(([, r]) => r.test(x))?.[0]; return bul(n) ?? bul(n.replace(/^(firma|sirket)(nin)?/, '')) }
const DURUM: Record<SponsorAday['durum'], string> = { yazilacak: 'Yazılacak', yazildi: 'Yazıldı', gorusuluyor: 'Görüşülüyor', oldu: 'Sponsor oldu', olmadi: 'Olmadı' }
export interface AktarSatir { aday: Omit<SponsorAday, 'id' | 'ekleyen' | 'zaman'>; /** Aktarılır ama düzeltilmesi gerekir */ uyari: string[]; /** Doluysa aktarılmaz */ atla?: string }

const tarihOku = (t: string) => {
  // Excel tarihi 30.12.1899'dan bu yana geçen gün sayısı olarak saklar
  if (/^\d{5}(\.\d+)?$/.test(t)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(t)) * 864e5).toISOString().slice(0, 10)
  const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(t)
  const x = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : /^\d{4}-\d{2}-\d{2}/.exec(t)?.[0]
  return x && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x ? x : ''
}
/** Adı tek bir üyeye uyuyorsa o üye ("Yiğit" ya da "Yiğit Örnek") */
const uyeBul = (ad: string, uyeler: Uye[]) => {
  const x = firmaAnahtari(ad)
  if (!x) return undefined
  const tam = uyeler.filter((u) => firmaAnahtari(u.ad) === x), l = tam.length ? tam : uyeler.filter((u) => firmaAnahtari(u.ad.split(' ')[0]) === x)
  return l.length === 1 ? l[0] : undefined
}

/** İlk 10 satırda firma sütunu olan, en çok sütunu tanınan satır; yoksa null */
function baslikBul(tablo: string[][]) {
  let en: { bas: number; puan: number } | null = null
  tablo.slice(0, 10).forEach((r, bas) => { const l = r.map(alanBul), puan = l.filter(Boolean).length; if (l.includes('firma') && puan > (en?.puan ?? 0)) en = { bas, puan } })
  return en as { bas: number; puan: number } | null
}
/** Birimin adını taşıyan sayfa, yoksa firma sütunu olan ilk sayfa */
export function sayfaSec(sayfalar: OkunanSayfa[], birimAdi: string): string[][] {
  const l = sayfalar.map((x) => ({ ad: x.ad, t: x.satirlar.map((r) => r.map(String)) })).filter((x) => baslikBul(x.t))
  return (l.find((x) => firmaAnahtari(x.ad) === firmaAnahtari(birimAdi)) ?? l[0])?.t ?? []
}

/** Tabloda firma sütunu yoksa null */
export function tabloyuCevir(tablo: string[][], birim: BirimId, ben: Uye, uyeler: Uye[], mevcut: SponsorAday[]): AktarSatir[] | null {
  const bas = baslikBul(tablo)?.bas
  if (bas === undefined) return null
  const basliklar = tablo[bas].map((h) => ({ h, alan: alanBul(h) }))
  const gorulen = new Map(mevcut.map((a) => [firmaAnahtari(a.firma), 'Listede zaten var']))
  return tablo.slice(bas + 1).flatMap((r): AktarSatir[] => {
    const x = { ...BOS }, notlar: string[] = [], uyari: string[] = []
    basliklar.forEach(({ h, alan }, i) => {
      const d = (r[i] ?? '').trim()
      if (!d) return
      if (!alan) notlar.push(h ? `${h}: ${d}` : d)
      else x[alan] = x[alan] ? `${x[alan]}\n${d}` : d
    })
    const kes = (t: string, n: number, ad: string) => { if (t.length > n) notlar.push(`${ad}: ${t}`); return t.slice(0, n).trim() || undefined }
    const firma = x.firma.replace(/\s+/g, ' ')
    if (!firma && !Object.values(x).some(Boolean)) return []
    // Aynı hücrede birden çok mail, telefon ve site olabilir
    let kalan = x.iletisim
    const al = (re: RegExp) => { const l = kalan.match(re) ?? []; kalan = kalan.replace(re, ' '); return l }
    const adresler = al(/[^\s,;:/()<>|]*@[^\s,;:/()<>|]*/g).map((m) => m.replace(/^\.+|\.+$/g, ''))
    const iyi = adresler.filter(mailGecerli), kotu = adresler.filter((m) => !mailGecerli(m))
    const siteler = al(/(?:https?:\/\/|www\.)[^\s,;]+/gi)
    const teller = al(/\+?\(?\d[\d ()-]{8,}\d/g).map((t) => t.trim())
    if (kotu.length) uyari.push(`Mail adresi hatalı: ${kotu.join(', ')}`)
    if (iyi.length > 1) notlar.push(`Diğer mail: ${iyi.slice(1).join(', ')}`)
    if (kotu.length) notlar.push(`Kontrol edilecek mail: ${kotu.join(', ')}`)
    if (siteler.length > 1) notlar.push(`Diğer site: ${siteler.slice(1).join(', ')}`)
    const arta = kalan.replace(/[\s,;:/|()-]+/g, ' ').trim()
    if (arta) notlar.push(`İletişim: ${kalan.replace(/\s+/g, ' ').replace(/^[\s,;:/|-]+|[\s,;/|-]+$/g, '')}`)
    const temas = tarihOku(x.temas)
    if (x.temas && (!temas || temas > bugunStr())) { uyari.push(`Tarih okunamadı: ${x.temas}`); notlar.push(`İletişime geçme tarihi: ${x.temas}`) }
    const kisi = uyeBul(x.gecen, uyeler) ?? uyeBul(x.ekleyen, uyeler)
    if (x.ekleyen) notlar.push(`Excel'de ekleyen: ${x.ekleyen}`)
    if (x.gecen && !uyeBul(x.gecen, uyeler)) notlar.push(`Excel'de iletişime geçen: ${x.gecen}`)
    const gecerliTemas = temas && temas <= bugunStr() ? temas : undefined
    const durum = (Object.keys(DURUM) as SponsorAday['durum'][]).find((d) => firmaAnahtari(DURUM[d]) === firmaAnahtari(x.durum))
    if (x.durum && !durum) notlar.push(`Durum: ${x.durum}`)
    const aday: AktarSatir['aday'] = {
      firma: firma.slice(0, 120), birim, sorumlu: (kisi ?? ben).id, durum: durum ?? (gecerliTemas ? 'yazildi' : 'yazilacak'), temas: gecerliTemas,
      destek: kes(x.destek, 300, 'Destek türü'), ilgili: kes(x.ilgili, 120, 'Yetkili'), eposta: iyi[0], telefon: kes(teller.join(' / '), 200, 'Telefon'),
      web: siteler[0] ? (/^https?:/i.test(siteler[0]) ? siteler[0] : `https://${siteler[0]}`) : undefined,
      istek: kes(x.istek, 500, 'Talep'), kullanim: kes(x.kullanim, 300, 'Kullanım'), neden: kes(x.neden, 500, 'Neden'),
    }
    const not = [x.not, ...notlar].filter(Boolean).join('\n')
    if (not.length > 1000) uyari.push('Not 1000 harfi geçiyor, sonu kesilir')
    aday.not = not.slice(0, 1000) || undefined
    const anahtar = firmaAnahtari(firma)
    const atla = !anahtar ? 'Firma adı yok' : gorulen.get(anahtar)
    if (anahtar && !gorulen.has(anahtar)) gorulen.set(anahtar, 'Dosyada iki kez var')
    if (!iyi.length && !kotu.length && !atla) uyari.push('Mail adresi yok')
    return [{ aday, uyari, ...(atla ? { atla } : {}) }]
  })
}

/** Ekiplerin Excel'iyle aynı sütunlar, sonda uygulamanın üç alanı. Aktarırken nota yazılanlar kendi sütununa döner, çıktı olduğu gibi geri aktarılabilir. */
export const BASLIKLAR = ['Firma İsmi', 'Destek Türü', 'Yetkili Bilgisi', 'Ekleyen Kişi', 'İletişime Geçen Kişi', 'İletişim Bilgisi', 'DİĞER İLETİŞİM BİLGİLERİ', 'İletişime Geçme Tarihi', 'Talep Edilen Malzeme/Hizmet', 'NOTLAR', 'Araçta Kullanım', 'Neden Bu Firma', 'Durum']
export function tabloyaCevir(l: SponsorAday[], uyeAdi: (id: string) => string): string[][] {
  return l.map((a) => {
    const diger = [a.eposta, a.web], not: string[] = []
    let ekleyen = '', gecen = ''
    for (const s of (a.not ?? '').split('\n')) {
      const [, tur, d] = /^(Excel'de ekleyen|Excel'de iletişime geçen|Diğer mail|Kontrol edilecek mail|Diğer site|İletişim): (.+)$/.exec(s) ?? []
      if (tur === "Excel'de ekleyen") ekleyen = d
      else if (tur === "Excel'de iletişime geçen") gecen = d
      else if (tur) diger.push(d)
      else not.push(s)
    }
    const temas = a.temas ?? sonGonderim(a)?.tarih
    // Aktarılan firmada henüz kimse yazmadıysa bu sütun boş kalır: aktaran kişi yazmış gibi görünmesin
    if (!gecen && (temas || a.durum !== 'yazilacak' || (!ekleyen && a.sorumlu !== a.ekleyen))) gecen = uyeAdi(a.sorumlu)
    return [a.firma, a.destek, a.ilgili, ekleyen || uyeAdi(a.ekleyen), gecen, a.telefon, diger.filter(Boolean).join('\n'), temas?.slice(0, 10).split('-').reverse().join('.'), a.istek, not.join('\n'), a.kullanim, a.neden, DURUM[a.durum]].map((x) => x ?? '')
  })
}
