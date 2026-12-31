// Service worker for Tamaphony. It caches the app shell, icons and all sprites
// so the game can open and grow while offline.
const CACHE = "tamaphony-v59";
const CORE = [
  "./",
  "./lcd-demo.html",
  "./android.html",
  "./rules.js",
  "./simulation.js",
  "./save_files.js",
  "./sfx.js",
  "./manifest.webmanifest",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    // manifest.json lists every sprite, so cache them all in small batches.
    const manifest = await (await fetch("./manifest.json")).json();
    const sprites = manifest.sprites.map((s) => "./" + s.file);
    for (let i = 0; i < sprites.length; i += 20) {
      await cache.addAll(sprites.slice(i, i + 20));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Pages: try the network first (fresh HTML), then fall back to the cached shell.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cachedShell = async () =>
        (await cache.match(request)) ||
        (await cache.match("./lcd-demo.html")) ||
        (await cache.match("./"));
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          await cache.put(request, response.clone());
          return response;
        }
      } catch (e) { /* offline: use the cache */ }
      return (await cachedShell()) || Response.error();
    })());
    return;
  }

  // Assets: cache first, then network, and keep the cache fresh.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) await cache.put(request, response.clone());
      return response;
    } catch (e) {
      return Response.error();
    }
  })());
});
