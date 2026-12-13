/* Atlas service worker (roadmap V8): offline app shell for the GitHub Pages
   deployment. Bump CACHE_VERSION whenever index.html, src/** or the icons change.
   Registered only over http(s) from index.html; the shared single file
   opened via file:// is unaffected. */
const CACHE_VERSION = "atlas-v60-restyle2-2";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./src/css/student.css",
  "./src/fonts/fraunces-latin.woff2",
  "./src/fonts/fraunces-latin-ext.woff2",
  "./src/core/dates.js",
  "./src/core/academic-schema.js",
  "./src/core/timetable.js",
  "./src/core/attendance.js",
  "./src/core/upes-sync.js",
  "./src/ui/student-ui.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => Promise.allSettled(ASSETS.map(a => cache.add(a))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then(cache => cache.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || (req.mode === "navigate" ? caches.match("./index.html") : undefined)))
  );
});
