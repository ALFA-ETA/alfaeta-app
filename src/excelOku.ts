// Excel (.xlsx) ve CSV dosyasını tablo olarak okur. Ek kütüphane yok: xlsx bir zip dosyasıdır,
// içindeki çalışma kitabı, ortak metinler ve sayfalar dosyaOku'daki zip açıcıyla okunur.
import { zipOku } from './dosyaOku'

export type Deger = string | number
export interface OkunanSayfa { ad: string; satirlar: Deger[][] }

const xml = (t: string) => new DOMParser().parseFromString(t, 'application/xml')
const etiket = (d: Document | Element, ad: string) => Array.from(d.getElementsByTagNameNS('*', ad))
const sutunNo = (ref: string) => { let n = 0; for (const c of ref.replace(/\d+/g, '')) n = n * 26 + (c.charCodeAt(0) - 64); return n - 1 }

async function xlsxOku(buf: ArrayBuffer): Promise<OkunanSayfa[]> {
  const kitap = await zipOku(buf, 'xl/workbook.xml')
  if (!kitap) throw new Error('Bu dosya Excel (.xlsx) olarak açılamadı')
  const iliski = await zipOku(buf, 'xl/_rels/workbook.xml.rels')
  const hedef = new Map<string, string>()
  if (iliski) for (const r of etiket(xml(iliski), 'Relationship')) {
    const t = r.getAttribute('Target') ?? ''
    hedef.set(r.getAttribute('Id') ?? '', t.startsWith('/') ? t.slice(1) : `xl/${t}`)
  }
  const ortakXml = await zipOku(buf, 'xl/sharedStrings.xml')
  const ortak = ortakXml ? etiket(xml(ortakXml), 'si').map((si) => etiket(si, 't').map((t) => t.textContent ?? '').join('')) : []
  const sayfalar: OkunanSayfa[] = []
  for (const [i, sh] of etiket(xml(kitap), 'sheet').entries()) {
    const rid = sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ?? sh.getAttribute('r:id') ?? ''
    const icerik = await zipOku(buf, hedef.get(rid) ?? `xl/worksheets/sheet${i + 1}.xml`)
    if (!icerik) continue
    const satirlar: Deger[][] = []
    for (const row of etiket(xml(icerik), 'row')) {
      const r = Number(row.getAttribute('r') ?? satirlar.length + 1) - 1
      const satir: Deger[] = []
      let sira = 0
      for (const c of etiket(row, 'c')) {
        const ref = c.getAttribute('r'); const col = ref ? sutunNo(ref) : sira
        sira = col + 1
        const tur = c.getAttribute('t'); const v = etiket(c, 'v')[0]?.textContent ?? ''
        let d: Deger = ''
        if (tur === 's') d = ortak[Number(v)] ?? ''
        else if (tur === 'inlineStr') d = etiket(c, 't').map((t) => t.textContent ?? '').join('')
        else if (tur === 'str' || tur === 'e') d = v
        else if (tur === 'b') d = v === '1' ? 'DOĞRU' : 'YANLIŞ'
        else if (v !== '') d = Number(v)
        satir[col] = typeof d === 'string' ? d.trim() : d
      }
      satirlar[r] = Array.from(satir, (x) => x ?? '')
    }
    sayfalar.push({ ad: sh.getAttribute('name') ?? `Sayfa ${i + 1}`, satirlar: Array.from(satirlar, (x) => x ?? []) })
  }
  return sayfalar
}

function csvOku(metin: string): OkunanSayfa[] {
  const ilk = metin.split(/\r?\n/, 1)[0] ?? ''
  const ayr = [';', '\t', ','].sort((a, b) => ilk.split(b).length - ilk.split(a).length)[0]
  const satirlar: Deger[][] = []; let satir: Deger[] = []; let h = ''; let tirnak = false
  const hucre = () => { const t = h.trim(); const n = Number(t.replace(',', '.')); satir.push(t !== '' && /^-?[\d.,]+$/.test(t) && !Number.isNaN(n) ? n : t); h = '' }
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i]
    if (tirnak) { if (c === '"' && metin[i + 1] === '"') { h += '"'; i++ } else if (c === '"') tirnak = false; else h += c }
    else if (c === '"') tirnak = true
    else if (c === ayr) hucre()
    else if (c === '\n' || c === '\r') { if (c === '\r' && metin[i + 1] === '\n') i++; hucre(); satirlar.push(satir); satir = [] }
    else h += c
  }
  if (h || satir.length) { hucre(); satirlar.push(satir) }
  return [{ ad: 'CSV', satirlar }]
}

/** Dosyayı okur; .xls (eski Excel) desteklenmez, kullanıcıya .xlsx olarak kaydetmesi söylenir. */
export async function tabloOku(dosya: File): Promise<OkunanSayfa[]> {
  const ad = dosya.name.toLowerCase()
  const buf = await dosya.arrayBuffer()
  if (ad.endsWith('.csv') || ad.endsWith('.tsv') || ad.endsWith('.txt')) {
    let t = new TextDecoder('utf-8').decode(buf)
    if (t.includes('�')) t = new TextDecoder('windows-1254').decode(buf) // Türkçe Excel'in CSV'si
    return csvOku(t.replace(/^﻿/, ''))
  }
  if (ad.endsWith('.xls')) throw new Error('Eski .xls biçimi açılamıyor. Excel\'de "Farklı Kaydet > Excel Çalışma Kitabı (.xlsx)" ile kaydedip tekrar dene.')
  return xlsxOku(buf)
}
