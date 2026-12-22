// MedFund service worker: makes the site installable and keeps working on a weak connection.
// Change VERSION whenever this file changes, so old caches are cleared.
const VERSION = "v1";
const STATIC = `medfund-static-${VERSION}`;
const PAGES = `medfund-pages-${VERSION}`;
const IMAGES = `medfund-images-${VERSION}`;
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png"];

// Pages with someone's own data (orders, prescriptions, admin) are never saved on the phone
const PRIVATE = ["/admin", "/pharmacy", "/orders", "/checkout", "/cart", "/profile", "/notifications", "/login", "/signup"];
const isPrivate = (path) => PRIVATE.some((p) => path === p || path.startsWith(`${p}/`));

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith("medfund-") && !n.endsWith(VERSION)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// The page asks the new version to take over when the person taps "Refresh"
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // live data always comes from the server

  // Pages: try the internet first; if there's none, show the saved copy or the offline page
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !isPrivate(url.pathname)) {
            const copy = response.clone();
            caches.open(PAGES).then((cache) => cache.put(request, copy)).then(() => trim(PAGES, 30));
          }
          return response;
        })
        .catch(async () => (!isPrivate(url.pathname) && (await caches.match(request))) || caches.match(OFFLINE_URL)),
    );
    return;
  }

  // Next.js build files have the version in their name, so a saved copy is always right
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (saved) =>
          saved ||
          fetch(request).then((response) => {
            const copy = response.clone();
            if (response.ok) caches.open(STATIC).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
    return;
  }

  // Pictures: show the saved one straight away and refresh it in the background
  if (request.destination === "image" && (url.pathname.startsWith("/medicine-images/") || url.pathname.startsWith("/icons/"))) {
    event.respondWith(
      caches.open(IMAGES).then(async (cache) => {
        const saved = await cache.match(request);
        const fresh = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone()).then(() => trim(IMAGES, 80));
            return response;
          })
          .catch(() => saved);
        return saved || fresh;
      }),
    );
  }
});