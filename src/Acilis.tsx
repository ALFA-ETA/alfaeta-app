// Açılış ekranı (Enes 11.12.2026): Discord'daki gibi uygulama açılırken bağlantı, güncelleme ve veri kontrolü.
// Tema takımın kendisi: YANKI pistte gidiyor, altında batarya hücre hücre şarj oluyor. İnternet yoksa araç durur ve uyarı çıkar.
// Ayrıca BaglantiUyarisi: uygulama açıkken bağlantı koparsa üstte görünen şerit.
import { useEffect, useRef, useState } from 'react'
import { bekleyenDinle, eskiSurum, ONLINE } from './online'
import { useS } from './store'
import { disAc, I } from './ui'
import { TakimLogo } from './ozelGun'

type Adim = 'baglanti' | 'guncelleme' | 'veri'
type Durum = 'bekliyor' | 'suruyor' | 'tamam' | 'hata'

const IPUCLARI = [
  'YANKI, Alfa Eta\'nın 2026 aracı. Bu ekranda pistte o gidiyor.',
  'Yüksek gerilim çalışmalarına en az iki kişiyle girilir.',
  'Çalışma bitince alet ve malzemeler yerine konur.',
  ...(ONLINE ? [] : ['Malzeme Listesi\'nde ZETA\'ya "krokodil nerede" diye sorabilirsin.']),
  'Ctrl+K (Mac\'te ⌘K) ile uygulamanın her yerinde arama yapabilirsin.',
  'Envanterini Excel\'den tek seferde Malzeme Listesi\'ne aktarabilirsin.',
  'Test sürüşünden sonra Test Günlüğü\'ne kayıt girmeyi unutma.',
]

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms))
let arkaplanGuncellemeBasladi = false

/** Masaüstünde güncellemeyi 30 sn zaman aşımıyla denetler; açılış kapansa bile arka planda tamamlar. */
function masaustuGuncellemeBaslat(bildir?: (m: string) => void): Promise<boolean> {
  if (arkaplanGuncellemeBasladi || !ONLINE || !('__TAURI_INTERNALS__' in window)) return Promise.resolve(false)
  arkaplanGuncellemeBasladi = true
  return (async () => {
    try {
      const { check } = await import('@tauri-apps/plugin-updater')
      const g = await check({ timeout: 30_000 })
      if (!g) return false
      bildir?.(`Yeni sürüm v${g.version} indiriliyor…`)
      await g.downloadAndInstall()
      const { relaunch } = await import('@tauri-apps/plugin-process')
      await relaunch()
      return true
    } catch (e) {
      console.warn('Güncelleme denetlenemedi', e)
      arkaplanGuncellemeBasladi = false
      return false
    }
  })()
}

/** İnternete gerçekten çıkılabiliyor mu? navigator.onLine tek başına güvenilmez, küçük bir istek atılır. */
export async function internetVar(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false
  const url = ONLINE ? `${import.meta.env.VITE_SUPABASE_URL}/auth/v1/health` : 'https://www.gstatic.com/generate_204'
  const ac = new AbortController(); const z = setTimeout(() => ac.abort(), 4500)
  try { await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ac.signal }); return true } catch { return false } finally { clearTimeout(z) }
}

