/* ==========================================================================
   中华温氏村落志 · 稳健离线缓存 Service Worker
   策略原则：
   1. HTML 导航请求 & /data/manifest.json：严格 Network-First，发版绝不白屏；
   2. 静态构建与村落/地图/字辈数据：Cache-First + 自动落盘（非哈希分片带后台静默更新），
      确保农村祠堂弱网或断网时已查阅村落、地图与字辈秒开；
   3. 严格放行 /api/、/film/ 流媒体及高德地图等第三方域名，不污染缓存。
   ========================================================================== */

const CACHE_NAME = 'wen-chronicle-v1';

const PRECACHE_CORE = [
  '/manifest.webmanifest',
  '/icon-192.png',
  '/images/wen-seal.png',
];

const AMAP_HOST_PATTERN = /(^|\.)(amap\.com|autonavi\.com)$/i;

/** 判断是否属于严格不可变（带内容哈希）的静态构建或主数据资产 */
function isHashedImmutableAsset(pathname) {
  if (pathname.startsWith('/assets/')) return true;
  if (/^\/data\/(villages-index|lineage|regions)\.[a-f0-9]+\.json$/i.test(pathname)) {
    return true;
  }
  return false;
}

/** 判断是否属于适合 Cache-First + 后台更新的村落分片、地图边界与缩略图资源 */
function isCacheFirstRevalidateAsset(pathname) {
  return (
    pathname.startsWith('/data/shards/') ||
    pathname.startsWith('/geo/') ||
    pathname.startsWith('/images/thumbs/') ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/icon-192.png' ||
    pathname === '/icon-512.png' ||
    pathname === '/images/wen-seal.png'
  );
}

/** 判断是否属于 HTML 文档导航请求 */
function isHtmlNavigationRequest(request, url) {
  if (request.mode === 'navigate') return true;
  const accept = request.headers.get('accept') || '';
  if (accept.includes('text/html')) return true;
  return url.pathname === '/' || url.pathname.endsWith('.html');
}

/** 校验可安全写入缓存的响应（拒绝 4xx/5xx、opaque 响应；非 HTML 资源严禁误缓存 SPA fallback HTML） */
function isCacheableResponse(response, expectHtml) {
  if (!response || !response.ok) return false;
  if (response.type !== 'basic' && response.type !== 'cors') return false;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (expectHtml) {
    return contentType.includes('text/html');
  }
  // 防止旧哈希 JS/JSON 被服务端 rewrite 成 index.html(200) 后毒化缓存导致白屏
  if (contentType.includes('text/html')) return false;
  return true;
}

/** Network-First：优先走网络拿最新内容，仅断网/异常时回退缓存 */
async function networkFirst(request, { expectHtml = false, fallbackPath = null } = {}) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const fetchReq = new Request(request, { cache: 'no-cache' });
    const networkResponse = await fetch(fetchReq);
    if (isCacheableResponse(networkResponse, expectHtml)) {
      cache.put(request, networkResponse.clone()).catch(() => {});
    }
    return networkResponse;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (fallbackPath) {
      const shell = (await cache.match(fallbackPath)) || (await cache.match('/index.html'));
      if (shell) return shell;
    }
    return new Response(
      expectHtml
        ? '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>离线提示 · 中华温氏村落志</title><body style="font-family:sans-serif;padding:2rem;background:#F7F2E8;color:#231D17;text-align:center;"><h2>当前网络已断开</h2><p>请恢复网络后刷新重试，您此前查阅过的村落与字辈数据已自动缓存。</p></body></html>'
        : JSON.stringify({ offline: true, message: '网络暂不可用' }),
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers: {
          'Content-Type': expectHtml ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8',
        },
      }
    );
  }
}

/** Cache-First：命中即秒开；可选在后台静默更新缓存，未命中则联网拉取并落盘 */
async function cacheFirst(request, { revalidateInBackground = false, event = null } = {}) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);

  const fetchAndUpdate = async () => {
    try {
      const networkResponse = await fetch(request);
      if (isCacheableResponse(networkResponse, false)) {
        await cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    } catch {
      return null;
    }
  };

  if (cached) {
    if (revalidateInBackground) {
      const bgTask = fetchAndUpdate();
      if (event && typeof event.waitUntil === 'function') {
        event.waitUntil(bgTask);
      }
    }
    return cached;
  }

  const fresh = await fetchAndUpdate();
  if (fresh) return fresh;

  return new Response('Offline resource unavailable', {
    status: 504,
    statusText: 'Gateway Timeout',
  });
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE_CORE.map((path) =>
            cache.add(path).catch(() => {
              // 静默忽略单个预缓存失败，绝不阻塞安装
            })
          )
        )
      )
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((staleKey) => caches.delete(staleKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // 仅拦截 GET 请求，跳过 Range 分片（音视频）请求
  if (request.method !== 'GET') return;
  if (request.headers.has('range')) return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // 仅处理 http/https 且同源请求（自动排除高德地图及全部第三方域名）
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (AMAP_HOST_PATTERN.test(url.hostname)) return;
  if (url.origin !== self.location.origin) return;

  const { pathname } = url;

  // 显式排除接口与大流媒体分片目录，不塞爆缓存
  if (pathname.startsWith('/api/') || pathname.startsWith('/film/')) {
    return;
  }

  // 1. HTML 导航请求 & /data/manifest.json：严格 Network-First
  if (pathname === '/data/manifest.json') {
    event.respondWith(networkFirst(request, { expectHtml: false }));
    return;
  }

  if (isHtmlNavigationRequest(request, url)) {
    event.respondWith(networkFirst(request, { expectHtml: true, fallbackPath: '/' }));
    return;
  }

  // 2. 带内容哈希的不可变资源：Cache-First + 自动落盘
  if (isHashedImmutableAsset(pathname)) {
    event.respondWith(cacheFirst(request, { revalidateInBackground: false, event }));
    return;
  }

  // 3. 村落分片、地理边界与缩略图：Cache-First + 后台静默更新
  if (isCacheFirstRevalidateAsset(pathname)) {
    event.respondWith(cacheFirst(request, { revalidateInBackground: true, event }));
    return;
  }
});
