// ZETA Takım AI Asistanı — Ana sayfayı daraltarak yanına oturan, sürüklenerek yeniden boyutlandırılabilen panel.
import { useEffect, useRef, useState } from 'react'
import { useS } from './store'
import { ONLINE, sb } from './online'
import { I } from './ui'
import { zetaPrAc, zetaSor, type ZetaEk, type ZetaMesaj, type ZetaMod, type ZetaSeviye } from './zeta'
import { dosyaMetinCikar, otoBoyut, zetaDosyaFiltrele, ZetaDusunuyor, ZetaKopyalaBtn, ZetaMetin } from './ZetaMetin'
import { ZetaSohbetListe, type ZetaSohbetKayit } from './ZetaSohbetListe'

const KOMUTLAR: { ad: string; soru: string; mod: ZetaMod }[] = [
  { ad: 'Eksik ve alınacak malzemeler', soru: 'Eksik, biten veya alınacak malzemeler hangileri?', mod: 'malzeme' },
  { ad: 'Bu haftaki çalışmalar ve görevlerim', soru: 'Yaklaşan takım çalışmalarını ve bekleyen görevlerimi özetle', mod: 'genel' },
  { ad: 'Açık arızaları ve testleri özetle', soru: 'Açık arıza kayıtlarını ve son testleri özetle', mod: 'genel' },
  { ad: 'TTR ilerleyişini kontrol et', soru: 'TTR\'de geciken veya bekleyen bölümler hangileri?', mod: 'genel' },
  { ad: 'Bu haftaki raporları özetle', soru: 'Son haftalık raporları kısaca özetle', mod: 'genel' },
]

const OTURUM_ONEK = 'alfaeta-zeta-gecmis'
const GENISLIK_ANAHTAR = 'alfaeta-zeta-genislik'
const SEVIYE_ANAHTAR = 'alfaeta-zeta-seviye'
const KOTA_ANAHTAR = 'alfaeta-zeta-kota'
const VARSAYILAN_GENISLIK = 400
const MIN_GENISLIK = 310

const SEVIYELER: { id: ZetaSeviye; ad: string; aciklama: string }[] = [
  { id: 'hizli', ad: 'Hızlı', aciklama: 'Gemini Flash-Lite · Günlük hızlı sorular' },
  { id: 'dengeli', ad: 'Dengeli', aciklama: 'Gemini Flash · Teknik analiz ve kod' },
  { id: 'pro', ad: 'Pro', aciklama: 'Gemini Pro · Derin mühendislik ve tasarım' },
]

function modelEtiket(m?: string | null): string {
  if (!m) return 'Gemini Flash-Lite'
  const s = m.toLowerCase()
  if (s.includes('3.5-flash-lite')) return 'Gemini 3.5 Flash-Lite'
  if (s.includes('2.5-flash-lite')) return 'Gemini 2.5 Flash-Lite'
  if (s.includes('2.5-pro')) return 'Gemini 2.5 Pro'
  if (s.includes('2.5-flash')) return 'Gemini 2.5 Flash'
  if (s.includes('2.0-flash')) return 'Gemini 2.0 Flash'
  if (s.includes('llama-3.3-70b')) return 'Llama 3.3 70B'
  return m
}

function bugunAnahtar(): string {
  return new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
}

function kotaOku(): { kalan?: number; limit?: number; model?: string } {
  try {
    const ham = localStorage.getItem(KOTA_ANAHTAR)
    if (!ham) return {}
    const d = JSON.parse(ham) as { gun?: string; kalan?: number; limit?: number; model?: string }
    if (d.gun !== bugunAnahtar()) return {}
    return { kalan: d.kalan, limit: d.limit, model: d.model }
  } catch { return {} }
}

function sohbetleriOku(anahtar: string): ZetaSohbetKayit[] {
  try {
    const ham = localStorage.getItem(anahtar)
    if (!ham) return []
    const d = JSON.parse(ham) as ZetaSohbetKayit[]
    return Array.isArray(d) ? d : []
  } catch { return [] }
}