export default function Acilis({ bitti }: { bitti: () => void }) {
  const s = useS()
  const [d, setD] = useState<Record<Adim, Durum>>({ baglanti: 'suruyor', guncelleme: 'bekliyor', veri: 'bekliyor' })
  const [deneme, setDeneme] = useState(0)
  const [cikis, setCikis] = useState(false)
  const [asgari, setAsgari] = useState<string | null>(null)
  const [ipucu] = useState(() => IPUCLARI[Math.floor(Math.random() * IPUCLARI.length)])
  const veriHazir = s.baglanti !== 'yukleniyor'
  const veriRef = useRef(veriHazir); veriRef.current = veriHazir
  const bitirildi = useRef(false)

  useEffect(() => {
    let iptal = false
    const set = (a: Adim, x: Durum) => { if (!iptal) setD((o) => ({ ...o, [a]: x })) }
    ;(async () => {
      const bas = Date.now()
      setD({ baglanti: 'suruyor', guncelleme: 'bekliyor', veri: 'bekliyor' })
      // Bağlantı ve asgari sürüm kontrolünü paralel çalıştır (yapay gecikme yok)
      const [var_, eski] = await Promise.all([
        internetVar(),
        ONLINE ? eskiSurum() : Promise.resolve(null),
      ])
      if (iptal) return
      if (!var_) { set('baglanti', 'hata'); return }
      set('baglanti', 'tamam'); set('guncelleme', 'suruyor')
      // Otomatik güncelleme: masaüstünde 30 sn zaman aşımıyla başlatılır; açılışı en fazla 2.5 sn bekletir,
      // GitHub yavaşsa uygulama hemen açılır ve güncelleme arka planda inip kurulur.
      if (ONLINE && '__TAURI_INTERNALS__' in window) {
        const guncelleme = masaustuGuncellemeBaslat(s.tost)
        const hizli = await Promise.race([guncelleme, bekle(2500).then(() => 'devam' as const)])
        if (hizli === true) return
      }
      if (iptal) return
      // Eski sürümle hesap kullanılamaz: sunucudaki asgari sürümden eskiysek burada dururuz (sunucu da RLS ile engeller)
      if (eski) { setAsgari(eski); set('guncelleme', 'hata'); return }
      set('guncelleme', 'tamam'); set('veri', 'suruyor')
      while (!veriRef.current && !iptal) await bekle(60)
      const gecen = Date.now() - bas
      if (gecen < 550) await bekle(550 - gecen)
      if (iptal) return
      set('veri', 'tamam')
      await bekle(160); if (iptal || bitirildi.current) return
      bitirildi.current = true; setCikis(true); setTimeout(bitti, 220)
    })()
    return () => { iptal = true }
  }, [deneme]) // eslint-disable-line react-hooks/exhaustive-deps

  const cevrimdisi = d.baglanti === 'hata'
  // Bağlantı gelince kendiliğinden yeniden dener
  useEffect(() => {
    if (!cevrimdisi) return
    const tekrar = () => setDeneme((n) => n + 1)
    addEventListener('online', tekrar); const z = setInterval(tekrar, 8000)
    return () => { removeEventListener('online', tekrar); clearInterval(z) }
  }, [cevrimdisi])

  const tamam = (['baglanti', 'guncelleme', 'veri'] as Adim[]).filter((a) => d[a] === 'tamam').length
  const suruyor = (['baglanti', 'guncelleme', 'veri'] as Adim[]).some((a) => d[a] === 'suruyor')
  const sarj = cevrimdisi ? 1 : Math.min(10, tamam * 3 + (suruyor ? 1 : 0) + (tamam === 3 ? 1 : 0))
  const satir: [Adim, string, string][] = [
    ['baglanti', 'Bağlantı kontrol ediliyor', cevrimdisi ? 'İnternet bağlantısı yok' : 'Bağlantı var'],
    ['guncelleme', 'Güncellemeler aranıyor', asgari ? `Sürüm ${__SURUM__} eski` : `Sürüm ${__SURUM__}`],
    ['veri', ONLINE ? 'Takım verileri yükleniyor' : 'Demo verileri hazırlanıyor', 'Hazır'],
  ]

  return (
    <div className={`acilis ${cevrimdisi ? 'durdu' : ''} ${cikis ? 'cikis' : ''}`} data-tauri-drag-region>
      <div className="acilis-ust"><TakimLogo alt="" /><b>Alfa Eta</b><span>Elektrikli Araç Takımı</span></div>
      <div className="acilis-pist" aria-hidden>
        <div className="acilis-hiz">{Array.from({ length: 7 }, (_, i) => <i key={i} style={{ top: `${12 + i * 11}%`, animationDelay: `${-i * 0.37}s`, width: `${60 + ((i * 37) % 90)}px` }} />)}</div>
        <div className="acilis-arac"><img src="/acilis/yanki-yan.webp" alt="" /><span className="acilis-golge" /></div>
        <div className="acilis-yol"><i /></div>
      </div>
      <div className="acilis-pil" role="progressbar" aria-valuemin={0} aria-valuemax={10} aria-valuenow={sarj}>
        <div className="acilis-hucreler">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < sarj ? (i === sarj - 1 && suruyor && !cevrimdisi ? 'dolu sarj' : 'dolu') : ''} />)}</div>
        <span className="acilis-uc" />
        <em>{cevrimdisi ? <I n="wifi-off" s={15} /> : <I n="zap" s={15} />}{cevrimdisi ? 'Bağlantı yok' : `%${sarj * 10}`}</em>
      </div>
      <div className="acilis-adimlar">
        {satir.map(([a, suren, biten]) => (
          <div key={a} className={`acilis-adim ${d[a]}`}>
            <span className="acilis-ik">{d[a] === 'tamam' ? <I n="check" s={13} /> : d[a] === 'hata' ? <I n="wifi-off" s={13} /> : d[a] === 'suruyor' ? <span className="acilis-don" /> : null}</span>
            {d[a] === 'tamam' || d[a] === 'hata' ? biten : `${suren}…`}
          </div>
        ))}
      </div>
      {asgari ? (
        <div className="acilis-uyari">
          <b>Bu sürüm artık kullanılamıyor</b>
          <span>{`Sürüm ${__SURUM__} eski. Hesabına girmek için en az ${asgari} gerekiyor. Uygulama kendini güncelleyemediyse son sürümü indirip kur.`}</span>
          <div>
            <button className="btn" onClick={() => { setAsgari(null); setDeneme((n) => n + 1) }}><I n="rotate" s={14} /> Tekrar dene</button>
            <button className="btn ince acilis-ince" onClick={() => void disAc('https://github.com/ALFA-ETA/alfaeta-indir/releases/latest')}>Son sürümü indir</button>
          </div>
        </div>
      ) : cevrimdisi ? (
        <div className="acilis-uyari">
          <b>İnternete bağlı değilsin</b>
          <span>{ONLINE ? 'Takım verileri sunucudan geldiği için bağlantı gerekiyor. Bağlantı gelince kendiliğinden devam edeceğim.' : 'Bağlantı gelince kendiliğinden devam edeceğim. Demo sürümü internetsiz de çalışır.'}</span>
          <div>
            <button className="btn" onClick={() => setDeneme((n) => n + 1)}><I n="rotate" s={14} /> Tekrar dene</button>
            {!ONLINE && <button className="btn ince acilis-ince" onClick={() => { bitirildi.current = true; setCikis(true); setTimeout(bitti, 380) }}>Çevrimdışı devam et</button>}
          </div>
        </div>
      ) : <div className="acilis-ipucu"><span>Biliyor muydun?</span>{ipucu}</div>}
    </div>
  )
}

