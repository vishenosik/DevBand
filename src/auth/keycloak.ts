import Keycloak from 'keycloak-js'
import type { AuthProvider, PublicAuthConfig, TokenRefreshListener } from './types'
import { AUTH_PROVIDER_KEYCLOAK } from './types'

/** Keycloak Authorization Code + PKCE adapter. */
export class KeycloakAuthProvider implements AuthProvider {
  readonly id = AUTH_PROVIDER_KEYCLOAK

  private client: Keycloak | null = null
  private readonly listeners = new Set<TokenRefreshListener>()

  constructor(private readonly config: PublicAuthConfig) {}

  isEnabled(): boolean {
    return this.config.url.length > 0
  }

  isAuthenticated(): boolean {
    return this.client?.authenticated === true
  }

  async init(): Promise<void> {
    if (!this.isEnabled()) return

    const client = new Keycloak({
      url: this.config.url,
      realm: this.config.realm,
      clientId: this.config.clientId,
    })
    client.onAuthRefreshSuccess = () => {
      this.notifyAccessTokenRefreshed()
    }
    this.client = client

    try {
      await client.init({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        checkLoginIframe: false,
        silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
        silentCheckSsoFallback: false,
      })
    } catch (err) {
      console.error('Keycloak check-sso failed', err)
    }
  }

  getSubject(): string | undefined {
    return this.client?.subject ?? undefined
  }

  async getAccessToken(): Promise<string | undefined> {
    if (!this.client?.authenticated) return undefined
    try {
      await this.client.updateToken(30)
    } catch {
      this.login()
      return undefined
    }
    return this.client.token
  }

  login(redirectUri = window.location.href): void {
    void this.client?.login({ redirectUri })
  }

  logout(): void {
    void this.client?.logout({ redirectUri: window.location.origin })
  }

  onAccessTokenRefresh(listener: TokenRefreshListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notifyAccessTokenRefreshed() {
    for (const listener of this.listeners) listener()
  }
}
