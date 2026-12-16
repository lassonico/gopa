// Service worker de la PWA de GoPalermo.
// Deliberadamente ligero: NO importa SDKs externos (p. ej. Firebase desde
// gstatic), porque eso bloqueaba la instalación en redes lentas y Chrome
// quedaba reintentando /sw.js. El push de FCM se maneja de forma nativa.

self.addEventListener('install', function() { self.skipWaiting(); });
self.addEventListener('activate', function(event) { event.waitUntil(self.clients.claim()); });

// Handler fetch requerido por Chrome para considerar la PWA instalable.
// La raíz abre login (también cubre instalaciones viejas con start_url "/").
self.addEventListener('fetch', function(event) {
  const url = new URL(event.request.url);
  if (event.request.mode === 'navigate' && url.origin === self.location.origin && url.pathname === '/') {
    event.respondWith(Response.redirect(new URL('/login', self.location.origin).href, 302));
  }
});

const ICON = '/icon-192.png';

// Notificaciones push (FCM envía un payload JSON; lo mostramos sin SDK).
self.addEventListener('push', function(event) {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (e) { payload = {}; }
  const data = (payload && payload.data) || {};
  const notif = (payload && payload.notification) || {};
  const titulo = notif.title || data.title || payload.title || 'GoPalermo';
  const cuerpo = notif.body || data.body || payload.body || '';
  const payloadData = Object.keys(data).length ? data : payload;

  event.waitUntil(
    self.registration.showNotification(titulo, {
      body: cuerpo,
      icon: ICON,
      badge: ICON,
      data: payloadData,
    })
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  const data = event.notification.data || {};
  let url = '/notificaciones';
  if (data.tipo === 'pedido' && data.pedidoId) {
    url = '/pedidos/' + data.pedidoId;
  } else if (data.url) {
    url = data.url;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) client.navigate(url);
          return;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
