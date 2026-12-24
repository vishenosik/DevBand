/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'
import { clientsClaim } from 'workbox-core'

declare let self: ServiceWorkerGlobalScope

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

type PushPayload = {
  title?: string
  body?: string
  service_id?: string
  url?: string
  data?: {
    url?: string
    service_id?: string
  }
}

self.addEventListener('push', (event) => {
  let payload: PushPayload = {}
  try {
    payload = event.data?.json() as PushPayload
  } catch {
    payload = { body: event.data?.text() }
  }

  const serviceId = payload.service_id ?? payload.data?.service_id
  const targetUrl =
    payload.url ??
    payload.data?.url ??
    (serviceId ? `/services/${serviceId}` : '/services')

  const lang = String(self.navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en'
  const title = payload.title ?? 'DevBand'
  const options: NotificationOptions = {
    body:
      payload.body ??
      (lang === 'ru' ? 'Статус сервиса изменился' : 'Service status changed'),
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    data: {
      url: targetUrl,
    },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl =
    (event.notification.data as { url?: string } | undefined)?.url ?? '/services'

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      for (const client of allClients) {
        if ('focus' in client) {
          await client.focus()
          if ('navigate' in client) {
            await (client as WindowClient).navigate(targetUrl)
          }
          return
        }
      }
      await self.clients.openWindow(targetUrl)
    })(),
  )
})
