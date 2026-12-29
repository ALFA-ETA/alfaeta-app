// Rozet sistemi: takımdaki gerçek çalışmadan hesaplanır, ayrıca kaydedilmez.
// Kıdem dışındaki bütün rozetler sezonluktur (Enes, 29.12.2026): yeni sezonda sayaç sıfırlanır, sezon kapanırken
// kazanılanlar kişinin sezonRozetler alanına yazılır ve kartında o sezonun altında görünür.
// Kademeli rozetler bronz → gümüş → altın → elmas (sezon rozetinde 5. kademe efsane); tek seferlik rozetlerin tek kademesi var.
// Görseller public/rozetler/ (kademeli: <id>-1..4.webp, tek: <id>.webp).
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { aktifSezon, gorevBitisTarihi, gorevBittiMi, mezunMu, sezonBasYil, type DemoVeri, type Uye } from './data/demo'
import { useS } from './store'
import { kidem, Pencere } from './ui'
import { sesRozet } from './ses'

export const KADEME = ['Bronz', 'Gümüş', 'Altın', 'Elmas', 'Efsane'] as const

interface Tanim { id: string; ad: string; olcu: string; esik: number[]; hesap: (v: DemoVeri, u: Uye) => number }

/** Üyenin takımda olduğu sezon sayısı: arşivdeki sezon kadroları (hesaba bağlı kayıtlar) + aktif sezon.
 *  Kaptan geçmiş sezonlara eski üyeleri ekledikçe mevcut üyelerin önceki sezonları da sayılır. */
const sezonSayisi = (v: DemoVeri, u: Uye) => {
  const arsiv = v.sezonlar.filter((z) => !z.aktif && (z.kadro?.some((k) => k.uye === u.id) || u.gecmis?.some((g) => g.sezon === z.ad || g.sezon === z.id))).length
  return Math.max(kidem(u), arsiv + (u.ayrildi || mezunMu(u) ? 0 : 1))
}

/** Kayıt bu sezona mı ait. Sezon uygulamada başlatılmadıysa (başlangıcı yoksa) her kayıt sayılır. */
const buSezon = (v: DemoVeri, zaman?: string) => {
  const bas = aktifSezon(v).baslangic
  return !bas || (!!zaman && zaman >= bas.slice(0, zaman.length))
}

const raporSayisi = (v: DemoVeri, u: Uye) => {
  const raporIdler = new Set(v.raporlar.filter((r) => r.uye === u.id && buSezon(v, r.tarih)).map((r) => r.id))
  for (const d of v.dosyalar) {
    if (d.rapor && d.yukleyen === u.id && buSezon(v, d.tarih)) raporIdler.add(d.rapor)
  }
  return raporIdler.size
}

