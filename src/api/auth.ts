import { type PublicAuthConfig } from '@/auth/types'
import { t } from '@/i18n'

export type { PublicAuthConfig }

type AuthConfigResponse = {
  provider?: string
  url?: string
  realm?: string
  client_id?: string
}

/** Public OIDC settings from the gateway. Empty provider means login is off. */
export async function fetchAuthConfig(): Promise<PublicAuthConfig> {
  const res = await fetch('/api/service/auth')
  if (!res.ok) {
    throw new Error(String(t('errors.authConfig')))
  }
  const data = (await res.json()) as AuthConfigResponse
  return {
    provider: data.provider?.trim().toLowerCase() ?? '',
    url: (data.url?.trim() ?? '').replace(/\/+$/, ''),
    realm: data.realm?.trim() || 'devband',
    clientId: data.client_id?.trim() || 'devband',
  }
}
