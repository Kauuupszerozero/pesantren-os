/* Listener Web Push untuk popup notifikasi saat APK sedang ditutup */
self.addEventListener("push", (event) => {
  let payload = {
    title: "PESANTREN OS",
    body: "Anda memiliki notifikasi baru.",
    url: "/notifikasi",
    tag: "pesantrenos-notif",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    vibrate: [200, 100, 200],
    tag: payload.tag || "pesantrenos-notif",
    renotify: true,
    requireInteraction: false,
    data: {
      url: payload.url || "/notifikasi",
    },
  };

  event.waitUntil(
    self.registration.showNotification(payload.title || "PESANTREN OS", options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/notifikasi";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ("focus" in client) {
            client.navigate(targetUrl).catch(() => {});
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
