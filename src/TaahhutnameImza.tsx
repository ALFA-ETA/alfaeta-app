// Taahhütname dijital imzalama bileşeni (Kurallar kanalı altında)
// Kaptanlar her sezonun resmi PDF şablonunu yükler; üyeler PDF'i okuyup doğrudan son sayfadaki ÜYE BİLGİLERİ alanına imzasını atar.
import { useEffect, useRef, useState } from 'react'
import { aktifSezon, aktifSezonGuncelle, birim, bugunStr, KURALLAR, mezunMu } from './data/demo'
import { dosyaUrl, dosyaYukle } from './depo'
import { useS } from './store'
import { AydinlatmaMetni } from './gizlilik'
import TaahhutnameAdimlar, { guncelRiza, RIZALAR, TaahhutnameMetniGoster } from './TaahhutnameAdimlar'
import { acikMetin, kopyaGonder, metinleriOku, taahhutnameBaytOku, taahhutnameListele, taahhutnameYukleVeKaydet, type TaahhutnameKayit, type TaahhutnameMetin } from './taahhutnameDepo'
import { sablondanTaahhutnamePdfUret, sezonSenesiStr, taahhutnameDosyaAdi, taahhutnamePdfUret } from './taahhutnamePdf'
import { boyutYaz, I, Pencere, Rozet } from './ui'
import { dosyaIndir } from './xlsx'

const VARSAYILAN_KONUM = { adX: 0.21, adY: 0.815, imzaX: 0.13, imzaY: 0.835 }

