const CACHE_NAME = 'regence-cache-v17';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './icon-notif-v2.png',
];

let notifPrefs = {
  task: true,
  punishment: true,
  reward: true,
  payment: true,
  points: true,
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;
  if (data.type === 'NOTIF_PREFS' && data.prefs && typeof data.prefs === 'object') {
    notifPrefs = { ...notifPrefs, ...data.prefs };
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isHtmlRequest =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html');

  if (isHtmlRequest) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (_) {
      payload = { body: event.data.text() };
    }
  }

  const category = payload.category || 'system';
  if (category !== 'system' && notifPrefs[category] === false) {
    return;
  }

  const title = payload.title || 'Régence';
  const body = payload.body || 'Nouvelle notification.';
  const data = {
    url: payload.url || './',
    tab: payload.tab || null,
    subtab: payload.subtab || null,
    filter: payload.filter || null,
    category,
  };

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: payload.icon || './icon-notif-v2.png',
      badge: payload.badge || './icon-notif-v2.png',
      tag: payload.tag || 'regence-notif',
      renotify: true,
      data,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const info = event.notification.data || {};
  const params = new URLSearchParams();
  if (info.tab) params.set('tab', info.tab);
  if (info.subtab) params.set('subtab', info.subtab);
  if (info.filter) params.set('filter', info.filter);
  const targetUrl = params.toString() ? `./?${params.toString()}` : (info.url || './');

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'DEEP_LINK',
            payload: {
              tab: info.tab || null,
              subtab: info.subtab || null,
              filter: info.filter || null,
            },
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
