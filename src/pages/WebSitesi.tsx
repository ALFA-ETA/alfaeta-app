// Kaptan Paneli > Web sitesi: sitenin bütün ayarları tek yerde (sitedeki /admin panelinin yerine).
import { useState, type ReactNode } from 'react'
import { VARSAYILAN_ARACLAR, VARSAYILAN_SLAYTLAR, type SiteArac, type SiteSlayt } from '../data/siteIcerik'
import type { SiteKayit } from '../data/siteSayfalar'
import { useS } from '../store'
import { disAc, I, Sekme } from '../ui'
import { TakimDuzenle } from './Kaptan'
import { SiteSayfasi } from './SiteSayfalari'
import { Basvurular, Haberler, SiteSponsorlari, siteGorselYukle, type useBasvurular } from './SitePaneli'

type Bolum = 'basvuru' | 'sponsor' | 'haber' | 'ana' | 'arac' | 'takim' | SiteKayit
// Üye kartları (PR #167) gelince buraya bir bölüm olarak eklenir
const BOLUMLER: [Bolum, string][] = [['basvuru', 'Başvurular'], ['sponsor', 'Sponsorlar'], ['haber', 'Haberler'], ['ana', 'Ana ekran'], ['arac', 'Araçlar'], ['takim', 'Takım bilgileri'], ['site_iletisim', 'İletişim'], ['site_sponsor_sayfasi', 'Sponsor sayfası'], ['site_birimler', 'Birimler'], ['site_gecmis', 'Geçmiş'], ['site_sorular', 'Sorular'], ['site_galeri', 'Galeri'], ['site_yarisma', 'Yarış anlatımı']]

export function WebSitesi({ basvurular }: { basvurular: ReturnType<typeof useBasvurular> }) {
  const s = useS()
  const [bolum, setBolum] = useState<Bolum>((s.konum.kayit as Bolum) ?? 'basvuru')
  const kayitli = s.veri.site_adres ?? ''
  const [adres, setAdres] = useState<string>()
  const adresYaz = () => {
    if (adres === undefined) return
    const a = adres.trim().replace(/\/+$/, '')
    s.guncelle((v) => ({ ...v, site_adres: a && !/^https?:\/\//i.test(a) ? `https://${a}` : a }))
    setAdres(undefined)
  }
  return (
    <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', maxWidth: 760 }}>
        <input className="alan" style={{ flex: 1, minWidth: 220, width: 'auto' }} placeholder="Site adresi (bir kez yazılır)" value={adres ?? kayitli} onChange={(e) => setAdres(e.target.value)} onBlur={adresYaz} />
        <button className="btn ince" disabled={!kayitli} onClick={() => disAc(kayitli)}><I n="link" s={14} /> Sitede gör</button>
      </div>
      <div className="sarar"><Sekme secenek={BOLUMLER} deger={bolum} degis={setBolum} /></div>
      {bolum === 'basvuru' && <Basvurular b={basvurular} />}
      {bolum === 'sponsor' && <SiteSponsorlari />}
      {bolum === 'haber' && <Haberler />}
      {bolum === 'ana' && <AnaEkran />}
      {bolum === 'arac' && <Araclar />}
      {bolum === 'takim' && <TakimDuzenle />}
      {bolum.startsWith('site_') && <SiteSayfasi key={bolum} kayit={bolum as SiteKayit} />}
    </div>
  )
}

/** Liste taslağı: kaydedilene kadar siteye gitmez; biz düzenlerken kayıt değiştiyse üstüne yazmaz */
function useTaslak<T extends { id: string }>(kayitli: T[]) {
  const [taslak, setTaslak] = useState<{ ilk: T[]; liste: T[] }>()
  const liste = taslak?.liste ?? kayitli
  const degistir = (f: (l: T[]) => T[]) => setTaslak((t) => ({ ilk: t?.ilk ?? kayitli, liste: f(t?.liste ?? kayitli) }))
  return {
    liste,
    degisti: !!taslak,
    degistir,
    alan: (id: string, y: Partial<T>) => degistir((l) => l.map((x) => (x.id === id ? { ...x, ...y } : x))),
    cakisti: () => !!taslak && JSON.stringify(taslak.ilk) !== JSON.stringify(kayitli),
    vazgec: () => setTaslak(undefined),
  }
}

export function Foto({ yol, klasor, degis }: { yol?: string; klasor: 'hero' | 'araclar' | 'birimler'; degis: (u: string) => void }) {
  const s = useS()
  // "/..." yolları sitenin kendi dosyalarıdır; site adresi yazılıysa oradan gösterilir
  const src = yol?.startsWith('/') ? (s.veri.site_adres ? s.veri.site_adres + yol : '') : yol
  return (
    <label className="tiklanabilir" title="Fotoğraf yükle" style={{ width: 160, height: 100, borderRadius: 10, border: '1px solid var(--cizgi)', background: 'var(--panel2)', display: 'grid', placeItems: 'center', overflow: 'hidden', flexShrink: 0, cursor: 'pointer', textAlign: 'center' }}>
      {src ? <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="s" style={{ fontSize: 12, padding: 8 }}><I n="image" s={16} /><br />{yol ? 'Sitedeki hazır fotoğraf' : 'Fotoğraf ekle'}</span>}
      <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) siteGorselYukle(f, klasor).then(degis).catch((er) => s.tost(String(er.message ?? er))) }} />
    </label>
  )
}

