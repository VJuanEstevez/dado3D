// Service worker sin dependencias (AGENTS.md prohibe instalar librerias externas).
// Objetivo: que la app sea instalable y funcione sin conexion, dado incluido.
//
// Estrategia: network-first para todo lo propio (same-origin), con la cache
// como respaldo. Three.js llega por CDN (cross-origin) y esta anclado a una
// version exacta en el importmap: nunca cambia, asi que se sirve cache-first
// una vez precacheado. Sin esto, un reinicio offline mostraria el aviso de
// "WebGL no disponible" aunque WebGL funcione, porque el modulo no cargaria.

const CACHE_VERSION = 'dado3d-v1';
const THREE_CDN_URL = 'https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.js';

// App shell: lo minimo para arrancar la interfaz sin red.
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/css/styles.css',
  './src/js/main.js',
  './src/js/modules/scene.js',
  './src/js/modules/diceMesh.js',
  './src/js/modules/diceManager.js',
  './src/js/modules/layout.js',
  './src/js/modules/rollEngine.js',
  './src/js/modules/validation.js',
  './src/js/modules/sidebar.js',
  './src/img/192x192.png',
  './src/img/512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.all([
          // addAll() es atomico: si un recurso falla, no se precachea nada. Se
          // cachea uno a uno para que un asset ausente no deje sin service worker.
          ...APP_SHELL.map((url) => cache.add(url).catch(() => null)),
          fetch(THREE_CDN_URL, { mode: 'cors' })
            .then((response) => (response.ok ? cache.put(THREE_CDN_URL, response) : null))
            .catch(() => null),
        ])
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  // Three.js: version fija en el importmap, cache-first con red como respaldo.
  if (request.url === THREE_CDN_URL) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request, { mode: 'cors' })));
    return;
  }

  // El resto de peticiones cross-origin (fuentes, APIs futuras...) van directas a la red.
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const shell = await caches.match('./index.html');
          if (shell) return shell;
        }
        return Response.error();
      })
  );
});
