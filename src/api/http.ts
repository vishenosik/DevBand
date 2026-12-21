import { getAccessToken, getSubject, isAuthEnabled } from '@/auth/keycloak'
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
