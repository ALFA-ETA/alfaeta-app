// Dosya Arşivi: sezon seçicisine bağlı değil, tek arşiv. Ağaç: Sezon > Birim (ve TTR) > Çalışma alanı.
// Rapor ekleri yükleyenin birimine ve (etiketi varsa) çalışma alanına kendiliğinden düşer.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { aktifSezon, ALT_SISTEMLER, birim, bugunStr, type BirimId, type DemoVeri, type Dosya } from '../data/demo'

const PdfGoruntuleyici = lazy(() => import('../PdfGoruntuleyici'))
import { yeniId } from '../hesap'
import { dosyaIndirRef, dosyaOku, dosyaYukle } from '../depo'
import { useS } from '../store'
import { Av, boyutYaz, DOSYA_IKON, dosyaTuru, I, Pencere, Sekme, Ust, useTarih } from '../ui'

const BIRIM_SIRA: BirimId[] = ['genel', 'elektronik', 'mekanik', 'kompozit', 'sosyal']
const KISA: Record<string, string> = { genel: 'Genel', elektronik: 'Elektronik', mekanik: 'Mekanik', kompozit: 'Kompozit', sosyal: 'Sosyal Medya', ttr: 'TTR ve resmi belgeler' }
interface Yol { sezon: string | null; birim: string | null; alan: string | null }

/** Dosyanın arşivdeki yeri */
export function dosyaYeri(v: DemoVeri, d: Dosya) {
  const sezon = d.sezon ?? aktifSezon(v).id
  const u = v.uyeler.find((x) => x.id === d.yukleyen)
  const bi = d.klasor === 'rapor' ? u?.birim ?? 'genel' : d.klasor
  const alanlar = (v.alanlar ?? ALT_SISTEMLER)[bi] ?? []
  const alan = d.alan ?? (d.klasor === 'rapor' ? u?.etiketler.find((e) => alanlar.includes(e)) : undefined)
  return { sezon, birim: bi, alan }
}

const KOTA_MB = 1000

