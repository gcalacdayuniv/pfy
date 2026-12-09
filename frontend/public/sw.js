const VERSION = "moto-v3";
const SHELL_CACHE = `shell-${VERSION}`;
const DATA_CACHE = `data-${VERSION}`;
const SHELL = ["/", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => Promise.all(SHELL.map(url => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== SHELL_CACHE && k !== DATA_CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(request, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function withCacheFlag(response) {
  const headers = new Headers(response.headers);
  headers.set("X-From-Cache", "1");
  return new Response(await response.blob(), { status: response.status, statusText: response.statusText, headers });
}

async function networkFirstApi(request) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const fresh = await fetchWithTimeout(request, 6000);
    if (fresh.ok) cache.put("/api", fresh.clone());
    return fresh;
  } catch (err) {
    const cached = await cache.match("/api");
    if (cached) return withCacheFlag(cached);
    return new Response(JSON.stringify({ error: "You are offline and no saved data exists yet." }), {
      status: 503,
      headers: { "Content-Type": "application/json" }
    });
  }
}

async function networkFirstPage(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cachedPage = await cache.match("/");
  try {
    const fresh = cachedPage ? await fetchWithTimeout(request, 4000) : await fetch(request);
    if (fresh.ok && !fresh.redirected) cache.put("/", fresh.clone());
    return fresh;
  } catch (err) {
    return cachedPage || Response.error();
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(res => { if (res.ok) cache.put(request, res.clone()); return res; })
    .catch(() => null);
  return cached || (await network) || Response.error();
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has("vcheck")) return;

  if (url.pathname === "/api") {
    event.respondWith(networkFirstApi(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  } else {
    event.respondWith(staleWhileRevalidate(request));
  }
});
