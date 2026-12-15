// Pencerenin üst kenarı. Mac'te sistem başlık çubuğu saydam (Overlay), burada sadece sürükleme alanı var.
// Windows'ta sistem başlık çubuğu kapalı (tauri.windows.conf.json, decorations:false); fare üst kenara
// gelince kendi başlık çubuğumuz kayarak açılır: sürükleme, küçült, büyüt/geri al, kapat.
import { getCurrentWindow } from '@tauri-apps/api/window'
import { TakimLogo } from './ozelGun'

const WINDOWS = typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent) && '__TAURI_INTERNALS__' in window

export default function Surukle() {
  if (!WINDOWS) return <div className="surukle" data-tauri-drag-region />
  const w = getCurrentWindow()
  return (
    <div className="pc-alan">
      <div className="pc-cubuk" data-tauri-drag-region onDoubleClick={() => w.toggleMaximize()}>
        <span className="pc-ad" data-tauri-drag-region><TakimLogo alt="" />Alfa Eta</span>
        <button className="pc-btn" aria-label="Küçült" onClick={() => w.minimize()}><svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 5h10" stroke="currentColor" /></svg></button>
        <button className="pc-btn" aria-label="Büyüt" onClick={() => w.toggleMaximize()}><svg width="10" height="10" viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" fill="none" stroke="currentColor" /></svg></button>
        <button className="pc-btn pc-kapat" aria-label="Kapat" onClick={() => w.close()}><svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 0l10 10M10 0L0 10" stroke="currentColor" /></svg></button>
      </div>
    </div>
  )
}
