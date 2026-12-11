import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react'
import { useS } from '../store'
import { I } from '../ui'
import { hedefBul, SAYFA_TURLARI, type TurAdim } from '../turlar'

/** Eğitim turu: genel tur (ilk giriş) ya da bulunduğun sayfanın turu */
export default function Tur({ adimlar: tum, anahtar, ad, genel }: { adimlar: TurAdim[]; anahtar: string; ad?: string; genel?: boolean }) {
  const s = useS()
  const ben = s.ben!
  const adimlar = tum.filter((a) => (!a.kaptan || s.kaptan) && (!a.ana || ben.rol === 'ana') && (!a.uye || ben.rol === 'uye'))
  const [i, setI] = useState(0)
  const [r, setR] = useState<DOMRect | null>(null)
  const a = adimlar[Math.min(i, adimlar.length - 1)]
  useEffect(() => { if (genel && s.konum.sayfa !== 'bugun') s.git({ sayfa: 'bugun' }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    let ilk = true
    const olc = () => {
      const el = hedefBul(a.hedef)
      if (el && ilk) { el.scrollIntoView({ block: 'nearest' }); ilk = false }
      setR(el ? el.getBoundingClientRect() : null)
    }
    olc(); const z = setTimeout(olc, 80), z2 = setTimeout(olc, 300)
    addEventListener('resize', olc); return () => { clearTimeout(z); clearTimeout(z2); removeEventListener('resize', olc) }
  }, [a, s.konum.sayfa])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') bitir(); else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); if (son) bitir(); else setI((x) => x + 1) } else if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1)) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })
  const bitir = () => s.turBitir(anahtar)
  const hepsiniAtla = () => { for (const k of [ben.id, ...Object.keys(SAYFA_TURLARI).map((x) => `${ben.id}:${x}`)]) s.turBitir(k); s.tost('Tüm eğitimler atlandı. Bir sayfanın eğitimini üstteki ? düğmesinden yeniden açabilirsin.') }
  const son = i === adimlar.length - 1
  const W = 330, P = 6
  let balon: CSSProperties = { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }
  if (r) {
    const sagda = r.right + W + 24 < innerWidth
    const left = sagda ? r.right + 16 : Math.max(16, Math.min(innerWidth - W - 16, r.left))
    const top = sagda ? Math.max(16, Math.min(innerHeight - 220, r.top)) : r.bottom + 220 < innerHeight ? r.bottom + 14 : Math.max(16, r.top - 214)
    balon = { left, top }
  }
  return (
    <>
      {r ? <div className="tur-isik" style={{ left: r.left - P, top: r.top - P, width: r.width + P * 2, height: r.height + P * 2 }} /> : <div className="ortu" style={{ zIndex: 299 }} />}
      <div className="tur-balon" style={balon}>
        <div className="etk" style={{ fontWeight: 600, marginBottom: 4 }}>{ad ? `${ad} eğitimi · ` : ''}{i + 1} / {adimlar.length}</div>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>{i === 0 && genel && <img src="/logo-k.png" alt="" style={{ width: 26, height: 26, borderRadius: 7 }} />}{a.baslik}</div>
        <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{a.metin}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
          <button className="etk" onClick={bitir}>{genel ? 'Turu atla' : 'Atla'}</button>
          <span style={{ display: 'flex', gap: 4, margin: '0 auto' }}>{adimlar.map((_, j) => <i key={j} style={{ width: 6, height: 6, borderRadius: 6, background: j === i ? 'var(--ton)' : 'var(--cizgi)' }} />)}</span>
          {i > 0 && <button className="btn ince kucuk" onClick={() => setI(i - 1)}><I n="chevron-left" s={13} /></button>}
          <button className="btn kucuk" onClick={() => (son ? bitir() : setI(i + 1))}>{son ? (genel ? 'Devam' : 'Anladım') : 'İleri'} {!son && <I n="chevron-right" s={13} />}</button>
        </div>
        <button className="tur-hepsi" onClick={hepsiniAtla}>Tüm sayfaların eğitimini atla</button>
      </div>
    </>
  )
}
