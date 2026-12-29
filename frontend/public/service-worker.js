/**
 * Keeps the app's own files available offline. It never touches /api/, so
 * private data is not left behind for the next person on a shared device.
 */
const CACHE = 'geotend-app-v2';
const SHELL = '/';
const EXTRAS = ['/manifest.json', '/logo.svg'];

/** Save the page and the script and style files it names; drop old builds. */
async function saveShell(response) {
  const html = await response.clone().text();
  const assets = [...new Set(html.match(/\/assets\/[\w.-]+/g) ?? [])];
  const cache = await caches.open(CACHE);
  await cache.addAll(assets);
  await cache.put(SHELL, response);
  const keep = new Set([SHELL, ...EXTRAS, ...assets]);
  for (const request of await cache.keys()) {
    if (!keep.has(new URL(request.url).pathname)) await cache.delete(request);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(EXTRAS);
    await saveShell(await fetch(SHELL, { cache: 'no-cache' }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Earlier versions cached API responses. Remove them.
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/^\/(api|admin|static)\//.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    // Network first, so a new release is never hidden by the cache.
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) event.waitUntil(saveShell(response.clone()).catch(() => {}));
        return response;
      } catch {
        return (await caches.match(SHELL)) ?? Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/assets/') || EXTRAS.includes(url.pathname)) {
    event.respondWith((async () => (await caches.match(request)) ?? fetch(request))());
  }
});
