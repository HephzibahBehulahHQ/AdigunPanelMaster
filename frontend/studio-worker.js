// The packager supplies only the public assets of one verified Studio release.
// Never cache project files, personal requests, credentials or service responses.
const release = /* STUDIO_RELEASE */ null;
const prefix = 'adigun-panelmaster-studio-';
const cacheName = prefix + release.id;
const assets = new Set(release.files.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  const urls = [...assets];
  try {
    for (let i=0; i<urls.length; i+=8) {
      await cache.addAll(urls.slice(i,i+8).map(url => new Request(url, {
        credentials:'omit', cache:'reload', redirect:'error'
      })));
    }
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
})()));
// Wait for open documents to close before retiring their engine version.
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key!==cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method!=='GET' || request.headers.has('range') || request.headers.has('authorization')) return;
  const url = new URL(request.url);
  url.hash = "";
  if (url.search) return;
  if (url.href===self.registration.scope) url.pathname+='index.html';
  if (!assets.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(cache=>cache.match(url.href)).then(hit=>hit||fetch(request)));
});
