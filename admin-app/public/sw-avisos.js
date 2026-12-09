/* Service worker de los avisos de venta del panel ("¡Cha-ching! Nueva venta"),
   como los de Shopify (dueño 2026-12-07). Lo sirve el servidor en /x/sw-avisos.js
   con alcance /x/ (cubre el panel). Solo recibe avisos push: no guarda nada en
   caché ni intercepta pedidos.
   - Panel a la vista: le pasa el aviso (el panel lo muestra con su sonido).
   - Panel cerrado o en otra pestaña: notificación del sistema; al tocarla abre
     (o enfoca) el panel en la página del pedido. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const esPanel = (c) => {
  try { const p = new URL(c.url).pathname; return p.startsWith('/x/') && !p.startsWith('/x/static/'); } catch (_) { return false; }
};

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { texto: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const vista = ventanas.find((c) => esPanel(c) && c.visibilityState === 'visible');
    if (vista) { vista.postMessage({ tipo: 'est-venta', datos: d }); return; }
    await self.registration.showNotification(d.titulo || 'Orden nueva', {
      body: d.texto || '',
      tag: d.id || 'venta',
      renotify: true,
      icon: '/x/static/img/app-192.png',
      badge: '/x/static/img/app-192.png',
      vibrate: [70, 40, 70, 40, 180],
      data: { url: d.url || '', ruta: d.ruta || '/ordenes' },
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { url, ruta } = e.notification.data || {};
  e.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const panel = ventanas.find(esPanel);
    if (panel) {
      await panel.focus();
      panel.postMessage({ tipo: 'est-ir', ruta: ruta || '/ordenes' });
      return;
    }
    if (url) await self.clients.openWindow(url);
  })());
});
