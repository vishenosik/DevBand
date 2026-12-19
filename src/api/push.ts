import { apiHeaders } from './http'

const PUSH_SUBSCRIBED_KEY = 'devband.push.subscribed'
const PUSH_VAPID_KEY = 'devband.push.vapidPublicKey'

export type PushSubscriptionPayload = {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

export async function fetchVapidPublicKey(): Promise<string> {
  const res = await fetch('/api/push/vapid-public-key', {
    headers: await apiHeaders(),
  })
  if (!res.ok) {
    throw new Error('Не удалось получить VAPID-ключ')
  }
  const data = (await res.json()) as { public_key: string }
  if (!data.public_key) {
    throw new Error('VAPID-ключ отсутствует в ответе')
  }
  return data.public_key
}

export async function savePushSubscription(subscription: PushSubscriptionPayload): Promise<void> {
  const res = await fetch('/api/push/subscriptions', {
    method: 'POST',
    headers: await apiHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(subscription),
  })
  if (!res.ok) {
    throw new Error('Не удалось сохранить подписку на уведомления')
  }
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  const res = await fetch('/api/push/subscriptions', {
    method: 'DELETE',
    headers: await apiHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ endpoint }),
  })
  if (!res.ok) {
    throw new Error('Не удалось удалить подписку на уведомления')
  }
}

export function isPushSubscribedLocally(): boolean {
  return localStorage.getItem(PUSH_SUBSCRIBED_KEY) === '1'
}

export function setPushSubscribedLocally(value: boolean) {
  if (value) {
    localStorage.setItem(PUSH_SUBSCRIBED_KEY, '1')
  } else {
    localStorage.removeItem(PUSH_SUBSCRIBED_KEY)
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

function toSubscriptionPayload(subscription: PushSubscription): PushSubscriptionPayload {
  const json = subscription.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('Некорректная Push-подписка')
  }
  return {
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
  }
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

async function ensurePushSubscription(
  registration: ServiceWorkerRegistration,
  publicKey: string,
): Promise<PushSubscription> {
  const storedKey = localStorage.getItem(PUSH_VAPID_KEY)
  const existing = await registration.pushManager.getSubscription()

  if (existing && storedKey === publicKey) {
    return existing
  }

  if (existing) {
    try {
      await deletePushSubscription(existing.endpoint)
    } catch {
      // Server may already have removed the subscription.
    }
    await existing.unsubscribe()
  }

  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
  })
  localStorage.setItem(PUSH_VAPID_KEY, publicKey)
  return subscription
}

export async function subscribeToPush(): Promise<void> {
  if (!isPushSupported()) {
    throw new Error('Push-уведомления не поддерживаются в этом браузере')
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error('Разрешение на уведомления не выдано')
  }

  const registration = await navigator.serviceWorker.ready
  const publicKey = await fetchVapidPublicKey()
  const subscription = await ensurePushSubscription(registration, publicKey)

  await savePushSubscription(toSubscriptionPayload(subscription))
  setPushSubscribedLocally(true)
}

export async function unsubscribeFromPush(): Promise<void> {
  if (!isPushSupported()) {
    setPushSubscribedLocally(false)
    return
  }

  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
  if (subscription) {
    await deletePushSubscription(subscription.endpoint)
    await subscription.unsubscribe()
  }
  localStorage.removeItem(PUSH_VAPID_KEY)
  setPushSubscribedLocally(false)
}

export async function syncPushSubscriptionState(): Promise<boolean> {
  if (!isPushSupported()) {
    setPushSubscribedLocally(false)
    return false
  }

  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    localStorage.removeItem(PUSH_VAPID_KEY)
    setPushSubscribedLocally(false)
    return false
  }

  const publicKey = await fetchVapidPublicKey()
  const storedKey = localStorage.getItem(PUSH_VAPID_KEY)

  if (storedKey !== publicKey) {
    await subscribeToPush()
    return true
  }

  if (isPushSubscribedLocally()) {
    await savePushSubscription(toSubscriptionPayload(subscription))
  }

  setPushSubscribedLocally(true)
  return true
}
