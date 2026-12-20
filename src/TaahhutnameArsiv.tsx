// Sadece kaptanların görebildiği sezonluk imzalı Taahhütnameler arşivi (tümünü seç + tekli/ZIP toplu indirme)
import { useEffect, useState } from 'react'
import { aktifSezon, mezunMu, type BirimId } from './data/demo'
import { dosyaUrl } from './depo'
import { useS } from './store'
import { blobIndir, taahhutnameBaytOku, taahhutnameListele, type TaahhutnameKayit } from './taahhutnameDepo'
import { sezonSenesiStr, zipOlustur } from './taahhutnamePdf'
import { BirimRozet, I, Rozet } from './ui'

export default function TaahhutnameArsiv({ sezonId, sezonAd }: { sezonId: string; sezonAd: string }) {
  const s = useS()
  const { veri, kaptan } = s
  const [liste, setListe] = useState<TaahhutnameKayit[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [ara, setAra] = useState('')
  const [secili, setSecili] = useState<string[]>([])
  const [indiriyor, setIndiriyor] = useState(false)

  useEffect(() => {
    let iptal = false
    setYukleniyor(true)
    setSecili([])
    void taahhutnameListele(sezonId)
      .then((d) => {
        if (iptal) return
        setListe(d)
        setHata(null)
        setYukleniyor(false)
      })
      .catch((e) => {
        if (iptal) return
        setHata(e instanceof Error ? e.message : String(e))
        setYukleniyor(false)
      })
    return () => { iptal = true }
  }, [sezonId])

  if (!kaptan) {
    return (
      <div className="blok etk" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <I n="lock" s={15} /> İmzalı taahhütnameler yalnızca kaptanların erişimine açıktır.
      </div>
    )
  }

  const q = ara.trim().toLocaleLowerCase('tr')
  const gosterilen = liste.filter((x) => !q || x.tam_ad.toLocaleLowerCase('tr').includes(q) || x.dosya_adi.toLocaleLowerCase('tr').includes(q))
  const hepsiSecili = gosterilen.length > 0 && gosterilen.every((x) => secili.includes(x.id))

  const tumunuDegis = () => {
    if (hepsiSecili) {
      setSecili((eski) => eski.filter((id) => !gosterilen.some((x) => x.id === id)))
    } else {
      setSecili((eski) => [...new Set([...eski, ...gosterilen.map((x) => x.id)])])
    }
  }

  const tekDegis = (id: string) => {
    setSecili((eski) => (eski.includes(id) ? eski.filter((x) => x !== id) : [...eski, id]))
  }

  const tekIndir = async (k: TaahhutnameKayit) => {
    setIndiriyor(true)
    try {
      const bayt = await taahhutnameBaytOku(k.ref)
      blobIndir(new Blob([bayt as unknown as BlobPart], { type: 'application/pdf' }), k.dosya_adi)
    } catch (e) {
      s.tost(`İndirilemedi: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setIndiriyor(false)
    }
  }

  const tekAc = async (k: TaahhutnameKayit) => {
    const url = await dosyaUrl(k.ref)
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
    else s.tost('PDF bağlantısı açılamadı')
  }

  const secilenleriIndir = async () => {
    const hedefler = liste.filter((x) => secili.includes(x.id))
    if (!hedefler.length) return
    if (hedefler.length === 1) {
      await tekIndir(hedefler[0])
      return
    }
    setIndiriyor(true)
    try {
      const dosyalar: { ad: string; veri: Uint8Array }[] = []
      for (const h of hedefler) {
        const bayt = await taahhutnameBaytOku(h.ref)
        dosyalar.push({ ad: h.dosya_adi, veri: bayt })
      }
      const zip = zipOlustur(dosyalar)
      blobIndir(zip, `AlfaETA_Taahütnameler_${sezonSenesiStr(sezonId)}.zip`)
      s.tost(`${dosyalar.length} taahhütname ZIP olarak indirildi`)
    } catch (e) {
      s.tost(`Toplu indirme hatası: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setIndiriyor(false)
    }
  }

  const aktifMi = aktifSezon(veri).id === sezonId
  const imzalamayanlar = aktifMi
    ? veri.uyeler.filter((u) => !mezunMu(u) && !liste.some((x) => x.uye_id === u.id))
    : []

  return (
    <div>
      <div className="blok" style={{ marginBottom: 12, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <Rozet c="#E0313B"><I n="lock" s={11} /> Sadece Kaptanlar</Rozet>
        <b>{sezonAd} İmzalı Taahhütnameler</b>
        <span className="etk">{liste.length} belge</span>
        {aktifMi && imzalamayanlar.length > 0 && (
          <Rozet c="#E0782E">{imzalamayanlar.length} üye henüz imzalamadı</Rozet>
        )}
      </div>

      <div className="blok" style={{ marginBottom: 12, padding: '10px 14px', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13.5, fontWeight: 500 }}>
          <input type="checkbox" checked={hepsiSecili} disabled={gosterilen.length === 0} onChange={tumunuDegis} />
          <span>Tümünü seç</span>
        </label>
        {secili.length > 0 && (
          <span className="etk">{secili.length} seçili</span>
        )}
        <div className="yazma" style={{ padding: '2px 10px', width: 220, marginLeft: 'auto' }}>
          <I n="search" s={13} c="var(--soluk)" />
          <input placeholder="İsim veya dosya ara" value={ara} onChange={(e) => setAra(e.target.value)} />
        </div>
        <button
          type="button"
          className="btn kucuk"
          disabled={secili.length === 0 || indiriyor}
          onClick={() => void secilenleriIndir()}
        >
          <I n="download" s={13} /> {indiriyor ? 'Hazırlanıyor…' : secili.length > 1 ? `Seçilenleri indir (${secili.length} · ZIP)` : 'Seçileni indir'}
        </button>
      </div>

      {yukleniyor && <div className="blok etk">Taahhütnameler yükleniyor…</div>}
      {hata && <div className="blok" style={{ color: '#D93838' }}>{hata}</div>}
      {!yukleniyor && !hata && gosterilen.length === 0 && (
        <div className="blok bos">Bu sezon için henüz imzalanmış taahhütname yok.</div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {gosterilen.map((k) => {
          const isaretli = secili.includes(k.id)
          const bId = k.veri?.birim as BirimId | undefined
          return (
            <div
              key={k.id}
              className="blok"
              style={{
                padding: '10px 14px',
                display: 'flex',
                gap: 12,
                alignItems: 'center',
                flexWrap: 'wrap',
                borderColor: isaretli ? 'var(--ton)' : undefined,
              }}
            >
              <input type="checkbox" checked={isaretli} onChange={() => tekDegis(k.id)} aria-label={`${k.tam_ad} seç`} />
              <div style={{ flex: 1, minWidth: 240 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 3 }}>
                  <b style={{ fontSize: 14 }}>{k.tam_ad}</b>
                  {bId && <BirimRozet b={bId} />}
                  <span className="etk" style={{ fontSize: 12 }}>
                    {new Date(k.imza_tarihi).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="etk" style={{ fontSize: 12 }}>
                  <I n="file-text" s={12} c="#D93838" /> {k.dosya_adi}
                  {k.veri?.boyut ? ` · ${k.veri.boyut}` : ''}
                  {` · SHA-256: ${k.belge_hash.slice(0, 12)}`}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn ince kucuk" onClick={() => void tekAc(k)}>
                  <I n="eye" s={13} /> Aç
                </button>
                <button type="button" className="btn ince kucuk" disabled={indiriyor} onClick={() => void tekIndir(k)}>
                  <I n="download" s={13} /> İndir
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {aktifMi && imzalamayanlar.length > 0 && (
        <div className="blok" style={{ marginTop: 14 }}>
          <div className="etk" style={{ fontWeight: 600, marginBottom: 6 }}>Henüz imzalamayan aktif üyeler ({imzalamayanlar.length})</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {imzalamayanlar.map((u) => <Rozet key={u.id} c="#6B7280">{u.ad}</Rozet>)}
          </div>
        </div>
      )}
    </div>
  )
}
