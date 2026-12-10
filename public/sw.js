/**
 * Small Wins' service worker.
 *
 * The app is local-first: its data lives in OPFS and its writes never wait on a
 * network. The worker exists so the *shell* has the same property — an installed
 * app opens from the home screen with no connection, rather than showing the
 * browser's offline page over a log that was always available.
 *
 * **Install precaches the shell and its hashed assets.** The HTML is fetched
 * once, its `/assets/` URLs are read out of it, and each one is cached. That is
 * what makes the first offline launch work; caching only `/` would leave the
 * page with no JavaScript to boot.
 *
 * **Navigations are network-first.** A fresh deploy is picked up on the next
 * online launch, and an offline launch falls back to the cached shell — the
 * client router then resolves the requested path itself. Hashed assets are
 * cache-first, because their URL changes when their bytes do.
 *
 * **Cached responses are rewritten before storage.** A dev/preview server can
 * attach hop-by-hop headers (`connection`, `transfer-encoding`) and a `Vary:
 * Origin`; a synthesised navigation response carrying those is rejected by the
 * browser. Keeping only the representation headers makes a cached page behave
 * like a fetched one, and removing `Vary` makes the shell match regardless of
 * which request kind asks for it.
 *
 * Bump `VERSION` when the caching strategy or the precache list changes; the
 * old cache is deleted on activate.
 */

const VERSION = 'v2';
const CACHE = `small-wins-${VERSION}`;

const CORE = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
];

const DROPPED_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
  'vary',
]);

/** A response with only the headers a cached document or asset may carry. */
function sanitize(response) {
  const headers = new Headers();
  for (const [name, value] of response.headers) {
    const lower = name.toLowerCase();
    // Some runtimes expose the headers as an indexed list; those are not names.
    if (/^\d+$/.test(lower) || DROPPED_HEADERS.has(lower)) {
      continue;
    }
    headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function cacheResponse(cache, request, response) {
  if (response.ok) {
    await cache.put(request, sanitize(response.clone()));
  }
}

async function precache() {
  const cache = await caches.open(CACHE);

  const shell = await fetch('/', { cache: 'reload' });
  if (!shell.ok) {
    throw new Error('the shell could not be precached');
  }
  const html = await shell.clone().text();
  await cacheResponse(cache, '/', shell);

  await Promise.allSettled(
    CORE.filter((url) => url !== '/').map(async (url) => {
      const response = await fetch(url, { cache: 'reload' });
      await cacheResponse(cache, url, response);
    }),
  );

  const assets = new Set(
    [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]),
  );
  await Promise.allSettled(
    [...assets].map(async (asset) => {
      const response = await fetch(asset);
      await cacheResponse(cache, asset, response);
    }),
  );
}

/**
 * The cached shell as a document. Reading the body and constructing a new
 * response is deliberate: it strips whatever the server attached, so the
 * navigation loader accepts it.
 */
async function shellResponse() {
  const cache = await caches.open(CACHE);
  const hit = await cache.match('/', { ignoreVary: true });
  if (hit !== undefined) {
    return new Response(await hit.text(), {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }
  return new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><title>Small Wins</title><body><h1>Small Wins is offline.</h1><p>Open the app once with a connection to finish installing it.</p></body></html>',
    {
      status: 503,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    },
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    await cacheResponse(cache, request, response);
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached !== undefined) {
      return cached;
    }
    /**
     * A cached `/` document is the Calendar's server HTML, so serving it at
     * `/tasks` would hydrate the wrong route. A launch shortcut opened offline
     * lands on `/` instead — the app is one tap from the requested mode, which
     * is better than a hydration error. The installed app's own `start_url` is
     * `/`, so this path is only for deep links.
     */
    if (new URL(request.url).pathname !== '/') {
      return Response.redirect(new URL('/', self.location.origin).href, 302);
    }
    return shellResponse();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit !== undefined) {
    return hit;
  }
  const response = await fetch(request);
  await cacheResponse(cache, request, response);
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(cacheFirst(request));
  }
});
