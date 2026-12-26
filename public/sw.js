// Keeps opened tickets and the door screen working without a connection.
// Nothing else on the site is stored.
const CACHE = 'badgeline-1';
const KEPT = /^\/(ticket\/|door$|demo\/door$)/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const { keep } = event.data ?? {};
  if (!Array.isArray(keep)) return;
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      const results = await Promise.all(
        keep.map(async (url) => {
          try {
            const response = await fetch(url, { credentials: 'same-origin' });
            if (!response.ok || response.redirected) return false;
            await cache.put(url, response);
            return true;
          } catch {
            return false;
          }
        })
      );
      event.ports[0]?.postMessage(results[0] ? 'kept' : 'failed');
    })
  );
});

async function page(request) {
  const cache = await caches.open(CACHE);
  const { pathname } = new URL(request.url);
  try {
    // A venue network can hang for a minute, which is as bad as none.
    const response = await fetch(request, { signal: AbortSignal.timeout(6000) });
    if (response.ok && !response.redirected) await cache.put(pathname, response.clone());
    return response;
  } catch {
    return (
      (await cache.match(pathname)) ??
      new Response(
        '<!doctype html><meta name="viewport" content="width=device-width"><title>No connection</title><body style="font:18px/1.5 sans-serif;padding:24px;background:#fbf9f2;color:#2e1a10"><h1>No connection</h1><p>This page wasn’t opened on this phone before, so it isn’t stored here. At the door, you can say your name instead.</p>',
        { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } }
      )
    );
  }
}

async function part(event) {
  const cache = await caches.open(CACHE);
  const url = new URL(event.request.url);
  const key = url.pathname + url.search;
  // Files with a hash in the name never change.
  if (url.pathname.startsWith('/assets/')) {
    const stored = await cache.match(key);
    if (stored) return stored;
  }
  try {
    const response = await fetch(event.request);
    const client = await self.clients.get(event.clientId);
    if (response.ok && client && KEPT.test(new URL(client.url).pathname))
      await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const stored = await cache.match(key);
    if (stored) return stored;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') {
    if (KEPT.test(url.pathname)) event.respondWith(page(request));
    return;
  }
  if (['script', 'style', 'font', 'image', 'worker', 'manifest', ''].includes(request.destination)) {
    if (/^\/(_serverFn|api)\//.test(url.pathname)) return;
    event.respondWith(part(event));
  }
});
