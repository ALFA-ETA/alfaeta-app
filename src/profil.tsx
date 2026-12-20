// Üye listesindeki açılır profil kartı, durum seçici ve etkinlik (uygulama) simgeleri
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type RolTanim, type Uye } from './data/demo'
import { useS } from './store'
import { Av, DurumIkon, I } from './ui'
import { rolAdi } from './Shell'
import { Banner, bannerTuru } from './bannerlar'
import { izinVar, rolUyesi, roller, uyeRolleri } from './roller'
import { kazanilan, RozetSerit } from './rozet'

// Algılanan uygulamalar: sadece bu liste (kişi açarsa). Simge = kısaltma + ürün rengi.
export const UYGULAMALAR: [string, string, string][] = [
  ['Fusion 360', 'F', '#F26B1D'], ['SolidWorks', 'SW', '#DA291C'], ['KiCad', 'Ki', '#314CB0'], ['Altium Designer', 'Al', '#A5915F'],
  ['EasyEDA', 'EE', '#1765F5'], ['STM32CubeIDE', 'ST', '#03234B'], ['Arduino IDE', 'Ar', '#00979D'], ['VS Code', 'VS', '#007ACC'],
  ['MATLAB', 'M', '#E16737'], ['LTspice', 'LT', '#1A4B8C'], ['Ansys', 'An', '#C99A00'], ['Excel', 'X', '#1D6F42'], ['Word', 'W', '#2B579A'],
  ['Photoshop', 'Ps', '#31A8FF'], ['Illustrator', 'Ai', '#FF9A00'], ['Premiere Pro', 'Pr', '#9999FF'], ['After Effects', 'Ae', '#9999FF'],
  ['Lightroom', 'Lr', '#31A8FF'], ['InDesign', 'Id', '#FF3366'], ['DaVinci Resolve', 'DR', '#E64B3C'], ['Canva', 'C', '#00C4CC'], ['CapCut', 'CC', '#111111'],
]
// Gerçek program ikonları: Mac uygulamasında programın kendi ikonu bilgisayardan okunur (bir kez, sonra hatırlanır).
// Program kurulu değilse ya da tarayıcıdaysa kısaltmalı renkli kutu kalır. Logolar uygulamaya gömülmez.
const MAC_ADI: Record<string, string> = { 'Fusion 360': 'fusion', 'VS Code': 'visual studio code', Excel: 'microsoft excel', Word: 'microsoft word', 'Arduino IDE': 'arduino', 'Altium Designer': 'altium' }
const ikonlar = new Map<string, Promise<string | null>>()
function gercekIkon(ad: string): Promise<string | null> {
  if (!('__TAURI_INTERNALS__' in window)) return Promise.resolve(null)
  let p = ikonlar.get(ad)
  if (!p) {
    const anahtar = `alfaeta-ikon:${ad}`
    let kayitli: string | null = null
    try { kayitli = localStorage.getItem(anahtar) } catch { /* yok */ }
    p = kayitli ? Promise.resolve(kayitli) : import('@tauri-apps/api/core')
      .then(({ invoke }) => invoke<number[]>('uygulama_ikonu', { arama: MAC_ADI[ad] ?? ad.toLowerCase() }))
      .then((b) => { const url = b.length ? `data:image/png;base64,${btoa(String.fromCharCode(...b))}` : ''; if (url) try { localStorage.setItem(anahtar, url) } catch { /* yer yok */ } return url || null })
      .catch(() => null)
    ikonlar.set(ad, p)
  }
  return p
}
export function UygulamaIkon({ ad, s = 40 }: { ad: string; s?: number }) {
  const u = UYGULAMALAR.find((x) => x[0] === ad) ?? [ad, ad.slice(0, 2), '#6B7280']
  const [resim, setResim] = useState<string | null>(null)
  useEffect(() => { let ok = true; gercekIkon(ad).then((r) => ok && setResim(r)); return () => { ok = false } }, [ad])
  if (resim) return <img src={resim} alt={ad} className="uyg-ikon gercek" style={{ width: s, height: s }} />
  return <span className="uyg-ikon" style={{ width: s, height: s, background: u[2], fontSize: s * (u[1].length > 1 ? 0.36 : 0.46), borderRadius: s * 0.24 }}>{u[1]}</span>
}
export const sureYaz = (dk: number) => `${Math.floor(dk / 60) ? `${Math.floor(dk / 60)}:` : ''}${String(dk % 60).padStart(Math.floor(dk / 60) ? 2 : 1, '0')}:${String((dk * 37) % 60).padStart(2, '0')}`

/** Kişinin kendi etkinlik ayarlarına göre görünen uygulama/proje */
export const etkinlikFiltre = (u: Uye, benId: string | undefined, ayar: { uygulamaDurumu: boolean; projeGoster: boolean }): Uye =>
  u.id !== benId ? u : !ayar.uygulamaDurumu ? { ...u, uygulama: undefined, proje: undefined } : ayar.projeGoster ? u : { ...u, proje: undefined }

