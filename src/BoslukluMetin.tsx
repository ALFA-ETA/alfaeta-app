// Mail metni: köşeli parantezli boş yerler renkli görünür. Renk yalnız arkadaki katmandadır, metne ve giden maile girmez.
import { useLayoutEffect, useRef } from 'react'

export const BOSLUK = /(\[[^\]\n]*\])/
export function BoslukluMetin({ id, deger, degis, placeholder }: { id: string; deger: string; degis: (x: string) => void; placeholder: string }) {
  const arka = useRef<HTMLDivElement>(null), on = useRef<HTMLTextAreaElement>(null)
  const kaydir = () => { if (arka.current && on.current) arka.current.scrollTop = on.current.scrollTop }
  useLayoutEffect(kaydir, [deger])
  return (
    <div className="bosluklu">
      <div ref={arka} className="alan sm-metin" aria-hidden="true">{deger.split(BOSLUK).map((x, i) => (i % 2 ? <mark key={i}>{x}</mark> : x))}{'\n '}</div>
      <textarea ref={on} id={id} className="alan sm-metin" maxLength={4000} value={deger} onChange={(e) => degis(e.target.value)} onScroll={kaydir} placeholder={placeholder} />
    </div>
  )
}
