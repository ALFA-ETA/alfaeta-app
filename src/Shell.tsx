import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { tembel } from './tembel'
import { birim, gorevBittiMi, mezunMu, TAKIM_BILGI, type Kanal as KanalT, type Uye, aktifSezon } from './data/demo'
import { duyuruGorur, kanalListesi } from './hesap'
import { simdiStr } from './mesaj'
import { AydinlatmaPenceresi, aydinlatmaGerek, ZetaIzinPenceresi } from './gizlilik'
const KanalAyar = tembel(() => import('./pages/KanalAyar'))
import { useS, type SayfaId } from './store'
import { Av, DepoImg, DURUM, I, Pencere } from './ui'
import { DurumMenu } from './profil'
import { MenuAyrac, MenuOge, SagMenu } from './ui'
import { sessizMi, sessizYazi, SUSTUR, susturBitis, useKanalTercih } from './kanalTercih'
import Giris from './pages/Giris'
import { ekranAl, HataBildirPencere } from './hataBildir'
import ZetaAsistan from './ZetaAsistan'
import Acilis, { BaglantiUyarisi } from './Acilis'
import Bugun from './pages/Bugun'
const Gorevler = tembel(() => import('./pages/Gorevler'))
const Raporlar = tembel(() => import('./pages/Raporlar'))
const TestGunlugu = tembel(() => import('./pages/TestGunlugu'))
const TTR = tembel(() => import('./pages/TTR'))
const TeknikHazirlik = tembel(() => import('./pages/TeknikHazirlik'))
import Kurulum from './pages/Kurulum'
const Takvim = tembel(() => import('./pages/Takvim'))
const Ekip = tembel(() => import('./pages/Ekip'))
const UyeKartlari = tembel(() => import('./pages/UyeKartlari'))
const Arsiv = tembel(() => import('./pages/Arsiv'))
const Sezonlar = tembel(() => import('./pages/Sezonlar'))
const SezonSayfasi = tembel(() => import('./pages/Sezonlar').then((m) => ({ default: m.SezonSayfasi })))
const Kanal = tembel(() => import('./pages/Kanal'))
const Kaptan = tembel(() => import('./pages/Kaptan'))
const Sponsorlar = tembel(() => import('./pages/Sponsorlar'))
import { sponsorBekleyen } from './sponsor'
const AyarlarPenceresi = tembel(() => import('./pages/Ayarlar'))
import { panelGorur } from './roller'
const SezonAyar = tembel(() => import('./pages/SezonAyar'))
const AracAyar = tembel(() => import('./pages/AracAyar'))
const Votol = tembel(() => import('./pages/Votol'))
import { ONLINE } from './online'
const MalzemeSayfasi = tembel(() => import('./pages/Malzeme'))
import { sesHazirla } from './ses'
import Tur from './pages/Tur'
const AracModu = tembel(() => import('./pages/AracModu'))
const PitDuvari = tembel(() => import('./pages/PitDuvari'))
import { GENEL_TUR, SAYFA_TURLARI, sayfaTurAnahtari } from './turlar'
import Surukle from './pencere'
import { pencereModu } from './pencereBoyut'
import { kisayolAl, kisayolEslesir, kisayolYazi, KMD } from './kisayol'
import { TakimLogo } from './ozelGun'
import { RozetKutlama } from './rozet'
import { BildirimDinle } from './bildirim'

export const rolAdi = (u: Uye) => (u.rol === 'ana' ? 'Takım Kaptanı' : u.rol === 'kaptan' ? `${birim(u.birim).kisa} Kaptanı` : `${birim(u.birim).kisa} · ${u.etiketler[0] ?? 'Üye'}`)

/** Açılış ekranı uygulama başına bir kez (çıkış yapıp girince tekrar gösterilmez) */
let acilisGosterildi = false

