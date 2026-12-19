// ZETA Takım AI Asistanı penceresi: yalnızca takım işleri (malzeme, rapor, test, TTR, dosya arşivi).
import { useEffect, useRef, useState } from 'react'
import { useS } from './store'
import { I, Pencere, Rozet } from './ui'
import { zetaSor, type ZetaMesaj } from './zeta'

const ORNEKLER = [
  'Eksik veya azalan malzemeler neler?',
  'Açık arıza kayıtlarını özetle',
  'TTR\'de bekleyen bölümler hangileri?',
  'Son haftalık raporları özetle',
]

export default function ZetaAsistan({ kapat }: { kapat: () => void }) {
  const s = useS()
  const { veri, ben } = s
  const [soru, setSoru] = useState('')
  const [yukleniyor, setYukleniyor] = useState(false)
  const [kalan, setKalan] = useState<number | undefined>(undefined)
  const [limit, setLimit] = useState<number | undefined>(undefined)
  const [kaynak, setKaynak] = useState<'ai' | 'yerel' | null>(null)
  const [mesajlar, setMesajlar] = useState<ZetaMesaj[]>([
    {
      rol: 'assistant',
      metin: 'Merhaba! Ben ZETA. Malzeme listesi (üstünkörü tarif ettiğin parçalar dahil), raporlar, test/arıza günlüğü, TTR ve dosya arşivi hakkında sorularını yanıtlayabilirim.',
    },
  ])
  const altRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    altRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mesajlar.length, yukleniyor])

  const gonder = async (metin?: string) => {
    const q = (metin ?? soru).trim()
    if (!q || yukleniyor) return
    const yeniGecmis: ZetaMesaj[] = [...mesajlar, { rol: 'user', metin: q }]
    setMesajlar(yeniGecmis)
    setSoru('')
    setYukleniyor(true)
    try {
      const r = await zetaSor(q, 'genel', veri, ben?.birim, mesajlar.slice(1))
      setKaynak(r.kaynak)
      if (r.kalan !== undefined) setKalan(r.kalan)
      if (r.limit !== undefined) setLimit(r.limit)
      setMesajlar((once) => [...once, { rol: 'assistant', metin: r.cevap }])
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <Pencere
      kapat={kapat}
      genislik={640}
      style={{
        width: 'min(640px, calc(100vw - 40px))',
        height: 'min(78vh, 660px)',
        padding: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 48px 12px 18px', borderBottom: '1px solid var(--cizgi)', flexShrink: 0 }}>
        <span className="av bot-av" style={{ width: 38, height: 38 }}><img src="/zeta-logo.webp" alt="ZETA" /></span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <b style={{ fontSize: 15 }}>ZETA</b>
            <span className="bot-rozet" style={{ marginLeft: 0 }}><I n="check" s={10} /> BOT</span>
            {kaynak === 'ai' && <Rozet c="#2E9E5B"><I n="sparkles" s={10} /> AI Aktif</Rozet>}
            {kaynak === 'yerel' && <Rozet c="#8E8E93">Yerel arama</Rozet>}
          </div>
          <div className="etk" style={{ fontSize: 12 }}>Alfa Eta Elektrikli Araç Takımının AI Asistanı · Sadece takım işleri</div>
        </div>
        {kalan !== undefined && (
          <span className="etk" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>Günlük hak: <b>{kalan}</b>{limit ? `/${limit}` : ''}</span>
        )}
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {mesajlar.map((m, i) => (
          <div
            key={i}
            style={{
              alignSelf: m.rol === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '86%',
              padding: '9px 13px',
              borderRadius: m.rol === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
              background: m.rol === 'user' ? 'var(--ton)' : 'var(--dolgu)',
              color: m.rol === 'user' ? '#fff' : 'var(--yazi)',
              fontSize: 13.5,
              lineHeight: 1.5,
              whiteSpace: 'pre-line',
            }}
          >
            {m.metin}
          </div>
        ))}
        {yukleniyor && (
          <div style={{ alignSelf: 'flex-start', padding: '9px 13px', borderRadius: 12, background: 'var(--dolgu)', fontSize: 13, color: 'var(--soluk)' }}>
            ZETA düşünüyor…
          </div>
        )}
        {mesajlar.length === 1 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            {ORNEKLER.map((o) => (
              <button key={o} type="button" className="btn ince kucuk" style={{ fontSize: 12 }} onClick={() => void gonder(o)}>
                <I n="sparkles" s={12} /> {o}
              </button>
            ))}
          </div>
        )}
        <div ref={altRef} />
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); void gonder() }}
        style={{ display: 'flex', gap: 8, padding: '12px 16px', borderTop: '1px solid var(--cizgi)', background: 'var(--panel)', flexShrink: 0 }}
      >
        <input
          className="alan"
          style={{ flex: 1 }}
          autoFocus
          disabled={yukleniyor}
          placeholder='Malzeme, rapor, test veya TTR hakkında sor…'
          value={soru}
          onChange={(e) => setSoru(e.target.value)}
        />
        <button className="btn" type="submit" disabled={yukleniyor || !soru.trim()}>
          <I n="send" s={14} /> Sor
        </button>
      </form>
    </Pencere>
  )
}
