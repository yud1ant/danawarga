/* global clients */

const BUILD_ID = '__DANAWARGA_BUILD_ID__';
const CACHE_NAME = `danawarga-pwa-${BUILD_ID}`;
const DEFAULT_URL = '/home';
const OFFLINE_URL = '/offline.html';
const NAVIGATION_TIMEOUT_MS = 2000;
const APP_SHELL = [
  '/',
  '/offline.html',
  '/manifest.json',
  '/manifest-sinoman.json',
  '/logo-danawarga-192.png',
  '/logo-danawarga-512.png',
  '/logo-sinoman-192.png',
  '/logo-sinoman-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  const type = event.data?.type;
  if (type === 'DANAWARGA_SKIP_WAITING') {
    event.waitUntil(self.skipWaiting());
    return;
  }
  if (type === 'DANAWARGA_CLEAR_OLD_CACHES') {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)));
    })());
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  // Media playback can use normal or byte-range requests. Let the browser
  // stream media directly so the service worker never turns audio into ERR_FAILED.
  if (
    event.request.headers.has('range')
    || event.request.destination === 'audio'
    || event.request.destination === 'video'
    || /\.(mp3|m4a|wav|ogg|mp4|webm)$/i.test(requestUrl.pathname)
  ) {
    return;
  }

  // File build Vite di /assets/ memakai nama ber-hash (isinya tidak pernah berubah
  // untuk nama yang sama), jadi aman diambil dari cache dulu. Build baru = nama baru.
  if (requestUrl.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok && response.status === 200) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(event.request, response.clone());
      }
      return response;
    })());
    return;
  }

  if (event.request.mode === 'navigate') {
    // Tetap utamakan jaringan, tapi kalau sinyal lemot (> NAVIGATION_TIMEOUT_MS)
    // tampilkan halaman dari cache dulu; hasil jaringan tetap disimpan untuk berikutnya.
    const networkFetch = (async () => {
      const response = await fetch(event.request);
      if (response.ok && response.status === 200 && requestUrl.pathname === '/') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put('/', response.clone());
      }
      return response;
    })();
    event.waitUntil(networkFetch.catch(() => undefined));
    event.respondWith((async () => {
      let timeoutId;
      const timeout = new Promise(resolve => {
        timeoutId = setTimeout(() => resolve(null), NAVIGATION_TIMEOUT_MS);
      });
      try {
        const response = await Promise.race([networkFetch, timeout]);
        if (response) return response;
        const cachedShell = await caches.match('/');
        return cachedShell || await networkFetch;
      } catch {
        return (await caches.match('/')) || caches.match(OFFLINE_URL);
      } finally {
        clearTimeout(timeoutId);
      }
    })());
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(event.request);
      if (response.ok && response.status === 200) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(event.request, response.clone());
      }
      return response;
    } catch {
      return (await caches.match(event.request)) || Response.error();
    }
  })());
});

self.addEventListener('push', event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {
      title: 'DanaWarga',
      body: event.data ? event.data.text() : 'Ada notifikasi baru.',
    };
  }

  const title = data.title || 'DanaWarga';
  const options = {
    body: data.body || 'Ada notifikasi baru.',
    icon: data.icon || '/logo-danawarga-192.png',
    badge: data.badge || '/logo-danawarga-192.png',
    tag: data.tag || data.type || 'danawarga-notification',
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url: data.url || DEFAULT_URL,
    },
  };

  event.waitUntil((async () => {
    if ('setAppBadge' in navigator) {
      try {
        await navigator.setAppBadge(data.badgeCount || 1);
      } catch {
        // Badge support can vary by device; notification should still appear.
      }
    }
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  const targetUrl = new URL(event.notification.data?.url || DEFAULT_URL, self.location.origin).href;

  event.waitUntil((async () => {
    if ('clearAppBadge' in navigator) {
      try {
        await navigator.clearAppBadge();
      } catch {
        // Opening the notification must not fail if badge clearing is unavailable.
      }
    }

    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) return client.navigate(targetUrl);
        return;
      }
    }
    return clients.openWindow(targetUrl);
  })());
});
