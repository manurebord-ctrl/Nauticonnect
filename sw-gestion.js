/* Nauti Gestion – service worker (déc. 2026) : une seule notification silencieuse « À traiter »,
   pour allumer la pastille sur l'icône de Nauti Gestion. Pas de cache : Nauti Gestion se charge toujours en direct. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || "À traiter dans Nauti Gestion", {
    body: d.body || "", icon: "gestion-192.png?v=2", badge: "badge-96.png?v=2", tag: "gestion", silent: true, renotify: false, data: {} }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL("gestion.html", self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.indexOf("gestion.html") >= 0) { return w.focus(); }
    return clients.openWindow(url);
  }));
});
