// Word (.docx) ve PDF dosyasından sayfa, kelime ve şekil sayısını okur. Ek kütüphane yok:
// docx bir zip dosyasıdır, içindeki docProps/app.xml ve word/document.xml tarayıcının DecompressionStream'iyle açılır.

export interface DosyaBilgi { sayfa: number; kelime: number; sekil: number; boyut: string }

export const boyutYazi = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

export async function zipOku(buf: ArrayBuffer, ad: string): Promise<string | null> {
  const v = new DataView(buf)
  let e = buf.byteLength - 22
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) return null
  const adet = v.getUint16(e + 10, true)
  let p = v.getUint32(e + 16, true)
  const dec = new TextDecoder()
  for (let i = 0; i < adet; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) return null
    const yontem = v.getUint16(p + 10, true), boy = v.getUint32(p + 20, true)
    const adBoy = v.getUint16(p + 28, true), ekBoy = v.getUint16(p + 30, true), notBoy = v.getUint16(p + 32, true)
    const yerel = v.getUint32(p + 42, true)
    const isim = dec.decode(new Uint8Array(buf, p + 46, adBoy))
    if (isim === ad) {
      const veriBas = yerel + 30 + v.getUint16(yerel + 26, true) + v.getUint16(yerel + 28, true)
      const ham = new Uint8Array(buf, veriBas, boy)
      if (yontem === 0) return dec.decode(ham)
      if (yontem !== 8 || typeof DecompressionStream === 'undefined') return null
      const ak = new Blob([ham]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      return await new Response(ak).text()
    }
    p += 46 + adBoy + ekBoy + notBoy
  }
  return null
}

/** PDF sayfa sayısı: sayfa ağacının kökündeki /Count. Yeni PDF'lerde sayfa nesneleri sıkıştırılmış nesne akışlarında
 *  (/ObjStm) durur; düz metinde görünmezse bu akışlar tarayıcının kendi açıcısıyla (DecompressionStream) açılıp tekrar aranır. */
async function pdfSayfa(b: Uint8Array, m: string): Promise<number> {
  const say = (t: string) => {
    const kok = [...t.matchAll(/\/Type\s*\/Pages\b[^]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^]*?\/Type\s*\/Pages\b/g)].map((x) => +(x[1] ?? x[2]))
    if (kok.length) return Math.max(...kok)
    return (t.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length
  }
  const duz = say(m)
  if (duz > 0 || typeof DecompressionStream === 'undefined') return duz
  let ac = ''
  for (const x of m.matchAll(/\/Type\s*\/ObjStm[^]*?stream\r?\n/g)) {
    const bas = x.index! + x[0].length
    let son = m.indexOf('endstream', bas)
    if (son < 0) continue
    while (son > bas && (b[son - 1] === 10 || b[son - 1] === 13)) son--
    // Akışın sonundaki fazlalık baytlar hata verdirse de açılabilen kısım okunur
    const okuyucu = new Blob([b.slice(bas, son)]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
    const td = new TextDecoder('latin1')
    try { for (;;) { const { done, value } = await okuyucu.read(); if (done) break; ac += td.decode(value, { stream: true }) } } catch { /* bozuk kuyruk: okunan yeter */ }
  }
  return say(ac)
}

export async function dosyaBilgi(f: File): Promise<DosyaBilgi> {
  const buf = await f.arrayBuffer()
  const boyut = boyutYazi(f.size)
  try {
    if (/\.pdf$/i.test(f.name)) {
      const m = new TextDecoder('latin1').decode(new Uint8Array(buf))
      const sayfa = await pdfSayfa(new Uint8Array(buf), m)
      const sekil = (m.match(/\/Subtype\s*\/Image/g) ?? []).length
      return { sayfa: Math.max(1, sayfa), kelime: Math.round(Math.max(1, sayfa) * 330), sekil, boyut }
    }
    if (/\.docx$/i.test(f.name)) {
      const app = (await zipOku(buf, 'docProps/app.xml')) ?? ''
      const doc = (await zipOku(buf, 'word/document.xml')) ?? ''
      const say = (x: string) => Number(app.match(new RegExp(`<${x}>(\\d+)</${x}>`))?.[1] ?? 0)
      const metin = doc.replace(/<w:p[ >]/g, ' $&').replace(/<[^>]+>/g, '')
      const kelime = say('Words') || (metin.match(/\S+/g) ?? []).length
      const sekil = (doc.match(/<w:drawing>|<w:pict>/g) ?? []).length
      return { sayfa: say('Pages') || Math.max(1, Math.ceil(kelime / 330)), kelime, sekil, boyut }
    }
  } catch { /* okunamazsa tahmin */ }
  return { sayfa: 1, kelime: 0, sekil: 0, boyut }
}

/** .xlsx dosyasının ilk sayfasını satır satır metin olarak okur; boş satırlar atlanır. Okunamazsa null */
export async function xlsxOku(buf: ArrayBuffer): Promise<string[][] | null> {
  const xml = async (ad: string) => { const t = await zipOku(buf, ad); return t ? new DOMParser().parseFromString(t, 'application/xml') : null }
  const el = (d: Document | Element, ad: string) => [...d.getElementsByTagNameNS('*', ad)]
  // Okunuş notları (rPh) hücrenin metni değildir
  const metin = (e: Element) => el(e, 't').filter((t) => t.parentElement?.localName !== 'rPh').map((t) => t.textContent ?? '').join('')
  const kitap = await xml('xl/workbook.xml'), bag = await xml('xl/_rels/workbook.xml.rels')
  if (!kitap || !bag) return null
  const kimlik = [...(el(kitap, 'sheet')[0]?.attributes ?? [])].find((x) => x.localName === 'id' && x.prefix)?.value
  const hedef = el(bag, 'Relationship').find((x) => x.getAttribute('Id') === kimlik)?.getAttribute('Target')
  const sayfa = hedef && await xml(hedef.startsWith('/') ? hedef.slice(1) : `xl/${hedef}`)
  if (!sayfa) return null
  const ortakXml = await xml('xl/sharedStrings.xml'), ortak = ortakXml ? el(ortakXml, 'si').map(metin) : []
  return el(sayfa, 'row').map((r) => {
    const satir: string[] = []
    el(r, 'c').forEach((c, i) => {
      const harf = /^[A-Z]+/.exec(c.getAttribute('r') ?? '')?.[0]
      const s = harf ? [...harf].reduce((n, h) => n * 26 + h.charCodeAt(0) - 64, 0) - 1 : i
      const tur = c.getAttribute('t'), v = el(c, 'v')[0]?.textContent ?? ''
      satir[s] = (tur === 's' ? ortak[Number(v)] ?? '' : tur === 'inlineStr' ? metin(c) : tur === 'e' ? '' : v).trim()
    })
    return Array.from(satir, (x) => x ?? '')
  }).filter((r) => r.some(Boolean))
}
