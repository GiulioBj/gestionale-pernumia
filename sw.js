// Prima la rete, poi la copia salvata: con internet si vede sempre la versione nuova,
// senza internet il sito si apre lo stesso.
const CACHE = "gestionale-7";

// Tutto quello che serve anche alla prima volta senza rete, PDF compresi.
const FILE = ["./", "css/app.css", "manifest.webmanifest", "dati/idro.json", "dati/catalogo.json", "dati/allerte.json",
  ...["allerte", "app", "config", "dati", "demo", "file", "idro", "lettera", "mappa", "moduli", "pagine", "pagine-allerte", "pagine-idro", "parti", "pdf", "piena", "sala", "util"].map((n) => `js/${n}.js`),
  ...["400", "600", "700"].map((n) => `font/titillium-web-latin-${n}-normal.woff2`), "font/titillium-400.ttf", "font/titillium-700.ttf",
  "img/icone.svg", "img/icona.png", "img/emblema-protezione-civile.png", "img/stemma-comune-pernumia.png",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css", "vendor/jspdf.umd.min.js", "vendor/jspdf.plugin.autotable.min.js"];

self.addEventListener("install", (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(FILE)).then(() => self.skipWaiting())));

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
        e.waitUntil(caches.open(CACHE).then((c) => c.put(url.origin + url.pathname, copia)));
      }
      return r;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error())
  );
});
