/* Recibe los avisos. No guarda páginas ni datos. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let n = {};
  try { n = e.data.json(); } catch { /* aviso vacío */ }
  e.waitUntil(self.registration.showNotification(n.title || 'Dietario', { body: n.body || '', tag: n.tag, icon: '/icon-512.png', badge: '/badge.png', lang: 'es', data: { url: n.url || '/app' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data.url, self.location.origin).href;
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window' })).find(c => new URL(c.url).pathname === '/app');
    if (open) { await open.focus(); open.postMessage({ url }); } else await self.clients.openWindow(url);
  })());
});
