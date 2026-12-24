/*
 * オフラインでも遊べるようにする係（サービスワーカー）。
 *
 * つながっているときは必ず新しい版を取りに行き、写しを残しておく。
 * つながらないときや、返事が遅いときだけ、残しておいた写しを使う。
 */
const PREFIX = 'mochi-pon-';
const CACHE = `${PREFIX}1`;
const FILES = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

/** 写しがあるときに、新しい版を待つ時間（ミリ秒）。 */
const PATIENCE = 2500;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // 自分の古い写しだけを片づける。同じ場所にある、ほかのアプリの写しには触らない
  const clean = async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  };
  event.waitUntil(clean());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // アドレスの後ろの ? から先が違っても、中身は同じ
  const key = `${url.origin}${url.pathname}`;
  const fresh = fetch(event.request).then(async (response) => {
    if (response.ok) await (await caches.open(CACHE)).put(key, response.clone());
    return response;
  });
  event.waitUntil(fresh.catch(() => undefined));
  event.respondWith(answer(event.request, key, fresh));
});

async function answer(request, key, fresh) {
  const cache = await caches.open(CACHE);
  const saved = (await cache.match(key)) ?? (request.mode === 'navigate' ? await cache.match('./') : undefined);
  if (!saved) return fresh;
  const late = new Promise((resolve) => setTimeout(() => resolve(saved), PATIENCE));
  return Promise.race([fresh.catch(() => saved), late]);
}
