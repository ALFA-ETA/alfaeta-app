// Üç adımlı taahhütname imzası (22.12.2026): taahhütname, KVKK aydınlatma metni, açık rıza; sonda mail koduyla onay.
// Yalnız takım kaptanı metni açtıysa görünür (taahhutname_metinleri). İzinler burada ayrıca tutulmaz: üyenin siteProfil'ine yazılır,
// Ayarlar > Web & Bağlantılar da aynı alanı değiştirir. İmza kaydında o günkü seçimler kanıt olarak kalır.
import { useEffect, useRef, useState } from 'react'
import { aktifSezon, birim, type Uye } from './data/demo'
import { AYDINLATMA_SURUM, AydinlatmaMetni, METIN as AYDINLATMA } from './gizlilik'
import { geciciIstemci, ONLINE, sb } from './online'
import { useS } from './store'
import { ImzaHatasi, ucAdimliImzala, type RizaSecim, type TaahhutnameKayit, type TaahhutnameMetin } from './taahhutnameDepo'
import { metniBol, sezonSenesiStr, taahhutnamePdfUret } from './taahhutnamePdf'
import { boyutYaz, I } from './ui'

/** Metinlerin anlamı değişirse artırılır */
export const RIZA_SURUM = 1
export const RIZALAR: { k: keyof RizaSecim; alan: 'gorunsun' | 'fotoIzin' | 'sosyalIzin'; kisa: string; metin: string }[] = [
  { k: 'siteAd', alan: 'gorunsun', kisa: 'Sitede ad', metin: 'Adımın ve görevimin takım sitesinde görünmesine izin veriyorum.' },
  { k: 'siteFoto', alan: 'fotoIzin', kisa: 'Sitede fotoğraf', metin: 'Fotoğrafımın takım sitesinde görünmesine izin veriyorum.' },
  { k: 'sosyal', alan: 'sosyalIzin', kisa: 'Sosyal medya', metin: 'Fotoğraf ve videolarımın takımın ve kulübün sosyal medya hesaplarında paylaşılmasına izin veriyorum.' },
]
export const guncelRiza = (u: Uye): RizaSecim => ({ siteAd: u.siteProfil?.gorunsun === true, siteFoto: u.siteProfil?.fotoIzin === true, sosyal: u.siteProfil?.sosyalIzin === true })

export function TaahhutnameMetniGoster({ metin }: { metin: string }) {
  return (
    <div className="secilebilir" translate="no" style={{ lineHeight: 1.55 }}>
      {metniBol(metin).map((b, i) => (
        <section key={i} style={{ marginBottom: 14 }}>
          {b.baslik && <div style={{ fontWeight: 650, marginBottom: 4 }}>{b.baslik}</div>}
          {b.maddeler.map((m, j) => <p key={j} style={{ margin: '0 0 6px' }}>{m}</p>)}
        </section>
      ))}
    </div>
  )
}

const KUTU = { maxHeight: 'min(460px, 55vh)', overflowY: 'auto', padding: '14px 16px', borderRadius: 10, background: 'var(--panel2)' } as const

/** İmza çizim alanı. Değer PNG adresidir; adım değişip geri dönülünce çizim yerinde kalır. */
function ImzaAlani({ deger, degis }: { deger: string; degis: (v: string) => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const son = useRef<{ x: number; y: number } | null>(null)
  const ilk = useRef(deger)
  useEffect(() => {
    const c = cv.current!, r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr)
    const x = c.getContext('2d')!
    x.scale(dpr, dpr)
    x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2.4; x.strokeStyle = '#111827'; x.fillStyle = '#111827'
    if (ilk.current) { const img = new Image(); img.onload = () => x.drawImage(img, 0, 0, r.width, r.height); img.src = ilk.current }
  }, [])
  const nokta = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const bitir = () => { if (!son.current) return; son.current = null; degis(cv.current!.toDataURL('image/png')) }
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span className="etk">İmzanı parmağınla, kalemle ya da fareyle çiz</span>
        <button type="button" className="giris-link" onClick={() => { const c = cv.current!; const x = c.getContext('2d')!; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.restore(); degis('') }}>Temizle</button>
      </div>
      <canvas ref={cv} aria-label="İmza alanı" data-dolu={deger ? '1' : undefined}
        style={{ width: '100%', height: 150, display: 'block', cursor: 'crosshair', touchAction: 'none', background: '#fff', borderRadius: 10, border: '1px solid var(--cizgi)' }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const p = nokta(e); son.current = p; const x = cv.current!.getContext('2d')!; x.beginPath(); x.arc(p.x, p.y, 1.2, 0, Math.PI * 2); x.fill() }}
        onPointerMove={(e) => { if (!son.current) return; const p = nokta(e), x = cv.current!.getContext('2d')!; x.beginPath(); x.moveTo(son.current.x, son.current.y); x.lineTo(p.x, p.y); x.stroke(); son.current = p }}
        onPointerUp={bitir} onPointerCancel={bitir} />
    </div>
  )
}

const ADIMLAR = ['Taahhütname', 'Kişisel bilgilerin', 'İzinlerin', 'Mail koduyla onay']

