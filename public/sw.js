// Only the generic reader shell and its immutable build assets belong here.
// Lessons stay in IndexedDB. Never cache API calls, search terms or credentials.
const prefix = 'unfold-reader-'
const version = prefix + new URL(self.location.href).searchParams.get('build')
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const response = await fetch('/offline', { cache: 'reload' })
      if (!response.ok) throw Error('Offline shell unavailable')
      const html = await response.clone().text()
      const files = new Set(
        Array.from(
          html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css|woff2)(?:\?[^"]*)?)"/g),
          (m) => m[1].replaceAll('&amp;', '&')
        )
      )
      if (!files.size) throw Error('Missing reader assets')
      const cache = await caches.open(version)
      await cache.addAll([...files])
      await cache.put('/offline', response)
    })()
  )
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })()
  )
)
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await caches.open(version)).match('/offline'))
    )
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      (async () => (await (await caches.open(version)).match(request)) || fetch(request))()
    )
  }
})
