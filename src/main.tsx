import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import './styles.css'
import { Saglayici } from './store'
import Shell from './Shell'

if ('serviceWorker' in navigator && !('__TAURI_INTERNALS__' in window)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

// Uygulama açıkken yeni sürüm yayınlanınca eski sayfa parçaları sunucudan kalkar; parça yüklenemezse sayfa bir kez yenilenir
window.addEventListener('vite:preloadError', (e) => {
  const anahtar = 'alfaeta-parca-yenileme'
  try {
    if (Date.now() - Number(sessionStorage.getItem(anahtar) ?? 0) < 60_000) return
    sessionStorage.setItem(anahtar, String(Date.now()))
  } catch { return }
  if (!navigator.onLine) return
  e.preventDefault()
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Saglayici><Shell /></Saglayici>
  </StrictMode>,
)
