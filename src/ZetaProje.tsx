// Tam ekran ZETA Proje Stüdyosu: 4 birim seçimi + solda kişisel thread listesi + PDF/KiCad dosya yükleme + Arşive etiketli kayıt + korumalı DURUM.md PR.
import { useEffect, useRef, useState } from 'react'
import { aktifSezon, ALT_SISTEMLER, birim, BIRIMLER, bugunStr, type BirimId, type Dosya } from './data/demo'
import { dosyaYukle } from './depo'
import { yeniId } from './hesap'
import { useS } from './store'
import { boyutYaz, dosyaTuru, I } from './ui'
import { zetaPrAc, zetaSor, type ZetaEk, type ZetaMesaj } from './zeta'
import { otoBoyut, ZetaDusunuyor, ZetaKopyalaBtn, ZetaMetin } from './ZetaMetin'

interface ProjeThread {
  id: string
  baslik: string
  guncelleme: string
  mesajlar: ZetaMesaj[]
}

interface BekleyenEk {
  id: string
  file: File
  metin: string
  okunuyor: boolean
  arsiveKaydet: boolean
  alan: string
  etiket: string
}

const ETIKETLER = ['Güncel', 'Eski tasarım', 'Referans', 'Test verisi'] as const

const ELEKTRONIK_HIZLI = [
  { ad: 'Aracı ve son gelişmeleri analiz et', soru: 'Hem alfaeta-elektronik reposundaki DURUM.md ve kuralları hem uygulamadaki son test, arıza, rapor ve eksik malzemeleri birlikte incele: araçtaki en kritik riskler ve iyileştirme önerileri neler?' },
  { ad: 'Bölümümün DURUM.md\'sini özetle', soru: 'Bölümümün güncel DURUM.md kaydını, açık sorularını ve bekleyen işlerini özetle.' },
  { ad: 'Yaptıklarımı DURUM.md\'ye işle → PR', soru: 'Bugün yaptıklarımı ve kararlarımı bölümümün DURUM.md dosyasına işlemek istiyorum; neleri güncellememiz gerektiğini sor.' },
  { ad: 'Diğer bölümlerle uyum ve kural kontrolü', soru: 'Bölümümün kararlarını aktif sezon elektrik kuralları ve ortak/haberlesme/hatlar.yaml ile karşılaştır; uyumsuzluk var mı?' },
]

const BIRIM_HIZLI = (birimAd: string) => [
  { ad: `${birimAd} arıza ve testlerini analiz et`, soru: `${birimAd} biriminin son test ve arıza kayıtlarını incele, tekrar eden riskleri ve iyileştirme önerilerini sırala.` },
  { ad: 'Eksik ve kritik malzemeler', soru: `${birimAd} biriminde eşik altında, biten veya alınacak malzemeler hangileri?` },
  { ad: 'TTR ve haftalık rapor özeti', soru: `${birimAd} biriminin devam eden TTR bölümlerini ve son haftalık raporlarını özetle.` },
]

function soyadsizAd(tamAd?: string): string {
  const parcalar = (tamAd ?? '').trim().split(/\s+/).filter(Boolean)
  if (parcalar.length <= 1) return parcalar[0] ?? 'Üye'
  return parcalar.slice(0, -1).join(' ')
}