/** Üyenin rollerini renkli rozetler olarak gösterir; yetkili kaptan + ile rol ekleyip × ile çıkarabilir. */
export function RolCubugu({ u, acikDegis, stil }: { u: Uye; acikDegis?: () => void; stil?: React.CSSProperties }) {
  const s = useS()
  const [acik, setAcik] = useState(false)
  const [ara, setAra] = useState('')
  const yetkili = s.ana || izinVar(s.ben, 'uye')
  const rl = uyeRolleri(u)
  const degistir = (r: RolTanim, ekle: boolean) => {
    if (r.alan) {
      s.guncelle((v) => ({
        ...v,
        uyeler: v.uyeler.map((x) => {
          if (x.id !== u.id) return x
          const et = ekle ? [...new Set([...x.etiketler, r.ad])] : x.etiketler.filter((y) => y !== r.ad)
          return { ...x, etiketler: et }
        }),
      }))
    } else if (r.oto) {
      if (r.kilitli || u.rol === 'ana') return
      s.guncelle((v) => ({
        ...v,
        uyeler: v.uyeler.map((x) => {
          if (x.id !== u.id) return x
          if (ekle) {
            const yeniBirim = r.oto!.birim ?? x.birim
            const alanlar = (v.alanlar ?? {})[yeniBirim]
            const et = yeniBirim === x.birim ? x.etiketler : alanlar ? x.etiketler.filter((y) => alanlar.includes(y)) : []
            return { ...x, rol: r.oto!.rol, birim: yeniBirim, etiketler: et }
          }
          return { ...x, rol: 'uye' }
        }),
      }))
    } else {
      s.guncelle((v) => ({
        ...v,
        roller: roller().map((x) => (x.id === r.id ? { ...x, uyeler: ekle ? [...new Set([...(x.uyeler ?? []), u.id])] : (x.uyeler ?? []).filter((y) => y !== u.id) } : x)),
      }))
    }
    s.kaydet('rol', ekle ? `${u.ad} kişisine ${r.ad} rolünü verdi` : `${u.ad} kişisinden ${r.ad} rolünü geri aldı`)
  }
  const kaldirabilir = (r: RolTanim) => {
    if (!yetkili || r.kilitli) return false
    if (!r.oto) return true
    return s.ana && u.rol !== 'ana' && r.oto.rol === 'kaptan'
  }
  const eklenebilir = roller().filter((r) => {
    if (r.kilitli || rolUyesi(r, u)) return false
    if (r.oto && (!s.ana || u.rol === 'ana')) return false
    if (r.alan && u.birim !== 'genel' && r.alan !== u.birim) return false
    return true
  })
  const q = ara.trim().toLocaleLowerCase('tr')
  const filtreli = q ? eklenebilir.filter((r) => r.ad.toLocaleLowerCase('tr').includes(q)) : eklenebilir
  const toggle = () => { setAcik((x) => !x); setAra(''); acikDegis?.() }
  return (
    <div style={stil}>
      <div className="pp-roller" style={stil ? { marginTop: 0 } : undefined}>
        {rl.map((r) => (
          <span key={r.id} className="pp-rol">
            {kaldirabilir(r)
              ? <button type="button" className="pp-rol-x" style={{ background: r.renk }} title="Rolü kaldır" aria-label={`${r.ad} rolünü kaldır`} onClick={() => degistir(r, false)}><I n="x" s={9} w={3} /></button>
              : r.emoji ? <span style={{ fontSize: 12 }}>{r.emoji}</span> : <i style={{ background: r.renk }} />}
            {r.ad}
          </span>
        ))}
        {yetkili && (
          <button type="button" className="pp-rol ekle" title="Rol ekle" aria-label="Rol ekle" onClick={toggle}>
            <I n="plus" s={12} />
          </button>
        )}
      </div>
      {acik && (
        <div className="pp-rol-liste">
          {eklenebilir.length > 6 && (
            <input className="alan" style={{ marginBottom: 6, padding: '5px 8px', fontSize: 12.5 }} placeholder="Rol ara…" value={ara} onChange={(e) => setAra(e.target.value)} autoFocus />
          )}
          {filtreli.map((r) => (
            <button key={r.id} type="button" className="oge" onClick={() => { degistir(r, true); setAcik(false); setAra(''); acikDegis?.() }}>
              {r.emoji ? <span>{r.emoji}</span> : <i style={{ width: 10, height: 10, borderRadius: 10, background: r.renk, flexShrink: 0 }} />}
              <span>{r.ad}</span>
            </button>
          ))}
          {!filtreli.length && <div className="etk" style={{ padding: 8, fontSize: 12 }}>Eklenecek rol yok. Sezon ayarları &gt; Roller'den yeni rol oluşturabilirsin.</div>}
        </div>
      )}
    </div>
  )
}

/** Kanal üye listesinde kişiye tıklayınca listenin solunda açılan kart */
export function ProfilPopover({ u: ilk, y, kapat, tamKart }: { u: Uye; y: number; kapat: () => void; tamKart: (u: Uye) => void }) {
  const s = useS()
  const { veri, ben } = s
  const u = etkinlikFiltre(veri.uyeler.find((x) => x.id === ilk.id) ?? ilk, ben?.id, s.ayar)
  const ref = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(y)
  const [yenile, setYenile] = useState(0)
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 0
    setTop(Math.max(12, Math.min(y - 40, innerHeight - h - 12)))
  }, [y, u.id, yenile])
  useEffect(() => {
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('.uye-satir')) kapat() }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') kapat() }
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k) }
  }, [kapat])
  const benim = u.id === ben?.id
  const rozetVar = kazanilan(veri, u).length > 0
  return (
    <div ref={ref} className="profil-pop" style={{ top }}>
      <Banner tur={bannerTuru(u)} yukseklik={104} ozel={u.banner} konum={u.bannerKonum} />
      <button className="pp-av" title="Profil kartını aç" onClick={() => { kapat(); tamKart(u) }}><Av u={u} s={84} durum kenar="var(--panel)" /></button>
      <div className="pp-govde">
        <div className="pp-ad">{u.ad}</div>
        {rozetVar && <div className="pp-kimlik-rozetleri"><RozetSerit v={veri} u={u} en={7} s={28} /></div>}
        {u.okul && <div className="okul-satir"><I n="graduation-cap" s={13} />{u.okul.bolum}</div>}
        {u.bio && <div style={{ marginTop: 10, lineHeight: 1.45 }}>{u.bio}</div>}
        {u.uygulama && u.durum !== 'off' && (
          <div className="pp-kutu">
            <div className="pp-baslik">Kullanıyor</div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <UygulamaIkon ad={u.uygulama} s={42} />
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 13.5 }}>{u.uygulama}</b>
                {u.proje && <div className="etk" style={{ fontSize: 12.5 }}>{u.proje}</div>}
                <div style={{ fontSize: 12, color: '#2EB65E', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}><I n="clock" s={11} style={{ verticalAlign: -1 }} /> {sureYaz(u.uygulamaDk ?? 5)}</div>
              </div>
            </div>
          </div>
        )}
        <RolCubugu u={u} acikDegis={() => setYenile((n) => n + 1)} />
        {benim && <div style={{ display: 'flex', marginTop: 12 }}>
          <button className="btn ince kucuk" style={{ flex: 1 }} onClick={() => { kapat(); s.katmanAc('ayarlar') }}><I n="pencil" s={13} /> Profili düzenle</button>
        </div>}
      </div>
    </div>
  )
}

