const CACHE_NAME = "kizi-other-shell-v13";
const CORE_ASSETS = [
  "/",
  "/favorites",
  "/read-later",
  "/assets/styles.css?v=20",
  "/assets/app.js?v=10",
  "/assets/reader.js?v=20",
  "/assets/icons/kizi-192.png",
  "/assets/icons/kizi-512.png",
  "/manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  // 1件でも失敗すると addAll 全体が失敗してSWが更新されなくなるため、個別に保存する
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(CORE_ASSETS.map((asset) => cache.add(asset))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith("kizi-") && name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => (await caches.match(request)) || caches.match("/"))
    );
    return;
  }

  // JS/CSSはネットワーク優先（旧版が端末に残り続けないようにする）。
  // オフライン時のみキャッシュへフォールバックする。
  if (/\.(?:js|css)$/.test(url.pathname)) {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((response) => {
          if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((response) => {
        if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
        return response;
      });
      return cached || network;
    })
  );
});
