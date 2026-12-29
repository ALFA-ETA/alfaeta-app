// Adobe Acrobat tarzı uygulama içi PDF görüntüleyici (pdfjs-dist).
// Sağda dikey kontrol çubuğu: sayfa numarası / toplam, önceki-sonraki, 90° döndür, 1:1 / genişliğe sığdır, yakınlaştır/uzaklaştır, tam ekran.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { I } from './ui'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

interface PdfGoruntuleyiciProps {
  /** Dosyanın kendisi ya da adresi (adres verilirse sayfalar inerken gösterilir) */
  kaynak: Blob | string
  tamEkran?: boolean
  tamEkranDegis?: () => void
}

/** iPhone ve iPad'de bir tuval yaklaşık 16 milyon pikseli geçerse boş kalır */
const TUVAL_SINIR = matchMedia('(pointer: coarse)').matches ? 16e6 : Infinity

function PdfSayfa({
  doc,
  sayfaNo,
  olcek,
  aci,
  ilkBoyut,
  alan,
}: {
  doc: pdfjsLib.PDFDocumentProxy
  sayfaNo: number
  olcek: number
  aci: number
  ilkBoyut: { w: number; h: number }
  alan: React.RefObject<HTMLDivElement | null>
}) {
  const sarRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [gorunur, setGorunur] = useState(sayfaNo <= 3)
  const [boyut, setBoyut] = useState(ilkBoyut)   // sayfanın %100'deki boyu; öğrenilene kadar ilk sayfanınki

  useEffect(() => {
    const el = sarRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      (entries) => { for (const e of entries) setGorunur(e.isIntersecting) },
      { root: alan.current, rootMargin: '600px 0px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [sayfaNo, alan])

  const cizildi = useRef(false)
  useEffect(() => {
    if (!gorunur) { cizildi.current = false; return }
    let iptal = false
    let gorev: pdfjsLib.RenderTask | null = null
    const ciz = async () => {
      try {
        const page = await doc.getPage(sayfaNo)
        if (iptal) return
        const v1 = page.getViewport({ scale: 1 })
        setBoyut((b) => (b.w === v1.width && b.h === v1.height ? b : { w: v1.width, h: v1.height }))
        const vp = page.getViewport({ scale: olcek, rotation: (page.rotate + aci) % 360 })
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5, Math.sqrt(TUVAL_SINIR / (vp.width * vp.height)))
        // Önce ayrı tuvale çizilir, bitince değiştirilir: yakınlaştırırken sayfa beyaz yanıp sönmez
        const yeni = document.createElement('canvas')
        yeni.width = Math.floor(vp.width * dpr)
        yeni.height = Math.floor(vp.height * dpr)
        const ctx = yeni.getContext('2d')
        if (!ctx) return
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        gorev = page.render({ canvasContext: ctx, canvas: yeni, viewport: vp })
        await gorev.promise
        const canvas = canvasRef.current
        if (!iptal && canvas) {
          canvas.width = yeni.width
          canvas.height = yeni.height
          canvas.getContext('2d')?.drawImage(yeni, 0, 0)
          cizildi.current = true
        }
        yeni.width = 0   // belleği hemen bırak
      } catch {
        // İptal edilen render görevlerini yoksay
      }
    }
    // Parmakla yakınlaştırırken ölçek art arda değişir; durunca bir kez çizilir
    const z = window.setTimeout(() => void ciz(), cizildi.current ? 140 : 0)
    return () => {
      iptal = true
      clearTimeout(z)
      try { gorev?.cancel() } catch { /* */ }
    }
  }, [doc, sayfaNo, olcek, aci, gorunur])

  const yan = aci % 180 !== 0
  return (
    <div ref={sarRef} className="pdf-sayfa-sar" data-sayfa={sayfaNo} style={{ width: Math.floor((yan ? boyut.h : boyut.w) * olcek), height: Math.floor((yan ? boyut.w : boyut.h) * olcek) }}>
      {gorunur && <canvas ref={canvasRef} className="pdf-canvas" />}
    </div>
  )
}

export default function PdfGoruntuleyici({ kaynak, tamEkran, tamEkranDegis }: PdfGoruntuleyiciProps) {
  const alanRef = useRef<HTMLDivElement>(null)
  const [doc, setDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [hata, setHata] = useState(false)
  const [toplam, setToplam] = useState(0)
  const [sayfa, setSayfa] = useState(1)
  const [sayfaGirdi, setSayfaGirdi] = useState('1')
  const [aci, setAci] = useState(0)
  const [sigdir, setSigdir] = useState(true)
  const sigdirRef = useRef(sigdir); sigdirRef.current = sigdir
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
        const giris = typeof kaynak === 'string' ? { url: kaynak } : { data: new Uint8Array(await kaynak.arrayBuffer()) }
        if (iptal) return
        task = pdfjsLib.getDocument(giris)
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
  }, [kaynak])

  // Genişliğe sığdır modu açıkken veya tam ekran / pencere boyutu değişince ölçeği otomatik ayarla
  useEffect(() => {
    if (!sigdir || !alanRef.current || !ilkBoyut.w) return
    const hesapla = () => {
      const el = alanRef.current
      if (!el || el.clientWidth <= 80) return
      const cs = getComputedStyle(el)
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      const baz = (aci % 180 === 0) ? ilkBoyut.w : ilkBoyut.h
      // Aşağı yuvarlanır: yukarı yuvarlanırsa sayfa birkaç piksel taşar ve yana kayar
      setOlcek(Math.floor(Math.max(0.1, Math.min(2.4, w / baz)) * 100) / 100)
    }
    hesapla()
    const ro = new ResizeObserver(hesapla)
    ro.observe(alanRef.current)
    return () => ro.disconnect()
  }, [sigdir, ilkBoyut, aci, tamEkran])

  const kilit = useRef(0)   // düğmeyle sayfaya kayarken ara sayfalar numarayı değiştirmesin
  const sayfaYaz = (n: number) => { setSayfa(n); setSayfaGirdi(String(n)) }
  const sayfayaGit = (n: number) => {
    const hedef = Math.max(1, Math.min(toplam || 1, n))
    sayfaYaz(hedef)
    kilit.current = Date.now() + 700
    const alan = alanRef.current, el = alan?.querySelector(`[data-sayfa="${hedef}"]`)
    if (alan && el) alan.scrollTo({ top: alan.scrollTop + el.getBoundingClientRect().top - alan.getBoundingClientRect().top - 10, behavior: 'smooth' })
  }
  const kaydi = () => {
    const alan = alanRef.current
    if (!alan || Date.now() < kilit.current || alan.scrollHeight <= alan.clientHeight + 2) return
    let n = 1
    if (alan.scrollTop + alan.clientHeight >= alan.scrollHeight - 2) n = toplam
    else {
      const orta = alan.getBoundingClientRect().top + alan.clientHeight / 2
      alan.querySelectorAll<HTMLElement>('[data-sayfa]').forEach((e) => { if (e.getBoundingClientRect().top <= orta) n = Number(e.dataset.sayfa) })
    }
    if (n !== sayfa) sayfaYaz(n)
  }

  // Ölçek değişince ekrandaki nokta (parmakların arası ya da görünen alanın ortası) yerinde kalır
  const sonOlcek = useRef(olcek)
  const hedefNokta = useRef<{ x: number; y: number; n: string; ox: number; oy: number } | null>(null)
  const noktaTut = useCallback((x: number, y: number) => {
    const alan = alanRef.current; if (!alan) return
    let sec: HTMLElement | null = null
    alan.querySelectorAll<HTMLElement>('[data-sayfa]').forEach((e) => { if (!sec || e.getBoundingClientRect().top <= y) sec = e })
    if (!sec) return
    const r = (sec as HTMLElement).getBoundingClientRect()
    hedefNokta.current = { x, y, n: (sec as HTMLElement).dataset.sayfa!, ox: (x - r.left) / r.width, oy: (y - r.top) / r.height }
  }, [])
  useLayoutEffect(() => {
    sonOlcek.current = olcek
    const h = hedefNokta.current, alan = alanRef.current
    hedefNokta.current = null
    if (!h || !alan) return
    const r = alan.querySelector(`[data-sayfa="${h.n}"]`)?.getBoundingClientRect()
    if (!r) return
    alan.scrollLeft += r.left + h.ox * r.width - h.x
    alan.scrollTop += r.top + h.oy * r.height - h.y
  }, [olcek])

  const enAz = useCallback(() => {
    const w = alanRef.current?.clientWidth ?? 0
    return Math.min(0.4, w ? Math.floor(((w - 16) / Math.max(ilkBoyut.w, ilkBoyut.h)) * 100) / 100 : 0.4)
  }, [ilkBoyut])
  const olcekle = useCallback((o: number, x?: number, y?: number) => {
    const yeni = Math.max(enAz(), Math.min(3, o))
    if (yeni === sonOlcek.current) return
    const r = alanRef.current?.getBoundingClientRect()
    if (r) noktaTut(x ?? r.left + r.width / 2, y ?? r.top + r.height / 2)
    setSigdir(false)
    setOlcek(yeni)
  }, [enAz, noktaTut])
  const yakinlastir = (adim: number) => olcekle(Number((olcek + adim).toFixed(2)))

  // Dokunmatik: iki parmakla yakınlaştır, çift dokununca yakınlaş ya da genişliğe dön
  useEffect(() => {
    const el = alanRef.current
    if (!el || !doc) return
    let cimdik: { d: number; o: number } | null = null, cokParmak = false
    let bas = { x: 0, y: 0 }, son = { t: 0, x: 0, y: 0 }
    const ara = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const basla = (e: TouchEvent) => {
      if (e.touches.length === 1) { cokParmak = false; bas = { x: e.touches[0].clientX, y: e.touches[0].clientY } }
      else { cokParmak = true; cimdik = { d: ara(e.touches) || 1, o: sonOlcek.current } }
    }
    const hareket = (e: TouchEvent) => {
      if (!cimdik || e.touches.length < 2) return
      if (e.cancelable) e.preventDefault()
      const t = e.touches
      olcekle(cimdik.o * (ara(t) / cimdik.d), (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2)
    }
    const bitir = (e: TouchEvent) => {
      if (e.touches.length < 2) cimdik = null
      if (e.touches.length || cokParmak) return
      const p = e.changedTouches[0], simdi = Date.now()
      if (Math.hypot(p.clientX - bas.x, p.clientY - bas.y) > 8) return
      if (simdi - son.t < 320 && Math.hypot(p.clientX - son.x, p.clientY - son.y) < 32) {
        son.t = 0
        if (e.cancelable) e.preventDefault()
        if (sigdirRef.current) olcekle(sonOlcek.current * 2, p.clientX, p.clientY)
        else { noktaTut(p.clientX, p.clientY); setSigdir(true) }
      } else son = { t: simdi, x: p.clientX, y: p.clientY }
    }
    el.addEventListener('touchstart', basla, { passive: true })
    el.addEventListener('touchmove', hareket, { passive: false })
    el.addEventListener('touchend', bitir, { passive: false })
    el.addEventListener('touchcancel', bitir)
    return () => {
      el.removeEventListener('touchstart', basla); el.removeEventListener('touchmove', hareket)
      el.removeEventListener('touchend', bitir); el.removeEventListener('touchcancel', bitir)
    }
  }, [doc, olcekle, noktaTut])

  const sigdirToggle = () => {
    if (sigdir) {
      olcekle(1)
      setSigdir(false)
    } else {
      setSigdir(true)
    }
  }

  if (hata) return <div className="etk">PDF açılamadı. İstersen doğrudan indirebilirsin.</div>
  if (!doc) return <div className="etk">PDF hazırlanıyor…</div>

  return (
    <div className="pdf-kapsayici">
      <div ref={alanRef} className="pdf-alan" onScroll={kaydi}>
        <div className="pdf-sayfalar">
        {Array.from({ length: toplam }, (_, i) => (
          <PdfSayfa
            key={i + 1}
            doc={doc}
            sayfaNo={i + 1}
            olcek={olcek}
            aci={aci}
            ilkBoyut={ilkBoyut}
            alan={alanRef}
          />
        ))}
        </div>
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
        {tamEkranDegis && <><i className="pdf-ayrac tam-ekran-btn" />
        <button type="button" className="pdf-btn tam-ekran-btn" title={tamEkran ? 'Tam ekrandan çık' : 'Tam ekran'} onClick={tamEkranDegis}>
          <I n={tamEkran ? 'minimize' : 'maximize'} s={15} />
        </button></>}
      </aside>
    </div>
  )
}
