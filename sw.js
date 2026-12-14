const CACHE_PREFIX = "qiflow-shell-";
const CACHE_VERSION = "v11";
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

const SHELL_URLS = new Set(
  APP_SHELL.map((path) => new URL(path, self.registration.scope).href)
);
const INDEX_URL = new URL("./index.html", self.registration.scope).href;
const ROOT_PATH = new URL("./", self.registration.scope).pathname;
const INDEX_PATH = new URL("./index.html", self.registration.scope).pathname;

async function validateShellResponse(response, url) {
  if (response.status !== 200 || response.redirected) {
    throw new Error(`Invalid app-shell response for ${url}: HTTP ${response.status}.`);
  }

  const pathname = new URL(url).pathname;
  const contentType = (response.headers.get("content-type") || "")
    .split(";")[0].trim().toLowerCase();
  let allowedTypes;
  if (pathname === ROOT_PATH || pathname.endsWith(".html")) {
    allowedTypes = ["text/html"];
  } else if (pathname.endsWith(".js")) {
    allowedTypes = ["application/javascript", "text/javascript"];
  } else if (pathname.endsWith(".css")) {
    allowedTypes = ["text/css"];
  } else if (pathname.endsWith(".json")) {
    allowedTypes = ["application/json", "application/manifest+json"];
  } else if (pathname.endsWith(".svg")) {
    allowedTypes = ["image/svg+xml"];
  } else if (pathname.endsWith(".png")) {
    allowedTypes = ["image/png"];
  } else if (pathname.endsWith(".jpg")) {
    allowedTypes = ["image/jpeg"];
  } else {
    throw new Error(`Unknown app-shell content type for ${url}.`);
  }

  if (!allowedTypes.includes(contentType)) {
    throw new Error(`Unexpected app-shell content type for ${url}: ${contentType || "(missing)"}.`);
  }

  const body = await response.clone().arrayBuffer();
  if (body.byteLength === 0) {
    throw new Error(`Empty app-shell response for ${url}.`);
  }

  if (pathname.endsWith(".json")) {
    JSON.parse(new TextDecoder().decode(body));
  } else if (contentType === "text/html") {
    const text = new TextDecoder().decode(body);
    if (!/<html(?:\s|>)/i.test(text) || !/<\/html\s*>/i.test(text)) {
      throw new Error(`Invalid app-shell HTML for ${url}.`);
    }
  } else if (contentType === "image/svg+xml") {
    const text = new TextDecoder().decode(body);
    if (!/<svg(?:\s|>)/i.test(text) || !/<\/svg\s*>/i.test(text)) {
      throw new Error(`Invalid app-shell SVG for ${url}.`);
    }
  }
}

async function cachedShellResponse(url) {
  const cache = await caches.open(CACHE_NAME);
  const response = await cache.match(url);
  if (!response) {
    throw new Error(`App-shell resource is missing from ${CACHE_NAME}: ${url}.`);
  }
  await validateShellResponse(response, url);
  return response;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const entries = await Promise.all(APP_SHELL.map(async (path) => {
        const request = new Request(new URL(path, self.registration.scope), { cache: "reload" });
        const response = await fetch(request);
        await validateShellResponse(response, request.url);
        return [request, response];
      }));
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(entries.map(([request, response]) => cache.put(request, response)));
    })()
  );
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
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const requestUrl = new URL(request.url);

  if (request.method !== "GET" || requestUrl.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate" &&
      (requestUrl.pathname === ROOT_PATH || requestUrl.pathname === INDEX_PATH)) {
    event.respondWith(
      (async () => {
        const cachedShell = await cachedShellResponse(INDEX_URL);
        try {
          const response = await fetch(request);
          await validateShellResponse(response, INDEX_URL);
          if (await response.clone().text() === await cachedShell.clone().text()) {
            return response;
          }
          console.warn("QiFlow received a different shell version; using the active cached version.");
        } catch (error) {
          console.warn("QiFlow could not load a valid online shell; using the cached version.", error);
        }
        return cachedShell;
      })()
    );
    return;
  }

  if (SHELL_URLS.has(request.url)) {
    event.respondWith(cachedShellResponse(request.url));
  }
});
