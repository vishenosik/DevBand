import { DisabledAuthProvider } from './disabled'
import { KeycloakAuthProvider } from './keycloak'
import {
  AUTH_PROVIDER_KEYCLOAK,
  AUTH_PROVIDER_ZITADEL,
  type AuthProvider,
  type PublicAuthConfig,
} from './types'

/** Selects an identity-provider module from public gateway settings. */
export function createAuthProvider(config: PublicAuthConfig): AuthProvider {
  const provider = config.provider.trim().toLowerCase()
  const url = config.url.trim()
  if (!provider || !url) {
    return new DisabledAuthProvider()
  }

  const normalized: PublicAuthConfig = {
    ...config,
    provider,
    url,
    realm: config.realm.trim() || 'devband',
    clientId: config.clientId.trim() || 'devband',
  }

  switch (provider) {
    case AUTH_PROVIDER_KEYCLOAK:
      return new KeycloakAuthProvider(normalized)
    case AUTH_PROVIDER_ZITADEL:
      throw new Error('Провайдер входа zitadel пока не реализован')
    default:
      throw new Error(`Неизвестный провайдер входа: ${provider}`)
  }
}
