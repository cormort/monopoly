// 環遊大富翁 Service Worker：讓單機模式可以離線遊玩
const CACHE_PREFIX = 'monopoly-', CACHE = CACHE_PREFIX + 'v23';
const CORE = [
  './index.html',
  './engine.js',
  './ui.js',
  './scene.js',
  './flat.js',
  './models/board.glb',
  './models/tokens.glb',
  './models/buddies.webp',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];
const AUDIO = ['./audio/tw.mp3', './audio/jp.mp3', './audio/world.mp3', './audio/cn.mp3', './audio/us.mp3'];
// index.html 的 importmap 換版本時，這裡要一起換
const THREE = ['build/three.module.js', 'examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/utils/BufferGeometryUtils.js', 'examples/jsm/controls/OrbitControls.js'].map(p => 'https://cdn.jsdelivr.net/npm/three@0.170.0/' + p);
const CDN_HOSTS = new Set(['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com']);

const fresh = url => new Request(url, { cache: 'no-cache' }); // 跟伺服器確認過才存，免得把瀏覽器暫存的舊檔裝進新版

// 音檔常常只要求其中一段；Safari 沒拿到 206 就不播
async function ranged(req, res) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || !(m[1] || m[2])) return res;
  const blob = await res.blob(), size = blob.size;
  const from = m[1] ? +m[1] : Math.max(0, size - m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(from, to + 1), { status: 206, headers: { 'Content-Type': res.headers.get('content-type') || '', 'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${size}`, 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(async cache => {
      await cache.addAll(CORE.map(fresh));
      await Promise.allSettled([...AUDIO.map(fresh), ...THREE].map(r => cache.add(r)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin && !CDN_HOSTS.has(url.hostname)) return;

  // 頁面導航：有網路優先抓新版，離線就回傳快取的 index.html
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok && /\/(index\.html)?$/.test(url.pathname)) {
            const copy = res.clone(); // 要在交出 res 之前複製，晚了內容就被讀走了
            e.waitUntil(caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {}));
          }
          return res;
        })
        .catch(() => caches.open(CACHE).then(c => c.match('./index.html')))
    );
    return;
  }

  // 靜態資源、3D 模型、配樂、Three.js 與字型：快取優先
  e.respondWith(
    caches.match(req).then(hit => {
      if (hit) return ranged(req, hit);
      return fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
