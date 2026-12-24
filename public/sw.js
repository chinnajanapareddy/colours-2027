// Network-first for HTML & never cache /api, /agents, /health
const APP = "colours27-app-v5";
const PHOTOS = "colours27-photos-v1";
const VIDEO = "colours27-video-v1";
const PRECACHE = ["./"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(APP)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![APP, PHOTOS, VIDEO].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || !/^https?:$/.test(url.protocol)) return;

  // Never intercept backend API, AI, health, or upload requests
  if (url.origin === location.origin && /^\/(api|agents|health|uploads)(\/|$)/.test(url.pathname)) {
    return;
  }

  // The Stall Portal, Admin Panel, and Stall Owner Portal are separate apps: leave them to the network
  if (url.origin === location.origin && /^\/(manager|admin|stall-owner)(\/|$)/.test(url.pathname)) {
    return;
  }

  // Network-first for page navigations so deployments apply immediately
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(APP).then((c) => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || Response.error())),
    );
    return;
  }

  const photo = url.hostname === "images.pexels.com";
  const reel = url.hostname === "videos.pexels.com";
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(e.request)
          .then((res) => {
            if (res.ok && (photo || reel || url.origin === location.origin)) {
              const copy = res.clone();
              caches.open(reel ? VIDEO : photo ? PHOTOS : APP).then((c) => c.put(e.request, copy));
            }
            return res;
          })
          .catch(() => hit || Response.error()),
    ),
  );
});
