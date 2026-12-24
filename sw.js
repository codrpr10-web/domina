const CACHE_VERSION = "regence-v2026-12-24-6";
const STATIC_ASSETS = ["./", "./index.html", "./manifest.json", "./icon-notif-v2.png"];

let notifPrefs = {
  task: true,
  punishment: true,
  reward: true,
  payment: true,
  points: true,
};

function buildTargetUrl(data = {}) {
  const params = new URLSearchParams();
  if (data.tab) params.set("tab", data.tab);
  if (data.subtab) params.set("subtab", data.subtab);
  if (data.filter) params.set("filter", data.filter);
  const query = params.toString();
  if (query) return `./?${query}`;
  return data.url || "./";
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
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
  let subtab = null;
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
      subtab = data.subtab || null;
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

  try {
    const parsedUrl = new URL(url, self.location.origin);
    tab = tab || parsedUrl.searchParams.get("tab");
    subtab = subtab || parsedUrl.searchParams.get("subtab");
    filter = filter || parsedUrl.searchParams.get("filter");
  } catch (_) {}

  const payloadData = { url, tab, subtab, filter, category };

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
  const deepLinkPayload = {
    url: targetUrl,
    tab: data.tab || null,
    subtab: data.subtab || null,
    filter: data.filter || null,
    category: data.category || "system",
  };

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          try {
            await client.focus();
          } catch (_) {}
          client.postMessage({ type: "DEEP_LINK", payload: deepLinkPayload });
          try {
            const current = new URL(client.url);
            const next = new URL(targetUrl, self.location.origin);
            if (current.search !== next.search && "navigate" in client) {
              await client.navigate(next.toString());
            }
          } catch (_) {}
          return;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
