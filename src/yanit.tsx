// Çalışma yanıtları (Enes 22.12.2026): üye yaklaşan çalışmaya "Geliyorum" ya da "Gelemem" der. Gelemem'de neden
// zorunludur; nedeni yalnız yazan kişi ve kaptanlar görür (calisma_yanitlari tablosunun RLS kuralı da böyle).
import { useState } from 'react'
import { bugunStr, mezunMu, type CalismaYaniti, type DemoVeri, type Etkinlik, type Uye } from './data/demo'
import { useS } from './store'
import { Av, I, Pencere } from './ui'

const NEDENLER = ['Sınav', 'Ders', 'Hastalık', 'Şehir dışı']
const NEDEN_SINIR = 200

export const yanitBul = (v: DemoVeri, etkinlik: string, uye: string) => v.yanitlar?.find((y) => y.etkinlik === etkinlik && y.uye === uye)
/** Çalışmaya beklenen üyeler (yoklama listesiyle aynı kural) */
export const beklenenler = (v: DemoVeri, e: Etkinlik) => v.uyeler.filter((u) => !u.ayrildi && !mezunMu(u) && (e.birim === 'genel' || u.birim === e.birim))
/** Üye bu çalışmaya şu an yanıt verebilir mi: kendi biriminin ya da genel, henüz bitmemiş bir çalışma */
export function yanitVerilir(v: DemoVeri, e: Etkinlik, u: Uye) {
  if (!v.yanitlar || e.toplanti || e.etkinlik || mezunMu(u) || !(e.birim === 'genel' || e.birim === u.birim)) return false
  const n = new Date(), saat = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`
  return e.tarih > bugunStr() || (e.tarih === bugunStr() && (e.bitis || '23:59') > saat)
}

function GelememPencere({ e, ilk, kapat, gonder }: { e: Etkinlik; ilk?: string; kapat: () => void; gonder: (neden: string) => void }) {
  const [neden, setNeden] = useState(ilk ?? '')
  const tamam = neden.trim()
  return (
    <Pencere kapat={kapat} genislik={440}>
      <form onSubmit={(o) => { o.preventDefault(); if (tamam) gonder(tamam) }}>
        <h2>Neden gelemiyorsun?</h2>
        <div className="etk" style={{ margin: '2px 0 14px', fontSize: 13 }}><span translate="no">{e.baslik}</span></div>
        <div className="yn-cipler">
          {NEDENLER.map((n) => <button key={n} type="button" className={neden === n ? 'secili' : ''} aria-pressed={neden === n} onClick={() => setNeden(n)}>{n}</button>)}
        </div>
        <textarea className="alan" autoFocus style={{ minHeight: 76 }} maxLength={NEDEN_SINIR} aria-label="Neden" placeholder="Nedenini kısaca yaz" value={neden} onChange={(o) => setNeden(o.target.value)} />
        <div className="etk" style={{ margin: '8px 0 16px' }}><I n="lock" s={12} /> Yazdığını yalnız kaptanlar görür.</div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn ince" onClick={kapat}>Vazgeç</button>
          <button type="submit" className="btn" disabled={!tamam}>Kaptanlara gönder</button>
        </div>
      </form>
    </Pencere>
  )
}

/** Geliyorum / Gelemem düğmeleri. Daha önce verilen yanıt seçili görünür ve değiştirilebilir. */
export function YanitDugmeleri({ e }: { e: Etkinlik }) {
  const s = useS()
  const [neden, setNeden] = useState(false)
  const ben = s.ben!
  const benim = yanitBul(s.veri, e.id, ben.id)
  const ver = (yanit: CalismaYaniti['yanit'], n?: string) => {
    const kayit: CalismaYaniti = { id: `${e.id}_${ben.id}`, etkinlik: e.id, uye: ben.id, yanit, ...(n ? { neden: n } : {}), zaman: new Date().toISOString() }
    s.guncelle((v) => {
      const l = v.yanitlar ?? []
      return { ...v, yanitlar: l.some((x) => x.id === kayit.id) ? l.map((x) => (x.id === kayit.id ? kayit : x)) : [...l, kayit] }
    })
    setNeden(false)
    s.tost(yanit === 'gelir' ? 'Geleceğin kaydedildi' : 'Nedenin kaptanlara iletildi')
  }
  return (
    <div className="yn-dugmeler">
      <button type="button" className={`btn ince ${benim?.yanit === 'gelmez' ? 'yn-secili' : ''}`} aria-pressed={benim?.yanit === 'gelmez'} onClick={() => setNeden(true)}>{benim?.yanit === 'gelmez' && <I n="check" s={14} />} Gelemem</button>
      <button type="button" className={`btn ${benim ? 'ince' : ''} ${benim?.yanit === 'gelir' ? 'yn-secili' : ''}`} aria-pressed={benim?.yanit === 'gelir'} onClick={() => { if (benim?.yanit !== 'gelir') ver('gelir') }}>{benim?.yanit === 'gelir' && <I n="check" s={14} />} Geliyorum</button>
      {neden && <GelememPencere e={e} ilk={benim?.neden} kapat={() => setNeden(false)} gonder={(n) => ver('gelmez', n)} />}
    </div>
  )
}

/** Kaptanlar için: kim geliyor, kim neden gelemiyor, kim henüz yanıtlamadı */
export function YanitOzeti({ e }: { e: Etkinlik }) {
  const s = useS()
  if (!s.kaptan || !s.veri.yanitlar) return null
  const kisiler = beklenenler(s.veri, e)
  const bul = (u: Uye) => yanitBul(s.veri, e.id, u.id)
  const gelen = kisiler.filter((u) => bul(u)?.yanit === 'gelir')
  const gelmeyen = kisiler.filter((u) => bul(u)?.yanit === 'gelmez')
  const bos = kisiler.length - gelen.length - gelmeyen.length
  return (
    <div className="yn-ozet">
      <div className="yn-sayilar"><span><b>{gelen.length}</b> geliyor</span><span><b>{gelmeyen.length}</b> gelemiyor</span><span><b>{bos}</b> yanıt vermedi</span></div>
      {gelmeyen.map((u) => (
        <div key={u.id} className="yn-kisi"><Av u={u} s={24} /><div style={{ minWidth: 0 }}><b translate="no">{u.ad}</b><div className="etk secilebilir" translate="no">{bul(u)?.neden}</div></div></div>
      ))}
    </div>
  )
}
