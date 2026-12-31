// [CACHE PWA] Incrémenter à chaque déploiement majeur pour purger les anciens caches
const CACHE_NAME = 'regence-cache-v53';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './icon-notif-v2.png',
];

// [INDEXEDDB] Persistance des préférences de notification côté Service Worker
const DB_NAME = 'regence_sw_db';
const STORE_NAME = 'prefs';
const PREFS_KEY = 'notif_prefs';

const DEFAULT_PREFS = {
  task: true,
  punishment: true,
  reward: true,
  payment: true,
  points: true,
};

let notifPrefs = { ...DEFAULT_PREFS };

function openPrefsDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in self)) return resolve(null);
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function savePrefsToIdb(prefs) {
  try {
    const db = await openPrefsDb();
    if (!db) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(prefs, PREFS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (_) {}
}

async function loadPrefsFromIdb() {
  try {
    const db = await openPrefsDb();
    if (!db) return notifPrefs;
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(PREFS_KEY);
      req.onsuccess = () => {
        const merged = { ...DEFAULT_PREFS, ...(req.result || {}) };
        notifPrefs = merged;
        resolve(merged);
      };
      req.onerror = () => resolve(notifPrefs);
    });
  } catch (_) {
    return notifPrefs;
  }
}

// [LIFECYCLE] Installation & pré-cache des assets critiques
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

// [LIFECYCLE] Purge des anciens caches + chargement préférences + prise de contrôle
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await loadPrefsFromIdb();
      await self.clients.claim();
    })()
  );
});

// [MESSAGES] Réception des préférences de notif & mise à jour forcée optionnelle
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'NOTIF_PREFS' && data.prefs && typeof data.prefs === 'object') {
    notifPrefs = { ...DEFAULT_PREFS, ...data.prefs };
    event.waitUntil(savePrefsToIdb(notifPrefs));
  }
});

// [FETCH] Network-first pour HTML, cache-first avec mise en cache pour les assets locaux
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
      (async () => {
        try {
          const response = await fetch(event.request);
          if (response && response.ok) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy))
            );
          }
          return response;
        } catch (_) {
          return (await caches.match('./index.html')) || Response.error();
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      try {
        const response = await fetch(event.request);
        if (response && response.ok) {
          const copy = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy))
          );
        }
        return response;
      } catch (_) {
        return Response.error();
      }
    })()
  );
});

// [PUSH] Affichage des notifications filtrées par catégorie utilisateur
self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (_) {
      payload = { body: event.data.text() };
    }
  }

  const category = String(payload.category || 'system').trim().toLowerCase();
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
    (async () => {
      const prefs = await loadPrefsFromIdb();
      if (category !== 'system' && prefs[category] === false) {
        return;
      }
      await self.registration.showNotification(title, {
        body,
        icon: payload.icon || './icon-notif-v2.png',
        badge: payload.badge || './icon-notif-v2.png',
        tag: payload.tag || 'regence-notif',
        renotify: true,
        data,
      });
    })()
  );
});

// [DEEP-LINK] Focus ou ouverture de l'app au clic sur une notification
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
              url: info.url || './',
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
