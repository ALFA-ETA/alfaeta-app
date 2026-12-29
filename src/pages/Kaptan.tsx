import { izinVar } from '../roller'
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { aktifSezon, ALT_SISTEMLER, birim, bugunStr, ETKINLIK_RENK, gorevAnahtar, gorevAsama, gorevBitisTarihi, gorevBittiMi, gun, KADRO_DURUM, KURALLAR, mezunMu, sezonBasYil, sezonKimlik, sezonYili, type Gorev, type GorevAsama, type KadroDurum, type Sezon, TAKIM_BILGI, type BirimId, type DemoVeri, type Etkinlik, type KadroKisi, type KuralBolum, type TakimBilgi, type Uye } from '../data/demo'
import { ttrBos } from '../data/ttr'
import { davetKodu, katilim, siraliEtkinlik, yeniId } from '../hesap'
import { useS } from '../store'
import { EtkinlikSil } from '../tekrar'
import { Anahtar, Av, DepoImg, BirimRozet, birimSecenek, EkKart, I, kisiSecenek, Pencere, Rozet, Secici, Sekme, TarihSecici, TurRozet, useTarih, Ust, yerYazi } from '../ui'
import { resimYukle, dosyaUrl } from '../depo'
import { ONLINE, sb } from '../online'
import { rolAdi } from '../Shell'
import { EtkinlikEkle } from './Takvim'
import { DuyuruYaz } from './Kanal'
import { UyeKarti } from './Ekip'
import { SezonFormu } from './Sezonlar'
import { Emojiler } from './SezonAyar'
import { aktifSezonRozetleri } from '../rozet'
import { HaftalikOzet, NottanGorev } from '../KaptanAraclar'
import { DepoDurumuKarti } from '../DepoDurumu'
import { asamaYap, ASAMA_AD, ASAMALAR, beklenenIs, GorevPencere, onayYetkisi, SonGunRozet, tekilGorevler } from '../gorev'
import { yanitBul, YanitOzeti } from '../yanit'
import { OnayDurumu, TaahhutnameMetinKarti, TaahhutnameSablonKarti } from '../TaahhutnamePanel'
import { useBasvurular } from './SitePaneli'
import { WebSitesi } from './WebSitesi'
import { BirimSunumlari } from '../SponsorTanitim'

type Sk = 'yoklama' | 'gorevler' | 'raporlar' | 'aktiflik' | 'takvim' | 'duyuru' | 'uyeler' | 'kurallar' | 'takim' | 'sezon' | 'emoji' | 'site' | 'onaylar' | 'sponsor' | 'hatalar'

export default function Kaptan() {
  const s = useS()
  const { ben, ana, t, konum } = s
  const [secim, setSekme] = useState<Sk>((konum.sekme as Sk) ?? 'yoklama')
  useEffect(() => { if (konum.sekme) setSekme(konum.sekme as Sk) }, [konum.sekme])
  const [kap, setKap] = useState<BirimId | 'hepsi'>(ana ? 'hepsi' : ben!.birim)
  const basvurular = useBasvurular()
  const yeni = basvurular.liste?.filter((x) => x.durum === 'yeni').length
  const secenek: [Sk, string][] = [['yoklama', t('Yoklama')], ['gorevler', t('Görevler')], ['raporlar', t('Raporlar')], ['aktiflik', t('Aktiflik')], ['takvim', t('Takvim')], ['duyuru', t('Duyuru')], ['onaylar', 'Onaylar'], ['site', t('Web sitesi') + (yeni ? ` (${yeni})` : '')], ...(s.veri.sponsorAdaylari ? [['sponsor', t('Sponsor mailleri')] as [Sk, string]] : []), ['uyeler', t('Üyeler')], ['kurallar', t('Kurallar')], ['takim', t('Takım bilgileri')]]
  if (ana) secenek.splice(-3, 3, ['hatalar', 'Hata bildirimleri']) // kaptanlarda yönetim Sezon ayarları'nda
  else {   // kaptan olmayan yalnız rolünün izin verdiği sekmeleri görür
    secenek.push(['emoji', t('Emojiler')])
    const gerek: Partial<Record<Sk, string>> = { yoklama: 'yoklama', gorevler: 'gorev', raporlar: 'rapor', takvim: 'takvim', duyuru: 'duyuru', uyeler: 'uye', emoji: 'emoji' }
    secenek.splice(0, secenek.length, ...secenek.filter(([k]) => gerek[k] && izinVar(ben, gerek[k])))
  }
  const sekme = ana || secenek.some(([k]) => k === secim) ? secim : secenek[0]?.[0]
  const birimde = (u: Uye) => kap === 'hepsi' || u.birim === kap || (kap === 'genel')
  if (!sekme) return null
  return (
    <>
      <Ust baslik={t('Kaptan Paneli')} alt={kap === 'hepsi' ? 'Tüm takım' : birim(kap).ad} ikon={<I n="crown" s={19} c="var(--ton-yazi)" />}>
        {ana && <div className="sag" style={{ display: 'flex', gap: 8 }}><Secici deger={kap} degis={setKap} genislik={170} kucuk sagaYasla secenekler={[{ id: 'hepsi', ad: 'Tüm takım', ikon: <i className="secici-nokta" style={{ background: '#E0313B' }} /> }, ...birimSecenek(['elektronik', 'mekanik', 'kompozit', 'sosyal'])]} /><button className="btn ince kucuk" onClick={() => s.katmanAc('sezon-ayar')}><I n="settings" s={14} /> Sezon ayarları</button></div>}
      </Ust>
      <div style={{ padding: '10px 26px 0', borderBottom: '1px solid var(--cizgi)', paddingBottom: 10, overflowX: 'auto' }}><Sekme secenek={secenek} deger={sekme} degis={setSekme} /></div>
      <div className="icerik">
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap', marginBottom: 10 }}>
          {sekme === 'gorevler' && <NottanGorev />}
          {(ana || ben!.rol === 'kaptan') && <HaftalikOzet kap={kap} />}
        </div>
        {(ana || ben!.rol === 'kaptan') && <DepoDurumuKarti />}
        {sekme === 'yoklama' && <Yoklama kap={kap} />}
        {sekme === 'gorevler' && <Gorevler birimde={birimde} />}
        {sekme === 'raporlar' && <Raporlar birimde={birimde} />}
        {sekme === 'aktiflik' && <Aktiflik birimde={birimde} />}
        {sekme === 'takvim' && <TakvimSekme kap={kap} />}
        {sekme === 'duyuru' && <div style={{ maxWidth: 720 }}><DuyuruYaz /><SonDuyurular /></div>}
        {sekme === 'onaylar' && <OnayDurumu birimde={birimde} />}
        {sekme === 'hatalar' && <HataListesi />}
        {sekme === 'site' && <WebSitesi basvurular={basvurular} />}
        {sekme === 'sponsor' && <BirimSunumlari />}
        {sekme === 'uyeler' && <Uyeler birimde={birimde} />}
        {sekme === 'kurallar' && <KurallarDuzenle />}
        {sekme === 'takim' && <TakimDuzenle />}
        {sekme === 'sezon' && <SezonSekme />}
        {sekme === 'emoji' && <Emojiler />}
      </div>
    </>
  )
}

type YDurum = 'geldi' | 'gec' | 'gelmedi'
const NEDENLER = ['Sınav', 'Ders', 'Hastalık', 'Şehir dışı', 'Haber vermedi']
const GECIKME = [10, 15, 30, 60]
const dkYaz = (d: number) => (d >= 60 ? `${Math.floor(d / 60)} sa${d % 60 ? ` ${d % 60} dk` : ''}` : `${d} dk`)

// Yoklamayı Excel'e aktarır: seçilen çalışmalar, her birim ayrı sayfa + Tümü + kişi özeti. Sadece Kaptan Paneli'nden açılır.
function YoklamaAktar({ ilk, kapat }: { ilk: string; kapat: () => void }) {
  const s = useS()
  const { veri } = s
  const b = bugunStr()
  const tum = veri.etkinlikler.filter((e) => !e.toplanti && !e.etkinlik && e.tarih <= b && veri.yoklama[e.id]).sort((x, y) => y.tarih.localeCompare(x.tarih))
  const [secili, setSecili] = useState<string[]>(tum.some((e) => e.id === ilk) ? [ilk] : [])
  const [hazir, setHazir] = useState(false)
  const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
  const tarihTR = (t: string) => `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}`
  const sec = (l: string[]) => setSecili(l)
  const olustur = async () => {
    const evler = tum.filter((e) => secili.includes(e.id)).sort((x, y) => x.tarih.localeCompare(y.tarih))
    type Satir = { e: (typeof evler)[number]; u: Uye; d: 'geldi' | 'gec' | 'gelmedi'; gec?: number; neden?: string }
    const satirlar: Satir[] = evler.flatMap((e) => {
      const gelen = veri.yoklama[e.id] ?? []; const dt = veri.yoklamaDetay?.[e.id] ?? {}
      return veri.uyeler.filter((u) => !u.ayrildi && !mezunMu(u) && (e.birim === 'genel' || u.birim === e.birim)).map((u): Satir => (gelen.includes(u.id) ? (dt[u.id]?.gec ? { e, u, d: 'gec', gec: dt[u.id].gec } : { e, u, d: 'geldi' }) : { e, u, d: 'gelmedi', neden: dt[u.id]?.neden }))
    })
    const bas = ['Tarih', 'Gün', 'Çalışma', 'Tür', 'Saat', 'Kişi', 'Birim', 'Durum', 'Açıklama'].map((v) => ({ v, stil: 'baslik' as const }))
    const satirYaz = (x: Satir) => [tarihTR(x.e.tarih), GUN[new Date(x.e.tarih + 'T12:00').getDay()], x.e.baslik, x.e.birim === 'genel' ? 'Genel çalışma' : `${birim(x.e.birim).kisa} çalışması`, `${x.e.saat}–${x.e.bitis}`, x.u.ad, birim(x.u.birim).kisa,
      x.d === 'geldi' ? { v: 'Katıldı', stil: 'yesil' as const } : x.d === 'gec' ? { v: `Geç geldi (${x.gec} dk)`, stil: 'sari' as const } : { v: 'Gelmedi', stil: 'kirmizi' as const },
      x.d === 'gelmedi' ? x.neden ?? '' : x.d === 'gec' ? `${x.gec} dakika geç` : '']
    const gen = [12, 11, 28, 20, 12, 24, 14, 18, 26]
    const SIRA: BirimId[] = ['genel', 'elektronik', 'mekanik', 'kompozit', 'sosyal']
    const ozet = () => {
      const kisiler = [...new Set(satirlar.map((x) => x.u))].sort((a, c) => SIRA.indexOf(a.birim) - SIRA.indexOf(c.birim) || a.ad.localeCompare(c.ad, 'tr'))
      return [['Kişi', 'Birim', 'Çalışma', 'Katıldı', 'Geç geldi', 'Gelmedi', 'Katılım %', 'Gelmeme nedenleri'].map((v) => ({ v, stil: 'baslik' as const })),
        ...kisiler.map((u) => { const l = satirlar.filter((x) => x.u === u); const g = l.filter((x) => x.d === 'geldi').length, gc = l.filter((x) => x.d === 'gec').length, ge = l.length - g - gc
          return [u.ad, birim(u.birim).kisa, l.length, g, gc, ge, { v: Math.round(((g + gc) / Math.max(1, l.length)) * 100), stil: 'kalin' as const }, l.filter((x) => x.neden).map((x) => `${tarihTR(x.e.tarih)}: ${x.neden}`).join('; ')] })]
    }
    const sayfalar = [
      { ad: 'Özet', satirlar: ozet(), genislik: [24, 14, 10, 10, 11, 10, 11, 40] },
      { ad: 'Tümü', satirlar: [bas, ...satirlar.map(satirYaz)], genislik: gen },
      ...SIRA.filter((bi) => satirlar.some((x) => x.u.birim === bi)).map((bi) => ({ ad: birim(bi).kisa, satirlar: [bas, ...satirlar.filter((x) => x.u.birim === bi).map(satirYaz)], genislik: gen })),
    ]
    const { xlsxOlustur, dosyaIndir } = await import('../xlsx')
    const ad = evler.length === 1 ? `Yoklama ${tarihTR(evler[0].tarih)} ${evler[0].baslik}.xlsx` : `Yoklama ${tarihTR(evler[0].tarih)} - ${tarihTR(evler[evler.length - 1].tarih)}.xlsx`
    try {
      const yol = await dosyaIndir(ad, xlsxOlustur(sayfalar))
      s.kaydet('yoklama', 'Yoklamayı Excel\'e aktardı', `${evler.length} çalışma · ${ad}`)
      s.tost(yol ? `Kaydedildi: İndirilenler/${yol.split(/[\\/]/).pop()}` : `${ad} indirildi`)
      setHazir(true); kapat()
    } catch (e) { s.tost(`Kaydedilemedi: ${String(e)}`) }
  }
  return (
    <Pencere kapat={kapat} genislik={520}>
      <h2>Yoklamayı Excel'e aktar</h2>
      <div className="etk" style={{ margin: '4px 0 12px' }}>Her birim ayrı sayfada, ayrıca "Tümü" ve kişi bazlı "Özet" sayfası. Durumlar: Katıldı, Geç geldi (dakika), Gelmedi (neden).</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {tum.some((e) => e.id === ilk) && <button className="btn ince kucuk" onClick={() => sec([ilk])}>Bu çalışma</button>}
        <button className="btn ince kucuk" onClick={() => sec(tum.filter((e) => e.tarih >= gun(-7)).map((e) => e.id))}>Son 7 gün</button>
        <button className="btn ince kucuk" onClick={() => sec(tum.filter((e) => e.tarih >= gun(-30)).map((e) => e.id))}>Son 30 gün</button>
        <button className="btn ince kucuk" onClick={() => sec(tum.map((e) => e.id))}>Tümü</button>
        <button className="btn ince kucuk" onClick={() => sec([])}>Temizle</button>
      </div>
      <div className="yk-aktar-liste">
        {tum.length === 0 && <div className="bos">Henüz yoklaması alınmış çalışma yok.</div>}
        {tum.map((e) => (
          <label key={e.id} className="yk-aktar-satir">
            <input type="checkbox" checked={secili.includes(e.id)} onChange={(x) => sec(x.target.checked ? [...secili, e.id] : secili.filter((y) => y !== e.id))} />
            <i style={{ background: e.birim === 'genel' ? '#B51C29' : birim(e.birim).renk }} />
            <span style={{ flex: 1, minWidth: 0 }}>{e.baslik}</span>
            <span className="etk">{tarihTR(e.tarih)} · {veri.yoklama[e.id].length} kişi</span>
          </label>
        ))}
      </div>
      <div className="pencere-alt" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
        <span className="etk" style={{ flex: 1, fontSize: 12 }}>{secili.length} çalışma seçildi · dosya İndirilenler klasörüne kaydedilir</span>
        <button className="btn ince" onClick={kapat}>Vazgeç</button>
        <button className="btn" disabled={!secili.length || hazir} onClick={() => void olustur()}><I n="download" s={14} /> Excel dosyası oluştur</button>
      </div>
    </Pencere>
  )
}

