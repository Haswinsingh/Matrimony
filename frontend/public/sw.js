/* eslint-disable no-restricted-globals */
const CACHE_VERSION = 'ts-shell-v1';
const SHELL_ASSETS = [
  '/',
  '/offline.html',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

const FORBIDDEN_PATH_TOKENS = [
  '/api/',
  '/__/',
  'token=',
  'sig=',
  'signature=',
  'horoscopes',
  'profile-photos',
  'receipts',
  'contactdetails',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(SHELL_ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => (key !== CACHE_VERSION ? caches.delete(key) : Promise.resolve()))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isSafeStaticAsset(url) {
  if (url.origin !== self.location.origin) return false;
  const full = (url.pathname + url.search).toLowerCase();
  if (FORBIDDEN_PATH_TOKENS.some((tok) => full.includes(tok))) return false;
  return (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/offline.html'
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept non-GET requests (mutations, Cloud Functions POSTs, uploads)
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept or cache external origins (Firebase Auth, Firestore, Cloud Functions, Razorpay, Storage)
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with strict offline fallback page (never cache private responses)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedOffline = await caches.match('/offline.html');
        return cachedOffline || new Response('Offline', { status: 503, statusText: 'Offline' });
      })
    );
    return;
  }

  // Only allow static app shell & Vite hashed assets in cache
  if (!isSafeStaticAsset(url)) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
        }
        return response;
      });
      return cached || networkFetch;
    })
  );
});
