import { fetchAuthConfig } from '@/api/auth'
import { DisabledAuthProvider } from './disabled'
import { createAuthProvider } from './factory'
import type { AuthProvider, TokenRefreshListener } from './types'

export {
  AUTH_PROVIDER_DISABLED,
  AUTH_PROVIDER_KEYCLOAK,
  AUTH_PROVIDER_ZITADEL,
  type AuthProvider,
  type AuthProviderId,
  type PublicAuthConfig,
  type TokenRefreshListener,
} from './types'

let provider: AuthProvider = new DisabledAuthProvider()
let initPromise: Promise<void> | null = null

export async function initAuth(): Promise<void> {
  if (!initPromise) {
    initPromise = startAuth()
  }
  await initPromise
}

async function startAuth(): Promise<void> {
  const config = await fetchAuthConfig()
  provider = createAuthProvider(config)
  await provider.init()
}

/** When the gateway has no identity-provider URL, the SPA skips login. */
export function isAuthEnabled(): boolean {
  return provider.isEnabled()
}

export function isAuthenticated(): boolean {
  return provider.isAuthenticated()
}

export function needsLogin(): boolean {
  return isAuthEnabled() && !isAuthenticated()
}

export function getSubject(): string | undefined {
  return provider.getSubject()
}

export async function getAccessToken(): Promise<string | undefined> {
  return provider.getAccessToken()
}

export function login(redirectUri = window.location.href): void {
  provider.login(redirectUri)
}

export function logout(): void {
  provider.logout()
}

export function onAccessTokenRefresh(listener: TokenRefreshListener): () => void {
  return provider.onAccessTokenRefresh(listener)
}
