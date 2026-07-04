const CACHE_NAME = 'reels-app-v1';
const API_CACHE_NAME = 'reels-api-cache-v1';

// Cache the main HTML file on install
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(['./', './index.html', './manifest.json']);
    })
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // 1. Intercept YouTube API Requests
  if (url.hostname === 'www.googleapis.com') {
    event.respondWith(
      fetch(event.request).then(response => {
        // If Google throws a 403 (API Limit Breached), force an error to trigger the catch block
        if (response.status === 403) {
          throw new Error('API Quota Exceeded');
        }
        
        // If successful, save a clone to the cache for later
        if (response.ok) {
          const clone = response.clone();
          caches.open(API_CACHE_NAME).then(cache => {
            cache.put(event.request, clone);
          });
        }
        return response;
      }).catch(async () => {
        // If offline OR API Limit breached, try to return cached API data
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) {
          return cachedResponse;
        }
        // If no cache exists yet, return a custom fallback JSON
        return new Response(JSON.stringify({ 
          error: { message: "API Limit Reached & No Offline Data Available." } 
        }), { headers: { 'Content-Type': 'application/json' } });
      })
    );
  } 
  
  // 2. Standard Cache-First for local files (HTML, Manifest)
  else {
    event.respondWith(
      caches.match(event.request).then(cachedResponse => {
        return cachedResponse || fetch(event.request);
      })
    );
  }
});