export default function Shell() {
  const s = useS()
  const { ben, ayar, katman, katmanAc } = s

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (document.body.dataset.kisayolKayit === '1') return
      const ks = ayar.kisayollar
      if (kisayolEslesir(e, kisayolAl(ks, 'ayarlar'))) { e.preventDefault(); katmanAc('ayarlar'); return }
      if (kisayolEslesir(e, kisayolAl(ks, 'ara')) && ben && !mezunMu(ben)) { e.preventDefault(); katmanAc('ara'); return }
      if (kisayolEslesir(e, kisayolAl(ks, 'zeta')) && ben && !mezunMu(ben)) { e.preventDefault(); katmanAc(katman === 'zeta' ? null : 'zeta'); return }
      if (kisayolEslesir(e, kisayolAl(ks, 'yan'))) { e.preventDefault(); yanRef.current(); return }
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [katman, katmanAc, ben, ayar.kisayollar]) // eslint-disable-line react-hooks/exhaustive-deps
  // Gizlenebilir kenar çubuğu: ⌘S ya da düğme; gizliyken ekranın kenarına gelince kayarak açılır
  const [kayan, setKayan] = useState(false)
  const [hata, setHata] = useState<{ ekran: string | null } | null>(null)
  const [mobilMenu, setMobilMenu] = useState(false)
  const kayanZaman = useRef(0)
  const yanDegis = () => { s.ayarla({ yanGizli: !s.ayar.yanGizli }); setKayan(false) }
  const yanRef = useRef(yanDegis); yanRef.current = yanDegis
  const kaydirAc = () => { clearTimeout(kayanZaman.current); setKayan(true) }
  const [acilis, setAcilis] = useState(!acilisGosterildi)
  const kaydirKapat = () => { clearTimeout(kayanZaman.current); kayanZaman.current = window.setTimeout(() => setKayan(false), 350) }

  useEffect(() => {
    const f = () => setMobilMenu((v) => !v)
    window.addEventListener('alfaeta-mobil-menu', f)
    return () => window.removeEventListener('alfaeta-mobil-menu', f)
  }, [])
  useEffect(() => { setMobilMenu(false) }, [s.konum.sayfa, s.konum.kanal, katman])
  // Malzeme QR etiketi okutulunca (#malzeme=kimlik) giriş ve veri hazır olur olmaz malzeme sayfası açılır
  const qrHazir = !!ben && s.baglanti === 'hazir'
  useEffect(() => {
    if (!qrHazir) return
    const f = () => { if (/^#malzeme=/.test(window.location.hash)) s.git({ sayfa: 'malzeme' }) }
    f(); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f)
  }, [qrHazir]) // eslint-disable-line react-hooks/exhaustive-deps

  // Veri yüklenirken pencere olduğu gibi kalır; boyut sadece açılış/giriş ile uygulama arasında değişir
  const pencere = acilis || (s.baglanti !== 'yukleniyor' && (!ben || s.baglanti === 'giris')) ? 'kucuk' : s.baglanti === 'yukleniyor' ? null : 'buyuk'
  useLayoutEffect(() => { if (pencere) pencereModu(pencere) }, [pencere])
  if (acilis) return <><Surukle /><Acilis bitti={() => { acilisGosterildi = true; setAcilis(false) }} /><Tostlar /></>
  if (s.baglanti === 'yukleniyor') return <><Surukle /><div className="acilis-yukleniyor"><img src="/logo-k.png" alt="" /><span>Takım verileri yükleniyor…</span></div><Tostlar /></>
  if (!ben || s.baglanti === 'giris') return <><Surukle /><Giris /><Tostlar /></>
  if (s.veri.kurulum && ben.rol === 'ana') return <><Surukle /><Kurulum /><Tostlar /></>

  const turAd = sayfaTurAnahtari(s.konum.sayfa, s.konum.kanal)
  const sayfaTur = SAYFA_TURLARI[turAd] && (turAd !== 'kaptan' || s.kaptan) ? { anahtar: `${ben.id}:${turAd}`, ...SAYFA_TURLARI[turAd] } : null
  const zoom = ayar.yazi === 'kucuk' ? 0.93 : ayar.yazi === 'buyuk' ? 1.08 : 1
  return (
    <>
      <Surukle />
      <div className={`uyg ${ayar.yan === 'sag' ? 'sag-yan' : ''} ${ayar.yanGizli ? 'yan-gizli' : ''} ${ayar.yanGizli && kayan ? 'yan-kayan' : ''} ${katman === 'zeta' ? 'zeta-acik' : ''} ${mobilMenu ? 'mobil-menu-acik' : ''}`} style={{ zoom }}>
        {mobilMenu && <div className="mobil-ortu" onClick={() => setMobilMenu(false)} />}
        {ayar.yanGizli && <div className="yan-kenar" onMouseEnter={kaydirAc} />}
        {ayar.yanGizli && <button className="yan-ac-btn" onClick={yanDegis} data-ipucu={kisayolYazi(kisayolAl(ayar.kisayollar, 'yan')) ? `Kenar çubuğunu göster (${kisayolYazi(kisayolAl(ayar.kisayollar, 'yan'))})` : 'Kenar çubuğunu göster'}><I n="panel-left-open" s={17} /></button>}
        <Yan gizliDegis={yanDegis} uzerinde={ayar.yanGizli ? kaydirAc : undefined} ayrildi={ayar.yanGizli ? kaydirKapat : undefined} hataBaslat={() => { setMobilMenu(false); void ekranAl().then((ekran) => setHata({ ekran })) }} />
        {hata && ben && <HataBildirPencere ilkEkran={hata.ekran} sayfa={s.konum.sayfa} kapat={() => setHata(null)} />}
        <main className="ana"><Suspense fallback={<div className="bos">Yükleniyor…</div>}><Icerik /></Suspense></main>
        {katman === 'zeta' && <ZetaAsistan kapat={() => s.katmanAc(null)} zoom={zoom} />}
      </div>
      <Suspense fallback={null}>
      {katman === 'ayarlar' || katman?.startsWith('ayarlar:') ? <AyarlarPenceresi /> : null}
      {katman === 'takim' && <TakimKarti />}
      {katman?.startsWith('sezon-ayar') && <SezonAyar />}
      {katman === 'ara' && <AraPenceresi />}
      {!katman && !mezunMu(ben) && s.konum.sayfa !== 'kanal' && (
        <button type="button" className={`zeta-fab ${ayar.yan === 'sag' ? 'sol' : ''}`} data-ipucu="ZETA'ya sor" aria-label="ZETA AI Asistanı" onClick={() => s.katmanAc('zeta')}>
          <img src="/zeta-logo.webp" alt="ZETA" />
        </button>
      )}
      {(katman === 'arac' || katman === 'arac:geri') && <AracModu />}
      {katman?.startsWith('arac-ayar') && <AracAyar />}
      {!ONLINE && katman?.startsWith('votol') && <Votol />}
      </Suspense>
      {s.sezon === s.aktifSezonId && !katman && !mezunMu(ben) && !aydinlatmaGerek(ben) && (!s.turGoruldu.includes(ben.id)
        ? <Tur key="genel" genel anahtar={ben.id} adimlar={GENEL_TUR} />
        : sayfaTur && !s.turGoruldu.includes(sayfaTur.anahtar) && <Tur key={sayfaTur.anahtar} anahtar={sayfaTur.anahtar} ad={sayfaTur.ad} adimlar={sayfaTur.adimlar} />)}
      {aydinlatmaGerek(ben) && !katman && <AydinlatmaPenceresi />}
      <ZetaIzinPenceresi />
      <BaglantiUyarisi />
      <BildirimDinle />
      <RozetKutlama bekle={!!katman || aydinlatmaGerek(ben) || (s.sezon === s.aktifSezonId && (!s.turGoruldu.includes(ben.id) || (!!sayfaTur && !s.turGoruldu.includes(sayfaTur.anahtar))))} />
      <Tostlar />
    </>
  )
}

