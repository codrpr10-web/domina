let notifPrefs = {
  task: true,
  punishment: true,
  reward: true,
  payment: true,
  points: true,
};

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "NOTIF_PREFS" && event.data.prefs) {
    notifPrefs = { ...notifPrefs, ...event.data.prefs };
  }
});

self.addEventListener("push", (event) => {
  let title = "Régence";
  let body = "Nouvelle notification";
  let tag = "regence-push";
  let url = "./";
  let icon = "./icon-notif-v2.png";
  let category = "system";

  if (event.data) {
    try {
      const data = event.data.json();
      title = data.title || title;
      body = data.body || body;
      tag = data.tag || tag;
      url = data.url || url;
      icon = data.icon || icon;
      category = data.category || (typeof tag === "string" && tag.startsWith("regence-") ? tag.replace("regence-", "") : "system");
    } catch (e) {
      body = event.data.text() || body;
    }
  }

  if (notifPrefs[category] === false) {
    return;
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      tag,
      renotify: true,
      data: { url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "./";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
