// Kaptanların mail kalıplarını değiştirdiği pencere (Sponsorlar > Kalıplar). Yetki veritabanında tekil_koru() ile de denetlenir.
import { useRef, useState } from 'react'
import type { MailKalip } from './data/demo'
import { ALAN_ADI, kalipAl, kalipHatasi, KALIPLAR, OTOMATIK, type KalipId } from './sponsorKalip'
import { useS } from './store'
import { I, Pencere, Secici } from './ui'

const IDLER = Object.keys(KALIPLAR) as KalipId[]

export function KalipPencere({ kapat }: { kapat: () => void }) {
  const s = useS()
  const [id, setId] = useState<KalipId>('ilk-elektronik')
  const [taslak, setTaslak] = useState<Partial<Record<KalipId, MailKalip>>>({})
  const alan = useRef<HTMLTextAreaElement>(null)
  const k = taslak[id] ?? kalipAl(s.veri, id)
  const set = (p: Partial<MailKalip>) => setTaslak((t) => ({ ...t, [id]: { ...k, ...p } }))
  const koy = (x: string) => {
    const e = alan.current, bas = e?.selectionStart ?? k.metin.length, son = e?.selectionEnd ?? bas
    set({ metin: k.metin.slice(0, bas) + x + k.metin.slice(son) })
    requestAnimationFrame(() => { e?.focus(); e?.setSelectionRange(bas + x.length, bas + x.length) })
  }
  const kaydet = () => {
    for (const x of Object.keys(taslak) as KalipId[]) {
      const h = kalipHatasi(x, taslak[x]!)
      if (h) { setId(x); return s.tost(`${KALIPLAR[x].ad}: ${h}`) }
    }
    s.guncelle((v) => ({ ...v, sponsorKaliplari: { ...v.sponsorKaliplari, ...taslak } }))
    s.kaydet('uye', 'Sponsor mail kalıplarını güncelledi'); s.tost('Kalıplar kaydedildi'); kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={680}>
      <h2 style={{ marginBottom: 4 }}>Mail kalıpları</h2>
      <p className="etk" style={{ margin: '0 0 14px', fontSize: 13 }}>Yeni mailler bu metinle açılır. Yazılmış taslaklar değişmez.</p>
      <div className="form-satir"><label>Kalıp</label><Secici<KalipId> genislik="100%" deger={id} degis={setId} secenekler={IDLER.map((x) => ({ id: x, ad: KALIPLAR[x].ad }))} /></div>
      {id !== 'yanit' && <div className="form-satir"><label htmlFor="sk-konu">Konu</label><input id="sk-konu" className="alan" maxLength={150} value={k.konu} onChange={(e) => set({ konu: e.target.value })} /></div>}
      <div className="form-satir"><label htmlFor="sk-metin">Metin</label><textarea id="sk-metin" ref={alan} className="alan sm-metin" maxLength={3000} value={k.metin} onChange={(e) => set({ metin: e.target.value })} /></div>
      <div className="sk-alanlar"><span className="etk">Üye doldurur</span>{Object.values(ALAN_ADI).map(([x]) => <button key={x} type="button" className="btn ince kucuk" onClick={() => koy(x)}>{x}</button>)}</div>
      <div className="sk-alanlar"><span className="etk">Kendiliğinden dolar</span>{OTOMATIK.map((x) => <button key={x} type="button" className="btn ince kucuk" onClick={() => koy(x)}>{x}</button>)}</div>
      {id.startsWith('ilk-') && <p className="etk" style={{ margin: '10px 0 0', fontSize: 12.5 }}>{'{ek}'} ve {'{portfolyo}'} geçen satır, birimin sunumu ya da bağlantısı yoksa yazılmaz. <button type="button" style={{ textDecoration: 'underline' }} onClick={() => { kapat(); s.git({ sayfa: 'kaptan', sekme: 'sponsor' }) }}>Sunumları yönet</button></p>}
      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
        <button type="button" className="btn ince" onClick={() => set({ konu: KALIPLAR[id].konu, metin: KALIPLAR[id].metin })}><I n="rotate" s={13} /> Varsayılana dön</button>
        <span style={{ marginLeft: 'auto' }} />
        <button type="button" className="btn ince" onClick={kapat}>Vazgeç</button><button type="button" className="btn" onClick={kaydet}>Kaydet</button>
      </div>
    </Pencere>
  )
}
