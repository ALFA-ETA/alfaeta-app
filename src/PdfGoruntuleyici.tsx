// Adobe Acrobat tarzı uygulama içi PDF görüntüleyici (pdfjs-dist).
// Sağda dikey kontrol çubuğu: sayfa numarası / toplam, önceki-sonraki, 90° döndür, 1:1 / genişliğe sığdır, yakınlaştır/uzaklaştır, tam ekran.
import { useCallback, useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { I } from './ui'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

interface PdfGoruntuleyiciProps {
  blob: Blob
  tamEkran: boolean
  tamEkranDegis: () => void
}

function PdfSayfa({
  doc,
  sayfaNo,
  olcek,
  aci,
  gorunurOldu,
}: {
  doc: pdfjsLib.PDFDocumentProxy
  sayfaNo: number
  olcek: number
  aci: number
  gorunurOldu: (n: number) => void
}) {
  const sarRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [gorunur, setGorunur] = useState(sayfaNo <= 3)

  useEffect(() => {
    const el = sarRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          setGorunur(e.isIntersecting)
          if (e.intersectionRatio >= 0.45) gorunurOldu(sayfaNo)
        }
      },
      { rootMargin: '600px 0px', threshold: [0.05, 0.45] },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [sayfaNo, gorunurOldu])

  useEffect(() => {
    if (!gorunur) return
    let iptal = false
    let gorev: pdfjsLib.RenderTask | null = null
    ;(async () => {
      try {
        const page = await doc.getPage(sayfaNo)
        if (iptal) return
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
        const vp = page.getViewport({ scale: olcek, rotation: aci })
        const canvas = canvasRef.current
        if (!canvas) return
        canvas.width = Math.floor(vp.width * dpr)
        canvas.height = Math.floor(vp.height * dpr)
        canvas.style.width = `${Math.floor(vp.width)}px`
        canvas.style.height = `${Math.floor(vp.height)}px`
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        gorev = page.render({ canvasContext: ctx, canvas, viewport: vp })
        await gorev.promise
      } catch {
        // İptal edilen render görevlerini yoksay
      }
    })()
    return () => {
      iptal = true
      try { gorev?.cancel() } catch { /* */ }
    }
  }, [doc, sayfaNo, olcek, aci, gorunur])

  return (
    <div ref={sarRef} className="pdf-sayfa-sar" data-sayfa={sayfaNo}>
      <canvas ref={canvasRef} className="pdf-canvas" />
    </div>
  )
}

