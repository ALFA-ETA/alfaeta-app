// Word (.docx) ve PDF dosyasından sayfa, kelime ve şekil sayısını okur. Ek kütüphane yok:
// docx bir zip dosyasıdır, içindeki docProps/app.xml ve word/document.xml tarayıcının DecompressionStream'iyle açılır.

export interface DosyaBilgi { sayfa: number; kelime: number; sekil: number; boyut: string }

export const boyutYazi = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

async function zipOku(buf: ArrayBuffer, ad: string): Promise<string | null> {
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

export async function dosyaBilgi(f: File): Promise<DosyaBilgi> {
  const buf = await f.arrayBuffer()
  const boyut = boyutYazi(f.size)
  try {
    if (/\.pdf$/i.test(f.name)) {
      const m = new TextDecoder('latin1').decode(new Uint8Array(buf))
      const sayfa = (m.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length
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
