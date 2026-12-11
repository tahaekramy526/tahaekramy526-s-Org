/* Enjaz Service Worker Push & Notification Handler */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'إنجاز — تذكير',
    body: 'كل يوم خطوة نحو الأفضل',
    url: '/',
    tag: 'enjaz-reminder',
    type: 'system',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag || 'enjaz-reminder',
    renotify: true,
    dir: 'auto',
    data: {
      url: payload.url || '/',
      type: payload.type || 'system',
      title: payload.title,
      body: payload.body,
    },
    actions: [
      { action: 'open', title: 'فتح إنجاز' },
      { action: 'snooze', title: 'تأجيل 15 د' },
    ],
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  event.notification.close();

  if (event.action === 'snooze') {
    event.waitUntil(
      new Promise((resolve) => {
        setTimeout(() => {
          self.registration
            .showNotification(data.title || 'إنجاز — تذكير مؤجل', {
              body: data.body || '',
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: 'enjaz-snoozed-' + Date.now(),
              data: { url: data.url || '/' },
            })
            .finally(resolve);
        }, 15 * 60 * 1000);
      })
    );
    return;
  }

  const targetUrl = data.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client && targetUrl !== '/') {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
