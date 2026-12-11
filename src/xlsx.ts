// Ek kütüphane olmadan gerçek .xlsx (Office Open XML) üretir: birden çok sayfa, kalın başlık, renkli durum hücreleri.
// Zip, sıkıştırmasız (STORE) yazılır; Excel, Numbers ve LibreOffice açar.

export type Hucre = string | number | { v: string | number; stil: 'baslik' | 'yesil' | 'sari' | 'kirmizi' | 'kalin' }
export interface Sayfa { ad: string; satirlar: Hucre[][]; genislik?: number[] }

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }

function zip(dosyalar: [string, string][]): Blob {
  const enc = new TextEncoder()
  const parca: Uint8Array[] = []; const merkez: Uint8Array[] = []; let ofs = 0
  for (const [ad, icerik] of dosyalar) {
    const a = enc.encode(ad), v = enc.encode(icerik), c = crc32(v)
    const y = new Uint8Array(30 + a.length); const d = new DataView(y.buffer)
    d.setUint32(0, 0x04034b50, true); d.setUint16(4, 20, true); d.setUint16(6, 0x0800, true); d.setUint32(14, c, true); d.setUint32(18, v.length, true); d.setUint32(22, v.length, true); d.setUint16(26, a.length, true); y.set(a, 30)
    const m = new Uint8Array(46 + a.length); const md = new DataView(m.buffer)
    md.setUint32(0, 0x02014b50, true); md.setUint16(4, 20, true); md.setUint16(6, 20, true); md.setUint16(8, 0x0800, true); md.setUint32(16, c, true); md.setUint32(20, v.length, true); md.setUint32(24, v.length, true); md.setUint16(28, a.length, true); md.setUint32(42, ofs, true); m.set(a, 46)
    parca.push(y, v); merkez.push(m); ofs += y.length + v.length
  }
  const mBoy = merkez.reduce((t, m) => t + m.length, 0)
  const son = new Uint8Array(22); const sd = new DataView(son.buffer)
  sd.setUint32(0, 0x06054b50, true); sd.setUint16(8, dosyalar.length, true); sd.setUint16(10, dosyalar.length, true); sd.setUint32(12, mBoy, true); sd.setUint32(16, ofs, true)
  return new Blob([...parca, ...merkez, son].map((x) => x.slice().buffer as ArrayBuffer), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

const kac = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
const sutun = (i: number) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26) } return s }
const STIL = { baslik: 1, yesil: 2, sari: 3, kirmizi: 4, kalin: 5 } as const

export function xlsxOlustur(sayfalar: Sayfa[]): Blob {
  const adlar = new Set<string>()
  const temizAd = (a: string) => { let x = a.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sayfa'; let n = 2; while (adlar.has(x)) x = `${x.slice(0, 28)} ${n++}`; adlar.add(x); return x }
  const ads = sayfalar.map((s) => temizAd(s.ad))
  const sayfaXml = (s: Sayfa) => {
    const cols = s.genislik ? `<cols>${s.genislik.map((g, i) => `<col min="${i + 1}" max="${i + 1}" width="${g}" customWidth="1"/>`).join('')}</cols>` : ''
    const rows = s.satirlar.map((r, ri) => `<row r="${ri + 1}">${r.map((h, ci) => {
      const ref = `${sutun(ci)}${ri + 1}`
      const v = typeof h === 'object' ? h.v : h; const st = typeof h === 'object' ? ` s="${STIL[h.stil]}"` : ''
      return typeof v === 'number' ? `<c r="${ref}"${st}><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${kac(v)}</t></is></c>`
    }).join('')}</row>`).join('')
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${rows}</sheetData></worksheet>`
  }
  const stiller = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF1E7A3E"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF9A6700"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE0313B"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F4E8"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF3D6"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE2E3"/></patternFill></fill></fills>
<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="6"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf fontId="2" fillId="3" applyFont="1" applyFill="1"/><xf fontId="3" fillId="4" applyFont="1" applyFill="1"/><xf fontId="4" fillId="5" applyFont="1" applyFill="1"/><xf fontId="4" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  const d: [string, string][] = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ads.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${ads.map((a, i) => `<sheet name="${kac(a)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${ads.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${ads.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', stiller],
    ...sayfalar.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sayfaXml(s)] as [string, string]),
  ]
  return zip(d)
}

/** Dosyayı kaydeder: uygulamada İndirilenler klasörüne yazar ve Finder'da gösterir, tarayıcıda indirir. */
export async function dosyaIndir(ad: string, blob: Blob): Promise<string | null> {
  if ('__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core')
    const yol = await invoke<string>('dosya_kaydet', { ad, veri: Array.from(new Uint8Array(await blob.arrayBuffer())) })
    try { const { revealItemInDir } = await import('@tauri-apps/plugin-opener'); await revealItemInDir(yol) } catch { /* gösterilemezse sorun değil */ }
    return yol
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = ad; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  return null
}
