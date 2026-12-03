/* Diario — service worker: prima la rete, poi la cache (così l'app si apre anche offline sul telefono).
   Gestisce SOLO i file dell'app (stesso indirizzo): le chiamate a GitHub e i font non passano di qui. */
const CACHE = 'diario-v10';
const FILE = ['./', './index.html', './stile.css', './temi.css', './app.js', './temi.js', './funzioni.js', './analisi.js', './sync.js', './manifest.webmanifest',
  './icone/icona.svg', './icone/icona-192.png', './icone/icona-512.png', './icone/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)).catch(() => { }); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