export const ROZETLER: Tanim[] = [
  { id: 'gorev', ad: 'Anahtar Teslim', olcu: 'biten görev', esik: [3, 10, 25, 50], hesap: (v, u) => v.gorevler.filter((g) => g.atanan === u.id && gorevBittiMi(v, g) && buSezon(v, gorevBitisTarihi(v, g))).length },
  { id: 'rapor', ad: 'Kayıt Defteri', olcu: 'yazılan rapor', esik: [3, 10, 25, 50], hesap: raporSayisi },
  { id: 'katilim', ad: 'Tam Vaktinde', olcu: 'katıldığı çalışma', esik: [5, 15, 40, 80], hesap: (v, u) => Object.entries(v.yoklama).filter(([id, l]) => l.includes(u.id) && buSezon(v, v.etkinlikler.find((e) => e.id === id)?.tarih)).length },
  { id: 'test', ad: 'Test Pilotu', olcu: 'katıldığı test ve arıza kaydı', esik: [2, 5, 12, 25], hesap: (v, u) => v.testler.filter((t) => t.yapanlar.includes(u.id) && buSezon(v, t.tarih)).length },
  { id: 'envanter', ad: 'Alet Çantası', olcu: 'malzeme listesinde yaptığı işlem', esik: [5, 20, 50, 100], hesap: (v, u) => (v.malzemeler ?? []).reduce((n, m) => n + m.gecmis.filter((h) => h.kisi === u.id && buSezon(v, h.zaman)).length, 0) },
  { id: 'kidem', ad: 'Direksiyon Başında', olcu: 'sezon', esik: [1, 2, 3, 4, 5], hesap: sezonSayisi },
  { id: 'ilk-rapor', ad: 'İlk Tur', olcu: 'ilk raporunu yazdı', esik: [1], hesap: (v, u) => Math.min(1, raporSayisi(v, u)) },
  { id: 'sohbet', ad: 'Telsiz Açık', olcu: 'kanallara yazdığı mesaj', esik: [100], hesap: (v, u) => v.mesajlar.filter((m) => m.yazar === u.id && buSezon(v, m.zaman)).length },
  { id: 'gece', ad: 'Gece Vardiyası', olcu: 'gece 00.00 ile 05.00 arası yazdığı mesaj', esik: [5], hesap: (v, u) => v.mesajlar.filter((m) => m.yazar === u.id && Number(m.zaman.slice(11, 13)) < 5 && m.zaman.length > 12 && buSezon(v, m.zaman)).length },
  {
    id: 'ttr', ad: 'Teknik Kalem', olcu: 'sorumlu olduğu TTR bölümünü bitirdi', esik: [1],
    hesap: (v, u) => Number((v.ttr ?? []).some((b) => b.durum === 'bitti' && b.sorumlu.includes(u.id))),
  },
]

export interface RozetDurum { t: Tanim; deger: number; kademe: number; sonraki?: number; /** Doluysa geçmiş sezonun rozeti */ sezon?: string }

/** Üyenin kendi cihazından yazdığı sayaçlar; başka sezona aitse sayılmaz */
export const rozetOzeti = (v: DemoVeri, u: Uye): Record<string, number> => {
  const z = aktifSezon(v), o = u.rozetOzet
  return o && (o.sezon === undefined ? !z.baslangic : o.sezon === sezonBasYil(z.id)) ? o : {}
}

/** "gorev:3" ya da "ilk-rapor" biçimindeki arşiv kaydından rozetin kademesi, yoksa 0 */
const arsivKademe = (u: Uye, sezonAd: string, id: string) =>
  Math.max(0, ...(u.sezonRozetler?.[sezonAd] ?? []).map((x) => x.split(':')).filter(([ad]) => ad === id).map(([, k]) => Number(k ?? 1)))

/** Aktif sezonda kazanılan rozetler, arşiv biçiminde (sezon kapanırken kaydedilir) */
export const aktifSezonRozetleri = (v: DemoVeri, u: Uye): string[] =>
  rozetDurumu(v, u).filter((r) => r.kademe > 0 && r.t.id !== 'kidem').map((r) => (r.t.esik.length > 1 ? `${r.t.id}:${r.kademe}` : r.t.id))

/** Kişinin kendi cihazında hesaplayıp profiline yazdığı özet sayaçlar (diğer birimlerin göremediği rapor/görev rozetleri için) */
export function kendiRozetOzeti(v: DemoVeri, u: Uye): Record<string, number> {
  const o: Record<string, number> = {}
  for (const t of ROZETLER) {
    if (t.id === 'kidem') continue
    const n = t.hesap(v, u)
    if (n > 0) o[t.id] = n
  }
  return o
}

/** Bir üyenin bu sezonki bütün rozetleri; kademe 0 = henüz kazanılmadı */
export function rozetDurumu(v: DemoVeri, u: Uye): RozetDurum[] {
  const ozet = rozetOzeti(v, u), aktifAd = aktifSezon(v).ad
  return ROZETLER.map((t) => {
    const deger = t.id === 'kidem' ? t.hesap(v, u) : Math.max(t.hesap(v, u), ozet[t.id] ?? 0)
    // Arşivden yeniden açılan sezonda önceden kazanılan kademe korunur
    const kademe = Math.max(t.esik.filter((e) => deger >= e).length, arsivKademe(u, aktifAd, t.id))
    return { t, deger, kademe, sonraki: t.esik[kademe] }
  })
}
export const kazanilan = (v: DemoVeri, u: Uye) => rozetDurumu(v, u).filter((r) => r.kademe > 0).sort((a, b) => b.kademe - a.kademe)