async function dosyaMetinCikar(file: File): Promise<string> {
  const ad = file.name.toLowerCase()
  if (ad.endsWith('.pdf')) {
    try {
      const [pdfjsLib, workerMod] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ])
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default
      const buf = await file.arrayBuffer()
      const task = pdfjsLib.getDocument({ data: new Uint8Array(buf) })
      const doc = await task.promise
      const sayfalar: string[] = []
      const maks = Math.min(doc.numPages, 12)
      for (let i = 1; i <= maks; i++) {
        const page = await doc.getPage(i)
        const tc = await page.getTextContent()
        const metin = tc.items.map((it) => ('str' in it ? it.str : '')).join(' ').replace(/\s+/g, ' ').trim()
        if (metin) sayfalar.push(`[Sayfa ${i}] ${metin}`)
      }
      void task.destroy()
      return sayfalar.join('\n').slice(0, 12000) || `(PDF metin katmanı boş: ${file.name})`
    } catch {
      return `(PDF okunamadı: ${file.name})`
    }
  }
  if (/\.(kicad_sch|kicad_pcb|kicad_pro|kicad_sym|md|txt|csv|yaml|yml|json|c|h|cpp|hpp|py|ino|ts|tsx|js|xml|log)$/i.test(ad) && file.size <= 3_000_000) {
    try {
      const txt = await file.text()
      return txt.slice(0, 12000)
    } catch {
      return `(Dosya okunamadı: ${file.name})`
    }
  }
  return `(İkili/görsel dosya: ${file.name}, ${boyutYaz(file.size)})`
}

function threadOku(anahtar: string): ProjeThread[] {
  try {
    const ham = localStorage.getItem(anahtar)
    if (!ham) return []
    const liste = JSON.parse(ham) as ProjeThread[]
    return Array.isArray(liste) ? liste : []
  } catch { return [] }
}

