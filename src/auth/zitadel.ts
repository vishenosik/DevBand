import { UserManager, WebStorageStateStore, type User } from 'oidc-client-ts'
import type { AuthProvider, PublicAuthConfig, TokenRefreshListener } from './types'
import { AUTH_PROVIDER_ZITADEL } from './types'

/** Project role keys (same names as gateway zitadel.MapRoles / Keycloak client roles). */
const ZITADEL_PROJECT_ROLES = [
  'admin',
  'services.viewer',
  'services.editor',
  'wiki.viewer',
  'wiki.editor',
  'duty.viewer',
  'duty.editor',
] as const

function zitadelScope(orgId: string): string {
  const parts = [
    'openid',
    'profile',
    'email',
    'offline_access',
    // Audience projects → claim urn:zitadel:iam:org:project:{projectId}:roles
    'urn:zitadel:iam:org:projects:roles',
    // Current project → claim urn:zitadel:iam:org:project:roles
    ...ZITADEL_PROJECT_ROLES.map((role) => `urn:zitadel:iam:org:project:role:${role}`),
  ]
  const org = orgId.trim()
  if (org) parts.push(`urn:zitadel:iam:org:id:${org}`)
  return parts.join(' ')
}

function hasOAuthCallback(): boolean {
  const params = new URLSearchParams(window.location.search)
  return params.has('code') && params.has('state')
}

/** Zitadel User Agent app via oidc-client-ts (authorization code + PKCE). */
export class ZitadelAuthProvider implements AuthProvider {
  readonly id = AUTH_PROVIDER_ZITADEL

  private userManager: UserManager | null = null
  private user: User | null = null
  private readonly listeners = new Set<TokenRefreshListener>()

  constructor(private readonly config: PublicAuthConfig) {}

  isEnabled(): boolean {
    return this.config.url.length > 0
  }

  isAuthenticated(): boolean {
    return this.user != null && !this.user.expired
  }

  async init(): Promise<void> {
    if (!this.isEnabled()) return

    const manager = new UserManager({
      authority: this.config.url,
      client_id: this.config.clientId,
      redirect_uri: `${window.location.origin}/`,
      post_logout_redirect_uri: `${window.location.origin}/`,
      response_type: 'code',
      scope: zitadelScope(this.config.realm),
      userStore: new WebStorageStateStore({ store: window.sessionStorage }),
      automaticSilentRenew: true,
    })
    manager.events.addUserLoaded((loaded) => {
      this.user = loaded
      this.notifyAccessTokenRefreshed()
    })
    manager.events.addSilentRenewError((err) => {
      console.error('Zitadel silent renew failed', err)
    })
    this.userManager = manager

    try {
      if (hasOAuthCallback()) {
        this.user = await manager.signinRedirectCallback()
        const path = `${window.location.pathname}${window.location.hash}`
        window.history.replaceState({}, document.title, path)
      } else {
        this.user = (await manager.getUser()) ?? null
      }
    } catch (err) {
      console.error('Zitadel init failed', err)
    }
  }

  getSubject(): string | undefined {
    return this.user?.profile.sub
  }

  async getAccessToken(): Promise<string | undefined> {
    if (!this.userManager) return undefined
    this.user = (await this.userManager.getUser()) ?? null
    if (!this.user || this.user.expired) {
      try {
        this.user = await this.userManager.signinSilent()
      } catch {
        this.login()
        return undefined
      }
    }
    return this.user?.access_token
  }

  login(redirectUri = window.location.href): void {
    void this.userManager?.signinRedirect({ redirect_uri: redirectUri })
  }

  logout(): void {
    void this.userManager?.signoutRedirect()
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