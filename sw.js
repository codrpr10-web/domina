const CACHE_NAME = 'regence-cache-v16';
const VALID_TABS = new Set(['home', 'tasks', 'rewards', 'wheel', 'goddess_space', 'accounting', 'payments']);
const VALID_SUBTABS = new Set(['payments', 'wishlist', 'dates']);

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
];

let notifPrefs = {
  task: true,
  punishment: true,
  reward: true,
  payment: true,
  points: true,
};

function normalizeCategory(raw) {
  const cat = String(raw || '').toLowerCase().trim();
  if (cat.includes('task') || cat.includes('tâche')) return 'task';
  if (cat.includes('punish') || cat.includes('roue')) return 'punishment';
  if (cat.includes('reward') || cat.includes('récompense') || cat.includes('achat')) return 'reward';
  if (cat.includes('pay') || cat.includes('tribut')) return 'payment';
  if (cat.includes('point')) return 'points';
  return 'system';
}

function buildTargetUrl(data = {}) {
  const params = new URLSearchParams();
  if (data.tab && VALID_TABS.has(data.tab)) params.set('tab', data.tab);
  if (data.subtab && VALID_SUBTABS.has(data.subtab)) params.set('subtab', data.subtab);
  if (data.filter) params.set('filter', String(data.filter));
  if ([...params.keys()].length > 0) return `./?${params.toString()}`;
  return data.url || './';
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          return res;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

self.addEventListener('message', (event) => {
  if (event?.data?.type === 'NOTIF_PREFS' && event.data.prefs) {
    notifPrefs = { ...notifPrefs, ...event.data.prefs };
  }
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'Régence', body: event.data ? event.data.text() : '' };
  }

  const category = normalizeCategory(payload.category || payload.type);
  if (category !== 'system' && notifPrefs[category] === false) return;

  const title = payload.title || 'Régence';
  const targetUrl = buildTargetUrl(payload);
  const options = {
    body: payload.body || '',
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: payload.tag || `regence-${category}`,
    renotify: true,
    data: {
      url: targetUrl,
      tab: payload.tab || null,
      subtab: payload.subtab || null,
      filter: payload.filter || null,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = new URL(data.url || './', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.postMessage({
            type: 'DEEP_LINK',
            payload: {
              tab: data.tab || null,
              subtab: data.subtab || null,
              filter: data.filter || null,
            },
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
