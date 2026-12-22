// Fotoğrafı bulunduğu kutuya sığdırır ve yakınlaştırır.
// Farede: tıkla ya da tekerlekle yakınlaştır, imleci takip et. Dokunmatikte: iki parmakla ya da çift dokunarak yakınlaştır, tek parmakla gez.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { I } from './ui'

const EN_COK = 5
const sinir = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const yuvarla = (z: number) => (z < 1.08 ? 1 : z)

/** children: resmi çizer. stil, resme eklenecek dönüşümdür. fare=false: yakınlaştırma yalnız dokunmatikte çalışır. */
export default function GorselGoruntuleyici({ children, fare = true }: { children: (stil: React.CSSProperties) => ReactNode; fare?: boolean }) {
  const kutu = useRef<HTMLDivElement>(null)
  const [g, setG] = useState({ z: 1, x: 50, y: 50 })
  const [ustunde, setUstunde] = useState(false)
  const son = useRef(g); son.current = g
  const yaz = (y: typeof g) => { son.current = y; setG(y) }

  const nokta = (e: { clientX: number; clientY: number }) => {
    const r = kutu.current?.getBoundingClientRect()
    if (!r?.width || !r.height) return {}
    return { x: sinir(((e.clientX - r.left) / r.width) * 100, 0, 100), y: sinir(((e.clientY - r.top) / r.height) * 100, 0, 100) }
  }

  useEffect(() => {
    const el = kutu.current
    if (!el) return
    // Resmin yakınlaşmamış hâlinin ekrandaki yeri; dönüşüm merkezi (yüzde) buna göre hesaplanır
    const taban = () => {
      const img = el.querySelector('img'); if (!img) return null
      const k = img.getBoundingClientRect(), { z, x, y } = son.current
      const w = k.width / z, h = k.height / z
      return w && h ? { w, h, sol: k.left + (z - 1) * (x / 100) * w, ust: k.top + (z - 1) * (y / 100) * h } : null
    }
    /** eski noktasındaki resim parçası, yeni ölçekte yeni noktasında kalır */
    const tasi = (eski: { x: number; y: number }, yeni: { x: number; y: number }, z2: number) => {
      const t = taban(); if (!t) return
      const { z, x, y } = son.current
      const hedef = sinir(z2, 1, EN_COK)
      if (hedef === 1) return yaz({ z: 1, x: 50, y: 50 })
      const eksen = (e: number, n: number, bas: number, boy: number, o: number) => {
        const u = (e - bas - (o / 100) * boy * (1 - z)) / z
        return sinir(((n - bas - u * hedef) / (boy * (1 - hedef))) * 100, 0, 100)
      }
      yaz({ z: hedef, x: eksen(eski.x, yeni.x, t.sol, t.w, x), y: eksen(eski.y, yeni.y, t.ust, t.h, y) })
    }
    const olc = (l: TouchList) => {
      const a = l[0], b = l[1] ?? l[0]
      return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }
    }
    let onceki: ReturnType<typeof olc> | null = null, parmak = 0, gezdi = false
    let dokunma = { t: 0, x: 0, y: 0 }
    const aracta = (e: Event) => !!(e.target as Element).closest('.gg-arac')
    const basla = (e: TouchEvent) => {
      if (aracta(e)) return
      if (!onceki) gezdi = false
      onceki = olc(e.touches); parmak = e.touches.length
      if (parmak > 1) gezdi = true
    }
    const hareket = (e: TouchEvent) => {
      if (!onceki) return
      const n = olc(e.touches)
      if (Math.hypot(n.x - onceki.x, n.y - onceki.y) > 3) gezdi = true
      if (parmak < 2 && son.current.z === 1) return   // yakınlaşmamışken tek parmak sayfayı kaydırabilir
      if (e.cancelable) e.preventDefault()
      tasi(onceki, n, parmak > 1 && onceki.d ? son.current.z * (n.d / onceki.d) : son.current.z)
      onceki = n
    }
    const bitir = (e: TouchEvent) => {
      if (!onceki) return
      if (e.touches.length) { onceki = olc(e.touches); parmak = e.touches.length; return }
      const p = e.changedTouches[0], simdi = Date.now()
      onceki = null; parmak = 0
      if (e.cancelable) e.preventDefault()   // dokunuştan sonra gelen yapay fare olayları yakınlaştırmasın
      if (yuvarla(son.current.z) === 1) yaz({ z: 1, x: 50, y: 50 })
      if (gezdi) return
      const yer = { x: p.clientX, y: p.clientY }
      if (simdi - dokunma.t < 320 && Math.hypot(yer.x - dokunma.x, yer.y - dokunma.y) < 32) {
        dokunma.t = 0
        tasi(yer, yer, son.current.z > 1 ? 1 : 2.5)
      } else dokunma = { t: simdi, ...yer }
    }
    const iptal = () => { onceki = null; parmak = 0 }
    const tekerlek = (e: WheelEvent) => {
      if (!fare) return
      e.preventDefault()
      const z = yuvarla(sinir(+(son.current.z + (e.deltaY < 0 ? 0.35 : -0.35)).toFixed(2), 1, 4))
      yaz({ ...son.current, ...nokta(e), z })
    }
    el.addEventListener('touchstart', basla, { passive: true })
    el.addEventListener('touchmove', hareket, { passive: false })
    el.addEventListener('touchend', bitir, { passive: false })
    el.addEventListener('touchcancel', iptal)
    el.addEventListener('wheel', tekerlek, { passive: false })
    return () => {
      el.removeEventListener('touchstart', basla); el.removeEventListener('touchmove', hareket)
      el.removeEventListener('touchend', bitir); el.removeEventListener('touchcancel', iptal); el.removeEventListener('wheel', tekerlek)
    }
  }, [fare])

  const adim = (d: number) => yaz({ ...son.current, z: sinir(+(son.current.z + d).toFixed(2), 1, 4) })
  return (
    <div
      ref={kutu}
      className="gg-kutu"
      style={{ cursor: !fare ? undefined : g.z > 1 ? 'zoom-out' : 'zoom-in', touchAction: g.z > 1 ? 'none' : 'pan-y' }}
      onMouseEnter={fare ? () => setUstunde(true) : undefined}
      onMouseLeave={fare ? () => setUstunde(false) : undefined}
      onMouseMove={fare ? (e) => { if (son.current.z > 1) yaz({ ...son.current, ...nokta(e) }) } : undefined}
      onClick={fare ? (e) => yaz({ ...son.current, ...nokta(e), z: son.current.z > 1 ? 1 : 2.5 }) : undefined}
    >
      {children({
        transform: g.z > 1 ? `scale(${g.z})` : undefined,
        transformOrigin: `${g.x}% ${g.y}%`,
        transition: g.z > 1 ? 'transform .08s ease-out' : 'transform .18s ease',
        userSelect: 'none',
      })}
      {(ustunde || g.z > 1) && (
        <div className="gg-arac" onClick={(e) => e.stopPropagation()}>
          <I n="search" s={13} c="#fff" />
          {g.z > 1 ? (
            <>
              <span>{Math.round(g.z * 100)}%</span>
              <button type="button" onClick={() => adim(-0.5)} title="Uzaklaştır">−</button>
              <button type="button" onClick={() => adim(0.5)} title="Yakınlaştır">+</button>
              <button type="button" className="gg-sifirla" onClick={() => yaz({ z: 1, x: 50, y: 50 })} title="Sıfırla">Sıfırla</button>
            </>
          ) : <span>Yakınlaştır</span>}
        </div>
      )}
    </div>
  )
}
