// Saves the whole game (about 3 MB) on the first visit, so it works on a plane and in China. tools/version.mjs sets V on every release.
const V = '996148f3', N = 'zou-' + V;
const FILES = ['./', 'style.css', 'js/game.js', 'js/words.js', 'js/geom.js', 'js/sound.js', 'js/lcd.js', 'data/strokes.json', 'fonts/pixel.woff2', 'fonts/sg.woff2', 'fonts/sg-ext.woff2', 'icon.svg', 'icon-180.png', 'manifest.webmanifest',
  ...Array.from({ length: 240 }, (_, i) => `audio/${String(i).padStart(2, '0')}.mp3`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(N).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('zou-') && n !== N).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // saved copy first: a slow connection never blocks the game, a new version arrives with the next service worker
  e.respondWith(caches.open(N).then(c => c.match(e.request.mode === 'navigate' && !/\.(txt|png)$/i.test(u.pathname) ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