export default function TaahhutnameAdimlar({ metin, bitti }: { metin: TaahhutnameMetin; bitti: (k: TaahhutnameKayit) => void }) {
  const s = useS()
  const u = s.ben!
  const sezon = aktifSezon(s.veri)
  const [adim, setAdim] = useState(0)
  const [ad, setAd] = useState(u.ad)
  const [no, setNo] = useState('')
  const [imza, setImza] = useState('')
  const [kabul, setKabul] = useState(false)
  const [okudu, setOkudu] = useState(false)
  const [riza, setRiza] = useState<RizaSecim>(() => guncelRiza(u))
  const [rizaImza, setRizaImza] = useState('')
  const [mail, setMail] = useState('')
  const [kod, setKod] = useState('')
  const [hata, setHata] = useState('')
  const [bekle, setBekle] = useState(false)
  const istemci = useRef<ReturnType<typeof geciciIstemci> | null>(null)
  const jeton = useRef('')   // kod bir kez kullanılır; kayıt hata verirse aynı jetonla yeniden denenir
  const kutu = useRef<HTMLDivElement>(null)
  const rizaVar = Object.values(riza).some(Boolean)

  const gec = (n: number) => { setHata(''); setAdim(n); kutu.current?.scrollIntoView({ block: 'start' }) }
  const calistir = (is: () => Promise<void>) => {
    if (bekle) return
    setHata(''); setBekle(true)
    void is().catch((e) => {
      if (e instanceof ImzaHatasi && e.kodGerek) { jeton.current = ''; setKod('') }
      setHata(e instanceof Error ? e.message : 'Bağlantı kurulamadı, tekrar dene.')
    }).finally(() => setBekle(false))
  }
  const authHatasi = (t: string) => new Error(/expired|invalid/i.test(t) ? 'Kod yanlış ya da süresi dolmuş. Yeni kod iste.' : /rate|seconds/i.test(t) ? 'Çok sık denendi. Biraz bekleyip tekrar dene.' : 'Bir sorun oldu, tekrar dene.')

  const kodGonder = async () => {
    let m = u.mail ?? ''
    if (ONLINE && sb) {
      m = (await sb.auth.getUser()).data.user?.email ?? ''
      if (!m) throw new Error('Oturumun geçersiz. Çıkış yapıp yeniden gir.')
      istemci.current ??= geciciIstemci()
      const { error } = await istemci.current.auth.signInWithOtp({ email: m, options: { shouldCreateUser: false } })
      if (error) throw authHatasi(error.message)
    }
    jeton.current = ''; setKod(''); setMail(m || 'demo@ornek.com'); gec(3)
  }

  const imzala = async () => {
    if (!/^\d{6,8}$/.test(kod)) throw new Error('Mailine gelen kodu yaz.')
    if (ONLINE && !jeton.current) {
      const { data, error } = await istemci.current!.auth.verifyOtp({ email: mail, token: kod, type: 'email' })
      if (error || !data.session) throw authHatasi(error?.message ?? '')
      jeton.current = data.session.access_token
    }
    const tamAd = ad.trim().replace(/\s+/g, ' ')
    const okul = u.okul ? [u.okul.fakulte, u.okul.bolum].filter(Boolean).join(' / ') : undefined
    const pdf = await taahhutnamePdfUret({
      tamAd, birimAd: birim(u.birim).ad, okulBilgi: okul, ogrenciNo: no.trim() || undefined, sezonId: sezon.id, kurallar: metniBol(metin.metin),
      imzaDataUrl: imza, imzaTarihiIso: new Date().toISOString(),
      uc: {
        surum: metin.surum, ozet: metin.ozet ?? '', onaylayan: metin.onaylayan ?? '', onayTarihi: metin.onay_tarihi ?? '', mail,
        aydinlatma: AYDINLATMA, aydinlatmaSurum: AYDINLATMA_SURUM, rizaSurum: RIZA_SURUM,
        rizalar: RIZALAR.map((r) => ({ metin: r.metin, izin: riza[r.k] })), rizaImza: rizaVar ? rizaImza : undefined,
      },
    })
    const k = await ucAdimliImzala({
      sezon: sezon.id, uyeId: u.id, mail, kodJeton: jeton.current, tamAd, okul, ogrenciNo: no.trim() || undefined, birim: u.birim,
      dosyaAdi: pdf.dosyaAdi, blob: pdf.blob, boyut: boyutYaz(pdf.boyutBayt), icerikKodu: pdf.belgeHash, metin,
      aydinlatmaSurum: AYDINLATMA_SURUM, rizaSurum: RIZA_SURUM, izinler: riza,
    })
    s.guncelle((v) => ({
      ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, siteProfil: { ...x.siteProfil, ...Object.fromEntries(RIZALAR.map((r) => [r.alan, riza[r.k]])) } } : x)),
    }))
    s.kaydet('kural', `${sezonSenesiStr(sezon.id)} taahhütnamesini kaptan onayına gönderdi`, k.dosya_adi)
    s.tost('Taahhütname kaptan onayına gönderildi')
    bitti(k)
  }

  const kutucuk = (acik: boolean, degis: (v: boolean) => void, yazi: string) => (
    <label key={yazi} style={{ display: 'flex', alignItems: 'flex-start', gap: 9, padding: '7px 0', cursor: 'pointer', fontSize: 13.5, lineHeight: 1.45 }}>
      <input type="checkbox" checked={acik} onChange={(e) => degis(e.target.checked)} style={{ marginTop: 3, flexShrink: 0 }} />
      <span>{yazi}</span>
    </label>
  )
  const alt = (ileri: React.ReactNode) => (
    <>
      {hata && <div role="alert" style={{ color: '#D93838', fontSize: 12.5, marginTop: 8 }}>{hata}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        {adim > 0 && <button type="button" className="btn ince" disabled={bekle} onClick={() => gec(adim - 1)}>Geri</button>}
        {ileri}
      </div>
    </>
  )

  return (
    <div className="blok" ref={kutu}>
      <div className="etk">Adım {adim + 1} / 4</div>
      <h3 style={{ margin: '2px 0 12px', fontSize: 17 }}>{ADIMLAR[adim]}</h3>

      {adim === 0 && (
        <>
          <div style={KUTU} tabIndex={0}><TaahhutnameMetniGoster metin={metin.metin} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, margin: '14px 0 12px' }}>
            <label><span className="etk">Adın ve soyadın (belgeye böyle yazılır)</span><input className="alan" value={ad} onChange={(e) => setAd(e.target.value)} autoComplete="name" /></label>
            <label><span className="etk">Öğrenci numaran (isteğe bağlı)</span><input className="alan" value={no} onChange={(e) => setNo(e.target.value)} inputMode="numeric" /></label>
          </div>
          <ImzaAlani deger={imza} degis={setImza} />
          {kutucuk(kabul, setKabul, 'Taahhütnameyi okudum, anladım ve kabul ediyorum.')}
          {alt(<button type="button" className="btn" disabled={!kabul || !imza || ad.trim().split(/\s+/).length < 2} onClick={() => gec(1)}>Devam</button>)}
        </>
      )}

      {adim === 1 && (
        <>
          <p className="etk" style={{ margin: '0 0 10px' }}>Bu metin bilgi verir, senden izin istemez.</p>
          <div style={KUTU} tabIndex={0}><AydinlatmaMetni /></div>
          <div style={{ height: 8 }} />
          {kutucuk(okudu, setOkudu, 'Aydınlatma metnini okudum.')}
          {alt(<button type="button" className="btn" disabled={!okudu} onClick={() => gec(2)}>Devam</button>)}
        </>
      )}

      {adim === 2 && (
        <>
          <p style={{ margin: '0 0 8px', fontSize: 13.5, lineHeight: 1.5 }}>İstediğini işaretle, istemediğini boş bırak. Hepsini boş bıraksan da üyeliğin etkilenmez.</p>
          {RIZALAR.map((r) => kutucuk(riza[r.k], (v) => setRiza({ ...riza, [r.k]: v }), r.metin))}
          <p className="etk" style={{ margin: '8px 0 14px', lineHeight: 1.5 }}>İznini istediğin zaman Ayarlar › Web &amp; Bağlantılar bölümünden ya da gtualfaeta@gmail.com adresine yazarak geri alabilirsin.</p>
          {rizaVar && <><b style={{ fontSize: 13 }}>Bu izinler için ayrıca imzala</b><ImzaAlani deger={rizaImza} degis={setRizaImza} /></>}
          {alt(<button type="button" className="btn" disabled={bekle || (rizaVar && !rizaImza)} onClick={() => calistir(kodGonder)}>{bekle ? 'Kod gönderiliyor…' : rizaVar ? 'Devam' : 'İzin vermeden devam et'}</button>)}
        </>
      )}

      {adim === 3 && (
        <>
          <p style={{ margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.5 }}><b translate="no">{mail}</b> <span>adresine gelen kodu yaz. Gelmediyse istenmeyen klasörüne bak.</span>{!ONLINE && <b> Demo: herhangi 6 rakam.</b>}</p>
          <input className="alan" aria-label="Kod" placeholder="000000" inputMode="numeric" autoComplete="one-time-code" maxLength={8} autoFocus value={kod} disabled={bekle}
            onChange={(e) => setKod(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && calistir(imzala)} style={{ letterSpacing: '.3em', fontSize: 18, maxWidth: 220 }} />
          <p className="etk" style={{ margin: '10px 0 0', lineHeight: 1.5 }}>İmzalı PDF bu adrese de gönderilir. O kopyayı sakla: bir itiraz olursa arşivdeki belgeyle karşılaştırılır.</p>
          <button type="button" className="giris-link" style={{ marginTop: 10, fontSize: 12.5 }} disabled={bekle} onClick={() => calistir(kodGonder)}>Yeni kod iste</button>
          {alt(<button type="button" className="btn" disabled={bekle || kod.length < 6} onClick={() => calistir(imzala)}><I n="check" s={15} /> {bekle ? 'İmzalanıyor…' : 'İmzala ve gönder'}</button>)}
        </>
      )}
    </div>
  )
}
