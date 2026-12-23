// 저장된 파일로 바로 열고 새 파일은 뒤에서 받는다. 업데이트는 다음에 열 때 보인다.
const CACHE = 'workout-v1'
const FILES = ['./', 'style.css', 'app.js', 'log.js', 'coach.js', 'manifest.webmanifest',
  'fonts/PretendardVariable.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)))
  self.skipWaiting()
})

self.addEventListener('activate', e => {
  // *.github.io는 다른 페이지와 캐시를 함께 쓰므로 이 앱 것만 지운다
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('workout-') && k !== CACHE).map(k => caches.delete(k)))))
  self.clients.claim()
})

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const hit = await cache.match(e.request, { ignoreSearch: true })
    const fresh = fetch(e.request, { cache: 'no-cache' }).then(async res => {
      if (res.ok) await cache.put(e.request, res.clone())
      return res
    })
    if (!hit) return fresh
    e.waitUntil(fresh.catch(() => {}))
    return hit
  })())
})
