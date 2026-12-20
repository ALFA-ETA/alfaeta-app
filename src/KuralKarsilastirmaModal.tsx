// TEKNOFEST Kurallar Kitapçığı — Eski vs. Yeni Karşılaştırma Penceresi ve Genel Sohbet Duyuru Kartı
import { useEffect, useState } from 'react'
import type { KuralGuncellemeOzet } from './data/demo'
import { ONLINE, sb } from './online'
import { useS } from './store'
import { I, Pencere, Rozet } from './ui'

export interface KuralDegisiklikKayit {
  kategori: 'elektronik' | 'mekanik' | 'kompozit' | 'idari'
  bolum: string
  onem: 'kritik' | 'orta' | 'bilgi'
  baslik: string
  eski: string
  yeni: string
  etki: string
}

interface KuralBelgeLink {
  id: string
  baslik: string
  url: string
  oncekiUrl?: string
  durum: 'yeni' | 'guncellendi'
}

interface KuralGuncellemeDetay {
  id: string
  sezon: string
  onceki_sezon?: string | null
  baslik: string
  ozet: string
  degisiklikler: KuralDegisiklikKayit[]
  belgeler: KuralBelgeLink[]
  elektronik_pr_url?: string | null
  olusturma?: string
}

const KATEGORI_ETIKET: Record<string, { ad: string; renk: string }> = {
  tumu: { ad: 'Tümü', renk: '#6B7280' },
  elektronik: { ad: 'Elektronik', renk: '#2E9E5B' },
  mekanik: { ad: 'Mekanik', renk: '#3E7BE0' },
  kompozit: { ad: 'Kompozit', renk: '#E0782E' },
  idari: { ad: 'İdari & Rapor', renk: '#8E6B4A' },
}

const ONEM_RENK: Record<KuralDegisiklikKayit['onem'], { ad: string; renk: string }> = {
  kritik: { ad: 'Kritik', renk: '#E0313B' },
  orta: { ad: 'Orta', renk: '#E0782E' },
  bilgi: { ad: 'Bilgi', renk: '#6B7280' },
}

export function zetaKuralSor(s: ReturnType<typeof useS>, ozet: KuralGuncellemeOzet) {
  const soru = `${ozet.sezon} TEKNOFEST kurallarında geçen seneye göre neler değişti? Özellikle benim birimimi ilgilendiren kritik maddeleri ve yapmamız gerekenleri özetle.`
  try { sessionStorage.setItem('alfaeta-zeta-ilk-soru', soru) } catch { /* */ }
  s.katmanAc('zeta')
  window.dispatchEvent(new CustomEvent('alfaeta-zeta-soru', { detail: soru }))
}