/** Geçmiş sezonlarda kazanılan rozetler (en yeni sezon en üstte) */
function gecmisRozetler(v: DemoVeri, u: Uye): { sezon: string; rozetler: RozetDurum[] }[] {
  const aktifAd = aktifSezon(v).ad
  return Object.keys(u.sezonRozetler ?? {}).filter((ad) => ad !== aktifAd).sort((a, b) => b.localeCompare(a)).map((sezon) => ({
    sezon,
    rozetler: ROZETLER.map((t) => ({ t, deger: 0, kademe: arsivKademe(u, sezon, t.id), sezon })).filter((r) => r.kademe > 0),
  })).filter((g) => g.rozetler.length > 0)
}

const resim = (r: RozetDurum) => `/rozetler/${r.t.esik.length > 1 ? `${r.t.id}-${Math.max(1, r.kademe)}` : r.t.id}.webp`
const kademeAdi = (r: RozetDurum) => (r.t.esik.length > 1 && r.kademe ? KADEME[r.kademe - 1] : '')
const ROZET_ACIKLAMA: Record<string, string> = {
  'ilk-rapor': 'İlk raporunu paylaştı.', sohbet: '100 mesaj gönderdi.', gece: 'Gece 5 mesaj gönderdi.',
  ttr: 'Sorumlu olduğu TTR bölümünü tamamladı.',
}
const ROZET_KATEGORI: Record<string, string> = {
  gorev: 'Görevler', rapor: 'Raporlar', katilim: 'Takım çalışmaları', test: 'Testler',
  envanter: 'Malzeme', kidem: 'Takım kıdemi', 'ilk-rapor': 'İlkler', sohbet: 'Takım kanalları',
  gece: 'Takım kanalları', ttr: 'TTR',
}
const aciklama = (r: RozetDurum) => (r.t.esik.length > 1 ? [kademeAdi(r), r.sezon ? `en az ${r.t.esik[r.kademe - 1]} ${r.t.olcu}` : `${r.deger} ${r.t.olcu}`].filter(Boolean).join(' · ') : ROZET_ACIKLAMA[r.t.id])
/** Kazanılan rozetlerin küçük resimleri (profil kartı, açılır kart) */
export function RozetSerit({ v, u, en = 8, s = 30, liste }: { v: DemoVeri; u: Uye; en?: number; s?: number; liste?: RozetDurum[] }) {
  const l = liste ?? kazanilan(v, u)
  const [acik, setAcik] = useState(false)
  const [secili, setSecili] = useState<RozetDurum | undefined>()
  const [ipucu, setIpucu] = useState<{ id: string; stil: CSSProperties }>()
  if (!l.length) return null
  // Kart taşan içeriği kestiği için ipucu ekrana göre konumlanır ve kenarlardan taşmaz
  const ipucuAc = (id: string, el: HTMLElement) => {
    const k = el.getBoundingClientRect(), gen = 220
    const ust = k.top > 190
    setIpucu({ id, stil: { width: gen, left: Math.max(8, Math.min(k.left + k.width / 2 - gen / 2, innerWidth - gen - 8)), ...(ust ? { bottom: innerHeight - k.top + 8 } : { top: k.bottom + 8 }) } })
  }
  return (
    <>
      <div className="rozet-serit">
      {l.slice(0, en).map((r) => {
        return (
          <span key={r.t.id} className="rozet-ipucu" onMouseEnter={(e) => ipucuAc(r.t.id, e.currentTarget)} onMouseLeave={() => setIpucu(undefined)} onFocus={(e) => ipucuAc(r.t.id, e.currentTarget)} onBlur={() => setIpucu(undefined)}>
            <button className="rozet-tikla" onClick={() => { setIpucu(undefined); setSecili(r); setAcik(true) }} aria-label={`${r.t.ad} rozet ayrıntıları`}><img src={resim(r)} alt={r.t.ad} style={{ width: s, height: s }} /></button>
            {ipucu?.id === r.t.id && <span className="rozet-ipucu-kutu" role="tooltip" style={ipucu.stil}>
              <img src={resim(r)} alt="" />
              <b>{r.t.ad}</b>
              <span className="rozet-ipucu-aciklama">{aciklama(r)}</span>
              {r.sezon && <span className="rozet-ipucu-sezon">{r.sezon} sezonu</span>}
              {r.t.esik.length > 1 && r.sonraki && <span className="rozet-ipucu-aciklama">Sonraki kademe: {r.sonraki} {r.t.olcu}</span>}
            </span>}
          </span>
        )
      })}
      {l.length > en && <span className="etk" style={{ fontSize: 12 }}>+{l.length - en}</span>}
      </div>
      {acik && <RozetTakip v={v} u={u} ilk={secili} kapat={() => setAcik(false)} />}
    </>
  )
}

