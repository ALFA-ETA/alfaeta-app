// Tembel (lazy) sayfa yükleme. Sayfalar açılışta beklenmez; açılıştan kısa süre sonra arka planda indirilir (çevrimdışı da açılsın).
// Yeni sürüm yayınlanınca açık sekmede eski parça adı artık yoktur: sayfa en fazla dakikada bir kendiliğinden yenilenir (döngü olmaz).
import { createElement, lazy, type ComponentType } from 'react'

const YENILEME_ISARETI = 'alfaeta-parca-yenileme'   // main.tsx ile aynı anahtar: dakikada tek yenileme
const yukleyiciler: (() => Promise<unknown>)[] = []

setTimeout(() => { if (navigator.onLine) yukleyiciler.forEach((y) => void y().catch(() => {})) }, 4000)

const Acilamadi = () => createElement('div', { className: 'bos' },
  'Sayfa yüklenemedi. Bağlantını kontrol edip yenile. ',
  createElement('button', { className: 'btn', onClick: () => window.location.reload() }, 'Yenile'))

export function tembel<T extends ComponentType<any>>(yukle: () => Promise<{ default: T }>) {
  yukleyiciler.push(yukle)
  return lazy(() =>
    yukle().catch(() => {
      if (navigator.onLine && Date.now() - Number(sessionStorage.getItem(YENILEME_ISARETI) ?? 0) > 60000) {
        sessionStorage.setItem(YENILEME_ISARETI, String(Date.now()))
        window.location.reload()
        return new Promise<{ default: T }>(() => {})   // yenileme sürerken boş bekle
      }
      return { default: Acilamadi as unknown as T }
    }),
  )
}
