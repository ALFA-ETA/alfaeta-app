import { useCallback, useEffect, useRef, useState } from 'react'
import { sesAcik, sesDurdur, sesKivilcim } from '../ses'

const W = 2560
const H = 1440
const rastgele = (min: number, max: number) => min + Math.random() * (max - min)
type Parcacik = { x: number; y: number; vx: number; vy: number; r: number; bas: number; omur: number; tur: 'ates' | 'duman' | 'toz' }
type FarAnimasyonu = { id: number; tur: 'selam' | 'deneme' }

/** 2560×1440 garaj fotoğrafına bire bir oturan, ölçülü ortam animasyonları. */
export default function GarajCanli({ aktif, ses, selamSay }: { aktif: boolean; ses: boolean; selamSay: number }) {
  const sahne = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const farId = useRef(0)
  const [gorunur, setGorunur] = useState(() => !document.hidden)
  const [ekranda, setEkranda] = useState(true)
  const [hareketAz, setHareketAz] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [farAnim, setFarAnim] = useState<FarAnimasyonu | null>(null)
  const [lambaTitresim, setLambaTitresim] = useState(0)
  const [kivilcimSay, setKivilcimSay] = useState(0)
  const [multimetre, setMultimetre] = useState('12.6')
  const sesRef = useRef(ses)
  sesRef.current = ses
  const etkin = aktif && gorunur && ekranda && !hareketAz

  useEffect(() => {
    const gorunurluk = () => setGorunur(!document.hidden)
    const medya = window.matchMedia('(prefers-reduced-motion: reduce)')
    const hareket = () => setHareketAz(medya.matches)
    document.addEventListener('visibilitychange', gorunurluk)
    medya.addEventListener('change', hareket)
    const el = sahne.current
    const gozlem = el && 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => setEkranda(e.isIntersecting), { threshold: 0.01 }) : null
    if (el && gozlem) gozlem.observe(el)
    return () => { document.removeEventListener('visibilitychange', gorunurluk); medya.removeEventListener('change', hareket); gozlem?.disconnect() }
  }, [])

  const farYak = useCallback((tur: FarAnimasyonu['tur']) => setFarAnim({ id: ++farId.current, tur }), [])
  useEffect(() => { if (etkin && selamSay > 0) farYak('selam') }, [etkin, selamSay, farYak])
  useEffect(() => { if (!etkin) { setFarAnim(null); setLambaTitresim(0); setKivilcimSay(0) } }, [etkin])

  useEffect(() => {
    if (!etkin) return
    let iptal = false
    let farZaman: ReturnType<typeof setTimeout> | undefined
    let lambaZaman: ReturnType<typeof setTimeout> | undefined
    let kivilcimZaman: ReturnType<typeof setTimeout> | undefined
    let dumanZaman: ReturnType<typeof setTimeout> | undefined
    let tozZaman: ReturnType<typeof setTimeout> | undefined
    let metreZaman: ReturnType<typeof setTimeout> | undefined
    let raf = 0
    let sonCizim = 0
    const parcaciklar: Parcacik[] = []
    const c = canvas.current?.getContext('2d')
    const simdi = () => performance.now() / 1000

    const farDenemeDongusu = () => {
      if (iptal) return
      farYak('deneme')
      farZaman = setTimeout(farDenemeDongusu, rastgele(20_000, 35_000))
    }
    farZaman = setTimeout(() => { if (!iptal) farYak('selam') }, 400)
    const ilkDeneme = setTimeout(() => { if (!iptal) farZaman = setTimeout(farDenemeDongusu, rastgele(20_000, 35_000)) }, 3_000)

    const lambaDongusu = () => {
      if (iptal) return
      setLambaTitresim((n) => n + 1)
      lambaZaman = setTimeout(lambaDongusu, rastgele(15_000, 30_000))
    }
    lambaZaman = setTimeout(lambaDongusu, rastgele(15_000, 30_000))

    const ciz = (zaman: number) => {
      raf = 0
      if (iptal || !c || zaman - sonCizim < 32) { if (!iptal && parcaciklar.length) raf = requestAnimationFrame(ciz); return }
      sonCizim = zaman
      const t = simdi()
      c.clearRect(0, 0, W, H)
      for (let i = parcaciklar.length - 1; i >= 0; i--) {
        const p = parcaciklar[i], yas = t - p.bas, oran = Math.max(0, 1 - yas / p.omur)
        if (oran <= 0) { parcaciklar.splice(i, 1); continue }
        p.x += p.vx * 0.032; p.y += p.vy * 0.032
        if (p.tur === 'ates') {
          p.vy += 34 * 0.032
          c.globalAlpha = oran * 0.56; c.fillStyle = '#f59a52'; c.shadowColor = '#ec7541'; c.shadowBlur = 5
          c.beginPath(); c.arc(p.x, p.y, p.r * (0.65 + oran * 0.35), 0, Math.PI * 2); c.fill()
        } else if (p.tur === 'duman') {
          c.globalAlpha = oran * 0.1; c.fillStyle = '#d9dde1'; c.shadowColor = '#d9dde1'; c.shadowBlur = 11
          c.beginPath(); c.ellipse(p.x, p.y, p.r * (0.7 + (1 - oran) * 0.8), p.r * 1.5, 0, 0, Math.PI * 2); c.fill()
        } else {
          c.globalAlpha = oran * 0.15; c.fillStyle = '#f4e8cb'; c.shadowColor = '#ffe5ad'; c.shadowBlur = 4
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill()
        }
      }
      c.globalAlpha = 1; c.shadowBlur = 0
      if (parcaciklar.length) raf = requestAnimationFrame(ciz)
    }
    const cizimiBaslat = () => { if (!iptal && !raf) raf = requestAnimationFrame(ciz) }
    const kivilcimDongusu = () => {
      if (iptal) return
      const bas = simdi()
      setKivilcimSay((n) => n + 1)
      // Kısa elektrik atlaması bağlantı noktasında, küçük turuncu parçalar tamponun altından düşer.
      for (let i = 0, n = Math.round(rastgele(10, 16)); i < n; i++) parcaciklar.push({ x: 1470 + rastgele(-42, 42), y: 1008 + rastgele(-8, 8), vx: rastgele(-23, 23), vy: rastgele(10, 38), r: rastgele(1.1, 2), bas, omur: rastgele(0.45, 0.95), tur: 'ates' })
      if (sesRef.current && sesAcik()) sesKivilcim()
      cizimiBaslat()
      kivilcimZaman = setTimeout(kivilcimDongusu, rastgele(9_000, 20_000))
    }
    const dumanDongusu = () => {
      if (iptal) return
      const bas = simdi()
      parcaciklar.push({ x: 185 + rastgele(-2, 2), y: 722 + rastgele(-2, 2), vx: rastgele(-2, 2), vy: rastgele(-8, -5), r: rastgele(4, 7), bas, omur: rastgele(3, 4.5), tur: 'duman' })
      cizimiBaslat(); dumanZaman = setTimeout(dumanDongusu, rastgele(650, 950))
    }
    const tozDongusu = () => {
      if (iptal) return
      const bas = simdi()
      parcaciklar.push({ x: rastgele(240, 570), y: rastgele(455, 650), vx: rastgele(-1.2, 1.2), vy: rastgele(-1.5, 0.8), r: rastgele(0.7, 1.25), bas, omur: rastgele(5, 8), tur: 'toz' })
      cizimiBaslat(); tozZaman = setTimeout(tozDongusu, rastgele(800, 1450))
    }
    const metreDongusu = () => {
      if (iptal) return
      setMultimetre((v) => v === '12.6' ? '12.5' : v === '12.5' ? '12.7' : '12.6')
      metreZaman = setTimeout(metreDongusu, rastgele(1_800, 3_200))
    }
    kivilcimZaman = setTimeout(kivilcimDongusu, rastgele(9_000, 20_000))
    dumanZaman = setTimeout(dumanDongusu, 100)
    tozZaman = setTimeout(tozDongusu, 500)
    metreZaman = setTimeout(metreDongusu, 1_800)
    return () => {
      iptal = true
      ;[farZaman, ilkDeneme, lambaZaman, kivilcimZaman, dumanZaman, tozZaman, metreZaman].forEach((z) => clearTimeout(z))
      if (raf) cancelAnimationFrame(raf)
      parcaciklar.length = 0
      c?.clearRect(0, 0, W, H)
      sesDurdur()
    }
  }, [etkin, farYak])

  return (
    <div ref={sahne} className={`at-ortam at-garaj-sahne ${etkin ? '' : 'hareket-duraklat'}`} aria-hidden="true">
      <img className="at-garaj-foto" src="/arac/garaj.webp" alt="" draggable={false} />
      {!hareketAz && <>
        <svg className="at-garaj-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          <defs>
            <clipPath id="sehpa-laptop-ekran"><polygon points="1754,729 1856,729 1843,792 1742,792" /></clipPath>
            <filter id="garaj-isima" x="-120%" y="-120%" width="340%" height="340%"><feGaussianBlur stdDeviation="14" /></filter>
            <filter id="garaj-yumusak" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4" /></filter>
            <radialGradient id="far-yerde"><stop stopColor="#dbeaff" stopOpacity=".20" /><stop offset="1" stopColor="#b9d5ff" stopOpacity="0" /></radialGradient>
            <radialGradient id="bolme-isik"><stop stopColor="#a9dfff" stopOpacity=".12" /><stop offset="1" stopColor="#82caff" stopOpacity="0" /></radialGradient>
          </defs>

          <g className={`far-grup ${etkin && farAnim ? `far-${farAnim.tur}` : ''}`} key={`far-${farAnim?.id ?? 0}`}>
            <polygon className="far-hale far-sol-hale" points="1177,865 1185,862 1297,900 1383,946 1358,965 1290,960 1227,942 1198,898" filter="url(#garaj-isima)" />
            <polygon className="far-lens far-sol-lens" points="1177,865 1185,862 1297,900 1383,946 1358,965 1290,960 1227,942 1198,898" filter="url(#garaj-yumusak)" />
            <path className="far-cizgi far-sol-ust" d="M1190 872 L1363 943" />
            <path className="far-cizgi far-sol-alt" d="M1228 933 L1343 947" />
            <circle className="far-mercek" cx="1247" cy="920" r="13" />
            <polygon className="far-hale far-sag-hale" points="1615,842 1640,870 1657,903 1657,923 1638,938 1625,920 1627,887" filter="url(#garaj-isima)" />
            <polygon className="far-lens far-sag-lens" points="1615,842 1640,870 1657,903 1657,923 1638,938 1625,920 1627,887" filter="url(#garaj-yumusak)" />
            <circle className="far-mercek far-sag-mercek" cx="1633" cy="897" r="4" />
            <ellipse className="far-yansi-sol" cx="1288" cy="984" rx="140" ry="17" fill="url(#far-yerde)" />
            <ellipse className="far-yansi-sag" cx="1636" cy="966" rx="72" ry="13" fill="url(#far-yerde)" />
          </g>

          <g className={`lamba-grup ${etkin && lambaTitresim ? 'lamba-titrek' : ''}`} key={`lamba-${lambaTitresim}`}>
            <path className="lamba-hale" d="M245 420 Q395 404 553 455 L534 472 Q385 440 250 448Z" />
            <path className="lamba-duvar" d="M235 444 Q385 434 565 486 L565 650 Q385 586 225 573Z" />
          </g>

          <g className={`on-bolme-isik ${etkin && kivilcimSay ? 'atla' : ''}`} key={`isik-${kivilcimSay}`}>
            <ellipse cx="1370" cy="875" rx="95" ry="65" fill="url(#bolme-isik)" />
            <path className="elektrik-atla" d="M1343 858 l-5 -8 8 -3 -5 -9 11 -11 -3 10 8 2 -10 9 2 10Z" />
          </g>

          <g className="durum-isiklari">
            <circle className="durum-led led-yesil-a" cx="1233" cy="832" r="1.8" />
            <circle className="durum-led led-turuncu" cx="1357" cy="788" r="1.8" />
            <circle className="durum-led led-yesil-b" cx="1470" cy="840" r="1.8" />
            <circle className="durum-led led-kirmizi" cx="1527" cy="887" r="1.8" />
          </g>

          <g clipPath="url(#sehpa-laptop-ekran)" className="sehpa-ekran">
            <path className="sehpa-ekran-zemin" d="M1736 724h126l-14 75h-126z" />
            <g className="sehpa-kod">
              <path d="M1751 741h28m-24 8h51m-52 9h38m-33 9h63m-67 9h44m-48 9h57" />
              <path d="M1791 741h42m-15 8h21m-47 9h34m-5 9h22m-44 9h31" />
              <rect className="sehpa-imlec" x="1787" y="775" width="3" height="10" />
            </g>
          </g>

          <path className="tezgah-ekran-cerceve" d="M388 668 L483 668 L490 729 L392 726 Z" />
          <path className="tezgah-olcum" d="M397 712 l12 -4 10 2 10 -9 11 4 9 -2 12 -10 13 2 8 -4" />
          <path className="tezgah-olcum-silik" d="M397 717 H478" />
          <text x="330" y="705" className="multimetre-rakam">{multimetre}</text>
          <text x="351" y="705" className="multimetre-birim">V</text>

          <g className={`kivilcim-zemin-grup ${etkin && kivilcimSay ? 'aktif' : ''}`} key={`zemin-${kivilcimSay}`}>
            <ellipse className="kivilcim-zemin" cx="1470" cy="1025" rx="75" ry="22" fill="url(#bolme-isik)" />
          </g>
        </svg>
        <canvas ref={canvas} className="at-garaj-canvas" width={W} height={H} />
      </>}
    </div>
  )
}