function RozetTakip({ v, u, ilk, kapat }: { v: DemoVeri; u: Uye; ilk?: RozetDurum; kapat: () => void }) {
  const benim = useS().ben?.id === u.id
  const liste = rozetDurumu(v, u)
  const kazanilanlar = liste.filter((r) => r.kademe > 0)
  const gecmis = gecmisRozetler(v, u)
  const kilitli = liste.filter((r) => r.kademe === 0)
  const [sec, setSec] = useState<{ id: string; sezon?: string }>({ id: ilk?.t.id ?? kazanilanlar[0]?.t.id ?? liste[0].t.id, sezon: ilk?.sezon })
  const secili = [...liste, ...gecmis.flatMap((g) => g.rozetler)].find((r) => r.t.id === sec.id && r.sezon === sec.sezon) ?? liste[0]
  const kare = (r: RozetDurum) => <button key={r.t.id} className={`rozet-kare ${r.kademe ? '' : 'kilitli'} ${r.t.id === secili.t.id && r.sezon === secili.sezon ? 'secili' : ''}`} title={r.t.ad} aria-label={r.t.ad} onClick={() => setSec({ id: r.t.id, sezon: r.sezon })}><img src={resim(r)} alt="" /></button>
  const once = secili.t.esik[secili.kademe - 1] ?? 0
  const hedef = secili.sonraki
  const oran = hedef ? Math.min(1, Math.max(0, (secili.deger - once) / (hedef - once))) : 1
  const kalan = hedef ? Math.max(0, hedef - secili.deger) : 0
  const kademeli = secili.t.esik.length > 1
  const kademeGorsel = (i: number) => `/rozetler/${secili.t.id}-${i + 1}.webp`
  return (
    <Pencere kapat={kapat} genislik={900} style={{ width: 'min(900px, calc(100vw - 48px))', height: 'min(640px, calc(100vh - 48px))', minHeight: 460, padding: 0, display: 'grid', gridTemplateColumns: 'minmax(280px, .78fr) minmax(0, 1.22fr)', overflow: 'hidden' }}>
      <aside className="rozet-sol">
        <header className="rozet-sol-bas">
          <h2>{benim ? 'Rozetlerin' : `${u.ad.split(' ')[0]} · Rozetler`}</h2>
          <span>{kazanilanlar.length} / {ROZETLER.length} bu sezon kazanıldı</span>
        </header>
        <div className="rozet-sol-icerik">
          <h3>Bu sezon</h3>
          <div className="rozet-kareler">
            {kazanilanlar.map(kare)}
            {kazanilanlar.length === 0 && <span className="etk">Bu sezon henüz rozet yok.</span>}
          </div>
          <h3 className="rozet-kilit-bas">Henüz kazanılmayan</h3>
          <div className="rozet-kareler">
            {kilitli.map(kare)}
          </div>
          {gecmis.map((g) => (
            <div key={g.sezon} style={{ marginTop: 18 }}>
              <h3 style={{ fontSize: 13, color: 'var(--soluk)' }}>{g.sezon} sezonu</h3>
              <div className="rozet-kareler">{g.rozetler.map(kare)}</div>
            </div>
          ))}
        </div>
      </aside>
      <section className="rozet-detay">
        <div className="rozet-detay-ust">
          <img src={resim(secili)} alt="" />
          <div className="rozet-detay-kategori">{ROZET_KATEGORI[secili.t.id]}{secili.t.id === 'kidem' ? '' : ' · Her sezon sıfırlanır'}</div>
          <h2>{secili.t.ad}</h2>
          <div className="etk">{secili.kademe ? ([kademeAdi(secili), secili.sezon && `${secili.sezon} sezonu`].filter(Boolean).join(' · ') || 'Kazanıldı') : 'Henüz kazanılmadı'}</div>
        </div>
        <div className="rozet-detay-icerik">
          <div className="rozet-ilerleme-kutu">
            <h3>{kademeli ? 'İlerleme' : 'Kazanma durumu'}</h3>
            <div className="rozet-ilerleme-satir">
              <img src={kademeli ? kademeGorsel(Math.max(0, secili.kademe - 1)) : resim(secili)} alt="" />
              <div className="rozet-ilerleme-orta">
                <b>{secili.sezon ? 'Geçmiş sezonda kazanıldı' : hedef && kademeli ? `${secili.kademe ? 'Sonraki' : 'İlk'} kademeye kalan: ${kalan} ${secili.t.olcu}` : secili.kademe ? 'Tamamlandı' : 'Henüz kazanılmadı'}</b>
                <div className="rozet-cubuk buyuk"><i style={{ width: `${hedef ? oran * 100 : secili.kademe ? 100 : 0}%` }} /></div>
              </div>
              {hedef && kademeli && secili.kademe > 0 && <img src={kademeGorsel(secili.kademe)} alt="Sonraki rozet" />}
            </div>
            <p>{aciklama(secili)}</p>
            {kademeli && <div className="rozet-kademe-listesi">{secili.t.esik.map((esik, i) => <div key={esik} className={secili.kademe > i ? 'acildi' : ''}><img src={kademeGorsel(i)} alt="" /><b>{KADEME[i]}</b><span>{esik} {secili.t.olcu}</span></div>)}</div>}
          </div>
        </div>
      </section>
    </Pencere>
  )
}