export default function Arsiv() {
  const s = useS()
  const { ben, veri, t, ana } = s
  const tr = useTarih()
  const aktif = aktifSezon(veri)
  const [yol, setYol] = useState<Yol>({ sezon: aktif.id, birim: null, alan: null })
  const [acik, setAcik] = useState<string[]>([aktif.id])
  const [ara, setAra] = useState('')
  const [gorunum, setGorunum] = useState<'izgara' | 'liste'>('izgara')
  const [onizle, setOnizle] = useState<Dosya | null>(null)
  const dosyaRef = useRef<HTMLInputElement>(null)
  const sezonlar = [...veri.sezonlar].sort((a, b) => Number(b.aktif) - Number(a.aktif) || b.id.localeCompare(a.id))
  const yerler = useMemo(() => new Map(veri.dosyalar.map((d) => [d.id, dosyaYeri(veri, d)])), [veri])
  const uyar = (d: Dosya, y: Yol) => { const w = yerler.get(d.id)!; return (!y.sezon || w.sezon === y.sezon) && (!y.birim || w.birim === y.birim) && (!y.alan || w.alan === y.alan) }
  const say = (y: Yol) => veri.dosyalar.filter((d) => uyar(d, y)).length
  const q = ara.trim().toLocaleLowerCase('tr')
  const liste = veri.dosyalar.filter((d) => (q ? d.ad.toLocaleLowerCase('tr').includes(q) : uyar(d, yol))).sort((a, b) => b.tarih.localeCompare(a.tarih))
  const alanlar = (bi: string) => (bi === 'ttr' || bi === 'genel' ? [] : (veri.alanlar ?? ALT_SISTEMLER)[bi] ?? [])
  const sezonAd = (id: string) => veri.sezonlar.find((z) => z.id === id)?.ad ?? id
  const yolYazi = (d: Dosya) => { const w = yerler.get(d.id)!; return [sezonAd(w.sezon), KISA[w.birim] ?? w.birim, w.alan].filter(Boolean).join(' › ') }
  // Yükleme: bir birim (ya da alan) klasörü seçiliyken. Geçmiş sezonlara sadece takım kaptanı yükler.
  const yuklenebilir = !!yol.sezon && !!yol.birim && (ana || ((yol.birim === ben!.birim || yol.birim === 'genel') && yol.sezon === aktif.id))
  const [yukleniyor, setYukleniyor] = useState(0)
  // Kayıtlardaki boyut yazılarından toplam kullanım (MB). Ücretsiz Supabase Storage kotası 1 GB.
  const kullanilan = veri.dosyalar.reduce((t, d) => {
    const m = /([\d.,]+)\s*(KB|MB|GB)/i.exec(d.boyut ?? ''); if (!m) return t
    const n = parseFloat(m[1].replace(',', '.')); const b = m[2].toUpperCase()
    return t + (b === 'GB' ? n * 1000 : b === 'KB' ? n / 1000 : n)
  }, 0)
  const yukle = async (f: FileList | null) => {
    if (!yol.sezon || !yol.birim) return
    const dosyalar = [...(f ?? [])]; if (!dosyalar.length) return
    const y = { ...yol }
    setYukleniyor(dosyalar.length)
    const l: Dosya[] = []
    for (const [i, x] of dosyalar.entries()) {
      try {
        const ref = await dosyaYukle(x, x.name, ['arsiv', y.sezon, y.birim, y.alan].filter(Boolean).join('/'))
        let ozet: string | undefined
        if (/\.(txt|md|csv|json|c|h|cpp|py|ts|tsx|js|ino)$/i.test(x.name) && x.size <= 512_000) {
          try { ozet = (await x.text()).replace(/\s+/g, ' ').trim().slice(0, 1200) || undefined } catch { /* okunamadı */ }
        }
        l.push({ id: yeniId('f') + i, ad: x.name, klasor: y.birim!, tur: dosyaTuru(x.name), boyut: boyutYaz(x.size), ref, yukleyen: ben!.id, tarih: bugunStr(), sezon: y.sezon!, alan: y.alan ?? undefined, ...(ozet ? { ozet } : {}) })
      } catch (e) { s.tost(`${x.name}: ${e instanceof Error ? e.message : String(e)}`) }
      setYukleniyor(dosyalar.length - i - 1)
    }
    setYukleniyor(0)
    if (!l.length) return
    s.guncelle((v) => ({ ...v, dosyalar: [...l, ...v.dosyalar] }))
    s.kaydet('dosya', `Dosya Arşivi'ne ${l.length} dosya yükledi`, [sezonAd(y.sezon!), KISA[y.birim!], y.alan].filter(Boolean).join(' › '))
    s.tost(`${l.length} dosya yüklendi`)
  }
  const dosyaIndir_ = async (d: Dosya, hazirBlob?: Blob | null) => {
    if (hazirBlob) {
      const { dosyaIndir } = await import('../xlsx')
      const yol = await dosyaIndir(d.ad, hazirBlob)
      s.tost(yol ? `Kaydedildi: İndirilenler/${yol.split(/[\\/]/).pop()}` : `${d.ad} indirildi`)
      return
    }
    const r = await dosyaIndirRef(d.ref, d.ad)
    if (r === 'yok') s.tost(d.ref ? `${d.ad} bulunamadı` : `${d.ad} örnek kayıt, dosyası yok`)
    else s.tost(r === 'tamam' ? `${d.ad} indirildi` : `Kaydedildi: İndirilenler/${r.split(/[\\/]/).pop()}`)
  }
  const dosyaAc = async (d: Dosya) => {
    if (d.tur === 'pdf' || d.tur === 'gorsel') {
      if (!d.ref) { s.tost(`${d.ad} örnek kayıt, dosyası yok`); return }
      setOnizle(d)
      return
    }
    await dosyaIndir_(d)
  }
  const ac = (k: string) => setAcik((a) => (a.includes(k) ? a : [...a, k]))
  const katla = (k: string) => setAcik((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]))
  const git = (y: Yol) => { setYol(y); setAra(''); if (y.sezon) ac(y.sezon); if (y.sezon && y.birim) ac(`${y.sezon}/${y.birim}`) }
  const Dugum = ({ y, ad, ikon, renk, derinlik, acKey, cocuk }: { y: Yol; ad: string; ikon: string; renk: string; derinlik: number; acKey?: string; cocuk?: boolean }) => {
    const secili = !q && yol.sezon === y.sezon && yol.birim === y.birim && yol.alan === y.alan
    const n = say(y)
    return (
      <div className={`ar-dugum ${secili ? 'secili' : ''}`} style={{ paddingLeft: 6 + derinlik * 14 }}>
        {cocuk ? <button className="ar-ok" aria-label="Aç/kapat" onClick={() => katla(acKey!)}><I n="chevron-right" s={13} style={{ transform: acik.includes(acKey!) ? 'rotate(90deg)' : undefined, transition: 'transform .12s' }} /></button> : <span className="ar-ok" />}
        <button className="ar-ad" onClick={() => git(y)}><I n={ikon} s={15} c={renk} /><span>{ad}</span>{n > 0 && <span className="etk">{n}</span>}</button>
      </div>
    )
  }
  const yolParca: [string, Yol][] = yol.sezon ? [[sezonAd(yol.sezon), { sezon: yol.sezon, birim: null, alan: null }]] : []
  if (yol.sezon && yol.birim) yolParca.push([KISA[yol.birim] ?? yol.birim, { ...yol, alan: null }])
  if (yol.alan) yolParca.push([yol.alan, yol])
  return (
    <>
      <Ust baslik={t('Dosya Arşivi')} alt={`${veri.dosyalar.length} dosya · ${veri.sezonlar.length} sezon`}>
        <div className="sag" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div className="yazma" style={{ padding: '3px 10px', width: 240 }}><I n="search" s={14} c="var(--soluk)" /><input placeholder="Tüm sezonlarda ara" value={ara} onChange={(e) => setAra(e.target.value)} /></div>
          <Sekme secenek={[['izgara', t('Kart')], ['liste', t('Liste')]]} deger={gorunum} degis={setGorunum} />
          <button className="btn" disabled={!yuklenebilir || yukleniyor > 0} onClick={() => dosyaRef.current?.click()} title={yuklenebilir ? 'Seçili klasöre yükle' : 'Önce yetkin olan bir birim ya da çalışma alanı klasörü seç'}><I n="upload" s={15} /> {yukleniyor ? `Yükleniyor (${yukleniyor})…` : t('Yükle')}</button>
          <input ref={dosyaRef} type="file" multiple hidden onChange={(e) => { void yukle(e.target.files); e.target.value = '' }} />
        </div>
      </Ust>
      <div className="icerik">
        <div className="izgara" style={{ gridTemplateColumns: '250px 1fr' }}>
          <div className="izgara" style={{ gap: 12, alignSelf: 'start' }}>
            <div className="blok ar-agac">
              {sezonlar.map((z) => (
                <div key={z.id}>
                  <Dugum y={{ sezon: z.id, birim: null, alan: null }} ad={`${z.ad}${z.aktif ? '' : ''}`} ikon={z.aktif ? 'folder-open' : 'archive'} renk={z.aktif ? '#2E9E5B' : '#8E8E93'} derinlik={0} acKey={z.id} cocuk />
                  {acik.includes(z.id) && [...BIRIM_SIRA, 'ttr'].map((bi) => {
                    const al = alanlar(bi); const k = `${z.id}/${bi}`
                    return (
                      <div key={bi}>
                        <Dugum y={{ sezon: z.id, birim: bi, alan: null }} ad={KISA[bi]} ikon={bi === 'ttr' ? 'scroll-text' : 'folder'} renk={bi === 'ttr' ? '#C9A227' : birim(bi as BirimId).renk} derinlik={1} acKey={k} cocuk={al.length > 0} />
                        {acik.includes(k) && al.map((a) => <Dugum key={a} y={{ sezon: z.id, birim: bi, alan: a }} ad={a} ikon="folder" renk="var(--soluk)" derinlik={2} />)}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
            <div className="blok">
              <div className="etk" style={{ fontWeight: 600 }}>DEPOLAMA</div>
              <div className="cubuk" style={{ margin: '8px 0 6px' }}><i style={{ width: `${Math.min(100, Math.max(1, (kullanilan / KOTA_MB) * 100))}%`, background: kullanilan > KOTA_MB * 0.85 ? '#E0313B' : undefined }} /></div>
              <div className="etk">{kullanilan >= 1000 ? `${(kullanilan / 1000).toFixed(1).replace('.', ',')} GB` : `${Math.round(kullanilan)} MB`} / 1 GB kullanıldı. Dosya başına en çok 50 MB; videolar YouTube'a, fotoğraflar küçültülerek saklanır. Rapor ekleri yazanın birimine ve çalışma alanına kendiliğinden düşer.</div>
            </div>
          </div>
          <div>
            <div className="ar-yol">
              {q ? <span><I n="search" s={14} /> "{ara.trim()}" için tüm sezonlarda {liste.length} sonuç</span> : (
                <><button onClick={() => git({ sezon: null, birim: null, alan: null })}>Arşiv</button>
                  {yolParca.map(([a, y]) => <span key={a} style={{ display: 'contents' }}><I n="chevron-right" s={13} c="var(--soluk)" /><button onClick={() => git(y)}>{a}</button></span>)}</>
              )}
            </div>
            {liste.length === 0 && <div className="blok bos">{q ? 'Eşleşen dosya yok.' : yuklenebilir ? 'Bu klasör boş. Yükle düğmesiyle dosya ekleyebilirsin.' : 'Bu klasörde dosya yok.'}</div>}
            {gorunum === 'izgara' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 10 }}>
                {liste.map((d) => {
                  const [ik, c] = DOSYA_IKON[d.tur]
                  return (
                    <button key={d.id} className="dosya-kart" onClick={() => void dosyaAc(d)}>
                      <div style={{ height: 74, borderRadius: 9, display: 'grid', placeItems: 'center', position: 'relative', background: `color-mix(in srgb, ${c} 10%, var(--panel2))` }}>
                        <I n={ik} s={30} c={c} w={1.6} />
                        {d.etiket && <span className={`dosya-etiket ${d.etiket === 'Eski tasarım' ? 'eski' : d.etiket === 'Güncel' ? 'guncel' : ''}`}>{d.etiket}</span>}
                      </div>
                      <b style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.ad}</b>
                      <div className="etk" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Av u={s.uye(d.yukleyen)} s={16} />{s.uye(d.yukleyen)?.ad.split(' ')[0]} · {tr.kisa(d.tarih)}<span style={{ marginLeft: 'auto' }}>{d.boyut}</span></div>
                      {(q || !yol.birim) && <div className="etk" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><I n="folder" s={11} /> {yolYazi(d)}</div>}
                      {d.rapor && <div className="etk" style={{ color: '#8E6BD6' }}><I n="file-text" s={11} /> Rapordan</div>}
                    </button>
                  )
                })}
              </div>
            ) : liste.length > 0 && (
              <div className="blok" style={{ padding: '4px 14px' }}>
                <table className="tablo"><thead><tr><th>Ad</th><th>Klasör</th><th>Yükleyen</th><th>Tarih</th><th>Boyut</th></tr></thead>
                  <tbody>{liste.map((d) => { const [ik, c] = DOSYA_IKON[d.tur]; return (
                    <tr key={d.id} onClick={() => void dosyaAc(d)} style={{ cursor: 'pointer' }}><td><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><I n={ik} s={15} c={c} /><b style={{ fontWeight: 550 }}>{d.ad}</b>{d.etiket && <span className={`dosya-etiket-satir ${d.etiket === 'Eski tasarım' ? 'eski' : d.etiket === 'Güncel' ? 'guncel' : ''}`}>{d.etiket}</span>}</span></td><td className="etk">{yolYazi(d)}</td><td>{s.uye(d.yukleyen)?.ad}</td><td className="etk">{tr.kisa(d.tarih)}</td><td className="etk">{d.boyut}</td></tr>
                  ) })}</tbody></table>
              </div>
            )}
          </div>
        </div>
      </div>
      {onizle && <DosyaOnizleme d={onizle} kapat={() => setOnizle(null)} indir={(b) => void dosyaIndir_(onizle, b)} />}
    </>
  )
}

function DosyaOnizleme({ d, kapat, indir }: { d: Dosya; kapat: () => void; indir: (blob?: Blob | null) => void }) {
  const s = useS()
  const tr = useTarih()
  const [url, setUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [durum, setDurum] = useState<'yukleniyor' | 'hazir' | 'hata'>('yukleniyor')
  const [tamEkran, setTamEkran] = useState(false)
  const [ik, c] = DOSYA_IKON[d.tur]

  useEffect(() => {
    let iptal = false
    let nesneUrl: string | null = null
    setDurum('yukleniyor')
    setUrl(null)
    setBlob(null)
    ;(async () => {
      if (!d.ref) { if (!iptal) setDurum('hata'); return }
      const b = await dosyaOku(d.ref)
      if (iptal) return
      if (!b) { setDurum('hata'); return }
      const tipli = d.tur === 'pdf' ? new Blob([b], { type: 'application/pdf' }) : b
      nesneUrl = URL.createObjectURL(tipli)
      setBlob(tipli)
      setUrl(nesneUrl)
      setDurum('hazir')
    })()
    return () => { iptal = true; if (nesneUrl) URL.revokeObjectURL(nesneUrl) }
  }, [d.ref, d.tur])

  return (
    <Pencere
      kapat={kapat}
      genislik={tamEkran ? 1600 : 1020}
      style={tamEkran ? {
        width: '100vw',
        maxWidth: '100vw',
        height: '100vh',
        maxHeight: '100vh',
        borderRadius: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        padding: 14,
      } : {
        width: 'min(1020px, calc(100vw - 48px))',
        height: 'min(88vh, 860px)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        padding: 18,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingRight: 36, flexShrink: 0 }}>
        <span style={{ width: 34, height: 34, borderRadius: 9, display: 'grid', placeItems: 'center', flexShrink: 0, background: `color-mix(in srgb, ${c} 14%, var(--panel2))` }}>
          <I n={ik} s={18} c={c} />
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <b style={{ display: 'block', fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.ad}</b>
          <div className="etk" style={{ fontSize: 12 }}>
            {s.uye(d.yukleyen)?.ad ?? 'Üye'} · {tr.kisa(d.tarih)} · {d.boyut}
          </div>
        </div>
        <button type="button" className="btn ince kucuk" title={tamEkran ? 'Tam ekrandan çık' : 'Tam ekran'} onClick={() => setTamEkran((v) => !v)}>
          <I n={tamEkran ? 'minimize' : 'maximize'} s={14} /> {tamEkran ? 'Küçült' : 'Tam ekran'}
        </button>
        <button type="button" className="btn kucuk" disabled={durum === 'yukleniyor'} onClick={() => indir(blob)}>
          <I n="download" s={14} /> İndir
        </button>
      </div>
      <div style={{ flex: 1, minHeight: 0, borderRadius: 10, overflow: 'hidden', background: '#1e1e22', border: '1px solid var(--cizgi)', display: 'grid', placeItems: 'center' }}>
        {durum === 'yukleniyor' && <div className="etk">Önizleme yükleniyor…</div>}
        {durum === 'hata' && <div className="etk">Dosya önizlenemedi. İstersen doğrudan indirebilirsin.</div>}
        {durum === 'hazir' && blob && d.tur === 'pdf' && (
          <Suspense fallback={<div className="etk">PDF görüntüleyici yükleniyor…</div>}>
            <PdfGoruntuleyici blob={blob} tamEkran={tamEkran} tamEkranDegis={() => setTamEkran((v) => !v)} />
          </Suspense>
        )}
        {durum === 'hazir' && url && d.tur === 'gorsel' && (
          <img src={url} alt={d.ad} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
        )}
      </div>
    </Pencere>
  )
}
