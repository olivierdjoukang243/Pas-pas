/* Pas à Pas FRENCH : service worker du site installable (Olivier, 08/12/2026).
   Toujours le réseau d'abord : le site reste à jour ; la copie gardée ne sert que hors connexion.
   Ni le serveur de la boutique (autre domaine), ni l'audio, ni les requêtes autres que GET ne passent par ici. */
const CACHE = 'pasapas-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/audio/')) return;
  ev.respondWith(fetch(req).then((rep) => {
    if (rep.ok && rep.type === 'basic') {
      const copie = rep.clone();
      caches.open(CACHE).then((c) => c.put(req, copie));
    }
    return rep;
  }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' })
    .then((r) => r || caches.match(req.mode === 'navigate' ? (url.pathname.startsWith('/fr/') ? '/fr/' : '/') : req))
    .then((r) => r || Response.error())));
});
