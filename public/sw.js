const CACHE_NAME = "travel-english-v1";

// 安装时缓存核心资源
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(["/"])),
  );
  self.skipWaiting();
});

// 激活时清理旧缓存
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
      ),
    ),
  );
  self.clients.claim();
});

// 请求拦截：网络优先，失败用缓存
self.addEventListener("fetch", (event) => {
  // TTS API 请求不缓存
  if (event.request.url.includes("/api/tts")) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // 缓存成功的 GET 请求
        if (event.request.method === "GET" && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request)),
  );
});