function Yoklama({ kap }: { kap: BirimId | 'hepsi' }) {
  const s = useS()
  const { veri, ben } = s
  const tr = useTarih()
  const b = bugunStr()
  const calismalar = veri.etkinlikler.filter((e) => !e.toplanti && !e.etkinlik && e.tarih <= b && e.tarih >= gun(-21)).sort((x, y) => y.tarih.localeCompare(x.tarih) || (x.birim === kap ? -1 : 1))
  // Yanıtlar açıksa gelecek hafta da listelenir: kaptan kimin neden gelemeyeceğini önceden görür
  const yaklasan = veri.yanitlar ? siraliEtkinlik(veri.etkinlikler.filter((e) => !e.toplanti && !e.etkinlik && e.tarih > b && e.tarih <= gun(7))) : []
  const [sec, setSec] = useState(calismalar[0]?.id ?? yaklasan[0]?.id ?? '')
  const e = veri.etkinlikler.find((x) => x.id === sec)
  const SIRA: BirimId[] = ['kompozit', 'mekanik', 'elektronik', 'sosyal']
  const kendi = ben!.birim
  const kisiler = (e ? veri.uyeler.filter((u) => !u.ayrildi && !mezunMu(u) && (e.birim === 'genel' || u.birim === e.birim)) : [])
    .sort((x, y) => (x.birim === kendi ? -1 : 0) - (y.birim === kendi ? -1 : 0) || SIRA.indexOf(x.birim) - SIRA.indexOf(y.birim) || x.ad.localeCompare(y.ad, 'tr'))
  const kayit = veri.yoklama[sec]
  const detay0 = veri.yoklamaDetay?.[sec] ?? {}
  type D = Record<string, { d: YDurum; gec?: number; neden?: string }>
  const ilkD = (id: string): D => {
    const k = veri.yoklama[id]; const dt = veri.yoklamaDetay?.[id] ?? {}
    const ev = veri.etkinlikler.find((x) => x.id === id)
    const l = ev ? veri.uyeler.filter((u) => !u.ayrildi && !mezunMu(u) && (ev.birim === 'genel' || u.birim === ev.birim)) : []
    // Yoklama henüz alınmadıysa önceden "Gelemem" diyenler nedeniyle birlikte işaretli gelir
    if (!k) return Object.fromEntries(l.map((u) => { const y = yanitBul(veri, id, u.id); return [u.id, y?.yanit === 'gelmez' ? { d: 'gelmedi', neden: y.neden } : { d: 'geldi' }] }))
    return Object.fromEntries(l.map((u) => [u.id, k?.includes(u.id) ? { d: dt[u.id]?.gec ? 'gec' : 'geldi', gec: dt[u.id]?.gec } : { d: k ? 'gelmedi' : 'geldi', neden: dt[u.id]?.neden }]))
  }
  const [dur, setDur] = useState<D>(() => ilkD(sec))
  const [duzen, setDuzen] = useState(!kayit)
  const degis = (id: string) => { setSec(id); setDur(ilkD(id)); setDuzen(!veri.yoklama[id]) }
  const ayarla = (id: string, p: Partial<D[string]>) => setDur((x) => ({ ...x, [id]: { ...x[id], ...p } }))
  // Kutuya yazılan özel gecikme (ör. 70 dk) yeni bir baloncuk olur; eklenenler × ile kaldırılır
  const [ekGec, setEkGec] = useState<number[]>(() => { try { return JSON.parse(localStorage.getItem('alfaeta-gecikme') ?? '[]') } catch { return [] } })
  const ekGecYaz = (l: number[]) => { setEkGec(l); try { localStorage.setItem('alfaeta-gecikme', JSON.stringify(l)) } catch { /* yok */ } }
  const gecCipler = [...GECIKME, ...ekGec].sort((a, b) => a - b)
  const gecEkle = (d?: number) => { if (d && !gecCipler.includes(d)) ekGecYaz([...ekGec, d]) }
  // Yazılan özel neden de Enter'a (ya da kutudan çıkınca) baloncuk olur, gecikme süresindeki gibi hatırlanır
  const [ekNeden, setEkNeden] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('alfaeta-neden') ?? '[]') } catch { return [] } })
  const ekNedenYaz = (l: string[]) => { setEkNeden(l); try { localStorage.setItem('alfaeta-neden', JSON.stringify(l)) } catch { /* yok */ } }
  const nedenCipler = [...NEDENLER, ...ekNeden]
  const nedenEkle = (id: string, n?: string) => {
    const t = n?.trim().replace(/\s+/g, ' ')
    if (!t) return
    const duz = t.charAt(0).toLocaleUpperCase('tr') + t.slice(1)
    const var_ = nedenCipler.find((x) => x.toLocaleLowerCase('tr') === duz.toLocaleLowerCase('tr'))
    if (!var_) ekNedenYaz([...ekNeden, duz])
    ayarla(id, { neden: var_ ?? duz })
  }
  const say = (d: YDurum) => kisiler.filter((u) => dur[u.id]?.d === d).length
  const kaydet = () => {
    const gelen = kisiler.filter((u) => dur[u.id]?.d !== 'gelmedi').map((u) => u.id)
    const dt: Record<string, { gec?: number; neden?: string }> = {}
    kisiler.forEach((u) => { const x = dur[u.id]; if (x?.d === 'gec') dt[u.id] = { gec: x.gec ?? 15 }; else if (x?.d === 'gelmedi' && x.neden) dt[u.id] = { neden: x.neden } })
    s.guncelle((v) => ({ ...v, yoklama: { ...v.yoklama, [sec]: gelen }, yoklamaDetay: { ...(v.yoklamaDetay ?? {}), [sec]: dt } }))
    setDuzen(false)
    s.kaydet('yoklama', `${e?.birim === 'genel' ? 'Genel' : e ? birim(e.birim).kisa : ''} çalışmasında yoklama aldı`, `${e?.baslik} · ${gelen.length}/${kisiler.length} kişi geldi${say('gec') ? `, ${say('gec')} geç` : ''}`)
    s.tost(`Yoklama kaydedildi: ${gelen.length} / ${kisiler.length} kişi`)
  }
  const vazgec = () => { setDur(ilkD(sec)); setDuzen(!kayit) }
  const [aktar, setAktar] = useState(false)
  const k = kayit ?? []
  const gelenler = kisiler.filter((u) => k.includes(u.id) && !detay0[u.id]?.gec)
  const gecler = kisiler.filter((u) => k.includes(u.id) && detay0[u.id]?.gec)
  const gelmeyen = kisiler.filter((u) => !k.includes(u.id))
  const ortGec = gecler.length ? Math.round(gecler.reduce((t, u) => t + (detay0[u.id]?.gec ?? 0), 0) / gecler.length) : 0
  const liste = (baslik: string, l: Uye[], renk: string, ek?: (u: Uye) => ReactNode) => (
    <div className="yk-ozet-sutun">
      <div className="yk-ozet-bas" style={{ color: renk }}>{baslik} — {l.length}</div>
      {l.map((u) => <div key={u.id} className="yk-ozet-kisi"><Av u={u} s={24} /><span style={{ flex: 1, minWidth: 0 }}>{u.ad}</span>{ek?.(u)}</div>)}
      {l.length === 0 && <div className="etk">Kimse yok</div>}
    </div>
  )
  let sonB = ''
  return (
    <div className="izgara" style={{ gridTemplateColumns: '300px 1fr' }}>
      <div className="blok" style={{ padding: 6, alignSelf: 'start' }}>
        <button className="btn ince kucuk" style={{ width: 'calc(100% - 8px)', margin: 4, justifyContent: 'center' }} onClick={() => setAktar(true)}><I n="download" s={13} /> Excel'e aktar</button>
        {aktar && <YoklamaAktar ilk={sec} kapat={() => setAktar(false)} />}
        {yaklasan.length > 0 && <div className="yk-grup" style={{ margin: '8px 10px 2px' }}>Yaklaşan</div>}
        {yaklasan.map((c) => (
          <button key={c.id} className="oge" style={{ color: 'var(--yazi)', background: sec === c.id ? 'var(--dolgu)' : undefined }} onClick={() => degis(c.id)}>
            <i style={{ width: 8, height: 8, borderRadius: 8, background: c.birim === 'genel' ? '#B51C29' : birim(c.birim).renk, flexShrink: 0 }} />
            <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 550 }}>{c.baslik}</div><div className="etk">{tr.kisaGun(c.tarih)} {tr.kisa(c.tarih)} · {veri.yanitlar?.filter((y) => y.etkinlik === c.id && y.yanit === 'gelmez').length ?? 0} kişi gelemiyor</div></div>
          </button>
        ))}
        {yaklasan.length > 0 && <div className="yk-grup" style={{ margin: '12px 10px 2px' }}>Geçmiş ve bugün</div>}
        {calismalar.map((c) => {
          const dt = veri.yoklamaDetay?.[c.id] ?? {}
          const g = Object.values(dt).filter((x) => x.gec).length
          return (
            <button key={c.id} className="oge" style={{ color: 'var(--yazi)', background: sec === c.id ? 'var(--dolgu)' : undefined }} onClick={() => degis(c.id)}>
              <i style={{ width: 8, height: 8, borderRadius: 8, background: c.birim === 'genel' ? '#B51C29' : birim(c.birim).renk, flexShrink: 0 }} />
              <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 550 }}>{c.baslik}</div><div className="etk">{tr.kisaGun(c.tarih)} {tr.kisa(c.tarih)} · {veri.yoklama[c.id] ? `${veri.yoklama[c.id].length} kişi geldi${g ? `, ${g} geç` : ''}` : 'yoklama alınmadı'}</div></div>
              {veri.yoklama[c.id] ? <I n="circle-check" s={15} c="#2E9E5B" /> : <I n="clock" s={14} c="#E5A11B" />}
            </button>
          )
        })}
      </div>
      {e && (
        <div className="blok">
          <h3>{e.baslik} <span className="etk" style={{ fontWeight: 400 }}>{tr.uzun(e.tarih)} · {e.saat}</span><span className="a">{e.birim === 'genel' ? 'Tüm takım' : birim(e.birim).kisa}</span></h3>
          {e.tarih > b ? <YanitOzeti e={e} /> : duzen ? (
            <>
              <div className="yk-sayac">
                <span style={{ ['--c' as string]: '#2E9E5B' }}><b>{say('geldi')}</b> Geldi</span>
                <span style={{ ['--c' as string]: '#E5A11B' }}><b>{say('gec')}</b> Geç geldi</span>
                <span style={{ ['--c' as string]: '#D93838' }}><b>{say('gelmedi')}</b> Gelmedi</span>
                <span className="sag" style={{ display: 'flex', gap: 6 }}>
                  <button className="btn ince kucuk" onClick={() => setDur(Object.fromEntries(kisiler.map((u) => [u.id, { d: 'geldi' }])))}>Hepsi geldi</button>
                  <button className="btn ince kucuk" onClick={() => setDur(Object.fromEntries(kisiler.map((u) => [u.id, { d: 'gelmedi' }])))}>Hepsi gelmedi</button>
                </span>
              </div>
              <div className="yk-liste">
                {kisiler.map((u) => {
                  const x = dur[u.id] ?? { d: 'geldi' as YDurum }
                  const bas = u.birim !== sonB ? (sonB = u.birim, u.birim) : null
                  return (
                    <div key={u.id}>
                      {bas && <div className="yk-grup"><i style={{ background: birim(u.birim).renk }} />{birim(u.birim).kisa}{u.birim === kendi && <span className="etk"> · senin birimin</span>}</div>}
                      <div className={`yk-satir ${x.d}`}>
                        <Av u={u} s={30} />
                        <div style={{ minWidth: 0, flex: 1 }}><b style={{ fontWeight: 600 }}>{u.ad}</b><div className="etk">{u.etiketler[0] ?? birim(u.birim).kisa}{yanitBul(veri, sec, u.id)?.yanit === 'gelir' ? ' · geleceğini yazdı' : yanitBul(veri, sec, u.id)?.yanit === 'gelmez' ? ' · önceden haber verdi' : ''}</div></div>
                        <div className="yk-seg">
                          {([['geldi', 'Geldi', 'check'], ['gec', 'Geç', 'clock'], ['gelmedi', 'Gelmedi', 'x']] as const).map(([d, a, ik]) => (
                            <button key={d} className={x.d === d ? `secili ${d}` : ''} onClick={() => ayarla(u.id, { d, gec: d === 'gec' ? x.gec ?? 15 : undefined })}><I n={ik} s={13} w={2.4} /> {a}</button>
                          ))}
                        </div>
                      </div>
                      {x.d === 'gec' && (
                        <div className="yk-alt">
                          <span className="etk">Ne kadar geç?</span>
                          {gecCipler.map((d) => <span key={d} className="yk-cip-kap"><button className={`yk-cip ${x.gec === d ? 'secili' : ''}`} onClick={() => ayarla(u.id, { gec: d })}>{dkYaz(d)}</button>
                            {ekGec.includes(d) && <button className="yk-cip-sil" title="Baloncuğu kaldır" onClick={() => ekGecYaz(ekGec.filter((y) => y !== d))}><I n="x" s={9} w={3} /></button>}</span>)}
                          <span className="yk-dk"><input inputMode="numeric" placeholder="özel" value={x.gec && !gecCipler.includes(x.gec) ? x.gec : ''} onChange={(ev) => ayarla(u.id, { gec: Number(ev.target.value.replace(/\D/g, '')) || undefined })}
                            onBlur={() => gecEkle(x.gec)} onKeyDown={(ev) => { if (ev.key === 'Enter') gecEkle(x.gec) }} /> dk</span>
                        </div>
                      )}
                      {x.d === 'gelmedi' && (
                        <div className="yk-alt">
                          <span className="etk">Neden?</span>
                          {nedenCipler.map((n) => <span key={n} className="yk-cip-kap"><button className={`yk-cip ${x.neden === n ? 'secili' : ''}`} onClick={() => ayarla(u.id, { neden: x.neden === n ? undefined : n })}>{n}</button>
                            {ekNeden.includes(n) && <button className="yk-cip-sil" title="Baloncuğu kaldır" onClick={() => ekNedenYaz(ekNeden.filter((y) => y !== n))}><I n="x" s={9} w={3} /></button>}</span>)}
                          <input className="yk-neden" maxLength={40} placeholder="ya da kısaca yaz, Enter" value={x.neden && !nedenCipler.includes(x.neden) ? x.neden : ''} onChange={(ev) => ayarla(u.id, { neden: ev.target.value || undefined })}
                            onBlur={(ev) => nedenEkle(u.id, ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); nedenEkle(u.id, ev.currentTarget.value) } }} />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              <div style={{ display: 'flex', marginTop: 14, gap: 8, justifyContent: 'flex-end' }}>
                {kayit && <button className="btn ince" onClick={vazgec}>Vazgeç</button>}
                <button className="btn" onClick={kaydet}><I n="check" s={15} /> {kayit ? 'Değişiklikleri kaydet' : 'Yoklamayı kaydet'}</button>
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'color-mix(in srgb, #2E9E5B 9%, var(--panel))', borderRadius: 10, padding: '10px 12px', marginBottom: 14 }}>
                <I n="circle-check" s={18} c="#2E9E5B" /><div style={{ flex: 1 }}><b>Yoklama alındı · {k.length} / {kisiler.length} kişi geldi</b><div className="etk">Geç gelenler katılımda “geldi” sayılır. Yanlış alındıysa düzenleyebilirsin.</div></div>
                <button className="btn ince kucuk" onClick={() => { setDur(ilkD(sec)); setDuzen(true) }}><I n="pencil" s={12} /> Düzenle</button>
              </div>
              <div className="yk-ozet">
                {liste('Gelenler', gelenler, '#2E9E5B')}
                {liste(`Geç gelenler${ortGec ? ` · ort. ${dkYaz(ortGec)}` : ''}`, gecler, '#C98A0B', (u) => <span className="yk-rozet gec">{dkYaz(detay0[u.id]?.gec ?? 0)}</span>)}
                {liste('Gelmeyenler', gelmeyen, '#D93838', (u) => detay0[u.id]?.neden ? <span className="yk-rozet">{detay0[u.id]?.neden}</span> : <span className="etk">—</span>)}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function KurallarDuzenle() {
  const s = useS()
  const [l, setL] = useState<KuralBolum[]>(() => JSON.parse(JSON.stringify(s.veri.kurallar ?? KURALLAR)))
  const [yeniOnay, setYeniOnay] = useState(true)
  const bolumDegis = (i: number, f: (b: KuralBolum) => KuralBolum) => setL(l.map((b, j) => (j === i ? f(b) : b)))
  const kaydet = () => {
    const temiz = l.map((b) => ({ baslik: b.baslik.trim(), maddeler: b.maddeler.map((m) => m.trim()).filter(Boolean) })).filter((b) => b.baslik && b.maddeler.length)
    s.guncelle((v) => ({ ...v, kurallar: temiz, kurallarOkuyan: yeniOnay ? [s.ben!.id] : v.kurallarOkuyan }))
    s.kaydet('kural', 'Takım kurallarını güncelledi')
    setL(temiz); s.tost(yeniOnay ? 'Kurallar güncellendi, herkesten yeniden onay istendi' : 'Kurallar güncellendi')
  }
  return (
    <div style={{ maxWidth: 760 }}>
      <TaahhutnameSablonKarti />
      <TaahhutnameMetinKarti />
      <div className="etk" style={{ marginBottom: 12 }}>Üyeler artık yalnız yüklenen PDF'i görür. Aşağıdaki maddeler onlara gösterilmez.</div>
      {l.map((b, i) => (
        <div key={i} className="blok" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
            <input className="alan" style={{ fontWeight: 650 }} value={b.baslik} placeholder="Bölüm başlığı" onChange={(e) => bolumDegis(i, (x) => ({ ...x, baslik: e.target.value }))} />
            <button className="ikon-btn" title="Yukarı" disabled={i === 0} onClick={() => { const k = [...l]; [k[i - 1], k[i]] = [k[i], k[i - 1]]; setL(k) }}><I n="chevron-up" s={15} /></button>
            <button className="ikon-btn" title="Bölümü sil" onClick={() => setL(l.filter((_, j) => j !== i))}><I n="x" s={15} /></button>
          </div>
          {b.maddeler.map((m, j) => (
            <div key={j} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, paddingLeft: 4 }}>
              <span aria-hidden style={{ color: 'var(--soluk)' }}>•</span>
              <input className="alan" value={m} placeholder="Kural maddesi" onChange={(e) => bolumDegis(i, (x) => ({ ...x, maddeler: x.maddeler.map((y, k) => (k === j ? e.target.value : y)) }))} />
              <button className="ikon-btn" title="Maddeyi sil" onClick={() => bolumDegis(i, (x) => ({ ...x, maddeler: x.maddeler.filter((_, k) => k !== j) }))}><I n="x" s={14} /></button>
            </div>
          ))}
          <button className="etk" style={{ paddingLeft: 4 }} onClick={() => bolumDegis(i, (x) => ({ ...x, maddeler: [...x.maddeler, ''] }))}>+ madde ekle</button>
        </div>
      ))}
      <button className="btn ince" onClick={() => setL([...l, { baslik: '', maddeler: [''] }])}><I n="plus" s={14} /> Bölüm ekle</button>
      <div className="blok" style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Herkesten yeniden onay iste</b><div className="etk">Açıksa üyeler değişen kuralları tekrar okuyup onaylar.</div></div>
        <Anahtar acik={yeniOnay} degis={setYeniOnay} />
        <button className="btn" onClick={kaydet}><I n="check" s={14} /> Kaydet</button>
      </div>
    </div>
  )
}

// Kapak fotoğrafı 1800x420, giriş ekranı görseli 860x1200 (dikey) orana ortadan kırpılır, webp'ye küçültülür
const kapakKirp = (f: File, W = 1800, H = 420) => new Promise<string>((ok) => {
  const img = new Image()
  img.onload = () => {
    const o = W / H
    const [sw, sh] = img.width / img.height > o ? [img.height * o, img.height] : [img.width, img.width / o]
    const c = document.createElement('canvas'); c.width = W; c.height = H
    c.getContext('2d')!.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, W, H)
    ok(c.toDataURL('image/webp', 0.85)); URL.revokeObjectURL(img.src)
  }
  img.src = URL.createObjectURL(f)
})

export function TakimDuzenle() {
  const s = useS()
  const [b, setB] = useState<TakimBilgi>({ ...(s.veri.takim ?? TAKIM_BILGI) })
  const alan = (k: keyof TakimBilgi, a: string, uzun?: boolean) => (
    <div className="form-satir"><label>{a}</label>{uzun ? <textarea className="alan" style={{ minHeight: 60 }} value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value })} /> : <input className="alan" value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value })} />}</div>
  )
  return (
    <div className="izgara" style={{ gridTemplateColumns: 'minmax(0, 1fr) 280px' }}>
      <div className="blok">
        <h3>Takım bilgi kartı <span className="a">Sol üstteki logoya tıklayınca açılır</span></h3>
        {alan('ad', 'Takım adı')}{alan('alt', 'Alt başlık', true)}{alan('aciklama', 'Hakkımızda', true)}
        {alan('araclar', 'Araçlar')}{alan('basarilar', 'Başarılar', true)}{alan('sponsorlar', 'Sponsorlar', true)}{alan('iletisim', 'İletişim')}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn ince" onClick={() => setB({ ...TAKIM_BILGI })}><I n="rotate" s={13} /> Varsayılana dön</button>
          <button className="btn" onClick={() => { s.guncelle((v) => ({ ...v, takim: b })); s.kaydet('uye', 'Takım bilgilerini güncelledi'); s.tost('Takım bilgileri güncellendi') }}><I n="check" s={14} /> Kaydet</button>
        </div>
      </div>
      <div className="blok" style={{ padding: 0, overflow: 'hidden' }}>
        <label className="kapak-degis" title="Kapak fotoğrafını değiştir">
          <DepoImg src={b.kapak ?? '/banner.jpg'} alt="" />
          <span><I n="camera" s={15} /> Fotoğrafı değiştir</span>
          <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) kapakKirp(f).then((k) => resimYukle(k, 'kapak', 'kapak')).then((k) => setB((x) => ({ ...x, kapak: k }))).catch((er) => s.tost(String(er instanceof Error ? er.message : er))) }} />
        </label>
        {b.kapak && <button className="etk giris-link" style={{ margin: '8px 16px 0' }} onClick={() => setB({ ...b, kapak: undefined })}>Varsayılan fotoğrafa dön</button>}
        <div className="giris-gorsel-ayar">
          <label className="giris-gorsel-onizle" title="Giriş ekranı görselini değiştir">
            <img src={b.girisGorsel ?? '/giris.webp'} alt="" />
            <span><I n="camera" s={14} /></span>
            <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) kapakKirp(f, 860, 1200).then((k) => setB((x) => ({ ...x, girisGorsel: k }))) }} />
          </label>
          <div style={{ minWidth: 0 }}>
            <b style={{ fontWeight: 650 }}>Giriş ekranı görseli</b>
            <div className="etk" style={{ fontSize: 12.5, margin: '2px 0 8px' }}>Uygulamayı açınca giriş sayfasının solunda görünür. Seçtiğin fotoğraf dikey orana ortadan kırpılır.</div>
            <label className="btn ince kucuk" style={{ cursor: 'pointer' }}><I n="image" s={13} /> Görsel seç<input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) kapakKirp(f, 860, 1200).then((k) => setB((x) => ({ ...x, girisGorsel: k }))) }} /></label>
            {b.girisGorsel && <button className="etk giris-link" style={{ display: 'block', marginTop: 6 }} onClick={() => setB({ ...b, girisGorsel: undefined })}>Varsayılan görsele dön</button>}
          </div>
        </div>
        <div style={{ padding: '12px 16px 16px' }}>
          <div className="etk" style={{ fontWeight: 600, marginBottom: 4 }}>ÖNİZLEME</div>
          <div style={{ fontWeight: 750, fontSize: 16 }}>{b.ad}</div><div className="etk">{b.alt}</div>
          <p style={{ margin: '8px 0', fontSize: 13 }}>{b.aciklama}</p>
          {([['Araçlar', b.araclar], ['Başarılar', b.basarilar], ['Sponsorlar', b.sponsorlar], ['İletişim', b.iletisim]] as const).map(([k, v]) => <div key={k} className="satir" style={{ fontSize: 13 }}><span className="etk" style={{ width: 80, flexShrink: 0 }}>{k}</span>{v}</div>)}
        </div>
      </div>
    </div>
  )
}

