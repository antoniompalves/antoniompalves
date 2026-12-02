// Caches the app shell so it opens instantly; API calls always go to the network.
const SHELL = "gohan-v76";
const ASSETS = ["/", "/static/app.js", "/static/motion.js", "/static/social.js", "/static/timers.js", "/static/handsfree.js", "/static/app.css", "/static/manifest.webmanifest", "/static/icon.svg"];
self.addEventListener("install", e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Versioned assets (?v=...) never change: serve from cache, fetch once.
  if (url.pathname.startsWith("/static/") && (url.searchParams.has("v") || url.pathname.startsWith("/static/demo/"))) {
    e.respondWith(caches.open(SHELL).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  // The page itself: network first (to pick up new versions) but never wait more than 3 s on a slow server.
  if (url.pathname === "/" || url.pathname.startsWith("/static/")) {
    const key = url.pathname === "/" ? "/" : e.request;
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fallback = setTimeout(async () => { const hit = await caches.match(key); if (hit && !done) { done = true; resolve(hit); } }, 3000);
      fetch(e.request, { cache: "no-cache" }).then(r => {
        if (r.ok) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(key, copy)); }
        if (!done) { done = true; clearTimeout(fallback); resolve(r); }
      }).catch(async () => { if (!done) { done = true; clearTimeout(fallback); resolve((await caches.match(key)) || Response.error()); } });
    }));
  }
});

// ---------------------------------------------------------------- push notifications
self.addEventListener("push", e => {
  let msg = {};
  try { msg = e.data ? e.data.json() : {}; } catch { msg = { title: "Gohan", body: e.data?.text() }; }
  const opts = {
    body: msg.body || "",
    icon: "/static/icon-192.png",
    badge: "/static/badge-72.png",          // monochrome glyph for Android's status bar
    tag: msg.tag,                           // same tag replaces the previous notification
    renotify: !!msg.tag,
    image: msg.image,                       // cook photos (Android/desktop; iOS ignores)
    data: { url: msg.url || "/" },
    lang: "pt-PT",
  };
  e.waitUntil(Promise.all([
    self.registration.showNotification(msg.title || "Gohan", opts),
    // badge on the Home Screen icon where supported (iOS 16.4+ web apps, Chromium)
    self.navigator.setAppBadge ? self.registration.getNotifications().then(n => self.navigator.setAppBadge(n.length + 1)).catch(() => {}) : null,
  ]));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const win = wins.find(w => new URL(w.url).origin === self.location.origin);
    if (win) {
      await win.focus();
      win.postMessage({ type: "navigate", url: target });   // the page routes itself (hash change)
      return;
    }
    await self.clients.openWindow(target);
  })());
});

// Browsers may rotate subscriptions; re-register with the server when that happens.
self.addEventListener("pushsubscriptionchange", e => {
  e.waitUntil((async () => {
    const sub = e.newSubscription || await self.registration.pushManager.subscribe(e.oldSubscription.options);
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    clients.forEach(c => c.postMessage({ type: "resubscribe", subscription: sub.toJSON() }));
  })());
});
