// Görsel düzenleme (kırpma, sürükleyerek konumlama, yakınlaştırma, 90° döndürme) penceresi:
// profil fotoğrafı (daire), üye kartı fotoğrafı (kare) ve profil bannerı (geniş dikdörtgen) için ortak kullanılır.
import { useEffect, useRef, useState } from 'react'
import { RotateCw } from 'lucide-react'
import { I, Pencere } from './ui'

import type { BannerKonum } from './data/demo'

interface Props {
  /** Data URL veya nesne URL'i */
  kaynak: string
  tur: 'foto' | 'kart' | 'banner'
  /** true ise (ör. hareketli GIF banner) canvas'a basılmaz, orijinal animasyon korunur ve konum/yakınlaştırma döner */
  animasyonlu?: boolean
  kapat: () => void
  /** Kırpılmış görselin data URL'i (kartta saydamlık korunur) veya animasyonlu modda orijinal kaynak + konum bilgisiyle çağrılır */
  uygula: (dataUrl: string, konum?: BannerKonum) => void | Promise<void>
}

const SAHNE_G = 468
const SAHNE_Y = 290

/** Kart fotoğrafı WebP olur. WebP yazamayan tarayıcıda (Safari) saydam görsel PNG, dolu görsel JPEG kaydedilir. */
function kartCiktisi(c: HTMLCanvasElement, ctx: CanvasRenderingContext2D): string {
  const webp = c.toDataURL('image/webp', 0.86)
  if (webp.startsWith('data:image/webp')) return webp
  const d = ctx.getImageData(0, 0, c.width, c.height).data
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return c.toDataURL('image/png')
  return c.toDataURL('image/jpeg', 0.88)
}

