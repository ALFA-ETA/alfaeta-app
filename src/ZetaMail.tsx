// ZETA'nın sponsor maili yardımı: maili üye yazar. Öneriler tek tek görünür, "Uygula" denmeden metin değişmez.
import { useState } from 'react'
import type { SponsorAday } from './data/demo'
import { zetaMailBilgi } from './sponsor'
import { useS } from './store'
import { I } from './ui'
import { zetaMailYardim, type ZetaMailOneri, type ZetaMailYardim } from './zeta'

export default function ZetaMail({ a, cevap, konu, metin, setKonu, setMetin }: { a: SponsorAday; /** Firmanın cevabı: verilirse yazılan metin ona yanıttır */ cevap?: string; konu: string; metin: string; setKonu: (k: string) => void; setMetin: (m: string) => void }) {
  const s = useS()
  const [mesaj, setMesaj] = useState('')
  const [bakiyor, setBakiyor] = useState(false)
  const [y, setY] = useState<ZetaMailYardim>()
  const [hata, setHata] = useState('')
  const sor = async () => {
    if (bakiyor) return
    setBakiyor(true); setHata('')
    const r = await zetaMailYardim({ ...zetaMailBilgi(a, s.veri, cevap), konu, metin, mesaj, sorulan: y?.sorular.join(' ') ?? '' }, s.ben!)
    setBakiyor(false)
    if ('hata' in r) return setHata(r.hata)
    setY(r.yardim); setMesaj('')
  }
  const kaldir = (o: ZetaMailOneri) => setY((x) => x && { ...x, oneriler: x.oneriler.filter((z) => z !== o) })
  const uygula = (o: ZetaMailOneri) => {
    if (!o.eski) setMetin(metin.trim() ? `${metin.trimEnd()}\n\n${o.yeni}` : o.yeni)
    else if (metin.split(o.eski).length === 2) setMetin(metin.replace(o.eski, () => o.yeni))
    else s.tost('Bu cümleyi değiştirmişsin, öneri artık uymuyor')
    kaldir(o)
  }
  return (
    <div className="sm-zeta">
      <h3><img src="/zeta-logo.webp" alt="" /> ZETA</h3>
      <div className="sm-sonuc" aria-live="polite">
        {!y && !hata && <p className="etk">{metin.trim() ? 'Yazdığını okuyayım: eksik bilgiyi sorar, düzeltme ve konu öneririm.' : 'Birkaç cümle yaz, sonra birlikte düzeltelim. Nasıl başlayacağını bilmiyorsan sor.'}</p>}
        {hata && <p>{hata}</p>}
        {y?.yorum && <p>{y.yorum}</p>}
        {!!y?.sorular.length && <><b>Eksik bilgi</b><ul>{y.sorular.map((x) => <li key={x}>{x}</li>)}</ul></>}
        {!cevap && !!y?.konular.length && <><b>Konu önerisi</b>{y.konular.map((k) => <button key={k} type="button" className="sm-konu" onClick={() => { setKonu(k); setY({ ...y, konular: [] }) }}>{k}</button>)}</>}
        {y?.oneriler.map((o, i) => (
          <div key={i} className="sm-oneri">
            {o.eski && <del>{o.eski}</del>}
            {o.yeni ? <ins>{o.yeni}</ins> : <span className="etk">Bu kısmı çıkar</span>}
            {o.neden && <span className="etk">{o.neden}</span>}
            {o.kontrol && <span className="sm-kontrol">Burada senin yazmadığın bir sayı var. Doğru olduğundan emin ol.</span>}
            <div><button type="button" className="btn ince kucuk" onClick={() => uygula(o)}>Uygula</button><button type="button" className="btn ince kucuk" onClick={() => kaldir(o)}>Geç</button></div>
          </div>
        ))}
        {y && !y.sorular.length && !y.konular.length && !y.oneriler.length && <p className="etk">Başka önerim yok.</p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void sor() }}>
        <input className="alan" maxLength={500} value={mesaj} onChange={(e) => setMesaj(e.target.value)} placeholder={y?.sorular.length ? 'Buradan cevapla ya da maile yaz' : 'Soru sor ya da boş bırak'} aria-label="ZETA'ya soru" />
        <button type="submit" className="btn ince" disabled={bakiyor}><I n="send" s={13} /> {bakiyor ? 'Bakıyor…' : mesaj.trim() ? 'Sor' : 'Metnime bak'}</button>
      </form>
    </div>
  )
}
