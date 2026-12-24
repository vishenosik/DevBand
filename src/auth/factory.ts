import { DisabledAuthProvider } from './disabled'
import { KeycloakAuthProvider } from './keycloak'
import {
  AUTH_PROVIDER_DISABLED,
  AUTH_PROVIDER_KEYCLOAK,
  AUTH_PROVIDER_ZITADEL,
  type AuthProvider,
  type PublicAuthConfig,
} from './types'
import { ZitadelAuthProvider } from './zitadel'

/** Selects an identity-provider module from public gateway settings. */
export function createAuthProvider(config: PublicAuthConfig): AuthProvider {
  const provider = config.provider.trim().toLowerCase()
  const url = config.url.trim()
  if (!provider || provider === AUTH_PROVIDER_DISABLED || !url) {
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
      return new ZitadelAuthProvider(normalized)
    default:
      throw new Error(`Неизвестный провайдер входа: ${provider}`)
  }
}