export default function TaahhutnameImza() {
  const s = useS()
  const { ben, veri, kaptan } = s
  const sezon = aktifSezon(veri)
  const sablon = sezon.taahhutnameSablon
  const kurallar = veri.kurallar ?? KURALLAR

  const [mevcut, setMevcut] = useState<TaahhutnameKayit | null>(null)
  const [metinler, setMetinler] = useState<TaahhutnameMetin[]>([])   // açık metin varsa üç adımlı imza kullanılır
  const [oku, setOku] = useState<'taahhutname' | 'aydinlatma' | null>(null)
  const [kopya, setKopya] = useState(false)
  const [yukleniyor, setYukleniyor] = useState(true)
  const [sablonYukleniyor, setSablonYukleniyor] = useState(false)
  const [sablonSayfalar, setSablonSayfalar] = useState<string[]>([])
  const [sablonBayt, setSablonBayt] = useState<Uint8Array | null>(null)
  const [sablonOkunuyor, setSablonOkunuyor] = useState(false)
  const [sablonHata, setSablonHata] = useState(false)
  const [listeHata, setListeHata] = useState(false)
  const [deneme, setDeneme] = useState(0)   // "Tekrar dene" ile iki okuma da yinelenir

  const [tamAd, setTamAd] = useState(ben?.ad ?? '')
  const [ogrenciNo, setOgrenciNo] = useState('')
  const [kabul, setKabul] = useState(false)
  const [imzaVar, setImzaVar] = useState(false)
  const [imzaOnizleme, setImzaOnizleme] = useState<string>('')
  const [konum, setKonum] = useState(VARSAYILAN_KONUM)
  const [gonderiyor, setGonderiyor] = useState(false)
  const [indiriyor, setIndiriyor] = useState(false)

  const cvRef = useRef<HTMLCanvasElement>(null)
  const sablonInputRef = useRef<HTMLInputElement>(null)
  const ciziyor = useRef(false)
  const sonNokta = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    let iptal = false
    if (!ben?.id) { setYukleniyor(false); return }
    setYukleniyor(true); setListeHata(false)
    void Promise.all([taahhutnameListele(sezon.id), metinleriOku()])
      .then(([liste, m]) => {
        if (iptal) return
        setMetinler(m)
        setMevcut(liste.find((x) => x.uye_id === ben.id) ?? null)
        setYukleniyor(false)
      })
      .catch(() => { if (!iptal) { setListeHata(true); setYukleniyor(false) } })
    return () => { iptal = true }
  }, [ben?.id, sezon.id, deneme])

  // Sezonun resmi PDF şablonu yüklüyse sayfalarını uygulama içinde önizlemek üzere render et
  useEffect(() => {
    let iptal = false
    let yukleme: { destroy: () => Promise<void> } | null = null
    setSablonHata(false); setSablonSayfalar([]); setSablonBayt(null)
    if (!sablon?.ref) {
      setSablonOkunuyor(false)
      return
    }
    setSablonOkunuyor(true)
    void (async () => {
      try {
        const url = await dosyaUrl(sablon.ref)
        if (iptal) return
        if (!url) throw new Error('adres alınamadı')
        const r = await fetch(url)
        if (iptal) return
        if (!r.ok) throw new Error(String(r.status))
        const bayt = new Uint8Array(await r.arrayBuffer())
        if (iptal) return

        const [pdfjsLib, workerMod] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ])
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default
        const gorev = pdfjsLib.getDocument({ data: bayt.slice() })
        yukleme = gorev
        const doc = await gorev.promise
        const goruntuler: string[] = []
        for (let i = 1; i <= doc.numPages && !iptal; i++) {
          const sf = await doc.getPage(i)
          const vp = sf.getViewport({ scale: 1.35 })
          const c = document.createElement('canvas')
          c.width = Math.round(vp.width)
          c.height = Math.round(vp.height)
          const ctx = c.getContext('2d')!
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, c.width, c.height)
          await sf.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise
          goruntuler.push(c.toDataURL('image/jpeg', 0.85))
        }
        // Şablon ancak üye bütün sayfalarını görebiliyorsa imzaya açılır
        if (!iptal) { setSablonSayfalar(goruntuler); setSablonBayt(bayt) }
      } catch {
        if (!iptal) setSablonHata(true)
      } finally {
        void yukleme?.destroy()
        if (!iptal) setSablonOkunuyor(false)
      }
    })()
    return () => { iptal = true }
  }, [sablon?.ref, deneme])

  const imzalayabilir = !mevcut || mevcut.durum === 'reddedildi'
  const metin = acikMetin(metinler)
  const imzalanan = metinler.find((x) => x.surum === mevcut?.veri?.metinSurum)

  useEffect(() => {
    const cv = cvRef.current
    if (!cv || !imzalayabilir) return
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
    setImzaVar(false); setImzaOnizleme('')   // boyut atanınca çizim silinir
  }, [imzalayabilir, yukleniyor, listeHata])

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
    if (!ciziyor.current) return
    ciziyor.current = false
    sonNokta.current = null
    if (cvRef.current) setImzaOnizleme(cvRef.current.toDataURL('image/png'))
  }

  const temizle = () => {
    const cv = cvRef.current
    if (!cv) return
    cv.getContext('2d')?.clearRect(0, 0, cv.width, cv.height)
    setImzaVar(false)
    setImzaOnizleme('')
  }

  const sablonYukle = async (f?: File) => {
    if (!f) return
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') {
      return s.tost('Lütfen PDF dosyası seç')
    }
    setSablonYukleniyor(true)
    try {
      const ref = await dosyaYukle(f, f.name, `taahhutname-sablon/${sezon.id}`)
      s.guncelle((v) => ({
        ...v,
        sezonlar: aktifSezonGuncelle(v.sezonlar, (z) => ({
          ...z,
          taahhutnameSablon: { ad: f.name, ref, yukleyen: ben?.ad, tarih: bugunStr() },
        })),
      }))
      s.kaydet('kural', `${sezonSenesiStr(sezon.id)} taahhütname PDF şablonunu yükledi`, f.name)
      s.tost('Sezon taahhütname PDF şablonu yüklendi')
    } catch (e) {
      s.tost(`Şablon yüklenemedi: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setSablonYukleniyor(false)
    }
  }

  const imzala = async () => {
    if (!ben || !cvRef.current) return
    const ad = tamAd.trim()
    if (ad.split(/\s+/).length < 2) return s.tost('Lütfen tam adını ve soyadını yaz')
    if (!imzaVar) return s.tost('Lütfen imza alanına imzanı çiz')
    if (!kabul) return s.tost('Onay kutusunu işaretlemelisin')
    // Resmî şablon varken okunamadıysa yerine genel metin imzalatılmaz
    if (sablon && !sablonBayt) return s.tost(sablonHata ? 'Taahhütname belgesi yüklenemedi. Tekrar dene.' : 'Belge yükleniyor, birkaç saniye bekle')

    setGonderiyor(true)
    try {
      const imzaTarihi = new Date().toISOString()
      const okulBilgi = ben.okul ? [ben.okul.fakulte, ben.okul.bolum].filter(Boolean).join(' / ') : undefined
      const imzaDataUrl = cvRef.current.toDataURL('image/png')

      const pdf = sablonBayt
        ? await sablondanTaahhutnamePdfUret({
          sablonBayt,
          tamAd: ad,
          sezonId: sezon.id,
          imzaDataUrl,
          imzaTarihiIso: imzaTarihi,
          konum,
        })
        : await taahhutnamePdfUret({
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
        yenidenMi: mevcut?.durum === 'reddedildi',
      })

      setMevcut(kayit)
      s.kaydet('kural', `${sezonSenesiStr(sezon.id)} taahhütnamesini kaptan onayına gönderdi`, kayit.dosya_adi)
      s.tost('Taahhütname kaptan onayına gönderildi')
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
      await dosyaIndir(mevcut.dosya_adi, new Blob([bayt as unknown as BlobPart], { type: 'application/pdf' }))
    } catch (e) {
      s.tost(`İndirilemedi: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setIndiriyor(false)
    }
  }

  const kopyaYolla = async () => {
    setKopya(true)
    try { setMevcut(await kopyaGonder()); s.tost('Kopya mailine gönderildi') } catch (e) { s.tost(e instanceof Error ? e.message : String(e)) } finally { setKopya(false) }
  }
  // Üç adımlı imzadan sonra: metinler her zaman yeniden okunabilir, izinler Ayarlar'dan değişir
  const ucBilgi = mevcut?.veri?.metinSurum && ben && (
    <div className="etk" style={{ marginTop: 10, fontSize: 12.5, lineHeight: 1.6 }}>
      <div>{mevcut.veri.mail?.zaman ? <span>İmzalı kopyan mailine gönderildi.</span> : <><span>İmzalı kopyan mailine gönderilemedi.</span> <button type="button" className="giris-link" disabled={kopya} onClick={() => void kopyaYolla()}>Yeniden gönder</button></>}</div>
      <div><span>İzinlerin:</span> {RIZALAR.map((r) => <span key={r.k} style={{ marginRight: 10 }}><span>{r.kisa}</span>: <span>{guncelRiza(ben)[r.k] ? 'İzin verdi' : 'İzin vermedi'}</span></span>)} <span>(Ayarlar › Web &amp; Bağlantılar bölümünden değiştirebilirsin)</span></div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {imzalanan && <button type="button" className="giris-link" onClick={() => setOku('taahhutname')}>Taahhütnameyi oku</button>}
        <button type="button" className="giris-link" onClick={() => setOku('aydinlatma')}>Aydınlatma metnini oku</button>
      </div>
    </div>
  )

  const aktifUyeler = veri.uyeler.filter((u) => !mezunMu(u) && !u.ayrildi)
  const aktifUyeSay = aktifUyeler.length
  const imzalayanSay = aktifUyeler.filter((u) => veri.kurallarOkuyan.includes(u.id)).length
  const onizlemeAd = taahhutnameDosyaAdi(tamAd || ben?.ad || 'Ad_Soyad', sezon.id)

  return (
    <div>
      {/* Kaptanlar için sezonluk resmi PDF şablonu yükleme çubuğu */}
      {kaptan && !yukleniyor && !metin && (
        <div className="blok" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Rozet c="#E0313B"><I n="lock" s={11} /> Kaptan</Rozet>
          <div style={{ flex: 1, minWidth: 200 }}>
            <b style={{ fontSize: 13.5 }}>{sezonSenesiStr(sezon.id)} Resmi Taahhütname PDF Şablonu</b>
            <div className="etk" style={{ fontSize: 12 }}>
              {sablon
                ? `Yüklü: ${sablon.ad}${sablon.tarih ? ` · ${sablon.tarih}` : ''}`
                : 'Henüz PDF şablonu yüklenmedi. Kaptan & kulüp başkanı imzalı boş PDF\'i buraya yükleyebilirsin.'}
            </div>
          </div>
          <input
            ref={sablonInputRef}
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={(e) => { void sablonYukle(e.target.files?.[0]); e.target.value = '' }}
          />
          <button
            type="button"
            className="btn ince kucuk"
            disabled={sablonYukleniyor}
            onClick={() => sablonInputRef.current?.click()}
          >
            <I n="upload" s={13} /> {sablonYukleniyor ? 'Yükleniyor…' : sablon ? 'PDF şablonunu değiştir' : 'Sezon PDF\'ini yükle'}
          </button>
          <button
            type="button"
            className="btn ince kucuk"
            onClick={() => s.git({ sayfa: 'arsiv', sekme: 'taahhutname' })}
          >
            <I n="file-check" s={13} /> İmzalananlar ({imzalayanSay}/{aktifUyeSay})
          </button>
        </div>
      )}

      {/* Resmi PDF şablonu yüklüyse tüm sayfaları göster */}
      {sablon && !yukleniyor && !metin && (
        <div className="blok" style={{ marginBottom: 14, padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <I n="file-text" s={15} c="#D93838" />
            <b style={{ fontSize: 14 }}>{sablon.ad}</b>
            <span className="etk" style={{ marginLeft: 'auto' }}>
              {sablonOkunuyor ? 'PDF sayfaları hazırlanıyor…' : `${sablonSayfalar.length} sayfa`}
            </span>
          </div>
          {sablonOkunuyor && <div className="etk" style={{ padding: 20, textAlign: 'center' }}>Belge yükleniyor…</div>}
          {sablonHata && !sablonOkunuyor && (
            <div className="etk" style={{ padding: 20, textAlign: 'center' }}>
              Belge yüklenemedi, bu yüzden şu an imzalanamaz. <button type="button" className="giris-link" onClick={() => setDeneme((n) => n + 1)}>Tekrar dene</button>
            </div>
          )}
          {!sablonOkunuyor && sablonSayfalar.length > 0 && (
            <div style={{ maxHeight: 560, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--panel2)', padding: 12, borderRadius: 10 }}>
              {sablonSayfalar.map((src, idx) => {
                const sonSayfa = idx === sablonSayfalar.length - 1
                return (
                  <div
                    key={idx}
                    style={{ position: 'relative', background: '#fff', borderRadius: 6, overflow: 'hidden', boxShadow: '0 2px 10px rgba(0,0,0,.22)', cursor: sonSayfa && imzalayabilir ? 'crosshair' : undefined }}
                    title={sonSayfa && imzalayabilir ? 'İmza konumunu ince ayarlamak için tıklayabilirsin' : undefined}
                    onClick={(e) => {
                      if (!sonSayfa || !imzalayabilir) return
                      const r = e.currentTarget.getBoundingClientRect()
                      const x = Math.max(0.05, Math.min(0.75, (e.clientX - r.left) / r.width))
                      const y = Math.max(0.1, Math.min(0.92, (e.clientY - r.top) / r.height))
                      setKonum({ adX: Math.min(0.75, x + 0.08), adY: Math.max(0.08, y - 0.02), imzaX: x, imzaY: y })
                    }}
                  >
                    <img src={src} alt={`Sayfa ${idx + 1}`} style={{ width: '100%', display: 'block' }} />
                    {sonSayfa && imzalayabilir && (tamAd.trim() || imzaOnizleme) && (
                      <>
                        {tamAd.trim() && (
                          <div style={{
                            position: 'absolute',
                            left: `${konum.adX * 100}%`,
                            top: `${(konum.adY - 0.015) * 100}%`,
                            color: '#111827',
                            fontSize: 12,
                            fontWeight: 600,
                            pointerEvents: 'none',
                            whiteSpace: 'nowrap',
                          }}>
                            {tamAd.trim()}
                          </div>
                        )}
                        {imzaOnizleme && (
                          <img
                            src={imzaOnizleme}
                            alt="İmza önizleme"
                            style={{
                              position: 'absolute',
                              left: `${konum.imzaX * 100}%`,
                              top: `${konum.imzaY * 100}%`,
                              width: '23%',
                              maxHeight: '6.5%',
                              objectFit: 'contain',
                              pointerEvents: 'none',
                            }}
                          />
                        )}
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )}
          {!sablonOkunuyor && sablonSayfalar.length > 0 && imzalayabilir && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
              <span className="etk" style={{ fontSize: 12 }}>İmza otomatik olarak son sayfadaki ÜYE BİLGİLERİ alanına yerleştirilir (istersen son sayfada istediğin yere tıklayıp kaydırabilirsin).</span>
              <button type="button" className="etk giris-link" onClick={() => setKonum(VARSAYILAN_KONUM)}>Varsayılan konum</button>
            </div>
          )}
        </div>
      )}

      {/* İmza durumu veya imza kutusu */}
      {yukleniyor ? (
        <div className="blok etk">Taahhütname durumu kontrol ediliyor…</div>
      ) : listeHata ? (
        <div className="blok etk">Taahhütname durumun okunamadı. <button type="button" className="giris-link" onClick={() => setDeneme((n) => n + 1)}>Tekrar dene</button></div>
      ) : mevcut && mevcut.durum === 'onayli' ? (
        <div className="blok" style={{ borderLeft: '3px solid #2E9E5B' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Rozet c="#2E9E5B" style={{ fontSize: 13, padding: '6px 12px' }}>
              <I n="circle-check" s={14} /> {sezonSenesiStr(sezon.id)} Taahhütnamesi Onaylandı ve Kilitlendi
            </Rozet>
            <span className="etk">
              {mevcut.onaylayan ? `Onaylayan: ${mevcut.onaylayan} · ` : ''}
              {new Date(mevcut.onay_tarihi ?? mevcut.imza_tarihi).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="etk" style={{ marginLeft: 'auto' }}>Doğrulama: {mevcut.belge_hash.slice(0, 12)}</span>
          </div>
          <div className="etk" style={{ marginTop: 8, fontSize: 12.5 }}>
            Belge: <b>{mevcut.dosya_adi}</b> · Sezon arşivinde kaptanların erişebildiği korumalı alanda kilitli olarak saklanır.
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn ince kucuk" disabled={indiriyor} onClick={() => void kendiPdfIndir()}>
              <I n="download" s={13} /> {indiriyor ? 'İndiriliyor…' : 'İmzalı PDF\'imi indir'}
            </button>
          </div>
          {ucBilgi}
        </div>
      ) : mevcut && mevcut.durum === 'bekliyor' ? (
        <div className="blok" style={{ borderLeft: '3px solid #E0782E' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Rozet c="#E0782E" style={{ fontSize: 13, padding: '6px 12px' }}>
              <I n="clock-send" s={14} /> Kaptan Onayı Bekliyor
            </Rozet>
            <span className="etk">
              Gönderildi: {new Date(mevcut.imza_tarihi).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <div className="etk" style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.5 }}>
            Belge: <b>{mevcut.dosya_adi}</b> · Kaptan kontrol edip onayladığında belge kilitlenip sezon arşivine düşecek. Yanlış imzaladıysan kaptandan geri göndermesini isteyebilirsin.
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn ince kucuk" disabled={indiriyor} onClick={() => void kendiPdfIndir()}>
              <I n="download" s={13} /> {indiriyor ? 'İndiriliyor…' : 'Gönderdiğim PDF\'i gör'}
            </button>
          </div>
          {ucBilgi}
        </div>
      ) : metin ? (
        <>
          {mevcut?.durum === 'reddedildi' && (
            <div className="blok" style={{ marginBottom: 12 }}>
              <b>Kaptan taahhütnameni yeniden imzalaman için geri gönderdi.</b>
              {mevcut.red_notu && <div className="etk" style={{ marginTop: 4 }} translate="no">{mevcut.red_notu}</div>}
            </div>
          )}
          <TaahhutnameAdimlar key={metin.surum} metin={metin} bitti={setMevcut} />
        </>
      ) : (
        <div className="blok" style={{ borderLeft: '3px solid var(--ton)' }}>
          {mevcut?.durum === 'reddedildi' && (
            <div className="blok" style={{ marginBottom: 12, padding: '9px 12px', borderLeft: '3px solid #D93838', background: 'color-mix(in srgb, #D93838 8%, var(--panel2))' }}>
              <div style={{ fontWeight: 600, fontSize: 13, color: '#D93838', marginBottom: 2 }}>
                <I n="alert" s={13} /> Taahhütname yeniden imzalaman için geri gönderildi
              </div>
              {mevcut.red_notu && <div className="etk" style={{ fontSize: 12.5 }}>{mevcut.red_notu}</div>}
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <b style={{ fontSize: 15 }}>{sezonSenesiStr(sezon.id)} Sezonu Taahhütname İmzalama</b>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: sablon ? '1fr' : '1fr 180px', gap: 10, marginBottom: 12 }}>
            <div>
              <div className="etk" style={{ marginBottom: 4 }}>Adı Soyadı (belgeye yazılacak tam adın)</div>
              <input className="alan" value={tamAd} onChange={(e) => setTamAd(e.target.value)} placeholder="Ad Soyad" />
            </div>
            {!sablon && (
              <div>
                <div className="etk" style={{ marginBottom: 4 }}>Öğrenci No (isteğe bağlı)</div>
                <input className="alan" value={ogrenciNo} onChange={(e) => setOgrenciNo(e.target.value)} placeholder="ör. 210104..." />
              </div>
            )}
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <span className="etk">İmza alanı (fare, kalem veya dokunmatik ile imzanı çiz)</span>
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
            <span>Yukarıdaki {sezonSenesiStr(sezon.id)} sezonu GTÜ Alfa Eta Elektrikli Araç Takımı üyelik taahhütnamesini okudum, anladım ve kabul ediyorum.</span>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={gonderiyor || !kabul || !imzaVar || !tamAd.trim() || (!!sablon && !sablonBayt)}
              onClick={() => void imzala()}
            >
              <I n="check" s={15} /> {gonderiyor ? 'PDF imzalanıyor…' : 'İmzala ve Taahhütnameyi Onayla'}
            </button>
          </div>
        </div>
      )}
      {oku && (
        <Pencere kapat={() => setOku(null)} genislik={680}>
          <h2>{oku === 'taahhutname' ? 'Taahhütname' : 'Aydınlatma metni'}</h2>
          <div style={{ maxHeight: 'min(520px, 62vh)', overflowY: 'auto', paddingRight: 8, marginTop: 12 }} tabIndex={0}>{oku === 'taahhutname' ? <TaahhutnameMetniGoster metin={imzalanan!.metin} /> : <AydinlatmaMetni />}</div>
        </Pencere>
      )}
    </div>
  )
}
