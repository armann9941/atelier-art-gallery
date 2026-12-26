const SHELL_CACHE = "atelier-shell-v2";
const IMAGE_CACHE = "atelier-images-v1";
const SHELL_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/atelier-icon.svg",
  "./css/style.css",
  "./js/app.js",
  "./js/api.js",
  "./js/config.js"
];
const MAX_CACHED_IMAGES = 40;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith("atelier-") && ![SHELL_CACHE, IMAGE_CACHE].includes(key))
        .map((key) => caches.delete(key))
    ))
  );
  self.clients.claim();
});

async function cacheImage(request) {
  const cache = await caches.open(IMAGE_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok || response.type === "opaque") {
      await cache.put(request, response.clone());
      const keys = await cache.keys();
      if (keys.length > MAX_CACHED_IMAGES) await cache.delete(keys[0]);
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (event.request.destination === "image" && /^https?:/.test(event.request.url)) {
    event.respondWith(cacheImage(event.request));
    return;
  }
  if (new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(async () => (await caches.match("./index.html")) || Response.error())
    );
    return;
  }
  event.respondWith(
    fetch(event.request).then(async (response) => {
      if (response.ok) {
        const cache = await caches.open(SHELL_CACHE);
        await cache.put(event.request, response.clone());
      }
      return response;
    }).catch(async () => (await caches.match(event.request)) || Response.error())
  );
});
