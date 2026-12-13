const CACHE_PREFIX = "qiflow-shell-";
const CACHE_VERSION = "v10";
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/tokens.css",
  "./css/base.css",
  "./css/components.css",
  "./css/screens.css",
  "./js/app.js",
  "./js/store.js",
  "./js/data/ear-zones.js",
  "./js/data/ear-zones-index.json",
  "./js/data/tcm-dictionary.js",
  "./js/services/tcm-engine.js",
  "./js/services/camera-service.js",
  "./js/views/view-intake.js",
  "./js/views/view-diagnoses.js",
  "./js/views/view-hub.js",
  "./js/views/view-camera.js",
  "./js/views/view-analysis.js",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-192.svg",
  "./assets/icons/icon-512.svg",
  "./assets/icons/logo-mark.svg",
  "./assets/svg/ear-guide.svg",
  "./assets/svg/body-meridians.svg",
  "./assets/svg/ear-medium-light-skin-tone-svgrepo-com.svg",
  "./assets/svg/human-teeth-svgrepo-com.svg",
  "./assets/svg/hand-svgrepo-com.svg",
  "./assets/svg/human-foot-svgrepo-com.svg",
  "./assets/svg/ear-auricular-reflexology-zones-svg.svg",
  "./assets/ear-photo-placeholder-istockphoto-353x457.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(APP_SHELL.map((path) =>
        new Request(new URL(path, self.registration.scope), { cache: "reload" })
      ))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const requestUrl = new URL(request.url);

  if (request.method !== "GET" || requestUrl.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedShell = await caches.match(
          new URL("./index.html", self.registration.scope)
        );
        if (cachedShell) {
          return cachedShell;
        }
        throw new Error("Offline app shell is not available in the cache.");
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(async (cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })
  );
});