const TEST_BIRIMLERI: BirimId[] = ['elektronik', 'mekanik', 'kompozit']

function Gorevler({ birimde }: { birimde: (u: Uye) => boolean }) {
  const s = useS()
  const { veri, ben } = s
  const tr = useTarih()
  const ALAN = veri.alanlar ?? ALT_SISTEMLER
  const kisiler = veri.uyeler.filter((u) => birimde(u) && !u.ayrildi && !mezunMu(u))
  const [atananlar, setAtananlar] = useState<string[]>([])
  const [baslik, setBaslik] = useState('')
  const [son, setSon] = useState(gun(7))
  const [aciklama, setAciklama] = useState('')
  const [testMi, setTestMi] = useState(false)
  const ilkTBirim: BirimId = TEST_BIRIMLERI.includes(ben!.birim) ? ben!.birim : 'elektronik'
  const [tBirim, setTBirim] = useState<BirimId>(ilkTBirim)
  const [tAlt, setTAlt] = useState<string>(ALAN[ilkTBirim]?.[0] ?? '')
  const [duzenle, setDuzenle] = useState<Gorev | null>(null)
  const [form, setForm] = useState(false)
  const [ek, setEk] = useState(false)
  const [adimlar, setAdimlar] = useState('')
  const [bekler, setBekler] = useState('')
  const [gerekli, setGerekli] = useState<string[]>([])
  const [acik, setAcik] = useState<string | null>(s.konum.kayit ?? null)
  useEffect(() => { if (s.konum.kayit) setAcik(s.konum.kayit) }, [s.konum])
  const [sutun, setSutun] = useState<GorevAsama>('yapiliyor')
  const [bitenHepsi, setBitenHepsi] = useState(false)
  const [silOnay, setSilOnay] = useState<Gorev | null>(null)
  // Ortak görevler aynı grup anahtarıyla tek satırda gösterilir
  const hamListe = veri.gorevler.filter((g) => {
    const ekip = g.ekip?.length ? g.ekip : [g.atanan]
    return ekip.some((id) => { const u = s.uye(id); return u && birimde(u) })
  })
  const liste = tekilGorevler(hamListe).sort((a, b) => a.son.localeCompare(b.son))
  const alanKisiEkle = (alanAd: string) => {
    const eslesen = kisiler.filter((u) => u.etiketler.includes(alanAd)).map((u) => u.id)
    if (!eslesen.length) return s.tost(`${alanAd} alanında üye yok`)
    setAtananlar((once) => [...new Set([...once, ...eslesen])])
  }
  const birimAlanlari = [...new Set(kisiler.flatMap((u) => u.etiketler))]
  const formuSifirla = () => {
    setDuzenle(null)
    setBaslik('')
    setAciklama('')
    setSon(gun(7))
    setTestMi(false)
    setTBirim(ilkTBirim)
    setTAlt(ALAN[ilkTBirim]?.[0] ?? '')
    setAtananlar([]); setAdimlar(''); setBekler(''); setGerekli([]); setEk(false)
    setForm(false)
  }
  const duzenleAc = (g: Gorev) => {
    setDuzenle(g)
    setAtananlar(g.ekip?.length ? [...g.ekip] : [g.atanan])
    setBaslik(g.baslik)
    setSon(g.son)
    setAciklama(g.aciklama ?? '')
    setTestMi(Boolean(g.test))
    if (g.test) { setTBirim(g.test.birim); setTAlt(g.test.altSistem) }
    setAdimlar((g.adimlar ?? []).map((a) => a.ad).join('\n')); setBekler(g.bekler ?? ''); setGerekli(g.gerekli ?? [])
    setEk(Boolean(g.adimlar?.length || g.bekler || g.gerekli?.length))
    setAcik(null); setForm(true)
  }
  const sil = (g: Gorev) => {
    const anahtar = g.grup ?? g.id
    s.guncelle((v) => ({ ...v, gorevler: v.gorevler.filter((x) => gorevAnahtar(x) !== anahtar).map((x) => (x.bekler === anahtar ? { ...x, bekler: undefined } : x)) }))
    s.kaydet('gorev', `${g.baslik} görevini sildi`)
    s.tost('Görev silindi')
    setAcik(null)
    setSilOnay(null)
  }
  const ver = () => {
    if (!baslik.trim() || atananlar.length === 0) return s.tost('En az bir kişi ve görev başlığı seç')
    // Adı değişmeyen adımın "yapıldı" işareti düzenlemede korunur
    const yeniAdimlar = adimlar.split('\n').map((x) => x.trim()).filter(Boolean).map((ad, i) => duzenle?.adimlar?.find((a) => a.ad === ad) ?? { id: yeniId(`a${i}`), ad })
    const ekler = { adimlar: yeniAdimlar.length ? yeniAdimlar : undefined, bekler: bekler || undefined, gerekli: gerekli.length ? gerekli : undefined }
    const test = testMi ? { birim: tBirim, altSistem: tAlt } : undefined
    if (duzenle) {
      const eskiAnahtar = duzenle.grup ?? duzenle.id
      // Test kaydı göreve bu anahtarla bağlıdır: kişi sayısı değişse de anahtar aynı kalmalı
      const yeniGrup = duzenle.grup ?? (atananlar.length > 1 ? duzenle.id : undefined)
      s.guncelle((v) => {
        const mevcutlar = v.gorevler.filter((x) => (x.grup ?? x.id) === eskiAnahtar)
        const diger = v.gorevler.filter((x) => (x.grup ?? x.id) !== eskiAnahtar)
        const ortakBitti = mevcutlar.find((x) => x.durum === 'bitti')
        const guncel: Gorev[] = atananlar.map((atanan) => {
          const eski = mevcutlar.find((x) => x.atanan === atanan)
          return {
            ...(eski ?? mevcutlar[0]),
            id: eski?.id ?? yeniId('gr'),
            baslik: baslik.trim(),
            aciklama: aciklama.trim() || undefined,
            atayan: eski?.atayan ?? duzenle.atayan,
            atanan,
            son,
            durum: eski?.durum ?? (ortakBitti ? 'bitti' : 'bekliyor'),
            bitis: eski?.bitis ?? ortakBitti?.bitis,
            grup: yeniGrup,
            ekip: atananlar.length > 1 ? atananlar : undefined,
            test,
            ...ekler,
          }
        })
        return { ...v, gorevler: [...guncel, ...diger] }
      })
      s.kaydet('gorev', `${baslik.trim()} görevini güncelledi`)
      s.tost('Görev güncellendi')
      formuSifirla()
      return
    }
    const grup = atananlar.length > 1 ? yeniId('gg') : undefined
    const yeniGorevler: Gorev[] = atananlar.map((atanan) => ({
      id: yeniId('gr'),
      baslik: baslik.trim(),
      aciklama: aciklama.trim() || undefined,
      atayan: ben!.id,
      atanan,
      son,
      durum: 'bekliyor',
      ...ekler,
      ...(grup ? { grup, ekip: atananlar } : {}),
      ...(test ? { test } : {}),
    }))
    s.guncelle((v) => ({ ...v, gorevler: [...yeniGorevler, ...v.gorevler] }))
    const adlar = atananlar.map((id) => s.uye(id)?.ad.split(' ')[0] ?? 'Üye')
    const kisiOzet = adlar.length === 1 ? s.uye(atananlar[0])?.ad : `${adlar.slice(0, 3).join(', ')}${adlar.length > 3 ? ` +${adlar.length - 3}` : ''}`
    s.kaydet('gorev', `${kisiOzet} ${atananlar.length > 1 ? 'ekibine' : 'kişisine'}${testMi ? ' test' : ''} görev verdi`, baslik.trim())
    s.tost(atananlar.length > 1 ? `Ortak görev ${atananlar.length} kişiye verildi` : 'Görev verildi')
    formuSifirla()
  }
  const b = bugunStr()
  const sutunlar = Object.fromEntries(ASAMALAR.map((a) => [a, liste.filter((g) => gorevAsama(veri, g) === a)])) as Record<GorevAsama, Gorev[]>
  sutunlar.bitti.sort((x, y) => (gorevBitisTarihi(veri, y) ?? '').localeCompare(gorevBitisTarihi(veri, x) ?? ''))
  // Kontrolde olan işte sıra kaptandadır, sahibine hatırlatılmaz
  const geciken = [...sutunlar.bekliyor, ...sutunlar.yapiliyor].filter((g) => g.son < b)
  const hatirlatilacak = geciken.filter((g) => !g.hatirlatma || new Date(g.hatirlatma.zaman).toDateString() !== new Date().toDateString())
  const hatirlat = () => {
    const z = new Date().toISOString(), anahtarlar = new Set(hatirlatilacak.map(gorevAnahtar))
    s.guncelle((v) => ({ ...v, gorevler: v.gorevler.map((g) => (anahtarlar.has(gorevAnahtar(g)) ? { ...g, hatirlatma: { kisi: ben!.id, zaman: z } } : g)) }))
    s.tost('Hatırlatma görev sahiplerine gönderildi')
  }
  const acikGorev = veri.gorevler.find((g) => g.id === acik)
  /** x, şu an düzenlenen görevi (dolaylı da olsa) bekliyor mu: iki iş birbirini beklemesin */
  const beniBekler = (x: Gorev) => {
    const hedef = duzenle && gorevAnahtar(duzenle), gezilen = new Set<string>()
    for (let y: Gorev | undefined = x; y; y = veri.gorevler.find((q) => gorevAnahtar(q) === y!.bekler)) {
      const k = gorevAnahtar(y); if (k === hedef) return true
      if (gezilen.has(k)) return false
      gezilen.add(k)
    }
    return false
  }
  const beklenebilir = liste.filter((g) => gorevAnahtar(g) === bekler || (gorevAsama(veri, g) !== 'bitti' && !beniBekler(g)))
  const malzemeler = (veri.malzemeler ?? []).filter((m) => !m.arsiv)
  const kart = (g: Gorev) => {
    const asama = gorevAsama(veri, g), ekip = g.ekip?.length ? g.ekip : [g.atanan], engel = asama === 'bitti' ? undefined : beklenenIs(veri, g)
    const bitis = gorevBitisTarihi(veri, g), adim = g.adimlar?.length ? `${g.adimlar.filter((a) => a.tamam).length}/${g.adimlar.length} adım` : ''
    const bi = s.uye(ekip[0])?.birim
    return (
      <div key={gorevAnahtar(g)} className="gp-kart">
        <button type="button" className="gp-ac" onClick={() => setAcik(g.id)}>
          <span className="gp-ust">{bi && <span className="gp-birim"><i style={{ background: birim(bi).renk }} />{birim(bi).kisa}</span>}<span className="gp-yuzler">{ekip.slice(0, 3).map((id) => <Av key={id} u={s.uye(id)} s={24} />)}</span></span>
          <b translate="no">{g.baslik}</b>
          <span className="etk" translate="no">{ekip.map((id) => s.uye(id)?.ad.split(' ')[0]).filter(Boolean).join(', ')}</span>
          {engel && <span className="gp-engel"><I n="lock" s={13} /><span>Beklediği iş: <span translate="no">{engel.baslik}</span></span></span>}
          <span className="gp-alt">{asama === 'bitti' ? <Rozet c="#2E9E5B">{bitis ? tr.kisa(bitis) : 'Bitti'}</Rozet> : asama === 'kontrol' ? <Rozet c="#3E7BE0">Onay bekliyor</Rozet> : <SonGunRozet g={g} />}{g.test && <span className="etk">Test görevi</span>}{adim && <span className="etk" style={{ marginLeft: 'auto' }}>{adim}</span>}</span>
        </button>
        {asama === 'kontrol' && onayYetkisi(ben!, g) && <button type="button" className="btn ince kucuk" onClick={() => asamaYap(s, g, 'bitti')}><I n="check" s={13} /> Onayla</button>}
      </div>
    )
  }
  return (
    <>
      <div className="gp-bas">
        {geciken.length > 0 && <div className="gp-uyari"><I n="alert" s={16} /><b>{geciken.length} görev gecikti</b>{hatirlatilacak.length > 0 ? <button type="button" className="btn ince kucuk" onClick={hatirlat}>Sahiplerine hatırlat</button> : <span>Bugün hatırlatıldı</span>}</div>}
        <button type="button" className="btn sag" onClick={() => { formuSifirla(); setForm(true) }}><I n="plus" s={15} /> Görev ver</button>
      </div>
      <div className="gp-secim"><Sekme secenek={ASAMALAR.map((a): [GorevAsama, string] => [a, `${ASAMA_AD[a]} ${sutunlar[a].length}`])} deger={sutun} degis={setSutun} /></div>
      <div className="gp-pano">
        {ASAMALAR.map((a) => {
          const l = a === 'bitti' && !bitenHepsi ? sutunlar[a].slice(0, 8) : sutunlar[a]
          return (
            <section key={a} className={`gp-sutun ${sutun === a ? 'aktif' : ''}`}>
              <h3>{ASAMA_AD[a]} <span className="etk">{sutunlar[a].length}</span></h3>
              {l.map(kart)}
              {l.length === 0 && <div className="etk gp-bos">{a === 'kontrol' ? 'Onay bekleyen görev yok' : 'Görev yok'}</div>}
              {l.length < sutunlar[a].length && <button type="button" className="btn ince kucuk" onClick={() => setBitenHepsi(true)}>Hepsini göster</button>}
            </section>
          )
        })}
      </div>
      {acikGorev && <GorevPencere g={acikGorev} kapat={() => setAcik(null)} ac={(g) => setAcik(g.id)} duzenle={() => duzenleAc(acikGorev)} sil={() => setSilOnay(acikGorev)} />}
      {form && (
        <Pencere kapat={formuSifirla} genislik={520}>
        <h2 style={{ marginBottom: 14 }}>{duzenle ? 'Görevi düzenle' : 'Görev ver'}</h2>
        <div className="form-satir">
          <label>Kime <span className="etk">({atananlar.length} kişi)</span></label>
          <div className="etiket-satir" style={{ alignItems: 'center', marginBottom: 6 }}>
            {atananlar.map((id) => (
              <span key={id} className="ttr-kisi">
                <Av u={s.uye(id)} s={18} />
                {s.uye(id)?.ad}
                <button type="button" aria-label="Çıkar" onClick={() => setAtananlar((l) => l.filter((x) => x !== id))}><I n="x" s={11} /></button>
              </span>
            ))}
            <Secici kucuk ara genislik={210} yer="+ Kişi ekle" deger={undefined} degis={(id: string) => setAtananlar((l) => (l.includes(id) ? l : [...l, id]))} secenekler={kisiSecenek(kisiler.filter((u) => !atananlar.includes(u.id)))} />
          </div>
          {birimAlanlari.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {birimAlanlari.map((a) => (
                <button key={a} type="button" className="btn ince kucuk" style={{ fontSize: 11, padding: '2px 7px' }} onClick={() => alanKisiEkle(a)} title={`${a} alanındaki üyeleri ekle`}>
                  + {a}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="form-satir"><label>Görev</label><input className="alan" value={baslik} onChange={(e) => setBaslik(e.target.value)} placeholder={testMi ? 'Örn. İzolasyon izleme testi' : 'Örn. Hücre kapasite testi'} /></div>
        <div className="form-satir"><label>Son gün</label><TarihSecici deger={son} degis={setSon} /></div>
        <div className="form-satir" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px', borderRadius: 10, background: 'var(--dolgu)' }}>
          <div>
            <b style={{ fontSize: 13 }}><I n="flask" s={13} /> Test görevi</b>
            <div className="etk" style={{ fontSize: 11.5 }}>Test Günlüğü'ne kayıt girilmeden tamamlanamaz</div>
          </div>
          <Anahtar acik={testMi} degis={setTestMi} />
        </div>
        {testMi && (
          <div className="yan-yana">
            <div className="form-satir"><label>Test birimi</label><Secici<BirimId> genislik="100%" deger={tBirim} degis={(x) => { setTBirim(x); setTAlt(ALAN[x]?.[0] ?? '') }} secenekler={birimSecenek(TEST_BIRIMLERI)} /></div>
            <div className="form-satir"><label>Alt sistem</label><Secici<string> ara genislik="100%" deger={tAlt} degis={setTAlt} secenekler={(ALAN[tBirim] ?? []).map((x) => ({ id: x, ad: x }))} /></div>
          </div>
        )}
        <div className="form-satir"><label>Açıklama</label><textarea className="alan" style={{ minHeight: 56 }} value={aciklama} onChange={(e) => setAciklama(e.target.value)} placeholder={testMi ? 'Test amacı, beklenen değerler veya notlar' : ''} /></div>
        {ek ? (
          <>
            <div className="form-satir"><label>Adımlar</label><textarea className="alan" style={{ minHeight: 76 }} value={adimlar} onChange={(e) => setAdimlar(e.target.value)} placeholder="Her satıra bir adım yaz" /></div>
            <div className="form-satir"><label>Beklediği iş</label><Secici<string> ara genislik="100%" deger={bekler} degis={setBekler} secenekler={[{ id: '', ad: 'Bir iş beklemiyor' }, ...beklenebilir.map((g) => ({ id: gorevAnahtar(g), ad: g.baslik, alt: s.uye(g.atanan)?.ad }))]} /></div>
            <div className="form-satir">
              <label>Gereken malzeme</label>
              <div className="etiket-satir" style={{ alignItems: 'center' }}>
                {gerekli.map((id) => <span key={id} className="ttr-kisi">{malzemeler.find((m) => m.id === id)?.ad ?? 'Malzeme'}<button type="button" aria-label="Çıkar" onClick={() => setGerekli((l) => l.filter((x) => x !== id))}><I n="x" s={11} /></button></span>)}
                <Secici<string> kucuk ara genislik={210} yer="+ Malzeme ekle" deger={undefined} degis={(id) => setGerekli((l) => [...l, id])} secenekler={malzemeler.filter((m) => !gerekli.includes(m.id)).map((m) => ({ id: m.id, ad: m.ad, alt: birim(m.birim).kisa }))} />
              </div>
            </div>
          </>
        ) : <button type="button" className="btn ince kucuk" style={{ marginBottom: 14 }} onClick={() => setEk(true)}><I n="plus" s={13} /> Adım, bağlı iş ya da malzeme ekle</button>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button type="button" className="btn ince" onClick={formuSifirla}>Vazgeç</button><button type="button" className="btn" onClick={ver}>{duzenle ? 'Değişiklikleri kaydet' : 'Görevi ver'}</button></div>
        </Pencere>
      )}
      {silOnay && (
        <Pencere kapat={() => setSilOnay(null)} genislik={420}>
          <h2>Görevi sil</h2>
          <p className="etk" style={{ margin: '8px 0 16px', lineHeight: 1.5 }}><b>{silOnay.baslik}</b> görevini silmek istediğine emin misin? Atanan tüm kişilerin listesinden kaldırılır.</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn ince" onClick={() => setSilOnay(null)}>Vazgeç</button>
            <button type="button" className="btn kirmizi" onClick={() => sil(silOnay)}><I n="trash" s={14} /> Sil</button>
          </div>
        </Pencere>
      )}
    </>
  )
}

/** Kaptan hatırlatması: çevrimiçide veritabanı (kaptan_hatirlat) bildirimi gönderir. Demoda gönderilmez. */
async function hatirlatGonder(tur: 'rapor' | 'duyuru', kayit: string, baslik: string, metin: string, hedef: Record<string, string>, uyeler: string[]): Promise<number> {
  if (!ONLINE || !sb) throw new Error('Hatırlatma yalnız çevrimiçi sürümde gönderilir')
  const { data, error } = await sb.rpc('kaptan_hatirlat', { p_tur: tur, p_kayit: kayit, p_baslik: baslik, p_metin: metin, p_hedef: hedef, p_uyeler: uyeler })
  if (error) throw new Error(error.message)
  return data as number
}

const hatirlatSonuc = (n: number) => n ? `${n} kişiye hatırlatma gönderildi` : 'Yeni hatırlatma gitmedi: bugün zaten hatırlatıldı ya da bildirimleri kapalı'

function Raporlar({ birimde }: { birimde: (u: Uye) => boolean }) {
  const s = useS()
  const { veri } = s
  const hatirlatRapor = async (liste: Uye[]) => {
    try {
      const n = await hatirlatGonder('rapor', '', 'Rapor hatırlatması', 'Son bir haftadır rapor yazmadın. Raporlar sayfasından ekleyebilirsin.', { sayfa: 'raporlar' }, liste.map((u) => u.id))
      s.tost(hatirlatSonuc(n))
    } catch (e) { s.tost(e instanceof Error ? e.message : 'Hatırlatma gönderilemedi') }
  }
  const tr = useTarih()
  const liste = veri.raporlar.filter((r) => { const u = s.uye(r.uye); return u && birimde(u) }).sort((a, b) => b.tarih.localeCompare(a.tarih))
  const yazmayan = veri.uyeler.filter((u) => birimde(u) && !u.ayrildi && !mezunMu(u) && u.rol === 'uye' && !veri.raporlar.some((r) => r.uye === u.id && r.tarih >= gun(-7)))
  return (
    <div className="izgara" style={{ gridTemplateColumns: '1fr 280px' }}>
      <div className="blok">
        <h3>Gelen raporlar</h3>
        {liste.length === 0 && <div className="bos">Rapor yok.</div>}
        {liste.map((r) => {
          const e = veri.etkinlikler.find((x) => x.id === r.calisma)
          return (
            <div key={r.id} className="satir" style={{ alignItems: 'flex-start' }}>
              <Av u={s.uye(r.uye)} s={32} />
              <div style={{ minWidth: 0 }}>
                <div><b>{s.uye(r.uye)?.ad}</b> <span className="etk">{tr.kisa(r.tarih)} · {e ? e.baslik : 'Çalışma dışı'}</span></div>
                <div className="secilebilir" style={{ fontSize: 13.5 }}>{r.metin}</div>
                {r.ekler.length > 0 && <div className="etiket-satir" style={{ marginTop: 6 }}>{r.ekler.map((x, i) => <EkKart key={i} e={x} liste={r.ekler} kimden={{ yukleyen: r.uye, tarih: r.tarih }} />)}</div>}
              </div>
            </div>
          )
        })}
      </div>
      <div className="blok">
        <h3>Bu hafta yazmayanlar <span className="a">{yazmayan.length}</span></h3>
        {yazmayan.map((u) => <div key={u.id} className="satir"><Av u={u} s={24} /><span style={{ fontSize: 13 }}>{u.ad}</span></div>)}
        {yazmayan.length > 0 && <div className="etk" style={{ marginTop: 8, fontSize: 12 }}>Raporu eksik olanlara pazar 20.00'de bildirim gider.</div>}
        {s.kaptan && yazmayan.length > 0 && <button type="button" className="btn ince kucuk" style={{ marginTop: 8 }} onClick={() => void hatirlatRapor(yazmayan)}><I n="bell" s={12} /> {yazmayan.length} kişiye şimdi hatırlat</button>}
      </div>
    </div>
  )
}

function Aktiflik({ birimde }: { birimde: (u: Uye) => boolean }) {
  const s = useS()
  const { veri } = s
  const satirlar = veri.uyeler.filter((u) => birimde(u) && !u.ayrildi && !mezunMu(u)).map((u) => ({ u, k: katilim(veri, u), rapor: veri.raporlar.filter((r) => r.uye === u.id).length, gorev: veri.gorevler.filter((g) => g.atanan === u.id && !gorevBittiMi(veri, g)).length, biten: veri.gorevler.filter((g) => g.atanan === u.id && gorevBittiMi(veri, g)).length }))
    .sort((a, b) => b.k.genel.yuzde + b.k.birim.yuzde - (a.k.genel.yuzde + a.k.birim.yuzde))
  const renk = (y: number) => (y >= 75 ? '#2E9E5B' : y >= 50 ? '#E5A11B' : '#D93838')
  return (
    <div className="blok">
      <h3>Katılım sıralaması <span className="a">bu sezon · sadece kaptanlar görür</span></h3>
      <table className="tablo">
        <thead><tr><th>#</th><th>Üye</th><th data-ipucu="Bu sezonki genel çalışmalardan kaçına geldi">Genel çalışma</th><th data-ipucu="Bu sezonki kendi birim çalışmalarından kaçına geldi">Birim çalışması</th><th data-ipucu="Bu sezon yazdığı toplam rapor">Rapor</th><th data-ipucu="Bitirdiği görev sayısı">Tamamlanan görev</th><th data-ipucu="Henüz bitirmediği görev sayısı">Bekleyen görev</th></tr></thead>
        <tbody>{satirlar.map(({ u, k, rapor, gorev, biten }, i) => (
          <tr key={u.id}>
            <td className="etk">{i + 1}</td>
            <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Av u={u} s={24} durum /><b style={{ fontWeight: 550 }}>{u.ad}</b></span></td>
            <td><span style={{ color: renk(k.genel.yuzde), fontWeight: 650 }}>%{k.genel.yuzde}</span> <span className="etk">{k.genel.geldi}/{k.genel.toplam}</span></td>
            <td>{u.birim === 'genel' || u.birim === 'sosyal' ? <span className="etk">—</span> : <><span style={{ color: renk(k.birim.yuzde), fontWeight: 650 }}>%{k.birim.yuzde}</span> <span className="etk">{k.birim.geldi}/{k.birim.toplam}</span></>}</td>
            <td>{rapor}</td><td>{biten}</td><td>{gorev}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function TakvimSekme({ kap }: { kap: BirimId | 'hepsi' }) {
  const s = useS()
  const tr = useTarih()
  const [ekle, setEkle] = useState<'calisma' | 'toplanti' | 'etkinlik' | null>(null)
  const [duzenle, setDuzenle] = useState<Etkinlik | null>(null)
  const [silOnay, setSilOnay] = useState<Etkinlik | null>(null)
  const b = bugunStr()
  const takvimYetki = izinVar(s.ben, 'takvim')
  const yetkili = (e: Etkinlik) => takvimYetki && (s.ana || e.duzenleyen === s.ben!.id || e.birim === s.ben!.birim)
  const l = siraliEtkinlik(s.veri.etkinlikler.filter((e) => e.tarih >= b && e.tarih <= gun(21) && (kap === 'hepsi' || e.birim === kap || e.katilimci === kap || e.katilimci === 'genel' || e.katilimci === 'kaptanlar' || (!e.toplanti && e.birim === 'genel'))))
  return (
    <div className="izgara" style={{ gridTemplateColumns: '1fr 300px' }}>
      <div className="blok">
        <h3>Önümüzdeki 3 hafta <button className="a" onClick={() => s.git({ sayfa: 'takvim' })}>Takvimde aç</button></h3>
        {l.length === 0 && <div className="bos">Önümüzdeki 3 haftada planlı kayıt yok.</div>}
        {l.map((e) => (
          <div key={e.id} className="gun">
            <div className="tarih">{tr.kisaGun(e.tarih)}<b>{tr.gunNo(e.tarih)}</b></div>
            <div style={{ flex: 1, minWidth: 0 }}><b>{e.baslik}</b><div className="etk">{e.saat}–{e.bitis} · {yerYazi(e)} · {s.uye(e.duzenleyen)?.ad.split(' ')[0]}</div></div>
            <TurRozet e={e} />
            {yetkili(e) && (
              <span style={{ display: 'inline-flex', gap: 4, marginLeft: 4 }}>
                <button className="ikon-btn" style={{ width: 28, height: 28 }} title="Düzenle" aria-label="Düzenle" onClick={() => setDuzenle(e)}><I n="pencil" s={13} /></button>
                <button className="ikon-btn" style={{ width: 28, height: 28, color: '#D93838' }} title="Sil" aria-label="Sil" onClick={() => setSilOnay(e)}><I n="trash" s={13} /></button>
              </span>
            )}
          </div>
        ))}
      </div>
      {takvimYetki && <div className="izgara" style={{ gap: 10 }}>
        <button className="blok" style={{ textAlign: 'left' }} onClick={() => setEkle('calisma')}><h3><I n="calendar-plus" s={17} c="var(--ton-yazi)" /> Çalışma ekle</h3><div className="etk">Takvimde herkes görür, bildirim yalnız seçtiğin birime gider.</div></button>
        <button className="blok" style={{ textAlign: 'left' }} onClick={() => setEkle('toplanti')}><h3><I n="video" s={17} c="#7C5CE0" /> Canlı toplantı</h3><div className="etk">Takvime eklenir, toplantı linkiyle katılımcılara bildirim gider.</div></button>
        <button className="blok" style={{ textAlign: 'left' }} onClick={() => setEkle('etkinlik')}><h3><I n="party-popper" s={17} c={ETKINLIK_RENK} /> Etkinlik ekle</h3><div className="etk">Takım yemeği, gezi, kutlama gibi etkinlikler. Yoklamaya girmez.</div></button>
      </div>}
      {ekle && <EtkinlikEkle kapat={() => setEkle(null)} tur={ekle} />}
      {duzenle && <EtkinlikEkle duzenle={duzenle} kapat={() => setDuzenle(null)} />}
      {silOnay && <EtkinlikSil e={silOnay} kapat={() => setSilOnay(null)} />}
    </div>
  )
}

function SonDuyurular() {
  const s = useS()
  const tr = useTarih()
  const l = s.veri.duyurular.filter((d) => d.yazar === s.ben!.id).slice(0, 5)
  if (!l.length) return null
  // Sunucudaki kuralla aynı: genel duyuru herkese, birim duyurusu o birimin üyelerine (kaptanlar her zaman)
  const gormeyen = (d: DemoVeri['duyurular'][number]) => s.veri.uyeler.filter((u) => !u.ayrildi && !mezunMu(u) && u.id !== d.yazar && (d.hedef === 'genel' || u.rol !== 'uye' || u.birim === d.hedef) && !d.gordum.includes(u.id))
  const hatirlat = async (d: DemoVeri['duyurular'][number], liste: Uye[]) => {
    try {
      const n = await hatirlatGonder('duyuru', d.id, `Duyuru: ${d.baslik}`, 'Bu duyuruyu henüz görmedin. Kanal duyurular bölümünden okuyabilirsin.', { sayfa: 'kanal', kanal: 'duyurular' }, liste.map((u) => u.id))
      s.tost(hatirlatSonuc(n))
    } catch (e) { s.tost(e instanceof Error ? e.message : 'Hatırlatma gönderilemedi') }
  }
  return (
    <div className="blok">
      <h3>Senin duyuruların</h3>
      {l.map((d) => {
        const bekleyen = gormeyen(d)
        return (
          <Fragment key={d.id}>
          <div className="satir">
            <div style={{ flex: 1 }}><b>{d.baslik}</b><div className="etk">{tr.goreli(d.zaman)}</div></div>
            <span className="etk"><I n="eye" s={12} /> {d.gordum.length} kişi gördü</span>
            {s.kaptan && bekleyen.length > 0 && <button type="button" className="btn ince kucuk" onClick={() => void hatirlat(d, bekleyen)}><I n="bell" s={12} /> {bekleyen.length} görmeyene hatırlat</button>}
          </div>
          {bekleyen.length > 0 && <div className="etk" style={{ fontSize: 12, marginTop: -4, marginBottom: 8 }}>Görmeyenler: {bekleyen.map((u) => u.ad).join(', ')}</div>}
          </Fragment>
        )
      })}
    </div>
  )
}

/** Hata bildirimleri: yalnız kaptan ve ana. Ekran görüntüsü depodan okunur. */
function HataListesi() {
  const s = useS()
  const tr = useTarih()
  const [acik, setAcik] = useState<string | null>(null)
  const liste = s.veri.hataBildirimleri ?? []
  if (liste.length === 0) return <div className="bos">Hata bildirimi yok.</div>
  return (
    <div className="blok" style={{ maxWidth: 760 }}>
      <h3>Hata bildirimleri <span className="a">{liste.length}</span></h3>
      {liste.map((h) => (
        <div key={h.id} className="satir" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 13 }}><b>{s.uye(h.yazar)?.ad ?? 'Bir üye'}</b> <span className="etk">{tr.goreli(h.zaman)} · {h.sayfa} · sürüm {h.surum}</span></div>
          <div className="secilebilir" style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{h.metin}</div>
          {h.ekran && <button type="button" className="btn ince kucuk" onClick={() => setAcik(acik === h.id ? null : h.id)}><I n="image" s={12} /> {acik === h.id ? 'Görüntüyü gizle' : 'Ekran görüntüsünü göster'}</button>}
          {h.ekran && acik === h.id && <HataEkran ref_={h.ekran} />}
          <button type="button" className="btn ince kucuk" onClick={() => s.guncelle((v) => ({ ...v, hataBildirimleri: v.hataBildirimleri?.filter((x) => x.id !== h.id) }))}><I n="check" s={12} /> Tamam, kapat</button>
        </div>
      ))}
    </div>
  )
}

function HataEkran({ ref_ }: { ref_: string }) {
  const [adres, setAdres] = useState<string | null>(null)
  useEffect(() => { let iptal = false; void dosyaUrl(ref_).then((u) => { if (!iptal) setAdres(u) }); return () => { iptal = true } }, [ref_])
  return adres ? <DepoImg src={adres} alt="Hata ekran görüntüsü" style={{ width: '100%', maxWidth: 640, borderRadius: 8, border: '1px solid var(--cizgi)' }} /> : <div className="etk">Yükleniyor…</div>
}

export function Uyeler({ birimde }: { birimde: (u: Uye) => boolean }) {
  const s = useS()
  const { veri, ana, ben } = s
  const tr = useTarih()
  const [davet, setDavet] = useState<boolean | Davet>(false)
  const [iptal, setIptal] = useState<Davet | null>(null)
  const [kart, setKart] = useState<Uye | null>(null)
  const [cikar, setCikar] = useState<Uye | null>(null)
  const [silinen, setSilinen] = useState<Uye | null>(null)
  const tum = veri.uyeler.filter(birimde)
  const aktifler = tum.filter((u) => !u.ayrildi)
  const ayrilanlar = tum.filter((u) => !!u.ayrildi)
  const cikarabilir = (u: Uye) => !!ben && u.id !== ben.id && u.rol !== 'ana' && (ana || (ben.rol === 'kaptan' && u.rol === 'uye' && u.birim === ben.birim))
  const geriAl = (u: Uye) => {
    const z = aktifSezon(veri)
    const buSezon = u.ayrildi === z.id   // bu sezon içinde çıkarıldıysa çıkarılırken yazılan "ayrıldı" izleri de kalkar
    s.guncelle((v) => ({
      ...v,
      uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, ayrildi: undefined, ayrilisDurum: undefined, ayrilisNot: undefined, silinecek: undefined, donduruldu: false, ...(buSezon ? { gecmis: x.gecmis?.filter((g) => g.sezon !== z.ad) } : {}) } : x)),
      ...(buSezon ? { sezonlar: v.sezonlar.map((sz) => (sz.id === z.id && sz.kadro ? { ...sz, kadro: sz.kadro.map((k) => (k.uye === u.id ? { ...k, durum: undefined, not: undefined } : k)) } : sz)) } : {}),
    }))
    s.kaydet('uye', `${u.ad} üyesini takıma geri aldı`)
    s.tost(`${u.ad} takıma geri alındı`)
  }
  return (
    <div className="izgara" style={{ gridTemplateColumns: 'minmax(0, 1fr) 220px' }}>
      <div className="izgara" style={{ gap: 12 }}>
        <div className="blok">
          <h3>Üyeler <span className="a">{aktifler.length} kişi{s.ana ? ' · profil için kişiye tıkla' : ''}</span></h3>
          <table className="tablo"><thead><tr><th>Ad</th><th>Birim</th><th>Rol</th><th>Alan</th><th>Katılış</th><th /></tr></thead>
            <tbody>{aktifler.map((u) => (
              <tr key={u.id} onClick={() => setKart(u)} style={{ cursor: 'pointer' }}>
                <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Av u={u} s={24} /><b style={{ fontWeight: 550 }}>{u.ad}</b>{mezunMu(u) && <Rozet c="#7C5CE0">Mezun</Rozet>}</span></td>
                <td>{u.birim === 'genel' ? <span className="etk">—</span> : <BirimRozet b={u.birim} />}</td>
                <td>{mezunMu(u) ? 'Eski üye' : u.rol === 'uye' ? 'Üye' : rolAdi(u)}</td>
                <td className="etk">{u.etiketler.filter((e) => e !== 'Mezun').join(', ')}</td>
                <td className="etk">{u.katilis}</td>
                <td style={{ textAlign: 'right', width: 34 }} onClick={(e) => e.stopPropagation()}>
                  {cikarabilir(u) && (
                    <button type="button" className="ikon-btn" style={{ width: 26, height: 26 }} title="Takımdan çıkar" aria-label={`${u.ad} üyesini takımdan çıkar`} onClick={() => setCikar(u)}>
                      <I n="user-x" s={14} />
                    </button>
                  )}
                </td>
              </tr>
            ))}</tbody></table>
        </div>
        {ayrilanlar.length > 0 && (
          <div className="blok">
            <h3>Takımdan ayrılanlar <span className="a">{ayrilanlar.length} kişi · sezon arşivinde görünmeye devam eder</span></h3>
            {ayrilanlar.map((u) => (
              <div key={u.id} className="satir" style={{ cursor: 'pointer' }} onClick={() => setKart(u)}>
                <Av u={u} s={26} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <b style={{ fontWeight: 550 }}>{u.ad}</b>
                    <Rozet c="#E07B39">{u.ayrilisDurum && u.ayrilisDurum !== 'tam' ? KADRO_DURUM[u.ayrilisDurum] : 'Ayrıldı'}</Rozet>
                  </div>
                  <div className="etk" style={{ fontSize: 12 }}>
                    {[u.birim !== 'genel' ? birim(u.birim).kisa : '', u.ayrildi ? `${u.ayrildi.replace('-', '–')} sezonu` : '', u.ayrilisNot ?? '', u.silinecek ? `Verileri ${tr.uzun(u.silinecek)} tarihinde silinecek` : ''].filter(Boolean).join(' · ')}
                  </div>
                </div>
                {cikarabilir(u) && (
                  <button type="button" className="btn ince kucuk" onClick={(e) => { e.stopPropagation(); geriAl(u) }}>
                    <I n="rotate" s={12} /> Geri al
                  </button>
                )}
                {cikarabilir(u) && !u.silinecek && (
                  <button type="button" className="btn ince kucuk" onClick={(e) => { e.stopPropagation(); setSilinen(u) }}>
                    <I n="trash" s={12} /> Verilerini sil
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="izgara" style={{ gap: 10 }}>
        <div className="blok">
          <h3><I n="user-plus" s={16} c="var(--ton-yazi)" /> Yeni üye</h3>
          <div className="etk" style={{ marginBottom: 10 }}>Takıma sadece davet koduyla girilir. Kod kişiye özeldir ve okul mailine bağlanır.</div>
          <button className="btn" style={{ width: '100%' }} onClick={() => setDavet(true)}><I n="key" s={14} /> Davet kodu oluştur</button>
        </div>
        {veri.davetler.length > 0 && (
          <div className="blok">
            <h3>Bekleyen davetler</h3>
            {veri.davetler.filter((d) => ana || d.birim === ben?.birim).map((d) => (
              <div key={d.kod} className="satir">
                <div style={{ minWidth: 0, flex: 1 }}><b className="secilebilir" style={{ fontFamily: 'ui-monospace, monospace' }}>{d.kod}</b><div className="etk" style={{ overflowWrap: 'anywhere' }}>{[d.ad, d.mail, d.mezun || d.etiketler?.includes('Mezun') ? 'Mezun · Arşiv' : d.rol === 'kaptan' ? `${birim(d.birim).kisa} kaptanı` : birim(d.birim).kisa, tr.goreli(d.zaman)].filter(Boolean).join(' · ')}</div></div>
                <button className="ikon-btn" title="Kodu kopyala" onClick={() => { void navigator.clipboard?.writeText(d.kod); s.tost('Kod kopyalandı') }}><I n="copy" s={14} /></button>
                <button className="ikon-btn" title="Düzenle" onClick={() => setDavet(d)}><I n="pencil" s={14} /></button>
                <button className="ikon-btn" title="Daveti iptal et" onClick={() => setIptal(d)}><I n="x" s={15} /></button>
              </div>
            ))}
          </div>
        )}
      </div>
      {davet && <DavetPenceresi d={davet === true ? undefined : davet} kapat={() => setDavet(false)} />}
      {iptal && (
        <Pencere kapat={() => setIptal(null)} genislik={420}>
          <h2>Daveti iptal et</h2>
          <div className="etk" style={{ marginBottom: 16 }}>{iptal.kod} kodu ({iptal.mail}) artık kullanılamaz. Gerekirse yeni kod oluşturursun.</div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={() => setIptal(null)}>Vazgeç</button><button className="btn kirmizi" onClick={() => {
            s.guncelle((v) => ({ ...v, davetler: v.davetler.filter((x) => x.kod !== iptal.kod) }))
            s.kaydet('davet', 'Davet kodunu iptal etti', `${iptal.kod} · ${iptal.mail}`); s.tost('Davet iptal edildi'); setIptal(null)
          }}>İptal et</button></div>
        </Pencere>
      )}
      {cikar && <UyeyiCikar u={cikar} kapat={() => setCikar(null)} />}
      {silinen && <VeriSil u={silinen} kapat={() => setSilinen(null)} />}
      {kart && <UyeKarti u={kart} kapat={() => setKart(null)} />}
    </div>
  )
}

/** Ayrılan kişi giriş yapamadığı için silme isteğini kaptan başlatır. Silmeyi 14 gün sonra sunucu yapar (0018). */
function VeriSil({ u, kapat }: { u: Uye; kapat: () => void }) {
  const s = useS()
  const tr = useTarih()
  const sil = () => {
    const tarih = gun(14)
    s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, silinecek: tarih } : x)) }))
    s.kaydet('uye', `${u.ad} üyesinin verilerini silme listesine aldı`, `${tr.uzun(tarih)} tarihinde kalıcı olarak silinecek`)
    s.tost(`Veriler ${tr.uzun(tarih)} tarihinde silinecek`)
    kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={460}>
      <h2>{u.ad} · verilerini sil</h2>
      <div className="etk" style={{ margin: '4px 0 16px', lineHeight: 1.5 }}>
        Kişi verilerinin silinmesini istediğinde kullan. Profili, mesajları, raporları, taahhütnamesi ve yüklediği dosyalar 14 gün sonra kalıcı olarak silinir, sezon arşivinde adı yerine “Eski üye” yazar. O güne kadar “Geri al” ile vazgeçebilirsin.
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="btn ince" onClick={kapat}>Vazgeç</button>
        <button type="button" className="btn kirmizi" onClick={sil}><I n="trash" s={14} /> 14 gün sonra sil</button>
      </div>
    </Pencere>
  )
}

function UyeyiCikar({ u, kapat }: { u: Uye; kapat: () => void }) {
  const s = useS()
  const [durum, setDurum] = useState<KadroDurum>('yari')
  const [not, setNot] = useState('')
  const [arsivdeKalsin, setArsivdeKalsin] = useState(true)
  const z = aktifSezon(s.veri)

  const onayla = () => {
    const temizNot = not.trim() || undefined
    const kayitDurum = durum === 'tam' ? undefined : durum
    const kadroRol: KadroKisi['rol'] = u.rol === 'kaptan' ? 'birimKaptani' : 'uye'
    const kadroKaydi: KadroKisi = {
      id: yeniId('kd'),
      ad: u.ad,
      birim: u.birim === 'genel' ? 'elektronik' : u.birim,
      rol: kadroRol,
      uye: u.id,
      gorev: u.etiketler.filter((e) => e !== 'Mezun').join(', ') || undefined,
      durum: kayitDurum,
      not: temizNot,
    }
    s.guncelle((v) => ({
      ...v,
      uyeler: v.uyeler.map((x) => {
        if (x.id !== u.id) return x
        const gecmisVar = (x.gecmis ?? []).some((g) => g.sezon === z.ad)
        const yeniGecmis = arsivdeKalsin && !gecmisVar
          ? [{ sezon: z.ad, birim: u.birim === 'genel' ? 'Genel' : birim(u.birim).kisa, rol: `${rolAdi(u)}${kayitDurum ? ` · ${KADRO_DURUM[kayitDurum]}` : ''}` }, ...(x.gecmis ?? [])]
          : x.gecmis
        return { ...x, donduruldu: true, ayrildi: z.id, ayrilisDurum: durum, ayrilisNot: temizNot, durum: 'off' as const, gecmis: yeniGecmis }
      }),
      sezonlar: arsivdeKalsin
        ? v.sezonlar.map((sz) => {
            if (sz.id !== z.id) return sz
            const mevcut = sz.kadro ?? []
            const varMi = mevcut.some((k) => k.uye === u.id)
            const kadro = varMi
              ? mevcut.map((k) => (k.uye === u.id ? { ...k, durum: kayitDurum, not: temizNot } : k))
              : [...mevcut, kadroKaydi]
            return { ...sz, kadro }
          })
        : v.sezonlar,
    }))
    s.kaydet('uye', `${u.ad} üyesini takımdan çıkardı`, [KADRO_DURUM[durum], temizNot, arsivdeKalsin ? `${z.ad} arşivinde korunur` : 'Arşive eklenmedi'].filter(Boolean).join(' · '))
    s.tost(`${u.ad} takımdan çıkarıldı`)
    kapat()
  }

  return (
    <Pencere kapat={kapat} genislik={460}>
      <h2>{u.ad} · takımdan çıkar</h2>
      <div className="etk" style={{ margin: '4px 0 14px', lineHeight: 1.5 }}>
        Hesap dondurulur ve uygulamaya giriş yapamaz. Mesajları, raporları ve test kayıtları korunur; istersen sonra tekrar takıma geri alabilirsin.
      </div>
      <div className="form-satir">
        <label>Bu sezondaki katılım durumu</label>
        <Secici<KadroDurum> genislik="100%" deger={durum} degis={setDurum} secenekler={(Object.keys(KADRO_DURUM) as KadroDurum[]).map((d) => ({ id: d, ad: KADRO_DURUM[d] }))} />
      </div>
      <div className="form-satir">
        <label>Kısa not <span className="etk">(isteğe bağlı)</span></label>
        <input className="alan" value={not} placeholder="Ör. Mart 2026'da ayrıldı" onChange={(e) => setNot(e.target.value)} />
        <div className="etk" style={{ fontSize: 12, marginTop: 4 }}>Sezon arşivinde takım üyeleri de görebilir. Sağlık, aile gibi özel bir neden yazma.</div>
      </div>
      <div className="satir" style={{ margin: '4px 0 14px' }}>
        <div style={{ flex: 1 }}>
          <b style={{ fontWeight: 550 }}>{z.ad} sezon arşivinde görünsün</b>
          <div className="etk">Sezon kadrosunda seçilen katılım etiketiyle yer alır.</div>
        </div>
        <Anahtar acik={arsivdeKalsin} degis={setArsivdeKalsin} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="btn ince" onClick={kapat}>Vazgeç</button>
        <button type="button" className="btn kirmizi" onClick={onayla}><I n="user-x" s={14} /> Takımdan çıkar</button>
      </div>
    </Pencere>
  )
}

type Davet = DemoVeri['davetler'][number]
/** on: web sitesi başvurusundan açılınca alanlar dolu gelir */
export function DavetPenceresi({ kapat, d, on }: { kapat: () => void; d?: Davet; on?: { ad: string; mail: string; birim?: string } }) {
  const s = useS()
  const { ana, ben } = s
  const [mail, setMail] = useState(d?.mail ?? on?.mail ?? '')
  const [ad, setAd] = useState(d?.ad ?? on?.ad ?? '')
  const [b, setB] = useState<BirimId>(d?.birim ?? (['kompozit', 'mekanik', 'elektronik', 'sosyal'].includes(on?.birim ?? '') ? (on!.birim as BirimId) : ana ? 'elektronik' : ben!.birim))
  const [yil, setYil] = useState(d?.yil ?? sezonYili())
  const [mezun, setMezun] = useState(Boolean(d?.mezun || d?.etiketler?.includes('Mezun')))
  const [kod, setKod] = useState<string | null>(null)
  const olustur = () => {
    const mailGecerli = mezun ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(mail.trim()) : /^[^@\s]+@gtu\.edu\.tr$/i.test(mail.trim())
    if (!mailGecerli) return s.tost(mezun ? 'Geçerli bir e-posta adresi gir' : 'Okul maili gir (ad.soyad@gtu.edu.tr)')
    const m = mail.trim().toLowerCase()
    if (s.veri.uyeler.some((u) => u.mail?.toLowerCase() === m)) return s.tost('Bu mail zaten bir üyeye ait')
    if (s.veri.davetler.some((x) => x.kod !== d?.kod && x.mail.toLowerCase() === m)) return s.tost('Bu maile zaten bekleyen bir davet var')
    const mezunEtiket = (mevcut: string[]) => (mezun ? [...new Set([...mevcut, 'Mezun'])] : mevcut.filter((x) => x !== 'Mezun'))
    if (d) {
      // Düzenleme: kod aynı kalır, mail/ad/birim/yıl değişir (birim kaptanı davetinde etiket yeni birime göre güncellenir)
      const baz = d.rol === 'kaptan' && d.birim !== b ? [`${birim(b).kisa} Kaptanı`] : d.etiketler
      const et = mezunEtiket(baz)
      s.guncelle((v) => ({ ...v, davetler: v.davetler.map((x) => (x.kod === d.kod ? { ...x, mail: m, ad: ad.trim() || undefined, birim: b, yil, etiketler: et, mezun: mezun || undefined } : x)) }))
      s.kaydet('davet', 'Davet kodunu düzenledi', [d.kod, d.mail !== m && `Mail: ${d.mail} → ${m}`, d.birim !== b && `Birim: ${birim(d.birim).kisa} → ${birim(b).kisa}`, (d.ad ?? '') !== ad.trim() && `Ad: ${ad.trim() || '—'}`, d.yil !== yil && `Yıl: ${yil}`, mezun && 'Mezun'].filter(Boolean).join('\n'))
      s.tost('Davet güncellendi'); return kapat()
    }
    const k = davetKodu(); setKod(k); s.kaydet('davet', mezun ? 'Mezun davet kodu oluşturdu' : 'Davet kodu oluşturdu', `${birim(b).kisa} · ${yil} katılımlı`)
    s.guncelle((v) => ({ ...v, davetler: [{ kod: k, mail: m, ad: ad.trim() || undefined, birim: b, yil, etiketler: mezun ? ['Mezun'] : [], zaman: bugunStr(), ...(mezun ? { mezun: true } : {}) }, ...v.davetler] }))
  }
  return (
    <Pencere kapat={kapat} genislik={480}>
      <h2>{d ? `${d.kod} davetini düzenle` : 'Davet kodu oluştur'}</h2>
      <div className="etk" style={{ marginBottom: 14 }}>{mezun ? 'Mezun / eski üye daveti: kişisel mail kabul edilir. Kişi sadece profilini, geçmiş sezonları, ekibi ve galeriyi görür.' : 'Kod sadece bu okul mailiyle kullanılabilir ve tek seferliktir.'}</div>
      {kod ? (
        <div style={{ textAlign: 'center', padding: '10px 0' }}>
          <div className="etk">{mezun ? 'Mezun davet kodu' : 'Davet kodu'}</div>
          <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '.08em', fontFamily: 'ui-monospace, monospace', margin: '6px 0 10px', color: 'var(--ton-yazi)' }} className="secilebilir">{kod}</div>
          <div className="etk" style={{ marginBottom: 14 }}>{mail} · {mezun ? 'Mezun · ' : ''}{birim(b).kisa} · {yil} katılımlı</div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
            <button className="btn ince" onClick={() => { void navigator.clipboard?.writeText(kod); s.tost('Kod kopyalandı') }}><I n="copy" s={14} /> Kopyala</button>
            <button className="btn" onClick={kapat}>Tamam</button>
          </div>
        </div>
      ) : (
        <>
          {ana && (
            <div className="form-satir" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px', borderRadius: 10, background: 'var(--dolgu)', marginBottom: 12 }}>
              <div>
                <b style={{ fontSize: 13 }}><I n="graduation-cap" s={13} /> Eski üye / Mezun daveti</b>
                <div className="etk" style={{ fontSize: 11.5 }}>Aktif ekibe ve kanallara düşmez, sadece arşiv ve profilini görür</div>
              </div>
              <Anahtar acik={mezun} degis={setMezun} />
            </div>
          )}
          <div className="yan-yana">
            <div className="form-satir"><label>{mezun ? 'E-posta' : 'Okul maili'}</label><input className="alan" autoFocus placeholder={mezun ? 'ornek@gmail.com veya @gtu.edu.tr' : 'ad.soyad@gtu.edu.tr'} value={mail} onChange={(e) => setMail(e.target.value)} /></div>
            <div className="form-satir"><label>Ad Soyad <span className="etk" style={{ fontWeight: 400 }}>(isteğe bağlı)</span></label><input className="alan" value={ad} onChange={(e) => setAd(e.target.value)} /></div>
          </div>
          <div className="yan-yana">
            <div className="form-satir"><label>Birim</label><Secici<BirimId> deger={b} disabled={!ana} degis={setB} secenekler={birimSecenek(['kompozit', 'mekanik', 'elektronik', 'sosyal'])} /></div>
            <div className="form-satir"><label>Takıma katılış yılı</label><Secici<number> deger={yil} degis={setYil} secenekler={Array.from({ length: 10 }, (_, i) => sezonYili() - i).map((y) => ({ id: y, ad: String(y) }))} /></div>
          </div>
          <div className="etk" style={{ marginBottom: 10 }}>{mezun ? 'Hesap açıldıktan sonra geçmiş sezon ekip ağacından ilgili kaydı bu hesaba bağlayabilirsin.' : 'Alanını ve yetkisini sonra kaptanlar kişinin profil kartından ayarlar.'}</div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" onClick={olustur}>{d ? <><I n="check" s={14} /> Kaydet</> : <><I n="key" s={14} /> Oluştur</>}</button></div>
        </>
      )}
    </Pencere>
  )
}

// Sezon kapatma: 1) onay 2) yeni sezon 3) kimler devam ediyor 4) özet. Son adımda sezon gerçekten kapanır:
// sezonun kadrosu ve sayıları sezon kaydına yazılır; raporlar, görevler, yoklamalar, test kayıtları, duyurular ve
// geçmiş takvim kayıtları aktif listeden çıkar (online'da silinmez, sunucuda arşivlenir); TTR yeni yıl için sıfırlanır.
// Ayrılanların hesabı devre dışı kalır (yeni sezonu göremez, kadroda ve arşivde kalır). Galeri ve Dosya Arşivi sezonuyla korunur.
function SezonKapat({ kapat }: { kapat: () => void }) {
  const s = useS()
  const { veri } = s
  const z = aktifSezon(veri)
  // Yeni aktif sezon kaptanın seçimidir (varsayılan bir sonraki yıl); arşivde varsa o sezon yeniden aktif olur
  const [y, setY] = useState(sezonBasYil(z.id) + 1)
  const { id: yeniId, ad: yeniAd } = sezonKimlik(y)
  const arsivdeki = veri.sezonlar.find((x) => x.id === yeniId && x.id !== z.id)
  const [adim, setAdim] = useState(1)
  const [anladim, setAnladim] = useState(false)
  const aktifUyeler = veri.uyeler.filter((u) => !u.ayrildi && !mezunMu(u))
  const [devam, setDevam] = useState<string[]>(aktifUyeler.map((u) => u.id))
  const [kaptanSifirla, setKaptanSifirla] = useState(true)
  const SIRA: BirimId[] = ['genel', 'kompozit', 'mekanik', 'elektronik', 'sosyal']
  const ayrilan = aktifUyeler.filter((u) => !devam.includes(u.id))
  const bitir = () => {
    if (yeniId === z.id) return s.tost('Yeni sezon şu anki sezonla aynı olamaz')
    const bugun = bugunStr()
    const yoklamaSay = Object.keys(veri.yoklama).length
    const ort = yoklamaSay && aktifUyeler.length ? Math.round((Object.values(veri.yoklama).reduce((t, l) => t + l.length, 0) / (yoklamaSay * aktifUyeler.length)) * 100) : 0
    const ozet = [
      { ad: 'Rapor', deger: String(veri.raporlar.length) },
      { ad: 'Görev', deger: `${veri.gorevler.filter((g) => gorevBittiMi(veri, g)).length} / ${veri.gorevler.length} bitti` },
      { ad: 'Çalışma', deger: `${yoklamaSay} gün, ortalama katılım %${ort}` },
      { ad: 'Test', deger: String(veri.testler.length) },
    ]
    const KROL = { ana: 'kaptan', kaptan: 'birimKaptani', uye: 'uye' } as const
    const kadro: KadroKisi[] = aktifUyeler.map((u) => ({ id: `k-${u.id}`, ad: u.ad, birim: u.birim, rol: KROL[u.rol as keyof typeof KROL] ?? 'uye', uye: u.id }))
    const ben = s.ben!
    const simdi = new Date()
    const baslangic = `${bugun}T${String(simdi.getHours()).padStart(2, '0')}:${String(simdi.getMinutes()).padStart(2, '0')}`
    s.guncelle((v) => ({
      ...v,
      sezonlar: [
        ...(arsivdeki ? [] : [{ id: yeniId, ad: yeniAd, aktif: true, baslangic, kaptan: ben.ad, uyeSayisi: devam.length }]),
        ...v.sezonlar.map((x) => (x.id === yeniId ? { ...x, aktif: true, baslangic, uyeSayisi: devam.length } : x.id === z.id ? { ...x, aktif: false, kadro: [...(x.kadro ?? []), ...kadro.filter((k) => !(x.kadro ?? []).some((o) => o.uye === k.uye))], uyeSayisi: aktifUyeler.length, ozet, sonuc: !x.sonuc || x.sonuc === 'Sezon devam ediyor' ? 'Sezon tamamlandı' : x.sonuc } : x)),
      ],
      uyeler: v.uyeler.map((u) => {
        const kazanilanSezon = aktifSezonRozetleri(v, u)
        const sezonRozetler = kazanilanSezon.length ? { ...(u.sezonRozetler ?? {}), [z.ad]: kazanilanSezon } : u.sezonRozetler
        if (u.ayrildi === z.id) return { ...u, sezonRozetler, rozetOzet: undefined }   // bu sezon içinde ayrılanın rozetleri de arşive geçer
        if (mezunMu(u) || u.ayrildi) return u
        const birimKaptani = u.rol === 'kaptan'
        const gecmis = birimKaptani || u.rol === 'ana' ? [...(u.gecmis ?? []), { sezon: z.ad, birim: u.birim === 'genel' ? 'Genel' : birim(u.birim).kisa, rol: u.rol === 'ana' ? 'Takım Kaptanı' : 'Birim Kaptanı' }] : u.gecmis
        if (!devam.includes(u.id)) return { ...u, gecmis, sezonRozetler, rozetOzet: undefined, donduruldu: true, ayrildi: z.id, durum: 'off' as const }
        return { ...u, gecmis, sezonRozetler, rozetOzet: undefined, ...(kaptanSifirla && birimKaptani && u.id !== ben.id ? { rol: 'uye' as const } : {}) }
      }),
      raporlar: [], gorevler: [], testler: [], duyurular: [], yoklama: {}, yoklamaDetay: {}, ...(v.yanitlar ? { yanitlar: [] } : {}),
      etkinlikler: v.etkinlikler.filter((e) => e.tarih >= bugun),
      ttr: ttrBos(),
    }))
    s.kaydet('sezon', `${z.ad} sezonunu kapattı, ${yeniAd} sezonunu başlattı`, `${devam.length} kişi devam ediyor, ${ayrilan.length} kişi ayrıldı`)
    s.tost(`${yeniAd} sezonu başladı. ${z.ad} arşivde.`)
    kapat(); s.katmanAc(null); s.git({ sayfa: 'bugun' })
  }
  return (
    <Pencere kapat={kapat} genislik={adim === 3 ? 640 : 480}>
      <div className="etk" style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>ADIM {adim} / 4</div>
      {adim === 1 && <>
        <h2>{z.ad} sezonunu arşivle?</h2>
        <ul className="sk-liste">
          <li>Raporlar, görevler, yoklamalar, test kayıtları ve galeri <b>{z.ad}</b> arşivine geçer ve salt okunur olur.</li>
          <li>Dosya Arşivi'ndeki {z.ad} klasörü korunur.</li>
          <li>Rozetler sıfırlanır. {z.ad} rozetleri kişi kartlarında bu sezonun altında kalır.</li>
          <li>Sonraki adımda kimlerin {yeniAd} sezonunda devam ettiğini seçeceksin.</li>
          <li>Bu işlem <b>geri alınamaz</b>.</li>
        </ul>
        <label className="sk-onay"><input type="checkbox" checked={anladim} onChange={(e) => setAnladim(e.target.checked)} /> Sezonun arşive geçeceğini ve bunun geri alınamayacağını anladım</label>
        <div className="sk-alt"><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn kirmizi" disabled={!anladim} onClick={() => setAdim(2)}>Devam et</button></div>
      </>}
      {adim === 2 && <>
        <h2>Yeni aktif sezon</h2>
        <div className="form-satir" style={{ marginTop: 8 }}><label>Hangi sezona geçilecek?</label>
          <Secici<number> genislik="100%" deger={y} degis={setY} secenekler={Array.from({ length: 8 }, (_, i) => sezonBasYil(z.id) + 2 - i).filter((x) => x !== sezonBasYil(z.id)).map((x) => ({ id: x, ad: sezonKimlik(x).ad, alt: veri.sezonlar.some((o) => o.id === sezonKimlik(x).id) ? 'arşivde var, yeniden açılır' : x > sezonBasYil(z.id) ? 'yeni' : 'yeni (geçmiş yıl)' }))} /></div>
        <div className="etk" style={{ margin: '6px 0 12px' }}>{arsivdeki ? `${yeniAd} arşivden yeniden aktif olur; kadrosu, galerisi ve bilgileri korunur.` : 'Yeni sezon boş başlar.'} Yoklama, görev ve raporlar sıfırdan başlar. Birimler, çalışma alanları, roller, kanallar ve takım kuralları aynen taşınır. Araç ve yarışma takvimini sonra Sezon ayarları'ndan girersin.</div>
        <label className="sk-onay"><input type="checkbox" checked={kaptanSifirla} onChange={(e) => setKaptanSifirla(e.target.checked)} /> Birim kaptanlıklarını sıfırla (yeni kaptanları sonra atarsın). Eski kaptanlar "{z.ad} Kaptanı" rozetini korur.</label>
        <div className="sk-alt"><button className="btn ince" onClick={() => setAdim(1)}>Geri</button><button className="btn" onClick={() => setAdim(3)}>Devam et</button></div>
      </>}
      {adim === 3 && <>
        <h2>Kimler devam ediyor?</h2>
        <div className="etk" style={{ margin: '6px 0 10px' }}>Herkes işaretli geliyor. Ayrılanların işaretini kaldır. Ayrılanlar {z.ad} arşivinde ve kadrosunda kalır, yeni sezonu göremez.</div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}><button className="btn ince kucuk" onClick={() => setDevam(aktifUyeler.map((u) => u.id))}>Hepsi devam</button><span className="etk" style={{ marginLeft: 'auto', alignSelf: 'center' }}>{devam.length} devam · {ayrilan.length} ayrılıyor</span></div>
        <div className="sk-kisiler">
          {SIRA.map((bi) => { const l = aktifUyeler.filter((u) => u.birim === bi); if (!l.length) return null; return (
            <div key={bi}>
              <div className="yk-grup"><i style={{ background: birim(bi).renk }} />{birim(bi).kisa} <span className="etk">· {l.filter((u) => devam.includes(u.id)).length}/{l.length}</span></div>
              {l.map((u) => (
                <label key={u.id} className={`sk-kisi ${devam.includes(u.id) ? '' : 'ayrildi'}`}>
                  <input type="checkbox" checked={devam.includes(u.id)} disabled={u.id === s.ben!.id} onChange={(e) => setDevam(e.target.checked ? [...devam, u.id] : devam.filter((x) => x !== u.id))} />
                  <Av u={u} s={24} /><span style={{ flex: 1 }}>{u.ad}</span><span className="etk">{rolAdi(u)}</span>
                </label>
              ))}
            </div>
          ) })}
        </div>
        <div className="sk-alt"><button className="btn ince" onClick={() => setAdim(2)}>Geri</button><button className="btn" onClick={() => setAdim(4)}>Devam et</button></div>
      </>}
      {adim === 4 && <>
        <h2>Özet</h2>
        <div className="sk-ozet">
          <div><span className="etk">Arşive geçen</span><b>{z.ad}</b></div>
          <div><span className="etk">Yeni sezon</span><b>{yeniAd}</b></div>
          <div><span className="etk">Devam eden</span><b>{devam.length} kişi</b></div>
          <div><span className="etk">Ayrılan</span><b>{ayrilan.length} kişi</b></div>
        </div>
        {ayrilan.length > 0 && <div className="etk" style={{ fontSize: 12.5, marginBottom: 8 }}>Ayrılanlar: {ayrilan.map((u) => u.ad).join(', ')}</div>}
        <div className="etk" style={{ fontSize: 12.5 }}>Sonra: yeni katılacaklar için Sezon ayarları &gt; Üyeler ve davetler'den davet kodu oluştur.{kaptanSifirla ? ' Birim kaptanlarını Roller\'den ata.' : ''}</div>
        <div className="sk-alt"><button className="btn ince" onClick={() => setAdim(3)}>Geri</button><button className="btn kirmizi" onClick={bitir}><I n="power" s={14} /> {yeniAd} sezonunu başlat</button></div>
      </>}
    </Pencere>
  )
}

export function SezonSekme() {
  const s = useS()
  const { veri } = s
  const [onay, setOnay] = useState(false)
  const [yeni, setYeni] = useState(false)
  const [duzelt, setDuzelt] = useState(false)
  const [sil, setSil] = useState<Sezon | null>(null)
  const aktif = aktifSezon(veri)
  const liste = [...veri.sezonlar].sort((a, b) => Number(b.aktif) - Number(a.aktif) || b.id.localeCompare(a.id))
  return (
    <div style={{ maxWidth: 820 }}>
      <div className="blok">
        <h3>Aktif sezon: {aktif.ad}</h3>
        <div className="satir"><span className="etk" style={{ width: 100 }}>Kaptan</span>{aktif.kaptan || '—'}</div>
        <div className="satir"><span className="etk" style={{ width: 100 }}>Üye</span>{veri.uyeler.filter((u) => !u.ayrildi && !mezunMu(u)).length}</div>
        <div className="satir"><span className="etk" style={{ width: 100 }}>Araç</span>{aktif.arac || '—'}</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button className="btn ince" onClick={() => setDuzelt(true)}><I n="pencil" s={14} /> Sezon yılını düzelt</button>
          <button className="btn kirmizi" onClick={() => setOnay(true)}><I n="archive" s={14} /> Sezonu arşivle, yeni sezona geç</button>
        </div>
        <div className="etk" style={{ fontSize: 12.5, marginTop: 8 }}>Arşivlenen sezonun raporları, görevleri ve yoklamaları salt okunur olur. Geçeceğin sezonu kendin seçersin.</div>
      </div>
      <div className="blok" style={{ marginTop: 12 }}>
        <h3>Tüm sezonlar <button className="btn ince kucuk" style={{ marginLeft: 'auto' }} onClick={() => setYeni(true)}><I n="plus" s={13} /> Geçmiş sezon ekle</button></h3>
        {liste.map((z) => (
          <div key={z.id} className="satir">
            <b style={{ width: 80 }}>{z.ad}</b>
            <span className="etk" style={{ flex: 1, minWidth: 0 }}>{[z.kaptan && z.kaptan !== '—' && z.kaptan, z.arac && z.arac !== '—' && z.arac, (z.kadro?.length ?? 0) > 0 && `${z.kadro!.length} kişilik kadro`].filter(Boolean).join(' · ') || 'Bilgi yok'}</span>
            {z.id === aktif.id ? <Rozet c="#2E9E5B">Aktif</Rozet> : <Rozet c="#8E8E93">Arşivde</Rozet>}
            <button className="ikon-btn" title="Aç" onClick={() => { s.katmanAc(null); s.sezonSec(z.id) }}><I n="arrow-right" s={14} /></button>
            {z.id !== aktif.id && <button className="ikon-btn" title="Sezonu sil" onClick={() => setSil(z)}><I n="trash" s={14} /></button>}
          </div>
        ))}
        <div className="etk" style={{ fontSize: 12.5, marginTop: 8 }}>Geçmiş sezonun kadrosunu, galerisini ve bilgilerini sezonu açıp oradan eklersin. Eklenen geçmiş sezon doğrudan arşivde durur.</div>
      </div>
      {onay && <SezonKapat kapat={() => setOnay(false)} />}
      {yeni && <SezonFormu kapat={() => setYeni(false)} />}
      {duzelt && <SezonYilDuzelt kapat={() => setDuzelt(false)} />}
      {sil && <SezonSil z={sil} kapat={() => setSil(null)} />}
    </div>
  )
}

// Aktif sezonun yılı yanlış girildiyse düzeltilir: kimlik ve ad değişir, sezona bağlı kayıtlar (galeri, dosyalar, ayrılanlar) yeni kimliğe taşınır
function SezonYilDuzelt({ kapat }: { kapat: () => void }) {
  const s = useS()
  const z = aktifSezon(s.veri)
  const [y, setY] = useState(sezonBasYil(z.id))
  const k = sezonKimlik(y)
  const dolu = k.id !== z.id && s.veri.sezonlar.some((x) => x.id === k.id)
  const kaydet = () => {
    if (k.id === z.id) return kapat()
    if (dolu) return
    const tas = (id?: string) => (id === z.id ? k.id : id)
    s.guncelle((v) => ({
      ...v,
      sezonlar: v.sezonlar.some((x) => x.id === z.id) ? v.sezonlar.map((x) => (x.id === z.id ? { ...x, id: k.id, ad: k.ad } : x)) : [...v.sezonlar, { ...z, id: k.id, ad: k.ad }],
      galeri: v.galeri.map((g) => (g.sezon === z.id ? { ...g, sezon: k.id } : g)),
      dosyalar: v.dosyalar.map((f) => (f.sezon === z.id ? { ...f, sezon: k.id } : f)),
      uyeler: v.uyeler.map((u) => (u.ayrildi === z.id ? { ...u, ayrildi: tas(u.ayrildi) } : u)),
    }))
    s.kaydet('sezon', 'Aktif sezonun yılını düzeltti', `${z.ad} → ${k.ad}`); s.tost(`Aktif sezon artık ${k.ad}`); kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={420}>
      <h2>Sezon yılını düzelt</h2>
      <div className="etk" style={{ margin: '4px 0 12px' }}>Kurulumda yanlış sezon seçildiyse buradan düzelt. Veriler silinmez, sadece sezonun adı değişir.</div>
      <div className="form-satir"><label>Mevcut sezon</label><Secici<number> genislik="100%" deger={y} degis={setY} secenekler={Array.from({ length: 8 }, (_, i) => sezonYili() + 1 - i).map((x) => ({ id: x, ad: sezonKimlik(x).ad }))} />
        {dolu && <div className="etk" style={{ color: '#D93838', marginTop: 4 }}>{k.ad} arşivde zaten var. Önce onu sil ya da başka yıl seç.</div>}</div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" disabled={dolu} onClick={kaydet}><I n="check" s={14} /> Kaydet</button></div>
    </Pencere>
  )
}

// Arşivdeki bir sezonu tamamen siler (sezon kaydı ve galerisi). Dosya Arşivi'nde o sezona ait dosya varsa önce onlar kaldırılmalı.
function SezonSil({ z, kapat }: { z: Sezon; kapat: () => void }) {
  const s = useS()
  const [onay, setOnay] = useState(false)
  const dosya = s.veri.dosyalar.filter((f) => f.sezon === z.id).length
  const foto = s.veri.galeri.filter((g) => g.sezon === z.id).length
  const sil = () => {
    s.guncelle((v) => ({ ...v, sezonlar: v.sezonlar.filter((x) => x.id !== z.id), galeri: v.galeri.filter((g) => g.sezon !== z.id) }))
    s.kaydet('sezon', `${z.ad} sezonunu sildi`, [z.kadro?.length && `${z.kadro.length} kişilik kadro`, foto && `${foto} fotoğraf`].filter(Boolean).join(' · ') || undefined)
    s.tost(`${z.ad} sezonu silindi`); kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={440}>
      <h2>{z.ad} sezonunu sil</h2>
      {dosya > 0 ? <>
        <div className="etk" style={{ margin: '6px 0 14px' }}>Dosya Arşivi'nde bu sezona ait {dosya} dosya var. Sezonu silmeden önce onları sil ya da başka sezona taşı.</div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn" onClick={kapat}>Tamam</button></div>
      </> : <>
        <div className="etk" style={{ margin: '6px 0 12px' }}>Sezonun bilgileri, kadrosu{foto ? ` ve ${foto} galeri fotoğrafı` : ''} kalıcı olarak silinir. Bu işlem geri alınamaz.</div>
        <label className="sk-onay"><input type="checkbox" checked={onay} onChange={(e) => setOnay(e.target.checked)} /> {z.ad} sezonunun kalıcı olarak silineceğini anladım</label>
        <div className="sk-alt"><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn kirmizi" disabled={!onay} onClick={sil}><I n="trash" s={14} /> Sil</button></div>
      </>}
    </Pencere>
  )
}
