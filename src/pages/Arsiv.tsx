// Dosya Arşivi: sezon seçicisine bağlı değil, tek arşiv. Ağaç: Sezon > Birim (ve TTR) > Çalışma alanı.
// Rapor ekleri yükleyenin birimine ve (etiketi varsa) çalışma alanına kendiliğinden düşer.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { aktifSezon, ALT_SISTEMLER, birim, bugunStr, type BirimId, type DemoVeri, type Dosya } from '../data/demo'
import { yeniId } from '../hesap'
import { depoDurum, depoOnHazirla, dosyaIndirRef, dosyaYukle } from '../depo'
import { useS } from '../store'
import { Av, boyutYaz, dosyaIkonu, dosyaTuru, I, KucukGorsel, kucukYukle, onizlenir, Pencere, Secici, Sekme, Ust, useTarih } from '../ui'
import DosyaOnizleme from '../DosyaOnizleme'
import { heicCevir } from '../medya'
import TaahhutnameArsiv from '../TaahhutnameArsiv'

const BIRIM_SIRA: BirimId[] = ['genel', 'elektronik', 'mekanik', 'kompozit', 'sosyal']
const KISA: Record<string, string> = { genel: 'Genel', elektronik: 'Elektronik', mekanik: 'Mekanik', kompozit: 'Kompozit', sosyal: 'Sosyal Medya', foto: 'Fotoğraflar', ttr: 'TTR ve resmi belgeler' }
interface Yol { sezon: string | null; birim: string | null; alan: string | null; kisi: string | null }

/** Dosyanın arşivdeki yeri */
export function dosyaYeri(v: DemoVeri, d: Dosya) {
  const sezon = d.sezon ?? aktifSezon(v).id
  const u = v.uyeler.find((x) => x.id === d.yukleyen)
  const bi = d.klasor === 'rapor' ? u?.birim ?? 'genel' : d.klasor
  const alanlar = (v.alanlar ?? ALT_SISTEMLER)[bi] ?? []
  const alan = d.alan ?? (d.klasor === 'rapor' ? u?.etiketler.find((e) => alanlar.includes(e)) : undefined)
  return { sezon, birim: bi, alan, kisi: d.yukleyen || undefined }
}

const KOTA_MB = 1000

