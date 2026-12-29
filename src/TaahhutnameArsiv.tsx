// Sadece kaptanların görebildiği sezonluk Taahhütnameler:
// 1) Onay Bekleyenler: kaptan PDF'i inceler → Onayla ve Arşive Kilitle veya Geri Gönder (yeniden imzala)
// 2) Onaylı Arşiv: kilitli belgeler, Tümünü seç + tekli PDF / toplu ZIP indirme
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { aktifSezon, mezunMu, type BirimId } from './data/demo'
import { useS } from './store'
import { taahhutnameBaytOku, taahhutnameGeriGonder, taahhutnameListele, taahhutnameOnayla, type TaahhutnameKayit } from './taahhutnameDepo'
import { sezonSenesiStr, sha256Hex, zipOlustur } from './taahhutnamePdf'
import { BirimRozet, I, Pencere, Rozet } from './ui'
import { dosyaIndir } from './xlsx'

const PdfGoruntuleyici = lazy(() => import('./PdfGoruntuleyici'))

export default function TaahhutnameArsiv({ sezonId, sezonAd }: { sezonId: string; sezonAd: string }) {
  const s = useS()
  const { ben, veri, kaptan } = s
  const [liste, setListe] = useState<TaahhutnameKayit[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [ara, setAra] = useState('')
  const [secili, setSecili] = useState<string[]>([])
  const [indiriyor, setIndiriyor] = useState(false)
  const [islemId, setIslemId] = useState<string | null>(null)
  const [redModal, setRedModal] = useState<TaahhutnameKayit | null>(null)
  const [redNot, setRedNot] = useState('')
  const [onizle, setOnizle] = useState<{ ad: string; blob: Blob } | null>(null)
  const [tamEkran, setTamEkran] = useState(false)
  const [karsilastirma, setKarsilastirma] = useState('')
  const karsilastirRef = useRef<HTMLInputElement>(null)

  const yenile = () => {
    setYukleniyor(true)
    void taahhutnameListele(sezonId)
      .then((d) => { setListe(d); setHata(null); setYukleniyor(false) })
      .catch((e) => { setHata(e instanceof Error ? e.message : String(e)); setYukleniyor(false) })
  }

  useEffect(() => {
    setSecili([])
    yenile()
  }, [sezonId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!kaptan) {
    return (
      <div className="blok etk" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <I n="lock" s={15} /> İmzalı taahhütnameler yalnızca kaptanların erişimine açıktır.
      </div>
    )
  }

  const bekleyenler = liste.filter((x) => x.durum === 'bekliyor')
  const reddedilenler = liste.filter((x) => x.durum === 'reddedildi')
  const onaylilar = liste.filter((x) => x.durum === 'onayli')

  const q = ara.trim().toLocaleLowerCase('tr')
  const gosterilenOnayli = onaylilar.filter((x) => !q || x.tam_ad.toLocaleLowerCase('tr').includes(q) || x.dosya_adi.toLocaleLowerCase('tr').includes(q))
  const hepsiSecili = gosterilenOnayli.length > 0 && gosterilenOnayli.every((x) => secili.includes(x.id))

  const tumunuDegis = () => {
    if (hepsiSecili) {
      setSecili((eski) => eski.filter((id) => !gosterilenOnayli.some((x) => x.id === id)))
    } else {
      setSecili((eski) => [...new Set([...eski, ...gosterilenOnayli.map((x) => x.id)])])
    }
  }

  const tekDegis = (id: string) => {
    setSecili((eski) => (eski.includes(id) ? eski.filter((x) => x !== id) : [...eski, id]))
  }

  const tekAc = async (k: TaahhutnameKayit) => {
    // Uygulama içinde açılır: yeni pencere masaüstünde ve iPhone'da (PWA) engellenir
    try {
      const bayt = await taahhutnameBaytOku(k.ref)
      setOnizle({ ad: k.dosya_adi, blob: new Blob([bayt as unknown as BlobPart], { type: 'application/pdf' }) })
    } catch (e) { s.tost(`PDF açılamadı: ${e instanceof Error ? e.message : String(e)}`) }
  }

  const tekIndir = async (k: TaahhutnameKayit) => {
    setIndiriyor(true)
    try {
      const bayt = await taahhutnameBaytOku(k.ref)
      await dosyaIndir(k.dosya_adi, new Blob([bayt as unknown as BlobPart], { type: 'application/pdf' }))
    } catch (e) {
      s.tost(`İndirilemedi: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setIndiriyor(false)
    }
  }

  const secilenleriIndir = async () => {
    const hedefler = onaylilar.filter((x) => secili.includes(x.id))
    if (!hedefler.length) return
    if (hedefler.length === 1) { await tekIndir(hedefler[0]); return }
    setIndiriyor(true)
    try {
      const dosyalar: { ad: string; veri: Uint8Array }[] = []
      for (const h of hedefler) {
        const bayt = await taahhutnameBaytOku(h.ref)
        dosyalar.push({ ad: h.dosya_adi, veri: bayt })
      }
      const zip = zipOlustur(dosyalar)
      await dosyaIndir(`AlfaETA_Taahütnameler_${sezonSenesiStr(sezonId)}.zip`, zip)
      s.tost(`${dosyalar.length} taahhütname ZIP olarak indirildi`)
    } catch (e) {
      s.tost(`Toplu indirme hatası: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setIndiriyor(false)
    }
  }

  // Üyenin mailindeki kopya arşivdekiyle bayt bayt aynı mı? Üç adımlı imzada belge_hash dosyanın kendi özetidir.
  const karsilastir = async (f?: File) => {
    if (!f) return
    try {
      const ozet = await sha256Hex(new Uint8Array(await f.arrayBuffer()))
      for (const k of liste.filter((x) => x.veri?.metinSurum)) {
        if (k.belge_hash !== ozet) continue
        const ayni = (await sha256Hex(await taahhutnameBaytOku(k.ref))) === ozet
        return setKarsilastirma(ayni ? `Aynı belge: ${k.tam_ad}. Arşivdeki dosya ve kayıt bu kopyayla birebir aynı.` : `${k.tam_ad} için kayıt tutuyor ama arşivdeki dosya farklı.`)
      }
      setKarsilastirma('Eşleşen belge yok. Bu dosya bu sezonun arşivindeki mail kodlu imzaların hiçbiriyle aynı değil.')
    } catch (e) { s.tost(e instanceof Error ? e.message : String(e)) }
  }

  const onayla = async (k: TaahhutnameKayit) => {
    setIslemId(k.id)
    try {
      await taahhutnameOnayla(k.id, ben?.ad ?? 'Kaptan')
      if (!veri.kurallarOkuyan.includes(k.uye_id)) {
        s.guncelle((v) => ({ ...v, kurallarOkuyan: [...v.kurallarOkuyan, k.uye_id] }))
      }
      s.kaydet('kural', `${k.tam_ad} taahhütnamesini onayladı ve arşive kilitledi`, k.dosya_adi)
      s.tost(`${k.tam_ad} onaylandı ve arşive kilitlendi`)
      yenile()
    } catch (e) {
      s.tost(`Onaylanamadı: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setIslemId(null)
    }
  }

  const geriGonder = async () => {
    if (!redModal) return
    setIslemId(redModal.id)
    try {
      await taahhutnameGeriGonder(redModal.id, ben?.ad ?? 'Kaptan', redNot)
      s.kaydet('kural', `${redModal.tam_ad} taahhütnamesini yeniden imzalanması için geri gönderdi`, redNot.trim() || undefined)
      s.tost(`${redModal.tam_ad} için imza alanı tekrar açıldı`)
      setRedModal(null)
      setRedNot('')
      yenile()
    } catch (e) {
      s.tost(`Geri gönderilemedi: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setIslemId(null)
    }
  }

  const aktifMi = aktifSezon(veri).id === sezonId
  const imzalamayanlar = aktifMi
    ? veri.uyeler.filter((u) => !mezunMu(u) && !u.ayrildi && !onaylilar.some((x) => x.uye_id === u.id) && !bekleyenler.some((x) => x.uye_id === u.id))
    : []

  return (
    <div>
      <div className="blok" style={{ marginBottom: 12, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <Rozet c="#E0313B"><I n="lock" s={11} /> Sadece Kaptanlar</Rozet>
        <b>{sezonAd} Taahhütnameler</b>
        <Rozet c="#2E9E5B">{onaylilar.length} onaylı</Rozet>
        {bekleyenler.length > 0 && <Rozet c="#E0782E">{bekleyenler.length} onay bekliyor</Rozet>}
        {reddedilenler.length > 0 && <Rozet c="#6B7280">{reddedilenler.length} yeniden imza bekliyor</Rozet>}
        <input ref={karsilastirRef} type="file" accept=".pdf,application/pdf" hidden onChange={(e) => { void karsilastir(e.target.files?.[0]); e.target.value = '' }} />
        <button type="button" className="btn ince kucuk" style={{ marginLeft: 'auto' }} title="Üyenin mailine giden PDF'i seç, arşivdekiyle aynı mı bakalım" onClick={() => karsilastirRef.current?.click()}><I n="file-check" s={13} /> Kopyayı karşılaştır</button>
        {karsilastirma && <div role="status" style={{ flexBasis: '100%', fontSize: 13 }}>{karsilastirma}</div>}
      </div>

      {yukleniyor && <div className="blok etk">Taahhütnameler yükleniyor…</div>}
      {hata && <div className="blok" style={{ color: '#D93838' }}>{hata}</div>}

      {/* 1. Kaptan Onayı Bekleyenler */}
      {!yukleniyor && bekleyenler.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div className="etk" style={{ fontWeight: 600, marginBottom: 8 }}>Kaptan onayı bekleyenler ({bekleyenler.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {bekleyenler.map((k) => {
              const bId = k.veri?.birim as BirimId | undefined
              const mesgul = islemId === k.id
              return (
                <div key={k.id} className="blok" style={{ padding: '10px 14px', borderLeft: '3px solid #E0782E', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 230 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 3 }}>
                      <b style={{ fontSize: 14 }}>{k.tam_ad}</b>
                      {bId && <BirimRozet b={bId} />}
                      <span className="etk" style={{ fontSize: 12 }}>
                        {new Date(k.imza_tarihi).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="etk" style={{ fontSize: 12 }}>
                      <I n="file-text" s={12} c="#D93838" /> {k.dosya_adi}
                      {k.veri?.dogrulama ? <span> · mail koduyla doğrulandı</span> : null}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn ince kucuk" onClick={() => void tekAc(k)}>
                      <I n="eye" s={13} /> PDF&apos;i incele
                    </button>
                    <button type="button" className="btn ince kucuk" disabled={mesgul} onClick={() => { setRedModal(k); setRedNot('') }}>
                      <I n="rotate" s={13} /> Geri gönder
                    </button>
                    <button type="button" className="btn kucuk" disabled={mesgul} onClick={() => void onayla(k)}>
                      <I n="check" s={13} /> {mesgul ? 'Kaydediliyor…' : 'Onayla ve kilitle'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 2. Onaylı & Kilitli Arşiv + Toplu İndirme */}
      <div className="blok" style={{ marginBottom: 12, padding: '10px 14px', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13.5, fontWeight: 500 }}>
          <input type="checkbox" checked={hepsiSecili} disabled={gosterilenOnayli.length === 0} onChange={tumunuDegis} />
          <span>Tümünü seç</span>
        </label>
        {secili.length > 0 && <span className="etk">{secili.length} seçili</span>}
        <div className="yazma" style={{ padding: '2px 10px', width: 220, marginLeft: 'auto' }}>
          <I n="search" s={13} c="var(--soluk)" />
          <input placeholder="Onaylı arşivde ara" value={ara} onChange={(e) => setAra(e.target.value)} />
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

      {!yukleniyor && !hata && gosterilenOnayli.length === 0 && (
        <div className="blok bos">Bu sezon için onaylanmış ve arşivlenmiş taahhütname henüz yok.</div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {gosterilenOnayli.map((k) => {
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
                  <Rozet c="#2E9E5B"><I n="lock" s={10} /> Kilitli</Rozet>
                  <span className="etk" style={{ fontSize: 12 }}>
                    {k.onaylayan ? `Onay: ${k.onaylayan} · ` : ''}
                    {new Date(k.onay_tarihi ?? k.imza_tarihi).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="etk" style={{ fontSize: 12 }}>
                  <I n="file-text" s={12} c="#D93838" /> {k.dosya_adi}
                  {k.veri?.boyut ? ` · ${k.veri.boyut}` : ''}
                  {` · SHA-256: ${k.belge_hash.slice(0, 12)}`}
                  {k.veri?.dogrulama ? <span> · mail koduyla doğrulandı</span> : null}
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
          <div className="etk" style={{ fontWeight: 600, marginBottom: 6 }}>Henüz göndermeyen aktif üyeler ({imzalamayanlar.length})</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {imzalamayanlar.map((u) => <Rozet key={u.id} c="#6B7280">{u.ad}</Rozet>)}
          </div>
        </div>
      )}

      {onizle && (
        <Pencere kapat={() => { setOnizle(null); setTamEkran(false) }} sinif={`onizleme ${tamEkran ? 'tam' : ''}`} genislik={1020} style={{ width: undefined }}>
          <b style={{ paddingRight: 36, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{onizle.ad}</b>
          <div className="onizleme-kutu">
            <Suspense fallback={<div className="etk">PDF görüntüleyici yükleniyor…</div>}>
              <PdfGoruntuleyici kaynak={onizle.blob} tamEkran={tamEkran} tamEkranDegis={() => setTamEkran((v) => !v)} />
            </Suspense>
          </div>
        </Pencere>
      )}

      {redModal && (
        <Pencere kapat={() => setRedModal(null)} genislik={440}>
          <h3 style={{ marginTop: 0 }}>Taahhütnameyi geri gönder</h3>
          <p className="etk" style={{ marginTop: 0, lineHeight: 1.5 }}>
            <b>{redModal.tam_ad}</b> için imza alanı tekrar açılacak. İstersen kısa bir not bırakabilirsin:
          </p>
          <textarea
            className="alan"
            rows={3}
            placeholder="ör. İmza kaymış / yanlışlıkla gönderilmiş, tekrar imzalayabilirsin."
            value={redNot}
            onChange={(e) => setRedNot(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <button type="button" className="btn ince kucuk" onClick={() => setRedModal(null)}>Vazgeç</button>
            <button type="button" className="btn kucuk" disabled={islemId === redModal.id} onClick={() => void geriGonder()}>
              <I n="rotate" s={13} /> Geri gönder
            </button>
          </div>
        </Pencere>
      )}
    </div>
  )
}
