export const AUTH_PROVIDER_KEYCLOAK = 'keycloak'
export const AUTH_PROVIDER_ZITADEL = 'zitadel'
export const AUTH_PROVIDER_DISABLED = 'disabled'

export type AuthProviderId =
  | typeof AUTH_PROVIDER_KEYCLOAK
  | typeof AUTH_PROVIDER_ZITADEL
  | typeof AUTH_PROVIDER_DISABLED

export type PublicAuthConfig = {
  provider: string
  url: string
  realm: string
  clientId: string
}

export type TokenRefreshListener = () => void

/** Identity-provider session used by the SPA. Keycloak today, Zitadel later. */
export interface AuthProvider {
  readonly id: AuthProviderId | ''
  init(): Promise<void>
  isEnabled(): boolean
  isAuthenticated(): boolean
  getAccessToken(): Promise<string | undefined>
  getSubject(): string | undefined
  login(redirectUri?: string): void
  logout(): void
  onAccessTokenRefresh(listener: TokenRefreshListener): () => void
}
