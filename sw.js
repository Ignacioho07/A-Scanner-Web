/* Static allowlist only: no API, Firebase, authorization, images of user data or runtime responses. */
const CACHE = "a-scanner-shell-v81-private3";
const ASSETS = [
  "offline.html",
  "app-shell.css",
  "ui.js",
  "radar-app.js",
  "app-controller.js",
  "push.js",
  "beta-push.js",
  "pwa.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "manifest.webmanifest",
];
const allowed = new Set(
  ASSETS.map((p) => new URL(p, self.registration.scope).href),
);
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("a-scanner-shell-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    request.headers.has("authorization") ||
    new URL(request.url).origin !== self.location.origin
  )
    return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("offline.html")));
    return;
  }
  if (allowed.has(request.url))
    event.respondWith(
      fetch(request).then(response=>response.ok?response:caches.match(request).then(cached=>cached||response)).catch(()=>caches.match(request).then(cached=>cached||Response.error())),
    );
});
// Retain explicit update message support for older installed versions.
self.addEventListener("message",event=>{if(event.data?.type==="SKIP_WAITING")self.skipWaiting();});
// FCM data-only payloads. Fixed generic lock-screen copy; private metrics are fetched only after login.
self.addEventListener("push", (event) => {
  let payload;
  try {
    payload = event.data.json();
  } catch {
    return;
  }
  if (!["ASCANNER_ALERT","ASCANNER_TEST"].includes(payload?.data?.kind)) return;
  const id=/^[a-f0-9]{32}$/.test(payload.data.alertId || "")?payload.data.alertId:null;
  const url=new URL(`radar.html#alertas${id?`?alert=${id}`:""}`,self.registration.scope).href;
  event.waitUntil(
    self.registration.showNotification(payload.data.kind==="ASCANNER_TEST"?"A-Scanner · Prueba de aviso":"A-Scanner · Nueva señal verificada", {
      body: payload.data.kind==="ASCANNER_TEST"?"Prueba técnica: no es una alerta de mercado.":"Abrí la app para consultar los detalles y la hora de la señal.",
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
        tag: id?`a-scanner-${id}`:"a-scanner-test",
        data: {url,alertId:id},
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const id=/^[a-f0-9]{32}$/.test(event.notification.data?.alertId || "")?event.notification.data.alertId:null;
  const url = new URL(`radar.html#alertas${id?`?alert=${id}`:""}`, self.registration.scope).href;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (tabs) => {
        const tab = tabs.find((t) => t.url.startsWith(self.registration.scope));
        if (tab) {
          await tab.navigate(url);
          return tab.focus();
        }
        return self.clients.openWindow(url);
      }),
  );
});
