// Alfa Eta PWA Service Worker (yalnızca web/mobil tarayıcıda çalışır)
// Sayfa: önce ağ, bağlantı yoksa son açılan sürüm. /assets: dosya adı içerikten üretilir, değişmez; önce önbellek.
const ONBELLEK = 'alfaeta-shell-v2'
const EN_FAZLA_DOSYA = 150   // eski sürümlerin parçaları birikmesin

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(ONBELLEK).then((c) => c.addAll(['/', '/logo-k.png', '/manifest.webmanifest'])).catch(() => {})
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== ONBELLEK).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  )
})

async function sayfa(istek) {
  const c = await caches.open(ONBELLEK)
  try {
    const r = await fetch(istek)
    if (r.ok) await c.put('/', r.clone())
    return r
  } catch (e) {
    const eski = await c.match('/')
    if (eski) return eski
    throw e
  }
}

async function varlik(istek) {
  const c = await caches.open(ONBELLEK)
  const eski = await c.match(istek)
  if (eski) return eski
  const r = await fetch(istek)
  // Yeni sürümde kaldırılmış parça için sunucu ana sayfayı döndürür: önbelleğe alınmaz, hata olarak iletilir (uygulama yenilenir)
  if ((r.headers.get('content-type') || '').includes('text/html')) return new Response('', { status: 404 })
  if (r.ok) {
    await c.put(istek, r.clone())
    const parcalar = (await c.keys()).filter((k) => new URL(k.url).pathname.startsWith('/assets/'))
    await Promise.all(parcalar.slice(0, Math.max(0, parcalar.length - EN_FAZLA_DOSYA)).map((k) => c.delete(k)))
  }
  return r
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin) return
  if (event.request.mode === 'navigate') event.respondWith(sayfa(event.request))
  else if (url.pathname.startsWith('/assets/')) event.respondWith(varlik(event.request))
  else event.respondWith(fetch(event.request).catch(async () => (await caches.match(event.request)) || Response.error()))
})

// Bildirimler: içeriği sunucu şifreli yollar (supabase/functions/bildirim-gonder)
self.addEventListener('push', (event) => {
  let b = {}
  try { b = event.data ? event.data.json() : {} } catch (e) { /* bozuk içerik: genel bildirim gösterilir */ }
  event.waitUntil(self.registration.showNotification(b.baslik || 'Alfa Eta', {
    body: b.metin || '', icon: '/icon-192.png', tag: b.anahtar, silent: !!b.sessiz, lang: 'tr',
    data: { anahtar: b.anahtar, hedef: b.hedef },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const bildirim = event.notification.data || {}
  event.waitUntil((async () => {
    const pencereler = await self.clients.matchAll({ type: 'window' })
    const p = pencereler.find((x) => x.focused) || pencereler[0]
    if (p) {
      p.postMessage({ tur: 'bildirim-ac', bildirim })
      try { await p.focus(); return } catch (e) { /* öne getirilemedi: yeni pencere */ }
    }
    await self.clients.openWindow('/#bildirim=' + encodeURIComponent(JSON.stringify(bildirim)))
  })())
})
