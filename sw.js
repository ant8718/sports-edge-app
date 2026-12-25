// Keeps the app shell available offline; data always comes fresh from the database.
const CACHE = "edge-v154";
const SHELL = ["./", "index.html", "app.js", "config.js", "countries.js", "manifest.webmanifest", "icon-192.png", "record.html", "record.js",
  ...["sportsbet", "pointsbetau", "ladbrokes_au", "neds", "tab", "unibet", "betr_au"].map(b => `books/${b}.png`)];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks =>
  Promise.all(ks.filter(k => k !== CACHE && k !== "alert-stash").map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;           // database calls go straight to the network
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});

self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch (_) { d = { title: "Sports Edge", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Sports Edge", { body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    const url = (e.notification.data && e.notification.data.url) || "./";
    // Leave the link where the app can find it when it wakes (iPhone may not deliver the message below).
    const stash = caches.open("alert-stash").then(c => c.put("./__alert", new Response(JSON.stringify({ url, t: Date.now() }), { headers: { "Content-Type": "application/json" } })));
    return stash.catch(() => {}).then(() => {
      for (const w of ws) { if ("focus" in w) { w.postMessage({ type: "alert", url }); return w.focus(); } }
      return clients.openWindow(url);
    });
  }));
});
