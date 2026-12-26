// Live timers must never be shown from a stale offline cache.
self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (
    req.mode !== 'navigate' ||
    url.origin !== self.location.origin ||
    url.pathname !== '/'
  )
    return
  event.respondWith(
    fetch(req).catch(() => {
      const ru = self.navigator.language.startsWith('ru')
      const message = ru
        ? 'Нет подключения. Проверьте сеть и обновите страницу.'
        : 'Offline. Check your connection and reload the page.'
      return new Response(
        `<!doctype html><html lang="${ru ? 'ru' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MMO Raid Tracker</title><body style="background:#12131a;color:white;font:18px system-ui;padding:8vw"><h1>MMO Raid Tracker</h1><p>${message}</p><a style="color:#eac25b" href="">${ru ? 'Повторить' : 'Retry'}</a></body></html>`,
        {
          status: 503,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        },
      )
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const url = new URL(
        event.notification.data?.clientUrl || '/',
        self.location.origin,
      )
      if (url.origin !== self.location.origin) return
      const tabs = await clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      const tab = tabs.find((client) => client.url === url.href)
      return tab ? tab.focus() : clients.openWindow(url.href)
    })(),
  )
})
