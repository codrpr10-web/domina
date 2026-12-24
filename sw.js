const CACHE_VERSION = "regence-v2026-12-24-4";
const STATIC_ASSETS = ["./", "./index.html", "./manifest.json", "./icon-notif-v2.png"];

let notifPrefs = {
  task: true,
  punishment: true,
  reward: true,
  payment: true,
  points: true,
};

function buildTargetUrl(data = {}) {
  if (data.url) return data.url;
  const params = new URLSearchParams();
  if (data.tab) params.set("tab", data.tab);
  if (data.filter) params.set("filter", data.filter);
  const query = params.toString();
  return query ? `./?${query}` : "./";
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (!event.data) return;

  if (event.data.type === "NOTIF_PREFS" && event.data.prefs) {
    notifPrefs = { ...notifPrefs, ...event.data.prefs };
  }

  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

self.addEventListener("push", (event) => {
  let title = "Régence";
  let body = "Nouvelle notification";
  let tag = "regence-push";
  let url = "./";
  let tab = null;
  let filter = null;
  let icon = "./icon-notif-v2.png";
  let category = "system";

  if (event.data) {
    try {
      const data = event.data.json();
      title = data.title || title;
      body = data.body || body;
      tag = data.tag || tag;
      url = data.url || url;
      tab = data.tab || null;
      filter = data.filter || null;
      icon = data.icon || icon;
      category =
        data.category ||
        (typeof tag === "string" && tag.startsWith("regence-") ? tag.replace("regence-", "") : "system");
    } catch (e) {
      body = event.data.text() || body;
    }
  }

  if (notifPrefs[category] === false) {
    return;
  }

  const payloadData = { url, tab, filter, category };

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      tag,
      renotify: true,
      data: payloadData,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = buildTargetUrl(data);

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.postMessage({
            type: "DEEP_LINK",
            payload: { ...data, url: targetUrl },
          });
          if ("navigate" in client) {
            client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
