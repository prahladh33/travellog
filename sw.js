const CACHE_NAME = 'travellog-pro-v8';
const DB_NAME = 'TravelLogShareDB';
const STORE_NAME = 'pendingShares';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function saveSharedPayload(payload) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload, 'latest');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method === 'POST' && url.pathname.endsWith('/share-receiver')) {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const file = formData.get('receipt');
          const title = formData.get('title') || '';
          const text = formData.get('text') || '';

          if (file) {
            await saveSharedPayload({
              file,
              fileName: file.name || `receipt_${Date.now()}.jpg`,
              fileType: file.type || 'image/jpeg',
              title,
              text,
              timestamp: Date.now()
            });
          }

          return Response.redirect('/travellog/?shared=1', 303);
        } catch (err) {
          return Response.redirect('/travellog/?share_error=1', 303);
        }
      })()
    );
    return;
  }

  if (
    event.request.method !== 'GET' ||
    !url.protocol.startsWith('http') ||
    url.hostname.includes('firebaseio.com')
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});