function Icerik() {
  const s = useS()
  const { ben, konum, sezon, aktifSezonId } = s
  if (mezunMu(ben)) {
    if (konum.sayfa === 'ekip') return <Ekip />
    if (konum.sayfa === 'kartlar') return <UyeKartlari />
    if (konum.sayfa === 'sezon' || sezon !== aktifSezonId) return <SezonSayfasi />
    return <Sezonlar />
  }
  if (sezon !== aktifSezonId && !['arsiv', 'sezonlar'].includes(konum.sayfa)) return <SezonSayfasi />
  switch (konum.sayfa) {
    case 'pit': return <PitDuvari />
    case 'gorevler': return <Gorevler />
    case 'raporlar': return <Raporlar />
    case 'ttr': return <TTR key={konum.sekme} />
    case 'hazirlik': return <TeknikHazirlik />
    case 'test': return <TestGunlugu key={konum.sekme} />
    case 'malzeme': return <MalzemeSayfasi />
    case 'takvim': return <Takvim key={konum.sekme} />
    case 'ekip': return <Ekip />
    case 'kartlar': return <UyeKartlari />
    case 'arsiv': return <Arsiv />
    case 'sezonlar': return <Sezonlar />
    case 'kanal': return <Kanal key={konum.kanal} />
    case 'kaptan': return panelGorur(ben) ? <Kaptan /> : <Bugun />
    case 'sponsor': return s.veri.sponsorAdaylari ? <Sponsorlar key={konum.sekme} /> : <Bugun />
    case 'sezon': return <SezonSayfasi />
    default: return <Bugun />
  }
}

