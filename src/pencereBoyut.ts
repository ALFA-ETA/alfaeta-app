// Pencere boyutu (Enes 15.12.2026): açılış ve giriş, giriş kartı boyutunda sabit küçük bir pencerede;
// giriş yapılınca pencere normal uygulama boyutuna büyür, çıkış yapılınca yeniden küçülür.
import { currentMonitor, getCurrentWindow, LogicalSize } from '@tauri-apps/api/window'

const KUCUK = [860, 600] as const // tauri.conf.json'daki başlangıç boyutuyla aynı
const BUYUK = [1400, 900] as const
const EN_AZ = [1000, 650] as const
export type PencereModu = 'kucuk' | 'buyuk'

const TAURI = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
let son: PencereModu | null = null
let sira: Promise<void> = Promise.resolve()

async function uygula(mod: PencereModu) {
  const w = getCurrentWindow()
  if (mod === 'kucuk') {
    if (await w.isFullscreen()) await w.setFullscreen(false)
    if (await w.isMaximized()) await w.unmaximize()
    await w.setMinSize(new LogicalSize(...KUCUK))
    await w.setSize(new LogicalSize(...KUCUK))
    await w.setResizable(false)
  } else {
    // Küçük ekranda taşmasın: en fazla ekranın %94'ü
    const m = await currentMonitor()
    const en = m ? m.size.width / m.scaleFactor * 0.94 : BUYUK[0], boy = m ? m.size.height / m.scaleFactor * 0.9 : BUYUK[1]
    await w.setResizable(true)
    await w.setSize(new LogicalSize(Math.max(EN_AZ[0], Math.min(BUYUK[0], en)), Math.max(EN_AZ[1], Math.min(BUYUK[1], boy))))
    await w.setMinSize(new LogicalSize(...EN_AZ))
  }
  await w.center()
}

/** Tarayıcıda bir şey yapmaz; aynı mod art arda istenirse pencereye dokunmaz (kişinin verdiği boyut korunur) */
export function pencereModu(mod: PencereModu) {
  if (!TAURI || son === mod) return
  son = mod
  document.documentElement.dataset.pencere = mod
  sira = sira.then(() => uygula(mod)).catch((e) => console.error('Pencere boyutu değişmedi:', e))
}
