// Özel günlerde takım logosu değişir (Enes 11.12.2026): 29 Ekim Cumhuriyet Bayramı'nda köşede Türk bayrağı,
// 10 Kasım'da logo siyah beyaz olur ve köşesine siyah yas kurdelesi gelir. Diğer milli bayramlarda bayrak,
// Ramazan ve Kurban Bayramı'nda yeşil zeminde altın hilal ve yıldız (Enes 11.12.2026). Yeni gün eklemek için OZEL_GUNLER'e satır yeter.
import type { CSSProperties } from 'react'

export type OzelGun = 'cumhuriyet' | 'ataturk' | 'bayram'
type Gun = { tur: OzelGun; yazi: string; resim?: string }
// Milli bayramlar (sabit tarih): köşede bayrak.
const OZEL_GUNLER: { ay: number; gun: number; tur: OzelGun; yazi: string; resim: string }[] = [
  { ay: 4, gun: 23, tur: 'cumhuriyet', yazi: '23 Nisan Ulusal Egemenlik ve Çocuk Bayramımız kutlu olsun', resim: '23nisan' },
  { ay: 5, gun: 19, tur: 'cumhuriyet', yazi: '19 Mayıs Atatürk\'ü Anma, Gençlik ve Spor Bayramımız kutlu olsun', resim: '19mayis' },
  { ay: 8, gun: 30, tur: 'cumhuriyet', yazi: '30 Ağustos Zafer Bayramımız kutlu olsun', resim: '30agustos' },
  { ay: 10, gun: 29, tur: 'cumhuriyet', yazi: '29 Ekim Cumhuriyet Bayramımız kutlu olsun', resim: '29ekim' },
  { ay: 11, gun: 10, tur: 'ataturk', yazi: '10 Kasım: Gazi Mustafa Kemal Atatürk\'ü saygı ve özlemle anıyoruz', resim: '10kasim' },
]
// Dini bayramlar Hicri takvime göre her yıl kayar, tarih tablosu tutmamak için Umm al-Qura takviminden hesaplanır
// (2026 ve 2027 Diyanet tarihleriyle birebir: Ramazan 20.03.2026, 09.03.2027; Kurban 27.05.2026, 16.05.2027).
// Ramazan Bayramı Şevval 1-3 (3 gün), Kurban Bayramı Zilhicce 10-13 (4 gün).
let hicri: Intl.DateTimeFormat | null | undefined
function diniBayram(t: Date): Gun | null {
  if (hicri === undefined) { try { hicri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric' }) } catch { hicri = null } }
  if (!hicri) return null
  const p = Object.fromEntries(hicri.formatToParts(t).map((x) => [x.type, x.value]))
  const ay = Number(p.month), gun = Number(p.day)
  if (ay === 10 && gun >= 1 && gun <= 3) return { tur: 'bayram', resim: 'ramazan', yazi: `Ramazan Bayramımız mübarek olsun${gun > 1 ? ` (bayramın ${gun}. günü)` : ''}` }
  if (ay === 12 && gun >= 10 && gun <= 13) return { tur: 'bayram', resim: 'ramazan', yazi: `Kurban Bayramımız mübarek olsun${gun > 10 ? ` (bayramın ${gun - 9}. günü)` : ''}` }
  return null
}
export function bugunOzel(t = new Date()): Gun | null { return OZEL_GUNLER.find((g) => g.ay === t.getMonth() + 1 && g.gun === t.getDate()) ?? diniBayram(t) }

const Bayrak = () => (
  <svg viewBox="0 0 30 20" className="ozel-rozet bayrak" aria-hidden>
    <rect width="30" height="20" rx="3" fill="#E30A17" />
    <circle cx="11.25" cy="10" r="5" fill="#fff" /><circle cx="12.5" cy="10" r="4" fill="#E30A17" />
    <polygon fill="#fff" transform="translate(17.2 10) rotate(-18)" points="0,-2.5 0.59,-0.81 2.38,-0.77 0.95,0.31 1.47,2.02 0,1 -1.47,2.02 -0.95,0.31 -2.38,-0.77 -0.59,-0.81" />
  </svg>
)
const Hilal = () => (
  <svg viewBox="0 0 24 24" className="ozel-rozet hilal" aria-hidden>
    <circle cx="12" cy="12" r="11.5" fill="#0F6B4F" />
    <circle cx="10.4" cy="12" r="6.6" fill="#F4C84A" /><circle cx="12.6" cy="11" r="5.6" fill="#0F6B4F" />
    <polygon fill="#F4C84A" transform="translate(16.6 12.4) rotate(-12)" points="0,-2.6 0.61,-0.84 2.47,-0.8 0.99,0.32 1.53,2.1 0,1.04 -1.53,2.1 -0.99,0.32 -2.47,-0.8 -0.61,-0.84" />
  </svg>
)
const Rozet = ({ tur }: { tur: OzelGun }) => (tur === 'cumhuriyet' ? <Bayrak /> : tur === 'bayram' ? <Hilal /> : <Kurdele />)
const Kurdele = () => (
  <svg viewBox="0 0 20 26" className="ozel-rozet kurdele" aria-hidden>
    <path d="M10 2c-3 0-5 2.2-5 5 0 2.5 1.6 5 3.4 7.4L3 24l3.2.8L10 17.6l3.8 7.2L17 24l-5.4-9.6C13.4 12 15 9.5 15 7c0-2.8-2-5-5-5zm0 3c1.2 0 2 .9 2 2.1 0 1.2-.8 2.8-2 4.6-1.2-1.8-2-3.4-2-4.6C8 5.9 8.8 5 10 5z" fill="#111" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
  </svg>
)

/** Takım logosu; özel günde rozetli ya da siyah beyaz. Diğer özellikler img'ye geçer. */
export function TakimLogo({ className, style, alt = '', rozet = true }: { className?: string; style?: CSSProperties; alt?: string; rozet?: boolean }) {
  const g = bugunOzel()
  if (!g) return <img src="/logo-k.png" alt={alt} className={className} style={style} />
  return (
    <span className={`ozel-logo ${g.tur}`} title={g.yazi}>
      <img src="/logo-k.png" alt={alt} className={className} style={style} />
      {rozet && <Rozet tur={g.tur} />}
    </span>
  )
}

/** Bugün sayfasının üstünde, özel günde görünen şerit */
export function OzelGunSerit() {
  const g = bugunOzel()
  if (!g) return null
  // Görseller public/ozel/ (Antigravity). Kurban görseli gelene kadar Ramazan görseli kullanılır.
  const st = g.resim ? { backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.62), rgba(0,0,0,.25) 55%, transparent), url(/ozel/${g.resim}.webp)` } : undefined
  return <div className={`ozel-gun-serit ${g.tur} ${g.resim ? 'gorsel' : ''}`} style={st}><Rozet tur={g.tur} />{g.yazi}</div>
}