function Yan({ gizliDegis, uzerinde, ayrildi, hataBaslat }: { gizliDegis: () => void; uzerinde?: () => void; ayrildi?: () => void; hataBaslat: () => void }) {
  const s = useS()
  const { ben, t, konum, git, veri, sezon, katmanAc } = s
  const [sezonAcik, setSezonAcik] = useState(false)
  const [kanalEkle, setKanalEkle] = useState(false)
  const [durumAcik, setDurumAcik] = useState(false)
  const [sagTik, setSagTik] = useState<{ id: string; x: number; y: number } | null>(null)
  const [duzenle, setDuzenle] = useState<KanalT | null>(null)
  const kt = useKanalTercih()
  const aktif = sezon === s.aktifSezonId
  const mezun = mezunMu(ben)
  const sezonAd = veri.sezonlar.find((x) => x.id === sezon)?.ad ?? sezon
  const bekleyen = veri.gorevler.filter((g) => g.atanan === ben!.id && !gorevBittiMi(veri, g) && g.asama !== 'kontrol').length

  const haftaOnce = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)
  const raporYok = !veri.raporlar.some((r) => r.uye === ben!.id && r.tarih >= haftaOnce)
  type MOge = [SayfaId, string, string, number?, boolean?]
  // Kenar çubuğu grupları: başlık '' = başlıksız (Bugün). Başlıklar katlanabilir.
  const gruplar: [string, MOge[]][] = mezun
    ? [['Arşiv', aktif
        ? [['sezonlar', 'images', 'Sezonlar ve Galeri'], ['ekip', 'users', 'Ekip'], ['kartlar', 'id-card', 'Üye Kartları']]
        : [['sezon', 'flag', 'Sezon sayfası'], ['sezonlar', 'images', 'Sezonlar ve Galeri'], ['ekip', 'users', 'Ekip'], ['kartlar', 'id-card', 'Üye Kartları']]]]
    : aktif
      ? [['', [['bugun', 'sun', 'Bugün']]],
        ['İşlerim', [['gorevler', 'list-checks', 'Görevlerim', bekleyen], ['raporlar', 'file-text', 'Raporlarım', 0, raporYok]]],
        ['Takım Çalışması', [['takvim', 'calendar', 'Takvim'], ['test', 'flask', 'Test Günlüğü'], ['malzeme', 'package', 'Malzeme Listesi'], ['ttr', 'bar-chart', 'TTR İlerleyişi']]],
        ['Takım', [['ekip', 'users', 'Ekip'], ['kartlar', 'id-card', 'Üye Kartları'], ['arsiv', 'layers', 'Dosya Arşivi'], ['sezonlar', 'images', 'Sezonlar ve Galeri'], ...(veri.sponsorAdaylari ? [['sponsor', 'handshake', 'Sponsorlar', sponsorBekleyen(veri, ben!).length] as MOge] : [])]]]
      : [['', [['sezon', 'flag', 'Sezon sayfası'], ['arsiv', 'layers', 'Dosya Arşivi'], ['sezonlar', 'images', 'Sezonlar ve Galeri']]]]
  const [kapali, setKapali] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('alfaeta-menu-kapali') ?? '[]') } catch { return [] } })
  const katla = (g: string) => { const n = kapali.includes(g) ? kapali.filter((x) => x !== g) : [...kapali, g]; setKapali(n); try { localStorage.setItem('alfaeta-menu-kapali', JSON.stringify(n)) } catch { /* yok */ } }
  const duz = gruplar.flatMap(([, l]) => l.map((x) => x[0]))
  const sayfaKisayolAcik = s.ayar.sayfaKisayol !== false
  useEffect(() => {
    if (!sayfaKisayolAcik) return
    const f = (e: KeyboardEvent) => {
      if (document.body.dataset.kisayolKayit === '1') return
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)) { const id = duz[+e.key - 1]; if (id) { e.preventDefault(); git({ sayfa: id }) } }
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })
  const yanKisayol = kisayolYazi(kisayolAl(s.ayar.kisayollar, 'yan'))
  const araKisayol = kisayolYazi(kisayolAl(s.ayar.kisayollar, 'ara'))
  const ayarKisayol = kisayolYazi(kisayolAl(s.ayar.kisayollar, 'ayarlar'))

  const okunmamis = (id: string) => {
    const son = s.okunanKanal[id] ?? 0
    if (id === 'duyurular') return veri.duyurular.some((d) => new Date(d.zaman).getTime() > son && d.yazar !== ben!.id && duyuruGorur(d, ben!))
    if (id === 'kurallar') return !veri.kurallarOkuyan.includes(ben!.id)
    return veri.mesajlar.some((m) => m.kanal === id && m.yazar !== ben!.id && new Date(m.zaman).getTime() > son)
  }

  return (
    <aside className="yan" onMouseEnter={uzerinde} onMouseLeave={ayrildi}>
      <button className="yan-gizle-btn" onClick={gizliDegis} data-ipucu={s.ayar.yanGizli ? `Kenar çubuğunu sabitle${yanKisayol ? ` (${yanKisayol})` : ''}` : `Kenar çubuğunu gizle${yanKisayol ? ` (${yanKisayol})` : ''}`}><I n={s.ayar.yanGizli ? 'panel-left-open' : 'panel-left'} s={16} /></button>
      {kanalEkle && <Suspense fallback={null}><KanalAyar kapat={() => setKanalEkle(false)} /></Suspense>}
      <div className="tepe" data-tauri-drag-region>
        <button className="tepe-logo" onClick={() => katmanAc('takim')} title="Alfa Eta hakkında"><TakimLogo alt="Alfa Eta" /></button>
        <div style={{ minWidth: 0, position: 'relative' }}>
          <b>Alfa Eta</b>
          <span className="unvan">{t('Elektrikli Araç Takımı')}</span>
          <button className="sezon-btn" onClick={() => setSezonAcik(!sezonAcik)}>{sezonAd} {t('Sezonu')} <I n="chevron-down" s={13} /></button>
          {sezonAcik && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 80 }} onClick={() => setSezonAcik(false)} />
              <div className="acilir" style={{ top: '100%', left: -6, width: 220, marginTop: 4 }}>
                {veri.sezonlar.map((z) => (
                  <button key={z.id} className="oge" onClick={() => { s.sezonSec(z.id); setSezonAcik(false) }}>
                    {z.ad} {t('Sezonu')}{z.aktif && <span className="rozet" style={{ ['--c' as string]: '#2E9E5B', marginLeft: 'auto' }}>Aktif</span>}
                    {z.id === sezon && !z.aktif && <I n="check" s={14} style={{ marginLeft: 'auto' }} />}
                  </button>
                ))}
                {s.ana && <><div className="arac-ayrac" /><button className="oge" onClick={() => { setSezonAcik(false); katmanAc('sezon-ayar') }}><I n="settings" s={15} />Sezon ayarları</button></>}
              </div>
            </>
          )}
        </div>
      </div>
      {aktif && !mezun && (() => { const am = aktifSezon(s.veri).aracModu; const hazir = am?.durum === 'hazir'; return (
        <button className={`arac-mod-btn ${hazir ? 'hazir' : 'atolyede'}`} onClick={() => { sesHazirla(); katmanAc('arac') }} data-tur="arac">
          <span className="amb-ik"><I n={hazir ? 'car' : 'wrench'} s={16} /></span>
          <span className="amb-yazi"><b>Araç Modu</b><small>{hazir ? `${am!.ad} · canlı` : 'Atölyede · hazırlanıyor'}</small></span>
          <span className="amb-canli" />
        </button>) })()}
      {!mezun && <button className="ara-btn" data-tur="ara" onClick={() => katmanAc('ara')}><I n="search" s={14} />{t('Ara')}{araKisayol && <kbd>{araKisayol}</kbd>}</button>}
      {mezun && <div className="arsiv-not"><I n="graduation-cap" s={14} /><span style={{ flex: 1 }}>Mezun · Arşiv ve profil</span></div>}
      {!aktif && (
        <div className="arsiv-not"><I n="lock" s={14} /><span style={{ flex: 1 }}>{sezonAd} · {t('salt okunur arşiv')}</span><button className="etk" style={{ textDecoration: 'underline' }} onClick={() => s.sezonSec(s.aktifSezonId)}>{t('Aktif sezona dön')}</button></div>
      )}
      <div className="yan-kaydir">
        {aktif && !mezun && panelGorur(ben) && (
          <button className={`oge kaptan ${konum.sayfa === 'kaptan' ? 'secili' : ''}`} onClick={() => git({ sayfa: 'kaptan' })} data-tur="kaptan"><I n="crown" s={17} />{t('Kaptan Paneli')}</button>
        )}
        {gruplar.map(([g, l]) => (
          <div key={g || 'ust'}>
            {g && <button className={`bolum katla ${kapali.includes(g) ? "kapali" : ""}`} onClick={() => katla(g)}>{t(g)}<I n={kapali.includes(g) ? 'chevron-right' : 'chevron-down'} s={13} /></button>}
            {!kapali.includes(g) && l.map(([id, ik, ad, n, nokta]) => {
              const sira = duz.indexOf(id) + 1
              return <button key={id} className={`oge ${konum.sayfa === id ? 'secili' : ''}`} onClick={() => git({ sayfa: id })} data-tur={id} title={sayfaKisayolAcik && sira <= 9 ? `${t(ad)} · ${KMD}${sira}` : t(ad)}><I n={ik} s={17} />{t(ad)}{n ? <em>{n}</em> : nokta ? <i className="oge-nokta" title="Bu hafta rapor yazmadın" /> : null}</button>
            })}
          </div>
        ))}
        {aktif && !mezun && (
          <>
            <div className="bolum">Takım bilgisi</div>
            <button className={`oge ${konum.sayfa === 'kanal' && konum.kanal === 'duyurular' ? 'secili' : ''}`} onClick={() => git({ sayfa: 'kanal', kanal: 'duyurular' })} data-tur="duyurular"><I n="megaphone" s={16} />Duyurular{okunmamis('duyurular') && !sessizMi(kt.tercih('duyurular')) && <i className="oge-nokta" title="Okunmamış duyuru var" />}</button>
            <button className={`oge ${konum.sayfa === 'kanal' && konum.kanal === 'kurallar' ? 'secili' : ''}`} onClick={() => git({ sayfa: 'kanal', kanal: 'kurallar' })} data-tur="kurallar"><I n="scroll-text" s={16} />Takım kuralları{okunmamis('kurallar') && <i className="oge-nokta" title="Kuralları henüz okumadın" />}</button>
            <div className="bolum">{t('Kanallar')}{s.ana && <button className="ikon-btn" style={{ marginLeft: 'auto', width: 22, height: 22 }} title="Kanal ekle" onClick={() => setKanalEkle(true)}><I n="plus" s={14} /></button>}</div>
            <div data-tur="sohbet">
              {[...kanalListesi(veri)].filter((k) => k.tur === 'sohbet' && s.kanalGorunur(k.id)).sort((a, b) => (kt.sabit.includes(b.id) ? 1 : 0) - (kt.sabit.includes(a.id) ? 1 : 0)).map((k) => {
                const sessiz = sessizMi(kt.tercih(k.id))
                const yeni = okunmamis(k.id) && !sessiz
                const sec = konum.sayfa === 'kanal' && konum.kanal === k.id
                return (
                  <button key={k.id} className={`kanal ${yeni ? 'okun' : ''} ${sec ? 'secili' : ''} ${sessiz ? 'sessiz' : ''}`} style={{ ['--c' as string]: k.renk }} onClick={() => git({ sayfa: 'kanal', kanal: k.id })}
                    onContextMenu={(e) => { e.preventDefault(); setSagTik({ id: k.id, x: e.clientX, y: e.clientY }) }}>
                    <span className="ik"><I n={k.ikon} s={13} w={2.2} /></span>{k.ad}
                    {kt.sabit.includes(k.id) && <I n="pin" s={11} style={{ marginLeft: 'auto', opacity: 0.5, flexShrink: 0 }} />}
                    {sessiz && <I n="bell-off" s={12} style={{ marginLeft: kt.sabit.includes(k.id) ? 4 : 'auto', opacity: 0.55, flexShrink: 0 }} />}
                    {yeni && !sec && <span className="nokta" />}
                  </button>
                )
              })}
              {sagTik && <KanalMenu id={sagTik.id} x={sagTik.x} y={sagTik.y} kapat={() => setSagTik(null)} duzenle={(k) => setDuzenle(k)} olustur={() => setKanalEkle(true)} />}
              {duzenle && <Suspense fallback={null}><KanalAyar kanal={duzenle} kapat={() => setDuzenle(null)} /></Suspense>}
            </div>
          </>
        )}
      </div>
      <div className="ben" data-tur="ben" style={{ position: 'relative' }}>
        {durumAcik && <DurumMenu kapat={() => setDurumAcik(false)} />}
        <button className="ben-tik" onClick={() => setDurumAcik(!durumAcik)} title="Durumunu değiştir">
          <Av u={ben!} s={34} durum kenar="var(--yan-kutu-dolu)" />
          <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}><b>{ben!.ad}</b><div className="etk" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{DURUM[ben!.durum][0]}</div></div>
        </button>
        <button className="ikon-btn tur-yardim" data-ipucu="Bu sayfanın eğitimini başlat" onClick={() => { const k = sayfaTurAnahtari(konum.sayfa, konum.kanal); if (SAYFA_TURLARI[k]) s.turTekrar(`${ben!.id}:${k}`) }}><I n="help" s={16} /></button>
        {!mezun && <button className="ikon-btn" data-ipucu="Hata bildir: ekran görüntüsü ve sürüm eklenir" onClick={hataBaslat} aria-label="Hata bildir"><I n="alert" s={16} /></button>}
        <button className="ikon-btn" onClick={() => katmanAc('ayarlar')} title={ayarKisayol ? `${t('Ayarlar')} (${ayarKisayol})` : t('Ayarlar')}><I n="settings" s={16} /></button>
      </div>
    </aside>
  )
}

