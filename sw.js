// Prima la rete, poi la copia salvata: con internet si vede sempre la versione nuova,
// senza internet il sito si apre lo stesso.
const CACHE = "gestionale-1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("gestionale-") && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim())));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok) {
        const copia = r.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copia)));
      }
      return r;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error())
  );
});
