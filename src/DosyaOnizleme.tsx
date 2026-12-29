// Tam ekran dosya görüntüleyici: resim, video, PDF ve belgeler. Arşiv, bütün ekler ve TTR aynı görüntüleyiciyi açar.
// Dosyanın tamamının inmesi beklenmez: depodaki adres doğrudan gösterilir, tarayıcı parça parça yükler.
import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Ek } from './data/demo'
import { dosyaIndirRef, dosyaUrl } from './depo'
import { useS } from './store'
import { dosyaIkonu, I, useTarih } from './ui'
import GorselGoruntuleyici from './GorselGoruntuleyici'
import BelgeOnizleme from './BelgeOnizleme'
import { videoMu } from './medya'

const PdfGoruntuleyici = lazy(() => import('./PdfGoruntuleyici'))

export type Onizlenen = Ek & { yukleyen?: string; yukleyenAd?: string; tarih?: string; saat?: string }

/** liste verilirse ok tuşları ve kenardaki düğmelerle komşu dosyalara geçilir */
export default function DosyaOnizleme({ d: ilk, liste = [], kapat }: { d: Onizlenen; liste?: Onizlenen[]; kapat: () => void }) {
  const s = useS()
  const tr = useTarih()
  const [sira, setSira] = useState(() => liste.findIndex((x) => x.ref === ilk.ref))
  const d = liste[sira] ?? ilk
  const git = (n: number) => { if (sira >= 0 && liste[sira + n]) setSira(sira + n) }
  const [adres, setAdres] = useState<{ ref?: string; url: string | null }>({ url: null })
  const [hataRef, setHataRef] = useState<string>()
  const [yuklenenRef, setYuklenenRef] = useState<string>()
  const url = adres.ref === d.ref ? adres.url : null
  const video = videoMu(d.ad)
  const belge = !video && d.tur !== 'pdf' && d.tur !== 'gorsel'
  const hata = !d.ref || hataRef === d.ref || (adres.ref === d.ref && !adres.url)
  const [ik, c] = dosyaIkonu(d)

  useEffect(() => {
    let iptal = false
    if (d.ref) void dosyaUrl(d.ref).then((u) => { if (!iptal) setAdres({ ref: d.ref, url: u }) })
    return () => { iptal = true }
  }, [d.ref])

  useEffect(() => {
    // Alttaki pencere de Esc dinliyor: önce yalnız görüntüleyici kapanmalı
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'Escape') { e.stopImmediatePropagation(); kapat() }
      else if (e.key === 'ArrowLeft') git(-1)
      else if (e.key === 'ArrowRight') git(1)
    }
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true)
  })

  const indir = async () => {
    const r = await dosyaIndirRef(d.ref, d.ad)
    s.tost(r === 'yok' ? `${d.ad} bulunamadı` : r === 'tamam' ? `${d.ad} indirildi` : `Kaydedildi: İndirilenler/${r.split(/[\\/]/).pop()}`)
  }
  const kim = d.yukleyenAd ?? (d.yukleyen ? s.uye(d.yukleyen)?.ad : undefined)

  // Sohbet balonu gibi dönüşümlü kutuların içinden açılınca da ekranı kaplasın; tıklama alttaki satıra geçmesin
  return createPortal(
    <div className="oz" role="dialog" aria-label={d.ad} onClick={(e) => e.stopPropagation()}>
      <header className="oz-ust">
        <I n={ik} s={18} c={c} />
        <div className="oz-ad">
          <b>{d.ad}</b>
          <span>{[kim, d.tarih && `${tr.kisa(d.tarih)}${d.saat ? ` ${d.saat}` : ''}`, d.boyut].filter(Boolean).join(' · ')}</span>
        </div>
        {sira >= 0 && liste.length > 1 && <span className="oz-sira">{sira + 1} / {liste.length}</span>}
        <button type="button" className="oz-btn" title="İndir" aria-label="İndir" onClick={() => void indir()}><I n="download" s={18} /></button>
        <button type="button" className="oz-btn" title="Kapat (Esc)" aria-label="Kapat" onClick={kapat}><I n="x" s={20} /></button>
      </header>
      <div className={`oz-govde ${d.tur === 'pdf' ? 'pdf' : ''}`} key={d.ref}>
        {hata && <div className="oz-bilgi">{!d.ref ? 'Örnek kayıt, dosyası yok.' : video ? 'Bu video burada oynatılamıyor. İndirip açabilirsin.' : 'Dosya önizlenemedi. İstersen doğrudan indirebilirsin.'}</div>}
        {!hata && !url && <div className="oz-bilgi">Önizleme yükleniyor…</div>}
        {!hata && url && d.tur === 'pdf' && (
          <Suspense fallback={<div className="oz-bilgi">PDF görüntüleyici yükleniyor…</div>}>
            <PdfGoruntuleyici kaynak={url} />
          </Suspense>
        )}
        {!hata && url && video && <video src={url} controls autoPlay playsInline onError={() => setHataRef(d.ref)} />}
        {!hata && url && d.tur === 'gorsel' && (
          <>
            {yuklenenRef !== d.ref && <div className="oz-bilgi">Önizleme yükleniyor…</div>}
            <GorselGoruntuleyici>
              {(stil) => <img src={url} alt={d.ad} draggable={false} onLoad={() => setYuklenenRef(d.ref)} onError={() => setHataRef(d.ref)} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', ...stil }} />}
            </GorselGoruntuleyici>
          </>
        )}
        {!hata && url && belge && <BelgeOnizleme dosyaRef={d.ref!} ad={d.ad} />}
      </div>
      {sira > 0 && <button type="button" className="oz-ok sol" aria-label="Önceki dosya" onClick={() => git(-1)}><I n="chevron-left" s={22} /></button>}
      {sira >= 0 && sira < liste.length - 1 && <button type="button" className="oz-ok sag" aria-label="Sonraki dosya" onClick={() => git(1)}><I n="chevron-right" s={22} /></button>}
    </div>,
    document.body,
  )
}
