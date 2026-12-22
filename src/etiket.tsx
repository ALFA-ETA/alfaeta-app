import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { birim, type BirimId, type TakimEmoji, type Uye } from './data/demo'
import { roller, rolUyesi } from './roller'
import { emojiAra, emojiliMetin } from './emoji'
import { Av, DepoImg, I } from './ui'

// Discord benzeri etiketleme: @kişi, @rol, @herkes / @everyone
export interface Secenek { etiket: string; tur: 'herkes' | 'rol' | 'kisi' | 'bot'; renk: string; alt: string; uye?: Uye; birim?: BirimId | 'kaptanlar'; rolId?: string; emoji?: string }

export const HERKES_RENK = '#E5A11B'
const ROLLER: [string, BirimId | 'kaptanlar', string][] = [
  ['Kaptanlar', 'kaptanlar', '#E0313B'], ['Kompozit', 'kompozit', birim('kompozit').renk], ['Mekanik', 'mekanik', birim('mekanik').renk],
  ['Elektronik', 'elektronik', birim('elektronik').renk], ['Sosyal Medya', 'sosyal', birim('sosyal').renk],
]

export function secenekler(uyeler: Uye[]): Secenek[] {
  return [
    { etiket: 'ZETA', tur: 'bot', renk: '#E0313B', alt: 'Takım AI Asistanı · kanalda yanıtlar' },
    { etiket: 'herkes', tur: 'herkes', renk: HERKES_RENK, alt: 'Kanaldaki herkese bildirim' },
    { etiket: 'everyone', tur: 'herkes', renk: HERKES_RENK, alt: 'Kanaldaki herkese bildirim' },
    ...ROLLER.map(([e, b, r]): Secenek => ({ etiket: e, tur: 'rol', renk: r, alt: b === 'kaptanlar' ? 'Tüm kaptanlar' : `${birim(b).kisa} birimi`, birim: b })),
    ...roller().filter((r) => !r.oto).map((r): Secenek => ({ etiket: r.ad, tur: 'rol', renk: r.renk, alt: 'Rol', rolId: r.id, emoji: r.emoji })),
    ...uyeler.map((u): Secenek => ({ etiket: u.ad, tur: 'kisi', renk: 'var(--ton)', alt: u.etiketler[0] ?? '', uye: u })),
  ]
}

const kacir = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const kucuk = (x: string) => x.toLocaleLowerCase('tr')

export function beniEtiketliyor(metin: string, ben: Uye) {
  const k = kucuk(metin)
  if (/@(herkes|everyone)(?![\p{L}\d])/u.test(k)) return true
  if (k.includes('@' + kucuk(ben.ad))) return true
  if (new RegExp('@' + kacir(kucuk(ben.ad.split(' ')[0])) + '(?![\\p{L}\\d])', 'u').test(k)) return true
  if (ben.rol !== 'uye' && /@kaptanlar(?![\p{L}\d])/u.test(k)) return true
  const r = ROLLER.find(([, b]) => b === ben.birim)
  if (r && k.includes('@' + kucuk(r[0]))) return true
  return roller().some((x) => !x.oto && rolUyesi(x, ben) && k.includes('@' + kucuk(x.ad)))
}

export function EtiketliMetin({ metin, uyeler, kisiTik, emojiler = [] }: { metin: string; uyeler: Uye[]; kisiTik?: (u: Uye) => void; emojiler?: TakimEmoji[] }) {
  const l = useMemo(() => secenekler(uyeler).sort((a, b) => b.etiket.length - a.etiket.length), [uyeler])
  const re = useMemo(() => new RegExp(`@(${l.map((x) => kacir(x.etiket)).join('|')})(?![\\p{L}\\d])|@[\\p{L}\\d_]+`, 'giu'), [l])
  const parca: ReactNode[] = []
  let son = 0, m: RegExpExecArray | null
  re.lastIndex = 0
  while ((m = re.exec(metin))) {
    if (m.index > son) parca.push(...emojiliMetin(metin.slice(son, m.index), emojiler, son))
    const s = m[1] ? l.find((x) => kucuk(x.etiket) === kucuk(m![1])) : undefined
    const renk = s?.renk ?? 'var(--ton)'
    parca.push(<span key={m.index} className="etiket" style={{ ['--c' as string]: renk, cursor: s?.uye ? 'pointer' : undefined }} onClick={() => s?.uye && kisiTik?.(s.uye)}>@{s?.etiket ?? m[0].slice(1)}</span>)
    son = m.index + m[0].length
  }
  if (son < metin.length) parca.push(...emojiliMetin(metin.slice(son), emojiler, son))
  return <>{parca}</>
}

