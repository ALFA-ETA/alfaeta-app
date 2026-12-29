// Word, Excel ve düz metin dosyalarının içeriğini gösterir (biçim değil, okunabilir içerik).
import { useEffect, useState } from 'react'
import { dosyaOku } from './depo'
import { zipOku } from './dosyaOku'
import { tabloOku, type OkunanSayfa } from './excelOku'

export const belgeOnizlenir = (ad: string) => /\.(docx|xlsx|csv|tsv|txt|md|json|log|c|h|cpp|py|ino|ts|js)$/i.test(ad)
const SINIR = 10 * 1024 * 1024, SATIR = 500

type Icerik = { metin: string } | { sayfalar: OkunanSayfa[] }

async function oku(ref: string, ad: string): Promise<Icerik | string> {
  const b = await dosyaOku(ref)
  if (!b) return 'Dosya bulunamadı.'
  if (b.size > SINIR) return 'Dosya önizleme için çok büyük. İndirip açabilirsin.'
  if (/\.(xlsx|csv|tsv)$/i.test(ad)) return { sayfalar: await tabloOku(new File([b], ad)) }
  if (!/\.docx$/i.test(ad)) return { metin: (await b.text()).slice(0, 200_000) }
  const xml = await zipOku(await b.arrayBuffer(), 'word/document.xml')
  if (!xml) return 'Word dosyası açılamadı. İndirip açabilirsin.'
  const paragraflar = [...new DOMParser().parseFromString(xml, 'application/xml').getElementsByTagName('w:p')]
  return { metin: paragraflar.map((p) => [...p.getElementsByTagName('w:t')].map((t) => t.textContent).join('')).join('\n') }
}

export default function BelgeOnizleme({ dosyaRef, ad }: { dosyaRef: string; ad: string }) {
  const [icerik, setIcerik] = useState<Icerik | string | null>(null)
  const [sayfa, setSayfa] = useState(0)
  useEffect(() => {
    let iptal = false
    setIcerik(null); setSayfa(0)
    void oku(dosyaRef, ad).catch(() => 'Dosya açılamadı. İndirip açabilirsin.').then((x) => { if (!iptal) setIcerik(x) })
    return () => { iptal = true }
  }, [dosyaRef, ad])

  if (icerik === null) return <div className="oz-bilgi">Önizleme yükleniyor…</div>
  if (typeof icerik === 'string') return <div className="oz-bilgi">{icerik}</div>
  if ('metin' in icerik) return <div className="oz-kagit secilebilir"><pre>{icerik.metin || 'Bu dosyada metin yok.'}</pre></div>
  const t = icerik.sayfalar[sayfa]
  return (
    <div className="oz-kagit secilebilir">
      {icerik.sayfalar.length > 1 && <div className="oz-sayfalar">{icerik.sayfalar.map((x, i) => <button key={x.ad} type="button" className={i === sayfa ? 'secili' : ''} onClick={() => setSayfa(i)}>{x.ad}</button>)}</div>}
      <table><tbody>{t?.satirlar.slice(0, SATIR).map((r, i) => <tr key={i}>{r.map((h, j) => <td key={j}>{h}</td>)}</tr>)}</tbody></table>
      {(t?.satirlar.length ?? 0) > SATIR && <p>İlk {SATIR} satır gösteriliyor. Tamamı için indir.</p>}
    </div>
  )
}
