// ZETA zengin Markdown yanıt oluşturucu: başlıklar, listeler, tablolar, alıntılar, kalın/italik/satır içi kod,
// bağlantılar ve tek tıkla kopyalanabilen dil başlıklı kod blokları.
import { useState, type ReactNode } from 'react'
import { I } from './ui'

function KodBlok({ dil, kod }: { dil: string; kod: string }) {
  const [kopyalandi, setKopyalandi] = useState(false)
  const kopyala = () => {
    void navigator.clipboard?.writeText(kod)
    setKopyalandi(true)
    setTimeout(() => setKopyalandi(false), 1600)
  }
  return (
    <div className="zeta-kod">
      <div className="zeta-kod-ust">
        <span>{dil || 'kod'}</span>
        <button type="button" onClick={kopyala}>
          <I n={kopyalandi ? 'check' : 'copy'} s={12} /> {kopyalandi ? 'Kopyalandı' : 'Kopyala'}
        </button>
      </div>
      <pre><code>{kod}</code></pre>
    </div>
  )
}

function satirIci(metin: string, anahtar: string): ReactNode[] {
  const parcalar: ReactNode[] = []
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()]+))/g
  let son = 0
  let m: RegExpExecArray | null
  let idx = 0
  while ((m = re.exec(metin)) !== null) {
    if (m.index > son) parcalar.push(metin.slice(son, m.index))
    const tam = m[0]
    if (tam.startsWith('`')) {
      parcalar.push(<code key={`${anahtar}-${idx++}`} className="zeta-ic-kod">{tam.slice(1, -1)}</code>)
    } else if (tam.startsWith('**')) {
      parcalar.push(<strong key={`${anahtar}-${idx++}`}>{tam.slice(2, -2)}</strong>)
    } else if (tam.startsWith('*')) {
      parcalar.push(<em key={`${anahtar}-${idx++}`}>{tam.slice(1, -1)}</em>)
    } else if (m[2] && m[3]) {
      parcalar.push(<a key={`${anahtar}-${idx++}`} href={m[3]} target="_blank" rel="noreferrer" className="zeta-link">{m[2]}</a>)
    } else if (m[4]) {
      parcalar.push(<a key={`${anahtar}-${idx++}`} href={m[4]} target="_blank" rel="noreferrer" className="zeta-link">{m[4]}</a>)
    }
    son = m.index + tam.length
  }
  if (son < metin.length) parcalar.push(metin.slice(son))
  return parcalar
}

