const CACHE_NAME = "kart-data-shell-v3";
const PRECACHE = ["/", "/zh/setup-guide", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
  // Let existing clients finish on their current worker. Never force a mid-session update.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("kart-data-") && key !== CACHE_NAME).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Scope all reads to this build. A waiting worker's newer cache must never supply its HTML.
    const cached = await cache.match(event.request);
    if (cached) return cached;
    if (event.request.destination === "document") {
      // Static export precaches the .html file while the public link uses a clean URL.
      const route = requestUrl.pathname.replace(/\/$/, "");
      const exported = route && (await cache.match(route) || await cache.match(`${route}.html`));
      if (exported) return exported;
      const shell = await cache.match("/");
      if (shell) return shell;
    }
    const response = await fetch(event.request);
    if (response.ok) event.waitUntil(cache.put(event.request, response.clone()).catch(() => undefined));
    return response;
  })());
});
