// Özel günlerde takım logosu değişir (Enes 11.12.2026): 29 Ekim Cumhuriyet Bayramı'nda köşede Türk bayrağı,
// 10 Kasım'da logo siyah beyaz olur ve köşesine siyah yas kurdelesi gelir. Yeni gün eklemek için OZEL_GUNLER'e satır yeter.
import type { CSSProperties } from 'react'

export type OzelGun = 'cumhuriyet' | 'ataturk'
const OZEL_GUNLER: { ay: number; gun: number; tur: OzelGun; yazi: string }[] = [
  { ay: 10, gun: 29, tur: 'cumhuriyet', yazi: '29 Ekim Cumhuriyet Bayramımız kutlu olsun' },
  { ay: 11, gun: 10, tur: 'ataturk', yazi: '10 Kasım: Gazi Mustafa Kemal Atatürk\'ü saygı ve özlemle anıyoruz' },
]
export function bugunOzel(t = new Date()) { return OZEL_GUNLER.find((g) => g.ay === t.getMonth() + 1 && g.gun === t.getDate()) ?? null }

const Bayrak = () => (
  <svg viewBox="0 0 30 20" className="ozel-rozet bayrak" aria-hidden>
    <rect width="30" height="20" rx="3" fill="#E30A17" />
    <circle cx="11.25" cy="10" r="5" fill="#fff" /><circle cx="12.5" cy="10" r="4" fill="#E30A17" />
    <polygon fill="#fff" transform="translate(17.2 10) rotate(-18)" points="0,-2.5 0.59,-0.81 2.38,-0.77 0.95,0.31 1.47,2.02 0,1 -1.47,2.02 -0.95,0.31 -2.38,-0.77 -0.59,-0.81" />
  </svg>
)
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
      {rozet && (g.tur === 'cumhuriyet' ? <Bayrak /> : <Kurdele />)}
    </span>
  )
}

/** Bugün sayfasının üstünde, özel günde görünen şerit */
export function OzelGunSerit() {
  const g = bugunOzel()
  if (!g) return null
  return <div className={`ozel-gun-serit ${g.tur}`}>{g.tur === 'cumhuriyet' ? <Bayrak /> : <Kurdele />}{g.yazi}</div>
}
