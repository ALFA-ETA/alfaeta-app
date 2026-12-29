// Resim, PDF ve video önizleme penceresi: arşiv ve bütün ekler (rapor, sohbet, test, TTR) aynı pencereyi açar.
// Dosyanın tamamının inmesi beklenmez: depodaki adres doğrudan gösterilir, tarayıcı parça parça yükler.
import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Ek } from './data/demo'
import { dosyaIndirRef, dosyaUrl } from './depo'
import { useS } from './store'
import { dosyaIkonu, I, Pencere, useTarih } from './ui'
import GorselGoruntuleyici from './GorselGoruntuleyici'
import { videoMu } from './medya'

const PdfGoruntuleyici = lazy(() => import('./PdfGoruntuleyici'))

export type Onizlenen = Ek & { yukleyen?: string; yukleyenAd?: string; tarih?: string; saat?: string }

export default function DosyaOnizleme({ d, kapat }: { d: Onizlenen; kapat: () => void }) {
  const s = useS()
  const tr = useTarih()
  const [url, setUrl] = useState<string | null>(null)
  const [hata, setHata] = useState(false)
  const [yuklendi, setYuklendi] = useState(false)
  const [tamEkran, setTamEkran] = useState(false)
  const [ik, c] = dosyaIkonu(d)
  const video = videoMu(d.ad)

  useEffect(() => {
    let iptal = false
    setUrl(null); setHata(false); setYuklendi(false)
    void (d.ref ? dosyaUrl(d.ref) : Promise.resolve(null)).then((u) => { if (!iptal) { if (u) setUrl(u); else setHata(true) } })
    return () => { iptal = true }
  }, [d.ref])

  const indir = async () => {
    const r = await dosyaIndirRef(d.ref, d.ad)
    s.tost(r === 'yok' ? `${d.ad} bulunamadı` : r === 'tamam' ? `${d.ad} indirildi` : `Kaydedildi: İndirilenler/${r.split(/[\\/]/).pop()}`)
  }
  const kim = d.yukleyenAd ?? (d.yukleyen ? s.uye(d.yukleyen)?.ad : undefined)

  // Sohbet balonu gibi dönüşümlü kutuların içinden açılınca da ekranı kaplasın; tıklama alttaki satıra geçmesin
  return createPortal(
    <div onClick={(e) => e.stopPropagation()}>
      <Pencere kapat={kapat} sinif={`onizleme ${tamEkran ? 'tam' : ''}`} genislik={1020} style={{ width: undefined }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingRight: 36, flexShrink: 0 }}>
          <span style={{ width: 34, height: 34, borderRadius: 9, display: 'grid', placeItems: 'center', flexShrink: 0, background: `color-mix(in srgb, ${c} 14%, var(--panel2))` }}>
            <I n={ik} s={18} c={c} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <b style={{ display: 'block', fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.ad}</b>
            <div className="etk" style={{ fontSize: 12 }}>{[kim, d.tarih && `${tr.kisa(d.tarih)}${d.saat ? ` ${d.saat}` : ''}`, d.boyut].filter(Boolean).join(' · ')}</div>
          </div>
          {d.tur !== 'pdf' && !video && (
            <button type="button" className="btn ince kucuk tam-ekran-btn" title={tamEkran ? 'Tam ekrandan çık' : 'Tam ekran'} onClick={() => setTamEkran((v) => !v)}>
              <I n={tamEkran ? 'minimize' : 'maximize'} s={14} /> {tamEkran ? 'Küçült' : 'Tam ekran'}
            </button>
          )}
          <button type="button" className="btn kucuk" onClick={() => void indir()}><I n="download" s={14} /> İndir</button>
        </div>
        <div className="onizleme-kutu">
          {hata && <div className="etk" style={{ padding: 16, textAlign: 'center' }}>{video ? 'Bu video burada oynatılamıyor. İndirip açabilirsin.' : 'Dosya önizlenemedi. İstersen doğrudan indirebilirsin.'}</div>}
          {!hata && !url && <div className="etk">Önizleme yükleniyor…</div>}
          {!hata && url && d.tur === 'pdf' && (
            <Suspense fallback={<div className="etk">PDF görüntüleyici yükleniyor…</div>}>
              <PdfGoruntuleyici kaynak={url} tamEkran={tamEkran} tamEkranDegis={() => setTamEkran((v) => !v)} />
            </Suspense>
          )}
          {!hata && url && video && <video src={url} controls autoPlay playsInline onError={() => setHata(true)} style={{ maxWidth: '100%', maxHeight: '100%' }} />}
          {!hata && url && d.tur === 'gorsel' && (
            <>
              {!yuklendi && <div className="etk" style={{ gridArea: '1 / 1' }}>Önizleme yükleniyor…</div>}
              <div style={{ gridArea: '1 / 1', width: '100%', height: '100%', display: 'grid', minHeight: 0 }}>
                <GorselGoruntuleyici>
                  {(stil) => <img src={url} alt={d.ad} draggable={false} onLoad={() => setYuklendi(true)} onError={() => setHata(true)} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', ...stil }} />}
                </GorselGoruntuleyici>
              </div>
            </>
          )}
        </div>
      </Pencere>
    </div>,
    document.body,
  )
}
