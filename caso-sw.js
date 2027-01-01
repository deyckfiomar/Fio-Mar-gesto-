/* Fio-Mar Gestor — avisos na página do mecânico (2.80.0). Só mostra a notificação e abre o caso: não guarda nada e não mexe na página. */
'use strict';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const TK = /^[0-9a-f]{64}$/;
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {} } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Seu caso tem novidade', { body: d.body || '', icon: './icon-192.png', tag: d.tag || 'caso', renotify: true, vibrate: [250, 120, 250], data: { mec: TK.test(d.mec || '') ? d.mec : '' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const t = (e.notification.data || {}).mec || '', url = new URL('./caso.html' + (t ? '#' + t : ''), self.location.href).href;
  e.waitUntil((async () => { const L = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); for (const c of L) if (c.url == url) { await c.focus(); c.postMessage({ mec: t }); return } await self.clients.openWindow(url) })());
});
