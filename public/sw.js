/* ==========================================================================
   中华温氏村落志 · 稳健离线缓存 Service Worker
   策略原则：
   1. HTML 导航请求 & /data/manifest.json：严格 Network-First，发版绝不白屏；
   2. 静态构建与村落/地图/字辈数据：Cache-First + 自动落盘（非哈希分片带后台静默更新），
      确保农村祠堂弱网或断网时已查阅村落、地图与字辈秒开；
   3. 严格放行 /api/、/film/ 流媒体及高德地图等第三方域名，不污染缓存。
   ========================================================================== */

const CACHE_NAME = 'wen-chronicle-__BUILD_ID__';
const PRECACHE_CORE = [/* APP_SHELL */];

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
    const cached = await cache.match(request, {ignoreVary:true});
    if (cached) return cached;
    if (fallbackPath) {
      const shell = (await cache.match(fallbackPath,{ignoreVary:true})) || (await cache.match('/index.html'));
      if (shell) return shell;
    }
    return new Response(
      expectHtml
        ? '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>离线提示 · 中华温氏村落志</title><body style="font-family:sans-serif;padding:2rem;background:#F7F2E8;color:#231D17;text-align:center;"><h2>当前网络已断开</h2><p>当前页面尚未缓存，请联网后重新打开。</p></body></html>'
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
  const cached = await cache.match(request, {ignoreVary:true});

  const fetchAndUpdate = async () => {
    try {
      const networkResponse = await fetch(request);
      if (isCacheableResponse(networkResponse, false)) {
        await cache.put(request, networkResponse.clone()).catch(() => {});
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

  if (request.destination === 'image') return offlineImage();
  return new Response('Offline resource unavailable', {
    status: 504,
    statusText: 'Gateway Timeout',
  });
}

function offlineImage() {
  return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="100%" height="100%" fill="#f1efe7"/><text x="50%" y="52%" text-anchor="middle" font-size="22" fill="#625d51">联网后查看图片</text></svg>',
    {headers:{'Content-Type':'image/svg+xml','Cache-Control':'no-store'}});
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(PRECACHE_CORE.map(async path => {
      const response = await fetch(path, {cache:'reload'});
      if (!isCacheableResponse(response, path === '/')) throw Error('Invalid shell resource '+path);
      await cache.put(path, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('wen-chronicle-') && key !== CACHE_NAME)
            .map((staleKey) => caches.delete(staleKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SAVE_DETAIL' && event.ports[0]) {
    const reply = event.ports[0];
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_NAME);
      const manifest = await (await cache.match('/data/manifest.json',{ignoreVary:true})).json();
      const url = new URL(manifest.shardsBase+'/'+event.data.shard, self.location.origin);
      if (url.origin !== self.location.origin || !url.pathname.startsWith('/data/shards/') ||
          !url.pathname.endsWith('.json')) throw Error('Invalid shard');
      url.searchParams.set('v', manifest.version);
      let data = await cache.match(url,{ignoreVary:true});
      if (!data) {
        data = await fetch(url);
        if (!isCacheableResponse(data,false)) throw Error('Invalid detail');
        const records = await data.clone().json();
        if (!records.some(v=>v.id === event.data.id)) throw Error('Missing detail');
        await cache.put(url,data);
      }
      const ready = await Promise.all(PRECACHE_CORE.map(path=>cache.match(path,{ignoreVary:true})));
      reply.postMessage(ready.every(Boolean));
    })().catch(()=>reply.postMessage(false)));
    return;
  }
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
  if (isHashedImmutableAsset(pathname) || pathname === '/favicon.png' || pathname === '/favicon-64.png') {
    event.respondWith(cacheFirst(request, { revalidateInBackground: false, event }));
    return;
  }

  // 3. 村落分片、地理边界与缩略图：Cache-First + 后台静默更新
  if (isCacheFirstRevalidateAsset(pathname)) {
    event.respondWith(cacheFirst(request, { revalidateInBackground: true, event }));
    return;
  }
  if (request.destination === 'image' && pathname.startsWith('/images/')) {
    event.respondWith(fetch(request).catch(offlineImage));
  }
});