function Tostlar() {
  const { tostlar } = useS()
  return <div className="tost-alan">{tostlar.map((x) => <div key={x.id} className="tost"><I n="circle-check" s={16} />{x.metin}</div>)}</div>
}

function TakimKarti() {
  const s = useS()
  const { katmanAc, veri, kaptan, git } = s
  const ref = useRef<HTMLDivElement>(null)
  const b = veri.takim ?? TAKIM_BILGI
  const satir = (a: string, b: ReactNode) => <div className="satir"><span className="etk" style={{ width: 96, flexShrink: 0 }}>{a}</span><div>{b}</div></div>
  return (
    <>
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.18)', zIndex: 95 }} onClick={() => katmanAc(null)} />
      <div ref={ref} className="acilir takim-kart" style={{ position: 'fixed', left: 16, top: 'calc(84px + var(--ust-bosluk))', width: 480, padding: 0, overflow: 'hidden', zIndex: 96 }}>
        <DepoImg src={b.kapak ?? '/banner.jpg'} alt="Alfa Eta Elektrikli Araç Takımı" style={{ width: '100%', display: 'block' }} />
        <div style={{ padding: '14px 20px 18px' }}>
          <div style={{ fontWeight: 750, fontSize: 18 }}>{b.ad}</div>
          <div className="etk">{b.alt}</div>
          <p style={{ lineHeight: 1.55, margin: '10px 0 4px' }}>{b.aciklama}</p>
          {satir('Araçlar', b.araclar)}
          {satir('Başarılar', b.basarilar)}
          {satir('Sponsorlar', b.sponsorlar)}
          {satir('Bu sezon', `Kaptan ${veri.uyeler.find((u) => u.rol === 'ana')?.ad ?? ''} · 4 birim · ${veri.uyeler.length} kişi`)}
          {satir('İletişim', b.iletisim)}
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center' }}><span className="etk">Bu bilgileri kaptanlar düzenler.</span>
            {kaptan && <button className="btn ince kucuk sag" onClick={() => { if (s.ana) katmanAc('sezon-ayar:takim'); else { katmanAc(null); git({ sayfa: 'kaptan', sekme: 'takim' }) } }}><I n="pencil" s={12} /> Düzenle</button>}</div>
        </div>
      </div>
    </>
  )
}