const DURUM_SECENEK: [Uye['durum'], string, string][] = [
  ['on', 'Çevrimiçi', ''],
  ['idle', 'Boşta', '10 dakika hareketsiz kalınca kendiliğinden olur'],
  ['dnd', 'Rahatsız etmeyin', 'Bildirimler sessize alınır'],
  ['off', 'Görünmez', 'Çevrim dışı görünürsün, her şeyi kullanmaya devam edersin'],
]
/** Sol alttaki kendi profiline tıklayınca açılan menü */
export function DurumMenu({ kapat }: { kapat: () => void }) {
  const s = useS()
  const ben = s.ben!
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('.ben-tik')) kapat() }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') kapat() }
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k) }
  }, [kapat])
  return (
    <div ref={ref} className="durum-menu">
      <div className="dm-ust">
        <Banner tur={bannerTuru(ben)} yukseklik={64} ozel={ben.banner} konum={ben.bannerKonum} />
        <div style={{ padding: '0 14px', marginTop: -26, display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <span style={{ border: '4px solid var(--panel)', borderRadius: '50%', display: 'inline-flex' }}><Av u={ben} s={52} durum kenar="var(--panel)" /></span>
        </div>
        <div style={{ padding: '6px 14px 10px' }}><b style={{ fontSize: 16 }}>{ben.ad}</b><div className="etk">{rolAdi(ben)}</div></div>
      </div>
      <div style={{ padding: 6 }}>
        {DURUM_SECENEK.map(([d, ad, alt]) => (
          <button key={d} className={`oge dm-oge ${ben.durum === d ? 'secili' : ''}`} onClick={() => { s.durumSec(d); kapat(); s.tost(`Durumun: ${ad}`) }}>
            <span style={{ width: 16, display: 'grid', placeItems: 'center', marginTop: 2, alignSelf: 'flex-start' }}><DurumIkon d={d} s={11} kenar="var(--panel)" /></span>
            <div style={{ flex: 1, textAlign: 'left' }}><div>{ad}</div>{alt && <div className="etk" style={{ fontSize: 11.5, lineHeight: 1.35 }}>{alt}</div>}</div>
            {ben.durum === d && <I n="check" s={14} />}
          </button>
        ))}
        <div className="arac-ayrac" />
        <button className="oge dm-oge" onClick={() => { kapat(); s.katmanAc('ayarlar') }}><I n="pencil" s={15} /><div style={{ flex: 1, textAlign: 'left' }}>Profili düzenle</div></button>
        <button className="oge dm-oge" onClick={() => { kapat(); s.katmanAc('ayarlar:hesap') }}><I n="shield" s={15} /><div style={{ flex: 1, textAlign: 'left' }}>Hesap</div></button>
      </div>
    </div>
  )
}
