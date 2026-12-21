import { t } from '@/i18n'

export type KeycloakConfig = {
  url: string
  realm: string
  clientId: string
}

type KeycloakConfigResponse = {
  url?: string
  realm?: string
  client_id?: string
}

/** Public OIDC settings from the gateway. Empty url means login is off. */
export async function fetchKeycloakConfig(): Promise<KeycloakConfig> {
  const res = await fetch('/api/service/keycloak')
  if (!res.ok) {
    throw new Error(String(t('errors.authConfig')))
  }
  const data = (await res.json()) as KeycloakConfigResponse
  return {
    url: data.url?.trim() ?? '',
    realm: data.realm?.trim() || 'devband',
    clientId: data.client_id?.trim() || 'devband',
  }
}
