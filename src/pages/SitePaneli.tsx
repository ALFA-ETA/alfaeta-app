// Kaptan Paneli'nin web sitesiyle ortak sekmeleri (alfaeta-web /admin ile aynı veri).
// Başvurular kişisel veri içerir: yalnız kaptan okur (RLS), cihaza ya da takım verisine yazılmaz.
import { useCallback, useEffect, useState } from 'react'
import { TAKIM_BILGI } from '../data/demo'
import { VARSAYILAN_SPONSORLAR, type SiteSponsor } from '../data/sponsorlar'
import { sb } from '../online'
import { BirimSunumlari } from '../SponsorTanitim'
import { useS } from '../store'
import { disAc, I, Secici, Sekme } from '../ui'

// ---------- Başvurular ----------
type Durum = 'yeni' | 'incelendi' | 'arsiv'
interface Basvuru { id: string; tur: 'basvuru' | 'iletisim'; ad_soyad: string; eposta: string; bolum?: string; birim?: string; kurum?: string; mesaj: string; durum: Durum; olusturma: string }

const DURUMLAR: [Durum, string, string, string][] = [['yeni', 'Yeni', 'Yeniye al', 'Yeni mesaj yok.'], ['incelendi', 'İncelendi', 'İncelendi yap', 'İncelenmiş mesaj yok.'], ['arsiv', 'Arşiv', 'Arşivle', 'Arşiv boş.']]
const BIRIM_AD: Record<string, string> = { genel: 'Genel', elektronik: 'Elektronik', mekanik: 'Mekanik', kompozit: 'Kompozit', sosyal: 'Sosyal medya' }

export function useBasvurular() {
  const s = useS()
  const [liste, setListe] = useState<Basvuru[]>()
  const [hata, setHata] = useState(false)
  const yenile = useCallback(async () => {
    if (!sb) { setListe([]); return }
    const { data, error } = await sb.from('site_basvurular').select('*').order('olusturma', { ascending: false }).limit(500)
    setHata(!!error)
    if (data) setListe(data as Basvuru[])
  }, [])
  useEffect(() => { yenile() }, [yenile])
  const tasi = async (id: string, durum: Durum) => {
    // select: yetki yoksa güncelleme hatasız 0 satır döner
    const { data, error } = await sb!.from('site_basvurular').update({ durum }).eq('id', id).select('id')
    if (error || !data.length) return s.tost('Durum değiştirilemedi')
    setListe((l) => l?.map((b) => (b.id === id ? { ...b, durum } : b)))
  }
  return { liste, hata, yenile, tasi }
}

