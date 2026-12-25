// Lets the game open with no connection. The network always comes first, so nobody plays an old copy while online.
const KEEP = 'tin-riot', FILES = ['./', 'main.js', 'style.css', 'tick.js', 'lilita-one.woff2', 'icon.svg', 'app.webmanifest']
addEventListener('install', (e) => { e.waitUntil(caches.open(KEEP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))); skipWaiting() })
addEventListener('activate', (e) => e.waitUntil(clients.claim()))
addEventListener('fetch', (e) => {
  const at = new URL(e.request.url)
  if (e.request.method !== 'GET' || at.origin !== location.origin) return
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(KEEP).then((c) => c.put(at.origin + at.pathname, copy))) } return r })
    .catch(async () => await (await caches.open(KEEP)).match(at.origin + at.pathname) || Response.error()))
})