export default function Arsiv() {
  const s = useS()
  const { ben, veri, t, ana, kaptan } = s
  const tr = useTarih()
  const aktif = aktifSezon(veri)
  const [yol, setYol] = useState<Yol>(() => ({
    sezon: aktif.id,
    birim: s.konum.sekme === 'taahhutname' && kaptan ? 'taahhutname' : null,
    alan: null,
    kisi: null,
  }))
  const [acik, setAcik] = useState<string[]>([aktif.id])
  const [ara, setAra] = useState('')
  const [gorunum, setGorunum] = useState<'izgara' | 'liste'>('izgara')
  const [onizle, setOnizle] = useState<Dosya | null>(null)
  const [tasiDosya, setTasiDosya] = useState<Dosya | null>(null)
  const [suruklenenId, setSuruklenenId] = useState<string | null>(null)
  const [ustundeKey, setUstundeKey] = useState<string | null>(null)
  const dosyaRef = useRef<HTMLInputElement>(null)
  const sezonlar = [...veri.sezonlar].sort((a, b) => Number(b.aktif) - Number(a.aktif) || b.id.localeCompare(a.id))
  const yerler = useMemo(() => new Map(veri.dosyalar.map((d) => [d.id, dosyaYeri(veri, d)])), [veri])
  const kisiAdi = (id?: string | null, d?: Dosya) => {
    if (!id) return d?.yukleyenAd ?? 'Eski üye'
    return s.uye(id)?.ad ?? d?.yukleyenAd ?? veri.dosyalar.find((x) => x.yukleyen === id && x.yukleyenAd)?.yukleyenAd ?? 'Eski üye'
  }
  const uyar = (d: Dosya, y: Yol) => {
    const w = yerler.get(d.id)!
    return (!y.sezon || w.sezon === y.sezon)
      && (!y.birim || w.birim === y.birim)
      && (!y.alan || w.alan === y.alan)
      && (!y.kisi || w.kisi === y.kisi)
  }
  const say = (y: Yol) => veri.dosyalar.filter((d) => uyar(d, y)).length
  const q = ara.trim().toLocaleLowerCase('tr')
  const liste = veri.dosyalar.filter((d) => (q ? d.ad.toLocaleLowerCase('tr').includes(q) : uyar(d, yol))).sort((a, b) => b.tarih.localeCompare(a.tarih))
  // Fotoğraflar klasörünün alt klasörleri çekim günleridir, dosyalardan çıkar
  const alanlar = (bi: string) => (bi === 'foto'
    ? [...new Set(veri.dosyalar.filter((d) => d.klasor === 'foto' && d.alan).map((d) => d.alan!))].sort().reverse()
    : bi === 'ttr' || bi === 'genel' ? [] : (veri.alanlar ?? ALT_SISTEMLER)[bi] ?? [])
  const alanAdi = (a: string) => (/^\d{4}-\d\d-\d\d$/.test(a) ? a.split('-').reverse().join('.') : a)
  const alanKisileri = (sezonId: string, bi: string, alan: string): { id: string; ad: string }[] => {
    const harita = new Map<string, string>()
    // 1) Bu birimde ve alt sistemde sorumlu olan üyeler (ayrılanlar dahil, klasörü silinmez)
    for (const u of veri.uyeler) {
      if (u.birim === bi && u.etiketler.includes(alan)) harita.set(u.id, u.ad)
    }
    // 2) Hesabı silinmiş veya birimi değişmiş olsa bile bu alt sisteme dosya yüklemiş kişiler
    for (const d of veri.dosyalar) {
      const w = yerler.get(d.id)!
      if (w.sezon === sezonId && w.birim === bi && w.alan === alan && d.yukleyen) {
        if (!harita.has(d.yukleyen)) harita.set(d.yukleyen, kisiAdi(d.yukleyen, d))
      }
    }
    return [...harita.entries()].map(([id, ad]) => ({ id, ad })).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))
  }
  useEffect(() => { void depoOnHazirla(liste.map((d) => d.kucuk ?? (d.tur === 'gorsel' ? d.ref : undefined))) }, [veri.dosyalar, q, yol])
  const sezonAd = (id: string) => veri.sezonlar.find((z) => z.id === id)?.ad ?? id
  const yolYazi = (d: Dosya) => { const w = yerler.get(d.id)!; return [sezonAd(w.sezon), KISA[w.birim] ?? w.birim, w.alan && alanAdi(w.alan), w.kisi ? kisiAdi(w.kisi, d).split(' ')[0] : ''].filter(Boolean).join(' › ') }
  // Yükleme: bir birim (ya da alan/kişi) klasörü seçiliyken. Geçmiş sezonlara sadece takım kaptanı yükler.
  const yuklenebilir = !!yol.sezon && !!yol.birim && yol.birim !== 'taahhutname' && (ana || ((yol.birim === ben!.birim || yol.birim === 'genel') && yol.sezon === aktif.id))
  const tasiyabilir = (d: Dosya) => {
    if (!kaptan) return false
    if (ana) return true
    const w = yerler.get(d.id)!
    return w.birim === ben!.birim || w.birim === 'genel'
  }
  const dosyaTasi = (d: Dosya, hedef: { sezon: string; birim: string; alan?: string | null; kisi?: string | null }) => {
    if (!tasiyabilir(d)) return
    const hedefKisi = hedef.kisi ?? d.yukleyen
    const hedefKisiAd = kisiAdi(hedefKisi, d)
    const yeniAlan = hedef.alan || undefined
    s.guncelle((v) => ({
      ...v,
      dosyalar: v.dosyalar.map((x) => (x.id === d.id
        ? { ...x, sezon: hedef.sezon, klasor: hedef.birim, alan: yeniAlan, yukleyen: hedefKisi, yukleyenAd: hedefKisiAd }
        : x)),
    }))
    const hedefMetin = [sezonAd(hedef.sezon), KISA[hedef.birim] ?? hedef.birim, yeniAlan, hedef.kisi ? hedefKisiAd : ''].filter(Boolean).join(' › ')
    s.kaydet('dosya', `${d.ad} dosyasını taşıdı`, hedefMetin)
    s.tost(`Taşındı: ${hedefMetin}`)
  }
  const [yukleniyor, setYukleniyor] = useState(0)
  // Kayıtlardaki boyut yazılarından toplam kullanım (MB). Ücretsiz Supabase Storage kotası 1 GB.
  const kayitliMB = veri.dosyalar.reduce((t, d) => {
    const m = /([\d.,]+)\s*(KB|MB|GB)/i.exec(d.boyut ?? ''); if (!m) return t
    const n = parseFloat(m[1].replace(',', '.')); const b = m[2].toUpperCase()
    return t + (b === 'GB' ? n * 1000 : b === 'KB' ? n / 1000 : n)
  }, 0)
  // Azure açıksa gerçek kullanım ve kota oradan gelir
  const [azure, setAzure] = useState<{ kullanilan: number; kota: number } | null>(null)
  useEffect(() => { void depoDurum().then(setAzure) }, [veri.dosyalar.length])
  const kullanilan = azure ? azure.kullanilan / 1e6 : kayitliMB, kotaMB = azure ? azure.kota / 1e6 : KOTA_MB
  const yukle = async (f: FileList | null) => {
    if (!yol.sezon || !yol.birim) return
    const dosyalar = [...(f ?? [])]; if (!dosyalar.length) return
    const y = { ...yol }
    setYukleniyor(dosyalar.length)
    const l: Dosya[] = []
    for (const [i, asil] of dosyalar.entries()) {
      try {
        const x = await heicCevir(asil)
        const g = new Date(asil.lastModified)
        const alan = y.alan ?? (y.birim === 'foto' ? `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, '0')}-${String(g.getDate()).padStart(2, '0')}` : undefined)
        const klasor = ['arsiv', y.sezon, y.birim, alan].filter(Boolean).join('/')
        const ref = await dosyaYukle(x, x.name, klasor)
        const kucuk = await kucukYukle(x, x.name, klasor)
        let ozet: string | undefined
        if (/\.(txt|md|csv|json|c|h|cpp|py|ts|tsx|js|ino)$/i.test(x.name) && x.size <= 512_000) {
          try { ozet = (await x.text()).replace(/\s+/g, ' ').trim().slice(0, 1200) || undefined } catch { /* okunamadı */ }
        }
        const kisiId = kaptan && y.kisi ? y.kisi : ben!.id
        const simdiN = new Date()
        const simdiSaat = `${String(simdiN.getHours()).padStart(2, '0')}:${String(simdiN.getMinutes()).padStart(2, '0')}`
        l.push({ id: yeniId('f') + i, ad: x.name, klasor: y.birim!, tur: dosyaTuru(x.name), boyut: boyutYaz(x.size), ref, kucuk, yukleyen: kisiId, yukleyenAd: kisiAdi(kisiId), tarih: bugunStr(), saat: simdiSaat, sezon: y.sezon!, alan, ...(ozet ? { ozet } : {}) })
      } catch (e) { s.tost(`${asil.name}: ${e instanceof Error ? e.message : String(e)}`) }
      setYukleniyor(dosyalar.length - i - 1)
    }
    setYukleniyor(0)
    if (!l.length) return
    s.guncelle((v) => ({ ...v, dosyalar: [...l, ...v.dosyalar] }))
    s.kaydet('dosya', `Dosya Arşivi'ne ${l.length} dosya yükledi`, [sezonAd(y.sezon!), KISA[y.birim!], y.alan].filter(Boolean).join(' › '))
    s.tost(`${l.length} dosya yüklendi`)
  }
  const dosyaAc = async (d: Dosya) => {
    if (onizlenir(d) && d.ref) return setOnizle(d)
    const r = await dosyaIndirRef(d.ref, d.ad)
    if (r === 'yok') s.tost(d.ref ? `${d.ad} bulunamadı` : `${d.ad} örnek kayıt, dosyası yok`)
    else s.tost(r === 'tamam' ? `${d.ad} indirildi` : `Kaydedildi: İndirilenler/${r.split(/[\\/]/).pop()}`)
  }
  const ac = (k: string) => setAcik((a) => (a.includes(k) ? a : [...a, k]))
  const katla = (k: string) => setAcik((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]))
  const git = (y: Yol) => {
    setYol(y); setAra('')
    if (y.sezon) ac(y.sezon)
    if (y.sezon && y.birim) ac(`${y.sezon}/${y.birim}`)
    if (y.sezon && y.birim && y.alan) ac(`${y.sezon}/${y.birim}/${y.alan}`)
  }
  // Bileşen değil çizim fonksiyonu: bileşen olsaydı her durum değişiminde ağaç baştan kurulur, sürükleme kesilirdi
  const dugum = ({ y, ad, ikon, renk, derinlik, acKey, cocuk }: { y: Yol; ad: string; ikon: string; renk: string; derinlik: number; acKey?: string; cocuk?: boolean }) => {
    const secili = !q && yol.sezon === y.sezon && yol.birim === y.birim && yol.alan === y.alan && yol.kisi === y.kisi
    const n = say(y)
    const dKey = `${y.sezon ?? ''}/${y.birim ?? ''}/${y.alan ?? ''}/${y.kisi ?? ''}`
    const birakilabilir = kaptan && !!suruklenenId && !!y.sezon && !!y.birim && (ana || y.birim === ben!.birim || y.birim === 'genel')
    return (
      <div
        className={`ar-dugum ${secili ? 'secili' : ''} ${ustundeKey === dKey ? 'birak' : ''}`}
        style={{ paddingLeft: 6 + derinlik * 13 }}
        onDragOver={(e) => { if (!birakilabilir) return; e.preventDefault(); if (ustundeKey !== dKey) setUstundeKey(dKey) }}
        onDragLeave={() => { if (ustundeKey === dKey) setUstundeKey(null) }}
        onDrop={(e) => {
          if (!birakilabilir) return
          e.preventDefault()
          setUstundeKey(null)
          const id = e.dataTransfer.getData('text/plain') || suruklenenId
          setSuruklenenId(null)
          const d = veri.dosyalar.find((x) => x.id === id)
          if (d && y.sezon && y.birim) dosyaTasi(d, { sezon: y.sezon, birim: y.birim, alan: y.alan, kisi: y.kisi })
        }}
      >
        {cocuk ? <button className="ar-ok" aria-label="Aç/kapat" onClick={() => katla(acKey!)}><I n="chevron-right" s={13} style={{ transform: acik.includes(acKey!) ? 'rotate(90deg)' : undefined, transition: 'transform .12s' }} /></button> : <span className="ar-ok" />}
        <button className="ar-ad" onClick={() => git(y)}><I n={ikon} s={derinlik >= 3 ? 13 : 15} c={renk} /><span>{ad}</span>{n > 0 && <span className="etk">{n}</span>}</button>
      </div>
    )
  }
  const yolParca: [string, Yol][] = yol.sezon ? [[sezonAd(yol.sezon), { sezon: yol.sezon, birim: null, alan: null, kisi: null }]] : []
  if (yol.sezon && yol.birim) yolParca.push([yol.birim === 'taahhutname' ? 'Taahhütnameler' : (KISA[yol.birim] ?? yol.birim), { sezon: yol.sezon, birim: yol.birim, alan: null, kisi: null }])
  if (yol.alan) yolParca.push([alanAdi(yol.alan), { sezon: yol.sezon, birim: yol.birim, alan: yol.alan, kisi: null }])
  if (yol.kisi) yolParca.push([kisiAdi(yol.kisi), yol])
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
        <div className="izgara" style={{ gridTemplateColumns: '264px 1fr' }}>
          <div className="izgara" style={{ gap: 12, alignSelf: 'start' }}>
            <div className="blok ar-agac">
              {sezonlar.map((z) => (
                <div key={z.id}>
                  {dugum({ y: { sezon: z.id, birim: null, alan: null, kisi: null }, ad: z.ad, ikon: z.aktif ? 'folder-open' : 'archive', renk: z.aktif ? '#2E9E5B' : '#8E8E93', derinlik: 0, acKey: z.id, cocuk: true })}
                  {acik.includes(z.id) && [...BIRIM_SIRA, 'foto', 'ttr'].map((bi) => {
                    const al = alanlar(bi); const k = `${z.id}/${bi}`
                    return (
                      <div key={bi}>
                        {dugum({ y: { sezon: z.id, birim: bi, alan: null, kisi: null }, ad: KISA[bi], ikon: bi === 'ttr' ? 'scroll-text' : bi === 'foto' ? 'image' : 'folder', renk: bi === 'ttr' ? '#C9A227' : bi === 'foto' ? '#3E7BE0' : birim(bi as BirimId).renk, derinlik: 1, acKey: k, cocuk: al.length > 0 })}
                        {acik.includes(k) && al.map((a) => {
                          const ak = `${k}/${a}`
                          const kisiler = alanKisileri(z.id, bi, a)
                          return (
                            <div key={a}>
                              {dugum({ y: { sezon: z.id, birim: bi, alan: a, kisi: null }, ad: alanAdi(a), ikon: 'folder', renk: 'var(--soluk)', derinlik: 2, acKey: ak, cocuk: kisiler.length > 0 })}
                              {acik.includes(ak) && kisiler.map((ks) => (
                                <Fragment key={ks.id}>{dugum({ y: { sezon: z.id, birim: bi, alan: a, kisi: ks.id }, ad: ks.ad, ikon: 'user', renk: 'var(--soluk)', derinlik: 3 })}</Fragment>
                              ))}
                            </div>
                          )
                        })}
                      </div>
                    )
                  })}
                  {acik.includes(z.id) && kaptan && (
                    dugum({ y: { sezon: z.id, birim: 'taahhutname', alan: null, kisi: null }, ad: 'Taahhütnameler', ikon: 'lock', renk: '#E0313B', derinlik: 1 })
                  )}
                </div>
              ))}
            </div>
            <div className="blok">
              <div className="etk" style={{ fontWeight: 600 }}>DEPOLAMA</div>
              <div className="cubuk" style={{ margin: '8px 0 6px' }}><i style={{ width: `${Math.min(100, Math.max(1, (kullanilan / kotaMB) * 100))}%`, background: kullanilan > kotaMB * 0.85 ? '#E0313B' : undefined }} /></div>
              <div className="etk">{kullanilan >= 1000 ? `${(kullanilan / 1000).toFixed(1).replace('.', ',')} GB` : `${Math.round(kullanilan)} MB`} / {kotaMB / 1000} GB kullanıldı.{kaptan ? ' Kaptanlar dosyaları sürükleyerek veya Taşı düğmesiyle klasörler arasında taşıyabilir.' : ' Rapor ekleri yazanın birimine ve çalışma alanına kendiliğinden düşer.'}</div>
            </div>
          </div>
          <div>
            <div className="ar-yol">
              {q ? <span><I n="search" s={14} /> "{ara.trim()}" için tüm sezonlarda {liste.length} sonuç</span> : (
                <><button onClick={() => git({ sezon: null, birim: null, alan: null, kisi: null })}>Arşiv</button>
                  {yolParca.map(([a, y]) => <span key={a} style={{ display: 'contents' }}><I n="chevron-right" s={13} c="var(--soluk)" /><button onClick={() => git(y)}>{a}</button></span>)}</>
              )}
            </div>
            {yol.birim === 'taahhutname' && yol.sezon && kaptan ? (
              <TaahhutnameArsiv sezonId={yol.sezon} sezonAd={sezonAd(yol.sezon)} />
            ) : (
              <>
            {liste.length === 0 && <div className="blok bos">{q ? 'Eşleşen dosya yok.' : yuklenebilir ? 'Bu klasör boş. Yükle düğmesiyle dosya ekleyebilirsin.' : 'Bu klasörde dosya yok.'}</div>}
            {gorunum === 'izgara' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 10 }}>
                {liste.map((d) => {
                  const [ik, c] = dosyaIkonu(d)
                  const tasi = tasiyabilir(d)
                  return (
                    <div
                      key={d.id}
                      className="dosya-kart"
                      role="button"
                      tabIndex={0}
                      draggable={tasi}
                      onDragStart={(e) => { if (!tasi) return; setSuruklenenId(d.id); e.dataTransfer.setData('text/plain', d.id); e.dataTransfer.effectAllowed = 'move' }}
                      onDragEnd={() => { setSuruklenenId(null); setUstundeKey(null) }}
                      onClick={() => void dosyaAc(d)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void dosyaAc(d) } }}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="dosya-gorsel" style={{ background: `color-mix(in srgb, ${c} 10%, var(--panel2))` }}>
                        <I n={ik} s={30} c={c} w={1.6} />
                        <KucukGorsel e={d} />
                        {d.etiket && <span className={`dosya-etiket ${d.etiket === 'Eski tasarım' ? 'eski' : d.etiket === 'Güncel' ? 'guncel' : ''}`}>{d.etiket}</span>}
                        {tasi && (
                          <button
                            type="button"
                            className="dosya-tasi-btn"
                            title="Başka klasöre taşı"
                            onClick={(e) => { e.stopPropagation(); setTasiDosya(d) }}
                          >
                            <I n="folder" s={11} /> Taşı
                          </button>
                        )}
                      </div>
                      <b style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.ad}</b>
                      <div className="etk" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Av u={s.uye(d.yukleyen)} s={16} />{kisiAdi(d.yukleyen, d).split(' ')[0]} · {tr.kisa(d.tarih)}{d.saat ? ` ${d.saat}` : ''}<span style={{ marginLeft: 'auto' }}>{d.boyut}</span></div>
                      {(q || !yol.birim || !yol.alan) && <div className="etk" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><I n="folder" s={11} /> {yolYazi(d)}</div>}
                      {d.rapor && <div className="etk" style={{ color: '#8E6BD6' }}><I n="file-text" s={11} /> Rapordan</div>}
                    </div>
                  )
                })}
              </div>
            ) : liste.length > 0 && (
              <div className="blok" style={{ padding: '4px 14px' }}>
                <table className="tablo ar-liste"><thead><tr><th>Ad</th><th className="ar-s-klasor">Klasör</th><th className="ar-s-kisi">Yükleyen</th><th className="ar-s-tarih">Tarih</th><th className="ar-s-boyut">Boyut</th>{kaptan && <th className="ar-s-tasi" />}</tr></thead>
                  <tbody>{liste.map((d) => {
                    const [ik, c] = dosyaIkonu(d)
                    const tasi = tasiyabilir(d)
                    return (
                      <tr
                        key={d.id}
                        draggable={tasi}
                        onDragStart={(e) => { if (!tasi) return; setSuruklenenId(d.id); e.dataTransfer.setData('text/plain', d.id); e.dataTransfer.effectAllowed = 'move' }}
                        onDragEnd={() => { setSuruklenenId(null); setUstundeKey(null) }}
                        onClick={() => void dosyaAc(d)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td title={d.ad}><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><I n={ik} s={15} c={c} style={{ flexShrink: 0 }} /><b style={{ fontWeight: 550, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.ad}</b>{d.etiket && <span className={`dosya-etiket-satir ${d.etiket === 'Eski tasarım' ? 'eski' : d.etiket === 'Güncel' ? 'guncel' : ''}`}>{d.etiket}</span>}</span></td>
                        <td className="etk ar-s-klasor" title={yolYazi(d)}>{yolYazi(d)}</td>
                        <td className="ar-s-kisi">{kisiAdi(d.yukleyen, d)}</td>
                        <td className="etk">{tr.kisa(d.tarih)}{d.saat ? ` ${d.saat}` : ''}</td>
                        <td className="etk">{d.boyut}</td>
                        {kaptan && (
                          <td className="ar-s-tasi" style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                            {tasi && <button type="button" className="btn ince kucuk" onClick={() => setTasiDosya(d)}><I n="folder" s={12} /> Taşı</button>}
                          </td>
                        )}
                      </tr>
                    )
                  })}</tbody></table>
              </div>
            )}
              </>
            )}
          </div>
        </div>
      </div>
      {onizle && <DosyaOnizleme d={{ ...onizle, yukleyenAd: kisiAdi(onizle.yukleyen, onizle) }} liste={liste.filter((x) => x.ref && onizlenir(x)).map((x) => ({ ...x, yukleyenAd: kisiAdi(x.yukleyen, x) }))} kapat={() => setOnizle(null)} />}
      {tasiDosya && (
        <DosyaTasiPencere
          d={tasiDosya}
          mevcut={yerler.get(tasiDosya.id)!}
          sezonlar={sezonlar}
          alanlar={alanlar}
          uyeler={veri.uyeler}
          ana={ana}
          benBirim={ben!.birim}
          tasi={(h) => { dosyaTasi(tasiDosya, h); setTasiDosya(null) }}
          kapat={() => setTasiDosya(null)}
        />
      )}
    </>
  )
}

