// ZETA Takım AI Asistanı — Ana sayfayı daraltarak yanına oturan, sürüklenerek yeniden boyutlandırılabilen panel.
import { useEffect, useRef, useState } from 'react'
import { useS } from './store'
import { I } from './ui'
import { zetaPrAc, zetaSor, type ZetaMesaj, type ZetaMod } from './zeta'
import { otoBoyut, ZetaDusunuyor, ZetaKopyalaBtn, ZetaMetin } from './ZetaMetin'

const KOMUTLAR: { ad: string; soru: string; mod: ZetaMod }[] = [
  { ad: 'Eksik ve alınacak malzemeler', soru: 'Eksik, biten veya alınacak malzemeler hangileri?', mod: 'malzeme' },
  { ad: 'Bu haftaki çalışmalar ve görevlerim', soru: 'Yaklaşan takım çalışmalarını ve bekleyen görevlerimi özetle', mod: 'genel' },
  { ad: 'Açık arızaları ve testleri özetle', soru: 'Açık arıza kayıtlarını ve son testleri özetle', mod: 'genel' },
  { ad: 'TTR ilerleyişini kontrol et', soru: 'TTR\'de geciken veya bekleyen bölümler hangileri?', mod: 'genel' },
  { ad: 'Bu haftaki raporları özetle', soru: 'Son haftalık raporları kısaca özetle', mod: 'genel' },
]

const PROJE_KOMUTLAR: { ad: string; soru: string; mod: ZetaMod }[] = [
  { ad: 'Aracı ve son gelişmeleri analiz et', soru: 'Hem alfaeta-elektronik reposundaki DURUM.md ve kuralları hem uygulamadaki son test, arıza, rapor ve eksik malzemeleri birlikte incele: araçtaki en kritik riskler ve iyileştirme önerileri neler?', mod: 'proje' },
  { ad: 'Bölümümün DURUM.md\'sini özetle', soru: 'Bölümümün güncel DURUM.md kaydını, açık sorularını ve bekleyen işlerini özetle.', mod: 'proje' },
  { ad: 'Yaptıklarımı DURUM.md\'ye işle', soru: 'Bugün yaptıklarımı ve kararlarımı bölümümün DURUM.md dosyasına işlemek istiyorum; neleri güncellememiz gerektiğini sor.', mod: 'proje' },
  { ad: 'Yarışma kurallarına uygunluğu kontrol et', soru: 'Bölümümün DURUM.md kaydını aktif sezon elektrik kurallarıyla karşılaştır; eksik veya aykırı bir nokta var mı?', mod: 'proje' },
  { ad: 'Haberleşme hatları ve diğer bölümler', soru: 'ortak/haberlesme/hatlar.yaml ve diğer elektronik bölümleriyle benim bölümüm arasındaki bağlantıları ve uyum risklerini özetle.', mod: 'proje' },
]

const OTURUM_ONEK = 'alfaeta-zeta-gecmis'
const GENISLIK_ANAHTAR = 'alfaeta-zeta-genislik'
const VARSAYILAN_GENISLIK = 400
const MIN_GENISLIK = 310

interface YanSohbet { id: string; baslik: string; tarih: string; mesajlar: ZetaMesaj[] }

function sohbetleriOku(anahtar: string): YanSohbet[] {
  try {
    const ham = localStorage.getItem(anahtar)
    if (!ham) return []
    const d = JSON.parse(ham) as YanSohbet[]
    return Array.isArray(d) ? d : []
  } catch { return [] }
}

