// Aroundnote offline cache. Pages are fetched fresh when online (falling back to
// the saved copy after a short wait or when offline), so updates show up on the
// next launch; other files come from the cache and refresh in the background.
const CACHE = 'aroundnote-v6';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  const mine = u.origin === location.origin, fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!mine && !fonts) return;
  if (r.mode === 'navigate') {
    e.respondWith(caches.open(CACHE).then(async c => {
      const fresh = fetch(new Request(u.origin + u.pathname, {cache: 'no-cache'})).then(res => { if (res.ok) c.put('./', res.clone()); return res; });
      const timeout = new Promise(res => setTimeout(res, 3000));
      try { const res = await Promise.race([fresh, timeout]); if (res) return res; } catch (err) {}
      return (await c.match('./')) || fresh;
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r, {ignoreSearch: true});
    const net = fetch(mine ? new Request(r, {cache: 'no-cache'}) : r).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