function DosyaTasiPencere({
  d,
  mevcut,
  sezonlar,
  alanlar,
  uyeler,
  ana,
  benBirim,
  tasi,
  kapat,
}: {
  d: Dosya
  mevcut: { sezon: string; birim: string; alan?: string; kisi?: string }
  sezonlar: DemoVeri['sezonlar']
  alanlar: (bi: string) => string[]
  uyeler: DemoVeri['uyeler']
  ana: boolean
  benBirim: BirimId
  tasi: (h: { sezon: string; birim: string; alan?: string | null; kisi?: string | null }) => void
  kapat: () => void
}) {
  const [sezon, setSezon] = useState(mevcut.sezon)
  const [bi, setBi] = useState(mevcut.birim)
  const [alan, setAlan] = useState(mevcut.alan ?? '')
  const [kisi, setKisi] = useState(mevcut.kisi ?? d.yukleyen)
  const izinliBirimler = ana ? [...BIRIM_SIRA, 'foto', 'ttr'] : [benBirim, 'genel']
  const altListe = alanlar(bi)
  const kisiSecenekleri = uyeler
    .filter((u) => bi === 'genel' || bi === 'ttr' || u.birim === bi || u.id === kisi)
    .sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))

  return (
    <Pencere kapat={kapat} genislik={460}>
      <h2>Dosyayı taşı</h2>
      <div className="etk" style={{ margin: '2px 0 14px', wordBreak: 'break-word' }}><b>{d.ad}</b> için yeni klasör konumunu seç.</div>
      <div className="yan-yana">
        <div className="form-satir">
          <label>Sezon</label>
          <Secici<string> genislik="100%" deger={sezon} degis={setSezon} secenekler={sezonlar.map((z) => ({ id: z.id, ad: z.ad }))} />
        </div>
        <div className="form-satir">
          <label>Birim</label>
          <Secici<string> genislik="100%" deger={bi} degis={(y) => { setBi(y); if (!alanlar(y).includes(alan)) setAlan('') }} secenekler={izinliBirimler.map((x) => ({ id: x, ad: KISA[x] ?? x }))} />
        </div>
      </div>
      {altListe.length > 0 && (
        <div className="form-satir">
          <label>Alt sistem / bölüm</label>
          <Secici<string> genislik="100%" deger={alan} degis={setAlan} secenekler={[{ id: '', ad: 'Genel birim klasörü' }, ...altListe.map((a) => ({ id: a, ad: a }))]} />
        </div>
      )}
      <div className="form-satir">
        <label>Kişi klasörü</label>
        <Secici<string> genislik="100%" deger={kisi} degis={setKisi} secenekler={kisiSecenekleri.map((u) => ({ id: u.id, ad: u.ad }))} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
        <button type="button" className="btn ince" onClick={kapat}>Vazgeç</button>
        <button type="button" className="btn" onClick={() => tasi({ sezon, birim: bi, alan: alan || null, kisi: kisi || null })}><I n="check" s={14} /> Taşı</button>
      </div>
    </Pencere>
  )
}
