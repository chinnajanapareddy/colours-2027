
import { STRANDS } from "@/data/strands";

/**
 * The service worker is written as text so the whole app stays in one file.
 * It caches the app itself, the festival photographs it can reach, and keeps a
 * short-lived store for the food and concert photos that load from Pexels.
 */
export const swSource = `
const APP = "colours27-app-v3";
const PHOTOS = "colours27-photos-v1";
const PRECACHE = ["${location.origin}${location.pathname}", ${STRANDS.map((s) => JSON.stringify(new URL(s.photo, location.href).href)).join(", ")}];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(APP).then((c) => Promise.allSettled(PRECACHE.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![APP, PHOTOS].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || !/^https?:$/.test(url.protocol)) return;
  const photo = url.hostname === "images.pexels.com";
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(e.request)
          .then((res) => {
            if (res.ok && (photo || url.origin === location.origin)) {
              const copy = res.clone();
              caches.open(photo ? PHOTOS : APP).then((c) => c.put(e.request, copy));
            }
            return res;
          })
          .catch(() => hit || Response.error()),
    ),
  );
});
`;

export function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("sw.js").catch(() => {
    /* Previews served without the file simply go without offline support */
  });
}