/** Uygulama açıkken bağlantı koparsa üstte ince bir şerit; gelince "Bağlantı geri geldi" deyip kaybolur. */
export function BaglantiUyarisi() {
  const [yok, setYok] = useState(typeof navigator !== 'undefined' && navigator.onLine === false)
  const [geldi, setGeldi] = useState(false)
  useEffect(() => {
    let z = 0
    const kop = () => { setYok(true); setGeldi(false) }
    const gel = async () => { if (!(await internetVar())) return; setYok((o) => { if (o) { setGeldi(true); clearTimeout(z); z = window.setTimeout(() => setGeldi(false), 2500) } return false }) }
    addEventListener('offline', kop); addEventListener('online', gel)
    return () => { removeEventListener('offline', kop); removeEventListener('online', gel); clearTimeout(z) }
  }, [])
  // Online: gönderilmeyi bekleyen değişiklik sayısı (bağlantı kopukken saklanır, gelince gönderilir)
  const [bek, setBek] = useState({ n: 0, kopuk: false })
  useEffect(() => (ONLINE ? bekleyenDinle((n, kopuk) => setBek({ n, kopuk })) : undefined), [])
  const kopuk = yok || bek.kopuk
  if (!kopuk && !geldi) return null
  return (
    <div className={`baglanti-serit ${geldi && !kopuk ? 'geldi' : ''}`} role="status">
      <I n={geldi && !kopuk ? 'wifi' : 'wifi-off'} s={14} />
      {geldi && !kopuk ? 'Bağlantı geri geldi' : ONLINE ? (bek.n ? `İnternet bağlantısı yok. ${bek.n} değişiklik saklandı, bağlantı gelince gönderilecek.` : 'İnternet bağlantısı yok. Değişikliklerin saklanır, bağlantı gelince gönderilir.') : 'İnternet bağlantısı yok. Demo sürümü çalışmaya devam ediyor.'}
    </div>
  )
}