/** Yazma kutusu: @ yazınca öneri listesi, ok tuşları + Tab/Enter ile seçim */
export function EtiketGirdi({ deger, degis, gonder, uyeler, yer, emojiler = [], girdiRef }: { deger: string; degis: (v: string) => void; gonder: () => void; uyeler: Uye[]; yer: string; emojiler?: TakimEmoji[]; girdiRef?: React.RefObject<HTMLInputElement | null> }) {
  const ic = useRef<HTMLInputElement>(null)
  const ref = girdiRef ?? ic
  const [imlec, setImlec] = useState(0)
  const [sec, setSec] = useState(0)
  const [kapali, setKapali] = useState(false)
  const bekleyen = useRef<number | null>(null)
  useLayoutEffect(() => { if (bekleyen.current !== null) { ref.current?.setSelectionRange(bekleyen.current, bekleyen.current); setImlec(bekleyen.current); bekleyen.current = null } }, [deger])
  const tum = useMemo(() => secenekler(uyeler), [uyeler])
  const once = deger.slice(0, imlec)
  const m = /(^|\s)@([\p{L}\d]*(?: [\p{L}\d]*)?)$/u.exec(once)
  const q = m ? kucuk(m[2]) : null
  const liste = q === null || kapali ? [] : tum.filter((x) => { const e = kucuk(x.etiket); return !q || e.startsWith(q) || e.split(' ').some((p) => p.startsWith(q)) }).slice(0, 8)
  const em = /(^|\s):([\p{L}\d_]{2,})$/u.exec(once)
  const emListe = !em || kapali || liste.length ? [] : emojiAra(em[2], emojiler)
  const sec2 = Math.min(sec, Math.max(0, (liste.length || emListe.length) - 1))
  const emojiUygula = (ek: string) => {
    const bas = once.length - (em![2].length + 1)
    const yeni = deger.slice(0, bas) + ek + ' ' + deger.slice(imlec)
    bekleyen.current = bas + ek.length + 1; degis(yeni); setSec(0)
  }
  const uygula = (x: Secenek) => {
    const bas = once.length - (m![2].length + 1)
    const yeni = deger.slice(0, bas) + '@' + x.etiket + ' ' + deger.slice(imlec)
    const ic = bas + x.etiket.length + 2
    bekleyen.current = ic; degis(yeni); setSec(0)
  }
  const guncelle = () => { setImlec(ref.current?.selectionStart ?? deger.length); kaydir() }
  // Yazarken etiketler renkli kutucuk görünsün: girdinin arkasında aynı yazıyı çizen ayna katmanı
  const ayna = useRef<HTMLDivElement>(null)
  const kaydir = () => { if (ayna.current && ref.current) ayna.current.scrollLeft = ref.current.scrollLeft }
  useLayoutEffect(kaydir)
  const sirali = useMemo(() => [...tum].sort((a, b) => b.etiket.length - a.etiket.length), [tum])
  const re = useMemo(() => new RegExp(`@(${sirali.map((x) => kacir(x.etiket)).join('|')})(?![\\p{L}\\d])`, 'giu'), [sirali])
  const aynaParca: ReactNode[] = []
  { let son = 0, r: RegExpExecArray | null; re.lastIndex = 0
    while ((r = re.exec(deger))) {
      const x = sirali.find((y) => kucuk(y.etiket) === kucuk(r![1]))
      if (r.index > son) aynaParca.push(deger.slice(son, r.index))
      aynaParca.push(<span key={r.index} className="kutucuk" style={{ ['--c' as string]: x?.renk ?? 'var(--ton)' }}>{r[0]}</span>)
      son = r.index + r[0].length
    }
    if (son < deger.length) aynaParca.push(deger.slice(son)) }
  return (
    <div className="etiket-girdi">
      <div ref={ayna} className="etiket-ayna" aria-hidden>{aynaParca}{' '}</div>
      {liste.length > 0 && (
        <div className="oneri">
          <div className="etk" style={{ fontWeight: 600, padding: '4px 8px' }}>ETİKETLE · Tab ya da Enter ile seç</div>
          {liste.map((x, i) => (
            <button key={x.etiket} className={`oge ${i === sec2 ? 'secili' : ''}`} onMouseEnter={() => setSec(i)} onMouseDown={(e) => { e.preventDefault(); uygula(x) }}>
              {x.uye ? <Av u={x.uye} s={24} /> : x.tur === 'bot' ? <span className="av bot-av" style={{ width: 24, height: 24 }}><img src="/zeta-logo.webp" alt="ZETA" /></span> : <span style={{ width: 24, height: 24, borderRadius: 7, display: 'grid', placeItems: 'center', background: `color-mix(in srgb, ${x.renk} 18%, var(--panel))`, color: x.renk }}><I n={x.tur === 'herkes' ? 'megaphone' : 'users'} s={13} /></span>}
              <span style={{ fontWeight: 600, color: x.tur === 'kisi' ? undefined : x.renk }}>{x.tur === 'kisi' ? x.etiket : '@' + x.etiket}</span>
              <span className="etk" style={{ marginLeft: 'auto' }}>{x.alt}</span>
            </button>
          ))}
        </div>
      )}
      {emListe.length > 0 && (
        <div className="oneri">
          <div className="etk" style={{ fontWeight: 600, padding: '4px 8px' }}>EMOJİ · :{em![2]} · Tab ya da Enter ile seç</div>
          {emListe.map((x, i) => (
            <button key={x.ek} className={`oge ${i === sec2 ? 'secili' : ''}`} onMouseEnter={() => setSec(i)} onMouseDown={(e) => { e.preventDefault(); emojiUygula(x.ek) }}>
              <span style={{ width: 24, display: 'grid', placeItems: 'center', fontSize: 19 }}>{x.takim ? <DepoImg src={x.takim.resim} alt="" style={{ width: 22, height: 22 }} /> : x.ek}</span>
              <span style={{ fontWeight: 600 }}>:{x.ad}:</span>{x.takim && <span className="etk" style={{ marginLeft: 'auto' }}>Alfa Eta</span>}
            </button>
          ))}
        </div>
      )}
      <input ref={ref} placeholder={yer} value={deger} style={{ flex: 1, border: 0, outline: 'none', background: 'none', padding: '4px 0' }}
        onChange={(e) => { degis(e.target.value); setImlec(e.target.selectionStart ?? e.target.value.length); setKapali(false); setSec(0) }}
        onKeyUp={guncelle} onClick={guncelle} onScroll={kaydir} onSelect={kaydir}
        onKeyDown={(e) => {
          if (liste.length) {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSec((sec2 + 1) % liste.length); return }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSec((sec2 - 1 + liste.length) % liste.length); return }
            if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); uygula(liste[sec2]); return }
            if (e.key === 'Escape') { e.preventDefault(); setKapali(true); return }
          }
          if (emListe.length) {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSec((sec2 + 1) % emListe.length); return }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSec((sec2 - 1 + emListe.length) % emListe.length); return }
            if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); emojiUygula(emListe[sec2].ek); return }
            if (e.key === 'Escape') { e.preventDefault(); setKapali(true); return }
          }
          if (e.key === 'Enter') gonder()
        }} />
    </div>
  )
}
