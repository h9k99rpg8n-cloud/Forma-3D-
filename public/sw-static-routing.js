/* Forma-3D — Service Worker version channel & Static Routing */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'GET_VERSION') {
    const version =
      typeof self.__FORMA_VERSION__ === 'string' ? self.__FORMA_VERSION__ : null;
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({version});
    }
  }
});

self.addEventListener('install', (event) => {
  if (typeof event.addRoutes === 'function') {
    try {
      event.addRoutes([
        {
          condition: {
            urlPattern: '/assets/*',
          },
          source: 'cache',
        },
      ]);
    } catch {
      // Safe fallback to standard Workbox fetch routing
    }
  }
});