function AraPenceresi() {
  const s = useS()
  const [q, setQ] = useState('')
  const [sec, setSec] = useState(0)
  const mezun = mezunMu(s.ben)
  const sonuc = useMemo(() => {
    const k = q.trim().toLocaleLowerCase('tr')
    const sayfalar: [SayfaId, string, string][] = mezun
      ? [['ekip', 'users', 'Ekip'], ['kartlar', 'id-card', 'Üye Kartları'], ['sezonlar', 'images', 'Sezonlar ve Galeri']]
      : [['bugun', 'sun', 'Bugün'], ['gorevler', 'list-checks', 'Görevlerim'], ['raporlar', 'file-text', 'Raporlarım'], ['ttr', 'bar-chart', 'TTR İlerleyişi'], ['test', 'flask', 'Test Günlüğü'], ['malzeme', 'package', 'Malzeme Listesi'], ['takvim', 'calendar', 'Takvim'], ['ekip', 'users', 'Ekip'], ['kartlar', 'id-card', 'Üye Kartları'], ['arsiv', 'layers', 'Dosya Arşivi'], ['sezonlar', 'images', 'Sezonlar ve Galeri'], ...(s.veri.sponsorAdaylari ? [['sponsor', 'handshake', 'Sponsorlar'] as [SayfaId, string, string]] : [])]
    const l: { ik: string; ad: string; alt: string; git: () => void }[] = []
    const uy = (x: string) => !k || x.toLocaleLowerCase('tr').includes(k)
    sayfalar.filter(([, , a]) => uy(a)).forEach(([id, ik, a]) => l.push({ ik, ad: a, alt: 'Sayfa', git: () => s.git({ sayfa: id }) }))
    if (!mezun) {
      kanalListesi(s.veri).filter((c) => s.kanalGorunur(c.id) && uy(c.ad)).forEach((c) => l.push({ ik: c.ikon, ad: c.ad, alt: 'Kanal', git: () => s.git({ sayfa: 'kanal', kanal: c.id }) }))
    }
    if (k) {
      s.veri.uyeler.filter((u) => uy(u.ad) || u.etiketler.some(uy)).forEach((u) => l.push({ ik: 'users', ad: u.ad, alt: rolAdi(u), git: () => s.git({ sayfa: 'ekip', sekme: u.id }) }))
      if (!mezun) {
        s.veri.dosyalar.filter((d) => uy(d.ad)).forEach((d) => l.push({ ik: 'file', ad: d.ad, alt: 'Dosya', git: () => s.git({ sayfa: 'arsiv' }) }))
        s.veri.testler.filter((d) => uy(d.baslik) || uy(d.altSistem)).forEach((d) => l.push({ ik: 'flask', ad: d.baslik, alt: 'Test kaydı', git: () => s.git({ sayfa: 'test', sekme: d.id }) }))
        // Mesajlar: yalnız görebildiği kanallardan, en yeni 8 eşleşme (son 3000 mesaja bakılır)
        const kanalOk = new Map<string, boolean>()
        const gorunurMu = (id: string) => { if (!kanalOk.has(id)) kanalOk.set(id, s.kanalGorunur(id)); return kanalOk.get(id)! }
        const mesajlar = s.veri.mesajlar
        let bulunan = 0
        for (let i = mesajlar.length - 1; i >= 0 && i >= mesajlar.length - 3000 && bulunan < 8; i--) {
          const m = mesajlar[i]
          if (!m.metin || !uy(m.metin) || !gorunurMu(m.kanal)) continue
          if (m.zamanli && m.zamanli > simdiStr() && m.yazar !== s.ben?.id) continue   // zamanı gelmemiş mesaj yalnız yazarına
          bulunan++
          const kanalAd = kanalListesi(s.veri).find((c) => c.id === m.kanal)?.ad ?? 'kanal'
          l.push({ ik: 'message-square', ad: `${s.uye(m.yazar)?.ad ?? m.yazar}: ${m.metin.slice(0, 70)}`, alt: `#${kanalAd}`, git: () => s.git({ sayfa: 'kanal', kanal: m.kanal }) })
        }
        // Görevler: üye yalnız kendi görevlerini, kaptan ve üst roller tümünü görür
        const ben = s.ben
        if (ben) {
          s.veri.gorevler.filter((g) => (ben.rol !== 'uye' || g.atanan === ben.id || !!g.ekip?.includes(ben.id)) && uy(g.baslik))
            .slice(0, 6).forEach((g) => l.push({ ik: 'list-checks', ad: g.baslik, alt: 'Görev', git: () => s.git({ sayfa: 'gorevler', sekme: g.id }) }))
          s.veri.raporlar.filter((r) => (ben.rol !== 'uye' || r.uye === ben.id) && (uy(r.metin) || uy(r.calisma ?? '')))
            .slice(0, 5).forEach((r) => l.push({ ik: 'file-text', ad: r.calisma || r.metin.slice(0, 70), alt: 'Rapor', git: () => s.git({ sayfa: 'raporlar' }) }))
        }
        // Malzemeler: herkes tüm birimlerin listesini görür
        ;(s.veri.malzemeler ?? []).filter((m) => !m.arsiv && [m.ad, m.kod, m.takmaAd, m.kategori, m.yer].some((x) => !!x && uy(x)))
          .slice(0, 8).forEach((m) => l.push({ ik: 'package', ad: m.ad, alt: `${birim(m.birim).kisa} · Malzeme`, git: () => s.git({ sayfa: 'malzeme' }) }))
      }
    }
    return l.slice(0, 40)
  }, [q, s, mezun])
  const aktifSec = Math.min(sec, Math.max(0, sonuc.length - 1))
  return (
    <Pencere kapat={() => s.katmanAc(null)} genislik={560} sinif="ara-pencere" style={{ padding: 14, alignSelf: 'start', marginTop: 90 }}>
      <input
        autoFocus
        className="alan"
        placeholder={mezun ? 'Sayfa veya kişi ara…' : 'Sayfa, kanal, mesaj, görev, rapor, malzeme, kişi ara…'}
        value={q}
        onChange={(e) => { setQ(e.target.value); setSec(0) }}
        style={{ width: 'calc(100% - 40px)' }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && sonuc.length) { e.preventDefault(); setSec((i) => (i + 1) % sonuc.length) }
          else if (e.key === 'ArrowUp' && sonuc.length) { e.preventDefault(); setSec((i) => (i - 1 + sonuc.length) % sonuc.length) }
          else if (e.key === 'Enter' && sonuc[aktifSec]) { e.preventDefault(); sonuc[aktifSec].git(); s.katmanAc(null) }
        }}
      />
      <div style={{ marginTop: 8, maxHeight: 380, overflowY: 'auto' }}>
        {sonuc.map((r, i) => (
          <button
            key={i}
            className={`oge ${i === aktifSec ? 'secili' : ''}`}
            style={{ color: 'var(--yazi)' }}
            onMouseEnter={() => setSec(i)}
            onClick={() => { r.git(); s.katmanAc(null) }}
          >
            <I n={r.ik} s={16} />{r.ad}<span className="etk" style={{ marginLeft: 'auto' }}>{r.alt}</span>
          </button>
        ))}
        {!sonuc.length && <div className="bos">Sonuç yok</div>}
      </div>
    </Pencere>
  )
}