export function KuralGuncellemeKarti({
  ozet,
  karsilastirAc,
}: {
  ozet: KuralGuncellemeOzet
  karsilastirAc: () => void
}) {
  const s = useS()
  const donem = ozet.oncekiSezon && ozet.oncekiSezon !== ozet.sezon
    ? `${ozet.oncekiSezon} → ${ozet.sezon}`
    : `${ozet.sezon} Revizyonu`

  return (
    <div
      className="blok"
      style={{
        marginTop: 6,
        maxWidth: 560,
        borderLeft: '3px solid #E0313B',
        padding: '12px 14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
        <Rozet c="#E0313B"><I n="bell" s={11} /> YENİ KURALLAR</Rozet>
        <Rozet c="#6B7280">{donem}</Rozet>
        {ozet.kritikSayisi > 0 && (
          <Rozet c="#E0782E"><I n="alert" s={11} /> {ozet.kritikSayisi} kritik</Rozet>
        )}
        {ozet.degisiklikSayisi > 0 && (
          <span className="etk" style={{ marginLeft: 'auto' }}>{ozet.degisiklikSayisi} değişiklik</span>
        )}
      </div>

      <div style={{ fontWeight: 650, fontSize: 14.5, marginBottom: 4 }}>{ozet.baslik}</div>
      <div className="secilebilir" style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--yazi2)', marginBottom: 10 }}>
        {ozet.ozet}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="btn kucuk" onClick={karsilastirAc}>
          <I n="file-text" s={13} /> Geçen seneye göre neler değişti?
        </button>
        <button type="button" className="btn ince kucuk" onClick={() => zetaKuralSor(s, ozet)}>
          <I n="sparkles" s={13} /> ZETA&apos;ya sor
        </button>
        {ozet.elektronikPrUrl && (
          <a
            href={ozet.elektronikPrUrl}
            target="_blank"
            rel="noreferrer"
            className="btn ince kucuk"
            style={{ textDecoration: 'none' }}
          >
            <I n="git-pull-request" s={13} /> Elektronik PR
          </a>
        )}
      </div>
    </div>
  )
}

export function KuralKarsilastirmaModal({
  ozet,
  kapat,
}: {
  ozet: KuralGuncellemeOzet
  kapat: () => void
}) {
  const s = useS()
  const [yukleniyor, setYukleniyor] = useState(true)
  const [detay, setDetay] = useState<KuralGuncellemeDetay | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [filtre, setFiltre] = useState<string>('tumu')

  useEffect(() => {
    let iptal = false
    if (!ONLINE || !sb) {
      setDetay({
        id: ozet.id,
        sezon: ozet.sezon,
        onceki_sezon: ozet.oncekiSezon,
        baslik: ozet.baslik,
        ozet: ozet.ozet,
        degisiklikler: [],
        belgeler: [],
        elektronik_pr_url: ozet.elektronikPrUrl,
      })
      setYukleniyor(false)
      return
    }
    void sb
      .from('teknofest_kural_guncellemeleri')
      .select('*')
      .eq('id', ozet.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (iptal) return
        if (error) setHata(error.message)
        else if (data) setDetay(data as KuralGuncellemeDetay)
        else setHata('Karşılaştırma kaydı bulunamadı.')
        setYukleniyor(false)
      })
    return () => { iptal = true }
  }, [ozet])

  const degisiklikler = detay?.degisiklikler ?? []
  const gosterilen = filtre === 'tumu' ? degisiklikler : degisiklikler.filter((d) => d.kategori === filtre)
  const donem = (detay?.onceki_sezon ?? ozet.oncekiSezon) && (detay?.onceki_sezon ?? ozet.oncekiSezon) !== ozet.sezon
    ? `${detay?.onceki_sezon ?? ozet.oncekiSezon} → ${ozet.sezon}`
    : `${ozet.sezon} Güncellemesi`

  return (
    <Pencere kapat={kapat} genislik={760}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <Rozet c="#E0313B">{donem}</Rozet>
            <span className="etk">{degisiklikler.length} değişiklik tespit edildi</span>
          </div>
          <h3 style={{ margin: 0, fontSize: 17 }}>{detay?.baslik ?? ozet.baslik}</h3>
        </div>
        <button type="button" className="ikon-btn" onClick={kapat} aria-label="Kapat">
          <I n="x" s={17} />
        </button>
      </div>

      <p style={{ margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.55, color: 'var(--yazi2)' }}>
        {detay?.ozet ?? ozet.ozet}
      </p>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {Object.entries(KATEGORI_ETIKET).map(([k, info]) => {
          const sayi = k === 'tumu' ? degisiklikler.length : degisiklikler.filter((d) => d.kategori === k).length
          if (k !== 'tumu' && sayi === 0) return null
          const aktif = filtre === k
          return (
            <button
              key={k}
              type="button"
              className={`btn kucuk ${aktif ? '' : 'ince'}`}
              onClick={() => setFiltre(k)}
            >
              {info.ad} ({sayi})
            </button>
          )
        })}
      </div>

      <div style={{ maxHeight: '52vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
        {yukleniyor && <div className="etk" style={{ padding: 14 }}>Karşılaştırma yükleniyor…</div>}
        {hata && <div className="blok" style={{ color: '#E0313B' }}>{hata}</div>}
        {!yukleniyor && !hata && gosterilen.length === 0 && (
          <div className="blok etk">Bu kategoride listelenen kural değişikliği yok.</div>
        )}
        {gosterilen.map((d, i) => {
          const kat = KATEGORI_ETIKET[d.kategori] ?? KATEGORI_ETIKET.idari
          const onem = ONEM_RENK[d.onem] ?? ONEM_RENK.bilgi
          return (
            <div key={i} className="blok" style={{ padding: '11px 13px', borderLeft: `3px solid ${onem.renk}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                <Rozet c={onem.renk}>{onem.ad}</Rozet>
                <Rozet c={kat.renk}>{kat.ad}</Rozet>
                <span className="etk">{d.bolum}</span>
              </div>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>{d.baslik}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                <div style={{ background: 'var(--panel2)', borderRadius: 8, padding: '8px 10px' }}>
                  <div className="etk" style={{ fontSize: 11, marginBottom: 3 }}>Önceki kural</div>
                  <div className="secilebilir" style={{ fontSize: 13, lineHeight: 1.45 }}>{d.eski}</div>
                </div>
                <div style={{ background: 'color-mix(in srgb, #2E9E5B 8%, var(--panel2))', borderRadius: 8, padding: '8px 10px' }}>
                  <div className="etk" style={{ fontSize: 11, marginBottom: 3, color: '#2E9E5B' }}>Yeni kural</div>
                  <div className="secilebilir" style={{ fontSize: 13, lineHeight: 1.45 }}>{d.yeni}</div>
                </div>
              </div>
              {d.etki && (
                <div className="etk" style={{ fontSize: 12.5, lineHeight: 1.45 }}>
                  <b>Etki:</b> {d.etki}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {(detay?.belgeler?.length ?? 0) > 0 && (
        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--cizgi)' }}>
          <div className="etk" style={{ fontSize: 12, marginBottom: 6 }}>Güncellenen resmi belgeler</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {detay!.belgeler.map((b) => (
              <a
                key={b.id}
                href={b.url}
                target="_blank"
                rel="noreferrer"
                className="btn ince kucuk"
                style={{ textDecoration: 'none' }}
              >
                <I n="external-link" s={12} /> {b.baslik}
              </a>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, justifyContent: 'flex-end' }}>
        {(detay?.elektronik_pr_url ?? ozet.elektronikPrUrl) && (
          <a
            href={(detay?.elektronik_pr_url ?? ozet.elektronikPrUrl)!}
            target="_blank"
            rel="noreferrer"
            className="btn ince kucuk"
            style={{ textDecoration: 'none', marginRight: 'auto' }}
          >
            <I n="git-pull-request" s={13} /> alfaeta-elektronik PR&apos;ını aç
          </a>
        )}
        <button
          type="button"
          className="btn kucuk"
          onClick={() => { kapat(); zetaKuralSor(s, ozet) }}
        >
          <I n="sparkles" s={13} /> ZETA&apos;ya sor
        </button>
        <button type="button" className="btn ince kucuk" onClick={kapat}>Kapat</button>
      </div>
    </Pencere>
  )
}
