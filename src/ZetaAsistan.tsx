// ZETA Takım AI Asistanı — Ana sayfayı daraltarak yanına oturan, sürüklenerek yeniden boyutlandırılabilen panel.
import { useEffect, useRef, useState } from 'react'
import { useS } from './store'
import { I } from './ui'
import { zetaPrAc, zetaSor, type ZetaMesaj, type ZetaMod } from './zeta'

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

const OTURUM_ONEK = 'alfaeta-zeta-sohbet'
const GENISLIK_ANAHTAR = 'alfaeta-zeta-genislik'
const VARSAYILAN_GENISLIK = 400
const MIN_GENISLIK = 310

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
  const [genislik, setGenislik] = useState<number>(() => {
    const kayitli = Number(localStorage.getItem(GENISLIK_ANAHTAR))
    return Number.isFinite(kayitli) && kayitli >= MIN_GENISLIK ? kayitli : VARSAYILAN_GENISLIK
  })
  const [mesajlar, setMesajlar] = useState<ZetaMesaj[]>(() => {
    try { return JSON.parse(sessionStorage.getItem(oturumAnahtar) ?? '[]') as ZetaMesaj[] } catch { return [] }
  })
  const altRef = useRef<HTMLDivElement>(null)
  const girdiRef = useRef<HTMLTextAreaElement>(null)

  const maksGenislik = () => Math.max(MIN_GENISLIK, Math.min(720, Math.floor((window.innerWidth / zoom) * 0.58)))

  useEffect(() => {
    const pencereDegisti = () => setGenislik((g) => Math.max(MIN_GENISLIK, Math.min(maksGenislik(), g)))
    pencereDegisti()
    addEventListener('resize', pencereDegisti)
    return () => removeEventListener('resize', pencereDegisti)
  }, [zoom]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try { sessionStorage.setItem(oturumAnahtar, JSON.stringify(mesajlar.slice(-24))) } catch { /* */ }
  }, [mesajlar, oturumAnahtar])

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

  const gonder = async (metin?: string, ozelMod?: ZetaMod) => {
    const q = (metin ?? soru).trim()
    if (!q || yukleniyor) return
    const secMod = ozelMod ?? mod
    if (ozelMod) setMod(ozelMod)
    setMesajlar((once) => [...once, { rol: 'user', metin: q }])
    setSoru('')
    setYukleniyor(true)
    try {
      const r = await zetaSor(q, secMod, veri, ben?.birim, mesajlar, ben?.id)
      setKaynak(r.kaynak)
      if (r.kalan !== undefined) setKalan(r.kalan)
      if (r.limit !== undefined) setLimit(r.limit)
      setMesajlar((once) => [...once, { rol: 'assistant', metin: r.cevap, ...(r.prOneri ? { prOneri: r.prOneri } : {}) }])
    } finally {
      setYukleniyor(false)
      setTimeout(() => girdiRef.current?.focus(), 40)
    }
  }

  const prGonder = async (index: number) => {
    const m = mesajlar[index]
    if (!m?.prOneri || prYukleniyor !== null) return
    setPrYukleniyor(index)
    try {
      const r = await zetaPrAc(m.prOneri)
      if (!r.ok) {
        s.tost(r.hata)
        return
      }
      setMesajlar((once) => once.map((x, j) => (j === index ? { ...x, prSonuc: r.pr } : x)))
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
    setMesajlar([])
    setSoru('')
    setMod('genel')
    try { sessionStorage.removeItem(oturumAnahtar) } catch { /* */ }
    girdiRef.current?.focus()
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
        <span className="av bot-av" style={{ width: 24, height: 24 }}><img src="/zeta-logo.webp" alt="ZETA" /></span>
        <b style={{ fontSize: 13.5 }}>ZETA</b>
        <span className="bot-rozet" style={{ marginLeft: 0 }}>AI</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ikon-btn zeta-ust-btn" data-ipucu="Proje Modu (Tam ekran)" aria-label="ZETA Proje Moduna Geç" onClick={() => s.katmanAc('zeta-proje')}>
          <I n="maximize" s={15} />
        </button>
        <button type="button" className="ikon-btn zeta-ust-btn" data-ipucu="Yeni görüşme" aria-label="Yeni görüşme" onClick={yeniSohbet}>
          <I n="square-pen" s={16} />
        </button>
        <button type="button" className="ikon-btn zeta-ust-btn" data-ipucu="Kapat" aria-label="Kapat" onClick={kapat}>
          <I n="x" s={17} />
        </button>
      </header>

      <div className="zeta-govde">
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
            <button
              type="button"
              className="zeta-proje-gecis"
              onClick={() => s.katmanAc('zeta-proje')}
            >
              <span className="av bot-av" style={{ width: 28, height: 28 }}><img src="/zeta-logo.webp" alt="" /></span>
              <div>
                <b>ZETA Proje Moduna Geç ↗</b>
                <span>Tam ekran çalışma stüdyosu · GitHub & PDF/KiCad</span>
              </div>
            </button>
          </div>
        ) : (
          <div className="zeta-akis">
            {mesajlar.map((m, i) => (
              <div key={i} className={`zeta-balon ${m.rol}`}>
                {m.rol === 'assistant' && <span className="av bot-av" style={{ width: 22, height: 22, marginTop: 2 }}><img src="/zeta-logo.webp" alt="" /></span>}
                <div className="zeta-balon-ic">
                  {m.metin}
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
                    <div style={{ marginTop: 4 }}>
                      <button
                        type="button"
                        className="etk"
                        style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4, opacity: 0.7 }}
                        onClick={() => { void navigator.clipboard?.writeText(m.metin); s.tost('Yanıt kopyalandı') }}
                      >
                        <I n="copy" s={11} /> Kopyala
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {yukleniyor && (
              <div className="zeta-balon assistant">
                <span className="av bot-av" style={{ width: 22, height: 22, marginTop: 2 }}><img src="/zeta-logo.webp" alt="" /></span>
                <div className="zeta-balon-ic etk">Düşünüyor…</div>
              </div>
            )}
            <div ref={altRef} />
          </div>
        )}
      </div>

      <form
        className="zeta-alt"
        onSubmit={(e) => { e.preventDefault(); void gonder() }}
      >
        <div className="zeta-kutu">
          <textarea
            ref={girdiRef}
            autoFocus
            rows={2}
            disabled={yukleniyor}
            placeholder={mod === 'proje' ? 'alfaeta-elektronik için sor veya DURUM.md güncelle…' : "ZETA'ya sor… (malzeme, rapor, test, TTR)"}
            value={soru}
            onChange={(e) => setSoru(e.target.value)}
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
            <button
              type="submit"
              className="zeta-gonder"
              disabled={yukleniyor || !soru.trim()}
              aria-label="Gönder"
            >
              <I n="send" s={13} />
            </button>
          </div>
        </div>
        <div className="zeta-dipnot">ZETA hata yapabilir · Sohbetin yalnızca sana özeldir.</div>
      </form>
      </aside>
    </>
  )
}