/** Üye kartındaki bölüm: kademeli rozetler + sezona göre gruplanmış tek seferlik rozetler */
export function RozetBolum({ v, u }: { v: DemoVeri; u: Uye }) {
  const [acik, setAcik] = useState(false)
  const tum = kazanilan(v, u)
  const gecmis = gecmisRozetler(v, u)
  const n = tum.length
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
        <span className="etk" style={{ fontWeight: 600 }}>ROZETLER</span>
        <span className="etk" style={{ marginLeft: 6 }}>{n} / {ROZETLER.length}</span>
        <button className="etk rozet-tumu" onClick={() => setAcik(true)}>Tüm rozetler</button>
      </div>
      {n === 0 && !gecmis.length ? (
        <button className="rozet-bos etk" onClick={() => setAcik(true)}>Henüz rozet yok. İlerleyişi gör</button>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {n > 0 && <RozetSerit v={v} u={u} liste={tum} en={10} s={34} />}
          {gecmis.map((g) => (
            <div key={g.sezon} className="rozet-sezon-satir">
              <span className="rozet-sezon-etk">{g.sezon} sezonu</span>
              <RozetSerit v={v} u={u} liste={g.rozetler} en={10} s={30} />
            </div>
          ))}
        </div>
      )}
      {acik && <RozetTakip v={v} u={u} ilk={tum[0]} kapat={() => setAcik(false)} />}
    </div>
  )
}

