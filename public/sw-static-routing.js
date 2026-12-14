/* Forma-3D — Service Worker version channel & activation control */
self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'GET_VERSION') {
    const version =
      typeof self.__FORMA_VERSION__ === 'string' ? self.__FORMA_VERSION__ : null;
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({version});
    }
    return;
  }
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
