// الشبكة أولاً حتى تصل التحديثات، والنسخة المحفوظة عند انقطاع النت
const C = 'sin-game-v10';
const F = ['./', 'index.html', 'style.css', 'app.js', 'db.js', 'pics.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'fonts/lalezar-ar.woff2', 'fonts/lalezar-la.woff2', 'fonts/readex-ar.woff2', 'fonts/readex-la.woff2', ...Array.from({ length: 40 }, (_, i) => `eyes/${String(i + 1).padStart(2, '0')}.jpg`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