function bloklariIsle(metin: string, onek: string): ReactNode[] {
  const satirlar = metin.replace(/\r\n/g, '\n').split('\n')
  const sonuc: ReactNode[] = []
  let i = 0

  while (i < satirlar.length) {
    const s = satirlar[i]
    const trim = s.trim()
    if (!trim) { i++; continue }

    // Yatay çizgi
    if (/^([-*_]){3,}$/.test(trim)) {
      sonuc.push(<hr key={`${onek}-hr-${i}`} className="zeta-hr" />)
      i++; continue
    }

    // Başlıklar
    const hM = trim.match(/^(#{1,6})\s+(.+)$/)
    if (hM) {
      const seviye = Math.min(3, hM[1].length)
      const cls = `zeta-h zeta-h${seviye}`
      sonuc.push(<div key={`${onek}-h-${i}`} className={cls}>{satirIci(hM[2], `${onek}-h-${i}`)}</div>)
      i++; continue
    }

    // Alıntı
    if (trim.startsWith('>')) {
      const alinti: string[] = []
      while (i < satirlar.length && satirlar[i].trim().startsWith('>')) {
        alinti.push(satirlar[i].trim().replace(/^>\s?/, ''))
        i++
      }
      sonuc.push(
        <blockquote key={`${onek}-bq-${i}`} className="zeta-alinti">
          {alinti.map((a, j) => <div key={j}>{satirIci(a, `${onek}-bq-${i}-${j}`)}</div>)}
        </blockquote>,
      )
      continue
    }

    // Markdown tablosu
    if (trim.includes('|') && i + 1 < satirlar.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(satirlar[i + 1])) {
      const bol = (r: string) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      const basliklar = bol(s)
      i += 2
      const govde: string[][] = []
      while (i < satirlar.length && satirlar[i].trim().includes('|')) {
        govde.push(bol(satirlar[i]))
        i++
      }
      sonuc.push(
        <div key={`${onek}-tbl-${i}`} className="zeta-tablo-sar">
          <table className="zeta-tablo">
            <thead><tr>{basliklar.map((h, j) => <th key={j}>{satirIci(h, `${onek}-th-${i}-${j}`)}</th>)}</tr></thead>
            <tbody>{govde.map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci}>{satirIci(c, `${onek}-td-${i}-${ri}-${ci}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      )
      continue
    }

    // Madde listesi
    if (/^[-*•]\s+/.test(trim)) {
      const maddeler: string[] = []
      while (i < satirlar.length && /^[-*•]\s+/.test(satirlar[i].trim())) {
        maddeler.push(satirlar[i].trim().replace(/^[-*•]\s+/, ''))
        i++
      }
      sonuc.push(
        <ul key={`${onek}-ul-${i}`} className="zeta-liste">
          {maddeler.map((m, j) => <li key={j}>{satirIci(m, `${onek}-li-${i}-${j}`)}</li>)}
        </ul>,
      )
      continue
    }

    // Numaralı liste
    if (/^\d+\.\s+/.test(trim)) {
      const maddeler: string[] = []
      const bas = parseInt(trim, 10)   // araya alt madde ya da boş satır girince numara 1'den yeniden başlamasın
      while (i < satirlar.length && /^\d+\.\s+/.test(satirlar[i].trim())) {
        maddeler.push(satirlar[i].trim().replace(/^\d+\.\s+/, ''))
        i++
      }
      sonuc.push(
        <ol key={`${onek}-ol-${i}`} start={bas} className="zeta-liste">
          {maddeler.map((m, j) => <li key={j}>{satirIci(m, `${onek}-oli-${i}-${j}`)}</li>)}
        </ol>,
      )
      continue
    }

    // Normal paragraf
    const para: string[] = []
    while (
      i < satirlar.length &&
      satirlar[i].trim() &&
      !/^(#{1,6}\s+|[-*•]\s+|\d+\.\s+|>|([-*_]){3,}$)/.test(satirlar[i].trim()) &&
      !(satirlar[i].includes('|') && i + 1 < satirlar.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(satirlar[i + 1]))
    ) {
      para.push(satirlar[i])
      i++
    }
    sonuc.push(
      <p key={`${onek}-p-${i}`} className="zeta-p">
        {para.map((p, j) => (
          <span key={j}>
            {j > 0 && <br />}
            {satirIci(p, `${onek}-p-${i}-${j}`)}
          </span>
        ))}
      </p>,
    )
  }

  return sonuc
}

export function ZetaMetin({ metin }: { metin: string }) {
  const bolumler: ReactNode[] = []
  const re = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)(?:```|$)/g   // kapanmamış blok (yarım kalan cevap) da kod olarak gösterilir
  let son = 0
  let m: RegExpExecArray | null
  let idx = 0

  while ((m = re.exec(metin)) !== null) {
    if (m.index > son) bolumler.push(...bloklariIsle(metin.slice(son, m.index), `b${idx++}`))
    bolumler.push(<KodBlok key={`k${idx++}`} dil={m[1]} kod={m[2].replace(/\n$/, '')} />)
    son = m.index + m[0].length
  }
  if (son < metin.length) bolumler.push(...bloklariIsle(metin.slice(son), `b${idx++}`))

  return <div className="zeta-md">{bolumler}</div>
}

export function ZetaKopyalaBtn({ metin }: { metin: string }) {
  const [tamam, setTamam] = useState(false)
  return (
    <button
      type="button"
      className="zeta-aksiyon-btn"
      onClick={() => {
        void navigator.clipboard?.writeText(metin)
        setTamam(true)
        setTimeout(() => setTamam(false), 1600)
      }}
    >
      <I n={tamam ? 'check' : 'copy'} s={12} /> {tamam ? 'Kopyalandı' : 'Kopyala'}
    </button>
  )
}

export function ZetaDusunuyor({ etiket = 'ZETA düşünüyor' }: { etiket?: string }) {
  return (
    <div className="zeta-balon assistant">
      <span className="av bot-av" style={{ width: 22, height: 22, marginTop: 2 }}><img src="/zeta-logo.webp" alt="" /></span>
      <div className="zeta-dusunuyor">
        <span>{etiket}</span>
        <i /><i /><i />
      </div>
    </div>
  )
}

/** Yazma kutusunu içeriğe göre 160px'e kadar otomatik büyütür */
export function otoBoyut(el: HTMLTextAreaElement | null) {
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 160)}px`
}

const YOKSAY_KLASOR = /(^|\/)(\.git|node_modules|dist|build|target|__pycache__|\.next|\.vite|Debug|Release)\//i
const OKUNUR_UZANTI = /\.(pdf|kicad_sch|kicad_pcb|kicad_pro|kicad_sym|md|txt|csv|yaml|yml|json|c|h|cpp|hpp|py|ino|ts|tsx|js|xml|log|png|jpe?g|webp)$/i

/** Klasör veya çoklu dosya seçiminden .git/node_modules ve ikili çöpleri ayıklar */
export function zetaDosyaFiltrele(fl: FileList | null, kalanSlot: number): { secilen: File[]; atlanan: number } {
  const ham = [...(fl ?? [])]
  const uygun = ham.filter((f) => {
    const yol = f.webkitRelativePath || f.name
    if (f.name.startsWith('.') || YOKSAY_KLASOR.test(yol)) return false
    return OKUNUR_UZANTI.test(f.name) && f.size <= 15_000_000
  })
  const secilen = uygun.slice(0, Math.max(0, kalanSlot))
  return { secilen, atlanan: Math.max(0, ham.length - secilen.length) }
}

/** PDF, KiCad, kod veya metin dosyalarının içeriğini ZETA'nın okuyabilmesi için tarayıcıda çıkarır */
export async function dosyaMetinCikar(file: File): Promise<string> {
  const ad = file.name.toLowerCase()
  if (ad.endsWith('.pdf')) {
    let temizle: (() => Promise<void>) | null = null
    try {
      const [pdfjsLib, workerMod] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ])
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default
      const buf = await file.arrayBuffer()
      const task = pdfjsLib.getDocument({ data: new Uint8Array(buf) })
      temizle = () => task.destroy()
      const doc = await task.promise
      const sayfalar: string[] = []
      const maks = Math.min(doc.numPages, 12)
      for (let i = 1; i <= maks; i++) {
        const page = await doc.getPage(i)
        const tc = await page.getTextContent()
        const metin = tc.items.map((it) => (it && typeof it === 'object' && 'str' in it ? String((it as { str: unknown }).str) : '')).join(' ').replace(/\s+/g, ' ').trim()
        if (metin) sayfalar.push(`[Sayfa ${i}] ${metin}`)
      }
      const birlesik = sayfalar.join('\n')
      const ekNot = doc.numPages > 12 ? `\n[Not: PDF toplam ${doc.numPages} sayfa, ilk 12 sayfa okundu]` : ''
      return (birlesik.slice(0, 11800) + ekNot) || `(PDF metin katmanı boş: ${file.name})`
    } catch {
      return `(PDF okunamadı: ${file.name})`
    } finally {
      if (temizle) void temizle()
    }
  }
  if (/\.(kicad_sch|kicad_pcb|kicad_pro|kicad_sym|md|txt|csv|yaml|yml|json|c|h|cpp|hpp|py|ino|ts|tsx|js|xml|log)$/i.test(ad) && file.size <= 3_000_000) {
    try {
      const txt = await file.text()
      return txt.slice(0, 12000)
    } catch {
      return `(Dosya okunamadı: ${file.name})`
    }
  }
  return `(İkili/görsel dosya: ${file.name}, ${Math.round(file.size / 1024)} KB)`
}