// ---- Rozet kazanma bildirimi (16.12.2026) ----
// Görülen kademeler yalnızca bu cihazda (localStorage) tutulur; sunucuya kayıt yok.
// İlk açılışta mevcut rozetler sessizce "görüldü" sayılır, sonra yalnızca yeni kazanılan/yükselen kademe kutlanır.
const KADEME_RENK = ['#b0703c', '#c9ced6', '#d9a62e', '#7fd3ff', '#e7dcc4']
const renk = (r: RozetDurum) => (r.t.esik.length > 1 ? KADEME_RENK[r.kademe - 1] : KADEME_RENK[2])
const gorulenAnahtar = (id: string) => `alfaeta-rozet-gorulen-${id}`

/** bekle: tur, Araç Modu ya da başka pencere açıkken kutlama sıraya alınır, kapanınca gösterilir */
export function RozetKutlama({ bekle }: { bekle?: boolean }) {
  const { veri, ben, baglanti } = useS()
  const [sira, setSira] = useState<(RozetDurum & { once: number })[]>([])
  const zaman = useRef<number>(undefined)
  useEffect(() => {
    if (!ben || baglanti !== 'hazir') return
    // Veri art arda gelebilir (online yükleme); kısa bekleyip son hâline bakılır
    const t = setTimeout(() => {
      const anahtar = gorulenAnahtar(ben.id)
      const liste = rozetDurumu(veri, ben)
      let gorulen: Record<string, number> | null = null
      try { gorulen = JSON.parse(localStorage.getItem(anahtar) ?? 'null') } catch { /* bozuk kayıt */ }
      const z = aktifSezon(veri), yil = sezonBasYil(z.id)
      if (gorulen && (gorulen.sezon ?? (z.baslangic ? 0 : yil)) !== yil) gorulen = { kidem: gorulen.kidem ?? 0 }   // yeni sezon: rozetler sıfırdan kutlanır
      const yeni = gorulen ? liste.filter((r) => r.kademe > (gorulen![r.t.id] ?? 0)).map((r) => ({ ...r, once: gorulen![r.t.id] ?? 0 })) : []
      const kayit: Record<string, number> = { ...(gorulen ?? {}), sezon: yil }
      liste.forEach((r) => { kayit[r.t.id] = Math.max(kayit[r.t.id] ?? 0, r.kademe) })
      try { localStorage.setItem(anahtar, JSON.stringify(kayit)) } catch { /* yok */ }
      if (yeni.length) setSira((s) => [...s, ...yeni.filter((r) => !s.some((x) => x.t.id === r.t.id))])
    }, 1500)
    return () => clearTimeout(t)
  }, [veri, ben, baglanti])
  const r = bekle ? undefined : sira[0]
  useEffect(() => {
    if (!r) return
    sesRozet()
    zaman.current = window.setTimeout(() => setSira((s) => s.slice(1)), 4800)
    return () => clearTimeout(zaman.current)
  }, [r])
  if (!r) return null
  const kapat = () => setSira((s) => s.slice(1))
  return (
    <div className="rk-ort" onClick={kapat} role="status" aria-live="polite">
      <div key={r.t.id + r.kademe} className="rk-kart" style={{ '--rk': renk(r) } as CSSProperties}>
        <div className="rk-sahne">
          <span className="rk-halka" />
          <span className="rk-halka iki" />
          {Array.from({ length: 12 }, (_, i) => <i key={i} className="rk-parca" style={{ '--a': `${i * 30 + (i % 2) * 12}deg`, '--d': `${70 + (i % 3) * 16}px` } as CSSProperties} />)}
          <div className="rk-rozet" style={{ maskImage: `url(${resim(r)})`, WebkitMaskImage: `url(${resim(r)})` }}>
            <img src={resim(r)} alt="" />
          </div>
        </div>
        <div className="rk-ust">{r.once > 0 ? 'Rozet yükseldi' : 'Yeni rozet'}</div>
        <b className="rk-ad">{r.t.ad}</b>
        <span className="rk-aciklama">{aciklama(r)}</span>
      </div>
    </div>
  )
}
