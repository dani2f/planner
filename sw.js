// Guarda la app en el móvil para que funcione sin conexión. Subir VERSION al cambiar algo.
const VERSION = "planner-6";
const ARCHIVOS = ["./", "index.html", "app.css", "app.js", "manifest.webmanifest", "chibis.enc", "icono-180.png", "icono-512.png",
  "fonts/italiana-latin-400-normal.woff2", "fonts/jost-latin-300-normal.woff2", "fonts/jost-latin-400-normal.woff2",
  "fonts/jost-latin-500-normal.woff2", "fonts/caveat-latin-500-normal.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith("planner-") && k !== VERSION).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request))));
