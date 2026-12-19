/* Service Worker extension for Luminous Ink mobile notification bar alerts */

function sanitizeNotificationUrl(rawUrl) {
  try {
    const resolved = new URL(rawUrl || '/', self.location.origin);
    if (resolved.origin !== self.location.origin) {
      return self.location.origin + '/';
    }
    return resolved.href;
  } catch {
    return self.location.origin + '/';
  }
}

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = typeof payload.title === 'string' && payload.title.trim()
    ? payload.title.trim().slice(0, 120)
    : 'Luminous Ink';
  const body = typeof payload.body === 'string' && payload.body.trim()
    ? payload.body.trim().slice(0, 300)
    : 'You have a new update in Luminous Ink.';
  const targetUrl = sanitizeNotificationUrl(payload.url || payload.link || '/');
  const tag = typeof payload.tag === 'string' && payload.tag.trim()
    ? payload.tag.trim().slice(0, 80)
    : 'luminous-ink-alert';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag,
      renotify: true,
      vibrate: [180, 90, 180],
      data: { url: targetUrl }
    })
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'SHOW_NOTIFICATION') {
    const title = typeof msg.title === 'string' && msg.title.trim()
      ? msg.title.trim().slice(0, 120)
      : 'Luminous Ink';
    const body = typeof msg.body === 'string' && msg.body.trim()
      ? msg.body.trim().slice(0, 300)
      : 'New activity in Luminous Ink';
    const targetUrl = sanitizeNotificationUrl(msg.url || '/');
    const tag = typeof msg.tag === 'string' && msg.tag.trim()
      ? msg.tag.trim().slice(0, 80)
      : 'luminous-ink-alert';

    event.waitUntil(
      self.registration.showNotification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag,
        renotify: true,
        vibrate: [180, 90, 180],
        data: { url: targetUrl }
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = event.notification && event.notification.data ? event.notification.data.url : '/';
  const targetHref = sanitizeNotificationUrl(rawUrl);
  const parsed = new URL(targetHref);
  const targetPath = parsed.pathname + parsed.search + parsed.hash;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.focus().then((focused) => {
            try {
              (focused || client).postMessage({
                type: 'LUMINOUS_NAVIGATE',
                url: targetPath
              });
            } catch {
              // Ignore postMessage failure
            }
          });
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetHref);
      }
      return undefined;
    })
  );
});
