// Birimlerin ilk sponsor mailine eklenen sunumu ve portfolyo bağlantısı (Kaptan Paneli > Sponsor mailleri). Yetki veritabanında tekil_koru() ile de denetlenir.
import { useState } from 'react'
import { birim, type BirimId, type SponsorTanitim } from './data/demo'
import { dosyaYukle } from './depo'
import { useS } from './store'
import { boyutYaz, EkKart, I } from './ui'

const BIRIMLER: BirimId[] = ['elektronik', 'mekanik', 'kompozit', 'genel']
/** Büyük ek firmanın mail kutusundan geri dönebilir */
const EK_SINIR = 5e6

function Satir({ b }: { b: BirimId }) {
  const s = useS()
  const t = s.veri.sponsorTanitim?.[b] ?? {}, ad = birim(b).kisa
  const [suruyor, setSuruyor] = useState(false)
  const [emin, setEmin] = useState(false)
  const [adres, setAdres] = useState<string>()
  const yaz = (p: SponsorTanitim, is: string) => {
    s.guncelle((v) => ({ ...v, sponsorTanitim: { ...v.sponsorTanitim, [b]: { ...v.sponsorTanitim?.[b], ...p } } }))
    s.kaydet('uye', is, ad)
  }
  const sec = async (f?: File) => {
    if (!f) return
    if (f.size > EK_SINIR) return s.tost(`Dosya ${boyutYaz(f.size)}, en çok 5 MB olabilir. PDF'i küçültüp yeniden seç`)
    if (!/\.pdf$/i.test(f.name) || (await f.slice(0, 5).text()) !== '%PDF-') return s.tost('Yalnız PDF eklenebilir')
    setSuruyor(true)
    try {
      yaz({ ek: { ad: f.name, tur: 'pdf', boyut: boyutYaz(f.size), ref: await dosyaYukle(f, f.name, `sponsor/${b}`) } }, 'Birimin sponsor sunumunu yükledi')
      s.tost('Sunum yüklendi, yeni ilk maillere eklenecek')
    } catch (e) { s.tost(e instanceof Error ? e.message : 'Dosya yüklenemedi') } finally { setSuruyor(false); setEmin(false) }
  }
  const kaldir = () => {
    if (!emin) return setEmin(true)
    yaz({ ek: undefined }, 'Birimin sponsor sunumunu kaldırdı'); s.tost('Kaldırıldı, mailler eksiz gider'); setEmin(false)
  }
  const adresKaydet = () => {
    const x = adres!.trim()
    if (x && !/^https:\/\/[^\s.]+\.\S+$/.test(x)) return s.tost('Bağlantı https:// ile başlamalı')
    yaz({ portfolyo: x || undefined }, 'Birimin portfolyo bağlantısını değiştirdi'); s.tost('Kaydedildi'); setAdres(undefined)
  }
  return (
    <div className="st-satir">
      <b>{ad}</b>
      <div>
        <div className="st-is">
          {t.ek ? <EkKart e={t.ek} /> : <span className="etk">Sunum yok, mail eksiz gider</span>}
          <span className="st-bosluk" />
          <label className="btn ince kucuk" style={{ cursor: 'pointer' }}><I n="upload" s={13} /> {suruyor ? 'Yükleniyor' : t.ek ? 'Değiştir' : 'PDF yükle'}<input type="file" accept=".pdf,application/pdf" aria-label={`${ad} sunumu`} hidden disabled={suruyor} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void sec(f) }} /></label>
          {t.ek && <button type="button" className="btn ince kucuk" onClick={kaldir}>{emin ? 'Emin misin? Kaldır' : 'Kaldır'}</button>}
        </div>
        <form className="st-is" onSubmit={(e) => { e.preventDefault(); if (adres !== undefined) adresKaydet() }}>
          <input className="alan" type="url" maxLength={300} aria-label={`${ad} portfolyo bağlantısı`} placeholder="Portfolyo bağlantısı (isteğe bağlı)" value={adres ?? t.portfolyo ?? ''} onChange={(e) => setAdres(e.target.value)} />
          {adres !== undefined && adres.trim() !== (t.portfolyo ?? '') && <button type="submit" className="btn kucuk">Kaydet</button>}
        </form>
      </div>
    </div>
  )
}

export function BirimSunumlari() {
  if (!useS().veri.sponsorAdaylari) return null
  return (
    <div className="blok" style={{ maxWidth: 760, marginBottom: 24 }}>
      <h3>Sponsor maillerine eklenen sunumlar</h3>
      <div className="s" style={{ marginBottom: 6 }}>Birimin ilk mailine kendiliğinden eklenir, hatırlatmada yeniden gitmez. PDF, en çok 5 MB.</div>
      {BIRIMLER.map((b) => <Satir key={b} b={b} />)}
    </div>
  )
}