export default function PdfGoruntuleyici({ blob, tamEkran, tamEkranDegis }: PdfGoruntuleyiciProps) {
  const alanRef = useRef<HTMLDivElement>(null)
  const [doc, setDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [hata, setHata] = useState(false)
  const [toplam, setToplam] = useState(0)
  const [sayfa, setSayfa] = useState(1)
  const [sayfaGirdi, setSayfaGirdi] = useState('1')
  const [aci, setAci] = useState(0)
  const [sigdir, setSigdir] = useState(true)
  const [olcek, setOlcek] = useState(1.15)
  const [ilkBoyut, setIlkBoyut] = useState({ w: 595, h: 842 })

  useEffect(() => {
    let iptal = false
    let task: pdfjsLib.PDFDocumentLoadingTask | null = null
    setDoc(null)
    setHata(false)
    setSayfa(1)
    setSayfaGirdi('1')
    ;(async () => {
      try {
        const buf = await blob.arrayBuffer()
        if (iptal) return
        task = pdfjsLib.getDocument({ data: new Uint8Array(buf) })
        const d = await task.promise
        if (iptal) return
        const p1 = await d.getPage(1)
        if (iptal) return
        const vp1 = p1.getViewport({ scale: 1 })
        setIlkBoyut({ w: vp1.width, h: vp1.height })
        setToplam(d.numPages)
        setDoc(d)
      } catch {
        if (!iptal) setHata(true)
      }
    })()
    return () => {
      iptal = true
      if (task) void task.destroy()
    }
  }, [blob])

  // Genişliğe sığdır modu açıkken veya tam ekran / pencere boyutu değişince ölçeği otomatik ayarla
  useEffect(() => {
    if (!sigdir || !alanRef.current || !ilkBoyut.w) return
    const hesapla = () => {
      const w = alanRef.current?.clientWidth ?? 0
      if (w <= 80) return
      const baz = (aci % 180 === 0) ? ilkBoyut.w : ilkBoyut.h
      const yeni = Math.max(0.5, Math.min(2.4, (w - 48) / baz))
      setOlcek(Number(yeni.toFixed(2)))
    }
    hesapla()
    const ro = new ResizeObserver(hesapla)
    ro.observe(alanRef.current)
    return () => ro.disconnect()
  }, [sigdir, ilkBoyut, aci, tamEkran])

  const sayfayaGit = useCallback((n: number) => {
    const hedef = Math.max(1, Math.min(toplam || 1, n))
    setSayfa(hedef)
    setSayfaGirdi(String(hedef))
    const el = alanRef.current?.querySelector(`[data-sayfa="${hedef}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [toplam])

  const gorunurOldu = useCallback((n: number) => {
    setSayfa(n)
    setSayfaGirdi(String(n))
  }, [])

  const yakinlastir = (adim: number) => {
    setSigdir(false)
    setOlcek((o) => Number(Math.max(0.4, Math.min(3, o + adim)).toFixed(2)))
  }

  const sigdirToggle = () => {
    if (sigdir) {
      setSigdir(false)
      setOlcek(1)
    } else {
      setSigdir(true)
    }
  }

  if (hata) return <div className="etk">PDF açılamadı. İstersen doğrudan indirebilirsin.</div>
  if (!doc) return <div className="etk">PDF hazırlanıyor…</div>

  return (
    <div className="pdf-kapsayici">
      <div ref={alanRef} className="pdf-alan">
        {Array.from({ length: toplam }, (_, i) => (
          <PdfSayfa
            key={i + 1}
            doc={doc}
            sayfaNo={i + 1}
            olcek={olcek}
            aci={aci}
            gorunurOldu={gorunurOldu}
          />
        ))}
      </div>
      <aside className="pdf-arac" aria-label="PDF kontrolleri">
        <form
          className="pdf-sayfa-kutu"
          onSubmit={(e) => {
            e.preventDefault()
            const n = parseInt(sayfaGirdi, 10)
            if (!Number.isNaN(n)) sayfayaGit(n)
          }}
        >
          <input
            aria-label="Sayfa numarası"
            value={sayfaGirdi}
            onChange={(e) => setSayfaGirdi(e.target.value.replace(/[^\d]/g, ''))}
            onBlur={() => {
              const n = parseInt(sayfaGirdi, 10)
              if (!Number.isNaN(n) && n !== sayfa) sayfayaGit(n)
              else setSayfaGirdi(String(sayfa))
            }}
          />
          <span>{toplam}</span>
        </form>
        <button type="button" className="pdf-btn" disabled={sayfa <= 1} title="Önceki sayfa" onClick={() => sayfayaGit(sayfa - 1)}>
          <I n="chevron-up" s={16} />
        </button>
        <button type="button" className="pdf-btn" disabled={sayfa >= toplam} title="Sonraki sayfa" onClick={() => sayfayaGit(sayfa + 1)}>
          <I n="chevron-down" s={16} />
        </button>
        <i className="pdf-ayrac" />
        <button type="button" className="pdf-btn" title="90° döndür" onClick={() => setAci((a) => (a + 90) % 360)}>
          <I n="rotate-cw" s={15} />
        </button>
        <button
          type="button"
          className={`pdf-btn pdf-oran ${!sigdir && olcek === 1 ? 'aktif' : ''}`}
          title={sigdir ? 'Gerçek boyut (1:1)' : 'Genişliğe sığdır'}
          onClick={sigdirToggle}
        >
          {sigdir ? '1:1' : 'Sığdır'}
        </button>
        <button type="button" className="pdf-btn" title="Yakınlaştır" onClick={() => yakinlastir(0.2)}>
          <I n="zoom-in" s={16} />
        </button>
        <span className="pdf-yuzde">%{Math.round(olcek * 100)}</span>
        <button type="button" className="pdf-btn" title="Uzaklaştır" onClick={() => yakinlastir(-0.2)}>
          <I n="zoom-out" s={16} />
        </button>
        <i className="pdf-ayrac" />
        <button type="button" className="pdf-btn" title={tamEkran ? 'Tam ekrandan çık' : 'Tam ekran'} onClick={tamEkranDegis}>
          <I n={tamEkran ? 'minimize' : 'maximize'} s={15} />
        </button>
      </aside>
    </div>
  )
}
