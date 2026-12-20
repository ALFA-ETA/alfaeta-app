// Taahhütname dijital imzalama bileşeni (Kurallar kanalı altında)
import { useEffect, useRef, useState } from 'react'
import { aktifSezon, birim, KURALLAR, mezunMu } from './data/demo'
import { useS } from './store'
import { blobIndir, taahhutnameBaytOku, taahhutnameListele, taahhutnameYukleVeKaydet, type TaahhutnameKayit } from './taahhutnameDepo'
import { sezonSenesiStr, taahhutnameDosyaAdi, taahhutnamePdfUret } from './taahhutnamePdf'
import { boyutYaz, I, Rozet } from './ui'

export default function TaahhutnameImza() {
  const s = useS()
  const { ben, veri, kaptan } = s
  const sezon = aktifSezon(veri)
  const kurallar = veri.kurallar ?? KURALLAR

  const [mevcut, setMevcut] = useState<TaahhutnameKayit | null>(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const [tamAd, setTamAd] = useState(ben?.ad ?? '')
  const [ogrenciNo, setOgrenciNo] = useState('')
  const [kabul, setKabul] = useState(false)
  const [imzaVar, setImzaVar] = useState(false)
  const [gonderiyor, setGonderiyor] = useState(false)
  const [indiriyor, setIndiriyor] = useState(false)

  const cvRef = useRef<HTMLCanvasElement>(null)
  const ciziyor = useRef(false)
  const sonNokta = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    let iptal = false
    if (!ben?.id) { setYukleniyor(false); return }
    void taahhutnameListele(sezon.id)
      .then((liste) => {
        if (iptal) return
        const benim = liste.find((x) => x.uye_id === ben.id) ?? null
        setMevcut(benim)
        setYukleniyor(false)
      })
      .catch(() => { if (!iptal) setYukleniyor(false) })
    return () => { iptal = true }
  }, [ben?.id, sezon.id])

  useEffect(() => {
    const cv = cvRef.current
    if (!cv || mevcut) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const rect = cv.getBoundingClientRect()
    const w = Math.max(300, Math.round(rect.width || 560))
    const h = 150
    cv.width = w * dpr
    cv.height = h * dpr
    const ctx = cv.getContext('2d')
    if (ctx) {
      ctx.scale(dpr, dpr)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 2.4
      ctx.strokeStyle = '#111827'
    }
  }, [mevcut, yukleniyor])

  const koordinat = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const basla = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    ciziyor.current = true
    const p = koordinat(e)
    sonNokta.current = p
    const ctx = cvRef.current?.getContext('2d')
    if (ctx) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2)
      ctx.fillStyle = '#111827'
      ctx.fill()
    }
    setImzaVar(true)
  }

  const hareket = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!ciziyor.current || !sonNokta.current) return
    const ctx = cvRef.current?.getContext('2d')
    if (!ctx) return
    const p = koordinat(e)
    ctx.beginPath()
    ctx.moveTo(sonNokta.current.x, sonNokta.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    sonNokta.current = p
  }

  const bitir = () => {
    ciziyor.current = false
    sonNokta.current = null
  }

  const temizle = () => {
    const cv = cvRef.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    ctx?.clearRect(0, 0, cv.width, cv.height)
    setImzaVar(false)
  }

  const imzala = async () => {
    if (!ben || !cvRef.current) return
    const ad = tamAd.trim()
    if (ad.split(/\s+/).length < 2) return s.tost('Lütfen tam adını ve soyadını yaz')
    if (!imzaVar) return s.tost('Lütfen imza alanına imzanı çiz')
    if (!kabul) return s.tost('Onay kutusunu işaretlemelisin')

    setGonderiyor(true)
    try {
      const imzaTarihi = new Date().toISOString()
      const okulBilgi = ben.okul ? [ben.okul.fakulte, ben.okul.bolum].filter(Boolean).join(' / ') : undefined
      const imzaDataUrl = cvRef.current.toDataURL('image/png')
      const pdf = await taahhutnamePdfUret({
        tamAd: ad,
        birimAd: birim(ben.birim).ad,
        okulBilgi,
        ogrenciNo: ogrenciNo.trim() || undefined,
        sezonId: sezon.id,
        kurallar,
        imzaDataUrl,
        imzaTarihiIso: imzaTarihi,
      })

      const kayit = await taahhutnameYukleVeKaydet({
        sezon: sezon.id,
        uyeId: ben.id,
        tamAd: ad,
        dosyaAdi: pdf.dosyaAdi,
        blob: pdf.blob,
        belgeHash: pdf.belgeHash,
        imzaTarihi,
        birim: ben.birim,
        okul: okulBilgi,
        ogrenciNo: ogrenciNo.trim() || undefined,
        boyut: boyutYaz(pdf.boyutBayt),
      })

      setMevcut(kayit)
      if (!veri.kurallarOkuyan.includes(ben.id)) {
        s.guncelle((v) => ({ ...v, kurallarOkuyan: [...v.kurallarOkuyan, ben.id] }))
      }
      s.kaydet('kural', `${sezonSenesiStr(sezon.id)} taahhütnamesini imzaladı`, kayit.dosya_adi)
      s.tost('Taahhütname imzalandı ve sezon arşivine kaydedildi')
    } catch (e) {
      s.tost(`İmzalama başarısız: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setGonderiyor(false)
    }
  }

  const kendiPdfIndir = async () => {
    if (!mevcut) return
    setIndiriyor(true)
    try {
      const bayt = await taahhutnameBaytOku(mevcut.ref)
      blobIndir(new Blob([bayt as unknown as BlobPart], { type: 'application/pdf' }), mevcut.dosya_adi)
    } catch (e) {
      s.tost(`İndirilemedi: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setIndiriyor(false)
    }
  }

  const aktifUyeSay = veri.uyeler.filter((u) => !mezunMu(u)).length
  const onizlemeAd = taahhutnameDosyaAdi(tamAd || ben?.ad || 'Ad_Soyad', sezon.id)

  if (yukleniyor) {
    return <div className="blok etk" style={{ marginTop: 14 }}>Taahhütname durumu kontrol ediliyor…</div>
  }

  if (mevcut) {
    return (
      <div className="blok" style={{ marginTop: 16, borderLeft: '3px solid #2E9E5B' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Rozet c="#2E9E5B" style={{ fontSize: 13, padding: '6px 12px' }}>
            <I n="circle-check" s={14} /> {sezonSenesiStr(sezon.id)} Taahhütnamesi İmzalandı
          </Rozet>
          <span className="etk">
            {new Date(mevcut.imza_tarihi).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="etk" style={{ marginLeft: 'auto' }}>Doğrulama: {mevcut.belge_hash.slice(0, 12)}</span>
        </div>
        <div className="etk" style={{ marginTop: 8, fontSize: 12.5 }}>
          Belge: <b>{mevcut.dosya_adi}</b> · Sezon arşivinde kaptanların erişebildiği korumalı alanda saklanır.
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn ince kucuk" disabled={indiriyor} onClick={() => void kendiPdfIndir()}>
            <I n="download" s={13} /> {indiriyor ? 'İndiriliyor…' : 'İmzalı PDF\'imi indir'}
          </button>
          {kaptan && (
            <>
              <span className="etk">{veri.kurallarOkuyan.length} / {aktifUyeSay} üye onayladı</span>
              <button
                type="button"
                className="btn ince kucuk sag"
                onClick={() => s.git({ sayfa: 'arsiv', sekme: 'taahhutname' })}
              >
                <I n="lock" s={12} /> İmzalı taahhütnameleri gör (Kaptan)
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="blok" style={{ marginTop: 16, borderLeft: '3px solid var(--ton)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <b style={{ fontSize: 15 }}>{sezonSenesiStr(sezon.id)} Sezonu Taahhütname İmzalama</b>
        {kaptan && <span className="etk sag">{veri.kurallarOkuyan.length} / {aktifUyeSay} üye onayladı</span>}
      </div>
      <p className="etk" style={{ marginTop: 0, marginBottom: 12, lineHeight: 1.5 }}>
        İmzalanan taahhütname PDF olarak oluşturulur, zaman damgası ve SHA-256 doğrulama koduyla sezon arşivinde yalnızca kaptanların görebildiği korumalı klasörde saklanır.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 180px', gap: 10, marginBottom: 12 }}>
        <div>
          <div className="etk" style={{ marginBottom: 4 }}>Tam Ad Soyad</div>
          <input className="alan" value={tamAd} onChange={(e) => setTamAd(e.target.value)} placeholder="Ad Soyad" />
        </div>
        <div>
          <div className="etk" style={{ marginBottom: 4 }}>Öğrenci No (isteğe bağlı)</div>
          <input className="alan" value={ogrenciNo} onChange={(e) => setOgrenciNo(e.target.value)} placeholder="ör. 210104..." />
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <span className="etk">İmza alanı (fare veya dokunmatik ile imzanı çiz)</span>
          <button type="button" className="etk giris-link" onClick={temizle}>Temizle</button>
        </div>
        <div style={{ background: '#FFFFFF', borderRadius: 10, border: '1px solid var(--cizgi)', overflow: 'hidden', touchAction: 'none' }}>
          <canvas
            ref={cvRef}
            style={{ width: '100%', height: 150, display: 'block', cursor: 'crosshair' }}
            onPointerDown={basla}
            onPointerMove={hareket}
            onPointerUp={bitir}
            onPointerCancel={bitir}
          />
        </div>
        <div className="etk" style={{ fontSize: 11.5, marginTop: 4 }}>
          Oluşacak dosya adı: <b>{onizlemeAd}</b>
        </div>
      </div>

      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 14, cursor: 'pointer', fontSize: 13.5, lineHeight: 1.45 }}>
        <input type="checkbox" checked={kabul} onChange={(e) => setKabul(e.target.checked)} style={{ marginTop: 3 }} />
        <span>Yukarıdaki {sezonSenesiStr(sezon.id)} sezonu GTÜ Alfa Eta Elektrikli Araç Takımı kurallarını ve taahhütname maddelerini okudum, anladım ve kabul ediyorum.</span>
      </label>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn"
          disabled={gonderiyor || !kabul || !imzaVar || !tamAd.trim()}
          onClick={() => void imzala()}
        >
          <I n="check" s={15} /> {gonderiyor ? 'PDF oluşturuluyor…' : 'İmzala ve Taahhütnameyi Onayla'}
        </button>
        {kaptan && (
          <button
            type="button"
            className="btn ince kucuk sag"
            onClick={() => (s.ana ? s.katmanAc('sezon-ayar:kurallar') : s.git({ sayfa: 'kaptan', sekme: 'kurallar' }))}
          >
            <I n="pencil" s={12} /> Maddeleri düzenle
          </button>
        )}
      </div>
    </div>
  )
}
