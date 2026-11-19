// Minimal service worker: makes the dashboard installable. It deliberately caches NOTHING,
// so the owner always sees live numbers and a new version is picked up as soon as it is deployed.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => { /* network only */ });
