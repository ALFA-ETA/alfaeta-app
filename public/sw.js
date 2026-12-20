// Alfa Eta PWA Service Worker (yalnızca web/mobil tarayıcıda çalışır, ağ-öncelikli)
const ONBELLEK = 'alfaeta-shell-v1'

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(ONBELLEK).then((cache) => cache.addAll(['/', '/logo-k.png', '/manifest.webmanifest'])).catch(() => {})
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== ONBELLEK).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin) return
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then((r) => r || caches.match('/')))
  )
})