export default function ZetaAsistan({ kapat, zoom = 1 }: { kapat: () => void; zoom?: number }) {
  const s = useS()
  const { veri, ben, ayar } = s
  const oturumAnahtar = `${OTURUM_ONEK}:${ben?.id ?? 'demo'}`
  const projeYetki = ben?.birim === 'elektronik' || s.kaptan
  const [soru, setSoru] = useState('')
  const [mod, setMod] = useState<ZetaMod>('genel')
  const [yukleniyor, setYukleniyor] = useState(false)
  const [prYukleniyor, setPrYukleniyor] = useState<number | null>(null)
  const [kalan, setKalan] = useState<number | undefined>(undefined)
  const [limit, setLimit] = useState<number | undefined>(undefined)
  const [kaynak, setKaynak] = useState<'ai' | 'yerel' | null>(null)
  const [surukle, setSurukle] = useState(false)
  const [gecmisAcik, setGecmisAcik] = useState(false)
  const [genislik, setGenislik] = useState<number>(() => {
    const kayitli = Number(localStorage.getItem(GENISLIK_ANAHTAR))
    return Number.isFinite(kayitli) && kayitli >= MIN_GENISLIK ? kayitli : VARSAYILAN_GENISLIK
  })
  const [sohbetler, setSohbetler] = useState<YanSohbet[]>(() => sohbetleriOku(oturumAnahtar))
  const [aktifId, setAktifId] = useState<string | null>(() => sohbetleriOku(oturumAnahtar)[0]?.id ?? null)
  const mesajlar = sohbetler.find((x) => x.id === aktifId)?.mesajlar ?? []
  const [enAltta, setEnAltta] = useState(true)
  const istekNo = useRef(0)
  const govdeRef = useRef<HTMLDivElement>(null)
  const altRef = useRef<HTMLDivElement>(null)
  const girdiRef = useRef<HTMLTextAreaElement>(null)

  const maksGenislik = () => Math.max(MIN_GENISLIK, Math.min(720, Math.floor((window.innerWidth / zoom) * 0.58)))

  useEffect(() => {
    const pencereDegisti = () => setGenislik((g) => Math.max(MIN_GENISLIK, Math.min(maksGenislik(), g)))
    pencereDegisti()
    addEventListener('resize', pencereDegisti)
    return () => removeEventListener('resize', pencereDegisti)
  }, [zoom]) // eslint-disable-line react-hooks/exhaustive-deps

  const sohbetKaydet = (yeni: YanSohbet[]) => {
    setSohbetler(yeni)
    try { localStorage.setItem(oturumAnahtar, JSON.stringify(yeni.slice(0, 20))) } catch { /* */ }
  }

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.perde')) kapat()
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

  const gonder = async (metin?: string, ozelMod?: ZetaMod) => {
    const q = (metin ?? soru).trim()
    if (!q || yukleniyor) return
    const secMod = ozelMod ?? mod
    if (ozelMod) setMod(ozelMod)
    const simdi = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
    const kullaniciM: ZetaMesaj = { rol: 'user', metin: q }
    let hedefId = aktifId
    let guncel = sohbetler
    if (!hedefId || !sohbetler.some((x) => x.id === hedefId)) {
      hedefId = `zs-${Date.now().toString(36)}`
      guncel = [{ id: hedefId, baslik: q.slice(0, 40) + (q.length > 40 ? '…' : ''), tarih: simdi, mesajlar: [kullaniciM] }, ...sohbetler]
      setAktifId(hedefId)
    } else {
      guncel = sohbetler.map((x) => (x.id === hedefId ? { ...x, tarih: simdi, mesajlar: [...x.mesajlar, kullaniciM] } : x))
    }
    sohbetKaydet(guncel)
    const onceki = (guncel.find((x) => x.id === hedefId)?.mesajlar ?? []).slice(0, -1)
    setSoru('')
    if (girdiRef.current) girdiRef.current.style.height = 'auto'
    const no = ++istekNo.current
    setYukleniyor(true)
    try {
      const r = await zetaSor(q, secMod, veri, ben?.birim, onceki, ben?.id)
      if (istekNo.current !== no) return
      setKaynak(r.kaynak)
      if (r.kalan !== undefined) setKalan(r.kalan)
      if (r.limit !== undefined) setLimit(r.limit)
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
      const r = await zetaSor(sonKullanici.metin, mod, veri, ben?.birim, kesilmis.slice(0, -1), ben?.id)
      if (istekNo.current !== no) return
      setKaynak(r.kaynak)
      if (r.kalan !== undefined) setKalan(r.kalan)
      if (r.limit !== undefined) setLimit(r.limit)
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

  const modDegis = () => {
    setMod((m) => {
      if (m === 'genel') return 'malzeme'
      if (m === 'malzeme' && projeYetki) return 'proje'
      return 'genel'
    })
  }

  const yeniSohbet = () => {
    setAktifId(null)
    setGecmisAcik(false)
    setSoru('')
    setMod('genel')
    girdiRef.current?.focus()
  }

  const sohbetSil = (id: string) => {
    const kalanlar = sohbetler.filter((x) => x.id !== id)
    sohbetKaydet(kalanlar)
    if (aktifId === id) setAktifId(kalanlar[0]?.id ?? null)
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
        <button type="button" className="zeta-proje-hap" onClick={() => s.katmanAc('zeta-proje')}>
          Proje <I n="arrow-up-right" s={12} />
        </button>
        <button type="button" className="ikon-btn zeta-ust-btn" data-ipucu="Yeni görüşme" aria-label="Yeni görüşme" onClick={yeniSohbet}>
          <I n="square-pen" s={16} />
        </button>
        <button type="button" className="ikon-btn zeta-ust-btn" data-ipucu="Kapat" aria-label="Kapat" onClick={kapat}>
          <I n="x" s={17} />
        </button>
      </header>

      <div
        ref={govdeRef}
        className="zeta-govde"
        style={{ position: 'relative' }}
        onScroll={(e) => {
          const el = e.currentTarget
          setEnAltta(el.scrollHeight - el.scrollTop - el.clientHeight < 60)
        }}
      >
        {gecmisAcik && (
          <div className="zeta-gecmis-katman">
            <div className="zeta-gecmis-bas">
              <b>Sohbet geçmişin</b>
              <span className="etk" style={{ fontSize: 11 }}>Yalnızca bu cihazda</span>
            </div>
            <div className="zeta-thread-liste">
              {sohbetler.length === 0 && (
                <div className="etk" style={{ fontSize: 12.5, padding: '12px 6px' }}>Henüz kaydedilmiş sohbet yok.</div>
              )}
              {sohbetler.map((x) => (
                <div key={x.id} className={`zeta-thread ${x.id === aktifId ? 'aktif' : ''}`}>
                  <button type="button" className="zeta-thread-btn" onClick={() => { setAktifId(x.id); setGecmisAcik(false) }}>
                    <b>{x.baslik}</b>
                    <span>{x.tarih} · {x.mesajlar.length} mesaj</span>
                  </button>
                  <button type="button" className="zeta-thread-sil" title="Sil" aria-label="Sohbeti sil" onClick={() => sohbetSil(x.id)}>
                    <I n="x" s={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        {mesajlar.length === 0 ? (
          <div className="zeta-bos">
            {ben?.ad && <div className="zeta-selam">Merhaba {ben.ad.trim().split(/\s+/).length > 1 ? ben.ad.trim().split(/\s+/).slice(0, -1).join(' ') : ben.ad}!</div>}
            <h3>Sana nasıl yardımcı olabilirim?</h3>
            <div className="zeta-komutlar">
              {(mod === 'proje' ? PROJE_KOMUTLAR : KOMUTLAR).map((k) => (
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

      <form
        className="zeta-alt"
        style={{ position: 'relative' }}
        onSubmit={(e) => { e.preventDefault(); void gonder() }}
      >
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
        <div className="zeta-kutu">
          <textarea
            ref={girdiRef}
            autoFocus
            rows={1}
            disabled={yukleniyor}
            placeholder={mod === 'proje' ? 'alfaeta-elektronik için sor veya DURUM.md güncelle…' : "ZETA'ya sor… (malzeme, rapor, test, TTR)"}
            value={soru}
            onChange={(e) => { setSoru(e.target.value); otoBoyut(e.currentTarget) }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void gonder() }
            }}
          />
          <div className="zeta-kutu-alt">
            <button
              type="button"
              className={`zeta-mod-btn ${mod !== 'genel' ? 'aktif' : ''}`}
              onClick={modDegis}
              title="Odak modunu değiştir"
            >
              <I n={mod === 'proje' ? 'git-branch' : mod === 'malzeme' ? 'package' : 'sparkles'} s={12} />
              {mod === 'proje' ? 'Proje (GitHub)' : mod === 'malzeme' ? 'Sadece Malzeme' : 'Otomatik'}
            </button>
            {kalan !== undefined ? (
              <span className="etk" style={{ fontSize: 11 }}>{kalan}{limit ? `/${limit}` : ''} hak</span>
            ) : kaynak === 'yerel' ? (
              <span className="etk" style={{ fontSize: 11 }}>Yerel arama</span>
            ) : null}
            {yukleniyor ? (
              <button type="button" className="zeta-gonder durdur" onClick={durdur} title="Yanıtı durdur" aria-label="Durdur">
                <I n="square" s={11} />
              </button>
            ) : (
              <button
                type="submit"
                className="zeta-gonder"
                disabled={!soru.trim()}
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