export default function ZetaProje({ kapat }: { kapat: () => void }) {
  const s = useS()
  const { veri, ben, ana } = s
  const [seciliBirim, setSeciliBirim] = useState<BirimId | null>(null)
  const [threadler, setThreadler] = useState<ProjeThread[]>([])
  const [aktifThreadId, setAktifThreadId] = useState<string | null>(null)
  const [soru, setSoru] = useState('')
  const [yukleniyor, setYukleniyor] = useState(false)
  const [prYukleniyor, setPrYukleniyor] = useState<number | null>(null)
  const [kalan, setKalan] = useState<number | undefined>(undefined)
  const [limit, setLimit] = useState<number | undefined>(undefined)
  const [ekler, setEkler] = useState<BekleyenEk[]>([])
  const [atacAcik, setAtacAcik] = useState(false)
  const [enAltta, setEnAltta] = useState(true)
  const istekNo = useRef(0)
  const dosyaRef = useRef<HTMLInputElement>(null)
  const klasorRef = useRef<HTMLInputElement>(null)
  const atacRef = useRef<HTMLDivElement>(null)
  const altRef = useRef<HTMLDivElement>(null)
  const girdiRef = useRef<HTMLTextAreaElement>(null)

  const anahtar = seciliBirim ? `alfaeta-zeta-proje:${ben?.id ?? 'demo'}:${seciliBirim}` : ''
  const aktifThread = threadler.find((t) => t.id === aktifThreadId) ?? null
  const mesajlar = aktifThread?.mesajlar ?? []
  const alanSecenekleri = seciliBirim ? ((veri.alanlar ?? ALT_SISTEMLER)[seciliBirim] ?? []) : []
  const varsayilanAlan = ben?.etiketler.find((e) => alanSecenekleri.includes(e)) ?? alanSecenekleri[0] ?? ''

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.perde')) kapat()
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [kapat])

  useEffect(() => {
    if (!anahtar) return
    const yuklu = threadOku(anahtar)
    setThreadler(yuklu)
    setAktifThreadId(yuklu[0]?.id ?? null)
    setEkler([])
  }, [anahtar])

  const threadKaydet = (yeniListe: ProjeThread[]) => {
    setThreadler(yeniListe)
    if (!anahtar) return
    try { localStorage.setItem(anahtar, JSON.stringify(yeniListe.slice(0, 20))) } catch { /* */ }
  }

  useEffect(() => {
    if (!atacAcik) return
    const f = (e: MouseEvent) => { if (atacRef.current && !atacRef.current.contains(e.target as Node)) setAtacAcik(false) }
    addEventListener('mousedown', f)
    return () => removeEventListener('mousedown', f)
  }, [atacAcik])

  useEffect(() => {
    altRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mesajlar.length, yukleniyor])

  const erisebilirMi = (b: BirimId) => ana || ben?.birim === b

  const dosyaSecildi = async (fl: FileList | null) => {
    const secilen = [...(fl ?? [])].slice(0, 3 - ekler.length)
    if (!secilen.length) return
    const taslak: BekleyenEk[] = secilen.map((file) => ({
      id: yeniId('ek'),
      file,
      metin: '',
      okunuyor: true,
      arsiveKaydet: false,
      alan: varsayilanAlan,
      etiket: 'Güncel',
    }))
    setEkler((once) => [...once, ...taslak])
    for (const t of taslak) {
      const metin = await dosyaMetinCikar(t.file)
      setEkler((once) => once.map((x) => (x.id === t.id ? { ...x, metin, okunuyor: false } : x)))
    }
  }

  const yeniThreadAc = () => {
    setAktifThreadId(null)
    setSoru('')
    setEkler([])
    setTimeout(() => girdiRef.current?.focus(), 30)
  }

  const threadSil = (id: string) => {
    const kalanlar = threadler.filter((t) => t.id !== id)
    threadKaydet(kalanlar)
    if (aktifThreadId === id) setAktifThreadId(kalanlar[0]?.id ?? null)
  }

  const gonder = async (metin?: string) => {
    if (!seciliBirim) return
    const q = (metin ?? soru).trim()
    if ((!q && !ekler.length) || yukleniyor || ekler.some((e) => e.okunuyor)) return
    const sorMetin = q || `Eklediğim ${ekler.map((e) => e.file.name).join(', ')} dosyasını incele ve özetle.`

    // "Arşive kaydet" işaretli dosyaları Dosya Arşivi'ne yükle
    const arsivlenecek = ekler.filter((e) => e.arsiveKaydet)
    if (arsivlenecek.length && ben) {
      const aktif = aktifSezon(veri)
      const yeniDosyalar: Dosya[] = []
      for (const [i, ek] of arsivlenecek.entries()) {
        try {
          const ref = await dosyaYukle(ek.file, ek.file.name, ['arsiv', aktif.id, seciliBirim, ek.alan || undefined].filter(Boolean).join('/'))
          yeniDosyalar.push({
            id: yeniId('f') + i,
            ad: ek.file.name,
            klasor: seciliBirim,
            tur: dosyaTuru(ek.file.name),
            boyut: boyutYaz(ek.file.size),
            ref,
            yukleyen: ben.id,
            tarih: bugunStr(),
            sezon: aktif.id,
            ...(ek.alan ? { alan: ek.alan } : {}),
            ...(ek.etiket ? { etiket: ek.etiket } : {}),
            ...(ek.metin ? { ozet: ek.metin.replace(/\s+/g, ' ').trim().slice(0, 1200) } : {}),
          })
        } catch (err) {
          s.tost(`${ek.file.name} arşive kaydedilemedi: ${err instanceof Error ? err.message : String(err)}`)
        }
      }
      if (yeniDosyalar.length) {
        s.guncelle((v) => ({ ...v, dosyalar: [...yeniDosyalar, ...v.dosyalar] }))
        s.kaydet('dosya', `ZETA Proje Modundan arşive ${yeniDosyalar.length} dosya kaydetti`, birim(seciliBirim).kisa)
        s.tost(`${yeniDosyalar.length} dosya arşive kaydedildi`)
      }
    }

    const gonderilenEkler: ZetaEk[] = ekler.map((e) => ({ ad: e.file.name, icerik: e.metin, etiket: e.etiket }))
    const kullaniciMesaj: ZetaMesaj = {
      rol: 'user',
      metin: sorMetin,
      ...(gonderilenEkler.length ? { ekAdlar: gonderilenEkler.map((e) => `${e.ad}${e.etiket ? ` (${e.etiket})` : ''}`) } : {}),
    }

    let hedefId = aktifThreadId
    let guncelListe = threadler
    const simdi = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
    if (!hedefId || !threadler.some((t) => t.id === hedefId)) {
      hedefId = yeniId('zt')
      const yeniT: ProjeThread = {
        id: hedefId,
        baslik: sorMetin.slice(0, 44) + (sorMetin.length > 44 ? '…' : ''),
        guncelleme: simdi,
        mesajlar: [kullaniciMesaj],
      }
      guncelListe = [yeniT, ...threadler]
      setAktifThreadId(hedefId)
    } else {
      guncelListe = threadler.map((t) => (t.id === hedefId ? { ...t, guncelleme: simdi, mesajlar: [...t.mesajlar, kullaniciMesaj] } : t))
    }
    threadKaydet(guncelListe)
    const oncekiGecmis = (guncelListe.find((t) => t.id === hedefId)?.mesajlar ?? []).slice(0, -1)

    setSoru('')
    if (girdiRef.current) girdiRef.current.style.height = 'auto'
    setEkler([])
    const no = ++istekNo.current
    setYukleniyor(true)
    try {
      const mod = seciliBirim === 'elektronik' ? 'proje' : 'genel'
      const r = await zetaSor(sorMetin, mod, veri, seciliBirim, oncekiGecmis, ben?.id, gonderilenEkler)
      if (istekNo.current !== no) return
      if (r.kalan !== undefined) setKalan(r.kalan)
      if (r.limit !== undefined) setLimit(r.limit)
      const asistanMesaj: ZetaMesaj = { rol: 'assistant', metin: r.cevap, ...(r.prOneri ? { prOneri: r.prOneri } : {}) }
      const sonListe = guncelListe.map((t) => (t.id === hedefId ? { ...t, mesajlar: [...t.mesajlar, asistanMesaj] } : t))
      threadKaydet(sonListe)
    } finally {
      if (istekNo.current === no) {
        setYukleniyor(false)
        setTimeout(() => girdiRef.current?.focus(), 40)
      }
    }
  }

  const durdur = () => { istekNo.current += 1; setYukleniyor(false) }

  const yenidenUret = async () => {
    if (!seciliBirim || !aktifThreadId || yukleniyor || mesajlar.length < 2) return
    const sonKullanici = [...mesajlar].reverse().find((m) => m.rol === 'user')
    if (!sonKullanici) return
    const kesilmis = mesajlar[mesajlar.length - 1]?.rol === 'assistant' ? mesajlar.slice(0, -1) : mesajlar
    const guncel = threadler.map((t) => (t.id === aktifThreadId ? { ...t, mesajlar: kesilmis } : t))
    threadKaydet(guncel)
    const no = ++istekNo.current
    setYukleniyor(true)
    try {
      const mod = seciliBirim === 'elektronik' ? 'proje' : 'genel'
      const r = await zetaSor(sonKullanici.metin, mod, veri, seciliBirim, kesilmis.slice(0, -1), ben?.id)
      if (istekNo.current !== no) return
      if (r.kalan !== undefined) setKalan(r.kalan)
      if (r.limit !== undefined) setLimit(r.limit)
      const asistanMesaj: ZetaMesaj = { rol: 'assistant', metin: r.cevap, ...(r.prOneri ? { prOneri: r.prOneri } : {}) }
      threadKaydet(guncel.map((t) => (t.id === aktifThreadId ? { ...t, mesajlar: [...t.mesajlar, asistanMesaj] } : t)))
    } finally {
      if (istekNo.current === no) setYukleniyor(false)
    }
  }

  const prGonder = async (mesajIndex: number) => {
    const m = mesajlar[mesajIndex]
    if (!m?.prOneri || !aktifThreadId || prYukleniyor !== null) return
    setPrYukleniyor(mesajIndex)
    try {
      const r = await zetaPrAc(m.prOneri)
      if (!r.ok) { s.tost(r.hata); return }
      const guncel = threadler.map((t) => t.id === aktifThreadId
        ? { ...t, mesajlar: t.mesajlar.map((x, j) => (j === mesajIndex ? { ...x, prSonuc: r.pr } : x)) }
        : t)
      threadKaydet(guncel)
      s.tost(`PR #${r.pr.no} açıldı`)
    } finally {
      setPrYukleniyor(null)
    }
  }

  const seciliBirimObj = seciliBirim ? birim(seciliBirim) : null
  const hizliKomutlar = seciliBirim === 'elektronik' ? ELEKTRONIK_HIZLI : seciliBirimObj ? BIRIM_HIZLI(seciliBirimObj.kisa) : []

  return (
    <div className="zeta-proje-tam" role="dialog" aria-label="ZETA Proje Modu">
      <header className="zeta-proje-ust">
        {seciliBirim ? (
          <>
            <button type="button" className="btn ince kucuk" onClick={() => setSeciliBirim(null)}>
              <I n="chevron-left" s={14} /> Birimler
            </button>
            <i style={{ width: 9, height: 9, borderRadius: 9, background: seciliBirimObj?.renk }} />
            <b style={{ fontSize: 14.5 }}>{seciliBirimObj?.kisa}</b>
            {seciliBirim === 'elektronik' && (
              <span className="etk" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}>
                ALFA-ETA/alfaeta-elektronik
              </span>
            )}
          </>
        ) : (
          <>
            <span className="av bot-av" style={{ width: 26, height: 26 }}><img src="/zeta-logo.webp" alt="ZETA" /></span>
            <b style={{ fontSize: 14.5 }}>ZETA Proje Modu</b>
            <span className="bot-rozet" style={{ marginLeft: 0 }}>AI</span>
          </>
        )}
        <span style={{ flex: 1 }} />
        {kalan !== undefined && (
          <span className="etk" style={{ fontSize: 12, marginRight: 6 }}>{kalan}{limit ? `/${limit}` : ''} günlük hak</span>
        )}
        <button type="button" className="btn ince kucuk" onClick={kapat}>
          <I n="x" s={14} /> Uygulamaya dön
        </button>
      </header>

      {!seciliBirim ? (
        <div className="zeta-proje-secim">
          <span className="av bot-av" style={{ width: 58, height: 58, marginBottom: 14 }}><img src="/zeta-logo.webp" alt="ZETA" /></span>
          <h1>Hoş geldin {soyadsizAd(ben?.ad)}</h1>
          <p className="etk">
            {ana
              ? 'Takım Kaptanı olarak tüm birimlerin proje stüdyosuna giriş yapabilirsin.'
              : 'Yalnızca kendi biriminin proje alanına giriş yapabilirsin.'}
          </p>
          <div className="zeta-birim-grid">
            {BIRIMLER.filter((b) => b.id !== 'genel').map((b) => {
              const acik = erisebilirMi(b.id)
              const kendi = ben?.birim === b.id
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={!acik}
                  className={`zeta-birim-kart ${acik ? 'acik' : 'kilitli'}`}
                  style={{ '--bc': b.renk } as React.CSSProperties}
                  onClick={() => acik && setSeciliBirim(b.id)}
                >
                  <div className="zeta-birim-ust">
                    <i style={{ background: b.renk }} />
                    <b>{b.kisa}</b>
                    <span className={`zeta-birim-durum ${acik ? 'acik' : ''}`}>
                      {acik ? (kendi ? 'Senin birimin · Gir ↗' : 'Kaptan erişimi · Gir ↗') : <><I n="lock" s={11} /> Kilitli</>}
                    </span>
                  </div>
                  {b.id === 'elektronik' ? (
                    <div className="zeta-birim-repo">ALFA-ETA/alfaeta-elektronik</div>
                  ) : (
                    <div className="etk" style={{ fontSize: 12 }}>Test Günlüğü · TTR · Raporlar · Malzeme</div>
                  )}
                  <div className="etk" style={{ fontSize: 12.5, lineHeight: 1.45 }}>
                    {b.id === 'elektronik'
                      ? 'Canlı DURUM.md, yarışma kuralları, haberleşme hatları, PDF/KiCad inceleme ve korumalı PR.'
                      : acik
                        ? `${b.ad} biriminin tüm gelişmelerini, testlerini ve dosyalarını birlikte analiz et.`
                        : `Yalnızca ${b.kisa} birimi üyeleri ve Takım Kaptanı erişebilir.`}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="zeta-proje-govde">
          <aside className="zeta-proje-sol">
            <button type="button" className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={yeniThreadAc}>
              <I n="plus" s={14} /> Yeni sohbet
            </button>
            <div className="zeta-thread-bas">Sohbetlerin (yalnızca sende)</div>
            <div className="zeta-thread-liste">
              {threadler.length === 0 && (
                <div className="etk" style={{ fontSize: 12, padding: '8px 6px' }}>Henüz sohbet yok. Yeni bir konu açabilirsin.</div>
              )}
              {threadler.map((t) => (
                <div key={t.id} className={`zeta-thread ${t.id === aktifThreadId ? 'aktif' : ''}`}>
                  <button type="button" className="zeta-thread-btn" onClick={() => setAktifThreadId(t.id)}>
                    <b>{t.baslik}</b>
                    <span>{t.guncelleme} · {t.mesajlar.length} mesaj</span>
                  </button>
                  <button type="button" className="zeta-thread-sil" title="Sohbeti sil" aria-label="Sohbeti sil" onClick={() => threadSil(t.id)}>
                    <I n="x" s={13} />
                  </button>
                </div>
              ))}
            </div>
            <div className="zeta-proje-hafiza">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 650, fontSize: 12.5 }}>
                <i style={{ width: 8, height: 8, borderRadius: 8, background: seciliBirimObj?.renk }} />
                Bölümün: {varsayilanAlan || seciliBirimObj?.kisa}
              </div>
              <div className="etk" style={{ fontSize: 11.5, lineHeight: 1.45 }}>
                {seciliBirim === 'elektronik'
                  ? <><b>Okur:</b> Tüm elektronik bölümleri, kurallar, Test & TTR<br /><b>PR açar:</b> Yalnız kendi <code>DURUM.md</code></>
                  : <><b>Okur:</b> {seciliBirimObj?.kisa} testleri, raporları, TTR ve malzeme listesi</>}
              </div>
            </div>
          </aside>

          <section className="zeta-proje-sag">
            <div className="zeta-proje-serit">
              <span>Canlı bağlı:</span>
              {seciliBirim === 'elektronik' ? (
                <><b>AGENTS.md</b> · <b>DURUM.md</b> · <b>Kurallar</b> · <b>hatlar.yaml</b> · <b>Test & Arıza</b> · <b>TTR & Malzeme</b></>
              ) : (
                <><b>Test & Arıza</b> · <b>Haftalık Raporlar</b> · <b>TTR</b> · <b>Malzeme</b> · <b>Dosya Arşivi</b></>
              )}
            </div>

            <div
              className="zeta-proje-akis"
              onScroll={(e) => {
                const el = e.currentTarget
                setEnAltta(el.scrollHeight - el.scrollTop - el.clientHeight < 60)
              }}
            >
              {mesajlar.length === 0 ? (
                <div className="zeta-bos" style={{ maxWidth: 560, margin: 'auto' }}>
                  <div className="zeta-selam">Merhaba {soyadsizAd(ben?.ad)}!</div>
                  <h3>{seciliBirimObj?.kisa} projesinde ne üzerinde çalışıyorsun?</h3>
                  <div className="zeta-komutlar">
                    {hizliKomutlar.map((k) => (
                      <button key={k.ad} type="button" className="zeta-komut" onClick={() => void gonder(k.soru)}>
                        <span>{k.ad}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="zeta-akis" style={{ maxWidth: 820, width: '100%', margin: '0 auto' }}>
                  {mesajlar.map((m, i) => (
                    <div key={i} className={`zeta-balon ${m.rol}`}>
                      {m.rol === 'assistant' && <span className="av bot-av" style={{ width: 24, height: 24, marginTop: 2 }}><img src="/zeta-logo.webp" alt="" /></span>}
                      <div className="zeta-balon-ic">
                        {m.ekAdlar && m.ekAdlar.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                            {m.ekAdlar.map((ad) => (
                              <span key={ad} className="zeta-ek-rozet"><I n="paperclip" s={11} /> {ad}</span>
                            ))}
                          </div>
                        )}
                        {m.rol === 'assistant' ? <ZetaMetin metin={m.metin} /> : m.metin}
                        {m.prOneri && (
                          <div className="zeta-pr-kart">
                            <div className="zeta-pr-ust">
                              <I n="git-pull-request" s={14} c="var(--ton)" />
                              <b>{m.prOneri.dosya}</b>
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 600 }}>{m.prOneri.baslik}</div>
                            {m.prOneri.ozet && <div className="etk" style={{ fontSize: 12 }}>{m.prOneri.ozet}</div>}
                            <details className="zeta-pr-detay">
                              <summary>Dosya içeriğini önizle</summary>
                              <pre>{m.prOneri.icerik}</pre>
                            </details>
                            {m.prSonuc ? (
                              <a className="btn kucuk" href={m.prSonuc.url} target="_blank" rel="noreferrer" style={{ alignSelf: 'flex-start', textDecoration: 'none' }}>
                                <I n="external-link" s={12} /> PR #{m.prSonuc.no} açıldı · GitHub'da incele
                              </a>
                            ) : (
                              <button type="button" className="btn kucuk" disabled={prYukleniyor === i} style={{ alignSelf: 'flex-start' }} onClick={() => void prGonder(i)}>
                                <I n="git-pull-request" s={12} /> {prYukleniyor === i ? 'PR açılıyor…' : 'PR Oluştur'}
                              </button>
                            )}
                          </div>
                        )}
                        {m.rol === 'assistant' && (
                          <div className="zeta-aksiyonlar">
                            <ZetaKopyalaBtn metin={m.metin} />
                            {i === mesajlar.length - 1 && !yukleniyor && (
                              <button type="button" className="zeta-aksiyon-btn" onClick={() => void yenidenUret()}>
                                <I n="rotate" s={12} /> Yeniden üret
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {yukleniyor && <ZetaDusunuyor etiket="Kaynaklar inceleniyor" />}
                  <div ref={altRef} />
                </div>
              )}
            </div>

            <form className="zeta-proje-alt" style={{ position: 'relative' }} onSubmit={(e) => { e.preventDefault(); void gonder() }}>
              {!enAltta && mesajlar.length > 0 && (
                <button
                  type="button"
                  className="zeta-alta-in"
                  aria-label="En alta in"
                  onClick={() => altRef.current?.scrollIntoView({ behavior: 'smooth' })}
                >
                  <I n="chevron-down" s={16} />
                </button>
              )}
              <div style={{ maxWidth: 820, width: '100%', margin: '0 auto' }}>
                {ekler.length > 0 && (
                  <div className="zeta-ekler">
                    {ekler.map((ek) => (
                      <div key={ek.id} className="zeta-ek-kart">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                          <I n="file-text" s={14} c="var(--ton)" />
                          <b style={{ fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ek.file.name}</b>
                          <span className="etk" style={{ fontSize: 11 }}>{ek.okunuyor ? 'Okunuyor…' : boyutYaz(ek.file.size)}</span>
                          <button type="button" className="ikon-btn" style={{ width: 22, height: 22, marginLeft: 'auto' }} aria-label="Dosyayı kaldır" onClick={() => setEkler((o) => o.filter((x) => x.id !== ek.id))}>
                            <I n="x" s={12} />
                          </button>
                        </div>
                        <div className="zeta-ek-ayar">
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={ek.arsiveKaydet}
                              onChange={(e) => setEkler((o) => o.map((x) => (x.id === ek.id ? { ...x, arsiveKaydet: e.target.checked } : x)))}
                            />
                            Dosya Arşivine kaydet
                          </label>
                          {ek.arsiveKaydet && alanSecenekleri.length > 0 && (
                            <select
                              className="zeta-ek-sec"
                              value={ek.alan}
                              onChange={(e) => setEkler((o) => o.map((x) => (x.id === ek.id ? { ...x, alan: e.target.value } : x)))}
                            >
                              {alanSecenekleri.map((a) => <option key={a} value={a}>{a}</option>)}
                            </select>
                          )}
                          <select
                            className="zeta-ek-sec"
                            title="Dosya durum etiketi"
                            value={ek.etiket}
                            onChange={(e) => setEkler((o) => o.map((x) => (x.id === ek.id ? { ...x, etiket: e.target.value } : x)))}
                          >
                            {ETIKETLER.map((et) => <option key={et} value={et}>{et}</option>)}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="zeta-kutu">
                  <textarea
                    ref={girdiRef}
                    autoFocus
                    rows={1}
                    disabled={yukleniyor}
                    placeholder={seciliBirim === 'elektronik'
                      ? 'BMS veya tüm elektronik sistemi hakkında sor, PDF/KiCad ekle ya da DURUM.md güncelle…'
                      : `${seciliBirimObj?.kisa} birimi hakkında sor veya geçmiş tasarım dosyası ekle…`}
                    value={soru}
                    onChange={(e) => { setSoru(e.target.value); otoBoyut(e.currentTarget) }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void gonder() }
                    }}
                  />
                  <div className="zeta-kutu-alt">
                    <div ref={atacRef} className="zeta-atac-sar">
                      <button
                        type="button"
                        className="ikon-btn zeta-atac-btn"
                        disabled={ekler.length >= 3 || yukleniyor}
                        title="Dosya veya klasör ekle"
                        aria-label="Dosya veya klasör ekle"
                        onClick={() => setAtacAcik((v) => !v)}
                      >
                        <I n="paperclip" s={16} />
                      </button>
                      {atacAcik && (
                        <div className="zeta-atac-menu" role="menu">
                          <button type="button" role="menuitem" onClick={() => { setAtacAcik(false); dosyaRef.current?.click() }}>
                            <I n="file-text" s={14} /> Dosya…
                          </button>
                          <button type="button" role="menuitem" onClick={() => { setAtacAcik(false); klasorRef.current?.click() }}>
                            <I n="folder" s={14} /> Klasör…
                          </button>
                        </div>
                      )}
                    </div>
                    <input
                      ref={dosyaRef}
                      type="file"
                      multiple
                      hidden
                      accept=".pdf,.kicad_sch,.kicad_pcb,.kicad_pro,.kicad_sym,.md,.txt,.csv,.yaml,.yml,.json,.c,.h,.cpp,.hpp,.py,.ino,.ts,.tsx,.js,image/*"
                      onChange={(e) => { void dosyaSecildi(e.target.files); e.target.value = '' }}
                    />
                    <input
                      ref={klasorRef}
                      type="file"
                      multiple
                      hidden
                      {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                      onChange={(e) => { void dosyaSecildi(e.target.files); e.target.value = '' }}
                    />
                    <span className="etk" style={{ fontSize: 11 }}>Sohbetlerin yalnızca bu cihazda tutulur</span>
                    {yukleniyor ? (
                      <button type="button" className="zeta-gonder durdur" onClick={durdur} title="Yanıtı durdur" aria-label="Durdur">
                        <I n="square" s={11} />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        className="zeta-gonder"
                        disabled={ekler.some((e) => e.okunuyor) || (!soru.trim() && !ekler.length)}
                        aria-label="Gönder"
                      >
                        <I n="send" s={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