export default function GorselKirp({ kaynak, tur, animasyonlu = false, kapat, uygula }: Props) {
  const kartMi = tur === 'kart'
  const fotoMu = tur !== 'banner'
  const kirpG = fotoMu ? 236 : 432
  const kirpY = fotoMu ? 236 : Math.round((432 * 390) / 1200) // 140 px (1200x390 oranı)
  const ciktiG = kartMi ? 640 : fotoMu ? 1024 : 1600
  const ciktiY = kartMi ? 640 : fotoMu ? 1024 : 520

  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [hata, setHata] = useState(false)
  const [yakin, setYakin] = useState(1)
  const [aci, setAci] = useState(0)
  const [konum, setKonum] = useState({ x: 0, y: 0 })
  const [kaydediyor, setKaydediyor] = useState(false)
  const surukle = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null)
  const sahne = useRef<HTMLDivElement>(null)
  const parmaklar = useRef(new Map<number, { x: number; y: number }>())
  const aralik = () => { const [a, b] = [...parmaklar.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }

  useEffect(() => {
    const g = new Image()
    g.onload = () => { setImg(g); setHata(false); setYakin(1); setAci(0); setKonum({ x: 0, y: 0 }) }
    g.onerror = () => setHata(true)
    g.src = kaynak
  }, [kaynak])

  const dik = aci % 180 !== 0
  const effG = img ? (dik ? img.naturalHeight : img.naturalWidth) : 1
  const effY = img ? (dik ? img.naturalWidth : img.naturalHeight) : 1
  const tabanOlcek = img ? Math.max(kirpG / effG, kirpY / effY) : 1
  const olcek = tabanOlcek * yakin

  const sinirla = (x: number, y: number, yk = yakin, ac = aci) => {
    if (!img) return { x: 0, y: 0 }
    const d = ac % 180 !== 0
    const eg = d ? img.naturalHeight : img.naturalWidth
    const ey = d ? img.naturalWidth : img.naturalHeight
    const ol = Math.max(kirpG / eg, kirpY / ey) * yk
    const maxX = Math.max(0, (eg * ol - kirpG) / 2)
    const maxY = Math.max(0, (ey * ol - kirpY) / 2)
    return { x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) }
  }

  const yakinSimdi = useRef(yakin); yakinSimdi.current = yakin
  const yakinAyarla = (yeni: number) => {
    const yk = Math.max(1, Math.min(3, yeni))
    yakinSimdi.current = yk   // parmak olayları ekran yenilenmeden art arda gelir
    setYakin(yk)
    setKonum((k) => sinirla(k.x, k.y, yk, aci))
  }

  const dondur = () => {
    const yeniAci = (aci + 90) % 360
    setAci(yeniAci)
    setKonum((k) => sinirla(k.x, k.y, yakin, yeniAci))
  }

  const sifirla = () => {
    setYakin(1)
    setAci(0)
    setKonum({ x: 0, y: 0 })
  }

  // Tek parmak ya da fare sürükler, iki parmak yakınlaştırır
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!img) return
    e.currentTarget.setPointerCapture(e.pointerId)
    parmaklar.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    surukle.current = parmaklar.current.size > 1 ? null : { sx: e.clientX, sy: e.clientY, ox: konum.x, oy: konum.y }
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!parmaklar.current.has(e.pointerId)) return
    const once = parmaklar.current.size > 1 ? aralik() : 0
    parmaklar.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (once) return yakinAyarla(yakinSimdi.current * (aralik() / once))
    if (!surukle.current) return
    const dx = e.clientX - surukle.current.sx
    const dy = e.clientY - surukle.current.sy
    setKonum(sinirla(surukle.current.ox + dx, surukle.current.oy + dy))
  }
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    parmaklar.current.delete(e.pointerId)
    const kalan = [...parmaklar.current.values()][0]
    surukle.current = kalan ? { sx: kalan.x, sy: kalan.y, ox: konum.x, oy: konum.y } : null
  }

  // React'in onWheel'i sayfanın kaymasını durduramaz (passive): dinleyici elle eklenir
  const tekerlek = useRef((_: WheelEvent) => {})
  tekerlek.current = (e) => { e.preventDefault(); yakinAyarla(yakinSimdi.current - e.deltaY * 0.0018) }
  useEffect(() => {
    const el = sahne.current
    const f = (e: WheelEvent) => tekerlek.current(e)
    el?.addEventListener('wheel', f, { passive: false })
    return () => el?.removeEventListener('wheel', f)
  }, [hata])

  const onayla = async () => {
    if (!img || kaydediyor) return
    setKaydediyor(true)
    try {
      if (animasyonlu) {
        const d = aci % 180 !== 0
        const eg = d ? img.naturalHeight : img.naturalWidth
        const ey = d ? img.naturalWidth : img.naturalHeight
        const ol = Math.max(kirpG / eg, kirpY / ey) * yakin
        const maxX = Math.max(0, (eg * ol - kirpG) / 2)
        const maxY = Math.max(0, (ey * ol - kirpY) / 2)
        const xPct = maxX > 0 ? Math.round((50 - (konum.x / maxX) * 50) * 10) / 10 : 50
        const yPct = maxY > 0 ? Math.round((50 - (konum.y / maxY) * 50) * 10) / 10 : 50
        await uygula(kaynak, { x: Math.max(0, Math.min(100, xPct)), y: Math.max(0, Math.min(100, yPct)), olcek: Math.round(yakin * 100) / 100, ...(aci ? { aci } : {}) })
        kapat()
        return
      }
      const c = document.createElement('canvas')
      c.width = ciktiG
      c.height = ciktiY
      const ctx = c.getContext('2d')!
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      if (!kartMi) { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, ciktiG, ciktiY) }
      const oran = ciktiG / kirpG
      ctx.translate(ciktiG / 2 + konum.x * oran, ciktiY / 2 + konum.y * oran)
      ctx.scale(olcek * oran, olcek * oran)
      ctx.rotate((aci * Math.PI) / 180)
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
      await uygula(kartMi ? kartCiktisi(c, ctx) : c.toDataURL('image/jpeg', fotoMu ? 0.92 : 0.9))
      kapat()
    } finally {
      setKaydediyor(false)
    }
  }

  return (
    <Pencere kapat={kapat} genislik={516}>
      <h2 style={{ margin: '0 0 14px', paddingRight: 30 }}>Görseli Düzenle</h2>

      {hata ? (
        <div className="bos">Bu görsel açılamadı, JPG veya PNG dene.</div>
      ) : (
        <>
          <div
            ref={sahne}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: SAHNE_G,
              height: SAHNE_Y,
              margin: '0 auto',
              borderRadius: 12,
              overflow: 'hidden',
              background: '#161618',
              cursor: surukle.current ? 'grabbing' : 'grab',
              touchAction: 'none',
              userSelect: 'none',
            }}
          >
            {img && (
              <img
                src={kaynak}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: img.naturalWidth,
                  height: img.naturalHeight,
                  maxWidth: 'none',
                  transform: `translate(calc(-50% + ${konum.x}px), calc(-50% + ${konum.y}px)) scale(${olcek}) rotate(${aci}deg)`,
                  transformOrigin: 'center center',
                  pointerEvents: 'none',
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: kirpG,
                height: kirpY,
                transform: 'translate(-50%, -50%)',
                borderRadius: kartMi ? 0 : fotoMu ? '50%' : 10,
                boxShadow: '0 0 0 9999px rgba(0, 0, 0, .58)',
                border: '2px solid rgba(255, 255, 255, .92)',
                pointerEvents: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16, padding: '0 4px' }}>
            <I n="image" s={14} c="var(--soluk)" />
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={yakin}
              aria-label="Yakınlaştır"
              onChange={(e) => yakinAyarla(Number(e.target.value))}
              style={{ flex: 1, accentColor: 'var(--ton)', cursor: 'pointer' }}
            />
            <I n="image" s={21} c="var(--soluk)" />
            <button
              type="button"
              className="ikon-btn"
              title="90° döndür"
              aria-label="90° döndür"
              onClick={dondur}
              style={{ marginLeft: 4 }}
            >
              <RotateCw size={18} />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 18 }}>
            <button type="button" className="giris-link" onClick={sifirla}>Sıfırla</button>
            <button type="button" className="btn ince" style={{ marginLeft: 'auto' }} onClick={kapat}>İptal</button>
            <button type="button" className="btn" disabled={!img || kaydediyor} onClick={() => void onayla()}>
              {kaydediyor ? 'Kaydediliyor…' : 'Uygula'}
            </button>
          </div>
        </>
      )}
    </Pencere>
  )
}
