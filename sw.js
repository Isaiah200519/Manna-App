const CACHE_NAME = 'manna-v2';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './customer.html',
    './restaurant.html',
    './delivery.html',
    './admin.html',
    './style.css',
    './app.js',
    './auth.js',
    './firebase-config.js',
    './manifest.json'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => Promise.all(
            cacheNames.map((cache) => {
                if (cache !== CACHE_NAME) {
                    return caches.delete(cache);
                }
                return null;
            })
        ))
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') {
        return;
    }

    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }
            return fetch(event.request).catch(() => caches.match('./index.html'));
        })
    );
});

self.addEventListener('push', (event) => {
    const data = event.data ? event.data.json() : {};
    const title = data.title || 'MANNA Update';
    const body = data.body || 'You have a new update in the app.';
    const icon = data.icon || './images/logo/logo.png';
    const badge = data.badge || './images/logo/logo.png';
    const clickAction = data.clickAction || './customer.html';
    const url = data.url || './customer.html';

    event.waitUntil(
        self.registration.showNotification(title, {
            body,
            icon,
            badge,
            data: {
                clickAction,
                url
            }
        })
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = event.notification.data?.url || './customer.html';
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            for (let index = 0; index < windowClients.length; index += 1) {
                const client = windowClients[index];
                if (client.url === urlToOpen && 'focus' in client) {
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
            return null;
        })
    );
});
