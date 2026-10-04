/* Mini AI Service Worker — PWA kurulumu için */
const CACHE = "miniai-v2";
const CORE = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/mini-favicon.png"];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);
  // API isteklerini çevrimiçi olmaya zorla
  if (url.pathname.startsWith("/api/") || ev.request.method !== "GET") return;
  // SPA: önce ağ, olmazsa önbellek
  ev.respondWith(
    fetch(ev.request)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(ev.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(ev.request).then((m) => m || caches.match("/")))
  );
});
