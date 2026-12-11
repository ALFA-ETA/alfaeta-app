// YANKI 3D tel kafes görünümü (Araç Modu). Model: public/yanki-3d.bin
// Kaynak: Genel Montaj (Rapor-Step).step kenarları (mm) + yan görünüşten çıkarılmış yaklaşık kabuk (grup 9).
// Biçim: uint32 n, int16[n*6] (x1,y1,z1,x2,y2,z2), uint8[n] grup. Ön +X, sol +Y, yukarı +Z.
import { useEffect, useRef, useState } from 'react'
import * as L from 'lucide-react'

export type Durum3 = 'iyi' | 'uyari' | 'ariza'
export type Birim3 = 'elektronik' | 'mekanik' | 'kompozit'
export type Filtre3 = 'tumu' | Birim3
export interface Bolge3 { grup: number; ad: string; alt: string; durum: Durum3; m: [number, number, number]; birim: Birim3 }
/** Modeldeki kenar grubunun birimi: 0 şasi = mekanik, 9 kabuk = kompozit, diğerleri elektronik */
const grupBirim = (g: number): Birim3 => (g === 0 ? 'mekanik' : g === 9 ? 'kompozit' : 'elektronik')
const BIRIM_RENK: Record<Birim3, string> = { elektronik: '#2FD29A', mekanik: '#5B9BFF', kompozit: '#FF9F43' }
const FILTRELER: [Filtre3, string][] = [['tumu', 'Tümü'], ['elektronik', 'Elektronik'], ['mekanik', 'Mekanik'], ['kompozit', 'Kompozit']]
interface Model { n: number; v: Int16Array; g: Uint8Array }

const RENK: Record<Durum3, string> = { iyi: '#2FD29A', uyari: '#F5B53D', ariza: '#FF4D5E' }
const MERKEZ: [number, number, number] = [240, 538, 380]
const VARSAYILAN = { yaw: -0.55, pitch: 0.5, zoom: 1 }
let onbellek: Promise<Model> | null = null
const yukle = () => (onbellek ??= fetch('/yanki-3d.bin').then((r) => r.arrayBuffer()).then((b) => {
  const n = new Uint32Array(b, 0, 1)[0]
  return { n, v: new Int16Array(b, 4, n * 6), g: new Uint8Array(b, 4 + n * 12, n) }
}))