export function Basvurular({ b: { liste, hata, yenile, tasi } }: { b: ReturnType<typeof useBasvurular> }) {
  const s = useS()
  const [filtre, setFiltre] = useState<Durum>('yeni')
  const ayar = s.veri.site_basvuru_ayar ?? { acik: false }
  const [not, setNot] = useState(ayar.donemNot ?? '')
  useEffect(() => setNot(ayar.donemNot ?? ''), [ayar.donemNot])
  const yaz = (acik: boolean, donemNot: string) => s.guncelle((v) => ({ ...v, site_basvuru_ayar: { acik, donemNot: donemNot.trim() } }))
  const secili = (liste ?? []).filter((x) => x.durum === filtre)
  return (
    <div style={{ maxWidth: 760, display: 'grid', gap: 12 }}>
      <div className="blok">
        <h3>Başvuru dönemi <span className="a">Kapalıyken siteden üye başvurusu gönderilemez</span></h3>
        <Sekme secenek={[['acik', 'Açık'], ['kapali', 'Kapalı']]} deger={ayar.acik ? 'acik' : 'kapali'} degis={(v) => { yaz(v === 'acik', not); s.kaydet('uye', v === 'acik' ? 'Üye başvurularını açtı' : 'Üye başvurularını kapattı') }} />
        <input className="alan" style={{ marginTop: 10 }} placeholder="Dönem notu (kapalıyken sitede görünür)" value={not} onChange={(e) => setNot(e.target.value)} onBlur={() => { if (not.trim() !== (ayar.donemNot ?? '')) yaz(ayar.acik, not) }} />
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <Sekme secenek={DURUMLAR.map(([k, a]) => [k, `${a} (${(liste ?? []).filter((x) => x.durum === k).length})`])} deger={filtre} degis={setFiltre} />
        <button className="btn ince kucuk" style={{ marginLeft: 'auto' }} onClick={yenile}><I n="rotate" s={13} /> Yenile</button>
      </div>
      {hata && <div className="blok">Başvurular yüklenemedi. Bağlantını kontrol edip yenile.</div>}
      {!liste && !hata && <div className="s">Yükleniyor…</div>}
      {liste && !secili.length && <div className="blok s">{sb ? DURUMLAR.find((d) => d[0] === filtre)![3] : 'Demo sürümünde siteden başvuru gelmez.'}</div>}
      {secili.map((x) => (
        <div key={x.id} className="blok">
          <h3>{x.ad_soyad} <span className="a">{x.tur === 'basvuru' ? 'Üye başvurusu' : 'Sponsorluk / iletişim'} · {new Date(x.olusturma).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })}</span></h3>
          <div className="s secilebilir">{[x.eposta, x.kurum, x.bolum, x.birim && (BIRIM_AD[x.birim] ?? x.birim)].filter(Boolean).join(' · ')}</div>
          <p className="secilebilir" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{x.mesaj}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn ince kucuk" onClick={() => disAc(`mailto:${encodeURIComponent(x.eposta)}?subject=${encodeURIComponent(x.tur === 'basvuru' ? 'Alfa Eta başvurun' : "Alfa Eta'ya mesajınız")}`)}><I n="reply" s={13} /> E-postayla yanıtla</button>
            {DURUMLAR.filter((d) => d[0] !== x.durum).map((d) => <button key={d[0]} className="btn ince kucuk" onClick={() => tasi(x.id, d[0])}>{d[2]}</button>)}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------- Sponsorlar ----------
const SEVIYELER = [{ id: 'platin', ad: 'Platin' }, { id: 'altin', ad: 'Altın' }, { id: 'urun', ad: 'Ürün desteği' }] as const

const dataUrl = (f: File) => new Promise<string>((ok, hata) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => hata(r.error); r.readAsDataURL(f) })

/** Logo sitede açılabilsin diye herkese açık 'site-medya' kovasına yüklenir (demo: veri adresi) */
async function logoYukle(f: File): Promise<string> {
  if (!sb) return dataUrl(f)
  const yol = `sponsorlar/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9.]+/g, '-')}`
  const { error } = await sb.storage.from('site-medya').upload(yol, f, { contentType: f.type })
  if (error) throw new Error('Logo yüklenemedi')
  return sb.storage.from('site-medya').getPublicUrl(yol).data.publicUrl
}

export const Sponsorlar = () => <><BirimSunumlari /><SiteSponsorlari /></>

function SiteSponsorlari() {
  const s = useS()
  const kayitli = s.veri.site_sponsorlar?.length ? s.veri.site_sponsorlar : VARSAYILAN_SPONSORLAR
  // taslak yoksa canlı liste görünür; ilk değişiklikte hangi listeden başlandığı saklanır
  const [taslak, setTaslak] = useState<{ ilk: SiteSponsor[]; liste: SiteSponsor[] }>()
  const liste = taslak?.liste ?? kayitli
  const degistir = (f: (l: SiteSponsor[]) => SiteSponsor[]) => setTaslak((t) => ({ ilk: t?.ilk ?? kayitli, liste: f(t?.liste ?? kayitli) }))
  const alan = (id: string, y: Partial<SiteSponsor>) => degistir((l) => l.map((x) => (x.id === id ? { ...x, ...y } : x)))
  const tasi = (i: number, j: number) => degistir((l) => { const y = [...l]; [y[i], y[j]] = [y[j], y[i]]; return y })
  const kaydet = () => {
    const temiz = liste.map((x) => {
      const web = x.web?.trim()
      return { ...x, ad: x.ad.trim(), web: web ? (/^https?:\/\//i.test(web) ? web : `https://${web}`) : undefined }
    })
    if (!temiz.length) return s.tost('Listede en az bir sponsor kalmalı')
    if (temiz.some((x) => !x.ad)) return s.tost('Firma adı boş olamaz')
    if (JSON.stringify(taslak!.ilk) !== JSON.stringify(kayitli)) return s.tost('Liste sen düzenlerken değişti. Vazgeç deyip yeniden yap.')
    s.guncelle((v) => ({ ...v, site_sponsorlar: temiz, takim: { ...(v.takim ?? TAKIM_BILGI), sponsorlar: temiz.map((x) => x.ad).join(' · ') } }))
    s.kaydet('uye', 'Sitedeki sponsor listesini güncelledi')
    s.tost('Sponsorlar güncellendi')
    setTaslak(undefined)
  }
  return (
    <div style={{ maxWidth: 760, display: 'grid', gap: 10 }}>
      <div><h3 style={{ margin: 0 }}>Web sitesinde görünen sponsorlar</h3><div className="s">Sitenin sponsorlar sayfasındaki ve sponsor şeridindeki liste buradan değişir.</div></div>
      {liste.map((x, i) => (
        <div key={x.id} className="blok" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <label title="Logo yükle" style={{ width: 96, height: 64, borderRadius: 10, border: '1px solid var(--cizgi)', background: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer', overflow: 'hidden', flexShrink: 0 }}>
            {/* "/sponsorlar/..." yolları sitenin kendi dosyalarıdır, uygulamada açılmaz */}
            {x.logo && !x.logo.startsWith('/') ? <img src={x.logo} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} /> : <I n="image" s={18} c="#8a8f98" />}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) logoYukle(f).then((logo) => alan(x.id, { logo })).catch((er) => s.tost(String(er.message ?? er))) }} />
          </label>
          <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: 8 }}>
            <input className="alan" placeholder="Firma adı" value={x.ad} onChange={(e) => alan(x.id, { ad: e.target.value })} />
            <input className="alan" placeholder="Web sitesi (isteğe bağlı)" value={x.web ?? ''} onChange={(e) => alan(x.id, { web: e.target.value })} />
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Secici<SiteSponsor['seviye']> deger={x.seviye} degis={(seviye) => alan(x.id, { seviye })} genislik={160} kucuk secenekler={[...SEVIYELER]} />
              <span style={{ marginLeft: 'auto' }} />
              <button className="btn ince kucuk" aria-label="Yukarı taşı" title="Yukarı taşı" disabled={!i} onClick={() => tasi(i, i - 1)}>↑</button>
              <button className="btn ince kucuk" aria-label="Aşağı taşı" title="Aşağı taşı" disabled={i === liste.length - 1} onClick={() => tasi(i, i + 1)}>↓</button>
              <button className="btn ince kucuk" aria-label="Kaldır" title="Kaldır" onClick={() => degistir((l) => l.filter((y) => y.id !== x.id))}><I n="trash" s={13} /></button>
            </div>
          </div>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, position: 'sticky', bottom: -26, padding: '10px 0 26px', marginBottom: -26, background: 'var(--panel)' }}>
        <button className="btn ince" onClick={() => degistir((l) => [...l, { id: `sp-${Date.now()}`, ad: '', seviye: 'urun' }])}><I n="plus" s={14} /> Sponsor ekle</button>
        <span style={{ marginLeft: 'auto' }} />
        <button className="btn ince" disabled={!taslak} onClick={() => setTaslak(undefined)}>Vazgeç</button>
        <button className="btn" disabled={!taslak} onClick={kaydet}><I n="check" s={14} /> Kaydet</button>
      </div>
    </div>
  )
}