export function KaydetSatiri({ degisti, vazgec, kaydet, children }: { degisti: boolean; vazgec: () => void; kaydet: () => void; children?: ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 8, position: 'sticky', bottom: -26, padding: '10px 0 26px', marginBottom: -26, background: 'var(--panel)' }}>
      {children}
      <span style={{ marginLeft: 'auto' }} />
      <button className="btn ince" disabled={!degisti} onClick={vazgec}>Vazgeç</button>
      <button className="btn" disabled={!degisti} onClick={kaydet}><I n="check" s={14} /> Kaydet</button>
    </div>
  )
}

const CAKISMA = 'Liste sen düzenlerken değişti. Vazgeç deyip yeniden yap.'

function AnaEkran() {
  const s = useS()
  const t = useTaslak<SiteSlayt>(s.veri.site_hero?.length ? s.veri.site_hero : VARSAYILAN_SLAYTLAR)
  const tasi = (i: number, j: number) => t.degistir((l) => { const y = [...l]; [y[i], y[j]] = [y[j], y[i]]; return y })
  const kaydet = () => {
    const temiz = t.liste.map((x) => ({ ...x, baslik: x.baslik.trim(), altBaslik: x.altBaslik.trim() }))
    if (!temiz.length) return s.tost('Ana ekranda en az bir slayt kalmalı')
    if (temiz.some((x) => !x.baslik || !x.gorsel)) return s.tost('Her slaytın başlığı ve fotoğrafı olmalı')
    if (t.cakisti()) return s.tost(CAKISMA)
    s.guncelle((v) => ({ ...v, site_hero: temiz }))
    s.kaydet('uye', 'Sitenin ana ekranını güncelledi')
    s.tost('Ana ekran güncellendi')
    t.vazgec()
  }
  return (
    <div style={{ maxWidth: 760, display: 'grid', gap: 10 }}>
      <div className="s">Sitenin ana sayfasında sırayla dönen fotoğraflar.</div>
      {t.liste.map((x, i) => (
        <div key={x.id} className="blok" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <Foto yol={x.gorsel} klasor="hero" degis={(gorsel) => t.alan(x.id, { gorsel })} />
          <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: 8 }}>
            <input className="alan" placeholder="Başlık" value={x.baslik} onChange={(e) => t.alan(x.id, { baslik: e.target.value })} />
            <textarea className="alan" style={{ minHeight: 56 }} placeholder="Alt yazı" value={x.altBaslik} onChange={(e) => t.alan(x.id, { altBaslik: e.target.value })} />
            <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
              <button className="btn ince kucuk" aria-label="Yukarı taşı" title="Yukarı taşı" disabled={!i} onClick={() => tasi(i, i - 1)}>↑</button>
              <button className="btn ince kucuk" aria-label="Aşağı taşı" title="Aşağı taşı" disabled={i === t.liste.length - 1} onClick={() => tasi(i, i + 1)}>↓</button>
              <button className="btn ince kucuk" aria-label="Kaldır" title="Kaldır" onClick={() => t.degistir((l) => l.filter((y) => y.id !== x.id))}><I n="trash" s={13} /></button>
            </div>
          </div>
        </div>
      ))}
      <KaydetSatiri degisti={t.degisti} vazgec={t.vazgec} kaydet={kaydet}>
        <button className="btn ince" onClick={() => t.degistir((l) => [...l, { id: `slayt-${Date.now()}`, gorsel: '', etiket: '', baslik: '', altBaslik: '' }])}><I n="plus" s={14} /> Slayt ekle</button>
      </KaydetSatiri>
    </div>
  )
}

const ARAC_ALANLARI = [['ad', 'Ad'], ['yil', 'Yıl veya sezon'], ['kategori', 'Kategori'], ['durum', 'Durum veya derece']] as const

function Araclar() {
  const s = useS()
  // Araç listesi sitenin kodundan gelir (her aracın sayfası derlemede oluşur); kayıt yalnız bilgisini değiştirir
  const t = useTaslak<SiteArac>(VARSAYILAN_ARACLAR.map((a) => ({ ...a, ...s.veri.site_araclar?.find((x) => x.id === a.id) })))
  const kaydet = () => {
    if (t.liste.some((x) => !x.ad.trim())) return s.tost('Araç adı boş olamaz')
    if (t.cakisti()) return s.tost(CAKISMA)
    s.guncelle((v) => ({ ...v, site_araclar: t.liste }))
    s.kaydet('uye', 'Sitedeki araç bilgilerini güncelledi')
    s.tost('Araçlar güncellendi')
    t.vazgec()
  }
  return (
    <div style={{ maxWidth: 760, display: 'grid', gap: 10 }}>
      <div className="s">Sitenin araçlar sayfasındaki bilgiler. Yeni araç sitenin koduna eklenir. Teknik ölçü yazmayın, yapay zeka görseli kullanmayın.</div>
      {t.liste.map((x) => (
        <div key={x.id} className="blok" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <Foto yol={x.gorsel} klasor="araclar" degis={(gorsel) => t.alan(x.id, { gorsel })} />
          <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: 8 }}>
            {ARAC_ALANLARI.map(([k, a]) => <input key={k} className="alan" placeholder={a} aria-label={a} value={x[k]} onChange={(e) => t.alan(x.id, { [k]: e.target.value })} />)}
            <textarea className="alan" style={{ minHeight: 90 }} placeholder="Tanıtım yazısı" value={x.ozet} onChange={(e) => t.alan(x.id, { ozet: e.target.value })} />
          </div>
        </div>
      ))}
      <KaydetSatiri degisti={t.degisti} vazgec={t.vazgec} kaydet={kaydet} />
    </div>
  )
}