export default function Arac3D({ bolgeler }: { bolgeler: Bolge3[] }) {
  const kutu = useRef<HTMLDivElement>(null)
  const tuval = useRef<HTMLCanvasElement>(null)
  const [model, setModel] = useState<Model | null>(null)
  const [kabuk, setKabuk] = useState(() => { try { return localStorage.getItem('alfaeta-arac-kabuk') !== 'hayir' } catch { return true } })
  const [ustten, setUstten] = useState(false)
  const [filtre, setFiltre] = useState<Filtre3>(() => { try { return (localStorage.getItem('alfaeta-arac-filtre') as Filtre3) || 'tumu' } catch { return 'tumu' } })
  useEffect(() => { try { localStorage.setItem('alfaeta-arac-filtre', filtre) } catch { /* */ } }, [filtre])
  const gorunur = (b: Bolge3) => filtre === 'tumu' || b.birim === filtre
  const kam = useRef({ ...VARSAYILAN })
  const hedef = useRef({ ...VARSAYILAN })
  const dondur = useRef(true)
  const etiketRef = useRef<(HTMLDivElement | null)[]>([])
  const ciz = useRef<() => void>(() => {})

  useEffect(() => { yukle().then(setModel).catch(() => {}) }, [])
  useEffect(() => { try { localStorage.setItem('alfaeta-arac-kabuk', kabuk ? 'evet' : 'hayir') } catch { /* */ } }, [kabuk])

  // Çizim: her grup tek yol olarak çizilir (hızlı). Uzak kenarlar perspektifle küçülür.
  ciz.current = () => {
    const c = tuval.current, k = kutu.current
    if (!c || !k || !model) return
    const W = k.clientWidth, H = k.clientHeight, dpr = devicePixelRatio || 1
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr) }
    const x = c.getContext('2d')!
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H)
    const { yaw, pitch, zoom } = kam.current
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch)
    const olcek = (Math.min(W / 3000, H / 2000)) * zoom, F = 7000
    const P = (px: number, py: number, pz: number): [number, number] => {
      const a = px - MERKEZ[0], b = py - MERKEZ[1], z = pz - MERKEZ[2]
      const x1 = a * cy - b * sy, y1 = a * sy + b * cy
      const ex = x1, ey = -(z * cp + y1 * sp), derin = y1 * cp - z * sp
      const p = F / (F + derin)
      return [W / 2 + ex * olcek * p, H / 2 + ey * olcek * p]
    }
    const durumu: Record<number, Durum3> = {}
    for (const b of bolgeler) durumu[b.grup] = b.durum
    const yollar = new Map<string, Path2D>()
    const yol = (renk: string) => { let p = yollar.get(renk); if (!p) { p = new Path2D(); yollar.set(renk, p) } return p }
    const v = model.v
    for (let i = 0; i < model.n; i++) {
      const g = model.g[i]
      const gb = grupBirim(g)
      if (filtre === 'tumu') { if (g === 9 && !kabuk) continue }
      else if (gb !== filtre && g === 9) continue
      const renk = filtre !== 'tumu' && gb !== filtre ? 'soluk' : filtre !== 'tumu' && g === 0 ? 'mekanik' : filtre !== 'tumu' && g === 9 ? 'kompozit' : g === 9 ? 'kabuk' : g === 0 ? 'sasi' : durumu[g] ?? 'sasi'
      const o = i * 6
      const [ax, ay] = P(v[o], v[o + 1], v[o + 2]); const [bx, by] = P(v[o + 3], v[o + 4], v[o + 5])
      const p = yol(renk); p.moveTo(ax, ay); p.lineTo(bx, by)
    }
    const stil: Record<string, [string, number]> = {
      sasi: ['rgba(140,180,255,.30)', 1], kabuk: ['rgba(235,240,255,.20)', 1], soluk: ['rgba(140,160,200,.07)', 1],
      mekanik: ['rgba(91,155,255,.75)', 1.2], kompozit: ['rgba(255,159,67,.42)', 1.1],
      iyi: [RENK.iyi, 1.2], uyari: [RENK.uyari, 1.4], ariza: [RENK.ariza, 1.6],
    }
    for (const ad of ['soluk', 'sasi', 'kabuk', 'mekanik', 'kompozit', 'iyi', 'uyari', 'ariza']) {
      const p = yollar.get(ad); if (!p) continue
      x.globalAlpha = ['sasi', 'kabuk', 'soluk', 'mekanik', 'kompozit'].includes(ad) ? 1 : 0.6
      x.strokeStyle = stil[ad][0]; x.lineWidth = stil[ad][1]; x.stroke(p)
    }
    x.globalAlpha = 1
    // Etiketler: sol ve sağ sütunda, üst üste binmeden; parçaya ince çizgiyle bağlı
    const noktalar = bolgeler.flatMap((b, i) => { if (!gorunur(b)) return []; const [ex, ey] = P(...b.m); return [{ i, ex, ey, sag: ex > W / 2 }] })
    for (const sag of [false, true]) {
      const l = noktalar.filter((n) => n.sag === sag).sort((a, b) => a.ey - b.ey)
      let son = 50
      const yer = l.map((n) => { const y = Math.max(n.ey, son); son = y + 30; return y })
      const tasma = son - 30 - (H - 30); if (tasma > 0) for (let j = 0; j < yer.length; j++) yer[j] -= tasma
      l.forEach((n, j) => {
        const el = etiketRef.current[n.i]; if (!el) return
        const w = el.offsetWidth, lx = sag ? W - 14 - w : 14, ly = yer[j]
        el.style.transform = `translate(${lx}px, ${ly - 12}px)`
        const b = bolgeler[n.i], renk = RENK[b.durum]
        x.strokeStyle = renk; x.globalAlpha = 0.7; x.lineWidth = 1
        x.beginPath(); x.moveTo(n.ex, n.ey); x.lineTo(sag ? lx - 8 : lx + w + 8, ly); x.lineTo(sag ? lx : lx + w, ly); x.stroke()
        x.globalAlpha = 1; x.fillStyle = renk; x.beginPath(); x.arc(n.ex, n.ey, 3, 0, Math.PI * 2); x.fill()
      })
    }
  }

  // Kamera yumuşak geçiş + boşta yavaş dönme
  useEffect(() => {
    let id = 0, son = performance.now()
    const dongu = (t: number) => {
      const dt = Math.min(0.05, (t - son) / 1000); son = t
      if (dondur.current) hedef.current.yaw += dt * 0.25
      const a = kam.current, h = hedef.current, f = 1 - Math.pow(0.001, dt)
      a.yaw += (h.yaw - a.yaw) * f; a.pitch += (h.pitch - a.pitch) * f; a.zoom += (h.zoom - a.zoom) * f
      ciz.current()
      id = requestAnimationFrame(dongu)
    }
    id = requestAnimationFrame(dongu)
    return () => cancelAnimationFrame(id)
  }, [])

  // Fare: sürükle döndür, tekerlek yakınlaştır, çift tık sıfırla
  const surukle = useRef<{ x: number; y: number } | null>(null)
  const bas = (e: React.PointerEvent) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); surukle.current = { x: e.clientX, y: e.clientY }; dondur.current = false; setUstten(false) }
  const kay = (e: React.PointerEvent) => {
    if (!surukle.current) return
    const h = hedef.current
    h.yaw -= (e.clientX - surukle.current.x) * 0.008
    h.pitch = Math.max(-0.2, Math.min(Math.PI / 2, h.pitch + (e.clientY - surukle.current.y) * 0.008))
    surukle.current = { x: e.clientX, y: e.clientY }
  }
  const birak = () => { surukle.current = null }
  useEffect(() => {
    const k = kutu.current; if (!k) return
    const f = (e: WheelEvent) => { e.preventDefault(); const h = hedef.current; h.zoom = Math.max(0.6, Math.min(3, h.zoom * Math.exp(-e.deltaY * 0.0015))) }
    k.addEventListener('wheel', f, { passive: false }); return () => k.removeEventListener('wheel', f)
  }, [])
  const gorunum = (u: boolean) => {
    setUstten(u); dondur.current = false
    hedef.current = u ? { yaw: Math.round(kam.current.yaw / (2 * Math.PI)) * 2 * Math.PI, pitch: Math.PI / 2, zoom: 1.1 } : { ...VARSAYILAN, yaw: kam.current.yaw }
  }
  const sifirla = () => { dondur.current = true; setUstten(false); hedef.current = { ...VARSAYILAN, yaw: kam.current.yaw } }

  return (
    <div className="a3" ref={kutu}>
      <canvas ref={tuval} onPointerDown={bas} onPointerMove={kay} onPointerUp={birak} onPointerCancel={birak} onDoubleClick={sifirla} />
      {!model && <div className="a3-yukle">Model yükleniyor…</div>}
      {model && bolgeler.map((b, i) => (
        <div key={b.grup} ref={(el) => { etiketRef.current[i] = el }} className={`a3-etiket ${b.durum}`} style={gorunur(b) ? undefined : { display: 'none' }}>
          <i /><b>{b.ad}</b><span>{b.alt}</span>
        </div>
      ))}
      <div className="a3-arac">
        <div className="a3-secim">
          <button className={!ustten ? 'secili' : ''} onClick={() => gorunum(false)}><L.Box size={13} /> 3D</button>
          <button className={ustten ? 'secili' : ''} onClick={() => gorunum(true)}><L.Square size={13} /> Üstten</button>
        </div>
        <div className="a3-secim a3-filtre">
          {FILTRELER.map(([f, ad]) => <button key={f} className={filtre === f ? 'secili' : ''} onClick={() => setFiltre(f)}>{f !== 'tumu' && <i style={{ background: BIRIM_RENK[f] }} />}{ad}</button>)}
        </div>
        {filtre === 'tumu' && <button className={`a3-btn ${kabuk ? 'secili' : ''}`} onClick={() => setKabuk(!kabuk)}>{kabuk ? <L.Eye size={13} /> : <L.EyeOff size={13} />} Kabuk</button>}
      </div>
      <div className="a3-ipucu">Sürükle: döndür · Kaydır: yakınlaştır · Çift tık: sıfırla</div>
    </div>
  )
}
