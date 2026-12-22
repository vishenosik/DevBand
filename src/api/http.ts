import { getAccessToken, getSubject, isAuthEnabled } from '@/auth'
import { getActiveLocale } from '@/i18n/locale'
import { getClientId } from '@/lib/clientId'

export async function apiHeaders(extra?: HeadersInit): Promise<HeadersInit> {
  const headers = new Headers(extra)
  headers.set('Accept-Language', getActiveLocale())

  if (isAuthEnabled()) {
    const token = await getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }
  if (!headers.has('X-Client-Id')) {
    headers.set('X-Client-Id', getSubject() ?? getClientId())
  }

  return headers
}

/** WebSocket URL with access_token query when auth is on (browsers cannot set WS headers). */
export async function wsURL(path = '/ws'): Promise<string> {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  const base = `${protocol}//${location.host}${path}`
  if (!isAuthEnabled()) return base
  const token = await getAccessToken()
  if (!token) return base
  const sep = path.includes('?') ? '&' : '?'
  return `${base}${sep}access_token=${encodeURIComponent(token)}`
}
