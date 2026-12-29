// Tembel (lazy) sayfa yükleme. Sayfalar ilk açılışta indirilmez, gerektiğinde gelir (telefonda açılış hızlanır).
// Yeni sürüm yayınlanınca açık bir sekmede eski parça adı artık yoktur: bir kez sayfayı yenilemek yeterli olur.
import { lazy, type ComponentType } from 'react'

const YENILEME_ISARETI = 'alfaeta-parca-yenilendi'

export function tembel<T extends ComponentType<any>>(yukle: () => Promise<{ default: T }>) {
  return lazy(() =>
    yukle()
      .then((m) => { sessionStorage.removeItem(YENILEME_ISARETI); return m })
      .catch((e: unknown) => {
        if (!sessionStorage.getItem(YENILEME_ISARETI)) {
          sessionStorage.setItem(YENILEME_ISARETI, '1')
          window.location.reload()
          return new Promise<{ default: T }>(() => {})   // yenileme sürerken boş bekle
        }
        throw e
      }),
  )
}