export default function ZetaAsistan({ kapat, zoom = 1 }: { kapat: () => void; zoom?: number }) {
  const s = useS()
  const { veri, ben, ayar } = s
  const oturumAnahtar = `${OTURUM_ONEK}:${ben?.id ?? 'demo'}`
  const [soru, setSoru] = useState('')
  const [yukleniyor, setYukleniyor] = useState(false)
  const [prYukleniyor, setPrYukleniyor] = useState<number | null>(null)
  const basKota = kotaOku()
  const [kalan, setKalan] = useState<number | undefined>(basKota.kalan)
  const [limit, setLimit] = useState<number | undefined>(basKota.limit ?? 20)
  const [aktifModel, setAktifModel] = useState<string | undefined>(basKota.model)
  const [seviye, setSeviye] = useState<ZetaSeviye>(() => {
    const k = localStorage.getItem(SEVIYE_ANAHTAR)
    return k === 'pro' || k === 'dengeli' ? k : 'hizli'
  })
  useEffect(() => {
    const dinle = () => {
      const k = localStorage.getItem(SEVIYE_ANAHTAR)
      setSeviye(k === 'pro' || k === 'dengeli' ? k : 'hizli')
    }
    window.addEventListener('alfaeta-zeta-seviye-esitle', dinle)
    return () => window.removeEventListener('alfaeta-zeta-seviye-esitle', dinle)
  }, [])
  const [modelMenuAcik, setModelMenuAcik] = useState(false)
  const [kotaAcik, setKotaAcik] = useState(false)
  const [kaynak, setKaynak] = useState<'ai' | 'yerel' | null>(null)
  const [surukle, setSurukle] = useState(false)
  const [gecmisAcik, setGecmisAcik] = useState(false)
  const [atacAcik, setAtacAcik] = useState(false)
  const [ekler, setEkler] = useState<{ id: string; ad: string; metin: string; okunuyor: boolean }[]>([])
  const [genislik, setGenislik] = useState<number>(() => {
    const kayitli = Number(localStorage.getItem(GENISLIK_ANAHTAR))
    return Number.isFinite(kayitli) && kayitli >= MIN_GENISLIK ? kayitli : VARSAYILAN_GENISLIK
  })
  const [sohbetler, setSohbetler] = useState<ZetaSohbetKayit[]>(() => sohbetleriOku(oturumAnahtar))
  const [aktifId, setAktifId] = useState<string | null>(() => sohbetleriOku(oturumAnahtar)[0]?.id ?? null)
  const [bulutAktif, setBulutAktif] = useState(false)
  const bulutRef = useRef(false)
  const mesajlar = sohbetler.find((x) => x.id === aktifId)?.mesajlar ?? []
  const [enAltta, setEnAltta] = useState(true)
  const istekNo = useRef(0)
  const govdeRef = useRef<HTMLDivElement>(null)
  const altRef = useRef<HTMLDivElement>(null)
  const girdiRef = useRef<HTMLTextAreaElement>(null)
  const dosyaRef = useRef<HTMLInputElement>(null)
  const klasorRef = useRef<HTMLInputElement>(null)
  const atacRef = useRef<HTMLDivElement>(null)
  const modelRef = useRef<HTMLDivElement>(null)
  const kotaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const bekleyen = sessionStorage.getItem('alfaeta-zeta-ilk-soru')
      if (bekleyen) {
        sessionStorage.removeItem('alfaeta-zeta-ilk-soru')
        setSoru(bekleyen)
        setTimeout(() => girdiRef.current?.focus(), 60)
      }
    } catch { /* */ }
    const dinle = (e: Event) => {
      const metin = (e as CustomEvent<string>).detail
      if (typeof metin === 'string' && metin.trim()) {
        try { sessionStorage.removeItem('alfaeta-zeta-ilk-soru') } catch { /* */ }
        setSoru(metin)
        setTimeout(() => girdiRef.current?.focus(), 60)
      }
    }
    window.addEventListener('alfaeta-zeta-soru', dinle)
    return () => window.removeEventListener('alfaeta-zeta-soru', dinle)
  }, [])

  useEffect(() => {
    if (!atacAcik && !modelMenuAcik && !kotaAcik) return
    const f = (e: MouseEvent) => {
      const t = e.target as Node
      if (atacAcik && atacRef.current && !atacRef.current.contains(t)) setAtacAcik(false)
      if (modelMenuAcik && modelRef.current && !modelRef.current.contains(t)) setModelMenuAcik(false)
      if (kotaAcik && kotaRef.current && !kotaRef.current.contains(t)) setKotaAcik(false)
    }
    addEventListener('mousedown', f)
    return () => removeEventListener('mousedown', f)
  }, [atacAcik, modelMenuAcik, kotaAcik])

  const kotaGuncelle = (k?: number, l?: number, m?: string) => {
    if (k !== undefined) setKalan(k)
    if (l !== undefined) setLimit(l)
    if (m) setAktifModel(m)
    try {
      const sonK = k ?? kalan
      const sonL = l ?? limit ?? 20
      const sonM = m ?? aktifModel
      localStorage.setItem(KOTA_ANAHTAR, JSON.stringify({ gun: bugunAnahtar(), kalan: sonK, limit: sonL, model: sonM }))
    } catch { /* */ }
  }

  const maksGenislik = () => Math.max(MIN_GENISLIK, Math.min(720, Math.floor((window.innerWidth / zoom) * 0.58)))

  useEffect(() => {
    const pencereDegisti = () => setGenislik((g) => Math.max(MIN_GENISLIK, Math.min(maksGenislik(), g)))
    pencereDegisti()
    addEventListener('resize', pencereDegisti)
    return () => removeEventListener('resize', pencereDegisti)
  }, [zoom]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ONLINE || !sb || !ben?.id) return
    let iptal = false
    void sb.from('zeta_kullanim').select('sayi, son_model').eq('uye_id', ben.id).eq('gun', bugunAnahtar()).maybeSingle().then(({ data, error }) => {
      if (iptal || error || !data) return
      const kullanilan = Number(data.sayi ?? 0)
      const ust = limit ?? 20
      kotaGuncelle(Math.max(0, ust - kullanilan), ust, typeof data.son_model === 'string' && data.son_model.includes('gemini') ? data.son_model : undefined)
    })
    return () => { iptal = true }
  }, [ben?.id, kotaAcik]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ONLINE || !sb || !ben?.id) return
    let iptal = false
    void sb.from('zeta_sohbetler').select('id, veri').order('guncelleme', { ascending: false }).limit(30).then(({ data, error }) => {
      if (iptal || error || !data) return
      bulutRef.current = true
      setBulutAktif(true)
      const bulut = data.map((r) => r.veri as ZetaSohbetKayit).filter((x) => x && x.id)
      if (bulut.length) {
        setSohbetler(bulut)
        setAktifId((mevcut) => (mevcut && bulut.some((x) => x.id === mevcut) ? mevcut : bulut[0]?.id ?? null))
        try { localStorage.setItem(oturumAnahtar, JSON.stringify(bulut.slice(0, 20))) } catch { /* */ }
      }
    })
    return () => { iptal = true }
  }, [ben?.id, oturumAnahtar])

  const sohbetKaydet = (yeni: ZetaSohbetKayit[]) => {
    const sinirli = yeni.slice(0, 30)
    const onceki = new Map(sohbetler.map((x) => [x.id, JSON.stringify(x)]))
    setSohbetler(sinirli)
    try { localStorage.setItem(oturumAnahtar, JSON.stringify(sinirli.slice(0, 20))) } catch { /* */ }
    if (ONLINE && sb && ben?.id && bulutRef.current) {
      const degisen = sinirli.filter((x) => onceki.get(x.id) !== JSON.stringify(x))
      if (degisen.length) {
        const simdi = new Date().toISOString()
        void sb.from('zeta_sohbetler').upsert(degisen.map((x) => ({ id: x.id, uye_id: ben.id, veri: x, guncelleme: simdi })))
      }
    }
  }

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.ortu')) kapat()
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [kapat])

  const boyutSurukle = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const basX = e.clientX
    const basG = genislik
    const ters = ayar.yan === 'sag'
    let son = basG
    setSurukle(true)
    const oncekiImlec = document.body.style.cursor
    const oncekiSecim = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const hareket = (ev: PointerEvent) => {
      const fark = (ters ? ev.clientX - basX : basX - ev.clientX) / zoom
      son = Math.round(Math.max(MIN_GENISLIK, Math.min(maksGenislik(), basG + fark)))
      setGenislik(son)
    }
    const bitir = () => {
      setSurukle(false)
      document.body.style.cursor = oncekiImlec
      document.body.style.userSelect = oncekiSecim
      try { localStorage.setItem(GENISLIK_ANAHTAR, String(son)) } catch { /* */ }
      removeEventListener('pointermove', hareket)
      removeEventListener('pointerup', bitir)
      removeEventListener('pointercancel', bitir)
    }
    addEventListener('pointermove', hareket)
    addEventListener('pointerup', bitir)
    addEventListener('pointercancel', bitir)
  }

  useEffect(() => {
    altRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mesajlar.length, yukleniyor])

  const durdur = () => {
    istekNo.current += 1
    setYukleniyor(false)
  }

  const dosyaSecildi = async (fl: FileList | null) => {
    const { secilen, atlanan } = zetaDosyaFiltrele(fl, 3 - ekler.length)
    if (!secilen.length) { if (atlanan) s.tost('Uygun okunabilir dosya bulunamadı'); return }
    if (atlanan > 0) s.tost(`${secilen.length} dosya eklendi (${atlanan} dosya sınır/tür nedeniyle atlandı)`)
    const taslak = secilen.map((f, i) => ({ id: `${Date.now()}-${i}`, ad: f.webkitRelativePath || f.name, metin: '', okunuyor: true }))
    setEkler((once) => [...once, ...taslak])
    for (let i = 0; i < secilen.length; i++) {
      const metin = await dosyaMetinCikar(secilen[i])
      const id = taslak[i].id
      setEkler((once) => once.map((x) => (x.id === id ? { ...x, metin, okunuyor: false } : x)))
    }
  }

  const gonder = async (metin?: string, ozelMod?: ZetaMod) => {
    const q = (metin ?? soru).trim()
    if ((!q && !ekler.length) || yukleniyor || ekler.some((e) => e.okunuyor)) return
    const sorMetin = q || `Eklediğim ${ekler.map((e) => e.ad).join(', ')} dosyasını incele ve özetle.`
    const secMod = ozelMod ?? 'genel'
    const simdi = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
    const gonderEkler: ZetaEk[] = ekler.map((e) => ({ ad: e.ad, icerik: e.metin }))
    const kullaniciM: ZetaMesaj = {
      rol: 'user',
      metin: sorMetin,
      ...(gonderEkler.length ? { ekAdlar: gonderEkler.map((e) => e.ad) } : {}),
    }
    let hedefId = aktifId
    let guncel = sohbetler
    if (!hedefId || !sohbetler.some((x) => x.id === hedefId)) {
      hedefId = `zs-${Date.now().toString(36)}`
      guncel = [{ id: hedefId, baslik: sorMetin.slice(0, 40) + (sorMetin.length > 40 ? '…' : ''), tarih: simdi, mesajlar: [kullaniciM] }, ...sohbetler]
      setAktifId(hedefId)
    } else {
      guncel = sohbetler.map((x) => (x.id === hedefId ? { ...x, tarih: simdi, mesajlar: [...x.mesajlar, kullaniciM] } : x))
    }
    sohbetKaydet(guncel)
    const onceki = (guncel.find((x) => x.id === hedefId)?.mesajlar ?? []).slice(0, -1)
    setSoru('')
    setEkler([])
    if (girdiRef.current) girdiRef.current.style.height = 'auto'
    const no = ++istekNo.current
    setYukleniyor(true)
    try {
      const r = await zetaSor(sorMetin, secMod, veri, ben?.birim, onceki, ben?.id, gonderEkler, seviye)
      if (istekNo.current !== no) return
      setKaynak(r.kaynak)
      kotaGuncelle(r.kalan, r.limit, r.model)
      const asistanM: ZetaMesaj = { rol: 'assistant', metin: r.cevap, ...(r.prOneri ? { prOneri: r.prOneri } : {}) }
      sohbetKaydet(guncel.map((x) => (x.id === hedefId ? { ...x, mesajlar: [...x.mesajlar, asistanM] } : x)))
    } finally {
      if (istekNo.current === no) {
        setYukleniyor(false)
        setTimeout(() => girdiRef.current?.focus(), 40)
      }
    }
  }

  const yenidenUret = async () => {
    if (!aktifId || yukleniyor || mesajlar.length < 2) return
    const sonKullanici = [...mesajlar].reverse().find((m) => m.rol === 'user')
    if (!sonKullanici) return
    const kesilmis = mesajlar[mesajlar.length - 1]?.rol === 'assistant' ? mesajlar.slice(0, -1) : mesajlar
    const guncel = sohbetler.map((x) => (x.id === aktifId ? { ...x, mesajlar: kesilmis } : x))
    sohbetKaydet(guncel)
    const no = ++istekNo.current
    setYukleniyor(true)
    try {
      const r = await zetaSor(sonKullanici.metin, 'genel', veri, ben?.birim, kesilmis.slice(0, -1), ben?.id, [], seviye)
      if (istekNo.current !== no) return
      setKaynak(r.kaynak)
      kotaGuncelle(r.kalan, r.limit, r.model)
      const asistanM: ZetaMesaj = { rol: 'assistant', metin: r.cevap, ...(r.prOneri ? { prOneri: r.prOneri } : {}) }
      sohbetKaydet(guncel.map((x) => (x.id === aktifId ? { ...x, mesajlar: [...x.mesajlar, asistanM] } : x)))
    } finally {
      if (istekNo.current === no) setYukleniyor(false)
    }
  }

  const prGonder = async (index: number) => {
    const m = mesajlar[index]
    if (!m?.prOneri || !aktifId || prYukleniyor !== null) return
    setPrYukleniyor(index)
    try {
      const r = await zetaPrAc(m.prOneri)
      if (!r.ok) {
        s.tost(r.hata)
        return
      }
      sohbetKaydet(sohbetler.map((x) => (x.id === aktifId ? { ...x, mesajlar: x.mesajlar.map((z, j) => (j === index ? { ...z, prSonuc: r.pr } : z)) } : x)))
      s.tost(`PR #${r.pr.no} açıldı`)
    } finally {
      setPrYukleniyor(null)
    }
  }

  const yeniSohbet = () => {
    setAktifId(null)
    setGecmisAcik(false)
    setSoru('')
    setEkler([])
    girdiRef.current?.focus()
  }

  const sohbetSil = (id: string) => {
    const kalanlar = sohbetler.filter((x) => x.id !== id)
    sohbetKaydet(kalanlar)
    if (aktifId === id) setAktifId(kalanlar[0]?.id ?? null)
    if (ONLINE && sb && ben?.id && bulutRef.current) {
      void sb.from('zeta_sohbetler').delete().eq('id', id)
    }
  }

  return (
    <>
      <div
        className={`zeta-ayirici ${surukle ? 'surukleniyor' : ''}`}
        role="separator"
        aria-orientation="vertical"
        aria-label="ZETA panel genişliğini ayarla"
        title="Genişliği ayarlamak için sürükle · sıfırlamak için çift tıkla"
        onPointerDown={boyutSurukle}
        onDoubleClick={() => {
          setGenislik(VARSAYILAN_GENISLIK)
          try { localStorage.setItem(GENISLIK_ANAHTAR, String(VARSAYILAN_GENISLIK)) } catch { /* */ }
        }}
      >
        <span />
      </div>
      <aside className={`zeta-cekmece ${surukle ? 'surukleniyor' : ''}`} style={{ width: genislik }} aria-label="ZETA AI Asistanı">
      <header className="zeta-ust">
        <button
          type="button"
          className={`ikon-btn zeta-ust-btn ${gecmisAcik ? 'aktif' : ''}`}
          data-ipucu="Sohbet geçmişi"
          aria-label="Sohbet geçmişi"
          onClick={() => setGecmisAcik((v) => !v)}
        >
          <I n="menu" s={16} />
        </button>
        <span className="av bot-av" style={{ width: 22, height: 22 }}><img src="/zeta-logo.webp" alt="ZETA" /></span>
        <b style={{ fontSize: 13.5 }}>ZETA</b>
        <span className="bot-rozet" style={{ marginLeft: 0 }}>AI</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ikon-btn zeta-ust-btn" data-ipucu="Yeni sohbet" aria-label="Yeni sohbet" onClick={yeniSohbet}>
          <I n="square-pen" s={16} />
        </button>
        <button type="button" className="ikon-btn zeta-ust-btn" data-ipucu="Kapat" aria-label="Kapat" onClick={kapat}>
          <I n="x" s={17} />
        </button>
      </header>

      <div className="zeta-orta">
        {gecmisAcik && (
          <div className="zeta-gecmis-katman">
            <div className="zeta-gecmis-bas">
              <b>Sohbet geçmişin</b>
              <span className="etk" style={{ fontSize: 11 }}>{bulutAktif ? 'Sana özel · cihazlar arası' : 'Yalnızca bu cihazda'}</span>
            </div>
            <ZetaSohbetListe
              liste={sohbetler}
              aktifId={aktifId}
              sec={(id) => { setAktifId(id); setGecmisAcik(false) }}
              guncelle={sohbetKaydet}
              sil={sohbetSil}
              bosMetin="Henüz kaydedilmiş sohbet yok."
            />
          </div>
        )}
        <div
          ref={govdeRef}
          className="zeta-govde"
          onScroll={(e) => {
            const el = e.currentTarget
            setEnAltta(el.scrollHeight - el.scrollTop - el.clientHeight < 60)
          }}
        >
        {mesajlar.length === 0 ? (
          <div className="zeta-bos">
            {ben?.ad && <div className="zeta-selam">Merhaba {ben.ad.trim().split(/\s+/).length > 1 ? ben.ad.trim().split(/\s+/).slice(0, -1).join(' ') : ben.ad}!</div>}
            <h3>Sana nasıl yardımcı olabilirim?</h3>
            <div className="zeta-komutlar">
              {KOMUTLAR.map((k) => (
                <button key={k.ad} type="button" className="zeta-komut" onClick={() => void gonder(k.soru, k.mod)}>
                  <span>{k.ad}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="zeta-akis">
            {mesajlar.map((m, i) => (
              <div key={i} className={`zeta-balon ${m.rol}`}>
                {m.rol === 'assistant' && <span className="av bot-av" style={{ width: 22, height: 22, marginTop: 2 }}><img src="/zeta-logo.webp" alt="" /></span>}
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
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{m.prOneri.baslik}</div>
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
                        <button
                          type="button"
                          className="btn kucuk"
                          disabled={prYukleniyor === i}
                          style={{ alignSelf: 'flex-start' }}
                          onClick={() => void prGonder(i)}
                        >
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
            {yukleniyor && <ZetaDusunuyor />}
            <div ref={altRef} />
          </div>
        )}
        </div>
      </div>

      <form
        className="zeta-alt"
        style={{ position: 'relative' }}
        onSubmit={(e) => { e.preventDefault(); void gonder() }}
      >
        {!enAltta && !gecmisAcik && mesajlar.length > 0 && (
          <button
            type="button"
            className="zeta-alta-in"
            aria-label="En alta in"
            onClick={() => altRef.current?.scrollIntoView({ behavior: 'smooth' })}
          >
            <I n="chevron-down" s={16} />
          </button>
        )}
        {ekler.length > 0 && (
          <div className="zeta-ekler">
            {ekler.map((ek) => (
              <div key={ek.id} className="zeta-ek-kart">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <I n="file-text" s={13} c="var(--ton)" />
                  <b style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ek.ad}</b>
                  {ek.okunuyor && <span className="etk" style={{ fontSize: 11 }}>Okunuyor…</span>}
                  <button type="button" className="ikon-btn" style={{ width: 20, height: 20, marginLeft: 'auto' }} aria-label="Kaldır" onClick={() => setEkler((o) => o.filter((x) => x.id !== ek.id))}>
                    <I n="x" s={11} />
                  </button>
                </div>
                <div className="etk" style={{ fontSize: 11 }}>Yalnızca bu sohbet için okunur, Dosya Arşivine kaydedilmez.</div>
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
            placeholder="ZETA'ya sor… (malzeme, rapor, test, TTR)"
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
                title="Dosya veya klasör ekle (arşive kaydedilmez)"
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
            <div ref={modelRef} className="zeta-atac-sar">
              <button
                type="button"
                className="zeta-model-btn"
                disabled={yukleniyor}
                aria-label="ZETA model seviyesi"
                onClick={() => { setModelMenuAcik((v) => !v); setAtacAcik(false); setKotaAcik(false) }}
              >
                <span>{SEVIYELER.find((x) => x.id === seviye)?.ad ?? 'Hızlı'}</span>
                <I n="chevron-down" s={12} />
              </button>
              {modelMenuAcik && (
                <div className="zeta-model-menu" role="menu">
                  {SEVIYELER.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitem"
                      className={seviye === opt.id ? 'aktif' : ''}
                      onClick={() => {
                        setSeviye(opt.id)
                        try { localStorage.setItem(SEVIYE_ANAHTAR, opt.id) } catch { /* */ }
                        window.dispatchEvent(new Event('alfaeta-tercih-degisti'))
                        setModelMenuAcik(false)
                      }}
                    >
                      <div className="zeta-model-ad">
                        <b>{opt.ad}</b>
                        {seviye === opt.id && <I n="check" s={13} c="var(--ton)" />}
                      </div>
                      <span>{opt.aciklama}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span style={{ flex: 1 }} />
            {kaynak === 'yerel' ? (
              <span className="etk" style={{ fontSize: 11 }}>Yerel arama</span>
            ) : (() => {
              const ust = limit ?? 20
              const kullanilan = kalan !== undefined ? Math.max(0, ust - kalan) : 0
              const yuzde = Math.min(100, Math.round((kullanilan / Math.max(1, ust)) * 100))
              const renk = yuzde >= 90 ? '#E5484D' : yuzde >= 70 ? '#E07B39' : '#2E9E5B'
              const cevre = 2 * Math.PI * 7
              const bosluk = cevre * (1 - yuzde / 100)
              return (
                <div ref={kotaRef} className="zeta-atac-sar">
                  <button
                    type="button"
                    className="ikon-btn zeta-kota-btn"
                    title={`Günlük kullanım: %${yuzde} (${kullanilan}/${ust})`}
                    aria-label="ZETA kullanım limitleri"
                    onClick={() => { setKotaAcik((v) => !v); setAtacAcik(false); setModelMenuAcik(false) }}
                  >
                    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                      <circle cx="9" cy="9" r="7" fill="none" stroke="var(--cizgi)" strokeWidth="2.2" />
                      <circle
                        cx="9"
                        cy="9"
                        r="7"
                        fill="none"
                        stroke={renk}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray={cevre}
                        strokeDashoffset={bosluk}
                        transform="rotate(-90 9 9)"
                      />
                    </svg>
                  </button>
                  {kotaAcik && (
                    <div className="zeta-kota-kart" role="dialog" aria-label="Kullanım limitleri">
                      <div className="zeta-kota-ust">
                        <b>Kullanım limitleri</b>
                        <span>{modelEtiket(aktifModel)}</span>
                      </div>
                      <div className="zeta-kota-satir">
                        <div className="zeta-kota-meta">
                          <span>Günlük limit</span>
                          <span>00:00&apos;da yenilenir</span>
                          <b>%{yuzde}</b>
                        </div>
                        <div className="zeta-kota-bar">
                          <div style={{ width: `${yuzde}%`, background: renk }} />
                        </div>
                        <div className="zeta-kota-alt-not">
                          {kalan !== undefined ? `${kullanilan} / ${ust} soru kullanıldı · ${kalan} hak kaldı` : `Günlük ${ust} soru hakkın var`}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })()}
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
        <div className="zeta-dipnot">ZETA hata yapabilir · Sohbetin yalnızca sana özeldir.</div>
      </form>
      </aside>
    </>
  )
}