function KanalMenu({ id, x, y, kapat, duzenle, olustur }: { id: string; x: number; y: number; kapat: () => void; duzenle: (k: KanalT) => void; olustur: () => void }) {
  const s = useS()
  const kt = useKanalTercih()
  const l = kanalListesi(s.veri)
  const i = l.findIndex((k) => k.id === id)
  const k = l[i]
  const t = kt.tercih(id)
  const sessiz = sessizMi(t)
  const [silOnay, setSilOnay] = useState(false)
  if (!k) return null
  const bitti = (f: () => void) => () => { f(); kapat() }
  const tasi = (y: number) => { const n = [...l]; [n[i], n[i + y]] = [n[i + y], n[i]]; s.guncelle((v) => ({ ...v, kanallar: n })); s.kaydet('kanal', 'Kanalların sırasını değiştirdi') }
  if (silOnay) return (
    <Pencere kapat={kapat} genislik={420}>
      <h2>#{k.ad} kanalını sil?</h2>
      <div style={{ margin: '8px 0 16px' }}>Kanaldaki tüm mesajlar silinir. Bu işlem geri alınamaz.</div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={kapat}>Vazgeç</button>
        <button className="btn kirmizi" onClick={() => { s.guncelle((v) => ({ ...v, kanallar: l.filter((x) => x.id !== id), mesajlar: v.mesajlar.filter((m) => m.kanal !== id) })); s.kaydet('kanal', `#${k.ad} kanalını sildi`); s.tost(`#${k.ad} silindi`); if (s.konum.kanal === id) s.git({ sayfa: 'kanal', kanal: 'genel' }); kapat() }}>Kanalı sil</button></div>
    </Pencere>
  )
  return (
    <SagMenu x={x} y={y} kapat={kapat}>
      <MenuOge ad="Okundu olarak işaretle" ikon="check" onClick={bitti(() => s.kanalOku(id))} />
      <MenuAyrac />
      <MenuOge ad={kt.sabit.includes(id) ? 'Sabitlemeyi kaldır' : 'Kanalı en üste sabitle'} alt="Sadece senin listende" ikon={kt.sabit.includes(id) ? 'pin-off' : 'pin'} onClick={bitti(() => kt.sabitDegis(id))} />
      {sessiz
        ? <MenuOge ad="Susturmayı kaldır" alt={sessizYazi(t)} ikon="bell" onClick={bitti(() => kt.ayarla(id, { sessizBitis: undefined }))} />
        : <MenuOge ad="Kanalı sustur">{SUSTUR.map(([a, dk]) => <MenuOge key={a} ad={a} onClick={bitti(() => { kt.ayarla(id, { sessizBitis: susturBitis(dk) }); s.tost(`#${k.ad} susturuldu`) })} />)}</MenuOge>}
      <MenuOge ad="Bildirim ayarları" alt={t.secim === 'hepsi' ? 'Tüm mesajlar' : t.secim === 'hic' ? 'Hiçbiri' : 'Sadece @etiketler'}>
        {([['hepsi', 'Tüm mesajlar'], ['etiket', 'Sadece @etiketler'], ['hic', 'Hiçbiri']] as const).map(([v, a]) => <MenuOge key={v} ad={a} secili={t.secim === v} onClick={bitti(() => kt.ayarla(id, { secim: v }))} />)}
      </MenuOge>
      <MenuAyrac />
      <MenuOge ad="Bağlantıyı kopyala" ikon="link" onClick={bitti(() => { void navigator.clipboard?.writeText(`alfaeta://kanal/${k.ad}`); s.tost('Kanal bağlantısı kopyalandı') })} />
      {s.ana && <>
        <MenuAyrac />
        <MenuOge ad="Kanalı düzenle" ikon="settings" onClick={bitti(() => duzenle(k))} />
        {i > 0 && <MenuOge ad="Yukarı taşı" ikon="chevron-up" onClick={bitti(() => tasi(-1))} />}
        {i < l.length - 1 && <MenuOge ad="Aşağı taşı" ikon="chevron-down" onClick={bitti(() => tasi(1))} />}
        <MenuOge ad="Kanal oluştur" ikon="plus" onClick={bitti(olustur)} />
        {k.tur === 'sohbet' && <MenuOge ad="Kanalı sil" ikon="trash" tehlike onClick={() => setSilOnay(true)} />}
      </>}
    </SagMenu>
  )
}
