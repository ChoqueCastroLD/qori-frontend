// Service worker: only for notifications. It doesn't cache pages, on purpose: a
// raffle page must always be the current one.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { /* malformed: show the generic one */ }
  event.waitUntil(self.registration.showNotification(d.title || "qori", {
    body: d.body || "Hay novedades en tus sorteos.",
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    image: d.image || undefined,
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const tab = tabs.find((c) => c.url === url) || tabs.find((c) => new URL(c.url).origin === self.location.origin);
    if (!tab) return self.clients.openWindow(url);
    await tab.focus();
    if (tab.url !== url) await tab.navigate(url).catch(() => self.clients.openWindow(url));
  })());
});
