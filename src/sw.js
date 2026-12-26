/* global files,cacheName */
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(files))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("pace-") && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin || event.request.method !== "GET") return;
  event.respondWith(
    caches.open(cacheName).then(async (cache) => {
      const request =
        event.request.mode === "navigate"
          ? new URL("./index.html", self.registration.scope)
          : event.request;
      return (await cache.match(request)) ?? fetch(event.request);
    }),
  );
});
